import type { GameWorld } from '../core/GameWorld';
import type { SocketName } from '../thread/ThreadTypes';
import { PAL } from './Palette';

export type SocketLookup = (name: SocketName) => { x: number; y: number };

/** Draws active threads (multiple strands, tension, slack curve) and thread ghosts. */
export class ThreadRenderer {
  constructor(private world: GameWorld) {}

  draw(g: CanvasRenderingContext2D, socket: SocketLookup, alphaPos: { x: number; y: number }): void {
    const th = this.world.thread, p = this.world.player;
    const a = th.anchor;
    if (a) {
      const s = socket(th.socket);
      const dist = Math.hypot(a.x - alphaPos.x, a.y - alphaPos.y);
      let sag = 0;
      let tension = 0;
      if (th.mode === 'swing') {
        sag = Math.max(0, th.swing.length - dist) * 0.6;
        tension = Math.min(1, th.swing.tension / 3000);
      } else {
        tension = 1;
      }
      // attach "zip": the thread extends to the anchor over a few frames
      const grow = Math.min(1, (th.attachFrames + 1) / 3);
      const ex = s.x + (a.x - s.x) * grow, ey = s.y + (a.y - s.y) * grow;
      const strands = th.mode === 'wire' ? 3 : 2;
      for (let i = 0; i < strands; i++) {
        const off = (i - (strands - 1) / 2) * 1.2;
        g.strokeStyle = i === 0 ? PAL.thread : tension > 0.6 ? PAL.threadBright : PAL.threadDark;
        g.lineWidth = i === 0 ? 1 + tension : 1;
        g.globalAlpha = i === 0 ? 1 : 0.65;
        g.beginPath();
        g.moveTo(Math.round(s.x) + 0.5, Math.round(s.y) + 0.5);
        const mx = (s.x + ex) / 2 + off, my = (s.y + ey) / 2 + sag + off;
        if (sag > 0.5) g.quadraticCurveTo(mx, my + sag, ex + 0.5, ey + 0.5);
        else g.lineTo(Math.round(ex) + 0.5 + off * 0.3, Math.round(ey) + 0.5);
        g.stroke();
      }
      g.globalAlpha = 1;
      if (th.attachFrames < 8) {
        const r = 2 + th.attachFrames;
        g.strokeStyle = PAL.threadBright;
        g.lineWidth = 1;
        g.strokeRect(Math.round(a.x - r), Math.round(a.y - r), r * 2, r * 2);
      }
      g.fillStyle = PAL.threadBright;
      g.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 3, 3);
    }

    // thread leap spring
    if (th.leapFx > 0) {
      const k = th.leapFx / 14;
      const fs = socket('foot');
      g.strokeStyle = PAL.thread;
      g.globalAlpha = k;
      g.lineWidth = 1;
      g.beginPath();
      const n = 8;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = th.leapFrom.x + (fs.x - th.leapFrom.x) * t + (i % 2 ? 4 : -4) * k;
        const y = th.leapFrom.y + (fs.y - th.leapFrom.y) * t;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
      g.globalAlpha = 1;
    }

    // ghosts: retracting / snapping threads
    for (const gh of this.world.fx.threadGhosts) {
      const k = gh.life / gh.maxLife;
      g.globalAlpha = k;
      g.strokeStyle = gh.snap ? PAL.threadDark : PAL.thread;
      g.lineWidth = 1;
      g.beginPath();
      if (gh.snap) {
        // broken thread: two wavy halves
        const mx = (gh.ax + gh.bx) / 2, my = (gh.ay + gh.by) / 2;
        g.moveTo(gh.ax, gh.ay);
        g.quadraticCurveTo((gh.ax + mx) / 2 + 6 * k, (gh.ay + my) / 2 + 10 * (1 - k), mx, my + 8 * (1 - k));
        g.moveTo(gh.bx, gh.by);
        g.lineTo(gh.bx + (mx - gh.bx) * k, gh.by + (my - gh.by) * k + 6 * (1 - k));
      } else {
        // retract from the anchor toward the body
        const sx = gh.bx + (gh.ax - gh.bx) * k, sy = gh.by + (gh.ay - gh.by) * k;
        g.moveTo(sx, sy);
        g.lineTo(gh.bx, gh.by);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    void p;
  }
}
