/**
 * What follows the fight with Victor Cross (STAGE 02 클리어 후 시나리오 명세 4, 9, 11–14). Spoken lines are the
 * user's, word for word: do not reword, add or drop any. The files hold what 명세 12 lists and nothing it
 * keeps back: no reason why the deliveries ended, and no place that could be found with them alone.
 */
export const VICTOR_LAST = ['으윽... 허억.. 허억..', '하.. 항복할게! 살려줘!', '지나갈 수 있게 비켜줄 ㄱ...'] as const;

export const SMUGGLER = '밀수업자';
type Line = readonly [who: 'clerk' | 'widow', text: string];
/** 사무실 심문. The breaks between the groups are where somebody moves. */
export const OFFICE_LINES = {
  call: [['clerk', '빅터! 어떻게 됐어?!']],
  seen: [
    ['clerk', '...어?'], ['clerk', '자, 잠깐. 빅터는...?'], ['widow', '죽였어.'], ['clerk', '뭐...?'], ['clerk', '말도 안 돼... 3등급 용병을...?'],
  ],
  backing: [['widow', '아포크라파.'], ['widow', '알고 있지?']],
  flinch: [
    ['clerk', '그, 그놈들 때문에 온 거야?'], ['clerk', '나도 피해자라고! 그 새끼들이 먼저 거래를 끊었어!'], ['widow', '무슨 거래?'],
    ['clerk', '사, 사람이야.'], ['clerk', '외국인 노동자들을 데려다주면 돈을 줬어.'], ['widow', '사람을 어디에 쓰는데?'], ['clerk', '실험이야! AT 에너지에 관한 실험이라고 들었어!'],
  ],
  step: [
    ['widow', '지금도 거래하고 있어?'], ['clerk', '아니! 오늘부로 끝났어!'], ['clerk', '이제 실험체는 필요 없다더군.'], ['widow', '이유는?'],
    ['clerk', '모, 몰라!'], ['clerk', '이제 원하는 걸 찾았다고만 했어!'],
  ],
  silence: [['widow', '...원하는 걸 찾았다고?'], ['clerk', '그래! 나도 그 이상은 몰라!'], ['widow', '거래 기록은?']],
  point: [['clerk', '저, 저기에 전부 있어!'], ['clerk', '그러니까 제발 살려줘!']],
} as const satisfies Record<string, readonly Line[]>;

export const PC_PROMPT = 'Z — 컴퓨터 조사';
export const FOUND_LINE = '...드디어 찾았네.';

export interface TradeFile { id: string; no: string; title: string; body: readonly string[]; rows: readonly (readonly string[])[]; note?: string }
/** 천항그룹 거래 기록 (명세 12). */
export const TRADE_FILES: readonly TradeFile[] = [
  {
    id: 'cargo', no: 'FILE 01', title: '화물 운송 기록',
    body: ['외국인 노동자 불법 운송 내역. 적재 서류에는 일반 화물로 기재.'],
    rows: [['운송 번호', '서류상 품목', '실제 적재', '횟수'], ['CH-0352', '산업용 부품', '인원 18', '3회차'], ['CH-0388', '냉동 식자재', '인원 22', '7회차'], ['CH-0417', '기재 없음', '인원 16', '11회차'], ['CH-0431', '기계 설비', '인원 24', '12회차']],
    note: '동일한 방식의 비밀 운송이 여러 차례 반복됨.',
  },
  {
    id: 'subjects', no: 'FILE 02', title: '실험체 공급 명단',
    body: ['공급처: 아포크라파. 인원은 이름 대신 관리 번호로 기재.'],
    rows: [['관리 번호', '공급 일자', '수량', '인수 여부'], ['A-001 ~ 018', '1차', '18', '인수 완료'], ['A-019 ~ 040', '2차', '22', '인수 완료'], ['A-041 ~ 056', '3차', '16', '인수 완료'], ['A-057 ~ 080', '4차', '24', '인수 완료']],
    note: '외국인 노동자를 모집해 조직적으로 넘긴 기록.',
  },
  {
    id: 'money', no: 'FILE 03', title: '거래 대금 내역',
    body: ['지급처: 아포크라파. 대금은 실험체 공급량에 따라 산정.'],
    rows: [['구분', '공급량', '대금', '상태'], ['1차', '18', '3,600,000,000', '지급'], ['2차', '22', '4,400,000,000', '지급'], ['3차', '16', '3,200,000,000', '지급'], ['4차', '24', '4,800,000,000', '미정산']],
    note: '4차 공급분 미정산. 독촉 중.',
  },
  {
    id: 'notice', no: 'FILE 04', title: '최종 거래 통보',
    body: ['발신: 아포크라파', '수신: 천항그룹', '', '실험체 공급 계약을 금일부로 종료한다.', '추가 실험체 공급은 필요하지 않다.', '기존의 거래 관계는 모두 종료된 것으로 간주한다.'],
    rows: [], note: '사유: 기재 없음',
  },
  {
    id: 'routes', no: 'FILE 05', title: '과거 운송 경로',
    body: ['아포크라파 관련 시설로 향한 운송 경로. 목적지는 암호화되어 있음.'],
    rows: [['경로', '중간 경유지', '목적지', '인수 기록'], ['R-1', '제2 물류 창고', '█▓-07-▒█', '시설 측 서명'], ['R-2', '내륙 화물 기지', '▓█-12-█▒', '시설 측 서명'], ['R-3', '폐쇄 도로 경유', '▒▓-03-██', '시설 측 서명'], ['R-4', '해상 환적', '██-19-▓▒', '기록 삭제']],
    note: '시설은 한 곳이 아님. 이 기록만으로는 정확한 위치와 진입 경로를 특정할 수 없음.',
  },
];
export const PC_UI = {
  head: '천항그룹 거래 기록', sub: 'CHEONHANG GROUP · INTERNAL', connect: '내부 자료에 접근 중...', open: '접근 허가', read: '확인함', unread: '미확인', close: '닫기',
  keys: '↑ ↓ 선택    Z 열기', back: 'Z 목록으로', saving: '거래 기록 저장 중...', saved: '거래 기록 확보',
} as const;

/** Control note of a running scene. */
export const SCENE_SKIP = 'C 길게 누르기 — 건너뛰기';
