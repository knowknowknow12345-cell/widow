import { loadArt } from './ArtLoader';
import { STANDINGS, STANDING_SETTINGS, breathAt, filesOf, lookOf, standingLayout, type StandingConfig, type StandingLook } from '../config/Standings';

/** Draws the standing illustrations (config/Standings): body, then the head put together from its parts. */
const URLS = import.meta.glob([
  '../../assets/portraits/*/body.png', '../../assets/portraits/*/expressions/*.png',
  '../../assets/portraits/*/body/*.png', '../../assets/portraits/*/*/head_base.png', '../../assets/portraits/*/*/layers/*.png', '../../assets/portraits/*/*/expressions/*/*.png',
  '!../../assets/portraits/widow/**',
], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (dir: string, file: string) => URLS[`../../assets/portraits/${dir}/${file}`];

const images = new Map<string, HTMLImageElement>();
function image(dir: string, file: string): HTMLImageElement | null {
  const key = `${dir}/${file}`;
  let im = images.get(key);
  if (!im) {
    const url = urlOf(dir, file);
    if (!url) return null;
    im = new Image();
    im.src = url;
    images.set(key, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** Every part of every character is decoded before the game starts: no blank frame on a first line or a new expression. */
export async function preloadStandings(): Promise<void> {
  await Promise.all(Object.values(STANDINGS).flatMap((c) => filesOf(c).map(async (f) => {
    image(c.dir, f);
    const im = images.get(`${c.dir}/${f}`);
    if (!im) console.error('standing illustration missing', c.id, f);
    else await loadArt(im, urlOf(c.dir, f));
  })));
}

/** The figure ends behind the dialogue box (box = 278..350 of 360): nothing shows in the margin under it. */
const CUT = 340 / 360;

export interface StandingOptions {
  era?: string;
  body?: string;
  side?: 'left' | 'right';
  zoom?: number;
  /** Where the figure ends, as a share of the screen height. */
  cut?: number;
}

/** The pieces in their order on one canvas of the head's size. */
function paint(canvas: HTMLCanvasElement | null, size: { width: number; height: number }, files: { x: number; y: number; w: number; h: number }[], ims: HTMLImageElement[]): HTMLCanvasElement {
  const f = canvas ?? document.createElement('canvas');
  f.width = size.width; // also clears it
  f.height = size.height;
  const x = f.getContext('2d')!;
  files.forEach((p, i) => x.drawImage(ims[i], p.x, p.y, p.w, p.h));
  return f;
}

export class StandingRenderer {
  private buf: HTMLCanvasElement | null = null;
  /** The head of the current expression, put together once in its own px (one canvas: nothing of the last one can stay). */
  private face: HTMLCanvasElement | null = null;
  private faceKey = '';
  /** What of the head lies behind the body, the same way (no expression changes it). */
  private back: HTMLCanvasElement | null = null;
  private backKey = '';
  /** Expression, era and body drawn last (tests / e2e). */
  shown = '';
  shownEra = '';
  shownBody = '';

  /** `t`: breathing clock (s). Drawn on the smooth hi-res layer `g`, whole canvas = the 16:9 screen. */
  draw(g: CanvasRenderingContext2D, c: StandingConfig, expression: string, t: number, alpha: number, o: StandingOptions = {}): void {
    const W = g.canvas.width, H = g.canvas.height;
    const breath = c.breath.enabled && STANDING_SETTINGS.breathe ? breathAt(t, c.breath) : 0;
    let look = lookOf(c, expression, o.era, o.body);
    let head = this.head(c, look);
    if (!head) { look = lookOf(c, '', look.era, look.bodyId); head = this.head(c, look); }
    const body = image(c.dir, look.body.file) ?? image(c.dir, c.body.file);
    const behind = look.behind.length ? this.behind(c, look) : null;
    if (!body || !head || (look.behind.length && !behind) || alpha <= 0) return;
    const L = standingLayout(c, W, breath, o.side, o.zoom, look);
    this.shown = look.expression;
    this.shownEra = look.era;
    this.shownBody = look.bodyId;
    // while fading, both parts are joined first so the neck never shows through itself
    let b = g;
    if (alpha < 1) {
      this.buf ??= document.createElement('canvas');
      if (this.buf.width !== W || this.buf.height !== H) { this.buf.width = W; this.buf.height = H; }
      b = this.buf.getContext('2d')!;
      b.setTransform(1, 0, 0, 1, 0, 0);
      b.clearRect(0, 0, W, H);
    }
    b.save();
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.beginPath();
    b.rect(0, 0, W, H * (o.cut ?? c.screen.cut ?? CUT));
    b.clip();
    b.setTransform(L.mirror ? -1 : 1, 0, 0, 1, L.mirror ? W : 0, 0);
    b.imageSmoothingEnabled = true;
    b.imageSmoothingQuality = 'high';
    if (behind) b.drawImage(behind, L.head.x, L.head.y, L.head.w, L.head.h);
    b.drawImage(body, L.body.x, L.body.y, L.body.w, L.body.h);
    b.drawImage(head, L.head.x, L.head.y, L.head.w, L.head.h);
    b.restore();
    if (b !== g) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = alpha;
      g.drawImage(this.buf!, 0, 0);
      g.restore();
    }
  }

  /** Hair and neck behind the body as one picture; null while a piece is not there. */
  private behind(c: StandingConfig, look: StandingLook): CanvasImageSource | null {
    const ims = look.behind.map((p) => image(c.dir, p.file)), key = `${c.id}/${look.era}`;
    if (ims.some((im) => !im)) return null;
    if (this.backKey !== key) {
      this.back = paint(this.back, look.head, look.behind, ims as HTMLImageElement[]);
      this.backKey = key;
    }
    return this.back;
  }

  /**
   * The head as one picture. All parts of an expression change together, in the frame that asks for it; while a part
   * is not there, null (never half a face).
   */
  private head(c: StandingConfig, look: StandingLook): CanvasImageSource | null {
    const { base, width, height } = look.head;
    const files = [...(base ? [{ file: base, x: 0, y: 0, w: width, h: height }] : []), ...look.parts];
    const ims = files.map((p) => image(c.dir, p.file));
    if (!ims.length || ims.some((im) => !im)) return null;
    if (ims.length === 1) return ims[0];
    const key = `${c.id}/${look.era}/${look.expression}`;
    if (this.faceKey !== key) {
      this.face = paint(this.face, look.head, files, ims as HTMLImageElement[]);
      this.faceKey = key;
    }
    return this.face;
  }
}
