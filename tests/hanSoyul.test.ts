/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import {
  HanSoyul,
  SOYUL_CLIPS,
  SOYUL_RIG,
  SOYUL_SCALE,
  SOYUL_TILES,
  HAN_SOYUL,
  type SoyulClip,
} from '../src/animation/HanSoyul';
import { BONE_NAMES } from '../src/animation/Bone';
import { CharacterRig } from '../src/animation/CharacterRig';
import { CLIPS, samplePose } from '../src/animation/Clips';
import widowRig from '../assets/characters/protagonist/rig.json';
import { soyulClip } from '../src/rendering/interlude/SoyulRenderer';

const base = new URL('../assets/characters/han_soyul/', import.meta.url);
function sizeOf(path: string) {
  const bytes = readFileSync(new URL(path, base));
  expect(bytes.toString('ascii', 1, 4)).toBe('PNG');
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}
const tick = 1 / 60;
function play(a: HanSoyul, clip: SoyulClip, frames: number, facing: 1 | -1 = 1, x = 0) {
  for (let i = 0; i < frames; i++) {
    const speed = clip === 'walk' ? 72 : clip === 'run' ? 163 : 0;
    a.update(tick, { clip, facing, x: x + i * tick * speed * facing, y: 266, speed });
  }
}

describe('Han Soyul, independent interlude rig', () => {
  it('registers the smaller detective on the same skeleton with a 3-part serial ponytail', () => {
    expect(HAN_SOYUL).toMatchObject({ id: 'han_soyul', age: 21, heightCm: 163, job: '형사', defaultFacing: 1 });
    expect(SOYUL_RIG.height).toBeLessThan(CharacterRig.HEIGHT);
    expect(SOYUL_RIG.height / SOYUL_RIG.headHeight).toBeCloseTo(4, 0);
    const a = new HanSoyul();
    expect([...a.rig.bones.keys()].sort()).toEqual([...BONE_NAMES].sort());
    expect(a.rig.bone('PonytailTip').parent?.parent?.parent).toBe(a.rig.bone('Head'));
    expect(a.rig.part('holster')!.bone.name).toBe('ThighNear');
    expect(a.rig.part('wristwatch')!.bone.name).toBe('ForearmFar');
  });

  it('uses all 39 PNGs and preserves their source origins, pivots, z order and atlas extent', () => {
    const rig = new CharacterRig(SOYUL_RIG);
    const [width, height] = sizeOf('rig/parts.png');
    expect(sizeOf('source/original.webp')).toEqual([1122, 1402]);
    expect(new Set(SOYUL_TILES.map((t) => t.file)).size).toBe(39);
    for (const [i, t] of SOYUL_TILES.entries()) {
      const [x, y, w, h] = t.atlas;
      const [l, top, sw, sh] = t.bounds;
      expect(sizeOf(t.file)).toEqual([sw, sh]);
      expect(t.visiblePixels).toBeGreaterThan(0);
      expect(t.pivot).toEqual([l + t.localPivot[0], top + t.localPivot[1]]);
      expect(HAN_SOYUL.layers[i].slice(0, 2)).toEqual([t.name, t.bone]);
      expect(t.z).toBe(i);
      expect(x + w).toBeLessThanOrEqual(width);
      expect(y + h).toBeLessThanOrEqual(height);
      const m = rig.partsInDrawOrder()[i].transform();
      expect(m.e / SOYUL_SCALE + HAN_SOYUL.reference.feet[0]).toBeCloseTo(t.source[0]);
      expect(m.f / SOYUL_SCALE + HAN_SOYUL.reference.feet[1]).toBeCloseTo(t.source[1]);
    }
    for (const preview of ['original', 'reassembled', 'overlay_comparison', 'pixel_difference'])
      expect(sizeOf('previews/' + preview + '.png')).toEqual([1122, 1402]);
    expect(
      readFileSync(new URL('previews/original.png', base)).equals(
        readFileSync(new URL('previews/reassembled.png', base)),
      ),
    ).toBe(true);
  });

  it('keeps handover, reading and the delayed reaction on existing director states', () => {
    expect(soyulClip('idle', true)).toBe('talk');
    expect(soyulClip('read', true)).toBe('read');
    expect(soyulClip('flustered', true)).toBe('surprise');
    const a = new HanSoyul();
    play(a, 'receive', 20);
    const far = a.rig.bone('HandFar');
    expect(far.pointAt(far.length).x).toBeGreaterThan(24);
    play(a, 'read', 24);
    const near = a.rig.bone('HandNear');
    const left = near.pointAt(near.length),
      right = far.pointAt(far.length);
    expect(Math.abs(left.y - right.y)).toBeLessThan(2);
    expect(Math.abs(right.x - left.x)).toBeLessThan(17);
    expect(Math.abs(right.x - left.x)).toBeGreaterThan(7);
  });

  for (const clip of Object.keys(SOYUL_CLIPS) as SoyulClip[]) {
    it(clip + ' stays articulated without stretching or sinking through the floor', () => {
      const a = new HanSoyul();
      const d = SOYUL_CLIPS[clip].duration;
      let maxStretch = 0,
        depth = -Infinity;
      for (let i = 0; i < Math.ceil(d * 60); i++) {
        a.update(tick, { x: 0, y: 266, facing: 1, clip });
        for (const b of a.rig.bones.values()) {
          if (!b.parent || b.offsetX || b.offsetY) continue;
          const actual = Math.hypot(b.worldX - b.parent.worldX, b.worldY - b.parent.worldY);
          maxStretch = Math.max(maxStretch, Math.abs(actual - Math.hypot(b.localX, b.localY)));
        }
        depth = Math.max(depth, a.lowestFoot());
      }
      expect(maxStretch).toBeLessThan(1e-6);
      expect(depth).toBeCloseTo(0, 5);
    });
  }
  it("walks Widow's walk: the same leg angles in the world, a small arm swing, feet that keep up with the floor", () => {
    const rest = (rig: { bones: { name: string; angle: number }[] }, n: string) => rig.bones.find((b) => b.name === n)!.angle;
    const widow = CLIPS.walkSlow, soyul = SOYUL_CLIPS.walk;
    expect(soyul.duration).toBe(widow.duration);
    for (let u = 0; u < 1; u += 0.05) {
      const w = samplePose(widow, u), s = samplePose(soyul, u);
      for (const side of ['Near', 'Far'] as const) {
        const thigh = `Thigh${side}` as const, shin = `Shin${side}` as const;
        expect(rest(SOYUL_RIG, thigh) + s[thigh]!).toBeCloseTo(rest(widowRig, thigh) + w[thigh]!, 0);
        expect(rest(SOYUL_RIG, shin) + s[thigh]! + s[shin]!).toBeCloseTo(rest(widowRig, shin) + w[thigh]! + w[shin]!, 0);
        expect(Math.abs(s[`UpperArm${side}`]!)).toBeLessThanOrEqual(12);
      }
    }
    // the planted near foot goes back about as fast as she goes forward
    const a = new HanSoyul();
    play(a, 'walk', 96);
    const xs: number[] = [];
    for (let i = 0; i < 48; i++) { play(a, 'walk', 1); xs.push(a.rig.bone('FootNear').worldX); }
    const stride = Math.max(...xs) - Math.min(...xs);
    expect(stride / (soyul.duration / 2)).toBeGreaterThan(72 * 0.85);
    expect(stride / (soyul.duration / 2)).toBeLessThan(72 * 1.15);
  });
  it('propagates impulse, mirrors once and freezes on pause, then settles at a stop', () => {
    const a = new HanSoyul();
    play(a, 'run', 32);
    expect(a.physics.ponytail.theta.every((n) => Math.abs(n) > 1e-5)).toBe(true);
    expect(a.physics.jacket.theta[0]).not.toBeCloseTo(a.physics.jacket.theta[1], 5);
    expect(a.rig.part('police_id')!.rotation).not.toBe(0);
    play(a, 'walk', 1, -1, 86);
    expect(a.facing).toBe(1);
    play(a, 'walk', 14, -1, 85);
    expect(a.facing).toBe(-1);
    const pose = () => a.rig.parts.map((p) => p.transform());
    const last = pose();
    a.update(0, { clip: 'walk', x: 70, y: 266, facing: -1 });
    expect(pose()).toEqual(last);
    play(a, 'idle', 120, -1, 69);
    expect(Math.abs(a.rig.part('police_id')!.rotation)).toBeLessThan(0.002);
    expect(Math.max(...a.physics.ponytail.theta.map(Math.abs))).toBeLessThan(0.03);
    expect(Math.abs(a.physics.bust.oy)).toBeLessThan(0.5);
  });
});
