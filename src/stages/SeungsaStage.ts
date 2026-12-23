import { AT_CONTACT_DAMAGE } from '../enemies/AtBossAI';
import type { Solid } from '../physics/Collision';
import type { GimmickSpec } from '../gimmicks/GimmickData';
import type { EnemySpawn, Prop, StoryPoint, Zone } from './StageData';

/**
 * STAGE 01 — 승사전자(陞巳電子) beyond the tutorial (STAGE 01 명세 7–11). It continues the lab stage to
 * the right of the bulkhead (`LAB.bulkhead`, now a sensor door). Left to right, in 16 px tiles:
 *
 *   office 556–680 (floor 26) → drop → production 680–834 (floor 40) → parts warehouse 834–952
 *   (containers 26, shelf tower 20, combat floor 40) → power facility 952–1064 (floor 40, wall climb to
 *   24) → AT research 1064–1168 (floor 24) → hangar (boss) 1168–1216 → executive office 1218–1250 →
 *   data room 1252–1300.
 *
 * Fitted to the unchanged movement (tests/stage01.test.ts measures it with the real controller):
 * normal jump ≈ 8.75 tiles high / 12 far, dash jump ≈ 19, dash jump + air dash ≈ 26, wall climbing
 * for walls. Every standing surface has at least 16 tiles of headroom (a jump needs 13.75 with the
 * collider). Nothing needs the wire, charge attacks or the binding bomb. Only one lethal drop (the AT
 * research pit, marked, with a moving platform and a dash-jump-able width); every other drop lands on
 * floor that leads on.
 */
/** STAGE 01 피드백 1: every normal enemy in 승사전자 hits ×2 (per-spawn `damageMul`; the AT boss and the
 * chief are left out). The tutorial lab uses the same enemy kinds at ×1. */
export const S1_ENEMY_DAMAGE_MUL = 2;
/** STAGE 01 2차 피드백: touching a normal enemy = 20, a normal enemy's bullet = 30. */
export const S1_CONTACT_DAMAGE = 20;
export const S1_SHOT_DAMAGE = 30;
/** STAGE 01 피드백 1: every damaging trap (crusher, electric floor, emitter) deals 40 per activation. */
export const S1_HAZARD_DAMAGE = 40;
/** An electric cycle that never switches off (warehouse pit). One hit per `on` second at most. */
export const S1_ALWAYS_ON = { off: 0, warn: 0, on: 1.2 } as const;

export const S1 = {
  /** Upper floor row (office, AT research, hangar, executive, data room use 24/26). */
  officeFloor: 26,
  lowFloor: 40,
  researchFloor: 24,
  bottom: 64,
  /** Bulkhead door (sensor) between the tutorial and the office. */
  bulkheadDoor: { x: 552, w: 2, h: 16 },
  office: { x0: 556, x1: 680, desks: [{ x: 574, w: 4, h: 2 }, { x: 584, w: 4, h: 2 }], mezz: { x: 594, w: 12, h: 4 }, roomL: 610, roomR: 648, corridor: [650, 680] },
  production: { x0: 680, x1: 834, beltA: [700, 726], beltB: { x: 732, w: 16, h: 4 }, crushers: [756, 766], beltC: [784, 806], crusherC: 798, beam: [[752, 776], [784, 808]] },
  warehouse: { x0: 834, x1: 952, lift: 842, containers: [846, 870], pit: [870, 884], shelf: [884, 900], tower: { x: 900, w: 18, top: 20 }, arena: [918, 952], door: 950 },
  power: { x0: 952, x1: 1064, ceiling: 22, strips: [[968, 976], [980, 988]], emitters: [996, 1004], shaft: [1012, 1020], top: 24, beamRow: 32 },
  research: { x0: 1064, x1: 1168, pit: [1104, 1120], door: 1166 },
  hangar: { x0: 1168, x1: 1216, ceiling: 1, platforms: [{ x: 1174, w: 7 }, { x: 1203, w: 7 }], platH: 6, door: 1216 },
  executive: { x0: 1218, x1: 1250, ceiling: 8, door: 1250 },
  dataroom: { x0: 1252, x1: 1300, ceiling: 8 },
  width: 1302,
} as const;

/** Prop kinds the STAGE 01 renderer draws. */
export type SeungsaPropKind =
  | 'logoSign' | 'officeDesk' | 'partition' | 'officeWindow' | 'brokenGlass' | 'plant' | 'waterCooler' | 'officeLight' | 'cabinetLow'
  | 'machine' | 'beltSign' | 'pressFrame' | 'boxStack' | 'shelf' | 'container' | 'liftRail' | 'warnSign'
  | 'generator' | 'transformer' | 'powerPanel' | 'cableTray' | 'voltSign'
  | 'atCapsule' | 'atMonitor' | 'atGenerator' | 'pipeV'
  | 'hangarRig' | 'hangarLight' | 'hangarMonitor' | 'hangarDoor' | 'hazardStripe'
  | 'execDesk' | 'bigMonitor' | 'leatherChair' | 'execWindow' | 'paperPile' | 'securityDoor'
  | 'serverRack' | 'dataTerminal' | 'powerMonitor' | 'storageUnit';

export interface SeungsaBuild {
  solids: Solid[];
  zones: Zone[];
  enemies: EnemySpawn[];
  props: Prop[];
  points: StoryPoint[];
  gimmicks: GimmickSpec[];
}

/** Adds STAGE 01 to the lab stage's lists. `nextId` continues the lab's solid ids. */
export function buildSeungsa(nextId: number): SeungsaBuild {
  const TILE = 16;
  const T = (t: number) => t * TILE;
  const B = S1.bottom;
  const solids: Solid[] = [];
  let id = nextId;
  const r = (x: number, y: number, w: number, h: number, flags: { oneWay?: boolean; noThread?: boolean; skin?: string } = {}) => {
    if (w <= 0 || h <= 0) return;
    solids.push({ id: id++, x: T(x), y: T(y), w: T(w), h: flags.oneWay ? 6 : T(h), ...flags });
  };
  const OF = S1.officeFloor, LF = S1.lowFloor, RF = S1.researchFloor;
  const o = S1.office, pr = S1.production, wh = S1.warehouse, pw = S1.power, rs = S1.research, hg = S1.hangar, ex = S1.executive, dr = S1.dataroom;

  // ---- bulkhead: wall above the sensor door (the door itself is an automaticDoor gimmick)
  r(S1.bulkheadDoor.x, OF - 22, 4, 22 - S1.bulkheadDoor.h, { skin: 'office' });
  // ---- one ceiling slab over office → AT research (bottom row 4: ≥ 16 tiles over every floor)
  r(560, 1, rs.x1 - 560, 3, { skin: 'ceiling' });

  // ---- office (floor 26)
  r(560, OF, o.x1 - 560, B - OF, { skin: 'officeFloor' });
  for (const d of o.desks) r(d.x, OF - d.h, d.w, d.h, { skin: 'desk' });
  r(o.mezz.x, OF - o.mezz.h, o.mezz.w, o.mezz.h, { skin: 'mezz' });
  for (const x of [o.roomL, o.roomR]) r(x, 4, 2, OF - 16 - 4, { skin: 'office' }); // walls above the room doors
  r(o.corridor[0], 4, o.corridor[1] - o.corridor[0], 4, { skin: 'ceiling' });   // dash corridor: lower ceiling (row 8, 18 tiles)

  // ---- production line (floor 40): the office block's face is the drop
  r(o.x1, LF, wh.containers[0] - o.x1, B - LF, { skin: 'factoryFloor' });
  r(pr.beltB.x, LF - pr.beltB.h, pr.beltB.w, pr.beltB.h, { skin: 'machine' }); // raised belt machine
  for (const [a, b] of pr.beam) r(a, 22, b - a, 2, { noThread: true, skin: 'beam' }); // press frames (16 tiles over the floor)
  // 3차 피드백: the ceiling over the presses comes down to the press frames (row 22), from the first frame
  // to the last, gap included, so nobody can climb onto a frame and walk over the presses. Still 16 tiles
  // over the floor (no head bumps); no wall cling on it.
  const pressL = pr.beam[0][0], pressR = pr.beam[pr.beam.length - 1][1];
  r(pressL, 4, pressR - pressL, 18, { noThread: true, skin: 'ceiling' });
  for (let i = 1; i < pr.beam.length; i++) r(pr.beam[i - 1][1], 22, pr.beam[i][0] - pr.beam[i - 1][1], 2, { noThread: true, skin: 'beam' });

  // ---- parts warehouse
  r(wh.containers[0], OF, wh.containers[1] - wh.containers[0], B - OF, { skin: 'containers' });
  r(wh.pit[0], LF, wh.pit[1] - wh.pit[0], B - LF, { skin: 'factoryFloor' });  // pit floor (climb back out)
  r(wh.shelf[0], OF, wh.shelf[1] - wh.shelf[0], B - OF, { skin: 'shelfBlock' });
  r(wh.tower.x, wh.tower.top, wh.tower.w, B - wh.tower.top, { noThread: true, skin: 'tower' });
  r(wh.arena[0], LF, wh.arena[1] - wh.arena[0], B - LF, { skin: 'factoryFloor' });
  r(wh.door, 4, 2, LF - 16 - 4, { skin: 'wall' });                              // wall above the arena exit

  // ---- power facility (floor 40, ceiling row 22, wall climb to 24)
  r(pw.x0, LF, pw.shaft[1] - pw.x0, B - LF, { skin: 'powerFloor' });
  r(pw.x0, 18, pw.shaft[0] - pw.x0, pw.ceiling - 18, { skin: 'powerCeiling' });
  r(pw.shaft[1], pw.top, pw.x1 - pw.shaft[1], B - pw.top, { skin: 'powerBlock' });

  // ---- AT research (floor 24): the pit is the stage's only lethal drop
  r(rs.x0, RF, rs.pit[0] - rs.x0, B - RF, { skin: 'labFloor' });
  r(rs.pit[0], 60, rs.pit[1] - rs.pit[0], B - 60, { skin: 'pitFloor' });
  r(rs.pit[1], RF, rs.x1 - rs.pit[1], B - RF, { skin: 'labFloor' });
  r(rs.door, 4, 2, RF - 16 - 4, { skin: 'wall' });                              // wall above the hangar door

  // ---- hangar (floor 24, ceiling row 1: 23 tiles)
  r(hg.x0, RF, hg.x1 + 2 - hg.x0, B - RF, { skin: 'hangarFloor' });
  r(hg.x0, 0, hg.x1 + 2 - hg.x0, hg.ceiling, { skin: 'ceiling' });
  for (const p of hg.platforms) r(p.x, RF - hg.platH, p.w, 1, { oneWay: true, skin: 'hangarPlat' });
  r(hg.door, hg.ceiling, 2, RF - 16 - hg.ceiling, { skin: 'wall' });           // wall above the executive door

  // ---- executive office + data room (floor 24, ceiling row 8: 16 tiles)
  r(ex.x0, RF, dr.x1 - ex.x0, B - RF, { skin: 'execFloor' });
  r(ex.x0, 0, dr.x1 - ex.x0, ex.ceiling, { skin: 'ceiling' });
  r(ex.door, ex.ceiling, 2, RF - 16 - ex.ceiling, { skin: 'wall' });           // wall above the security door
  r(dr.x1, 0, 2, B, { skin: 'wall' });                                         // right boundary

  // ------------------------------------------------------------------ zones (respawn = checkpoint beacons)
  const fy = (row: number) => T(row);
  const zones: Zone[] = [
    { id: 'office', name: '사무 구역', x0: T(560), x1: T(o.x1), spawn: { x: T(562), y: fy(OF) }, noCheckpoint: true },
    { id: 'production', name: '생산 라인', x0: T(o.x1), x1: T(pr.x1), spawn: { x: T(690), y: fy(LF) }, noCheckpoint: true },
    { id: 'warehouse', name: '부품 창고', x0: T(wh.x0), x1: T(wh.x1), spawn: { x: T(832), y: fy(LF) }, noCheckpoint: true },
    { id: 'power', name: '전력 설비 구역', x0: T(pw.x0), x1: T(pw.x1), spawn: { x: T(958), y: fy(LF) }, noCheckpoint: true },
    { id: 'research', name: 'AT 연구 구역', x0: T(rs.x0), x1: T(rs.x1), spawn: { x: T(1068), y: fy(RF) }, noCheckpoint: true },
    { id: 'hangar', name: '격납고', x0: T(hg.x0), x1: T(hg.x1 + 1), spawn: { x: T(1172), y: fy(RF) }, noCheckpoint: true },
    { id: 'executive', name: '임원실', x0: T(hg.x1 + 1), x1: T(ex.x1 + 1), spawn: { x: T(1222), y: fy(RF) }, noCheckpoint: true },
    { id: 'dataroom', name: '데이터 보관실', x0: T(ex.x1 + 1), x1: T(dr.x1 + 2), spawn: { x: T(1256), y: fy(RF) }, noCheckpoint: true },
  ];

  // ------------------------------------------------------------------ gimmicks
  const g: GimmickSpec[] = [];
  const door = (gid: string, x: number, floorRow: number, initial: 'open' | 'closed', sensor?: number) =>
    g.push({ id: gid, kind: 'automaticDoor', rect: { x: T(x) + 4, y: T(floorRow - 16), w: T(2) - 8, h: T(16) }, initial, sensor });
  door('bulkhead', S1.bulkheadDoor.x, OF, 'closed', 90);
  g.push({ id: 'office', kind: 'checkpoint', x: T(562), y: fy(OF), label: '사무 구역' });
  // office fight room (both doors lock)
  door('officeL', o.roomL, OF, 'open');
  door('officeR', o.roomR, OF, 'closed');
  g.push({ id: 'officeRoom', kind: 'combatZone', trigger: { x: T(616), y: T(OF - 10), w: T(16), h: T(10) }, doors: ['officeL', 'officeR'], group: 'office', label: '보안 구역 봉쇄' });

  // production
  g.push({ id: 'production', kind: 'checkpoint', x: T(690), y: fy(LF), label: '생산 라인' });
  g.push({ id: 'beltA', kind: 'conveyor', x: T(pr.beltA[0]), y: fy(LF), w: T(pr.beltA[1] - pr.beltA[0]), speed: -70 });
  g.push({ id: 'beltB', kind: 'conveyor', x: T(pr.beltB.x), y: fy(LF - pr.beltB.h), w: T(pr.beltB.w), speed: 95 });
  const press = (cid: string, x: number, offset: number) => g.push({
    id: cid, kind: 'crusher', x: T(x), w: T(3), top: fy(LF - 7), bottom: fy(LF), h: T(4),
    // 2차 피드백: faster stroke (3.33 s → 2.05 s), a solid column up to the press beam (row 24: no
    // jumping over), touching it is harmless, being caught under the falling head is instant death
    idle: 0.6, warn: 0.6, down: 0.15, hold: 0.35, up: 0.35, offset, columnTop: fy(24),
  });
  press('crusher1', pr.crushers[0], 0);
  press('crusher2', pr.crushers[1], 1.0);
  g.push({ id: 'beltC', kind: 'conveyor', x: T(pr.beltC[0]), y: fy(LF), w: T(pr.beltC[1] - pr.beltC[0]), speed: 75 });
  press('crusher3', pr.crusherC, 0.5);
  g.push({ id: 'hpProduction', kind: 'recoveryPickup', x: T(828), y: fy(LF), amount: 25 });

  // warehouse
  g.push({ id: 'warehouse', kind: 'checkpoint', x: T(832), y: fy(LF), label: '부품 창고' });
  g.push({ id: 'lift', kind: 'movingPlatform', w: T(4), path: [{ x: T(wh.lift + 2), y: fy(LF - 1) }, { x: T(wh.lift + 2), y: fy(OF) }], speed: 70, wait: 0.9 });
  // 2차 피드백: the pit under the shuttle is live all the time (no off / warn phase)
  g.push({ id: 'pitStrip', kind: 'electricFloor', x: T(wh.pit[0]), y: fy(LF), w: T(wh.pit[1] - wh.pit[0]), cycle: S1_ALWAYS_ON, damage: S1_HAZARD_DAMAGE });
  g.push({ id: 'shuttle', kind: 'movingPlatform', w: T(4), path: [{ x: T(wh.pit[0] + 4), y: fy(OF) }, { x: T(wh.pit[1] - 4), y: fy(OF) }], speed: 50, wait: 0.7 });
  door('warehouseR', wh.door, LF, 'closed');
  g.push({ id: 'warehouseArena', kind: 'combatZone', trigger: { x: T(wh.arena[0] + 1), y: T(LF - 9), w: T(wh.arena[1] - wh.arena[0] - 4), h: T(9) }, doors: ['warehouseR'], group: 'warehouse', label: '보안 구역 봉쇄' });
  g.push({ id: 'hpWarehouse', kind: 'recoveryPickup', x: T(946), y: fy(LF), amount: 30 });

  // power facility
  g.push({ id: 'power', kind: 'checkpoint', x: T(958), y: fy(LF), label: '전력 설비 구역' });
  g.push({ id: 'strip1', kind: 'electricFloor', x: T(pw.strips[0][0]), y: fy(LF), w: T(pw.strips[0][1] - pw.strips[0][0]), cycle: { off: 1.6, warn: 0.8, on: 1.2 }, damage: S1_HAZARD_DAMAGE });
  g.push({ id: 'strip2', kind: 'electricFloor', x: T(pw.strips[1][0]), y: fy(LF), w: T(pw.strips[1][1] - pw.strips[1][0]), cycle: { off: 1.6, warn: 0.8, on: 1.2, offset: 1.8 }, damage: S1_HAZARD_DAMAGE });
  const emitDown = (eid: string, x: number, fromRow: number, toRow: number, offset: number, cyc = { off: 1.4, warn: 0.8, on: 0.9 }) =>
    g.push({ id: eid, kind: 'electricEmitter', x: T(x), y: fy(fromRow), dir: 'down', length: T(toRow - fromRow), width: 22, cycle: { ...cyc, offset }, damage: S1_HAZARD_DAMAGE });
  emitDown('emit1', pw.emitters[0], pw.ceiling, LF, 0);
  emitDown('emit2', pw.emitters[1], pw.ceiling, LF, 1.55);
  // wall-climb shaft: a beam across the climb, from the right wall to the left edge of the shaft
  g.push({ id: 'shaftBeam', kind: 'electricEmitter', x: T(pw.shaft[1]), y: fy(pw.beamRow), dir: 'left', length: T(pw.shaft[1] - pw.shaft[0]), width: 16, cycle: { off: 1.8, warn: 0.8, on: 0.8 }, damage: S1_HAZARD_DAMAGE });
  g.push({ id: 'hpPower', kind: 'recoveryPickup', x: T(1024), y: fy(pw.top), amount: 25 });

  // AT research
  g.push({ id: 'strip3', kind: 'electricFloor', x: T(1074), y: fy(RF), w: T(8), cycle: { off: 1.4, warn: 0.8, on: 1.0 }, damage: S1_HAZARD_DAMAGE });
  emitDown('emit3', 1092, 4, RF, 0.7, { off: 1.4, warn: 0.8, on: 0.8 });
  g.push({ id: 'researchShuttle', kind: 'movingPlatform', w: T(4), path: [{ x: T(rs.pit[0] + 3), y: fy(RF) }, { x: T(rs.pit[1] - 3), y: fy(RF) }], speed: 55, wait: 0.7 });
  g.push({ id: 'researchPit', kind: 'hazardZone', rect: { x: T(rs.pit[0]), y: T(46), w: T(rs.pit[1] - rs.pit[0]), h: T(14) }, damage: 0, lethal: true });
  emitDown('emit4', 1140, 4, RF, 0, { off: 1.6, warn: 0.8, on: 0.8 });
  g.push({ id: 'preBoss', kind: 'checkpoint', x: T(1156), y: fy(RF), label: '격납고 앞' });
  g.push({ id: 'hpPreBoss', kind: 'recoveryPickup', x: T(1160), y: fy(RF), amount: 50 });
  door('hangarL', rs.door, RF, 'closed', 80);
  door('hangarR', hg.door, RF, 'closed');
  g.push({ id: 'postBoss', kind: 'checkpoint', x: T(1210), y: fy(RF), label: '격납고', locked: true });
  door('dataDoor', ex.door, RF, 'closed');

  // ------------------------------------------------------------------ enemies
  const placed: EnemySpawn[] = [
    // office: a small locked fight (no office workers: guards only)
    { kind: 'guard', x: T(630), y: fy(OF), facing: -1, group: 'office' },
    { kind: 'guard', x: T(638), y: fy(OF), facing: -1, group: 'office' },
    { kind: 'guardRanged', x: T(644), y: fy(OF), facing: -1, group: 'office' },
    // 2차 피드백: once the first three are down, more drop from the ceiling insertion passage
    { kind: 'guard', x: T(624), y: fy(OF), facing: -1, group: 'office', wave: 1 },
    { kind: 'guardElite', x: T(630), y: fy(OF), facing: -1, group: 'office', wave: 1 },
    { kind: 'guard', x: T(638), y: fy(OF), facing: -1, group: 'office', wave: 1 },
    { kind: 'guardRanged', x: T(644), y: fy(OF), facing: -1, group: 'office', wave: 1 },
    // production: a small free fight at the end of the line
    { kind: 'guard', x: T(816), y: fy(LF), facing: -1 },
    { kind: 'guardElite', x: T(826), y: fy(LF), facing: -1 },
    // warehouse arena (drop in from the tower: air attacks)
    { kind: 'guard', x: T(928), y: fy(LF), facing: -1, group: 'warehouse' },
    { kind: 'guardElite', x: T(938), y: fy(LF), facing: -1, group: 'warehouse' },
    { kind: 'guardRanged', x: T(946), y: fy(LF), facing: -1, group: 'warehouse' },
    { kind: 'guard', x: T(924), y: fy(LF), facing: -1, group: 'warehouse', wave: 1 },
    { kind: 'guardElite', x: T(928), y: fy(LF), facing: -1, group: 'warehouse', wave: 1 },
    { kind: 'guard', x: T(938), y: fy(LF), facing: -1, group: 'warehouse', wave: 1 },
    { kind: 'guardRanged', x: T(946), y: fy(LF), facing: -1, group: 'warehouse', wave: 1 },
    // power: top of the climb, a short mixed fight
    { kind: 'guard', x: T(1036), y: fy(pw.top), facing: -1 },
    { kind: 'guardRanged', x: T(1050), y: fy(pw.top), facing: -1 },
    { kind: 'turret', x: T(1060), y: fy(pw.top), facing: -1 },
    // AT research
    { kind: 'turret', x: T(1100), y: fy(RF), facing: -1 },
    { kind: 'guard', x: T(1130), y: fy(RF), facing: -1 },
    { kind: 'guardElite', x: T(1148), y: fy(RF), facing: -1 },
    { kind: 'turret', x: T(1152), y: fy(RF), facing: -1 },
    // hangar boss and the executive (story actor)
    { kind: 'atBoss', x: T(1200), y: fy(RF), facing: -1 },
    { kind: 'chief', x: T(1240), y: fy(RF), facing: -1 },
  ];
  // 2차 피드백: normal enemies keep ×2 on melee swings, touch 20, bullets 30; the AT boss touches for 40
  // (its patterns are 50 in AtBossAI); the chief is a story actor (no damage)
  const enemies = placed.map((e): EnemySpawn =>
    e.kind === 'chief' ? e
    : e.kind === 'atBoss' ? { ...e, contactDamage: AT_CONTACT_DAMAGE }
    : { ...e, damageMul: S1_ENEMY_DAMAGE_MUL, contactDamage: S1_CONTACT_DAMAGE, shotDamage: S1_SHOT_DAMAGE });

  // ------------------------------------------------------------------ props (no collision)
  const P = (kind: SeungsaPropKind, x: number, row: number, extra: Partial<Prop> = {}): Prop => ({ kind, x: T(x), y: fy(row), ...extra });
  const props: Prop[] = [
    // office
    P('logoSign', 566, 12), P('officeLight', 572, 4), P('officeLight', 600, 4), P('officeLight', 628, 4), P('officeLight', 664, 8),
    P('officeWindow', 580, 16, { w: T(24) }), P('brokenGlass', 590, OF, { w: T(8) }),
    P('partition', 570, OF), P('officeDesk', 576, OF - 2), P('officeDesk', 586, OF - 2), P('plant', 592, OF),
    P('officeDesk', 600, OF - 4), P('cabinetLow', 608, OF), P('partition', 620, OF), P('officeDesk', 626, OF), P('waterCooler', 646, OF),
    P('logoSign', 664, 14), P('plant', 678, OF),
    // production
    P('logoSign', 690, 26), P('machine', 712, LF), P('beltSign', 708, LF - 9, { text: '◀' }), P('beltSign', 740, LF - 13, { text: '▶' }),
    P('pressFrame', 764, 22, { w: T(24) }), P('warnSign', 752, LF), P('pressFrame', 796, 22, { w: T(24) }), P('beltSign', 790, LF - 9, { text: '▶' }),
    P('machine', 818, LF), P('boxStack', 832, LF),
    // warehouse
    P('liftRail', wh.lift + 2, LF), P('container', 852, OF), P('container', 862, OF), P('shelf', 890, OF), P('warnSign', 868, OF),
    P('boxStack', 904, wh.tower.top), P('shelf', 914, wh.tower.top), P('logoSign', 935, 24), P('boxStack', 924, LF),
    // power
    P('voltSign', 962, LF), P('transformer', 970, 22), P('powerPanel', 978, LF), P('cableTray', 990, 22, { w: T(22) }),
    P('generator', 1000, LF), P('voltSign', 1010, LF), P('cableTray', 1016, 6, { w: T(4) }), P('generator', 1046, pw.top), P('powerPanel', 1056, pw.top),
    // AT research
    P('logoSign', 1070, 12), P('atGenerator', 1066, RF), P('atMonitor', 1086, RF, { text: '출력 안정화' }), P('atCapsule', 1098, RF),
    P('warnSign', 1102, RF), P('warnSign', 1122, RF), P('atMonitor', 1126, RF, { text: '전력 변환 효율' }), P('atCapsule', 1134, RF),
    P('atMonitor', 1144, RF, { text: '공급량 측정' }), P('atGenerator', 1150, RF), P('atMonitor', 1162, RF, { text: '실험 가동 상태' }),
    P('pipeV', 1080, 4), P('pipeV', 1136, 4),
    // hangar
    P('hangarRig', 1200, 1), P('hangarLight', 1178, 1), P('hangarLight', 1192, 1), P('hangarLight', 1208, 1),
    P('hangarMonitor', 1172, RF - 8, { text: '시스템 과부하 경고' }), P('hangarMonitor', 1212, RF - 8, { text: '실험 가동 상태' }), P('hazardStripe', 1192, RF, { w: T(48) }),
    // executive office
    P('execWindow', 1230, 9, { w: T(20) }), P('logoSign', 1222, 10), P('bigMonitor', 1236, RF - 3), P('execDesk', 1236, RF), P('leatherChair', 1242, RF),
    P('paperPile', 1228, RF), P('plant', 1221, RF), P('securityDoor', ex.door + 1, RF),
    // data room
    P('serverRack', 1256, RF), P('serverRack', 1260, RF), P('dataTerminal', 1266, RF), P('storageUnit', 1272, RF), P('dataTerminal', 1278, RF),
    P('powerMonitor', 1284, RF), P('dataTerminal', 1290, RF), P('dataTerminal', 1297, RF), P('serverRack', 1252.6, 16),
  ];

  const points: StoryPoint[] = [
    { id: 'bossArenaIn', x: T(1172), y: fy(RF) },
    { id: 'bossView', x: T(1192), y: fy(RF) - 130 },
    { id: 'execIn', x: T(1222), y: fy(RF) },
    { id: 'chiefCorner', x: T(1247), y: fy(RF) },
    { id: 'dataIn', x: T(1256), y: fy(RF) },
    { id: 'term1', x: T(1266), y: fy(RF) },
    { id: 'term2', x: T(1278), y: fy(RF) },
    { id: 'term3', x: T(1290), y: fy(RF) },
    { id: 'term4', x: T(1297), y: fy(RF) },
    { id: 'exit', x: T(1218), y: fy(RF) },
  ];

  return { solids, zones, enemies, props, points, gimmicks: g };
}
