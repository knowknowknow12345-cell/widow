import type { AttrId } from '../config/AtAbilities';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import { overlaps, type AABB, type Solid } from '../physics/Collision';
import type { AttrObjectSpec, Rect } from './GimmickData';

/**
 * Things of a stage that answer to an absorbed AT ability, and to nothing else. Each one knows its attribute, how
 * it is set off (gravity: the field reaches it on the screen; flame: the burning blow itself touches it), what
 * becomes of it and whether that is kept. An ordinary blow, a technique without special AT, the wire: no answer.
 */
export type AttrPhase = 'whole' | 'going' | 'done';

/** Seconds into the change: what blocked the way stops blocking (`open`), nothing moves any more (`end`), pieces come off (`crack`). */
export const ATTR_CHANGE: Record<AttrObjectSpec['look'], { crack: number; open: number; end: number; start: string; go: string }> = {
  weakCeiling: { crack: 0.35, open: 1.05, end: 2.4, start: 'ceilingShake', go: 'ceilingFall' },
  ladder: { crack: 0.12, open: 0.7, end: 0.95, start: 'ladderRoll', go: 'ladderStop' },
  ice: { crack: 0.1, open: 1.4, end: 1.7, start: 'meltAway', go: 'meltDone' },
  compound: { crack: 0.1, open: 1.5, end: 1.8, start: 'meltAway', go: 'meltDone' },
  atMatter: { crack: 0.1, open: 1.3, end: 1.6, start: 'meltAway', go: 'meltDone' },
  waste: { crack: 0.1, open: 1.4, end: 2, start: 'burnAway', go: 'burnDone' },
  rope: { crack: 0.1, open: 0.7, end: 1.3, start: 'burnAway', go: 'containerHit' },
  heatDevice: { crack: 0.1, open: 0.8, end: 1, start: 'burnAway', go: 'lever' },
};
/** Burns (black, ash) or melts (steam, drops). */
export const BURNS: readonly AttrObjectSpec['look'][] = ['waste', 'rope', 'heatDevice'];
/** The ladder that has come down: how wide it is to hold on to. */
export const LADDER_W = 12;

export interface AttrObject {
  spec: AttrObjectSpec;
  phase: AttrPhase;
  /** Seconds since it was set off. */
  t: number;
  /** What blocks the way until it is open; for a ladder, what she holds on to afterwards. */
  solid: Solid;
  /** A rope's load: where it is now. */
  held: Solid | null;
  opened: boolean;
}

export class AttrObjects {
  readonly list: AttrObject[] = [];
  private clock = 0;

  constructor(private w: GameWorld, private sound: (id: string, x: number, y: number) => void) {}

  add(spec: AttrObjectSpec): void {
    const c = this.w.collision, i = this.list.length, ladder = spec.look === 'ladder', hangs = spec.look === 'rope' || spec.look === 'heatDevice';
    const solid: Solid = ladder
      ? { id: 980000 + i * 2, x: spec.to!.x, y: spec.to!.y, w: spec.to!.w, h: spec.to!.h, disabled: true }
      : { id: 980000 + i * 2, ...spec.rect, noThread: true, disabled: hangs };
    c.addDynamic(solid);
    let held: Solid | null = null;
    if (spec.look === 'rope') { held = { id: 980001 + i * 2, ...spec.from!, noThread: true }; c.addDynamic(held); }
    this.list.push({ spec, phase: 'whole', t: 0, solid, held, opened: false });
  }

  get(id: string): AttrObject | undefined { return this.list.find((o) => o.spec.id === id); }

  /** The gravity field: everything of this attribute inside `area`. Returns how many answered. */
  field(attribute: AttrId, area: AABB): number { return this.react((s) => s.attribute === attribute, area, true); }
  /** A paid blow of an attribute: only what it touches. */
  touch(attribute: AttrId, rects: readonly AABB[]): number {
    let n = 0;
    for (const r of rects) n += this.react((s) => s.attribute === attribute && s.attribute !== 'gravity', r, false);
    return n;
  }

  private react(who: (s: AttrObjectSpec) => boolean, area: AABB, screen: boolean): number {
    let n = 0;
    for (const o of this.list) {
      if (o.phase !== 'whole' || !who(o.spec) || !overlaps(area, o.spec.rect)) continue;
      if (screen && o.spec.within && !overlaps(o.spec.within, this.w.player.box)) continue;
      o.phase = 'going';
      o.t = 0;
      n++;
      const m = this.middle(o.spec.rect);
      this.sound(ATTR_CHANGE[o.spec.look].start, m.x, m.y);
      if (!o.spec.again) this.w.events.push({ type: 'object', id: o.spec.id });
    }
    return n;
  }

  private middle(r: Rect): { x: number; y: number } { return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

  preUpdate(): void {
    this.clock += FIXED_DT;
    for (const o of this.list) {
      if (o.phase === 'going') this.change(o);
      else if (o.phase === 'whole' && o.spec.look === 'weakCeiling') this.strain(o);
    }
  }

  /** It hardly holds: dust, a crumb of rust, a groan of metal now and then. */
  private strain(o: AttrObject): void {
    const w = this.w, r = o.spec.rect, tick = Math.round(this.clock * 60);
    if (tick % 34 === 0) w.fx.particles.push({ x: r.x + 6 + w.fx.rand() * (r.w - 12), y: r.y + r.h + 5, vx: 0, vy: 12, life: 0.9, maxLife: 0.9, color: tick % 68 ? '#8f7a66' : '#6b5344', size: 1, gravity: 170 });
    if (tick % 260 === 0) {
      this.sound('ceilingCreak', r.x + r.w / 2, r.y + r.h);
      for (let i = 0; i < 5; i++) w.fx.particles.push({ x: r.x + r.w * (0.25 + w.fx.rand() * 0.5), y: r.y + r.h + 6, vx: (w.fx.rand() - 0.5) * 20, vy: 10, life: 1, maxLife: 1, color: i % 2 ? '#a5603a' : '#8f7a66', size: i ? 1 : 2, gravity: 420 });
    }
  }

  private change(o: AttrObject): void {
    const w = this.w, c = ATTR_CHANGE[o.spec.look], r = o.spec.rect, fx = w.fx, was = o.t;
    o.t += FIXED_DT;
    const passed = (at: number) => was < at && o.t >= at, tick = Math.round(o.t * 60), m = this.middle(r);
    if (o.spec.look === 'weakCeiling') {
      if (o.t < c.open && tick % 3 === 0) fx.particles.push({ x: r.x + fx.rand() * r.w, y: r.y + r.h + 4, vx: (fx.rand() - 0.5) * 40, vy: 30, life: 0.9, maxLife: 0.9, color: tick % 6 ? '#8f7a66' : '#c9ccd6', size: tick % 6 ? 1 : 2, gravity: 700 });
      if (passed(c.crack)) w.camera.shake(3 * w.tuning.shakeScale, 40);
    } else if (o.spec.look !== 'ladder') {
      const burns = BURNS.includes(o.spec.look), left = 1 - Math.min(1, o.t / c.open), h = burns ? r.h : r.h * left;
      if (o.t < c.open && tick % 2 === 0) {
        const x = r.x + fx.rand() * r.w, y = r.y + r.h - fx.rand() * h;
        if (burns) fx.particles.push({ x, y, vx: (fx.rand() - 0.5) * 26, vy: -40 - fx.rand() * 60, life: 0.5, maxLife: 0.5, color: ['#ff4a1e', '#ffb03a', '#2a211d'][tick % 3], size: tick % 4 ? 1 : 2, gravity: -90 });
        else fx.particles.push(tick % 4 ? { x, y, vx: 0, vy: 20, life: 0.6, maxLife: 0.6, color: o.spec.look === 'ice' ? '#9fe0f4' : o.spec.look === 'atMatter' ? '#b48cff' : '#ff9a4a', size: 1, gravity: 700 } : { x, y, vx: (fx.rand() - 0.5) * 20, vy: -30 - fx.rand() * 30, life: 0.8, maxLife: 0.8, color: '#d5dbe2', size: 2, gravity: -30 });
      }
    }
    if (o.held && o.t > 0.45) this.lower(o);
    if (passed(c.open)) {
      this.open(o);
      this.sound(c.go, m.x, m.y);
      if (o.spec.look === 'weakCeiling') {
        const floor = this.floorUnder(r);
        w.camera.shake(5 * w.tuning.shakeScale, 26);
        for (let i = 0; i < 26; i++) fx.particles.push({ x: r.x + fx.rand() * r.w, y: floor - 4, vx: (fx.rand() - 0.5) * 190, vy: -20 - fx.rand() * 60, life: 0.8, maxLife: 0.8, color: i % 3 ? '#8f7a66' : '#5c5048', size: i % 4 ? 2 : 3, gravity: 60 });
      }
      if (o.spec.look === 'ladder') w.camera.shake(1.5 * w.tuning.shakeScale, 8);
    }
    if (o.t >= c.end) o.phase = 'done';
  }

  /** The load of a burnt rope comes down (it never presses her into the floor: it waits). */
  private lower(o: AttrObject): void {
    const s = o.held!, y = Math.min(o.spec.to!.y, s.y + 420 * FIXED_DT);
    if (!overlaps({ x: s.x, y, w: s.w, h: s.h }, this.w.player.box)) s.y = y;
    if (s.y < o.spec.to!.y - 0.5) o.t = Math.min(o.t, ATTR_CHANGE.rope.open - FIXED_DT);
  }

  floorUnder(r: Rect): number {
    const c = this.w.collision, x = r.x + r.w / 2;
    for (let y = r.y + r.h + 6; y < r.y + r.h + 420; y += 4) { const s = c.solidAt(x, y); if (s) return s.y; }
    return r.y + r.h + 200;
  }

  private open(o: AttrObject): void {
    if (o.opened) return;
    o.opened = true;
    o.solid.disabled = o.spec.look !== 'ladder';
    for (const id of o.spec.opens ?? []) this.w.gimmicks.setDoor(id, true);
  }

  private settle(o: AttrObject): void {
    o.phase = 'done';
    o.t = ATTR_CHANGE[o.spec.look].end;
    if (o.held) o.held.y = o.spec.to!.y;
    this.open(o);
  }

  /** Save: what had changed before is as it was left. */
  restore(ids: readonly string[]): void { for (const o of this.list) if (ids.includes(o.spec.id)) this.settle(o); }

  /** Starting again: a change under way has happened; what is marked `again` is whole once more. */
  onRespawn(): void {
    for (const o of this.list) {
      if (o.phase === 'whole') continue;
      if (!o.spec.again) { this.settle(o); continue; }
      o.phase = 'whole'; o.t = 0; o.opened = false;
      o.solid.disabled = o.spec.look === 'ladder' || o.spec.look === 'rope' || o.spec.look === 'heatDevice';
      if (o.held) o.held.y = o.spec.from!.y;
      for (const id of o.spec.opens ?? []) this.w.gimmicks.setDoor(id, false);
    }
  }
}
