import atlas from '../../../assets/characters/stage03/foundry_props.json';
import type { GameWorld } from '../../core/GameWorld';
import { FURNACE as D, SCRAP } from '../../enemies/FurnaceData';
import type { FurnaceRoom, LavaBlade } from '../../gimmicks/FurnaceRoom';
import { readySheet } from '../StageArt';
import { F, cone, glow, hash, hazard, line, mod, type G } from '../cheonhang/HarborDraw';
import { cel, fh, foot, fw, put, puffs, sparks } from './FoundryDraw';
import { flame } from './FurnaceSprite';

const W = 624, H = 336, CX = 312, MOUTH = { x: CX, y: 182, r: 47 } as const;
/** Troughs of the metal behind the floor: y of their surface. */
const TROUGH = 292;

/**
 * AREA 07 중앙 용광로 (최종보스 명세 11, 17.3): the room of FURNACE. Everything here is behind the floor she walks on, and darker
 * than the two who fight; nothing of it hurts. What stands still is painted once. `heat` of the room lights it.
 */
export class FurnaceArena {
  private still: HTMLCanvasElement | null = null;
  constructor(private w: GameWorld) {}

  private get room(): FurnaceRoom | null { return this.w.gimmicks.furnace; }
  private seen(r: FurnaceRoom): boolean { const c = this.w.camera; return r.x0 < c.x + c.viewW && r.x1 > c.x && r.ceil < c.y + c.viewH && r.floor > c.y; }

  /** After the walls and the floor, before the machines and the actors. */
  drawBack(g: G, t: number): void {
    const r = this.room;
    if (!r || !this.seen(r)) return;
    if (!this.still && readySheet(atlas.src)) this.still = paint();
    g.save();
    g.translate(Math.round(r.x0), Math.round(r.ceil));
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    if (this.still) { g.drawImage(this.still, 0, 0); this.live(g, r, t); }
    g.restore();
    this.truss(g, r, t);
    for (const s of r.scorches) { // where the hammer has been: still red for a while
      const k = Math.max(0, 1 - s.t / 3.5), a = Math.min(1, k * 1.4);
      if (s.wall) { const d = s.x > r.cx ? 1 : -1; F(g, '#0c0605', s.x - (d > 0 ? 4 : 0), s.y - 26, 4, 52); if (a > 0) { g.globalAlpha = a; F(g, '#ff7a1e', s.x - (d > 0 ? 3 : 0), s.y - 20, 3, 40); F(g, '#ffe27a', s.x - (d > 0 ? 2 : 0), s.y - 9, 2, 18); g.globalAlpha = 1; } }
      else { F(g, '#0c0605', s.x - 20, s.y, 40, 3); F(g, '#0c0605', s.x - 12, s.y + 3, 24, 2); if (a > 0) { g.globalAlpha = a; F(g, '#ff7a1e', s.x - 16, s.y, 32, 2); F(g, '#ffe27a', s.x - 7, s.y, 14, 1); g.globalAlpha = 1; } }
    }
  }

  private live(g: G, r: FurnaceRoom, t: number): void {
    const heat = r.heat, hot = r.torn && r.stage !== 'calm', beat = 0.5 + 0.5 * Math.sin(t * 2.2);
    // the line of unfinished machines, high up at the back
    for (let i = 0; i < 6; i++) {
      const x = mod(i * 118 + t * 15, 708) - 42;
      if (x > 176 && x < 448) continue; // behind the furnace
      F(g, '#0a0605', x - 1, 34, 3, 16); put(g, `halfBot_${i % 3}`, x - fw('halfBot_0') / 2, 48, true); F(g, 'rgba(12,6,5,0.35)', x - 29, 48, 58, 105);
      if (mod(t * 0.7 + i * 0.37, 1) < 0.14) sparks(g, x + 12, 96, t, 6, 1.2, 0.8, 90, i);
    }
    for (const [x, y, d, big] of [[156, 252, 1, true], [468, 252, -1, true], [118, 281, -1.6, false], [506, 281, 1.6, false]] as const) cel(g, big ? 'gearBig' : 'gearSmall', t * 4 * d * (1 + heat), 6, x, y, true);
    // metal runs out of the furnace into the two troughs
    for (const d of [-1, 1]) {
      const x = CX + d * 74;
      for (let y = 236; y < TROUGH; y += 4) { const w = 7 + Math.sin(y * 0.3 - t * 9) * 1.5; F(g, '#c23a0c', x - w / 2 - 1, y, w + 2, 4); F(g, '#ff9a2e', x - w / 2 + 1, y, w - 2, 4); F(g, '#fff0b8', x - 1, y, 2, 4); }
      glow(g, x, TROUGH, 26, '255,130,40', 0.3, 4);
      const x0 = d < 0 ? 0 : CX + 66, w = CX - 66;
      F(g, '#8a2408', x0, TROUGH, w, 12); F(g, '#d8520e', x0, TROUGH, w, 5);
      for (let i = 0; i < 26; i++) { const u = mod(i * 23.7 + d * t * 34, w), l = 6 + (i % 4) * 5; F(g, i % 3 ? '#ff9a2e' : '#ffe27a', x0 + u, TROUGH + 1 + (i % 4) * 2, l, 1); F(g, '#4a1408', x0 + mod(u + 31, w), TROUGH + 6 + (i % 3) * 2, l, 1); }
    }
    // the mouth of the furnace: white in the middle when it is hot
    const { x, y } = MOUTH, q = MOUTH.r;
    glow(g, x, y, q * (2 + heat * 0.9), hot ? '255,70,20' : '255,110,36', 0.24 + heat * 0.34, 6);
    for (let k = 0; k < 7; k++) { const u = q * (1 - k * 0.14) + Math.sin(t * 3 + k) * 1.2; g.fillStyle = ['#4a0f06', '#84200a', '#c23a0c', '#ec6414', '#ff9a2e', heat > 0.55 ? '#ffd86a' : '#ffb44a', heat > 0.55 ? '#fffbe0' : '#ffd86a'][k]; g.beginPath(); g.arc(x, y + k * 1.6, Math.max(1, u), 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 11; i++) flame(g, x - 36 + i * 7.2, y + 30 - Math.abs(i - 5) * 3, 22 + heat * 34 + (i % 3) * 5, t * 0.8, i * 3 + 9, heat > 0.6);
    for (let i = -2; i <= 2; i++) { const h2 = Math.sqrt(q * q - (i * 17) ** 2); F(g, '#0c0605', x + i * 17 - 3, y - h2, 6, h2 * 2); F(g, '#5a2410', x + i * 17 - 2, y - h2, 1, h2 * 2); } // its grate
    // seams in the shell that let the light out
    g.globalAlpha = 0.35 + heat * 0.65;
    for (const [a, b, w] of [[-92, 118, 46], [48, 118, 40], [-98, 246, 40], [60, 246, 44]] as const) { F(g, '#ff7a1e', CX + a, b, w, 2); F(g, '#ffe27a', CX + a + 6, b, w - 16, 1); }
    g.globalAlpha = 1;
    if (heat > 0.5) for (const d of [-1, 1]) for (let i = 0; i < 3; i++) flame(g, CX + d * (68 + i * 8), 83 + i * 4, (heat - 0.35) * 56, t, i + d * 4 + 8);
    // lamps, steam, chains, embers
    for (const lx of [58, 566]) { const a = 0.35 + 0.65 * (hot ? beat : 0.5 + 0.5 * Math.sin(t * 1.3 + lx)); glow(g, lx, 27, 36, '255,40,30', 0.32 * a, 4); F(g, '#5a120c', lx - 5, 22, 10, 9); F(g, a > 0.6 ? '#ff8a7a' : '#c8281c', lx - 4, 23, 8, 6); }
    puffs(g, 204, 236, t, 74, '190,160,150', 0.13, 7, 9, 10); puffs(g, 420, 236, t + 1.7, 74, '190,160,150', 0.13, 7, 9, -10);
    for (const [cx, len] of [[34, 92], [92, 148], [236, 40], [388, 46], [534, 136], [596, 84]] as const) { const s = Math.sin(t * 0.9 + cx) * 2.4; for (let i = 0; i < len; i += 5) F(g, i % 10 ? '#3a2a24' : '#6b4e40', cx + (s * i) / len, i, i % 10 ? 1 : 3, 4); F(g, '#8a6450', cx + s - 3, len, 7, 4); F(g, '#8a6450', cx + s - 3, len + 4, 2, 5); }
    for (let i = 0; i < 22 + heat * 26; i++) { const k = mod(t * (0.1 + hash(i, 3) * 0.12) + hash(i, 5), 1), ex = hash(i, 7) * W + Math.sin(t + i) * 10; g.globalAlpha = Math.sin(k * Math.PI) * 0.8; F(g, i % 4 ? '#ff8a3c' : '#ffe0a0', ex, H - 20 - k * 300, i % 5 ? 1 : 2, i % 5 ? 1 : 2); }
    g.globalAlpha = 1;
    if (hot) { F(g, `rgba(200,24,8,${(0.1 + 0.05 * beat).toFixed(3)})`, 0, 0, W, H); } // redder light
    if (heat > 0.36) F(g, `rgba(255,110,40,${((heat - 0.36) * 0.12).toFixed(3)})`, 0, 0, W, H);
    // a rail between the troughs and the floor: she walks in front of all this
    F(g, '#080404', 0, 303, W, 33); F(g, '#241612', 0, 304, W, 32); F(g, '#7a4a30', 0, 304, W, 1); F(g, '#3a241c', 0, 306, W, 2); F(g, 'rgba(255,110,40,0.22)', 0, 304, W, 2 + heat * 3);
    for (let i = 0; i < W; i += 39) { F(g, '#0c0605', i, 306, 2, 30); F(g, '#5a3a2c', i + 8, 312, 2, 2); F(g, '#5a3a2c', i + 30, 312, 2, 2); }
    hazard(g, 0, 328, W, 4, 16, '#4a3414', '#140d0b');
  }

  /** The steel under the ceiling: this is what holds the wire (its small lamps say so, as everywhere). */
  private truss(g: G, r: FurnaceRoom, t: number): void {
    const x0 = Math.round(r.x0), y = Math.round(r.ceil);
    F(g, '#0b0908', x0, y - 9, W, 9); F(g, '#3a4046', x0, y - 8, W, 7); F(g, '#7c868c', x0, y - 8, W, 1); F(g, '#1b1f22', x0, y - 2, W, 2);
    for (let i = 0; i < W; i += 26) { F(g, '#5e686f', x0 + i, y - 7, 3, 5); F(g, '#0d2f33', x0 + i + 9, y - 5, 12, 4); F(g, '#8ff0e6', x0 + i + 10, y - 4, 10, 2); F(g, '#e8fffb', x0 + i + 11, y - 4, 6, 1); }
    void t;
  }

  /** Over the actors, under the shots: blades of lava, scrap over a wall. */
  drawFront(g: G, t: number, alpha: number): void {
    const r = this.room;
    if (!r || !this.seen(r)) return;
    for (const v of r.blades) this.blade(g, v, v.prevX + (v.x - v.prevX) * alpha, t);
    this.scrap(g, r, t, alpha);
  }

  /**
   * A cut in the air: long, thin to both ends, white-yellow in the middle. It leans as it was struck (down: the point ahead lies
   * low; up: high) and is never drawn smaller than it hurts.
   */
  private blade(g: G, v: LavaBlade, x: number, t: number): void {
    const { w, h } = D.barrage.blade, L = w / 2 + 8, lean = v.n % 2 === 0 ? 1 : -1, grow = Math.min(1, 0.45 + v.t * 7);
    glow(g, x, v.y, 52, '255,110,30', 0.34, 4);
    for (let i = 0; i < 16; i++) { // embers it leaves behind
      const u = mod(t * 2.6 + hash(i, v.n + 3), 1), px = x - v.dir * (L * 0.5 + u * 74), py = v.y + (hash(i, 9) - 0.5) * h * 1.3 - lean * 4 + u * u * 16;
      g.globalAlpha = 1 - u; F(g, u < 0.3 ? '#ffe27a' : u < 0.65 ? '#ff8c1e' : '#c22e0a', px, py, i % 3 ? 2 : 3, i % 3 ? 2 : 3);
    }
    g.globalAlpha = 1;
    // back edge and belly of the arc: at `u` from its tail (-1) to its point (1)
    for (const [col, k, cut] of [['#7a1406', 1.16, 0], ['#d8380c', 1, 0], ['#ff7a1e', 0.76, 0.05], ['#ffc23a', 0.5, 0.12], ['#fff8d8', 0.24, 0.2]] as const) {
      for (let px = -L; px <= L; px += 2) {
        const u = px / L, a = Math.abs(u); if (a > 1 - cut) continue;
        const fat = Math.sqrt(1 - a * a) * (0.62 + 0.38 * (u + 1) / 2) * (h / 2 + 3) * k * grow, bow = (u * u - 0.35) * 9 * lean + u * 3 * lean, rip = Math.sin(t * 46 + px * 0.4) * (k > 0.9 ? 1.3 : 0.5);
        if (fat < 0.7) continue;
        F(g, col, x + v.dir * px - 1, v.y + bow * 0.5 - fat + rip, 2, fat * 2);
      }
    }
    for (let i = 0; i < 5; i++) { const px = -L + 6 + i * 15 + Math.sin(t * 30 + i) * 3; F(g, i % 2 ? '#ff7a1e' : '#d8380c', x + v.dir * px, v.y - lean * (h / 2 + 1 + (i % 3) * 2), 9 - i, 2); } // torn edge
  }

  private scrap(g: G, r: FurnaceRoom, t: number, alpha: number): void {
    for (const q of r.scrap) {
      const x = q.x, top = r.ceil;
      if (q.wait > 0) { // it shakes in its hold, and a mark shows where it is going to fall
        const k = 1 - Math.min(1, q.wait / SCRAP.warn), j = Math.round(Math.sin(t * 70 + q.look * 2) * (0.5 + k * 1.6));
        g.globalAlpha = 0.09 + 0.13 * k; F(g, '#ff5a1e', x - SCRAP.w / 2, top, SCRAP.w, r.floor - top);
        g.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(t * 22)); F(g, '#ffb03a', x - 1, top + 26, 3, 9); F(g, '#ffb03a', x - 1, top + 38, 3, 3);
        F(g, '#ff7a1e', x - 9, r.floor - 2, 18, 2);
        g.globalAlpha = 1; piece(g, x + j, top + 5 + k * 3, q.look, 0);
        continue;
      }
      const y = q.prevY + (q.y - q.prevY) * alpha;
      for (let i = 1; i < 5; i++) { g.globalAlpha = 0.34 - i * 0.07; F(g, i % 2 ? '#ff8c3c' : '#8f97a6', x - 7 + (i % 2) * 4, y - 12 - i * 9, 8, 8); }
      g.globalAlpha = 1;
      piece(g, x, y, q.look, q.t * (q.look % 2 ? 9 : -9));
    }
  }

  /** The way out behind her, once she is dead. */
}

/** One piece of scrap, about its middle: a plate with bolts, a gear, a bent girder, a cracked casing. Its edge is lit. */
function piece(g: G, x: number, y: number, look: number, turn: number): void {
  g.save(); g.translate(Math.round(x), Math.round(y)); g.rotate(Math.round(turn / 0.3927) * 0.3927);
  const P = (c: string, a: number, b: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(a, b, w, h); };
  if (look === 1) { for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * 0.785); P('#120c0c', -12, -4, 24, 8); P('#6a6f7a', -11, -3, 22, 6); g.restore(); } P('#120c0c', -8, -8, 16, 16); P('#8f97a6', -7, -7, 14, 14); P('#4a4e58', -5, -5, 10, 10); P('#ff8c3c', -2, -2, 4, 4); }
  else if (look === 2) { P('#120c0c', -13, -8, 26, 16); P('#5e636e', -12, -7, 24, 4); P('#5e636e', -12, 3, 24, 4); P('#3a3d46', -4, -3, 8, 6); P('#aab0bc', -12, -7, 24, 1); P('#ff8c3c', 9, -7, 3, 3); }
  else if (look === 3) { P('#120c0c', -11, -10, 22, 20); P('#7a4a30', -10, -9, 20, 18); P('#a8683c', -10, -9, 20, 3); P('#1c1210', -4, -4, 9, 8); P('#ff7a1e', -2, -2, 5, 4); P('#d0a070', -9, -8, 5, 1); }
  else { P('#120c0c', -12, -9, 24, 18); P('#6a6f7a', -11, -8, 22, 16); P('#aab0bc', -11, -8, 22, 2); P('#3a3d46', -11, 5, 22, 3); for (const a of [-8, 5]) for (const b of [-4, 2]) P('#1c1c22', a, b, 3, 3); P('#ff8c3c', 7, -8, 4, 2); }
  g.restore();
}

/** What stands still, once. */
function paint(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  g.imageSmoothingEnabled = false;
  for (let y = 0; y < H; y += 4) { const k = y / H; F(g, `rgb(${Math.round(20 + k * 26)},${Math.round(12 + k * 9)},${Math.round(12 + k * 4)})`, 0, y, W, 4); }
  // plates of the back wall
  for (let y = 8; y < 300; y += 48) for (let x = (y / 48) % 2 ? -32 : 0; x < W; x += 64) { F(g, 'rgba(6,3,3,0.55)', x, y, 64, 1); F(g, 'rgba(6,3,3,0.55)', x, y, 1, 48); F(g, 'rgba(255,170,110,0.05)', x + 1, y + 1, 62, 1); for (const o of [5, 57]) F(g, 'rgba(150,96,70,0.28)', x + o, y + 5, 2, 2); if (hash(x, y) > 0.72) F(g, 'rgba(110,44,20,0.16)', x + 8 + hash(y, x) * 30, y + 6, 6, 34); }
  // two high openings on the halls behind
  for (const x of [20, 464]) {
    F(g, '#0a0605', x, 42, 140, 122); F(g, '#2a120a', x + 4, 46, 132, 114);
    for (let i = 0; i < 114; i += 6) F(g, `rgba(255,96,30,${(0.02 + i * 0.0013).toFixed(3)})`, x + 4, 46 + i, 132, 6);
    for (let i = 0; i < 5; i++) { const h = 24 + hash(i, x) * 50; F(g, '#160a07', x + 8 + i * 26, 160 - h, 18, h); }
    F(g, '#0c0706', x + 46, 42, 3, 122); F(g, '#0c0706', x + 92, 42, 3, 122); F(g, '#4a2f24', x, 42, 140, 1); F(g, '#4a2f24', x, 163, 140, 2);
    F(g, '#0a0605', x - 12, 34, 164, 4); F(g, '#5a4034', x - 12, 34, 164, 1); // the rail of the line
  }
  // catwalks with their stairs
  for (const [x, w] of [[0, 178], [446, 178]] as const) { F(g, '#080504', x, 170, w, 9); F(g, '#33241e', x, 171, w, 7); F(g, '#7a5844', x, 171, w, 1); for (let i = 6; i < w; i += 22) { F(g, '#2a1c17', x + i, 150, 2, 21); F(g, '#1a110e', x + i + 6, 173, 10, 3); } F(g, '#4a3428', x, 150, w, 2); F(g, '#33241e', x, 160, w, 1); }
  put(g, 'stairs', 0, 190, true); g.save(); g.translate(W, 190); g.scale(-1, 1); put(g, 'stairs', 0, 0, true); g.restore();
  foot(g, 'vessel', 40, 303, true); foot(g, 'vessel', 584, 303, true);
  put(g, 'ladle', 446, 58, true); line(g, '#4a3428', 498, 0, 498, 60, 2); put(g, 'ladle', 76, 58, true); line(g, '#4a3428', 128, 0, 128, 60, 2);
  // columns
  for (const x of [4, 176, 432, 604]) { F(g, '#080404', x - 1, 0, 18, 304); F(g, '#2c1f1b', x, 0, 16, 304); F(g, '#5c4338', x, 0, 2, 304); F(g, '#150d0b', x + 12, 0, 4, 304); for (let y = 14; y < 300; y += 22) { F(g, '#6b4e40', x + 5, y, 2, 2); F(g, '#6b4e40', x + 10, y, 2, 2); } }
  // pipes over the furnace
  for (const [x, w] of [[CX - 60, 26], [CX + 34, 26], [CX - 16, 32]] as const) { F(g, '#080404', x - 1, 0, w + 2, 74); for (let i = 0; i < w; i++) { const k = Math.sin((i / w) * Math.PI) * (i < w / 2 ? 1 : 0.6); F(g, `rgb(${Math.round(24 + k * 52)},${Math.round(17 + k * 34)},${Math.round(15 + k * 26)})`, x + i, 0, 1, 74); } for (let y = 16; y < 70; y += 26) { F(g, '#080404', x - 4, y, w + 8, 8); F(g, '#54403a', x - 3, y + 1, w + 6, 6); F(g, '#8a6a58', x - 3, y + 1, w + 6, 1); } }
  for (const d of [-1, 1]) { const x = d < 0 ? 176 : CX + 100; F(g, '#080404', x, 92, 36, 18); F(g, '#3a2a24', x, 93, 36, 16); F(g, '#7a5a4a', x, 94, 36, 2); }
  // the furnace: a shell 230 wide, lit from the inside
  const shell = (y: number): number => (y < 98 ? 62 + (y - 70) * 1.75 : y < 236 ? 111 + Math.sin(((y - 98) / 138) * Math.PI) * 7 : 111 - (y - 236) * 0.42);
  for (let y = 70; y < 304; y++) { const r = shell(y); F(g, '#070404', CX - r - 2, y, r * 2 + 4, 1); for (let i = -r; i < r; i += 3) { const u = i / r, k = Math.max(0, Math.cos(u * 1.35 + 0.35)) ** 1.4; F(g, `rgb(${Math.round(20 + k * 46)},${Math.round(12 + k * 27)},${Math.round(11 + k * 21)})`, CX + i, y, 3, 1); } }
  for (const y of [98, 128, 236, 262, 288]) { const r = shell(y) + 4; F(g, '#070404', CX - r, y - 1, r * 2, 10); F(g, '#4b3a34', CX - r + 1, y, r * 2 - 2, 8); F(g, '#8a6a58', CX - r + 1, y, r * 2 - 2, 1); F(g, '#241814', CX - r + 1, y + 6, r * 2 - 2, 2); for (let x = -r + 8; x < r; x += 15) { F(g, '#0c0706', CX + x, y + 3, 3, 3); F(g, '#a8866e', CX + x, y + 3, 2, 1); } }
  { const { x, y, r } = MOUTH; for (const [q, col] of [[r + 14, '#070404'], [r + 13, '#4b3a34'], [r + 9, '#6e564a'], [r + 5, '#2a1c17'], [r + 1, '#070404']] as const) { g.fillStyle = col; g.beginPath(); g.arc(x, y, q, 0, Math.PI * 2); g.fill(); } for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; F(g, '#0c0706', x + Math.cos(a) * (r + 9) - 2, y + Math.sin(a) * (r + 9) - 2, 5, 5); F(g, '#a8866e', x + Math.cos(a) * (r + 9) - 1, y + Math.sin(a) * (r + 9) - 1, 2, 2); } }
  for (const d of [-1, 1]) { F(g, '#070404', CX + d * 74 - 11, 224, 22, 14); F(g, '#54403a', CX + d * 74 - 10, 225, 20, 11); F(g, '#8a6a58', CX + d * 74 - 10, 225, 20, 1); }
  for (const x of [58, 566]) { F(g, '#0c0706', x - 7, 14, 14, 9); F(g, '#4b3a34', x - 6, 15, 12, 7); cone(g, x, 31, 6, 48, 120, '255,60,40', 0.05, 4); }
  // away from the fight: everything a shade darker towards the floor level where the two stand
  F(g, 'rgba(8,4,4,0.26)', 0, 170, W, H - 170); F(g, 'rgba(8,4,4,0.12)', 0, 0, W, 170);
  void fh;
  return c;
}
