import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { Enemy } from '../enemies/Enemy';
import { overlaps, type AABB } from '../physics/Collision';

/**
 * Recovery items left by beaten enemies (STAGE 03 명세 12), for every stage alike: one draw per life of an
 * ordinary enemy, at most one item. What it heals is what is missing, never more. No DOM; DropRenderer draws.
 */
export type DropKind = 'small' | 'large' | 'special';
export const DROPS = {
  small: { heal: 20, chance: 0.08, w: 12, h: 12 },
  large: { heal: 60, chance: 0.01, w: 18, h: 18 },
  /** Special AT for every ability she has absorbed; never left while she has none. */
  special: { heal: 20, chance: 0.05, w: 13, h: 16 },
  /** AT part 재순환 회로: chances × this. */
  recycle: 2,
  /** Seconds it lies there, and for how long before the end it blinks. */
  life: 10, blink: 3,
  pop: 210, gravity: 900, maxFall: 420, bounce: 0.38, rest: 70,
  /** Never more than this many at a time (the oldest goes). */
  max: 14,
} as const;

export interface Drop { id: number; kind: DropKind; box: AABB; prevX: number; prevY: number; vx: number; vy: number; age: number; resting: boolean }

/** One number (0..1) decides everything: small, large, special AT (`special`: she has an ability for it) or nothing. */
export function drawDrop(r: number, factor = 1, special = false): DropKind | null {
  const s = DROPS.small.chance * factor, l = s + DROPS.large.chance * factor, a = l + DROPS.special.chance * factor;
  return r < s ? 'small' : r < l ? 'large' : special && r < a ? 'special' : null;
}

/** Bosses, mid-bosses, story actors, targets and dummies leave nothing. */
export const leavesDrop = (e: Enemy): boolean => e.def.ai && !e.def.boss && !e.def.atBoss && !e.def.humanoid && !e.def.story && !e.def.training && !e.def.infinite;

export class Drops {
  items: Drop[] = [];
  /** Draws made so far (tests). */
  drawn = 0;
  private nextId = 1;
  /** Its own dice, so nothing else in the world changes with it. The game seeds it from the clock. */
  constructor(private w: GameWorld, private seed = 20260729) {}

  reseed(n: number): void { this.seed = (Math.abs(Math.floor(n)) % 2147483646) + 1; }
  rand(): number { this.seed = (this.seed * 48271) % 2147483647; return this.seed / 2147483647; }

  /** An enemy went down (told every tick; only the first one of its life counts). */
  defeated(e: Enemy): void {
    if (e.looted) return;
    e.looted = true;
    if (e.lost || !leavesDrop(e) || e.box.y >= this.w.stage.killY) return;
    this.drawn++;
    const kind = drawDrop(this.rand(), e.slain && this.w.parts.has('recycler') ? DROPS.recycle : 1, this.w.special.owned.length > 0);
    if (kind) this.spawn(kind, e.cx, e.cy);
  }

  spawn(kind: DropKind, x: number, y: number): Drop | null {
    const d = DROPS[kind], box = { x: x - d.w / 2, y: y - d.h / 2, w: d.w, h: d.h };
    if (this.w.collision.overlapsSolid(box)) { this.w.collision.depenetrate(box); if (this.w.collision.overlapsSolid(box)) return null; }
    const it: Drop = { id: this.nextId++, kind, box, prevX: box.x, prevY: box.y, vx: (this.rand() - 0.5) * 60, vy: -DROPS.pop, age: 0, resting: false };
    this.items.push(it);
    if (this.items.length > DROPS.max) this.items.shift();
    this.w.sounds.push('dropOut');
    return it;
  }

  clear(): void { this.items = []; }

  update(): void {
    const w = this.w, dt = FIXED_DT, p = w.player;
    if (!this.items.length) return;
    for (const it of this.items) {
      const b = it.box;
      it.prevX = b.x; it.prevY = b.y;
      it.age += dt;
      it.vy = Math.min(DROPS.maxFall, it.vy + DROPS.gravity * dt);
      if (it.vx && w.collision.moveX(b, it.vx * dt).hit) it.vx *= -0.4;
      if (w.collision.moveY(b, it.vy * dt).hit) {
        if (it.vy > DROPS.rest) { it.vy *= -DROPS.bounce; it.vx *= 0.6; } else { if (it.vy > 0) it.vx = 0; it.vy = 0; }
      }
      it.resting = it.vy === 0 && !!w.collision.touching(b, 'down');
      const belt = w.gimmicks.beltUnder(b);
      if (belt) w.collision.moveX(b, belt * dt);
    }
    this.items = this.items.filter((it) => {
      if (it.age >= DROPS.life || it.box.y > w.stage.killY) return false;
      if (w.gimmicks.swallows(it.box)) { w.fx.burst(it.box.x + it.box.w / 2, it.box.y + it.box.h, 6, '#7dff9a', 110, 0.3, 200, 1); return false; }
      if (p.dead || it.age < 0.12 || !overlaps(it.box, p.box)) return true;
      this.take(it);
      return false;
    });
  }

  private take(it: Drop): void {
    if (it.kind === 'special') { this.charge(); return; }
    const w = this.w, p = w.player, before = p.hp;
    p.hp = Math.min(Math.max(p.hp, w.tuning.maxHp), p.hp + DROPS[it.kind].heal);
    const got = Math.round(p.hp - before), big = it.kind === 'large';
    p.healed = { from: before, t: 0 };
    w.fx.text(p.cx, p.box.y - 10, `+${got}`, '#6dff8e');
    for (let i = 0; i < (big ? 34 : 18); i++) { // light rising round her
      const a = w.fx.rand() * Math.PI * 2, r = 12 + w.fx.rand() * 20, life = 0.4 + w.fx.rand() * 0.45;
      w.fx.particles.push({ x: p.cx + Math.cos(a) * r, y: p.cy + Math.sin(a) * r * 1.6, vx: -Math.cos(a) * 24, vy: -50 - w.fx.rand() * 80, life, maxLife: life, color: i % 3 ? '#4fe67c' : '#d8ffe0', size: i % 4 ? 1 : 2, gravity: -40 });
    }
    w.fx.ring(p.cx, p.cy, big ? 58 : 40, 0.35, '#7dff9a');
    w.events.push({ type: 'heal', kind: it.kind, amount: got });
    w.sounds.push(big ? 'healLarge' : 'healSmall');
  }

  /** Special AT: every gauge she has, nothing else. */
  private charge(): void {
    const w = this.w, p = w.player, got = w.special.add(DROPS.special.heal);
    w.fx.text(p.cx, p.box.y - 10, `AT +${Math.round(got)}`, '#9fb0ff');
    for (let i = 0; i < 22; i++) {
      const a = w.fx.rand() * Math.PI * 2, r = 26 + w.fx.rand() * 16, life = 0.35 + w.fx.rand() * 0.35;
      w.fx.particles.push({ x: p.cx + Math.cos(a) * r, y: p.cy + Math.sin(a) * r * 1.5, vx: -Math.cos(a) * r * 2, vy: -Math.sin(a) * r * 3, life, maxLife: life, color: ['#8a4cff', '#5fa8ff', '#e6e0ff'][i % 3], size: i % 4 ? 1 : 2, gravity: 0 });
    }
    w.fx.ring(p.cx, p.cy, 46, 0.35, '#7f8cff');
    w.events.push({ type: 'heal', kind: 'special', amount: got });
    w.sounds.push('specialUp');
  }
}
