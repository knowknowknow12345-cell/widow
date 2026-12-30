import atlas from '../../../assets/characters/stage03/foundry_props.json';
import { readySheet } from '../StageArt';
import { F, type G } from '../cheonhang/HarborDraw';

/** Drawing helpers of STAGE 03 on its own atlas (fs_props.png). World or screen space, whole pixels. */
const AT = atlas.at as unknown as Record<string, [number, number, number, number]>;
export const hasF = (n: string): boolean => n in AT;
export const fw = (n: string): number => AT[n][2];
export const fh = (n: string): number => AT[n][3];

let dim: HTMLCanvasElement | null = null;
/** The atlas, or its darker copy for everything that stands behind the ground she plays on. */
function source(back: boolean): CanvasImageSource | null {
  const im = readySheet(atlas.src);
  if (!im) return null;
  if (!back) return im;
  if (!dim) {
    dim = document.createElement('canvas'); dim.width = im.width; dim.height = im.height;
    const g = dim.getContext('2d')!;
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(14,9,8,0.54)'; g.fillRect(0, 0, dim.width, dim.height);
  }
  return dim;
}

/** Native pixels of a sprite (or a part of it), top-left at (x, y). */
export function put(g: G, n: string, x: number, y: number, back = false, sx = 0, sy = 0, w = AT[n][2] - sx, h = AT[n][3] - sy): void {
  const im = source(back), [ax, ay] = AT[n];
  if (im && w > 0 && h > 0) g.drawImage(im, ax + sx, ay + sy, w, h, Math.round(x), Math.round(y), w, h);
}
/** Standing on (x, floor), centred. */
export function foot(g: G, n: string, x: number, floor: number, back = false, flip = false): void {
  const w = AT[n][2], h = AT[n][3];
  if (!flip) { put(g, n, x - w / 2, floor - h, back); return; }
  g.save(); g.translate(Math.round(x + w / 2), Math.round(floor - h)); g.scale(-1, 1); put(g, n, 0, 0, back); g.restore();
}
/** Turned by `a` about its own point (px, py), which lies at (x, y). */
export function turn(g: G, n: string, x: number, y: number, a: number, px: number, py: number, back = false): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(a); put(g, n, -px, -py, back); g.restore();
}
/** Cel `i` of a set `name_0…name_(n-1)`, centred on (x, y). */
export function cel(g: G, name: string, i: number, n: number, x: number, y: number, back = false): void {
  const k = `${name}_${((Math.floor(i) % n) + n) % n}`;
  put(g, k, x - AT[k][2] / 2, y - AT[k][3] / 2, back);
}
/** Repeats a sprite sideways between x0 and x1, on a fixed grid. */
export function row(g: G, n: string, x0: number, x1: number, y: number, back = false, shift = 0): void {
  const w = AT[n][2];
  for (let x = Math.floor((x0 - shift) / w) * w + shift; x < x1; x += w) { const a = Math.max(x, x0), b = Math.min(x + w, x1); if (b > a) put(g, n, a, y, back, Math.round(a - x), 0, Math.round(b - a)); }
}
/** Upright tiles between y0 (top) and y1. */
export function column(g: G, n: string, x: number, y0: number, y1: number, back = false): void {
  const h = AT[n][3], w = AT[n][2];
  for (let y = y1 - h; y > y0 - h; y -= h) { const cut = Math.max(0, y0 - y); put(g, n, x - w / 2, y + cut, back, 0, cut, w, h - cut); }
}
/** Fixed pseudo random without `sin` in the hot loops of the sparks. */
export const rnd = (n: number): number => { let v = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); v ^= v >>> 13; v = Math.imul(v, 0xc2b2ae35); return ((v ^ (v >>> 16)) >>> 0) / 4294967296; };

/** A shower of sparks from (x, y): a function of time only, nothing is kept. `dir` = where it sprays (radians). */
export function sparks(g: G, x: number, y: number, t: number, n: number, dir: number, spread = 0.9, speed = 150, seed = 1): void {
  for (let i = 0; i < n; i++) {
    const life = 0.35 + rnd(i * 7 + seed) * 0.4, k = t / life + rnd(i * 13 + seed), age = (k % 1) * life, s = Math.floor(k) * 31 + i * 17 + seed;
    const a = dir + (rnd(s) - 0.5) * 2 * spread, v = speed * (0.45 + rnd(s + 5) * 0.75), px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 260 * age * age;
    F(g, age < life * 0.35 ? '#fff0b8' : age < life * 0.7 ? '#ffb347' : '#e0561a', px, py, age < life * 0.5 ? 2 : 1, 1);
  }
}
/** Rolling puffs (steam, smoke) going up `h` px and widening. */
export function puffs(g: G, x: number, y: number, t: number, h: number, rgb: string, a: number, n = 7, w = 8, drift = 0): void {
  for (let i = 0; i < n; i++) {
    const k = (t * 0.55 + i / n) % 1, r = w * (0.45 + k * 1.1), sx = Math.sin(i * 2.4 + t * 1.7) * w * 0.35;
    g.fillStyle = `rgba(${rgb},${(a * (1 - k) * Math.min(1, k * 6)).toFixed(3)})`;
    const cx = Math.round(x + sx + drift * k), cy = Math.round(y - h * k), q = Math.round(r);
    g.fillRect(cx - q, cy - Math.round(q * 0.55), q * 2, Math.round(q * 1.1)); g.fillRect(cx - Math.round(q * 0.6), cy - Math.round(q * 0.9), Math.round(q * 1.2), Math.round(q * 1.8));
  }
}
