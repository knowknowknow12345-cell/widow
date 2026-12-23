import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { FLOOR, TILE } from '../src/stages/TestStage';
import { playerInsideTerrain } from './helpers';

const T = (t: number) => t * TILE;
const FLOOR_Y = T(FLOOR);

/** Fresh world with the player standing (feet) at tile x on the main floor. */
const at = (tileX: number, feetY = FLOOR_Y) => {
  const w = new GameWorld();
  w.flags.aiStop = true;
  w.player.placeAt(T(tileX), feetY);
  w.player.vel.set(0, 0);
  for (let i = 0; i < 5; i++) w.update();
  return w;
};
const tick = (w: GameWorld, held: Action[] = [], pressed: Action[] = []) => w.update(InputState.of({ held: [...held, ...pressed], pressed }));

/**
 * Run toward an edge at tile `edge`, dash a few tiles before it, jump at the edge,
 * optionally air-dash at the apex. Returns where the player stood once landed.
 */
function dashJumpAcross(startTile: number, edgeTile: number, airDash: boolean) {
  const w = at(startTile);
  let dashed = false, jumped = false, airDashed = false;
  for (let i = 0; i < 240; i++) {
    const p = w.player;
    const press: Action[] = [];
    if (!dashed && p.cx > T(edgeTile) - 140) { press.push('dash'); dashed = true; }
    else if (dashed && !jumped && p.cx > T(edgeTile) - 10) { press.push('jump'); jumped = true; }
    else if (jumped && airDash && !airDashed && !p.grounded && p.vel.y > -60) { press.push('dash'); airDashed = true; }
    // C is held through the ground dash (up to the jump), released in the rise, held again for the air dash
    const holdC = (dashed && !jumped) || press.includes('jump') || airDashed;
    tick(w, ['right', ...(jumped ? ['jump' as const] : []), ...(holdC ? ['dash' as const] : [])], press);
    if (jumped && p.grounded && i > 5) break;
  }
  return { w, feet: w.player.feetY, x: w.player.cx };
}

describe('zone B gaps (dash distances)', () => {
  it('10-tile gap: normal running jump clears it', () => {
    const w = at(124);
    let jumped = false;
    for (let i = 0; i < 200; i++) {
      const p = w.player;
      const j = !jumped && p.cx > T(130) - 8;
      if (j) jumped = true;
      tick(w, ['right', ...(jumped ? ['jump' as const] : [])], j ? ['jump'] : []);
      if (jumped && p.grounded && i > 5) break;
    }
    expect(w.player.feetY).toBe(FLOOR_Y);
    expect(w.player.cx).toBeGreaterThan(T(140));
  });

  it('16-tile gap: needs a dash jump (normal jump falls in)', () => {
    const normal = at(141);
    let jumped = false;
    for (let i = 0; i < 200; i++) {
      const j = !jumped && normal.player.cx > T(146) - 8;
      if (j) jumped = true;
      tick(normal, ['right', ...(jumped ? ['jump' as const] : [])], j ? ['jump'] : []);
      if (jumped && normal.player.grounded && i > 5) break;
    }
    expect(normal.player.feetY).toBeGreaterThan(FLOOR_Y); // fell into the pit
    const r = dashJumpAcross(140.6, 146, false);
    expect(r.feet).toBe(FLOOR_Y);
    expect(r.x).toBeGreaterThan(T(162));
    expect(r.x).toBeLessThan(T(181));
  });

  it('23-tile gap: dash jump + air dash reaches the far side; dash jump alone does not', () => {
    const r = dashJumpAcross(171, 181, true);
    expect(r.feet).toBe(FLOOR_Y);
    expect(r.x).toBeGreaterThan(T(204));
    const plain = dashJumpAcross(171, 181, false);
    expect(plain.feet).toBeGreaterThan(FLOOR_Y); // without the air dash it falls in
  });
});

describe('zone C (one wall)', () => {
  it('the tall free-standing wall can be climbed to the top with wall jumps alone', () => {
    const w = at(218.5);
    let jumps = 0, minFeet = w.player.feetY;
    tick(w, ['right'], ['jump']);
    for (let i = 0; i < 600; i++) {
      const p = w.player;
      const tap = p.wallNear === 1 && !p.grounded && p.wallJumpArmed && i % 2 === 0;
      if (tap) jumps++;
      tick(w, ['right', 'jump'], tap ? ['jump'] : []);
      minFeet = Math.min(minFeet, w.player.feetY);
      expect(playerInsideTerrain(w)).toBe(false);
      if (w.player.feetY <= T(14) + 1 && w.player.grounded) break;
    }
    // reached (or stood on) the top of the wall at tile row 14
    expect(minFeet).toBeLessThanOrEqual(T(14) + 2);
    expect(jumps).toBeGreaterThan(8);
  });
});

describe('zone D (wire route)', () => {
  it('the whole chasm is crossed with horizontal wires and climbing only (no diagonal wire)', () => {
    const w = at(312), p = w.player;
    const wire = () => {
      tick(w, ['right'], ['wire']);
      expect(w.thread.lastResult).toBe('terrain');
      for (let i = 0; i < 90 && w.thread.phase !== 'idle'; i++) tick(w);
    };
    const climbOnto = (row: number) => {
      for (let i = 0; i < 400 && !(p.grounded && p.feetY <= T(row) + 1); i++) tick(w, ['up']);
      expect(p.feetY).toBeCloseTo(T(row), 0);
    };
    p.facing = 1;
    wire(); // start ledge -> P1's side
    expect(p.box.x + p.box.w).toBeLessThanOrEqual(T(338) + 1e-6);
    climbOnto(64);
    wire(); // top of P1 -> tower
    expect(p.move).toBe('wallCling');
    climbOnto(36);
    // drop onto the far platform, wire to the obstacle, climb over it, drop onto the arrival ledge
    const hopTo = (from: number, done: () => boolean) => {
      for (let i = 0; i < 300 && !done(); i++) tick(w, p.grounded ? ['right'] : ['right', 'jump'], p.grounded && p.cx > T(from) ? ['jump'] : []);
    };
    hopTo(359, () => p.grounded && Math.abs(p.feetY - T(50)) < 1);
    expect(p.feetY).toBeCloseTo(T(50), 0);
    wire();
    climbOnto(40);
    hopTo(397, () => p.grounded && p.cx > T(406));
    expect(p.feetY).toBeCloseTo(T(56), 0);
  });
});
