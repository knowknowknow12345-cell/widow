import { PART_IDS, partsCost, togglePart, type AtPartsSave, type PartId } from '../config/AtParts';
import { FIXED_DT } from '../core/GameTime';
import type { InputState } from '../core/Actions';

/** Fixed text of the customising screen and its first visit (AT 파츠 명세 23–31). */
export const CUSTOMIZE_TEXT = {
  title: 'CUSTOMIZE',
  sub: '주인공 세팅',
  full: 'AT 용량이 부족합니다.',
  empty: '소유한 AT 파츠가 없습니다.',
} as const;

/** Explanations of the first visit, one after the other; the last one stays until the scanner is on. */
export const CUSTOMIZE_LESSON = [
  'AT 파츠는 기존 능력에 새로운 효과를 부여하는 특수한 장치입니다.',
  '각 AT 파츠는 일정량의 AT 용량을 사용합니다.',
  '최대 AT 용량을 초과하여 파츠를 장착할 수 없습니다.',
  'AT 파츠는 아지트의 커스터마이징 화면에서 장착하거나 해제할 수 있습니다.',
  '정보상에게 받은 스캐너를 장착해 보세요.',
] as const;
export const CUSTOMIZE_LESSON_DONE = ['스캐너 장착 완료.', '스테이지를 탐색하여 새로운 AT 파츠를 발견할 수 있습니다.'] as const;

/** Pages of the screen. Only the AT parts exist; another kind of setting = another entry with its own page. */
export const CUSTOMIZE_SECTIONS = [{ id: 'parts', label: 'AT PARTS' }] as const;

export const CUSTOMIZE_OPEN_SECONDS = 0.22;

/**
 * The customising screen at the sofa. It works on the save's parts and tells the owner when something
 * changed. DOM-free; the hideout director opens it, feeds it and stops the game under it.
 */
export class CustomizeMenu {
  readonly sounds: string[] = [];
  section = 0;
  selected = 0;
  /** 0..1 opening (picture only). */
  open = 0;
  /** Seconds since the last refusal (null: none shown). */
  refused: number | null = null;
  /** Seconds since a part was put on or taken off (the gauge flashes). */
  changed = Infinity;
  /** First visit: index in `CUSTOMIZE_LESSON`, then in `CUSTOMIZE_LESSON_DONE`; null = no lesson. */
  lesson: { step: number; done: boolean } | null;
  time = 0;

  constructor(readonly parts: AtPartsSave, lesson: boolean, private onChange: (equipped: PartId | null) => void) {
    this.lesson = lesson ? { step: 0, done: false } : null;
  }

  /** Owned parts, always in the same order. */
  get list(): PartId[] { return PART_IDS.filter((id) => this.parts.owned.includes(id)); }
  get used(): number { return partsCost(this.parts.equipped); }

  get lessonText(): string | null {
    const l = this.lesson;
    return l ? (l.done ? CUSTOMIZE_LESSON_DONE : CUSTOMIZE_LESSON)[l.step] : null;
  }
  /** The lesson waits for Z to go on (not for the part). */
  get lessonWaits(): boolean { const l = this.lesson; return !!l && !(l.done ? l.step === CUSTOMIZE_LESSON_DONE.length - 1 : l.step === CUSTOMIZE_LESSON.length - 1); }
  /** ESC is the next thing to press. */
  get guideOut(): boolean { return !!this.lesson?.done && !this.lessonWaits; }

  /** False: closed. */
  update(input: InputState): boolean {
    this.time += FIXED_DT;
    this.open = Math.min(1, this.open + FIXED_DT / CUSTOMIZE_OPEN_SECONDS);
    this.changed += FIXED_DT;
    if (this.refused !== null && (this.refused += FIXED_DT) > 1.8) this.refused = null;
    if (input.pressed('pause')) { this.sounds.push('menu'); return false; }
    const ok = input.pressed('jump') || input.pressed('confirm');
    if (this.lesson && this.lessonWaits) {
      if (ok && this.open >= 1) { this.lesson.step++; this.sounds.push('confirm'); }
      return true;
    }
    const turn = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0), list = this.list;
    if (turn && list.length) {
      const i = Math.max(0, Math.min(list.length - 1, this.selected + turn));
      if (i !== this.selected) { this.selected = i; this.sounds.push('menu'); }
    } else if (ok && list[this.selected]) this.toggle(list[this.selected]);
    return true;
  }

  private toggle(id: PartId): void {
    const r = togglePart(this.parts, id);
    if (r === 'none') return;
    if (r === 'full') { this.refused = 0; this.sounds.push('atFull'); return; }
    this.refused = null;
    this.changed = 0;
    if (r === 'on') this.sounds.push('atEquip'); else this.sounds.push('atUnequip');
    if (r === 'on' && id === 'scanner' && this.lesson && !this.lesson.done) this.lesson = { step: 0, done: true };
    this.onChange(r === 'on' ? id : null);
  }
}
