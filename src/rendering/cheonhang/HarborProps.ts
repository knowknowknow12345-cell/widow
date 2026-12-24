import type { Prop } from '../../stages/StageData';
import type { CheonhangPropKind } from '../../stages/CheonhangStage';
import { FONT, FONT_BOLD } from '../Fonts';
import { CHEONHANG as C, drawChMark } from '../CheonhangMark';
import { F, artH, artW, blit, cone, glow, hash, hasArt, hazard, line, mod, stand, type G } from './HarborDraw';

/**
 * Scenery of STAGE 02 (명세 4–7, 32–37). A prop stands on its (x, y), centred; `w` = width in px where the
 * kind repeats. Static pictures go into the terrain chunks, blinking and moving ones are drawn every frame.
 * What is written on them is limited to the company name, safety notices and numbers: the holding area tells
 * by its things alone that people were kept here not long ago (명세 36).
 */
const BIG = '24px Galmuri11Bold, Galmuri11, monospace';
const LIGHT = { warm: '255,190,110', cool: '150,220,232', red: '255,70,60' } as const;
type Tone = keyof typeof LIGHT;
const tone = (p: Prop): Tone => (p.text === 'cool' || p.text === 'red' ? p.text : 'warm');

const text = (g: G, s: string, x: number, y: number, c: string, font = FONT, align: CanvasTextAlign = 'center'): void => {
  g.font = font; g.textAlign = align; g.textBaseline = 'top'; g.fillStyle = c;
  g.fillText(s, Math.round(x), Math.round(y));
  g.textBaseline = 'alphabetic';
};

/** The cells of the holding area are `CELL_STEP` px wide, bars `CELL_BARS` px from the room's grid (room art 'cells'). */
export const CELL_STEP = 128;
const CELL_IN = 14, CELL_TOP = 98, CELL_FLOOR = 236, CELL_ROOM = 256;
/** Draws `put` inside the cell at x (its middle), then the bars in front of it again. `floor`: the corridor floor. */
function behindBars(g: G, x: number, floor: number, put: () => void): void {
  const left = Math.floor(x / CELL_STEP) * CELL_STEP + CELL_IN, top = floor - CELL_ROOM + CELL_TOP, stop = floor - CELL_ROOM + CELL_FLOOR;
  g.save(); g.beginPath(); g.rect(left + 4, top + 4, 92, stop - top - 4); g.clip();
  put();
  for (let u = left + 9; u < left + 98; u += 10) { F(g, '#333e49', u, top, 3, stop - top); F(g, '#56636f', u, top, 1, stop - top); }
  for (const y of [30, 92]) { F(g, '#2a333d', left, top + y, 100, 4); F(g, '#4b5967', left, top + y, 100, 1); }
  F(g, '#3a2620', left + 60, top + 52, 14, 14); F(g, '#6a4432', left + 61, top + 53, 12, 1); F(g, '#0a0e13', left + 66, top + 57, 2, 5);
  g.restore();
}

/** Reach of the static picture around (x, y): left/right, up, down. */
const REACH: Partial<Record<CheonhangPropKind, [number, number, number]>> = {
  lampPost: [70, 180, 8], floodLight: [130, 140, 8], wallLamp: [80, 16, 220], gantry: [60, 440, 8], hollow: [170, 140, 4], pipeRun: [40, 900, 4], ladder: [20, 900, 4], cable: [20, 900, 4], scrawl: [64, 150, 20],
  chLogo: [180, 90, 60], hook: [20, 620, 50], cellOpen: [70, 160, 4], derrick: [400, 310, 4],
};

export function propBounds(p: Prop): { x: number; y: number; w: number; h: number } {
  const r = REACH[p.kind as CheonhangPropKind];
  if (r) return { x: p.x - r[0], y: p.y - r[1], w: r[0] * 2, h: r[1] + r[2] }; // generous: chunks clip
  const w = Math.max(p.w ?? 0, hasArt(p.kind) ? artW(p.kind) : 60) + 24, h = hasArt(p.kind) ? artH(p.kind) + 20 : 120;
  return { x: p.x - w / 2, y: p.y - h, w, h: h + 8 };
}

/** Repeats a sprite sideways over `w`, standing on the floor. */
function row(g: G, n: string, x: number, floor: number, w: number): void {
  const aw = artW(n), x0 = Math.round(x - w / 2);
  for (let i = 0; i < w; i += aw) blit(g, n, x0 + i, floor - artH(n), 0, 0, Math.min(aw, w - i));
}
/** Repeats a sprite upwards over `h`. */
function column(g: G, n: string, x: number, floor: number, h: number): void {
  const aw = artW(n), ah = artH(n);
  for (let i = 0; i < h; i += ah) { const part = Math.min(ah, h - i); blit(g, n, x - aw / 2, floor - i - part, 0, ah - part, aw, part); }
}

export function drawStaticProp(g: G, p: Prop): void {
  const x = Math.round(p.x), y = Math.round(p.y);
  switch (p.kind as CheonhangPropKind) {
    case 'gate': {
      stand(g, 'gate', x, y);
      const top = y - artH('gate');
      drawChMark(g, x - 156, top + 57, 2, '#bff0ec', '#4fb0b4');
      text(g, '천항그룹', x - 78, top + 45, '#f2fbff', BIG);
      text(g, 'CHEONHANG GROUP', x + 76, top + 51, '#9fdcd8', FONT_BOLD);
      glow(g, x, top + 58, 190, '120,220,232', 0.1, 5);
      break;
    }
    case 'chLogo': {
      const s = p.w ? Math.max(1, Math.round(p.w / 40)) : 2;
      drawChMark(g, x, y - 20, s, p.text ?? '#2f5a70', p.text ?? '#24485c');
      break;
    }
    case 'fence': case 'railing': row(g, p.kind, x, y, p.w ?? artW(p.kind)); break;
    case 'pipeRun': case 'ladder': column(g, p.kind, x, y, p.w ?? artH(p.kind)); break;
    case 'lampPost':
      cone(g, x + 14, y - 158, 6, 52, 158, LIGHT.warm, 0.24); glow(g, x + 14, y - 158, 26, LIGHT.warm, 0.4);
      stand(g, 'lampPost', x, y); break;
    case 'floodLight':
      stand(g, 'floodLight', x, y);
      for (const d of [-1, 1] as const) { // both heads look down the lane
        g.fillStyle = 'rgba(255,226,170,0.05)';
        for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + d * 14, y - 120); g.lineTo(x + d * (126 - i * 14), y); g.lineTo(x + d * (22 + i * 9), y); g.closePath(); g.fill(); }
        glow(g, x + d * 15, y - 120, 20, '255,226,170', 0.4);
      }
      break;
    case 'wallLamp': {
      const c = LIGHT[tone(p)];
      F(g, C.black, x - 9, y - 7, 18, 9); F(g, C.steelLight, x - 8, y - 6, 16, 3); F(g, C.steelMid, x - 7, y - 3, 14, 3);
      cone(g, x, y + 3, 6, 46, 190, c, 0.2); glow(g, x, y + 3, 22, c, 0.42);
      F(g, `rgb(${c})`, x - 6, y, 12, 3); F(g, '#fff6e2', x - 4, y + 1, 8, 1);
      break;
    }
    case 'gantry': stand(g, 'craneLeg', x, y); break;
    case 'hollow': { // open end of an empty container: door leaf folded back, corner posts
      const w = p.w ?? 288, x0 = x - w / 2, x1 = x + w / 2, paint = p.text ?? 'teal', h = 120;
      const [deep, mid, hi] = paint === 'rust' ? ['#3a1f1a', '#7b3f2c', '#c98a70'] : ['#0f3238', '#1f6a74', '#7fc3c4'];
      for (const [px, dir] of [[x0, -1], [x1, 1]] as const) {
        const q = dir < 0 ? px : px - 9;
        F(g, C.black, q - 1, y - h, 11, h); F(g, mid, q, y - h, 9, h); F(g, hi, q, y - h, 1, h); F(g, deep, q + 6, y - h, 3, h);
        F(g, '#5a6a78', q - 1, y - 9, 11, 9); F(g, '#a9bac6', q - 1, y - 9, 11, 1);
        const lx = dir < 0 ? px - 25 : px + 2; // the leaf, seen edge on
        F(g, C.black, lx - 1, y - h - 1, 25, h + 1); F(g, deep, lx, y - h, 23, h);
        for (const u of [4, 14]) { F(g, mid, lx + u, y - h, 5, h); F(g, '#8ea1af', lx + u + 1, y - h + 3, 2, h - 6); }
        F(g, hi, lx, y - h, 23, 1);
      }
      break;
    }
    case 'warnBoard': {
      stand(g, 'warnBoard', x, y);
      const [a, b] = (p.text ?? '').split('|');
      text(g, a, x + 11, y - 74 + (b ? 7 : 13), '#f2cc55'); if (b) text(g, b, x + 11, y - 74 + 20, '#f2cc55');
      break;
    }
    case 'arrowSign': stand(g, 'arrowSign', x, y, p.text === 'left'); break;
    case 'hook': {
      const h = p.w ?? 200;
      column(g, 'chain', x, y - 38, h); blit(g, 'hookBlock', x - 13, y - 40);
      break;
    }
    case 'cable': { const h = p.w ?? 160; for (const o of [0, 5, 9]) line(g, o ? '#1b2c40' : '#0a1220', x + o, y - h, x + o, y, 2); break; }
    case 'bollard': case 'booth': case 'barrierArm': case 'cctv': case 'warehouse': case 'cableReel': case 'crateStack': case 'palletGoods': case 'forklift': case 'buoyRing':
    case 'gauge': case 'portWindow': case 'wreck': case 'shipVent': case 'shipCrane': case 'stairsProp': case 'boiler': case 'hatchFrame':
    case 'cot': case 'dishes': case 'manifest': case 'bucket': case 'blanket': case 'shoes': case 'cargoPc':
      if (p.text === 'cell') behindBars(g, x, y, () => stand(g, p.kind, x, y - (CELL_ROOM - CELL_FLOOR)));
      else stand(g, p.kind, x, y, p.text === 'flip');
      break;
    case 'cellOpen': { // its door stands open: nobody in there, nothing locked
      const left = Math.floor(x / CELL_STEP) * CELL_STEP + CELL_IN, top = y - CELL_ROOM + CELL_TOP, stop = y - CELL_ROOM + CELL_FLOOR;
      F(g, '#0a0e13', left + 38, top + 4, 58, stop - top - 4); F(g, '#0f151c', left + 38, top + 4, 58, 66); F(g, '#141b23', left + 38, top + 70, 58, 1);
      F(g, '#2a333d', left + 36, top, 4, stop - top); F(g, '#4b5967', left + 36, top, 1, stop - top);
      const d = left + 92; // the leaf, swung out into the corridor
      F(g, '#0a0e13', d - 2, top + 2, 27, stop - top + 12); F(g, '#2a333d', d - 1, top + 3, 25, stop - top + 10);
      for (let u = 3; u < 22; u += 5) { F(g, '#0c1116', d + u, top + 7, 3, stop - top + 2); F(g, '#5f6d7a', d + u - 1, top + 7, 1, stop - top + 2); }
      F(g, '#4b5967', d - 1, top + 3, 25, 1); for (const v of [34, 96]) { F(g, '#2a333d', d - 1, top + v, 25, 4); F(g, '#4b5967', d - 1, top + v, 25, 1); }
      break;
    }
    case 'derrick': { // mast on the deck, stays to the boom at its left (w = the boom's length)
      const w = p.w ?? 380, up = 300, by = y - 192;
      for (const k of [0.04, 0.36, 0.7]) line(g, '#6f8496', x - w + w * k, by, x, y - up + 10);
      line(g, '#6f8496', x, y - up + 10, x + 150, y);
      F(g, '#0a0f18', x - 8, y - up, 17, up); F(g, '#33475b', x - 7, y - up + 1, 15, up); F(g, '#8ba1b4', x - 7, y - up + 1, 2, up); F(g, '#1b2836', x + 3, y - up + 1, 5, up);
      for (let v = 24; v < up; v += 34) { F(g, '#0f1a28', x - 7, y - up + v, 15, 5); F(g, '#6b859f', x - 7, y - up + v, 15, 1); }
      F(g, '#0a0f18', x - 14, by - 10, 14, 44); F(g, '#46596c', x - 13, by - 9, 13, 42); F(g, '#0a0f18', x - 13, y - 12, 27, 12); F(g, '#46596c', x - 12, y - 11, 25, 11);
      break;
    }
    case 'lifeboat': stand(g, 'lifeboat', x, y); break;
    case 'shutterFrame': { // roller housing over a loading door, seen from the side
      F(g, C.black, x - 27, y - 158, 54, 32); F(g, '#33475b', x - 26, y - 157, 52, 30); F(g, '#8ba1b4', x - 26, y - 157, 52, 1); F(g, '#1b2632', x - 26, y - 134, 52, 7);
      hazard(g, x - 26, y - 128, 52, 4, 12);
      break;
    }
    case 'scrawl':
      if (p.w) behindBars(g, x, y, () => scrawl(g, x - (p.text === '1' ? 2 : 0), y - 104, Number(p.text ?? 0), 2)); // on the wall of a cell, no upright of a letter behind a bar
      else scrawl(g, x, y, Number(p.text ?? 0));
      break;
    case 'stoppedLog':
      stand(g, 'stoppedLog', x, y);
      text(g, '운송 기록', x, y - 52, '#7fb0b0'); text(g, '중단', x, y - 36, '#ff6a5a');
      break;
    case 'ctrlDesk': case 'server': stand(g, p.kind, x, y); break;
    case 'ctrlScreen': case 'mapScreen': stand(g, 'ctrlScreen', x, y); screen(g, x - 94, y - 92, p.kind === 'mapScreen'); break;
    default: break; // live ones
  }
}

/** Screens of the control centre: a chart of the harbour with sea lanes, or the list of shipments. */
function screen(g: G, x: number, y: number, map: boolean): void {
  if (map) {
    F(g, '#0f3a44', x + 4, y + 50, 78, 28); F(g, '#0f3a44', x + 4, y + 40, 46, 12); F(g, '#0f3a44', x + 58, y + 44, 14, 8);
    for (let i = 0; i < 82; i += 3) F(g, '#2f7f86', x + i, y + 50 - (i > 46 && i < 54 ? 0 : i < 46 ? 10 : 6) + Math.round(hash(i, 1) * 3), 2, 1);
    const lane = (pts: number[], c: string): void => { for (let i = 0; i + 3 < pts.length; i += 2) for (let k = 0; k <= 1; k += 0.05) F(g, c, x + pts[i] + (pts[i + 2] - pts[i]) * k, y + pts[i + 1] + (pts[i + 3] - pts[i + 1]) * k, 1, 1); };
    lane([66, 48, 96, 34, 140, 30, 184, 14], '#57b3b3'); lane([66, 48, 104, 52, 150, 60, 184, 58], '#8a6a2c'); lane([44, 40, 70, 20, 110, 8], '#57b3b3');
    for (const [px, py] of [[66, 47], [139, 29], [149, 59]]) { F(g, '#8fe0dc', x + px - 1, y + py - 1, 4, 4); F(g, '#ffffff', x + px, y + py, 2, 2); }
    text(g, '항만 관제', x + 160, y + 66, '#7fc3c4');
    return;
  }
  text(g, '화물 운송 현황', x + 48, y + 3, '#9fdcd8');
  for (let i = 0; i < 6; i++) {
    const yy = y + 20 + i * 10, stop = i === 4;
    F(g, '#0f3a44', x + 5, yy, 178, 8); F(g, stop ? '#8a3a34' : '#2f7f86', x + 8, yy + 3, 26, 2);
    for (let k = 0; k < 3; k++) F(g, stop ? '#5c2a28' : '#1c5a64', x + 44 + k * 36, yy + 3, 12 + Math.round(hash(i, k) * 16), 2);
    F(g, stop ? '#ff6a5a' : i % 3 ? '#57b3b3' : '#e6b03a', x + 168, yy + 2, 10, 4);
  }
}

/** Letters scratched into the wall: strokes on a 4 x 6 grid. */
const STROKES: Record<string, number[][]> = {
  A: [[0, 6, 2, 0, 4, 6], [1, 4, 3, 4]], E: [[4, 0, 0, 0, 0, 6, 4, 6], [0, 3, 3, 3]], G: [[4, 1, 2, 0, 0, 2, 0, 5, 2, 6, 4, 5, 4, 3, 2, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]],
  L: [[0, 0, 0, 6, 4, 6]], M: [[0, 6, 0, 0, 2, 3, 4, 0, 4, 6]], N: [[0, 6, 0, 0, 4, 6, 4, 0]], O: [[2, 0, 0, 2, 0, 4, 2, 6, 4, 4, 4, 2, 2, 0]], P: [[0, 6, 0, 0, 3, 0, 4, 2, 3, 3, 0, 3]],
  T: [[0, 0, 4, 0], [2, 0, 2, 6]], U: [[0, 0, 0, 5, 2, 6, 4, 5, 4, 0]], V: [[0, 0, 2, 6, 4, 0]], I: [[2, 0, 2, 6]],
  '^': [[1, -1, 2, -2.4, 3, -1]], '`': [[0.6, -3.4, 2, -2.6]],
};
/** "I want to go home", "mother", "help" as people from several places would have scratched them, and counted days. */
const WORDS: string[][] = [['PULANG'], ['MAMA'], ['TOLONG'], ['VE^` NHA`']];
function scrawl(g: G, x: number, y: number, n: number, s = 3): void {
  const word = WORDS[n % WORDS.length][0], c = '#7f8d97';
  let cx = x - (word.replace(/[\^`]/g, '').length * 6 * s) / 2, last = cx;
  for (const ch of word) {
    const accent = ch === '^' || ch === '`';
    const at = accent ? last : cx, tilt = accent ? 0 : Math.round((hash(cx, n) - 0.5) * 4);
    for (const st of STROKES[ch] ?? []) for (let i = 0; i + 3 < st.length; i += 2) line(g, c, at + st[i] * s, y - 7 * s + st[i + 1] * s + tilt, at + st[i + 2] * s, y - 7 * s + st[i + 3] * s + tilt);
    if (!accent) { last = cx; cx += 6 * s; }
  }
  for (let k = 0; k < 9 + n * 3; k++) { // tallies, by fives
    const bx = x - 40 + Math.floor(k / 5) * 26 + (k % 5) * 4, by = y + 6;
    if (k % 5 === 4) line(g, c, bx - 18, by + 10, bx + 1, by + 1); else line(g, c, bx, by, bx + (k % 2), by + 11);
  }
}

// ------------------------------------------------------------------ every frame

export const LIVE = new Set<string>(['redLamp', 'fan', 'flag', 'seaweed', 'hangMark', 'safeMark', 'ctrlDesk', 'server', 'ctrlScreen', 'mapScreen', 'drip', 'steam', 'wallLamp']);

export function drawLiveProp(g: G, p: Prop, t: number): void {
  const x = Math.round(p.x), y = Math.round(p.y);
  switch (p.kind as CheonhangPropKind) {
    case 'redLamp': {
      const k = Math.max(0, Math.sin(t * 3.4 + hash(x, y) * 6));
      blit(g, 'redLamp', x - 7, y - 14);
      if (k > 0.3) { glow(g, x, y - 6, 18, '255,60,50', 0.5 * k, 4); F(g, '#ffd0c4', x - 2, y - 8, 4, 3); } else F(g, 'rgba(10,4,6,0.5)', x - 4, y - 9, 8, 6);
      break;
    }
    case 'fan': {
      F(g, '#0a0f16', x - 30, y - 60, 60, 60); F(g, '#3a4856', x - 29, y - 59, 58, 58); F(g, '#8fa3b2', x - 29, y - 59, 58, 1);
      blades(g, x, y - 30, 26, t * 5, true);
      break;
    }
    case 'flag': { // the company's flag in the sea wind
      F(g, '#33475b', x - 1, y - 96, 3, 96); F(g, '#8ba1b4', x - 1, y - 96, 1, 96); F(g, '#dfe9ee', x - 2, y - 98, 5, 3);
      for (let i = 0; i < 44; i++) {
        const w = Math.round(Math.sin(i * 0.17 - t * 6) * (0.6 + i * 0.07) + i * 0.07), sh = Math.cos(i * 0.17 - t * 6);
        F(g, sh > 0.35 ? '#2f8088' : sh < -0.4 ? '#123f48' : '#1f6a74', x - 2 - i, y - 94 + w, 1, 27);
        if (i > 16 && i < 28) { const h = 11 - Math.abs(i - 22) * 1.6; F(g, '#d7eef0', x - 2 - i, y - 74 + w - h, 1, h); }
        if (i > 13 && i < 31 && i % 6 < 4) F(g, '#d7eef0', x - 2 - i, y - 72 + w, 1, 1);
      }
      break;
    }
    case 'seaweed':
      for (let j = 0; j < 74; j += 6) blit(g, 'seaweed', x - 28 + Math.sin(t * 1.2 + j * 0.06 + x) * (1 - j / 74) * 5, y - 74 + j, 0, j, 56, 6);
      break;
    case 'hangMark': case 'safeMark': safeLight(g, p, t); break;
    case 'ctrlDesk': case 'server': case 'ctrlScreen': case 'mapScreen': { // working lights
      const w = artW(p.kind === 'mapScreen' ? 'ctrlScreen' : p.kind), h = artH(p.kind === 'mapScreen' ? 'ctrlScreen' : p.kind);
      for (let i = 0; i < 5; i++) {
        const s = Math.floor(t * (1.5 + hash(i, x) * 2.5) + i * 7);
        if (hash(s, i) < 0.45) continue;
        const u = 0.08 + hash(i, 5) * 0.84;
        F(g, i % 4 ? '#8ff0e6' : '#ffb765', x - w / 2 + u * w, p.kind === 'ctrlDesk' ? y - 41 : y - h * (0.12 + hash(i, 8) * 0.7), 3, 2);
      }
      if (p.kind === 'mapScreen') { const k = mod(t * 0.12, 1); F(g, '#ffffff', x - 94 + 66 + k * 74, y - 92 + 47 - k * 18, 2, 2); F(g, 'rgba(143,240,230,0.10)', x - 94 + mod(t * 34, 188), y - 92, 3, 82); }
      break;
    }
    case 'drip': { // a drop now and then
      const h = p.w ?? 120, k = mod(t * 0.55 + hash(x, y), 1), fall = Math.max(0, (k - 0.35) / 0.4) ** 2 * h;
      if (k < 0.35) F(g, '#9fd8dc', x, y, 1, 1 + Math.round(k * 6)); else if (fall < h) F(g, '#bfeef2', x, y + fall, 1, 4);
      else for (const d of [-1, 1]) F(g, '#9fd8dc', x + d * (k - 0.75) * 40, y + h - Math.sin((k - 0.75) * 12.5) * 6, 1, 1);
      break;
    }
    case 'steam':
      for (let i = 0; i < 9; i++) {
        const k = mod(t * 0.5 + i / 9, 1), s = 4 + k * 14;
        g.fillStyle = `rgba(196,212,220,${(0.17 * (1 - k)).toFixed(3)})`;
        g.fillRect(Math.round(x + Math.sin(i * 2.4 + t * 0.8) * 5 * k - s / 2 + k * 10), Math.round(y - k * 62 - s / 2), Math.round(s), Math.round(s * 0.7));
      }
      break;
    case 'wallLamp': { // an old tube flickers now and then
      if (hash(x, 4) < 0.6) break;
      const s = Math.floor(t * 14);
      if (hash(s >> 5, x) > 0.7 && hash(s, x) > 0.5) F(g, 'rgba(4,8,16,0.55)', x - 8, y - 2, 16, 6);
      break;
    }
    default: break;
  }
}

/** Fan blades turning inside a round housing. */
export function blades(g: G, x: number, y: number, r: number, a: number, cage: boolean): void {
  g.fillStyle = '#0b1119'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 5; i++) {
    const b = a + (i * Math.PI * 2) / 5;
    g.fillStyle = i % 2 ? '#40566b' : '#4d667d';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * (r - 3), y + Math.sin(b) * (r - 3)); g.lineTo(x + Math.cos(b + 0.55) * (r - 4), y + Math.sin(b + 0.55) * (r - 4)); g.closePath(); g.fill();
  }
  if (cage) for (const k of [-0.6, -0.2, 0.2, 0.6]) F(g, '#22303d', x - Math.sqrt(1 - k * k) * r, y + k * r, Math.sqrt(1 - k * k) * r * 2, 1);
  F(g, '#9fb4c4', x - 3, y - 3, 6, 6);
}

/**
 * Where it is safe to hang, cling or stand between traps (명세 16, 40): a strip of cold light set into the
 * steel, breathing slowly. Ceiling: `hangMark` (centre, underside, width). `safeMark`: `text` 'floor'
 * (centre, floor, width), or 'left' / 'right' = the side of the passage the wall is on (face, lower end, height).
 */
function safeLight(g: G, p: Prop, t: number): void {
  const k = 0.72 + 0.28 * Math.sin(t * 2.6 + p.x * 0.01), w = p.w ?? 48, soft = `rgba(120,240,228,${(0.13 * k).toFixed(3)})`, lit = `rgba(143,240,230,${(0.55 + 0.45 * k).toFixed(3)})`;
  const wall = p.kind === 'safeMark' && p.text !== 'floor';
  const cells = Math.floor(w / 12);
  for (let i = 0; i < cells; i++) {
    const o = i * 12 + (w - cells * 12) / 2 + 1;
    if (wall) {
      const x = p.text === 'right' ? p.x : p.x - 3, y = p.y - w + o;
      F(g, '#0c2a30', x, y - 1, 3, 11); F(g, lit, x, y, 2, 9);
      for (let d = 1; d <= 3; d++) F(g, soft, p.text === 'right' ? p.x - d * 5 : p.x, y - 1, d * 5, 11);
    } else {
      const floor = p.kind === 'safeMark', x = p.x - w / 2 + o, y = floor ? p.y : p.y - 3;
      F(g, '#0c2a30', x - 1, y, 11, 3); F(g, lit, x, floor ? y : y + 1, 9, 2);
      for (let d = 1; d <= 3; d++) F(g, soft, x - 1, floor ? p.y - d * 5 : p.y, 11, d * 5);
    }
  }
}
