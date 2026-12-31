import { completeEvent, confirmPlace, leavePlace, openNextPeriod } from './Memories';
import type { PlaceId } from './MemoriesText';
import { absorb } from '../config/AtAbilities';
import { acquire, isPartId, togglePart } from '../config/AtParts';
import type { KeyValueStorage } from '../config/Storage';
import { buildCheonhangStage } from '../stages/CheonhangStage';
import { routePoints } from '../stages/RouteStages';
import { buildLabStage } from '../stages/LabStage';
import { newGameUnlocks } from './Abilities';
import { RAID_HINTS } from './RaidDirector';
import { departStage02, newRaidSave, newStage01, RAID_SAVE_KEY, loadRaidSave, writeRaidSave, type Interlude02State, type RaidSave } from './RaidSave';
import { STAGE02_LESSONS } from './Stage02Director';
import { clearRoute, departRoute } from './Routes';
import { TERMINALS } from './Stage01Text';
import { TRADE_FILES } from './Stage02AfterText';

/**
 * Ready-made saves, one per section of the story (사용자 요청: 구간별 세이브, 메뉴의 "구간 선택").
 *
 * Each is the v2 save a player has on reaching that point: nothing extra unlocked, earlier checkpoints
 * touched, earlier lockdown zones cleared. The ids come from the stage data, so the saves follow the map
 * when it changes. A new section = one entry in `SECTIONS`.
 */
export interface Section { id: string; group: string; label: string; note: string; save(): RaidSave }

/** STAGE 01 at a checkpoint beacon. */
function atBeacon(id: string): RaidSave {
  const stage = buildLabStage(), g = stage.gimmicks ?? [];
  const beacons = g.filter((s) => s.kind === 'checkpoint');
  const at = beacons.findIndex((s) => s.id === id), b = beacons[at];
  const zone = stage.zones.find((z) => b.x >= z.x0 && b.x < z.x1)!.id;
  return {
    ...newRaidSave(),
    abilities: newGameUnlocks(),
    openingSeen: true,
    checkpoint: zone,
    hintsDone: RAID_HINTS.map((h) => h.id),
    stage01: {
      ...newStage01(),
      tutorialDone: true,
      zone,
      beacon: id,
      beacons: beacons.slice(0, at + 1).map((s) => s.id),
      clearedZones: g.filter((s) => s.kind === 'combatZone' && s.trigger.x < b.x).map((s) => s.id),
    },
  };
}

/** Right after the AT boss falls; the interrogation, the data room and the ending are ahead. */
export function postBossSave(): RaidSave {
  const s = atBeacon('postBoss');
  s.stage01.bossDefeated = true;
  return s;
}

function afterChief(): RaidSave {
  const s = postBossSave();
  s.stage01.chiefDead = true;
  return s;
}

/** STAGE 01 cleared, at a point of what follows it. */
function cleared(interlude01: RaidSave['interlude01']): RaidSave {
  const s = afterChief();
  Object.assign(s.stage01, { zone: 'dataroom', terminals: TERMINALS.map((t) => t.id), investigationDone: true, stageClear: true });
  return { ...s, interlude01 };
}

/** Back from the interlude with the informant's scanner, first arrival at the hideout. */
export const baseSave = (): RaidSave => { const s = cleared('stage02Ready'); acquire(s.atParts, 'scanner'); return s; };

/**
 * STAGE 02 at a checkpoint (null / unknown: from its beginning, just out of the hideout). The controls on the
 * way there are thrown; past the closed passage the wire event is over and the wire is hers.
 */
export function stage02Save(id: string | null = null): RaidSave {
  const out = departStage02({ ...baseSave(), hideout: { entered: true, arrivalSeen: true, readySeen: true, missionTutorialDone: true, departReady: 'stage02' } });
  togglePart(out.atParts, 'scanner'); // put on at the sofa
  out.atParts.tutorialDone = true;
  const g = buildCheonhangStage().gimmicks ?? [], beacons = g.filter((s) => s.kind === 'checkpoint');
  const at = beacons.findIndex((s) => s.id === id);
  if (at < 0) return out;
  const x = beacons[at].x, levers = g.filter((s) => s.kind === 'lever').filter((s) => s.x < x);
  const event = at > beacons.findIndex((s) => s.id === 'wire');
  Object.assign(out.stage02, {
    openingSeen: true,
    beacon: id, beacons: beacons.slice(0, at + 1).map((s) => s.id),
    levers: levers.map((l) => l.id), dropped: levers.flatMap((l) => l.drops ?? []),
    wireEvent: event, hints: STAGE02_LESSONS.filter((l) => l.area.x1 * 16 <= x).map((l) => l.id),
  });
  if (event) out.abilities = { ...out.abilities, wire: true, ceilingHang: true };
  return out;
}

/** STAGE 02 is over: Victor and the smuggler dead, the records hers; INTERLUDE 02 at `at` ('complete': the rest period). */
export function afterStage02Save(at: Interlude02State = 'none'): RaidSave {
  const s = stage02Save('bossGate');
  Object.assign(s.stage02, { active: false, bossIntroSeen: true, bossDefeated: true, victorExecuted: true, clerkQuestioned: true, clerkDead: true, files: TRADE_FILES.map((f) => f.id), filesSecured: true, reachedEnd: true, stageClear: true });
  s.absorb = absorb(s.absorb, 'gravity');
  s.interlude02 = at;
  s.resting = at === 'complete';
  return s;
}

/** The checkpoints worth starting from, named after the place that begins there. */
const STAGE02_SECTIONS: readonly Section[] = [
  { id: 's2start', group: 'STAGE 02', label: '항만 진입로', note: '밤의 항구 시작', save: () => stage02Save() },
  ...([
    ['gate', '컨테이너 야적장', ''], ['yard', '화물 하역 시설', ''], ['unload', '폐쇄된 하역 통로', '와이어 해금 직전'],
    ['crane', '대형 크레인 구역', '와이어 사용 가능'], ['craneMid', '크레인 구역 중간', ''], ['craneLate', '크레인 구역 후반', ''],
    ['waterIn', '침수된 항만 시설', ''], ['waterMid', '파손된 선박', '수중 구간 중간'], ['waterEnd', '항만 부두', '화물선 앞'],
    ['deck', '화물선 갑판', ''], ['hold', '화물선 내부', '비밀 수용 시설 앞'], ['control', '중앙 통제 시설', ''], ['bossGate', '보스전 직전', 'VICTOR CROSS'],
  ] as const).map(([id, label, note]): Section => ({ id: `s2${id}`, group: 'STAGE 02', label, note, save: () => stage02Save(id) })),
];

/** Rest periods behind her, one place each; then, with `next`, another one open (`next: null`: at the choice; a place: on the visit). */
export function memoriesSave(past: readonly PlaceId[] = [], next?: PlaceId | null): RaidSave {
  const s = afterStage02Save('complete');
  for (const p of past) { s.resting = true; openNextPeriod(s); confirmPlace(s, p); completeEvent(s, p); leavePlace(s, p); }
  if (next === undefined) return s;
  if (past.length) s.memories = { ...s.memories, returned: true };
  s.resting = true;
  openNextPeriod(s);
  if (next) confirmPlace(s, next);
  return s;
}

/** A fight with everything MEMORIES gives, worn: the harbour gate of STAGE 02 with the spear and the gun in hand, the charge learned. */
export function memoriesFightSave(): RaidSave {
  const s = stage02Save(), all = memoriesSave(['shooting_range', 'breakwater', 'mountain_observatory']);
  s.stage02.openingSeen = true;
  s.memories = { ...all.memories, returned: true };
  s.weapons = { ...all.weapons, equipped: { melee: 'spear', ranged: 'gun' } };
  s.abilities = { ...s.abilities, chargedSword: true };
  return s;
}

/** The informant has called: the four routes are hers to choose from. `first`: MISSION SELECT was not opened yet. */
export function routesSave(first = false): RaidSave {
  const s = memoriesSave(['shooting_range']);
  s.memories = { ...s.memories, returned: true };
  s.routes = { ...s.routes, contacted: true, opened: !first };
  return s;
}

/** Out on STAGE 03: from its beginning (the call outside) or at a checkpoint. Past the disposal line it is behind her. */
export function stage03Save(from: string | null = null): RaidSave {
  const s = routesSave(), ids = routePoints('stage03').map((c) => c.id), at = from ? ids.indexOf(from) : -1;
  departRoute(s, 'stage03');
  if (at >= 0) Object.assign(s.routes.stages.stage03, { beacon: from, beacons: ids.slice(0, at + 1), seen: ['call'], midBoss: at >= ids.indexOf('furnace') });
  return s;
}
/** FURNACE beaten, her last words still to come: behind the last gate. */
function afterFurnace(): RaidSave {
  const s = stage03Save('finalGate');
  Object.assign(s.routes.stages.stage03, { bossSeen: true, bossDefeated: true, reachedEnd: true });
  return s;
}
/** STAGE 03 cleared for the first time, both techniques hers. */
export function clearedStage03(): RaidSave {
  const s = afterFurnace();
  Object.assign(s.routes.stages.stage03, { bossDead: true, active: false });
  s.absorb = absorb(s.absorb, 'flame');
  clearRoute(s, 'stage03');
  return s;
}
const STAGE03_SECTIONS: readonly Section[] = [
  { id: 's3start', group: 'STAGE 03', label: '폐기물 야적장', note: 'STAGE 03 시작 · 정보상의 통화', save: () => stage03Save() },
  ...routePoints('stage03').map((c) => ({ id: `s3${c.id}`, group: 'STAGE 03', label: c.id === 'crusher' ? 'SCRAP CRUSHER 직전' : c.id === 'finalGate' ? 'FURNACE 직전' : c.label, note: c.id === 'crusher' ? '중간보스' : c.id === 'finalGate' ? '최종보스' : '', save: () => stage03Save(c.id) })),
  { id: 's3after', group: 'STAGE 03', label: 'FURNACE 처치 후', note: '격벽 안쪽 · 마지막 대화와 화염 능력 흡수', save: () => afterFurnace() },
];

/** Out on STAGE 04: from its beginning (the control room) or at a checkpoint. `parts`: hers and worn, as far as they fit. */
export function stage04Save(from: string | null = null, parts: readonly string[] = []): RaidSave {
  const s = routesSave(), ids = routePoints('stage04').map((c) => c.id), at = from ? ids.indexOf(from) : -1;
  departRoute(s, 'stage04');
  if (at >= 0) Object.assign(s.routes.stages.stage04, { beacon: from, beacons: ids.slice(0, at + 1).filter((id) => id === from || !WINGS.includes(id)), seen: ['opening'] });
  for (const id of parts) if (isPartId(id)) { acquire(s.atParts, id); togglePart(s.atParts, id); }
  return s;
}
/** Checkpoints of the two optional wings: nobody has to have touched them. */
const WINGS = ['phantomGate', 'carapaceGate'];
const STAGE04_SECTIONS: readonly Section[] = [
  { id: 's4start', group: 'STAGE 04', label: '지하 연구소 진입로', note: 'STAGE 04 시작 · 중앙 관제실', save: () => stage04Save() },
  ...routePoints('stage04').map((c) => ({ id: `s4${c.id}`, group: 'STAGE 04', label: c.label, note: c.id === 'phantomGate' ? '선택 도전 · 팬텀' : c.id === 'carapaceGate' ? '선택 도전 · 등딱지' : c.id === 'finalLab' ? '현재 구현의 끝' : '', save: () => stage04Save(c.id) })),
];

export const SECTIONS: readonly Section[] = [
  { id: 'lab', group: '연구 시설', label: '상층 연구실', note: '오프닝 직후 · 튜토리얼', save: () => ({ ...newRaidSave(), openingSeen: true }) },
  { id: 'office', group: 'STAGE 01', label: '사무 구역', note: 'STAGE 01 시작', save: () => atBeacon('office') },
  { id: 'production', group: 'STAGE 01', label: '생산 라인', note: '', save: () => atBeacon('production') },
  { id: 'warehouse', group: 'STAGE 01', label: '부품 창고', note: '', save: () => atBeacon('warehouse') },
  { id: 'power', group: 'STAGE 01', label: '전력 설비 구역', note: '', save: () => atBeacon('power') },
  { id: 'preBoss', group: 'STAGE 01', label: '보스 직전', note: '', save: () => atBeacon('preBoss') },
  { id: 'postBoss', group: 'STAGE 01', label: '보스 처치 후', note: '격납고 · 심문 전', save: postBossSave },
  { id: 'dataroom', group: 'STAGE 01', label: '데이터 보관실 조사', note: '격납고에서 시작 · 심문 후', save: afterChief },
  { id: 'detective', group: 'INTERLUDE 01', label: '특수 사건 형사팀', note: '한소율', save: () => cleared('none') },
  { id: 'informant', group: 'INTERLUDE 01', label: '정보상', note: '같은 날 저녁', save: () => cleared('informant') },
  { id: 'base', group: '아지트', label: '아지트', note: '첫 방문 · 임무 선택', save: baseSave },
  ...STAGE02_SECTIONS,
  { id: 'i2bar', group: 'INTERLUDE 02', label: '지하 바', note: 'STAGE 02 클리어 다음 날', save: () => afterStage02Save() },
  { id: 'i2dream', group: 'INTERLUDE 02', label: '꿈', note: '', save: () => afterStage02Save('fainted') },
  { id: 'i2ward', group: 'INTERLUDE 02', label: '병원', note: '', save: () => afterStage02Save('dreamt') },
  { id: 'rest', group: 'INTERLUDE 02', label: '휴식 기간', note: '아지트 · INTERLUDE 02 완료', save: () => afterStage02Save('complete') },
  { id: 'memSelect', group: 'MEMORIES', label: '첫 번째 자유행동', note: '아지트 오른쪽 출입구 · 세 곳 중 한 곳', save: () => memoriesSave([], null) },
  { id: 'memRange', group: 'MEMORIES', label: '사격장', note: '실 총', save: () => memoriesSave([], 'shooting_range') },
  { id: 'memPier', group: 'MEMORIES', label: '바닷가 방파제', note: '실 창', save: () => memoriesSave([], 'breakwater') },
  { id: 'memPeak', group: 'MEMORIES', label: '산 정상 전망대', note: '차지 근거리 공격', save: () => memoriesSave([], 'mountain_observatory') },
  { id: 'memSecond', group: 'MEMORIES', label: '두 번째 자유행동', note: '시험용 · 사격장을 방문한 뒤, 남은 두 곳 중 한 곳', save: () => memoriesSave(['shooting_range'], null) },
  { id: 'memFight', group: 'MEMORIES', label: '획득 무기 전투', note: 'STAGE 02 진입로 · 실 창, 실 총, 차지 공격', save: () => memoriesFightSave() },
  { id: 'memDone', group: 'MEMORIES', label: '휴식 기간 종료', note: '아지트 · 실 총 보유', save: () => memoriesSave(['shooting_range']) },
  { id: 'routes', group: 'MISSION SELECT', label: '네 개의 경로', note: '아지트 · 정보상의 연락 뒤', save: () => routesSave() },
  ...STAGE03_SECTIONS,
  ...STAGE04_SECTIONS,
  { id: 'routesFlame', group: 'MISSION SELECT', label: 'STAGE 03 클리어 후', note: '중력·화염 능력 보유', save: () => clearedStage03() },
];

/** The player's own progress while a section save is in use. `wft.save.v1` is never touched. */
export const RAID_SAVE_BACKUP_KEY = 'wft.save.v2.backup';

/** Makes a section the current save. The player's own progress goes to the backup; a section save never replaces it there. */
export function useSection(storage: KeyValueStorage, sec: Section): RaidSave {
  const old = storage.getItem(RAID_SAVE_KEY);
  if (old && !loadRaidSave(storage)?.section) storage.setItem(RAID_SAVE_BACKUP_KEY, old);
  const s = { ...sec.save(), section: sec.id };
  writeRaidSave(storage, s);
  return s;
}

/** The own progress can be put back: a section save is in use and there was progress before it. */
export const canRestoreOwn = (storage: KeyValueStorage): boolean => !!loadRaidSave(storage)?.section && !!storage.getItem(RAID_SAVE_BACKUP_KEY);

export function restoreOwn(storage: KeyValueStorage): void {
  if (canRestoreOwn(storage)) storage.setItem(RAID_SAVE_KEY, storage.getItem(RAID_SAVE_BACKUP_KEY)!);
}
