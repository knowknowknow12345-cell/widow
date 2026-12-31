import { loadArt } from './ArtLoader';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { MEMORY_LOOKS, MemoryActor } from '../animation/MemoryActor';
import { MEMORY_SCENES, groundAt } from '../stages/MemoryStages';
import type { MemoryDirector } from '../story/MemoryDirector';
import type { Extra, Figure } from '../story/MemoryPeople';
import { CharacterRenderer } from './CharacterRenderer';
import { paintRig } from './interlude/RigPainter';

type G = CanvasRenderingContext2D;
type P = { x: number; y: number };
const SHEETS = import.meta.glob('../../assets/characters/memories/**/parts.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const sheets = new Map<string, HTMLImageElement>();
function sheet(id: string): HTMLImageElement {
  let im = sheets.get(id);
  if (!im) { im = new Image(); const url = SHEETS[`../../assets/characters/memories/${id}/parts.png`]; if (url) void loadArt(im, url); sheets.set(id, im); }
  return im;
}
const ready = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;
/** Repeatable 0..1 per whole number. */
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => v * v * (3 - 2 * v);

function canvas(w: number, h: number): G { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; return g; }

/** One px dots along a line. */
function line(g: G, a: P, b: P, c: string, w = 1): void {
  g.fillStyle = c;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y))));
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(a.x + (b.x - a.x) * i / n - (w - 1) / 2), Math.round(a.y + (b.y - a.y) * i / n - (w - 1) / 2), w, w);
}

/** Room for one figure and what it holds: the feet stand at (FX, FY). */
const BW = 240, BH = 190, FX = 100, FY = 164;

/**
 * The people of MEMORIES: the others at the place (grey, half there, nobody looks at them twice) and he and she of then,
 * who are a disturbed picture. Widow of today is drawn elsewhere and stays as she is.
 */
export class MemoryPeopleRenderer {
  private actors = new Map<string, MemoryActor>();
  private one = canvas(BW, BH);
  private tint = canvas(BW, BH);
  /** She of then is painted the way the playable Widow is. */
  private readonly her = new CharacterRenderer();
  private last = 0;
  private dt = 0;
  /** Figures drawn in the last frame (tests / e2e). */
  drawn = 0;

  constructor(private d: MemoryDirector, private chair: () => HTMLImageElement | null) {
    for (const e of d.crew.all) sheet(MEMORY_LOOKS[e.look].sheet);
    sheet(MEMORY_LOOKS[d.past.him.fig.look].sheet);
  }

  private actor(key: string, look: string): MemoryActor {
    const k = `${key}/${look}`;
    let a = this.actors.get(k);
    if (!a) { a = new MemoryActor(look); this.actors.set(k, a); }
    return a;
  }

  /** Behind her, in front of the painted place. */
  draw(g: G, cx: number, cy: number, now: number): void {
    const d = this.d;
    this.dt = this.last ? Math.min(0.05, now - this.last) : 0;
    this.last = now;
    this.drawn = 0;
    d.crew.all.forEach((e, i) => {
      const alpha = e.def.alpha * smooth(e.seen) * (e.def.yields ? clamp((d.crowd - 0.35) / 0.65) : d.crowd);
      if (alpha < 0.02 || e.x < cx - 90 || e.x > cx + VIEW_W + 90) return; // nobody sees them: no joints are moved
      this.extra(g, e, `x${i}`, alpha, cx, cy, now);
    });
  }

  private extra(g: G, e: Extra, key: string, alpha: number, cx: number, cy: number, now: number): void {
    const y = e.def.y ?? groundAt(this.d.place, e.x), x = Math.round(e.x), o = this.clear(this.one);
    if (e.def.chair) { this.folding(o, -4); o.save(); o.globalCompositeOperation = 'source-atop'; o.globalAlpha = 0.72; o.fillStyle = '#4b4d58'; o.fillRect(0, 0, BW, BH); o.restore(); }
    if (!this.figure(o, e, this.actor(key, e.look), y, now, true, cx)) return;
    g.save();
    g.globalAlpha = alpha;
    const h = e.def.cut === undefined ? BH : Math.max(0, Math.min(BH, e.def.cut - (Math.round(y) - FY)));
    if (h > 0) g.drawImage(this.one.canvas, 0, 0, BW, h, x - FX - cx, Math.round(y) - FY - cy, BW, h);
    g.restore();
    this.drawn++;
  }

  private clear(g: G): G { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, BW, BH); return g; }
  private folding(o: G, dx: number): void { const im = this.chair(); if (im && ready(im)) o.drawImage(im, Math.round(FX + dx - im.naturalWidth / 2), FY - 2 - im.naturalHeight); }

  /** The body on its joints with what it holds, feet at (FX, FY). */
  private figure(o: G, f: Figure, a: MemoryActor, y: number, now: number, grey: boolean, cx: number): boolean {
    const im = a.her ? null : sheet(a.sheet);
    if (im && !ready(im)) return false;
    const flat = f.seat !== undefined || a.look.view === 'back' || y !== groundAt(this.d.place, f.x);
    a.update(this.dt, { clip: f.clip, u: f.u, seat: f.seat, kick: f.kick, time: now, x: f.x, y, facing: f.facing, rise: flat ? undefined : (dx) => groundAt(this.d.place, f.x + dx * f.facing) - y });
    const back = a.look.view === 'back', c = grey ? GREY : PAST;
    if (back) this.held(o, f, a, this.hand(a, f, 'Near'), this.hand(a, f, 'Far'), c); // seen from behind: it is on the far side of the body
    if (!im) { this.her.paint(a.her!, FX, FY, f.facing); o.drawImage(this.her.canvas, FX - CharacterRenderer.OX, FY - CharacterRenderer.OY); }
    const at = !im ? { nearHand: this.hand(a, f, 'Near'), farHand: this.hand(a, f, 'Far') } : paintRig(o, { texture: im, tiles: a.look.parts, scale: 1, height: a.look.height, rig: a.rig, facing: f.facing, mouth: 'Head' }, FX, FY);
    if (!back) this.held(o, f, a, at.nearHand, at.farHand, c);
    if (f.held === 'pistol') this.shot(o, f, this.hand(a, f, 'Near'), cx, y);
    return true;
  }

  private hand(a: MemoryActor, f: Figure, side: 'Near' | 'Far'): P { const b = a.rig.bone(`Hand${side}`), p = b.pointAt(b.length); return { x: FX + f.facing * p.x, y: FY + p.y }; }

  private held(o: G, f: Figure, a: MemoryActor, near: P, far: P, c: Colours): void {
    const s = f.facing;
    switch (f.held) {
      case 'rod': {
        if (a.rod === null) return;
        const bend = f.clip === 'tug' ? 13 + Math.sin(f.u * Math.PI * 2) * 5 : 3 + Math.sin(f.u * Math.PI * 2) * 0.8, L = 62;
        const at = (u: number): P => ({ x: near.x + s * Math.cos(a.rod!) * L * u, y: near.y + Math.sin(a.rod!) * L * u + bend * u * u });
        let p = at(-0.12);
        for (let i = 1; i <= 12; i++) { const q = at(i / 12); line(o, p, q, i < 4 ? c.dark : c.wood, i < 5 ? 2 : 1); p = q; }
        // the line, down past the edge into the sea
        const end: P = { x: p.x + s * (f.clip === 'tug' ? 14 : 20), y: FY + 8 };
        for (let i = 0; i < 40; i++) { const u = i / 40; o.fillStyle = c.line; o.fillRect(Math.round(p.x + (end.x - p.x) * u + s * Math.sin(u * Math.PI) * (f.clip === 'tug' ? 0 : 6)), Math.round(p.y + (end.y - p.y) * u), 1, 2); }
        break;
      }
      case 'poles': for (const h of [far, near]) { const foot = { x: h.x - s * 5, y: FY + 1 }; line(o, { x: h.x + s, y: h.y - 4 }, foot, c.steel); o.fillStyle = c.dark; o.fillRect(Math.round(h.x) - 1, Math.round(h.y) - 5, 3, 5); } break;
      case 'box': {
        const x = Math.round(near.x) - 9, y = Math.round(near.y) + 3;
        o.fillStyle = c.dark; o.fillRect(x + 6, y - 3, 7, 1); o.fillRect(x + 6, y - 3, 1, 3); o.fillRect(x + 12, y - 3, 1, 3); o.fillRect(x - 1, y - 1, 21, 14);
        o.fillStyle = c.body; o.fillRect(x, y, 19, 12); o.fillStyle = c.light; o.fillRect(x, y, 19, 2); o.fillStyle = c.dark; o.fillRect(x, y + 5, 19, 1); o.fillRect(x + 8, y + 4, 3, 3);
        line(o, { x: far.x - s * 10, y: far.y + 10 }, { x: far.x + s * 20, y: far.y - 44 }, c.dark); line(o, { x: far.x - s * 9, y: far.y + 10 }, { x: far.x + s * 21, y: far.y - 44 }, c.wood); // the rod over the shoulder
        break;
      }
      case 'bottle': {
        const x = Math.round(near.x + s), y = Math.round(near.y), tip = f.clip === 'sitDrink' && f.u > 0.2 && f.u < 0.75;
        o.fillStyle = c.dark; if (tip) { o.fillRect(x - 5, y - 5, 12, 6); o.fillStyle = c.water; o.fillRect(x - 4, y - 4, 8, 4); o.fillStyle = c.light; o.fillRect(s > 0 ? x - 6 : x + 5, y - 3, 2, 2); }
        else { o.fillRect(x - 3, y - 9, 6, 12); o.fillStyle = c.water; o.fillRect(x - 2, y - 7, 4, 9); o.fillStyle = c.light; o.fillRect(x - 2, y - 7, 1, 8); o.fillRect(x - 1, y - 10, 2, 2); }
        break;
      }
      case 'pistol': {
        const up = f.clip === 'aimBack', x = Math.round(near.x), y = Math.round(near.y);
        o.fillStyle = c.dark; if (up) { o.fillRect(x - 1, y - 6, 4, 8); o.fillStyle = c.steel; o.fillRect(x, y - 6, 2, 5); } else { o.fillRect(x - 1, y, 3, 8); o.fillStyle = c.steel; o.fillRect(x, y + 1, 1, 6); }
        break;
      }
      case 'fish': {
        const x = Math.round(near.x), y = Math.round(near.y) - 1, w = Math.round(Math.sin(f.u * 40) * 1.4);
        line(o, { x, y: y - 14 }, { x, y }, c.line);
        o.fillStyle = c.dark; o.fillRect(x - 3, y, 6, 11); o.fillRect(x - 3 + w, y + 10, 6, 4); o.fillStyle = c.fish; o.fillRect(x - 2, y + 1, 4, 9); o.fillRect(x - 2 + w, y + 11, 1, 2); o.fillRect(x + 1 + w, y + 11, 1, 2); o.fillStyle = c.light; o.fillRect(x - 2, y + 2, 1, 6); o.fillStyle = c.dark; o.fillRect(x + 1, y + 3, 1, 1);
        break;
      }
    }
  }

  /** Short light, a little smoke, and down the range a small mark. Picture only: nothing flies and nothing is hit. */
  private shot(o: G, f: Figure, h: P, cx: number, y: number): void {
    const t = f.shotAge, x = Math.round(h.x) + 1, top = Math.round(h.y) - 8;
    if (t > 1.2) return;
    if (t < 0.05) { o.fillStyle = 'rgba(255,214,140,0.75)'; o.fillRect(x - 2, top - 3, 5, 4); o.fillStyle = 'rgba(255,248,226,0.9)'; o.fillRect(x - 1, top - 2, 3, 2); }
    if (t > 0.03) for (let i = 0; i < 4; i++) { const u = t / 1.2, q = hash(f.shots * 7 + i); o.fillStyle = `rgba(206,214,226,${0.26 * (1 - u)})`; o.fillRect(Math.round(x + (q - 0.5) * 8 * (1 + u) + u * 5), Math.round(top - 2 - u * (12 + q * 10)), 2 + Math.round(u * 2), 2 + Math.round(u)); }
    const k = (t - 0.06) / 0.34;
    if (k <= 0 || k >= 1) return;
    const target = MEMORY_SCENES.shooting_range.things.filter((q) => q.id.startsWith('target')).map((q) => q.x - cx * q.f).sort((a, b) => Math.abs(a - (f.x - cx) - 6) - Math.abs(b - (f.x - cx) - 6))[0];
    const tx = Math.round(FX + target - (f.x - cx) + (hash(f.shots) - 0.5) * 12), ty = Math.round(FY - y + 146 + (hash(f.shots + 40) - 0.5) * 12);
    o.fillStyle = `rgba(255,240,214,${0.8 * (1 - k)})`; o.fillRect(tx - 1, ty - 1, 3, 3);
    for (let i = 0; i < 4; i++) { const a = hash(f.shots * 3 + i) * 6.3; o.fillRect(Math.round(tx + Math.cos(a) * 7 * k), Math.round(ty + Math.sin(a) * 5 * k + 5 * k * k), 1, 1); }
  }

  // ------------------------------------------------------------------ the past

  /** He and she of then: a recording that slips, thins out and doubles a little. Their faces and poses stay readable. */
  drawPast(g: G, cx: number, cy: number, now: number): void {
    const d = this.d;
    for (const w of ['him', 'her'] as const) {
      const q = d.past[w], f = q.fig;
      if (q.seen <= 0) continue;
      const y = groundAt(d.place, f.x), o = this.clear(this.one);
      if (d.chairs.length > (w === 'him' ? 1 : 0)) { const c = d.chairs[w === 'him' ? 1 : 0] - f.x; if (Math.abs(c) < 80) this.folding(o, Math.round(c) - 4); }
      const look = q.back ? `${f.look}_${d.id === 'shooting_range' ? 'range' : 'back'}` : f.look;
      if (!this.figure(o, f, this.actor(w, look), y, now, false, cx)) continue;
      this.disturbed(g, Math.round(f.x) - FX - cx, Math.round(y) - FY - cy, q.seen, Math.max(d.glitch, q.seen < 1 ? 0.75 * (1 - q.seen) + 0.2 : 0), now, w === 'him' ? 0 : 500);
      this.drawn++;
    }
  }

  private disturbed(g: G, x: number, y: number, seen: number, glitch: number, now: number, seed: number): void {
    const o = this.one, step = Math.floor(now * 12) + seed;
    o.save();
    // thin dark lines, and holes where it is not (or no longer) there
    o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(30,18,48,0.2)';
    for (let r = Math.floor(now * 9) % 3; r < BH; r += 3) o.fillRect(0, r, BW, 1);
    for (let i = 0; i < 26 * glitch + 5; i++) { o.fillStyle = hash(step + i * 3) < 0.5 ? 'rgba(255,240,250,0.5)' : 'rgba(40,20,60,0.45)'; o.fillRect(Math.floor(hash(step * 3 + i) * BW), Math.floor(hash(step * 5 + i * 7) * BH), 1 + Math.floor(hash(i + step) * 4), 1); }
    if (seen < 1) {
      o.globalCompositeOperation = 'destination-out'; o.fillStyle = '#000';
      const gone = 1 - smooth(seen), slow = Math.floor(now * 7) + seed;
      for (let r = 0; r < BH; r += 2) for (let c = 0; c < BW; c += 12) if (hash(r * 13 + c * 7 + seed) * 0.8 + hash(slow + r * 3 + c) * 0.2 < gone) o.fillRect(c + Math.floor(hash(r) * 6), r, 12, 2);
    }
    o.restore();
    g.save();
    // never blinks: how solid it is wanders slowly, and by little
    const solid = (0.9 + 0.05 * Math.sin(now * 2.3 + seed) + 0.04 * Math.sin(now * 5.9 + seed)) * (0.35 + 0.65 * smooth(seen));
    const split = 1 + Math.round(glitch * 2.4);
    for (const [c, dx] of [['#4fd8ff', -split], ['#ff4f9c', split]] as const) {
      const t = this.clear(this.tint);
      t.drawImage(o.canvas, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = c; t.fillRect(0, 0, BW, BH);
      g.globalAlpha = (0.16 + 0.2 * glitch) * solid;
      g.drawImage(t.canvas, x + dx, y);
    }
    // an afterimage now and then
    const slot = Math.floor(now / 1.9) + seed, since = now / 1.9 - Math.floor(now / 1.9) - hash(slot) * 0.6;
    if (since > 0 && since < 0.16) { g.globalAlpha = 0.22 * solid; g.drawImage(o.canvas, x + (hash(slot + 3) < 0.5 ? -7 : 7), y); }
    // rows that slip aside: one short slip now and then, more in a disturbance
    const slips: [number, number, number][] = [];
    if (since > 0 && since < 0.1) slips.push([40 + hash(slot + 9) * 100, 5 + hash(slot + 5) * 9, hash(slot + 7) < 0.5 ? -4 : 4]);
    if (glitch > 0.3) for (let i = 0; i < glitch * 9; i++) slips.push([hash(step * 3 + i * 5) * BH, 3 + hash(step + i) * 12, Math.round((hash(step * 7 + i) - 0.5) * 26 * glitch)]);
    g.globalAlpha = solid;
    // whole runs of rows at once, and the ones that slip in between
    const moved = (r: number) => slips.find(([a, h]) => r >= a && r < a + h)?.[2] ?? 0;
    for (let r = 0, from = 0, dx = moved(0); r < BH; r++) {
      const next = r + 1 < BH ? moved(r + 1) : NaN;
      if (next === dx) continue;
      g.drawImage(o.canvas, 0, from, BW, r + 1 - from, x + dx, y + from, BW, r + 1 - from);
      from = r + 1; dx = next;
    }
    g.restore();
  }
}

interface Colours { dark: string; wood: string; line: string; steel: string; body: string; light: string; water: string; fish: string }
const GREY: Colours = { dark: '#23242c', wood: '#6e7079', line: 'rgba(220,222,230,0.5)', steel: '#9598a3', body: '#565863', light: '#8d909b', water: '#a4a8b4', fish: '#9ea2ad' };
const PAST: Colours = { dark: '#2a1d26', wood: '#c98a58', line: 'rgba(255,240,224,0.65)', steel: '#a9b2c0', body: '#a5533c', light: '#f2ead8', water: '#8fd0e4', fish: '#b9c8d4' };

let noise: HTMLCanvasElement[] | null = null;
function sheetsOfNoise(): HTMLCanvasElement[] {
  return noise ??= [0, 1, 2, 3].map(() => {
    const g = canvas(VIEW_W / 2, VIEW_H / 2), d = g.createImageData(VIEW_W / 2, VIEW_H / 2);
    for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = Math.random() < 0.5 ? 20 : 235; d.data[i + 3] = Math.random() * 170; }
    g.putImageData(d, 0, 0);
    return g.canvas;
  });
}

let copy: G | null = null;
/** The place around them, disturbed: grain, faint lines, a few rows that slip. Under Widow of today, who is not touched. No flash. */
export function disturbPlace(g: G, k: number, glitch: number, now: number): void {
  if (k <= 0 && glitch <= 0.01) return;
  const step = Math.floor(now * 12);
  g.save();
  if (glitch > 0.3) {
    copy ??= canvas(VIEW_W, VIEW_H);
    copy.globalCompositeOperation = 'copy';
    copy.drawImage(g.canvas, 0, 0);
    for (let i = 0; i < glitch * 8; i++) { const y = Math.floor(hash(step * 5 + i * 3) * VIEW_H), h = 2 + Math.floor(hash(step + i * 9) * 12); g.drawImage(copy.canvas, 0, y, VIEW_W, h, Math.round((hash(step * 7 + i) - 0.5) * 30 * glitch), y, VIEW_W, h); }
  }
  g.globalAlpha = 0.05 * k + 0.13 * Math.max(0, glitch - 0.2);
  g.drawImage(sheetsOfNoise()[step % 4], 0, 0, VIEW_W, VIEW_H);
  g.globalAlpha = 0.1 * k; g.fillStyle = '#000';
  for (let y = 0; y < VIEW_H; y += 3) g.fillRect(0, y, VIEW_W, 1);
  g.restore();
}

/**
 * Lines of the past: a finished layer (the box, or the standing illustration) with a weak double and rows that slip.
 * `r` in game px, `z` device px per game px. `from`: the layer waits in a canvas of its own, the same size as `g`'s (no
 * picture has to be read back); left out: it is on `g` already, alone.
 */
let layer: G | null = null;
/** The doubles, made anew twelve times a second: [whose, colour] → picture and its moment. */
const ghosts = new Map<string, { g: G; step: number }>();
export function disturbLayer(g: G, r: { x: number; y: number; w: number; h: number }, z: number, glitch: number, now: number, from: HTMLCanvasElement | null = null): void {
  const X = Math.round(r.x * z), Y = Math.round(r.y * z), W = Math.round(r.w * z), H = Math.round(r.h * z), step = Math.floor(now * 12);
  const take = (c: G | null): G => { const q = c ?? canvas(W, H); if (q.canvas.width < W || q.canvas.height < H) { q.canvas.width = Math.max(W, q.canvas.width); q.canvas.height = Math.max(H, q.canvas.height); } q.setTransform(1, 0, 0, 1, 0, 0); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, q.canvas.width, q.canvas.height); return q; };
  let im = from, ox = X, oy = Y;
  if (!im) { const l = layer = take(layer); l.drawImage(g.canvas, X, Y, W, H, 0, 0, W, H); im = l.canvas; ox = oy = 0; }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  if (!from) g.globalCompositeOperation = 'destination-over'; // the double looks out behind the edges
  for (const [c, dx] of [['#4fd8ff', -1.6 - glitch * 3], ['#ff4f9c', 1.6 + glitch * 3]] as const) {
    const key = (from ? 'own ' : '') + c;
    let q = ghosts.get(key);
    if (!q) { q = { g: canvas(VIEW_W, VIEW_H), step: -1 }; ghosts.set(key, q); }
    if (q.step !== step) { // a soft double needs no more than the game's own pixels
      q.step = step;
      q.g.globalCompositeOperation = 'copy'; q.g.drawImage(im, ox, oy, W, H, 0, 0, r.w, r.h);
      q.g.globalCompositeOperation = 'source-in'; q.g.fillStyle = c; q.g.fillRect(0, 0, r.w, r.h);
    }
    g.globalAlpha = 0.34; g.drawImage(q.g.canvas, 0, 0, r.w, r.h, X + Math.round(dx * z), Y, W, H);
  }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  if (from) g.drawImage(from, X, Y, W, H, X, Y, W, H);
  const slot = Math.floor(now / 1.7), since = now / 1.7 - slot - hash(slot + 31) * 0.6, n = glitch > 0.3 ? Math.round(glitch * 7) : since > 0 && since < 0.09 ? 2 : 0;
  for (let i = 0; i < n; i++) {
    const s = glitch > 0.3 ? step : slot, h = Math.round((2 + hash(s * 3 + i) * 7) * z), y = Math.floor(hash(s * 5 + i * 3) * Math.max(1, H - h)), dx = Math.round((hash(s * 7 + i) - 0.5) * (8 + 16 * glitch)) * z;
    g.clearRect(X, Y + y, W, h);
    g.drawImage(im, ox, oy + y, W, h, X + dx, Y + y, W, h);
  }
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,8,28,0.13)';
  for (let y = 0; y < H; y += Math.round(3 * z)) g.fillRect(X, Y + y, W, Math.max(1, Math.round(z)));
  g.restore();
}

