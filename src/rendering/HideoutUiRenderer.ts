import { VIEW_H, VIEW_W } from '../camera/Camera';
import { BASE_TEXT, type HideoutDirector } from '../story/HideoutDirector';
import { FONT, FONT_BOLD } from './Fonts';

/** Home-base UI (read only): the key prompt at a spot, the place name, and the text of the question / notice box. */

/** World pass (camera transform on): "[ENTER] 출발" over the exit. */
export function drawBasePrompt(g: CanvasRenderingContext2D, d: HideoutDirector, now: number): void {
  const s = d.spot;
  if (!s || d.phase !== 'free') return;
  g.font = FONT;
  const w = Math.ceil(g.measureText(BASE_TEXT.prompt).width) + 52;
  const x = Math.round(s.x - w / 2), y = Math.round(s.y - 152 + Math.sin(now * 4) * 1.5);
  g.fillStyle = 'rgba(14,10,24,0.85)'; g.fillRect(x, y, w, 18);
  g.fillStyle = '#ff4fa8'; g.fillRect(x, y, w, 1); g.fillRect(x, y + 17, w, 1);
  g.fillStyle = '#f3e6cf'; g.fillRect(x + 4, y + 3, 38, 12);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '8px monospace'; g.fillStyle = '#1a1424'; g.fillText('ENTER', x + 23, y + 9);
  g.font = FONT; g.fillStyle = '#f3e6cf'; g.textAlign = 'left';
  g.fillText(BASE_TEXT.prompt, x + 47, y + 10);
  g.textBaseline = 'alphabetic';
}

/** Place name, over the fade. */
export function drawBaseCaption(g: CanvasRenderingContext2D, d: HideoutDirector): void {
  const a = d.captionAlpha;
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = FONT_BOLD;
  const w = Math.ceil(g.measureText(BASE_TEXT.caption).width), y = 92;
  g.fillStyle = '#000'; g.fillText(BASE_TEXT.caption, VIEW_W / 2 + 1, y + 1);
  g.fillStyle = '#f3e6cf'; g.fillText(BASE_TEXT.caption, VIEW_W / 2, y);
  g.fillStyle = '#ff4fa8'; g.fillRect(Math.round(VIEW_W / 2 - w / 2 - 8), y + 7, w + 16, 1);
  g.restore();
}

/** Question / notice inside the shared dialogue frame (`frame` draws it at x, y, w, h). */
export function drawBaseBox(g: CanvasRenderingContext2D, d: HideoutDirector, frame: (x: number, y: number, w: number, h: number) => void): void {
  if (d.phase !== 'ask' && d.phase !== 'notice') return;
  const w = 340, h = 84, x = (VIEW_W - w) / 2, y = VIEW_H - h - 24;
  frame(x, y, w, h);
  g.save();
  g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'center'; g.fillStyle = '#f3e6cf';
  const cx = VIEW_W / 2;
  if (d.phase === 'notice') {
    BASE_TEXT.notReady.forEach((t, i) => g.fillText(t, cx, y + 18 + i * 17));
    g.fillStyle = '#ff8cc6'; g.font = '8px monospace'; g.fillText('Z / Enter', cx, y + 60);
  } else {
    g.fillText(BASE_TEXT.ask, cx, y + 14);
    BASE_TEXT.options.forEach((t, i) => {
      const sel = i === d.choice, oy = y + 36 + i * 17;
      g.font = sel ? FONT_BOLD : FONT;
      g.fillStyle = sel ? '#ffffff' : '#9a8eae';
      g.fillText(t, cx, oy);
      if (sel) { g.fillStyle = '#ff4fa8'; g.fillRect(cx - 58, oy + 4, 4, 4); g.fillRect(cx + 54, oy + 4, 4, 4); }
    });
  }
  g.restore();
}
