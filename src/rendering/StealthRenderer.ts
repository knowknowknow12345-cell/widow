import type { GameWorld } from '../core/GameWorld';
import { NOVA_RADIUS } from '../enemies/BossAI';
import { PAL } from './Palette';

/** Traps, lures, gravity wells, boss telegraphs, prompts, bind threads, sense markers. */
export class StealthRenderer {
  constructor(private w: GameWorld) {}

  drawWorld(g: CanvasRenderingContext2D, frame: number, hand: { x: number; y: number }): void {
    const w = this.w, sk = w.skills;
    // lure posts
    for (const l of w.stage.interactables) {
      g.fillStyle = '#3a3048'; g.fillRect(l.x - 1, l.y - 26, 3, 26);
      g.fillStyle = '#c8a040'; g.fillRect(l.x - 4, l.y - 30, 9, 6);
      g.fillStyle = '#806020'; g.fillRect(l.x - 1, l.y - 24, 3, 2);
    }
    // gravity wells
    for (const h of w.hazards) {
      const k = Math.min(1, h.life / 0.5, (h.maxLife - h.life) / 0.3 + 0.2);
      g.globalAlpha = 0.7 * k;
      for (let i = 0; i < 4; i++) {
        const r = ((frame * 1.5 + i * 30) % h.r);
        g.strokeStyle = i % 2 ? '#b49bff' : '#6d4ac2';
        g.beginPath(); g.arc(h.x, h.y, h.r - r, 0, Math.PI * 2); g.stroke();
      }
      g.fillStyle = '#12081f'; g.beginPath(); g.arc(h.x, h.y, 10 + Math.sin(frame * 0.3) * 2, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#e0d0ff'; g.stroke();
      g.globalAlpha = 1;
    }
    // boss telegraphs
    for (const e of w.enemies) {
      if (!e.def.boss || !e.attack || e.down) continue;
      const a = e.attack, wind = a.frame < a.windup, k = a.frame / Math.max(1, a.windup);
      g.lineWidth = 1;
      if (a.id === 'slam' && wind) {
        g.strokeStyle = frame % 6 < 3 ? '#ff4050' : '#ffb0b0';
        g.strokeRect(e.cx - 56 + 0.5, e.feetY - 46 + 0.5, 112 * k, 46);
        g.strokeRect(e.cx - 56 + 0.5, e.feetY - 46 + 0.5, 112, 46);
      } else if (a.id === 'well' && wind) {
        g.strokeStyle = '#b49bff';
        g.setLineDash([3, 3]);
        g.beginPath(); g.arc(a.tx!, a.ty!, 120 * (1 - k * 0.3), 0, Math.PI * 2); g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#b49bff'; g.fillRect(a.tx! - 1, a.ty! - 6, 2, 12); g.fillRect(a.tx! - 6, a.ty! - 1, 12, 2);
      } else if (a.id === 'airSlam' && a.ty !== -1) {
        const gx = e.cx, gy = w.stage.bossArena.floorY;
        g.fillStyle = frame % 6 < 3 ? 'rgba(255,64,80,0.6)' : 'rgba(255,64,80,0.3)';
        g.fillRect(gx - 70, gy - 3, 140, 3);
      } else if (a.id === 'orbs' && wind) {
        g.fillStyle = '#b49bff';
        for (let i = 0; i < 5; i++) {
          const ang = frame * 0.2 + i * 1.256;
          g.fillRect(e.cx + Math.cos(ang) * 20 * (1 - k) - 1, e.box.y + 20 + Math.sin(ang) * 20 * (1 - k) - 1, 3, 3);
        }
      }
      else if (a.id === 'rush' && wind) {
        // dash lane along the floor
        const fy = w.stage.bossArena.floorY;
        g.fillStyle = frame % 6 < 3 ? 'rgba(255,64,80,0.55)' : 'rgba(255,64,80,0.25)';
        const x0 = a.dir > 0 ? e.cx : w.stage.bossArena.x0, x1 = a.dir > 0 ? w.stage.bossArena.x1 : e.cx;
        g.fillRect(x0, fy - 3, (x1 - x0) * Math.min(1, k * 1.4), 3);
        g.fillStyle = '#ff4050';
        for (let i = 0; i < 3; i++) g.fillRect(e.cx + a.dir * (24 + i * 8), e.cy - 1, 4, 2);
      } else if (a.id === 'nova') {
        const fy = w.stage.bossArena.floorY, cx = wind ? e.cx : (a.tx ?? e.cx);
        if (wind) {
          g.fillStyle = frame % 6 < 3 ? 'rgba(180,155,255,0.7)' : 'rgba(180,155,255,0.3)';
          g.fillRect(cx - NOVA_RADIUS * k, fy - 2, NOVA_RADIUS * 2 * k, 2);
        } else if (a.frame < a.windup + a.active) {
          const r = NOVA_RADIUS * (a.frame - a.windup + 1) / a.active;
          g.fillStyle = '#e0d0ff';
          g.fillRect(cx - r - 5, fy - 16, 10, 16); g.fillRect(cx + r - 5, fy - 16, 10, 16);
        }
      }
      if (e.vulnerable) {
        g.fillStyle = frame % 10 < 5 ? '#ffe27a' : '#fff6c0';
        g.textAlign = 'center'; g.font = '8px monospace';
        g.fillText('OPEN', e.cx, e.box.y - 8);
      }
    }
    // prompts
    const p = w.player;
    g.font = '8px monospace'; g.textAlign = 'center';
    if (sk.assassinTarget && !sk.assassination) {
      const e = sk.assassinTarget;
      const y = Math.round(e.box.y) - 26 + (frame % 40 < 20 ? 0 : -1);
      g.fillStyle = 'rgba(10,6,18,0.75)'; g.fillRect(Math.round(e.cx) - 22, y - 8, 44, 11);
      g.fillStyle = PAL.thread; g.fillText(e.def.assassinate === 'kill' ? 'F 암살' : 'F 기습', Math.round(e.cx), y);
    } else if (sk.nearLure) {
      g.fillStyle = 'rgba(10,6,18,0.75)'; g.fillRect(Math.round(p.cx) - 22, Math.round(p.box.y) - 22, 44, 11);
      g.fillStyle = '#ffe27a'; g.fillText('F 유인', Math.round(p.cx), Math.round(p.box.y) - 14);
    }
  }
}
