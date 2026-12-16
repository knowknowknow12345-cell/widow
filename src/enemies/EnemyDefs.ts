import { bs, es } from '../config/CharacterScale';
import type { EnemyKind } from '../stages/StageData';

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
}

const RAW_DEFS: Record<EnemyKind, EnemyDef> = {
  dummy: { kind: 'dummy', name: '훈련 표적', w: 18, h: 44, hp: 120, stationary: true, speed: 0, bindResist: 1, assassinate: 'kill', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#8a6d4a', ai: false },
  infiniteDummy: { kind: 'infiniteDummy', name: '무한 체력 표적', w: 18, h: 44, hp: 9999, infinite: true, stationary: true, speed: 0, bindResist: 1, assassinate: 'damage', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6a8a4a', ai: false },
  // hideout training dummies (명세 11): never destroyed, never attack, no contact damage, never move.
  // 58 px pre-scale -> 104 px, a little taller than the 96 px heroine.
  trainingDummy: { kind: 'trainingDummy', name: '훈련용 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6b5a48', ai: false },
  trainingDummyHigh: { kind: 'trainingDummyHigh', name: '높은 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#6b5a48', ai: false },
  trainingDummyFar: { kind: 'trainingDummyFar', name: '원거리 표적 허수아비', w: 22, h: 58, hp: 9999, infinite: true, stationary: true, training: true, speed: 0, bindResist: 1, assassinate: 'none', weight: 0.3, sightRange: 0, sightAngle: 0, contactDamage: 0, color: '#5a4a5e', ai: false },
  melee: { kind: 'melee', name: '근접형', w: 16, h: 50, hp: 60, speed: 85, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 200, sightAngle: 50, contactDamage: 0, color: '#5c6a7a', ai: true },
  patrol: { kind: 'patrol', name: '순찰병', w: 16, h: 50, hp: 60, speed: 55, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 190, sightAngle: 40, contactDamage: 0, color: '#4c5a70', ai: true },
  ranged: { kind: 'ranged', name: '원거리형', w: 16, h: 50, hp: 45, speed: 60, bindResist: 1, assassinate: 'kill', weight: 1, sightRange: 300, sightAngle: 55, contactDamage: 0, color: '#6a5a7a', ai: true },
  flyer: { kind: 'flyer', name: '공중형', w: 20, h: 18, hp: 35, flying: true, speed: 110, bindResist: 1, assassinate: 'kill', weight: 1.3, sightRange: 260, sightAngle: 180, contactDamage: 10, color: '#7a4a6a', ai: true },
  elite: { kind: 'elite', name: '엘리트', w: 22, h: 60, hp: 220, elite: true, speed: 70, bindResist: 0.45, assassinate: 'damage', weight: 0.4, sightRange: 230, sightAngle: 55, contactDamage: 0, color: '#8a3a3a', ai: true },
  boss: { kind: 'boss', name: '중력술사 (임시 보스)', w: 34, h: 78, hp: 1400, boss: true, speed: 90, bindResist: 0.15, assassinate: 'none', weight: 0.08, sightRange: 2000, sightAngle: 180, contactDamage: 12, color: '#6d4ac2', ai: true },
};

/** Body sizes scaled for the 96px heroine (ENEMY_SCALE); everything else unchanged. */
export const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = Object.fromEntries(
  Object.entries(RAW_DEFS).map(([k, d]) => [k, d.boss ? { ...d, w: bs(d.w), h: bs(d.h) } : { ...d, w: es(d.w), h: es(d.h) }]),
) as Record<EnemyKind, EnemyDef>;
