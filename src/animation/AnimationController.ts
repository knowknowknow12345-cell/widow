import { CharacterRig } from './CharacterRig';
import { CLIPS, LOWER_BONES, UPPER_BONES, samplePose, type Pose } from './Clips';
import { SecondaryChain } from './SecondaryMotion';
import type { BoneName } from './Bone';
import type { MoveState } from '../player/PlayerState';
import type { SocketName } from '../thread/ThreadTypes';

const D = Math.PI / 180;

/** Everything the animation layer needs; produced from game state, never written back. */
export interface AnimInput {
  move: MoveState;
  facing: number;
  feetX: number;
  feetY: number;
  vx: number;
  vy: number;
  runSpeed: number;
  landFrames: number;
  crouching: boolean;
  /** world-space thread anchor when attached */
  anchor: { x: number; y: number } | null;
  threadSocket: SocketName;
  /** upper-body overlay from the combat layer */
  upper: { clip: string; t: number; ik?: { x: number; y: number } } | null;
}

/**
 * Selects/blends clips from the movement state (lower + upper layers), adds the
 * combat overlay on the upper body, procedural IK and secondary motion.
 * Pure TS (no DOM); the physics collider is never touched.
 */
export class AnimationController {
  readonly rig = new CharacterRig();
  readonly ponytail = new SecondaryChain([7, 7, 6], { gravity: 420, damping: 0.86, stiffness: 0.08, maxBend: 0.9 });
  readonly jacket = new SecondaryChain([5, 4], { gravity: 300, damping: 0.8, stiffness: 0.25, maxBend: 0.6 });
  baseClip = 'idle';
  private baseTime = 0;
  private blendFrom: Pose | null = null;
  private blendT = 1;
  private lastPose: Pose = {};
  private upperWeight = 0;
  private lastUpper: Pose = {};
  private bodyRot = 0;

  private chooseClip(s: AnimInput): { clip: string; rate: number } {
    const moving = Math.abs(s.vx) > 8;
    switch (s.move) {
      case 'idle': return { clip: s.landFrames > 0 ? 'land' : 'idle', rate: 1 };
      case 'run': return { clip: s.landFrames > 4 ? 'land' : 'run', rate: Math.max(0.5, Math.abs(s.vx) / Math.max(1, s.runSpeed)) };
      case 'jump': return { clip: 'jump', rate: 1 };
      case 'fall': return { clip: 'fall', rate: 1 };
      case 'threadJump': return { clip: 'threadJump', rate: 1 };
      case 'dash': return { clip: 'dash', rate: 1 };
      case 'airDash': return { clip: 'airDash', rate: 1 };
      case 'wallSlide': return { clip: 'wallSlide', rate: 1 };
      case 'wallCling': return { clip: 'wallCling', rate: 1 };
      case 'wallClimb': return { clip: 'wallClimb', rate: 1 };
      case 'ceilingHang': return { clip: moving ? 'ceilingMove' : 'ceilingHang', rate: 1 };
      case 'crouch': return { clip: moving ? 'crouchWalk' : 'crouch', rate: 1 };
      case 'sneak': return { clip: moving ? 'sneak' : 'sneakIdle', rate: 1 };
      case 'swing': return { clip: 'swing', rate: 1 };
      case 'wireDash': return { clip: 'wireDash', rate: 1 };
      case 'hurt': return { clip: 'hurt', rate: 1 };
      case 'dead': return { clip: 'dead', rate: 1 };
      case 'locked': return { clip: 'assassinate', rate: 1 };
    }
  }

  update(dt: number, s: AnimInput): void {
    const { clip, rate } = this.chooseClip(s);
    if (clip !== this.baseClip) {
      this.blendFrom = this.lastPose;
      this.blendT = 0;
      this.baseClip = clip;
      this.baseTime = 0;
    }
    const c = CLIPS[clip];
    this.baseTime += dt * rate;
    const u = c.loop ? (this.baseTime / c.duration) % 1 : Math.min(1, this.baseTime / c.duration);
    let pose = samplePose(c, u);
    if (clip === 'land') pose = samplePose(c, 1 - s.landFrames / 8);

    // cross-fade between clips (80ms)
    if (this.blendFrom && this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / 0.08);
      pose = blendPose(this.blendFrom, pose, this.blendT);
    }
    this.lastPose = pose;

    // upper-body overlay (combat) — lower body keeps the movement animation
    let upperPose: Pose | null = null;
    if (s.upper && CLIPS[s.upper.clip]) {
      upperPose = samplePose(CLIPS[s.upper.clip], Math.min(1, Math.max(0, s.upper.t)));
      this.lastUpper = upperPose;
      this.upperWeight = Math.min(1, this.upperWeight + dt / 0.04);
    } else {
      this.upperWeight = Math.max(0, this.upperWeight - dt / 0.1);
    }

    // apply
    const rig = this.rig;
    rig.resetPose();
    for (const n of LOWER_BONES) rig.bone(n).angle = (pose[n] ?? 0) * D;
    for (const n of UPPER_BONES) {
      const base = pose[n] ?? 0;
      const over = this.lastUpper[n] ?? base;
      rig.bone(n).angle = (base + (over - base) * this.upperWeight) * D;
    }
    rig.rootOffsetY = pose.rootY ?? 0;

    // whole-body orientation for swing / wire (head toward the anchor)
    let targetBody = (pose.body ?? 0) * D;
    if (s.anchor && (s.move === 'swing' || s.move === 'wireDash')) {
      const pelvisY = s.feetY - CharacterRig.PELVIS_HEIGHT;
      const dx = (s.anchor.x - s.feetX) * s.facing, dy = s.anchor.y - pelvisY;
      targetBody = Math.atan2(dy, dx) + Math.PI / 2;
      if (s.move === 'swing') targetBody *= 0.85;
    }
    const overBody = this.upperWeight > 0.5 && this.lastUpper.body !== undefined ? this.lastUpper.body * D : null;
    if (overBody !== null && s.upper) this.bodyRot = targetBody + overBody;
    else {
      let diff = targetBody - this.bodyRot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.bodyRot += diff * Math.min(1, dt * 18);
    }
    rig.bodyRotation = this.bodyRot;
    rig.update();

    // arm IK: near hand follows the thread unless the hands are busy attacking
    if (s.anchor && s.threadSocket.startsWith('hand')) {
      const t = CharacterRig.toRig(s.anchor, s.feetX, s.feetY, s.facing);
      const arm: [BoneName, BoneName] = s.threadSocket === 'handL' ? ['UpperArm_L', 'Forearm_L'] : ['UpperArm_R', 'Forearm_R'];
      rig.solveTwoBoneIK(arm[0], arm[1], t, -1, 1);
    }
    if (s.upper?.ik) {
      const t = CharacterRig.toRig(s.upper.ik, s.feetX, s.feetY, s.facing);
      rig.solveTwoBoneIK('UpperArm_R', 'Forearm_R', t, -1, this.upperWeight);
    }

    // secondary motion in world space
    const head = rig.bone('Head');
    const tieRig = head.pointAt(12, -6);
    const tie = CharacterRig.toWorld(tieRig, s.feetX, s.feetY, s.facing);
    const headAngleRig = head.worldRotation + 225 * D;
    const toWorldAngle = (a: number) => (s.facing > 0 ? a : Math.PI - a);
    // blend the hair's rest direction with straight down so gravity dominates
    const hairRest = toWorldAngle(headAngleRig);
    this.ponytail.update(tie.x, tie.y, hairRest, dt);
    const spine = rig.bone('Spine');
    const hemRig = spine.pointAt(-1, -6);
    const hem = CharacterRig.toWorld(hemRig, s.feetX, s.feetY, s.facing);
    this.jacket.update(hem.x, hem.y, toWorldAngle(spine.worldRotation + 160 * D), dt);

    // write ponytail bone angles back (so the hierarchy stays the source of truth)
    const names: BoneName[] = ['Ponytail_01', 'Ponytail_02', 'Ponytail_03'];
    let parentRig = head.worldRotation;
    for (let i = 0; i < 3; i++) {
      const wa = this.ponytail.segmentAngle(i);
      const ra = s.facing > 0 ? wa : Math.PI - wa;
      const b = rig.bone(names[i]);
      b.angle = wrap(ra - parentRig - b.restAngle);
      parentRig = ra;
    }
    rig.update();
  }

  /** World-space socket position. */
  socketWorld(name: SocketName, feetX: number, feetY: number, facing: number): { x: number; y: number } {
    return CharacterRig.toWorld(this.rig.socket(name), feetX, feetY, facing);
  }
}

function blendPose(a: Pose, b: Pose, t: number): Pose {
  const out: Pose = {};
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Pose>;
  for (const k of keys) {
    const va = (a[k] as number) ?? 0, vb = (b[k] as number) ?? 0;
    (out as Record<string, number>)[k] = va + (vb - va) * t;
  }
  return out;
}

function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}
