import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { isCeilingMove, isWallMove } from '../player/PlayerState';
import type { AirPocketSpec, CurrentSpec, Rect, WaterSpec } from './GimmickData';

/** Height of the mouth below the top of the body box (px): the air gauge runs while it is under water. */
export const MOUTH = 14;

export interface WaterBody { spec: WaterSpec; /** Surface now (y) and where it is going. */ level: number; target: number }

const inside = (r: Rect, x: number, y: number): boolean => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

/**
 * Water of the stage (STAGE 02 명세 27–33): where it is, how deep, its currents, and the player's air.
 * The swimming itself is MovementController's (`player.swimming` is set here, before she moves).
 */
export class Water {
  readonly bodies: WaterBody[] = [];
  readonly pockets: AirPocketSpec[] = [];
  readonly currents: CurrentSpec[] = [];
  /** Water lets the air gauge run only in play: the story layer holds it during dialogue and cutscenes. */
  hold = false;
  /** Seconds since the air ran out / until the next drowning hit. */
  private drownT = 0;
  private bubbleT = 0;
  private alarmT = 0;

  constructor(private w: GameWorld) {}

  add(spec: WaterSpec): void { this.bodies.push({ spec, level: spec.level, target: spec.level }); }

  /** Surface (y) of the water at this point, or null when the point is not in water. */
  surfaceAt(x: number, y: number): number | null {
    for (const b of this.bodies) {
      if (y < b.level || !b.spec.rects.some((r) => inside(r, x, y))) continue;
      const pocket = this.pockets.find((q) => inside(q.rect, x, y));
      if (pocket) return null;
      // under an air pocket the nearest surface is the pocket's lower edge
      let top = b.level;
      for (const q of this.pockets) {
        const r = q.rect, edge = r.y + r.h;
        if (x >= r.x && x < r.x + r.w && edge <= y && edge > top) top = edge;
      }
      return top;
    }
    return null;
  }

  inWater(x: number, y: number): boolean { return this.surfaceAt(x, y) !== null; }

  /** A lever opened the drain. `instant`: restored from the save. */
  drain(id: string, instant = false): void {
    const b = this.bodies.find((q) => q.spec.id === id);
    if (!b || b.spec.drainTo === undefined) return;
    b.target = b.spec.drainTo;
    if (instant) b.level = b.target;
    else this.w.sounds.push('drain');
  }

  /** Before anyone moves: levels, currents, and whether the player swims. */
  preUpdate(): void {
    if (!this.bodies.length) return;
    const w = this.w, p = w.player, dt = FIXED_DT;
    for (const b of this.bodies) {
      if (b.level === b.target) continue;
      const step = (b.spec.drainSpeed ?? 60) * dt;
      b.level = Math.abs(b.target - b.level) <= step ? b.target : b.level + Math.sign(b.target - b.level) * step;
    }
    const held = isWallMove(p.move) || isCeilingMove(p.move) || p.move === 'corner' || w.thread.active;
    if (!p.dead && !held && this.inWater(p.cx, p.cy)) {
      for (const c of this.currents) {
        if (!inside(c.rect, p.cx, p.cy)) continue;
        if (c.vx) w.collision.moveX(p.box, c.vx * dt);
        if (c.vy) w.collision.moveY(p.box, c.vy * dt);
      }
    }
    this.updateState();
  }

  /** `player.swimming` (body centre under water), `submerged` (mouth under water), splash on the way in and out. */
  private updateState(): void {
    const w = this.w, p = w.player;
    const surface = this.surfaceAt(p.cx, p.cy);
    const was = p.swimming;
    p.waterSurface = surface;
    p.swimming = surface !== null;
    p.submerged = this.inWater(p.cx, p.box.y + MOUTH);
    if (p.swimming === was || p.dead) return;
    const y = surface ?? p.cy;
    w.sounds.push(p.swimming ? 'waterIn' : 'waterOut');
    const n = Math.min(18, 6 + Math.round(Math.abs(p.vel.y) / 45));
    for (let i = 0; i < n; i++) {
      w.fx.particles.push({ x: p.cx + (w.fx.rand() - 0.5) * 26, y, vx: (w.fx.rand() - 0.5) * 150, vy: -70 - w.fx.rand() * (90 + Math.abs(p.vel.y) * 0.18), life: 0.5, maxLife: 0.5, color: w.fx.rand() < 0.5 ? '#bff4f2' : '#5fc4cc', size: 2, gravity: 520 });
    }
  }

  /** After everyone moved: air, drowning, bubbles. */
  postUpdate(): void {
    if (!this.bodies.length) return;
    this.updateState();
    const w = this.w, p = w.player, t = w.tuning, dt = FIXED_DT;
    for (const q of w.fx.particles) if (q.bubble && !this.inWater(q.x, q.y - 2)) q.life = 0; // it bursts at the surface
    if (p.dead || this.hold) return;
    if (!p.submerged) {
      p.air = Math.min(t.airMax, p.air + t.airRefill * dt);
      this.drownT = 0; this.alarmT = 0;
      return;
    }
    if (w.flags.god) return;
    const gill = w.parts.has('gill'); // no air is used: no alarm, no drowning (the rest of the water stays as it is)
    if (!gill) p.air = Math.max(0, p.air - t.airDrain * dt);
    this.bubbleT -= dt;
    if (this.bubbleT <= 0) {
      this.bubbleT = 0.7 + w.fx.rand() * 0.9;
      this.bubbles(p.cx + p.facing * 6, p.box.y + MOUTH - 2, 2 + Math.floor(w.fx.rand() * 3));
      w.sounds.push('bubble');
    }
    if (gill) { this.drownT = 0; this.alarmT = 0; return; }
    const part = p.air / t.airMax;
    if (part <= 0.15) {
      this.alarmT -= dt;
      if (this.alarmT <= 0) { this.alarmT = part <= 0 ? 0.5 : 0.8; w.sounds.push('airAlarm'); }
    } else this.alarmT = 0;
    if (p.air > 0) { this.drownT = 0; return; }
    this.drownT += dt;
    if (this.drownT < t.drownInterval) return;
    this.drownT -= t.drownInterval;
    w.combatSys.drown(t.drownDamage);
    this.bubbles(p.cx, p.box.y + MOUTH, 8);
  }

  bubbles(x: number, y: number, n: number): void {
    const fx = this.w.fx;
    for (let i = 0; i < n; i++) {
      const life = 0.7 + fx.rand() * 0.8;
      fx.particles.push({ x: x + (fx.rand() - 0.5) * 8, y, vx: (fx.rand() - 0.5) * 24, vy: -40 - fx.rand() * 40, life, maxLife: life, color: '#bfeef2', size: fx.rand() < 0.3 ? 3 : 2, gravity: -40, bubble: true });
    }
  }

  onRespawn(): void {
    const p = this.w.player;
    p.air = this.w.tuning.airMax;
    this.drownT = this.alarmT = 0;
  }
}
