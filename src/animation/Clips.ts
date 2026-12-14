import type { BoneName } from './Bone';

import animJson from '../../assets/characters/protagonist/animations.json';

/**
 * Keyframe animation data (assets/characters/protagonist/animations.json). Angles are DEGREES relative to the rest pose,
 * authored for a character facing +x (positive = clockwise on screen:
 * limbs swing backward, spine leans forward, shin bends the knee).
 * rootY moves the body down (+) / up (-); rootX forward (+) / back (-);
 * body rotates the whole body.
 */
export type Pose = Partial<Record<BoneName, number>> & { rootX?: number; rootY?: number; body?: number };

export interface Keyframe { t: number; pose: Pose }

export interface Clip {
  name: string;
  /** dynamic draw order while this clip plays (part name -> z) */
  order?: Record<string, number>;
  /** facial expression requested by the clip (expressions.json) */
  face?: string;
  /** seconds per loop / play-through */
  duration: number;
  loop: boolean;
  keys: Keyframe[];
}

export const LOWER_BONES: readonly BoneName[] = ['Pelvis', 'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar'];
export const UPPER_BONES: readonly BoneName[] = ['Spine', 'Head', 'UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar'];

interface ClipJson { duration: number; loop: boolean; order?: Record<string, number>; face?: string; keys: [number, Pose][] }

/** All clips, loaded from animations.json (names are the keys). */
export const CLIPS: Record<string, Clip> = Object.fromEntries(
  Object.entries((animJson as unknown as { clips: Record<string, ClipJson> }).clips).map(([name, c]) => [
    name,
    { name, duration: c.duration, loop: c.loop, order: c.order, face: c.face, keys: c.keys.map(([t, pose]) => ({ t, pose })) },
  ]),
);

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
