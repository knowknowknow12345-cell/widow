import { describe, expect, it } from 'vitest';
import { CollisionWorld, type Solid } from '../src/physics/Collision';
import { raycast, lineOfSight } from '../src/physics/Raycast';
import { FixedStepper } from '../src/core/GameLoop';
import { Transform2D } from '../src/math/Transform2D';
import { createTuning, loadTuning, resetTuning, saveTuning, DEFAULT_TUNING } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { clientToInternal } from '../src/rendering/Screen';
import { ACTIONS, ACTION_LABELS, DEFAULT_BINDINGS, InputState, OFFICIAL_ACTIONS, loadBindings, saveBindings, cloneBindings } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { Camera } from '../src/camera/Camera';

const solid = (id: number, x: number, y: number, w: number, h: number, extra: Partial<Solid> = {}): Solid =>
  ({ id, x, y, w, h, ...extra });

describe('swept AABB collision', () => {
  const world = new CollisionWorld([solid(1, 100, 0, 10, 100), solid(2, 0, 200, 400, 20), solid(3, 0, 150, 50, 6, { oneWay: true })]);

  it('never tunnels through a thin wall at extreme speed', () => {
    const box = { x: 0, y: 10, w: 14, h: 40 };
    const r = world.moveX(box, 5000);
    expect(r.hit?.id).toBe(1);
    expect(box.x + box.w).toBeCloseTo(100, 5);
  });

  it('stops on the floor when falling fast', () => {
    const box = { x: 200, y: 0, w: 14, h: 40 };
    const r = world.moveY(box, 10000);
    expect(r.hit?.id).toBe(2);
    expect(box.y + box.h).toBeCloseTo(200, 5);
  });

  it('one-way platform blocks only from above and supports drop-through', () => {
    const box = { x: 10, y: 100, w: 14, h: 40 };
    expect(world.moveY(box, 50).hit?.id).toBe(3);
    expect(box.y + box.h).toBeCloseTo(150);
    const up = { x: 10, y: 160, w: 14, h: 30 };
    expect(world.moveY(up, -100).hit).toBeNull();
    const drop = { x: 10, y: 110, w: 14, h: 40 };
    expect(world.moveY(drop, 20, true).hit).toBeNull();
  });

  it('touching probes detect walls and ground', () => {
    const box = { x: 86, y: 10, w: 14, h: 40 };
    expect(world.touching(box, 'right')?.id).toBe(1);
    const g = { x: 200, y: 160, w: 14, h: 40 };
    expect(world.touching(g, 'down')?.id).toBe(2);
  });

  it('depenetrate pushes a box out of a solid', () => {
    const box = { x: 95, y: 10, w: 14, h: 40 };
    expect(world.depenetrate(box)).toBe(true);
    expect(world.overlapsSolid(box)).toBe(false);
  });
});

describe('raycast', () => {
  const world = new CollisionWorld([solid(1, 100, 0, 10, 100), solid(2, 0, 150, 50, 6, { oneWay: true })]);
  it('hits the nearest face with a normal', () => {
    const hit = raycast(world, { x: 0, y: 50 }, { x: 1, y: 0 }, 500)!;
    expect(hit.point.x).toBeCloseTo(100);
    expect(hit.normal).toEqual({ x: -1, y: 0 });
  });
  it('respects max distance', () => {
    expect(raycast(world, { x: 0, y: 50 }, { x: 1, y: 0 }, 50)).toBeNull();
  });
  it('one-way platforms only for threads', () => {
    expect(raycast(world, { x: 20, y: 100 }, { x: 0, y: 1 }, 200)).toBeNull();
    expect(raycast(world, { x: 20, y: 100 }, { x: 0, y: 1 }, 200, { includeOneWay: true })?.solid.id).toBe(2);
  });
  it('line of sight', () => {
    expect(lineOfSight(world, { x: 0, y: 50 }, { x: 90, y: 50 })).toBe(true);
    expect(lineOfSight(world, { x: 0, y: 50 }, { x: 200, y: 50 })).toBe(false);
  });
});

describe('fixed timestep', () => {
  it('produces the same number of steps for different refresh rates', () => {
    const count = (hz: number) => {
      const s = new FixedStepper();
      let n = 0;
      for (let i = 0; i < hz * 2; i++) n += s.advance(1 / hz);
      return n;
    };
    expect(count(30)).toBe(120);
    expect(Math.abs(count(144) - 120)).toBeLessThanOrEqual(1);
    expect(Math.abs(count(240) - 120)).toBeLessThanOrEqual(1);
  });
  it('clamps huge deltas', () => {
    const s = new FixedStepper();
    expect(s.advance(10)).toBeLessThanOrEqual(6);
    expect(s.advance(NaN)).toBe(0);
  });
  it('simulation result does not depend on display refresh rate', () => {
    const run = (hz: number) => {
      const w = new GameWorld();
      const s = new FixedStepper();
      const input = InputState.of({ held: ['right'] });
      for (let i = 0; i < hz; i++) {
        const n = s.advance(1 / hz);
        for (let k = 0; k < n; k++) w.update(input);
      }
      return w.player.box.x;
    };
    expect(run(144)).toBeCloseTo(run(60), 0);
    expect(run(30)).toBeCloseTo(run(60), 0);
  });
});

describe('transform', () => {
  it('composes parent and child', () => {
    const parent = Transform2D.fromTRS(10, 0, Math.PI / 2);
    const child = Transform2D.fromTRS(5, 0, 0);
    const p = parent.multiply(child).apply(0, 0);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(5);
  });
});

describe('tuning + bindings persistence', () => {
  it('saves, loads and resets', () => {
    const st = new MemoryStorage();
    const t = createTuning();
    t.runSpeed = 222;
    saveTuning(t, st);
    const t2 = createTuning();
    expect(loadTuning(t2, st)).toBe(true);
    expect(t2.runSpeed).toBe(222);
    resetTuning(t2);
    expect(t2.runSpeed).toBe(DEFAULT_TUNING.runSpeed);
  });
  it('ignores corrupt data', () => {
    const st = new MemoryStorage();
    st.setItem('wft.tuning.v3', '{bad json');
    const t = createTuning();
    expect(loadTuning(t, st)).toBe(false);
    expect(t.runSpeed).toBe(DEFAULT_TUNING.runSpeed);
  });
  it('official controls match the spec exactly (keyboard only, no mouse)', () => {
    const b = DEFAULT_BINDINGS;
    expect(b.left).toEqual(['ArrowLeft']);
    expect(b.right).toEqual(['ArrowRight']);
    expect(b.up).toEqual(['ArrowUp']);
    expect(b.down).toEqual(['ArrowDown']);
    expect(b.jump).toEqual(['KeyZ']);
    expect(b.attack).toEqual(['KeyX']);
    expect(b.dash).toEqual(['KeyC']);
    expect(b.wire).toEqual(['KeyV']);
    expect(b.prevWeapon).toEqual(['KeyA']);
    expect(b.nextWeapon).toEqual(['KeyS']);
    expect(b.pause).toEqual(['Escape']);
    for (const codes of Object.values(b)) for (const c of codes) expect(c.startsWith('Mouse')).toBe(false);
    // test-only keys never reuse an official key
    const official = new Set([...OFFICIAL_ACTIONS].flatMap((a) => b[a]));
    for (const a of ACTIONS) if (!OFFICIAL_ACTIONS.has(a)) for (const c of b[a]) expect(official.has(c)).toBe(false);
    for (const a of ACTIONS) if (!OFFICIAL_ACTIONS.has(a) && a.startsWith('test')) expect(ACTION_LABELS[a]).toContain('[테스트]');
  });
  it('bindings roundtrip (storage helper)', () => {
    const st = new MemoryStorage();
    const b = cloneBindings(DEFAULT_BINDINGS);
    b.testSneak = ['KeyQ'];
    saveBindings(b, st);
    expect(loadBindings(st).testSneak).toEqual(['KeyQ']);
    expect(DEFAULT_BINDINGS.testSneak).toEqual(['KeyD']);
  });
  it('direction8 normalises diagonals and returns null with no arrows', () => {
    expect(InputState.of({ held: [] }).direction8()).toBeNull();
    const d = InputState.of({ held: ['up', 'right'] }).direction8()!;
    expect(Math.hypot(d.x, d.y)).toBeCloseTo(1, 6);
    expect(d.x).toBeGreaterThan(0); expect(d.y).toBeLessThan(0);
    expect(InputState.of({ held: ['left', 'right'] }).direction8()).toBeNull();
  });
});

describe('screen mapping', () => {
  it('maps client coords to internal pixels for any CSS size / offset', () => {
    const rect = { left: 100, top: 50, width: 1920, height: 1080 };
    expect(clientToInternal(100 + 960, 50 + 540, rect)).toEqual({ x: 320, y: 180 });
    const small = { left: 0, top: 30, width: 480, height: 270 };
    const p = clientToInternal(240, 30 + 135, small);
    expect(p.x).toBeCloseTo(320);
    expect(p.y).toBeCloseTo(180);
  });
  it('camera shake does not affect aim conversion', () => {
    const cam = new Camera({ x0: 0, y0: 0, x1: 5000, y1: 5000 });
    cam.snapTo(1000, 1000);
    const before = cam.screenToWorld(100, 100);
    cam.shake(10, 30);
    cam.update(1000, 1000, 0, 0, createTuning(), 1 / 60, false);
    expect(cam.screenToWorld(100, 100).x).toBeCloseTo(before.x, 0);
  });
});

describe('stage', () => {
  it('player spawns standing on ground in every zone', () => {
    const w = new GameWorld();
    for (const z of w.stage.zones) {
      w.teleport(z.id);
      for (let i = 0; i < 30; i++) w.update();
      expect(w.player.grounded, `zone ${z.id}`).toBe(true);
      expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
    }
  });
});
