import CONFIG from '../../assets/portraits/widow_v2/portrait_config.json';

/**
 * Widow's standing illustration (오프닝 전면 개편 1–4장). Hi-res cel-shaded parts cut from the
 * user's image by scripts/build_portrait_v2.py; at rest they assemble into the cut-out exactly
 * (restMismatchPx 0). The old pixel portrait (assets/portraits/widow) is kept on disk as a backup only.
 *
 * It is drawn on the smooth hi-res UI layer, not on the 640x360 pixel canvas: image smoothing on,
 * sub-pixel offsets allowed (the game world keeps nearest-neighbour).
 *
 * Breathing: one 3.6 s cycle (inhale 1.4 / hold 0.2 / exhale 1.6 / rest 0.4), ±6 % amplitude per
 * cycle. Offsets are relative to the parent part (no double counting) with lags for the hair and
 * ponytail. Every part is a soft-edged region over the static full figure, so moving parts never open
 * a transparent gap (scripts/check_portrait_v2.py: 0 hole px). The clock belongs to the renderer and
 * is never reset between lines.
 */
interface PartCfg { x: number; y: number; w: number; h: number; file: string }
interface MotionCfg { y?: number; lag?: number; swayX?: number }

export const PORTRAIT = CONFIG as unknown as {
  id: string; width: number; height: number; restMismatchPx: number; boxLineY: number;
  order: string[]; parents: Record<string, string | null>;
  parts: Record<string, PartCfg>;
  expressions: Record<string, string>; defaultExpression: string;
  breath: { inhale: number; hold: number; exhale: number; rest: number; variation: number };
  motion: Record<string, MotionCfg>;
};

const URLS = import.meta.glob('../../assets/portraits/widow_v2/{parts,expressions}/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const images = new Map<string, HTMLImageElement>();
function img(file: string): HTMLImageElement | null {
  let im = images.get(file);
  if (!im) {
    const url = Object.entries(URLS).find(([k]) => k.endsWith('/' + file))?.[1];
    if (!url) return null;
    im = new Image();
    im.src = url;
    images.set(file, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

export function preloadPortraits(): Promise<void> {
  const files = [...new Set([...Object.values(PORTRAIT.parts).map((p) => p.file), ...Object.values(PORTRAIT.expressions)])];
  return Promise.all(files.map((f) => new Promise<void>((res) => {
    img(f);
    const im = images.get(f);
    if (!im || im.complete) res(); else { im.addEventListener('load', () => res()); im.addEventListener('error', () => res()); }
  }))).then(() => undefined);
}

const smooth = (k: number) => k * k * (3 - 2 * k);
const hash = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** Breath amount 0 (rest) .. 1 (full inhale) at time t (s), with per-cycle variation. Pure (tests). */
export function breathAt(t: number, b = PORTRAIT.breath): number {
  const cycle = b.inhale + b.hold + b.exhale + b.rest;
  const n = Math.floor(t / cycle);
  let u = t - n * cycle;
  const amp = 1 + (hash(n) * 2 - 1) * b.variation;
  let v: number;
  if (u < b.inhale) v = smooth(u / b.inhale);
  else if ((u -= b.inhale) < b.hold) v = 1;
  else if ((u -= b.hold) < b.exhale) v = 1 - smooth(u / b.exhale);
  else v = 0;
  return v * amp;
}

/** Offset (source px) of a part or the transform-only 'head' node at time t. Pure (tests). */
export function partOffset(name: string, t: number): { x: number; y: number } {
  const m = PORTRAIT.motion[name] ?? {};
  const lag = m.lag ?? 0;
  const parent = PORTRAIT.parents[name];
  const base = parent ? partOffset(parent, t - lag) : { x: 0, y: 0 };
  const b = breathAt(t - lag);
  return { x: base.x + (m.swayX ?? 0) * b, y: base.y - (m.y ?? 0) * b };
}

/** Image file for a part; the face uses the requested expression (unknown ids → default). */
export function partFile(name: string, expression: string): string {
  if (name === 'face') return PORTRAIT.expressions[expression] ?? PORTRAIT.expressions[PORTRAIT.defaultExpression];
  return PORTRAIT.parts[name].file;
}

export class PortraitRenderer {
  /** Parts are stacked at full opacity here first, so a fading portrait never shows the layers through each other. */
  private buf: HTMLCanvasElement | null = null;

  /**
   * Draw with the portrait's top-left at (x, y) and `scale` device px per source px.
   * `t` = breathing clock (s); `breathe` false = rest pose; `alpha` = enter / exit fade.
   */
  draw(g: CanvasRenderingContext2D, x: number, y: number, scale: number, t: number, expression = 'neutral', breathe = true, alpha = 1): void {
    const pad = 6;
    const w = Math.ceil(PORTRAIT.width * scale) + pad * 2, h = Math.ceil(PORTRAIT.height * scale) + pad * 2;
    if (!this.buf) this.buf = document.createElement('canvas');
    const buf = this.buf;
    if (buf.width !== w || buf.height !== h) { buf.width = w; buf.height = h; }
    const b = buf.getContext('2d')!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, w, h);
    b.imageSmoothingEnabled = true;
    b.imageSmoothingQuality = 'high';
    for (const name of PORTRAIT.order) {
      const p = PORTRAIT.parts[name];
      const im = img(partFile(name, expression));
      if (!p || !im) continue;
      const o = breathe ? partOffset(name, t) : { x: 0, y: 0 };
      b.drawImage(im, pad + (p.x + o.x) * scale, pad + (p.y + o.y) * scale, p.w * scale, p.h * scale);
    }
    g.save();
    g.globalAlpha = alpha;
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(buf, x - pad, y - pad);
    g.restore();
  }
}
