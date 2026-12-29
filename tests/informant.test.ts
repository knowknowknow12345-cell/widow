/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INFORMANT, INFORMANT_CLIPS, INFORMANT_RIG, INFORMANT_SCALE, INFORMANT_TILES, Informant, type InformantClip } from '../src/animation/Informant';
import { SOYUL_CLIPS } from '../src/animation/HanSoyul';
import type { BoneName } from '../src/animation/Bone';
import { CharacterRig } from '../src/animation/CharacterRig';
import { samplePose } from '../src/animation/Clips';
import { informantClip } from '../src/rendering/interlude/InformantRenderer';
import { STANDINGS, expressionOf, standingLayout } from '../src/config/Standings';

const base = new URL('../assets/characters/informant/', import.meta.url);
const size = (p: string) => { const b = readFileSync(new URL(p, base)); expect(b.toString('ascii', 1, 4)).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const tick = 1 / 60, WALK = 62;
function play(a: Informant, clip: InformantClip, n: number, facing: 1 | -1 = 1, x = 0, seat: { on: 'bench' | 'chair'; height: number } | null = null, each?: (i: number) => void) {
  const speed = clip === 'walk' ? WALK : 0;
  for (let i = 0; i < n; i++) { a.update(tick, { clip, facing, x: x + i * tick * speed * facing, y: 266, speed, seat }); each?.(i); }
}
const at = (a: Informant, n: string) => { const b = a.rig.bone(n as never); return { x: b.worldX, y: b.worldY }; };
const SEATED = ['sit', 'sitTalk', 'laugh', 'setGlass', 'drink', 'handEnvelope', 'fingerPrice', 'leaf', 'gaze'];

describe('정보상: articulated sprite', () => {
  it('is cut into every part, on the joints of a body', () => {
    const parts = INFORMANT_TILES.map((t) => t.name);
    for (const n of ['head', 'fedora', 'neck', 'torso', 'pelvis', 'coat_top', 'coat_back', 'coat_tail_left', 'coat_tail_right', 'belt', 'belt_strap', 'tie', 'wristwatch',
      ...['upper_arm', 'forearm', 'hand', 'thigh', 'shin', 'boot'].flatMap((p) => [`${p}_left`, `${p}_right`])]) expect(parts).toContain(n);
    const parent = (n: string) => INFORMANT_RIG.bones.find((b) => b.name === n)!.parent;
    expect(['Hat', 'HairNear', 'HairFar'].map(parent)).toEqual(['Head', 'Head', 'Head']);
    expect(parent('Head')).toBe('Neck');
    for (const s of ['Near', 'Far']) expect([parent(`Hand${s}`), parent(`Forearm${s}`), parent(`Foot${s}`), parent(`Shin${s}`)]).toEqual([`Forearm${s}`, `UpperArm${s}`, `Shin${s}`, `Thigh${s}`]);
    expect(INFORMANT_TILES.find((t) => t.name === 'wristwatch')!.bone).toBe('ForearmFar');
  });

  it('put together at rest it is the original, pixel for pixel, inside the atlas', () => {
    expect(readFileSync(new URL('previews/original.png', base)).equals(readFileSync(new URL('previews/reassembled.png', base)))).toBe(true);
    const [w, h] = size('rig/parts.png'), rig = new CharacterRig(INFORMANT_RIG, INFORMANT_RIG.bones.map((b) => b.name as BoneName)), drawn = rig.partsInDrawOrder();
    INFORMANT_TILES.forEach((t, i) => {
      expect(size(t.file)).toEqual([t.bounds[2], t.bounds[3]]);
      expect(t.atlas[0] + t.atlas[2]).toBeLessThanOrEqual(w);
      expect(t.atlas[1] + t.atlas[3]).toBeLessThanOrEqual(h);
      const m = drawn[i].transform();
      expect([m.e / INFORMANT_SCALE + INFORMANT.reference.feet[0], m.f / INFORMANT_SCALE + INFORMANT.reference.feet[1]].map(Math.round)).toEqual([t.source[0], t.source[1]]);
    });
  });

  it.each(Object.keys(INFORMANT_CLIPS) as InformantClip[])('%s: no joint is stretched, standing feet are on the floor', (clip) => {
    const a = new Informant(), seat = SEATED.includes(clip) ? { on: 'bench', height: 20 } as const : null;
    play(a, clip, Math.ceil(INFORMANT_CLIPS[clip].duration * 60) + 12, 1, 0, seat, () => {
      for (const b of a.rig.bones.values()) if (b.parent && !b.offsetX && !b.offsetY) expect(Math.hypot(b.worldX - b.parent.worldX, b.worldY - b.parent.worldY)).toBeCloseTo(Math.hypot(b.localX, b.localY), 6);
      if (!seat) expect(a.lowestFoot()).toBeCloseTo(0, 5);
    });
  });

  it('idle breathes without bobbing: the soles stay, the hat moves a little', () => {
    const a = new Informant(), hat: number[] = [], foot: number[] = [];
    play(a, 'idle', 216, 1, 0, null, () => { hat.push(at(a, 'Hat').y); foot.push(at(a, 'FootNear').x); });
    const range = (l: number[]) => Math.max(...l) - Math.min(...l);
    expect(range(hat)).toBeGreaterThan(0.3);
    expect(range(hat)).toBeLessThan(1.5);
    expect(range(foot)).toBeLessThan(0.2);
    expect(INFORMANT_CLIPS.idle.duration).toBe(3.6);
  });

  it('talk moves the bandaged hand only; the other one stays in its pocket, and idle comes back', () => {
    const a = new Informant();
    play(a, 'idle', 60);
    const near0 = at(a, 'HandNear');
    const pocket = () => { const h = at(a, 'HandFar'), p = at(a, 'Pelvis'); return [h.x - p.x, h.y - p.y]; };
    const p0 = pocket();
    let far = 0, moved = 0;
    play(a, 'talk', 156, 1, 0, null, () => { const h = at(a, 'HandNear'), p = pocket(); moved = Math.max(moved, Math.hypot(h.x - near0.x, h.y - near0.y)); far = Math.max(far, Math.hypot(p[0] - p0[0], p[1] - p0[1])); });
    expect(moved).toBeGreaterThan(8);
    expect(far).toBeLessThan(3);
    play(a, 'idle', 60);
    expect(Math.hypot(at(a, 'HandNear').x - near0.x, at(a, 'HandNear').y - near0.y)).toBeLessThan(2);
  });

  it('walks with alternating legs, unhurried, and the planted foot keeps up with the floor', () => {
    expect(INFORMANT_CLIPS.walk.duration).toBeGreaterThan(SOYUL_CLIPS.walk.duration);
    const a = new Informant(), near: number[] = [], far: number[] = [];
    play(a, 'walk', 60);
    play(a, 'walk', 60, 1, WALK, null, () => { near.push(at(a, 'FootNear').x); far.push(at(a, 'FootFar').x); });
    const stride = Math.max(...near) - Math.min(...near);
    expect(stride / 0.5).toBeGreaterThan(WALK * 0.85);
    expect(stride / 0.5).toBeLessThan(WALK * 1.15);
    const i = near.indexOf(Math.max(...near));
    expect(far[i]).toBeLessThan(near[i] - stride * 0.5);
    const knee = Array.from({ length: 20 }, (_, k) => samplePose(INFORMANT_CLIPS.walk, k / 20).ShinNear!);
    expect(Math.max(...knee) - Math.min(...knee)).toBeGreaterThan(20);
  });

  it('turns by mirroring once, in the middle; coat and strap follow and settle; pause freezes', () => {
    const a = new Informant();
    play(a, 'walk', 60);
    const coat = a.chains.find((c) => c.id === 'coat')!.chain, strap = a.chains.find((c) => c.id === 'strap')!.chain;
    expect(coat.theta.some((v) => Math.abs(v) > 1e-3)).toBe(true);
    expect(strap.theta.some((v) => Math.abs(v) > 1e-3)).toBe(true);
    const seen: number[] = [];
    play(a, 'idle', 20, -1, 62, null, () => seen.push(a.facing));
    expect(seen[0]).toBe(1);
    expect(seen.at(-1)).toBe(-1);
    expect(seen.filter((f, i) => i && f !== seen[i - 1])).toHaveLength(1);
    const before = a.rig.parts.map((p) => p.transform());
    a.update(0, { clip: 'idle', x: 62, y: 266, facing: -1 });
    expect(a.rig.parts.map((p) => p.transform())).toEqual(before);
    play(a, 'idle', 240, -1, 62);
    for (const c of a.chains) for (const v of c.chain.theta) { expect(Number.isFinite(v)).toBe(true); expect(Math.abs(v)).toBeLessThan(0.05); }
  });

  it('the scene states choose his clip', () => {
    expect(informantClip('stand', false)).toEqual({ clip: 'idle', seated: false });
    expect(informantClip('stand', true)).toEqual({ clip: 'talk', seated: false });
    expect(informantClip('walk', true)).toEqual({ clip: 'walk', seated: false });
    expect(informantClip('sit', true)).toEqual({ clip: 'sitTalk', seated: true });
    expect(informantClip('drink', true)).toEqual({ clip: 'drink', seated: true });
    for (const p of ['laugh', 'setGlass', 'handEnvelope', 'fingerPrice', 'leaf', 'gaze', 'startle'] as const) expect(INFORMANT_CLIPS[informantClip(p, false).clip]).toBeTruthy();
  });
});

describe('정보상: standing illustration', () => {
  const c = STANDINGS.informant;
  it('has the given face only, and every other name falls back to it', () => {
    expect(c.displayName).toBe('정보상');
    expect(Object.keys(c.expressions)).toEqual(['default']);
    for (const e of ['neutral', 'smile', 'serious', 'toString', '']) expect(expressionOf(c, e)).toBe('default');
  });
  it('hat on the screen, face above the box, breath of 2–4 px in 3–4 s, head and body never scaled', () => {
    const r = standingLayout(c, 1920, 0, c.screen.side), b = standingLayout(c, 1920, 1, c.screen.side);
    expect(r.mirror).toBe(false);
    const k = r.head.h / c.head.height;
    expect(b.head.y + 128 * k).toBeGreaterThan(0); // top of the hat
    expect(r.head.y + 945 * k).toBeLessThan(800); // chin; the box starts at about 800
    expect(r.head.x + 38 * k).toBeGreaterThan(960);
    expect(r.head.x + 1162 * k).toBeLessThan(1920);
    expect(r.neck.y - b.neck.y).toBeGreaterThanOrEqual(2);
    expect(r.neck.y - b.neck.y).toBeLessThanOrEqual(4);
    expect([b.head.w, b.head.h]).toEqual([r.head.w, r.head.h]);
    const s = c.breath, cycle = s.inhale + s.hold + s.exhale + s.rest;
    expect(cycle).toBeGreaterThanOrEqual(3);
    expect(cycle).toBeLessThanOrEqual(4);
  });
});
