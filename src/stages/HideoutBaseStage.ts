import type { Solid } from '../physics/Collision';
import type { Prop, StageData } from './StageData';
import { buildHideoutStage, H_FLOOR, H_TILE, HIDEOUT } from './HideoutStage';

const T = (t: number) => t * H_TILE;

/**
 * Widow's hideout as the story's home base (아지트 복원). It is the living area of the first tutorial
 * hideout (`HideoutStage`, commit d62ac6f), read from that data so furniture, windows, shelf and floor
 * height are the same ones: everything left of `HIDEOUT.livingEnd` (tile 46). The training ground that
 * was built to the right of it (pits, tower, crates, dummies, triggers) is not taken.
 *
 * The cut is closed `exit` tiles further on: the original exit door and wall, moved from the far end.
 */
export const BASE = {
  /** Room kept from the original, in tiles. */
  room: HIDEOUT.livingEnd,
  /** Centre of the original case board and desk. */
  board: 24,
  /** Centre of the original sofa. */
  sofa: 34,
  /** Centre of the exit door. */
  door: 48,
  /** Inner face of the right wall; the stage is 2 tiles wider. */
  wall: 50,
} as const;

/** Something Widow can use here (Z, standing). New base functions = a new spot + its case in `HideoutDirector.use`. */
export interface BaseSpot {
  id: 'board' | 'sofa' | 'exit'; label: string; x: number; /** reach to each side, px */ half: number; y: number;
  /** Prompt this far above the floor. */ promptY: number;
  /** Tip of the guide arrow above the floor. */ arrowY: number;
}

export const BASE_SPOTS: readonly BaseSpot[] = [
  // the case board on the wall, used from in front of the desk below it
  { id: 'board', label: '임무 확인', x: T(BASE.board), half: 52, y: T(H_FLOOR), promptY: 178, arrowY: 172 },
  // Widow's own things (AT 파츠 명세 22)
  { id: 'sofa', label: '커스터마이징', x: T(BASE.sofa), half: 40, y: T(H_FLOOR), promptY: 140, arrowY: 66 },
  { id: 'exit', label: '나가기', x: T(BASE.door), half: 34, y: T(H_FLOOR), promptY: 152, arrowY: 172 },
];

export function buildHideoutBaseStage(): StageData {
  const src = buildHideoutStage();
  const end = T(BASE.room), wall = T(BASE.wall), width = wall + T(2), floorY = T(H_FLOOR);
  const solids: Solid[] = [];
  for (const s of src.solids) {
    if (s.x >= end) continue; // training ground
    const x1 = Math.min(s.x + s.w, wall); // the floor and the roof ran on to the right
    solids.push({ ...s, w: x1 - s.x });
  }
  solids.push({ id: Math.max(...solids.map((s) => s.id)) + 1, x: wall, y: 0, w: T(2), h: T(40) });
  const door = src.props!.find((p) => p.kind === 'door')!;
  const props: Prop[] = [...src.props!.filter((p) => p.x < end), { ...door, x: T(BASE.door) }];
  const living = src.zones.find((z) => z.id === 'living')!;
  return {
    id: 'hideoutBase',
    width, height: src.height, killY: src.killY, tile: src.tile,
    solids, props,
    zones: [{ ...living, name: '아지트', x1: width }],
    points: src.points!.filter((p) => p.id === 'spawn'),
    enemies: [], interactables: [], markers: [],
    bossArena: src.bossArena,
  };
}
