/** A box relative to the attacker's centre; x is mirrored by facing. */
export interface RelBox { x: number; y: number; w: number; h: number }

export type WeaponId = 'sword' | 'whip' | 'spear' | 'needle';
export type SpecialWeapon = Exclude<WeaponId, 'sword'>;

/**
 * Fully data-driven attack definition. Frame counts are fixed 60Hz frames at
 * attackSpeed = 1.
 */
export interface AttackData {
  id: string;
  weapon: WeaponId;
  /** Upper-body animation overlay name. */
  clip: string;
  startup: number;
  active: number;
  recovery: number;
  damage: number;
  hitboxes: RelBox[];
  /** Knockback velocity applied to the target (x is multiplied by direction). */
  knockback: { x: number; y: number };
  hitstun: number;
  hitstop: number;
  shake: number;
  /** Next attack in the combo when the button is pressed during the combo window. */
  next?: string;
  /** Frames (from end of active) during which the combo can continue; also the cancel window. */
  comboWindow?: number;
  /** Ground speed multiplier during the attack (1 = no slowdown). */
  speedMul: number;
  mpCost?: number;
  /** Whip: pull the target toward the attacker. */
  pull?: boolean;
  /** Spear dash / lunge: forward velocity during startup+active. */
  lunge?: number;
  /** Fires a projectile at the end of startup. */
  projectile?: { speed: number; damage: number; life: number; radius: number };
  /** Visual slash arc: radius, start/end angle (deg, 0 = forward, -90 = up). */
  arc?: { r: number; from: number; to: number; width: number };
  /** Spin attacks hit both sides and ignore facing. */
  omni?: boolean;
  /** Hits up to this many times (multi-hit spins), spaced by `rehit` frames. */
  rehit?: number;
}

const A = (a: AttackData) => a;

export const ATTACKS: Record<string, AttackData> = {
  slash1: A({
    id: 'slash1', weapon: 'sword', clip: 'slash1', startup: 4, active: 4, recovery: 12, damage: 10,
    hitboxes: [{ x: 2, y: -28, w: 34, h: 40 }], knockback: { x: 70, y: -40 }, hitstun: 20, hitstop: 4, shake: 1.5,
    next: 'slash2', comboWindow: 12, speedMul: 0.2, arc: { r: 30, from: -110, to: 40, width: 5 },
  }),
  slash2: A({
    id: 'slash2', weapon: 'sword', clip: 'slash2', startup: 4, active: 4, recovery: 12, damage: 12,
    hitboxes: [{ x: 2, y: -20, w: 38, h: 30 }], knockback: { x: 90, y: -30 }, hitstun: 20, hitstop: 4, shake: 1.5,
    next: 'slash3', comboWindow: 12, speedMul: 0.2, arc: { r: 32, from: 60, to: -40, width: 5 },
  }),
  slash3: A({
    id: 'slash3', weapon: 'sword', clip: 'slash3', startup: 5, active: 5, recovery: 18, damage: 18,
    hitboxes: [{ x: 0, y: -44, w: 40, h: 56 }], knockback: { x: 140, y: -330 }, hitstun: 34, hitstop: 7, shake: 3,
    speedMul: 0.15, arc: { r: 36, from: 70, to: -150, width: 7 },
  }),
  airSlash: A({
    id: 'airSlash', weapon: 'sword', clip: 'airSlash', startup: 3, active: 12, recovery: 6, damage: 9,
    hitboxes: [{ x: -28, y: -30, w: 56, h: 58 }], knockback: { x: 60, y: -150 }, hitstun: 26, hitstop: 4, shake: 1.5,
    speedMul: 1, omni: true, rehit: 2, arc: { r: 30, from: -90, to: 270, width: 5 },
  }),
  dashSlash: A({
    id: 'dashSlash', weapon: 'sword', clip: 'dashSlash', startup: 3, active: 8, recovery: 12, damage: 16,
    hitboxes: [{ x: 0, y: -18, w: 50, h: 28 }], knockback: { x: 220, y: -80 }, hitstun: 26, hitstop: 6, shake: 2.5,
    speedMul: 1, arc: { r: 40, from: -20, to: 20, width: 9 },
  }),
  wireSlash: A({
    id: 'wireSlash', weapon: 'sword', clip: 'wireSlash', startup: 2, active: 14, recovery: 6, damage: 14,
    hitboxes: [{ x: -32, y: -34, w: 64, h: 66 }], knockback: { x: 180, y: -160 }, hitstun: 30, hitstop: 6, shake: 3,
    speedMul: 1, omni: true, rehit: 2, arc: { r: 36, from: -90, to: 270, width: 6 },
  }),
  chargeSlash: A({
    id: 'chargeSlash', weapon: 'sword', clip: 'chargeSlash', startup: 6, active: 6, recovery: 20, damage: 40,
    hitboxes: [{ x: -4, y: -48, w: 68, h: 64 }], knockback: { x: 300, y: -220 }, hitstun: 45, hitstop: 10, shake: 5,
    speedMul: 0.1, mpCost: 15, arc: { r: 50, from: -140, to: 60, width: 10 },
  }),
  whip: A({
    id: 'whip', weapon: 'whip', clip: 'whip', startup: 6, active: 6, recovery: 14, damage: 8,
    hitboxes: [{ x: 6, y: -40, w: 96, h: 40 }], knockback: { x: 0, y: -60 }, hitstun: 24, hitstop: 4, shake: 1.5,
    speedMul: 0.5, pull: true, arc: { r: 90, from: -60, to: 10, width: 2 },
  }),
  spear: A({
    id: 'spear', weapon: 'spear', clip: 'spear', startup: 5, active: 5, recovery: 14, damage: 14,
    hitboxes: [{ x: 6, y: -12, w: 76, h: 12 }], knockback: { x: 150, y: -30 }, hitstun: 22, hitstop: 5, shake: 2,
    speedMul: 0.2,
  }),
  spearDash: A({
    id: 'spearDash', weapon: 'spear', clip: 'spear', startup: 3, active: 12, recovery: 12, damage: 16,
    hitboxes: [{ x: 0, y: -14, w: 52, h: 16 }], knockback: { x: 240, y: -60 }, hitstun: 26, hitstop: 6, shake: 2.5,
    speedMul: 1, lunge: 400,
  }),
  needle: A({
    id: 'needle', weapon: 'needle', clip: 'needle', startup: 4, active: 1, recovery: 10, damage: 0,
    hitboxes: [], knockback: { x: 40, y: -20 }, hitstun: 10, hitstop: 2, shake: 0.5,
    speedMul: 0.6, projectile: { speed: 560, damage: 7, life: 0.7, radius: 3 },
  }),
  threadStorm: A({
    id: 'threadStorm', weapon: 'sword', clip: 'chargeSlash', startup: 8, active: 18, recovery: 16, damage: 8,
    hitboxes: [{ x: -80, y: -70, w: 160, h: 100 }], knockback: { x: 120, y: -200 }, hitstun: 30, hitstop: 3, shake: 3,
    speedMul: 0, mpCost: 25, omni: true, rehit: 6, arc: { r: 80, from: -90, to: 270, width: 2 },
  }),
};

export const totalFrames = (a: AttackData) => a.startup + a.active + a.recovery;
