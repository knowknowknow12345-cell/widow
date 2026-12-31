import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import { EPS, overlaps, type AABB, type Solid } from '../physics/Collision';
import { lineOfSight, raycast } from '../physics/Raycast';
import type { AmbushSpec, BioCoreSpec, BioGateSpec, BioSpec, CellSpec, GlandSpec, PulseSpec, SensorSpec, Side, TentacleSpec, TissueSpec } from './GimmickData';

/**
 * The living obstacles of the laboratory (STAGE 04 명세 8–14). They know nothing of STAGE 04: any stage can place
 * them. Each one tells what it is about to do for at least half a second, hurts only where it is drawn, at most
 * once per move, and nothing starts from off the screen. Nobody is ever crushed: living tissue pushes aside or
 * lets go. Logic only: rendering/biolab draws the state.
 */

/** Unit vector away from the surface something sits on. */
export const NORMAL: Record<Side, { x: number; y: number }> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };

/** Seconds, px, px/s. */
export const TENTACLE = { lock: 0.17, out: 0.13, stay: 0.1, back: 0.34, r: 7, arc: 1.35, curl: 0.5, idle: 30 } as const;
export const SENSOR = { near: 46 } as const;
export const GLAND = { swell: 0.9, r: 5, life: 3.2 } as const;
export const ACID = { arm: 0.14, life: 2.6, half: 30, thick: 7, damage: 40, max: 26 } as const;
export const PULSE = { shrink: 0.16, grow: 0.35, h: 12 } as const;
export const CORE = { hp: 2, r: 15, needle: 1, blade: 2 } as const;
export const GATE = { melt: 0.8, shut: 0.35 } as const;
export const CELL = { warn: 0.75, open: 0.5 } as const;
/** Pause between two waves of an ambush, and before the first. */
export const AMBUSH = { first: 0.7, pause: 0.55 } as const;

export type TissuePhase = 'rest' | 'warn' | 'grow' | 'hold' | 'shrink';
export interface Tissue { spec: TissueSpec; phase: TissuePhase; /** Progress of the phase, and how far it is grown (0..1). */ t: number; k: number; solid: Solid; cycle: number; hurt: number; /** Somebody has no way out: it lets go of him. */ soft: boolean }
export interface Tentacle {
  spec: TentacleSpec;
  state: 'curled' | 'idle' | 'windup' | 'out' | 'stay' | 'back';
  t: number;
  /** Direction of the blow (radians) and its length now / at most. */
  aim: number;
  len: number;
  max: number;
  /** Seconds before it may strike again; seconds it stays awake (curled ones). */
  wait: number;
  awake: number;
  hurt: boolean;
}
export interface Sensor { spec: SensorSpec; /** Seconds since it was disturbed; calm: null. */ t: number | null; fired: boolean }
export interface Gland { spec: GlandSpec; t: number; /** 0..1 how full it is. */ swell: number }
export interface Patch { x: number; y: number; n: { x: number; y: number }; half: number; t: number; rect: AABB; damage: number }
export interface Pulse { spec: PulseSpec; state: 'whole' | 'stir' | 'gone' | 'back'; t: number; k: number; solid: Solid }
export interface BioCore { spec: BioCoreSpec; hp: number; flash: number; dead: boolean; by: number }
export interface BioGate { spec: BioGateSpec; open: boolean; /** 0 shut, 1 gone. */ k: number; solid: Solid }
export interface Cell { spec: CellSpec; state: 'shut' | 'warn' | 'open'; t: number; k: number; solid: Solid }
export interface Ambush { spec: AmbushSpec; state: 'idle' | 'run' | 'done'; wave: number; t: number }

const grown = (r: AABB, by: number): AABB => ({ x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 });
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class Bio {
  readonly tissues: Tissue[] = [];
  readonly tentacles: Tentacle[] = [];
  readonly sensors: Sensor[] = [];
  readonly glands: Gland[] = [];
  readonly patches: Patch[] = [];
  readonly pulses: Pulse[] = [];
  readonly cores: BioCore[] = [];
  readonly gates: BioGate[] = [];
  readonly cells: Cell[] = [];
  readonly ambushes: Ambush[] = [];
  private clock = 0;
  private swings = 0;

  constructor(private w: GameWorld, private sound: (id: string, x: number, y: number) => void, private near: (x: number, y: number) => boolean) {}

  add(s: BioSpec): void {
    const c = this.w.collision, solid = (base: number, n: number, r: AABB, more: Partial<Solid> = {}): Solid => { const q: Solid = { id: base + n, x: r.x, y: r.y, w: r.w, h: r.h, noThread: true, ...more }; c.addDynamic(q); return q; };
    switch (s.kind) {
      case 'tissue': this.tissues.push({ spec: s, phase: 'rest', t: 0, k: 0, solid: solid(990000, this.tissues.length, s.rect, { noThread: false }), cycle: 0, hurt: -1, soft: false }); break;
      case 'tentacle': this.tentacles.push(this.freshTentacle(s)); break;
      case 'sensor': this.sensors.push({ spec: s, t: null, fired: false }); break;
      case 'gland': this.glands.push({ spec: s, t: -(s.offset ?? 0), swell: 0 }); break;
      case 'pulse': this.pulses.push({ spec: s, state: 'whole', t: 0, k: 1, solid: solid(991000, this.pulses.length, { x: s.x - s.w / 2, y: s.y, w: s.w, h: PULSE.h }, { oneWay: true }) }); break;
      case 'bioCore': this.cores.push({ spec: s, hp: CORE.hp, flash: 0, dead: false, by: -1 }); break;
      case 'bioGate': this.gates.push({ spec: s, open: s.initial === 'open', k: s.initial === 'open' ? 1 : 0, solid: solid(992000, this.gates.length, s.rect, { disabled: s.initial === 'open' }) }); break;
      case 'cell': this.cells.push({ spec: s, state: 'shut', t: 0, k: 0, solid: solid(993000, this.cells.length, s.rect) }); break;
      case 'ambush': this.ambushes.push({ spec: s, state: 'idle', wave: -1, t: 0 }); break;
    }
  }

  private freshTentacle(s: TentacleSpec): Tentacle {
    return { spec: s, state: s.sensor || s.ambush ? 'curled' : 'idle', t: 0, aim: Math.atan2(NORMAL[s.dir].y, NORMAL[s.dir].x), len: 0, max: s.reach, wait: 0.35, awake: 0, hurt: false };
  }

  get used(): boolean { return this.tissues.length + this.tentacles.length + this.gates.length + this.cells.length + this.pulses.length + this.glands.length + this.sensors.length > 0; }
  gate(id: string): BioGate | undefined { return this.gates.find((g) => g.spec.id === id); }
  core(id: string): BioCore | undefined { return this.cores.find((g) => g.spec.id === id); }
  cell(id: string): Cell | undefined { return this.cells.find((g) => g.spec.id === id); }
  ambush(id: string): Ambush | undefined { return this.ambushes.find((g) => g.spec.id === id); }

  /** Save: membranes that were opened for good, ambushes that were survived. */
  restore(objects: readonly string[]): void {
    for (const a of this.ambushes) if (objects.includes(a.spec.id)) this.settle(a);
    for (const g of this.gates) if (objects.includes(g.spec.id)) this.openNow(g);
  }
  private settle(a: Ambush): void {
    a.state = 'done';
    for (const id of a.spec.gates) { const g = this.gate(id); if (g) this.openNow(g); }
    const cells = a.spec.waves.flat();
    for (const id of cells) { const c = this.cell(id); if (c) { c.state = 'open'; c.k = 1; c.solid.disabled = true; } }
    const list = this.w.enemyMgr.list;
    for (let i = list.length - 1; i >= 0; i--) if (cells.includes(list[i].spawn.cell ?? '')) list.splice(i, 1);
  }
  private openNow(g: BioGate): void {
    g.open = true; g.k = 1; g.solid.disabled = true;
    for (const c of this.cores) if (g.spec.cores?.includes(c.spec.id)) c.dead = true;
  }

  /** Cells whose subjects are gone for good stand open. */
  emptyCells(): void {
    for (const c of this.cells) if (c.state === 'shut' && !this.w.enemies.some((e) => e.spawn.cell === c.spec.id)) { c.state = 'open'; c.k = 1; c.solid.disabled = true; }
  }

  // ------------------------------------------------------------------ before anybody moves

  preUpdate(time: number): void {
    if (!this.used) return;
    this.clock = time;
    for (const t of this.tissues) this.breathe(t, time);
    for (const g of this.gates) this.updateGate(g);
    for (const c of this.cells) this.updateCell(c);
    for (const q of this.pulses) this.updatePulse(q);
    for (const a of this.ambushes) this.updateAmbush(a);
  }

  /** Where the wall of tissue is at growth k. */
  static tissueRect(s: TissueSpec, k: number): AABB {
    const r = s.rect, d = s.size * k;
    if (s.dir === 'right') return { x: r.x, y: r.y, w: r.w + d, h: r.h };
    if (s.dir === 'left') return { x: r.x - d, y: r.y, w: r.w + d, h: r.h };
    if (s.dir === 'down') return { x: r.x, y: r.y, w: r.w, h: r.h + d };
    return { x: r.x, y: r.y - d, w: r.w, h: r.h + d };
  }
  static tissueState(s: TissueSpec, time: number): { phase: TissuePhase; t: number; k: number; cycle: number } {
    const c = s.cycle, total = c.rest + c.warn + c.grow + c.hold + c.shrink, at = time + (c.offset ?? 0), cycle = Math.floor(at / total);
    let u = at - cycle * total;
    if (u < c.rest) return { phase: 'rest', t: u / c.rest, k: 0, cycle };
    if ((u -= c.rest) < c.warn) return { phase: 'warn', t: u / c.warn, k: 0, cycle };
    if ((u -= c.warn) < c.grow) { const q = u / c.grow; return { phase: 'grow', t: q, k: q * q * (3 - 2 * q), cycle }; }
    if ((u -= c.grow) < c.hold) return { phase: 'hold', t: u / c.hold, k: 1, cycle };
    const q = (u - c.hold) / c.shrink;
    return { phase: 'shrink', t: q, k: 1 - q * q * (3 - 2 * q), cycle };
  }

  private breathe(o: Tissue, time: number): void {
    const s = o.spec, was = o.phase, st = Bio.tissueState(s, time), sol = o.solid, p = this.w.player;
    o.phase = st.phase; o.t = st.t; o.k = st.k; o.cycle = st.cycle;
    Object.assign(sol, Bio.tissueRect(s, st.k));
    if (was !== st.phase) {
      const x = sol.x + sol.w / 2, y = Math.max(sol.y, Math.min(sol.y + sol.h, p.cy));
      if (st.phase === 'warn') this.sound('tissueWarn', x, y);
      if (st.phase === 'grow') this.sound('tissueGrow', x, y);
    }
    if (st.phase === 'rest' && o.soft && !overlaps(sol, p.box)) o.soft = false;
    sol.disabled = o.soft;
    if (o.soft || st.phase !== 'grow') return;
    for (const e of this.w.enemies) if (!e.def.stationary && !e.caged && overlaps(sol, e.box)) this.push(o, e.box);
    if (!p.dead && this.inside(sol, p.box) && !this.push(o, p.box)) { o.soft = true; sol.disabled = true; }
  }
  private inside(a: AABB, b: AABB): boolean { return b.x < a.x + a.w - EPS && b.x + b.w > a.x + EPS && b.y < a.y + a.h - EPS && b.y + b.h > a.y + EPS; }
  /** Out of the growing wall, the way it grows; false: there is no room. */
  private push(o: Tissue, b: AABB): boolean {
    const c = this.w.collision, s = o.solid, d = o.spec.dir;
    if (d === 'right') c.moveX(b, s.x + s.w - b.x); else if (d === 'left') c.moveX(b, s.x - (b.x + b.w));
    else if (d === 'down') c.moveY(b, s.y + s.h - b.y, true); else c.moveY(b, s.y - (b.y + b.h));
    return !this.inside(s, b);
  }

  private updateGate(g: BioGate): void {
    const s = g.spec, w = this.w, it = s.item && w.gimmicks.atItems.find((q) => q.item === s.item);
    if (!g.open && ((s.cores?.length && s.cores.every((id) => this.core(id)?.dead)) || (it && it.taken))) this.openGate(g, true);
    if (!g.open && g.solid.disabled && !overlaps(grown(g.solid, 2), w.player.box)) g.solid.disabled = false;
    g.k = Math.max(0, Math.min(1, g.k + (g.open ? FIXED_DT / GATE.melt : -FIXED_DT / GATE.shut)));
    if (g.open && g.k > 0.45) g.solid.disabled = true;
  }
  private openGate(g: BioGate, keep: boolean): void {
    if (g.open) return;
    g.open = true;
    const r = g.spec.rect, x = r.x + r.w / 2, y = r.y + r.h / 2;
    this.sound('membraneOpen', x, y);
    if (this.near(x, y)) for (let i = 0; i < 5; i++) this.w.fx.burst(x, r.y + (r.h * (i + 0.5)) / 5, 9, i % 2 ? '#7a1f2c' : '#5f8a58', 150, 0.6, 420, 3);
    if (keep) this.w.events.push({ type: 'object', id: g.spec.id });
  }

  /** The door says what is coming; a cell with a trigger opens by itself. */
  openCell(id: string): void { const c = this.cell(id); if (c && c.state === 'shut') { c.state = 'warn'; c.t = 0; this.sound('cellAlarm', c.solid.x, c.solid.y + c.solid.h); } }
  private updateCell(c: Cell): void {
    const s = c.spec, w = this.w;
    if (c.state === 'shut') { if (s.trigger && !w.player.dead && overlaps(s.trigger, w.player.box)) this.openCell(s.id); return; }
    c.t += FIXED_DT;
    if (c.state === 'warn') {
      if (c.t < (s.delay ?? 0) + CELL.warn) return;
      c.state = 'open'; c.t = 0;
      this.sound('cellOpen', c.solid.x, c.solid.y + c.solid.h);
    }
    if (c.k >= 1) return;
    c.k = Math.min(1, c.k + FIXED_DT / CELL.open);
    if (c.k > 0.7 && !c.solid.disabled) {
      c.solid.disabled = true;
      for (const e of w.enemies) if (e.spawn.cell === s.id && e.caged) {
        e.free(); e.leaving = true;
        e.alert = 'combat'; e.awareness = 1.5; e.aiTimer = 0; e.cooldown = 34;
        e.lastSeen = { x: w.player.cx, y: w.player.cy };
        this.sound('failureCry', e.cx, e.cy);
      }
    }
  }

  private updatePulse(q: Pulse): void {
    const s = q.spec, p = this.w.player, b = p.box, sol = q.solid;
    q.t += FIXED_DT;
    const on = !p.dead && b.x + b.w > sol.x + 1 && b.x < sol.x + sol.w - 1 && Math.abs(b.y + b.h - sol.y) <= 2 && p.vel.y >= 0;
    if (q.state === 'whole') { q.k = 1; if (on) { q.state = 'stir'; q.t = 0; this.sound('pulseStir', s.x, s.y); } }
    else if (q.state === 'stir') { if (q.t >= s.stay) { q.state = 'gone'; q.t = 0; sol.disabled = true; this.sound('pulseGone', s.x, s.y); } }
    else if (q.state === 'gone') { q.k = Math.max(0, 1 - q.t / PULSE.shrink); if (q.t >= s.gone) { q.state = 'back'; q.t = 0; } }
    else { q.k = Math.min(1, q.t / PULSE.grow); if (q.k >= 1) { q.state = 'whole'; q.t = 0; sol.disabled = false; } }
  }

  private updateAmbush(a: Ambush): void {
    const s = a.spec, w = this.w, p = w.player;
    if (a.state === 'idle') {
      if (p.dead || !overlaps(s.trigger, p.box)) return;
      a.state = 'run'; a.wave = -1; a.t = 0;
      for (const id of s.gates) { const g = this.gate(id); if (g) g.open = false; }
      w.events.push({ type: 'zoneLock', id: s.id, label: s.label });
      w.sounds.push('labAlarm');
      return;
    }
    if (a.state !== 'run') return;
    a.t += FIXED_DT;
    if (a.wave < 0) { if (a.t >= AMBUSH.first) this.wave(a, 0); return; }
    const ids = s.waves[a.wave], alive = w.enemies.some((e) => ids.includes(e.spawn.cell ?? '') && !e.down);
    if (alive) { a.t = 0; return; }
    if (a.t < AMBUSH.pause) return;
    if (a.wave + 1 < s.waves.length) { this.wave(a, a.wave + 1); return; }
    a.state = 'done';
    for (const id of s.gates) { const g = this.gate(id); if (g) this.openGate(g, false); }
    w.events.push({ type: 'object', id: s.id }, { type: 'zoneClear', id: s.id });
    w.sounds.push('zoneClear');
  }
  private wave(a: Ambush, n: number): void { a.wave = n; a.t = 0; for (const id of a.spec.waves[n]) this.openCell(id); }
  private stands(by?: { id: string; wave: number }): boolean { if (!by) return true; const a = this.ambush(by.id); return !!a && a.state === 'run' && a.wave >= by.wave; }

  // ------------------------------------------------------------------ after everybody has moved

  postUpdate(): void {
    if (!this.used) return;
    this.touchTissue();
    this.updateSensors();
    for (const t of this.tentacles) this.updateTentacle(t);
    for (const g of this.glands) this.updateGland(g);
    this.updatePatches();
    this.updateCores();
  }

  private touchTissue(): void {
    const w = this.w, p = w.player;
    if (p.dead) return;
    for (const o of this.tissues) {
      if ((o.phase !== 'grow' && o.phase !== 'hold') || o.hurt === o.cycle || o.k < 0.08 || !overlaps(grown(o.solid, 1.5), p.box)) continue;
      const n = NORMAL[o.spec.dir], side = n.x || (p.cx < o.solid.x + o.solid.w / 2 ? -1 : 1);
      if (w.combatSys.hurtPlayer(o.spec.damage, p.cx - side * 12, { flow: n, knockbackX: n.x ? 190 : 130, knockbackY: n.y > 0 ? 120 : -170 }) !== 'ignored') { o.hurt = o.cycle; w.fx.burst(p.cx - n.x * 10, p.cy - n.y * 30, 10, '#a83246', 150, 0.35, 260, 2); }
    }
  }

  private updateSensors(): void {
    const w = this.w, c = w.combat, p = w.player;
    const swung = c.attacksStarted !== this.swings || w.thread.spinHitbox.rects.length > 0;
    this.swings = c.attacksStarted;
    for (const s of this.sensors) {
      const r = grown(s.spec.rect, SENSOR.near);
      if (s.t === null) {
        const shot = w.combatSys.projectiles.some((q) => q.team === 'player' && !q.dead && overlaps(s.spec.rect, { x: q.x - 4, y: q.y - 4, w: 8, h: 8 }));
        if (!p.dead && ((swung && overlaps(r, p.box)) || c.hitbox.rects.some((h) => overlaps(h, s.spec.rect)) || shot)) { s.t = 0; s.fired = false; this.sound('sensorWake', s.spec.rect.x + s.spec.rect.w / 2, s.spec.rect.y + s.spec.rect.h / 2); }
        continue;
      }
      s.t += FIXED_DT;
      if (!s.fired && s.t >= s.spec.delay) { s.fired = true; for (const t of this.tentacles) if (t.spec.sensor === s.spec.id) { t.awake = s.spec.awake; if (t.state === 'curled') { t.state = 'idle'; t.t = 0; t.wait = 0.25; } } }
      if (s.t >= s.spec.delay + s.spec.awake) s.t = null;
    }
  }

  /** The bend of the blow: from its root to its tip, straight, `len` long. */
  static tip(t: Tentacle): { x: number; y: number } { return { x: t.spec.x + Math.cos(t.aim) * t.len, y: t.spec.y + Math.sin(t.aim) * t.len }; }
  private feels(t: Tentacle): boolean {
    const s = t.spec, p = this.w.player, n = NORMAL[s.dir], dx = p.cx - s.x, dy = p.cy - s.y;
    if (p.dead || p.move === 'locked' || Math.hypot(dx, dy) > s.reach + 6 || !this.near(s.x, s.y)) return false;
    if (Math.abs(wrap(Math.atan2(dy, dx) - Math.atan2(n.y, n.x))) > TENTACLE.arc) return false;
    return lineOfSight(this.w.collision, { x: s.x + n.x * 6, y: s.y + n.y * 6 }, { x: p.cx, y: p.cy });
  }
  private updateTentacle(t: Tentacle): void {
    const s = t.spec, w = this.w, p = w.player, T = TENTACLE, n = NORMAL[s.dir], base = Math.atan2(n.y, n.x);
    if (t.awake > 0) t.awake -= FIXED_DT;
    if (s.ambush) { const on = this.stands(s.ambush); if (on && t.state === 'curled') { t.state = 'idle'; t.t = 0; t.wait = 0.7; } else if (!on && t.state === 'idle') { t.state = 'curled'; t.t = 0; } }
    t.t += FIXED_DT;
    switch (t.state) {
      case 'curled': t.len = 0; t.aim = base; return;
      case 'idle':
        t.len = Math.min(T.idle, t.t * 90);
        t.aim = base + Math.sin(this.clock * 1.7 + s.x) * 0.35;
        if (s.sensor && t.awake <= 0) { t.state = 'curled'; t.t = 0; return; }
        if (t.wait > 0) { t.wait -= FIXED_DT; return; }
        if (this.feels(t)) { t.state = 'windup'; t.t = 0; this.sound('tentacleWarn', s.x, s.y); }
        return;
      case 'windup':
        if (t.t < s.windup - T.lock) { // it draws back and turns to her; from here on the direction stays
          if (p.dead) { t.state = 'idle'; t.t = 0; t.wait = s.rest; return; }
          t.aim = base + Math.max(-T.arc, Math.min(T.arc, wrap(Math.atan2(p.cy - s.y, p.cx - s.x) - base)));
        }
        t.len = T.idle * (1 - 0.45 * Math.min(1, t.t / (s.windup - T.lock)));
        if (t.t < s.windup) return;
        t.state = 'out'; t.t = 0; t.hurt = false;
        { const d = { x: Math.cos(t.aim), y: Math.sin(t.aim) }; t.max = Math.min(s.reach, raycast(w.collision, { x: s.x + n.x * 3, y: s.y + n.y * 3 }, d, s.reach)?.distance ?? s.reach); }
        this.sound('tentacleStrike', s.x, s.y);
        return;
      case 'out': t.len = Math.max(t.len, t.max * Math.min(1, t.t / T.out)); this.lash(t); if (t.t >= T.out) { t.state = 'stay'; t.t = 0; } return;
      case 'stay': this.lash(t); if (t.t >= T.stay) { t.state = 'back'; t.t = 0; } return;
      case 'back': t.len = Math.max(0, t.max * (1 - t.t / T.back)); if (t.t >= T.back) { t.state = 'idle'; t.t = 0; t.wait = s.rest; } return;
    }
  }
  private lash(t: Tentacle): void {
    const p = this.w.player, b = p.box, r = TENTACLE.r, d = { x: Math.cos(t.aim), y: Math.sin(t.aim) };
    if (t.hurt || p.dead) return;
    for (let l = 8; l <= t.len; l += 5) {
      const x = t.spec.x + d.x * l, y = t.spec.y + d.y * l;
      if (x + r <= b.x || x - r >= b.x + b.w || y + r <= b.y || y - r >= b.y + b.h) continue;
      if (this.w.combatSys.hurtPlayer(t.spec.damage, x - d.x * 20, { at: { x, y }, flow: d, knockbackX: 170, knockbackY: d.y > 0.7 ? -90 : -160 }) !== 'ignored') t.hurt = true;
      return;
    }
  }

  private updateGland(g: Gland): void {
    const s = g.spec;
    if (!this.near(s.x, s.y) || !this.stands(s.ambush)) { g.swell = Math.max(0, g.swell - FIXED_DT * 2); g.t = Math.min(g.t, s.every - GLAND.swell - 0.2); return; }
    const was = g.t;
    g.t += FIXED_DT;
    const from = s.every - GLAND.swell;
    if (was < from && g.t >= from) this.sound('acidSwell', s.x, s.y);
    g.swell = g.t < from ? Math.max(0, g.swell - FIXED_DT * 4) : Math.min(1, (g.t - from) / GLAND.swell);
    if (g.t < s.every) return;
    g.t = 0;
    const n = NORMAL[s.dir], a = (s.aim * Math.PI) / 180;
    this.spit(s.x + n.x * 14, s.y + n.y * 14, Math.cos(a) * s.speed, Math.sin(a) * s.speed, s.gravity ?? 0, s.damage);
  }
  /** One corrosive drop in the air. */
  spit(x: number, y: number, vx: number, vy: number, gravity: number, damage: number, owner?: number): void {
    const pr = this.w.combatSys.enemyShot('acid', x, y, vx, vy, damage, GLAND.r, GLAND.life);
    pr.gravity = gravity; pr.owner = owner;
    this.sound('acidShot', x, y);
  }
  /** A drop has hit a surface: that strip is corrosive for a while. */
  splash(x: number, y: number, n: { x: number; y: number }, damage: number): void {
    const c = this.w.collision, along = { x: Math.abs(n.y), y: Math.abs(n.x) };
    // only as far as there is surface under it and nothing in the way
    const free = (d: number): boolean => !!c.solidAt(x - n.x * 4 + along.x * d, y - n.y * 4 + along.y * d) && !c.solidAt(x + n.x * 5 + along.x * d, y + n.y * 5 + along.y * d);
    let a = 0, b = 0;
    while (a < ACID.half && free(-(a + 4))) a += 4;
    while (b < ACID.half && free(b + 4)) b += 4;
    const mid = (b - a) / 2, half = Math.max(6, (a + b) / 2), cx = x + along.x * mid, cy = y + along.y * mid, th = ACID.thick;
    const rect = along.x ? { x: cx - half, y: n.y < 0 ? cy - th : cy, w: half * 2, h: th } : { x: n.x < 0 ? cx - th : cx, y: cy - half, w: th, h: half * 2 };
    this.patches.push({ x: cx, y: cy, n: { x: Math.sign(n.x), y: Math.sign(n.y) }, half, t: 0, rect, damage });
    if (this.patches.length > ACID.max) this.patches.shift();
    this.sound('acidSplash', x, y);
    this.w.fx.burst(x + n.x * 2, y + n.y * 2, 12, '#b8e84a', 150, 0.4, 420, 2);
  }
  private updatePatches(): void {
    const w = this.w, b = w.player.box;
    for (const q of this.patches) {
      q.t += FIXED_DT;
      if (q.t < ACID.arm || q.t > ACID.life - 0.3 || w.player.dead || !overlaps(grown(q.rect, 0.6), b)) continue;
      w.combatSys.hurtPlayer(q.damage, w.player.cx - (q.n.x || -w.player.facing) * 10, { flow: 'all', knockbackX: q.n.x ? 170 : 110, knockbackY: q.n.y > 0 ? 80 : -210 });
    }
    if (this.patches.some((q) => q.t >= ACID.life)) this.patches.splice(0, this.patches.length, ...this.patches.filter((q) => q.t < ACID.life));
  }

  private updateCores(): void {
    const w = this.w, c = w.combat, swing = [...c.hitbox.rects, ...w.thread.spinHitbox.rects];
    for (const o of this.cores) {
      if (o.flash > 0) o.flash--;
      if (o.dead) continue;
      const s = o.spec, n = NORMAL[s.dir], m = { x: s.x + n.x * 9, y: s.y + n.y * 9 }, r = { x: m.x - CORE.r, y: m.y - CORE.r, w: CORE.r * 2, h: CORE.r * 2 };
      let hit = 0;
      if (swing.length && o.by !== c.attacksStarted && swing.some((h) => overlaps(h, r)) && (lineOfSight(w.collision, { x: w.player.cx, y: w.player.cy }, m) || lineOfSight(w.collision, { x: w.player.cx, y: w.player.box.y + 8 }, m))) { hit = CORE.blade; o.by = c.attacksStarted; }
      for (const q of w.combatSys.projectiles) if (!hit && q.team === 'player' && !q.dead && overlaps({ x: q.x - q.radius, y: q.y - q.radius, w: q.radius * 2, h: q.radius * 2 }, r)) { hit = CORE.needle; if (q.group !== 'bomb') q.dead = true; }
      if (!hit) continue;
      o.hp -= hit; o.flash = 8;
      this.sound('coreHit', m.x, m.y);
      w.fx.burst(m.x, m.y, 9, '#e8506a', 170, 0.3, 260, 2);
      if (o.hp > 0) continue;
      o.dead = true;
      this.sound('coreBurst', m.x, m.y);
      w.camera.shake(1.6 * w.tuning.shakeScale, 9);
      for (const [col, k, v] of [['#c8283e', 18, 230], ['#ffb0b8', 8, 150], ['#7fae62', 12, 190]] as const) w.fx.burst(m.x, m.y, k, col, v, 0.55, 420, 3);
      w.fx.ring(m.x, m.y, 40, 0.3, '#ff8a9a');
    }
  }

  /** After a death: everything starts anew; what was opened for good stays open. */
  onRespawn(): void {
    if (!this.used) return;
    for (const t of this.tissues) { t.hurt = -1; t.soft = false; t.solid.disabled = false; }
    this.tentacles.forEach((t, i) => { this.tentacles[i] = this.freshTentacle(t.spec); });
    for (const s of this.sensors) { s.t = null; s.fired = false; }
    for (const g of this.glands) { g.t = -(g.spec.offset ?? 0); g.swell = 0; }
    this.patches.length = 0;
    for (const q of this.pulses) { q.state = 'whole'; q.t = 0; q.k = 1; q.solid.disabled = false; }
    for (const a of this.ambushes) if (a.state === 'run') { a.state = 'idle'; a.wave = -1; a.t = 0; for (const id of a.spec.gates) { const g = this.gate(id); if (g) { g.open = g.spec.initial === 'open'; g.k = g.open ? 1 : 0; g.solid.disabled = g.open; } } }
    for (const g of this.gates) if (!g.open && g.spec.cores) for (const c of this.cores) if (g.spec.cores?.includes(c.spec.id)) { c.dead = false; c.hp = CORE.hp; }
    for (const c of this.cells) {
      const here = this.w.enemies.some((e) => e.spawn.cell === c.spec.id);
      c.state = here ? 'shut' : 'open'; c.t = 0; c.k = here ? 0 : 1; c.solid.disabled = !here;
    }
  }
}
