import art from '../../../assets/characters/stage04/backdrop.json';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { readySheet } from '../StageArt';
import { F, glow, hash, mod, type G } from '../cheonhang/HarborDraw';

/** Where each view begins (world x): offices and cells, the halls of tanks, the part that has grown shut, the last laboratory. */
const VIEWS: { id: keyof typeof art; x: number }[] = [{ id: 'lab', x: -1e9 }, { id: 'vat', x: 374 * 16 }, { id: 'deep', x: 561 * 16 }, { id: 'vat', x: 712 * 16 }, { id: 'deep', x: 809 * 16 }, { id: 'lab', x: 884 * 16 }];

/** What lies behind STAGE 04, screen space: only what windows and open walls let through is seen. */
export class BiolabBackdrop {
  draw(g: G, camX: number, camY: number, zoom: number, t: number): void {
    const vw = VIEW_W / zoom;
    for (let i = 0; i < VIEWS.length; i++) {
      const x0 = Math.max(0, (VIEWS[i].x - camX) * zoom), x1 = Math.min(VIEW_W, i + 1 < VIEWS.length ? (VIEWS[i + 1].x - camX) * zoom : VIEW_W);
      if (x1 <= x0 || VIEWS[i].x > camX + vw) continue;
      const clip = x0 > 0 || x1 < VIEW_W, l = art[VIEWS[i].id], y = -Math.round(mod(camY * 0.05, 60));
      if (clip) { g.save(); g.beginPath(); g.rect(x0, 0, x1 - x0, VIEW_H); g.clip(); }
      this.row(g, l.far, camX * 0.14, y);
      if (VIEWS[i].id === 'deep') glow(g, 320, 190, 260, '150,30,34', 0.1 + 0.07 * Math.sin(t * 2.1), 6);
      this.row(g, l.near, camX * 0.34, y);
      if (VIEWS[i].id !== 'lab') for (let k = 0; k < 16; k++) { // spores
        const px = mod(hash(k, 1) * 700 - camX * 0.4 + Math.sin(t * 0.5 + k) * 18, 700) - 30, py = mod(hash(k, 2) * 400 - t * (5 + hash(k, 5) * 9), 400) - 20;
        F(g, VIEWS[i].id === 'vat' ? 'rgba(164,220,98,0.4)' : 'rgba(227,144,128,0.35)', px, py, k % 3 ? 1 : 2, 1);
      }
      if (clip) g.restore();
    }
  }
  private row(g: G, l: { src: string; w: number }, scroll: number, y: number): void {
    const im = readySheet(l.src);
    if (im) for (let x = -Math.floor(mod(scroll, l.w)); x < VIEW_W; x += l.w) g.drawImage(im, x, y);
  }
}
