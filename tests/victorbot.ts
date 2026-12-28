import { InputState, type Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { victorState } from '../src/enemies/VictorAI';
import { LOW_GRAVITY, VICTOR as V } from '../src/enemies/VictorData';

/**
 * Plays the fight with Victor Cross through her keys alone (no parts, no needles, no debug flags). It knows
 * what a player sees: the warnings, `REACT` ticks after they appear. Not a good player: it proves that the
 * fight can be won, and shows what it costs.
 */
export const REACT = 12;
const sec = REACT / 60;

export class VictorBot {
  private held = new Set<Action>();
  private want: Action[] = [];
  private tap: Action[] = [];
  private airT = 0;
  private n = 0;
  /** Ticks for which a wall kick in low gravity is held on. */
  private kick = 0;
  constructor(private w: GameWorld) {}

  input(): InputState {
    const w = this.w, room = w.gimmicks.bossRoom!, e = room.boss!, p = w.player;
    this.n++;
    this.want = []; this.tap = [];
    this.airT = p.grounded ? 0 : this.airT + 1;
    if (!p.dead && !e.down) { if (room.stage === 'fight') this.one(); else if (room.stage === 'wreck') this.two(); }
    const held = new Set([...this.want, ...this.tap]);
    const pressed = [...held].filter((a) => !this.held.has(a) || this.tap.includes(a)), released = [...this.held].filter((a) => !held.has(a));
    this.held = new Set([...this.want, ...this.tap]);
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
    const w = this.w, e = w.gimmicks.bossRoom!.boss!, p = w.player, d = e.cx - p.cx, side = d > 0 ? -1 : 1, x = e.cx + side * 62;
    if (w.combat.state === 'attack' || (Math.abs(d) < 74 && Math.abs(d) > 44)) {
      if (w.combat.state !== 'attack' && p.facing !== Math.sign(d)) { this.want.push(d > 0 ? 'right' : 'left'); return; }
      if (this.n % 4 === 0) this.tap.push('attack');
      return;
    }
    this.go(Math.max(w.gimmicks.bossRoom!.x0 + 12, Math.min(w.gimmicks.bossRoom!.x1 - 12, x)));
  }

  /** Away from him, but not into a corner. */
  private away(dist: number): void {
    const w = this.w, room = w.gimmicks.bossRoom!, e = room.boss!, p = w.player, side = p.cx < e.cx ? -1 : 1;
    const x = e.cx + side * dist;
    if (x > room.x0 + 14 && x < room.x1 - 14) this.go(x, 12); else if (Math.abs(p.cx - e.cx) < dist) this.go(side < 0 ? room.x0 + 14 : room.x1 - 14, 6);
  }

  // ---- phase 1
  private one(): void {
    const w = this.w, room = w.gimmicks.bossRoom!, e = room.boss!, s = victorState(e), p = w.player;
    if (s.mode === 'grab') return;
    const wave = room.waves.find((v) => Math.sign(p.cx - v.x) === v.dir && Math.abs(p.cx - v.x) < 75);
    if (wave && p.grounded) { this.tap.push('jump'); return; }
    if (!p.grounded && this.airT < 14) this.want.push('jump');
    const open = !e.guard!.active;
    if (s.mode === 'crates') {
      const c = room.crates.filter((k) => k.land && !k.hit), safe = (x: number): boolean => c.every((k) => Math.abs(k.land!.x - x) > k.w / 2 + 16);
      if (c.length && (s.step !== 'prepare' || s.t > V.crates.rise + sec)) {
        let best = NaN;
        for (let x = room.x0 + 14; x <= room.x1 - 14; x += 6) if (safe(x) && !(Math.abs(x - e.cx) < 40) && (Number.isNaN(best) || Math.abs(x - p.cx) < Math.abs(best - p.cx))) best = x;
        if (!Number.isNaN(best)) this.go(best, 4);
        return;
      }
      if (open && (s.step === 'recover' ? s.t < V.crates.recover - 0.3 : s.t < V.crates.rise - 0.35)) this.strike(); else this.away(110);
      return;
    }
    if (s.mode === 'charge') {
      if (s.step === 'recover') { if (open && s.t < V.charge.recover - 0.35) this.strike(); else this.away(120); return; }
      if (!s.locked) { this.away(200); return; }
      const gap = Math.abs(e.cx - p.cx), over: Action = s.dir > 0 ? 'left' : 'right';
      if ((p.cx - e.cx) * s.dir < -20) { this.away(120); return; } // he goes the other way
      if (p.grounded && s.step === 'active' ? gap < 210 : p.grounded && s.t > V.charge.prepare + V.charge.lock - 0.05 && gap < 160) this.tap.push('jump');
      if (!p.grounded && p.feetY < room.floor - 70) this.want.push(over);
      return;
    }
    if (s.mode === 'plunge') {
      if (s.step === 'recover') { if (room.waves.length < 2 || Math.abs(p.cx - e.cx) < 120) { if (open && s.t > 0.35 && s.t < V.plunge.recover - 0.35) this.strike(); } return; }
      if (room.mark && s.t - s.next > V.plunge.hover + sec) { const x = p.cx < room.mark.x ? -1 : 1, to = room.mark.x + x * 110; this.go(to > room.x0 + 10 && to < room.x1 - 10 ? to : room.mark.x - x * 110, 6); return; }
      if (!room.mark) { if (e.grounded || Math.abs(e.cx - p.cx) < 60) this.away(110); else this.go(room.cx, 60); }
      return;
    }
    if (open && s.mode === 'idle' && s.t < s.gap - 0.35) this.strike(); else this.away(130);
  }

  // ---- phase 2: on the walls, across by wire, at him when he is open
  private two(): void {
    const w = this.w, room = w.gimmicks.bossRoom!, e = room.boss!, s = victorState(e), p = w.player, { y0, y1 } = room.free;
    const wall = p.move === 'wallCling' || p.move === 'wallClimb';
    if (w.thread.active) return;
    const open = !e.guard!.active, dy = e.cy - p.cy, level = Math.abs(dy) < 34;
    if (!wall) {
      if (this.kick-- > 0) { this.want.push('jump', p.cx < room.cx ? 'left' : 'right'); return; }
      // in the air: strike if he is at hand, then on to a wall
      if (open && s.mode === 'airDash' && s.step === 'recover' && Math.hypot(e.cx - p.cx, dy) < 88) { if (this.n % 4 === 0) this.tap.push('attack'); }
      const to: Action = Math.abs(p.cx - room.x0) < Math.abs(p.cx - room.x1) ? 'left' : 'right';
      this.want.push(to);
      if (p.vel.y >= 0 && p.cy > room.cy + 30 && this.n % 6 === 0) this.tap.push('wire');
      return;
    }
    // everything whose way is fixed (and which she has seen for REACT ticks), looked at ahead of time
    const plan = this.wallPlan();
    if (plan === 'across') { this.tap.push('wire'); return; }
    if (plan && typeof plan === 'object') { this.kick = plan.hold; this.tap.push('jump'); return; }
    if (plan !== null && Math.abs(plan - p.cy) > 3) { this.want.push(plan < p.cy ? 'up' : 'down'); return; }
    if (plan !== null) return;
    if (open && s.mode === 'airDash' && s.step === 'recover' && s.t < V.airDash.recover - 0.45) {
      if (level && w.thread.ready) { if (this.n % 5 === 0) this.tap.push('wire'); return; }
      this.want.push(dy > 0 ? 'down' : 'up');
      return;
    }
    if (Math.abs(p.cy - room.cy) > 24) this.want.push(p.cy > room.cy ? 'up' : 'down');
  }

  /** Height to go to on this wall so that nothing under way hits her; null: nothing comes this way. */
  private wallPlan(): number | 'across' | { hold: number } | null {
    const w = this.w, room = w.gimmicks.bossRoom!, e = room.boss!, s = victorState(e), p = w.player, { y0, y1 } = room.free, dt = 1 / 30;
    const shots = room.chunks.filter((c) => (c.state === 'aim' && c.t > sec) || c.state === 'fly').map((c) => ({ x: c.x, y: c.y, d: c.dir, r: c.r + 4, wait: c.state === 'aim' ? V.debris.aim - c.t : 0 }));
    const A = V.airDash, dash = s.mode === 'airDash' && s.locked && s.step !== 'recover' && s.t > (s.step === 'prepare' ? A.prepare + sec : -1);
    if (!shots.length && !dash) return null;
    const safe = (to: number, hold = 0, wire = 0): boolean => {
      let x = p.cx, y = p.cy, vy = hold ? -w.movement.jumpSpeed : 0, cut = false;
      for (let t = dt; t < 1.5; t += dt) {
        if (wire && t > 0.07) x = Math.max(room.x0 + 10, Math.min(room.x1 - 10, x + wire * w.tuning.wireSpeed * dt));
        if (hold && vy < 0) { if (!cut && t * 60 > hold) { cut = true; vy *= LOW_GRAVITY.jumpCut; } y += vy * dt; vy += LOW_GRAVITY.gravity * dt; if (y < y0 + 46) return false; }
        else if (!hold) y += Math.max(-180 * dt, Math.min(220 * dt, to - y));
        for (const c of shots) {
          const k = Math.max(0, t - c.wait) * V.debris.speed, cx = c.x + c.d.x * k, cy = c.y + c.d.y * k;
          if (cy < y0 + c.r - 4 || cy > y1 - c.r + 4) continue;
          if (Math.abs(cx - x) < c.r + 14 && Math.abs(cy - y) < c.r + 44) return false;
        }
        if (dash) {
          const len = Math.hypot(s.to.x - s.from.x, s.to.y - s.from.y), gone = (s.step === 'active' ? s.t : Math.min(0, s.t - A.prepare - A.lock)) + t;
          const k = Math.max(0, Math.min(len, gone * A.speed)), cx = s.from.x + s.aim.x * k, cy = s.from.y + s.aim.y * k;
          if (Math.abs(cx - x) < 44 && Math.abs(cy - y) < 86) return false;
        }
      }
      return true;
    };
    if (safe(p.cy)) return p.cy;
    let best = NaN;
    const cost = (y: number): number => Math.abs(y - p.cy) + 0.4 * Math.abs(y - room.cy);
    for (let y = y0 + 48; y <= y1 - 48; y += 8) if ((Number.isNaN(best) || cost(y) < cost(best)) && safe(y)) best = y;
    if (!Number.isNaN(best)) return best;
    if (w.thread.ready && (Math.abs(e.cy - p.cy) > 60 || !e.guard!.active) && safe(p.cy, 0, p.cx < room.cx ? 1 : -1)) return 'across';
    for (const hold of [6, 12, 18, 26, 36, 50]) if (safe(0, hold)) return { hold };
    return p.cy;
  }
}
