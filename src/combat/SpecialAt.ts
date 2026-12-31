import { AT_ABILITIES, ATTR_IDS, allAbsorbed, type AbsorbSave, type AttrId } from '../config/AtAbilities';

/** Ticks a gauge stays lit after a use / a refill. */
export const GAUGE_LIT = 45;

/**
 * Special AT in play: one amount per absorbed ability, apart from HP and ordinary AT. Nothing refills it by itself.
 * `keep()` at a checkpoint, `back()` on starting again there.
 */
export class SpecialAt {
  private now: Partial<Record<AttrId, number>> = {};
  private kept: Partial<Record<AttrId, number>> = {};
  /** Ticks left of the light on a gauge, and what last happened to it. */
  readonly lit: Partial<Record<AttrId, { t: number; gain: boolean }>> = {};
  /** Uses so far (tests). */
  uses = 0;
  /** Lesson: what it takes is given back. */
  free = false;

  /** Share of the base cost that is taken (AT 초전도; set by the world). */
  share: () => number = () => 1;

  constructor(s: AbsorbSave = allAbsorbed()) { this.load(s); }

  load(s: AbsorbSave): void {
    this.now = {};
    for (const id of s.owned) this.now[id] = s.gauge[id] ?? AT_ABILITIES[id].max;
    this.keep();
  }

  get owned(): AttrId[] { return ATTR_IDS.filter((id) => this.now[id] !== undefined); }
  has(id: AttrId): boolean { return this.now[id] !== undefined; }
  amount(id: AttrId): number { return this.now[id] ?? 0; }
  max(id: AttrId): number { return AT_ABILITIES[id].max; }
  /** What one use takes now: for every technique, for the screen as well. Never free. */
  cost(id: AttrId): number { return Math.max(1, Math.ceil(AT_ABILITIES[id].cost * this.share())); }
  can(id: AttrId): boolean { return this.has(id) && this.amount(id) >= this.cost(id); }

  /** One use: true = paid. Never below zero, never half paid. */
  use(id: AttrId): boolean {
    this.lit[id] = { t: GAUGE_LIT, gain: false };
    if (!this.can(id)) return false;
    this.now[id] = this.amount(id) - (this.free ? 0 : this.cost(id));
    this.uses++;
    return true;
  }

  /** Recovery item: every owned ability by `n`. Returns what the best of them really got. */
  add(n: number): number {
    let got = 0;
    for (const id of this.owned) {
      const v = Math.min(this.max(id), this.amount(id) + n);
      got = Math.max(got, v - this.amount(id));
      this.now[id] = v;
      this.lit[id] = { t: GAUGE_LIT, gain: true };
    }
    return got;
  }

  keep(): void { this.kept = { ...this.now }; }
  back(): void { this.now = { ...this.kept }; }
  /** For the save: as it stood at the last checkpoint. */
  get checkpoint(): Partial<Record<AttrId, number>> { return { ...this.kept }; }

  tick(): void { for (const id of ATTR_IDS) { const l = this.lit[id]; if (l && --l.t <= 0) delete this.lit[id]; } }
}
