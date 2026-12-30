import rooms from '../../../assets/characters/stage02/rooms.json';
import type { Solid } from '../../physics/Collision';
import type { Prop, Room, StageData } from '../../stages/StageData';
import { FONT } from '../Fonts';
import { artVersion, sheet } from '../StageArt';
import { F, blit, glow, hasArt, hash, hazard, line, mod, type G } from './HarborDraw';
import { CELL_STEP, drawStaticProp, propBounds } from './HarborProps';

const CHUNK = 256, CELL = 4, N = CHUNK / CELL;
/** Cells looked at around a chunk: edges and depth come out the same on both sides of its border. */
const PAD = 14, S = N + PAD * 2;
/** Chunks kept (the whole map would be about a thousand). */
const KEEP = 56;

export interface Look {
  /** Material (rooms.json); none: a picture of its own or drawn below. */
  mat?: string;
  /** Top edge: highlight, second line, band. Side faces: light, band. Underside: light, band. */
  top: [string, string, string]; side: [string, string]; under: [string, string];
  /** Joints in the top band every this many px; warning stripes where the ground drops away. */
  joint?: number; drop?: boolean;
}
const steel: Look = { mat: 'girder', top: ['#cfe0ec', '#87a3bb', '#2f4a68'], side: ['#7f9bb5', '#243a55'], under: ['#6c88a3', '#1d3049'], joint: 32 };
const LOOKS: Record<string, Look> = {
  quay: { mat: 'quay', top: ['#c4d2dc', '#8496a5', '#3a4a59'], side: ['#72869a', '#2a3848'], under: ['#5f7488', '#1f2b38'], joint: 64, drop: true },
  dockBlock: { mat: 'quay', top: ['#c4d2dc', '#8496a5', '#3a4a59'], side: ['#8296a8', '#30404f'], under: ['#5f7488', '#1f2b38'], joint: 64, drop: true },
  warehouse: { mat: 'warehouse', top: ['#93a9ba', '#566c80', '#22324a'], side: ['#566c80', '#1a2940'], under: ['#45596e', '#16243a'] },
  shed: { mat: 'shed', top: ['#bfd0dd', '#7c93a7', '#2c3f55'], side: ['#768fa6', '#22344a'], under: ['#64809a', '#1c2c41'], joint: 64 },
  girder: steel,
  facility: { mat: 'facility', top: ['#b4dcda', '#6fa3a5', '#28505a'], side: ['#6a9da1', '#1d3d47'], under: ['#578a90', '#18323b'], joint: 32 },
  pipe: { mat: 'pipe', top: ['#b4dcda', '#6fa3a5', '#28505a'], side: ['#5f8f96', '#1b3a44'], under: ['#5f9298', '#1b3a44'] },
  hull: { mat: 'hull', top: ['#c8d5de', '#8899a8', '#35465a'], side: ['#8597a8', '#2a3a4d'], under: ['#6a7e92', '#1f2c3d'], joint: 96 },
  deck: { mat: 'deck', top: ['#c8d5de', '#8899a8', '#35465a'], side: ['#7c90a3', '#28384a'], under: ['#6a7e92', '#1f2c3d'], joint: 64, drop: true },
  bridge: { mat: 'hull', top: ['#c8d5de', '#8899a8', '#35465a'], side: ['#8597a8', '#2a3a4d'], under: ['#6a7e92', '#1f2c3d'] },
  bulk: { mat: 'bulk', top: ['#c0cfd9', '#8094a5', '#304252'], side: ['#74899b', '#253544'], under: ['#637a8e', '#1d2b39'], joint: 64 },
  machine: { mat: 'machine', top: ['#ccd8df', '#8fa1ae', '#3a4854'], side: ['#8496a3', '#2c3944'], under: ['#6a7d8a', '#232e38'] },
  cell: { mat: 'cell', top: ['#a2adb5', '#6b7780', '#2b343c'], side: ['#616e78', '#222a31'], under: ['#525f69', '#1b2228'] },
  /** The containers that shut the upper edge of the map (AT 파츠 명세 43): pictures of their own, edges and depth like any solid. */
  lid: { top: ['#c4d2dc', '#8496a5', '#2b3a4c'], side: ['#72869a', '#22303f'], under: ['#5f7488', '#1b2632'] },
  control: { mat: 'control', top: ['#c6e4ea', '#7d9ab3', '#25405f'], side: ['#6f92b0', '#1c3250'], under: ['#5f82a0', '#182b45'], joint: 64 },
};
/** What no thread holds on (명세 9): dull red weave instead of a clean steel edge. */
const SLICK = { base: '#1d1017', weave: '#6d2a3a', edge: '#93405399' };

const CLOSED = new Set(['box', 'shed', 'flooded', 'pipe', 'hold', 'engine', 'bilge', 'cells', 'control']);
const PAINTS: Record<number, string[]> = {
  288: ['navy', 'grey', 'teal', 'dark', 'rust', 'navy', 'pale', 'teal'], 256: ['teal', 'navy', 'grey', 'rust', 'navy'], 160: ['navy', 'teal', 'grey', 'rust'],
};

/** What a stage gives this class: its sheets, the looks of its solids, its standing props. */
export interface TerrainKit {
  rooms: Record<string, { src: string; w: number; h: number }>;
  materials: Record<string, number>;
  mat: { src: string; cols: number; size: number };
  looks: Record<string, Look>;
  /** Rooms with closed walls: darker towards the solids around them. */
  closed: ReadonlySet<string>;
  /** Eaves and corner posts: outline, body, light, shade. */
  caps: readonly [string, string, string, string, string, string];
  /** Grated walks: light, second line, body, bars, post. */
  walk: readonly [string, string, string, string, string];
  props(g: G, p: Prop): void;
  bounds(p: Prop): { x: number; y: number; w: number; h: number };
  /** Draws a solid without a material (true: done). */
  solid?(g: G, s: Solid, ax: number, ay: number): boolean;
}
const HARBOR: TerrainKit = { rooms: rooms.rooms, materials: rooms.materials, mat: rooms.mat, looks: LOOKS, closed: CLOSED, caps: ['#070b13', '#33475b', '#a9bfcf', '#1b2836', '#8ba1b4', '#2a3b4d'], walk: ['#d6e3ec', '#5d7891', '#20344b', '#7f9bb5', '#466583'], props: drawStaticProp, bounds: propBounds };

/**
 * Everything of the map that never moves, in cached 256 px chunks: back walls, standing props, then the
 * solids with their material, an edge on every open side and a shade that deepens with the distance from
 * the open, so what she can stand on, hang from or run into always reads first.
 */
export class HarborTerrain {
  private chunks = new Map<string, HTMLCanvasElement | null>();
  private spare: HTMLCanvasElement[] = [];
  private art = artVersion();
  private shade = document.createElement('canvas');
  private occ = new Uint8Array(S * S);
  private slick = new Uint8Array(S * S);
  private wall = new Uint8Array(S * S);
  private far = new Uint8Array(S * S);
  private skins: string[] = [];

  constructor(private stage: StageData, private kit: TerrainKit = HARBOR) {
    this.shade.width = this.shade.height = N;
    this.skins = [...new Set(stage.solids.map((s) => s.skin ?? ''))];
  }

  draw(g: G, camX: number, camY: number, viewW: number, viewH: number): void {
    const x0 = Math.floor(camX / CHUNK), x1 = Math.floor((camX + viewW) / CHUNK), y0 = Math.floor(camY / CHUNK), y1 = Math.floor((camY + viewH) / CHUNK);
    if (this.art !== artVersion()) { this.art = artVersion(); this.chunks.clear(); } // a sheet came late: paint again
    let built = false;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!this.chunks.has(`${x},${y}`)) built = true;
      const c = this.at(x, y);
      if (c) g.drawImage(c, x * CHUNK, y * CHUNK);
    }
    if (built) return; // else one chunk of the ring around the screen, before it is needed
    for (let y = y0 - 1; y <= y1 + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) if (!this.chunks.has(`${x},${y}`)) { this.at(x, y); return; }
  }

  private at(x: number, y: number): HTMLCanvasElement | null {
    const key = `${x},${y}`;
    let c = this.chunks.get(key);
    if (c !== undefined) { this.chunks.delete(key); this.chunks.set(key, c); return c; }
    c = this.build(x * CHUNK, y * CHUNK);
    this.chunks.set(key, c);
    if (this.chunks.size > KEEP) {
      const [old, canvas] = this.chunks.entries().next().value!;
      this.chunks.delete(old);
      if (canvas) this.spare.push(canvas);
    }
    return c;
  }

  private build(ax: number, ay: number): HTMLCanvasElement | null {
    const hit = (r: { x: number; y: number; w: number; h: number }, m = 0): boolean => r.x < ax + CHUNK + m && r.x + r.w > ax - m && r.y < ay + CHUNK + m && r.y + r.h > ay - m;
    const inside = (this.stage.rooms ?? []).filter((r) => hit(r)), props = (this.stage.props ?? []).filter((p) => hit(this.kit.bounds(p)));
    const solids = this.stage.solids.filter((s) => hit(s, PAD * CELL));
    if (!inside.length && !props.length && !solids.some((s) => hit(s, 12))) return null;
    const c = this.spare.pop() ?? document.createElement('canvas');
    c.width = c.height = CHUNK; // also clears it
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.translate(-ax, -ay);
    for (const r of inside) this.room(g, r, ax, ay);
    for (const p of props) this.kit.props(g, p);
    this.fields(solids, inside, ax, ay);
    for (const s of solids) if (hit(s, 12)) this.solid(g, s, ax, ay);
    this.depth(g, ax, ay);
    this.edges(g, ax, ay);
    for (const s of solids) if (s.oneWay && hit(s, 12)) this.catwalk(g, s);
    return c;
  }

  // ------------------------------------------------------------------ back walls

  private room(g: G, r: Room, ax: number, ay: number): void {
    const x0 = Math.max(r.x, ax), x1 = Math.min(r.x + r.w, ax + CHUNK), y0 = Math.max(r.y, ay), y1 = Math.min(r.y + r.h, ay + CHUNK);
    const art = this.kit.rooms[r.theme], im = sheet(art.src);
    g.clearRect(x0, y0, x1 - x0, y1 - y0);
    if (r.theme === 'truss') F(g, 'rgba(6,11,22,0.34)', x0, y0, x1 - x0, y1 - y0); // the harbour stays behind the structure
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    for (let n = 0, top = r.y + r.h - art.h; ; n++, top -= art.h) {
      if (top < y1 && top + art.h > y0) {
        for (let x = x0 - mod(x0 + n * 176, art.w); x < x1; x += art.w) g.drawImage(im, x, top);
        if (r.theme === 'truss' && n) F(g, `rgba(6,11,22,${Math.min(0.3, n * 0.08)})`, x0, top, x1 - x0, art.h);
      }
      if (top <= y0) break;
    }
    if (r.theme === 'cells') { // numbered from the way in
      g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = '#aeb9c2';
      for (let i = 0, x = r.x + mod(-r.x, CELL_STEP) - CELL_STEP; x < r.x + r.w; i++, x += CELL_STEP) if (x + 64 > r.x) g.fillText(String(i).padStart(2, '0'), x + 64, r.y + r.h - art.h + 73);
      g.textBaseline = 'alphabetic';
    }
    g.restore();
  }

  // ------------------------------------------------------------------ fields

  /** What is where around the chunk (4 px cells), and how far each cell is from the other kind (chamfer, in half cells). */
  private fields(solids: Solid[], inside: Room[], ax: number, ay: number): void {
    const { occ, slick, wall, far } = this, ox = ax - PAD * CELL, oy = ay - PAD * CELL;
    occ.fill(0); slick.fill(0); wall.fill(0);
    const fill = (r: { x: number; y: number; w: number; h: number }, put: (i: number) => void): void => {
      const x0 = Math.max(0, Math.round((r.x - ox) / CELL)), x1 = Math.min(S, Math.round((r.x + r.w - ox) / CELL)), y0 = Math.max(0, Math.round((r.y - oy) / CELL)), y1 = Math.min(S, Math.round((r.y + r.h - oy) / CELL));
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) put(y * S + x);
    };
    for (const r of inside) if (this.kit.closed.has(r.theme)) fill(r, (i) => { wall[i] = 1; });
    for (const s of solids) {
      if (s.oneWay) continue;
      const k = this.skins.indexOf(s.skin ?? '') + 1;
      fill(s, (i) => { occ[i] = k; slick[i] = s.noThread ? 1 : 0; });
    }
    for (let i = 0; i < S * S; i++) far[i] = 60;
    const near = (i: number, j: number, cost: number): void => { const d = (!occ[i] !== !occ[j]) ? 0 : far[j] + cost; if (d < far[i]) far[i] = d; };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x;
      if (x) near(i, i - 1, 2);
      if (y) { near(i, i - S, 2); if (x) near(i, i - S - 1, 3); if (x < S - 1) near(i, i - S + 1, 3); }
    }
    for (let y = S - 1; y >= 0; y--) for (let x = S - 1; x >= 0; x--) {
      const i = y * S + x;
      if (x < S - 1) near(i, i + 1, 2);
      if (y < S - 1) { near(i, i + S, 2); if (x) near(i, i + S - 1, 3); if (x < S - 1) near(i, i + S + 1, 3); }
    }
  }

  /** Solid ground gets darker away from the open; back walls get darker towards the solids around them. */
  private depth(g: G, ax: number, ay: number): void {
    const sg = this.shade.getContext('2d')!, d = sg.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y + PAD) * S + x + PAD, k = this.occ[i], f = this.far[i];
      let a = 0;
      if (k) { if (this.kit.looks[this.skins[k - 1]]) a = Math.min(0.62, Math.max(0, (f - 6) * 0.034)); }
      else if (this.wall[i]) a = Math.max(0, 0.46 - f * 0.055);
      const o = (y * N + x) * 4;
      d.data[o] = 4; d.data[o + 1] = 7; d.data[o + 2] = 14; d.data[o + 3] = Math.round(a * 255);
    }
    sg.putImageData(d, 0, 0);
    g.drawImage(this.shade, ax, ay, CHUNK, CHUNK);
  }

  // ------------------------------------------------------------------ solids

  private solid(g: G, s: Solid, ax: number, ay: number): void {
    if (s.oneWay) return;
    const look = this.kit.looks[s.skin ?? ''], x1 = s.x + s.w, y1 = s.y + s.h;
    if (look?.mat) {
      const x = Math.max(s.x, ax), y = Math.max(s.y, ay), w = Math.min(x1, ax + CHUNK) - x, h = Math.min(y1, ay + CHUNK) - y;
      if (w <= 0 || h <= 0) return;
      const id = this.kit.materials[look.mat], m = this.kit.mat;
      g.drawImage(sheet(m.src), (id % m.cols) * m.size + x - ax, Math.floor(id / m.cols) * m.size + y - ay, w, h, x, y, w, h);
      if (s.skin === 'bridge') this.bridge(g, s);
      return;
    }
    if (this.kit.solid?.(g, s, ax, ay)) return;
    switch (s.skin) {
      case 'half': blit(g, 'tarp', s.x, s.y); break;
      case 'truck': case 'cab': case 'barrier': case 'wreckSlab': case 'ventBlock': blit(g, s.skin, s.x, s.y); break;
      case 'stack':
        for (let y = s.y, n = 0; y < y1; y += 128, n++) {
          const list = PAINTS[s.w] ?? PAINTS[160], paint = list[(Math.floor(hash(s.x / 16, 5) * list.length) + n * 2) % list.length];
          if (y < ay + CHUNK && y + 128 > ay) blit(g, `box_${s.w}x128_${paint}`, s.x, y, 0, 0, s.w, Math.min(128, y1 - y));
        }
        break;
      case 'lid': { // rows of containers, each row shifted, from the lower edge up
        const wide = [288, 256, 160], span = wide[0] + wide[1] + wide[2];
        g.save(); g.beginPath(); g.rect(Math.max(s.x, ax), s.y, Math.min(x1, ax + CHUNK) - Math.max(s.x, ax), s.h); g.clip();
        for (let n = Math.max(0, Math.floor((y1 - ay - CHUNK) / 128)); y1 - n * 128 > ay; n++) {
          const y = y1 - (n + 1) * 128;
          for (let x = Math.floor((ax + n * 216) / span) * span - n * 216, i = 0; x < ax + CHUNK; x += wide[i % 3], i++) {
            const w = wide[i % 3], list = PAINTS[w];
            if (x + w > ax) blit(g, `box_${w}x128_${list[Math.floor(hash(x, y) * list.length)]}`, x, y);
          }
        }
        g.restore();
        break;
      }
      case 'hung': {
        const cx = s.x + s.w / 2, hy = s.y - 132;
        for (const x of [s.x + 5, x1 - 6]) line(g, '#0a0f18', x, s.y, cx + Math.sign(x - cx) * 6, hy + 34, 3);
        for (const x of [s.x + 6, x1 - 6]) line(g, '#8ea3b5', x, s.y, cx + Math.sign(x - cx) * 6, hy + 34);
        for (const x of [-6, 5]) line(g, '#5a6d80', cx + x, hy, cx + x, hy - 1400);
        blit(g, 'hookBlock', cx - 13, hy);
        blit(g, hasArt(`box_${s.w}x${s.h}_rust`) ? `box_${s.w}x${s.h}_rust` : `box_${s.w}x${s.h}_teal`, s.x, s.y);
        break;
      }
      case 'shell': {
        const tall = s.h > s.w;
        F(g, '#0a0f18', s.x, s.y, s.w, s.h); F(g, '#2c5f68', s.x + 1, s.y + 1, s.w - 2, s.h - 2);
        F(g, '#c3d3dd', s.x, s.y, s.w, 1); F(g, '#4c8b92', s.x + 1, s.y + 1, tall ? 1 : s.w - 2, tall ? s.h - 2 : 2);
        for (let i = 12; i < (tall ? s.h : s.w) - 8; i += 20) F(g, '#1b414a', s.x + (tall ? 3 : i), s.y + (tall ? i : 4), 3, 3);
        break;
      }
      case 'plate':
        if (s.noThread) { this.weave(g, s.x, s.y, s.w, s.h); F(g, SLICK.edge, s.x, s.y, s.w, 1); }
        else { hazard(g, s.x, s.y, s.w, s.h, 8); F(g, '#ffe79a', s.x, s.y, s.w, 1); }
        break;
      case 'anchor': this.post(g, s); break;
      case 'beam': this.beam(g, s); break;
      default: F(g, '#24344a', s.x, s.y, s.w, s.h);
    }
  }

  private weave(g: G, x: number, y: number, w: number, h: number): void {
    F(g, SLICK.base, x, y, w, h);
    g.fillStyle = SLICK.weave;
    for (let j = 0; j < h; j++) for (let i = -mod(x + y + j, 6); i < w; i += 6) { const a = Math.max(0, i), b = Math.min(w, i + 2); if (b > a) g.fillRect(x + a, y + j, b - a, 1); }
  }

  /** Steel post to wire to: ring lights up its sides (명세 40). */
  private post(g: G, s: Solid): void {
    F(g, '#0a0f18', s.x - 1, s.y - 1, s.w + 2, s.h + 1);
    F(g, '#33506e', s.x, s.y, s.w, s.h); F(g, '#6f91af', s.x, s.y, 3, s.h); F(g, '#1b2f47', s.x + s.w - 6, s.y, 6, s.h); F(g, '#dfeaf2', s.x, s.y, s.w, 1);
    for (let y = s.y + 8; y < s.y + s.h - 6; y += 18) {
      F(g, '#0f1d2e', s.x, y, s.w, 6); F(g, '#8ff0e6', s.x, y + 2, s.w, 2); F(g, '#e8fffb', s.x + 3, y + 2, s.w - 10, 1);
      glow(g, s.x, y + 3, 9, '120,240,228', 0.22, 3); glow(g, s.x + s.w, y + 3, 9, '120,240,228', 0.22, 3);
    }
  }

  /** Lit beam to hang from. */
  private beam(g: G, s: Solid): void {
    const { x, y, w, h } = s, b = y + h;
    F(g, '#0a0f18', x - 1, y - 1, w + 2, h + 2); F(g, '#2f4a68', x, y, w, h); F(g, '#dfeaf2', x, y, w, 1); F(g, '#7f9bb5', x, y + 1, w, 2);
    if (h > 30) for (let yy = y + 14; yy < b - 16; yy += 32) { F(g, '#1d3049', x + 4, yy, w - 8, 20); F(g, '#466583', x + 4, yy, w - 8, 1); }
    F(g, '#1b2f47', x, b - 9, w, 4);
    for (let xx = x + 3; xx < x + w - 2; xx += 12) F(g, '#7f9bb5', xx, b - 8, 2, 2);
    F(g, '#12313a', x, b - 5, w, 5);
  }

  /** Ship superstructure: rows of dark portholes and a lit wheelhouse line. */
  private bridge(g: G, s: Solid): void {
    for (let y = s.y + 60, n = 0; y < s.y + s.h - 120; y += 96, n++) {
      F(g, '#0b131f', s.x, y - 20, s.w, 3); F(g, '#31445a', s.x, y - 17, s.w, 1);
      for (let x = s.x + 26; x < s.x + s.w - 40; x += 74) {
        const lit = hash(x, y) > 0.72;
        F(g, '#0a111c', x - 1, y - 1, 36, 26); F(g, lit ? '#e6b06a' : '#16283b', x + 1, y + 1, 32, 22); F(g, lit ? '#ffe0a6' : '#2b4860', x + 1, y + 1, 32, 5); F(g, '#0a111c', x + 16, y + 1, 2, 22);
        if (lit) glow(g, x + 17, y + 12, 30, '255,190,110', 0.12, 4);
      }
    }
  }

  private catwalk(g: G, s: Solid): void {
    const [top, second, body, bar, post] = this.kit.walk;
    F(g, '#0a0f18', s.x, s.y - 1, s.w, 9); F(g, top, s.x, s.y, s.w, 1); F(g, second, s.x, s.y + 1, s.w, 2); F(g, body, s.x, s.y + 3, s.w, 4);
    for (let x = s.x + 3; x < s.x + s.w - 4; x += 7) F(g, bar, x, s.y + 3, 1, 4);
    for (const x of [s.x + 6, s.x + s.w - 10]) { F(g, '#0a0f18', x - 1, s.y + 8, 6, 9); F(g, post, x, s.y + 8, 4, 8); }
    hazard(g, s.x, s.y + 7, s.w, 2, 10);
  }

  // ------------------------------------------------------------------ edges

  private edges(g: G, ax: number, ay: number): void {
    const { occ, slick, skins } = this;
    const at = (x: number, y: number): number => occ[(y + PAD) * S + x + PAD];
    const isSlick = (x: number, y: number): boolean => slick[(y + PAD) * S + x + PAD] === 1;
    // runs along a row (or column) of cells of one look whose neighbour (nx, ny) is open
    const runs = (nx: number, ny: number, put: (look: Look, sl: boolean, a: number, b: number, line: number) => void): void => {
      const cell = (i: number, j: number): [number, number] => (ny ? [i, j] : [j, i]);
      for (let j = 0; j < N; j++) for (let i = 0; i < N;) {
        const [x, y] = cell(i, j), k = at(x, y);
        if (!k || at(x + nx, y + ny) || !this.kit.looks[skins[k - 1]]) { i++; continue; }
        const sl = isSlick(x, y);
        let e = i + 1;
        for (; e < N; e++) { const [u, v] = cell(e, j); if (at(u, v) !== k || at(u + nx, v + ny) || isSlick(u, v) !== sl) break; }
        put(this.kit.looks[skins[k - 1]], sl, i, e, j);
        i = e;
      }
    };
    // sides and undersides first: the lip she stands on lies over them
    for (const nx of [-1, 1] as const) runs(nx, 0, (l, sl, a, b, col) => {
      const y = ay + a * CELL, h = (b - a) * CELL, x = ax + col * CELL + (nx > 0 ? CELL : 0), at0 = (d: number, w: number): number => (nx > 0 ? x - d - w : x + d);
      if (sl) { this.weave(g, at0(0, 5), y, 5, h); F(g, SLICK.edge, at0(0, 1), y, 1, h); return; }
      F(g, l.side[1], at0(0, 5), y, 5, h); F(g, l.side[0], at0(0, 1), y, 1, h); F(g, 'rgba(3,6,12,0.5)', at0(5, 1), y, 1, h);
      for (let yy = y + mod(12 - y, 32); yy < y + h; yy += 32) F(g, l.side[0], at0(2, 2), yy, 2, 2);
    });
    runs(0, 1, (l, sl, a, b, row) => {
      const x = ax + a * CELL, w = (b - a) * CELL, y = ay + (row + 1) * CELL;
      if (sl) { this.weave(g, x, y - 6, w, 6); F(g, SLICK.edge, x, y - 1, w, 1); return; }
      F(g, l.under[1], x, y - 6, w, 6); F(g, l.under[0], x, y - 1, w, 1); F(g, 'rgba(3,6,12,0.5)', x, y - 7, w, 1);
      for (let xx = x + mod(10 - x, 24); xx < x + w - 1; xx += 24) F(g, l.under[0], xx, y - 4, 2, 2);
    });
    runs(0, -1, (l, _sl, a, b, row) => {
      const x = ax + a * CELL, w = (b - a) * CELL, y = ay + row * CELL;
      F(g, l.top[2], x, y, w, 7); F(g, l.top[0], x, y, w, 1); F(g, l.top[1], x, y + 1, w, 1); F(g, 'rgba(3,6,12,0.6)', x, y + 7, w, 2);
      if (l.joint) for (let xx = x + mod(-x, l.joint); xx < x + w; xx += l.joint) { F(g, 'rgba(3,6,12,0.55)', xx, y + 1, 1, 6); F(g, l.top[1], xx + 1, y + 3, 1, 3); }
    });
    this.drops(g, ax, ay);
    this.caps(g, ax, ay);
  }

  /** Eaves and corner posts where a back wall ends against the open air. */
  private caps(g: G, ax: number, ay: number): void {
    const { occ, wall } = this, [ink, body, lit, low, side, back] = this.kit.caps, open = (i: number): boolean => !occ[i] && !wall[i];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = (y + PAD) * S + x + PAD, px = ax + x * CELL, py = ay + y * CELL;
      if (occ[i] || !wall[i]) continue;
      if (open(i - S)) { F(g, ink, px, py - 1, CELL, 10); F(g, body, px, py, CELL, 8); F(g, lit, px, py, CELL, 1); F(g, low, px, py + 6, CELL, 2); }
      if (open(i - 1)) { F(g, ink, px - 1, py, 6, CELL); F(g, body, px, py, 4, CELL); F(g, side, px, py, 1, CELL); }
      if (open(i + 1)) { F(g, ink, px - 1, py, 6, CELL); F(g, back, px, py, 4, CELL); F(g, side, px + 3, py, 1, CELL); }
    }
  }

  /** Yellow stripes on the last 40 px before a drop. */
  private drops(g: G, ax: number, ay: number): void {
    const at = (x: number, y: number): number => (x < -PAD || y < -PAD || x >= N + PAD || y >= N + PAD ? 1 : this.occ[(y + PAD) * S + x + PAD]);
    for (let y = 0; y < N; y++) for (let x = -10; x < N + 10; x++) {
      const k = at(x, y);
      if (!k || at(x, y - 1) || !this.kit.looks[this.skins[k - 1]]?.drop) continue;
      for (const dir of [-1, 1] as const) {
        if (at(x + dir, y) || at(x + dir, y + 6)) continue;
        const px = ax + x * CELL + (dir > 0 ? CELL - 40 : 0);
        g.save(); g.beginPath(); g.rect(px, ay + y * CELL + 2, 40, 5); g.clip();
        hazard(g, px - mod(px, 12), ay + y * CELL + 2, 52, 5, 12);
        g.restore();
      }
    }
  }
}
