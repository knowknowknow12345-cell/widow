import { bs, es } from '../config/CharacterScale';
import type { EnemyKind } from '../stages/StageData';
import type { HumanoidBossDef } from './HumanoidBoss';
import type { Affinity, AttrId } from '../config/AtAbilities';

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  w: number;
  h: number;
  hp: number;
  /** Training dummy: never loses HP. */
  infinite?: boolean;
  elite?: boolean;
  boss?: boolean;
  flying?: boolean;
  /** Does not move at all (training target). */
  stationary?: boolean;
  speed: number;
  /** Multiplier applied to thread-bind duration (1 = full, 0.35 = strong resistance). */
  bindResist: number;
  /** Assassination effect. Bosses never die instantly. */
  assassinate: 'kill' | 'damage' | 'none';
  /** Knockback multiplier. */
  weight: number;
  sightRange: number;
  /** Half angle of the vision cone in degrees. */
  sightAngle: number;
  contactDamage: number;
  color: string;
  /** Has AI (dummies don't). */
  ai: boolean;
  /** Hideout training dummy (worn humanoid figure on a stand, 명세 11). */
  training?: boolean;
  /** 4th raid: facility guard look (EnemyRenderer) and its own attack table entries. */
  guard?: boolean;
  /** Opening cutscene only: the doctor (never fights; the director poses him). */
  story?: boolean;
  /** Shooter AI (keeps its distance, fires `shot`). */
  ranged?: boolean;
  /** Attack ids (ENEMY_ATTACKS) overriding the defaults (meleeSwing / shoot). */
  swing?: string;
  shot?: string;
  /** Frames between attacks (default by type). */
  attackCooldown?: number;
  /** Never hit or targeted (story actors that must not be attacked before their scene). */
  untargetable?: boolean;
  /** STAGE 01: fixed defence turret (TurretAI). */
  turret?: boolean;
  /** STAGE 01: the AT-powered defence system (AtBossAI, its own renderer and boss bar). */
  atBoss?: boolean;
  /** STAGE 02: harbour soldier and his weapon (PortAI; 'melee' uses the ordinary melee AI). */
  port?: 'melee' | 'rifle' | 'shotgun' | 'bomber';
  /** AT-armed robot (STAGE 03 명세 9): its brain is in AtRobots.ts, its look in rendering/foundry. Usable in any stage. */
  /** Failed subject of the laboratory (STAGE 04 명세 15–19): brain in Failures.ts. Usable in any stage. */
  failure?: 'walker' | 'crawler' | 'shell' | 'spitter' | 'lurker';
  /** Share of the damage a blow from the front does (a carapace). */
  front?: number;
  /** What a blow with a blade does to it more. */
  soft?: number;
  robot?: 'flyer' | 'shield' | 'crusher' | 'turret';
  /** Heavy: a blow neither stops its attack nor makes it reel. */
  armored?: boolean;
  /** Humanoid boss: phases, boss bar and the sword guard (HumanoidBoss.ts). */
  humanoid?: HumanoidBossDef;
  /** How it takes blows of an attribute (none given: ordinary). */
  affinity?: Partial<Record<AttrId, Affinity>>;
  /** Boss: his own answer to the gravity field. His steps get this slow for so long; nothing else of him changes. */
  gravityBoss?: { slow: number; time: number };
  /** `w` / `h` are final px (not scaled by bs / es). */
  finalSize?: boolean;
}

const RAW_DEFS: Record<EnemyKind, EnemyDef> = {
  dummy: { kind: 'dummy', name: '훈련 표적', w: 18, h: 44, hp: 120, stationary: true, speed: 0, bindResist: 1, assassinate: 'kill', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#8a6d4a', ai: false },
  infiniteDummy: { kind: 'infiniteDummy', name: '무한 체력 표적', w: 18, h: 44, hp: 9999, infinite: true, stationary: true, speed: 0, bindResist: 1, assassinate: 'damage', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6a8a4a', ai: false },
  // test map only: shows what an attribute it cannot stand does to it
  flameDummy: { kind: 'flameDummy', name: '화염 약점 표적', w: 18, h: 44, hp: 9999, infinite: true, stationary: true, speed: 0, bindResist: 1, assassinate: 'damage', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#4a7f9a', ai: false, affinity: { flame: 'weak' } },
  // hideout training dummies (명세 11): never destroyed, never attack, no contact damage, never move.
  // 58 px pre-scale -> 104 px, a little taller than the 96 px heroine.
  trainingDummy: { kind: 'trainingDummy', name: '훈련용 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6b5a48', ai: false },
  trainingDummyHigh: { kind: 'trainingDummyHigh', name: '높은 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6b5a48', ai: false },
  trainingDummyFar: { kind: 'trainingDummyFar', name: '원거리 표적 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#5a4a5e', ai: false },
  melee: { kind: 'melee', name: '근접형', w: 16, h: 50, hp: 60, speed: 85, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 200, sightAngle: 50, contactDamage: 8, color: '#5c6a7a', ai: true },
  patrol: { kind: 'patrol', name: '순찰병', w: 16, h: 50, hp: 60, speed: 55, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 190, sightAngle: 40, contactDamage: 8, color: '#4c5a70', ai: true },
  ranged: { kind: 'ranged', name: '원거리형', w: 16, h: 50, hp: 45, speed: 60, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 300, sightAngle: 55, contactDamage: 6, color: '#6a5a7a', ai: true },
  flyer: { kind: 'flyer', name: '공중형', w: 20, h: 18, hp: 35, flying: true, speed: 110, bindResist: 1, assassinate: 'kill', weight: 1.3, sightRange: 260, sightAngle: 180, contactDamage: 10, color: '#7a4a6a', ai: true },
  elite: { kind: 'elite', name: '엘리트', w: 22, h: 60, hp: 220, elite: true, speed: 70, bindResist: 0.45, assassinate: 'damage', weight: 0.4, sightRange: 230, sightAngle: 55, contactDamage: 10, color: '#8a3a3a', ai: true },
  // 4th raid (오프닝 전면 개편 9, 21). The doctor: one hit, no AI, no contact damage (cutscene only).
  doctor: { kind: 'doctor', name: '박사', w: 16, h: 50, hp: 1, story: true, stationary: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.8, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#e8e4dc', ai: false },
  // early guards: low HP, slow telegraphed swings (34-frame wind-up), low damage
  guard: { kind: 'guard', name: '경비원', w: 16, h: 50, hp: 30, guard: true, swing: 'guardSwing', attackCooldown: 70, speed: 70, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 260, sightAngle: 60, contactDamage: 5, color: '#2e3f55', ai: true },
  guardRanged: { kind: 'guardRanged', name: '경비원 (사격)', w: 16, h: 50, hp: 24, guard: true, ranged: true, shot: 'guardShoot', attackCooldown: 95, speed: 55, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 360, sightAngle: 60, contactDamage: 4, color: '#34465c', ai: true },
  guardElite: { kind: 'guardElite', name: '정예 경비원', w: 18, h: 54, hp: 70, guard: true, swing: 'guardEliteSwing', attackCooldown: 55, speed: 80, bindResist: 0.7, assassinate: 'damage', weight: 0.6, sightRange: 280, sightAngle: 60, contactDamage: 7, color: '#3a2e48', ai: true },
  // STAGE 01 (승사전자). Turret: floor-mounted, fixed facing, aims with a visible line, then fires one
  // energy bolt along the locked line. No contact damage (it is a fixture you can stand next to).
  turret: { kind: 'turret', name: '자동 방어 포탑', w: 16, h: 13, hp: 36, turret: true, stationary: true, speed: 0, bindResist: 0.6, assassinate: 'kill', weight: 0, sightRange: 300, sightAngle: 70, contactDamage: 0, color: '#c8d0d8', ai: true, attackCooldown: 100 },
  // The boss: a large industrial robot. Body collider ≈ 2.2× Widow's height (the sprite is bigger;
  // arms and effects are drawn outside it). Sizes are final px (not scaled by bs/es).
  atBoss: { kind: 'atBoss', name: 'AT 구동 방어 시스템', w: 96, h: 176, hp: 900, boss: true, atBoss: true, speed: 0, bindResist: 0, assassinate: 'none', weight: 0, sightRange: 4000, sightAngle: 180, contactDamage: 10, color: '#dfe6ee', ai: true },
  // The executive (story actor of the interrogation; never fights, cannot be hit).
  chief: { kind: 'chief', name: '최고 책임자', w: 16, h: 50, hp: 1, story: true, untargetable: true, stationary: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.8, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#2a2f3a', ai: false },
  // STAGE 02 (천항그룹) harbour soldiers (명세 21–26). HP and damage on STAGE 01's scale: contact 20, a single shot 30.
  portMelee: { kind: 'portMelee', name: '항만 전투원 (근접)', w: 16, h: 50, hp: 30, port: 'melee', swing: 'portBaton', attackCooldown: 60, speed: 95, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 300, sightAngle: 65, contactDamage: 20, color: '#1d2a44', ai: true },
  portRifle: { kind: 'portRifle', name: '항만 전투원 (연발 사격)', w: 16, h: 50, hp: 24, port: 'rifle', speed: 60, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 380, sightAngle: 75, contactDamage: 20, color: '#1d2a44', ai: true },
  portShotgun: { kind: 'portShotgun', name: '항만 전투원 (샷건)', w: 17, h: 51, hp: 40, port: 'shotgun', speed: 80, bindResist: 1, assassinate: 'kill', weight: 0.9, sightRange: 280, sightAngle: 70, contactDamage: 20, color: '#1d2a44', ai: true },
  portBomber: { kind: 'portBomber', name: '항만 전투원 (폭탄)', w: 16, h: 50, hp: 24, port: 'bomber', speed: 55, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 340, sightAngle: 80, contactDamage: 20, color: '#1d2a44', ai: true },
  // STAGE 03: the AT-armed machines (명세 9). HP as in the first test values of the user; contact and shots raised at the user's word (flyer x3, ground x2, every shot 30); a stage may scale them per spawn.
  atFlyer: { kind: 'atFlyer', name: 'AT 탄환 비행 로봇', w: 40, h: 34, finalSize: true, hp: 35, robot: 'flyer', flying: true, speed: 105, bindResist: 1, assassinate: 'kill', weight: 0.9, sightRange: 380, sightAngle: 180, contactDamage: 24, color: '#8a93a6', ai: true, attackCooldown: 84 },
  atShield: { kind: 'atShield', name: 'AT 방패 로봇', w: 36, h: 94, finalSize: true, hp: 60, robot: 'shield', speed: 66, bindResist: 0.8, assassinate: 'kill', weight: 0.5, sightRange: 330, sightAngle: 75, contactDamage: 20, color: '#6f7686', ai: true, attackCooldown: 56 },
  atCrusher: { kind: 'atCrusher', name: '압쇄 로봇', w: 60, h: 108, finalSize: true, hp: 90, robot: 'crusher', armored: true, speed: 44, bindResist: 0.5, assassinate: 'damage', weight: 0.12, sightRange: 320, sightAngle: 80, contactDamage: 20, color: '#a5603a', ai: true, attackCooldown: 44 },
  atTurret: { kind: 'atTurret', name: 'AT 고정 포탑', w: 30, h: 30, finalSize: true, hp: 30, robot: 'turret', stationary: true, speed: 0, bindResist: 0.6, assassinate: 'kill', weight: 0, sightRange: 360, sightAngle: 180, contactDamage: 0, color: '#8a93a6', ai: true, attackCooldown: 96 },
  // STAGE 04: failed subjects. HP between a guard (30) and the crushing robot (90); contact 20 as everywhere
  bioWalker: { kind: 'bioWalker', name: '일반형 실패체', w: 30, h: 88, finalSize: true, hp: 45, failure: 'walker', speed: 112, bindResist: 1, assassinate: 'kill', weight: 0.9, sightRange: 340, sightAngle: 85, contactDamage: 20, color: '#8fa38f', ai: true, attackCooldown: 40 },
  bioCrawler: { kind: 'bioCrawler', name: '포복형 실패체', w: 40, h: 36, finalSize: true, hp: 30, failure: 'crawler', speed: 96, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 330, sightAngle: 180, contactDamage: 20, color: '#8a9c92', ai: true, attackCooldown: 50 },
  bioShell: { kind: 'bioShell', name: '갑피형 실패체', w: 54, h: 100, finalSize: true, hp: 90, failure: 'shell', front: 0.3, armored: true, speed: 46, bindResist: 0.6, assassinate: 'damage', weight: 0.15, sightRange: 320, sightAngle: 85, contactDamage: 20, color: '#6f7d74', ai: true, attackCooldown: 40 },
  bioSpitter: { kind: 'bioSpitter', name: '분비형 실패체', w: 40, h: 80, finalSize: true, hp: 40, failure: 'spitter', soft: 1.4, speed: 34, bindResist: 1, assassinate: 'kill', weight: 0.7, sightRange: 400, sightAngle: 100, contactDamage: 20, color: '#9cb08c', ai: true, attackCooldown: 96 },
  bioLurker: { kind: 'bioLurker', name: '잠복형 실패체', w: 32, h: 84, finalSize: true, hp: 38, failure: 'lurker', speed: 104, bindResist: 1, assassinate: 'kill', weight: 0.9, sightRange: 340, sightAngle: 120, contactDamage: 20, color: '#7f9488', ai: true, attackCooldown: 44 },
  // The boss of STAGE 02: about 205 cm next to her 96 px (= 168 cm)
  victorCross: {
    kind: 'victorCross', name: '빅터 크로스', w: 46, h: 112, finalSize: true, hp: 600, boss: true, speed: 120, bindResist: 0, assassinate: 'none', weight: 0,
    sightRange: 4000, sightAngle: 180, contactDamage: 30, color: '#7b46d8', ai: true,
    humanoid: { title: 'VICTOR CROSS', grade: 'GRADE 03', phaseHp: 300, swordGuard: 0.8 },
  },
  // The boss of STAGE 03: hers are the hammer and the fire. Flame does little to her, the gravity field only slows her steps
  furnace: {
    kind: 'furnace', name: 'FURNACE', w: 38, h: 94, finalSize: true, hp: 600, boss: true, speed: 330, bindResist: 0, assassinate: 'none', weight: 0,
    sightRange: 4000, sightAngle: 180, contactDamage: 30, color: '#d8622a', ai: true, affinity: { flame: 'resist' }, gravityBoss: { slow: 0.7, time: 1.6 },
    humanoid: { title: 'FURNACE', grade: 'IGNITION', phaseHp: 300, swordGuard: 0.8 },
  },
  boss: { kind: 'boss', name: '중력술사 (임시 보스)', w: 34, h: 78, hp: 1400, boss: true, speed: 90, bindResist: 0.15, assassinate: 'none', weight: 0.08, sightRange: 2000, sightAngle: 180, contactDamage: 12, color: '#6d4ac2', ai: true },
};

/** Body sizes scaled for the 96px heroine (ENEMY_SCALE); everything else unchanged. */
export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = Object.fromEntries(
  Object.entries(RAW_DEFS).map(([k, d]) => [k, d.atBoss || d.finalSize ? d : d.boss ? { ...d, w: bs(d.w), h: bs(d.h) } : { ...d, w: es(d.w), h: es(d.h) }]),
) as Record<EnemyKind, EnemyDef>;
