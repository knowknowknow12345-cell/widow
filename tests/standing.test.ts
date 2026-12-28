import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STANDINGS, expressionOf, standingLayout } from '../src/config/Standings';
import { lineFromData } from '../src/story/Speakers';
import { PortraitStage } from '../src/rendering/PortraitStage';
import type { DialogueView } from '../src/story/Dialogue';

const size = (f: string) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const ids = Object.keys(STANDINGS);

describe('standing illustrations (body + head parts)', () => {
  it('한소율 is registered; Widow keeps her own renderer', () => {
    expect(ids).toEqual(['han_soyul', 'victor_cross']);
    expect(STANDINGS.victor_cross.displayName).toBe('빅터');
    expect(STANDINGS.han_soyul.displayName).toBe('한소율');
  });

  it.each(ids)('%s: every file exists on the canvas its config says', (id) => {
    const c = STANDINGS[id], dir = `assets/portraits/${id}`;
    expect(size(`${dir}/${c.body.file}`)).toEqual([c.body.width, c.body.height]);
    for (const f of Object.values(c.expressions)) {
      expect(existsSync(`${dir}/expressions/${f}`)).toBe(true);
      expect(size(`${dir}/expressions/${f}`)).toEqual([c.head.width, c.head.height]);
    }
    expect(c.expressions[c.defaultExpression]).toBeTruthy();
  });

  it('a missing expression falls back to neutral', () => {
    for (const e of ['neutral', 'smile', 'crying', 'toString', '']) expect(expressionOf(STANDINGS.han_soyul, e)).toBe('neutral');
  });

  it('the neck joints stay together through the breath, the soles stay put, the head keeps its size', () => {
    const c = STANDINGS.han_soyul;
    const rest = standingLayout(c, 1920, 0);
    for (let b = 0; b <= 1; b += 0.1) {
      const L = standingLayout(c, 1920, b);
      expect(L.body.y + c.body.neck[1] * (L.body.h / c.body.height)).toBeCloseTo(L.head.y + c.head.neck[1] * (L.head.h / c.head.height), 6);
      expect(L.body.x + c.body.neck[0] * (L.body.w / c.body.width)).toBeCloseTo(L.head.x + c.head.neck[0] * (L.head.w / c.head.width), 6);
      expect(L.body.y + L.body.h).toBeCloseTo(rest.body.y + rest.body.h, 6);
      expect([L.head.w, L.head.h]).toEqual([rest.head.w, rest.head.h]);
      expect(L.head.w / L.head.h).toBeCloseTo(c.head.width / c.head.height, 6);
      expect(rest.neck.y - L.neck.y).toBeLessThanOrEqual(3);
    }
    const cycle = c.breath.inhale + c.breath.hold + c.breath.exhale + c.breath.rest;
    expect(cycle).toBeGreaterThanOrEqual(3);
    expect(cycle).toBeLessThanOrEqual(4);
  });

  it('the placement is the same at every resolution', () => {
    const c = STANDINGS.han_soyul, a = standingLayout(c, 1920, 0.7), b = standingLayout(c, 1280, 0.7);
    for (const p of ['body', 'head'] as const) for (const k of ['x', 'y', 'w', 'h'] as const) expect(b[p][k] * 1.5).toBeCloseTo(a[p][k], 6);
    expect(standingLayout(c, 1920, 0, 'left').mirror).toBe(false);
    expect(standingLayout(c, 1920, 0, 'right').mirror).toBe(true);
  });

  it('dialogue data makes a line', () => {
    const l = lineFromData({ speaker: 'han_soyul', expression: 'worried', text: 'x' });
    expect(l).toMatchObject({ speakerName: '한소율', portraitId: 'han_soyul', expressionId: 'worried', portraitPosition: 'left' });
  });

  it('the slot fades between characters, never within one', () => {
    const st = new PortraitStage();
    const alphas: [string, number][] = [];
    st.standing.draw = (_g, c, e, _t, a) => { alphas.push([`${c.id}:${e}`, a]); };
    st.widow.draw = (...a: unknown[]) => { alphas.push(['widow', a[7] as number]); };
    const g = { canvas: { width: 1920, height: 1080 } } as unknown as CanvasRenderingContext2D;
    const v = { box: 1, portrait: 1, portraitId: 'han_soyul', expressionId: 'neutral', portraitPosition: 'left' } as DialogueView;
    const run = (n: number) => { alphas.length = 0; for (let i = 0; i < n; i++) st.draw(g, v, 0, 1 / 60); return [...alphas]; };
    run(40);
    v.expressionId = 'smile';
    expect(run(5).every(([id, a]) => id === 'han_soyul:smile' && a === 1)).toBe(true);
    v.portraitId = 'widow';
    const swap = run(60);
    const first = swap.findIndex(([id]) => id === 'widow');
    expect(first).toBeGreaterThan(5);
    expect(swap[first - 1][1]).toBeLessThan(0.3);
    expect(swap[first][1]).toBeLessThan(0.3);
    expect(swap.at(-1)).toEqual(['widow', 1]);
    v.portrait = 0;
    expect(run(3)).toEqual([]);
    expect(st.drawn).toBe('');
  });
});
