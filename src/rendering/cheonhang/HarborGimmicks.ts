import type { GameWorld } from '../../core/GameWorld';
import type { SpikesSpec } from '../../gimmicks/GimmickData';
import type { BlockState, ContainerState } from '../../gimmicks/MovingSolids';
import { AT_ITEM, LEVER_HEIGHT } from '../../gimmicks/GimmickData';
import { FONT, FONT_BOLD } from '../Fonts';
import { drawAtItem } from '../PartIcons';
import { drawChMark } from '../CheonhangMark';
import { F, blit, glow, hasArt, hash, hazard, line, mod, type G } from './HarborDraw';

const RUST_FIRST = ['rust', 'navy', 'grey', 'teal'];

/**
 * The working parts of the harbour (명세 18, 19, 33, 40): spikes, falling and travelling containers, levers,
 * gates, cargo papers. What can kill is drawn exactly where it kills: bright metal with a dark outline for
 * the spikes, a red area on the ground under a container for as long as it hangs there about to fall.
 */
export class HarborGimmicks {
  /** Render interpolation for this frame. */
  alpha = 1;
  private rows = new Map<string, HTMLCanvasElement>();

  constructor(private w: GameWorld) {}

  private seen(x: number, y: number, w: number, h: number, m = 24): boolean {
    const c = this.w.camera;
    return x < c.x + c.viewW + m && x + w > c.x - m && y < c.y + c.viewH + m && y + h > c.y - m;
  }

  /** Under the actors. */
  draw(g: G, t: number): void {
    const gs = this.w.gimmicks;
    for (const c of gs.solids.containers) this.container(g, c, t);
    for (const b of gs.solids.blocks) this.block(g, b, t);
    for (const d of gs.doors.values()) if (d.spec.look && this.seen(d.spec.rect.x - 30, d.spec.rect.y - 40, d.spec.rect.w + 60, d.spec.rect.h + 60)) this.door(g, d.spec.id, d.spec.rect, d.spec.look, d.k, t);
    for (const l of gs.levers.list) if (this.seen(l.spec.x - 60, l.spec.y - 100, 120, 160)) this.lever(g, l.spec.x, l.spec.y, l.k, l.on, l.spec.look === 'valve', l.spec.label, t);
    for (const r of gs.records) if (!r.taken && this.seen(r.x - 20, r.y - 50, 40, 50)) this.record(g, r.x, r.y, t);
    for (const i of gs.atItems) if (!i.taken && this.seen(i.x - 50, i.y - 90, 100, 100)) drawAtItem(g, i.item, i.x, i.y - AT_ITEM.lift, t);
  }

  // ------------------------------------------------------------------ spikes

  /** After the actors and the water in front of them, so nothing ever covers the points. */
  drawSpikes(g: G, t: number): void {
    for (const { spec } of this.w.gimmicks.spikes.list) {
      const r = spec.rect;
      if (!this.seen(r.x, r.y, r.w, r.h, 4)) continue;
      let c = this.rows.get(spec.id);
      if (!c) this.rows.set(spec.id, (c = spikeRow(spec)));
      g.drawImage(c, r.x - 1, r.y - 1);
      // a glint runs along the points
      const flat = spec.dir === 'up' || spec.dir === 'down', len = flat ? r.w : r.h, k = mod(t * 150 + hash(r.x, r.y) * 900, len + 520);
      if (k < len - 4) {
        const px = flat ? r.x + k : spec.dir === 'left' ? r.x + 1 : r.x + r.w - 5, py = flat ? (spec.dir === 'up' ? r.y + 1 : r.y + r.h - 5) : r.y + k;
        F(g, 'rgba(255,255,255,0.9)', px + (flat ? 0 : 1), py + (flat ? 1 : 0), flat ? 2 : 3, flat ? 3 : 2);
      }
    }
  }

  // ------------------------------------------------------------------ containers

  /** Trolley on its rail, the cables down to the load. */
  private rigging(g: G, rail: number, x: number, w: number, top: number, look: string): void {
    const cx = x + w / 2;
    for (const o of [-12, 11]) { line(g, '#070b13', cx + o - 1, rail + 20, cx + o - 1, top - 6, 3); line(g, '#93a9ba', cx + o, rail + 20, cx + o, top - 6); }
    blit(g, 'trolley', cx - 37, rail - 4);
    if (look !== 'lift') { const n = [96, 128, 160, 192].filter((v) => v <= w).pop() ?? 96; blit(g, `spreader${n}`, cx - n / 2, top - 11); }
  }

  private rail(g: G, x0: number, x1: number, y: number): void {
    if (!this.seen(x0, y - 10, x1 - x0, 24)) return;
    F(g, '#070b13', x0, y - 9, x1 - x0, 12); F(g, '#233852', x0, y - 8, x1 - x0, 10); F(g, '#6b8aa6', x0, y - 8, x1 - x0, 1); F(g, '#14233a', x0, y - 1, x1 - x0, 3);
    for (let x = x0 + mod(-x0, 32); x < x1; x += 32) { F(g, '#0e1a2a', x, y - 6, 12, 4); F(g, '#466583', x + 20, y - 4, 2, 2); }
  }

  private container(g: G, c: ContainerState, t: number): void {
    const s = c.spec, y = Math.round(c.prevY + (c.solid.y - c.prevY) * this.alpha), rail = s.rail ?? s.top - s.h - 160;
    if (!this.seen(s.x - 60, rail - 12, s.w + 120, s.bottom - rail + 20)) return;
    this.rail(g, s.x - 48, s.x + s.w + 48, rail);
    const land = this.w.gimmicks.solids.landing(c), bottom = y + s.h, warn = c.phase === 'warn', on = Math.floor(t * (warn && c.k > 0.6 ? 14 : 8)) % 2 === 0;
    if (land) {
      const x = s.x, w = s.w, floor = s.bottom;
      // the whole way down is marked, as wide as the container
      F(g, `rgba(255,44,52,${on ? 0.2 : 0.12})`, x, bottom, w, floor - bottom);
      for (const e of [x, x + w - 2]) for (let yy = bottom + mod(t * 90, 16); yy < floor - 4; yy += 16) F(g, 'rgba(255,96,84,0.75)', e, yy, 2, 9);
      F(g, on ? '#ff4a48' : '#a81f2c', x, floor - 5, w, 5); F(g, '#ffd2c0', x, floor - 5, w, 1);
      for (let i = 0; i < w; i += 16) F(g, '#2a0a10', x + i + 6, floor - 4, 6, 4);
      if (warn) for (const ax of [w * 0.25, w * 0.5, w * 0.75]) for (let j = 0; j < 3; j++) {
        const yy = floor - 58 + j * 14 + mod(t * 26, 14);
        for (let i = 0; i < 6; i++) F(g, `rgba(255,120,90,${0.85 - Math.abs(j - 1) * 0.3})`, x + ax - 7 + i, yy + i, 14 - i * 2, 2);
      }
    }
    if (c.phase !== 'stay' && c.phase !== 'fall') this.rigging(g, rail, s.x, s.w, y, 'container');
    else blit(g, 'trolley', s.x + s.w / 2 - 37, rail - 4);
    const paint = s.cycle ? RUST_FIRST[Math.floor(hash(s.x, 3) * 2.99) % 3] : 'teal';
    this.box(g, s.x, y, s.w, s.h, paint);
    // warning lamps on its lower corners
    const lit = warn || c.phase === 'fall';
    for (const x of [s.x + 2, s.x + s.w - 8]) { F(g, '#0a0c12', x - 1, bottom - 8, 8, 6); F(g, lit && on ? '#ff5a50' : lit ? '#7a1a24' : '#5c4a1c', x, bottom - 7, 6, 4); if (lit && on) glow(g, x + 3, bottom - 5, 14, '255,70,60', 0.5, 3); }
  }

  private box(g: G, x: number, y: number, w: number, h: number, paint: string): void {
    for (const p of [paint, ...RUST_FIRST]) if (hasArt(`box_${w}x${h}_${p}`)) { blit(g, `box_${w}x${h}_${p}`, x, y); return; }
    F(g, '#1f6a74', x, y, w, h);
  }

  private block(g: G, b: BlockState, t: number): void {
    const s = b.spec, rail = s.rail, xs = s.path.map((p) => p.x), x0 = Math.min(...xs), x1 = Math.max(...xs) + s.w;
    const x = Math.round(b.prevX + (b.solid.x - b.prevX) * this.alpha), y = Math.round(b.prevY + (b.solid.y - b.prevY) * this.alpha);
    if (rail !== undefined) {
      this.rail(g, x0 - 48, x1 + 48, rail);
      if (this.seen(x, rail - 10, s.w, y - rail + s.h + 20)) this.rigging(g, rail, x, s.w, y, s.look ?? 'container');
    }
    if (!this.seen(x, y, s.w, s.h)) return;
    if (s.look === 'lift') {
      const p0 = Math.min(...s.path.map((p) => p.y)), p1 = Math.max(...s.path.map((p) => p.y)) + s.h; // guide rails
      for (const o of [-8, s.w + 2]) { F(g, '#0a0f18', x + o - 1, p0 - 30, 8, p1 - p0 + 60); F(g, '#33506e', x + o, p0 - 30, 6, p1 - p0 + 60); for (let yy = p0 - 26; yy < p1 + 26; yy += 10) F(g, '#7f9bb5', x + o + 2, yy, 2, 4); }
      blit(g, 'lift_96x48', x, y);
    } else this.box(g, x, y, s.w, s.h, ['teal', 'navy', 'rust'][Math.floor(hash(x0, s.w) * 3)]);
    // she may hang under it: cold lamps along the lower edge
    const k = 0.7 + 0.3 * Math.sin(t * 3);
    for (let i = 14; i < s.w - 16; i += 24) { F(g, '#0c2a30', x + i - 1, y + s.h - 4, 11, 4); F(g, `rgba(143,240,230,${(0.6 + 0.4 * k).toFixed(2)})`, x + i, y + s.h - 3, 9, 2); F(g, `rgba(120,240,228,${(0.12 * k).toFixed(2)})`, x + i - 1, y + s.h, 11, 6); }
  }

  // ------------------------------------------------------------------ devices

  private lever(g: G, x: number, y: number, k: number, on: boolean, valve: boolean, label: string, t: number): void {
    const floor = y + LEVER_HEIGHT, blink = Math.floor(t * 3) % 2 === 0, lamp = on ? '#7ff0e0' : blink ? '#ffb765' : '#7a4a1c';
    F(g, '#0a0f18', x - 7, y + 14, 14, floor - y - 14); F(g, '#33475b', x - 6, y + 14, 12, floor - y - 14); F(g, '#6b859f', x - 6, y + 14, 2, floor - y - 14);
    F(g, '#0a0f18', x - 14, floor - 6, 28, 6); F(g, '#46596c', x - 13, floor - 5, 26, 5);
    if (valve) {
      F(g, '#0a0f18', x - 9, y - 9, 18, 26); F(g, '#3a4f62', x - 8, y - 8, 16, 24);
      const a = k * Math.PI * 1.5, rim = on ? '#4a8a88' : '#d8503a';
      g.lineWidth = 6; g.strokeStyle = '#0a0f18'; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 3; g.strokeStyle = rim; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 3; i++) { const b = a + (i * Math.PI) / 3; line(g, rim, x - Math.cos(b) * 13, y - Math.sin(b) * 13, x + Math.cos(b) * 13, y + Math.sin(b) * 13, 2); }
      F(g, '#dfe9ee', x - 2, y - 2, 4, 4);
      F(g, lamp, x - 3, y + 18, 6, 4);
    } else {
      F(g, '#0a0f18', x - 15, y - 17, 30, 34); F(g, '#c98a2e', x - 14, y - 16, 28, 32); F(g, '#f2c055', x - 14, y - 16, 28, 1); F(g, '#7c5a1c', x - 14, y + 12, 28, 4);
      F(g, '#14181f', x - 4, y - 11, 8, 22);
      const a = -0.75 + k * 1.5, hx = x + 7 + Math.cos(a) * 3, hy = y + Math.sin(a) * 15;
      line(g, '#0a0f18', x - 1, y - 1, hx - 1, hy - 1, 5); line(g, '#c3d3dd', x, y, hx, hy, 3);
      F(g, '#0a0f18', hx - 5, hy - 5, 12, 11); F(g, on ? '#4fc0b4' : '#e0403a', hx - 4, hy - 4, 10, 9); F(g, on ? '#c8fff4' : '#ff9a86', hx - 3, hy - 3, 6, 2);
      F(g, '#0a0f18', x - 12, y - 13, 7, 6); F(g, lamp, x - 11, y - 12, 5, 4);
    }
    if (!on) glow(g, x, y, 30, '255,180,100', blink ? 0.22 : 0.12, 4);
    const p = this.w.player, near = Math.abs(p.cx - x) < 130 && Math.abs(p.cy - y) < 110;
    if (on || !near) return;
    g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'left';
    const tw = Math.ceil(g.measureText(label).width), W = tw + 34, bx = Math.round(x - W / 2), by = floor - 128; // over her head when she stands at it
    F(g, 'rgba(6,10,18,0.86)', bx, by, W, 20); F(g, '#ffb765', bx, by, W, 1);
    F(g, '#0a0812', bx + 5, by + 3, 16, 15); F(g, '#e9e3f5', bx + 5, by + 3, 16, 13); F(g, '#b9b0cc', bx + 5, by + 14, 16, 2);
    g.font = FONT_BOLD; g.fillStyle = '#1a1424'; g.textAlign = 'center'; g.fillText('X', bx + 13, by + 3);
    g.font = FONT; g.textAlign = 'left'; g.fillStyle = '#f3e6cf'; g.fillText(label, bx + 27, by + 4);
    g.textBaseline = 'alphabetic';
  }

  private door(g: G, id: string, r: { x: number; y: number; w: number; h: number }, look: 'shutter' | 'sluice' | 'bulkhead', k: number, t: number): void {
    const open = this.w.gimmicks.door(id)?.open, h = Math.round(r.h * (1 - k)), boss = id === 'bossDoor';
    g.save(); g.beginPath(); g.rect(r.x - 40, r.y - 40, r.w + 80, r.h + 60); g.clip();
    // slots in the wall above and in the ground
    F(g, '#070b13', r.x - 4, r.y - 5, r.w + 8, 6); F(g, '#070b13', r.x - 4, r.y + r.h - 1, r.w + 8, 3);
    if (h > 0) {
      const top = r.y, b = top + h; // it goes up into its housing: the lower edge moves
      if (look === 'shutter') {
        F(g, '#0a0f18', r.x, top, r.w, h); F(g, '#5d7284', r.x + 1, top, r.w - 2, h);
        for (let y = b - 8; y > top - 8; y -= 8) { F(g, '#8ea3b4', r.x + 1, Math.max(top, y), r.w - 2, 1); F(g, '#33465a', r.x + 1, Math.max(top, y + 5), r.w - 2, 3); }
        F(g, '#22303d', r.x + 1, b - 9, r.w - 2, 9); hazard(g, r.x + 1, b - 7, r.w - 2, 5, 10);
      } else if (look === 'sluice') {
        F(g, '#070f14', r.x - 2, top, r.w + 4, h); F(g, '#2c5a62', r.x, top, r.w, h); F(g, '#8ecccb', r.x, top, 2, h); F(g, '#163840', r.x + r.w - 8, top, 8, h);
        for (let y = b - 34; y > top - 34; y -= 34) { F(g, '#10292f', r.x + 5, Math.max(top, y), r.w - 14, 22); F(g, '#4f8f94', r.x + 5, Math.max(top, y), r.w - 14, 1); for (const u of [3, r.w - 6]) F(g, '#a9dcd8', r.x + u, y + 27, 3, 3); }
        hazard(g, r.x, b - 8, r.w, 8, 12);
      } else {
        const [c, hi, lo] = boss ? ['#35506e', '#a9c6dc', '#1a2c44'] : ['#4a5c6c', '#a2b7c7', '#26343f'];
        F(g, '#070b13', r.x - 2, top, r.w + 4, h); F(g, c, r.x, top, r.w, h); F(g, hi, r.x, top, 2, h); F(g, lo, r.x + r.w - 7, top, 7, h);
        for (let y = b - 30; y > top - 30; y -= 30) { F(g, lo, r.x + 5, Math.max(top, y), r.w - 14, 20); F(g, hi, r.x + 5, Math.max(top, y), r.w - 14, 1); F(g, '#c3d3dd', r.x + 2, y + 24, 3, 3); F(g, '#c3d3dd', r.x + r.w - 6, y + 24, 3, 3); }
        F(g, '#0a0f18', r.x + 6, b - r.h * 0.5 - 8, r.w - 13, 16); F(g, '#c79d2e', r.x + 8, b - r.h * 0.5 - 6, r.w - 17, 4); F(g, '#7c5a1c', r.x + 8, b - r.h * 0.5 + 1, r.w - 17, 4);
        hazard(g, r.x, b - 7, r.w, 7, 12);
        if (boss) { F(g, '#0b1728', r.x + 5, top + 16, r.w - 11, 26); drawChMark(g, r.x + r.w / 2 - 1, top + 29, 1, '#9fdcd8', '#4fb0b4'); }
      }
    }
    // frame and lamp
    for (const x of [r.x - 9, r.x + r.w + 1]) { F(g, '#0a0f18', x, r.y - 14, 8, 15); F(g, '#46596c', x + 1, r.y - 13, 6, 13); }
    F(g, '#0a0f18', r.x - 9, r.y - 18, r.w + 18, 14); F(g, '#33475b', r.x - 8, r.y - 17, r.w + 16, 12); F(g, '#8ba1b4', r.x - 8, r.y - 17, r.w + 16, 1);
    const blink = Math.floor(t * 2) % 2 === 0, lamp = open ? '#7ff0e0' : boss ? (blink ? '#ff5a50' : '#8a1e28') : '#ff7a4a';
    F(g, '#070b13', r.x + r.w / 2 - 6, r.y - 14, 12, 7); F(g, lamp, r.x + r.w / 2 - 5, r.y - 13, 10, 5);
    glow(g, r.x + r.w / 2, r.y - 10, 20, open ? '120,240,228' : '255,90,60', 0.28, 4);
    g.restore();
  }

  /** Cargo paper on a clip, waiting to be read. */
  private record(g: G, x: number, y: number, t: number): void {
    const by = Math.round(y - 26 + Math.sin(t * 2.4 + x) * 2);
    glow(g, x, by, 26, '255,226,170', 0.3 + 0.1 * Math.sin(t * 4), 4);
    F(g, '#1a130e', x - 9, by - 12, 18, 24); F(g, '#6a5442', x - 8, by - 11, 16, 22); F(g, '#e8e2cf', x - 6, by - 8, 12, 17);
    F(g, '#a9b3bd', x - 4, by - 13, 8, 5); F(g, '#1f6f78', x - 4, by - 6, 4, 3);
    for (let i = 0; i < 4; i++) F(g, '#7d7a6c', x - 4, by - 1 + i * 2, i === 3 ? 5 : 8, 1);
    for (let i = 0; i < 3; i++) { const k = mod(t * 0.6 + i / 3, 1); F(g, `rgba(255,240,205,${(1 - k).toFixed(2)})`, x + Math.sin(i * 2.2 + t) * 11, by + 8 - k * 30, 1, 2); }
  }
}

/** One row of spikes, drawn once: bright faces, dark outline, a warning strip along the plate they sit on. */
export function spikeRow(s: SpikesSpec): HTMLCanvasElement {
  const { w, h } = s.rect, flat = s.dir === 'up' || s.dir === 'down', len = flat ? w : h, deep = flat ? h : w;
  const c = document.createElement('canvas');
  c.width = w + 2; c.height = h + 2;
  const g = c.getContext('2d')!;
  // drawn pointing up in a (len x deep) box, then turned
  g.translate(1, 1);
  if (s.dir === 'down') { g.translate(0, h); g.scale(1, -1); }
  if (s.dir === 'left') g.transform(0, 1, 1, 0, 0, 0);
  if (s.dir === 'right') { g.translate(w, 0); g.scale(-1, 1); g.transform(0, 1, 1, 0, 0, 0); }
  const n = Math.max(1, Math.round(len / 9)), plate = 4, tall = deep - plate;
  const put = (col: string, x: number, y: number, ww: number, hh: number): void => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  for (const pass of [0, 1]) for (let i = 0; i < n; i++) {
    const x0 = Math.round((i * len) / n), x1 = Math.round(((i + 1) * len) / n), cx = (x0 + x1) / 2, half = (x1 - x0) / 2;
    for (let j = 0; j < tall; j++) {
      const r = 0.6 + (half - 0.6) * (j / tall), a = Math.round(cx - r), b = Math.max(a + 1, Math.round(cx + r));
      if (!pass) { put('#070a12', a - 1, j - 1, b - a + 2, 3); continue; }
      const m = Math.max(a + 1, Math.round(cx + r * 0.1));
      put('#f2f8fc', a, j, m - a, 1); if (b > m) put('#8fa3b5', m, j, b - m, 1);
      if (j > 4 && b - m > 1) put('#5f7488', b - 1, j, 1, 1);
    }
  }
  put('#070a12', -1, tall - 1, len + 2, plate + 2); put('#33424f', 0, tall, len, plate); put('#a9bccb', 0, tall, len, 1);
  for (let i = 0; i < len; i += 12) put('#d8a92e', i, tall + 2, Math.min(6, len - i), 2);
  return c;
}

