import atlas from '../../../assets/characters/stage04/biolab_props.json';
import type { Side } from '../../gimmicks/GimmickData';
import { readySheet } from '../StageArt';
import type { G } from '../cheonhang/HarborDraw';

/** Drawing helpers of STAGE 04 on its own atlas (bl_props.png), whole pixels. */
const AT = atlas.at as unknown as Record<string, [number, number, number, number]>;
export const hasB = (n: string): boolean => n in AT;
export const bw = (n: string): number => AT[n][2];
export const bh = (n: string): number => AT[n][3];

/** How far a thing stands behind the play: 0 = in it (what can hurt or help), 1 = furniture, 2 = tissue that is only scenery. */
export type Depth = 0 | 1 | 2;
const DIM = ['', 'rgba(8,14,14,0.3)', 'rgba(7,10,12,0.56)'], dims: (HTMLCanvasElement | null)[] = [null, null, null];
function source(d: Depth): CanvasImageSource | null {
  const im = readySheet(atlas.src);
  if (!im || !d) return im ?? null;
  if (!dims[d]) {
    const c = (dims[d] = document.createElement('canvas')); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = DIM[d]; g.fillRect(0, 0, c.width, c.height);
  }
  return dims[d];
}

/** Native pixels of a sprite (or a part of it), top-left at (x, y). */
export function put(g: G, n: string, x: number, y: number, d: Depth = 0, sx = 0, sy = 0, w = AT[n][2] - sx, h = AT[n][3] - sy): void {
  const im = source(d), [ax, ay] = AT[n];
  if (im && w > 0 && h > 0) g.drawImage(im, ax + sx, ay + sy, w, h, Math.round(x), Math.round(y), w, h);
}
/** Standing on (x, floor), centred. */
export function foot(g: G, n: string, x: number, floor: number, d: Depth = 0, flip = false): void {
  const w = AT[n][2], h = AT[n][3];
  if (!flip) { put(g, n, x - w / 2, floor - h, d); return; }
  g.save(); g.translate(Math.round(x + w / 2), Math.round(floor - h)); g.scale(-1, 1); put(g, n, 0, 0, d); g.restore();
}
/** Repeats a sprite over a rectangle; (ox, oy) shifts the pattern. */
export function tile(g: G, n: string, x: number, y: number, w: number, h: number, ox = 0, oy = 0, d: Depth = 0): void {
  const [, , tw, th] = AT[n];
  for (let v = 0; v < h;) {
    const sy = (((v + oy) % th) + th) % th, dh = Math.min(th - sy, h - v);
    for (let u = 0; u < w;) { const sx = (((u + ox) % tw) + tw) % tw, dw = Math.min(tw - sx, w - u); put(g, n, x + u, y + v, d, sx, sy, dw, dh); u += dw; }
    v += dh;
  }
}
/** Angle that turns "down" into the direction a thing faces (what hangs from a ceiling is drawn hanging down). */
export const HANG: Record<Side, number> = { down: 0, up: Math.PI, right: -Math.PI / 2, left: Math.PI / 2 };

/** The corrosive shot (명세 11): a drop with its tail, turned the way it flies. */
export function drawAcid(g: G, x: number, y: number, vx: number, vy: number, tick: number): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.atan2(vy, vx)); put(g, `acid_${(tick >> 2) & 1}`, -18, -9); g.restore();
}
