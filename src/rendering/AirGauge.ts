import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { GameWorld } from '../core/GameWorld';

/** Shares of the full gauge at which it blinks / at which the screen edges close in (the alarm sound is Water's). */
const LOW = 0.3, CRITICAL = 0.15;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/**
 * Air gauge (STAGE 02 명세 28), under the HP and weapon panels: there while her head is under water, gone again
 * once she has breathed in. Reads state only.
 */
export class AirGauge {
  private shown = 0;
  private last = 0;
  private edge: HTMLCanvasElement | null = null;

  /** `now`: seconds. */
  draw(g: CanvasRenderingContext2D, w: GameWorld, now: number): void {
    const p = w.player, part = Math.max(0, Math.min(1, p.air / w.tuning.airMax));
    const dt = this.last ? Math.min(0.1, now - this.last) : 0;
    this.last = now;
    const on = p.submerged || (part < 1 && !p.dead);
    this.shown = Math.max(0, Math.min(1, this.shown + (on ? dt / 0.15 : -dt / 0.4)));
    if (this.shown <= 0) return;
    const beat = Math.floor(now * (part <= CRITICAL ? 7 : 4)) % 2 === 0;
    if (part <= CRITICAL && p.submerged) {
      g.save();
      g.globalAlpha = (0.55 + 0.45 * (1 - part / CRITICAL)) * (0.78 + 0.22 * Math.sin(now * 9));
      g.drawImage(this.edge ??= makeEdge(), 0, 0);
      g.restore();
    }
    const x = 6, y = 61, critical = part <= CRITICAL, low = part <= LOW;
    g.save();
    g.globalAlpha = this.shown;
    g.fillStyle = 'rgba(4,16,24,0.8)'; g.fillRect(x, y, 112, 15);
    g.fillStyle = low && beat ? '#dffcff' : '#2fa9b8'; g.fillRect(x, y, 112, 1); g.fillRect(x, y + 14, 112, 1);
    g.font = '8px monospace'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = critical ? (beat ? '#ffffff' : '#ff6a6a') : low ? (beat ? '#ffffff' : '#7fe6f2') : '#aef3fa';
    g.fillText('AIR', x + 4, y + 10);
    // ten cells, so the loss is seen at a glance
    const bx = x + 24, bw = 84, fill = Math.round(bw * part);
    g.fillStyle = '#0b2d38'; g.fillRect(bx, y + 4, bw, 7);
    g.fillStyle = critical ? (beat ? '#ffd0c8' : '#ff6a6a') : low && beat ? '#dffcff' : '#46d2e2'; g.fillRect(bx, y + 4, fill, 7);
    if (!critical) { g.fillStyle = '#b8f7ff'; g.fillRect(bx, y + 4, fill, 2); }
    g.fillStyle = 'rgba(4,16,24,0.8)';
    for (let i = 1; i < 10; i++) g.fillRect(bx + Math.round((bw * i) / 10), y + 4, 1, 7);
    g.restore();
  }
}

/** Dark, dithered frame closing in from the screen edges (drawn once, then only blended). */
function makeEdge(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d')!, img = g.createImageData(VIEW_W, VIEW_H);
  for (let y = 0; y < VIEW_H; y++) {
    for (let x = 0; x < VIEW_W; x++) {
      const dx = Math.abs(x - VIEW_W / 2) / (VIEW_W / 2), dy = Math.abs(y - VIEW_H / 2) / (VIEW_H / 2);
      const d = (Math.pow(dx, 3.2) + Math.pow(dy, 3.2)) ** (1 / 3.2);
      const k = Math.max(0, Math.min(1, (d - 0.72) / 0.32)) * 5;
      const step = Math.floor(k) + (k % 1 > (BAYER[(y >> 1) % 4 * 4 + (x >> 1) % 4] + 0.5) / 16 ? 1 : 0);
      const i = (y * VIEW_W + x) * 4;
      img.data[i] = 34; img.data[i + 1] = 6; img.data[i + 2] = 22; img.data[i + 3] = step * 44;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}
