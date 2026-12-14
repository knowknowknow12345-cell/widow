/** Minimal 2D vector. Methods return new vectors unless suffixed with `InPlace`. */
export class Vec2 {
  constructor(public x = 0, public y = 0) {}

  static from(p: { x: number; y: number }): Vec2 {
    return new Vec2(p.x, p.y);
  }
  static fromAngle(rad: number, len = 1): Vec2 {
    return new Vec2(Math.cos(rad) * len, Math.sin(rad) * len);
  }

  clone(): Vec2 { return new Vec2(this.x, this.y); }
  set(x: number, y: number): this { this.x = x; this.y = y; return this; }
  copy(o: { x: number; y: number }): this { this.x = o.x; this.y = o.y; return this; }

  add(o: { x: number; y: number }): Vec2 { return new Vec2(this.x + o.x, this.y + o.y); }
  sub(o: { x: number; y: number }): Vec2 { return new Vec2(this.x - o.x, this.y - o.y); }
  scale(s: number): Vec2 { return new Vec2(this.x * s, this.y * s); }
  addInPlace(o: { x: number; y: number }, s = 1): this { this.x += o.x * s; this.y += o.y * s; return this; }

  dot(o: { x: number; y: number }): number { return this.x * o.x + this.y * o.y; }
  cross(o: { x: number; y: number }): number { return this.x * o.y - this.y * o.x; }
  lengthSq(): number { return this.x * this.x + this.y * this.y; }
  length(): number { return Math.hypot(this.x, this.y); }
  normalized(): Vec2 {
    const l = this.length();
    return l > 1e-9 ? new Vec2(this.x / l, this.y / l) : new Vec2(0, 0);
  }
  /** Perpendicular (rotated +90deg in screen coords: x,y -> -y,x). */
  perp(): Vec2 { return new Vec2(-this.y, this.x); }
  angle(): number { return Math.atan2(this.y, this.x); }
  distanceTo(o: { x: number; y: number }): number { return Math.hypot(this.x - o.x, this.y - o.y); }
  lerp(o: { x: number; y: number }, t: number): Vec2 {
    return new Vec2(this.x + (o.x - this.x) * t, this.y + (o.y - this.y) * t);
  }
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
/** Move `cur` toward `target` by at most `maxDelta`. */
export const approach = (cur: number, target: number, maxDelta: number): number =>
  cur < target ? Math.min(cur + maxDelta, target) : Math.max(cur - maxDelta, target);
/** Frame-rate independent exponential smoothing factor. */
export const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
/** Wrap an angle to (-PI, PI]. */
export const wrapAngle = (a: number): number => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
};
