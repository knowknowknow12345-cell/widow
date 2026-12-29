import { VIEW_H, VIEW_W } from '../camera/Camera';
import { MEMORIES_OPEN, THREAD_CROSS, type MemoriesMenu } from '../story/MemoriesMenu';
import { MEMORIES_TEXT, PLACE_IDS, PLACE_INFO, type PlaceId } from '../story/MemoriesText';
import { FONT, FONT_BOLD } from './Fonts';
import { drawCrossing, memoryImage } from './MemoryRenderer';
import { drawWeaponIcon, preloadWeaponIcons } from './WeaponIcons';

const CARD = { x: 22, y: 70, w: 190, h: 198, gap: 13, pic: 88 };
/** Cards on the screen at once. */
const SHOWN = 3;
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
    // three cards side by side; with more places the row moves along with the cursor
    const first = Math.max(0, Math.min(PLACE_IDS.length - SHOWN, m.cursor - 1)), row = PLACE_IDS.slice(first, first + SHOWN);
    this.threads(g, t, open, m.chosen ? row.indexOf(m.chosen) : -1);
    g.save();
    g.globalAlpha = open;
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.font = FONT_BOLD; g.fillStyle = WHITE;
    let x = 22; for (const c of MEMORIES_TEXT.title) { g.fillText(c, x, 28); x += Math.ceil(g.measureText(c).width) + 3; }
    g.font = FONT; g.fillStyle = SOFT; g.fillText(MEMORIES_TEXT.sub, x + 8, 28);
    g.fillStyle = '#c9bed6'; g.fillText(MEMORIES_TEXT.ask, 22, 52);
    g.textAlign = 'right'; g.fillStyle = WHITE; g.globalAlpha = open * clamp((t - 0.5) / 0.8); g.fillText(MEMORIES_TEXT.where, VIEW_W - 22, 28);
    if (m.refused) { g.globalAlpha = open * clamp((1.8 - m.refused.t) / 0.4); g.fillStyle = SOFT; g.fillText({ done: MEMORIES_TEXT.done, locked: MEMORIES_TEXT.lockedWhy, notYet: MEMORIES_TEXT.notYet }[m.refused.why], VIEW_W - 22, 52); }
    g.restore();
    row.forEach((p, i) => this.card(g, m, p, i, clamp((t - 0.15 - i * 0.12) / 0.45)));
    if (first > 0) this.more(g, 10, -1, t);
    if (first + SHOWN < PLACE_IDS.length) this.more(g, VIEW_W - 10, 1, t);
    this.bottom(g, m, open);
    if (m.ask !== null && m.crossing === null) this.question(g, m.ask);
    if (m.crossing !== null) {
      drawCrossing(g, m.crossing, 0.9);
      g.fillStyle = `rgba(0,0,0,${clamp((m.crossing - 0.7) / (THREAD_CROSS - 0.8))})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  private more(g: CanvasRenderingContext2D, x: number, dir: 1 | -1, t: number): void {
    const o = Math.round(Math.sin(t * 4)) * dir;
    g.fillStyle = PINK; for (let i = 0; i < 6; i++) g.fillRect(x + o + dir * (i - 3), 170 - (5 - i), 1, 11 - i * 2);
  }

  /** Threads slack across the back; the chosen card is wound in them, and one leads down to its place under the cards. */
  private threads(g: CanvasRenderingContext2D, t: number, open: number, at: number): void {
    const lines: [number, number, number, number][] = [[-10, 60, 650, 58], [-10, 316, 650, 268], [90, -10, 24, 370], [606, -10, 560, 370], [-10, 190, 650, 214]];
    lines.forEach(([x0, y0, x1, y1], i) => {
      const n = 340;
      for (let q = 0; q < n * open; q++) { const u = q / n, s = Math.sin(u * Math.PI) * (7 + 3 * Math.sin(t * 0.5 + i)); g.fillStyle = `rgba(255,79,168,${0.13 + 0.09 * Math.sin(u * 9 + t * 0.8 + i)})`; g.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + s), 1, 1); }
    });
    if (at < 0) return;
    const x0 = CARD.x + at * (CARD.w + CARD.gap) + CARD.w / 2, x1 = 60, y0 = CARD.y + CARD.h, y1 = 290;
    for (let q = 0; q <= 200; q++) { const u = q / 200, e = u * u * (3 - 2 * u); g.fillStyle = 'rgba(255,110,184,0.75)'; g.fillRect(Math.round(x0 + (x1 - x0) * e), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * Math.sin(t * 1.4) * 2), 3, 1); }
  }

  private card(g: CanvasRenderingContext2D, m: MemoriesMenu, p: PlaceId, i: number, a: number): void {
    if (a <= 0) return;
    const info = PLACE_INFO[p], sel = !m.onButton && PLACE_IDS[m.cursor] === p, on = m.chosen === p, state = m.stateOf(p), gone = state !== 'open';
    const x = CARD.x + i * (CARD.w + CARD.gap), y = CARD.y + Math.round((1 - a) * 10) - (sel ? 2 : 0), { w, h, pic } = CARD;
    g.save();
    g.globalAlpha = a;
    g.fillStyle = sel ? '#1d1330' : '#130c20'; g.fillRect(x, y, w, h);
    const im = memoryImage(p, 'thumbnail.png');
    if (im.complete && im.naturalWidth) { // the place itself: a window of its own picture, 1 : 1
      const sw = Math.min(im.naturalWidth, w - 2), sy = Math.round((im.naturalHeight - pic) / 2);
      g.drawImage(im, Math.round((im.naturalWidth - sw) / 2), sy, sw, pic, x + 1, y + 1, w - 2, pic);
    }
    if (gone) { // the colours are gone out of it
      g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = a * 0.85; g.fillStyle = '#808080'; g.fillRect(x + 1, y + 1, w - 2, pic); g.restore();
      g.fillStyle = 'rgba(12,8,22,0.55)'; g.fillRect(x + 1, y + 1, w - 2, pic);
    } else if (!sel && !on) { g.fillStyle = 'rgba(16,9,30,0.38)'; g.fillRect(x + 1, y + 1, w - 2, pic); }
    g.fillStyle = on ? PINK : sel ? '#b088c0' : '#33254a';
    g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h); g.fillRect(x, y + pic + 1, w, 1);
    if (sel) { g.fillStyle = gone ? '#8d829e' : PINK; for (const [cx, cy, sx, sy] of [[x - 2, y - 2, 1, 1], [x + w + 1, y - 2, -1, 1], [x - 2, y + h + 1, 1, -1], [x + w + 1, y + h + 1, -1, -1]]) { g.fillRect(sx > 0 ? cx : cx - 8, cy, 9, 1); g.fillRect(cx, sy > 0 ? cy : cy - 8, 1, 9); } }
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    const [main, soft, dim] = gone ? ['#8b8396', '#776d84', '#5f566c'] : [WHITE, SOFT, DIM];
    let ty = y + pic + 17;
    g.font = FONT_BOLD; g.fillStyle = main; g.fillText(info.name, x + 9, ty);
    g.font = FONT; g.fillStyle = gone ? dim : '#a99db8';
    for (const l of lines(g, info.text, w - 18)) { ty += 14; g.fillText(l, x + 9, ty); }
    ty = y + pic + 54;
    g.fillStyle = '#33254a'; g.fillRect(x + 9, ty, w - 18, 1);
    g.fillStyle = soft; g.fillText(info.kind, x + 9, ty + 15);
    g.font = FONT_BOLD; g.fillStyle = main; g.fillText(info.ability, x + 9, ty + 31);
    g.font = FONT; g.fillStyle = dim; g.fillText(info.code, x + 9, ty + 46);
    if (gone) {
      const label = state === 'done' ? MEMORIES_TEXT.completed : MEMORIES_TEXT.locked, cy = y + Math.round(pic / 2);
      g.font = FONT_BOLD; g.textAlign = 'center';
      const lw = Math.ceil(g.measureText(label).width) + 22 + (state === 'locked' ? 16 : 0), lx = Math.round(x + w / 2 - lw / 2);
      g.fillStyle = 'rgba(10,7,19,0.88)'; g.fillRect(lx, cy - 11, lw, 22); g.fillStyle = '#8d829e'; g.fillRect(lx, cy - 11, lw, 1); g.fillRect(lx, cy + 10, lw, 1);
      g.fillStyle = '#d8cde2'; g.fillText(label, x + w / 2 + (state === 'locked' ? 8 : 0), cy + 5);
      if (state === 'locked') { const kx = lx + 9; g.fillRect(kx, cy - 1, 10, 7); g.fillRect(kx + 1, cy - 6, 2, 5); g.fillRect(kx + 7, cy - 6, 2, 5); g.fillRect(kx + 2, cy - 7, 6, 2); }
    }
    if (on) this.wound(g, x, y, w, h, m.time);
    g.restore();
  }

  /** The chosen card: threads wound round its edge. */
  private wound(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number): void {
    const around = 2 * (w + h);
    for (let k = 0; k < 2; k++) for (let q = 0; q < around; q += 1) {
      const off = 1.5 + 2.2 * Math.sin(q * 0.07 + t * 1.6 + k * 2.6);
      const [px, py] = q < w ? [x + q, y - off] : q < w + h ? [x + w + off, y + q - w] : q < 2 * w + h ? [x + w - (q - w - h), y + h + off] : [x - off, y + h - (q - 2 * w - h)];
      g.fillStyle = k ? 'rgba(255,170,214,0.6)' : 'rgba(255,79,168,0.9)'; g.fillRect(Math.round(px), Math.round(py), 1, 1);
    }
  }

  private bottom(g: CanvasRenderingContext2D, m: MemoriesMenu, open: number): void {
    g.save(); g.globalAlpha = open; g.textBaseline = 'alphabetic';
    const p = m.chosen, bx = 22, by = 290;
    g.fillStyle = 'rgba(19,12,32,0.9)'; g.fillRect(bx, by, 402, 42); g.fillStyle = p ? PINK : '#33254a'; g.fillRect(bx, by, 402, 1); g.fillRect(bx, by + 41, 402, 1); g.fillRect(bx, by, 1, 42); g.fillRect(bx + 401, by, 1, 42);
    g.textAlign = 'left';
    if (p) {
      drawWeaponIcon(g, PLACE_INFO[p].icon, bx + 24, by + 21);
      g.font = FONT_BOLD; g.fillStyle = WHITE; g.fillText(PLACE_INFO[p].name, bx + 48, by + 18); g.font = FONT; g.fillStyle = SOFT; g.fillText(`${PLACE_INFO[p].ability}  ${PLACE_INFO[p].code}`, bx + 48, by + 34);
    } else { g.font = FONT; g.fillStyle = '#5c5070'; g.fillText(MEMORIES_TEXT.empty, bx + 14, by + 25); }
    const x = 440, y = 290, sel = m.onButton, on = !!p;
    g.fillStyle = sel ? (on ? PINK : '#3a2748') : on ? 'rgba(255,79,168,0.2)' : 'rgba(19,12,32,0.9)'; g.fillRect(x, y, 178, 42);
    g.fillStyle = on || sel ? PINK : '#33254a'; g.fillRect(x, y, 178, 1); g.fillRect(x, y + 41, 178, 1); g.fillRect(x, y, 1, 42); g.fillRect(x + 177, y, 1, 42);
    g.textAlign = 'center'; g.font = FONT_BOLD; g.fillStyle = on ? (sel ? '#1a0a16' : WHITE) : '#6a5e7c'; g.fillText(MEMORIES_TEXT.confirm, x + 89, y + 25);
    g.font = FONT; g.fillStyle = '#6f6382'; g.fillText('←→ 이동   Z 선택   ↓ 확정   ESC 돌아가기', VIEW_W / 2, 350);
    g.restore();
  }

  /** One place, for this rest: asked before it is for good. */
  private question(g: CanvasRenderingContext2D, choice: number): void {
    const w = 340, h = 112, x = (VIEW_W - w) / 2, y = 120, cx = VIEW_W / 2;
    g.fillStyle = 'rgba(4,3,10,0.72)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.fillStyle = '#150d24'; g.fillRect(x, y, w, h); g.fillStyle = PINK; g.fillRect(x, y, w, 1); g.fillRect(x, y + h - 1, w, 1); g.fillStyle = '#6a3a5e'; g.fillRect(x, y, 1, h); g.fillRect(x + w - 1, y, 1, h);
    g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = FONT_BOLD; g.fillStyle = WHITE; g.fillText(MEMORIES_TEXT.sure[0], cx, y + 27);
    g.font = FONT; g.fillStyle = '#c9bed6'; g.fillText(MEMORIES_TEXT.sure[1], cx, y + 47);
    MEMORIES_TEXT.sureOptions.forEach((t, i) => {
      const sel = i === choice, oy = y + 76 + i * 19;
      g.font = sel ? FONT_BOLD : FONT; g.fillStyle = sel ? '#ffffff' : '#9a8eae'; g.fillText(t, cx, oy);
      if (sel) { const k = Math.ceil(g.measureText(t).width / 2) + 12; g.fillStyle = PINK; g.fillRect(cx - k - 4, oy - 7, 4, 4); g.fillRect(cx + k, oy - 7, 4, 4); }
    });
    g.restore();
  }
}

function lines(g: CanvasRenderingContext2D, t: string, w: number): string[] {
  const out: string[] = []; let l = '';
  for (const word of t.split(' ')) { const n = l ? `${l} ${word}` : word; if (l && g.measureText(n).width > w) { out.push(l); l = word; } else l = n; }
  return l ? [...out, l] : out;
}
