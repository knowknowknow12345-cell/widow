import CONFIG from '../../assets/portraits/widow/portrait_config.json';

/**
 * Dialogue portrait with breathing (오프닝·튜토리얼 명세 4–6). The portrait is
 * the user's image cut into parts (scripts/build_portrait.py); at rest the parts
 * assemble into the original pixel for pixel (restMismatchPx 0).
 *
 * Breathing: one 3.6 s cycle (inhale 1.4 / hold 0.2 / exhale 1.6 / rest 0.4),
 * ±6 % amplitude per cycle. Each part moves with its parent plus its own
 * amount and delay (hair and ponytail follow later). Offsets are snapped to
 * whole pixels and drawn nearest-neighbour; hair/ponytail sway is a sideways
 * shift rather than a rotation so the pixel grid never breaks. The clock is the
 * renderer's own (never reset between lines).
 */
interface PartCfg { x: number; y: number; w: number; h: number; file: string }
interface MotionCfg { y?: number; lag?: number; swayX?: number }

export const PORTRAIT = CONFIG as unknown as {
  id: string; width: number; height: number; restMismatchPx: number;
  order: string[]; parents: Record<string, string | null>;
  parts: Record<string, PartCfg>;
  expressions: Record<string, string>; defaultExpression: string;
  breath: { inhale: number; hold: number; exhale: number; rest: number; variation: number };
  motion: Record<string, MotionCfg>;
};

const PART_URLS = import.meta.glob('../../assets/portraits/widow/parts/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const EXPR_URLS = import.meta.glob('../../assets/portraits/widow/expressions/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const images = new Map<string, HTMLImageElement>();
function img(file: string): HTMLImageElement | null {
  let im = images.get(file);
  if (!im) {
    const name = file.split('/').pop()!;
    const url = Object.entries({ ...PART_URLS, ...EXPR_URLS }).find(([k]) => k.endsWith('/' + name))?.[1];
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

/** Offset (px, unsnapped) of a part or the transform-only 'head' node at time t. Pure (tests). */
export function partOffset(name: string, t: number): { x: number; y: number } {
  const m = PORTRAIT.motion[name] ?? {};
  const lag = m.lag ?? 0;
  const parent = PORTRAIT.parents[name];
  const base = parent ? partOffset(parent, t - lag) : { x: 0, y: 0 };
  const b = breathAt(t - lag);
  return { x: base.x + (m.swayX ?? 0) * b, y: base.y - (m.y ?? 0) * b };
}

/** Image file for a part; the face uses the requested expression (unknown ids → default). */
function partFile(name: string, expression: string): string {
  if (name === 'face') return PORTRAIT.expressions[expression] ?? PORTRAIT.expressions[PORTRAIT.defaultExpression];
  return PORTRAIT.parts[name].file;
}

export class PortraitRenderer {
  /** Draw the portrait with its top-left at (x, y). `t` = breathing clock (s). `breathe` false = rest pose. */
  draw(g: CanvasRenderingContext2D, x: number, y: number, t: number, expression = 'neutral', breathe = true, alpha = 1): void {
    g.save();
    g.imageSmoothingEnabled = false;
    g.globalAlpha = alpha;
    for (const name of PORTRAIT.order) {
      const p = PORTRAIT.parts[name];
      const im = img(partFile(name, expression));
      if (!p || !im) continue;
      const o = breathe ? partOffset(name, t) : { x: 0, y: 0 };
      g.drawImage(im, Math.round(x + p.x + o.x), Math.round(y + p.y + o.y));
    }
    g.restore();
  }
}
