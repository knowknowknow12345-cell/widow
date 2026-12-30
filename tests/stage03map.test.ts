import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { PARTS, type PartId } from '../src/config/AtParts';
import type { GimmickSpec } from '../src/gimmicks/GimmickData';
import { buildFoundryStage, FS } from '../src/stages/FoundryStage';
import { ROUTE_ITEMS } from '../src/story/Routes';
import { foundryWorld } from './bot03';

const T = 16, S = buildFoundryStage(), G = S.gimmicks!;
const of = <K extends GimmickSpec['kind']>(k: K) => G.filter((g): g is Extract<GimmickSpec, { kind: K }> => g.kind === k);
type R = { x: number; y: number; w: number; h: number };
const hit = (a: R, b: R): boolean => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

describe('STAGE 03: what lies in it (명세 8, 15, 16)', () => {
  it('exactly three parts and one core, each once, none in the disposal line', () => {
    const items = of('atItem');
    expect(items.map((i) => i.item).sort()).toEqual(['absorber', 'accelerator', 'core_foundry', 'recycler']);
    expect(items.filter((i) => !String(i.item).startsWith('core')).length).toBe(ROUTE_ITEMS.parts);
    for (const i of items) expect(i.x < FS.run.door * T || i.x > FS.run.exit * T, i.id).toBe(true);
    expect((['absorber', 'accelerator', 'recycler'] as PartId[]).every((p) => PARTS[p])).toBe(true);
  });

  it('the places follow each other without a break; a checkpoint before the disposal line, behind it and before the last gate', () => {
    for (let i = 1; i < S.zones.length; i++) expect(S.zones[i].x0).toBe(S.zones[i - 1].x1);
    expect(S.zones.map((z) => z.name)).toEqual(['폐기물 야적장', '폐기물 분류 구역', '압축 및 분쇄 시설', '폐기물 처리 구역', '용광로 및 제련 시설', 'AT 병기 재조립 구역', '최종 구역 전실']);
    const x = Object.fromEntries(of('checkpoint').map((c) => [c.id, c.x / T]));
    expect(x.crusher).toBeLessThan(FS.run.start); expect(x.furnace).toBeGreaterThan(FS.run.exit); expect(x.finalGate).toBeLessThan(FS.gate);
  });

  it('machines of every kind the user asked for are there, and move', () => {
    for (const k of ['conveyor', 'crusher', 'movingPlatform', 'electricEmitter', 'scrapRun', 'lava', 'saw', 'automaticDoor'] as const) expect(G.some((g) => (g.kind as string) === k), k).toBe(true);
    const kinds = new Set(S.enemies.map((e) => e.kind));
    for (const k of ['atFlyer', 'atShield', 'atCrusher', 'atTurret', 'guard'] as const) expect(kinds.has(k), k).toBe(true);
  });

  it('nothing stands inside a wall: enemies, checkpoints, items, the solids themselves', () => {
    const solid = S.solids.filter((s) => !s.oneWay), w = foundryWorld([], true);
    for (const e of w.enemies) { if (e.def.stationary) continue; for (const s of solid) if (hit(e.box, s)) expect([e.def.kind, e.box.x / T, e.box.y / T, s.x / T, s.y / T]).toBe('free'); }
    for (const c of of('checkpoint')) expect(solid.some((s) => hit({ x: c.x - 10, y: c.y - 80, w: 20, h: 80 }, s)), c.id).toBe(false);
    for (const c of of('atItem')) expect(solid.some((s) => hit({ x: c.x - 6, y: c.y - 20, w: 12, h: 12 }, s)), c.id).toBe(false);
  });

  it('every enemy that walks stands on a floor', () => {
    const w = foundryWorld([], true);
    for (const e of w.enemies) if (!e.def.flying && !e.def.stationary) expect(!!w.collision.solidAt(e.cx, e.feetY + 6), `${e.def.kind} ${e.cx / T}`).toBe(true);
  });

  it('every prop has a painter', () => {
    const art = readFileSync('src/rendering/foundry/FoundryScenery.ts', 'utf8') + readFileSync('src/rendering/foundry/FoundryMachines.ts', 'utf8') + readFileSync('src/rendering/foundry/FoundryTerrain.ts', 'utf8');
    for (const k of new Set(S.props!.map((p) => p.kind))) expect(art.includes(`'${k}'`), k).toBe(true);
    expect(S.props!.length).toBeGreaterThan(120);
  });
});

/** Everything a crouching body fits into, whatever carries it there: the same proof as tests/stage02seal.test.ts. */
describe('STAGE 03: the map is shut', () => {
  const C = 4, TOP = -40 * T, W = S.width / C, H = (S.height - TOP) / C, BW = 20 / C, BH = 12;
  const room = (extra: R[] = []): Uint8Array => {
    const sum = new Int32Array((W + 1) * (H + 1)), full = new Uint8Array(W * H), free = new Uint8Array(W * H);
    for (const r of [...S.solids.filter((s) => !s.oneWay), ...extra]) {
      const x0 = Math.max(0, Math.round(r.x / C)), x1 = Math.min(W, Math.round((r.x + r.w) / C)), y0 = Math.max(0, Math.round((r.y - TOP) / C)), y1 = Math.min(H, Math.round((r.y + r.h - TOP) / C));
      for (let y = y0; y < y1; y++) full.fill(1, y * W + x0, y * W + x1);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = full[y * W + x] + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x];
    for (let y = 0; y + BH <= H; y++) for (let x = 0; x + BW <= W; x++) if (!(sum[(y + BH) * (W + 1) + x + BW] - sum[y * (W + 1) + x + BW] - sum[(y + BH) * (W + 1) + x] + sum[y * (W + 1) + x])) free[y * W + x] = 1;
    return free;
  };
  const cell = (x: number, row: number): number => Math.round((row * T - TOP) / C - BH) * W + Math.round((x * T - 10) / C);
  const flood = (free: Uint8Array): Uint8Array => {
    const seen = new Uint8Array(W * H), q = [cell(10, 60)]; seen[q[0]] = 1;
    while (q.length) { const i = q.pop()!; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && free[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
    return seen;
  };
  it('the rusted hatch shuts the maintenance room without a gap, and only that room', () => {
    const hatch = of('attrObject').find((o) => o.id === 'storeCeiling')!, whole = flood(room([hatch.rect])), part = of('atItem').find((i) => i.item === 'accelerator')!;
    expect(whole[cell(part.x / T, part.y / T)]).toBe(0); expect(whole[cell(2200, 36)]).toBe(1);
    for (const i of of('atItem')) if (i !== part) expect(whole[cell(i.x / T, i.y / T)], i.id).toBe(1);
    expect(part.x).toBeLessThan(FS.run.door * T); // before the disposal line
  });
  it('from the yard on there is no way over the roofs or round the doors, and every item hangs together with the way', () => {
    const seen = flood(room());
    expect(seen[cell(2200, 36)]).toBe(1);
    for (const i of of('atItem')) expect(seen[cell(i.x / T, i.y / T)], i.id).toBe(1);
    // past the yard (open sky, walled off) nothing above row 8 can be reached
    let high = 0; for (let y = 0; y < (8 * T - TOP) / C; y++) for (let x = (210 * T) / C; x < W; x++) if (seen[y * W + x]) high++;
    expect(high).toBe(0);
    for (const d of of('automaticDoor')) if (d.id !== 'doorSort') { const shut = flood(room([d.rect])); expect(shut[cell(2200, 36)], d.id).toBe(0); }
  }, 30_000);
  it('the sky over the yard ends too: nobody leaves it over a wall', () => {
    const d = of('automaticDoor').find((q) => q.id === 'doorSort')!, seen = flood(room([d.rect]));
    expect(seen[cell(210, 60)]).toBe(0);
  });
});

describe('STAGE 03: it costs nothing far away (명세 19)', () => {
  it('soldiers and machines far off stand still and wake when she comes', () => {
    const w = foundryWorld([], true); w.update(InputState.EMPTY);
    const far = w.enemies.filter((e) => Math.abs(e.cx - w.player.cx) > 1200), near = w.enemies.filter((e) => Math.abs(e.cx - w.player.cx) < 700 && Math.abs(e.cy - w.player.cy) < 700);
    expect(far.length).toBeGreaterThan(20); expect(far.every((e) => e.asleep)).toBe(true); expect(near.every((e) => !e.asleep)).toBe(true);
  });
  it('a minute of the whole stage with everything alive: far inside the time of a frame', () => {
    const w = foundryWorld([], true); w.flags.god = true;
    const t = performance.now(); for (let i = 0; i < 3600; i++) w.update(InputState.of({ held: ['right'] }));
    expect((performance.now() - t) / 3600).toBeLessThan(4);
    expect(w.fx.particles.length).toBeLessThan(1200);
  }, 30_000);
});
