import barArt from '../../../assets/scenes/bar/bar.json';
import { readySheet } from '../StageArt';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { INTERLUDE01_LAYOUT } from '../../story/Interlude01Director';

/**
 * INTERLUDE 01 backgrounds (막간 전용 리소스, 코드로 그림): 특수 사건 형사팀 사무실, 경찰서 복도, 지하 바.
 * Pure drawings: no collision, no AI, no gimmicks. Each is painted once into a 640x360 canvas and cached.
 * Signs, papers and boards carry no readable text (nothing that could expose story secrets).
 */

const FLOOR = INTERLUDE01_LAYOUT.floorY;
const BAR = INTERLUDE01_LAYOUT.bar;

/** Bar table (drawn over the seated characters): top surface y and x span. */
export const BAR_TABLE = { x0: BAR.tableL - 20, x1: BAR.tableR + 18, top: FLOOR - 26, front: FLOOR - 23 };

type G = CanvasRenderingContext2D;
const R = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

/** Small deterministic noise for textures (no Math.random: the picture is the same every load). */
const hash = (x: number, y: number) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

function office(g: G): void {
  // wall (morning, cool fluorescent + daylight)
  R(g, 0, 0, VIEW_W, FLOOR, '#b8bdb6');
  R(g, 0, FLOOR - 70, VIEW_W, 70, '#8e958e'); // wainscot
  R(g, 0, FLOOR - 71, VIEW_W, 2, '#6f766f');
  // ceiling + light panels
  R(g, 0, 0, VIEW_W, 22, '#d9dcd6');
  R(g, 0, 22, VIEW_W, 2, '#9aa09a');
  for (let x = 40; x < VIEW_W; x += 150) { R(g, x, 8, 90, 8, '#f6f8f2'); R(g, x, 16, 90, 2, '#c9cdc6'); }
  // windows with half-open blinds (behind the superior's desk and the team desks)
  for (const [wx, ww] of [[150, 150], [470, 150]] as const) {
    R(g, wx - 4, 52, ww + 8, 136, '#6c736c');
    R(g, wx, 56, ww, 128, '#cfe2ee');
    // distant city, soft
    for (let i = 0; i < 9; i++) { const bh = 30 + Math.floor(hash(wx + i, 3) * 50); R(g, wx + i * (ww / 9), 184 - bh, ww / 9 - 2, bh, i % 2 ? '#a9bccb' : '#b4c6d3'); }
    for (let y = 58; y < 120; y += 5) R(g, wx, y, ww, 3, '#e8ece6'); // blinds (upper half)
    R(g, wx, 120, ww, 1, '#8b928b');
    R(g, wx + ww / 2 - 1, 56, 3, 128, '#6c736c');
    R(g, wx - 6, 188, ww + 12, 4, '#9aa09a'); // sill
  }
  // daylight on the floor
  g.fillStyle = 'rgba(255,250,230,0.10)';
  g.beginPath(); g.moveTo(470, 188); g.lineTo(620, 188); g.lineTo(560, FLOOR); g.lineTo(380, FLOOR); g.closePath(); g.fill();
  // door (left)
  R(g, 16, FLOOR - 126, 62, 126, '#5c4b3d');
  R(g, 20, FLOOR - 122, 54, 122, '#8a6c52');
  R(g, 28, FLOOR - 112, 38, 34, '#c7d6dc'); // frosted pane
  R(g, 28, FLOOR - 112, 38, 2, '#e6eef0');
  R(g, 64, FLOOR - 66, 5, 3, '#d8c27a'); // handle
  // filing cabinets
  for (let i = 0; i < 2; i++) {
    const cx = 88 + i * 26;
    R(g, cx, FLOOR - 92, 24, 92, '#7b828a');
    for (let d = 0; d < 4; d++) { R(g, cx + 2, FLOOR - 90 + d * 23, 20, 20, '#8d949c'); R(g, cx + 9, FLOOR - 82 + d * 23, 6, 2, '#c3c8cd'); }
  }
  // team desks under the left window (low partitions, monitors)
  R(g, 140, FLOOR - 64, 190, 6, '#6e655b');
  R(g, 146, FLOOR - 58, 4, 58, '#4f4840'); R(g, 320, FLOOR - 58, 4, 58, '#4f4840');
  R(g, 138, FLOOR - 98, 194, 34, '#7f8a86'); // partition
  R(g, 138, FLOOR - 98, 194, 2, '#98a39f');
  for (const mx of [160, 232, 286]) { R(g, mx, FLOOR - 92, 26, 18, '#2c3036'); R(g, mx + 2, FLOOR - 90, 22, 14, '#4f6470'); R(g, mx + 11, FLOOR - 74, 4, 8, '#2c3036'); }
  R(g, 206, FLOOR - 70, 18, 4, '#eeeadf'); R(g, 208, FLOOR - 73, 16, 3, '#f6f2e6'); // paper stack
  // cork board (pins and blank notes only)
  R(g, 340, 92, 96, 62, '#7a5a3c'); R(g, 343, 95, 90, 56, '#b48a5c');
  for (const [nx, ny, c] of [[350, 102, '#f4efe0'], [376, 99, '#f7e9a0'], [404, 106, '#f4efe0'], [358, 126, '#e7eef4'], [392, 128, '#f4efe0']] as const) {
    R(g, nx, ny, 20, 16, c); R(g, nx + 9, ny + 1, 2, 2, '#c0392b');
    for (let l = 0; l < 3; l++) R(g, nx + 3, ny + 5 + l * 3, 12 - l * 3, 1, '#b8b2a0');
  }
  // the superior's desk (behind him) + chair + monitor + lamp + blank name plate
  R(g, 506, FLOOR - 92, 40, 50, '#2b2b30'); R(g, 510, FLOOR - 88, 32, 40, '#38383f'); // chair back
  R(g, 470, FLOOR - 46, 160, 8, '#5e4632');
  R(g, 470, FLOOR - 38, 160, 38, '#4d3928');
  R(g, 474, FLOOR - 34, 70, 30, '#563f2c'); R(g, 504, FLOOR - 21, 10, 2, '#c8b07a');
  R(g, 560, FLOOR - 80, 40, 26, '#25282d'); R(g, 562, FLOOR - 78, 36, 22, '#3f5560'); R(g, 576, FLOOR - 54, 8, 8, '#25282d');
  R(g, 486, FLOOR - 52, 24, 6, '#2f3237'); R(g, 488, FLOOR - 51, 20, 3, '#c9c2a8'); // blank name plate
  R(g, 610, FLOOR - 76, 3, 30, '#2a2a2a'); R(g, 602, FLOOR - 80, 16, 6, '#3d5a40'); // lamp
  R(g, 528, FLOOR - 50, 22, 4, '#eeeadf'); // papers
  // carpet
  R(g, 0, FLOOR, VIEW_W, VIEW_H - FLOOR, '#575c63');
  for (let x = 0; x < VIEW_W; x += 40) R(g, x, FLOOR, 1, VIEW_H - FLOOR, '#4e535a');
  for (let y = FLOOR + 18; y < VIEW_H; y += 20) R(g, 0, y, VIEW_W, 1, '#4e535a');
  R(g, 0, FLOOR, VIEW_W, 2, '#3f4349');
}

function hallway(g: G): void {
  R(g, 0, 0, VIEW_W, FLOOR, '#a9ada7');
  R(g, 0, FLOOR - 60, VIEW_W, 60, '#7d837c');
  R(g, 0, FLOOR - 61, VIEW_W, 2, '#626860');
  R(g, 0, 0, VIEW_W, 26, '#cfd2cc');
  R(g, 0, 26, VIEW_W, 3, '#8d928c');
  for (let x = 20; x < VIEW_W; x += 120) { R(g, x, 10, 70, 8, '#f4f6ef'); g.fillStyle = 'rgba(255,255,240,0.06)'; g.beginPath(); g.moveTo(x, 29); g.lineTo(x + 70, 29); g.lineTo(x + 100, FLOOR); g.lineTo(x - 30, FLOOR); g.closePath(); g.fill(); }
  // office doors with frosted glass and blank room plates
  for (const dx of [70, 300, 530]) {
    R(g, dx - 4, FLOOR - 128, 64, 128, '#59616a');
    R(g, dx, FLOOR - 124, 56, 124, '#77808a');
    R(g, dx + 8, FLOOR - 114, 40, 46, '#c3d0d6'); R(g, dx + 8, FLOOR - 114, 40, 2, '#e2eaee');
    R(g, dx + 46, FLOOR - 64, 5, 3, '#c9cdd2');
    R(g, dx + 14, FLOOR - 146, 28, 10, '#2d3540'); R(g, dx + 17, FLOOR - 143, 22, 4, '#8d97a3'); // blank plate
  }
  // notice board (pinned sheets, no writing) and a bench
  R(g, 168, 104, 100, 64, '#3f4c5a'); R(g, 171, 107, 94, 58, '#5c6b7a');
  for (const [nx, ny] of [[178, 112], [204, 116], [232, 111], [186, 138], [222, 140]] as const) { R(g, nx, ny, 22, 18, '#eeeae0'); R(g, nx + 10, ny + 1, 2, 2, '#2e86c1'); for (let l = 0; l < 3; l++) R(g, nx + 3, ny + 6 + l * 3, 14 - l * 4, 1, '#bdb8aa'); }
  R(g, 400, FLOOR - 28, 90, 6, '#4b5563'); R(g, 406, FLOOR - 22, 4, 22, '#373f4a'); R(g, 480, FLOOR - 22, 4, 22, '#373f4a');
  // water cooler
  R(g, 600, FLOOR - 60, 22, 60, '#d8dde2'); R(g, 602, FLOOR - 92, 18, 32, '#a9d4ee'); R(g, 604, FLOOR - 88, 4, 20, '#cfe9f8');
  // polished floor with soft reflections
  R(g, 0, FLOOR, VIEW_W, VIEW_H - FLOOR, '#8a8f8c');
  for (let x = 0; x < VIEW_W; x += 48) R(g, x, FLOOR, 1, VIEW_H - FLOOR, '#7e8380');
  for (let x = 20; x < VIEW_W; x += 120) R(g, x + 10, FLOOR + 12, 50, 2, '#a3a8a5');
  R(g, 0, FLOOR, VIEW_W, 2, '#666b68');
}

/** The booth is behind both actors. The table is a separate layer for the two different seating arrangements. */
const room = barArt.items.find(item => item.id === 'room')!;
const table = barArt.items.find(item => item.id === 'table')!;

// Never cache a partial background. The next frame picks up the decoded PNG automatically.
function bar(g: G): boolean {
  const image = readySheet(room.src);
  if (image) {
    g.drawImage(image, room.x, room.y);
    return true;
  }
  R(g, 0, 0, VIEW_W, VIEW_H, '#302035');
  R(g, 0, FLOOR, VIEW_W, VIEW_H - FLOOR, '#211825');
  R(g, 190, 188, 264, 77, '#692439');
  R(g, 190, 188, 264, 2, '#ae5960');
  R(g, 320, 0, 3, 118, '#96603b');
  R(g, 298, 118, 48, 18, '#c37745');
  R(g, 294, 136, 56, 4, '#ffd888');
  return false;
}

export function drawBarTable(g: G): void {
  const image = readySheet(table.src);
  if (image) g.drawImage(image, table.x, table.y);
  else {
    R(g, table.x, table.y, table.w, table.h, '#46202a');
    R(g, table.x, table.y, table.w, 4, '#ce854c');
  }
}

/** Small motes in the cone and a slow neon pulse. Both use scene time, frozen by pause. */
export function drawBarLight(g: G, t: number): void {
  g.save();
  g.globalAlpha = 0.10 + Math.sin(t * 1.8) * 0.055;
  const bloom = g.createRadialGradient(160, 98, 6, 160, 98, 66);
  bloom.addColorStop(0, '#ff469e');
  bloom.addColorStop(1, '#ff469e00');
  g.fillStyle = bloom;
  g.fillRect(94, 32, 132, 132);
  g.fillStyle = '#ffe5a0';
  for (let i = 0; i < 23; i++) {
    const f = (hash(i, 13) + t * (0.035 + hash(4, i) * 0.054)) % 1;
    const dx = (hash(8, i) - 0.5) * (46 + f * 118) + Math.sin(i + t * 0.7) * 4;
    g.globalAlpha = Math.sin(f * Math.PI) * (0.24 + 0.13 * Math.cos(i + t * 2));
    g.fillRect(Math.round(322 + dx), Math.round(142 + 93 * f), 1, 1);
  }
  g.restore();
}

export function drawTumbler(g: G, x: number, y: number, fill: number): void {
  R(g, x - 4, y - 9, 9, 10, '#1f1325');
  R(g, x - 3, y - 8, 7, 8, '#806579');
  if (fill > 0) {
    const h = Math.max(1, Math.round(6 * fill));
    R(g, x - 3, y - 1 - h, 7, h, '#bd5722');
    R(g, x - 2, y - 1 - h, 5, 1, '#ffce6b');
    R(g, x + 1, y - 1 - h, 2, Math.min(2, h), '#ffe6a2');
  }
  R(g, x - 3, y - 9, 7, 1, '#fff5cd');
  R(g, x - 3, y - 7, 1, 5, '#ffe5bf');
  R(g, x + 3, y - 8, 1, 6, '#aab8da');
  R(g, x - 3, y - 1, 7, 1, '#ffdba4');
}

const cache = new Map<string, HTMLCanvasElement>();

/** The cached 640x360 background of a scene. */
export function interludeBackground(scene: 'office' | 'hallway' | 'bar'): HTMLCanvasElement {
  let c = cache.get(scene);
  if (!c) {
    c = document.createElement('canvas');
    c.width = VIEW_W; c.height = VIEW_H;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    if (scene === 'office') office(g); else if (scene === 'hallway') hallway(g); else if (!bar(g)) return c;
    cache.set(scene, c);
  }
  return c;
}
