import type { GameWorld } from '../core/GameWorld';
import type { Prop, StageData } from '../stages/StageData';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { HarborTerrain } from './cheonhang/HarborTerrain';
import type { G } from './cheonhang/HarborDraw';
import { FoundryBackdrop } from './foundry/FoundryBackdrop';
import { FoundryMachines } from './foundry/FoundryMachines';
import { FurnaceArena } from './foundry/FurnaceArena';
import { drawFoundryLive, foundryBounds, isLive } from './foundry/FoundryScenery';
import { FOUNDRY_KIT, FoundryCovers } from './foundry/FoundryTerrain';

/**
 * STAGE 03 — 중공업 제련 시설. Reads state only. Order: backdrop → chunks (back walls, standing things, ground) →
 * moving scenery → machines → [actors, Renderer] → `drawFront`: molten metal, the disposal line, what hides the
 * secrets → [shots, effects] → `drawOverlay`: warm darkness, the red edge of the disposal line.
 */
export class FoundryRenderer {
  /** Render interpolation factor for this frame (set by Renderer). */
  alpha = 1;
  private back = new FoundryBackdrop();
  private terrain: HarborTerrain;
  private covers: FoundryCovers;
  private machines: FoundryMachines;
  private arena: FurnaceArena;
  private live: { p: Prop; b: ReturnType<typeof foundryBounds> }[];
  private last = 0;
  private vignette: HTMLCanvasElement | null = null;

  constructor(stage: StageData, private w: GameWorld) {
    this.terrain = new HarborTerrain({ ...stage, props: (stage.props ?? []).filter((p) => !isLive(p)) }, FOUNDRY_KIT);
    this.covers = new FoundryCovers({ ...stage, props: [] });
    this.machines = new FoundryMachines(w);
    this.arena = new FurnaceArena(w);
    this.live = (stage.props ?? []).filter(isLive).map((p) => ({ p, b: foundryBounds(p) }));
  }

  private get t(): number { return performance.now() / 1000; }

  drawBackground(g: G, camX: number, camY: number): void { this.back.draw(g, camX, camY, this.w.camera.zoom, this.t); }

  drawMarkers(): void { /* no floating signs */ }

  drawTerrain(g: G, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    const t = this.t;
    this.terrain.draw(g, camX, camY, viewW, viewH);
    for (const { p, b } of this.live) if (b.x < camX + viewW && b.x + b.w > camX && b.y < camY + viewH && b.y + b.h > camY) drawFoundryLive(g, p, t);
    this.arena.drawBack(g, t);
    this.machines.alpha = this.alpha;
    this.machines.draw(g, t);
  }

  /** Over the actors, under the shots. */
  drawFront(g: G, camX: number, camY: number, viewW: number, viewH: number): void {
    const t = this.t, dt = Math.min(0.05, Math.max(0, t - this.last));
    this.last = t;
    this.machines.drawFront(g, t);
    this.arena.drawFront(g, t, this.alpha);
    this.covers.draw(g, this.w.player.box, { x: camX, y: camY, w: viewW, h: viewH }, dt, t, (id) => this.w.gimmicks.attr.get(id)?.opened ?? false);
  }

  drawOverlay(g: G, _camX: number, _camY = 0): void {
    g.globalAlpha = this.w.zone.id === 'yard' ? 0.5 : 0.72;
    g.drawImage((this.vignette ??= edges()), 0, 0);
    g.globalAlpha = 1;
    this.machines.drawDanger(g, VIEW_W, VIEW_H, this.t);
  }
}

/** Darker towards the edges of the screen, in steps, warm. */
function edges(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_W; c.height = VIEW_H;
  const g = c.getContext('2d')!, d = g.createImageData(VIEW_W, VIEW_H);
  for (let y = 0; y < VIEW_H; y++) for (let x = 0; x < VIEW_W; x++) {
    const u = (x / VIEW_W) * 2 - 1, v = (y / VIEW_H) * 2 - 1, k = Math.max(0, Math.hypot(u * 0.82, v * 0.9) - 0.66) / 0.6, o = (y * VIEW_W + x) * 4;
    d.data[o] = 12; d.data[o + 1] = 6; d.data[o + 2] = 4; d.data[o + 3] = Math.round(Math.floor(Math.min(1, k) * 12 + ((x + y) % 2) * 0.5) / 12 * 190);
  }
  g.putImageData(d, 0, 0);
  return c;
}
