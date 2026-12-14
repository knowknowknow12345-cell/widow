import type { AABB, CollisionWorld, Solid } from './Collision';

export interface RayHit {
  point: { x: number; y: number };
  normal: { x: number; y: number };
  distance: number;
  solid: Solid;
}

/** Slab test: distance along the (normalized) ray to the box, or null. */
export function rayAABB(ox: number, oy: number, dx: number, dy: number, maxDist: number, b: AABB):
  { t: number; nx: number; ny: number } | null {
  let tmin = 0, tmax = maxDist;
  let nx = 0, ny = 0;
  if (Math.abs(dx) < 1e-12) {
    if (ox < b.x || ox > b.x + b.w) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (b.x - ox) * inv, t2 = (b.x + b.w - ox) * inv;
    let n = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; n = 1; }
    if (t1 > tmin) { tmin = t1; nx = n; ny = 0; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  if (Math.abs(dy) < 1e-12) {
    if (oy < b.y || oy > b.y + b.h) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (b.y - oy) * inv, t2 = (b.y + b.h - oy) * inv;
    let n = -1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; n = 1; }
    if (t1 > tmin) { tmin = t1; nx = 0; ny = n; }
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }
  // Ray starting inside the box: treat as no hit (lets threads leave surfaces).
  if (tmin === 0 && nx === 0 && ny === 0) return null;
  return { t: tmin, nx, ny };
}

export interface RayOptions {
  /** Include one-way platforms (threads may attach to them; line of sight ignores them). */
  includeOneWay?: boolean;
}

/** Nearest hit along a ray against the world. */
export function raycast(world: CollisionWorld, origin: { x: number; y: number }, dir: { x: number; y: number },
  maxDist: number, opts: RayOptions = {}): RayHit | null {
  const len = Math.hypot(dir.x, dir.y);
  if (len < 1e-9) return null;
  const dx = dir.x / len, dy = dir.y / len;
  const ex = origin.x + dx * maxDist, ey = origin.y + dy * maxDist;
  const bounds = {
    x: Math.min(origin.x, ex), y: Math.min(origin.y, ey),
    w: Math.abs(ex - origin.x), h: Math.abs(ey - origin.y),
  };
  let best: RayHit | null = null;
  for (const s of world.query(bounds)) {
    if (s.oneWay && !opts.includeOneWay) continue;
    const r = rayAABB(origin.x, origin.y, dx, dy, best ? best.distance : maxDist, s);
    if (!r) continue;
    if (s.oneWay && r.ny !== -1 && r.ny !== 1) continue; // one-way: only top/bottom faces
    if (!best || r.t < best.distance) {
      best = {
        point: { x: origin.x + dx * r.t, y: origin.y + dy * r.t },
        normal: { x: r.nx, y: r.ny },
        distance: r.t,
        solid: s,
      };
    }
  }
  return best;
}

/** True when the segment a->b is free of (non one-way) solids. */
export function lineOfSight(world: CollisionWorld, a: { x: number; y: number }, b: { x: number; y: number }, margin = 1): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 1e-6) return true;
  const hit = raycast(world, a, { x: b.x - a.x, y: b.y - a.y }, d);
  return !hit || hit.distance >= d - margin;
}
