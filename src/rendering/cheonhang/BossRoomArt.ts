import type { GameWorld } from '../../core/GameWorld';
import { VICTOR as V } from '../../enemies/VictorData';
import { victorState } from '../../enemies/VictorAI';
import type { BossRoom, Chunk, Crate, Wave } from '../../gimmicks/BossRoom';
import { spikeRow } from './HarborGimmicks';
import { F, cone, glow, hash, hazard, line, type G } from './HarborDraw';

/** Warnings are red, his gravity is purple; both stay clear of her pink and of the steel of the spikes. */
const RED = '#ff3b4e', P1 = '#e0ccff', P2 = '#b48cff', P3 = '#7a4fd8', INK = '#070b13';

/**
 * Everything of the boss room that is not ground or a person (STAGE 02 보스전 명세 9, 24, 26, 29, 37, 46): steel
 * structure, platforms, containers, warnings, waves, debris, the broken floor and ceiling, and the spikes on
 * their way out. Reads `BossRoom` only: what is drawn as a warning is exactly what hits.
 */
export class BossRoomArt {
  alpha = 1;
  private wall: HTMLCanvasElement | null = null;
  private wreck: HTMLCanvasElement | null = null;
  private rows: HTMLCanvasElement[] = [];
  private pieces = new Map<number, HTMLCanvasElement>();

  constructor(private w: GameWorld) {}

  private seen(camX: number, viewW: number): BossRoom | null {
    const r = this.w.gimmicks.bossRoom;
    return r && r.x0 - 40 < camX + viewW && r.x1 + 40 > camX ? r : null;
  }

  /** Behind the people. */
  drawBack(g: G, camX: number, viewW: number, t: number): void {
    const r = this.seen(camX, viewW);
    if (!r) return;
    g.drawImage((this.wall ??= backWall(r)), r.x0 - 4, r.ceil);
    // lamps: they sway once the room is broken, and one of them fails
    const wild = r.ceilBroken !== null && r.stage !== 'calm';
    [0.1, 0.3, 0.5, 0.7, 0.9].forEach((k, i) => {
      const x = r.x0 + (r.x1 - r.x0) * k + (wild ? Math.sin(t * 2.1 + i * 2) * 5 : 0), y = r.ceil + 22;
      const on = r.ceilBroken === null || (i % 3 !== 1 && (!wild || hash(Math.floor(t * 9), i) > 0.18));
      line(g, INK, r.x0 + (r.x1 - r.x0) * k, r.ceil, x, y, 2);
      F(g, INK, x - 13, y - 1, 26, 8); F(g, '#33506c', x - 12, y, 24, 5); F(g, on ? '#d6f0f4' : '#24384e', x - 10, y + 5, 20, 2);
      if (on) cone(g, x, y + 7, 9, 54, 150, '150,205,220', 0.13);
    });
    if (r.floorBroken !== null || r.ceilBroken !== null) this.drawWreck(g, r);
    if (r.spikeK > 0 && r.stage !== 'calm') this.cable(g, r, t);
    for (const c of r.cracks) this.crack(g, c.x, r.floor, Math.min(1, c.t * 8));
    for (const p of r.platforms) if (!p.broken) platform(g, p.spec.x, p.spec.y, p.spec.w, r.ceil);
    for (const c of r.crates) if (c.state !== 'gone') this.crate(g, c, t);
    for (const c of r.fallen) this.shardAt(g, c, c.bits);
    const c = r.cigarette;
    if (c) { g.save(); g.translate(Math.round(c.x), Math.round(c.y)); g.rotate((c.angle * Math.PI) / 180); F(g, '#e8e2d4', -3, -1, 5, 2); F(g, '#c98a4a', -4, -1, 2, 2); F(g, c.down && c.t > 5 ? '#6b5a54' : '#ff7a3a', 2, -1, 1, 2); g.restore(); if (c.down && c.t < 4) F(g, `rgba(170,178,186,${0.4 - c.t * 0.1})`, c.x + 2 + Math.sin(t * 3), c.y - 4 - ((t * 9) % 8), 1, 2); }
  }

  /** Over the people: what flies, and what warns. */
  drawFront(g: G, camX: number, viewW: number, t: number): void {
    const r = this.seen(camX, viewW);
    if (!r) return;
    for (const c of r.crates) if (c.land && c.state === 'lift') this.dropWarning(g, r, c, t);
    if (r.mark) this.plungeWarning(g, r, t);
    for (const v of r.waves) this.wave(g, r, v, t);
    for (const c of r.chunks) this.aimLine(g, c, t);
    for (const c of r.chunks) this.chunk(g, c, t);
    if (r.spikeK > 0 && !r.spikesOn) this.risingSpikes(g, r);
  }

  // ------------------------------------------------------------------ warnings

  /** The lane it falls through, and on the ground a bar that closes in as it is about to fall. */
  private dropWarning(g: G, r: BossRoom, c: Crate, t: number): void {
    const { x, y } = c.land!, w = c.w, k = 1 - Math.max(0, Math.min(1, c.wait / V.crates.warn)), on = 0.6 + 0.4 * Math.sin(t * (12 + k * 22));
    g.globalAlpha = 0.07 + 0.1 * k; F(g, RED, x - w / 2, r.ceil + 20, w, y - r.ceil - 20);
    g.globalAlpha = 0.35 + 0.55 * on;
    F(g, RED, x - w / 2, y - 3, w, 3);
    F(g, '#ffd0d4', x - (w / 2) * k, y - 2, w * k, 1);
    for (const s of [-1, 1]) { F(g, RED, x + (s * w) / 2 - (s > 0 ? 2 : 0), y - 12, 2, 12); F(g, RED, x + (s * w) / 2 - (s > 0 ? 6 : 0), y - 12, 6, 2); }
    g.globalAlpha = 1;
  }

  private plungeWarning(g: G, r: BossRoom, t: number): void {
    const { x, w } = r.mark!, on = 0.55 + 0.45 * Math.sin(t * 30), y0 = r.ceil + 20;
    g.globalAlpha = 0.2; F(g, RED, x - w / 2, y0, w, r.floor - y0);
    g.globalAlpha = 0.4 + 0.5 * on; F(g, RED, x - w / 2, y0, 2, r.floor - y0); F(g, RED, x + w / 2 - 2, y0, 2, r.floor - y0);
    for (let i = 0; i < 5; i++) { // chevrons down the way
      const yy = y0 + (((t * 260 + i * 58) % (r.floor - y0 - 20)));
      for (let j = 0; j < 12; j++) { F(g, '#ff8a94', x - j, yy - j * 0.7, 1, 3); F(g, '#ff8a94', x + j, yy - j * 0.7, 1, 3); }
    }
    g.globalAlpha = 0.6 + 0.4 * on; F(g, RED, x - w / 2 - 14, r.floor - 4, w + 28, 4); F(g, '#ffffff', x - w / 2 - 14, r.floor - 4, w + 28, 1);
    // how far the wave will run
    g.globalAlpha = 0.28 * on; F(g, P2, r.x0, r.floor - 2, r.x1 - r.x0, 2);
    g.globalAlpha = 1;
  }

  /** A piece's line of flight, while it is still held (fixed the moment it is shown). */
  private aimLine(g: G, c: Chunk, t: number): void {
    if (c.state !== 'aim') return;
    const k = Math.min(1, c.t / V.debris.aim), len = Math.hypot(c.end.x - c.x, c.end.y - c.y), dx = c.dir.x, dy = c.dir.y;
    g.globalAlpha = 0.25 + 0.6 * k;
    for (let d = c.r + 4; d < len; d += 7) F(g, Math.floor(d / 7 - t * 22) % 3 ? RED : '#ffd0d4', c.x + dx * d, c.y + dy * d, 4 * Math.abs(dx) + 1.5, 4 * Math.abs(dy) + 1.5);
    g.globalAlpha = 0.13 + 0.12 * k; // as wide as the piece itself
    g.strokeStyle = RED; g.lineWidth = 1;
    for (const s of [-1, 1]) { const o = s * c.r * 0.86; g.beginPath(); g.moveTo(c.x - dy * o, c.y + dx * o); g.lineTo(c.end.x - dy * o, c.end.y + dx * o); g.stroke(); }
    g.globalAlpha = 1;
  }

  // ------------------------------------------------------------------ things

  private crate(g: G, c: Crate, t: number): void {
    const a = this.alpha, x = Math.round(c.prevX + (c.x - c.prevX) * a - c.w / 2), y = Math.round(c.prevY + (c.y - c.prevY) * a - c.h), up = c.state === 'lift';
    if (c.state === 'drop') for (let i = 1; i < 5; i++) { g.globalAlpha = 0.26 - i * 0.05; F(g, i % 2 ? P3 : '#3b1f78', x + i, y - i * Math.min(16, c.vy / 60), c.w - i * 2, c.h); }
    g.globalAlpha = 1;
    if (up) { glow(g, x + c.w / 2, y + c.h / 2, c.w * 0.85, '122,79,216', 0.4); for (let i = 0; i < 7; i++) { const u = (t * 0.9 + hash(i, c.home)) % 1; F(g, i % 2 ? P2 : P1, x + hash(c.home, i) * c.w, y + c.h + 18 - u * 26, 1, 3); } }
    box(g, x, y, c.w, c.h, c.home);
    if (up) { g.globalAlpha = 0.55 + 0.35 * Math.sin(t * 9 + c.home); F(g, P2, x - 1, y - 1, c.w + 2, 1); F(g, P2, x - 1, y + c.h, c.w + 2, 1); F(g, P2, x - 1, y, 1, c.h); F(g, P2, x + c.w, y, 1, c.h); g.globalAlpha = 1; }
  }

  private wave(g: G, r: BossRoom, v: Wave, t: number): void {
    const { w, h } = V.plunge.wave, x = v.prevX + (v.x - v.prevX) * this.alpha, y = r.floor;
    for (let i = 5; i > 0; i--) { g.globalAlpha = 0.28 - i * 0.045; const hh = h * (1 - i * 0.14); F(g, P3, x - v.dir * i * 11 - w / 2, y - hh, w, hh); }
    g.globalAlpha = 1;
    for (let i = 0; i < w; i += 2) { // a crest of lifted floor, steep in front
      const u = v.dir > 0 ? i / w : 1 - i / w, hh = h * (0.35 + 0.65 * u) * (0.86 + 0.14 * Math.sin(t * 40 + i));
      F(g, INK, x - w / 2 + i, y - hh - 1, 2, hh + 1); F(g, u > 0.75 ? P1 : u > 0.4 ? P2 : P3, x - w / 2 + i, y - hh, 2, 3); F(g, '#4a2f86', x - w / 2 + i, y - hh + 3, 2, hh - 3);
    }
    F(g, '#ffffff', x + (v.dir * w) / 2 - 1, y - h, 2, h);
  }

  private chunk(g: G, c: Chunk, t: number): void {
    const a = this.alpha, x = c.prevX + (c.x - c.prevX) * a, y = c.prevY + (c.y - c.prevY) * a, held = c.state !== 'scrap';
    if (c.state === 'fly') for (let i = 1; i < 6; i++) { g.globalAlpha = 0.4 - i * 0.07; const s = c.r * (1.5 - i * 0.14); F(g, i % 2 ? P2 : P3, x - c.dir.x * i * 11 - s / 2, y - c.dir.y * i * 11 - s / 2, s, s); }
    g.globalAlpha = 1;
    if (held) glow(g, x, y, c.r * (c.state === 'aim' ? 2.1 : 1.7), '122,79,216', c.state === 'aim' ? 0.65 : 0.42);
    this.shardAt(g, c, !held, Math.min(1, Math.max(0, c.t) * 5));
    if (c.state === 'gather') { g.globalAlpha = 0.5; const e = this.w.gimmicks.bossRoom?.boss; if (e) for (let i = 1; i < 9; i++) { const k = (i + ((t * 6) % 1)) / 9; F(g, P2, x + (e.cx - x) * k, y + (e.cy - 20 - y) * k + Math.sin(k * 9 + t * 5) * 3, 1, 1); } g.globalAlpha = 1; }
  }

  /** The piece itself; `bits`: broken in three, `open` 0..1 apart. */
  private shardAt(g: G, c: { r: number; x: number; y: number; prevX: number; prevY: number; angle: number }, bits: boolean, open = 1): void {
    const a = this.alpha, x = c.prevX + (c.x - c.prevX) * a, y = c.prevY + (c.y - c.prevY) * a;
    let im = this.pieces.get(c.r);
    if (!im) this.pieces.set(c.r, (im = shard(c.r)));
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.rotate((c.angle * Math.PI) / 180);
    if (bits) { // in bits: the same plate, broken in three
      const d = open * c.r * 0.55, q = im.width;
      for (const [k, sx, sy, sw, sh] of [[0, 0, 0, q, q * 0.4], [2.2, 0, q * 0.4, q * 0.5, q * 0.6], [4.3, q * 0.5, q * 0.4, q * 0.5, q * 0.6]] as const) g.drawImage(im, sx, sy, sw, sh, sx - q / 2 + Math.cos(k) * d, sy - q / 2 + Math.sin(k) * d, sw, sh);
    } else g.drawImage(im, -im.width / 2, -im.height / 2);
    g.restore();
  }

  // ------------------------------------------------------------------ the broken room

  private drawWreck(g: G, r: BossRoom): void {
    const im = (this.wreck ??= brokenEdge(r.x1 - r.x0)), h = im.height / 2;
    if (r.ceilBroken !== null) g.drawImage(im, 0, 0, im.width, h, r.x0, r.ceil, im.width, h);
    if (r.floorBroken !== null && r.stage !== 'calm') g.drawImage(im, 0, h, im.width, h, r.x0, r.floor - h, im.width, h);
  }

  /** The torn hoist cables in the middle, drawn tight by his gravity: lamps along them say where her wire holds. */
  private cable(g: G, r: BossRoom, t: number): void {
    const { x, y0, y1 } = r.cable, k = r.spikeK, end = y0 + (y1 - y0) * k;
    for (const [o, col] of [[-3, '#5a7691'], [2, '#8ea6bd']] as const) {
      F(g, INK, x + o - 1, y0, 3, end - y0); F(g, col, x + o, y0, 1, end - y0);
      for (let y = y0 + 2 + (o > 0 ? 3 : 0); y < end; y += 6) F(g, '#2a4058', x + o, y, 1, 2);
    }
    for (let y = y0 + 40, i = 0; y < end - 20; y += 32, i++) {
      F(g, INK, x - 6, y - 3, 12, 7); F(g, '#33506c', x - 5, y - 2, 10, 5);
      glow(g, x, y, 11, '79,214,232', 0.22 + 0.08 * Math.sin(t * 3 + i)); F(g, '#9df3f5', x - 2, y - 1, 4, 3);
    }
  }

  /** They come out of the broken steel, and once he is beaten they sink back into it and plates close over them. */
  private risingSpikes(g: G, r: BossRoom): void {
    const d = r.spec.spike, k = r.spikeK;
    g.save();
    g.beginPath(); g.rect(r.x0, r.ceil, r.x1 - r.x0, r.floor - r.ceil); g.clip();
    r.spikes.forEach((s, i) => {
      const im = (this.rows[i] ??= spikeRow(s)), off = Math.round((1 - k) * (d + 2));
      g.drawImage(im, s.rect.x - 1, s.rect.y - 1 + (s.dir === 'up' ? off : -off));
    });
    g.restore();
  }

  private crack(g: G, x: number, y: number, k: number): void {
    for (const s of [-1, 1]) {
      let cx = x, cy = y + 1;
      for (let i = 0; i < 9 * k; i++) { const nx = cx + s * (4 + hash(i, x) * 7), ny = y + 1 + hash(x, i * s) * 9 * (1 - i / 12); line(g, INK, cx, cy, nx, ny, 2); line(g, '#4a2f86', cx, cy + 1, nx, ny + 1); cx = nx; cy = ny; }
    }
    glow(g, x, y + 2, 26 * k, '122,79,216', 0.12);
  }

  /** Real bending of the picture around him while the room breaks (screen space, whole canvas). */
  drawBend(g: G, camX: number, camY: number): void {
    const r = this.w.gimmicks.bossRoom, e = r?.boss;
    if (!r || !e) return;
    const s = victorState(e), t = s.t;
    if (r.stage === 'shift' && t > V.shift.burst && t < V.shift.leap + 0.25) {
      const k = (t - V.shift.burst) / 0.8;
      bend(g, e.cx - camX, e.cy - camY, 30 + k * 240, 46, 7 * (1 - k * 0.6));
    } else if (r.stage === 'shift' && r.floorBroken !== null && r.floorBroken < 0.5) bend(g, r.cx - camX, r.floor - camY, 20 + r.floorBroken * 620, 54, 8 * (1 - r.floorBroken * 1.6));
    else if (s.mode === 'plunge' && s.step === 'recover' && s.t < 0.3) bend(g, e.cx - camX, r.floor - camY, 16 + s.t * 480, 34, 5 * (1 - s.t * 3));
  }
}

/** Ring of the picture (radius r, width w) pushed outwards by `by` px. */
function bend(g: G, x: number, y: number, r: number, w: number, by: number): void {
  if (by <= 0.5) return;
  const c = g.canvas, n = 4;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < n; i++) {
    const a = r + (w * i) / n, b = a + w / n, k = 1 + (by * Math.sin(((i + 0.5) / n) * Math.PI)) / b;
    g.save();
    g.beginPath(); g.arc(x, y, b, 0, Math.PI * 2); g.arc(x, y, a, 0, Math.PI * 2, true); g.clip();
    g.translate(x, y); g.scale(k, k); g.translate(-x, -y);
    g.drawImage(c, 0, 0);
    g.restore();
  }
  g.strokeStyle = 'rgba(180,140,255,0.45)'; g.lineWidth = 1;
  g.beginPath(); g.arc(x, y, r + w / 2, 0, Math.PI * 2); g.stroke();
  g.restore();
}

/** Small container: ribs, corner posts, a stencil bar. Much smaller than the ones of the harbour. */
function box(g: G, x: number, y: number, w: number, h: number, id: number): void {
  const teal = Math.round(id) % 3 === 0, b = teal ? ['#2f6470', '#1d4450', '#63a3ad'] : ['#6e4a36', '#4b3126', '#b27c58'];
  F(g, INK, x - 1, y - 1, w + 2, h + 2); F(g, b[0], x, y, w, h);
  for (let i = 5; i < w - 5; i += 5) { F(g, b[1], x + i, y + 5, 2, h - 10); F(g, b[2], x + i - 1, y + 5, 1, h - 10); }
  F(g, b[2], x, y, w, 1); F(g, b[1], x, y + 3, w, 1); F(g, b[1], x, y + h - 4, w, 4); F(g, b[2], x, y + h - 5, w, 1);
  for (const q of [x, x + w - 4]) { F(g, b[1], q, y, 4, h); F(g, '#c3d3dd', q, y, 4, 3); F(g, '#7d8f9c', q, y + h - 3, 4, 3); }
  F(g, '#d9d3c0', x + w / 2 - 7, y + h / 2 - 3, 14, 5); F(g, b[1], x + w / 2 - 5, y + h / 2 - 1, 10, 1);
}

function platform(g: G, x: number, y: number, w: number, ceil: number): void {
  for (const q of [x + 5, x + w - 7]) { line(g, INK, q, ceil, q, y, 3); line(g, '#5a7691', q + 1, ceil, q + 1, y); for (let yy = ceil + 8; yy < y; yy += 10) F(g, '#2a4058', q, yy, 3, 2); }
  F(g, INK, x - 1, y - 1, w + 2, 11); F(g, '#3a566f', x, y, w, 9); F(g, '#c6e4ea', x, y, w, 1); F(g, '#6f92b0', x, y + 1, w, 2); F(g, '#1c3250', x, y + 7, w, 2);
  for (let i = 4; i < w - 4; i += 9) { F(g, '#1c3250', x + i, y + 4, 5, 2); }
  hazard(g, x, y + 3, 7, 4, 6); hazard(g, x + w - 7, y + 3, 7, 4, 6);
  for (let i = 0; i < 4; i++) { line(g, '#22384f', x + 8 + i * ((w - 16) / 4), y + 10, x + 8 + (i + 1) * ((w - 16) / 4), y + 15); }
  F(g, '#22384f', x + 8, y + 15, w - 16, 1);
}

/** One torn piece of a steel platform, 2r across. */
function shard(r: number): HTMLCanvasElement {
  const n = r * 2 + 4, c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d')!, m = n / 2;
  const edge = (a: number): number => r * (0.72 + 0.28 * hash(Math.floor(((a + Math.PI) / (Math.PI * 2)) * 7), r));
  for (const pass of [0, 1]) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = x + 0.5 - m, dy = (y + 0.5 - m) * 1.18, d = Math.hypot(dx, dy), e = edge(Math.atan2(dy, dx));
    if (!pass) { if (d <= e + 1.5) F(g, INK, x, y, 1, 1); continue; }
    if (d > e) continue;
    const rib = (x + r) % 7 === 0, lit = d > e - 2 && dy < 0, dark = d > e - 2 && dy > 0;
    F(g, lit ? '#d3e2ec' : dark ? '#26394c' : rib ? '#33495e' : (x + y * 2) % 11 === 0 ? '#7f95ab' : '#5b7288', x, y, 1, 1);
  }
  hazard(g, m - r * 0.5, m - 2, r, 4, 6);
  return c;
}

/** Torn steel along the edge of ceiling (upper half) and floor (lower half). */
function brokenEdge(w: number): HTMLCanvasElement {
  const H = 26, c = document.createElement('canvas');
  c.width = w; c.height = H * 2;
  const g = c.getContext('2d')!;
  for (let x = 0; x < w; x++) {
    const n = Math.floor(x / 9), t = (x % 9) / 9, a = hash(n, 1), b = hash(n + 1, 1), d = Math.round((a + (b - a) * t) * 11 + hash(Math.floor(x / 31), 4) * 7);
    F(g, INK, x, 0, 1, d + 2); F(g, '#1b2d41', x, 0, 1, d); F(g, '#6f92b0', x, d, 1, 1);
    const f = Math.round((b + (a - b) * t) * 8 + 3);
    F(g, INK, x, H * 2 - f - 2, 1, f + 2); F(g, '#1b2d41', x, H * 2 - f, 1, f); F(g, '#7d9ab3', x, H * 2 - f - 1, 1, 1);
  }
  const bars = Math.round(w / 46);
  for (let i = 0; i < bars; i++) { // bent bars, hanging and standing out
    const x = 20 + i * (w / bars) + hash(i, 9) * 14, l = 8 + hash(i, 2) * 14, s = (hash(i, 5) - 0.5) * 12;
    line(g, INK, x, 0, x + s, l, 4); line(g, '#8ea6bd', x + 1, 0, x + s + 1, l);
    line(g, INK, x + 9, H * 2, x + 9 + s, H * 2 - l, 4); line(g, '#8ea6bd', x + 10, H * 2, x + 10 + s, H * 2 - l);
  }
  return c;
}

/** Steel structure on the back wall: girders, a gallery, cable drums and the big ventilator of the control plant. */
function backWall(r: BossRoom): HTMLCanvasElement {
  const w = r.x1 - r.x0 + 4, h = r.floor - r.ceil, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!, D = '#0a1420', S = '#13233a', L = '#1e3550', E = '#2f4e6c';
  g.fillStyle = 'rgba(6,11,22,0.55)'; g.fillRect(0, 0, w, h);
  const wide = Math.ceil(w / 53);
  for (let i = 0; i <= wide; i++) for (let j = 0; j * 46 < h; j++) { F(g, D, i * 53, j * 46, 1, 46); F(g, D, i * 53, j * 46, 53, 1); F(g, '#101d2f', i * 53 + 3, j * 46 + 3, 2, 2); }
  // ducts to both sides of the ventilator, and a smaller one at the end of each
  const cx = w / 2, cy = 112;
  F(g, D, 118, cy - 17, w - 236, 34); F(g, S, 118, cy - 16, w - 236, 32); F(g, E, 118, cy - 16, w - 236, 1); F(g, L, 118, cy + 8, w - 236, 1);
  for (let x = 130; x < w - 124; x += 38) F(g, L, x, cy - 18, 5, 36);
  for (const x of [150, w - 150]) {
    for (const [q, col] of [[41, D], [39, E], [37, S], [32, '#060c16']] as const) { g.fillStyle = col; g.beginPath(); g.arc(x, cy, q, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.5; for (let k = 5; k < 31; k++) F(g, k % 2 ? S : '#0f1c2e', x + Math.cos(a + k * 0.01) * k - 3, cy + Math.sin(a + k * 0.01) * k - 3, 6, 6); }
    for (const [q, col] of [[8, D], [6, L], [3, E]] as const) { g.fillStyle = col; g.beginPath(); g.arc(x, cy, q, 0, Math.PI * 2); g.fill(); }
  }
  // ventilator
  for (const [q, col] of [[66, D], [63, E], [60, S], [54, '#060c16']] as const) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, q, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; for (let k = 8; k < 53; k++) F(g, k % 2 ? S : '#0f1c2e', cx + Math.cos(a + k * 0.006) * k - 5, cy + Math.sin(a + k * 0.006) * k - 5, 10, 10); }
  for (const [q, col] of [[13, D], [11, L], [5, E]] as const) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, q, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 12; i++) F(g, '#4d6a86', cx + Math.cos((i * Math.PI) / 6) * 61.5 - 1, cy + Math.sin((i * Math.PI) / 6) * 61.5 - 1, 2, 2);
  // columns with cross bracing
  for (const x of [34, 204, w - 232, w - 62]) {
    F(g, D, x - 1, 0, 30, h); F(g, S, x, 0, 6, h); F(g, S, x + 22, 0, 6, h); F(g, E, x, 0, 1, h); F(g, E, x + 22, 0, 1, h);
    for (let y = 0; y < h; y += 40) { line(g, L, x + 6, y, x + 22, y + 40, 2); line(g, L, x + 22, y, x + 6, y + 40, 2); F(g, S, x, y, 28, 4); F(g, E, x, y, 28, 1); }
  }
  // gallery along the back, its rail and brackets
  const gy = h - 96;
  F(g, D, 0, gy - 1, w, 9); F(g, S, 0, gy, w, 7); F(g, E, 0, gy, w, 1);
  for (let x = 8; x < w; x += 24) { F(g, L, x, gy - 20, 2, 20); line(g, S, x, gy + 7, x + 10, gy + 18, 2); }
  F(g, L, 0, gy - 21, w, 2); F(g, S, 0, gy - 11, w, 1);
  // pipes under the ceiling and switch boxes near the floor
  for (const [y, k] of [[8, 7], [17, 4]] as const) { F(g, D, 0, y - 1, w, k + 2); F(g, S, 0, y, w, k); F(g, E, 0, y + 1, w, 1); for (let x = 26; x < w; x += 74) { F(g, L, x, y - 2, 6, k + 4); } }
  g.save(); g.translate(0, h - 320); // (their places count from a room 320 high)
  for (const x of [84, 116, 262, w - 288, w - 132, w - 100]) { F(g, D, x - 1, 262, 26, 36); F(g, S, x, 263, 24, 34); F(g, L, x + 2, 265, 20, 1); F(g, '#0c1826', x + 4, 270, 16, 9); F(g, '#2c8f92', x + 6, 273, 7, 1); F(g, '#2c8f92', x + 6, 276, 4, 1); F(g, '#7a3340', x + 16, 274, 2, 2); line(g, D, x + 11, 298, x + 11, 320, 3); }
  g.restore();
  // skirting with worn stripes
  F(g, D, 0, h - 14, w, 14); F(g, '#101d2f', 0, h - 13, w, 12);
  for (let x = 0; x < w; x += 58) { g.globalAlpha = 0.35; hazard(g, x, h - 9, 22, 4, 8); g.globalAlpha = 1; }
  return c;
}
