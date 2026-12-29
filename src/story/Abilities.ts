import { isMelee, type WeaponId } from '../combat/AttackData';

/**
 * Ability unlocks (오프닝·튜토리얼 명세 8). The code of a locked ability stays in
 * the game; every entry point (input, weapon select, HUD, effects) checks this.
 *
 * Always available (not listed here): moving, jumping, ground/air dash, dash
 * jump, wall cling/climb, sword (basic, 3-hit, walking, dash, air spin), needle
 * (basic, dash) and switching between the unlocked weapons.
 */
export interface AbilityUnlocks {
  /** 차지 근거리 공격: common to every melee weapon (the key keeps the name it has in older saves). */
  chargedSword: boolean;
  chargedNeedle: boolean;
  wire: boolean;
  bindingBomb: boolean;
  /** Ceiling hanging. Locked together with the wire in the opening build (명세 8: 와이어 의존 천장 매달리기). */
  ceilingHang: boolean;
}

export type AbilityId = keyof AbilityUnlocks;

export const ABILITY_IDS: AbilityId[] = ['chargedSword', 'chargedNeedle', 'wire', 'bindingBomb', 'ceilingHang'];

export const ABILITY_LABELS: Record<AbilityId, string> = {
  chargedSword: '차지 근거리 공격',
  chargedNeedle: '차지 바늘',
  wire: '와이어',
  bindingBomb: '구속 폭탄',
  ceilingHang: '천장 매달리기',
};

/** Everything unlocked: the development test map and the unit tests. */
export function allUnlocked(): AbilityUnlocks {
  return { chargedSword: true, chargedNeedle: true, wire: true, bindingBomb: true, ceilingHang: true };
}

/** A new game: sword and needle only (명세 8 초기 해금 상태). */
export function newGameUnlocks(): AbilityUnlocks {
  return { chargedSword: false, chargedNeedle: false, wire: false, bindingBomb: false, ceilingHang: false };
}

/** Can this weapon be selected / used at all (as far as abilities go; ownership: config/Weapons)? */
export function weaponUnlocked(a: AbilityUnlocks, weapon: WeaponId): boolean {
  return weapon !== 'bind' || a.bindingBomb;
}

/** Can this weapon charge (the bind bomb never charges)? */
export function chargeUnlocked(a: AbilityUnlocks, weapon: WeaponId): boolean {
  if (isMelee(weapon)) return a.chargedSword;
  if (weapon === 'needle') return a.chargedNeedle;
  return false;
}

/** Parse a stored unlock object; unknown / missing keys stay locked. */
export function parseUnlocks(raw: unknown): AbilityUnlocks {
  const out = newGameUnlocks();
  if (raw && typeof raw === 'object') {
    for (const id of ABILITY_IDS) if ((raw as Record<string, unknown>)[id] === true) out[id] = true;
  }
  return out;
}
