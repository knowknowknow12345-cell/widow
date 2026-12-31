import { refillAbsorb } from '../config/AtAbilities';
import { stageTally, type AtPartsSave } from '../config/AtParts';
import type { RaidSave } from './RaidSave';

/**
 * 선택형 스테이지 (MISSION SELECT): the four routes the informant found. Data, the save of each stage and the rules.
 * The stage number is only a name: the stages can be done in any order. A new stage = `built: true` here and its
 * builder in `stages/RouteStages`; nothing else has to know the list.
 */
export const ROUTE_IDS = ['stage03', 'stage04', 'stage05', 'stage06'] as const;
export type RouteId = (typeof ROUTE_IDS)[number];

export interface RouteInfo {
  id: RouteId;
  /** 'STAGE 03' */
  code: string;
  /** 'MATERIAL ROUTE' */
  route: string;
  kind: string;
  name: string;
  /** Her colours on the screen: the line, the light, the ground. */
  color: string;
  soft: string;
  dark: string;
  /** The stage exists and can be entered. False: shown, never entered. */
  built: boolean;
  /** What is known before she goes · what she heard on the way in (shown once she has been there). */
  text: string;
  known?: string;
}

export const ROUTES: Readonly<Record<RouteId, RouteInfo>> = {
  stage03: {
    id: 'stage03', code: 'STAGE 03', route: 'MATERIAL ROUTE', kind: '물자', name: '중공업 제련 시설',
    color: '#ff8a3c', soft: '#ffd0a0', dark: '#4a2114', built: true,
    text: '표면적으로는 산업 폐기물 처리 및 금속 재활용을 담당하는 중공업 시설.',
    known: '실제로는 폐기된 AT 장비, 파괴된 전투 로봇, 실패한 실험체를 회수하여 새로운 AT 장비와 병기로 재가공하고 있다.',
  },
  stage04: { id: 'stage04', code: 'STAGE 04', route: 'RESEARCH ROUTE', kind: '연구', name: '지하 생명공학 연구소', color: '#3fd8a8', soft: '#b8ffe6', dark: '#103a34', built: true,
    text: '지하 깊은 곳에 있는 생명공학 연구소. 외부와의 연락이 끊긴 지 오래되었다.',
    known: '아포크라파의 지원으로 AT 에너지를 연구하던 시설. 지원이 끊긴 뒤에도 책임 연구원 장윤지와 연구원들이 연구를 계속해 왔다.' },
  // number, name and route only: what they are is not decided yet
  stage05: { id: 'stage05', code: 'STAGE 05', route: 'FUNDS ROUTE', kind: '자금', name: '불법 지하 카지노', color: '#f4c542', soft: '#fff0b0', dark: '#43300f', built: false, text: '' },
  stage06: { id: 'stage06', code: 'STAGE 06', route: 'PERSONNEL ROUTE', kind: '인력', name: '화물철도 차량기지', color: '#5a9cff', soft: '#c8deff', dark: '#142a52', built: false, text: '' },
};

export const isRouteId = (v: unknown): v is RouteId => (ROUTE_IDS as readonly unknown[]).includes(v);

/** What a selectable stage keeps. The parts and cores found there are in `RaidSave.atParts` (one record of everything she owns). */
export interface RouteProgress {
  /** She has been there. */
  entered: boolean;
  /** She is out on it: continuing goes on there. */
  active: boolean;
  zone: string;
  /** Last checkpoint touched (null: the way in), and all of them. */
  beacon: string | null;
  beacons: string[];
  levers: string[];
  /** What answered to an absorbed ability and stays changed (AttrObjects). */
  objects: string[];
  /** The final boss: her scene was watched (it can be skipped), she was beaten, and she is dead. */
  bossSeen: boolean;
  bossDefeated: boolean;
  bossDead: boolean;
  /** Scenes played through: they never play again by themselves. */
  seen: string[];
  /** Hints learned; in STAGE 04 the records she has read. */
  hints: string[];
  midBoss: boolean;
  /** She stood in front of the last door. Not a clear. */
  reachedEnd: boolean;
  /** Seconds played since she last set out from the way in. */
  time: number;
  /** Set by `clearRoute` only. */
  clear: boolean;
}

export interface RoutesSave {
  /** The informant's call after the first rest is over. */
  contacted: boolean;
  /** MISSION SELECT was opened. */
  opened: boolean;
  selected: RouteId;
  stages: Record<RouteId, RouteProgress>;
  /** Stages in the order they were cleared for the first time (each once). */
  cleared: RouteId[];
  /** The second rest was opened by the stages cleared. */
  secondRest: boolean;
}

export const newRouteProgress = (): RouteProgress => ({ entered: false, active: false, zone: '', beacon: null, beacons: [], levers: [], objects: [], bossSeen: false, bossDefeated: false, bossDead: false, seen: [], hints: [], midBoss: false, reachedEnd: false, time: 0, clear: false });
const each = (f: (id: RouteId) => RouteProgress): Record<RouteId, RouteProgress> => Object.fromEntries(ROUTE_IDS.map((id) => [id, f(id)])) as Record<RouteId, RouteProgress>;
export const newRoutes = (): RoutesSave => ({ contacted: false, opened: false, selected: 'stage03', stages: each(newRouteProgress), cleared: [], secondRest: false });

const texts = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
const object = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;

/** Missing or broken fields read as the defaults. A stage that does not exist is never active or cleared. */
export function parseRoutes(v: unknown): RoutesSave {
  const d = object(v), s = object(d.stages);
  const order = texts(d.cleared).filter(isRouteId).filter((id) => ROUTES[id].built);
  const stages = each((id) => {
    const p = object(s[id]), built = ROUTES[id].built;
    return {
      entered: built && p.entered === true, active: built && p.active === true,
      zone: typeof p.zone === 'string' ? p.zone : '', beacon: typeof p.beacon === 'string' ? p.beacon : null,
      beacons: texts(p.beacons), levers: texts(p.levers), objects: texts(p.objects), bossSeen: p.bossSeen === true, bossDefeated: p.bossDefeated === true, bossDead: p.bossDead === true, seen: texts(p.seen), hints: texts(p.hints),
      midBoss: p.midBoss === true, reachedEnd: p.reachedEnd === true, time: typeof p.time === 'number' && p.time > 0 && Number.isFinite(p.time) ? p.time : 0, clear: order.includes(id),
    };
  });
  return { contacted: d.contacted === true, opened: d.opened === true, selected: isRouteId(d.selected) ? d.selected : 'stage03', stages, cleared: order, secondRest: d.secondRest === true };
}

/** The first rest is over and he has not called yet. Also true for a save that came back before there was a call. */
export const contactDue = (s: RaidSave): boolean => !s.routes.contacted && s.memories.state === 'done' && s.memories.finished.length > 0;

/** Where she is out right now (null: nowhere). */
export const activeRoute = (r: RoutesSave): RouteId | null => ROUTE_IDS.find((id) => r.stages[id].active) ?? null;

/**
 * Setting out: from the beginning (`from` null) or from a checkpoint she has touched. False: the stage cannot be
 * entered. What she threw, saw and learned there stays.
 */
export function departRoute(s: RaidSave, id: RouteId, from: string | null = null): boolean {
  if (!ROUTES[id].built) return false;
  const p = s.routes.stages[id];
  for (const q of ROUTE_IDS) s.routes.stages[q].active = false;
  const beacon = from !== null && p.beacons.includes(from) ? from : null;
  s.routes.stages[id] = { ...p, entered: true, active: true, beacon, ...(beacon ? {} : { time: 0 }), ...(p.clear ? { bossDefeated: false, bossDead: false } : {}) }; // once cleared, its boss stands there again
  s.routes.selected = id;
  s.absorb = refillAbsorb(s.absorb);
  return true;
}

/** Back to the hideout with everything she has; the last checkpoint is kept. */
export function leaveRoute(s: RaidSave, id: RouteId): void { s.routes.stages[id].active = false; }

/** The stage is done: called where its final boss falls, and nowhere else. True: for the first time. */
export function clearRoute(s: RaidSave, id: RouteId): boolean {
  if (!ROUTES[id].built || s.routes.cleared.includes(id)) return false;
  s.routes.stages[id].clear = true;
  s.routes.cleared = [...s.routes.cleared, id];
  return true;
}

/** How many different stages were cleared. */
export const firstClears = (r: RoutesSave): number => r.cleared.length;
/** Different stages that open the second MEMORIES. */
export const SECOND_REST_CLEARS = 2;
export const secondRestDue = (r: RoutesSave): boolean => !r.secondRest && firstClears(r) >= SECOND_REST_CLEARS;

/**
 * The trigger of the second rest, on its own: the scene that will lead into it calls this (until there is one, the
 * hideout does). It opens nothing else; `Memories.openNextPeriod` does the rest, one place as always.
 */
export function openSecondRest(s: RaidSave): boolean {
  if (!secondRestDue(s.routes)) return false;
  s.routes.secondRest = true;
  s.resting = true;
  return true;
}

/** Hidden in every selectable stage (명세 15): three parts and one core. */
export const ROUTE_ITEMS = { parts: 3, cores: 1 } as const;

/** What she has of them, `[got, of]`. */
export function routeTally(parts: AtPartsSave, id: RouteId): { parts: [number, number]; cores: [number, number] } {
  return stageTally(parts, id) ?? { parts: [0, ROUTE_ITEMS.parts], cores: [0, ROUTE_ITEMS.cores] };
}
