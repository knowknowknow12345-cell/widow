import type { GameWorld } from '../core/GameWorld';
import { overlaps, type AABB } from '../physics/Collision';
import { SPIKE_INSET, type Rect, type SpikesSpec } from './GimmickData';

/** The part of a spike row that kills: the drawn metal less a small margin at the tips and the ends. */
export function spikeHitRect(s: SpikesSpec): Rect {
  const { x, y, w, h } = s.rect, { tip, end } = SPIKE_INSET;
  switch (s.dir) {
    case 'up': return { x: x + end, y: y + tip, w: w - end * 2, h: h - tip };
    case 'down': return { x: x + end, y, w: w - end * 2, h: h - tip };
    case 'left': return { x: x + tip, y: y + end, w: w - tip, h: h - end * 2 };
    case 'right': return { x, y: y + end, w: w - tip, h: h - end * 2 };
  }
}

/** Longest step (px) between two contact tests along a tick's path (thinner than any row, SPIKE_INSET included). */
const SWEEP_STEP = 6;

/**
 * Instant-death spikes (STAGE 02 명세 18). Runs after everyone moved. The body is tested along the whole
 * path of the tick, so neither the wire (≈18 px per tick) nor a fast fall can skip a row.
 */
export class Spikes {
  readonly list: { spec: SpikesSpec; hit: Rect }[] = [];

  constructor(private w: GameWorld) {}

  add(spec: SpikesSpec): void { this.list.push({ spec, hit: spikeHitRect(spec) }); }
  /** Takes rows away again (a boss room that turns safe). */
  remove(ids: readonly string[]): void { for (let i = this.list.length - 1; i >= 0; i--) if (ids.includes(this.list[i].spec.id)) this.list.splice(i, 1); }

  /** Some row's lethal part reaches into this area (enemies keep out of it). */
  at(r: AABB): boolean { return this.list.some((s) => overlaps(s.hit, r)); }

  /** The row a body moving from (x0, y0) to its box touches first, if any. */
  touched(x0: number, y0: number, b: AABB): SpikesSpec | null {
    const dx = b.x - x0, dy = b.y - y0;
    const area: AABB = { x: Math.min(x0, b.x), y: Math.min(y0, b.y), w: b.w + Math.abs(dx), h: b.h + Math.abs(dy) };
    const near = this.list.filter((s) => overlaps(s.hit, area));
    if (!near.length) return null;
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / SWEEP_STEP));
    for (let i = 1; i <= n; i++) {
      const at: AABB = { x: x0 + (dx * i) / n, y: y0 + (dy * i) / n, w: b.w, h: b.h };
      for (const s of near) if (overlaps(s.hit, at)) return s.spec;
    }
    return null;
  }

  postUpdate(): void {
    if (!this.list.length) return;
    const w = this.w, p = w.player;
    if (!p.dead) {
      const s = this.touched(p.prevX, p.prevY, p.box);
      if (s && w.combatSys.killPlayer()) {
        w.sounds.push('spikeDeath');
        w.fx.burst(p.cx, p.cy, 24, '#ff4fa8', 220, 0.6, 300, 2);
        w.fx.burst(p.cx, p.cy, 10, '#e8f0f6', 160, 0.35, 200, 1);
        w.camera.shake(4 * w.tuning.shakeScale, 14);
      }
    }
    for (const e of w.enemies) {
      if (e.down || e.def.stationary || e.def.humanoid) continue; // a humanoid boss knows his own room
      if (!this.touched(e.prevX, e.prevY, e.box)) continue;
      e.hp = 0;
      e.incapacitate();
      w.fx.burst(e.cx, e.cy, 14, '#e8f0f6', 160, 0.4, 260, 2);
    }
  }
}
