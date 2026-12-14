import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { AABB } from '../physics/Collision';
import { ATTACKS, totalFrames, type AttackData, type SpecialWeapon } from './AttackData';
import { Hitbox } from './Hitbox';

export type CombatState = 'none' | 'attack' | 'charging' | 'guard' | 'parry' | 'bind' | 'assassinate';

export const CHARGE_FULL_FRAMES = 42;
const WALL_STATES = new Set(['wallSlide', 'wallCling', 'wallClimb']);

/**
 * Combat layer. Runs alongside the movement layer: starting an attack never
 * changes the movement state or zeroes velocity. The only coupling is
 * `player.speedMul` (ground attacks slow running) and `thread.handsBusy`
 * (threads switch to the back socket while the hands are swinging a weapon).
 */
export class CombatController {
  state: CombatState = 'none';
  attack: AttackData | null = null;
  frame = 0;
  dir: 1 | -1 = 1;
  readonly hitbox = new Hitbox('player');
  weapon: SpecialWeapon = 'whip';
  attackBuffer = 0;
  specialBuffer = 0;
  chargeFrames = 0;
  guardFrames = 0;
  stateFrames = 0;
  /** Aim direction (unit) for needles / bind. */
  aimDir = { x: 1, y: 0 };
  /** Set while bind / assassinate animations play (driven by skills). */
  scriptedClip: { clip: string; frames: number; total: number; ik?: { x: number; y: number } } | null = null;
  /** Statistics for tests / debug. */
  hitsLanded = 0;
  private lastRehitSlot = -1;

  constructor(private world: GameWorld) {}

  get charged(): boolean { return this.chargeFrames >= CHARGE_FULL_FRAMES; }

  cancel(): void {
    this.state = 'none';
    this.attack = null;
    this.chargeFrames = 0;
    this.scriptedClip = null;
  }

  update(input: InputState): void {
    const w = this.world, p = w.player, t = w.tuning;
    this.stateFrames++;
    if (p.dead || p.move === 'hurt') {
      this.cancel();
      p.speedMul = 1;
      w.thread.handsBusy = false;
      return;
    }
    // aim
    const ax = w.aim.x - p.cx, ay = w.aim.y - (p.cy - 8);
    const al = Math.hypot(ax, ay) || 1;
    this.aimDir = { x: ax / al, y: ay / al };

    if (input.pressed('weapon1')) this.weapon = 'whip';
    if (input.pressed('weapon2')) this.weapon = 'spear';
    if (input.pressed('weapon3')) this.weapon = 'needle';
    if (input.pressed('attack')) this.attackBuffer = 8;
    if (input.pressed('special')) this.specialBuffer = 8;
    if (this.attackBuffer > 0) this.attackBuffer--;
    if (this.specialBuffer > 0) this.specialBuffer--;

    if (this.scriptedClip) {
      if (--this.scriptedClip.frames <= 0) this.scriptedClip = null;
    }
    if (p.move === 'locked') { // assassination owns the body
      this.state = 'assassinate';
      this.attack = null;
      return;
    }
    if (this.state === 'assassinate') this.state = 'none';

    // ---- charge (hold attack) ----
    let releaseCharge = false;
    if (input.held('attack')) this.chargeFrames++;
    else {
      if (this.chargeFrames >= CHARGE_FULL_FRAMES) releaseCharge = true;
      this.chargeFrames = 0;
    }

    // ---- guard / parry ----
    if (input.pressed('guard')) this.guardFrames = 0;
    if (input.held('guard')) this.guardFrames++; // parry window counts from the press
    const inRecovery = this.attack && this.frame >= this.attack.startup + this.attack.active;
    if (input.held('guard') && (this.state === 'none' || this.state === 'guard' || this.state === 'charging' || inRecovery)) {
      if (this.state !== 'guard') { this.state = 'guard'; this.attack = null; this.stateFrames = 0; }
    } else if (this.state === 'guard') {
      this.state = 'none';
    }
    if (this.state === 'parry' && this.stateFrames > 14) this.state = 'none';

    if (this.state === 'guard' || this.state === 'parry') {
      p.speedMul = p.grounded ? 0 : 1;
      w.thread.handsBusy = true;
      return;
    }

    // ---- running attack ----
    if (this.state === 'attack' && this.attack) this.stepAttack();

    // ---- start new attacks ----
    const a = this.attack;
    const canChain = !a || this.state !== 'attack' || this.frame >= a.startup + a.active;
    if (releaseCharge && canChain) {
      const cost = ATTACKS.chargeSlash.mpCost ?? t.chargeCost;
      if (this.spendMp(t.chargeCost ?? cost)) this.start(ATTACKS.chargeSlash);
      void cost;
    } else if (this.attackBuffer > 0 && canChain) {
      const next = this.chooseSword();
      if (next) { this.attackBuffer = 0; this.start(next); }
    } else if (this.specialBuffer > 0 && canChain) {
      const sp = this.chooseSpecial(input);
      if (sp && (!sp.mpCost || this.spendMp(sp.mpCost))) { this.specialBuffer = 0; this.start(sp); }
      else this.specialBuffer = 0;
    }

    if (this.state === 'none' && this.chargeFrames > 14) this.state = 'charging';
    if (this.state === 'charging' && this.chargeFrames === 0) this.state = 'none';

    const atk = this.state === 'attack' ? this.attack : null;
    p.speedMul = atk && p.grounded ? atk.speedMul : 1;
    w.thread.handsBusy = !!atk;
  }

  private spendMp(cost: number): boolean {
    const w = this.world, p = w.player;
    if (w.flags.infiniteMp) return true;
    if (p.mp < cost) {
      w.fx.text(p.cx, p.box.y - 6, 'MP 부족', '#9aa0ff');
      return false;
    }
    p.mp -= cost;
    return true;
  }

  private chooseSword(): AttackData | null {
    const p = this.world.player;
    const a = this.attack;
    if (p.move === 'wireDash') return ATTACKS.wireSlash;
    if (!p.grounded || p.move === 'swing') {
      if (a && this.state === 'attack' && (a.id === 'airSlash' || a.id === 'wireSlash')) {
        return this.frame >= totalFrames(a) - a.recovery * 0.5 ? ATTACKS.airSlash : null;
      }
      return ATTACKS.airSlash;
    }
    if (p.move === 'dash') return ATTACKS.dashSlash;
    if (a && this.state === 'attack' && a.next) {
      const end = a.startup + a.active;
      if (this.frame >= end && this.frame <= end + (a.comboWindow ?? 0)) return ATTACKS[a.next];
      return null;
    }
    if (a && this.state === 'attack') return null;
    return ATTACKS.slash1;
  }

  private chooseSpecial(input: InputState): AttackData | null {
    const p = this.world.player;
    if (input.held('down') && p.grounded) return ATTACKS.threadStorm;
    switch (this.weapon) {
      case 'whip': return ATTACKS.whip;
      case 'spear': return p.move === 'dash' || !p.grounded ? ATTACKS.spearDash : ATTACKS.spear;
      case 'needle': return ATTACKS.needle;
    }
  }

  private start(a: AttackData): void {
    const w = this.world, p = w.player;
    this.attack = a;
    this.state = 'attack';
    this.frame = 0;
    this.stateFrames = 0;
    this.lastRehitSlot = -1;
    this.hitbox.reset();
    // orientation: away from the wall when wall-sliding, otherwise toward the mouse
    if (WALL_STATES.has(p.move) && p.wallDir !== 0) this.dir = p.wallDir > 0 ? -1 : 1;
    else this.dir = this.aimDir.x >= 0 ? 1 : -1;
    if (!WALL_STATES.has(p.move) && p.move !== 'wireDash') p.facing = this.dir;
    if (a.id === 'chargeSlash') w.fx.ring(p.cx, p.cy, 30, 0.25);
  }

  private stepAttack(): void {
    const w = this.world, p = w.player, a = this.attack!;
    const prev = this.frame;
    this.frame += w.tuning.attackSpeed;
    const total = totalFrames(a);
    const activeStart = a.startup, activeEnd = a.startup + a.active;

    if (a.lunge && this.frame < activeEnd) {
      p.vel.x = this.dir * a.lunge;
      if (!p.grounded) p.vel.y = Math.min(p.vel.y, 30);
    }
    if (a.projectile && prev < activeStart && this.frame >= activeStart) {
      w.combatSys.spawnNeedle(p.cx + this.dir * 6, p.cy - 8, this.aimDir.x, this.aimDir.y, a);
    }
    if (prev < activeStart && this.frame >= activeStart && a.arc) {
      const life = Math.max(0.1, (a.active / 60) / w.tuning.attackSpeed + 0.06);
      w.fx.slash(0, -6, a.arc.from, a.arc.to, a.arc.r, this.dir, a.arc.width, life, '#ff4fa8', true);
    }
    if (this.frame >= activeStart && this.frame < activeEnd && a.hitboxes.length) {
      if (a.rehit && a.rehit > 1) {
        const slot = Math.floor(((this.frame - activeStart) / a.active) * a.rehit);
        if (slot !== this.lastRehitSlot) { this.lastRehitSlot = slot; this.hitbox.reset(); }
      }
      this.hitbox.rects = this.hitRects();
      for (const h of this.hitbox.collect(w.hurtboxes())) {
        const e = w.enemies.find((en) => en.id === h.id);
        if (e) { w.combatSys.hitEnemy(e, a, this.dir); this.hitsLanded++; }
      }
    } else {
      this.hitbox.rects = [];
    }
    if (this.frame >= total) {
      this.state = 'none';
      this.attack = null;
      this.hitbox.rects = [];
    }
  }

  /** World-space hitbox rectangles of the current attack. */
  hitRects(): AABB[] {
    const a = this.attack, p = this.world.player;
    if (!a) return [];
    return a.hitboxes.map((b) => ({
      x: a.omni ? p.cx + b.x : this.dir > 0 ? p.cx + b.x : p.cx - b.x - b.w,
      y: p.cy + b.y,
      w: b.w,
      h: b.h,
    }));
  }

  /** Called by the combat system when a hit lands during the guard window. */
  isParryWindow(): boolean {
    return this.state === 'guard' && this.guardFrames <= this.world.tuning.parryWindowFrames;
  }

  onParry(): void {
    this.state = 'parry';
    this.stateFrames = 0;
  }

  /** Upper-body animation request for the animation layer. */
  upperAnim(): { clip: string; t: number; ik?: { x: number; y: number } } | null {
    if (this.scriptedClip) {
      const s = this.scriptedClip;
      return { clip: s.clip, t: 1 - s.frames / s.total, ik: s.ik };
    }
    switch (this.state) {
      case 'attack': {
        const a = this.attack!;
        const ik = a.weapon === 'needle' ? { x: this.world.player.cx + this.aimDir.x * 40, y: this.world.player.cy - 8 + this.aimDir.y * 40 } : undefined;
        return { clip: a.clip, t: this.frame / totalFrames(a), ik };
      }
      case 'charging': return { clip: 'charge', t: (this.chargeFrames % 24) / 24 };
      case 'guard': return { clip: 'guard', t: 0 };
      case 'parry': return { clip: 'parry', t: Math.min(1, this.stateFrames / 14) };
      default: return null;
    }
  }
}
