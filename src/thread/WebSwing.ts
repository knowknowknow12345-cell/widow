import type { InputState } from '../core/Actions';
import type { Player } from '../player/Player';
import type { CollisionWorld } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import { solveRope } from '../physics/RopeConstraint';
import { raycast } from '../physics/Raycast';
import { approach, clamp } from '../math/Vector2';
import type { Anchor } from './ThreadTypes';

/**
 * Web swing: a pendulum driven purely by velocity + an inextensible rope
 * constraint (no scripted circular motion). Attaching or releasing never
 * modifies the velocity.
 */
export class WebSwing {
  anchor: Anchor | null = null;
  length = 0;
  taut = false;
  tension = 0;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning) {}

  attach(a: Anchor): void {
    this.anchor = a;
    const d = Math.hypot(this.p.cx - a.x, this.p.cy - a.y);
    this.length = clamp(d, this.t.swingMinLength, Math.max(this.t.swingMinLength, this.t.swingMaxLength));
    this.taut = false;
    this.tension = 0;
  }

  detach(): void {
    this.anchor = null;
    this.taut = false;
    this.tension = 0;
  }

  /** Current anchor distance. */
  distance(): number {
    if (!this.anchor) return 0;
    return Math.hypot(this.p.cx - this.anchor.x, this.p.cy - this.anchor.y);
  }

  /**
   * One physics tick. Returns false if the rope was obstructed and must be released.
   */
  step(input: InputState, dt: number): boolean {
    const p = this.p, t = this.t, a = this.anchor;
    if (!a) return false;
    const ax = input.axisX();

    // rope length control
    if (input.held('up')) this.length -= t.swingReelSpeed * dt;
    if (input.held('down')) this.length += t.swingReelSpeed * dt;
    this.length = clamp(this.length, t.swingMinLength, Math.max(t.swingMinLength, t.swingMaxLength));

    // gravity + external forces
    p.vel.y += (t.gravity + p.extForce.y) * dt;
    p.vel.x += p.extForce.x * dt;

    // tangential pumping, only meaningful when the rope is (nearly) taut
    const rx = p.cx - a.x, ry = p.cy - a.y;
    const dist = Math.hypot(rx, ry) || 1;
    const nx = rx / dist, ny = ry / dist;
    const speed0 = Math.hypot(p.vel.x, p.vel.y);
    const pumping = (p.vel.x * ny - p.vel.y * nx) * ax > 0; // pushing along current motion
    if (ax !== 0 && dist > this.length - 6 && !(pumping && speed0 >= t.swingMaxSpeed)) {
      const tx = ny, ty = -nx; // tangent; points +x when hanging straight down
      const k = ny > -0.2 ? 1 : 0.35;
      p.vel.x += tx * ax * t.swingAccel * k * dt;
      p.vel.y += ty * ax * t.swingAccel * k * dt;
    }
    if (p.vel.y >= 0 && this.world.touching(p.box, 'down')) p.vel.x = approach(p.vel.x, ax * t.runSpeed, t.groundDecel * dt);

    const damp = Math.max(0, 1 - t.swingDamping * dt);
    p.vel.x *= damp;
    p.vel.y *= damp;
    if (p.vel.y > t.maxFallSpeed * 1.6) p.vel.y = t.maxFallSpeed * 1.6;
    const sp = Math.hypot(p.vel.x, p.vel.y), cap = t.swingMaxSpeed * 1.6;
    if (sp > cap) { p.vel.x *= cap / sp; p.vel.y *= cap / sp; }

    // integrate with collision
    const mx = this.world.moveX(p.box, p.vel.x * dt);
    const my = this.world.moveY(p.box, p.vel.y * dt, p.dropThrough > 0);
    if (mx.hit) p.vel.x = 0;
    if (my.hit) p.vel.y = 0;

    // rope constraint, correction applied through the collision world
    const r = solveRope(p.cx, p.cy, p.vel.x, p.vel.y, a.x, a.y, this.length, dt, t.gravity);
    if (r.correction.x !== 0 || r.correction.y !== 0) {
      this.world.moveX(p.box, r.correction.x);
      this.world.moveY(p.box, r.correction.y);
    }
    p.vel.x = r.vx;
    p.vel.y = r.vy;
    this.taut = r.taut;
    this.tension = r.tension;

    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    else if (Math.abs(p.vel.x) > 30) p.facing = p.vel.x > 0 ? 1 : -1;

    // obstruction: anything between body and anchor cuts the thread (no wrapping in v1)
    const d2 = this.distance();
    const hit = raycast(this.world, { x: p.cx, y: p.cy }, { x: a.x - p.cx, y: a.y - p.cy }, d2, { includeOneWay: false });
    if (hit && hit.distance < d2 - 4 && hit.solid.id !== a.solidId) return false;
    return true;
  }
}
