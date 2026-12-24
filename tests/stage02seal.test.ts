import { describe, expect, it } from 'vitest';
import type { Rect } from '../src/gimmicks/GimmickData';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';

/**
 * No way over the top (AT 파츠 명세 42–46). The proof does not ask how she moves: it takes everything a body
 * of her width and her LOWEST height (crouching) fits into, connected or not by any jump, wire or part, so
 * it holds for every equipped combination, all movement parts at once included.
 */
const S = buildCheonhangStage(), T = 16, C = 4, TOP = -40 * T;
const W = S.width / C, H = (S.height - TOP) / C, BW = 20 / C, BH = Math.floor(50 / C);
const tiles = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x: x0 * T, y: y0 * T, w: (x1 - x0) * T, h: (y1 - y0) * T });

/** Cells where the body's top left corner may be. Doors are open, moving things are gone: more room than there ever is. */
function room(extra: Rect[] = []): Uint8Array {
  const sum = new Int32Array((W + 1) * (H + 1)), full = new Uint8Array(W * H);
  const fill = (r: Rect): void => {
    const x0 = Math.max(0, Math.round(r.x / C)), x1 = Math.min(W, Math.round((r.x + r.w) / C)), y0 = Math.max(0, Math.round((r.y - TOP) / C)), y1 = Math.min(H, Math.round((r.y + r.h - TOP) / C));
    for (let y = y0; y < y1; y++) full.fill(1, y * W + x0, y * W + x1);
  };
  for (const s of S.solids) if (!s.oneWay) fill(s);
  extra.forEach(fill);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = full[y * W + x] + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x];
  const free = new Uint8Array(W * H);
  for (let y = 0; y + BH <= H; y++) for (let x = 0; x + BW <= W; x++) {
    if (!(sum[(y + BH) * (W + 1) + x + BW] - sum[y * (W + 1) + x + BW] - sum[(y + BH) * (W + 1) + x] + sum[y * (W + 1) + x])) free[y * W + x] = 1;
  }
  return free;
}
/** Everything connected to a standing spot (tile x, floor row). */
function flood(free: Uint8Array, x: number, row: number): Uint8Array {
  const seen = new Uint8Array(W * H), q = [Math.round((row * T - TOP) / C - BH) * W + Math.round((x * T - 10) / C)];
  expect(free[q[0]], `start ${x}, ${row}`).toBe(1);
  seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop()!;
    for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && free[j] && !seen[j]) { seen[j] = 1; q.push(j); }
  }
  return seen;
}
const reaches = (seen: Uint8Array, x: number, row: number): boolean => seen[Math.round((row * T - TOP) / C - BH) * W + Math.round((x * T - 10) / C)] === 1;
const beacons = S.gimmicks!.flatMap((g) => (g.kind === 'checkpoint' ? [g] : []));

describe('STAGE 02: the upper edge of the map is shut', () => {
  it('nothing she could ever get to lies above the roofs, from the gate to the last door', () => {
    const seen = flood(room(), 8, 96);
    let top = H;
    for (let i = 0; i < W * H && top === H; i++) if (seen[i]) top = Math.floor(i / W);
    expect((top * C + TOP) / T).toBeGreaterThanOrEqual(12); // the crane hall is the highest place
    expect(reaches(seen, 1600, 100)).toBe(true);            // and the whole stage hangs together
    for (const g of S.gimmicks!) if (g.kind === 'atItem') expect(reaches(seen, g.x / T, g.y / T), g.id).toBe(true);
  });

  it('containers of the edge reach far above the map, can be seen, and hold no thread', () => {
    const lids = S.solids.filter((s) => s.skin === 'lid');
    expect(lids.length).toBeGreaterThan(10);
    for (const s of lids) {
      expect(s.y).toBeLessThanOrEqual(-100 * T);
      expect(s.noThread).toBe(true);
    }
    // side by side from the first wall to the last roof
    const sorted = [...lids].sort((a, b) => a.x - b.x);
    expect(sorted[0].x).toBeLessThanOrEqual(2 * T);
    let end = sorted[0].x;
    for (const s of sorted) { expect(s.x, `gap at ${end / T}`).toBeLessThanOrEqual(end); end = Math.max(end, s.x + s.w); }
    expect(end).toBe(S.width);
  });

  // Shut one passage and the rest of the stage is out of reach: there is no second way around it
  const ONLY: [string, Rect][] = [
    ['between the first two falling containers', tiles(294, 87, 300, 96)],
    ['between the last two falling containers', tiles(310, 87, 316, 96)],
    ['beside the crane lever', tiles(326, 82, 334, 96)],
    ['the shutter of the closed passage', tiles(411, 74, 413, 82)],
    ['the first window', tiles(430, 86, 432, 95)],
    ['crane window A1', tiles(545, 42, 547, 50)],
    ['crane window A2', tiles(577, 45, 579, 53)],
    ['tower 1', tiles(686, 44, 688, 53)],
    ['tower 3', tiles(686, 67, 688, 76)],
    ['the lift window', tiles(772, 67, 774, 77)],
    ['the beam window', tiles(872, 22, 874, 31)],
    ['the long pipe', tiles(1160, 126, 1162, 137)],
    ['the spiked current', tiles(1228, 127, 1230, 137)],
    ['the shaft', tiles(1246, 110, 1258, 112)],
    ['the drain door', tiles(1298, 116, 1300, 124)],
    ['the engine room', tiles(1436, 116, 1438, 126)],
    ['the bulkhead', tiles(1476, 106, 1478, 113)],
  ];
  it('every wire passage, trap lane and door is the only way on', () => {
    for (const [name, r] of ONLY) expect(reaches(flood(room([r]), 8, 96), 1600, 100), name).toBe(false);
  });

  it('with the crane container still hanging nobody gets on to the dock (its lever cannot be skipped)', () => {
    const c = S.gimmicks!.find((g) => g.id === 'step1')!;
    if (c.kind !== 'fallingContainer') throw new Error('step1');
    const seen = flood(room([{ x: c.x, y: c.top - c.h, w: c.w, h: c.h }]), 8, 96);
    expect(reaches(seen, 330, 96)).toBe(true);
    // what is left beside the hanging container is spikes from edge to edge
    const spikes = S.gimmicks!.filter((g) => g.kind === 'spikes').map((g) => (g.kind === 'spikes' ? g.rect : tiles(0, 0, 0, 0)));
    expect(reaches(flood(room([{ x: c.x, y: c.top - c.h, w: c.w, h: c.h }, ...spikes]), 8, 96), 350, 82)).toBe(false);
  });

  it('no checkpoint can be passed without touching it', () => {
    // it is touched within 18 px of its middle, feet within `tall` above it: a body (20 px) over 8 px is well inside
    const out: string[] = [];
    beacons.forEach((b, i) => {
      // a dry room above the way: swimming on below it is meant to work; and the pocket where the wire is found: nobody leaves it without (gate '04 first passage')
      if (b.id === 'waterMid' || b.id === 'wire') return;
      const next = beacons[i + 1] ?? { id: 'the last door', x: 1620 * T, y: 100 * T };
      const from = i ? beacons[i - 1] : { x: 8 * T, y: 96 * T };
      const box = { x: b.x - 4, y: b.y - (b.tall ?? 90), w: 8, h: b.tall ?? 90 };
      if (reaches(flood(room([box]), from.x / T, from.y / T), next.x / T, next.y / T)) out.push(b.id);
    });
    expect(out).toEqual([]);
  });
});
