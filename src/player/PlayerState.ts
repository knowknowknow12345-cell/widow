/** Movement layer state. Combat state is tracked separately (see combat/CombatController). */
export type MoveState =
  | 'idle' | 'run' | 'jump' | 'fall'
  | 'dash' | 'airDash'
  | 'wallSlide' | 'wallCling' | 'wallClimb'
  | 'ceilingHang'
  | 'crouch' | 'sneak'
  | 'swing' | 'wireDash' | 'threadJump'
  | 'hurt' | 'dead' | 'locked';

export const AIR_STATES: ReadonlySet<MoveState> = new Set<MoveState>([
  'jump', 'fall', 'airDash', 'swing', 'wireDash', 'threadJump',
]);

export const STAND_W = 14;
export const STAND_H = 54;
export const CROUCH_H = 34;
