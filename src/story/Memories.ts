import { unlockWeapon } from '../config/Weapons';
import { PLACE_IDS, type PlaceId } from './MemoriesText';
import type { RaidSave } from './RaidSave';

/**
 * MEMORIES: what a rest period has come to. A period is opened once, two places are chosen, visited in that order, and
 * each gives its ability when its recollection has been seen. `rewards` outlives the period: a place that gave its ability
 * is not offered again, one that was not chosen is there the next time (`openPeriod` with another id).
 */
export interface MemoriesSave {
  /** Was ever opened. */
  opened: boolean;
  /** The rest period running (or run last), and those that are over. */
  period: string | null;
  finished: string[];
  state: 'none' | 'select' | 'visit' | 'done';
  /** Chosen places in the order of the visits. */
  chosen: PlaceId[];
  /** Of these: recollection seen · left again. */
  events: PlaceId[];
  visited: PlaceId[];
  /** Places whose ability was given, ever. */
  rewards: PlaceId[];
  /** Where the main story goes on afterwards, and whether she is back there. */
  returnTo: 'base';
  returned: boolean;
}

export const FIRST_REST = 'rest1';
export const MAX_PLACES = 2;

export const newMemories = (): MemoriesSave => ({ opened: false, period: null, finished: [], state: 'none', chosen: [], events: [], visited: [], rewards: [], returnTo: 'base', returned: false });

const places = (v: unknown): PlaceId[] => (Array.isArray(v) ? PLACE_IDS.filter((p) => v.includes(p)) : []);

/** Missing or broken fields read as the defaults; a state that cannot be is brought back to the choice. */
export function parseMemories(v: unknown): MemoriesSave {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>, n = newMemories();
  const chosen = Array.isArray(d.chosen) ? [...new Set(d.chosen)].filter((p): p is PlaceId => (PLACE_IDS as readonly unknown[]).includes(p)).slice(0, MAX_PLACES) : [];
  const period = typeof d.period === 'string' ? d.period : null;
  let state = (['none', 'select', 'visit', 'done'] as const).find((s) => s === d.state) ?? 'none';
  if (!period) state = 'none';
  if (state === 'visit' && !chosen.length) state = 'select';
  return {
    ...n, opened: d.opened === true, period, state, chosen: state === 'select' ? [] : chosen,
    finished: Array.isArray(d.finished) ? d.finished.filter((x): x is string => typeof x === 'string') : [],
    events: places(d.events), visited: places(d.visited), rewards: places(d.rewards), returned: d.returned === true,
  };
}

/** Places that can be chosen: those that have not given their ability yet. */
export const openPlaces = (m: MemoriesSave): PlaceId[] => PLACE_IDS.filter((p) => !m.rewards.includes(p));
/** How many are to be chosen. */
export const placesToChoose = (m: MemoriesSave): number => Math.min(MAX_PLACES, openPlaces(m).length);

/** Opens a rest period; false: it is running, over, or there is nothing left to remember. */
export function openPeriod(s: RaidSave, id: string): boolean {
  const m = s.memories;
  if (m.state === 'select' || m.state === 'visit' || m.finished.includes(id) || !openPlaces(m).length) return false;
  s.memories = { ...m, opened: true, period: id, state: 'select', chosen: [], events: [], visited: [], returned: false };
  return true;
}

/** The choice is made, for good. */
export function confirmPlaces(s: RaidSave, list: readonly PlaceId[]): boolean {
  const m = s.memories, open = openPlaces(m);
  if (m.state !== 'select' || list.length !== placesToChoose(m) || new Set(list).size !== list.length || !list.every((p) => open.includes(p))) return false;
  s.memories = { ...m, state: 'visit', chosen: [...list] };
  return true;
}

/** Where she is, or goes next (null: nowhere). */
export const currentPlace = (m: MemoriesSave): PlaceId | null => (m.state === 'visit' ? m.chosen.find((p) => !m.visited.includes(p)) ?? null : null);

/** The recollection was seen: the ability is hers from now on, once. False: it was already. */
export function completeEvent(s: RaidSave, p: PlaceId): boolean {
  const m = s.memories;
  if (currentPlace(m) !== p || m.events.includes(p)) return false;
  const first = !m.rewards.includes(p);
  s.memories = { ...m, events: [...m.events, p], rewards: first ? [...m.rewards, p] : m.rewards };
  if (first) grant(s, p);
  return first;
}

function grant(s: RaidSave, p: PlaceId): void {
  switch (p) {
    case 'shooting_range': unlockWeapon(s.weapons, 'gun'); break;
    case 'breakwater': unlockWeapon(s.weapons, 'spear'); break;
    case 'mountain_observatory': s.abilities = { ...s.abilities, chargedSword: true }; break;
  }
}

/** She leaves a place (only after its recollection). After the last one the rest is over. */
export function leavePlace(s: RaidSave, p: PlaceId): boolean {
  const m = s.memories;
  if (currentPlace(m) !== p || !m.events.includes(p)) return false;
  const visited = [...m.visited, p], over = m.chosen.every((q) => visited.includes(q));
  s.memories = { ...m, visited, ...(over ? { state: 'done' as const, finished: [...m.finished, m.period!] } : {}) };
  if (over) s.resting = false;
  return true;
}
