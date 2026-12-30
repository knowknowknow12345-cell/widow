import type { GameWorld } from '../core/GameWorld';
import { ATTR_CHANGE, type AttrObject } from '../gimmicks/AttrObjects';
import { drawFlame } from './TechniqueRenderer';

/** Things that answer to an absorbed AT: whole, on the way, changed for good. World space, whole pixels, read only. */
type G = CanvasRenderingContext2D;
const F = (g: G, c: string, x: number, y: number, w = 1, h = w): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const rnd = (n: number): number => { const v = Math.sin(n * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); };
const line = (g: G, c: string, x0: number, y0: number, x1: number, y1: number, w = 1): void => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) F(g, c, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w, w); };
const floors = new WeakMap<AttrObject, number>();

export function drawAttrObjects(g: G, w: GameWorld, clock: number): void {
  const cam = w.camera;
  for (const o of w.gimmicks.attr.list) {
    const r = o.spec.rect;
    if (r.x > cam.x + cam.viewW + 60 || r.x + r.w < cam.x - 60 || r.y > cam.y + cam.viewH + 60 || r.y + Math.max(r.h, o.spec.to ? o.spec.to.y + o.spec.to.h - r.y : 0) + 300 < cam.y) continue;
    const k = o.phase === 'whole' ? 0 : o.phase === 'done' ? 1 : Math.min(1, o.t / ATTR_CHANGE[o.spec.look].open);
    switch (o.spec.look) {
      case 'weakCeiling': weakCeiling(g, w, o, clock); break;
      case 'ladder': ladder(g, o, k); break;
      case 'ice': case 'compound': case 'atMatter': melts(g, o, k, clock); break;
      case 'waste': waste(g, o, k, clock); break;
      case 'rope': rope(g, o, k, clock); break;
      case 'heatDevice': device(g, o, k, clock); break;
    }
  }
}

// ---------------------------------------------------------------- the weak ceiling
const PIECES = 7;
/** Lower edge of the plates: they hang through in the middle, each a little differently. */
const sag = (u: number): number => Math.round(Math.sin(u * Math.PI) * 6 + Math.sin(u * 17) * 1.4);

function plates(g: G, x: number, y: number, W: number, H: number, u0: number, u1: number): void {
  for (let i = Math.round(u0 * W); i < u1 * W; i++) {
    const u = i / W, d = sag(u), n = rnd(i * 3 + 1), h = H + d;
    F(g, '#6a4330', x + i, y, 1, h);
    F(g, '#8c5a3c', x + i, y + 1, 1, 2);
    F(g, n > 0.55 ? '#a5603a' : '#55351f', x + i, y + 4 + Math.round(n * (H - 9)), 1, 3 + Math.round(n * 5)); // rust
    if (n > 0.8) F(g, '#c27a45', x + i, y + 6 + Math.round(rnd(i) * (H - 10)), 1, 2);
    F(g, '#38231a', x + i, y + h - 3, 1, 2); F(g, '#1c120e', x + i, y + h - 1, 1, 1);
    if (n > 0.86) F(g, '#7a4a2e', x + i, y + h, 1, 1 + Math.round(n * 3)); // flakes
  }
}

function cracks(g: G, x: number, y: number, W: number, H: number, wide: number): void {
  const at: [number, number][][] = [
    [[0.5, 0.1], [0.44, 0.35], [0.52, 0.6], [0.46, 1.2]], [[0.44, 0.35], [0.26, 0.5], [0.18, 0.95]], [[0.52, 0.6], [0.7, 0.45], [0.84, 0.75], [0.9, 1.05]], [[0.26, 0.5], [0.1, 0.25]], [[0.7, 0.45], [0.78, 0.08]],
  ];
  for (const c of at) for (let i = 1; i < c.length; i++) {
    const [a, b] = [c[i - 1], c[i]];
    line(g, '#120a08', x + a[0] * W, y + a[1] * H, x + b[0] * W, y + b[1] * H, wide);
    line(g, '#9a6a4a', x + a[0] * W + wide, y + a[1] * H + 1, x + b[0] * W + wide, y + b[1] * H + 1);
  }
}

function weakCeiling(g: G, w: GameWorld, o: AttrObject, clock: number): void {
  const r = o.spec.rect, c = ATTR_CHANGE.weakCeiling, going = o.phase === 'going', t = o.phase === 'done' ? 99 : o.t;
  const joint = (x: number, s: 1 | -1): void => { // the torn frame it hung in: stays for good
    F(g, '#3d4450', x - (s > 0 ? 0 : 5), r.y - 2, 5, r.h + 6); F(g, '#5c6573', x - (s > 0 ? 0 : 5), r.y - 2, 5, 2); F(g, '#20252d', x + (s > 0 ? 4 : -5), r.y, 1, r.h + 4);
    for (let i = 0; i < 2; i++) F(g, '#8a94a3', x + (s > 0 ? 1 : -4), r.y + 4 + i * (r.h - 8), 2, 2);
  };
  if (o.phase === 'whole' || (going && t < c.open)) {
    const jolt = going ? Math.round(Math.sin(clock * 90) * (0.6 + t)) : 0, drop = going && t > c.crack ? ((t - c.crack) / (c.open - c.crack)) ** 2 * 6 : 0;
    plates(g, r.x + jolt, r.y + drop, r.w, r.h, 0, 1);
    cracks(g, r.x + jolt, r.y + drop, r.w, r.h, going && t > c.crack ? 2 : 1);
    [0.12, 0.34, 0.62, 0.88].forEach((u, i) => { // bolts, two of them half out
      const loose = i % 2 === 1, x = r.x + u * r.w + jolt, y = r.y + r.h + sag(u) - 5 + drop + (loose ? 3 : 0), a = going ? Math.min(1, Math.max(0, t - 0.15 - i * 0.1) * 3) : 0;
      if (a >= 1) return;
      if (loose) F(g, '#2a2f38', x + 1, y - 3, 1, 4);
      F(g, '#aab2bf', x, y + a * a * 40, 3, 3); F(g, '#5b636f', x, y + 2 + a * a * 40, 3, 1);
    });
    const u = (clock * 0.5) % 1; if (u < 0.5) F(g, '#8f7a66', r.x + r.w * 0.46, r.y + r.h + 6 + u * u * 120, 1, 1); // dust that never quite stops
    joint(r.x - 1, 1); joint(r.x + r.w + 1, -1);
    return;
  }
  joint(r.x - 1, 1); joint(r.x + r.w + 1, -1);
  for (const [u, s] of [[0, 1], [1, -1]] as const) for (let i = 0; i < 9; i++) { const h = Math.max(2, r.h - 4 - i * 2 - Math.round(rnd(i + u * 40) * 7)); F(g, i % 3 ? '#6a4330' : '#8c5a3c', r.x + u * r.w + s * (4 + i) - (s < 0 ? 1 : 0), r.y, 1, h); F(g, '#1c120e', r.x + u * r.w + s * (4 + i) - (s < 0 ? 1 : 0), r.y + h, 1, 1); }
  let floor = floors.get(o); if (floor === undefined) floors.set(o, (floor = w.gimmicks.attr.floorUnder(r)));
  const fall = Math.max(0, t - c.open);
  for (let i = 0; i < PIECES; i++) {
    const pw = r.w / PIECES, x = r.x + (i + 0.5) * pw, late = Math.abs(i - 3) * 0.05, q = Math.max(0, fall - late), end = floor - 3 - (i % 3) * 3, y = Math.min(end, r.y + r.h * 0.6 + 780 * q * q * 0.5 + 60 * q), down = y >= end;
    const a = (down ? (i % 2 ? 0.28 : -0.2) + (i - 3) * 0.05 : q * (i % 2 ? 3 : -2.4)), spread = down ? (i - 3) * 4 : (i - 3) * 6 * q;
    g.save(); g.translate(Math.round(x + spread), Math.round(y)); g.rotate(a);
    F(g, '#1c120e', -pw / 2 - 1, -4, pw + 2, 9); F(g, '#6a4330', -pw / 2, -3, pw, 7); F(g, '#a5603a', -pw / 2 + 2, -2, pw * 0.4, 2); F(g, '#8c5a3c', -pw / 2, -3, pw, 1); F(g, '#38231a', -pw / 2, 3, pw, 1);
    g.restore();
  }
  if (o.phase === 'done' || fall > 0.7) for (let i = 0; i < 14; i++) F(g, i % 3 ? '#55351f' : '#8f7a66', r.x - 8 + rnd(i * 9) * (r.w + 16), floor - 1 - (i % 2), 2, 1 + (i % 2));
}

// ---------------------------------------------------------------- the rolled ladder
function ladder(g: G, o: AttrObject, k: number): void {
  const r = o.spec.rect, to = o.spec.to!, x = to.x + to.w / 2, y0 = r.y + r.h - 4, len = Math.max(0, (to.y + to.h - y0) * k), roll = Math.round(11 * (1 - k));
  F(g, '#3d4450', r.x, r.y, r.w, 4); F(g, '#6b7584', r.x, r.y, r.w, 1); for (const s of [2, r.w - 5]) F(g, '#a0aab8', r.x + s, r.y + 1, 3, 3); // bracket under the ceiling
  F(g, '#4a5260', x - 8, r.y + 4, 2, y0 - r.y); F(g, '#4a5260', x + 6, r.y + 4, 2, y0 - r.y);
  for (let y = 0; y < len; y++) { F(g, '#1d222a', x - 8, y0 + y, 3, 1); F(g, '#8a95a5', x - 7, y0 + y, 1, 1); F(g, '#1d222a', x + 6, y0 + y, 3, 1); F(g, '#8a95a5', x + 7, y0 + y, 1, 1); }
  for (let y = 5; y < len - 2; y += 10) { F(g, '#aab4c2', x - 6, y0 + y, 12, 2); F(g, '#4a5260', x - 6, y0 + y + 2, 12, 1); }
  if (roll > 1) { // what is still rolled up
    const cy = y0 + len + roll * 0.6;
    g.fillStyle = '#1d222a'; g.beginPath(); g.arc(Math.round(x), Math.round(cy), roll + 1, 0, 7); g.fill();
    for (let i = 0; i < 12; i++) { const a = i * 0.52 + k * 14, q = roll - (i % 3) * 3; if (q > 1) F(g, i % 2 ? '#8a95a5' : '#5b6675', x + Math.cos(a) * q - 1, cy + Math.sin(a) * q - 1, 3, 2); }
    F(g, '#c58a3a', x - 1, cy - roll - 3, 3, 5); // the catch that rust holds
  }
}

// ---------------------------------------------------------------- melts
const MATTER: Record<string, readonly [string, string, string, string]> = { ice: ['#2f6d95', '#6fb8dc', '#b9e8fa', '#ffffff'], compound: ['#4c4a2c', '#8f8a48', '#c9c26a', '#f4f0b4'], atMatter: ['#33206a', '#6d48c8', '#a98cf4', '#eee4ff'] };
function melts(g: G, o: AttrObject, k: number, clock: number): void {
  if (k >= 1) { const r = o.spec.rect; F(g, 'rgba(150,200,220,0.35)', r.x - 6, r.y + r.h - 1, r.w + 12, 1); return; }
  const r = o.spec.rect, c = MATTER[o.spec.look], hot = k > 0;
  for (let i = 0; i < r.w; i++) {
    const n = rnd(i * 7 + 2), cut = Math.max(0, (k * 1.25 - n * 0.25)) * r.h, side = Math.min(i, r.w - 1 - i), y = r.y + Math.min(r.h, cut) + (side < 3 ? 3 - side : 0), h = r.y + r.h - y;
    if (h <= 0 || (k > 0.35 && side < (k - 0.35) * r.w * 0.5)) continue;
    F(g, c[1], r.x + i, y, 1, h); F(g, c[2], r.x + i, y, 1, 2);
    if (n > 0.72) F(g, c[2], r.x + i, y + n * h * 0.8, 1, 3 + n * 9); if (n < 0.22) F(g, c[0], r.x + i, y + n * 3 * h, 1, 5 + n * 30);
    if (side === 0) F(g, c[0], r.x + i, y, 1, h);
    if (hot) { F(g, '#ffb03a', r.x + i, y, 1, 1); F(g, c[3], r.x + i, y + 1, 1, 1); }
  }
  if (k < 0.5) for (let i = 0; i < 4; i++) line(g, c[3], r.x + 3 + i * r.w * 0.22, r.y + r.h * (0.15 + i * 0.2), r.x + 7 + i * r.w * 0.22, r.y + r.h * (0.24 + i * 0.2));
  if (o.spec.look === 'atMatter' && !hot) for (let i = 0; i < 4; i++) { const u = (clock * 0.4 + i * 0.25) % 1; F(g, c[3], r.x + rnd(i) * r.w, r.y + r.h * (1 - u), 1, 2); }
}

// ---------------------------------------------------------------- burns
function waste(g: G, o: AttrObject, k: number, clock: number): void {
  const r = o.spec.rect;
  if (o.phase === 'done') { for (let i = 0; i < 16; i++) F(g, i % 3 ? '#1b1716' : '#3a322e', r.x + rnd(i * 5) * r.w, r.y + r.h - 1 - (i % 2), 3, 1 + (i % 2)); return; }
  const rows = Math.max(1, Math.round(r.h / 14)), cols = Math.max(1, Math.round(r.w / 14)), h = r.h * (1 - k * 0.55);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const n = rnd(i * 13 + j * 31), x = r.x + (i / cols) * r.w, y = r.y + r.h - ((j + 1) / rows) * h, bw = r.w / cols, bh = h / rows, black = k > n * 0.8;
    const base = black ? '#241c19' : n > 0.6 ? '#7a5a38' : n > 0.3 ? '#8a7a5c' : '#5e5a4c';
    F(g, '#17110e', x, y, bw, bh); F(g, base, x + 1, y + 1, bw - 1, bh - 1); F(g, black ? '#4a2a1c' : '#b09468', x + 1, y + 1, bw - 1, 1);
    F(g, black ? '#120d0c' : '#443422', x + bw * (0.3 + n * 0.3), y + 2, 1, bh - 3);
    if (n > 0.7 && !black) { F(g, '#c23a2a', x + 3, y + bh * 0.4, 5, 4); F(g, '#f0e0c0', x + 5, y + bh * 0.4 + 1, 1, 2); } // flammable
  }
  if (k > 0) for (let i = 0; i < cols * 2; i++) drawFlame(g, r.x + ((i + 0.5) / (cols * 2)) * r.w, r.y + r.h - h * (0.2 + rnd(i) * 0.8), 12 + rnd(i * 3) * 14, clock, i);
}

function rope(g: G, o: AttrObject, k: number, clock: number): void {
  const r = o.spec.rect, x = r.x + r.w / 2, s = o.held!;
  F(g, '#4a5260', x - 6, r.y - 4, 13, 4); F(g, '#8a95a5', x - 6, r.y - 4, 13, 1);
  const end = o.phase === 'whole' ? s.y : r.y + r.h * 0.4 * (1 - k * 0.6);
  if (o.phase !== 'done') for (let y = r.y; y < end; y++) { F(g, k > 0.2 ? '#2a1c14' : y % 4 < 2 ? '#b08a54' : '#7d5e36', x - 1 + (y % 4 < 2 ? 0 : 1), y, 2, 1); }
  if (o.phase === 'going') { drawFlame(g, x, end, 14, clock, 1); drawFlame(g, x + 2, end - 12, 10, clock, 2); }
  F(g, '#14181e', s.x, s.y, s.w, s.h); F(g, '#5a4a36', s.x + 1, s.y + 1, s.w - 2, s.h - 2); F(g, '#8a7350', s.x + 1, s.y + 1, s.w - 2, 2);
  for (let i = 6; i < s.w - 4; i += 12) F(g, '#33291d', s.x + i, s.y + 3, 1, s.h - 4);
  F(g, '#8a95a5', s.x + 2, s.y + s.h / 2, s.w - 4, 2);
}

function device(g: G, o: AttrObject, k: number, clock: number): void {
  const r = o.spec.rect, on = o.phase !== 'whole', cx = r.x + r.w / 2, cy = r.y + r.h / 2;
  F(g, '#14181e', r.x, r.y, r.w, r.h); F(g, '#3f4754', r.x + 1, r.y + 1, r.w - 2, r.h - 2); F(g, '#6b7584', r.x + 1, r.y + 1, r.w - 2, 1);
  for (let i = 0; i < 4; i++) F(g, on ? ['#ffb03a', '#ff6a2a'][i % 2] : '#7a3a28', r.x + 4, cy - 9 + i * 5, r.w - 8, 2); // the coil that has to get hot
  F(g, on ? '#7dff9a' : '#c23a2a', cx - 1, r.y + 3, 3, 2);
  if (o.phase === 'going') for (let i = 0; i < 3; i++) drawFlame(g, r.x + 5 + i * (r.w - 10) / 2, cy + 8, 10 + 6 * (1 - k), clock, i);
}
