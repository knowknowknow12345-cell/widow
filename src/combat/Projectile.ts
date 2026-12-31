import type { Team } from './Hitbox';

export interface Projectile {
  id: number;
  team: Team;
  kind: 'needle' | 'bind' | 'bullet' | 'orb' | 'energy' | 'atShot' | 'pellet' | 'grenade' | 'lava' | 'acid';
  x: number; y: number; vx: number; vy: number;
  radius: number;
  damage: number;
  life: number;
  /** Ids already hit (no duplicate damage). */
  hit: Set<number>;
  dead: boolean;
  /** Grenade: ticks until it goes off (undefined while it flies), and where it is going to land. */
  fuse?: number;
  mark?: { x: number; y: number };
  /** Owner enemy id. */
  owner?: number;
  /** Downward acceleration (px/s²): the bind bomb flies in a parabola. */
  gravity?: number;
  /** Bind duration in seconds (bind threads). */
  bind?: number;
  /** Player shots: which live-count limit it belongs to (needle 3 / charged volley 1 / bomb 2). */
  group?: 'needle' | 'needleCharge' | 'bomb';
  /** Player shots: the volley it was fired in (a charged needle volley counts as one). */
  shot?: number;
  /** Player shots: id of the attack that fired it (tutorial / stats). */
  source?: string;
  /** Needle that has bounced off terrain once (ricochet): the next wall ends it. */
  bounced?: boolean;
}
