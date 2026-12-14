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

export const LOWER_BONES: readonly BoneName[] = ['Pelvis', 'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar'];
export const UPPER_BONES: readonly BoneName[] = ['Spine', 'Head', 'UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar'];

const clip = (name: string, duration: number, loop: boolean, keys: [number, Pose][]): Clip =>
  ({ name, duration, loop, keys: keys.map(([t, pose]) => ({ t, pose })) });

/** Swap L/R limbs (for the second half of gait cycles). */
const mirror = (p: Pose): Pose => {
  const out: Pose = { ...p };
  for (const [a, b] of [['ThighNear', 'ThighFar'], ['ShinNear', 'ShinFar'], ['FootNear', 'FootFar'], ['UpperArmNear', 'UpperArmFar'], ['ForearmNear', 'ForearmFar']] as const) {
    out[a] = p[b];
    out[b] = p[a];
  }
  return out;
};

const runA: Pose = { ThighNear: -45, ShinNear: 25, FootNear: -5, ThighFar: 35, ShinFar: 60, FootFar: 20, UpperArmNear: 40, ForearmNear: -60, UpperArmFar: -40, ForearmFar: -70, Spine: 14, Head: -8, rootY: 0 };
const runB: Pose = { ThighNear: -8, ShinNear: 35, ThighFar: 0, ShinFar: 95, FootFar: 15, UpperArmNear: 5, ForearmNear: -50, UpperArmFar: -5, ForearmFar: -50, Spine: 12, Head: -6, rootY: -2 };
const sneakA: Pose = { ThighNear: -55, ShinNear: 70, ThighFar: 20, ShinFar: 90, UpperArmNear: -20, ForearmNear: -70, UpperArmFar: -35, ForearmFar: -60, Spine: 34, Head: -26, rootY: 7 };
const sneakB: Pose = { ThighNear: -30, ShinNear: 85, ThighFar: -5, ShinFar: 85, UpperArmNear: -25, ForearmNear: -70, UpperArmFar: -30, ForearmFar: -60, Spine: 34, Head: -26, rootY: 6 };

export const CLIPS: Record<string, Clip> = {
  idle: clip('idle', 1.8, true, [
    [0, { Spine: 3, Head: -3, UpperArmNear: 8, ForearmNear: -14, UpperArmFar: -6, ForearmFar: -18, ThighNear: -6, ThighFar: 6, ShinFar: 4, rootY: 0 }],
    [0.5, { Spine: 5, Head: -1, UpperArmNear: 10, ForearmNear: -18, UpperArmFar: -4, ForearmFar: -22, ThighNear: -6, ThighFar: 6, ShinFar: 4, rootY: 1 }],
    [1, { Spine: 3, Head: -3, UpperArmNear: 8, ForearmNear: -14, UpperArmFar: -6, ForearmFar: -18, ThighNear: -6, ThighFar: 6, ShinFar: 4, rootY: 0 }],
  ]),
  run: clip('run', 0.52, true, [[0, runA], [0.25, runB], [0.5, mirror(runA)], [0.75, mirror(runB)], [1, runA]]),
  sneak: clip('sneak', 0.9, true, [[0, sneakA], [0.25, sneakB], [0.5, mirror(sneakA)], [0.75, mirror(sneakB)], [1, sneakA]]),
  sneakIdle: clip('sneakIdle', 1.6, true, [[0, sneakB], [0.5, { ...sneakB, rootY: 7 }], [1, sneakB]]),
  crouch: clip('crouch', 1.6, true, [
    [0, { ThighNear: -95, ShinNear: 125, FootNear: -25, ThighFar: -70, ShinFar: 130, FootFar: -45, Spine: 30, Head: -22, UpperArmNear: -30, ForearmNear: -60, UpperArmFar: -20, ForearmFar: -60, rootY: 15 }],
    [1, { ThighNear: -95, ShinNear: 125, FootNear: -25, ThighFar: -70, ShinFar: 130, FootFar: -45, Spine: 32, Head: -22, UpperArmNear: -30, ForearmNear: -60, UpperArmFar: -20, ForearmFar: -60, rootY: 15 }],
  ]),
  crouchWalk: clip('crouchWalk', 0.7, true, [
    [0, { ThighNear: -105, ShinNear: 120, ThighFar: -60, ShinFar: 130, Spine: 32, Head: -22, UpperArmNear: -40, ForearmNear: -60, UpperArmFar: -10, ForearmFar: -60, rootY: 15 }],
    [0.5, { ThighNear: -60, ShinNear: 130, ThighFar: -105, ShinFar: 120, Spine: 32, Head: -22, UpperArmNear: -10, ForearmNear: -60, UpperArmFar: -40, ForearmFar: -60, rootY: 14 }],
    [1, { ThighNear: -105, ShinNear: 120, ThighFar: -60, ShinFar: 130, Spine: 32, Head: -22, UpperArmNear: -40, ForearmNear: -60, UpperArmFar: -10, ForearmFar: -60, rootY: 15 }],
  ]),
  jump: clip('jump', 0.3, false, [
    [0, { ThighNear: -40, ShinNear: 30, ThighFar: 20, ShinFar: 30, UpperArmNear: -60, UpperArmFar: 40, Spine: 8 }],
    [1, { ThighNear: -55, ShinNear: 75, FootNear: 20, ThighFar: 15, ShinFar: 45, FootFar: 25, UpperArmNear: -130, ForearmNear: -20, UpperArmFar: 35, ForearmFar: -30, Spine: 4, Head: -6 }],
  ]),
  fall: clip('fall', 0.4, true, [
    [0, { ThighNear: -25, ShinNear: 35, FootNear: 20, ThighFar: 15, ShinFar: 55, FootFar: 30, UpperArmNear: -110, ForearmNear: -25, UpperArmFar: -130, ForearmFar: -10, Spine: -4, Head: 4 }],
    [0.5, { ThighNear: -20, ShinNear: 40, FootNear: 20, ThighFar: 12, ShinFar: 58, FootFar: 30, UpperArmNear: -118, ForearmNear: -30, UpperArmFar: -122, ForearmFar: -14, Spine: -4, Head: 4 }],
    [1, { ThighNear: -25, ShinNear: 35, FootNear: 20, ThighFar: 15, ShinFar: 55, FootFar: 30, UpperArmNear: -110, ForearmNear: -25, UpperArmFar: -130, ForearmFar: -10, Spine: -4, Head: 4 }],
  ]),
  land: clip('land', 0.14, false, [
    [0, { ThighNear: -70, ShinNear: 110, FootNear: -35, ThighFar: -50, ShinFar: 105, FootFar: -50, Spine: 26, Head: -16, UpperArmNear: -40, UpperArmFar: 30, rootY: 10 }],
    [1, { ThighNear: -20, ShinNear: 35, ThighFar: -10, ShinFar: 35, Spine: 10, UpperArmNear: 0, UpperArmFar: 0, rootY: 3 }],
  ]),
  dash: clip('dash', 0.3, true, [
    [0, { Spine: 38, Head: -30, ThighNear: -75, ShinNear: 55, FootNear: -10, ThighFar: 55, ShinFar: 25, FootFar: 30, UpperArmNear: 70, ForearmNear: -20, UpperArmFar: 50, ForearmFar: -30, rootY: 5 }],
    [1, { Spine: 38, Head: -30, ThighNear: -75, ShinNear: 55, FootNear: -10, ThighFar: 55, ShinFar: 25, FootFar: 30, UpperArmNear: 75, ForearmNear: -20, UpperArmFar: 55, ForearmFar: -30, rootY: 5 }],
  ]),
  airDash: clip('airDash', 0.3, true, [
    [0, { Spine: 22, Head: -16, ThighNear: -35, ShinNear: 95, ThighFar: 25, ShinFar: 85, FootFar: 30, UpperArmNear: 75, ForearmNear: -10, UpperArmFar: 65, ForearmFar: -20, body: 8 }],
    [1, { Spine: 22, Head: -16, ThighNear: -35, ShinNear: 95, ThighFar: 25, ShinFar: 85, FootFar: 30, UpperArmNear: 80, ForearmNear: -10, UpperArmFar: 70, ForearmFar: -20, body: 8 }],
  ]),
  // ---------------- walls (facing away from the wall: the wall is behind, rig -x) ----------------
  wallCling: clip('wallCling', 1.4, true, [
    [0, { rootX: 3, Spine: -8, Head: 4, UpperArmNear: 150, ForearmNear: -105, UpperArmFar: 110, ForearmFar: -105, ThighNear: 38, ShinNear: 30, FootNear: -10, ThighFar: -15, ShinFar: 110, FootFar: -20 }],
    [0.5, { rootX: 3, Spine: -9, Head: 5, UpperArmNear: 152, ForearmNear: -107, UpperArmFar: 112, ForearmFar: -105, ThighNear: 38, ShinNear: 32, FootNear: -10, ThighFar: -15, ShinFar: 112, FootFar: -20, rootY: 1 }],
    [1, { rootX: 3, Spine: -8, Head: 4, UpperArmNear: 150, ForearmNear: -105, UpperArmFar: 110, ForearmFar: -105, ThighNear: 38, ShinNear: 30, FootNear: -10, ThighFar: -15, ShinFar: 110, FootFar: -20 }],
  ]),
  wallClimbUp: clip('wallClimbUp', 0.42, true, [
    [0, { rootX: 3, Spine: -10, Head: 2, UpperArmNear: 165, ForearmNear: -85, UpperArmFar: 95, ForearmFar: -105, ThighNear: 35, ShinNear: 30, ThighFar: -40, ShinFar: 120, FootFar: -20 }],
    [0.5, { rootX: 3, Spine: -10, Head: 2, UpperArmNear: 95, ForearmNear: -80, UpperArmFar: 165, ForearmFar: -45, ThighNear: -40, ShinNear: 120, FootNear: -20, ThighFar: 35, ShinFar: 30 }],
    [1, { rootX: 3, Spine: -10, Head: 2, UpperArmNear: 165, ForearmNear: -85, UpperArmFar: 95, ForearmFar: -105, ThighNear: 35, ShinNear: 30, ThighFar: -40, ShinFar: 120, FootFar: -20 }],
  ]),
  wallClimbDown: clip('wallClimbDown', 0.36, true, [
    [0, { rootX: 3, Spine: -4, Head: 8, UpperArmNear: 125, ForearmNear: -95, UpperArmFar: 80, ForearmFar: -95, ThighNear: 38, ShinNear: 20, ThighFar: -5, ShinFar: 90 }],
    [0.5, { rootX: 3, Spine: -4, Head: 8, UpperArmNear: 80, ForearmNear: -95, UpperArmFar: 125, ForearmFar: -95, ThighNear: -5, ShinNear: 90, ThighFar: 38, ShinFar: 20 }],
    [1, { rootX: 3, Spine: -4, Head: 8, UpperArmNear: 125, ForearmNear: -95, UpperArmFar: 80, ForearmFar: -95, ThighNear: 38, ShinNear: 20, ThighFar: -5, ShinFar: 90 }],
  ]),
  wallWire: clip('wallWire', 0.05, false, [
    [0, { rootX: 3, Spine: -6, UpperArmNear: 150, ForearmNear: -105, UpperArmFar: -40, ForearmFar: -40, ThighNear: 38, ShinNear: 30, ThighFar: -15, ShinFar: 110 }],
    [1, { rootX: 3, Spine: 0, UpperArmNear: 150, ForearmNear: -105, UpperArmFar: -95, ForearmFar: 0, ThighNear: 38, ShinNear: 30, ThighFar: -15, ShinFar: 110 }],
  ]),
  /** Climbing over the top of a wall onto the roof (t = corner progress). */
  mantle: clip('mantle', 0.08, false, [
    [0, { Spine: 30, Head: -10, UpperArmNear: -40, ForearmNear: -60, UpperArmFar: -30, ForearmFar: -70, ThighNear: -95, ShinNear: 120, ThighFar: -20, ShinFar: 90, rootY: 4 }],
    [0.6, { Spine: 40, Head: -16, UpperArmNear: 10, ForearmNear: -40, UpperArmFar: 20, ForearmFar: -40, ThighNear: -100, ShinNear: 125, ThighFar: -80, ShinFar: 125, rootY: 12 }],
    [1, { Spine: 18, Head: -8, UpperArmNear: 10, ForearmNear: -20, UpperArmFar: 0, ForearmFar: -20, ThighNear: -40, ShinNear: 60, ThighFar: -20, ShinFar: 50, rootY: 5 }],
  ]),
  // ---------------- ceiling (authored upright, drawn rotated 180° about the pelvis: feet on the ceiling) ----------------
  ceilingCling: clip('ceilingCling', 1.4, true, [
    [0, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArmNear: -150, ForearmNear: -15, UpperArmFar: -165, ForearmFar: -10, ThighNear: -12, ShinNear: 25, ThighFar: 14, ShinFar: 30 }],
    [0.5, { body: 180, rootY: -2, Spine: 8, Head: -14, UpperArmNear: -156, ForearmNear: -18, UpperArmFar: -160, ForearmFar: -8, ThighNear: -12, ShinNear: 27, ThighFar: 14, ShinFar: 32 }],
    [1, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArmNear: -150, ForearmNear: -15, UpperArmFar: -165, ForearmFar: -10, ThighNear: -12, ShinNear: 25, ThighFar: 14, ShinFar: 30 }],
  ]),
  ceilingMove: clip('ceilingMove', 0.42, true, [
    [0, { body: 180, rootY: -2, Spine: 14, Head: -18, UpperArmNear: -130, ForearmNear: -20, UpperArmFar: -175, ForearmFar: -5, ThighNear: -40, ShinNear: 45, ThighFar: 30, ShinFar: 35 }],
    [0.5, { body: 180, rootY: 0, Spine: 14, Head: -18, UpperArmNear: -175, ForearmNear: -5, UpperArmFar: -130, ForearmFar: -20, ThighNear: 30, ShinNear: 35, ThighFar: -40, ShinFar: 45 }],
    [1, { body: 180, rootY: -2, Spine: 14, Head: -18, UpperArmNear: -130, ForearmNear: -20, UpperArmFar: -175, ForearmFar: -5, ThighNear: -40, ShinNear: 45, ThighFar: 30, ShinFar: 35 }],
  ]),
  ceilingWire: clip('ceilingWire', 0.05, false, [
    [0, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArmNear: -150, UpperArmFar: -40, ForearmFar: -40, ThighNear: -12, ShinNear: 25, ThighFar: 14, ShinFar: 30 }],
    [1, { body: 180, rootY: -2, Spine: 10, Head: -12, UpperArmNear: -150, UpperArmFar: -95, ForearmFar: 0, ThighNear: -12, ShinNear: 25, ThighFar: 14, ShinFar: 30 }],
  ]),
  // ---------------- corners (t = corner progress) ----------------
  /** Ceiling -> wall: swing from hanging upside down to upright against the wall. */
  cornerCeilToWall: clip('cornerCeilToWall', 0.08, false, [
    [0, { body: -120, Spine: 20, Head: -10, UpperArmNear: 150, ForearmNear: -30, UpperArmFar: 120, ForearmFar: -30, ThighNear: -80, ShinNear: 110, ThighFar: -60, ShinFar: 120 }],
    [0.5, { body: -60, Spine: 10, Head: -4, UpperArmNear: 150, ForearmNear: -25, UpperArmFar: 110, ForearmFar: -30, ThighNear: -60, ShinNear: 100, ThighFar: -30, ShinFar: 110 }],
    [1, { body: 0, rootX: 3, Spine: -8, Head: 4, UpperArmNear: 150, ForearmNear: -105, UpperArmFar: 110, ForearmFar: -105, ThighNear: 38, ShinNear: 30, ThighFar: -15, ShinFar: 110 }],
  ]),
  /** Wall -> ceiling: tuck and roll under the block until hanging upside down. */
  cornerWallToCeil: clip('cornerWallToCeil', 0.08, false, [
    [0, { body: 60, rootY: -2, Spine: 20, Head: -10, UpperArmNear: -120, ForearmNear: -30, UpperArmFar: -150, ForearmFar: -20, ThighNear: -80, ShinNear: 110, ThighFar: -60, ShinFar: 120 }],
    [0.5, { body: 120, rootY: -2, Spine: 12, Head: -12, UpperArmNear: -140, ForearmNear: -20, UpperArmFar: -160, ForearmFar: -10, ThighNear: -40, ShinNear: 70, ThighFar: -10, ShinFar: 60 }],
    [1, { body: 180, rootY: -2, Spine: 6, Head: -12, UpperArmNear: -150, ForearmNear: -15, UpperArmFar: -165, ForearmFar: -10, ThighNear: -12, ShinNear: 25, ThighFar: 14, ShinFar: 30 }],
  ]),
  skid: clip('skid', 0.2, true, [
    [0, { Spine: -16, Head: 8, ThighNear: 25, ShinNear: 20, FootNear: -20, ThighFar: -45, ShinFar: 85, FootFar: -20, UpperArmNear: -55, ForearmNear: -30, UpperArmFar: -35, ForearmFar: -40, rootY: 5 }],
    [1, { Spine: -18, Head: 8, ThighNear: 28, ShinNear: 20, FootNear: -20, ThighFar: -45, ShinFar: 88, FootFar: -20, UpperArmNear: -60, ForearmNear: -30, UpperArmFar: -38, ForearmFar: -40, rootY: 6 }],
  ]),
  turn: clip('turn', 0.1, false, [
    [0, { Spine: -10, ThighNear: 20, ShinNear: 30, ThighFar: -30, ShinFar: 60, UpperArmNear: -40, UpperArmFar: 30, rootY: 4 }],
    [1, { Spine: 10, ThighNear: -25, ShinNear: 40, ThighFar: 20, ShinFar: 50, UpperArmNear: 20, UpperArmFar: -30, rootY: 1 }],
  ]),
  jumpStart: clip('jumpStart', 0.07, false, [
    [0, { ThighNear: -60, ShinNear: 100, FootNear: -30, ThighFar: -40, ShinFar: 95, FootFar: -40, Spine: 20, Head: -10, UpperArmNear: 30, UpperArmFar: 40, rootY: 8 }],
    [1, { ThighNear: -30, ShinNear: 20, FootNear: 20, ThighFar: 10, ShinFar: 15, FootFar: 25, Spine: 4, UpperArmNear: -90, UpperArmFar: 20, rootY: -2 }],
  ]),
  apex: clip('apex', 0.3, true, [
    [0, { ThighNear: -70, ShinNear: 95, FootNear: 20, ThighFar: -10, ShinFar: 80, FootFar: 25, UpperArmNear: -100, ForearmNear: -40, UpperArmFar: -20, ForearmFar: -50, Spine: 10, Head: -4 }],
    [1, { ThighNear: -72, ShinNear: 98, FootNear: 20, ThighFar: -12, ShinFar: 82, FootFar: 25, UpperArmNear: -104, ForearmNear: -40, UpperArmFar: -22, ForearmFar: -50, Spine: 10, Head: -4 }],
  ]),
  dashJump: clip('dashJump', 0.3, true, [
    [0, { Spine: 30, Head: -20, ThighNear: -85, ShinNear: 90, FootNear: 10, ThighFar: 45, ShinFar: 70, FootFar: 30, UpperArmNear: 65, ForearmNear: -30, UpperArmFar: 55, ForearmFar: -40, body: 6 }],
    [1, { Spine: 30, Head: -20, ThighNear: -88, ShinNear: 92, FootNear: 10, ThighFar: 48, ShinFar: 72, FootFar: 30, UpperArmNear: 70, ForearmNear: -30, UpperArmFar: 58, ForearmFar: -40, body: 6 }],
  ]),
  wallKick: clip('wallKick', 0.13, false, [
    [0, { ThighNear: -80, ShinNear: 100, FootNear: -20, ThighFar: 30, ShinFar: 20, FootFar: 10, Spine: -14, Head: 10, UpperArmNear: -150, ForearmNear: -10, UpperArmFar: 50, ForearmFar: -30, body: -10 }],
    [1, { ThighNear: -50, ShinNear: 60, FootNear: 10, ThighFar: 10, ShinFar: 40, FootFar: 20, Spine: 6, Head: -4, UpperArmNear: -130, ForearmNear: -20, UpperArmFar: 20, ForearmFar: -30 }],
  ]),
  wireFire: clip('wireFire', 0.05, false, [
    [0, { Spine: 4, UpperArmFar: -60, ForearmFar: -60, UpperArmNear: 30, ThighNear: -40, ShinNear: 60, ThighFar: 10, ShinFar: 50 }],
    [1, { Spine: 8, UpperArmFar: -95, ForearmFar: 0, UpperArmNear: 40, ForearmNear: -40, ThighNear: -40, ShinNear: 60, ThighFar: 10, ShinFar: 50 }],
  ]),
  wire: clip('wire', 0.2, true, [
    [0, { UpperArmFar: -160, ForearmFar: 0, UpperArmNear: 40, ForearmNear: -20, ThighNear: 10, ShinNear: 20, ThighFar: 25, ShinFar: 35, Spine: 0, Head: 0 }],
    [1, { UpperArmFar: -160, ForearmFar: 0, UpperArmNear: 45, ForearmNear: -20, ThighNear: 12, ShinNear: 25, ThighFar: 22, ShinFar: 30, Spine: 0, Head: 0 }],
  ]),
  wireArrive: clip('wireArrive', 0.15, false, [
    [0, { ThighNear: -80, ShinNear: 110, FootNear: -20, ThighFar: -50, ShinFar: 100, FootFar: -30, Spine: 24, Head: -14, UpperArmFar: -120, ForearmFar: -20, UpperArmNear: -40, rootY: 6 }],
    [1, { ThighNear: -30, ShinNear: 40, ThighFar: -10, ShinFar: 40, Spine: 8, UpperArmFar: -40, ForearmFar: -30, UpperArmNear: 10, rootY: 2 }],
  ]),
  wireSpin: clip('wireSpin', 0.25, true, [
    [0, { ThighNear: -70, ShinNear: 100, ThighFar: -60, ShinFar: 100, Spine: 20, Head: -10, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: -90, ForearmNear: 0, body: 0 }],
    [0.5, { ThighNear: -75, ShinNear: 105, ThighFar: -55, ShinFar: 95, Spine: 22, Head: -10, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: -90, ForearmNear: 0, body: 180 }],
    [1, { ThighNear: -70, ShinNear: 100, ThighFar: -60, ShinFar: 100, Spine: 20, Head: -10, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: -90, ForearmNear: 0, body: 360 }],
  ]),
  hurt: clip('hurt', 0.3, false, [
    [0, { Spine: -28, Head: -25, UpperArmNear: 60, ForearmNear: -30, UpperArmFar: -50, ForearmFar: -40, ThighNear: -30, ShinNear: 40, ThighFar: 20, ShinFar: 30 }],
    [1, { Spine: -18, Head: -12, UpperArmNear: 40, ForearmNear: -40, UpperArmFar: -30, ForearmFar: -50, ThighNear: -25, ShinNear: 45, ThighFar: 15, ShinFar: 40 }],
  ]),
  dead: clip('dead', 0.6, false, [
    [0, { Spine: -20, Head: -20, UpperArmNear: 60, UpperArmFar: -40, ThighNear: -30, ShinNear: 60, ThighFar: 10, ShinFar: 50, body: -20, rootY: 0 }],
    [1, { Spine: -5, Head: -10, UpperArmNear: 100, ForearmNear: -20, UpperArmFar: 120, ForearmFar: -10, ThighNear: -10, ShinNear: 20, ThighFar: 5, ShinFar: 10, FootNear: 30, FootFar: 30, body: -90, rootY: 22 }],
  ]),
  assassinate: clip('assassinate', 0.5, false, [
    [0, { Spine: 10, UpperArmNear: -150, ForearmNear: -20, UpperArmFar: -150, ForearmFar: -20, ThighNear: -40, ShinNear: 60, ThighFar: 20, ShinFar: 50, rootY: 2 }],
    [0.4, { Spine: 45, Head: -30, UpperArmNear: -80, ForearmNear: 0, UpperArmFar: -60, ForearmFar: 10, ThighNear: -80, ShinNear: 90, ThighFar: 40, ShinFar: 40, rootY: 8 }],
    [1, { Spine: 30, Head: -20, UpperArmNear: -40, ForearmNear: -40, UpperArmFar: 30, ForearmFar: -20, ThighNear: -60, ShinNear: 80, ThighFar: 30, ShinFar: 50, rootY: 6 }],
  ]),

  // ---------------- upper-body combat overlays (t = attack progress) ----------------
  slash1: clip('slash1', 1, false, [
    [0, { Spine: -10, Head: 4, UpperArmFar: -160, ForearmFar: -30, UpperArmNear: 20, ForearmNear: -40 }],
    [0.3, { Spine: 18, Head: -6, UpperArmFar: -70, ForearmFar: -5, UpperArmNear: 40, ForearmNear: -30 }],
    [1, { Spine: 16, Head: -4, UpperArmFar: 15, ForearmFar: -20, UpperArmNear: 30, ForearmNear: -40 }],
  ]),
  slash2: clip('slash2', 1, false, [
    [0, { Spine: 8, UpperArmFar: 70, ForearmFar: -90, UpperArmNear: -30, ForearmNear: -40 }],
    [0.35, { Spine: 22, Head: -8, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: 30, ForearmNear: -40 }],
    [1, { Spine: 20, Head: -6, UpperArmFar: -110, ForearmFar: -10, UpperArmNear: 40, ForearmNear: -40 }],
  ]),
  slash3: clip('slash3', 1, false, [
    [0, { Spine: 24, Head: -6, UpperArmFar: 40, ForearmFar: -30, UpperArmNear: -20, ForearmNear: -40 }],
    [0.35, { Spine: -12, Head: 6, UpperArmFar: -175, ForearmFar: 0, UpperArmNear: 40, ForearmNear: -30 }],
    [1, { Spine: -10, Head: 4, UpperArmFar: -165, ForearmFar: -10, UpperArmNear: 40, ForearmNear: -30 }],
  ]),
  /** Sword slash on a wall (lower body keeps the wall pose). */
  wallSlash: clip('wallSlash', 1, false, [
    [0, { Spine: -14, Head: 4, UpperArmFar: 130, ForearmFar: -30 }],
    [0.3, { Spine: 14, Head: -6, UpperArmFar: -100, ForearmFar: -5 }],
    [1, { Spine: 10, Head: -4, UpperArmFar: -50, ForearmFar: -20 }],
  ]),
  /** Sword slash hanging from the ceiling (in the upright authoring frame; the body is flipped). */
  ceilingSlash: clip('ceilingSlash', 1, false, [
    [0, { Spine: 10, UpperArmFar: -175, ForearmFar: -20 }],
    [0.3, { Spine: -10, UpperArmFar: -70, ForearmFar: 0 }],
    [1, { Spine: -6, UpperArmFar: -20, ForearmFar: -20 }],
  ]),
  airSlash: clip('airSlash', 1, false, [
    [0, { UpperArmFar: -150, ForearmFar: -10, UpperArmNear: -40, Spine: 10, body: 0 }],
    [0.5, { UpperArmFar: -90, ForearmFar: 0, UpperArmNear: 40, Spine: 25, body: 180 }],
    [1, { UpperArmFar: -60, ForearmFar: -10, UpperArmNear: 40, Spine: 15, body: 360 }],
  ]),
  dashSlash: clip('dashSlash', 1, false, [
    [0, { Spine: 30, UpperArmFar: 60, ForearmFar: -30, UpperArmNear: 50 }],
    [0.3, { Spine: 38, Head: -20, UpperArmFar: -95, ForearmFar: 0, UpperArmNear: 70, ForearmNear: -20 }],
    [1, { Spine: 30, Head: -15, UpperArmFar: -95, ForearmFar: -5, UpperArmNear: 60, ForearmNear: -20 }],
  ]),
  charge: clip('charge', 0.4, true, [
    [0, { Spine: -8, UpperArmFar: 135, ForearmFar: -50, UpperArmNear: -70, ForearmNear: -60 }],
    [0.5, { Spine: -10, UpperArmFar: 140, ForearmFar: -55, UpperArmNear: -72, ForearmNear: -62 }],
    [1, { Spine: -8, UpperArmFar: 135, ForearmFar: -50, UpperArmNear: -70, ForearmNear: -60 }],
  ]),
  chargeSlash: clip('chargeSlash', 1, false, [
    [0, { Spine: -14, UpperArmFar: -175, ForearmFar: -10, UpperArmNear: -170, ForearmNear: -10 }],
    [0.3, { Spine: 30, Head: -10, UpperArmFar: -60, ForearmFar: 0, UpperArmNear: -50, ForearmNear: 0 }],
    [1, { Spine: 26, Head: -8, UpperArmFar: 20, ForearmFar: -10, UpperArmNear: 25, ForearmNear: -10 }],
  ]),
  whip: clip('whip', 1, false, [
    [0, { Spine: -6, UpperArmFar: -170, ForearmFar: -40 }],
    [0.35, { Spine: 14, UpperArmFar: -80, ForearmFar: 0 }],
    [1, { Spine: 10, UpperArmFar: -40, ForearmFar: -30 }],
  ]),
  spear: clip('spear', 1, false, [
    [0, { Spine: 0, UpperArmFar: 50, ForearmFar: -100, UpperArmNear: 30, ForearmNear: -90 }],
    [0.3, { Spine: 22, Head: -10, UpperArmFar: -85, ForearmFar: 0, UpperArmNear: -75, ForearmNear: -5 }],
    [1, { Spine: 18, Head: -8, UpperArmFar: -80, ForearmFar: -10, UpperArmNear: -70, ForearmNear: -10 }],
  ]),
  needle: clip('needle', 1, false, [
    [0, { UpperArmFar: -150, ForearmFar: -60 }],
    [0.3, { UpperArmFar: -95, ForearmFar: 0 }],
    [1, { UpperArmFar: -90, ForearmFar: -10 }],
  ]),
  chargeFull: clip('chargeFull', 0.33, true, [
    [0, { Spine: -10, UpperArmFar: 145, ForearmFar: -45, UpperArmNear: -80, ForearmNear: -50 }],
    [0.5, { Spine: -12, UpperArmFar: 150, ForearmFar: -50, UpperArmNear: -84, ForearmNear: -54 }],
    [1, { Spine: -10, UpperArmFar: 145, ForearmFar: -45, UpperArmNear: -80, ForearmNear: -50 }],
  ]),
  whip2: clip('whip2', 1, false, [
    [0, { Spine: 10, UpperArmFar: 40, ForearmFar: -60 }],
    [0.35, { Spine: -10, Head: 6, UpperArmFar: -160, ForearmFar: 0 }],
    [1, { Spine: -6, UpperArmFar: -150, ForearmFar: -20 }],
  ]),
  whipSpin: clip('whipSpin', 1, false, [
    [0, { Spine: 0, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: 40, body: 0 }],
    [0.5, { Spine: 6, UpperArmFar: -90, ForearmFar: 0, UpperArmNear: 40, body: 360 }],
    [1, { Spine: 4, UpperArmFar: -80, ForearmFar: -10, UpperArmNear: 40, body: 720 }],
  ]),
  spearAir: clip('spearAir', 1, false, [
    [0, { Spine: 0, UpperArmFar: 20, ForearmFar: -110, UpperArmNear: 10, ForearmNear: -100 }],
    [0.3, { Spine: 24, Head: -12, UpperArmFar: -55, ForearmFar: 0, UpperArmNear: -45, ForearmNear: -5 }],
    [1, { Spine: 20, Head: -10, UpperArmFar: -50, ForearmFar: -10, UpperArmNear: -40, ForearmNear: -10 }],
  ]),
  spearCharge: clip('spearCharge', 1, false, [
    [0, { Spine: -6, UpperArmFar: 60, ForearmFar: -110, UpperArmNear: 40, ForearmNear: -100 }],
    [0.15, { Spine: 34, Head: -18, UpperArmFar: -88, ForearmFar: 0, UpperArmNear: -80, ForearmNear: 0 }],
    [1, { Spine: 30, Head: -16, UpperArmFar: -85, ForearmFar: -5, UpperArmNear: -78, ForearmNear: -5 }],
  ]),
  bindCharge: clip('bindCharge', 1, false, [
    [0, { Spine: 14, UpperArmNear: 30, ForearmNear: -100, UpperArmFar: 30, ForearmFar: -100 }],
    [0.3, { Spine: -14, Head: 8, UpperArmNear: -150, ForearmNear: 0, UpperArmFar: -150, ForearmFar: 0 }],
    [1, { Spine: -8, Head: 4, UpperArmNear: -120, ForearmNear: -20, UpperArmFar: -120, ForearmFar: -20 }],
  ]),
  bind: clip('bind', 1, false, [
    [0, { Spine: 6, UpperArmNear: -90, ForearmNear: -10, UpperArmFar: -110, ForearmFar: -10 }],
    [1, { Spine: 10, UpperArmNear: -90, ForearmNear: 0, UpperArmFar: -100, ForearmFar: -20 }],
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
