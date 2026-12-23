import { VIEW_W } from '../camera/Camera';
import { STANDINGS, STANDING_SETTINGS } from '../config/Standings';
import type { DialogueView } from '../story/Dialogue';
import { PORTRAIT, PortraitRenderer } from './PortraitRenderer';
import { StandingRenderer } from './StandingRenderer';

/** Widow's standing illustration (640-space): left edge, hair top just under the screen top, height. */
const WIDOW = { x: 0, top: 2, h: 290 };
const FADE = 0.25;
const ease = (k: number) => 1 - (1 - k) * (1 - k);

/**
 * The portrait slot of the dialogue, shared by the raid, the hideout and the interlude. It follows
 * `DialogueView`: opening and closing use its progress; when the speaker changes inside an open dialogue
 * the old illustration fades out before the new one fades in. The same character talking on, or only
 * changing expression, never fades.
 */
export class PortraitStage {
  readonly widow = new PortraitRenderer();
  readonly standing = new StandingRenderer();
  private cur: { id: string; expression: string; side: 'left' | 'right' } | null = null;
  private k = 0;
  /** What was drawn last frame ('' = nothing). */
  drawn = '';

  /** @param clock breathing clock (s), @param dt real seconds since the last frame, @param zoom debug size. */
  draw(g: CanvasRenderingContext2D, v: DialogueView, clock: number, dt: number, zoom = 1): void {
    this.drawn = '';
    this.advance(v, dt);
    const c = this.cur;
    if (!c || this.k <= 0) return;
    const cfg = STANDINGS[c.id];
    if (cfg) this.standing.draw(g, cfg, c.expression, clock, ease(this.k), c.side, zoom);
    else if (c.id === 'widow') this.drawWidow(g, c.expression, clock, zoom);
    else return;
    this.drawn = c.id;
  }

  private advance(v: DialogueView, dt: number): void {
    if (v.portrait <= 0) { this.cur = null; this.k = 0; return; }
    const want = v.portraitId;
    if (this.cur && this.cur.id !== want) {
      this.k = Math.min(v.portrait, this.k - dt / this.seconds(this.cur.id));
      if (this.k > 0) return; // the last speaker is still leaving
      this.cur = null;
      this.k = 0;
    }
    if (!want) return;
    const side = v.portraitPosition;
    if (!this.cur) this.cur = { id: want, expression: v.expressionId, side };
    else { this.cur.expression = v.expressionId; this.cur.side = side; }
    this.k = v.portrait < 1 && this.seconds(want) > 1e-3 ? v.portrait : Math.min(1, this.k + dt / this.seconds(want));
  }

  /** Fade length; next to nothing when fades are switched off. */
  private seconds(id: string): number {
    const c = STANDINGS[id];
    if (!c) return FADE;
    return c.fade.enabled && STANDING_SETTINGS.fade ? Math.max(0.01, c.fade.seconds) : 1e-6;
  }

  private drawWidow(g: CanvasRenderingContext2D, expression: string, clock: number, zoom: number): void {
    const k = g.canvas.width / VIEW_W, e = ease(this.k), h = WIDOW.h * zoom;
    this.widow.draw(g, (WIDOW.x - (1 - e) * 28) * k, (WIDOW.top + WIDOW.h - h) * k, (h / PORTRAIT.height) * k, clock, expression, true, e);
  }
}
