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

  /** Rides: from a standing spot onto a raft once it is where `when` says. */
  /** Jumps onto a raft once it is where `when` says, steering to where it really is. */
  private *board(q: { x: number; y: number; w: number }, when: () => boolean): Play {
    const p = this.p, to = (): Keys => { const d = q.x + q.w / 2 - p.cx; return Math.abs(d) < 5 ? [] : [d > 0 ? 'right' : 'left']; };
    yield* this.until(when, [], 2000);
    for (let i = 0; i < 90 && (i < 4 || !p.grounded); i++) yield i < 26 ? [...to(), 'jump'] : to();
    for (let i = 0; i < 20; i++) yield to();
  }

  private *fires(): Play {
    yield* this.go(1797); yield* this.leap(1815); yield* this.steamOff(1821); yield* this.go(1827);
    const [a, b] = this.w.gimmicks.platforms.map((q) => q.solid), at = (v: number, t: number): boolean => Math.abs(v / TILE - t) < 1;
    yield* this.board(a, () => at(a.x, 1830)); yield* this.until(() => a.x > 1836 * TILE && b.y > 38 * TILE, [], 3000);
    yield* this.board(b, () => true); yield* this.until(() => at(b.x, 1848) && b.y > 38 * TILE, [], 1836);
    yield* this.jump(1858); yield* this.steamOff(1862); yield* this.go(1869); yield* this.leap(1881.5); yield* this.leap(1894); yield* this.go(1900);
  }

  private *rafts(): Play {
    const [a, b] = this.w.gimmicks.platforms.slice(2).map((q) => q.solid);
    yield* this.go(1917 - 1.6); yield* this.board(a, () => a.x < 1924 * TILE);
    yield* this.until(() => a.x > 1930 * TILE && b.y > 38 * TILE && b.y < 47 * TILE, [], 3000); yield* this.board(b, () => true);
    yield* this.until(() => b.y < 37 * TILE, [], 900); yield* this.jump(1951);
    if (isWallMove(this.p.move)) yield* this.mount();
    yield* this.steamOff(1960); yield* this.go(1983);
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
    if (item === 'accelerator') { yield* this.go(524); yield* this.jump(531); yield* this.climb(13.9); yield* this.jump(524); yield* this.go(510); for (let i = 0; i < 400 && !(p.grounded && this.row > 40); i++) yield isWallMove(p.move) || isCeilingMove(p.move) ? ['down'] : this.x < 528.2 ? ['right'] : []; }
    if (item === 'recycler') { for (let i = 0; i < 200 && !(p.grounded && this.row > 50); i++) yield this.x < 1917.5 ? ['right'] : this.x > 1918.5 ? ['left'] : []; for (let i = 0; i < 300 && !(p.grounded && this.row > 65); i++) yield this.x > 1900 ? ['left'] : []; yield* this.go(1913); yield* this.go(1900); yield* this.jump(1904); yield* this.mount(); yield* this.go(1917.6); yield* this.jump(1915); yield* this.mount(); }
    if (item === 'core_foundry') { yield* this.go(2068); yield* this.wire('up'); for (let i = 0; i < 300 && isCeilingMove(p.move) || p.move === 'corner'; i++) yield ['right']; yield* this.climb(19); yield* this.jump(2077); yield* this.go(2087); for (let i = 0; i < 400 && !(p.grounded && this.row > 60); i++) yield isWallMove(p.move) || isCeilingMove(p.move) ? ['down'] : this.x > 2072 ? ['left'] : []; }
  }

  /** The disposal line, by what is in front of her: blades and high blocks with a dash jump, walls up and over, presses when they rise. */
  *escape(): Play {
    const w = this.w, p = this.p, s = w.gimmicks.scrap!, c = w.collision;
    const solid = (dx: number, dy: number): boolean => { const q = c.solidAt(p.cx + dx, p.feetY + dy); return !!q; };
    for (let i = 0; i < 9000 && s.state === 'run' && !p.dead; i++) {
      if (isWallMove(p.move)) { yield p.clingDir > 0 ? ['up'] : ['up', 'jump']; continue; }
      if (p.move === 'corner') { yield []; continue; }
      if (!p.grounded) { yield ['right']; continue; }
      const cr = w.gimmicks.crushers.find((q) => q.spec.run && q.spec.x + q.spec.w > p.box.x - 4 && q.spec.x - p.cx < 100);
      if (cr && cr.spec.x > p.box.x + p.box.w - 2) {
        const ok = cr.phase === 'idle' || cr.phase === 'warn' && cr.k < 0.35 || cr.phase === 'up' && cr.k > 0.75;
        if (!ok) { yield cr.spec.x - (p.box.x + p.box.w) < 26 ? [] : ['right']; continue; }
        for (let k = 0; k < 16 && p.grounded; k++) yield ['right', 'dash']; yield ['right']; continue;
      }
      let gap = 0, wall = 0;
      for (let d = 14; d <= 90; d += 8) { if (!gap && !solid(d, 6)) gap = d; if (!wall && (solid(d, -10) || solid(d, -30))) wall = d; }
      if (gap && gap < 40 || wall && wall < 74) { yield* this.vault(); continue; }
      yield p.move === 'dash' ? ['right', 'dash'] : i % 2 ? ['right', 'dash'] : ['right']; // dash after dash
    }
  }

  private *vault(): Play {
    const p = this.p, c = this.w.collision;
    yield ['right', 'dash']; yield ['right', 'dash', 'jump'];
    for (let i = 0; i < 120 && !p.grounded && !p.dead; i++) {
      if (isWallMove(p.move) || p.move === 'corner') return;
      const over = !c.solidAt(p.cx, p.feetY + 60) && !c.solidAt(p.cx + 60, p.feetY + 60);
      if (p.vel.y > 60 && over && p.airDashesLeft > 0 && p.feetY > 40 * TILE) { yield ['right']; for (let k = 0; k < 11; k++) yield ['right', 'dash']; }
      yield i < 26 ? ['right', 'jump'] : ['right'];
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
