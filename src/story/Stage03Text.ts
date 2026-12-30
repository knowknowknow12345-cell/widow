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

/** Interface notes, not story: the hall behind the last gate is not made yet. */
export const FINAL_GATE_NOTE = '최종 구역은 아직 준비 중입니다.';
