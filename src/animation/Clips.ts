import type { BoneName } from './Bone';

import animJson from '../../assets/characters/protagonist/animations.json';

/**
 * Keyframe animation data (assets/characters/protagonist/animations.json). Angles are DEGREES relative to the rest pose,
 * authored for a character facing +x (positive = clockwise on screen:
 * limbs swing backward, spine leans forward, shin bends the knee).
 * rootY moves the body down (+) / up (-); rootX forward (+) / back (-);
 * body rotates the whole body. handX / handY (attacks): the far hand is put there by IK, px from the feet, y up is minus.
 */
export type Pose = Partial<Record<BoneName, number>> & { rootX?: number; rootY?: number; body?: number; handX?: number; handY?: number };

/**
 * Per-key extras ("키 포즈 데이터화"). Step values: the key at or before the sample time wins
 * (draw order, part visibility and the face switch at the key, they are not interpolated).
 * - order: part z overrides (merged over the clip's `order`)
 * - hide: parts hidden from this key on (e.g. the hands slid into the trouser pockets in a dash)
 * - face: expression from this key on
 * - free: limbs the wall / ceiling IK leaves alone (one hand holds the surface, the other is free)
 * - weapon: weapon held in the far hand (the thread sword sprite's per-key data):
 *   angle (swordAngle: deg, relative to the forearm; 0 = along it), dx/dy (handX/handY: px offset of
 *   the grip from the hand socket, along / across the forearm), len (swordScale), hide (swordVisible
 *   false), level (spear, gun: own direction in deg, 0 = straight ahead, whatever the arm does) and layer (swordRenderLayer: 'front' over the body, the default, or 'back' under it)
 */
export interface KeyExtras {
  order?: Record<string, number>;
  hide?: string[];
  face?: string;
  weapon?: { angle?: number; dx?: number; dy?: number; len?: number; hide?: boolean; layer?: 'front' | 'back'; level?: number };
  /** limbs NOT planted on the wall / ceiling by the surface IK at this key (e.g. the free hand) */
  free?: ('armNear' | 'armFar' | 'legNear' | 'legFar')[];
}

export interface Keyframe { t: number; pose: Pose; extras?: KeyExtras }

/** Clip event (clip time 0..1): documents / drives what happens at that pose (see Clip.events). */
export interface ClipEvent { t: number; type: 'hit' | 'projectile' | 'effect' | 'groundImpact' | 'footstep'; note?: string }

export interface Clip {
  name: string;
  /** dynamic draw order while this clip plays (part name -> z) */
  order?: Record<string, number>;
  /** facial expression requested by the clip (expressions.json) */
  face?: string;
  /**
   * Combat overlay only: the clip drives the WHOLE body (legs, pelvis, rootX/rootY, hair and
   * coat base angles), not just the upper body. Ignored on walls, ceilings and the wire.
   */
  full?: boolean;
  /**
   * Combat overlay only: clip time (0..1) of the hit pose. The attack's frame data maps its
   * active-start frame onto this time, so the swing reaches the hit exactly when the hitbox and
   * the slash effect appear (attack speed changes keep the sync).
   */
  impact?: number;
  /**
   * Events on the clip's timeline. Attack events (hit / projectile / effect / groundImpact) sit at
   * `impact`, the time the attack's frame data maps onto its active start, so the game logic
   * (AttackData frames) and the pose stay together; tests check that they match.
   */
  events?: ClipEvent[];
  /** seconds per loop / play-through */
  duration: number;
  loop: boolean;
  keys: Keyframe[];
}

export const LOWER_BONES: readonly BoneName[] = ['Pelvis', 'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar'];
export const UPPER_BONES: readonly BoneName[] = ['Spine', 'Head', 'UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar'];
/**
 * Hair and coat: clips may author a base angle (e.g. the ponytail streaming back in a dash);
 * the secondary springs then move around that pose.
 */
export const SECONDARY_BONES: readonly BoneName[] = ['PonytailRoot', 'PonytailMiddle', 'PonytailTip', 'JacketNear', 'JacketTailNear', 'JacketFar', 'JacketTailFar'];

interface ClipJson {
  duration: number; loop: boolean; full?: boolean; impact?: number; order?: Record<string, number>; face?: string;
  events?: ClipEvent[]; keys: ([number, Pose] | [number, Pose, KeyExtras])[];
}

/** JSON form of one clip (animations.json and the pose editor's export / import). */
export function clipFromJson(name: string, c: ClipJson): Clip {
  return {
    name, duration: c.duration, loop: c.loop, full: c.full, impact: c.impact, order: c.order, face: c.face, events: c.events,
    keys: c.keys.map(([t, pose, extras]) => (extras ? { t, pose, extras } : { t, pose })),
  };
}

export function clipToJson(c: Clip): ClipJson {
  const out: ClipJson = { duration: c.duration, loop: c.loop, keys: c.keys.map((k) => (k.extras ? [k.t, k.pose, k.extras] : [k.t, k.pose])) };
  if (c.full) out.full = true;
  if (c.impact !== undefined) out.impact = c.impact;
  if (c.order) out.order = c.order;
  if (c.face) out.face = c.face;
  if (c.events) out.events = c.events;
  return out;
}
export type { ClipJson };

/** All clips, loaded from animations.json (names are the keys). */
export const CLIPS: Record<string, Clip> = Object.fromEntries(
  Object.entries((animJson as unknown as { clips: Record<string, ClipJson> }).clips).map(([name, c]) => [name, clipFromJson(name, c)]),
);

/** Index of the key at or before clip time u. */
export function keyIndexAt(c: Clip, u: number): number {
  let k = 0;
  while (k < c.keys.length - 1 && c.keys[k + 1].t <= u + 1e-9) k++;
  return k;
}

/** Step extras at clip time u (the key at or before u). */
export function sampleExtras(c: Clip, u: number): KeyExtras | undefined {
  return c.keys[keyIndexAt(c, u)].extras;
}

/**
 * Clip time of an attack overlay: frames before the active start map onto 0..impact and the rest
 * onto impact..1, so the clip's hit pose lands on the frame the hitbox appears.
 * `t` = frame / total frames, `startupT` = startup / total frames.
 */
export function attackClipTime(c: Clip, t: number, startupT?: number): number {
  if (c.impact === undefined || startupT === undefined) return t;
  const im = c.impact;
  if (startupT <= 0) return im + t * (1 - im);
  if (t < startupT) return (t / startupT) * im;
  return im + ((t - startupT) / Math.max(1e-6, 1 - startupT)) * (1 - im);
}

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
