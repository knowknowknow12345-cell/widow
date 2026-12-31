import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import type { GimmickSpec } from '../src/gimmicks/GimmickData';
import { Bio } from '../src/gimmicks/Bio';
import { BL, buildBiolabStage } from '../src/stages/BiolabStage';
import { ROUTE_ITEMS } from '../src/story/Routes';
import { biolabWorld } from './bot04';

const T = 16, S = buildBiolabStage(), G = S.gimmicks!;
const of = <K extends GimmickSpec['kind']>(k: K) => G.filter((g): g is Extract<GimmickSpec, { kind: K }> => g.kind === k);
type R = { x: number; y: number; w: number; h: number };
const hit = (a: R, b: R): boolean => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

describe('STAGE 04: what lies in it', () => {
  it('exactly three parts and one core, each once', () => {
    const items = of('atItem').map((i) => i.item).sort();
    expect(items).toEqual(['carapace', 'core_biolab', 'phantom', 'superconductor']);
    expect(items.filter((i) => !i.startsWith('core')).length).toBe(ROUTE_ITEMS.parts);
  });
  it('eleven places on the way without a break, and the two shut wings', () => {
    const way = S.zones.filter((z) => z.y0 === undefined);
    for (let i = 1; i < way.length; i++) expect(way[i].x0).toBe(way[i - 1].x1);
    expect(way.map((z) => z.name)).toEqual(['지하 연구소 진입로', '일반 연구 구역', '실험체 수용 시설', '인공 AT 이식실', '변이 조직 확산 구역', '생체 배양 시설', '신경 반응 실험 구역', '고위험 격리 시설', 'AT 에너지 분석실', '중앙 연구 구역', '최종 연구실 진입로']);
    expect(S.zones.filter((z) => z.y0 !== undefined).map((z) => z.id)).toEqual(['phantomLab', 'carapaceLab']);
  });
  it('checkpoints where the user wants them (명세 47), six records (명세 41)', () => {
    expect(of('checkpoint').map((c) => c.id)).toEqual(['implant', 'tissue', 'phantomGate', 'carapaceGate', 'analysis', 'central', 'finalLab']);
    expect(of('record').map((c) => c.id)).toEqual(['rec_support', 'rec_plan', 'rec_fit', 'rec_mutation', 'rec_isolation', 'rec_director']);
  });
  it('nobody reaches her while she stands at a checkpoint (명세 47, 49)', () => {
    for (const c of of('checkpoint')) { const w = biolabWorld([], true); w.checkpoint = { x: c.x, y: c.y }; w.respawn(); for (let i = 0; i < 1500; i++) w.update(InputState.EMPTY); expect(w.player.hp, c.id).toBe(w.tuning.maxHp); }
  });
  it('living obstacles of every kind, none of the machines of the other stages, all five failures', () => {
    for (const k of ['tissue', 'tentacle', 'sensor', 'gland', 'pulse', 'bioCore', 'bioGate', 'cell', 'ambush'] as const) expect(of(k).length, k).toBeGreaterThan(0);
    for (const k of ['conveyor', 'crusher', 'saw', 'lava', 'water', 'spikes', 'fallingContainer', 'electricEmitter', 'scrapRun', 'movingPlatform']) expect(G.some((g) => (g.kind as string) === k), k).toBe(false);
    const kinds = new Set(S.enemies.map((e) => e.kind)); expect([...kinds].sort()).toEqual(['bioCrawler', 'bioLurker', 'bioShell', 'bioSpitter', 'bioWalker']);
  });
  it('every membrane has its knots, every cell its subjects, every wave its cells', () => {
    const knots = new Set(of('bioCore').map((c) => c.id)), cells = new Set(of('cell').map((c) => c.id));
    for (const g of of('bioGate')) for (const c of g.cores ?? []) if (c !== 'never') expect(knots.has(c), `${g.id} ${c}`).toBe(true);
    for (const e of S.enemies) if (e.cell) expect(cells.has(e.cell), e.cell).toBe(true);
    for (const c of cells) expect(S.enemies.some((e) => e.cell === c), c).toBe(true);
    for (const a of of('ambush')) { for (const c of a.waves.flat()) expect(cells.has(c), c).toBe(true); for (const q of a.gates) expect(of('bioGate').some((x) => x.id === q), q).toBe(true); }
  });
  it('the obstacles sit on walls, never in the air; what they strike with is announced for half a second and more', () => {
    const w = biolabWorld(), at = (x: number, y: number): boolean => !!w.collision.solidAt(x, y), back = { up: [0, 1], down: [0, -1], left: [1, 0], right: [-1, 0] } as const;
    for (const k of ['tentacle', 'gland', 'bioCore'] as const) for (const g of of(k)) expect(at(g.x + back[g.dir][0] * 6, g.y + back[g.dir][1] * 6), `${k} ${g.id} ${g.x / T},${g.y / T - BL.drop}`).toBe(true);
    for (const g of of('tentacle')) expect(g.windup).toBeGreaterThanOrEqual(0.5);
    for (const g of of('tissue')) expect(g.cycle.warn).toBeGreaterThanOrEqual(0.5);
  });
  it('nothing stands inside a wall, nothing starts inside living tissue', () => {
    const solid = S.solids.filter((s) => !s.oneWay), w = biolabWorld([], true);
    for (const e of w.enemies) for (const s of [...solid, ...of('tissue').map((t) => Bio.tissueRect(t, 1))]) if (hit(e.box, s)) expect([e.def.kind, e.box.x / T, e.box.y / T - BL.drop, s.x / T, s.y / T - BL.drop]).toBe('free');
    for (const c of of('checkpoint')) for (const s of [...solid, ...of('tissue').map((t) => Bio.tissueRect(t, 1))]) expect(hit({ x: c.x - 10, y: c.y - 80, w: 20, h: 80 }, s), c.id).toBe(false);
    for (const c of of('atItem')) expect(solid.some((s) => hit({ x: c.x - 6, y: c.y - 20, w: 12, h: 12 }, s)), c.id).toBe(false);
    for (const e of w.enemies) if (e.surface === 'floor') expect(!!w.collision.solidAt(e.cx, e.feetY + 6) || S.solids.some((s) => s.oneWay && Math.abs(s.y - e.feetY) < 2 && s.x < e.cx && s.x + s.w > e.cx), `${e.def.kind} ${e.cx / T}`).toBe(true);
  });
});

/** Everything a crouching body fits into, whatever carries it there (명세 48): the same proof as tests/stage02seal.test.ts. */
describe('STAGE 04: the map is shut', () => {
  const C = 4, W = S.width / C, H = S.height / C, BW = 20 / C, BH = 12;
  const flood = (extra: R[] = []): Uint8Array => {
    const sum = new Int32Array((W + 1) * (H + 1)), full = new Uint8Array(W * H), free = new Uint8Array(W * H);
    for (const r of [...S.solids.filter((s) => !s.oneWay), ...extra]) {
      const x0 = Math.max(0, Math.round(r.x / C)), x1 = Math.min(W, Math.round((r.x + r.w) / C)), y0 = Math.max(0, Math.round(r.y / C)), y1 = Math.min(H, Math.round((r.y + r.h) / C));
      for (let y = y0; y < y1; y++) full.fill(1, y * W + x0, y * W + x1);
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sum[(y + 1) * (W + 1) + x + 1] = full[y * W + x] + sum[y * (W + 1) + x + 1] + sum[(y + 1) * (W + 1) + x] - sum[y * (W + 1) + x];
    for (let y = 0; y + BH <= H; y++) for (let x = 0; x + BW <= W; x++) if (!(sum[(y + BH) * (W + 1) + x + BW] - sum[y * (W + 1) + x + BW] - sum[(y + BH) * (W + 1) + x] + sum[y * (W + 1) + x])) free[y * W + x] = 1;
    const seen = new Uint8Array(W * H), q = [cell(10, 40)]; seen[q[0]] = 1;
    while (q.length) { const i = q.pop()!; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && free[j] && !seen[j]) { seen[j] = 1; q.push(j); } }
    return seen;
  };
  const cell = (x: number, row: number): number => Math.round(((row + BL.drop) * T) / C - BH) * W + Math.round((x * T - 10) / C);
  const item = (what: string): number => { const i = of('atItem').find((q) => q.item === what)!; return cell(i.x / T, i.y / T - BL.drop); };
  const gates = (...ids: string[]): R[] => ids.map((id) => of('bioGate').find((g) => g.id === id)!.rect);
  it('nobody touches the edge of the world: not its top, not its sides, not its bottom', () => {
    const seen = flood(); let edge = 0;
    for (let x = 0; x < W; x++) for (const y of [0, 1, H - BH, H - BH - 1]) edge += seen[y * W + x];
    for (let y = 0; y < H; y++) for (const x of [0, 1, W - BW, W - BW - 1]) edge += seen[y * W + x];
    expect(edge).toBe(0); expect(seen[cell(960, 72)]).toBe(1);
    for (const i of ['phantom', 'carapace', 'superconductor', 'core_biolab']) expect(seen[item(i)], i).toBe(1);
  }, 30_000);
  it('each membrane and door on the way really bars it', () => {
    for (const id of ['gate05', 'gate08', 'gate10']) expect(flood(gates(id))[cell(960, 72)], id).toBe(0);
    for (const d of of('automaticDoor')) expect(flood([d.rect])[cell(960, 72)], d.id).toBe(0);
  }, 60_000);
  it('the superconductor lies behind its membrane; the way back out of a wing is shut until its part is hers', () => {
    expect(flood(gates('gateSuper'))[item('superconductor')]).toBe(0);
    const near = (id: string, back: [number, number, number, number], what: string) => { const wall = { x: back[0] * T, y: (back[1] + BL.drop) * T, w: back[2] * T, h: back[3] * T }; expect(flood([...gates(id), wall])[item(what)], what).toBe(0); expect(flood([wall])[item(what)], what).toBe(1); };
    near('gatePhantom', [584, 28, 1, 8], 'phantom'); near('gateCarapace', [616, 74, 6, 1], 'carapace'); near('gateCore', [783, 74, 5, 1], 'core_biolab');
  }, 60_000);
});

describe('STAGE 04: it costs nothing far away', () => {
  it('a minute of the whole stage with everything alive: far inside the time of a frame', () => {
    const w = biolabWorld([], true); w.flags.god = true;
    const t = performance.now(); for (let i = 0; i < 3600; i++) w.update(InputState.of({ held: ['right'] }));
    expect((performance.now() - t) / 3600).toBeLessThan(4); expect(w.fx.particles.length).toBeLessThan(1200);
  }, 30_000);
});
