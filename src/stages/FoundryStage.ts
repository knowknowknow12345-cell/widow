import type { AtItemId } from '../config/AtParts';
import type { GimmickSpec, ScrapCrateSpec } from '../gimmicks/GimmickData';
import type { Solid } from '../physics/Collision';
import { foundryProps } from './FoundryProps';
import type { CameraFrame, Cover, EnemyKind, EnemySpawn, Room, StageData, StoryPoint, Zone } from './StageData';

/**
 * STAGE 03 — 중공업 제련 시설 (MATERIAL ROUTE). Left to right in 16 px tiles:
 *
 *   01 scrap yard 2–200 → 02 sorting 202–380 → 03 compressors 382–530 (up to row 44) → 04 SCRAP CRUSHER
 *   550–1776 → 05 furnaces 1778–1948 → 06 reassembly 1948–2142 (up to row 30, down to 62, up to 36) →
 *   07 the room in front of the last gate 2144–2178, and the central furnace behind it (the boss).
 *
 * Fitted to the unchanged movement (jump 8.75 tiles, dash jump 18.8, + air dash 26.2, wire 26). Nothing in it
 * needs an AT part or a weapon beyond the first two (tests/stage03route, stage03items, stage03crusher); one hidden
 * room asks for the gravity she has had since STAGE 02.
 */
export const FS = {
  yard: 60, upper: 44, height: 100, width: 2228,
  /** The disposal line: from where she stands when it starts to the last bulkhead, its ceiling, the top of the screen. */
  run: { door: 548, start: 580, exit: 1776, ceil: 27, view: 25.5 },
  gate: 2178,
} as const;

/** AREA 07 중앙 용광로: free inside, as large as the screen. */
export const FURNACE_ROOM = { x0: 2181.5, x1: 2220.5, ceil: 15, floor: 36 } as const;

/** The maintenance room over area 03: columns and rows of its shell, the rusted hatch in its floor. */
const STORE = { x0: 486, top: 22, floor: 30, under: 32, hatch: 492, w: 5 } as const;

/** Prop kinds of this stage (rendering/foundry/FoundryProps). */
export type FoundryPropKind =
  | 'fsFence' | 'fsGate' | 'fsLamp' | 'fsHeap' | 'fsWreck' | 'fsAtJunk' | 'fsBox' | 'fsCrane' | 'fsSign' | 'fsVent' | 'fsPipes' | 'fsStairs'
  | 'fsSorter' | 'fsArm' | 'fsGear' | 'fsPressBg' | 'fsShredder' | 'fsWarn' | 'fsFurnace' | 'fsPour' | 'fsLadle' | 'fsSteam'
  | 'fsAssembler' | 'fsHanging' | 'fsVessel' | 'fsConduit' | 'fsBeltBg' | 'fsExit' | 'fsHangMark' | 'fsWindow' | 'fsSparks' | 'fsToolbox' | 'fsBooster' | 'fsDimLamp' | 'fsRoller';

/** Existing guards of the first stages, a little harder than there (first values, to be confirmed). */
const GUARD = { damageMul: 1.5, contactDamage: 10, shotDamage: 14 } as const;

export function buildFoundryStage(): StageData {
  const TILE = 16, T = (t: number): number => Math.round(t * TILE);
  const { yard: G, upper: U, height: H, run: RUN } = FS;
  const solids: Solid[] = [], enemies: EnemySpawn[] = [], g: GimmickSpec[] = [], rooms: Room[] = [], covers: Cover[] = [], frames: CameraFrame[] = [];
  let id = 1, n = 1;
  type Flags = { oneWay?: boolean; noThread?: boolean };
  const r = (x: number, y: number, w: number, h: number, skin: string, f: Flags = {}): void => { solids.push({ id: id++, x: T(x), y: T(y), w: T(x + w) - T(x), h: f.oneWay ? 6 : T(y + h) - T(y), skin, ...f }); };
  /** From x0 to x1: ground from row y down, a ceiling down to row y. */
  const floor = (x0: number, x1: number, y: number, skin: string): void => r(x0, y, x1 - x0, H - y, skin);
  const roof = (x0: number, x1: number, y: number, skin: string, f: Flags = {}): void => r(x0, -200, x1 - x0, 200 + y, skin, f);
  const walk = (x: number, y: number, w: number): void => r(x, y, w, 1, 'catwalk', { oneWay: true });
  const room = (x: number, y: number, w: number, h: number, theme: string): void => { rooms.push({ x: T(x), y: T(y), w: T(w), h: T(h), theme }); };
  const cover = (x: number, y: number, w: number, h: number, look: Cover['look'], until?: string): void => { covers.push({ x: T(x), y: T(y), w: T(w), h: T(h), look, ...(until ? { until } : {}) }); };
  const foe = (kind: EnemyKind, x: number, row: number, o: Partial<EnemySpawn> = {}): void => { enemies.push({ kind, x: T(x), y: T(row), facing: -1, ...(kind.startsWith('guard') ? GUARD : {}), ...o }); };
  const beacon = (bid: string, x: number, row: number, label: string, tall = 10): void => { g.push({ id: bid, kind: 'checkpoint', x: T(x), y: T(row), label, tall: T(tall) }); };
  const heal = (x: number, row: number, amount: number): void => { g.push({ id: `hp${n++}`, kind: 'recoveryPickup', x: T(x), y: T(row), amount }); };
  const item = (what: AtItemId, x: number, row: number): void => { g.push({ id: `at_${what}`, kind: 'atItem', item: what, x: T(x), y: T(row) }); };
  const belt = (x0: number, x1: number, row: number, speed: number): void => { g.push({ id: `belt${n++}`, kind: 'conveyor', x: T(x0), y: T(row), w: T(x1 - x0), speed }); };
  const door = (did: string, x: number, w: number, top: number, bottom: number, o: { sensor?: number; open?: boolean } = {}): void => {
    room(x, top, w, bottom - top, 'duct');
    g.push({ id: did, kind: 'automaticDoor', rect: { x: T(x), y: T(top), w: T(w), h: T(bottom) - T(top) }, initial: o.open ? 'open' : 'closed', sensor: o.sensor, look: 'bulkhead' });
  };
  const press = (x: number, w: number, top: number, bottom: number, h: number, beam: number, offset: number, o: { run?: boolean; damage?: number; idle?: number } = {}): void => {
    g.push({ id: `press${n++}`, kind: 'crusher', x: T(x), w: T(w), top: T(top), bottom: T(bottom), h: T(h), idle: o.idle ?? 0.9, warn: 0.7, down: 0.18, hold: 0.3, up: 0.7, offset, columnTop: T(beam), damage: o.damage ?? 25, run: o.run });
  };
  const steam = (x: number, y: number, dir: 'up' | 'down' | 'left' | 'right', length: number, offset: number): void => {
    g.push({ id: `steam${n++}`, kind: 'electricEmitter', look: 'steam', x: T(x), y: T(y), dir, length: T(length), width: 28, cycle: { off: 1.3, warn: 0.7, on: 0.9, offset }, damage: 20 });
  };
  const saw = (x: number, y: number, rad: number, o: { to?: [number, number]; speed?: number; offset?: number } = {}): void => {
    g.push({ id: `saw${n++}`, kind: 'saw', x: T(x), y: T(y), r: T(rad), ...(o.to ? { to: { x: T(o.to[0]), y: T(o.to[1]) }, speed: o.speed ?? 90, offset: o.offset } : {}) });
  };
  /** A pit full of blades: `y` = row of their centres. Behind them it kills as well, but nobody gets that far. */
  const blades = (x0: number, x1: number, y: number): void => {
    const k = Math.max(1, Math.round((x1 - x0 - 1) / 3)), step = (x1 - x0 - 4) / Math.max(1, k - 1);
    for (let i = 0; i < k; i++) saw(k === 1 ? (x0 + x1) / 2 : x0 + 2 + i * step, y, 2);
    g.push({ id: `pit${n++}`, kind: 'hazardZone', rect: { x: T(x0), y: T(y + 1), w: T(x1 - x0), h: T(3) }, damage: 0, lethal: true });
  };
  const lava = (x0: number, x1: number, y: number, bottom: number): void => { g.push({ id: `lava${n++}`, kind: 'lava', rect: { x: T(x0), y: T(y), w: T(x1 - x0), h: T(bottom - y) } }); };
  /** Its left end along the path. */
  const raft = (w: number, path: [number, number][], speed: number, wait = 0.8): void => { g.push({ id: `raft${n++}`, kind: 'movingPlatform', w: T(w), path: path.map(([x, y]) => ({ x: T(x + w / 2), y: T(y) })), speed, wait }); };

  // ================================================================== 01 폐기물 야적장 (outdoors)
  r(-4, -200, 6, 300 + H, 'plant', { noThread: true });
  floor(2, 70, G, 'yard');
  r(38, 57, 17, 3, 'scrap');
  r(42, 54, 9, 3, 'scrap');
  foe('atFlyer', 64, 52);                                 // the first one: alone, on open ground
  floor(70, 85, 72, 'yard');                              // dug out: a dash jump over it, a climb out of it
  heal(77, 72, 25);
  floor(85, 200, G, 'yard');
  r(92, 55, 20, 5, 'scrap');
  r(96, 50, 11, 5, 'scrap');
  foe('guard', 89, G);
  foe('guardRanged', 103, 50, { hold: true });
  r(118, 52, 16, 8, 'stack');
  r(134, 44, 18, 16, 'stack');
  foe('atFlyer', 143, 36);
  foe('guard', 126, 52);
  r(158, 28, 18, 32, 'stack');                            // sixteen tiles up from the last roof: the wire across, then the wall
  foe('atFlyer', 172, 20);
  foe('guardElite', 168, 28);
  r(176, 44, 12, 16, 'stack');
  foe('guardRanged', 185, 44, { hold: true });

  // ================================================================== 02 폐기물 분류 구역 (floor 60, ceiling 40)
  r(200, -200, 2, 250, 'plant', { noThread: true });
  door('doorSort', 200, 2, 50, G, { sensor: 120 });
  roof(202, 380, 40, 'plant');
  floor(200, 300, G, 'steel');
  r(300, G, 22, 5, 'steel');
  room(202, 40, 178, 20, 'sort');
  beacon('sort', 208, G, '폐기물 분류 구역');
  belt(218, 244, G, -100);
  foe('guard', 238, G);
  walk(250, 53, 15);
  foe('atShield', 259, G);                                // the first shield: a deck over it to drop behind it from
  r(270, 57, 4, 3, 'crate');
  belt(276, 302, G, 110);
  r(284, 51, 22, 2, 'steel');
  belt(286, 304, 51, -80);
  foe('atFlyer', 296, 45);
  foe('atShield', 304, 60);
  // --- the scrap heap in the way, hollow on its far side: behind the hanging sheets a way in and down
  r(312, 55, 8, 5, 'scrap');
  r(320, 50, 16, 4.5, 'scrap');
  r(320, 54.5, 2, 5.5, 'scrap');
  room(322, 54.5, 14, 5.5, 'heap');
  cover(322, 54.5, 14, 5.5, 'scrap');
  r(300, 0 + 72, 27, H - 72, 'steel');
  room(300, 65, 27, 7, 'heap');
  room(322, 60, 5, 5, 'heap');
  cover(300, 60, 27, 12, 'steel');
  item('absorber', 305, 72);
  floor(327, 382, G, 'steel');
  belt(345, 367, G, -110);
  walk(349, 53, 12);
  foe('atFlyer', 356, 46);
  foe('atShield', 371, G);
  heal(341, G, 20);

  // ================================================================== 03 압축 및 분쇄 시설
  r(380, -200, 2, 250, 'plant', { noThread: true });
  door('doorPress', 380, 2, 50, G, { sensor: 120 });
  beacon('press', 387, G, '압축 및 분쇄 시설');
  floor(382, 448, G, 'press');
  roof(382, 396, 44, 'press', { noThread: true });
  roof(396, 426, 45, 'press', { noThread: true });
  roof(426, 440, 42, 'press');
  room(382, 42, 66, 18, 'press');
  press(400, 5, 51, G, 5, 45, 0);
  press(409, 5, 51, G, 5, 45, 1.0);
  press(418, 5, 51, G, 5, 45, 2.0);
  foe('atTurret', 433, 42, { mount: 'ceiling' });
  foe('atCrusher', 438, G);
  // --- up the wall to the upper level; the thread reaches the ceiling over the shaft too
  room(440, 26, STORE.x0 - 440, 18, 'press'); room(STORE.x0, STORE.under, 506 - STORE.x0, U - STORE.under, 'press'); room(506, 26, 24, 18, 'press'); room(440, 44, 90, 16, 'press');
  floor(448, 462, U, 'press');
  roof(440, STORE.x0, 26, 'press');
  foe('atTurret', 440, 34, { mount: 'left' });
  floor(462, 482, 57, 'press');
  blades(462, 482, 54);
  r(466, 26, 12, 1.5, 'beam');
  floor(482, 550, U, 'press');
  foe('guardRanged', 488, U);
  foe('atTurret', 502.4, STORE.under, { mount: 'ceiling' });
  foe('atShield', 503, U);
  // --- the shut maintenance room over the way: its floor is two rows of steel, but for the hatch that has rusted through.
  // Only the gravity field brings that down; then the thread (straight up) or a jump to its edge leads in, and the hole back out.
  roof(STORE.x0, 506, STORE.top, 'press');
  r(STORE.x0, STORE.top, 1.5, STORE.under - STORE.top, 'press');
  r(504.5, STORE.top, 1.5, STORE.under - STORE.top, 'press');
  r(STORE.x0 + 1.5, STORE.floor, STORE.hatch - STORE.x0 - 1.5, STORE.under - STORE.floor, 'press');
  r(STORE.hatch + STORE.w, STORE.floor, 504.5 - STORE.hatch - STORE.w, STORE.under - STORE.floor, 'press');
  g.push({ id: 'storeCeiling', kind: 'attrObject', attribute: 'gravity', look: 'weakCeiling', rect: { x: T(STORE.hatch), y: T(STORE.floor), w: T(STORE.w), h: T(STORE.under - STORE.floor) } });
  room(STORE.x0 + 1.5, STORE.top, 503 - STORE.x0, STORE.floor - STORE.top, 'duct');
  cover(STORE.x0, STORE.top - 1, 506 - STORE.x0, STORE.floor - STORE.top + 1, 'press', 'storeCeiling');
  item('accelerator', 501.4, STORE.floor);
  // --- the big press in front of the door
  press(513, 8, 35, U, 6, 26, 0.4, { idle: 1.2 });
  roof(506, 530, 26, 'press');
  r(530, -200, 2, 236, 'press');
  door('doorCrusher', 530, 2, 36, U, { sensor: 100 });

  // ================================================================== 04 SCRAP CRUSHER (floor 44, ceiling 27)
  roof(532, 548, 32, 'plant');
  room(532, 32, 16, 12, 'press');
  beacon('crusher', 540, U, '폐기물 처리 구역');
  heal(536, U, 40);
  roof(RUN.door, RUN.door + 2, 34, 'plant', { noThread: true });
  door('scrapIn', RUN.door, 2, 34, U, { open: true });
  roof(550, RUN.exit, RUN.ceil, 'plant', { noThread: true });
  room(550, RUN.ceil, RUN.exit - 550, 22, 'crush');
  scrapLine();

  // ================================================================== 05 용광로 및 제련 시설
  roof(RUN.exit, 1778, 35, 'plant', { noThread: true });
  roof(1778, 1798, 32, 'plant');
  floor(RUN.exit, 1798, U, 'plant');
  room(RUN.exit, 35, 2, 9, 'duct'); room(1778, 32, 20, 12, 'press');
  beacon('furnace', 1786, U, '용광로 구역');
  heal(1791, U, 50);
  roof(1798, 1940, 20, 'furnace');
  room(1798, 20, 178, 28, 'furnace'); room(1798, 48, 178, 18, 'furnace');
  const pool = (x0: number, x1: number, y = 48, bottom = 56): void => { lava(x0, x1, y, bottom); floor(x0, x1, bottom, 'furnace'); };
  pool(1798, 1813);                                       // a dash jump
  floor(1813, 1828, U, 'furnace');
  steam(1821, U, 'up', 7, 0);
  pool(1828, 1856);                                       // on the rafts
  raft(5, [[1830, U], [1838, U]], 70);
  raft(5, [[1848, U - 1], [1848, U - 7], [1841, U - 7]], 60, 0.6);
  r(1840, 20, 8, 1.5, 'beam');
  floor(1856, 1870, U, 'furnace');
  foe('atFlyer', 1873, 34);                               // sees her only from the landing on: nothing shoots at the rafts
  steam(1862, U, 'up', 6, 0.8);
  pool(1870, 1892);                                       // a pillar in the middle, lit beams over it
  r(1879.5, 42, 4, 14, 'furnace');
  r(1876, 20, 12, 1.5, 'beam');
  foe('atFlyer', 1910, 30);                               // over firm ground
  // --- the island with a hollow under it: down over its far edge to a shelf, and in under the way she came
  floor(1892, 1895, U, 'furnace');
  r(1895, U, 21, 6, 'furnace');
  r(1902, 56, 19, 4.5, 'furnace');
  floor(1895, 1921, 66, 'furnace');
  r(1916, 60.5, 5, 5.5, 'furnace');
  room(1895, 50, 21, 6, 'under');
  room(1895, 56, 7, 10, 'under');
  room(1902, 60.5, 14, 5.5, 'under');
  cover(1895, 50, 21, 16, 'furnace');
  item('recycler', 1913, 66);
  beacon('furnaceMid', 1899, U, '용광로 구역 중간');
  foe('atShield', 1911, U);
  pool(1921, 1948, 58, 64);
  raft(5, [[1923, U], [1932, U]], 80);
  raft(5, [[1941, U + 4], [1941, U - 8]], 70);
  foe('atFlyer', 1966, 20);                               // over the landing, not over the rafts

  // ================================================================== 06 AT 병기 재조립 구역
  roof(1940, 2052, 14, 'lab');
  floor(1948, 2036, 30, 'lab');
  room(1976, 14, 60, 16, 'assembly'); room(2036, 14, 16, 48, 'assembly');
  steam(1960, 30, 'up', 6, 0.3);
  r(1974, 14, 2, 7, 'lab');
  beacon('assembly', 1982, 30, 'AT 병기 재조립 구역');
  belt(1996, 2022, 30, -90);
  foe('guard', 2000, 30);
  foe('atShield', 2016, 30);
  foe('atFlyer', 2010, 22);
  foe('guardRanged', 2031, 30);
  // --- down the well
  walk(2036, 39, 7);
  walk(2045, 47, 7);
  walk(2036, 54, 7);
  foe('atTurret', 2052, 36, { mount: 'right' });
  foe('atTurret', 2036, 47, { mount: 'left' });
  floor(2036, 2114, 62, 'lab');
  // --- the low hall; over it a dark opening in the ceiling: hang beside it and climb in round the edge
  roof(2052, 2070, 44, 'lab');
  r(2074, 20, 26, 24, 'lab');
  roof(2070, 2100, 14, 'lab');
  r(2092, 14, 8, 6, 'lab');
  room(2052, 44, 62, 18, 'assembly');
  room(2070, 14, 22, 6, 'duct');
  room(2070, 20, 4, 24, 'duct');
  cover(2070, 14, 22, 30, 'lab');
  item('core_foundry', 2087, 20);
  beacon('assemblyLow', 2055, 62, '재조립 구역 하층');
  foe('atTurret', 2066, 44, { mount: 'ceiling' });
  foe('atCrusher', 2082, 62);
  foe('guardRanged', 2094, 62);
  // --- up the second well, steam across it
  room(2100, 20, 14, 42, 'assembly');
  roof(2100, 2142, 20, 'lab');
  floor(2114, 2178, 36, 'lab');
  walk(2100, 51, 5);
  steam(2100, 47, 'right', 14, 0);
  steam(2100, 41, 'right', 14, 1.4);
  room(2114, 20, 28, 16, 'assembly');
  foe('atShield', 2126, 36);
  foe('atFlyer', 2133, 28);
  foe('guardElite', 2137, 36);

  // ================================================================== 07 최종보스 전실
  roof(2142, 2144, 26, 'lab', { noThread: true });
  door('doorAnte', 2142, 2, 26, 36, { sensor: 110 });
  roof(2144, 2178, 18, 'lab');
  room(2144, 18, 34, 18, 'ante');
  beacon('finalGate', 2151, 36, '최종 구역 전실');
  heal(2156, 36, 50);
  roof(2178, 2181, 22, 'lab', { noThread: true });
  door('bossGate', FS.gate, 3, 22, 36, { sensor: 110 });
  floor(2178, FS.width, 36, 'lab');
  // the central furnace: one screen (624 x 336 free), a flat floor without lava, two walls and a truss to hang from
  {
    const { x0, x1, ceil, floor: low } = FURNACE_ROOM, view = { x: T((x0 + x1) / 2), y: T(low) - 164 + 20 }, rect = { x: T(x0), y: T(ceil), w: T(x1 - x0), h: T(low - ceil) };
    roof(2181, FS.width, ceil, 'furnace');
    room(2181, ceil, x1 - 2181, low - ceil, 'hall');
    r(x1, -200, FS.width - x1, 200 + 100, 'furnace');
    frames.push({ rect, ...view, fixed: true });
    enemies.push({ kind: 'furnace', x: T(2211), y: T(low), facing: -1 });
    g.push({ id: 'furnaceRoom', kind: 'furnaceRoom', rect, view, door: 'bossGate', seal: { x: T(2178), y: T(ceil), w: T(x0 - 2178), h: T(low - ceil) } });
  }

  /** 명세 10.4: five legs. Everything is placed from the cursor `at`: a stretch of floor with what stands on it, then a break. */
  function scrapLine(): void {
    const crates: ScrapCrateSpec[] = [], legs: { to: number; belt: number; scroll: number }[] = [], until = { until: 'furnace' };
    let at = 550;
    type Put = (x: number) => void;
    const stretch = (len: number, moving: boolean, put: [number, Put][]): void => {
      floor(at, at + len, U, moving ? 'belt' : 'deck');
      if (moving) g.push({ id: `run${n++}`, kind: 'conveyor', x: T(at), y: T(U), w: T(len), speed: 0, run: true });
      for (const [d, f] of put) f(at + d);
      at += len;
    };
    const line = (len: number, ...put: [number, Put][]): void => stretch(len, true, put);
    /** Bolted plates between two belts: machines stand here. */
    const deck = (len: number, ...put: [number, Put][]): void => stretch(len, false, put);
    /** Broken floor over the blades; `lit`: with beams to hang from. */
    const gap = (w: number, lit = false): void => { floor(at, at + w, 51, 'plant'); blades(at, at + w, 48); if (lit) r(at + 1, RUN.ceil, w - 2, 1.5, 'beam'); at += w; };
    const block = (h: number, w = 3): Put => (x) => r(x, U - h, w, h, 'machine');
    const crate = (w = 2.5, h = 2.5, look: ScrapCrateSpec['look'] = 'crate'): Put => (x) => { crates.push({ x: T(x), y: T(U), w: T(w), h: T(h), look }); };
    const wreck = crate(3, 3, 'wreck'), drum = crate(2, 2, 'drum');
    const squash = (offset: number, w = 5): Put => (x) => press(x, w, 35, U, 6, RUN.ceil, offset, { run: true, damage: 20, idle: 0.8 });
    const fly = (row: number): Put => (x) => foe('atFlyer', x, row, until);
    const shield: Put = (x) => foe('atShield', x, U, until);
    const gun: Put = (x) => foe('atTurret', x, RUN.ceil, { mount: 'ceiling', ...until });
    const leg = (belt: number, scroll: number): void => { legs.push({ to: T(at), belt, scroll }); };
    // 01 분쇄 공정 개시
    line(100, [54, crate()], [64, block(2)], [78, wreck], [88, block(3)], [96, crate()]); gap(9);
    line(33, [8, crate()], [10.5, drum], [21, block(3)]); gap(12);
    line(42, [10, wreck], [24, block(4)], [36, crate()]); gap(8);
    line(36, [6, crate()], [14, block(2)], [24, block(4)]);
    leg(0.45, 150);
    // 02 자동 압축 구역: in a row each rises a moment after the one before it, so one wait opens the row
    line(66, [6, squash(0)], [18, block(3)], [28, squash(2.38)], [38, squash(2.08)], [51, block(5)], [60, wreck]); gap(10);
    line(70, [8, squash(0.6)], [20, block(6, 4)], [32, squash(2.48)], [44, block(3)], [54, squash(1.68, 6)], [64, crate()]); gap(10);
    line(56, [8, squash(0.3)], [18, squash(2.68)], [28, squash(2.38)], [41, block(5, 4)], [50, crate()]);
    leg(0.65, 175);
    // 03 보안 시스템 가동: nobody here has to be beaten
    line(20); deck(24, [10, fly(35)], [18, shield]); line(18); gap(12);
    line(44, [12, fly(34)], [28, block(4)]); deck(24, [12, gun], [18, shield]);
    line(28, [10, wreck], [18, block(3)]); deck(22, [4, fly(36)], [16, shield]); line(16, [12, crate()]); gap(10);
    line(30, [12, block(4)], [20, fly(34)]); deck(20, [14, shield]); line(8);
    leg(0.75, 200);
    // 04 분쇄 공정 가속: broken ground, high blocks, lit beams under the ceiling
    gap(14); line(30, [12, block(5, 4)]); gap(20, true);
    line(36, [17, block(10, 5)]); gap(13); line(34, [14, block(4, 4)], [20, fly(33)]); gap(22, true);
    line(42, [14, block(11, 5)], [32, wreck]); gap(15); line(34, [14, block(5)]); gap(18, true);
    line(30, [14, block(9, 4)]); gap(14); line(20);
    leg(0.85, 220);
    // 05 비상 탈출
    line(40, [16, block(3)], [32, block(3)]); gap(12); line(44, [16, block(4)], [24, crate(3, 3)]); gap(12);
    line(RUN.exit - at, [12, block(3)], [24, block(3)], [37, crate()]);
    legs.push({ to: 1e9, belt: 1.05, scroll: 245 });
    g.push({
      id: 'scrap', kind: 'scrapRun', start: T(RUN.start), trigger: { x: T(RUN.start - 3), y: T(RUN.ceil), w: T(6), h: T(U - RUN.ceil) }, view: T(RUN.view), door: 'scrapIn', crates, legs,
      exit: { x: T(RUN.exit), y: T(35), w: T(2), h: T(9), closeFrom: 900, closeTime: 7 },
    });
  }

  const zone = (zid: string, name: string, x0: number, x1: number, sx: number, row: number, bgm: string, ambience: string): Zone => ({ id: zid, name, x0: T(x0), x1: T(x1), spawn: { x: T(sx), y: T(row) }, noCheckpoint: true, bgm, ambience });
  const zones: Zone[] = [
    { ...zone('yard', '폐기물 야적장', 0, 201, 10, G, 'bgmYard', 'yardAmbience'), noCheckpoint: false },
    zone('sort', '폐기물 분류 구역', 201, 381, 208, G, 'bgmFoundry', 'plantAmbience'),
    zone('press', '압축 및 분쇄 시설', 381, 531, 387, G, 'bgmFoundry', 'plantAmbience'),
    zone('crusher', '폐기물 처리 구역', 531, 1777, 540, U, '', 'plantAmbience'),
    zone('furnace', '용광로 및 제련 시설', 1777, 1948, 1786, U, 'bgmFurnace', 'furnaceAmbience'),
    zone('assembly', 'AT 병기 재조립 구역', 1948, 2143, 1982, 30, 'bgmFurnace', 'plantAmbience'),
    zone('final', '최종 구역 전실', 2143, FS.width, 2151, 36, '', 'plantAmbience'),
  ];
  const points: StoryPoint[] = [
    { id: 'call', x: T(16), y: T(G) }, { id: 'plant', x: T(60), y: T(G) },
    { id: 'scrapDoor', x: T(RUN.door + 1), y: T(U) }, { id: 'scrapSaws', x: T(RUN.door + 9), y: T(U) }, { id: 'scrapExit', x: T(RUN.exit + 1), y: T(U) },
    { id: 'finalGate', x: T(FS.gate), y: T(36) }, { id: 'bossSpace', x: T(2183.4), y: T(36) },
  ];
  return {
    id: 'foundry', width: T(FS.width), height: T(H), killY: T(H + 10), tile: TILE, solids, zones, enemies, interactables: [], markers: [],
    bossArena: { x0: T(FURNACE_ROOM.x0), x1: T(FURNACE_ROOM.x1), floorY: T(36) }, frames, props: foundryProps(), points, gimmicks: g, rooms, covers, enemiesReturn: true, sleepFar: 900,
  };
}
