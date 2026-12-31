import { Transform2D } from '../math/Transform2D';

/**
 * Joint names of the protagonist rig (hierarchy and rest pose live in
 * assets/characters/protagonist/rig.json). Near / Far = camera-near / far side;
 * facing left mirrors the whole rig, so the names never swap.
 */
export const BONE_NAMES = [
  'Root', 'Pelvis', 'Spine', 'Torso', 'Bust', 'JacketNear', 'JacketTailNear', 'JacketFar', 'JacketTailFar',
  'Neck', 'Head', 'Eyes', 'Eyebrows', 'Mouth', 'FrontHair', 'PonytailRoot', 'PonytailMiddle', 'PonytailTip',
  'ShoulderNear', 'UpperArmNear', 'ForearmNear', 'HandNear', 'ShoulderFar', 'UpperArmFar', 'ForearmFar', 'HandFar',
  'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar',
] as const;
/** Joints only a scene character's own rig has (정보상: hat, loose coat with an empty sleeve, strap). */
export const SCENE_BONES = ['Hat', 'HairNear', 'HairFar', 'CoatBack', 'CoatNear', 'CoatFar', 'Sleeve', 'Strap', 'Tie'] as const;
/** Joints only one look of the heroine has (loose hair of the past: the lower end of the mass, a lock on either side of the face). */
export const LOOK_BONES = ['HairTip', 'HairSideNear', 'HairSideFar'] as const;
export type BoneName = (typeof BONE_NAMES)[number] | (typeof SCENE_BONES)[number] | (typeof LOOK_BONES)[number];

/**
 * A joint in the hierarchy. Each bone extends along its local +x axis by `length`.
 * World (rig space) transform = parent.world * T(localX, localY) * R(rest + angle).
 */
export class Bone {
  children: Bone[] = [];
  /** Animated rotation delta from rest (radians). */
  angle = 0;
  /** Extra translation in the parent frame (secondary motion: bust / jacket). */
  offsetX = 0;
  offsetY = 0;
  /** Rig-space transform, recomputed by CharacterRig.update(). */
  world = Transform2D.identity();
  /** Rig-space transform in the rest pose (parts are authored against it). */
  restWorld = Transform2D.identity();

  constructor(
    public readonly name: BoneName,
    public readonly parent: Bone | null,
    public localX: number,
    public localY: number,
    public restAngle: number,
    public length: number,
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
