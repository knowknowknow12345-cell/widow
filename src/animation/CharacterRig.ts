import { Transform2D } from '../math/Transform2D';
import { Bone, BONE_NAMES, type BoneName } from './Bone';
import type { SocketName } from '../thread/ThreadTypes';

const D = Math.PI / 180;

/**
 * 2D hierarchical rig for the heroine (~62px tall). Rig space: origin at the
 * feet, +x = facing direction, y down. Facing / world placement is applied
 * only when converting to world space, so poses are authored once.
 */
export class CharacterRig {
  readonly bones = new Map<BoneName, Bone>();
  readonly root: Bone;
  /** Extra whole-body rotation about the pelvis (swing, wire, flips) and root offset. */
  bodyRotation = 0;
  rootOffsetX = 0;
  rootOffsetY = 0;
  static readonly PELVIS_HEIGHT = 26;

  constructor() {
    const b = (name: BoneName, parent: BoneName | null, x: number, y: number, restDeg: number, len: number,
      part: Bone['part'], z: number) => {
      const bone = new Bone(name, parent ? this.bones.get(parent)! : null, x, y, restDeg * D, len, part, z);
      this.bones.set(name, bone);
      return bone;
    };
    // Rest pose: standing, facing +x. Angles are local (relative to parent).
    this.root = b('Root', null, 0, 0, 0, 0, null, 0);
    b('Pelvis', 'Root', 0, -CharacterRig.PELVIS_HEIGHT, -90, 4, 'pelvis', 5); // points up
    b('Spine', 'Pelvis', 4, 0, 0, 13, 'torso', 6);
    b('Head', 'Spine', 13, 0, 0, 15, 'head', 8);
    b('Ponytail_01', 'Head', 12, -6, 225, 7, 'ponytail', 1);
    b('Ponytail_02', 'Ponytail_01', 7, 0, 0, 7, 'ponytail', 1);
    b('Ponytail_03', 'Ponytail_02', 7, 0, 0, 6, 'ponytail', 1);
    // R = far side (behind body), L = near side (towards the viewer when facing right)
    b('UpperArm_R', 'Spine', 12, 0, 180, 9, 'upperArm', 2);
    b('Forearm_R', 'UpperArm_R', 9, 0, 0, 7, 'forearm', 2);
    b('Hand_R', 'Forearm_R', 7, 0, 0, 4, 'hand', 2);
    b('Thigh_R', 'Pelvis', 0, -1, 180, 13, 'thigh', 3);
    b('Shin_R', 'Thigh_R', 13, 0, 0, 12, 'shin', 3);
    b('Foot_R', 'Shin_R', 12, 0, -90, 5, 'foot', 3);
    b('Thigh_L', 'Pelvis', 0, 1, 180, 13, 'thigh', 4);
    b('Shin_L', 'Thigh_L', 13, 0, 0, 12, 'shin', 4);
    b('Foot_L', 'Shin_L', 12, 0, -90, 5, 'foot', 4);
    b('UpperArm_L', 'Spine', 12, 0, 180, 9, 'upperArm', 9);
    b('Forearm_L', 'UpperArm_L', 9, 0, 0, 7, 'forearm', 9);
    b('Hand_L', 'Forearm_L', 7, 0, 0, 4, 'hand', 9);
    this.update();
  }

  bone(name: BoneName): Bone { return this.bones.get(name)!; }

  resetPose(): void {
    for (const b of this.bones.values()) b.angle = 0;
    this.bodyRotation = 0;
    this.rootOffsetX = 0;
    this.rootOffsetY = 0;
  }

  /** Recompute rig-space transforms top-down (parent before child). */
  update(): void {
    const ph = CharacterRig.PELVIS_HEIGHT;
    // rotate the whole body around the pelvis, then apply root offset
    const base = Transform2D.fromTRS(this.rootOffsetX, this.rootOffsetY - ph, this.bodyRotation)
      .multiply(Transform2D.fromTRS(0, ph, 0));
    this.root.world = base;
    const visit = (bone: Bone) => {
      for (const c of bone.children) {
        c.world = bone.world.multiply(Transform2D.fromTRS(c.localX, c.localY, c.localRotation));
        visit(c);
      }
    };
    visit(this.root);
  }

  /** Bones sorted by draw order. */
  drawOrder(): Bone[] {
    return [...this.bones.values()].filter((b) => b.part).sort((a, b) => a.z - b.z);
  }

  /** Rig-space socket positions for thread emission. */
  socket(name: SocketName): { x: number; y: number } {
    switch (name) {
      case 'handL': return this.bone('Hand_L').pointAt(3);
      case 'handR': return this.bone('Hand_R').pointAt(3);
      case 'back': return this.bone('Spine').pointAt(9, -6);
      case 'shoulder': return this.bone('Spine').pointAt(12, 0);
      case 'torso': return this.bone('Spine').pointAt(6, 0);
      case 'foot': return this.bone('Foot_L').pointAt(2);
    }
  }

  /** Rig space -> world space for a character with feet at (fx, fy) facing `facing`. */
  static toWorld(p: { x: number; y: number }, fx: number, fy: number, facing: number): { x: number; y: number } {
    return { x: fx + p.x * facing, y: fy + p.y };
  }

  static toRig(p: { x: number; y: number }, fx: number, fy: number, facing: number): { x: number; y: number } {
    return { x: (p.x - fx) * facing, y: p.y - fy };
  }

  /**
   * Analytic two-bone IK in rig space: aims `upper`+`lower` (+hand) at target.
   * `bendSign` picks which way the elbow bends.
   */
  solveTwoBoneIK(upperName: BoneName, lowerName: BoneName, target: { x: number; y: number }, bendSign = 1, weight = 1): void {
    const upper = this.bone(upperName), lower = this.bone(lowerName);
    this.update();
    const sx = upper.worldX, sy = upper.worldY;
    const a = upper.length;
    const hand = lower.children[0];
    const b = lower.length + (hand ? hand.length : 0);
    let dx = target.x - sx, dy = target.y - sy;
    let d = Math.hypot(dx, dy);
    if (d < 1e-4) { dx = 1; dy = 0; d = 1; }
    const dc = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
    const theta = Math.atan2(dy, dx);
    const cosA = (a * a + dc * dc - b * b) / (2 * a * dc);
    const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const upperWorld = theta - bendSign * alpha;
    const ex = sx + Math.cos(upperWorld) * a, ey = sy + Math.sin(upperWorld) * a;
    const lowerWorld = Math.atan2(sy + Math.sin(theta) * dc - ey, sx + Math.cos(theta) * dc - ex);
    const parentWorld = upper.parent!.worldRotation;
    const blend = (cur: number, want: number) => cur + wrap(want - cur) * weight;
    upper.angle = blend(upper.angle, wrap(upperWorld - parentWorld - upper.restAngle));
    lower.angle = blend(lower.angle, wrap(lowerWorld - upperWorld - lower.restAngle));
    if (hand) hand.angle = blend(hand.angle, 0);
    this.update();
  }

  static readonly ALL: readonly BoneName[] = BONE_NAMES;
}

function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}
