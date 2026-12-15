import { CharacterRig } from './CharacterRig';
import { CLIPS, LOWER_BONES, SECONDARY_BONES, UPPER_BONES, attackClipTime, sampleExtras, samplePose, type KeyExtras, type Pose } from './Clips';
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
  /** frames since letting go of a ceiling (CeilingDrop pose) */
  ceilingDropFrames?: number;
  /** frames left of the dash end pose (DashEnd) */
  dashEndFrames?: number;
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
  /** direction the wire was fired in (wireFire: forward vs upward pose) */
  wireDir?: { x: number; y: number } | null;
  /**
   * Overlay from the combat layer (upper body, or the whole body for `full` clips).
   * t = frame / total frames; startupT = startup / total frames (hit-pose sync, `Clip.impact`).
   */
  upper: { clip: string; t: number; startupT?: number; ik?: { x: number; y: number } } | null;
}

/** Moves whose legs belong to a surface or the wire: a `full` attack clip only drives the upper body there. */
const LEGS_BUSY: ReadonlySet<MoveState> = new Set<MoveState>(['wallCling', 'wallClimb', 'ceilingCling', 'ceilingMove', 'corner', 'wireFire', 'wire', 'wireSpin', 'locked']);

/** Cross-fade between movement clips (s): short, so state changes read at once (no long interpolation). */
export const CLIP_BLEND = 0.05;

/**
 * Clips drawn upside down (head toward the floor). Empty since the motion references: she hangs
 * from the ceiling upright by one hand (CeilingHang), so no clip is inverted any more.
 */
export const INVERTED_CLIPS: ReadonlySet<string> = new Set<string>();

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
  readonly display = {
    scale: 1, showReference: false, assemblyCheck: false, overlayAlpha: 0.5, compareScale: 2, secondaryPhysics: true,
    /** motion inspector overlays (모션 검수): part bounding boxes, weapon socket + projectile spawn, attack box, reference pose */
    partBounds: false, sockets: false, attackPreview: false, refPose: false,
  };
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
  /** the last overlay drives the whole body (Clip.full, not on a surface / wire) */
  private lastUpperFull = false;
  private bodyRot = 0;
  /** Clip time of the base clip and of the overlay this frame (key extras, debug readout). */
  baseU = 0;
  upperU = 0;
  /** Weapon placement from the current key (KeyExtras.weapon); null = default grip along the forearm. */
  weapon: KeyExtras['weapon'] | null = null;
  /** Facing the rig is drawn with this frame (flipped for upside-down clips). Use it for painting / sockets. */
  facing = 1;

  /** Lower-body / whole-body clip from the movement state (spec 6.2). */
  chooseClip(s: AnimInput): { clip: string; rate: number } {
    const moving = Math.abs(s.vx) > 8;
    switch (s.move) {
      case 'idle':
        if (s.wireArriveFrames > 0) return { clip: 'wireArrive', rate: 1 };
        if (s.landFrames > 0) return { clip: 'land', rate: 1 };
        if ((s.dashEndFrames ?? 0) > 0) return { clip: 'dashEnd', rate: 1 };
        if (s.turnFrames > 0) return { clip: 'turn', rate: 1 };
        return { clip: 'idle', rate: 1 };
      case 'run':
        if (s.turnFrames > 0) return { clip: 'turn', rate: 1 };
        return { clip: s.landFrames > 4 ? 'land' : 'run', rate: Math.max(0.5, Math.abs(s.vx) / Math.max(1, s.runSpeed)) };
      case 'skid': return { clip: 'skid', rate: 1 };
      case 'jump':
      case 'fall':
        if (s.wireArriveFrames > 0) return { clip: 'wireArrive', rate: 1 };
        if (s.wallKickFrames < 8) return { clip: 'wallKick', rate: 1 };
        if ((s.ceilingDropFrames ?? 99) < 12) return { clip: 'ceilingDrop', rate: 1 };
        // a dash jump uses the normal jump / apex / fall clips (대시 입력 개선 요구사항 4); its speed
        // and the afterimages are what set it apart. The old 'dashJump' clip stays in the data, unused.
        if (s.move === 'jump' && s.moveFrames < 4 && s.vy < -300) return { clip: 'jumpStart', rate: 1 };
        if (Math.abs(s.vy) < 160) return { clip: 'apex', rate: 1 };
        return { clip: s.vy < 0 ? 'jump' : 'fall', rate: 1 };
      // ground and air dash share one motion ("지상/공중 대시 모션 동일")
      // DashStart (Dash01-02) for the first frames, then the DashLoop (Dash03-05); the dash itself
      // moves at full speed from the first frame (the pose never delays it)
      case 'dash':
      case 'airDash': return { clip: s.moveFrames < 6 ? 'dashStart' : 'dash', rate: 1 };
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
      case 'wireFire':
        if (s.wireFrom === 'wall') return { clip: 'wallWire', rate: 1 };
        if (s.wireFrom === 'ceiling') return { clip: 'ceilingWire', rate: 1 };
        // forward (← →) and upward (↑ ↖ ↗) shots have their own poses
        return { clip: s.wireDir && s.wireDir.y < -0.3 ? 'wireFireUp' : 'wireFire', rate: 1 };
      case 'wire': {
        // WireTravelUp when the anchor is mostly above, else WireTravelForward
        const a = s.anchor;
        const up = a && (s.feetY - CharacterRig.PELVIS_HEIGHT - a.y) > Math.abs(a.x - s.feetX);
        return { clip: up ? 'wireUp' : 'wire', rate: 1 };
      }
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
    for (const part of rig.parts) { part.clipHidden = false; if (!this.partOverrides.has(part.name)) part.zOverride = null; }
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
    this.baseU = pv.clip && CLIPS[pv.clip] ? pv.time : u;
    let pose = samplePose(c, this.baseU);
    if (!pv.clip && clip === 'land') pose = samplePose(c, 1 - s.landFrames / 8);
    if (!pv.clip && s.move === 'corner' && s.corner) pose = samplePose(c, s.corner.t);

    // short cross-fade between clips
    if (this.blendFrom && this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dt / CLIP_BLEND);
      pose = blendPose(this.blendFrom, pose, this.blendT);
    }
    this.lastPose = pose;

    // combat overlay: upper body, or the whole body for `full` clips (torso, pelvis and legs
    // take the attack stance). Its time is synced to the attack frames (Clip.impact).
    if (s.upper && CLIPS[s.upper.clip]) {
      const uc = CLIPS[s.upper.clip];
      this.upperU = attackClipTime(uc, Math.min(1, Math.max(0, s.upper.t)), s.upper.startupT);
      this.lastUpper = samplePose(uc, this.upperU);
      const wasFull = this.lastUpperFull;
      this.lastUpperFull = !!uc.full && !LEGS_BUSY.has(s.move);
      // the attack pose is taken at once (one tick) so the swing is never behind the hit
      this.upperWeight = Math.min(1, this.upperWeight + dt / (this.lastUpperFull && !wasFull ? 1 / 60 : 0.04));
    } else {
      this.upperWeight = Math.max(0, this.upperWeight - dt / 0.08);
    }

    // apply
    const rig = this.rig;
    rig.resetPose();
    const w = this.upperWeight, over = this.lastUpper, full = this.lastUpperFull;
    const mix = (n: keyof Pose, on: boolean) => {
      const base = (pose[n] as number | undefined) ?? 0;
      if (!on || w <= 0) return base;
      const o = (over[n] as number | undefined) ?? base;
      return base + (o - base) * w;
    };
    for (const n of LOWER_BONES) rig.bone(n).angle = mix(n, full) * D;
    for (const n of UPPER_BONES) rig.bone(n).angle = mix(n, true) * D;
    for (const n of SECONDARY_BONES) rig.bone(n).angle = mix(n, full) * D;
    rig.rootOffsetY = mix('rootY', full);
    rig.rootOffsetX = mix('rootX', full);

    // whole-body orientation for the wire: the body lies along the travel line, head toward the anchor
    let targetBody = (pose.body ?? 0) * D;
    if (s.anchor && s.move === 'wire') {
      const pelvisY = s.feetY - CharacterRig.PELVIS_HEIGHT;
      const dx = (s.anchor.x - s.feetX) * this.facing, dy = s.anchor.y - pelvisY;
      targetBody = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, Math.atan2(dy, dx) + Math.PI / 2));
    }
    const overBody = this.upperWeight > 0.5 && this.lastUpper.body !== undefined ? this.lastUpper.body * D : null;
    // a whole-body attack sets the body angle itself; an upper-body one adds to the movement's
    if (overBody !== null && s.upper) this.bodyRot = (this.lastUpperFull ? 0 : targetBody) + overBody;
    else {
      let diff = targetBody - this.bodyRot;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.bodyRot += diff * Math.min(1, dt * 18);
    }
    rig.bodyRotation = this.bodyRot;
    rig.update();
    // standing on the floor: a deep stance (dash, lunge, attack) never pushes a foot through it
    if (s.grounded && !LEGS_BUSY.has(s.move) && s.move !== 'dead' && s.move !== 'hurt' && !pv.clip) {
      const sink = this.lowestFoot() - this.restSole;
      if (sink > 0) { rig.rootOffsetY -= sink; rig.update(); }
    }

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

    // hands / feet planted on the wall or ceiling (IK onto the surface plane); the key says which limbs stay free
    this.plantOnSurface(s, sampleExtras(c, this.baseU)?.free ?? []);

    // dynamic draw order + expression from the active clips (upper layer wins while it plays)
    const upperClip = s.upper && CLIPS[s.upper.clip] ? CLIPS[s.upper.clip] : null;
    // per-key extras (draw order, hidden parts, face, weapon grip) of the clip that owns the body
    const upperOn = this.upperWeight > 0.5 && !!upperClip;
    const ownClip = upperOn ? upperClip! : c;
    const ex = sampleExtras(ownClip, upperOn ? this.upperU : this.baseU);
    const clipOrder = (upperOn && upperClip?.order) || c.order || null;
    const order = ex?.order ? { ...(clipOrder ?? {}), ...ex.order } : clipOrder;
    const hide = new Set(ex?.hide ?? []);
    for (const part of rig.parts) {
      part.clipHidden = hide.has(part.name);
      if (this.partOverrides.has(part.name)) continue;
      part.zOverride = order && order[part.name] !== undefined ? order[part.name] : null;
    }
    this.weapon = ex?.weapon ?? null;
    this.clipFace = ex?.face || (upperOn && upperClip?.face) || c.face || null;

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
  /** Lowest point of the feet (ankle sole or toe tip), rig space (+y = down). */
  lowestFoot(): number {
    let y = -Infinity;
    for (const n of ['FootNear', 'FootFar'] as const) {
      const f = this.rig.bone(n);
      y = Math.max(y, f.worldY + this.ankleHeight, f.pointAt(f.length).y);
    }
    return y;
  }

  /** rest height of the ankle above the soles (the boot sits between the ankle and a surface) */
  private readonly ankleHeight = -this.rig.bone('FootNear').restWorld.f;
  /** lowest foot point in the rest pose (the soles on the floor); declared after ankleHeight, which it uses */
  private readonly restSole = (() => { this.rig.resetPose(); this.rig.update(); return this.lowestFoot(); })();

  private plantOnSurface(s: AnimInput, free: readonly string[]): void {
    const wall = s.move === 'wallCling' || s.move === 'wallClimb';
    const ceil = s.move === 'ceilingCling' || s.move === 'ceilingMove';
    if (!wall && !ceil) return;
    const rig = this.rig;
    const planeX = -STAND_W / 2, planeY = -STAND_H;
    const limbs: [BoneName, BoneName, BoneName, boolean, string][] = [
      ['UpperArmNear', 'ForearmNear', 'HandNear', true, 'armNear'], ['UpperArmFar', 'ForearmFar', 'HandFar', true, 'armFar'],
      ['ThighNear', 'ShinNear', 'FootNear', false, 'legNear'], ['ThighFar', 'ShinFar', 'FootFar', false, 'legFar'],
    ];
    const busy = !!s.upper || (s.anchor !== null && s.move !== 'wallCling' && s.move !== 'ceilingCling');
    for (const [u, l, e, arm, id] of limbs) {
      if (free.includes(id)) continue;
      if (arm && busy && !(id === 'armNear' && !s.anchor)) continue; // an attack keeps its arms; the near hand keeps holding on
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
