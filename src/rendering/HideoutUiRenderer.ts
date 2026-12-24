import { VIEW_H, VIEW_W } from '../camera/Camera';
import { BASE_SPOTS } from '../stages/HideoutBaseStage';
import { BASE_TEXT, type HideoutDirector } from '../story/HideoutDirector';
import { FONT, FONT_BOLD } from './Fonts';

/** Home-base UI (read only): the key prompt at a spot, the first visit's arrow, the place name, the question / notice box. */

/** World pass (camera transform on): "[Z] — 임무 확인" over a spot in reach; on the first visit an arrow over the sofa, then the board. */
export function drawBasePrompt(g: CanvasRenderingContext2D, d: HideoutDirector, now: number): void {
  if (d.phase !== 'free') return;
  const bob = Math.sin(now * 4), s = d.spot;
  const goal = d.guideSpot;
  if (goal && s?.id !== goal) {
    const b = BASE_SPOTS.find((x) => x.id === goal)!, x = b.x, y = Math.round(b.y - b.arrowY + bob * 4);
    g.fillStyle = '#1a0a16'; g.fillRect(x - 4, y - 11, 9, 11);
    for (let i = 0; i < 9; i++) g.fillRect(x - 9 + i, y + i, 19 - i * 2, 2);
    g.fillStyle = '#ff4fa8'; g.fillRect(x - 3, y - 10, 7, 11);
    for (let i = 0; i < 8; i++) g.fillRect(x - 7 + i, y + i, 15 - i * 2, 1);
    g.fillStyle = '#ffb3dc'; g.fillRect(x - 3, y - 10, 2, 10);
  }
  if (!s) return;
  g.font = FONT;
  const label = `— ${s.label}`;
  const w = Math.ceil(g.measureText(label).width) + 32;
  const x = Math.round(s.x - w / 2), y = Math.round(s.y - s.promptY + bob * 1.5);
  g.fillStyle = 'rgba(14,10,24,0.88)'; g.fillRect(x, y, w, 20);
  g.fillStyle = '#ff4fa8'; g.fillRect(x, y, w, 1); g.fillRect(x, y + 19, w, 1);
  g.fillStyle = '#f3e6cf'; g.fillRect(x + 5, y + 3, 14, 14);
  g.textBaseline = 'middle'; g.textAlign = 'center';
  g.font = FONT_BOLD; g.fillStyle = '#1a1424'; g.fillText('Z', x + 12, y + 11);
  g.font = FONT; g.textAlign = 'left'; g.fillStyle = '#f3e6cf';
  g.fillText(label, x + 24, y + 11);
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

/** Draws the shared dialogue frame at x, y, w, h. */
export type FrameFn = (x: number, y: number, w: number, h: number) => void;

/** A question with its answers in the middle of the darkened screen. */
export function drawChoiceBox(g: CanvasRenderingContext2D, frame: FrameFn, ask: string, options: readonly string[], choice: number): void {
  const { y, cx } = openBox(g, frame);
  g.fillText(ask, cx, y + 14);
  options.forEach((t, i) => {
    const sel = i === choice, oy = y + 36 + i * 17;
    g.font = sel ? FONT_BOLD : FONT;
    g.fillStyle = sel ? '#ffffff' : '#9a8eae';
    g.fillText(t, cx, oy);
    if (sel) { const w = Math.max(44, Math.ceil(g.measureText(t).width / 2) + 8); g.fillStyle = '#ff4fa8'; g.fillRect(cx - w - 4, oy + 4, 4, 4); g.fillRect(cx + w, oy + 4, 4, 4); }
  });
  g.restore();
}

function openBox(g: CanvasRenderingContext2D, frame: FrameFn): { y: number; cx: number } {
  g.fillStyle = 'rgba(4,4,12,0.6)'; g.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 320, h = 84, y = (VIEW_H - h) / 2 - 10;
  frame((VIEW_W - w) / 2, y, w, h);
  g.save();
  g.font = FONT; g.textBaseline = 'top'; g.textAlign = 'center'; g.fillStyle = '#f3e6cf';
  return { y, cx: VIEW_W / 2 };
}

/** Question / notice over the mission screen. */
export function drawBaseBox(g: CanvasRenderingContext2D, d: HideoutDirector, frame: FrameFn): void {
  if (d.phase === 'ask') drawChoiceBox(g, frame, d.missions[d.selected].mission.ask, BASE_TEXT.options, d.choice);
  if (d.phase !== 'notice') return;
  const { y, cx } = openBox(g, frame);
  g.fillText(BASE_TEXT.notReady, cx, y + 25);
  g.fillStyle = '#ff8cc6'; g.fillText('Z', cx, y + 52);
  g.restore();
}
