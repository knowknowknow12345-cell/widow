import type { GameWorld } from '../core/GameWorld';
import { overlaps } from '../physics/Collision';
import { LEVER_REACH, type LeverSpec, type Rect } from './GimmickData';

export interface LeverState { spec: LeverSpec; on: boolean; /** Visual 0 = up, 1 = thrown. */ k: number }

export const leverRect = (s: LeverSpec): Rect => ({ x: s.x - LEVER_REACH, y: s.y - LEVER_REACH, w: LEVER_REACH * 2, h: LEVER_REACH * 2 });

/** Control devices thrown by the player's attacks (STAGE 02 명세 33). Each works once and stays thrown. */
export class Levers {
  readonly list: LeverState[] = [];

  /** `run` = what a thrown lever does (`instant`: restored from the save, no travel, no sound). */
  constructor(private w: GameWorld, private run: (s: LeverSpec, instant: boolean) => void) {}

  add(spec: LeverSpec): void { this.list.push({ spec, on: false, k: 0 }); }

  /** Save restore. */
  restore(ids: readonly string[]): void {
    for (const l of this.list) if (ids.includes(l.spec.id) && !l.on) { l.on = true; l.k = 1; this.run(l.spec, true); }
  }

  postUpdate(dt: number): void {
    const w = this.w;
    for (const l of this.list) {
      if (l.on) { l.k = Math.min(1, l.k + dt * 5); continue; }
      const r = leverRect(l.spec);
      const swung = [...w.combat.hitbox.rects, ...w.thread.spinHitbox.rects].some((h) => overlaps(h, r));
      const shot = swung ? undefined : w.combatSys.projectiles.find((q) => q.team === 'player' && !q.dead && overlaps({ x: q.x - q.radius, y: q.y - q.radius, w: q.radius * 2, h: q.radius * 2 }, r));
      if (!swung && !shot) continue;
      if (shot && shot.group !== 'bomb') shot.dead = true;
      l.on = true;
      w.sounds.push('lever');
      w.fx.burst(l.spec.x, l.spec.y, 10, '#ffd27a', 140, 0.3, 200, 2);
      w.events.push({ type: 'lever', id: l.spec.id, label: l.spec.label });
      this.run(l.spec, false);
    }
  }
}
