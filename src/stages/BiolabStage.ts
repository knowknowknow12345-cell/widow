import type { AtItemId } from '../config/AtParts';
import type { GimmickSpec, Side } from '../gimmicks/GimmickData';
import type { Solid } from '../physics/Collision';
import { biolabProps } from './BiolabProps';
import type { CameraFrame, Cover, EnemyKind, EnemySpawn, Room, StageData, StoryPoint, Zone } from './StageData';

/**
 * STAGE 04 — 지하 생명공학 연구소 (RESEARCH ROUTE). Unlike the other stages this one is cut out of solid ground: `open`
 * carves a space, `block` puts something back, whatever is left is wall. So nothing leads out of it by itself.
 * Left to right in 16 px tiles (row = floor):
 *
 *   01 way down 2–112 (40 → 66) → 02 offices and labs 112–196 → 03 cells 198–300 → 04 implant room 302–372 →
 *   05 tissue 374–468 (66 → 34) → 06 tanks 468–560 (58) → 07 nerve tests 562–624 → 08 high-risk cells 624–710 (72) →
 *   09 analysis 712–808 → 10 central research 812–880 → 11 the last door 882–930, and the final laboratory 933–982.
 *
 *   over 07: the phantom course (rows −6 … 34)     under 08: the carapace cells (rows 65 … 132)
 *   over 09: the superconductor's store            under 09: the energy store with the core (rows 76 … 106)
 *
 * Fitted to the unchanged movement (jump 8.75 tiles, dash jump 18.8, + air dash 26.2, wire 26). Nothing in it needs an
 * AT part, a combination of parts or a weapon out of MEMORIES (tests/stage04route, stage04challenge).
 */
export const BL = {
  width: 990, top: -20, /** Rows below are counted from here: the finished stage lies this many rows lower, so that nothing of it is above 0. */ drop: 20, height: 142,
  /** The door of the final laboratory and the room behind it. */
  door: 930, lab: { x0: 933, x1: 983, ceil: 49, floor: 72 },
  /** What the way in from above and the two shut wings are called by the tests and the story. */
  phantom: { x0: 561, x1: 648, top: -12, bottom: 37 }, carapace: { x0: 605, x1: 736, top: 62, bottom: 133 },
} as const;

/** Prop kinds of this stage (rendering/biolab). */
export type BiolabPropKind =
  | 'blGate' | 'blBooth' | 'blLamp' | 'blAlarm' | 'blSign' | 'blDesk' | 'blShelf' | 'blCabinet' | 'blMonitors' | 'blServer' | 'blPapers' | 'blGlass'
  | 'blCell' | 'blBed' | 'blIv' | 'blImplant' | 'blPower' | 'blWindow' | 'blTank' | 'blBigTank' | 'blPipes' | 'blAnalyzer' | 'blStore' | 'blFlesh' | 'blVein' | 'blPod' | 'blClaw' | 'blTag' | 'blBigDoor' | 'blScanner' | 'blColumn' | 'blFan' | 'blGown';

type Skin = 'concrete' | 'lab' | 'cell' | 'clinic' | 'flesh' | 'vat' | 'nerve' | 'vault' | 'data';

export function buildBiolabStage(): StageData {
  const TILE = 16, T = (t: number): number => Math.round(t * TILE);
  const W = BL.width + 4, X0 = -4, Y0 = BL.top, HH = BL.height - Y0;
  const walls = new Uint8Array(W * HH).fill(1), skins: Skin[] = ['concrete', 'lab', 'cell', 'clinic', 'flesh', 'vat', 'nerve', 'vault', 'data'];
  const solids: Solid[] = [], enemies: EnemySpawn[] = [], g: GimmickSpec[] = [], rooms: Room[] = [], covers: Cover[] = [], frames: CameraFrame[] = [];
  let id = 1, n = 1;
  const fill = (x: number, y: number, w: number, h: number, v: number): void => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) walls[(j - Y0) * W + i - X0] = v; };
  const code = (s: Skin): number => skins.indexOf(s) + 1;
  /** What the ground is made of from here to there, before anything is cut out of it. */
  const ground = (x0: number, x1: number, y0: number, y1: number, s: Skin): void => fill(x0, y0, x1 - x0, y1 - y0, code(s));
  /** A free space from x0 to x1, ceiling row to floor row. */
  const open = (x0: number, x1: number, ceil: number, floor: number, theme: string): void => { fill(x0, ceil, x1 - x0, floor - ceil, 0); rooms.push({ x: T(x0), y: T(ceil), w: T(x1 - x0), h: T(floor - ceil), theme }); };
  const block = (x: number, y: number, w: number, h: number, s: Skin): void => fill(x, y, w, h, code(s));
  const walk = (x: number, y: number, w: number): void => { solids.push({ id: id++, x: T(x), y: T(y), w: T(w), h: 6, oneWay: true, skin: 'catwalk' }); };
  const cover = (x: number, y: number, w: number, h: number, look: Skin): void => { covers.push({ x: T(x), y: T(y), w: T(w), h: T(h), look }); };
  const foe = (kind: EnemyKind, x: number, row: number, o: Partial<EnemySpawn> = {}): void => { enemies.push({ kind, x: T(x), y: T(row), facing: -1, ...o }); };
  const beacon = (bid: string, x: number, row: number, label: string, tall = 9): void => { g.push({ id: bid, kind: 'checkpoint', x: T(x), y: T(row), label, tall: T(tall) }); };
  const heal = (x: number, row: number, amount: number): void => { g.push({ id: `hp${n++}`, kind: 'recoveryPickup', x: T(x), y: T(row), amount }); };
  const item = (what: AtItemId, x: number, row: number): void => { g.push({ id: `at_${what}`, kind: 'atItem', item: what, x: T(x), y: T(row) }); };
  const record = (rid: string, x: number, row: number): void => { g.push({ id: rid, kind: 'record', x: T(x), y: T(row), ask: true }); };
  const door = (did: string, x: number, w: number, top: number, bottom: number, sensor = 110): void => { g.push({ id: did, kind: 'automaticDoor', rect: { x: T(x), y: T(top), w: T(w), h: T(bottom - top) }, initial: 'closed', sensor, look: 'bulkhead' }); };
  const box = (x: number, y: number, w: number, h: number) => ({ x: T(x), y: T(y), w: T(w), h: T(h) });
  /** `c`: rest, hold, offset (s). It always warns for 0.6 s. */
  const tissue = (x: number, y: number, w: number, h: number, dir: Side, size: number, c: [number, number, number]): void => {
    g.push({ id: `tissue${n++}`, kind: 'tissue', rect: box(x, y, w, h), dir, size: T(size), cycle: { rest: c[0], warn: 0.6, grow: 0.32, hold: c[1], shrink: 0.4, offset: c[2] }, damage: 40 });
  };
  const arm = (x: number, y: number, dir: Side, reach = 9, o: { rest?: number; windup?: number; sensor?: string; ambush?: { id: string; wave: number } } = {}): void => {
    g.push({ id: `arm${n++}`, kind: 'tentacle', x: T(x), y: T(y), dir, reach: T(reach), windup: o.windup ?? 0.65, rest: o.rest ?? 1.1, damage: 30, sensor: o.sensor, ambush: o.ambush });
  };
  const sensor = (sid: string, x: number, y: number, w: number, h: number): void => { g.push({ id: sid, kind: 'sensor', rect: box(x, y, w, h), delay: 0.75, awake: 3.2 }); };
  const gland = (x: number, y: number, dir: Side, aim: number, speed: number, every: number, offset: number, gravity = 0, ambush?: { id: string; wave: number }): void => { g.push({ id: `gland${n++}`, kind: 'gland', x: T(x), y: T(y), dir, aim, speed, every, offset, gravity, damage: 40, ambush }); };
  const pulse = (x: number, y: number, w = 4, stay = 0.95, gone = 1.9): void => { g.push({ id: `pulse${n++}`, kind: 'pulse', x: T(x), y: T(y), w: T(w), stay, gone }); };
  const knot = (kid: string, x: number, y: number, dir: Side): void => { g.push({ id: kid, kind: 'bioCore', x: T(x), y: T(y), dir }); };
  const gate = (gid: string, x: number, y: number, w: number, h: number, o: { cores?: string[]; item?: string; initial?: 'open' }): void => { g.push({ id: gid, kind: 'bioGate', rect: box(x, y, w, h), ...o }); };
  const cell = (cid: string, x: number, y: number, w: number, h: number, label: string, trigger?: [number, number, number, number]): void => { g.push({ id: cid, kind: 'cell', rect: box(x, y, w, h), label, ...(trigger ? { trigger: box(...trigger) } : {}) }); };

  // A cell in a wall: its door is part of that wall. `L`: in the wall left of x, `R`: right of it; `row` its floor.
  const cellL = (cid: string, x: number, row: number, label: string, kind: EnemyKind, trigger?: [number, number, number, number]): void => { open(x - 7, x, row - 7, row, 'cellIn'); cell(cid, x - 1, row - 7, 1, 7, label, trigger); foe(kind, x - 4, row, { cell: cid, facing: 1 }); };
  const cellR = (cid: string, x: number, row: number, label: string, kind: EnemyKind, trigger?: [number, number, number, number]): void => { open(x, x + 7, row - 7, row, 'cellIn'); cell(cid, x, row - 7, 1, 7, label, trigger); foe(kind, x + 4, row, { cell: cid }); };
  /** In the ceiling: a crawler behind a hatch, or somebody who stands on it. */
  const vent = (cid: string, x: number, ceil: number, label: string): void => { open(x - 2, x + 2, ceil - 5, ceil, 'cellIn'); cell(cid, x - 2, ceil - 1, 4, 1, label); foe('bioCrawler', x, ceil - 5, { cell: cid, mount: 'ceiling' }); };
  const drop = (cid: string, x: number, ceil: number, label: string, ...kinds: EnemyKind[]): void => { open(x - 5, x + 5, ceil - 8, ceil, 'cellIn'); cell(cid, x - 5, ceil - 1, 10, 1, label); kinds.forEach((k, i) => foe(k, x + (kinds.length < 2 ? 0 : i ? 2.6 : -2.6), ceil - 1, { cell: cid })); };

  ground(X0, 112, Y0, BL.height, 'concrete'); ground(112, 198, Y0, BL.height, 'lab'); ground(198, 302, Y0, BL.height, 'cell'); ground(302, 374, Y0, BL.height, 'clinic');
  ground(374, 468, Y0, BL.height, 'flesh'); ground(468, 561, Y0, BL.height, 'vat'); ground(561, 624, Y0, BL.height, 'nerve'); ground(624, 712, Y0, BL.height, 'vault'); ground(712, X0 + W, Y0, BL.height, 'data');
  ground(561, 652, Y0, 45, 'nerve'); ground(604, 738, 62, BL.height, 'vault'); ground(782, 842, 74, BL.height, 'flesh'); ground(882, X0 + W, Y0, BL.height, 'lab');

  // ================================================================== 01 지하 연구소 진입로
  open(2, 80, 27, 40, 'entry');
  open(44, 55, 40, 47, 'shaft');                          // the floor has given way: over it, or out of it
  block(63, 35, 8, 5, 'concrete');                        // what is left of the guard post
  open(80, 90, 27, 66, 'shaft');                          // the lift is gone, its shaft is not
  walk(80, 48, 4); walk(86, 60, 4);
  open(90, 111, 53, 66, 'entry');
  heal(97, 66, 25);
  open(111, 113, 58, 66, 'duct'); door('doorLab', 111, 2, 58, 66);

  // ================================================================== 02 일반 연구 구역
  open(113, 196, 50, 66, 'office');
  record('rec_support', 127, 66);
  foe('bioWalker', 146, 66, { patrol: [T(142), T(149)] }); // the first one: alone, seen from afar
  block(156, 60, 12, 6, 'lab');
  walk(171, 58, 14);
  foe('bioWalker', 163, 60);
  record('rec_plan', 178, 58);
  foe('bioWalker', 184, 66);
  open(196, 198, 58, 66, 'duct'); door('doorCells', 196, 2, 58, 66);

  // ================================================================== 03 실험체 수용 시설
  open(198, 300, 45, 66, 'ward');
  // a block of cells in the way: one door looks at her as she comes, and opens by itself
  block(219, 57, 17, 9, 'cell'); walk(208, 61, 6);
  cellR('cell07', 219, 66, '07', 'bioWalker', [203, 50, 9, 16]);
  foe('bioLurker', 243, 66);                              // still in the tube by the wall
  foe('bioCrawler', 256, 45, { mount: 'ceiling' });
  record('rec_fit', 258, 66);
  block(270, 57, 18, 9, 'cell'); walk(263, 61, 5);
  cellL('cell12', 288, 66, '12', 'bioWalker', [276, 47, 10, 10]); // she stands on it when it opens
  foe('bioCrawler', 293, 45, { mount: 'ceiling' });
  heal(296, 66, 25);
  open(300, 302, 58, 66, 'duct'); door('doorClinic', 300, 2, 58, 66);

  // ================================================================== 04 인공 AT 이식실
  open(302, 372, 42, 66, 'clinic');
  // the sensing membrane, first alone and in peace: nobody else is here
  block(312, 42, 16, 14, 'clinic');
  sensor('senseFirst', 319, 56, 2, 10); arm(316, 56, 'down', 9, { sensor: 'senseFirst' }); arm(324, 56, 'down', 9, { sensor: 'senseFirst' });
  // then one tentacle by itself
  block(338, 42, 8, 14, 'clinic'); arm(342, 56, 'down', 9, { windup: 0.8, rest: 1.4 });
  walk(329, 58, 8); record('rec_mutation', 333, 58);
  foe('bioWalker', 353, 66); foe('bioWalker', 361, 66);
  beacon('implant', 367, 66, '인공 AT 이식실');
  heal(364, 66, 50);
  open(372, 374, 58, 66, 'duct'); door('doorTissue', 372, 2, 58, 66);

  // ================================================================== 05 변이 조직 확산 구역
  open(374, 412, 55, 66, 'flesh');
  tissue(381, 54, 3, 2, 'down', 7, [1.4, 0.5, 0]); tissue(390, 54, 3, 2, 'down', 7, [1.2, 0.6, 1.1]); tissue(399, 66, 3, 1, 'up', 6.5, [1.5, 0.5, 0.6]);
  foe('bioCrawler', 407, 55, { mount: 'ceiling' });
  open(412, 424, 24, 66, 'flesh');                        // up: the walls close in by turns
  pulse(418, 59, 5); tissue(411, 47, 1, 6, 'right', 6, [1.6, 0.7, 0]); tissue(424, 39, 1, 6, 'left', 6, [1.6, 0.7, 1.5]); pulse(420, 52, 4); pulse(415, 43, 4);
  arm(412, 53.5, 'right', 14, { rest: 1.6 });
  open(424, 429, 24, 34, 'flesh');
  open(429, 449, 24, 45, 'flesh'); // the floor is gone: on the thread through the living passage, or into the hole and up its wall
  tissue(436, 23, 3, 2, 'down', 8, [1.8, 0.7, 0.4]);
  open(449, 468, 22, 34, 'flesh'); block(449, 30, 3, 4, 'flesh');
  walk(454, 28, 5); knot('k05a', 456.5, 22, 'down'); knot('k05b', 459, 34, 'up'); foe('bioWalker', 457, 34);
  gate('gate05', 462, 22, 2, 12, { cores: ['k05a', 'k05b'] });
  beacon('tissue', 466, 34, '변이 조직 확산 구역');

  // ================================================================== 06 생체 배양 시설
  open(468, 476, 22, 34, 'vat'); open(476, 558, 22, 58, 'vat');
  walk(476, 45, 6);
  block(488, 50, 14, 8, 'vat'); foe('bioSpitter', 496, 50);
  gland(484, 22, 'down', 90, 250, 3.2, 0.6);
  foe('bioLurker', 513, 58, { facing: 1 });
  walk(508, 50, 8); foe('bioCrawler', 516, 22, { mount: 'ceiling' });
  block(520, 44, 12, 14, 'vat'); foe('bioSpitter', 528, 44); foe('bioCrawler', 520, 51, { mount: 'right' });
  record('rec_isolation', 531, 44);
  gland(558, 46, 'left', 180, 250, 3.4, 0); gland(541, 22, 'down', 90, 260, 3, 1.4);
  walk(536, 51, 8); foe('bioWalker', 549, 58); heal(539, 58, 50);
  open(558, 561, 50, 58, 'duct'); door('doorNerve', 558, 3, 50, 58);

  // ================================================================== 07 신경 반응 실험 구역 (the way on)
  open(561, 624, 45, 58, 'nerve');
  block(565, 54, 11, 4, 'nerve');
  arm(584, 45, 'down', 11, { rest: 1.4 }); arm(592, 58, 'up', 10, { rest: 1.2 });
  sensor('senseNerve', 600, 45, 2, 13); arm(597, 45, 'down', 12, { sensor: 'senseNerve' }); arm(605, 45, 'down', 12, { sensor: 'senseNerve' });
  foe('bioWalker', 611, 58); foe('bioCrawler', 616, 45, { mount: 'ceiling' });
  heal(620, 58, 25);

  // ------------------------------------------------------------------ 신경 반응 시험실 (팬텀): up through the ceiling, round, and down again
  open(568, 573, 36, 45, 'shaft'); cover(568, 37, 5, 8, 'nerve');
  open(562, 584, 28, 36, 'test');
  beacon('phantomGate', 580, 36, '신경 반응 시험실', 8);
  // A: a low corridor, tentacles above and below, and breath by breath a wall in the way
  open(584, 636, 28, 36, 'test');
  arm(590, 28, 'down', 8, { windup: 0.5, rest: 0.7 }); arm(596, 36, 'up', 8, { windup: 0.55, rest: 0.8 }); tissue(601, 27, 3, 1, 'down', 7.4, [0.9, 0.6, 0]);
  arm(607, 36, 'up', 8, { windup: 0.5, rest: 0.7 }); arm(612, 28, 'down', 8, { windup: 0.5, rest: 0.9 }); tissue(617, 36, 3, 1, 'up', 7.4, [0.9, 0.6, 1.2]);
  arm(623, 28, 'down', 8, { windup: 0.5, rest: 0.7 }); arm(629, 36, 'up', 8, { windup: 0.55, rest: 0.8 });
  // B: up between two walls that breathe by turns
  open(636, 647, -10, 36, 'test');
  tissue(635, 23, 1, 5, 'right', 7, [1.3, 0.7, 0]); tissue(647, 16, 1, 6, 'left', 7, [1.3, 0.7, 1.6]); tissue(647, 4, 1, 6, 'left', 7, [1.3, 0.7, 0.8]);
  pulse(643, 28, 3); arm(636, 13.5, 'right', 13, { windup: 0.6, rest: 1.5 });
  // C: platforms that do not wait, over a pit whose far wall breathes as well
  open(602, 636, -10, 16, 'test'); block(630, 5, 6, 11, 'nerve'); block(636, 5, 2, 3, 'nerve');
  pulse(624, 4, 3, 0.7); pulse(617, 1, 3, 0.7); pulse(610, 4, 3, 0.7);
  arm(621, -10, 'down', 16, { windup: 0.55, rest: 0.9 }); arm(613.5, 16, 'up', 14, { windup: 0.6, rest: 1 }); tissue(601, 8, 1, 6, 'right', 7, [1, 0.7, 0.5]);
  // D: everything once more
  open(574, 602, -4, 5, 'test');
  tissue(596, -5, 3, 1, 'down', 8.2, [1.1, 0.6, 0]); arm(591, -4, 'down', 9, { windup: 0.5, rest: 0.8 });
  open(580, 589, 5, 11, 'test'); pulse(584.5, 5, 4, 0.6); arm(586, 11, 'up', 12, { windup: 0.55, rest: 0.9 });
  tissue(576, 5, 3, 1, 'up', 8.2, [1.1, 0.6, 0.9]);
  open(562, 574, -4, 5, 'test'); block(573, -4, 1, 3, 'nerve'); gland(574, -2.5, 'right', 24, 300, 3.4, 0.4);
  item('phantom', 569.5, 5); heal(572, 5, 50);
  open(562, 566, 5, 28, 'shaft'); gate('gatePhantom', 562, 5, 4, 2, { item: 'phantom' });

  // ================================================================== 08 고위험 격리 시설 (the way on)
  open(624, 641, 45, 58, 'vault'); open(641, 706, 49, 72, 'vault');
  foe('bioShell', 657, 72);                               // the first one: alone, room to run round it
  arm(666, 49, 'down', 15, { rest: 1.5 }); foe('bioCrawler', 672, 49, { mount: 'ceiling' });
  block(676, 63, 12, 9, 'vault'); walk(669, 67, 5);
  cellL('cell31', 688, 72, '31', 'bioWalker', [678, 52, 9, 11]); foe('bioShell', 698, 72);
  knot('k08a', 699, 49, 'down'); knot('k08b', 703, 72, 'up'); gate('gate08', 706, 57, 2, 15, { cores: ['k08a', 'k08b'] }); open(706, 712, 57, 72, 'vault');
  heal(652, 72, 50);

  // ------------------------------------------------------------------ 고위험 실험체 격리실 (등딱지): behind her where she came down
  open(606, 641, 65, 72, 'vault'); cover(630, 65, 11, 7, 'vault');
  beacon('carapaceGate', 627, 72, '고위험 실험체 격리실', 7);
  open(616, 622, 72, 98, 'shaft'); walk(619, 81, 3); walk(616, 90, 3);
  open(616, 632, 90, 98, 'vault');
  // A: from both sides, then from above
  open(632, 670, 82, 98, 'vault'); gate('gA1', 632, 90, 1, 8, { initial: 'open' }); gate('gA2', 670, 90, 1, 8, { initial: 'open' });
  cellL('A1', 632, 89, '41', 'bioWalker'); cellR('A2', 670, 89, '42', 'bioWalker'); vent('A3', 644, 82, '43'); vent('A4', 658, 82, '44');
  g.push({ id: 'ambushA', kind: 'ambush', trigger: box(644, 82, 14, 16), gates: ['gA1', 'gA2'], waves: [['A1', 'A2'], ['A3', 'A4']], label: '격리실 개방' });
  // B: the big ones, and acid on what she could flee to
  open(670, 684, 90, 98, 'vault'); open(684, 726, 80, 98, 'vault');
  walk(720, 90, 6); heal(676, 98, 50);
  foe('bioShell', 691, 98); foe('bioShell', 713, 98); foe('bioSpitter', 723, 90); heal(723, 98, 50);
  gland(701, 80, 'down', 90, 260, 4.4, 0); gland(712, 80, 'down', 90, 260, 4.4, 2.2); gland(684, 85, 'right', 25, 240, 5, 1);
  // down, and back the other way
  open(726, 734, 80, 132, 'shaft'); walk(726, 98, 3); walk(731, 109, 3); walk(726, 120, 3);
  // C: three knots, and those who do not leave her the time
  open(692, 726, 116, 132, 'vault'); walk(702, 125, 7);
  knot('kCa', 717, 116, 'down'); knot('kCb', 711, 132, 'up'); knot('kCc', 692, 121, 'right');
  foe('bioCrawler', 712, 116, { mount: 'ceiling', facing: 1 }); foe('bioCrawler', 698, 116, { mount: 'ceiling', facing: 1 }); foe('bioWalker', 714, 132, { facing: 1 }); foe('bioWalker', 700, 132, { facing: 1 }); foe('bioSpitter', 705, 125, { facing: 1 });
  gate('gateC', 690, 124, 2, 8, { cores: ['kCa', 'kCb', 'kCc'] }); open(684, 692, 124, 132, 'vault'); heal(686, 132, 50);
  // D: all of them, wave after wave
  open(642, 684, 114, 132, 'vault'); gate('gD1', 684, 124, 1, 8, { initial: 'open' }); gate('gD2', 640, 124, 2, 8, { cores: ['never'] }); open(640, 642, 124, 132, 'vault');
  walk(652, 124, 6); walk(668, 124, 6);
  cellL('D2', 642, 122, '51', 'bioWalker'); cellR('D1', 684, 122, '52', 'bioWalker'); vent('D3', 648, 114, '53'); vent('D4', 678, 114, '54'); drop('D5', 657, 114, '55', 'bioShell'); drop('D6', 669, 114, '56', 'bioSpitter', 'bioWalker');
  g.push({ id: 'ambushD', kind: 'ambush', trigger: box(654, 114, 20, 18), gates: ['gD1', 'gD2'], waves: [['D1', 'D2'], ['D3', 'D4'], ['D5', 'D6']], label: '전 격리실 개방' });
  arm(644, 114, 'down', 8, { rest: 1.8, ambush: { id: 'ambushD', wave: 1 } }); arm(684, 123, 'left', 9, { rest: 1.8, ambush: { id: 'ambushD', wave: 1 } });
  open(606, 640, 124, 132, 'vault'); item('carapace', 628, 132); heal(622, 132, 50);
  open(606, 612, 72, 124, 'shaft'); for (let i = 0; i < 8; i++) walk(i % 2 ? 609 : 606, 125 - i * 6.6, 3); // up again, and out where she came in
  walk(606, 72, 6); gate('gateCarapace', 606, 73, 6, 2, { item: 'carapace' });

  // ================================================================== 09 AT 에너지 분석실
  open(712, 770, 44, 72, 'data'); open(770, 803, 56, 72, 'data');
  beacon('analysis', 717, 72, 'AT 에너지 분석실');
  block(728, 64, 10, 8, 'data'); walk(746, 60, 10); foe('bioSpitter', 751, 60); foe('bioWalker', 752, 72); // the spitter out of reach of the checkpoint
  heal(765, 72, 50);
  // the store over the hall: its membrane hangs on three knots
  knot('kSa', 741, 44, 'down'); knot('kSb', 712, 53, 'right'); knot('kSc', 770, 54, 'left'); foe('bioCrawler', 756, 44, { mount: 'ceiling' });
  open(770, 794, 44, 52, 'store'); gate('gateSuper', 771, 44, 2, 8, { cores: ['kSa', 'kSb', 'kSc'] }); cover(775, 44, 19, 8, 'data'); arm(781, 44, 'down', 8, { windup: 0.8, rest: 1.6 });
  item('superconductor', 789, 52);
  // the energy store under it: into the hollow foot of the machine from behind, and down
  block(778, 64, 14, 8, 'data'); walk(772, 68, 5); open(781, 792, 65, 72, 'store'); cover(781, 65, 11, 7, 'data');
  foe('bioWalker', 798, 72);
  open(783, 788, 72, 96, 'shaft'); open(788, 806, 88, 96, 'flesh');
  tissue(793, 87, 3, 1, 'down', 7.2, [1.5, 0.5, 0]); tissue(800, 96, 3, 1, 'up', 7.2, [1.5, 0.5, 1.2]);
  open(806, 830, 86, 106, 'flesh'); open(788, 806, 100, 106, 'flesh'); open(783, 788, 96, 106, 'flesh'); walk(783, 96, 5); // who falls comes back to where the corridor begins
  pulse(811, 97, 4, 1.1); pulse(817, 97, 4, 1.1); pulse(823, 97, 4, 1.1); tissue(830, 98, 1, 6, 'left', 6, [1.2, 0.7, 0.3]); arm(817, 86, 'down', 9, { windup: 0.8, rest: 1.7 });
  open(830, 838, 76, 96, 'flesh'); tissue(838, 84, 1, 5, 'left', 5, [1.6, 0.6, 0]);
  open(798, 830, 76, 83, 'flesh'); arm(819, 76, 'down', 6.5, { windup: 0.8, rest: 1.7 }); item('core_biolab', 806, 83);
  open(798, 802, 72, 76, 'shaft'); walk(798, 72, 4); gate('gateCore', 798, 73, 4, 2, { item: 'core_biolab' });

  // ================================================================== 10 중앙 연구 구역
  open(803, 812, 63, 72, 'duct'); door('doorCentral', 805, 2, 63, 72);
  open(812, 878, 48, 72, 'central');
  beacon('central', 816, 72, '중앙 연구 구역');
  gate('g10L', 811, 63, 1, 9, { initial: 'open' }); gate('g10R', 878, 63, 1, 9, { initial: 'open' });
  walk(830, 64, 9); walk(853, 64, 9);
  cellR('C2', 878, 60, '02', 'bioWalker'); cellL('C1', 812, 60, '01', 'bioWalker'); vent('C3', 836, 48, '03'); vent('C4', 856, 48, '04'); drop('C5', 846, 48, '05', 'bioSpitter', 'bioWalker');
  g.push({ id: 'ambush10', kind: 'ambush', trigger: box(830, 48, 26, 24), gates: ['g10L', 'g10R'], waves: [['C1', 'C2'], ['C3', 'C4'], ['C5']], label: '중앙 연구 구역 격리 해제' });
  knot('k10a', 824, 48, 'down'); knot('k10b', 868, 72, 'up'); knot('k10c', 878, 52, 'left');
  record('rec_director', 872, 72);
  open(878, 884, 63, 72, 'duct'); gate('gate10', 881, 63, 2, 9, { cores: ['k10a', 'k10b', 'k10c'] });

  // ================================================================== 11 최종 연구실 진입로 — and the room behind the last door: space and picture only
  open(884, BL.door, 59, 72, 'final');
  heal(890, 72, 100); beacon('finalLab', 898, 72, '최종 연구실 앞');
  open(BL.door, BL.lab.x0, 60, 72, 'duct'); g.push({ id: 'doorFinal', kind: 'automaticDoor', rect: box(BL.door, 60, 3, 12), initial: 'closed', look: 'bulkhead' }); // stays shut: what is behind it comes later
  open(BL.lab.x0, BL.lab.x1, BL.lab.ceil, BL.lab.floor, 'finalLab');

  // what has not been cut out, as few rectangles as it takes
  for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) {
    const c = walls[j * W + i];
    if (!c) continue;
    let w = 1, h = 1;
    while (i + w < W && walls[j * W + i + w] === c) w++;
    for (; j + h < HH; h++) { let same = true; for (let k = 0; k < w && same; k++) same = walls[(j + h) * W + i + k] === c; if (!same) break; }
    for (let q = 0; q < h; q++) walls.fill(0, (j + q) * W + i, (j + q) * W + i + w);
    solids.push({ id: id++, x: T(i + X0), y: T(j + Y0), w: T(w), h: T(h), skin: skins[c - 1] });
  }

  const zone = (zid: string, name: string, x0: number, x1: number, sx: number, row: number, bgm: string, more: Partial<Zone> = {}): Zone => ({ id: zid, name, x0: T(x0), x1: T(x1), spawn: { x: T(sx), y: T(row) }, noCheckpoint: true, bgm, ambience: 'biolabAmbience', ...more });
  const zones: Zone[] = [
    { ...zone('entry', '지하 연구소 진입로', -4, 112, 8, 40, 'bgmBiolab'), noCheckpoint: false }, // first: she begins here
    zone('phantomLab', '신경 반응 시험실', BL.phantom.x0, 652, 580, 36, 'bgmNerve', { y0: T(BL.top), y1: T(38) }),
    zone('carapaceLab', '고위험 실험체 격리실', 605, 737, 627, 72, 'bgmVault', { y0: T(76), y1: T(BL.height) }),
    zone('office', '일반 연구 구역', 112, 197, 116, 66, 'bgmBiolab'), zone('cells', '실험체 수용 시설', 197, 301, 202, 66, 'bgmBiolab'), zone('implant', '인공 AT 이식실', 301, 373, 305, 66, 'bgmBiolab'),
    zone('tissue', '변이 조직 확산 구역', 373, 468, 376, 66, 'bgmFlesh'), zone('vats', '생체 배양 시설', 468, 560, 470, 34, 'bgmFlesh'), zone('nerve', '신경 반응 실험 구역', 560, 624, 563, 58, 'bgmFlesh'),
    zone('vault', '고위험 격리 시설', 624, 710, 628, 58, 'bgmVault'), zone('analysis', 'AT 에너지 분석실', 710, 809, 717, 72, 'bgmFlesh'), zone('central', '중앙 연구 구역', 809, 883, 816, 72, 'bgmVault'),
    zone('final', '최종 연구실 진입로', 883, BL.width + 4, 898, 72, ''),
  ];
  const points: StoryPoint[] = [{ id: 'finalWindow', x: T(908), y: T(72) }, { id: 'finalLab', x: T(938), y: T(72) }, { id: 'lastDoor', x: T(BL.door), y: T(72) }, { id: 'title', x: T(12), y: T(40) }];
  const dy = T(BL.drop), down = <Q extends { y: number }>(q: Q): Q => ({ ...q, y: q.y + dy });
  const lower = (s: GimmickSpec): GimmickSpec => {
    const q = { ...s } as GimmickSpec & { y?: number; rect?: Cover; trigger?: Cover };
    if (typeof q.y === 'number') q.y += dy;
    if (q.rect) q.rect = down(q.rect);
    if (q.trigger) q.trigger = down(q.trigger);
    return q;
  };
  for (const z of zones) { z.spawn = down(z.spawn); if (z.y0 !== undefined) z.y0 += dy; if (z.y1 !== undefined) z.y1 += dy; }
  return {
    id: 'biolab', width: T(BL.width), height: T(BL.height + BL.drop), killY: T(BL.height + BL.drop + 20), tile: TILE, solids: solids.map(down), zones, enemies: enemies.map(down), interactables: [], markers: [],
    bossArena: { x0: T(BL.lab.x0), x1: T(BL.lab.x1), floorY: T(BL.lab.floor) + dy }, frames, props: biolabProps().map(down), points: points.map(down), gimmicks: g.map(lower), rooms: rooms.map(down), covers: covers.map(down), enemiesReturn: true, sleepFar: 900,
  };
}
