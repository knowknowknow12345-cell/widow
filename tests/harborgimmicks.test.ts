import { describe, expect, it } from 'vitest';
import { LEVER_HEIGHT, type FallingContainerSpec, type GimmickSpec, type MovingBlockSpec, type SpikeDir, type SpikesSpec } from '../src/gimmicks/GimmickData';
import { spikeHitRect } from '../src/gimmicks/Spikes';
import { blockAt, containerAt, fallTime } from '../src/gimmicks/MovingSolids';
import type { GameWorld } from '../src/core/GameWorld';
import { gimmickWorld, playerInsideTerrain, run, step, until } from './helpers';

/** Reusable harbour gimmicks (STAGE 02 명세 15, 18, 19, 33): spikes, falling containers, moving blocks, levers. */

const spikes = (dir: SpikeDir, x: number, y: number, w: number, h: number): SpikesSpec => ({ id: `s-${dir}-${x}`, kind: 'spikes', dir, rect: { x, y, w, h } });

describe('spikes: instant death', () => {
  it('the lethal box is inside the drawn metal, never outside it', () => {
    for (const dir of ['up', 'down', 'left', 'right'] as const) {
      const s = spikes(dir, 100, 100, dir === 'up' || dir === 'down' ? 96 : 16, dir === 'up' || dir === 'down' ? 16 : 96), h = spikeHitRect(s);
      expect(h.x).toBeGreaterThanOrEqual(s.rect.x);
      expect(h.y).toBeGreaterThanOrEqual(s.rect.y);
      expect(h.x + h.w).toBeLessThanOrEqual(s.rect.x + s.rect.w);
      expect(h.y + h.h).toBeLessThanOrEqual(s.rect.y + s.rect.h);
    }
  });

  it('floor, ceiling, left and right wall spikes kill on contact at full HP; standing next to them does not', () => {
    const cases: [SpikesSpec, (w: GameWorld) => void][] = [
      [spikes('up', 260, 384, 64, 16), (w) => run(w, 30, ['right'])],
      [spikes('down', 180, 260, 64, 16), (w) => run(w, 20, ['jump'], ['jump'])],
      [spikes('left', 264, 300, 16, 100), (w) => run(w, 30, ['right'])], // on a wall to the right
      [spikes('right', 120, 300, 16, 100), (w) => run(w, 30, ['left'])],
    ];
    for (const [s, act] of cases) {
      const w = gimmickWorld([s]);
      run(w, 60);
      expect(w.player.dead, `${s.dir} at rest`).toBe(false);
      act(w);
      expect(w.player.dead, s.dir).toBe(true);
      expect(w.player.hp).toBe(0);
    }
  });

  it('kills through the hurt invulnerability, a dash, the wire spin invulnerability and at any max HP', () => {
    const w1 = gimmickWorld([spikes('up', 260, 384, 64, 16)]);
    w1.player.invuln = 600;
    w1.tuning.maxHp = 9999; w1.player.hp = 9999;
    run(w1, 30, ['right', 'dash'], ['dash']);
    expect(w1.player.dead).toBe(true);
    const w2 = gimmickWorld([spikes('up', 180, 384, 40, 16)]);
    w2.player.placeAt(200, 200);
    w2.player.spinInvuln = 600;
    until(w2, () => w2.player.dead, 60);
    expect(w2.player.dead).toBe(true);
  });

  it('the wire does not carry her through a row, however fast it is', () => {
    for (const speed of [1100, 2500]) {
      const w = gimmickWorld([spikes('down', 380, 290, 16, 40)], [{ x: 560, y: 100, w: 40, h: 300 }, { x: 380, y: 270, w: 16, h: 20 }]);
      w.tuning.wireSpeed = speed;
      w.player.placeAt(200, 380);
      run(w, 1); // in the air
      step(w, [], ['wire']);
      expect(w.thread.lastResult).toBe('terrain');
      until(w, () => w.player.dead || w.player.move === 'wallCling', 120);
      expect(w.player.dead, `wire speed ${speed}`).toBe(true);
    }
  });

  it('a very fast fall cannot skip a thin row', () => {
    const w = gimmickWorld([spikes('up', 180, 330, 40, 8)]);
    w.tuning.maxFallSpeed = 2000; w.tuning.gravity = 6000;
    w.player.placeAt(200, -400);
    until(w, () => w.player.dead || w.player.grounded, 200);
    expect(w.player.dead).toBe(true);
  });

  it('a death on spikes restarts at the checkpoint like any other death', () => {
    const w = gimmickWorld([spikes('up', 260, 384, 64, 16)]);
    run(w, 30, ['right']);
    expect(w.player.dead).toBe(true);
    run(w, 115);
    expect(w.player.dead).toBe(false);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    expect(w.player.cx).toBeCloseTo(200, 0);
    expect(w.deaths).toBe(1);
  });

  it('enemies knocked into spikes go down too', () => {
    const w = gimmickWorld([spikes('up', 330, 384, 64, 16)], [], [{ kind: 'guard', x: 300, y: 400 }]);
    const e = w.enemies[0];
    e.vel.x = 400; e.hitstun = 30;
    run(w, 20);
    expect(e.down).toBe(true);
  });
});

const container = (extra: Partial<FallingContainerSpec> = {}): FallingContainerSpec =>
  ({ id: 'c1', kind: 'fallingContainer', x: 300, w: 160, h: 100, top: 120, bottom: 400, warn: 1, cycle: { period: 6, rest: 1.5, lift: 1.5 }, ...extra });

describe('falling container', () => {
  it('hang → warning (0.8–1.2 s) → fall → rest → lift → hang, every period', () => {
    const s = container(), tf = fallTime(280);
    const hang = 6 - 1 - tf - 3;
    expect(containerAt(s, hang * 0.5).phase).toBe('hang');
    expect(containerAt(s, hang + 0.5)).toMatchObject({ phase: 'warn', bottom: 120 });
    expect(containerAt(s, hang + 1 + tf * 0.5).phase).toBe('fall');
    expect(containerAt(s, hang + 1 + tf + 0.1)).toMatchObject({ phase: 'rest', bottom: 400 });
    expect(containerAt(s, hang + 1 + tf + 1.6).phase).toBe('lift');
    expect(containerAt(s, 6 + hang * 0.5).phase).toBe('hang');
  });

  it('coming down on her kills, also through the hurt invulnerability', () => {
    const w = gimmickWorld([container()]);
    w.player.placeAt(380, 400);
    w.player.invuln = 9999;
    expect(until(w, () => w.gimmicks.solids.containers[0].phase === 'warn')).toBeGreaterThan(0);
    expect(w.player.dead).toBe(false);
    until(w, () => w.player.dead, 200);
    expect(w.player.dead).toBe(true);
    expect(['fall', 'rest']).toContain(w.gimmicks.solids.containers[0].phase);
  });

  it('leaving the marked area during the warning is always enough', () => {
    const w = gimmickWorld([container()]);
    w.player.placeAt(380, 400);
    until(w, () => w.gimmicks.solids.containers[0].phase === 'warn');
    run(w, 20); // reaction time
    run(w, 200, ['left']);
    expect(w.player.dead).toBe(false);
  });

  it('at rest it is an ordinary block: walk into it, stand on it, cling to it', () => {
    const w = gimmickWorld([container({ cycle: { period: 60, rest: 50, lift: 2, offset: 6 } })]);
    const p = w.player, c = w.gimmicks.solids.containers[0];
    until(w, () => c.phase === 'rest', 600);
    run(w, 60, ['right']);
    expect(p.box.x + p.box.w).toBeCloseTo(300, 1);
    run(w, 40, ['right', 'jump'], ['jump']); // up its side: onto the top or hanging on the wall
    expect(until(w, () => p.grounded && Math.abs(p.feetY - 300) < 1, 200, ['right', 'up'])).toBeGreaterThanOrEqual(0);
    run(w, 60);
    expect(p.dead).toBe(false);
    expect(p.hp).toBe(100);
  });

  it('takes a wire on its side and carries whoever hangs there or stands on it back up', () => {
    const w = gimmickWorld([container({ cycle: { period: 20, rest: 3, lift: 2, offset: 15 } })]);
    const p = w.player, c = w.gimmicks.solids.containers[0];
    until(w, () => c.phase === 'rest', 900);
    step(w, ['right'], ['wire']);
    until(w, () => p.move === 'wallCling', 60);
    expect(p.move).toBe('wallCling');
    const gap = p.box.y - c.solid.y;
    until(w, () => c.phase === 'lift' && c.k > 0.5, 400);
    expect(p.move).toBe('wallCling');
    expect(p.box.y - c.solid.y).toBeCloseTo(gap, 3);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('only its edge over her: she is pushed out, not crushed', () => {
    const w = gimmickWorld([container()]);
    w.player.placeAt(300 - 10 + 4, 400); // 4 px under the edge
    until(w, () => w.gimmicks.solids.containers[0].phase === 'rest', 600);
    expect(w.player.dead).toBe(false);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('crushes enemies as well', () => {
    const w = gimmickWorld([container()], [], [{ kind: 'guard', x: 380, y: 400 }]);
    w.flags.aiStop = true; // it stays where it stands
    until(w, () => w.gimmicks.solids.containers[0].phase === 'rest', 600);
    expect(w.enemies[0].down).toBe(true);
  });

  it('drop-once kind: set off by its area, stays as a new way, also after a death and from the save', () => {
    const s = container({ cycle: undefined, trigger: { x: 240, y: 300, w: 20, h: 100 } });
    const w = gimmickWorld([s]);
    const c = w.gimmicks.solids.containers[0];
    run(w, 60);
    expect(c.phase).toBe('hang');
    run(w, 12, ['right']);
    expect(c.phase).toBe('warn');
    until(w, () => c.phase === 'stay', 300);
    expect(c.solid.y + c.solid.h).toBe(400);
    w.respawn();
    run(w, 5);
    expect(c.phase).toBe('stay');
    const w2 = gimmickWorld([s]);
    w2.gimmicks.restore([], [], [], ['c1']);
    run(w2, 2);
    expect(w2.gimmicks.solids.containers[0].phase).toBe('stay');
  });

  it('a restart puts a repeating container back to its start: no crush right after it', () => {
    const w = gimmickWorld([container()]);
    until(w, () => w.gimmicks.solids.containers[0].phase === 'fall', 600);
    w.respawn();
    run(w, 1);
    expect(w.gimmicks.solids.containers[0].phase).toBe('hang');
  });
});

const block = (extra: Partial<MovingBlockSpec> = {}): MovingBlockSpec =>
  ({ id: 'b1', kind: 'movingBlock', w: 120, h: 60, path: [{ x: 300, y: 200 }, { x: 500, y: 200 }], speed: 100, wait: 0.5, ...extra });

describe('moving block (crane container, lift)', () => {
  it('goes there and back with a wait at each stop; loops when asked; `offset` starts it further on', () => {
    const s = block();
    expect(blockAt(s, 0.2)).toEqual({ x: 300, y: 200, still: true });
    expect(blockAt(s, 1.5).x).toBeCloseTo(400, 5);
    expect(blockAt(s, 2.6)).toMatchObject({ x: 500, still: true });
    expect(blockAt(s, 4).x).toBeCloseTo(400, 5);
    expect(blockAt(s, 5.2).x).toBe(300);
    const l = block({ loop: true, path: [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }] });
    expect(blockAt(l, 0.5 + 1 + 0.5 + 1 + 0.5 + 0.001).x).toBeLessThan(100); // straight back to the first
    expect(blockAt({ ...s, offset: 1.5 }, 0).x).toBeCloseTo(400, 5);
  });

  it('carries her standing on it, clinging to its side and hanging under it, without drift', () => {
    const w = gimmickWorld([block()]);
    const p = w.player, b = w.gimmicks.solids.blocks[0];
    // standing
    p.placeAt(b.solid.x + 60, b.solid.y); p.vel.set(0, 0);
    run(w, 3);
    let dx = p.cx - b.solid.x;
    run(w, 90);
    expect(p.grounded).toBe(true);
    expect(p.cx - b.solid.x).toBeCloseTo(dx, 3);
    // clinging to its left side
    p.placeAt(b.solid.x - 11, b.solid.y + 90); p.vel.set(0, 1); p.setMove('fall');
    run(w, 3, ['right']);
    expect(p.move).toBe('wallCling');
    dx = p.box.x - b.solid.x;
    run(w, 200);
    expect(p.move).toBe('wallCling');
    expect(p.box.x - b.solid.x).toBeCloseTo(dx, 3);
    // hanging under it
    p.placeAt(b.solid.x + 60, b.solid.y + b.solid.h + 80 + 1); p.vel.set(0, 0); p.setMove('fall');
    run(w, 2, ['up']);
    p.placeAt(b.solid.x + 60, b.solid.y + b.solid.h + 80); w.movement.surface.enterCeiling();
    dx = p.box.x - b.solid.x;
    run(w, 200);
    expect(p.move).toBe('ceilingCling');
    expect(p.box.x - b.solid.x).toBeCloseTo(dx, 3);
  });

  it('a wire follows the moving side and arrives on it, never inside it', () => {
    for (const path of [[{ x: 420, y: 250 }, { x: 560, y: 250 }], [{ x: 480, y: 250 }, { x: 480, y: 330 }], [{ x: 560, y: 250 }, { x: 420, y: 250 }]]) {
      const w = gimmickWorld([block({ h: 120, path, wait: 0, speed: 180, offset: 0.2 })]);
      const p = w.player, b = w.gimmicks.solids.blocks[0];
      p.placeAt(200, 380); p.vel.set(0, 0);
      step(w, ['right'], ['wire']);
      expect(w.thread.lastResult).toBe('terrain');
      const n = until(w, () => p.move === 'wallCling', 60);
      expect(n).toBeGreaterThan(0);
      expect(p.box.x + p.box.w).toBeCloseTo(b.solid.x, 1);
      for (let i = 0; i < 120; i++) { run(w, 1); expect(playerInsideTerrain(w)).toBe(false); expect(p.dead).toBe(false); }
    }
  });

  it('↑ wire onto its underside: hangs and is carried', () => {
    const w = gimmickWorld([block({ path: [{ x: 150, y: 60 }, { x: 330, y: 60 }], wait: 0.6, speed: 60 })]);
    const p = w.player, b = w.gimmicks.solids.blocks[0];
    step(w, ['up'], ['wire']);
    expect(until(w, () => p.move === 'ceilingCling', 60)).toBeGreaterThan(0);
    const dx = p.box.x - b.solid.x;
    run(w, 120);
    expect(p.move).toBe('ceilingCling');
    expect(p.box.x - b.solid.x).toBeCloseTo(dx, 3);
  });

  it('in its way: pushed along unhurt in the open, crushed only when really pinned against terrain', () => {
    const path = [{ x: 260, y: 340 }, { x: 460, y: 340 }];
    const open = gimmickWorld([block({ path, wait: 0.3 })]);
    open.player.placeAt(420, 400);
    run(open, 120);
    expect(open.player.dead).toBe(false);
    expect(open.player.box.x).toBeGreaterThan(420);
    expect(playerInsideTerrain(open)).toBe(false);
    const wall = gimmickWorld([block({ path, wait: 0.3 })], [{ x: 590, y: 300, w: 40, h: 100 }]);
    wall.player.placeAt(420, 400);
    until(wall, () => wall.player.dead, 200);
    expect(wall.player.dead).toBe(true); // 590 - 580 = 10 px left for a 20 px body
    const room = gimmickWorld([block({ path, wait: 0.3 })], [{ x: 604, y: 300, w: 40, h: 100 }]);
    room.player.placeAt(420, 400);
    run(room, 260);
    expect(room.player.dead).toBe(false); // 24 px: she fits
  });
});

describe('lever', () => {
  const gate: GimmickSpec = { id: 'gate', kind: 'automaticDoor', rect: { x: 500, y: 300, w: 20, h: 100 }, initial: 'closed', look: 'sluice' };
  const lever: GimmickSpec = { id: 'lv', kind: 'lever', x: 250, y: 400 - LEVER_HEIGHT, label: '수문 제어기', opens: ['gate'], drops: ['c1'] };

  it('a sword cut or a needle throws it once: the door opens, the container drops, a death keeps both', () => {
    for (const weapon of ['sword', 'needle'] as const) {
      const w = gimmickWorld([gate, lever, container({ x: 700, cycle: undefined })]);
      run(w, 30);
      expect(w.gimmicks.levers.list[0].on).toBe(false);
      expect(w.gimmicks.door('gate')!.open).toBe(false);
      if (weapon === 'needle') step(w, [], ['nextWeapon']);
      step(w, [], ['attack']);
      let thrown = 0;
      for (let i = 0; i < 60; i++) { run(w, 1); thrown += w.events.filter((e) => e.type === 'lever' && e.id === 'lv').length; }
      expect(thrown, weapon).toBe(1);
      expect(w.gimmicks.door('gate')!.open).toBe(true);
      until(w, () => w.gimmicks.solids.containers[0].phase === 'stay', 300);
      w.respawn();
      run(w, 2);
      expect(w.gimmicks.levers.list[0].on).toBe(true);
      expect(w.gimmicks.door('gate')!.open).toBe(true);
      expect(w.gimmicks.solids.containers[0].phase).toBe('stay');
    }
  });

  it('save restore: thrown levers and their effects are in place at once', () => {
    const w = gimmickWorld([gate, lever, container({ x: 700, cycle: undefined })]);
    w.gimmicks.restore([], [], ['lv'], []);
    run(w, 1);
    expect(w.gimmicks.door('gate')!.k).toBe(1);
    expect(w.gimmicks.solids.containers[0].phase).toBe('stay');
  });
});
