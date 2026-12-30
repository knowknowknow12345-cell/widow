import { refillAbsorb } from '../config/AtAbilities';
import { unlockWeapon } from '../config/Weapons';
import { PLACE_IDS, PLACE_INFO, type PlaceId } from './MemoriesText';
import type { RaidSave } from './RaidSave';

/**
 * MEMORIES: one rest period = one place = one ability. A period is opened by the story (`RaidSave.resting`, see
 * `openNextPeriod`), one place is chosen for good, its recollection gives its ability once, and going back uses the
 * period up. The record of places outlives the periods: a place that gave its ability is not offered again, the others
 * are there the next time. The number of periods is not limited here; the story decides how many it opens.
 */
export interface MemoriesSave {
  /** How many periods were opened so far. */
  opened: number;
  /** The period running, or the last one. */
  period: string | null;
  state: 'none' | 'select' | 'visit' | 'done';
  /** The one place chosen in it. */
  place: PlaceId | null;
  /** The period is used up (she went back). */
  consumed: boolean;
  /** Periods that are over. */
  finished: string[];
  /** The record, over all periods: places visited to the end · recollections seen · abilities given. */
  visited: PlaceId[];
  recalled: PlaceId[];
  rewards: PlaceId[];
  /** Where the main story goes on afterwards, and whether she is back there. */
  returnTo: 'base';
  returned: boolean;
}

/** Name of the n-th period. */
export const periodId = (n: number): string => `rest${n}`;
export const FIRST_REST = periodId(1);

export const newMemories = (): MemoriesSave => ({ opened: 0, period: null, state: 'none', place: null, consumed: false, finished: [], visited: [], recalled: [], rewards: [], returnTo: 'base', returned: false });

const isPlace = (p: unknown): p is PlaceId => (PLACE_IDS as readonly unknown[]).includes(p);
const places = (v: unknown): PlaceId[] => (Array.isArray(v) ? PLACE_IDS.filter((p) => v.includes(p)) : []);
const texts = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);

/** Missing or broken fields read as the defaults; a state that cannot be is brought back to the choice. */
export function parseMemories(v: unknown): MemoriesSave {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  if (typeof d.opened === 'boolean') return fromTwoPlaces(d);
  const rewards = places(d.rewards), finished = texts(d.finished), period = typeof d.period === 'string' ? d.period : null;
  const place = isPlace(d.place) ? d.place : null;
  let state = (['none', 'select', 'visit', 'done'] as const).find((s) => s === d.state) ?? 'none';
  if (!period) state = 'none';
  else if (finished.includes(period)) state = 'done';
  else if (state === 'visit' && !place || state === 'done') state = 'select';
  return {
    opened: Math.max(finished.length + (state === 'select' || state === 'visit' ? 1 : 0), Number.isInteger(d.opened) ? d.opened as number : 0),
    period, state, place: state === 'visit' || state === 'done' ? place : null, consumed: state === 'done', finished,
    visited: places(d.visited), recalled: places(d.recalled), rewards, returnTo: 'base', returned: d.returned === true,
  };
}

/**
 * Saves of the first version (two places in one period). Nothing she has is taken away: each ability counts as one
 * period used, so a period in which one was already given is over.
 */
function fromTwoPlaces(d: Record<string, unknown>): MemoriesSave {
  const n = newMemories();
  if (!d.opened || typeof d.period !== 'string') return n;
  const rewards = places(d.rewards), chosen = Array.isArray(d.chosen) ? d.chosen.filter(isPlace) : [];
  const record = { visited: rewards, recalled: rewards, rewards };
  if (!rewards.length) return { ...n, ...record, opened: 1, period: FIRST_REST, state: d.state === 'visit' && chosen.length ? 'visit' : 'select', place: d.state === 'visit' ? chosen[0] ?? null : null };
  return { ...n, ...record, opened: rewards.length, period: periodId(rewards.length), state: 'done', place: rewards[rewards.length - 1], consumed: true, finished: rewards.map((_, i) => periodId(i + 1)), returned: d.returned === true };
}

export type PlaceState = 'open' | 'done' | 'locked';
/** On the choice screen: can be visited · gave its ability · not there yet. */
export function placeState(m: MemoriesSave, p: PlaceId, from = PLACE_INFO[p].from ?? 1): PlaceState { return m.rewards.includes(p) ? 'done' : m.opened < from ? 'locked' : 'open'; }
/** Places that can be chosen. */
export const openPlaces = (m: MemoriesSave): PlaceId[] => PLACE_IDS.filter((p) => placeState(m, p) === 'open');

/**
 * The story lets her rest (`s.resting`, set by the scene that ends in a rest): the next period opens. False: she is not
 * resting, one is running, or nothing is left to remember. It never follows the last one by itself, since going back
 * ends the rest; the next scene that sets `resting` opens the next one.
 */
export function openNextPeriod(s: RaidSave): boolean {
  const m = s.memories;
  if (!s.resting || m.state === 'select' || m.state === 'visit' || PLACE_IDS.every((p) => m.rewards.includes(p))) return false;
  const n = m.finished.length + 1;
  s.memories = { ...m, opened: n, period: periodId(n), state: 'select', place: null, consumed: false, returned: false };
  return true;
}

/** The choice is made, for good. */
export function confirmPlace(s: RaidSave, p: PlaceId): boolean {
  const m = s.memories;
  if (m.state !== 'select' || !openPlaces(m).includes(p)) return false;
  s.memories = { ...m, state: 'visit', place: p };
  return true;
}

/** Where she is, or goes next (null: nowhere). */
export const currentPlace = (m: MemoriesSave): PlaceId | null => (m.state === 'visit' ? m.place : null);

/** The recollection was seen: the ability is hers from now on, once. False: it was already. */
export function completeEvent(s: RaidSave, p: PlaceId): boolean {
  const m = s.memories;
  if (currentPlace(m) !== p || m.rewards.includes(p)) return false;
  const add = (l: PlaceId[]) => (l.includes(p) ? l : [...l, p]);
  s.memories = { ...m, visited: add(m.visited), recalled: add(m.recalled), rewards: [...m.rewards, p] };
  grant(s, p);
  return true;
}

function grant(s: RaidSave, p: PlaceId): void {
  switch (p) {
    case 'shooting_range': unlockWeapon(s.weapons, 'gun'); break;
    case 'breakwater': unlockWeapon(s.weapons, 'spear'); break;
    case 'mountain_observatory': s.abilities = { ...s.abilities, chargedSword: true }; break;
  }
}

/** She goes back (only after the recollection): the period is used up and the rest is over. */
export function leavePlace(s: RaidSave, p: PlaceId): boolean {
  const m = s.memories;
  if (currentPlace(m) !== p || !m.rewards.includes(p)) return false;
  s.memories = { ...m, state: 'done', consumed: true, finished: [...m.finished, m.period!] };
  s.resting = false;
  s.absorb = refillAbsorb(s.absorb);
  return true;
}
