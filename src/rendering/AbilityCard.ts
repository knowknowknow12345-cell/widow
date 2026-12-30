import { VIEW_H, VIEW_W } from '../camera/Camera';
import { ABSORB_CARD, AT_ABILITIES, GRAVITY_LESSON, type AttrId } from '../config/AtAbilities';
import { ABILITY_CARD } from '../story/AbsorbText';
import { drawAttrIcon } from './AttrIcons';
import { FONT, FONT_BOLD } from './Fonts';

type G = CanvasRenderingContext2D;
type Wrap = (g: G, s: string, w: number) => string[];
const BIG = '24px Galmuri11Bold, Galmuri11, monospace', HUGE = '36px Galmuri11Bold, Galmuri11, monospace';

/** AT ABSORPTION: her pink thread and the energy meet in the middle of the darkened picture, then the technique is named. */
export function drawAbsorbCard(g: G, id: AttrId, t: number, clock: number, wrap: Wrap): void {
  const a = AT_ABILITIES[id], [dark, main, bright, core] = a.colors, cx = VIEW_W / 2, cy = VIEW_H / 2 - 8, s = t - ABILITY_CARD.open;
  g.save();
  g.fillStyle = `rgba(3,2,9,${0.78 * Math.min(1, t / 0.3)})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  if (s < 0.25) { // the two streams wind into each other
    const k = Math.min(1, t / ABILITY_CARD.open), out = s < 0 ? 1 : 1 - s / 0.25;
    for (const side of [-1, 1]) for (let j = 0; j < 3; j++) for (let i = 0; i < 150; i++) {
      const u = i / 150, reach = 1 - (1 - k) ** 2; if (u > reach) continue;
      const x = cx + side * (1 - u) * 330, y = cy + Math.sin(u * 11 + side * 1.57 + t * 5 + j * 0.5) * (1 - u) * 44 + Math.sin(u * 5 + j * 2) * 9 * (1 - u);
      g.globalAlpha = out * (0.4 + 0.6 * u); g.fillStyle = side < 0 ? (j ? '#ff4fa8' : '#ffd3ea') : j ? main : bright; g.fillRect(Math.round(x), Math.round(y), j ? 2 : 1, j ? 1 : 2);
    }
    const r = 5 + 26 * k ** 3;
    for (const [q, c, al] of [[2.2, main, 0.2], [1.5, '#ff4fa8', 0.3], [1, bright, 0.75], [0.6, core, 1]] as const) { g.globalAlpha = al * k * out; g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r * q * (1 + 0.06 * Math.sin(t * 31)), 0, 7); g.fill(); }
    g.globalAlpha = 1;
  }
  if (s < 0) { g.restore(); return; }
  const open = 1 - (1 - Math.min(1, s / 0.28)) ** 3, body = [...a.card], x = 226, w = VIEW_W - x - 26;
  g.font = FONT; const lines = body.flatMap((l) => wrap(g, l, w)), H = 170 + Math.max(0, lines.length - 3) * 15, h = Math.round(H * open), top = Math.round(cy - H / 2), slope = 26;
  const band = (yy: number, hh: number, col: string): void => { g.fillStyle = col; g.beginPath(); g.moveTo(0, yy + slope / 2); g.lineTo(VIEW_W, yy - slope / 2); g.lineTo(VIEW_W, yy + hh - slope / 2); g.lineTo(0, yy + hh + slope / 2); g.fill(); };
  const y = Math.round(cy - h / 2);
  band(y, h, '#0b0914');
  g.save(); g.beginPath(); g.moveTo(0, y + slope / 2); g.lineTo(VIEW_W, y - slope / 2); g.lineTo(VIEW_W, y + h - slope / 2); g.lineTo(0, y + h + slope / 2); g.clip();
  g.globalAlpha = 0.5; g.fillStyle = dark;
  for (let i = -10; i < 44; i++) { const q = i * 18 + ((clock * 14) % 18); g.beginPath(); g.moveTo(q, y + h + 20); g.lineTo(q + 60, y - 20); g.lineTo(q + 66, y - 20); g.lineTo(q + 6, y + h + 20); g.fill(); }
  g.restore();
  g.globalAlpha = 1;
  band(y, 2, '#ff4fa8'); band(y + 3, 2, main); band(y + h - 5, 2, main); band(y + h - 2, 2, '#ff4fa8');
  g.globalAlpha = Math.max(0, Math.min(1, (s - 0.14) / 0.2));
  const ix = 116, r = 52 + Math.sin(clock * 3) * 2;
  for (let i = 0; i < 120; i++) { const q = i / 120, ang = q * Math.PI * 2 + clock * 0.8, wob = Math.sin(q * Math.PI * 10 + clock * 4) * 4; g.fillStyle = i % 2 ? '#ff4fa8' : main; g.fillRect(Math.round(ix + Math.cos(ang) * (r + wob)), Math.round(cy + Math.sin(ang) * (r + wob)), 2, 2); g.fillStyle = bright; if (i % 3 === 0) g.fillRect(Math.round(ix + Math.cos(-ang) * (r + 7 - wob)), Math.round(cy + Math.sin(-ang) * (r + 7 - wob)), 1, 1); }
  drawAttrIcon(g, id, ix - 33, cy - 33, 6);
  g.textBaseline = 'top'; g.textAlign = 'left';
  g.font = FONT_BOLD; g.fillStyle = '#ff8cc6'; g.fillText(ABSORB_CARD.title, x, top + 12);
  g.font = FONT; g.fillStyle = '#c9b8d8'; g.fillText(ABSORB_CARD.sub, x + 112, top + 12);
  g.font = HUGE; g.fillStyle = dark; g.fillText(a.name, x + 2, top + 28); g.fillStyle = bright; g.fillText(a.name, x, top + 26);
  let yy = top + 68;
  if (id === 'flame') { g.font = FONT_BOLD; g.fillStyle = main; g.fillText(a.techniqueEn, x, yy - 2); yy += 14; }
  g.font = BIG; g.fillStyle = '#ffffff'; g.fillText(a.technique, x, yy - 2);
  const nw = Math.ceil(g.measureText(a.technique).width);
  g.font = FONT_BOLD; const kw = Math.ceil(g.measureText(a.control).width) + 16;
  g.fillStyle = main; g.fillRect(x + nw + 16, yy + 2, kw, 19); g.fillStyle = '#ffffff'; g.fillText(a.control, x + nw + 24, yy + 5);
  g.font = FONT; g.fillStyle = '#f3e6cf';
  lines.forEach((l, i) => g.fillText(l, x, yy + 34 + i * 15));
  g.globalAlpha = 1;
  if (t >= ABILITY_CARD.close) { g.textAlign = 'center'; g.fillStyle = Math.floor(clock * 2) % 2 ? '#ff8cc6' : '#ffffff'; g.fillText('Z / Enter', cx, cy + H / 2 + 34); }
  g.restore();
}

/** The first lesson, beside the play: it blocks nothing. `done`: she did it. */
export function drawTechniqueLesson(g: G, alpha: number, done: boolean, clock: number): void {
  if (alpha <= 0) return;
  const L = GRAVITY_LESSON, c = AT_ABILITIES.gravity.colors, w = 432, h = 92, x = Math.round((VIEW_W - w) / 2) + 40, y = 24;
  g.save(); g.globalAlpha = alpha; g.textBaseline = 'top'; g.textAlign = 'left';
  g.fillStyle = 'rgba(10,6,20,0.88)'; g.fillRect(x, y, w, h); g.fillStyle = c[1]; g.fillRect(x, y, 3, h); g.fillRect(x, y + h - 1, w, 1);
  drawAttrIcon(g, 'gravity', x + 14, y + 10, 3);
  g.font = FONT_BOLD; g.fillStyle = c[2]; g.fillText(L.title, x + 60, y + 9);
  const kw = Math.ceil(g.measureText(L.control).width) + 14;
  g.fillStyle = done ? '#3fbf7a' : Math.floor(clock * 2) % 2 ? c[1] : '#6a35d0'; g.fillRect(x + 60, y + 24, kw, 17); g.fillStyle = '#ffffff'; g.fillText(done ? '✓' : '', x + 66 + kw, y + 26); g.fillText(L.control, x + 67, y + 26);
  g.font = FONT; g.fillStyle = '#e9e3f5'; L.lines.forEach((l, i) => g.fillText(l, x + 14, y + 47 + i * 14));
  g.restore();
}
