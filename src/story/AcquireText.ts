import { AT_CAPACITY_START, isCoreId, PARTS, type AtItemId } from '../config/AtParts';

/** What the screen says when an AT part or core is hers (AT 파츠 명세 16, 17, 19). Fixed wording. */
export const ACQUIRE_TEXT = {
  part: 'NEW AT PART ACQUIRED',
  cost: 'AT COST',
  core: 'AT CORE ACQUIRED',
  coreUp: 'AT CAPACITY UP',
  note: '획득한 AT 파츠는 아지트에서 장착할 수 있습니다.',
} as const;

/** Seconds: the thing glows and is drawn into her, then the card opens; it cannot be closed before `close`. */
export const ACQUIRE = { absorb: 0.75, close: 1.6, /** Seconds she cannot be hurt after control is back. */ safe: 0.75 } as const;

/** A core: the gauge of her AT capacity grows by one (seconds after the card opens, how long). */
export const GAUGE = { at: 0.2, seconds: 0.62 } as const;

export interface AcquireCard { head: string; core: boolean; code: string; name: string; text: string; foot: string }

/** `capacity`: the maximum after the item. */
export function acquireCard(id: AtItemId, capacity: number): AcquireCard {
  if (id === 'core_foundry') return { head: 'AT CAPACITY CORE', core: true, code: 'AT CAPACITY INCREASED', name: '최대 AT 증가', text: `${Math.max(AT_CAPACITY_START, capacity - 1)} → ${capacity}`, foot: '' };
  if (isCoreId(id)) return { head: ACQUIRE_TEXT.core, core: true, code: ACQUIRE_TEXT.coreUp, name: 'AT 코어', text: `${Math.max(AT_CAPACITY_START, capacity - 1)} → ${capacity}`, foot: '' };
  const p = PARTS[id];
  return { head: ACQUIRE_TEXT.part, core: false, code: p.code, name: p.name, text: p.origin ? `${p.origin} ${p.effect}` : p.effect, foot: `${ACQUIRE_TEXT.cost} : ${p.cost}` };
}
