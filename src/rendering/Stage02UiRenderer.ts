import { VIEW_H, VIEW_W } from '../camera/Camera';
import { stageTally } from '../config/AtParts';
import { SCENE_SKIP } from '../story/Stage02AfterText';
import type { SkipHold } from '../story/SkipHold';
import { BOSS_CARD_SECONDS, CARD_MIN, CLEAR_MIN, RECORD_MIN, THREAD_SHOW, type Stage02Director } from '../story/Stage02Director';
import { BOSS_CARD, BOSS_SKIP, CARGO_RECORDS, STAGE02_TITLE, WIRE_CARD } from '../story/Stage02Text';
import { CHEONHANG as C, drawChMark } from './CheonhangMark';
import { FONT, FONT_BOLD } from './Fonts';
import { drawPcPrompt } from './cheonhang/OfficeArt';
import { drawTradeTerminal } from './cheonhang/TradeTerminalUi';
import { drawClearScreen, drawLongBossBar, drawToast, type BossBarLook } from './Stage01UiRenderer';

/**
 * STAGE 02 screen UI (read only): the thread at her hand, the NEW ABILITY card, cargo papers, the office
 * computer, the clear screen, toasts and the place name. The lessons use the shared hint panel (StoryRenderer).
 */
type G = CanvasRenderingContext2D;
const BIG = '24px Galmuri11Bold, Galmuri11, monospace';

/** World pass (camera transform on): strands of pink thread fan out of her hand and sway there for a moment (명세 8). */
export function drawHandThread(g: G, d: Stage02Director, hand: { x: number; y: number }): void {
  const t = d.threadT;
  if (t === null) return;
  const f = d.w.player.facing, k = 1 - (1 - Math.min(1, t / 0.4)) ** 2, out = Math.min(1, Math.max(0, (THREAD_SHOW - t) / 0.35));
  const at = (i: number, s: number): [number, number] => {
    const u = s / 44; // spread and sway grow with the distance from the hand
    return [Math.round(hand.x + f * s), Math.round(hand.y - (i - 2) * 7 * u + Math.sin(u * 4 - t * 7 + i * 1.9) * (1 + 5 * u) * u)];
  };
  g.save();
  for (const pass of [0, 1]) for (let i = 0; i < 5; i++) { // the glow of all of them, then the threads
    const mid = i === 2, len = (44 + ((i * 23) % 17)) * k;
    for (let s = 0; s < len; s++) {
      const [x, y] = at(i, s), end = Math.min(1, (len - s) / 14);
      g.globalAlpha = out * end * (pass ? 1 : 0.16);
      g.fillStyle = pass && mid ? '#ffe3f1' : pass && i % 2 ? '#ff8cc6' : '#ff4fa8';
      if (pass) g.fillRect(x, y, 1, mid || s < 18 ? 2 : 1); else g.fillRect(x, y - 2, 1, 6);
    }
  }
  g.fillStyle = '#ffffff'; // sparks along them
  for (let i = 0; i < 9; i++) {
    const p = (t * 1.5 + i * 0.137) % 1, [x, y] = at(i % 5, 6 + p * 46 * k);
    g.globalAlpha = out * (1 - p);
    g.fillRect(x, y - (i % 3) + 1, i % 2 ? 1 : 2, i % 2 ? 1 : 2);
  }
  const palm = out * (0.42 + 0.2 * Math.sin(t * 16)), x = Math.round(hand.x), y = Math.round(hand.y); // the light in her palm
  g.fillStyle = '#ff4fa8';
  for (const [r, a] of [[9, 0.3], [6, 0.5], [3, 1]]) { g.globalAlpha = palm * a; g.fillRect(x - r, y - r + 2, r * 2 + 1, r * 2 - 3); g.fillRect(x - r + 2, y - r, r * 2 - 3, r * 2 + 1); }
  g.restore();
}

/** World pass: the key at the office computer. */
export const drawStage02World = (g: G, d: Stage02Director, clock: number): void => { if (d.atPc) drawPcPrompt(g, clock); };

/** UI buffer, under the dialogue. `clock`: seconds, for blinking. */
export function drawStage02Ui(g: G, d: Stage02Director, clock: number): void {
  if (d.toast && d.phase === 'play') drawToast(g, d.toast, '#ff8cc6', C.white);
  if (d.bossBar && d.phase === 'play') drawLongBossBar(g, d.bossBar, clock, VICTOR_BAR);
  if (d.canSkipBoss) drawSkip(g, clock);
  if (d.phase === 'bossCard') drawBossCard(g, d.phaseTime);
  if (d.phase === 'card') drawAbilityCard(g, d, clock);
  if (d.phase === 'record' && d.record) drawPaper(g, d.record, d.phaseTime, clock);
  if (d.phase === 'finale' || d.phase === 'absorb' || d.phase === 'office') drawSkipHold(g, d.skip);
  if (d.terminal) drawTradeTerminal(g, d.terminal, clock);
}

/** His bar: purple, and once gravity breaks a paler, hotter purple in a glowing frame. */
const VICTOR_BAR: BossBarLook = { frame: '#3a1f6e', glow: '180,140,255', fill1: ['#6d3fd0', '#a877ff'], fill2: ['#c23cff', '#ff5ad8'], notch: true, slim: true };

/** Scene she has watched before (명세 50). */
export function drawSkip(g: G, clock: number, edge = '#7a4fd8', light = '#d9c8ff'): void {
  g.save();
  g.font = FONT; g.textBaseline = 'middle'; g.textAlign = 'right';
  const w = Math.ceil(g.measureText(BOSS_SKIP).width) + 16;
  g.fillStyle = 'rgba(8,6,16,0.75)'; g.fillRect(VIEW_W - w - 8, 8, w, 18);
  g.fillStyle = edge; g.fillRect(VIEW_W - w - 8, 8, 1, 18); g.fillRect(VIEW_W - 9, 8, 1, 18);
  g.fillStyle = Math.floor(clock * 1.6) % 2 ? light : '#ffffff';
  g.fillText(BOSS_SKIP, VIEW_W - 16, 18);
  g.restore();
}

/** Hold C to leave a scene out: the note fills up while the key is down. */
export function drawSkipHold(g: G, s: SkipHold, light = '#ff8cc6'): void {
  if (!s.visible && !s.k) return;
  g.save();
  g.font = FONT; g.textBaseline = 'middle'; g.textAlign = 'right';
  const w = Math.ceil(g.measureText(SCENE_SKIP).width) + 16, x = VIEW_W - w - 8;
  g.globalAlpha = s.k ? 1 : 0.55;
  g.fillStyle = 'rgba(8,6,16,0.7)'; g.fillRect(x, 8, w, 18);
  g.fillStyle = light; g.globalAlpha *= 0.55; g.fillRect(x, 8, Math.round(w * Math.min(1, s.k)), 18); g.globalAlpha = s.k ? 1 : 0.55;
  g.fillStyle = '#ffffff'; g.fillText(SCENE_SKIP, VIEW_W - 16, 18);
  g.restore();
}

/** STAGE 02 is over: the clear screen of STAGE 01, with what she found (AT 파츠). */
export function drawStage02Clear(g: G, d: Stage02Director, clock: number): void {
  if (d.phase !== 'clear') return;
  const n = stageTally(d.save.atParts, 'stage02')!, t = d.phaseTime < 0 ? CLEAR_MIN : d.phaseTime;
  drawClearScreen(g, { code: STAGE02_TITLE.code, name: STAGE02_TITLE.name, sub: STAGE02_TITLE.place, found: [`AT PARTS : ${n.parts[0]} / ${n.parts[1]}`, `AT CORE : ${n.cores[0]} / ${n.cores[1]}`] }, t, t >= CLEAR_MIN, clock);
}

/** Letters `h` px tall out of the bold pixel font (12 px, whole steps), leaning like everything on this card. */
export function bigText(g: G, s: string, x: number, y: number, k: number, color: string, shade: string): void {
  g.save();
  g.translate(Math.round(x), Math.round(y));
  g.transform(k, 0, -0.22 * k, k, 0, 0);
  g.font = FONT_BOLD; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#05020b'; for (const [dx, dy] of [[1, 1], [0.6, 0.6], [-0.4, 0]]) g.fillText(s, dx, dy);
  g.fillStyle = shade; g.fillText(s, 0.35, 0.35);
  g.fillStyle = color; g.fillText(s, 0, 0);
  g.restore();
}

/** 보스 소개 (명세 15): black and deep purple, everything on the slant; gravity pulls the bands of the picture apart. */
function drawBossCard(g: G, t: number): void {
  const T = BOSS_CARD_SECONDS, ease = (a: number, d: number): number => 1 - (1 - Math.max(0, Math.min(1, (t - a) / d))) ** 4;
  const out = Math.max(0, (t - (T - 0.32)) / 0.32), open = ease(0, 0.24) * (1 - out ** 2), cx = VIEW_W / 2, cy = VIEW_H / 2 - 4;
  g.save();
  g.fillStyle = `rgba(4,1,10,${0.72 * open})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  const slab = (y: number, h: number, shift: number, color: string): void => { // a band across the screen, on the slant
    const s = 0.2, x0 = -40 + shift, x1 = VIEW_W + 40 + shift;
    g.fillStyle = color; g.beginPath();
    g.moveTo(x0, y + (cx - x0) * s); g.lineTo(x1, y + (cx - x1) * s); g.lineTo(x1, y + (cx - x1) * s + h); g.lineTo(x0, y + (cx - x0) * s + h); g.closePath(); g.fill();
  };
  const go = (1 - ease(0.02, 0.3)) * 760 + out * out * 700;
  slab(cy - 78 * open, 156 * open, 0, '#0a0416');
  slab(cy - 96 * open, 10, -go, '#4a1fa0'); slab(cy - 84 * open, 3, go, '#b48cff');
  slab(cy + 80 * open, 14, go, '#4a1fa0'); slab(cy + 99 * open, 3, -go, '#b48cff');
  g.save();
  g.beginPath(); g.rect(0, 0, VIEW_W, VIEW_H); g.clip();
  g.globalAlpha = 0.5 * open;
  for (let i = 0; i < 26; i++) { const u = (t * (0.5 + (i % 5) * 0.13) + i * 0.137) % 1, x = (i * 97 + 31) % VIEW_W; g.fillStyle = i % 3 ? '#5b2fb8' : '#b48cff'; g.fillRect(x, VIEW_H * (1 - u), 1 + (i % 2), 5 + (i % 4) * 4); }
  // the pull: rings about the middle of the name
  g.lineWidth = 1;
  for (let i = 0; i < 5; i++) { const u = 1 - ((t * 0.55 + i / 5) % 1); g.globalAlpha = (1 - u) * 0.5 * open; g.strokeStyle = i % 2 ? '#7a4fd8' : '#3b1f78'; g.beginPath(); g.ellipse(cx, cy, 60 + u * 300, 26 + u * 150, -0.2, 0, Math.PI * 2); g.stroke(); }
  g.restore();
  const slide = (a: number, dir: number): number => (1 - ease(a, 0.34)) * 620 * dir + out * out * 700 * dir;
  const jolt = t < 0.62 ? Math.round(Math.sin(t * 90) * (0.62 - t) * 9) : 0;
  g.globalAlpha = open;
  bigText(g, BOSS_CARD.name[0], cx - 226 + slide(0.1, -1) + jolt, cy + 6, 5, '#ffffff', '#b48cff');
  bigText(g, BOSS_CARD.name[1], cx + 6 + slide(0.2, 1) - jolt, cy + 40, 5, '#d9c8ff', '#7a4fd8');
  const late = ease(0.5, 0.3) * open;
  g.globalAlpha = late;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left'; g.font = FONT_BOLD;
  const gw = Math.ceil(g.measureText(BOSS_CARD.grade).width) + 20, gx = cx - 224 - (1 - late) * 30, gy = cy - 68;
  g.fillStyle = '#6d3fd0'; g.beginPath(); g.moveTo(gx + 6, gy); g.lineTo(gx + gw + 6, gy); g.lineTo(gx + gw, gy + 20); g.lineTo(gx, gy + 20); g.closePath(); g.fill();
  g.fillStyle = '#ffffff'; g.fillText(BOSS_CARD.grade, gx + 13, gy + 15);
  g.font = BIG; g.fillStyle = '#ffffff'; g.fillText(BOSS_CARD.korean, cx - 210 - (1 - late) * 30, cy + 42);
  g.font = FONT_BOLD; g.fillStyle = '#c9adff'; // under the name, clear of the lower bands
  g.fillText(BOSS_CARD.power.split('').join('\u200a'), cx - 210 - (1 - late) * 30, cy + 64);
  g.fillStyle = '#7a4fd8'; g.fillRect(cx - 210 - (1 - late) * 30, cy + 70, 164, 1);
  // bands of the finished picture slip sideways, strongest when the name lands
  const pull = open * (t < 1 ? (1 - t) * 13 : 1.6 + out * 22);
  g.globalAlpha = 1;
  if (pull > 0.8) for (let y = 40; y < VIEW_H - 40; y += 4) { const dx = Math.round(Math.sin(y * 0.055 + t * 7) * pull * Math.exp(-(((y - cy) / 90) ** 2))); if (dx) g.drawImage(g.canvas, 0, y, VIEW_W, 4, dx, y, VIEW_W, 4); }
  g.restore();
}

const closeKey = (g: G, x: number, y: number, clock: number, color: string): void => {
  g.font = FONT; g.textAlign = 'center'; g.fillStyle = Math.floor(clock * 2) % 2 ? color : '#ffffff';
  g.fillText('Z / Enter', x, y);
};

function keyCap(g: G, label: string, x: number, y: number): number {
  g.font = FONT_BOLD;
  const w = Math.max(18, Math.ceil(g.measureText(label).width) + 11);
  g.fillStyle = '#0a0812'; g.fillRect(x, y, w, 18);
  g.fillStyle = '#e9e3f5'; g.fillRect(x, y, w, 16);
  g.fillStyle = '#b9b0cc'; g.fillRect(x, y + 14, w, 2);
  g.fillStyle = '#1a1424'; g.textAlign = 'center';
  g.fillText(label, x + Math.round(w / 2), y + 2);
  g.textAlign = 'left';
  return w;
}

/** Small picture of a use of the wire: her figure, the thread, what it hits. */
function wirePicture(g: G, x: number, y: number, up: boolean, clock: number): void {
  g.fillStyle = '#0b0a16'; g.fillRect(x, y, 74, 42);
  g.fillStyle = '#322a4a'; g.fillRect(x, y + 38, 74, 4);
  if (up) g.fillRect(x, y, 74, 5); else g.fillRect(x + 66, y, 8, 38);
  const px = up ? x + 36 : x + 12, py = y + 38;
  // figure
  g.fillStyle = '#d8d2ea'; g.fillRect(px - 2, py - 20, 5, 5);
  g.fillStyle = '#8c7fae'; g.fillRect(px - 2, py - 15, 5, 8); g.fillRect(px - 3, py - 7, 3, 7); g.fillRect(px + 1, py - 7, 3, 7);
  if (up) g.fillRect(px + 2, py - 20, 2, 6); else g.fillRect(px + 3, py - 14, 5, 2);
  // thread, shot out and held
  const k = Math.min(1, (clock * 0.9 % 1) * 2.4);
  g.fillStyle = '#ff4fa8';
  if (up) { const h = Math.round(13 * k); g.fillRect(px + 2, py - 20 - h, 1, h); if (k >= 1) g.fillRect(px, y + 5, 5, 1); }
  else { const w = Math.round(46 * k); g.fillRect(px + 8, py - 14, w, 1); if (k >= 1) g.fillRect(x + 65, py - 16, 1, 5); }
}

/** NEW ABILITY (명세 8). */
function drawAbilityCard(g: G, d: Stage02Director, clock: number): void {
  const t = d.phaseTime, open = 1 - (1 - Math.min(1, t / 0.28)) ** 3;
  const W = 388, H = 196, x = Math.round((VIEW_W - W) / 2), h = Math.round(H * open), y = Math.round((VIEW_H - h) / 2) - 8;
  g.save();
  g.fillStyle = `rgba(3,3,10,${0.62 * open})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.beginPath(); g.rect(x - 8, y - 4, W + 16, h + 8); g.clip();
  g.fillStyle = '#100c1c'; g.fillRect(x, y, W, h);
  g.fillStyle = '#171128'; for (let yy = y + 3; yy < y + h; yy += 4) g.fillRect(x, yy, W, 1);
  g.fillStyle = '#ff4fa8'; g.fillRect(x, y, W, 1); g.fillRect(x, y + h - 1, W, 1);
  const top = Math.round((VIEW_H - H) / 2) - 8;
  g.textBaseline = 'top'; g.textAlign = 'center';
  g.globalAlpha = Math.max(0, Math.min(1, (t - 0.16) / 0.2));
  g.font = FONT_BOLD; g.fillStyle = '#ff8cc6';
  g.fillText(WIRE_CARD.head, VIEW_W / 2, top + 14);
  // a thread runs through the title line
  const run = Math.min(1, Math.max(0, (t - 0.2) / 0.5));
  g.fillStyle = '#ff4fa8';
  for (let i = 0; i < 150 * run; i++) {
    const yy = top + 46 + Math.round(Math.sin(i * 0.12 + clock * 3) * 1.6);
    g.fillRect(x + 18 + i * 0.45, yy, 1, 1); g.fillRect(x + W - 18 - i * 0.45, yy, 1, 1);
  }
  g.font = BIG; g.fillStyle = '#ffffff';
  g.fillText(WIRE_CARD.name, VIEW_W / 2, top + 34);
  WIRE_CARD.uses.forEach((use, i) => {
    const cut = use.indexOf(' : '), yy = top + 76 + i * 50;
    wirePicture(g, x + 34, yy, i === 1, clock);
    let kx = x + 126;
    use.slice(0, cut).split(' ').forEach((k) => {
      if (k === '+') { g.font = FONT; g.fillStyle = '#c9b8d8'; g.textAlign = 'left'; g.fillText('+', kx + 2, yy + 15); kx += 13; } else kx += keyCap(g, k, kx, yy + 12) + 3;
    });
    g.font = FONT; g.textAlign = 'left'; g.fillStyle = '#f3e6cf';
    g.fillText(use.slice(cut + 1), kx + 3, yy + 15);
  });
  g.textAlign = 'center';
  if (t >= CARD_MIN) closeKey(g, VIEW_W / 2, top + H - 18, clock, '#ff8cc6');
  g.restore();
}

/** One cargo paper on a clipboard: letterhead, number, a few filled-in lines. */
function drawPaper(g: G, id: string, t: number, clock: number): void {
  const r = CARGO_RECORDS[id];
  if (!r) return;
  const k = 1 - (1 - Math.min(1, t / 0.2)) ** 3;
  const W = 316, H = 86 + r.rows.length * 26 + 26, x = Math.round((VIEW_W - W) / 2), y = Math.round((VIEW_H - H) / 2 + (1 - k) * 24) - 6;
  g.save();
  g.fillStyle = `rgba(3,5,10,${0.6 * k})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
  g.globalAlpha = k;
  g.fillStyle = '#00000080'; g.fillRect(x + 4, y + 5, W, H);
  g.fillStyle = '#3a2f28'; g.fillRect(x - 6, y - 8, W + 12, H + 14);               // board
  g.fillStyle = '#4b3d33'; g.fillRect(x - 6, y - 8, W + 12, 1);
  g.fillStyle = '#c4c3b6'; g.fillRect(x, y, W, H);
  g.fillStyle = '#d3d2c5'; g.fillRect(x, y, W, H - 3);
  g.fillStyle = '#b3b2a4'; for (let i = 0; i < 46; i++) g.fillRect(x + (i * 97) % W, y + (i * 53) % H, 2 + (i % 3), 1); // worn
  g.fillStyle = '#8f8d7e'; g.fillRect(x + W - 13, y + H - 12, 13, 12); g.fillStyle = '#e4e3d8'; g.fillRect(x + W - 13, y + H - 12, 11, 10); // corner
  g.fillStyle = '#7d8691'; g.fillRect(VIEW_W / 2 - 26, y - 13, 52, 13); g.fillStyle = '#a9b3bd'; g.fillRect(VIEW_W / 2 - 26, y - 13, 52, 2); g.fillStyle = '#4c545e'; g.fillRect(VIEW_W / 2 - 8, y - 17, 16, 6); // clip
  g.textBaseline = 'top'; g.textAlign = 'left';
  drawChMark(g, x + 24, y + 22, 1, C.navy, C.teal);
  g.font = FONT_BOLD; g.fillStyle = C.navy; g.fillText('천항그룹', x + 40, y + 11);
  g.font = '8px monospace'; g.fillStyle = '#3e5a66'; g.fillText('CHEONHANG GROUP', x + 40, y + 26);
  g.font = FONT; g.fillStyle = '#54514a'; g.textAlign = 'right'; g.fillText(`No. ${r.no}`, x + W - 16, y + 12);
  g.fillStyle = C.navy; g.fillRect(x + 14, y + 40, W - 28, 2);
  g.textAlign = 'center'; g.font = FONT_BOLD; g.fillStyle = '#1b1d22'; g.fillText(r.title, x + W / 2, y + 50);
  r.rows.forEach(([head, body], i) => {
    const yy = y + 74 + i * 26;
    g.fillStyle = '#8b897b'; g.fillRect(x + 14, yy, W - 28, 1);
    g.fillStyle = '#bdbcae'; g.fillRect(x + 14, yy + 1, 92, 25);
    g.textAlign = 'left'; g.font = FONT; g.fillStyle = '#4a4840'; g.fillText(head, x + 22, yy + 8);
    g.fillStyle = '#15171c'; g.fillText(body, x + 116, yy + 8);
  });
  g.fillStyle = '#8b897b'; g.fillRect(x + 14, y + 74 + r.rows.length * 26, W - 28, 1);
  if (t >= RECORD_MIN) closeKey(g, VIEW_W / 2, y + H + 14, clock, '#ff8cc6');
  g.restore();
}

/** Place name over the fade in: number, name, place. On the dark ground, below the lit sign of the gate. */
export function drawStage02Caption(g: G, d: Stage02Director): void {
  const a = d.captionAlpha;
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const cx = VIEW_W / 2, y = 298, grow = Math.min(1, Math.max(0, (d.captionTime - 0.5) / 0.9));
  const put = (s: string, yy: number, font: string, color: string) => { g.font = font; g.fillStyle = '#000000'; g.fillText(s, cx + 1, yy + 1); g.fillStyle = color; g.fillText(s, cx, yy); };
  put(STAGE02_TITLE.code, y - 30, FONT_BOLD, '#ff8cc6');
  put(STAGE02_TITLE.name, y, BIG, '#ffffff');
  put(STAGE02_TITLE.place, y + 30, FONT, '#c8d6de');
  g.fillStyle = '#ff4fa8';
  const w = Math.round(104 * grow);
  for (let i = -w; i <= w; i++) g.fillRect(cx + i, y + 11 + Math.round(Math.sin(i * 0.05 + d.captionTime * 2) * 1.4), 1, 1);
  g.restore();
}
