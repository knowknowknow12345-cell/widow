import art from '../../../assets/characters/stage02/harbor.json';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { sheet } from '../StageArt';
import { F, hash, mod, type G } from './HarborDraw';

interface Layer { src: string; w: number; h: number; ground?: number; beacons?: number[][] }

/** Camera height at the quay: the layers move away from there. */
const QUAY_CAM = 1296;
/** She goes aboard inside the closed flooded facility: from this camera x on the backdrop is the open sea. */
const SEA_FROM = 1200 * 16;

/**
 * The night harbour behind STAGE 02 (명세 38), screen space: sky, clouds, the far city and its bridge, the
 * sea, a passing ship, then quay cranes and the container yard, or the swell once she is aboard. Weak rain
 * in the wind falls here only, behind everything she plays on, so it never covers a shot or a trap.
 */
export class HarborBackdrop {
  draw(g: G, camX: number, camY: number, t: number): void {
    const up = QUAY_CAM - camY, sea = camX > SEA_FROM;
    g.drawImage(sheet(art.sky.src), 0, Math.round(20 - Math.min(20, Math.max(0, up * 0.012))), VIEW_W, VIEW_H, 0, 0, VIEW_W, VIEW_H);
    this.row(g, art.clouds, camX * 0.02 + t * 2, 18 + up * 0.02, t);
    const horizon = Math.round(206 + up * 0.085);
    if (horizon + art.sea.h < VIEW_H) F(g, '#081626', 0, horizon + art.sea.h - 1, VIEW_W, VIEW_H - horizon - art.sea.h + 1);
    this.row(g, art.sea, camX * 0.05, horizon, t);
    this.glitter(g, camX * 0.05, horizon, t);
    this.row(g, art.city, camX * 0.05, horizon - art.city.ground, t);
    const ship = art.ship as Layer, sx = mod(900 - camX * 0.09 - t * 1.4, 1400) - ship.w;
    if (sx < VIEW_W) {
      const y = horizon + 14 - ship.ground! + Math.round(Math.sin(t * 0.5) * 0.8);
      g.drawImage(sheet(ship.src), Math.round(sx), y);
      this.beacons(g, ship, Math.round(sx), y, t);
    }
    if (!sea) {
      this.row(g, art.cranes, camX * 0.2, 262 + up * 0.2 - art.cranes.ground, t);
      this.row(g, art.yard, camX * 0.42, 300 + up * 0.42 - art.yard.ground, t);
    } else [[0.2, 232], [0.4, 262], [0.7, 300]].forEach(([k, y], i) => {
      const w = art.waves[i];
      this.row(g, w, camX * k + t * (4 + i * 5), y + up * k * 0.5 - w.ground + Math.sin(t * 0.9 + i * 1.7) * (1.5 + i), t);
    });
    this.rain(g, camX, camY, t);
  }

  private row(g: G, l: Layer, scroll: number, y: number, t: number): void {
    const im = sheet(l.src), top = Math.round(y);
    if (top > VIEW_H || top + l.h < 0) return;
    for (let x = -Math.floor(mod(scroll, l.w)); x < VIEW_W; x += l.w) {
      g.drawImage(im, x, top);
      if (l.beacons) this.beacons(g, l, x, top, t);
    }
  }

  /** Red aircraft warning lights, each with its own rhythm. */
  private beacons(g: G, l: Layer, x: number, y: number, t: number): void {
    for (const [bx, by] of l.beacons ?? []) {
      const px = x + bx, py = y + by;
      if (px < -4 || px > VIEW_W + 4 || mod(t / 2.6 + hash(bx, by), 1) > 0.36) continue;
      F(g, 'rgba(255,60,60,0.22)', px - 2, py - 2, 6, 6);
      F(g, '#ff5a50', px, py, 2, 2);
    }
  }

  /** Lights of the city on the water. */
  private glitter(g: G, scroll: number, horizon: number, t: number): void {
    for (let i = 0; i < 46; i++) {
      const h = hash(i, 3), a = 0.5 + 0.5 * Math.sin(t * (1.1 + h * 1.6) + i * 2.1);
      if (a < 0.35) continue;
      const d = hash(i, 9) ** 2 * 96;
      g.globalAlpha = a * 0.5 * (1 - d / 130);
      F(g, i % 3 ? '#ffcf8a' : '#8fe0dc', mod(h * 700 - scroll * (1 + d * 0.01), 700) - 30, horizon + 3 + d, 3 + d * 0.12, 1);
    }
    g.globalAlpha = 1;
  }

  private rain(g: G, camX: number, camY: number, t: number): void {
    for (let i = 0; i < 74; i++) {
      const near = i % 3 === 0, k = near ? 0.6 : 0.35, len = near ? 11 : 7;
      const x = mod(hash(i, 1) * 720 - camX * k - t * (near ? 120 : 80), 720) - 40;
      const y = mod(hash(i, 2) * 420 - camY * k + t * (near ? 520 : 400), 420) - 30;
      g.fillStyle = near ? 'rgba(168,204,224,0.20)' : 'rgba(150,186,208,0.13)';
      for (let j = 0; j < len; j += 2) g.fillRect(Math.round(x - j * 0.24), Math.round(y + j), 1, 2);
    }
  }
}
