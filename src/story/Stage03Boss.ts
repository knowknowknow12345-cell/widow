import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { furnaceClip, furnaceState } from '../enemies/FurnaceAI';
import { hammerHead } from '../enemies/FurnaceRig';
import type { FurnaceRoom } from '../gimmicks/FurnaceRoom';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { FURNACE_ENTRANCE, FURNACE_LAST, FURNACE_SHIFT, type FurnaceLine } from './Stage03Text';

/** Places in the room (px from its left wall): where she comes in, where the two talk, how far apart in the last scene. */
export const FURNACE_SCENE = { her: 150, from: 560, to: 372, last: 96 } as const;
export type FurnaceSceneKind = 'entrance' | 'shift' | 'defeat';

/**
 * The three scenes with FURNACE (STAGE 03 최종보스 명세 12, 17.2, 20). DOM-free. Nothing here hurts either of them, and each
 * leaves everything as the fight (or what follows it) needs it, whether it was watched or left out.
 */
export class Stage03Boss {
  /** Set by the director: takes the dialogue box away in one tick. */
  cutBox: (() => void) | null = null;
  private walkTo: number | null = null;
  /** She drags the hammer to this x. */
  private drag: number | null = null;
  private readonly e: Enemy;
  private n = 0;

  constructor(private w: GameWorld, private room: FurnaceRoom, private sounds: string[], readonly kind: FurnaceSceneKind) {
    this.e = room.boss!;
    room.scene = true;
    if (kind === 'shift') return; // she stays where she is: on the floor, on a wall, under the ceiling
    room.locked = true;
    w.combat.cancel();
    w.thread.abort('state');
    w.movement.standUp();
    if (kind === 'entrance') { this.e.box.x = this.e.prevX = room.x0 + FURNACE_SCENE.from - this.e.box.w / 2; this.e.facing = -1; furnaceClip(furnaceState(this.e), 'dragStand'); room.veil = 1; }
    else { w.movement.surface.leave(); if (!w.player.grounded) w.player.setMove('fall'); }
  }

  /** A little lower than in the fight: both stand clear of the dialogue box. */
  get view(): { x: number; y: number } { return { x: this.room.cx, y: this.room.floor - 42 }; }

  steps(): SequenceStep[] {
    const w = this.w, p = w.player, e = this.e, s = furnaceState(e), room = this.room;
    const run = (f: () => void): SequenceStep => ({ type: 'event', run: f }), wait = (seconds: number): SequenceStep => ({ type: 'wait', seconds }), close: SequenceStep = { type: 'close' };
    const clip = (c: string): SequenceStep => run(() => furnaceClip(s, c));
    /** Line `i` of a scene; hers with what the body does while she talks and after it. */
    const say = (l: readonly FurnaceLine[], i: number, talk = '', still = talk): SequenceStep => {
      const [who, text, expression] = l[i];
      return { type: 'line', line: who === 'widow' ? lineFromData({ speaker: who, expression, text }) : { ...lineFromData({ speaker: who, expression, body: this.kind === 'defeat' ? 'default' : 'hammer', text }), onStart: () => furnaceClip(s, talk), onComplete: () => furnaceClip(s, still) } };
    };
    if (this.kind === 'shift') {
      const L = FURNACE_SHIFT;
      return [
        wait(0.5), clip('pant'), wait(0.9),
        say(L, 0, 'pant'), say(L, 1, 'mad'), run(() => { this.sounds.push('furnaceLaugh'); }), say(L, 2, 'madTalk', 'mad'), say(L, 3, 'madTalk', 'mad'), close,
        clip('rip'), wait(0.36), run(() => this.vent()), wait(0.5), clip('roar'), wait(0.45),
        say(L, 4, 'roar'), say(L, 5, 'roar'), say(L, 6), close,
      ];
    }
    if (this.kind === 'defeat') {
      const L = FURNACE_LAST;
      return [
        wait(0.9), { type: 'until', cond: () => p.grounded, timeout: 3 }, wait(0.7),
        { type: 'fade', to: 1, seconds: 0.35 }, run(() => this.place()), { type: 'camera', target: this.view }, wait(0.3), { type: 'fade', to: 0, seconds: 0.5 }, wait(0.7),
        say(L, 0, 'kneelLaugh', 'kneel'), say(L, 1, 'kneelTalk', 'kneel'), say(L, 2), say(L, 3, 'kneelTalk', 'kneel'), say(L, 4), close,
        clip('kneelLaugh'), run(() => { this.sounds.push('furnaceWeak'); }), wait(1),
        say(L, 5, 'kneelTalk', 'kneel'), say(L, 6, 'kneelTalk', 'kneel'), say(L, 7), say(L, 8, 'kneelTalk', 'kneel'), say(L, 9, 'kneelTalk', 'kneel'), close,
        clip('kneelLaugh'), run(() => { this.sounds.push('furnaceWeak'); }), wait(0.9),
        say(L, 10, 'kneelTalk', 'kneel'), close, wait(0.35),
        clip('fall'), wait(0.62), run(() => { this.sounds.push('enemyLand'); w.fx.dust(e.cx - 10, room.floor, -1, 5); w.fx.dust(e.cx + 16, room.floor, 1, 5); }), wait(1.5),
        say(L, 11), close, wait(0.4),
      ];
    }
    const L = FURNACE_ENTRANCE;
    return [
      run(() => { this.walkTo = room.x0 + FURNACE_SCENE.her; }), { type: 'until', cond: () => this.walkTo === null, timeout: 5 },
      run(() => { room.shut(); this.sounds.push('scrapSlam'); w.camera.shake(3 * w.tuning.shakeScale, 12); }), wait(0.9),
      run(() => { this.drag = room.x0 + FURNACE_SCENE.to; }), { type: 'until', cond: () => this.drag === null, timeout: 6 }, wait(0.35),
      say(L, 0, 'dragTalk', 'dragStand'), say(L, 1), say(L, 2, 'dragTalk', 'dragStand'), close,
      clip('shoulder'), run(() => { this.sounds.push('furnaceSwing'); }), wait(0.6), clip('stand'),
      say(L, 3, 'standTalk', 'stand'), say(L, 4), say(L, 5, 'standTalk', 'stand'), close,
      clip('laugh'), run(() => { this.sounds.push('furnaceLaugh'); }), wait(0.8),
      say(L, 6, 'laugh', 'stand'), say(L, 7), say(L, 8, 'standTalk', 'stand'), say(L, 9, 'standTalk', 'stand'), say(L, 10), say(L, 11, 'laugh', 'stand'), close,
      clip('raise'), wait(0.42), run(() => { furnaceClip(s, 'slam'); this.sounds.push('furnaceSwing'); }), wait(0.06), run(() => this.strike()), wait(0.8),
      say(L, 12, 'madTalk', 'mad'), say(L, 13, 'madTalk', 'mad'), say(L, 14), close,
      clip('chargePrep'), run(() => { this.sounds.push('furnaceVent'); }), wait(0.36), clip('chargeHold'), wait(0.6),
    ];
  }

  update(): void {
    const w = this.w, e = this.e, s = furnaceState(e), room = this.room, f = w.fx;
    w.player.sceneSafe = true;
    if (this.kind !== 'shift') w.player.invuln = 0;
    e.vel.x = 0;
    this.n++;
    if (this.drag !== null) {
      const dx = this.drag - e.cx;
      e.facing = -1;
      if (Math.abs(dx) < 1.5) { this.drag = null; furnaceClip(s, 'dragStand'); } else {
        furnaceClip(s, 'drag');
        e.vel.x = Math.sign(dx) * Math.min(62, Math.abs(dx) / FIXED_DT);
        room.veil = Math.max(0, room.veil - FIXED_DT / 1.6);
        if (this.n % 4 === 0) { const h = hammerHead(e, s, 66); f.particles.push({ x: h.x, y: room.floor - 2, vx: 50 + f.rand() * 90, vy: -30 - f.rand() * 90, life: 0.35, maxLife: 0.35, color: f.rand() < 0.4 ? '#fff0b8' : '#ff9a3c', size: f.rand() < 0.4 ? 2 : 1, gravity: 500 }); }
        if (this.n % 34 === 1) this.sounds.push('furnaceDrag');
      }
    }
    if (s.clip === 'chargeHold' && this.n % 2 === 0) { const h = hammerHead(e, s, 30); f.particles.push({ x: h.x, y: h.y, vx: -e.facing * (120 + f.rand() * 120), vy: (f.rand() - 0.5) * 60, life: 0.3, maxLife: 0.3, color: f.rand() < 0.5 ? '#ffb03a' : '#ff5a1e', size: 2, gravity: -80 }); }
  }

  input(): InputState {
    const p = this.w.player;
    if (this.walkTo === null || !p.grounded) { p.scriptSpeedMul = 1; p.scriptSlowWalk = false; return InputState.EMPTY; }
    const dx = this.walkTo - p.cx, there = Math.abs(dx) < 2;
    if (there) { this.walkTo = null; p.facing = 1; }
    p.scriptSpeedMul = there ? 1 : 0.24;
    p.scriptSlowWalk = !there;
    return there ? InputState.EMPTY : InputState.of({ held: [dx > 0 ? 'right' : 'left'] });
  }

  // ------------------------------------------------------------------ beats

  private strike(): void {
    const w = this.w, h = hammerHead(this.e, furnaceState(this.e)), y = this.room.floor;
    this.sounds.push('furnaceSlam');
    this.room.heat = 1;
    this.room.scorches.push({ x: h.x, y, wall: false, t: 0 });
    w.camera.shake(5 * w.tuning.shakeScale, 16);
    w.fx.burst(h.x, y - 6, 30, '#ffb03a', 320, 0.6, 520, 2);
    w.fx.burst(h.x, y - 6, 12, '#fff0b8', 230, 0.4, 420, 1);
    for (const d of [-1, 1]) w.fx.dust(h.x + d * 10, y, d, 8);
  }

  /** The limiter is off: every vent of the hammer opens. */
  private vent(): void {
    const w = this.w, h = hammerHead(this.e, furnaceState(this.e));
    this.room.torn = true;
    this.room.heat = 1;
    this.sounds.push('furnaceRip', 'furnaceBlast');
    w.camera.shake(6 * w.tuning.shakeScale, 22);
    w.fx.ring(h.x, h.y, 110, 0.5, '#ff7a1e');
    w.fx.burst(h.x, h.y, 34, '#ff7a1e', 330, 0.7, -60, 3);
    w.fx.burst(h.x, h.y, 9, '#a9b1be', 260, 0.8, 700, 3);
  }

  /** The two at talking distance, whoever stood where. */
  private place(): void {
    const w = this.w, p = w.player, e = this.e, room = this.room, side = p.cx < e.cx ? -1 : 1;
    const x = Math.max(room.x0 + 170, Math.min(room.x1 - 170, e.cx));
    e.box.x = e.prevX = x - e.box.w / 2;
    e.box.y = e.prevY = room.floor - e.box.h;
    e.facing = side as 1 | -1;
    p.box.x = p.prevX = x + side * FURNACE_SCENE.last - p.box.w / 2;
    p.box.y = p.prevY = room.floor - p.box.h;
    p.vel.set(0, 0);
    p.setMove('idle');
    p.facing = -side as 1 | -1;
    w.movement.refreshContacts();
    furnaceState(e).scripted = true;
    furnaceClip(furnaceState(e), 'kneel');
  }

  /** What the scene leaves behind, also when it was left out. */
  end(skipped: boolean): void {
    const w = this.w, p = w.player, e = this.e, s = furnaceState(e), room = this.room;
    this.walkTo = this.drag = null;
    p.scriptSpeedMul = 1;
    p.scriptSlowWalk = false;
    e.vel.set(0, 0);
    room.veil = 0;
    room.scene = false;
    if (this.kind === 'shift') { room.torn = true; return; }
    if (this.kind === 'defeat') {
      if (skipped) this.place();
      s.scripted = true;
      furnaceClip(s, 'dead');
      return;
    }
    if (skipped) {
      p.box.x = p.prevX = room.x0 + FURNACE_SCENE.her - p.box.w / 2;
      p.box.y = p.prevY = room.floor - p.box.h;
      e.box.x = e.prevX = room.x0 + FURNACE_SCENE.to - e.box.w / 2;
      e.box.y = e.prevY = room.floor - e.box.h;
      w.movement.refreshContacts();
    }
    p.vel.set(0, 0);
    p.setMove('idle');
    p.facing = 1;
    e.facing = -1;
    furnaceClip(s, 'idle');
  }
}
