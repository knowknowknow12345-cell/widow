import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import { PLACE_IDS, type PlaceId } from './MemoriesText';
import { confirmPlace, placeState } from './Memories';
import type { RaidSave } from './RaidSave';

/** Seconds: the screen opens; the thread runs across and takes the picture with it. */
export const MEMORIES_OPEN = 0.9;
export const THREAD_CROSS = 1.5;

/** The choice of the one place (MEMORIES 선택 화면). DOM-free; `MemoriesRenderer` draws it. */
export class MemoriesMenu {
  readonly sounds: string[] = ['ambienceStop', 'bgmRest'];
  time = 0;
  /** A card (index of PLACE_IDS), or the button under them. */
  cursor = 0;
  onButton = false;
  chosen: PlaceId | null = null;
  /** The question before it is for good: null, or the answer the cursor is on (0: goes, 1: thinks again). */
  ask: number | null = null;
  /** Seconds since something was refused, and what. */
  refused: { t: number; why: 'done' | 'locked' | 'notYet' } | null = null;
  /** Seconds since the choice was confirmed. */
  crossing: number | null = null;
  private left = false;

  constructor(readonly save: RaidSave, private cb: { save(d: RaidSave): void; go(): void; back(): void }) {
    this.cursor = Math.max(0, PLACE_IDS.findIndex((p) => this.stateOf(p) === 'open'));
  }

  stateOf(p: PlaceId): ReturnType<typeof placeState> { return placeState(this.save.memories, p); }

  update(input: InputState): void {
    this.time += FIXED_DT;
    if (this.refused && (this.refused.t += FIXED_DT) > 1.8) this.refused = null;
    if (this.left) return;
    if (this.crossing !== null) {
      this.crossing += FIXED_DT;
      if (this.crossing >= THREAD_CROSS) { this.left = true; this.cb.go(); }
      return;
    }
    if (this.time < MEMORIES_OPEN * 0.5) return;
    const ok = input.pressed('jump') || input.pressed('confirm'), back = input.pressed('pause');
    if (this.ask !== null) {
      if (back || (ok && this.ask === 1)) { this.ask = null; this.sounds.push('menu'); }
      else if (input.pressed('up') || input.pressed('down')) { this.ask = 1 - this.ask; this.sounds.push('menu'); }
      else if (ok) this.confirm();
      return;
    }
    if (back) { this.left = true; this.sounds.push('menu'); this.cb.back(); return; }
    const side = (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0), at = this.cursor, was = this.onButton;
    if (side && !this.onButton) this.cursor = Math.max(0, Math.min(PLACE_IDS.length - 1, this.cursor + side));
    if (input.pressed('down')) this.onButton = true;
    else if (this.onButton && (input.pressed('up') || side)) this.onButton = false;
    if (this.cursor !== at || this.onButton !== was) { this.sounds.push('menu'); return; }
    if (!ok) return;
    if (this.onButton) this.question(); else this.pick(PLACE_IDS[this.cursor]);
  }

  /** One place at a time: another one takes its place. Z on the chosen one goes on to the question. */
  private pick(p: PlaceId): void {
    const s = this.stateOf(p);
    if (s !== 'open') { this.refuse(s); return; }
    if (this.chosen === p) { this.question(); return; }
    this.chosen = p;
    this.sounds.push('atEquip');
  }

  private question(): void {
    if (!this.chosen) { this.refuse('notYet'); return; }
    this.ask = 0;
    this.sounds.push('confirm');
  }

  private confirm(): void {
    if (!this.chosen || !confirmPlace(this.save, this.chosen)) { this.ask = null; this.refuse('notYet'); return; }
    this.cb.save(this.save); // from here on the choice stands
    this.crossing = 0;
    this.sounds.push('threadCross', 'bgmFade');
  }

  private refuse(why: 'done' | 'locked' | 'notYet'): void { this.refused = { t: 0, why }; this.sounds.push('atFull'); }
}
