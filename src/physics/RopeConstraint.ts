/**
 * Inextensible rope (distance <= length) constraint for the web swing.
 * The rope only pulls: if the body is inside the circle the rope is slack and
 * nothing happens. When taut, only the outward radial velocity is removed; the
 * tangential component (momentum) is preserved.
 */
export interface RopeResult {
  /** Position correction to apply (move the body by this, with collision). */
  correction: { x: number; y: number };
  /** New velocity after removing outward radial component. */
  vx: number;
  vy: number;
  taut: boolean;
  /** Approximate tension (accel units, px/s^2) for debug/visuals. */
  tension: number;
}

export function solveRope(
  px: number, py: number, vx: number, vy: number,
  ax: number, ay: number, length: number, dt: number, gravity: number,
): RopeResult {
  const dx = px - ax, dy = py - ay;
  const dist = Math.hypot(dx, dy);
  if (dist <= length || dist < 1e-6) {
    return { correction: { x: 0, y: 0 }, vx, vy, taut: dist >= length - 0.5, tension: 0 };
  }
  const nx = dx / dist, ny = dy / dist; // outward normal
  const radial = vx * nx + vy * ny;
  let nvx = vx, nvy = vy;
  let removed = 0;
  if (radial > 0) {
    nvx -= radial * nx;
    nvy -= radial * ny;
    removed = radial;
  }
  const over = dist - length;
  const tangentialSq = nvx * nvx + nvy * nvy;
  // centripetal requirement + gravity component along rope + removed impulse
  const tension = Math.max(0, tangentialSq / length + gravity * ny + removed / dt);
  return { correction: { x: -nx * over, y: -ny * over }, vx: nvx, vy: nvy, taut: true, tension };
}
