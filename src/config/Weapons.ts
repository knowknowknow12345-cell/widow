import { ATTACKS, WEAPON_LABELS, WEAPON_MOVES, buildDashAttack, type AttackData, type WeaponId } from '../combat/AttackData';
import type { DashAttackTuning } from '../combat/AttackData';

/**
 * WEAPONS (무기 장착 시스템): she wears one melee and one ranged weapon; the bind bomb is an auxiliary weapon
 * outside both slots. A / S go round melee → ranged → bomb, X uses the one in hand: no new key.
 *
 * A new weapon = its attacks and `WEAPON_MOVES` entry (AttackData), one entry here, and its sprite in
 * `rendering/HeldWeapons`. The controller, the menu and the save read these tables.
 */
export const MELEE_IDS = ['sword', 'spear'] as const;
export const RANGED_IDS = ['needle', 'gun'] as const;
export type MeleeId = (typeof MELEE_IDS)[number];
export type RangedId = (typeof RANGED_IDS)[number];
export type SlotId = 'melee' | 'ranged';

export interface WeaponInfo {
  id: WeaponId;
  slot: SlotId | 'aux';
  name: string;
  /** 'THREAD SWORD' */
  code: string;
  text: string;
  /** Attack traits, one short line each. */
  traits: readonly string[];
  /** Techniques: ground, air, dash, charge (the charge line shows only what the weapon does with it). */
  techniques: { ground: string; air: string; dash: string; charge: string | null };
}

export const WEAPON_INFO: Readonly<Record<WeaponId, WeaponInfo>> = {
  sword: {
    id: 'sword', slot: 'melee', name: WEAPON_LABELS.sword, code: 'THREAD SWORD',
    text: '실을 엮어 만든 검. 넓은 범위를 베며 몰아붙인다.',
    traits: ['범위 보통 · 높이 넓음', '콤보 피해 높음'],
    techniques: { ground: '3연격', air: '회전 베기', dash: '내려베기', charge: '차지 베기' },
  },
  spear: {
    id: 'spear', slot: 'melee', name: WEAPON_LABELS.spear, code: 'THREAD SPEAR',
    text: '실을 길게 뻗어 굳힌 창. 거리를 두고 찌른다.',
    traits: ['범위 김 · 높이 좁음', '콤보 피해 낮음'],
    techniques: { ground: '2연격', air: '공중 찌르기', dash: '대시 찌르기', charge: '차지 찌르기' },
  },
  needle: {
    id: 'needle', slot: 'ranged', name: WEAPON_LABELS.needle, code: 'THREAD NEEDLE',
    text: '실로 만든 바늘. 여덟 방향으로 던진다.',
    traits: ['날아가는 투사체', '연속 발사'],
    techniques: { ground: '투척', air: '공중 투척', dash: '두 발 투척', charge: '차지 투척' },
  },
  gun: {
    id: 'gun', slot: 'ranged', name: WEAPON_LABELS.gun, code: 'THREAD GUN',
    text: '실을 엮어 만든 권총. 쏘는 순간 앞쪽에 닿는다.',
    traits: ['즉발 직선 공격', '발사 간격 있음'],
    techniques: { ground: '사격', air: '공중 사격', dash: '대시 사격', charge: null },
  },
  bind: {
    id: 'bind', slot: 'aux', name: WEAPON_LABELS.bind, code: 'BIND BOMB',
    text: '실 뭉치를 던져 적을 묶는다.',
    traits: ['포물선 투척', '구속'],
    techniques: { ground: '투척', air: '공중 투척', dash: '대시 투척', charge: null },
  },
};

export const slotOf = (id: WeaponId): SlotId | 'aux' => WEAPON_INFO[id].slot;

/** What she owns and wears. Lives in the save (`RaidSave.weapons`) and, the same object, in the combat controller. */
export interface WeaponsSave {
  melee: MeleeId[];
  ranged: RangedId[];
  equipped: { melee: MeleeId; ranged: RangedId };
}

/** The first weapons: sword and needle, always hers. */
export const newWeapons = (): WeaponsSave => ({ melee: ['sword'], ranged: ['needle'], equipped: { melee: 'sword', ranged: 'needle' } });
/** Development map and unit tests: everything unlocked, the usual two in hand. */
export const allWeapons = (): WeaponsSave => ({ melee: [...MELEE_IDS], ranged: [...RANGED_IDS], equipped: { melee: 'sword', ranged: 'needle' } });

/** Reads leniently: unknown ids go, the first weapons are always there, nothing locked is ever equipped. */
export function parseWeapons(v: unknown): WeaponsSave {
  const d = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const has = (x: unknown, id: string): boolean => Array.isArray(x) && x.includes(id);
  const melee = MELEE_IDS.filter((id) => id === 'sword' || has(d.melee, id));
  const ranged = RANGED_IDS.filter((id) => id === 'needle' || has(d.ranged, id));
  const e = (d.equipped && typeof d.equipped === 'object' ? d.equipped : {}) as Record<string, unknown>;
  return { melee, ranged, equipped: { melee: melee.find((id) => id === e.melee) ?? 'sword', ranged: ranged.find((id) => id === e.ranged) ?? 'needle' } };
}

/** Is this weapon hers (the bomb is an ability: `Abilities.weaponUnlocked`)? */
export const ownsWeapon = (s: WeaponsSave, id: WeaponId): boolean => (s.melee as WeaponId[]).includes(id) || (s.ranged as WeaponId[]).includes(id);

/** Hers for good. False: it was already (never given twice). Never equips it. */
export function unlockWeapon(s: WeaponsSave, id: MeleeId | RangedId): boolean {
  if (ownsWeapon(s, id)) return false;
  if (id === 'sword' || id === 'spear') s.melee = MELEE_IDS.filter((q) => q === id || s.melee.includes(q));
  else s.ranged = RANGED_IDS.filter((q) => q === id || s.ranged.includes(q));
  return true;
}

/** Numbers of a weapon for the menu and the tests, read from the attacks themselves (one source). */
export interface WeaponStats { combo: number[]; total: number; air: number; dash: number; charge: number | null; reach: number; height: number; cooldown: number }
export function weaponStats(id: WeaponId, t: DashAttackTuning): WeaponStats {
  const m = WEAPON_MOVES[id], combo: AttackData[] = [];
  for (let a: AttackData | undefined = ATTACKS[m.ground]; a; a = a.next ? ATTACKS[a.next] : undefined) combo.push(a);
  const dmg = (a: AttackData): number => a.projectile?.damage ?? a.damage;
  const dash = m.dash ? ATTACKS[m.dash] : buildDashAttack(id, t, 0, false);
  const first = combo[0], box = first.hitboxes[0];
  return {
    combo: combo.map(dmg), total: combo.reduce((n, a) => n + dmg(a), 0),
    air: dmg(ATTACKS[m.airSpin ?? m.air]), dash: Math.round(dmg(dash)), charge: m.charge ? dmg(ATTACKS[m.charge]) : null,
    reach: first.hitscan?.range ?? (first.projectile ? first.projectile.speed * first.projectile.life : box ? box.x + box.w : 0),
    height: first.hitscan?.height ?? box?.h ?? 0,
    cooldown: first.cooldown ?? 0,
  };
}
