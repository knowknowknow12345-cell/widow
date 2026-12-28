/**
 * Sword slash sprite effects (검격 이펙트 요구사항). Frames come from the user's sheets, cut by
 * `scripts/build_slash_fx.py` into assets/effects/sword/<kind>/01..10.png (+ meta.json: canvas
 * size). One texel = one world pixel at scale 1; the sheet's largest frame already has the target
 * size (H = 96: slash_01 1.1H wide, slash_02 1.2H tall, slash_03 1.5H tall, impact 1.5H tall, dash 1.5H wide).
 *
 * Placement: the canvas point `anchor` (fraction of the canvas, 0..1) is put at the player's feet
 * centre + `offset` (x mirrored by facing). The whole canvas mirrors with facing.
 * Global debug adjustments (fps, scale, offset) live in Tuning (`slashFx*`).
 */
export type SlashFxKind = 'slash_01' | 'slash_02' | 'slash_03' | 'slash_charge_impact' | 'slash_dash';

export const SLASH_FX_KINDS: SlashFxKind[] = ['slash_01', 'slash_02', 'slash_03', 'slash_charge_impact', 'slash_dash'];
export const SLASH_FX_FRAMES = 10;

export interface SlashFxDef {
  anchor: [number, number];
  offset: [number, number];
  scale: number;
}

export const SLASH_FX: Record<SlashFxKind, SlashFxDef> = {
  // 1st hit, horizontal: in front of the waist / chest
  slash_01: { anchor: [0.5, 0.55], offset: [36, -52], scale: 1 },
  // 2nd hit, rising: from low in front up past the head
  slash_02: { anchor: [0.35, 0.75], offset: [30, -40], scale: 1 },
  // 3rd hit, big downward cut: top above the head, bottom tail near the floor
  slash_03: { anchor: [0.62, 0.62], offset: [46, -52], scale: 1 },
  // ground shockwave: bottom centre on the impact point (placed by the ground event, not the player)
  slash_charge_impact: { anchor: [0.5, 0.985], offset: [0, 0], scale: 1 },
  // dash slash: long and flat, ahead of the body
  slash_dash: { anchor: [0.45, 0.6], offset: [40, -50], scale: 1 },
};

/** Charged sword: impact point ahead of the player's centre (px, mirrored) and the ground search depth. */
export const CHARGE_IMPACT_X = 60;

/** Which sheet each sword attack uses, and extra per-attack scale / vertical flip. */
export interface SwordFxUse { kind: SlashFxKind; scale?: number; flipY?: boolean; /** degrees, + = front end down */ tilt?: number; offset?: [number, number]; anchor?: [number, number] }

/**
 * Lower end of the slash_03 crescent (where the blade meets the floor), as a fraction of its 229x144
 * canvas, read from frame 05 (the frame the shockwave starts on): about (155, 142) px.
 */
export const SLASH_03_GROUND_TIP: [number, number] = [155 / 229, 142 / 144];

export const SWORD_ATTACK_FX: Record<string, SwordFxUse> = {
  sword1: { kind: 'slash_01' },
  swordWalk: { kind: 'slash_01' },
  sword2: { kind: 'slash_02' },
  sword3: { kind: 'slash_03' },
  // air slash (not in the spec's table): the big cut, smaller, centred on the body
  swordAir: { kind: 'slash_03', scale: 0.8, offset: [24, -46] },
  // the charged slashes reuse slash_03 at Tuning.chargeSlashFxScale, anchored by the crescent's lower end
  // at the shockwave point (CHARGE_IMPACT_X ahead, on the floor): the shockwave rises from the slash's end
  swordCharge: { kind: 'slash_03', anchor: SLASH_03_GROUND_TIP, offset: [CHARGE_IMPACT_X, 0] },
  swordChargeAir: { kind: 'slash_03', anchor: SLASH_03_GROUND_TIP, offset: [CHARGE_IMPACT_X, 0] },
  // the dash cut comes down from above the head: the long slash is turned along the blade's way
  swordDashAttack: { kind: 'slash_dash', tilt: 38, offset: [30, -46] },
};

/** Charged sword: main slash frame (1-based) on which the ground shockwave starts. */
export const CHARGE_IMPACT_FRAME = 5;
export const CHARGE_IMPACT_SEARCH = 24;
/** Ground mark (pink cut left on the floor) width in px. */
export const GROUND_MARK_W = 64;
