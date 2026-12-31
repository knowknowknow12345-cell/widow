import type { AABB } from '../physics/Collision';

/** Which way a blow travels; 'all': a blast, a field or lasting damage without a direction. */
export type HitFlow = { x: number; y: number } | 'all';

/** What is known of a blow when it lands. */
export interface Blow {
  /** Where it comes from (x only: at her height). */
  srcX: number;
  /** Body it comes out of. */
  body?: AABB;
  /** Where it touches her. */
  at?: { x: number; y: number };
  flow?: HitFlow;
}

/** How far over the middle of her body a contact still counts as her back (px). */
const OVER = 4;
/** Sideways part of a direction below which it comes from above or below. */
const STEEP = 0.5;

/**
 * 등딱지 (STAGE 04 명세 34): is this blow one from behind? Both have to say so: the place it touches her is on the
 * side of her back, and it travels the way she looks. Straight from above or below is no back, a blow without a
 * direction has none.
 */
export function fromBehind(box: AABB, facing: number, b: Blow): boolean {
  if (b.flow === 'all') return false;
  const cx = box.x + box.w / 2, face = facing > 0 ? 1 : -1;
  const at = b.at?.x ?? Math.max(box.x, Math.min(b.srcX, box.x + box.w));
  if ((at - cx) * face > (b.at ? OVER : -0.5)) return false;
  if (b.flow) {
    const l = Math.hypot(b.flow.x, b.flow.y);
    return l > 0 && (b.flow.x / l) * face >= STEEP;
  }
  if (b.body && b.body.x < box.x + box.w && b.body.x + b.body.w > box.x) { // over or under her: no side
    const o = Math.min(b.body.y + b.body.h, box.y + box.h) - Math.max(b.body.y, box.y);
    if (o < Math.min(b.body.h, box.h) * 0.25) return false;
  }
  return (cx - b.srcX) * face > 0;
}
