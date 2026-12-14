import rigJson from '../../assets/characters/protagonist/rig.json';

/**
 * Character size settings shared by the player collider, enemies and effects
 * ("4등신 캐릭터 교체 및 전체 캐릭터 스케일 개편").
 *
 * The heroine is drawn STAND_HEIGHT px tall (head top -> soles, ponytail excluded),
 * from rig.json. Gameplay sizes that were authored for the former 64px figure are
 * multiplied by SIZE_SCALE (96 / 64 = 1.5) where they describe a body size
 * (colliders, enemy bodies, melee boxes). Speeds, jump heights, wire range,
 * damage and HP are NOT scaled (see DEVELOPMENT_LOG.md for the tuned exceptions).
 */
export const STAND_HEIGHT: number = rigJson.height;
export const LEGACY_HEIGHT = 64;
export const SIZE_SCALE = STAND_HEIGHT / LEGACY_HEIGHT;

/** Player collider (feet at the bottom centre). Hair and the coat tails are outside it. */
export const PLAYER_COLLIDER = {
  w: 14,
  h: 54,
  crouchH: 34,
  /** pixels from the box top to the hands (wall grip point) */
  grip: 10,
};

/** Scale a body-size length authored for the 64px figure. */
export const sz = (v: number): number => Math.round(v * SIZE_SCALE);
