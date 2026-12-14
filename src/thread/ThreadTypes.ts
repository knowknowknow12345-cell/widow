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

export type ThreadMode = 'none' | 'swing' | 'wire';
