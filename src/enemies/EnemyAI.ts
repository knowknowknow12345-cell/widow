import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from './Enemy';

/** Behaviour hook. Phase 5: enemies only face the player (AI arrives in Phase 6). */
export function updateEnemyAI(e: Enemy, w: GameWorld): void {
  if (!e.def.ai) return;
  const dx = w.player.cx - e.cx;
  if (Math.abs(dx) < 200) e.facing = dx > 0 ? 1 : -1;
}

/** World-space hitboxes of an enemy's currently active attack (debug + damage). */
export function enemyHitRects(_e: Enemy, _w: GameWorld): { x: number; y: number; w: number; h: number }[] {
  return [];
}

/** Vision cone for debug drawing. */
export function visionCone(e: Enemy): { x: number; y: number; range: number; dir: number; half: number } {
  return { x: e.cx, y: e.box.y + 10, range: e.def.sightRange, dir: e.facing > 0 ? 0 : Math.PI, half: (e.def.sightAngle * Math.PI) / 180 };
}
