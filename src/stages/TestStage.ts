import type { Solid } from '../physics/Collision';
import type { EnemySpawn, Interactable, Marker, StageData, Zone } from './StageData';

export const TILE = 16;

/**
 * One large connected sandbox. Geometry is authored in tile units (16px) and
 * laid out left to right: A (basic movement) .. G (boss arena).
 */
export function buildTestStage(): StageData {
  const solids: Solid[] = [];
  let id = 1;
  const r = (x: number, y: number, w: number, h: number, flags: { oneWay?: boolean; noThread?: boolean } = {}) => {
    solids.push({ id: id++, x: x * TILE, y: y * TILE, w: w * TILE, h: flags.oneWay ? 6 : h * TILE, ...flags });
  };
  const ow = { oneWay: true };

  // ---------- A: basic movement (0..100) ----------
  r(0, 0, 2, 64); // left boundary
  r(2, 50, 56, 14);
  r(10, 46, 6, 1, ow); r(18, 43, 5, 1, ow); r(26, 40, 5, 1, ow); r(34, 44, 4, 1, ow); r(40, 36, 6, 1, ow);
  r(46, 20, 8, 27); // low passage (crouch underneath)
  // jump distance pits: 3, 5, 7 tiles
  r(58, 58, 3, 6); r(61, 50, 6, 14); r(67, 58, 5, 6); r(72, 50, 6, 14); r(78, 58, 7, 6);

  // ---------- B: vertical (100..160) ----------
  r(85, 50, 57, 14);
  r(106, 12, 2, 32); r(98, 12, 8, 2); // wall-jump shaft left wall + top ledge
  r(114, 8, 2, 42); // shaft right wall
  r(116, 16, 6, 2); // ledge between shafts
  r(122, 16, 2, 28); r(127, 10, 2, 40); // narrow climb shaft
  r(132, 46, 4, 1, ow); // step to ceiling
  r(134, 38, 22, 3); // ceiling run
  r(142, 58, 14, 6); // shallow pit under ceiling
  r(156, 50, 4, 14);

  // ---------- C: web swing (160..260) ----------
  r(160, 30, 8, 34); // cliff
  r(176, 10, 3, 2); r(190, 6, 3, 2); r(204, 12, 3, 2); r(218, 8, 3, 2); r(232, 4, 3, 2); r(244, 10, 3, 2);
  r(196, 22, 2, 1); // low anchor for length adjustment
  r(211, 22, 3, 3, { noThread: true }); // thread cannot attach here
  r(238, 16, 8, 1, ow); // high inertia-leap target
  r(250, 34, 10, 30); // landing

  // ---------- D: wire (260..360) ----------
  r(260, 50, 14, 14);
  r(282, 16, 6, 2); r(290, 8, 4, 24); // high platform + tall structure
  r(300, 44, 6, 2); r(318, 36, 6, 2); r(338, 44, 8, 2);
  r(312, 22, 2, 10); // mid-air obstacle in the wire path
  r(348, 22, 6, 2); // diagonal target

  // ---------- E: combat (360..480) & F: stealth (480..600) floor ----------
  r(346, 50, 254, 14);
  r(380, 42, 6, 1, ow); r(408, 38, 8, 1, ow); r(440, 42, 6, 1, ow);
  r(395, 22, 3, 2); r(428, 18, 3, 2); r(462, 22, 3, 2);

  // F: stealth hall
  r(488, 30, 108, 4); // ceiling (hang path)
  r(494, 46, 3, 4); r(500, 42, 3, 8); // crates to reach the ceiling
  r(520, 47, 2, 3); r(560, 47, 2, 3); // low cover

  // ---------- G: boss (600..682) ----------
  r(600, 50, 80, 14);
  r(680, 0, 2, 64);
  r(600, 0, 80, 3);
  r(612, 18, 3, 2); r(638, 14, 4, 2); r(664, 18, 3, 2);
  r(612, 38, 6, 1, ow); r(656, 38, 6, 1, ow); r(634, 30, 6, 1, ow);

  const T = (t: number) => t * TILE;
  const zones: Zone[] = [
    { id: 'A', name: 'A — 기본 이동', x0: 0, x1: T(100), spawn: { x: T(5), y: T(50) } },
    { id: 'B', name: 'B — 수직 이동', x0: T(100), x1: T(160), spawn: { x: T(101), y: T(50) } },
    { id: 'C', name: 'C — 웹스윙', x0: T(160), x1: T(260), spawn: { x: T(164), y: T(30) } },
    { id: 'D', name: 'D — 와이어 이동', x0: T(260), x1: T(360), spawn: { x: T(263), y: T(50) } },
    { id: 'E', name: 'E — 전투', x0: T(360), x1: T(480), spawn: { x: T(362), y: T(50) } },
    { id: 'F', name: 'F — 잠입', x0: T(480), x1: T(600), spawn: { x: T(482), y: T(50) } },
    { id: 'G', name: 'G — 보스전', x0: T(600), x1: T(682), spawn: { x: T(603), y: T(50) } },
  ];

  const e = (kind: EnemySpawn['kind'], x: number, y: number, extra: Partial<EnemySpawn> = {}): EnemySpawn =>
    ({ kind, x: T(x), y: T(y), ...extra });
  const enemies: EnemySpawn[] = [
    // D: wire-attack practice
    e('dummy', 320, 36), e('flyer', 330, 28),
    // E: combat
    e('dummy', 368, 50), e('infiniteDummy', 374, 50),
    e('melee', 392, 50, { patrol: [T(386), T(400)] }),
    e('ranged', 420, 50, { facing: -1 }),
    e('flyer', 432, 34),
    e('elite', 458, 50, { patrol: [T(450), T(470)] }),
    // F: stealth
    e('patrol', 512, 50, { patrol: [T(504), T(540)] }),
    e('patrol', 575, 50, { patrol: [T(566), T(594)], facing: -1 }),
    e('elite', 545, 50, { patrol: [T(540), T(556)] }),
    // G: boss
    e('boss', 660, 50, { facing: -1 }),
  ];
  // stealth enemies use the patrol kind; the elite in F also starts unaware

  const interactables: Interactable[] = [
    { id: 1, kind: 'lure', x: T(532), y: T(50) },
    { id: 2, kind: 'lure', x: T(586), y: T(50) },
  ];

  const markers: Marker[] = [
    { x: T(59.5), y: T(49), text: '3' }, { x: T(69.5), y: T(49), text: '5' }, { x: T(81.5), y: T(49), text: '7' },
    { x: T(50), y: T(49.6), text: 'CROUCH' },
    ...Array.from({ length: 8 }, (_, i) => ({ x: T(86 + i * 2), y: T(50.6), text: `${i * 2}` })),
    { x: T(110), y: T(46), text: 'WALL JUMP' }, { x: T(125.5), y: T(46), text: 'CLIMB W' },
    { x: T(145), y: T(44), text: 'CEILING' },
    { x: T(212.5), y: T(26), text: 'NO THREAD' },
    { x: T(242), y: T(15), text: 'LEAP' },
    { x: T(313), y: T(21), text: 'OBSTACLE' },
    { x: T(532), y: T(46), text: 'LURE [F]' }, { x: T(586), y: T(46), text: 'LURE [F]' },
  ];

  return {
    width: T(682),
    height: T(64),
    killY: T(64) + 48,
    tile: TILE,
    solids,
    zones,
    enemies,
    interactables,
    markers,
    bossArena: { x0: T(604), x1: T(680) },
  };
}
