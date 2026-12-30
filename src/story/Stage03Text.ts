import type { CallLine } from './RoutesText';

/**
 * STAGE 03 (중공업 제련 시설): the user's lines and titles, word for word. Do not reword, add or drop any
 * (`tests/stage03story.test.ts` compares them with the specification).
 */
export const STAGE03_TITLE = { code: 'STAGE 03', route: 'MATERIAL ROUTE', name: '중공업 제련 시설' } as const;

/** Who speaks at the disposal line: the loudspeakers have no picture. */
export type ScrapLine = readonly [who: 'broadcast' | 'widow', text: string];
export const BROADCAST = '시설 안내 방송';

/** The informant, when she stands outside (명세 6). */
export const ENTRY_LINES: readonly CallLine[] = [
  ['informant', '겉으로는 그냥 고철 처리장이야. 산업 폐기물도 처리하고, 금속도 재활용하고.'],
  ['widow', '실제로는?'],
  ['informant', 'AT 장비를 재활용하는 곳이지. 망가진 로봇부터 실패한 실험체까지 전부 저기로 보내더군.'],
  ['widow', '실험체도 재활용한다고?'],
  ['informant', '놈들한테는 사람도 자원이니까.'],
  ['widow', '……역겹네.'],
  ['informant', '그리고 조심해. 요즘 네 덕분에 저쪽 경계가 장난이 아니거든.'],
  ['widow', '얼마나 심한데?'],
  ['informant', '네가 지금까지 상대했던 깡통들이랑은 좀 다를 거야. AT 무장을 본격적으로 쓰기 시작했어.'],
  ['widow', '부숴 보면 알겠지.'],
  ['informant', '그래. 뭐, 네가 그렇지.'],
];

/** 명세 10.3: the belt starts after the second line, speeds up after the last. */
export const SCRAP_LINES: readonly ScrapLine[] = [
  ['broadcast', '미등록 물질 감지.'],
  ['broadcast', '폐기물 자동 분류 시스템을 가동합니다.'],
  ['widow', '……날 고철 취급하는 거야?'],
  ['broadcast', '분쇄 및 재활용 공정을 시작합니다.'],
];

/** 명세 10.9. */
export const ESCAPED_LINES: readonly ScrapLine[] = [
  ['broadcast', '폐기물 처리 실패.'],
  ['broadcast', '미등록 물질 유실.'],
  ['widow', '누가 폐기물이래.'],
];

export const SCRAP_WARNING = { head: 'WARNING', name: 'SCRAP CRUSHER', sub: 'AUTOMATED DISPOSAL SYSTEM', order: '분쇄 시설에서 탈출하라!' } as const;
export const SCRAP_HUD = { name: 'SCRAP CRUSHER', progress: 'ESCAPE PROGRESS' } as const;
export const SCRAP_CLEAR = { head: 'MID BOSS CLEAR', text: 'SCRAP CRUSHER — ESCAPED' } as const;

/** The boss of the plant (최종보스 명세 12, 17.2, 20). Fixed wording, nothing added; `[who, text, expression?]`. */
export type FurnaceLine = readonly [who: 'furnace' | 'widow', text: string, expression?: string];
export const FURNACE_ENTRANCE: readonly FurnaceLine[] = [
  ['furnace', '아하…… 드디어 왔네?', 'grin'],
  ['widow', '네가 여기 책임자야?'],
  ['furnace', '그렇긴 한데, 뭐. 그런 건 별로 중요하지 않잖아?', 'grin'],
  ['furnace', '네가 여기저기 박살 내고 다닌다는 그 여자지?', 'taunt'],
  ['widow', '아포크라파에 관해 아는 걸 말해.'],
  ['furnace', '아포크라파?', 'flustered'],
  ['furnace', '아하하하! 오자마자 그런 재미없는 소리부터 할 거야?', 'laugh'],
  ['widow', '사람을 찾고 있어. 너희가 데려간 사람.'],
  ['furnace', '글쎄? 여기 들어오는 것들은 너무 많아서 말이지.', 'taunt'],
  ['furnace', '고철이든 사람이든, 어차피 다 녹여 버리면 똑같아.', 'grin'],
  ['widow', '……뭐라고?', 'irritated'],
  ['furnace', '오, 표정 좋다!', 'excited'],
  ['furnace', '그 표정이 보고 싶었어!', 'excited'],
  ['furnace', '자, 어디 한번 놀아 보자고!', 'laugh'],
  ['widow', '……미친년.', 'irritated'],
];
export const FURNACE_SHIFT: readonly FurnaceLine[] = [
  ['furnace', '하…… 하하……', 'tired'],
  ['furnace', '아하하하하하하!!', 'laugh'],
  ['furnace', '그래! 이거지!', 'excited'],
  ['furnace', '이딴 깡통들이랑 노는 것보다 훨씬 재밌잖아!', 'excited'],
  ['furnace', '아직 끝내지 마!', 'angry'],
  ['furnace', '좀 더 뜨겁게 놀아 보자고!!', 'laugh'],
  ['widow', '……정말 제정신이 아니네.', 'irritated'],
];
export const FURNACE_LAST: readonly FurnaceLine[] = [
  ['furnace', '하…… 하하……', 'tired'],
  ['furnace', '아…… 진짜…… 재밌었다……', 'tired'],
  ['widow', '아포크라파에 대해 말해.'],
  ['furnace', '아직도…… 그 얘기야……?', 'tired'],
  ['widow', '내가 찾는 사람이 어디 있는지 말해.'],
  ['furnace', '여기서 처리하는 건…… 놈들이 버린 것들뿐이야……', 'last'],
  ['furnace', '정작 중요한 것들은…… 우리한테 안 보내거든……', 'tired'],
  ['widow', '그게 어디냐고.'],
  ['furnace', '글쎄……', 'last'],
  ['furnace', '네가 직접…… 찾아봐……', 'last'],
  ['furnace', '다음에도…… 이렇게 놀면…… 좋겠는데……', 'last'],
  ['widow', '……쓸데없는 소리만.'],
];

export const FURNACE_CARD = { head: 'WARNING', kind: 'AT ABILITY USER', name: 'FURNACE' } as const;
export const FURNACE_PHASES = [{ no: 'PHASE 01', name: 'IGNITION' }, { no: 'PHASE 02', name: 'OVERHEAT' }] as const;

/** Result screen (최종보스 명세 24.1). */
export const ROUTE_RESULT = {
  head: 'MISSION CLEAR', boss: '최종보스', bossName: 'FURNACE', bossDone: '처치', mid: '중간보스', midName: 'SCRAP CRUSHER', midDone: '클리어',
  parts: 'AT 파츠', core: '최대 AT 증가 코어', ability: '신규 AT 능력', got: '획득', none: '없음', time: '플레이 시간', newAbility: 'NEW AT ABILITY',
} as const;
