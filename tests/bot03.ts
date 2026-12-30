import type { Action } from '../src/core/Actions';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { PartId } from '../src/config/AtParts';
import { buildFoundryStage } from '../src/stages/FoundryStage';
import { isCeilingMove, isWallMove } from '../src/player/PlayerState';
import { newGameUnlocks } from '../src/story/Abilities';
import { Bot, type Keys, type Play } from './bot02';

const TILE = 16;

/** The same key-only player for STAGE 03: checkpoint to checkpoint, the hidden places, the disposal line. */
export class Bot03 extends Bot {
  *leg(from: string | null): Play {
    yield* this.until(() => this.p.grounded, [], 300);
    const legs: Record<string, () => Play> = {
      start: () => this.yard(), sort: () => this.go(388), press: () => this.presses(), crusher: () => this.go(575), furnace: () => this.fires(), furnaceMid: () => this.rafts(),
      assembly: () => this.well(), assemblyLow: () => this.shaftUp(), finalGate: () => this.go(2174),
    };
    yield* legs[from ?? 'start']();
  }

  private *yard(): Play {
    yield* this.go(68); yield* this.leap(87); yield* this.go(152 - 1);
    yield* this.wire('right'); yield* this.mount(); yield* this.go(189); yield* this.go(209);
  }

  private *presses(): Play {
    for (const x of [400, 409, 418]) { yield* this.go(x - 1.6); yield* this.pressUp(x); yield* this.go(x + 6.4); }
    yield* this.go(444); yield* this.wire('right'); yield* this.mount(); yield* this.go(460); yield* this.leap(484);
    yield* this.go(511); yield* this.pressUp(513); yield* this.go(541);
  }

  /** The press at tile x has just gone up: time to go under it. */
  *pressUp(x: number): Play {
    const c = this.w.gimmicks.crushers.find((q) => Math.abs(q.spec.x / TILE - x) < 0.6)!;
    yield* this.until(() => c.phase !== 'idle', [], 400);
    yield* this.until(() => c.phase === 'idle', [], 400);
  }

  /** Jumps onto a raft once it is where `when` says, steering to where it really is. */
  private get flyers() { return this.fights ? this.w.enemies.filter((e) => !e.down && e.def.flying && Math.abs(e.cx - this.p.cx) < 400 && Math.abs(e.cy - this.p.cy) < 300) : []; }
  /** Nothing in the air is about to fire at her: the moment to leave firm ground. */
  private get calm(): boolean { return !this.w.combatSys.projectiles.some((q) => !q.dead && q.team === 'enemy') && this.flyers.every((e) => !e.attack && (e.cooldown > 34 || !e.canSeePlayer || e.alert !== 'combat')); }
  private *still(): Play { for (let i = 0; i < 500 && !this.calm; i++) yield []; }
  /** Over firm ground between x0 and x1 (tiles): jumps at whatever flies there and cuts it down. */
  private *sweep(x0: number, x1: number): Play {
    const p = this.p;
    for (let i = 0; i < 1500; i++) {
      const e = this.flyers.find((q) => q.cx > (x0 - 3) * TILE && q.cx < (x1 + 3) * TILE);
      if (!e) { if (p.grounded) return; yield []; continue; }
      if (this.w.combatSys.projectiles.some((q) => !q.dead && q.team === 'enemy' && Math.abs(q.x - p.cx) < 90) && p.grounded) { yield [e.cx > p.cx ? 'right' : 'left', 'jump']; continue; }
      const to = Math.max(x0 * TILE, Math.min(x1 * TILE, e.cx)), d = to - p.cx, k: Keys = Math.abs(d) < 6 ? [] : [d > 0 ? 'right' : 'left'];
      const near = Math.abs(e.cx - p.cx) < 100;
      if (p.grounded) yield near && i % 3 === 0 ? [...k, 'jump'] : k;
      else yield [...k, ...(p.vel.y < 0 ? ['jump' as const] : []), ...(near && Math.abs(e.cy - p.cy) < 90 && i % 2 ? ['attack' as const] : [])];
    }
  }
  private *board(q: { x: number; y: number; w: number }, when: () => boolean): Play {
    const p = this.p, to = (): Keys => { const d = q.x + q.w / 2 - p.cx; return Math.abs(d) < 5 ? [] : [d > 0 ? 'right' : 'left']; };
    yield* this.until(() => when() && this.calm, [], 4000);
    for (let i = 0; i < 90 && (i < 4 || !p.grounded); i++) yield i < 26 ? [...to(), 'jump'] : to();
    for (let i = 0; i < 20; i++) yield to();
  }

  private *fires(): Play {
    yield* this.go(1797); yield* this.leap(1815); yield* this.steamOff(1821); yield* this.go(1827);
    const [a, b] = this.w.gimmicks.platforms.map((q) => q.solid), at = (v: number, t: number): boolean => Math.abs(v / TILE - t) < 1;
    yield* this.board(a, () => at(a.x, 1830)); yield* this.until(() => a.x > 1836 * TILE && b.y > 40.5 * TILE, [], 3000);
    yield* this.board(b, () => true); yield* this.until(() => at(b.x, 1848) && b.y > 38 * TILE, [], 1836);
    yield* this.leap(1859); yield* this.sweep(1857, 1868); yield* this.steamOff(1862); yield* this.go(1869); yield* this.still(); yield* this.leap(1881.5); yield* this.still(); yield* this.leap(1894); yield* this.go(1900);
  }

  private *rafts(): Play {
    const [a, b] = this.w.gimmicks.platforms.slice(2).map((q) => q.solid);
    yield* this.go(1908); yield* this.sweep(1896, 1916); yield* this.go(1917 - 1.6); yield* this.board(a, () => a.x < 1924 * TILE);
    yield* this.until(() => a.x > 1930 * TILE && b.y > 38 * TILE && b.y < 47 * TILE, [], 3000); yield* this.board(b, () => true);
    yield* this.until(() => b.y < 37 * TILE, [], 900); yield* this.jump(1951);
    if (isWallMove(this.p.move)) yield* this.mount();
    yield* this.sweep(1951, 1975); yield* this.steamOff(1960); yield* this.go(1983);
  }

  private *steamOff(x: number): Play {
    const e = this.w.gimmicks.emitters.find((q) => Math.abs(q.x / TILE - x) < 1)!, c = e.cycle, tot = c.off + c.warn + c.on;
    yield* this.go(x - 2);
    yield* this.until(() => { const u = (((this.w.gimmicks.time + (c.offset ?? 0)) % tot) + tot) % tot; return u < 0.5; }, [], 400);
    yield* this.go(x + 2);
  }

  private *well(): Play {
    yield* this.go(2035); for (let i = 0; i < 500 && !(this.p.grounded && this.row > 61); i++) yield this.x < 2043.9 ? ['right'] : this.x > 2044.1 ? ['left'] : [];
    yield* this.go(2056);
  }

  private *shaftUp(): Play {
    yield* this.go(2111); yield* this.jump(2113.5); yield* this.climb(52);
    yield* this.until(() => { const u = this.w.gimmicks.time % 2.9; return u > 2.86 || u < 0.02; }, [], 400); // both jets have just stopped or will not blow yet
    yield* this.mount(); yield* this.go(2152);
  }

  *hidden(item: string): Play {
    const p = this.p; yield* this.until(() => p.grounded, [], 300);
    if (item === 'absorber') { for (let i = 0; i < 300 && !(p.grounded && this.row > 70); i++) yield this.x > 324.6 ? ['left'] : []; yield* this.go(305); yield* this.go(325.4); yield* this.jump(328); yield* this.mount(); yield* this.go(338); }
    if (item === 'accelerator') { // the field brings the rusted hatch down; up the thread, over to the drive, back out through the hole
      yield* this.go(497.6); for (let i = 0; i < 22; i++) yield ['jump'];
      yield ['down', 'attack']; yield* this.until(() => p.grounded, [], 60);
      yield* this.until(() => !!this.w.gimmicks.attr.get('storeCeiling')?.opened, [], 200); yield* this.until(() => this.w.gimmicks.attr.get('storeCeiling')!.phase === 'done', [], 200);
      yield* this.go(494.5); yield* this.wire('up'); for (let i = 0; i < 300 && this.x < 499; i++) yield ['right'];
      for (let i = 0; i < 200 && !p.grounded; i++) yield isCeilingMove(p.move) ? ['down'] : [];
      yield* this.go(501.4); for (let i = 0; i < 400 && !(p.grounded && this.row > 40); i++) yield this.x > 494.6 ? ['left'] : this.x < 494 ? ['right'] : [];
    }
    if (item === 'recycler') { for (let i = 0; i < 200 && !(p.grounded && this.row > 50); i++) yield this.x < 1917.5 ? ['right'] : this.x > 1918.5 ? ['left'] : []; for (let i = 0; i < 300 && !(p.grounded && this.row > 65); i++) yield this.x > 1900 ? ['left'] : []; yield* this.go(1913); yield* this.go(1900); yield* this.jump(1904); yield* this.mount(); yield* this.go(1917.6); yield* this.jump(1915); yield* this.mount(); }
    if (item === 'core_foundry') { yield* this.go(2068); yield* this.wire('up'); for (let i = 0; i < 300 && isCeilingMove(p.move) || p.move === 'corner'; i++) yield ['right']; yield* this.climb(19); yield* this.jump(2077); yield* this.go(2087); for (let i = 0; i < 400 && !(p.grounded && this.row > 60); i++) yield isWallMove(p.move) || isCeilingMove(p.move) ? ['down'] : this.x > 2072 ? ['left'] : []; }
  }

  /** The disposal line, by what is in front of her: blades and high blocks with a dash jump, walls up and over, presses when they rise. */
  *escape(): Play {
    let n = 0;
    for (const k of this.running()) { // on the way she only cuts at what hangs in the air in front of her
      const p = this.p, near = this.fights && !p.grounded && p.vel.y < 60 && p.move !== 'dash' && p.move !== 'airDash' && this.w.enemies.some((e) => !e.down && e.def.flying && Math.abs(e.cx - p.cx) < 120 && Math.abs(e.cy - p.cy) < 100);
      yield near && ++n % 2 ? [...k, 'attack'] : k;
    }
  }

  private *running(): Play {
    const w = this.w, p = this.p, s = w.gimmicks.scrap!, c = w.collision;
    const solid = (dx: number, dy: number): boolean => { const q = c.solidAt(p.cx + dx, p.feetY + dy); return !!q; };
    for (let i = 0; i < 9000 && s.state === 'run' && !p.dead; i++) {
      if (isWallMove(p.move)) { yield p.clingDir > 0 ? ['up'] : ['up', 'jump']; continue; }
      if (p.move === 'corner') { yield []; continue; }
      if (!p.grounded) { yield this.held ? [] : ['right']; continue; }
      const cr = w.gimmicks.crushers.find((q) => q.spec.run && q.spec.x + q.spec.w > p.box.x - 4 && q.spec.x - p.cx < 100);
      if (cr && cr.spec.x > p.box.x + p.box.w - 2) {
        const ok = cr.phase === 'up' ? cr.k > 0.75 : this.passes(cr, 560);
        if (!ok) { yield cr.spec.x - (p.box.x + p.box.w) < 26 ? [] : ['right']; continue; }
        for (let k = 0; k < 16 && p.grounded; k++) yield ['right', 'dash']; yield ['right']; continue;
      }
      let gap = 0, wall = 0;
      for (let d = 14; d <= 90; d += 8) { if (!gap && !solid(d, 6)) gap = d; if (!wall && (solid(d, -10) || solid(d, -30))) wall = d; }
      const guard = this.fights && this.w.enemies.some((e) => !e.down && !e.def.flying && !e.def.stationary && e.box.x > p.box.x && e.box.x - p.cx < 84 && Math.abs(e.box.y + e.box.h - p.feetY) < 20);
      if (guard || gap && gap < 40 || wall && wall < 74) { yield* this.vault(); continue; }
      yield p.move === 'dash' ? ['right', 'dash'] : i % 2 ? ['right', 'dash'] : ['right']; // dash after dash
    }
  }

  /** In the air towards a press that is about to come down (they kill): she lets go of the arrow and lands before it. */
  private get held(): boolean {
    const b = this.p.box, r = b.x + b.w;
    return this.w.gimmicks.crushers.some((q) => q.spec.run && q.spec.x > r - 2 && q.spec.x - r < 70 && !this.passes(q, 450));
  }

  /** Long enough before it falls to be out on the other side of it at `v` px/s; or it goes up again by the time she is there. */
  private passes(q: Bot03['w']['gimmicks']['crushers'][number], v: number): boolean {
    const s = q.spec, left = q.phase === 'warn' ? s.warn * (1 - q.k) : q.phase === 'idle' ? s.idle * (1 - q.k) + s.warn : q.phase === 'up' && q.k > 0.5 ? s.up * (1 - q.k) + s.idle + s.warn : 0;
    return left > (s.x + s.w - this.p.box.x) / v + 0.08;
  }

  private *vault(): Play {
    const p = this.p, c = this.w.collision;
    yield ['right', 'dash']; yield ['right', 'dash', 'jump'];
    for (let i = 0; i < 120 && !p.grounded && !p.dead; i++) {
      if (isWallMove(p.move) || p.move === 'corner') return;
      const over = !c.solidAt(p.cx, p.feetY + 60) && !c.solidAt(p.cx + 60, p.feetY + 60);
      if (p.vel.y > 60 && over && p.airDashesLeft > 0 && p.feetY > 40 * TILE) { yield ['right']; for (let k = 0; k < 11; k++) yield ['right', 'dash']; }
      const on: Action[] = this.held ? [] : ['right'];
      yield i < 26 ? [...on, 'jump'] : on;
    }
  }
}

export function foundryWorld(parts: PartId[] = [], enemies = false): GameWorld {
  const w = new GameWorld(undefined, buildFoundryStage());
  w.abilities = { ...newGameUnlocks(), wire: true, ceilingHang: true };
  w.parts = new Set(parts);
  if (!enemies) w.enemyMgr.list.length = 0;
  return w;
}

export interface Run { error: string | null; ticks: number; got: string[]; deaths: number; log: string[]; hurt: number }
/** Presses what a plan says, tick by tick. `each`: looks on. */
export function drive(w: GameWorld, bot: Bot03, plan: Play, max = 12000, each?: () => void): Run {
  const out: Run = { error: null, ticks: 0, got: [], deaths: 0, log: [], hurt: 0 };
  let prev: Action[] = [], hp = w.player.hp;
  try {
    for (const keys of plan) {
      const u = [...new Set(keys as Keys)];
      w.update(InputState.of({ held: u, pressed: u.filter((k) => !prev.includes(k)), released: prev.filter((k) => !u.includes(k)) }));
      prev = u; each?.();
      if (w.player.hp < hp) out.hurt += hp - w.player.hp; hp = w.player.hp;
      for (const e of w.events) if (e.type === 'atItem') out.got.push(e.id);
      if (out.ticks % 10 === 0) out.log.push(`${bot.x.toFixed(1)},${bot.row.toFixed(1)} ${w.player.move} ${u.join('+')}`);
      if (w.player.dead) { out.error = `died at ${bot.x.toFixed(1)}, ${bot.row.toFixed(1)}`; break; }
      if (++out.ticks > max) { out.error = 'too long'; break; }
    }
  } catch (e) { out.error = (e as Error).message; }
  return out;
}
