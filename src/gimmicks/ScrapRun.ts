import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import { type AABB, overlaps, type Solid } from '../physics/Collision';
import type { ConveyorSpec, ScrapCrateSpec, ScrapRunSpec } from './GimmickData';
import type { MovingSolids } from './MovingSolids';

/** How the disposal line behaves (px, px/s, shares of her running speed). */
export const SCRAP = {
  /** The saws reach this far into the screen from its left edge; what is left of the front is the machine. */
  front: 66,
  /** She is pushed on by nothing: past this share of the screen the camera goes along with her. */
  lead: 0.56,
  /** Tips of the teeth that do not count. */
  inset: 5,
  /** Change of the belt per second, and of the scroll. */
  beltRamp: 0.16, scrollRamp: 60,
  /** The crusher rolls in while the camera settles (s). */
  roll: 1.1,
  /** The last bulkhead slams once she is through (s). */
  slam: 0.22,
  /** The camera stops this far before the exit; the saws do not. */
  hold: 400,
  /** While the scene runs it rolls in to here (px before the start; harmless until the run), from this much further back, in so many seconds. */
  rest: 352, from: 190, rollIn: 2.4,
} as const;

export interface CrateState { spec: ScrapCrateSpec; solid: Solid; live: boolean; moving: boolean; vy: number; prevX: number; prevY: number }

/**
 * SCRAP CRUSHER (STAGE 03 명세 10): a disposal line that drags everything into its saws. No boss with hit points:
 * the screen is driven to the right, the belt runs to the left, the front of the machine is tied to the edge of
 * the screen (never out of sight) and kills on contact. Everything here is a function of where she is and of the
 * time since `begin`; `reset` puts all of it back. DOM-free: the director tells its story, the renderer draws it.
 */
export class ScrapRun {
  /** idle: waiting · ready: the scene runs, the machine is awake · run · clear: she is through · done: finished before this visit. */
  state: 'idle' | 'ready' | 'run' | 'clear' | 'done' = 'idle';
  /** Seconds since the run began. */
  time = 0;
  /** Left edge of the driven screen, and the front that kills. */
  left = 0;
  front = -1e9;
  /** Where the front was a tick ago (renderer), and for how long the machine has been awake (s). */
  prevFront = -1e9;
  awake = 0;
  /** Belt (share of her running speed) and scroll right now. */
  belt = 0;
  scroll = 0;
  leg = -1;
  /** 0 = open, 1 = shut. */
  gate = 0;
  closing = false;
  /** Bites of the machine (renderer: teeth flash, things chewed up). */
  chewed = 0;
  readonly crates: CrateState[] = [];
  readonly gateSolid: Solid;
  private viewY = 0;
  private slam = 0;

  constructor(private w: GameWorld, readonly spec: ScrapRunSpec, private belts: () => readonly ConveyorSpec[], private solids: MovingSolids, private setDoor: (id: string, open: boolean) => void) {
    spec.crates.forEach((c, i) => {
      const solid: Solid = { id: 980000 + i, x: c.x, y: c.y - c.h, w: c.w, h: c.h, disabled: true };
      w.collision.addDynamic(solid);
      this.crates.push({ spec: c, solid, live: false, moving: false, vy: 0, prevX: solid.x, prevY: solid.y });
    });
    const g = spec.exit;
    this.gateSolid = { id: 980900, x: g.x, y: g.y, w: g.w, h: 0.01, noThread: true, disabled: true };
    w.collision.addDynamic(this.gateSolid);
    this.reset();
  }

  /** Distance she has made, 0..1 (명세 10.5: from where she is, never from the time). */
  get progress(): number {
    if (this.state === 'clear' || this.state === 'done') return 1;
    return Math.max(0, Math.min(1, (this.w.player.cx - this.spec.start) / (this.spec.exit.x - this.spec.start)));
  }
  get running(): boolean { return this.state === 'run'; }
  /** The belt carries what stands on it. */
  get pulls(): boolean { return this.state === 'run' || (this.state === 'ready' && this.belt > 0); }
  /** How close the saws are, 0 (far) .. 1 (at her back). */
  get danger(): number { return this.state === 'run' ? Math.max(0, Math.min(1, 1 - (this.w.player.box.x - this.front) / 240)) : 0; }
  /** Where the screen is driven to (null: the camera is free). */
  get view(): { x: number; y: number } | null { return this.state === 'run' ? { x: this.left, y: this.viewY } : null; }

  /** The bulkhead behind her shuts, the lamps turn, the machine wakes. With a belt it carries; nothing kills yet. */
  wake(belt = 0): void {
    if (this.state !== 'idle' && this.state !== 'ready') return;
    if (this.state === 'idle') { this.state = 'ready'; this.setDoor(this.spec.door, false); for (const c of this.crates) this.place(c); }
    this.belt = belt; this.applyBelt();
  }

  begin(): void {
    if (this.state === 'run' || this.state === 'clear' || this.state === 'done') return;
    this.wake();
    this.state = 'run'; this.time = 0; this.leg = -1;
    this.left = Math.max(0, this.w.camera.x); this.viewY = this.w.camera.y;
    this.belt = this.spec.legs[0].belt * 0.4;
    this.front = Math.max(this.front, this.left - 20);
    this.w.events.push({ type: 'scrap', kind: 'begin', n: 0 });
  }

  /** Finished in an earlier visit: the line stands still, both ends are open. */
  finish(): void {
    this.reset();
    this.state = 'done';
  }

  reset(): void {
    if (this.state === 'done' || this.state === 'clear') { this.state = 'done'; this.gate = 0; this.closing = false; this.slam = 0; this.front = -1e9; this.belt = 0; this.applyBelt(); this.gateSolid.disabled = true; for (const c of this.crates) this.remove(c); this.setDoor(this.spec.door, true); return; }
    this.state = 'idle'; this.time = 0; this.awake = 0; this.left = 0; this.front = -1e9; this.belt = 0; this.scroll = 0; this.leg = -1; this.gate = 0; this.closing = false; this.chewed = 0; this.slam = 0;
    this.gateSolid.disabled = true;
    for (const c of this.crates) this.remove(c);
    this.applyBelt();
    this.setDoor(this.spec.door, true);
  }

  private place(c: CrateState): void { const s = c.solid; s.x = c.spec.x; s.y = c.spec.y - c.spec.h; s.disabled = false; c.live = true; c.moving = false; c.vy = 0; c.prevX = s.x; c.prevY = s.y; }
  private remove(c: CrateState): void { c.live = false; c.solid.disabled = true; c.solid.x = c.spec.x; c.solid.y = c.spec.y - c.spec.h; }

  private applyBelt(): void { const v = -this.belt * this.w.tuning.runSpeed; for (const b of this.belts()) if (b.run) b.speed = v; }

  snapshot(): void { this.prevFront = this.front; for (const c of this.crates) { c.prevX = c.solid.x; c.prevY = c.solid.y; } }

  /** Before anyone moves: belt, crates, the closing bulkhead. */
  preUpdate(): void {
    if (this.state === 'clear' || this.state === 'done') { this.shut(); return; }
    if (this.state === 'ready' && this.belt > 0) {
      this.awake += FIXED_DT;
      const k = Math.min(1, this.awake / SCRAP.rollIn);
      this.front = this.spec.start - SCRAP.rest - SCRAP.from * (1 - k) * (1 - k);
      if (Math.floor(this.awake * 2.5) !== Math.floor((this.awake - FIXED_DT) * 2.5)) this.w.sounds.push('scrapGrind');
    }
    if (this.state !== 'run') return;
    const w = this.w, p = w.player, legs = this.spec.legs, dt = FIXED_DT;
    this.time += dt;
    const at = Math.max(this.leg, legs.findIndex((l) => p.cx < l.to));
    if (at !== this.leg && at >= 0) { this.leg = at; if (this.time > 0.1) { w.events.push({ type: 'scrap', kind: 'leg', n: at }); w.sounds.push('scrapAlarm'); } }
    const l = legs[Math.max(0, this.leg)], to = (v: number, goal: number, step: number): number => (v < goal ? Math.min(goal, v + step) : Math.max(goal, v - step));
    this.belt = to(this.belt, l.belt, SCRAP.beltRamp * dt);
    this.scroll = to(this.scroll, l.scroll, SCRAP.scrollRamp * dt);
    this.applyBelt();
    for (const c of this.crates) if (c.live) this.moveCrate(c);
    this.shut();
  }

  private moveCrate(c: CrateState): void {
    const s = c.solid, col = this.w.collision, dt = FIXED_DT;
    if (!c.moving) { if (s.x > this.left + this.w.camera.viewW + 30) return; c.moving = true; }
    // on the belt it goes with it; past its end it falls
    const under = [s.x + 3, s.x + s.w / 2, s.x + s.w - 3].some((x) => { const h = col.solidAt(x, s.y + s.h + 2); return !!h && h !== s; });
    s.disabled = true;
    let dy = 0;
    if (under) c.vy = 0; else { c.vy = Math.min(700, c.vy + 1800 * dt); dy = c.vy * dt; }
    const dx = -this.belt * this.w.tuning.runSpeed * dt;
    const r = col.overlapsSolid({ x: s.x + dx, y: s.y + 2, w: s.w, h: s.h - 4 });
    s.disabled = false;
    if (r || s.y > this.spec.view + 420) { this.breakUp(c); return; } // against something bolted down
    this.solids.move(s, dx, dy, false, () => { this.breakUp(c); return false; });
  }

  private breakUp(c: CrateState): void {
    const s = c.solid, w = this.w;
    this.remove(c);
    w.fx.burst(s.x === c.spec.x ? c.prevX + s.w / 2 : s.x + s.w / 2, c.prevY + s.h / 2, 14, '#b06a3a', 190, 0.6, 500, 2);
    w.sounds.push('scrapBreak');
  }

  /** The bulkhead at the end comes down once she is near, and slams when she is through. */
  private shut(): void {
    const g = this.spec.exit, s = this.gateSolid, w = this.w, p = w.player, was = this.gate;
    if (this.state === 'run') {
      if (!this.closing && g.x - p.cx < g.closeFrom) { this.closing = true; w.sounds.push('scrapGate'); w.events.push({ type: 'scrap', kind: 'closing', n: 0 }); }
      if (this.closing) this.gate = Math.min(1, this.gate + FIXED_DT / g.closeTime);
    } else if (this.state === 'clear' && this.gate < 1) {
      this.gate = Math.min(1, this.gate + FIXED_DT / SCRAP.slam);
      if (this.gate >= 1) { w.sounds.push('scrapSlam'); w.camera.shake(5 * w.tuning.shakeScale, 18); for (let i = 0; i < 6; i++) w.fx.dust(g.x + g.w / 2, g.y + g.h, i % 2 ? 1 : -1, 4); }
    }
    s.disabled = this.gate <= 0;
    s.h = Math.max(0.01, g.h * this.gate);
    if (!s.disabled && this.gate !== was && overlaps(s, p.box) && !p.dead) { // under its edge: aside, never crushed
      const dir = p.cx > g.x + g.w / 2 - 8 ? 1 : -1;
      s.disabled = true;
      w.collision.moveX(p.box, dir > 0 ? g.x + g.w - p.box.x + 0.1 : g.x - p.box.x - p.box.w - 0.1);
      s.disabled = false;
    }
  }

  /** A thing lying in front of it is gone. */
  eats(b: AABB): boolean { return this.state === 'run' && b.x < this.front - SCRAP.inset && b.x > this.front - 700; }

  /** After everyone moved: the screen goes on, the front with it; what it touches is gone. */
  postUpdate(): void {
    if (this.state !== 'run') return;
    const w = this.w, p = w.player, g = this.spec.exit, dt = FIXED_DT, vw = w.camera.viewW;
    this.viewY += (this.spec.view - this.viewY) * Math.min(1, dt * 5);
    if (p.dead) return; // it stands still while she dies
    const cap = g.x + g.w + SCRAP.hold - vw;
    this.left = Math.max(this.left, Math.min(cap, Math.max(this.left + this.scroll * dt, p.cx - vw * SCRAP.lead > this.left ? this.left + Math.min(p.cx - vw * SCRAP.lead - this.left, 14) : 0)));
    const roll = Math.min(1, this.time / SCRAP.roll);
    this.front = this.left < cap ? Math.max(this.front, this.left - 20 + (SCRAP.front + 20) * roll) : Math.min(g.x - 2, this.front + this.scroll * dt);
    for (const c of this.crates) if (c.live && c.solid.x < this.front - 6) { this.chewed++; this.chew(c.solid.x + 10, c.solid.y + c.solid.h / 2); this.remove(c); }
    for (const e of w.enemies) if (!e.down && e.box.x < this.front - SCRAP.inset && e.box.x > this.front - 700 && e.box.y + e.box.h > g.y - 80 && e.spawn.x > this.spec.start) { e.hp = 0; e.incapacitate(); e.lost = true; this.chewed++; this.chew(e.cx, e.cy); }
    if (Math.floor(this.time * 2.5) !== Math.floor((this.time - dt) * 2.5)) w.sounds.push(this.danger > 0.55 ? 'scrapGrindNear' : 'scrapGrind');
    if (p.box.x < this.front - SCRAP.inset && w.combatSys.killPlayer()) {
      w.sounds.push('sawDeath');
      w.fx.burst(p.cx, p.cy, 30, '#ff4fa8', 240, 0.7, 320, 2);
      w.camera.shake(6 * w.tuning.shakeScale, 22);
      return;
    }
    if (p.box.x > g.x + g.w + 4) {
      this.state = 'clear'; this.front = -1e9; this.belt = 0; this.applyBelt();
      for (const c of this.crates) if (c.live) this.remove(c);
      w.events.push({ type: 'scrap', kind: 'clear', n: 0 });
    }
  }

  private chew(x: number, y: number): void {
    const w = this.w;
    w.sounds.push('scrapChew');
    w.camera.shake(2 * w.tuning.shakeScale, 8);
    w.fx.burst(x, y, 16, '#ffb060', 260, 0.5, 420, 2);
    w.fx.burst(x, y, 10, '#8a5a3c', 200, 0.8, 600, 3);
  }
}
