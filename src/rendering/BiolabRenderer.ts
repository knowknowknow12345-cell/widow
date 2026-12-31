import type { GameWorld } from '../core/GameWorld';
import type { Prop, StageData } from '../stages/StageData';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { HarborTerrain } from './cheonhang/HarborTerrain';
import type { G } from './cheonhang/HarborDraw';
import { BioPainter } from './biolab/BioPainter';
import { BiolabBackdrop } from './biolab/BiolabBackdrop';
import { biolabBounds, drawBiolabLive, isLiveB } from './biolab/BiolabScenery';
import { BIOLAB_KIT } from './biolab/BiolabTerrain';
import { StageCovers } from './foundry/FoundryTerrain';

/**
 * STAGE 04 — 지하 생명공학 연구소. Reads state only. Order: backdrop → chunks (back walls, furniture, ground) → moving
 * scenery → living obstacles → [actors, Renderer] → `drawFront`: tentacles, acid on the ground, what hides the secrets
 * → [shots, effects] → `drawOverlay`: cold darkness towards the edges.
 */
export class BiolabRenderer {
  /** Render interpolation factor for this frame (set by Renderer). */
  alpha = 1;
  private back = new BiolabBackdrop();
  private terrain: HarborTerrain;
  private covers: StageCovers;
  private bio: BioPainter;
  private live: { p: Prop; b: ReturnType<typeof biolabBounds> }[];
  private last = 0;
  private vignette: HTMLCanvasElement | null = null;

  constructor(stage: StageData, private w: GameWorld) {
    this.terrain = new HarborTerrain({ ...stage, props: (stage.props ?? []).filter((p) => !isLiveB(p)) }, BIOLAB_KIT);
    this.covers = new StageCovers({ ...stage, props: [] }, BIOLAB_KIT);
    this.bio = new BioPainter(w);
    this.live = (stage.props ?? []).filter(isLiveB).map((p) => ({ p, b: biolabBounds(p) }));
  }

  private get t(): number { return performance.now() / 1000; }

  drawBackground(g: G, camX: number, camY: number): void { this.back.draw(g, camX, camY, this.w.camera.zoom, this.t); }

  drawMarkers(): void { /* no floating signs */ }

  drawTerrain(g: G, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    const t = this.t;
    this.terrain.draw(g, camX, camY, viewW, viewH);
    for (const { p, b } of this.live) if (b.x < camX + viewW && b.x + b.w > camX && b.y < camY + viewH && b.y + b.h > camY) drawBiolabLive(g, p, t);
    this.bio.draw(g, { x: camX, y: camY, w: viewW, h: viewH }, t);
  }

  /** Over the actors, under the shots. */
  drawFront(g: G, camX: number, camY: number, viewW: number, viewH: number): void {
    const t = this.t, dt = Math.min(0.05, Math.max(0, t - this.last)), v = { x: camX, y: camY, w: viewW, h: viewH };
    this.last = t;
    this.bio.drawFront(g, v, t);
    this.covers.draw(g, this.w.player.box, v, dt, t);
  }

  drawOverlay(g: G, _camX: number, _camY = 0): void {
    g.globalAlpha = 0.72;
    g.drawImage((this.vignette ??= edges()), 0, 0);
    g.globalAlpha = 1;
  }
}

/** Darker towards the edges of the screen, in steps, cold. */
function edges(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d')!, d = g.createImageData(VIEW_W, VIEW_H);
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
    const u = (x / VIEW_W) * 2 - 1, v = (y / VIEW_H) * 2 - 1, k = Math.max(0, Math.hypot(u * 0.82, v * 0.9) - 0.66) / 0.6, o = (y * VIEW_W + x) * 4;
    d.data[o] = 3; d.data[o + 1] = 9; d.data[o + 2] = 9; d.data[o + 3] = Math.round(Math.floor(Math.min(1, k) * 12 + ((x + y) % 2) * 0.5) / 12 * 190);
  }
  g.putImageData(d, 0, 0);
  return c;
}
