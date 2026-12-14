import type { GameWorld } from '../core/GameWorld';
import type { SocketName } from '../thread/ThreadTypes';
import { PAL } from './Palette';

export type SocketLookup = (name: SocketName) => { x: number; y: number };

/** Draws active threads (multiple strands, fire extension, spin ring) and thread ghosts. */
export class ThreadRenderer {
  constructor(private world: GameWorld) {}

  draw(g: CanvasRenderingContext2D, socket: SocketLookup, alphaPos: { x: number; y: number }): void {
    const th = this.world.thread, p = this.world.player;
    const a = th.anchorPoint;
    if (a) {
      const s = socket(th.socket);
      const enemy = th.target?.kind === 'enemy';
      // fire: the thread zips out to the target over WIRE_FIRE_FRAMES
      const grow = th.extension;
      const ex = s.x + (a.x - s.x) * grow, ey = s.y + (a.y - s.y) * grow;
      const strands = 3;
      for (let i = 0; i < strands; i++) {
        const off = (i - (strands - 1) / 2) * 1.2;
        g.strokeStyle = i === 0 ? (enemy ? '#ff9ad0' : PAL.thread) : PAL.threadBright;
        g.lineWidth = i === 0 ? 2 : 1;
        g.globalAlpha = i === 0 ? 1 : 0.6;
        g.beginPath();
        g.moveTo(Math.round(s.x) + 0.5, Math.round(s.y) + 0.5);
        g.lineTo(Math.round(ex) + 0.5 + off * 0.3, Math.round(ey) + 0.5 + off * 0.3);
        g.stroke();
      }
      g.globalAlpha = 1;
      if (grow >= 1 && th.phaseFrames < 8) {
        const r = 2 + th.phaseFrames;
        g.strokeStyle = PAL.threadBright;
        g.lineWidth = 1;
        g.strokeRect(Math.round(a.x - r), Math.round(a.y - r), r * 2, r * 2);
      }
      if (grow >= 1) { g.fillStyle = PAL.threadBright; g.fillRect(Math.round(a.x) - 1, Math.round(a.y) - 1, 3, 3); }
    }

    // spin slash: thread ring around the body
    if (th.phase === 'spin') {
      const r = this.world.tuning.spinRadius;
      const k = th.phaseFrames;
      g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const a0 = k * 0.7 + i * 2.09;
        g.globalAlpha = 0.9 - i * 0.2;
        g.beginPath(); g.arc(alphaPos.x, alphaPos.y - 4, r - i * 3, a0, a0 + 1.6); g.stroke();
      }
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
