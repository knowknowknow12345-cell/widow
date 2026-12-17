import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { buildLabStage, L_TILE } from '../src/stages/LabStage';
import { S1 } from '../src/stages/SeungsaStage';
import { newGameUnlocks } from '../src/story/Abilities';
import { playerInsideTerrain } from './helpers';

const T = (t: number) => t * L_TILE;
const tick = (w: GameWorld, held: Action[] = [], pressed: Action[] = []) => w.update(InputState.of({ held: [...held, ...pressed], pressed }));

/** Plain stage world (no story): new-game abilities, enemies frozen, player at tile x on floor row. */
export function s1World(tileX: number, row: number): GameWorld {
  const w = new GameWorld(undefined, buildLabStage());
  w.abilities = newGameUnlocks();
  w.flags.aiStop = true;
  w.respawnAt(T(tileX), T(row));
  for (let i = 0; i < 5; i++) tick(w);
  return w;
}

/**
 * A simple "player" bot: runs right, jumps when blocked, wall-jumps up walls, dash-jumps (+ air dash)
 * over marked pits, waits on lifts. Combat-zone enemies are removed when they appear (the route only).
 */
export function runRoute(w: GameWorld, goalX: number, maxTicks = 60 * 90, log: string[] = []): boolean {
  let lastZone = '';
  const pits: [number, number][] = [[S1.warehouse.pit[0], S1.warehouse.pit[1]], [S1.research.pit[0], S1.research.pit[1]]];
  let stuck = 0, lastX = 0;
  for (let i = 0; i < maxTicks; i++) {
    const p = w.player;
    if (w.zone.id !== lastZone) { lastZone = w.zone.id; log.push(`${i}:${lastZone}`); }
    if (p.cx >= goalX && p.grounded) return true;
    for (const e of w.enemies) if (e.spawn.group && !e.down) { e.hp = 0; e.incapacitate(); }
    const x = p.cx, held: Action[] = ['right'], press: Action[] = [];
    // pits: dash from 8 tiles before the edge, jump at the edge, air dash after the apex
    for (const [a, b] of pits) {
      if (p.grounded && x > T(a) - 150 && x < T(a) - 120 && p.move !== 'dash') press.push('dash');
      if (p.grounded && x > T(a) - 14 && x < T(a)) press.push('jump');
      if (!p.grounded && x > T(a) && x < T(b) && p.vel.y > -60 && p.airDashesLeft > 0) press.push('dash');
      void b;
    }
    if (p.move === 'dash' || p.move === 'airDash') held.push('dash');
    if (p.grounded && Math.abs(x - lastX) < 0.5) stuck++; else stuck = 0;
    if (stuck > 3 && i % 6 === 0) press.push('jump');
    if ((p.move === 'wallCling' || p.move === 'wallClimb') && i % 8 === 0) press.push('jump');
    if (!p.grounded) held.push('jump');
    lastX = x;
    tick(w, held, press);
    if (playerInsideTerrain(w)) { log.push(`inside terrain at ${Math.round(p.cx)},${Math.round(p.feetY)}`); return false; }
  }
  log.push(`timeout at ${Math.round(w.player.cx / 16)},${Math.round(w.player.feetY / 16)} zone ${w.zone.id}`);
  return false;
}

describe('STAGE 01 route (real controller, unchanged movement)', () => {
  it('office → production → warehouse → power → AT research → hangar door', () => {
    const w = s1World(548, S1.officeFloor);
    w.flags.infiniteHp = true; // hazards are tested on their own; this is about passability
    const log: string[] = [];
    const ok = runRoute(w, T(S1.research.door - 2), 60 * 150, log);
    console.log(log.join(' | '));
    expect(ok).toBe(true);
  });
});

describe('STAGE 01 headroom (user request: no head bumps)', () => {
  it('a full jump never touches a ceiling from any standing surface between the bulkhead and the data room', () => {
    const stage = buildLabStage();
    const tops = new Set<string>();
    for (let tx = 556; tx < S1.width - 2; tx += 2) {
      const x = T(tx) + 8;
      for (const s of stage.solids) {
        if (x <= s.x + 10 || x >= s.x + s.w - 10) continue;
        // a surface you can stand on: nothing solid in the 5 tiles above it
        const free = !stage.solids.some((o) => o !== s && x > o.x && x < o.x + o.w && o.y < s.y && o.y + o.h > s.y - T(5));
        if (free) tops.add(`${tx},${s.y}`);
      }
    }
    const bad: string[] = [];
    let tested = 0;
    for (const k of tops) {
      const [tx, y] = k.split(',').map(Number);
      // 2차 피드백: presses are solid machines (standing under one is the danger, not headroom) and the
      // warehouse pit floor is always live (a hit there is the point): neither is a ceiling check
      const px = T(tx) + 8;
      if (stage.gimmicks!.some((g) => g.kind === 'crusher' && px > g.x - 12 && px < g.x + g.w + 12)) continue;
      if (y === T(S1.lowFloor) && tx >= S1.warehouse.pit[0] && tx < S1.warehouse.pit[1]) continue;
      const w = new GameWorld(undefined, stage);
      w.abilities = newGameUnlocks();
      w.flags.aiStop = true;
      w.flags.infiniteHp = true;
      for (const d of w.gimmicks.doors.values()) w.gimmicks.setDoor(d.spec.id, true); // doorways count too
      w.respawnAt(T(tx) + 8, y);
      for (let i = 0; i < 3; i++) tick(w);
      if (!w.player.grounded || Math.abs(w.player.feetY - y) > 1) continue;
      tested++;
      const start = w.player.feetY;
      let top = start, bumped = false;
      tick(w, [], ['jump']);
      for (let i = 0; i < 80; i++) {
        tick(w, ['jump']);
        top = Math.min(top, w.player.feetY);
        if (w.collision.touching(w.player.box, 'up')) bumped = true;
        if (w.player.grounded) break;
      }
      if (bumped || start - top < 134) bad.push(`${tx}:${y / 16}:${Math.round(start - top)}${bumped ? ' bump' : ''}`);
    }
    expect(tested).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  });
});
