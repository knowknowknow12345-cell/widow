import type { GameWorld } from '../core/GameWorld';
import type { AnimationController } from '../animation/AnimationController';
import { CHARGE_FULL_FRAMES } from '../combat/CombatController';
import { totalFrames } from '../combat/AttackData';
import { PAL } from './Palette';

/** Weapons formed from thread, slash arcs, projectiles, damage numbers. */
export class CombatRenderer {
  constructor(private w: GameWorld) {}

  private handWorld(anim: AnimationController, feetX: number, feetY: number, facing: number) {
    const hand = anim.socketWorld('handR', feetX, feetY, facing);
    const rot = anim.rig.bone('Forearm_R').worldRotation;
    const ang = facing > 0 ? rot : Math.PI - rot;
    return { ...hand, ang };
  }

  drawWeapon(g: CanvasRenderingContext2D, anim: AnimationController, feetX: number, feetY: number, frame: number): void {
    const w = this.w, c = w.combat, p = w.player;
    const h = this.handWorld(anim, feetX, feetY, p.facing);
    const line = (len: number, width: number, color: string, ang = h.ang) => {
      g.strokeStyle = color; g.lineWidth = width;
      g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.x + Math.cos(ang) * len, h.y + Math.sin(ang) * len); g.stroke();
    };
    if (c.state === 'attack' && c.attack) {
      const a = c.attack;
      const t = c.frame / totalFrames(a);
      if (a.weapon === 'sword') {
        line(a.id === 'chargeSlash' ? 34 : 24, 3, PAL.threadDark);
        line(a.id === 'chargeSlash' ? 34 : 24, 1, PAL.threadBright);
      } else if (a.weapon === 'whip') {
        const reach = a.startup <= c.frame && c.frame < a.startup + a.active ? 96 : 20 + 60 * Math.min(1, t * 2);
        g.strokeStyle = PAL.thread; g.lineWidth = 1;
        g.beginPath(); g.moveTo(h.x, h.y);
        const ex = p.cx + c.dir * reach, ey = p.cy - 22;
        g.quadraticCurveTo((h.x + ex) / 2, Math.min(h.y, ey) - 22 * (1 - t), ex, ey);
        g.stroke();
      } else if (a.weapon === 'spear') {
        const ang = c.dir > 0 ? 0 : Math.PI;
        const len = a.id === 'spearDash' ? 40 : 60 * Math.min(1, c.frame / a.startup);
        line(len, 3, PAL.threadDark, ang);
        line(len, 1, PAL.threadBright, ang);
        const tx = h.x + Math.cos(ang) * len, ty = h.y;
        g.fillStyle = PAL.threadBright;
        g.beginPath(); g.moveTo(tx + c.dir * 8, ty); g.lineTo(tx, ty - 3); g.lineTo(tx, ty + 3); g.fill();
      } else if (a.weapon === 'needle' && c.frame < a.startup) {
        g.fillStyle = PAL.threadBright; g.fillRect(Math.round(h.x) - 1, Math.round(h.y) - 1, 3, 3);
      }
    } else if (c.state === 'charging') {
      const k = Math.min(1, c.chargeFrames / CHARGE_FULL_FRAMES);
      line(10 + 10 * k, 1, k >= 1 ? (frame % 6 < 3 ? '#ffffff' : PAL.thread) : PAL.threadDark);
      if (frame % 3 === 0) w.fx.particles.push({ x: h.x + (Math.random() - 0.5) * 20, y: h.y + (Math.random() - 0.5) * 20, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, color: k >= 1 ? '#ffffff' : PAL.thread, size: 1, gravity: 0 });
      if (k >= 1) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(p.cx, p.cy - 4, 18 + (frame % 10), 0, Math.PI * 2); g.stroke(); }
    } else if (c.state === 'guard' || c.state === 'parry') {
      // woven thread shield
      const sx = Math.round(p.cx + p.facing * 13), sy = Math.round(p.cy - 6);
      g.strokeStyle = c.state === 'parry' ? '#ffffff' : c.isParryWindow() ? PAL.threadBright : PAL.thread;
      g.lineWidth = 1;
      g.beginPath();
      for (let i = -3; i <= 3; i++) { g.moveTo(sx - 3, sy + i * 5); g.lineTo(sx + 3, sy + i * 5 + 3); g.moveTo(sx + 3, sy + i * 5); g.lineTo(sx - 3, sy + i * 5 + 3); }
      g.moveTo(sx, sy - 18); g.lineTo(sx + p.facing * 4, sy); g.lineTo(sx, sy + 18);
      g.stroke();
    }
  }

  drawSlashes(g: CanvasRenderingContext2D): void {
    const p = this.w.player;
    for (const s of this.w.fx.slashes) {
      const k = s.life / s.maxLife;
      const cx = s.follow ? p.cx + s.x : s.x, cy = s.follow ? p.cy + s.y : s.y;
      const toRad = (deg: number) => {
        const a = (deg * Math.PI) / 180;
        return s.facing > 0 ? a : Math.PI - a;
      };
      const prog = 1 - k;
      const a0 = toRad(s.from), a1 = toRad(s.from + (s.to - s.from) * Math.min(1, prog * 1.8 + 0.2));
      const ccw = s.facing > 0 ? s.to < s.from : s.to > s.from;
      g.globalAlpha = Math.min(1, k * 1.5);
      g.strokeStyle = s.color;
      g.lineWidth = Math.max(1, s.width * k);
      g.beginPath();
      g.arc(cx, cy, s.radius, a0, a1, ccw);
      g.stroke();
      if (s.width > 3) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, s.radius + 1, a0, a1, ccw);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  drawProjectiles(g: CanvasRenderingContext2D, frame: number): void {
    for (const pr of this.w.combatSys.projectiles) {
      if (pr.kind === 'needle' || pr.team === 'player') {
        const l = Math.hypot(pr.vx, pr.vy) || 1;
        g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
        g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(pr.x - (pr.vx / l) * 8, pr.y - (pr.vy / l) * 8); g.stroke();
      } else if (pr.kind === 'gravityOrb') {
        g.fillStyle = '#2a1a4a'; g.beginPath(); g.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2); g.fill();
        g.strokeStyle = frame % 6 < 3 ? '#b49bff' : '#e0d0ff'; g.beginPath(); g.arc(pr.x, pr.y, pr.radius + 1, 0, Math.PI * 2); g.stroke();
      } else {
        g.fillStyle = '#ffd080'; g.fillRect(Math.round(pr.x) - 2, Math.round(pr.y) - 1, 4, 2);
      }
    }
  }

  drawTexts(g: CanvasRenderingContext2D): void {
    g.font = '8px monospace';
    g.textAlign = 'center';
    for (const t of this.w.fx.texts) {
      g.globalAlpha = Math.min(1, t.life * 2);
      g.fillStyle = '#140d1c';
      g.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      g.fillStyle = t.color;
      g.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    g.globalAlpha = 1;
  }
}
