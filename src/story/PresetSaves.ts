import type { KeyValueStorage } from '../config/Storage';
import { buildLabStage } from '../stages/LabStage';
import { newGameUnlocks } from './Abilities';
import { RAID_HINTS } from './RaidDirector';
import { newRaidSave, newStage01, RAID_SAVE_KEY, loadRaidSave, writeRaidSave, type RaidSave } from './RaidSave';
import { TERMINALS } from './Stage01Text';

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

/** Back from the interlude, first arrival at the hideout. */
export const baseSave = (): RaidSave => cleared('stage02Ready');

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
