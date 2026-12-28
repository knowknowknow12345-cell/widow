import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/camera/Camera';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { VICTOR } from '../src/enemies/VictorData';
import { airDashRect } from '../src/enemies/VictorAI';
import { Arena } from './victorstage';

/** 빅터 크로스 보스전 개선: twice the strength, and a room as large as the screen. */
const second = (): Arena => new Arena().fight().second();
const alone = (a: Arena): Arena => { a.w.flags.aiStop = true; a.e.noContact = true; a.e.hurtbox.active = false; a.e.vel.set(0, 0); return a; };
const cling = (a: Arena, y: number, side: 1 | -1): void => {
  a.put(side > 0 ? a.room.x1 - a.room.x0 - 10 : 10, a.room.ceil + y + 40);
  a.p.grounded = false;
  a.w.movement.refreshContacts();
  a.w.movement.surface.enterWall(side);
  a.go();
  expect(a.p.move).toBe('wallCling');
};
/** Everything of the room is on the screen, walls included. */
const seen = (a: Arena): boolean => {
  const c = a.w.camera, r = a.room;
  return c.x <= r.x0 - 7.9 && c.x + VIEW_W >= r.x1 + 7.9 && c.y <= r.ceil - 7.9 && c.y + VIEW_H >= r.floor + 15.9;
};

describe('strength (2)', () => {
  it('600, half of it for the second phase; the others as they were', () => {
    expect(ENEMY_DEFS.victorCross.hp).toBe(600);
    expect(ENEMY_DEFS.victorCross.humanoid!.phaseHp).toBe(300);
    expect(ENEMY_DEFS.atBoss.hp).toBe(900);
    const a = new Arena().fight();
    expect(a.d.bossBar!.hp).toBeCloseTo(1, 1);
    a.e.hp = 301; a.go(3);
    expect(a.s.mode).not.toBe('shift');
    a.e.hp = 300; a.go(2);
    expect(a.s.mode).toBe('shift');
    a.until(() => a.d.bossBar!.phase === 2, 400);
    expect(a.d.bossBar!.hp).toBeCloseTo(0.5, 1);
  });
});

describe('the room is the screen (3, 4, 5)', () => {
  it('624 × 336 inside of 640 × 360 at zoom 1; nobody is drawn or built smaller', () => {
    const a = new Arena(), r = a.room;
    expect([r.x1 - r.x0, r.floor - r.ceil]).toEqual([624, 336]);
    expect([VIEW_W, VIEW_H, a.w.tuning.cameraZoom]).toEqual([640, 360, 1]);
    expect([a.p.box.w, a.p.box.h, a.e.box.w, a.e.box.h]).toEqual([20, 80, 46, 112]);
    expect([a.w.tuning.runSpeed, a.w.tuning.wireRange, a.w.tuning.jumpHeight]).toEqual([280, 420, 140]);
  });

  it('the camera stands still with all of it in sight: scene, fight, change of phase, second phase', () => {
    const a = new Arena().enter();
    expect(a.until(() => seen(a), 240)).toBe(true); // it has come to rest while she walks in
    const b = new Arena().fight();
    b.w.flags.god = true;
    b.go(150);
    const at = { x: b.w.camera.x, y: b.w.camera.y };
    for (const held of [['right'], ['left', 'jump'], ['right', 'dash']] as const) for (let i = 0; i < 60; i++) { b.go(1, [...held]); expect(seen(b)).toBe(true); }
    b.second();
    for (let i = 0; i < 400; i++) { b.go(1, i % 80 < 40 ? ['right', 'jump'] : ['left']); if (b.p.dead) break; expect(seen(b)).toBe(true); }
    expect(b.w.camera.x).toBeCloseTo(at.x, 1);
    expect(b.w.camera.y).toBeCloseTo(at.y, 1);
    expect(b.w.camera.zoom).toBe(1);
  });

  it('they begin far apart, clear of the walls; no blow at once', () => {
    const a = new Arena().fight();
    expect(a.p.cx - a.e.cx).toBeGreaterThan(380);
    expect(a.e.cx - a.room.x0).toBeGreaterThan(60);
    expect(a.room.x1 - a.p.cx).toBeGreaterThan(60);
    expect(a.losses(() => false, 90)).toEqual([]);
  });

  it('both of them come to every place of it', () => {
    const a = alone(new Arena().fight());
    a.until(() => a.p.box.x + a.p.box.w >= a.room.x1 - 0.5, 200, ['right']);
    expect(a.p.box.x + a.p.box.w).toBeCloseTo(a.room.x1, 0);
    a.until(() => a.p.box.x <= a.room.x0 + 0.5, 300, ['left']);
    expect(a.p.box.x).toBeCloseTo(a.room.x0, 0);
    a.put(312); a.go(1, ['up'], ['wire']); // straight up: one wire to the ceiling
    a.until(() => a.p.move === 'ceilingCling', 60, ['up']);
    expect(a.p.box.y - a.room.ceil).toBeLessThan(2);
  });
});

describe('phase 1 over the whole room (6)', () => {
  it('containers come down all over it, warned about where they fall', () => {
    const xs = new Set<number>();
    for (let k = 0; k < 14; k++) {
      const a = new Arena().fight(50 + k * 131);
      a.w.flags.god = true;
      a.put(40 + ((k * 97) % 540)); a.call('crates');
      a.until(() => a.room.crates.some((c) => c.land), 90);
      for (const c of a.room.crates) xs.add(a.room.laneAt(c.land!.x));
    }
    expect(xs.size).toBe(VICTOR.crates.lanes);
  });

  it('the strike runs from any place to the far wall and not into it', () => {
    for (const [him, her] of [[80, 580], [540, 40], [300, 560]]) {
      const a = new Arena().fight();
      a.w.flags.god = true;
      a.e.box.x = a.room.x0 + him - 23; a.put(her);
      a.call('charge');
      a.until(() => a.s.step === 'recover', 240);
      const gap = her > him ? a.room.x1 - a.e.box.x - a.e.box.w : a.e.box.x - a.room.x0;
      expect(gap).toBeGreaterThan(5);
      expect(gap).toBeLessThan(24);
    }
  });

  it('the plunge finds her at the other end of the room, and a wire takes her over the wave', () => {
    const a = new Arena().fight();
    a.e.box.x = a.room.x0 + 60; a.put(420);
    a.call('plunge');
    a.until(() => a.room.mark !== null, 200);
    expect(Math.abs(a.room.mark!.x - a.p.cx)).toBeLessThan(12);
    a.until(() => a.p.cx - a.room.mark!.x > 90, 60, ['right']);
    a.until(() => a.room.waves.some((v) => v.dir === 1), 90);
    a.go(1, ['up'], ['wire']);
    expect(a.losses(() => a.room.waves.length === 0, 160, [])).toEqual([]);
  });
});

describe('phase 2: walls, air, wire (7, 8, 9, 10)', () => {
  it('spikes from wall to wall, above and below, with no gap', () => {
    const a = second();
    for (let x = a.room.x0 + 1; x < a.room.x1 - 2; x += 4) for (const y of [a.room.ceil + 6, a.room.floor - 8]) expect(a.w.gimmicks.spikes.at({ x: Math.min(x, a.room.x1 - 20), y, w: 20, h: 2 })).toBeTruthy();
  });

  it('kicked off from the middle: a tap ends just under the ceiling spikes, held on she runs into them', () => {
    const top = (hold: number): { gap: number; dead: boolean; air: number } => {
      const a = alone(second()); let gap = 1e9, n = 0;
      cling(a, 168, -1);
      a.go(1, ['jump'], ['jump']);
      for (; n < 400 && !a.p.dead && a.her.y < 250; n++) { a.go(1, n < hold ? ['jump', 'right'] : ['right']); gap = Math.min(gap, a.p.box.y - a.room.free.y0); }
      return { gap, dead: a.p.dead, air: n / 60 };
    };
    const tap = top(5), full = top(90);
    for (const h of [0, 2, 4]) expect(top(h).dead).toBe(false);
    expect(tap.dead).toBe(false);
    expect(tap.gap).toBeGreaterThan(4);
    expect(tap.gap).toBeLessThan(34);
    expect(tap.air).toBeGreaterThan(1.4);
    expect(full.dead).toBe(true);
  });

  it('from wall to wall, both ways, no parts: by the cables in the middle, and also without them', () => {
    for (const side of [1, -1] as const) for (const cables of [true, false]) {
      const a = alone(second());
      a.w.parts = new Set();
      if (!cables) a.w.thread.posts = [];
      cling(a, 160, side);
      const on = side > 0 ? 'left' : 'right', far = (): boolean => a.p.move === 'wallCling' && a.p.clingDir === -side;
      if (cables) { a.go(1, [], ['wire']); a.until(() => !a.w.thread.active, 60); a.go(1, [on], ['wire']); }
      else { a.go(14, ['jump', on], ['jump']); a.go(14, [on, 'dash'], ['dash']); a.go(2, [on]); a.go(1, [on], ['wire']); }
      expect(a.until(far, 90, [on]), `${side} ${cables}`).toBe(true);
      expect(a.p.dead).toBe(false);
    }
  });

  it('the cables hold her wire only: he, his pieces and she herself pass them; gone with the fight', () => {
    const a = second();
    a.w.flags.god = true;
    expect(a.w.thread.posts.length).toBe(1);
    const n = a.w.collision.dynamic.length;
    a.w.combatSys.defeat(a.e); a.go();
    expect(a.w.thread.posts.length).toBe(0);
    expect(a.w.collision.dynamic.length).toBe(n);
    const b = second();
    b.w.combatSys.killPlayer();
    b.until(() => !b.p.dead, 300);
    expect(b.w.thread.posts.length).toBe(0);
  });

  it('he behind the cables: the wire goes to him, not to them', () => {
    const a = second();
    a.go(3);
    a.w.flags.aiStop = true; a.e.noContact = true; a.e.vel.set(0, 0);
    a.e.box.x = a.room.x0 + 380; a.e.box.y = a.room.ceil + 100;
    cling(a, 156, -1);
    a.go(1, [], ['wire']);
    a.until(() => a.w.thread.phase === 'idle', 90);
    expect(a.e.hp).toBe(275);
  });

  it('a volley comes from many heights and both sides, one by one; pieces and dash are never under way together', () => {
    const a = second(), at: { x: number; y: number }[] = [];
    a.w.flags.god = true;
    a.mode('debris', 400);
    const from = new Set<unknown>();
    while (a.s.mode === 'debris') {
      a.go();
      for (const c of a.room.chunks) if (c.state === 'aim' && !from.has(c)) { from.add(c); at.push({ x: c.x - a.room.x0, y: c.y - a.room.ceil }); }
      expect(a.room.chunks.filter((c) => c.state === 'aim').length).toBeLessThanOrEqual(1);
    }
    expect(at.length).toBe(6);
    expect(at.some((q) => q.x < 312) && at.some((q) => q.x > 312)).toBe(true);
    expect(Math.max(...at.map((q) => q.y)) - Math.min(...at.map((q) => q.y))).toBeGreaterThan(120);
    expect(a.s.mode).toBe('airDash');
    expect(a.room.chunks.every((c) => c.state === 'scrap')).toBe(true);
  });

  it('he stays inside in every air dash, and floats back to where one wire reaches him', () => {
    for (const [y, side] of [[70, 1], [250, -1], [160, 1]] as const) {
      const a = second();
      a.w.flags.god = true;
      cling(a, y, side);
      a.mode('airDash', 1500);
      while (a.s.step !== 'recover') {
        a.go();
        const r = airDashRect(a.e);
        expect(r.x).toBeGreaterThanOrEqual(a.room.x0 - 1); expect(r.x + r.w).toBeLessThanOrEqual(a.room.x1 + 1);
        expect(a.e.box.y).toBeGreaterThan(a.room.free.y0 - 1); expect(a.e.feetY).toBeLessThan(a.room.free.y1 + 1);
      }
      a.go(60);
      expect(Math.max(a.e.box.x - a.room.x0 - 10, a.room.x1 - 10 - a.e.box.x - a.e.box.w)).toBeLessThan(420);
    }
  });
});
