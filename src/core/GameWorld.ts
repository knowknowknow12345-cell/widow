import { InputState } from './Actions';
import { FIXED_DT, GameTime } from './GameTime';
import { Effects } from './Effects';
import { Camera } from '../camera/Camera';
import { createTuning, type Tuning } from '../config/Tuning';
import { CollisionWorld } from '../physics/Collision';
import { buildTestStage } from '../stages/TestStage';
import type { StageData, Zone } from '../stages/StageData';
import { Player } from '../player/Player';
import { MovementController } from '../player/MovementController';
import { ThreadController } from '../thread/ThreadController';
import { CombatController } from '../combat/CombatController';
import { CombatSystem } from '../combat/CombatSystem';
import { EnemyManager } from '../enemies/EnemyManager';
import type { Enemy } from '../enemies/Enemy';
import type { Hurtbox } from '../combat/Hurtbox';
import { ThreadSkills } from '../thread/ThreadSkills';
import { updateHazards, type GravityWell } from '../enemies/BossAI';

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
  checkpoint: { x: number; y: number };
  zone: Zone;

  constructor(public tuning: Tuning = createTuning(), stage?: StageData) {
    this.stage = stage ?? buildTestStage();
    this.collision = new CollisionWorld(this.stage.solids);
    this.camera = new Camera({ x0: 0, y0: 0, x1: this.stage.width, y1: this.stage.height });
    this.zone = this.stage.zones[0];
    this.checkpoint = { ...this.zone.spawn };
    this.movement = new MovementController(this.player, this.collision, this.tuning, this.fx);
    this.thread = new ThreadController(this);
    this.combat = new CombatController(this);
    this.combatSys = new CombatSystem(this);
    this.enemyMgr = new EnemyManager(this);
    this.skills = new ThreadSkills(this);
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.camera.setZoom(this.tuning.cameraZoom);
    this.camera.framingY = this.tuning.cameraFramingY;
    this.camera.snapTo(this.player.cx, this.player.cy);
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
    this.fx.clear();
    this.time.hitstopFrames = 0;
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.camera.setZoom(this.tuning.cameraZoom);
    this.camera.framingY = this.tuning.cameraFramingY;
    this.camera.snapTo(this.player.cx, this.player.cy);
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
    this.lastInput = input;
    this.handleSystemInput(input);
    const p = this.player;
    p.prevX = p.box.x;
    p.prevY = p.box.y;
    if (!this.time.tick()) { this.bufferDuringHitstop(input); return; } // hitstop: gameplay frozen
    this.applyFlags();
    this.thread.preUpdate(input);
    updateHazards(this);
    this.movement.update(input);
    this.combat.update(input);
    this.skills.update(input);
    this.enemyMgr.update(this.flags.aiStop);
    this.combatSys.updateProjectiles();
    this.updatePlayerStatus();
    this.spawnAfterImages();
    this.updateZone();
    if (p.box.y > this.stage.killY) this.respawn();
    this.fx.followX = p.cx;
    this.fx.followY = p.box.y + p.box.h;
    this.fx.update(FIXED_DT);
    this.camera.update(p.cx, p.cy, p.vel.x, p.vel.y, this.tuning, FIXED_DT, this.thread.active || p.move === 'dash' || p.move === 'airDash');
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
      this.combat.charging = true;
      this.combat.chargeFrames = 0;
    }
    if (this.combat.charging && !input.held('attack')) {
      if (this.combat.chargeFrames >= this.combat.chargeMax) this.combat.chargeRelease = 10;
      this.combat.charging = false;
      this.combat.chargeFrames = 0;
    }
    if (input.pressed('wire')) this.thread.bufferPress();
    if (input.pressed('prevWeapon')) this.combat.switchWeapon(-1);
    if (input.pressed('nextWeapon')) this.combat.switchWeapon(1);
  }

  private applyFlags(): void {
    this.movement.flags.infiniteAirDash = this.flags.infiniteAirDash;
    this.thread.noCooldown = this.flags.noWireCooldown;
  }

  private updatePlayerStatus(): void {
    const p = this.player, t = this.tuning;
    if (p.invuln > 0) p.invuln--;
    if (this.flags.infiniteHp && !p.dead) p.hp = t.maxHp;
    if (this.flags.infiniteMp || !t.mpEnabled) p.mp = t.maxMp;
    else if (!p.dead) p.mp = Math.min(t.maxMp, p.mp + t.mpRegen / 60);
    if (p.hp > t.maxHp) p.hp = t.maxHp;
    if (p.dead) {
      p.deadFrames++;
      if (p.deadFrames > 110) {
        this.deaths++;
        if (this.inBossArena()) { this.enemyMgr.reset(true); this.hazards = []; }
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

  /** True in the states that leave afterimages (spec 9.4). Not the wire spin: the rig is hidden then (body ball). */
  leavesAfterImages(): boolean {
    const p = this.player;
    return p.move === 'dash' || p.move === 'airDash' || (p.dashJump && !p.grounded)
      || this.thread.phase === 'travel' || this.thread.phase === 'chase'
      || (this.combat.state === 'attack' && this.combat.attack?.kind === 'dash')
      || this.combat.rushing(); // the charged spear's rush
  }

  private spawnAfterImages(): void {
    const p = this.player, t = this.tuning, fx = this.fx;
    if (!this.leavesAfterImages() || t.afterImageMax <= 0) { this.afterImageTimer = 0; return; }
    this.afterImageTimer -= FIXED_DT;
    if (this.afterImageTimer > 0) return;
    this.afterImageTimer += Math.max(FIXED_DT, t.afterImageInterval);
    if (this.afterImageTimer < 0) this.afterImageTimer = 0;
    fx.afterImages.push({ x: p.cx, y: p.feetY, facing: p.facing, life: t.afterImageLife, maxLife: t.afterImageLife, pose: null, color: '#ff4fa8' });
    while (fx.afterImages.length > t.afterImageMax) fx.afterImages.shift();
  }

  private updateZone(): void {
    const p = this.player;
    for (const z of this.stage.zones) {
      if (p.cx >= z.x0 && p.cx < z.x1) {
        if (z !== this.zone) {
          this.zone = z;
          this.checkpoint = { ...z.spawn };
        }
        break;
      }
    }
  }
}
