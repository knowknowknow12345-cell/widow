import { VIEW_H, VIEW_W } from '../camera/Camera';
import { stageTally, type AtPartsSave } from '../config/AtParts';
import type { HideoutDirector } from '../story/HideoutDirector';
import { MISSION_STATE, MISSION_TAG, type Mission, type MissionEntry } from '../story/Missions';
import { firstClears, ROUTE_IDS, ROUTES, routeTally } from '../story/Routes';
import { SELECT_TEXT } from '../story/RoutesText';
import { FONT, FONT_BOLD } from './Fonts';

/**
 * Mission screen (아지트 임무 선택): the hideout's case board seen up close. Case slips on the left joined by
 * Widow's pink thread, the open file on the right, keys at the bottom. Read only, code-drawn pixels.
 */
type G = CanvasRenderingContext2D;
const C = {
  board: '#0b0c18', grain: '#11132340', frame: '#1c1e34', frameLight: '#2e3152',
  slip: '#151830', slipOn: '#22193a', file: '#12142a', fileEdge: '#343860', line: '#262a4a',
  text: '#f4f1f8', dim: '#9a9cb8', faint: '#5c5f80',
  pink: '#ff4fa8', pinkSoft: '#ffb3dc', pinkDark: '#7a2a58', paper: '#d8d4de', paperDark: '#a9a5b6', red: '#d02838',
};
const R = (g: G, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const text = (g: G, s: string, x: number, y: number, c: string, font = FONT) => { g.font = font; g.fillStyle = c; g.fillText(s, x, y); };
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

const LIST = { x: 18, y: 50, w: 196, h: 62, gap: 14 };
const FILE = { x: 236, y: 24, w: 386, h: 298 };

/** Sagging pixel thread between two pins. */
function thread(g: G, x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    R(g, C.pink, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + Math.sin(k * Math.PI) * sag, 1, 1);
  }
}
const pin = (g: G, x: number, y: number) => { R(g, '#8a1f50', x - 1, y, 4, 3); R(g, C.pink, x - 1, y - 1, 3, 3); R(g, '#ffffff', x, y - 1, 1, 1); };

/** Night picture of the place, w×h. */
function photo(g: G, m: Mission, x: number, y: number, w: number, h: number, done: boolean): void {
  g.save();
  R(g, '#00000066', x - 1, y + 1, w + 6, h + 6);
  R(g, C.paper, x - 3, y - 3, w + 6, h + 6); R(g, C.paperDark, x - 3, y + h + 2, w + 6, 1);
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  R(g, '#161a38', x, y, w, h); R(g, '#241e44', x, y + h * 0.4, w, h);
  for (let i = 0; i < w / 5; i++) R(g, '#6a6e98', x + hash(i, 3) * w, y + hash(3, i) * h * 0.35, 1, 1);
  const s = h / 74, B = (c: string, bx: number, by: number, bw: number, bh: number) => R(g, c, x + bx * s, y + by * s, Math.max(1, Math.round(bw * s)), Math.max(1, Math.round(bh * s)));
  const W = w / s;
  if (m.photo === 'harbor') {
    for (const [mx, my, mw, mh] of [[2, 0, 6, 10], [1, 1, 8, 8], [0, 2, 10, 6]] as const) B('#d8d2ea', W - 26 + mx, 7 + my, mw, mh); // moon
    const wy = 52;
    for (const [cx, ch] of [[16, 40], [48, 34]] as const) { // cranes
      B('#0a0b18', cx, wy - ch, 3, ch); B('#0a0b18', cx + 9, wy - ch, 3, ch);
      B('#0a0b18', cx - 8, wy - ch, 40, 3); B('#0a0b18', cx + 26, wy - ch, 1, 14); B('#0a0b18', cx + 23, wy - ch + 14, 7, 4);
      B(C.pink, cx + 5, wy - ch - 2, 2, 2);
    }
    const box = ['#3a2a4c', '#26345a', '#4a2844', '#2c2c50'];
    for (let i = 0; i < 9; i++) for (let j = 0; j < 1 + Math.floor(hash(i, 9) * 3); j++) { B(box[(i + j) % 4], W - 70 + i * 13 - 26, wy - 7 - j * 7, 12, 6); }
    B('#0d1024', 0, wy, W, 30);
    for (let i = 0; i < 26; i++) B(i % 4 ? '#2a3260' : '#7a3a68', hash(i, 5) * W, wy + 3 + hash(5, i) * 18, 5 + hash(i, 1) * 8, 1);
  } else {
    for (let i = 0; i < 8; i++) { const bh = 14 + hash(i, 2) * 22; B('#12142c', i * W / 7 - 4, 74 - bh, W / 7 - 2, bh); }
    B('#0a0b18', W / 2 - 20, 16, 40, 58); B('#0a0b18', W / 2 - 1, 6, 2, 10); B('#c04060', W / 2 - 1, 5, 2, 2);
    for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) if (hash(r, c + 4) > 0.45) B(hash(c, r) > 0.8 ? '#c8a878' : '#34406e', W / 2 - 17 + c * 6, 20 + r * 6, 4, 3);
  }
  if (done) { // crossed out, like the photos on the hideout's board
    const n = Math.max(w, h);
    for (let d = 0; d < n; d++) { R(g, C.red, x + d * w / n, y + d * h / n, 2, 2); R(g, C.red, x + w - 2 - d * w / n, y + d * h / n, 2, 2); }
  }
  g.restore();
}

function slip(g: G, e: MissionEntry, x: number, y: number, on: boolean, blink: number): void {
  const { w, h } = LIST, done = e.status === 'done';
  R(g, '#00000070', x + 2, y + 3, w, h);
  R(g, on ? C.slipOn : C.slip, x, y, w, h);
  g.globalAlpha = on ? 1 : 0.6;
  photo(g, e.mission, x + 11, y + 11, 48, 38, done);
  text(g, e.mission.code, x + 74, y + 12, on ? C.pinkSoft : C.dim);
  text(g, e.mission.name, x + 74, y + 30, C.text, FONT_BOLD);
  const tag = MISSION_TAG[e.status];
  g.font = FONT;
  const tw = Math.ceil(g.measureText(tag).width) + 10;
  if (done) { R(g, C.faint, x + w - tw - 8, y + 9, tw, 16); R(g, on ? C.slipOn : C.slip, x + w - tw - 7, y + 10, tw - 2, 14); text(g, tag, x + w - tw - 3, y + 12, C.dim); }
  else { R(g, C.pink, x + w - tw - 8, y + 9, tw, 16); text(g, tag, x + w - tw - 3, y + 12, '#ffffff'); }
  g.globalAlpha = 1;
  if (on) {
    R(g, C.pink, x, y, w, 1); R(g, C.pink, x, y + h - 1, w, 1); R(g, C.pink, x, y, 3, h); R(g, C.pink, x + w - 1, y, 1, h);
    for (let i = 0; i < 5; i++) R(g, C.pink, x + w + 4 + i + blink, y + h / 2 - 4 + i, 1, 9 - i * 2); // toward the file
  } else { R(g, C.line, x, y, w, 1); R(g, C.line, x, y + h - 1, w, 1); R(g, C.line, x, y, 1, h); R(g, C.line, x + w - 1, y, 1, h); }
}

function file(g: G, e: MissionEntry, parts: AtPartsSave, wrap: (g: G, t: string, w: number) => string[]): void {
  const { x, y, w, h } = FILE, m = e.mission, done = e.status === 'done';
  R(g, '#00000080', x + 3, y + 4, w, h);
  R(g, '#1a1d38', x + 5, y - 4, w - 2, h); // sheet behind
  R(g, C.file, x, y, w, h);
  R(g, C.fileEdge, x, y, w, 1); R(g, C.fileEdge, x, y + h - 1, w, 1); R(g, C.fileEdge, x, y, 1, h); R(g, C.fileEdge, x + w - 1, y, 1, h);
  for (let i = 0; i < 9; i++) R(g, C.board, x + 5, y + 18 + i * 32, 4, 4); // binder holes
  const tx = x + 20;
  text(g, m.code, tx, y + 14, C.pink, FONT_BOLD);
  text(g, m.name, tx, y + 32, C.text, '24px Galmuri11Bold, Galmuri11, monospace');
  R(g, C.pink, tx, y + 62, 30, 2); R(g, C.line, tx + 30, y + 62, 180, 1);
  photo(g, m, x + w - 134, y + 16, 118, 74, done);
  const head = (t: string, yy: number) => { R(g, C.pink, tx, yy + 3, 3, 8); text(g, t, tx + 8, yy, C.pinkSoft); };
  head('습격 대상', y + 74);
  text(g, m.target, tx + 72, y + 74, C.text);
  let yy = y + 104;
  if (m.place) { head('장소', y + 92); text(g, m.place, tx + 72, y + 92, C.text); yy = y + 118; }
  head('임무 개요', yy); yy += 18;
  g.font = FONT;
  for (const p of m.outline) for (const ln of wrap(g, p, w - 48)) { text(g, ln, tx + 8, yy, C.text); yy += 15; }
  yy += 9;
  if (m.goal) {
    head('임무 목표', yy); yy += 18;
    for (const ln of wrap(g, m.goal, w - 48)) { text(g, ln, tx + 8, yy, C.text); yy += 15; }
  }
  // state line at the foot of the sheet
  R(g, C.line, tx, y + h - 34, w - 40, 1);
  head('상태', y + h - 24);
  text(g, MISSION_STATE[e.status], tx + 46, y + h - 24, done ? C.dim : C.pink, FONT_BOLD);
  // what is hidden there and what she has of it: numbers only (AT 파츠 명세 41)
  const n = stageTally(parts, m.id);
  if (n) {
    g.textAlign = 'right';
    text(g, `AT PARTS : ${n.parts[0]} / ${n.parts[1]}`, x + w - 136, y + h - 24, n.parts[0] === n.parts[1] ? C.pinkSoft : C.text);
    text(g, `AT CORE : ${n.cores[0]} / ${n.cores[1]}`, x + w - 20, y + h - 24, n.cores[0] === n.cores[1] ? C.pinkSoft : C.text);
    g.textAlign = 'left';
  }
}

/** The four routes the informant sent: one slip more on the board, leading to MISSION SELECT. */
function routeSlip(g: G, d: HideoutDirector, x: number, y: number, on: boolean, blink: number): void {
  const { w, h } = LIST;
  R(g, '#00000070', x + 2, y + 3, w, h); R(g, on ? C.slipOn : C.slip, x, y, w, h);
  g.globalAlpha = on ? 1 : 0.6;
  // four pins on a plan, one thread through them
  R(g, C.paper, x + 8, y + 8, 54, 44); R(g, '#1a1430', x + 11, y + 11, 48, 38);
  for (let i = 1; i < 6; i++) { R(g, '#2a2248', x + 11 + i * 8, y + 11, 1, 38); R(g, '#2a2248', x + 11, y + 11 + i * 7, 48, 1); }
  const at: [number, number][] = [[20, 19], [50, 17], [22, 41], [49, 39]];
  for (const [px, py] of at) thread(g, x + 35, y + 30, x + px, y + py, 1);
  at.forEach(([px, py], i) => { const c = ROUTES[ROUTE_IDS[i]].color; R(g, '#0a0714', x + px - 3, y + py - 3, 7, 7); R(g, c, x + px - 2, y + py - 2, 5, 5); R(g, '#ffffff', x + px - 1, y + py - 1, 1, 1); });
  text(g, SELECT_TEXT.title, x + 74, y + 12, on ? C.pinkSoft : C.dim); text(g, SELECT_TEXT.board, x + 74, y + 30, C.text, FONT_BOLD);
  g.globalAlpha = 1;
  const c = on ? C.pink : C.line;
  R(g, c, x, y, w, 1); R(g, c, x, y + h - 1, w, 1); R(g, c, x, y, on ? 3 : 1, h); R(g, c, x + w - 1, y, 1, h);
  if (on) for (let i = 0; i < 5; i++) R(g, C.pink, x + w + 4 + i + blink, y + h / 2 - 4 + i, 1, 9 - i * 2);
}

/** Its page: the four stages and how far she is in each (명세 16). */
function routeFile(g: G, d: HideoutDirector): void {
  const { x, y, w, h } = FILE, r = d.save.routes, tx = x + 20;
  R(g, '#00000080', x + 3, y + 4, w, h); R(g, '#1a1d38', x + 5, y - 4, w - 2, h); R(g, C.file, x, y, w, h);
  R(g, C.fileEdge, x, y, w, 1); R(g, C.fileEdge, x, y + h - 1, w, 1); R(g, C.fileEdge, x, y, 1, h); R(g, C.fileEdge, x + w - 1, y, 1, h);
  for (let i = 0; i < 9; i++) R(g, C.board, x + 5, y + 18 + i * 32, 4, 4);
  text(g, SELECT_TEXT.board, tx, y + 14, C.pink, FONT_BOLD);
  text(g, SELECT_TEXT.title, tx, y + 30, C.text, '24px Galmuri11Bold, Galmuri11, monospace');
  g.textAlign = 'right'; text(g, `${SELECT_TEXT.cleared} ${firstClears(r)} / ${ROUTE_IDS.length}`, x + w - 18, y + 14, C.pinkSoft, FONT_BOLD); g.textAlign = 'left';
  R(g, C.pink, tx, y + 60, 30, 2); R(g, C.line, tx + 30, y + 60, w - 68, 1);
  ROUTE_IDS.forEach((id, i) => {
    const q = ROUTES[id], p = r.stages[id], n = routeTally(d.save.atParts, id), yy = y + 70 + i * 55, off = !q.built;
    R(g, '#0d0f22', tx, yy, w - 38, 50); R(g, q.color, tx, yy, 3, 50); R(g, C.line, tx, yy + 49, w - 38, 1);
    g.globalAlpha = off ? 0.62 : 1;
    text(g, q.code, tx + 12, yy + 5, q.color, FONT_BOLD); text(g, q.route, tx + 80, yy + 5, C.dim); text(g, q.name, tx + 12, yy + 20, C.text, FONT_BOLD);
    text(g, `${SELECT_TEXT.midBoss}: ${p.midBoss ? SELECT_TEXT.yes : SELECT_TEXT.no}`, tx + 12, yy + 35, p.midBoss ? q.soft : C.dim);
    text(g, `${SELECT_TEXT.mission}: ${p.clear ? SELECT_TEXT.yes : SELECT_TEXT.no}`, tx + 178, yy + 35, p.clear ? q.soft : C.dim);
    g.textAlign = 'right';
    text(g, off ? SELECT_TEXT.building : `${SELECT_TEXT.parts} ${n.parts[0]} / ${n.parts[1]}`, x + w - 28, yy + 5, off ? '#d8b02c' : n.parts[0] === n.parts[1] ? q.soft : C.text);
    if (!off) text(g, `${SELECT_TEXT.core} ${n.cores[0]} / ${n.cores[1]}`, x + w - 28, yy + 20, n.cores[0] === n.cores[1] ? q.soft : C.text);
    g.textAlign = 'left'; g.globalAlpha = 1;
  });
}

export function drawMissionScreen(g: G, d: HideoutDirector, clock: number, wrap: (g: G, t: string, w: number) => string[]): void {
  const k = 1 - (1 - d.missionOpen) ** 3;
  g.save();
  g.globalAlpha = Math.min(1, d.missionOpen * 2.5);
  R(g, '#05060e', 0, 0, VIEW_W, VIEW_H);
  // the board comes closer: from a smaller sheet to the whole screen
  if (k < 1) { const s = 0.7 + 0.3 * k; g.translate(VIEW_W / 2 * (1 - s), VIEW_H / 2 * (1 - s)); g.scale(s, s); }
  g.textAlign = 'left'; g.textBaseline = 'top';
  // board surface and frame
  R(g, C.board, 0, 0, VIEW_W, VIEW_H);
  for (let i = 0; i < 900; i++) R(g, C.grain, hash(i, 1) * VIEW_W, hash(1, i) * VIEW_H, 2, 1);
  R(g, C.frame, 0, 0, VIEW_W, 6); R(g, C.frameLight, 0, 5, VIEW_W, 1);
  R(g, C.frame, 0, 0, 6, VIEW_H); R(g, C.frame, VIEW_W - 6, 0, 6, VIEW_H);
  // notes (scribbles only) under the list; the fourth slip pushes them down
  const low = d.routeRow ? 48 : 0;
  for (const [nx, y0, s] of [[30, 226, 1], [94, 238, 2], [158, 224, 3]] as const) {
    const ny = y0 + low;
    R(g, '#00000060', nx + 2, ny + 3, 44, 40); R(g, '#2b2a48', nx, ny, 44, 40);
    for (let i = 0; i < 4; i++) R(g, '#4a4a72', nx + 5, ny + 11 + i * 6, 16 + Math.floor(hash(i, s) * 18), 1);
  }
  text(g, '임무 선택', LIST.x, 20, C.text, FONT_BOLD);
  R(g, C.pink, LIST.x, 38, 24, 2); R(g, C.line, LIST.x + 24, 38, LIST.w - 24, 1);

  const blink = Math.floor(clock * 2.5) % 2, slipY = (i: number) => LIST.y + i * (LIST.h + LIST.gap);
  const px = LIST.x + 35, pinY = (i: number) => slipY(i) + 5, last = d.missions.length - (d.routeRow ? 0 : 1);
  thread(g, px, pinY(last), 116, 240 + low, 0); // behind the slips, down to the notes
  d.missions.forEach((e, i) => slip(g, e, LIST.x, slipY(i), i === d.selected, blink));
  const cur = d.missions[d.selected];
  if (cur) file(g, cur, d.save.atParts, wrap);
  if (d.routeRow) routeSlip(g, d, LIST.x, slipY(d.missions.length), d.onRoutes, blink);
  if (d.onRoutes) routeFile(g, d);
  // pins and thread: case to case, then the notes, and the open case to its file
  for (let i = 0; i < last; i++) thread(g, px, pinY(i), px, pinY(i + 1), 0);
  thread(g, 52, 228 + low, 116, 240 + low, 5); thread(g, 116, 240 + low, 180, 226 + low, 5);
  thread(g, LIST.x + LIST.w - 6, slipY(d.selected) + 4, FILE.x + 12, FILE.y + 6, 6);
  for (let i = 0; i <= last; i++) pin(g, px, pinY(i));
  pin(g, 52, 228 + low); pin(g, 116, 240 + low); pin(g, 180, 226 + low);
  pin(g, LIST.x + LIST.w - 6, slipY(d.selected) + 4); pin(g, FILE.x + 12, FILE.y + 6);

  // keys
  R(g, '#080913', 0, VIEW_H - 26, VIEW_W, 26); R(g, C.pinkDark, 0, VIEW_H - 26, VIEW_W, 1);
  let kx = LIST.x;
  const key = (cap: string, label: string, on = true) => {
    g.globalAlpha = on ? Math.min(1, d.missionOpen * 2.5) : 0.35;
    g.font = FONT;
    const cw = Math.ceil(g.measureText(cap).width) + 8;
    R(g, '#2a2c48', kx, VIEW_H - 21, cw, 16); R(g, '#4a4d78', kx, VIEW_H - 6, cw, 1);
    text(g, cap, kx + 4, VIEW_H - 19, C.text); text(g, label, kx + cw + 6, VIEW_H - 19, C.dim);
    kx += cw + 6 + Math.ceil(g.measureText(label).width) + 20;
  };
  key('↑↓', '임무 선택'); key('Z', d.onRoutes ? '열기' : '확인', d.onRoutes || cur?.status === 'available'); key('ESC', '닫기');
  g.restore();
}
