import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import { PLACE_IDS, type PlaceId } from './MemoriesText';
import { confirmPlaces, openPlaces, placesToChoose } from './Memories';
import type { RaidSave } from './RaidSave';

/** Seconds: the screen opens; the thread runs across and takes the picture with it. */
export const MEMORIES_OPEN = 0.9;
export const THREAD_CROSS = 1.5;

/** The choice of the places (MEMORIES 선택 화면). DOM-free; `MemoriesRenderer` draws it. */
export class MemoriesMenu {
  readonly sounds: string[] = ['ambienceStop', 'bgmRest'];
  time = 0;
  /** 0–2: a card; 3: the button. */
  cursor = 0;
  /** In the order of the visits. */
  readonly chosen: PlaceId[] = [];
  /** Seconds since something was refused, and what. */
  refused: { t: number; why: 'full' | 'notYet' } | null = null;
  /** Seconds since the choice was confirmed. */
  crossing: number | null = null;
  readonly need: number;
  readonly open: readonly PlaceId[];
  private left = false;

  constructor(readonly save: RaidSave, private cb: { save(d: RaidSave): void; go(): void; back(): void }) {
    this.need = placesToChoose(save.memories);
    this.open = openPlaces(save.memories);
    this.cursor = Math.max(0, PLACE_IDS.indexOf(this.open[0]));
  }

  get ready(): boolean { return this.chosen.length === this.need; }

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
    if (input.pressed('pause')) { this.left = true; this.sounds.push('menu'); this.cb.back(); return; }
    const side = (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0), at = this.cursor;
    if (this.cursor < 3 && side) this.cursor = Math.max(0, Math.min(2, this.cursor + side));
    if (this.cursor < 3 && input.pressed('down')) this.cursor = 3;
    else if (this.cursor === 3 && (input.pressed('up') || side)) this.cursor = side > 0 ? 2 : side < 0 ? 0 : 1;
    if (this.cursor !== at) { this.sounds.push('menu'); return; }
    if (!input.pressed('jump') && !input.pressed('confirm')) return;
    if (this.cursor < 3) this.toggle(PLACE_IDS[this.cursor]); else this.confirm();
  }

  private toggle(p: PlaceId): void {
    const i = this.chosen.indexOf(p);
    if (i >= 0) { this.chosen.splice(i, 1); this.sounds.push('atUnequip'); return; }
    if (!this.open.includes(p) || this.ready) { this.refuse('full'); return; }
    this.chosen.push(p);
    this.sounds.push('atEquip');
  }

  private confirm(): void {
    if (!this.ready || !confirmPlaces(this.save, this.chosen)) { this.refuse('notYet'); return; }
    this.cb.save(this.save); // from here on the choice stands
    this.crossing = 0;
    this.sounds.push('threadCross', 'bgmFade');
  }

  private refuse(why: 'full' | 'notYet'): void { this.refused = { t: 0, why }; this.sounds.push('atFull'); }
}
