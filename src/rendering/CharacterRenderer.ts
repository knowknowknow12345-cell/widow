import type { AnimationController } from '../animation/AnimationController';
import type { Bone } from '../animation/Bone';
import { PAL } from './Palette';

const SIZE = 128;
const OX = 64; // offscreen x of the feet
const OY = 92; // offscreen y of the feet (pelvis near the centre)

type PartPainter = (g: CanvasRenderingContext2D, bone: Bone, far: boolean) => void;

const shade = (near: string, far: string, isFar: boolean) => (isFar ? far : near);

/**
 * Part painters, one per PartName. Each draws in the bone's local frame
 * (x along the bone). Swap any of these for a sprite blit later.
 */
const PAINTERS: Record<string, PartPainter> = {
  pelvis: (g) => {
    g.fillStyle = PAL.pants; g.fillRect(-2, -5, 7, 10);
    g.fillStyle = '#121433'; g.fillRect(3, -5, 2, 10);
  },
  torso: (g) => {
    g.fillStyle = PAL.jacket; g.fillRect(-2, -6, 15, 12);
    g.fillStyle = PAL.jacketShade; g.fillRect(-2, -6, 15, 2); g.fillRect(-2, -6, 3, 12);
    g.fillStyle = PAL.shirt; g.fillRect(2, 3, 11, 3); // shirt showing at the open front
    g.fillStyle = PAL.jacketShade; g.fillRect(6, 2, 7, 1); // lapel edge
    g.fillStyle = PAL.shirt; g.fillRect(12, 0, 2, 6); // collar
  },
  head: (g) => {
    g.fillStyle = PAL.skin; g.fillRect(-2, -1, 3, 4); // neck
    g.fillStyle = PAL.skin; g.fillRect(1, -4, 11, 10); // face
    g.fillStyle = PAL.skinShade; g.fillRect(1, -4, 2, 8);
    g.fillStyle = PAL.hair; g.fillRect(3, -8, 11, 6); // back of head
    g.fillStyle = PAL.hair; g.fillRect(10, -8, 6, 15); // crown
    g.fillStyle = PAL.hair; g.fillRect(7, 3, 5, 4); // bangs
    g.fillStyle = PAL.hairShade; g.fillRect(3, -8, 8, 2);
    g.fillStyle = PAL.eye; g.fillRect(5, 3, 3, 2); // pink eye
    g.fillStyle = '#ffffff'; g.fillRect(7, 3, 1, 1);
    g.fillStyle = '#5a2a3a'; g.fillRect(3, 5, 1, 1); // tear mole
    g.fillStyle = PAL.thread; g.fillRect(11, -9, 2, 2); // hair tie
  },
  ponytail: () => { /* drawn from the secondary chain */ },
  upperArm: (g, _b, far) => {
    g.fillStyle = shade(PAL.jacket, PAL.jacketShade, far); g.fillRect(-1, -3, 10, 6);
  },
  forearm: (g, _b, far) => {
    g.fillStyle = shade(PAL.jacket, PAL.jacketShade, far); g.fillRect(0, -2.5, 6, 5);
    g.fillStyle = PAL.shirt; g.fillRect(5, -2.5, 2, 5);
  },
  hand: (g, b, far) => {
    g.fillStyle = shade(PAL.skin, PAL.skinShade, far); g.fillRect(0, -2, 4, 4);
    if (b.name === 'Hand_L') { g.fillStyle = PAL.ring; g.fillRect(2, -2, 1, 1); } // wedding ring
  },
  thigh: (g, _b, far) => {
    g.fillStyle = shade(PAL.pants, PAL.pantsShade, far); g.fillRect(-1, -3.5, 14, 7);
  },
  shin: (g, _b, far) => {
    g.fillStyle = shade(PAL.pants, PAL.pantsShade, far); g.fillRect(0, -3, 12, 6);
  },
  foot: (g) => {
    g.fillStyle = PAL.shoes; g.fillRect(-3, -2, 9, 4);
    g.fillStyle = '#3a3a44'; g.fillRect(-3, 2, 9, 1);
  },
};

/**
 * Renders the rig into an offscreen canvas, then hard-thresholds alpha and adds
 * a 1px outline so rotated parts stay crisp pixel art.
 */
export class CharacterRenderer {
  readonly canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private pool: HTMLCanvasElement[] = [];

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = SIZE;
    this.canvas.height = SIZE;
    this.g = this.canvas.getContext('2d', { willReadFrequently: true })!;
  }

  /** Paint the character; returns the canvas and its offset (to add to the feet position). */
  paint(anim: AnimationController, feetX: number, feetY: number, facing: number, opts: { flash?: boolean; tint?: string } = {}): void {
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.imageSmoothingEnabled = false;
    const rig = anim.rig;
    const toLocal = (p: { x: number; y: number }) => ({ x: p.x - feetX + OX, y: p.y - feetY + OY });

    // ponytail + jacket tail behind the body
    this.drawChain(anim.ponytail.points.map(toLocal), [5, 4, 3], PAL.hair, PAL.hairShade);
    this.drawChain(anim.jacket.points.map(toLocal), [5, 3], PAL.jacketShade, PAL.jacketShade);

    for (const bone of rig.drawOrder()) {
      const painter = PAINTERS[bone.part!];
      const w = bone.world;
      g.setTransform(facing * w.a, w.b, facing * w.c, w.d, OX + facing * w.e, OY + w.f);
      painter(g, bone, bone.name.endsWith('_R'));
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    this.postProcess(opts.flash ?? false, opts.tint);
  }

  private drawChain(pts: { x: number; y: number }[], widths: number[], color: string, edge: string): void {
    const g = this.g;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      g.strokeStyle = i === pts.length - 2 ? edge : color;
      g.lineWidth = widths[i] ?? 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.lineTo(b.x, b.y);
      g.stroke();
    }
  }

  private postProcess(flash: boolean, tint?: string): void {
    const img = this.g.getImageData(0, 0, SIZE, SIZE);
    const d = img.data;
    const solid = new Uint8Array(SIZE * SIZE);
    for (let i = 0; i < SIZE * SIZE; i++) solid[i] = d[i * 4 + 3] >= 110 ? 1 : 0;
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
          if (n && !tint) { d[o] = or; d[o + 1] = og; d[o + 2] = ob; d[o + 3] = 255; }
          else d[o + 3] = 0;
        }
      }
    }
    this.g.putImageData(img, 0, 0);
  }

  /** Blit at the (pixel-snapped) feet position. */
  blit(target: CanvasRenderingContext2D, feetX: number, feetY: number, alpha = 1): void {
    target.globalAlpha = alpha;
    target.drawImage(this.canvas, Math.round(feetX) - OX, Math.round(feetY) - OY);
    target.globalAlpha = 1;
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
