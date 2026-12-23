import people from '../../assets/characters/stage01/people.json';
import type { PartName } from '../enemies/Sever';
import { sheet } from './StageArt';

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

const FLESH = '#a01838', FLESH_EDGE = '#e0486a';
const cache = new Map<string, HTMLCanvasElement>();

/** One guard part cut from its sheet, whole-pixel mask, with raw cut faces. Built once per role and part. */
export function severedSprite(role: 'guard' | 'guardRanged' | 'guardElite', layout: 'guard' | 'guardElite', part: PartName): HTMLCanvasElement {
  const key = role + part;
  const done = cache.get(key);
  if (done) return done;
  const s = people[role], id = s.clips.hit.frames[0];
  const c = document.createElement('canvas');
  c.width = s.w; c.height = s.h;
  const g = c.getContext('2d')!;
  const sx = (id % s.cols) * s.w, sy = Math.floor(id / s.cols) * s.h, img = sheet(s.src);
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; ) {
      if (partAt(layout, x, y) !== part) { x++; continue; }
      const x0 = x;
      while (x < s.w && partAt(layout, x, y) === part) x++;
      g.drawImage(img, sx + x0, sy + y, x - x0, 1, x0, y, x - x0, 1);
    }
  }
  g.globalCompositeOperation = 'source-atop'; // faces only where the body is
  for (const [x, y, w, h] of PLANS[layout].faces[part] ?? []) {
    g.fillStyle = FLESH; g.fillRect(x, y, w, h);
    g.fillStyle = FLESH_EDGE;
    if (w > h) for (let i = 1; i < w - 1; i += 3) g.fillRect(x + i, y + (i % 2), 2, 1);
    else for (let i = 1; i < h - 1; i += 3) g.fillRect(x + (i % 2), y + i, 1, 2);
  }
  cache.set(key, c);
  return c;
}

/** Cell anchor (feet centre) of the guard sheets. */
export const GUARD_ANCHOR = people.guard.anchor;
