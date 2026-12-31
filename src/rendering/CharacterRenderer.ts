import { loadArt } from './ArtLoader';
import type { AnimationController } from '../animation/AnimationController';
import { CharacterRig } from '../animation/CharacterRig';
import { LOOKS, type LookId } from '../animation/Looks';
import { PAL } from './Palette';

/** Offscreen canvas: big enough for the 96px figure rotated about the pelvis (ponytail included). */
const SIZE = 208;
const OX = SIZE / 2; // offscreen x of the feet
const OY = SIZE / 2 + CharacterRig.PELVIS_HEIGHT; // offscreen y of the feet (pelvis at the centre)

/** Pictures of both looks, bundled by Vite: assets/characters/<look folder>/parts/<image>.png and the assembly target. */
const URLS = import.meta.glob(['../../assets/characters/{protagonist,protagonist_past}/parts/*.png', '../../assets/characters/{protagonist,protagonist_past}/source/reference_4head_game.png'], { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const IMAGES = new Map<string, HTMLImageElement>();
/** `file`: path inside the look's folder. */
function picture(look: LookId, file: string): HTMLImageElement | null {
  const path = `../../assets/characters/${LOOKS[look].folder}/${file}`;
  let im = IMAGES.get(path);
  if (!im) {
    if (!URLS[path] || typeof Image === 'undefined') return null;
    im = new Image();
    im.src = URLS[path];
    IMAGES.set(path, im);
  }
  return im.complete && im.naturalWidth > 0 ? im : null;
}
/** Assembly target at game scale (debug side-by-side preview). */
const referenceImage = (look: LookId) => picture(look, 'source/reference_4head_game.png');
/** Start loading every part image (call once at boot). */
export function preloadCharacterParts(): Promise<void> {
  return Promise.all(Object.keys(URLS).filter((k) => k.includes('/parts/')).map((k) => {
    const im = new Image();
    IMAGES.set(k, im);
    return loadArt(im, URLS[k]);
  })).then(() => undefined);
}

const SNAP = 0.02; // rad: parts this close to axis-aligned are drawn on whole pixels (no resampling shimmer)

/**
 * Renders the rig into an offscreen canvas, then hard-thresholds alpha and adds
 * a 1px outline so rotated parts stay crisp pixel art.
 */
export class CharacterRenderer {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private pool: HTMLCanvasElement[] = [];
  /** Look of the last figure painted. */
  private look: LookId = 'present';
  /** extra 1px silhouette outline (off: the sprites have their own outlines) */
  outline = false;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    this.g = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  /** Paint the character; returns the canvas and its offset (to add to the feet position). */
  paint(anim: Pick<AnimationController, 'rig' | 'look'>, feetX: number, feetY: number, facing: number, opts: { flash?: boolean; tint?: string } = {}): void {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.imageSmoothingEnabled = false;
    const rig = anim.rig;
    this.look = anim.look;
    // sprites, back to front (order is dynamic: animations may override part z)
    for (const part of rig.partsInDrawOrder()) {
      const im = picture(anim.look, `parts/${part.image}.png`);
      if (!im) continue;
      const t = part.transform();
      let e = OX + facing * t.e, f = OY + t.f;
      const rot = Math.atan2(t.b, t.a);
      const q = Math.abs(rot - Math.round(rot / (Math.PI / 2)) * (Math.PI / 2));
      if (q < SNAP && Math.abs(Math.hypot(t.a, t.b) - 1) < 1e-3) {
        // axis-aligned: snap the matrix and the position to whole pixels
        const ra = Math.round(t.a), rb = Math.round(t.b), rc = Math.round(t.c), rd = Math.round(t.d);
        g.setTransform(facing * ra, rb, facing * rc, rd, Math.round(e), Math.round(f));
      } else {
        g.setTransform(facing * t.a, t.b, facing * t.c, t.d, e, f);
      }
      g.drawImage(im, 0, 0);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.postProcess(opts.flash ?? false, opts.tint);
  }

  private postProcess(flash: boolean, tint?: string): void {
    const img = this.g.getImageData(0, 0, SIZE, SIZE);
    const d = img.data;
    const solid = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) solid[i] = d[i * 4 + 3] >= 128 ? 1 : 0;
    const [or, og, ob] = [0x14, 0x0d, 0x1c];
    let tr = 0, tg = 0, tb = 0;
    if (tint) { tr = parseInt(tint.slice(1, 3), 16); tg = parseInt(tint.slice(3, 5), 16); tb = parseInt(tint.slice(5, 7), 16); }
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x, o = i * 4;
        if (solid[i]) {
          d[o + 3] = 255;
          if (flash) { d[o] = d[o + 1] = d[o + 2] = 255; }
          else if (tint) { d[o] = tr; d[o + 1] = tg; d[o + 2] = tb; }
        } else {
          const n = (x > 0 && solid[i - 1]) || (x < SIZE - 1 && solid[i + 1]) || (y > 0 && solid[i - SIZE]) || (y < SIZE - 1 && solid[i + SIZE]);
          if (n && this.outline && !tint) { d[o] = or; d[o + 1] = og; d[o + 2] = ob; d[o + 3] = 255; }
          else d[o + 3] = 0;
        }
      }
    }
    this.g.putImageData(img, 0, 0);
  }

  /** Blit at the (pixel-snapped) feet position. `scale` is the debug overall scale (visual only). */
  blit(target: CanvasRenderingContext2D, feetX: number, feetY: number, alpha = 1, scale = 1): void {
    target.globalAlpha = alpha;
    const fx = Math.round(feetX), fy = Math.round(feetY);
    if (scale === 1) target.drawImage(this.canvas, fx - OX, fy - OY);
    else target.drawImage(this.canvas, Math.round(fx - OX * scale), Math.round(fy - OY * scale), Math.round(SIZE * scale), Math.round(SIZE * scale));
    target.globalAlpha = 1;
  }

  /** Debug: the reference idle image (game scale) beside the character, feet aligned. */
  drawReference(target: CanvasRenderingContext2D, feetX: number, feetY: number, scale = 1): void {
    const im = referenceImage(this.look);
    const r = LOOKS[this.look].rig.reference;
    if (!im || !r) return;
    const x = Math.round(feetX + 70 * scale + r.x * scale), y = Math.round(feetY + r.y * scale);
    target.drawImage(im, x, y, Math.round(im.width * scale), Math.round(im.height * scale));
  }

  private cmp: { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; ref: Uint8ClampedArray | null; look: LookId; diff: HTMLCanvasElement } | null = null;
  /** Last assembly comparison: differing pixels / opaque pixels of the original. */
  readonly assembly = { diff: -1, total: 0 };

  /**
   * 조립 검증 모드: original | assembled rest pose | overlay | mismatch map, all at the same
   * integer scale, drawn in screen space. The character canvas must hold the rest pose
   * facing right (AnimationController.display.assemblyCheck). Also counts the pixels that
   * differ from the original (alpha or colour).
   */
  drawAssemblyPanel(target: CanvasRenderingContext2D, x: number, y: number, scale: number, overlayAlpha: number): void {
    const im = referenceImage(this.look);
    const r = LOOKS[this.look].rig.reference;
    if (!im || !r) return;
    const W = im.width, H = im.height;
    if (!this.cmp || this.cmp.look !== this.look) {
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const d = document.createElement('canvas'); d.width = W; d.height = H;
      this.cmp = { canvas: c, g: c.getContext('2d', { willReadFrequently: true })!, ref: null, look: this.look, diff: d };
    }
    const cmp = this.cmp;
    const g = cmp.g;
    if (!cmp.ref) {
      g.clearRect(0, 0, W, H);
      g.drawImage(im, 0, 0);
      cmp.ref = g.getImageData(0, 0, W, H).data.slice();
    }
    // assembled figure in the original's pixel frame
    g.clearRect(0, 0, W, H);
    g.drawImage(this.canvas, -(OX + r.x), -(OY + r.y));
    const a = g.getImageData(0, 0, W, H).data;
    const ref = cmp.ref;
    const dg = cmp.diff.getContext('2d')!;
    const dd = dg.createImageData(W, H);
    let diff = 0, total = 0;
    for (let i = 0; i < a.length; i += 4) {
      const ro = ref[i + 3] > 0, ao = a[i + 3] > 0;
      if (ro) total++;
      const bad = ro !== ao || (ro && (ref[i] !== a[i] || ref[i + 1] !== a[i + 1] || ref[i + 2] !== a[i + 2]));
      if (bad) { diff++; dd.data[i] = 255; dd.data[i + 1] = 40; dd.data[i + 2] = 40; dd.data[i + 3] = 255; }
      else if (ro) { dd.data[i] = 110; dd.data[i + 1] = 110; dd.data[i + 2] = 120; dd.data[i + 3] = 255; }
    }
    dg.putImageData(dd, 0, 0);
    this.assembly.diff = diff;
    this.assembly.total = total;
    const sw = W * scale, sh = H * scale, gap = 6, pad = 4;
    // mismatch map at full scale when four slots fit the 640px view, else a 1x inset
    const four = pad * 2 + sw * 4 + gap * 3 <= 632;
    const dw = four ? sw : W, dh = four ? sh : H;
    const panelW = pad * 2 + sw * 3 + gap * 3 + dw;
    target.fillStyle = 'rgba(12,8,22,0.88)';
    target.fillRect(x, y, panelW, pad * 2 + sh + 22);
    const slot = (k: number) => [x + pad + k * (sw + gap), y + pad + 10] as const;
    target.fillStyle = '#3a6b4a';
    for (let k = 0; k < 3; k++) target.fillRect(slot(k)[0], slot(k)[1], sw, sh);
    target.fillRect(slot(3)[0], slot(3)[1], dw, dh);
    target.imageSmoothingEnabled = false;
    let [sx, sy] = slot(0); target.drawImage(im, sx, sy, sw, sh);
    [sx, sy] = slot(1); target.drawImage(cmp.canvas, sx, sy, sw, sh);
    [sx, sy] = slot(2); target.drawImage(im, sx, sy, sw, sh);
    target.globalAlpha = overlayAlpha; target.drawImage(cmp.canvas, sx, sy, sw, sh); target.globalAlpha = 1;
    [sx, sy] = slot(3); target.drawImage(cmp.diff, sx, sy, dw, dh);
    const labels = ['원본', '조립 결과', `겹치기 ${Math.round(overlayAlpha * 100)}%`, '불일치'];
    target.font = '8px monospace';
    target.textAlign = 'left';
    target.fillStyle = '#e8e0f0';
    labels.forEach((l, k) => target.fillText(l, slot(k)[0], y + pad + 7));
    target.fillStyle = diff === 0 ? '#9cff9c' : '#ff8080';
    target.fillText(`[조립 검증] 불일치 ${diff}px / 원본 ${total}px · 애니메이션·보조 물리 정지 · 같은 배율 ×${scale}`, x + pad, y + pad + 10 + sh + 10);
  }

  /** Copy the current silhouette (for after-images). */
  snapshot(): HTMLCanvasElement {
    const c = this.pool.pop() ?? document.createElement('canvas');
    c.width = SIZE; c.height = SIZE;
    const g = c.getContext('2d')!;
    g.clearRect(0, 0, SIZE, SIZE);
    g.drawImage(this.canvas, 0, 0);
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = PAL.thread;
    g.fillRect(0, 0, SIZE, SIZE);
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  release(c: HTMLCanvasElement): void { if (this.pool.length < 24) this.pool.push(c); }

  static readonly OX = OX;
  static readonly OY = OY;
}
