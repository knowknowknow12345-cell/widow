import { GRAVITY_FIELD as G } from '../config/AtAbilities';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { lavaHitRect } from '../gimmicks/Foundry';
import { overlaps, type AABB } from '../physics/Collision';
import { raycast } from '../physics/Raycast';

/**
 * The gravity field of a paid 내려꽂아 베기. The gravity of the world is not touched: everything on the screen that
 * answers to gravity is told so, once, and each deals with it by itself (flyers come down, walkers grow heavy,
 * bosses follow their own rule, marked structures react). Enemies are not needed for the structures.
 */
export class GravityField {
  /** The one that shows right now. */
  shown: { x: number; y: number; t: number } | null = null;
  /** Fields so far, and what the last one reached (tests, lesson). */
  count = 0;
  last = { flyers: 0, walkers: 0, objects: 0 };

  constructor(private w: GameWorld) {}

  /** The whole screen as it is now. */
  get area(): AABB {
    const c = this.w.camera, m = G.margin;
    return { x: c.x - m, y: c.y - m, w: c.viewW + m * 2, h: c.viewH + m * 2 };
  }

  trigger(x: number, y: number): void {
    const w = this.w, area = this.area, n = { flyers: 0, walkers: 0, objects: 0 };
    this.shown = { x, y, t: 0 };
    this.count++;
    for (const e of w.enemies) {
      if (e.down || e.dropping || e.immune || !overlaps(area, e.box)) continue;
      const r = this.pull(e);
      if (r) n[r]++;
    }
    n.objects = w.gimmicks.attr.field('gravity', area);
    this.last = n;
    w.sounds.push('gravityField');
    w.camera.shake(6 * w.tuning.shakeScale, 20);
    // dust and scraps of the whole screen go down with it
    for (let i = 0; i < 46; i++) {
      const life = 0.35 + w.fx.rand() * 0.4;
      w.fx.particles.push({ x: area.x + w.fx.rand() * area.w, y: area.y + w.fx.rand() * area.h * 0.8, vx: 0, vy: 160 + w.fx.rand() * 260, life, maxLife: life, color: i % 3 ? '#a978ff' : i % 2 ? '#e6d4ff' : '#8a8598', size: i % 4 ? 1 : 2, gravity: 900 });
    }
  }

  private pull(e: Enemy): 'flyers' | 'walkers' | null {
    const d = e.def;
    if (d.boss) {
      if (d.gravityBoss) { e.slowed = Math.round(d.gravityBoss.time * 60); e.slowTo = d.gravityBoss.slow; }
      return null;
    }
    if (d.flying) {
      e.attack = null;
      e.heavy = 0;
      e.pull = { t: 0, floor: this.floorBelow(e) };
      return 'flyers';
    }
    if (d.stationary) return null;
    e.slowed = Math.round(G.slowTime * 60);
    e.slowTo = G.slow;
    return 'walkers';
  }

  /** There is a floor it can be pulled on to: solid, and nothing deadly before it. */
  private floorBelow(e: Enemy): boolean {
    const w = this.w, from = { x: e.cx, y: e.feetY - 2 }, hit = raycast(w.collision, from, { x: 0, y: 1 }, G.pull * G.airMax);
    if (!hit) return false;
    const way: AABB = { x: e.box.x, y: e.feetY, w: e.box.w, h: Math.max(1, hit.point.y - e.feetY) };
    return !w.gimmicks.foundry.lava.some((s) => overlaps(lavaHitRect(s), way)) && !w.gimmicks.spikes.at(way);
  }

  update(dt: number): void { if (this.shown && (this.shown.t += dt) > G.show) this.shown = null; }
  clear(): void { this.shown = null; }
}
