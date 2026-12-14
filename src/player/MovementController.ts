import type { InputState } from '../core/Actions';
import type { CollisionWorld } from '../physics/Collision';
import { frames, jumpVelocity, wallJumpVelocity, type Tuning } from '../config/Tuning';
import { approach } from '../math/Vector2';
import { FIXED_DT } from '../core/GameTime';
import type { Effects } from '../core/Effects';
import type { Player } from './Player';
import { CROUCH_H, STAND_H } from './PlayerState';

/** Implemented by the thread layer: physics for the wire-driven move states. */
export interface ThreadMovementHooks {
  /** One tick of the wire states ('wireFire' | 'wire' | 'wireSpin'). */
  stepWire(input: InputState): void;
}

/** Test switches that change movement rules (debug panel). */
export interface MovementFlags {
  infiniteAirDash: boolean;
}

/** Distance (px) at which a wall still counts for a wall jump. */
const WALL_JUMP_REACH = 4;

/**
 * Movement layer: run, jump, dash, dash jump, air dash, wall slide / wall jump,
 * and the test-only crouch / sneak / ceiling hang.
 *
 * Control model (spec "미끄러짐 제거"): horizontal speed is SET from the input
 * every tick — no acceleration, deceleration, friction or air inertia.
 *   ground: vx = axis × run speed (instant start, instant stop, instant reversal)
 *   air:    vx = axis × (run speed, or dash speed during a dash jump)
 * Exceptions that own the horizontal speed for a while: ground dash, air dash,
 * the 0.04s wall-jump lock, the wire, a combat lunge (`forceVelX`) and hurt
 * knockback. When they end, control returns on the very next tick.
 *
 * Original note: movement layer: run, jump, dash, dash jump, air dash, wall slide / wall jump,
 * and the test-only crouch / sneak / ceiling hang. It never reads the combat
 * state except `speedMul` (ground attacks slow the run) and `actionLock`
 * (jump / dash stay buffered until the attack's cancel frame).
 */
export class MovementController {
  thread: ThreadMovementHooks | null = null;
  flags: MovementFlags = { infiniteAirDash: false };

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning, private fx?: Effects) {}

  private get dt(): number { return FIXED_DT; }

  update(input: InputState): void {
    const p = this.p, t = this.t;
    p.wasGrounded = p.grounded;
    p.moveFrames++;
    if (input.pressed('jump')) p.jumpBuffer = frames(t.jumpBuffer) + 1;
    if (p.jumpBuffer > 0 && p.move !== 'wireSpin') p.jumpBuffer--;
    if (input.pressed('dash')) p.dashBuffer = 5;
    else if (p.dashBuffer > 0 && p.move !== 'wireSpin') p.dashBuffer--;
    if (p.coyote > 0) p.coyote--;
    if (p.wallJumpLock > 0) p.wallJumpLock--;
    if (p.landFrames > 0) p.landFrames--;
    if (p.skidFrames > 0) p.skidFrames--;
    if (p.turnFrames > 0) p.turnFrames--;
    if (p.dropThrough > 0) p.dropThrough--;
    p.wallKickFrames++;
    if (p.wireArriveFrames > 0) p.wireArriveFrames--;
    if (this.flags.infiniteAirDash) p.airDashesLeft = Math.max(p.airDashesLeft, 1);
    const vx0 = p.vel.x, vy0 = p.vel.y;

    switch (p.move) {
      case 'dead': this.stepPassive(0.85); break;
      case 'hurt':
        if (--p.hurtFrames <= 0) p.setMove(p.grounded ? 'idle' : 'fall');
        this.stepPassive(0.95);
        break;
      case 'locked':
        p.vel.set(0, 0);
        if (--p.lockFrames <= 0) p.setMove(p.grounded ? 'idle' : 'fall');
        break;
      case 'wireFire': case 'wire': case 'wireSpin':
        if (this.thread) this.thread.stepWire(input); else p.setMove('fall');
        break;
      case 'dash': this.stepGroundDash(input); break;
      case 'airDash': this.stepAirDash(input); break;
      case 'wallSlide': this.stepWallSlide(input); break;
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
    p.wallNear = p.wallDir !== 0 ? p.wallDir
      : w.wallNear(p.box, 1, WALL_JUMP_REACH) ? 1 : w.wallNear(p.box, -1, WALL_JUMP_REACH) ? -1 : 0;
    if (p.wallNear === 0) p.wallJumpArmed = true; // left the wall: the next contact may wall jump again
    p.ceilingTouch = !!w.touching(p.box, 'up');
    if (p.grounded && !p.wasGrounded) this.onLand();
    if (!p.grounded && p.wasGrounded && p.vel.y >= 0) p.coyote = frames(this.t.coyoteTime);
  }

  private onLand(): void {
    const p = this.p, t = this.t;
    p.airDashesLeft = t.airDashCount;
    p.dashJump = false;
    p.jumpCutArmed = false;
    p.coyote = 0;
    p.wallJumpArmed = true;
    if (p.moveFrames > 4 || p.move === 'fall') {
      p.landFrames = 7;
      this.fx?.dust(p.cx, p.feetY, 0, 5);
    }
    if (p.move === 'jump' || p.move === 'fall' || p.move === 'airDash' || p.move === 'wallSlide') {
      p.setMove(Math.abs(p.vel.x) > 0 ? 'run' : 'idle');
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

  private faceInput(ax: number): void {
    const p = this.p;
    if (ax !== 0 && ax !== p.facing) {
      p.facing = ax > 0 ? 1 : -1;
      if (p.grounded) p.turnFrames = 6;
    }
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

  /** Dash jump: a jump that keeps the dash's horizontal speed (spec 9.3). */
  doDashJump(dir: number): void {
    const p = this.p, t = this.t;
    this.doJump();
    p.vel.x = dir * t.dashSpeed * t.dashJumpKeep;
    p.dashJump = true;
  }

  /** Stand up if crouching (wire start etc). Returns false when there is no headroom. */
  standUp(): boolean { return this.setCrouch(false); }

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

  /** C: ground dash on the ground, air dash in the air. */
  startDash(input: InputState): boolean {
    const p = this.p, t = this.t;
    if (p.dashBuffer <= 0 || p.actionLock) return false;
    p.dashBuffer = 0;
    const ax = input.axisX();
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    p.dashDir = p.facing;
    if (p.grounded) {
      if (!this.setCrouch(false)) return false;
      p.dashFrames = frames(t.dashDuration);
      p.setMove('dash');
      this.fx?.dust(p.cx, p.feetY, p.dashDir, 4);
      return true;
    }
    if (p.airDashesLeft > 0 || this.flags.infiniteAirDash) {
      if (!this.flags.infiniteAirDash) p.airDashesLeft--;
      p.dashFrames = frames(t.airDashDuration);
      p.vel.y = 0;
      p.jumpCutArmed = false;
      p.setMove('airDash');
      this.fx?.ring(p.cx - p.dashDir * 6, p.cy, 14, 0.18);
      return true;
    }
    return false;
  }

  /** Wall jump if a wall is within reach and the contact is fresh. Returns true when it fired. */
  private tryWallJump(input: InputState): boolean {
    const p = this.p;
    if (p.jumpBuffer <= 0 || p.grounded || p.wallNear === 0 || !p.wallJumpArmed || p.actionLock) return false;
    this.wallJump(p.wallNear, input);
    return true;
  }

  wallJump(wallDir: number, input: InputState): void {
    const p = this.p, t = this.t;
    const dashKick = input.held('dash');
    const speedX = dashKick ? Math.max(t.dashSpeed * t.dashJumpKeep, t.wallJumpSpeedX) : t.wallJumpSpeedX;
    p.vel.x = -wallDir * speedX;
    p.vel.y = -wallJumpVelocity(t);
    p.dashJump = dashKick;
    p.facing = wallDir > 0 ? -1 : 1;
    p.wallJumpLock = frames(t.wallJumpLock);
    p.wallJumpArmed = false;
    p.wallKickFrames = 0;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.jumpCutArmed = true;
    p.setMove('jump');
    this.fx?.dust(p.cx + wallDir * 7, p.cy + 10, -wallDir, 4);
  }

  /**
   * Horizontal air control shared by jump / fall: speed follows the arrow keys
   * instantly. A dash jump keeps the dash speed (also when reversing); releasing
   * the arrows stops horizontal motion at once. Gravity is untouched.
   */
  private airControl(ax: number): void {
    const p = this.p, t = this.t;
    if (p.wallJumpLock > 0) return; // short forced push after a wall kick
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    const speed = p.dashJump ? Math.max(t.runSpeed, t.dashSpeed * t.dashJumpKeep) : t.runSpeed;
    p.vel.x = ax * speed;
  }

  // ------------------------------------------------------------------ states

  private stepNormal(input: InputState): void {
    const p = this.p, t = this.t;
    const ax = input.axisX();

    // test-only: crouch (↓ on the ground) / sneak (D)
    const wantCrouch = p.grounded && input.held('down');
    if (wantCrouch) this.setCrouch(true);
    else if (p.crouching) this.setCrouch(false);
    p.sneaking = p.grounded && input.held('testSneak') && !p.crouching;

    if (this.startDash(input)) return;

    if (p.forceVelX !== null) {
      p.vel.x = p.forceVelX; // combat lunge owns the horizontal speed
    } else if (p.grounded) {
      // instant: full speed on press, zero on release, immediate reversal (no slide)
      const max = (p.crouching ? t.crouchSpeed : p.sneaking ? t.sneakSpeed : t.runSpeed) * p.speedMul;
      this.faceInput(ax);
      p.vel.x = ax * max;
    } else {
      this.airControl(ax);
    }

    // jump / drop-through
    if (p.jumpBuffer > 0 && (p.grounded || p.coyote > 0) && !p.actionLock) {
      const ground = this.world.touching(p.box, 'down');
      if (input.held('down') && ground?.oneWay) {
        p.dropThrough = 12;
        p.jumpBuffer = 0;
        p.grounded = false;
        this.setCrouch(false);
      } else if (this.setCrouch(false)) {
        this.doJump();
      }
    } else if (!p.grounded) {
      this.tryWallJump(input);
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
      else p.setMove(ax !== 0 && Math.abs(p.vel.x) > 0 ? 'run' : 'idle');
    } else {
      if (p.crouching) this.setCrouch(false);
      p.setMove(p.vel.y < 0 ? 'jump' : 'fall');
      // wall slide: falling, touching a wall, holding toward it
      if (p.wallDir !== 0 && ax === p.wallDir && p.vel.y >= 0) {
        if (t.airDashResetOnWall) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
        p.dashJump = false;
        p.setMove('wallSlide');
      }
      // test-only ceiling hang: ↑ held while touching a ceiling
      if (p.ceilingTouch && input.held('up')) {
        p.vel.set(0, 0);
        p.dashJump = false;
        p.setMove('ceilingHang');
      }
    }
  }

  private stepGroundDash(input: InputState): void {
    const p = this.p;
    const ax = input.axisX();
    // C again (e.g. with the opposite arrow) restarts the dash in the new direction
    if (p.dashBuffer > 0 && !p.actionLock) {
      p.dashBuffer = 0;
      if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
      p.dashDir = p.facing;
      p.dashFrames = frames(this.t.dashDuration);
      p.moveFrames = 0;
    }
    p.dashFrames--;
    p.vel.x = p.dashDir * this.t.dashSpeed * p.speedMul;
    if (p.jumpBuffer > 0 && !p.actionLock) {
      this.doDashJump(p.dashDir);
      this.applyGravity();
      this.integrate();
      return;
    }
    this.applyGravity();
    this.integrate();
    if (!p.grounded) {
      // dashed off a ledge: keep the dash momentum in the air
      p.dashJump = true;
      p.coyote = frames(this.t.coyoteTime);
      p.setMove('fall');
    } else if (p.dashFrames <= 0 || ax === -p.dashDir) {
      // dash over (or reversed): normal control at once — run with the arrows, stop without
      this.faceInput(ax);
      p.vel.x = ax * this.t.runSpeed * p.speedMul;
      p.setMove(ax !== 0 ? 'run' : 'idle');
    }
    if (p.moveFrames % 4 === 0) this.fx?.dust(p.cx, p.feetY, p.dashDir, 1);
  }

  private stepAirDash(input: InputState): void {
    const p = this.p, t = this.t;
    if (this.tryWallJump(input)) { this.integrate(); return; }
    p.dashFrames--;
    p.vel.x = p.dashDir * t.airDashSpeed;
    p.vel.y = 0;
    this.integrate();
    if (p.wallDir === p.dashDir && input.axisX() === p.dashDir) {
      if (t.airDashResetOnWall) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
      p.setMove('wallSlide');
      return;
    }
    if (p.dashFrames <= 0 || p.grounded || p.wallDir === p.dashDir) {
      // end: dash-jump speed while an arrow is held, immediate stop without input
      p.dashJump = true;
      const ax = input.axisX();
      if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
      p.vel.x = ax * Math.max(t.runSpeed, t.dashSpeed * t.dashJumpKeep);
      if (!p.grounded) p.setMove('fall');
      else p.setMove(ax !== 0 ? 'run' : 'idle');
    }
  }

  private stepWallSlide(input: InputState): void {
    const p = this.p, t = this.t, dt = this.dt;
    const ax = input.axisX();
    const dir = p.wallDir;
    if (this.tryWallJump(input)) { this.integrate(); return; }
    if (dir === 0 || ax !== dir) {
      p.setMove('fall');
      this.stepNormal(input);
      return;
    }
    p.facing = dir > 0 ? 1 : -1;
    if (this.startDash(input)) {
      // air dash away from the wall
      p.facing = dir > 0 ? -1 : 1;
      p.dashDir = p.facing;
      return;
    }
    p.vel.x = dir * 20; // keep contact
    p.vel.y = Math.min(approach(p.vel.y, t.wallSlideSpeed, t.gravity * dt), t.wallSlideSpeed);
    if (p.moveFrames % 6 === 0) this.fx?.dust(p.cx + dir * 7, p.box.y + 8, 0, 1);
    this.integrate();
    if (p.grounded) p.setMove('idle');
  }

  /** Test-only ceiling hang: ←/→ move along it, Z or ↓ drops, C dashes away. */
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
    if (this.startDash(input)) return;
    p.vel.x = ax * t.ceilingMoveSpeed;
    p.vel.y = -30; // press into the ceiling
    this.integrate();
    if (!p.ceilingTouch) p.setMove('fall');
  }
}
