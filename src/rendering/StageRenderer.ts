import type { StageData } from '../stages/StageData';
import type { Solid } from '../physics/Collision';
import { PAL } from './Palette';
import { VIEW_H, VIEW_W } from '../camera/Camera';

const CHUNK = 256;

/** Draws terrain from cached 256px chunks (built lazily) plus a parallax background. */
export class StageRenderer {
  private chunks = new Map<string, HTMLCanvasElement>();

  constructor(private stage: StageData) {}

  private hash(x: number, y: number): number {
    let h = (x * 374761393 + y * 668265263) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  private buildChunk(cx: number, cy: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = CHUNK;
    c.height = CHUNK;
    const g = c.getContext('2d')!;
    g.imageSmoothingEnabled = false;
    g.translate(-cx * CHUNK, -cy * CHUNK);
    const area = { x: cx * CHUNK, y: cy * CHUNK, w: CHUNK, h: CHUNK };
    for (const s of this.stage.solids) {
      if (s.x > area.x + area.w || s.x + s.w < area.x || s.y > area.y + area.h || s.y + s.h < area.y) continue;
      this.drawSolid(g, s);
    }
    return c;
  }

  private drawSolid(g: CanvasRenderingContext2D, s: Solid): void {
    if (s.oneWay) {
      g.fillStyle = PAL.platform;
      g.fillRect(s.x, s.y, s.w, 4);
      g.fillStyle = '#8f78ad';
      g.fillRect(s.x, s.y, s.w, 1);
      g.fillStyle = PAL.solidDark;
      g.fillRect(s.x, s.y + 4, s.w, 2);
      for (let x = s.x + 4; x < s.x + s.w - 2; x += 16) g.fillRect(x, s.y + 6, 2, 6);
      return;
    }
    const base = s.noThread ? PAL.noThread : PAL.solid;
    g.fillStyle = base;
    g.fillRect(s.x, s.y, s.w, s.h);
    // brick / tile texture
    for (let ty = s.y; ty < s.y + s.h; ty += 16) {
      for (let tx = s.x; tx < s.x + s.w; tx += 16) {
        const h = this.hash(tx, ty);
        g.fillStyle = s.noThread ? '#47192a' : PAL.solidDark;
        g.fillRect(tx, ty + 15, 16, 1);
        g.fillRect(tx + ((ty / 16) % 2 ? 8 : 0), ty, 1, 15);
        if (h > 0.6) {
          g.fillStyle = s.noThread ? '#6e2c3f' : '#352e4e';
          g.fillRect(tx + Math.floor(h * 12), ty + Math.floor(h * 97) % 12, 2, 1);
        }
        if (s.noThread && ((tx + ty) / 16) % 2 === 0) {
          g.fillStyle = '#7a2a40';
          for (let i = 0; i < 12; i++) g.fillRect(tx + 2 + i, ty + 2 + i, 1, 1);
        }
      }
    }
    // edges
    g.fillStyle = s.noThread ? '#8c3a52' : PAL.solidLight;
    g.fillRect(s.x, s.y, s.w, 2);
    g.fillStyle = s.noThread ? '#6b2b3e' : '#3a3254';
    g.fillRect(s.x, s.y, 1, s.h);
    g.fillRect(s.x + s.w - 1, s.y, 1, s.h);
    g.fillStyle = PAL.solidDark;
    g.fillRect(s.x, s.y + s.h - 1, s.w, 1);
  }

  drawBackground(g: CanvasRenderingContext2D, camX: number, camY: number): void {
    const grad = g.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, PAL.bgTop);
    grad.addColorStop(1, PAL.bgBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);
    // moon
    g.fillStyle = '#e8dcef';
    g.fillRect(520 - Math.round(camX * 0.02) % 40, 40, 18, 18);
    g.fillStyle = '#b9a9c9';
    g.fillRect(520 - Math.round(camX * 0.02) % 40 + 4, 44, 4, 3);
    // parallax city silhouettes
    this.drawSkyline(g, camX, camY, 0.15, '#1d1430', 150, 64, 1);
    this.drawSkyline(g, camX, camY, 0.35, '#26193a', 200, 48, 2);
  }

  private drawSkyline(g: CanvasRenderingContext2D, camX: number, camY: number, k: number, color: string, base: number, bw: number, seed: number): void {
    const off = camX * k;
    const yoff = Math.round(-camY * k * 0.3);
    const start = Math.floor(off / bw) - 1;
    for (let i = start; i < start + Math.ceil(VIEW_W / bw) + 3; i++) {
      const h = 40 + Math.floor(this.hash(i, seed) * 110);
      const x = Math.round(i * bw - off);
      g.fillStyle = color;
      g.fillRect(x, base - h + yoff + 140, bw - 6, VIEW_H);
      // windows
      g.fillStyle = seed === 1 ? '#3a2550' : '#5a2f5f';
      for (let wy = base - h + yoff + 150; wy < VIEW_H; wy += 12) {
        for (let wx = x + 6; wx < x + bw - 12; wx += 10) {
          if (this.hash(wx + i, wy) > 0.82) g.fillRect(wx, wy, 3, 4);
        }
      }
    }
  }

  drawTerrain(g: CanvasRenderingContext2D, camX: number, camY: number, viewW = VIEW_W, viewH = VIEW_H): void {
    const x0 = Math.floor(camX / CHUNK), x1 = Math.floor((camX + viewW) / CHUNK);
    const y0 = Math.floor(camY / CHUNK), y1 = Math.floor((camY + viewH) / CHUNK);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const key = `${cx},${cy}`;
        let c = this.chunks.get(key);
        if (!c) this.chunks.set(key, (c = this.buildChunk(cx, cy)));
        g.drawImage(c, cx * CHUNK, cy * CHUNK);
      }
    }
  }

  drawMarkers(g: CanvasRenderingContext2D): void {
    g.font = '8px monospace';
    g.textAlign = 'center';
    for (const m of this.stage.markers) {
      g.fillStyle = 'rgba(255,180,220,0.55)';
      g.fillText(m.text, Math.round(m.x), Math.round(m.y));
    }
    for (const z of this.stage.zones) {
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.font = '16px monospace';
      g.textAlign = 'left';
      g.fillText(z.name, z.x0 + 40, z.spawn.y - 150);
      g.fillRect(z.x0, 0, 1, this.stage.height);
    }
  }
}
