import { VIEW_H, VIEW_W } from '../camera/Camera';
import { AT_ABILITIES } from '../config/AtAbilities';
import { ROUTES, routeTally } from '../story/Routes';
import { FURNACE_CARD_SECONDS, PHASE_CARD_SECONDS, RESULT_MIN, STAGE03_CAPTION_SECONDS, SCRAP_CLEAR_SECONDS, type Stage03Director } from '../story/Stage03Director';
import { FURNACE_CARD, ROUTE_RESULT, SCRAP_CLEAR, SCRAP_HUD, SCRAP_WARNING, STAGE03_TITLE } from '../story/Stage03Text';
import { F, hazard, type G } from './cheonhang/HarborDraw';
import { FONT, FONT_BOLD } from './Fonts';
import { drawLongBossBar, drawToast, type BossBarLook } from './Stage01UiRenderer';
import { bigText, drawSkip, drawSkipHold } from './Stage02UiRenderer';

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
  if (d.bossBar && d.phase === 'play') drawLongBossBar(g, d.bossBar, clock, FURNACE_BAR);
  if (d.banner && d.phase === 'play') drawBanner(g, d.banner);
  if (d.canSkipBoss) drawSkip(g, clock, '#c7560e', '#ffcf9a');
  if (d.phase === 'bossCard') drawFurnaceCard(g, d.phaseTime);
  if (d.phase === 'bossShift' || d.phase === 'finale' || d.phase === 'absorb') drawSkipHold(g, d.skip, ORANGE);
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

/** Her bar: molten orange, white-hot in the second phase. */
const FURNACE_BAR: BossBarLook = { frame: '#7a2e10', glow: '255,140,60', fill1: ['#c7400e', '#ff9a2e'], fill2: ['#ff3a14', '#ffd86a'], notch: true, slim: true };

/** WARNING, what she is, her name (최종보스 명세 12): iron doors with a furnace behind them. */
function drawFurnaceCard(g: G, t: number): void {
  const T = FURNACE_CARD_SECONDS, out = Math.max(0, (t - (T - 0.35)) / 0.35), open = ease(t / 0.22) * (1 - out * out), cx = VIEW_W / 2, cy = 172, h = Math.round(168 * open);
  if (h < 2) return;
  const y0 = Math.round(cy - h / 2), jolt = t < 0.55 ? Math.round(Math.sin(t * 95) * (0.55 - t) * 12) : 0;
  g.save();
  F(g, `rgba(8,3,2,${(0.66 * open).toFixed(3)})`, 0, 0, VIEW_W, VIEW_H);
  g.beginPath(); g.rect(0, y0, VIEW_W, h); g.clip();
  F(g, '#120605', 0, y0, VIEW_W, h);
  for (let i = 0; i < 18; i++) F(g, `rgba(255,${84 + i * 4},24,${(0.012 + i * 0.011).toFixed(3)})`, 0, cy - 12 + i * 5.4, VIEW_W, 5.4);
  for (let i = 0; i < 64; i++) { // fire out of the lower edge
    const k = (t * (1 + (i % 5) * 0.16) + i * 0.231) % 1, x = (i * 41.3) % (VIEW_W + 20) - 10, w = Math.round((1 - k) * 17);
    F(g, k < 0.2 ? '#ffd86a' : k < 0.45 ? '#ff9a2e' : k < 0.75 ? '#d8420e' : '#6e1a0a', x - w / 2 + Math.sin(t * 7 + i) * k * 6, cy + 84 - k * 56, w, 7);
  }
  const run = (t * 60) % 24;
  hazard(g, -24 + run, y0 + 2, VIEW_W + 48, 9, 24, '#ff7a1e', '#1a0905'); hazard(g, -24 - run + 24, y0 + h - 11, VIEW_W + 48, 9, 24, '#ff7a1e', '#1a0905');
  const slide = (a: number, dir: number): number => (1 - ease((t - a) / 0.3)) * 620 * dir + out * out * 640 * dir;
  const beat = 0.7 + 0.3 * Math.sin(t * 9);
  put(g, FURNACE_CARD.head, cx + slide(0.05, -1), cy - 44, BIG, `rgb(255,${Math.round(60 + beat * 70)},50)`);
  bigText(g, FURNACE_CARD.name, cx - 142 + slide(0.14, 1) + jolt, cy + 28, 5, '#ffffff', '#ff7a1e');
  g.globalAlpha = ease((t - 0.5) / 0.25) * (1 - out);
  g.font = FONT_BOLD;
  const kw = Math.ceil(g.measureText(FURNACE_CARD.kind).width) + 24;
  F(g, '#c7400e', cx - kw / 2, cy + 42, kw, 20); F(g, '#ffb347', cx - kw / 2, cy + 42, kw, 1);
  put(g, FURNACE_CARD.kind, cx, cy + 56, FONT_BOLD, '#ffffff');
  g.restore();
}

/** PHASE 01 / 02: high up, out of the way of the fight. */
function drawBanner(g: G, b: { no: string; name: string; t: number }): void {
  const a = Math.min(1, b.t / 0.16, (PHASE_CARD_SECONDS - b.t) / 0.4), cx = VIEW_W / 2, y = 74, w = Math.round(150 * ease(b.t / 0.35));
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  for (let i = 0; i < 5; i++) F(g, 'rgba(12,4,2,0.26)', cx - w - 30 + i * 15, y - 28 + i, (w + 30 - i * 15) * 2, 56 - i * 2);
  F(g, ORANGE, cx - w, y - 27, w * 2, 1); F(g, ORANGE, cx - w, y + 27, w * 2, 1);
  put(g, b.no, cx, y - 11, FONT_BOLD, ORANGE);
  put(g, b.name, cx, y + 17, BIG, '#ffffff');
  g.restore();
}

const clockText = (s: number): string => { const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, q = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${q}` : `${m}:${q}`; };

/** MISSION CLEAR (최종보스 명세 24.1): what was done, what was found, what is hers now. Covers the whole screen. */
export function drawStage03Result(g: G, d: Stage03Director, clock: number): void {
  const r = d.result, R = ROUTE_RESULT;
  if (d.phase !== 'clear' || !r) return;
  const t = d.phaseTime < 0 ? RESULT_MIN + 9 : d.phaseTime, n = routeTally(d.save.atParts, 'stage03'), cx = VIEW_W / 2, x0 = 150, x1 = 490;
  g.save();
  F(g, '#0b0605', 0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 24; i++) F(g, `rgba(255,96,24,${(i * 0.0055).toFixed(4)})`, 0, VIEW_H - 168 + i * 7, VIEW_W, 7);
  for (let i = 0; i < 40; i++) { const k = (clock * (0.05 + (i % 7) * 0.013) + i * 0.173) % 1; g.globalAlpha = Math.sin(k * Math.PI) * 0.7; F(g, i % 4 ? '#ff7a1e' : '#ffd86a', (i * 83.7 + Math.sin(clock + i) * 8) % VIEW_W, VIEW_H - k * 300, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
  g.globalAlpha = Math.min(1, t / 0.4);
  hazard(g, 0, 0, VIEW_W, 5, 20, '#8a4a14', '#120907'); hazard(g, 0, VIEW_H - 5, VIEW_W, 5, 20, '#8a4a14', '#120907');
  put(g, R.head, cx, 50 - Math.round((1 - ease(t / 0.4)) * 14), HUGE, '#ffffff');
  const w = Math.round(170 * ease((t - 0.2) / 0.5)); F(g, ORANGE, cx - w, 60, w * 2, 2);
  put(g, STAGE03_TITLE.code, cx, 80, FONT_BOLD, ORANGE); put(g, STAGE03_TITLE.name, cx, 98, FONT_BOLD, '#ffffff'); put(g, ROUTES.stage03.route, cx, 114, FONT, '#d8b898');
  const rows: [string, string, boolean][] = [
    [`${R.boss}  ${R.bossName}`, r.boss ? R.bossDone : '-', r.boss], [`${R.mid}  ${R.midName}`, r.mid ? R.midDone : '-', r.mid],
    [R.parts, `${n.parts[0]} / ${n.parts[1]}`, n.parts[0] >= n.parts[1]], [R.core, `${n.cores[0]} / ${n.cores[1]}`, n.cores[0] >= n.cores[1]],
    [R.ability, r.flame ? R.got : R.none, r.flame], [R.time, clockText(r.time), false],
  ];
  rows.forEach(([k, v, on], i) => {
    const a = ease((t - 0.5 - i * 0.14) / 0.25), y = 126 + i * 19;
    if (a <= 0) return;
    g.globalAlpha = a;
    F(g, i % 2 ? 'rgba(255,170,110,0.05)' : 'rgba(255,170,110,0.1)', x0, y, x1 - x0, 18); F(g, on ? ORANGE : '#5a3a2a', x0, y, 2, 18);
    put(g, k, x0 + 12 - Math.round((1 - a) * 16), y + 13, FONT, '#e8d0b8', 'left'); put(g, v, x1 - 12, y + 13, FONT_BOLD, on ? '#ffc27a' : '#ffffff', 'right');
  });
  const b = ease((t - 1.5) / 0.35);
  if (r.flame && b > 0) {
    const f = AT_ABILITIES.flame, y = 252;
    g.globalAlpha = b;
    F(g, 'rgba(90,26,8,0.75)', cx - 170 * b, y, 340 * b, 62); F(g, ORANGE, cx - 170 * b, y, 340 * b, 1); F(g, ORANGE, cx - 170 * b, y + 61, 340 * b, 1);
    put(g, R.newAbility, cx, y + 15, FONT_BOLD, '#ffb347'); put(g, f.name, cx, y + 40, BIG, '#ffffff'); put(g, f.technique, cx, y + 55, FONT_BOLD, '#ffe0b0');
  }
  g.globalAlpha = 1;
  if (t >= RESULT_MIN) put(g, 'Z / Enter', cx, 338, FONT, Math.floor(clock * 2) % 2 ? '#ffcf9a' : ORANGE);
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
