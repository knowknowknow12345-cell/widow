import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sheet from '../assets/characters/stage02/victor.json';
import joints from '../assets/characters/victor/animations/joints.json';
import rig from '../assets/characters/victor/rig/rig_config.json';
import parts from '../assets/characters/victor/rig/parts.json';
import before from './fixtures/victor-clips.json';
import { STANDINGS, expressionOf, filesOf, lookOf } from '../src/config/Standings';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { lineFromData } from '../src/story/Speakers';

const size = (f: string) => { const b = readFileSync(f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

describe('빅터 전투 스프라이트 (사용자 도트를 관절로 나눈 파츠)', () => {
  it('19 parts, each a file of its own with its joint, drawn in an order kept apart from the hierarchy', () => {
    const names = ['head', 'neck', 'torso', 'pelvis', 'coat_back', ...['l', 'r'].flatMap((s) => ['upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'foot', 'coat_tail'].map((n) => `${n}_${s}`))];
    expect(parts.parts.map((p) => p.name).sort()).toEqual(names.sort());
    const bones = new Map((rig.joints as unknown as [string, string | null][]).map((j) => [j[0], j[1]]));
    for (const p of parts.parts) {
      expect(size(`assets/characters/victor/${p.file}`), p.name).toEqual([p.bounds[2], p.bounds[3]]);
      expect(bones.has(p.bone), p.bone).toBe(true);
    }
    const up = (b: string): string[] => (bones.get(b) ? [bones.get(b)!, ...up(bones.get(b)!)] : []);
    expect(up('RightHand')).toEqual(['RightForearm', 'RightUpperArm', 'Torso', 'Pelvis', 'VictorRoot']);
    expect(up('LeftFoot')).toEqual(['LeftShin', 'LeftThigh', 'Pelvis', 'VictorRoot']);
    const z = Object.fromEntries(parts.parts.map((p) => [p.name, p.z]));
    expect(z.upper_arm_l).toBeLessThan(z.torso);
    expect(z.upper_arm_r).toBeGreaterThan(z.torso);
  });

  it('the attacks keep their timing: every clip has the name, speed and number of frames it had before', () => {
    expect(Object.fromEntries(Object.entries(sheet.clips).map(([k, c]) => [k, [c.fps, c.loop, c.frames.length]]))).toEqual(before);
    const d = ENEMY_DEFS.victorCross;
    expect([d.w, d.h, d.hp]).toEqual([46, 112, 600]);
  });

  it('every frame lies on the sheet, he stands on the floor and is about 125 px tall', () => {
    const [W, H] = size('assets/characters/stage02/victor.png');
    for (const [x, y, w, h] of sheet.frames) { expect(x + w).toBeLessThanOrEqual(W); expect(y + h).toBeLessThanOrEqual(H); }
    const [, , , h, , oy] = sheet.frames[sheet.clips.stand.frames[0]];
    expect(oy + h).toBeGreaterThanOrEqual(0); expect(oy + h).toBeLessThanOrEqual(1);
    expect(h).toBeGreaterThan(118); expect(h).toBeLessThan(132);
  });

  it('the coat goes with the legs, and he breathes while he waits', () => {
    const at = (clip: keyof typeof joints.clips, bone: string) => (joints.clips[clip].degrees as number[][]).map((d) => d[joints.bones.indexOf(bone)]);
    expect(new Set(at('walk', 'RightCoatTail')).size).toBeGreaterThan(3);
    expect(new Set(at('charge', 'RightCoatTail').map((a) => a > 30))).toEqual(new Set([true]));
    expect(new Set(sheet.clips.idle.frames.map((f) => sheet.frames[f][3])).size).toBeGreaterThan(1);
  });
});

describe('빅터 스탠딩 (몸 + 기본 얼굴 + 눈·코·입 파츠)', () => {
  const c = STANDINGS.victor_cross, dir = 'assets/portraits/victor_cross';
  const FIVE = ['default', 'serious', 'exhausted', 'lecherous', 'surprised'];

  it('five expressions, every one made of its own eyes, nose and mouth; sweat and blush only where they belong', () => {
    const e = c.eras[c.defaultEra];
    expect(Object.keys(e.expressions)).toEqual(FIVE);
    const extra: Record<string, string[]> = { exhausted: ['sweat'], surprised: ['sweat'], lecherous: ['blush'] };
    for (const x of FIVE) {
      expect(e.expressions[x].map((p) => p.part).sort(), x).toEqual(['eyes', 'mouth', 'nose', ...(extra[x] ?? [])].sort());
      for (const p of e.expressions[x]) {
        expect(size(`${dir}/${p.file}`)).toEqual([p.w, p.h]);
        expect(p.file).toContain(`/${x}/`);
        expect(p.x + p.w).toBeLessThanOrEqual(e.width);
        expect(p.w * p.h).toBeLessThan(e.width * e.height * 0.35); // never the whole face
      }
    }
    expect(size(`${dir}/${e.base}`)).toEqual([e.width, e.height]);
    expect(size(`${dir}/${c.body.file}`)).toEqual([c.body.width, c.body.height]);
    for (const f of filesOf(c)) expect(existsSync(`${dir}/${f}`), f).toBe(true);
  });

  it('no expression given, or an unknown one: the default face, with nothing left of the last one', () => {
    expect(lineFromData({ speaker: 'victor_cross', text: 'x' }).expressionId).toBe('default');
    for (const id of ['', 'grin', 'whoa', 'neutral', 'toString']) expect(expressionOf(c, id)).toBe('default');
    expect(lookOf(c, 'nope').parts.map((p) => p.part)).toEqual(['eyes', 'mouth', 'nose']);
  });

  it('body and head never move with the expression', () => {
    const a = lookOf(c, 'default');
    for (const x of FIVE) { const b = lookOf(c, x); expect(b.head).toBe(a.head); expect(b.body).toBe(a.body); }
  });

  it('his lines wear the face that fits them', () => {
    const boss = readFileSync('src/story/Stage02Boss.ts', 'utf8'), end = readFileSync('src/story/Stage02Finale.ts', 'utf8');
    const of = (i: number) => new RegExp(`he\\(L\\.victor\\[${i}\\].*?\\}\\)`).exec(boss)![0].match(/expression: '(\w+)'/)?.[1] ?? 'default';
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(of)).toEqual(['default', 'default', 'surprised', 'default', 'lecherous', 'lecherous', 'surprised', 'serious']);
    expect(end).toContain("speaker: 'victor_cross', expression: 'exhausted'");
  });
});
