import { AT_ABILITIES, type AttrId } from '../config/AtAbilities';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { ABSORB_LINES } from './AbsorbText';

/** How far from what is left she stops, and how high it floats (px). */
export const ABSORB = { stand: 92, hover: 66, rise: 1.5, reach: 1.3, drain: 2.1 } as const;

/**
 * What is left of a dead ability user, and how she takes it in. DOM-free, for every stage and every attribute: the
 * director gives it the place, runs `steps()` in its dialogue and keeps the ability on `absorbed`.
 */
export class AbsorbScene {
  readonly x: number;
  readonly y: number;
  /** Seconds since it began (null: nothing there yet), how much of it has come up and how much has flowed into her. */
  t: number | null = null;
  up = 0;
  drain = 0;
  /** Her thread: 0 at her hand, 1 at the orb. Afterwards its short free end, `tip` px long. */
  thread = 0;
  tip = 0;
  /** Its colour in her thread and hand, 0..1. */
  glow = 0;
  /** Seconds since she swung the thread (null: she does not). */
  swing: number | null = null;
  private threadTo = 0;
  private threadRate = 1;
  private draining = false;
  private walkTo: number | null = null;
  private pose: { clip: string; t: number } | null = null;
  private side: 1 | -1;
  private taken = false;

  constructor(private w: GameWorld, readonly id: AttrId, at: { x: number; floor: number }, private sounds: string[], private absorbed: () => void) {
    this.x = at.x;
    this.y = at.floor - ABSORB.hover;
    this.side = at.x >= w.player.cx ? 1 : -1;
    w.combat.cancel();
    w.thread.abort('state');
    w.movement.standUp();
  }

  get view(): { x: number; y: number } { return { x: this.x - this.side * ABSORB.stand * 0.5, y: this.y + 4 }; }

  private set(clip: string | null): void { this.pose = clip ? { clip, t: 0 } : null; }

  steps(): SequenceStep[] {
    const p = this.w.player, L = ABSORB_LINES[this.id], first = this.id === 'gravity';
    const run = (f: () => void): SequenceStep => ({ type: 'event', run: f }), wait = (seconds: number): SequenceStep => ({ type: 'wait', seconds });
    const say = (i: number): SequenceStep => ({ type: 'line', line: lineFromData({ speaker: 'widow', text: L[i] }) }), close: SequenceStep = { type: 'close' };
    const reach = run(() => { this.set('absorbReach'); this.threadTo = 0.86; this.threadRate = 0.86 / ABSORB.reach; this.sounds.push('threadShow'); });
    const touch = run(() => { this.threadTo = 1; this.threadRate = 4; this.draining = true; this.sounds.push('absorbFlow'); });
    const done: SequenceStep = { type: 'until', cond: () => this.drain >= 1, timeout: 4 };
    const take = run(() => { this.take(); });
    const look = run(() => { this.set('handLook'); });
    return [
      { type: 'until', cond: () => p.grounded, timeout: 3 }, wait(first ? 0.8 : 0.5),
      run(() => { this.t = 0; this.sounds.push('residueRise'); }), { type: 'camera', target: this.view, seconds: 0.9 }, wait(0.7),
      run(() => { p.facing = this.side; }), wait(0.45),
      ...(first ? [
        say(0), close,
        run(() => { this.walkTo = this.x - this.side * ABSORB.stand; }), { type: 'until', cond: () => this.walkTo === null, timeout: 6 } as SequenceStep, wait(0.35),
        say(1), close,
        reach, wait(ABSORB.reach), say(2), close,
        touch, wait(0.35), run(() => { this.set('absorbFlinch'); }), wait(0.3), say(3), done, close, take, wait(0.45),
        look, wait(0.7), say(4), close,
        run(() => { this.set('absorbReach'); this.tip = 26; this.sounds.push('threadShow'); this.scraps(); }), wait(0.95), say(5), close,
        run(() => { this.tip = 0; this.set('handLook'); }), wait(0.6), say(6), close,
        run(() => { this.set('handFist'); }), wait(0.7), say(7), close,
      ] : [
        say(0), close,
        look, wait(0.6), say(1), close,
        run(() => { this.set(null); this.walkTo = this.x - this.side * ABSORB.stand; }), { type: 'until', cond: () => this.walkTo === null, timeout: 6 } as SequenceStep, wait(0.2),
        reach, wait(ABSORB.reach), touch, done, take, wait(0.4),
        run(() => { this.tip = 24; }), wait(0.7), say(2), close,
        run(() => { this.swing = 0; this.set('threadSwing'); this.sounds.push('riseSwing', 'flameIgnite'); }), wait(0.9),
        run(() => { this.tip = 0; this.set('handLook'); }), wait(0.3), say(3), close,
      ]),
      run(() => { this.set(null); }), wait(0.25),
    ];
  }

  private take(): void {
    if (this.taken) return;
    this.taken = true;
    const p = this.w.player, c = AT_ABILITIES[this.id].colors;
    this.draining = false;
    this.drain = 1;
    this.threadTo = this.thread = 0;
    this.w.fx.ring(p.cx, p.cy, 70, 0.5, c[1]);
    this.w.fx.burst(p.cx, p.cy, 26, c[2], 150, 0.6, 0, 1);
    this.sounds.push('absorbed');
    this.absorbed();
  }

  /** Small scrap near her thread drops to the floor as if it had grown heavy. */
  private scraps(): void {
    const w = this.w, p = w.player, f = w.fx;
    for (let i = 0; i < 12; i++) f.particles.push({ x: p.cx + this.side * (18 + f.rand() * 60), y: p.cy - 30 + f.rand() * 24, vx: 0, vy: 0, life: 0.7, maxLife: 0.7, color: i % 3 ? '#9aa0ae' : '#6b6f7c', size: i % 2 ? 2 : 1, gravity: 900 });
  }

  update(): void {
    const w = this.w, p = w.player, dt = FIXED_DT, f = w.fx, c = AT_ABILITIES[this.id].colors;
    p.sceneSafe = true;
    p.invuln = 0;
    if (this.t !== null) { this.t += dt; this.up = Math.min(1, this.up + dt / ABSORB.rise); }
    if (this.swing !== null && (this.swing += dt) > 0.9) this.swing = null;
    if (this.thread < this.threadTo) this.thread = Math.min(this.threadTo, this.thread + this.threadRate * dt);
    if (this.draining) this.drain = Math.min(1, this.drain + dt / ABSORB.drain);
    this.glow = Math.max(0, Math.min(1, this.taken ? 1 : this.drain));
    if (this.pose) this.pose.t = Math.min(1, this.pose.t + dt / 0.45);
    p.scriptUpper = this.pose ? { clip: this.pose.clip, t: this.pose.t } : null;
    // what lies about answers to it: scrap is pulled down, or embers climb
    const tick = Math.round((this.t ?? 0) * 60);
    if (this.t !== null && this.drain < 1 && tick % 5 === 0) {
      const x = this.x + (f.rand() - 0.5) * 150;
      if (this.id === 'gravity') f.particles.push({ x, y: this.y - 50 + f.rand() * 60, vx: 0, vy: 30, life: 0.6, maxLife: 0.6, color: tick % 15 ? '#8a8598' : c[2], size: tick % 10 ? 1 : 2, gravity: 700 });
      else f.particles.push({ x: this.x + (f.rand() - 0.5) * 60, y: this.y + 20, vx: (f.rand() - 0.5) * 20, vy: -40, life: 0.8, maxLife: 0.8, color: tick % 10 ? c[1] : c[2], size: tick % 15 ? 1 : 2, gravity: -60 });
    }
  }

  /** Her own steps: slowly up to it. */
  input(): InputState {
    const p = this.w.player;
    if (this.walkTo === null || !p.grounded) { p.scriptSpeedMul = 1; p.scriptSlowWalk = false; return InputState.EMPTY; }
    const dx = this.walkTo - p.cx, there = Math.abs(dx) < 2;
    if (there) { this.walkTo = null; p.facing = this.side; }
    p.scriptSpeedMul = there ? 1 : 0.22;
    p.scriptSlowWalk = !there;
    return there ? InputState.EMPTY : InputState.of({ held: [dx > 0 ? 'right' : 'left'] });
  }

  /** Over, or left out: the ability is hers either way. */
  end(): void {
    const p = this.w.player;
    this.take();
    this.pose = null;
    this.walkTo = null;
    p.scriptUpper = null;
    p.scriptSpeedMul = 1;
    p.scriptSlowWalk = false;
    p.sceneSafe = false;
    p.vel.x = 0;
  }
}
