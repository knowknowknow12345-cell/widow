import people from '../../assets/characters/stage02/people.json';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { enemyHitRects } from '../enemies/EnemyAI';
import { RIFLE, SHOTGUN, portMuzzle } from '../enemies/PortAI';
import type { PartName } from '../enemies/Sever';
import { raycast } from '../physics/Raycast';
import { attackPose, celAt } from './FacilityPeople';
import { sheet } from './StageArt';

export type PortRole = keyof typeof people;
type G = CanvasRenderingContext2D;
type Clip = { frames: number[]; ticks: number[]; loop: boolean };
/** Angles the guns are drawn at (degrees below ahead). */
const STEPS = [-60, -40, -20, 0, 20, 40, 60];

export const portRole = (e: Enemy): PortRole => (e.spawn.variant === 'diver' ? 'portDiver' : (e.def.kind as PortRole));

/** Clip and tick for a running attack: everything is measured from its first active tick (명세 22–25). */
export function portAttackPose(role: PortRole, a: NonNullable<Enemy['attack']>, angle: number): [string, number] {
  const t = a.frame - a.windup;
  if (a.id === 'portReload') {
    const clip = (people[role].clips as Record<string, Clip>).reload, n = clip.frames.length, k = Math.min(0.999, a.frame / Math.max(1, a.recovery));
    // one magazine; three shells, one after the other; one grenade out of the box, then ready
    return ['reload', role === 'portShotgun' ? Math.floor(k * 3 * n) % n : role === 'portBomber' ? Math.min(n - 1, Math.floor(k * n * 1.7)) : Math.floor(k * n)];
  }
  if (a.id === 'portBurst' || a.id === 'portBlast') {
    if (t < 0) return a.frame < 10 ? ['raise', a.frame] : [`aim@${angle}`, a.frame - 10];
    if (a.id === 'portBlast') return [`fire@${angle}`, t];
    const shot = Math.min(RIFLE.rounds - 1, Math.floor(t / RIFLE.every)), since = t - shot * RIFLE.every;
    return since < RIFLE.every ? [`fire@${angle}`, since] : [`aim@${angle}`, since];
  }
  if (a.id === 'portThrow') return t < 0 ? ['ready', a.frame] : ['throw', t];
  return attackPose(a, false);
}

/** Nearest drawn angle for a shot along (dx, dy) by someone looking along `f`. */
export function portAngle(dx: number, dy: number, f: number): number {
  const deg = (Math.atan2(dy, Math.max(1, dx * f)) * 180) / Math.PI;
  return STEPS.reduce((best, v) => (Math.abs(v - deg) < Math.abs(best - deg) ? v : best), 0);
}

/** One cel drawn with its feet at the origin, facing right. */
export function paintPort(g: G, role: PortRole, cel: number, x = 0, y = 0): void {
  const s = people[role];
  g.drawImage(sheet(s.src), (cel % s.cols) * s.w, Math.floor(cel / s.cols) * s.h, s.w, s.h, x - s.anchor[0], y - s.anchor[1], s.w, s.h);
}
export const portPart = (role: PortRole, part: PartName): number => people[role].parts[part].cel;

/** The soldiers of the harbour: state in, picture out. */
export class PortPeople {
  private turns = new WeakMap<Enemy, { facing: number; start: number }>();
  private aim = new WeakMap<Enemy, number>();

  constructor(private w: GameWorld) {}

  private pose(e: Enemy, role: PortRole, angle: number): [string, number] {
    const tick = Math.round(this.w.time.elapsed * 60);
    if (e.down) return e.downTimer < 3 ? ['hit', e.downTimer] : e.downTimer < 15 ? ['fall', e.downTimer - 3] : ['dead', 0];
    let turn = this.turns.get(e);
    if (!turn || turn.facing !== e.facing) this.turns.set(e, (turn = { facing: e.facing, start: turn ? tick : tick - 10 }));
    if (e.hitstun > 0 || e.flash > 0) return [Math.abs(e.vel.x) > 50 || !e.grounded ? 'knock' : 'hit', Math.max(0, 7 - e.flash)];
    if (e.scriptPose && e.scriptPose in people[role].clips && Math.abs(e.vel.x) <= 4) return [e.scriptPose, e.scriptPoseTime * 60]; // scenes
    if (e.attack) return portAttackPose(role, e.attack, angle);
    if (tick - turn.start < 9) return ['turn', tick - turn.start];
    if (e.grounded && Math.abs(e.vel.x) > 4) return [e.alert === 'combat' ? 'run' : 'walk', tick + 7 * e.id];
    return ['idle', tick + e.id * 13];
  }

  /** `g` stands at the feet (interpolated); aim lines are drawn from the real muzzle to where the shots go. */
  draw(g: G, e: Enemy): void {
    const role = portRole(e), a = e.attack, f = a?.dir && a.id === 'portBaton' ? a.dir : e.facing, gun = a?.id === 'portBurst' || a?.id === 'portBlast';
    let angle = this.aim.get(e) ?? 0;
    const m = portMuzzle(e), mx = Math.round(m.x - e.cx), my = Math.round(m.y - e.feetY);
    if (gun && a!.tx !== undefined) {
      angle = portAngle(a!.tx - m.x, a!.ty! - m.y, e.facing);
      this.aim.set(e, angle);
      if (!e.down && e.hitstun <= 0 && a!.frame < a!.windup) this.aimLine(g, e, m, mx, my);
    }
    const [pose, t] = this.pose(e, role, angle), clip = (people[role].clips as Record<string, Clip>)[pose];
    if (e.grounded && !e.down && role !== 'portDiver') { g.fillStyle = '#05070f80'; g.fillRect(-18, -2, 36, 2); }
    g.save();
    g.scale(f, 1);
    if (e.down) g.globalAlpha = Math.max(0.35, 1 - e.downTimer / 240);
    if (e.down && e.downTimer >= 14 && e.downTimer < 26) {
      const k = e.downTimer - 14;
      for (let i = 0; i < 8; i++) { g.fillStyle = i % 3 ? '#8fa3b594' : '#dfe9eeb0'; g.fillRect((i % 2 ? 1 : -1) * (11 + k * 2 + i), -1 - Math.round(Math.sin(k * 0.25) * (i + 1)), 6 - Math.floor(k / 3), 2); }
    }
    g.save();
    g.scale(e.sizeScale, e.sizeScale);
    if (e.flash > 0 && e.flash % 3 !== 0) g.filter = 'brightness(190%)';
    paintPort(g, role, celAt(clip, pose === 'reload' ? Math.floor(t) : t));
    g.restore();
    if (role === 'portDiver' && !e.down) this.breath(g, e);
    if (gun && pose.startsWith('fire') && t < 3) this.flash(g, mx * f, my, angle, a!.id === 'portBlast');
    g.restore();
    if (a && !e.down && e.hitstun <= 0 && a.frame < a.windup) this.warn(g, e, a.frame > a.windup - 12);
    if (pose === 'strike') this.swing(g, e, f, t);
  }

  /** "!" over the head while an attack is being prepared, white for its last ticks (as with every guard). */
  private warn(g: G, e: Enemy, late: boolean): void {
    const y = -e.box.h - 22;
    g.fillStyle = '#300d24'; g.fillRect(-4, y - 1, 9, 15);
    g.fillStyle = late ? '#fffbb8' : '#ff633c'; g.fillRect(-1, y, 3, 8); g.fillRect(-1, y + 10, 3, 3);
  }

  /** Rifle: a sight line that stops moving and turns solid before the burst. Shotgun: the fan its pellets will fill. */
  private aimLine(g: G, e: Enemy, m: { x: number; y: number }, mx: number, my: number): void {
    const a = e.attack!, ang = Math.atan2(a.ty! - m.y, a.tx! - m.x), rifle = a.id === 'portBurst', lock = a.frame >= a.windup - (rifle ? RIFLE.lock : SHOTGUN.lock);
    if (rifle) {
      const dir = { x: Math.cos(ang), y: Math.sin(ang) }, d = raycast(this.w.collision, m, dir, RIFLE.speed * RIFLE.life)?.distance ?? RIFLE.speed * RIFLE.life;
      g.fillStyle = lock ? (a.frame % 4 < 2 ? '#ffd9a0' : '#ff7a4a') : 'rgba(255,92,76,0.55)';
      for (let i = 14; i < d; i += lock ? 3 : 7) g.fillRect(Math.round(mx + dir.x * i), Math.round(my + dir.y * i), lock ? 2 : 3, 1);
      return;
    }
    const reach = SHOTGUN.speed * SHOTGUN.life, half = (SHOTGUN.spread * Math.PI) / 180, k = Math.min(1, a.frame / 12);
    g.fillStyle = lock ? 'rgba(255,96,64,0.26)' : 'rgba(255,96,64,0.13)';
    g.beginPath(); g.moveTo(mx, my);
    for (let i = 0; i <= 8; i++) { const b = ang - half + (half * 2 * i) / 8; g.lineTo(mx + Math.cos(b) * reach * k, my + Math.sin(b) * reach * k); }
    g.closePath(); g.fill();
    g.fillStyle = lock ? '#ffc08a' : 'rgba(255,122,84,0.7)';
    for (const s of [-1, 1]) for (let i = 10; i < reach * k; i += 8) g.fillRect(Math.round(mx + Math.cos(ang + s * half) * i), Math.round(my + Math.sin(ang + s * half) * i), lock ? 4 : 2, 1);
  }

  private flash(g: G, x: number, y: number, angle: number, wide: boolean): void {
    g.save();
    g.translate(x, y); g.rotate((angle * Math.PI) / 180);
    const s = wide ? 1.7 : 1;
    g.fillStyle = 'rgba(255,170,80,0.20)'; g.fillRect(-12, -14 * s, 44 * s, 28 * s);
    g.fillStyle = '#ff8a2c'; g.fillRect(2, -5 * s, 9 * s, 10 * s); g.fillRect(10 * s, -2 * s, 10 * s, 4 * s);
    g.fillStyle = '#fff3b8'; g.fillRect(2, -2 * s, 13 * s, 4 * s); g.fillRect(4, -8 * s, 2, 16 * s);
    if (wide) for (const d of [-1, 1]) { g.fillStyle = '#ffb95e'; g.fillRect(12, d * 9 - 1, 12, 2); }
    g.restore();
  }

  /** Bubbles from the regulator, a small lamp on the hood. */
  private breath(g: G, e: Enemy): void {
    const t = this.w.time.elapsed + e.id;
    for (let i = 0; i < 7; i++) {
      const k = (t * 0.55 + i / 7) % 1, burst = Math.sin((t - k * 1.8) * 1.6) > -0.2;
      if (!burst) continue;
      g.fillStyle = `rgba(214,255,250,${(0.8 * (1 - k)).toFixed(2)})`;
      const s = i % 3 === 0 ? 3 : 2;
      g.fillRect(Math.round(14 + Math.sin(i * 2.1 + t * 3) * (2 + k * 5)), Math.round(-74 - k * 66), s, s);
    }
    g.fillStyle = 'rgba(255,244,196,0.07)';
    g.beginPath(); g.moveTo(3, -98); g.lineTo(118, -122); g.lineTo(118, -52); g.lineTo(3, -92); g.closePath(); g.fill();
  }

  /** The blow fills exactly its hit box. */
  private swing(g: G, e: Enemy, f: number, t: number): void {
    for (const r of enemyHitRects(e, this.w)) {
      const x = Math.round(f > 0 ? r.x - e.cx : e.cx - r.x - r.w);
      g.save(); g.scale(f, 1);
      for (let i = 0; i < r.h; i++) {
        const q = i / r.h, width = Math.floor(Math.sin(q * Math.PI) * 7), end = Math.floor(r.w * Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2))), y = Math.round(r.y - e.feetY) + i;
        g.fillStyle = '#ff7a2ca8'; g.fillRect(x + end - width, y, width, 1);
        g.fillStyle = Math.abs(q - (t + 1) / 7) < 0.19 ? '#fff8c1' : '#ffb95e'; g.fillRect(x + Math.max(0, end - 2), y, 2, 1);
      }
      g.restore();
    }
  }
}
