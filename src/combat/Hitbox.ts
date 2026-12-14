import type { AABB } from '../physics/Collision';
import { overlaps } from '../physics/Collision';
import type { Hurtbox } from './Hurtbox';

export type Team = 'player' | 'enemy';

/**
 * Active damage volume. Remembers which hurtboxes it already damaged so one
 * swing can never hit the same target twice (unless it is a multi-hit spin,
 * which explicitly clears the record every `rehit` interval).
 */
export class Hitbox {
  readonly hit = new Set<number>();
  constructor(public team: Team, public rects: AABB[] = []) {}

  /** Returns hurtboxes newly touched this tick (and records them). */
  collect(hurtboxes: Iterable<Hurtbox>): Hurtbox[] {
    const out: Hurtbox[] = [];
    for (const h of hurtboxes) {
      if (h.team === this.team || !h.active || this.hit.has(h.id)) continue;
      if (this.rects.some((r) => overlaps(r, h.rect))) {
        this.hit.add(h.id);
        out.push(h);
      }
    }
    return out;
  }

  reset(): void { this.hit.clear(); }
}
