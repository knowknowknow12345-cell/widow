import { buildLabStage } from '../stages/LabStage';
import { newGameUnlocks } from './Abilities';
import { RAID_HINTS } from './RaidDirector';
import { newRaidSave, newStage01, type RaidSave } from './RaidSave';

/**
 * Ready-made saves (사용자 요청: "보스 잡은 후부터 시작할 수 있는 세이브").
 *
 * `postBossSave` is the v2 save a player has right after the AT boss falls: the opening and every
 * tutorial hint done, nothing extra unlocked (STAGE 01 unlocks nothing), every STAGE 01 checkpoint up
 * to the hangar touched, both lockdown zones cleared, the boss beaten; the chief is still alive, so
 * the interrogation, the data room and the ending are all ahead. The ids come from the stage data, so
 * the preset follows the map when it changes.
 */
export function postBossSave(): RaidSave {
  const stage = buildLabStage();
  const g = stage.gimmicks ?? [];
  const beacons = g.filter((s) => s.kind === 'checkpoint').map((s) => s.id);
  const upTo = beacons.indexOf('postBoss');
  return {
    ...newRaidSave(),
    abilities: newGameUnlocks(),
    openingSeen: true,
    checkpoint: 'hangar',
    hintsDone: RAID_HINTS.map((h) => h.id),
    stage01: {
      ...newStage01(),
      tutorialDone: true,
      zone: 'hangar',
      beacon: 'postBoss',
      beacons: beacons.slice(0, upTo + 1),
      clearedZones: g.filter((s) => s.kind === 'combatZone').map((s) => s.id),
      bossDefeated: true,
    },
  };
}

/** Where the save being replaced by a preset is kept (one copy, the latest). `wft.save.v1` is never touched. */
export const RAID_SAVE_BACKUP_KEY = 'wft.save.v2.backup';
