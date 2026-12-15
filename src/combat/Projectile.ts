import type { Team } from './Hitbox';

export interface Projectile {
  id: number;
  team: Team;
  kind: 'needle' | 'bind' | 'bullet' | 'orb';
  x: number; y: number; vx: number; vy: number;
  radius: number;
  damage: number;
  life: number;
  /** Ids already hit (no duplicate damage). */
  hit: Set<number>;
  dead: boolean;
  /** Owner enemy id. */
  owner?: number;
  /** Downward acceleration (px/s²): the bind bomb flies in a parabola. */
  gravity?: number;
  /** Bind duration in seconds (bind threads). */
  bind?: number;
}
