import { VIEW_H, VIEW_W } from '../camera/Camera';
import { STAGE04_CAPTION_SECONDS, type Stage04Director } from '../story/Stage04Director';
import { LAB_RECORD_HEAD, LAB_RECORDS, LAB_TEXT, STAGE04_END, STAGE04_TITLE } from '../story/Stage04Text';
import { F, type G } from './cheonhang/HarborDraw';
import { FONT, FONT_BOLD } from './Fonts';
import { drawToast } from './Stage01UiRenderer';
import { drawSkipHold } from './Stage02UiRenderer';

const BIG = '24px Galmuri11Bold, Galmuri11, monospace';
const GREEN = '#7fc4a4', LIGHT = '#dff3e8', DARK = '#0b1210';

const put = (g: G, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'center'): void => {
  g.font = font; g.textAlign = align; g.textBaseline = 'alphabetic';
  g.fillStyle = '#040807'; g.fillText(s, x + 1, y + 1); g.fillStyle = color; g.fillText(s, x, y);
};
const ease = (v: number): number => { const k = Math.max(0, Math.min(1, v)); return 1 - (1 - k) ** 3; };

/** Notes, records and the note at the last door of STAGE 04. */
export function drawStage04Ui(g: G, d: Stage04Director, clock: number): void {
  if (d.toast) drawToast(g, d.toast, GREEN, LIGHT);
  const at = d.atRecord;
  if (at) drawPrompt(g, d, at.x, at.y, clock);
  if (d.phase === 'record' && d.record) drawRecord(g, d.record, d.phaseTime);
  if (d.phase === 'opening') drawSkipHold(g, d.skip, GREEN);
  if (d.phase === 'end') drawEnd(g, d, clock);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

/** Over the paper she could look into. */
function drawPrompt(g: G, d: Stage04Director, wx: number, wy: number, clock: number): void {
  const c = d.w.camera, x = Math.round((wx - c.x) * c.zoom), y = Math.round((wy - c.y) * c.zoom) - 104 + Math.round(Math.sin(clock * 4));
  g.font = FONT;
  const w = Math.ceil(g.measureText(LAB_TEXT.read).width) + 14;
  F(g, DARK, x - w / 2 - 1, y - 9, w + 2, 18); F(g, '#1d2f29', x - w / 2, y - 8, w, 16); F(g, GREEN, x - w / 2, y - 8, w, 1);
  put(g, LAB_TEXT.read, x, y + 4, FONT, LIGHT);
}

/** A sheet on a clipboard, stained at one corner. */
function drawRecord(g: G, id: string, t: number): void {
  const r = LAB_RECORDS[id];
  if (!r) return;
  const k = ease(t / 0.2), W = 312, H = 104 + r.lines.length * 22, x = Math.round((VIEW_W - W) / 2), y = Math.round((VIEW_H - H) / 2 + (1 - k) * 22) - 8;
  g.save();
  F(g, `rgba(3,7,6,${(0.62 * k).toFixed(3)})`, 0, 0, VIEW_W, VIEW_H);
  g.globalAlpha = k;
  F(g, 'rgba(0,0,0,0.5)', x + 4, y + 5, W, H);
  F(g, '#26332e', x - 7, y - 9, W + 14, H + 16); F(g, '#3f544b', x - 7, y - 9, W + 14, 1); F(g, '#18211d', x - 7, y + H + 5, W + 14, 2);
  F(g, '#cdd6cf', x, y, W, H); F(g, '#dfe6e0', x, y, W, H - 4);
  for (let i = 0; i < 40; i++) F(g, '#c1ccc4', x + ((i * 89) % W), y + ((i * 47) % H), 2 + (i % 4), 1);
  for (const [dx, dy, s] of [[-34, -20, 13], [-22, -12, 9], [-46, -9, 6], [-15, -26, 5]] as const) { F(g, '#a9756f', x + W + dx, y + H + dy, s, s - 2); F(g, '#8c4a48', x + W + dx + 1, y + H + dy + 1, s - 3, s - 4); } // dried
  F(g, '#5f7068', x + W / 2 - 28, y - 14, 56, 14); F(g, '#94a89e', x + W / 2 - 28, y - 14, 56, 2); F(g, '#33403a', x + W / 2 - 9, y - 19, 18, 7); // clip
  put2(g, `${LAB_RECORD_HEAD} ${r.no}`, x + 18, y + 24, FONT, '#4e6a5e');
  F(g, '#4e6a5e', x + 18, y + 31, W - 36, 1);
  put2(g, r.title, x + 18, y + 54, FONT_BOLD, '#14201b');
  r.lines.forEach((l, i) => { F(g, '#b3bfb7', x + 18, y + 85 + i * 22, W - 36, 1); put2(g, l, x + 20, y + 80 + i * 22, FONT, '#26332d'); });
  g.restore();
  if (t > 0.35) put(g, LAB_TEXT.close, VIEW_W / 2, y + H + 26, FONT, LIGHT);
}
const put2 = (g: G, s: string, x: number, y: number, font: string, color: string): void => { g.font = font; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = color; g.fillText(s, x, y); };

/** What is made ends here: said plainly, with the way back. */
function drawEnd(g: G, d: Stage04Director, clock: number): void {
  const k = ease(d.phaseTime / 0.25), W = 300, H = 138, x = (VIEW_W - W) / 2, y = 104 + Math.round((1 - k) * 14);
  g.save();
  g.globalAlpha = k;
  F(g, 'rgba(3,7,6,0.45)', 0, 0, VIEW_W, VIEW_H);
  F(g, DARK, x - 2, y - 2, W + 4, H + 4); F(g, '#14201b', x, y, W, H); F(g, GREEN, x, y, W, 1); F(g, '#2c443a', x, y + H - 1, W, 1);
  put(g, STAGE04_END.head, VIEW_W / 2, y + 24, FONT_BOLD, GREEN);
  put(g, STAGE04_END.text, VIEW_W / 2, y + 46, FONT, LIGHT);
  put(g, STAGE04_END.note, VIEW_W / 2, y + 62, FONT, '#93aa9e');
  [STAGE04_END.leave, STAGE04_END.stay].forEach((s, i) => {
    const on = d.choice === i, yy = y + 78 + i * 24;
    F(g, on ? '#2f5144' : '#1b2a24', x + 50, yy, W - 100, 19);
    if (on) { F(g, GREEN, x + 50, yy, 2, 19); F(g, GREEN, x + W - 52, yy, 2, 19); }
    put(g, s, VIEW_W / 2, yy + 14, on ? FONT_BOLD : FONT, on ? (Math.floor(clock * 2) % 2 ? '#ffffff' : LIGHT) : '#93aa9e');
  });
  g.restore();
}

export function drawStage04Caption(g: G, d: Stage04Director): void {
  const a = d.captionAlpha;
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  const cx = VIEW_W / 2, y = 104, w = Math.round(130 * ease((d.captionTime - 0.4) / 0.9));
  for (let i = 0; i < 8; i++) F(g, 'rgba(3,7,6,0.14)', 0, y - 56 + i * 5, VIEW_W, 118 - i * 10);
  put(g, STAGE04_TITLE.code, cx, y - 30, FONT_BOLD, GREEN);
  put(g, STAGE04_TITLE.route, cx, y - 12, FONT, '#a9bdb3');
  put(g, STAGE04_TITLE.name, cx, y + 20, BIG, '#ffffff');
  F(g, GREEN, cx - w, y + 32, w * 2, 1);
  const beat = (d.captionTime / STAGE04_CAPTION_SECONDS) * w * 2; // one slow beat runs along the line
  for (const [dx, h] of [[0, 0], [3, 5], [6, -7], [9, 3], [12, 0]] as const) if (beat + dx < w * 2) F(g, '#ff6a6a', cx - w + beat + dx, y + 32 - Math.max(0, h), 2, Math.max(1, Math.abs(h)));
  g.restore();
}
