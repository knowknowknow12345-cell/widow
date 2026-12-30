import type { Solid } from '../physics/Collision';
import type { GimmickSpec } from '../gimmicks/GimmickData';
import type { EnemySpawn, Interactable, Marker, StageData, Zone } from './StageData';

export const TILE = 16;
/** Main floor top (tile row). */
export const FLOOR = 70;

/**
 * One large connected sandbox, authored in tile units (16px), laid out left to
 * right: A basic movement, B dash, C wall jump, D wire movement, E combat,
 * F wire combat, G stealth, H boss arena, I wall / ceiling surfaces (behind the
 * arena's right wall: reach it with the debug panel's zone jump).
 *
 * Distances are chosen from the spec's temporary values: jump 140px (8.75
 * tiles), normal jump distance ~12 tiles, dash jump ~19 tiles, air dash
 * +7 tiles (measured in tests/stage.test.ts), wire range 420px (26 tiles).
 */
export function buildTestStage(): StageData {
  const solids: Solid[] = [];
  let id = 1;
  const r = (x: number, y: number, w: number, h: number, flags: { oneWay?: boolean; noThread?: boolean } = {}) => {
    solids.push({ id: id++, x: x * TILE, y: y * TILE, w: w * TILE, h: flags.oneWay ? 6 : h * TILE, ...flags });
  };
  const ow = { oneWay: true };
  const F = FLOOR;

  // ---------- A: basic movement (0..90) ----------
  r(0, 0, 2, 78); // left boundary
  r(2, F, 88, 8);
  // step blocks of different heights (tiles): 3 5 7 8 reachable by a normal jump, 10 is not
  r(20, F - 3, 4, 3); r(30, F - 5, 4, 5); r(40, F - 7, 4, 7); r(50, F - 8, 4, 8); r(60, F - 10, 4, 10);
  r(70, F - 8, 6, 1, ow); r(79, F - 14, 6, 1, ow); // stacked one-way platforms (high jump chain)

  // ---------- B: dash (90..204) ----------
  r(90, F, 40, 8);
  r(100, F - 11, 30, 2); // low ceiling over the dash corridor (9 tiles clearance: ~4 tiles of headroom for the 80px collider)
  // gaps measured against the default values: normal jump ≈12 tiles, dash jump ≈19, dash jump + air dash ≈26
  // 10 (normal jump), 16 (dash jump), 23 (dash jump + air dash required)
  r(130, 76, 10, 2); r(140, F, 6, 8);
  r(146, 76, 16, 2); r(162, F, 19, 8);
  r(181, 76, 23, 2);

  // ---------- C: wall jump (204..300) ----------
  r(204, F, 96, 8);
  r(220, 14, 3, F - 14); // very tall free-standing wall: climb one side only
  r(240, 30, 2, F - 30); r(249, 20, 2, F - 20); // two-wall shaft, different heights
  r(262, F - 20, 2, 20); r(270, F - 30, 2, 30); r(278, F - 38, 2, 38); // walls of increasing height
  r(286, F - 6, 6, 1, ow);

  // ---------- D: wire movement (300..430) ----------
  r(300, F, 14, 8); // start ledge, chasm to the right
  r(304, 44, 8, 2); // ceiling beam: straight-up wire
  r(338, 64, 6, 5); // P1: horizontal wire target (side face)
  r(330, 40, 6, 2, { noThread: true }); // thread cannot attach
  r(356, 36, 4, 26); // tall structure: → from the top of P1 (climb P1's side first), then climb it
  r(374, 50, 8, 2); // far platform: jump down from the structure top
  r(396, 40, 2, 12); // obstacle in the direct path
  r(406, 56, 24, 22); // arrival ledge

  // ---------- E: combat (430..540) ----------
  r(430, F, 110, 8);
  r(470, F - 8, 8, 1, ow); r(500, F - 10, 8, 1, ow);

  // ---------- F: wire combat (540..650) ----------
  r(540, F, 110, 8);
  r(580, 52, 8, 2); // high platform (ranged enemy on top)
  r(634, F - 12, 2, 12); // wall hiding an enemy behind it

  // ---------- G: stealth (650..770) ----------
  r(650, F, 120, 8);
  r(660, 52, 100, 3); // ceiling (test-only ceiling hang / ambush)
  r(664, F - 4, 3, 4); r(670, F - 8, 3, 8); // crates up to the ceiling
  r(700, F - 4, 2, 4); r(740, F - 4, 2, 4); // low cover (4 tiles: hides the 50px crouching collider from the 90px enemies' eyes)

  // ---------- H: boss arena (770..860) ----------
  r(770, F, 90, 8);
  r(770, 40, 2, 24); // left wall, 6 tile opening at the floor (80px collider)
  r(858, 0, 2, 78); // arena right wall (zone I lies behind it)
  r(770, 36, 90, 4); // ceiling
  r(785, F - 10, 8, 1, ow); r(835, F - 10, 8, 1, ow); r(808, F - 17, 12, 1, ow);

  // ---------- I: wall / ceiling surfaces (860..1006) ----------
  // jump reach (140px jump, 80px collider): the head touches anything whose underside is at or below tile row 56.3
  r(860, F, 146, 8);
  r(868, 22, 3, F - 22); // I1 tall single wall (48 tiles): climb to the top and stand on it
  r(880, 56, 30, 3); // I2 long ceiling slab (jump + ↑ to hang); its ends wrap onto 3-tile outer walls and the roof
  r(926, 36, 6, F - 36); r(916, 36, 10, 3); // I3 tower with an overhang: wall -> inner corner -> overhang -> outer corner -> roof
  r(940, 58, 14, 2); r(954, 58, 3, 12); // I4 inner corner: low ceiling meeting a wall
  r(964, 50, 12, F - 50); // I5 building: climb the wall, step onto the roof
  r(984, 53, 8, 6); // I6 floating block: go all the way around it (4 corners in a row)
  r(1006, 0, 2, 78); // right boundary of I

  // ---------- J: what answers to absorbed AT (1008..1120) ----------
  r(1008, F, 112, 8);
  r(1030, F - 16, 4, 4); r(1038, F - 16, 4, 4); r(1030, F - 24, 12, 1); // a closed room over the weak ceiling
  r(1030, F - 23, 1, 7); r(1041, F - 23, 1, 7);
  r(1047, F - 16, 8, 1); // shelf with the rolled ladder at its edge
  for (const x of [1062, 1071, 1080, 1089]) r(x, 30, 2, F - 6 - 30); // walls with one low way through each
  r(1108, 30, 2, F - 6 - 30);
  r(1118, 0, 2, 78);

  const T = (t: number) => t * TILE;
  const zones: Zone[] = [
    { id: 'A', name: 'A — 기본 이동', x0: 0, x1: T(90), spawn: { x: T(6), y: T(F) } },
    { id: 'B', name: 'B — 대시', x0: T(90), x1: T(204), spawn: { x: T(92), y: T(F) } },
    { id: 'C', name: 'C — 벽차기', x0: T(204), x1: T(300), spawn: { x: T(207), y: T(F) } },
    { id: 'D', name: 'D — 와이어 이동', x0: T(300), x1: T(430), spawn: { x: T(308), y: T(F) } },
    { id: 'E', name: 'E — 전투', x0: T(430), x1: T(540), spawn: { x: T(433), y: T(F) } },
    { id: 'F', name: 'F — 와이어 전투', x0: T(540), x1: T(650), spawn: { x: T(543), y: T(F) } },
    { id: 'G', name: 'G — 잠입', x0: T(650), x1: T(770), spawn: { x: T(653), y: T(F) } },
    { id: 'H', name: 'H — 보스전', x0: T(770), x1: T(860), spawn: { x: T(775), y: T(F) } },
    { id: 'I', name: 'I — 벽·천장 이동', x0: T(860), x1: T(1008), spawn: { x: T(863), y: T(F) } },
    { id: 'J', name: 'J — 속성 오브젝트', x0: T(1008), x1: T(1120), spawn: { x: T(1011), y: T(F) } },
  ];

  const e = (kind: EnemySpawn['kind'], x: number, y: number, extra: Partial<EnemySpawn> = {}): EnemySpawn =>
    ({ kind, x: T(x), y: T(y), ...extra });
  const enemies: EnemySpawn[] = [
    // E: combat
    e('dummy', 442, F), e('infiniteDummy', 450, F),
    e('melee', 465, F, { patrol: [T(458), T(476)] }),
    e('ranged', 492, F, { facing: -1 }),
    e('flyer', 505, F - 12),
    e('elite', 524, F, { patrol: [T(516), T(534)] }),
    // F: wire combat
    e('melee', 556, F, { facing: -1 }),
    e('flyer', 568, F - 13),
    e('ranged', 584, 52, { facing: -1 }),
    e('melee', 602, F, { patrol: [T(594), T(614)] }),
    e('dummy', 620, F), e('dummy', 623, F), e('dummy', 626, F),
    e('dummy', 640, F),
    e('ranged', 646, F, { facing: -1 }),
    // G: stealth
    e('patrol', 690, F, { patrol: [T(680), T(712)] }),
    e('elite', 720, F, { patrol: [T(714), T(728)] }),
    e('patrol', 748, F, { patrol: [T(734), T(762)], facing: -1 }),
    // J: absorbed AT
    e('flameDummy', 1017, F), e('atFlyer', 1026, F - 11),
    // H: boss
    e('boss', 830, F, { facing: -1 }),
  ];

  const interactables: Interactable[] = [{ id: 1, kind: 'lure', x: T(706), y: T(F) }];

  const box = (x: number, y: number, w: number, h: number) => ({ x: T(x), y: T(y), w: T(w), h: T(h) });
  const again = { kind: 'attrObject' as const, again: true };
  const gimmicks: GimmickSpec[] = [
    { ...again, id: 'tCeiling', attribute: 'gravity', look: 'weakCeiling', rect: box(1034, F - 14, 4, 1.4) },
    { ...again, id: 'tLadder', attribute: 'gravity', look: 'ladder', rect: box(1055, F - 16, 2, 1), to: { x: T(1055), y: T(F - 16), w: 12, h: T(15) } },
    { ...again, id: 'tIce', attribute: 'flame', look: 'ice', rect: box(1062, F - 6, 2, 6) },
    { ...again, id: 'tCompound', attribute: 'flame', look: 'compound', rect: box(1071, F - 6, 2, 6) },
    { ...again, id: 'tMatter', attribute: 'flame', look: 'atMatter', rect: box(1080, F - 6, 2, 6) },
    { ...again, id: 'tWaste', attribute: 'flame', look: 'waste', rect: box(1088, F - 6, 4, 6) },
    { ...again, id: 'tRope', attribute: 'flame', look: 'rope', rect: { x: T(1099) - 4, y: T(F - 9), w: 8, h: T(6) }, from: box(1097, F - 3 - 9, 4, 3), to: box(1097, F - 3, 4, 3) },
    { ...again, id: 'tHeat', attribute: 'flame', look: 'heatDevice', rect: box(1104, F - 5, 1.6, 2.6), opens: ['tDoor'] },
    { kind: 'automaticDoor', id: 'tDoor', rect: box(1108, F - 6, 2, 6), initial: 'closed' },
  ];

  const markers: Marker[] = [
    { x: T(22), y: T(F - 4), text: '3' }, { x: T(32), y: T(F - 6), text: '5' }, { x: T(42), y: T(F - 8), text: '7' },
    { x: T(52), y: T(F - 9), text: '8' }, { x: T(62), y: T(F - 11), text: '10' },
    { x: T(115), y: T(F - 2), text: 'DASH CORRIDOR' },
    { x: T(135), y: T(F - 1), text: '10' }, { x: T(154), y: T(F - 1), text: '16 DASH JUMP' },
    { x: T(192), y: T(F - 1), text: '23 DASH JUMP + AIR DASH' },
    { x: T(221.5), y: T(F - 2), text: 'ONE WALL' }, { x: T(245.5), y: T(F - 2), text: 'TWO WALLS' },
    { x: T(308), y: T(43), text: '↑+V' }, { x: T(341), y: T(63), text: '→+V' },
    { x: T(333), y: T(39), text: 'NO THREAD' }, { x: T(350), y: T(60), text: '→+V (TOP)' },
    { x: T(378), y: T(49), text: '→+V / DROP' }, { x: T(397), y: T(39), text: 'OBSTACLE' },
    { x: T(637), y: T(F - 13), text: 'BEHIND WALL' },
    { x: T(706), y: T(F - 2), text: 'LURE [F]' },
    { x: T(869.5), y: T(F - 2), text: 'TALL WALL ↑' }, { x: T(895), y: T(F - 2), text: 'CEILING (Z + ↑)' },
    { x: T(920), y: T(F - 2), text: 'OVERHANG' }, { x: T(946), y: T(F - 2), text: 'INNER CORNER' },
    { x: T(970), y: T(F - 2), text: 'ROOF' }, { x: T(988), y: T(F - 2), text: 'AROUND' },
  ];

  return {
    width: T(1120),
    height: T(78),
    killY: T(78) + 48,
    tile: TILE,
    solids,
    zones,
    enemies,
    interactables,
    gimmicks,
    markers,
    bossArena: { x0: T(772), x1: T(858), floorY: T(F) },
  };
}
