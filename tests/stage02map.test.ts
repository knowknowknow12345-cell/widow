import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import type { AABB } from '../src/physics/Collision';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { newGameUnlocks } from '../src/story/Abilities';

const S = buildCheonhangStage();
const T = 16;

function world(): GameWorld {
  const w = new GameWorld(undefined, buildCheonhangStage());
  w.abilities = { ...newGameUnlocks(), wire: true, ceilingHang: true };
  return w;
}
const at = (b: { x: number; y: number }): string => `${(b.x / T).toFixed(1)}, ${(b.y / T).toFixed(1)}`;

describe('STAGE 02 map data', () => {
  const w = world(), c = w.collision;
  const free = (b: AABB): boolean => !c.overlapsSolid(b);
  /** Floor under a spot (one-way floors count). */
  const floor = (x: number, y: number): boolean => c.solidAt(x, y + 2) !== null || S.solids.some((q) => q.oneWay && q.y === y && x >= q.x && x <= q.x + q.w);

  it('soldiers stand on a floor, with room for their body, nowhere in spikes', () => {
    for (const e of S.enemies) {
      const d = ENEMY_DEFS[e.kind], body = { x: e.x - d.w / 2, y: e.y - d.h, w: d.w, h: d.h };
      expect(free(body), `${e.kind} at ${at(e)} is inside a wall`).toBe(true);
      expect(floor(e.x - d.w / 2 + 2, e.y) && floor(e.x + d.w / 2 - 2, e.y), `${e.kind} at ${at(e)} has no floor`).toBe(true);
      expect(w.gimmicks.spikes.at(body), `${e.kind} at ${at(e)} stands in spikes`).toBe(false);
    }
  });

  it('checkpoints, recovery items, records and control devices stand on a floor', () => {
    for (const g of S.gimmicks!) {
      if (g.kind === 'checkpoint') {
        expect(free({ x: g.x - 10, y: g.y - 80, w: 20, h: 80 }), g.id).toBe(true);
        expect(floor(g.x, g.y), g.id).toBe(true);
      }
      if (g.kind === 'recoveryPickup' || g.kind === 'record') expect(floor(g.x, g.y) && free({ x: g.x - 6, y: g.y - 20, w: 12, h: 18 }), g.id).toBe(true);
      if (g.kind === 'lever') expect(free({ x: g.x - 6, y: g.y, w: 12, h: 40 }), g.id).toBe(true);
    }
  });

  it('spikes grow out of something solid along their whole length', () => {
    for (const g of S.gimmicks!) {
      if (g.kind !== 'spikes') continue;
      const { x, y, w: W, h: H } = g.rect, out: string[] = [];
      const horizontal = g.dir === 'up' || g.dir === 'down';
      for (let k = 4; k < (horizontal ? W : H); k += 8) {
        const px = g.dir === 'left' ? x + W + 2 : g.dir === 'right' ? x - 2 : x + k, py = g.dir === 'up' ? y + H + 2 : g.dir === 'down' ? y - 2 : y + k;
        if (!c.solidAt(px, py)) out.push(at({ x: px, y: py }));
      }
      expect(out, `${g.id} (${g.dir}) at ${at(g.rect)}`).toEqual([]);
    }
  });

  it('every checkpoint is a safe place to come back to (명세 42–44)', () => {
    for (const g of S.gimmicks!) {
      if (g.kind !== 'checkpoint') continue;
      for (const offset of [0, 100, 210]) { // whatever the containers above are doing at that moment
        const q = world();
        for (let i = 0; i < offset; i++) q.update(InputState.EMPTY);
        for (const cp of q.gimmicks.checkpoints) { q.gimmicks.useCheckpoint(cp.id); if (cp.id === g.id) break; }
        q.resetEnemies();
        q.enemyMgr.dropPassed(q.gimmicks.activated);
        q.respawn();
        for (let i = 0; i < 240; i++) q.update(InputState.EMPTY);
        expect(q.player.dead, g.id).toBe(false);
        expect(q.player.hp, `${g.id}: hurt while standing there`).toBe(100);
        expect(q.player.air, g.id).toBe(100);
        expect(Math.abs(q.player.cx - g.x), `${g.id}: carried away`).toBeLessThan(4);
      }
    }
  }, 30_000);

  it('records and recovery items are few and off the main way (no currency, no growth system)', () => {
    const rec = S.gimmicks!.filter((g) => g.kind === 'record').map((g) => g.id);
    expect(rec).toEqual(['recYard', 'recPool', 'recSide', 'recCells']);
  });

  it('all four kinds of soldiers take part, and fewer where the holding area is (명세 36)', () => {
    const kinds = (x0: number, x1: number, y0 = 0, y1 = 1e9): string[] => S.enemies.filter((e) => e.x >= x0 * T && e.x < x1 * T && e.y >= y0 * T && e.y < y1 * T).map((e) => e.kind);
    expect(new Set(kinds(0, 1684).filter((k) => k !== 'victorCross'))).toEqual(new Set(['portMelee', 'portRifle', 'portShotgun', 'portBomber']));
    expect(new Set(kinds(1350, 1488, 0, 90))).toEqual(new Set(['portMelee', 'portRifle', 'portShotgun', 'portBomber'])); // the deck
    expect(kinds(1478, 1600, 90).length).toBeLessThanOrEqual(1);
    expect(kinds(1564, 1684)).toEqual(['victorCross']);  // nobody in the control centre but the one who waits at its end
  });

  it('the control centre ends at a closed door; behind it the boss of the stage, and only he', () => {
    expect(S.enemies.filter((e) => ENEMY_DEFS[e.kind].boss).map((e) => e.kind)).toEqual(['victorCross']);
    expect(w.gimmicks.door('bossDoor')!.open).toBe(false);
  });
});

describe('STAGE 02 camera frames', () => {
  it('a passage shows the wall she fires from and the wall it hits', () => {
    const w = world();
    const pairs: [string, number, number, number, number][] = [ // checkpoint-free spots: standing place → what must be in view
      ['04 first', 423.6, 94, 448.5, 88], ['05 A1', 535.4, 49, 560.5, 44], ['05 A2', 567.4, 52, 592.5, 48], ['08 engine', 1426.3, 124, 1451.5, 118],
    ];
    for (const [name, x, row, wx, wy] of pairs) {
      w.checkpoint = { x: x * T, y: row * T };
      w.respawn();
      for (let i = 0; i < 60; i++) w.update(InputState.EMPTY);
      const cam = w.camera, p = w.player;
      expect(p.box.x > cam.x + 4 && p.box.x + p.box.w < cam.x + cam.viewW - 4, `${name}: she is in view`).toBe(true);
      expect(p.box.y > cam.y && p.feetY < cam.y + cam.viewH, `${name}: she is in view`).toBe(true);
      expect(wx * T < cam.x + cam.viewW - 8, `${name}: the far wall is in view`).toBe(true);
      expect(wy * T > cam.y && wy * T < cam.y + cam.viewH, `${name}: its height is in view`).toBe(true);
    }
  });

  it('going into a frame and out of it never cuts: the camera glides', () => {
    const w = world();
    w.checkpoint = { x: 419 * T, y: 82 * T };
    w.respawn();
    let last = { x: w.camera.x, y: w.camera.y }, jump = 0;
    for (let i = 0; i < 160; i++) {
      w.update(InputState.of({ held: w.player.cx < 423.4 * T ? ['right'] : [] }));
      jump = Math.max(jump, Math.abs(w.camera.x - last.x), Math.abs(w.camera.y - last.y));
      last = { x: w.camera.x, y: w.camera.y };
    }
    expect(w.player.feetY).toBeCloseTo(94 * T, 0);
    expect(jump).toBeLessThan(17);                // she falls at up to 15 px a tick
  });
});
