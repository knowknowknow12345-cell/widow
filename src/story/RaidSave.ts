import { absorb, newAbsorb, parseAbsorb, refillAbsorb, type AbsorbSave } from '../config/AtAbilities';
import { newAtParts, parseAtParts, type AtPartsSave } from '../config/AtParts';
import { newWeapons, parseWeapons, type WeaponsSave } from '../config/Weapons';
import { newMemories, parseMemories, type MemoriesSave } from './Memories';
import { newRoutes, parseRoutes, type RoutesSave } from './Routes';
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
  /** STAGE 01 (승사전자) progress. Saves from before STAGE 01 load with the defaults (no wipe). */
  stage01: Stage01Progress;
  /**
   * INTERLUDE 01 (형사·정보상 막간) progress. Starts only after STAGE 01 clear. Saves from before the
   * interlude load as 'none' (no wipe). Only ever goes forward.
   */
  interlude01: Interlude01State;
  interlude02: Interlude02State;
  /**
   * 휴식 기간: she waits for the informant's findings. A scene that ends in a rest sets it: the next period of MEMORIES opens at the
   * hideout, and going back from its place clears it.
   */
  resting: boolean;
  /** Home base (아지트). Once INTERLUDE 01 is done the game continues here between missions. Missing in older saves: the defaults. */
  hideout: HideoutProgress;
  /** STAGE 02 (천항그룹) progress. Missing in older saves: the defaults (not started). */
  stage02: Stage02Progress;
  /** AT parts and cores (missing in older saves: none; the scanner is handed in at the next visit to the hideout). */
  atParts: AtPartsSave;
  /** Abilities taken over from dead ability users (missing in older saves: see `absorbOf`). */
  absorb: AbsorbSave;
  /** Weapons she owns and wears (missing in older saves: sword and needle, as she had them). */
  weapons: WeaponsSave;
  /** MEMORIES of the rest periods (missing in older saves: not opened yet). */
  memories: MemoriesSave;
  /** The selectable stages (missing in older saves: the informant has not called yet). */
  routes: RoutesSave;
  /** Started from this section of the menu (null: the player's own progress). */
  section: string | null;
}

export interface HideoutProgress {
  /** Widow has been back at the base since the interlude. */
  entered: boolean;
  /** Widow's line on the first arrival was heard (since the AT parts: the one about the thing she was given). */
  arrivalSeen: boolean;
  /** Her line after the first visit to the sofa was heard: ready to go. */
  readySeen: boolean;
  /** The mission screen was opened once (the guide to the case board never comes back). */
  missionTutorialDone: boolean;
  /** Mission last started from the case board (null: none yet). What can be started is derived: `missionList`. */
  departReady: string | null;
}

export const newHideout = (): HideoutProgress => ({ entered: false, arrivalSeen: false, readySeen: false, missionTutorialDone: false, departReady: null });

export function parseHideout(v: unknown): HideoutProgress {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return { entered: d.entered === true, arrivalSeen: d.arrivalSeen === true, readySeen: d.readySeen === true, missionTutorialDone: d.missionTutorialDone === true, departReady: typeof d.departReady === 'string' ? d.departReady : null };
}

/** STAGE 02 progress (명세 42, 43). The wire itself is an ability (`RaidSave.abilities`), kept for every later stage. */
export interface Stage02Progress {
  /** She is out on this mission: continuing goes on here. False: at the hideout. */
  active: boolean;
  /** Area she was last in (menu note). */
  zone: string;
  /** Last checkpoint touched (null: the way in), and all of them. */
  beacon: string | null;
  beacons: string[];
  /** Control devices thrown (what they opened, dropped or drained stays so) and containers down for good. */
  levers: string[];
  dropped: string[];
  /** Cargo papers read. */
  records: string[];
  /** The wire event was played: it never plays again, whatever happens afterwards. */
  wireEvent: boolean;
  /** Lessons and control hints learned. */
  hints: string[];
  /** She stood at the last door. Not a clear: the end of the stage does not exist yet (명세 37). */
  reachedEnd: boolean;
  /** The opening on the quay was played (or she was past it before there was one): it never plays again. */
  openingSeen: boolean;
  /** Boss of the stage: his scene was watched to the end (it can be skipped from then on), and he was beaten. */
  bossIntroSeen: boolean;
  bossDefeated: boolean;
  /** What follows him (클리어 후 시나리오 명세 49): he is dead · the clerk was questioned · the clerk is dead. */
  victorExecuted: boolean;
  clerkQuestioned: boolean;
  clerkDead: boolean;
  /** Trade files read at the office computer; all of them taken along; the stage is cleared. */
  files: string[];
  filesSecured: boolean;
  stageClear: boolean;
}

export const newStage02 = (): Stage02Progress => ({ active: false, zone: '', beacon: null, beacons: [], levers: [], dropped: [], records: [], wireEvent: false, hints: [], reachedEnd: false, openingSeen: false, bossIntroSeen: false, bossDefeated: false, victorExecuted: false, clerkQuestioned: false, clerkDead: false, files: [], filesSecured: false, stageClear: false });

/** Missing / wrong fields read as the defaults. */
export function parseStage02(v: unknown): Stage02Progress {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return {
    active: d.active === true,
    zone: typeof d.zone === 'string' ? d.zone : '',
    beacon: typeof d.beacon === 'string' ? d.beacon : null,
    beacons: strings(d.beacons), levers: strings(d.levers), dropped: strings(d.dropped), records: strings(d.records),
    wireEvent: d.wireEvent === true,
    hints: strings(d.hints),
    reachedEnd: d.reachedEnd === true,
    // out on the mission before there was an opening: nothing is played in the middle of it
    openingSeen: d.openingSeen === true || (d.openingSeen === undefined && (d.active === true)),
    bossIntroSeen: d.bossIntroSeen === true,
    bossDefeated: d.bossDefeated === true,
    victorExecuted: d.victorExecuted === true,
    clerkQuestioned: d.clerkQuestioned === true,
    clerkDead: d.clerkDead === true,
    files: strings(d.files),
    filesSecured: d.filesSecured === true,
    stageClear: d.stageClear === true,
  };
}

/** Where she goes on when Victor is beaten but the stage is not cleared (also saves from before there was more). */
export const AFTER_BOSS_BEACON = 'bossGate';

/**
 * Setting out from the hideout: the stage from its beginning. What she learned and read stays with her. With
 * Victor beaten and the stage not cleared she goes straight back to where the story stands (명세 50).
 */
export function departStage02(s: RaidSave): RaidSave {
  const { records, wireEvent, hints, reachedEnd, openingSeen, bossIntroSeen, bossDefeated, victorExecuted, clerkQuestioned, clerkDead, files, filesSecured, stageClear } = s.stage02;
  const on = bossDefeated && !stageClear ? { beacon: AFTER_BOSS_BEACON, beacons: [AFTER_BOSS_BEACON] } : {};
  return { ...s, absorb: refillAbsorb(s.absorb), stage02: { ...newStage02(), ...on, active: true, records, wireEvent, hints, reachedEnd, openingSeen, bossIntroSeen, bossDefeated, victorExecuted, clerkQuestioned, clerkDead, files, filesSecured, stageClear } };
}

/**
 * INTERLUDE 01 states (막간 명세 저장): not entered → detective scene (office / hallway) → informant scene
 * (bar) → complete → STAGE 02 ready (Widow is at the home base).
 */
export type Interlude01State = 'none' | 'detective' | 'informant' | 'complete' | 'stage02Ready';
export const INTERLUDE01_ORDER: readonly Interlude01State[] = ['none', 'detective', 'informant', 'complete', 'stage02Ready'];

/** Unknown / missing values read as 'none'. */
export function parseInterlude01(v: unknown): Interlude01State {
  return typeof v === 'string' && (INTERLUDE01_ORDER as readonly string[]).includes(v) ? (v as Interlude01State) : 'none';
}

/** The interlude was played through (the next start is the home base). */
export const interlude01Done = (s: Interlude01State): boolean => s === 'complete' || s === 'stage02Ready';

/** Moves the state forward only (a later state never goes back). */
export function advanceInterlude01(from: Interlude01State, to: Interlude01State): Interlude01State {
  return INTERLUDE01_ORDER.indexOf(to) > INTERLUDE01_ORDER.indexOf(from) ? to : from;
}

/**
 * INTERLUDE 02 states (클리어 후 시나리오 명세 49), forward only: at the bar → the routes are given to the
 * informant to look into → she fainted → the dream was seen → the hospital → complete.
 */
export type Interlude02State = 'none' | 'bar' | 'requested' | 'fainted' | 'dreamt' | 'complete';
export const INTERLUDE02_ORDER: readonly Interlude02State[] = ['none', 'bar', 'requested', 'fainted', 'dreamt', 'complete'];
export const parseInterlude02 = (v: unknown): Interlude02State => (typeof v === 'string' && (INTERLUDE02_ORDER as readonly string[]).includes(v) ? (v as Interlude02State) : 'none');
export const interlude02Done = (s: Interlude02State): boolean => s === 'complete';
export const advanceInterlude02 = (from: Interlude02State, to: Interlude02State): Interlude02State => (INTERLUDE02_ORDER.indexOf(to) > INTERLUDE02_ORDER.indexOf(from) ? to : from);

/** STAGE 01 progress (명세 22). Every flag only ever goes forward, so no event can play twice. */
export interface Stage01Progress {
  /** The guard-area tutorial was passed (the player entered the office). */
  tutorialDone: boolean;
  /** Zone the player was last in (display / dev). */
  zone: string;
  /** Last checkpoint beacon touched (null: the lab-zone checkpoint in `checkpoint` is used). */
  beacon: string | null;
  /** Every beacon touched so far. */
  beacons: string[];
  /** Combat zones cleared (their enemies never return). */
  clearedZones: string[];
  bossDefeated: boolean;
  chiefDead: boolean;
  /** Data-room terminals read. */
  terminals: string[];
  investigationDone: boolean;
  stageClear: boolean;
}

export function newStage01(): Stage01Progress {
  return { tutorialDone: false, zone: '', beacon: null, beacons: [], clearedZones: [], bossDefeated: false, chiefDead: false, terminals: [], investigationDone: false, stageClear: false };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/** Reads STAGE 01 progress leniently: missing / wrong fields fall back to the defaults. */
export function parseStage01(v: unknown): Stage01Progress {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const n = newStage01();
  return {
    tutorialDone: d.tutorialDone === true,
    zone: typeof d.zone === 'string' ? d.zone : n.zone,
    beacon: typeof d.beacon === 'string' ? d.beacon : null,
    beacons: strings(d.beacons),
    clearedZones: strings(d.clearedZones),
    bossDefeated: d.bossDefeated === true,
    chiefDead: d.chiefDead === true,
    terminals: strings(d.terminals),
    investigationDone: d.investigationDone === true,
    stageClear: d.stageClear === true,
  };
}

export const RAID_SAVE_KEY = 'wft.save.v2';
/** The hideout-era save key (kept as is). */
export const LEGACY_SAVE_KEY = 'wft.save.v1';

export function newRaidSave(): RaidSave {
  return { version: 2, stage: 'raid4', abilities: newGameUnlocks(), openingSeen: false, checkpoint: 'lab', hintsDone: [], stage01: newStage01(), interlude01: 'none', interlude02: 'none', resting: false, hideout: newHideout(), stage02: newStage02(), atParts: newAtParts(), absorb: newAbsorb(), weapons: newWeapons(), memories: newMemories(), routes: newRoutes(), section: null };
}

/**
 * STAGE 02 cleared before there was anything to absorb: gravity is hers all the same (`notice`: she is shown it at the
 * next quiet moment). With the stage still open the scene itself is played on going back to it.
 */
export function absorbOf(v: unknown, s2: Stage02Progress): AbsorbSave {
  const a = parseAbsorb(v);
  return s2.stageClear ? absorb(a, 'gravity', true) : a;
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
      hintsDone: strings(d.hintsDone),
      stage01: parseStage01(d.stage01), // absent in pre-STAGE 01 saves: defaults (migration)
      interlude01: parseInterlude01(d.interlude01), // absent in pre-interlude saves: 'none'
      interlude02: parseInterlude02(d.interlude02), // absent before STAGE 02 had an end
      // a save of the first MEMORIES (two places at once) that already has an ability: its rest is over
      resting: d.resting === true && !(typeof (d.memories as { opened?: unknown } | undefined)?.opened === 'boolean' && parseMemories(d.memories).state === 'done'),
      hideout: parseHideout(d.hideout), // absent before the home base
      stage02: parseStage02(d.stage02), // absent before STAGE 02
      atParts: parseAtParts(d.atParts), // absent before the AT parts
      absorb: absorbOf(d.absorb, parseStage02(d.stage02)),
      weapons: parseWeapons(d.weapons), // absent before the weapon slots
      memories: parseMemories(d.memories),
      routes: parseRoutes(d.routes), // absent before the selectable stages
      section: typeof d.section === 'string' ? d.section : null,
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
