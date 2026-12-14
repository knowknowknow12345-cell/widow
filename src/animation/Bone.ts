import { Transform2D } from '../math/Transform2D';

export const BONE_NAMES = [
  'Root', 'Pelvis', 'Spine', 'Head', 'Ponytail_01', 'Ponytail_02', 'Ponytail_03',
  'UpperArm_L', 'Forearm_L', 'Hand_L', 'UpperArm_R', 'Forearm_R', 'Hand_R',
  'Thigh_L', 'Shin_L', 'Foot_L', 'Thigh_R', 'Shin_R', 'Foot_R',
] as const;
export type BoneName = (typeof BONE_NAMES)[number];

/** Which visual part is attached to a bone (lets each part be swapped for sprites later). */
export type PartName =
  | 'pelvis' | 'torso' | 'head' | 'ponytail' | 'upperArm' | 'forearm' | 'hand'
  | 'thigh' | 'shin' | 'foot';

/**
 * A joint in the hierarchy. Each bone extends along its local +x axis by `length`.
 * World (rig space) transform = parent.world * T(localX, localY) * R(rest + angle).
 */
export class Bone {
  children: Bone[] = [];
  /** Animated rotation delta from rest (radians). */
  angle = 0;
  /** Rig-space transform, recomputed by CharacterRig.update(). */
  world = Transform2D.identity();

  constructor(
    public readonly name: BoneName,
    public readonly parent: Bone | null,
    public localX: number,
    public localY: number,
    public restAngle: number,
    public length: number,
    public part: PartName | null,
    /** Render order (higher = in front). */
    public z: number,
  ) {
    parent?.children.push(this);
  }

  get localRotation(): number { return this.restAngle + this.angle; }

  /** Rig-space position of the joint. */
  get worldX(): number { return this.world.e; }
  get worldY(): number { return this.world.f; }
  get worldRotation(): number { return this.world.rotation(); }

  /** Rig-space point at distance `along` the bone (and `side` across it). */
  pointAt(along: number, side = 0): { x: number; y: number } {
    return this.world.apply(along, side);
  }
}
