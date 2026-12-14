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
  w: 20,
  h: 80, // 0.83 of the figure, the same share as the former 54 / 64
  crouchH: 50,
  /** pixels from the box top to the hands (wall grip point) */
  grip: 15,
};

/** Scale a body-size length authored for the 64px figure. */
export const sz = (v: number): number => Math.round(v * SIZE_SCALE);

/**
 * Enemy body scale. Former humanoid enemies were 50px boxes next to the 54px player
 * collider; with the 96px heroine they become ~90px (spec: humanoids 90-105, large
 * 115-145, boss its own). One factor for every enemy keeps their size relations.
 */
export const ENEMY_SCALE = 1.8;
export const es = (v: number): number => Math.round(v * ENEMY_SCALE);

/**
 * The boss is sized on its own (spec: 보스 개별 설계): x1.5 -> 117px. At x1.8 (140px)
 * it would be taller than the unchanged 140px jump and the rush could no longer be
 * jumped over. Still the largest body on screen (large humanoid range 115-145).
 */
export const BOSS_SCALE = 1.5;
export const bs = (v: number): number => Math.round(v * BOSS_SCALE);
