import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { Enemy } from '../enemies/Enemy';
import { FURNACE as D, LAVA } from '../enemies/FurnaceData';
import { furnaceState, layFurnace, overheatFurnace, resetFurnace, startFurnace, tickFurnaceClip, type FurnaceState } from '../enemies/FurnaceAI';
import { overlaps, type Solid } from '../physics/Collision';
import type { FurnaceRoomSpec } from './GimmickData';

/** 'open': before the fight · 'fight': IGNITION · 'shift': change of phase · 'overheat': OVERHEAT · 'calm': she is beaten. */
export type FurnaceStage = 'open' | 'fight' | 'shift' | 'overheat' | 'calm';
/** Fire running along the floor. `n`: which slam it came from. */
export interface FireWave { x: number; prevX: number; dir: 1 | -1; speed: number; t: number; hit: boolean; n: number }
/** Glowing dents where the hammer struck (floor) or stuck (wall): picture only. */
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
  waves: FireWave[] = [];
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
  /** Shots of the clock fired since the fight began (tests). */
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
  private sweep(): void { this.waves = []; this.w.combatSys?.clearKind('lava'); }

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

  /** One slam, one wave. */
  slam(x: number, dir: 1 | -1, speed: number, n: number): void {
    const w = this.w;
    this.waves.push({ x, prevX: x, dir, speed, t: 0, hit: false, n });
    this.scorches.push({ x, y: this.floor, wall: false, t: 0 });
    if (this.scorches.length > 14) this.scorches.shift();
    this.heat = Math.min(1, this.heat + 0.25);
    w.sounds.push('furnaceSlam');
    w.camera.shake(4.5 * w.tuning.shakeScale, 11);
    w.fx.burst(x, this.floor - 6, 18, '#ffb03a', 300, 0.45, 620, 2);
    w.fx.burst(x, this.floor - 4, 8, '#8f97a6', 230, 0.6, 700, 3);
    for (const d of [-1, 1]) w.fx.dust(x + d * 12, this.floor, d, 5);
  }

  /** The hammer itself has hit her: the wave of the same slam does not hit her too. */
  spare(): void { const v = this.waves[this.waves.length - 1]; if (v) v.hit = true; }

  /** The spinning hammer runs along the wall. */
  scrape(dir: 1 | -1, y: number): void {
    const w = this.w, x = dir > 0 ? this.x1 : this.x0;
    w.sounds.push('furnaceScrape');
    w.camera.shake(2.5 * w.tuning.shakeScale, 8);
    w.fx.burst(x - dir * 4, y, 14, '#ffd48a', 260, 0.35, 420, 2);
  }

  /** 용암 시계: straight on in the direction the hammer has now (명세 18.4). */
  shoot(e: Enemy, angle: number): void {
    const C = D.clock, w = this.w, dx = Math.cos(angle), dy = Math.sin(angle), x = e.cx + 3, y = e.feetY - 70;
    this.shots++;
    if (y + dy * C.muzzle > this.floor - 4) { w.fx.burst(x + dx * C.muzzle, this.floor - 4, 3, '#ff9a3c', 120, 0.25, 300, 1); return; } // into the floor at her feet
    w.combatSys.spawnEnemyProjectile(e, 'lava', x + dx * C.muzzle, y + dy * C.muzzle, dx * C.speed, dy * C.speed, D.damage.shot, C.radius, C.life);
    if (this.shots % 2 === 0) w.sounds.push('furnaceShot');
    this.heat = Math.min(1, this.heat + 0.08);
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
    const e = this.boss, w = this.w, p = w.player, W = D.barrage.wave;
    if (e) tickFurnaceClip(e, FIXED_DT);
    for (const s of this.scorches) s.t += FIXED_DT;
    for (const v of this.waves) {
      v.prevX = v.x;
      v.t += FIXED_DT;
      v.x += v.dir * v.speed * FIXED_DT;
      if (!v.hit && !p.dead && overlaps({ x: v.x - W.w / 2, y: this.floor - W.h, w: W.w, h: W.h }, p.box) && w.combatSys.hurtPlayer(D.damage.wave, v.x - v.dir * 20, { knockbackX: 170, knockbackY: -260 }) === 'hit') v.hit = true;
      if (v.x > this.x1 - 6 || v.x < this.x0 + 6) w.fx.burst(v.x, this.floor - 16, 10, '#ff9a3c', 180, 0.35, 200, 2);
    }
    if (this.waves.length) this.waves = this.waves.filter((v) => v.x <= this.x1 - 6 && v.x >= this.x0 + 6);
  }
}
