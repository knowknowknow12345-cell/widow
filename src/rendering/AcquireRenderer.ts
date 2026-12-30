import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { AtItemId } from '../config/AtParts';
import { ACQUIRE, ACQUIRE_TEXT, GAUGE, acquireCard } from '../story/AcquireText';
import { FONT, FONT_BOLD } from './Fonts';
import { drawPartIcon, partColor } from './PartIcons';

type G = CanvasRenderingContext2D;
const BIG = '24px Galmuri11Bold, Galmuri11, monospace', HUGE = '36px Galmuri11Bold, Galmuri11, monospace';

/** The band of an acquired part / core over the darkened screen (`t`: seconds since it was touched). Black, pink, white. */
export function drawAcquireCard(g: G, id: AtItemId, capacity: number, t: number, clock: number, wrap: (g: G, s: string, w: number) => string[]): void {
  const s = t - ACQUIRE.absorb;
  if (s < 0) return;
  const c = acquireCard(id, capacity), open = 1 - (1 - Math.min(1, s / 0.26)) ** 3, H = c.core ? 176 : 164, h = Math.round(H * open);
  const cy = VIEW_H / 2 - 10, y = Math.round(cy - h / 2), top = Math.round(cy - H / 2), slope = 26;
  g.save();
  g.fillStyle = `rgba(3,3,10,${0.66 * open})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  if (c.core) { // light behind the band
    g.fillStyle = '#ff4fa8';
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2 + clock * 0.25; g.globalAlpha = 0.1 * open; g.beginPath(); g.moveTo(VIEW_W / 2, cy); g.lineTo(VIEW_W / 2 + Math.cos(a) * 420, cy + Math.sin(a) * 420); g.lineTo(VIEW_W / 2 + Math.cos(a + 0.14) * 420, cy + Math.sin(a + 0.14) * 420); g.fill(); }
    g.globalAlpha = 1;
  }
  // slanted band
  const band = (yy: number, hh: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.moveTo(0, yy + slope / 2); g.lineTo(VIEW_W, yy - slope / 2); g.lineTo(VIEW_W, yy + hh - slope / 2); g.lineTo(0, yy + hh + slope / 2); g.fill(); };
  band(y, h, '#0b0914');
  g.save(); g.beginPath(); g.moveTo(0, y + slope / 2); g.lineTo(VIEW_W, y - slope / 2); g.lineTo(VIEW_W, y + h - slope / 2); g.lineTo(0, y + h + slope / 2); g.clip();
  g.fillStyle = '#171128'; for (let i = -10; i < 44; i++) { const x = i * 18 + ((clock * 14) % 18); g.beginPath(); g.moveTo(x, y + h + 20); g.lineTo(x + 60, y - 20); g.lineTo(x + 66, y - 20); g.lineTo(x + 6, y + h + 20); g.fill(); }
  g.restore();
  band(y, 2, '#ff4fa8'); band(y + h - 2, 2, '#ff4fa8'); band(y + 5, 1, '#7a2a58'); band(y + h - 6, 1, '#7a2a58');
  g.globalAlpha = Math.max(0, Math.min(1, (s - 0.14) / 0.2));
  // the thing itself
  const ix = 148, r = 46 + Math.sin(clock * 3) * 2;
  g.strokeStyle = partColor(id); g.lineWidth = 1;
  for (const k of [0, 1]) { g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + (k ? -clock : clock) * 0.4; const q = r + k * 9; if (i) g.lineTo(ix + Math.cos(a) * q, cy + Math.sin(a) * q); else g.moveTo(ix + Math.cos(a) * q, cy + Math.sin(a) * q); } g.stroke(); }
  drawPartIcon(g, id, ix, cy, 2 + (s < 0.4 ? (0.4 - s) * 2 : 0));
  const x = 244;
  g.textBaseline = 'top'; g.textAlign = 'left';
  g.font = FONT_BOLD; g.fillStyle = '#ff8cc6'; g.fillText(c.head, x, top + 18);
  if (c.core) {
    g.fillStyle = '#ffffff'; g.font = BIG; g.fillText(c.code, x, top + 42);
    g.font = FONT; g.fillStyle = '#c9b8d8'; g.fillText(c.name, x, top + 72);
    const pop = s < 0.9 ? 0 : Math.min(1, (s - 0.9) / 0.2), [a, b] = c.text.split(' → ');
    g.font = HUGE; g.fillStyle = '#9a8eae'; g.fillText(a, x, top + 96);
    g.fillStyle = '#ff4fa8'; for (let i = 0; i < 9; i++) g.fillRect(x + 62 + i, top + 108 + i, 2, 19 - i * 2); g.fillRect(x + 40, top + 115, 24, 5);
    g.globalAlpha *= pop; g.fillStyle = '#ffffff'; g.fillText(b, x + 88, top + 96 - Math.round((1 - pop) * 8));
    g.globalAlpha = Math.max(0, Math.min(1, (s - 0.14) / 0.2));
    // the gauge of her capacity: every unit she had, and the new one filling up
    const n = Number(b), k = Math.max(0, Math.min(1, (s - GAUGE.at) / GAUGE.seconds)), cw = Math.min(22, Math.floor(200 / n)), gx = x, gy = top + 142;
    g.fillStyle = '#241a38'; g.fillRect(gx - 3, gy - 3, cw * (n - 1) + 4 + Math.round(cw * k), 16);
    g.fillStyle = '#ff4fa8'; g.fillRect(gx - 3, gy - 3, 1, 16); g.fillRect(gx + cw * (n - 1) + Math.round(cw * k), gy - 3, 1, 16);
    for (let i = 0; i < n; i++) {
      const fill = i < n - 1 ? 1 : k, w = Math.round((cw - 3) * fill);
      g.fillStyle = i < n - 1 ? '#a83a78' : '#ff4fa8'; g.fillRect(gx + i * cw, gy, w, 10);
      g.fillStyle = i < n - 1 ? '#d96aa6' : '#ffffff'; g.fillRect(gx + i * cw, gy, w, 2);
      if (i === n - 1 && k > 0 && k < 1) for (let q = 0; q < 6; q++) { const u = (clock * 2.3 + q * 0.17) % 1; g.fillStyle = '#ffd0ea'; g.fillRect(gx + i * cw + w + Math.round((1 - u) * 34), gy + 5 + Math.round(Math.sin(q * 2.1) * (1 - u) * 18), 2, 2); }
    }
    g.globalAlpha = pop;
  } else {
    g.fillStyle = '#ffffff'; g.font = BIG; g.fillText(c.code, x, top + 36);
    g.font = FONT_BOLD; g.fillStyle = '#ffb3dc'; g.fillText(c.name, x, top + 64);
    g.font = FONT; g.fillStyle = '#f3e6cf';
    const lines = wrap(g, c.text, VIEW_W - x - 24);
    lines.forEach((l, i) => g.fillText(l, x, top + (lines.length > 2 ? 82 : 86) + i * (lines.length > 2 ? 14 : 15)));
    g.font = FONT_BOLD; g.fillStyle = '#ff4fa8'; g.fillText(c.foot, x, top + (lines.length > 2 ? 128 : 122));
  }
  g.font = FONT; g.textAlign = 'center';
  if (!c.core) { g.fillStyle = '#c9b8d8'; g.fillText(ACQUIRE_TEXT.note, VIEW_W / 2, cy + H / 2 + 24); }
  if (t >= ACQUIRE.close) { g.fillStyle = Math.floor(clock * 2) % 2 ? '#ff8cc6' : '#ffffff'; g.fillText('Z / Enter', VIEW_W / 2, cy + H / 2 + 44); }
  g.restore();
}
