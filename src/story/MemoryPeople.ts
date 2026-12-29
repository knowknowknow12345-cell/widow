import { MEMORY_MOTIONS, type MemoryClip } from '../animation/MemoryActor';
import type { PlaceId } from './MemoriesText';

/** Something in the hands. */
export type Held = 'rod' | 'poles' | 'box' | 'bottle' | 'pistol' | 'fish';

/** Anyone in a MEMORIES place who is not Widow: where, which way, what the body does. Picture only: no box, no hits, no talk. */
export class Figure {
  clip: MemoryClip = 'idle';
  /** In the clip, 0..1 (loops go on counting). */
  u = 0;
  /** 0..1: kick of the last shot; seconds since it (flash, smoke, the mark on the target). */
  kick = 0;
  shotAge = 99;
  shots = 0;
  seat: number | undefined;
  held: Held | null = null;
  constructor(public look: string, public x: number, public facing: 1 | -1 = 1) {}

  play(clip: MemoryClip, u = 0): void { if (clip !== this.clip) { this.clip = clip; this.u = u; } }
  shoot(): void { this.kick = 1; this.shotAge = 0; this.shots++; }
  /** `speed` px/s of a walk: the steps follow the ground. */
  tick(dt: number, speed = 0): void {
    const m = MEMORY_MOTIONS[this.clip];
    this.u += m.stride ? speed * dt / m.stride : dt / m.duration;
    this.kick = Math.max(0, this.kick - dt / 0.2);
    this.shotAge += dt;
  }
}

type Routine = readonly (readonly [MemoryClip, number])[];
export interface ExtraDef {
  look: string;
  x: number;
  facing?: 1 | -1;
  /** Seconds he is ahead in what he does: nobody moves in step with anybody. */
  ahead: number;
  /** Stays: one thing after the other. */
  routine?: Routine;
  /** Walks to and fro; at the ends, and at `stops`, `routine` once. */
  walk?: { x0: number; x1: number; speed: number; clip: MemoryClip; stops?: readonly number[] };
  /** Walks along with the one before in the list, this far from him. */
  beside?: number;
  /** Shoots: seconds between shots, shots in a row, seconds of rest. */
  range?: { every: readonly [number, number]; row: number; rest: readonly [number, number] };
  seat?: number;
  /** Own folding chair. */
  chair?: boolean;
  held?: Held;
  /** Ground under the feet, when it is not the path (behind a counter), and where the counter cuts the figure off. */
  y?: number;
  cut?: number;
  /** How solid, 0.5–0.7. */
  alpha: number;
  /** In the way of the past: gone altogether during the recollection. */
  yields?: boolean;
}

/** The other people. Mostly old ones at the sea and on the mountain, young ones at the range. */
export const EXTRAS: Readonly<Record<PlaceId, readonly ExtraDef[]>> = {
  breakwater: [
    { look: 'pier_grandma', x: 250, ahead: 2.1, walk: { x0: 170, x1: 760, speed: 17, clip: 'walk', stops: [430] }, routine: [['look', 4.5], ['stretch', 3.6]], alpha: 0.62 },
    { look: 'pier_husband', x: 640, ahead: 0.6, walk: { x0: 330, x1: 1190, speed: 20, clip: 'arm', stops: [830] }, routine: [['look', 5]], alpha: 0.66 },
    { look: 'pier_wife', x: 611, ahead: 1.5, beside: -29, alpha: 0.66 },
    { look: 'pier_watcher', x: 566, ahead: 1.2, routine: [['leanBack', 11], ['gazeBack', 5]], alpha: 0.6 },
    { look: 'pier_watcher2', x: 902, ahead: 7.4, routine: [['gazeBack', 9], ['sideBack', 5], ['leanBack', 8]], alpha: 0.6 },
    { look: 'pier_fisher', x: 1236, ahead: 4.2, seat: 29, chair: true, held: 'rod', routine: [['fish', 12.6], ['cast', 2.4], ['fish', 8.4], ['cast', 2.4]], alpha: 0.68 },
    { look: 'pier_tackle', x: 1010, facing: -1, ahead: 3.3, walk: { x0: 700, x1: 1180, speed: 24, clip: 'carry' }, routine: [['carryIdle', 4]], held: 'box', alpha: 0.64 },
  ],
  mountain_observatory: [
    { look: 'peak_grandma', x: 300, ahead: 1.1, walk: { x0: 150, x1: 640, speed: 15, clip: 'walk', stops: [470] }, routine: [['look', 4], ['stretch', 3.6]], alpha: 0.64, yields: true },
    { look: 'peak_grandpa', x: 520, ahead: 2.7, walk: { x0: 330, x1: 1240, speed: 18, clip: 'poles', stops: [820] }, routine: [['poleIdle', 5]], held: 'poles', alpha: 0.66, yields: true },
    { look: 'peak_rest', x: 712, ahead: 3.6, seat: 20, held: 'bottle', routine: [['sitRest', 8.8], ['sitDrink', 3.4], ['sit', 7.6]], alpha: 0.66, yields: true },
    { look: 'peak_husband', x: 960, ahead: 0.4, walk: { x0: 850, x1: 1290, speed: 16, clip: 'walk', stops: [1160] }, routine: [['look', 5], ['stretch', 3.6]], alpha: 0.66 },
    { look: 'peak_wife', x: 930, ahead: 1.3, beside: -30, alpha: 0.66 },
    { look: 'peak_stretch', x: 1604, ahead: 5.2, routine: [['stretch', 7.2], ['reachUp', 7.6], ['look', 5]], alpha: 0.64 },
    { look: 'peak_viewer', x: 1712, ahead: 2.2, routine: [['gazeBack', 8.4], ['leanBack', 9.2], ['sideBack', 5]], alpha: 0.6 },
  ],
  shooting_range: [
    { look: 'range_staff', x: 396, ahead: 1.4, y: 252, cut: 212, routine: [['desk', 7.8], ['deskLook', 5]], alpha: 0.66 },
    { look: 'range_wait', x: 622, ahead: 2.6, routine: [['crossed', 7.2], ['watch', 3.2], ['idle', 5]], alpha: 0.64 },
    { look: 'range_rest', x: 776, facing: -1, ahead: 0.9, y: 298, seat: 27, held: 'bottle', routine: [['sitRest', 8.8], ['sitDrink', 3.4], ['sit', 5]], alpha: 0.66 },
    { look: 'range_man', x: 862, ahead: 0.3, held: 'pistol', range: { every: [1.1, 2], row: 5, rest: [4.5, 7] }, alpha: 0.68 },
    { look: 'range_man2', x: 1246, ahead: 2.9, held: 'pistol', range: { every: [1.5, 2.8], row: 4, rest: [5, 8] }, alpha: 0.68, yields: true },
    { look: 'range_woman', x: 1374, ahead: 5.4, held: 'pistol', range: { every: [0.9, 1.5], row: 6, rest: [6, 9] }, alpha: 0.68 },
  ],
};

export class Extra extends Figure {
  private step = 0;
  private left: number;
  private going: 1 | -1;
  /** On the way (walkers) or doing the next thing of the routine. */
  private walking: boolean;
  private rng: number;
  /** Shots until the rest; 0: resting. */
  private row: number;

  constructor(readonly def: ExtraDef, i: number) {
    super(def.look, def.x, def.facing ?? 1);
    this.seat = def.seat;
    this.held = def.held ?? null;
    this.going = this.facing;
    this.walking = !!def.walk;
    this.rng = i * 977 + 13;
    this.row = def.range?.row ?? 0;
    this.left = def.range ? 0.6 + def.ahead * 0.5 : def.routine?.[0][1] ?? 0;
    this.clip = def.range ? 'aimBack' : this.walking ? def.walk!.clip : def.routine?.[0][0] ?? 'walk';
    this.u = def.ahead / MEMORY_MOTIONS[this.clip].duration;
    if (!this.walking && !def.range) for (let t = def.ahead; t > 0; t -= 0.1) this.rest(0.1);
  }

  private random(a: number, b: number): number { this.rng = (this.rng * 16807 + 7) % 2147483647; return a + (b - a) * (this.rng % 9973) / 9973; }

  /** 0..1: comes into the picture softly when he is put somewhere else. */
  seen = 1;
  private to: number | null = null;
  /** Goes by, from x to `to`, then on with his own way (the old couple behind her at the sea). */
  pass(x: number, to: number): void { this.x = x; this.to = to; this.seen = 0; this.facing = this.going = to > x ? 1 : -1; this.walking = true; this.play(this.def.walk!.clip); }

  update(dt: number, lead: Extra | null, shot: () => void): void {
    const d = this.def, w = d.walk;
    this.seen = Math.min(1, this.seen + dt / 1.2);
    if (d.beside !== undefined && lead) {
      this.x = lead.x + d.beside; this.facing = lead.facing; this.seen = lead.seen;
      if (lead.walking) { this.play('walk', this.u); this.tick(dt, lead.def.walk!.speed); } else { this.play('look'); this.tick(dt); }
      return;
    }
    if (d.range) { this.fire(dt, d.range, shot); this.tick(dt); return; }
    if (!w || !this.walking) { this.rest(dt); this.tick(dt); return; }
    const from = this.x;
    this.x += this.going * w.speed * dt;
    this.tick(dt, w.speed);
    if (this.to !== null) {
      if ((this.to - this.x) * this.going > 0) return;
      this.to = null; // where he may have come from outside his way: back to it
    }
    const end = this.going > 0 ? this.x >= w.x1 : this.x <= w.x0;
    if (!end && !w.stops?.some((s) => (from - s) * (this.x - s) <= 0 && from !== s)) return;
    this.walking = false;
    if (end) this.going = this.going > 0 ? -1 : 1;
    this.left = d.routine![this.step % d.routine!.length][1];
    this.play(d.routine![this.step % d.routine!.length][0]);
  }

  private rest(dt: number): void {
    const r = this.def.routine;
    if (!r || (this.left -= dt) > 0) return;
    this.step++;
    if (this.def.walk) { this.walking = true; this.facing = this.going; this.play(this.def.walk.clip); return; }
    const [clip, s] = r[this.step % r.length];
    this.play(clip); this.left = s;
  }

  /** Aims, waits, shoots, waits; after a row the arms go down for a while. */
  private fire(dt: number, r: NonNullable<ExtraDef['range']>, shot: () => void): void {
    if ((this.left -= dt) > 0) return;
    if (!this.row) { this.row = r.row; this.play('aimBack'); this.left = this.random(1, 1.8); return; } // up again, and a breath
    this.shoot(); shot();
    if (--this.row) this.left = this.random(...r.every);
    else { this.left = this.random(...r.rest); this.resting = 0.7; }
  }
  /** Seconds until the arms go down after the last shot. */
  private resting = 0;
  override tick(dt: number, speed = 0): void {
    super.tick(dt, speed);
    if (this.resting > 0 && (this.resting -= dt) <= 0) this.play('lowBack');
  }
}

/** Everyone at a place. They only go on in their own time; nothing in the world knows of them. */
export class MemoryCrew {
  readonly all: readonly Extra[];
  constructor(id: PlaceId) { this.all = EXTRAS[id].map((d, i) => new Extra(d, i)); }
  update(dt: number, shot: (x: number) => void): void { this.all.forEach((e, i) => e.update(dt, i ? this.all[i - 1] : null, () => shot(e.x))); }
  find(look: string): Extra { return this.all.find((e) => e.look === look)!; }
}
