import type { Team } from './Hitbox';

export interface Projectile {
  id: number;
  team: Team;
  kind: 'needle' | 'bullet' | 'gravityOrb';
  x: number; y: number; vx: number; vy: number;
  radius: number;
  damage: number;
  life: number;
  /** Ids already hit (no duplicate damage). */
  hit: Set<number>;
  dead: boolean;
  /** Projectile can be parried/reflected. */
  parryable: boolean;
  /** Owner enemy id (for parry stun). */
  owner?: number;
}
