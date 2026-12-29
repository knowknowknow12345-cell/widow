import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import people from '../assets/characters/interlude02/people.json';
import anims from '../assets/characters/protagonist/animations.json';
import { InputState } from '../src/core/Actions';
import { MemoryStorage } from '../src/config/Storage';
import { Interlude02Director, LAYOUT02, sceneOf, type Scene02 } from '../src/story/Interlude02Director';
import { missionList } from '../src/story/Missions';
import { STANDINGS } from '../src/config/Standings';
import { DREAM02, DREAM_FACES } from '../src/story/Interlude02Text';
import { afterStage02Save } from '../src/story/PresetSaves';
import { advanceInterlude02, INTERLUDE02_ORDER, loadRaidSave, writeRaidSave, type RaidSave } from '../src/story/RaidSave';

const all = readFileSync('tests/fixtures/after-stage02-lines.txt', 'utf8').trim().split('\n');
const SPEC = all.slice(all.findIndex((l) => l.startsWith('정보상:')));
const Z = InputState.of({ pressed: ['jump'] }), NONE = InputState.EMPTY, C = InputState.of({ held: ['dash'] });

function open(save: RaidSave = afterStage02Save(), from: Scene02 | null = null) {
  const states: string[] = [], sounds: string[] = [];
  let done = 0;
  const d = new Interlude02Director(save, { save: (s) => states.push(s.interlude02), finish: () => { done++; } }, from);
  const go = (n: number, i: InputState = NONE) => { for (let k = 0; k < n; k++) { d.update(i); sounds.push(...d.sounds.splice(0)); } };
  const seen: { scene: Scene02; shown: string; tape: boolean; crib: string; couple: number; noise: number; ring: boolean; line: string | null }[] = [];
  /** To the end (or `stop`), Z every `every` ticks. */
  const play = (every = 8, stop: () => boolean = () => false, max = 60 * 900) => {
    for (let t = 0; t < max && !d.finished && !stop(); t++) {
      go(1, t % every === 0 ? Z : NONE);
      seen.push({ scene: d.scene, shown: d.shown, tape: d.tape, crib: d.crib, couple: d.couple.v, noise: d.noise.v, ring: d.closeup.v >= 1, line: d.speaking });
      for (const f of [[people.home, d.her], [people.husband, d.him], [people.gown, d.patient]] as const) if (!(f[1].clip in f[0].clips)) throw new Error(`no clip ${f[1].clip}`);
    }
  };
  return { d, save, states, sounds, seen, go, play, done: () => done };
}

describe('INTERLUDE 02 — 지쳐버린 실', () => {
  it('bar → faint → dream → hospital → rest: every line of the document, word for word and in order', () => {
    const s = open();
    s.play();
    expect(s.d.finished).toBe(true);
    expect(s.done()).toBe(1);
    expect(s.d.linesShown).toEqual(SPEC);
    expect(s.states).toEqual(['bar', 'requested', 'fainted', 'dreamt', 'complete']);
    expect(s.save).toMatchObject({ interlude02: 'complete', resting: true });
    s.go(100, Z);
    expect(s.done()).toBe(1);
  });

  it('nobody has to hurry: without a key each scene waits at its first line, however fast the keys nothing is lost', () => {
    const s = open();
    s.go(60 * 60);
    expect(s.d.linesShown).toHaveLength(1);
    const q = open();
    q.play(2);
    expect(q.d.linesShown).toEqual(SPEC);
  });

  it('the tape covers all of the dream and nothing else', () => {
    const s = open();
    s.play();
    for (const p of s.seen) { if (p.shown === 'dream') expect(p.tape).toBe(true); if (p.shown === 'bar' || p.shown === 'ward') expect(p.tape).toBe(false); }
    // whoever speaks is heard over a clean picture
    for (const p of s.seen) if (p.shown === 'dream' && p.line) expect(p.noise).toBeLessThan(0.15);
  });

  it('in the dream she speaks with the head of the past, one of its expressions per line; he has no illustration', () => {
    const past = Object.keys(STANDINGS.widow.eras.past.expressions);
    for (const k of Object.keys(DREAM02) as (keyof typeof DREAM02)[]) {
      expect(DREAM_FACES[k]).toHaveLength((DREAM02[k] as readonly (readonly [string, string])[]).filter(([who]) => who === 'widow').length);
      for (const f of DREAM_FACES[k]) expect(past).toContain(f);
    }
    const s = open(), got: Record<string, string[]> = { bar: [], dream: [], ward: [] }, his: Record<string, string[]> = { bar: [], dream: [], ward: [] };
    let last = '';
    s.play(8, () => {
      const v = s.d.dialogue.view, id = `${s.d.scene}${v.text}`;
      if (v.box >= 1 && s.d.speaking && id !== last) {
        last = id;
        if (s.d.speaking === 'widow') got[s.d.scene].push(`${v.portraitId}/${v.era || 'present'}/${v.expressionId}`); else his[s.d.scene].push(v.portraitId);
        // both of them stand to the right of her illustration (the hands fill the picture at the end)
        if (s.d.scene === 'dream' && s.d.closeup.v === 0) for (const f of [s.d.her, s.d.him]) expect(320 + (f.x - s.d.view.x) * s.d.view.k).toBeGreaterThan(255);
      }
      return false;
    });
    expect(got.dream).toEqual(Object.values(DREAM_FACES).flat().map((f) => `widow/past/${f}`));
    expect(new Set([...got.bar])).toEqual(new Set(['widow/present/neutral', '/present/neutral']));
    expect(new Set(got.ward)).toEqual(new Set(['/present/neutral']));
    expect(new Set(his.dream)).toEqual(new Set(['']));
    // 정보상 has his own; not while her consciousness slips (…위도우? 어이! 위도우!!) nor as the voice in the black
    expect(new Set(his.bar)).toEqual(new Set(['informant', '']));
    expect(his.bar.slice(-3)).toEqual(['', '', '']);
    expect(new Set(his.ward)).toEqual(new Set(['informant', '']));
    for (const v of Object.values(LAYOUT02.view)) { expect(v.x - 320 / v.k).toBeGreaterThanOrEqual(0); expect(v.x + 320 / v.k).toBeLessThanOrEqual(640); }
  });

  it('the crib is built step by step, the rings are shown, both of them go and the finished crib stays a while', () => {
    const s = open(afterStage02Save('fainted'));
    s.play();
    const dream = s.seen.filter((p) => p.shown === 'dream');
    expect(dream.map((p) => p.crib).filter((c, i, l) => c !== l[i - 1])).toEqual(['parts', 'partial', 'almost', 'done']);
    expect(dream.some((p) => p.ring)).toBe(true);
    const gone = dream.filter((p) => p.couple === 0);
    expect(gone.length).toBeGreaterThan(90);
    expect(gone.every((p) => p.crib === 'done')).toBe(true);
    expect(s.sounds).toContain('bgmHome');
    expect(s.sounds.indexOf('staticHard')).toBeGreaterThan(s.sounds.indexOf('bgmHome'));
  });

  it('in the dream a body moves only while its own line is spoken (hands at work aside)', () => {
    const s = open(afterStage02Save('fainted')), hands = ['take', 'give', 'rise', 'reach', 'try', 'turn', 'scratch'];
    const moved = { widow: 0, husband: 0 };
    for (let t = 0; t < 60 * 400 && s.d.scene === 'dream'; t++) {
      s.go(1, t % 90 === 0 ? Z : NONE);
      const v = s.d.dialogue.view, talks = v.box >= 1 && v.shown < v.text.length;
      for (const [who, f] of [['widow', s.d.her], ['husband', s.d.him]] as const) {
        if (hands.includes(f.clip) || f.t === 0) continue;
        moved[who]++;
        expect([t, who, s.d.speaking]).toEqual([t, who, who]);
      }
      if (!talks && !hands.includes(s.d.her.clip) && s.d.speaking !== 'widow') expect(s.d.her.t).toBe(0);
    }
    expect(s.d.scene).toBe('ward');
    expect(Math.min(moved.widow, moved.husband)).toBeGreaterThan(60);
  });

  it('she falls forward: the way she faces, never onto her back', () => {
    const keys = anims.clips.faint.keys as unknown as [number, { body: number }][];
    const body = keys.map((k) => k[1].body);
    expect(Math.min(...body)).toBeGreaterThanOrEqual(0);
    expect(body.at(-1)).toBeGreaterThan(75);
  });

  it('C held leaves out one scene, with all it leads to; a short press does not', () => {
    const s = open();
    s.go(30); s.go(20, C); s.go(3);
    expect(s.d.scene).toBe('bar');
    const hold = () => { s.go(5); s.go(60, C); s.go(3); };
    hold();
    expect([s.d.scene, s.save.interlude02]).toEqual(['dream', 'fainted']);
    hold();
    expect([s.d.scene, s.save.interlude02, s.d.tape]).toEqual(['ward', 'dreamt', false]);
    hold();
    expect([s.d.finished, s.done(), s.save.interlude02, s.save.resting]).toEqual([true, 1, 'complete', true]);
  });

  it('one long press leaves out one scene only', () => {
    const s = open();
    s.go(5); s.go(400, C);
    expect(s.d.scene).toBe('dream');
  });

  it('a save goes on with the scene it was in; states only go forward', () => {
    expect(INTERLUDE02_ORDER.map(sceneOf)).toEqual(['bar', 'bar', 'bar', 'dream', 'ward', 'bar']);
    expect(advanceInterlude02('dreamt', 'bar')).toBe('dreamt');
    const s = open(afterStage02Save('dreamt'));
    s.play();
    expect(s.d.linesShown).toEqual(SPEC.slice(SPEC.indexOf('정보상: ...위도우.')));
    const st = new MemoryStorage();
    writeRaidSave(st, s.save);
    expect(loadRaidSave(st)).toMatchObject({ interlude02: 'complete', resting: true, stage02: { stageClear: true, active: false } });
  });

  it('paused, everything stands still', () => {
    const s = open();
    s.go(200);
    s.d.paused = true;
    const t = s.d.time, x = s.d.widow.x;
    s.go(100, Z);
    expect([s.d.time, s.d.widow.x]).toEqual([t, x]);
  });

  it('afterwards the mission is done, no new one is on the board, and what she carries is untouched', () => {
    const save = afterStage02Save();
    const parts = structuredClone(save.atParts), abilities = { ...save.abilities };
    const s = open(save);
    s.play();
    expect(missionList(save).map((m) => m.status)).toEqual(['done', 'done']);
    expect(save.atParts).toEqual(parts);
    expect(save.abilities).toEqual(abilities);
  });
});
