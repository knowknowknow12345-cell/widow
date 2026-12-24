import type { GameWorld } from '../../core/GameWorld';
import type { WaterBody } from '../../gimmicks/Water';
import { F, glow, hash, mod, type G } from './HarborDraw';

interface View { x: number; y: number; w: number; h: number }

/**
 * Water (명세 28, 31, 39). Behind the actors: a teal cast over walls and ground that darkens with depth,
 * faint shafts of light, drifting specks, streaks where a current runs. In front of them: a light tint, a
 * surface that bends what is under it, bright pockets of air. Spikes and shots are drawn after all of it.
 */
export class HarborWater {
  private strip: HTMLCanvasElement | null = null;

  constructor(private w: GameWorld) {}

  private visible(v: View): WaterBody[] {
    return this.w.gimmicks.water.bodies.filter((b) => b.spec.rects.some((r) => r.x < v.x + v.w && r.x + r.w > v.x && Math.max(r.y, b.level) < v.y + v.h && r.y + r.h > v.y));
  }

  /** The body below its surface, less the pockets of air in it (even-odd). */
  private path(g: G, b: WaterBody): void {
    g.beginPath();
    for (const r of b.spec.rects) { const top = Math.max(r.y, b.level); if (top < r.y + r.h) g.rect(Math.round(r.x), Math.round(top), r.w, Math.round(r.y + r.h - top)); }
    for (const { rect: q } of this.w.gimmicks.water.pockets) if (b.spec.rects.some((r) => q.x >= r.x && q.x < r.x + r.w && q.y >= b.level && q.y < r.y + r.h)) g.rect(q.x, q.y, q.w, q.h);
  }

  drawBack(g: G, v: View, t: number): void {
    for (const b of this.visible(v)) {
      const top = b.level;
      g.save();
      this.path(g, b); g.clip('evenodd');
      const deep = g.createLinearGradient(0, top, 0, top + 720);
      deep.addColorStop(0, 'rgba(28,132,140,0.36)'); deep.addColorStop(0.14, 'rgba(14,92,108,0.44)'); deep.addColorStop(0.5, 'rgba(6,52,72,0.58)'); deep.addColorStop(1, 'rgba(3,24,40,0.72)');
      g.fillStyle = deep; g.fillRect(v.x, v.y, v.w, v.h);
      this.shafts(g, v, top, t);
      this.specks(g, v, t);
      g.restore();
    }
    this.currents(g, v, t);
    this.pocketAir(g, v, t);
  }

  /** Light from above: slanting bands that fade out and sway. */
  private shafts(g: G, v: View, top: number, t: number): void {
    if (v.y > top + 330) return;
    const step = 118;
    for (let i = Math.floor((v.x - 160) / step); i * step < v.x + v.w + 160; i++) {
      const h = hash(i, 7), x = i * step + h * 60 + Math.sin(t * 0.35 + i) * 7, w = 12 + h * 24, a = 0.055 * (0.55 + 0.45 * Math.sin(t * 0.8 + i * 2.3));
      if (a < 0.01) continue;
      for (let k = 0; k < 4; k++) {
        const y0 = top + k * 62;
        g.fillStyle = `rgba(170,246,236,${(a * (1 - k * 0.25)).toFixed(3)})`;
        g.beginPath(); g.moveTo(x - k * 17, y0); g.lineTo(x + w - k * 14, y0); g.lineTo(x + w - (k + 1) * 14, y0 + 62); g.lineTo(x - (k + 1) * 17, y0 + 62); g.closePath(); g.fill();
      }
    }
  }

  private specks(g: G, v: View, t: number): void {
    for (let i = 0; i < 52; i++) {
      const h = hash(i, 11), x = v.x + mod(h * 720 + t * (3 + h * 7) - v.x, 720) - 40, y = v.y + mod(hash(i, 12) * 420 + Math.sin(t * 0.6 + i) * 6 + t * (h > 0.5 ? 3 : -2) - v.y, 420) - 30;
      g.fillStyle = i % 4 ? 'rgba(150,220,214,0.30)' : 'rgba(214,250,244,0.42)';
      const s = i % 7 === 0 ? 2 : 1;
      g.fillRect(Math.round(x), Math.round(y), s, s);
    }
  }

  /** Streaks run with the current: the stronger it is, the longer, brighter and denser (명세 31). */
  private currents(g: G, v: View, t: number): void {
    for (const c of this.w.gimmicks.water.currents) {
      const r = c.rect;
      if (r.x > v.x + v.w || r.x + r.w < v.x || r.y > v.y + v.h || r.y + r.h < v.y) continue;
      const speed = Math.hypot(c.vx, c.vy), strong = Math.min(1, speed / 340), across = !!c.vx, len = 10 + strong * 26, run = across ? r.w : r.h;
      const n = Math.min(110, Math.round((r.w * r.h) / (3000 - strong * 1900)));
      g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      for (let i = 0; i < n; i++) {
        const h = hash(i, 21), a = mod(hash(i, 22) * run + (across ? c.vx : c.vy) * t * (0.75 + h * 0.5), run + len) - len, b = h * ((across ? r.h : r.w) - 4) + 2, wob = Math.sin(a * 0.03 + i) * 2;
        const x = across ? r.x + a : r.x + b + wob, y = across ? r.y + b + wob : r.y + a;
        if (x < v.x - len || x > v.x + v.w || y < v.y - len || y > v.y + v.h) continue;
        g.fillStyle = `rgba(190,246,240,${(0.10 + strong * 0.22 * (0.5 + h * 0.5)).toFixed(3)})`;
        g.fillRect(Math.round(x), Math.round(y), across ? Math.round(len) : 1, across ? 1 : Math.round(len));
        if (strong > 0.5 && i % 5 === 0) { g.fillStyle = 'rgba(232,255,252,0.6)'; g.fillRect(Math.round(x), Math.round(y), 2, 2); }
      }
      g.restore();
    }
  }

  /** Air under a ceiling: a pale glow and bubbles gathering at its edge (명세 40). */
  private pocketAir(g: G, v: View, t: number): void {
    for (const { rect: r } of this.w.gimmicks.water.pockets) {
      if (r.x > v.x + v.w || r.x + r.w < v.x || r.y - 160 > v.y + v.h || r.y + r.h + 160 < v.y) continue;
      const edge = r.y + r.h;
      F(g, 'rgba(190,252,244,0.10)', r.x, r.y, r.w, r.h);
      for (let i = 0; i < 4; i++) F(g, `rgba(150,244,234,${(0.13 - i * 0.03).toFixed(3)})`, r.x, edge + i * 9, r.w, 9);
      glow(g, r.x + r.w / 2, edge, Math.min(120, r.w * 0.5), '170,250,240', 0.16, 4);
      const n = Math.max(6, Math.round(r.w / 22));
      for (let i = 0; i < n; i++) {
        const h = hash(i, r.x), k = mod(t * (0.22 + h * 0.2) + h * 3, 1), x = r.x + 6 + hash(i, 2) * (r.w - 12) + Math.sin(t * 3 + i) * 2, y = edge + (1 - k) * 96, s = h > 0.7 ? 3 : 2;
        F(g, `rgba(214,255,250,${(0.25 + k * 0.6).toFixed(3)})`, x, y, s, s);
        if (s > 2) F(g, 'rgba(20,90,100,0.6)', x + 1, y + 1, 1, 1);
      }
    }
  }

  drawFront(g: G, v: View, t: number, zoom: number): void {
    for (const b of this.visible(v)) {
      g.fillStyle = 'rgba(10,86,100,0.17)';
      this.path(g, b); g.fill('evenodd');
      for (const r of b.spec.rects) {
        if (b.level < r.y || b.level >= r.y + r.h || b.level < v.y - 20 || b.level > v.y + v.h) continue;
        this.surface(g, v, Math.max(r.x, v.x), Math.min(r.x + r.w, v.x + v.w), b.level, t, zoom, false);
      }
    }
    for (const { rect: r } of this.w.gimmicks.water.pockets) {
      const y = r.y + r.h;
      if (y > v.y - 20 && y < v.y + v.h && r.x < v.x + v.w && r.x + r.w > v.x) this.surface(g, v, Math.max(r.x, v.x), Math.min(r.x + r.w, v.x + v.w), y, t, zoom, true);
    }
  }

  private surface(g: G, v: View, x0: number, x1: number, y: number, t: number, zoom: number, bright: boolean): void {
    if (x1 <= x0) return;
    x0 = Math.floor(x0); x1 = Math.ceil(x1);
    const depth = 18, sx = x0 - v.x, sy = Math.round(y - v.y) + 2, w = x1 - x0;
    if (zoom === 1 && sy > 0 && sy + depth < v.h) { // what is just under the surface bends with it
      const c = (this.strip ??= document.createElement('canvas'));
      if (c.width < v.w) { c.width = Math.ceil(v.w) + 2; c.height = depth; }
      const s = c.getContext('2d')!;
      s.clearRect(0, 0, c.width, depth);
      s.drawImage(g.canvas, sx, sy, w, depth, 0, 0, w, depth);
      for (let j = 0; j < depth; j += 2) {
        const off = Math.round(Math.sin(t * 3.2 + j * 0.8) * 2.2 * (1 - j / (depth + 4)));
        if (off) g.drawImage(c, Math.max(0, -off), j, w - Math.abs(off), 2, x0 + Math.max(0, off), Math.round(y) + 2 + j, w - Math.abs(off), 2);
      }
    }
    const hi = bright ? 'rgba(236,255,252,0.95)' : 'rgba(200,250,246,0.88)', lo = bright ? 'rgba(150,244,234,0.42)' : 'rgba(96,206,208,0.34)';
    for (let x = x0 - mod(x0, 4); x < x1; x += 4) {
      const h = Math.round(y + Math.sin(x * 0.085 + t * 2.3) * 1.2 + Math.sin(x * 0.03 - t * 1.5) * 1.2), a = Math.max(x, x0), n = Math.min(x + 4, x1) - a;
      F(g, lo, a, h + 1, n, 4); F(g, hi, a, h, n, 1);
      if (mod(x * 7 + Math.floor(t * 3) * 28, 172) < 12) F(g, '#ffffff', a, h - 1, n, 1);
    }
  }
}
