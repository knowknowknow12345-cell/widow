import { Vec2 } from '../math/Vector2';
import type { AABB } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import type { LookId } from '../animation/Looks';
import { type MoveState, STAND_H, STAND_W } from './PlayerState';

export type CornerKind = 'ceilingToWall' | 'wallToCeiling' | 'wallToRoof' | 'innerWallToCeiling' | 'innerCeilingToWall';

/** A corner transition: the box follows axis-aligned legs (swept) from `from` to `target`. */
export interface CornerMove {
  kind: CornerKind;
  from: { x: number; y: number };
  target: { x: number; y: number };
  /** Axis order of the two legs (e.g. ['x', 'y'] = slide off the edge, then around it). */
  order: ('x' | 'y')[];
  frame: number;
  total: number;
  to: 'wall' | 'ceiling' | 'ground';
  wallDir: -1 | 1;
  facing: -1 | 1;
}

/**
 * Player data. Pure state: controllers (movement, thread, combat) mutate it and
 * the renderer/animation only read it. The collider (`box`) never depends on
 * the visual pose.
 */
export class Player {
  box: AABB = { x: 0, y: 0, w: STAND_W, h: STAND_H };
  vel = new Vec2();
  prevX = 0;
  prevY = 0;
  facing: 1 | -1 = 1;

  /** Which Widow the picture shows (today / her past): the renderer alone reads it. Never saved, no effect on play. */
  look: LookId = 'present';

  move: MoveState = 'idle';
  moveFrames = 0;
  grounded = false;
  wasGrounded = false;
  /** Wall in contact (-1 left, 1 right). */
  wallDir: -1 | 0 | 1 = 0;
  /** Wall within the wall-jump tolerance (a few px), used for wall jumps only. */
  wallNear: -1 | 0 | 1 = 0;
  ceilingTouch = false;
  crouching = false;
  sneaking = false;

  airDashesLeft = 1;
  /** The jump out of a wire (release part) was used since she last stood or held a surface. */
  releaseJumped = false;
  /** Frames counters (fixed 60Hz). */
  coyote = 0;
  jumpBuffer = 0;
  /** C press kept for a few frames (spin / attack recovery may delay the dash). */
  dashBuffer = 0;
  dashFrames = 0;
  /** px an air dash may still cover (only with the acceleration part: faster, not farther). */
  dashRoom = 0;
  /** The last recovery item: HP before it and seconds since (the HP bar fills up; visual only). */
  healed: { from: number; t: number } | null = null;
  /** the air dash started during a dash jump: the dash jump resumes when the air dash ends */
  airDashFromDashJump = false;
  /** The dash attack of the current dash was used (one dash attack per dash). */
  dashAttackUsed = false;
  dashDir: -1 | 1 = 1;
  /** Airborne with dash momentum (dash jump / dash off a ledge / dash wall kick). */
  dashJump = false;
  wallJumpLock = 0;
  /**
   * A wall jump needs a fresh wall contact: cleared by a wall jump, set again
   * once the body has left the wall. Prevents double triggering.
   */
  wallJumpArmed = true;
  landFrames = 0;
  skidFrames = 0;
  turnFrames = 0;
  /** Frames since the last wall kick (animation). */
  wallKickFrames = 99;
  /** Frames since letting go of a ceiling (animation: CeilingDrop pose, then the normal fall). */
  ceilingDropFrames = 99;
  /** Frames left of the dash end pose (DashEnd) after a ground dash stops; visual only, never delays control. */
  dashEndFrames = 0;
  /**
   * Horizontal speed imposed by the combat layer (lunge attacks). While set,
   * it replaces the arrow-key speed; null = normal control.
   */
  forceVelX: number | null = null;
  /** With `forceVelX`: the rush holds its height in the air (dash attack from an air dash). */
  rushHover = false;
  /** 내려꽂아 베기: 'ready' = she halts in the air, 'drop' = straight down at GRAVITY_FIELD.plunge (null: neither). */
  plunge: 'ready' | 'drop' | null = null;
  /** An attack is running: on a wall she holds still until it ends (no attacking while climbing). */
  attackHold = false;
  /** Wall side while clinging to a wall (-1 left, 1 right). */
  clingDir: -1 | 1 = 1;
  /** Contact surface (SurfaceClimbController): outward normal and move tangent. Zero in the air. */
  surfaceNormal = new Vec2();
  surfaceTangent = new Vec2();
  /** Active corner transition (move 'corner'). */
  corner: CornerMove | null = null;
  /** Surface the last wire was fired from (animation: wall / ceiling wire pose). */
  wireFrom: 'wall' | 'ceiling' | null = null;
  /** Frames of the wire-arrival pose (animation). */
  wireArriveFrames = 0;

  /** Water (set by gimmicks/Water before she moves): body centre / mouth under water, the surface above her (y). */
  swimming = false;
  submerged = false;
  waterSurface: number | null = null;
  /** Frames of the jump out of the water (land physics although still partly in it). */
  waterExit = 0;
  /** Frames until the next dash under water. */
  waterDashWait = 0;
  /** Air gauge (0..Tuning.airMax). */
  air = 100;

  hp = 100;
  mp = 100;
  /** Frames of post-hit invulnerability. */
  invuln = 0;
  /** Frames of wire-spin invulnerability (separate from hit invulnerability). */
  spinInvuln = 0;
  hurtFrames = 0;
  /** Last hit was heavy (visual: heavy hurt animation). */
  hurtHeavy = false;
  deadFrames = 0;
  /** Frames the player is locked into a scripted move (assassination). */
  lockFrames = 0;

  /** Armed after a jump so releasing Z cuts the jump (variable height). */
  jumpCutArmed = false;
  /** Frames during which one-way platforms are ignored (drop through). */
  dropThrough = 0;
  /** Ground speed multiplier imposed by the combat layer (ground attacks). */
  speedMul = 1;
  /**
   * Cutscene walk (STAGE 01: the slow approach, walking out). Only the story director sets it, only
   * while the player's own keys are blocked; 1 in play. Not a movement setting (Tuning is unchanged).
   */
  scriptSpeedMul = 1;
  /** Cutscene walk drawn with the slow walk clip (walkSlow) instead of the normal movement clip. False in play. */
  scriptSlowWalk = false;
  /**
   * Cutscene upper-body pose (e.g. STAGE 01 collar grab): an overlay clip with an optional hand IK
   * target in world space. Drawn like a combat overlay; no gameplay effect. Null in play.
   */
  scriptUpper: { clip: string; t: number; ik?: { x: number; y: number }; ikArm?: 'near' | 'far' } | null = null;
  /** Cutscene: she holds the thread sword without attacking (0..1: how much of it there is). Picture only. */
  scriptSword = 0;
  /**
   * Set by the combat layer while an attack has not reached its cancel frame:
   * jump / dash / wire inputs stay buffered until then.
   */
  actionLock = false;
  /** External acceleration (boss pull etc.), cleared every tick. */
  extForce = new Vec2();
  /** Velocity from external forces, integrated separately so run friction can't cancel it. */
  extVel = new Vec2();
  /** Acceleration estimate used by secondary motion (ponytail). */
  accel = new Vec2();

  get cx(): number { return this.box.x + this.box.w / 2; }
  get cy(): number { return this.box.y + this.box.h / 2; }
  get feetY(): number { return this.box.y + this.box.h; }
  get dead(): boolean { return this.move === 'dead'; }
  /** A sword attack is under way: the hurt invulnerability does not protect her meanwhile (set by CombatController). */
  swordOpen = false;
  /** A cutscene keeps her unhurt whatever she does in it. */
  sceneSafe = false;

  /** 등딱지: ticks its shell still shines after a blow it took. */
  guardLit = 0;
  /** 팬텀: this very dash cannot be hit (set by GameWorld; nothing of it stays when the dash is over). */
  phasing: () => boolean = () => false;
  get invulnerable(): boolean { return this.sceneSafe || this.phasing() || this.spinInvuln > 0 || (this.invuln > 0 && !this.swordOpen); }

  /** Place feet at (x, y). */
  placeAt(x: number, y: number): void {
    this.box.w = STAND_W;
    this.box.h = STAND_H;
    this.box.x = x - STAND_W / 2;
    this.box.y = y - STAND_H;
    this.prevX = this.box.x;
    this.prevY = this.box.y;
  }

  reset(x: number, y: number, t: Tuning): void {
    this.placeAt(x, y);
    this.vel.set(0, 0);
    this.extVel.set(0, 0);
    this.extForce.set(0, 0);
    this.facing = 1;
    this.move = 'idle';
    this.forceVelX = null;
    this.plunge = null;
    this.rushHover = false;
    this.attackHold = false;
    this.corner = null;
    this.wireFrom = null;
    this.surfaceNormal.set(0, 0);
    this.surfaceTangent.set(0, 0);
    this.moveFrames = 0;
    this.grounded = false;
    this.wallDir = 0;
    this.wallNear = 0;
    this.crouching = false;
    this.sneaking = false;
    this.airDashesLeft = t.airDashCount;
    this.releaseJumped = false;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.dashBuffer = 0;
    this.dashFrames = 0;
    this.airDashFromDashJump = false;
    this.dashAttackUsed = false;
    this.dashJump = false;
    this.wallJumpLock = 0;
    this.wallJumpArmed = true;
    this.skidFrames = 0;
    this.turnFrames = 0;
    this.wallKickFrames = 99;
    this.ceilingDropFrames = 99;
    this.dashEndFrames = 0;
    this.swimming = false;
    this.submerged = false;
    this.waterSurface = null;
    this.waterExit = 0;
    this.waterDashWait = 0;
    this.air = t.airMax;
    this.hp = t.maxHp;
    this.mp = t.maxMp;
    this.invuln = 0;
    this.spinInvuln = 0;
    this.swordOpen = false;
    this.sceneSafe = false;
    this.hurtFrames = 0;
    this.deadFrames = 0;
    this.lockFrames = 0;
    this.speedMul = 1;
    this.scriptSpeedMul = 1;
    this.scriptSlowWalk = false;
    this.scriptUpper = null;
    this.scriptSword = 0;
    this.actionLock = false;
  }

  setMove(s: MoveState): void {
    if (this.move !== s) {
      this.move = s;
      this.moveFrames = 0;
    }
  }
}
