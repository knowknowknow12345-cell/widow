import { OFFICE } from '../story/Stage02Office';
import type { Solid } from '../physics/Collision';
import { LEVER_HEIGHT, type GimmickSpec, type SpikeDir } from '../gimmicks/GimmickData';
import { cheonhangProps } from './CheonhangProps';
import type { AtItemId } from '../config/AtParts';
import type { CameraFrame, EnemySpawn, Prop, Room, StageData, StoryPoint, Zone } from './StageData';

/**
 * STAGE 02 — 천항그룹(天航그룹) : 밤의 항구. Left to right in 16 px tiles:
 *
 *   01 quay entrance 2–134 → 02 container yard 134–270 → 03 unloading line 270–408 → 04 closed passage
 *   408–530 (the wire opens here) → 05 crane structures 530–1000 (up to row 24) → down to the sea →
 *   06 flooded facility 1000–1330 → 07 ship deck 1330–1500 → 08 inside the ship 1346–1478 (back to the
 *   left on the upper level, right again on the lower one) → 09 hidden holding area 1478–1562 → 10 control
 *   centre 1562–1671, 밀수업자의 사무실 1671–1711.
 *
 * Fitted to the unchanged movement. Two kinds of places need the wire, both proven by a search over every
 * jump, dash, air dash, dash attack and wall kick (tests/stage02gates-*.test.ts):
 *
 * - WINDOW: a level passage with spikes above and below. Distance alone cannot force the wire (a wall kick
 *   with C, an air dash and its dash attack go farther than the wire does), but between tips `win` tiles
 *   apart nobody can jump: she gets 344 px at most (falling in, air dash, dash attack), and the far wall
 *   is `run` = 376 px away. The wall she starts from is `pocket` before the mouth, so wall to wall it is
 *   424 px: just inside the wire's 430.
 * - HEIGHT: a ledge more than a jump (8.75 tiles) up between spiked walls, with something to hang from above.
 *
 * Under water the gates are strong currents: they carry a swimmer back, not someone on a wire or a wall.
 */
export const CH = {
  quay: 96, dock: 82, sea: 102, deck: 88,
  width: 1716, height: 176,
  /** WINDOW: free height between the spike tips, mouth → far wall, starting wall → mouth, plate at the mouth. */
  win: 6.5, run: 23.5, pocket: 3, lip: 0.75,
  /** Widest opening downwards at the far end of a window (the reach ends before it). */
  down: 2,
} as const;

/** Free inside of the boss room (tiles). */
export const ARENA = { x0: 1630, x1: 1669.25, ceil: 79, floor: 100 } as const;

/** Prop kinds the 천항그룹 renderer draws (rendering/cheonhang/HarborProps). */
export type CheonhangPropKind =
  // the quay, the yard, the unloading line
  | 'gate' | 'chLogo' | 'booth' | 'barrierArm' | 'fence' | 'lampPost' | 'warehouse' | 'cctv' | 'flag' | 'gantry' | 'cableReel' | 'bollard' | 'warnBoard' | 'arrowSign'
  | 'crateStack' | 'palletGoods' | 'hollow' | 'hook' | 'floodLight' | 'forklift' | 'buoyRing'
  // indoors, under water
  | 'pipeRun' | 'gauge' | 'redLamp' | 'wallLamp' | 'portWindow' | 'shutterFrame' | 'ladder' | 'cable' | 'drip' | 'steam' | 'fan' | 'wreck' | 'seaweed'
  // where the wire holds and she is safe
  | 'safeMark' | 'hangMark'
  // the ship, the holding area, the control centre
  | 'shipVent' | 'shipCrane' | 'derrick' | 'railing' | 'stairsProp' | 'lifeboat' | 'boiler' | 'hatchFrame'
  | 'cot' | 'dishes' | 'bucket' | 'blanket' | 'shoes' | 'scrawl' | 'cellOpen' | 'manifest' | 'stoppedLog'
  | 'ctrlDesk' | 'ctrlScreen' | 'mapScreen' | 'cargoPc' | 'server';

/** A place that cannot be passed without the wire (tests prove it): no way from `start` into `goal`. */
export interface WireGate {
  id: string;
  /** Standing spot (tile, floor row) before it. */
  start: { x: number; row: number };
  /** Reaching any of this (tiles) with the body centre = passed. */
  goal: { x: number; y: number; w: number; h: number };
  /** Part of the map searched (tiles). */
  area: { x: number; y: number; w: number; h: number };
}

export function buildCheonhangStage(): StageData & { gates: WireGate[] } {
  const TILE = 16;
  const T = (t: number): number => Math.round(t * TILE);
  const { quay: G, dock: D, sea: S, deck: K, height: H, win: WIN, run: RUN, pocket: POCKET, lip: LIP, down: DOWN } = CH;

  const solids: Solid[] = [];
  const enemies: EnemySpawn[] = [];
  const g: GimmickSpec[] = [];
  const props: Prop[] = cheonhangProps(); // and the lights that belong to the ground (safeMark, hangMark)
  const rooms: Room[] = [];
  const frames: CameraFrame[] = [];
  const gates: WireGate[] = [];
  let id = 1, spikeNo = 1;

  type Flags = { oneWay?: boolean; noThread?: boolean };
  const r = (x: number, y: number, w: number, h: number, skin: string, flags: Flags = {}): void => {
    if (w <= 0 || h <= 0) return;
    solids.push({ id: id++, x: T(x), y: T(y), w: T(x + w) - T(x), h: flags.oneWay ? 6 : T(y + h) - T(y), skin, ...flags });
  };
  /** Solid ground from row y to the bottom of the map. */
  const mass = (x: number, y: number, w: number, skin: string, flags: Flags = {}): void => r(x, y, w, H - y, skin, flags);
  const sp = (x: number, y: number, w: number, h: number, dir: SpikeDir): void => {
    g.push({ id: `sp${spikeNo++}`, kind: 'spikes', rect: { x: T(x), y: T(y), w: T(x + w) - T(x), h: T(y + h) - T(y) }, dir });
  };
  const P = (kind: CheonhangPropKind, x: number, row: number, extra: Partial<Prop> = {}): void => { props.push({ kind, x: T(x), y: T(row), ...extra }); };
  const room = (x: number, y: number, w: number, h: number, theme: string): void => { rooms.push({ x: T(x), y: T(y), w: T(w), h: T(h), theme }); };
  /** While her centre is in the tile rect the camera looks at (cx, cy) tiles (null: follows her on that axis). */
  const frame = (x: number, y: number, w: number, h: number, cx: number | null, cy: number | null): void => {
    frames.push({ rect: { x: T(x), y: T(y), w: T(w), h: T(h) }, ...(cx === null ? {} : { x: T(cx) }), ...(cy === null ? {} : { y: T(cy) + 20 }) });
  };
  const foe = (kind: 'portMelee' | 'portRifle' | 'portShotgun' | 'portBomber', x: number, row: number, o: Partial<EnemySpawn> = {}): void => {
    enemies.push({ kind, x: T(x), y: T(row), facing: -1, ...o });
  };
  /** `tall`: up to the roof over it, so nobody comes past without it (명세 42). */
  const beacon = (bid: string, x: number, row: number, label: string, tall = 10): void => { g.push({ id: bid, kind: 'checkpoint', x: T(x), y: T(row), label, tall: T(tall) }); };
  const heal = (pid: string, x: number, row: number, amount: number): void => { g.push({ id: pid, kind: 'recoveryPickup', x: T(x), y: T(row), amount }); };
  const item = (what: AtItemId, x: number, row: number): void => { g.push({ id: `at_${what}`, kind: 'atItem', item: what, x: T(x), y: T(row) }); };
  const record = (rid: string, x: number, row: number): void => { g.push({ id: rid, kind: 'record', x: T(x), y: T(row) }); };
  const lever = (lid: string, x: number, row: number, label: string, does: { opens?: string[]; drops?: string[]; drains?: string[] }, look: 'lever' | 'valve' = 'lever'): void => {
    g.push({ id: lid, kind: 'lever', x: T(x), y: T(row) - LEVER_HEIGHT, label, look, ...does });
  };
  const door = (did: string, x: number, w: number, top: number, floor: number, look: 'shutter' | 'sluice' | 'bulkhead', sensor?: number): void => {
    g.push({ id: did, kind: 'automaticDoor', rect: { x: T(x), y: T(top), w: T(w), h: T(floor) - T(top) }, initial: 'closed', sensor, look });
  };
  /** Stack of shipping containers (8 tiles high each), top row y down to the floor row. */
  const stack = (x: number, y: number, w: number, floor: number): void => r(x, y, w, floor - y, 'stack');
  /**
   * WINDOW passage: mouth at m, going `dir`. Floor spike tips at row f (level with the ledge she fires from),
   * ceiling tips `WIN` above. `vent` / `open`: tiles at the far end left without ceiling / floor.
   */
  const passage = (m: number, f: number, dir: 1 | -1, o: { top: number; bed?: number; run?: number; vent?: number; open?: number; skin: string }): void => {
    const run = o.run ?? RUN;
    const at = (a: number, w: number): number => (dir > 0 ? m + a : m - a - w); // a tiles past the mouth, w wide
    const cl = run - (o.vent ?? 0), fl = run - (o.open ?? 0), root = f - WIN - 1;
    r(at(0, cl), o.top, cl, root - o.top, o.skin);
    r(at(0, LIP), root, LIP, 1, 'plate', { noThread: true });
    sp(at(LIP, cl - LIP), root, cl - LIP, 1, 'down');
    r(at(0, fl), f + 1, fl, (o.bed ?? H) - f - 1, o.skin);
    sp(at(0, fl), f, fl, 1, 'up');
    P('safeMark', m + dir * run, f, { w: T(WIN), text: dir > 0 ? 'right' : 'left' });
  };
  /**
   * Open spike field `w` tiles wide beside a platform at `row`. Flat, its tips half a tile above the
   * platform and its low steel edge: any side face down there would be something to kick off from, and a
   * kick goes higher (and farther) than a jump. (Even the edge itself is: what hangs over the platform has
   * to be out of reach of a kick from its level, 16 tiles.)
   */
  const field = (x: number, row: number, w: number): void => {
    r(x - 0.5, row - 0.25, 0.5, 0.25, 'plate');
    mass(x, row + 0.5, w, 'girder');
    sp(x, row - 0.5, w, 1, 'up');
  };
  /** Low steel edge of the ledge in front of a window: running on does not end in the spikes. */
  const curb = (m: number, f: number, dir: 1 | -1): void => r(dir > 0 ? m - 0.5 : m, f - 0.25, 0.5, 0.25, 'plate');

  /** Cuts a hollow (tiles) out of the solids that are there: what is left of each keeps its look. Never through a stack. */
  const carve = (x: number, y: number, w: number, h: number): void => {
    const c = { x: T(x), y: T(y), x1: T(x + w), y1: T(y + h) };
    for (const s of solids.splice(0)) {
      const x1 = s.x + s.w, y1 = s.y + s.h, top = Math.max(s.y, c.y), low = Math.min(y1, c.y1);
      if (s.oneWay || s.x >= c.x1 || x1 <= c.x || s.y >= c.y1 || y1 <= c.y) { solids.push(s); continue; }
      const part = (px: number, py: number, pw: number, ph: number): void => { if (pw > 0 && ph > 0) solids.push({ ...s, id: id++, x: px, y: py, w: pw, h: ph }); };
      part(s.x, s.y, s.w, c.y - s.y);
      part(s.x, c.y1, s.w, y1 - c.y1);
      part(s.x, top, c.x - s.x, low - top);
      part(c.x1, top, x1 - c.x1, low - top);
    }
  };
  /** A hollow with a back wall. */
  const cave = (x: number, y: number, w: number, h: number, theme: string): void => { carve(x, y, w, h); room(x, y, w, h, theme); };
  /** WINDOW cut into solid ground, to the right: like `passage`, tips and lip included. */
  const tunnel = (m: number, f: number, theme: string, o: { vent?: number; open?: number } = {}): void => {
    const root = f - WIN - 1, cl = RUN - (o.vent ?? 0), fl = RUN - (o.open ?? 0);
    cave(m, root, RUN, WIN + 2, theme);
    r(m, root, LIP, 1, 'plate', { noThread: true });
    sp(m + LIP, root, cl - LIP, 1, 'down');
    sp(m, f, fl, 1, 'up');
    P('safeMark', m + RUN, f, { w: T(WIN), text: 'right' });
  };
  /**
   * Containers packed under the upper edge of the map, down to `row` (AT 파츠 명세 42–46): one wall is enough
   * for her to climb for ever, so wherever there is open sky the way over the top is shut by this, from the
   * outer wall to the last roof without a gap. It hangs from far above the map: nothing leads around it. No
   * thread holds on it: it is no way either.
   */
  const lid = (x0: number, x1: number, row: number): void => r(x0, -200, x1 - x0, 200 + row, 'lid', { noThread: true });

  // ================================================================== 01 항만 진입로
  r(-4, -200, 6, H + 200, 'warehouse', { noThread: true });
  mass(2, G, 230, 'quay');
  r(50, G - 4, 10, 4, 'half');
  r(70, G - 7, 16, 7, 'truck');
  r(86, G - 5, 5, 5, 'cab');
  r(101, G - 2, 3, 2, 'barrier');
  stack(112, G - 8, 18, G);
  foe('portMelee', 43.5, G, { patrol: [T(38), T(48)], post: 'opening' }); // the three who come running in the opening
  foe('portMelee', 46.2, G, { post: 'opening' });
  foe('portRifle', 48.8, G, { post: 'opening' });
  foe('portRifle', 107, G);
  foe('portMelee', 98, G);
  foe('portRifle', 124, G - 8, { hold: true });
  beacon('gate', 137, G, '항만 진입로', 34);

  // ================================================================== 02 컨테이너 야적장
  stack(144, G - 8, 18, G);
  stack(162, G - 16, 18, G);
  stack(180, G - 24, 18, G - 8);
  r(180, G - 8, 18, 0.5, 'shell');                        // hollow container under the third stack: open to the lane on its right
  room(180, G - 7.5, 18, 7.5, 'box');
  foe('portMelee', 172, G - 16);
  foe('portBomber', 191, G - 24, { hold: true });
  record('recYard', 186, G);
  heal('hpYard', 183, G, 25);
  stack(204, G - 40, 18, G - 8);                          // lane 198–204, then the high stack
  r(204, G - 8, 18, 0.5, 'shell');                        // open container at its foot: the lower way
  room(204, G - 7.5, 18, 7.5, 'box');
  foe('portShotgun', 217, G, { hold: true });
  foe('portRifle', 217, G - 40, { hold: true });          // the upper way: over the top of the stack
  heal('hpStack', 220, G - 40, 25);
  r(230, G - 37, 12, 6, 'hung');                          // container on a crane hook: from the high stack over the yard
  mass(232, G + 3, 6, 'quay');
  sp(232, G + 2, 6, 1, 'up');                             // the first spikes: shallow, in plain sight
  mass(238, G, 108, 'quay');
  r(238, G - 18, 10, 8, 'hung');                          // hanging container: the way up to the last stack
  stack(254, G - 24, 16, G);
  sp(253, G - 20, 1, 8, 'left');
  sp(249, G - 1, 5, 1, 'up');
  foe('portMelee', 227, G);
  foe('portRifle', 263, G - 24, { hold: true });
  beacon('yard', 278, G, '컨테이너 야적장', 58);          // she comes flying off the last stack

  // ================================================================== 03 화물 하역 시설
  const drop = (cid: string, x: number, w: number, floor: number, high: number, offset: number, period = 4.6): void => {
    g.push({ id: cid, kind: 'fallingContainer', x: T(x), w: T(w), h: T(8), top: T(floor - high), bottom: T(floor), warn: 1, cycle: { period, rest: 1.1, lift: 1, offset }, rail: T(floor - high - 14) });
  };
  drop('fall1', 284, 10, G, 11, 0);
  drop('fall2', 300, 10, G, 11, 1.6);
  drop('fall3', 316, 10, G, 11, 3.1);
  foe('portRifle', 330, G);
  foe('portBomber', 350, D, { hold: true });
  lever('levYard', 331.5, G, '크레인 제어기', { drops: ['step1'] });
  g.push({ id: 'step1', kind: 'fallingContainer', x: T(334), w: T(10), h: T(8), top: T(G - 12), bottom: T(G), warn: 0.9, rail: T(G - 26) });
  mass(346, D, 12, 'dockBlock');
  sp(345, D + 1, 1, 8, 'left');                           // no climbing up here: the dropped container is the step
  mass(358, D + 8, 40, 'quay');
  sp(358, D + 7, 40, 1, 'up');
  g.push({ id: 'cargo1', kind: 'movingBlock', w: T(8), h: T(4), path: [{ x: T(360), y: T(D) }, { x: T(372), y: T(D) }], speed: 75, wait: 0.7, look: 'container', rail: T(D - 18) });
  g.push({ id: 'cargo2', kind: 'movingBlock', w: T(6), h: T(3), path: [{ x: T(383), y: T(D - 5) }, { x: T(383), y: T(D + 2) }], speed: 65, wait: 0.6, look: 'lift' });
  foe('portRifle', 402, D, { until: 'unload' });
  beacon('unload', 406, D, '화물 하역 시설', 26);

  // ================================================================== 04 폐쇄된 하역 통로
  mass(398, D, 24, 'shed');
  r(411, 30, 2, D - 8 - 30, 'shed');
  sp(410, 56, 1, 15, 'left');                             // the outer wall cannot be climbed: the way is through
  door('shutter', 411, 2, D - 8, D, 'shutter', 120);
  r(413, 30, 12, 36, 'shed');
  room(411, 66, 11, 16, 'shed');
  room(445.5, 62, 19, 18, 'shed');
  room(422, 66, 27, 28, 'shed');
  // the first WINDOW: she drops into the pocket (story: the wire), wire to the far wall, up its chimney
  mass(422, 94, 3, 'shed');
  curb(425, 94, 1);
  passage(425, 94, 1, { top: 30, vent: 3, skin: 'shed' });
  beacon('wire', 423.4, 94, '폐쇄된 하역 통로');
  frame(421.5, 84, 27.5, 11, 435.5, 87.5);
  gates.push({ id: '04 first passage', start: { x: 423.5, row: 94 }, goal: { x: 446, y: 78, w: 6, h: 17 }, area: { x: 420, y: 74, w: 30, h: 22 } });
  // straight up: ledge 12 tiles above, spiked walls, a ceiling to hang from
  mass(448.5, 80, 16, 'shed');
  r(445.5, 50, 23, 12, 'shed');
  sp(445.5, 64, 1, 14, 'right');
  mass(464.5, 68, 22, 'shed');
  sp(463.5, 69, 1, 11, 'left');
  P('hangMark', 456, 62, { w: T(12) });
  frame(445, 60, 20, 21, 456.5, 71.5);
  gates.push({ id: '04 high ledge', start: { x: 456, row: 80 }, goal: { x: 464.5, y: 58, w: 22, h: 10.5 }, area: { x: 440, y: 50, w: 40, h: 46 } });
  // wall to wall: two crossings, the spikes sit where she would like to go on climbing
  r(425, 30, 43.5, 20, 'shed');
  room(468.5, 30, 18, 38, 'shed');
  room(464.5, 62, 22, 6, 'shed');
  mass(486.5, 37, 11.5, 'shed');
  sp(485.5, 46, 1, 7, 'left');                            // above a full jump from the floor
  sp(468.5, 31, 1, 7, 'right');
  P('safeMark', 468.5, 50, { w: T(11.5), text: 'left' });
  P('safeMark', 486.5, 45.5, { w: T(8), text: 'right' });
  // a rifleman across a gap: wire to him, or to the post behind him when he is gone
  mass(498, 45, 18, 'girder');
  sp(498, 44, 18, 1, 'up');
  mass(516, 37, 18, 'girder');
  r(522, 30, 1.5, 7, 'anchor');
  foe('portRifle', 519.5, 37, { hold: true, until: 'crane' });
  beacon('crane', 528, 37, '대형 크레인 구역', 16);

  // ================================================================== 05 대형 크레인 구역
  // --- type A: two windows, the pillar between them is climbed over
  r(528, 10, 9, 11, 'girder');
  sp(527, 10, 1, 11, 'left');
  mass(534, 49, 3, 'girder');
  curb(537, 49, 1);
  passage(537, 49, 1, { top: 10, vent: 3, skin: 'girder' });
  mass(560.5, 40, 5.5, 'girder');
  r(557.5, 10, 11.5, 14, 'girder');
  mass(566, 52, 3, 'girder');
  curb(569, 52, 1);
  passage(569, 52, 1, { top: 10, vent: 3, skin: 'girder' });
  room(528, 21, 64.5, 32, 'truss');
  frame(533.5, 39, 27, 11, 547.5, 43);
  frame(565.5, 42, 27, 11, 579.5, 46);
  gates.push({ id: '05 A first', start: { x: 535.5, row: 49 }, goal: { x: 558, y: 34, w: 8, h: 16 }, area: { x: 526, y: 18, w: 40, h: 33 } });
  gates.push({ id: '05 A second', start: { x: 567.5, row: 52 }, goal: { x: 590, y: 34, w: 10, h: 19 }, area: { x: 558, y: 18, w: 42, h: 36 } });
  // --- type D: hanging under a container that a crane carries over 48 tiles of spikes. The hood over the way
  // in and the bare steel roof keep every wall and ceiling she could climb away from the container
  mass(592.5, 40, 13.5, 'girder');
  r(589.5, 4, 114, 10, 'girder', { noThread: true });
  r(589.5, 14, 8.5, 19, 'girder');
  sp(598, 14, 1, 19, 'right');
  room(589.5, 14, 87.5, 34, 'truss');
  field(606, 40, 48);
  g.push({ id: 'ride1', kind: 'movingBlock', w: T(12), h: T(6), path: [{ x: T(600), y: T(16.5) }, { x: T(653), y: T(16.5) }], speed: 165, wait: 1.3, look: 'container', rail: T(15) });
  P('safeMark', 603, 40, { w: T(5), text: 'floor' });
  mass(654, 40, 20, 'girder');
  foe('portRifle', 663, 40, { hold: true, until: 'craneMid' });
  beacon('craneMid', 669, 40, '크레인 구역 중간', 26);
  frame(592.5, 16, 81, 32, null, 30.75);
  gates.push({ id: '05 D ride', start: { x: 600, row: 40 }, goal: { x: 650, y: 14, w: 24, h: 34 }, area: { x: 592, y: 14, w: 59, h: 30 } });
  // --- type B: three windows above each other, each at its own height: she climbs down to the next one
  r(677, 14, RUN, 30.5, 'girder');
  room(674, 14, 26.5, 68, 'truss');
  r(674, 52, 3, 4, 'girder');                             // level 1, to the right
  curb(677, 52, 1);
  r(677, 44.5, LIP, 1, 'plate', { noThread: true });
  sp(677 + LIP, 44.5, RUN - LIP, 1, 'down');
  r(677, 53, RUN - DOWN, 3, 'girder');
  sp(677, 52, RUN - DOWN, 1, 'up');
  const m2 = 677 + RUN - DOWN;                            // level 2, to the left
  r(m2 - LIP, 56, LIP, 1, 'plate', { noThread: true });
  sp(674, 56, m2 - LIP - 674, 1, 'down');
  r(m2, 63.5, DOWN, 4, 'girder');
  curb(m2, 63.5, -1);
  r(677, 64.5, m2 - 677, 3, 'girder');
  sp(677, 63.5, m2 - 677, 1, 'up');
  r(677, 67.5, LIP, 1, 'plate', { noThread: true });      // level 3, to the right (no ledge: she stops on the wall)
  sp(677 + LIP, 67.5, RUN - LIP, 1, 'down');
  mass(674, 76, m2 - 674, 'girder');
  sp(674, 75, m2 - 674, 1, 'up');
  P('safeMark', 700.5, 52, { w: T(WIN), text: 'right' });
  P('safeMark', 674, 63.5, { w: T(WIN), text: 'left' });
  P('safeMark', 674, 75, { w: T(WIN), text: 'left' });
  P('safeMark', 700.5, 75, { w: T(WIN), text: 'right' });
  r(700.5, 14, 3, 61.5, 'girder');
  mass(m2, 82, 703.5 - m2, 'girder');
  frame(673.5, 42, 27.2, 14.4, 687.2, 47.5);
  frame(673.5, 56.4, 27.2, 9.6, 687.2, 61);
  frame(673.5, 66, 27.2, 10.5, 687.2, 71);
  gates.push({ id: '05 B tower 1', start: { x: 675.5, row: 52 }, goal: { x: m2, y: 45, w: 3, h: 40 }, area: { x: 668, y: 30, w: 34, h: 32 } });
  gates.push({ id: '05 B tower 2', start: { x: m2 + 1, row: 63.5 }, goal: { x: 673, y: 56, w: 4, h: 20 }, area: { x: 672, y: 45, w: 30, h: 38 } });
  gates.push({ id: '05 B tower 3', start: { x: 675.5, row: 63.5 }, goal: { x: m2, y: 68, w: 3, h: 16 }, area: { x: 672, y: 56, w: 30, h: 27 } });
  // --- type C: up a shaft with spiked walls, twice; the second ceiling is only safe on its lit beam
  mass(703.5, 82, 13.5, 'girder');
  r(703.5, 14, 17.5, 50, 'girder');
  room(700.5, 64, 20.5, 18, 'truss');
  sp(703.5, 64, 1, 11.5, 'right');
  mass(717, 70, 24, 'girder');
  sp(716, 71, 1, 11, 'left');
  P('hangMark', 710, 64, { w: T(11) });
  frame(700, 62, 17, 21, 710, 73);
  gates.push({ id: '05 C shaft 1', start: { x: 710, row: 82 }, goal: { x: 717, y: 62, w: 10, h: 8.5 }, area: { x: 698, y: 60, w: 30, h: 23 } });
  foe('portBomber', 726, 70, { hold: true });
  sp(721, 52, 1, 11.5, 'right');
  r(721, 14, 20, 37, 'girder');
  sp(721, 51, 12, 1, 'down');
  r(733, 51, 4, 1.5, 'beam');
  sp(737, 51, 4, 1, 'down');
  room(721, 48, 41, 22, 'truss');
  P('hangMark', 735, 52.5, { w: T(4) });
  P('safeMark', 735, 70, { w: T(4), text: 'floor' });
  mass(741, 59, 5, 'girder');
  sp(740, 60, 1, 10, 'left');
  r(741, 14, 14, 34, 'girder');
  r(753, 48, 2, 10, 'anchor');
  mass(746, 64, 16, 'girder');
  frame(721, 50, 20, 21, 735, 60.5);
  gates.push({ id: '05 C shaft 2', start: { x: 724, row: 70 }, goal: { x: 741, y: 48, w: 12, h: 11.5 }, area: { x: 715, y: 46, w: 42, h: 25 } });
  // --- type D again: the far wall of the window is a container on a lift
  r(755, 14, 10, 34, 'girder');
  mass(762, 76, 3, 'girder');
  curb(765, 76, 1);
  r(765, 14, 20.5, 52, 'girder');
  r(765, 66, 16, 2.5, 'girder');                          // the last tiles have more room: the lift may leave while she flies
  r(781, 66, 4.5, 0.5, 'plate', { noThread: true });
  r(765, 68.5, LIP, 1, 'plate', { noThread: true });
  sp(765 + LIP, 68.5, 16 - LIP, 1, 'down');
  mass(765, 77, 35, 'girder');
  sp(765, 76, 35, 1, 'up');
  g.push({ id: 'lift2', kind: 'movingBlock', w: T(10), h: T(8), path: [{ x: T(788.5), y: T(67) }, { x: T(788.5), y: T(44) }], speed: 95, wait: 1.3, look: 'container', rail: T(29) });
  room(755, 28, 45, 49, 'truss');
  r(785.5, 14, 24.5, 14, 'girder');
  mass(800, 44, 20, 'girder');
  for (const x of [820, 836]) { mass(x, 46, 6, 'girder'); sp(x, 45, 6, 1, 'up'); }
  mass(826, 44, 10, 'girder');
  mass(842, 44, 16, 'girder');
  frame(761.5, 65, 27, 12, 777, 71);
  frame(785, 38, 16, 27, 795, null);
  gates.push({ id: '05 D lift', start: { x: 763.5, row: 76 }, goal: { x: 787, y: 40, w: 20, h: 37 }, area: { x: 755, y: 48, w: 46, h: 29 } });
  // --- type E: containers fall all along the lane, spikes between the landing areas: the lit beams between
  // the shafts are the safe places (hang there, wait for the drop, go on). Then a window from beam to wall
  drop('fall4', 810, 10, 44, 17, 0, 4.4);                 // hung above the beams' lower edge: nothing in the way out
  drop('fall5', 826, 10, 44, 17, 1.5, 4.4);
  drop('fall6', 842, 10, 44, 17, 2.9, 4.4);
  r(809.5, 14, 0.5, 12, 'girder');
  for (const [a, b] of [[820.5, 825.5], [836.5, 841.5]] as const) {
    r(a, 14, b - a, 13, 'girder');
    r(a, 27, b - a, 1, 'beam');
    P('hangMark', (a + b) / 2, 28, { w: T(b - a) });
  }
  room(800, 14, 52.5, 30, 'truss');
  r(810, 10, 42.5, 2, 'girder');
  r(852.5, 12, 1.5, 24, 'girder');                        // partition: 8 tiles to walk under
  r(854, 24, 0.5, 12, 'plate', { noThread: true });
  const mE = 860.5, xE = 886;                             // the beam reaches over the first spikes: from its end the far wall is in range
  r(854, 12, 9.5, 12, 'beam');
  P('hangMark', 861.5, 24, { w: T(4) });
  foe('portRifle', 857, 44);
  r(863.5, 12, xE - 863.5, 10.25, 'girder');
  sp(863.5, 22.25, xE - 863.5, 1, 'down');
  mass(mE, 30.75, xE - DOWN - mE, 'girder');
  sp(mE, 29.75, xE - DOWN - mE, 1, 'up');
  r(mE - 0.5, 30.75, 0.5, 13.25, 'plate', { noThread: true });
  P('safeMark', xE, 29.75, { w: T(WIN), text: 'right' });
  mass(858, 44, mE - 858, 'girder');
  room(854, 22, 32, 22, 'truss');
  r(xE, 12, 3, 25, 'girder');
  frame(854, 21, 32, 24, 869.5, 33.5);
  gates.push({ id: '05 E beam', start: { x: 857.5, row: 44 }, goal: { x: xE - DOWN, y: 22, w: 6, h: 23 }, area: { x: 842, y: 12, w: 48, h: 33 } });
  // --- type F: everything together, across 50 tiles of spikes
  mass(xE - DOWN, 44, 22, 'girder');                      // island 884–906
  beacon('craneLate', 892, 44, '크레인 구역 후반', 30);
  foe('portMelee', 899, 44, { until: 'craneLate' });      // gone after a retry: they stand right beside the beacon
  foe('portShotgun', 903, 44, { until: 'craneLate' });
  field(906, 44, 50);
  g.push({ id: 'ride2', kind: 'movingBlock', w: T(12), h: T(5), path: [{ x: T(894), y: T(22) }, { x: T(922), y: T(22) }], speed: 120, wait: 1, look: 'container', rail: T(18) });
  r(934.5, 14, 5, 11, 'girder');                          // spiked beam between the two: over it is no way
  sp(934.5, 25, 5, 1, 'down');
  g.push({ id: 'ride3', kind: 'movingBlock', w: T(10), h: T(6), path: [{ x: T(940), y: T(24.5) }, { x: T(960), y: T(24.5) }], speed: 100, wait: 0.8, offset: 1.5, look: 'container', rail: T(18) });
  mass(956, 44, 48, 'girder');                            // far island 956–1004
  r(889, 4, 115, 10, 'girder', { noThread: true });
  r(886, 4, 3, 8, 'girder');
  sp(889, 14, 1, 23, 'right');                            // the wall behind her cannot be climbed to the containers
  room(886, 14, 118, 38, 'truss');
  foe('portRifle', 969, 44, { hold: true, until: 'craneEnd' });
  r(972, 37, 1.5, 7, 'anchor');
  drop('fall7', 977, 10, 44, 12, 0.8, 4.4);
  foe('portShotgun', 991, 44, { until: 'craneEnd' });
  foe('portBomber', 1001, 36, { hold: true, until: 'craneEnd' });
  r(998, 36, 6, 1, 'catwalk', { oneWay: true });
  heal('hpCrane', 994, 44, 30);
  beacon('craneEnd', 998, 44, '크레인 구역 종료', 20);
  frame(886, 16, 90, 29, null, 34.75);
  gates.push({ id: '05 F field', start: { x: 895, row: 44 }, goal: { x: 950, y: 14, w: 24, h: 38 }, area: { x: 884, y: 14, w: 67, h: 34 } });

  // ---- down to the sea
  room(1004, 34, 22, 64, 'truss');
  r(1026, 4, 12, 82, 'facility');
  r(1004, 24, 22, 4, 'girder');
  mass(1004, 98, 34, 'facility');
  r(1004, 56, 8, 1, 'catwalk', { oneWay: true });
  r(1018, 66, 8, 1, 'catwalk', { oneWay: true });
  r(1004, 76, 8, 1, 'catwalk', { oneWay: true });
  r(1018, 86, 8, 1, 'catwalk', { oneWay: true });
  foe('portRifle', 1022, 66, { hold: true });
  foe('portMelee', 1008, 76, { hold: true });

  // ================================================================== 06 침수된 항만 시설 (surface: row S)
  beacon('waterIn', 1031, 98, '침수된 항만 시설');
  room(1026, 84, 48, 40, 'flooded');
  r(1038, 60, 40, 24, 'facility');
  mass(1038, 124, 28, 'facility');
  r(1050, 116, 18, 0.5, 'shell');                         // sunken container, open on its left
  r(1067.5, 116.5, 0.5, 7.5, 'shell');
  room(1050, 116.5, 17.5, 7.5, 'box');
  record('recPool', 1064, 124);
  r(1074, 84, 4, 8, 'facility');
  r(1074, 100, 24, 13, 'facility');                       // over the tunnel; its top is the shortcut
  r(1074, 121, 24, 3, 'facility');
  room(1074, 84, 24, 16, 'flooded');
  room(1074, 113, 24, 8, 'flooded');
  door('shortDoor', 1078, 2, 92, 100, 'bulkhead');
  r(1078, 84, 20, 8, 'facility');
  foe('portMelee', 1090, 121, { variant: 'diver' });
  g.push({ id: 'flowIn', kind: 'current', rect: { x: T(1074), y: T(113), w: T(24), h: T(8) }, vx: 45, vy: 0 });
  // hub
  room(1098, 84, 32, 16, 'flooded');
  room(1098, 100, 32, 38, 'flooded');
  r(1098, 80, 34, 4, 'facility');
  r(1098, 100, 12, 4, 'facility');
  r(1116, 100, 16, 4, 'facility');
  g.push({ id: 'pocketHub', kind: 'airPocket', rect: { x: T(1098), y: T(104), w: T(12), h: T(2.5) } });
  mass(1098, 138, 32, 'facility');
  foe('portRifle', 1121, 100);
  foe('portMelee', 1104, 100);
  lever('levShort', 1083, 100, '비상문 개방', { opens: ['shortDoor'] });
  lever('levSluice', 1127, 100, '수문 제어기', { opens: ['sluice1'] });
  r(1130, 84, 2, 42, 'facility');
  door('sluice1', 1130, 2, 126, 137, 'sluice');
  mass(1130, 137, 2, 'facility');
  // optional: against the current to a hidden pocket of air under the tunnel
  room(1070, 126, 28, 11, 'flooded');
  r(1066, 124, 4, 36, 'facility');
  r(1080, 128, 18, 2, 'facility');
  mass(1070, 137, 28, 'facility');
  g.push({ id: 'flowSide', kind: 'current', rect: { x: T(1078), y: T(130), w: T(20), h: T(7) }, vx: 330, vy: 0 });
  g.push({ id: 'pocketSide', kind: 'airPocket', rect: { x: T(1070), y: T(128), w: T(8), h: T(2.5) } });
  r(1070, 124, 28, 4, 'facility');
  r(1070, 133.5, 5, 3.5, 'facility');
  record('recSide', 1072, 133.5);
  heal('hpSide', 1074, 133.5, 40);
  // --- under water A: the long pipe against the flow, stub to stub
  room(1132, 126, 66, 11, 'pipe');
  r(1132, 84, 66, 42, 'pipe', { noThread: true });
  mass(1132, 137, 66, 'pipe', { noThread: true });
  r(1150, 126, 1.5, 5.5, 'anchor');
  r(1173.5, 126, 1.5, 5.5, 'anchor');
  g.push({ id: 'flowPipe', kind: 'current', rect: { x: T(1132), y: T(126), w: T(66), h: T(11) }, vx: -240, vy: 0 });
  // wreck: a dry room behind its slab
  room(1198, 112, 24, 28, 'flooded');
  r(1198, 84, 24, 28, 'facility');
  r(1198, 120.5, 18, 1.5, 'wreckSlab');
  r(1199, 122, 1.5, 9.5, 'anchor');
  g.push({ id: 'pocketWreck', kind: 'airPocket', rect: { x: T(1198), y: T(112), w: T(24), h: T(9.5) } });
  mass(1198, 140, 24, 'facility');
  beacon('waterMid', 1205, 120.5, '파손된 선박');
  heal('hpWreck', 1201, 120.5, 40);
  // --- under water B: spikes above and below, the current in between
  const wb = 1222;
  r(wb, 84, 17, 43.5, 'facility');
  sp(wb, 127.5, 17, 1, 'down');
  mass(wb, 136, 20, 'facility');
  sp(wb, 135, 17, 1, 'up');
  room(wb, 127, 17, 9, 'flooded');
  g.push({ id: 'flowSpikes', kind: 'current', rect: { x: T(wb), y: T(127), w: T(17), h: T(9.5) }, vx: -340, vy: 0 });
  gates.push({ id: '06 spiked current', start: { x: 1218, row: 134 }, goal: { x: 1239.5, y: 118, w: 8, h: 20 }, area: { x: 1196, y: 110, w: 52, h: 32 } });
  // --- under water C: the shaft she cannot swim up
  room(1239, 120, 20, 16, 'flooded');
  room(1246, 96, 12, 26, 'flooded');
  r(1242, 126, 1.5, 10, 'anchor');
  mass(1242, 136, 17, 'facility');
  r(1239, 84, 7, 36, 'facility');
  sp(1246, 104, 1, 16, 'right');
  r(1249, 106, 6, 2, 'beam');
  sp(1257, 104, 1, 16, 'left');
  g.push({ id: 'flowShaft', kind: 'current', rect: { x: T(1246), y: T(105), w: T(12), h: T(16) }, vx: 0, vy: 340 });
  P('hangMark', 1252, 108, { w: T(6) });
  gates.push({ id: '06 shaft', start: { x: 1252, row: 136 }, goal: { x: 1246, y: 96, w: 12, h: 9 }, area: { x: 1238, y: 96, w: 22, h: 42 } });
  mass(1258, 100, 6, 'facility');
  r(1246, 80, 18, 4, 'facility');
  room(1246, 84, 56, 40, 'flooded');
  // --- drain hall: the lowered water frees the lower door
  mass(1264, 124, 44, 'facility');
  r(1264, 80, 44, 4, 'facility');
  r(1292, 98, 6, 2, 'facility');
  r(1298, 84, 4, 32, 'facility');
  room(1264, 84, 34, 40, 'flooded');
  g.push({ id: 'sea', kind: 'water', level: T(S), rects: [
    { x: T(1038), y: T(S), w: T(220), h: T(H - S) },
    { x: T(1334), y: T(S), w: T(16), h: T(H - S) },
  ] });
  g.push({ id: 'basin', kind: 'water', level: T(S), rects: [{ x: T(1264), y: T(S), w: T(34), h: T(22) }], drainTo: T(122.5), drainSpeed: 110 });
  door('drainDoor', 1298, 2, 116, 124, 'bulkhead');
  lever('levDrain', 1295.5, 98, '배수 밸브', { drains: ['basin'], opens: ['drainDoor'] }, 'valve');
  foe('portRifle', 1295, 98, { hold: true });
  r(1276, 116, 10, 8, 'stack');
  room(1298, 112, 22, 12, 'flooded');
  r(1302, 84, 10, 28, 'facility');
  foe('portMelee', 1307, 124);
  foe('portShotgun', 1313, 124, { hold: true });
  mass(1308, 124, 14, 'facility');
  room(1312, 84, 10, 40, 'flooded');
  r(1322, 96, 12, H - 96, 'quay');
  g.push({ id: 'pumpLift', kind: 'movingPlatform', w: T(5), path: [{ x: T(1319), y: T(124) }, { x: T(1319), y: T(96) }], speed: 110, wait: 1 });
  r(1302, 76, 10, 8, 'facility');
  beacon('waterEnd', 1326, 96, '항만 부두', 44);

  // ================================================================== 07 화물선 갑판
  r(1327, 76, 24, 2, 'beam');                             // derrick boom over the gap: hang from it, above the wire on the hull
  P('hangMark', 1339, 78, { w: T(24) });
  mass(1350, K, 4, 'hull');
  sp(1349, K + 1, 1, 6, 'left');
  r(1354, K, 52, 4, 'deck');
  beacon('deck', 1356, K, '화물선 갑판', 36);
  foe('portMelee', 1368, K, { facing: 1 });               // looks the other way: she comes over the side
  stack(1372, K - 8, 18, K);
  stack(1390, K - 16, 16, K);
  foe('portRifle', 1399, K - 16, { hold: true });
  r(1406, K, 24, 4, 'deck');                              // the hold: open above, steel bars in it
  sp(1406, K - 1, 24, 1, 'up');
  g.push({ id: 'cargo3', kind: 'movingBlock', w: T(8), h: T(6), path: [{ x: T(1409), y: T(K - 18) }, { x: T(1419), y: T(K - 18) }], speed: 60, wait: 0.8, look: 'container', rail: T(K - 34) });
  r(1430, K, 50, 4, 'deck');
  stack(1430, K - 16, 16, K);
  foe('portBomber', 1439, K - 16, { hold: true });
  foe('portShotgun', 1456, K);
  foe('portMelee', 1450, K);
  r(1462, K - 6, 6, 6, 'ventBlock');
  foe('portRifle', 1474, K);
  heal('hpDeck', 1477, K, 30);
  r(1488, 40, 76, 64, 'bridge', { noThread: true });      // superstructure: the end of the deck

  // ================================================================== 08 화물선 내부 (hatch 1480–1488)
  room(1354, 92, 134, 10, 'hold');
  r(1480, 102, 8, 4, 'bulk');
  r(1372, 92, 108, 2, 'bulk');
  r(1372, 102, 108, 4, 'bulk');
  foe('portShotgun', 1462, 102);
  foe('portMelee', 1446, 102);
  r(1430, 94, 2, 1, 'bulk'); // (door frame)
  door('deckDoor', 1430, 2, 95, 102, 'bulkhead', 70);
  foe('portShotgun', 1412, 102);
  foe('portRifle', 1388, 102);
  r(1354, 92, 18, 1, 'bulk');
  mass(1354, 124, 72, 'bulk');
  room(1354, 102, 124, 22, 'engine');
  r(1364, 113, 8, 1, 'catwalk', { oneWay: true });
  r(1388, 116, 12, 8, 'machine');
  r(1406, 112, 10, 12, 'machine');
  foe('portMelee', 1384, 124);
  foe('portBomber', 1411, 112, { hold: true });
  r(1420, 113, 5, 11, 'machine');
  // the spiked passage of the engine room
  curb(1428, 124, 1);
  mass(1426, 124, 2, 'bulk');
  passage(1428, 124, 1, { top: 106, bed: 127, vent: 3, skin: 'bulk' });
  frame(1424.5, 114, 27.5, 11, 1438.5, 118);
  gates.push({ id: '08 engine room', start: { x: 1426.5, row: 124 }, goal: { x: 1449, y: 105, w: 6, h: 20 }, area: { x: 1418, y: 104, w: 36, h: 22 } });
  r(1451.5, 113, 10.5, 14, 'bulk');
  r(1467, 113, 11, 25, 'bulk');
  // hatch down to the bilge: the lever for the bulkhead is at its far end
  mass(1426, 138, 41, 'bulk');
  mass(1420, 127, 6, 'bulk');
  room(1426, 113, 41, 25, 'bilge');
  g.push({ id: 'bilge', kind: 'water', level: T(125), rects: [{ x: T(1426), y: T(125), w: T(41), h: T(13) }, 
    { x: T(1467), y: T(130), w: T(12), h: T(8) }, { x: T(1474), y: T(138), w: T(5), h: T(27) }, { x: T(1479), y: T(156), w: T(18), h: T(9) }, { x: T(1497), y: T(130), w: T(12), h: T(35) }, { x: T(1509), y: T(130), w: T(20), h: T(8) }] });
  foe('portMelee', 1444, 138, { variant: 'diver' });
  lever('levHold', 1429.5, 138, '격벽 제어기', { opens: ['holdDoor'] });
  g.push({ id: 'pocketBilge', kind: 'airPocket', rect: { x: T(1426), y: T(127), w: T(8), h: T(2.5) } });
  r(1476, 106, 4, 0.5, 'bulk');
  door('holdDoor', 1476, 2, 106, 113, 'bulkhead');
  beacon('hold', 1471, 113, '화물선 내부');

  // ================================================================== 09 비밀 수용 시설
  r(1478, 104, 86, 4, 'cell');
  r(1478, 106, 2, 1, 'cell');
  r(1478, 113, 4, H - 113, 'cell');
  r(1482, 116, 4, H - 116, 'cell');
  r(1486, 119, 4, H - 119, 'cell');
  r(1490, 122, 4, H - 122, 'cell');
  mass(1494, 124, 70, 'cell');
  room(1478, 108, 86, 16, 'cells');
  foe('portMelee', 1557, 124); // past the last scratched wall
  record('recCells', 1530, 124);

  // ================================================================== 10 중앙 통제 시설
  r(1564, 124, 8, H - 124, 'cell');
  room(1564, 82, 8, 42, 'bilge');
  g.push({ id: 'ctrlLift', kind: 'movingPlatform', w: T(6), path: [{ x: T(1568), y: T(124) }, { x: T(1568), y: T(100) }], speed: 90, wait: 1.2 });
  mass(1572, 100, CH.width - 1572, 'control');
  r(1564, 78, 66, 4, 'control');
  r(1560, 78, 4, 26, 'control');
  room(1564, 82, 66, 18, 'control');
  beacon('control', 1580, 100, '중앙 통제 시설', 18);
  r(1628, 82, 2, 8, 'control');
  beacon('bossGate', 1616, 100, '통제 시설 심부', 18);
  door('bossDoor', 1628, 2, 90, 100, 'bulkhead', 62);
  // --- 보스전 공간 (STAGE 02 보스전 명세 9–11): 39 × 21 tiles = 624 × 336 px, as large as the screen
  // (640 × 360) lets it be with its walls in sight: 8 px of wall on both sides and of ceiling, 16 px of floor (the
  // bars of the fight lie in that strip). The camera stands still. Closed on every side by the ship's own steel.
  {
    const { x0, x1, ceil, floor } = ARENA, X0 = x0 + 0.25, view = { x: (T(X0) + T(x1)) / 2, y: T(floor) + 16 - 180 + 20 };
    const X1 = x1 + 0.25;                                   // like the left side: the last quarter tile is the wall of the fight
    r(x0, ceil - 4, CH.width - x0, 4, 'control');
    r(X1, ceil, OFFICE.x0 - X1, 11, 'control');
    room(x0, ceil, X1 - x0, floor - ceil, 'control');
    frames.push({ rect: { x: T(x0), y: T(ceil), w: T(x1) - T(x0), h: T(floor) - T(ceil) }, ...view, fixed: true });
    enemies.push({ kind: 'victorCross', x: T(1654), y: T(floor), facing: -1 });
    g.push({
      id: 'bossRoom', kind: 'bossRoom', door: 'bossDoor', exit: 'officeDoor', spike: 16, view,
      far: { x: T(x1), y: T(ceil), w: T(X1) - T(x1), h: T(floor) - T(ceil) },
      rect: { x: T(X0), y: T(ceil), w: T(x1) - T(X0), h: T(floor) - T(ceil) },
      seal: { x: T(x0 - 2), y: T(ceil), w: T(X0) - T(x0 - 2), h: T(floor) - T(ceil) },
      platforms: [{ x: T(1637), y: T(floor - 8), w: T(6) }, { x: T(1656.5), y: T(floor - 8), w: T(6) }],
      crates: [[1633, 46, 34], [1644.6, 40, 32], [1649, 46, 34], [1658.2, 40, 32], [1667, 46, 34]].map(([x, w, h]) => ({ x: T(x), w, h })),
    });
  }

  // --- 밀수업자의 개인 사무실 (클리어 후 시나리오 명세 7): one screen, behind the door in the far wall. Its opening
  // is as wide as the wall; only once Victor is dead it can be passed. The furniture is OfficeArt.
  {
    const { x0, x1, ceil, floor } = OFFICE, X1 = ARENA.x1 + 0.25;
    door('officeDoor', X1, x0 - X1, 90, 100, 'bulkhead');
    r(x1, ceil, CH.width - x1, floor - ceil, 'control');
    room(x0, ceil, x1 - x0, floor - ceil, 'control');
    room(X1, 90, x0 - X1, 10, 'control');
    frames.push({ rect: { x: T(x0), y: T(ceil), w: T(x1) - T(x0), h: T(floor) - T(ceil) }, x: (T(x0) + T(x1)) / 2, y: T(floor) + 16 - 180 + 20, fixed: true });
  }

  // ================================================================== upper edge of the map (명세 42–46)
  lid(2, 110, 66);
  lid(110, 150, 62);
  lid(150, 200, 54);
  lid(200, 282, 38);                                      // over the high stack: the way along its top stays
  // the containers fall in shafts: riding or climbing one leads down again, not on to the next
  lid(282, 294, 70); lid(294, 300, 87); lid(300, 310, 70); lid(310, 316, 87); lid(316, 326, 70);
  lid(326, 334, 82.5);                                    // the hanging container shuts the rest: only the lever opens the way
  lid(334, 346, 70);
  lid(346, 411, 56);
  lid(411, 468.5, 30);
  lid(468.5, 528, 22);
  lid(1312, 1488, 52);
  // everything between is roofed: from the roof of each place up to the edge
  {
    const cuts = [...new Set([T(528), T(1312), T(1488), T(CH.width), ...solids.flatMap((q) => [q.x, q.x + q.w])])].sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i++) {
      const a = cuts[i], b = cuts[i + 1], mid = (a + b) / 2;
      if (!((a >= T(528) && b <= T(1312)) || (a >= T(1488) && b <= T(CH.width)))) continue;
      const top = Math.min(...solids.filter((q) => !q.oneWay && q.x <= a && q.x + q.w >= b).map((q) => q.y));
      const last = solids[solids.length - 1];
      if (last.skin === 'lid' && last.x + last.w === a && last.y + last.h === top && mid > T(528)) last.w = b - last.x;
      else solids.push({ id: id++, x: a, y: T(-200), w: b - a, h: top - T(-200), skin: 'lid', noThread: true });
    }
  }

  // ================================================================== hidden places (AT 파츠 명세 32–40)
  // Every one of them can be had, and left again, with what she can do anyway: no part is needed for another.
  // --- 디플렉터: the armoury under the unloading line. A grate at the foot of the last stack
  cave(270, 96, 4, 16, 'shed');
  cave(270, 100, 42, 12, 'shed');
  r(270, 96, 4, 1, 'catwalk', { oneWay: true });
  r(283, 110, 3, 2, 'barrier');
  r(297, 110, 3, 2, 'barrier');
  foe('portRifle', 292, 112);
  foe('portShotgun', 294.2, 112);
  foe('portRifle', 303, 112, { hold: true });
  P('crateStack', 278, 112);
  P('palletGoods', 288, 112);
  P('crateStack', 306, 112);
  item('deflector', 309, 112);
  // --- 리버스: a container on a hook over the gap, open on the side she comes from
  r(504, 30, 11, 0.5, 'shell');
  r(514.5, 22, 0.5, 8, 'shell');
  room(504, 22, 10.5, 8, 'box');
  item('reverse', 512, 30);
  // --- 리프레시: under the last island. Window, up between spikes to a lit beam, window, down and back over spikes
  cave(887, 44, 3, 34, 'truss');
  r(887, 44, 3, 1, 'catwalk', { oneWay: true });
  tunnel(890, 78, 'truss', { vent: 3 });
  curb(890, 78, 1);
  cave(910.5, 50, 14.5, 19, 'truss');
  carve(910.5, 69, 3, 2);
  sp(910.5, 51, 1, 13, 'right');
  sp(910.5, 50, 6.5, 1, 'down');
  r(917, 49, 4, 1, 'beam');
  sp(921, 49, 4, 1, 'down');
  P('hangMark', 919, 50, { w: T(4) });
  carve(921, 49, 4, 1);
  cave(925, 48.5, 3, 7.5, 'truss');
  sp(924, 57, 1, 6.5, 'left');
  tunnel(928, 56, 'truss', { open: DOWN });
  carve(949.5, 57, DOWN, 3);
  cave(930, 60, 21.5, 9, 'truss');
  carve(934, 69, 17.5, 1);
  sp(934, 69, 17.5, 1, 'up');
  cave(925, 64, 5, 5, 'truss');
  door('refDoor', 927, 2, 64, 69, 'bulkhead');
  lever('levRef', 933, 69, '비상문 개방', { opens: ['refDoor'] });
  item('refresh', 931.4, 69);
  frame(886.5, 69.5, 24, 9, 900.2, 74.5);
  frame(910.5, 49, 17.5, 22, 919, 59.5);
  frame(928, 47, 24, 11, 939.7, 53);
  frame(930, 58, 22, 12, 940.5, 62.5);
  // --- 릴리스: over the container that falls on the far island: only from its raised top is it near enough
  r(993, 24, 11, 0.5, 'plate', { noThread: true });
  r(1003.5, 14, 0.5, 10, 'anchor');
  room(993, 14, 10.5, 10, 'box');
  item('release', 1000.5, 24);
  // --- 길: through a hole in the floor of the hub, against the flow, from air to air
  cave(1112, 138, 4, 5, 'flooded');
  cave(1112, 143, 78, 9, 'flooded');
  cave(1147, 139.5, 8, 3.5, 'flooded');
  g.push({ id: 'pocketDeep', kind: 'airPocket', rect: { x: T(1147), y: T(139.5), w: T(8), h: T(2.5) } });
  cave(1180, 139.5, 10, 3.5, 'flooded');
  g.push({ id: 'pocketEnd', kind: 'airPocket', rect: { x: T(1180), y: T(139.5), w: T(10), h: T(2.5) } });
  sp(1122, 143, 14, 1, 'down');
  sp(1134, 151, 12, 1, 'up');
  sp(1158, 151, 8, 1, 'up');
  sp(1166, 143, 9, 1, 'down');
  g.push({ id: 'flowDeep', kind: 'current', rect: { x: T(1118), y: T(143), w: T(60), h: T(9) }, vx: -80, vy: 0 });
  foe('portMelee', 1151, 152, { variant: 'diver' });
  item('gill', 1186.5, 152);
  // --- 리코셰: down between the machines, along the pipes under the floor
  cave(1400, 124, 4, 9, 'bilge');
  r(1400, 124, 4, 1, 'catwalk', { oneWay: true });
  cave(1384, 126.5, 20, 6.5, 'bilge');
  cave(1384, 133, 4, 9, 'bilge');
  cave(1360, 135, 28, 7, 'bilge');
  r(1370, 140.5, 3, 1.5, 'machine');
  foe('portMelee', 1378, 142);
  item('ricochet', 1363, 142);
  // --- 리피터: the guard post in the superstructure. Its store opens when the guard is down
  cave(1488, 58, 63, 20, 'control');
  r(1488, 70, 10, 8, 'bulk');
  for (const [px, pw, row] of [[1508, 6, 70], [1524, 6, 68], [1540, 11, 70]] as const) r(px, row, pw, 78 - row, 'bulk');
  foe('portRifle', 1511, 70, { hold: true, post: 'guard' });
  foe('portShotgun', 1527, 68, { hold: true, post: 'guard' });
  foe('portRifle', 1543, 70, { hold: true, post: 'guard' });
  cave(1551, 62, 9, 8, 'control');
  g.push({ id: 'guardDoor', kind: 'automaticDoor', rect: { x: T(1549), y: T(58), w: T(2), h: T(12) }, initial: 'closed', look: 'bulkhead', guard: 'guard' });
  item('repeater', 1556, 70);
  // --- AT 코어: out of the bilge by a gap in its wall, down, across a spiked current, up a spiked shaft
  r(1467, 138, 11, H - 138, 'bulk');
  cave(1467, 132, 7, 6, 'bilge');
  cave(1474, 132, 5, 33, 'bilge');
  cave(1479, 156.5, 18, 8.5, 'bilge');
  sp(1479, 156.5, 18, 1, 'down');
  sp(1479, 164, 17, 1, 'up');
  cave(1497, 130, 12, 35, 'bilge');
  r(1499, 158, 1.5, 7, 'anchor');
  sp(1497, 143, 1, 9, 'right');
  sp(1508, 143, 1, 15, 'left');
  r(1500, 140, 6, 2, 'beam');
  P('hangMark', 1503, 142, { w: T(6) });
  cave(1509, 130, 20, 8, 'bilge');
  g.push({ id: 'flowCore', kind: 'current', rect: { x: T(1480), y: T(156.5), w: T(17), h: T(8.5) }, vx: -340, vy: 0 });
  g.push({ id: 'flowCoreUp', kind: 'current', rect: { x: T(1497), y: T(142), w: T(12), h: T(10) }, vx: 0, vy: 340 });
  g.push({ id: 'pocketCore', kind: 'airPocket', rect: { x: T(1497), y: T(130), w: T(32), h: T(7) } });
  item('core_cheonhang', 1523, 138);

  // ------------------------------------------------------------------ zones (respawn: checkpoint beacons)
  const zone = (zid: string, name: string, x0: number, x1: number, sx: number, row: number, bgm: string, ambience: string, y0?: number, y1?: number): Zone => ({
    id: zid, name, x0: T(x0), x1: T(x1), spawn: { x: T(sx), y: T(row) }, noCheckpoint: true, bgm, ambience,
    ...(y0 === undefined ? {} : { y0: T(y0) }), ...(y1 === undefined ? {} : { y1: T(y1) }),
  });
  const zones: Zone[] = [
    { ...zone('entrance', '항만 진입로', 0, 134, 8, G, 'bgmHarbor', 'seaAmbience'), noCheckpoint: false },
    zone('yard', '컨테이너 야적장', 134, 270, 137, G, 'bgmHarbor', 'seaAmbience'),
    zone('unload', '화물 하역 시설', 270, 408, 278, G, 'bgmHarbor', 'seaAmbience'),
    zone('passage', '폐쇄된 하역 통로', 408, 527, 406, D, 'bgmPassage', 'seaAmbience'),
    zone('crane', '대형 크레인 구역', 527, 1004, 528, 37, 'bgmCrane', 'seaAmbience'),
    zone('flooded', '침수된 항만 시설', 1004, 1322, 1031, 98, 'bgmFlooded', 'deepAmbience'),
    zone('hull', '화물선 내부', 1478, 1564, 1471, 113, 'bgmShip', 'hullAmbience', 126), // the flooded hold under the cells
    zone('cells', '비밀 수용 시설', 1478, 1564, 1471, 113, '', 'hullAmbience', 104), // no music here (명세 36)
    zone('ship', '화물선 내부', 1350, 1488, 1356, K, 'bgmShip', 'hullAmbience', K + 3),
    zone('deck', '화물선 갑판', 1322, 1564, 1326, 96, 'bgmHarbor', 'seaAmbience'), // and the quay in front of the ship
    zone('office', '밀수업자의 사무실', OFFICE.x0, CH.width, 1674, 100, '', ''), // quiet
    zone('control', '중앙 통제 시설', 1564, OFFICE.x0, 1580, 100, 'bgmControl', 'hullAmbience'),
  ];

  const points: StoryPoint[] = [
    { id: 'wirePocket', x: T(423.5), y: T(94) },
    { id: 'wireEdge', x: T(423.7), y: T(94) }, // clear of the curb at 424.5: it holds her from here on
    { id: 'wireSpikes', x: T(436), y: T(88) },
    { id: 'wireWall', x: T(446), y: T(88) },
    { id: 'bossDoor', x: T(1620), y: T(100) },
    { id: 'bossRoom', x: T(1632.6), y: T(100) }, // inside, clear of the gate: he is waiting
    { id: 'office', x: T(OFFICE.enter), y: T(100) }, // just inside the office
    { id: 'officePc', x: T(OFFICE.pc), y: T(100) },
  ];

  return {
    id: 'cheonhang', width: T(CH.width), height: T(H), killY: T(H + 10), tile: TILE,
    solids, zones, enemies, interactables: [], markers: [], bossArena: { x0: T(ARENA.x0), x1: T(ARENA.x1), floorY: T(100) },
    props, points, gimmicks: g, rooms, frames, gates, enemiesReturn: true,
  };
}
