/** Body locations a thread can be emitted from (visual only; physics uses the body centre). */
export type SocketName = 'handL' | 'handR' | 'back' | 'shoulder' | 'torso' | 'foot';

export interface Anchor {
  x: number;
  y: number;
  /** Surface normal at the anchor (points out of the surface). */
  nx: number;
  ny: number;
  solidId: number;
}

/**
 * Wire action phase (independent of the cooldown):
 * idle -> fire (thread shoots out) -> travel (terrain) | chase (enemy) -> spin (enemy only) -> idle
 */
export type WirePhase = 'idle' | 'fire' | 'travel' | 'chase' | 'spin';

export type WireAbortReason = 'targetDown' | 'targetHidden' | 'blocked' | 'tooFar' | 'timeout' | 'hurt' | 'cancel' | 'state';
