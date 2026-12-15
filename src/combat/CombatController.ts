import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { AABB } from '../physics/Collision';
import { frames } from '../config/Tuning';
import { ATTACKS, WEAPONS, WEAPON_MOVES, buildDashAttack, totalFrames, type AttackData, type WeaponId } from './AttackData';
import { Hitbox } from './Hitbox';
import { isCeilingMove, isWallMove } from '../player/PlayerState';

export type CombatState = 'none' | 'attack' | 'assassinate';

const WIRE_MOVES = new Set(['wireFire', 'wire', 'wireSpin']);

/**
 * Combat layer (spec 12-13). Runs alongside the movement layer:
 * - X press: immediate basic attack of the equipped weapon (ground / air / combo), or the
 *   dash attack during a ground / air dash (once per dash; a dash jump uses the air attack).
 * - X held: charge builds (independently of attacks and movement). Releasing
 *   after `chargeTime` fires the weapon's charge attack; an early release does nothing.
 * - A / S: previous / next weapon, any time; resets the charge (temporary rule).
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
  weaponIndex = 0;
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

  constructor(private world: GameWorld) {}

  get weapon(): WeaponId { return WEAPONS[this.weaponIndex]; }
  get prevWeapon(): WeaponId { return WEAPONS[(this.weaponIndex + WEAPONS.length - 1) % WEAPONS.length]; }
  get nextWeapon(): WeaponId { return WEAPONS[(this.weaponIndex + 1) % WEAPONS.length]; }
  get chargeMax(): number { return frames(this.world.tuning.chargeTime); }
  get charged(): boolean { return this.charging && this.chargeFrames >= this.chargeMax; }
  /** 0..1 charge progress. */
  get chargeRatio(): number { return this.charging ? Math.min(1, this.chargeFrames / Math.max(1, this.chargeMax)) : 0; }

  cancel(): void {
    this.world.player.forceVelX = null;
    this.state = 'none';
    this.attack = null;
    this.hitbox.rects = [];
    this.resetCharge();
    this.scriptedClip = null;
  }

  resetCharge(): void {
    this.charging = false;
    this.chargeFrames = 0;
    this.chargedFrames = 0;
    this.chargeRelease = 0;
  }

  /** Cycle weapons; the running attack keeps its own data (spec 12.3). */
  switchWeapon(delta: number): void {
    this.weaponIndex = (this.weaponIndex + delta + WEAPONS.length) % WEAPONS.length;
    this.weaponSwitches++;
    this.switchFrames = 12;
    this.resetCharge();
  }

  update(input: InputState): void {
    const w = this.world, p = w.player;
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
    if (input.pressed('attack')) {
      this.attackBuffer = 8;
      this.charging = true; // charge counts from the press
      this.chargeFrames = 0;
      this.chargedFrames = 0;
    } else if (this.attackBuffer > 0 && p.move !== 'wireSpin') this.attackBuffer--;
    if (this.charging) {
      if (input.held('attack')) {
        this.chargeFrames++;
        if (this.chargeFrames === this.chargeMax) {
          w.fx.ring(p.cx, p.cy - 4, 26, 0.25);
          w.fx.burst(p.cx, p.cy - 4, 10, '#ff8cc6', 90, 0.3, 0, 2);
        }
        if (this.charged) this.chargedFrames++;
      } else {
        if (this.chargeFrames >= this.chargeMax) this.chargeRelease = 10;
        this.charging = false;
        this.chargeFrames = 0;
        this.chargedFrames = 0;
      }
    }
    if (this.chargeRelease > 0 && p.move !== 'wireSpin') this.chargeRelease--;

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
    if (a0 && this.state === 'attack' && (a0.kind === 'ground' || (a0.kind === 'charge' && !a0.lunge))) {
      if (!p.grounded || p.move === 'dash' || WIRE_MOVES.has(p.move)) this.endAttack();
    }
    // the wire spin replaces weapon attacks while it lasts
    if (p.move === 'wireSpin' && this.attack) this.endAttack();

    if (this.state === 'attack' && this.attack) this.stepAttack();

    // ---- start new attacks ----
    const a = this.attack;
    const canChain = !a || this.state !== 'attack' || this.frame >= a.cancelFrom;
    const blocked = p.move === 'wireSpin' || p.move === 'wireFire';
    if (!blocked && canChain) {
      if (this.chargeRelease > 0) {
        const c = ATTACKS[WEAPON_MOVES[this.weapon].charge];
        if (this.spendMp(c)) this.start(c);
        this.chargeRelease = 0;
        this.attackBuffer = 0;
      } else if (this.attackBuffer > 0) {
        const next = this.choose();
        if (next && this.spendMp(next)) { this.attackBuffer = 0; this.start(next); }
        else if (!next) { /* wait for the combo window */ }
        else this.attackBuffer = 0;
      }
    }

    const atk = this.state === 'attack' ? this.attack : null;
    p.speedMul = atk && p.grounded ? atk.speedMul : 1;
    p.actionLock = !!atk && (atk.kind === 'ground' || atk.kind === 'charge' || atk.kind === 'dash') && this.frame < atk.cancelFrom;
    w.thread.handsBusy = !!atk;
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
    // dash attack: X during a ground or air dash, once per dash (a dash jump is jump/fall: air attack)
    if ((p.move === 'dash' || p.move === 'airDash') && !p.dashAttackUsed) return this.dashAttack();
    if (!p.grounded || p.move === 'wire') return ATTACKS[moves.air];
    if (a && a.next && a.weapon === this.weapon) {
      const end = a.startup + a.active;
      if (this.frame >= end && this.frame <= end + (a.comboWindow ?? 0)) return ATTACKS[a.next];
      if (this.frame < end) return null; // too early: keep the press buffered
    }
    return ATTACKS[moves.ground];
  }

  /** The dash attack of the equipped weapon; the rush runs at the speed of the dash it came from. */
  dashAttack(): AttackData {
    const w = this.world, p = w.player, t = w.tuning;
    const air = p.move === 'airDash' || !p.grounded;
    return buildDashAttack(this.weapon, t, air ? t.airDashSpeed : t.dashSpeed, air);
  }

  private start(a: AttackData): void {
    const w = this.world, p = w.player;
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
    if (a.kind === 'charge') w.fx.ring(p.cx, p.cy, 30, 0.25);
  }

  private endAttack(): void {
    this.world.player.forceVelX = null;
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
    const total = totalFrames(a);
    const activeStart = a.startup, activeEnd = a.startup + a.active;

    if (a.lunge && this.frame < activeEnd && !this.rushStopped) this.applyRush(a);
    else p.forceVelX = null;
    if (prev < activeStart && this.frame >= activeStart) {
      if (a.projectile) {
        const d = this.shotDir();
        const n = a.projectile.count ?? 1, spread = a.projectile.spread ?? 0;
        for (let i = 0; i < n; i++) {
          const ang = n > 1 ? ((i / (n - 1)) - 0.5) * spread * (Math.PI / 180) : 0;
          const c = Math.cos(ang), s = Math.sin(ang);
          w.combatSys.spawnPlayerProjectile(p.cx + d.x * 8, p.cy - 8 + d.y * 8, d.x * c - d.y * s, d.x * s + d.y * c, a);
        }
      }
      if (a.bindRadius && w.combatSys.areaBind(p.cx, p.cy, a.bindRadius) > 0) this.playScripted('bindTighten', 20);
      if (a.arc) {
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
      if (a.stopOnHit && this.rushStopped) this.hitbox.rects = []; // no pierce: one enemy only
      let hits = this.hitbox.collect(w.hurtboxes());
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
    if (this.frame >= total) this.endAttack();
  }

  /** Forward rush of a lunge / dash attack: applied by the movement layer next tick (terrain via moveX). */
  private applyRush(a: AttackData): void {
    const p = this.world.player;
    p.forceVelX = this.dir * a.lunge!;
    p.vel.x = p.forceVelX;
    p.rushHover = !!a.hover && !p.grounded;
    if (!p.grounded) p.vel.y = a.hover ? 0 : Math.min(p.vel.y, 30);
  }

  /** World-space hitbox rectangles of the current attack. */
  hitRects(): AABB[] {
    const a = this.attack, p = this.world.player;
    if (!a) return [];
    // debug multiplier (1 = AttackData values); scales the box about the player centre
    const k = this.world.tuning.attackRangeScale;
    return a.hitboxes.map((b) => {
      const bx = b.x * k, bw = b.w * k;
      return {
        x: a.omni ? p.cx + bx : this.dir > 0 ? p.cx + bx : p.cx - bx - bw,
        y: p.cy + b.y * k,
        w: bw,
        h: b.h * k,
      };
    });
  }

  /** Upper-body animation request for the animation layer. */
  /** Short visual upper-body clip that does not block input (bind hold / tighten). */
  playScripted(clip: string, frames: number): void {
    if (this.world.player.move === 'locked') return;
    this.scriptedClip = { clip, frames, total: frames };
  }

  upperAnim(): { clip: string; t: number; startupT?: number; ik?: { x: number; y: number } } | null {
    const p = this.world.player;
    if (this.scriptedClip) {
      const s = this.scriptedClip;
      return { clip: s.clip, t: 1 - s.frames / s.total, ik: s.ik };
    }
    if (this.state === 'attack' && this.attack) {
      const a = this.attack;
      const d = this.shotDir();
      const ik = a.projectile ? { x: p.cx + d.x * 40, y: p.cy - 8 + d.y * 40 } : undefined;
      // sword air slash on a wall / ceiling uses the surface variants (no body flip)
      let clip = a.clip;
      if (clip === 'airSlash' && isWallMove(p.move)) clip = 'wallSlash';
      else if (clip === 'airSlash' && (isCeilingMove(p.move) || p.move === 'corner')) clip = 'ceilingSlash';
      // startupT lets the animation put the clip's hit pose (Clip.impact) on the active-start frame,
      // the same frame the hitbox and the slash effect appear
      return { clip, t: this.frame / totalFrames(a), startupT: a.startup / totalFrames(a), ik };
    }
    if (this.charging && this.chargeFrames > 2) {
      if (this.chargeFrames <= 10) return { clip: 'chargeStart', t: (this.chargeFrames - 2) / 8 };
      if (this.charged && this.chargedFrames < 12) return { clip: 'chargeComplete', t: this.chargedFrames / 12 };
      return this.charged ? { clip: 'chargeFull', t: (this.chargedFrames % 20) / 20 } : { clip: 'charge', t: (this.chargeFrames % 24) / 24 };
    }
    if (this.switchFrames > 0) return { clip: 'weaponSwitch', t: 1 - this.switchFrames / 12 };
    return null;
  }
}
