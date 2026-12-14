import type { BoneName } from './Bone';

/**
 * Keyframe animation data. Angles are DEGREES relative to the rest pose,
 * authored for a character facing +x (positive = clockwise on screen:
 * limbs swing backward, spine leans forward, shin bends the knee).
 * rootY moves the body down (+) / up (-); rootX forward (+) / back (-);
 * body rotates the whole body.
 */
export type Pose = Partial<Record<BoneName, number>> & { rootX?: number; rootY?: number; body?: number };

export interface Keyframe { t: number; pose: Pose }

export interface Clip {
  name: string;
  /** seconds per loop / play-through */
  duration: number;
  loop: boolean;
  keys: Keyframe[];
}

export const LOWER_BONES: readonly BoneName[] = ['Pelvis', 'Thigh_L', 'Shin_L', 'Foot_L', 'Thigh_R', 'Shin_R', 'Foot_R'];
export const UPPER_BONES: readonly BoneName[] = ['Spine', 'Head', 'UpperArm_L', 'Forearm_L', 'Hand_L', 'UpperArm_R', 'Forearm_R', 'Hand_R'];

const clip = (name: string, duration: number, loop: boolean, keys: [number, Pose][]): Clip =>
  ({ name, duration, loop, keys: keys.map(([t, pose]) => ({ t, pose })) });

/** Swap L/R limbs (for the second half of gait cycles). */
const mirror = (p: Pose): Pose => {
  const out: Pose = { ...p };
  for (const [a, b] of [['Thigh_L', 'Thigh_R'], ['Shin_L', 'Shin_R'], ['Foot_L', 'Foot_R'], ['UpperArm_L', 'UpperArm_R'], ['Forearm_L', 'Forearm_R']] as const) {
    out[a] = p[b];
    out[b] = p[a];
  }
  return out;
};

const runA: Pose = { Thigh_L: -45, Shin_L: 25, Foot_L: -5, Thigh_R: 35, Shin_R: 60, Foot_R: 20, UpperArm_L: 40, Forearm_L: -60, UpperArm_R: -40, Forearm_R: -70, Spine: 14, Head: -8, rootY: 0 };
const runB: Pose = { Thigh_L: -8, Shin_L: 35, Thigh_R: 0, Shin_R: 95, Foot_R: 15, UpperArm_L: 5, Forearm_L: -50, UpperArm_R: -5, Forearm_R: -50, Spine: 12, Head: -6, rootY: -2 };
const sneakA: Pose = { Thigh_L: -55, Shin_L: 70, Thigh_R: 20, Shin_R: 90, UpperArm_L: -20, Forearm_L: -70, UpperArm_R: -35, Forearm_R: -60, Spine: 34, Head: -26, rootY: 7 };
const sneakB: Pose = { Thigh_L: -30, Shin_L: 85, Thigh_R: -5, Shin_R: 85, UpperArm_L: -25, Forearm_L: -70, UpperArm_R: -30, Forearm_R: -60, Spine: 34, Head: -26, rootY: 6 };

export const CLIPS: Record<string, Clip> = {
  idle: clip('idle', 1.8, true, [
    [0, { Spine: 3, Head: -3, UpperArm_L: 8, Forearm_L: -14, UpperArm_R: -6, Forearm_R: -18, Thigh_L: -6, Thigh_R: 6, Shin_R: 4, rootY: 0 }],
    [0.5, { Spine: 5, Head: -1, UpperArm_L: 10, Forearm_L: -18, UpperArm_R: -4, Forearm_R: -22, Thigh_L: -6, Thigh_R: 6, Shin_R: 4, rootY: 1 }],
    [1, { Spine: 3, Head: -3, UpperArm_L: 8, Forearm_L: -14, UpperArm_R: -6, Forearm_R: -18, Thigh_L: -6, Thigh_R: 6, Shin_R: 4, rootY: 0 }],
  ]),
  run: clip('run', 0.52, true, [[0, runA], [0.25, runB], [0.5, mirror(runA)], [0.75, mirror(runB)], [1, runA]]),
  sneak: clip('sneak', 0.9, true, [[0, sneakA], [0.25, sneakB], [0.5, mirror(sneakA)], [0.75, mirror(sneakB)], [1, sneakA]]),
  sneakIdle: clip('sneakIdle', 1.6, true, [[0, sneakB], [0.5, { ...sneakB, rootY: 7 }], [1, sneakB]]),
  crouch: clip('crouch', 1.6, true, [
    [0, { Thigh_L: -95, Shin_L: 125, Foot_L: -25, Thigh_R: -70, Shin_R: 130, Foot_R: -45, Spine: 30, Head: -22, UpperArm_L: -30, Forearm_L: -60, UpperArm_R: -20, Forearm_R: -60, rootY: 15 }],
    [1, { Thigh_L: -95, Shin_L: 125, Foot_L: -25, Thigh_R: -70, Shin_R: 130, Foot_R: -45, Spine: 32, Head: -22, UpperArm_L: -30, Forearm_L: -60, UpperArm_R: -20, Forearm_R: -60, rootY: 15 }],
  ]),
  crouchWalk: clip('crouchWalk', 0.7, true, [
    [0, { Thigh_L: -105, Shin_L: 120, Thigh_R: -60, Shin_R: 130, Spine: 32, Head: -22, UpperArm_L: -40, Forearm_L: -60, UpperArm_R: -10, Forearm_R: -60, rootY: 15 }],
    [0.5, { Thigh_L: -60, Shin_L: 130, Thigh_R: -105, Shin_R: 120, Spine: 32, Head: -22, UpperArm_L: -10, Forearm_L: -60, UpperArm_R: -40, Forearm_R: -60, rootY: 14 }],
    [1, { Thigh_L: -105, Shin_L: 120, Thigh_R: -60, Shin_R: 130, Spine: 32, Head: -22, UpperArm_L: -40, Forearm_L: -60, UpperArm_R: -10, Forearm_R: -60, rootY: 15 }],
  ]),
  jump: clip('jump', 0.3, false, [
    [0, { Thigh_L: -40, Shin_L: 30, Thigh_R: 20, Shin_R: 30, UpperArm_L: -60, UpperArm_R: 40, Spine: 8 }],
    [1, { Thigh_L: -55, Shin_L: 75, Foot_L: 20, Thigh_R: 15, Shin_R: 45, Foot_R: 25, UpperArm_L: -130, Forearm_L: -20, UpperArm_R: 35, Forearm_R: -30, Spine: 4, Head: -6 }],
  ]),
  fall: clip('fall', 0.4, true, [
    [0, { Thigh_L: -25, Shin_L: 35, Foot_L: 20, Thigh_R: 15, Shin_R: 55, Foot_R: 30, UpperArm_L: -110, Forearm_L: -25, UpperArm_R: -130, Forearm_R: -10, Spine: -4, Head: 4 }],
    [0.5, { Thigh_L: -20, Shin_L: 40, Foot_L: 20, Thigh_R: 12, Shin_R: 58, Foot_R: 30, UpperArm_L: -118, Forearm_L: -30, UpperArm_R: -122, Forearm_R: -14, Spine: -4, Head: 4 }],
    [1, { Thigh_L: -25, Shin_L: 35, Foot_L: 20, Thigh_R: 15, Shin_R: 55, Foot_R: 30, UpperArm_L: -110, Forearm_L: -25, UpperArm_R: -130, Forearm_R: -10, Spine: -4, Head: 4 }],
  ]),
  land: clip('land', 0.14, false, [
    [0, { Thigh_L: -70, Shin_L: 110, Foot_L: -35, Thigh_R: -50, Shin_R: 105, Foot_R: -50, Spine: 26, Head: -16, UpperArm_L: -40, UpperArm_R: 30, rootY: 10 }],
    [1, { Thigh_L: -20, Shin_L: 35, Thigh_R: -10, Shin_R: 35, Spine: 10, UpperArm_L: 0, UpperArm_R: 0, rootY: 3 }],
  ]),
  dash: clip('dash', 0.3, true, [
    [0, { Spine: 38, Head: -30, Thigh_L: -75, Shin_L: 55, Foot_L: -10, Thigh_R: 55, Shin_R: 25, Foot_R: 30, UpperArm_L: 70, Forearm_L: -20, UpperArm_R: 50, Forearm_R: -30, rootY: 5 }],
    [1, { Spine: 38, Head: -30, Thigh_L: -75, Shin_L: 55, Foot_L: -10, Thigh_R: 55, Shin_R: 25, Foot_R: 30, UpperArm_L: 75, Forearm_L: -20, UpperArm_R: 55, Forearm_R: -30, rootY: 5 }],
  ]),
  airDash: clip('airDash', 0.3, true, [
    [0, { Spine: 22, Head: -16, Thigh_L: -35, Shin_L: 95, Thigh_R: 25, Shin_R: 85, Foot_R: 30, UpperArm_L: 75, Forearm_L: -10, UpperArm_R: 65, Forearm_R: -20, body: 8 }],
    [1, { Spine: 22, Head: -16, Thigh_L: -35, Shin_L: 95, Thigh_R: 25, Shin_R: 85, Foot_R: 30, UpperArm_L: 80, Forearm_L: -10, UpperArm_R: 70, Forearm_R: -20, body: 8 }],
  ]),
  // ---------------- walls (facing away from the wall: the wall is behind, rig -x) ----------------
  wallCling: clip('wallCling', 1.4, true, [
    [0, { rootX: 3, Spine: -8, Head: 4, UpperArm_L: 150, Forearm_L: -105, UpperArm_R: 110, Forearm_R: -105, Thigh_L: 38, Shin_L: 30, Foot_L: -10, Thigh_R: -15, Shin_R: 110, Foot_R: -20 }],
    [0.5, { rootX: 3, Spine: -9, Head: 5, UpperArm_L: 152, Forearm_L: -107, UpperArm_R: 112, Forearm_R: -105, Thigh_L: 38, Shin_L: 32, Foot_L: -10, Thigh_R: -15, Shin_R: 112, Foot_R: -20, rootY: 1 }],
    [1, { rootX: 3, Spine: -8, Head: 4, UpperArm_L: 150, Forearm_L: -105, UpperArm_R: 110, Forearm_R: -105, Thigh_L: 38, Shin_L: 30, Foot_L: -10, Thigh_R: -15, Shin_R: 110, Foot_R: -20 }],
  ]),
  wallClimbUp: clip('wallClimbUp', 0.42, true, [
    [0, { rootX: 3, Spine: -10, Head: 2, UpperArm_L: 165, Forearm_L: -85, UpperArm_R: 95, Forearm_R: -105, Thigh_L: 35, Shin_L: 30, Thigh_R: -40, Shin_R: 120, Foot_R: -20 }],
    [0.5, { rootX: 3, Spine: -10, Head: 2, UpperArm_L: 95, Forearm_L: -80, UpperArm_R: 165, Forearm_R: -45, Thigh_L: -40, Shin_L: 120, Foot_L: -20, Thigh_R: 35, Shin_R: 30 }],
    [1, { rootX: 3, Spine: -10, Head: 2, UpperArm_L: 165, Forearm_L: -85, UpperArm_R: 95, Forearm_R: -105, Thigh_L: 35, Shin_L: 30, Thigh_R: -40, Shin_R: 120, Foot_R: -20 }],
  ]),
  wallClimbDown: clip('wallClimbDown', 0.36, true, [
    [0, { rootX: 3, Spine: -4, Head: 8, UpperArm_L: 125, Forearm_L: -95, UpperArm_R: 80, Forearm_R: -95, Thigh_L: 38, Shin_L: 20, Thigh_R: -5, Shin_R: 90 }],
    [0.5, { rootX: 3, Spine: -4, Head: 8, UpperArm_L: 80, Forearm_L: -95, UpperArm_R: 125, Forearm_R: -95, Thigh_L: -5, Shin_L: 90, Thigh_R: 38, Shin_R: 20 }],
    [1, { rootX: 3, Spine: -4, Head: 8, UpperArm_L: 125, Forearm_L: -95, UpperArm_R: 80, Forearm_R: -95, Thigh_L: 38, Shin_L: 20, Thigh_R: -5, Shin_R: 90 }],
  ]),
  wallWire: clip('wallWire', 0.05, false, [
    [0, { rootX: 3, Spine: -6, UpperArm_L: 150, Forearm_L: -105, UpperArm_R: -40, Forearm_R: -40, Thigh_L: 38, Shin_L: 30, Thigh_R: -15, Shin_R: 110 }],
    [1, { rootX: 3, Spine: 0, UpperArm_L: 150, Forearm_L: -105, UpperArm_R: -95, Forearm_R: 0, Thigh_L: 38, Shin_L: 30, Thigh_R: -15, Shin_R: 110 }],
  ]),
  /** Climbing over the top of a wall onto the roof (t = corner progress). */
  mantle: clip('mantle', 0.08, false, [
    [0, { Spine: 30, Head: -10, UpperArm_L: -40, Forearm_L: -60, UpperArm_R: -30, Forearm_R: -70, Thigh_L: -95, Shin_L: 120, Thigh_R: -20, Shin_R: 90, rootY: 4 }],
    [0.6, { Spine: 40, Head: -16, UpperArm_L: 10, Forearm_L: -40, UpperArm_R: 20, Forearm_R: -40, Thigh_L: -100, Shin_L: 125, Thigh_R: -80, Shin_R: 125, rootY: 12 }],
    [1, { Spine: 18, Head: -8, UpperArm_L: 10, Forearm_L: -20, UpperArm_R: 0, Forearm_R: -20, Thigh_L: -40, Shin_L: 60, Thigh_R: -20, Shin_R: 50, rootY: 5 }],
  ]),
  // ---------------- ceiling (authored upright, drawn rotated 180° about the pelvis: feet on the ceiling) ----------------
  ceilingCling: clip('ceilingCling', 1.4, true, [
    [0, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArm_L: -150, Forearm_L: -15, UpperArm_R: -165, Forearm_R: -10, Thigh_L: -12, Shin_L: 25, Thigh_R: 14, Shin_R: 30 }],
    [0.5, { body: 180, rootY: -2, Spine: 8, Head: -14, UpperArm_L: -156, Forearm_L: -18, UpperArm_R: -160, Forearm_R: -8, Thigh_L: -12, Shin_L: 27, Thigh_R: 14, Shin_R: 32 }],
    [1, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArm_L: -150, Forearm_L: -15, UpperArm_R: -165, Forearm_R: -10, Thigh_L: -12, Shin_L: 25, Thigh_R: 14, Shin_R: 30 }],
  ]),
  ceilingMove: clip('ceilingMove', 0.42, true, [
    [0, { body: 180, rootY: -2, Spine: 14, Head: -18, UpperArm_L: -130, Forearm_L: -20, UpperArm_R: -175, Forearm_R: -5, Thigh_L: -40, Shin_L: 45, Thigh_R: 30, Shin_R: 35 }],
    [0.5, { body: 180, rootY: 0, Spine: 14, Head: -18, UpperArm_L: -175, Forearm_L: -5, UpperArm_R: -130, Forearm_R: -20, Thigh_L: 30, Shin_L: 35, Thigh_R: -40, Shin_R: 45 }],
    [1, { body: 180, rootY: -2, Spine: 14, Head: -18, UpperArm_L: -130, Forearm_L: -20, UpperArm_R: -175, Forearm_R: -5, Thigh_L: -40, Shin_L: 45, Thigh_R: 30, Shin_R: 35 }],
  ]),
  ceilingWire: clip('ceilingWire', 0.05, false, [
    [0, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArm_L: -150, UpperArm_R: -40, Forearm_R: -40, Thigh_L: -12, Shin_L: 25, Thigh_R: 14, Shin_R: 30 }],
    [1, { body: 180, rootY: -2, Spine: 10, Head: -12, UpperArm_L: -150, UpperArm_R: -95, Forearm_R: 0, Thigh_L: -12, Shin_L: 25, Thigh_R: 14, Shin_R: 30 }],
  ]),
  // ---------------- corners (t = corner progress) ----------------
  /** Ceiling -> wall: swing from hanging upside down to upright against the wall. */
  cornerCeilToWall: clip('cornerCeilToWall', 0.08, false, [
    [0, { body: -120, Spine: 20, Head: -10, UpperArm_L: 150, Forearm_L: -30, UpperArm_R: 120, Forearm_R: -30, Thigh_L: -80, Shin_L: 110, Thigh_R: -60, Shin_R: 120 }],
    [0.5, { body: -60, Spine: 10, Head: -4, UpperArm_L: 150, Forearm_L: -25, UpperArm_R: 110, Forearm_R: -30, Thigh_L: -60, Shin_L: 100, Thigh_R: -30, Shin_R: 110 }],
    [1, { body: 0, rootX: 3, Spine: -8, Head: 4, UpperArm_L: 150, Forearm_L: -105, UpperArm_R: 110, Forearm_R: -105, Thigh_L: 38, Shin_L: 30, Thigh_R: -15, Shin_R: 110 }],
  ]),
  /** Wall -> ceiling: tuck and roll under the block until hanging upside down. */
  cornerWallToCeil: clip('cornerWallToCeil', 0.08, false, [
    [0, { body: 60, rootY: -2, Spine: 20, Head: -10, UpperArm_L: -120, Forearm_L: -30, UpperArm_R: -150, Forearm_R: -20, Thigh_L: -80, Shin_L: 110, Thigh_R: -60, Shin_R: 120 }],
    [0.5, { body: 120, rootY: -2, Spine: 12, Head: -12, UpperArm_L: -140, Forearm_L: -20, UpperArm_R: -160, Forearm_R: -10, Thigh_L: -40, Shin_L: 70, Thigh_R: -10, Shin_R: 60 }],
    [1, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArm_L: -150, Forearm_L: -15, UpperArm_R: -165, Forearm_R: -10, Thigh_L: -12, Shin_L: 25, Thigh_R: 14, Shin_R: 30 }],
  ]),
  skid: clip('skid', 0.2, true, [
    [0, { Spine: -16, Head: 8, Thigh_L: 25, Shin_L: 20, Foot_L: -20, Thigh_R: -45, Shin_R: 85, Foot_R: -20, UpperArm_L: -55, Forearm_L: -30, UpperArm_R: -35, Forearm_R: -40, rootY: 5 }],
    [1, { Spine: -18, Head: 8, Thigh_L: 28, Shin_L: 20, Foot_L: -20, Thigh_R: -45, Shin_R: 88, Foot_R: -20, UpperArm_L: -60, Forearm_L: -30, UpperArm_R: -38, Forearm_R: -40, rootY: 6 }],
  ]),
  turn: clip('turn', 0.1, false, [
    [0, { Spine: -10, Thigh_L: 20, Shin_L: 30, Thigh_R: -30, Shin_R: 60, UpperArm_L: -40, UpperArm_R: 30, rootY: 4 }],
    [1, { Spine: 10, Thigh_L: -25, Shin_L: 40, Thigh_R: 20, Shin_R: 50, UpperArm_L: 20, UpperArm_R: -30, rootY: 1 }],
  ]),
  jumpStart: clip('jumpStart', 0.07, false, [
    [0, { Thigh_L: -60, Shin_L: 100, Foot_L: -30, Thigh_R: -40, Shin_R: 95, Foot_R: -40, Spine: 20, Head: -10, UpperArm_L: 30, UpperArm_R: 40, rootY: 8 }],
    [1, { Thigh_L: -30, Shin_L: 20, Foot_L: 20, Thigh_R: 10, Shin_R: 15, Foot_R: 25, Spine: 4, UpperArm_L: -90, UpperArm_R: 20, rootY: -2 }],
  ]),
  apex: clip('apex', 0.3, true, [
    [0, { Thigh_L: -70, Shin_L: 95, Foot_L: 20, Thigh_R: -10, Shin_R: 80, Foot_R: 25, UpperArm_L: -100, Forearm_L: -40, UpperArm_R: -20, Forearm_R: -50, Spine: 10, Head: -4 }],
    [1, { Thigh_L: -72, Shin_L: 98, Foot_L: 20, Thigh_R: -12, Shin_R: 82, Foot_R: 25, UpperArm_L: -104, Forearm_L: -40, UpperArm_R: -22, Forearm_R: -50, Spine: 10, Head: -4 }],
  ]),
  dashJump: clip('dashJump', 0.3, true, [
    [0, { Spine: 30, Head: -20, Thigh_L: -85, Shin_L: 90, Foot_L: 10, Thigh_R: 45, Shin_R: 70, Foot_R: 30, UpperArm_L: 65, Forearm_L: -30, UpperArm_R: 55, Forearm_R: -40, body: 6 }],
    [1, { Spine: 30, Head: -20, Thigh_L: -88, Shin_L: 92, Foot_L: 10, Thigh_R: 48, Shin_R: 72, Foot_R: 30, UpperArm_L: 70, Forearm_L: -30, UpperArm_R: 58, Forearm_R: -40, body: 6 }],
  ]),
  wallKick: clip('wallKick', 0.13, false, [
    [0, { Thigh_L: -80, Shin_L: 100, Foot_L: -20, Thigh_R: 30, Shin_R: 20, Foot_R: 10, Spine: -14, Head: 10, UpperArm_L: -150, Forearm_L: -10, UpperArm_R: 50, Forearm_R: -30, body: -10 }],
    [1, { Thigh_L: -50, Shin_L: 60, Foot_L: 10, Thigh_R: 10, Shin_R: 40, Foot_R: 20, Spine: 6, Head: -4, UpperArm_L: -130, Forearm_L: -20, UpperArm_R: 20, Forearm_R: -30 }],
  ]),
  wireFire: clip('wireFire', 0.05, false, [
    [0, { Spine: 4, UpperArm_R: -60, Forearm_R: -60, UpperArm_L: 30, Thigh_L: -40, Shin_L: 60, Thigh_R: 10, Shin_R: 50 }],
    [1, { Spine: 8, UpperArm_R: -95, Forearm_R: 0, UpperArm_L: 40, Forearm_L: -40, Thigh_L: -40, Shin_L: 60, Thigh_R: 10, Shin_R: 50 }],
  ]),
  wire: clip('wire', 0.2, true, [
    [0, { UpperArm_R: -160, Forearm_R: 0, UpperArm_L: 40, Forearm_L: -20, Thigh_L: 10, Shin_L: 20, Thigh_R: 25, Shin_R: 35, Spine: 0, Head: 0 }],
    [1, { UpperArm_R: -160, Forearm_R: 0, UpperArm_L: 45, Forearm_L: -20, Thigh_L: 12, Shin_L: 25, Thigh_R: 22, Shin_R: 30, Spine: 0, Head: 0 }],
  ]),
  wireArrive: clip('wireArrive', 0.15, false, [
    [0, { Thigh_L: -80, Shin_L: 110, Foot_L: -20, Thigh_R: -50, Shin_R: 100, Foot_R: -30, Spine: 24, Head: -14, UpperArm_R: -120, Forearm_R: -20, UpperArm_L: -40, rootY: 6 }],
    [1, { Thigh_L: -30, Shin_L: 40, Thigh_R: -10, Shin_R: 40, Spine: 8, UpperArm_R: -40, Forearm_R: -30, UpperArm_L: 10, rootY: 2 }],
  ]),
  wireSpin: clip('wireSpin', 0.25, true, [
    [0, { Thigh_L: -70, Shin_L: 100, Thigh_R: -60, Shin_R: 100, Spine: 20, Head: -10, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: -90, Forearm_L: 0, body: 0 }],
    [0.5, { Thigh_L: -75, Shin_L: 105, Thigh_R: -55, Shin_R: 95, Spine: 22, Head: -10, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: -90, Forearm_L: 0, body: 180 }],
    [1, { Thigh_L: -70, Shin_L: 100, Thigh_R: -60, Shin_R: 100, Spine: 20, Head: -10, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: -90, Forearm_L: 0, body: 360 }],
  ]),
  hurt: clip('hurt', 0.3, false, [
    [0, { Spine: -28, Head: -25, UpperArm_L: 60, Forearm_L: -30, UpperArm_R: -50, Forearm_R: -40, Thigh_L: -30, Shin_L: 40, Thigh_R: 20, Shin_R: 30 }],
    [1, { Spine: -18, Head: -12, UpperArm_L: 40, Forearm_L: -40, UpperArm_R: -30, Forearm_R: -50, Thigh_L: -25, Shin_L: 45, Thigh_R: 15, Shin_R: 40 }],
  ]),
  dead: clip('dead', 0.6, false, [
    [0, { Spine: -20, Head: -20, UpperArm_L: 60, UpperArm_R: -40, Thigh_L: -30, Shin_L: 60, Thigh_R: 10, Shin_R: 50, body: -20, rootY: 0 }],
    [1, { Spine: -5, Head: -10, UpperArm_L: 100, Forearm_L: -20, UpperArm_R: 120, Forearm_R: -10, Thigh_L: -10, Shin_L: 20, Thigh_R: 5, Shin_R: 10, Foot_L: 30, Foot_R: 30, body: -90, rootY: 22 }],
  ]),
  assassinate: clip('assassinate', 0.5, false, [
    [0, { Spine: 10, UpperArm_L: -150, Forearm_L: -20, UpperArm_R: -150, Forearm_R: -20, Thigh_L: -40, Shin_L: 60, Thigh_R: 20, Shin_R: 50, rootY: 2 }],
    [0.4, { Spine: 45, Head: -30, UpperArm_L: -80, Forearm_L: 0, UpperArm_R: -60, Forearm_R: 10, Thigh_L: -80, Shin_L: 90, Thigh_R: 40, Shin_R: 40, rootY: 8 }],
    [1, { Spine: 30, Head: -20, UpperArm_L: -40, Forearm_L: -40, UpperArm_R: 30, Forearm_R: -20, Thigh_L: -60, Shin_L: 80, Thigh_R: 30, Shin_R: 50, rootY: 6 }],
  ]),

  // ---------------- upper-body combat overlays (t = attack progress) ----------------
  slash1: clip('slash1', 1, false, [
    [0, { Spine: -10, Head: 4, UpperArm_R: -160, Forearm_R: -30, UpperArm_L: 20, Forearm_L: -40 }],
    [0.3, { Spine: 18, Head: -6, UpperArm_R: -70, Forearm_R: -5, UpperArm_L: 40, Forearm_L: -30 }],
    [1, { Spine: 16, Head: -4, UpperArm_R: 15, Forearm_R: -20, UpperArm_L: 30, Forearm_L: -40 }],
  ]),
  slash2: clip('slash2', 1, false, [
    [0, { Spine: 8, UpperArm_R: 70, Forearm_R: -90, UpperArm_L: -30, Forearm_L: -40 }],
    [0.35, { Spine: 22, Head: -8, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: 30, Forearm_L: -40 }],
    [1, { Spine: 20, Head: -6, UpperArm_R: -110, Forearm_R: -10, UpperArm_L: 40, Forearm_L: -40 }],
  ]),
  slash3: clip('slash3', 1, false, [
    [0, { Spine: 24, Head: -6, UpperArm_R: 40, Forearm_R: -30, UpperArm_L: -20, Forearm_L: -40 }],
    [0.35, { Spine: -12, Head: 6, UpperArm_R: -175, Forearm_R: 0, UpperArm_L: 40, Forearm_L: -30 }],
    [1, { Spine: -10, Head: 4, UpperArm_R: -165, Forearm_R: -10, UpperArm_L: 40, Forearm_L: -30 }],
  ]),
  /** Sword slash on a wall (lower body keeps the wall pose). */
  wallSlash: clip('wallSlash', 1, false, [
    [0, { Spine: -14, Head: 4, UpperArm_R: 130, Forearm_R: -30 }],
    [0.3, { Spine: 14, Head: -6, UpperArm_R: -100, Forearm_R: -5 }],
    [1, { Spine: 10, Head: -4, UpperArm_R: -50, Forearm_R: -20 }],
  ]),
  /** Sword slash hanging from the ceiling (in the upright authoring frame; the body is flipped). */
  ceilingSlash: clip('ceilingSlash', 1, false, [
    [0, { Spine: 10, UpperArm_R: -175, Forearm_R: -20 }],
    [0.3, { Spine: -10, UpperArm_R: -70, Forearm_R: 0 }],
    [1, { Spine: -6, UpperArm_R: -20, Forearm_R: -20 }],
  ]),
  airSlash: clip('airSlash', 1, false, [
    [0, { UpperArm_R: -150, Forearm_R: -10, UpperArm_L: -40, Spine: 10, body: 0 }],
    [0.5, { UpperArm_R: -90, Forearm_R: 0, UpperArm_L: 40, Spine: 25, body: 180 }],
    [1, { UpperArm_R: -60, Forearm_R: -10, UpperArm_L: 40, Spine: 15, body: 360 }],
  ]),
  dashSlash: clip('dashSlash', 1, false, [
    [0, { Spine: 30, UpperArm_R: 60, Forearm_R: -30, UpperArm_L: 50 }],
    [0.3, { Spine: 38, Head: -20, UpperArm_R: -95, Forearm_R: 0, UpperArm_L: 70, Forearm_L: -20 }],
    [1, { Spine: 30, Head: -15, UpperArm_R: -95, Forearm_R: -5, UpperArm_L: 60, Forearm_L: -20 }],
  ]),
  charge: clip('charge', 0.4, true, [
    [0, { Spine: -8, UpperArm_R: 135, Forearm_R: -50, UpperArm_L: -70, Forearm_L: -60 }],
    [0.5, { Spine: -10, UpperArm_R: 140, Forearm_R: -55, UpperArm_L: -72, Forearm_L: -62 }],
    [1, { Spine: -8, UpperArm_R: 135, Forearm_R: -50, UpperArm_L: -70, Forearm_L: -60 }],
  ]),
  chargeSlash: clip('chargeSlash', 1, false, [
    [0, { Spine: -14, UpperArm_R: -175, Forearm_R: -10, UpperArm_L: -170, Forearm_L: -10 }],
    [0.3, { Spine: 30, Head: -10, UpperArm_R: -60, Forearm_R: 0, UpperArm_L: -50, Forearm_L: 0 }],
    [1, { Spine: 26, Head: -8, UpperArm_R: 20, Forearm_R: -10, UpperArm_L: 25, Forearm_L: -10 }],
  ]),
  whip: clip('whip', 1, false, [
    [0, { Spine: -6, UpperArm_R: -170, Forearm_R: -40 }],
    [0.35, { Spine: 14, UpperArm_R: -80, Forearm_R: 0 }],
    [1, { Spine: 10, UpperArm_R: -40, Forearm_R: -30 }],
  ]),
  spear: clip('spear', 1, false, [
    [0, { Spine: 0, UpperArm_R: 50, Forearm_R: -100, UpperArm_L: 30, Forearm_L: -90 }],
    [0.3, { Spine: 22, Head: -10, UpperArm_R: -85, Forearm_R: 0, UpperArm_L: -75, Forearm_L: -5 }],
    [1, { Spine: 18, Head: -8, UpperArm_R: -80, Forearm_R: -10, UpperArm_L: -70, Forearm_L: -10 }],
  ]),
  needle: clip('needle', 1, false, [
    [0, { UpperArm_R: -150, Forearm_R: -60 }],
    [0.3, { UpperArm_R: -95, Forearm_R: 0 }],
    [1, { UpperArm_R: -90, Forearm_R: -10 }],
  ]),
  chargeFull: clip('chargeFull', 0.33, true, [
    [0, { Spine: -10, UpperArm_R: 145, Forearm_R: -45, UpperArm_L: -80, Forearm_L: -50 }],
    [0.5, { Spine: -12, UpperArm_R: 150, Forearm_R: -50, UpperArm_L: -84, Forearm_L: -54 }],
    [1, { Spine: -10, UpperArm_R: 145, Forearm_R: -45, UpperArm_L: -80, Forearm_L: -50 }],
  ]),
  whip2: clip('whip2', 1, false, [
    [0, { Spine: 10, UpperArm_R: 40, Forearm_R: -60 }],
    [0.35, { Spine: -10, Head: 6, UpperArm_R: -160, Forearm_R: 0 }],
    [1, { Spine: -6, UpperArm_R: -150, Forearm_R: -20 }],
  ]),
  whipSpin: clip('whipSpin', 1, false, [
    [0, { Spine: 0, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: 40, body: 0 }],
    [0.5, { Spine: 6, UpperArm_R: -90, Forearm_R: 0, UpperArm_L: 40, body: 360 }],
    [1, { Spine: 4, UpperArm_R: -80, Forearm_R: -10, UpperArm_L: 40, body: 720 }],
  ]),
  spearAir: clip('spearAir', 1, false, [
    [0, { Spine: 0, UpperArm_R: 20, Forearm_R: -110, UpperArm_L: 10, Forearm_L: -100 }],
    [0.3, { Spine: 24, Head: -12, UpperArm_R: -55, Forearm_R: 0, UpperArm_L: -45, Forearm_L: -5 }],
    [1, { Spine: 20, Head: -10, UpperArm_R: -50, Forearm_R: -10, UpperArm_L: -40, Forearm_L: -10 }],
  ]),
  spearCharge: clip('spearCharge', 1, false, [
    [0, { Spine: -6, UpperArm_R: 60, Forearm_R: -110, UpperArm_L: 40, Forearm_L: -100 }],
    [0.15, { Spine: 34, Head: -18, UpperArm_R: -88, Forearm_R: 0, UpperArm_L: -80, Forearm_L: 0 }],
    [1, { Spine: 30, Head: -16, UpperArm_R: -85, Forearm_R: -5, UpperArm_L: -78, Forearm_L: -5 }],
  ]),
  bindCharge: clip('bindCharge', 1, false, [
    [0, { Spine: 14, UpperArm_L: 30, Forearm_L: -100, UpperArm_R: 30, Forearm_R: -100 }],
    [0.3, { Spine: -14, Head: 8, UpperArm_L: -150, Forearm_L: 0, UpperArm_R: -150, Forearm_R: 0 }],
    [1, { Spine: -8, Head: 4, UpperArm_L: -120, Forearm_L: -20, UpperArm_R: -120, Forearm_R: -20 }],
  ]),
  bind: clip('bind', 1, false, [
    [0, { Spine: 6, UpperArm_L: -90, Forearm_L: -10, UpperArm_R: -110, Forearm_R: -10 }],
    [1, { Spine: 10, UpperArm_L: -90, Forearm_L: 0, UpperArm_R: -100, Forearm_R: -20 }],
  ]),
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Sample a clip at normalised time u (0..1). Missing keys default to 0. */
export function samplePose(c: Clip, u: number): Pose {
  const keys = c.keys;
  if (u <= keys[0].t) return keys[0].pose;
  if (u >= keys[keys.length - 1].t) return keys[keys.length - 1].pose;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].t < u) i++;
  const a = keys[i], b = keys[i + 1];
  const k = ease((u - a.t) / Math.max(1e-6, b.t - a.t));
  const out: Pose = {};
  const names = new Set([...Object.keys(a.pose), ...Object.keys(b.pose)]) as Set<keyof Pose>;
  for (const n of names) {
    (out as Record<string, number>)[n] = lerp((a.pose[n] as number) ?? 0, (b.pose[n] as number) ?? 0, k);
  }
  return out;
}
