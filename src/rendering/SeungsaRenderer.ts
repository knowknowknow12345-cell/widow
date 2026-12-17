import { LabStaff } from './FacilityPeople';
import type { GameWorld } from '../core/GameWorld';
import type { Solid } from '../physics/Collision';
import type { Prop } from '../stages/StageData';
import { S1 } from '../stages/SeungsaStage';

/**
 * STAGE 01 — 승사전자(陞巳電子) environment, drawn in code as pixel art (no external images; every
 * function here is a placeholder that can be swapped for sprites later). Corporate colours: navy,
 * white, grey; teal for instruments, red only for warnings. Read-only.
 *
 * Called by LabRenderer for solids with a `skin`, for STAGE 01 prop kinds and for the back walls of
 * the new zones.
 */
const TILE = 16;
const T = (t: number) => t * TILE;

export const SEUNGSA = {
  navy: '#1b2a4a', navyDark: '#111b31', navyLight: '#2e4472', white: '#e6ecf2', grey: '#8a95a3', greyDark: '#4a5462',
  steel: '#2a3240', steelLight: '#4a5668', steelDark: '#161b24', teal: '#4fd6d0', tealSoft: '#9fe8e2', red: '#ff3a46', amber: '#e0b040',
};
const K = SEUNGSA;

/** Back wall rects [x0, x1, y0, y1] in tiles and their look. */
const BACK: [number, number, number, number, string][] = [
  [556, S1.office.x1, 4, S1.officeFloor, 'office'],
  [S1.production.x0, S1.production.x1, 4, S1.lowFloor, 'factory'],
  [S1.warehouse.x0, S1.warehouse.x1, 4, S1.lowFloor, 'warehouse'],
  [S1.power.x0, S1.power.x1, 4, S1.lowFloor, 'power'],
  [S1.research.x0, S1.research.x1, 4, S1.researchFloor, 'research'],
  [S1.hangar.x0, S1.hangar.x1 + 2, 1, S1.researchFloor, 'hangar'],
  [S1.executive.x0, S1.executive.x1 + 2, S1.executive.ceiling, S1.researchFloor, 'executive'],
  [S1.dataroom.x0, S1.dataroom.x1, S1.dataroom.ceiling, S1.researchFloor, 'dataroom'],
];

export class SeungsaRenderer {
  private staff = new LabStaff();
  t = 0;
  /** Story-driven light state (director): 'normal' | 'emergency' (red) | 'dim' (post-boss, data room). */
  lights: 'normal' | 'emergency' | 'dim' = 'emergency';
  /** Boss arena lights: 0 = normal, 1 = full alarm (intro / fight). */
  hangarAlarm = 0;

  constructor(private w: GameWorld) {}

  hash(x: number, y: number): number {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  private F(g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number): void {
    g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  /** Red emergency pulse 0..1 (same rhythm as the lab alarm). */
  pulse(): number { return this.lights === 'emergency' ? 0.5 + 0.5 * Math.sin(this.t * Math.PI * 2 * 0.9) : 0; }

  // ------------------------------------------------------------------ the company logo

  /**
   * 승사전자 mark: a hexagonal badge with a rising stepped chevron (陞 = to rise) over a coil (巳),
   * the hangul name and SEUNGSA ELECTRONICS. `scale` 1 ≈ 64 px wide. Navy on white or white on navy.
   */
  drawLogo(g: CanvasRenderingContext2D, cx: number, cy: number, scale = 1, onDark = true, withText = true): void {
    const s = scale, fg = onDark ? K.white : K.navy, bg = onDark ? K.navy : K.white;
    const P = (x: number, y: number, w: number, h: number, c = fg) => this.F(g, c, cx + x * s, cy + y * s, Math.max(1, w * s), Math.max(1, h * s));
    // hex badge
    g.fillStyle = bg;
    g.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g.lineTo(cx + Math.cos(a) * 13 * s, cy - 6 * s + Math.sin(a) * 13 * s); }
    g.closePath(); g.fill();
    g.strokeStyle = fg; g.lineWidth = Math.max(1, s); g.stroke();
    // rising steps
    P(-7, -4, 4, 2); P(-3, -7, 4, 2); P(1, -10, 4, 2); P(5, -13, 2, 6);
    // coil
    P(-6, 0, 12, 1); P(-6, 0, 1, 3); P(-6, 3, 10, 1); P(4, 3, 1, -3);
    if (!withText) return;
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.font = `${Math.max(8, Math.round(11 * s))}px Galmuri11, monospace`;
    g.fillText('승사전자', cx, cy + 20 * s);
    g.font = `${Math.max(6, Math.round(6 * s))}px monospace`;
    g.fillText('SEUNGSA ELECTRONICS', cx, cy + 28 * s);
  }

  // ------------------------------------------------------------------ back walls

  drawBack(g: CanvasRenderingContext2D, camX: number, viewW: number): void {
    for (const [x0, x1, y0, y1, look] of BACK) {
      if (T(x1) < camX - 40 || T(x0) > camX + viewW + 40) continue;
      this.drawWall(g, T(x0), T(x1), T(y0), T(y1), look);
    }
  }

  private drawWall(g: CanvasRenderingContext2D, x0: number, x1: number, y0: number, y1: number, look: string): void {
    const F = (c: string, x: number, y: number, w: number, h: number) => this.F(g, c, x, y, w, h);
    const W = x1 - x0, H = y1 - y0;
    switch (look) {
      case 'office': {
        F('#c9d2dc', x0, y0, W, H);
        for (let x = x0; x < x1; x += 48) { F('#d6dee6', x + 2, y0 + 2, 44, H - 40); F('#aeb9c5', x, y0, 1, H); }
        F(K.navy, x0, y1 - 46, W, 6); F(K.navyLight, x0, y1 - 46, W, 1); // corporate navy band
        F('#9aa6b4', x0, y1 - 10, W, 10);
        break;
      }
      case 'factory':
      case 'warehouse': {
        F(look === 'factory' ? '#1d2430' : '#1f2329', x0, y0, W, H);
        for (let x = x0; x < x1; x += 64) {
          F(look === 'factory' ? '#222a37' : '#252a31', x + 2, y0, 60, H);
          F('#151a22', x, y0, 2, H);
          for (let y = y0 + 40; y < y1; y += 80) F('#2b3441', x + 8, y, 46, 2); // girders
        }
        F(K.navy, x0, y0 + 120, W, 10); F('#e6ecf2', x0, y0 + 124, W, 1);
        F('#16191f', x0, y1 - 14, W, 14);
        break;
      }
      case 'power': {
        F('#141a24', x0, y0, W, H);
        for (let x = x0; x < x1; x += 40) { F('#18202c', x + 2, y0, 36, H); F('#0e131a', x, y0, 2, H); }
        // conduit bundles
        for (let k = 0; k < 4; k++) F(k % 2 ? '#222b38' : '#1b2330', x0, y0 + 60 + k * 7, W, 4);
        break;
      }
      case 'research': {
        F('#1a2330', x0, y0, W, H);
        for (let x = x0; x < x1; x += 56) { F('#202b3a', x + 2, y0 + 2, 52, H - 40); F('#121821', x, y0, 1, H); }
        F('#2a6f73', x0, y1 - 48, W, 2); F('#1b4648', x0, y1 - 46, W, 2);
        F('#121821', x0, y1 - 12, W, 12);
        break;
      }
      case 'hangar': {
        F('#181d25', x0, y0, W, H);
        for (let x = x0; x < x1; x += 96) {
          F('#1d232d', x + 4, y0, 88, H);
          // ribbed bulkhead
          for (let y = y0 + 20; y < y1 - 20; y += 24) F('#222a35', x + 8, y, 80, 3);
        }
        // hazard band
        for (let x = x0; x < x1; x += 16) F((x / 16) % 2 ? '#c8a020' : '#1b1b16', x, y1 - 30, 16, 6);
        this.drawLogo(g, x0 + W / 2, y0 + 80, 2.2, true, true);
        break;
      }
      case 'executive': {
        F('#1d2234', x0, y0, W, H);
        for (let x = x0; x < x1; x += 32) { F('#232a40', x + 2, y0 + 4, 28, H - 50); F('#151a28', x, y0, 1, H); }
        F('#3a2a1e', x0, y1 - 40, W, 30); F('#4a3626', x0, y1 - 40, W, 2); // wood wainscot
        F('#1a1410', x0, y1 - 10, W, 10);
        break;
      }
      case 'dataroom': {
        F('#0c111b', x0, y0, W, H);
        for (let x = x0; x < x1; x += 24) { F('#101725', x + 1, y0, 22, H); }
        F('#123040', x0, y0 + 8, W, 2);
        break;
      }
    }
    if (look === 'research') this.staff.draw(g, this.w, T(1078), y1);
    // emergency wash (not over the dim post-boss rooms)
    const a = this.pulse();
    if (a > 0 && look !== 'executive' && look !== 'dataroom') { g.fillStyle = `rgba(255,40,60,${0.04 + 0.06 * a})`; g.fillRect(x0, y0, W, H); }
    if (look === 'hangar' && this.hangarAlarm > 0) {
      const k = 0.5 + 0.5 * Math.sin(this.t * Math.PI * 2 * 1.3);
      g.fillStyle = `rgba(255,30,50,${this.hangarAlarm * (0.05 + 0.1 * k)})`; g.fillRect(x0, y0, W, H);
    }
  }

  // ------------------------------------------------------------------ terrain skins

  drawSolid(g: CanvasRenderingContext2D, s: Solid): void {
    const F = (c: string, x: number, y: number, w: number, h: number) => this.F(g, c, x, y, w, h);
    switch (s.skin) {
      case 'officeFloor':
      case 'execFloor': {
        const ex = s.skin === 'execFloor';
        F(ex ? '#2a2020' : '#3a4250', s.x, s.y, s.w, s.h);
        F(ex ? '#6a4a34' : '#9aa6b4', s.x, s.y, s.w, 2);
        F(ex ? '#3a2a20' : '#5a6472', s.x, s.y + 2, s.w, 3);
        for (let x = s.x; x < s.x + s.w; x += 32) F(ex ? '#24191a' : '#343c48', x, s.y + 5, 1, 8);
        for (let y = s.y + 28; y < s.y + s.h; y += 40) F('#1a1f28', s.x, y, s.w, 3);
        return;
      }
      case 'desk':
        // desk block (collision): top + drawers; office desk prop on it adds the PC
        F('#5a6472', s.x, s.y, s.w, s.h); F('#c9d2dc', s.x, s.y, s.w, 3); F('#3a4250', s.x + 4, s.y + 6, s.w - 8, s.h - 8);
        for (let i = 0; i < 3; i++) F('#8a95a3', s.x + s.w - 14, s.y + 8 + i * 7, 6, 1);
        return;
      case 'mezz':
        F('#4a5462', s.x, s.y, s.w, s.h); F('#e6ecf2', s.x, s.y, s.w, 2); F(K.navy, s.x, s.y + 2, s.w, 4);
        for (let x = s.x + 6; x < s.x + s.w; x += 12) F('#5a6472', x, s.y + 10, 2, s.h - 10);
        return;
      case 'factoryFloor':
      case 'hangarFloor':
      case 'powerFloor':
      case 'labFloor':
      case 'pitFloor': {
        const top = s.skin === 'hangarFloor' ? '#6a7484' : s.skin === 'labFloor' ? '#7fa0b0' : '#56667a';
        F('#232b38', s.x, s.y, s.w, s.h); F(top, s.x, s.y, s.w, 2); F('#151a22', s.x, s.y + 2, s.w, 2);
        for (let x = s.x; x < s.x + s.w; x += 24) F('#1a212b', x, s.y + 4, 1, 10);
        for (let y = s.y + 24; y < s.y + s.h; y += 40) F('#1a202a', s.x, y, s.w, 4);
        if (s.skin === 'factoryFloor') for (let x = s.x + 8; x < s.x + s.w; x += 64) F('#c8a020', x, s.y + 6, 10, 2);
        return;
      }
      case 'machine': {
        F('#2a3240', s.x, s.y, s.w, s.h); F('#4a5668', s.x, s.y, s.w, 1);
        F(K.navy, s.x + 4, s.y + 8, s.w - 8, s.h - 12); F(K.white, s.x + 8, s.y + 12, 30, 1);
        for (let i = 0; i < 5; i++) F(this.hash(i, Math.floor(this.t * 3)) > 0.5 ? K.teal : '#1d3a3c', s.x + s.w - 30 + i * 5, s.y + 14, 2, 2);
        return;
      }
      case 'beam': {
        F('#3a4250', s.x, s.y, s.w, s.h); F('#5a6472', s.x, s.y + s.h - 3, s.w, 1);
        for (let x = s.x; x < s.x + s.w; x += 16) { F('#2a3240', x, s.y + 4, 8, 4); }
        for (let x = s.x; x < s.x + s.w; x += 12) F((x / 12) % 2 ? '#c8a020' : '#1b1b16', x, s.y + s.h - 2, 12, 2);
        return;
      }
      case 'containers': {
        // stacked shipping containers (navy / grey / white)
        const cols = ['#24365c', '#5a6472', '#c9d2dc', '#2e4472'];
        for (let y = s.y, k = 0; y < s.y + s.h; y += 48, k++) {
          for (let x = s.x, j = 0; x < s.x + s.w; x += 96, j++) {
            const c = cols[(k + j) % cols.length], ww = Math.min(96, s.x + s.w - x), hh = Math.min(48, s.y + s.h - y);
            F(c, x, y, ww, hh); F('rgba(0,0,0,0.25)', x, y + hh - 2, ww, 2);
            for (let i = 6; i < ww - 2; i += 6) F('rgba(0,0,0,0.18)', x + i, y + 3, 1, hh - 6);
          }
        }
        F('#e6ecf2', s.x, s.y, s.w, 2);
        return;
      }
      case 'shelfBlock':
      case 'tower': {
        F('#1c2027', s.x, s.y, s.w, s.h);
        for (let y = s.y; y < s.y + s.h; y += 40) {
          F('#c8a020', s.x, y, s.w, 3); F('#3a4250', s.x, y + 3, s.w, 2);
          for (let x = s.x + 4; x < s.x + s.w - 12; x += 18) {
            const h = 14 + Math.floor(this.hash(x, y) * 18);
            F(this.hash(y, x) > 0.5 ? '#8a6a44' : '#6a7484', x, y + 40 - h, 14, h);
          }
        }
        F('#3a4250', s.x, s.y, 3, s.h); F('#3a4250', s.x + s.w - 3, s.y, 3, s.h);
        if (s.skin === 'tower') F('#e6ecf2', s.x, s.y, s.w, 2);
        return;
      }
      case 'powerCeiling':
      case 'powerBlock': {
        F('#1a222e', s.x, s.y, s.w, s.h); F('#3a4656', s.x, s.y, s.w, 1);
        for (let y = s.y + 10; y < s.y + s.h; y += 20) F('#222c3a', s.x, y, s.w, 6);
        if (s.skin === 'powerBlock') {
          F('#56667a', s.x, s.y, s.w, 2);
          // climbable wall face: rungs / ribs so it reads as a wall to climb
          for (let y = s.y + 8; y < s.y + s.h; y += 16) F('#4a5668', s.x, y, 3, 8);
        }
        return;
      }
      case 'hangarPlat': {
        F('#2a3240', s.x, s.y, s.w, s.h); F('#e6ecf2', s.x, s.y, s.w, 1);
        for (let x = s.x; x < s.x + s.w; x += 8) F((x / 8) % 2 ? '#c8a020' : '#1b1b16', x, s.y + 2, 8, 2);
        F('#1b2230', s.x + 6, s.y + s.h, 3, T(S1.hangar.platH) - s.h); F('#1b2230', s.x + s.w - 9, s.y + s.h, 3, T(S1.hangar.platH) - s.h);
        return;
      }
      case 'ceiling': {
        F('#1f2530', s.x, s.y, s.w, s.h); F('#323b4a', s.x, s.y + s.h - 3, s.w, 1); F('#0c1016', s.x, s.y + s.h - 2, s.w, 2);
        return;
      }
      case 'office':
      case 'wall':
      default: {
        F('#161b24', s.x, s.y, s.w, s.h); F('#2a3240', s.x + 1, s.y + 1, s.w - 2, s.h - 2); F('#4a5668', s.x, s.y, s.w, 1);
        for (let y = s.y + 16; y < s.y + s.h; y += 32) F('#161b24', s.x + 1, y, s.w - 2, 1);
        if (s.skin === 'office') F(K.navy, s.x, s.y + s.h - 6, s.w, 6);
      }
    }
  }

  // ------------------------------------------------------------------ props

  drawProp(g: CanvasRenderingContext2D, p: Prop): void {
    const x = Math.round(p.x), y = Math.round(p.y);
    const R = (c: string, rx: number, ry: number, rw: number, rh: number) => this.F(g, c, x + rx, y + ry, rw, rh);
    const t = this.t;
    switch (p.kind) {
      case 'logoSign':
        R(K.navyDark, -40, -30, 80, 66); R(K.navy, -38, -28, 76, 62);
        this.drawLogo(g, x, y, 1, true, true);
        break;
      case 'officeLight':
        R('#2a3240', -24, 0, 48, 3);
        R(this.lights === 'emergency' && this.hash(x, Math.floor(t * 8)) > 0.92 ? '#4a5462' : '#e6f2ff', -22, 3, 44, 2);
        break;
      case 'officeWindow': {
        const w = p.w ?? 300;
        R('#0b1220', -w / 2, -60, w, 70);
        for (let i = 0; i < 16; i++) {
          const bx = -w / 2 + Math.floor(this.hash(i, 3) * (w - 16)), bh = 20 + Math.floor(this.hash(3, i) * 40);
          R('#121b2c', bx, 10 - bh, 14, bh);
          if (this.hash(i, 9) > 0.4) R('#3d6f78', bx + 5, 14 - bh, 2, 2);
        }
        R('rgba(150,200,220,0.12)', -w / 2, -60, w, 70);
        for (let k = 0; k <= 6; k++) R('#8a95a3', -w / 2 + Math.round(k * w / 6) - 1, -62, 2, 74);
        R('#8a95a3', -w / 2, -62, w, 3); R('#8a95a3', -w / 2, 9, w, 3);
        break;
      }
      case 'brokenGlass': {
        const w = p.w ?? 100;
        for (let i = 0; i < 26; i++) R(`rgba(170,228,236,${0.4 + this.hash(i, 1) * 0.4})`, -w / 2 + Math.floor(this.hash(i, 7) * w), -1 - (i % 2), 1 + (i % 3 === 0 ? 1 : 0), 1);
        break;
      }
      case 'partition':
        R('#6a7484', -3, -44, 6, 44); R('#9aa6b4', -3, -44, 6, 2); R(K.navy, -2, -30, 4, 10);
        break;
      case 'officeDesk': {
        // PC on a desk top (the desk body is terrain or this prop)
        R('#14181f', -12, -24, 22, 16); R(this.lights === 'emergency' ? '#14303a' : '#1d4a5a', -10, -22, 18, 12);
        for (let k = 0; k < 5; k++) R(K.teal, -8, -20 + k * 2, 4 + Math.floor(this.hash(k, x) * 10), 1);
        R('#2a3240', -3, -8, 4, 8); R('#2a3240', -10, -2, 18, 2);
        R('#c9d2dc', 14, -3, 8, 3); // papers
        break;
      }
      case 'cabinetLow':
        R('#5a6472', -14, -30, 28, 30); R('#c9d2dc', -14, -30, 28, 2);
        for (let i = 0; i < 2; i++) R('#8a95a3', -4, -22 + i * 13, 8, 1);
        break;
      case 'plant':
        R('#3a4250', -6, -12, 12, 12); R('#2d5a3a', -8, -30, 6, 18); R('#3a7a48', -2, -36, 6, 24); R('#2d5a3a', 4, -26, 5, 14);
        break;
      case 'waterCooler':
        R('#c9d2dc', -8, -34, 16, 34); R('rgba(120,180,220,0.6)', -6, -50, 12, 16); R('#4a5462', -2, -20, 4, 3);
        break;
      case 'machine': {
        R('#1c222c', -40, -70, 80, 70); R('#2a3240', -38, -68, 76, 66); R(K.navy, -38, -68, 76, 10);
        R(K.white, -30, -64, 20, 2);
        R('#0c1018', -26, -50, 30, 18);
        for (let k = 0; k < 10; k++) R(this.hash(k, Math.floor(t * 4)) > 0.5 ? K.teal : '#1d3a3c', -24 + k * 3, -44, 2, 6);
        const a = t * 4; R('#4a5668', 14, -48, 16, 16); R('#8a95a3', 21 + Math.round(Math.cos(a) * 5), -41 + Math.round(Math.sin(a) * 5), 2, 2);
        break;
      }
      case 'beltSign': {
        R(K.navy, -12, -10, 24, 14);
        g.fillStyle = K.amber; g.font = '10px monospace'; g.textAlign = 'center';
        g.fillText(p.text ?? '▶', x, y + 1);
        break;
      }
      case 'pressFrame': {
        const w = p.w ?? 300;
        R('#2a3240', -w / 2, 0, 6, 8); R('#2a3240', w / 2 - 6, 0, 6, 8);
        break;
      }
      case 'warnSign':
      case 'voltSign': {
        R('#2a2a20', -1, -40, 2, 40);
        g.fillStyle = K.amber;
        g.beginPath(); g.moveTo(x, y - 54); g.lineTo(x + 10, y - 38); g.lineTo(x - 10, y - 38); g.closePath(); g.fill();
        g.fillStyle = '#1b1b16';
        if (p.kind === 'voltSign') { R('#1b1b16', -1, -50, 3, 5); R('#1b1b16', -3, -45, 4, 2); R('#1b1b16', -1, -43, 2, 4); }
        else { R('#1b1b16', -1, -50, 2, 7); R('#1b1b16', -1, -42, 2, 2); }
        break;
      }
      case 'boxStack':
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) {
          R('#8a6a44', -24 + j * 16 + i * 8, -16 - i * 16, 15, 15); R('#a8845a', -24 + j * 16 + i * 8, -16 - i * 16, 15, 2);
          R('#5a4a34', -18 + j * 16 + i * 8, -12 - i * 16, 3, 8);
        }
        break;
      case 'shelf':
        R('#c8a020', -30, -90, 3, 90); R('#c8a020', 27, -90, 3, 90);
        for (let k = 0; k < 3; k++) { R('#3a4250', -30, -90 + k * 30, 60, 3); R(k % 2 ? '#6a7484' : '#8a6a44', -24, -86 + k * 30, 20, 26); R('#24365c', 0, -82 + k * 30, 22, 22); }
        break;
      case 'container':
        break;
      case 'liftRail':
        R('#3a4250', -36, -T(S1.lowFloor - S1.officeFloor) - 30, 4, T(S1.lowFloor - S1.officeFloor) + 30);
        R('#3a4250', 32, -T(S1.lowFloor - S1.officeFloor) - 30, 4, T(S1.lowFloor - S1.officeFloor) + 30);
        R('#c8a020', -36, -T(S1.lowFloor - S1.officeFloor) - 30, 72, 4);
        break;
      case 'generator': {
        R('#1c222c', -30, -54, 60, 54); R('#2a3240', -28, -52, 56, 50); R(K.navy, -28, -52, 56, 8);
        for (let k = 0; k < 6; k++) R('#161b24', -24 + k * 9, -40, 6, 30);
        R(this.hash(x, Math.floor(t * 2)) > 0.3 ? K.teal : '#1d3a3c', 18, -46, 4, 3);
        break;
      }
      case 'transformer': {
        R('#2a3240', -20, 0, 40, 30); R('#4a5668', -20, 0, 40, 2);
        for (let k = 0; k < 4; k++) R('#8a95a3', -16 + k * 10, 30, 3, 8);
        break;
      }
      case 'powerPanel': {
        R('#c9d2dc', -14, -60, 28, 44); R(K.navy, -12, -58, 24, 8);
        for (let k = 0; k < 4; k++) R(this.hash(k + x, Math.floor(t * 3)) > 0.5 ? '#3ad070' : '#1a3a24', -8 + k * 5, -44, 3, 3);
        R('#2a3240', -1, -16, 2, 16);
        break;
      }
      case 'cableTray': {
        const w = p.w ?? 200;
        R('#222b38', -w / 2, 0, w, 6); R('#3a4656', -w / 2, 0, w, 1);
        for (let k = 0; k < w; k += 40) R('#1a1f28', -w / 2 + k, 6, 2, 10);
        break;
      }
      case 'atCapsule': {
        // sealed AT container: what is inside is left undefined (명세 9: AT의 색·물리 정의 금지)
        R('#1c222c', -16, -78, 32, 78); R('#c9d2dc', -15, -77, 30, 8); R('#c9d2dc', -15, -10, 30, 9);
        R('#0d1018', -12, -68, 24, 56);
        R(K.navy, -12, -40, 24, 3);
        R('#8a95a3', -4, -64, 8, 2); R('#8a95a3', -4, -20, 8, 2);
        R(this.hash(x, Math.floor(t * 1.5)) > 0.5 ? K.teal : '#1d3a3c', 10, -74, 3, 2);
        break;
      }
      case 'atGenerator': {
        R('#1c222c', -34, -96, 68, 96); R('#2a3240', -32, -94, 64, 92);
        R(K.white, -32, -94, 64, 4); R(K.navy, -32, -90, 64, 10);
        g.fillStyle = K.white; g.font = '6px monospace'; g.textAlign = 'center'; g.fillText('AT-GEN', x, y - 82);
        for (let k = 0; k < 5; k++) R('#161b24', -24 + k * 10, -70, 6, 50);
        const v = 0.5 + 0.5 * Math.sin(t * 3 + x);
        g.globalAlpha = 0.35 + 0.3 * v; R(K.tealSoft, -28, -16, 56, 2); g.globalAlpha = 1;
        break;
      }
      case 'atMonitor':
      case 'hangarMonitor': {
        const w = 64, h = 40, oy = p.kind === 'hangarMonitor' ? 0 : -78;
        R('#0c1018', -w / 2 - 2, oy - 2, w + 4, h + 4); R('#0f1e26', -w / 2, oy, w, h);
        R('#2a3240', -2, oy + h + 2, 4, p.kind === 'hangarMonitor' ? 4 : 78 - h - 2);
        g.fillStyle = K.tealSoft; g.font = '8px Galmuri11, monospace'; g.textAlign = 'left';
        const warn = (p.text ?? '').includes('경고');
        g.fillStyle = warn && Math.floor(t * 2) % 2 ? '#ff8a8a' : K.tealSoft;
        g.fillText(p.text ?? '', x - w / 2 + 3, y + oy + 11);
        // a level bar and a wave (no values, no colour defined for AT)
        for (let k = 0; k < w - 8; k++) {
          const hh = 2 + Math.floor((0.5 + 0.5 * Math.sin(k * 0.4 + t * 3 + x)) * 8);
          R(warn ? '#c04050' : '#2a6f73', -w / 2 + 4 + k, oy + h - 4 - hh, 1, hh);
        }
        break;
      }
      case 'pipeV':
        R('#222a36', -3, 0, 6, T(20)); R('#3a4556', -3, 0, 1, T(20));
        break;
      case 'hangarRig':
        // the storage rig the robot hangs in (drawn behind it): frame, clamps, cables
        R('#2a3240', -90, 0, 8, 150); R('#2a3240', 82, 0, 8, 150); R('#3a4250', -90, 0, 180, 10);
        for (let k = -60; k <= 60; k += 30) R('#10141b', k, 10, 2, 60 + Math.abs(k) / 2);
        break;
      case 'hangarLight': {
        R('#2a3240', -10, 0, 20, 6);
        const on = this.hangarAlarm > 0 ? (Math.floor(t * 2.6) % 2 ? '#ff3a46' : '#5a1820') : '#d8e8f0';
        R(on, -8, 6, 16, 3);
        break;
      }
      case 'hazardStripe': {
        const w = p.w ?? 300;
        for (let k = -w / 2; k < w / 2; k += 16) R((k / 16) % 2 ? '#c8a020' : '#1b1b16', k, -3, 16, 2);
        break;
      }
      case 'execWindow': {
        const w = p.w ?? 300;
        R('#05080f', -w / 2, -40, w, 120);
        for (let i = 0; i < 20; i++) {
          const bx = -w / 2 + Math.floor(this.hash(i, 5) * (w - 12)), bh = 30 + Math.floor(this.hash(5, i) * 70);
          R('#0d1522', bx, 80 - bh, 12, bh);
          if (this.hash(i, 6) > 0.5) R('#3d6f78', bx + 4, 84 - bh, 2, 2);
        }
        R('rgba(150,200,220,0.08)', -w / 2, -40, w, 120);
        for (let k = 0; k <= 4; k++) R('#3a4250', -w / 2 + Math.round(k * w / 4) - 1, -42, 2, 124);
        break;
      }
      case 'execDesk':
        R('#3a2418', -46, -34, 92, 6); R('#5a3a26', -46, -34, 92, 2); R('#2a1a12', -42, -28, 84, 28);
        R('#c9b88a', -30, -37, 14, 3); R('#e6ecf2', -10, -36, 10, 2); R('#3a4250', 20, -38, 10, 4);
        break;
      case 'bigMonitor':
        R('#0c1018', -34, -74, 68, 38); R('#14202c', -32, -72, 64, 34);
        this.drawLogo(g, x, y - 58, 0.55, true, false);
        R('#2a3240', -2, -36, 4, 4);
        break;
      case 'leatherChair':
        R('#1a1210', -12, -48, 24, 30); R('#2a1a14', -10, -46, 20, 26); R('#1a1210', -14, -22, 28, 6); R('#3a4250', -1, -16, 2, 12); R('#3a4250', -10, -3, 20, 3);
        break;
      case 'paperPile':
        for (let k = 0; k < 6; k++) R(k % 2 ? '#e6ecf2' : '#c9d2dc', -10 + (k % 3), -2 - k * 2, 18, 2);
        break;
      case 'securityDoor':
        break; // the door itself is a gimmick (GimmickRenderer)
      case 'serverRack': {
        R('#0a0d14', -14, -110, 28, 110); R('#121826', -13, -109, 26, 108);
        for (let k = 0; k < 12; k++) {
          R('#1a2232', -11, -106 + k * 9, 22, 7);
          const on = this.hash(k + x, Math.floor(t * 5 + k)) > 0.35;
          R(on ? '#3ad070' : '#123018', 6, -104 + k * 9, 2, 2);
          R(this.hash(x, k + Math.floor(t * 3)) > 0.8 ? K.amber : '#2a2010', 9, -104 + k * 9, 2, 2);
        }
        break;
      }
      case 'dataTerminal': {
        R('#1c222c', -18, -30, 36, 30); R('#2a3240', -16, -28, 32, 26);
        R('#0c1018', -16, -62, 32, 24); R('#0e2a30', -14, -60, 28, 20);
        for (let k = 0; k < 4; k++) R(K.teal, -12, -57 + k * 4, 6 + Math.floor(this.hash(k, x + Math.floor(t)) * 16), 1);
        R('#2a3240', -2, -38, 4, 8);
        R('#3a4250', -14, -33, 28, 3); // keyboard
        break;
      }
      case 'powerMonitor': {
        R('#0c1018', -22, -86, 44, 32); R('#0e1e26', -20, -84, 40, 28);
        for (let k = 0; k < 36; k++) R('#3ad070', -18 + k, -66 - Math.round(Math.sin(k * 0.5 + t * 2) * 6), 1, 1);
        R('#2a3240', -2, -54, 4, 54);
        break;
      }
      case 'storageUnit':
        R('#121826', -20, -70, 40, 70);
        for (let k = 0; k < 6; k++) { R('#1a2232', -18, -66 + k * 11, 36, 9); R(this.hash(k, Math.floor(t * 2) + x) > 0.5 ? K.teal : '#123040', 12, -63 + k * 11, 3, 2); }
        break;
      default:
        break;
    }
  }

  /** Dim / emergency overlay for the story rooms (screen space). */
  drawOverlay(g: CanvasRenderingContext2D, viewW: number, viewH: number): void {
    if (this.lights === 'dim') { g.fillStyle = 'rgba(0,4,12,0.28)'; g.fillRect(0, 0, viewW, viewH); }
  }
}
