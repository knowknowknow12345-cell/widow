import type { GameWorld } from '../core/GameWorld';
import { StageRenderer } from './StageRenderer';
import { PAL } from './Palette';
import { VIEW_H, VIEW_W } from '../camera/Camera';

/** Draws a GameWorld onto the 640x360 internal canvas. Reads state only. */
export class Renderer {
  private stageR: StageRenderer;

  constructor(private g: CanvasRenderingContext2D, private world: GameWorld) {
    g.imageSmoothingEnabled = false;
    this.stageR = new StageRenderer(world.stage);
  }

  render(alpha: number): void {
    const g = this.g, w = this.world, cam = w.camera;
    g.imageSmoothingEnabled = false;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const cx = cam.renderX(), cy = cam.renderY();
    this.stageR.drawBackground(g, cx, cy);
    g.save();
    g.translate(-cx, -cy);
    this.stageR.drawMarkers(g);
    this.stageR.drawTerrain(g, cx, cy);
    this.drawPlayer(alpha);
    g.restore();
    this.drawHud();
  }

  private drawPlayer(alpha: number): void {
    const g = this.g, p = this.world.player;
    const x = Math.round(p.prevX + (p.box.x - p.prevX) * alpha + p.box.w / 2);
    const y = Math.round(p.prevY + (p.box.y - p.prevY) * alpha + p.box.h);
    const f = p.facing;
    // Phase 1 placeholder (separate parts). Replaced by the rig in Phase 4.
    g.fillStyle = PAL.shoes; g.fillRect(x - 6, y - 4, 5, 4); g.fillRect(x + 1, y - 4, 5, 4);
    g.fillStyle = PAL.pants; g.fillRect(x - 5, y - 22, 4, 18); g.fillRect(x + 1, y - 22, 4, 18);
    g.fillStyle = PAL.jacket; g.fillRect(x - 7, y - 40, 14, 19);
    g.fillStyle = PAL.shirt; g.fillRect(x - 2, y - 40, 4, 12);
    g.fillStyle = PAL.skin; g.fillRect(x - 7, y - 58, 14, 14);
    g.fillStyle = PAL.hair; g.fillRect(x - 8, y - 62, 16, 7); g.fillRect(x - 8 - f * 2, y - 58, 4, 10);
    g.fillRect(x - f * 14, y - 58, 6, 4); g.fillRect(x - f * 18, y - 55, 5, 10);
    g.fillStyle = PAL.eye; g.fillRect(x + f * 3 - 1, y - 52, 2, 3);
  }

  private drawHud(): void {
    const g = this.g, p = this.world.player, t = this.world.tuning;
    g.fillStyle = 'rgba(10,6,18,0.7)';
    g.fillRect(6, 6, 108, 22);
    g.fillStyle = '#3a1020'; g.fillRect(10, 10, 100, 6);
    g.fillStyle = '#ff5a7a'; g.fillRect(10, 10, Math.round(100 * Math.max(0, p.hp) / t.maxHp), 6);
    g.fillStyle = '#20103a'; g.fillRect(10, 19, 100, 5);
    g.fillStyle = PAL.thread; g.fillRect(10, 19, Math.round(100 * Math.max(0, p.mp) / t.maxMp), 5);
    g.font = '8px monospace';
    g.textAlign = 'right';
    g.fillStyle = PAL.ui;
    g.fillText(this.world.zone.name, VIEW_W - 6, 12);
    if (this.world.time.paused) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(0, 0, VIEW_W, VIEW_H);
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.font = '16px monospace';
      g.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    }
  }
}
