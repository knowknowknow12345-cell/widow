import { InputState } from './Actions';
import { FIXED_DT, GameTime } from './GameTime';
import { Effects } from './Effects';
import { Camera } from '../camera/Camera';
import { createTuning, type Tuning } from '../config/Tuning';
import { CollisionWorld } from '../physics/Collision';
import { buildTestStage } from '../stages/TestStage';
import type { CameraFrame, StageData, Zone } from '../stages/StageData';
import { Player } from '../player/Player';
import { MovementController } from '../player/MovementController';
import { ThreadController } from '../thread/ThreadController';
import { isMelee } from '../combat/AttackData';
import { CombatController } from '../combat/CombatController';
import { CombatSystem } from '../combat/CombatSystem';
import { GravityField } from '../combat/GravityField';
import { SpecialAt } from '../combat/SpecialAt';
import { EnemyManager } from '../enemies/EnemyManager';
import type { Enemy } from '../enemies/Enemy';
import { snapshotSevered } from '../enemies/Sever';
import type { Hurtbox } from '../combat/Hurtbox';
import { ThreadSkills } from '../thread/ThreadSkills';
import { updateHazards, type GravityWell } from '../enemies/BossAI';
import { allUnlocked, type AbilityUnlocks } from '../story/Abilities';
import { DASH_BOOST, SPECIAL_COST, SANDBOX_PARTS, type AtItemId, type Loadout } from '../config/AtParts';
import { Drops, type DropKind } from '../combat/Drops';
import { Scanner } from '../gimmicks/Scanner';
import { GimmickSystem } from '../gimmicks/GimmickSystem';
import type { AttrId } from '../config/AtAbilities';

/** Things that happened during a tick (read by the story director / tutorial). */
export type WorldEvent =
  | { type: 'hit'; attackId: string; weapon: string; kind: string; enemyId: number; enemyKind: string; damage: number }
  | { type: 'safeReturn' }
  | { type: 'checkpoint'; id: string; label: string; first: boolean }
  | { type: 'pickup'; id: string }
  | { type: 'lever'; id: string; label: string }
  | { type: 'record'; id: string }
  | { type: 'atItem'; id: AtItemId }
  /** Something answered to an absorbed ability and stays changed. */
  | { type: 'object'; id: string }
  /** A technique of an absorbed ability began (`paid`: with special AT). */
  | { type: 'technique'; id: AttrId; paid: boolean }
  /** A recovery item of a beaten enemy was picked up: what it really healed. */
  | { type: 'heal'; kind: DropKind; amount: number }
  | { type: 'zoneLock'; id: string; label: string }
  | { type: 'zoneClear'; id: string }
  /** 등딱지 took a blow from behind. */
  | { type: 'guard' }
  | { type: 'bossPhase'; phase: number }
  | { type: 'scrap'; kind: 'begin' | 'leg' | 'closing' | 'clear'; n: number };

/**
 * Story layer hook (opening / tutorial). DOM-free. It runs at the start of each
 * tick with the raw input and the previous tick's events, and returns the input
 * gameplay should see (InputState.EMPTY while a dialogue or cutscene blocks it).
 */
export interface WorldDirector {
  update(input: InputState, events: readonly WorldEvent[]): InputState;
  /** Everything waits this tick (a document is being read): nothing moves, no air is used, nobody shoots. */
  readonly holdsWorld?: boolean;
}

/** Seconds the camera takes to go over to a camera frame (StageData.frames) and back. */
const FRAME_EASE = 0.6;

/** Test switches (debug panel, spec 20.4). */
export interface WorldFlags {
  god: boolean;
  infiniteHp: boolean;
  infiniteMp: boolean;
  noWireCooldown: boolean;
  infiniteAirDash: boolean;
  aiStop: boolean;
  /** Attack hitboxes + enemy hurtboxes. */
  showHitboxes: boolean;
  /** Physics colliders (player / enemies / terrain outlines). */
  showColliders: boolean;
  showBones: boolean;
  showVision: boolean;
  /** Sword slash sprites: canvas outline, anchor, frame number, shockwave point. */
  showSlashFx: boolean;
}

export const DEFAULT_FLAGS: WorldFlags = {
  god: false, infiniteHp: false, infiniteMp: false, noWireCooldown: false, infiniteAirDash: false, aiStop: false,
  showHitboxes: false, showColliders: false, showBones: false, showVision: false, showSlashFx: false,
};

/**
 * The whole simulation. Contains no DOM / Canvas code so it can run in tests
 * (node) and be ported to another engine.
 */
export class GameWorld {
  readonly stage: StageData;
  readonly collision: CollisionWorld;
  readonly player = new Player();
  readonly camera: Camera;
  readonly time = new GameTime();
  readonly fx = new Effects();
  readonly movement: MovementController;
  readonly thread: ThreadController;
  readonly combat: CombatController;
  readonly combatSys: CombatSystem;
  readonly enemyMgr: EnemyManager;
  readonly skills: ThreadSkills;
  /** Recovery items on the floor. */
  readonly drops = new Drops(this);
  hazards: GravityWell[] = [];
  /** Deaths / respawns (tests + debug). */
  deaths = 0;
  flags: WorldFlags = { ...DEFAULT_FLAGS };
  /** Game speed multiplier for the browser loop (debug). The simulation step itself stays fixed. */
  timeScale = 1;
  /** Debug: ticks to run while paused (frame-by-frame inspection). */
  debugSteps = 0;
  /** Last input given to update() (read-only use by renderers). */
  lastInput: InputState = InputState.EMPTY;
  private afterImageTimer = 0;
  /** Ability unlocks (all by default: test map and unit tests). */
  abilities: AbilityUnlocks = allUnlocked();
  /** AT parts that work right now (the stage directors set the loadout of the save). */
  parts: Loadout = SANDBOX_PARTS;
  /** Special AT of the absorbed abilities (all of them by default, like `abilities`). */
  readonly special = new SpecialAt();
  readonly gravity = new GravityField(this);
  readonly scanner: Scanner;
  /** Events of the last tick (cleared when the next tick starts). */
  events: WorldEvent[] = [];
  /** Sound ids raised by world systems this tick (gimmicks); the app drains them into Sfx. */
  sounds: string[] = [];
  /** Environment gimmicks of the stage (conveyors, platforms, crushers, electricity, doors, ...). */
  readonly gimmicks: GimmickSystem;
  /** Opening / tutorial director (null: plain sandbox). */
  director: WorldDirector | null = null;
  /** Camera look-at override for cutscenes (null: follow the player). */
  cameraFocus: { x: number; y: number } | null = null;
  /**
   * Tutorial safety (명세 12): falling out returns the player to the last safe
   * ground, no HP is lost and progress is kept. Only the hideout turns it on.
   */
  safeMode = false;
  /** Last standing spot with ground under the whole collider (safe mode). */
  lastSafe: { x: number; y: number } | null = null;
  /** Safe-mode returns so far (tests). */
  safeReturns = 0;
  checkpoint: { x: number; y: number };
  zone: Zone;

  constructor(public tuning: Tuning = createTuning(), stage?: StageData) {
    this.stage = stage ?? buildTestStage();
    this.collision = new CollisionWorld(this.stage.solids);
    this.camera = new Camera({ x0: 0, y0: 0, x1: this.stage.width, y1: this.stage.height });
    this.zone = this.stage.zones[0];
    this.checkpoint = { ...this.zone.spawn };
    this.movement = new MovementController(this.player, this.collision, this.tuning, this.fx);
    this.movement.canTurnDash = () => this.parts.has('reverse');
    this.player.phasing = () => this.parts.has('phantom') && this.dashing;
    this.special.share = () => (this.parts.has('superconductor') ? SPECIAL_COST : 1);
    this.movement.dashBoost = () => (this.parts.has('accelerator') ? DASH_BOOST : 1);
    this.thread = new ThreadController(this);
    this.combat = new CombatController(this);
    this.combatSys = new CombatSystem(this);
    this.enemyMgr = new EnemyManager(this);
    this.skills = new ThreadSkills(this);
    this.gimmicks = new GimmickSystem(this, this.stage.gimmicks);
    this.scanner = new Scanner(this);
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.snapCamera();
  }

  get enemies(): Enemy[] { return this.enemyMgr.list; }

  /** Active hurtboxes of everything the player can hit. */
  *hurtboxes(): Iterable<Hurtbox> {
    for (const e of this.enemyMgr.list) if (e.hurtbox.active) yield e.hurtbox;
  }

  /** Respawn player at the current checkpoint. */
  respawn(): void {
    if (this.thread) { this.thread.abort('state'); this.thread.reset(); }
    this.combat?.cancel();
    this.combatSys?.clear();
    this.skills?.reset();
    this.hazards = [];
    this.gimmicks?.onRespawn();
    this.fx.clear();
    this.drops.clear();
    this.special.back();
    this.gravity.clear();
    this.time.hitstopFrames = 0;
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.snapCamera();
  }

  teleport(zoneId: string): void {
    const z = this.stage.zones.find((zz) => zz.id === zoneId);
    if (!z) return;
    this.zone = z;
    this.checkpoint = { ...z.spawn };
    this.respawn();
  }

  resetEnemies(): void {
    this.enemyMgr.reset();
    this.combatSys.clear();
    this.hazards = [];
  }

  /** Handle debug/system actions that also work while paused. */
  handleSystemInput(input: InputState): void {
    if (input.pressed('debugRespawn')) this.respawn();
    if (input.pressed('debugResetEnemies')) this.resetEnemies();
    if (input.pressed('debugGod')) this.flags.god = !this.flags.god;
  }

  /** One fixed 60Hz step. */
  update(input: InputState = InputState.EMPTY): void {
    if (this.director) input = this.director.update(input, this.events);
    this.events = [];
    if (this.gimmicks.arena?.hold) input = InputState.EMPTY; // the room moves her (change of phase)
    this.lastInput = input;
    this.handleSystemInput(input);
    const p = this.player;
    p.prevX = p.box.x;
    p.prevY = p.box.y;
    // render interpolation: everything that moves per tick remembers where the tick started
    // (also through hitstop, so a frozen frame never swings between two positions)
    this.camera.prevX = this.camera.x;
    this.camera.prevY = this.camera.y;
    for (const e of this.enemies) { e.prevX = e.box.x; e.prevY = e.box.y; if (e.severed) snapshotSevered(e.severed); }
    this.gimmicks.solids.snapshot();
    this.gimmicks.scrap?.snapshot();
    if (this.director?.holdsWorld) return;
    if (!this.time.tick()) { this.bufferDuringHitstop(input); return; } // hitstop: gameplay frozen
    this.applyFlags();
    this.thread.preUpdate(input);
    updateHazards(this);
    this.gimmicks.preUpdate();
    this.movement.update(input);
    this.combat.update(input);
    this.skills.update(input);
    this.enemyMgr.update(this.flags.aiStop);
    this.combatSys.updateProjectiles();
    this.gimmicks.postUpdate();
    this.drops.update();
    if (p.healed && (p.healed.t += FIXED_DT) > 1) p.healed = null;
    this.scanner.update();
    this.special.tick();
    this.gravity.update(FIXED_DT);
    this.updatePlayerStatus();
    this.spawnAfterImages();
    this.updateZone();
    if (this.safeMode) this.updateSafety();
    else if (p.box.y > this.stage.killY && !p.dead) this.respawn(); // a death plays out its timer (then respawns)
    this.fx.followX = p.cx;
    this.fx.followY = p.box.y + p.box.h;
    this.fx.update(FIXED_DT);
    this.updateFrame();
    const drive = this.gimmicks.scrap?.view;
    if (drive) { this.camera.drive(drive.x, drive.y); return; }
    const f = this.cameraFocus;
    if (f) { this.camera.update(f.x, f.y, 0, 0, this.tuning, FIXED_DT, false, !!this.frame?.fixed); return; }
    const c = this.cameraTarget();
    // no look-ahead along an axis a frame holds
    this.camera.update(c.x, c.y, this.frame?.x === undefined ? p.vel.x : 0, this.frame?.y === undefined ? p.vel.y : 0, this.tuning, FIXED_DT, this.thread.active || p.move === 'dash' || p.move === 'ceilingDash' || p.move === 'airDash', !!this.frame?.fixed);
  }

  /** Camera frame she is in, the way still to go to the current look-at point, and the ease (0..1, 1 = there). */
  private frame: CameraFrame | null = null;
  private frameOff = { x: 0, y: 0 };
  private frameK = 1;

  private frameAt(): CameraFrame | null {
    const p = this.player;
    return this.stage.frames?.find((f) => p.cx >= f.rect.x && p.cx < f.rect.x + f.rect.w && p.cy >= f.rect.y && p.cy < f.rect.y + f.rect.h) ?? null;
  }

  private updateFrame(): void {
    const at = this.frameAt();
    if (at !== this.frame) { // into a frame, out of it, or from one into the next: go over from where the camera looks now
      const from = this.cameraTarget();
      this.frame = at;
      this.frameK = 1;
      const to = this.cameraTarget();
      this.frameOff = { x: from.x - to.x, y: from.y - to.y };
      this.frameK = 0;
    }
    this.frameK = Math.min(1, this.frameK + FIXED_DT / FRAME_EASE);
  }

  /** Where the camera looks in play: her, or the frame of the place she is in. */
  cameraTarget(): { x: number; y: number } {
    const p = this.player, f = this.frame, k = 1 - this.frameK * this.frameK * (3 - 2 * this.frameK);
    return { x: (f?.x ?? p.cx) + this.frameOff.x * k, y: (f?.y ?? p.cy) + this.frameOff.y * k };
  }

  /** Cut to the player (or to the frame she is in): respawn, teleport. */
  private snapCamera(): void {
    this.camera.setZoom(this.tuning.cameraZoom);
    this.camera.framingY = this.tuning.cameraFramingY;
    this.frame = this.frameAt();
    this.frameK = 1;
    const c = this.cameraTarget();
    this.camera.snapTo(c.x, c.y);
  }

  /**
   * Presses that arrive during a hitstop must not be lost: they are kept in the
   * same buffers the layers use (jump / dash / attack / wire).
   */
  private bufferDuringHitstop(input: InputState): void {
    const p = this.player;
    if (input.pressed('jump')) p.jumpBuffer = Math.max(p.jumpBuffer, 7);
    if (input.pressed('dash')) p.dashBuffer = Math.max(p.dashBuffer, 6);
    if (input.pressed('attack')) {
      this.combat.attackBuffer = 8;
      this.combat.charging = this.combat.chargeAllowed;
      this.combat.chargeFrames = 0;
    }
    if (this.combat.charging && !input.held('attack')) {
      if (this.combat.chargeFrames >= this.combat.chargeMax && (p.grounded || !isMelee(this.combat.weapon))) this.combat.chargeRelease = 10;
      this.combat.charging = false;
      this.combat.chargeFrames = 0;
    }
    if (input.pressed('wire') && this.abilities.wire) this.thread.bufferPress();
    if (input.pressed('prevWeapon')) this.combat.switchWeapon(-1);
    if (input.pressed('nextWeapon')) this.combat.switchWeapon(1);
  }

  /** Safe mode: remember solid standing spots; a fall returns there with no damage. */
  private updateSafety(): void {
    const p = this.player, b = p.box, c = this.collision;
    if (p.grounded && !p.dead && c.solidAt(b.x + 1, b.y + b.h + 1) && c.solidAt(b.x + b.w - 1, b.y + b.h + 1)) {
      this.lastSafe = { x: b.x, y: b.y };
    }
    if (p.dead || b.y > this.stage.killY) { // never dies in the tutorial
      const s = this.lastSafe ?? { x: this.checkpoint.x - b.w / 2, y: this.checkpoint.y - b.h };
      const hp = Math.max(1, p.hp);
      this.respawnAt(s.x + b.w / 2, s.y + b.h);
      p.hp = hp; // no HP loss
      this.safeReturns++;
      this.events.push({ type: 'safeReturn' });
    }
  }

  /** Respawn with the collider's feet centre at (x, feetY). */
  respawnAt(x: number, feetY: number): void {
    const cp = this.checkpoint;
    this.checkpoint = { x, y: feetY };
    this.respawn();
    this.checkpoint = cp;
  }

  private applyFlags(): void {
    this.movement.flags.infiniteAirDash = this.flags.infiniteAirDash;
    this.movement.flags.ceilingCling = this.abilities.ceilingHang;
    this.thread.noCooldown = this.flags.noWireCooldown;
  }

  private updatePlayerStatus(): void {
    const p = this.player, t = this.tuning;
    if (p.invuln > 0) p.invuln--;
    if (p.guardLit > 0) p.guardLit--;
    if (this.flags.infiniteHp && !p.dead) p.hp = t.maxHp;
    if (this.flags.infiniteMp || !t.mpEnabled) p.mp = t.maxMp;
    else if (!p.dead) p.mp = Math.min(t.maxMp, p.mp + t.mpRegen / 60);
    if (p.hp > t.maxHp) p.hp = t.maxHp;
    if (p.dead) {
      p.deadFrames++;
      if (p.deadFrames > 110) {
        this.deaths++;
        if (this.inBossArena()) { this.enemyMgr.reset(true); this.hazards = []; }
        if (this.stage.enemiesReturn) { this.resetEnemies(); this.enemyMgr.dropPassed(this.gimmicks.activated); this.gimmicks.bio.emptyCells(); }
        this.respawn();
      }
    }
  }

  /** Restart the boss fight from the arena entrance. */
  restartBoss(): void {
    this.enemyMgr.reset(true);
    this.hazards = [];
    this.teleport('H');
  }

  inBossArena(): boolean {
    const a = this.stage.bossArena;
    return this.player.cx >= a.x0 && this.player.cx <= a.x1;
  }

  /** In a dash on the ground, in the air or along a ceiling, an attack out of it included. */
  get dashing(): boolean {
    const m = this.player.move;
    return m === 'dash' || m === 'airDash' || m === 'ceilingDash' || this.combat.dashOn;
  }

  /** True in the states that leave afterimages (spec 9.4). Not the wire spin: the rig is hidden then (body ball). */
  leavesAfterImages(): boolean {
    const p = this.player;
    return p.move === 'dash' || p.move === 'airDash' || p.move === 'ceilingDash' || (p.dashJump && !p.grounded)
      || this.thread.phase === 'travel' || this.thread.phase === 'chase'
      || (this.combat.state === 'attack' && this.combat.attack?.kind === 'dash');
  }

  private spawnAfterImages(): void {
    const p = this.player, t = this.tuning, fx = this.fx;
    if (!this.leavesAfterImages() || t.afterImageMax <= 0) { this.afterImageTimer = 0; return; }
    this.afterImageTimer -= FIXED_DT;
    if (this.afterImageTimer > 0) return;
    this.afterImageTimer += Math.max(FIXED_DT, t.afterImageInterval * (p.phasing() ? 0.55 : 1));
    if (this.afterImageTimer < 0) this.afterImageTimer = 0;
    const more = p.phasing() ? 1.5 : 1; // 팬텀: the same trail, denser and longer
    fx.afterImages.push({ x: p.cx, y: p.feetY, facing: p.facing, life: t.afterImageLife * more, maxLife: t.afterImageLife * more, pose: null, color: p.phasing() ? '#ff8ad0' : '#ff4fa8' });
    while (fx.afterImages.length > t.afterImageMax * (more > 1 ? 2 : 1)) fx.afterImages.shift();
  }

  private updateZone(): void {
    const p = this.player, z = this.zoneAt(p.cx, p.cy);
    if (!z || z === this.zone) return;
    this.zone = z;
    if (!z.noCheckpoint) this.checkpoint = { ...z.spawn };
  }

  /** The first listed zone around this point. */
  zoneAt(x: number, y: number): Zone | undefined {
    return this.stage.zones.find((z) => x >= z.x0 && x < z.x1 && y >= (z.y0 ?? -Infinity) && y < (z.y1 ?? Infinity));
  }
}
