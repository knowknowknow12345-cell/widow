import RANGE from '../../assets/memories/shooting_range/shooting_range.json';
import PIER from '../../assets/memories/breakwater/breakwater.json';
import PEAK from '../../assets/memories/mountain_observatory/mountain_observatory.json';
import type { PlaceId } from '../story/MemoriesText';
import type { StageData } from './StageData';

/** A picture of a place that moves `f` px per px of the camera (scripts/build_memory_*.py). */
export interface MemoryLayer { id: string; src: string; f: number; y: number; w: number; h: number; drift?: number; front?: boolean }
export interface MemoryThing {
  id: string; src: string; x: number; y: number; f: number; after: string; w: number; h: number;
  cell?: number; sway?: number; swing?: number; spin?: number; bob?: number; sail?: number; light?: number[]; flicker?: number; warm?: number; mark?: number; rise?: number[];
}
export interface MemoryScene {
  w: number; h: number; layers: MemoryLayer[]; things: MemoryThing[];
  labels: { text: string; x: number; y: number; c: string; bold: boolean }[];
  horizon?: number; rod?: number[]; path?: number[][];
}
export const MEMORY_SCENES: Readonly<Record<PlaceId, MemoryScene>> = { shooting_range: RANGE as MemoryScene, breakwater: PIER as MemoryScene, mountain_observatory: PEAK as MemoryScene };

/** Something to look at (Z). `main`: where the recollection begins; `way`: where she came in. */
export interface MemorySpot { id: string; label: string; x: number; half: number; main?: boolean; way?: boolean; /** Only once the recollection was seen: back to the choice of going. */ back?: boolean; /** Prompt this far above the ground. */ up?: number }
export interface MemoryPlace {
  spawn: number;
  /** Inner faces of the ends. */
  x0: number; x1: number;
  /** Ground: [x, y] points, straight in between. */
  path: readonly (readonly number[])[];
  spots: readonly MemorySpot[];
  /** She of today stands here while it plays (`seat`: a bench is there). */
  stand: number;
  /** Where the camera looks during the recollection (one for each part of it, `MemoryScenes`: view). */
  views: readonly { x: number; y: number }[];
  /** She turns this way for it. */
  face: 1 | -1;
  ambience: string;
}

export const MEMORY_PLACES: Readonly<Record<PlaceId, MemoryPlace>> = {
  shooting_range: {
    spawn: 92, x0: 26, x1: 1480, path: [[0, 303], [1560, 303]],
    spots: [
      { id: 'entrance', label: '입구', x: 92, half: 46, way: true, up: 128 },
      { id: 'chairs', label: '대기용 의자', x: 734, half: 52 },
      { id: 'targets', label: '표적지', x: 880, half: 44 },
      { id: 'booth', label: '사격 부스', x: 1136, half: 46, main: true },
      { id: 'back', label: '돌아가기', x: 1290, half: 44, back: true },
    ],
    stand: 1034, views: [{ x: 1140, y: 180 }, { x: 1186, y: 180 }], face: 1, ambience: 'rangeAmbience',
  },
  breakwater: {
    spawn: 66, x0: 40, x1: 1650, path: [[0, 303], [1720, 303]],
    spots: [
      { id: 'road', label: '산책로 입구', x: 66, half: 30, way: true },
      { id: 'rail', label: '난간', x: 354, half: 46 },
      { id: 'port', label: '항구', x: 690, half: 42 },
      { id: 'tackle', label: '낚시 도구', x: 1422, half: 44 },
      { id: 'end', label: '방파제 끝', x: 1566, half: 44, main: true },
      { id: 'back', label: '돌아가기', x: 1494, half: 26, back: true },
    ],
    stand: 1482, views: [{ x: 1400, y: 180 }, { x: 1390, y: 180 }], face: -1, ambience: 'pierAmbience',
  },
  mountain_observatory: {
    spawn: 62, x0: 20, x1: 1776, path: PEAK.path,
    spots: [
      { id: 'trail', label: '등산로 입구', x: 40, half: 30, way: true },
      { id: 'sign', label: '등산로 표지판', x: 128, half: 40 },
      { id: 'bench', label: '휴식용 벤치', x: 736, half: 50 },
      { id: 'deck', label: '전망대', x: 1466, half: 56, main: true, up: 113 },
      { id: 'back', label: '돌아가기', x: 1562, half: 36, back: true },
      { id: 'sunrise', label: '일출', x: 1650, half: 46 },
    ],
    stand: 1350, views: [{ x: 610, y: 400 }, { x: 736, y: 384 }, { x: 1480, y: 232 }], face: 1, ambience: 'peakAmbience',
  },
};

/** Height of the ground at x. */
export function groundAt(p: MemoryPlace, x: number): number {
  const a = p.path;
  if (x <= a[0][0]) return a[0][1];
  for (let i = 1; i < a.length; i++) if (x <= a[i][0]) { const [x0, y0] = a[i - 1], [x1, y1] = a[i]; return y0 + (y1 - y0) * (x - x0) / (x1 - x0); }
  return a[a.length - 1][1];
}

export const MEMORY_STAGE = 'memory:';

/** Walls only: the ground is moved under her feet along `path` by the director (slopes and steps without a jump). */
export function buildMemoryStage(id: PlaceId): StageData {
  const s = MEMORY_SCENES[id], p = MEMORY_PLACES[id], y = groundAt(p, p.spawn);
  return {
    id: MEMORY_STAGE + id, width: s.w, height: s.h, killY: s.h + 400, tile: 16,
    solids: [{ id: 1, x: p.x0 - 60, y: -400, w: 60, h: s.h + 800 }, { id: 2, x: p.x1, y: -400, w: 60, h: s.h + 800 }],
    zones: [{ id: 'place', name: id, x0: 0, x1: s.w, spawn: { x: p.spawn, y }, noCheckpoint: true }],
    enemies: [], interactables: [], markers: [], bossArena: { x0: 0, x1: 0, floorY: y },
  };
}
