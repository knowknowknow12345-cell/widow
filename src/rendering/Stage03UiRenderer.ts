import { VIEW_W } from '../camera/Camera';
import { STAGE03_CAPTION_SECONDS, SCRAP_CLEAR_SECONDS, type Stage03Director } from '../story/Stage03Director';
import { SCRAP_CLEAR, SCRAP_HUD, SCRAP_WARNING, STAGE03_TITLE } from '../story/Stage03Text';
import { F, hazard, type G } from './cheonhang/HarborDraw';
import { FONT, FONT_BOLD } from './Fonts';
import { drawToast } from './Stage01UiRenderer';

const BIG = '24px Galmuri11Bold, Galmuri11, monospace', HUGE = '36px Galmuri11Bold, Galmuri11, monospace';
const ORANGE = '#ff9a3c', LIGHT = '#ffe0b0', RED = '#ff4a3c';

const put = (g: G, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center'): void => {
  g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillStyle = '#080404'; g.fillText(s, x + 1, y + 1); g.fillStyle = color; g.fillText(s, x, y);
};
const ease = (v: number): number => { const k = Math.max(0, Math.min(1, v)); return 1 - (1 - k) ** 3; };

/** The disposal line's gauge, its two cards and the notes of STAGE 03. */
export function drawStage03Ui(g: G, d: Stage03Director, clock: number): void {
  if (d.toast) drawToast(g, d.toast, ORANGE, LIGHT);
  if (d.phase === 'play' && d.scrap.running) drawProgress(g, d, clock);
  if (d.phase === 'warning') drawWarning(g, d);
  if (d.phase === 'scrapClear') drawEscaped(g, d);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

/** 명세 10.5: how far she has come, never how long. It leaves the health bar on the left alone. */
function drawProgress(g: G, d: Stage03Director, clock: number): void {
  const s = d.scrap, k = s.progress, x = 262, w = 236, y = 34, near = s.danger > 0.55, c = near ? RED : ORANGE;
  F(g, 'rgba(12,7,6,0.72)', x - 10, 4, w + 20, 46);
  put(g, SCRAP_HUD.name, x + w / 2, 16, FONT_BOLD, c, 'center');
  put(g, SCRAP_HUD.progress, x, 30, FONT, '#d8b898', 'left');
  put(g, `${Math.floor(k * 100)}%`, x + w, 30, FONT_BOLD, '#ffffff', 'right');
  F(g, '#080404', x - 1, y - 1, w + 2, 11); F(g, '#2a1a14', x, y, w, 9);
  const fill = Math.round(w * k);
  F(g, '#c7560e', x, y, fill, 9); F(g, '#ffb347', x, y, fill, 3); F(g, '#ffe9a6', x, y, fill, 1);
  for (const l of s.spec.legs) { const q = (l.to - s.spec.start) / (s.spec.exit.x - s.spec.start); if (q < 1) { F(g, '#080404', x + w * q - 1, y, 2, 9); } }
  F(g, '#080404', x + fill - 3, y - 3, 6, 15); F(g, '#ff8cc6', x + fill - 2, y - 2, 4, 13); // she
  // the machine behind her on the same scale
  const m = Math.max(0, (s.front - s.spec.start) / (s.spec.exit.x - s.spec.start)) * w, r = 5, a = clock * 9;
  if (s.front > s.spec.start) { for (let i = 0; i < 6; i++) F(g, RED, x + m + Math.cos(a + i * 1.047) * r - 1, y + 4 + Math.sin(a + i * 1.047) * r - 1, 3, 3); F(g, '#ffd0c0', x + m - 1, y + 3, 3, 3); }
}

function drawWarning(g: G, d: Stage03Director): void {
  const T = d.warningSeconds, t = d.phaseTime, a = Math.min(1, t / 0.15, (T - t) / 0.2), k = ease(t / 0.3), cx = VIEW_W / 2;
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  const h = d.again ? 84 : 146, y0 = Math.round(150 - h / 2), w = Math.round(VIEW_W * k);
  F(g, 'rgba(14,4,3,0.86)', cx - w / 2, y0, w, h);
  const run = (t * 36) % 24;
  for (const y of [y0, y0 + h - 9]) { g.save(); g.beginPath(); g.rect(cx - w / 2, y, w, 9); g.clip(); hazard(g, cx - w / 2 - 24 + run, y, w + 48, 9, 24, '#ff4a3c', '#1a0605'); g.restore(); }
  if (k > 0.8) {
    const beat = 0.75 + 0.25 * Math.sin(t * 7);
    put(g, SCRAP_WARNING.head, cx, y0 + 28, FONT_BOLD, `rgba(255,${Math.round(74 + beat * 60)},60,1)`);
    put(g, SCRAP_WARNING.name, cx, y0 + (d.again ? 60 : 70), d.again ? BIG : HUGE, '#ffffff');
    if (!d.again) { put(g, SCRAP_WARNING.sub, cx, y0 + 94, FONT, '#ffb347'); put(g, SCRAP_WARNING.order, cx, y0 + 120, FONT_BOLD, LIGHT); }
  }
  g.restore();
}

function drawEscaped(g: G, d: Stage03Director): void {
  const t = d.phaseTime, a = Math.min(1, t / 0.25, (SCRAP_CLEAR_SECONDS - t) / 0.4), cx = VIEW_W / 2, y = 132, w = Math.round(230 * ease(t / 0.5));
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  for (let i = 0; i < 6; i++) F(g, 'rgba(10,6,5,0.24)', cx - w - 40 + i * 14, y - 38 + i * 2, (w + 40 - i * 14) * 2, 86 - i * 4);
  F(g, ORANGE, cx - w, y - 34, w * 2, 1); F(g, ORANGE, cx - w, y + 42, w * 2, 1);
  put(g, SCRAP_CLEAR.head, cx, y - 6, BIG, '#ffffff');
  put(g, SCRAP_CLEAR.text, cx, y + 24, FONT_BOLD, ORANGE);
  g.restore();
}

/** Place name after the call: number, route, name. */
export function drawStage03Caption(g: G, d: Stage03Director): void {
  const a = d.captionAlpha;
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  const cx = VIEW_W / 2, y = 104, w = Math.round(120 * ease((d.captionTime - 0.4) / 0.9));
  for (let i = 0; i < 8; i++) F(g, 'rgba(8,4,3,0.13)', 0, y - 56 + i * 5, VIEW_W, 118 - i * 10);
  put(g, STAGE03_TITLE.code, cx, y - 30, FONT_BOLD, ORANGE);
  put(g, STAGE03_TITLE.route, cx, y - 12, FONT, '#d8c0a8');
  put(g, STAGE03_TITLE.name, cx, y + 20, BIG, '#ffffff');
  F(g, ORANGE, cx - w, y + 32, w * 2, 1);
  for (let i = 0; i < 6; i++) { const k = (d.captionTime / STAGE03_CAPTION_SECONDS + i / 6) % 1; F(g, '#ffb347', cx - w + k * w * 2, y + 31 - (i % 3), 2, 1); }
  g.restore();
}
