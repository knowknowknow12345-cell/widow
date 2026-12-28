import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { setClip, victorState } from '../enemies/VictorAI';
import type { BossRoom } from '../gimmicks/BossRoom';
import { WEAPONS } from '../combat/AttackData';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { BOSS_LINES as L } from './Stage02Text';

const T = (t: number): number => t * 16;
/** Places of the scene (tiles) in the boss room. Afterwards he is on the left and she on the right (명세 14). */
export const BOSS_SCENE = { her: 1636.4, wait: 1647.5, victorFight: 1635.6, herFight: 1650.2 } as const;
/** His leap over her: seconds, px over the floor at its top. */
const LEAP = { time: 0.62, height: 176 } as const;

/**
 * What happens before the fight with Victor Cross (STAGE 02 보스전 명세 12–14). DOM-free. She walks in, he waits
 * and smokes; at the end of his last sentence she goes for him with her ordinary dash cut, he jumps over
 * her head, and so the two have changed sides when the fight begins. Nothing here hurts either of them.
 */
export class Stage02Boss {
  private act: (() => InputState | null) | null = null;
  /** Seconds of his leap (null: none). */
  private leap: { t: number; from: number } | null = null;
  private smokeT = 0;
  private weapon: number;
  private readonly e: Enemy;

  constructor(private w: GameWorld, private room: BossRoom, private sounds: string[]) {
    this.e = room.boss!;
    this.weapon = w.combat.weaponIndex;
    w.combat.cancel();
    w.thread.abort('state');
    room.locked = true;
  }

  /** The whole room, for as long as the scene lasts. */
  get view(): { x: number; y: number } { return { x: this.room.cx, y: this.room.cy }; }

  steps(): SequenceStep[] {
    const w = this.w, p = w.player, e = this.e, s = victorState(e);
    const run = (f: () => void) => ({ type: 'event' as const, run: f });
    const wait = (seconds: number) => ({ type: 'wait' as const, seconds });
    const clip = (c: string) => run(() => setClip(s, c));
    const he = (text: string, talk: string, o: { rest?: string; expression?: string; autoAdvance?: number; typingSpeed?: number } = {}): SequenceStep => ({
      type: 'line', line: {
        ...lineFromData({ speaker: 'victor_cross', expression: o.expression, text }), autoAdvance: o.autoAdvance, typingSpeed: o.typingSpeed,
        onStart: () => setClip(s, talk), onComplete: () => { if (o.rest) setClip(s, o.rest); },
      },
    });
    const she = (text: string): SequenceStep => ({ type: 'line', line: lineFromData({ speaker: 'widow', text }) });
    return [
      // 장면 1: she comes in from the left; he has been waiting
      run(() => { this.act = this.walkTo(T(BOSS_SCENE.her)); }),
      { type: 'until', cond: () => !this.act, timeout: 3 },
      run(() => { this.room.shut(); p.facing = 1; }), wait(0.9),
      he(L.victor[0], 'smokeTalk', { rest: 'smoke' }),
      he(L.victor[1], 'smokeTalk', { rest: 'smoke' }),
      she(L.widow[0]),
      he(L.victor[2], 'smirk', { rest: 'smirk', expression: 'grin' }),
      { type: 'close' }, clip('look'), wait(1.1),
      he(L.victor[3], 'smokeTalk', { rest: 'look' }),
      he(L.victor[4], 'smirk', { rest: 'look', expression: 'grin' }),
      { type: 'close' }, clip('look'), wait(1),
      he(L.victor[5], 'smokeTalk', { expression: 'grin', typingSpeed: 15, autoAdvance: 0.2 }),
      // 장면 2: the box is gone at once, and she is on her way
      run(() => { this.cutBox?.(); this.act = this.attack(); }),
      { type: 'until', cond: () => !this.act && !this.leap && this.room.cigarette?.down !== false, timeout: 4 },
      run(() => this.settleHer()), wait(0.75),
      she(L.widow[1]),
      he(L.victor[6], 'standTalk', { rest: 'stand', expression: 'whoa' }),
      { type: 'close' }, clip('fists'), run(() => { this.sounds.push('knuckles'); }), wait(0.7),
      he(L.victor[7], 'stanceTalk', { rest: 'idle', expression: 'grin' }),
      { type: 'close' },
    ];
  }

  /** Set by the director: takes the dialogue box and portrait away in one tick. */
  cutBox: (() => void) | null = null;

  update(): void {
    const dt = FIXED_DT, w = this.w, e = this.e, s = victorState(e);
    w.player.sceneSafe = true;
    e.floating = this.leap !== null;
    e.dropThrough = this.leap !== null;
    if (this.leap) this.moveLeap(); else e.vel.set(0, 0);
    // the smoke of his cigarette
    if (s.clip === 'smoke' || s.clip === 'smokeTalk' || s.clip === 'look' || s.clip === 'smirk') {
      if ((this.smokeT += dt) > 0.16) {
        this.smokeT = 0;
        w.fx.particles.push({ x: e.cx + e.facing * 17, y: e.feetY - 93, vx: e.facing * 4 + (w.fx.rand() - 0.5) * 8, vy: -13, life: 1.5, maxLife: 1.5, color: w.fx.rand() < 0.5 ? '#7c8894' : '#a4aeb8', size: w.fx.rand() < 0.3 ? 2 : 1, gravity: -5 });
      }
    }
  }

  input(): InputState {
    if (!this.act) return InputState.EMPTY;
    const i = this.act();
    if (!i) this.act = null;
    return i ?? InputState.EMPTY;
  }

  // ------------------------------------------------------------------ beats

  private walkTo(x: number): () => InputState | null {
    const p = this.w.player;
    return () => {
      const d = x - p.cx, there = Math.abs(d) < 2 || (d < 0 && p.facing === 1);
      p.scriptSpeedMul = there ? 1 : 0.24;
      p.scriptSlowWalk = !there;
      return there ? null : InputState.of({ held: [d > 0 ? 'right' : 'left'] });
    };
  }

  /** A breath of silence, then her dash and the dash cut, with the keys a player would press. */
  private attack(): () => InputState | null {
    const w = this.w, p = w.player, e = this.e;
    let t = 0, cut = 0;
    w.combat.weaponIndex = WEAPONS.indexOf('sword');
    return () => {
      t++;
      if (t < 10) return InputState.EMPTY;
      if (t === 10) return InputState.of({ held: ['right', 'dash'], pressed: ['dash'] });
      if (!cut && (e.cx - p.cx < 104 || t > 40)) {
        cut = t;
        this.leap = { t: 0, from: e.cx };
        this.sounds.push('gravityLeap');
        w.fx.ring(e.cx, e.feetY - 8, 46, 0.3, '#b48cff');
        w.fx.burst(e.cx, e.feetY, 14, '#b48cff', 190, 0.4, 40, 2);
        w.camera.shake(3 * w.tuning.shakeScale, 12);
        return InputState.of({ held: ['right', 'dash'], pressed: ['attack'] });
      }
      if (!cut) return InputState.of({ held: ['right', 'dash'] });
      if (t - cut < 8 || w.combat.state !== 'none' || !p.grounded) return InputState.EMPTY;
      // to her side of the room, however far the cut has carried her
      const d = T(BOSS_SCENE.herFight) - p.cx;
      if (Math.abs(d) < 5 || t > 200) return null;
      p.scriptSpeedMul = 0.6;
      return InputState.of({ held: [d > 0 ? 'right' : 'left'] });
    };
  }

  private moveLeap(): void {
    const l = this.leap!, e = this.e, s = victorState(e), w = this.w;
    l.t += FIXED_DT;
    const k = Math.min(1, l.t / LEAP.time), x = l.from + (T(BOSS_SCENE.victorFight) - l.from) * k, y = this.room.floor - Math.sin(k * Math.PI) * LEAP.height;
    e.vel.set((x - e.cx) / FIXED_DT, (y - e.feetY) / FIXED_DT);
    setClip(s, k < 0.22 ? 'leap' : 'over');
    if (k >= 0.4 && !this.room.cigarette) this.room.cigarette = { x: e.cx - 6, y: e.feetY - 88, vy: -40, angle: 0, down: false, t: 0 };
    if (k < 1) return;
    this.leap = null;
    e.vel.set(0, 0);
    e.facing = 1;
    setClip(s, 'land');
    this.sounds.push('enemyLand');
    for (const d of [-1, 1]) w.fx.dust(e.cx + d * 14, this.room.floor, d, 5);
    w.camera.shake(1.6 * w.tuning.shakeScale, 8);
  }

  private settleHer(): void {
    const p = this.w.player;
    p.scriptSpeedMul = 1;
    p.scriptSlowWalk = false;
    p.facing = -1;
    if (victorState(this.e).clip === 'land') setClip(victorState(this.e), 'stand');
  }

  /** The state the fight starts from, also when the scene was skipped: he left, she right, facing each other. */
  end(skipped: boolean): void {
    const w = this.w, p = w.player, e = this.e, room = this.room;
    this.act = null;
    this.leap = null;
    if (skipped) {
      w.combat.cancel();
      w.thread.abort('state');
      w.movement.standUp();
      e.box.x = e.prevX = T(BOSS_SCENE.victorFight) - e.box.w / 2;
      e.box.y = e.prevY = room.floor - e.box.h;
      p.box.x = p.prevX = T(BOSS_SCENE.herFight) - p.box.w / 2;
      p.box.y = p.prevY = room.floor - p.box.h;
      room.cigarette = { x: T(BOSS_SCENE.victorFight) + 74, y: room.floor - 1, vy: 0, angle: 0, down: true, t: 9 };
    }
    p.vel.set(0, 0);
    p.setMove('idle');
    e.vel.set(0, 0);
    e.floating = e.dropThrough = false;
    e.facing = 1;
    setClip(victorState(e), 'idle');
    this.settleHer();
    w.combat.weaponIndex = this.weapon;
    w.combat.ensureWeaponUnlocked();
  }
}
