import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import props from '../assets/characters/stage04/biolab_props.json';
import people from '../assets/characters/stage04/labPeople.json';
import standing from '../assets/portraits/jang_yunji/portrait_config.json';
import { BIOLAB_SOUNDS } from '../src/audio/BiolabSounds';
import { drawBiolabLive, drawBiolabStatic, isLiveB } from '../src/rendering/biolab/BiolabScenery';
import { buildBiolabStage } from '../src/stages/BiolabStage';
import { CONTROL_LINES } from '../src/story/Stage04Text';

const S = buildBiolabStage();

describe('STAGE 04: pictures and sounds that must be there', () => {
  it('every thing that stands in the stage is painted, with sprites the sheet has (명세 42)', () => {
    const at = props.at as unknown as Record<string, number[]>;
    for (const p of S.props ?? []) {
      let strokes = 0;
      const g = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop: () => undefined }) : k === 'measureText' ? () => ({ width: 10 }) : (...a: unknown[]) => { strokes++; void a; }), set: () => true }) as CanvasRenderingContext2D;
      expect(() => (isLiveB(p) ? drawBiolabLive(g, p, 1.3) : drawBiolabStatic(g, p)), `${p.kind} ${p.text ?? ''} at ${p.x / 16}`).not.toThrow(); // a sprite the sheet does not have throws
    }
    expect(Object.keys(at).length).toBeGreaterThan(60);
    const src = readFileSync('src/rendering/biolab/BiolabScenery.ts', 'utf8');
    for (const k of new Set((S.props ?? []).map((p) => p.kind))) expect(src, k).toMatch(new RegExp(`\\b${k}\\b`));
  });
  it('every place has its music and its air, and they exist; before the last door the music stops', () => {
    const sfx = readFileSync('src/audio/Sfx.ts', 'utf8');
    for (const z of S.zones) for (const id of z.id === 'final' ? [z.ambience] : [z.bgm, z.ambience]) { expect(id, z.id).toBeTruthy(); expect(sfx.includes(`case '${id}'`) || id! in BIOLAB_SOUNDS, `${z.id} ${id}`).toBe(true); }
    expect(new Set(S.zones.map((z) => z.bgm)).size).toBeGreaterThanOrEqual(4);
  });
  it('the three of the opening have every pose of it; 장윤지 has the faces her lines ask for, as files of their own (명세 3)', () => {
    for (const who of ['researcherA', 'researcherB', 'jang_yunji'] as const) for (const pose of ['stand', 'talk', 'alarm', 'point', 'type', 'back'] as const) expect(people.people[who][pose].frames.length).toBe(people.people[who][pose].ticks.length);
    for (const [who, , face] of CONTROL_LINES) if (who === 'jang_yunji' && face) expect(Object.keys(standing.expressions)).toContain(face);
    for (const f of [standing.body.file, ...Object.values(standing.expressions).map((e) => 'expressions/' + e)]) expect(existsSync('assets/portraits/jang_yunji/' + f), f).toBe(true);
  });
});
