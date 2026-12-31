import { Vec2 } from '../math/Vector2';
import type { AABB } from '../physics/Collision';
import type { Hurtbox } from '../combat/Hurtbox';
import type { EnemySpawn } from '../stages/StageData';
import type { Severed } from './Sever';
import { ENEMY_DEFS, type EnemyDef } from './EnemyDefs';
import { SwordGuard } from './HumanoidBoss';

export type AlertState = 'calm' | 'suspicious' | 'searching' | 'alert' | 'combat' | 'down';

export const ALERT_LABEL: Record<AlertState, string> = {
  calm: '평상시', suspicious: '의심', searching: '수색', alert: '경계', combat: '전투', down: '전투 불능',
};

/** Current enemy attack (also used to telegraph). */
export interface EnemyAttackState {
  id: string;
  frame: number;
  windup: number;
  active: number;
  recovery: number;
  hitDone: Set<number>;
  dir: number;
  /** extra data (targets etc.) */
  tx?: number;
  ty?: number;
}

let NEXT_ID = 1000;

export class Enemy {
  readonly id = NEXT_ID++;
  readonly def: EnemyDef;
  box: AABB;
  /** box position at the start of the last tick (render interpolation only). */
  prevX = 0;
  prevY = 0;
  vel = new Vec2();
  facing: 1 | -1 = 1;
  hp: number;
  grounded = false;

  alert: AlertState = 'calm';
  /** 0..1+ detection meter. */
  awareness = 0;
  lastSeen: { x: number; y: number } | null = null;
  /** Point of interest for suspicious/searching (noise, lure). */
  interest: { x: number; y: number } | null = null;
  alertTimer = 0;
  canSeePlayer = false;

  hitstun = 0;
  bindTimer = 0;
  /** Seconds during which binds have no effect (boss). */
  bindImmune = 0;
  stagger = 0;
  flash = 0;
  /** Training dummy sway: direction of the last hit and frames left (visual only). */
  hitDir = 0;
  hitSway = 0;
  downTimer = 0;
  /** Cut apart by a blade kill: the flying / lying parts (visual only, enemies/Sever.ts). */
  severed: Severed | null = null;
  /** Cutscene pose set by the story director (visual only; e.g. the doctor: 'phone', 'startled', 'turn'). */
  scriptPose: string | null = null;
  /** Frames since scriptPose changed (visual only). */
  scriptPoseTime = 0;
  /** Cutscene: drawn this many px above the floor (visual only; the executive held up by the collar). */
  scriptLift = 0;
  /** Frames until it can attack again. */
  cooldown = 0;
  attack: EnemyAttackState | null = null;
  aiTimer = 0;
  patrolDir: 1 | -1 = 1;
  /** Swallowed by a machine: nothing of it is left to draw or to drop. */
  lost = false;
  /** Beaten by her (not by a machine or a fall). */
  slain = false;
  /** Far away and calm: it stands still (`StageData.sleepFar`). */
  asleep = false;
  /** Its one draw for a recovery item was made (combat/Drops). */
  looted = false;
  /** Front shield of an AT shield robot: 0 = off, 1 = up. It stops blows from the front only while it is up. */
  shield = 0;
  /** Ticks since the shield last stopped something (visual only). */
  blocked = 99;
  /** Ticks she has been behind it (it turns only after a while), and the turn itself. */
  behind = 0;
  /** What a crawler holds on to. */
  surface: 'floor' | 'ceiling' | 'left' | 'right' = 'floor';
  /** Where a gun points (radians, world). */
  aim = 0;
  /** No contact damage right now (a boss hanging in its rig, a cutscene). */
  noContact = false;
  /** Behind the door of a cell, or part of the wall it hides in: nothing reaches it and it reaches nothing. */
  caged = false;
  /** Dropping in through a ceiling hatch (combat zone): no AI, no attacks, no contact until it is ready. */
  dropping = false;
  /** Just landed from a ceiling hatch on top of the player: no contact damage until they first separate
   * (STAGE 01 피드백 1: no unannounced hit right after the landing). */
  landGrace = false;
  /** The gravity field has it: coming down (`floor`: there is one to land on), then ticks it stays down. */
  pull: { t: number; floor: boolean } | null = null;
  heavy = 0;
  /** The hitstun it is in came from a walking cut or thrust. */
  cutInPassing = false;
  /** Ticks its steps are slower, and the share of speed left. */
  slowed = 0;
  slowTo = 1;
  /** Boss phase / misc state for AI. */
  phase = 0;
  /** Boss: recovering after an attack (takes hitstun). */
  vulnerable = false;
  /** Gravity disabled (boss rising). */
  floating = false;
  /** One-way platforms do not hold him (a boss coming down through them). */
  dropThrough = false;
  /** Knockback of his body contact (default: the ordinary one). */
  contactKnock: { knockbackX: number; knockbackY: number } | null = null;
  /** Boss: last pattern used (avoid immediate repeats). */
  lastPattern = '';
  patternIndex = 0;
  /** Humanoid boss: his invulnerability to swords after a sword attack (HumanoidBoss.ts). */
  readonly guard: SwordGuard | null;
  /** Nothing hurts him at all (cutscene, change of phase). Separate from `guard`. */
  immune = false;
  /** Called once, in the very tick he is beaten. */
  onDefeat: (() => void) | null = null;
  readonly hurtbox: Hurtbox;

  sizeScale = 1;

  constructor(public readonly spawn: EnemySpawn) {
    this.def = ENEMY_DEFS[spawn.kind];
    this.box = { x: 0, y: 0, w: this.def.w, h: this.def.h };
    this.hp = this.def.hp;
    this.lastPattern = '';
    this.patternIndex = 0;
    this.guard = this.def.humanoid ? new SwordGuard(this.def.humanoid.swordGuard) : null;
    this.hurtbox = { id: this.id, team: 'enemy', rect: this.box, active: true };
    this.reset();
  }

  /** Damage this enemy deals for a base value (its spawn's `damageMul`, applied once, at the source). */
  damage(base: number): number { return Math.round(base * (this.spawn.damageMul ?? 1)); }
  /** Contact damage (spawn override, else the def's value through `damage`). 0 stays 0. */
  contactDamage(): number { return this.def.contactDamage > 0 ? this.spawn.contactDamage ?? this.damage(this.def.contactDamage) : 0; }
  /** Bullet damage (spawn override, else `damage(base)`). */
  shotDamage(base: number): number { return this.spawn.shotDamage ?? this.damage(base); }

  get cx(): number { return this.box.x + this.box.w / 2; }
  get cy(): number { return this.box.y + this.box.h / 2; }
  get feetY(): number { return this.box.y + this.box.h; }
  get down(): boolean { return this.alert === 'down'; }
  /** Unaware enemies can be assassinated. */
  get unaware(): boolean { return this.alert === 'calm' || this.alert === 'suspicious'; }
  get bound(): boolean { return this.bindTimer > 0; }
  /** Can act this frame. */
  get canAct(): boolean { return !this.down && this.hitstun <= 0 && this.bindTimer <= 0 && this.stagger <= 0 && !this.pull && this.heavy <= 0; }

  /**
   * Touching this body hurts: not while it is down, bound, staggered or held down. Reeling normally counts as well, but not
   * from a cut made while walking: the blade ahead of her would clear the way through anybody (사용자 요청).
   */
  get hurtsToTouch(): boolean {
    return !this.caged && (this.canAct || (this.cutInPassing && !this.down && this.bindTimer <= 0 && this.stagger <= 0 && !this.pull && this.heavy <= 0));
  }

  /**
   * @param sizeScale debug body-size multiplier (1 = EnemyDefs size). Collider and drawing
   *   scale together; HP, damage and attack data are unchanged.
   */
  reset(sizeScale = this.sizeScale): void {
    this.lost = this.slain = this.looted = false;
    this.shield = this.behind = 0;
    this.pull = null;
    this.heavy = this.slowed = 0;
    this.cutInPassing = false;
    this.blocked = 99;
    this.sizeScale = sizeScale;
    this.box.w = Math.round(this.def.w * sizeScale);
    this.box.h = Math.round(this.def.h * sizeScale);
    const s = this.spawn;
    this.box.x = s.x - this.box.w / 2;
    this.box.y = (this.def.flying ? s.y - 40 : s.y) - this.box.h;
    if (s.mount === 'ceiling') this.box.y = s.y; else if (s.mount === 'left') { this.box.x = s.x; this.box.y = s.y - this.box.h / 2; } else if (s.mount === 'right') { this.box.x = s.x - this.box.w; this.box.y = s.y - this.box.h / 2; }
    this.aim = s.mount === 'ceiling' ? Math.PI / 2 : s.mount === 'right' ? Math.PI : s.mount === 'left' ? 0 : s.facing === 1 ? 0 : Math.PI;
    this.prevX = this.box.x;
    this.prevY = this.box.y;
    this.vel.set(0, 0);
    this.facing = s.facing ?? -1;
    this.hp = this.def.hp;
    this.lastPattern = '';
    this.patternIndex = 0;
    this.alert = 'calm';
    this.awareness = 0;
    this.lastSeen = null;
    this.interest = null;
    this.hitstun = this.bindTimer = this.bindImmune = this.stagger = this.flash = this.downTimer = 0;
    this.cooldown = 30;
    this.attack = null;
    this.aiTimer = 0;
    this.patrolDir = this.facing;
    this.phase = 0;
    this.vulnerable = false;
    this.floating = false;
    this.dropThrough = false;
    this.contactKnock = null;
    this.leaving = false;
    this.caged = !!s.cell || this.def.failure === 'lurker';
    this.surface = s.mount ?? 'floor';
    this.hurtbox.active = !this.def.untargetable && !this.caged;
    this.noContact = false;
    this.dropping = false;
    this.landGrace = false;
    this.severed = null;
    this.scriptLift = 0;
    this.immune = false;
    this.guard?.reset();
  }

  /** Its cell stands open / it has come out of the wall. */
  /** Let out of its cell: it comes out the way it looks, off a ledge if need be, before it thinks of anything else. */
  leaving = false;
  free(): void { this.caged = false; this.hurtbox.active = !this.def.untargetable; }

  /** Puts the enemy out of the fight. */
  incapacitate(): void {
    this.alert = 'down';
    this.attack = null;
    this.bindTimer = 0;
    this.hurtbox.active = false;
    this.downTimer = 0;
  }
}
