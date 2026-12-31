import type { BiolabPropKind } from '../../stages/BiolabStage';
import type { Prop } from '../../stages/StageData';
import { FONT, FONT_BOLD } from '../Fonts';
import { F, cone, glow, hash, mod, type G } from '../cheonhang/HarborDraw';
import { bh, bw, foot, hasB, put, type Depth } from './BiolabDraw';

/**
 * Scenery of STAGE 04 (명세 5, 6, 21-31). Pictures only: nothing here collides or hurts, and it is always darker than
 * what does. A prop stands on (x, y), or hangs from it (lamps, drapes, signs); `text` = which one. Motion is a function
 * of the clock.
 */
const LIVE: ReadonlySet<BiolabPropKind> = new Set(['blLamp', 'blAlarm', 'blMonitors', 'blTank', 'blBigTank', 'blPod', 'blFan', 'blPower', 'blImplant', 'blAnalyzer', 'blVein']);
export const isLiveB = (p: Prop): boolean => LIVE.has(p.kind as BiolabPropKind);

/** Kinds that are one sprite standing on (x, y): its name (+ `_variant`), how deep. */
const SIMPLE: Partial<Record<BiolabPropKind, [string, Depth]>> = {
  blGate: ['gate', 1], blBooth: ['booth', 1], blDesk: ['desk', 1], blShelf: ['shelf', 1], blCabinet: ['cabinet', 1], blServer: ['server', 1], blPapers: ['papers', 0], blGlass: ['glass', 0], blCell: ['cellOpen', 1], blBed: ['bed', 1],
  blIv: ['iv', 1], blPipes: ['pipes', 1], blStore: ['store', 1], blClaw: ['scratches', 1], blTag: ['tags', 0], blWindow: ['bigWindow', 0], blGown: ['gown', 1], blColumn: ['chair', 1], blBigDoor: ['guardWreck', 1], blScanner: ['alarmBox', 1],
};
const FIRST: Partial<Record<BiolabPropKind, string>> = { blDesk: '0', blShelf: '0', blCabinet: '0', blPapers: '0', blBed: '0', blStore: '0', blGown: '0', blColumn: '0' };
export const spriteOf = (p: Prop): string | null => { const k = p.kind as BiolabPropKind, s = SIMPLE[k]; if (!s) return null; const v = p.text ?? FIRST[k]; return v === undefined ? s[0] : `${s[0]}_${v}`; };

export function biolabBounds(p: Prop): { x: number; y: number; w: number; h: number } {
  const n = spriteOf(p), box = (l: number, up: number, down: number) => ({ x: p.x - l, y: p.y - up, w: l * 2, h: up + down });
  if (n) return box(bw(n) / 2 + 2, bh(n) + 2, 4);
  switch (p.kind as BiolabPropKind) {
    case 'blLamp': return box(110, 8, 240);
    case 'blAlarm': return box(130, 70, 70);
    case 'blFlesh': return box(110, 160, 160);
    case 'blImplant': case 'blBigTank': return box(130, 290, 8);
    case 'blAnalyzer': return box(100, 150, 8);
    default: return box(90, 150, 60);
  }
}

const text = (g: G, s: string, x: number, y: number, c: string, font = FONT): void => { g.font = font; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); g.textBaseline = 'alphabetic'; };

/** What never moves: painted once into the chunks of the terrain. */
export function drawBiolabStatic(g: G, p: Prop): void {
  const { x, y } = p, n = spriteOf(p), k = p.kind as BiolabPropKind, v = p.text ?? '';
  if (n && hasB(n)) { foot(g, n, x, y, SIMPLE[k]![1], k !== 'blWindow' && k !== 'blGate' && k !== 'blGown' && k !== 'blBooth' && hash(x, y) > 0.5); return; }
  if (k === 'blSign') { put(g, 'sign', x - 66, y); text(g, v, x, y + 14, '#d6f2e6', FONT_BOLD); return; }
  if (k !== 'blFlesh') return;
  // floor0.. / ceil0.. / left0.. / right0..: what the tissue has taken; the wall ones reach down from y
  const kind = v.slice(0, -1), i = v.slice(-1);
  if (kind === 'floor') foot(g, `mound_${i}`, x, y + 3, 2, hash(x, 3) > 0.5);
  else if (kind === 'ceil') put(g, `drape_${i}`, x - bw(`drape_${i}`) / 2, y - 3, 2);
  else { const s = `wallFlesh_${i}`; if (kind === 'left') put(g, s, x - 3, y, 2); else { g.save(); g.translate(Math.round(x + 3), Math.round(y)); g.scale(-1, 1); put(g, s, 0, 0, 2); g.restore(); } }
}

/** What moves; `t` in seconds. */
export function drawBiolabLive(g: G, p: Prop, t: number): void {
  const { x, y } = p, v = p.text ?? '', q = hash(x, y);
  switch (p.kind as BiolabPropKind) {
    case 'blLamp': { // a tube hanging on two wires; `bad` ones stutter (slowly: nothing flashes)
      const bad = v === 'bad', a = bad ? (mod(t * 0.45 + q, 1) < 0.62 ? 1 : 0.25) : 1, len = p.w ?? 150;
      cone(g, x, y + 24, 20, 62, len, '190,232,218', 0.17 * a, 6);
      F(g, '#0c1212', x - 18, y, 1, 18); F(g, '#0c1212', x + 17, y, 1, 18); F(g, '#0c1212', x - 25, y + 16, 50, 8); F(g, '#56706a', x - 24, y + 17, 48, 3); F(g, a > 0.5 ? '#f4fffa' : '#5a7a74', x - 20, y + 21, 40, 2); break;
    }
    case 'blAlarm': { // the red light goes round
      const a = t * 2.2 + q * 6, c = Math.cos(a);
      glow(g, x, y, 54, '224,50,42', 0.2 + 0.08 * Math.sin(a), 5);
      g.fillStyle = 'rgba(255,80,64,0.13)'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * 120, y - 26); g.lineTo(x + c * 120, y + 30); g.fill();
      F(g, '#060a0a', x - 7, y - 6, 14, 12); F(g, '#7a1416', x - 5, y - 4, 10, 8); F(g, '#ff5a48', x - 3 + c * 2, y - 3, 6, 5); F(g, '#ffd8c8', x - 1 + c * 3, y - 2, 2, 2); break;
    }
    case 'blMonitors': foot(g, `monitors_${mod(t * 0.7 + q, 1) < 0.5 ? 0 : 1}`, x, y, 1); glow(g, x, y - 46, 70, '110,220,180', 0.07, 4); break;
    case 'blTank': case 'blBigTank': {
      const big = p.kind === 'blBigTank', n = `${big ? 'bigTank' : 'tank'}_${v || 0}`, w = bw(n), h = bh(n);
      if (v !== '2') glow(g, x, y - h * 0.4, w * 0.95, '120,210,90', 0.09 + 0.02 * Math.sin(t * 1.3 + q * 6), 5);
      foot(g, n, x, y, 1);
      if (v !== '2') for (let i = 0; i < (big ? 9 : 5); i++) { const k = mod(t * (0.1 + hash(i, x) * 0.12) + hash(i, 2), 1); put(g, `bubble_${i % 3}`, x + (hash(i, x) - 0.5) * (w - 30) + Math.sin(t * 2 + i) * 2, y - h * 0.18 - k * h * 0.66, 1); }
      break;
    }
    case 'blPod': foot(g, `pod_${Math.floor(mod(t * 1.1 + q, 1) * 4)}`, x, y + 4, 2); break;
    case 'blFan': put(g, `fan_${Math.floor(t * 14) % 4}`, x - 38, y - 38, 1); break;
    case 'blPower': foot(g, `power_${Math.floor(t * 5 + q * 3) % 3}`, x, y, 1); glow(g, x, y - 76, 60, '80,190,230', 0.12 + 0.03 * Math.sin(t * 3), 5); break;
    case 'blImplant': foot(g, `implant_${v || 0}`, x, y, 1); glow(g, x, y - 140, 80, '80,190,230', (v === '1' ? 0.13 : 0.06) + 0.03 * Math.sin(t * 1.7), 5); break;
    case 'blAnalyzer': foot(g, 'analyzer', x, y, 1); glow(g, x - 35, y - 100, 46, '110,230,255', 0.16 + 0.08 * Math.sin(t * 2.3), 5); break;
    case 'blVein': { // pulses of dark light running along a vessel in the wall (w = its length)
      const w = p.w ?? 120, k = mod(t * 0.4 + q, 1);
      for (let i = 0; i < w; i += 3) { const yy = y + Math.sin(i * 0.06 + q * 9) * 5, d = Math.abs(i / w - k); F(g, '#10060a', x - w / 2 + i, yy - 2, 3, 6); F(g, d < 0.09 ? '#8a3a3c' : '#4a1a22', x - w / 2 + i, yy - 1, 3, 3); }
      break;
    }
  }
}
