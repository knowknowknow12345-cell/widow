import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { PC_UI as U, TRADE_FILES } from '../../story/Stage02AfterText';
import { TERMINAL_TIMING, type TradeTerminal } from '../../story/TradeTerminal';
import { drawChMark } from '../CheonhangMark';
import { FONT, FONT_BOLD } from '../Fonts';
import { wrap } from '../Stage01UiRenderer';

/** The office computer: the frame of the company terminal of STAGE 01 in the colours of 천항그룹. */
type G = CanvasRenderingContext2D;
const K = { bg: '#081420', scan: '#0b1b29', bar: '#12283c', line: '#4fb0b4', soft: '#8fd0cc', text: '#d8e8ee', white: '#ffffff', dim: '#5f7f94', warn: '#ff8c9a', pink: '#ff4fa8' };
const W = 500, H = 270, X = (VIEW_W - W) / 2, Y = (VIEW_H - H) / 2 - 8;
const R = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const T = (g: G, s: string, x: number, y: number, c: string, f = FONT, a: CanvasTextAlign = 'left'): void => { g.font = f; g.fillStyle = c; g.textAlign = a; g.fillText(s, x, y); };

export function drawTradeTerminal(g: G, d: TradeTerminal, now: number): void {
  const open = d.step === 'connect' ? Math.min(1, d.t / 0.2) : d.step === 'off' ? Math.max(0, 1 - d.t / 0.25) : 1;
  g.save();
  g.textBaseline = 'alphabetic';
  R(g, `rgba(0,0,0,${0.62 * open})`, 0, 0, VIEW_W, VIEW_H);
  // like an old monitor: it opens out of a line and closes into one
  const h = Math.max(2, Math.round(H * open));
  g.beginPath(); g.rect(X, Y + (H - h) / 2, W, h); g.clip();
  R(g, K.bg, X, Y, W, H);
  for (let y = Y + 2; y < Y + H; y += 3) R(g, K.scan, X, y, W, 1);
  R(g, K.bar, X + 1, Y + 1, W - 2, 28);
  drawChMark(g, X + 20, Y + 15, 1, K.white, K.line);
  T(g, U.head, X + 38, Y + 14, K.white, FONT_BOLD);
  T(g, U.sub, X + 38, Y + 25, K.soft, '8px monospace');
  T(g, `${d.read.size} / ${TRADE_FILES.length}`, X + W - 14, Y + 19, K.line, FONT_BOLD, 'right');
  const x = X + 18, y = Y + 52, w = W - 36;
  if (d.step === 'connect') connect(g, d.t, x, y, w);
  else if (d.step === 'list' || d.step === 'found') list(g, d, x, Y + 40, w, now);
  else if (d.step === 'file') file(g, d, x, y, w);
  else save(g, d, now);
  R(g, K.bar, X + 1, Y + H - 19, W - 2, 18);
  if (d.step === 'list') T(g, U.keys, X + W - 12, Y + H - 6, K.soft, FONT, 'right');
  if (d.step === 'file') T(g, U.back, X + W - 12, Y + H - 6, Math.floor(now * 2) % 2 ? K.white : K.soft, FONT, 'right');
  for (const [a, b, c, e] of [[X, Y, W, 1], [X, Y + H - 1, W, 1], [X, Y, 1, H], [X + W - 1, Y, 1, H]]) R(g, K.line, a, b, c, e);
  g.restore();
}

/** The same way in as at the terminals of STAGE 01: a bar fills, access is there. */
function connect(g: G, t: number, x: number, y: number, w: number): void {
  const full = TERMINAL_TIMING.connect - 0.5, k = Math.min(1, t / full);
  T(g, '> ' + U.connect, x, y + 34, K.soft);
  for (let i = 0; i < 6; i++) { // columns of signs run through while it is being opened
    let s = '';
    for (let j = 0; j < 46; j++) s += '0123456789ABCDEF'[(i * 7 + j * 13 + (k < 1 ? Math.floor(t * 24) * (i + 3) : 0)) % 16] + (j % 4 === 3 ? ' ' : '');
    T(g, s, x, y + 56 + i * 11, '#1f4a5a', '8px monospace');
  }
  R(g, '#16283a', x, y + 132, w, 10); R(g, K.line, x, y + 132, Math.round(w * k), 10);
  T(g, `${Math.round(k * 100)}%`, x + w, y + 158, K.white, FONT, 'right');
  if (k >= 1) T(g, U.open, X + W / 2, y + 170, Math.floor(t * 8) % 2 ? K.white : K.line, FONT_BOLD, 'center');
}

function list(g: G, d: TradeTerminal, x: number, y: number, w: number, now: number): void {
  for (let i = 0; i <= TRADE_FILES.length; i++) {
    const f = TRADE_FILES[i], on = i === d.index && d.step === 'list', yy = y + i * 34, h = f ? 29 : 22;
    R(g, on ? '#173a4e' : '#0d2030', x, yy, w, h);
    R(g, on ? K.pink : '#1d3a4c', x, yy, on ? 3 : 1, h);
    if (on) { R(g, K.line, x, yy, w, 1); R(g, K.line, x, yy + h - 1, w, 1); }
    if (!f) { T(g, U.close, x + w / 2, yy + 15, on ? K.white : K.dim, FONT_BOLD, 'center'); continue; }
    const read = d.read.has(f.id);
    T(g, f.no, x + 14, yy + 19, read ? K.dim : K.line, FONT_BOLD);
    T(g, f.title, x + 84, yy + 19, read && !on ? K.dim : K.white, FONT_BOLD);
    T(g, read ? U.read : U.unread, x + w - 12, yy + 19, read ? K.soft : Math.floor(now * 2) % 2 ? K.warn : '#c96a78', FONT, 'right');
  }
}

function file(g: G, d: TradeTerminal, x: number, y: number, w: number): void {
  const f = TRADE_FILES[d.index], shown = Math.floor(d.t / 0.05);
  let i = 0, yy = y;
  const next = (): boolean => i++ < shown;
  T(g, f.no, x, yy, K.line, FONT_BOLD); T(g, f.title, x + 66, yy, K.white, FONT_BOLD);
  R(g, K.line, x, yy + 7, w, 1);
  yy += 26;
  for (const p of f.body) { if (!p) { yy += 8; continue; } g.font = FONT; for (const l of wrap(g, p, w)) { if (next()) T(g, l, x, yy, K.text); yy += 17; } }
  yy += 2;
  const n = f.rows[0]?.length ?? 1, cw = w / n;
  f.rows.forEach((r, k) => {
    if (next()) {
      R(g, k ? (k % 2 ? '#0d2030' : '#0a1a28') : '#17384a', x, yy - 12, w, 19);
      r.forEach((c, j) => T(g, c, x + 8 + j * cw, yy + 1, k ? K.text : K.soft, k ? FONT : FONT_BOLD));
    }
    yy += 19;
  });
  if (f.note) { yy += 8; g.font = FONT; for (const l of wrap(g, f.note, w - 14)) { if (next()) { R(g, K.warn, x, yy - 9, 2, 11); T(g, l, x + 10, yy, '#ffc2c9'); } yy += 16; } }
}

/** The records go over to her: every file a block, a pink thread through all of them. */
function save(g: G, d: TradeTerminal, now: number): void {
  const k = d.step === 'saving' ? Math.min(1, d.t / (TERMINAL_TIMING.saving - 0.15)) : 1, cx = X + W / 2, y = Y + 108, n = TRADE_FILES.length;
  T(g, k < 1 ? U.saving : U.saved, cx, Y + 82, k < 1 ? K.soft : K.white, FONT_BOLD, 'center');
  const x0 = X + 70, span = W - 140;
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + (span * i) / (n - 1)), on = k >= i / (n - 1);
    R(g, on ? K.pink : '#1d3a4c', x - 17, y - 1, 34, 42); R(g, on ? '#2a1226' : K.bg, x - 16, y, 32, 40);
    for (let l = 0; l < 5; l++) R(g, on ? '#ffb3dc' : '#29485a', x - 10, y + 8 + l * 6, l === 0 ? 10 : 20 - (l * 5) % 7, 1);
    T(g, TRADE_FILES[i].no.slice(-2), x, y + 56, on ? K.white : K.dim, FONT, 'center');
  }
  for (let i = 0; i < span * k; i++) R(g, '#ff8cc6', x0 + i, y + 20 + Math.round(Math.sin(i * 0.08 - now * 5) * 2.4), 1, 1);
  R(g, '#16283a', x0 - 16, y + 78, span + 32, 6); R(g, K.pink, x0 - 16, y + 78, Math.round((span + 32) * k), 6);
}
