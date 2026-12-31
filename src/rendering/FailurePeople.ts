import failures from '../../assets/characters/stage04/failures.json';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { LEAP, SLAM, SPIT } from '../enemies/Failures';
import type { PartName } from '../enemies/Sever';
import { celAt } from './FacilityPeople';
import { foot } from './biolab/BiolabDraw';
import { sheet } from './StageArt';

export type FailureKind = keyof typeof failures;
type G = CanvasRenderingContext2D;
type Clip = { frames: number[]; ticks: number[]; loop: boolean };

/** One cel with its anchor at (x, y), facing right. */
export function paintFailure(g: G, kind: FailureKind, cel: number, x = 0, y = 0): void {
  const s = failures[kind];
  g.drawImage(sheet(s.src), (cel % s.cols) * s.w, Math.floor(cel / s.cols) * s.h, s.w, s.h, x - s.anchor[0], y - s.anchor[1], s.w, s.h);
}
export const failurePart = (kind: FailureKind, part: PartName): number => (failures[kind].parts as Record<string, { cel: number }>)[part].cel;
const clipOf = (kind: FailureKind, name: string): Clip => (failures[kind].clips as Record<string, Clip>)[name];

/** The failed subjects (enemies/Failures): state in, picture out. */
export class FailurePeople {
  constructor(private w: GameWorld) {}

  private pose(e: Enemy, tick: number): [string, number] {
    const a = e.attack, k = e.def.failure, own = tick + e.id * 13, moving = Math.abs(e.vel.x) + (e.surface === 'floor' ? 0 : Math.abs(e.vel.y)) > 8;
    if (e.down) return ['death', e.downTimer];
    if (e.caged && k === 'lurker') return e.phase === 1 ? ['stir', e.behind] : ['tube', own];
    if (e.hitstun > 0 || (e.flash > 0 && !a)) return ['hit', 0];
    if (k === 'shell' && !a && e.blocked < 14) return ['block', 0];
    if (a) {
      const t = a.frame - a.windup, before = t < 0, on = !before && t < a.active + 2;
      switch (a.id) {
        case 'reach': return before ? ['reachW', a.frame] : on ? ['reach', t] : ['reachR', t - a.active - 2];
        case 'rush': return before ? ['rushW', a.frame] : t < a.active ? ['rush', t] : ['rushR', t - a.active];
        case 'burst': return t < a.active + 6 ? ['burst', t] : ['rushR', t - a.active - 6];
        case 'leap': return before ? ['hiss', a.frame] : t < a.active ? ['leap', t] : ['land', t - a.active];
        case 'slam': return before ? ['raise', a.frame] : on ? ['slam', t] : ['slamR', t - a.active - 2];
        case 'spit': return before ? ['swell', a.frame] : t < 12 ? ['spit', t] : ['spitR', t - 12];
      }
    }
    if (k === 'shell' && e.behind > 0) return ['turn', 0];
    return [moving ? (k === 'crawler' ? 'crawl' : 'walk') : 'idle', own];
  }

  /** `g` stands at the feet (interpolated). */
  draw(g: G, e: Enemy): void {
    const tick = Math.round(this.w.time.elapsed * 60), a = e.attack, kind = e.def.kind as FailureKind, [pose, t] = this.pose(e, tick);
    if (e.grounded && !e.down) { g.fillStyle = '#04080a80'; g.fillRect(-e.box.w / 2 - 6, -2, e.box.w + 12, 2); }
    if (e.down) g.globalAlpha = Math.max(0, Math.min(1, (240 - e.downTimer) / 60));
    if (a && a.frame < a.windup && !e.down && e.hitstun <= 0) this.warn(g, e, a.id, a.frame, a.windup);
    const tube = e.caged && e.def.failure === 'lurker';
    if (tube) { g.fillStyle = 'rgba(164,220,98,0.10)'; g.fillRect(-46, -128, 92, 112); foot(g, 'tank_0', 0, 0); }
    g.save();
    if (tube) g.translate(0, -24); // it hangs in the fluid
    if (e.surface !== 'floor') { // its feet are on the wall or the ceiling: the whole creature turns with them
      g.translate(0, -e.box.h / 2);
      if (e.surface === 'ceiling') { g.translate(0, -e.box.h / 2); g.scale(e.facing, -1); }
      else {
        const s = e.surface === 'left' ? -1 : 1, up = (a?.ty ?? this.w.player.cy) < e.cy ? 1 : -1; // looks along the wall, towards her
        g.translate((s * e.box.w) / 2, 0); g.rotate((-s * Math.PI) / 2); g.scale(s * up, 1);
      }
    } else g.scale(a?.dir ?? e.facing, 1);
    if (e.flash > 0 && e.flash % 3 !== 0) g.filter = 'brightness(200%)';
    paintFailure(g, kind, celAt(clipOf(kind, pose), Math.max(0, t)));
    g.filter = 'none';
    g.restore();
    if (tube) { // glass and fluid over it; it cracks before it goes
      g.fillStyle = 'rgba(42,106,46,0.42)'; g.fillRect(-28, -122, 56, 102);
      g.fillStyle = 'rgba(228,255,176,0.5)'; g.fillRect(-25, -119, 3, 94); g.fillRect(-19, -119, 1, 94);
      if (e.phase === 1) { g.fillStyle = '#f4fffa'; const n = Math.min(12, Math.floor(e.behind / 3)); for (let i = 0; i < n * 4; i++) { const r = i * 1.1, q = (i % 5) * 1.257 + 0.4; g.fillRect(Math.round(Math.cos(q) * r * 0.6), Math.round(-68 + Math.sin(q) * r), 2, 1); } }
    }
    g.globalAlpha = 1;
  }

  /** What is about to happen: a mark over it, and for the slow ones the ground it will cover. */
  private warn(g: G, e: Enemy, id: string, t: number, windup: number): void {
    const late = t > windup - 12, y = e.surface === 'ceiling' ? 12 : -e.box.h - (id === 'slam' ? 66 : 30);
    if (e.phase !== 1 || id !== 'burst') {
      g.fillStyle = '#1a0a10'; g.fillRect(-4, y - 1, 9, 15);
      g.fillStyle = late ? '#fffbd0' : id === 'spit' ? '#b8e84a' : '#ff5147'; g.fillRect(-1, y, 3, 8); g.fillRect(-1, y + 10, 3, 3);
    }
    if (id === 'slam') {
      const d = e.attack!.dir ?? e.facing, k = Math.min(1, t / 24), x0 = SLAM.box.x + 8, on = late && t % 6 < 3;
      g.fillStyle = on ? '#ffe0b0d0' : `rgba(255,81,71,${(0.2 + 0.35 * k).toFixed(2)})`;
      for (let i = 0; i < SLAM.box.w * k; i += 9) g.fillRect(d > 0 ? x0 + i : -x0 - i - 5, -3, 5, 3);
    } else if (id === 'leap' && e.attack) { // a dotted line to where it will come down
      const dx = e.attack.tx! - e.cx, dy = e.attack.ty! - e.cy, T = Math.max(0.16, Math.hypot(dx, dy) / LEAP.speed), lock = t >= windup - LEAP.lock;
      g.fillStyle = lock ? '#ffd8c0' : 'rgba(255,110,96,0.55)';
      for (let i = 1; i <= 12; i++) { const s = (i / 12) * T; g.fillRect(Math.round((dx / T) * s) - 1, Math.round(-e.box.h / 2 + (dy / T - (LEAP.gravity * T) / 2) * s + (LEAP.gravity / 2) * s * s) - 1, lock ? 3 : 2, 2); }
    } else if (id === 'spit' && e.attack) {
      const d = e.attack.dir ?? e.facing, x = d * 16, y0 = -e.box.h + 22, dx = e.attack.tx! - e.cx - x, T = Math.max(0.42, Math.min(1.05, Math.abs(dx) / 270)), dy = e.attack.ty! - e.feetY - y0;
      g.fillStyle = t >= windup - 10 ? '#e8ff9a' : 'rgba(164,213,60,0.55)';
      for (let i = 1; i <= 14; i++) { const s = (i / 14) * T; g.fillRect(Math.round(x + (dx / T) * s) - 1, Math.round(y0 + (dy / T - (SPIT.gravity * T) / 2) * s + (SPIT.gravity / 2) * s * s) - 1, 2, 2); }
    }

  }
}
