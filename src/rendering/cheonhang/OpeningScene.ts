import clerkArt from '../../../assets/characters/stage02/clerk.json';
import { ALARM_SECONDS, OPENING, type Clerk } from '../../story/Stage02Opening';
import type { Stage02Director } from '../../story/Stage02Director';
import { celAt } from '../FacilityPeople';
import { sheet } from '../StageArt';
import { F, blit, glow, hash, line, type G } from './HarborDraw';

const T = (t: number): number => t * 16;
const X = T(OPENING.box.x), Y = T(OPENING.floor - OPENING.box.h), W = T(OPENING.box.w), H = T(OPENING.box.h), FLOOR = T(OPENING.floor);
const ART = `box_${W}x${H}_teal`;
type Pt = readonly [number, number];
/** The two cuts, corner to corner (px in the container), and the sheet metal between them. */
const CUTS: readonly (readonly [Pt, Pt, Pt])[] = [[[104, 0], [138, 74], [118, 128]], [[256, 34], [186, 54], [128, 108]], [[208, 0], [186, 54], [256, 98]]];
/** What stays standing. */
const STAY: readonly (readonly Pt[])[] = [[[0, 0], [104, 0], [111, 18], [106, 24], [126, 50], [138, 74], [126, 98], [128, 112], [118, 128], [0, 128]], [[118, 128], [128, 108], [160, 112], [186, 104], [220, 108], [256, 98], [256, 128]]];
/** Pieces that come off: speed (px/s), where each one comes to lie (centre, px in the container) and how far it has turned by then: always flat on one edge. */
const LOOSE: readonly { p: readonly Pt[]; vy: number; to: number; turn: number }[] = [
  { p: [[104, 0], [208, 0], [186, 54], [138, 74]], vy: -120, to: 104, turn: 0.395 },
  { p: [[208, 0], [256, 0], [256, 34], [186, 54]], vy: -210, to: 330, turn: Math.PI },
  { p: [[186, 54], [256, 34], [256, 98], [220, 108]], vy: -150, to: 268, turn: Math.PI / 2 },
  { p: [[138, 74], [186, 54], [220, 108], [186, 104], [160, 112], [128, 108]], vy: -60, to: 196, turn: 0 },
];
/** Height of the centre when it lies on the ground. */
const rest = (p: readonly Pt[], turn: number, m: Pt): number => H - Math.max(...p.map(([x, y]) => (x - m[0]) * Math.sin(turn) + (y - m[1]) * Math.cos(turn)));
const middle = (p: readonly Pt[]): Pt => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
const path = (g: G, p: readonly Pt[], x: number, y: number): void => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a, y + b) : g.moveTo(x + a, y + b))); g.closePath(); };

/** The container of the opening, in front of the gate: whole, cut, broken; and broken on every later visit. No collision: a picture. */
export function drawOpeningBox(g: G, d: Stage02Director): void {
  const o = d.opening, state = o?.box ?? (d.gateBroken ? 'broken' : 'whole'), t = o ? o.boxT : 99;
  F(g, '#05070f90', X - 3, FLOOR - 2, W + 6, 3);
  if (state !== 'broken') {
    const k = o?.thud ?? null, jump = k !== null && k < 0.5 ? Math.round(Math.sin(k * 44) * 3 * (1 - k * 2)) : 0;
    blit(g, ART, X + jump, Y - Math.abs(jump));
    if (k !== null) { // it was hit from inside: the sheet bulges outwards
      for (let i = 0; i < 5; i++) { F(g, '#0b1c22', X + 160 + i * 8, Y + 46 + Math.abs(i - 2) * 7, 5, 40 - Math.abs(i - 2) * 14); F(g, '#8fd0cc', X + 160 + i * 8, Y + 46 + Math.abs(i - 2) * 7, 2, 40 - Math.abs(i - 2) * 14); }
    }
    if (state === 'cut') cuts(g, Math.min(1, t / 0.16), 1);
    return;
  }
  inside(g);
  for (const p of STAY) piece(g, p, X, Y, 0, 0, 0);
  for (let i = 0; i < LOOSE.length; i++) loose(g, i, t);
  if (t < 0.4) cuts(g, 1, 1 - t / 0.4);
}

function cuts(g: G, k: number, alpha: number): void {
  g.save();
  g.globalAlpha = alpha;
  for (const [a, b, c] of CUTS) {
    const u = Math.min(1, k * 2), v = Math.max(0, k * 2 - 1);
    const at = (p: Pt, q: Pt, f: number): Pt => [X + p[0] + (q[0] - p[0]) * f, Y + p[1] + (q[1] - p[1]) * f];
    const m = at(a, b, u), e = at(b, c, v);
    for (const [w, col] of [[9, 'rgba(255,79,168,0.35)'], [4, '#ff4fa8'], [2, '#fff0f8']] as const) {
      line(g, col, X + a[0], Y + a[1], m[0], m[1], w);
      if (v) line(g, col, X + b[0], Y + b[1], e[0], e[1], w);
    }
  }
  g.restore();
}

/** Through the hole: the dark inside with its ribs, open to the sky where the roof is gone. */
function inside(g: G): void {
  g.save();
  path(g, [[60, 0], [150, 0], [168, 22], [200, 30], [214, 52], [256, 60], [256, 128], [60, 128]], X, Y); g.clip();
  F(g, '#070c14', X, Y, W, H);
  for (let x = X + 66; x < X + W; x += 14) { F(g, '#0e1b24', x, Y, 6, H - 10); F(g, '#17303a', x, Y, 1, H - 10); }
  F(g, '#1c2a33', X, Y + H - 9, W, 9); F(g, '#33505c', X, Y + H - 9, W, 1);
  g.restore();
}

/** Sheet metal: the picture of the container inside this outline, bright torn edges. */
function piece(g: G, p: readonly Pt[], x: number, y: number, cx: number, cy: number, shade: number): void {
  g.save();
  path(g, p, x - cx, y - cy); g.clip();
  blit(g, ART, x - cx, y - cy);
  if (shade) { g.fillStyle = `rgba(4,8,16,${shade})`; g.fillRect(x - cx, y - cy, W, H); }
  g.restore();
  g.save();
  path(g, p, x - cx, y - cy);
  g.lineWidth = 3; g.strokeStyle = '#0a0f18'; g.stroke();
  g.lineWidth = 1; g.strokeStyle = '#b9d2d8'; g.stroke();
  g.restore();
}

function loose(g: G, i: number, t: number): void {
  const q = LOOSE[i], m = middle(q.p), G0 = 760;
  // flies, then lies: the time it needs to come down to its resting height
  const low = rest(q.p, q.turn, m), drop = low - m[1], land = (-q.vy + Math.sqrt(q.vy * q.vy + 2 * G0 * drop)) / G0, k = Math.min(1, t / land);
  const x = m[0] + (q.to - m[0]) * k, y = k < 1 ? m[1] + q.vy * t + (G0 * t * t) / 2 : low - Math.max(0, Math.sin(Math.min(1, (t - land) / 0.16) * Math.PI)) * 4;
  g.save();
  g.translate(Math.round(X + x), Math.round(Y + y));
  g.rotate(q.turn * k);
  piece(g, q.p, 0, 0, m[0], m[1], 0.12 + 0.3 * k);
  g.restore();
}

/** The clerk, the telephone he dropped. */
export function drawOpeningActors(g: G, d: Stage02Director, alpha: number): void {
  const o = d.opening;
  if (!o) return;
  if (o.phone) {
    const t = o.phone.t, land = 0.42, k = Math.min(1, t / land), x = Math.round(o.phone.x + 14 * k), y = Math.round(FLOOR - 4 - (1 - k) * 60 + (k < 1 ? -Math.sin(k * Math.PI) * 10 : 0));
    F(g, '#0a0f18', x - 1, y - 1, k < 1 ? 7 : 12, k < 1 ? 11 : 5); F(g, '#2c394b', x, y, k < 1 ? 5 : 10, k < 1 ? 9 : 3);
    if (Math.floor(t * 3) % 2 === 0) { F(g, '#8ff0e6', x + 1, y + 1, 3, 1); glow(g, x + 4, y, 8, '120,240,228', 0.16, 3); }
  }
  if (o.clerk) drawClerk(g, o.clerk, FLOOR, alpha);
}

export function drawClerk(g: G, c: Clerk, floor: number, alpha: number): void {
  const clip = (clerkArt.clips as Record<string, { frames: number[]; ticks: number[]; loop: boolean }>)[c.pose], cel = celAt(clip, c.t), a = clerkArt;
  g.save();
  g.translate(Math.round(c.prevX + (c.x - c.prevX) * alpha), floor);
  F(g, '#05070f80', -15, -2, 30, 2);
  g.scale(c.facing, 1);
  g.drawImage(sheet(a.src), (cel % a.cols) * a.w, Math.floor(cel / a.cols) * a.h, a.w, a.h, -a.anchor[0], -a.anchor[1], a.w, a.h);
  g.restore();
}

/** Warning lamps of the gate. Dark until the alarm; then two red beams turn slowly, no flashing. */
const LAMPS: readonly [number, number][] = [[OPENING.box.x + 1.5, OPENING.floor - OPENING.box.h], [36, 87.2], [51, 92], [62, 92]];
const strength = (d: Stage02Director): number => { const t = d.opening?.alarmT ?? null; return t === null ? 0 : Math.min(1, t / 0.5, (ALARM_SECONDS - t) / 2); };

export function drawAlarmLamps(g: G, d: Stage02Director): void {
  const k = strength(d), t = d.opening?.alarmT ?? 0;
  for (const [tx, row] of LAMPS) {
    const x = T(tx), y = T(row);
    if (tx === 36) { F(g, '#0a0f18', x - 2, y, 4, FLOOR - y); F(g, '#33475b', x - 1, y, 2, FLOOR - y); }
    F(g, '#0a0f18', x - 5, y - 9, 10, 10); F(g, k ? '#ff4a3c' : '#5a1a1c', x - 4, y - 8, 8, 6); F(g, k ? '#ffd9c0' : '#8c3030', x - 3, y - 8, 3, 2); F(g, '#33475b', x - 5, y - 2, 10, 3);
    if (!k) continue;
    glow(g, x, y - 5, 46, '255,64,48', 0.2 * k, 5);
    const a = t * 2.4 + hash(tx, 1) * 6, w = Math.cos(a); // seen from the side the beam grows and shrinks
    g.fillStyle = `rgba(255,70,52,${(0.13 * k * (0.35 + Math.abs(w))).toFixed(3)})`;
    g.beginPath(); g.moveTo(x, y - 5); g.lineTo(x + w * 190, y - 34); g.lineTo(x + w * 190, y + 26); g.closePath(); g.fill();
  }
}

/** Red light on everything at the edges of the picture, swelling slowly. */
export function drawAlarmLight(g: G, d: Stage02Director, w: number, h: number): void {
  const k = strength(d);
  if (!k) return;
  const a = k * (0.07 + 0.045 * Math.sin((d.opening!.alarmT ?? 0) * 2.4));
  for (let i = 0; i < 24; i++) { // fades out towards the middle
    g.fillStyle = `rgba(255,46,40,${(a * 1.5 * (1 - i / 24) ** 2).toFixed(3)})`;
    g.fillRect(i * 4, 0, 4, h); g.fillRect(w - i * 4 - 4, 0, 4, h);
  }
  g.fillStyle = `rgba(255,46,40,${(a * 0.45).toFixed(3)})`; g.fillRect(0, 0, w, h);
}
