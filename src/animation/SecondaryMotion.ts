/**
 * Verlet chain for hair / cloth. Simulated in WORLD space so it lags behind
 * the body naturally (inertia), with damping, gravity, a spring back toward a
 * rest direction and per-segment bend limits.
 */
export interface ChainPoint { x: number; y: number; px: number; py: number }

export interface ChainParams {
  gravity: number;
  damping: number; // 0..1 velocity retention per step
  stiffness: number; // 0..1 pull toward rest direction per step
  maxBend: number; // radians allowed away from rest/previous direction
}

export class SecondaryChain {
  points: ChainPoint[] = [];
  private initialized = false;

  constructor(public lengths: number[], public params: ChainParams) {
    for (let i = 0; i <= lengths.length; i++) this.points.push({ x: 0, y: 0, px: 0, py: 0 });
  }

  reset(x: number, y: number, angle: number): void {
    let cx = x, cy = y;
    this.points[0] = { x, y, px: x, py: y };
    for (let i = 0; i < this.lengths.length; i++) {
      cx += Math.cos(angle) * this.lengths[i];
      cy += Math.sin(angle) * this.lengths[i];
      this.points[i + 1] = { x: cx, y: cy, px: cx, py: cy };
    }
    this.initialized = true;
  }

  /**
   * @param rootX,rootY attachment point (world)
   * @param restAngle world angle the chain wants to hang at
   */
  update(rootX: number, rootY: number, restAngle: number, dt: number): void {
    if (!this.initialized || !Number.isFinite(this.points[1].x)) this.reset(rootX, rootY, restAngle);
    const { gravity, damping, stiffness, maxBend } = this.params;
    const root = this.points[0];
    // teleport guard: if the root jumped far, reset
    if (Math.hypot(root.x - rootX, root.y - rootY) > 80) this.reset(rootX, rootY, restAngle);
    root.px = root.x; root.py = root.y;
    root.x = rootX; root.y = rootY;
    for (let i = 1; i < this.points.length; i++) {
      const p = this.points[i];
      const vx = (p.x - p.px) * damping, vy = (p.y - p.py) * damping;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + gravity * dt * dt;
    }
    let prevAngle = restAngle;
    for (let i = 1; i < this.points.length; i++) {
      const a = this.points[i - 1], p = this.points[i];
      const len = this.lengths[i - 1];
      // spring toward rest direction
      const rx = a.x + Math.cos(prevAngle) * len, ry = a.y + Math.sin(prevAngle) * len;
      p.x += (rx - p.x) * stiffness;
      p.y += (ry - p.y) * stiffness;
      // bend limit relative to previous segment
      let ang = Math.atan2(p.y - a.y, p.x - a.x);
      let diff = ang - prevAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (diff > maxBend) ang = prevAngle + maxBend;
      if (diff < -maxBend) ang = prevAngle - maxBend;
      // distance constraint
      p.x = a.x + Math.cos(ang) * len;
      p.y = a.y + Math.sin(ang) * len;
      prevAngle = ang;
    }
  }

  segmentAngle(i: number): number {
    const a = this.points[i], b = this.points[i + 1];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }
}
