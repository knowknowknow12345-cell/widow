import type { GameWorld } from '../../core/GameWorld';
import { ACID, Bio, GLAND, NORMAL, SENSOR, TENTACLE, type BioCore, type BioGate, type Cell, type Gland, type Patch, type Pulse, type Sensor, type Tentacle, type Tissue } from '../../gimmicks/Bio';
import type { Rect } from '../../gimmicks/GimmickData';
import { FONT_BOLD } from '../Fonts';
import { F, glow, hash, line, mod, type G } from '../cheonhang/HarborDraw';
import { HANG, bh, bw, put, tile } from './BiolabDraw';

type View = { x: number; y: number; w: number; h: number };

/**
 * The living obstacles of STAGE 04 (gimmicks/Bio): state in, picture out. What is about to hurt says so in the same
 * way everywhere: it swells, pales and shows where it will reach; what is only scenery is much darker (BiolabScenery).
 */
export class BioPainter {
  private v: View = { x: 0, y: 0, w: 0, h: 0 };
  constructor(private w: GameWorld) {}

  private seen(x: number, y: number, w: number, h: number): boolean { const v = this.v; return x < v.x + v.w && x + w > v.x && y < v.y + v.h && y + h > v.y; }

  /** Behind the actors. */
  draw(g: G, v: View, t: number): void {
    this.v = v;
    const b = this.w.gimmicks.bio;
    for (const s of b.sensors) this.sensor(g, s, t);
    for (const c of b.cells) this.cell(g, c, t);
    for (const d of this.w.gimmicks.doors.values()) if (d.spec.look) this.door(g, d.spec.id, d.spec.rect, d.k, d.open);
    for (const q of b.gates) this.gate(g, q, t);
    for (const q of b.pulses) this.pulse(g, q, t);
    for (const o of b.tissues) this.tissue(g, o, t);
    for (const c of b.cores) this.core(g, c, t);
    for (const s of b.glands) this.gland(g, s, t);
    for (const r of this.w.gimmicks.records) if (this.seen(r.x - 30, r.y - 60, 60, 64)) this.record(g, r.x, r.y, r.taken, t);
  }
  /** Over the actors: what reaches out for her, and what burns on the ground. */
  drawFront(g: G, v: View, t: number): void {
    this.v = v;
    const b = this.w.gimmicks.bio;
    for (const s of b.tentacles) this.tentacle(g, s, t);
    for (const p of b.patches) this.patch(g, p, t);
  }

  // ---- 수축하는 조직: a seam in the wall swells, then the wall comes
  private tissue(g: G, o: Tissue, t: number): void {
    const s = o.spec, r = s.rect, full = Bio.tissueRect(s, 1);
    if (!this.seen(full.x - 24, full.y - 24, full.w + 48, full.h + 48)) return;
    const upright = s.dir === 'up' || s.dir === 'down', L = upright ? r.w : r.h, d = s.size * o.k, warn = o.phase === 'warn' ? o.t : 0;
    g.save();
    // local frame: the surface lies along x (0..L), growth goes to -y
    if (s.dir === 'up') g.translate(r.x, r.y);
    else if (s.dir === 'down') { g.translate(r.x + r.w, r.y + r.h); g.rotate(Math.PI); }
    else if (s.dir === 'right') { g.translate(r.x + r.w, r.y); g.rotate(Math.PI / 2); }
    else { g.translate(r.x, r.y + r.h); g.rotate(-Math.PI / 2); }
    if (warn > 0 || o.phase === 'grow') { // how far it will come
      const a = o.phase === 'grow' ? 0.22 * (1 - o.t) : 0.1 + 0.16 * warn;
      g.fillStyle = `rgba(255,70,60,${a.toFixed(3)})`; g.fillRect(0, -s.size, L, s.size);
      g.fillStyle = `rgba(255,160,130,${Math.min(0.9, a * 3).toFixed(3)})`;
      for (let x = 2; x < L - 4; x += 9) g.fillRect(x, -s.size, 5, 1);
      for (let y = 4; y < s.size; y += 9) { g.fillRect(0, -y, 1, 5); g.fillRect(L - 1, -y, 1, 5); }
    }
    if (d > 1) {
      if (o.soft) g.globalAlpha = 0.55;
      g.save(); g.beginPath(); g.rect(0, -d - 26, L, d + 40); g.clip();
      tile(g, 'fill', 0, -d + 6, L, d + 8, Math.round(hash(r.x, r.y) * 90), 0);
      F(g, 'rgba(23,6,11,0.55)', 0, -d, 2, d + 8); F(g, 'rgba(23,6,11,0.55)', L - 2, -d, 2, d + 8);
      tile(g, 'lip', 0, -d - 22, L, bh('lip'), Math.round(hash(r.y, r.x) * 90));
      g.restore();
      g.globalAlpha = 1;
      line(g, '#17060b', 0, -d, 0, 0, 2); line(g, '#17060b', L, -d, L, 0, 2);
    } else {
      const beat = warn > 0 ? 1 + warn * 2.2 + Math.sin(t * 26) * 0.5 : 0.5 + 0.5 * Math.sin(t * 2 + r.x), n = `seam_${Math.max(0, Math.min(3, Math.floor(beat)))}`;
      tile(g, n, 0, -bh(n) + 4, L, bh(n), Math.round(hash(r.x, 7) * 90));
    }
    g.restore();
  }

  // ---- 촉수
  private tentacle(g: G, o: Tentacle, t: number): void {
    const s = o.spec, T = TENTACLE, R = s.reach + 20;
    if (!this.seen(s.x - R, s.y - R, R * 2, R * 2)) return;
    const n = NORMAL[s.dir], wind = o.state === 'windup' ? Math.min(1, o.t / s.windup) : 0, lock = o.state === 'windup' && o.t >= s.windup - T.lock;
    if (wind > 0) { // the way it will strike
      const dx = Math.cos(o.aim), dy = Math.sin(o.aim);
      g.fillStyle = lock ? 'rgba(255,236,214,0.9)' : `rgba(255,82,70,${(0.25 + 0.5 * wind).toFixed(2)})`;
      for (let l = 26; l < s.reach; l += 10) g.fillRect(Math.round(s.x + dx * l) - 1, Math.round(s.y + dy * l) - 1, lock ? 3 : 2, lock ? 3 : 2);
    }
    if (o.state !== 'curled' && o.len > 3) {
      const len = o.len, amp = o.state === 'out' || o.state === 'stay' ? 2.5 : o.state === 'windup' ? 8 + wind * 5 : o.state === 'back' ? 13 * o.t / T.back : 7;
      const dx = Math.cos(o.aim), dy = Math.sin(o.aim), k = Math.max(4, Math.ceil(len / 4.2)), px = -dy, py = dx, speed = o.state === 'windup' ? 15 : 3.4;
      let hx = 0, hy = 0;
      const at = (u: number): [number, number] => { // it leaves the wall straight, then turns to where it wants to go
        const e = u * len, b = Math.max(0, 1 - e / 26), wave = Math.sin(u * Math.PI * 2 + t * speed + s.x) * amp * Math.sin(u * Math.PI) * (o.state === 'windup' ? 1.2 : 1);
        return [s.x + dx * e * (1 - b * 0.6) + n.x * e * b * 0.6 + px * wave, s.y + dy * e * (1 - b * 0.6) + n.y * e * b * 0.6 + py * wave];
      };
      for (let i = 0; i <= k; i++) {
        const u = i / k, r = Math.round(9.4 - u * 5 + (o.state === 'windup' ? wind * 1.6 : 0)), [x, y] = at(u), q = Math.max(3, Math.min(11, r)), c = `${i % 3 === 1 ? 'sucker' : 'ring'}_${q}`;
        put(g, c, x - bw(c) / 2, y - bh(c) / 2);
        if (i === k - 1) { hx = x; hy = y; }
      }
      const [ex, ey] = at(1), a = o.state === 'out' || o.state === 'stay' || lock ? o.aim : Math.atan2(ey - hy, ex - hx);
      g.save(); g.translate(Math.round(ex), Math.round(ey)); g.rotate(a); put(g, lock || o.state === 'out' ? 'tip_1' : 'tip_0', -22, -13); g.restore();
    }
    const open = o.state === 'curled' ? 0 : o.state === 'windup' ? 2 : 1, c = `socket_${open}`;
    g.save(); g.translate(Math.round(s.x), Math.round(s.y)); g.rotate(HANG[s.dir]); put(g, c, -32, -6); g.restore();
  }

  // ---- 감지막
  private sensor(g: G, o: Sensor, t: number): void {
    const r = o.spec.rect;
    if (!this.seen(r.x - SENSOR.near, r.y, r.w + SENSOR.near * 2, r.h)) return;
    const on = o.t !== null, k = on ? Math.min(1, o.t! / o.spec.delay) : 0, cx = r.x + r.w / 2;
    g.fillStyle = on ? `rgba(255,70,60,${(0.14 + 0.1 * k).toFixed(3)})` : 'rgba(190,230,218,0.10)'; g.fillRect(r.x, r.y, r.w, r.h);
    for (let i = 0; i < 7; i++) { // threads from ceiling to floor, breathing sideways; excited ones shiver
      const x0 = r.x + ((i + 0.5) / 7) * r.w;
      g.fillStyle = on ? (i % 2 ? '#ff8a74' : '#ffd0c0') : i % 2 ? 'rgba(156,196,184,0.7)' : 'rgba(214,242,230,0.5)';
      for (let y = 0; y < r.h; y += 4) { const u = y / r.h, sway = Math.sin(u * 5 + t * (on ? 30 : 1.4) + i) * (on ? 2 : 2.6) * Math.sin(u * Math.PI); g.fillRect(Math.round(x0 + sway), r.y + y, 1, 4); }
    }
    for (let y = 14; y < r.h - 6; y += 22) { const q = Math.sin(t * 2 + y) * 0.5 + 0.5; F(g, on ? '#fff0e0' : `rgba(228,255,240,${(0.35 + 0.45 * q).toFixed(2)})`, cx - 2 + Math.sin(y * 1.7) * 9, r.y + y, 3, 3); }
    for (const [y, d] of [[r.y, 0], [r.y + r.h, Math.PI]] as const) { g.save(); g.translate(Math.round(cx), Math.round(y)); g.rotate(d); put(g, 'socket_0', -32, -8); g.restore(); }
    if (on && !o.fired) glow(g, cx, r.y + r.h / 2, 70, '255,70,60', 0.12 + 0.1 * k, 4);
  }

  // ---- 분비 기관, 부식액
  private gland(g: G, o: Gland, t: number): void {
    const s = o.spec;
    if (!this.seen(s.x - 200, s.y - 200, 400, 420)) return;
    if (o.swell > 0.05) { // where the drop will go
      const a = (s.aim * Math.PI) / 180, vx = Math.cos(a) * s.speed, vy = Math.sin(a) * s.speed;
      g.fillStyle = o.swell > 0.8 ? 'rgba(228,255,176,0.9)' : `rgba(164,220,98,${(0.2 + 0.5 * o.swell).toFixed(2)})`;
      for (let i = 2; i < 13; i++) { const q = i * 0.055; g.fillRect(Math.round(s.x + vx * q) - 1, Math.round(s.y + vy * q + ((s.gravity ?? 0) / 2) * q * q) - 1, 2, 2); }
    }
    const i = Math.min(3, Math.floor(o.swell * 3.99)), shake = o.swell > 0.8 ? Math.round(Math.sin(t * 40)) : 0;
    g.save(); g.translate(Math.round(s.x) + shake, Math.round(s.y)); g.rotate(HANG[s.dir]); put(g, `gland_${i}`, -32, -5); g.restore();
    if (o.swell > 0.3) glow(g, s.x + NORMAL[s.dir].x * 16, s.y + NORMAL[s.dir].y * 16, 30, '164,220,98', 0.2 * o.swell, 4);
    void GLAND;
  }
  private patch(g: G, p: Patch, t: number): void {
    if (!this.seen(p.x - 50, p.y - 50, 100, 100)) return;
    const k = p.t / ACID.life, a = Math.min(1, p.t / ACID.arm) * Math.min(1, (1 - k) * 4);
    g.save(); g.globalAlpha = Math.max(0, a); g.translate(Math.round(p.x), Math.round(p.y)); g.rotate(Math.atan2(p.n.y, p.n.x) + Math.PI / 2);
    g.scale((p.half * 2 + 4) / 64, 1); put(g, `patch_${Math.floor(t * 7) % 4}`, -32, -15);
    g.restore();
    for (let i = 0; i < 3; i++) { const u = mod(t * 0.9 + i / 3 + p.x, 1), x = p.x + (hash(i, Math.round(p.x)) - 0.5) * p.half * 1.6; g.fillStyle = `rgba(210,240,160,${(0.35 * (1 - u) * a).toFixed(3)})`; g.fillRect(Math.round(x + p.n.x * u * 26) - 2, Math.round(p.y + p.n.y * u * 26) - 2, 4, 4); }
  }

  // ---- 맥동 발판
  private pulse(g: G, o: Pulse, t: number): void {
    const s = o.spec, w = s.w <= 52 ? 48 : s.w <= 68 ? 64 : 80, stir = o.state === 'stir', x = s.x - w / 2 - 2;
    if (!this.seen(x, s.y - 10, w + 4, 60)) return;
    if (o.state === 'gone' && o.k <= 0) { // where it will be again
      const u = Math.min(1, o.t / s.gone); g.fillStyle = `rgba(227,144,128,${(0.12 + 0.3 * u).toFixed(2)})`;
      for (let i = 0; i < w; i += 8) g.fillRect(Math.round(s.x - w / 2 + i), Math.round(s.y), 4, 1);
      return;
    }
    const i = stir ? 4 + Math.min(2, Math.floor((o.t / s.stay) * 3)) : Math.floor(mod(t * 1.4 + s.x * 0.01, 1) * 4), dx = stir ? Math.round(Math.sin(t * 44) * (0.6 + 1.6 * (o.t / s.stay))) : 0;
    g.save(); g.translate(x + dx + (w + 4) / 2, s.y); g.scale(0.4 + 0.6 * o.k, Math.max(0.1, o.k)); g.globalAlpha = Math.min(1, 0.3 + o.k); put(g, `pulse${w}_${i}`, -(w + 4) / 2, -2); g.restore();
  }

  // ---- 핵, 막
  private core(g: G, c: BioCore, t: number): void {
    const s = c.spec;
    if (!this.seen(s.x - 60, s.y - 60, 120, 120)) return;
    const n = NORMAL[s.dir], cx = s.x + n.x * 14, cy = s.y + n.y * 14;
    if (!c.dead) glow(g, cx, cy, 46 + 4 * Math.sin(t * 3), '255,140,70', 0.2 + 0.08 * Math.sin(t * 3), 5);
    g.save(); g.translate(Math.round(s.x + (c.flash > 0 ? Math.sin(t * 60) * 2 : 0)), Math.round(s.y)); g.rotate(HANG[s.dir]);
    if (c.flash > 0) g.filter = 'brightness(210%)';
    put(g, c.dead ? 'core_4' : `core_${Math.floor(mod(t * (c.hp < 2 ? 2.6 : 1.3), 1) * 4)}`, -32, -4); g.filter = 'none'; g.restore();
  }
  private gate(g: G, q: BioGate, t: number): void {
    const r = q.spec.rect;
    if (!this.seen(r.x - 20, r.y - 20, r.w + 40, r.h + 40)) return;
    const tall = r.h >= r.w, L = tall ? r.h : r.w, W = tall ? r.w : r.h, half = Math.max(5, (L / 2) * (1 - q.k)), n = `membrane_${Math.floor(mod(t * 1.1, 1) * 4)}`;
    g.save();
    if (tall) g.translate(r.x + W / 2, r.y); else { g.translate(r.x, r.y + W / 2); g.rotate(-Math.PI / 2); g.scale(-1, 1); }
    // it tears in the middle and draws back to both ends
    const wide = Math.max(1, Math.round(W / 24));
    for (let k = 0; k < wide; k++) { const x = (k - (wide - 1) / 2) * 24 - 16; tile(g, n, x, 0, 32, Math.round(half), 0, k * 23); tile(g, n, x, Math.round(L - half), 32, Math.round(half), 0, Math.round(L - half) + k * 23); }
    if (q.k > 0 && q.k < 1) { F(g, '#e39080', -8, half - 1, 16, 2); F(g, '#e39080', -8, L - half - 1, 16, 2); }
    g.restore();
    const left = q.spec.cores?.filter((id) => this.w.gimmicks.bio.core(id) && !this.w.gimmicks.bio.core(id)!.dead).length ?? 0;
    if (!q.open) for (let i = 0; i < left; i++) { // one bright knot for every core it still hangs on
      const u = (i + 1) / (left + 1), x = tall ? r.x + r.w / 2 : r.x + r.w * u, y = tall ? r.y + r.h * u : r.y + r.h / 2, b = 0.5 + 0.5 * Math.sin(t * 3 + i);
      glow(g, x, y, 16, '255,140,70', 0.25 + 0.15 * b, 3); F(g, '#17060b', x - 5, y - 5, 10, 10); F(g, '#ff7a3a', x - 4, y - 4, 8, 8); F(g, '#ffd27a', x - 2, y - 2, 4, 4);
    }
  }

  // ---- 격리문
  private cell(g: G, c: Cell, t: number): void {
    const r = c.spec.rect;
    if (!this.seen(r.x - 40, r.y - 40, r.w + 80, r.h + 60)) return;
    const warn = c.state === 'warn', shake = warn ? Math.round(Math.sin(t * 50)) : 0, lamp = warn ? (mod(t * 3, 1) < 0.5 ? '#ff5a48' : '#7a1416') : c.state === 'open' ? '#e0322a' : '#4fae5c';
    if (r.h > r.w) {
      const h = Math.round(r.h * (1 - c.k)), n = 'cellDoor', x = r.x + r.w / 2 - bw(n) / 2;
      F(g, '#060a0a', r.x - 4, r.y - 6, r.w + 8, 7); F(g, '#4b635b', r.x - 3, r.y - 5, r.w + 6, 3);
      if (h > 0) put(g, n, x + shake, r.y, 0, 0, Math.max(0, bh(n) - h), bw(n), Math.min(h, bh(n)));
      F(g, '#060a0a', r.x - 1, r.y - 13, r.w + 2, 8); F(g, lamp, r.x + 2, r.y - 11, r.w - 4, 4);
      g.font = FONT_BOLD; g.textAlign = 'center'; g.fillStyle = '#a6beaf'; g.fillText(c.spec.label ?? '', r.x + r.w / 2, r.y - 17);
    } else {
      const n = r.w > 100 ? 'hatch160' : 'hatch64', half = Math.round((r.w / 2) * (1 - c.k));
      put(g, n, r.x + shake, r.y - 2, 0, r.w / 2 - half, 0, half); put(g, n, r.x + r.w - half + shake, r.y - 2, 0, r.w / 2, 0, half);
      F(g, '#060a0a', r.x - 9, r.y + 7, 9, 10); F(g, lamp, r.x - 7, r.y + 9, 5, 6); F(g, '#060a0a', r.x + r.w, r.y + 7, 9, 10); F(g, lamp, r.x + r.w + 2, r.y + 9, 5, 6);
    }
    if (warn) glow(g, r.x + r.w / 2, r.y + (r.h > r.w ? 0 : r.h), 60, '255,60,46', 0.3, 4);
  }

  private door(g: G, id: string, r: Rect, k: number, open: boolean): void {
    if (!this.seen(r.x - 60, r.y - 60, r.w + 120, r.h + 80)) return;
    if (id === 'doorFinal') { put(g, 'lastDoor', r.x + r.w / 2 - 48, r.y + r.h - bh('lastDoor')); glow(g, r.x + r.w / 2, r.y + 70, 60, '224,50,42', 0.16, 5); return; }
    const n = 'door32', h = Math.round(r.h * (1 - k)), x = r.x + r.w / 2 - 16;
    F(g, '#060a0a', r.x - 6, r.y - 7, r.w + 12, 8); F(g, '#4b635b', r.x - 5, r.y - 6, r.w + 10, 3); F(g, open ? '#4fae5c' : '#e0a23e', r.x + r.w / 2 - 8, r.y - 4, 16, 3);
    F(g, '#060a0a', r.x - 5, r.y, 5, r.h); F(g, '#33463f', r.x - 4, r.y, 3, r.h); F(g, '#060a0a', r.x + r.w, r.y, 5, r.h); F(g, '#33463f', r.x + r.w + 1, r.y, 3, r.h);
    if (h > 0) put(g, n, x, r.y, 0, 0, bh(n) - h, 32, h);
  }

  private record(g: G, x: number, y: number, read: boolean, t: number): void {
    put(g, 'recordStand', x - 17, y - 46);
    if (!read) glow(g, x + 2, y - 36, 26 + 2 * Math.sin(t * 3), '214,242,230', 0.22, 4);
  }
}
