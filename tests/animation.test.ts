import { describe, expect, it } from 'vitest';
import { CharacterRig, RIG_DATA } from '../src/animation/CharacterRig';
import MANIFEST from '../assets/characters/protagonist/parts/manifest.json';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { CLIPS, samplePose } from '../src/animation/Clips';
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
    expect(top).toBeLessThan(-60);
    expect(top).toBeGreaterThan(-65);
    const ankle = rig.bone('FootNear').worldY;
    expect(ankle).toBeLessThan(0);
    expect(ankle).toBeGreaterThan(-8);
  });

  it('assembled sprite parts are exactly 64px tall; head measured from the reference', () => {
    const rig = new CharacterRig();
    const box = (names?: string[]) => {
      let y0 = Infinity, y1 = -Infinity;
      for (const p of rig.parts) {
        if (names && !names.includes(p.name)) continue;
        const sz = (MANIFEST.parts as Record<string, { w: number; h: number }>)[p.image];
        expect(sz, p.image).toBeTruthy();
        expect(sz.w).toBeGreaterThan(0);
        y0 = Math.min(y0, p.def.y); y1 = Math.max(y1, p.def.y + sz.h);
      }
      return { y0, y1, h: y1 - y0 };
    };
    const all = box();
    expect(all.y1).toBe(0); // feet on the origin
    expect(all.h).toBe(RIG_DATA.height);
    expect(RIG_DATA.height).toBe(64);
    // Head = top of the head to the chin, measured on the full-body reference by
    // scripts/build_from_reference.py. The reference is ~2.8 heads tall, not the 4 heads
    // of the written spec; the parts are not resized per part (spec), so the reference
    // proportion is kept and the conflict is logged in DEVELOPMENT_LOG.md.
    const head = box(['head_base']);
    expect(head.y0).toBe(RIG_DATA.headTop);
    expect(RIG_DATA.chinY - RIG_DATA.headTop + 1).toBe(RIG_DATA.headHeight);
    expect(RIG_DATA.height / RIG_DATA.headHeight).toBeGreaterThan(2.5);
    expect(RIG_DATA.height / RIG_DATA.headHeight).toBeLessThan(4.01);
    // every part image is cut from the one shared 64px grid (no per-part scale)
    expect(MANIFEST.game[0]).toBe(64);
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
  it('chooses the dedicated clips for the new movement states', () => {
    const a = new AnimationController();
    const pick = (o: Partial<AnimInput>) => a.chooseClip(input(o)).clip;
    expect(pick({ move: 'skid', vx: 280, skidFrames: 4 })).toBe('skid');
    expect(pick({ move: 'jump', vy: -800, moveFrames: 1 })).toBe('jumpStart');
    expect(pick({ move: 'jump', vy: -600, moveFrames: 10, dashJump: true })).toBe('dashJump');
    expect(pick({ move: 'jump', vy: -800, moveFrames: 2, wallKickFrames: 2 })).toBe('wallKick');
    expect(pick({ move: 'wireFire' })).toBe('wireFire');
    expect(pick({ move: 'wire' })).toBe('wire');
    expect(pick({ move: 'wireSpin' })).toBe('wireSpin');
    expect(pick({ move: 'airDash' })).toBe('airDash');
    expect(pick({ move: 'idle', wireArriveFrames: 5 })).toBe('wireArrive');
    for (const m of ['idle', 'run', 'jump', 'fall', 'dash', 'airDash', 'wallCling', 'wallClimb', 'ceilingCling', 'ceilingMove', 'corner', 'crouch', 'sneak', 'wireFire', 'wire', 'wireSpin', 'hurt', 'dead'] as const) {
      expect(CLIPS[pick({ move: m })], m).toBeDefined();
    }
  });

  it('removed systems have no clips (no swing / guard / parry)', () => {
    for (const k of ['swing', 'guard', 'parry', 'wireDash', 'threadJump']) expect(CLIPS[k], k).toBeUndefined();
  });

  it('upper overlay changes arms but not legs (layered animation)', () => {
    const a = new AnimationController(), b = new AnimationController();
    for (let i = 0; i < 10; i++) {
      a.update(1 / 60, input({ move: 'run', vx: 150 }));
      b.update(1 / 60, input({ move: 'run', vx: 150, upper: { clip: 'slash2', t: 0.4 } }));
    }
    expect(b.rig.bone('UpperArmFar').angle).not.toBeCloseTo(a.rig.bone('UpperArmFar').angle, 2);
    expect(b.rig.bone('ThighNear').angle).toBeCloseTo(a.rig.bone('ThighNear').angle, 5);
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
