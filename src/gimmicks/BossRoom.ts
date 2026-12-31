import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import type { Enemy } from '../enemies/Enemy';
import { LOW_GRAVITY, VICTOR as V } from '../enemies/VictorData';
import { layDown, resetVictor, startVictor, tickVictorClip, victorState, type VictorState } from '../enemies/VictorAI';
import { overlaps, type AABB, type Solid } from '../physics/Collision';
import type { BossRoomSpec, SpikesSpec } from './GimmickData';

/** 'open': before the fight · 'fight': phase 1 · 'shift': change of phase · 'wreck': phase 2 · 'calm': he is beaten. */
export type RoomStage = 'open' | 'fight' | 'shift' | 'wreck' | 'calm';

/** Small container: not solid, a load for his gravity. (x, y) = middle of its base. */
export interface Crate {
  w: number; h: number;
  x: number; y: number; prevX: number; prevY: number;
  home: number;
  state: 'rest' | 'lift' | 'drop' | 'gone';
  /** Seconds in this state. */
  t: number;
  from: { x: number; y: number };
  /** Where it comes down (known once the lanes are chosen). */
  land: { x: number; y: number } | null;
  /** Seconds until it falls. */
  wait: number;
  vy: number;
  hit: boolean;
}

/** Piece of a broken platform: (x, y) = its middle, `r` = half its size (also of the hit area). */
export interface Chunk {
  r: number;
  x: number; y: number; prevX: number; prevY: number;
  angle: number; spin: number;
  /** scrap: broken bits floating where it struck · gather: pulled together · held: ready · aim: its line is shown · fly. */
  state: 'scrap' | 'gather' | 'held' | 'aim' | 'fly';
  t: number;
  from: { x: number; y: number };
  slot: { x: number; y: number };
  dir: { x: number; y: number };
  /** End of the line that is shown. */
  end: { x: number; y: number };
}

/** Wreckage that was in the air when he went down: it only falls and lies there. `rest`: seconds on the floor. */
export interface Fallen { r: number; x: number; y: number; prevX: number; prevY: number; angle: number; spin: number; vy: number; bits: boolean; rest: number | null }

export interface Wave { x: number; prevX: number; dir: 1 | -1; t: number; hit: boolean }
export interface RoomPlatform { spec: { x: number; y: number; w: number }; solid: Solid; broken: boolean; /** Seconds since it broke. */ t: number }

const SPIKES = ['bossSpikesTop', 'bossSpikesFloor'] as const;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const smooth = (k: number): number => k * k * (3 - 2 * k);

/**
 * The room of the STAGE 02 boss (명세 9–11, 28–40, 48–55): everything in it that changes with the fight, in one
 * place, so that one `reset` puts all of it back. The gate that becomes a wall, the platforms, his small
 * containers, the pieces he throws, the waves, the spikes that come out, and her gravity. VictorAI decides
 * what happens; this moves it and hurts her with it. DOM-free.
 */
export class BossRoom {
  stage: RoomStage = 'open';
  /** Seconds in this stage. */
  t = 0;
  readonly x0: number; readonly x1: number; readonly ceil: number; readonly floor: number;
  readonly seal: Solid;
  readonly far: Solid;
  readonly platforms: RoomPlatform[];
  crates: Crate[] = [];
  chunks: Chunk[] = [];
  waves: Wave[] = [];
  fallen: Fallen[] = [];
  /** The place his plunge will hit (null: none). */
  mark: { x: number; w: number } | null = null;
  /** Floor cracks of this fight (x), newest last. */
  cracks: { x: number; t: number }[] = [];
  /** Seconds since ceiling / floor were smashed (null: whole). */
  ceilBroken: number | null = null;
  floorBroken: number | null = null;
  /** How far the spikes are out (0..1); they kill only while `spikesOn`. */
  spikeK = 0;
  spikesOn = false;
  readonly spikes: SpikesSpec[];
  /** She is moved by the room: no input. */
  hold = false;
  /** The gate does not open for her (from the moment the scene begins). */
  locked = false;
  /** The cigarette he drops. */
  cigarette: { x: number; y: number; vy: number; angle: number; down: boolean; t: number } | null = null;
  /** He was beaten, for good (also set from a save). */
  beaten = false;
  /** He is dead (story layer, also from a save): what is left of him lies there and the far door is open. */
  executed = false;
  /** A scene runs in the room: its door, its door locks and her safety are the scene's business. */
  scene = false;
  /** Called in the tick he is beaten (story layer). */
  onBeaten: (() => void) | null = null;
  private glide: { x0: number; y0: number; x: number; y: number; dir: 1 | -1 } | null = null;
  private seed = 20;

  constructor(private w: GameWorld, readonly spec: BossRoomSpec, private setDoor: (id: string, open: boolean) => void) {
    const r = spec.rect;
    this.x0 = r.x; this.x1 = r.x + r.w; this.ceil = r.y; this.floor = r.y + r.h;
    // a plain wall when it is down: held on to, wired to, and needles come back from it (so not flagged `dynamic`).
    // Its number is its own: what a wire is tied to follows the solid of that number (ThreadController.shiftAnchor)
    this.seal = { id: 960000, ...spec.seal, disabled: true, skin: 'control' };
    w.collision.dynamic.push(this.seal);
    this.far = { id: 960010, ...spec.far, skin: 'control' };
    w.collision.dynamic.push(this.far);
    this.platforms = spec.platforms.map((p, i) => {
      const solid: Solid = { id: 960001 + i, x: p.x, y: p.y, w: p.w, h: 6, oneWay: true };
      w.collision.addDynamic(solid);
      return { spec: p, solid, broken: false, t: 0 };
    });
    const s = spec.spike;
    this.spikes = [
      { kind: 'spikes', id: SPIKES[0], rect: { x: r.x, y: r.y, w: r.w, h: s }, dir: 'down' },
      { kind: 'spikes', id: SPIKES[1], rect: { x: r.x, y: this.floor - s, w: r.w, h: s }, dir: 'up' },
    ];
    this.reset();
  }

  get boss(): Enemy | null { return this.w.enemyMgr.list.find((e) => e.def.humanoid) ?? null; }
  /** What he is doing (VictorAI). */
  get brain(): VictorState | null { const e = this.boss; return e && victorState(e); }
  get cx(): number { return (this.x0 + this.x1) / 2; }
  get cy(): number { return (this.ceil + this.floor) / 2; }
  /**
   * Torn hoist cables in the middle of the wrecked room (2페이즈): the wire (420 px) does not reach from wall to wall
   * any more (614), so it finds a hold there, at every height. Nothing else touches them.
   */
  get cable(): { x: number; y0: number; y1: number } { return { x: this.cx, y0: this.ceil, y1: this.floor }; }
  /** Heights between the tips of the spikes. */
  get free(): { y0: number; y1: number } { return { y0: this.ceil + this.spec.spike, y1: this.floor - this.spec.spike }; }
  contains(x: number, y: number): boolean { return x > this.x0 && x < this.x1 && y > this.ceil && y < this.floor; }

  /** Repeatable, but not the same in every round. */
  rand(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }

  // ------------------------------------------------------------------ course of the fight

  /** Everything as it was before the fight (or, once he is beaten, as it was after it). */
  reset(): void {
    const w = this.w, e = this.boss;
    this.hold = false;
    this.locked = false;
    this.cigarette = null;
    this.glide = null;
    this.mark = null;
    this.waves = [];
    this.chunks = [];
    this.fallen = [];
    this.scene = false;
    this.cracks = [];
    this.setSpikes(false);
    this.spikeK = 0;
    w.movement.field = null;
    w.thread.posts = [];
    this.t = 0;
    this.seed = (this.seed % 9973) + 20;
    this.crates = this.spec.crates.map((c) => ({
      w: c.w, h: c.h, x: c.x, y: this.floor, prevX: c.x, prevY: this.floor, home: c.x, state: 'rest', t: 0, from: { x: c.x, y: this.floor }, land: null, wait: 0, vy: 0, hit: false,
    }));
    this.seal.disabled = true;
    if (this.beaten) {
      this.stage = 'calm';
      this.t = 99;
      this.ceilBroken = this.floorBroken = 99;
      for (const p of this.platforms) { p.broken = true; p.t = 99; p.solid.disabled = true; }
      for (const c of this.crates) c.state = 'gone';
      if (e) layDown(e, this);
      this.setDoor(this.spec.door, true);
      this.far.disabled = this.executed;
      this.setDoor(this.spec.exit, this.executed);
      return;
    }
    this.stage = 'open';
    this.ceilBroken = this.floorBroken = null;
    for (const p of this.platforms) { p.broken = false; p.t = 0; p.solid.disabled = false; }
    if (e) { e.reset(w.tuning.enemySizeScale); resetVictor(e); e.onDefeat = () => this.defeated(); }
    this.setDoor(this.spec.door, false);
    this.far.disabled = false;
    this.setDoor(this.spec.exit, false);
  }

  /** Behind her: the gate shuts and is a wall from now on. */
  shut(): void {
    this.locked = true;
    this.setDoor(this.spec.door, false);
    if (!overlaps(this.seal, this.w.player.box)) this.seal.disabled = false;
  }

  /** The fight begins, from wherever the two stand. */
  startFight(): void {
    const e = this.boss;
    if (!e || this.beaten || this.stage !== 'open') return;
    this.shut();
    this.stage = 'fight';
    this.t = 0;
    startVictor(e);
  }

  /** Change of phase (VictorAI): nothing of phase 1 stays in the air, and she is out of reach of everything. */
  beginShift(): void {
    const w = this.w, p = w.player;
    this.stage = 'shift';
    this.t = 0;
    this.hold = true;
    this.waves = [];
    this.mark = null;
    for (const c of this.crates) if (c.state !== 'rest') { c.state = 'drop'; c.hit = true; c.land = { x: c.x, y: this.floor }; }
    w.combatSys.clear();
    p.sceneSafe = true;
  }

  /** The burst takes her to the nearer wall, and there she holds on. */
  private startGlide(): void {
    const w = this.w, p = w.player;
    w.thread.abort('state');
    w.combat.cancel();
    w.movement.standUp();
    w.movement.surface.leave();
    const dir = p.cx < this.cx ? -1 : 1;
    this.glide = { x0: p.box.x, y0: p.box.y, x: dir < 0 ? this.x0 : this.x1 - p.box.w, y: this.cy - p.box.h / 2, dir };
    p.vel.set(0, 0);
    p.setMove('fall');
  }

  private moveGlide(): void {
    const g = this.glide!, w = this.w, p = w.player, [a, b] = V.shift.glide, k = smooth(clamp((this.t - a) / (b - a), 0, 1));
    const arc = Math.sin(k * Math.PI) * 26;
    const x = g.x0 + (g.x - g.x0) * k, y = clamp(g.y0 + (g.y - g.y0) * k - arc, this.free.y0 + 6, this.floor - p.box.h);
    w.collision.moveY(p.box, y - p.box.y, true);
    w.collision.moveX(p.box, x - p.box.x);
    p.vel.set(0, 0);
    p.facing = g.dir < 0 ? 1 : -1;
    if (k < 1) { p.setMove('fall'); return; }
    this.glide = null;
    w.movement.refreshContacts();
    w.movement.surface.enterWall(g.dir);
  }

  smashCeiling(): void {
    this.ceilBroken = 0;
    for (const p of this.platforms) this.breakPlatform(p);
    this.debrisFall(this.cx, this.ceil + 8, 150);
  }

  smashFloor(): void {
    this.ceilBroken ??= 0;
    this.floorBroken = 0;
    // the crates go to pieces with it: together with the platforms this is the wreckage he fights with
    for (const c of this.crates) c.state = 'gone';
    this.debrisFall(this.cx, this.floor - 8, 260);
    this.chunks = V.debris.sizes.slice(0, V.debris.count).map((r, i) => {
      const n = V.debris.count, x = this.x0 + 46 + ((this.x1 - this.x0 - 92) * i) / (n - 1), y = this.floor - 20;
      return { r, x, y, prevX: x, prevY: y, angle: i * 50, spin: (i % 2 ? 1 : -1) * 40, state: 'scrap', t: -0.4 - i * 0.05, from: { x, y }, slot: { x, y: this.free.y0 + 48 + ((i * 67) % (this.free.y1 - this.free.y0 - 96)) }, dir: { x: 0, y: 0 }, end: { x, y } };
    });
  }

  breakPlatform(p: RoomPlatform): void {
    if (p.broken) return;
    p.broken = true;
    p.t = 0;
    p.solid.disabled = true;
    const fx = this.w.fx;
    for (let i = 0; i < 5; i++) fx.burst(p.spec.x + (p.spec.w * (i + 0.5)) / 5, p.spec.y + 3, 5, i % 2 ? '#8ea6bd' : '#55687f', 190, 0.6, 620, 3);
    // what stood on it comes down with it, and hurts nobody
    for (const c of this.crates) if (c.state === 'rest' && Math.abs(c.y - p.spec.y) < 1 && c.x + c.w / 2 > p.spec.x && c.x - c.w / 2 < p.spec.x + p.spec.w) { c.state = 'drop'; c.t = 0; c.vy = 0; c.hit = true; c.land = { x: c.x, y: this.floor }; }
    this.w.sounds.push('steelBreak');
  }

  private debrisFall(x: number, y: number, speed: number): void {
    const fx = this.w.fx;
    for (let i = 0; i < 9; i++) fx.burst(x + ((i - 4) * (this.x1 - this.x0)) / 10, y, 6, i % 3 ? '#7f95ab' : '#46566b', speed, 0.9, 520, 3);
    fx.burst(x, y, 22, '#b48cff', 260, 0.5, 80, 2);
  }

  private setSpikes(on: boolean): void {
    if (on === this.spikesOn) return;
    this.spikesOn = on;
    const list = this.w.gimmicks?.spikes;
    if (on) for (const s of this.spikes) list.add(s); else list?.remove(SPIKES);
  }

  /** In the very tick he goes down: nothing in the room can hurt her any more (명세 51). */
  private defeated(): void {
    const w = this.w, e = this.boss;
    this.stage = 'calm';
    this.t = 0;
    this.beaten = true;
    this.hold = false;
    this.glide = null;
    this.waves = [];
    this.mark = null;
    this.setSpikes(false);
    w.movement.field = null;
    w.thread.posts = [];
    w.combatSys.clear();
    w.player.sceneSafe = true;
    // his gravity lets go of everything: it comes down, and hurts nobody
    this.fallen = this.chunks.map((c, i) => ({ r: c.r, x: c.x, y: c.y, prevX: c.x, prevY: c.y, angle: c.angle, spin: (i % 2 ? 1 : -1) * (60 + i * 9), vy: -20 - (i % 3) * 16, bits: c.state === 'scrap', rest: null }));
    for (const c of this.crates) if (c.state === 'lift' || c.state === 'drop') { c.state = 'drop'; c.hit = true; c.land = { x: c.x, y: this.floor }; }
    this.chunks = [];
    if (e) { e.floating = false; e.vel.set(0, 0); e.noContact = true; }
    w.sounds.push('victorDown');
    this.onBeaten?.();
  }

  /** Dead (the scene after the fight, or a skipped one): both ways out are open. */
  finish(): void {
    this.executed = true;
    this.scene = false;
    this.locked = false;
    this.seal.disabled = this.far.disabled = true;
    this.setDoor(this.spec.door, true);
    this.setDoor(this.spec.exit, true);
  }

  private updateFallen(): void {
    const dt = FIXED_DT, w = this.w;
    for (const c of this.fallen) {
      c.prevX = c.x; c.prevY = c.y;
      if (c.rest !== null) { c.rest += dt; continue; }
      c.vy += 900 * dt;
      c.y += c.vy * dt;
      c.angle += c.spin * dt;
      const low = this.floor - c.r * 0.5;
      if (c.y < low) continue;
      c.y = low; c.rest = 0; c.vy = 0;
      w.sounds.push('debrisHit');
      w.camera.shake(1.2 * w.tuning.shakeScale, 6);
      for (const s of [-1, 1]) w.fx.dust(c.x + s * c.r * 0.5, this.floor, s, 4);
      w.fx.burst(c.x, c.y, 5, '#8ea6bd', 120, 0.4, 520, 2);
    }
  }

  // ------------------------------------------------------------------ his tools

  /** Lanes of the room under his containers (centre x). */
  lane(i: number): number { return this.x0 + ((this.x1 - this.x0) * (i + 0.5)) / V.crates.lanes; }
  laneAt(x: number): number { return clamp(Math.floor(((x - this.x0) / (this.x1 - this.x0)) * V.crates.lanes), 0, V.crates.lanes - 1); }

  liftCrates(): void {
    for (const c of this.crates) { c.state = 'lift'; c.t = 0; c.land = null; c.hit = false; c.vy = 0; c.from = { x: c.x, y: c.y }; }
    this.w.sounds.push('gravityLift');
  }

  /** The lane she is in, and others; two lanes side by side close to her stay free. */
  chooseLanes(): number[] {
    const n = V.crates.lanes, her = this.laneAt(this.w.player.cx);
    const pairs: number[] = [];
    for (let a = 0; a + 1 < n; a++) if ((a === her + 1 || a + 1 === her - 1)) pairs.push(a);
    const free = pairs[Math.floor(this.rand() * pairs.length)] ?? (her < n / 2 ? n - 2 : 0);
    const rest = [...Array(n).keys()].filter((i) => i !== her && i !== free && i !== free + 1);
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [her, ...rest].slice(0, this.crates.length);
  }

  /** What a container over `x` comes down on. */
  private groundAt(x: number, hw: number): number {
    const p = this.platforms.filter((q) => !q.broken && x + hw > q.spec.x + 6 && x - hw < q.spec.x + q.spec.w - 6);
    return p.length ? Math.min(...p.map((q) => q.spec.y)) : this.floor;
  }

  /** The warning appears: from now on nothing about it changes. */
  aimCrates(): void {
    const lanes = this.chooseLanes();
    // each takes the free load nearest to it, so they do not cross
    const left = [...this.crates];
    lanes.forEach((l, i) => {
      const x = this.lane(l);
      left.sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x));
      const c = left.shift()!;
      c.land = { x, y: this.groundAt(x, c.w / 2) };
      c.from = { x: c.x, y: c.y };
      c.t = 0;
      c.wait = V.crates.warn + i * V.crates.every;
    });
    this.w.sounds.push('containerWarn');
  }

  get cratesBusy(): boolean { return this.crates.some((c) => c.state === 'lift' || c.state === 'drop'); }

  wave(x: number): void {
    const o = 26;
    for (const dir of [-1, 1] as const) this.waves.push({ x: x + dir * o, prevX: x + dir * o, dir, t: 0, hit: false });
    this.cracks.push({ x, t: 0 });
    if (this.cracks.length > 4) this.cracks.shift();
    this.w.sounds.push('shockwave');
  }

  waveRect(v: Wave): AABB { const s = V.plunge.wave; return { x: v.x - s.w / 2, y: this.floor - s.h, w: s.w, h: s.h }; }

  /** Where piece `i` hangs around him: a ring, clockwise from over his head, in the order in which they are fired. */
  ring(i: number): { x: number; y: number } {
    const e = this.boss!, a = (i / this.chunks.length) * Math.PI * 2, R = V.debris.ring, { y0, y1 } = this.free, r = this.chunks[i].r;
    return { x: clamp(e.cx + Math.sin(a) * R.x, this.x0 + r, this.x1 - r), y: clamp(e.cy - Math.cos(a) * R.y, y0 + r, y1 - r) };
  }

  /** The wreckage is pulled together again, around him. */
  gather(): void {
    this.chunks.forEach((c, i) => {
      c.state = 'gather'; c.t = 0; c.from = { x: c.x, y: c.y };
      c.spin = (i % 2 ? 1 : -1) * (70 + i * 12);
    });
    this.w.sounds.push('gravityLift');
  }

  /** Its line to her is fixed now; it flies `aim` seconds later. */
  aimChunk(c: Chunk): void {
    const p = this.w.player, d = Math.hypot(p.cx - c.x, p.cy - c.y) || 1;
    c.state = 'aim';
    c.t = 0;
    c.dir = { x: (p.cx - c.x) / d, y: (p.cy - c.y) / d };
    c.end = this.lineEnd(c.x, c.y, c.dir, c.r);
  }

  /** Where something of half size `r` that leaves (x, y) along `d` strikes the edge of the room. */
  lineEnd(x: number, y: number, d: { x: number; y: number }, r: number): { x: number; y: number } {
    const { y0, y1 } = this.free;
    const tx = d.x > 1e-6 ? (this.x1 - r - x) / d.x : d.x < -1e-6 ? (this.x0 + r - x) / d.x : Infinity;
    const ty = d.y > 1e-6 ? (y1 - r - y) / d.y : d.y < -1e-6 ? (y0 + r - y) / d.y : Infinity;
    const t = Math.max(0, Math.min(tx, ty));
    return { x: x + d.x * t, y: y + d.y * t };
  }

  chunkRect(c: Chunk, x = c.x, y = c.y): AABB { const r = c.r * 0.86; return { x: x - r, y: y - r, w: r * 2, h: r * 2 }; }

  // ------------------------------------------------------------------ tick

  preUpdate(): void {
    const e = this.boss;
    if (this.beaten && e && !e.down) layDown(e, this); // enemies were set back without a respawn
    // the gate waits until nobody stands in it
    if ((this.stage === 'fight' || this.stage === 'shift' || this.stage === 'wreck') && this.seal.disabled) this.shut();
  }

  postUpdate(): void {
    const dt = FIXED_DT, w = this.w, p = w.player, e = this.boss;
    this.t += dt;
    if (this.ceilBroken !== null) this.ceilBroken += dt;
    if (this.floorBroken !== null) this.floorBroken += dt;
    for (const q of this.platforms) if (q.broken) q.t += dt;
    for (const c of this.cracks) c.t += dt;
    if (e) tickVictorClip(e, dt);
    if (this.cigarette) this.dropCigarette(this.cigarette);
    this.updateCrates();
    this.updateWaves();
    this.updateChunks();
    this.updateFallen();
    if (this.stage === 'shift') this.updateShift();
    if (this.stage === 'calm') {
      this.spikeK = Math.max(0, this.spikeK - dt / 0.5);
      if (this.scene) return; // the timing below is for a room without a story
      if (this.t >= 1.5 && this.t - dt < 1.5) p.sceneSafe = false;
      if (this.t >= V.doorAfter && this.t - dt < V.doorAfter) { this.seal.disabled = true; this.locked = false; this.setDoor(this.spec.door, true); }
    }
  }

  private dropCigarette(c: NonNullable<BossRoom['cigarette']>): void {
    c.t += FIXED_DT;
    if (c.down) return;
    c.vy += 520 * FIXED_DT;
    c.y += c.vy * FIXED_DT;
    c.angle += 620 * FIXED_DT;
    if (c.y < this.floor - 1) return;
    c.y = this.floor - 1; c.down = true; c.angle = 0; c.t = 0;
    this.w.sounds.push('cigDrop');
    this.w.fx.burst(c.x, c.y - 1, 7, '#ff9a4a', 70, 0.35, 260, 1);
  }

  private updateShift(): void {
    const w = this.w, p = w.player, S = V.shift;
    p.sceneSafe = true;
    if (!this.glide && this.t >= S.glide[0] && this.t - FIXED_DT < S.glide[0]) this.startGlide();
    if (this.glide) this.moveGlide();
    if (this.t >= S.spikes) {
      if (this.spikeK === 0) w.sounds.push('spikesOut');
      this.spikeK = Math.min(1, this.spikeK + FIXED_DT / 0.4);
    }
    // they kill only once she hangs on the wall, clear of them
    if (this.t >= S.spikesOn && !this.spikesOn && p.move === 'wallCling') this.setSpikes(true);
    if (this.t >= S.end && this.spikesOn) {
      this.stage = 'wreck';
      this.t = 0;
      this.hold = false;
      w.movement.field = LOW_GRAVITY;
      w.thread.posts = [this.cable];
      p.sceneSafe = false;
      p.invuln = Math.max(p.invuln, 30);
      w.events.push({ type: 'bossPhase', phase: 2 });
    }
  }

  private updateCrates(): void {
    const dt = FIXED_DT, w = this.w, p = w.player, K = V.crates;
    for (const c of this.crates) {
      c.prevX = c.x; c.prevY = c.y;
      if (c.state === 'rest' || c.state === 'gone') continue;
      c.t += dt;
      if (c.state === 'lift') {
        const top = this.ceil + K.under + c.h;
        if (!c.land) { const k = smooth(Math.min(1, c.t / K.rise)); c.y = c.from.y + (top - c.from.y) * k; continue; }
        const k = smooth(Math.min(1, c.t / 0.3));
        c.x = c.from.x + (c.land.x - c.from.x) * k;
        c.y = c.from.y + (top - c.from.y) * k + Math.sin(c.t * 9 + c.home) * 1.5;
        if ((c.wait -= dt) <= 0) { c.state = 'drop'; c.t = 0; c.vy = K.start; c.x = c.land.x; w.sounds.push('crateDrop'); }
        continue;
      }
      const from = c.y, ground = c.land!.y;
      c.vy = Math.min(K.max, c.vy + K.gravity * dt);
      c.y = Math.min(ground, c.y + c.vy * dt);
      const path = { x: c.x - c.w / 2 + 2, y: from - c.h, w: c.w - 4, h: c.y - from + c.h };
      if (!c.hit && !p.dead && overlaps(path, p.box) && w.combatSys.hurtPlayer(V.damage.crate, c.x, { flow: { x: 0, y: 1 }, knockbackX: 200, knockbackY: -170 }) !== 'ignored') { c.hit = true; this.struck(); }
      if (c.y >= ground) {
        c.state = 'rest'; c.t = 0; c.vy = 0; c.land = null;
        w.sounds.push('crateHit');
        w.camera.shake(1.8 * w.tuning.shakeScale, 8);
        for (const s of [-1, 1]) w.fx.dust(c.x + s * c.w * 0.4, c.y, s, 5);
        w.fx.burst(c.x, c.y - 4, 8, '#ffcf8a', 210, 0.3, 500, 1);
        w.fx.burst(c.x, c.y - 6, 6, '#8ea6bd', 170, 0.45, 620, 2);
      }
    }
  }

  private updateWaves(): void {
    const dt = FIXED_DT, w = this.w, p = w.player, S = V.plunge.wave;
    for (const v of this.waves) {
      v.prevX = v.x;
      v.t += dt;
      v.x += v.dir * S.speed * dt;
      if (!v.hit && !p.dead && overlaps(this.waveRect(v), p.box) && w.combatSys.hurtPlayer(V.damage.wave, v.x - v.dir * 30, { knockbackX: 160, knockbackY: -230 }) !== 'ignored') { v.hit = true; this.struck(); }
      if (Math.floor(v.t * 20) !== Math.floor((v.t - dt) * 20)) w.fx.burst(v.x, this.floor - 3, 2, '#8ea6bd', 130, 0.35, 500, 2);
    }
    this.waves = this.waves.filter((v) => v.x > this.x0 + 6 && v.x < this.x1 - 6);
  }

  private updateChunks(): void {
    const dt = FIXED_DT, w = this.w, p = w.player, D = V.debris;
    for (const [i, c] of this.chunks.entries()) {
      c.prevX = c.x; c.prevY = c.y;
      c.t += dt;
      c.angle += c.spin * dt * (c.state === 'fly' ? 5 : 1);
      if (c.state === 'scrap') { // it stays in the air, near where it broke; the first time it rises from the floor
        const k = 1 - Math.exp(-1.6 * dt);
        if (c.t > 0) { c.y += (c.slot.y - c.y) * k; c.x += (c.slot.x - c.x) * k; }
      } else if (c.state === 'gather') {
        const k = smooth(Math.min(1, c.t / D.gather)), to = this.ring(i);
        c.x = c.from.x + (to.x - c.from.x) * k;
        c.y = c.from.y + (to.y - c.from.y) * k;
        if (k >= 1) { c.state = 'held'; c.t = 0; }
      } else if (c.state === 'held') { const to = this.ring(i); c.x = to.x; c.y = to.y; } // with him
      else if (c.state === 'aim') { if (c.t >= D.aim) { c.state = 'fly'; c.t = 0; w.sounds.push('debrisFire'); w.fx.ring(c.x, c.y, 26, 0.22, '#b48cff'); } }
      else this.flyChunk(c, p.box);
    }
  }

  private flyChunk(c: Chunk, b: AABB): void {
    const dt = FIXED_DT, w = this.w, n = 2, { y0, y1 } = this.free;
    for (let i = 0; i < n; i++) {
      c.x += (c.dir.x * V.debris.speed * dt) / n;
      c.y += (c.dir.y * V.debris.speed * dt) / n;
      const hit = !w.player.dead && overlaps(this.chunkRect(c), b) && w.combatSys.hurtPlayer(V.damage.debris, c.x - c.dir.x * 20, { ...this.airKnock(), at: { x: c.x, y: c.y }, flow: c.dir, knockbackX: 150 }) !== 'ignored';
      if (hit) this.struck();
      if (hit || c.x - c.r <= this.x0 || c.x + c.r >= this.x1 || c.y - c.r <= y0 || c.y + c.r >= y1) { this.breakChunk(c); return; }
    }
  }

  /** To bits. They float on where it happened (a little back into the room), until he needs them again. */
  private breakChunk(c: Chunk): void {
    const w = this.w, { y0, y1 } = this.free;
    c.x = clamp(c.x, this.x0 + c.r, this.x1 - c.r);
    c.y = clamp(c.y, y0 + c.r, y1 - c.r);
    c.state = 'scrap';
    c.t = 0;
    c.slot = { x: clamp(c.x - c.dir.x * 34, this.x0 + 40, this.x1 - 40), y: clamp(c.y - c.dir.y * 34, y0 + 26, y1 - 26) };
    c.spin = 30;
    w.sounds.push('debrisHit');
    w.camera.shake(1.3 * w.tuning.shakeScale, 6);
    w.fx.burst(c.x, c.y, 10, '#8ea6bd', 190, 0.5, 380, 2);
    w.fx.burst(c.x, c.y, 6, '#b48cff', 150, 0.35, 60, 2);
  }

  /** Knockback in low gravity: away from the nearer row of spikes, never into it. */
  airKnock(): { knockbackX: number; knockbackY: number } {
    return { knockbackX: 180, knockbackY: this.w.player.cy > this.cy - 20 ? -150 : 40 };
  }

  /** One of his attacks has just hit: his body does not hit on top of it. */
  private struck(): void { const e = this.boss; if (e) victorState(e).grace = V.grace; }
}
