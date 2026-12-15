import { CharacterRig } from './CharacterRig';
import { CLIPS, LOWER_BONES, UPPER_BONES, samplePose, type Pose } from './Clips';
import { CharacterPhysics } from './SpringPhysics';
import { FaceController } from './FaceController';
import type { BoneName } from './Bone';
import { STAND_H, STAND_W, type MoveState } from '../player/PlayerState';
import type { CornerKind } from '../player/Player';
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
  moveFrames: number;
  dashJump: boolean;
  skidFrames: number;
  turnFrames: number;
  wallKickFrames: number;
  wireArriveFrames: number;
  /** last hit was heavy (heavy hurt animation) */
  hurtHeavy?: boolean;
  /** airborne (for knockback vs. grounded hurt) */
  grounded?: boolean;
  /** world-space thread anchor when attached */
  anchor: { x: number; y: number } | null;
  threadSocket: SocketName;
  /** corner transition (move 'corner'): kind and progress 0..1 */
  corner?: { kind: CornerKind; t: number } | null;
  /** surface the current wire was fired from */
  wireFrom?: 'wall' | 'ceiling' | null;
  /** upper-body overlay from the combat layer */
  upper: { clip: string; t: number; ik?: { x: number; y: number } } | null;
}

/** Clips drawn upside down (head toward the floor): ceiling hang / move / ceiling attacks. */
export const INVERTED_CLIPS: ReadonlySet<string> = new Set(['ceilingCling', 'ceilingMove', 'ceilingWire', 'cornerWallToCeil']);

/**
 * The rig is authored facing +x. An upside-down pose is the upright pose
 * rotated 180° about the pelvis; mirroring it as well keeps the face pointing
 * in the movement direction, so inverted clips are drawn with -facing.
 */
export function visualFacing(clip: string, facing: number): number {
  return INVERTED_CLIPS.has(clip) ? -facing : facing;
}

/**
 * Selects/blends clips from the movement state (lower + upper layers), adds the
 * combat overlay on the upper body, procedural IK and secondary motion.
 * Pure TS (no DOM); the physics collider is never touched.
 */
export class AnimationController {
  readonly rig = new CharacterRig();
  /** Secondary physics (ponytail / bust / jacket tails), parameters from physics.json. */
  readonly physics = new CharacterPhysics();
  /** Facial expression requested by the current clips (face layer reads it). */
  clipFace: string | null = null;
  /**
   * Debug preview (캐릭터 애니메이션 tab): plays one clip on the whole body instead of
   * the state machine. `time` is normalised 0..1; frame stepping moves it by 1/60 s.
   */
  readonly preview = { clip: null as string | null, playing: true, loop: true, speed: 1, time: 0, flip: false };
  /**
   * Visual-only display options (debug panel). Never touch the collider or gameplay.
   * - scale: overall draw scale; showReference: original image beside the character
   * - assemblyCheck: 조립 검증 모드 - rest pose only (no clips, IK, blinking or secondary
   *   physics), facing right like the original, compared side by side + overlaid
   * - overlayAlpha: opacity of the assembled figure over the original in that comparison
   * - secondaryPhysics: ponytail / bust / jacket springs on or off
   */
  readonly display = { scale: 1, showReference: false, assemblyCheck: false, overlayAlpha: 0.5, compareScale: 2, secondaryPhysics: true };
  /** Current keyframe info of the previewed / base clip (debug display). */
  get keyInfo(): string {
    const name = this.preview.clip ?? this.baseClip;
    const c = CLIPS[name];
    if (!c) return '-';
    const u = this.preview.clip ? this.preview.time : (c.loop ? (this.baseTime / c.duration) % 1 : Math.min(1, this.baseTime / c.duration));
    let k = 0;
    while (k < c.keys.length - 1 && c.keys[k + 1].t <= u) k++;
    return `${name}  t=${u.toFixed(3)}  key ${k + 1}/${c.keys.length} [${c.keys.map((x) => x.t).join(', ')}]  ${c.duration}s${c.loop ? ' loop' : ''}`;
  }

  /** Parts edited in the debug panel: animation draw-order overrides leave their z alone. */
  partOverrides = new Set<string>();

  /** Face layer: expression + blinking. */
  readonly face = new FaceController();
  baseClip = 'idle';
  private baseTime = 0;
  private blendFrom: Pose | null = null;
  private blendT = 1;
  private lastPose: Pose = {};
  private upperWeight = 0;
  private lastUpper: Pose = {};
  private bodyRot = 0;
  /** Facing the rig is drawn with this frame (flipped for upside-down clips). Use it for painting / sockets. */
  facing = 1;

  /** Lower-body / whole-body clip from the movement state (spec 6.2). */
  chooseClip(s: AnimInput): { clip: string; rate: number } {
    const moving = Math.abs(s.vx) > 8;
    switch (s.move) {
      case 'idle':
        if (s.wireArriveFrames > 0) return { clip: 'wireArrive', rate: 1 };
        if (s.turnFrames > 0) return { clip: 'turn', rate: 1 };
        return { clip: s.landFrames > 0 ? 'land' : 'idle', rate: 1 };
      case 'run':
        if (s.turnFrames > 0) return { clip: 'turn', rate: 1 };
        return { clip: s.landFrames > 4 ? 'land' : 'run', rate: Math.max(0.5, Math.abs(s.vx) / Math.max(1, s.runSpeed)) };
      case 'skid': return { clip: 'skid', rate: 1 };
      case 'jump':
      case 'fall':
        if (s.wireArriveFrames > 0) return { clip: 'wireArrive', rate: 1 };
        if (s.wallKickFrames < 8) return { clip: 'wallKick', rate: 1 };
        // a dash jump uses the normal jump / apex / fall clips (대시 입력 개선 요구사항 4); its speed
        // and the afterimages are what set it apart. The old 'dashJump' clip stays in the data, unused.
        if (s.move === 'jump' && s.moveFrames < 4 && s.vy < -300) return { clip: 'jumpStart', rate: 1 };
        if (Math.abs(s.vy) < 160) return { clip: 'apex', rate: 1 };
        return { clip: s.vy < 0 ? 'jump' : 'fall', rate: 1 };
      case 'dash': return { clip: 'dash', rate: 1 };
      case 'airDash': return { clip: 'airDash', rate: 1 };
      case 'wallCling': return { clip: 'wallCling', rate: 1 };
      case 'wallClimb': return { clip: s.vy > 0 ? 'wallClimbDown' : 'wallClimbUp', rate: 1 };
      case 'ceilingCling': return { clip: 'ceilingCling', rate: 1 };
      case 'ceilingMove': return { clip: moving ? 'ceilingMove' : 'ceilingCling', rate: 1 };
      case 'corner': {
        const k = s.corner?.kind;
        if (k === 'wallToRoof') return { clip: 'mantle', rate: 1 };
        if (k === 'ceilingToWall' || k === 'innerCeilingToWall') return { clip: 'cornerCeilToWall', rate: 1 };
        return { clip: 'cornerWallToCeil', rate: 1 };
      }
      case 'crouch': return { clip: moving ? 'crouchWalk' : 'crouch', rate: 1 };
      case 'sneak': return { clip: moving ? 'sneak' : 'sneakIdle', rate: 1 };
      case 'wireFire': return { clip: s.wireFrom === 'wall' ? 'wallWire' : s.wireFrom === 'ceiling' ? 'ceilingWire' : 'wireFire', rate: 1 };
      case 'wire': return { clip: 'wire', rate: 1 };
      case 'wireSpin': return { clip: 'wireSpin', rate: 1 };
      case 'hurt':
        if (s.hurtHeavy) return { clip: 'hurtHeavy', rate: 1 };
        return { clip: !s.grounded && Math.abs(s.vx) > 100 ? 'knockback' : 'hurt', rate: 1 };
      case 'dead': return { clip: 'dead', rate: 1 };
      case 'locked': return { clip: 'assassinate', rate: 1 };
      default: return { clip: 'idle', rate: 1 };
    }
  }

  /** Rest pose exactly as rig.json defines it (assembly check): no clip, IK, blink or physics. */
  private showRestPose(): void {
    const rig = this.rig;
    rig.resetPose();
    this.bodyRot = 0;
    this.facing = 1;
    rig.update();
    for (const part of rig.parts) if (!this.partOverrides.has(part.name)) part.zOverride = null;
    this.face.blinkLeft = 0;
    this.face.update(0, this.face.data.default);
    this.face.blinkLeft = 0;
    this.face.apply(rig);
    this.physics.reset();
  }

  update(dt: number, s: AnimInput): void {
    if (this.display.assemblyCheck) { this.showRestPose(); return; }
    const pv = this.preview;
    if (pv.clip && CLIPS[pv.clip]) {
      // debug preview: whole-body clip, own clock, no combat overlay
      const pc = CLIPS[pv.clip];
      if (pv.playing) {
        pv.time += (dt * pv.speed) / pc.duration;
        pv.time = pv.loop ? ((pv.time % 1) + 1) % 1 : Math.min(1, Math.max(0, pv.time));
      }
      s = { ...s, upper: null, anchor: null };
    }
    const chosen = pv.clip && CLIPS[pv.clip] ? { clip: pv.clip, rate: 0 } : this.chooseClip(s);
    const { clip, rate } = chosen;
    this.facing = visualFacing(clip, s.facing) * (pv.flip ? -1 : 1);
    if (clip !== this.baseClip) {
      this.blendFrom = this.lastPose;
      this.blendT = 0;
      this.baseClip = clip;
      this.baseTime = 0;
    }
    const c = CLIPS[clip];
    this.baseTime += dt * rate;
    const u = c.loop ? (this.baseTime / c.duration) % 1 : Math.min(1, this.baseTime / c.duration);
    let pose = samplePose(c, pv.clip && CLIPS[pv.clip] ? pv.time : u);
    if (!pv.clip && clip === 'land') pose = samplePose(c, 1 - s.landFrames / 8);
    if (!pv.clip && s.move === 'corner' && s.corner) pose = samplePose(c, s.corner.t);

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
    rig.rootOffsetX = pose.rootX ?? 0;

    // whole-body orientation for the wire (head toward the anchor)
    let targetBody = (pose.body ?? 0) * D;
    if (s.anchor && s.move === 'wire') {
      // lean the whole body along the wire, head toward the target (limited)
      const pelvisY = s.feetY - CharacterRig.PELVIS_HEIGHT;
      const dx = (s.anchor.x - s.feetX) * this.facing, dy = s.anchor.y - pelvisY;
      targetBody = Math.max(-1.4, Math.min(1.4, Math.atan2(dy, dx) + Math.PI / 2)) * 0.8;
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
    if (s.anchor && s.threadSocket.startsWith('hand') && (s.move === 'wire' || s.move === 'wireFire')) {
      const t = CharacterRig.toRig(s.anchor, s.feetX, s.feetY, this.facing);
      const arm: [BoneName, BoneName] = s.threadSocket === 'handL' ? ['UpperArmNear', 'ForearmNear'] : ['UpperArmFar', 'ForearmFar'];
      rig.solveTwoBoneIK(arm[0], arm[1], t, -1, 1);
    }
    if (s.upper?.ik) {
      const t = CharacterRig.toRig(s.upper.ik, s.feetX, s.feetY, this.facing);
      rig.solveTwoBoneIK('UpperArmFar', 'ForearmFar', t, -1, this.upperWeight);
    }

    // hands / feet planted on the wall or ceiling (IK onto the surface plane)
    this.plantOnSurface(s);

    // dynamic draw order + expression from the active clips (upper layer wins while it plays)
    const upperClip = s.upper && CLIPS[s.upper.clip] ? CLIPS[s.upper.clip] : null;
    const order = (this.upperWeight > 0.5 && upperClip?.order) || c.order || null;
    for (const part of rig.parts) {
      if (this.partOverrides.has(part.name)) continue;
      part.zOverride = order && order[part.name] !== undefined ? order[part.name] : null;
    }
    this.clipFace = (this.upperWeight > 0.5 && upperClip?.face) || c.face || null;

    // secondary motion (visual only). Hair and coat hang toward the WORLD floor on
    // walls / ceilings (any posture), so upside down the ponytail falls to the floor.
    const surface = s.move === 'wallCling' || s.move === 'wallClimb' || s.move === 'ceilingCling' || s.move === 'ceilingMove' || s.move === 'corner'
      || INVERTED_CLIPS.has(clip);
    this.face.update(dt, FaceController.choose(s.move, this.clipFace, this.face.data.default));
    this.face.apply(rig);
    if (this.display.secondaryPhysics) {
      this.physics.update(rig, dt, { feetX: s.feetX, feetY: s.feetY, facing: this.facing, hang: surface, grounded: s.grounded ?? false });
    } else {
      this.physics.reset();
    }
  }

  /**
   * Surface IK: on a wall the hands and feet are pulled onto the wall plane behind
   * the body (she faces away from the wall); on a ceiling onto the ceiling plane.
   * A limb that cannot reach (the far side of the wide 3/4 body) straightens toward
   * the plane. Attacks keep their arms.
   */
  /** rest height of the ankle above the soles (the boot sits between the ankle and a surface) */
  private readonly ankleHeight = -this.rig.bone('FootNear').restWorld.f;

  private plantOnSurface(s: AnimInput): void {
    const wall = s.move === 'wallCling' || s.move === 'wallClimb';
    const ceil = s.move === 'ceilingCling' || s.move === 'ceilingMove';
    if (!wall && !ceil) return;
    const rig = this.rig;
    const planeX = -STAND_W / 2, planeY = -STAND_H;
    const limbs: [BoneName, BoneName, BoneName, boolean][] = [
      ['UpperArmNear', 'ForearmNear', 'HandNear', true], ['UpperArmFar', 'ForearmFar', 'HandFar', true],
      ['ThighNear', 'ShinNear', 'FootNear', false], ['ThighFar', 'ShinFar', 'FootFar', false],
    ];
    const busy = !!s.upper || (s.anchor !== null && s.move !== 'wallCling' && s.move !== 'ceilingCling');
    for (const [u, l, e, arm] of limbs) {
      if (arm && busy) continue;
      const end = rig.bone(e);
      const p = arm ? end.pointAt(end.length) : { x: end.worldX, y: end.worldY };
      // feet: the ankle sits a boot-height away from the plane
      const t = wall ? { x: planeX + (arm ? 0 : 1), y: p.y } : { x: p.x, y: planeY + (arm ? 0 : this.ankleHeight) };
      rig.solveTwoBoneIK(u, l, t, 0, 1, arm);
    }
  }

  /** World-space joints of the ponytail (root, middle, tip, end) — debug / tests. */
  ponytailPoints(feetX: number, feetY: number): { x: number; y: number }[] {
    const r = this.rig;
    const pts = (['PonytailRoot', 'PonytailMiddle', 'PonytailTip'] as const).map((n) => r.bone(n).pointAt(0));
    pts.push(r.bone('PonytailTip').pointAt(r.bone('PonytailTip').length));
    return pts.map((p) => CharacterRig.toWorld(p, feetX, feetY, this.facing));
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
