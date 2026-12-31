import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { AABB } from '../physics/Collision';
import { frames } from '../config/Tuning';
import { ATTACKS, WEAPON_MOVES, buildDashAttack, canCharge, isMelee, totalFrames, type AttackData, type WeaponId } from './AttackData';
import { allWeapons, ownsWeapon, slotOf, type WeaponsSave } from '../config/Weapons';
import { GUN_LINE, GUN_MUZZLE, THRUST_FX } from '../config/WeaponFx';
import { raycast } from '../physics/Raycast';
import type { SpriteFx } from '../core/Effects';
import { clipSocket } from '../animation/PoseQuery';
import { CLIPS } from '../animation/Clips';
import { Hitbox } from './Hitbox';
import { SPIN_EFFECT_FRAME_COUNT, SPIN_FX_KIND } from '../config/SpinFx';
import { SURFACE_STATES, isCeilingMove, isWallMove } from '../player/PlayerState';
import { AT_ABILITIES } from '../config/AtAbilities';
import { chargeUnlocked, weaponUnlocked } from '../story/Abilities';
import { CHARGE_IMPACT_FRAME, CHARGE_IMPACT_SEARCH, GROUND_MARK_W, SLASH_FX, SLASH_FX_FRAMES, SWORD_ATTACK_FX } from '../config/SlashFx';

export type CombatState = 'none' | 'attack' | 'assassinate';

const WIRE_MOVES = new Set(['wireFire', 'wire', 'wireSpin']);
const DASH_MOVES = new Set(['dash', 'airDash', 'ceilingDash']);
/** Where the held spear can be drawn back while a charge builds (visual). */
const HOLD_MOVES = new Set(['idle', 'run', 'skid']);
/** Ticks X is held before the spear is drawn back: tapping never shows it. */
const HOLD_POSE_FROM = 12;
/** How far behind the front hand the near hand grips (px along the weapon). */
const GRIP_SWORD = 4, GRIP_SPEAR = 13;

/**
 * Combat layer (spec 12-13). Runs alongside the movement layer:
 * - X press: immediate basic attack of the equipped weapon (ground / air / combo), or the
 *   dash attack during a ground / air dash (once per dash; a dash jump uses the air attack).
 * - X held: charge builds (independently of attacks and movement). Releasing
 *   after `chargeTime` fires the weapon's charge attack; an early release does nothing.
 * - A / S: previous / next of melee slot, ranged slot, bomb, any time; resets the charge (temporary rule).
 *   What is in the slots is changed in the WEAPONS menu (`equip`).
 * - Attack, charge, weapon and movement states are separate fields.
 * The only couplings to movement: `player.speedMul` (ground attacks slow the
 * run) and `player.actionLock` (jump/dash/wire wait for the attack's cancel frame).
 */
export class CombatController {
  state: CombatState = 'none';
  attack: AttackData | null = null;
  frame = 0;
  dir: 1 | -1 = 1;
  readonly hitbox = new Hitbox('player');
  /** Place in the cycle: 0 = melee slot, 1 = ranged slot, 2 = bomb. */
  weaponIndex = 0;
  /** What she owns and wears; the directors put the save's own object here. Unit tests / test map: everything. */
  loadout: WeaponsSave = allWeapons();
  /** A scene has her use this one, whatever she wears (null: none). */
  sceneWeapon: WeaponId | null = null;
  /** Ticks until a weapon may fire again. Runs down through every state; nothing resets it. */
  private readonly cooling = new Map<WeaponId, number>();
  attackBuffer = 0;
  /** Frames X has been held since the press (charge). */
  chargeFrames = 0;
  charging = false;
  /** Charge attack queued by an X release after a full charge. */
  chargeRelease = 0;
  /** Frames since the charge became full (for the completion flash). */
  chargedFrames = 0;
  /** Projectile direction for needle / bind (8-way arrows, else facing). */
  aimDir = { x: 1, y: 0 };
  /** Set while the assassination animation plays (driven by skills). */
  scriptedClip: { clip: string; frames: number; total: number; ik?: { x: number; y: number } } | null = null;
  /** Statistics for tests / debug. */
  hitsLanded = 0;
  attacksStarted = 0;
  weaponSwitches = 0;
  /** Frames left of the weapon-switch hand flick (visual only). */
  switchFrames = 0;
  private lastRehitSlot = -1;
  /** Dash attack: the rush stopped on its first hit (no pierce). */
  private rushStopped = false;
  /** Dash attack: dash frames that were left when it started, its air / ground origin, and C held now. */
  private dashLeft = 0;
  private dashHeld = false;
  /** ←/→ held this tick (sword: walking slash instead of the standing combo). */
  private moveHeld = false;
  /** ↑ / ↓ held this tick (techniques), and ticks a plunge has lasted. */
  private upHeld = false;
  private downHeld = false;
  private plungeTicks = 0;
  /**
   * Sword recovery left after the attack itself ended early (it left the ground, the wire spin):
   * no new attack until it runs out, so a state change never skips the after-delay.
   */
  lockout = 0;
  /** Combo continuation after a sword hit's recovery: its `next` may start within `comboTimer` frames. */
  private comboFrom: AttackData | null = null;
  private comboTimer = 0;
  /** Ground impacts (charged sword slam: shockwave + floor mark) so far, and listeners. */
  groundImpacts = 0;
  /** Where the last charged-sword shockwave started (debug). */
  lastImpact: { x: number; y: number } | null = null;
  readonly onGroundImpact: ((x: number, y: number) => void)[] = [];

  constructor(private world: GameWorld) {}

  /** What A / S go round. */
  get slots(): WeaponId[] { return [this.loadout.equipped.melee, this.loadout.equipped.ranged, 'bind']; }
  get weapon(): WeaponId { return this.sceneWeapon ?? this.slots[this.weaponIndex]; }
  get prevWeapon(): WeaponId { return this.slots[this.cycleIndex(-1)]; }
  get nextWeapon(): WeaponId { return this.slots[this.cycleIndex(1)]; }
  /** Weapons that may be selected (locked ones are skipped by A/S and hidden from the HUD). */
  get availableWeapons(): WeaponId[] { return this.slots.filter((wp) => weaponUnlocked(this.world.abilities, wp)); }
  /** Ticks left before this weapon may fire again. */
  cooldownLeft(w: WeaponId = this.weapon): number { return this.cooling.get(w) ?? 0; }

  /**
   * Puts a weapon in its slot (WEAPONS menu). Never in the middle of an attack, its recovery, or with a locked
   * weapon; cooldowns run on, so changing gives nothing back.
   */
  equip(id: WeaponId): 'ok' | 'same' | 'locked' | 'busy' {
    const slot = slotOf(id);
    if (slot === 'aux' || !ownsWeapon(this.loadout, id)) return 'locked';
    if (this.loadout.equipped[slot] === id) return 'same';
    if (this.state !== 'none' || this.lockout > 0) return 'busy';
    (this.loadout.equipped as Record<string, WeaponId>)[slot] = id;
    this.resetCharge();
    this.attackBuffer = 0;
    this.comboFrom = null;
    this.comboTimer = 0;
    return 'ok';
  }

  /** Can the current weapon charge (has a charge move and it is unlocked)? */
  get chargeAllowed(): boolean { return canCharge(this.weapon) && chargeUnlocked(this.world.abilities, this.weapon); }

  /** Index of the next unlocked weapon in direction `delta` (the current one when none other). */
  private cycleIndex(delta: number): number {
    const slots = this.slots, n = slots.length;
    for (let k = 1; k < n; k++) {
      const i = (this.weaponIndex + delta * k + n * n) % n;
      if (weaponUnlocked(this.world.abilities, slots[i])) return i;
    }
    return this.weaponIndex;
  }

  /** A locked weapon (e.g. the save locked the bomb again) falls back to the melee slot. */
  ensureWeaponUnlocked(): void {
    if (!weaponUnlocked(this.world.abilities, this.weapon)) this.weaponIndex = 0;
  }
  /** Combo hit whose next one may still follow (null: the combo is over). */
  get comboOpenFrom(): string | null { return this.comboTimer > 0 ? this.comboFrom?.id ?? null : null; }
  get chargeMax(): number { return frames(this.world.tuning.chargeTime); }
  get charged(): boolean { return this.charging && this.chargeFrames >= this.chargeMax; }
  /** 0..1 charge progress. */
  get chargeRatio(): number { return this.charging ? Math.min(1, this.chargeFrames / Math.max(1, this.chargeMax)) : 0; }

  cancel(): void {
    this.world.player.forceVelX = null;
    this.world.player.attackHold = false;
    this.world.player.swordOpen = false;
    this.world.player.plunge = null;
    this.state = 'none';
    this.attack = null;
    this.hitbox.rects = [];
    this.resetCharge();
    this.scriptedClip = null;
    this.lockout = 0;
    this.comboFrom = null;
    this.comboTimer = 0;
    this.world.fx.clearSprites('playerSword'); // cancelled / hit: the slash goes with the attack
  }

  resetCharge(): void {
    this.charging = false;
    this.chargeFrames = 0;
    this.chargedFrames = 0;
    this.chargeRelease = 0;
  }

  /** Cycle weapons; the running attack keeps its own data (spec 12.3). */
  switchWeapon(delta: number): void {
    const next = this.cycleIndex(delta);
    if (next === this.weaponIndex) return; // nothing else unlocked
    this.weaponIndex = next;
    this.weaponSwitches++;
    this.switchFrames = 12;
    this.resetCharge();
  }

  update(input: InputState): void {
    const w = this.world, p = w.player;
    for (const [id, n] of this.cooling) if (n > 0) this.cooling.set(id, n - 1);
    if (p.dead || p.move === 'hurt') {
      this.cancel();
      p.speedMul = 1;
      p.actionLock = false;
      w.thread.handsBusy = false;
      return;
    }
    const d = input.direction8();
    this.aimDir = d ?? { x: p.facing, y: 0 };

    if (input.pressed('prevWeapon')) this.switchWeapon(-1);
    if (input.pressed('nextWeapon')) this.switchWeapon(1);

    // ---- buffers ----
    this.dashHeld = input.held('dash');
    this.moveHeld = input.axisX() !== 0;
    this.upHeld = input.held('up') && !input.held('down');
    this.downHeld = input.held('down') && !input.held('up');
    if (input.pressed('attack')) {
      this.attackBuffer = 8;
      this.charging = this.chargeAllowed; // charge counts from the press; the bind bomb never charges, locked charges never start
      this.chargeFrames = 0;
      this.chargedFrames = 0;
    } else if (this.attackBuffer > 0 && p.move !== 'wireSpin' && !this.recovering) this.attackBuffer--;
    if (this.charging) {
      // melee weapons gather only with the feet on the floor: in the air the charge waits, and letting go there drops it
      const gathers = !isMelee(this.weapon) || p.grounded;
      if (input.held('attack')) {
        if (gathers) this.chargeFrames++;
        if (gathers && this.chargeFrames === this.chargeMax) {
          w.sounds.push('chargeReady');
          w.fx.ring(p.cx, p.cy - 4, 26, 0.25);
          w.fx.burst(p.cx, p.cy - 4, 10, '#ff8cc6', 90, 0.3, 0, 2);
        }
        if (this.charged) this.chargedFrames++;
      } else {
        if (this.chargeFrames >= this.chargeMax && gathers) this.chargeRelease = 10;
        this.charging = false;
        this.chargeFrames = 0;
        this.chargedFrames = 0;
      }
    }
    if (this.chargeRelease > 0 && p.move !== 'wireSpin' && !this.recovering) this.chargeRelease--;
    if (this.lockout > 0) this.lockout--;
    if (this.comboTimer > 0 && --this.comboTimer === 0) this.comboFrom = null;

    if (this.scriptedClip && --this.scriptedClip.frames <= 0) this.scriptedClip = null;
    if (this.switchFrames > 0) this.switchFrames--;
    if (p.move === 'locked') { // assassination owns the body
      this.state = 'assassinate';
      this.attack = null;
      p.actionLock = false;
      return;
    }
    if (this.state === 'assassinate') this.state = 'none';

    // a ground attack is cancelled once movement leaves the ground (jump / dash / wire)
    const a0 = this.attack;
    if (a0 && this.state === 'attack' && !a0.free && (a0.kind === 'ground' || a0.kind === 'charge')) {
      if (!p.grounded || p.move === 'dash' || WIRE_MOVES.has(p.move)) this.endAttack();
    }
    // the wire spin replaces weapon attacks while it lasts
    if (p.move === 'wireSpin' && this.attack) this.endAttack();

    if (this.state === 'attack' && this.attack) this.stepAttack();

    // ---- start new attacks ----
    const a = this.attack;
    // sword: the next attack only after the whole recovery (reserved presses wait); others: their cancel frame
    const canChain = this.lockout <= 0 && (!a || this.state !== 'attack' || (a.stiff === undefined && this.frame >= a.cancelFrom));
    const blocked = p.move === 'wireSpin' || p.move === 'wireFire';
    // climbing a wall (or rounding its corner): no attacks; the press is dropped, so none fires on stopping
    const climbing = p.move === 'wallClimb' || p.move === 'corner';
    if (climbing) this.attackBuffer = this.chargeRelease = 0;
    if (!blocked && !climbing && canChain) {
      if (this.chargeRelease > 0) {
        // on the floor only: none in the air, on a wall / ceiling / wire, none for the bomb and the gun
        const c = p.grounded && !SURFACE_STATES.has(p.move) && p.move !== 'wire' ? this.chargeAttack() : null;
        if (c && this.canShoot(c) && this.spendMp(c)) this.start(c);
        this.chargeRelease = 0;
        this.attackBuffer = 0;
      } else if (this.attackBuffer > 0) {
        const next = this.choose();
        if (next && this.canShoot(next) && this.spendMp(next)) { this.attackBuffer = 0; this.start(next); }
        else if (!next || this.cooldownLeft(next.weapon as WeaponId) > 0) { /* wait: the combo window, the dash, the cooldown (the press fades meanwhile) */ }
        else this.attackBuffer = 0;
      }
    }

    const atk = this.state === 'attack' ? this.attack : null;
    const afterHit = !!atk && this.frame >= atk.startup + atk.active;
    const stiff = this.stiffened;
    // after the stiffness she moves at full speed even if the recovery is not over
    p.speedMul = atk && p.grounded && !(atk.stiff !== undefined && afterHit) ? atk.speedMul : 1;
    p.actionLock = !!atk && (!!p.plunge || ((atk.kind === 'ground' || atk.kind === 'charge' || atk.kind === 'dash') && this.frame < atk.cancelFrom) || stiff);
    if (stiff && !SURFACE_STATES.has(p.move)) {
      // movement stiffness: no horizontal motion (arrow keys ignored), gravity and vertical speed untouched
      p.forceVelX = 0;
      p.rushHover = false;
      p.vel.x = 0;
    }
    p.attackHold = !!atk;
    p.swordOpen = !!atk && isMelee(atk.weapon); // no invulnerability while she cuts (the wire's spin is no weapon attack)
    w.thread.handsBusy = !!atk;
  }

  /** Projectile attacks start only while their live limit has room, the gun only after its cooldown (no motion without a shot). */
  private canShoot(a: AttackData): boolean {
    if (a.cooldown && this.cooldownLeft(a.weapon as WeaponId) > 0) return false;
    return !a.projectile || this.world.combatSys.shotsAvailable(a) > 0;
  }

  private spendMp(a: AttackData): boolean {
    const w = this.world, p = w.player;
    if (!w.tuning.mpEnabled || !a.mpCost || w.flags.infiniteMp) return true;
    if (p.mp < a.mpCost) {
      w.fx.text(p.cx, p.box.y - 6, 'MP 부족', '#9aa0ff');
      return false;
    }
    p.mp -= a.mpCost;
    return true;
  }

  /** Pick the attack for X in the current movement situation. */
  private choose(): AttackData | null {
    const p = this.world.player;
    const moves = WEAPON_MOVES[this.weapon];
    const a = this.state === 'attack' ? this.attack : null;
    const tech = this.technique();
    if (tech) return tech;
    // dash attack: X during a ground or air dash, once per dash (a dash jump is jump/fall: air attack)
    if (DASH_MOVES.has(p.move)) {
      if (moves.dash) { // laid over the dash: a thrust once per dash, shots as the cooldown allows
        const d = ATTACKS[moves.dash];
        return isMelee(d.weapon) && p.dashAttackUsed ? null : d;
      }
      if (!p.dashAttackUsed) return this.dashAttack();
    }
    if (!p.grounded || p.move === 'wire') {
      // free air (also on the wire): the sword spins like the wire spin; walls / ceilings keep the plain air slash
      if (moves.airSpin && !SURFACE_STATES.has(p.move) && p.move !== 'corner') return this.spinAirAttack(ATTACKS[moves.airSpin]);
      return ATTACKS[moves.air];
    }
    // moving on the ground: one walking slash (legs keep walking), never the combo
    if (moves.walk && this.moveHeld && !SURFACE_STATES.has(p.move)) return ATTACKS[moves.walk];
    // combo: the next hit right after the previous one's recovery (the press may come during it)
    const c = this.comboFrom;
    if (c && c.next && c.weapon === this.weapon && this.comboTimer > 0) return ATTACKS[c.next];
    void a;
    return ATTACKS[moves.ground];
  }

  /** ↓ + X in free air, ↑ + X standing: a technique of an ability she has taken in, with the melee weapon in hand. */
  private technique(): AttackData | null {
    const w = this.world, p = w.player, m = WEAPON_MOVES[this.weapon];
    if (p.swimming) return null;
    if (m.plunge && this.downHeld && !p.grounded && (p.move === 'jump' || p.move === 'fall' || p.move === 'airDash') && w.special.has('gravity')) return ATTACKS[m.plunge];
    if (m.rise && this.upHeld && p.grounded && !SURFACE_STATES.has(p.move) && !DASH_MOVES.has(p.move) && p.move !== 'wire' && w.special.has('flame')) return ATTACKS[m.rise];
    return null;
  }

  /** Special AT is taken once, as the technique starts. Too little: the bare movement. */
  private pay(a: AttackData): AttackData {
    const w = this.world, p = w.player, paid = w.special.use(a.tech!);
    w.events.push({ type: 'technique', id: a.tech!, paid });
    if (paid) { const s = { gravity: 'gravityCharge', flame: 'flameIgnite' }[a.tech!]; w.sounds.push(s); return { ...a, attr: a.tech }; }
    w.fx.text(p.cx, p.box.y - 6, '특수 AT 부족', AT_ABILITIES[a.tech!].colors[2]);
    return { ...a, damage: a.plain ?? a.damage };
  }

  /** The charge attack of the weapon in hand (null: the bind bomb, the gun). */
  chargeAttack(): AttackData | null {
    const id = WEAPON_MOVES[this.weapon].charge;
    return id ? ATTACKS[id] : null;
  }

  /**
   * Spin air attack: hit on effect frames spinHitStartFrame..spinHitEndFrame; the recovery after the hit
   * window comes from CombatBalance (swordSpin, already in `a`). The body ball shows for the spin's
   * 10 effect frames (spinDuration), separate from the attack's recovery.
   */
  spinAirAttack(a: AttackData): AttackData {
    const t = this.world.tuning;
    const s = Math.max(1, Math.round(t.spinHitStartFrame)), e = Math.max(s, Math.round(t.spinHitEndFrame));
    const stiff = a.stiff ?? 0;
    return { ...a, startup: s - 1, active: e - s + 1, cancelFrom: e + stiff };
  }

  /** Ticks of the spin visual (body ball + slash) of a spin air attack. */
  get spinVisualFrames(): number {
    return Math.max(1, Math.round(this.world.tuning.spinDuration * 60));
  }

  /** Frames since a spin air attack started while its body ball shows (renderer), or null. */
  get spinAttackFrames(): number | null {
    return this.state === 'attack' && this.attack?.spin && this.frame < this.spinVisualFrames ? this.frame : null;
  }

  /** A melee combo hit is reserved for the end of this attack (the sword sprite stays formed into it; visual only). */
  get swordComboQueued(): boolean {
    const a = this.attack;
    return this.state === 'attack' && !!a && isMelee(a.weapon) && !!a.next && this.attackBuffer > 0;
  }

  /** A dash attack that is still inside the dash it came from: C held and dash time left (never longer than the dash). */
  get dashOn(): boolean {
    return this.state === 'attack' && this.attack?.kind === 'dash' && this.dashHeld && this.frame < this.dashLeft;
  }

  /** In a sword attack's recovery or its lockout: new attacks wait, presses stay reserved. */
  get recovering(): boolean {
    return this.lockout > 0 || (this.state === 'attack' && this.attack?.stiff !== undefined);
  }

  /** Movement stiffness right after a sword attack's hit window (CombatBalance `stiff`). */
  get stiffened(): boolean {
    const a = this.state === 'attack' ? this.attack : null;
    if (!a || a.stiff === undefined) return false;
    const end = a.startup + a.active;
    return this.frame >= end && this.frame < end + a.stiff;
  }

  /** The built dash attack of a weapon without one of its own; the rush runs at the speed of the dash it came from. */
  dashAttack(): AttackData {
    const w = this.world, p = w.player, t = w.tuning;
    const air = p.move === 'airDash' || !p.grounded;
    return buildDashAttack(this.weapon, t, air ? (p.swimming ? t.waterDashSpeed : t.airDashSpeed) : t.dashSpeed, air);
  }

  private start(a: AttackData): void {
    const w = this.world, p = w.player;
    if (a.tech) a = this.pay(a);
    if (a.plunge) {
      if (p.move === 'airDash') w.movement.endDashForAttack();
      p.plunge = 'ready';
      p.dropThrough = 0;
      this.plungeTicks = 0;
    }
    this.comboFrom = null;
    this.comboTimer = 0;
    // the previous attack's slash ends before the next one can appear (fast combos never stack)
    w.fx.clearSprites('playerSword');
    this.attack = a;
    this.state = 'attack';
    this.frame = 0;
    this.lastRehitSlot = -1;
    this.rushStopped = false;
    if (a.kind === 'dash') {
      // the dash ends here and the attack's rush takes over; it plays to the end even if C is released
      this.dir = p.dashDir;
      p.facing = this.dir;
      p.dashAttackUsed = true;
      this.attackBuffer = 0;
      this.dashLeft = p.dashFrames;
      w.movement.endDashForAttack();
      this.attacksStarted++;
      this.hitbox.reset();
      this.applyRush(a);
      return;
    }
    this.attacksStarted++;
    this.hitbox.reset();
    // orientation: away from the wall when clinging to one, otherwise facing
    if (isWallMove(p.move)) this.dir = p.clingDir > 0 ? -1 : 1;
    else this.dir = p.facing;
    p.facing = this.dir;
    if (DASH_MOVES.has(p.move)) { this.dir = p.dashDir; p.facing = this.dir; if (isMelee(a.weapon)) p.dashAttackUsed = true; }
    if (a.kind === 'charge') w.fx.ring(p.cx, p.cy, 30, 0.25);
    this.thrustFx = null;
    if (a.cooldown) this.cooling.set(a.weapon as WeaponId, Math.round(a.cooldown * 60));
    if (a.hitscan) this.fire(a);
    if (a.spin) {
      // the wire spin's slash (frame 1 now, one frame per tick), on the body centre, following it
      const t = w.tuning;
      w.fx.sprite({
        kind: SPIN_FX_KIND, x: p.cx, y: p.cy, ox: 0, oy: -p.box.h / 2, followTicks: 1 << 30,
        facing: this.dir, scale: 1, flipY: false, fps: t.spinFxFps, frames: SPIN_EFFECT_FRAME_COUNT,
        group: 'playerSword', attackId: this.attacksStarted,
      });
    }
  }

  private endAttack(): void {
    const a = this.attack;
    // the spin's slash and body ball end together (nothing of the spin stays)
    if (a?.spin) this.world.fx.sprites = this.world.fx.sprites.filter((s) => s.kind !== SPIN_FX_KIND || s.group !== 'playerSword');
    if (a && a.stiff !== undefined && this.state === 'attack') {
      const total = totalFrames(a);
      if (this.frame < total) this.lockout = Math.max(this.lockout, Math.ceil((total - this.frame) / Math.max(0.01, this.world.tuning.attackSpeed)));
      else if (a.next) { this.comboFrom = a; this.comboTimer = a.comboWindow ?? 0; }
    }
    this.world.player.forceVelX = null;
    this.world.player.plunge = null;
    this.state = 'none';
    this.attack = null;
    this.hitbox.rects = [];
  }

  /** Direction for projectiles: 8-way arrows; on a wall, away from it. */
  private shotDir(): { x: number; y: number } {
    const p = this.world.player;
    let d = this.aimDir;
    if (isWallMove(p.move) && Math.sign(d.x) === p.clingDir) d = { x: -p.clingDir, y: 0 };
    if (d.x === 0 && d.y === 0) d = { x: this.dir, y: 0 };
    return d;
  }

  private stepAttack(): void {
    const w = this.world, p = w.player, a = this.attack!;
    const prev = this.frame;
    this.frame += w.tuning.attackSpeed;
    if (p.plunge && !this.plunging(a)) return;
    const total = totalFrames(a);
    const activeStart = a.startup, activeEnd = a.startup + a.active;

    if (a.lunge && this.frame < activeEnd && !this.rushStopped) this.applyRush(a);
    else p.forceVelX = null;
    if (prev < activeStart && this.frame >= activeStart) {
      if (a.projectile) {
        const d = this.shotDir();
        const n = a.projectile.count ?? 1, spread = a.projectile.spread ?? 0;
        // live limits (needles 3, charged volley 1, bombs 2): a needle volley only fills the free slots
        const free = Math.min(n, w.combatSys.shotsAvailable(a));
        const h = this.handAtHit(a);
        const shot = w.combatSys.newShot();
        for (let i = 0; i < free; i++) {
          const ang = n > 1 ? ((i / (n - 1)) - 0.5) * spread * (Math.PI / 180) : 0;
          const c = Math.cos(ang), s = Math.sin(ang);
          w.combatSys.spawnPlayerProjectile(h.x, h.y, d.x * c - d.y * s, d.x * s + d.y * c, a, shot);
        }
        // charged needle: a pink magic ring at the hand
        if (a.kind === 'charge') { w.fx.ring(h.x, h.y, 16, 0.22); w.fx.burst(h.x, h.y, 8, '#ff8cc6', 120, 0.2, 0, 1); }
      }
      if (a.bindRadius && w.combatSys.areaBind(p.cx, p.cy, a.bindRadius) > 0) this.playScripted('bindTighten', 20);
      if (a.sound && !a.hitscan) w.sounds.push(a.sound);
      if (a.thrust) this.spawnThrustFx(a);
      else if (SWORD_ATTACK_FX[a.id]) this.spawnSwordFx(a);
      else if (a.arc) {
        const life = Math.max(0.1, (a.active / 60) / w.tuning.attackSpeed + 0.06);
        w.fx.slash(0, -6, a.arc.from, a.arc.to, a.arc.r, this.dir, a.arc.width, life, '#ff4fa8', true);
      }
    }
    if (this.frame >= activeStart && this.frame < activeEnd && a.hitboxes.length) {
      if (a.rehit && a.rehit > 1) {
        const slot = Math.floor(((this.frame - activeStart) / a.active) * a.rehit);
        if (slot !== this.lastRehitSlot) { this.lastRehitSlot = slot; this.hitbox.reset(); }
      }
      this.hitbox.rects = this.hitRects();
      if (a.attr) w.gimmicks.attr.touch(a.attr, this.hitbox.rects);
      if (this.thrustFx && this.hitbox.rects[0]) this.thrustFx.reach = this.hitbox.rects[0].w;
      if (a.stopOnHit && this.rushStopped) this.hitbox.rects = []; // no pierce: one enemy only
      let hits = this.hitbox.collect(w.hurtboxes());
      if (a.spin) hits = hits.filter((h) => this.inSpinCircle(h.id));
      if (a.stopOnHit && hits.length > 1) {
        // the nearest enemy in front takes the hit; the ones behind it are not reached
        const dist = (id: number) => { const e = w.enemies.find((en) => en.id === id); return e ? Math.abs(e.cx - p.cx) : Infinity; };
        hits = [hits.reduce((b, h) => (dist(h.id) < dist(b.id) ? h : b))];
      }
      for (const h of hits) {
        const e = w.enemies.find((en) => en.id === h.id);
        if (e) { w.combatSys.hitEnemy(e, a, a.omni ? (Math.sign(e.cx - p.cx) || this.dir) : this.dir); this.hitsLanded++; }
        if (a.stopOnHit) {
          this.rushStopped = true;
          p.forceVelX = null;
          p.vel.x = 0;
          this.hitbox.rects = [];
        }
      }
    } else {
      this.hitbox.rects = [];
    }
    if (this.frame >= total) {
      this.endAttack();
      // dash attack done: C still held and dash time left -> back into the same dash
      if (a.kind === 'dash' && this.dashHeld && !p.dead) {
        w.movement.resumeDash(this.dashLeft - Math.ceil(total / Math.max(0.01, w.tuning.attackSpeed)));
      }
    }
  }

  /** One tick of the drop: the hit window stays open until she stands on something. False: it broke off. */
  private plunging(a: AttackData): boolean {
    const w = this.world, p = w.player, end = a.startup + a.active;
    if (p.swimming || ++this.plungeTicks > 240) { this.endAttack(); return false; }
    if (this.frame >= a.startup) p.plunge = 'drop';
    if (!p.grounded) { this.frame = Math.min(this.frame, end - 1); return true; }
    // down: this tick still hits, then the recovery begins
    p.plunge = null;
    this.landed = { x: p.cx, y: p.feetY, paid: !!a.attr };
    this.frame = end - 1;
    this.hitbox.rects = this.hitRects();
    for (const h of this.hitbox.collect(w.hurtboxes())) {
      const e = w.enemies.find((q) => q.id === h.id);
      if (e) { w.combatSys.hitEnemy(e, a, Math.sign(e.cx - p.cx) || this.dir); this.hitsLanded++; }
    }
    this.frame = end;
    w.fx.dust(p.cx, p.feetY, 0, 12);
    w.sounds.push('plungeLand');
    if (a.attr) w.gravity.trigger(p.cx, p.feetY);
    else w.camera.shake(3 * w.tuning.shakeScale, 10);
    return true;
  }
  /** Where the last plunge came down (picture, tests). */
  landed: { x: number; y: number; paid: boolean } | null = null;

  /**
   * World position of the far hand at the attack's hit pose: projectiles leave the hand
   * (rig data via PoseQuery, independent of the renderer). On a wall / ceiling the body differs,
   * so the arm's shoulder-level point is used there.
   */
  handAtHit(a: AttackData): { x: number; y: number } {
    const p = this.world.player;
    const c = CLIPS[a.clip];
    // needles are shot from the left (near) hand, everything else from the weapon (far) hand
    const s = clipSocket(a.clip, c?.impact ?? 0.3, a.weapon === 'needle' ? 'handL' : 'handR');
    const feetY = p.box.y + p.box.h;
    if (SURFACE_STATES.has(p.move)) return { x: p.cx + this.dir * 12, y: p.cy - 14 };
    return { x: p.cx + s.x * this.dir, y: feetY + s.y };
  }

  /** The slash of a thrust while it is out: it is drawn exactly as far as the hit area reaches. */
  private thrustFx: SpriteFx | null = null;
  private spawnThrustFx(a: AttackData): void {
    const w = this.world, p = w.player, t = w.tuning, def = THRUST_FX[a.thrust!.fx], box = this.hitRects()[0];
    if (!box) return;
    const oy = box.y + box.h / 2 - (p.box.y + p.box.h);
    this.thrustFx = w.fx.sprite({
      kind: a.thrust!.fx, x: p.cx, y: p.box.y + p.box.h + oy, ox: 0, oy,
      followTicks: Math.ceil(a.active / Math.max(0.01, t.attackSpeed)) + 1,
      facing: this.dir, scale: 1, flipY: false, fps: t.slashFxFps, frames: def.frames, group: 'playerSword', attackId: this.attacksStarted, reach: box.w,
    });
  }

  /** Where the shot leaves the gun: the end of the barrel in the clip's hit pose (the same data the picture uses). */
  muzzle(a: AttackData): { x: number; y: number } {
    const h = this.handAtHit(a);
    return { x: h.x + this.dir * GUN_MUZZLE.x, y: h.y + GUN_MUZZLE.y };
  }

  /** The last shot: muzzle, where the line ended, enemies hit (picture, tests). */
  lastShot: { x: number; y: number; endX: number; hits: number } | null = null;

  /**
   * Hitscan (실 총): everything on the line is hit in this very tick, once; nothing flies and nothing stays. The line
   * runs from the muzzle to `range`, or to the first solid wall. An enemy so close that the barrel is already in it
   * is hit too (the piece between her body and the muzzle).
   */
  private fire(a: AttackData): void {
    const w = this.world, p = w.player, h = a.hitscan!, m = this.muzzle(a), dir = this.dir;
    const max = h.range * w.tuning.attackRangeScale, barrel = Math.abs(m.x - p.cx);
    const wall = raycast(w.collision, { x: p.cx, y: m.y }, { x: dir, y: 0 }, barrel + max);
    const len = wall ? wall.distance : barrel + max;
    const span = (from: number, to: number): AABB => ({ x: dir > 0 ? p.cx + from : p.cx - to, y: m.y - h.height / 2, w: to - from, h: h.height });
    this.hitbox.rects = len > barrel ? [span(barrel, len), span(0, barrel)] : [span(0, len)];
    const near = (id: number): number => { const e = w.enemies.find((q) => q.id === id); return e ? (dir > 0 ? e.box.x - p.cx : p.cx - e.box.x - e.box.w) : Infinity; };
    const hits = this.hitbox.collect(w.hurtboxes()).sort((q, r) => near(q.id) - near(r.id)).slice(0, 1 + h.pierce);
    let end = len;
    hits.forEach((q, i) => {
      const e = w.enemies.find((en) => en.id === q.id);
      if (!e) return;
      if (i === h.pierce) end = Math.min(len, Math.max(barrel, near(e.id) + e.box.w / 2));
      w.combatSys.hitEnemy(e, a, dir);
      this.hitsLanded++;
    });
    this.hitbox.rects = [];
    const endX = p.cx + dir * end;
    this.lastShot = { x: m.x, y: m.y, endX, hits: hits.length };
    if (a.sound) w.sounds.push(a.sound);
    const base = { y: m.y, facing: dir, scale: 1, flipY: false, fps: 60, frames: GUN_LINE.frames, attackId: this.attacksStarted, followTicks: 0, ox: 0, oy: 0 };
    if (end > barrel) w.fx.sprite({ ...base, kind: 'gunLine', x: m.x, group: 'world', reach: end - barrel });
    w.fx.sprite({ ...base, kind: 'gunFlash', x: m.x, ox: m.x - p.cx, oy: m.y - (p.box.y + p.box.h), followTicks: GUN_LINE.frames, group: 'world' });
    if (wall && !hits.length) w.fx.burst(endX, m.y, 5, '#ffb3dc', 90, 0.14, 0, 1);
  }

  /**
   * Sword slash sprite (config/SlashFx): appears on the active-start frame (same frame as the hitbox
   * and the hit pose), follows the player while the attack is active, then stays where it is and
   * fades out with its own frames. The charged ground slash starts the ground shockwave when the
   * slash reaches frame CHARGE_IMPACT_FRAME (its own timer from then on).
   */
  private spawnSwordFx(a: AttackData): void {
    const w = this.world, p = w.player, t = w.tuning;
    const use = SWORD_ATTACK_FX[a.id];
    const def = SLASH_FX[use.kind];
    const off = use.offset ?? def.offset;
    // hanging from a ceiling the body is upside down: mirror the slash vertically about the collider
    const flipY = isCeilingMove(p.move) || p.move === 'corner';
    const ox = (off[0] + t.slashFxOffsetX) * this.dir;
    const oy0 = off[1] + t.slashFxOffsetY;
    const oy = flipY ? -p.box.h - oy0 : oy0;
    const feetY = p.box.y + p.box.h;
    const dir = this.dir;
    const id = this.attacksStarted;
    w.fx.sprite({
      kind: use.kind, x: p.cx + ox, y: feetY + oy, ox, oy,
      followTicks: Math.ceil(a.active / Math.max(0.01, t.attackSpeed)),
      facing: dir,
      scale: def.scale * (use.scale ?? 1) * (a.kind === 'charge' ? t.chargeSlashFxScale : 1) * t.slashFxScale,
      flipY, fps: t.slashFxFps, frames: SLASH_FX_FRAMES, group: 'playerSword', attackId: id, anchor: use.anchor, tilt: use.tilt,
      onFrame: a.groundImpact ? { frame: CHARGE_IMPACT_FRAME - 1, fired: false, run: (fx) => this.groundImpact(dir, id, fx.x) } : undefined,
    });
  }

  /**
   * Charged sword: shockwave + floor mark where the blade meets the ground ahead (under the slash's lower end). Only on real
   * ground (searched just below the feet; stepping back toward the player if the spot is a pit or
   * a wall), never floating. Both stay at their world position. Visual only: no extra damage.
   */
  private groundImpact(dir: number, attackId: number, startX: number): void {
    const w = this.world, p = w.player, t = w.tuning;
    const feet = p.box.y + p.box.h;
    let gx = 0, gy: number | null = null;
    // start under the slash's lower end (its anchor), step back toward her if that is no floor
    const reach = Math.max(0, (startX - p.cx) * dir);
    for (let back = 0; back <= reach && gy === null; back += 8) {
      gx = p.cx + dir * (reach - back);
      if (w.collision.solidAt(gx, feet - 4)) continue; // a wall face, not floor
      for (let y = feet - 3; y <= feet + CHARGE_IMPACT_SEARCH; y++) {
        const s = w.collision.solidAt(gx, y);
        if (s) { gy = s.y; break; }
      }
    }
    if (gy === null) return;
    this.groundImpacts++;
    this.lastImpact = { x: gx, y: gy };
    w.fx.sprite({
      kind: 'slash_charge_impact', x: gx, y: gy, ox: 0, oy: 0, followTicks: 0, facing: dir,
      scale: SLASH_FX.slash_charge_impact.scale * t.slashFxScale, flipY: false,
      fps: t.slashFxFps, frames: SLASH_FX_FRAMES, group: 'world', attackId,
    });
    w.fx.groundMark(gx, gy, GROUND_MARK_W, t.groundMarkLife);
    w.camera.shake(2.5 * t.shakeScale, 8);
    for (const f of this.onGroundImpact) f(gx, gy);
  }

  /** Forward rush of a lunge / dash attack: applied by the movement layer next tick (terrain via moveX). */
  private applyRush(a: AttackData): void {
    const p = this.world.player;
    p.forceVelX = this.dir * a.lunge!;
    p.vel.x = p.forceVelX;
    p.rushHover = !!a.hover && !p.grounded;
    if (!p.grounded) p.vel.y = a.hover ? 0 : Math.min(p.vel.y, 30);
  }

  /** Spin attack: circle (Tuning.spinRadius) around the body centre vs the enemy box; outside = not hit yet. */
  private inSpinCircle(id: number): boolean {
    const w = this.world, p = w.player, r = w.tuning.spinRadius * w.tuning.attackRangeScale;
    const e = w.enemies.find((en) => en.id === id);
    if (!e) return false;
    const qx = Math.max(e.box.x, Math.min(p.cx, e.box.x + e.box.w));
    const qy = Math.max(e.box.y, Math.min(p.cy, e.box.y + e.box.h));
    if (Math.hypot(qx - p.cx, qy - p.cy) <= r) return true;
    this.hitbox.hit.delete(id);
    return false;
  }

  /** World-space hitbox rectangles of the current attack. */
  hitRects(): AABB[] {
    const a = this.attack, p = this.world.player;
    if (!a) return [];
    if (a.spin) {
      const r = this.world.tuning.spinRadius * this.world.tuning.attackRangeScale;
      return [{ x: p.cx - r, y: p.cy - r, w: r * 2, h: r * 2 }];
    }
    // debug multiplier (1 = AttackData values); scales the box about the player centre
    const k = this.world.tuning.attackRangeScale;
    return a.hitboxes.map((b) => {
      const bx = b.x * k;
      let bw = b.w * k;
      if (a.thrust) { // a thrust ends at a wall: the spear does not go through it
        const wall = raycast(this.world.collision, { x: p.cx, y: p.cy + (b.y + b.h / 2) * k }, { x: this.dir, y: 0 }, bw);
        if (wall) bw = wall.distance;
      }
      return {
        x: a.omni ? p.cx + bx : this.dir > 0 ? p.cx + bx : p.cx - bx - bw,
        y: p.cy + b.y * k,
        w: bw,
        h: b.h * k,
      };
    });
  }

  /** The spear is drawn back for a charged thrust (visual). */
  get spearHeld(): boolean {
    const p = this.world.player;
    return this.charging && this.weapon === 'spear' && this.state === 'none' && this.chargeFrames >= HOLD_POSE_FROM && p.grounded && HOLD_MOVES.has(p.move);
  }

  /** Ticks the spear has been drawn back. */
  get spearHeldFor(): number { return this.chargeFrames - HOLD_POSE_FROM; }

  /** Short visual upper-body clip that does not block input (bind hold / tighten). */
  playScripted(clip: string, frames: number): void {
    if (this.world.player.move === 'locked') return;
    this.scriptedClip = { clip, frames, total: frames };
  }

  /** Upper-body animation request for the animation layer. */
  upperAnim(): { clip: string; t: number; startupT?: number; ik?: { x: number; y: number }; ikArm?: 'near' | 'far'; twoHand?: number; now?: boolean } | null {
    const p = this.world.player;
    if (this.scriptedClip) {
      const s = this.scriptedClip;
      return { clip: s.clip, t: 1 - s.frames / s.total, ik: s.ik };
    }
    if (this.state === 'attack' && this.attack && !(this.attack.spin && this.frame >= this.spinVisualFrames)) {
      const a = this.attack;
      const d = this.shotDir();
      const ik = a.projectile ? { x: p.cx + d.x * 40, y: p.cy - 8 + d.y * 40 } : undefined;
      // sword air slash on a wall / ceiling uses the surface variants (no body flip)
      let clip = a.clip;
      if (clip === 'airSlash' && isWallMove(p.move)) clip = 'wallSlash';
      else if (clip === 'airSlash' && (isCeilingMove(p.move) || p.move === 'corner')) clip = 'ceilingSlash';
      // startupT lets the animation put the clip's hit pose (Clip.impact) on the active-start frame,
      // the same frame the hitbox and the slash effect appear
      // every sword attack is swung with both hands (the near hand grips below the front hand)
      return { clip, t: this.frame / totalFrames(a), startupT: a.startup / totalFrames(a), ik, ikArm: a.weapon === 'needle' ? 'near' : 'far', twoHand: a.weapon === 'sword' ? GRIP_SWORD : a.weapon === 'spear' ? GRIP_SPEAR : undefined, now: a.startup === 0 };
    }
    // holding X has NO pose of its own for the sword and the needle (the movement pose stays; an effect / the HUD
    // show the charge). The spear is drawn back to her side (upper body only: she walks on as before).
    if (this.spearHeld) return { clip: 'thrustHold', t: Math.min(1, (this.chargeFrames - HOLD_POSE_FROM) / 14), twoHand: GRIP_SPEAR };
    if (this.switchFrames > 0) return { clip: 'weaponSwitch', t: 1 - this.switchFrames / 12 };
    return null;
  }
}
