/**
 * AT 파츠와 AT 코어 (AT 파츠 명세 2–14): data only. A part is owned for good, never used up, never owned
 * twice; what limits a loadout is its total cost against the AT capacity. Parts are put on and taken off at
 * the hideout's sofa and MISSION SELECT only (`story/Customize`), the effects live where the action they change lives and ask
 * `GameWorld.parts`. A new part = one entry here + its effect.
 */
export const PART_IDS = ['scanner', 'deflector', 'ricochet', 'refresh', 'repeater', 'reverse', 'release', 'gill', 'absorber', 'accelerator', 'recycler', 'phantom', 'carapace', 'superconductor'] as const;
export type PartId = (typeof PART_IDS)[number];
/** Parts whose effect works right now. */
export type Loadout = ReadonlySet<PartId>;

export interface PartInfo {
  id: PartId;
  /** 'DEFLECTOR' */
  code: string;
  name: string;
  cost: number;
  /** Where it comes from (parts whose description the user wrote with one). */
  origin?: string;
  /** One sentence: the acquired card and the menu. */
  effect: string;
  /** When it works. */
  condition: string;
  /** What it does not do. */
  caution: string;
}

export const PARTS: Readonly<Record<PartId, PartInfo>> = {
  scanner: {
    id: 'scanner', code: 'SCANNER', name: '스캐너', cost: 1,
    effect: '주변에 미획득 AT 파츠 또는 AT 코어가 존재하면 탐지 신호음을 발생시킨다.',
    condition: '가까워질수록 신호음 간격이 짧아진다. 벽 너머에 있는 것도 감지한다.',
    caution: '정확한 위치는 알려 주지 않는다.',
  },
  deflector: {
    id: 'deflector', code: 'DEFLECTOR', name: '디플렉터', cost: 3,
    effect: '검격으로 일반 적 탄환을 제거할 수 있다.',
    condition: '검의 공격 판정이 탄환에 닿았을 때. 와이어 회전 베기에도 적용된다.',
    caution: '폭탄의 폭발과 특수 공격은 제거할 수 없다.',
  },
  ricochet: {
    id: 'ricochet', code: 'RICOCHET', name: '리코셰', cost: 2,
    effect: '실 바늘이 벽에 닿으면 한 번 반사된다.',
    condition: '고정된 지형에 닿았을 때. 피해량은 그대로다.',
    caution: '두 번째로 지형에 닿으면 사라진다.',
  },
  refresh: {
    id: 'refresh', code: 'REFRESH', name: '리프레시', cost: 3,
    effect: '와이어 연결에 성공하면 공중 대시 횟수가 초기화된다.',
    condition: '벽, 천장, 컨테이너, 적에게 와이어가 연결된 순간.',
    caution: '와이어 쿨타임은 초기화하지 않는다.',
  },
  repeater: {
    id: 'repeater', code: 'REPEATER', name: '리피터', cost: 2,
    effect: '와이어 공격으로 적을 처치하면 와이어 쿨타임이 즉시 초기화된다.',
    condition: '적에게 와이어로 접근한 뒤의 회전 베기로 처치했을 때.',
    caution: '일반 검격이나 실 바늘로 처치하면 발동하지 않는다.',
  },
  reverse: {
    id: 'reverse', code: 'REVERSE', name: '리버스', cost: 1,
    effect: '대시 도중 반대 방향으로 전환할 수 있다.',
    condition: 'C를 누르고 있는 지상 대시와 공중 대시 도중 반대 방향키를 눌렀을 때. 횟수 제한은 없다.',
    caution: '대시의 최대 시간과 거리는 늘어나지 않는다. 무적 효과도 없다.',
  },
  release: {
    id: 'release', code: 'RELEASE', name: '릴리스', cost: 2,
    effect: '와이어로 이동하는 도중 Z 점프 또는 C 대시로 연결을 해제할 수 있다.',
    condition: '와이어로 이동하는 동안. 점프 해제는 착지하거나 벽에 붙기 전까지 한 번.',
    caution: '공중 대시가 남아 있지 않으면 대시로 해제할 수 없다.',
  },
  gill: {
    id: 'gill', code: 'GILL', name: '길', cost: 3,
    effect: '수중에서 공기량이 감소하지 않는다.',
    condition: '머리가 물에 잠겨 있는 동안.',
    caution: '해류, 수중 가시, 압사는 막아 주지 않는다. 이동 속도도 그대로다.',
  },
  // STAGE 03 (명세 13). The descriptions are the user's; the costs are not given there: first values, to be confirmed.
  absorber: {
    id: 'absorber', code: 'IMPACT ABSORBER', name: '충격 완충기', cost: 3,
    origin: '산업용 로봇에 사용되던 충격 흡수 장치를 개량한 AT 파츠.',
    effect: '피격 시 발생하는 넉백을 무효화한다.',
    condition: '적이나 함정의 공격에 맞았을 때.',
    caution: '받는 피해량과 피격 경직은 그대로다. 컨베이어에는 밀려나고, 즉사는 막지 못한다.',
  },
  accelerator: {
    id: 'accelerator', code: 'ACCELERATION MODULE', name: '가속 모듈', cost: 2,
    origin: '고속 폐기물 운반 로봇에 사용되던 가속 장치.',
    effect: '지상 및 공중 대시 속도를 증가시킨다. 공중 대시의 최대 이동 거리는 증가하지 않는다.',
    condition: 'C를 누르고 있는 지상 대시와 공중 대시.',
    caution: '걷기, 점프, 와이어의 속도는 그대로다.',
  },
  recycler: {
    id: 'recycler', code: 'AT RECYCLING CIRCUIT', name: 'AT 재순환 회로', cost: 2,
    origin: '폐기된 AT 장비에 남아 있는 에너지를 회수하기 위해 제작된 재순환 회로.',
    effect: '적을 처치했을 때 HP 및 특수 AT 회복 아이템이 드롭될 확률이 증가한다.',
    condition: '일반 적을 처치했을 때. 처치한 방법은 가리지 않는다.',
    caution: '회복량은 늘어나지 않는다. 보스에게는 적용되지 않는다.',
  },
  // STAGE 04 (명세 32–35): costs and effects are the user's
  phantom: {
    id: 'phantom', code: 'PHANTOM', name: '팬텀', cost: 4,
    effect: '대시하는 동안 일반적인 적의 공격에 대해 무적 상태가 된다.',
    condition: '지상 대시와 공중 대시가 이어지는 동안. 대시가 끝나는 순간 무적도 끝난다.',
    caution: '즉사 가시, 용암, 낙사, 압사는 막지 못한다. 대시의 시간과 거리는 그대로다.',
  },
  carapace: {
    id: 'carapace', code: 'CARAPACE', name: '등딱지', cost: 4,
    effect: '등 뒤에 AT 에너지 방패막을 형성하여 후방에서 들어오는 모든 일반 공격을 무효화한다.',
    condition: '바라보는 방향의 반대쪽에서 공격이 들어왔을 때. 횟수 제한은 없다.',
    caution: '정면과 위아래에서 들어오는 공격, 사방으로 퍼지는 폭발, 즉사 지형은 막지 못한다.',
  },
  superconductor: {
    id: 'superconductor', code: 'AT SUPERCONDUCTOR', name: 'AT 초전도', cost: 3,
    effect: '모든 특수 AT 테크닉의 특수 AT 게이지 소비량을 50% 감소시킨다.',
    condition: '특수 AT 게이지를 소비하는 테크닉을 사용할 때.',
    caution: '피해량과 범위, 특수 AT의 최대량과 회복량은 그대로다.',
  },
};

/** 가속 모듈: speed of ground and air dashes. */
export const DASH_BOOST = 1.15;
/** AT 초전도: share of the special AT a technique still takes. */
export const SPECIAL_COST = 0.5;

export const isPartId = (v: unknown): v is PartId => typeof v === 'string' && (PART_IDS as readonly string[]).includes(v);

/** AT capacity before any core, and what one core adds for good. */
export const AT_CAPACITY_START = 6;
export const AT_CORE_ID = /^core_[a-z0-9_]+$/;
/** A thing lying in a stage: a part, or a core (`core_<stage>`). */
export type AtItemId = PartId | `core_${string}`;
export const isCoreId = (v: unknown): v is `core_${string}` => typeof v === 'string' && AT_CORE_ID.test(v);

/** What is hidden in a stage (명세 41). The scanner is a story reward: it belongs to no stage. */
export const STAGE_AT_ITEMS: Readonly<Record<string, readonly AtItemId[]>> = {
  stage02: ['reverse', 'deflector', 'refresh', 'release', 'gill', 'repeater', 'ricochet', 'core_cheonhang'],
  stage03: ['absorber', 'accelerator', 'recycler', 'core_foundry'],
  stage04: ['phantom', 'carapace', 'superconductor', 'core_biolab'],
};
const CORES: ReadonlySet<string> = new Set(Object.values(STAGE_AT_ITEMS).flat().filter(isCoreId));

/** Save data of the parts (명세 57). */
export interface AtPartsSave {
  owned: PartId[];
  equipped: PartId[];
  /** Cores picked up; each counts once. */
  cores: string[];
  /** Maximum capacity: always start + cores (recomputed when a save is read, so it can never run away). */
  capacity: number;
  /** The informant gave her the scanner (or it was handed in later, to a save from before the parts). */
  scannerGiven: boolean;
  /** The first visit to the sofa was played through. */
  tutorialDone: boolean;
}

export const newAtParts = (): AtPartsSave => ({ owned: [], equipped: [], cores: [], capacity: AT_CAPACITY_START, scannerGiven: false, tutorialDone: false });

export const partsCost = (ids: Iterable<PartId>): number => { let n = 0; for (const id of ids) n += PARTS[id].cost; return n; };

/** Parts that took the place of another one: a save that has the old id has the new part (same cost, same item in the stage). */
const REPLACED: Readonly<Record<string, PartId>> = { steel_grip: 'reverse' };

/** Reads the parts of a save leniently: unknown ids go, nothing is there twice, a loadout never exceeds the capacity. */
export function parseAtParts(v: unknown): AtPartsSave {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const list = (x: unknown): unknown[] => (Array.isArray(x) ? [...new Set(x)] : []);
  const parts = (x: unknown): PartId[] => list(list(x).map((id) => (typeof id === 'string' && Object.hasOwn(REPLACED, id) ? REPLACED[id] : id))).filter(isPartId);
  const owned = parts(d.owned), cores = list(d.cores).filter((c): c is string => typeof c === 'string' && CORES.has(c));
  const capacity = AT_CAPACITY_START + cores.length, equipped: PartId[] = [];
  for (const id of parts(d.equipped)) if (owned.includes(id) && partsCost([...equipped, id]) <= capacity) equipped.push(id);
  return { owned, equipped, cores, capacity, scannerGiven: d.scannerGiven === true || owned.includes('scanner'), tutorialDone: d.tutorialDone === true };
}

/** Takes an item for good. False: it was hers already. Never puts a part on. */
export function acquire(s: AtPartsSave, id: AtItemId): boolean {
  if (isCoreId(id)) {
    if (s.cores.includes(id)) return false;
    s.cores = [...s.cores, id];
    s.capacity = AT_CAPACITY_START + s.cores.length;
    return true;
  }
  if (s.owned.includes(id)) return false;
  s.owned = [...s.owned, id];
  if (id === 'scanner') s.scannerGiven = true;
  return true;
}

export const hasItem = (s: AtPartsSave, id: AtItemId): boolean => (isCoreId(id) ? s.cores.includes(id) : s.owned.includes(id));

/** Puts an owned part on, or takes it off. 'full': the capacity does not allow it (nothing changes). */
export function togglePart(s: AtPartsSave, id: PartId): 'on' | 'off' | 'full' | 'none' {
  if (!s.owned.includes(id)) return 'none';
  if (s.equipped.includes(id)) { s.equipped = s.equipped.filter((q) => q !== id); return 'off'; }
  if (partsCost(s.equipped) + PARTS[id].cost > s.capacity) return 'full';
  s.equipped = [...s.equipped, id];
  return 'on';
}

/** Found so far in a stage (the mission's details). */
export function stageTally(s: AtPartsSave, stage: string): { parts: [number, number]; cores: [number, number] } | null {
  const all = STAGE_AT_ITEMS[stage];
  if (!all) return null;
  const parts = all.filter((i) => !isCoreId(i)), cores = all.filter(isCoreId);
  return { parts: [parts.filter((i) => hasItem(s, i)).length, parts.length], cores: [cores.filter((i) => hasItem(s, i)).length, cores.length] };
}

/**
 * The development map and the unit tests work without a save: there the wire keeps both of the things it
 * always did in the sandbox (give the air dash back, let go with Z / C). The real stages set the loadout of
 * the save.
 */
export const SANDBOX_PARTS: Loadout = new Set<PartId>(['refresh', 'release']);

/** Scanner (명세 6): range in px, and seconds between two pings right at the item / at the edge of the range. */
export const SCANNER = { range: 620, near: 0.16, far: 1.5, blink: 0.18 } as const;
