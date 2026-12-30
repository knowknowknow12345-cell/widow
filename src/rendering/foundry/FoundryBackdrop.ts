import art from '../../../assets/characters/stage03/backdrop.json';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { readySheet } from '../StageArt';
import { F, glow, hash, mod, type G } from '../cheonhang/HarborDraw';
import { puffs } from './FoundryDraw';

interface Layer { src: string; w: number; h: number; ground?: number; lamps?: number[][]; smoke?: number[][] }

/** Where each view begins (world x): the yard under the open sky, the works, the furnaces, the assembly halls. */
const VIEWS = [{ id: 'yard', x: -1e9 }, { id: 'works', x: 200 * 16 }, { id: 'fire', x: 1778 * 16 }, { id: 'lab', x: 1976 * 16 }] as const;
/** Camera height in the yard: the layers move away from there. */
const YARD_CAM = 40 * 16;

/** What lies behind STAGE 03 (명세 7.2, 8), screen space: only what the open walls of the rooms let through is seen. */
export class FoundryBackdrop {
  /** The furnaces shake the picture behind them (명세 8 AREA 05): strength 0..1 of the moment. */
  draw(g: G, camX: number, camY: number, zoom: number, t: number): void {
    const vw = VIEW_W / zoom;
    for (let i = 0; i < VIEWS.length; i++) {
      const x0 = Math.max(0, (VIEWS[i].x - camX) * zoom), x1 = Math.min(VIEW_W, i + 1 < VIEWS.length ? (VIEWS[i + 1].x - camX) * zoom : VIEW_W);
      if (x1 <= x0 || VIEWS[i].x > camX + vw) continue;
      const clip = x0 > 0 || x1 < VIEW_W;
      if (clip) { g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, VIEW_H); g.clip(); }
      if (i === 0) this.yard(g, camX, camY, t);
      else this.hall(g, art[VIEWS[i].id as 'works' | 'fire' | 'lab'], camX, camY, t, VIEWS[i].id === 'fire');
      if (clip) g.restore();
    }
  }

  private yard(g: G, camX: number, camY: number, t: number): void {
    const up = YARD_CAM - camY, sky = readySheet(art.sky.src);
    if (!sky) return;
    g.drawImage(sky, 0, Math.round(Math.max(0, 40 - Math.min(40, up * 0.03))), VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    this.row(g, art.smog, camX * 0.02 + t * 3, 14 + up * 0.03, t);
    const h = 236 + up * 0.08;
    F(g, '#1b1112', 0, h - 2, VIEW_W, VIEW_H);
    this.smoke(g, art.plant, camX * 0.06, h - art.plant.ground, t);
    this.row(g, art.plant, camX * 0.06, h - art.plant.ground, t);
    this.row(g, art.cranes, camX * 0.16, 276 + up * 0.17 - art.cranes.ground, t);
    this.row(g, art.hills, camX * 0.3, 318 + up * 0.3 - art.hills.ground, t);
    F(g, '#160f0f', 0, 316 + up * 0.3, VIEW_W, VIEW_H);
    for (let i = 0; i < 26; i++) { // ash in the wind
      const x = mod(hash(i, 1) * 700 - camX * 0.4 - t * (14 + hash(i, 4) * 22), 700) - 30, y = mod(hash(i, 2) * 400 + t * (9 + hash(i, 5) * 12) + Math.sin(t + i) * 5, 400) - 20;
      F(g, i % 4 ? 'rgba(150,120,104,0.35)' : 'rgba(255,150,70,0.5)', x, y, i % 3 ? 1 : 2, 1);
    }
  }

  private hall(g: G, l: { far: Layer; near: Layer }, camX: number, camY: number, t: number, hot: boolean): void {
    const far = readySheet(l.far.src), y = -Math.round(Math.max(0, Math.min(60, camY * 0.06)));
    if (!far) return;
    const w = l.far.w, s = mod(camX * 0.14, w);
    if (!hot) for (let x = -Math.floor(s); x < VIEW_W; x += w) g.drawImage(far, x, y);
    else for (let yy = 0; yy < VIEW_H; yy += 6) { // hot air: every strip of the far hall swims a little, more towards the ground
      const k = 0.35 + 0.65 * (yy / VIEW_H), dx = Math.round(Math.sin(t * 3.1 + yy * 0.085) * 1.6 * k + Math.sin(t * 5.3 + yy * 0.19) * 1.1 * k);
      for (let x = -Math.floor(s) + dx; x < VIEW_W; x += w) g.drawImage(far, 0, yy - y, w, 6, x, yy, w, 6);
      if (-Math.floor(s) + dx > 0) g.drawImage(far, w - 4, yy - y, 4, 6, -Math.floor(s) + dx - 4, yy, 4, 6);
    }
    if (hot) { const a = 0.05 + 0.025 * Math.sin(t * 1.7) + 0.015 * Math.sin(t * 4.3); glow(g, VIEW_W / 2, VIEW_H + 60, 420, '255,110,30', a * 2.2, 6); }
    this.row(g, l.near, camX * 0.34, y * 1.0 - (hot ? 6 : 0), t);
    if (hot) for (let i = 0; i < 22; i++) { // embers
      const k = mod(t * (0.09 + hash(i, 6) * 0.1) + hash(i, 3), 1), x = mod(hash(i, 1) * 720 - camX * 0.5 + Math.sin(t * 1.3 + i) * 12, 720) - 40;
      F(g, k < 0.6 ? '#ff9a3c' : '#a33c12', x, VIEW_H - k * 380, 1 + (i % 3 === 0 ? 1 : 0), 1);
    }
  }

  private row(g: G, l: Layer, scroll: number, y: number, t: number): void {
    const im = readySheet(l.src), top = Math.round(y);
    if (!im || top > VIEW_H || top + l.h < 0) return;
    for (let x = -Math.floor(mod(scroll, l.w)); x < VIEW_W; x += l.w) {
      g.drawImage(im, x, top);
      for (const [bx, by] of l.lamps ?? []) {
        const px = x + bx, py = top + by;
        if (px < -4 || px > VIEW_W + 4 || mod(t / 2.4 + hash(bx, by), 1) > 0.4) continue;
        F(g, 'rgba(255,60,40,0.22)', px - 2, py - 2, 6, 6); F(g, '#ff5a40', px, py, 2, 2);
      }
    }
  }

  private smoke(g: G, l: Layer, scroll: number, y: number, t: number): void {
    for (let x = -Math.floor(mod(scroll, l.w)); x < VIEW_W; x += l.w) for (const [sx, sy] of l.smoke ?? []) {
      const px = x + sx;
      if (px > -90 && px < VIEW_W + 90) puffs(g, px, y + sy, t * 0.16 + hash(sx, 2) * 9, 90, '58,42,38', 0.5, 8, 11, 70);
    }
  }
}
