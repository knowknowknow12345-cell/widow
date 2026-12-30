import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import type { EnemySpawn } from '../stages/StageData';
import { ENEMY_DEFS } from '../enemies/EnemyDefs';
import { FIXED_DT } from '../core/GameTime';
import { overlaps, type AABB, type Solid } from '../physics/Collision';
import {
  AT_ITEM, cyclePhase, emitterBeam, type AtItemSpec,
  type AutomaticDoorSpec, type CheckpointSpec, type CombatZoneSpec, type ConveyorSpec, type CrusherSpec,
  type ElectricEmitterSpec, type ElectricFloorSpec, type GimmickSpec, type HazardZoneSpec, type LeverSpec, type MovingPlatformSpec,
  type RecordSpec, type Rect, type RecoveryPickupSpec, ZONE_DROP,
} from './GimmickData';
import { AttrObjects } from './AttrObjects';
import { BossRoom } from './BossRoom';
import { Foundry } from './Foundry';
import { FurnaceRoom } from './FurnaceRoom';
import { Levers } from './Levers';
import { MovingSolids } from './MovingSolids';
import { ScrapRun } from './ScrapRun';
import { Spikes } from './Spikes';
import { Water } from './Water';

/** Crusher phase (명세 12 B). */
export type CrusherPhase = 'idle' | 'warn' | 'down' | 'hold' | 'up';

export interface PlatformState { spec: MovingPlatformSpec; solid: Solid; seg: number; dir: 1 | -1; wait: number; dx: number; dy: number }
export interface DoorState { spec: AutomaticDoorSpec; solid: Solid; open: boolean; /** visual 0 = closed, 1 = open */ k: number }
export interface CrusherState {
  spec: CrusherSpec; phase: CrusherPhase; k: number; head: Rect;
  /** Collision: column + head (dynamic solid). */
  solid: Solid;
  /** Someone was crushed this stroke: the solid is off until the next idle (never pins a body). */
  crushed: boolean;
}

/** Horizontal overlap (px) below which a body under a falling head is pushed aside, not crushed. */
export const CRUSH_MIN_OVERLAP = 6;
/** Ceiling hatch above one combat-zone enemy's landing spot (drawn only, no collision). */
export interface HatchState {
  /** Centre x (= the landing x). */
  x: number;
  /** Bottom of the housing (the opening). */
  y: number;
  /** Ceiling the housing hangs from (top of the duct). */
  ceilY: number;
  w: number;
  open: boolean;
  /** Visual 0 = shut, 1 = open. */
  k: number;
}

/**
 * One enemy's ceiling-hatch entrance: `wait` (stagger) → `warn` (marker; the hatch opens) → `fall`
 * (released, gravity) → `ready` (landed, marker gone, hatch closing) → `done` (fighting).
 */
export interface DropState {
  spawn: EnemySpawn;
  enemy: Enemy | null;
  phase: 'wait' | 'warn' | 'fall' | 'ready' | 'done';
  t: number;
  delay: number;
  hatch: HatchState;
  /** Landing marker (= the enemy's spawn point on the floor). */
  landX: number;
  landY: number;
  markerW: number;
}

export interface ZoneState {
  spec: CombatZoneSpec;
  state: 'idle' | 'locked' | 'cleared';
  /** Seconds since the lock. */
  t: number;
  /** Current wave (-1 before the first drops). */
  wave: number;
  /** Entrances of the current wave. */
  drops: DropState[];
  /** One hatch per landing x of the zone (every wave), built from the stage data. */
  hatches: HatchState[];
}

/** Lock → first landing marker (명세 20: 진입 → 경고 → 봉쇄 → 등장; the doors close first). */
export const ZONE_WARN = ZONE_DROP.first;

/** How close (px, beyond the view) a gimmick must be to make sounds. */
const HEAR = 80;

/**
 * Runs the stage's environment gimmicks (STAGE 01 명세 12–16, 20–22). DOM-free. Two passes per tick:
 * `preUpdate` before anyone moves (platforms move and carry their riders, belts carry, doors switch),
 * `postUpdate` after movement (hazard damage, crusher push-out, checkpoints, pickups, combat zones).
 *
 * Fairness (명세 17): every damaging gimmick telegraphs (warn phase / lamp) for at least 0.5 s, the
 * damage rect is the drawn rect, the regular hurt invulnerability stops chains, and crushers push the
 * player out so she can never be pinned. Gimmick clocks restart from their initial phase on respawn.
 */
export class GimmickSystem {
  /** Seconds since the last (re)start: every cycle is a function of this, so a respawn is predictable. */
  time = 0;
  readonly conveyors: ConveyorSpec[] = [];
  readonly platforms: PlatformState[] = [];
  readonly doors = new Map<string, DoorState>();
  readonly crushers: CrusherState[] = [];
  readonly floors: ElectricFloorSpec[] = [];
  readonly emitters: ElectricEmitterSpec[] = [];
  readonly hazards: HazardZoneSpec[] = [];
  readonly checkpoints: CheckpointSpec[] = [];
  readonly pickups: (RecoveryPickupSpec & { taken: boolean })[] = [];
  /** Optional records (`taken` for good, also across deaths and in the save). */
  readonly records: (RecordSpec & { taken: boolean })[] = [];
  /** AT parts and cores of the stage (`taken` for good: the story layer sets it from the save). */
  readonly atItems: (AtItemSpec & { taken: boolean })[] = [];
  readonly zones: ZoneState[] = [];
  readonly spikes: Spikes;
  /** Falling containers and moving blocks. */
  readonly solids: MovingSolids;
  readonly levers: Levers;
  readonly water: Water;
  /** Molten metal and saw blades. */
  readonly foundry: Foundry;
  /** What answers to absorbed AT abilities. */
  readonly attr: AttrObjects;
  /** The disposal line of STAGE 03, if the stage has one. */
  scrap: ScrapRun | null = null;
  /** The room of the humanoid boss, if the stage has one. */
  bossRoom: BossRoom | null = null;
  /** The room of FURNACE (STAGE 03). */
  furnace: FurnaceRoom | null = null;
  /** Checkpoints touched so far (kept across deaths; restored from the save). */
  readonly activated = new Set<string>();
  /** Last checkpoint touched. */
  current: string | null = null;
  /** Checkpoints that cannot be touched yet (`locked` in the data; the story unlocks them). */
  readonly lockedCheckpoints = new Set<string>();
  private prevPhase = new Map<string, string>();
  /** Trap id → activation (cycle index) that already hurt the player: one hit per activation. */
  private trapHit = new Map<string, number>();
  /** Enemy → the stroke of a compressor it was caught by. */
  private pressed = new WeakMap<Enemy, string>();

  constructor(private w: GameWorld, specs: GimmickSpec[] = []) {
    this.spikes = new Spikes(w);
    this.solids = new MovingSolids(w, (id, x, y) => this.sound(id, x, y), (x, y) => this.near(x, y));
    this.levers = new Levers(w, (s, instant) => this.throwLever(s, instant));
    this.water = new Water(w);
    this.foundry = new Foundry(w, (id, x, y) => this.sound(id, x, y));
    this.attr = new AttrObjects(w, (id, x, y) => this.sound(id, x, y));
    for (const s of specs) this.add(s);
  }

  /** What a control device does. `instant`: it was thrown before (save), everything is already in place. */
  private throwLever(s: LeverSpec, instant: boolean): void {
    for (const id of s.opens ?? []) {
      this.setDoor(id, true);
      const d = this.doors.get(id);
      if (instant && d) d.k = 1;
    }
    for (const id of s.drops ?? []) this.solids.drop(id, instant);
    for (const id of s.drains ?? []) this.water.drain(id, instant);
  }

  private add(s: GimmickSpec): void {
    const c = this.w.collision;
    switch (s.kind) {
      case 'conveyor': this.conveyors.push({ ...s }); break;
      case 'movingPlatform': {
        const p0 = s.path[0];
        const solid: Solid = { id: 900000 + this.platforms.length, x: p0.x - s.w / 2, y: p0.y, w: s.w, h: 6, oneWay: true };
        c.addDynamic(solid);
        this.platforms.push({ spec: s, solid, seg: 0, dir: 1, wait: s.wait, dx: 0, dy: 0 });
        break;
      }
      case 'automaticDoor': {
        const solid: Solid = { id: 910000 + this.doors.size, ...s.rect, noThread: true, disabled: s.initial === 'open' };
        c.addDynamic(solid);
        this.doors.set(s.id, { spec: s, solid, open: s.initial === 'open', k: s.initial === 'open' ? 1 : 0 });
        break;
      }
      case 'crusher': {
        const head = { x: s.x, y: s.top - s.h, w: s.w, h: s.h };
        const top = Math.min(s.columnTop ?? head.y, head.y);
        const solid: Solid = { id: 920000 + this.crushers.length, x: s.x, y: top, w: s.w, h: s.top - top, noThread: true };
        c.addDynamic(solid);
        this.crushers.push({ spec: s, phase: 'idle', k: 0, head, solid, crushed: false });
        break;
      }
      case 'electricFloor': this.floors.push(s); break;
      case 'electricEmitter': this.emitters.push(s); break;
      case 'hazardZone': this.hazards.push(s); break;
      case 'checkpoint': this.checkpoints.push(s); if (s.locked) this.lockedCheckpoints.add(s.id); break;
      case 'recoveryPickup': this.pickups.push({ ...s, taken: false }); break;
      case 'record': this.records.push({ ...s, taken: false }); break;
      case 'atItem': this.atItems.push({ ...s, taken: false }); break;
      case 'combatZone': this.zones.push({ spec: s, state: 'idle', t: 0, wave: -1, drops: [], hatches: this.makeHatches(s) }); break;
      case 'spikes': this.spikes.add(s); break;
      case 'lava': this.foundry.addLava(s); break;
      case 'scrapRun': this.scrap = new ScrapRun(this.w, s, () => this.conveyors, this.solids, (id, open) => this.setDoor(id, open)); break;
      case 'saw': this.foundry.addSaw(s); break;
      case 'attrObject': this.attr.add(s); break;
      case 'fallingContainer': this.solids.addContainer(s); break;
      case 'movingBlock': this.solids.addBlock(s); break;
      case 'lever': this.levers.add(s); break;
      case 'water': this.water.add(s); break;
      case 'airPocket': this.water.pockets.push(s); break;
      case 'current': this.water.currents.push(s); break;
      case 'bossRoom': this.bossRoom = new BossRoom(this.w, s, (id, open) => this.setDoor(id, open)); break;
      case 'furnaceRoom': this.furnace = new FurnaceRoom(this.w, s, (id, open) => this.setDoor(id, open)); break;
    }
  }

  // ------------------------------------------------------------------ helpers

  /** The one-screen room of the stage's boss, whichever it is. */
  get arena(): BossRoom | FurnaceRoom | null { return this.bossRoom ?? this.furnace; }

  private zoneSpawns(s: CombatZoneSpec): EnemySpawn[] { return this.w.stage.enemies.filter((e) => e.group === s.group); }

  private enemyW(sp: EnemySpawn): number { return Math.round((ENEMY_DEFS[sp.kind]?.w ?? 16) * this.w.tuning.enemySizeScale); }

  /** One hatch per landing x (later waves reuse the hatches of earlier ones). */
  private makeHatches(s: CombatZoneSpec): HatchState[] {
    const out: HatchState[] = [];
    for (const sp of this.zoneSpawns(s)) if (!out.some((h) => h.x === sp.x)) out.push(this.makeHatch(sp));
    return out;
  }

  /** Hatch above a spawn: hangs from the real ceiling, its opening `ZONE_DROP.height` above the floor. */
  private makeHatch(sp: EnemySpawn): HatchState {
    const c = this.w.collision;
    let ceilY = sp.y - 640;
    for (let y = sp.y - 8; y > sp.y - 640; y -= 4) if (c.solidAt(sp.x, y)) { ceilY = y + 4; break; }
    const y = Math.max(ceilY + 14, sp.y - ZONE_DROP.height);
    return { x: sp.x, y, ceilY, w: this.enemyW(sp) + 18, open: false, k: 0 };
  }

  private near(x: number, y: number): boolean {
    const cam = this.w.camera;
    return x > cam.x - HEAR && x < cam.x + cam.viewW + HEAR && y > cam.y - HEAR && y < cam.y + cam.viewH + HEAR;
  }

  private sound(id: string, x: number, y: number): void { if (this.near(x, y)) this.w.sounds.push(id); }

  /** Feet resting on the top edge of rect (x overlap and feet within 2 px of its top). */
  private standsOn(b: AABB, x: number, y: number, w: number): boolean {
    return b.x + b.w > x + 2 && b.x < x + w - 2 && Math.abs(b.y + b.h - y) <= 2;
  }

  /** Crusher head bottom for phase / progress. */
  static crusherBottom(s: CrusherSpec, phase: CrusherPhase, k: number): number {
    const ease = (u: number) => u * u; // falls faster at the end
    if (phase === 'down') return s.top + (s.bottom - s.top) * ease(k);
    if (phase === 'hold') return s.bottom;
    if (phase === 'up') return s.bottom + (s.top - s.bottom) * k;
    return s.top;
  }

  static crusherState(s: CrusherSpec, t: number): { phase: CrusherPhase; k: number } {
    const seq: [CrusherPhase, number][] = [['idle', s.idle], ['warn', s.warn], ['down', s.down], ['hold', s.hold], ['up', s.up]];
    const total = seq.reduce((a, [, d]) => a + d, 0);
    let u = (t + (s.offset ?? 0)) % total;
    for (const [ph, d] of seq) { if (u < d) return { phase: ph, k: u / d }; u -= d; }
    return { phase: 'idle', k: 0 };
  }

  door(id: string): DoorState | undefined { return this.doors.get(id); }

  setDoor(id: string, open: boolean): void {
    const d = this.doors.get(id);
    if (!d || d.open === open) return;
    d.open = open;
    if (open) d.solid.disabled = true; // closing waits in preUpdate until nobody stands in the doorway
    this.sound(open ? 'doorOpen' : 'doorClose', d.solid.x, d.solid.y + d.solid.h);
  }

  zone(id: string): ZoneState | undefined { return this.zones.find((z) => z.spec.id === id); }

  /** Story: a checkpoint becomes touchable (e.g. after the boss). */
  unlockCheckpoint(id: string): void { this.lockedCheckpoints.delete(id); }

  /** Moves the respawn point to a checkpoint without touching it (save restore). */
  useCheckpoint(id: string): boolean {
    const cp = this.checkpoints.find((c) => c.id === id);
    if (!cp) return false;
    this.current = id;
    this.activated.add(id);
    this.w.checkpoint = { x: cp.x, y: cp.y };
    return true;
  }

  /** Save restore: checkpoints touched, zones cleared, levers thrown, containers dropped and records read earlier. */
  restore(checkpoints: readonly string[], clearedZones: readonly string[], levers: readonly string[] = [], containers: readonly string[] = [], records: readonly string[] = [], objects: readonly string[] = []): void {
    this.attr.restore(objects);
    this.levers.restore(levers);
    this.solids.restore(containers);
    for (const r of this.records) if (records.includes(r.id)) r.taken = true;
    for (const id of checkpoints) this.activated.add(id);
    for (const id of clearedZones) {
      const z = this.zone(id);
      if (!z) continue;
      z.state = 'cleared';
      this.w.enemyMgr.dropGroup(z.spec.group);
      for (const d of z.spec.doors) { const ds = this.doors.get(d); if (ds) { ds.open = true; ds.k = 1; ds.solid.disabled = true; } }
    }
  }

  // ------------------------------------------------------------------ tick

  preUpdate(): void {
    const w = this.w, p = w.player, dt = FIXED_DT;
    this.time += dt;
    this.solids.preUpdate(this.time);
    this.water.preUpdate();
    this.foundry.preUpdate(this.time);
    this.scrap?.preUpdate();
    this.attr.preUpdate();
    this.bossRoom?.preUpdate();
    this.furnace?.preUpdate();
    const riders = [p.box, ...w.enemies.filter((e) => !e.def.stationary && !e.def.flying).map((e) => e.box)];
    // moving platforms: move, then carry whoever stood on them (one-way: never pushes, never crushes)
    for (const pl of this.platforms) {
      const s = pl.spec, sol = pl.solid;
      const onIt = riders.filter((b) => this.standsOn(b, sol.x, sol.y, sol.w));
      const playerOn = onIt.includes(p.box) && p.vel.y >= 0 && !p.dead;
      const x0 = sol.x, y0 = sol.y;
      if (pl.wait > 0) pl.wait -= dt;
      else {
        const next = pl.seg + pl.dir;
        const a = s.path[pl.seg], b = s.path[next];
        const tx = b.x - s.w / 2, ty = b.y;
        const dx = tx - sol.x, dy = ty - sol.y, d = Math.hypot(dx, dy), step = s.speed * dt;
        if (d <= step) {
          sol.x = tx; sol.y = ty; pl.seg = next;
          if (pl.seg === 0 || pl.seg === s.path.length - 1) { pl.dir = pl.seg === 0 ? 1 : -1; pl.wait = s.wait; }
        } else { sol.x += (dx / d) * step; sol.y += (dy / d) * step; }
        void a;
      }
      pl.dx = sol.x - x0; pl.dy = sol.y - y0;
      for (const b of onIt) {
        if (b === p.box && !playerOn) continue;
        if (pl.dx) w.collision.moveX(b, pl.dx);
        if (pl.dy) w.collision.moveY(b, pl.dy);
      }
      if ((pl.dx || pl.dy) && pl.wait <= 0 && Math.floor(this.time * 2) !== Math.floor((this.time - dt) * 2)) this.sound('platform', sol.x + sol.w / 2, sol.y);
    }
    // belts: a grounded rider is carried; the jump leaves the belt (no carry in the air, no speed kept)
    const carried = new Set<AABB>(); // on the seam of two belts only one of them pulls
    for (const cv of this.conveyors) {
      if (!cv.speed || (cv.run && !this.scrap?.pulls)) continue;
      if (p.grounded && !p.dead && !carried.has(p.box) && this.standsOn(p.box, cv.x, cv.y, cv.w)) {
        carried.add(p.box);
        w.collision.moveX(p.box, cv.speed * dt);
        if (Math.floor(this.time * 3) !== Math.floor((this.time - dt) * 3)) this.sound('conveyor', p.cx, p.feetY);
      }
      for (const e of w.enemies) if (e.grounded && !e.asleep && !e.def.stationary && !carried.has(e.box) && this.standsOn(e.box, cv.x, cv.y, cv.w)) { carried.add(e.box); w.collision.moveX(e.box, cv.speed * dt); }
    }
    // doors: closing waits until nobody is in the doorway
    for (const d of this.doors.values()) {
      const arena = this.arena, locked = arena?.locked && d.spec.id === arena.spec.door;
      if (d.spec.sensor && !d.open && !locked && Math.abs(p.cx - (d.solid.x + d.solid.w / 2)) < d.spec.sensor && Math.abs(p.feetY - (d.solid.y + d.solid.h)) < 120) this.setDoor(d.spec.id, true);
      if (d.spec.guard && !d.open) {
        const post = w.enemies.filter((e) => e.spawn.post === d.spec.guard);
        if (post.length && post.every((e) => e.down)) this.setDoor(d.spec.id, true);
      }
      if (!d.open && d.solid.disabled) {
        const blocked = overlaps(d.solid, p.box) || w.enemies.some((e) => overlaps(d.solid, e.box));
        if (!blocked) d.solid.disabled = false;
      }
      d.k = Math.max(0, Math.min(1, d.k + (d.open ? 1 : -1) * dt * 3));
    }
    // crushers
    for (const c of this.crushers) {
      const st = GimmickSystem.crusherState(c.spec, c.spec.run ? this.scrap?.running ? this.scrap.time : -(c.spec.offset ?? 0) : this.time);
      const prev = this.prevPhase.get(c.spec.id);
      if (prev !== st.phase) {
        const cx = c.spec.x + c.spec.w / 2;
        if (st.phase === 'warn') this.sound('crusherWarn', cx, c.spec.bottom);
        if (st.phase === 'hold') { this.sound('crusherHit', cx, c.spec.bottom); if (this.near(cx, c.spec.bottom)) w.camera.shake(2 * w.tuning.shakeScale, 8); }
        this.prevPhase.set(c.spec.id, st.phase);
      }
      c.phase = st.phase; c.k = st.k;
      const bottom = GimmickSystem.crusherBottom(c.spec, st.phase, st.k);
      c.head = { x: c.spec.x, y: bottom - c.spec.h, w: c.spec.w, h: c.spec.h };
      if (st.phase === 'idle') { c.crushed = false; c.solid.disabled = false; }
      const top = Math.min(c.spec.columnTop ?? c.head.y, c.head.y);
      c.solid.y = top; c.solid.h = bottom - top;
      if (!c.solid.disabled) this.crush(c);
    }
    // electric warn / discharge sounds
    for (const f of [...this.floors, ...this.emitters]) {
      const ph = cyclePhase(f.cycle, this.time).phase;
      const prev = this.prevPhase.get(f.id);
      if (prev !== ph) {
        const x = f.x, y = f.y;
        const steam = 'look' in f && f.look === 'steam';
        if (ph === 'warn') this.sound(steam ? 'steamWarn' : 'electricWarn', x, y);
        if (ph === 'on') this.sound(steam ? 'steam' : 'electric', x, y);
        this.prevPhase.set(f.id, ph);
      }
    }
  }

  /**
   * A trap hurts once per activation (STAGE 01 피드백 1: 40 per hit, never per frame, no chain kill on
   * one trap): a second hit needs the trap's next cycle. The hurt invulnerability still applies.
   */
  private trapHurt(id: string, activation: number, damage: number, srcX: number, kb: { knockbackX: number; knockbackY: number }): void {
    if (this.trapHit.get(id) === activation) return;
    if (this.w.combatSys.hurtPlayer(damage, srcX, kb) === 'hit') this.trapHit.set(id, activation);
  }

  private static cycleIndex(c: { off: number; warn: number; on: number; offset?: number }, t: number): number {
    return Math.floor((t + (c.offset ?? 0)) / (c.off + c.warn + c.on));
  }

  /**
   * The moved press overlaps someone: under the falling head (overlap ≥ CRUSH_MIN_OVERLAP) = crushed
   * (instant death); a sliver at the edge, or any overlap while it is not falling, = pushed out sideways.
   */
  private crush(c: CrusherState): void {
    const w = this.w, sol = c.solid, cx = sol.x + sol.w / 2;
    const bodies: { box: AABB; crush: () => boolean; alive: boolean }[] = [
      { box: w.player.box, alive: !w.player.dead, crush: () => w.combatSys.killPlayer() && w.player.dead },
      ...w.enemies.filter((e) => !e.def.stationary && !e.def.flying).map((e) => ({ box: e.box, alive: !e.down, crush: () => { e.hp = 0; e.incapacitate(); return true; } })),
    ];
    for (const bd of bodies) {
      const b = bd.box;
      if (!bd.alive || !overlaps(sol, b)) continue;
      const ox = Math.min(b.x + b.w, sol.x + sol.w) - Math.max(b.x, sol.x);
      if (c.phase === 'down' && ox >= CRUSH_MIN_OVERLAP) {
        if (c.spec.damage !== undefined) this.squeeze(c, b);
        else if (bd.crush()) {
          c.crushed = true; sol.disabled = true;
          this.sound('crusherHit', cx, c.spec.bottom);
          w.fx.burst(b.x + b.w / 2, b.y + b.h, 16, '#ff4fa8', 160, 0.5, 300, 2);
          return;
        }
      }
      // push aside (also: god mode / infinite HP, where nobody dies)
      const dir = b.x + b.w / 2 < cx ? -1 : 1;
      sol.disabled = true;
      w.collision.moveX(b, dir < 0 ? sol.x - (b.x + b.w) - 0.01 : sol.x + sol.w - b.x + 0.01);
      sol.disabled = c.crushed;
      if (overlaps(sol, b)) { c.crushed = true; sol.disabled = true; } // walled in: let the stroke pass
    }
  }

  /** Speed (px/s) of the running belt a body rests on, 0 without one. */
  beltUnder(b: AABB): number {
    for (const cv of this.conveyors) if (cv.speed && (!cv.run || this.scrap?.pulls) && this.standsOn(b, cv.x, cv.y, cv.w)) return cv.speed;
    return 0;
  }

  /** Molten metal, a blade or the scrap crusher takes a thing lying here. */
  swallows(b: AABB): boolean { return this.foundry.at(b) || !!this.scrap?.eats(b); }

  /** An ordinary compressor came down on a body: it is hurt once and thrown out to the nearer side (`crush` moves it). */
  private squeeze(c: CrusherState, b: AABB): void {
    const w = this.w, x = c.spec.x + c.spec.w / 2, total = c.spec.idle + c.spec.warn + c.spec.down + c.spec.hold + c.spec.up;
    const n = Math.floor(((c.spec.run ? this.scrap?.time ?? 0 : this.time) + (c.spec.offset ?? 0)) / total), damage = c.spec.damage!;
    if (b === w.player.box) { this.trapHurt(c.spec.id, n, damage, x, { knockbackX: 260, knockbackY: -160 }); return; }
    const e = w.enemies.find((q) => q.box === b);
    if (!e || this.pressed.get(e) === c.spec.id + n) return;
    this.pressed.set(e, c.spec.id + n);
    e.hp -= damage; e.flash = 6;
    w.fx.text(e.cx, e.box.y - 6, `${damage}`, '#ffb070');
    if (e.hp <= 0) w.combatSys.defeat(e, false);
  }

  postUpdate(): void {
    const w = this.w, p = w.player, b = p.box;
    this.spikes.postUpdate();
    this.foundry.postUpdate(this.time);
    this.scrap?.postUpdate();
    this.bossRoom?.postUpdate();
    this.furnace?.postUpdate();
    this.levers.postUpdate(FIXED_DT);
    this.water.postUpdate();
    if (!p.dead) {
      // electric floors: standing on the strip while it is live
      for (const f of this.floors) {
        if (cyclePhase(f.cycle, this.time).phase !== 'on') continue;
        if (!p.grounded || !this.standsOn(b, f.x, f.y, f.w)) continue;
        const dir = p.cx < f.x + f.w / 2 ? -1 : 1; // toward the nearer edge
        this.trapHurt(f.id, GimmickSystem.cycleIndex(f.cycle, this.time), f.damage, p.cx - dir * 10, { knockbackX: 140, knockbackY: -300 });
      }
      // emitters: the beam
      for (const e of this.emitters) {
        if (cyclePhase(e.cycle, this.time).phase !== 'on') continue;
        const beam = emitterBeam(e);
        if (!overlaps(beam, b)) continue;
        const vertical = e.dir === 'down' || e.dir === 'up';
        const dir = vertical ? (p.cx < beam.x + beam.w / 2 ? -1 : 1) : (e.dir === 'right' ? 1 : -1);
        this.trapHurt(e.id, GimmickSystem.cycleIndex(e.cycle, this.time), e.damage, p.cx - dir * 10, { knockbackX: 200, knockbackY: -200 });
      }
      for (const h of this.hazards) {
        if (!overlaps(h.rect, b)) continue;
        if (h.lethal) { if (w.combatSys.killPlayer()) w.sounds.push('fallDeath'); }
        else w.combatSys.hurtPlayer(h.damage, h.rect.x + h.rect.w / 2);
      }
      for (const cp of this.checkpoints) {
        if (this.current === cp.id || this.lockedCheckpoints.has(cp.id) || Math.abs(p.cx - cp.x) > 18 || p.feetY < cp.y - (cp.tall ?? 90) || p.feetY > cp.y + 4) continue;
        const first = !this.activated.has(cp.id);
        this.activated.add(cp.id);
        this.current = cp.id;
        w.checkpoint = { x: cp.x, y: cp.y };
        w.special.keep();
        w.events.push({ type: 'checkpoint', id: cp.id, label: cp.label, first });
        if (first) { w.sounds.push('checkpoint'); w.fx.ring(cp.x, cp.y - 30, 40, 0.4, '#4fd6d0'); }
      }
      for (const pk of this.pickups) {
        if (pk.taken || Math.abs(p.cx - pk.x) > 16 || pk.y < b.y - 4 || pk.y - 16 > b.y + b.h) continue;
        pk.taken = true;
        p.hp = Math.min(w.tuning.maxHp, p.hp + pk.amount);
        w.events.push({ type: 'pickup', id: pk.id });
        w.sounds.push('pickup');
        w.fx.text(pk.x, pk.y - 24, `+${pk.amount}`, '#9fe8e2');
        w.fx.burst(pk.x, pk.y - 8, 12, '#4fd6d0', 120, 0.4, 200, 2);
      }
      for (const it of this.atItems) {
        const y = it.y - AT_ITEM.lift, r = AT_ITEM.reach;
        if (it.taken || b.x >= it.x + r || b.x + b.w <= it.x - r || b.y >= y + r || b.y + b.h <= y - r) continue;
        it.taken = true;
        w.events.push({ type: 'atItem', id: it.item });
        w.sounds.push('atTouch');
      }
      for (const rc of this.records) {
        if (rc.taken || Math.abs(p.cx - rc.x) > 18 || rc.y < b.y - 4 || rc.y - 24 > b.y + b.h) continue;
        rc.taken = true;
        w.events.push({ type: 'record', id: rc.id });
        w.sounds.push('record');
        w.fx.burst(rc.x, rc.y - 12, 10, '#ffe2b0', 100, 0.4, 160, 2);
      }
    }
    // combat zones
    for (const z of this.zones) {
      for (const h of z.hatches) h.k = Math.max(0, Math.min(1, h.k + (h.open ? 1 : -1) * FIXED_DT * ZONE_DROP.hatchSpeed));
      if (z.state === 'idle') {
        if (!p.dead && overlaps(z.spec.trigger, b)) {
          z.state = 'locked'; z.t = 0; z.wave = -1; z.drops = [];
          for (const d of z.spec.doors) this.setDoor(d, false);
          w.events.push({ type: 'zoneLock', id: z.spec.id, label: z.spec.label ?? '' });
          w.sounds.push('zoneLock');
          this.startWave(z, ZONE_DROP.first);
        }
      } else if (z.state === 'locked') {
        z.t += FIXED_DT;
        for (const d of z.drops) this.updateDrop(d);
        const waveDone = z.drops.every((d) => d.phase === 'done' && (!d.enemy || d.enemy.down));
        if (waveDone && !this.startWave(z, 0)) {
          z.state = 'cleared';
          for (const d of z.spec.doors) this.setDoor(d, true);
          w.events.push({ type: 'zoneClear', id: z.spec.id });
          w.sounds.push('zoneClear');
        }
      }
    }
  }

  /** Queues the next wave's entrances (`lead` s before the first marker). False when no wave is left. */
  private startWave(z: ZoneState, lead: number): boolean {
    const spawns = this.zoneSpawns(z.spec);
    const next = spawns.map((s) => s.wave ?? 0).filter((v) => v > z.wave).sort((a, b) => a - b)[0];
    if (next === undefined) return false;
    z.wave = next;
    const reserved = this.w.enemyMgr.reserved(z.spec.group);
    z.drops = spawns.filter((s) => (s.wave ?? 0) === next).map((s, i) => ({
      spawn: s,
      enemy: reserved.find((e) => e.spawn === s) ?? null,
      phase: 'wait' as const,
      t: 0,
      delay: lead + i * ZONE_DROP.stagger,
      hatch: z.hatches.find((h) => h.x === s.x)!,
      landX: s.x,
      landY: s.y,
      markerW: this.enemyW(s) + 14,
    }));
    // an enemy that is not waiting (dropped by a save) has nothing to drop
    for (const d of z.drops) if (!d.enemy) d.phase = 'done';
    return true;
  }

  private updateDrop(d: DropState): void {
    const w = this.w, e = d.enemy;
    if (!e || d.phase === 'done') return;
    d.t += FIXED_DT;
    switch (d.phase) {
      case 'wait':
        if (d.t >= d.delay) { d.phase = 'warn'; d.t = 0; this.sound('dropWarn', d.landX, d.landY); }
        break;
      case 'warn':
        if (!d.hatch.open && d.t >= ZONE_DROP.openAt) { d.hatch.open = true; this.sound('hatchOpen', d.hatch.x, d.hatch.y); }
        if (d.t >= ZONE_DROP.releaseAt && w.enemyMgr.activateOne(e)) {
          // out of the hatch mouth, straight down onto the marker; never inside a wall or platform
          e.box.y = d.hatch.y - Math.min(12, e.box.h / 4);
          while (w.collision.overlapsSolid(e.box) && e.box.y < d.landY - e.box.h) e.box.y += 2;
          if (w.collision.overlapsSolid(e.box)) e.box.y = d.landY - e.box.h; // fall back to standing on the marker
          e.prevX = e.box.x; e.prevY = e.box.y;
          e.dropping = true;
          e.facing = w.player.cx > e.cx ? 1 : -1;
          d.phase = 'fall'; d.t = 0;
        }
        break;
      case 'fall':
        if (e.down) { this.closeDrop(d); d.phase = 'done'; break; }
        if (e.grounded || d.t >= ZONE_DROP.maxFall) {
          w.fx.burst(e.cx, e.box.y + e.box.h, 10, '#9a9fa8', 90, 0.35, 260, 2);
          this.sound('enemyLand', e.cx, e.box.y + e.box.h);
          if (this.near(e.cx, e.box.y)) w.camera.shake(1.2 * w.tuning.shakeScale, 6);
          this.closeDrop(d);
          d.phase = 'ready'; d.t = 0;
        }
        break;
      case 'ready':
        if (e.down || d.t >= ZONE_DROP.ready) {
          e.dropping = false;
          e.landGrace = true;
          if (!e.down) e.facing = w.player.cx > e.cx ? 1 : -1;
          d.phase = 'done';
        }
        break;
    }
  }

  private closeDrop(d: DropState): void {
    if (d.hatch.open) { d.hatch.open = false; this.sound('hatchClose', d.hatch.x, d.hatch.y); }
  }

  /** Landing markers to draw (warn + fall). */
  markers(): DropState[] {
    const out: DropState[] = [];
    for (const z of this.zones) if (z.state === 'locked') for (const d of z.drops) if (d.phase === 'warn' || d.phase === 'fall') out.push(d);
    return out;
  }

  /** Respawn: every cycle restarts, platforms go home, pickups return, a locked zone resets (명세 21). */
  onRespawn(): void {
    this.time = 0;
    this.prevPhase.clear();
    this.trapHit.clear();
    this.solids.onRespawn();
    this.water.onRespawn();
    this.attr.onRespawn();
    for (const pl of this.platforms) {
      const p0 = pl.spec.path[0];
      pl.solid.x = p0.x - pl.spec.w / 2; pl.solid.y = p0.y; pl.seg = 0; pl.dir = 1; pl.wait = pl.spec.wait; pl.dx = pl.dy = 0;
    }
    for (const c of this.crushers) {
      c.phase = 'idle'; c.k = 0; c.head = { x: c.spec.x, y: c.spec.top - c.spec.h, w: c.spec.w, h: c.spec.h };
      c.crushed = false; c.solid.disabled = false;
      const top = Math.min(c.spec.columnTop ?? c.head.y, c.head.y);
      c.solid.y = top; c.solid.h = c.spec.top - top;
    }
    for (const pk of this.pickups) pk.taken = false;
    this.bossRoom?.reset();
    this.furnace?.reset();
    this.scrap?.reset();
    for (const z of this.zones) {
      if (z.state !== 'locked') continue;
      z.state = 'idle'; z.t = 0; z.wave = -1; z.drops = [];
      for (const h of z.hatches) { h.open = false; h.k = 0; }
      this.w.enemyMgr.deactivateGroup(z.spec.group);
      for (const d of z.spec.doors) { const ds = this.doors.get(d); if (ds) { ds.open = true; ds.k = 1; ds.solid.disabled = true; } }
    }
  }
}
