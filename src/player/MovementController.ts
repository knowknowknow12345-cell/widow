import type { InputState } from '../core/Actions';
import type { CollisionWorld } from '../physics/Collision';
import { frames, jumpVelocity, launchVelocity, wallJumpVelocity, type Tuning } from '../config/Tuning';
import { approach } from '../math/Vector2';
import { FIXED_DT } from '../core/GameTime';
import { GRAVITY_FIELD } from '../config/AtAbilities';
import type { Effects } from '../core/Effects';
import type { Player } from './Player';
import { CROUCH_H, STAND_H } from './PlayerState';
import { SurfaceClimbController } from './SurfaceClimbController';

/** Implemented by the thread layer: physics for the wire-driven move states. */
export interface ThreadMovementHooks {
  /** One tick of the wire states ('wireFire' | 'wire' | 'wireSpin'). */
  stepWire(input: InputState): void;
}

/**
 * Gravity of a place (STAGE 02 보스전 2페이즈): replaces her own while it is set. Speeds along the ground, dashes,
 * the wire and holding on to walls are not touched. Whoever sets it takes it away again (gimmicks/BossRoom).
 */
export interface GravityField { gravity: number; maxFall: number; jumpHeight: number; jumpCut: number }

/** Test switches that change movement rules (debug panel). */
export interface MovementFlags {
  infiniteAirDash: boolean;
  /** Ceiling hanging (locked with the wire ability in the hideout tutorial). */
  ceilingCling: boolean;
}

/** Distance (px) at which a wall still counts for a wall jump. */
const WALL_JUMP_REACH = 4;
/** Within this many px under her floating height the water lifts her to the surface by itself. */
const FLOAT_ZONE = 28;
/** A new Z this close to the floating height jumps out of the water. */
const SURFACE_JUMP_ZONE = 16;

/**
 * Movement layer: run, jump, dash, dash jump, air dash, wall jump, and the
 * test-only crouch / sneak. Wall / ceiling cling, climbing and corner
 * transitions live in SurfaceClimbController (`this.surface`).
 *
 * Control model (spec "미끄러짐 제거"): horizontal speed is SET from the input
 * every tick — no acceleration, deceleration, friction or air inertia.
 *   ground: vx = axis × run speed (instant start, instant stop, instant reversal)
 *   air:    vx = axis × (run speed, or dash speed during a dash jump)
 * Exceptions that own the horizontal speed for a while: ground dash, air dash,
 * the 0.04s wall-jump lock, the wire, a combat lunge (`forceVelX`) and hurt
 * knockback. When they end, control returns on the very next tick.
 *
 * It never reads the combat
 * state except `speedMul` (ground attacks slow the run) and `actionLock`
 * (jump / dash stay buffered until the attack's cancel frame).
 */
export class MovementController {
  thread: ThreadMovementHooks | null = null;
  flags: MovementFlags = { infiniteAirDash: false, ceilingCling: true };
  /** AT part REVERSE: may a running dash be turned around? (GameWorld asks the loadout.) */
  canTurnDash: () => boolean = () => false;
  /** AT part ACCELERATION MODULE: factor on the speed of ground and air dashes. */
  dashBoost: () => number = () => 1;
  /** Gravity of the place she is in (null: the ordinary one). */
  field: GravityField | null = null;
  /** Wall / ceiling movement and corner transitions. */
  readonly surface: SurfaceClimbController;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning, private fx?: Effects) {
    this.surface = new SurfaceClimbController(p, world, t, this, fx);
  }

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
    p.ceilingDropFrames++;
    if (p.dashEndFrames > 0 && --p.dashEndFrames > 0 && p.move !== 'idle') p.dashEndFrames = 0;
    if (p.wireArriveFrames > 0) p.wireArriveFrames--;
    if (this.flags.infiniteAirDash) p.airDashesLeft = Math.max(p.airDashesLeft, 1);
    if (p.waterExit > 0) p.waterExit = p.swimming ? p.waterExit - 1 : 0;
    if (p.waterDashWait > 0) p.waterDashWait--;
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
      case 'wallCling': case 'wallClimb': this.surface.stepWall(input); break;
      case 'ceilingCling': case 'ceilingMove': this.surface.stepCeiling(input); break;
      case 'ceilingDash': this.surface.stepCeilingDash(input); break;
      case 'corner': this.surface.stepCorner(); break;
      default: if (p.swimming && p.waterExit <= 0) this.stepSwim(input); else this.stepNormal(input); break;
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
    p.releaseJumped = false;
    p.dashJump = false;
    p.jumpCutArmed = false;
    p.coyote = 0;
    p.wallJumpArmed = true;
    if (p.moveFrames > 4 || p.move === 'fall') {
      p.landFrames = 7;
      this.fx?.dust(p.cx, p.feetY, 0, 5);
    }
    if (p.move === 'jump' || p.move === 'fall' || p.move === 'airDash') {
      p.setMove(Math.abs(p.vel.x) > 0 ? 'run' : 'idle');
    }
  }

  private applyGravity(scale = 1): void {
    const p = this.p, t = this.t;
    p.vel.y += (this.field?.gravity ?? t.gravity) * scale * this.dt;
    const max = this.field?.maxFall ?? t.maxFallSpeed;
    if (p.vel.y > max) p.vel.y = max;
  }

  /** Upward speed of a jump here. */
  get jumpSpeed(): number { return this.field ? launchVelocity(this.field.gravity, this.field.jumpHeight) : jumpVelocity(this.t); }
  private get wallJumpSpeed(): number { return this.field ? this.jumpSpeed : wallJumpVelocity(this.t); }

  /** Knockback / death physics: no control. */
  private stepPassive(friction: number): void {
    const p = this.p, t = this.t;
    if (p.swimming) { // knocked about in the water: it slows her, and she sinks gently
      p.vel.x *= 0.9;
      p.vel.y = approach(p.vel.y, t.waterSinkSpeed, (Math.abs(p.vel.y) > t.waterSinkSpeed ? t.waterDrag : t.waterGravity) * this.dt);
    } else this.applyGravity();
    if (p.grounded) p.vel.x *= friction;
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
    p.vel.y = -this.jumpSpeed;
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
    p.vel.x = dir * t.dashJumpSpeed;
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
    p.dashAttackUsed = false; // a new dash allows a new dash attack
    if (p.swimming) { // under water: a short burst, on the bottom too, with a pause between two
      if (p.waterDashWait > 0) return false;
      p.waterDashWait = frames(t.waterDashDuration) + frames(t.waterDashCooldown);
      p.airDashFromDashJump = false;
      p.dashFrames = frames(t.waterDashDuration);
      p.vel.y = 0;
      p.setMove('airDash');
      return true;
    }
    if (p.grounded) {
      if (!this.setCrouch(false)) return false;
      p.dashFrames = frames(t.dashDuration);
      p.setMove('dash');
      this.fx?.dust(p.cx, p.feetY, p.dashDir, 4);
      return true;
    }
    if (p.airDashesLeft > 0 || this.flags.infiniteAirDash) {
      if (!this.flags.infiniteAirDash) p.airDashesLeft--;
      p.airDashFromDashJump = p.dashJump;
      this.airDashStart();
      p.vel.y = 0;
      p.jumpCutArmed = false;
      p.setMove('airDash');
      this.fx?.ring(p.cx - p.dashDir * 6, p.cy, 14, 0.18);
      return true;
    }
    return false;
  }

  /** Wall jump if a wall is within reach and the contact is fresh. Returns true when it fired. */
  tryWallJump(input: InputState): boolean {
    const p = this.p;
    if (p.jumpBuffer <= 0 || p.grounded || p.wallNear === 0 || !p.wallJumpArmed || p.actionLock) return false;
    this.wallJump(p.wallNear, input);
    return true;
  }

  wallJump(wallDir: number, input: InputState): void {
    const p = this.p, t = this.t;
    const dashKick = input.held('dash');
    const speedX = dashKick ? Math.max(t.dashJumpSpeed, t.wallJumpSpeedX) : t.wallJumpSpeedX;
    p.vel.x = -wallDir * speedX;
    p.vel.y = p.swimming ? -t.waterRiseSpeed : -this.wallJumpSpeed; // under water: just a push off the wall
    p.dashJump = dashKick && !p.swimming;
    p.facing = wallDir > 0 ? -1 : 1;
    p.wallJumpLock = frames(t.wallJumpLock);
    p.wallJumpArmed = false;
    p.wallKickFrames = 0;
    p.jumpBuffer = 0;
    p.coyote = 0;
    p.jumpCutArmed = true;
    p.setMove('jump');
    this.fx?.dust(p.cx + wallDir * p.box.w / 2, p.cy + 14, -wallDir, 4);
    // small impact spark where the foot kicks the wall
    this.fx?.burst(p.cx + wallDir * p.box.w / 2, p.cy + 18, 6, '#ffffff', 110, 0.16, 0, 1);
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
    const speed = p.dashJump ? Math.max(t.runSpeed, t.dashJumpSpeed) : t.runSpeed;
    p.vel.x = ax * speed;
  }

  // ------------------------------------------------------------------ states

  stepNormal(input: InputState): void {
    const p = this.p, t = this.t;
    if (p.plunge) { this.stepPlunge(); return; }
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
      const max = (p.crouching ? t.crouchSpeed : p.sneaking ? t.sneakSpeed : t.runSpeed) * p.speedMul * p.scriptSpeedMul;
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
      p.vel.y *= this.field?.jumpCut ?? t.jumpCut;
      p.jumpCutArmed = false;
    }
    if (p.vel.y >= 0) p.jumpCutArmed = false;

    this.applyGravity();
    if (p.forceVelX !== null && p.rushHover) p.vel.y = 0; // air dash: no drop
    this.integrate();

    // state selection
    if (p.grounded) {
      if (p.crouching) p.setMove('crouch');
      else if (p.sneaking) p.setMove('sneak');
      else p.setMove(ax !== 0 && Math.abs(p.vel.x) > 0 ? 'run' : 'idle');
    } else {
      if (p.crouching) this.setCrouch(false);
      p.setMove(p.vel.y < 0 ? 'jump' : 'fall');
      // wall cling: past the top of the jump, touching a wall, holding toward it.
      // (While still rising the jump continues, so repeated wall kicks stay faster than climbing.)
      if (p.wallDir !== 0 && ax === p.wallDir && p.vel.y >= 0 && this.surface.canClingWall(p.wallDir)) {
        this.surface.enterWall(p.wallDir);
      } else if (p.ceilingTouch && input.held('up') && this.surface.canClingCeiling()) {
        // ceiling cling: ↑ held while touching a ceiling during a jump
        this.surface.enterCeiling();
      }
    }
  }

  /** 내려꽂아 베기: no steering, no wall or ceiling to catch, faster than any fall; the attack ends it. */
  private stepPlunge(): void {
    const p = this.p;
    if (p.crouching) this.setCrouch(false);
    p.dashJump = p.jumpCutArmed = false;
    p.vel.set(0, p.plunge === 'drop' ? GRAVITY_FIELD.plunge : 0);
    this.integrate();
    if (!p.grounded) p.setMove('fall');
  }

  /**
   * Under water (STAGE 02 명세 27–28): its own numbers (Tuning water*), the land ones are not touched.
   * Arrows set the horizontal speed at once, as everywhere else. Z held rises; let go, she sinks slowly;
   * ↓ sinks faster. Just below the surface she floats up by herself, head out; a new Z there jumps out.
   */
  private stepSwim(input: InputState): void {
    const p = this.p, t = this.t;
    const ax = input.axisX();
    if (p.crouching) this.setCrouch(false);
    p.sneaking = false;
    p.dashJump = false;
    p.jumpCutArmed = false;
    if (this.startDash(input)) return;
    this.faceInput(ax);
    p.vel.x = p.forceVelX !== null ? p.forceVelX : ax * (p.grounded ? t.waterWalkSpeed : t.waterSwimSpeed) * p.speedMul;

    const rise = input.held('jump'), dive = input.held('down');
    const below = p.waterSurface === null ? Infinity : p.box.y - (p.waterSurface - t.waterFloat); // px under her floating height
    if (p.jumpBuffer > 0 && !p.actionLock && !p.grounded && below < SURFACE_JUMP_ZONE) {
      p.vel.y = -launchVelocity(t.gravity, t.waterJumpHeight);
      p.jumpBuffer = 0;
      p.jumpCutArmed = true;
      p.waterExit = 12;
      p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
      p.setMove('jump');
      this.integrate();
      return;
    }
    if (p.jumpBuffer > 0 && !p.actionLock) { // a push off the bottom / the first stroke
      if (below > FLOAT_ZONE * 2) p.jumpBuffer = 0; // close to the surface the press is kept: it jumps out on arrival
      p.vel.y = Math.min(p.vel.y, -t.waterRiseSpeed * 0.7);
    }
    let want = rise && !p.actionLock ? -t.waterRiseSpeed : dive ? t.waterDiveSpeed : t.waterSinkSpeed;
    let pull = want < 0 ? t.waterRiseAccel : t.waterGravity * (dive ? 3 : 1);
    if (!dive && below < FLOAT_ZONE) { want = Math.max(-t.waterRiseSpeed, Math.min(t.waterRiseSpeed, -below * 9)); pull = t.waterDrag; } // afloat
    if (Math.abs(p.vel.y) > Math.abs(want) && Math.sign(p.vel.y) === Math.sign(want || p.vel.y)) pull = t.waterDrag; // a plunge is slowed
    p.vel.y = approach(p.vel.y, want, pull * this.dt);
    if (p.forceVelX !== null && p.rushHover) p.vel.y = 0;
    this.integrate();

    if (p.grounded) { p.setMove(ax !== 0 && Math.abs(p.vel.x) > 0 ? 'run' : 'idle'); return; }
    p.setMove('swim');
    if (p.wallDir !== 0 && ax === p.wallDir && p.vel.y >= 0 && this.surface.canClingWall(p.wallDir)) this.surface.enterWall(p.wallDir);
    else if (p.ceilingTouch && input.held('up') && this.surface.canClingCeiling()) this.surface.enterCeiling();
  }

  /**
   * Ground dash (variable length): runs while C is held, ends the moment C is released or
   * after dashDuration (the maximum). Holding C past the maximum does not dash again: a new
   * dash needs a new press (dashBuffer is only set on the press).
   */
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
    this.turnDash(input);
    if (p.dashFrames <= 0 || !input.held('dash') || ax === -p.dashDir) {
      // dash over (released / maximum / reversed): the dash speed is gone this very tick,
      // normal control takes over — run with the arrows, stand still without (no slide)
      this.endDash(input);
      return;
    }
    p.dashFrames--;
    p.vel.x = p.dashDir * (p.swimming ? this.t.waterDashSpeed : this.t.dashSpeed * this.dashBoost()) * p.speedMul;
    if (p.jumpBuffer > 0 && !p.actionLock) {
      // dash jump: keeps the dash-jump speed even if C is released afterwards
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
    }
    if (p.moveFrames % 4 === 0) this.fx?.dust(p.cx, p.feetY, p.dashDir, 1);
  }

  /** Frames and px of a new air dash. The distance is that of the ordinary one, tick for tick, whatever its speed. */
  private airDashStart(): void {
    const p = this.p, n = frames(this.t.airDashDuration);
    p.dashRoom = n * this.t.airDashSpeed * this.dt;
    p.dashFrames = Math.ceil(n / this.dashBoost() - 1e-9);
  }

  /** Speed (px/s) of an air or ceiling dash for this tick; a faster one spends its px and ends exactly where the slow one does. */
  airDashSpeed(): number {
    const p = this.p, t = this.t, k = this.dashBoost();
    if (p.swimming) return t.waterDashSpeed;
    if (k === 1) return t.airDashSpeed;
    const v = Math.min(t.airDashSpeed * k, p.dashRoom / this.dt);
    p.dashRoom -= v * this.dt;
    return v;
  }

  /** Air dash: same input as the ground dash (hold C, release ends it, airDashDuration is the maximum). */
  private stepAirDash(input: InputState): void {
    const p = this.p, t = this.t;
    if (this.tryWallJump(input)) { this.integrate(); return; }
    if (p.dashFrames <= 0 || !input.held('dash')) {
      this.endDash(input);
      return;
    }
    this.turnDash(input);
    p.dashFrames--;
    p.vel.x = p.dashDir * this.airDashSpeed();
    p.vel.y = 0;
    this.integrate();
    if (p.wallDir === p.dashDir && input.axisX() === p.dashDir && this.surface.canClingWall(p.dashDir)) {
      this.surface.enterWall(p.dashDir);
      return;
    }
    if (p.grounded || p.wallDir === p.dashDir) {
      // landed / hit a wall: normal speed from the next tick (a dash jump that was already
      // running before the air dash resumes in the air), immediate stop without input
      p.dashJump = !p.grounded && p.airDashFromDashJump;
      p.dashFrames = 0;
      const ax = input.axisX();
      if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
      p.vel.x = ax * (p.dashJump ? Math.max(t.runSpeed, t.dashJumpSpeed) : t.runSpeed * p.speedMul);
      p.setMove(p.grounded ? (ax !== 0 ? 'run' : 'idle') : 'fall');
    }
  }

  /**
   * AT part REVERSE: the opposite arrow turns the running dash around at once, as often as she likes.
   * Only the direction changes. It is still the same dash: the time left (so also the distance travelled
   * in all, back and forth added up), the air dashes left and the one dash attack are not touched, and
   * it moves through the same collision step. The last arrow pressed counts, also over one still held.
   */
  turnDash(input: InputState): void {
    const p = this.p, back = p.dashDir > 0 ? -1 : 1, ax = input.axisX();
    if (p.dashFrames <= 0 || !input.held('dash') || !this.canTurnDash()) return;
    if (ax !== back && !(ax === 0 && input.pressed(back > 0 ? 'right' : 'left') && !input.pressed(back > 0 ? 'left' : 'right'))) return;
    p.dashDir = back;
    p.facing = back;
    if (p.grounded) this.fx?.dust(p.cx, p.feetY, back, 3);
  }

  /**
   * End of a ground / air dash: the dash speed is dropped at once and this tick is already
   * normal control (run speed with an arrow, zero without; gravity and falling as usual).
   */
  private endDash(input: InputState): void {
    const p = this.p;
    // the dash speed is gone; only a dash jump that was already running before an air dash
    // continues (spec: a dash jump, once started, is kept even when C is released)
    p.dashJump = p.move === 'airDash' && !p.grounded && p.airDashFromDashJump;
    p.dashFrames = 0;
    // ground dash: the body rises out of the dash (DashEnd pose) if she stands still; running or
    // jumping right away skips it (the pose never holds control back)
    p.dashEndFrames = p.move === 'dash' && p.grounded ? 8 : 0;
    p.setMove(p.grounded ? 'idle' : 'fall');
    if (p.swimming && p.waterExit <= 0) this.stepSwim(input); else this.stepNormal(input);
  }

  /**
   * A dash attack takes over from the dash (called by the combat layer on the tick X starts it):
   * the dash state ends now and the attack's rush (`forceVelX`) owns the speed. No dash jump
   * momentum is kept, so normal control returns as soon as the attack ends (no inertia).
   */
  /**
   * After a dash attack: C still held and dash time left -> the same dash continues (ground dash on
   * the ground, air dash in the air). `frames` is what was left of the dash minus the attack's
   * length, so attacking never extends the maximum dash time. No new dash attack in it.
   */
  resumeDash(frames: number): void {
    const p = this.p;
    if (frames <= 0) return;
    p.dashFrames = frames;
    if (p.grounded) p.setMove('dash');
    else { p.vel.y = 0; p.setMove('airDash'); }
    p.moveFrames = 6; // straight into the dash loop pose (no DashStart again)
  }

  endDashForAttack(): void {
    const p = this.p;
    if (p.move === 'ceilingDash') this.surface.leave(); // she cuts out of it upright, in the air
    else if (p.move !== 'dash' && p.move !== 'airDash') return;
    p.dashJump = false;
    p.airDashFromDashJump = false;
    p.dashFrames = 0;
    if (!p.grounded) p.vel.y = 0;
    p.setMove(p.grounded ? 'idle' : 'fall');
  }
}
