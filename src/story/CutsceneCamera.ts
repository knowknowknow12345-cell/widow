import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';

/**
 * Cutscene camera: eases toward the point a scene asks for and, once it asks for none, back to where the
 * camera looks in play; there it lets go (`GameWorld.cameraFocus` = null).
 */
export class CutsceneCamera {
  private at: { x: number; y: number } | null = null;

  constructor(private w: GameWorld) {}

  /** Take over from this shot (null: let go at once). */
  cut(p: { x: number; y: number } | null): void { this.at = p && { ...p }; }

  update(want: { x: number; y: number } | null): void {
    if (!want && !this.at) return;
    const w = this.w, play = w.cameraTarget();
    const cur = this.at ?? { ...play };
    const to = want ?? play;
    const k = 1 - Math.exp((want ? -3.2 : -4) * FIXED_DT);
    cur.x += (to.x - cur.x) * k;
    cur.y += (to.y - cur.y) * k;
    this.at = cur;
    if (!want && Math.hypot(to.x - cur.x, to.y - cur.y) < 4) { this.at = null; w.cameraFocus = null; return; }
    w.cameraFocus = { x: cur.x, y: cur.y };
  }
}
