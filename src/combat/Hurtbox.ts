import type { AABB } from '../physics/Collision';
import type { Team } from './Hitbox';

/** Damage-receiving volume, separate from the physics collider. */
export interface Hurtbox {
  id: number;
  team: Team;
  rect: AABB;
  active: boolean;
}
