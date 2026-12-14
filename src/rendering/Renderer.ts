import type { GameWorld } from '../core/GameWorld';
import { StageRenderer } from './StageRenderer';
import { PAL } from './Palette';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { ThreadRenderer } from './ThreadRenderer';
import type { SocketName } from '../thread/ThreadTypes';

/** Draws a GameWorld onto the 640x360 internal canvas. Reads state only. */
export class Renderer {
  private stageR: StageRenderer;
  private threadR: ThreadRenderer;

  constructor(private g: CanvasRenderingContext2D, private world: GameWorld) {
    g.imageSmoothingEnabled = false;
    this.stageR = new StageRenderer(world.stage);
    this.threadR = new ThreadRenderer(world);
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
    const pos = this.playerPos(alpha);
    this.drawAfterImages();
    this.drawPlayer(alpha);
    this.threadR.draw(g, (n) => this.socket(n, pos), pos);
    this.drawParticles();
    this.drawReticle();
    g.restore();
    this.drawHud();
  }

  private playerPos(alpha: number): { x: number; y: number } {
    const p = this.world.player;
    return {
      x: p.prevX + (p.box.x - p.prevX) * alpha + p.box.w / 2,
      y: p.prevY + (p.box.y - p.prevY) * alpha + p.box.h / 2,
    };
  }

  /** Approximate socket positions (Phase 4 replaces with rig sockets). */
  private socket(name: SocketName, c: { x: number; y: number }): { x: number; y: number } {
    const f = this.world.player.facing;
    switch (name) {
      case 'handL': return { x: c.x - f * 6, y: c.y - 2 };
      case 'handR': return { x: c.x + f * 8, y: c.y - 2 };
      case 'back': return { x: c.x - f * 5, y: c.y - 10 };
      case 'shoulder': return { x: c.x + f * 3, y: c.y - 12 };
      case 'torso': return { x: c.x, y: c.y - 4 };
      case 'foot': return { x: c.x, y: c.y + 27 };
    }
  }

  /** Crosshair at the mouse: pink = swing+wire reachable, pale = wire only, grey = no anchor. */
  private drawReticle(): void {
    const g = this.g, w = this.world;
    const aim = w.aim;
    const res = w.thread.findAnchor(w.tuning.wireRange);
    let color = 'rgba(200,200,200,0.5)';
    if (res.anchor) {
      const d = Math.hypot(res.anchor.x - w.player.cx, res.anchor.y - (w.player.cy - 6));
      color = d <= w.tuning.swingMaxLength ? PAL.thread : PAL.threadBright;
      g.fillStyle = color;
      g.fillRect(Math.round(res.anchor.x) - 1, Math.round(res.anchor.y) - 1, 2, 2);
    }
    const x = Math.round(aim.x), y = Math.round(aim.y);
    g.fillStyle = color;
    g.fillRect(x - 5, y, 3, 1); g.fillRect(x + 3, y, 3, 1);
    g.fillRect(x, y - 5, 1, 3); g.fillRect(x, y + 3, 1, 3);
  }

  private drawAfterImages(): void {
    const g = this.g;
    for (const a of this.world.fx.afterImages) {
      g.globalAlpha = Math.max(0, a.life / 0.15) * 0.4;
      g.fillStyle = a.color;
      g.fillRect(Math.round(a.x) - 6, Math.round(a.y) - 50, 12, 46);
    }
    g.globalAlpha = 1;
  }

  private drawParticles(): void {
    const g = this.g, fx = this.world.fx;
    for (const p of fx.particles) {
      g.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.5));
      g.fillStyle = p.color;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    for (const r of fx.rings) {
      g.globalAlpha = r.life / r.maxLife;
      g.strokeStyle = r.color;
      g.lineWidth = 1;
      g.beginPath();
      g.arc(Math.round(r.x), Math.round(r.y), r.r, 0, Math.PI * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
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
