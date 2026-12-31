import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import present from '../assets/characters/protagonist/rig.json';
import past from '../assets/characters/protagonist_past/rig.json';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { CLIPS } from '../src/animation/Clips';
import { HOME, HomeWidow } from '../src/animation/HomeWidow';
import { MEMORY_MOTIONS, MemoryActor, type MemoryClip } from '../src/animation/MemoryActor';
import { PastWidowPose } from '../src/animation/PastWidowPose';
import { STANDINGS, lookOf, standingLayout } from '../src/config/Standings';
import { newGameUnlocks } from '../src/story/Abilities';
import { makeWorld, run } from './helpers';

const DIR = 'assets/characters/protagonist_past/parts/';
const input = (o: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 10, dashJump: false,
  skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, anchor: null, threadSocket: 'handR', grounded: true, upper: null, ...o,
});
const pose = (a: { rig: AnimationController['rig'] }) => [...a.rig.bones.values()].map((b) => [b.name, b.angle, b.offsetX, b.offsetY]);
const finite = (rig: AnimationController['rig'], what: string) => {
  for (const b of rig.bones.values()) for (const v of [b.worldX, b.worldY, b.worldRotation]) if (!Number.isFinite(v) || Math.abs(v) > 400) throw new Error(`${what}: ${b.name} ${v}`);
};

describe('past Widow: one more look of the same figure', () => {
  it('has the joints and the parts of the present one, and a picture for each', () => {
    expect(past.bones.map((b) => [b.name, b.parent])).toEqual(present.bones.map((b) => [b.name, b.parent]));
    expect(past.parts.map((p) => [p.name, p.bone, p.z])).toEqual(present.parts.map((p) => [p.name, p.bone, p.z]));
    expect([past.height, past.headTop]).toEqual([present.height, present.headTop]);
    const have = new Set(readdirSync(DIR));
    for (const p of [...past.parts, ...past.back.parts]) expect(have.has(`${p.image}.png`), p.image).toBe(true);
    for (const n of ['mouth_idle', 'mouth_open', 'mouth_smile', 'mouth_grin']) expect(existsSync(`${DIR}${n}.png`)).toBe(true);
  });

  it('plays every clip of the present one, both ways', () => {
    for (const name of Object.keys(CLIPS)) for (const facing of [1, -1]) {
      const a = new AnimationController();
      a.setLook('past');
      a.preview.clip = name;
      for (let i = 0; i < 20; i++) { a.update(1 / 60, input({ facing, feetX: i * 4 * facing })); finite(a.rig, `${name} ${facing}`); }
    }
  });

  it('changes the pictures only: clip, time, facing, joints and springs go on', () => {
    const a = new AnimationController(), b = new AnimationController(), go = (i: number) => input({ move: 'run', vx: 280, feetX: i * 4.6 });
    for (let i = 0; i < 25; i++) { a.update(1 / 60, go(i)); b.update(1 / 60, go(i)); }
    const before = pose(a), key = a.keyInfo, swing = [...a.physics.ponytail.theta];
    a.setLook('past');
    expect(pose(a)).toEqual(before);
    expect([a.keyInfo, a.facing, a.physics.ponytail.theta]).toEqual([key, b.facing, swing]);
    a.update(1 / 60, go(25)); b.update(1 / 60, go(25));
    expect(a.keyInfo).toBe(b.keyInfo);
    a.setLook('present');
    for (let i = 26; i < 140; i++) { a.update(1 / 60, go(i)); b.update(1 / 60, go(i)); }
    pose(a).forEach(([n, r], i) => expect(Math.abs((r as number) - (pose(b)[i][1] as number)), n as string).toBeLessThan(0.02)); // today again, to the joint
    expect(a.rig.parts.map((p) => p.def)).toEqual(b.rig.parts.map((p) => p.def));
  });

  it('does not touch play: the same keys give the same world, and nothing is unlocked', () => {
    const go = (look: 'present' | 'past') => {
      const w = makeWorld();
      w.abilities = newGameUnlocks();
      run(w, 30, ['right'], ['right']);
      w.player.look = look;
      run(w, 40, ['right', 'jump'], ['jump']); run(w, 60, ['right'], ['dash']); run(w, 40, [], ['attack']);
      const p = w.player;
      return { box: { ...p.box }, v: [p.vel.x, p.vel.y], f: p.facing, move: p.move, hp: p.hp, cam: [w.camera.x, w.camera.y], abilities: { ...w.abilities } };
    };
    expect(go('past')).toEqual(go('present'));
  });

  it('the cardigan swings less than the coat', () => {
    const most = (look: 'present' | 'past') => {
      const a = new AnimationController();
      a.setLook(look);
      let m = 0;
      for (let i = 0; i < 90; i++) { a.update(1 / 60, input({ move: 'run', vx: 280, feetX: i * 4.6 })); m = Math.max(m, ...a.physics.jacket.theta.map(Math.abs)); }
      return m;
    };
    expect(most('past')).toBeGreaterThan(0.01);
    expect(most('past')).toBeLessThan(most('present'));
  });
});

describe('past Widow in the recollections', () => {
  it('is the same rig in MEMORIES: every clip, sitting, on a slope, from behind; soles on the ground', () => {
    for (const look of ['past_widow', 'past_widow_back', 'past_widow_range']) {
      expect(new MemoryActor(look).her).toBeInstanceOf(PastWidowPose);
      for (const clip of Object.keys(MEMORY_MOTIONS) as MemoryClip[]) for (const slope of [0, 0.4]) {
        const a = new MemoryActor(look), seat = MEMORY_MOTIONS[clip].seat ? 24 : undefined;
        for (let i = 0; i < 30; i++) a.update(1 / 60, { clip, u: i / 30, time: i / 60, seat, rise: slope ? (dx) => -dx * slope : undefined, x: i, y: 0, facing: 1 });
        finite(a.rig, `${look} ${clip}`);
        if (!slope && !seat) expect(Math.max(...(['FootNear', 'FootFar'] as const).map((f) => Math.max(a.rig.bone(f).world.apply(-3, 9).y, a.rig.bone(f).world.apply(8, 9).y))), clip).toBeCloseTo(0, 0);
      }
    }
  });

  it('is painted from behind without a face', () => {
    const names = new PastWidowPose('back').rig.parts.map((p) => p.image);
    for (const n of ['eye_near', 'eye_far', 'mouth_smile', 'beauty_mark', 'hair_front', 'bust', 'ear_protectors']) expect(names).not.toContain(n);
    expect(new PastWidowPose('range').rig.parts.map((p) => p.image)).toContain('ear_protectors');
  });

  it('plays the dream at home: every pose; still while nobody speaks or acts', () => {
    const h = new HomeWidow();
    for (const [name, c] of Object.entries(HOME.clips)) {
      for (const f of c.frames) for (let i = 0; i < 12; i++) { h.update(1 / 60, HOME.poses[f], 268, 300, 1); finite(h.body.rig, `home ${name}`); }
      for (const side of ['FootNear', 'FootFar'] as const) expect(h.body.rig.bone(side).worldY, name).toBeLessThan(1);
    }
    for (let i = 0; i < 400; i++) h.update(1 / 60, HOME.poses[HOME.clips.watch.frames[0]], 268, 300, 1);
    const at = pose(h.body);
    for (let i = 0; i < 60; i++) h.update(1 / 60, HOME.poses[HOME.clips.watch.frames[0]], 268, 300, 1);
    pose(h.body).forEach((b, i) => b.slice(1).forEach((v, k) => expect(v as number).toBeCloseTo(at[i][k + 1] as number, 3)));
  });
});

describe('past Widow, standing', () => {
  const c = STANDINGS.widow;
  it('wears her own body in the past; today keeps hers; a line can still choose', () => {
    expect(lookOf(c, 'gentle', 'past').body.file).toBe('body/past.png');
    for (const e of ['', 'present', 'nobody']) expect(lookOf(c, 'neutral', e).body.file).toBe('body/default.png');
    expect(lookOf(c, 'gentle', 'past', 'default').body.file).toBe('body/default.png');
  });

  it('every face of then sits on the same neck, in the same place and size, through a breath', () => {
    const all = Object.keys(c.eras.past.expressions);
    expect(all.sort()).toEqual(['confident', 'gentle', 'laughing', 'playful', 'pout', 'surprised']);
    for (const breath of [0, 0.5, 1]) {
      const at = all.map((e) => standingLayout(c, 1920, breath, 'left', 1, lookOf(c, e, 'past')));
      for (const l of at) {
        expect(l).toEqual(at[0]);
        const { head, body } = lookOf(c, 'gentle', 'past'), s = l.head.w / head.width;
        expect(l.head.x + head.neck[0] * s).toBeCloseTo(l.body.x + body.neck[0] * l.body.w / body.width, 6);
        expect(l.head.y + head.neck[1] * s).toBeCloseTo(l.body.y + body.neck[1] * l.body.h / body.height, 6);
      }
    }
  });
});
