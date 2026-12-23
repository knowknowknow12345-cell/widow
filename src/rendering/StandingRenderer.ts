import { STANDINGS, STANDING_SETTINGS, expressionOf, standingLayout, type StandingConfig } from '../config/Standings';
import { breathAt } from './PortraitRenderer';

/** Draws the two-part standing illustrations (config/Standings): body, then the head of the expression. */
const URLS = import.meta.glob(['../../assets/portraits/*/body.png', '../../assets/portraits/*/expressions/*.png', '!../../assets/portraits/widow/**'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlOf = (id: string, file: string) => URLS[`../../assets/portraits/${id}/${file}`];

const images = new Map<string, HTMLImageElement>();
function image(id: string, file: string): HTMLImageElement | null {
  const key = `${id}/${file}`;
  let im = images.get(key);
  if (!im) {
    const url = urlOf(id, file);
    if (!url) return null;
    im = new Image();
    im.src = url;
    images.set(key, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** Every part of every character is decoded before the game starts: no blank frame on a first line or a new expression. */
export async function preloadStandings(): Promise<void> {
  await Promise.all(Object.values(STANDINGS).flatMap((c) => [c.body.file, ...Object.values(c.expressions).map((f) => `expressions/${f}`)].map(async (f) => {
    image(c.id, f);
    await images.get(`${c.id}/${f}`)?.decode().catch(() => console.error('standing illustration missing', c.id, f));
  })));
}

/** The figure ends behind the dialogue box (box = 278..350 of 360): nothing shows in the margin under it. */
const CUT = 340 / 360;

export class StandingRenderer {
  private buf: HTMLCanvasElement | null = null;
  /** Expression drawn last, per character (tests / e2e). */
  shown = '';

  /** `t`: breathing clock (s). Drawn on the smooth hi-res layer `g`, whole canvas = the 16:9 screen. */
  draw(g: CanvasRenderingContext2D, c: StandingConfig, expression: string, t: number, alpha: number, side = c.screen.side, zoom = 1): void {
    const W = g.canvas.width, H = g.canvas.height;
    const breath = c.breath.enabled && STANDING_SETTINGS.breathe ? breathAt(t, c.breath) : 0;
    const L = standingLayout(c, W, breath, side, zoom);
    const id = expressionOf(c, expression);
    const body = image(c.id, c.body.file);
    const head = image(c.id, `expressions/${c.expressions[id]}`) ?? image(c.id, `expressions/${c.expressions[c.defaultExpression]}`);
    if (!body || !head || alpha <= 0) return;
    this.shown = id;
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
    b.rect(0, 0, W, H * CUT);
    b.clip();
    b.setTransform(L.mirror ? -1 : 1, 0, 0, 1, L.mirror ? W : 0, 0);
    b.imageSmoothingEnabled = true;
    b.imageSmoothingQuality = 'high';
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
}
