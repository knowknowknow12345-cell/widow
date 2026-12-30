import { VIEW_H, VIEW_W } from '../camera/Camera';
import { PARTS, type PartId } from '../config/AtParts';
import { STANDINGS, type StandingConfig } from '../config/Standings';
import { CUSTOMIZE_SECTIONS, CUSTOMIZE_TEXT, type CustomizeMenu } from '../story/CustomizeMenu';
import { FONT, FONT_BOLD } from './Fonts';
import { drawPartIcon, partColor } from './PartIcons';
import type { StandingRenderer } from './StandingRenderer';

/**
 * CUSTOMIZE / 주인공 세팅 (AT 파츠 명세 23–25), read only: Widow and her numbers on the left, the parts she
 * owns in the middle, the selected one on the right, the capacity on top. Black and navy, pink lines, slants.
 */
type G = CanvasRenderingContext2D;
type Wrap = (g: G, s: string, w: number) => string[];
const C = { bg: '#080914', navy: '#0f1228', panel: '#12152e', line: '#2a2e56', pink: '#ff4fa8', soft: '#ffb3dc', dark: '#7a2a58', text: '#f6f3fa', dim: '#a3a4c4', faint: '#60638a', on: '#ff4fa8' };
const BIG = '24px Galmuri11Bold, Galmuri11, monospace';
const R = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const T = (g: G, s: string, x: number, y: number, c: string, font = FONT): void => { g.font = font; g.fillStyle = c; g.fillText(s, x, y); };
/** Parallelogram, leaning right by `k` px. */
const slant = (g: G, c: string, x: number, y: number, w: number, h: number, k: number): void => { g.fillStyle = c; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w + k, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); };

/** Widow on the left (1080p px, as `screen` in her portrait_config). */
const WIDOW = { scale: 1.12, x: -300, hairTop: 96 };
const LIST = { x: 202, y: 66, w: 200, row: 30, /** Rows on the screen at once; a longer list moves along with the cursor. */ shown: 8 }, INFO = { x: 420, y: 66, w: 204 };

/** First row of the window over a list of `n`: the cursor stays inside it, away from its edges while there is more. */
export const listWindow = (selected: number, n: number, shown = LIST.shown): number => Math.max(0, Math.min(n - shown, selected - Math.floor(shown / 2)));

/** Under everything, with Widow's illustration: on the smooth layer (`k` = device pixels per game pixel). */
export function drawCustomizeBack(g: G, m: CustomizeMenu, standing: StandingRenderer, clock: number, k: number): void {
  const a = 1 - (1 - m.open) ** 3;
  g.save();
  g.scale(k, k);
  g.globalAlpha = Math.min(1, m.open * 2);
  R(g, C.bg, 0, 0, VIEW_W, VIEW_H);
  slant(g, C.navy, -40, 0, 236, VIEW_H, 60);
  slant(g, '#1a1030', 128, 0, 34, VIEW_H, 60); slant(g, C.pink, 164, 0, 3, VIEW_H, 60); slant(g, C.dark, 172, 0, 1, VIEW_H, 60);
  for (let i = 0; i < 7; i++) slant(g, 'rgba(255,79,168,0.05)', -90 + i * 34 + ((clock * 5) % 34), 0, 10, VIEW_H, 60);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(222 * k, 0); g.lineTo(166 * k, VIEW_H * k); g.lineTo(0, VIEW_H * k); g.clip();
  const c = STANDINGS.widow, at: StandingConfig = { ...c, screen: { ...c.screen, ...WIDOW, x: WIDOW.x - (1 - a) * 90 } };
  standing.draw(g, at, c.defaultExpression, clock, a, { cut: 1 });
  g.restore();
  g.restore();
}

/** `tab`: the page beside it can be turned to (MISSION SELECT: her weapons). */
export function drawCustomize(g: G, m: CustomizeMenu, hp: number, maxHp: number, wrap: Wrap, tab: string | null = null): void {
  const a = 1 - (1 - m.open) ** 3, s = m.parts, list = m.list, blink = Math.floor(m.time * 2.5) % 2;
  g.save();
  g.globalAlpha = a;
  g.translate(0, Math.round((1 - a) * 8));
  g.textAlign = 'left'; g.textBaseline = 'top';
  // ---- head line
  R(g, '#05060d', 0, 0, VIEW_W, 44); R(g, C.pink, 0, 43, VIEW_W, 1); R(g, C.dark, 0, 46, VIEW_W, 1);
  slant(g, C.pink, 10, 10, 4, 24, 6); slant(g, C.dark, 17, 10, 2, 24, 6);
  T(g, CUSTOMIZE_TEXT.title, 30, 8, C.text, BIG);
  T(g, CUSTOMIZE_TEXT.sub, 38 + Math.ceil(g.measureText(CUSTOMIZE_TEXT.title).width), 20, C.soft);
  // ---- capacity: number and one slanted cell per point
  const used = m.used, max = s.capacity, no = m.refused !== null, shake = no && m.refused! < 0.3 ? Math.round(Math.sin(m.refused! * 70) * 3) : 0;
  const gx = 340 + shake;
  T(g, 'AT CAPACITY', gx, 9, no ? '#ff6a7a' : C.soft);
  const cell = Math.min(24, Math.floor(196 / max));
  for (let i = 0; i < max; i++) {
    slant(g, '#000000', gx - 1 + i * cell, 23, cell - 2, 13, 5);
    slant(g, i < used ? (m.changed < 0.35 && Math.floor(m.changed * 20) % 2 ? '#ffffff' : no && blink ? '#ff6a7a' : C.pink) : '#262a4e', gx + i * cell, 24, cell - 4, 11, 4);
    if (i < used) slant(g, C.soft, gx + 3 + i * cell, 24, cell - 5, 2, 1);
  }
  g.textAlign = 'right'; T(g, `${used} / ${max}`, VIEW_W - 18 + shake, 11, no ? '#ff6a7a' : C.text, BIG); g.textAlign = 'left';
  // ---- her numbers
  R(g, 'rgba(6,7,16,0.86)', 10, 262, 146, 66); R(g, C.pink, 10, 262, 2, 66); R(g, C.line, 12, 262, 144, 1);
  T(g, 'HP', 20, 268, C.dim); g.textAlign = 'right'; T(g, `${Math.ceil(hp)} / ${maxHp}`, 148, 268, C.text); g.textAlign = 'left';
  R(g, '#3a1020', 20, 283, 128, 4); R(g, '#ff5a7a', 20, 283, 128 * Math.max(0, hp) / maxHp, 4);
  T(g, 'AT 용량', 20, 292, C.dim); g.textAlign = 'right'; T(g, `${used} / ${max}`, 148, 292, C.text); g.textAlign = 'left';
  T(g, '장착 중인 파츠', 20, 309, C.dim); g.textAlign = 'right'; T(g, `${s.equipped.length}`, 148, 309, C.text); g.textAlign = 'left';
  // ---- the page: owned parts
  CUSTOMIZE_SECTIONS.forEach((q, i) => { slant(g, i === m.section ? C.pink : C.panel, LIST.x - 4 + i * 100, 52, 86, 13, 4); T(g, q.label, LIST.x + 10 + i * 100, 53, '#ffffff', FONT_BOLD); });
  R(g, C.line, LIST.x + 92, 64, LIST.w - 92, 1);
  if (!list.length) T(g, CUSTOMIZE_TEXT.empty, LIST.x + 8, LIST.y + 14, C.dim);
  const first = listWindow(m.selected, list.length);
  list.slice(first, first + LIST.shown).forEach((id, i) => row(g, id, LIST.x, LIST.y + 4 + i * LIST.row, first + i === m.selected, s.equipped.includes(id), blink));
  if (list.length > LIST.shown) { // how far down the list she is
    const h = LIST.shown * LIST.row - 6, bar = Math.round(h * LIST.shown / list.length);
    R(g, C.line, LIST.x + LIST.w + 9, LIST.y + 5, 2, h); R(g, C.pink, LIST.x + LIST.w + 9, LIST.y + 5 + (h - bar) * first / (list.length - LIST.shown), 2, bar);
    for (const [on, y, d] of [[first > 0, LIST.y - 1, -1], [first + LIST.shown < list.length, LIST.y + 5 + h, 1]] as const) if (on) for (let i = 0; i < 4; i++) R(g, C.pink, LIST.x + LIST.w + 7 + i, y + (d > 0 ? i : 3 - i) + d * blink, 7 - i * 2, 1);
  }
  const cur = list[m.selected];
  if (cur) info(g, cur, s.equipped.includes(cur), used + PARTS[cur].cost > max, m, wrap);
  if (no) { const w = 188, x = LIST.x, y = 311; slant(g, '#ff3a5a', x, y, w, 22, 6); slant(g, '#2a0612', x + 2, y + 2, w - 4, 18, 5); g.textAlign = 'center'; T(g, CUSTOMIZE_TEXT.full, x + w / 2 + 3, y + 5, '#ffffff', FONT_BOLD); g.textAlign = 'left'; }
  // ---- keys
  R(g, '#05060d', 0, VIEW_H - 24, VIEW_W, 24); R(g, C.dark, 0, VIEW_H - 24, VIEW_W, 1);
  let kx = 18;
  const key = (cap: string, label: string, hot = false): void => {
    g.font = FONT; const cw = Math.ceil(g.measureText(cap).width) + 8;
    R(g, hot && blink ? C.pink : '#2a2c48', kx, VIEW_H - 20, cw, 16); R(g, '#4a4d78', kx, VIEW_H - 5, cw, 1);
    T(g, cap, kx + 4, VIEW_H - 18, C.text); T(g, label, kx + cw + 6, VIEW_H - 18, hot ? C.soft : C.dim);
    kx += cw + 6 + Math.ceil(g.measureText(label).width) + 20;
  };
  key('↑↓', '파츠 선택'); key('Z', cur && s.equipped.includes(cur) ? '해제' : '장착', !!m.lesson && !m.lesson.done && !m.lessonWaits); if (tab) key('←→', tab); key('ESC', '닫기', m.guideOut);
  lesson(g, m, wrap);
  g.restore();
}

function row(g: G, id: PartId, x: number, y: number, sel: boolean, on: boolean, blink: number): void {
  const p = PARTS[id], w = LIST.w, h = LIST.row - 4;
  slant(g, sel ? '#2c1638' : C.panel, x, y, w, h, 6);
  if (sel) { slant(g, C.pink, x, y, w, 1, 0.5); slant(g, C.pink, x, y + h - 1, w, 1, 0.5); slant(g, C.pink, x - 5 - blink, y, 3, h, 6); }
  drawPartIcon(g, id, x + 22, y + h / 2, 0.7, on || sel ? 1 : 0.75);
  g.font = sel ? FONT_BOLD : FONT;
  T(g, p.name, x + (g.measureText(p.name).width > 82 ? 35 : 40), y + 7, on || sel ? C.text : C.dim, sel ? FONT_BOLD : FONT); // the longest keeps clear of its cost
  for (let i = 0; i < p.cost; i++) slant(g, on ? C.pink : '#565a86', x + 144 - (p.cost - i) * 8, y + 9, 5, 9, 2);
  if (on) { slant(g, C.pink, x + w - 52, y + 5, 44, 16, 4); T(g, '장착', x + w - 38, y + 7, '#ffffff'); }
  else { slant(g, '#262a4e', x + w - 52, y + 5, 44, 16, 4); T(g, '미장착', x + w - 44, y + 7, C.faint); }
}

function info(g: G, id: PartId, on: boolean, over: boolean, m: CustomizeMenu, wrap: Wrap): void {
  const { x, y, w } = INFO, p = PARTS[id], cx = x + 44, cy = y + 42, col = partColor(id);
  R(g, C.panel, x, y, w, 262); R(g, C.pink, x, y, w, 1); R(g, C.line, x, y + 261, w, 1); R(g, C.line, x + w - 1, y, 1, 262);
  g.fillStyle = '#191d3e'; g.beginPath(); g.moveTo(x + w - 66, y + 1); g.lineTo(x + w - 1, y + 1); g.lineTo(x + w - 1, y + 66); g.fill();
  g.save(); g.globalAlpha *= 0.5; g.strokeStyle = col; g.beginPath(); for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI * 2 + m.time * 0.3; const q: [number, number] = [cx + Math.cos(a) * 37, cy + Math.sin(a) * 37]; if (i) g.lineTo(...q); else g.moveTo(...q); } g.stroke(); g.restore();
  drawPartIcon(g, id, cx, cy + Math.round(Math.sin(m.time * 2) * 1.5), 1.6);
  g.font = FONT_BOLD;
  const code = wrap(g, p.code, w - 94), two = code.length > 1 ? 8 : 0;
  code.forEach((l, i) => T(g, l, x + 90, y + 18 - two + i * 14, C.pink, FONT_BOLD));
  T(g, p.name, x + 90, y + 34 + two / 2, C.text, FONT_BOLD);
  T(g, `AT COST : ${p.cost}`, x + 90, y + 54, C.soft);
  g.font = FONT;
  const effect = p.origin ? `${p.origin} ${p.effect}` : p.effect, lines = [effect, p.condition, p.caution].reduce((n, t) => n + wrap(g, t, w - 28).length, 0);
  const tight = 82 + lines * 13 + 54 > 243, step = tight ? 12 : 13; // a long text closes up instead of running into the key below
  let yy = y + (tight ? 78 : 82);
  const part = (head: string, body: string, c: string): void => {
    R(g, C.pink, x + 10, yy + 2, 2, 9); T(g, head, x + 17, yy, C.soft); yy += tight ? 13 : 14;
    g.font = FONT; for (const l of wrap(g, body, w - 28)) { T(g, l, x + 17, yy, c); yy += step; }
    yy += tight ? 3 : 4;
  };
  part('효과', effect, C.text); part('작동 조건', p.condition, C.dim); part('주의', p.caution, C.dim);
  if (m.lesson) return;
  g.textAlign = 'center'; T(g, on ? 'Z — 해제' : over ? CUSTOMIZE_TEXT.full : 'Z — 장착', x + w / 2, y + 245, on ? C.soft : over ? '#ff6a7a' : C.text, FONT_BOLD); g.textAlign = 'left';
}

/** First visit: what the parts are, one sentence at a time. */
function lesson(g: G, m: CustomizeMenu, wrap: Wrap): void {
  const text = m.lessonText;
  if (!text) return;
  const x = 196, y = 262, w = 222, h = 64;
  slant(g, C.pink, x - 2, y - 2, w + 4, h + 4, 0); slant(g, '#0a0716', x, y, w, h, 0); R(g, C.pink, x, y, 4, h);
  g.font = FONT;
  wrap(g, text, w - 28).forEach((l, i) => T(g, l, x + 14, y + 9 + i * 15, C.text));
  if (m.lessonWaits && Math.floor(m.time * 2) % 2) T(g, 'Z', x + w - 16, y + h - 16, C.pink, FONT_BOLD);
  if (m.guideOut) T(g, 'ESC — 닫기', x + 14, y + h - 17, C.soft, FONT_BOLD);
}
