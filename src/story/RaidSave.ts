import type { KeyValueStorage } from '../config/Storage';
import { newGameUnlocks, parseUnlocks, type AbilityUnlocks } from './Abilities';

/**
 * Save data of the real game since the opening rework (오프닝 전면 개편 25): the 4th raid.
 * LocalStorage key `wft.save.v2`. The hideout-era save (`wft.save.v1`, SaveData.ts) is a separate key:
 * it is never read for a new game, never deleted and never overwritten (명세 25: 기존 저장 데이터를
 * 사용자 동의 없이 일괄 삭제하지 않는다).
 */
export interface RaidSave {
  version: 2;
  stage: 'raid4';
  abilities: AbilityUnlocks;
  /** Opening cutscene played through (continuing never repeats it; the doctor stays down, the window broken). */
  openingSeen: boolean;
  /** Last checkpoint = zone id of the lab stage. */
  checkpoint: string;
  /** Tutorial hints already done (or passed). */
  hintsDone: string[];
}

export const RAID_SAVE_KEY = 'wft.save.v2';
/** The hideout-era save key (kept as is). */
export const LEGACY_SAVE_KEY = 'wft.save.v1';

export function newRaidSave(): RaidSave {
  return { version: 2, stage: 'raid4', abilities: newGameUnlocks(), openingSeen: false, checkpoint: 'lab', hintsDone: [] };
}

export function loadRaidSave(storage: KeyValueStorage): RaidSave | null {
  try {
    const raw = storage.getItem(RAID_SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Record<string, unknown>;
    if (d.version !== 2) return null;
    return {
      version: 2,
      stage: 'raid4',
      abilities: parseUnlocks(d.abilities),
      openingSeen: d.openingSeen === true,
      checkpoint: typeof d.checkpoint === 'string' ? d.checkpoint : 'lab',
      hintsDone: Array.isArray(d.hintsDone) ? d.hintsDone.filter((x): x is string => typeof x === 'string') : [],
    };
  } catch {
    return null; // corrupt: treated as none (and left in place)
  }
}

export function writeRaidSave(storage: KeyValueStorage, s: RaidSave): void {
  try { storage.setItem(RAID_SAVE_KEY, JSON.stringify(s)); } catch { /* storage full / blocked: play goes on */ }
}

/** A hideout-era save exists (only reported in the menu; never loaded or removed). */
export function hasLegacySave(storage: KeyValueStorage): boolean {
  try { return !!storage.getItem(LEGACY_SAVE_KEY); } catch { return false; }
}
