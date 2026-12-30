import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { FIXED_DT } from '../core/GameTime';
import { overlaps, type AABB, type Solid } from '../physics/Collision';
import { isCeilingMove, isWallMove } from '../player/PlayerState';
import { CONTAINER_FALL, type FallingContainerSpec, type MovingBlockSpec, type Rect } from './GimmickData';

/**
 * Moving solids (STAGE 02 명세 15, 19): containers a crane drops and blocks that travel between stops.
 * Both are full dynamic solids. Whoever is attached (standing on it, clinging to a side, hanging under it,
 * mid-corner) moves with it, a wire anchored to it follows, and a body in its way is pushed. Death only
 * when a falling container comes down on someone, or a moving one really pins a body against terrain.
 */

export type ContainerPhase = 'hang' | 'warn' | 'fall' | 'rest' | 'lift' | 'stay';
export interface ContainerState {
  spec: FallingContainerSpec;
  solid: Solid;
  phase: ContainerPhase;
  /** Progress of the phase 0..1. */
  k: number;
  /** Drop-once kind: seconds since it was set off (null = still hanging). */
  since: number | null;
  /** Position at the start of the tick (render interpolation). */
  prevY: number;
}
export interface BlockState { spec: MovingBlockSpec; solid: Solid; prevX: number; prevY: number; /** Waiting at a stop. */ still: boolean }

/** Horizontal overlap (px) below which a falling container pushes a body aside instead of crushing it. */
export const EDGE_OVERLAP = 6;

/** Seconds a container takes to fall `d` px. */
export function fallTime(d: number): number {
  const { gravity: g, max: v } = CONTAINER_FALL, reach = (v * v) / (2 * g);
  return d <= reach ? Math.sqrt((2 * d) / g) : v / g + (d - reach) / v;
}
/** Distance fallen after `t` s. */
export function fallen(t: number): number {
  const { gravity: g, max: v } = CONTAINER_FALL, tv = v / g;
  return t <= tv ? 0.5 * g * t * t : 0.5 * g * tv * tv + v * (t - tv);
}

/** Phase and bottom edge of a container `t` s after its cycle started (drop-once kind: after it was set off). */
export function containerAt(s: FallingContainerSpec, t: number): { phase: ContainerPhase; k: number; bottom: number } {
  const d = s.bottom - s.top, tf = fallTime(d);
  const c = s.cycle;
  if (!c) {
    if (t < s.warn) return { phase: 'warn', k: t / s.warn, bottom: s.top };
    if (t < s.warn + tf) return { phase: 'fall', k: (t - s.warn) / tf, bottom: Math.min(s.bottom, s.top + fallen(t - s.warn)) };
    return { phase: 'stay', k: 1, bottom: s.bottom };
  }
  let u = (((t + (c.offset ?? 0)) % c.period) + c.period) % c.period;
  const hang = c.period - s.warn - tf - c.rest - c.lift;
  if (u < hang) return { phase: 'hang', k: u / hang, bottom: s.top };
  u -= hang;
  if (u < s.warn) return { phase: 'warn', k: u / s.warn, bottom: s.top };
  u -= s.warn;
  if (u < tf) return { phase: 'fall', k: u / tf, bottom: Math.min(s.bottom, s.top + fallen(u)) };
  u -= tf;
  if (u < c.rest) return { phase: 'rest', k: u / c.rest, bottom: s.bottom };
  u -= c.rest;
  return { phase: 'lift', k: u / c.lift, bottom: s.bottom - d * (u / c.lift) };
}

/** Top-left corner of a moving block `t` s after a (re)start, and whether it is waiting at a stop. */
export function blockAt(s: MovingBlockSpec, t: number): { x: number; y: number; still: boolean } {
  const n = s.path.length;
  const order = [...s.path.keys()];
  if (!s.loop) for (let i = n - 2; i > 0; i--) order.push(i); // there and back
  const legs = order.map((a, i) => {
    const p = s.path[a], q = s.path[order[(i + 1) % order.length]];
    return { p, q, time: Math.hypot(q.x - p.x, q.y - p.y) / s.speed };
  });
  const total = legs.reduce((a, l) => a + l.time + s.wait, 0);
  let u = (((t + (s.offset ?? 0)) % total) + total) % total;
  for (const { p, q, time } of legs) {
    if (u < s.wait) return { x: p.x, y: p.y, still: true };
    u -= s.wait;
    if (u < time) return { x: p.x + ((q.x - p.x) * u) / time, y: p.y + ((q.y - p.y) * u) / time, still: false };
    u -= time;
  }
  return { ...s.path[0], still: true };
}

export class MovingSolids {
  readonly containers: ContainerState[] = [];
  readonly blocks: BlockState[] = [];
  /** Drop-once containers that have landed or were set off (kept across deaths and in the save). */
  readonly dropped = new Set<string>();

  constructor(private w: GameWorld, private hear: (id: string, x: number, y: number) => void, private near: (x: number, y: number) => boolean) {}

  addContainer(spec: FallingContainerSpec): void {
    const solid: Solid = { id: 930000 + this.containers.length, x: spec.x, y: spec.top - spec.h, w: spec.w, h: spec.h };
    this.w.collision.addDynamic(solid);
    this.containers.push({ spec, solid, phase: 'hang', k: 0, since: null, prevY: solid.y });
    if (spec.cycle) this.place(this.containers[this.containers.length - 1], 0);
  }

  addBlock(spec: MovingBlockSpec): void {
    const at = blockAt(spec, 0);
    const solid: Solid = { id: 940000 + this.blocks.length, x: at.x, y: at.y, w: spec.w, h: spec.h, noThread: spec.noThread };
    this.w.collision.addDynamic(solid);
    this.blocks.push({ spec, solid, prevX: solid.x, prevY: solid.y, still: at.still });
  }

  container(id: string): ContainerState | undefined { return this.containers.find((c) => c.spec.id === id); }
  block(id: string): BlockState | undefined { return this.blocks.find((b) => b.spec.id === id); }

  /** Sets a drop-once container off (its area or a lever); `landed` = it already lies there (save). */
  drop(id: string, landed = false): void {
    const c = this.container(id);
    if (!c || c.spec.cycle || c.since !== null) return;
    c.since = landed ? 1e6 : 0;
    if (landed) { this.place(c, 1e6); this.dropped.add(id); }
  }

  /** Start of a tick: remember where everything is (render interpolation). */
  snapshot(): void {
    for (const b of this.blocks) { b.prevX = b.solid.x; b.prevY = b.solid.y; }
    for (const c of this.containers) c.prevY = c.solid.y;
  }

  /** Save restore. */
  restore(ids: readonly string[]): void { for (const id of ids) this.drop(id, true); }

  private place(c: ContainerState, t: number): void {
    const at = containerAt(c.spec, t);
    c.phase = at.phase; c.k = at.k;
    c.solid.y = c.prevY = at.bottom - c.spec.h;
  }

  // ------------------------------------------------------------------ tick

  /** Before anyone moves. `time` = seconds since the (re)start. */
  preUpdate(time: number): void {
    const p = this.w.player;
    for (const b of this.blocks) {
      const at = blockAt(b.spec, time);
      if (b.still && !at.still) this.hear('craneMove', at.x + b.spec.w / 2, at.y + b.spec.h / 2);
      b.still = at.still;
      const dx = at.x - b.solid.x, dy = at.y - b.solid.y;
      if (dx || dy) this.move(b.solid, dx, dy, false);
    }
    for (const c of this.containers) {
      const s = c.spec, cx = s.x + s.w / 2;
      if (!s.cycle && c.since === null && s.trigger && !p.dead && overlaps(s.trigger, p.box)) c.since = 0;
      const t = s.cycle ? time : c.since;
      if (t === null) continue;
      if (!s.cycle) c.since! += FIXED_DT;
      const prev = c.phase, y0 = c.solid.y;
      const at = containerAt(s, t);
      c.phase = at.phase; c.k = at.k;
      if (at.phase !== prev) {
        if (at.phase === 'warn') this.hear('containerWarn', cx, s.bottom);
        if (at.phase === 'fall') this.hear('containerFall', cx, s.bottom);
        if (prev === 'fall') this.land(c);
        if (at.phase === 'lift') this.hear('craneMove', cx, s.bottom);
      } else if (at.phase === 'warn' && Math.floor(at.k * 3) !== Math.floor((at.k * s.warn - FIXED_DT) / s.warn * 3)) this.hear('containerWarn', cx, s.bottom);
      const dy = at.bottom - s.h - y0;
      if (dy) this.move(c.solid, 0, dy, prev === 'fall' || at.phase === 'fall');
    }
  }

  private land(c: ContainerState): void {
    const s = c.spec, cx = s.x + s.w / 2, w = this.w;
    if (!s.cycle) this.dropped.add(s.id);
    this.hear('containerHit', cx, s.bottom);
    if (!this.near(cx, s.bottom)) return;
    w.camera.shake(4 * w.tuning.shakeScale, 16);
    for (const x of [s.x, s.x + s.w * 0.25, s.x + s.w * 0.5, s.x + s.w * 0.75, s.x + s.w]) w.fx.dust(x, s.bottom, x < cx ? 1 : -1, 5);
  }

  /** The player is held by this solid (stands on it, clings to it, hangs under it, is rounding its corner). */
  private holdsPlayer(sol: Solid): boolean {
    const p = this.w.player, b = p.box;
    if (p.dead) return false;
    const right = sol.x + sol.w, bottom = sol.y + sol.h;
    const besideY = b.y < bottom && b.y + b.h > sol.y, overX = b.x + b.w > sol.x && b.x < right;
    if (isWallMove(p.move)) return besideY && (p.clingDir > 0 ? Math.abs(b.x + b.w - sol.x) <= 2 : Math.abs(b.x - right) <= 2);
    if (isCeilingMove(p.move)) return overX && Math.abs(b.y - bottom) <= 2;
    if (p.move === 'corner') return overlaps({ x: b.x - 3, y: b.y - 3, w: b.w + 6, h: b.h + 6 }, sol);
    return !this.w.thread.active && p.vel.y >= 0 && overX && Math.abs(b.y + b.h - sol.y) <= 2;
  }

  /**
   * Moves the solid by (dx, dy) with everything attached to it, then clears its way. `falling`: whoever
   * is under it is crushed (a dead body is left lying: the solid passes through it). `pinned`: what happens
   * instead of death when it holds someone against terrain (a light thing gives way itself).
   */
  move(sol: Solid, dx: number, dy: number, falling: boolean, pinned?: () => boolean): void {
    const w = this.w, p = w.player, c = w.collision;
    const holds = this.holdsPlayer(sol);
    const riders = w.enemies.filter((e) => !e.def.stationary && !e.def.flying && e.box.x + e.box.w > sol.x && e.box.x < sol.x + sol.w && Math.abs(e.box.y + e.box.h - sol.y) <= 2);
    sol.x += dx; sol.y += dy;
    w.thread.shiftAnchor(sol.id, dx, dy);
    sol.disabled = true; // its own body must not stop what it carries
    const carry = (b: AABB): void => { if (dx) c.moveX(b, dx); if (dy) c.moveY(b, dy); };
    if (holds) {
      carry(p.box);
      if (p.corner) { p.corner.from.x += dx; p.corner.from.y += dy; p.corner.target.x += dx; p.corner.target.y += dy; }
    }
    for (const e of riders) carry(e.box);
    sol.disabled = false;

    const clear = (b: AABB, kill: () => boolean): void => {
      if (!overlaps(sol, b)) return;
      const ox = Math.min(b.x + b.w, sol.x + sol.w) - Math.max(b.x, sol.x);
      const under = falling && b.y + b.h / 2 > sol.y + sol.h / 2;
      if (!(under && ox >= EDGE_OVERLAP) && this.push(sol, b, dx, dy, ox)) return;
      if (kill()) { w.sounds.push('crushDeath'); w.fx.burst(b.x + b.w / 2, b.y + b.h, 18, '#ff4fa8', 170, 0.5, 300, 2); return; }
      c.depenetrate(b); // nobody dies in god mode: out of the way
    };
    if (!p.dead) clear(p.box, pinned ?? (() => w.combatSys.killPlayer()));
    for (const e of w.enemies) if (!e.down && !e.def.stationary) clear(e.box, pinned ?? (() => this.crushEnemy(e)));
  }

  private crushEnemy(e: Enemy): boolean { e.hp = 0; e.incapacitate(); return true; }

  /** Pushes a body out along the movement (or sideways off an edge). False when terrain holds it there. */
  private push(sol: Solid, b: AABB, dx: number, dy: number, ox: number): boolean {
    const c = this.w.collision;
    const outX = b.x + b.w / 2 < sol.x + sol.w / 2 ? sol.x - (b.x + b.w) - 0.01 : sol.x + sol.w - b.x + 0.01;
    const outY = b.y + b.h / 2 < sol.y + sol.h / 2 ? sol.y - (b.y + b.h) - 0.01 : sol.y + sol.h - b.y + 0.01;
    // sideways first when it moves sideways or only an edge is caught; else up / down first
    const order: ('x' | 'y')[] = dx && !dy ? ['x'] : ox < EDGE_OVERLAP ? ['x', 'y'] : ['y', 'x'];
    sol.disabled = true;
    let free = false;
    for (const axis of order) {
      const d = axis === 'x' ? outX : outY;
      if (axis === 'x' && order.length > 1 && Math.abs(d) > EDGE_OVERLAP + Math.abs(dx) + 1) continue; // never shoved across the block
      const r = axis === 'x' ? c.moveX(b, d) : c.moveY(b, d);
      if (Math.abs(r.moved - d) < 0.5) { free = true; break; }
      if (axis === 'x') b.x -= r.moved; else b.y -= r.moved; // blocked: back, try the other way
    }
    sol.disabled = false;
    return free;
  }

  /** Red landing areas to draw: the warning and the fall. */
  landing(c: ContainerState): Rect | null {
    return c.phase === 'warn' || c.phase === 'fall' ? { x: c.spec.x, y: c.solid.y + c.spec.h, w: c.spec.w, h: c.spec.bottom - (c.solid.y + c.spec.h) } : null;
  }

  /** Restart: everything back to its first position; containers that stay stay. */
  onRespawn(): void {
    for (const b of this.blocks) {
      const at = blockAt(b.spec, 0);
      b.solid.x = b.prevX = at.x; b.solid.y = b.prevY = at.y; b.still = at.still;
    }
    for (const c of this.containers) {
      if (c.spec.cycle) this.place(c, 0);
      else if (this.dropped.has(c.spec.id)) { c.since = 1e6; this.place(c, 1e6); }
      else { c.since = null; c.phase = 'hang'; c.k = 0; c.solid.y = c.prevY = c.spec.top - c.spec.h; }
    }
  }
}
