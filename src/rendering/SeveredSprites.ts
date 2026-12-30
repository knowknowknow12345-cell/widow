import people from '../../assets/characters/stage01/people.json';
import type { PartName } from '../enemies/Sever';
import { readySheet, sheet } from './StageArt';

type Poly = [number, number][];
interface CutPlan { head: Poly; armB: Poly; armF: Poly; hip: number; mid: number; /** Cut faces per part, cell px. */ faces: Partial<Record<PartName, [number, number, number, number][]>> }

/** Cut lines through the 144x120 'hit' cel (arms spread), in cell px. The sheets themselves are never changed. */
const PLANS: Record<'guard' | 'guardElite', CutPlan> = {
  guard: {
    head: [[36, 0], [110, 0], [110, 53], [36, 53]],
    armB: [[36, 53], [59, 53], [63, 58], [62, 65], [56, 67], [54, 88], [36, 88]],
    armF: [[79, 53], [110, 53], [110, 74], [82, 74], [79, 69]],
    hip: 87, mid: 75,
    faces: {
      head: [[60, 50, 15, 3]], armB: [[60, 55, 3, 10]], armF: [[79, 57, 3, 11]],
      torso: [[60, 53, 14, 2], [62, 57, 2, 9], [76, 57, 3, 11], [61, 85, 11, 2], [77, 85, 9, 2]],
      legB: [[60, 87, 14, 3]], legF: [[76, 87, 12, 3]],
    },
  },
  guardElite: {
    head: [[58, 0], [110, 0], [110, 45], [78, 47], [64, 48], [58, 42], [36, 42], [36, 0]],
    armB: [[36, 42], [58, 42], [65, 48], [65, 60], [58, 65], [55, 67], [54, 82], [36, 82]],
    armF: [[81, 45], [110, 45], [110, 69], [82, 69], [80, 64]],
    hip: 81, mid: 75,
    faces: {
      head: [[63, 44, 13, 3]], armB: [[62, 49, 3, 11]], armF: [[80, 52, 3, 11]],
      torso: [[65, 48, 12, 2], [65, 51, 2, 9], [78, 52, 3, 11], [61, 79, 11, 2], [77, 79, 9, 2]],
      legB: [[60, 81, 14, 3]], legF: [[76, 81, 13, 3]],
    },
  },
};

function inside(p: Poly, x: number, y: number): boolean {
  let c = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) c = !c;
  }
  return c;
}

/** The part each cell pixel belongs to (every pixel belongs to exactly one). */
export function partAt(layout: 'guard' | 'guardElite', x: number, y: number): PartName {
  const p = PLANS[layout];
  if (inside(p.head, x + 0.5, y + 0.5)) return 'head';
  if (inside(p.armB, x + 0.5, y + 0.5)) return 'armB';
  if (inside(p.armF, x + 0.5, y + 0.5)) return 'armF';
  return y < p.hip ? 'torso' : x < p.mid ? 'legB' : 'legF';
}

/**
 * The doctor is only beheaded: his 'hit' / 'fall' / 'dead' cels are played without the head. Per cel:
 * the neck line from its back end to its throat end; everything on the head side of it is the head.
 */
const NECKS: Record<number, [number, number, number, number]> = {
  24: [60, 53, 72, 53], 25: [61, 53, 73, 53], 26: [61, 53, 73, 53], 27: [68, 50, 80, 50], 28: [58, 52, 73, 47.5],
  29: [51, 58, 63.5, 48.5], 30: [43, 69, 55, 56], 31: [43, 89, 49, 73], 32: [42.5, 105, 42.5, 90], 33: [42.5, 105, 42.5, 90],
};
/** Signed distance (px) of a cell pixel from the neck line: < 0 = head side. `along` = 0..length on the line. */
export function neckDistance(cel: number, x: number, y: number): { d: number; along: number; len: number } {
  const [ax, ay, bx, by] = NECKS[cel], len = Math.hypot(bx - ax, by - ay);
  const ux = (bx - ax) / len, uy = (by - ay) / len, px = x + 0.5 - ax, py = y + 0.5 - ay;
  return { d: ux * py - uy * px, along: ux * px + uy * py, len };
}

/** One doctor cel, cut at the neck: the head alone or everything but the head. Built once per cel. */
export function doctorCut(cel: number, half: 'head' | 'body'): HTMLCanvasElement {
  const key = `doctor${cel}${half}`;
  const done = cache.get(key);
  if (done) return done;
  const c = maskedCel('doctor', cel, (x, y) => neckDistance(cel, x, y).d < 0 === (half === 'head'));
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop';
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const n = neckDistance(cel, x, y);
    if (Math.abs(n.d) >= 3 || n.along < 0 || n.along > n.len) continue;
    g.fillStyle = (x + y) % 4 === 0 ? FLESH_EDGE : FLESH;
    g.fillRect(x, y, 1, 1);
  }
  if (readySheet(people.doctor.src)) cache.set(key, c);
  return c;
}

const FLESH = '#a01838', FLESH_EDGE = '#e0486a';
const cache = new Map<string, HTMLCanvasElement>();

/** A copy of one sheet cel holding only the pixels `keep` accepts (row spans; the sheet is not changed). */
function maskedCel(role: 'doctor' | 'guard' | 'guardRanged' | 'guardElite', id: number, keep: (x: number, y: number) => boolean): HTMLCanvasElement {
  const s = people[role], c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  const g = c.getContext('2d')!;
  const sx = (id % s.cols) * s.w, sy = Math.floor(id / s.cols) * s.h, img = sheet(s.src);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; ) {
      if (!keep(x, y)) { x++; continue; }
      const x0 = x;
      while (x < s.w && keep(x, y)) x++;
      g.drawImage(img, sx + x0, sy + y, x - x0, 1, x0, y, x - x0, 1);
    }
  }
  return c;
}

const WARM = (['guard', 'guardRanged', 'guardElite'] as const).flatMap((role) => (['head', 'armB', 'armF', 'torso', 'legB', 'legF'] as const).map((part) => [role, part] as const));
/** Cuts one guard part ahead of time (one a frame, so that the first kill does not cost a frame). False: all done. */
export function warmSevered(): boolean {
  const next = WARM.find(([role, part]) => !cache.has(role + part) && readySheet(people[role].src));
  if (next) severedSprite(next[0], next[0] === 'guardElite' ? 'guardElite' : 'guard', next[1]);
  return !!next;
}

/** One guard part cut from its sheet, whole-pixel mask, with raw cut faces. Built once per role and part. */
export function severedSprite(role: 'guard' | 'guardRanged' | 'guardElite', layout: 'guard' | 'guardElite', part: PartName): HTMLCanvasElement {
  const key = role + part;
  const done = cache.get(key);
  if (done) return done;
  const c = maskedCel(role, people[role].clips.hit.frames[0], (x, y) => partAt(layout, x, y) === part);
  const g = c.getContext('2d')!;
  g.globalCompositeOperation = 'source-atop'; // faces only where the body is
  for (const [x, y, w, h] of PLANS[layout].faces[part] ?? []) {
    g.fillStyle = FLESH; g.fillRect(x, y, w, h);
    g.fillStyle = FLESH_EDGE;
    if (w > h) for (let i = 1; i < w - 1; i += 3) g.fillRect(x + i, y + (i % 2), 2, 1);
    else for (let i = 1; i < h - 1; i += 3) g.fillRect(x + (i % 2), y + i, 1, 2);
  }
  if (readySheet(people[role].src)) cache.set(key, c);
  return c;
}

/** Cell anchor (feet centre) of the guard sheets. */
export const GUARD_ANCHOR = people.guard.anchor;
