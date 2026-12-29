/**
 * Straight effects of the spear and the gun (assets/weapons/<weapon>/effects, scripts/build_thread_weapons.py).
 * 1 texel = 1 world px, never stretched: a frame starts at her body (thrust) or at the muzzle (gun) and is cut off
 * where the hit area ends (`SpriteFx.reach`). The tip is drawn on that end, so picture and hit area always agree.
 */
export type ThrustFx = 'thrust1' | 'thrust2' | 'thrustCharge';
export interface StraightFxDef { frames: number }
export const THRUST_FX: Record<ThrustFx, StraightFxDef> = {
  thrust1: { frames: 8 },
  thrust2: { frames: 9 },
  thrustCharge: { frames: 12 },
};
/** Flash and line: 6 frames at 60 fps = 0.1 s. */
export const GUN_LINE = { frames: 6 } as const;
/** End of the barrel from the hand socket (px; x forward). `build_thread_weapons.py` draws the gun to fit it. */
export const GUN_MUZZLE = { x: 23, y: -5 } as const;
export const STRAIGHT_FX: ReadonlySet<string> = new Set([...Object.keys(THRUST_FX), 'gunLine', 'gunFlash']);
