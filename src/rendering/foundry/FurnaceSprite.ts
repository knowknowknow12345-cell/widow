import data from '../../../assets/characters/stage03/furnace.json';
import { FIXED_DT } from '../../core/GameTime';
import type { GameWorld } from '../../core/GameWorld';
import type { Enemy } from '../../enemies/Enemy';
import { clockCentre, clockRate, furnaceState, type FurnaceState } from '../../enemies/FurnaceAI';
import { FURNACE as D } from '../../enemies/FurnaceData';
import { CELS, furnaceCel, hammerHead, hammerPose } from '../../enemies/FurnaceRig';
import { readySheet } from '../StageArt';
import { F, glow, type G } from '../cheonhang/HarborDraw';
import { puffs, rnd } from './FoundryDraw';

type Rect = readonly [number, number, number, number, number, number];
const HAMMER = data.hammer as unknown as readonly Rect[], HOT = data.hot as unknown as readonly Rect[];
const TURN = Math.PI * 2;

const tints = new Map<string, HTMLCanvasElement>();
/** The whole sheet in one colour, made once. */
function tinted(color: string): HTMLCanvasElement | undefined {
  const im = readySheet(data.src);
  if (!im) return undefined;
  let c = tints.get(color);
  if (!c) {
    c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
    tints.set(color, c);
  }
  return c;
}

const tips = new Map<number, readonly (readonly [number, number])[]>();
let probe: CanvasRenderingContext2D | null = null;
/** Ends of her hair on a cel (its lightest colour), a few of them: that is where it burns in the second phase. */
function hairTips(id: number): readonly (readonly [number, number])[] {
  const have = tips.get(id), im = readySheet(data.src);
  if (have || !im) return have ?? [];
  const [sx, sy, w, h, ox, oy] = CELS[id][0], c = document.createElement('canvas');
  c.width = w; c.height = h;
  probe = c.getContext('2d', { willReadFrequently: true })!;
  probe.drawImage(im, sx, sy, w, h, 0, 0, w, h);
  const d = probe.getImageData(0, 0, w, h).data, all: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; if (d[o + 3] > 200 && d[o] === 0xff && d[o + 1] === 0x9a && d[o + 2] === 0x2e) all.push([x + ox, y + oy]); }
  const n = Math.min(9, all.length), out = Array.from({ length: n }, (_, i) => all[Math.floor((i * all.length) / n)]);
  tips.set(id, out);
  return out;
}

/** A small tongue of fire on (x, y), `h` high: a function of time, nothing is kept. */
export function flame(g: G, x: number, y: number, h: number, t: number, seed: number, hot = false): void {
  const lift = h * (0.78 + 0.22 * Math.sin(t * 11 + seed * 2.1)), row = h > 24 ? 3 : 2, n = Math.max(2, Math.ceil(lift / row)), lean = Math.sin(t * 7 + seed) * 0.16;
  for (let i = 0; i < n; i++) {
    const k = i / n, w = Math.max(1, Math.round((k < 0.25 ? 0.75 + k : 1.25 * (1 - k)) * h * 0.44 + Math.sin(t * 16 + i * 1.7 + seed) * 0.8));
    F(g, k < 0.3 ? (hot ? '#ffffff' : '#fff2a0') : k < 0.55 ? '#ffb03a' : k < 0.8 ? '#ff6a1e' : '#b8300e', x - w / 2 + (lean + Math.sin(t * 9 + seed + k * 4) * 0.1) * k * h, y - (i + 1) * row, w, row);
  }
}

const furnacePhase = (w: GameWorld): 0 | 1 => (w.gimmicks.furnace?.boss?.phase ? 1 : 0);
const FIRE = new Set(['chargePrep', 'chargeHold', 'charge', 'raise', 'raiseHold', 'slam', 'cutDown', 'cutUp', 'cutLow', 'cutDownAir', 'cutUpAir', 'cutLowAir', 'raiseAir', 'spinPrep', 'spinHold', 'spin', 'clockPrep', 'clockHold', 'clock', 'crash', 'rip', 'roar']);

/**
 * FURNACE on the stage (최종보스 명세 9, 10, 14–18). Reads state only. The hammer is drawn by the same numbers that hurt
 * (FurnaceRig, `FURNACE.spin`); its fire says how much is in it. Second phase: hammer red-hot, hair and body burning.
 */
export class FurnaceSprite {
  constructor(private w: GameWorld) {}

  private rect(g: G, src: CanvasImageSource, r: Rect, x = 0, y = 0): void { g.drawImage(src, r[0], r[1], r[2], r[3], x + r[4], y + r[5], r[2], r[3]); }

  /** The hammer as held now. Spinning flat it is foreshortened: `near` = the half of the turn in front of her. */
  private hammer(g: G, s: FurnaceState, src: CanvasImageSource, hot: boolean, half: 'back' | 'front'): void {
    const set = hot ? HOT : HAMMER;
    if (s.clip === 'spin') {
      const c = Math.cos(s.turn), front = Math.sin(s.turn) >= 0;
      if (front !== (half === 'front')) return;
      const k = Math.sign(c || 1) * Math.max(0.2, Math.abs(c));
      g.save(); g.translate(Math.round(c * 12), -D.spin.y + (front ? 3 : -3)); g.scale(k, 1); this.rect(g, src, set[0]); g.restore();
      return;
    }
    const p = hammerPose(s);
    if (!p || p.over !== (half === 'front')) return;
    this.rect(g, src, set[((Math.round(p.angle / 5) % 72) + 72) % 72], Math.round(p.x), Math.round(p.y));
  }

  /** Everything of her in one picture, from `src` (the sheet or a silhouette of it). */
  private figure(g: G, s: FurnaceState, src: CanvasImageSource, hot: boolean): void {
    const [body, arm] = CELS[furnaceCel(s)];
    this.hammer(g, s, src, hot, 'back');
    this.rect(g, src, body);
    this.hammer(g, s, src, hot, 'front');
    if (arm) this.rect(g, src, arm);
  }

  draw(g: G, e: Enemy): void {
    const im = readySheet(data.src), room = this.w.gimmicks.furnace, s = furnaceState(e), t = performance.now() / 1000;
    if (!im) return;
    const hot = !!room?.torn && !e.down, guard = e.guard, on = !!guard?.active && !e.down, fast = !e.down && Math.abs(e.vel.x) > 380 && (s.mode === 'charge' || s.mode === 'spin');
    if (fast) for (let i = 4; i > 0; i--) { // where she was a moment ago
      const c = tinted(i % 2 ? '#ff7a1e' : '#a8240c');
      if (!c) break;
      g.save(); g.globalAlpha = 0.4 - i * 0.08; g.translate(Math.round(-e.vel.x * i * 2 * FIXED_DT), 0); g.scale(e.facing, 1); this.figure(g, s, c, false); g.restore();
    }
    if (s.clip === 'spin' && !e.down) this.ring(g, s, false);
    this.fire(g, e, s, t, hot, false);
    g.save();
    g.scale(e.facing, 1);
    const beat = on && Math.floor(guard!.left / ((guard!.left < 0.2 ? 2 : 4) * FIXED_DT)) % 2 === 0, white = e.flash > 3 ? tinted('#ffffff') : undefined;
    if (white) this.figure(g, s, white, false);
    else {
      if (beat) g.globalAlpha = 0.62;
      this.figure(g, s, im, hot);
      const o = beat ? tinted('#ff9a3c') : undefined;
      if (o) { g.globalAlpha = 0.45; this.figure(g, s, o, false); }
      if (room && room.veil > 0) { const b = tinted('#0c0606'); if (b) { g.globalAlpha = room.veil * 0.85; this.figure(g, s, b, false); } }
    }
    g.restore();
    g.globalAlpha = 1;
    if (hot && !white) this.burning(g, e, s, t);
    if (s.clip === 'spin' && !e.down) this.ring(g, s, true);
    this.fire(g, e, s, t, hot, true);
    if (on) for (let i = 0; i < 13; i++) { // what is left of the sword guard
      const a = Math.PI * (1.18 + (0.64 * i) / 12), y = -e.box.h - 14;
      F(g, '#180806', Math.cos(a) * 26 - 1, y + 20 + Math.sin(a) * 24 - 1, 4, 4);
      F(g, i / 12 <= guard!.left / guard!.total ? '#ffe0b0' : '#7a3416', Math.cos(a) * 26, y + 20 + Math.sin(a) * 24, 2, 2);
    }
  }

  /** Second phase: the ends of her hair burn, her eye shines, sparks come off her. */
  private burning(g: G, e: Enemy, s: FurnaceState, t: number): void {
    hairTips(furnaceCel(s)).forEach(([x, y], i) => flame(g, e.facing * x, y + 1, 8 + (i % 3) * 3, t, i * 7 + 1));
    for (let i = 0; i < 9; i++) { const k = (t * (0.7 + rnd(i) * 0.6) + rnd(i + 20)) % 1; g.globalAlpha = 1 - k; F(g, i % 3 ? '#ff9a3c' : '#fff0b8', (rnd(i + 40) - 0.5) * 54 + Math.sin(t * 4 + i) * 4, -8 - k * 104, i % 4 ? 1 : 2, i % 4 ? 2 : 2); }
    g.globalAlpha = 1;
  }

  /** What burns at the head of the hammer: a glow behind it, tongues before it. */
  private fire(g: G, e: Enemy, s: FurnaceState, t: number, hot: boolean, front: boolean): void {
    const p = hammerPose(s);
    if (!p) return;
    const h = hammerHead(e, s), x = h.x - e.cx, y = h.y - e.feetY, on = !e.down && FIRE.has(s.clip), k = on ? Math.min(1, 0.4 + s.clipT * 2) : hot ? 0.45 : e.down ? 0 : 0.18;
    if (!front) { if (k > 0) glow(g, x, y, 24 + k * 26, '255,120,40', 0.12 + k * 0.3, 4); return; }
    if (e.down) { const left = Math.max(0, 1 - s.clipT / 6) * (s.clip === 'dead' ? 0 : 1); if (left > 0.1) flame(g, x, y - 6, 10 * left, t, 3); puffs(g, x, y - 8, t, 30, '150,130,124', 0.16, 4, 5); return; }
    const n = on ? (hot ? 6 : 4) : hot ? 2 : 0;
    if (s.clip === 'charge' || s.clip === 'chargeHold') { // the vents blow backwards
      const back = -e.facing, len = s.clip === 'charge' ? 62 : 26 + Math.sin(t * 30) * 8;
      for (let i = 0; i < 14; i++) { const q = (t * 5 + i / 14) % 1, w = Math.max(2, Math.round((1 - q) * 15)); F(g, q < 0.2 ? '#fff6d0' : q < 0.5 ? '#ffb03a' : q < 0.8 ? '#ff6a1e' : '#a8240c', x + back * (12 + q * len), y - w / 2 + Math.sin(i * 2.3 + t * 20) * q * 7, 6, w); }
      return;
    }
    if (!e.down && s.mode === 'barrage' && s.step !== 'recover') this.charge(g, s, x, y, t);
    if (!e.down && s.clip === 'clock' && s.step === 'active') { this.muzzle(g, s, t); return; }
    for (let i = 0; i < n; i++) flame(g, x - 15 + i * (30 / Math.max(1, n - 1)), y - 7 + (i % 2) * 5, 14 + (i % 3) * 6 + (hot ? 5 : 0), t, i * 5 + 2, hot);
  }

  /** Lava running together in the head before a swing: the brighter, the sooner. */
  private charge(g: G, s: FurnaceState, x: number, y: number, t: number): void {
    const B = D.barrage, p = furnacePhase(this.w), k = s.step === 'prepare' ? Math.min(1, s.t / B.raise[p]) : Math.max(0, (s.t - B.launch - B.hold) / (B.every[p] - B.launch - B.hold));
    if (k <= 0) return;
    glow(g, x, y, 20 + k * 34, '255,170,60', 0.16 + k * 0.36, 4);
    for (let i = 0; i < 12; i++) { const u = (t * 2.4 + rnd(i)) % 1, a = rnd(i + 30) * TURN + u * 2.2, q = (1 - u) * 46 + 4; g.globalAlpha = u * k; F(g, u > 0.6 ? '#fff0b8' : '#ff8c1e', x + Math.cos(a) * q, y + Math.sin(a) * q, 2, 2); }
    g.globalAlpha = k * (0.6 + 0.4 * Math.sin(t * 34)); F(g, '#fff6d0', x - 5, y - 5, 10, 10); g.globalAlpha = 1;
  }

  /** Going round: the jet out of the hammer, in the very direction the next shot takes, and the arc of fire it has drawn. */
  private muzzle(g: G, s: FurnaceState, t: number): void {
    const C = D.clock, y0 = -C.body, r = clockRate(s.t), c = Math.cos(s.turn), q = Math.sin(s.turn);
    for (let i = 1; i < 26; i++) {
      const a = s.turn - s.dir * i * 0.075 * (0.4 + 0.6 * r), u = 1 - i / 26, h = Math.max(2, Math.round(3 + u * 10));
      g.globalAlpha = u * 0.62; F(g, i < 5 ? '#ffe27a' : i < 11 ? '#ff9a2e' : i < 18 ? '#ec4a1c' : '#8a1c0a', Math.cos(a) * (C.reach + 6) - h / 2, y0 + Math.sin(a) * (C.reach + 6) - h / 2, h, h);
    }
    g.globalAlpha = 1;
    const firing = s.count % (C.burst + C.rest) < C.burst, len = firing ? 26 + Math.sin(t * 90) * 8 : 9;
    for (let i = 0; i < 9; i++) { const u = i / 8, w = Math.max(2, Math.round((firing ? 15 : 7) * (1 - u) + Math.sin(t * 70 + i * 2) * 1.4)); F(g, u < 0.25 ? '#fffbe0' : u < 0.5 ? '#ffd86a' : u < 0.8 ? '#ff8c1e' : '#d8380c', c * (C.reach + 14 + u * len) - w / 2, y0 + q * (C.reach + 14 + u * len) - w / 2, w, w); }
  }

  /** The ring the head runs on: half of it behind her, half before her. */
  private ring(g: G, s: FurnaceState, front: boolean): void {
    const R = D.spin.reach - 8, y = -D.spin.y, k = s.k, n = 56;
    for (let i = 0; i < n; i++) {
      const a = s.turn - (i / n) * TURN * (0.4 + 0.58 * k), c = Math.cos(a), q = Math.sin(a);
      if (q >= 0 !== front) continue;
      const u = 1 - i / n, h = Math.max(2, Math.round((6 + 24 * u) * (0.55 + 0.45 * Math.abs(q)) * (0.5 + 0.5 * k)));
      g.globalAlpha = (0.25 + 0.5 * k) * (0.35 + 0.65 * u);
      F(g, i < 8 ? '#fff0b8' : i < 22 ? '#ffb03a' : i < 38 ? '#ff6a1e' : '#a8240c', c * R - 4, y + q * 9 - h / 2, 9, h);
    }
    for (let i = 0; i < 2; i++) { // the ring spreads and thins out
      const u = (performance.now() / 380 + i / 2) % 1;
      g.globalAlpha = (1 - u) * 0.55 * k; g.strokeStyle = i ? '#ff7a1e' : '#ffb03a'; g.lineWidth = 2;
      g.beginPath(); g.ellipse(0, y, R + 6 + u * 34, 9 + u * 9, 0, front ? 0 : Math.PI, front ? Math.PI : TURN); g.stroke();
    }
    g.globalAlpha = 0.5 * k;
    if (front) for (let i = 0; i < 5; i++) { const u = (performance.now() / 420 + i / 5) % 1, w = 40 + u * 74; F(g, '#ffe0c0', -w, y - 34 + i * 17, 16, 1); F(g, '#ffe0c0', w - 16, y - 30 + i * 17, 16, 1); } // the wind of it
    g.globalAlpha = 1;
  }

  /** World space, under her: the way of the charge, the reach of the spin, the circle of the clock. */
  drawTelegraph(g: G, e: Enemy, t: number): void {
    const s = furnaceState(e), room = this.w.gimmicks.furnace;
    if (!room || e.down || s.step !== 'prepare') return;
    const blink = 0.55 + 0.45 * Math.sin(t * 26);
    if (s.mode === 'charge' && s.locked) {
      const a = s.dir > 0 ? e.cx : room.x0, w = s.dir > 0 ? room.x1 - e.cx : e.cx - room.x0, y = room.floor;
      g.globalAlpha = 0.16; F(g, '#ff5a1e', a, y - 90, w, 86);
      g.globalAlpha = 0.35 + 0.5 * blink; F(g, '#ff5a1e', a, y - 3, w, 3); F(g, '#ff5a1e', a, y - 90, w, 1);
      for (let i = 0; i * 26 < w - 12; i++) { const x = e.cx + s.dir * (14 + i * 26 + ((t * 90) % 26)); for (let j = 0; j < 7; j++) { F(g, '#ffb48a', x - s.dir * j, y - 45 - j, 2, 1); F(g, '#ffb48a', x - s.dir * j, y - 45 + j, 2, 1); } }
    } else if (s.mode === 'spin') {
      const y = room.floor - D.spin.y, k = Math.min(1, s.t / 0.5);
      g.globalAlpha = 0.1 + 0.08 * blink; F(g, '#ff5a1e', room.x0, y - D.spin.half, room.x1 - room.x0, D.spin.half * 2); // as high as it reaches, over the whole way
      g.globalAlpha = 0.3 + 0.4 * blink; for (let x = room.x0 + 4; x < room.x1; x += 14) F(g, '#ff5a1e', x, y - D.spin.half, 7, 1);
      g.strokeStyle = '#ffb03a'; g.lineWidth = 2; g.beginPath(); g.ellipse(e.cx, y, D.spin.reach * k, 12 * k, 0, 0, TURN); g.stroke();
      for (const d of [-1, 1]) for (let j = 0; j < 6; j++) { const x = e.cx + d * (D.spin.reach + 16 + ((t * 60) % 12)); F(g, '#ffb48a', x - d * j, y - j, 2, 1); F(g, '#ffb48a', x - d * j, y + j, 2, 1); }
    } else if (s.mode === 'clock' && s.t > D.clock.rise) { // fire drawn in from all sides; the ring shows which way round
      const { x, y } = clockCentre(e), k = Math.min(1, (s.t - D.clock.rise) / (D.clock.prepare - D.clock.rise)), R = D.clock.reach + 26;
      for (let i = 0; i < 42; i++) {
        const u = (t * (0.9 + rnd(i) * 0.5) + rnd(i + 60)) % 1, a = rnd(i + 7) * TURN + s.dir * u * 1.1, q = 24 + (1 - u) * 150;
        g.globalAlpha = u * (0.35 + 0.65 * k); F(g, u > 0.7 ? '#fff0b8' : i % 2 ? '#ff9a3c' : '#ff5a1e', x + Math.cos(a) * q, y + Math.sin(a) * q, u > 0.6 ? 3 : 2, u > 0.6 ? 3 : 2);
      }
      g.globalAlpha = 0.35 + 0.35 * blink;
      for (let i = 0; i < 24; i++) { const a = -Math.PI / 2 + s.dir * (i / 24) * TURN * k; F(g, i % 6 ? '#ff7a1e' : '#ffe27a', x + Math.cos(a) * R - 1, y + Math.sin(a) * R - 1, i % 6 ? 2 : 4, i % 6 ? 2 : 4); }
      for (const o of [0, Math.PI]) { const a = s.dir * ((t * 2.4) % TURN) + o; for (let n = 0; n < 9; n++) F(g, n < 2 ? '#fff6d0' : '#ffb03a', x + Math.cos(a - s.dir * n * 0.06) * (R + 9) - 1, y + Math.sin(a - s.dir * n * 0.06) * (R + 9) - 1, 4 - (n >> 2), 4 - (n >> 2)); }
    }
    g.globalAlpha = 1;
  }
}
