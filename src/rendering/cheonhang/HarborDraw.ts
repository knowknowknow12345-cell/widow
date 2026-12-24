import atlas from '../../../assets/characters/stage02/props.json';
import { sheet } from '../StageArt';

/** Small drawing helpers shared by the STAGE 02 renderers. World or screen space, whole pixels. */
export type G = CanvasRenderingContext2D;
const AT = atlas.at as unknown as Record<string, [number, number, number, number]>;

export const mod = (a: number, n: number): number => ((a % n) + n) % n;
/** Fixed pseudo random 0..1 of a place. */
export const hash = (x: number, y: number): number => mod(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453, 1);
export const F = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export const hasArt = (n: string): boolean => n in AT;
export const artW = (n: string): number => AT[n][2];
export const artH = (n: string): number => AT[n][3];

/** Native pixels of a sprite (or a part of it) with its top-left at (x, y). */
export function blit(g: G, n: string, x: number, y: number, sx = 0, sy = 0, w = AT[n][2] - sx, h = AT[n][3] - sy): void {
  const [ax, ay] = AT[n];
  g.drawImage(sheet(atlas.src), ax + sx, ay + sy, w, h, Math.round(x), Math.round(y), w, h);
}

/** A sprite standing on (x, floor), centred; `flip` mirrors it. */
export function stand(g: G, n: string, x: number, floor: number, flip = false): void {
  const w = AT[n][2], h = AT[n][3];
  if (!flip) { blit(g, n, x - w / 2, floor - h); return; }
  g.save(); g.translate(Math.round(x + w / 2), Math.round(floor - h)); g.scale(-1, 1); blit(g, n, 0, 0); g.restore();
}

/** Yellow and black warning stripes. */
export function hazard(g: G, x: number, y: number, w: number, h: number, step = 12, a = '#c79d2e', b = '#15140f'): void {
  F(g, b, x, y, w, h);
  g.save(); g.beginPath(); g.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); g.clip();
  g.fillStyle = a;
  for (let i = -h; i < w; i += step) for (let j = 0; j < h; j++) g.fillRect(Math.round(x + i + (h - j)), Math.round(y + j), step / 2, 1);
  g.restore();
}

/** Light falling from a lamp: a few nested wedges. `rgb` = 'r,g,b'. */
export function cone(g: G, x: number, y: number, top: number, bottom: number, h: number, rgb: string, a: number, steps = 6): void {
  g.fillStyle = `rgba(${rgb},${(a / steps).toFixed(4)})`;
  for (let i = 0; i < steps; i++) {
    const k = 1 - i / (steps + 1), hh = h * (1 - i * 0.09);
    g.beginPath(); g.moveTo(x - top * k, y); g.lineTo(x + top * k, y); g.lineTo(x + bottom * k, y + hh); g.lineTo(x - bottom * k, y + hh); g.closePath(); g.fill();
  }
}

/** Soft round light in rings. */
export function glow(g: G, x: number, y: number, r: number, rgb: string, a: number, steps = 5): void {
  g.fillStyle = `rgba(${rgb},${(a / steps).toFixed(4)})`;
  for (let i = steps; i > 0; i--) { g.beginPath(); g.arc(x, y, (r * i) / steps, 0, Math.PI * 2); g.fill(); }
}

/** Straight run of pixels (no smoothing). */
export function line(g: G, c: string, x0: number, y0: number, x1: number, y1: number, w = 1): void {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  g.fillStyle = c;
  if (Math.round(x0) === Math.round(x1)) { g.fillRect(Math.round(x0), Math.round(Math.min(y0, y1)), w, Math.round(Math.abs(y1 - y0)) + 1); return; }
  if (Math.round(y0) === Math.round(y1)) { g.fillRect(Math.round(Math.min(x0, x1)), Math.round(y0), Math.round(Math.abs(x1 - x0)) + 1, w); return; }
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w);
}
