/**
 * Words of MEMORIES. `PLACE_INFO` and `MEMORIES_TEXT` are the user's own wording: do not reword.
 *
 * `TEMP_*` is TEMPORARY: short lines standing in until the user writes the real recollections. To replace them, change
 * this file only. A line may name another `era` / `expression` / `speaker` of config/Standings, and `cast` of a place puts
 * figures of the past (her, him) into the recollection once there are pictures of them.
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
}

export const PLACE_INFO: Readonly<Record<PlaceId, PlaceInfo>> = {
  shooting_range: {
    id: 'shooting_range', name: '사격장', en: 'SHOOTING RANGE', kind: 'NEW WEAPON — RANGED', ability: '실 총', code: 'THREAD GUN',
    text: '남편과 함께 사격 연습을 하며 시간을 보냈던 장소.', icon: 'gun',
    head: 'NEW WEAPON', effect: '쏘는 순간 앞쪽 직선에 닿는 권총. 다시 쏘기까지 0.6초가 걸린다.', command: 'ESC → WEAPONS에서 장착 · X 발사',
  },
  breakwater: {
    id: 'breakwater', name: '바닷가 방파제', en: 'BREAKWATER', kind: 'NEW WEAPON — MELEE', ability: '실 창', code: 'THREAD SPEAR',
    text: '남편과 함께 낚시를 하며 바다를 바라보았던 장소.', icon: 'spear',
    head: 'NEW WEAPON', effect: '멀리까지 닿는 창. 높이가 좁고 2연격으로 찌른다.', command: 'ESC → WEAPONS에서 장착 · X 찌르기',
  },
  mountain_observatory: {
    id: 'mountain_observatory', name: '산 정상 전망대', en: 'MOUNTAIN OBSERVATORY', kind: 'NEW TECHNIQUE', ability: '차지 근거리 공격', code: 'CHARGED MELEE ATTACK',
    text: '남편과 함께 산을 오르고 휴식을 취했던 장소.', icon: 'charge',
    head: 'NEW TECHNIQUE', effect: '실에 힘을 모았다가 한 번에 내보낸다. 실 검은 차지 베기, 실 창은 차지 찌르기.', command: '지상에서 X를 길게 눌렀다가 놓기',
  },
};

export const MEMORIES_TEXT = {
  title: 'MEMORIES',
  sub: '추억',
  ask: '방문할 장소를 두 곳 선택하십시오.',
  confirm: '선택 확정',
  chosen: '선택한 능력',
  empty: '선택하지 않음',
  full: '방문할 장소는 두 곳까지입니다.',
  notYet: '두 곳을 선택해야 합니다.',
  toDoor: '오른쪽 출입구 — MEMORIES',
  outing: 'MEMORIES',
  leave: '떠난다',
  leaveAsk: '이곳을 떠나시겠습니까?',
  leaveOptions: ['떠난다.', '더 둘러본다.'],
  leaveGuide: '입구 또는 이 자리에서 떠날 수 있습니다.',
  ok: '확인',
  command: '커맨드',
} as const;

const w = (text: string): LineData => ({ speaker: 'widow', text });

/** TEMPORARY: before the first choice, and back at the hideout after the last place. */
export const TEMP_REST_START: readonly LineData[] = [w('...몸이 무겁네. 며칠은 쉬어야겠어.'), w('오랜만에, 그곳에나 가 볼까.')];
export const TEMP_REST_END: readonly LineData[] = [w('...충분히 쉬었어. 이제 돌아갈 시간이야.')];

/** A figure of the past in a recollection. `src`: a sheet of `cells` pictures side by side; x, y: its feet in the world. */
export interface MemoryCast { who: 'husband' | 'pastWidow'; src: string; cells: number; ticks: number; x: number; y: number; flip?: boolean }

export interface MemoryScript {
  /** By spot id. */
  looks: Readonly<Record<string, readonly LineData[]>>;
  /** The recollection: what is said over each view of the place, and when she is back. */
  recall: readonly (readonly LineData[])[];
  after: readonly LineData[];
  cast: readonly MemoryCast[];
}

/** TEMPORARY lines of the places. */
export const TEMP_SCRIPTS: Readonly<Record<PlaceId, MemoryScript>> = {
  shooting_range: {
    looks: {
      entrance: [w('오랜만이네. 여긴 그대로야.')],
      chairs: [w('차례를 기다리는 동안에도, 내기 얘기뿐이었지.')],
      targets: [w('가운데에 더 많이 맞힌 쪽이 이기는 내기였어.')],
    },
    recall: [[w('여기서 나란히 서서 쐈었지.')], [w('숨을 멈추고, 겨누고, 당긴다.')]],
    after: [w('...손은 아직 기억하고 있어. 이 감각이라면, 실로도.')],
    cast: [],
  },
  breakwater: {
    looks: {
      road: [w('여기까지 온 건 오랜만이네.')],
      rail: [w('바람이 차네.')],
      port: [w('작은 항구. 불이 하나둘 켜지고 있어.')],
      tackle: [w('낚시 도구... 손에 쥐던 무게가 떠올라.')],
    },
    recall: [[w('여기 끝에 앉아서, 바다만 보고 있었지.')], [w('길게 뻗고, 버틴다. 닿을 거리에서 놓치지 않게.')]],
    after: [w('...실도, 그렇게 뻗을 수 있어.')],
    cast: [],
  },
  mountain_observatory: {
    looks: {
      trail: [w('...아직 어둡네.')],
      sign: [w('정상까지... 천천히 가도 되겠지.')],
      bench: [w('그때도 여기서 쉬었다 가자고 했었지. 난 서두르기만 했고.')],
      sunrise: [w('...해가 뜬다.')],
    },
    recall: [[w('빨리 오르는 것만 생각했어. 쉬는 건 낭비라고.')], [w('힘은 모아 두었다가, 필요한 순간에 쓰면 되는 거였네.')]],
    after: [w('...한 번에 쏟아내지 말고, 실에 모은다.')],
    cast: [],
  },
};
