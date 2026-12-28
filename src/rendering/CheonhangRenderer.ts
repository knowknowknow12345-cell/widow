import type { GameWorld } from '../core/GameWorld';
import type { StageData } from '../stages/StageData';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { BossRoomArt } from './cheonhang/BossRoomArt';
import { drawOffice } from './cheonhang/OfficeArt';
import { HarborBackdrop } from './cheonhang/HarborBackdrop';
import { HarborGimmicks } from './cheonhang/HarborGimmicks';
import { HarborTerrain } from './cheonhang/HarborTerrain';
import { HarborWater } from './cheonhang/HarborWater';
import { LIVE, drawLiveProp, propBounds } from './cheonhang/HarborProps';
import { drawAlarmLamps, drawAlarmLight, drawOpeningActors, drawOpeningBox } from './cheonhang/OpeningScene';
import { Stage02Director } from '../story/Stage02Director';
import type { G } from './cheonhang/HarborDraw';

/**
 * STAGE 02 — 천항그룹(天航그룹) : 밤의 항구. Reads state only. Order: backdrop → chunks (back walls, props,
 * ground) → moving props → water behind → gimmicks → [actors, Renderer] → `drawFront`: water in front, then
 * the spikes over it → [shots, effects] → `drawOverlay`.
 */
export class CheonhangRenderer {
  /** Render interpolation factor for this frame (set by Renderer). */
  alpha = 1;
  private back = new HarborBackdrop();
  private terrain: HarborTerrain;
  private water: HarborWater;
  private gimmicks: HarborGimmicks;
  private bossRoom: BossRoomArt;
  private live: { p: NonNullable<StageData['props']>[number]; b: ReturnType<typeof propBounds> }[];
  /** 0..1: how far the picture has turned to its underwater look, and its clock. */
  private under = 0;
  private last = 0;
  private vignette: HTMLCanvasElement | null = null;

  constructor(stage: StageData, private w: GameWorld) {
    this.terrain = new HarborTerrain(stage);
    this.water = new HarborWater(w);
    this.gimmicks = new HarborGimmicks(w);
    this.bossRoom = new BossRoomArt(w);
    this.live = (stage.props ?? []).filter((p) => LIVE.has(p.kind)).map((p) => ({ p, b: propBounds(p) }));
  }

  private get t(): number { return performance.now() / 1000; }

  drawBackground(g: G, camX: number, camY: number): void { this.back.draw(g, camX, camY, this.t); }

  drawMarkers(): void { /* no floating signs: everything is written on things */ }

  drawTerrain(g: G, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    const t = this.t, v = { x: camX, y: camY, w: viewW, h: viewH };
    this.terrain.draw(g, camX, camY, viewW, viewH);
    for (const { p, b } of this.live) if (b.x < camX + viewW && b.x + b.w > camX && b.y < camY + viewH && b.y + b.h > camY) drawLiveProp(g, p, t);
    const d = this.w.director;
    if (d instanceof Stage02Director && camX < 1100) { drawOpeningBox(g, d); drawAlarmLamps(g, d); drawOpeningActors(g, d, this.alpha); }
    if (d instanceof Stage02Director) drawOffice(g, d, v, t, this.alpha);
    this.water.drawBack(g, v, t);
    this.bossRoom.alpha = this.alpha;
    this.bossRoom.drawBack(g, camX, viewW, t);
    this.gimmicks.alpha = this.alpha;
    this.gimmicks.draw(g, t);
  }

  /** Over the actors, under the shots. */
  drawFront(g: G, camX: number, camY: number, viewW: number, viewH: number): void {
    const t = this.t;
    this.water.drawFront(g, { x: camX, y: camY, w: viewW, h: viewH }, t, this.w.camera.zoom);
    this.gimmicks.drawSpikes(g, t);
    this.bossRoom.drawFront(g, camX, viewW, t);
  }

  drawOverlay(g: G, camX: number, camY = 0): void {
    this.bossRoom.drawBend(g, camX, camY);
    const t = this.t, dt = Math.min(0.05, Math.max(0, t - this.last));
    this.last = t;
    this.under += ((this.w.player.submerged ? 1 : 0) - this.under) * Math.min(1, dt * 5);
    const still = this.w.zone.id === 'cells' ? 0.62 : this.w.zone.id === 'flooded' ? 0.34 : 0.22;
    const c = (this.vignette ??= edges());
    g.globalAlpha = Math.min(1, still + this.under * 0.3);
    g.drawImage(c, 0, 0);
    g.globalAlpha = 1;
    if (this.w.director instanceof Stage02Director) drawAlarmLight(g, this.w.director, VIEW_W, VIEW_H);
    if (this.under > 0.02) { g.fillStyle = `rgba(8,96,112,${(0.10 * this.under).toFixed(3)})`; g.fillRect(0, 0, VIEW_W, VIEW_H); }
  }
}

/** Darker towards the edges of the screen, in steps. */
function edges(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d')!, d = g.createImageData(VIEW_W, VIEW_H);
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
    const u = (x / VIEW_W) * 2 - 1, v = (y / VIEW_H) * 2 - 1, k = Math.max(0, Math.hypot(u * 0.82, v * 0.9) - 0.62) / 0.6;
    const o = (y * VIEW_W + x) * 4;
    d.data[o] = 2; d.data[o + 1] = 5; d.data[o + 2] = 12; d.data[o + 3] = Math.round(Math.floor(Math.min(1, k) * 12 + ((x + y) % 2) * 0.5) / 12 * 205);
  }
  g.putImageData(d, 0, 0);
  return c;
}
