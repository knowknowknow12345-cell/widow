import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { GameWorld } from '../core/GameWorld';
import type { Solid } from '../physics/Collision';
import { L_FLOOR, L_TILE, L_UPPER, LAB } from '../stages/LabStage';
import type { Prop, StageData } from '../stages/StageData';
import { RaidDirector } from '../story/RaidDirector';
import { SeungsaRenderer } from './SeungsaRenderer';

/**
 * The 4th organisation's AT-energy research facility (오프닝 전면 개편 8): cold navy / grey / teal,
 * drawn in code as pixel art (no external images). Reads the RaidDirector's state for what changes:
 * the window (intact / shattered), the alarm and red emergency lights, the impact flicker, glass on
 * the floor, ceiling dust, the phone, the lab door and the desk items rattling. Read-only.
 */
const T = (t: number) => t * L_TILE;
const FY = T(L_FLOOR), UY = T(L_UPPER);
const C = {
  sky0: '#05080f', sky1: '#0f1726', city: '#0c1220', cityLit: '#3d6f78', cityWarm: '#7a8a96',
  wall: '#151c29', wallPanel: '#19212f', wallLine: '#10161f', trim: '#2a6f73', trimDark: '#1b4648',
  steel: '#2a3240', steelLight: '#4a5668', steelDark: '#161b24', floor: '#232b38', floorTop: '#56667a',
  concrete: '#1f2530', concreteLight: '#323b4a',
  teal: '#4fd6d0', tealSoft: '#9fe8e2', white: '#dfe8ee', red: '#ff3a46', redSoft: '#ff8a8a',
  glass: 'rgba(120,200,210,0.16)', glassEdge: '#8fd0d6',
};

/** Indoor back-wall areas (x0, x1 tiles; y0, y1 tiles): sky shows elsewhere (bridges, outside). */
const INTERIOR: [number, number, number, number][] = [
  [LAB.window.x, LAB.labDoor + 2, L_FLOOR - LAB.ceiling.lab, L_FLOOR],
  [LAB.labDoor + 2, 120, L_FLOOR - LAB.ceiling.corridor, L_FLOOR],
  [120, 150, L_FLOOR - LAB.ceiling.broken, L_FLOOR],
  [150, 206, L_FLOOR - LAB.ceiling.long, L_FLOOR],
  [288, LAB.shaftWall, L_UPPER - LAB.ceiling.upper, L_FLOOR],
  [LAB.shaftWall, 560, L_UPPER - LAB.ceiling.upper, L_UPPER],
];

export class LabRenderer {
  private t = 0;
  private lastNow = 0;

  /** STAGE 01 (승사전자) look beyond the bulkhead. */
  readonly s1: SeungsaRenderer;

  constructor(private stage: StageData, private w: GameWorld) { this.s1 = new SeungsaRenderer(w); }

  private get dir(): RaidDirector | null { return this.w.director instanceof RaidDirector ? this.w.director : null; }

  private hash(x: number, y: number): number {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  /** 0..1 light level: impact flicker, plus rare dips while the alarm runs. */
  private light(seed: number): number {
    const d = this.dir;
    if (d && d.flicker > 0) return this.hash(Math.floor(this.t * 30), seed) > 0.45 ? 1 : 0.15;
    if (d?.alarm) {
      const h = this.hash(Math.floor(this.t * 10 + seed * 17), seed);
      return h > 0.97 ? 0.2 : 0.62;
    }
    return 1;
  }

  /** Red alarm pulse 0..1 (0 when the alarm is off). */
  private alarmPulse(): number {
    if (!this.dir?.alarm) return 0;
    return 0.5 + 0.5 * Math.sin(this.t * Math.PI * 2 * 0.9);
  }

  private cone(g: CanvasRenderingContext2D, x: number, y: number, top: number, bot: number, h: number, color: string, alpha: number): void {
    if (alpha <= 0.002) return;
    const grad = g.createLinearGradient(0, y, 0, y + h);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x - top, y); g.lineTo(x + top, y); g.lineTo(x + bot, y + h); g.lineTo(x - bot, y + h);
    g.closePath(); g.fill();
    g.restore();
  }

  // ------------------------------------------------------------------ screen space: night sky + city

  drawBackground(g: CanvasRenderingContext2D, camX: number, camY: number): void {
    const now = performance.now() / 1000;
    this.t += this.lastNow ? Math.min(0.1, Math.max(0, now - this.lastNow)) : 1 / 60;
    this.lastNow = now;
    this.s1.t = this.t;
    const sd = this.dir?.s1; // STAGE 01 light state comes from the story director (read only)
    if (sd) { this.s1.lights = sd.lights; this.s1.hangarAlarm = sd.hangarAlarm; }
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, C.sky0); grad.addColorStop(1, C.sky1);
    g.fillStyle = grad; g.fillRect(0, 0, VIEW_W, VIEW_H);
    // stars
    for (let i = 0; i < 40; i++) {
      const x = Math.floor(this.hash(i, 1) * VIEW_W), y = Math.floor(this.hash(1, i) * 120);
      g.fillStyle = this.hash(i, Math.floor(this.t * 0.7)) > 0.85 ? '#2a3448' : '#4a5870';
      g.fillRect(x, y, 1, 1);
    }
    // far towers (parallax 0.15) and nearer blocks (0.3) with teal / white windows
    const layer = (k: number, base: number, wMin: number, hMin: number, col: string, seed: number) => {
      const off = camX * k, yo = Math.round(base - camY * k * 0.5);
      const step = 46;
      for (let i = Math.floor(off / step) - 2; i < Math.floor(off / step) + VIEW_W / step + 3; i++) {
        const bw = wMin + Math.floor(this.hash(i, seed) * 30), bh = hMin + Math.floor(this.hash(seed, i) * 120);
        const x = Math.round(i * step - off), y = yo - bh;
        g.fillStyle = col; g.fillRect(x, y, bw, VIEW_H - y);
        for (let wy = y + 6; wy < VIEW_H; wy += 7) for (let wx = x + 4; wx < x + bw - 3; wx += 6) {
          const h = this.hash(wx + i * 7, wy + seed);
          if (h > 0.82) { g.fillStyle = h > 0.95 ? C.cityWarm : C.cityLit; g.fillRect(wx, wy, 2, 2); }
        }
      }
    };
    layer(0.15, 250, 24, 60, '#0a1019', 3);
    layer(0.3, 320, 30, 40, C.city, 9);
  }

  // ------------------------------------------------------------------ world space: walls, props

  drawMarkers(g: CanvasRenderingContext2D, left: number, width: number): void {
    const right = left + width;
    for (const [x0, x1, y0, y1] of INTERIOR) {
      if (T(x1) > left && T(x0) < right) this.drawWall(g, T(x0), T(x1), T(y0), T(y1));
    }
    this.s1.drawBack(g, left, width);
    if (left < T(18) + 4 && right > T(6) - 4) this.drawBackWindow(g);
    this.drawPipes(g);
    for (const p of this.stage.props ?? []) {
      const pad = Math.max(160, p.w ?? 0);
      if (p.x + pad < left || p.x - pad > right) continue;
      this.drawProp(g, p);
    }
    this.drawWindowGlass(g);
    this.drawBridges(g);
    this.drawState(g);
  }

  private drawWall(g: CanvasRenderingContext2D, x0: number, x1: number, y0: number, y1: number): void {
    const F = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    F(C.wall, x0, y0, x1 - x0, y1 - y0);
    const shade = g.createLinearGradient(0, y0, 0, y1);
    shade.addColorStop(0, '#0c121e');
    shade.addColorStop(0.65, '#202d40');
    shade.addColorStop(1, '#111926');
    for (let x = x0 - (x0 % 64); x < x1; x += 64) {
      if (x < x0) continue;
      const width = Math.min(60, x1 - x - 2);
      g.fillStyle = shade;
      g.fillRect(x + 2, y0 + 2, width, y1 - y0 - 30);
      F('#263245', x + 2, y1 - 180, 1, 134);
      if (width === 60 && x % 192 === 0) {
        F('#101925', x + 7, y1 - 165, 48, 24);
        F('#2b3747', x + 7, y1 - 141, 48, 1);
        for (let i = 0; i < 5; i++) F('#202e3e', x + 10, y1 - 162 + i * 4, 42, 2);
      }
      F(C.wallLine, x, y0, 1, y1 - y0);
    }
    // teal trim band and skirting
    F(C.trimDark, x0, y1 - 44, x1 - x0, 3); F(C.trim, x0, y1 - 44, x1 - x0, 1);
    F('#11161e', x0, y1 - 12, x1 - x0, 12);
    // red wash while the alarm runs
    const a = this.alarmPulse();
    if (a > 0) { g.fillStyle = `rgba(255,40,60,${0.05 + 0.07 * a})`; g.fillRect(x0, y0, x1 - x0, y1 - y0); }
  }

  /** The lab's big back window onto the night city. */
  private drawBackWindow(g: CanvasRenderingContext2D): void {
    const x = T(6), y = FY - T(12), w = T(12), h = T(7);
    const dusk = g.createLinearGradient(0, y, 0, y + h);
    dusk.addColorStop(0, '#0a1428');
    dusk.addColorStop(0.72, '#396078');
    dusk.addColorStop(1, '#162e40');
    g.fillStyle = dusk;
    g.fillRect(x, y, w, h);
    // Fixed skyline, with the nearest rooftops silhouetted against the haze.
    for (let layer = 0; layer < 2; layer++) {
      const step = layer ? 16 : 8;
      for (let i = 0; i < w / step; i++) {
        const bx = x + i * step;
        const bh = (layer ? 14 : 36) + Math.floor(this.hash(i, 4 + layer) * 46);
        const roof = y + h - bh;
        g.fillStyle = layer ? '#0c1829' : '#20384e';
        g.fillRect(bx, roof, step, bh);
        g.fillRect(bx + 2, roof - 3, step - 4, 3);
        if (i % 5 === 2) {
          g.fillRect(bx + 4, roof - 13, 1, 10);
          g.fillStyle = '#cf7982';
          g.fillRect(bx + 4, roof - 14, 1, 1);
        }
        for (let row = 5; row < bh; row += 5) {
          const lights = this.hash(bx, row);
          if (lights < 0.48) continue;
          g.fillStyle = lights > 0.94 ? '#c6a886' : layer ? '#538a99' : '#426179';
          g.fillRect(bx + 2, roof + row, lights > 0.8 ? step - 4 : 2, 1);
        }
      }
    }
    g.fillStyle = C.glass; g.fillRect(x, y, w, h);
    g.fillStyle = '#101824'; g.fillRect(x - 4, y + h, w + 8, 8);
    g.fillStyle = '#557583'; g.fillRect(x - 4, y + h - 1, w + 8, 1);
    g.fillStyle = C.steel;
    g.fillRect(x - 3, y - 3, w + 6, 3); g.fillRect(x - 3, y + h, w + 6, 4);
    g.fillRect(x - 3, y, 3, h); g.fillRect(x + w, y, 3, h);
    for (let i = 1; i < 4; i++) g.fillRect(x + Math.round(w * i / 4) - 1, y, 2, h);
    g.fillStyle = 'rgba(200,240,245,0.10)';
    for (let i = 0; i < 18; i++) g.fillRect(x + 10 + i, y + 6 + i * 2, 1, 2);
  }

  private drawPipes(g: CanvasRenderingContext2D): void {
    // pipes along the corridor ceilings and up the shaft
    const pipe = (x0: number, x1: number, y: number) => {
      g.fillStyle = '#222a36'; g.fillRect(x0, y, x1 - x0, 6);
      g.fillStyle = '#3a4556'; g.fillRect(x0, y, x1 - x0, 1);
      for (let x = x0 + 30; x < x1; x += 90) { g.fillStyle = '#2f3846'; g.fillRect(x, y - 2, 4, 10); }
    };
    const c = LAB.ceiling, top = UY - T(c.upper);
    pipe(T(LAB.labDoor + 2), T(120), FY - T(c.corridor) + 3);
    pipe(T(150), T(206), FY - T(c.long) + 3);
    pipe(T(LAB.shaftWall), T(552), top + 4);
    g.fillStyle = '#222a36'; g.fillRect(T(298), top, 6, FY - top);
    g.fillStyle = '#3a4556'; g.fillRect(T(298), top, 1, FY - top);
  }

  /** Open sky bridges: railing posts and the drop below. */
  private drawBridges(g: CanvasRenderingContext2D): void {
    for (const [x0, x1] of [[206, LAB.gap1.x0], [LAB.gap1.x1, LAB.gap2.x0], [LAB.gap2.x1, 288]] as const) {
      for (let x = T(x0) + 6; x < T(x1) - 2; x += 24) {
        g.fillStyle = '#2a3240'; g.fillRect(x, FY - 26, 2, 26);
      }
      g.fillStyle = '#3a4556'; g.fillRect(T(x0), FY - 26, T(x1 - x0), 2);
    }
    // broken bridge stubs hanging into the gaps
    for (const gp of [LAB.gap1, LAB.gap2]) {
      g.fillStyle = '#1a202a';
      for (let i = 0; i < 4; i++) { g.fillRect(T(gp.x0) + i * 3, FY + 6 + i * 8, 4, 8); g.fillRect(T(gp.x1) - 4 - i * 3, FY + 6 + i * 8, 4, 8); }
    }
  }

  private drawProp(g: CanvasRenderingContext2D, p: Prop): void {
    const x = Math.round(p.x), y = Math.round(p.y);
    const d = this.dir;
    const R = (c: string, rx: number, ry: number, rw: number, rh: number) => { g.fillStyle = c; g.fillRect(x + rx, y + ry, rw, rh); };
    // impact: loose items rattle for a moment (scene 2)
    const shake = d && d.impactT < 0.7 ? Math.round(Math.sin(d.impactT * 70 + p.x) * 1.5 * (1 - d.impactT / 0.7)) : 0;
    const lv = this.light(Math.floor(p.x / 16));
    switch (p.kind) {
      case 'labDesk': {
        R('#0c111f',-42,-35,84,5);
        R('#354659',-34,-30,24,26);
        for (let i=0;i<3;i++) {
          R('#1c2637',-33,-28+i*8,22,7);
          R('#697883',-25,-27+i*8,6,1);
        }
        R('#456277',-8,-33,19,2);
        R(C.steelDark, -40, -34, 80, 4); R(C.steelLight, -40, -34, 80, 1);
        R(C.steelDark, -38, -30, 3, 30); R(C.steelDark, 35, -30, 3, 30); R('#1d2430', 14, -30, 21, 18);
        R('#2a3442', 16, -27, 17, 1); R('#2a3442', 16, -21, 17, 1);
        // papers, a mug, sample vials (they rattle)
        R('#c8d0d8', -30 + shake, -37, 14, 3); R('#aab4be', -28 + shake, -38, 10, 1);
        R('#d8dee4', -10 - shake, -40, 5, 6); R('#9aa4ae', -5 - shake, -38, 2, 3);
        for (let i = 0; i < 4; i++) { R('#556070', 0 + i * 4 + shake, -41, 2, 7); R(i % 2 ? C.teal : '#6ac8a0', 0 + i * 4 + shake, -37, 2, 3); }
        break;
      }
      case 'monitors': {
        const a = this.alarmPulse();
        for (let i = 0; i < 3; i++) {
          const mx = -34 + i * 22 + (i === 1 ? 0 : shake), my = -66 + (i === 1 ? -4 : 0);
          R('#0c1018', mx, my, 20, 15); R('#1e2838', mx + 1, my + 1, 18, 13);
          g.globalAlpha = lv;
          R(a > 0 && i !== 1 ? '#3a1018' : '#0f2a30', mx + 2, my + 2, 16, 11);
          // graphs / waveforms (no readable text)
          for (let k = 0; k < 14; k++) {
            const hh = 1 + Math.floor(this.hash(k + i * 20, Math.floor(this.t * 3)) * 6);
            R(a > 0 && i !== 1 ? C.redSoft : C.teal, mx + 3 + k, my + 12 - hh, 1, hh);
          }
          g.globalAlpha = 1;
          R('#2a3442', mx + 8, my + 15, 4, 17 - (i === 1 ? -4 : 0) - 2);
        }
        this.cone(g, x - 12, y - 64, 30, 46, 40, C.teal, 0.05 * lv);
        break;
      }
      case 'tank': {
        // specimen container: steel caps, glass, teal fluid, bubbles (contents left vague)
        R(C.steelDark, -15, -84, 30, 8); R(C.steelLight, -15, -84, 30, 1);
        R(C.steelDark, -15, -10, 30, 10); R(C.steel, -14, -9, 28, 1);
        R('#0b2a2e', -12, -76, 24, 66);
        const lev = -70;
        const fluid = g.createLinearGradient(0, y + lev, 0, y - 10);
        fluid.addColorStop(0, '#318e93');
        fluid.addColorStop(0.55, '#134455');
        fluid.addColorStop(1, '#21747b');
        g.fillStyle = fluid;
        g.fillRect(x - 12, y + lev, 24, 60);
        R(C.tealSoft, -11, lev, 22, 1);
        R(C.steel, -16, -80, 32, 2);
        R(C.teal, -8, -6, 16, 1);
        g.globalAlpha = 0.55; R('#2a1e2a', -5, lev + 18, 10, 26); R('#2a1e2a', -3, lev + 12, 6, 7); g.globalAlpha = 1;
        for (let i = 0; i < 5; i++) {
          const by = ((this.t * (14 + i * 5) + i * 13) % 56);
          R(C.tealSoft, -8 + i * 4, lev + 56 - by, 1, 1);
        }
        R('rgba(220,250,255,0.18)', -10, -74, 2, 62);
        R(C.glassEdge, -12, -76, 1, 66); R(C.glassEdge, 11, -76, 1, 66);
        const glow = g.createRadialGradient(x, y - 43, 6, x, y - 43, 52);
        glow.addColorStop(0, 'rgba(65,240,225,0.22)');
        glow.addColorStop(1, 'rgba(65,240,225,0)');
        g.globalAlpha = lv;
        g.fillStyle = glow;
        g.fillRect(x - 52, y - 95, 104, 95);
        g.globalAlpha = 1;
        break;
      }
      case 'cabinet':
        R(C.steelDark, -13, -62, 26, 62); R(C.steel, -12, -61, 24, 60);
        for (let i = 0; i < 4; i++) { R(C.steelDark, -12, -46 + i * 15, 24, 1); R('#8a96a6', -3, -56 + i * 15, 6, 2); }
        R('#c8d0d8', -10 + shake, -66, 12, 4); // binders on top
        break;
      case 'server': {
        R('#0e121a', -15, -92, 30, 92); R('#1a202b', -14, -91, 28, 90);
        for (let i = 0; i < 10; i++) {
          R('#232b38', -12, -88 + i * 9, 24, 7);
          const on = this.hash(i + Math.floor(p.x), Math.floor(this.t * 4 + i)) > 0.4;
          R(on ? C.teal : '#1d3a3c', 6, -86 + i * 9, 2, 2);
          R(on && this.dir?.alarm ? C.red : '#3a2025', 9, -86 + i * 9, 2, 2);
        }
        break;
      }
      case 'research': {
        // research board: charts, diagrams, pinned sheets (no readable text, nothing about Widow)
        R(C.steelDark, -34, -138, 68, 52); R('#d6dde2', -32, -136, 64, 48);
        for (let i = 0; i < 6; i++) R('#7a8a96', -28, -130 + i * 6, 18 + Math.floor(this.hash(i, 2) * 10), 1);
        // a wave chart and a ring diagram (AT energy readings)
        for (let k = 0; k < 24; k++) R('#2a6f73', 2 + k, -110 + Math.round(Math.sin(k * 0.6) * 5), 1, 1);
        g.strokeStyle = '#2a6f73'; g.lineWidth = 1; g.beginPath(); g.arc(x + 16, y - 124, 6, 0, Math.PI * 2); g.stroke();
        R('#c04050', 13, -127, 6, 6);
        R('#e8e0b0', -30, -100, 10, 9); R('#e8e0b0', 22, -98, 9, 8);
        break;
      }
      case 'equipment': {
        R(C.steelDark, -18, -46, 36, 46); R(C.steel, -17, -45, 34, 44); R(C.steelLight, -17, -45, 34, 1);
        for (let i = 0; i < 3; i++) {
          R('#0c1018', -13 + i * 10, -40, 8, 8);
          const a = this.t * (1 + i) + i;
          R(C.teal, -9 + i * 10 + Math.round(Math.cos(a) * 2), -36 + Math.round(Math.sin(a) * 2), 1, 1);
        }
        R('#0f2a30', -13, -26, 26, 10);
        g.globalAlpha = lv; for (let k = 0; k < 24; k++) if (this.hash(k, Math.floor(this.t * 6)) > 0.5) R(C.teal, -12 + k, -22, 1, 2); g.globalAlpha = 1;
        // cables to the floor
        R('#1a1f28', 16, -20, 2, 20); R('#1a1f28', 18, -2, 14, 2);
        break;
      }
      case 'console':
        R(C.steelDark, -22, -40, 44, 40); R(C.steel, -21, -39, 42, 38);
        R('#0c1018', -18, -36, 36, 12);
        g.globalAlpha = lv; R(this.dir?.alarm ? '#5a1820' : '#0f2a30', -17, -35, 34, 10); g.globalAlpha = 1;
        for (let i = 0; i < 6; i++) R(i % 2 ? C.teal : C.red, -16 + i * 6, -18, 3, 2);
        break;
      case 'alarm': {
        // ceiling alarm lamp: dark until the alarm, then a red pulse and a rotating beam
        R(C.steelDark, -6, 0, 12, 4);
        const a = this.alarmPulse();
        R(a > 0 ? `rgba(255,58,70,${0.4 + 0.6 * a})` : '#3a2025', -4, 4, 8, 4);
        if (a > 0) {
          const sx = Math.sin(this.t * 5.6);
          this.cone(g, x, y + 6, 3, 40 + 30 * Math.abs(sx), 140, C.red, 0.16 * a);
          g.fillStyle = `rgba(255,58,70,${0.12 * a})`; g.fillRect(x - 70 + Math.round(sx * 30), y + 4, 140, 2);
        }
        break;
      }
      case 'labLight': {
        R(C.steelDark, -18, 0, 36, 4);
        g.globalAlpha = lv; R(C.white, -16, 4, 32, 2); g.globalAlpha = 1;
        this.cone(g, x, y + 6, 16, 60, FY - y - 6, '#cfefff', 0.08 * lv);
        break;
      }
      case 'emergencyLight': {
        const a = this.alarmPulse();
        R(C.steelDark, -4, -3, 8, 6);
        R(a > 0 ? `rgba(255,58,70,${0.35 + 0.65 * a})` : '#3a2025', -3, -2, 6, 4);
        if (a > 0) this.cone(g, x, y + 3, 3, 46, 120, C.red, 0.13 * a);
        break;
      }
      case 'cables': {
        g.fillStyle = '#10141b';
        for (let k = 0; k < 3; k++) {
          const span = 60 + k * 26, sag = 10 + k * 6;
          for (let i = 0; i <= span; i++) {
            const u = i / span;
            g.fillRect(x - 20 + i + k * 6, y + 2 + Math.round(4 * sag * u * (1 - u)), 1, 2);
          }
        }
        break;
      }
      case 'labDoor': {
        // sliding door under the lab's right wall: closed until the title, then open (scene 5)
        const open = d ? Math.min(1, d.doorOpen ? (d.phase === 'play' ? d.playT / 0.6 : 1) : 0) : 1;
        const h = T(LAB.labDoorH), shift = Math.round(open * 26);
        R('#0c1018', -18, -h, 36, h);
        R(C.steel, -16, -h + 2 - shift * 10, 32, h - 2);
        g.fillStyle = C.steelDark; g.fillRect(x - 16, y - h + 2 - shift * 10 + h - 6, 32, 2);
        R(C.trim, -18, -h - 3, 36, 2);
        const a = this.alarmPulse();
        R(open > 0.5 ? (a > 0 ? C.red : C.teal) : '#3a2025', 12, -h - 8, 4, 3);
        break;
      }
      case 'blastDoor': {
        // the sealed bulkhead (extension point: the facility goes on later)
        const h = T(LAB.ceiling.upper);
        R('#10141b', -6, -h, 30, h);
        for (let yy = -h + 8; yy < -4; yy += 22) {
          for (let i = 0; i < 22; i += 6) R('#5a4a20', -4 + i, yy, 3, 4);
        }
        R(C.steel, -2, -h + 4, 22, h - 8);
        for (let yy = -h + 12; yy < 0; yy += 16) R(C.steelDark, -2, yy, 22, 2);
        const a = this.alarmPulse();
        R(a > 0 ? C.red : '#3a2025', 4, -h + 6, 10, 4);
        break;
      }
      case 'vent':
        R('#0e121a', -14, -30, 28, 16);
        for (let i = 0; i < 6; i++) R('#2a3240', -12, -28 + i * 2.5, 24, 1);
        break;
      case 'warning': {
        // floor barrier with hazard stripes before a drop
        R('#2a2a20', -10, -18, 3, 18); R('#2a2a20', 8, -18, 3, 18);
        for (let i = 0; i < 6; i++) R(i % 2 ? '#e0c040' : '#20201a', -10 + i * 3.5, -18, 4, 4);
        R('#e0c040', -1, -12, 2, 5);
        break;
      }
      case 'debris': {
        const w = p.w ?? 64;
        for (let i = 0; i < 14; i++) {
          const bx = Math.floor(this.hash(i, p.x) * (w - 10)) - w / 2, bh = 3 + Math.floor(this.hash(p.x, i) * 8);
          R(i % 3 ? C.concrete : C.concreteLight, bx, -bh, 6 + (i % 4) * 2, bh);
        }
        R('#3a3f48', -w / 2 + 4, -14, 2, 14); // bent rebar
        break;
      }
      case 'stairs':
        break;
      default:
        this.s1.drawProp(g, p);
    }
  }

  /** The exterior window (the one Widow comes through): intact glass, or what is left of it. */
  private drawWindowGlass(g: CanvasRenderingContext2D): void {
    const d = this.dir;
    const x = T(LAB.window.x), y0 = FY - T(LAB.window.top), w = T(1);
    if (!d?.windowBroken) {
      g.fillStyle = 'rgba(120,200,210,0.22)'; g.fillRect(x + 4, y0, w - 8, FY - y0);
      g.fillStyle = C.steel;
      g.fillRect(x + 3, y0, 1, FY - y0); g.fillRect(x + w - 4, y0, 1, FY - y0);
      for (let yy = y0; yy < FY; yy += 52) g.fillRect(x + 3, yy, w - 6, 2);
      g.fillStyle = 'rgba(220,250,255,0.35)';
      for (let i = 0; i < 30; i += 2) g.fillRect(x + 6, y0 + 20 + i * 3, 1, 3);
      return;
    }
    // shattered: jagged teeth on the frame, bent bars
    g.fillStyle = C.steel;
    g.fillRect(x + 3, y0, 1, 10); g.fillRect(x + 3, FY - 12, 1, 12);
    g.fillRect(x + w - 4, y0, 1, 22); g.fillRect(x + w - 4, FY - 30, 1, 30);
    g.fillStyle = 'rgba(160,220,228,0.45)';
    for (let i = 0; i < 6; i++) {
      const hh = 3 + Math.floor(this.hash(i, 3) * 10);
      g.fillRect(x + 4 + (i % 3) * 3, y0 + i * 3, 2, hh);
      g.fillRect(x + 5 + (i % 2) * 4, FY - hh - i * 2, 2, hh);
    }
  }

  /** Glass, ceiling dust, the phone (director state). */
  private drawState(g: CanvasRenderingContext2D): void {
    const d = this.dir;
    if (!d) return;
    for (const s of d.shards) {
      const a = s.rest ? 0.75 : Math.min(1, s.life / 0.4);
      g.fillStyle = `rgba(170,228,236,${a})`;
      g.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.rest ? 1 : s.size);
      if (!s.rest && s.size > 1) { g.fillStyle = `rgba(255,255,255,${a * 0.8})`; g.fillRect(Math.round(s.x), Math.round(s.y), 1, 1); }
    }
    for (const s of d.dust) {
      g.fillStyle = `rgba(160,168,180,${Math.min(0.7, s.life)})`;
      g.fillRect(Math.round(s.x), Math.round(s.y), s.size, s.size);
    }
    const ph = d.phone;
    if (ph.state === 'held') return; // the doctor draws it in his hand
    const px = Math.round(ph.x), py = Math.round(ph.y);
    if (ph.state === 'broken') {
      g.fillStyle = '#12161d'; g.fillRect(px - 5, py - 1, 4, 2); g.fillRect(px + 1, py - 1, 5, 2);
      g.fillStyle = '#3a4a56'; g.fillRect(px - 3, py - 2, 2, 1); g.fillRect(px + 3, py - 2, 1, 1);
      g.fillStyle = '#9fd6d0'; g.fillRect(px - 1, py - 1, 1, 1);
      return;
    }
    g.fillStyle = '#12161d'; g.fillRect(px - 5, py - 2, 10, 3);
    // screen glow while the voice is still on the line
    g.fillStyle = Math.floor(this.t * 3) % 2 ? '#6ad8d0' : '#4fb8b0'; g.fillRect(px - 4, py - 2, 8, 1);
  }

  // ------------------------------------------------------------------ terrain

  drawTerrain(g: CanvasRenderingContext2D, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    for (const s of this.stage.solids) {
      if (s.x > camX + viewW || s.x + s.w < camX || s.y > camY + viewH || s.y + s.h < camY) continue;
      this.drawSolid(g, s);
    }
  }

  private drawSolid(g: CanvasRenderingContext2D, s: Solid): void {
    if (s.skin) { this.s1.drawSolid(g, s); return; }
    const F = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    if (s.oneWay) {
      F(C.steelDark, s.x, s.y, s.w, s.h); F(C.steelLight, s.x, s.y, s.w, 1);
      for (let x = s.x + 2; x < s.x + s.w; x += 6) F(C.steel, x, s.y + 2, 3, 2);
      F(C.steelDark, s.x + 6, s.y + s.h, 3, UY - s.y - s.h); F(C.steelDark, s.x + s.w - 9, s.y + s.h, 3, UY - s.y - s.h);
      return;
    }
    const isFloor = (s.y === FY || s.y === UY) && s.w >= T(4) && s.h >= T(6);
    if (isFloor) {
      F(C.floor, s.x, s.y, s.w, s.h);
      F(C.floorTop, s.x, s.y, s.w, 2);
      F('#151a22', s.x, s.y + 2, s.w, 2);
      for (let x = s.x - (s.x % 32); x < s.x + s.w; x += 32) if (x >= s.x) F('#1a212b', x, s.y + 4, 1, 10);
      // structure below the floor: girders
      for (let y = s.y + 24; y < s.y + s.h; y += 40) F('#1a202a', s.x, y, s.w, 4);
      if (s.noThread) { F('#3a3f48', s.x, s.y, 2, s.h); F('#3a3f48', s.x + s.w - 2, s.y, 2, s.h); }
      return;
    }
    if (s.y <= FY - T(10) && s.h <= T(3) && s.w > T(4)) {
      // ceiling slabs
      F(C.concrete, s.x, s.y, s.w, s.h); F(C.concreteLight, s.x, s.y + s.h - 3, s.w, 1); F('#0c1016', s.x, s.y + s.h - 2, s.w, 2);
      for (let x = s.x - (s.x % 48); x < s.x + s.w; x += 48) if (x >= s.x) F('#171c24', x, s.y, 1, s.h - 3);
      return;
    }
    if (s.h <= T(4) && s.w <= T(5)) {
      // fallen debris blocks (jump over)
      F('#262c36', s.x, s.y, s.w, s.h); F('#3a4250', s.x, s.y, s.w, 2);
      for (let i = 0; i < s.w; i += 10) F('#1c2129', s.x + i, s.y + 4 + (i % 3) * 6, 7, 2);
      for (let i = 0; i < 4; i++) F('#4a3f30', s.x + 4 + i * 12, s.y - 2, 2, 4); // rebar
      return;
    }
    // walls / blocks
    F(C.steelDark, s.x, s.y, s.w, s.h); F(C.steel, s.x + 1, s.y + 1, s.w - 2, s.h - 2); F(C.steelLight, s.x, s.y, s.w, 1);
    for (let y = s.y + 16; y < s.y + s.h; y += 32) F(C.steelDark, s.x + 1, y, s.w - 2, 1);
    if (s.w >= T(10)) for (let x = s.x + 24; x < s.x + s.w; x += 48) F(C.trimDark, x, s.y + 6, 2, 6);
  }

  // ------------------------------------------------------------------ overlay

  /** Red emergency tint over the whole screen while the alarm runs, and a soft vignette. */
  drawOverlay(g: CanvasRenderingContext2D, _camX: number): void {
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    const a = this.alarmPulse();
    if (a > 0) { g.fillStyle = `rgba(120,0,20,${0.05 + 0.06 * a})`; g.fillRect(0, 0, VIEW_W, VIEW_H); }
    const d = this.dir;
    if (d && d.flicker > 0 && this.light(99) < 0.5) { g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, VIEW_W, VIEW_H); }
    this.s1.drawOverlay(g, VIEW_W, VIEW_H);
    g.fillStyle = 'rgba(2,4,10,0.35)';
    g.fillRect(0, 0, VIEW_W, 6); g.fillRect(0, VIEW_H - 6, VIEW_W, 6);
    g.restore();
  }
}
