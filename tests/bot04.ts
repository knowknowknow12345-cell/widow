import type { Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { PartId } from '../src/config/AtParts';
import { Bio, TENTACLE, type Tissue } from '../src/gimmicks/Bio';
import { overlaps, type AABB } from '../src/physics/Collision';
import { BL, buildBiolabStage } from '../src/stages/BiolabStage';
import { isCeilingMove, isWallMove } from '../src/player/PlayerState';
import { newGameUnlocks } from '../src/story/Abilities';
import type { Enemy } from '../src/enemies/Enemy';
import { Bot, type Play } from './bot02';

const TILE = 16, T = (t: number): number => t * TILE;

/** The key-only player for STAGE 04: checkpoint to checkpoint, the shut wings, the hidden stores. Sword and needle, base movement, wire. */
export class Bot04 extends Bot {
  /** Rows as the map counts them. */
  get row(): number { return this.p.feetY / TILE - BL.drop; }
  protected foe(dir: number, reach: number): Enemy | null { const e = super.foe(dir, reach); return e && (e.caged || e.def.failure === 'shell') ? null : e; }
  get bio() { return this.w.gimmicks.bio; }

  *leg(from: string | null): Play {
    yield* this.until(() => this.p.grounded, [], 300);
    const legs: Record<string, () => Play> = {
      start: () => this.descent(), implant: () => this.tissueWay(), tissue: () => this.vats(), nerve: () => this.nerve(), vault: () => this.vault(),
      analysis: () => this.go(815), central: () => this.central(),
      phantomGate: () => this.phantom(), carapaceGate: () => this.carapace(),
    };
    yield* legs[from ?? 'start']();
  }

  // ------------------------------------------------------------------ what she sees coming

  /** Where a living wall is in `s` seconds. */
  private wallAt(t: Tissue, s: number): AABB { const st = Bio.tissueState(t.spec, this.w.gimmicks.time + s); return Bio.tissueRect(t.spec, st.k); }
  /** Going on like this for `secs` she touches no grown wall. */
  private clear(vx: number, vy: number, secs: number, from: AABB = this.p.box): boolean {
    for (const t of this.bio.tissues) {
      if (Math.abs(t.solid.x - from.x) > 700 || Math.abs(t.solid.y - from.y) > 500) continue;
      for (let s = 0; s <= secs; s += 1 / 30) {
        const st = Bio.tissueState(t.spec, this.w.gimmicks.time + s);
        if (st.k < 0.02) continue;
        const r = Bio.tissueRect(t.spec, st.k), b = { x: from.x + vx * s - 5, y: from.y + vy * s - 3, w: from.w + 10, h: from.h + 6 };
        if (overlaps(r, b)) return false;
      }
    }
    return true;
  }
  /** A tentacle is about to hit the place where she is (its direction is fixed). */
  private struck(): boolean {
    const p = this.p;
    return this.bio.tentacles.some((t) => {
      const locked = t.state === 'windup' && t.t >= t.spec.windup - TENTACLE.lock - 0.03;
      if (!locked && t.state !== 'out' && t.state !== 'stay') return false;
      const d = { x: Math.cos(t.aim), y: Math.sin(t.aim) }, b = { x: p.box.x - 14, y: p.box.y - 14, w: p.box.w + 28, h: p.box.h + 28 };
      for (let l = 10; l < t.spec.reach; l += 8) if (overlaps({ x: t.spec.x + d.x * l - 1, y: t.spec.y + d.y * l - 1, w: 2, h: 2 }, b)) return true;
      return false;
    });
  }

  /** Along a floor to tile x: past living walls when they rest, out from under a tentacle once its direction is fixed. */
  *sneak(x: number): Play {
    const p = this.p, dir = T(x) > p.cx ? 1 : -1, on: Action = dir > 0 ? 'right' : 'left', back: Action = dir > 0 ? 'left' : 'right';
    let shy = 0;
    for (let i = 0; i < 4000; i++) {
      if ((T(x) - p.cx) * dir <= 0 && p.grounded) return;
      if (isWallMove(p.move)) { yield ['up']; continue; }
      if (p.move === 'corner' || p.move === 'hurt') { yield []; continue; }
      if (this.fights) for (const e of this.w.enemies) if (!e.down && !e.caged && Math.abs(e.cx - p.cx) < 110 && Math.abs(e.cy - p.cy) < 60 && p.grounded && e.def.failure !== 'shell') yield* this.fight(e);
      const big = this.fights && p.grounded ? this.w.enemies.find((e) => !e.down && !e.caged && e.def.failure === 'shell' && Math.abs(e.cx - p.cx) < 200 && Math.abs(e.feetY - p.feetY) < 40) : undefined;
      if (big) { yield* this.flank(big); continue; }
      const left = Math.abs(T(x) - p.cx);
      // how far it is through whatever breathes ahead
      let far = 0;
      for (const t of this.bio.tissues) { const r = Bio.tissueRect(t.spec, 1), near = (dir > 0 ? r.x - p.box.x - p.box.w : p.box.x - r.x - r.w); if (near < 90 && near > -r.w - 40 && overlaps(r, { x: r.x, y: p.box.y, w: r.w, h: p.box.h })) far = Math.max(far, near + r.w + p.box.w + 10); }
      if (far > 0) {
        const s = far / 280;
        if (this.clear(dir * 280, 0, s)) { yield [on]; continue; }
        const d = Math.min(far, 190) / 600;
        if (p.grounded && far < 185 && this.clear(dir * 600, 0, d + 0.03)) { for (let k = 0; k < 19 && !p.dead; k++) yield [on, 'dash']; continue; }
        // wait, but not on the spot where something is aimed
        if (this.struck() || shy > 0) { shy = shy > 0 ? shy - 1 : 14; yield this.clear(-dir * 280, 0, 0.25) ? [back, 'dash'] : []; continue; }
        const gap = far - 78; // keep a little distance from it
        yield gap < 22 ? [back] : [];
        continue;
      }
      if (this.struck() && p.grounded && left > 60) { for (let k = 0; k < 10 && !p.dead; k++) yield [on, 'dash']; continue; }
      yield [on];
    }
    throw new Error(`sneak(${x}) stuck at ${this.x.toFixed(1)}, ${this.row.toFixed(1)} (${p.move})`);
  }

  /** On a wall: up to this row, waiting under living walls until they rest. */
  *scale(row: number, over = false): Play {
    const p = this.p;
    for (let i = 0; i < 2400 && isWallMove(p.move) && p.feetY > T(row + BL.drop) + 3; i++) {
      let far = 0;
      for (const t of this.bio.tissues) { const r = Bio.tissueRect(t.spec, 1); if (r.x < p.box.x + p.box.w + 8 && r.x + r.w > p.box.x - 8 && r.y + r.h > p.box.y - 60 && r.y < p.box.y + p.box.h) far = Math.max(far, p.box.y + p.box.h - r.y + 8); }
      const v = this.climbSpeed;
      if (far > 0 && !this.clear(0, -v, far / v)) { yield this.clear(0, 0, 0.5) && !this.struck() ? [] : ['down']; continue; }
      yield ['up'];
    }
    if (over) yield* this.mount(); else yield [];
  }
  private get climbSpeed(): number { return this.w.tuning.wallClimbUpSpeed; }

  /** Weapon in hand: 0 the sword, 1 the needle (key S). */
  *hand(i: number): Play { for (let k = 0; k < 4 && this.w.combat.weaponIndex !== i; k++) { yield ['nextWeapon']; for (let q = 0; q < 14; q++) yield []; } }
  /** Cuts a knot she stands at. */
  *cut(id: string): Play {
    const p = this.p, c = this.bio.core(id)!;
    for (let i = 0; i < 30 && !c.dead; i++) {
      const dx = c.spec.x - p.cx;
      if (Math.abs(dx) > 20 && Math.sign(dx) !== p.facing) { yield [dx > 0 ? 'right' : 'left']; continue; }
      yield* this.strike([]);
    }
    if (!c.dead) throw new Error(`knot ${id} still there from ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }
  /** Needles at a knot: straight up from under it, or level across while a jump passes its height. */
  *shoot(id: string): Play {
    const p = this.p, c = this.bio.core(id)!, y = c.spec.y + (c.spec.dir === 'down' ? 9 : c.spec.dir === 'up' ? -9 : 0);
    yield* this.hand(1);
    for (let i = 0; i < 16 && !c.dead; i++) {
      yield* this.until(() => p.grounded, [], 200);
      if (this.fights) { const e = this.near(150); if (e) { yield* this.hand(0); yield* this.fight(e); yield* this.hand(1); } }
      if (Math.abs(c.spec.x - p.cx) < 14 && y < p.cy) { yield ['up', 'attack']; for (let k = 0; k < 16; k++) yield ['up']; continue; }
      const dir: Action = c.spec.x > p.cx ? 'right' : 'left';
      if ((p.facing > 0) !== (dir === 'right')) yield [dir];
      if (Math.abs(p.cy - y) < 22) { yield ['attack']; for (let k = 0; k < 16; k++) yield []; continue; }
      yield ['jump']; for (let k = 0; k < 90 && (!p.grounded || k < 3); k++) yield [...(k < 28 ? ['jump' as const] : []), ...(Math.abs(p.cy - 20 - y) < 13 && k % 4 === 0 ? ['attack' as const] : [])];
    }
    yield* this.hand(0);
    if (!c.dead) throw new Error(`could not shoot ${id} from ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }
  /** From the floor, at 45°. */
  *diag(id: string): Play {
    const p = this.p, c = this.bio.core(id)!, side = c.spec.dir === 'left' ? -1 : 1;
    yield* this.hand(1);
    for (let i = 0; i < 8 && !c.dead; i++) {
      yield* this.stand((c.spec.x + side * (9 + p.cy - 8 - c.spec.y)) / TILE);
      const on: Action = side < 0 ? 'right' : 'left';
      yield [on, 'up', 'attack']; for (let k = 0; k < 6; k++) yield [on, 'up']; for (let k = 0; k < 30; k++) yield [];
    }
    yield* this.hand(0);
    if (!c.dead) throw new Error(`diag missed ${id} from ${this.x.toFixed(1)}`);
  }
  /** Waits at tile x for the moment, stepping out of the way (`off`) of whatever is aimed at her there. */
  *patient(x: number, off: Action, when: () => boolean): Play {
    const p = this.p;
    for (let i = 0; i < 900; i++) {
      if (this.struck() && p.grounded) { for (let k = 0; k < 9; k++) yield [off, 'dash']; for (let k = 0; k < 12; k++) yield []; continue; }
      const k = this.toward(x, 6);
      if (!k.length && p.grounded && when()) return;
      yield k;
    }
  }
  near(reach: number, high = 70): Enemy | null {
    let best: Enemy | null = null, d = reach;
    for (const e of this.w.enemies) { const q = Math.abs(e.cx - this.p.cx); if (!e.down && !e.caged && q < d && Math.abs(e.box.y + e.box.h - this.p.feetY) < high) { best = e; d = q; } }
    return best;
  }

  /** Middle (x) of a place with acid on it, or about to have it, that she stands in; null: dry. */
  private wet(): number | null {
    const p = this.p, near = (x: number, half: number): boolean => Math.abs(x - p.cx) < half + 16;
    const q = this.bio.patches.find((a) => a.n.y < 0 && near(a.x, a.half) && Math.abs(a.y - p.feetY) < 24); if (q) return q.x;
    const d = this.w.combatSys.projectiles.find((a) => !a.dead && a.kind === 'acid' && Math.abs(a.vy) > Math.abs(a.vx) && a.y < p.feetY && near(a.x, 32)); if (d) return d.x;
    const g = this.bio.glands.find((a) => a.spec.dir === 'down' && a.swell > 0.2 && a.spec.y < p.feetY && p.feetY - a.spec.y < 330 && near(a.spec.x, 32)); return g ? g.spec.x : null;
  }

  /** Everybody in a room, whatever they are, between tiles x0 and x1. */
  *battle(x0: number, x1: number, done: () => boolean, max = 6000): Play {
    const p = this.p, mid = (x0 + x1) / 2; let from = 0;
    for (let i = 0; i < max && !done(); i++) {
      if (p.dead) return;
      if (isWallMove(p.move) || isCeilingMove(p.move)) { yield [p.cx > T(mid) ? 'left' : 'right', 'jump']; yield []; continue; }
      if (p.move === 'corner' || p.move === 'hurt') { yield []; continue; }
      const free: Action = p.cx > T(mid) ? 'left' : 'right';
      if (p.grounded && this.struck()) { for (let k = 0; k < 9; k++) yield [free, 'dash']; continue; }
      const wet = p.grounded ? this.wet() : null;
      if (wet !== null) { // under something that drips, or by what it left: the shorter way out of it
        const foe = this.near(110), out = foe ? Math.sign(p.cx - foe.cx) || 1 : Math.sign(p.cx - wet) || 1, go: Action = this.floorTo(p.cx + out * 44) ? (out > 0 ? 'right' : 'left') : out > 0 ? 'left' : 'right';
        const over = (go === 'right') !== (out > 0);
        yield [go, ...(over ? ['jump' as const] : [])]; if (over) for (let k = 0; k < 16; k++) yield [go, 'jump'];
        continue;
      }
      const drop = this.w.combatSys.projectiles.find((a) => !a.dead && a.kind === 'acid' && Math.abs(a.vx) > 40 && Math.abs(a.x - p.cx) < 190 && (p.cx - a.x) * a.vx > 0 && a.vy > 0);
      if (p.grounded && drop && this.floorTo(p.cx - Math.sign(drop.vx) * 120)) { for (let k = 0; k < 11; k++) yield [drop.vx > 0 ? 'left' : 'right', 'dash']; continue; } // in under it
      if (p.grounded && this.incoming()) { for (let k = 0; k < 16; k++) yield [free, 'jump']; continue; }
      let e: Enemy | null = null, d = 1e9;
      for (const q of this.w.enemies) { if (q.down || q.caged || q.cx < T(x0) || q.cx > T(x1)) continue; const a = Math.hypot(q.cx - p.cx, (q.cy - p.cy) * 1.5) + (q.def.failure !== 'crawler' && q.feetY < p.feetY - 60 ? 400 : 0); if (a < d && Math.abs(q.cy - p.cy) < 330) { d = a; e = q; } }
      if (!e) { yield Math.abs(p.cx - T(mid)) > 40 && p.grounded ? [free] : []; continue; }
      const dx = e.cx - p.cx, dir: Action = dx > 0 ? 'right' : 'left', dy = e.box.y + e.box.h - p.feetY;
      if (!p.grounded && e.def.failure === 'shell') { yield Math.abs(dx) < 116 ? [dx > 0 ? 'left' : 'right'] : []; continue; }
      if (!p.grounded) { yield [dir, ...(p.vel.y < 0 ? ['jump' as const] : []), ...(Math.hypot(dx, e.cy - p.cy) < 84 && i % 3 === 0 ? ['attack' as const] : [])]; continue; }
      if (dy >= -60 && this.w.combat.weaponIndex !== 0) yield* this.hand(0);
      if (e.def.kind === 'bioShell' && Math.abs(dy) < 50) { from++; yield* this.flank(e); continue; }
      if (Math.abs(dy) < 60 && Math.abs(dx) < 46) { // too close: out, and in again with the blade first
        const away: Action = this.floorTo(p.cx - Math.sign(dx || 1) * 60) ? (dx > 0 ? 'left' : 'right') : dir;
        for (let k = 0; k < 9; k++) yield [away, 'dash']; continue;
      }
      if (Math.abs(dy) < 60 && Math.abs(dx) < 340 && this.floorTo(e.cx)) { yield* this.fight(e); yield []; continue; }
      if (dy > 60) { for (let k = 0; k < 90 && p.grounded; k++) yield [free]; for (let k = 0; k < 40 && !p.grounded; k++) yield []; continue; } // below: off this ledge
      // above her: needles from under it
      if (dy < -60) {
        const want = Math.abs(dx) < 16;
        if (Math.abs(dx) > 150 && this.floorTo(e.cx)) { for (let k = 0; k < 16; k++) yield [dir, 'dash']; continue; }
        if (!want) { yield [dir]; if (p.grounded && Math.abs(p.vel.x) < 2 && i % 20 === 0) for (let k = 0; k < 20; k++) yield [dir, 'jump']; continue; }
        if (this.w.combat.weaponIndex !== 1) yield* this.hand(1);
        yield ['up', 'attack']; for (let k = 0; k < 8; k++) yield ['up'];
        continue;
      }
      if (Math.abs(dx) > 90) { yield [dir]; if (p.grounded && Math.abs(p.vel.x) < 2 && i % 20 === 0) for (let k = 0; k < 20; k++) yield [dir, 'jump']; continue; }
      yield [dir];
    }
    if (!done()) throw new Error(`battle not over at ${this.x.toFixed(1)}, ${this.row.toFixed(1)}: ${this.w.enemies.filter((e) => !e.down && !e.caged && e.cx > T(x0) && e.cx < T(x1)).map((e) => `${e.def.kind}@${(e.cx / 16).toFixed(0)},${(e.cy / 16).toFixed(0)}`).join(' ')}`);
    void from;
  }
  /** One with a shell: near enough that it raises its arm, over it while the arm is up, and into its back. */
  *flank(e: Enemy): Play {
    const p = this.p, side = Math.sign(p.cx - e.cx) || 1, front = side === e.facing, dx = Math.abs(e.cx - p.cx), to: Action = side > 0 ? 'left' : 'right', off: Action = side > 0 ? 'right' : 'left', a = e.attack;
    if (front && this.w.collision.solidAt(e.cx, e.box.y - 24)) { if (dx < 230 && this.floorTo(p.cx + side * 40)) yield [off]; else yield []; return; } // no way over it there: it has to come out
    if (front) {
      if (a && a.frame < 20 && dx < 104 && this.floorTo(p.cx + side * 40)) { yield [off]; return; }
      if (a && a.frame < 20 && dx < 140) { // over it
        for (let k = 0; k < 70 && (!p.grounded || k < 3); k++) yield [...((p.cx - e.cx) * side > -66 ? [to] : []), ...(k < 26 ? ['jump' as const] : [])];
        return;
      }
      if (a && a.frame < a.windup + a.active + 2) { if (dx < 130) for (let k = 0; k < 10; k++) yield [off, 'dash']; else yield []; return; }
      if (dx > 170) { yield [to]; return; }
      yield dx > 86 ? [to] : dx < 66 ? [off] : [];
      return;
    }
    if (dx > 74) { yield [to]; return; }
    if (dx < 58 && this.floorTo(p.cx + side * 30)) { yield [off]; return; }
    if (Math.sign(e.cx - p.cx) !== p.facing) { yield [to]; return; }
    yield* this.strike([]);
  }
  /** Whoever waits in a tube ahead: near enough to stir him, back out of his reach, then at him. */
  *bait(dir: number): Play {
    const p = this.p, e = this.w.enemies.find((q) => q.def.failure === 'lurker' && q.caged && !q.down && (q.cx - p.cx) * dir > 0 && Math.abs(q.cx - p.cx) < 300);
    if (!e || !this.fights) return;
    yield* this.until(() => e.phase > 0, [dir > 0 ? 'right' : 'left'], 200);
    for (let k = 0; k < 14; k++) yield [dir > 0 ? 'left' : 'right', 'dash'];
    yield* this.until(() => e.phase === 2 && (!e.attack || e.attack.frame > 12), [], 200);
    yield* this.fight(e);
  }
  /** On foot, but round those with a shell. */
  *march(x: number): Play {
    for (let i = 0; i < 40; i++) {
      const e = this.fights ? this.w.enemies.find((q) => !q.down && !q.caged && (q.cx - this.p.cx) * (T(x) - this.p.cx) > 0 && Math.abs(q.cx - T(x)) < Math.abs(this.p.cx - T(x)) && Math.abs(q.cx - this.p.cx) < 420 && Math.abs(q.box.y + q.box.h - this.p.feetY) < 40 && q.def.kind === 'bioShell') : undefined;
      if (!e) break;
      yield* this.battle(e.cx / TILE - 14, e.cx / TILE + 14, () => e.down, 3000);
    }
    yield* this.sneak(x);
  }

  // ------------------------------------------------------------------ the way

  private *descent(): Play {
    yield* this.go(43); yield* this.leap(56); yield* this.go(79);
    yield* this.until(() => this.p.grounded && this.row > 60, ['right'], 400);
    yield* this.go(155); yield* this.go(214); yield* this.mountTo(222, 57); yield* this.go(234); yield* this.bait(1);
    yield* this.go(262); yield* this.mountTo(273, 57); yield* this.go(303); yield* this.go(314); yield* this.sneak(330); yield* this.sneak(348); yield* this.go(368);
  }
  /** Jump at a ledge and pull herself up. */
  *mountTo(x: number, row: number): Play {
    const p = this.p;
    for (let k = 0; k < 6 && !(p.grounded && Math.abs(this.row - row) < 0.6); k++) { yield* this.jump(x); if (isWallMove(p.move) || p.move === 'corner') yield* this.mount(); }
    if (Math.abs(this.row - row) > 0.6) throw new Error(`no way up to ${x}, ${row} from ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }
  private *tissueWay(): Play {
    yield* this.go(376); yield* this.sneak(421); yield* this.jump(425); yield* this.scale(34, true);
    yield* this.go(428); yield* this.until(() => this.clear(420, 0, 0.95) && this.clear(0, 0, 0.3), [], 600);
    yield* this.wire('right'); yield* this.mount(); yield* this.go(455.8); yield* this.cut('k05b'); yield* this.go(456.5); yield* this.stand(456.5); yield* this.shoot('k05a');
    yield* this.go(467);
  }
  private *vats(): Play { yield* this.go(475); yield* this.go(487); yield* this.go(503); yield* this.bait(1); yield* this.go(518); yield* this.mountTo(523, 44); yield* this.go(531); yield* this.go(560); yield* this.nerve(); }
  private *nerve(): Play { yield* this.go(577); yield* this.sneak(624); yield* this.go(640); yield* this.vault(); }
  private *vault(): Play {
    yield* this.march(672); yield* this.mountTo(678, 63); yield* this.go(this.fights ? 685 : 701); yield* this.until(() => this.p.grounded, [], 200);
    if (this.fights) yield* this.battle(676, 706, () => !this.w.enemies.some((e) => !e.down && e.cx > T(676) && e.cx < T(706) && e.cy > T(80) && e.cy < T(92)));
    yield* this.go(699); yield* this.stand(699); yield* this.shoot('k08a'); yield* this.go(701.6); yield* this.cut('k08b'); yield* this.go(718);
  }
  private *central(): Play {
    if (this.fights) { yield* this.go(832); yield* this.battle(813, 877, () => this.bio.ambush('ambush10')!.state === 'done', 9000); }
    yield* this.go(824); yield* this.stand(824); yield* this.shoot('k10a'); yield* this.go(866); yield* this.cut('k10b');
    yield* this.diag('k10c'); yield* this.go(900);
  }

  // ------------------------------------------------------------------ the shut wings

  *phantom(): Play {
    const p = this.p;
    yield* this.sneak(645); yield* this.jump(648); yield* this.scale(2.5);
    yield* this.kick();
    if (isWallMove(p.move)) yield* this.mount();
    yield* this.go(632); yield* this.hop(624, 4); yield* this.hop(617, 1); yield* this.hop(610, 4); yield* this.leap(599);
    yield* this.sneak(591); yield* this.patient(590.6, 'right', () => this.clear(-420, 0, 0.75)); yield* this.hop(584.5); yield* this.leap(571);
    yield* this.go(569); yield* this.until(() => this.w.gimmicks.atItems.find((q) => q.item === 'phantom')!.taken, [], 60); yield* this.wait(60);
    yield* this.until(() => this.x < 564.6, ['left'], 200); yield* this.until(() => p.grounded && this.row > 30, [], 400); yield* this.until(() => this.x > 569.6, ['right'], 200); yield* this.until(() => p.grounded && this.row > 50, [], 400);
  }
/** Onto something that will not carry her for long; the pit under it is no way on. */
  private *hop(x: number, row = 5): Play {
    const from = this.x, arms = this.bio.tentacles.filter((t) => Math.hypot(t.spec.x - T(x), t.spec.y - T(row + BL.drop)) < t.spec.reach + 60);
    for (let i = 0; i < 300 && !this.bio.pulses.some((q) => q.state === 'stir') && arms.some((t) => t.state === 'windup' || t.state === 'out' || t.state === 'stay'); i++) yield this.struck() ? ['right'] : [];
    if (Math.abs(this.x - from) > 0.5) yield* this.stand(from);
    yield []; yield* this.leap(x); if (!this.p.grounded || Math.abs(this.row - row) > 0.6) throw new Error(`missed ${x} (${this.x.toFixed(1)}, ${this.row.toFixed(1)})`); }
  /** Down a shaft from ledge to ledge; `mid`: where one side's ledges end and the other's begin. */
  /** Off a wall to the left, with the dash in the air. */
  *kick(): Play { const p = this.p; yield ['left', 'jump']; for (let i = 0; i < 90 && !p.grounded && (i < 6 || !isWallMove(p.move)); i++) yield ['left', ...(i < 18 ? ['jump' as const] : i < 28 && i > 19 ? ['dash' as const] : [])]; }
  *stand(x: number): Play { const p = this.p; for (let i = 0; i < 300 && (Math.abs(T(x) - p.cx) > 7 || !p.grounded); i++) yield this.toward(x, 6); yield* this.wait(8); }
  *descend(row: number, mid: number): Play {
    const p = this.p;
    for (let i = 0; i < 900 && this.row < row; i++) {
      if (!p.grounded) { yield isWallMove(p.move) || p.move === 'corner' ? ['down'] : []; continue; }
      const on: Action = this.x > mid ? 'left' : 'right';
      while (p.grounded && this.row < row) yield [on];
    }
  }
  *carapace(): Play {
    const p = this.p, over = (id: string) => () => this.bio.ambush(id)!.state === 'done';
    yield* this.go(619); yield* this.descend(97, 619);
    if (this.fights) { yield* this.go(648); yield* this.battle(633, 669, over('ambushA')); yield* this.wait(60); }
    yield* this.go(672); if (this.fights) yield* this.battle(671, 726, () => !this.w.enemies.some((e) => !e.down && e.cx > T(671) && e.cx < T(727) && e.cy > T(100) && e.cy < T(120)), 9000);
    yield* this.go(725); yield* this.go(728); yield* this.descend(131, 730);
    if (this.fights) yield* this.battle(692, 734, () => !this.w.enemies.some((e) => !e.down && e.cx > T(691) && e.cx < T(735) && e.cy > T(134)), 9000);
    yield* this.go(717); yield* this.stand(717); yield* this.shoot('kCa'); yield* this.go(712.6); yield* this.cut('kCb'); yield* this.go(698); yield* this.shoot('kCc'); yield* this.go(686);
    if (this.fights) { yield* this.go(668); yield* this.battle(643, 683, over('ambushD'), 12000); }
    yield* this.go(628); yield* this.wait(60); yield* this.go(610); for (let i = 0; i < 8; i++) yield* this.mountTo(i % 2 ? 610.6 : 607.4, 125 - i * 6.6);
    yield* this.mountTo(608, 72); yield* this.go(630);
  }

  // ------------------------------------------------------------------ the hidden stores, from the checkpoint of area 09

  *hidden(what: string): Play {
    const p = this.p;
    if (what === 'superconductor') {
      yield* this.go(730); yield* this.shoot('kSb'); yield* this.go(752); yield* this.diag('kSc'); yield* this.go(741); yield* this.stand(741); yield* this.shoot('kSa');
      yield* this.go(766); yield* this.wire('up'); yield* this.crawl(776); yield* this.sneak(788); yield* this.sneak(776); yield* this.go(768); yield* this.go(764);
      return;
    }
    yield* this.go(776); yield* this.mountTo(780, 64); yield* this.go(793.5); yield* this.go(790); yield* this.descend(95.5, 785);
    yield* this.sneak(805.6); for (const [x, r] of [[811, 97], [817, 97], [823, 97], [832, 96]]) yield* this.hop(x, r);
    yield* this.go(835); yield* this.jump(838, 6); yield* this.scale(80); yield* this.kick(); if (isWallMove(p.move)) yield* this.mount(); yield* this.sneak(806); yield* this.wait(60);
    yield* this.go(803); yield* this.go(800); yield* this.jump(797); yield* this.scale(72); yield* this.jump(802.5, 20);
  }
}

export function biolabWorld(parts: PartId[] = [], enemies = false): GameWorld {
  const w = new GameWorld(undefined, buildBiolabStage());
  w.abilities = { ...newGameUnlocks(), wire: true, ceilingHang: true };
  w.parts = new Set(parts);
  if (!enemies) { w.enemyMgr.list.length = 0; w.gimmicks.bio.restore(['ambushA', 'ambushD', 'ambush10']); }
  return w;
}
export const ceiling = isCeilingMove;
