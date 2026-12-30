import { InputState, type Action } from '../src/core/Actions';
import { FURNACE as D } from '../src/enemies/FurnaceData';
import { clockRate, clockTime } from '../src/enemies/FurnaceAI';
import type { GameWorld } from '../src/core/GameWorld';

/**
 * Plays the fight with FURNACE through her keys alone (sword only: no parts, no absorbed techniques, no debug flags). It knows what a
 * player sees: her stance, `REACT` ticks after it has changed, and what is in the air. It proves that the fight can be won and
 * shows what it costs; it is not a good player.
 */
export const REACT = 12;
const sec = REACT / 60, DT = 1 / 60;
type Way = { keys: Action[]; tap?: Action; wait?: number };

export class FurnaceBot {
  private held = new Set<Action>();
  private want: Action[] = [];
  private tap: Action[] = [];
  private n = 0;
  /** A jump, once begun, is held on: keys until it lands. */
  private air: Action[] | null = null;
  private jumped = 0;
  constructor(private w: GameWorld) {}
  get room() { return this.w.gimmicks.furnace!; }

  input(): InputState {
    const room = this.room, e = room.boss!, p = this.w.player;
    this.n++;
    this.want = []; this.tap = [];
    if (!p.dead && !e.down && (room.stage === 'fight' || room.stage === 'overheat')) this.play();
    const held = new Set([...this.want, ...this.tap]);
    const pressed = [...held].filter((a) => !this.held.has(a) || this.tap.includes(a)), released = [...this.held].filter((a) => !held.has(a));
    this.held = held;
    return InputState.of({ held: [...held], pressed, released });
  }

  private go(x: number, slack = 5): boolean {
    const d = x - this.w.player.cx;
    if (Math.abs(d) <= slack) return true;
    this.want.push(d > 0 ? 'right' : 'left');
    return false;
  }
  /** Stands at sword's length and strikes. */
  private strike(): void {
    const w = this.w, room = this.room, e = room.boss!, p = w.player, d = e.cx - p.cx, side = d > 0 ? -1 : 1;
    if (w.combat.state === 'attack' || (Math.abs(d) < 78 && Math.abs(d) > 44)) {
      if (w.combat.state !== 'attack' && p.facing !== Math.sign(d)) { this.want.push(d > 0 ? 'right' : 'left'); return; }
      if (this.n % 4 === 0) this.tap.push('attack');
      return;
    }
    let x = e.cx + side * 64;
    if (x < room.x0 + 12 || x > room.x1 - 12) x = e.cx - side * 64;
    this.go(x);
  }
  private away(dist: number): void {
    const room = this.room, e = room.boss!, p = this.w.player, side = p.cx < e.cx ? -1 : 1, x = e.cx + side * dist;
    if (x > room.x0 + 14 && x < room.x1 - 14) this.go(x, 12); else if (Math.abs(p.cx - e.cx) < dist) this.go(side < 0 ? room.x0 + 14 : room.x1 - 14, 6);
  }

  private play(): void {
    const w = this.w, room = this.room, e = room.boss!, s = room.brain!, p = w.player, hanging = p.move === 'ceilingCling' || p.move === 'ceilingMove';
    const danger = room.waves.length > 0 || w.combatSys.projectiles.some((q) => q.kind === 'lava' && !q.dead) || (s.mode === 'clock' && s.step !== 'recover' && s.t > sec);
    if (hanging) { if (s.mode === 'spin' && s.step !== 'recover') return; this.want.push('down'); return; }
    if (this.air) { if (p.grounded && this.n - this.jumped > 3) this.air = null; else if (!danger || this.n - this.jumped < 2) { this.want.push(...this.air); return; } }
    if (s.mode === 'spin' && s.step !== 'recover' && (s.step === 'active' || s.t > sec)) { // up to the ceiling
      if (Math.abs(p.cx - e.cx) < 60 && p.grounded) { this.away(100); return; }
      if (p.grounded || w.thread.ready) { this.want.push('up'); if (this.n % 3 === 0 && !w.thread.active) this.tap.push('wire'); }
      return;
    }
    if (s.mode === 'charge' && s.step !== 'recover') {
      if (s.locked && (p.cx - e.cx) * s.dir > 0) {
        const gap = Math.abs(e.cx - p.cx), over: Action = s.dir > 0 ? 'left' : 'right';
        if (p.grounded && s.step === 'active' && gap < 290) { this.jump([over]); return; }
        if (p.grounded && s.step === 'prepare' && gap < 200) this.away(260);
        return;
      }
      if (!s.locked) this.away(300);
      return;
    }
    if (danger) { this.dodge(); return; }
    const open = !e.guard!.active && !e.immune, B = D.barrage;
    if (s.mode === 'barrage' && s.step !== 'recover') { if (Math.abs(p.cx - e.cx) < 130) this.away(170); return; }
    const left = s.step !== 'recover' ? 0 : (s.mode === 'charge' ? D.charge.stuck[e.phase ? 1 : 0] + D.charge.pull + D.charge.recover[e.phase ? 1 : 0] : s.mode === 'barrage' ? B.recover[e.phase ? 1 : 0] : s.mode === 'spin' ? D.spin.recover[e.phase ? 1 : 0] : D.clock.recover) - s.t;
    if (left > 0.3) { if (open) this.strike(); return; }
    this.away(210);
  }
  private jump(keys: Action[]): void { this.air = ['jump', ...keys]; this.jumped = this.n; this.tap.push('jump'); this.want.push(...keys); }

  /** Looks a little ahead: of the few things she can do now or in a moment, the first one that meets nothing (or meets it last). */
  private dodge(): void {
    const p = this.w.player, room = this.room, e = room.boss!, s = room.brain!, ways: Way[] = [], side = p.cx < e.cx ? -1 : 1;
    const place = (x: number): number => Math.abs(Math.abs(x - e.cx) - (s.mode === 'clock' ? 240 : 170));
    if (p.grounded) {
      ways.push({ keys: [] }, { keys: ['left'] }, { keys: ['right'] });
      for (const wait of [0, 0.1, 0.2, 0.3, 0.4]) for (const keys of [[], ['left'], ['right']] as Action[][]) ways.push({ keys, tap: 'jump', wait });
    } else ways.push({ keys: ['jump'] }, { keys: ['jump', 'left'] }, { keys: ['jump', 'right'] }, { keys: [] }, { keys: ['left'] }, { keys: ['right'] });
    let best = ways[0], long = -Infinity;
    for (const q of ways) {
      const dir = q.keys.includes('left') ? -1 : q.keys.includes('right') ? 1 : 0;
      const v = this.free(q) - 0.0006 * place(p.cx + dir * 60) - (q.tap ? 0.05 : 0);
      if (v > long) { long = v; best = q; }
    }
    void side;
    if (best.tap) { if (!best.wait) this.jump(best.keys); return; }
    this.want.push(...best.keys);
  }

  /** Seconds until something meets her on this way. */
  private free(q: Way): number {
    const w = this.w, p = w.player, room = this.room, e = room.boss!, s = room.brain!, g = w.tuning.gravity, T = 1.3, off = q.tap ? q.wait ?? 0 : 0;
    let x = p.cx, y = p.feetY, vy = p.vel.y, ground = p.grounded, gone = false;
    if (!ground && !q.keys.includes('jump') && vy < 0) vy *= w.tuning.jumpCut;
    const vx = (q.keys.includes('left') ? -1 : q.keys.includes('right') ? 1 : 0) * w.tuning.runSpeed;
    const shots = w.combatSys.projectiles.filter((k) => k.kind === 'lava').map((k) => ({ x: k.x, y: k.y, vx: k.vx, vy: k.vy, g: k.gravity ?? 0, r: k.radius + 3, from: 0 }));
    if (s.mode === 'clock' && s.step === 'active') { // the hammer goes on turning: the next shots are as good as seen
      let turn = s.turn, wait = s.wait;
      for (let t = 0; t < 0.6 && s.t + t < clockTime(); t += DT) {
        const r = clockRate(s.t + t);
        turn += ((Math.PI * 2) / D.clock.turn) * r * DT; wait -= r;
        if (wait <= 0) { wait += D.clock.every; const c = Math.cos(turn), k = Math.sin(turn); shots.push({ x: e.cx + 3 + c * D.clock.muzzle, y: e.feetY - 70 + k * D.clock.muzzle, vx: c * D.clock.speed, vy: k * D.clock.speed, g: 0, r: D.clock.radius + 3, from: t }); }
      }
    }
    for (let t = DT; t < T; t += DT) {
      if (q.tap && !gone && t > off) { gone = true; ground = false; vy = -w.movement.jumpSpeed; }
      if (!q.tap || gone) x = Math.max(room.x0 + 10, Math.min(room.x1 - 10, x + vx * DT));
      if (!ground) { y += vy * DT; vy += g * DT; if (y >= room.floor) { y = room.floor; ground = true; } }
      const top = y - 80;
      for (const k of shots) {
        if (t < k.from) continue;
        const u = t - k.from, sx = k.x + k.vx * u, sy = k.y + k.vy * u + (k.g * u * u) / 2;
        if (sy > room.floor) continue;
        if (sx + k.r > x - 10 && sx - k.r < x + 10 && sy + k.r > top && sy - k.r < y) return t;
      }
      for (const v of room.waves) { const wx = v.x + v.dir * v.speed * t; if (Math.abs(wx - x) < D.barrage.wave.w / 2 + 14 && y > room.floor - D.barrage.wave.h - 6) return t; }
      if (!e.noContact && Math.abs(e.cx - x) < 36 && y > e.feetY - 98) return t;
      if (s.mode === 'barrage' && s.step === 'active' && (x - e.cx) * s.dir > -20 && (x - e.cx) * s.dir < 85 && y > room.floor - 80) return t;
    }
    return T;
  }
}
