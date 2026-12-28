import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { OFFICE_LINES as L, SMUGGLER } from './Stage02AfterText';
import type { Clerk, ClerkPose } from './Stage02Opening';

const T = (t: number): number => t * 16;
/** The clerk's own office behind the boss room (tiles): where the two stand, and the computer on the desk. */
export const OFFICE = {
  x0: 1671.5, x1: 1710.5, ceil: 79, floor: 100,
  enter: 1674.5, her: 1685.5, herNear: 1688.5, herStrike: 1693.5, clerk: 1692.5, clerkBack: 1701.5, pc: 1697.2, reach: 34,
  bag: 1694.9,
} as const;

/**
 * 밀수업자의 사무실 (클리어 후 시나리오 명세 7–10): the man from the opening is packing. He is questioned, points
 * at his computer, and the picture goes black. DOM-free. Without a scene running it only holds what lies there.
 */
export class Stage02Office {
  readonly clerk: Clerk = { x: T(OFFICE.clerk), prevX: T(OFFICE.clerk), facing: 1, pose: 'pack', t: 0 };
  private clerkTo: number | null = null;
  private walkTo: number | null = null;
  private sword = 0;
  private raise = 0;
  running = false;

  constructor(private w: GameWorld, private sounds: string[], dead: boolean) { if (dead) this.layDown(); }

  get dead(): boolean { return this.clerk.pose === 'dead'; }
  get view(): { x: number; y: number } { return { x: T((OFFICE.x0 + OFFICE.x1) / 2), y: T(OFFICE.floor) - 62 }; }

  private layDown(): void { Object.assign(this.clerk, { x: T(OFFICE.clerkBack), prevX: T(OFFICE.clerkBack), facing: -1, pose: 'dead', t: 0 }); }
  private pose(p: ClerkPose, facing?: 1 | -1): void { const c = this.clerk; if (c.pose !== p) { c.pose = p; c.t = 0; } if (facing) c.facing = facing; }

  /** `questioned`: she knows it all already (left between the two halves of the scene): only its end. */
  steps(questioned: boolean, onQuestioned: () => void): SequenceStep[] {
    const w = this.w, p = w.player;
    this.running = true;
    const run = (f: () => void) => ({ type: 'event' as const, run: f });
    const wait = (seconds: number) => ({ type: 'wait' as const, seconds });
    const close = { type: 'close' as const };
    /** Lines with the pose he speaks in and the one he falls back to. */
    const say = (lines: readonly (readonly ['clerk' | 'widow', string])[], talk: ClerkPose, rest: ClerkPose): SequenceStep[] => lines.map(([who, text]) => ({
      type: 'line', line: { ...lineFromData({ speaker: who === 'clerk' ? SMUGGLER : 'widow', text }), onStart: () => this.pose(who === 'clerk' ? talk : rest), onComplete: () => this.pose(rest) },
    }));
    const there = { type: 'until' as const, cond: () => this.walkTo === null, timeout: 4 };
    const execution: SequenceStep[] = [
      // she lifts the sword; dark; the cut; light again, and he lies there
      run(() => { this.sword = 1; this.sounds.push('swordDraw'); }), wait(0.45),
      run(() => { this.raise = 1; }), wait(0.5),
      { type: 'fade', to: 1, seconds: 0.12 }, wait(0.3),
      run(() => { this.sounds.push('bossCut'); }), wait(0.42), run(() => { this.sounds.push('bodyFall'); }), wait(0.75),
      run(() => { this.layDown(); this.raise = 0; p.scriptUpper = null; this.put(T(OFFICE.herStrike)); }),
      { type: 'fade', to: 0, seconds: 0.5 }, wait(0.8),
      run(() => { this.sword = 0; }), wait(0.8),
    ];
    if (questioned) return [run(() => { this.pose('fear', -1); this.clerk.x = this.clerk.prevX = T(OFFICE.clerkBack); this.put(T(OFFICE.herNear)); }), wait(0.6), ...execution];
    return [
      // he does not look up: whoever comes in must be Victor
      run(() => { this.walkTo = T(OFFICE.her); }), there, wait(0.5),
      ...say(L.call, 'packTalk', 'pack'), close, wait(0.25),
      run(() => { this.pose('lookBack'); }), wait(0.55), run(() => { this.pose('startle', -1); this.sounds.push('gasp'); }), wait(0.65),
      ...say(L.seen, 'speak', 'afraid'), close,
      run(() => { this.clerkTo = T(OFFICE.clerkBack); this.pose('retreat', -1); }), { type: 'until', cond: () => this.clerkTo === null, timeout: 3 }, wait(0.3),
      ...say(L.backing, 'speak', 'afraid'), close,
      run(() => { this.pose('flinch'); }), wait(0.6),
      ...say(L.flinch, 'speak', 'afraid'), close,
      run(() => { this.walkTo = T(OFFICE.herNear); this.pose('flinch'); }), there, wait(0.35),
      ...say(L.step, 'speak', 'afraid'), close, wait(1.5),
      ...say(L.silence, 'speak', 'afraid'), close,
      run(() => { this.pose('point'); }), wait(0.55),
      ...say(L.point.slice(0, 1), 'pointTalk', 'point'), ...say(L.point.slice(1), 'plead', 'fear'), close,
      run(() => { this.pose('fear'); onQuestioned(); }),
      ...execution,
    ];
  }

  private put(x: number): void {
    const p = this.w.player;
    p.box.x = p.prevX = x - p.box.w / 2;
    p.box.y = p.prevY = T(OFFICE.floor) - p.box.h;
    p.vel.set(0, 0);
    p.setMove('idle');
    p.facing = 1;
  }

  update(): void {
    const c = this.clerk, p = this.w.player, dt = FIXED_DT;
    c.t++;
    c.prevX = c.x;
    if (!this.running) return;
    p.sceneSafe = true;
    if (this.clerkTo !== null) {
      const d = this.clerkTo - c.x, v = 74 * dt;
      if (Math.abs(d) <= v) { c.x = this.clerkTo; this.clerkTo = null; this.pose('afraid'); } else c.x += Math.sign(d) * v;
    }
    p.scriptSword = this.sword > p.scriptSword ? Math.min(this.sword, p.scriptSword + dt / 0.2) : Math.max(this.sword, p.scriptSword - dt / 0.4);
    const up = p.scriptUpper;
    if (this.raise && p.scriptSword >= 1) p.scriptUpper = { clip: 'swordRaise', t: Math.min(1, (up?.clip === 'swordRaise' ? up.t : 0) + dt / 0.3) };
    else if (p.scriptSword > 0) p.scriptUpper = { clip: 'swordHold', t: p.scriptSword };
    else p.scriptUpper = null;
  }

  input(): InputState {
    if (this.walkTo === null) return InputState.EMPTY;
    const p = this.w.player, d = this.walkTo - p.cx, there = Math.abs(d) < 2 || (d < 0 && p.facing === 1);
    if (there) this.walkTo = null;
    p.scriptSpeedMul = there ? 1 : 0.24;
    p.scriptSlowWalk = !there;
    return there ? InputState.EMPTY : InputState.of({ held: ['right'] });
  }

  end(skipped: boolean): void {
    const p = this.w.player;
    this.running = false;
    this.walkTo = this.clerkTo = null;
    this.sword = this.raise = 0;
    if (skipped) { this.w.combat.cancel(); this.layDown(); this.put(T(OFFICE.herStrike)); }
    p.scriptSword = 0;
    p.scriptUpper = null;
    p.scriptSpeedMul = 1;
    p.scriptSlowWalk = false;
    p.sceneSafe = false;
  }
}
