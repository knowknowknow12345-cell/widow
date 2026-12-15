/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { RIG_DATA } from '../src/animation/CharacterRig';

const DIR = new URL('../assets/characters/protagonist/', import.meta.url);

/** Minimal PNG reader (8-bit RGBA / RGB / palette, non-interlaced) for the part images. */
function readPng(path: URL): { w: number; h: number; px: Uint8Array } {
  const b = readFileSync(path);
  let o = 8, w = 0, h = 0, type = 0, depth = 0;
  let pal: Buffer | null = null, trns: Buffer | null = null;
  const idat: Buffer[] = [];
  while (o < b.length) {
    const len = b.readUInt32BE(o), tag = b.toString('ascii', o + 4, o + 8), d = b.subarray(o + 8, o + 8 + len);
    if (tag === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); depth = d[8]; type = d[9]; }
    else if (tag === 'PLTE') pal = d;
    else if (tag === 'tRNS') trns = d;
    else if (tag === 'IDAT') idat.push(d);
    o += 12 + len;
  }
  if (depth !== 8) throw new Error(`unsupported bit depth ${depth}`);
  const ch = type === 6 ? 4 : type === 2 ? 3 : type === 3 ? 1 : type === 4 ? 2 : 1;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = new Uint8Array(w * h * ch);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= ch ? out[y * stride + x - ch] : 0;
      const up = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= ch && y > 0 ? out[(y - 1) * stride + x - ch] : 0;
      let p = 0;
      if (f === 0) p = 0; else if (f === 1) p = a; else if (f === 2) p = up; else if (f === 3) p = (a + up) >> 1;
      else { const pa = Math.abs(up - c), pb = Math.abs(a - c), pc = Math.abs(a + up - 2 * c); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      out[y * stride + x] = (v + p) & 255;
    }
  }
  const px = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    if (type === 6) px.set(out.subarray(i * 4, i * 4 + 4), i * 4);
    else if (type === 2) { px.set(out.subarray(i * 3, i * 3 + 3), i * 4); px[i * 4 + 3] = 255; }
    else if (type === 3) { const k = out[i]; px.set(pal!.subarray(k * 3, k * 3 + 3), i * 4); px[i * 4 + 3] = trns && k < trns.length ? trns[k] : 255; }
    else if (type === 4) { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = out[i * 2]; px[i * 4 + 3] = out[i * 2 + 1]; }
    else { px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = out[i]; px[i * 4 + 3] = 255; }
  }
  return { w, h, px };
}

const input = (over: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
  moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
  anchor: null, threadSocket: 'handL', upper: null, grounded: true, ...over,
});

describe('assembly: rest pose = the 4-head original', () => {
  it('the visible parts at their rig.json rest positions reproduce the original pixel for pixel', () => {
    const ref = RIG_DATA.reference!;
    const target = readPng(new URL(`source/${ref.image}`, DIR));
    const out = new Uint8Array(target.w * target.h * 4);
    const parts = RIG_DATA.parts.filter((p) => p.visible !== false).sort((a, b) => a.z - b.z);
    for (const p of parts) {
      const im = readPng(new URL(`parts/${p.image}.png`, DIR));
      const ox = p.x - ref.x, oy = p.y - ref.y;
      for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
        const s = (y * im.w + x) * 4;
        if (im.px[s + 3] < 128) continue;
        const tx = ox + x, ty = oy + y;
        expect(tx >= 0 && ty >= 0 && tx < target.w && ty < target.h, `${p.name} outside the original`).toBe(true);
        out.set(im.px.subarray(s, s + 3), (ty * target.w + tx) * 4);
        out[(ty * target.w + tx) * 4 + 3] = 255;
      }
    }
    let diff = 0;
    for (let i = 0; i < out.length; i += 4) {
      const ro = target.px[i + 3] >= 128, ao = out[i + 3] > 0;
      if (ro !== ao || (ro && (out[i] !== target.px[i] || out[i + 1] !== target.px[i + 1] || out[i + 2] !== target.px[i + 2]))) diff++;
    }
    expect(diff).toBe(0);
  });

  it('every part uses the one shared pixel density (no part is scaled at rest)', () => {
    const a = new AnimationController();
    for (const p of a.rig.parts) expect(p.scale).toBe(1);
    expect(RIG_DATA.height).toBe(96);
    expect(RIG_DATA.headHeight).toBe(24);
  });

  it('assembly check mode holds the exact rest pose: no clip, blink or secondary physics', () => {
    const a = new AnimationController();
    for (let i = 0; i < 30; i++) a.update(1 / 60, input({ move: 'run', vx: 280, feetX: i * 5 }));
    a.display.assemblyCheck = true;
    for (let i = 0; i < 400; i++) a.update(1 / 60, input({ move: 'run', vx: 280, feetX: i * 5 }));
    for (const b of a.rig.bones.values()) {
      expect(b.world.e).toBeCloseTo(b.restWorld.e, 6);
      expect(b.world.f).toBeCloseTo(b.restWorld.f, 6);
      expect(b.world.a).toBeCloseTo(b.restWorld.a, 6);
    }
    expect(a.face.eyesClosed).toBe(false);
    expect(a.facing).toBe(1);
  });

  it('secondary physics never moves the body joints or changes proportions (only ponytail / bust / jacket bones)', () => {
    const CHAIN = /^(Ponytail|Jacket)/;
    const on = new AnimationController(), off = new AnimationController();
    off.display.secondaryPhysics = false;
    const path = (i: number) => input({ move: i < 80 ? 'run' : 'idle', vx: i < 80 ? 280 : 0, feetX: Math.min(i, 80) * 5, feetY: i > 90 && i < 100 ? -30 : 0 });
    const dist = (r: AnimationController, a: string, b: string) =>
      Math.hypot(r.rig.bone(a as never).world.e - r.rig.bone(b as never).world.e, r.rig.bone(a as never).world.f - r.rig.bone(b as never).world.f);
    let moved = 0;
    for (let i = 0; i < 240; i++) {
      on.update(1 / 60, path(i));
      off.update(1 / 60, path(i));
      for (const b of on.rig.bones.values()) {
        const o = off.rig.bone(b.name as never);
        if (b.name === 'Bust') {
          // the bust is the one translating spring: bounded by the spec limits (+ breathing)
          const P = on.physics.params.bust;
          expect(Math.abs(b.world.e - o.world.e)).toBeLessThanOrEqual(P.maxX + 1e-6);
          expect(Math.abs(b.world.f - o.world.f)).toBeLessThanOrEqual(P.maxY + P.breathing + 1e-6);
        } else if (CHAIN.test(b.name)) {
          const parent = b.parent?.name ?? '';
          if (!CHAIN.test(parent)) {
            // chain root: pivot fixed on the body
            expect(b.world.e, b.name).toBeCloseTo(o.world.e, 6);
            expect(b.world.f, b.name).toBeCloseTo(o.world.f, 6);
          } else {
            // segment length (proportions) preserved, only the angle swings
            expect(dist(on, b.name, parent)).toBeCloseTo(dist(off, b.name, parent), 6);
          }
          moved = Math.max(moved, Math.abs(b.world.a - o.world.a));
        } else {
          // body: identical joint positions and angles with or without the springs
          expect(b.world.e, b.name).toBeCloseTo(o.world.e, 6);
          expect(b.world.f, b.name).toBeCloseTo(o.world.f, 6);
          expect(Math.abs(b.world.a - o.world.a), b.name).toBeLessThan(1e-6);
        }
      }
    }
    // the springs are on by default (the rest pose matches the original) and do move
    expect(on.display.secondaryPhysics).toBe(true);
    expect(moved).toBeGreaterThan(1e-3);
  });

  it('the bust stays attached: at every spring extreme nothing behind it opens a hole', () => {
    const ref = RIG_DATA.reference!;
    const target = readPng(new URL(`source/${ref.image}`, DIR));
    const P = new AnimationController().physics.params.bust;
    const bone = RIG_DATA.bones.find((b) => b.name === 'Bust')!;
    const parts = RIG_DATA.parts.filter((p) => p.visible !== false);
    const ims = new Map(parts.map((p) => [p.name, readPng(new URL(`parts/${p.image}.png`, DIR))]));
    const bust = parts.find((p) => p.name === 'bust')!;
    const bim = ims.get('bust')!;
    const dy = P.maxY + P.breathing;
    for (const [mx, my, rot] of [[-1, -1, -1], [1, -1, 1], [-1, 1, -1], [1, 1, 1], [0, 1, 0], [0, -1, 0], [1, 0, 1], [-1, 0, -1]]) {
      const cover = new Uint8Array(target.w * target.h);
      for (const p of parts) {
        if (p === bust) continue;
        const im = ims.get(p.name)!;
        for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++)
          if (im.px[(y * im.w + x) * 4 + 3] >= 128) cover[(p.y - ref.y + y) * target.w + p.x - ref.x + x] = 1;
      }
      // the bust image moved by the spring (translation + rotation about the Bust bone), nearest sampling
      const c = Math.cos((rot * P.maxRotation * Math.PI) / 180), s = Math.sin((rot * P.maxRotation * Math.PI) / 180);
      for (let ty = 0; ty < target.h; ty++) for (let tx = 0; tx < target.w; tx++) {
        const X = tx + ref.x + 0.5 - bone.x - mx * P.maxX, Y = ty + ref.y + 0.5 - bone.y - my * dy;
        const u = Math.floor(c * X + s * Y + bone.x - bust.x), v = Math.floor(-s * X + c * Y + bone.y - bust.y);
        if (u >= 0 && v >= 0 && u < bim.w && v < bim.h && bim.px[(v * bim.w + u) * 4 + 3] >= 128) cover[ty * target.w + tx] = 1;
      }
      let holes = 0;
      for (let i = 0; i < cover.length; i++) if (target.px[i * 4 + 3] >= 128 && !cover[i]) holes++;
      expect(holes, `bust at (${mx * P.maxX}, ${my * dy}) rot ${rot * P.maxRotation}`).toBe(0);
    }
  });
});
