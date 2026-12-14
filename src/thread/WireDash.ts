import type { Player } from '../player/Player';
import type { CollisionWorld } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import type { Anchor } from './ThreadTypes';

export type WireResult = 'moving' | 'arrived' | 'blocked' | 'timeout';

/**
 * Wire dash: reel the body toward a far anchor at high speed. Movement goes
 * through the swept collision world every tick, so it can never pass through
 * terrain, and it is a real velocity (no teleport).
 */
export class WireDash {
  anchor: Anchor | null = null;
  frames = 0;
  maxFrames = 0;
  dirX = 0;
  dirY = 0;
  static readonly ARRIVE = 14;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning) {}

  start(a: Anchor): void {
    this.anchor = a;
    this.frames = 0;
    const d = Math.hypot(a.x - this.p.cx, a.y - this.p.cy);
    this.maxFrames = Math.ceil((d / Math.max(1, this.t.wireSpeed)) * 60 * 1.6) + 12;
    this.updateDir();
  }

  stop(): void { this.anchor = null; }

  private updateDir(): number {
    const a = this.anchor!;
    const dx = a.x - this.p.cx, dy = a.y - this.p.cy;
    const d = Math.hypot(dx, dy);
    if (d > 1e-6) { this.dirX = dx / d; this.dirY = dy / d; }
    return d;
  }

  step(dt: number): WireResult {
    const p = this.p;
    if (!this.anchor) return 'arrived';
    this.frames++;
    const dist = this.updateDir();
    if (dist <= WireDash.ARRIVE) return 'arrived';
    // ramp up quickly so the start feels like a yank, not a teleport
    const ramp = Math.min(1, 0.45 + this.frames * 0.18);
    const speed = this.t.wireSpeed * ramp;
    p.vel.x = this.dirX * speed + p.extForce.x * dt;
    p.vel.y = this.dirY * speed + p.extForce.y * dt;
    const step = Math.min(speed * dt, dist - WireDash.ARRIVE * 0.5);
    const wantX = this.dirX * step, wantY = this.dirY * step;
    const mx = this.world.moveX(p.box, wantX);
    const my = this.world.moveY(p.box, wantY);
    const wanted = Math.hypot(wantX, wantY);
    const got = Math.hypot(mx.moved, my.moved);
    if (mx.hit || my.hit) {
      const remaining = Math.hypot(this.anchor.x - p.cx, this.anchor.y - p.cy);
      if (remaining < 40) return 'arrived';
      if (got < wanted * 0.35) return 'blocked';
    }
    if (this.frames > this.maxFrames) return 'timeout';
    return 'moving';
  }
}
