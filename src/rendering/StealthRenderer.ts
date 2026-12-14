import type { GameWorld } from '../core/GameWorld';
import { BOSS_ATTACKS } from '../enemies/BossAI';
import { VIEW_H, VIEW_W } from '../camera/Camera';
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
    // traps
    for (const t of sk.traps) {
      g.strokeStyle = PAL.thread; g.lineWidth = 1; g.globalAlpha = 0.8;
      g.beginPath();
      for (let i = 0; i <= 4; i++) { g.moveTo(t.x + i * 7, t.y + t.h); g.lineTo(t.x + t.w / 2, t.y); }
      g.moveTo(t.x, t.y + t.h - 1); g.lineTo(t.x + t.w, t.y + t.h - 1);
      g.stroke(); g.globalAlpha = 1;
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
      if (a.id === 'gSlam' && wind) {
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
        const gx = e.cx, gy = 50 * 16;
        g.fillStyle = frame % 6 < 3 ? 'rgba(255,64,80,0.6)' : 'rgba(255,64,80,0.3)';
        g.fillRect(gx - 70, gy - 3, 140, 3);
      } else if (a.id === 'orbs' && wind) {
        g.fillStyle = '#b49bff';
        for (let i = 0; i < 5; i++) {
          const ang = frame * 0.2 + i * 1.256;
          g.fillRect(e.cx + Math.cos(ang) * 20 * (1 - k) - 1, e.box.y + 20 + Math.sin(ang) * 20 * (1 - k) - 1, 3, 3);
        }
      }
      void BOSS_ATTACKS;
    }
    // bind thread
    if (sk.bindLine) {
      const t = sk.bindLine.target;
      g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
      g.beginPath(); g.moveTo(hand.x, hand.y); g.lineTo(t.cx, t.cy); g.stroke();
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

  /** Screen-space: arrows to revealed enemies outside the view. */
  drawHud(g: CanvasRenderingContext2D): void {
    const w = this.w, cam = w.camera;
    for (const e of w.enemies) {
      if (e.revealed <= 0 || e.down) continue;
      const sx = e.cx - cam.x, sy = e.cy - cam.y;
      if (sx >= 0 && sx <= VIEW_W && sy >= 0 && sy <= VIEW_H) continue;
      const cx = Math.max(8, Math.min(VIEW_W - 8, sx)), cy = Math.max(8, Math.min(VIEW_H - 8, sy));
      g.globalAlpha = Math.min(1, e.revealed / 30);
      g.fillStyle = e.alert === 'combat' ? '#ff4050' : PAL.thread;
      g.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5);
      g.globalAlpha = 1;
    }
  }
}
