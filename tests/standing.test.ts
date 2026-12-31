import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STANDINGS, breathAt, expressionOf, filesOf, lookOf, standingLayout } from '../src/config/Standings';
import { lineFromData, standingTest } from '../src/story/Speakers';
import { PortraitStage } from '../src/rendering/PortraitStage';
import { DialogueRunner, type DialogueView } from '../src/story/Dialogue';
import { InputState } from '../src/core/Actions';

const size = (f: string) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const ids = Object.keys(STANDINGS);

describe('standing illustrations (body + head parts)', () => {
  it('한소율, 남편(임시 실루엣), 정보상, 장윤지, 빅터 and 위도우 are registered in the one system', () => {
    expect(ids).toEqual(['furnace', 'han_soyul', 'husband', 'informant', 'jang_yunji', 'victor_cross', 'widow']);
    expect(STANDINGS.widow.displayName).toBe('위도우');
    expect(STANDINGS.victor_cross.displayName).toBe('빅터');
    expect(STANDINGS.han_soyul.displayName).toBe('한소율');
  });

  // 빅터 is a base head + expression parts since his own pictures arrived (tests/victorart.test.ts)
  it.each(['han_soyul', 'informant'])('%s: every file exists on the canvas its config says', (id) => {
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
    const g = { canvas: { width: 1920, height: 1080 } } as unknown as CanvasRenderingContext2D;
    const v = { box: 1, portrait: 1, portraitId: 'han_soyul', expressionId: 'neutral', era: '', body: '', portraitPosition: 'left' } as DialogueView;
    const run = (n: number) => { alphas.length = 0; for (let i = 0; i < n; i++) st.draw(g, v, 0, 1 / 60); return [...alphas]; };
    run(40);
    v.expressionId = 'smile';
    expect(run(5).every(([id, a]) => id === 'han_soyul:smile' && a === 1)).toBe(true);
    v.portraitId = 'widow';
    v.expressionId = 'neutral';
    const swap = run(60);
    const first = swap.findIndex(([id]) => id === 'widow:neutral');
    expect(first).toBeGreaterThan(5);
    expect(swap[first - 1][1]).toBeLessThan(0.3);
    expect(swap[first][1]).toBeLessThan(0.3);
    expect(swap.at(-1)).toEqual(['widow:neutral', 1]);
    v.portrait = 0;
    expect(run(3)).toEqual([]);
    expect(st.drawn).toBe('');
  });
});

/** 과거·현재 위도우: one body, a fixed head per era, nine expressions made of parts. */
describe("Widow's standing illustration", () => {
  const w = STANDINGS.widow, dir = 'assets/portraits/widow_v3';
  const LIST = { present: ['neutral', 'irritated', 'rage'], past: ['gentle', 'surprised', 'playful', 'confident', 'laughing', 'pout'] };
  const all = Object.entries(LIST).flatMap(([era, l]) => l.map((e) => [era, e] as const));

  it('has two eras with their own expressions, and its own defaults', () => {
    expect(Object.fromEntries(Object.entries(w.eras).map(([k, e]) => [k, Object.keys(e.expressions)]))).toEqual(LIST);
    expect([w.defaultEra, w.defaultBody, w.eras.present.defaultExpression, w.eras.past.defaultExpression]).toEqual(['present', 'default', 'neutral', 'gentle']);
    expect(w.eras.present.base).not.toBe(w.eras.past.base);
  });

  it.each(all)('%s / %s: the parts lie inside the head and are the files the config describes', (era, name) => {
    const e = w.eras[era], parts = e.expressions[name];
    // the past head is in pieces, not one base picture (user request: hair behind and before the body)
    if (e.base) expect(size(`${dir}/${e.base}`)).toEqual([e.width, e.height]);
    for (const p of e.layers ?? []) { expect(size(`${dir}/${p.file}`)).toEqual([p.w, p.h]); expect(p.x + p.w).toBeLessThanOrEqual(e.width); expect(p.y + p.h).toBeLessThanOrEqual(e.height); }
    expect(!!e.base).toBe(!e.layers);
    const names = parts.map((p) => p.part);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toEqual(expect.arrayContaining(['eye_left', 'eye_right', 'eyebrow_left', 'eyebrow_right', 'mouth']));
    expect(names.includes('face_shadow')).toBe(name === 'rage');
    expect(names.includes('tear_left')).toBe(name === 'laughing');
    for (const p of parts) {
      expect(p.file).toBe(`${era}/expressions/${name}/${p.part}.png`);
      expect(size(`${dir}/${p.file}`)).toEqual([p.w, p.h]);
      expect(readFileSync(`${dir}/${p.file}`)[25]).toBe(6); // PNG, RGBA
      expect(Math.min(p.x, p.y)).toBeGreaterThanOrEqual(0);
      expect(p.x + p.w).toBeLessThanOrEqual(e.width);
      expect(p.y + p.h).toBeLessThanOrEqual(e.height);
      expect(p.visible).toBe(true);
    }
  });

  it('unknown expressions, eras and bodies fall back; eras never lend each other a face', () => {
    expect(expressionOf(w, 'neutral', 'past')).toBe('gentle');
    expect(expressionOf(w, 'laughing', 'present')).toBe('neutral');
    expect(expressionOf(w, 'toString', 'past')).toBe('gentle');
    expect(lookOf(w, 'rage', 'future', 'armor')).toMatchObject({ era: 'present', expression: 'rage', bodyId: 'default' });
    for (const [era, name] of all) {
      const l = lookOf(w, name, era);
      expect(l.head.base).toBe(era === 'past' ? null : `${era}/head_base.png`);
      expect([...l.parts, ...l.behind].every((p) => p.file.startsWith(`${era}/expressions/${name}/`) || p.file.startsWith('past/layers/') && era === 'past')).toBe(true);
      expect(l.parts.map((p) => p.z)).toEqual([...l.parts.map((p) => p.z)].sort((a, b) => a - b));
    }
    expect(filesOf(w)).toHaveLength(3 + w.eras.past.layers!.length + all.reduce((n, [era, e]) => n + w.eras[era].expressions[e].length, 0));
  });

  // the past has a body of its own now (user request): neck and head stay where they were, each body hangs from its own neck
  it('neck and face are where they were when the era changes, at every breath; each era on its own body', () => {
    for (const b of [0, 0.4, 1]) {
      const a = standingLayout(w, 1920, b, 'left', 1, lookOf(w, 'neutral', 'present')), p = standingLayout(w, 1920, b, 'left', 1, lookOf(w, 'gentle', 'past'));
      expect(p.body.w).toBe(a.body.w);
      expect(p.neck).toEqual(a.neck);
      for (const [L, era] of [[a, 'present'], [p, 'past']] as const) {
        const e = w.eras[era], k = L.head.w / e.width, body = w.bodies[e.body ?? 'default'];
        expect(L.head.x + e.neck[0] * k).toBeCloseTo(L.neck.x, 6);
        expect(L.head.y + e.neck[1] * k).toBeCloseTo(L.neck.y, 6);
        expect(L.body.x + body.neck[0] * (L.body.w / body.width)).toBeCloseTo(L.neck.x, 6);
        expect(L.body.y + body.neck[1] * (L.body.h / body.height)).toBeCloseTo(L.neck.y, 6);
      }
      // the faces are the same size and in the same place: the beauty marks fall within 2 body px
      const at = (L: typeof a, era: string, m: [number, number]) => { const k = L.head.w / w.eras[era].width; return [L.head.x + m[0] * k, L.head.y + m[1] * k]; };
      const [ax, ay] = at(a, 'present', [817.7, 710.1]), [px, py] = at(p, 'past', [796.7, 489.9]);
      expect(Math.hypot(ax - px, ay - py)).toBeLessThan(2 * w.screen.scale);
    }
  });

  it('a line asks for era, body and expression; without them it is the present, neutral one', () => {
    expect(lineFromData({ speaker: 'widow', era: 'past', body: 'default', expression: 'playful', text: 'x' }))
      .toMatchObject({ speakerName: '위도우', portraitId: 'widow', era: 'past', body: 'default', expressionId: 'playful' });
    expect(lineFromData({ speaker: 'widow', text: 'x' }).expressionId).toBe('neutral');
    expect(lineFromData({ speaker: 'widow', era: 'past', text: 'x' }).expressionId).toBe('gentle');
    const d = new DialogueRunner();
    d.play([{ type: 'line', line: lineFromData({ speaker: 'widow', era: 'past', expression: 'pout', text: 'a' }) }, { type: 'line', line: { speakerId: 'widow', speakerName: '위도우', portraitId: 'widow', text: 'b' } }]);
    expect(d.view).toMatchObject({ era: 'past', expressionId: 'pout' });
    for (let i = 0; i < 400 && d.view.text === 'a'; i++) d.update(i % 2 ? InputState.of({ pressed: ['confirm'] }) : InputState.EMPTY);
    // an old line after it: nothing of the past is left
    expect(d.view).toMatchObject({ text: 'b', era: '', body: '', expressionId: 'neutral' });
  });

  it('changing expression or era keeps the figure up and hands on the breathing clock', () => {
    const st = new PortraitStage();
    const seen: unknown[][] = [];
    st.standing.draw = (_g, c, e, t, a, o) => { seen.push([c.id, o?.era, e, t, a]); };
    const g = { canvas: { width: 1920, height: 1080 } } as unknown as CanvasRenderingContext2D;
    const v = { box: 1, portrait: 1, portraitId: 'widow', expressionId: 'neutral', era: '', body: '', portraitPosition: 'left' } as DialogueView;
    let clock = 0;
    for (let i = 0; i < 40; i++) st.draw(g, v, (clock += 1 / 60), 1 / 60);
    // a new expression every frame
    for (const [era, name] of [...all, ...all]) {
      v.era = era; v.expressionId = name;
      st.draw(g, v, (clock += 1 / 60), 1 / 60);
      expect(seen.at(-1)).toEqual(['widow', era, name, clock, 1]);
    }
    for (let t = 0; t < 8; t += 1 / 60) expect(Math.abs(breathAt(t + 1 / 60, w.breath) - breathAt(t, w.breath))).toBeLessThan(0.03);
  });

  it('the dev check shows all nine', () => {
    const l = standingTest('widow');
    expect(l.slice(0, 9).map((x) => [x.era, x.expressionId])).toEqual(all.map((x) => [...x]));
    expect(standingTest('han_soyul')).toHaveLength(5);
  });
});
