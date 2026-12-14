import { Vec2 } from '../math/Vector2';
import type { AABB } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import { type MoveState, STAND_H, STAND_W } from './PlayerState';

/**
 * Player data. Pure state - controllers (movement, thread, combat) mutate it and
 * the renderer/animation only read it. The collider (`box`) never depends on
 * the visual pose.
 */
export class Player {
  box: AABB = { x: 0, y: 0, w: STAND_W, h: STAND_H };
  vel = new Vec2();
  prevX = 0;
  prevY = 0;
  facing: 1 | -1 = 1;

  move: MoveState = 'idle';
  moveFrames = 0;
  grounded = false;
  wasGrounded = false;
  wallDir: -1 | 0 | 1 = 0;
  ceilingTouch = false;
  crouching = false;
  sneaking = false;

  airDashesLeft = 1;
  coyote = 0;
  jumpBuffer = 0;
  dashFrames = 0;
  dashDir: -1 | 1 = 1;
  /** Keeps dash speed as the air speed cap after a dash jump. */
  dashMomentum = false;
  wallJumpLock = 0;
  landFrames = 0;
  /** Seconds-based cooldown and charges for the thread leap. */
  threadJumpCharges = 1;
  threadJumpCooldown = 0;

  hp = 100;
  mp = 100;
  invuln = 0;
  hurtFrames = 0;
  deadFrames = 0;
  /** Frames the player is locked into a scripted move (assassination). */
  lockFrames = 0;

  /** Armed after a jump so releasing the button cuts the jump (variable height). */
  jumpCutArmed = false;
  /** Frames during which one-way platforms are ignored (drop through). */
  dropThrough = 0;
  /** Ground speed multiplier imposed by the combat layer (e.g. during a ground slash). */
  speedMul = 1;
  /** External acceleration (gravity wells etc.), cleared every tick. */
  extForce = new Vec2();
  /** Velocity from external forces, integrated separately so run friction can't cancel it. */
  extVel = new Vec2();

  /** Acceleration estimate used by secondary motion (ponytail). */
  accel = new Vec2();

  get cx(): number { return this.box.x + this.box.w / 2; }
  get cy(): number { return this.box.y + this.box.h / 2; }
  get feetY(): number { return this.box.y + this.box.h; }
  get dead(): boolean { return this.move === 'dead'; }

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
    this.facing = 1;
    this.move = 'idle';
    this.moveFrames = 0;
    this.grounded = false;
    this.wallDir = 0;
    this.crouching = false;
    this.sneaking = false;
    this.airDashesLeft = t.airDashCount;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.dashFrames = 0;
    this.dashMomentum = false;
    this.wallJumpLock = 0;
    this.threadJumpCharges = t.threadJumpCharges;
    this.threadJumpCooldown = 0;
    this.hp = t.maxHp;
    this.mp = t.maxMp;
    this.invuln = 0;
    this.hurtFrames = 0;
    this.deadFrames = 0;
    this.lockFrames = 0;
  }

  setMove(s: MoveState): void {
    if (this.move !== s) {
      this.move = s;
      this.moveFrames = 0;
    }
  }
}
