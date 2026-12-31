import { Transform2D } from '../math/Transform2D';
import { Bone, BONE_NAMES, LOOK_BONES, SCENE_BONES, type BoneName } from './Bone';
import type { SocketName } from '../thread/ThreadTypes';
import rigJson from '../../assets/characters/protagonist/rig.json';

const D = Math.PI / 180;

export interface RigBoneDef { name: string; parent: string | null; x: number; y: number; angle: number; length: number }
export interface RigPartDef { name: string; image: string; bone: string; x: number; y: number; z: number; visible?: boolean }
export interface RigData { version: number; height: number; headHeight: number; headTop: number; chinY: number; reference?: { image: string; x: number; y: number }; bones: RigBoneDef[]; parts: RigPartDef[] }

export const RIG_DATA = rigJson as unknown as RigData;

/** A sprite attached to a bone. Debug overrides (offset / rotation / scale / z / visible) are live-editable. */
export class RigPart {
  /** part top-left frame relative to the bone, from the rest pose */
  readonly local: Transform2D;
  offsetX = 0;
  offsetY = 0;
  rotation = 0;
  scale = 1;
  /** dynamic draw order (animations may override `zOverride`) */
  zOverride: number | null = null;
  visible: boolean;
  /** hidden by the current key (KeyExtras.hide), e.g. a hand slid into a pocket; reset every frame */
  clipHidden = false;

  constructor(readonly def: RigPartDef, readonly bone: Bone) {
    this.local = bone.restWorld.invert().multiply(Transform2D.fromTRS(def.x, def.y, 0));
    this.visible = def.visible ?? true;
  }

  get name(): string { return this.def.name; }
  /** image swap (expressions: mouth shapes) */
  imageOverride: string | null = null;
  get image(): string { return this.imageOverride ?? this.def.image; }
  get z(): number { return this.zOverride ?? this.def.z; }

  /** Rig-space transform of the part's top-left pixel frame. */
  transform(): Transform2D {
    let t = this.bone.world.multiply(this.local);
    if (this.offsetX || this.offsetY || this.rotation || this.scale !== 1) {
      t = this.bone.world.multiply(Transform2D.fromTRS(this.offsetX, this.offsetY, this.rotation, this.scale, this.scale)).multiply(this.local);
    }
    return t;
  }
}

/**
 * Data-driven 2D hierarchical rig for the heroine (64px tall, 4 heads).
 * Rig space: origin at the feet, +x = facing direction, y down. Hierarchy,
 * joint positions (pivots), rest angles, parts and draw order come from rig.json.
 * Facing / world placement is applied only when converting to world space,
 * so poses are authored once and mirrored as a whole.
 */
export class CharacterRig {
  readonly bones = new Map<BoneName, Bone>();
  readonly root: Bone;
  readonly parts: RigPart[] = [];
  /** Extra whole-body rotation about the pelvis (wire, spin, flips) and root offset. */
  bodyRotation = 0;
  rootOffsetX = 0;
  rootOffsetY = 0;
  static readonly PELVIS_HEIGHT = -(RIG_DATA.bones.find((b) => b.name === 'Pelvis')?.y ?? -26);
  static readonly HEIGHT = RIG_DATA.height;

  /** `required`: joints the rig must have (a scene character brings its own list). */
  constructor(data: RigData = RIG_DATA, required: readonly BoneName[] = BONE_NAMES) {
    for (const d of data.bones) {
      if (![...BONE_NAMES, ...SCENE_BONES, ...LOOK_BONES].includes(d.name as BoneName)) throw new Error(`rig.json: unknown bone ${d.name}`);
      const parent = d.parent ? this.bones.get(d.parent as BoneName) : null;
      if (d.parent && !parent) throw new Error(`rig.json: parent ${d.parent} must come before ${d.name}`);
      const bone = new Bone(d.name as BoneName, parent ?? null, 0, 0, 0, 0);
      this.bones.set(bone.name, bone);
    }
    for (const n of required) if (!this.bones.has(n)) throw new Error(`rig.json: missing bone ${n}`);
    this.root = this.bones.get('Root')!;
    this.dress(data);
  }

  /**
   * Take the rest pose and the parts of `data` (the same joints): at first, and when a figure changes its look. The
   * bones stay the same objects and keep the pose they are in, so clips, springs and IK go on where they were. Joints of
   * one look only (LOOK_BONES, at the ends of the tree) come and go with it.
   */
  dress(data: RigData): void {
    const own = (n: string) => (LOOK_BONES as readonly string[]).includes(n);
    for (const b of [...this.bones.values()]) if (own(b.name) && !data.bones.some((d) => d.name === b.name)) {
      b.parent!.children.splice(b.parent!.children.indexOf(b), 1);
      this.bones.delete(b.name);
    }
    for (const d of data.bones) if (own(d.name) && !this.bones.has(d.name as BoneName)) this.bones.set(d.name as BoneName, new Bone(d.name as BoneName, this.bones.get(d.parent as BoneName)!, 0, 0, 0, 0));
    if (data.bones.length !== this.bones.size || data.bones.some((d) => (this.bones.get(d.name as BoneName)?.parent?.name ?? null) !== d.parent)) throw new Error('rig.json: a look must have the same joints');
    const pose = [...this.bones.values()].map((b) => [b.angle, b.offsetX, b.offsetY] as const);
    const body = [this.bodyRotation, this.rootOffsetX, this.rootOffsetY] as const;
    const restAbs = new Map<string, Transform2D>();
    for (const d of data.bones) {
      const bone = this.bones.get(d.name as BoneName)!;
      restAbs.set(d.name, Transform2D.fromTRS(d.x, d.y, d.angle * D));
      // convert absolute rest joint -> local (relative to parent rest)
      let lx = d.x, ly = d.y, lr = d.angle * D;
      if (bone.parent) {
        const pAbs = restAbs.get(bone.parent.name)!;
        const p = pAbs.invert().apply(d.x, d.y);
        lx = p.x; ly = p.y;
        lr = d.angle * D - pAbs.rotation();
      }
      bone.localX = lx; bone.localY = ly; bone.restAngle = lr; bone.length = d.length;
    }
    this.resetPose();
    this.update();
    for (const b of this.bones.values()) b.restWorld = b.world;
    this.parts.length = 0;
    for (const p of data.parts) {
      const bone = this.bones.get(p.bone as BoneName);
      if (!bone) throw new Error(`rig.json: part ${p.name} on unknown bone ${p.bone}`);
      this.parts.push(new RigPart(p, bone));
    }
    [...this.bones.values()].forEach((b, i) => { [b.angle, b.offsetX, b.offsetY] = pose[i]; });
    [this.bodyRotation, this.rootOffsetX, this.rootOffsetY] = body;
    this.update();
  }

  bone(name: BoneName): Bone { return this.bones.get(name)!; }
  part(name: string): RigPart | undefined { return this.parts.find((p) => p.name === name); }

  resetPose(): void {
    for (const b of this.bones.values()) { b.angle = 0; b.offsetX = 0; b.offsetY = 0; }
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
        c.world = bone.world.multiply(Transform2D.fromTRS(c.localX + c.offsetX, c.localY + c.offsetY, c.localRotation));
        visit(c);
      }
    };
    visit(this.root);
  }

  /** Skeleton bones (with a length) for debug drawing. */
  drawOrder(): Bone[] {
    return [...this.bones.values()].filter((b) => b.length > 0);
  }

  /** Visible parts sorted by (dynamic) draw order, back to front. */
  partsInDrawOrder(): RigPart[] {
    return this.parts.filter((p) => p.visible && !p.clipHidden).sort((a, b) => a.z - b.z);
  }

  /** Rig-space socket positions for thread emission. */
  socket(name: SocketName): { x: number; y: number } {
    switch (name) {
      case 'handL': return this.bone('HandNear').pointAt(2);
      case 'handR': return this.bone('HandFar').pointAt(2);
      case 'back': return this.bone('Spine').pointAt(9, -6);
      case 'shoulder': return this.bone('ShoulderNear').pointAt(0);
      case 'torso': return this.bone('Spine').pointAt(6, 0);
      case 'foot': return this.bone('FootNear').pointAt(2);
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
   * `bendSign` picks which way the elbow bends (0 = keep the current bend side).
   * `reachTip`: the target is the hand/foot tip (straightened in line), else the wrist/ankle joint.
   */
  solveTwoBoneIK(upperName: BoneName, lowerName: BoneName, target: { x: number; y: number }, bendSign = 1, weight = 1, reachTip = true): void {
    const upper = this.bone(upperName), lower = this.bone(lowerName);
    this.update();
    if (!reachTip) {
      // pin the joint: the end bone keeps its own angle
      const end = lower.children.find((c) => c.name.startsWith('Hand') || c.name.startsWith('Foot'));
      if (end) {
        const keep = end.angle;
        const sideNow = bendSign || Math.sign(
          (lower.worldX - upper.worldX) * (end.worldY - upper.worldY) - (lower.worldY - upper.worldY) * (end.worldX - upper.worldX)) || 1;
        this.solveJoint(upper, lower, end, target, sideNow, weight);
        end.angle = keep;
        this.update();
        return;
      }
    }
    if (bendSign === 0) {
      const end = lower.children[0];
      const ex = end ? end.worldX : lower.pointAt(lower.length).x, ey = end ? end.worldY : lower.pointAt(lower.length).y;
      bendSign = Math.sign((lower.worldX - upper.worldX) * (ey - upper.worldY) - (lower.worldY - upper.worldY) * (ex - upper.worldX)) || 1;
    }
    const sx = upper.worldX, sy = upper.worldY;
    // segment lengths / axis offsets from the actual joint positions (rig.json pivots)
    const a = Math.hypot(lower.localX, lower.localY);
    const offA = Math.atan2(lower.localY, lower.localX);
    const hand = lower.children.find((c) => c.name.startsWith('Hand') || c.name.startsWith('Foot'));
    const hx = hand ? hand.localX : lower.length;
    const hy = hand ? hand.localY : 0;
    // the hand is kept straight in line with the forearm -> treat forearm + hand as one segment
    const ex2 = hand ? hx + hand.length * Math.cos(Math.atan2(hy, hx)) : lower.length;
    const ey2 = hand ? hy + hand.length * Math.sin(Math.atan2(hy, hx)) : 0;
    const b = Math.hypot(ex2, ey2);
    const offB = Math.atan2(ey2, ex2);
    let dx = target.x - sx, dy = target.y - sy;
    let d = Math.hypot(dx, dy);
    if (d < 1e-4) { dx = 1; dy = 0; d = 1; }
    const dc = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
    const theta = Math.atan2(dy, dx);
    const cosA = (a * a + dc * dc - b * b) / (2 * a * dc);
    const alpha = Math.acos(Math.max(-1, Math.min(1, cosA)));
    const upperLine = theta - bendSign * alpha;
    const ex = sx + Math.cos(upperLine) * a, ey = sy + Math.sin(upperLine) * a;
    const lowerLine = Math.atan2(sy + Math.sin(theta) * dc - ey, sx + Math.cos(theta) * dc - ex);
    const upperWorld = upperLine - offA, lowerWorld = lowerLine - offB;
    const parentWorld = upper.parent!.worldRotation;
    const blend = (cur: number, want: number) => cur + wrap(want - cur) * weight;
    upper.angle = blend(upper.angle, wrap(upperWorld - parentWorld - upper.restAngle));
    lower.angle = blend(lower.angle, wrap(lowerWorld - upperWorld - lower.restAngle));
    // hand straight along the forearm->hand line
    if (hand) hand.angle = blend(hand.angle, wrap(Math.atan2(hy, hx) - hand.restAngle));
    this.update();
  }

  /** two-bone IK placing `end`'s joint (wrist / ankle) on the target */
  private solveJoint(upper: Bone, lower: Bone, end: Bone, target: { x: number; y: number }, bendSign: number, weight: number): void {
    const sx = upper.worldX, sy = upper.worldY;
    const a = Math.hypot(lower.localX, lower.localY), offA = Math.atan2(lower.localY, lower.localX);
    const b = Math.hypot(end.localX, end.localY), offB = Math.atan2(end.localY, end.localX);
    const dx = target.x - sx, dy = target.y - sy;
    const d = Math.max(1e-4, Math.hypot(dx, dy));
    const dc = Math.min(Math.max(d, Math.abs(a - b) + 0.01), a + b - 0.01);
    const theta = Math.atan2(dy, dx);
    const alpha = Math.acos(Math.max(-1, Math.min(1, (a * a + dc * dc - b * b) / (2 * a * dc))));
    const upperLine = theta - bendSign * alpha;
    const ex = sx + Math.cos(upperLine) * a, ey = sy + Math.sin(upperLine) * a;
    const lowerLine = Math.atan2(sy + Math.sin(theta) * dc - ey, sx + Math.cos(theta) * dc - ex);
    const upperWorld = upperLine - offA, lowerWorld = lowerLine - offB;
    const blend = (cur: number, want: number) => cur + wrap(want - cur) * weight;
    upper.angle = blend(upper.angle, wrap(upperWorld - upper.parent!.worldRotation - upper.restAngle));
    lower.angle = blend(lower.angle, wrap(lowerWorld - upperWorld - lower.restAngle));
  }

  static readonly ALL: readonly BoneName[] = BONE_NAMES;
}

function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}
