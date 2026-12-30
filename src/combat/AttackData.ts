import { sz } from '../config/CharacterScale';
import type { AttrId } from '../config/AtAbilities';
import { withSwordRecovery } from '../config/CombatBalance';
/** A box relative to the attacker's centre; x is mirrored by facing. */
export interface RelBox { x: number; y: number; w: number; h: number }

/** Every weapon. Which of them are in hand: one melee, one ranged and the bomb (config/Weapons, 무기 장착 시스템). */
export type WeaponId = 'sword' | 'spear' | 'needle' | 'gun' | 'bind';

/** A / S go round these three places: melee slot, ranged slot, bomb. Listed with the weapons she begins with. */
export const WEAPONS: WeaponId[] = ['sword', 'needle', 'bind'];
export const ALL_WEAPONS: readonly WeaponId[] = ['sword', 'spear', 'needle', 'gun', 'bind'];

export const WEAPON_LABELS: Record<WeaponId, string> = {
  sword: '실 검', spear: '실 창', needle: '실 바늘', gun: '실 총', bind: '실 구속 폭탄',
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
  /** Forward velocity during startup+active (dash attack rush). */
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
  /** Hits every target in the hitbox; otherwise also true: listed for clarity. */
  pierce?: boolean;
  /**
   * Dash attack: hits the FIRST enemy only (no pierce), and the forward rush
   * stops on that hit. In the air the rush holds the height (no gravity drop).
   */
  stopOnHit?: boolean;
  hover?: boolean;
  /**
   * Sword attacks: movement stiffness (frames) at the start of the recovery (config/CombatBalance).
   * During it the horizontal speed is 0 and jump / dash / wire are locked; the next attack waits for
   * the whole recovery.
   */
  stiff?: number;
  /** Ground impact event at the active start (charge sword slam): effect now, a hook for future marks. */
  groundImpact?: boolean;
  /**
   * Laid over whatever she is doing (gun; spear on a dash): the movement goes on untouched, leaving the ground
   * or dashing does not end it, and nothing is locked. Its recovery holds back the next attack only.
   */
  free?: boolean;
  /** Seconds until this weapon can fire again. Counted by the controller through every state; nothing resets it. */
  cooldown?: number;
  /**
   * No projectile: on the first tick of the attack everything on a straight line from the muzzle is hit once.
   * `range` / `height` in world px; `pierce` = enemies the shot goes through (0: it ends at the first one).
   */
  hitscan?: { range: number; height: number; pierce: number };
  /** Straight thrust: the reach ends at solid terrain, and `fx` is drawn exactly as far as it reaches. */
  thrust?: { fx: 'thrust1' | 'thrust2' | 'thrustCharge' };
  /**
   * Technique of an absorbed AT ability: paid with special AT when it starts. Without it the same movement comes
   * out bare: no attribute, no field, `plain` damage.
   */
  tech?: AttrId;
  plain?: number;
  /** The attribute this very blow carries (set when it is paid). */
  attr?: AttrId;
  /** She drops straight down with it; the hit window lasts until she lands. */
  plunge?: boolean;
  /** Sound when the hit window opens (weapons that have one). */
  sound?: string;
}

const A = (a: Omit<AttackData, 'cancelFrom'> & { cancelFrom?: number }): AttackData =>
  ({ ...a, cancelFrom: a.cancelFrom ?? a.startup + a.active + 2 });

// Sword hit shapes follow their slash effects ("베기 이펙트에 맞게"): about 85-90% of the effect's
// forward reach and its main height (body-centre units of the 64px figure, x1.5 at runtime). The
// effect tails that trail behind her do not hit. Charged slashes already matched their effect.
const RAW_ATTACKS: Record<string, AttackData> = {
  // ---------------------------------------------------------------- sword
  sword1: A({
    id: 'sword1', weapon: 'sword', kind: 'ground', clip: 'slash1', startup: 3, active: 4, recovery: 11, damage: 15,
    hitboxes: [{ x: 0, y: -31, w: 52, h: 44 }], knockback: { x: 90, y: -40 }, hitstun: 20, hitstop: 3, shake: 1.2,
    next: 'sword2', comboWindow: 12, speedMul: 0.15, arc: { r: 34, from: -110, to: 40, width: 5 },
  }),
  // walking slash (X while ←/→ is held on the ground): the 1st hit's horizontal cut on the upper body
  // only, the legs keep walking (speedMul 1 = normal move speed). One hit, no combo. Same damage and
  // frames as sword1.
  swordWalk: A({
    id: 'swordWalk', weapon: 'sword', kind: 'ground', clip: 'slashWalk', startup: 3, active: 4, recovery: 11, damage: 15,
    hitboxes: [{ x: 0, y: -31, w: 52, h: 44 }], knockback: { x: 90, y: -40 }, hitstun: 20, hitstop: 3, shake: 1.2,
    speedMul: 1, arc: { r: 34, from: -110, to: 40, width: 5 },
  }),
  sword2: A({
    id: 'sword2', weapon: 'sword', kind: 'ground', clip: 'slash2', startup: 3, active: 4, recovery: 11, damage: 18,
    hitboxes: [{ x: 0, y: -48, w: 67, h: 62 }], knockback: { x: 110, y: -30 }, hitstun: 20, hitstop: 3, shake: 1.2,
    next: 'sword3', comboWindow: 12, speedMul: 0.15, arc: { r: 36, from: 60, to: -40, width: 5 },
  }),
  sword3: A({
    id: 'sword3', weapon: 'sword', kind: 'ground', clip: 'slash3', startup: 4, active: 5, recovery: 16, damage: 27,
    hitboxes: [{ x: -2, y: -59, w: 75, h: 75 }], knockback: { x: 180, y: -330 }, hitstun: 34, hitstop: 6, shake: 2.5,
    speedMul: 0.1, cancelFrom: 14, arc: { r: 40, from: 70, to: -150, width: 7 },
  }),
  swordAir: A({
    id: 'swordAir', weapon: 'sword', kind: 'air', clip: 'airSlash', startup: 3, active: 9, recovery: 6, damage: 17,
    hitboxes: [{ x: -14, y: -44, w: 68, h: 64 }], knockback: { x: 90, y: -160 }, hitstun: 24, hitstop: 3, shake: 1.2,
    speedMul: 1, cancelFrom: 6, arc: { r: 36, from: -150, to: 100, width: 5 },
  }),
  // free-air sword attack = spin slash (same look as the wire spin): 10 frames, hit on effect frames
  // 3-6 (startup 2, active 4, recovery 4 at the default spin settings); damage / knockback of swordAir.
  // On a wall / ceiling the sword air attack stays swordAir (no free spin there).
  swordSpin: A({
    id: 'swordSpin', weapon: 'sword', kind: 'air', clip: 'airSlash', startup: 2, active: 4, recovery: 4, damage: 17,
    hitboxes: [{ x: -62, y: -62, w: 124, h: 124 }], knockback: { x: 90, y: -160 }, hitstun: 24, hitstop: 3, shake: 1.2,
    speedMul: 1, cancelFrom: 6, omni: true, spin: true,
  }),
  swordCharge: A({
    id: 'swordCharge', weapon: 'sword', kind: 'charge', clip: 'chargeSlash', startup: 8, active: 7, recovery: 18, damage: 60,
    hitboxes: [{ x: -6, y: -56, w: 86, h: 76 }], knockback: { x: 320, y: -240 }, hitstun: 45, hitstop: 8, shake: 4,
    speedMul: 0.1, cancelFrom: 22, mpCost: 15, arc: { r: 60, from: -110, to: 75, width: 11 }, groundImpact: true,
  }),
  // ---------------------------------------------------------------- needle
  needle1: A({
    id: 'needle1', weapon: 'needle', kind: 'ground', clip: 'needle', startup: 3, active: 1, recovery: 8, damage: 0,
    hitboxes: [], knockback: { x: 50, y: -20 }, hitstun: 12, hitstop: 1, shake: 0.4,
    speedMul: 0.6, cancelFrom: 5, projectile: { kind: 'needle', speed: 660, damage: 4, life: 0.7, radius: 3 },
  }),
  needleAir: A({
    id: 'needleAir', weapon: 'needle', kind: 'air', clip: 'needleAir', startup: 3, active: 1, recovery: 8, damage: 0,
    hitboxes: [], knockback: { x: 50, y: -20 }, hitstun: 12, hitstop: 1, shake: 0.4,
    speedMul: 1, cancelFrom: 5, projectile: { kind: 'needle', speed: 660, damage: 4, life: 0.7, radius: 3 },
  }),
  needleCharge: A({
    id: 'needleCharge', weapon: 'needle', kind: 'charge', clip: 'needleBurst', startup: 5, active: 1, recovery: 14, damage: 0,
    hitboxes: [], knockback: { x: 80, y: -40 }, hitstun: 16, hitstop: 2, shake: 1.5,
    speedMul: 0.6, cancelFrom: 10, mpCost: 15, projectile: { kind: 'needle', speed: 680, damage: 4, life: 0.8, radius: 3, count: 5, spread: 40 },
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
  // ---------------------------------------------------------------- spear (실 창)
  // Reach against the sword hit of the same place in the combo: x1.77 and x1.61; height 45% and 39%; both hits
  // together 48 = 80% of the sword's 60. She stays where she is: no attack of the spear moves her.
  spear1: A({
    id: 'spear1', weapon: 'spear', kind: 'ground', clip: 'thrust1', startup: 4, active: 3, recovery: 10, damage: 20,
    hitboxes: [{ x: 0, y: -19, w: 92, h: 20 }], knockback: { x: 110, y: -20 }, hitstun: 18, hitstop: 3, shake: 1,
    next: 'spear2', comboWindow: 14, speedMul: 0.15, thrust: { fx: 'thrust1' }, sound: 'spearThrust',
  }),
  spear2: A({
    id: 'spear2', weapon: 'spear', kind: 'ground', clip: 'thrust2', startup: 6, active: 4, recovery: 16, damage: 28,
    hitboxes: [{ x: 0, y: -19, w: 108, h: 24 }], knockback: { x: 230, y: -60 }, hitstun: 28, hitstop: 5, shake: 2,
    speedMul: 0.1, thrust: { fx: 'thrust2' }, sound: 'spearThrust2',
  }),
  // X while walking: the first thrust on the upper body, the legs keep walking (as the sword's walking slash)
  spearWalk: A({
    id: 'spearWalk', weapon: 'spear', kind: 'ground', clip: 'thrustWalk', startup: 4, active: 3, recovery: 10, damage: 20,
    hitboxes: [{ x: 0, y: -19, w: 92, h: 20 }], knockback: { x: 110, y: -20 }, hitstun: 18, hitstop: 3, shake: 1,
    speedMul: 1, thrust: { fx: 'thrust1' }, sound: 'spearThrust',
  }),
  spearAir: A({
    id: 'spearAir', weapon: 'spear', kind: 'air', clip: 'thrustAir', startup: 4, active: 4, recovery: 12, damage: 16,
    hitboxes: [{ x: 0, y: -17, w: 90, h: 20 }], knockback: { x: 100, y: -80 }, hitstun: 20, hitstop: 3, shake: 1,
    speedMul: 1, cancelFrom: 0, thrust: { fx: 'thrust1' }, sound: 'spearThrust',
  }),
  // held out during a dash: the dash itself is untouched (speed, length, jump out of it), nothing is added to it
  spearDash: A({
    id: 'spearDash', weapon: 'spear', kind: 'ground', clip: 'thrustDash', startup: 3, active: 8, recovery: 8, damage: 26,
    hitboxes: [{ x: 0, y: -14, w: 96, h: 20 }], knockback: { x: 240, y: -60 }, hitstun: 24, hitstop: 4, shake: 1.6,
    speedMul: 1, cancelFrom: 0, free: true, thrust: { fx: 'thrust1' }, sound: 'spearThrust',
  }),
  // charged thrust: the spear grows, she does not move. Reach x1.78 of the first thrust, x1.52 of the second
  spearCharge: A({
    id: 'spearCharge', weapon: 'spear', kind: 'charge', clip: 'thrustCharge', startup: 7, active: 6, recovery: 22, damage: 50,
    hitboxes: [{ x: 0, y: -20, w: 164, h: 26 }], knockback: { x: 340, y: -120 }, hitstun: 42, hitstop: 8, shake: 3.5,
    speedMul: 0, thrust: { fx: 'thrustCharge' }, sound: 'spearCharged',
  }),
  // ---------------------------------------------------------------- techniques of absorbed AT (config/AtAbilities)
  // 내려꽂아 베기: `active` runs on until she lands. The sword cuts wide round her, the spear is long and narrow.
  swordPlunge: A({
    id: 'swordPlunge', weapon: 'sword', kind: 'air', clip: 'plungeSword', startup: 7, active: 4, recovery: 16, damage: 28, plain: 20,
    hitboxes: [{ x: -26, y: -8, w: 52, h: 46 }], knockback: { x: 120, y: -140 }, hitstun: 30, hitstop: 4, shake: 2, speedMul: 1, tech: 'gravity', plunge: true, omni: true, sound: 'plungeDrop',
  }),
  spearPlunge: A({
    id: 'spearPlunge', weapon: 'spear', kind: 'air', clip: 'plungeSpear', startup: 7, active: 4, recovery: 18, damage: 30, plain: 22,
    hitboxes: [{ x: -11, y: -6, w: 22, h: 64 }], knockback: { x: 90, y: -90 }, hitstun: 30, hitstop: 4, shake: 2, speedMul: 1, tech: 'gravity', plunge: true, omni: true, sound: 'plungeDrop',
  }),
  // 화염 올려베기: feet on the floor, ahead of her and high above. The spear reaches higher and is narrower.
  swordRise: A({
    id: 'swordRise', weapon: 'sword', kind: 'ground', clip: 'riseSword', startup: 6, active: 6, recovery: 18, damage: 40, plain: 18,
    hitboxes: [{ x: -4, y: -74, w: 66, h: 94 }], knockback: { x: 120, y: -300 }, hitstun: 34, hitstop: 6, shake: 2.5, speedMul: 0, tech: 'flame', sound: 'riseSwing',
  }),
  spearRise: A({
    id: 'spearRise', weapon: 'spear', kind: 'ground', clip: 'riseSpear', startup: 7, active: 6, recovery: 20, damage: 38, plain: 20,
    hitboxes: [{ x: 4, y: -96, w: 58, h: 112 }], knockback: { x: 90, y: -320 }, hitstun: 34, hitstop: 6, shake: 2.5, speedMul: 0, tech: 'flame', sound: 'riseSwing',
  }),
  // ---------------------------------------------------------------- gun (실 총): damage 10 is fixed by the design
  gunShot: A({
    id: 'gunShot', weapon: 'gun', kind: 'ground', clip: 'gunShot', startup: 0, active: 1, recovery: 9, damage: 10,
    hitboxes: [], knockback: { x: 60, y: -20 }, hitstun: 12, hitstop: 2, shake: 0.6,
    speedMul: 1, cancelFrom: 0, stiff: 0, free: true, cooldown: 0.6, hitscan: { range: 340, height: 10, pierce: 0 }, sound: 'gunShot',
  }),
  gunAir: A({
    id: 'gunAir', weapon: 'gun', kind: 'air', clip: 'gunAir', startup: 0, active: 1, recovery: 9, damage: 10,
    hitboxes: [], knockback: { x: 60, y: -20 }, hitstun: 12, hitstop: 2, shake: 0.6,
    speedMul: 1, cancelFrom: 0, stiff: 0, free: true, cooldown: 0.6, hitscan: { range: 340, height: 10, pierce: 0 }, sound: 'gunShot',
  }),
  gunDash: A({
    id: 'gunDash', weapon: 'gun', kind: 'ground', clip: 'gunDash', startup: 0, active: 1, recovery: 9, damage: 10,
    hitboxes: [], knockback: { x: 60, y: -20 }, hitstun: 12, hitstop: 2, shake: 0.6,
    speedMul: 1, cancelFrom: 0, stiff: 0, free: true, cooldown: 0.6, hitscan: { range: 340, height: 10, pierce: 0 }, sound: 'gunShot',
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
  ...withSwordRecovery(a),
  hitboxes: a.hitboxes.map(scaleBox),
  arc: a.arc ? { ...a.arc, r: sz(a.arc.r), width: sz(a.arc.width) } : undefined,
  bindRadius: a.bindRadius !== undefined ? sz(a.bindRadius) : undefined,
  projectile: a.projectile ? { ...a.projectile, radius: sz(a.projectile.radius) } : undefined,
}]));

/**
 * Attack ids per weapon.
 * - `charge`: released after a full charge, on the ground only (null: holding X does nothing). No weapon charges in
 *   the air (차지 근거리 공격 12.3).
 * - `walk`: X while moving on the ground (one attack, the legs keep walking; the combo is standing only).
 * - `airSpin`: used in free air (not on a wall / ceiling) instead of `air`.
 * - `dash`: laid over the dash. Without it the dash attack is built from the basic attack (`buildDashAttack`).
 */
export interface WeaponMoves { ground: string; air: string; charge: string | null; /** ↓ + X in the air / ↑ + X on the floor, once the ability is hers. */ plunge?: string; rise?: string; walk?: string; airSpin?: string; dash?: string }
export const WEAPON_MOVES: Record<WeaponId, WeaponMoves> = {
  sword: { ground: 'sword1', air: 'swordAir', charge: 'swordCharge', walk: 'swordWalk', airSpin: 'swordSpin', plunge: 'swordPlunge', rise: 'swordRise' },
  spear: { ground: 'spear1', air: 'spearAir', charge: 'spearCharge', walk: 'spearWalk', dash: 'spearDash', plunge: 'spearPlunge', rise: 'spearRise' },
  needle: { ground: 'needle1', air: 'needleAir', charge: 'needleCharge' },
  gun: { ground: 'gunShot', air: 'gunAir', charge: null, dash: 'gunDash' },
  bind: { ground: 'bind1', air: 'bindAir', charge: null },
};
export const isMelee = (w: string): boolean => w === 'sword' || w === 'spear';

/** Whether holding X charges this weapon. */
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
 * - sword: a wide forward slash (the arc sweeps the whole front).
 * - needle: two needles from the hand.  - bind: the bomb thrown forward-up (parabola).
 */
const DASH_STYLE: Partial<Record<WeaponId, {
  clip: string; knockback: { x: number; y: number }; arc?: { from: number; to: number };
  count?: number; spread?: number;
}>> = {
  sword: { clip: 'dashAtkSword', knockback: { x: 260, y: -80 }, arc: { from: -95, to: 70 } },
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
  const st = DASH_STYLE[weapon] ?? DASH_STYLE.sword!; // weapons with a dash move of their own never come here
  const k = t.dashAttackRangeMul, dm = t.dashAttackDamageMul;
  const startup = frameCount(t.dashAttackStartup), active = frameCount(t.dashAttackDuration), recovery = frameCount(t.dashAttackRecovery);
  const total = startup + active + recovery;
  return withSwordRecovery({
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
  });
}

/** The wire spin slash (spec 11.5): same for every weapon; damage comes from the tuning. */
export function wireSpinAttack(damage: number): AttackData {
  return {
    id: 'wireSpin', weapon: 'thread', kind: 'wire', clip: 'wireSpin', startup: 0, active: 15, recovery: 0, damage,
    hitboxes: [], knockback: { x: 170, y: -150 }, hitstun: 30, hitstop: 4, shake: 2.5, cancelFrom: 0, speedMul: 1, pierce: true,
  };
}

export const totalFrames = (a: AttackData) => a.startup + a.active + a.recovery;
