import { AT_ABILITIES, GRAVITY_FIELD, type AttrId } from '../config/AtAbilities';
import type { GameWorld } from '../core/GameWorld';
import { ABSORB, type AbsorbScene } from '../story/AbsorbScene';

/** Pictures of the absorbed abilities: what is left of a dead user, the techniques, the gravity field. Read only. */
type G = CanvasRenderingContext2D;
type P = { x: number; y: number };
export interface Blade { x: number; y: number; ang: number; length: number; grip: number; scale: number }

const noise = (a: number, t: number): number => Math.sin(a * 3 + t * 2.1) * 0.5 + Math.sin(a * 5 - t * 3.3 + 1.7) * 0.3 + Math.sin(a * 9 + t * 5.1) * 0.2;
const px = (g: G, x: number, y: number, w = 1, h = w): void => g.fillRect(Math.round(x), Math.round(y), w, h);

/** A lump of energy that is no ball and no capsule: its edge crawls, bits circle it, the space round it swims. */
export function drawResidue(g: G, id: AttrId, x: number, y: number, up: number, left: number, t: number): void {
  if (up <= 0 || left <= 0.02) return;
  const c = AT_ABILITIES[id].colors, R = 25 * up * (0.35 + 0.65 * left), flame = id === 'flame';
  const at = { x, y: y + (1 - up) * ABSORB.hover * 0.8 + Math.sin(t * 1.7) * 3 };
  g.save();
  for (const [k, a] of [[2.6, 0.07], [1.9, 0.1], [1.45, 0.16]] as const) { g.globalAlpha = a; g.fillStyle = c[1]; g.beginPath(); g.arc(at.x, at.y, R * k, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
  const N = Math.ceil(R * 1.75);
  for (let j = -N; j <= N; j++) for (let i = -N; i <= N; i++) {
    const a = Math.atan2(j, i), d = Math.hypot(i, j), up2 = flame && j < 0 ? 1 + Math.abs(Math.cos(a * 1 + Math.PI / 2)) * 0.42 * (0.75 + 0.25 * Math.sin(t * 9 + i)) : 1;
    const r = R * (0.8 + noise(a, t) * 0.26) * up2, k = d / r;
    if (k > 1) continue;
    const swirl = Math.sin(a * 3 + d * 0.42 - t * (flame ? 9 : 5));
    g.fillStyle = k < 0.3 + swirl * 0.05 ? '#ffffff' : k < 0.46 + swirl * 0.09 ? c[3] : k < 0.72 + swirl * 0.14 ? c[2] : k < 0.93 ? c[1] : c[0];
    px(g, at.x + i, at.y + j);
  }
  for (let i = 0; i < 18; i++) { // what circles it
    const a = t * (1.1 + (i % 4) * 0.35) * (i % 2 ? 1 : -1) + i * 1.93, r = R * (1.35 + (i % 5) * 0.22), q = Math.sin(a + i);
    g.globalAlpha = 0.45 + 0.5 * Math.abs(q); g.fillStyle = i % 3 ? c[2] : c[3];
    px(g, at.x + Math.cos(a) * r, at.y + Math.sin(a) * r * 0.55 - (flame ? ((t * 22 + i * 9) % 26) * 0.6 : 0), i % 4 ? 1 : 2);
  }
  if (!flame) for (let i = 0; i < 9; i++) { const u = (t * 0.8 + i * 0.137) % 1; g.globalAlpha = (1 - u) * 0.7; g.fillStyle = i % 2 ? '#8a8598' : c[1]; px(g, at.x - 46 + ((i * 41) % 92), at.y - 20 + u * u * 84, 1, 4); } // dust goes down
  g.restore();
}

/** Rows of the picture round it slip sideways (screen space, a whole canvas under it). */
export function warpAround(g: G, x: number, y: number, r: number, amp: number, t: number): void {
  const x0 = Math.max(0, Math.round(x - r)), w = Math.min(g.canvas.width, Math.round(x + r)) - x0;
  if (w <= 4) return;
  for (let j = -r; j < r; j += 2) {
    const yy = Math.round(y + j), k = 1 - Math.abs(j) / r, dx = Math.round(Math.sin(j * 0.22 + t * 6) * amp * k);
    if (dx && yy >= 0 && yy + 2 <= g.canvas.height) g.drawImage(g.canvas, x0, yy, w, 2, x0 + dx, yy, w, 2);
  }
}

/** Her thread on its way to it, what runs back along it, and the short end she holds afterwards. */
export function drawAbsorbThread(g: G, s: AbsorbScene, hand: P, t: number, facing: number): void {
  const c = AT_ABILITIES[s.id].colors;
  g.save();
  if (s.thread > 0) {
    const n = 60, to = { x: s.x, y: s.y }, at = (u: number, k: number): P => ({ x: hand.x + (to.x - hand.x) * u, y: hand.y + (to.y - hand.y) * u + Math.sin(u * Math.PI) * (12 - k * 7) + Math.sin(u * 9 - t * 6 + k * 2) * 2.4 * Math.sin(u * Math.PI) });
    for (let k = 0; k < 3; k++) for (let i = 0; i <= n * s.thread; i++) {
      const p = at(i / n, k); g.globalAlpha = k ? 0.6 : 1; g.fillStyle = k === 0 ? '#ffe3f1' : k === 1 ? '#ff4fa8' : '#ff8cc6'; px(g, p.x, p.y, 1, k ? 1 : 2);
    }
    if (s.drain > 0 && s.drain < 1) for (let i = 0; i < 26; i++) { const u = 1 - ((t * 1.5 + i / 26) % 1), p = at(u, i % 3); g.globalAlpha = 0.95; g.fillStyle = i % 3 ? c[2] : c[3]; px(g, p.x - 1, p.y - 1, i % 4 ? 2 : 3); }
  }
  if (s.tip > 0 || s.swing !== null) {
    const sw = s.swing, a0 = sw === null ? 0.35 : 1.1 - Math.min(1, sw / 0.42) * 2.3, L = s.tip || 24;
    if (sw !== null && sw < 0.62) for (let i = 0; i < 22; i++) { // the short trail of fire behind the swing
      const q = 1.1 - Math.min(1, sw / 0.42) * 2.3 + (i / 22) * 1.7; if (q > 1.1) continue;
      g.globalAlpha = (1 - i / 22) * Math.min(1, (0.62 - sw) / 0.2); g.fillStyle = i < 6 ? c[3] : i < 13 ? c[2] : c[1];
      px(g, hand.x + facing * Math.cos(q) * (L + 3), hand.y + Math.sin(q) * (L + 3) - (i % 3), 3);
    }
    let e: P = hand;
    for (let i = 0; i <= L; i++) { const u = i / L; e = { x: hand.x + facing * Math.cos(a0) * i, y: hand.y + Math.sin(a0) * i + Math.sin(u * 5 - t * 7) * 2 * u }; g.globalAlpha = 1; g.fillStyle = i % 5 === Math.floor(t * 12) % 5 ? c[2] : '#ff8cc6'; px(g, e.x, e.y, 1, 2); }
    if (s.id === 'flame') drawFlame(g, e.x, e.y, 9, t, 1);
    else for (let i = 0; i < 4; i++) { const u = (t * 1.6 + i / 4) % 1; g.globalAlpha = 1 - u; g.fillStyle = c[1]; px(g, hand.x + facing * (6 + i * 7), hand.y + 6 + u * 26, 1, 5); }
  }
  if (s.glow > 0) { const q = 0.6 + 0.4 * Math.sin(t * 7); g.globalAlpha = 0.24 * s.glow * q; g.fillStyle = c[1]; g.beginPath(); g.arc(hand.x, hand.y, 9, 0, 7); g.fill(); g.globalAlpha = 0.9 * s.glow * q; for (let i = 0; i < 5; i++) { const a = t * 4 + i * 1.26; g.fillStyle = i % 2 ? '#ff8cc6' : c[2]; px(g, hand.x + Math.cos(a) * 5, hand.y + Math.sin(a) * 4); } }
  g.restore();
}

/** One tongue of fire standing on (x, y). */
export function drawFlame(g: G, x: number, y: number, h: number, t: number, seed: number): void {
  const c = AT_ABILITIES.flame.colors;
  for (let j = 0; j < h; j++) {
    const u = j / h, w = Math.max(0, (1 - u) * h * 0.36 * (0.8 + 0.2 * Math.sin(t * 17 + seed * 5 + j))), s = Math.sin(t * 11 + seed * 3 + u * 4) * u * h * 0.16;
    if (w < 0.4) continue;
    g.fillStyle = c[1]; px(g, x - w + s, y - j, Math.max(1, Math.round(w * 2)), 1);
    if (u < 0.7) { g.fillStyle = c[2]; px(g, x - w * 0.6 + s, y - j, Math.max(1, Math.round(w * 1.2)), 1); }
    if (u < 0.36) { g.fillStyle = c[3]; px(g, x - w * 0.25 + s, y - j, Math.max(1, Math.round(w * 0.5)), 1); }
  }
}

/** A band of cut air along an ellipse: thin at both ends, its outer edge in tongues when `lick` > 0. */
function crescent(g: G, x: number, y: number, rx: number, ry: number, a0: number, a1: number, thick: number, f: number, col: readonly string[], t: number, lick: number): void {
  const n = Math.ceil(Math.abs(a1 - a0) * Math.max(rx, ry) / 1.4);
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + (a1 - a0) * u, w = Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.94) ** 0.8 * thick, ca = Math.cos(a) * f, sa = Math.sin(a);
    const out = lick * Math.max(0, Math.sin(i * 0.9 + t * 21) * 0.6 + Math.sin(i * 0.37 - t * 13) * 0.6) * Math.sin(u * Math.PI);
    for (let d = -w; d <= w * 0.35 + out; d += 1) {
      const k = (d + w) / (w * 1.35), rr = 1 + d / Math.max(rx, ry);
      g.fillStyle = d > w * 0.35 ? col[1] : k > 0.78 ? col[2] : k > 0.45 ? col[3] : k > 0.2 ? col[2] : col[1];
      px(g, x + ca * rx * rr, y + sa * ry * rr, 2);
    }
  }
}

const BARE = ['#3a1030', '#c23a80', '#ff8cc6', '#ffe3f1'] as const;

/** World pass, over her: the techniques while they run. `blade`: where the weapon is drawn. */
export function drawTechnique(g: G, w: GameWorld, x: number, feetY: number, blade: Blade | null, t: number): void {
  const c = w.combat, a = c.attack, p = w.player;
  if (c.state !== 'attack' || !a?.tech) return;
  const paid = !!a.attr, col = paid ? AT_ABILITIES[a.tech].colors : BARE, f = p.facing, cy = feetY - p.box.h / 2, spear = a.weapon === 'spear';
  g.save();
  if (a.tech === 'gravity') {
    if (blade && (p.plunge || c.frame < a.startup + a.active + 6)) { // energy wound round the weapon
      const L = (blade.length - blade.grip) * blade.scale;
      for (let i = 0; i < 26; i++) { const u = (i / 26 + t * 1.9) % 1, s = Math.sin(u * 13 + t * 9) * (spear ? 4 : 6) * (1 - u * 0.5); g.globalAlpha = paid ? 0.9 : 0.5; g.fillStyle = i % 3 ? col[1] : col[3]; px(g, blade.x + Math.cos(blade.ang) * L * u - Math.sin(blade.ang) * s, blade.y + Math.sin(blade.ang) * L * u + Math.cos(blade.ang) * s, i % 3 ? 1 : 2); }
    }
    if (p.plunge === 'drop') {
      const top = feetY - 150, tip = feetY + (spear ? 34 : 22);
      for (let i = 0; i < (paid ? 16 : 7); i++) { const q = ((i * 37) % 11) / 10 - 0.5, X = x + q * (spear ? 26 : 56), l = 40 + ((i * 53) % 70), y0 = tip - 30 - Math.abs(q) * 70 - l; g.globalAlpha = 0.2 + (i % 4) * 0.14; g.fillStyle = i % 3 ? col[1] : col[2]; px(g, X, Math.max(top, y0), i % 5 ? 1 : 2, l); }
      g.globalAlpha = 0.92;
      if (spear) for (let j = 0; j < 74; j++) { const u = j / 74, hw = Math.round(u * u * 11); g.fillStyle = col[1]; px(g, x + f * 12 - hw, tip - j, 2); px(g, x + f * 12 + hw, tip - j, 2); if (u < 0.45) { g.fillStyle = col[3]; px(g, x + f * 12 - hw * 0.4, tip - j, Math.max(1, Math.round(hw * 0.8)), 1); } }
      else crescent(g, x, cy + 4, 40, 44, -0.35, Math.PI + 0.35, 9, f, col, t, 0);
    } else if (!p.plunge && c.frame >= a.startup + a.active && c.frame < a.startup + a.active + 8) {
      const k = (c.frame - a.startup - a.active) / 8; g.globalAlpha = 1 - k; // the cut into the floor
      for (let i = 0; i < 22; i++) { const q = (i / 21 - 0.5) * 2, h = (1 - Math.abs(q)) ** 1.6 * (spear ? 92 : 60) * (1 - k * 0.5); g.fillStyle = i % 3 ? col[1] : col[3]; px(g, x + q * (spear ? 16 : 52) * (1 + k * 0.5), feetY - h, i % 3 ? 1 : 2, Math.max(1, Math.round(h))); }
    }
  } else {
    const from = a.startup - 2, k = (c.frame - from) / 15;
    if (blade && paid && c.frame < a.startup + 16) { // the weapon burns
      const L = (blade.length - blade.grip) * blade.scale, on = Math.min(1, c.frame / 4) * Math.min(1, (a.startup + 16 - c.frame) / 5);
      g.globalAlpha = 1;
      for (let i = 0; i < 9; i++) { const u = 0.12 + (i / 9) * 0.88; drawFlame(g, blade.x + Math.cos(blade.ang) * L * u, blade.y + Math.sin(blade.ang) * L * u + 2, (9 + (i % 3) * 3 + u * 5) * on, t, i); }
    }
    if (k >= 0 && k < 1) {
      const low = spear ? 0.5 : 0.95, head = low - (1 - (1 - Math.min(1, k * 1.7)) ** 2) * (spear ? 1.95 : 2.95), tail = Math.min(low, head + 1.9 * (1 - k * 0.55));
      g.globalAlpha = k < 0.55 ? 1 : (1 - k) / 0.45;
      crescent(g, x + f * (spear ? 6 : 2), cy - 2 - k * 6, spear ? 46 : 58, spear ? 88 : 66, tail, head, (spear ? 9 : 14) * (1 - k * 0.45), f, col, t, paid ? 12 : 0);
      if (paid) for (let i = 0; i < 14; i++) { const q = (i * 0.618) % 1, ang = head + q * (tail - head); g.fillStyle = i % 2 ? col[2] : col[1]; px(g, x + f * (Math.cos(ang) * 62 + Math.sin(i + t * 5) * 5), cy + Math.sin(ang) * 72 - k * 40 - (i % 5) * 4, i % 3 ? 1 : 2); }
    }
  }
  g.restore();
}

/** World pass: who the field holds down (falling marks on them), until it lets go. */
export function drawHeld(g: G, w: GameWorld, t: number): void {
  for (const e of w.enemies) {
    if (e.down || !(e.pull || e.heavy > 0 || e.slowed > 0)) continue;
    g.save(); g.fillStyle = '#c9a4ff';
    for (let i = 0; i < 5; i++) { const u = (t * 2.2 + i * 0.21) % 1; g.globalAlpha = (1 - u) * 0.75; px(g, e.box.x + ((i * 0.37) % 1) * e.box.w, e.box.y - 10 + u * (e.box.h + 6), 1, 6); }
    if (e.heavy > 0 || e.pull) { g.globalAlpha = 0.5; g.fillStyle = '#8a4cff'; px(g, e.box.x - 4, e.feetY - 1, Math.round(e.box.w + 8), 1); }
    g.restore();
  }
}

/** World pass: the wave along the floor from where she landed. */
export function drawFieldRing(g: G, w: GameWorld, t: number): void {
  const s = w.gravity.shown; if (!s) return;
  const k = s.t / GRAVITY_FIELD.show, c = AT_ABILITIES.gravity.colors;
  g.save(); g.lineWidth = 2;
  for (const [lag, col, l] of [[0, c[3], 1], [0.05, c[1], 4], [0.14, c[2], 2]] as const) {
    const q = Math.max(0, Math.min(1, (s.t - lag) / 0.55)); if (q <= 0 || q >= 1) continue;
    const r = 20 + (1 - (1 - q) ** 2) * 390; g.globalAlpha = (1 - q) ** 1.3; g.strokeStyle = col; g.lineWidth = l;
    g.beginPath(); g.ellipse(Math.round(s.x), Math.round(s.y), r, r * 0.3, 0, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(Math.round(s.x), Math.round(s.y), r * 0.92, r * 0.78, 0, Math.PI, Math.PI * 2); g.globalAlpha *= 0.4; g.stroke();
  }
  if (k < 0.3) { g.globalAlpha = 1 - k / 0.3; for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? c[1] : c[3]; const X = s.x + (i - 4) * 5; px(g, X, s.y - 130 * (1 - k) * (1 - Math.abs(i - 4) / 6), i === 4 ? 3 : 1, 130 * (1 - Math.abs(i - 4) / 6)); } }
  void t;
  g.restore();
}

/** Screen pass: the picture is pressed down for a moment, a breath of purple, streaks. No flashing. */
export function drawFieldScreen(g: G, w: GameWorld, t: number): void {
  const s = w.gravity.shown; if (!s) return;
  const k = s.t / GRAVITY_FIELD.show, W = g.canvas.width, H = g.canvas.height;
  if (s.t < 0.35 && s.t > 0.02) { // columns sink, most at the wave's edge
    const x = s.x - w.camera.x, edge = (s.t / 0.35) * W * 0.8, amp = 6 * (1 - s.t / 0.35);
    for (let i = 0; i < W; i += 8) { const d = Math.round(amp * Math.exp(-(((Math.abs(i - x) - edge) / 90) ** 2))); if (d > 0) g.drawImage(g.canvas, i, 0, 8, H - d, i, d, 8, H - d); }
  }
  g.save();
  const env = Math.min(1, s.t / 0.08) * (1 - k);
  g.globalAlpha = env * 0.24; g.fillStyle = '#5a22c0'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 34; i++) { const u = (t * (1.1 + (i % 5) * 0.2) + i * 0.173) % 1; g.globalAlpha = env * (0.2 + (i % 4) * 0.12); g.fillStyle = i % 4 ? '#a978ff' : '#f0e4ff'; px(g, (i * 97 + 13) % W, u * (H + 60) - 40, 1, 14 + (i % 4) * 9); }
  g.restore();
}
