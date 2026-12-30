import type { GameWorld } from '../../core/GameWorld';
import { AT_ITEM, cyclePhase, emitterBeam, type Rect } from '../../gimmicks/GimmickData';
import { drawAtItem } from '../PartIcons';
import { F, cone, glow, hash, hazard, mod, type G } from '../cheonhang/HarborDraw';
import { cel, fh, fw, put, puffs, rnd, row, sparks } from './FoundryDraw';
import { warnLamp } from './FoundryScenery';

/**
 * The working parts of STAGE 03 (명세 7.3, 10, 11), read-only. What kills is drawn exactly where it kills (the
 * crest of the metal, the teeth of the blades, the front of the disposal line); a compressor and a steam vent
 * show the whole area they will hit before they hit it.
 */
export class FoundryMachines {
  /** Render interpolation for this frame. */
  alpha = 1;
  constructor(private w: GameWorld) {}

  private seen(x: number, y: number, w: number, h: number, m = 40): boolean {
    const c = this.w.camera;
    return x + w > c.x - m && x < c.x + c.viewW + m && y + h > c.y - m && y < c.y + c.viewH + m;
  }

  /** Under the actors. */
  draw(g: G, t: number): void {
    const gs = this.w.gimmicks;
    for (const h of gs.hazards) if (h.lethal && this.seen(h.rect.x, h.rect.y - 60, h.rect.w, h.rect.h + 60)) this.pit(g, h.rect);
    for (const s of gs.foundry.saws) if (this.seen(s.x - 40, s.y - 40, 80, 80)) this.saw(g, s.px + (s.x - s.px) * this.alpha, s.y, s.spec.r, t);
    for (const c of gs.conveyors) if (this.seen(c.x, c.y - 10, c.w, 34)) this.belt(g, c.x, c.y, c.w, c.speed, gs.time);
    for (const p of gs.platforms) this.raft(g, p, t);
    for (const l of gs.foundry.lava) if (this.seen(l.rect.x, l.rect.y - 120, l.rect.w, l.rect.h + 120)) this.heat(g, l.rect, t);
    for (const c of gs.crushers) if (this.seen(c.spec.x - 10, (c.spec.columnTop ?? c.spec.top) - 10, c.spec.w + 20, c.spec.bottom - (c.spec.columnTop ?? c.spec.top) + 20)) this.press(g, c, t);
    for (const e of gs.emitters) { const b = emitterBeam(e); if (this.seen(b.x - 20, b.y - 20, b.w + 40, b.h + 40)) this.steam(g, e, b, gs.time, t); }
    for (const d of gs.doors.values()) if (this.seen(d.spec.rect.x - 30, d.spec.rect.y - 40, d.spec.rect.w + 60, d.spec.rect.h + 60)) this.door(g, d.spec.rect, d.k, d.spec.id === 'bossGate', t);
    for (const i of gs.atItems) if (!i.taken && this.seen(i.x - 50, i.y - 90, 100, 100)) drawAtItem(g, i.item, i.x, i.y - AT_ITEM.lift, t);
    this.crates(g);
    this.exitGate(g, t);
  }

  /** Over the actors: what falls into the metal goes under, the disposal line is in front of everything it takes. */
  drawFront(g: G, t: number): void {
    for (const l of this.w.gimmicks.foundry.lava) if (this.seen(l.rect.x, l.rect.y, l.rect.w, l.rect.h)) this.lava(g, l.rect, t);
    this.crusher(g, t);
  }

  // ------------------------------------------------------------------ belts, rafts

  private belt(g: G, x: number, y: number, w: number, speed: number, time: number): void {
    const off = mod(time * speed, 16), dir = Math.sign(speed);
    F(g, '#0b0807', x, y, w, 15); F(g, '#2a221e', x, y + 1, w, 12); F(g, '#ffe0b8', x, y, w, 1); F(g, '#8a6a52', x, y + 1, w, 1);
    for (let u = off - 16; u < w; u += 16) {
      const a = Math.max(0, u), b = Math.min(w, u + 9);
      if (b > a) F(g, '#4a3a31', x + a, y + 2, b - a, 3);
      if (dir && u > 1 && u + 6 < w) for (let k = 0; k < 3; k++) F(g, '#e2b03a', x + u + (dir > 0 ? k : 4 - k) + 1, y + 2 + k * 0.7, 2, 1);
    }
    for (let j = 7; j < w - 4; j += 14) { const cx = x + j, a = (time * speed) / 5; F(g, '#0b0807', cx - 5, y + 6, 11, 8); F(g, '#6b5a52', cx - 4, y + 6, 9, 7); F(g, '#2a221e', cx - 2, y + 8, 5, 4); F(g, '#e6c8a8', cx + Math.cos(a) * 3, y + 9 + Math.sin(a) * 2.6, 2, 2); }
    F(g, '#94725a', x, y + 14, w, 1);
    for (const e of [x - 2, x + w - 6]) { F(g, '#0b0807', e, y - 1, 8, 15); F(g, '#8a6a52', e + 1, y, 6, 13); F(g, '#e6c8a8', e + 1, y, 6, 1); }
  }

  private raft(g: G, p: GameWorld['gimmicks']['platforms'][number], t: number): void {
    const path = p.spec.path, b = p.solid, x0 = Math.min(...path.map((q) => q.x)), x1 = Math.max(...path.map((q) => q.x)), y0 = Math.min(...path.map((q) => q.y)), y1 = Math.max(...path.map((q) => q.y));
    if (!this.seen(x0 - b.w, y0 - 20, x1 - x0 + b.w * 2, y1 - y0 + 60)) return;
    for (let i = 1; i < path.length; i++) { // the rail it runs on
      const a = path[i - 1], c = path[i], n = Math.max(1, Math.round(Math.hypot(c.x - a.x, c.y - a.y) / 9));
      for (let k = 0; k <= n; k++) F(g, k % 2 ? '#8a6432' : '#3a2a1a', a.x + ((c.x - a.x) * k) / n - 1, a.y + 7 + ((c.y - a.y) * k) / n, 3, 3);
    }
    for (const q of path) { F(g, '#0b0807', q.x - 4, q.y + 4, 9, 9); F(g, '#e2b03a', q.x - 3, q.y + 5, 7, 7); F(g, '#4c3a14', q.x - 1, q.y + 7, 3, 3); }
    const { x, y, w } = b;
    F(g, '#0b0807', x - 1, y - 1, w + 2, 15); F(g, '#4c423c', x, y, w, 13); F(g, '#fff0dc', x, y, w, 1); F(g, '#b8a898', x, y + 1, w, 2); hazard(g, x + 3, y + 4, w - 6, 5, 12, '#e2b03a', '#1b1614');
    F(g, 'rgba(255,130,50,0.55)', x, y + 11, w, 2); // lit by the metal under it
    for (const u of [x + 8, x + w - 18]) { F(g, '#0b0807', u - 1, y + 12, 12, 9); F(g, '#5e686f', u, y + 12, 10, 7); F(g, '#ff9a3c', u + 2, y + 18 + (Math.floor(t * 12) % 2), 6, 2); }
    F(g, p.wait > 0 ? '#5be08a' : '#ffb347', x + w / 2 - 2, y + 10, 4, 2);
  }

  // ------------------------------------------------------------------ blades and molten metal

  private pit(g: G, r: Rect): void {
    const top = r.y - 64;
    F(g, 'rgba(10,6,6,0.72)', r.x, top + 34, r.w, r.h + 30); F(g, 'rgba(120,16,12,0.22)', r.x, top + 20, r.w, r.h + 44); F(g, 'rgba(190,30,18,0.16)', r.x, top + 52, r.w, r.h + 12);
    F(g, '#0b0807', r.x, r.y - 21, r.w, 7); F(g, '#6b5a52', r.x, r.y - 20, r.w, 5); F(g, '#a89080', r.x, r.y - 20, r.w, 1); // the axle they turn on
  }

  private saw(g: G, x: number, y: number, r: number, t: number): void {
    if (this.w.gimmicks.foundry.saws.length && r !== 32) return;
    glow(g, x, y, r + 12, '255,70,40', 0.13, 3);
    cel(g, 'saw', t * 34, 6, x, y);
    const k = mod(t * 1.7 + hash(x, y), 1);
    if (k < 0.4) sparks(g, x + r * 0.5, y + r * 0.6, t, 6, -0.7, 0.6, 150, Math.floor(x) % 97);
  }

  /** What the pool throws on the walls around it. */
  private heat(g: G, r: Rect, t: number): void {
    const a = 0.8 + 0.2 * Math.sin(t * 1.9 + r.x);
    for (let i = 0; i < 7; i++) F(g, `rgba(255,${90 + i * 8},30,${(0.036 * a).toFixed(4)})`, r.x, r.y - 96 + i * 13, r.w, 96 - i * 13 + 6);
  }

  private lava(g: G, r: Rect, t: number): void {
    const c = this.w.camera, x0 = Math.max(r.x, c.x - 20), x1 = Math.min(r.x + r.w, c.x + c.viewW + 20), drift = Math.round(t * 9);
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    for (let y = r.y + 20; y < r.y + r.h; y += 64) row(g, 'meltBody', x0, x1, y, false, -Math.round(drift * 0.5) + r.x);
    row(g, `melt_${Math.floor(t * 9) % 8}`, x0, x1, r.y - 2, false, drift + r.x);
    g.restore();
    const n = Math.ceil(r.w / 58);
    for (let i = 0; i < n; i++) { // bubbles rise, burst and spit
      const T = 1.6 + rnd(i * 5 + r.x) * 1.8, u = t / T + rnd(i + r.x), k = u % 1, x = r.x + 10 + rnd(Math.floor(u) * 13 + i * 7) * (r.w - 20), s = 1 - Math.abs(k * 2 - 0.9);
      if (k < 0.5) { const q = Math.round(2 + Math.max(0, s) * 4); F(g, '#ffb347', x - q, r.y + 2 - q * 0.5, q * 2, q); F(g, '#ffe9a6', x - q * 0.5, r.y + 1 - q * 0.5, q, 1); }
      else if (k < 0.85) for (let j = -2; j <= 2; j++) { const v = (k - 0.5) / 0.35; F(g, v < 0.6 ? '#ffe08a' : '#f5741c', x + j * 11 * v, r.y - Math.sin(v * Math.PI) * (12 + (j & 1) * 8), 2, 2); }
    }
    for (let i = 0; i < n * 2; i++) { const k = mod(t * (0.22 + rnd(i) * 0.16) + rnd(i + 9), 1); F(g, k < 0.5 ? '#ffb347' : '#c73c0e', r.x + rnd(i * 3 + r.x) * r.w + Math.sin(t * 2 + i) * 6, r.y - k * 110, 1 + (i % 3 ? 0 : 1), 1); }
  }

  // ------------------------------------------------------------------ compressors, steam

  private press(g: G, c: GameWorld['gimmicks']['crushers'][number], t: number): void {
    const s = c.spec, h = c.head, warn = c.phase === 'warn', hot = warn || c.phase === 'down', run = !s.run || this.w.gimmicks.scrap?.running, anchor = s.columnTop ?? h.y, on = Math.floor(t * 6) % 2 === 0;
    F(g, '#0b0807', h.x, anchor, h.w, h.y - anchor); F(g, '#3a2e29', h.x + 2, anchor, h.w - 4, h.y - anchor); F(g, '#8a5a44', h.x + 2, anchor, 2, h.y - anchor); F(g, '#1f1815', h.x + h.w - 8, anchor, 6, h.y - anchor);
    for (let y = anchor + 8; y < h.y - 6; y += 18) { F(g, '#1f1815', h.x + 6, y, h.w - 14, 3); F(g, '#5a463c', h.x + 6, y + 3, h.w - 14, 1); }
    for (const x of [h.x + 12, h.x + h.w - 22]) { F(g, '#0b0807', x, anchor, 11, h.y - anchor); F(g, '#8b959b', x + 1, anchor, 8, h.y - anchor); F(g, '#dfe6e8', x + 3, anchor, 2, h.y - anchor); F(g, '#0b0807', x - 2, h.y - 8, 15, 8); F(g, '#6b5a52', x - 1, h.y - 7, 13, 7); }
    if (warn && run) { // exactly what it will strike
      F(g, `rgba(255,50,30,${on ? 0.16 : 0.09})`, h.x, h.y + h.h, h.w, s.bottom - h.y - h.h); F(g, on ? '#ff5a3c' : '#a3261a', h.x, s.bottom - 3, h.w, 3);
      for (const x of [h.x, h.x + h.w - 2]) F(g, '#ff4a3c', x, s.bottom - 12, 2, 12);
    }
    F(g, '#0b0807', h.x, h.y, h.w, h.h); F(g, '#5a4036', h.x + 1, h.y + 1, h.w - 2, h.h - 2); F(g, '#c08a6a', h.x + 1, h.y + 1, h.w - 2, 1); F(g, '#8a5a44', h.x + 1, h.y + 1, 2, h.h - 2);
    F(g, '#2a1e1a', h.x + 7, h.y + 9, h.w - 14, h.h - 30); F(g, '#43312a', h.x + 9, h.y + 11, h.w - 18, h.h - 34);
    for (let k = 0; k < 3; k++) for (let j = -9; j <= 9; j++) { const lit = hot && run && Math.floor(t * 9) % 3 === k; F(g, lit ? '#ffe9a6' : hot && run ? '#ff5a3c' : '#6b5a52', h.x + h.w / 2 + j, h.y + 22 + k * 11 - Math.abs(j) * 0.6, 1, 3); }
    hazard(g, h.x + 1, h.y + h.h - 13, h.w - 2, 9, 16, '#e2b03a', '#1b1614'); F(g, '#dfe6e8', h.x, h.y + h.h - 3, h.w, 2); F(g, '#8b959b', h.x, h.y + h.h - 1, h.w, 1);
    F(g, hot && run ? (on ? '#ff5a3c' : '#7c1d08') : '#5be08a', h.x + h.w / 2 - 5, h.y + 4, 10, 3);
    if (c.phase === 'hold' && run) {
      if (c.k < 0.6) sparks(g, h.x + h.w / 2, s.bottom - 2, t, 16, -1.57, 1.5, 190, 61);
      for (const d of [-1, 1]) for (let i = 0; i < 6; i++) F(g, i % 2 ? 'rgba(170,140,120,0.5)' : 'rgba(110,90,78,0.55)', h.x + h.w / 2 + d * (h.w / 2 + 4 + i * 7 * (0.4 + c.k)), s.bottom - 5 - Math.sin(c.k * 3) * (3 + i * 2), 9 - i, 4);
    }
  }

  private steam(g: G, e: GameWorld['gimmicks']['emitters'][number], b: Rect, time: number, t: number): void {
    const ph = cyclePhase(e.cycle, time), up = e.dir === 'up' || e.dir === 'down', on = Math.floor(t * 8) % 2 === 0, hot = ph.phase !== 'off';
    if (up) { const y = e.dir === 'up' ? e.y - 5 : e.y; F(g, '#0b0807', e.x - 18, y - 1, 36, 7); F(g, '#6b5a52', e.x - 17, y, 34, 5); F(g, '#c6b5a6', e.x - 17, y, 34, 1); for (let u = -13; u < 14; u += 6) F(g, hot ? '#ff8a3c' : '#1b1614', e.x + u, y + 1, 3, 3); }
    else { const x = e.dir === 'right' ? e.x : e.x - 9; F(g, '#0b0807', x - 1, e.y - 18, 11, 36); F(g, '#6b5a52', x, e.y - 17, 9, 34); F(g, '#c6b5a6', x, e.y - 17, 1, 34); for (let u = -13; u < 14; u += 6) F(g, hot ? '#ff8a3c' : '#1b1614', x + 3, e.y + u, 4, 3); }
    if (ph.phase === 'warn') {
      F(g, `rgba(255,150,70,${on ? 0.13 : 0.07})`, b.x, b.y, b.w, b.h);
      for (let v = 0; v < (up ? b.h : b.w); v += 10) for (const s of [0, 1]) if (up) F(g, '#ffb070', b.x + s * (b.w - 1), b.y + v, 1, 5); else F(g, '#ffb070', b.x + v, b.y + s * (b.h - 1), 5, 1);
      puffs(g, up ? e.x : e.x + (e.dir === 'right' ? 12 : -12), up ? e.y - 4 : e.y + 6, t * 2, 26 + ph.k * 20, '235,225,215', 0.35, 5, 6);
    } else if (ph.phase === 'on') {
      const a = Math.min(1, ph.k * 6, (1 - ph.k) * 5), len = up ? b.h : b.w;
      g.save(); g.beginPath(); g.rect(b.x, b.y, b.w, b.h); g.clip();
      F(g, `rgba(240,230,220,${(0.24 * a).toFixed(3)})`, b.x, b.y, b.w, b.h);
      for (let i = 0; i < 26; i++) {
        const k = mod(t * (2.1 + rnd(i) * 1.2) + rnd(i + 40), 1), q = 5 + k * 10, d = k * len, side = (rnd(i + 80) - 0.5) * (b.w > b.h ? b.h : b.w) * (0.45 + k * 0.6);
        const x = up ? e.x + side : e.dir === 'right' ? b.x + d : b.x + b.w - d, y = up ? (e.dir === 'up' ? b.y + b.h - d : b.y + d) : e.y + side;
        F(g, `rgba(255,250,244,${(a * (0.62 - k * 0.42)).toFixed(3)})`, x - q, y - q * 0.7, q * 2, q * 1.4);
      }
      if (up) F(g, `rgba(255,255,255,${(0.75 * a).toFixed(3)})`, e.x - 3, b.y + b.h * 0.25, 6, b.h * 0.75); else F(g, `rgba(255,255,255,${(0.75 * a).toFixed(3)})`, e.dir === 'right' ? b.x : b.x + b.w * 0.25, e.y - 3, b.w * 0.75, 6);
      g.restore();
      F(g, `rgba(255,190,140,${(0.8 * a).toFixed(3)})`, b.x, b.y, up ? 1 : b.w, up ? b.h : 1); F(g, `rgba(255,190,140,${(0.8 * a).toFixed(3)})`, up ? b.x + b.w - 1 : b.x, up ? b.y : b.y + b.h - 1, up ? 1 : b.w, up ? b.h : 1);
    }
  }

  // ------------------------------------------------------------------ bulkheads

  private slab(g: G, x: number, y: number, w: number, h: number, H: number): void {
    if (h < 1) return;
    g.save(); g.beginPath(); g.rect(x - 1, y, w + 2, h); g.clip();
    const top = y + h - H; // it slides as one piece
    F(g, '#0b0807', x - 1, top, w + 2, H); F(g, '#5a4a40', x, top, w, H); F(g, '#d8b898', x, top, 2, H); F(g, '#2b221e', x + w - 4, top, 4, H);
    for (let v = 6; v < H - 20; v += 26) { F(g, '#2b221e', x + 4, top + v, w - 9, 18); F(g, '#6e5b4f', x + 5, top + v + 1, w - 11, 15); F(g, '#a38a78', x + 5, top + v + 1, w - 11, 1); F(g, '#2b221e', x + w / 2 - 1, top + v + 1, 2, 15); }
    hazard(g, x, top + H - 14, w, 10, 14, '#e2b03a', '#1b1614'); F(g, '#e6ddd2', x, top + H - 4, w, 2); F(g, '#0b0807', x, top + H - 2, w, 2);
    g.restore();
  }

  private door(g: G, r: Rect, k: number, last: boolean, t: number): void {
    F(g, '#0b0807', r.x - 7, r.y - 8, r.w + 14, 9); F(g, '#4a3a31', r.x - 6, r.y - 7, r.w + 12, 7); F(g, '#c08a6a', r.x - 6, r.y - 7, r.w + 12, 1);
    this.slab(g, r.x, r.y, r.w, Math.round(r.h * (1 - k)), r.h);
    F(g, '#0b0807', r.x + r.w / 2 - 9, r.y - 6, 18, 5); F(g, last && k < 1 ? '#ff4a3c' : k > 0.5 ? '#5be08a' : '#e2b03a', r.x + r.w / 2 - 8, r.y - 5, 16, 3);
    if (last) { warnLamp(g, r.x - 18, r.y + 18, t, k < 1 ? 1 : 0.4); if (k < 0.5) { const y = r.y + r.h * 0.45; F(g, '#0b0807', r.x + 6, y - 14, r.w - 12, 28); F(g, '#3c0a0c', r.x + 8, y - 12, r.w - 16, 24); F(g, '#ff4a3c', r.x + 12, y - 1, r.w - 24, 2); glow(g, r.x + r.w / 2, y, 44, '255,60,40', 0.24, 4); } }
  }

  // ------------------------------------------------------------------ SCRAP CRUSHER (명세 10)

  private crates(g: G): void {
    const s = this.w.gimmicks.scrap;
    if (!s) return;
    for (const c of s.crates) {
      const b = c.solid, x = c.prevX + (b.x - c.prevX) * this.alpha, y = c.prevY + (b.y - c.prevY) * this.alpha;
      if (!c.live) { if (s.state === 'idle' && this.seen(c.spec.x, c.spec.y - c.spec.h, c.spec.w, c.spec.h)) this.crate(g, c.spec.look, c.spec.x, c.spec.y - c.spec.h, c.spec.w); continue; }
      if (this.seen(x, y, b.w, b.h)) this.crate(g, c.spec.look, x, y, b.w);
    }
  }
  private crate(g: G, look: string | undefined, x: number, y: number, w: number): void { put(g, look === 'wreck' ? 'bale' : look === 'drum' ? 'drum' : w > 44 ? 'crate48x48' : 'crate40x40', x, y); F(g, '#ffe8c0', x + 1, y, w - 2, 1); }

  /** The last bulkhead comes down while she runs for it: lamps along the frame, a red line where it will land. */
  private exitGate(g: G, t: number): void {
    const s = this.w.gimmicks.scrap;
    if (!s) return;
    const r = s.spec.exit;
    if (!this.seen(r.x - 60, r.y - 30, r.w + 120, r.h + 60)) return;
    F(g, '#0b0807', r.x - 9, r.y - 10, r.w + 18, 11); F(g, '#4a3a31', r.x - 8, r.y - 9, r.w + 16, 9); hazard(g, r.x - 8, r.y - 4, r.w + 16, 4, 12, '#e2b03a', '#1b1614');
    this.slab(g, r.x, r.y, r.w, r.h * s.gate, r.h);
    if (s.closing && s.gate < 1) { F(g, Math.floor(t * 4) % 2 ? '#ff5a3c' : '#8a2214', r.x, r.y + r.h - 3, r.w, 3); warnLamp(g, r.x - 14, r.y + 12, t * 1.6); warnLamp(g, r.x + r.w + 14, r.y + 12, t * 1.6 + 1); }
    else if (s.state !== 'clear') cone(g, r.x + r.w + 26, r.y + 10, 8, 50, r.h - 12, '91,224,138', 0.22, 5); // the way out is lit green
  }

  /** The machine that fills the line from floor to ceiling, its blades exactly at the front that kills. */
  private crusher(g: G, t: number): void {
    const s = this.w.gimmicks.scrap;
    if (!s || (s.state !== 'run' && s.state !== 'ready') || s.front < 0) return;
    const front = s.front - s.prevFront < 200 ? s.prevFront + (s.front - s.prevFront) * this.alpha : s.front, floor = s.spec.exit.y + s.spec.exit.h, top = floor - 272;
    if (!this.seen(front - 400, top, 420, 272, 0)) return;
    const awake = s.state === 'run' ? 1 : Math.min(1, s.awake / 1.2), T = t * (0.4 + awake * 0.6), jog = Math.round(Math.sin(t * 31) * awake), R = 66;
    const bx = Math.round(front - 44 - fw('crusherBody')) + jog;
    F(g, '#0e0a09', bx - 460, top, 470, 272); for (let x = bx - 460; x < bx; x += 58) { F(g, '#33241d', x + 2, top, 54, 272); F(g, '#5a4032', x + 2, top, 1, 272); }
    // behind the shell: the wheel of the drum on the floor
    put(g, 'crusherBody', bx, top);
    const hot = 0.6 + 0.4 * Math.sin(t * 5);
    glow(g, front - 30, floor - 60, 90, '255,90,30', 0.3 * hot * awake, 5);
    F(g, `rgba(255,74,50,${(0.55 + 0.4 * hot).toFixed(2)})`, bx + 222, top + 44 + Math.round(Math.sin(t * 2.4) * 8), 26, 4);
    // the toothed drum that takes things up from the belt, then the three saws, tips on the front
    cel(g, 'maw', -T * 26, 6, front - 43, floor - 43);
    for (const [dy, dx, v] of [[R + 2, 0, 1], [R * 2 + 14, -26, -1], [R * 3 - 6, 0, 1]] as const) {
      F(g, '#0b0807', front - R + dx - 60, top + dy - 7, 62, 14); F(g, '#6b4a34', front - R + dx - 60, top + dy - 5, 60, 10); F(g, '#c08a6a', front - R + dx - 60, top + dy - 5, 60, 1);
      cel(g, 'bigSaw', v * T * 38, 6, front - R + dx, top + dy);
      if (awake > 0.3) for (let i = 0; i < 3; i++) { const a = v * T * 11 + i * 2.1; g.strokeStyle = 'rgba(255,240,225,0.28)'; g.lineWidth = 2; g.beginPath(); g.arc(front - R + dx, top + dy, R * 0.86, a, a + 0.75); g.stroke(); } // the turning smears
    }
    if (awake > 0.3) {
      sparks(g, front - 14, floor - 4, t, 26, -0.75, 0.75, 260, 71); sparks(g, front - 12, top + 4, t, 12, 1.0, 0.7, 200, 77);
      for (let i = 0; i < 16; i++) { const k = mod(t * (1.3 + rnd(i) * 0.7) + rnd(i + 3), 1), a = -1.2 + rnd(i + 11) * 1.1, v = 130 + rnd(i + 21) * 140; F(g, i % 3 ? '#8a5a3c' : '#8b959b', front - 34 + Math.cos(a) * v * k * 0.6, floor - 44 + Math.sin(a) * v * k * 0.8 + 210 * k * k, 4 - (i % 3), 3); } // chewed scrap
      puffs(g, front - 90, top + 60, t * 1.3, 60, '120,96,84', 0.3, 6, 16, -30);
    }
    for (const x of [bx + 40, bx + 150]) warnLamp(g, x, top + 14, t * 1.5 + x);
    // wrecks being pulled in
    const u = mod(t * 0.55, 1); if (awake > 0.5 && u < 0.5) { g.save(); g.translate(Math.round(front - 20 - u * 60), Math.round(floor - 40 - u * 30)); g.rotate(-0.6 - u * 2.4); put(g, 'wreckA', -40, -20, false, 0, 0, Math.min(70, fw('wreckA')), fh('wreckA')); g.restore(); }
  }

  /** Over the whole screen while the line runs (명세 10.6): the left edge reddens and darkens the nearer it is. Screen space. */
  drawDanger(g: G, vw: number, vh: number, t: number): void {
    const s = this.w.gimmicks.scrap;
    if (!s || (s.state !== 'run' && s.state !== 'ready')) return;
    const d = s.state === 'run' ? s.danger : 0.15, a = (0.08 + d * 0.2) * (0.86 + 0.14 * Math.sin(t * (3 + d * 3))), W = 90 + d * 120;
    for (let i = 0; i < 9; i++) F(g, `rgba(200,26,12,${(a / 5).toFixed(4)})`, 0, 0, Math.round((W * (9 - i)) / 9), vh);
    F(g, `rgba(120,10,6,${(a * 0.22).toFixed(4)})`, 0, 0, vw, vh);
    if (d > 0.5) for (let i = 0; i < 3; i++) { F(g, `rgba(255,70,40,${((d - 0.5) * 0.5).toFixed(3)})`, 0, i, vw, 1); F(g, `rgba(255,70,40,${((d - 0.5) * 0.5).toFixed(3)})`, 0, vh - 1 - i, vw, 1); }
  }
}
