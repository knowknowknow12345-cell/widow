/** Who speaks on the telephone. */
export type CallLine = readonly [who: 'informant' | 'widow', text: string];

/**
 * 정보상의 연락 (선택형 스테이지 명세 2.3): the first time she is back from a rest. The user's lines, word for
 * word: do not reword, add or drop any. The two of them talk plainly to each other (반말).
 */
export const CONTACT_LINES: readonly CallLine[] = [
  ['informant', '잘 쉬었냐?'],
  ['widow', '그럭저럭. 무슨 일이야?'],
  ['informant', '네가 좋아할 만한 소식이 있어.'],
  ['widow', '말해.'],
  ['informant', '천항그룹에서 확보한 자료를 좀 뒤져봤거든. 생각보다 재미있는 게 많더라.'],
  ['widow', '그 사람에 관한 정보는?'],
  ['informant', '아직 확실한 건 없어. 대신 놈들이랑 연결된 경로를 네 개 찾아냈어.'],
  ['widow', '네 개나?'],
  ['informant', '물자, 연구 자료, 자금, 그리고 사람. 각각 다른 곳으로 흘러가고 있더군.'],
  ['widow', '위치는?'],
  ['informant', '지금 보내줄게. 어디부터 갈지는 네가 정해.'],
  ['widow', '알았어.'],
  ['informant', '그리고 조심해. 네가 지금까지 조직을 몇 개나 박살 냈는지 저쪽도 알고 있어.'],
  ['widow', '그래서?'],
  ['informant', '경계 수준이 완전히 달라졌어. 기존 경비 인력뿐만 아니라 본격적인 AT 무장 병기까지 배치하기 시작했더군.'],
  ['widow', '상관없어.'],
  ['informant', '그럴 줄 알았다.'],
  ['informant', '아, 그리고 이번엔 건물 좀 적당히 부숴라. 뒤처리하기 힘드니까.'],
  ['widow', '노력은 해 볼게.'],
  ['informant', '……기대는 안 한다.'],
];
/** The four routes arrive on her phone after this line (index). */
export const CONTACT_SEND = 10;

/** The strip on the screen while she is on the telephone. */
export const CALL_TEXT = { ring: '전화가 왔다', on: '통화 중', over: '통화 종료', who: '정보상', got: '수신' } as const;

/** MISSION SELECT (명세 4). The first three are the user's wording. */
export const SELECT_TEXT = {
  title: 'MISSION SELECT',
  /** On the hideout's case board. */
  board: '네 개의 경로',
  sub: '정보상으로부터 네 개의 경로에 관한 정보를 입수했다.',
  cleared: 'CLEARED',
  parts: 'AT PARTS',
  core: 'AT CORE',
  midBoss: 'MID BOSS',
  mission: 'MISSION',
  status: 'STATUS',
  yes: 'CLEARED',
  no: 'NOT CLEARED',
  none: '—',
  /** Stages that do not exist yet. */
  building: '개발 중',
  notReady: '해당 임무는 아직 준비 중입니다.',
  rows: { depart: '출격', from: '시작 지점', equip: '장비 변경', back: '돌아가기' },
  start: '처음부터',
  equip: '장비',
  outline: '정보',
  progress: '진행 현황',
} as const;
