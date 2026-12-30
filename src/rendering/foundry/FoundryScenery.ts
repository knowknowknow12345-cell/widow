import type { FoundryPropKind } from '../../stages/FoundryStage';
import type { Prop } from '../../stages/StageData';
import { FONT, FONT_BOLD } from '../Fonts';
import { F, cone, glow, hash, hazard, line, mod, type G } from '../cheonhang/HarborDraw';
import { cel, column, fh, foot, fw, hasF, put, puffs, row, sparks, turn } from './FoundryDraw';

/**
 * Scenery of STAGE 03 (명세 7.2, 7.3, 8). Pictures only: nothing here collides or hurts, everything stands darker
 * than the ground she plays on. A prop stands on (x, y); `w` = width of its run, `text` = which one. Motion is a
 * function of the clock, so what is out of sight costs nothing.
 */
const LIVE: ReadonlySet<FoundryPropKind> = new Set(['fsCrane', 'fsSorter', 'fsArm', 'fsGear', 'fsPressBg', 'fsShredder', 'fsWarn', 'fsFurnace', 'fsPour', 'fsLadle', 'fsSteam', 'fsAssembler', 'fsHanging', 'fsVessel', 'fsBeltBg', 'fsSparks', 'fsDimLamp', 'fsBooster']);
export const isLive = (p: Prop): boolean => LIVE.has(p.kind as FoundryPropKind);

/** Reach around (x, y): left/right (besides w / 2), up, down. */
const REACH: Partial<Record<FoundryPropKind, [number, number, number]>> = {
  fsCrane: [560, 560, 8], fsLamp: [90, 214, 8], fsArm: [130, 190, 8], fsGear: [40, 40, 40], fsPressBg: [80, 214, 8], fsShredder: [90, 120, 30], fsWarn: [120, 60, 60], fsFurnace: [130, 270, 60], fsPour: [40, 340, 30],
  fsLadle: [70, 100, 130], fsSteam: [50, 130, 10], fsAssembler: [110, 184, 8], fsHanging: [40, 130, 20], fsVessel: [70, 170, 20], fsBeltBg: [20, 70, 40], fsSparks: [80, 40, 160], fsConduit: [12, 0, 8],
  fsHeap: [170, 140, 6], fsWreck: [100, 132, 6], fsAtJunk: [70, 60, 10], fsBox: [150, 400, 6], fsSorter: [130, 156, 8], fsFence: [8, 78, 6], fsGate: [110, 126, 6], fsToolbox: [24, 26, 4], fsBooster: [34, 44, 6], fsDimLamp: [70, 10, 130], fsRoller: [10, 14, 16],
};
export function foundryBounds(p: Prop): { x: number; y: number; w: number; h: number } {
  const [r, up, down] = REACH[p.kind as FoundryPropKind] ?? [90, 120, 8], half = r + (p.w ?? 0) / 2;
  const tall = p.kind === 'fsConduit' ? p.w ?? 0 : 0;
  return { x: p.x - half, y: p.y - up - tall, w: half * 2, h: up + down + tall };
}

const text = (g: G, s: string, x: number, y: number, c: string, font = FONT): void => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); g.textBaseline = 'alphabetic'; };

/** What never moves: painted once into the chunks of the terrain. */
export function drawFoundryStatic(g: G, p: Prop): void {
  const { x, y } = p, w = p.w ?? 0, k = p.text ?? '';
  switch (p.kind as FoundryPropKind) {
    case 'fsFence': row(g, 'fence', x - w / 2, x + w / 2, y - 73, false, x - w / 2); break;
    case 'fsGate': foot(g, 'gate', x, y, true); text(g, k, x, y - 85, '#e8b060', FONT_BOLD); break;
    case 'fsLamp': cone(g, x - 16, y - 188, 9, 62, 186, '255,190,110', 0.2, 6); cone(g, x + 16, y - 188, 9, 62, 186, '255,190,110', 0.2, 6); foot(g, 'yardLamp', x, y); glow(g, x - 16, y - 186, 16, '255,210,140', 0.4, 4); glow(g, x + 16, y - 186, 16, '255,210,140', 0.4, 4); break;
    case 'fsHeap': foot(g, `heap${k || 'A'}`, x, y + 2, true, hash(x, y) > 0.5); break;
    case 'fsWreck': foot(g, `wreck${k || 'A'}`, x, y + 1, k === 'Big'); break;
    case 'fsAtJunk': foot(g, `atJunk${k || 'A'}`, x, y + 1); glow(g, x, y - 14, 34, '80,210,240', 0.16, 4); break;
    case 'fsBox': { const [bw, n, c] = k.split(',').map(Number); for (let i = 0; i < n; i++) foot(g, `fbox${bw}_${(c + i * 3) % 4}`, x + (hash(x, i) - 0.5) * 26 * i, y - i * 128, true); break; }
    case 'fsSign': { foot(g, 'sign', x, y); const l = k.split('|'); l.forEach((s, i) => text(g, s, x, y - 80 + (54 - l.length * 15) / 2 + i * 15, '#f0c04a', FONT_BOLD)); break; }
    case 'fsVent': foot(g, 'vent', x, y, true); break;
    case 'fsPipes': foot(g, 'pipes', x, y, true); break;
    case 'fsStairs': foot(g, 'stairs', x, y, true, k === 'left'); break;
    case 'fsWindow': foot(g, 'windowFrame', x, y, true); break;
    case 'fsExit': foot(g, 'exitDoor', x, y); glow(g, x, y - 92, 60, '60,220,150', 0.2, 5); text(g, k || '비상구', x, y - 100, '#c8ffe0'); break;
    case 'fsConduit': F(g, '#080606', x - 7, y - w, 14, w); F(g, '#28323a', x - 6, y - w, 12, w); F(g, '#0b2c3a', x - 3, y - w, 6, w); F(g, '#125d77', x - 1, y - w, 2, w); for (let v = y - w + 8; v < y; v += 34) { F(g, '#080606', x - 9, v, 18, 7); F(g, '#40484e', x - 8, v + 1, 16, 5); F(g, '#8b959b', x - 8, v + 1, 16, 1); } break;
    case 'fsToolbox': // left open, two trays, a spanner beside it
      F(g, '#120b0a', x - 17, y - 13, 34, 13); F(g, '#7a2f22', x - 16, y - 12, 32, 11); F(g, '#a04634', x - 16, y - 12, 32, 2); F(g, '#4d1c15', x - 16, y - 4, 32, 3); F(g, '#8a94a3', x - 2, y - 9, 4, 4); F(g, '#3a4048', x - 1, y - 8, 2, 2);
      F(g, '#120b0a', x - 17, y - 22, 34, 6); F(g, '#8a3a2a', x - 16, y - 21, 32, 4); F(g, '#1c1210', x - 14, y - 16, 28, 3); F(g, '#8a94a3', x - 11, y - 18, 9, 2); F(g, '#c9a14a', x + 2, y - 18, 7, 2); F(g, '#5c4a3e', x - 15, y - 6, 3, 2);
      F(g, '#20252d', x + 19, y - 4, 14, 4); F(g, '#8a94a3', x + 20, y - 3, 12, 1); F(g, '#8a94a3', x + 30, y - 5, 3, 2);
      break;
    case 'fsRoller': // rollers of a belt nobody needs any more
      F(g, '#0b0807', x - w / 2, y - 2, w, 6); F(g, '#4a4440', x - w / 2 + 1, y - 1, w - 2, 3);
      for (let v = 5; v < w; v += 13) { F(g, '#0b0807', x - w / 2 + v - 5, y + 2, 10, 10); F(g, '#5b5550', x - w / 2 + v - 4, y + 3, 8, 8); F(g, '#857b72', x - w / 2 + v - 3, y + 4, 4, 2); F(g, '#6b3519', x - w / 2 + v, y + 7, 3, 2); }
      break;
    case 'fsHangMark': for (let i = 0; i < w; i += 22) { F(g, '#0d2f33', x - w / 2 + i, y, 14, 4); F(g, '#8ff0e6', x - w / 2 + i + 1, y + 1, 12, 2); } break;
  }
}

/** What moves; `t` in seconds. */
export function drawFoundryLive(g: G, p: Prop, t: number): void {
  const { x, y } = p, w = p.w ?? 0, k = p.text ?? '', h = hash(x, y);
  switch (p.kind as FoundryPropKind) {
    case 'fsCrane': return crane(g, x, y, t + h * 20);
    case 'fsSorter':
      foot(g, 'sorter', x, y, true);
      cel(g, 'sortDrum', t * 9, 4, x - 124 + 84, y - 56, true); cel(g, 'sortDrum', -t * 9, 4, x - 124 + 146, y - 56, true);
      for (let i = 0; i < 4; i++) { const u = mod(t * 0.8 + i / 4, 1); F(g, i % 2 ? '#6b3519' : '#40484e', x - 90 + hash(i, 2) * 14, y - 150 - 40 + u * 44, 7, 5); F(g, i % 2 ? '#7a4522' : '#4d5860', x + 90 + u * 32, y - 80 + u * 34 + (u > 0.8 ? (u - 0.8) * 190 : 0), 6, 4); }
      if (mod(t + h * 3, 2.6) < 0.5) sparks(g, x - 9, y - 58, t, 9, -1.5, 0.8, 120, 5);
      break;
    case 'fsArm': return arm(g, x, y, t + h * 9, k);
    case 'fsGear': if (k === 'small') cel(g, 'gearSmall', -t * 7, 6, x, y, true); else cel(g, 'gearBig', t * 5, 6, x, y, true); break;
    case 'fsPressBg': {
      const u = mod(t * 0.42 + h, 1), d = u < 0.55 ? 0 : u < 0.62 ? (u - 0.55) / 0.07 : u < 0.72 ? 1 : 1 - (u - 0.72) / 0.28, top = y - 210;
      put(g, 'pressFrame', x - 75, top, true);
      for (const o of [-34, 26]) { F(g, '#171311', x + o - 1, top + 26, 10, 42 + d * 66); F(g, '#5b5550', x + o, top + 26, 8, 42 + d * 66); F(g, '#857b72', x + o + 1, top + 26, 2, 42 + d * 66); }
      put(g, 'bale', x - 24, y - 34 - 30, true, 0, 18, 48, 30);
      put(g, 'pressHead', x - 60, top + 62 + d * 44, true);
      if (u > 0.61 && u < 0.72) sparks(g, x, y - 66, t, 10, -1.57, 1.4, 130, 9);
      break;
    }
    case 'fsShredder':
      cel(g, 'shredder', t * 11, 4, x, y - 58, true); sparks(g, x, y - 62, t, 7, -1.57, 0.7, 110, 3 + Math.floor(h * 9));
      for (let i = 0; i < 7; i++) { const u = mod(t * 1.3 + i / 7, 1); F(g, i % 2 ? '#5a3a26' : '#4a5056', x - 30 + hash(i, 4) * 60, y - 8 + u * u * 30, 4, 3); }
      break;
    case 'fsDimLamp': { // hardly alive: long dark, a stutter, a weak light
      const u = mod(t * 0.31, 1), on = u < 0.46 ? 0.75 : u < 0.5 ? 0.1 : u < 0.55 ? 0.6 : u < 0.6 ? 0.05 : 0.22;
      F(g, '#0b0807', x - 13, y - 1, 26, 7); F(g, '#3d4450', x - 12, y, 24, 4); F(g, on > 0.4 ? '#ffe2a8' : '#5a4a36', x - 9, y + 4, 18, 2);
      cone(g, x, y + 6, 10, 58, 122, '255,214,150', 0.17 * on, 5); glow(g, x, y + 6, 26, '255,214,150', 0.4 * on, 4);
      break;
    }
    case 'fsBooster': { // the drive of a hauling robot, taken off its frame: a turbine on a stand, two cables, a last charge in it
      const a = 0.5 + 0.5 * Math.sin(t * 1.7);
      F(g, '#0b0807', x - 24, y - 9, 48, 9); F(g, '#3a3f48', x - 23, y - 8, 46, 7); F(g, '#5c6573', x - 23, y - 8, 46, 2); for (const o of [-17, 13]) { F(g, '#0b0807', x + o - 1, y - 18, 6, 10); F(g, '#4a5160', x + o, y - 18, 4, 10); }
      F(g, '#0b0807', x - 29, y - 41, 58, 25); F(g, '#46506a', x - 28, y - 40, 56, 23); F(g, '#7484a8', x - 28, y - 40, 56, 3); F(g, '#2a3146', x - 28, y - 22, 56, 5); F(g, '#0b0807', x - 12, y - 41, 2, 25); F(g, '#0b0807', x + 12, y - 41, 2, 25);
      F(g, '#101624', x + 20, y - 37, 9, 17); F(g, '#7a4522', x - 8, y - 31, 6, 3); F(g, '#6b3519', x + 4, y - 26, 5, 4); F(g, '#101624', x - 25, y - 35, 10, 13); F(g, a > 0.5 ? '#8fd0ff' : '#2f6cb0', x - 23, y - 33, 6, 9); F(g, '#101624', x - 23, y - 29, 6, 1);
      F(g, '#1a1412', x + 27, y - 14, 3, 14); F(g, '#1a1412', x - 32, y - 28, 4, 3); F(g, '#1a1412', x - 34, y - 27, 3, 27); glow(g, x - 20, y - 28, 24, '90,170,255', 0.2 * a, 4);
      break;
    }
    case 'fsWarn': return warnLamp(g, x, y, t + h);
    case 'fsFurnace': {
      const a = 0.75 + 0.25 * Math.sin(t * 2.3 + h * 6) * Math.sin(t * 5.1);
      foot(g, 'furnace', x, y, true); glow(g, x, y - 68, 96, '255,120,36', 0.34 * a, 6); glow(g, x, y - 62, 30, '255,200,110', 0.5 * a, 4);
      F(g, `rgba(255,150,50,${(0.12 * a).toFixed(3)})`, x - 70, y - 2, 140, 3); puffs(g, x, y - 262, t, 60, '90,62,52', 0.4, 6, 12); if (mod(t + h * 5, 3.4) < 0.6) sparks(g, x, y - 74, t, 12, -1.57, 1, 150, 11);
      break;
    }
    case 'fsPour': { // far behind, dull against the metal that kills; y = where it lands, w = how far it falls
      const top = y - w, wob = (v: number): number => Math.round(Math.sin(v * 0.12 - t * 9) * 1.2);
      glow(g, x, y, 54, '255,130,40', 0.2, 5);
      for (let v = 0; v < w; v += 6) { const q = 4 + (v / w) * 2 + wob(v + top); F(g, '#4a160a', x - q, top + v, q * 2, 6); F(g, '#74260e', x - q + 1, top + v, q * 2 - 3, 6); F(g, '#a8501e', x - 1 + wob(v), top + v, 2, 6); }
      put(g, 'spout', x - 35, top - 52, true); puffs(g, x, y - 6, t, 70, '255,170,110', 0.12, 5, 14);
      break;
    }
    case 'fsLadle': { // along its rail (y), swinging a little
      const c = mod(t * 0.07 + h, 2), u = c < 1 ? c : 2 - c, e = u * u * (3 - 2 * u), px = x - w / 2 + e * w, a = Math.sin(t * 1.4 + h * 7) * 0.05;
      F(g, '#0d0908', x - w / 2 - 40, y - 6, w + 80, 9); F(g, '#4a3028', x - w / 2 - 40, y - 5, w + 80, 7); F(g, '#8a5a40', x - w / 2 - 40, y - 5, w + 80, 1);
      F(g, '#0d0908', px - 18, y - 9, 36, 14); F(g, '#6a4a3a', px - 17, y - 8, 34, 12);
      g.save(); g.translate(Math.round(px), y); g.rotate(a); F(g, '#0d0908', -3, 4, 6, 38); F(g, '#7a6a5e', -1, 4, 2, 38); put(g, 'ladle', -52, 38, true); g.restore();
      glow(g, px, y + 66, 58, '255,130,40', 0.26, 5);
      break;
    }
    case 'fsSteam': if (mod(t * 0.35 + h, 1) < 0.62) puffs(g, x, y, t + h, 96, '196,184,176', 0.2, 7, 11); break;
    case 'fsAssembler': return assembler(g, x, y, t + h * 6);
    case 'fsHanging': { // the line of unfinished machines
      const step = 104, off = mod(t * 26, step);
      F(g, '#0a0c0e', x - w / 2, y - 118, w, 8); F(g, '#33404a', x - w / 2, y - 117, w, 6); F(g, '#6a7d88', x - w / 2, y - 117, w, 1);
      g.save(); g.beginPath(); g.rect(x - w / 2, y - 130, w, 150); g.clip();
      for (let v = -step + off, i = Math.floor(t * 26 / step); v < w + step; v += step, i--) { const px = x - w / 2 + v; F(g, '#5e686f', px - 6, y - 119, 12, 9); turn(g, `halfBot_${mod(i, 3)}`, px, y - 110, Math.sin(t * 1.8 + i) * 0.035, 29, 0, true); }
      g.restore();
      break;
    }
    case 'fsVessel': {
      const a = 0.7 + 0.3 * Math.sin(t * 1.3 + h * 6);
      foot(g, 'vessel', x, y, true); F(g, `rgba(31,159,196,${(0.4 * a).toFixed(3)})`, x - 19, y - 122, 38, 92);
      for (let i = 0; i < 9; i++) { const u = mod(t * (0.16 + hash(i, 8) * 0.2) + hash(i, x), 1); F(g, i % 3 ? '#6fe9ff' : '#e6fdff', x - 15 + hash(i, 3) * 28 + Math.sin(t * 2 + i) * 2, y - 32 - u * 88, i % 4 ? 1 : 2, i % 4 ? 2 : 2); }
      for (let v = 0; v < 90; v += 2) F(g, 'rgba(150,240,255,0.5)', x + Math.sin(v * 0.09 + t * 2.2) * 9, y - 32 - v, 1, 2);
      glow(g, x, y - 76, 70, '70,210,240', 0.2 * a, 5);
      break;
    }
    case 'fsBeltBg': { // a belt far behind with scrap going by: '1' or '-1'
      const dir = k === '-1' ? -1 : 1, off = t * 34 * dir, step = 74;
      F(g, '#0c0a09', x - w / 2, y, w, 14); F(g, '#2c2521', x - w / 2, y + 1, w, 12); F(g, '#6a5444', x - w / 2, y + 1, w, 1);
      for (let v = mod(off, 16); v < w; v += 16) F(g, '#14100e', x - w / 2 + v, y + 2, 7, 3);
      for (let v = 10; v < w; v += 30) { F(g, '#14100e', x - w / 2 + v, y + 6, 8, 7); F(g, '#4e4038', x - w / 2 + v + 1 + (mod(t * 6 + v, 2) < 1 ? 0 : 3), y + 7, 3, 3); }
      for (let v = 60; v < w; v += 150) { F(g, '#0c0a09', x - w / 2 + v, y + 14, 8, 30); F(g, '#2a2320', x - w / 2 + v + 1, y + 14, 6, 30); }
      g.save(); g.beginPath(); g.rect(x - w / 2, y - 66, w, 66); g.clip();
      for (let v = mod(off, step) - step, i = -Math.floor(off / step); v < w + step; v += step, i++) { const n = ['bale', 'drum', 'wreckC', 'atJunkB', 'heapD', 'wreckA'][mod(i * 7 + Math.floor(h * 6), 6)]; foot(g, n, x - w / 2 + v, y + 1, true); }
      g.restore();
      break;
    }
    case 'fsSparks': if (mod(t * 0.4 + h, 1) < 0.35) { sparks(g, x, y, t, 16, 1.57, 1.2, 90, 31); glow(g, x, y, 22, '255,210,140', 0.4, 3); } break;
  }
}

/** Red lamp turning in its cage: a beam that goes round, never a flash. */
export function warnLamp(g: G, x: number, y: number, t: number, strength = 1): void {
  const c = Math.cos(t * 3.2), a = Math.abs(c), len = 96 * c;
  g.fillStyle = `rgba(255,50,30,${(0.1 * a * strength).toFixed(3)})`;
  for (let i = 1; i <= 3; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + len * (i / 3), y - 13 * (i / 3) * a - 3); g.lineTo(x + len * (i / 3), y + 13 * (i / 3) * a + 3); g.closePath(); g.fill(); }
  F(g, '#0b0706', x - 6, y - 5, 12, 11); F(g, '#5a1210', x - 5, y - 4, 10, 8); F(g, a > 0.6 ? '#ff6a50' : '#b8261c', x - 2 + c * 3, y - 3, 4, 6); F(g, '#6b5a52', x - 6, y - 6, 12, 2); F(g, '#4d3f39', x - 6, y + 5, 12, 2);
}

function crane(g: G, x: number, y: number, t: number): void {
  const top = y - 420, c = mod(t * 0.045, 2), u = c < 1 ? c : 2 - c, e = u * u * (3 - 2 * u), tx = x + 70 + e * 330, cyc = mod(t * 0.045 * 2, 1);
  const deep = 90 + (0.5 - 0.5 * Math.cos(cyc * Math.PI * 2)) * 110, held = mod(t * 0.045, 2) < 1, my = top + deep, sway = Math.sin(t * 1.1) * 3;
  column(g, 'mast', x, top + 30, y, true);
  row(g, 'jib', x - 150, x + 430, top - 4, true, x);
  put(g, 'craneCab', x - 56, top - 34, true);
  F(g, '#1d1614', x - 160, top + 4, 52, 40); F(g, '#54412e', x - 159, top + 5, 50, 38); hazard(g, x - 159, top + 34, 50, 8, 14, '#6a4c18', '#15110e');
  line(g, '#6a4a28', x, top - 34, x + 420, top - 4); line(g, '#6a4a28', x, top - 34, x - 140, top);
  F(g, '#0d0908', tx - 17, top + 26, 34, 11); F(g, '#7a5a30', tx - 16, top + 27, 32, 9);
  for (const o of [-9, 8]) line(g, '#8a7a6c', tx + o, top + 36, tx + o * 0.6 + sway, my);
  if (held) put(g, 'craneLoad', tx - 47 + sway, my + 32, true);
  put(g, 'magnet', tx - 36 + sway, my, true);
  if (held) for (let i = 0; i < 4; i++) { const f = mod(t * 0.8 + i / 4, 1); F(g, '#6b3519', tx - 20 + hash(i, 3) * 40 + sway, my + 74 + f * f * 120, 3, 3); }
  if (mod(t * 0.7, 1) < 0.5) { F(g, 'rgba(255,60,40,0.25)', x + 426, top - 12, 7, 7); F(g, '#ff5a40', x + 428, top - 10, 3, 3); }
}

/** Two links and a hand, sweeping between the things it works on. */
function arm(g: G, x: number, y: number, t: number, k: string): void {
  const torch = k === 'torch', q = mod(t * 0.3, 1), s = q < 0.35 ? 0 : q < 0.5 ? (q - 0.35) / 0.15 : q < 0.85 ? 1 : 1 - (q - 0.85) / 0.15, e = s * s * (3 - 2 * s), dir = k === 'left' ? -1 : 1;
  g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(dir, 1);
  const a0 = -1.95 + e * 0.95 + Math.sin(t * 2.1) * 0.015, a1 = a0 + 1.55 - e * 0.35 + (torch ? Math.sin(t * 5) * 0.05 : 0), ex = Math.cos(a0) * 58, ey = -30 + Math.sin(a0) * 58, hx = ex + Math.cos(a1) * 48, hy = ey + Math.sin(a1) * 48;
  put(g, 'armBase', -28, -36, true); turn(g, 'armUpper', 0, -30, a0, 12, 13, true); turn(g, 'armFore', ex, ey, a1, 9, 10, true);
  const n = torch ? 'armTorch' : 'armClaw'; turn(g, n, hx, hy, a1 + 0.35, 2, 13, true);
  const work = s < 0.05 || s > 0.95;
  if (torch && work) { const tx = hx + Math.cos(a1 + 0.35) * 28, ty = hy + Math.sin(a1 + 0.35) * 28; glow(g, tx, ty, 20, '170,240,255', 0.5, 3); sparks(g, tx, ty, t, 12, 1.2, 1.3, 120, 41); }
  else if (!torch && s > 0.02 && s < 0.98 && q < 0.6) put(g, 'drum', hx + 4, hy - 6, true, 0, 0, 24, 24);
  g.restore();
}

/** The AT weapon assembly device: a shell on a turning table, plates closing over it, current in the ring. */
function assembler(g: G, x: number, y: number, t: number): void {
  const cx = x, cy = y - 90, q = mod(t * 0.22, 1), shut = q < 0.4 ? q / 0.4 : q < 0.75 ? 1 : 1 - (q - 0.75) / 0.25, e = shut * shut * (3 - 2 * shut);
  foot(g, 'assembler', x, y, true);
  glow(g, cx, cy, 60, '70,210,240', 0.12 + 0.18 * (q > 0.4 && q < 0.75 ? 1 : 0.2), 5);
  put(g, `halfBot_${mod(Math.floor(t * 0.22), 3)}`, cx - 29, cy - 46, true, 0, 0, 58, 92);
  for (let i = 0; i < 8; i++) { const a = t * 1.4 + (i * Math.PI) / 4; F(g, i % 2 ? '#6fe9ff' : '#1f9fc4', cx + Math.cos(a) * 36 - 1, cy + Math.sin(a) * 36 - 1, 3, 3); }
  for (const d of [-1, 1]) { const px = cx + d * (70 - e * 44); F(g, '#0b0f12', px - 13, cy - 27, 26, 54); F(g, '#3c4a52', px - 12, cy - 26, 24, 52); F(g, '#7d929b', px - 12, cy - 26, 24, 1); F(g, '#1c262c', px - 7, cy - 18, 14, 36); F(g, '#0b0f12', px + d * 12, cy - 4, 40 * d, 8); F(g, '#5e686f', px + d * 12, cy - 3, 40 * d, 5); }
  if (q > 0.4 && q < 0.75) { sparks(g, cx - 14, cy - 10, t, 9, -1.8, 1, 120, 51); sparks(g, cx + 14, cy + 6, t, 9, -1.2, 1, 120, 57); }
}

/** (Every kind above has a picture: checked by tests/stage03map.) */
export const sceneryArt = { hasF, fw, fh };
