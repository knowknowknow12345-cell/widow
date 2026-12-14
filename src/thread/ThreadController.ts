import type { InputState } from '../core/Actions';
import type { Player } from '../player/Player';
import type { CollisionWorld } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import type { Effects } from '../core/Effects';
import type { MovementController, ThreadMovementHooks } from '../player/MovementController';
import { jumpVelocity } from '../config/Tuning';
import { raycast } from '../physics/Raycast';
import { FIXED_DT } from '../core/GameTime';
import { WebSwing } from './WebSwing';
import { WireDash } from './WireDash';
import { tryThreadJump } from './ThreadJump';
import type { Anchor, SocketName, ThreadMode } from './ThreadTypes';

const BLOCKED_STATES = new Set(['dead', 'hurt', 'locked']);

/**
 * Thread layer. Decides when threads attach/release and integrates the
 * thread-driven move states (swing / wireDash) for the movement layer.
 * Independent of combat: attacking never touches this state.
 */
export class ThreadController implements ThreadMovementHooks {
  readonly swing: WebSwing;
  readonly wire: WireDash;
  mode: ThreadMode = 'none';
  /** Socket the thread is drawn from (visual). */
  socket: SocketName = 'handL';
  /** Frames since attach (attach flash). */
  attachFrames = 0;
  /** Combat layer reports whether hands are busy; then threads come out of the back. */
  handsBusy = false;
  /** Frames of the "thread leap" spring visual. */
  leapFx = 0;
  leapFrom = { x: 0, y: 0 };
  /** Stats for debug panel / tests. */
  attachCount = 0;

  constructor(private p: Player, private world: CollisionWorld, private t: Tuning,
    private movement: MovementController, private fx: Effects, private aim: () => { x: number; y: number }) {
    this.swing = new WebSwing(p, world, t);
    this.wire = new WireDash(p, world, t);
    movement.thread = this;
  }

  get anchor(): Anchor | null {
    return this.mode === 'swing' ? this.swing.anchor : this.mode === 'wire' ? this.wire.anchor : null;
  }
  get attached(): boolean { return this.mode !== 'none'; }

  /** Raycast toward the mouse for a valid anchor. */
  findAnchor(range: number): { anchor: Anchor | null; end: { x: number; y: number } } {
    const p = this.p, aim = this.aim();
    const origin = { x: p.cx, y: p.cy - 6 };
    let dx = aim.x - origin.x, dy = aim.y - origin.y;
    if (Math.hypot(dx, dy) < 1) { dx = p.facing; dy = -1; }
    const len = Math.hypot(dx, dy);
    const end = { x: origin.x + (dx / len) * range, y: origin.y + (dy / len) * range };
    const hit = raycast(this.world, origin, { x: dx, y: dy }, range, { includeOneWay: true });
    if (!hit) return { anchor: null, end };
    if (hit.solid.noThread) return { anchor: null, end: hit.point };
    return {
      anchor: { x: hit.point.x, y: hit.point.y, nx: hit.normal.x, ny: hit.normal.y, solidId: hit.solid.id },
      end: hit.point,
    };
  }

  /** Called before the movement layer each tick. */
  preUpdate(input: InputState): void {
    const p = this.p, t = this.t;
    if (this.leapFx > 0) this.leapFx--;
    this.attachFrames++;
    if (BLOCKED_STATES.has(p.move)) {
      if (this.mode !== 'none') this.release(false);
      return;
    }
    // state got changed by something else (e.g. landing logic) -> drop the thread
    if (this.mode === 'swing' && p.move !== 'swing') this.release(false);
    if (this.mode === 'wire' && p.move !== 'wireDash') this.release(false);

    if (input.pressed('wire')) {
      if (this.mode === 'wire') this.cancelWire();
      else this.startWire();
    }
    if (input.pressed('swing')) this.startSwing();
    if (this.mode === 'swing') {
      if (!input.held('swing')) this.release(true);
      else if (input.pressed('jump')) {
        this.release(true);
        p.vel.y = Math.min(p.vel.y - jumpVelocity(t) * 0.45, -jumpVelocity(t) * 0.55);
        p.jumpBuffer = 0;
        p.setMove('jump');
      } else if (input.pressed('dash')) {
        this.release(true); // movement layer starts the air dash this tick
      }
    }
    if (input.pressed('threadJump')) {
      const wasAttached = this.mode !== 'none';
      if (wasAttached) this.release(true);
      const fromX = p.cx, fromY = p.feetY;
      if (tryThreadJump(p, t, input)) {
        this.leapFx = 14;
        this.leapFrom = { x: fromX, y: fromY };
        this.fx.ring(fromX, fromY, 18, 0.25);
        this.fx.burst(fromX, fromY, 8, '#ff4fa8', 90, 0.3, 200, 2);
      }
    }
  }

  private chooseSocket(kind: 'swing' | 'wire'): SocketName {
    if (this.handsBusy) return 'back';
    return kind === 'swing' ? 'handL' : 'handR';
  }

  startSwing(): boolean {
    const p = this.p, t = this.t;
    const { anchor, end } = this.findAnchor(t.swingMaxLength);
    if (!anchor) {
      this.fx.threadGhost(p.cx, p.cy - 6, end.x, end.y, true, 0.15);
      return false;
    }
    if (this.mode === 'wire') this.wire.stop();
    this.swing.attach(anchor);
    this.mode = 'swing';
    this.socket = this.chooseSocket('swing');
    this.attachFrames = 0;
    this.attachCount++;
    if (t.swingResetsAirDash) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
    p.crouching = false;
    p.setMove('swing');
    this.fx.burst(anchor.x, anchor.y, 6, '#ffb3dc', 70, 0.25, 0, 2);
    this.fx.ring(anchor.x, anchor.y, 10, 0.2);
    return true;
  }

  startWire(): boolean {
    const p = this.p, t = this.t;
    const { anchor, end } = this.findAnchor(t.wireRange);
    if (!anchor) {
      this.fx.threadGhost(p.cx, p.cy - 6, end.x, end.y, true, 0.15);
      return false;
    }
    if (this.mode === 'swing') this.swing.detach();
    this.wire.start(anchor);
    this.mode = 'wire';
    this.socket = this.chooseSocket('wire');
    this.attachFrames = 0;
    this.attachCount++;
    if (t.wireResetsAirDash) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
    p.crouching = false;
    p.setMove('wireDash');
    this.fx.burst(anchor.x, anchor.y, 8, '#ffb3dc', 90, 0.25, 0, 2);
    this.fx.ring(anchor.x, anchor.y, 14, 0.2);
    return true;
  }

  /** Cancel a wire dash mid-flight, keeping part of the speed. */
  cancelWire(): void {
    const p = this.p;
    p.vel.x *= this.t.wireExitSpeedRatio;
    p.vel.y *= this.t.wireExitSpeedRatio;
    this.release(true);
    p.setMove('fall');
  }

  /** Release whatever thread is attached. Velocity is preserved (optionally boosted for swings). */
  release(withFx: boolean): void {
    const p = this.p, a = this.anchor;
    if (this.mode === 'swing' && p.move === 'swing') {
      p.vel.x *= this.t.swingReleaseBoost;
      p.vel.y *= this.t.swingReleaseBoost;
    }
    if (a && withFx) this.fx.threadGhost(a.x, a.y, p.cx, p.cy - 6, false, 0.16);
    this.swing.detach();
    this.wire.stop();
    this.mode = 'none';
    if (Math.abs(p.vel.x) > this.t.runSpeed) p.dashMomentum = true;
    if (p.move === 'swing' || p.move === 'wireDash') p.setMove(p.vel.y < 0 ? 'jump' : 'fall');
  }

  // ----- ThreadMovementHooks -----

  stepSwing(input: InputState): void {
    const ok = this.swing.step(input, FIXED_DT);
    this.movement.refreshContacts();
    if (!ok) {
      const a = this.swing.anchor!;
      this.fx.threadGhost(a.x, a.y, this.p.cx, this.p.cy, true, 0.2);
      this.release(false);
    }
  }

  stepWire(input: InputState): void {
    const p = this.p;
    if (input.pressed('jump')) {
      // wire jump: keep most of the travel momentum and pop upward
      p.vel.x *= this.t.wireExitSpeedRatio * 1.2;
      p.vel.y = Math.min(p.vel.y * this.t.wireExitSpeedRatio, 0) - jumpVelocity(this.t) * 0.8;
      this.release(true);
      p.jumpBuffer = 0;
      p.jumpCutArmed = true;
      p.setMove('jump');
      this.movement.integrate();
      return;
    }
    const r = this.wire.step(FIXED_DT);
    this.movement.refreshContacts();
    if (r === 'moving') {
      if (this.attachFrames % 2 === 0) this.fx.afterImages.push({ x: p.cx, y: p.feetY, facing: p.facing, life: 0.15, pose: null, color: '#ff4fa8' });
      if (this.wire.dirX !== 0) p.facing = this.wire.dirX > 0 ? 1 : -1;
      return;
    }
    const a = this.wire.anchor!;
    const exit = this.t.wireExitSpeedRatio;
    p.vel.x *= exit;
    p.vel.y *= exit;
    this.release(r !== 'blocked');
    if (r === 'blocked') {
      this.fx.threadGhost(a.x, a.y, p.cx, p.cy, true, 0.2);
      p.setMove('fall');
      return;
    }
    // arrival: settle onto the surface we reached (collision-safe nudge), then grab it
    this.world.moveX(p.box, -a.nx * 20);
    this.world.moveY(p.box, -a.ny * 40);
    p.coyote = 8; // jump right after arrival
    this.movement.refreshContacts();
    if (p.grounded) p.setMove('idle');
    else if (a.ny > 0.5 && p.ceilingTouch) { p.vel.set(0, 0); p.setMove('ceilingHang'); }
    else if (Math.abs(a.nx) > 0.5 && p.wallDir !== 0) { p.vel.set(0, 0); p.setMove('wallCling'); }
    else p.setMove(p.vel.y < 0 ? 'jump' : 'fall');
    this.fx.burst(p.cx, p.cy, 6, '#ffb3dc', 80, 0.2, 0, 2);
  }
}
