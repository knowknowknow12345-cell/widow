import { describe, expect, it } from 'vitest';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { CharacterRig } from '../src/animation/CharacterRig';
import { STAND_H, STAND_W } from '../src/player/PlayerState';
import { CharacterPhysics, defaultPhysics } from '../src/animation/SpringPhysics';

const input = (over: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
  moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
  anchor: null, threadSocket: 'handL', upper: null, grounded: true, ...over,
});

/** drive a straight-line motion: x(t), y(t) sampled at `fps` for `secs` */
function drive(fps: number, secs: number, path: (t: number) => { x: number; y: number }, over: Partial<AnimInput> = {}) {
  const a = new AnimationController();
  const n = Math.round(fps * secs);
  for (let i = 0; i <= n; i++) {
    const p = path(i / fps);
    a.update(1 / fps, input({ feetX: p.x, feetY: p.y, ...over }));
  }
  return a;
}

const tipRel = (a: AnimationController, x: number, y: number) => {
  const p = a.ponytailPoints(x, y);
  return { x: p[3].x - p[0].x, y: p[3].y - p[0].y };
};

describe('secondary physics (ponytail / bust / jacket)', () => {
  it('loads the spec parameters from physics.json', () => {
    const p = defaultPhysics();
    expect(p.ponytail.joints.map((j) => [j.stiffness, j.damping, j.maxAngle])).toEqual([[140, 16, 25], [100, 12, 40], [70, 9, 55]]);
    // enlarged bust, more jiggle (요청 "가슴 크기 더 크게 한 다음에 더 흔들리게"): was 120 / 11 / 1 / 2 / 4
    expect([p.bust.stiffness, p.bust.damping, p.bust.maxX, p.bust.maxY, p.bust.maxRotation]).toEqual([100, 4.5, 1.8, 3.5, 7]);
    expect([p.bust.strengthX, p.bust.strengthY, p.bust.landingRebound]).toEqual([16, 3, 0.75]);
  });

  it('is framerate independent (30 / 60 / 144 fps give the same settled offsets)', () => {
    const path = (t: number) => ({ x: Math.min(t, 0.4) * 300, y: 0 });
    const res = [30, 60, 144].map((fps) => drive(fps, 0.6, path).physics.ponytail.theta.slice());
    for (let j = 0; j < 3; j++) {
      expect(Math.abs(res[0][j] - res[1][j])).toBeLessThan(0.06);
      expect(Math.abs(res[2][j] - res[1][j])).toBeLessThan(0.06);
    }
  });

  it('dash: the ponytail streams backward; running left mirrors it exactly', () => {
    const right = drive(60, 0.25, (t) => ({ x: t * 450, y: 0 }));
    const left = drive(60, 0.25, (t) => ({ x: -t * 450, y: 0 }), { facing: -1 });
    // rig-space offsets are identical for mirrored motion
    right.physics.ponytail.theta.forEach((th, i) => expect(left.physics.ponytail.theta[i]).toBeCloseTo(th, 6));
    // moving forward pushes the hair backward (clockwise in rig space = toward -x)
    expect(right.physics.ponytail.theta[0]).toBeGreaterThan(0.01);
    const tr = tipRel(right, 450 * 0.25, 0), tl = tipRel(left, -450 * 0.25, 0);
    expect(tr.x).toBeCloseTo(-tl.x, 4);
  });

  it('jump rise lets the hair hang down, the fall lifts it up', () => {
    const still = drive(60, 0.5, () => ({ x: 0, y: 0 }), { grounded: false });
    const rise = drive(60, 0.3, (t) => ({ x: 0, y: -t * 500 }), { grounded: false });
    const fall = drive(60, 0.3, (t) => ({ x: 0, y: t * 500 }), { grounded: false });
    const s = tipRel(still, 0, 0).y, r = tipRel(rise, 0, -150).y, f = tipRel(fall, 0, 150).y;
    expect(r).toBeGreaterThan(s - 0.01);
    expect(f).toBeLessThan(s - 0.5);
  });

  it('angles stay inside the joint limits and the bust inside its box', () => {
    const p = defaultPhysics();
    const a = drive(60, 1, (t) => ({ x: Math.sin(t * 40) * 60, y: Math.cos(t * 33) * 60 }));
    a.physics.ponytail.theta.forEach((th, i) => expect(Math.abs(th)).toBeLessThanOrEqual(p.ponytail.joints[i].maxAngle * Math.PI / 180 + 1e-9));
    const b = a.physics.bust;
    expect(Math.abs(b.ox)).toBeLessThanOrEqual(p.bust.maxX + 1e-9);
    expect(Math.abs(b.oy)).toBeLessThanOrEqual(p.bust.maxY + 1e-9);
    expect(Math.abs(b.rot)).toBeLessThanOrEqual(p.bust.maxRotation * Math.PI / 180 + 1e-9);
  });

  it('bust reacts to a hard stop and settles back; can be disabled', () => {
    const a = drive(60, 0.3, (t) => ({ x: Math.min(t, 0.2) * 400, y: 0 }));
    expect(Math.abs(a.physics.bust.ox) + Math.abs(a.physics.bust.vx)).toBeGreaterThan(0);
    for (let i = 0; i < 120; i++) a.update(1 / 60, input({ feetX: 80 }));
    expect(Math.abs(a.physics.bust.ox)).toBeLessThan(0.05);
    const p = defaultPhysics(); p.bust.enabled = false;
    a.physics.setParams(p);
    a.update(1 / 60, input({ feetX: 80 }));
    expect(a.physics.bust.ox).toBe(0);
    expect(a.rig.bone('Bust').offsetX).toBe(0);
  });

  it('teleport resets the springs; NaN input never leaks into the rig', () => {
    const a = drive(60, 0.2, (t) => ({ x: t * 450, y: 0 }));
    expect(Math.abs(a.physics.ponytail.theta[0])).toBeGreaterThan(0);
    a.update(1 / 60, input({ feetX: 5000, feetY: 0 }));
    a.physics.ponytail.theta.forEach((th) => expect(th).toBe(0));
    a.update(1 / 60, input({ feetX: NaN, feetY: 0 }));
    a.update(1 / 60, input({ feetX: 5000, feetY: 0 }));
    for (const b of a.rig.bones.values()) {
      expect(Number.isFinite(b.angle)).toBe(true);
      expect(Number.isFinite(b.worldX) && Number.isFinite(b.worldY)).toBe(true);
    }
  });

  it('dt = 0 (hitstop / pause) freezes the simulation', () => {
    const a = drive(60, 0.2, (t) => ({ x: t * 450, y: 0 }));
    const before = a.physics.ponytail.theta.slice();
    for (let i = 0; i < 10; i++) a.update(0, input({ feetX: 90 }));
    expect(a.physics.ponytail.theta).toEqual(before);
  });

  it('jacket tails swing within their limits (no overlap with the legs)', () => {
    const p = defaultPhysics();
    const a = drive(60, 0.5, (t) => ({ x: Math.sin(t * 30) * 80, y: 0 }));
    a.physics.jacket.theta.forEach((th, i) => {
      const j = p.jacket.joints[i];
      expect(th).toBeGreaterThanOrEqual((j.minAngle ?? -j.maxAngle) * Math.PI / 180 - 1e-9);
      expect(th).toBeLessThanOrEqual(j.maxAngle * Math.PI / 180 + 1e-9);
    });
  });

  it('standalone physics object works on a bare rig', () => {
    const rig = new CharacterRig();
    const ph = new CharacterPhysics();
    for (let i = 0; i < 30; i++) ph.update(rig, 1 / 60, { feetX: i * 5, feetY: 0, facing: 1, hang: false, grounded: true });
    expect(Number.isFinite(rig.bone('PonytailTip').worldX)).toBe(true);
  });
});

describe('surface IK', () => {
  const base = (move: AnimInput['move']) => input({ move, grounded: false });
  it('wall cling plants one hand and both feet on the wall plane behind her (the far hand is free)', () => {
    const a = new AnimationController();
    for (let i = 0; i < 20; i++) a.update(1 / 60, base('wallCling'));
    const r = a.rig;
    // near limbs reach the plane; the far limbs of the wide 3/4 body reach as far as they
    // can (fully extended toward it)
    const limb = (u: 'UpperArmNear' | 'UpperArmFar' | 'ThighNear' | 'ThighFar', l: 'ForearmNear' | 'ForearmFar' | 'ShinNear' | 'ShinFar',
      e: 'HandNear' | 'HandFar' | 'FootNear' | 'FootFar', arm: boolean, planeX: number) => {
      const end = r.bone(e);
      const p = arm ? end.pointAt(end.length) : { x: end.worldX, y: end.worldY };
      const root = r.bone(u);
      const reach = Math.hypot(r.bone(l).localX, r.bone(l).localY) + Math.hypot(end.localX, end.localY) + (arm ? end.length : 0);
      const short = Math.max(0, Math.hypot(planeX - root.worldX, p.y - root.worldY) - reach);
      expect(Math.abs(p.x - planeX)).toBeLessThan(2 + short); // 96px body: 1.5px tolerance x 1.5
      return short;
    };
    expect(limb('UpperArmNear', 'ForearmNear', 'HandNear', true, -STAND_W / 2)).toBe(0);
    expect(limb('ThighNear', 'ShinNear', 'FootNear', false, -STAND_W / 2 + 1)).toBe(0);
    limb('ThighFar', 'ShinFar', 'FootFar', false, -STAND_W / 2 + 1);
  });
  it('ceiling cling: she hangs upright by one hand on the ceiling plane (CeilingHang reference)', () => {
    const a = new AnimationController();
    for (let i = 0; i < 20; i++) a.update(1 / 60, base('ceilingCling'));
    const r = a.rig;
    const hand = r.bone('HandFar').pointAt(r.bone('HandFar').length);
    expect(Math.abs(hand.y - -STAND_H)).toBeLessThan(2.5); // the hand on the ceiling (top of the collider)
    // upright: head above the hips, feet below; the head stays under the ceiling
    expect(r.bone('Head').worldY).toBeLessThan(r.bone('Pelvis').worldY);
    expect(r.bone('Head').pointAt(r.bone('Head').length).y).toBeGreaterThan(-STAND_H - 3);
    // the other hand is free (not on the ceiling)
    const other = r.bone('HandNear').pointAt(r.bone('HandNear').length);
    expect(other.y).toBeGreaterThan(-STAND_H + 15);
  });
});
