import { PLAYER_COLLIDER } from '../config/CharacterScale';
/**
 * Movement layer state. Combat (attack / charge / weapon) and the wire cooldown
 * are tracked separately so they never overwrite each other:
 *   movement: player.move           (this type)
 *   attack:   combat.state          (combat/CombatController)
 *   charge:   combat.charge         (combat/CombatController)
 *   weapon:   combat.weapon
 *   wire:     thread.phase / thread.cooldown (thread/ThreadController)
 *   invuln:   player.invuln (hurt) and player.spinInvuln (wire spin)
 */
export type MoveState =
  | 'idle' | 'run' | 'skid'
  | 'jump' | 'fall'
  | 'dash' | 'airDash'
  | 'wallCling' | 'wallClimb' // wall: hold still / climb (SurfaceClimbController)
  | 'ceilingCling' | 'ceilingMove' | 'ceilingDash' // ceiling: hang / move / dash along it
  | 'corner' // corner transition between connected surfaces
  | 'swim' // in open water (STAGE 02); standing on the bottom is idle / run
  | 'crouch' | 'sneak' // test-only inputs (controls not final)
  | 'wireFire' | 'wire' | 'wireSpin'
  | 'hurt' | 'dead' | 'locked';

export const AIR_STATES: ReadonlySet<MoveState> = new Set<MoveState>([
  'jump', 'fall', 'airDash', 'wireFire', 'wire', 'wireSpin',
]);

export const STAND_W = PLAYER_COLLIDER.w;
export const STAND_H = PLAYER_COLLIDER.h;
export const CROUCH_H = PLAYER_COLLIDER.crouchH;

export const WALL_STATES: ReadonlySet<MoveState> = new Set<MoveState>(['wallCling', 'wallClimb']);
export const CEILING_STATES: ReadonlySet<MoveState> = new Set<MoveState>(['ceilingCling', 'ceilingMove', 'ceilingDash']);
/** Every surface-attached state (no gravity while in one). */
export const SURFACE_STATES: ReadonlySet<MoveState> = new Set<MoveState>(['wallCling', 'wallClimb', 'ceilingCling', 'ceilingMove', 'ceilingDash', 'corner']);
export const isWallMove = (m: MoveState): boolean => WALL_STATES.has(m);
export const isCeilingMove = (m: MoveState): boolean => CEILING_STATES.has(m);
/** Pixels from the box top to the hands (the wall grip point). */
export const GRIP = PLAYER_COLLIDER.grip;
