/**
 * Words of MEMORIES. `PLACE_INFO` and `MEMORIES_TEXT` are the user's own wording: do not reword.
 * `TEMP_*` is TEMPORARY: short lines standing in until the user writes them. To replace them, change this file only.
 */
import type { LineData } from './Speakers';

export const PLACE_IDS = ['shooting_range', 'breakwater', 'mountain_observatory'] as const;
export type PlaceId = (typeof PLACE_IDS)[number];

export interface PlaceInfo {
  id: PlaceId;
  name: string;
  /** Under the name when she arrives. */
  en: string;
  kind: string;
  ability: string;
  code: string;
  text: string;
  /** Icon of assets/weapons/icons. */
  icon: 'gun' | 'spear' | 'charge';
  /** The card when it is hers. */
  head: string;
  effect: string;
  command: string;
  /** Only from this period on (places added later); left out: from the first. */
  from?: number;
}

export const PLACE_INFO: Readonly<Record<PlaceId, PlaceInfo>> = {
  shooting_range: {
    id: 'shooting_range', name: '사격장', en: 'SHOOTING RANGE', kind: 'NEW WEAPON — RANGED', ability: '실 총', code: 'THREAD GUN',
    text: '남편과 함께 사격 연습을 하며 시간을 보냈던 장소.', icon: 'gun',
    head: 'NEW WEAPON', effect: '기본 피해량 10의 즉발형 원거리 무기.', command: 'ESC → WEAPONS에서 장착 · X 발사',
  },
  breakwater: {
    id: 'breakwater', name: '바닷가 방파제', en: 'BREAKWATER', kind: 'NEW WEAPON — MELEE', ability: '실 창', code: 'THREAD SPEAR',
    text: '남편과 함께 낚시를 하며 바다를 바라보았던 장소.', icon: 'spear',
    head: 'NEW WEAPON', effect: '긴 공격 사거리를 활용하여 적과 거리를 유지할 수 있는 근거리 무기.', command: 'ESC → WEAPONS에서 장착 · X 찌르기',
  },
  mountain_observatory: {
    id: 'mountain_observatory', name: '산 정상 전망대', en: 'MOUNTAIN OBSERVATORY', kind: 'NEW TECHNIQUE', ability: '차지 근거리 공격', code: 'CHARGED MELEE ATTACK',
    text: '남편과 함께 산을 오르고 휴식을 취했던 장소.', icon: 'charge',
    head: 'NEW TECHNIQUE', effect: '장착 중인 근거리 무기의 차지 공격을 발동한다.\n실 검: 차지 베기 / 실 창: 차지 찌르기', command: 'X 버튼을 길게 누른 후 해제',
  },
};

export const MEMORIES_TEXT = {
  title: 'MEMORIES',
  sub: '추억',
  where: '어디로 갈까……',
  ask: '방문할 장소를 한 곳 선택하십시오.',
  confirm: '선택 확정',
  empty: '선택하지 않음',
  sure: ['이 장소를 방문하시겠습니까?', '이번 휴식 기간에는 한 곳만 방문할 수 있습니다.'],
  sureOptions: ['방문한다', '다시 생각한다'],
  completed: 'COMPLETED',
  locked: '잠김',
  /** Why a card or the button does nothing. */
  done: '이미 방문한 장소입니다.',
  lockedWhy: '아직 방문할 수 없습니다.',
  notYet: '한 곳을 선택해야 합니다.',
  toDoor: '오른쪽 출입구 — MEMORIES',
  outing: 'MEMORIES',
  back: '돌아가기',
  again: '추억을 다시 본다',
  leaveAsk: '이제 돌아갈까……',
  leaveOptions: ['돌아간다', '조금 더 머무른다'],
  leaveGuide: '장소를 더 둘러보거나, 입구 또는 ‘돌아가기’에서 돌아갈 수 있습니다.',
  skip: 'C 길게 — 건너뛰기',
  ok: '확인',
  command: '커맨드',
} as const;

const w = (text: string): LineData => ({ speaker: 'widow', text });

/** TEMPORARY: before the first choice, and back at the hideout after the last place. */
export const TEMP_REST_START: readonly LineData[] = [w('...몸이 무겁네. 며칠은 쉬어야겠어.'), w('오랜만에, 그곳에나 가 볼까.')];
export const TEMP_REST_END: readonly LineData[] = [w('...충분히 쉬었어. 이제 돌아갈 시간이야.')];

/** TEMPORARY: what she says of the things in a place, by spot id. The recollections are in MemoryScenes.ts. */
export const TEMP_LOOKS: Readonly<Record<PlaceId, Readonly<Record<string, readonly LineData[]>>>> = {
  shooting_range: {
    entrance: [w('오랜만이네. 여긴 그대로야.')],
    chairs: [w('차례를 기다리는 동안에도, 내기 얘기뿐이었지.')],
    targets: [w('가운데에 더 많이 맞힌 쪽이 이기는 내기였어.')],
  },
  breakwater: {
    road: [w('여기까지 온 건 오랜만이네.')],
    rail: [w('바람이 차네.')],
    port: [w('작은 항구. 불이 하나둘 켜지고 있어.')],
    tackle: [w('낚시 도구... 손에 쥐던 무게가 떠올라.')],
  },
  mountain_observatory: {
    trail: [w('...아직 어둡네.')],
    sign: [w('정상까지... 천천히 가도 되겠지.')],
    bench: [w('그때도 여기서 쉬었다 가자고 했었지. 난 서두르기만 했고.')],
    sunrise: [w('...해가 뜬다.')],
  },
};
