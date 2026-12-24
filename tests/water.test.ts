import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/core/GameWorld';
import { InputState } from '../src/core/Actions';
import type { GimmickSpec } from '../src/gimmicks/GimmickData';
import type { Solid } from '../src/physics/Collision';
import { flatStage, playerInsideTerrain, run, step, until } from './helpers';

/**
 * Water (STAGE 02 명세 27–33): swimming with its own numbers, the air gauge, drowning, air pockets,
 * currents, drains and sluices. Pool: floor y = 1000, surface y = 500, x 0..1600; a ledge at y = 484 left of it.
 */
const SURFACE = 500, FLOOR = 1000;
const pool = (extra: GimmickSpec[] = [], solids: Omit<Solid, 'id'>[] = [], level = SURFACE): GameWorld => {
  const stage = flatStage([
    { x: -200, y: 484, w: 200, h: 600 }, // the shore
    { x: 0, y: FLOOR, w: 1600, h: 100 },
    { x: 1600, y: 200, w: 60, h: 900 },
    ...solids,
  ]);
  stage.solids.shift(); // the helper's flat floor
  stage.zones[0].spawn = { x: -100, y: 484 };
  const w = new GameWorld(undefined, { ...stage, gimmicks: [{ id: 'sea', kind: 'water', rects: [{ x: 0, y: level, w: 1600, h: FLOOR - level }], level }, ...extra] });
  run(w, 5);
  return w;
};
const put = (w: GameWorld, x: number, feetY: number): void => { w.player.placeAt(x, feetY); w.player.vel.set(0, 0); w.player.setMove('fall'); run(w, 1); };

describe('swimming', () => {
  it('goes in and out with a splash; the land numbers are untouched', () => {
    const w = pool(), p = w.player;
    expect(p.swimming).toBe(false);
    const heard: string[] = [];
    until(w, () => { heard.push(...w.sounds); w.sounds.length = 0; return p.swimming; }, 200, ['right']);
    expect(p.swimming).toBe(true);
    run(w, 1); heard.push(...w.sounds);
    expect(heard).toContain('waterIn');
    expect(w.fx.particles.length).toBeGreaterThan(4);
    // back to the shore and up
    until(w, () => p.submerged, 100);
    until(w, () => !p.submerged, 400, ['jump']);
    run(w, 40, ['jump']);
    run(w, 40, ['left', 'jump'], ['jump']); // out of the water with a new Z, onto the ledge
    until(w, () => p.grounded, 60, ['left']);
    expect(p.swimming).toBe(false);
    expect(p.feetY).toBe(484);
    // on land: instant 280 px/s and a 140 px jump, exactly as before
    p.placeAt(-100, 484); run(w, 2);
    step(w, ['left']);
    expect(p.vel.x).toBe(-w.tuning.runSpeed);
    run(w, 3);
    step(w, ['jump'], ['jump']);
    let top = p.feetY;
    for (let i = 0; i < 60; i++) { run(w, 1, ['jump']); top = Math.min(top, p.feetY); }
    expect(484 - top).toBeGreaterThan(136);
  });

  it('is slower than running, sinks slowly by itself, faster with ↓, rises while Z is held; all at once, no drift', () => {
    const w = pool(), p = w.player, t = w.tuning;
    put(w, 400, 800);
    expect(p.move).toBe('swim');
    step(w, ['right']);
    expect(p.vel.x).toBe(t.waterSwimSpeed);
    expect(t.waterSwimSpeed).toBeLessThan(t.runSpeed);
    step(w, []);
    expect(p.vel.x).toBe(0);
    run(w, 40);
    expect(p.vel.y).toBeCloseTo(t.waterSinkSpeed, 0);
    expect(p.vel.y).toBeLessThan(t.maxFallSpeed / 5);
    run(w, 25, ['down']);
    expect(p.vel.y).toBeCloseTo(t.waterDiveSpeed, 0);
    run(w, 25, ['jump'], ['jump']);
    expect(p.vel.y).toBeCloseTo(-t.waterRiseSpeed, 0);
    // letting go: she stops rising soon and sinks again
    run(w, 40);
    expect(p.vel.y).toBeGreaterThan(0);
  });

  it('a plunge is slowed within a moment, a jump under water is only a push', () => {
    const w = pool(), p = w.player;
    p.placeAt(400, 200); p.vel.set(0, 0);
    until(w, () => p.swimming, 200);
    expect(p.vel.y).toBeGreaterThan(600);
    run(w, 25);
    expect(p.vel.y).toBeLessThan(130);
    put(w, 400, FLOOR);
    until(w, () => p.grounded, 60);
    step(w, [], ['jump']);
    run(w, 1);
    expect(p.vel.y).toBeLessThan(0);
    expect(p.vel.y).toBeGreaterThan(-w.tuning.waterRiseSpeed - 1);
  });

  it('floats with her head out, jumps out of the water with a new Z, dives with ↓', () => {
    const w = pool(), p = w.player;
    put(w, 400, 700);
    run(w, 120, ['jump'], ['jump']);
    run(w, 60);
    expect(p.box.y).toBeCloseTo(SURFACE - w.tuning.waterFloat, 0);
    expect(p.submerged).toBe(false);
    const feet = p.feetY;
    step(w, ['jump'], ['jump']);
    let top = p.feetY;
    for (let i = 0; i < 60; i++) { run(w, 1, ['jump']); top = Math.min(top, p.feetY); }
    expect(feet - top).toBeGreaterThan(125);
    expect(SURFACE - top).toBeGreaterThan(75); // ledges up to ~4 tiles above the water
    put(w, 400, 578); run(w, 30);
    run(w, 60, ['down']);
    expect(p.box.y).toBeGreaterThan(SURFACE + 40);
    // a Z pressed a little too early, still under the surface, jumps out on arrival
    until(w, () => p.box.y < SURFACE + 8, 100, ['jump']);
    step(w, ['jump'], [], ['jump']);
    run(w, 16, ['jump'], ['jump']);
    expect(p.vel.y).toBeLessThan(-300);
  });

  it('a dash is a short burst with a pause between two; attacks, needles and the 3-way wire work', () => {
    const w = pool([], [{ x: 700, y: 600, w: 40, h: 300 }, { x: 300, y: 560, w: 200, h: 20 }]), p = w.player;
    put(w, 300, 800);
    let x = p.cx;
    run(w, 30, ['right', 'dash'], ['dash']);
    const burst = p.cx - x;
    expect(burst).toBeGreaterThan(w.tuning.waterSwimSpeed * 0.5 + 25);
    const wait = p.waterDashWait;
    expect(wait).toBeGreaterThan(0);
    step(w, ['right'], ['dash']);
    expect(p.move).toBe('swim');
    run(w, 60);
    x = p.cx;
    step(w, [], ['attack']);
    expect(w.combat.state).not.toBe('none');
    until(w, () => w.combat.state === 'none', 60);
    // forward wire: straight, at the usual speed, clings to the wall under water
    put(w, 400, 800);
    const y = p.box.y;
    step(w, ['right'], ['wire']);
    until(w, () => p.move === 'wallCling', 60);
    expect(p.move).toBe('wallCling');
    expect(Math.abs(p.box.y - y)).toBeLessThan(6);
    expect(p.swimming).toBe(true);
    // ↑ wire: hangs under the slab
    put(w, 400, 800);
    step(w, ['up'], ['wire']);
    until(w, () => p.move === 'ceilingCling', 60);
    expect(p.move).toBe('ceilingCling');
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('random input: finite, never inside terrain', () => {
    const w = pool([{ id: 'c', kind: 'current', rect: { x: 600, y: 500, w: 300, h: 500 }, vx: -90, vy: 40 }], [{ x: 500, y: 700, w: 40, h: 300 }, { x: 800, y: 560, w: 200, h: 24 }]);
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const keys = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'nextWeapon'] as const;
    let held: (typeof keys)[number][] = [];
    for (let i = 0; i < 6000; i++) {
      if (rnd() < 0.12) held = keys.filter(() => rnd() < 0.3);
      step(w, held, keys.filter((k) => held.includes(k) && rnd() < 0.2));
      w.player.hp = 100; w.player.air = 100;
      expect(Number.isFinite(w.player.cx + w.player.cy + w.player.vel.x + w.player.vel.y)).toBe(true);
      if (!w.player.dead) expect(playerInsideTerrain(w)).toBe(false);
    }
  });
});

describe('air gauge', () => {
  it('runs only while fully under water: 100 lasts about 20 s; refills at the surface', () => {
    const w = pool(), p = w.player;
    run(w, 60);
    expect(p.air).toBe(100);
    put(w, 400, FLOOR);
    const n = until(w, () => p.air <= 0, 3000);
    expect(n / 60).toBeGreaterThan(19);
    expect(n / 60).toBeLessThan(21);
    p.air = 40;
    until(w, () => !p.submerged, 600, ['jump']);
    const at = p.air;
    run(w, 60);
    expect(p.air).toBeGreaterThan(at + 50);
    expect(p.submerged).toBe(false);
  });

  it('at 0: 20 HP every second, whatever the hurt invulnerability; stops at once with air; death goes the usual way', () => {
    const w = pool(), p = w.player;
    put(w, 400, FLOOR);
    p.air = 0;
    p.invuln = 99999;
    run(w, 59);
    expect(p.hp).toBe(100);
    run(w, 2);
    expect(p.hp).toBe(80);
    run(w, 60);
    expect(p.hp).toBe(60);
    p.air = 30;
    run(w, 120);
    expect(p.hp).toBe(60);
    p.air = 0;
    const n = until(w, () => p.dead, 400);
    expect(n / 60).toBeGreaterThan(2.9);
    expect(p.dead).toBe(true);
    run(w, 120);
    expect(p.dead).toBe(false);
    expect(p.air).toBe(100);
    expect(p.hp).toBe(100);
    expect(w.deaths).toBe(1);
  });

  it('held (dialogue, cutscene): nothing runs out', () => {
    const w = pool(), p = w.player;
    put(w, 400, FLOOR);
    p.air = 50;
    w.gimmicks.water.hold = true;
    run(w, 300);
    expect(p.air).toBe(50);
    w.gimmicks.water.hold = false;
    run(w, 60);
    expect(p.air).toBeCloseTo(45, 0);
  });

  it('an air pocket under a ceiling refills it and she floats there', () => {
    const w = pool([{ id: 'pk', kind: 'airPocket', rect: { x: 300, y: 700, w: 160, h: 60 } }], [{ x: 280, y: 680, w: 200, h: 20 }]), p = w.player;
    put(w, 380, 900);
    p.air = 20;
    until(w, () => !p.submerged, 300, ['jump']);
    expect(p.submerged).toBe(false);
    run(w, 90);
    expect(p.air).toBe(100);
    expect(p.box.y).toBeCloseTo(760 - w.tuning.waterFloat, 0);
    expect(playerInsideTerrain(w)).toBe(false);
  });
});

describe('currents, drains', () => {
  it('a current carries her while she swims, not while she holds on to something or flies on the wire', () => {
    const w = pool([{ id: 'c', kind: 'current', rect: { x: 200, y: 500, w: 800, h: 500 }, vx: -100, vy: 0 }], [{ x: 700, y: 600, w: 40, h: 300 }]), p = w.player;
    put(w, 500, 800);
    let x = p.cx;
    run(w, 60);
    expect(p.cx - x).toBeCloseTo(-100, 0);
    x = p.cx;
    run(w, 60, ['right']);
    expect(p.cx - x).toBeCloseTo(w.tuning.waterSwimSpeed - 100, 0);
    put(w, 500, 800);
    step(w, ['right'], ['wire']);
    const n = until(w, () => p.move === 'wallCling', 60);
    expect(n).toBeGreaterThan(0);
    x = p.cx;
    run(w, 60);
    expect(p.cx).toBe(x);
  });

  it('a drain lever lowers the water; what was under it is dry after it', () => {
    const w = pool([
      { id: 'tank', kind: 'water', rects: [{ x: -200, y: 200, w: 180, h: 284 }], level: 260, drainTo: 474, drainSpeed: 120 },
      { id: 'v', kind: 'lever', x: -40, y: 432, label: '배수 밸브', drains: ['tank'] },
    ]), p = w.player;
    const b = w.gimmicks.water.bodies.find((q) => q.spec.id === 'tank')!;
    expect(p.swimming).toBe(true);
    p.facing = 1;
    p.placeAt(-70, 484); run(w, 1);
    step(w, [], ['attack']);
    until(w, () => b.target === 474, 60);
    expect(b.target).toBe(474);
    until(w, () => b.level === 474, 300);
    expect(b.level).toBe(474);
    run(w, 5);
    expect(p.swimming).toBe(false);
    expect(p.grounded).toBe(true);
    w.respawn(); run(w, 2);
    expect(b.level).toBe(474); // stays drained
  });

  it('a stage without water: nothing changes, the gauge stays full', () => {
    const w = new GameWorld(undefined, flatStage());
    for (let i = 0; i < 100; i++) w.update(new InputState(new Set(['right']), new Set(), new Set()));
    expect(w.player.swimming).toBe(false);
    expect(w.player.air).toBe(w.tuning.airMax);
  });
});
