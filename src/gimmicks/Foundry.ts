import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { overlaps, type AABB } from '../physics/Collision';
import { LAVA_INSET, SAW_INSET, type LavaSpec, type Rect, type SawSpec } from './GimmickData';

export interface SawState { spec: SawSpec; x: number; y: number; px: number; py: number }

/** A circle and a box share a point. */
export const circleHits = (x: number, y: number, r: number, b: AABB): boolean => {
  const dx = x - Math.max(b.x, Math.min(x, b.x + b.w)), dy = y - Math.max(b.y, Math.min(y, b.y + b.h));
  return dx * dx + dy * dy < r * r;
};

/** What kills in a pool: the drawn metal below its crest. */
export const lavaHitRect = (s: LavaSpec): Rect => ({ x: s.rect.x, y: s.rect.y + LAVA_INSET, w: s.rect.w, h: s.rect.h - LAVA_INSET });

/** Where a travelling blade is after `t` seconds (back and forth along its rail). */
export function sawAt(s: SawSpec, t: number): { x: number; y: number } {
  if (!s.to || !s.speed) return { x: s.x, y: s.y };
  const len = Math.hypot(s.to.x - s.x, s.to.y - s.y), u = ((t * s.speed) / len + (s.offset ?? 0)) % 2, k = u < 1 ? u : 2 - u;
  return { x: s.x + (s.to.x - s.x) * k, y: s.y + (s.to.y - s.y) * k };
}

/**
 * Molten metal and saw blades (STAGE 03 명세 11): contact kills, whatever the HP, the invulnerability or the
 * parts. Not a large hit but `killPlayer`, like the spikes. What is drawn is what kills, less a small margin.
 */
export class Foundry {
  readonly lava: LavaSpec[] = [];
  readonly saws: SawState[] = [];

  constructor(private w: GameWorld, private sound: (id: string, x: number, y: number) => void) {}

  addLava(s: LavaSpec): void { this.lava.push(s); }
  addSaw(s: SawSpec): void { this.saws.push({ spec: s, x: s.x, y: s.y, px: s.x, py: s.y }); }

  preUpdate(t: number): void {
    for (const s of this.saws) { s.px = s.x; s.py = s.y; const at = sawAt(s.spec, t); s.x = at.x; s.y = at.y; }
  }

  /** What destroys a body moving from (x0, y0) to its box, if anything. */
  touched(x0: number, y0: number, b: AABB): 'lava' | 'saw' | null {
    const dx = b.x - x0, dy = b.y - y0, n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 6));
    const area: AABB = { x: Math.min(x0, b.x), y: Math.min(y0, b.y), w: b.w + Math.abs(dx), h: b.h + Math.abs(dy) };
    if (this.lava.some((s) => overlaps(lavaHitRect(s), area))) return 'lava'; // (a pool is wider than any step)
    for (const s of this.saws) {
      const r = s.spec.r - SAW_INSET;
      if (Math.abs(s.x - b.x) > r + 200 || Math.abs(s.y - b.y) > r + 200) continue;
      for (let i = 1; i <= n; i++) if (circleHits(s.px + ((s.x - s.px) * i) / n, s.py + ((s.y - s.py) * i) / n, r, { x: x0 + (dx * i) / n, y: y0 + (dy * i) / n, w: b.w, h: b.h })) return 'saw';
    }
    return null;
  }

  /** It kills this body here (enemies and lost things keep to it too). */
  at(b: AABB): boolean { return this.touched(b.x, b.y, b) !== null; }

  postUpdate(t: number): void {
    if (!this.lava.length && !this.saws.length) return;
    const w = this.w, p = w.player;
    if (!p.dead) { const k = this.touched(p.prevX, p.prevY, p.box); if (k) this.kill(k); }
    for (const e of w.enemies) if (!e.down && !e.def.stationary) { const k = this.touched(e.prevX, e.prevY, e.box); if (k) this.destroy(e, k); }
    if (Math.floor(t * 2) !== Math.floor((t - 1 / 60) * 2)) for (const s of this.saws) this.sound('sawRun', s.x, s.y);
  }

  private kill(k: 'lava' | 'saw'): void {
    const w = this.w, p = w.player;
    if (!w.combatSys.killPlayer()) return;
    if (k === 'lava') w.sounds.push('lavaDeath'); else w.sounds.push('sawDeath');
    w.fx.burst(p.cx, p.cy, 26, k === 'lava' ? '#ffb347' : '#ff4fa8', 230, 0.7, 320, 2);
    w.fx.burst(p.cx, p.feetY, 14, k === 'lava' ? '#fff0a8' : '#ffd27a', 180, 0.4, 260, 1);
    w.camera.shake(4 * w.tuning.shakeScale, 14);
  }

  private destroy(e: Enemy, k: 'lava' | 'saw'): void {
    e.hp = 0; e.incapacitate(); e.lost = true;
    this.w.fx.burst(e.cx, e.cy, 16, k === 'lava' ? '#ffb347' : '#ffd27a', 190, 0.5, 300, 2);
    if (k === 'lava') this.sound('lavaSplash', e.cx, e.cy); else this.sound('sawDeath', e.cx, e.cy);
  }
}
