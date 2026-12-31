import type { CharacterRig } from './CharacterRig';
import type { Bone, BoneName } from './Bone';
import physicsJson from '../../assets/characters/protagonist/physics.json';

const D = Math.PI / 180;

export interface SpringJointParams {
  bone: string; stiffness: number; damping: number; maxAngle: number; minAngle?: number;
  /** Seconds the pull of the movement takes to arrive here (hair: longer toward the tips). */
  delay?: number;
  /** Degrees of slow sway while nothing moves. */
  sway?: number;
  /** Most it turns toward the world floor when the body hangs (degrees; without it, all the way). */
  maxHang?: number;
}
export interface ChainParams { gravity: number; inertia: number; drag: number; turnImpulse?: number; hangSpeed: number; /** Slow sway: swings per second. */ swayRate?: number; joints: SpringJointParams[] }
export interface BustParams {
  enabled: boolean; stiffness: number; damping: number; strengthX: number; strengthY: number; rotationStrength: number;
  maxX: number; maxY: number; maxRotation: number; landingRebound: number; breathing: number; breathRate: number;
}
export interface PhysicsParams { fixedStep: number; maxSteps: number; teleportDistance: number; ponytail: ChainParams; bust: BustParams; jacket: ChainParams; /** Loose locks beside the face, each on its own. */ locks?: ChainParams }

/** Default parameters from physics.json (deep-copied so live tuning never mutates the import). */
export function defaultPhysics(): PhysicsParams {
  const { _doc, ...p } = physicsJson as unknown as PhysicsParams & { _doc: string };
  void _doc;
  return JSON.parse(JSON.stringify(p));
}

/** What the springs need from the body each render frame (world space). */
export interface BodyMotion {
  feetX: number;
  feetY: number;
  facing: number;
  /** body hangs from a wall / ceiling: ponytail and coat fall toward the world floor */
  hang: boolean;
  grounded: boolean;
}

const NONE: ChainParams = { gravity: 0, inertia: 0, drag: 0, hangSpeed: 10, joints: [] };
const finite = (v: number) => (Number.isFinite(v) ? v : 0);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
function wrap(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a <= -Math.PI) a += Math.PI * 2;
  return a;
}

/** Tracks a rig-space point in world space and gives its velocity / acceleration (rig axes). */
export class PointTracker {
  x = 0; y = 0; vx = 0; vy = 0; ax = 0; ay = 0;
  private init = false;
  reset(x: number, y: number): void { this.x = x; this.y = y; this.vx = this.vy = this.ax = this.ay = 0; this.init = true; }
  /** returns true when the point jumped (teleport / respawn) */
  sample(x: number, y: number, dt: number, span: number, teleport: number): boolean {
    if (!this.init || Math.hypot(x - this.x, y - this.y) > teleport) { this.reset(x, y); return true; }
    const vx = (x - this.x) / dt, vy = (y - this.y) / dt;
    // the velocity change is applied over the fixed steps of this frame, so the
    // total impulse (a·span = Δv) does not depend on the frame rate
    this.ax = (vx - this.vx) / span;
    this.ay = (vy - this.vy) / span;
    this.vx = vx; this.vy = vy; this.x = x; this.y = y;
    return false;
  }
}

/**
 * Chain of 1-DOF angular springs (ponytail: 3 joints; jacket tails: independent
 * single joints). Each joint is an offset θ from the animated pose:
 *   ω' = -k θ - d ω + torque(inertia, drag, gravity error) / length
 * Simulated in rig space (x mirrored by facing), so mirroring is exact.
 */
export class SpringChain {
  theta: number[];
  omega: number[];
  hang = 0;
  private time = 0;
  /** The pull as it has arrived at each joint. */
  private pull: { x: number; y: number }[] = [];
  constructor(public params: ChainParams, private serial: boolean) {
    this.theta = params.joints.map(() => 0);
    this.omega = params.joints.map(() => 0);
  }

  reset(): void { this.theta.fill(0); this.omega.fill(0); this.pull = []; }

  /** Other parameters; a joint both have goes on where it is. */
  use(p: ChainParams): void {
    const at = (v: number[], bone: string) => v[this.params.joints.findIndex((j) => j.bone === bone)] ?? 0;
    [this.theta, this.omega] = [p.joints.map((j) => at(this.theta, j.bone)), p.joints.map((j) => at(this.omega, j.bone))];
    this.pull = [];
    this.params = p;
  }

  /** world-ish force on the chain (rig axes): -a·inertia - v·drag + gravity error */
  step(rig: CharacterRig, h: number, anchor: PointTracker, facing: number, hangTarget: boolean, turned: boolean): void {
    const p = this.params;
    this.hang += ((hangTarget ? 1 : 0) - this.hang) * Math.min(1, h * p.hangSpeed);
    this.time += h;
    const Fx = -anchor.ax * facing * p.inertia - anchor.vx * facing * p.drag;
    const Fy = -anchor.ay * p.inertia - anchor.vy * p.drag;
    // gravity the authored pose does not already contain: world down minus the body's own down
    const br = rig.bodyRotation;
    const gx = p.gravity * (0 - -Math.sin(br)), gy = p.gravity * (1 - Math.cos(br));
    let parentDir = 0;
    for (let i = 0; i < p.joints.length; i++) {
      const j = p.joints[i];
      const bone = rig.bone(j.bone as BoneName);
      const base = this.serial && i > 0 ? parentDir + bone.restAngle + bone.angle : bone.parent!.worldRotation + bone.restAngle + bone.angle;
      // hanging from a wall / ceiling: the whole chain wants to point at the world floor
      const down = Math.PI / 2;
      let target = (!this.serial || i === 0) ? wrap(down - base) * this.hang : 0;
      if (j.maxHang !== undefined) target = clamp(target, -j.maxHang * D, j.maxHang * D);
      if (j.sway) target += j.sway * D * Math.sin(this.time * Math.PI * 2 * (p.swayRate ?? 0.25) - i * 0.9);
      const f = this.pull[i] ??= { x: 0, y: 0 }, k = j.delay ? Math.min(1, h / j.delay) : 1;
      f.x += (Fx - f.x) * k; f.y += (Fy - f.y) * k;
      const fx = f.x, fy = f.y;
      const dir = base + this.theta[i];
      const ux = Math.cos(dir), uy = Math.sin(dir);
      const len = Math.max(2, bone.length);
      const torque = (ux * (fy + gy) - uy * (fx + gx)) / len;
      let w = this.omega[i];
      if (turned && p.turnImpulse) w += p.turnImpulse * (i + 1) * 0.5;
      w += (-j.stiffness * (this.theta[i] - target) - j.damping * w + torque) * h;
      let th = this.theta[i] + w * h;
      const lo = (j.minAngle ?? -j.maxAngle) * D, hi = j.maxAngle * D;
      const tlo = target + lo, thi = target + hi;
      if (th < tlo) { th = tlo; if (w < 0) w = 0; }
      if (th > thi) { th = thi; if (w > 0) w = 0; }
      this.theta[i] = finite(th);
      this.omega[i] = finite(w);
      parentDir = base + this.theta[i];
    }
  }

  apply(rig: CharacterRig): void {
    this.params.joints.forEach((j, i) => { rig.bone(j.bone as BoneName).angle += this.theta[i]; });
  }
}

/** Bust: 2D damped spring offset (+ tiny rotation) driven by body acceleration. */
export class BustSpring {
  ox = 0; oy = 0; vx = 0; vy = 0; rot = 0;
  private time = 0;
  constructor(public params: BustParams) {}
  reset(): void { this.ox = this.oy = this.vx = this.vy = this.rot = 0; }
  impulse(vy: number): void { this.vy += vy * this.params.landingRebound; }

  step(h: number, anchor: PointTracker, facing: number): void {
    const p = this.params;
    this.time += h;
    if (!p.enabled) { this.reset(); return; }
    const k = 0.004; // px offset per (px/s^2) of body acceleration, before strength
    const ax = -p.stiffness * this.ox - p.damping * this.vx - anchor.ax * facing * k * p.strengthX * p.stiffness * 0.01;
    const ay = -p.stiffness * this.oy - p.damping * this.vy - anchor.ay * k * p.strengthY * p.stiffness * 0.01;
    this.vx = finite(this.vx + ax * h);
    this.vy = finite(this.vy + ay * h);
    this.ox = clamp(finite(this.ox + this.vx * h), -p.maxX, p.maxX);
    this.oy = clamp(finite(this.oy + this.vy * h), -p.maxY, p.maxY);
    if (Math.abs(this.ox) >= p.maxX) this.vx *= 0.5;
    if (Math.abs(this.oy) >= p.maxY) this.vy *= 0.5;
    this.rot = clamp(-(this.ox / Math.max(1e-3, p.maxX)) * p.maxRotation * p.rotationStrength, -p.maxRotation, p.maxRotation) * D;
  }

  /** breathing offset (px, up) */
  breath(): number {
    const p = this.params;
    return p.enabled ? Math.sin(this.time * Math.PI * 2 * p.breathRate) * p.breathing : 0;
  }

  apply(rig: CharacterRig): void {
    const b: Bone = rig.bone('Bust');
    // rig-space offset -> parent (Spine) frame
    const pr = b.parent!.worldRotation;
    const x = this.ox, y = this.oy - this.breath();
    b.offsetX = finite(Math.cos(-pr) * x - Math.sin(-pr) * y);
    b.offsetY = finite(Math.sin(-pr) * x + Math.cos(-pr) * y);
    b.angle += this.rot;
  }
}

/**
 * Secondary physics for the heroine: ponytail chain, bust, jacket tails.
 * Fixed timestep accumulator; resets on teleport; NaN-safe; visual only.
 */
export class CharacterPhysics {
  params: PhysicsParams;
  readonly ponytail: SpringChain;
  readonly jacket: SpringChain;
  readonly bust: BustSpring;
  readonly locks: SpringChain;
  private head = new PointTracker();
  private hip = new PointTracker();
  private chest = new PointTracker();
  private acc = 0;
  /** real time since the anchors were last sampled (frames shorter than a step are skipped) */
  private sinceSample = 0;
  private lastFacing = 0;
  private wasGrounded = true;
  private lastVy = 0;

  constructor(params: PhysicsParams = defaultPhysics()) {
    this.params = params;
    this.ponytail = new SpringChain(params.ponytail, true);
    this.jacket = new SpringChain(params.jacket, false);
    this.bust = new BustSpring(params.bust);
    this.locks = new SpringChain(params.locks ?? NONE, false);
  }

  /** Replace parameters (debug panel / import). */
  setParams(p: PhysicsParams): void {
    this.params = p;
    this.ponytail.use(p.ponytail);
    this.jacket.use(p.jacket);
    this.locks.use(p.locks ?? NONE);
    this.bust.params = p.bust;
  }

  reset(): void {
    this.ponytail.reset(); this.jacket.reset(); this.bust.reset(); this.locks.reset();
    this.acc = 0;
    this.sinceSample = 0;
  }

  /**
   * Advance the springs by `dt` and add their offsets to the rig (the rig must hold the
   * animated pose; it is updated afterwards).
   */
  update(rig: CharacterRig, dt: number, m: BodyMotion): void {
    const P = this.params;
    const h = P.fixedStep;
    const turned = this.lastFacing !== 0 && m.facing !== this.lastFacing;
    this.lastFacing = m.facing;
    const world = (b: BoneName) => {
      const bone = rig.bone(b);
      return { x: m.feetX + bone.worldX * m.facing, y: m.feetY + bone.worldY };
    };
    if (dt > 0) {
      this.acc = Math.min(this.acc + dt, h * P.maxSteps);
      this.sinceSample += dt;
      const hp = world('PonytailRoot'), jp = world('JacketTailNear'), cp = world('Bust');
      const steps = Math.floor(this.acc / h);
      if (steps > 0) {
        // sample the anchors once per render frame, spread over the fixed steps
        const span = steps * h;
        const real = Math.max(h, Math.min(this.sinceSample, h * P.maxSteps));
        this.sinceSample = 0;
        const tp = this.head.sample(hp.x, hp.y, real, span, P.teleportDistance);
        const tj = this.hip.sample(jp.x, jp.y, real, span, P.teleportDistance);
        const tc = this.chest.sample(cp.x, cp.y, real, span, P.teleportDistance);
        if (tp || tj || tc) this.reset();
        // landing: bust rebound proportional to the fall speed
        if (m.grounded && !this.wasGrounded && this.lastVy > 120) this.bust.impulse(Math.min(40, this.lastVy * 0.06));
        this.wasGrounded = m.grounded;
        this.lastVy = this.chest.vy;
        for (let i = 0; i < steps; i++) {
          this.ponytail.step(rig, h, this.head, m.facing, m.hang, turned && i === 0);
          this.jacket.step(rig, h, this.hip, m.facing, m.hang, false);
          this.locks.step(rig, h, this.head, m.facing, m.hang, turned && i === 0);
          this.bust.step(h, this.chest, m.facing);
        }
        this.acc -= span;
      }
    }
    this.ponytail.apply(rig);
    this.jacket.apply(rig);
    this.locks.apply(rig);
    this.bust.apply(rig);
    rig.update();
  }
}
