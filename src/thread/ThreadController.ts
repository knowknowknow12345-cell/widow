import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { frames } from '../config/Tuning';
import { lineOfSight, raycast, rayAABB } from '../physics/Raycast';
import { overlaps } from '../physics/Collision';
import { FIXED_DT } from '../core/GameTime';
import { Hitbox } from '../combat/Hitbox';
import { wireSpinAttack } from '../combat/AttackData';
import { SPIN_EFFECT_FRAME_COUNT, SPIN_FX_KIND, spinEffectFrame } from '../config/SpinFx';
import type { ThreadMovementHooks } from '../player/MovementController';
import type { Player } from '../player/Player';
import { isCeilingMove, isWallMove } from '../player/PlayerState';
import type { Anchor, SocketName, WireAbortReason, WirePhase } from './ThreadTypes';

/** Frames the thread takes to shoot out before the body is pulled. */
export const WIRE_FIRE_FRAMES = 3;
/** The thread leaves the body this many px above its centre. */
export const WIRE_ORIGIN_UP = 6;
/** A cable this near (px) is not a target: from it the wire goes on to the wall. */
const POST_NEAR = 24;
const BLOCKED_STATES = new Set(['dead', 'hurt', 'locked']);
const WIRE_STATES = new Set(['wireFire', 'wire', 'wireSpin']);

/**
 * Wire direction (STAGE 02 명세 9): straight forward or straight up, nothing else. ↑ held = up (side
 * arrows are ignored with it: no diagonal wire). Otherwise horizontal: the held arrow, else facing;
 * ↓ is ignored (↓ alone = forward). On a wall the open side is forward: an arrow into the wall is
 * turned away from it.
 */
export function wireDirection(input: InputState, p: Player): { x: number; y: number } {
  if (input.axisY() < 0) return { x: 0, y: -1 };
  const onWall = isWallMove(p.move) || (p.move === 'corner' && p.corner?.to === 'wall');
  return { x: onWall ? -p.clingDir : input.axisX() || p.facing, y: 0 };
}

export type WireTarget =
  | { kind: 'terrain'; anchor: Anchor }
  | { kind: 'enemy'; enemy: Enemy; point: { x: number; y: number } };

/**
 * V: wire action (spec 11). Fires a thread in one of 3 directions (←, →, ↑; never
 * diagonal or downward — see `wireDirection`). A terrain hit pulls the body to the anchor at high speed; an
 * enemy hit chases the enemy and ends in an automatic spin slash that is
 * invulnerable only while it spins. The cooldown starts when V is pressed:
 * enemy wires use `wireCooldown`, terrain wires `wireTerrainCooldown` (none by
 * default), misses `wireMissCooldown`. A new wire cannot start while one is active.
 */
export class ThreadController implements ThreadMovementHooks {
  phase: WirePhase = 'idle';
  phaseFrames = 0;
  target: WireTarget | null = null;
  /** Unit fire direction. */
  dir = { x: 1, y: 0 };
  /** Remaining / total cooldown in seconds. */
  cooldown = 0;
  cooldownTotal = 0;
  /** Frames of the "ready again" HUD flash. */
  readyFlash = 0;
  /** Test switch (debug panel): no cooldown. */
  noCooldown = false;
  /** V pressed while an attack had not reached its cancel frame. */
  private buffer = 0;
  /** Socket the thread is drawn from (visual). */
  socket: SocketName = 'handR';
  /** Combat layer reports whether hands are busy; then threads come out of the back. */
  handsBusy = false;
  travelled = 0;
  private hiddenFrames = 0;
  private maxFrames = 0;
  /** Fired in the air / from a surface: a horizontal wire arrives at the height it was fired from. */
  private keepHeight = false;
  readonly spinHitbox = new Hitbox('player');
  /** Statistics for tests and the debug panel. */
  fired = 0;
  spins = 0;
  lastAbort: WireAbortReason | null = null;
  lastResult: 'terrain' | 'enemy' | 'miss' | null = null;

  /** Upright cables a side wire takes hold of (BossRoom); no body in the collision world, so nothing else meets them. */
  posts: { x: number; y0: number; y1: number }[] = [];

  constructor(private w: GameWorld) {
    w.movement.thread = this;
  }

  get active(): boolean { return this.phase !== 'idle'; }
  get attached(): boolean { return this.phase === 'fire' || this.phase === 'travel' || this.phase === 'chase'; }
  get ready(): boolean { return this.cooldown <= 0 && this.phase === 'idle'; }

  /** Current thread end point (anchor or chased enemy). */
  get anchorPoint(): { x: number; y: number } | null {
    const t = this.target;
    if (!t || !this.attached) return null;
    return t.kind === 'terrain' ? { x: t.anchor.x, y: t.anchor.y } : { x: t.enemy.cx, y: t.enemy.cy };
  }

  /** The solid a wire is anchored to moved (moving blocks, containers): the anchor goes with it. */
  shiftAnchor(solidId: number, dx: number, dy: number): void {
    const t = this.target;
    if (t?.kind === 'terrain' && this.attached && t.anchor.solidId === solidId) { t.anchor.x += dx; t.anchor.y += dy; }
  }

  /** Thread extension progress 0..1 while firing. */
  get extension(): number {
    return this.phase === 'fire' ? Math.min(1, (this.phaseFrames + 1) / WIRE_FIRE_FRAMES) : 1;
  }

  /** Keep a V press that arrived during a hitstop. */
  bufferPress(): void { this.buffer = 8; }

  reset(): void {
    this.phase = 'idle';
    this.target = null;
    this.cooldown = 0;
    this.buffer = 0;
    this.readyFlash = 0;
  }

  // ------------------------------------------------------------- targeting

  /** Resolve what a thread fired from `origin` along `dir` would hit. */
  findTarget(origin: { x: number; y: number }, dir: { x: number; y: number }, range: number):
    { target: WireTarget | null; end: { x: number; y: number } } {
    const w = this.w, tol = w.tuning.wireAimTolerance;
    const hit = raycast(w.collision, origin, dir, range, { includeOneWay: dir.y > 0.3 });
    const terrainDist = hit ? hit.distance : range;
    let best: { e: Enemy; t: number } | null = null;
    for (const e of w.enemies) {
      if (e.down || !e.hurtbox.active) continue;
      const box = { x: e.box.x - tol, y: e.box.y - tol, w: e.box.w + tol * 2, h: e.box.h + tol * 2 };
      let t: number | null = null;
      if (origin.x >= box.x && origin.x <= box.x + box.w && origin.y >= box.y && origin.y <= box.y + box.h) t = 0;
      else t = rayAABB(origin.x, origin.y, dir.x, dir.y, terrainDist, box)?.t ?? null;
      if (t === null || t > terrainDist) continue;
      // never through terrain: the enemy itself must be visible from the origin
      const p = { x: origin.x + dir.x * t, y: origin.y + dir.y * t };
      const clamped = {
        x: Math.min(e.box.x + e.box.w, Math.max(e.box.x, p.x)),
        y: Math.min(e.box.y + e.box.h, Math.max(e.box.y, p.y)),
      };
      if (!lineOfSight(w.collision, origin, clamped) && !lineOfSight(w.collision, origin, { x: e.cx, y: e.cy })) continue;
      if (!best || t < best.t) best = { e, t };
    }
    if (best) {
      const p = { x: origin.x + dir.x * best.t, y: origin.y + dir.y * best.t };
      return { target: { kind: 'enemy', enemy: best.e, point: p }, end: p };
    }
    // an enemy in the line comes first; a cable she hangs at already is behind her
    const post = dir.x === 0 ? null : this.posts.find((q) => { const d = (q.x - origin.x) * dir.x; return d > POST_NEAR && d <= terrainDist && origin.y > q.y0 && origin.y < q.y1; });
    if (post) {
      const at = { x: post.x, y: origin.y };
      return { target: { kind: 'terrain', anchor: { ...at, nx: -dir.x, ny: 0, solidId: -1 } }, end: at };
    }
    const end = hit ? hit.point : { x: origin.x + dir.x * range, y: origin.y + dir.y * range };
    if (!hit || hit.solid.noThread) return { target: null, end };
    return {
      target: { kind: 'terrain', anchor: { x: hit.point.x, y: hit.point.y, nx: hit.normal.x, ny: hit.normal.y, solidId: hit.solid.id } },
      end,
    };
  }

  // ------------------------------------------------------------- per tick

  /** Called before the movement layer each tick. */
  preUpdate(input: InputState): void {
    const w = this.w, p = w.player;
    if (this.cooldown > 0) {
      this.cooldown = Math.max(0, this.cooldown - FIXED_DT);
      if (this.cooldown === 0) this.readyFlash = 18;
    }
    if (this.noCooldown) this.cooldown = 0;
    if (this.readyFlash > 0) this.readyFlash--;
    if (p.spinInvuln > 0 && this.phase !== 'spin') p.spinInvuln = 0;
    if (BLOCKED_STATES.has(p.move)) {
      if (this.active) this.abort(p.move === 'hurt' ? 'hurt' : 'state');
      this.buffer = 0;
      return;
    }
    // something else changed the movement state (e.g. a respawn): drop the wire
    if (this.active && !WIRE_STATES.has(p.move)) this.abort('state');

    if (input.pressed('wire') && this.w.abilities.wire) this.buffer = 8; // locked wire: V does nothing (no cooldown, no HUD)
    else if (this.buffer > 0) this.buffer--;
    if (this.buffer > 0 && this.phase === 'idle' && this.cooldown <= 0 && !p.actionLock) {
      this.buffer = 0;
      this.fire(input);
    }
  }

  /** V: shoot the thread. Starts the cooldown whether it hits or not. */
  fire(input: InputState): void {
    const w = this.w, p = w.player, t = w.tuning;
    const from = isWallMove(p.move) ? 'wall' : isCeilingMove(p.move) ? 'ceiling' : null;
    const dir = wireDirection(input, p);
    if (!w.movement.standUp()) return;
    this.dir = dir;
    if (dir.x !== 0) p.facing = dir.x > 0 ? 1 : -1;
    const origin = { x: p.cx, y: p.cy - WIRE_ORIGIN_UP };
    const { target, end } = this.findTarget(origin, dir, t.wireRange);
    this.fired++;
    // enemy: wireCooldown; terrain: wireTerrainCooldown (0 = none); miss: wireMissCooldown
    this.cooldownTotal = !target ? t.wireMissCooldown : target.kind === 'enemy' ? t.wireCooldown : t.wireTerrainCooldown;
    this.cooldown = this.noCooldown ? 0 : this.cooldownTotal;
    this.socket = this.handsBusy ? 'back' : dir.y < -0.5 ? 'handL' : 'handR';
    if (!target) {
      // miss: the thread shoots to its full length and is pulled back
      this.lastResult = 'miss';
      w.fx.threadGhost(end.x, end.y, origin.x, origin.y, false, 0.22);
      w.fx.burst(end.x, end.y, 3, '#ffb3dc', 50, 0.2, 0, 1);
      return;
    }
    this.lastResult = target.kind;
    this.lastAbort = null;
    this.target = target;
    this.phase = 'fire';
    this.phaseFrames = 0;
    this.travelled = 0;
    this.hiddenFrames = 0;
    p.dashJump = false;
    p.jumpCutArmed = false;
    p.wireFrom = from;
    this.keepHeight = !p.grounded;
    p.corner = null;
    w.movement.surface.leave();
    p.setMove('wireFire');
  }

  /** Stop the wire action. The body keeps part of its speed (no hard velocity reset). */
  abort(reason: WireAbortReason): void {
    const w = this.w, p = w.player;
    if (!this.active) return;
    const a = this.anchorPoint;
    this.lastAbort = reason;
    const wasSpin = this.phase === 'spin';
    this.phase = 'idle';
    this.target = null;
    p.spinInvuln = 0;
    if (wasSpin) this.endSpinFx();
    if (a && reason !== 'hurt') w.fx.threadGhost(a.x, a.y, p.cx, p.cy - WIRE_ORIGIN_UP, reason === 'blocked' || reason === 'targetHidden', 0.18);
    if (WIRE_STATES.has(p.move)) {
      if (!wasSpin) {
        // no horizontal inertia after the wire: arrow keys take over next tick
        p.vel.x = 0;
        p.vel.y *= w.tuning.wireExitSpeed;
      }
      p.setMove(p.grounded ? 'idle' : p.vel.y < 0 ? 'jump' : 'fall');
    }
  }

  // ------------------------------------------------- ThreadMovementHooks

  stepWire(input: InputState): void {
    const w = this.w, p = w.player;
    this.phaseFrames++;
    switch (this.phase) {
      case 'fire': this.stepFire(); break;
      case 'travel': this.stepTravel(input); break;
      case 'chase': this.stepChase(input); break;
      case 'spin': this.stepSpin(); break;
      default: p.setMove('fall');
    }
    w.movement.refreshContacts();
  }

  /** The thread shoots out; the body hangs for a moment, then the pull starts. */
  private stepFire(): void {
    const w = this.w, p = w.player, t = w.tuning;
    p.vel.x *= 0.5;
    p.vel.y *= 0.5;
    w.collision.moveX(p.box, p.vel.x * FIXED_DT);
    w.collision.moveY(p.box, p.vel.y * FIXED_DT);
    const tg = this.target!;
    // from the floor a side wire first lifts her to the height it left from: then it flies level, over a low edge
    if (!this.keepHeight && this.dir.x !== 0 && tg.kind === 'terrain') w.collision.moveY(p.box, -WIRE_ORIGIN_UP / WIRE_FIRE_FRAMES);
    if (this.phaseFrames < WIRE_FIRE_FRAMES) return;
    const a = this.anchorPoint!;
    w.fx.burst(a.x, a.y, 6, '#ffb3dc', 80, 0.22, 0, 2);
    w.fx.ring(a.x, a.y, 12, 0.18);
    if (tg.kind === 'enemy' && (tg.enemy.down || !w.enemies.includes(tg.enemy))) { this.abort('targetDown'); return; }
    this.phase = tg.kind === 'terrain' ? 'travel' : 'chase';
    // refresh: the connection holds. Once per connection: a dash used out of this very wire is not given back
    if (t.airDashResetOnWire && w.parts.has('refresh')) p.airDashesLeft = Math.max(p.airDashesLeft, t.airDashCount);
    this.phaseFrames = 0;
    const d = Math.hypot(a.x - p.cx, a.y - p.cy);
    this.maxFrames = Math.ceil((d / Math.max(1, t.wireSpeed)) * 60 * 1.6) + 20;
    p.setMove('wire');
  }

  /**
   * Release (AT part): Z / C out of a wire move, into a jump or an air dash that is still left. Returns true
   * when the wire ended. The jump out of a wire is there once until she lands or holds a surface again, and
   * never rises higher than a jump from the ground: wires and jumps in turn are no ladder.
   */
  private exitInputs(input: InputState): boolean {
    const w = this.w, p = w.player;
    if (!w.parts.has('release')) return false;
    if (p.jumpBuffer > 0 && !p.actionLock) {
      this.abort('cancel');
      p.jumpBuffer = 0;
      if (p.releaseJumped) { p.setMove('fall'); p.vel.y = Math.max(p.vel.y, 0); return true; }
      p.releaseJumped = true;
      const v = w.movement.jumpSpeed;
      p.vel.y = Math.max(-v, Math.min(p.vel.y, 0) - v * 0.75);
      p.jumpCutArmed = true;
      p.setMove('jump');
      return true;
    }
    if (p.dashBuffer > 0 && !p.actionLock && (p.airDashesLeft > 0 || w.movement.flags.infiniteAirDash)) {
      this.abort('cancel');
      w.movement.startDash(input);
      return true;
    }
    return false;
  }

  /** Move toward (tx, ty) at wire speed through the swept collision world. */
  private pull(tx: number, ty: number, stopDist: number): { dist: number; hit: boolean; progress: number } {
    const w = this.w, p = w.player, t = w.tuning;
    const dx = tx - p.cx, dy = ty - p.cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 1e-6) return { dist: 0, hit: false, progress: 1 };
    const ramp = Math.min(1, 0.55 + this.phaseFrames * 0.15); // a yank, not a teleport
    const speed = t.wireSpeed * ramp;
    const ux = dx / dist, uy = dy / dist;
    p.vel.x = ux * speed;
    p.vel.y = uy * speed;
    const step = Math.max(0, Math.min(speed * FIXED_DT, dist - stopDist));
    const mx = w.collision.moveX(p.box, ux * step);
    const my = w.collision.moveY(p.box, uy * step);
    const got = Math.hypot(mx.moved, my.moved);
    this.travelled += got;
    if (ux !== 0) p.facing = ux > 0 ? 1 : -1;
    return { dist: Math.hypot(tx - p.cx, ty - p.cy), hit: !!(mx.hit || my.hit), progress: step > 0 ? got / step : 1 };
  }

  private stepTravel(input: InputState): void {
    const w = this.w, p = w.player;
    if (this.exitInputs(input)) return;
    const a = (this.target as { kind: 'terrain'; anchor: Anchor }).anchor;
    // a side anchor is WIRE_ORIGIN_UP above the body centre. Fired in the air or from a wall the wire
    // keeps its height exactly (wall to wall never creeps up); fired from the floor she was lifted by
    // those few px (stepFire), so she arrives hanging on the wall instead of standing at its foot
    const r = this.pull(a.x, a.y + (this.keepHeight && Math.abs(a.nx) > 0.5 ? WIRE_ORIGIN_UP : 0), 4);
    if (r.dist <= 10 || (r.hit && r.dist < 48)) { this.arrive(a); return; }
    if (r.hit && r.progress < 0.35) {
      // something is in the way: stop safely in front of it
      w.fx.threadGhost(a.x, a.y, p.cx, p.cy, true, 0.2);
      this.abort('blocked');
      return;
    }
    if (this.phaseFrames > this.maxFrames) this.abort('timeout');
  }

  /** Reached a terrain anchor: settle onto that surface without entering it. */
  private arrive(a: Anchor): void {
    const w = this.w, p = w.player, t = w.tuning;
    this.phase = 'idle';
    this.target = null;
    w.collision.moveX(p.box, -a.nx * 12);
    w.collision.moveY(p.box, -a.ny * 16);
    p.vel.x = 0; // no slide after arriving
    p.vel.y = a.ny < -0.5 ? 0 : Math.min(p.vel.y * 0.1, 0);
    w.movement.refreshContacts();
    p.coyote = frames(0.12); // a jump right after arrival is always allowed
    p.wireArriveFrames = 9;
    const sf = w.movement.surface;
    if (p.grounded) p.setMove('idle');
    else if (Math.abs(a.nx) > 0.5 && p.wallDir !== 0 && sf.canClingWall(p.wallDir)) sf.enterWall(p.wallDir); // hang on the wall
    else if (a.ny > 0.5 && p.ceilingTouch && sf.canClingCeiling()) sf.enterCeiling(); // hang from the ceiling
    else p.setMove('fall');
    w.fx.burst(p.cx, p.cy, 6, '#ffb3dc', 80, 0.2, 0, 2);
  }

  private stepChase(input: InputState): void {
    const w = this.w, p = w.player, t = w.tuning;
    const e = (this.target as { kind: 'enemy'; enemy: Enemy }).enemy;
    if (e.down || !w.enemies.includes(e)) { this.abort('targetDown'); return; }
    if (this.exitInputs(input)) return;
    if (!lineOfSight(w.collision, { x: p.cx, y: p.cy }, { x: e.cx, y: e.cy })) {
      if (++this.hiddenFrames > 3) { this.abort('targetHidden'); return; }
    } else this.hiddenFrames = 0;
    // stop right in front of the enemy, on the side we come from
    const side = p.cx <= e.cx ? -1 : 1;
    const tx = e.cx + side * (e.box.w / 2 + p.box.w / 2 + 4);
    const ty = Math.min(e.cy, e.box.y + e.box.h - p.box.h / 2);
    const r = this.pull(tx, ty, 0);
    const close = this.nearEnemy(e, 10);
    if (r.dist <= 8 || close) { this.startSpin(); return; }
    if (r.hit && r.progress < 0.35) {
      if (this.nearEnemy(e, t.spinRadius * 0.6)) { this.startSpin(); return; }
      this.abort('blocked');
      return;
    }
    if (this.travelled > t.wireMaxTrackDist) { this.abort('tooFar'); return; }
    if (this.phaseFrames > this.maxFrames + 30) this.abort('timeout');
  }

  private nearEnemy(e: Enemy, gap: number): boolean {
    const b = this.w.player.box;
    return overlaps({ x: b.x - gap, y: b.y - gap, w: b.w + gap * 2, h: b.h + gap * 2 }, e.box);
  }

  // ------------------------------------------------------------- spin slash

  private startSpin(): void {
    const w = this.w, p = w.player, t = w.tuning;
    this.phase = 'spin';
    this.phaseFrames = 0;
    this.spins++;
    p.vel.set(0, 0);
    p.spinInvuln = frames(t.spinInvuln);
    this.spinHitbox.reset();
    p.setMove('wireSpin');
    // the user's 10-frame spin slash, centred on the body centre and following it every tick
    // (feet centre + half the collider height = p.cy); the renderer swaps the rig for the body ball
    w.fx.sprite({
      kind: SPIN_FX_KIND, x: p.cx, y: p.cy, ox: 0, oy: -p.box.h / 2, followTicks: 1 << 30,
      facing: p.facing, scale: 1, flipY: false, fps: t.spinFxFps, frames: SPIN_EFFECT_FRAME_COUNT,
      group: 'playerSpin', attackId: this.spins,
    });
  }

  /** Spin over or cancelled: nothing of it may stay on screen. */
  private endSpinFx(): void {
    this.w.fx.clearSprites('playerSpin');
    this.spinHitbox.rects = [];
  }

  /** 0-based spin slash frame shown this tick. */
  get spinFrame(): number {
    return this.phase === 'spin' ? spinEffectFrame(this.phaseFrames, this.w.tuning.spinFxFps) : -1;
  }

  /** The spin only cuts on effect frames spinHitStartFrame..spinHitEndFrame (1-based), not while it fades. */
  get spinHitActive(): boolean {
    const t = this.w.tuning, f = this.spinFrame + 1;
    return f >= t.spinHitStartFrame && f <= t.spinHitEndFrame;
  }

  /** Circle (spin radius) vs enemy boxes. */
  spinHitRect(): { x: number; y: number; w: number; h: number } {
    const p = this.w.player, r = this.w.tuning.spinRadius;
    return { x: p.cx - r, y: p.cy - r, w: r * 2, h: r * 2 };
  }

  private stepSpin(): void {
    const w = this.w, p = w.player, t = w.tuning;
    const total = frames(t.spinDuration);
    // hover in place while spinning
    p.vel.set(0, 0);
    p.spinInvuln = Math.max(0, frames(t.spinInvuln) - this.phaseFrames);
    const r = t.spinRadius;
    this.spinHitbox.rects = this.spinHitActive ? [this.spinHitRect()] : [];
    // each enemy at most once per spin (the Hitbox hit set is only reset in startSpin)
    for (const h of this.spinHitbox.collect(w.hurtboxes())) {
      const e = w.enemies.find((en) => en.id === h.id);
      if (!e) continue;
      // circle test against the box
      const qx = Math.max(e.box.x, Math.min(p.cx, e.box.x + e.box.w));
      const qy = Math.max(e.box.y, Math.min(p.cy, e.box.y + e.box.h));
      if (Math.hypot(qx - p.cx, qy - p.cy) > r) { this.spinHitbox.hit.delete(h.id); continue; }
      w.combatSys.hitEnemy(e, wireSpinAttack(t.spinDamage), Math.sign(e.cx - p.cx) || p.facing);
      if (e.down && this.cooldown > 0 && w.parts.has('repeater')) { // repeater: the wire is ready again at once
        this.cooldown = 0;
        this.readyFlash = 18;
        w.sounds.push('repeater');
      }
    }
    if (this.phaseFrames >= total) {
      this.endSpinFx();
      this.phase = 'idle';
      this.target = null;
      p.spinInvuln = 0;
      p.vel.x = 0; // control returns immediately; arrows set the speed next tick
      w.movement.refreshContacts();
      if (p.grounded) p.setMove('idle');
      else { p.vel.y = -90; p.setMove('jump'); } // quick control return with a small hop
    }
  }
}
