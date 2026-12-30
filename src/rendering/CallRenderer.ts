import { VIEW_W } from '../camera/Camera';
import { CALL, type PhoneCall } from '../story/PhoneCall';
import { CALL_TEXT } from '../story/RoutesText';
import { ROUTE_IDS, ROUTES } from '../story/Routes';
import { FONT, FONT_BOLD } from './Fonts';

/** The informant's call (선택형 스테이지 명세 2): the strip on the screen, and the telephone itself in the world. Read only. */
type G = CanvasRenderingContext2D;
const R = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const slant = (g: G, c: string, x: number, y: number, w: number, h: number, k: number): void => { g.fillStyle = c; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w + k, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); };
const clamp = (v: number): number => Math.max(0, Math.min(1, v));

/** A telephone, 9 x 15, its glass lit. */
function phone(g: G, x: number, y: number, lit: string): void {
  R(g, '#05040a', x - 1, y - 1, 11, 17); R(g, '#3a3450', x, y, 9, 15); R(g, '#6a6088', x, y, 9, 1); R(g, '#12101c', x + 1, y + 2, 7, 10); R(g, lit, x + 2, y + 3, 5, 8); R(g, '#8a80a8', x + 3, y + 13, 3, 1);
}

/** `talking`: he is speaking right now (the waves move with his voice). */
export function drawCallStrip(g: G, c: PhoneCall, clock: number, talking: boolean): void {
  if (c.state === 'gone') return;
  const ring = c.state === 'ring', a = c.state === 'over' ? clamp((CALL.over - c.t) / 0.3) : ring ? clamp((c.t - 0.05) / 0.2) : 1;
  if (a <= 0) return;
  const w = 196, h = 30, x = Math.round((VIEW_W - w) / 2), y = 8 - Math.round((1 - a) * 10);
  g.save();
  g.globalAlpha = a; g.textBaseline = 'top'; g.textAlign = 'left';
  slant(g, 'rgba(0,0,0,0.5)', x + 3, y + 3, w, h, 8); slant(g, 'rgba(14,8,24,0.94)', x, y, w, h, 8);
  slant(g, '#ff4fa8', x, y, 3, h, 8); R(g, 'rgba(255,79,168,0.6)', x + 1, y + h - 1, w - 1, 1); R(g, 'rgba(255,79,168,0.35)', x + 8, y, w, 1);
  const buzz = ring && (c.t % CALL.buzz) < 0.55, shake = buzz ? (Math.floor(c.t * 40) % 2 ? 1 : -1) : 0;
  phone(g, x + 19 + shake, y + 7, ring ? (Math.floor(c.t * 6) % 2 ? '#8ff0ff' : '#3a8aa8') : c.state === 'on' ? '#7dffb4' : '#5a5270');
  if (buzz) for (let i = 0; i < 2; i++) { R(g, '#ff8cc6', x + 12 - i * 3, y + 11 - i, 1, 7 + i * 2); R(g, '#ff8cc6', x + 34 + i * 3, y + 11 - i, 1, 7 + i * 2); }
  g.font = FONT_BOLD; g.fillStyle = '#f7f3fb'; g.fillText(ring ? CALL_TEXT.ring : c.state === 'on' ? CALL_TEXT.on : CALL_TEXT.over, x + 46, y + 9);
  if (!ring) { const tw = Math.ceil(g.measureText(c.state === 'on' ? CALL_TEXT.on : CALL_TEXT.over).width); g.font = FONT; g.fillStyle = '#ffb3dc'; g.fillText(CALL_TEXT.who, x + 46 + tw + 10, y + 9); }
  if (c.state === 'on') for (let i = 0; i < 11; i++) { // his voice on the line
    const v = talking ? 2 + Math.abs(Math.sin(clock * 9 + i * 1.7) * Math.sin(clock * 4.3 + i * 0.9)) * 13 : 2;
    R(g, talking ? '#ff4fa8' : '#6a4a72', x + w - 52 + i * 4, y + h / 2 - v / 2, 2, v);
  }
  // the routes he sends
  c.routes.forEach((t, i) => {
    const k = clamp(t / 0.22), e = 1 - (1 - k) ** 3, r = ROUTES[ROUTE_IDS[i]], cw = 66, cx = VIEW_W / 2 - 2 * (cw + 6) + i * (cw + 6) + 1, cy = y + h + 7 + Math.round((1 - e) * -8);
    g.globalAlpha = a * k;
    slant(g, 'rgba(14,8,24,0.94)', cx, cy, cw, 20, 5); slant(g, r.color, cx, cy, 3, 20, 5); R(g, r.color, cx + 1, cy + 19, cw - 1, 1);
    // a pin on a map
    R(g, r.color, cx + 13, cy + 4, 5, 1); R(g, r.color, cx + 12, cy + 5, 7, 4); R(g, '#0e0818', cx + 14, cy + 6, 3, 2); R(g, r.color, cx + 13, cy + 9, 5, 1); R(g, r.color, cx + 14, cy + 10, 3, 2); R(g, r.color, cx + 15, cy + 12, 1, 3);
    g.font = FONT_BOLD; g.fillStyle = '#f7f3fb'; g.fillText(r.kind, cx + 27, cy + 4);
    if (k < 1) { g.globalAlpha = a * (1 - k); slant(g, '#ffffff', cx, cy, cw, 20, 5); }
  });
  g.restore();
}

/** In the world: it buzzes in her jacket (over her head, so it is seen), then it is at her ear. `hand`: her near hand. */
export function drawCallWorld(g: G, c: PhoneCall, x: number, headY: number, hand: { x: number; y: number }, facing: number): void {
  if (c.state === 'ring') {
    const k = clamp(c.t / 0.15), on = (c.t % CALL.buzz) < 0.55, sx = on ? (Math.floor(c.t * 40) % 2 ? 1 : -1) : 0, y = headY - 32;
    g.save(); g.globalAlpha = k;
    R(g, 'rgba(14,8,24,0.92)', x - 12, y - 3, 25, 23); R(g, '#ff4fa8', x - 12, y - 3, 25, 1); R(g, '#ff4fa8', x - 12, y + 19, 25, 1); R(g, 'rgba(14,8,24,0.92)', x - 2, y + 20, 5, 2); R(g, 'rgba(14,8,24,0.92)', x - 1, y + 22, 3, 2);
    phone(g, x - 4 + sx, y + 1, Math.floor(c.t * 6) % 2 ? '#8ff0ff' : '#3a8aa8');
    if (on) { R(g, '#ff8cc6', x - 9, y + 5, 1, 7); R(g, '#ff8cc6', x + 9, y + 5, 1, 7); }
    g.restore();
  } else if (c.raised > 0.75) {
    const hx = Math.round(hand.x), hy = Math.round(hand.y);
    R(g, '#07060c', hx - 1, hy - 5, 4, 9); R(g, '#3c3654', hx - 1 + (facing > 0 ? 0 : 1), hy - 5, 2, 8); R(g, c.state === 'on' ? '#8ff0c8' : '#4a4460', hx + (facing > 0 ? 2 : -1), hy - 4, 1, 5);
  }
}
