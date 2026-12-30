/**
 * AT ABSORPTION: abilities taken over from strong ability users after their death. A new one is an entry here
 * (numbers, words, colours), its techniques in AttackData (`tech`), and its two pictures in the renderers.
 * They are no weapons, no AT parts and no abilities of MEMORIES: nothing is worn, no slot is used.
 */
export const ATTR_IDS = ['gravity', 'flame'] as const;
export type AttrId = (typeof ATTR_IDS)[number];

export interface AtAbility {
  id: AttrId;
  /** Attribute as it is written on gauges and cards. */
  name: string;
  techniqueEn: string;
  technique: string;
  control: string;
  /** Special AT: the most it holds, one use, and what is there when it is first taken in. */
  max: number;
  cost: number;
  start: number;
  /** dark · main · bright · core */
  colors: readonly [string, string, string, string];
  /** Card on taking it in (fixed text). */
  card: readonly string[];
  /** ESC → AT ABILITIES: in a fight / on the surroundings (fixed text). */
  combat: string;
  terrain: string;
}

export const AT_ABILITIES: Record<AttrId, AtAbility> = {
  gravity: {
    id: 'gravity', name: 'GRAVITY', techniqueEn: 'DESCENDING SLASH', technique: '내려꽂아 베기', control: '공중에서 ↓ + X',
    max: 100, cost: 20, start: 100,
    colors: ['#2a1250', '#8a4cff', '#c9a4ff', '#f6ecff'],
    card: ['중력의 힘을 이용하여 지면으로 내려꽂히며, 착지 시 주변의 중력을 증가시킨다.', '특수 AT를 소비한다.'],
    combat: '화면 전체의 중력을 증가시킨다.',
    terrain: '공중에 떠 있는 적을 추락시키고 특정 구조물을 붕괴시킬 수 있다.',
  },
  flame: {
    id: 'flame', name: 'FLAME', techniqueEn: 'BLAZING RISE', technique: '화염 올려베기', control: '지상에서 ↑ + X',
    max: 100, cost: 20, start: 100,
    colors: ['#5a1008', '#ff4a1e', '#ffb03a', '#fff4d0'],
    card: ['무기에 화염을 휘감아 위쪽으로 강하게 공격합니다.', '화염에 약한 적에게 강력한 피해를 주며, 열에 약한 장애물을 제거할 수 있습니다.', '특수 AT를 소비합니다.'],
    combat: '무기에 화염을 휘감아 위쪽으로 강하게 공격합니다.',
    terrain: '화염에 약한 적에게 강력한 피해를 주며, 열에 약한 장애물을 제거할 수 있습니다.',
  },
};

export const ABSORB_CARD = { title: 'AT ABSORPTION', sub: 'NEW TECHNIQUE ACQUIRED' } as const;

/** First lesson, shown where nothing can hurt her (fixed text). */
export const GRAVITY_LESSON = {
  title: 'GRAVITY TECHNIQUE',
  control: '공중에서 ↓ + X',
  lines: ['지면에 내려꽂히며 화면 전체의 중력을 증가시킵니다.', '공중에 떠 있는 적을 추락시키거나 특정 구조물에 영향을 줄 수 있습니다.', '특수 AT를 소비합니다.'],
} as const;

/** How an enemy takes an attribute, and what that does to the damage. */
export type Affinity = 'weak' | 'normal' | 'resist' | 'immune';
export const AFFINITY_MUL: Record<Affinity, number> = { weak: 2, normal: 1, resist: 0.5, immune: 0 };

/** What the gravity field does (seconds, shares). Bosses answer by their own rule (`EnemyDef.gravityBoss`). */
export const GRAVITY_FIELD = {
  /** Vertical speed of the plunge (px/s; an ordinary fall ends at Tuning.maxFallSpeed) and its short halt before it. */
  plunge: 1150, windup: 7,
  /** Share of her running speed left for steering while she plunges. */
  steer: 0,
  /** Flyers: pulled down at this speed, then kept on the floor. Without a floor they catch themselves after `airMax`. */
  pull: 900, grounded: 2, airMax: 0.9,
  /** Ground enemies: slower for this long. */
  slowTime: 1.6, slow: 0.45,
  /** Seconds the field shows. */
  show: 0.9,
  /** Reaches a little past the edge of the screen. */
  margin: 12,
} as const;

/** The save's part of it (RaidSave.absorb). */
export interface AbsorbSave {
  /** Special AT exists for her at all. */
  opened: boolean;
  owned: AttrId[];
  /** Special AT per owned ability, as it stood at the last checkpoint (or the last full charge). */
  gauge: Partial<Record<AttrId, number>>;
  /** Events played to the end. */
  events: AttrId[];
  /** Taken over from an older save: the ability still has to be shown to the player. */
  notice: AttrId[];
}

export const newAbsorb = (): AbsorbSave => ({ opened: false, owned: [], gauge: {}, events: [], notice: [] });
/** Everything (test map, unit tests). */
export const allAbsorbed = (): AbsorbSave => ({ opened: true, owned: [...ATTR_IDS], gauge: { gravity: 100, flame: 100 }, events: [...ATTR_IDS], notice: [] });

const ids = (v: unknown): AttrId[] => (Array.isArray(v) ? ATTR_IDS.filter((id) => v.includes(id)) : []);

/** Lenient; the three flags always agree: what was absorbed is owned, what is owned has a gauge. */
export function parseAbsorb(v: unknown): AbsorbSave {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const events = ids(d.events), owned = ATTR_IDS.filter((id) => events.includes(id) || ids(d.owned).includes(id));
  const g = (d.gauge && typeof d.gauge === 'object' ? d.gauge : {}) as Record<string, unknown>, gauge: AbsorbSave['gauge'] = {};
  for (const id of owned) { const n = g[id], m = AT_ABILITIES[id]; gauge[id] = typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(m.max, n)) : m.start; }
  return { opened: owned.length > 0, owned: [...owned], gauge, events: [...owned], notice: ids(d.notice).filter((id) => owned.includes(id)) };
}

/** Takes an ability in. Nothing happens a second time (no second gauge, no refill). */
export function absorb(s: AbsorbSave, id: AttrId, notice = false): AbsorbSave {
  if (s.owned.includes(id)) return s;
  return { opened: true, owned: [...s.owned, id], gauge: { ...s.gauge, [id]: AT_ABILITIES[id].start }, events: [...s.events, id], notice: notice ? [...s.notice, id] : s.notice };
}

/** Setting out, or a rest: every owned ability full again. */
export const refillAbsorb = (s: AbsorbSave): AbsorbSave => ({ ...s, gauge: Object.fromEntries(s.owned.map((id) => [id, AT_ABILITIES[id].max])) });
