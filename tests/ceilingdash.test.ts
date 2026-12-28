import { describe, expect, it } from 'vitest';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import type { Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { STAND_H } from '../src/player/PlayerState';
import { makeWorld, playerInsideTerrain, run, step, until } from './helpers';

/** C on a ceiling: the floor dash upside down, feet on the ceiling; she stays on it (사용자 요청). */
type Box = { x: number; y: number; w: number; h: number; noThread?: boolean };

/** Hanging in the middle of a slab x0..x1 (underside y = 300, floor y = 400). */
function hanging(x0 = -600, x1 = 1400, extra: Box[] = []): GameWorld {
  const w = makeWorld([{ x: x0, y: 250, w: x1 - x0, h: 48 }, ...extra]);
  run(w, 1, ['up', 'jump'], ['jump']);
  until(w, () => w.player.move === 'ceilingCling', 60, ['up', 'jump']);
  expect(w.player.move).toBe('ceilingCling');
  return w;
}
const start = (w: GameWorld, d: Action = 'right'): void => { step(w, [d], ['dash']); expect(w.player.move).toBe('ceilingDash'); };

describe('ceiling dash', () => {
  it('runs along the ceiling at the air dash speed for its length, then hangs there; the air dash is back', () => {
    for (const [d, s] of [['right', 1], ['left', -1]] as const) {
      const w = hanging(), y = w.player.box.y, x = w.player.cx;
      start(w, d);
      let n = 0;
      while (n < 60) { step(w, [d, 'dash']); if (w.player.move !== 'ceilingDash') break; n++; expect(w.player.box.y).toBe(y); expect(w.player.vel.x).toBeCloseTo(s * w.tuning.airDashSpeed, 6); expect(w.player.facing).toBe(s); }
      expect(n).toBe(Math.round(w.tuning.airDashDuration * 60));
      expect((w.player.cx - x) * s).toBeCloseTo((n * w.tuning.airDashSpeed + w.tuning.ceilingMoveSpeed) / 60, 3);
      expect(w.player.move).toBe('ceilingMove'); // the arrow is still held: she walks on
      run(w, 30);
      expect(w.player.move).toBe('ceilingCling');
      expect(w.player.box.y).toBe(y);
      expect(w.player.airDashesLeft).toBe(w.tuning.airDashCount);
    }
  });

  it('letting go of C ends it on that tick; C held on does not start another', () => {
    const w = hanging();
    start(w);
    run(w, 3, ['right', 'dash']);
    const x = w.player.cx;
    step(w, [], [], ['dash']);
    expect([w.player.move, w.player.cx]).toEqual(['ceilingCling', x]);
    start(w);
    until(w, () => w.player.move !== 'ceilingDash', 60, ['right', 'dash']);
    for (let i = 0; i < 30; i++) { step(w, ['right', 'dash']); expect(w.player.move).toBe('ceilingMove'); }
  });

  it('↓ and Z drop out of it', () => {
    for (const k of ['down', 'jump'] as const) {
      const w = hanging();
      start(w);
      run(w, 2, ['right', 'dash']);
      step(w, ['right', 'dash'], [k]);
      expect(w.player.move).toBe('fall');
      until(w, () => w.player.grounded, 60);
      expect(w.player.grounded).toBe(true);
    }
  });

  it('where the ceiling ends the rest of it is an air dash; the same way in all as before', () => {
    const w = hanging(100, 240), x = w.player.cx;
    start(w);
    const seen: string[] = [];
    let ticks = 0;
    while ((w.player.move === 'ceilingDash' || w.player.move === 'airDash') && ticks < 40) { seen.push(w.player.move); step(w, ['right', 'dash']); if (w.player.move === 'ceilingDash' || w.player.move === 'airDash') ticks++; }
    expect(new Set(seen)).toEqual(new Set(['ceilingDash', 'airDash']));
    expect(ticks).toBe(Math.round(w.tuning.airDashDuration * 60));
    expect(w.player.cx - x).toBeGreaterThan((ticks * w.tuning.airDashSpeed) / 60 - 1);
    expect(w.player.airDashesLeft).toBe(0);
    expect(w.player.move).toBe('fall');
  });

  it('into a wall: over to the wall with the arrow, hanging without; never inside it', () => {
    for (const [keys, move] of [[['right', 'dash'], 'wallCling'], [['dash'], 'ceilingCling']] as [Action[], string][]) {
      const w = hanging(-600, 1400, [{ x: 260, y: 200, w: 20, h: 160 }]);
      start(w);
      for (let i = 0; i < 25; i++) { step(w, keys); expect(playerInsideTerrain(w)).toBe(false); }
      expect(w.player.move).toBe(move);
      expect(w.player.box.x + w.player.box.w).toBeCloseTo(260, 3);
    }
  });

  it('the opposite arrow turns it only with REVERSE', () => {
    for (const has of [false, true]) {
      const w = hanging();
      w.parts = new Set(has ? ['reverse'] : []);
      start(w);
      run(w, 2, ['left', 'dash']);
      expect(w.player.move).toBe('ceilingDash');
      expect(w.player.dashDir).toBe(has ? -1 : 1);
    }
  });

  it('X out of it is the dash attack as before; afterimages run', () => {
    const w = hanging();
    start(w);
    run(w, 3, ['right', 'dash']);
    expect(w.fx.afterImages.length).toBeGreaterThan(0);
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    expect(w.player.vel.x).toBeGreaterThan(0);
  });

  it('drawn as the floor dash upside down: every joint of it mirrored, the running foot on the ceiling', () => {
    const base = { facing: 1, feetX: 500, feetY: 500, vx: 650, vy: 0, runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, anchor: null, threadSocket: 'handR', upper: null } as unknown as AnimInput;
    const up = new AnimationController(), floor = new AnimationController();
    for (const a of [up, floor]) a.display.secondaryPhysics = false;
    for (let i = 0; i < 60; i++) { up.update(1 / 60, { ...base, move: 'ceilingDash' }); floor.update(1 / 60, { ...base, move: 'dash', grounded: true }); }
    expect([up.baseClip, floor.baseClip, up.facing, floor.facing]).toEqual(['ceilingDash', 'dash', -1, 1]);
    const at = (a: AnimationController, n: 'Pelvis' | 'Head' | 'HandNear' | 'HandFar' | 'FootNear' | 'FootFar' | 'ShinNear') => { const b = a.rig.bone(n), p = a.rig.bone('Pelvis'); return [(b.worldX - p.worldX) * a.facing, b.worldY - p.worldY]; };
    for (const n of ['Head', 'HandNear', 'HandFar', 'FootNear', 'FootFar', 'ShinNear'] as const) {
      const u = at(up, n), f = at(floor, n);
      expect(u[0], n).toBeCloseTo(f[0], 0);
      expect(u[1], n).toBeCloseTo(-f[1], 0);
    }
    const tops = (['FootNear', 'FootFar'] as const).map((n) => { const f = up.rig.bone(n); return Math.min(f.worldY + f.restWorld.f, f.pointAt(f.length).y); });
    expect(Math.min(...tops)).toBeCloseTo(-STAND_H, 0);
  });
});
