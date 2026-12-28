import { VIEW_H, VIEW_W } from '../../camera/Camera';

type G = CanvasRenderingContext2D;
/** Repeatable 0..1 per whole number. */
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

let grain: HTMLCanvasElement[] | null = null;
/** Six sheets of noise, half the size of the picture. */
function sheets(): HTMLCanvasElement[] {
  if (grain) return grain;
  grain = [];
  for (let k = 0; k < 6; k++) {
    const c = document.createElement('canvas');
    c.width = VIEW_W / 2; c.height = VIEW_H / 2;
    const g = c.getContext('2d')!, d = g.createImageData(c.width, c.height);
    for (let y = 0; y < c.height; y++) {
      const row = hash(y * 3 + k * 977) ** 3; // some lines carry more than others, as tape does
      for (let x = 0; x < c.width; x++) {
        const i = (y * c.width + x) * 4, v = Math.random();
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v < 0.5 ? 0 : 255;
        d.data[i + 3] = Math.random() * (70 + row * 185);
      }
    }
    g.putImageData(d, 0, 0);
    grain.push(c);
  }
  return grain;
}

let copy: HTMLCanvasElement | null = null, over: HTMLCanvasElement | null = null;

/**
 * The old tape (명세 21), laid over a finished picture, dialogue box included: colours out, faint grain and
 * scan lines, a band that slips aside now and then, and `noise` 0..1 of static. The picture never blinks:
 * brightness moves slowly and by little, and static comes and goes over tenths of a second.
 * `target` may be finer than the game's pixels (the standing illustration is): the tape's own marks keep their size.
 */
export function drawVhs(target: G, t: number, noise: number): void {
  const w = VIEW_W, h = VIEW_H, W = target.canvas.width, H = target.canvas.height, k = W / w;
  target.save();
  target.setTransform(1, 0, 0, 1, 0, 0);
  target.imageSmoothingEnabled = false;
  target.globalAlpha = 1;
  target.globalCompositeOperation = 'saturation';
  target.fillStyle = '#808080';
  target.fillRect(0, 0, W, H);
  target.globalCompositeOperation = 'source-over';
  // lines that slip sideways: one short slip every few seconds, more of them in static
  const slot = Math.floor(t / 2.7), at = slot * 2.7 + hash(slot) * 2.2, slip = t - at;
  const slips: [y: number, h: number, dx: number][] = [];
  if (slip >= 0 && slip < 0.16) slips.push([hash(slot + 50) * 190, 8 + hash(slot + 90) * 26, (hash(slot + 7) - 0.5) * 12]);
  const step = Math.floor(t * 14);
  if (noise > 0.08) for (let i = 0; i < Math.round(noise * 11); i++) slips.push([hash(step * 13 + i) * h, 4 + hash(step + i * 31) * 22, (hash(step * 7 + i * 5) - 0.5) * 46 * noise]);
  if (slips.length) {
    copy ??= document.createElement('canvas');
    if (copy.width !== W || copy.height !== H) { copy.width = W; copy.height = H; }
    const c = copy.getContext('2d')!;
    c.globalCompositeOperation = 'copy';
    c.drawImage(target.canvas, 0, 0);
  }
  // everything that lies on the picture, in game pixels, laid over it at once
  if (!over) { over = document.createElement('canvas'); over.width = w; over.height = h; }
  const g = over.getContext('2d')!;
  g.clearRect(0, 0, w, h);
  g.save();
  g.imageSmoothingEnabled = false;
  for (const [y, hh, dx] of slips) {
    const yy = Math.round(y), n = Math.min(Math.round(hh), h - Math.round(y)), d = Math.round(dx);
    if (n <= 0) continue;
    target.drawImage(copy!, 0, yy * k, W, n * k, d * k, yy * k, W, n * k);
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, yy, w, 1);
  }
  // scan lines, and one broad soft line that wanders down
  g.fillStyle = 'rgba(0,0,0,0.13)';
  for (let y = 0; y < h; y += 2) g.fillRect(0, y, w, 1);
  const roll = ((t * 23) % (h + 120)) - 60;
  for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + 0.008 * i})`; g.fillRect(0, Math.round(roll + i * 4), w, 44 - i * 8); }
  // grain: always a little; static on top of it
  const s = sheets(), a = s[step % 6], b = s[(step * 5 + 2) % 6];
  g.globalAlpha = 0.07;
  g.drawImage(a, 0, 0, w, h);
  if (noise > 0) {
    g.globalAlpha = Math.min(0.72, noise * 0.72);
    g.drawImage(b, 0, 0, w, h);
    g.globalAlpha = noise;
    for (let i = 0; i < 5; i++) { const y = Math.round(hash(step * 3 + i * 17) * h); g.fillStyle = i % 2 ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)'; g.fillRect(0, y, w, 1 + Math.round(hash(step + i) * 3)); }
  }
  // the head-switching strip at the very bottom edge
  g.globalAlpha = 0.35;
  g.drawImage(a, 0, 0, w / 2, 3, Math.round(hash(step) * 14) - 7, h - 3, w + 14, 3);
  g.globalAlpha = 1;
  // edges of the tube, and the slow breathing of the light
  const v = g.createRadialGradient(w / 2, h / 2, 190, w / 2, h / 2, 400);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.fillStyle = `rgba(0,0,0,${0.03 + 0.03 * Math.sin(t * 1.7)})`; g.fillRect(0, 0, w, h);
  g.restore();
  target.drawImage(over, 0, 0, W, H);
  target.restore();
}
