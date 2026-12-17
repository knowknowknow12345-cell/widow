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

function bar(g: G): void {
  // brick wall, low warm light
  R(g, 0, 0, VIEW_W, FLOOR, '#2e1f1c');
  for (let y = 0; y < FLOOR; y += 8) {
    const off = (y / 8) % 2 ? 0 : 10;
    for (let x = -off; x < VIEW_W; x += 20) {
      const v = hash(x, y);
      R(g, x + 1, y + 1, 18, 6, v < 0.33 ? '#3d2824' : v < 0.66 ? '#432c27' : '#382521');
    }
  }
  R(g, 0, 0, VIEW_W, 16, '#1a1312'); // low ceiling
  for (let x = 0; x < VIEW_W; x += 64) R(g, x, 16, 6, 6, '#241a18'); // beams
  // stairs up to the street door (left; Widow leaves this way)
  R(g, 0, FLOOR - 170, 96, 170, '#1d1615');
  for (let i = 0; i < 9; i++) R(g, 0, FLOOR - 18 - i * 18, 96 - i * 9, 18, i % 2 ? '#2a201d' : '#30241f');
  for (let i = 0; i < 9; i++) R(g, 0, FLOOR - 18 - i * 18, 96 - i * 9, 2, '#4a3a30');
  R(g, 8, FLOOR - 236, 44, 70, '#120d0c'); R(g, 10, FLOOR - 234, 40, 66, '#3a2c22'); // door at the top
  R(g, 12, FLOOR - 230, 36, 12, '#6d5a3a');
  R(g, 96, FLOOR - 172, 4, 172, '#3a2a24'); // railing post
  // back bar: shelves of bottles (right)
  R(g, 470, 54, 170, 150, '#24181a');
  for (const sy of [86, 128, 170]) {
    R(g, 470, sy, 170, 4, '#5a3b2a');
    for (let bx = 476; bx < 634; bx += 11) {
      const v = hash(bx, sy), h = 18 + Math.floor(v * 12);
      const c = v < 0.25 ? '#2f5a3a' : v < 0.5 ? '#7a4a1e' : v < 0.75 ? '#5a2a3a' : '#a08a4a';
      R(g, bx, sy - h, 7, h, c); R(g, bx + 2, sy - h - 5, 3, 5, c); R(g, bx + 1, sy - h + 3, 1, h - 6, 'rgba(255,240,210,0.25)');
    }
  }
  // counter in front of the shelves
  R(g, 456, FLOOR - 62, 184, 8, '#6a4630'); R(g, 456, FLOOR - 54, 184, 54, '#3b2619');
  for (let x = 470; x < 640; x += 34) R(g, x, FLOOR - 50, 2, 46, '#2c1c13');
  // stools
  for (const sx of [478, 532, 586]) { R(g, sx, FLOOR - 40, 22, 5, '#7a2e2e'); R(g, sx + 9, FLOOR - 35, 4, 35, '#2a2a2a'); }
  // neon (a glass outline, no letters)
  g.fillStyle = 'rgba(255,90,170,0.16)'; g.fillRect(150, 50, 60, 62);
  for (const [x, y, w, h] of [[160, 60, 40, 3], [160, 60, 3, 18], [197, 60, 3, 18], [163, 77, 34, 3], [178, 80, 3, 18], [168, 98, 24, 3]] as const) R(g, x, y, w, h, '#ff6fb8');
  // the corner booth: bench backs behind the table (dark red leather)
  R(g, BAR_TABLE.x0 - 26, FLOOR - 74, BAR_TABLE.x1 - BAR_TABLE.x0 + 52, 8, '#5e1f24');
  R(g, BAR_TABLE.x0 - 26, FLOOR - 66, BAR_TABLE.x1 - BAR_TABLE.x0 + 52, 66, '#4a171b');
  for (let x = BAR_TABLE.x0 - 20; x < BAR_TABLE.x1 + 24; x += 22) R(g, x, FLOOR - 62, 1, 36, '#3a1115');
  R(g, BAR_TABLE.x0 - 26, FLOOR - 28, BAR_TABLE.x1 - BAR_TABLE.x0 + 52, 4, '#6b2a2e'); // seat edge
  // pendant lamp over the table + warm cone
  const lx = (BAR_TABLE.x0 + BAR_TABLE.x1) / 2;
  R(g, lx - 1, 16, 2, 118, '#111');
  R(g, lx - 14, 134, 28, 8, '#2b2b2b'); R(g, lx - 10, 142, 20, 2, '#ffd58a');
  const cone = g.createLinearGradient(0, 142, 0, FLOOR);
  cone.addColorStop(0, 'rgba(255,200,120,0.28)'); cone.addColorStop(1, 'rgba(255,200,120,0.04)');
  g.fillStyle = cone;
  g.beginPath(); g.moveTo(lx - 12, 142); g.lineTo(lx + 12, 142); g.lineTo(BAR_TABLE.x1 + 40, FLOOR); g.lineTo(BAR_TABLE.x0 - 40, FLOOR); g.closePath(); g.fill();
  // floor: dark planks
  R(g, 0, FLOOR, VIEW_W, VIEW_H - FLOOR, '#2a1d17');
  for (let y = FLOOR + 6; y < VIEW_H; y += 9) R(g, 0, y, VIEW_W, 1, '#22160f');
  for (let x = 0; x < VIEW_W; x += 57) R(g, x + ((x / 57) % 2) * 20, FLOOR, 1, VIEW_H - FLOOR, '#22160f');
  R(g, 0, FLOOR, VIEW_W, 2, '#1a110c');
}

/** The table drawn over the seated characters (its top surface and front). */
export function drawBarTable(g: G): void {
  const t = BAR_TABLE;
  R(g, t.x0, t.top, t.x1 - t.x0, 4, '#7a5236');
  R(g, t.x0, t.top, t.x1 - t.x0, 1, '#9a6c48');
  R(g, t.x0, t.front, t.x1 - t.x0, FLOOR - t.front, '#3e2618');
  R(g, t.x0 + 4, t.front + 3, t.x1 - t.x0 - 8, 1, '#4e321f');
  R(g, t.x0, t.front, t.x1 - t.x0, 1, '#2a180f');
  // warm light on the table top
  g.fillStyle = 'rgba(255,210,140,0.18)';
  g.fillRect(t.x0 + 30, t.top, t.x1 - t.x0 - 60, 3);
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
    if (scene === 'office') office(g); else if (scene === 'hallway') hallway(g); else bar(g);
    cache.set(scene, c);
  }
  return c;
}
