import type { KeyValueStorage } from '../config/Storage';
import { newGameUnlocks, parseUnlocks, type AbilityUnlocks } from './Abilities';

/** Save data (오프닝·튜토리얼 명세 8, 13). LocalStorage key `wft.save.v1`. */
export interface SaveData {
  version: 1;
  /** Where "이어하기" continues: the hideout tutorial or the 4th raid. */
  stage: 'hideout' | 'raid4';
  abilities: AbilityUnlocks;
  /** Tutorial step index to continue from (0 = the opening has not been played through). */
  tutorialStep: number;
  tutorialDone: boolean;
  /** Opening dialogue already seen (continuing skips it). */
  openingSeen: boolean;
}

export const SAVE_KEY = 'wft.save.v1';

export function newSave(): SaveData {
  return { version: 1, stage: 'hideout', abilities: newGameUnlocks(), tutorialStep: 0, tutorialDone: false, openingSeen: false };
}

export function loadSave(storage: KeyValueStorage): SaveData | null {
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Record<string, unknown>;
    if (d.version !== 1) return null;
    const step = typeof d.tutorialStep === 'number' && Number.isFinite(d.tutorialStep) ? Math.max(0, Math.floor(d.tutorialStep)) : 0;
    return {
      version: 1,
      stage: d.stage === 'raid4' ? 'raid4' : 'hideout',
      abilities: parseUnlocks(d.abilities),
      tutorialStep: step,
      tutorialDone: d.tutorialDone === true,
      openingSeen: d.openingSeen === true,
    };
  } catch {
    return null; // corrupt save: treated as none
  }
}

export function writeSave(storage: KeyValueStorage, s: SaveData): void {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); } catch { /* storage full / blocked: play goes on */ }
}

export function clearSave(storage: KeyValueStorage): void {
  try { storage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}
