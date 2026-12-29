import { HideoutArt } from './HideoutArt';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { Solid } from '../physics/Collision';
import type { Prop, StageData } from '../stages/StageData';

/**
 * Widow's hideout look (오프닝·튜토리얼 명세 2): a back-alley warehouse, modern
 * and industrial, dark navy / grey / purple with pink and orange light. All of
 * it is drawn in code (no external images): parallax back wall with high
 * windows onto the city, steel columns, hanging lamps that flicker, dust, and
 * the living-area furniture. No collision lives here; solids come from the stage.
 */
const C = {
  bgTop: '#0b0a14', bgBottom: '#1a1424',
  wallFar: '#14121f', wallFarLine: '#1b1829', column: '#1e1b2b', columnLight: '#29253a',
  wallNear: '#191626', brick: '#1f1b2d', brickLine: '#16131f',
  floor: '#262230', floorTop: '#3a3448', floorLine: '#1c1926', floorStripe: '#4a3a3a',
  steel: '#2e2b3c', steelLight: '#454057', steelDark: '#1a1824',
  container: '#3a2d4a', containerLight: '#4f3f63', containerDark: '#271e33',
  wood: '#5a4232', woodLight: '#715540', woodDark: '#3e2d22',
  pink: '#ff4fa8', pinkSoft: '#ff8cc6', orange: '#ff9a4a', orangeSoft: '#ffc27a',
};

export class HideoutRenderer {
  private t = 0;
  private lastNow = 0;
  private dust: { x: number; y: number; v: number; s: number }[] = [];

  private readonly baseArt?: HideoutArt;
  constructor(private stage: StageData) {
    if (stage.id === 'hideoutBase') this.baseArt = new HideoutArt(stage);
    let s = 7;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 46; i++) this.dust.push({ x: rnd() * VIEW_W, y: rnd() * VIEW_H, v: 3 + rnd() * 6, s: rnd() < 0.2 ? 2 : 1 });
  }

  private hash(x: number, y: number): number {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  /** Soft light cone: a trapezoid with a vertical alpha fade (no visible steps). */
  private cone(g: CanvasRenderingContext2D, x: number, y: number, topHalf: number, botHalf: number, h: number, color: string, alpha: number): void {
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - topHalf, y); g.lineTo(x + topHalf, y); g.lineTo(x + botHalf, y + h); g.lineTo(x - botHalf, y + h);
    g.closePath();
    g.fill();
    g.restore();
  }

  /** Flicker 0..1 for a lamp (mostly on, short dips). */
  private flicker(seed: number): number {
    const f = Math.floor(this.t * 12 + seed * 31);
    const h = this.hash(f, seed);
    return h > 0.96 ? 0.25 : h > 0.92 ? 0.7 : 1;
  }

  // ------------------------------------------------------------------ screen-space back layers

  drawBackground(g: CanvasRenderingContext2D, camX: number, camY: number): void {
    // real time, not drawn frames: on a 120/144Hz screen per-frame steps ran the flicker and dust 2-2.4x fast
    const now = performance.now() / 1000;
    this.t += this.lastNow ? Math.min(0.1, Math.max(0, now - this.lastNow)) : 1 / 60;
    this.lastNow = now;
    // The opaque home layer fills the room. Keep a solid clear outside its bounds.
    if (this.baseArt) {
      g.fillStyle = C.bgTop;
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      return;
    }
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, C.bgTop);
    grad.addColorStop(1, C.bgBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    // far wall (parallax 0.25): panels, high window strip onto the city
    const k = 0.25, off = camX * k, yo = Math.round(-camY * 0.25);
    const pw = 96;
    for (let i = Math.floor(off / pw) - 1; i < Math.floor(off / pw) + VIEW_W / pw + 2; i++) {
      const x = Math.round(i * pw - off);
      g.fillStyle = C.wallFar; g.fillRect(x, 0, pw, VIEW_H);
      g.fillStyle = C.wallFarLine; g.fillRect(x, 0, 1, VIEW_H);
      // window band with city lights (pink / orange) behind wire glass
      const wy = 96 + yo;
      g.fillStyle = '#100d1c'; g.fillRect(x + 10, wy, pw - 20, 34);
      for (let j = 0; j < 9; j++) {
        const lx = x + 12 + Math.floor(this.hash(i, j) * (pw - 26)), ly = wy + 4 + Math.floor(this.hash(j, i) * 26);
        const on = this.hash(i + Math.floor(this.t * 0.5), j) > 0.15;
        g.fillStyle = this.hash(i * 3, j) > 0.55 ? (on ? '#7a3a5e' : '#3a2234') : (on ? '#80553a' : '#3a2a22');
        g.fillRect(lx, ly, 2, 2);
      }
      g.fillStyle = '#2a2638';
      for (let gx = x + 10; gx < x + pw - 10; gx += 12) g.fillRect(gx, wy, 1, 34);
      g.fillRect(x + 10, wy + 17, pw - 20, 1);
    }
    // steel columns + girder (parallax 0.45)
    const k2 = 0.45, off2 = camX * k2, yo2 = Math.round(-camY * 0.4);
    const cw = 220;
    for (let i = Math.floor(off2 / cw) - 1; i < Math.floor(off2 / cw) + VIEW_W / cw + 2; i++) {
      const x = Math.round(i * cw - off2);
      g.fillStyle = C.column; g.fillRect(x, 0, 14, VIEW_H);
      g.fillStyle = C.columnLight; g.fillRect(x + 2, 0, 1, VIEW_H);
      for (let ry = 20 + yo2 % 24; ry < VIEW_H; ry += 24) { g.fillStyle = '#25223a'; g.fillRect(x + 4, ry, 6, 1); }
      // cross bracing
      g.fillStyle = '#1a1726';
      for (let s = 0; s < cw - 14; s += 2) g.fillRect(x + 14 + s, 44 + yo2 + Math.round(s * 0.28), 2, 1);
    }
    g.fillStyle = '#1c1a2a'; g.fillRect(0, 40 + yo2, VIEW_W, 5);
    g.fillStyle = '#26233a'; g.fillRect(0, 40 + yo2, VIEW_W, 1);
  }

  // ------------------------------------------------------------------ world-space back wall + props

  drawMarkers(g: CanvasRenderingContext2D): void {
    const st = this.stage;
    // near back wall: brick band above the floor, behind everything
    const floorY = st.zones[0].spawn.y;
    if (this.baseArt) {
      this.baseArt.draw(g, this.t, (ctx, p) => this.drawProp(ctx, p, floorY),
        ctx => { for (const s of st.solids) this.drawSolid(ctx, s); });
    } else {
      for (const p of st.props ?? []) this.drawProp(g, p, floorY);
    }
    // hanging lamps every 14 tiles with warm cones (flicker)
    for (let x = 120, i = 0; x < st.width - 60; x += 224, i++) this.drawHangingLamp(g, x, i);
  }

  private drawHangingLamp(g: CanvasRenderingContext2D, x: number, i: number): void {
    const top = 80, y = 150 + (i % 2) * 12;
    g.fillStyle = '#2a2738';
    g.fillRect(x, top, 1, y - top);
    g.fillStyle = '#3a364a'; g.fillRect(x - 7, y, 15, 4);
    g.fillStyle = '#4a4560'; g.fillRect(x - 5, y - 2, 11, 2);
    const f = this.flicker(i + 1);
    const warm = i % 3 === 1 ? C.pinkSoft : C.orangeSoft;
    g.fillStyle = warm; g.globalAlpha = f; g.fillRect(x - 3, y + 4, 7, 1); g.globalAlpha = 1;
    // light cone
    this.cone(g, x, y + 5, 6, 80, 300, i % 3 === 1 ? C.pink : C.orange, 0.09 * f);
  }

  private drawProp(g: CanvasRenderingContext2D, p: Prop, floorY: number): void {
    const x = Math.round(p.x), y = Math.round(p.y);
    const R = (c: string, rx: number, ry: number, rw: number, rh: number) => { g.fillStyle = c; g.fillRect(x + rx, y + ry, rw, rh); };
    switch (p.kind) {
      case 'window': {
        // tall back-wall window onto the alley, city glow behind
        R('#141122', -40, -230, 80, 120);
        const glow = g.createLinearGradient(0, y - 230, 0, y - 110);
        glow.addColorStop(0, '#2a1830'); glow.addColorStop(1, '#4a2a3a');
        g.fillStyle = glow; g.fillRect(x - 36, y - 226, 72, 112);
        for (let j = 0; j < 14; j++) {
          const lx = -34 + Math.floor(this.hash(p.x, j) * 66), ly = -200 + Math.floor(this.hash(j, p.x) * 80);
          R(this.hash(j, 3) > 0.5 ? '#ff8cc6' : '#ffb070', lx, ly, 2, 2);
        }
        R('#2b2738', -40, -172, 80, 2); R('#2b2738', -1, -230, 2, 120);
        R('#3a3550', -42, -232, 84, 2); R('#3a3550', -42, -112, 84, 3);
        // light falling in
        this.cone(g, x, y - 110, 40, 64, 110, C.pinkSoft, 0.06);
        break;
      }
      case 'locker':
        R(C.steelDark, -14, -70, 28, 70); R(C.steel, -13, -69, 26, 68);
        R(C.steelDark, -1, -69, 1, 68);
        for (let i = 0; i < 4; i++) { R(C.steelDark, -10, -64 + i * 3, 7, 1); R(C.steelDark, 3, -64 + i * 3, 7, 1); }
        R('#8a8aa0', -4, -38, 2, 5); R('#8a8aa0', 2, -38, 2, 5);
        break;
      case 'coatRack':
        R('#2a2230', -1, -88, 2, 88); R('#2a2230', -8, -2, 16, 2); R('#3a3040', -6, -88, 12, 2);
        // long dark coat hanging (no personal items)
        R('#231f2e', -7, -84, 13, 46); R('#2c2738', -6, -84, 4, 46); R('#1a1622', 0, -60, 1, 22);
        break;
      case 'bed':
        // camp cot
        R(C.steelDark, -34, -16, 68, 3); R(C.steelDark, -32, -13, 2, 13); R(C.steelDark, 30, -13, 2, 13);
        R('#4a4658', -33, -22, 66, 6); R('#57536a', -33, -22, 66, 1);
        R('#6a6078', -32, -27, 14, 6); // pillow
        R('#4a2a40', -16, -24, 48, 6); R('#5e3450', -16, -24, 48, 1); // blanket
        break;
      case 'lamp': {
        const f = this.flicker(9);
        R('#2a2532', -1, -74, 2, 72); R('#2a2532', -6, -2, 12, 2);
        R('#5a3a2e', -9, -84, 18, 10); R('#6e4a38', -9, -84, 18, 1);
        g.globalAlpha = f; R(C.orangeSoft, -7, -74, 14, 1); g.globalAlpha = 1;
        this.cone(g, x, y - 73, 8, 40, 73, C.orange, 0.14 * f);
        break;
      }
      case 'board': {
        // research board: three crossed-out organisations, a fourth file (identity not decided: blank)
        const bx = -56, by = -150;
        R('#3a2a22', bx - 2, by - 2, 116, 64); R('#6a5038', bx, by, 112, 60);
        for (let i = 0; i < 40; i++) R('#5e4632', bx + Math.floor(this.hash(i, 7) * 110), by + Math.floor(this.hash(7, i) * 58), 1, 1);
        const photo = (px: number, py: number, crossed: boolean) => {
          R('#d8d0c4', px, py, 18, 16); R('#3a3448', px + 2, py + 2, 14, 10);
          R('#5a5068', px + 4, py + 6, 4, 6); R('#5a5068', px + 9, py + 4, 5, 8); // building silhouettes
          R('#c03030', px + 8, py - 1, 2, 2); // pin
          if (crossed) for (let d = 0; d < 16; d++) { R('#d02838', px + 1 + d, py + d, 2, 1); R('#d02838', px + 16 - d, py + d, 2, 1); }
        };
        photo(bx + 6, by + 6, true); photo(bx + 32, by + 10, true); photo(bx + 58, by + 5, true);
        // the 4th file: a folder, no name or logo
        R('#b8945a', bx + 84, by + 8, 22, 18); R('#a07e48', bx + 84, by + 8, 9, 3); R('#e8e0d0', bx + 87, by + 13, 16, 1); R('#e8e0d0', bx + 87, by + 16, 12, 1);
        R('#c03030', bx + 94, by + 7, 2, 2);
        // pink threads between the pins
        g.fillStyle = C.pink;
        const line = (x0: number, y0: number, x1: number, y1: number) => {
          const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
          for (let i = 0; i <= n; i += 1) g.fillRect(x + Math.round(x0 + (x1 - x0) * i / n), y + Math.round(y0 + (y1 - y0) * i / n), 1, 1);
        };
        line(bx + 15, by + 6, bx + 41, by + 10); line(bx + 41, by + 10, bx + 67, by + 5); line(bx + 67, by + 5, bx + 95, by + 8);
        // notes
        R('#e8d890', bx + 10, by + 34, 12, 10); R('#e8d890', bx + 40, by + 38, 12, 10); R('#e8d890', bx + 76, by + 36, 12, 10);
        R('#a09060', bx + 12, by + 37, 8, 1); R('#a09060', bx + 42, by + 41, 8, 1); R('#a09060', bx + 78, by + 39, 8, 1);
        break;
      }
      case 'desk':
        R(C.woodDark, -30, -30, 60, 4); R(C.wood, -30, -31, 60, 1);
        R(C.woodDark, -28, -26, 3, 26); R(C.woodDark, 25, -26, 3, 26); R(C.woodDark, 12, -26, 13, 16);
        R('#e8e0d0', -20, -34, 12, 3); R('#d8d0c0', -18, -35, 10, 1); // papers
        R('#1a1a24', -2, -40, 14, 9); R('#3a5a7a', -1, -39, 12, 7); // laptop
        g.globalAlpha = 0.08 + 0.02 * Math.sin(this.t * 3); R('#6aa0d0', -4, -44, 18, 14); g.globalAlpha = 1;
        // chair
        R('#2a2532', 30, -22, 14, 3); R('#2a2532', 41, -40, 3, 18); R('#2a2532', 32, -19, 2, 19); R('#2a2532', 40, -19, 2, 19);
        break;
      case 'sofa':
        R('#3a2630', -36, -24, 72, 16); R('#4a3040', -36, -24, 72, 2);
        R('#33212b', -38, -30, 8, 22); R('#33212b', 30, -30, 8, 22);
        R('#2a1a22', -34, -8, 4, 8); R('#2a1a22', 30, -8, 4, 8);
        R('#563848', -20, -20, 4, 3); R('#563848', 8, -18, 5, 2); // worn spots
        break;
      case 'shelf':
        R(C.steelDark, -22, -96, 2, 96); R(C.steelDark, 20, -96, 2, 96);
        for (const sy of [-94, -64, -34]) R(C.steel, -22, sy, 44, 3);
        R('#4a3a2e', -18, -76, 14, 12); R('#5a4636', -2, -78, 16, 14); R('#3e4a52', -16, -48, 10, 14); R('#4a3a2e', 0, -46, 18, 12);
        break;
      case 'crates':
        R(C.woodDark, -26, -30, 30, 30); R(C.wood, -25, -29, 28, 28); R(C.woodDark, -25, -16, 28, 2); R(C.woodDark, -12, -29, 2, 28);
        R(C.woodDark, 6, -22, 22, 22); R(C.woodLight, 7, -21, 20, 20); R(C.woodDark, 7, -12, 20, 2);
        R(C.woodDark, -18, -50, 22, 20); R(C.wood, -17, -49, 20, 18); R(C.woodDark, -17, -41, 20, 2);
        break;
      case 'mat':
        R('#2a2440', -40, -2, 80, 2); R('#3a2c52', -38, -2, 76, 1);
        break;
      case 'pipe':
        R('#24212f', -4, -floorY + 80, 8, floorY - 80); R('#33304a', -3, -floorY + 80, 2, floorY - 80);
        for (let yy = -floorY + 100; yy < 0; yy += 60) R('#3a364e', -6, yy, 12, 3);
        break;
      case 'door': {
        R('#1a1822', -30, -112, 60, 112); R('#2e2a3a', -26, -108, 52, 108);
        R('#3a3548', -26, -108, 52, 2);
        for (let yy = -100; yy < -4; yy += 8) R('#26222f', -24, yy, 48, 1);
        R('#8a8aa0', 18, -56, 3, 8);
        // exit light above the door
        const f = this.flicker(4);
        R('#2a1a20', -12, -126, 24, 9);
        g.globalAlpha = f; R(C.pink, -10, -124, 20, 5); g.globalAlpha = 1;
        this.cone(g, x, y - 118, 12, 40, 118, C.pink, 0.12 * f);
        break;
      }
      case 'sign':
        break;
    }
  }

  // ------------------------------------------------------------------ terrain

  drawTerrain(g: CanvasRenderingContext2D, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    if (this.baseArt) return; // Cached with the room, before the player.
    for (const s of this.stage.solids) {
      if (s.x > camX + viewW || s.x + s.w < camX || s.y > camY + viewH || s.y + s.h < camY) continue;
      this.drawSolid(g, s);
    }
  }

  private drawSolid(g: CanvasRenderingContext2D, s: Solid): void {
    const F = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const st = this.stage;
    const isRoof = s.y === 0 && s.w > 200;
    const isBoundary = s.y === 0 && s.w <= 40;
    const isFloor = s.h >= 64 && s.w > 200 && !isRoof && !isBoundary;
    if (s.oneWay) {
      // steel mezzanine grating
      F(C.steelDark, s.x, s.y, s.w, s.h); F(C.steelLight, s.x, s.y, s.w, 1);
      for (let x = s.x + 2; x < s.x + s.w; x += 6) F(C.steel, x, s.y + 2, 3, 2);
      F(C.steelDark, s.x + 4, s.y + s.h, 2, st.zones[0].spawn.y - s.y - s.h); F(C.steelDark, s.x + s.w - 6, s.y + s.h, 2, st.zones[0].spawn.y - s.y - s.h);
      return;
    }
    if (isRoof) {
      F('#0d0b14', s.x, s.y, s.w, s.h); F(C.steelDark, s.x, s.y + s.h - 6, s.w, 6); F(C.steel, s.x, s.y + s.h - 6, s.w, 1);
      for (let x = s.x - (s.x % 64); x < s.x + s.w; x += 64) F(C.steelDark, x, s.y + s.h, 4, 10); // truss drops
      return;
    }
    if (isBoundary && s.x > 0 && st.id === 'hideoutBase') { this.drawEndWall(g, s); return; }
    if (isBoundary) { F('#0d0b14', s.x, s.y, s.w, s.h); F(C.steelDark, s.x + (s.x === 0 ? s.w - 2 : 0), s.y, 2, s.h); return; }
    if (isFloor) {
      F(C.floor, s.x, s.y, s.w, s.h);
      F(C.floorTop, s.x, s.y, s.w, 2);
      F(C.floorLine, s.x, s.y + 2, s.w, 1);
      for (let x = s.x - (s.x % 48); x < s.x + s.w; x += 48) if (x >= s.x) F(C.floorLine, x, s.y + 3, 1, 12);
      // hazard stripes at pit edges
      for (let i = 0; i < 4; i++) { F(C.floorStripe, s.x + i * 6, s.y, 3, 2); F(C.floorStripe, s.x + s.w - 3 - i * 6, s.y, 3, 2); }
      return;
    }
    // tall stack = shipping containers; low = crates; ledge = loading dock
    if (s.h >= 160) {
      for (let y = s.y; y < s.y + s.h; y += 56) {
        const h = Math.min(56, s.y + s.h - y);
        F(C.containerDark, s.x, y, s.w, h); F(C.container, s.x + 1, y + 1, s.w - 2, h - 2); F(C.containerLight, s.x + 1, y + 1, s.w - 2, 1);
        for (let x = s.x + 4; x < s.x + s.w - 3; x += 5) F(C.containerDark, x, y + 4, 1, h - 8);
      }
      return;
    }
    if (s.h <= 56) {
      F(C.woodDark, s.x, s.y, s.w, s.h); F(C.wood, s.x + 1, s.y + 1, s.w - 2, s.h - 2); F(C.woodLight, s.x + 1, s.y + 1, s.w - 2, 1);
      for (let x = s.x; x < s.x + s.w; x += 24) { F(C.woodDark, x, s.y, 1, s.h); for (let d = 0; d < Math.min(24, s.h); d++) F(C.woodDark, x + d, s.y + d * s.h / 24, 1, 1); }
      return;
    }
    F(C.steelDark, s.x, s.y, s.w, s.h); F(C.steel, s.x + 1, s.y + 1, s.w - 2, s.h - 2); F(C.steelLight, s.x, s.y, s.w, 1);
    for (let i = 0; i < s.w; i += 8) F('#4a3a3a', s.x + i, s.y + 2, 4, 2);
  }

  /** Home base: the wall that closes the room where the training ground began (same bricks and steel as the hideout). */
  private drawEndWall(g: CanvasRenderingContext2D, s: Solid): void {
    const F = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    F(C.brickLine, s.x, s.y, s.w, s.h);
    for (let y = s.y, row = 0; y < s.y + s.h; y += 8, row++) {
      for (let x = s.x + 10 - (row % 2) * 8; x < s.x + s.w; x += 16) {
        const x0 = Math.max(x, s.x + 10), x1 = Math.min(x + 15, s.x + s.w);
        if (x1 > x0) F(this.hash(x, row) > 0.8 ? C.steelDark : '#262134', x0, y, x1 - x0, 7);
      }
    }
    // steel column on the room side, riveted like the ones in the back
    F(C.steelDark, s.x, s.y, 10, s.h); F(C.steel, s.x + 1, s.y, 7, s.h); F(C.steelLight, s.x + 1, s.y, 1, s.h);
    for (let y = s.y + 12; y < s.y + s.h; y += 24) F(C.steelLight, s.x + 4, y, 2, 2);
    // foot plate on the floor line
    const fy = this.stage.zones[0].spawn.y;
    F(C.steelDark, s.x - 2, fy - 6, 13, 6); F(C.steelLight, s.x - 2, fy - 6, 13, 1);
  }

  // ------------------------------------------------------------------ screen-space overlay

  /** Dust motes and a soft vignette, over the world and under the HUD. */
  drawOverlay(g: CanvasRenderingContext2D, camX: number): void {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (const d of this.dust) {
      const x = ((d.x - camX * 0.6 + Math.sin(this.t * 0.4 + d.y) * 6) % VIEW_W + VIEW_W) % VIEW_W;
      const y = ((d.y + this.t * d.v) % VIEW_H + VIEW_H) % VIEW_H;
      g.fillStyle = d.s > 1 ? 'rgba(255,200,170,0.22)' : 'rgba(230,210,240,0.16)';
      g.fillRect(Math.round(x), Math.round(y), d.s, d.s);
    }
    g.fillStyle = 'rgba(5,3,10,0.35)';
    g.fillRect(0, 0, VIEW_W, 6); g.fillRect(0, VIEW_H - 6, VIEW_W, 6);
    g.restore();
  }
}
