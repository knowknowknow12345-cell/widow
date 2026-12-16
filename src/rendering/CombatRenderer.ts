import type { GameWorld } from '../core/GameWorld';
import type { AnimationController } from '../animation/AnimationController';
import { PAL } from './Palette';

/** Weapons formed from thread, slash arcs, projectiles, damage numbers. */
export class CombatRenderer {
  constructor(private w: GameWorld) {}

  private handWorld(anim: AnimationController, feetX: number, feetY: number, facing: number, left = false) {
    const hand = anim.socketWorld(left ? 'handL' : 'handR', feetX, feetY, facing);
    const rot = anim.rig.bone(left ? 'ForearmNear' : 'ForearmFar').worldRotation;
    const ang = facing > 0 ? rot : Math.PI - rot;
    return { ...hand, ang };
  }

  drawWeapon(g: CanvasRenderingContext2D, anim: AnimationController, feetX: number, feetY: number, frame: number): void {
    const w = this.w, c = w.combat, p = w.player;
    const h = this.handWorld(anim, feetX, feetY, anim.facing);
    const line = (len: number, width: number, color: string, ang = h.ang) => {
      g.strokeStyle = color; g.lineWidth = width;
      g.beginPath(); g.moveTo(h.x, h.y); g.lineTo(h.x + Math.cos(ang) * len, h.y + Math.sin(ang) * len); g.stroke();
    };
    if (c.state === 'attack' && c.attack) {
      const a = c.attack;
      // per-key weapon grip from the clip (KeyExtras.weapon): angle relative to the forearm, length scale
      const wp = anim.weapon;
      const ang = h.ang + ((wp?.angle ?? 0) * Math.PI / 180) * (anim.facing > 0 ? 1 : -1);
      const lenK = wp?.len ?? 1;
      if (a.weapon === 'sword') {
        // thread saber: glowing pink blade, white-hot core (not a metal sword)
        const len = (a.kind === 'charge' ? 40 : a.kind === 'dash' ? 34 : 30) * lenK;
        g.globalAlpha = 0.45; line(len + 1, 5, PAL.thread, ang); g.globalAlpha = 1;
        line(len, 3, PAL.threadBright, ang);
        line(len - 3, 1, '#ffffff', ang);
        g.fillStyle = PAL.threadDark; g.fillRect(Math.round(h.x) - 1, Math.round(h.y) - 1, 3, 3); // grip knot
      } else if (a.weapon === 'spear') {
        // thread spear: long thin pink shaft + a plain triangular head (longer reach than the sword)
        const len = 64 * lenK;
        const back = 14;
        // the thrust (and the charged rush) is horizontal like its hitbox: the spear levels out from the
        // forearm angle as the thrust lands, so a leaning pose never points it into the floor
        const level = anim.facing > 0 ? 0 : Math.PI;
        const k = c.frame < a.startup - 3 ? 0 : c.frame < a.startup ? (c.frame - (a.startup - 3)) / 3 : c.frame < a.startup + a.active + 4 ? 1 : 0.5;
        const d = Math.atan2(Math.sin(level - ang), Math.cos(level - ang));
        const ang2 = ang + d * k;
        const bx = h.x - Math.cos(ang2) * back, by = h.y - Math.sin(ang2) * back;
        const tx = h.x + Math.cos(ang2) * len, ty = h.y + Math.sin(ang2) * len;
        g.strokeStyle = PAL.thread; g.lineWidth = 2;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke();
        g.strokeStyle = '#ffffff'; g.lineWidth = 1; g.globalAlpha = 0.6;
        g.beginPath(); g.moveTo(bx, by); g.lineTo(tx, ty); g.stroke(); g.globalAlpha = 1;
        const cx = Math.cos(ang2), sy = Math.sin(ang2);
        g.fillStyle = PAL.threadBright;
        g.beginPath();
        g.moveTo(tx + cx * 9, ty + sy * 9);
        g.lineTo(tx - sy * 4, ty + cx * 4);
        g.lineTo(tx + sy * 4, ty - cx * 4);
        g.closePath(); g.fill();
      } else if (a.weapon === 'needle' && c.frame < a.startup) {
        // the needle forms at the LEFT hand's fingertips (no gun): a short bright sliver along the arm
        const l = this.handWorld(anim, feetX, feetY, anim.facing, true);
        g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
        g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(l.x + Math.cos(l.ang) * 7, l.y + Math.sin(l.ang) * 7); g.stroke();
      } else if (a.weapon === 'bind' && c.frame < a.startup) {
        // the bomb in the hand before the throw: a ball of wound thread
        this.drawThreadBall(g, h.x, h.y, 4, frame);
      }
    }
    if (c.charging && c.chargeFrames > 4) {
      const k = c.chargeRatio;
      line(10 + 10 * k, 1, k >= 1 ? (frame % 6 < 3 ? '#ffffff' : PAL.thread) : PAL.threadDark);
      if (frame % 3 === 0) w.fx.particles.push({ x: h.x + (Math.random() - 0.5) * 20, y: h.y + (Math.random() - 0.5) * 20, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, color: k >= 1 ? '#ffffff' : PAL.thread, size: 1, gravity: 0 });
      if (k >= 1) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(p.cx, p.cy - 4, 18 + (frame % 10), 0, Math.PI * 2); g.stroke(); }
    }
  }

  /** A ball of wound pink thread (the bind bomb). */
  private drawThreadBall(g: CanvasRenderingContext2D, x: number, y: number, r: number, frame: number): void {
    g.fillStyle = PAL.threadDark;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
    const spin = frame * 0.25;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI) / 3;
      g.beginPath(); g.ellipse(x, y, r, r * 0.45, a, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), 1, 1);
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
      if (pr.kind === 'bind') {
        // bind bomb: a ball of pink thread (not a metal grenade), spinning as it flies
        this.drawThreadBall(g, pr.x, pr.y, pr.radius + 1, frame);
      } else if (pr.kind === 'needle' || pr.team === 'player') {
        // thread needle: thin sharp pink sliver with a white tip
        const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l;
        g.strokeStyle = PAL.thread; g.lineWidth = 1; g.globalAlpha = 0.6;
        g.beginPath(); g.moveTo(pr.x - ux * 4, pr.y - uy * 4); g.lineTo(pr.x - ux * 14, pr.y - uy * 14); g.stroke(); g.globalAlpha = 1;
        g.strokeStyle = PAL.threadBright;
        g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(pr.x - ux * 9, pr.y - uy * 9); g.stroke();
        g.fillStyle = '#ffffff'; g.fillRect(Math.round(pr.x), Math.round(pr.y), 1, 1);
      } else if (pr.kind === 'orb') {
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
