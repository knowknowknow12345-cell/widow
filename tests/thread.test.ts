import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { solveRope } from '../src/physics/RopeConstraint';
import { makeWorld, mouseAt, run } from './helpers';
import type { GameWorld } from '../src/core/GameWorld';

/** World with a high ceiling beam to swing from, player launched into the air. */
function swingWorld(): GameWorld {
  const w = makeWorld([{ x: 380, y: 100, w: 40, h: 10 }]);
  w.player.placeAt(250, 300);
  w.player.vel.set(0, 0);
  return w;
}

function attachSwing(w: GameWorld, tx: number, ty: number, held: any[] = []) {
  w.update(InputState.of({ pressed: ['swing'], held: ['swing', ...held], mouse: mouseAt(w, tx, ty) }));
}

describe('rope constraint', () => {
  it('removes only the outward radial velocity and keeps the tangential part', () => {
    // anchor at origin, body directly below beyond the rope length, moving right and down
    const r = solveRope(0, 101, 200, 150, 0, 0, 100, 1 / 60, 1000);
    expect(r.taut).toBe(true);
    expect(r.vx).toBeCloseTo(200, 5); // tangential kept
    expect(r.vy).toBeCloseTo(0, 5); // outward removed
    expect(r.correction.y).toBeCloseTo(-1, 5);
  });
  it('slack rope does nothing', () => {
    const r = solveRope(0, 50, 10, -20, 0, 0, 100, 1 / 60, 1000);
    expect(r.taut).toBe(false);
    expect(r.vx).toBe(10);
    expect(r.vy).toBe(-20);
  });
  it('inward velocity is untouched', () => {
    const r = solveRope(0, 101, 0, -50, 0, 0, 100, 1 / 60, 1000);
    expect(r.vy).toBe(-50);
  });
});

describe('web swing', () => {
  it('attaching does not change velocity', () => {
    const w = swingWorld();
    w.player.vel.set(123, -40);
    const before = { x: w.player.vel.x, y: w.player.vel.y };
    // check velocity change in the attach tick equals gravity only
    attachSwing(w, 400, 110);
    expect(w.thread.mode).toBe('swing');
    expect(w.player.vel.x).toBeCloseTo(before.x, 0);
    expect(Math.abs(w.player.vel.y - (before.y + w.tuning.gravity / 60))).toBeLessThan(1);
  });

  it('behaves like a pendulum: swings through the bottom and back up, rope length held', () => {
    const w = swingWorld();
    attachSwing(w, 400, 110);
    const a = w.thread.anchor!;
    const L = w.thread.swing.length;
    let minX = Infinity, maxX = -Infinity, maxDistErr = 0;
    for (let i = 0; i < 240; i++) {
      w.update(InputState.of({ held: ['swing'] }));
      const d = Math.hypot(w.player.cx - a.x, w.player.cy - a.y);
      maxDistErr = Math.max(maxDistErr, d - L);
      minX = Math.min(minX, w.player.cx);
      maxX = Math.max(maxX, w.player.cx);
    }
    expect(w.thread.mode).toBe('swing');
    expect(maxDistErr).toBeLessThan(1.5); // never stretches beyond the rope
    expect(minX).toBeLessThan(a.x - 60);
    expect(maxX).toBeGreaterThan(a.x + 60); // passed the bottom and rose on the other side
  });

  it('releasing keeps momentum (with configured boost)', () => {
    const w = swingWorld();
    attachSwing(w, 400, 110);
    for (let i = 0; i < 40; i++) w.update(InputState.of({ held: ['swing'] }));
    const v = { x: w.player.vel.x, y: w.player.vel.y };
    expect(Math.abs(v.x)).toBeGreaterThan(150);
    w.update(InputState.of({ released: ['swing'] }));
    expect(w.thread.mode).toBe('none');
    // one tick of free flight after release
    expect(w.player.vel.x).toBeCloseTo(v.x * w.tuning.swingReleaseBoost, -1);
    expect(Math.sign(w.player.vel.x)).toBe(Math.sign(v.x));
  });

  it('pumping with A/D adds energy', () => {
    const energy = (pump: boolean) => {
      const w = swingWorld();
      attachSwing(w, 400, 110);
      let maxSpeed = 0;
      for (let i = 0; i < 400; i++) {
        const dir = w.player.vel.x >= 0 ? 'right' : 'left';
        w.update(InputState.of({ held: pump ? ['swing', dir] : ['swing'] }));
        maxSpeed = Math.max(maxSpeed, w.player.vel.length());
      }
      return maxSpeed;
    };
    expect(energy(true)).toBeGreaterThan(energy(false) * 1.15);
  });

  it('W/S adjusts rope length within limits', () => {
    const w = swingWorld();
    attachSwing(w, 400, 110);
    const L0 = w.thread.swing.length;
    for (let i = 0; i < 30; i++) w.update(InputState.of({ held: ['swing', 'up'] }));
    expect(w.thread.swing.length).toBeLessThan(L0 - 30);
    for (let i = 0; i < 600; i++) w.update(InputState.of({ held: ['swing', 'up'] }));
    expect(w.thread.swing.length).toBeGreaterThanOrEqual(w.tuning.swingMinLength);
  });

  it('can re-attach repeatedly in the air (continuous swinging)', () => {
    const w = makeWorld([{ x: 300, y: 100, w: 30, h: 10 }, { x: 500, y: 100, w: 30, h: 10 }, { x: 700, y: 100, w: 30, h: 10 }]);
    w.player.placeAt(200, 250);
    let attaches = 0;
    for (const bx of [315, 515, 715]) {
      attachSwing(w, bx, 110);
      if (w.thread.mode === 'swing') attaches++;
      for (let i = 0; i < 30; i++) w.update(InputState.of({ held: ['swing', 'right'] }));
      w.update(InputState.of({ released: ['swing'] }));
      for (let i = 0; i < 4; i++) w.update(InputState.of({ held: ['right'] }));
      expect(w.player.grounded).toBe(false);
    }
    expect(attaches).toBe(3);
    expect(w.thread.attachCount).toBe(3);
  });

  it('cannot attach to no-thread surfaces or beyond range', () => {
    const w = makeWorld([{ x: 380, y: 200, w: 40, h: 10, noThread: true }]);
    attachSwing(w, 400, 210);
    expect(w.thread.mode).toBe('none');
    const w2 = makeWorld([{ x: 380, y: -400, w: 40, h: 10 }]);
    attachSwing(w2, 400, -390);
    expect(w2.thread.mode).toBe('none');
  });

  it('rope blocked by terrain releases instead of pushing into walls', () => {
    const w = makeWorld([{ x: 380, y: 100, w: 40, h: 10 }, { x: 330, y: 160, w: 10, h: 120 }]);
    w.player.placeAt(250, 300);
    attachSwing(w, 395, 110);
    // the post between body and anchor should cut it quickly or the body slides around it without overlap
    for (let i = 0; i < 120; i++) {
      w.update(InputState.of({ held: ['swing', 'right'] }));
      expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
    }
  });
});

describe('wire dash', () => {
  it('moves at high speed toward the anchor without teleporting', () => {
    const w = makeWorld([{ x: 450, y: 250, w: 60, h: 20 }]);
    const x0 = w.player.cx;
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 470, 268) }));
    expect(w.thread.mode).toBe('wire');
    expect(w.player.move).toBe('wireDash');
    const perFrame: number[] = [];
    let last = w.player.cx;
    for (let i = 0; i < 60 && w.thread.mode === 'wire'; i++) {
      w.update();
      perFrame.push(Math.hypot(w.player.cx - last, 0));
      last = w.player.cx;
    }
    expect(Math.max(...perFrame)).toBeLessThan(w.tuning.wireSpeed / 60 + 1);
    expect(w.player.cx).toBeGreaterThan(x0 + 150);
    expect(w.thread.mode).toBe('none');
  });

  it('never passes through an obstacle at any speed', () => {
    const w = makeWorld([{ x: 600, y: 100, w: 40, h: 300 }, { x: 400, y: 330, w: 8, h: 70 }]);
    w.tuning.wireSpeed = 1500;
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 600, 360) }));
    expect(w.thread.mode).toBe('wire');
    for (let i = 0; i < 60; i++) {
      w.update();
      expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
      expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(400 + 1e-3);
    }
  });

  it('arriving on a wall clings to it; jump right after arrival works', () => {
    const w = makeWorld([{ x: 500, y: 0, w: 40, h: 400 }]);
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 500, 300) }));
    for (let i = 0; i < 60 && w.thread.mode === 'wire'; i++) w.update();
    expect(w.player.move).toBe('wallCling');
    w.update(InputState.of({ pressed: ['jump'] }));
    expect(w.player.vel.y).toBeLessThan(-100);
  });

  it('can be cancelled mid-flight keeping part of the speed', () => {
    const w = makeWorld([{ x: 480, y: 250, w: 60, h: 20 }]);
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 490, 268) }));
    expect(w.thread.mode).toBe('wire');
    for (let i = 0; i < 6; i++) w.update();
    const vx = w.player.vel.x;
    w.update(InputState.of({ pressed: ['wire'] }));
    expect(w.thread.mode).toBe('none');
    expect(w.player.vel.x).toBeGreaterThan(vx * 0.3);
  });

  it('jump during wire dash keeps momentum', () => {
    const w = makeWorld([{ x: 480, y: 250, w: 60, h: 20 }]);
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 490, 268) }));
    expect(w.thread.mode).toBe('wire');
    for (let i = 0; i < 8; i++) w.update();
    w.update(InputState.of({ pressed: ['jump'] }));
    expect(w.thread.mode).toBe('none');
    expect(w.player.vel.x).toBeGreaterThan(200);
    expect(w.player.vel.y).toBeLessThan(-100);
  });

  it('swing -> release -> wire dash chain in the air', () => {
    const w = makeWorld([{ x: 0, y: 100, w: 3000, h: 10 }]);
    w.player.placeAt(250, 300);
    attachSwing(w, 400, 110);
    for (let i = 0; i < 40; i++) w.update(InputState.of({ held: ['swing', 'right'] }));
    w.update(InputState.of({ released: ['swing'] }));
    expect(w.player.grounded).toBe(false);
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, w.player.cx + 150, 108) }));
    expect(w.thread.mode).toBe('wire');
  });
});

describe('thread leap', () => {
  it('jumps higher than a normal jump and respects charges', () => {
    const w = makeWorld();
    const y0 = w.player.feetY;
    w.update(InputState.of({ pressed: ['threadJump'] }));
    let minY = y0;
    for (let i = 0; i < 60; i++) { w.update(); minY = Math.min(minY, w.player.feetY); }
    expect(y0 - minY).toBeGreaterThan(w.tuning.jumpHeight * 1.3);
    // in the air again: no charges left until landing
    const w2 = makeWorld();
    w2.update(InputState.of({ pressed: ['threadJump'] }));
    for (let i = 0; i < 20; i++) w2.update();
    const vy = w2.player.vel.y;
    w2.update(InputState.of({ pressed: ['threadJump'] }));
    expect(w2.player.vel.y).toBeGreaterThanOrEqual(vy);
  });
  it('direction control with A/D', () => {
    const w = makeWorld();
    w.update(InputState.of({ pressed: ['threadJump'], held: ['right'] }));
    expect(w.player.vel.x).toBeGreaterThan(100);
  });
});
