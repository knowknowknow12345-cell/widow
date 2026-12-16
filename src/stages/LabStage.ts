import type { Solid } from '../physics/Collision';
import type { EnemySpawn, Prop, StageData, StoryPoint, Zone } from './StageData';
import { buildSeungsa, S1 } from './SeungsaStage';

export const L_TILE = 16;
/** Lower level floor (tile row): lab, corridors, the two broken bridges, the shaft. */
export const L_FLOOR = 40;
/** Upper level floor (tile row) after the maintenance shaft: 14 tiles higher. */
export const L_UPPER = 26;
export const L_WIDTH = 560;

/**
 * The 4th organisation's AT-energy research facility (오프닝 전면 개편 8, 16). Left to right:
 * exterior ledge (hidden, off camera) → lab (opening) → corridor → guard post → broken corridor →
 * long corridor → collapsed bridge → sky bridge → maintenance shaft → (upper level) elite post →
 * platforms → ranged post → interior → sealed bulkhead (extension point: the rest of the facility is
 * not designed yet). Authored in 16 px tiles.
 *
 * Distances reuse the hideout's values that tests/hideout.test.ts measured with the real controller
 * (tests/raid.test.ts checks them again here):
 * - debris 3 tiles high: a normal jump (≈ 8.7 tiles) clears it, walking does not;
 * - collapsed bridge gap 15 tiles: a normal jump (≈ 12) falls short, a dash jump clears it;
 * - sky bridge gap 22 tiles: a dash jump alone falls short, dash jump + air dash clears it;
 * - shaft wall 14 tiles: only wall climbing gets up.
 * Nothing needs the wire, charge attacks or the binding bomb. The two gaps are open shafts; falling in
 * returns the player to the near edge with no damage (RaidDirector: safe retry, 명세 17 STEP 07). Their
 * walls are `noThread` (no clinging), so climbing out of a gap cannot skip the jump lessons.
 */
export const LAB = {
  window: { x: 3, top: 13 },          // left exterior wall with the big floor-to-ceiling window (opening rows F-13..F)
  labDoor: 50,                         // lab right wall with the door
  /** Door opening height in tiles (tall enough that a jump under it never bumps). */
  labDoorH: 16,
  debris: [{ x: 128, w: 4, h: 3 }, { x: 140, w: 3, h: 3 }],
  gap1: { x0: 212, x1: 227 },          // dash jump
  gap2: { x0: 252, x1: 274 },          // dash jump + air dash
  /** Falling this far below the floor inside a gap returns the player to the near edge. */
  fallReturn: 3,
  shaftWall: 304,                      // upper block starts here (14 tiles above the lower floor)
  platforms: [{ x: 360, w: 8, h: 4 }, { x: 374, w: 8, h: 6 }, { x: 388, w: 8, h: 4 }],
  rangedLedge: { x: 432, w: 14, h: 4 },
  bulkhead: 552,
  /**
   * Room heights in tiles (floor to ceiling), user request: no head bumps. A jump peaks at 140 px with an
   * 80 px collider = 13.75 tiles; from the highest platform (6 tiles) 19.75. Every ceiling stays above that
   * with room to spare (tests/raid.test.ts "ceilings").
   */
  ceiling: { lab: 20, corridor: 20, broken: 21, long: 19, upper: 22 },
} as const;

export function buildLabStage(): StageData {
  const T = (t: number) => t * L_TILE;
  const F = L_FLOOR, U = L_UPPER, D = LAB, W = L_WIDTH;
  const BOTTOM = F + 10;
  const solids: Solid[] = [];
  let id = 1;
  const r = (x: number, y: number, w: number, h: number, flags: { oneWay?: boolean; noThread?: boolean } = {}) => {
    solids.push({ id: id++, x: T(x), y: T(y), w: T(w), h: flags.oneWay ? 6 : T(h), ...flags });
  };

  // ---- exterior ledge (x < 0 is never on camera: Widow waits there before the window breaks)
  r(-18, 0, 2, BOTTOM);                       // far-left boundary
  r(-16, F, 16 + D.window.x + 1, BOTTOM - F); // ledge + floor under the window
  // ---- lab: exterior wall with a floor-to-ceiling window, ceiling, right wall with the door
  const C = D.ceiling;
  r(D.window.x, F - C.lab, 1, C.lab - D.window.top);  // wall above the window
  r(D.window.x, F - C.lab - 2, D.labDoor + 2 - D.window.x, 2); // lab ceiling slab
  const edge = { noThread: true }; // gap walls: no clinging (see header)
  r(D.window.x + 1, F, D.gap1.x0 - D.window.x - 1, BOTTOM - F, edge); // floor: lab → corridors → collapsed bridge
  r(D.labDoor, F - C.lab, 2, C.lab - D.labDoorH); // wall above the lab door (opening rows F-labDoorH..F)
  // corridors (lab door → long corridor)
  r(D.labDoor + 2, F - C.corridor - 3, 120 - D.labDoor - 2, 3);
  // broken corridor: ceiling a little higher, partly caved in
  r(120, F - C.broken - 3, 30, 3);
  for (const d of D.debris) r(d.x, F - d.h, d.w, d.h);
  // long corridor
  r(150, F - C.long - 3, 56, 3);
  // ---- collapsed bridge (dash jump) and sky bridge (dash jump + air dash): open gaps
  r(D.gap1.x1, F, D.gap2.x0 - D.gap1.x1, BOTTOM - F, edge);
  r(D.gap2.x1, F, D.shaftWall - D.gap2.x1, BOTTOM - F, edge);
  // open sky over the bridges: no ceiling between 206 and the shaft (night sky, building tops)
  // ---- maintenance shaft: the upper block's face is the wall to climb (14 tiles)
  r(D.shaftWall, U, W - D.shaftWall, BOTTOM - U);
  r(290, U - C.upper - 3, W - 290, 3);        // shaft + upper level ceiling
  // ---- upper level
  for (const p of D.platforms) r(p.x, U - p.h, p.w, 1, { oneWay: true });
  r(D.rangedLedge.x, U - D.rangedLedge.h, D.rangedLedge.w, D.rangedLedge.h);
  // the bulkhead at the end of the tutorial is a sensor door now (STAGE 01: the office lies behind it)

  const floorY = T(F), upY = T(U);
  const zones: Zone[] = [
    { id: 'lab', name: '상층 연구실', x0: T(-18), x1: T(D.labDoor + 2), spawn: { x: T(24), y: floorY } },
    { id: 'corridor', name: '연구실 앞 복도', x0: T(D.labDoor + 2), x1: T(80), spawn: { x: T(54), y: floorY } },
    { id: 'guardpost', name: '경비 구역', x0: T(80), x1: T(120), spawn: { x: T(82), y: floorY } },
    { id: 'broken', name: '파손된 통로', x0: T(120), x1: T(150), spawn: { x: T(122), y: floorY } },
    { id: 'long', name: '긴 복도', x0: T(150), x1: T(206), spawn: { x: T(152), y: floorY } },
    { id: 'collapsed', name: '무너진 연결 통로', x0: T(206), x1: T(240), spawn: { x: T(207), y: floorY } },
    { id: 'skybridge', name: '고층 연결 통로', x0: T(240), x1: T(288), spawn: { x: T(244), y: floorY } },
    { id: 'shaft', name: '수직 정비 통로', x0: T(288), x1: T(D.shaftWall + 2), spawn: { x: T(292), y: floorY } },
    { id: 'elite', name: '정예 경비 구역', x0: T(D.shaftWall + 2), x1: T(352), spawn: { x: T(308), y: upY } },
    { id: 'platforms', name: '중층 작업 구역', x0: T(352), x1: T(404), spawn: { x: T(354), y: upY } },
    { id: 'ranged', name: '원거리 경비 구역', x0: T(404), x1: T(462), spawn: { x: T(406), y: upY } },
    { id: 'interior', name: '시설 내부', x0: T(462), x1: T(W), spawn: { x: T(464), y: upY } },
  ];

  const enemies: EnemySpawn[] = [
    { kind: 'doctor', x: T(24), y: floorY, facing: 1 },               // index 0: the opening's doctor
    { kind: 'guard', x: T(66), y: floorY, facing: -1 },               // STEP 02: one, weak
    { kind: 'guard', x: T(98), y: floorY, facing: -1 },               // STEP 03: a few
    { kind: 'guard', x: T(106), y: floorY, facing: -1 },
    { kind: 'guard', x: T(114), y: floorY, facing: -1 },
    { kind: 'guard', x: T(196), y: floorY, facing: -1 },              // end of the long corridor
    { kind: 'guardElite', x: T(326), y: upY, facing: -1 },            // STEP 09
    { kind: 'guardElite', x: T(342), y: upY, facing: -1 },
    { kind: 'guard', x: T(364), y: upY - T(4), facing: -1 },          // STEP 10: on the platforms
    { kind: 'guard', x: T(378), y: upY - T(6), facing: -1 },
    { kind: 'guard', x: T(392), y: upY - T(4), facing: -1 },
    { kind: 'guardRanged', x: T(436), y: upY - T(4), facing: -1 },    // STEP 11-13: far, on the ledge
    { kind: 'guardRanged', x: T(442), y: upY - T(4), facing: -1 },
    { kind: 'guard', x: T(452), y: upY, facing: -1 },
    { kind: 'guard', x: T(486), y: upY, facing: -1 },                 // free fight
    { kind: 'guardRanged', x: T(510), y: upY, facing: -1 },
    { kind: 'guardElite', x: T(526), y: upY, facing: -1 },
    { kind: 'guard', x: T(540), y: upY, facing: -1 },
  ];

  const props: Prop[] = [
    // lab
    { kind: 'research', x: T(10), y: floorY },
    { kind: 'cabinet', x: T(7), y: floorY },
    { kind: 'tank', x: T(13), y: floorY },
    { kind: 'labDesk', x: T(27), y: floorY },
    { kind: 'monitors', x: T(27), y: floorY },
    { kind: 'equipment', x: T(32), y: floorY },
    { kind: 'tank', x: T(37), y: floorY },
    { kind: 'tank', x: T(40), y: floorY },
    { kind: 'server', x: T(44), y: floorY },
    { kind: 'cabinet', x: T(47), y: floorY },
    { kind: 'alarm', x: T(26), y: T(F - D.ceiling.lab) },
    { kind: 'alarm', x: T(46), y: T(F - D.ceiling.lab) },
    { kind: 'labLight', x: T(14), y: T(F - D.ceiling.lab) },
    { kind: 'labLight', x: T(30), y: T(F - D.ceiling.lab) },
    { kind: 'labLight', x: T(42), y: T(F - D.ceiling.lab) },
    { kind: 'cables', x: T(18), y: T(F - D.ceiling.lab) },
    { kind: 'labDoor', x: T(D.labDoor + 1), y: floorY },
    { kind: 'warning', x: T(D.gap1.x0 - 2), y: floorY },
    { kind: 'warning', x: T(D.gap2.x0 - 2), y: floorY },
    // corridors
    { kind: 'emergencyLight', x: T(60), y: T(F - D.ceiling.corridor + 3) },
    { kind: 'vent', x: T(70), y: floorY },
    { kind: 'warning', x: T(78), y: floorY },
    { kind: 'console', x: T(88), y: floorY },
    { kind: 'emergencyLight', x: T(96), y: T(F - D.ceiling.corridor + 3) },
    { kind: 'cabinet', x: T(117), y: floorY },
    { kind: 'cables', x: T(126), y: T(F - D.ceiling.broken) },
    { kind: 'debris', x: T(134), y: floorY, w: T(5) },
    { kind: 'emergencyLight', x: T(132), y: T(F - D.ceiling.broken + 3) },
    { kind: 'emergencyLight', x: T(166), y: T(F - D.ceiling.long + 3) },
    { kind: 'vent', x: T(176), y: floorY },
    { kind: 'emergencyLight', x: T(190), y: T(F - D.ceiling.long + 3) },
    { kind: 'warning', x: T(204), y: floorY },
    { kind: 'warning', x: T(296), y: floorY },
    // upper level
    { kind: 'emergencyLight', x: T(316), y: T(U - D.ceiling.upper + 3) },
    { kind: 'console', x: T(336), y: upY },
    { kind: 'emergencyLight', x: T(366), y: T(U - D.ceiling.upper + 3) },
    { kind: 'server', x: T(400), y: upY },
    { kind: 'emergencyLight', x: T(420), y: T(U - D.ceiling.upper + 3) },
    { kind: 'tank', x: T(470), y: upY },
    { kind: 'monitors', x: T(494), y: upY },
    { kind: 'labDesk', x: T(494), y: upY },
    { kind: 'emergencyLight', x: T(504), y: T(U - D.ceiling.upper + 3) },
    { kind: 'cabinet', x: T(520), y: upY },
  ];

  const points: StoryPoint[] = [
    { id: 'widowStart', x: T(-9), y: floorY },
    { id: 'doctor', x: T(24), y: floorY },
    /** The opening's fixed shot: the doctor and the window both in view. */
    { id: 'openingView', x: T(21), y: floorY - 70 },
    { id: 'windowView', x: T(13), y: floorY - 70 },
    { id: 'window', x: T(D.window.x) + 8, y: floorY - T(5) },
    { id: 'labDoor', x: T(D.labDoor + 1), y: floorY },
    { id: 'shaftTop', x: T(D.shaftWall + 2), y: upY },
    { id: 'bulkhead', x: T(D.bulkhead), y: upY },
  ];

  // ---- STAGE 01: 승사전자 beyond the bulkhead (office → … → data room)
  const s1 = buildSeungsa(id);
  return {
    id: 'lab',
    width: T(S1.width), height: T(S1.bottom), killY: T(S1.bottom + 2), tile: L_TILE,
    solids: [...solids, ...s1.solids], zones: [...zones, ...s1.zones], enemies: [...enemies, ...s1.enemies],
    interactables: [], markers: [], props: [...props, ...s1.props], points: [...points, ...s1.points],
    gimmicks: s1.gimmicks,
    bossArena: { x0: -2, x1: -1, floorY },
  };
}
