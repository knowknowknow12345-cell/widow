import { VIEW_H, VIEW_W } from '../camera/Camera';
import { MEMORIES_OPEN, THREAD_CROSS, type MemoriesMenu } from '../story/MemoriesMenu';
import { MEMORIES_TEXT, PLACE_IDS, PLACE_INFO, type PlaceId } from '../story/MemoriesText';
import { FONT, FONT_BOLD } from './Fonts';
import { drawCrossing, memoryImage } from './MemoryRenderer';
import { drawWeaponIcon, preloadWeaponIcons } from './WeaponIcons';

const CARD = { x: 22, y: 70, w: 190, h: 198, gap: 13, pic: 88 };
const PINK = '#ff4fa8', SOFT = '#ff8cc6', WHITE = '#f3eef6', DIM = '#8d829e';
const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** MEMORIES 선택 화면: quiet, dark violet, a few threads between the parts. Reads the menu only. */
export class MemoriesRenderer {
  constructor() { preloadWeaponIcons(); for (const p of PLACE_IDS) memoryImage(p, 'thumbnail.png'); }

  draw(g: CanvasRenderingContext2D, m: MemoriesMenu): void {
    const t = m.time, open = clamp(t / MEMORIES_OPEN);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    const bg = g.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, '#0a0713'); bg.addColorStop(0.55, '#150d24'); bg.addColorStop(1, '#090610');
    g.fillStyle = bg; g.fillRect(0, 0, VIEW_W, VIEW_H);
    this.threads(g, m, t, open);
    g.save();
    g.globalAlpha = open;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = FONT_BOLD; g.fillStyle = WHITE;
    let x = 22; for (const c of MEMORIES_TEXT.title) { g.fillText(c, x, 28); x += Math.ceil(g.measureText(c).width) + 3; }
    g.font = FONT; g.fillStyle = SOFT; g.fillText(MEMORIES_TEXT.sub, x + 8, 28);
    g.fillStyle = '#c9bed6'; g.fillText(MEMORIES_TEXT.ask, 22, 50);
    g.textAlign = 'right'; g.font = FONT_BOLD; g.fillStyle = m.ready ? PINK : WHITE; g.fillText(`${m.chosen.length}/${m.need}`, VIEW_W - 22, 50);
    if (m.refused) { g.font = FONT; g.globalAlpha = open * clamp((1.8 - m.refused.t) / 0.4); g.fillStyle = SOFT; g.fillText(MEMORIES_TEXT[m.refused.why], VIEW_W - 58, 50); g.globalAlpha = open; }
    g.restore();
    PLACE_IDS.forEach((p, i) => this.card(g, m, p, i, clamp((t - 0.15 - i * 0.12) / 0.45)));
    this.bottom(g, m, open);
    if (m.crossing !== null) {
      drawCrossing(g, m.crossing, 0.9);
      g.fillStyle = `rgba(0,0,0,${clamp((m.crossing - 0.7) / (THREAD_CROSS - 0.8))})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  /** Threads slack across the back; from a chosen card one leads down to its place in the choice. */
  private threads(g: CanvasRenderingContext2D, m: MemoriesMenu, t: number, open: number): void {
    const lines: [number, number, number, number][] = [[-10, 60, 650, 58], [-10, 316, 650, 268], [90, -10, 24, 370], [606, -10, 560, 370], [-10, 190, 650, 214]];
    lines.forEach(([x0, y0, x1, y1], i) => {
      const n = 340;
      for (let q = 0; q < n * open; q++) { const u = q / n, s = Math.sin(u * Math.PI) * (7 + 3 * Math.sin(t * 0.5 + i)); g.fillStyle = `rgba(255,79,168,${0.13 + 0.09 * Math.sin(u * 9 + t * 0.8 + i)})`; g.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + s), 1, 1); }
    });
    m.chosen.forEach((p, k) => {
      const i = PLACE_IDS.indexOf(p), x0 = CARD.x + i * (CARD.w + CARD.gap) + CARD.w / 2, x1 = 22 + k * 206 + 14, y0 = CARD.y + CARD.h, y1 = 290;
      for (let q = 0; q <= 90; q++) { const u = q / 90, e = u * u * (3 - 2 * u); g.fillStyle = `rgba(255,110,184,${0.75})`; g.fillRect(Math.round(x0 + (x1 - x0) * e), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * Math.sin(t * 1.4 + k) * 2), 1 + (Math.abs(x1 - x0) > 90 ? 3 : 0), 1); }
    });
  }

  private card(g: CanvasRenderingContext2D, m: MemoriesMenu, p: PlaceId, i: number, a: number): void {
    if (a <= 0) return;
    const info = PLACE_INFO[p], sel = m.cursor === i, order = m.chosen.indexOf(p), on = order >= 0, gone = !m.open.includes(p);
    const x = CARD.x + i * (CARD.w + CARD.gap), y = CARD.y + Math.round((1 - a) * 10) - (sel ? 2 : 0), { w, h, pic } = CARD;
    g.save();
    g.globalAlpha = a * (gone ? 0.4 : 1);
    g.fillStyle = sel ? '#1d1330' : '#130c20'; g.fillRect(x, y, w, h);
    const im = memoryImage(p, 'thumbnail.png');
    if (im.complete && im.naturalWidth) { // the place itself: a window of its own picture, 1 : 1
      const sw = Math.min(im.naturalWidth, w - 2), sy = Math.round((im.naturalHeight - pic) / 2);
      g.drawImage(im, Math.round((im.naturalWidth - sw) / 2), sy, sw, pic, x + 1, y + 1, w - 2, pic);
    }
    if (!sel && !on) { g.fillStyle = 'rgba(16,9,30,0.38)'; g.fillRect(x + 1, y + 1, w - 2, pic); }
    g.fillStyle = on ? PINK : sel ? '#b088c0' : '#33254a';
    g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); g.fillRect(x, y + pic + 1, w, 1);
    if (sel) { g.fillStyle = PINK; for (const [cx, cy, sx, sy] of [[x - 2, y - 2, 1, 1], [x + w + 1, y - 2, -1, 1], [x - 2, y + h + 1, 1, -1], [x + w + 1, y + h + 1, -1, -1]]) { g.fillRect(sx > 0 ? cx : cx - 8, cy, 9, 1); g.fillRect(cx, sy > 0 ? cy : cy - 8, 1, 9); } }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    let ty = y + pic + 17;
    g.font = FONT_BOLD; g.fillStyle = WHITE; g.fillText(info.name, x + 9, ty);
    g.font = FONT; g.fillStyle = '#a99db8';
    for (const l of lines(g, info.text, w - 18)) { ty += 14; g.fillText(l, x + 9, ty); }
    ty = y + pic + 54;
    g.fillStyle = '#33254a'; g.fillRect(x + 9, ty, w - 18, 1);
    g.fillStyle = SOFT; g.fillText(info.kind, x + 9, ty + 15);
    g.font = FONT_BOLD; g.fillStyle = WHITE; g.fillText(info.ability, x + 9, ty + 31);
    g.font = FONT; g.fillStyle = DIM; g.fillText(info.code, x + 9, ty + 46);
    if (on) { // order of the visit
      g.fillStyle = PINK; g.fillRect(x + w - 25, y + 6, 19, 19); g.fillStyle = '#140a1c'; g.font = FONT_BOLD; g.textAlign = 'center'; g.fillText(String(order + 1), x + w - 15, y + 20);
    }
    g.restore();
  }

  private bottom(g: CanvasRenderingContext2D, m: MemoriesMenu, open: number): void {
    g.save(); g.globalAlpha = open; g.textBaseline = 'alphabetic';
    for (let k = 0; k < m.need; k++) {
      const x = 22 + k * 206, y = 290, p = m.chosen[k];
      g.fillStyle = 'rgba(19,12,32,0.9)'; g.fillRect(x, y, 196, 42); g.fillStyle = p ? PINK : '#33254a'; g.fillRect(x, y, 196, 1); g.fillRect(x, y + 41, 196, 1); g.fillRect(x, y, 1, 42);
      g.textAlign = 'left'; g.font = FONT_BOLD; g.fillStyle = p ? PINK : DIM; g.fillText(String(k + 1), x + 9, y + 25);
      if (p) {
        drawWeaponIcon(g, PLACE_INFO[p].icon, x + 40, y + 21);
        g.fillStyle = WHITE; g.fillText(PLACE_INFO[p].ability, x + 62, y + 18); g.font = FONT; g.fillStyle = DIM; g.fillText(PLACE_INFO[p].name, x + 62, y + 34);
      } else { g.font = FONT; g.fillStyle = '#5c5070'; g.fillText(MEMORIES_TEXT.empty, x + 28, y + 25); }
    }
    const x = 440, y = 290, sel = m.cursor === 3, on = m.ready;
    g.fillStyle = sel ? (on ? PINK : '#3a2748') : on ? 'rgba(255,79,168,0.2)' : 'rgba(19,12,32,0.9)'; g.fillRect(x, y, 178, 42);
    g.fillStyle = on || sel ? PINK : '#33254a'; g.fillRect(x, y, 178, 1); g.fillRect(x, y + 41, 178, 1); g.fillRect(x, y, 1, 42); g.fillRect(x + 177, y, 1, 42);
    g.textAlign = 'center'; g.font = FONT_BOLD; g.fillStyle = on ? (sel ? '#1a0a16' : WHITE) : '#6a5e7c'; g.fillText(MEMORIES_TEXT.confirm, x + 89, y + 25);
    g.font = FONT; g.fillStyle = '#6f6382'; g.fillText('←→ 이동   Z 선택·해제   ↓ 확정   ESC 돌아가기', VIEW_W / 2, 350);
    g.restore();
  }
}

function lines(g: CanvasRenderingContext2D, t: string, w: number): string[] {
  const out: string[] = []; let l = '';
  for (const word of t.split(' ')) { const n = l ? `${l} ${word}` : word; if (l && g.measureText(n).width > w) { out.push(l); l = word; } else l = n; }
  return l ? [...out, l] : out;
}
