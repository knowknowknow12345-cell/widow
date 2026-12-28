import type { InputState } from '../core/Actions';
import type { AABB, CollisionWorld, Solid } from '../physics/Collision';
import { frames, type Tuning } from '../config/Tuning';
import { FIXED_DT } from '../core/GameTime';
import type { Effects } from '../core/Effects';
import type { CornerKind, Player } from './Player';
import { GRIP, isCeilingMove, isWallMove } from './PlayerState';
import type { MovementController } from './MovementController';

/** Recommended high-level surface states (spec "표면 이동 시스템"), derived from `player.move`. */
export type SurfaceState =
  | 'Grounded' | 'Airborne' | 'WallCling' | 'WallClimb' | 'CeilingCling' | 'CeilingMove' | 'CeilingDash'
  | 'CornerTransition' | 'WallJump' | 'WireTravel';

/** Closest the grip may come to the bottom of a wall while climbing down (stays in contact). */
const BOTTOM_MARGIN = 2;
/** How far into the body the grip sits below a ceiling corner after wrapping onto its outer wall. */
const WRAP_GRIP_DEPTH = 24;

/** Surfaces threads cannot attach to cannot be clung to either (the cling uses threads). */
export const clingable = (s: Solid | null): s is Solid => !!s && !s.noThread;

/**
 * Wall / ceiling movement (spec "벽·천장 이동 시스템"). The heroine sticks to
 * surfaces with threads: no gravity, no sliding, no time or MP limit.
 *
 *   wall:    ↑ climb, ↓ climb down, no arrow or a side arrow = hold still (a side arrow never lets go,
 *            request "벽에 붙은 상태에서 옆 방향키를 눌러도 벽에서 떨어지지 않게"),
 *            attacks only while holding still: none start while climbing, and a running one holds her in place,
 *            Z = wall jump (the existing kick, faster than climbing), C = dash away
 *   ceiling: ←/→ move, no arrow = hold still, ↓ or Z = drop, C = dash along it, feet on the ceiling
 *
 * Connected surfaces are followed around corners. Each corner is a short
 * transition (`cornerTime`) in which the collider follows two axis-aligned
 * legs with swept moves, so it can never end up inside terrain:
 *   ceiling end (outer)  -> outer wall of the same block   (ceilingToWall)
 *   wall bottom (outer)  -> underside of the same block     (wallToCeiling)
 *   wall top (outer)     -> standing on the roof            (wallToRoof)
 *   wall meets ceiling   -> the other surface (inner corner, no movement)
 * When no valid surface is found the body stays put (ceiling end) or falls.
 *
 * Velocity is SET each tick from the arrows (instant start / stop). The
 * surface normal and tangent of the current contact are kept on the player.
 */
export class SurfaceClimbController {
  /** Corner transitions started (tests / debug). */
  corners = 0;
  lastCorner: CornerKind | null = null;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning, private mv: MovementController, private fx?: Effects) {}

  private get dt(): number { return FIXED_DT; }
  /** Slower under water. */
  private get mul(): number { return this.p.swimming ? this.t.waterSurfaceMul : 1; }

  /** High-level state for debugging and the spec's state list. */
  state(threadPhase: string): SurfaceState {
    const p = this.p;
    if (threadPhase === 'travel' || threadPhase === 'chase' || p.move === 'wire' || p.move === 'wireFire') return 'WireTravel';
    switch (p.move) {
      case 'wallCling': return 'WallCling';
      case 'wallClimb': return 'WallClimb';
      case 'ceilingCling': return 'CeilingCling';
      case 'ceilingMove': return 'CeilingMove';
      case 'ceilingDash': return 'CeilingDash';
      case 'corner': return 'CornerTransition';
      default:
        if (p.grounded) return 'Grounded';
        return p.wallKickFrames < 10 && p.move === 'jump' ? 'WallJump' : 'Airborne';
    }
  }

  // ------------------------------------------------------------------ probes

  private wallSolid(box: AABB, dir: -1 | 1): Solid | null {
    return this.world.touching(box, dir > 0 ? 'right' : 'left');
  }

  /** x just inside the wall face next to the box. */
  private faceSampleX(box: AABB, dir: -1 | 1): number {
    return dir > 0 ? box.x + box.w + 0.5 : box.x - 0.5;
  }

  canClingWall(dir: -1 | 1): boolean {
    return clingable(this.wallSolid(this.p.box, dir));
  }

  canClingCeiling(): boolean {
    if (!this.mv.flags.ceilingCling) return false;
    return clingable(this.world.touching(this.p.box, 'up'));
  }

  private free(b: AABB): boolean { return !this.world.overlapsSolid(b); }

  private setSurface(nx: number, ny: number, tx: number, ty: number): void {
    this.p.surfaceNormal.set(nx, ny);
    this.p.surfaceTangent.set(tx, ty);
  }

  // ------------------------------------------------------------------ entry

  /** Stick to the wall on side `dir` (air contact toward it, or a wire arrival). */
  enterWall(dir: -1 | 1): void {
    const p = this.p, t = this.t;
    p.clingDir = dir;
    this.world.moveX(p.box, dir * 1.5); // close the sub-pixel gap (touching() allows up to 1px)
    p.facing = dir > 0 ? -1 : 1; // back to the wall: forward is the open side
    p.vel.set(0, 0);
    p.dashJump = false;
    p.jumpCutArmed = false;
    p.wallJumpArmed = true;
    p.forceVelX = null;
    p.releaseJumped = false;
    if (t.airDashResetOnWall) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
    this.setSurface(-dir, 0, 0, -1);
    p.setMove('wallCling');
    this.fx?.burst(p.cx + dir * 7, p.box.y + GRIP, 3, '#ffb3dc', 40, 0.15, 0, 1);
  }

  /** Hang from the ceiling above (jump contact with ↑, or a wire arrival). */
  enterCeiling(): void {
    const p = this.p, t = this.t;
    this.world.moveY(p.box, -1.5); // flush against the ceiling
    p.vel.set(0, 0);
    p.dashJump = false;
    p.jumpCutArmed = false;
    p.forceVelX = null;
    p.releaseJumped = false;
    if (t.airDashResetOnWall) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
    this.setSurface(0, 1, p.facing, 0);
    p.setMove('ceilingCling');
    this.fx?.burst(p.cx, p.box.y, 3, '#ffb3dc', 40, 0.15, 0, 1);
  }

  /** Detach without changing the move state (wire fire etc). */
  leave(): void {
    this.p.corner = null;
    this.setSurface(0, 0, 0, 0);
  }

  private fall(): void {
    const p = this.p;
    this.setSurface(0, 0, 0, 0);
    p.corner = null;
    p.setMove(p.grounded ? 'idle' : 'fall');
  }

  // ------------------------------------------------------------------ wall

  stepWall(input: InputState): void {
    const p = this.p, t = this.t, w = this.world, mv = this.mv;
    const dir = p.clingDir;
    const solid = this.wallSolid(p.box, dir);
    if (!clingable(solid)) { this.fall(); mv.stepNormal(input); return; }
    const ay = p.attackHold ? 0 : input.axisY(); // no climbing during an attack; ←/→ do nothing here: the away arrow no longer lets go
    p.facing = dir > 0 ? -1 : 1;
    p.wallNear = dir;

    if (mv.tryWallJump(input)) { this.setSurface(0, 0, 0, 0); mv.integrate(); return; }
    // C does nothing while clinging to a wall (요청 "벽에 붙어있을 때 대쉬 눌러도 대쉬 안나가게"):
    // the press is dropped, so it does not fire later as an air dash right after a wall kick
    p.dashBuffer = 0;
    p.vel.set(0, 0);
    w.moveX(p.box, dir * 1.5); // stay flush with the wall
    const sx = this.faceSampleX(p.box, dir);
    const gripY = p.box.y + GRIP;
    const span = w.spanY(sx, Math.min(solid.y + solid.h - 0.5, Math.max(solid.y + 0.5, gripY)));
    let movedY = 0;
    if (span && ay < 0) {
      if (gripY <= span.top + 1e-3) {
        if (this.tryWallToRoof(dir, span.top)) return;
      } else {
        const step = Math.max(-t.wallClimbUpSpeed * this.mul * this.dt, span.top - gripY);
        const r = w.moveY(p.box, step);
        movedY = r.moved;
        if (r.hit && this.tryInnerWallToCeiling(dir)) return;
      }
    } else if (span && ay > 0) {
      const limit = span.bottom - BOTTOM_MARGIN;
      if (gripY >= limit - 1e-3) {
        if (this.tryWallToCeiling(dir, span.bottom)) return;
        this.fall(); // nothing to wrap onto: let go at the bottom edge
        mv.refreshContacts();
        return;
      }
      const r = w.moveY(p.box, Math.min(t.wallClimbDownSpeed * this.mul * this.dt, limit - gripY));
      movedY = r.moved;
      if (w.touching(p.box, 'down')) w.moveY(p.box, 1.5); // feet reached the floor: settle on it
    }
    p.vel.y = movedY / this.dt;
    mv.refreshContacts();
    if (p.grounded) { this.fall(); return; } // climbed down onto the floor
    if (!clingable(this.wallSolid(p.box, dir))) { this.fall(); return; }
    this.setSurface(-dir, 0, 0, -1);
    p.setMove(movedY !== 0 ? 'wallClimb' : 'wallCling');
    if (movedY !== 0 && p.moveFrames % 8 === 0) this.fx?.burst(p.cx + dir * 7, p.box.y + GRIP, 1, '#ffb3dc', 20, 0.15, 0, 1);
  }

  /** Top edge reached: climb over onto the roof and stand. */
  private tryWallToRoof(dir: -1 | 1, top: number): boolean {
    const p = this.p, b = p.box, w = this.world;
    const faceX = dir > 0 ? b.x + b.w : b.x;
    const target = { x: dir > 0 ? faceX + 1 : faceX - 1 - b.w, y: top - b.h, w: b.w, h: b.h };
    const mid = { x: b.x, y: target.y, w: b.w, h: b.h };
    if (!this.free(mid) || !this.free(target) || !w.touching(target, 'down')) return false;
    this.startCorner('wallToRoof', target, ['y', 'x'], 'ground', dir, dir > 0 ? 1 : -1);
    return true;
  }

  /** Bottom edge reached: wrap around onto the underside of the same block. */
  private tryWallToCeiling(dir: -1 | 1, bottom: number): boolean {
    const p = this.p, b = p.box, w = this.world;
    const faceX = dir > 0 ? b.x + b.w : b.x;
    const target = { x: dir > 0 ? faceX + 1 : faceX - 1 - b.w, y: bottom, w: b.w, h: b.h };
    const mid = { x: b.x, y: bottom, w: b.w, h: b.h };
    if (!this.free(mid) || !this.free(target)) return false;
    if (!this.mv.flags.ceilingCling) return false;
    if (!clingable(w.solidAt(target.x + target.w / 2, bottom - 0.5))) return false;
    this.startCorner('wallToCeiling', target, ['y', 'x'], 'ceiling', dir, dir);
    return true;
  }

  /** Climbing up into a ceiling: inner corner, switch to hanging from it. */
  private tryInnerWallToCeiling(dir: -1 | 1): boolean {
    const p = this.p;
    if (!this.canClingCeiling()) return false;
    if (!this.world.solidAt(p.cx, p.box.y - 0.5)) return false;
    this.startCorner('innerWallToCeiling', { x: p.box.x, y: p.box.y, w: p.box.w, h: p.box.h }, [], 'ceiling', dir, dir > 0 ? -1 : 1);
    return true;
  }

  // ------------------------------------------------------------------ ceiling

  stepCeiling(input: InputState): void {
    const p = this.p, t = this.t, w = this.world, mv = this.mv;
    const ax = input.axisX();
    if (p.jumpBuffer > 0 || input.pressed('down')) { this.drop(); return; }
    if (mv.startDash(input)) { // the air dash (its speed, length and count), run with the feet on the ceiling
      this.setSurface(0, 1, p.dashDir, 0);
      p.setMove('ceilingDash');
      return;
    }
    const solid = w.touching(p.box, 'up');
    if (!clingable(solid)) { this.fall(); mv.stepNormal(input); return; }
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    w.moveY(p.box, -1.5); // stay flush with the ceiling

    const y = p.box.y - 0.5;
    const span = w.spanX(Math.min(solid.x + solid.w - 0.5, Math.max(solid.x + 0.5, p.cx)), y);
    const want = ax * t.ceilingMoveSpeed * this.dt;
    let step = want;
    if (span) step = ax > 0 ? Math.max(0, Math.min(want, span.right - p.cx)) : ax < 0 ? Math.min(0, Math.max(want, span.left - p.cx)) : 0;
    const r = w.moveX(p.box, step);
    p.vel.set(r.moved / this.dt, 0);
    if (ax !== 0) {
      const dir: -1 | 1 = ax > 0 ? 1 : -1;
      if (r.hit) {
        if (this.tryInnerCeilingToWall(dir)) return;
      } else if (span && Math.abs(step) < Math.abs(want) - 1e-6) {
        // reached the end of the ceiling: follow the corner onto the outer wall, never just fall
        if (this.tryCeilingToWall(dir, dir > 0 ? span.right : span.left)) return;
      }
    }
    mv.refreshContacts();
    if (!p.ceilingTouch) { this.fall(); return; }
    this.setSurface(0, 1, p.facing, 0);
    p.setMove(r.moved !== 0 ? 'ceilingMove' : 'ceilingCling');
    if (r.moved !== 0 && p.moveFrames % 8 === 0) this.fx?.burst(p.cx, p.box.y, 1, '#ffb3dc', 20, 0.15, 0, 1);
  }

  /** ↓ or Z: let go of the ceiling. */
  private drop(): void {
    const p = this.p;
    p.jumpBuffer = 0;
    p.dashFrames = 0;
    this.setSurface(0, 0, 0, 0);
    p.vel.set(0, 30);
    p.setMove('fall');
    p.ceilingDropFrames = 0; // CeilingDrop pose (arms spread), then the normal fall
    this.mv.integrate();
  }

  /**
   * C on a ceiling (request "발을 천장에 대고 일반 지상 대쉬하는 모션"): the floor dash upside down. It moves
   * exactly like the air dash it was before, but she stays on the ceiling; when it is over (C released /
   * maximum / wall) she hangs there. Where the ceiling ends, the rest of it goes on as an air dash.
   */
  stepCeilingDash(input: InputState): void {
    const p = this.p, t = this.t, w = this.world, mv = this.mv;
    if (p.jumpBuffer > 0 || input.pressed('down')) { this.drop(); return; }
    if (p.dashFrames <= 0 || !input.held('dash')) {
      this.hang();
      this.stepCeiling(input); // this tick is normal control again
      return;
    }
    if (!clingable(w.touching(p.box, 'up'))) { this.dashOff(); return; }
    mv.turnDash(input);
    p.dashFrames--;
    w.moveY(p.box, -1.5); // stay flush with the ceiling
    const dir = p.dashDir, r = w.moveX(p.box, dir * (p.swimming ? t.waterDashSpeed : t.airDashSpeed) * this.dt);
    p.vel.set(r.moved / this.dt, 0);
    mv.refreshContacts();
    if (r.hit) {
      this.hang();
      if (input.axisX() === dir) this.tryInnerCeilingToWall(dir);
      return;
    }
    if (!clingable(w.solidAt(p.cx, p.box.y - 0.5))) { this.dashOff(); return; }
    this.setSurface(0, 1, dir, 0);
    if (p.moveFrames % 4 === 0) this.fx?.burst(p.cx - dir * 6, p.box.y + 1, 2, '#ffb3dc', 50, 0.18, 0, 1);
  }

  /** A ceiling dash is over: she hangs where she is. */
  private hang(): void {
    const p = this.p;
    p.dashFrames = 0;
    p.vel.set(0, 0);
    if (this.t.airDashResetOnWall) p.airDashesLeft = Math.max(p.airDashesLeft, this.t.airDashCount);
    this.setSurface(0, 1, p.facing, 0);
    p.setMove('ceilingCling');
  }

  /** The ceiling ended under a dash: what is left of it is an air dash. */
  private dashOff(): void {
    const p = this.p, n = p.moveFrames;
    this.setSurface(0, 0, 0, 0);
    p.setMove('airDash');
    p.moveFrames = n;
  }

  /** Ceiling ends at `edgeX` while moving `dir`: wrap around onto the block's outer wall. */
  private tryCeilingToWall(dir: -1 | 1, edgeX: number): boolean {
    const p = this.p, b = p.box, w = this.world;
    const col = w.spanY(edgeX - dir * 0.5, b.y - 0.5);
    if (!col || col.bottom - col.top < 4) return false;
    const gripY = Math.max(col.top + 2, col.bottom - WRAP_GRIP_DEPTH);
    const target = { x: dir > 0 ? edgeX : edgeX - b.w, y: gripY - GRIP, w: b.w, h: b.h };
    const mid = { x: target.x, y: b.y, w: b.w, h: b.h };
    if (!this.free(mid) || !this.free(target)) return false;
    const wallDir: -1 | 1 = dir > 0 ? -1 : 1;
    if (!clingable(this.wallSolid(target, wallDir))) return false;
    this.startCorner('ceilingToWall', target, ['x', 'y'], 'wall', wallDir, dir);
    return true;
  }

  /** Moving along a ceiling into a wall: inner corner, switch to the wall. */
  private tryInnerCeilingToWall(dir: -1 | 1): boolean {
    const p = this.p;
    if (!this.canClingWall(dir)) return false;
    this.startCorner('innerCeilingToWall', { x: p.box.x, y: p.box.y, w: p.box.w, h: p.box.h }, [], 'wall', dir, dir > 0 ? -1 : 1);
    return true;
  }

  // ------------------------------------------------------------------ corners

  private startCorner(kind: CornerKind, target: AABB, order: ('x' | 'y')[], to: 'wall' | 'ceiling' | 'ground', wallDir: -1 | 1, facing: -1 | 1): void {
    const p = this.p;
    p.corner = {
      kind, from: { x: p.box.x, y: p.box.y }, target: { x: target.x, y: target.y }, order,
      frame: 0, total: Math.max(1, frames(this.t.cornerTime)), to, wallDir, facing,
    };
    p.vel.set(0, 0);
    p.facing = facing;
    this.corners++;
    this.lastCorner = kind;
    p.setMove('corner');
    // normal halfway between the two surfaces (animation / debug)
    const n0 = { x: p.surfaceNormal.x, y: p.surfaceNormal.y };
    const n1 = to === 'wall' ? { x: -wallDir, y: 0 } : to === 'ceiling' ? { x: 0, y: 1 } : { x: 0, y: -1 };
    const nx = n0.x + n1.x, ny = n0.y + n1.y, l = Math.hypot(nx, ny) || 1;
    this.setSurface(nx / l, ny / l, 0, 0);
  }

  /**
   * One tick of a corner transition: the collider follows the legs with swept
   * moves (never into terrain). No gravity, no invulnerability.
   */
  stepCorner(): void {
    const p = this.p, c = p.corner, w = this.world;
    if (!c) { this.fall(); return; }
    p.vel.set(0, 0);
    c.frame++;
    const k = Math.min(1, c.frame / c.total);
    const lx = Math.abs(c.target.x - c.from.x), ly = Math.abs(c.target.y - c.from.y);
    const total = c.order.length === 2 ? lx + ly : 0;
    let s = k * total;
    const want = { x: c.from.x, y: c.from.y };
    for (const axis of c.order) {
      const len = axis === 'x' ? lx : ly;
      const d = Math.min(s, len);
      s -= d;
      if (axis === 'x') want.x += Math.sign(c.target.x - c.from.x) * d;
      else want.y += Math.sign(c.target.y - c.from.y) * d;
    }
    const first = c.order[0] ?? 'x';
    if (first === 'x') { w.moveX(p.box, want.x - p.box.x); w.moveY(p.box, want.y - p.box.y); }
    else { w.moveY(p.box, want.y - p.box.y); w.moveX(p.box, want.x - p.box.x); }
    if (c.frame < c.total) return;

    p.corner = null;
    const ok = Math.abs(p.box.x - c.target.x) < 0.5 && Math.abs(p.box.y - c.target.y) < 0.5;
    this.mv.refreshContacts();
    if (!ok) { this.fall(); return; } // blocked mid-way: back to the air, never inside terrain
    p.facing = c.facing;
    if (c.to === 'ground') {
      this.setSurface(0, -1, p.facing, 0);
      p.setMove(p.grounded ? 'idle' : 'fall');
    } else if (c.to === 'wall') {
      if (this.canClingWall(c.wallDir)) this.enterWall(c.wallDir); else this.fall();
      p.facing = c.facing;
    } else {
      if (this.canClingCeiling()) this.enterCeiling(); else this.fall();
    }
  }

  /** Corner progress 0..1 (animation). */
  get cornerProgress(): number {
    const c = this.p.corner;
    return c ? Math.min(1, c.frame / c.total) : 0;
  }

  /** True while attached to a wall or ceiling (or turning a corner between them). */
  get attached(): boolean {
    const m = this.p.move;
    return isWallMove(m) || isCeilingMove(m) || m === 'corner';
  }
}
