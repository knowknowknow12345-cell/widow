import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { Enemy } from '../enemies/Enemy';
import { FURNACE as D, LAVA, SCRAP } from '../enemies/FurnaceData';
import { furnaceState, layFurnace, overheatFurnace, resetFurnace, startFurnace, tickFurnaceClip, type FurnaceState } from '../enemies/FurnaceAI';
import { overlaps, type AABB, type Solid } from '../physics/Collision';
import type { FurnaceRoomSpec } from './GimmickData';

/** 'open': before the fight · 'fight': IGNITION · 'shift': change of phase · 'overheat': OVERHEAT · 'calm': she is beaten. */
export type FurnaceStage = 'open' | 'fight' | 'shift' | 'overheat' | 'calm';
/** A blade of lava on its way (x, y = its middle). `n`: which swing it came from, even = downwards. */
export interface LavaBlade { x: number; prevX: number; y: number; dir: 1 | -1; speed: number; t: number; hit: boolean; n: number }
/** A piece of scrap over one of the walls: `wait` seconds of warning, then it falls. */
export interface ScrapPiece { x: number; y: number; prevY: number; vy: number; wait: number; t: number; side: 1 | -1; look: number }
/** Glowing dents where the hammer stuck in the wall, scars of what fell: picture only. */
export interface Scorch { x: number; y: number; wall: boolean; t: number }

/**
 * The room of the STAGE 03 boss (명세 11, 14–18, 27): what flies, burns and shuts in it, in one place, so that one `reset`
 * puts all of it back. FurnaceAI decides what happens; this moves it and hurts her with it. DOM-free.
 */
export class FurnaceRoom {
  stage: FurnaceStage = 'open';
  /** Seconds in this stage. */
  t = 0;
  readonly x0: number; readonly x1: number; readonly ceil: number; readonly floor: number;
  /** The gate as a wall of the fight: held on to and wired to like the other one. */
  readonly seal: Solid;
  blades: LavaBlade[] = [];
  scrap: ScrapPiece[] = [];
  scorches: Scorch[] = [];
  /** Picture: how much of her is still in the dark behind the pillar (1 = a shape only); the limiter of the hammer is off. */
  veil = 0;
  torn = false;
  /** Glow of the great furnace behind her (picture): follows the heat of the moment. */
  heat = 0.35;
  /** She is moved by a scene: no input. */
  hold = false;
  locked = false;
  scene = false;
  /** Beaten / dead for good (also from a save). */
  beaten = false;
  dead = false;
  /** Story layer: the change of phase has begun (it calls `overheat`), and she is beaten. */
  onShift: (() => void) | null = null;
  onBeaten: (() => void) | null = null;
  /** Shots of the spiral fired since the fight began (tests). */
  shots = 0;
  private seed = 37;

  constructor(private w: GameWorld, readonly spec: FurnaceRoomSpec, private setDoor: (id: string, open: boolean) => void) {
    const r = spec.rect;
    this.x0 = r.x; this.x1 = r.x + r.w; this.ceil = r.y; this.floor = r.y + r.h;
    this.seal = { id: 965000, ...spec.seal, disabled: true };
    w.collision.dynamic.push(this.seal);
    this.reset();
  }

  get boss(): Enemy | null { return this.w.enemyMgr.list.find((e) => e.def.kind === 'furnace') ?? null; }
  get brain(): FurnaceState | null { const e = this.boss; return e && furnaceState(e); }
  get cx(): number { return (this.x0 + this.x1) / 2; }
  contains(x: number, y: number): boolean { return x > this.x0 && x < this.x1 && y > this.ceil && y < this.floor; }
  /** Repeatable, but not the same in every round. */
  rand(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  // ------------------------------------------------------------------ course of the fight

  /** Everything as it was before the fight (or, once she is beaten, as it was after it). */
  reset(): void {
    const e = this.boss;
    this.sweep();
    this.scorches = [];
    this.hold = this.locked = this.scene = false;
    this.t = 0;
    this.heat = 0.35;
    this.veil = 0;
    this.torn = this.beaten;
    this.seed = (this.seed % 9973) + 37;
    this.seal.disabled = true;
    if (this.beaten) { this.stage = 'calm'; this.t = 99; if (e) layFurnace(e, this); this.setDoor(this.spec.door, true); return; }
    this.stage = 'open';
    if (e) { e.reset(this.w.tuning.enemySizeScale); resetFurnace(e); e.onDefeat = () => this.defeated(); }
    this.setDoor(this.spec.door, false);
  }

  /** Nothing of hers stays in the air or on the floor. */
  private sweep(): void { this.blades = []; this.scrap = []; this.w.combatSys?.clearKind('lava'); }

  /** Behind her: the gate shuts and is a wall from now on. */
  shut(): void {
    this.locked = true;
    this.setDoor(this.spec.door, false);
    if (!overlaps(this.seal, this.w.player.box)) this.seal.disabled = false;
  }

  startFight(): void {
    const e = this.boss;
    if (!e || this.beaten || this.stage !== 'open') return;
    this.shut();
    this.stage = 'fight';
    this.t = 0;
    startFurnace(e);
  }

  /** Half her HP (FurnaceAI): the running pattern is over, and Widow is out of reach of everything. */
  beginShift(): void {
    const w = this.w;
    this.stage = 'shift';
    this.t = 0;
    this.sweep();
    w.player.sceneSafe = true;
    this.hold = true;
    w.sounds.push('furnaceDrop');
    w.events.push({ type: 'bossPhase', phase: 2 });
    this.onShift?.();
  }

  /** The second phase begins, from wherever the two stand. */
  overheat(): void {
    const e = this.boss, w = this.w;
    if (!e || this.stage !== 'shift') return;
    this.stage = 'overheat';
    this.t = 0;
    this.hold = false;
    this.torn = true;
    w.player.sceneSafe = false;
    overheatFurnace(e);
  }

  /** In the very tick she goes down: nothing of hers can hurt Widow any more (명세 20.1). */
  private defeated(): void {
    const w = this.w, e = this.boss;
    this.stage = 'calm';
    this.t = 0;
    this.beaten = true;
    this.hold = false;
    this.sweep();
    w.combatSys.clear();
    w.player.sceneSafe = true;
    if (e) { e.vel.set(0, 0); e.noContact = true; }
    w.sounds.push('furnaceDrop');
    this.onBeaten?.();
  }

  /** Dead: the way out is open. */
  finish(): void {
    this.dead = true;
    this.scene = this.locked = false;
    this.seal.disabled = true;
    this.setDoor(this.spec.door, true);
  }

  // ------------------------------------------------------------------ what her blows leave

  /** The wall she ran into throws out molten metal: the first `n` of a fixed fan, each a little different every time. */
  burst(dir: 1 | -1, y: number, n: number): void {
    const w = this.w, e = this.boss!, x = dir > 0 ? this.x1 - 9 : this.x0 + 9;
    for (const [vx, vy] of LAVA.fan.slice(0, n)) {
      const q = 1 + (this.rand() * 2 - 1) * LAVA.spread, pr = w.combatSys.spawnEnemyProjectile(e, 'lava', x, y, -dir * vx * q, vy * q, D.damage.lava, LAVA.radius, LAVA.life);
      pr.gravity = LAVA.gravity;
    }
    this.scorches.push({ x: dir > 0 ? this.x1 : this.x0, y, wall: true, t: 0 });
    this.heat = 1;
    w.sounds.push('furnaceBlast');
    w.camera.shake(6 * w.tuning.shakeScale, 18);
    w.fx.ring(x, y, 80, 0.35, '#ffb03a');
    w.fx.burst(x, y, 26, '#ff7a1e', 330, 0.6, 520, 3);
    w.fx.burst(x, y, 12, '#fff4d0', 240, 0.35, 300, 2);
  }

  /** One swing, one blade: from the hammer to the far wall, at the height it was let go. */
  slash(x: number, y: number, dir: 1 | -1, speed: number, n: number): void {
    const w = this.w, half = D.barrage.blade.w / 2, at = Math.max(this.x0 + 8, Math.min(this.x1 - 8, x));
    this.blades.push({ x: at - dir * half * 0.4, prevX: at - dir * half * 0.4, y, dir, speed, t: 0, hit: false, n });
    this.heat = Math.min(1, this.heat + 0.25);
    w.sounds.push('furnaceSlash');
    w.camera.shake(1.6 * w.tuning.shakeScale, 6);
    w.fx.burst(at, y, 14, '#ffb03a', 260, 0.35, 260, 2);
    w.fx.burst(at, y, 6, '#fff4d0', 200, 0.22, 0, 1);
  }

  /** The hammer itself has hit her: the blade of the same swing does not hit her too. */
  spare(): void { const v = this.blades[this.blades.length - 1]; if (v) v.hit = true; }

  /** What a blade covers now, with the way it has made in this tick. */
  bladeRect(v: LavaBlade): AABB {
    const B = D.barrage.blade, a = Math.min(v.prevX, v.x) - B.w / 2, b = Math.max(v.prevX, v.x) + B.w / 2;
    return { x: a, y: v.y - B.h / 2, w: b - a, h: B.h };
  }

  /** The spinning hammer strikes the wall: iron on iron, and what hangs over that wall comes loose. */
  crash(dir: 1 | -1, y: number): void {
    const w = this.w, x = dir > 0 ? this.x1 : this.x0, S = SCRAP;
    w.sounds.push('furnaceClang', 'furnaceScrape');
    w.camera.shake(5.5 * w.tuning.shakeScale, 14);
    w.fx.burst(x - dir * 4, y, 22, '#ffd48a', 320, 0.4, 420, 2);
    w.fx.burst(x - dir * 4, y, 8, '#ffffff', 240, 0.2, 0, 1);
    this.scorches.push({ x, y, wall: true, t: 0 });
    if (this.scorches.length > 14) this.scorches.shift();
    const turn = Math.floor(this.rand() * 4);
    for (const [i, off] of S.x.entries()) {
      const at = x - dir * (off + (this.rand() - 0.5) * 6);
      this.scrap.push({ x: at, y: this.ceil + 6, prevY: this.ceil + 6, vy: S.vy, wait: S.warn + ((i * 3 + turn) % 4) * S.apart, t: 0, side: dir, look: Math.floor(this.rand() * 4) });
    }
  }

  /** Straight on in the direction the hammer has now; `late`: it left so many seconds ago. */
  shoot(e: Enemy, angle: number, late = 0): void {
    const C = D.clock, w = this.w, dx = Math.cos(angle), dy = Math.sin(angle), x = e.cx, y = e.feetY - C.body, far = C.muzzle + C.speed * late;
    this.shots++;
    w.combatSys.spawnEnemyProjectile(e, 'lava', x + dx * far, y + dy * far, dx * C.speed, dy * C.speed, D.damage.shot, C.radius, C.life);
    w.fx.burst(x + dx * C.muzzle, y + dy * C.muzzle, 2, this.shots % 3 ? '#ff9a3c' : '#fff0b8', 150, 0.24, 120, this.shots % 2 ? 1 : 2);
    this.heat = Math.min(1, this.heat + 0.05);
  }

  steam(e: Enemy): void {
    const f = this.w.fx;
    f.particles.push({ x: e.cx + e.facing * (26 + f.rand() * 20), y: e.feetY - 14, vx: (f.rand() - 0.5) * 40, vy: -70 - f.rand() * 50, life: 0.7, maxLife: 0.7, color: f.rand() < 0.5 ? '#d8ccc4' : '#a89c96', size: 2 + Math.round(f.rand() * 2), gravity: -30 });
  }

  // ------------------------------------------------------------------ tick

  preUpdate(): void {
    this.t += FIXED_DT;
    const base = this.stage === 'overheat' ? 0.62 : this.stage === 'shift' ? 0.5 : this.stage === 'calm' ? 0.2 : 0.35;
    this.heat += (base - this.heat) * 0.03;
    if (this.locked && this.seal.disabled && !overlaps(this.seal, this.w.player.box)) this.seal.disabled = false;
    if (this.hold) this.w.player.sceneSafe = true;
  }

  postUpdate(): void {
    const e = this.boss, w = this.w, p = w.player, dt = FIXED_DT;
    if (e) tickFurnaceClip(e, FIXED_DT);
    for (const s of this.scorches) s.t += FIXED_DT;
    for (const v of this.blades) {
      v.prevX = v.x;
      v.t += dt;
      v.x += v.dir * v.speed * dt;
      if (!v.hit && !p.dead && overlaps(this.bladeRect(v), p.box) && w.combatSys.hurtPlayer(D.damage.blade, v.x - v.dir * 40, { knockbackX: 170, knockbackY: -200 }) !== 'ignored') v.hit = true;
      const tip = v.x + v.dir * (D.barrage.blade.w / 2);
      if (tip > this.x1 || tip < this.x0) { // it breaks on the wall
        const x = v.dir > 0 ? this.x1 - 3 : this.x0 + 3;
        for (const [c, n, sp] of [['#ff7a1e', 16, 240], ['#ffc23a', 10, 190], ['#fff6d0', 5, 130]] as const) w.fx.burst(x, v.y, n, c, sp, 0.45, 460, c === '#fff6d0' ? 1 : 2);
        w.sounds.push('furnaceSplash');
      }
    }
    if (this.blades.length) this.blades = this.blades.filter((v) => v.x + v.dir * (D.barrage.blade.w / 2) <= this.x1 && v.x + v.dir * (D.barrage.blade.w / 2) >= this.x0);
    if (this.scrap.length) this.fall(dt);
  }

  /** Warning, fall, and to pieces on the floor. A piece hurts from `arm` seconds after it has let go. */
  private fall(dt: number): void {
    const S = SCRAP, w = this.w, p = w.player;
    for (const q of this.scrap) {
      q.prevY = q.y;
      if (q.wait > 0) {
        if (Math.floor(q.wait * 20) !== Math.floor((q.wait - dt) * 20)) w.fx.burst(q.x + (this.rand() - 0.5) * 16, this.ceil + 4, 1, this.rand() < 0.5 ? '#ffb057' : '#8f97a6', 40, 0.7, 620, this.rand() < 0.4 ? 2 : 1);
        if ((q.wait -= dt) <= 0) w.sounds.push('scrapLoose');
        continue;
      }
      q.t += dt;
      q.vy += S.gravity * dt;
      q.y += q.vy * dt;
      const top = Math.min(q.prevY, q.y) - S.h / 2;
      if (q.t >= S.arm && !p.dead && overlaps({ x: q.x - S.w / 2, y: top, w: S.w, h: Math.max(q.prevY, q.y) + S.h / 2 - top }, p.box)) w.combatSys.hurtPlayer(D.damage.scrap, q.x, { flow: { x: 0, y: 1 }, knockbackX: 150, knockbackY: -120 });
      if (q.y + S.h / 2 < this.floor) continue;
      w.fx.burst(q.x, this.floor - 5, 12, '#8f97a6', 210, 0.5, 700, 2);
      w.fx.burst(q.x, this.floor - 5, 7, '#ffb057', 180, 0.35, 420, 1);
      w.fx.dust(q.x, this.floor, 0, 4);
      w.sounds.push('scrapShatter');
    }
    this.scrap = this.scrap.filter((q) => q.wait > 0 || q.y + S.h / 2 < this.floor);
  }
}
