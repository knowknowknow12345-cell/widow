import { sz } from '../config/CharacterScale';
/** A box relative to the attacker's centre; x is mirrored by facing. */
export interface RelBox { x: number; y: number; w: number; h: number }

export type WeaponId = 'sword' | 'whip' | 'spear' | 'needle' | 'bind';

/** Weapon cycle order for A / S. */
export const WEAPONS: WeaponId[] = ['sword', 'whip', 'spear', 'needle', 'bind'];

export const WEAPON_LABELS: Record<WeaponId, string> = {
  sword: '검', whip: '채찍', spear: '창', needle: '바늘', bind: '실 구속',
};

export type AttackKind = 'ground' | 'air' | 'dash' | 'charge' | 'wire';

/**
 * Fully data-driven attack definition (spec 13.4). Frame counts are fixed 60Hz
 * frames at attackSpeed = 1. Weapon attack moves are TEMPORARY (spec 13.3).
 */
export interface AttackData {
  id: string;
  weapon: WeaponId | 'thread';
  kind: AttackKind;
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
  /** Next attack in the combo when X is pressed inside the combo window. */
  next?: string;
  /** Frames after the active window during which the combo can continue. */
  comboWindow?: number;
  /**
   * Frame from which jump / dash / wire / another attack may cancel this one.
   * Before it, those inputs stay buffered (ground attacks only lock movement).
   */
  cancelFrom: number;
  /** Ground speed multiplier during the attack (1 = no slowdown). */
  speedMul: number;
  /** Data-driven MP cost (only applied when the MP limit is enabled). */
  mpCost?: number;
  /** Forward velocity during startup+active (spear dash). */
  lunge?: number;
  /** Fires projectiles at the end of startup (needle / bind). */
  projectile?: { kind: 'needle' | 'bind'; speed: number; damage: number; life: number; radius: number; count?: number; spread?: number };
  /** Area bind around the player (bind charge), radius in px. */
  bindRadius?: number;
  /** Visual slash arc: radius, start/end angle (deg, 0 = forward, -90 = up). */
  arc?: { r: number; from: number; to: number; width: number };
  /** Hitboxes centred on the player, both sides. */
  omni?: boolean;
  /** Multi-hit: the hit record is cleared this many times during the active window. */
  rehit?: number;
  /** Hits every target in the hitbox (whip / spear pierce); otherwise also true: listed for clarity. */
  pierce?: boolean;
}

const A = (a: Omit<AttackData, 'cancelFrom'> & { cancelFrom?: number }): AttackData =>
  ({ ...a, cancelFrom: a.cancelFrom ?? a.startup + a.active + 2 });

const RAW_ATTACKS: Record<string, AttackData> = {
  // ---------------------------------------------------------------- sword
  sword1: A({
    id: 'sword1', weapon: 'sword', kind: 'ground', clip: 'slash1', startup: 3, active: 4, recovery: 11, damage: 10,
    hitboxes: [{ x: 0, y: -30, w: 40, h: 44 }], knockback: { x: 90, y: -40 }, hitstun: 20, hitstop: 3, shake: 1.2,
    next: 'sword2', comboWindow: 12, speedMul: 0.15, arc: { r: 34, from: -110, to: 40, width: 5 },
  }),
  sword2: A({
    id: 'sword2', weapon: 'sword', kind: 'ground', clip: 'slash2', startup: 3, active: 4, recovery: 11, damage: 12,
    hitboxes: [{ x: 0, y: -22, w: 44, h: 34 }], knockback: { x: 110, y: -30 }, hitstun: 20, hitstop: 3, shake: 1.2,
    next: 'sword3', comboWindow: 12, speedMul: 0.15, arc: { r: 36, from: 60, to: -40, width: 5 },
  }),
  sword3: A({
    id: 'sword3', weapon: 'sword', kind: 'ground', clip: 'slash3', startup: 4, active: 5, recovery: 16, damage: 18,
    hitboxes: [{ x: -2, y: -46, w: 48, h: 60 }], knockback: { x: 180, y: -330 }, hitstun: 34, hitstop: 6, shake: 2.5,
    speedMul: 0.1, cancelFrom: 14, arc: { r: 40, from: 70, to: -150, width: 7 },
  }),
  swordAir: A({
    id: 'swordAir', weapon: 'sword', kind: 'air', clip: 'airSlash', startup: 3, active: 9, recovery: 6, damage: 11,
    hitboxes: [{ x: -14, y: -44, w: 58, h: 64 }], knockback: { x: 90, y: -160 }, hitstun: 24, hitstop: 3, shake: 1.2,
    speedMul: 1, cancelFrom: 6, arc: { r: 36, from: -150, to: 100, width: 5 },
  }),
  swordDash: A({
    id: 'swordDash', weapon: 'sword', kind: 'dash', clip: 'dashSlash', startup: 2, active: 8, recovery: 10, damage: 15,
    hitboxes: [{ x: 0, y: -20, w: 56, h: 30 }], knockback: { x: 260, y: -80 }, hitstun: 26, hitstop: 5, shake: 2,
    speedMul: 1, cancelFrom: 6, arc: { r: 44, from: -25, to: 25, width: 9 },
  }),
  swordCharge: A({
    id: 'swordCharge', weapon: 'sword', kind: 'charge', clip: 'chargeSlash', startup: 6, active: 7, recovery: 18, damage: 40,
    hitboxes: [{ x: -6, y: -56, w: 86, h: 76 }], knockback: { x: 320, y: -240 }, hitstun: 45, hitstop: 8, shake: 4,
    speedMul: 0.1, cancelFrom: 20, mpCost: 15, arc: { r: 60, from: -140, to: 60, width: 11 },
  }),
  // ---------------------------------------------------------------- whip
  whip1: A({
    id: 'whip1', weapon: 'whip', kind: 'ground', clip: 'whip', startup: 5, active: 6, recovery: 10, damage: 8,
    hitboxes: [{ x: 8, y: -34, w: 104, h: 30 }], knockback: { x: 60, y: -60 }, hitstun: 22, hitstop: 3, shake: 1,
    next: 'whip2', comboWindow: 12, speedMul: 0.4, pierce: true, arc: { r: 100, from: -40, to: 5, width: 2 },
  }),
  whip2: A({
    id: 'whip2', weapon: 'whip', kind: 'ground', clip: 'whip2', startup: 5, active: 6, recovery: 12, damage: 10,
    hitboxes: [{ x: 4, y: -70, w: 96, h: 60 }], knockback: { x: 40, y: -220 }, hitstun: 26, hitstop: 4, shake: 1.5,
    speedMul: 0.4, pierce: true, arc: { r: 90, from: 20, to: -100, width: 2 },
  }),
  whipAir: A({
    id: 'whipAir', weapon: 'whip', kind: 'air', clip: 'whipAir', startup: 4, active: 7, recovery: 8, damage: 8,
    hitboxes: [{ x: 6, y: -30, w: 92, h: 52 }], knockback: { x: 60, y: -100 }, hitstun: 22, hitstop: 3, shake: 1,
    speedMul: 1, cancelFrom: 8, pierce: true, arc: { r: 90, from: -60, to: 50, width: 2 },
  }),
  whipDash: A({
    id: 'whipDash', weapon: 'whip', kind: 'dash', clip: 'whip', startup: 3, active: 7, recovery: 10, damage: 10,
    hitboxes: [{ x: 6, y: -24, w: 120, h: 24 }], knockback: { x: 160, y: -60 }, hitstun: 24, hitstop: 4, shake: 1.5,
    speedMul: 1, cancelFrom: 7, pierce: true, arc: { r: 116, from: -15, to: 10, width: 2 },
  }),
  whipCharge: A({
    id: 'whipCharge', weapon: 'whip', kind: 'charge', clip: 'whipSpin', startup: 6, active: 24, recovery: 12, damage: 9,
    hitboxes: [{ x: -96, y: -64, w: 192, h: 96 }], knockback: { x: 140, y: -180 }, hitstun: 30, hitstop: 2, shake: 2.5,
    speedMul: 0.3, cancelFrom: 30, mpCost: 15, omni: true, rehit: 3, pierce: true, arc: { r: 92, from: -90, to: 630, width: 2 },
  }),
  // ---------------------------------------------------------------- spear
  spear1: A({
    id: 'spear1', weapon: 'spear', kind: 'ground', clip: 'spear', startup: 5, active: 5, recovery: 11, damage: 13,
    hitboxes: [{ x: 6, y: -14, w: 88, h: 12 }], knockback: { x: 170, y: -30 }, hitstun: 22, hitstop: 4, shake: 1.5,
    next: 'spear2', comboWindow: 12, speedMul: 0.15, pierce: true,
  }),
  spear2: A({
    id: 'spear2', weapon: 'spear', kind: 'ground', clip: 'spearMulti', startup: 4, active: 5, recovery: 13, damage: 15,
    hitboxes: [{ x: 6, y: -18, w: 96, h: 14 }], knockback: { x: 220, y: -60 }, hitstun: 24, hitstop: 5, shake: 2,
    speedMul: 0.15, pierce: true,
  }),
  spearAir: A({
    id: 'spearAir', weapon: 'spear', kind: 'air', clip: 'spearAir', startup: 4, active: 7, recovery: 8, damage: 12,
    hitboxes: [{ x: 4, y: -8, w: 70, h: 26 }], knockback: { x: 160, y: 60 }, hitstun: 22, hitstop: 4, shake: 1.5,
    speedMul: 1, cancelFrom: 8, pierce: true,
  }),
  spearDash: A({
    id: 'spearDash', weapon: 'spear', kind: 'dash', clip: 'spear', startup: 3, active: 10, recovery: 10, damage: 16,
    hitboxes: [{ x: 0, y: -16, w: 64, h: 16 }], knockback: { x: 260, y: -60 }, hitstun: 26, hitstop: 5, shake: 2,
    speedMul: 1, cancelFrom: 10, lunge: 520, pierce: true,
  }),
  spearCharge: A({
    id: 'spearCharge', weapon: 'spear', kind: 'charge', clip: 'spearCharge', startup: 5, active: 16, recovery: 14, damage: 30,
    hitboxes: [{ x: -4, y: -20, w: 76, h: 26 }], knockback: { x: 320, y: -100 }, hitstun: 40, hitstop: 6, shake: 3.5,
    speedMul: 1, cancelFrom: 24, mpCost: 15, lunge: 760, pierce: true,
  }),
  // ---------------------------------------------------------------- needle
  needle1: A({
    id: 'needle1', weapon: 'needle', kind: 'ground', clip: 'needle', startup: 3, active: 1, recovery: 8, damage: 0,
    hitboxes: [], knockback: { x: 50, y: -20 }, hitstun: 12, hitstop: 1, shake: 0.4,
    speedMul: 0.6, cancelFrom: 5, projectile: { kind: 'needle', speed: 660, damage: 7, life: 0.7, radius: 3 },
  }),
  needleAir: A({
    id: 'needleAir', weapon: 'needle', kind: 'air', clip: 'needleAir', startup: 3, active: 1, recovery: 8, damage: 0,
    hitboxes: [], knockback: { x: 50, y: -20 }, hitstun: 12, hitstop: 1, shake: 0.4,
    speedMul: 1, cancelFrom: 5, projectile: { kind: 'needle', speed: 660, damage: 7, life: 0.7, radius: 3 },
  }),
  needleDash: A({
    id: 'needleDash', weapon: 'needle', kind: 'dash', clip: 'needle', startup: 2, active: 1, recovery: 8, damage: 0,
    hitboxes: [], knockback: { x: 60, y: -20 }, hitstun: 12, hitstop: 1, shake: 0.4,
    speedMul: 1, cancelFrom: 4, projectile: { kind: 'needle', speed: 720, damage: 7, life: 0.7, radius: 3, count: 2, spread: 8 },
  }),
  needleCharge: A({
    id: 'needleCharge', weapon: 'needle', kind: 'charge', clip: 'needleBurst', startup: 5, active: 1, recovery: 14, damage: 0,
    hitboxes: [], knockback: { x: 80, y: -40 }, hitstun: 16, hitstop: 2, shake: 1.5,
    speedMul: 0.6, cancelFrom: 10, mpCost: 15, projectile: { kind: 'needle', speed: 680, damage: 9, life: 0.8, radius: 3, count: 5, spread: 40 },
  }),
  // ---------------------------------------------------------------- bind
  bind1: A({
    id: 'bind1', weapon: 'bind', kind: 'ground', clip: 'bind', startup: 4, active: 1, recovery: 14, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 3, shake: 0.5,
    speedMul: 0.5, cancelFrom: 8, mpCost: 20, projectile: { kind: 'bind', speed: 560, damage: 0, life: 0.45, radius: 5 },
  }),
  bindAir: A({
    id: 'bindAir', weapon: 'bind', kind: 'air', clip: 'bindAir', startup: 4, active: 1, recovery: 12, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 3, shake: 0.5,
    speedMul: 1, cancelFrom: 8, mpCost: 20, projectile: { kind: 'bind', speed: 560, damage: 0, life: 0.45, radius: 5 },
  }),
  bindDash: A({
    id: 'bindDash', weapon: 'bind', kind: 'dash', clip: 'bind', startup: 3, active: 1, recovery: 12, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 3, shake: 0.5,
    speedMul: 1, cancelFrom: 8, mpCost: 20, projectile: { kind: 'bind', speed: 620, damage: 0, life: 0.45, radius: 5 },
  }),
  bindCharge: A({
    id: 'bindCharge', weapon: 'bind', kind: 'charge', clip: 'bindCharge', startup: 8, active: 4, recovery: 16, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 5, shake: 2,
    speedMul: 0.2, cancelFrom: 16, mpCost: 30, bindRadius: 120,
  }),
};

/** Attack id per weapon and situation. */
/**
 * Hit shapes were authored for the 64px figure; scale them with the body (96px, x1.5)
 * so the reach matches the longer arms and the weapon trails. Damage, frame data,
 * knockback and projectile speed / life stay as authored.
 */
const scaleBox = (b: RelBox): RelBox => ({ x: sz(b.x), y: sz(b.y), w: sz(b.w), h: sz(b.h) });
export const ATTACKS: Record<string, AttackData> = Object.fromEntries(Object.entries(RAW_ATTACKS).map(([k, a]) => [k, {
  ...a,
  hitboxes: a.hitboxes.map(scaleBox),
  arc: a.arc ? { ...a.arc, r: sz(a.arc.r), width: sz(a.arc.width) } : undefined,
  bindRadius: a.bindRadius !== undefined ? sz(a.bindRadius) : undefined,
  projectile: a.projectile ? { ...a.projectile, radius: sz(a.projectile.radius) } : undefined,
}]));

export const WEAPON_MOVES: Record<WeaponId, { ground: string; air: string; dash: string; charge: string }> = {
  sword: { ground: 'sword1', air: 'swordAir', dash: 'swordDash', charge: 'swordCharge' },
  whip: { ground: 'whip1', air: 'whipAir', dash: 'whipDash', charge: 'whipCharge' },
  spear: { ground: 'spear1', air: 'spearAir', dash: 'spearDash', charge: 'spearCharge' },
  needle: { ground: 'needle1', air: 'needleAir', dash: 'needleDash', charge: 'needleCharge' },
  bind: { ground: 'bind1', air: 'bindAir', dash: 'bindDash', charge: 'bindCharge' },
};

/** The wire spin slash (spec 11.5): same for every weapon; damage comes from the tuning. */
export function wireSpinAttack(damage: number): AttackData {
  return {
    id: 'wireSpin', weapon: 'thread', kind: 'wire', clip: 'wireSpin', startup: 0, active: 15, recovery: 0, damage,
    hitboxes: [], knockback: { x: 170, y: -150 }, hitstun: 30, hitstop: 4, shake: 2.5, cancelFrom: 0, speedMul: 1, pierce: true,
  };
}

export const totalFrames = (a: AttackData) => a.startup + a.active + a.recovery;
