import robots from '../../assets/characters/stage03/robots.json';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { AT_SHOT, DRONE, GUN, mountAngle, robotHitRects, robotMuzzle } from '../enemies/AtRobots';
import type { PartName } from '../enemies/Sever';
import { raycast } from '../physics/Raycast';
import { celAt } from './FacilityPeople';
import { sheet } from './StageArt';

export type RobotKind = keyof typeof robots;
type G = CanvasRenderingContext2D;
type Clip = { frames: number[]; ticks: number[]; loop: boolean };

/** One cel with its anchor at (x, y), facing right. */
export function paintRobot(g: G, kind: RobotKind, cel: number, x = 0, y = 0): void {
  const s = robots[kind];
  g.drawImage(sheet(s.src), (cel % s.cols) * s.w, Math.floor(cel / s.cols) * s.h, s.w, s.h, x - s.anchor[0], y - s.anchor[1], s.w, s.h);
}
export const robotPart = (kind: RobotKind, part: PartName): number => (robots[kind].parts as Record<string, { cel: number }>)[part].cel;
const clipOf = (kind: RobotKind, name: string): Clip => (robots[kind].clips as Record<string, Clip>)[name];

/** The AT machines (enemies/AtRobots): state in, picture out. */
export class RobotPeople {
  private turns = new WeakMap<Enemy, { facing: number; start: number }>();
  constructor(private w: GameWorld) {}

  private pose(e: Enemy, tick: number): [string, number] {
    const a = e.attack, drone = e.def.robot === 'flyer', moving = Math.abs(e.vel.x) > 6;
    let turn = this.turns.get(e);
    if (!turn || turn.facing !== e.facing) this.turns.set(e, (turn = { facing: e.facing, start: turn ? tick : tick - 40 }));
    if ((e.hitstun > 0 || (e.flash > 0 && !a)) && !e.dropping) return ['hit', Math.max(0, 6 - e.flash)];
    if (a) return a.frame < a.windup ? ['wind', a.frame] : a.frame < a.windup + (drone ? 7 : a.active + 2) ? [drone ? 'fire' : 'strike', a.frame - a.windup] : ['recover', a.frame - a.windup - (drone ? 7 : a.active + 2)];
    if (drone) return e.alert === 'alert' ? ['detect', 24 - e.alertTimer] : e.alert === 'combat' ? [e.vel.x * e.facing > 40 ? 'fly' : 'fight', tick + e.id * 7] : ['idle', tick + e.id * 7];
    if (tick - turn.start < 14) return ['turn', tick - turn.start];
    if (e.alert === 'alert') return ['detect', 24 - e.alertTimer];
    const up = e.def.robot === 'shield' && e.shield > 0.4;
    return [moving ? (up ? 'guardWalk' : 'walk') : up ? 'guard' : 'idle', tick + e.id * 11];
  }

  /** `g` stands at the feet (interpolated). */
  draw(g: G, e: Enemy): void {
    const tick = Math.round(this.w.time.elapsed * 60), a = e.attack;
    if (e.def.robot === 'turret') { this.turret(g, e); return; }
    const kind = e.def.kind as RobotKind, f = a?.dir && e.def.robot !== 'flyer' ? a.dir : e.facing, [pose, t] = this.pose(e, tick);
    if (e.grounded) { g.fillStyle = '#05070f80'; g.fillRect(-e.box.w / 2 - 4, -2, e.box.w + 8, 2); }
    if (e.def.robot === 'flyer' && a && a.frame < a.windup && e.hitstun <= 0) { const m = robotMuzzle(e); this.aimLine(g, e, m, Math.atan2(a.ty! - m.y, a.tx! - m.x), a.frame >= a.windup - DRONE.lock); }
    g.save();
    g.scale(f, 1);
    if (e.flash > 0 && e.flash % 3 !== 0) g.filter = 'brightness(190%)';
    paintRobot(g, kind, celAt(clipOf(kind, pose), Math.max(0, t)));
    g.filter = 'none';
    if (e.shield > 0) { // the energy wall opens from its middle and thins out as it goes
      const hit = e.blocked < 6, cel = hit ? clipOf('atShield', 'shieldHit').frames[0] : celAt(clipOf('atShield', 'shield'), tick);
      g.globalAlpha = Math.min(1, 0.35 + e.shield * 0.65);
      g.translate(hit ? -2 : 0, -51); g.scale(1, Math.max(0.06, e.shield)); g.translate(0, 51);
      paintRobot(g, 'atShield', cel);
    }
    g.restore();
    if (a && e.hitstun <= 0) {
      if (a.frame < a.windup) this.warn(g, e, a.frame > a.windup - 12);
      if (e.def.robot === 'crusher') this.shadow(g, e, f);
      if (e.def.robot === 'shield') this.swing(g, e, f);
    }
  }

  private turret(g: G, e: Enemy): void {
    const a = e.attack, wait = a && a.frame < a.windup, fired = a && a.frame >= a.windup && a.frame < a.windup + 7;
    g.translate(0, -Math.round(e.box.h / 2));
    if (wait) { const m = robotMuzzle(e); this.aimLine(g, e, m, e.aim, a.frame >= a.windup - GUN.lock, -e.box.h / 2); }
    if (e.flash > 0 && e.flash % 3 !== 0) g.filter = 'brightness(190%)';
    g.save(); g.rotate(mountAngle(e) + Math.PI / 2); paintRobot(g, 'atTurret', clipOf('atTurret', 'base').frames[0]); g.restore();
    const step = ((Math.round((e.aim * 18) / Math.PI) % 36) + 36) % 36;
    paintRobot(g, 'atTurret', clipOf('atTurret', fired ? 'fire' : wait && a.frame % 10 > 3 ? 'aim' : 'gun').frames[step]);
    g.filter = 'none';
  }

  private warn(g: G, e: Enemy, late: boolean): void {
    const y = e.def.robot === 'crusher' ? -e.box.h - 78 : -e.box.h - 34;
    g.fillStyle = '#300d24'; g.fillRect(-4, y - 1, 9, 15);
    g.fillStyle = late ? '#fffbb8' : '#ff633c'; g.fillRect(-1, y, 3, 8); g.fillRect(-1, y + 10, 3, 3);
  }

  /** Where the shot will go: dotted while it still follows her, solid once it is locked. */
  private aimLine(g: G, e: Enemy, m: { x: number; y: number }, ang: number, lock: boolean, oy = 0): void {
    const d = { x: Math.cos(ang), y: Math.sin(ang) }, reach = AT_SHOT.speed * AT_SHOT.life, end = raycast(this.w.collision, m, d, reach)?.distance ?? reach;
    const mx = m.x - e.cx, my = m.y - e.feetY - oy;
    g.fillStyle = lock ? (e.attack!.frame % 4 < 2 ? '#e6fdff' : '#ff6a5a') : 'rgba(255,92,76,0.5)';
    for (let i = 8; i < end; i += lock ? 3 : 8) g.fillRect(Math.round(mx + d.x * i), Math.round(my + d.y * i), lock ? 2 : 3, 1);
  }

  /** The compactor: the strip of floor its block will cover, then the blow itself. */
  private shadow(g: G, e: Enemy, f: number): void {
    const a = e.attack!;
    if (a.frame < a.windup) {
      const k = Math.min(1, a.frame / 30), x = f > 0 ? 22 : -92, on = a.frame > a.windup - 14 && a.frame % 6 < 3;
      g.fillStyle = on ? '#ffd27acc' : `rgba(255,96,48,${(0.25 + k * 0.35).toFixed(2)})`;
      for (let i = 0; i < 70; i += 10) g.fillRect(x + i, -3, 6, 3);
      return;
    }
    const t = a.frame - a.windup;
    if (t > 12) return;
    for (let i = 0; i < 9; i++) { // dust along the floor
      g.fillStyle = i % 3 ? '#a88a70a0' : '#ffd9a0c0';
      const side = i % 2 ? 1 : -1; g.fillRect(Math.round(f * 57 + side * (22 + t * 3 + i * 2)), Math.round(-2 - Math.sin((t / 12) * Math.PI) * (3 + i)), Math.max(1, 6 - (t >> 1)), 2);
    }
  }

  private swing(g: G, e: Enemy, f: number): void {
    for (const r of robotHitRects(e)) {
      const x = Math.round(r.x - e.cx), y = Math.round(r.y - e.feetY);
      for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#ffb45ac0' : '#fff1c2c0'; const w = Math.round(r.w * (0.5 + 0.1 * i)); g.fillRect(f > 0 ? x + r.w - w : x, y + 4 + i * 8, w, 2); }
    }
  }
}
