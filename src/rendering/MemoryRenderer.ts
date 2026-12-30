import { loadArt } from './ArtLoader';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { GameWorld } from '../core/GameWorld';
import { MEMORY_CAPTION, MemoryDirector, WEAVE } from '../story/MemoryDirector';
import { MEMORIES_TEXT, PLACE_INFO, type PlaceId } from '../story/MemoriesText';
import { MEMORY_SCENES, MEMORY_STAGE, groundAt, type MemoryLayer, type MemoryScene, type MemoryThing } from '../stages/MemoryStages';
import { MemoryPeopleRenderer, disturbPlace } from './MemoryPeopleRenderer';
import { FONT, FONT_BOLD } from './Fonts';
import { drawChoiceBox, type FrameFn } from './HideoutUiRenderer';
import { drawWeaponIcon } from './WeaponIcons';

const URLS = import.meta.glob('../../assets/memories/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cache = new Map<string, HTMLImageElement>();
/** A picture of a place (`backgrounds/sky.png`, `thumbnail.png`). */
export function memoryImage(place: PlaceId, src: string): HTMLImageElement {
  const key = `${place}/${src}`;
  let im = cache.get(key);
  if (!im) { im = new Image(); const url = URLS[`../../assets/memories/${key}`]; if (url) void loadArt(im, url); cache.set(key, im); }
  return im;
}
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** The three places: painted layers with parallax, things that move, and the living parts drawn here (water, light, leaves). */
export class MemoryRenderer {
  private id: PlaceId;
  private s: MemoryScene;
  private d: MemoryDirector | null;
  private cx = 0; private cy = 0;
  readonly people: MemoryPeopleRenderer | null;

  constructor(w: GameWorld) {
    this.id = w.stage.id!.slice(MEMORY_STAGE.length) as PlaceId;
    this.s = MEMORY_SCENES[this.id];
    this.d = w.director instanceof MemoryDirector ? w.director : null;
    for (const p of [...this.s.layers, ...this.s.things]) memoryImage(this.id, p.src);
    this.people = this.d && new MemoryPeopleRenderer(this.d, () => (this.id === 'breakwater' ? memoryImage('breakwater', 'objects/chair.png') : null));
  }

  private get now(): number { return performance.now() / 1000; }
  /** How far up the mountain she is: the night goes as she climbs. */
  private get dawn(): number { const d = this.d; return this.id === 'mountain_observatory' && d ? d.light ?? clamp((d.w.player.cx - 160) / 1240) : 1; }

  drawBackground(g: CanvasRenderingContext2D, cx: number, cy: number): void {
    this.cx = cx; this.cy = cy;
    g.fillStyle = '#0b0f1a'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    for (const l of this.s.layers) {
      if (l.front) continue;
      this.layer(g, l);
      if (l.id === 'sea') this.water(g);
      for (const t of this.s.things) if (t.after === l.id) this.thing(g, t);
    }
    this.labels(g);
    if (this.id === 'shooting_range') this.rangeLight(g);
    const d = this.d;
    if (!d || !this.people) return;
    this.people.draw(g, cx, cy, this.now);
    // the past lies over the place, not over her
    if (d.recall > 0) this.grade(g, d.recall);
    disturbPlace(g, d.recall, d.phase === 'recall' ? d.glitch : 0, this.now);
    this.people.drawPast(g, cx, cy, this.now);
  }

  drawMarkers(): void { /* none */ }
  drawTerrain(): void { /* painted */ }

  /** Over her: near things, air, and the light of the hour. */
  drawFront(g: CanvasRenderingContext2D): void {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.id === 'mountain_observatory') this.mountainAir(g);
    else if (this.id === 'breakwater') this.pierAir(g);
    else this.dust(g);
    for (const l of this.s.layers) if (l.front) this.layer(g, l);
    if (this.id === 'mountain_observatory') {
      const k = 1 - this.dawn;
      if (k > 0) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = k; g.fillStyle = '#7683bd'; g.fillRect(0, 0, VIEW_W, VIEW_H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    }
    g.restore();
  }

  drawOverlay(g: CanvasRenderingContext2D): void {
    const d = this.d;
    if (!d) return;
    if (d.recall > 0) this.past(g, d.recall);
  }

  // ------------------------------------------------------------------ parts of the picture

  private layer(g: CanvasRenderingContext2D, l: MemoryLayer): void {
    const im = memoryImage(this.id, l.src);
    if (!ready(im)) return;
    const y = Math.round(l.y - this.cy * l.f);
    if (l.drift === undefined) { g.drawImage(im, Math.round(-this.cx * l.f), y); return; }
    // clouds and mist go round
    let x = (-this.cx * l.f + this.now * l.drift) % l.w;
    if (x > 0) x -= l.w;
    for (x = Math.round(x); x < VIEW_W; x += l.w) g.drawImage(im, x, y);
  }

  private thing(g: CanvasRenderingContext2D, t: MemoryThing): void {
    const im = memoryImage(this.id, t.src);
    if (!ready(im)) return;
    const n = this.now, w = t.cell ?? t.w;
    let x = t.x - this.cx * t.f, y = t.y - this.cy * t.f;
    if (t.sail) x += Math.sin(n * 0.05 + t.x) * 24 * t.sail;
    if (t.bob) y += Math.sin(n * 1.1 + t.x) * t.bob;
    if (t.rise) y += t.rise[0] + (t.rise[1] - t.rise[0]) * this.dawn;
    if (x < -w - 60 || x > VIEW_W + w + 60) return;
    x = Math.round(x - w / 2); y = Math.round(y - t.h);
    if (t.cell) {
      const cells = Math.floor(t.w / t.cell), i = Math.floor(n * (t.spin ?? 9)) % cells;
      g.drawImage(im, i * t.cell, 0, t.cell, t.h, x, y, t.cell, t.h);
      return;
    }
    if (t.sway) { // wind: the higher the row the farther, whole pixels
      const a = (Math.sin(n * 0.9 + t.x * 0.01) + 0.5 * Math.sin(n * 2.1 + t.x * 0.03)) * t.sway, step = 6;
      for (let r = 0; r < t.h; r += step) { const h = Math.min(step, t.h - r); g.drawImage(im, 0, r, t.w, h, x + Math.round(a * (1 - r / t.h) + Math.sin(n * 2.6 + r * 0.12) * 0.5), y + r, t.w, h); }
      return;
    }
    if (t.swing) x += Math.round(Math.sin(n * 0.8 + t.x) * t.swing * 0.6);
    g.drawImage(im, x, y);
    if (t.light) this.lamp(g, t, x, y);
  }

  private lamp(g: CanvasRenderingContext2D, t: MemoryThing, x: number, y: number): void {
    if (this.id !== 'breakwater') return;
    const lx = x + t.w / 2 + t.light![0], ly = y + t.h + t.light![1], k = 0.85 + 0.15 * Math.sin(this.now * 1.7 + t.x);
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [r, a] of [[34, 0.05], [22, 0.08], [11, 0.16]]) { g.fillStyle = `rgba(255,196,120,${a * k})`; g.beginPath(); g.arc(lx, ly, r, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }

  private labels(g: CanvasRenderingContext2D): void {
    g.textAlign = 'center'; g.textBaseline = 'top';
    for (const l of this.s.labels) { g.font = l.bold ? FONT_BOLD : FONT; g.fillStyle = l.c; g.fillText(l.text, Math.round(l.x - this.cx), Math.round(l.y - this.cy)); }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  }

  // ------------------------------------------------------------------ shooting range

  private rangeLight(g: CanvasRenderingContext2D): void {
    const n = this.now;
    for (const t of this.s.things) {
      if (t.id !== 'lamp' && !t.id.startsWith('lamp')) continue;
      const x = Math.round(t.x - this.cx), y = Math.round(t.y - 6);
      if (x < -120 || x > VIEW_W + 120) continue;
      // one tired tube: it dips now and then, softly
      const dip = t.flicker ? clamp(Math.sin(n * 0.7) * 6 - 5) * (0.5 + 0.5 * Math.sin(n * 9)) : 0;
      const c = t.warm ? '255,190,130' : '190,226,250', a = 0.085 * (1 - dip);
      const l = g.createLinearGradient(0, y, 0, 300);
      l.addColorStop(0, `rgba(${c},${a * 2})`); l.addColorStop(1, `rgba(${c},0)`);
      g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = l;
      g.beginPath(); g.moveTo(x - 42, y); g.lineTo(x + 42, y); g.lineTo(x + 78, 300); g.lineTo(x - 78, 300); g.fill();
      g.restore();
      if (dip > 0) { g.fillStyle = `rgba(20,28,44,${dip * 0.6})`; g.fillRect(x - 42, y - 2, 84, 4); }
    }
  }

  private dust(g: CanvasRenderingContext2D): void {
    for (let i = 0; i < 26; i++) {
      const x = ((rnd(i) * 900 + this.now * (3 + rnd(i + 50) * 5) - this.cx * 1.05) % 700 + 700) % 700 - 30, y = 70 + ((rnd(i + 90) * 220 + this.now * (2 + rnd(i + 7) * 3)) % 220);
      g.fillStyle = `rgba(214,236,250,${0.1 + 0.16 * (0.5 + 0.5 * Math.sin(this.now * 0.8 + i))})`; g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  // ------------------------------------------------------------------ breakwater

  /** The sea lives: rows of short lights that come and go, wider towards us, and the road of the sun. */
  private water(g: CanvasRenderingContext2D): void {
    const n = this.now, hor = this.s.horizon ?? 196, sun = this.sunX;
    for (let y = hor + 2; y < 300; y += y < hor + 24 ? 2 : 3) {
      const k = (y - hor) / 104, f = 0.12 + k * 0.6, len = 3 + k * 16, row = Math.floor(y);
      for (let i = 0; i < 26; i++) {
        const seed = row * 31 + i, a = Math.sin(n * (0.7 + rnd(seed) * 0.9) + rnd(seed + 9) * 6.3);
        if (a < 0.2) continue;
        const x = ((rnd(seed + 3) * 760 - this.cx * f + n * (4 + k * 10)) % 760 + 760) % 760 - 60;
        g.fillStyle = rnd(seed + 5) < 0.55 ? `rgba(255,178,150,${0.34 * a * (1 - k * 0.5)})` : `rgba(24,34,78,${0.4 * a})`;
        g.fillRect(Math.round(x), y, Math.round(len * (0.5 + rnd(seed + 1))), 1);
      }
      for (let i = 0; i < 7; i++) { // sparkle under the sun
        const seed = row * 17 + i, a = Math.sin(n * (1.6 + rnd(seed) * 2) + rnd(seed + 2) * 6.3);
        if (a < 0) continue;
        const half = 7 + k * 58, x = sun + (rnd(seed + 4) * 2 - 1) * half;
        g.fillStyle = `rgba(255,${222 + Math.floor(20 * a)},170,${(0.35 + 0.6 * a) * (1 - k * 0.45)})`;
        g.fillRect(Math.round(x), y, Math.round(2 + k * 11 * rnd(seed + 6)), 1);
      }
    }
  }

  /** Where the painted sun stands on the screen. */
  private get sunX(): number { return 420 - this.cx * this.s.layers[0].f; }

  private pierAir(g: CanvasRenderingContext2D): void {
    const n = this.now;
    // gulls far out
    for (let i = 0; i < 7; i++) {
      const x = ((rnd(i) * 900 + n * (9 + rnd(i + 3) * 9) * (i % 3 ? 1 : -1) - this.cx * 0.12) % 760 + 760) % 760 - 60, y = 62 + rnd(i + 8) * 90 + Math.sin(n * 0.6 + i) * 8;
      const up = Math.sin(n * (5 + rnd(i + 1) * 2) + i) * (Math.sin(n * 0.5 + i * 2) > 0 ? 1 : 0.15), s = i % 2 ? 2 : 3;
      g.fillStyle = i % 2 ? '#5a4668' : '#fff0e0';
      const px = Math.round(x), py = Math.round(y), h = Math.round(up * s);
      g.fillRect(px, py, 2, 1);
      for (const side of [-1, 1]) for (let q = 1; q <= s; q++) g.fillRect(px + (side < 0 ? -q : q + 1), py - Math.round(h * q / s), 1, 1);
    }
    // the rod left in its holder, the line in the wind
    const r = this.s.rod;
    if (r) {
      const x0 = r[0] - this.cx, y0 = r[1] - this.cy, bend = Math.sin(n * 1.3) * 1.5, tx = x0 + 54, ty = y0 - 58 + bend;
      if (x0 < VIEW_W + 40) {
        let p: [number, number] = [x0, y0];
        for (let i = 1; i <= 16; i++) { const u = i / 16, q: [number, number] = [x0 + 54 * u, y0 - 58 * Math.sin(u * Math.PI / 2) + bend * u]; line(g, p, q, i < 5 ? '#2a1c22' : '#5a3a34', i < 6 ? 3 : 2); line(g, p, q, i < 5 ? '#c98a58' : '#e8b080', 1); p = q; }
        for (let i = 0; i < 24; i++) { const u = i / 24; g.fillStyle = 'rgba(255,236,214,0.7)'; g.fillRect(Math.round(tx + u * 40 + Math.sin(u * Math.PI) * (6 + 3 * Math.sin(n * 0.9))), Math.round(ty + u * 90), 1, 2); }
      }
    }
    // spray over the edge when a wave comes in
    const beat = (n * 0.23) % 1;
    if (beat < 0.3) for (let i = 0; i < 26; i++) {
      const u = beat / 0.3, wx = Math.floor(n * 0.23) * 311 % 900 + 760 + rnd(i) * 120, up = 10 + rnd(i + 4) * 34;
      g.fillStyle = `rgba(255,232,220,${0.7 * (1 - u)})`; g.fillRect(Math.round(wx - this.cx + (rnd(i + 2) - 0.5) * 30 * u), Math.round(318 - this.cy - up * 4 * u * (1 - u)), 1 + (i % 3 ? 0 : 1), 1);
    }
  }

  // ------------------------------------------------------------------ mountain

  private mountainAir(g: CanvasRenderingContext2D): void {
    const n = this.now;
    for (let i = 0; i < 22; i++) { // leaves
      const v = 14 + rnd(i) * 20, x = ((rnd(i + 2) * 900 + n * v - this.cx * 1.05) % 720 + 720) % 720 - 40, y = ((rnd(i + 6) * 460 + n * (9 + rnd(i + 1) * 10) - this.cy * 1.05) % 400 + 400) % 400 - 20;
      g.fillStyle = ['#7f9f4a', '#d9bd5c', '#c98a4e'][i % 3]; const flat = Math.sin(n * 4 + i) > 0;
      g.fillRect(Math.round(x), Math.round(y + Math.sin(n * 2 + i) * 4), flat ? 3 : 2, flat ? 1 : 2);
    }
    for (let i = 0; i < 30; i++) { // motes in the light
      const x = ((rnd(i + 20) * 800 + n * 5 * (rnd(i) - 0.3) - this.cx * 0.9) % 680 + 680) % 680 - 20, y = ((rnd(i + 40) * 400 - n * (4 + rnd(i + 3) * 5) - this.cy * 0.9) % 380 + 380) % 380 - 10;
      const a = (0.2 + 0.5 * this.dawn) * (0.5 + 0.5 * Math.sin(n * 1.4 + i * 2));
      g.fillStyle = `rgba(255,226,160,${a})`; g.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
  }

  // ------------------------------------------------------------------ the past

  /** Warm: an old picture of the same place. */
  private grade(g: CanvasRenderingContext2D, k: number): void {
    g.save();
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = 0.6 * k; g.fillStyle = '#ffb45e'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.16 * k; g.fillStyle = '#ff9a5a'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.restore();
  }

  /** Soft dark edges and two dark bands. */
  private past(g: CanvasRenderingContext2D, k: number): void {
    g.save();
    g.globalAlpha = k;
    const v = g.createRadialGradient(VIEW_W / 2, VIEW_H / 2, 150, VIEW_W / 2, VIEW_H / 2, 390);
    v.addColorStop(0, 'rgba(40,14,20,0)'); v.addColorStop(1, 'rgba(40,14,20,0.6)');
    g.fillStyle = v; g.fillRect(0, 0, VIEW_W, VIEW_H);
    for (let i = 0; i < 24; i++) { const x = (rnd(i) * 700 + this.now * 7) % 700 - 30, y = (rnd(i + 5) * 380 - this.now * 6 % 380 + 380) % 380; g.fillStyle = `rgba(255,220,160,${0.5 * (0.5 + 0.5 * Math.sin(this.now + i))})`; g.fillRect(Math.round(x), Math.round(y), 2, 2); }
    g.fillStyle = '#000'; const h = Math.round(22 * k); g.fillRect(0, 0, VIEW_W, h); g.fillRect(0, VIEW_H - h, VIEW_W, h);
    g.restore();
  }
}

function line(g: CanvasRenderingContext2D, a: [number, number], b: [number, number], c: string, w: number): void {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))));
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(a[0] + (b[0] - a[0]) * i / n - (w - 1) / 2), Math.round(a[1] + (b[1] - a[1]) * i / n - (w - 1) / 2), w, w);
}

// -------------------------------------------------------------------- UI in the world

/** Prompt at the spot in reach, the arrow over the main spot, the threads that gather around her. */
export function drawMemoryWorld(g: CanvasRenderingContext2D, d: MemoryDirector, now: number, px: number, py: number): void {
  const bob = Math.sin(now * 4);
  if (d.gather !== null) {
    const k = clamp(d.gather / WEAVE), fade = d.phase === 'card' ? clamp(1 - d.t / 0.5) : 1;
    for (let i = 0; i < 16 && fade > 0; i++) {
      const born = i / 16 * 0.55, u = clamp((k - born) / 0.45);
      if (u <= 0) continue;
      const a0 = i * 2.4 + now * 0.5, dir = i % 2 ? 1 : -1;
      for (let q = 0; q < 90; q++) {
        const s = q / 90; if (s > u) break;
        const r = 130 * (1 - s) ** 1.3 + 15 + 5 * Math.sin(now * 2 + i), a = a0 + dir * s * 3.6;
        const x = px + Math.cos(a) * r, y = py + Math.sin(a) * r * 0.86;
        g.fillStyle = `rgba(255,${s > 0.9 ? 214 : 79 + Math.floor(s * 90)},${168 + Math.floor(s * 50)},${(0.4 + 0.6 * s) * fade})`;
        g.fillRect(Math.round(x), Math.round(y), 1 + (s > 0.6 ? 1 : 0), 1);
      }
    }
    // the shape they take, row by row, in front of her
    const form = clamp((k - 0.55) / 0.45), ix = px + d.w.player.facing * 34, iy = py - 14;
    if (form > 0 && fade > 0) {
      g.save(); g.globalAlpha = fade; g.beginPath();
      for (let r = 0; r < 28; r += 2) { const w = 28 * clamp(form * 1.8 - rnd(r) * 0.8); if (w > 0) g.rect(r % 4 ? ix - 14 : ix + 14 - w, iy - 14 + r, w, 2); }
      g.clip(); drawWeaponIcon(g, PLACE_INFO[d.id].icon, ix, iy, 1); g.restore();
    }
  }
  if (d.phase !== 'free') return;
  const goal = d.goal, s = d.spot;
  if (goal && s?.id !== goal.id) {
    const x = goal.x, y = Math.round(groundAt(d.place, x) - 118 + bob * 3);
    g.fillStyle = '#1a0a16'; for (let i = 0; i < 7; i++) g.fillRect(x - 7 + i, y + i, 15 - i * 2, 2);
    g.fillStyle = '#ff4fa8'; for (let i = 0; i < 6; i++) g.fillRect(x - 5 + i, y + i, 11 - i * 2, 1);
  }
  if (!s) return;
  const label = `— ${d.labelOf(s)}`;
  g.font = FONT;
  const w = Math.ceil(g.measureText(label).width) + 32, x = Math.round(Math.max(d.w.camera.x + 6, s.x - w / 2)), y = Math.round(groundAt(d.place, s.x) - (s.up ?? 124) + bob * 1.5);
  g.fillStyle = 'rgba(14,10,24,0.88)'; g.fillRect(x, y, w, 20);
  g.fillStyle = '#ff4fa8'; g.fillRect(x, y, w, 1); g.fillRect(x, y + 19, w, 1);
  g.fillStyle = '#f3e6cf'; g.fillRect(x + 5, y + 3, 14, 14);
  g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = FONT_BOLD; g.fillStyle = '#1a1424'; g.fillText('Z', x + 12, y + 11);
  g.font = FONT; g.textAlign = 'left'; g.fillStyle = '#f3e6cf'; g.fillText(label, x + 24, y + 11);
  g.textBaseline = 'alphabetic';
}

/** The way out of a place: a thread runs across the picture. */
export function drawCrossing(g: CanvasRenderingContext2D, t: number, seconds: number): void {
  const k = clamp(t / seconds), x1 = k * 1.35 * VIEW_W;
  for (let x = 0; x < Math.min(VIEW_W, x1); x += 1) {
    const y = VIEW_H / 2 + Math.sin(x * 0.012 + 0.6) * 26 + Math.sin(x * 0.05 + t * 5) * 3 * (1 - k), near = clamp(1 - (x1 - x) / 260);
    g.fillStyle = `rgba(255,79,168,${0.35 + 0.65 * near})`; g.fillRect(x, Math.round(y), 1, 2);
    if (near > 0.4) { g.fillStyle = `rgba(255,214,236,${near})`; g.fillRect(x, Math.round(y), 1, 1); }
  }
}

/** Screen UI: caption, the card of what is hers now, the question at the way out. */
export function drawMemoryUi(g: CanvasRenderingContext2D, d: MemoryDirector, now: number, frame: FrameFn, wrap: (g: CanvasRenderingContext2D, t: string, w: number) => string[]): void {
  const info = PLACE_INFO[d.id];
  if (d.phase === 'ask') drawChoiceBox(g, frame, MEMORIES_TEXT.leaveAsk, MEMORIES_TEXT.leaveOptions, d.choice);
  if (d.phase === 'leaving') drawCrossing(g, d.t, 0.75);
  if (d.phase === 'recall') {
    if (d.echo) drawEcho(g, d.echo);
    if (d.skip.visible) drawSkip(g, d.skip.k);
  }
  if (d.phase === 'card') drawCard(g, d.id, d.t, now, wrap);
  const a = d.time < MEMORY_CAPTION + 1 ? d.captionAlpha : 0;
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = FONT; const w = Math.max(140, Math.ceil(g.measureText(info.en).width) + 40), y = 84;
  g.fillStyle = 'rgba(8,6,16,0.82)'; g.fillRect(VIEW_W / 2 - w / 2, y - 18, w, 44);
  g.fillStyle = '#ff8cc6'; g.fillText(info.en, VIEW_W / 2, y + 18);
  g.font = FONT_BOLD; g.fillStyle = '#f3e6cf'; g.fillText(info.name, VIEW_W / 2, y);
  g.fillStyle = '#ff4fa8'; g.fillRect(Math.round(VIEW_W / 2 - w / 2), y + 5, Math.round(w * clamp((d.time - 0.9) / 0.8)), 1);
  g.restore();
}

/** His words once more, far away: they come and go in the middle of the picture. */
function drawEcho(g: CanvasRenderingContext2D, e: { text: string; t: number; seconds: number }): void {
  g.save();
  g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const n = e.text.length, y = 334, w = g.measureText(e.text).width;
  g.textAlign = 'left';
  let x = Math.round(VIEW_W / 2 - w / 2);
  for (let i = 0; i < n; i++) {
    const at = i / n * e.seconds * 0.55, a = clamp((e.t - at) / 0.6) * clamp((e.seconds - e.t) / 1) * 0.85, c = e.text[i];
    g.globalAlpha = a * 0.6; g.fillStyle = '#120a1c'; g.fillText(c, x + 1, y + 1);
    g.globalAlpha = a; g.fillStyle = '#f6dfe9'; g.fillText(c, x, y);
    x += Math.round(g.measureText(c).width);
  }
  g.restore();
}

function drawSkip(g: CanvasRenderingContext2D, k: number): void {
  g.save();
  g.font = FONT; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
  g.globalAlpha = 0.7; g.fillStyle = '#e9e3f5'; g.fillText(MEMORIES_TEXT.skip, VIEW_W - 12, 15);
  const w = 88; g.globalAlpha = 0.35; g.fillRect(VIEW_W - 12 - w, 18, w, 1); g.globalAlpha = 1; g.fillStyle = '#ff4fa8'; g.fillRect(VIEW_W - 12 - w, 18, Math.round(w * clamp(k)), 1);
  g.restore();
}

/** NEW WEAPON / NEW TECHNIQUE: threads come in from the edges and weave the shape, then the words. */
function drawCard(g: CanvasRenderingContext2D, id: PlaceId, t: number, now: number, wrap: (g: CanvasRenderingContext2D, t: string, w: number) => string[]): void {
  const info = PLACE_INFO[id], cx = VIEW_W / 2, iy = 124;
  g.save();
  g.fillStyle = `rgba(7,6,14,${0.86 * clamp(t / 0.35)})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  const weave = clamp(t / 1.3);
  for (let i = 0; i < 30; i++) { // from all sides into the icon
    const a = i / 30 * Math.PI * 2 + rnd(i) * 0.3, r0 = 400, tx = cx + (rnd(i + 3) - 0.5) * 70, ty = iy + (rnd(i + 9) - 0.5) * 50, x0 = cx + Math.cos(a) * r0, y0 = iy + Math.sin(a) * r0 * 0.7;
    const u1 = clamp(weave * 1.5 - rnd(i + 5) * 0.5), tail = clamp((t - 1.1) / 1.2) * 0.72;
    for (let q = Math.floor(tail * 260); q < 260 * u1; q++) {
      const u = q / 260, bend = Math.sin(u * Math.PI) * (rnd(i + 7) - 0.5) * 120 + Math.sin(u * 14 + now * 1.6 + i) * 3 * (1 - u);
      g.fillStyle = `rgba(255,${79 + Math.floor(u * 90)},${168 + Math.floor(u * 40)},${0.12 + 0.55 * u})`;
      g.fillRect(Math.round(x0 + (tx - x0) * u + Math.sin(a) * bend), Math.round(y0 + (ty - y0) * u - Math.cos(a) * bend * 0.6), 1, 1);
    }
  }
  // the shape fills row by row of threads
  const k = 4, h = 28 * k, form = clamp((t - 0.55) / 0.9);
  if (form > 0) {
    g.save(); g.beginPath();
    for (let r = 0; r < h; r += 4) { const w = 28 * k * clamp(form * 1.8 - rnd(r) * 0.8); if (w > 0) g.rect(r % 8 ? cx - 14 * k : cx + 14 * k - w, iy - 14 * k + r, w, 4); }
    g.clip(); drawWeaponIcon(g, info.icon, cx, iy, k); g.restore();
  }
  const show = (at: number) => clamp((t - at) / 0.3);
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.globalAlpha = show(0.2); g.font = FONT; g.fillStyle = '#9a8eae'; g.fillText(MEMORIES_TEXT.title, cx, 34);
  g.font = FONT_BOLD; g.fillStyle = '#ff4fa8'; g.fillText(info.head, cx, 52);
  g.globalAlpha = show(1.2); g.fillStyle = '#ffffff'; g.fillText(info.ability, cx, 208);
  g.font = FONT; g.fillStyle = '#ff8cc6'; g.fillText(info.code, cx, 225);
  g.fillStyle = '#ff4fa8'; const lw = Math.round(200 * show(1.2)); g.fillRect(cx - lw / 2, 233, lw, 1);
  g.globalAlpha = show(1.4); g.fillStyle = '#d8cde2'; info.effect.split('\n').flatMap((t) => wrap(g, t, 470)).forEach((s, i) => g.fillText(s, cx, 252 + i * 16));
  const cw = Math.ceil(g.measureText(info.command).width), lab = Math.ceil(g.measureText(MEMORIES_TEXT.command).width), total = cw + lab + 14, x0 = Math.round(cx - total / 2);
  g.textAlign = 'left'; g.fillStyle = '#ff8cc6'; g.fillText(MEMORIES_TEXT.command, x0, 294); g.fillStyle = '#f3e6cf'; g.fillText(info.command, x0 + lab + 14, 294);
  g.globalAlpha = show(1.8) * (0.75 + 0.25 * Math.sin(now * 4));
  g.fillStyle = 'rgba(255,79,168,0.2)'; g.fillRect(cx - 44, 314, 88, 22); g.strokeStyle = '#ff4fa8'; g.lineWidth = 1; g.strokeRect(cx - 43.5, 314.5, 87, 21);
  g.textAlign = 'center'; g.fillStyle = '#ffffff'; g.fillText(`Z  ${MEMORIES_TEXT.ok}`, cx, 329);
  g.restore();
}
