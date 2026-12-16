import { sz } from '../config/CharacterScale';
/** A box relative to the attacker's centre; x is mirrored by facing. */
export interface RelBox { x: number; y: number; w: number; h: number }

/** Four weapons (the whip was removed in the combat overhaul). */
export type WeaponId = 'sword' | 'spear' | 'needle' | 'bind';

/** Weapon cycle order for A / S. */
export const WEAPONS: WeaponId[] = ['sword', 'spear', 'needle', 'bind'];

export const WEAPON_LABELS: Record<WeaponId, string> = {
  sword: '실 검', spear: '실 창', needle: '실 바늘', bind: '실 구속 폭탄',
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
  projectile?: { kind: 'needle' | 'bind'; speed: number; damage: number; life: number; radius: number; count?: number; spread?: number;
    /** parabolic throw (bind bomb): launch angle above the horizontal (deg) and gravity (px/s²); speed / angle / gravity come from Tuning */
    arc?: boolean };
  /** Area bind around the player (bind charge), radius in px. */
  bindRadius?: number;
  /** Visual slash arc: radius, start/end angle (deg, 0 = forward, -90 = up). */
  arc?: { r: number; from: number; to: number; width: number };
  /** Hitboxes centred on the player, both sides. */
  omni?: boolean;
  /** Multi-hit: the hit record is cleared this many times during the active window. */
  rehit?: number;
  /**
   * Spin attack (sword air attack in free air): drawn like the wire spin (body ball + spin slash),
   * circular hit of Tuning.spinRadius around the body centre; startup / active / recovery come
   * from the spin settings (CombatController.spinAirAttack).
   */
  spin?: boolean;
  /** Hits every target in the hitbox (spear pierce); otherwise also true: listed for clarity. */
  pierce?: boolean;
  /**
   * Dash attack: hits the FIRST enemy only (no pierce), and the forward rush
   * stops on that hit. In the air the rush holds the height (no gravity drop).
   */
  stopOnHit?: boolean;
  hover?: boolean;
  /** The lunge only runs in the active window (charge spear: the wind-up stands still, then the rush). */
  lungeActiveOnly?: boolean;
  /** Ground impact event at the active start (charge sword slam): effect now, a hook for future marks. */
  groundImpact?: boolean;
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
  // walking slash (X while ←/→ is held on the ground): the 1st hit's horizontal cut on the upper body
  // only, the legs keep walking (speedMul 1 = normal move speed). One hit, no combo. Same damage and
  // frames as sword1.
  swordWalk: A({
    id: 'swordWalk', weapon: 'sword', kind: 'ground', clip: 'slashWalk', startup: 3, active: 4, recovery: 11, damage: 10,
    hitboxes: [{ x: 0, y: -30, w: 40, h: 44 }], knockback: { x: 90, y: -40 }, hitstun: 20, hitstop: 3, shake: 1.2,
    speedMul: 1, arc: { r: 34, from: -110, to: 40, width: 5 },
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
  // free-air sword attack = spin slash (same look as the wire spin): 10 frames, hit on effect frames
  // 3-6 (startup 2, active 4, recovery 4 at the default spin settings); damage / knockback of swordAir.
  // On a wall / ceiling the sword air attack stays swordAir (no free spin there).
  swordSpin: A({
    id: 'swordSpin', weapon: 'sword', kind: 'air', clip: 'airSlash', startup: 2, active: 4, recovery: 4, damage: 11,
    hitboxes: [{ x: -62, y: -62, w: 124, h: 124 }], knockback: { x: 90, y: -160 }, hitstun: 24, hitstop: 3, shake: 1.2,
    speedMul: 1, cancelFrom: 6, omni: true, spin: true,
  }),
  swordCharge: A({
    id: 'swordCharge', weapon: 'sword', kind: 'charge', clip: 'chargeSlash', startup: 8, active: 7, recovery: 18, damage: 40,
    hitboxes: [{ x: -6, y: -56, w: 86, h: 76 }], knockback: { x: 320, y: -240 }, hitstun: 45, hitstop: 8, shake: 4,
    speedMul: 0.1, cancelFrom: 22, mpCost: 15, arc: { r: 60, from: -110, to: 75, width: 11 }, groundImpact: true,
  }),
  // air charged sword: the same overhead-to-front cut in the air; the height is held through the
  // wind-up and the hit (`hover`), then she falls normally. Same damage as the ground charge.
  swordChargeAir: A({
    id: 'swordChargeAir', weapon: 'sword', kind: 'charge', clip: 'chargeSlashAir', startup: 8, active: 7, recovery: 14, damage: 40,
    hitboxes: [{ x: -10, y: -60, w: 88, h: 90 }], knockback: { x: 320, y: -200 }, hitstun: 45, hitstop: 8, shake: 3.5,
    speedMul: 1, cancelFrom: 22, mpCost: 15, arc: { r: 60, from: -150, to: 100, width: 11 }, hover: true,
  }),
  // ---------------------------------------------------------------- spear
  spear1: A({
    id: 'spear1', weapon: 'spear', kind: 'ground', clip: 'spear', startup: 5, active: 5, recovery: 11, damage: 13,
    hitboxes: [{ x: 6, y: -14, w: 88, h: 12 }], knockback: { x: 170, y: -30 }, hitstun: 22, hitstop: 4, shake: 1.5,
    speedMul: 0.15, pierce: true,
  }),
  spearAir: A({
    id: 'spearAir', weapon: 'spear', kind: 'air', clip: 'spearAir', startup: 4, active: 7, recovery: 8, damage: 12,
    hitboxes: [{ x: 4, y: -8, w: 70, h: 26 }], knockback: { x: 160, y: 60 }, hitstun: 22, hitstop: 4, shake: 1.5,
    speedMul: 1, cancelFrom: 8, pierce: true,
  }),
  spearCharge: A({
    id: 'spearCharge', weapon: 'spear', kind: 'charge', clip: 'spearCharge', startup: 7, active: 16, recovery: 14, damage: 30,
    hitboxes: [{ x: -4, y: -20, w: 76, h: 26 }], knockback: { x: 320, y: -100 }, hitstun: 40, hitstop: 6, shake: 3.5,
    // lunge distance / time come from Tuning (spearChargeDistance / spearChargeDuration), see chargeAttack()
    speedMul: 1, cancelFrom: 26, mpCost: 15, lunge: 760, lungeActiveOnly: true, pierce: true,
  }),
  // air charged spear: the same rush (Tuning spearChargeDistance / Duration) along the air, height held
  spearChargeAir: A({
    id: 'spearChargeAir', weapon: 'spear', kind: 'charge', clip: 'spearChargeAir', startup: 7, active: 16, recovery: 14, damage: 30,
    hitboxes: [{ x: -4, y: -20, w: 76, h: 26 }], knockback: { x: 320, y: -100 }, hitstun: 40, hitstop: 6, shake: 3.5,
    speedMul: 1, cancelFrom: 26, mpCost: 15, lunge: 760, lungeActiveOnly: true, pierce: true, hover: true,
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
  needleCharge: A({
    id: 'needleCharge', weapon: 'needle', kind: 'charge', clip: 'needleBurst', startup: 5, active: 1, recovery: 14, damage: 0,
    hitboxes: [], knockback: { x: 80, y: -40 }, hitstun: 16, hitstop: 2, shake: 1.5,
    speedMul: 0.6, cancelFrom: 10, mpCost: 15, projectile: { kind: 'needle', speed: 680, damage: 9, life: 0.8, radius: 3, count: 5, spread: 40 },
  }),
  // ---------------------------------------------------------------- bind
  bind1: A({
    id: 'bind1', weapon: 'bind', kind: 'ground', clip: 'bind', startup: 4, active: 1, recovery: 14, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 3, shake: 0.5,
    speedMul: 0.5, cancelFrom: 8, mpCost: 20, projectile: { kind: 'bind', speed: 560, damage: 0, life: 1.6, radius: 5, arc: true },
  }),
  bindAir: A({
    id: 'bindAir', weapon: 'bind', kind: 'air', clip: 'bindAir', startup: 4, active: 1, recovery: 12, damage: 0,
    hitboxes: [], knockback: { x: 0, y: 0 }, hitstun: 0, hitstop: 3, shake: 0.5,
    speedMul: 1, cancelFrom: 8, mpCost: 20, projectile: { kind: 'bind', speed: 560, damage: 0, life: 1.6, radius: 5, arc: true },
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

/** Attack ids per weapon. The bind bomb has no charge attack (holding X does not charge it). */
/** `chargeAir`: charge attack released in the air (sword and spear only; null = no air charge). */
/** `walk`: X while moving on the ground (sword only: one walking slash, the 3-hit combo is standing only). */
/** `airSpin`: the attack used in free air (not on a wall / ceiling) instead of `air`. */
export const WEAPON_MOVES: Record<WeaponId, { ground: string; air: string; charge: string | null; chargeAir: string | null; walk?: string; airSpin?: string }> = {
  sword: { ground: 'sword1', air: 'swordAir', charge: 'swordCharge', chargeAir: 'swordChargeAir', walk: 'swordWalk', airSpin: 'swordSpin' },
  spear: { ground: 'spear1', air: 'spearAir', charge: 'spearCharge', chargeAir: 'spearChargeAir' },
  needle: { ground: 'needle1', air: 'needleAir', charge: 'needleCharge', chargeAir: null },
  bind: { ground: 'bind1', air: 'bindAir', charge: null, chargeAir: null },
};

/** Whether holding X charges this weapon (every weapon but the bind bomb). */
export const canCharge = (w: WeaponId): boolean => WEAPON_MOVES[w].charge !== null;

/** The settings a dash attack is built from (all in Tuning.ts). */
export interface DashAttackTuning {
  dashAttackDamageMul: number;
  dashAttackRangeMul: number;
  dashAttackStartup: number;
  dashAttackDuration: number;
  dashAttackRecovery: number;
}

/**
 * Weapon character of the dash attack. Shapes, damage and reach come from the
 * weapon's BASIC attack (WEAPON_MOVES.ground) scaled by the tuning; these are
 * only the per-weapon look and feel.
 * - sword: a wide forward slash (the arc sweeps the whole front).  - spear: a straight thrust.
 * - needle: two needles from the hand.  - bind: the bomb thrown forward-up (parabola).
 */
const DASH_STYLE: Record<WeaponId, {
  clip: string; knockback: { x: number; y: number }; arc?: { from: number; to: number };
  count?: number; spread?: number;
}> = {
  sword: { clip: 'dashAtkSword', knockback: { x: 260, y: -80 }, arc: { from: -95, to: 70 } },
  spear: { clip: 'dashAtkSpear', knockback: { x: 260, y: -60 } },
  needle: { clip: 'dashAtkNeedle', knockback: { x: 60, y: -20 }, count: 2, spread: 8 },
  bind: { clip: 'dashAtkBind', knockback: { x: 0, y: 0 } },
};

const frameCount = (sec: number): number => (sec <= 0 ? 0 : Math.max(1, Math.round(sec * 60)));

/**
 * Dash attack ("대시 어택 추가"): X during a ground or air dash.
 * damage = basic attack x dashAttackDamageMul, range = basic attack x dashAttackRangeMul,
 * active = dashAttackDuration, recovery = dashAttackRecovery. It rushes forward at
 * `lunge` (the dash speed) during startup + active, hits only the first enemy
 * (no pierce, no repeated hit) and gives no invulnerability. It cannot be cancelled.
 */
export function buildDashAttack(weapon: WeaponId, t: DashAttackTuning, lunge: number, air: boolean): AttackData {
  const base = ATTACKS[WEAPON_MOVES[weapon].ground];
  const st = DASH_STYLE[weapon];
  const k = t.dashAttackRangeMul, dm = t.dashAttackDamageMul;
  const startup = frameCount(t.dashAttackStartup), active = frameCount(t.dashAttackDuration), recovery = frameCount(t.dashAttackRecovery);
  const total = startup + active + recovery;
  return {
    id: `${weapon}DashAttack`, weapon, kind: 'dash', clip: st.clip,
    startup, active, recovery,
    damage: base.damage * dm,
    hitboxes: base.hitboxes.map((b) => ({ x: b.x * k, y: b.y * k, w: b.w * k, h: b.h * k })),
    knockback: st.knockback,
    hitstun: base.hitstun + 4,
    hitstop: base.hitstop + 2,
    shake: base.shake + 0.8,
    cancelFrom: total, // no cancel: the attack always completes (also after C is released)
    speedMul: 0, // the recovery stands still on the ground (no slide)
    mpCost: base.mpCost,
    lunge,
    hover: air,
    stopOnHit: true,
    pierce: false,
    arc: base.arc || st.arc ? {
      r: (base.arc?.r ?? sz(40)) * k,
      from: st.arc?.from ?? base.arc!.from,
      to: st.arc?.to ?? base.arc!.to,
      width: (base.arc?.width ?? sz(5)) * (weapon === 'sword' ? 1.6 : 1),
    } : undefined,
    projectile: base.projectile ? {
      ...base.projectile,
      damage: base.projectile.damage * dm,
      radius: base.projectile.radius * k,
      life: base.projectile.life * k, // reach = speed x life
      count: st.count, spread: st.spread,
    } : undefined,
  };
}

/** The wire spin slash (spec 11.5): same for every weapon; damage comes from the tuning. */
export function wireSpinAttack(damage: number): AttackData {
  return {
    id: 'wireSpin', weapon: 'thread', kind: 'wire', clip: 'wireSpin', startup: 0, active: 15, recovery: 0, damage,
    hitboxes: [], knockback: { x: 170, y: -150 }, hitstun: 30, hitstop: 4, shake: 2.5, cancelFrom: 0, speedMul: 1, pierce: true,
  };
}

export const totalFrames = (a: AttackData) => a.startup + a.active + a.recovery;
