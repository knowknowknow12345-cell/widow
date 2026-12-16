/**
 * Wire spin slash visuals (공중 회전 베기 모션 및 검격 요구사항). Source images are the user's
 * `assets/effects/spin/source/spin_body.webp` (curled spinning body) and `spin_slash.webp`
 * (5×2 sheet, 10 frames). `scripts/build_spin_fx.py` cuts them into `assets/effects/spin/body.png`
 * and `slash/01..10.png`: every slash frame sits on one square canvas centred on the sheet's centre
 * dot (measured per frame before the dot was erased), so the canvas centre = the body centre.
 *
 * Defaults below are the spec's values; Tuning (`spin*`) holds the live, debug-adjustable copies.
 */
export const SPIN_ATTACK_DURATION = 10 / 60;
export const SPIN_ROTATIONS_PER_SECOND = 12;
export const SPIN_EFFECT_FRAME_COUNT = 10;
export const SPIN_EFFECT_FPS = 60;
/** Largest slash diameter = this × character height (STAND_HEIGHT 96). */
export const SPIN_EFFECT_SIZE_MULTIPLIER = 1.5;
/** 1-based effect frames during which the spin hits (the slash is fully out). */
export const SPIN_HIT_START_FRAME = 3;
export const SPIN_HIT_END_FRAME = 6;
/** Sprite kind / group of the spin slash in Effects.sprites. */
export const SPIN_FX_KIND = 'spin_slash';

/** 0-based effect frame shown after `ticks` fixed ticks of the spin. */
export function spinEffectFrame(ticks: number, fps: number): number {
  return Math.floor((ticks * fps) / 60 + 1e-6);
}
