import type { InputState } from '../core/Actions';
import type { CollisionWorld } from '../physics/Collision';
import { jumpVelocity, type Tuning } from '../config/Tuning';
import { approach, sign } from '../math/Vector2';
import { FIXED_DT } from '../core/GameTime';
import type { Effects } from '../core/Effects';
import type { Player } from './Player';
import { CROUCH_H, STAND_H } from './PlayerState';

/** Implemented by the thread layer: physics for the thread-driven move states. */
export interface ThreadMovementHooks {
  /** Integrate one tick of web swing physics (state 'swing'). */
  stepSwing(input: InputState): void;
  /** Integrate one tick of wire dash physics (state 'wireDash'). */
  stepWire(input: InputState): void;
}

/**
 * Movement layer. Owns run/jump/dash/wall/ceiling/crouch physics and the
 * move-state machine. It never looks at the combat state except the
 * `speedMul` the combat layer exposes, so attacks cannot cancel movement.
 */
export class MovementController {
  thread: ThreadMovementHooks | null = null;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning, private fx?: Effects) {}

  private get dt(): number { return FIXED_DT; }

  update(input: InputState): void {
    const p = this.p, t = this.t;
    p.wasGrounded = p.grounded;
    p.moveFrames++;
    if (input.pressed('jump')) p.jumpBuffer = t.jumpBufferFrames + 1;
    if (p.jumpBuffer > 0) p.jumpBuffer--;
    if (p.coyote > 0) p.coyote--;
    if (p.wallJumpLock > 0) p.wallJumpLock--;
    if (p.landFrames > 0) p.landFrames--;
    if (p.dropThrough > 0) p.dropThrough--;
    if (p.threadJumpCooldown > 0) p.threadJumpCooldown = Math.max(0, p.threadJumpCooldown - this.dt);
    const vx0 = p.vel.x, vy0 = p.vel.y;

    switch (p.move) {
      case 'dead': this.stepPassive(0.9); break;
      case 'hurt':
        if (--p.hurtFrames <= 0) p.setMove(p.grounded ? 'idle' : 'fall');
        this.stepPassive(0.98);
        break;
      case 'locked':
        p.vel.set(0, 0);
        if (--p.lockFrames <= 0) p.setMove(p.grounded ? 'idle' : 'fall');
        break;
      case 'swing':
        if (this.thread) this.thread.stepSwing(input); else p.setMove('fall');
        break;
      case 'wireDash':
        if (this.thread) this.thread.stepWire(input); else p.setMove('fall');
        break;
      case 'dash': this.stepGroundDash(input); break;
      case 'airDash': this.stepAirDash(input); break;
      case 'wallSlide': case 'wallCling': case 'wallClimb': this.stepWall(input); break;
      case 'ceilingHang': this.stepCeiling(input); break;
      default: this.stepNormal(input); break;
    }

    p.accel.set((p.vel.x - vx0) / this.dt, (p.vel.y - vy0) / this.dt);
    p.extForce.set(0, 0);
  }

  // ------------------------------------------------------------------ helpers

  /** Integrate velocity with swept collision and refresh contact flags. */
  integrate(): { hitX: boolean; hitY: boolean } {
    const p = this.p, w = this.world;
    p.extVel.x = (p.extVel.x + p.extForce.x * this.dt) * 0.88;
    p.extVel.y = (p.extVel.y + p.extForce.y * this.dt) * 0.88;
    const rx = w.moveX(p.box, (p.vel.x + p.extVel.x) * this.dt);
    const ry = w.moveY(p.box, (p.vel.y + p.extVel.y) * this.dt, p.dropThrough > 0);
    if (rx.hit) { p.vel.x = 0; p.extVel.x = 0; }
    if (ry.hit) { p.vel.y = 0; p.extVel.y = 0; }
    this.refreshContacts();
    return { hitX: !!rx.hit, hitY: !!ry.hit };
  }

  refreshContacts(): void {
    const p = this.p, w = this.world;
    const down = w.touching(p.box, 'down', p.dropThrough <= 0);
    p.grounded = !!down && p.vel.y >= -1;
    p.wallDir = w.touching(p.box, 'right') ? 1 : w.touching(p.box, 'left') ? -1 : 0;
    p.ceilingTouch = !!w.touching(p.box, 'up');
    if (p.grounded && !p.wasGrounded) this.onLand();
    if (!p.grounded && p.wasGrounded && p.vel.y >= 0) p.coyote = this.t.coyoteFrames;
  }

  private onLand(): void {
    const p = this.p, t = this.t;
    p.airDashesLeft = t.airDashCount;
    p.threadJumpCharges = t.threadJumpCharges;
    p.dashMomentum = false;
    p.jumpCutArmed = false;
    p.coyote = 0;
    if (p.moveFrames > 4 || p.move === 'fall') {
      p.landFrames = 8;
      this.fx?.dust(p.cx, p.feetY, 0, 5);
    }
    if (['jump', 'fall', 'airDash', 'threadJump', 'wallSlide', 'wallCling', 'wallClimb'].includes(p.move)) {
      p.setMove(Math.abs(p.vel.x) > 10 ? 'run' : 'idle');
    }
  }

  private applyGravity(scale = 1): void {
    const p = this.p, t = this.t;
    p.vel.y += t.gravity * scale * this.dt;
    if (p.vel.y > t.maxFallSpeed) p.vel.y = t.maxFallSpeed;
  }

  /** Knockback / death physics: no control. */
  private stepPassive(friction: number): void {
    this.applyGravity();
    if (this.p.grounded) this.p.vel.x *= friction;
    this.integrate();
  }

  doJump(): void {
    const p = this.p;
    p.vel.y = -jumpVelocity(this.t);
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.grounded = false;
    p.jumpCutArmed = true;
    p.setMove('jump');
    this.fx?.dust(p.cx, p.feetY, p.facing, 3);
  }

  private setCrouch(on: boolean): boolean {
    const p = this.p;
    if (on === p.crouching) return true;
    const feet = p.box.y + p.box.h;
    if (on) {
      p.box.h = CROUCH_H;
      p.box.y = feet - CROUCH_H;
      p.crouching = true;
      return true;
    }
    const test = { x: p.box.x, y: feet - STAND_H, w: p.box.w, h: STAND_H };
    if (this.world.overlapsSolid(test)) return false; // no headroom
    p.box.h = STAND_H;
    p.box.y = feet - STAND_H;
    p.crouching = false;
    return true;
  }

  private tryStartDash(input: InputState): boolean {
    const p = this.p, t = this.t;
    if (!input.pressed('dash')) return false;
    const ax = input.axisX();
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    p.dashDir = p.facing;
    if (p.grounded) {
      if (!this.setCrouch(false)) return false;
      p.dashFrames = t.dashFrames;
      p.setMove('dash');
      this.fx?.dust(p.cx, p.feetY, p.dashDir, 4);
      return true;
    }
    if (p.airDashesLeft > 0) {
      p.airDashesLeft--;
      p.dashFrames = t.airDashFrames;
      p.vel.y = 0;
      p.setMove('airDash');
      this.fx?.ring(p.cx - p.dashDir * 6, p.cy, 14, 0.18);
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------------ states

  private stepNormal(input: InputState): void {
    const p = this.p, t = this.t, dt = this.dt;
    const ax = input.axisX();

    // crouch / sneak (ground only)
    const wantCrouch = p.grounded && input.held('down');
    if (wantCrouch) this.setCrouch(true);
    else if (p.crouching) this.setCrouch(false);
    p.sneaking = p.grounded && input.held('sneak') && !p.crouching;

    if (this.tryStartDash(input)) return;

    // horizontal
    if (ax !== 0 && p.wallJumpLock === 0) p.facing = ax > 0 ? 1 : -1;
    const lock = p.wallJumpLock > 0;
    if (p.grounded) {
      const max = (p.crouching ? t.crouchSpeed : p.sneaking ? t.sneakSpeed : t.runSpeed) * p.speedMul;
      const target = ax * max;
      let rate: number;
      if (ax === 0) rate = t.groundDecel;
      else if (sign(p.vel.x) !== 0 && sign(p.vel.x) !== ax) rate = t.groundDecel * 1.6; // snappy turn
      else if (Math.abs(p.vel.x) > max) rate = t.groundDecel * 0.6; // bleed extra momentum
      else rate = t.groundAccel;
      p.vel.x = approach(p.vel.x, target, rate * dt);
    } else {
      const cap = p.dashMomentum ? Math.max(t.dashSpeed, t.runSpeed) : t.runSpeed;
      const ctrl = lock ? 0.15 : 1;
      if (ax !== 0) {
        if (sign(p.vel.x) === ax && Math.abs(p.vel.x) > cap) {
          p.vel.x = approach(p.vel.x, ax * cap, t.airDecel * 0.25 * dt); // keep swing/wire momentum
        } else {
          p.vel.x = approach(p.vel.x, ax * cap, t.airAccel * ctrl * dt);
        }
      } else {
        p.vel.x = approach(p.vel.x, 0, t.airDecel * (Math.abs(p.vel.x) > t.runSpeed ? 0.35 : 1) * dt);
      }
    }

    // jump / drop-through
    if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0)) {
      const ground = this.world.touching(p.box, 'down');
      if (input.held('down') && ground?.oneWay) {
        p.dropThrough = 12;
        p.jumpBuffer = 0;
        p.grounded = false;
        this.setCrouch(false);
      } else if (this.setCrouch(false)) {
        this.doJump();
      }
    }
    if (p.jumpCutArmed && p.vel.y < 0 && !input.held('jump')) {
      p.vel.y *= t.jumpCut;
      p.jumpCutArmed = false;
    }
    if (p.vel.y >= 0) p.jumpCutArmed = false;

    this.applyGravity();
    this.integrate();

    // state selection
    if (p.grounded) {
      if (p.crouching) p.setMove('crouch');
      else if (p.sneaking) p.setMove('sneak');
      else p.setMove(Math.abs(p.vel.x) > 8 || ax !== 0 ? 'run' : 'idle');
    } else {
      if (p.crouching) this.setCrouch(false);
      if (p.move !== 'threadJump' || p.vel.y >= 0) p.setMove(p.vel.y < 0 ? 'jump' : 'fall');
      // wall contact
      if (p.wallDir !== 0 && ax === p.wallDir && p.vel.y > -60 && !lock) {
        p.airDashesLeft = t.airDashCount;
        p.dashMomentum = false;
        p.setMove('wallSlide');
      } else if (p.wallDir !== 0 && p.jumpBuffer > 0) {
        this.wallJump(p.wallDir, input);
      }
      // ceiling grab
      if (p.ceilingTouch && input.held('up')) {
        p.vel.set(0, 0);
        p.setMove('ceilingHang');
      }
    }
  }

  wallJump(wallDir: number, input: InputState): void {
    const p = this.p, t = this.t;
    const dashKick = input.held('dash');
    p.vel.x = -wallDir * (dashKick ? Math.max(t.dashSpeed, t.wallJumpSpeedX) : t.wallJumpSpeedX);
    p.vel.y = -jumpVelocity(t);
    p.dashMomentum = dashKick;
    p.facing = wallDir > 0 ? -1 : 1;
    p.wallJumpLock = t.wallJumpLockFrames;
    p.jumpBuffer = 0;
    p.jumpCutArmed = true;
    p.setMove('jump');
    this.fx?.dust(p.cx + wallDir * 7, p.cy + 10, -wallDir, 4);
  }

  private stepGroundDash(input: InputState): void {
    const p = this.p, t = this.t;
    const ax = input.axisX();
    p.dashFrames--;
    p.vel.x = p.dashDir * t.dashSpeed;
    if (p.jumpBuffer > 0) {
      this.doJump();
      p.dashMomentum = true;
      return;
    }
    this.applyGravity();
    this.integrate();
    const ended = p.dashFrames <= 0 || (ax === -p.dashDir) || (!input.held('dash') && p.moveFrames > 6);
    if (!p.grounded) {
      p.dashMomentum = true;
      p.coyote = t.coyoteFrames;
      p.setMove('fall');
    } else if (ended) {
      p.setMove(ax !== 0 ? 'run' : 'idle'); // velocity is kept and blends back to run speed
    }
    if (p.moveFrames % 4 === 0) this.fx?.dust(p.cx, p.feetY, p.dashDir, 1);
  }

  private stepAirDash(input: InputState): void {
    const p = this.p, t = this.t;
    p.dashFrames--;
    p.vel.x = p.dashDir * t.dashSpeed;
    p.vel.y = 0;
    this.integrate();
    if (p.wallDir === p.dashDir && input.axisX() === p.dashDir) {
      p.setMove('wallSlide');
      return;
    }
    if (p.dashFrames <= 0 || p.grounded || p.wallDir === p.dashDir) {
      p.dashMomentum = true;
      if (!p.grounded) p.setMove('fall');
    }
    if (p.jumpBuffer > 0 && p.wallDir !== 0) this.wallJump(p.wallDir, input);
  }

  private stepWall(input: InputState): void {
    const p = this.p, t = this.t, dt = this.dt;
    const ax = input.axisX();
    const dir = p.wallDir;
    if (dir === 0) {
      // reached the top while climbing: vault onto the ledge
      if (p.move === 'wallClimb') {
        p.vel.y = -jumpVelocity(t) * 0.72;
        p.vel.x = p.facing * t.runSpeed * 0.7;
      }
      p.setMove('fall');
      this.stepNormal(input);
      return;
    }
    p.facing = dir > 0 ? 1 : -1;
    if (p.jumpBuffer > 0) {
      this.wallJump(dir, input);
      this.integrate();
      return;
    }
    if (ax === -dir) { // push away: let go
      p.vel.x = -dir * 40;
      p.setMove('fall');
      this.applyGravity();
      this.integrate();
      return;
    }
    if (input.held('up')) p.setMove('wallClimb');
    else if (input.held('down') || ax === dir) p.setMove('wallSlide');
    else p.setMove('wallCling');

    p.vel.x = dir * 20; // keep contact
    if (p.move === 'wallClimb') p.vel.y = -t.wallClimbSpeed;
    else if (p.move === 'wallCling') p.vel.y = 0; // thread-anchored
    else {
      const max = input.held('down') ? t.wallFastSlideSpeed : t.wallSlideSpeed;
      p.vel.y = Math.min(approach(p.vel.y, max, t.gravity * dt), max);
      if (p.moveFrames % 6 === 0) this.fx?.dust(p.cx + dir * 7, p.box.y + 8, 0, 1);
    }
    if (this.tryStartDashFromWall(input, dir)) return;
    this.integrate();
    if (p.grounded) p.setMove('idle');
  }

  private tryStartDashFromWall(input: InputState, dir: number): boolean {
    const p = this.p;
    if (!input.pressed('dash') || p.airDashesLeft <= 0) return false;
    p.facing = dir > 0 ? -1 : 1;
    p.dashDir = p.facing;
    p.airDashesLeft--;
    p.dashFrames = this.t.airDashFrames;
    p.setMove('airDash');
    return true;
  }

  private stepCeiling(input: InputState): void {
    const p = this.p, t = this.t;
    const ax = input.axisX();
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    if (p.jumpBuffer > 0 || input.pressed('down')) {
      p.jumpBuffer = 0;
      p.vel.y = 30;
      p.setMove('fall');
      this.integrate();
      return;
    }
    p.vel.x = ax * t.ceilingMoveSpeed;
    p.vel.y = -30; // press into the ceiling
    this.integrate();
    if (!p.ceilingTouch) {
      p.setMove('fall');
    }
    if (this.tryStartDash(input)) return;
  }
}
