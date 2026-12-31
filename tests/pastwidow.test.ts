import { existsSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import present from '../assets/characters/protagonist/rig.json';
import past from '../assets/characters/protagonist_past/rig.json';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { LOOK_BONES } from '../src/animation/Bone';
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
const extra = (n: string) => (LOOK_BONES as readonly string[]).includes(n);
/** The joints both looks have. */
const pose = (a: { rig: AnimationController['rig'] }) => [...a.rig.bones.values()].filter((b) => !extra(b.name)).map((b) => [b.name, b.angle, b.offsetX, b.offsetY]);
const finite = (rig: AnimationController['rig'], what: string) => {
  for (const b of rig.bones.values()) for (const v of [b.worldX, b.worldY, b.worldRotation]) if (!Number.isFinite(v) || Math.abs(v) > 400) throw new Error(`${what}: ${b.name} ${v}`);
};

describe('past Widow: one more look of the same figure', () => {
  it('has the joints and the parts of the present one, and a picture for each', () => {
    expect(past.bones.filter((b) => !extra(b.name)).map((b) => [b.name, b.parent])).toEqual(present.bones.map((b) => [b.name, b.parent]));
    // her hair is loose: other pieces than the ponytail's (user request); everything else is the present one's
    const rest = (r: { parts: { name: string; bone: string; z: number }[] }) => r.parts.filter((p) => !/^(ponytail|hair_(back|side))_/.test(p.name)).map((p) => [p.name, p.bone, p.z]);
    expect(rest(past)).toEqual(rest(present));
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
    expect([a.keyInfo, a.facing, a.physics.ponytail.theta.slice(0, 3)]).toEqual([key, b.facing, swing]);
    a.update(1 / 60, go(25)); b.update(1 / 60, go(25));
    expect(a.keyInfo).toBe(b.keyInfo);
    a.setLook('present');
    for (let i = 26; i < 140; i++) { a.update(1 / 60, go(i)); b.update(1 / 60, go(i)); }
    pose(a).forEach(([n, r], i) => expect(Math.abs((r as number) - (pose(b)[i][1] as number)), n as string).toBeLessThan(0.02)); // today again, to the joint
    expect([...a.rig.bones.keys()]).toEqual([...b.rig.bones.keys()]);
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

describe('past Widow, loose hair', () => {
  const D = Math.PI / 180;
  /** Hair angles (degrees, + = away from the way she goes) over a movement; vx at tick i. */
  const film = (ticks: number, vx: (i: number) => number, fps = 60) => {
    const a = new AnimationController(), out: number[][] = [];
    a.setLook('past');
    let x = 0, f = 1;
    for (let i = 0; i < ticks * fps / 60; i++) {
      const v = vx(i * 60 / fps);
      if (v) f = Math.sign(v);
      x += v / fps;
      a.update(1 / fps, input({ move: v ? 'run' : 'idle', vx: v, facing: f, feetX: x }));
      out.push(a.physics.ponytail.theta.map((t) => t / D));
      finite(a.rig, `tick ${i}`);
    }
    return { a, out };
  };
  const most = (o: number[][], j: number) => Math.max(...o.map((t) => Math.abs(t[j])));

  it('hangs in five pieces on a chain, a lock on either side of the face; the first piece is part of the head', () => {
    const bone = Object.fromEntries(past.parts.map((p) => [p.name, p.bone])), up = Object.fromEntries(past.bones.map((b) => [b.name, b.parent]));
    expect(['root', 'upper', 'middle', 'lower', 'tip'].map((n) => bone[`hair_back_${n}`])).toEqual(['Head', 'PonytailRoot', 'PonytailMiddle', 'PonytailTip', 'HairTip']);
    expect([up.PonytailRoot, up.PonytailMiddle, up.PonytailTip, up.HairTip, up[bone.hair_side_near], up[bone.hair_side_far]]).toEqual(['Head', 'PonytailRoot', 'PonytailMiddle', 'PonytailTip', 'Head', 'Head']);
    const z = Object.fromEntries(past.parts.map((p) => [p.name, p.z]));
    for (const n of ['root', 'upper', 'middle', 'lower', 'tip']) for (const m of ['torso', 'jacket_far', 'upper_arm_far', 'thigh_far', 'pelvis']) expect(z[`hair_back_${n}`]).toBeLessThan(z[m]);
    for (const n of ['hair_side_near', 'hair_side_far']) for (const m of ['torso', 'bust', 'jacket_near']) expect(z[n]).toBeGreaterThan(z[m]);
  });

  it('sways a little at rest, more toward the ends, and never flutters', () => {
    const { out } = film(600, () => 0), still = out.slice(240);
    for (let j = 1; j < 4; j++) expect(most(still, j)).toBeGreaterThan(most(still, j - 1));
    expect(most(still, 0)).toBeLessThan(1);
    expect(most(still, 3)).toBeGreaterThan(1);
    expect(most(still, 3)).toBeLessThan(5);
    for (let i = 1; i < still.length; i++) expect(Math.abs(still[i][3] - still[i - 1][3])).toBeLessThan(0.5);
  });

  it('streams back in a run, swings on when she stops, and settles', () => {
    const { a, out } = film(260, (i) => (i < 90 ? 280 : 0)), run = out.slice(60, 90), stop = out.slice(90);
    const mean = (o: number[][]) => o.reduce((s, t) => s + t.reduce((p, q) => p + q, 0), 0) / o.length;
    expect(mean(run)).toBeGreaterThan(25);
    expect(Math.min(...stop.slice(0, 40).map((t) => t[3]))).toBeLessThan(-5);          // goes on forward
    const at = [0, 1, 2, 3].map((j) => stop.findIndex((t) => t[j] === Math.min(...stop.slice(0, 40).map((q) => q[j]))));
    for (let j = 1; j < 4; j++) expect(at[j]).toBeGreaterThanOrEqual(at[j - 1]);        // from the head to the ends
    for (const t of out.slice(-60)) expect(Math.max(...t.map(Math.abs))).toBeLessThan(5);
    a.physics.params.ponytail.joints.forEach((q, j) => { for (const t of out) { expect(t[j]).toBeLessThanOrEqual(q.maxAngle + (q.sway ?? 0) + 1e-6); expect(t[j]).toBeGreaterThanOrEqual(q.minAngle! - (q.sway ?? 0) - 1e-6); } });
  });

  it('is the same at any frame rate and mirrored to the left', () => {
    const go = (i: number) => (i < 60 ? 280 : 0), ends = [30, 60, 144].map((fps) => film(75, go, fps).out.at(-1)!);
    for (const e of ends) e.forEach((v, j) => expect(Math.abs(v - ends[1][j])).toBeLessThan(6));
    expect(film(50, () => -280).out.at(-1)).toEqual(film(50, () => 280).out.at(-1)!.map((v) => expect.closeTo(v, 6)));
  });

  it('goes over a turn without a jump', () => {
    const { out } = film(140, (i) => (i < 80 ? 280 : -280));
    for (let i = 1; i < out.length; i++) for (let j = 0; j < 4; j++) expect(Math.abs(out[i][j] - out[i - 1][j])).toBeLessThan(13); // the limits are 45 degrees apart
  });

  it('is not the present Widow\'s: her ponytail keeps its three joints and her springs', () => {
    const a = new AnimationController();
    expect(a.physics.params.ponytail.joints.map((j) => [j.bone, j.stiffness, j.damping, j.maxAngle, j.delay, j.sway])).toEqual([['PonytailRoot', 140, 16, 25, undefined, undefined], ['PonytailMiddle', 100, 12, 40, undefined, undefined], ['PonytailTip', 70, 9, 55, undefined, undefined]]);
    expect(a.physics.locks.theta).toEqual([]);
    expect([...a.rig.bones.keys()].some(extra)).toBe(false);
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

  it('has her hair in pieces, each with its place: down the back and the neck behind the body, locks before it', () => {
    const { parts, behind } = lookOf(c, 'gentle', 'past');
    expect(behind.map((p) => p.part)).toEqual(['hair_back', 'hair_back_far', 'neck']);
    for (const n of ['face', 'hair_front', 'hair_side_near', 'hair_side_far', 'hair_shoulder_far']) expect(parts.map((p) => p.part)).toContain(n);
    for (const e of Object.keys(c.eras.past.expressions)) {
      const l = lookOf(c, e, 'past');
      expect(l.behind).toEqual(behind);
      expect(l.parts.slice(0, 5)).toEqual(parts.slice(0, 5));       // the same hair under every face
    }
    for (const p of [...parts, ...behind]) expect(existsSync(`assets/portraits/widow_v3/${p.file}`), p.file).toBe(true);
    expect(lookOf(c, 'neutral', 'present').behind).toEqual([]);
    expect(c.eras.present.base).toBe('present/head_base.png');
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
