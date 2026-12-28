import { describe, expect, it } from 'vitest';
import { CharacterRig, RIG_DATA } from '../src/animation/CharacterRig';
import MANIFEST from '../assets/characters/protagonist/parts/manifest.json';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { attackClipTime, CLIPS, sampleExtras, samplePose } from '../src/animation/Clips';
import { BONE_NAMES } from '../src/animation/Bone';
import { InputState } from '../src/core/Actions';
import { makeWorld } from './helpers';

const input = (over: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
  moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
  anchor: null, threadSocket: 'handL', upper: null, ...over,
});

describe('character rig', () => {
  it('has the full bone hierarchy from the spec', () => {
    const rig = new CharacterRig();
    for (const n of BONE_NAMES) expect(rig.bones.has(n)).toBe(true);
    expect(rig.bone('HandNear').parent!.name).toBe('ForearmNear');
    expect(rig.bone('PonytailTip').parent!.name).toBe('PonytailMiddle');
    expect(rig.bone('PonytailRoot').parent!.name).toBe('Head');
    expect(rig.bone('ThighFar').parent!.name).toBe('Pelvis');
    expect(rig.bone('UpperArmNear').parent!.name).toBe('ShoulderNear');
    expect(rig.bone('ShoulderFar').parent!.name).toBe('Spine');
    expect(rig.bone('Head').parent!.name).toBe('Neck');
    expect(rig.bone('Neck').parent!.name).toBe('Spine');
    expect(rig.bone('JacketTailNear').parent!.name).toBe('JacketNear');
    for (const n of ['Eyes', 'Eyebrows', 'Mouth', 'FrontHair'] as const) expect(rig.bone(n).parent!.name).toBe('Head');
  });

  it('rest pose is ~4 heads tall, standing on the origin', () => {
    const rig = new CharacterRig();
    const top = rig.bone('Head').pointAt(rig.bone('Head').length).y;
    expect(top).toBeLessThanOrEqual(-RIG_DATA.height + 2);
    expect(top).toBeGreaterThanOrEqual(-RIG_DATA.height - 2);
    const ankle = rig.bone('FootNear').worldY;
    expect(ankle).toBeLessThan(0);
    expect(ankle).toBeGreaterThan(-16);
  });

  it('assembled sprite parts: 96px standing (ponytail excluded), 4 heads, one pixel density', () => {
    const rig = new CharacterRig();
    const box = (names?: string[]) => {
      let y0 = Infinity, y1 = -Infinity;
      for (const p of rig.parts) {
        if (names && !names.includes(p.name)) continue;
        const sz = (MANIFEST.parts as Record<string, { w: number; h: number }>)[p.image];
        expect(sz, p.image).toBeTruthy();
        y0 = Math.min(y0, p.def.y); y1 = Math.max(y1, p.def.y + sz.h);
      }
      return { y0, y1, h: y1 - y0 };
    };
    // standing height = head top -> soles (the ponytail and the hair volume above the skull excluded)
    const all = box();
    expect(all.y1).toBe(0); // feet on the origin
    expect(all.y1 - box(['head_base']).y0).toBe(RIG_DATA.height);
    expect(box(['hair_front']).y0).toBeGreaterThanOrEqual(RIG_DATA.headTop - 2);
    expect(RIG_DATA.height).toBe(96);
    // head = top of the head (no ponytail) to the chin
    expect(box(['head_base']).y0).toBe(RIG_DATA.headTop);
    expect(RIG_DATA.headTop).toBe(-RIG_DATA.height);
    expect(RIG_DATA.chinY - RIG_DATA.headTop + 1).toBe(RIG_DATA.headHeight);
    expect(RIG_DATA.height / RIG_DATA.headHeight).toBeCloseTo(4, 1);
    // every part image comes from the one sheet scale
    expect(MANIFEST.sheetCell).toBeGreaterThan(0);
  });

  it('parts stay attached to their bones in the rest pose (no gaps)', () => {
    const rig = new CharacterRig();
    for (const p of rig.parts) {
      const t = p.transform();
      expect(t.e).toBeCloseTo(p.def.x, 6);
      expect(t.f).toBeCloseTo(p.def.y, 6);
    }
    // rotating a joint moves the child part's top-left around the joint, not away from it
    const pivot = { x: rig.bone('ForearmNear').worldX, y: rig.bone('ForearmNear').worldY };
    const p = rig.part('forearm_near')!;
    const d0 = Math.hypot(p.def.x - pivot.x, p.def.y - pivot.y);
    rig.bone('ForearmNear').angle = 1;
    rig.update();
    const t = p.transform();
    expect(Math.hypot(t.e - rig.bone('ForearmNear').worldX, t.f - rig.bone('ForearmNear').worldY)).toBeCloseTo(d0, 6);
  });

  it('parent rotation propagates to children', () => {
    const rig = new CharacterRig();
    const before = rig.bone('HandNear').worldX;
    rig.bone('Spine').angle = 0.6;
    rig.update();
    expect(rig.bone('HandNear').worldX).not.toBeCloseTo(before, 1);
    expect(rig.bone('Head').worldRotation).toBeCloseTo(rig.bone('Spine').worldRotation, 5);
    rig.bodyRotation = Math.PI / 2;
    rig.update();
    // pelvis stays in place when the whole body rotates around it
    expect(rig.bone('Pelvis').worldY).toBeCloseTo(-CharacterRig.PELVIS_HEIGHT, 5);
  });

  it('two-bone IK puts the hand on a reachable target', () => {
    const rig = new CharacterRig();
    // a point inside the arm's reach, forward and up from the shoulder
    const sh = rig.bone('UpperArmNear');
    const reach = rig.bone('UpperArmNear').length + rig.bone('ForearmNear').length + rig.bone('HandNear').length;
    const target = { x: sh.worldX + reach * 0.55, y: sh.worldY - reach * 0.4 };
    rig.solveTwoBoneIK('UpperArmNear', 'ForearmNear', target);
    const hand = rig.bone('HandNear').pointAt(rig.bone('HandNear').length);
    expect(Math.hypot(hand.x - target.x, hand.y - target.y)).toBeLessThan(0.5);
  });

  it('every clip samples finite angles', () => {
    for (const c of Object.values(CLIPS)) {
      for (const u of [0, 0.3, 0.77, 1]) {
        for (const v of Object.values(samplePose(c, u))) expect(Number.isFinite(v)).toBe(true);
      }
    }
  });
});

describe('animation controller', () => {
  it('cutscene walks use the slow-walk clip; normal running is unchanged (박사에게 걸어가는 모션)', () => {
    const a = new AnimationController();
    const choose = (o: Partial<AnimInput>) => a.chooseClip(input(o));
    expect(choose({ move: 'run', vx: 280 }).clip).toBe('run');
    expect(choose({ move: 'run', vx: 280, walk: false }).clip).toBe('run');
    const slow = choose({ move: 'run', vx: 78, walk: true });
    expect(slow.clip).toBe('walkSlow');
    expect(slow.rate).toBeCloseTo(1, 5);
    expect(choose({ move: 'run', vx: 168, walk: true }).rate).toBeLessThanOrEqual(2.2);
    for (const n of ['walkSlow', 'grabCollar', 'grabSnap']) expect(CLIPS[n], n).toBeDefined();
    expect(CLIPS.walkSlow.loop).toBe(true);
  });

  it('slow walk: both steps mirror in absolute leg angles (rest legs are apart; equal deltas limped)', () => {
    const rest = Object.fromEntries(RIG_DATA.bones.map((b) => [b.name, b.angle])) as Record<string, number>;
    const c = CLIPS.walkSlow;
    const d = (t: number, bone: string) => (samplePose(c, t) as Record<string, number>)[bone] ?? 0;
    const thigh = (t: number, side: string) => rest[`Thigh${side}`] + d(t, `Thigh${side}`); // absolute
    const knee = (t: number, side: string) => rest[`Shin${side}`] - rest[`Thigh${side}`] + d(t, `Shin${side}`); // bend
    for (const [a, b] of [[0, 0.5], [0.25, 0.75]]) {
      // the near leg at t=a does exactly what the far leg does at t=b, and the other way round
      expect(Math.abs(thigh(a, 'Near') - thigh(b, 'Far'))).toBeLessThanOrEqual(1);
      expect(Math.abs(thigh(a, 'Far') - thigh(b, 'Near'))).toBeLessThanOrEqual(1);
      expect(Math.abs(knee(a, 'Near') - knee(b, 'Far'))).toBeLessThanOrEqual(1);
      expect(Math.abs(knee(a, 'Far') - knee(b, 'Near'))).toBeLessThanOrEqual(1);
    }
    // heel strike: the front thigh well forward of vertical, the back one well behind it
    expect(thigh(0, 'Near')).toBeLessThan(80);
    expect(thigh(0, 'Far')).toBeGreaterThan(100);
  });

  it('chooses the dedicated clips for the new movement states', () => {
    const a = new AnimationController();
    const pick = (o: Partial<AnimInput>) => a.chooseClip(input(o)).clip;
    expect(pick({ move: 'skid', vx: 280, skidFrames: 4 })).toBe('skid');
    expect(pick({ move: 'jump', vy: -800, moveFrames: 1 })).toBe('jumpStart');
    // dash jump: the same rise / apex / fall clips as a normal jump (대시 입력 개선 4)
    expect(pick({ move: 'jump', vy: -600, moveFrames: 10, dashJump: true })).toBe('jump');
    expect(pick({ move: 'jump', vy: -50, moveFrames: 10, dashJump: true })).toBe('apex');
    expect(pick({ move: 'fall', vy: 600, moveFrames: 10, dashJump: true })).toBe('fall');
    // ground and air dash share one motion ("지상/공중 대시 모션 동일")
    expect(pick({ move: 'dash', vx: 620 })).toBe('dash');
    expect(pick({ move: 'airDash', vx: 650 })).toBe('dash');
    expect(pick({ move: 'jump', vy: -800, moveFrames: 2, wallKickFrames: 2 })).toBe('wallKick');
    expect(pick({ move: 'wireFire' })).toBe('wireFire');
    expect(pick({ move: 'wire' })).toBe('wire');
    expect(pick({ move: 'wireSpin' })).toBe('wireSpin');
    expect(pick({ move: 'airDash' })).toBe('dash');
    // wire fired forward vs upward
    expect(pick({ move: 'wireFire', wireDir: { x: 1, y: 0 } })).toBe('wireFire');
    expect(pick({ move: 'wireFire', wireDir: { x: 0, y: -1 } })).toBe('wireFireUp');
    expect(pick({ move: 'wireFire', wireDir: { x: 0.7, y: -0.7 } })).toBe('wireFireUp');
    expect(pick({ move: 'idle', wireArriveFrames: 5 })).toBe('wireArrive');
    for (const m of ['idle', 'run', 'jump', 'fall', 'dash', 'airDash', 'wallCling', 'wallClimb', 'ceilingCling', 'ceilingMove', 'ceilingDash', 'corner', 'crouch', 'sneak', 'wireFire', 'wire', 'wireSpin', 'hurt', 'dead'] as const) {
      expect(CLIPS[pick({ move: m })], m).toBeDefined();
    }
  });

  it('removed systems have no clips (no swing / guard / parry)', () => {
    for (const k of ['swing', 'guard', 'parry', 'wireDash', 'threadJump']) expect(CLIPS[k], k).toBeUndefined();
  });

  it('upper-body overlays (weapon switch) change arms but not legs (layered animation)', () => {
    const a = new AnimationController(), b = new AnimationController();
    for (let i = 0; i < 10; i++) {
      a.update(1 / 60, input({ move: 'run', vx: 150 }));
      b.update(1 / 60, input({ move: 'run', vx: 150, upper: { clip: 'weaponSwitch', t: 0.4 } }));
    }
    expect(b.rig.bone('UpperArmNear').angle).not.toBeCloseTo(a.rig.bone('UpperArmNear').angle, 2);
    expect(b.rig.bone('ThighNear').angle).toBeCloseTo(a.rig.bone('ThighNear').angle, 5);
  });

  it('attack clips move the whole body (legs, torso, root) on the ground, only the upper body on a wall', () => {
    const run = (o: Partial<AnimInput>) => { const a = new AnimationController(); for (let i = 0; i < 10; i++) a.update(1 / 60, input(o)); return a; };
    const plain = run({ move: 'idle' });
    const atk = run({ move: 'idle', upper: { clip: 'slash1', t: 0.3, startupT: 0.17 } });
    expect(atk.rig.bone('ThighNear').angle).not.toBeCloseTo(plain.rig.bone('ThighNear').angle, 2);
    expect(atk.rig.bone('Spine').angle).not.toBeCloseTo(plain.rig.bone('Spine').angle, 2);
    const wall = run({ move: 'wallCling' });
    const wallAtk = run({ move: 'wallCling', upper: { clip: 'slash1', t: 0.3, startupT: 0.17 } });
    expect(wallAtk.rig.bone('ThighNear').angle).toBeCloseTo(wall.rig.bone('ThighNear').angle, 5);
  });

  it('every attack clip is a whole-body clip with a hit pose; ground and air poses differ per weapon', () => {
    const pairs: [string, string][] = [['slash1', 'airSlash'], ['bind', 'bindAir']];
    for (const [g, a] of pairs) {
      for (const n of [g, a]) {
        expect(CLIPS[n].full, n).toBe(true);
        expect(CLIPS[n].impact, n).toBeGreaterThan(0);
      }
      const pg = samplePose(CLIPS[g], CLIPS[g].impact!), pa = samplePose(CLIPS[a], CLIPS[a].impact!);
      const diff = (['ThighNear', 'ShinNear', 'ThighFar', 'ShinFar'] as const).reduce((s, k) => s + Math.abs((pg[k] ?? 0) - (pa[k] ?? 0)), 0);
      expect(diff, `${g} vs ${a}`).toBeGreaterThan(40);
    }
    // weapons differ from each other at the hit
    const hit = (n: string) => samplePose(CLIPS[n], CLIPS[n].impact!);
    const names = ['slash1', 'needle', 'bind'];
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
      const a = hit(names[i]), b = hit(names[j]);
      const d = (['Spine', 'UpperArmFar', 'ForearmFar', 'UpperArmNear', 'ForearmNear', 'ThighNear', 'rootY'] as const)
        .reduce((s, k) => s + Math.abs(((a[k] as number) ?? 0) - ((b[k] as number) ?? 0)), 0);
      expect(d, `${names[i]} vs ${names[j]}`).toBeGreaterThan(20);
    }
    // charge attacks are bigger than the basic ones: lower stance or a body turn
    for (const [basic, charge] of [['slash1', 'chargeSlash'], ['needle', 'needleBurst']]) {
      const c = CLIPS[charge];
      const big = c.keys.some((k) => Math.abs(k.pose.rootY ?? 0) >= 12 || Math.abs(k.pose.body ?? 0) >= 10);
      expect(big, charge).toBe(true);
      expect(charge).not.toBe(basic);
    }
  });

  it('ground attacks keep both feet on the floor (no hop, no lifted foot)', () => {
    const ground = ['slash1', 'slash2', 'slash3', 'chargeSlash', 'bind', 'dashAtkSword', 'dashAtkNeedle', 'dashAtkBind'];
    const rest = new AnimationController();
    rest.update(1 / 60, input({ move: 'idle' }));
    rest.rig.resetPose(); rest.rig.update();
    const ankle = { n: rest.rig.bone('FootNear').worldY, f: rest.rig.bone('FootFar').worldY };
    for (const n of ground) for (const t of [0, 0.15, 0.3, 0.5, 0.75, 1]) {
      const a = new AnimationController();
      for (let i = 0; i < 6; i++) a.update(1 / 60, input({ move: 'idle', grounded: true, upper: { clip: n, t, startupT: CLIPS[n].impact } }));
      expect(Math.abs(a.rig.bone('FootNear').worldY - ankle.n), `${n}@${t} near`).toBeLessThan(1.5);
      expect(Math.abs(a.rig.bone('FootFar').worldY - ankle.f), `${n}@${t} far`).toBeLessThan(1.5);
    }
  });

  it('sword combo: 1 horizontal, 2 rising, 3 overhead-down; front (far) foot ahead of the back foot', () => {
    // blade direction = forearm direction (0 down, -90 forward, -180 up) + weapon angle, from the keys
    const blade = (n: string, t: number) => {
      const p = samplePose(CLIPS[n], t), ex = sampleExtras(CLIPS[n], t);
      return (p.Spine ?? 0) + (p.UpperArmFar ?? 0) + (p.ForearmFar ?? 0) + (ex?.weapon?.angle ?? 0);
    };
    const i1 = CLIPS.slash1.impact!, i2 = CLIPS.slash2.impact!, i3 = CLIPS.slash3.impact!;
    expect(Math.abs(blade('slash1', i1) + 90)).toBeLessThan(15); // level, forward
    expect(Math.abs(blade('slash1', 1) + 90)).toBeLessThan(25); // follows through level
    expect(blade('slash2', 0)).toBeGreaterThan(-60); // starts low
    expect(blade('slash2', 1)).toBeLessThan(-150); // ends up high
    expect(blade('slash3', 0)).toBeLessThan(-160); // starts overhead
    expect(blade('slash3', 1)).toBeGreaterThan(-60); // ends low
    for (const n of ['slash1', 'slash2', 'slash3']) for (const t of [CLIPS[n].impact!, 0.6, 1]) {
      const a = new AnimationController();
      for (let i = 0; i < 6; i++) a.update(1 / 60, input({ move: 'idle', grounded: true, upper: { clip: n, t, startupT: CLIPS[n].impact, twoHand: true } }));
      const gap = a.rig.bone('FootFar').worldX - a.rig.bone('FootNear').worldX;
      expect(gap, `${n}@${t}`).toBeGreaterThan(n === 'slash3' ? 40 : 28);
    }
  });

  it('dash attack: a big downward cut, feet planted, front knee bending while the back one straightens, body sinking', () => {
    const c = CLIPS.dashAtkSword, startupT = 2 / 26;
    const at = (f: number) => {
      const a = new AnimationController();
      for (let i = 0; i < 6; i++) a.update(1 / 60, input({ move: 'idle', grounded: true, upper: { clip: 'dashAtkSword', t: f / 26, startupT, twoHand: true } }));
      const deg = (n: 'ShinFar' | 'ShinNear') => (a.rig.bone(n).angle * 180) / Math.PI;
      const u = attackClipTime(c, f / 26, startupT);
      const blade = ((a.weaponRot! * 180) / Math.PI) + (sampleExtras(c, u)?.weapon?.angle ?? 0); // 0 forward, + down, - up
      const hf = a.rig.bone('HandFar'), tip = hf.pointAt(hf.length).y + Math.sin((blade * Math.PI) / 180) * 77;
      return { front: deg('ShinFar'), back: deg('ShinNear'), head: a.rig.bone('Head').worldY, blade, tip, gap: a.rig.bone('FootFar').worldX - a.rig.bone('FootNear').worldX };
    };
    const wind = at(1), hit = at(2), low = at(7);
    expect(wind.blade).toBeLessThan(-70); // overhead
    expect(low.blade).toBeGreaterThan(15); // down in front, five ticks after the hit starts
    expect(low.blade).toBeLessThan(60);
    for (let f = 1; f < 7; f++) expect(at(f + 1).blade, `frame ${f + 1}`).toBeGreaterThan(at(f).blade); // one way: down
    for (let f = 2; f < 26; f++) expect(at(f).tip, `tip at frame ${f}`).toBeLessThan(2); // never through the floor
    expect(low.front).toBeGreaterThan(hit.front + 10);
    expect(low.back).toBeLessThan(hit.back - 20);
    expect(low.head).toBeGreaterThan(wind.head + 10);
    expect(low.gap).toBeGreaterThan(50);
  });

  it('walking slash: upper body only, the legs keep the run cycle', () => {
    expect(CLIPS.slashWalk.full).toBeFalsy();
    expect(CLIPS.slashWalk.impact).toBeGreaterThan(0);
    const legs = ['ThighNear', 'ShinNear', 'ThighFar', 'ShinFar', 'FootNear', 'FootFar'] as const;
    const pose = (o: Partial<AnimInput>) => { const a = new AnimationController(); for (let i = 0; i < 12; i++) a.update(1 / 60, input(o)); return a.rig; };
    const plain = pose({ move: 'run', vx: 280 }), cut = pose({ move: 'run', vx: 280, upper: { clip: 'slashWalk', t: 0.3, startupT: 0.3, twoHand: true } });
    for (const b of legs) expect(cut.bone(b).angle, b).toBeCloseTo(plain.bone(b).angle, 5);
    expect(cut.bone('UpperArmFar').angle).not.toBeCloseTo(plain.bone('UpperArmFar').angle, 1);
  });

  it('sword attacks are two-handed: the near hand grips next to the front hand', () => {
    for (const n of ['slash1', 'slash2', 'slash3', 'chargeSlash', 'airSlash', 'dashAtkSword', 'chargeSlashAir']) {
      const a = new AnimationController();
      const grounded = !n.includes('air') && !n.includes('Air');
      for (let i = 0; i < 6; i++) a.update(1 / 60, input({ move: grounded ? 'idle' : 'fall', grounded, upper: { clip: n, t: CLIPS[n].impact!, startupT: CLIPS[n].impact, twoHand: true } }));
      const hn = a.rig.bone('HandNear'), hf = a.rig.bone('HandFar');
      const pn = hn.pointAt(hn.length * 0.5), pf = hf.pointAt(hf.length * 0.5);
      expect(Math.hypot(pn.x - pf.x, pn.y - pf.y), n).toBeLessThan(10);
    }
  });

  it('needle (basic / air): only the arms move; the charged needle moves the upper body', () => {
    const torso = ['Spine', 'Head'] as const;
    for (const n of ['needle', 'needleAir']) for (const k of CLIPS[n].keys) for (const b of torso) expect(k.pose[b], `${n} ${b}`).toBeUndefined();
    expect(CLIPS.needleBurst.keys.some((k) => Math.abs(k.pose.Spine ?? 0) > 5)).toBe(true);
    const plain = new AnimationController(), shot = new AnimationController();
    for (let i = 0; i < 10; i++) {
      plain.update(1 / 60, input({ move: 'idle' }));
      shot.update(1 / 60, input({ move: 'idle', upper: { clip: 'needle', t: 0.3, startupT: 0.2 } }));
    }
    for (const b of torso) expect(shot.rig.bone(b).angle, b).toBeCloseTo(plain.rig.bone(b).angle, 5);
  });

  it('needle shots are upper-body only: the legs follow the movement (run while moving, idle stance standing)', () => {
    for (const n of ['needle', 'needleAir', 'needleBurst']) {
      expect(CLIPS[n].full, n).toBeFalsy();
      expect(CLIPS[n].impact, n).toBeGreaterThan(0);
    }
    expect(CLIPS.charge).toBeUndefined(); // no charge-hold pose
    const legs = ['ThighNear', 'ShinNear', 'ThighFar', 'ShinFar'] as const;
    const pose = (o: Partial<AnimInput>) => { const a = new AnimationController(); for (let i = 0; i < 12; i++) a.update(1 / 60, input(o)); return a.rig; };
    for (const move of ['idle', 'run'] as const) {
      const vx = move === 'run' ? 170 : 0;
      const plain = pose({ move, vx }), shot = pose({ move, vx, upper: { clip: 'needle', t: 0.3, startupT: 0.2 } });
      for (const b of legs) expect(shot.bone(b).angle, `${move} ${b}`).toBeCloseTo(plain.bone(b).angle, 5);
      // only the left (near) arm shoots; the right (far) arm stays with the movement pose
      expect(shot.bone('UpperArmNear').angle).not.toBeCloseTo(plain.bone('UpperArmNear').angle, 2);
      for (const b of ['UpperArmFar', 'ForearmFar', 'HandFar'] as const) expect(shot.bone(b).angle, `${move} ${b}`).toBeCloseTo(plain.bone(b).angle, 5);
    }
  });

  it('jump rise and fall are clearly different poses (knees folded vs arms spread)', () => {
    const pose = (o: Partial<AnimInput>) => { const a = new AnimationController(); for (let i = 0; i < 20; i++) a.update(1 / 60, input(o)); return a.rig; };
    const up = pose({ move: 'jump', vy: -500, grounded: false }), down = pose({ move: 'fall', vy: 500, grounded: false });
    const D = 180 / Math.PI;
    // rise: knee folded
    expect(up.bone('ShinNear').angle * D).toBeGreaterThan(90);
    expect(down.bone('ShinNear').angle * D).toBeLessThan(50);
    // fall: arms spread (front arm forward/up, back arm behind)
    expect(down.bone('UpperArmNear').angle * D).toBeLessThan(-90);
    expect(down.bone('UpperArmFar').angle * D).toBeGreaterThan(60);
  });

  it('dash pose: leaning forward, low, hair and coat thrown back; no foot under the floor', () => {
    const a = new AnimationController();
    for (let i = 0; i < 20; i++) a.update(1 / 60, input({ move: 'dash', vx: 620, grounded: true }));
    const D = 180 / Math.PI;
    expect(a.rig.bone('Spine').angle * D).toBeGreaterThan(25);
    expect(a.rig.bone('PonytailRoot').angle * D).toBeGreaterThan(25);
    expect(a.rig.bone('JacketTailNear').angle * D).toBeGreaterThan(15);
    const rest = new AnimationController();
    rest.update(1 / 60, input());
    expect(a.lowestFoot()).toBeLessThanOrEqual(rest.lowestFoot() + 0.01);
    // deep attack stances on the ground keep the feet on the floor too
    for (const n of ['chargeSlash', 'dashAtkSword', 'slash3']) {
      const b = new AnimationController();
      for (let i = 0; i < 10; i++) b.update(1 / 60, input({ move: 'idle', grounded: true, upper: { clip: n, t: 0.2, startupT: 0.1 } }));
      expect(b.lowestFoot(), n).toBeLessThanOrEqual(rest.lowestFoot() + 0.01);
    }
  });

  it('wire pose: the thread arm points toward the anchor', () => {
    const a = new AnimationController();
    const anchor = { x: 60, y: -180 };
    for (let i = 0; i < 30; i++) a.update(1 / 60, input({ move: 'wire', anchor }));
    const hand = a.socketWorld('handL', 0, 0, 1);
    const shoulder = a.socketWorld('shoulder', 0, 0, 1);
    const toAnchor = Math.atan2(anchor.y - shoulder.y, anchor.x - shoulder.x);
    const toHand = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x);
    expect(Math.abs(toAnchor - toHand)).toBeLessThan(0.35);
  });

  it('ponytail lags behind when the body accelerates (secondary motion)', () => {
    const a = new AnimationController();
    for (let i = 0; i < 60; i++) a.update(1 / 60, input());
    let pts = a.ponytailPoints(0, 0);
    const restTip = pts[3].x - pts[0].x;
    // body suddenly moves right 4px per frame
    let x = 0;
    for (let i = 0; i < 6; i++) { x = (i + 1) * 4; a.update(1 / 60, input({ feetX: x })); }
    pts = a.ponytailPoints(x, 0);
    const movingTip = pts[3].x - pts[0].x;
    expect(movingTip).toBeLessThan(restTip - 1);
    for (const p of pts) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
  });

  it('visual poses never touch the physics collider', () => {
    const w = makeWorld();
    const anim = new AnimationController();
    const box0 = { ...w.player.box };
    for (const move of ['idle', 'dead', 'wire', 'crouch', 'wireSpin', 'airDash', 'hurt'] as const) {
      anim.update(1 / 60, input({ move, upper: { clip: 'airSlash', t: 0.5 }, anchor: { x: 50, y: -100 } }));
    }
    expect(w.player.box).toEqual(box0);
    w.update(InputState.EMPTY);
    expect(w.player.box.h).toBe(box0.h);
  });
});

describe('visual inertia vs. physics', () => {
  it('after an instant stop the ponytail keeps swinging while the collider stays put', () => {
    const w = makeWorld();
    const anim = new AnimationController();
    const feed = () => anim.update(1 / 60, input({ move: w.player.move, feetX: w.player.cx, feetY: w.player.feetY, vx: w.player.vel.x }));
    for (let i = 0; i < 30; i++) { w.update(InputState.of({ held: ['right'] })); feed(); }
    w.update(InputState.EMPTY); feed();
    const box = { ...w.player.box };
    const tips: number[] = [];
    for (let i = 0; i < 12; i++) {
      w.update(InputState.EMPTY); feed();
      const pts = anim.ponytailPoints(w.player.cx, w.player.feetY);
      tips.push(pts[3].x - pts[0].x);
    }
    expect(w.player.box).toEqual(box);           // physics stopped dead
    expect(Math.max(...tips) - Math.min(...tips)).toBeGreaterThan(0.5); // hair still settles
  });
});

describe('rendering order (no part drawn twice)', () => {
  it('every visible part is drawn exactly once in every clip, also with draw-order overrides', () => {
    const a = new AnimationController();
    for (const name of Object.keys(CLIPS)) {
      a.preview.clip = name; a.preview.playing = false; a.preview.time = 0.5;
      a.update(1 / 60, input());
      // only parts a key hides on purpose (hands in the pockets) are left out
      const hidden = new Set(sampleExtras(CLIPS[name], 0.5)?.hide ?? []);
      for (const h of hidden) expect(['hand_near', 'hand_far'], `${name} hides ${h}`).toContain(h);
      const n = a.rig.parts.filter((p) => p.visible && !hidden.has(p.name)).length;
      const drawn = a.rig.partsInDrawOrder();
      expect(drawn.length, name).toBe(n);
      expect(new Set(drawn.map((p) => p.name)).size, name).toBe(n);
    }
  });
});
