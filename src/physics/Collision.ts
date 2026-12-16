/** Axis aligned box, top-left origin. */
export interface AABB { x: number; y: number; w: number; h: number }

export interface Solid extends AABB {
  id: number;
  /** One-way platform: only collides from above. */
  oneWay?: boolean;
  /** Threads cannot attach to this surface. */
  noThread?: boolean;
  /** Dynamic solid switched off (an open automatic door): ignored by every query. */
  disabled?: boolean;
  /** Dynamic solid (moving platform / door): not in the static grid, may move or switch off. */
  dynamic?: boolean;
  /** Renderer look (STAGE 01 themes); no effect on collision. */
  skin?: string;
}

export const EPS = 1e-4;

export const overlaps = (a: AABB, b: AABB): boolean =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export const containsPoint = (a: AABB, x: number, y: number): boolean =>
  x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;

export interface MoveResult {
  /** Distance actually travelled along the axis. */
  moved: number;
  /** The solid that stopped the movement, if any. */
  hit: Solid | null;
}

/**
 * Static collision world. Movement is resolved per axis with an exact sweep, so
 * an object moving any distance in one tick can never skip past a solid
 * (continuous collision detection for AABBs).
 */
export class CollisionWorld {
  private grid = new Map<number, Solid[]>();
  private static readonly CELL = 128;
  /**
   * Dynamic solids (moving platforms, automatic doors, STAGE 01 gimmicks). Kept out of the grid: they
   * may move or switch off (`disabled`) any tick. Only the gimmick system changes them, before the
   * player and enemies move.
   */
  readonly dynamic: Solid[] = [];

  /** Registers a dynamic solid (gimmick system). */
  addDynamic(s: Solid): void { s.dynamic = true; this.dynamic.push(s); }

  constructor(public readonly solids: Solid[]) {
    for (const s of solids) {
      const c = CollisionWorld.CELL;
      for (let gx = Math.floor(s.x / c); gx <= Math.floor((s.x + s.w) / c); gx++) {
        for (let gy = Math.floor(s.y / c); gy <= Math.floor((s.y + s.h) / c); gy++) {
          const k = this.key(gx, gy);
          let list = this.grid.get(k);
          if (!list) this.grid.set(k, (list = []));
          list.push(s);
        }
      }
    }
  }

  private key(gx: number, gy: number): number {
    return (gx + 4096) * 8192 + (gy + 4096);
  }

  /** All solids whose bounds intersect (or touch) the rect. */
  query(r: AABB): Solid[] {
    const c = CollisionWorld.CELL;
    const out: Solid[] = [];
    const seen = new Set<number>();
    for (let gx = Math.floor(r.x / c); gx <= Math.floor((r.x + r.w) / c); gx++) {
      for (let gy = Math.floor(r.y / c); gy <= Math.floor((r.y + r.h) / c); gy++) {
        const list = this.grid.get(this.key(gx, gy));
        if (!list) continue;
        for (const s of list) {
          if (seen.has(s.id)) continue;
          seen.add(s.id);
          if (r.x <= s.x + s.w && r.x + r.w >= s.x && r.y <= s.y + s.h && r.y + r.h >= s.y) out.push(s);
        }
      }
    }
    for (const s of this.dynamic) {
      if (s.disabled) continue;
      if (r.x <= s.x + s.w && r.x + r.w >= s.x && r.y <= s.y + s.h && r.y + r.h >= s.y) out.push(s);
    }
    return out;
  }

  /**
   * True if the box overlaps a non one-way solid by more than EPS on both axes. The sweeps
   * (moveX/moveY) treat an overlap below EPS as touching, so a box that brushes a corner by
   * 1e-5 px (float rounding of x + vx·dt) is not "inside" the terrain here either.
   */
  overlapsSolid(box: AABB): boolean {
    for (const s of this.query(box)) {
      if (s.oneWay) continue;
      if (box.x < s.x + s.w - EPS && box.x + box.w > s.x + EPS && box.y < s.y + s.h - EPS && box.y + box.h > s.y + EPS) return true;
    }
    return false;
  }

  /** Sweep `box` horizontally by dx (mutates box.x). */
  moveX(box: AABB, dx: number): MoveResult {
    if (dx === 0) return { moved: 0, hit: null };
    const sweep: AABB = dx > 0
      ? { x: box.x, y: box.y, w: box.w + dx, h: box.h }
      : { x: box.x + dx, y: box.y, w: box.w - dx, h: box.h };
    let allowed = dx;
    let hit: Solid | null = null;
    for (const s of this.query(sweep)) {
      if (s.oneWay) continue;
      if (!(box.y < s.y + s.h - EPS && box.y + box.h > s.y + EPS)) continue;
      if (dx > 0) {
        const gap = s.x - (box.x + box.w);
        if (gap >= -EPS && gap < allowed) { allowed = Math.max(0, gap); hit = s; }
      } else {
        const gap = s.x + s.w - box.x; // negative or zero when s is left of box
        if (gap <= EPS && gap > allowed) { allowed = Math.min(0, gap); hit = s; }
      }
    }
    box.x += allowed;
    return { moved: allowed, hit };
  }

  /** Sweep `box` vertically by dy (mutates box.y). One-way platforms only block downward motion from above. */
  moveY(box: AABB, dy: number, dropThrough = false): MoveResult {
    if (dy === 0) return { moved: 0, hit: null };
    const sweep: AABB = dy > 0
      ? { x: box.x, y: box.y, w: box.w, h: box.h + dy }
      : { x: box.x, y: box.y + dy, w: box.w, h: box.h - dy };
    let allowed = dy;
    let hit: Solid | null = null;
    for (const s of this.query(sweep)) {
      if (!(box.x < s.x + s.w - EPS && box.x + box.w > s.x + EPS)) continue;
      if (dy > 0) {
        if (s.oneWay && dropThrough) continue;
        const gap = s.y - (box.y + box.h);
        if (gap >= -EPS && gap < allowed) { allowed = Math.max(0, gap); hit = s; }
      } else {
        if (s.oneWay) continue;
        const gap = s.y + s.h - box.y;
        if (gap <= EPS && gap > allowed) { allowed = Math.min(0, gap); hit = s; }
      }
    }
    box.y += allowed;
    return { moved: allowed, hit };
  }

  /**
   * Checks for a surface touching the box on a side (within 1px).
   * dir: 'down' | 'up' | 'left' | 'right'.
   */
  touching(box: AABB, dir: 'down' | 'up' | 'left' | 'right', includeOneWay = true): Solid | null {
    const probe: AABB =
      dir === 'down' ? { x: box.x + 0.5, y: box.y + box.h, w: box.w - 1, h: 1 }
      : dir === 'up' ? { x: box.x + 0.5, y: box.y - 1, w: box.w - 1, h: 1 }
      : dir === 'left' ? { x: box.x - 1, y: box.y + 2, w: 1, h: box.h - 4 }
      : { x: box.x + box.w, y: box.y + 2, w: 1, h: box.h - 4 };
    for (const s of this.query(probe)) {
      if (!overlaps(probe, s)) continue;
      if (s.oneWay) {
        if (dir !== 'down' || !includeOneWay) continue;
        if (Math.abs(s.y - (box.y + box.h)) > 1) continue;
      }
      return s;
    }
    return null;
  }

  /** Solid wall within `dist` px on a side (left/right), ignoring one-way platforms. */
  wallNear(box: AABB, dir: -1 | 1, dist: number): Solid | null {
    const probe: AABB = dir < 0
      ? { x: box.x - dist, y: box.y + 4, w: dist, h: box.h - 8 }
      : { x: box.x + box.w, y: box.y + 4, w: dist, h: box.h - 8 };
    for (const s of this.query(probe)) {
      if (!s.oneWay && overlaps(probe, s)) return s;
    }
    return null;
  }

  /** Moves a box out of any solid it overlaps using the smallest push. Returns true if resolved. */
  depenetrate(box: AABB): boolean {
    for (let iter = 0; iter < 4; iter++) {
      let pushed = false;
      for (const s of this.query(box)) {
        if (s.oneWay || !overlaps(box, s)) continue;
        const pl = box.x + box.w - s.x, pr = s.x + s.w - box.x;
        const pu = box.y + box.h - s.y, pd = s.y + s.h - box.y;
        const min = Math.min(pl, pr, pu, pd);
        if (min === pu) box.y -= pu;
        else if (min === pd) box.y += pd;
        else if (min === pl) box.x -= pl;
        else box.x += pr;
        pushed = true;
      }
      if (!pushed) return true;
    }
    return !this.overlapsSolid(box);
  }

  /** First non one-way solid containing the point (edges inclusive). */
  solidAt(x: number, y: number): Solid | null {
    for (const s of this.query({ x, y, w: 0, h: 0 })) {
      if (!s.oneWay && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h) return s;
    }
    return null;
  }

  /** Vertical extent of the solid material crossing the point (stacked solids are merged). */
  spanY(x: number, y: number): { top: number; bottom: number } | null {
    const s0 = this.solidAt(x, y);
    if (!s0) return null;
    let top = s0.y, bottom = s0.y + s0.h, s: Solid | null;
    while ((s = this.solidAt(x, top - 0.5))) top = Math.min(top - 0.5, s.y);
    while ((s = this.solidAt(x, bottom + 0.5))) bottom = Math.max(bottom + 0.5, s.y + s.h);
    return { top, bottom };
  }

  /** Horizontal extent of the solid material crossing the point (adjacent solids are merged). */
  spanX(x: number, y: number): { left: number; right: number } | null {
    const s0 = this.solidAt(x, y);
    if (!s0) return null;
    let left = s0.x, right = s0.x + s0.w, s: Solid | null;
    while ((s = this.solidAt(left - 0.5, y))) left = Math.min(left - 0.5, s.x);
    while ((s = this.solidAt(right + 0.5, y))) right = Math.max(right + 0.5, s.x + s.w);
    return { left, right };
  }
}
