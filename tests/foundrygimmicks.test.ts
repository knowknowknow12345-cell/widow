import { describe, expect, it } from 'vitest';
import type { GimmickSpec, ScrapRunSpec } from '../src/gimmicks/GimmickData';
import { SCRAP } from '../src/gimmicks/ScrapRun';
import type { GameWorld } from '../src/core/GameWorld';
import { buildFoundryStage } from '../src/stages/FoundryStage';
import { gimmickWorld, playerInsideTerrain, run, step, until } from './helpers';

/** Machines of STAGE 03 (명세 8, 10, 11). Flat floor y = 400, she stands at x = 200. */
const lava: GimmickSpec = { kind: 'lava', id: 'l', rect: { x: 300, y: 384, w: 200, h: 40 } };
const saw: GimmickSpec = { kind: 'saw', id: 's', x: 340, y: 380, r: 30 };

describe('즉사 환경 (명세 11)', () => {
  it('molten metal and blades kill through everything she has: HP, hurt and spin invulnerability, dash, scene parts', () => {
    for (const g of [lava, saw]) for (const f of [(w: GameWorld) => { w.player.invuln = 999; }, (w: GameWorld) => { w.player.spinInvuln = 9; }, (w: GameWorld) => { w.tuning.maxHp = 9999; w.player.hp = 9999; }, (w: GameWorld) => { w.parts = new Set(['absorber' as never]); }]) {
      const w = gimmickWorld([g]); f(w);
      for (let i = 0; i < 120 && !w.player.dead; i++) { step(w, ['right', ...(i % 30 < 20 ? ['dash' as const] : [])], i % 30 === 0 ? ['dash'] : []); f(w); }
      expect([g.kind, w.player.dead]).toEqual([g.kind, true]);
    }
  });
  it('kills only where it is drawn: beside a pool, above its crest and outside the teeth nothing happens', () => {
    const w = gimmickWorld([lava, saw]);
    w.player.box.x = 279; run(w, 30); expect(w.player.dead).toBe(false); // touching neither: the blade begins at 310
    const v = gimmickWorld([lava], [{ x: 300, y: 384, w: 200, h: 16 }]); // a grate flush with the crest
    v.player.box.x = 360; v.player.box.y = 384 - v.player.box.h; run(v, 30); expect(v.player.dead).toBe(false);
  });
  it('it destroys machines and men as well', () => {
    const w = gimmickWorld([{ kind: 'saw', id: 's', x: 600, y: 380, r: 30 }], [], [{ kind: 'melee', x: 600, y: 400 }]);
    run(w, 3); expect(w.enemies[0].down).toBe(true);
  });
  it('a blade on a rail goes there and back and never kills off its rail', () => {
    const w = gimmickWorld([{ kind: 'saw', id: 's', x: 400, y: 380, r: 20, to: { x: 600, y: 380 }, speed: 100 }]);
    const xs: number[] = []; for (let i = 0; i < 250; i++) { run(w, 1); xs.push(w.gimmicks.foundry.saws[0].x); }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(400); expect(Math.max(...xs)).toBeCloseTo(600, 0); expect(w.player.dead).toBe(false);
  });
});

describe('압축기 · 증기 · 컨베이어', () => {
  const press: GimmickSpec = { kind: 'crusher', id: 'p', x: 170, w: 60, top: 280, bottom: 400, h: 40, idle: 0.4, warn: 0.6, down: 0.2, hold: 0.3, up: 0.5 };
  it('being caught under a press is death at full HP, never damage, and only after the warning (사용자 요청)', () => {
    const w = gimmickWorld([press]);
    let least = 100, t = 0; for (; t < 120 && !w.player.dead; t++) { run(w, 1); if (!w.player.dead) least = Math.min(least, w.player.hp); }
    expect(t).toBeGreaterThan(50); expect([w.player.dead, least]).toEqual([true, 100]);
  });
  it('every press of STAGE 03 is one of those', () => {
    const presses = buildFoundryStage().gimmicks!.filter((g) => g.kind === 'crusher'); expect(presses.length).toBeGreaterThan(5); expect(presses.some((g) => 'damage' in g)).toBe(false);
  });
  it('steam hurts once per gust, only while it blows', () => {
    const w = gimmickWorld([{ kind: 'electricEmitter', look: 'steam', id: 'v', x: 200, y: 400, dir: 'up', length: 90, width: 40, cycle: { off: 0.5, warn: 0.5, on: 0.6 }, damage: 15 }]);
    run(w, 50); expect(w.player.hp).toBe(100); run(w, 30); expect(w.player.hp).toBe(85);
  });
});

const floorY = 400;
const line = (extra: Partial<ScrapRunSpec> = {}): GimmickSpec[] => [
  { kind: 'automaticDoor', id: 'in', rect: { x: 100, y: 240, w: 20, h: 160 }, initial: 'open' },
  { kind: 'conveyor', id: 'belt', x: 120, y: floorY, w: 4000, speed: 0, run: true },
  { kind: 'scrapRun', id: 'scrap', start: 200, trigger: { x: 180, y: 200, w: 20, h: 200 }, view: 120, door: 'in', crates: [], legs: [{ to: 1200, belt: 0.45, scroll: 120 }, { to: 1e9, belt: 1.05, scroll: 200 }], exit: { x: 2600, y: 240, w: 24, h: 160, closeFrom: 700, closeTime: 7 }, ...extra },
];

describe('SCRAP CRUSHER: the machine (명세 10)', () => {
  it('standing still is death at the saws, always inside the screen; the restart puts everything back', () => {
    const w = gimmickWorld(line()), s = w.gimmicks.scrap!;
    s.begin(); run(w, 2); let seen = true;
    for (let i = 0; i < 900 && !w.player.dead; i++) { run(w, 1); if (w.player.box.x + w.player.box.w < w.camera.x) seen = false; }
    expect([w.player.dead, seen, s.leg]).toEqual([true, true, 0]);
    expect(s.front - w.camera.x).toBeLessThanOrEqual(SCRAP.front + 1);
    run(w, 130); expect([w.player.dead, s.state, s.belt, s.progress, s.gate, w.gimmicks.door('in')!.open]).toEqual([false, 'idle', 0, 0, 0, true]);
  });
  it('the belt drags her along the ground only, faster from leg to leg and without a jump in speed', () => {
    const w = gimmickWorld(line()), s = w.gimmicks.scrap!; s.begin(); run(w, 220, ['right']);
    expect(s.belt).toBeCloseTo(0.45); const x0 = w.player.box.x; run(w, 60, ['right']);
    expect(w.player.box.x - x0).toBeCloseTo(280 * 0.55, 0);
    step(w, ['right', 'jump'], ['jump']); run(w, 3, ['right', 'jump']); const x1 = w.player.box.x; run(w, 12, ['right', 'jump']); expect(w.player.box.x - x1).toBeCloseTo(280 * 0.2, 0);
    let prev = s.belt; w.flags.god = true;
    for (let i = 0; i < 900 && s.state === 'run'; i++) { run(w, 1, ['right'], i % 41 === 0 ? ['jump'] : []); expect(Math.abs(s.belt - prev)).toBeLessThan(0.01); prev = s.belt; if (s.leg === 1 && s.belt >= 1.05) break; }
    expect(s.belt).toBeCloseTo(1.05);
  });
  it('through the last bulkhead: clear, it shuts, nothing moves or kills any more', () => {
    const w = gimmickWorld(line()), s = w.gimmicks.scrap!; s.begin(); w.player.box.x = 1850; run(w, 1); w.player.box.x = 1850;
    const kinds: string[] = [];
    for (let i = 0; i < 400 && s.state === 'run'; i++) { step(w, ['right', 'dash'], i % 26 === 0 ? ['dash'] : i % 26 === 8 ? ['jump'] : []); for (const e of w.events) if (e.type === 'scrap') kinds.push(e.kind); }
    expect([s.state, w.player.dead]).toEqual(['clear', false]); expect(kinds).toContain('closing'); expect(kinds).toContain('clear');
    run(w, 60); expect([s.gate, s.gateSolid.disabled, s.belt, s.view]).toEqual([1, false, 0, null]);
    run(w, 200, ['left']); expect(w.player.dead).toBe(false); expect(w.player.box.x).toBeGreaterThan(2600);
  });
  it('things on the belt: they come along, carry her, break against what is bolted down, are chewed up at the end', () => {
    const w = gimmickWorld(line({ crates: [{ x: 420, y: floorY, w: 40, h: 40 }, { x: 760, y: floorY, w: 40, h: 40 }] }), [{ x: 640, y: 360, w: 16, h: 40 }]), s = w.gimmicks.scrap!; w.flags.god = true;
    s.begin(); run(w, 60, ['right']); expect(s.crates[0].solid.x).toBeLessThan(420); expect(playerInsideTerrain(w)).toBe(false);
    run(w, 400); expect(s.crates.map((c) => c.live)).toEqual([false, false]); expect(s.chewed).toBe(1);
  });
  it('its progress is where she is, not how long it took', () => {
    const w = gimmickWorld(line()), s = w.gimmicks.scrap!; s.begin(); run(w, 60, ['right']); const a = s.progress; run(w, 40); expect(s.progress).toBeLessThan(a);
  });
});
