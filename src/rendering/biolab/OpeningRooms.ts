import art from '../../../assets/characters/stage04/labPeople.json';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import type { LabActor, Stage04Opening } from '../../story/Stage04Opening';
import { celAt } from '../FacilityPeople';
import { FONT, FONT_BOLD } from '../Fonts';
import { sheet } from '../StageArt';
import { F, glow, hash, line, mod, type G } from '../cheonhang/HarborDraw';
import { bh, bw, foot, hasB, put, tile } from './BiolabDraw';

/** Her own figure, for the camera pictures: drawn by the renderer that owns the sprite. */
export type PaintWidow = (g: G, x: number, feetY: number, scale: number) => void;
const FLOOR = 262, C = { ink: '#060a0a', d: '#0c1212', wall: '#17211f', panel: '#1f2e2b', edge: '#4b635b', light: '#9cc4b8', green: '#5a9c74', red: '#e0322a' };

/** The two pictures of the opening (명세 4): they fill the screen, the stage behind them is not shown. */
export function drawLabOpening(g: G, o: Stage04Opening, widow: PaintWidow): void {
  if (!o.place) { F(g, '#000000', 0, 0, VIEW_W, VIEW_H); return; }
  g.save();
  const s = o.shake > 0 ? Math.round(Math.sin(o.clock * 70) * 2.6 * o.shake) : 0;
  if (o.place === 'control') control(g, o, widow); else { g.translate(0, s); cells(g, o); }
  g.restore();
}

// ---------------------------------------------------------------- 중앙 관제실
const CAMS: readonly [number, number, number, number][] = [[42, 34, 88, 56], [42, 98, 88, 56], [138, 34, 88, 56], [138, 98, 88, 56], [416, 34, 88, 56], [416, 98, 88, 56]];
const MAIN = [238, 30, 166, 126] as const;
const CELLS = ['07', '12', '19', '23', '31', '36', '41', '57'];

function control(g: G, o: Stage04Opening, widow: PaintWidow): void {
  const t = o.clock, open = o.locks !== null, near = o.look; // she turns to the screens: the picture leans in with her
  const z = 1 + 0.1 * near * near * (3 - 2 * near);
  g.save();
  g.translate(321, 150); g.scale(z, z); g.translate(-321, -150);
  F(g, C.wall, -40, -40, 720, 440);
  // wall: plates, a cable tray, cold tubes
  for (let x = -32; x < 680; x += 64) { F(g, '#121a19', x, 0, 1, FLOOR); F(g, '#22312e', x + 1, 0, 1, FLOOR); }
  F(g, '#101716', -40, 0, 720, 18); for (let i = 0; i < 6; i++) F(g, i % 2 ? '#26332f' : '#1b2623', -40, 3 + i * 2, 720, 2);
  for (const x of [80, 300, 520]) { F(g, C.ink, x - 34, 19, 68, 5); const on = mod(t * 1.3 + x, 7) > 0.25; F(g, on ? '#f4fffa' : '#5a7a74', x - 32, 20, 64, 2); if (on) glow(g, x, 24, 70, '156,196,184', 0.1, 5); }
  F(g, '#0f1615', -40, 196, 720, FLOOR - 196); F(g, '#33463f', -40, 196, 720, 2);
  // the wall of screens
  F(g, C.ink, 32, 24, 482, 142); F(g, '#26342f', 34, 26, 478, 138); F(g, '#3c524a', 34, 26, 478, 1);
  CAMS.forEach(([x, y, w, h], i) => screen(g, x, y, w, h, t, i, (c) => camera(c, i, w, h, t, widow, open)));
  screen(g, MAIN[0], MAIN[1], MAIN[2], MAIN[3], t, 9, (c) => intruder(c, MAIN[2], MAIN[3], t, widow));
  locks(g, o, 524, 28);
  // furniture against the wall
  for (const x of [-10, 34, 598, 642]) put(g, 'server', x - bw('server') / 2, FLOOR - bh('server') + (x > 300 ? 30 : 0), 1);
  // floor
  F(g, '#0d1413', -40, FLOOR, 720, 140); F(g, '#5d786e', -40, FLOOR, 720, 1); F(g, '#263632', -40, FLOOR + 1, 720, 3);
  for (let i = 0; i < 9; i++) F(g, '#16201e', -40, FLOOR + 8 + i * i * 1.5, 720, 1);
  for (const [x, y, w, h] of [...CAMS, MAIN]) { g.fillStyle = 'rgba(140,220,180,0.035)'; g.fillRect(x + 4, FLOOR + 4, w - 8, 60); void y; void h; }
  consoleDesk(g, 96, t, 0); consoleDesk(g, 512, t, 3);
  for (const a of o.actors) actor(g, a, o.speaking === a.who);
  // the desk in front, dark against the light of the screens
  F(g, C.ink, 226, FLOOR + 38, 200, 90); F(g, '#1a2422', 228, FLOOR + 40, 196, 90); F(g, '#4e675f', 228, FLOOR + 40, 196, 1);
  for (let i = 0; i < 22; i++) F(g, i % 5 === 2 ? '#7a1416' : hash(i, Math.floor(t * 2)) > 0.6 ? C.light : '#2f423b', 236 + (i % 11) * 17, FLOOR + 46 + (i > 10 ? 8 : 0), 9, 4);
  g.restore();
  alarm(g, t, 0.1);
  edge(g);
}

function screen(g: G, x: number, y: number, w: number, h: number, t: number, i: number, paint: (g: G) => void): void {
  F(g, C.ink, x - 3, y - 3, w + 6, h + 6); F(g, '#4e675f', x - 2, y - 2, w + 4, 1);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
  paint(g);
  for (let q = 0; q < h; q += 2) F(g, 'rgba(0,6,4,0.26)', 0, q, w, 1);
  const roll = Math.floor(mod(t * 26 + i * 31, h * 2.4)); F(g, 'rgba(200,255,225,0.07)', 0, roll, w, 6);
  g.restore();
  F(g, 'rgba(220,255,240,0.10)', x, y, Math.round(w * 0.4), 1);
}
/** One corridor: walls running away, a lamp, what is left of the guards' machines. */
function corridor(g: G, w: number, h: number, i: number, tone: number): void {
  F(g, ['#0c1e17', '#0e241b', '#0b1a15'][i % 3], 0, 0, w, h);
  const cx = w * (0.4 + 0.2 * hash(i, 3)), cy = h * 0.42;
  g.fillStyle = `rgba(110,190,150,${0.1 + tone * 0.06})`; g.beginPath(); g.moveTo(0, h); g.lineTo(cx - w * 0.1, cy + h * 0.14); g.lineTo(cx + w * 0.1, cy + h * 0.14); g.lineTo(w, h); g.fill();
  for (const [a, b] of [[0, 0], [w, 0], [0, h], [w, h]] as const) line(g, '#2f5f4a', a, b, cx + (a ? 1 : -1) * w * 0.1, cy + (b ? 1 : -1) * h * 0.14, 1);
  F(g, '#1d3f31', cx - w * 0.1, cy - h * 0.14, w * 0.2, h * 0.28); F(g, '#c8ffe0', cx - w * 0.08, 5, w * 0.16, 2);
  for (const k of [0.3, 0.62]) { const q = k * k; F(g, '#245040', (cx - w * 0.1) * (1 - q), cy * (1 - q) - h * 0.14 * q, 1, h * (0.3 + 0.6 * (1 - q))); }
}
function camera(g: G, i: number, w: number, h: number, t: number, widow: PaintWidow, open: boolean): void {
  if (i === 3 || i === 4) { // no picture: cut, nothing but noise
    for (let q = 0; q < 170; q++) { const v = hash(q, Math.floor(t * 14) + i); F(g, v > 0.6 ? '#7fae98' : v > 0.3 ? '#2c4a3e' : '#0c1a15', hash(q, i + Math.floor(t * 14)) * w, hash(i, q * 3 + Math.floor(t * 14)) * h, 6, 1); }
    F(g, C.ink, w / 2 - 24, h / 2 - 7, 48, 14); g.font = FONT; g.textAlign = 'center'; g.fillStyle = '#ff9a7a'; g.fillText('NO SIGNAL', w / 2, h / 2 + 4); return;
  }
  corridor(g, w, h, i, 1);
  if (i === 1) { // the cells, and somebody behind the bars
    for (let k = 0; k < 3; k++) { F(g, '#06120d', 12 + k * 26, 14, 18, 36); F(g, '#3f7a60', 12 + k * 26, 14, 18, 1); for (let b = 0; b < 4; b++) F(g, '#3a6a55', 14 + k * 26 + b * 4, 15, 1, 34); if (Math.floor(t * 0.7 + k) % 3) { F(g, '#d8ffe8', 17 + k * 26, 24, 2, 1); F(g, '#d8ffe8', 22 + k * 26, 24, 2, 1); } }
    if (open) F(g, `rgba(224,50,42,${0.16 + 0.1 * Math.sin(t * 6)})`, 0, 0, w, h);
  } else if (i === 0 || i === 5) { // guards on the ground
    for (let k = 0; k < 2 + (i === 5 ? 1 : 0); k++) { const x = 14 + k * 26, y = h - 9 - (k % 2) * 5; F(g, '#06100c', x, y, 19, 5); F(g, '#5a8a74', x + 1, y, 15, 1); F(g, '#06100c', x + 17, y - 2, 6, 6); }
    if (i === 5) line(g, '#8fd0b0', 60, 40, 74, 33, 1);
  } else if (i === 2) { const u = mod(t, 5.2); if (u < 1.5) widow(g, -20 + u * 90, h - 4, 0.5); }
  label(g, `CAM 0${i + 1}`, w);
}
function label(g: G, s: string, w: number): void { g.font = FONT; g.textAlign = 'left'; F(g, 'rgba(4,12,9,0.85)', 1, 1, 42, 13); g.fillStyle = '#c8ffe0'; g.fillText(s, 4, 11); void w; }
/** The big one: the woman who is coming. */
function intruder(g: G, w: number, h: number, t: number, widow: PaintWidow): void {
  corridor(g, w, h, 1, 1.4);
  for (let k = 0; k < 3; k++) { const x = 6 + k * 54, y = h - 15 + (k % 2) * 6; F(g, '#06100c', x, y, 32, 7); F(g, '#5a8a74', x + 2, y, 26, 1); F(g, '#06100c', x + 29, y - 2, 9, 9); }
  widow(g, w * 0.5, h - 8, 1.12);
  const m = Math.floor(t * 2) % 2 ? '#ff6a52' : '#a02a22', x0 = w / 2 - 38, y0 = 12, x1 = w / 2 + 40, y1 = h - 4;
  for (const [x, y, a, b] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) { F(g, m, a > 0 ? x : x - 12, y, 12, 2); F(g, m, x - (a < 0 ? 2 : 0), b > 0 ? y : y - 12, 2, 12); }
  label(g, 'CAM 07', w); g.font = FONT_BOLD; g.textAlign = 'right'; g.fillStyle = '#ff8a74'; g.fillText('INTRUDER', w - 5, 12);
  if (mod(t, 3.1) < 0.12) F(g, 'rgba(200,255,225,0.10)', 0, h * 0.3, w, 22);
}
/** The state of the cells: green and shut, until she says so. */
function locks(g: G, o: Stage04Opening, x: number, y: number): void {
  const t = o.locks;
  F(g, C.ink, x - 3, y - 3, 92, 124); F(g, '#1f2e2b', x - 1, y - 1, 88, 120); F(g, '#4e675f', x - 1, y - 1, 88, 1);
  g.font = FONT_BOLD; g.textAlign = 'left'; g.fillStyle = t === null ? '#a6e8c4' : '#ff9a7a'; g.fillText('ISOLATION', x + 6, y + 12);
  CELLS.forEach((c, i) => {
    const on = t !== null && t > i * 0.13, yy = Math.floor(y + 18 + i * 12.5), blink = on && t! < i * 0.13 + 0.3;
    F(g, '#101817', x + 4, yy, 78, 11); F(g, on ? (blink ? '#ffd0c0' : C.red) : '#3f9a68', x + 6, yy + 3, 6, 6);
    g.font = FONT; g.fillStyle = '#a6beaf'; g.fillText(c, x + 17, yy + 10); g.fillStyle = on ? '#ff8a74' : '#6fbf92'; g.fillText(on ? 'OPEN' : 'LOCKED', x + 36, yy + 10);
  });
  if (t !== null) glow(g, x + 40, y + 70, 90, '224,50,42', 0.16, 5);
}
function consoleDesk(g: G, x: number, t: number, i: number): void {
  F(g, C.ink, x - 48, FLOOR - 44, 96, 45); F(g, '#22312e', x - 46, FLOOR - 42, 92, 42); F(g, '#5d786e', x - 46, FLOOR - 42, 92, 1); F(g, '#18221f', x - 40, FLOOR - 30, 80, 24);
  for (let k = 0; k < 14; k++) F(g, hash(k + i, Math.floor(t * 3)) > 0.5 ? (k % 4 ? C.light : C.red) : '#33463f', x - 36 + (k % 7) * 11, FLOOR - 25 + (k > 6 ? 8 : 0), 6, 4);
  for (const d of [-26, 6]) { F(g, C.ink, x + d - 2, FLOOR - 70, 28, 22); F(g, '#0c1f18', x + d, FLOOR - 68, 24, 18); for (let k = 0; k < 4; k++) F(g, '#5fae86', x + d + 3, FLOOR - 65 + k * 4, 6 + hash(k + i, Math.floor(t * 1.5)) * 12, 1); F(g, C.ink, x + d + 9, FLOOR - 48, 6, 6); }
}

function actor(g: G, a: LabActor, speaking: boolean): void {
  const clips = art.people[a.who] as Record<string, { frames: number[]; ticks: number[]; loop: boolean }>, clip = clips[a.pose === 'stand' && speaking ? 'talk' : a.pose] ?? clips.stand;
  // bodies move while they speak or work; otherwise they only breathe
  const still = !speaking && (a.pose === 'alarm' || a.pose === 'point'), cel = still ? clip.frames[1] : celAt(clip, a.t * 60);
  g.save(); g.translate(Math.round(a.x), FLOOR + 6);
  F(g, 'rgba(3,6,6,0.6)', -17, -3, 34, 4);
  g.scale(a.facing, 1);
  g.drawImage(sheet(art.src), (cel % art.cols) * art.w, Math.floor(cel / art.cols) * art.h, art.w, art.h, -art.anchor[0], -art.anchor[1], art.w, art.h);
  g.restore();
}

// ---------------------------------------------------------------- the isolation block: every door goes up
function cells(g: G, o: Stage04Opening): void {
  const t = o.clock, F0 = 288;
  F(g, '#0c1211', 0, -4, VIEW_W, VIEW_H + 8);
  for (let y = 0; y < 60; y += 12) F(g, y % 24 ? '#121a19' : '#0f1615', 0, y, VIEW_W, 11);
  F(g, '#2b3b36', 0, 58, VIEW_W, 3); F(g, C.ink, 0, 61, VIEW_W, 4);
  for (let i = 0; i < 9; i++) F(g, i % 2 ? '#c9a23a' : '#0b0f0e', i * 76 - 20 + 0, 66, 76, 5);
  o.doors.forEach((k, i) => {
    const w = 104, x = 12 + i * 128, y = 84, h = F0 - y, up = Math.round(h * k), lit = k > 0;
    F(g, C.ink, x - 9, y - 12, w + 18, h + 12); F(g, '#33463f', x - 7, y - 10, w + 14, h + 10); F(g, '#5d786e', x - 7, y - 10, w + 14, 1); F(g, '#1c2825', x - 3, y - 4, w + 6, h + 4);
    // the dark inside
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    F(g, '#030505', x, y, w, h);
    if (lit) {
      F(g, '#160709', x, F0 - 34, w, 34); for (let q = 0; q < 6; q++) F(g, 'rgba(110,20,24,0.10)', x + q * 6, y + q * 14, w - q * 12, h);
      for (let q = 0; q < 5; q++) line(g, '#2c1013', x + 18 + q * 9, y + 60 + (q % 2) * 14, x + 10 + q * 9, y + 104 + (q % 2) * 10, 1);
      inmate(g, x + w / 2 + (i % 2 ? 12 : -10), F0, i, t, o.eyes, i % 2 ? -1 : 1);
    }
    // the leaf
    if (up < h) {
      g.translate(0, -up);
      F(g, '#263430', x, y, w, h); F(g, '#3f554c', x + 2, y + 2, w - 4, 2); F(g, '#18211e', x, y + h - 14, w, 14);
      for (let q = 0; q < 10; q++) { g.fillStyle = q % 2 ? '#c9a23a' : '#10100c'; g.beginPath(); g.moveTo(x + q * 12 - 6, y + h); g.lineTo(x + q * 12 + 2, y + h - 11); g.lineTo(x + q * 12 + 14, y + h - 11); g.lineTo(x + q * 12 + 6, y + h); g.fill(); }
      F(g, '#1a2421', x + 8, y + 16, w - 16, 76); F(g, '#40574e', x + 8, y + 16, w - 16, 1); F(g, C.ink, x + 26, y + 30, w - 52, 22); for (let b = 0; b < 6; b++) F(g, '#54706a', x + 31 + b * 8, y + 30, 3, 22);
      if (Math.floor(t * 1.2 + i) % 4) { F(g, '#ffe4d0', x + 40, y + 41, 4, 2); F(g, '#ffe4d0', x + 53, y + 41, 4, 2); }
      g.font = '24px Galmuri11Bold, Galmuri11, monospace'; g.textAlign = 'center'; g.fillStyle = '#8fa99c'; g.fillText(CELLS[(i * 2 + 1) % 8], x + w / 2, y + 84);
      F(g, '#1a2421', x + 8, y + 104, w - 16, 74); F(g, '#40574e', x + 8, y + 104, w - 16, 1);
      for (const [a, b] of [[14, 22], [w - 18, 22], [14, 82], [w - 18, 82], [14, 110], [w - 18, 110], [14, 168], [w - 18, 168]]) { F(g, C.ink, x + a, y + b, 5, 5); F(g, '#6a857a', x + a + 1, y + b + 1, 2, 2); }
      for (let q = 0; q < 4; q++) line(g, '#0f1614', x + 26 + q * 9 + i * 3, y + 118, x + 18 + q * 9 + i * 3, y + 152 - q * 5, 1);
    }
    g.restore();
    // its lamp
    const on = lit && mod(t * 2.2 + i * 0.3, 1) < 0.7; F(g, C.ink, x + w / 2 - 13, y - 30, 26, 14); F(g, lit ? (on ? '#ff5a48' : '#7a1416') : '#3f9a68', x + w / 2 - 10, y - 27, 20, 8);
    if (on) glow(g, x + w / 2, y - 22, 74, '224,50,42', 0.26, 6);
    if (k > 0 && k < 1) for (let q = 0; q < 9; q++) { const u = mod(t * 1.7 + q / 9, 1); g.fillStyle = `rgba(166,190,175,${(0.3 * (1 - u)).toFixed(3)})`; g.fillRect(Math.round(x + hash(q, i) * w + (hash(i, q) - 0.5) * 40 * u), Math.round(F0 - 6 - u * 26), 7, 5); }
  });
  F(g, '#101817', 0, F0, VIEW_W, VIEW_H - F0 + 4); F(g, '#6a857a', 0, F0, VIEW_W, 1); F(g, '#26332f', 0, F0 + 1, VIEW_W, 4);
  o.doors.forEach((k, i) => { if (k > 0.2) { g.fillStyle = `rgba(224,50,42,${(0.09 * k).toFixed(3)})`; g.beginPath(); g.moveTo(14 + i * 128, F0 + 2); g.lineTo(114 + i * 128, F0 + 2); g.lineTo(136 + i * 128, VIEW_H); g.lineTo(-8 + i * 128, VIEW_H); g.fill(); } });
  if (hasB('tag')) foot(g, 'tag', 330, F0 + 18);
  if (hasB('floor1')) { /* tissue has begun to come out of the last one */ tile(g, 'floor1', 540, F0 - bh('floor1') + 6, Math.min(92, bw('floor1')), bh('floor1')); }
  alarm(g, t, 0.14);
  edge(g);
}

/** Somebody who used to be somebody, standing in the dark: an outline, a wet edge of red light, two eyes. */
function inmate(g: G, x: number, floor: number, i: number, t: number, awake: number, face: number): void {
  const sway = Math.sin(t * 1.1 + i * 2) * 2, up = Math.round(awake * 5), top = floor - 112 - (i % 3) * 9 - up;
  g.save(); g.translate(Math.round(x), 0); g.scale(face, 1);
  const body = (ox: number, c: string): void => {
    g.fillStyle = c; g.beginPath();
    for (const [k, [a, b]] of ([[-13, floor], [-15, floor - 44], [-20, top + 44], [-25, top + 26], [-12, top + 15], [-7 + sway, top + 13], [-10 + sway, top + 2], [-3 + sway, top - 8], [7 + sway, top - 7], [11 + sway, top + 4], [7 + sway, top + 13], [14, top + 18], [27, top + 32], [31, floor - 50], [36, floor - 22 - awake * 14], [28, floor - 26 - awake * 14], [20, top + 48], [13, floor - 44], [15, floor], [4, floor], [1, floor - 38], [-3, floor]] as [number, number][]).entries()) if (k) g.lineTo(a + ox, b); else g.moveTo(a + ox, b);
    g.fill();
  };
  body(-2, '#5a171b'); body(0, '#0c0708');
  F(g, '#241012', -10, top + 32, 14, 3); F(g, '#241012', -8, top + 42, 13, 3); // ribs
  for (let q = 0; q < 3; q++) F(g, '#6e2029', 27 + q * 3, floor - 24 + q * 3 - Math.round(awake * 14), 2, 8); // claws
  if (awake > 0.05) { g.globalAlpha = awake; const b = mod(t * 0.4 + i * 0.37, 1) < 0.05 ? 1 : 3; F(g, '#fff2e0', 0 + sway, top + 2, 4, b); F(g, '#fff2e0', 6 + sway, top + 2, 3, b); g.globalAlpha = 1; glow(g, 4 + sway, top + 3, 16, '255,150,110', 0.3 * awake, 4); }
  g.restore();
}

/** Red light that comes and goes slowly (no flashing). */
function alarm(g: G, t: number, a: number): void { g.fillStyle = `rgba(160,20,18,${(a * (0.5 + 0.5 * Math.sin(t * 2.6))).toFixed(3)})`; g.fillRect(0, -4, VIEW_W, VIEW_H + 8); }
let frame: HTMLCanvasElement | null = null;
function edge(g: G): void {
  if (!frame) {
    frame = document.createElement('canvas'); frame.width = VIEW_W; frame.height = VIEW_H;
    const c = frame.getContext('2d')!, d = c.createImageData(VIEW_W, VIEW_H);
    for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) { const k = Math.min(1, Math.max(0, Math.hypot((x / VIEW_W) * 2 - 1, ((y / VIEW_H) * 2 - 1) * 0.9) - 0.7) / 0.6), i = (y * VIEW_W + x) * 4; d.data[i + 1] = 5; d.data[i + 2] = 5; d.data[i + 3] = Math.floor(k * 10 + ((x + y) % 2) * 0.5) * 21; }
    c.putImageData(d, 0, 0);
  }
  g.drawImage(frame, 0, 0);
}
