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
  | 'wallSlide'
  | 'crouch' | 'sneak' | 'ceilingHang' // test-only inputs (controls not final)
  | 'wireFire' | 'wire' | 'wireSpin'
  | 'hurt' | 'dead' | 'locked';

export const AIR_STATES: ReadonlySet<MoveState> = new Set<MoveState>([
  'jump', 'fall', 'airDash', 'wireFire', 'wire', 'wireSpin',
]);

export const STAND_W = 14;
export const STAND_H = 54;
export const CROUCH_H = 34;
