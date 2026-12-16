import type { Solid } from '../physics/Collision';
import type { EnemySpawn, Prop, StageData, StoryPoint, Zone } from './StageData';

export const H_TILE = 16;
/** Main floor top (tile row). */
export const H_FLOOR = 34;
/** Stage width in tiles. */
export const H_WIDTH = 384;

/**
 * Widow's hideout: a back-alley warehouse (오프닝·튜토리얼 명세 2). Left to right:
 * living area → basic movement → jump / dash → wall → sword → needle →
 * combined → exit door. Authored in 16 px tiles.
 *
 * Distances against the default movement values (tests/hideout.test.ts checks
 * every one with the real controller):
 * - the jump block is 3 tiles high (normal jump reach ≈ 8.7 tiles);
 * - pit 1 is 15 tiles wide: a normal jump (≈ 12 tiles) falls short, a dash jump clears it;
 * - pit 2 is 22 tiles wide: a dash jump alone falls short, a dash jump + air dash clears it;
 * - the tower is 14 tiles high: only wall climbing gets over it.
 * Pits have no floor; the tutorial safety mode returns the player to the last safe ground.
 */
export const HIDEOUT = {
  livingEnd: 46,
  jumpBlock: { x: 66, w: 6, h: 3 },
  pit1: { x0: 100, x1: 115 },
  pit2: { x0: 128, x1: 150 },
  tower: { x: 170, w: 4, h: 14 },
  farLedge: { x: 300, w: 8, h: 3 },
  door: 374,
} as const;

export function buildHideoutStage(): StageData {
  const T = (t: number) => t * H_TILE;
  const F = H_FLOOR, W = H_WIDTH, D = HIDEOUT;
  const solids: Solid[] = [];
  let id = 1;
  const r = (x: number, y: number, w: number, h: number, flags: { oneWay?: boolean; noThread?: boolean } = {}) => {
    solids.push({ id: id++, x: T(x), y: T(y), w: T(w), h: flags.oneWay ? 6 : T(h), ...flags });
  };

  r(0, 0, 2, 40); // left wall
  r(W - 2, 0, 2, 40); // right wall (behind the door)
  r(2, 0, W - 4, 5); // warehouse roof
  // floor, broken by the two pits. noThread: the pit walls cannot be clung to (wall climbing would skip the
  // dash steps); the floor is never a wire target in the hideout anyway (the wire is locked here).
  const pitWall = { noThread: true };
  r(2, F, D.pit1.x0 - 2, 6, pitWall);
  r(D.pit1.x1, F, D.pit2.x0 - D.pit1.x1, 6, pitWall);
  r(D.pit2.x1, F, W - 2 - D.pit2.x1, 6, pitWall);
  // basic movement: a crate stack to jump onto
  r(D.jumpBlock.x, F - D.jumpBlock.h, D.jumpBlock.w, D.jumpBlock.h);
  // wall: a tall container stack across the path (climb it)
  r(D.tower.x, F - D.tower.h, D.tower.w, D.tower.h);
  // needle range: a raised loading ledge for the far dummy
  r(D.farLedge.x, F - D.farLedge.h, D.farLedge.w, D.farLedge.h);
  // living area: a low mezzanine shelf (one-way, 3 tiles: jumping from it stays below the wall-climb goal)
  r(30, F - 3, 8, 1, { oneWay: true });

  const floorY = T(F);
  const zones: Zone[] = [
    { id: 'living', name: '은신처 — 생활 공간', x0: 0, x1: T(D.livingEnd), spawn: { x: T(14), y: floorY } },
    { id: 'move', name: '훈련장 — 기본 이동', x0: T(D.livingEnd), x1: T(84), spawn: { x: T(50), y: floorY } },
    { id: 'dash', name: '훈련장 — 점프·대시', x0: T(84), x1: T(156), spawn: { x: T(88), y: floorY } },
    { id: 'wall', name: '훈련장 — 벽', x0: T(156), x1: T(186), spawn: { x: T(158), y: floorY } },
    { id: 'sword', name: '훈련장 — 검', x0: T(186), x1: T(258), spawn: { x: T(190), y: floorY } },
    { id: 'needle', name: '훈련장 — 바늘', x0: T(258), x1: T(322), spawn: { x: T(262), y: floorY } },
    { id: 'combo', name: '훈련장 — 종합', x0: T(322), x1: T(358), spawn: { x: T(326), y: floorY } },
    { id: 'door', name: '출구', x0: T(358), x1: T(W), spawn: { x: T(362), y: floorY } },
  ];

  const enemies: EnemySpawn[] = [
    { kind: 'trainingDummy', x: T(56), y: floorY, facing: -1 }, // the one the opening camera looks at
    { kind: 'trainingDummy', x: T(200), y: floorY, facing: -1 },
    { kind: 'trainingDummy', x: T(212), y: floorY, facing: -1 },
    { kind: 'trainingDummyHigh', x: T(232), y: floorY - 104, facing: -1 }, // hangs above jump height of ground swings
    { kind: 'trainingDummy', x: T(248), y: floorY, facing: -1 },
    { kind: 'trainingDummy', x: T(276), y: floorY, facing: -1 },
    { kind: 'trainingDummyFar', x: T(D.farLedge.x + D.farLedge.w / 2), y: T(F - D.farLedge.h), facing: -1 },
    { kind: 'trainingDummy', x: T(334), y: floorY, facing: -1 },
    { kind: 'trainingDummy', x: T(346), y: floorY, facing: -1 },
  ];

  const props: Prop[] = [
    { kind: 'window', x: T(10), y: floorY },
    { kind: 'window', x: T(36), y: floorY },
    { kind: 'locker', x: T(5), y: floorY },
    { kind: 'coatRack', x: T(8), y: floorY },
    { kind: 'bed', x: T(13), y: floorY },
    { kind: 'lamp', x: T(18), y: floorY },
    { kind: 'board', x: T(24), y: floorY },
    { kind: 'desk', x: T(24), y: floorY },
    { kind: 'sofa', x: T(34), y: floorY },
    { kind: 'shelf', x: T(42), y: floorY },
    { kind: 'mat', x: T(60), y: floorY },
    { kind: 'crates', x: T(80), y: floorY },
    { kind: 'pipe', x: T(96), y: floorY },
    { kind: 'crates', x: T(162), y: floorY },
    { kind: 'mat', x: T(222), y: floorY },
    { kind: 'pipe', x: T(256), y: floorY },
    { kind: 'mat', x: T(290), y: floorY },
    { kind: 'crates', x: T(318), y: floorY },
    { kind: 'mat', x: T(340), y: floorY },
    { kind: 'door', x: T(D.door), y: floorY },
  ];

  const points: StoryPoint[] = [
    { id: 'spawn', x: T(14), y: floorY },
    { id: 'openingDummy', x: T(56), y: floorY - 60 },
    { id: 'desk', x: T(24), y: floorY },
    { id: 'doorTrigger', x: T(D.door - 6), y: floorY },
    { id: 'door', x: T(D.door), y: floorY },
  ];

  return {
    id: 'hideout',
    width: T(W), height: T(F + 5), killY: T(F + 3), tile: H_TILE,
    solids, zones, enemies, interactables: [], markers: [], props, points,
    bossArena: { x0: -2, x1: -1, floorY },
  };
}
