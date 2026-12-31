import type { Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import type { Enemy } from '../src/enemies/Enemy';
import { isCeilingMove, isWallMove } from '../src/player/PlayerState';

/**
 * A player for STAGE 02 that only presses keys: every `yield` = the keys held during one tick. It reads the
 * world to decide, never writes to it. The same code runs in the unit tests (`drive`) and, bundled into the
 * page, in the real game with real key events (scripts/stage02-play.mjs).
 */
export type Keys = Action[];
export type Play = Generator<Keys, void, void>;

const TILE = 16;
const T = (t: number): number => t * TILE;

export class Bot {
  /** Fights whoever is in the way (false: runs past, for passability tests with frozen enemies). */
  fights = true;
  constructor(readonly w: GameWorld) {}

  get p() { return this.w.player; }
  get x(): number { return this.p.cx / TILE; }
  get row(): number { return this.p.feetY / TILE; }
  private get solids() { return this.w.gimmicks.solids; }

  // ------------------------------------------------------------------ pieces

  *wait(n: number, keys: Keys = []): Play { for (let i = 0; i < n; i++) yield keys; }

  *until(cond: () => boolean, keys: Keys = [], max = 900): Play {
    for (let i = 0; i < max && !cond(); i++) yield keys;
    if (!cond()) throw new Error(`waited too long at ${this.x.toFixed(1)}, ${this.row.toFixed(1)} (${this.p.move})`);
  }

  /** Taps a key (with others held): one tick down, released after. */
  *tap(key: Action, held: Keys = [], after = 1): Play { yield [...held, key]; for (let i = 0; i < after; i++) yield held; }

  /** Steers toward tile x (keys for this tick). */
  protected toward(x: number, slack = 3): Keys {
    const d = T(x) - this.p.cx;
    return Math.abs(d) <= slack ? [] : [d > 0 ? 'right' : 'left'];
  }

  /** Nearest living enemy ahead (dir) within `reach` px on about her level. */
  protected foe(dir: number, reach: number): Enemy | null {
    let best: Enemy | null = null;
    for (const e of this.w.enemies) {
      if (e.down || e.dropping) continue;
      const dx = (e.cx - this.p.cx) * dir, dy = Math.abs(e.box.y + e.box.h - this.p.feetY);
      if (dx < -90 || dx > reach || dy > 40 || !this.floorTo(e.cx)) continue;
      if (!best || Math.abs(dx) < Math.abs(best.cx - this.p.cx)) best = e;
    }
    return best;
  }

  /** Open, level ground from her to world x (so that she can run at him). */
  protected floorTo(x: number): boolean {
    const p = this.p, c = this.w.collision, dir = Math.sign(x - p.cx) || 1, y = p.feetY;
    if (p.swimming) return true;
    for (let d = 8; d < Math.abs(x - p.cx); d += 12) {
      const at = p.cx + dir * d;
      if (!c.solidAt(at, y + 6) && !c.solidAt(at, y + 24)) return false;
      if (c.solidAt(at, y - 12) || c.solidAt(at, y - 60)) return false;
    }
    return true;
  }

  /**
   * On foot to tile x: jumps when something is in the way, climbs when it is too high, pulls herself up on
   * top, and cuts down whoever stands there. `splash`: gives up when she falls into water.
   */
  *go(x: number, o: { max?: number; splash?: boolean } = {}): Play {
    const p = this.p, dir = T(x) > p.cx ? 1 : -1, fwd: Action = dir > 0 ? 'right' : 'left';
    let blocked = 0, lastX = p.cx;
    for (let i = 0; i < (o.max ?? 1800); i++) {
      if ((T(x) - p.cx) * dir <= 0 && p.grounded) return;
      if (o.splash && p.swimming) return;
      if (isWallMove(p.move)) { yield ['up']; continue; }
      if (p.move === 'corner') { yield []; continue; }
      const e = this.fights ? this.foe(dir, 230) : null;
      if (e && p.grounded) { yield* this.fight(e); lastX = p.cx; continue; }
      blocked = p.grounded && Math.abs(p.cx - lastX) < 0.5 ? blocked + 1 : 0;
      lastX = p.cx;
      if (blocked > 1) { yield* this.jump(x, 26); blocked = 0; lastX = p.cx - 9; continue; }
      yield [fwd];
    }
    throw new Error(`go(${x}) stuck at ${this.x.toFixed(1)}, ${this.row.toFixed(1)} (${p.move})`);
  }

  /** Full jump toward tile x: Z held `hold` ticks, steering until she lands (or grabs something). */
  *jump(x: number, hold = 26): Play {
    const p = this.p;
    yield [...this.toward(x), 'jump'];
    for (let i = 0; i < 150; i++) {
      if (i > 3 && (p.grounded || isWallMove(p.move) || isCeilingMove(p.move) || p.move === 'corner')) return;
      yield [...this.toward(x), ...(i < hold ? ['jump' as const] : [])];
    }
  }

  /** Over a gap to tile x: run-up dash, jump, and an air dash when it is far. */
  *leap(x: number): Play {
    const p = this.p, dir = T(x) > p.cx ? 1 : -1, d = Math.abs(T(x) - p.cx) / TILE;
    if (d <= 11) { yield* this.jump(x); return; }
    const f: Action = dir > 0 ? 'right' : 'left';
    yield [f, 'dash'];
    yield [f, 'dash'];
    yield [f, 'dash', 'jump'];
    for (let i = 0; i < 26; i++) yield [...this.toward(x), 'jump'];
    if (d > 18) { yield [f]; yield [f, 'dash']; for (let i = 0; i < 9; i++) yield [f, 'dash']; }
    for (let i = 0; i < 120 && !p.grounded && !isWallMove(p.move); i++) yield this.toward(x);
  }

  /** An enemy shot is about to reach her (as she moves now) within `ticks`. */
  protected incoming(ticks = 13): boolean {
    const p = this.p, b = p.box;
    return this.w.combatSys.projectiles.some((s) => {
      if (s.dead || s.team !== 'enemy' || s.kind === 'grenade') return false;
      for (let t = 1; t <= ticks; t += 2) {
        const x = s.x + (s.vx - p.vel.x) * t / 60, y = s.y + s.vy * t / 60;
        if (x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 6 && y < b.y + b.h + 6) return true;
      }
      return false;
    });
  }

  /** A grenade lies within its reach of her (or is coming down there): which way is out. */
  private blastAway(): Action | null {
    const p = this.p;
    for (const s of this.w.combatSys.projectiles) {
      if (s.dead || s.kind !== 'grenade') continue;
      const at = s.fuse !== undefined ? s : s.mark;
      if (at && Math.abs(at.x - p.cx) < 84 && Math.abs(at.y - p.cy) < 90) return p.cx >= at.x ? 'right' : 'left';
    }
    return null;
  }

  /** Hit a moment ago and still against a soldier: which way is out (a sword attack is never protected). */
  protected clinch(): Action | null {
    const p = this.p, b = p.box;
    if (p.invuln <= 0) return null;
    const near = this.w.enemies.filter((e) => !e.down && !e.dropping && e.box.x < b.x + b.w + 10 && e.box.x + e.box.w > b.x - 10 && e.box.y < b.y + b.h && e.box.y + e.box.h > b.y);
    if (!near.length) return null;
    const left = near.reduce((n, e) => n + (e.cx < p.cx ? 1 : -1), 0) < 0, order: number[] = left ? [-1, 1] : [1, -1];
    for (const d of order) if (this.floorTo(p.cx + d * 70)) return d > 0 ? 'right' : 'left';
    return null;
  }

  /** Attack key once, then hands off until the attack is over (or she is hit). */
  protected *strike(keys: Keys): Play {
    yield [...keys, 'attack'];
    yield keys.filter((k) => k !== 'dash');
    for (let i = 0; i < 40 && this.w.combat.state === 'attack'; i++) yield [];
  }

  /**
   * Cuts an enemy down the way the game means it: over the shots with a jump, in with a dash attack, then
   * the sword; in the air the spin when somebody is in reach.
   */
  *fight(e: Enemy): Play {
    const p = this.p, c = this.w.combat;
    for (let i = 0; i < 900 && !e.down && !p.dead; i++) {
      const dx = e.cx - p.cx, adx = Math.abs(dx), dir: Action = dx > 0 ? 'right' : 'left';
      if (adx > 360 || Math.abs(e.box.y + e.box.h - p.feetY) > (p.grounded ? 60 : 170)) return;
      if (isWallMove(p.move) || p.move === 'corner') return;
      if (p.grounded && !this.floorTo(e.cx)) return;
      if (p.move === 'hurt') { yield []; continue; }
      if (!p.grounded) { // over him: spin
        if (Math.hypot(dx, e.cy - p.cy) < 84 && c.state !== 'attack') { yield [dir, 'attack']; yield [dir]; } else yield adx > 24 ? [dir, ...(p.vel.y < 0 ? ['jump' as const] : [])] : [];
        continue;
      }
      if (this.incoming()) { for (let k = 0; k < 16; k++) yield [dir, 'jump']; continue; }
      const out = this.clinch();
      if (out) { yield [out]; continue; } // just hit and still touching him: a cut would cost the protection
      const away = this.blastAway();
      if (away && adx > 90) { yield [away]; continue; }
      if (adx > 185) { yield [dir]; continue; }
      if (adx > 66) { // dash in, cut
        yield [dir, 'dash'];
        yield [dir, 'dash'];
        for (let k = 0; k < 14 && Math.abs(e.cx - p.cx) > 150 && p.move === 'dash'; k++) yield [dir, 'dash'];
        yield* this.strike([dir, 'dash']);
        continue;
      }
      if (Math.sign(dx) !== p.facing) { yield [dir]; continue; }
      yield* this.strike([]);
    }
  }

  // ------------------------------------------------------------------ wire, walls, ceilings

  /** V until she hangs on what it hit. */
  *wire(dir: 'left' | 'right' | 'up'): Play {
    const p = this.p, t = this.w.thread;
    for (let tries = 0; tries < 3; tries++) {
      yield [dir, 'wire'];
      yield [dir];
      for (let i = 0; i < 80 && t.active; i++) yield dir === 'up' ? ['up'] : [];
      if (t.lastResult === 'enemy') { yield* this.until(() => p.grounded || isWallMove(p.move), [], 200); return; }
      if (isWallMove(p.move) || isCeilingMove(p.move)) return;
      yield* this.until(() => t.ready, [], 60);
    }
    throw new Error(`wire ${dir} found nothing at ${this.x.toFixed(1)}, ${this.row.toFixed(1)} (${t.lastResult}, ${t.lastAbort}, ${p.move})`);
  }

  /** On a wall: up or down until the feet are at this row. */
  *climb(row: number): Play {
    const p = this.p;
    for (let i = 0; i < 600 && isWallMove(p.move) && Math.abs(p.feetY - T(row)) > 3; i++) yield [p.feetY > T(row) ? 'up' : 'down'];
    yield [];
  }

  /** On a wall: up over its top. */
  *mount(): Play { const p = this.p; yield* this.until(() => p.grounded, ['up'], 500); }

  /** On a wall: down until she stands or the wall ends (then let go of what is left). */
  *down(): Play {
    const p = this.p;
    for (let i = 0; i < 600 && !p.grounded; i++) {
      if (isCeilingMove(p.move)) { yield ['down']; yield []; continue; }
      yield isWallMove(p.move) ? ['down'] : [];
    }
  }

  /** Under a ceiling: to tile x, then let go. */
  *crawl(x: number, drop = true): Play {
    const p = this.p;
    for (let i = 0; i < 600 && isCeilingMove(p.move) && Math.abs(p.cx - T(x)) > 4; i++) yield this.toward(x);
    yield [];
    if (!drop) return;
    yield ['down'];
    yield* this.until(() => p.grounded || p.swimming, [], 200);
  }

  // ------------------------------------------------------------------ water

  /** Swims to a point (tiles, body centre). */
  *swim(x: number, y: number, o: { near?: number; max?: number; dash?: boolean } = {}): Play {
    const p = this.p, near = o.near ?? 10;
    for (let i = 0; i < (o.max ?? 900); i++) {
      const dx = T(x) - p.cx, dy = T(y) - p.cy;
      if (Math.abs(dx) <= near && Math.abs(dy) <= near) return;
      const e = this.fights ? this.foe(Math.sign(dx) || 1, 60) : null;
      if (e && i % 14 === 0) { yield ['attack']; continue; }
      const keys: Keys = Math.abs(dx) > 5 ? [dx > 0 ? 'right' : 'left'] : [];
      if (dy < -5) keys.push('jump'); else if (dy > 5) keys.push('down');
      if (o.dash && Math.abs(dx) > 90 && i % 44 === 0) keys.push('dash');
      yield keys;
    }
    throw new Error(`swim(${x}, ${y}) stuck at ${this.x.toFixed(1)}, ${(p.cy / TILE).toFixed(1)}`);
  }

  /** Floating at the surface: jump out toward tile x and stand there. */
  *climbOut(x: number): Play {
    const p = this.p;
    for (let k = 0; k < 6; k++) {
      yield* this.until(() => !p.submerged || !p.swimming, ['jump'], 300);
      yield* this.wait(6);
      yield* this.jump(x, 30);
      for (let i = 0; i < 200 && (isWallMove(p.move) || p.move === 'corner'); i++) yield ['up'];
      if (p.grounded && !p.swimming) return;
    }
    throw new Error(`cannot get out of the water at ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }

  // ------------------------------------------------------------------ the stage, checkpoint to checkpoint

  /** What she does from this checkpoint to the next one (`null` = the start of the stage). */
  *leg(from: string | null): Play {
    yield* this.until(() => this.p.grounded || this.p.swimming, [], 300); // a checkpoint can be touched in the air
    const legs: Record<string, () => Play> = {
      start: () => this.go(138),
      gate: () => this.legYard(),
      yard: () => this.legUnload(),
      unload: () => this.legPassage(),
      wire: () => this.legWire(),
      crane: () => this.legCrane(),
      craneMid: () => this.legTower(),
      craneLate: () => this.legField(),
      craneEnd: () => this.legSea(),
      waterIn: () => this.legWater(),
      waterMid: () => this.legWreck(),
      waterEnd: () => this.legBoom(),
      deck: () => this.legShip(),
      hold: () => this.legCells(),
      control: () => this.go(1617),
      bossGate: () => this.go(1617),
    };
    yield* (legs[from ?? 'start'] ?? legs.start)();
  }

  // ------------------------------------------------------------------ the hidden places (AT 파츠 명세 32–40)

  /** From a spot near its entrance to the item and out again, with what she can do anyway. */
  *hidden(item: string): Play {
    const p = this.p;
    yield* this.until(() => p.grounded || p.swimming, [], 300);
    switch (item) {
      case 'deflector':
        yield* this.sink(272.4);
        yield* this.go(309);
        yield* this.go(272);
        yield* this.jump(270);
        yield* this.climb(99.5);
        yield* this.jump(275);
        yield* this.shaft(276, 95);
        break;
      case 'reverse':
        yield* this.go(496.5);
        yield ['right', 'jump'];
        for (let i = 0; i < 40 && p.vel.y < -60; i++) yield ['jump'];
        yield* this.wire('right');
        yield* this.down();
        yield* this.go(505);
        yield* this.leap(494);
        break;
      case 'refresh': {
        yield* this.sink(888.3);
        yield* this.wire('right');
        yield* this.mount();
        yield* this.go(918.6);
        yield* this.wire('up');
        yield* this.crawl(920.3, false);
        yield ['down'];
        yield* this.wait(6, ['right']);
        for (let i = 0; i < 12; i++) yield ['right', 'dash'];
        yield* this.until(() => p.grounded || isWallMove(p.move), ['right'], 100);
        if (isWallMove(p.move)) yield* this.mount();
        yield* this.go(926.3);
        yield* this.wire('right');
        yield* this.climb(66);
        yield* this.wire('left');
        yield* this.down();
        yield* this.throwLever('levRef', 931.8);
        yield* this.go(931.3);
        yield* this.go(915);
        yield* this.dropAt2(911.6, 77);
        yield* this.climb(77.4);
        yield* this.wire('left');
        yield* this.mount();
        break;
      }
      case 'release': {
        const c = this.solids.container('fall7')!;
        yield* this.until(() => c.phase === 'rest', [], 900);
        yield* this.jump(988, 26);
        yield* this.mount();
        yield* this.go(984);
        yield* this.until(() => c.phase !== 'rest' && c.phase !== 'lift', [], 400);
        yield* this.leap(996);
        yield* this.go(1000);
        yield* this.go(994);
        yield* this.go(990);
        break;
      }
      case 'gill':
        yield* this.swim(1114, 147.5);
        yield* this.swim(1147, 147.5);
        yield* this.swim(1151, 143.2);
        yield* this.wait(90);
        yield* this.swim(1153, 147.5);
        yield* this.swim(1183, 147.5);
        yield* this.swim(1186.5, 149.4);
        yield* this.swim(1185, 143.2);
        yield* this.wait(90);
        yield* this.swim(1181, 147.5);
        yield* this.swim(1153, 147.5);
        yield* this.swim(1151, 143.2);
        yield* this.wait(90);
        yield* this.swim(1148, 147.5);
        yield* this.swim(1114, 147.5);
        yield* this.swim(1108, 108);
        break;
      case 'ricochet':
        yield* this.sink(1402);
        yield* this.dropAt(1386);
        yield* this.go(1363);
        yield* this.go(1386);
        yield* this.shaft(1390, 132);
        yield* this.go(1402);
        yield* this.shaft(1406, 123);
        break;
      case 'repeater':
        yield* this.go(1465);
        yield* this.go(1467);
        yield ['right', 'jump'];
        for (let i = 0; i < 40 && p.vel.y < -60; i++) yield ['jump'];
        yield* this.wire('right');
        yield* this.mount();
        yield* this.go(1496.5);
        for (const [x, floor] of [[1510, 70], [1526, 68], [1542, 70]]) {
          for (let k = 0; k < 5 && this.row > floor + 0.5 || this.x < x - 4; k++) {
            if (k > 9) throw new Error(`no way to the post at ${x}`);
            yield* this.leap(x);
            if (isWallMove(p.move)) yield* this.mount();
          }
          for (const e of this.w.enemies) if (!e.down && Math.abs(e.cx - p.cx) < T(6)) yield* this.fight(e);
        }
        yield* this.until(() => this.w.gimmicks.door('guardDoor')!.open, [], 200);
        yield* this.go(1556);
        yield* this.go(1545);
        break;
      case 'core_cheonhang':
        yield* this.swim(1463, 135.2);
        yield* this.swim(1472, 135.2);
        yield* this.swim(1476.5, 137);
        yield* this.swim(1475.2, 160.5, { near: 8 });
        yield* this.wire('right');
        yield* this.mount();
        yield* this.swim(1503, 161);
        yield* this.wire('up');
        yield* this.until(() => !isCeilingMove(p.move) && p.move !== 'corner' && this.row < 146, ['right', 'up'], 400);
        yield* this.swim(1507.5, 138.3);
        yield* this.climbOut(1511);
        yield* this.go(1523);
        yield* this.go(1508.5);
        yield* this.until(() => p.swimming, ['left'], 100);
        yield* this.swim(1507.6, 150);
        yield* this.swim(1502, 154.5, { near: 6 });
        yield* this.until(() => this.x < 1497.9, ['left'], 200);
        yield* this.until(() => this.row > 163, ['down'], 300);
        yield* this.swim(1476, 160.5, { dash: true });
        yield* this.swim(1476.5, 136);
        yield* this.swim(1464, 135);
        yield* this.swim(1464, 126);
        break;
    }
  }

  /** Down through a grate. */
  private *sink(x: number): Play {
    const p = this.p, row = this.row;
    for (let i = 0; i < 300 && Math.abs(p.cx - T(x)) > 4; i++) yield this.toward(x);
    yield ['down'];
    yield ['down', 'jump'];
    yield* this.until(() => p.grounded && this.row > row + 2, [], 300);
    yield* this.wait(4);
  }

  /** Up a shaft by its wall towards tile x, out at the top. */
  private *shaft(x: number, row: number): Play {
    const p = this.p, k: Action = T(x) > p.cx ? 'right' : 'left';
    for (let n = 0; n < 40 && !(p.grounded && this.row <= row + 1.5); n++) {
      if (isWallMove(p.move)) { yield* this.until(() => !isWallMove(p.move), ['up'], 400); continue; }
      if (p.move === 'corner') { yield []; continue; }
      if (p.grounded) { yield* this.jump(x, 26); continue; }
      yield [k];
    }
    if (this.row > row + 1.5) throw new Error(`no way up at ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }

  /** Off an edge down a shaft, holding on to its wall at this row. */
  private *dropAt2(x: number, row: number): Play {
    const p = this.p;
    yield* this.until(() => !p.grounded, this.toward(x), 200);
    for (let i = 0; i < 300 && this.row < row && !p.grounded; i++) yield isWallMove(p.move) ? ['down'] : this.row < row - 4 ? this.toward(x) : ['right'];
  }

  /** Walks off an edge and lets herself fall straight down at tile x. */
  private *dropAt(x: number): Play {
    const p = this.p;
    for (let i = 0; i < 400 && (p.grounded ? Math.abs(p.cx - T(x)) > 4 : true); i++) {
      if (!p.grounded && i > 0 && Math.abs(p.cx - T(x)) <= 4) break;
      yield this.toward(x);
    }
    yield* this.until(() => p.grounded || p.swimming, [], 400);
  }

  private *legYard(): Play {
    yield* this.go(196);
    yield* this.dropAt(201);                              // the lower way, through the open container
    yield* this.go(230.6);
    // the hanging container: a jump over the pit onto its side, up, and on to the last stack
    yield* this.jump(238.5);
    if (!isWallMove(this.p.move)) throw new Error(`no hold on the hanging container (${this.x.toFixed(1)}, ${this.row.toFixed(1)})`);
    yield* this.mount();
    yield* this.go(246.5);
    yield* this.jump(256);
    yield* this.go(279);
  }

  /** Under a cycling container only right after it has gone up. */
  private *pass(id: string, x: number): Play {
    const c = this.solids.container(id)!;
    yield* this.until(() => c.phase === 'lift' && c.k > 0.75, [], 900);
    yield* this.go(x);
  }

  private *legUnload(): Play {
    yield* this.go(281.5);
    yield* this.pass('fall1', 297);
    yield* this.pass('fall2', 313);
    yield* this.pass('fall3', 328.5);
    yield* this.go(330.2);
    const c = this.solids.container('step1')!;
    for (let i = 0; i < 40 && c.phase === 'hang'; i++) { yield ['right']; yield ['attack']; yield* this.wait(22); }
    yield* this.until(() => c.phase === 'stay', [], 400);
    yield* this.go(341);
    yield* this.jump(349);
    // the dock: two moving loads over the spikes
    yield* this.go(356.8);
    const a = this.solids.block('cargo1')!, b = this.solids.block('cargo2')!;
    yield* this.until(() => a.still && a.solid.x < T(361), [], 900);
    yield* this.jump(364);
    yield* this.until(() => a.still && a.solid.x > T(371), [], 900);
    yield* this.go(379);
    yield* this.until(() => !b.still && b.solid.y < T(80) && b.solid.y > b.prevY, [], 900);
    yield* this.jump(386);
    yield* this.go(387.4);
    yield* this.until(() => b.solid.y < T(80), [], 900);
    yield* this.leap(400);
    yield* this.go(406);
  }

  private *legPassage(): Play {
    yield* this.go(420);
    yield* this.dropAt(423.5);
    yield* this.until(() => this.w.abilities.wire, [], 3000); // the story takes over here
  }

  private *legWire(): Play {
    yield* this.wire('right');
    yield* this.mount();
    yield* this.go(456);
    yield* this.wire('up');
    yield* this.crawl(466.5);
    yield* this.go(485.4);
    // wall to wall
    yield* this.jump(490);
    yield* this.climb(63.4);
    yield* this.wire('left');
    yield* this.climb(44.8);
    yield* this.wire('right');
    yield* this.mount();
    yield* this.go(496.8);
    yield* this.wire('right');
    if (isWallMove(this.p.move)) yield* this.mount();
    yield* this.go(528.5);
  }

  private *legCrane(): Play {
    yield* this.dropAt(535.4);
    yield* this.wire('right');
    yield* this.mount();
    yield* this.go(564.5);
    yield* this.dropAt(567.4);
    yield* this.wire('right');
    yield* this.mount();
    yield* this.go(603);
    const r = this.solids.block('ride1')!;
    yield* this.until(() => r.still && r.solid.x < T(601), [], 1200);
    yield* this.wire('up');
    yield* this.until(() => r.still && r.solid.x > T(652), [], 900);
    yield* this.crawl(658);
    yield* this.go(669.5);
  }

  private *legTower(): Play {
    const p = this.p;
    yield* this.go(672.5);
    yield* this.dropAt(675.2);
    yield* this.wire('right');
    yield* this.down();
    yield* this.wire('left');
    yield* this.climb(74.2);
    yield* this.wire('right');
    yield* this.down();
    yield* this.go(710);
    yield* this.wire('up');
    yield* this.crawl(719);
    yield* this.go(735);
    yield* this.wire('up');
    yield* this.wire('right');
    yield* this.down();
    yield* this.go(760.5);
    yield* this.dropAt(763.3);
    const l = this.solids.block('lift2')!;
    yield* this.until(() => !l.still && l.solid.y > l.prevY && l.solid.y > T(65), [], 900);
    yield* this.until(() => l.still, [], 200);
    yield* this.wire('right');
    yield* this.until(() => l.still && l.solid.y < T(46), [], 900);
    yield* this.mount();
    yield* this.go(808);
    // the lane of falling containers: hang from the lit beams while the next one comes down
    const c = (id: string) => this.solids.container(id)!;
    const gone = (id: string) => (): boolean => c(id).phase === 'lift' && c(id).k > 0.95;
    yield* this.until(gone('fall4'), [], 900);
    yield* this.go(818.6);
    yield* this.airHang(823);
    yield* this.crawl(824.6, false);
    yield* this.until(gone('fall5'), [], 900);
    yield ['right', 'down'];
    yield* this.go(834.6);
    yield* this.airHang(839);
    yield* this.crawl(840.6, false);
    yield* this.until(gone('fall6'), [], 900);
    yield ['right', 'down'];
    yield* this.go(857.4);
    yield* this.wire('up');
    yield* this.crawl(861.5, false);
    yield* this.wire('right');
    yield* this.down();
    yield* this.go(892.5);
  }

  /** Jumps and fires the wire straight up when she is under tile x. */
  private *airHang(x: number): Play {
    const p = this.p;
    yield [...this.toward(x), 'jump'];
    for (let i = 0; i < 40 && (Math.abs(p.cx - T(x)) > 14 || p.vel.y < -420); i++) yield [...this.toward(x), 'jump'];
    yield* this.wire('up');
  }

  private *legField(): Play {
    const p = this.p, a = this.solids.block('ride2')!, b = this.solids.block('ride3')!;
    yield* this.go(901);
    yield* this.until(() => a.still && a.solid.x < T(895), [], 1200);
    yield* this.wire('up');
    yield* this.until(() => a.solid.x > T(915) && b.solid.x - p.cx < T(24) && b.solid.x - p.cx > T(5), [], 1500);
    yield* this.wire('right');
    yield* this.until(() => b.still && b.solid.x > T(959), [], 900);
    yield* this.down();
    const c = this.solids.container('fall7')!;
    yield* this.go(974.8);
    yield* this.until(() => c.phase === 'lift' && c.k > 0.65, [], 900);
    yield* this.go(998.5);
  }

  private *legSea(): Play {
    yield* this.go(1002);
    yield* this.dropAt(1015);
    yield* this.go(1031.5);
  }

  private lever(id: string) { return this.w.gimmicks.levers.list.find((q) => q.spec.id === id)!; }

  /** Throws a control device beside her (walks up to it first). */
  private *throwLever(id: string, x: number): Play {
    const p = this.p, l = this.lever(id);
    if (!p.swimming) yield* this.go(x);
    const face: Action = l.spec.x > p.cx ? 'right' : 'left';
    for (let i = 0; i < 40 && !l.on; i++) { yield [face]; yield ['attack']; yield* this.wait(24); }
    if (!l.on) throw new Error(`lever ${id} out of reach at ${this.x.toFixed(1)}, ${this.row.toFixed(1)}`);
  }

  /** From one side of a hanging stub to the other, under it. */
  private *around(dir: 'left' | 'right'): Play {
    const p = this.p;
    yield* this.until(() => isCeilingMove(p.move) || !isWallMove(p.move) && p.move !== 'corner', ['down'], 300);
    yield* this.until(() => isWallMove(p.move) || !isCeilingMove(p.move) && p.move !== 'corner', [dir], 300);
    yield* this.wait(8, ['up']);
  }

  private *legWater(): Play {
    const p = this.p;
    yield* this.go(1036.5);
    yield* this.dropAt(1041);
    yield* this.swim(1047, 108);
    yield* this.swim(1070, 117);
    yield* this.swim(1101, 117, { dash: true });
    for (let k = 0; k < 6 && !this.lever('levSluice').on; k++) { // a shot can knock her back into the water
      if (p.swimming) { yield* this.swim(1113, 108); yield* this.climbOut(1118.5); }
      yield* this.go(1125.4, { splash: true });
      if (!p.swimming) yield* this.throwLever('levSluice', 1125.4);
    }
    yield* this.go(1117.5, { splash: true });
    if (!p.swimming) yield* this.dropAt(1113);
    yield* this.swim(1113, 112);
    yield* this.swim(1127, 129.6);
    yield* this.wire('right');
    yield* this.around('right');
    yield* this.wire('right');
    yield* this.around('right');
    yield* this.wire('right');
    yield* this.around('right');
    yield* this.swim(1212, 127);
    yield* this.swim(1218.5, 125.5);
    yield* this.climbOut(1213);
    yield* this.go(1205);
  }

  private *legWreck(): Play {
    const p = this.p;
    yield* this.go(1214.5);
    yield* this.dropAt(1218);
    yield* this.swim(1219, 131.8, { near: 6 });
    yield* this.wire('right');
    yield* this.mount();
    yield* this.swim(1252, 132);
    yield* this.wire('up');
    yield* this.until(() => p.grounded && this.row < 107, ['right', 'up'], 400);
    yield* this.climbOut(1260.5);
    yield* this.go(1262);
    yield* this.dropAt(1268);
    yield* this.swim(1289.5, 105);
    yield* this.climbOut(1293.4);
    yield* this.throwLever('levDrain', 1294);
    yield* this.until(() => this.w.gimmicks.water.bodies.every((b) => b.level === b.target), [], 600);
    yield* this.go(1292.6);
    yield* this.dropAt(1289.5);
    yield* this.go(1316);
    yield* this.lift(1319, 96.5);
    yield* this.go(1326.5);
  }

  /** Waits for a lift at tile x, steps on, rides it up to `row`. */
  private *lift(x: number, row: number): Play {
    const l = this.w.gimmicks.platforms.find((q) => Math.abs(q.spec.path[0].x - T(x)) < 8)!;
    yield* this.until(() => l.solid.y > l.spec.path[0].y - 3 && l.wait > 0.6, [], 1200);
    yield* this.go(x);
    yield* this.until(() => this.row <= row, [], 1200);
  }

  private *legBoom(): Play {
    yield* this.go(1331.5);
    yield* this.wire('up');
    yield* this.crawl(1350.5);
    yield* this.go(1356.5);
  }

  private *legShip(): Play {
    const c = this.solids.block('cargo3')!;
    yield* this.go(1404.6);
    yield* this.until(() => c.still && c.solid.x < T(1410), [], 900);
    yield* this.jump(1413);
    yield* this.until(() => c.still && c.solid.x > T(1418), [], 900);
    yield* this.go(1425.6);
    yield* this.jump(1433);
    yield* this.go(1479);
    yield* this.dropAt(1484);
    yield* this.go(1374);
    yield* this.dropAt(1369);
    yield* this.go(1373);
    yield* this.until(() => this.p.grounded);
    yield* this.go(1422.5);
    yield* this.dropAt(1426.3);
    yield* this.wire('right');
    yield* this.mount();
    yield* this.go(1460.5);
    yield* this.dropAt(1464.5);
    yield* this.swim(1464.5, 131);
    yield* this.swim(1433, 135);
    yield* this.throwLever('levHold', 1431.5);
    yield* this.swim(1464, 132);
    yield* this.climbOut(1469.5);
    yield* this.go(1471.5);
  }

  private *legCells(): Play {
    yield* this.go(1564);
    yield* this.lift(1568, 100.5);
    yield* this.go(1580.5);
  }

  // ------------------------------------------------------------------ the optional ways (from near their entrance)

  /** Hidden container under the third stack (from the lane at tile 201, on the ground). */
  *sideYard(): Play { yield* this.go(183); yield* this.go(201); }

  /** Over the high stack: up the crane container and down onto the yard (from the lane at tile 201). */
  *upperYard(): Play {
    yield* this.go(196.5);
    yield* this.jump(206);                                 // onto the face of the high stack
    yield* this.mount();
    yield* this.go(221);
    yield* this.leap(233);
    yield* this.go(240.5);
    yield* this.leap(256);
    yield* this.until(() => this.p.grounded, [], 300);
  }

  /** The sunken container in the pool (from the pool's floor, left of it). */
  *sidePool(): Play {
    yield* this.swim(1047, 120);
    yield* this.swim(1064, 121.3);
    yield* this.swim(1047, 120);
    yield* this.swim(1047, 104);
  }

  /** The emergency door back to the first pool (from the left ledge of the hub). */
  *sideShort(): Play {
    yield* this.throwLever('levShort', 1084.4);
    yield* this.until(() => this.w.gimmicks.door('shortDoor')!.k >= 1, [], 200);
    yield* this.go(1075);
  }

  /** Against the current to the hidden air pocket under the tunnel (from the bottom of the hub). */
  *sidePocket(): Play {
    yield* this.swim(1100, 134.3, { near: 5 });
    yield* this.wire('left');
    yield* this.mount();
    yield* this.go(1071.6);
    yield* this.wait(30);
    yield* this.swim(1101, 133);
  }
}
