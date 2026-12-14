import type { GameWorld } from '../core/GameWorld';
import { enemyHitRects, visionCone } from '../enemies/EnemyAI';
import { ALERT_LABEL } from '../enemies/Enemy';

/** World-space debug overlays: hitboxes, hurtboxes, colliders, vision, velocity. */
export class DebugRenderer {
  constructor(private w: GameWorld) {}

  draw(g: CanvasRenderingContext2D): void {
    const w = this.w, p = w.player;
    if (w.flags.showVision) {
      for (const e of w.enemies) {
        if (!e.def.ai || e.down || e.def.boss) continue;
        const v = visionCone(e);
        const col = e.alert === 'combat' || e.alert === 'alert' ? '255,60,60' : e.alert === 'calm' ? '120,200,255' : '255,210,60';
        g.fillStyle = `rgba(${col},0.12)`;
        g.strokeStyle = `rgba(${col},0.5)`;
        g.beginPath();
        g.moveTo(v.x, v.y);
        g.arc(v.x, v.y, v.range, v.dir - v.half, v.dir + v.half);
        g.closePath();
        g.fill();
        g.stroke();
        g.font = '8px monospace';
        g.textAlign = 'center';
        g.fillStyle = `rgb(${col})`;
        g.fillText(ALERT_LABEL[e.alert], e.cx, e.box.y - 22);
      }
    }
    if (!w.flags.showHitboxes) return;
    g.lineWidth = 1;
    // player collider (cyan) & hurtbox (green)
    g.strokeStyle = '#40e0ff';
    g.strokeRect(Math.round(p.box.x) + 0.5, Math.round(p.box.y) + 0.5, p.box.w - 1, p.box.h - 1);
    g.strokeStyle = p.invuln > 0 ? '#888' : '#40ff60';
    const hb = w.combatSys.playerHurtbox.rect;
    g.strokeRect(Math.round(hb.x) - 1.5, Math.round(hb.y) - 1.5, hb.w + 3, hb.h + 3);
    // attack hitboxes (red)
    g.strokeStyle = '#ff3030';
    g.fillStyle = 'rgba(255,48,48,0.25)';
    for (const r of w.combat.hitbox.rects) { g.fillRect(r.x, r.y, r.w, r.h); g.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }
    // enemies: hurtbox (yellow), attack (orange)
    for (const e of w.enemies) {
      if (e.hurtbox.active) {
        g.strokeStyle = '#ffd040';
        g.strokeRect(Math.round(e.box.x) + 0.5, Math.round(e.box.y) + 0.5, e.box.w - 1, e.box.h - 1);
      }
      g.fillStyle = 'rgba(255,140,0,0.3)';
      for (const r of enemyHitRects(e, w)) { g.fillRect(r.x, r.y, r.w, r.h); }
    }
    // velocity vector
    g.strokeStyle = '#ffffff';
    g.beginPath();
    g.moveTo(p.cx, p.cy);
    g.lineTo(p.cx + p.vel.x * 0.12, p.cy + p.vel.y * 0.12);
    g.stroke();
    // thread range
    g.strokeStyle = 'rgba(255,79,168,0.25)';
    g.beginPath(); g.arc(p.cx, p.cy - 6, w.tuning.swingMaxLength, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = 'rgba(255,179,220,0.15)';
    g.beginPath(); g.arc(p.cx, p.cy - 6, w.tuning.wireRange, 0, Math.PI * 2); g.stroke();
  }
}
