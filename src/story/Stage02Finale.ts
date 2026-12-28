import { WEAPONS } from '../combat/AttackData';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { setClip, victorState } from '../enemies/VictorAI';
import type { BossRoom } from '../gimmicks/BossRoom';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { VICTOR_LAST as L } from './Stage02AfterText';

const T = (t: number): number => t * 16;
/** Places (tiles): she on the left, he on the right, room for a dash between them; and where she ends up when the scene is skipped. */
export const FINALE = { her: 1635.5, victor: 1645.5, herAfter: 1654.5 } as const;
/** She strikes when he is this near (px), so that the cut carries her past him. */
const STRIKE_AT = 62;

/**
 * The end of Victor Cross (클리어 후 시나리오 명세 2–6). DOM-free. Everything his gravity held falls and she lands;
 * then the two face each other, he gives up, and in the middle of his third sentence she goes through him with
 * her ordinary dash cut. Afterwards he lies there, a thing without a body, and the way to the right is open.
 */
export class Stage02Finale {
  private act: (() => InputState | null) | null = null;
  private readonly weapon: number;
  private readonly e: Enemy;
  /** Seconds since he was cut (null: not yet). */
  cutT: number | null = null;
  /** Her sword: how much of it there should be. */
  private sword = 0;
  /** Set by the director: takes the dialogue box away in one tick. */
  cutBox: (() => void) | null = null;

  /** `late`: he was beaten on an earlier visit, so nothing is in the air any more. */
  constructor(private w: GameWorld, private room: BossRoom, private sounds: string[], private late: boolean) {
    this.e = room.boss!;
    this.weapon = w.combat.weaponIndex;
    room.scene = true;
    room.locked = true;
    w.combat.cancel();
    w.thread.abort('state');
    w.movement.standUp();
    w.movement.surface.leave();
    if (!w.player.grounded) w.player.setMove('fall'); // off the wall she was on: down with everything else
  }

  /** The whole room while things fall; then a little lower, so that both stand clear of the dialogue box. */
  get view(): { x: number; y: number } { return this.room.spec.view; }
  private get near(): { x: number; y: number } { return { x: this.view.x, y: this.room.floor - 62 }; }

  steps(): SequenceStep[] {
    const w = this.w, p = w.player, e = this.e, s = victorState(e);
    const run = (f: () => void) => ({ type: 'event' as const, run: f });
    const wait = (seconds: number) => ({ type: 'wait' as const, seconds });
    const he = (i: number, clip: string, rest: string, o: { cutAt?: number; typingSpeed?: number } = {}): SequenceStep => ({
      type: 'line', line: { ...lineFromData({ speaker: 'victor_cross', expression: 'whoa', text: L[i] }), ...o, onStart: () => setClip(s, clip), onComplete: () => setClip(s, rest) },
    });
    return [
      ...(this.late ? [] : [
        wait(1.1), { type: 'until' as const, cond: () => p.grounded && e.grounded && this.room.fallen.every((c) => c.rest !== null), timeout: 3 }, wait(0.55),
      ]),
      { type: 'fade', to: 1, seconds: 0.35 },
      run(() => this.place()), { type: 'camera', target: this.near }, wait(0.3),
      { type: 'fade', to: 0, seconds: 0.5 }, wait(0.9),
      he(0, 'pantTalk', 'pant', { typingSpeed: 14 }),
      run(() => { setClip(s, 'yield'); }), { type: 'close' }, wait(0.25),
      he(1, 'yieldTalk', 'yieldTalk'),
      he(2, 'yieldTalk', 'yieldTalk', { cutAt: 3, typingSpeed: 22 }),
      // the box is gone at once, and she is on her way
      run(() => { this.cutBox?.(); this.act = this.strike(); }),
      { type: 'until', cond: () => !this.act && this.cutT !== null && this.cutT > 1.15, timeout: 5 },
      // not a word: the sword goes, she looks to the right
      run(() => { this.sword = 0; p.facing = 1; }), wait(1),
    ];
  }

  update(): void {
    const w = this.w, p = w.player, dt = FIXED_DT;
    p.sceneSafe = true;
    p.invuln = 0;
    this.e.vel.x = 0;
    if (this.cutT !== null) this.cutT += dt;
    p.scriptSword = this.sword > p.scriptSword ? Math.min(this.sword, p.scriptSword + dt / 0.12) : Math.max(this.sword, p.scriptSword - dt / 0.4);
    const holding = p.scriptSword > 0 && w.combat.state === 'none' && !this.act;
    p.scriptUpper = holding ? { clip: 'swordHold', t: p.scriptSword } : null;
  }

  input(): InputState {
    if (!this.act) return InputState.EMPTY;
    const i = this.act();
    if (!i) this.act = null;
    return i ?? InputState.EMPTY;
  }

  // ------------------------------------------------------------------ beats

  private put(e: { box: { x: number; y: number; w: number; h: number }; prevX: number; prevY: number }, x: number): void {
    e.box.x = e.prevX = x - e.box.w / 2;
    e.box.y = e.prevY = this.room.floor - e.box.h;
  }

  /** While the picture is black: she left, he right, on one knee. */
  private place(): void {
    const w = this.w, p = w.player, s = victorState(this.e);
    this.stand(T(FINALE.her));
    this.put(this.e, T(FINALE.victor));
    this.e.vel.set(0, 0);
    this.e.facing = -1;
    s.scripted = true;
    setClip(s, 'pant');
    this.room.fallen = this.room.fallen.filter((c) => Math.abs(c.x - this.e.cx) > 74 + c.r && Math.abs(c.x - p.cx) > 34 + c.r); // none in front of either
    this.sword = p.scriptSword = 1;
    w.combat.weaponIndex = WEAPONS.indexOf('sword');
  }

  private stand(x: number): void {
    const p = this.w.player;
    this.w.movement.surface.leave();
    this.put(p, x);
    p.vel.set(0, 0);
    p.setMove('idle');
    p.facing = 1;
  }

  /** Her dash and the dash cut, with the keys a player would press. */
  private strike(): () => InputState | null {
    const w = this.w, p = w.player, e = this.e;
    let t = 0, cut = 0;
    return () => {
      t++;
      if (t < 4) return InputState.EMPTY;
      if (t === 4) return InputState.of({ held: ['right', 'dash'], pressed: ['dash'] });
      if (!cut) {
        if (e.cx - p.cx > STRIKE_AT && t < 50) return InputState.of({ held: ['right', 'dash'] });
        cut = t;
        return InputState.of({ held: ['right', 'dash'], pressed: ['attack'] });
      }
      if (this.cutT === null && t - cut >= 4) this.sever();
      if (t - cut < 10 || w.combat.state !== 'none' || !p.grounded) return InputState.EMPTY;
      // well behind him, however short the cut was
      if (p.cx < e.cx + 128 && t - cut < 80) return InputState.of({ held: ['right'] });
      return null;
    };
  }

  /** Through him: the picture stops for a moment, and he is in two. */
  private sever(): void {
    const w = this.w, e = this.e, x = e.cx, y = e.feetY - 46, s = victorState(e);
    this.cutT = 0;
    setClip(s, 'cut');
    s.clipT = 0;
    this.sounds.push('bossCut');
    w.time.hitstop(15);
    w.camera.shake(7 * w.tuning.shakeScale, 20);
    for (const [dy, k] of [[0, 1], [-5, 0.8], [5, 0.7]]) w.fx.threadGhost(x - 150 * k, y + 26 * k + dy, x + 150 * k, y - 26 * k + dy, false, 0.5 * k);
    w.fx.ring(x, y, 70, 0.35, '#ff4fa8');
    w.fx.burst(x, y, 26, '#ff4fa8', 320, 0.5, 60, 2);
    w.fx.burst(x, y, 12, '#ffd3ea', 220, 0.4, 40, 1);
  }

  /** The state she goes on from, also when the scene was skipped. */
  end(skipped: boolean): void {
    const w = this.w, p = w.player, s = victorState(this.e);
    this.act = null;
    if (skipped) {
      w.combat.cancel();
      w.thread.abort('state');
      w.movement.standUp();
      this.put(this.e, T(FINALE.victor));
      this.stand(T(FINALE.herAfter));
      this.room.fallen = this.room.fallen.filter((c) => c.rest !== null);
    }
    this.e.vel.set(0, 0);
    this.e.facing = -1;
    s.scripted = true;
    if (skipped || s.clip !== 'cut') setClip(s, 'dead');
    p.scriptUpper = null;
    p.scriptSword = 0;
    p.sceneSafe = false;
    p.facing = 1;
    w.combat.weaponIndex = this.weapon;
    w.combat.ensureWeaponUnlocked();
    this.room.finish();
    this.sounds.push('doorOpen');
  }
}
