/**
 * STAGE 04 (지하 생명공학 연구소): the opening is the user's own text, word for word. Do not reword, add or drop any
 * (`tests/stage04story.test.ts` compares it with the specification). The records say what 명세 41 lists, and no more.
 */
export const STAGE04_TITLE = { code: 'STAGE 04', route: 'RESEARCH ROUTE', name: '지하 생명공학 연구소' } as const;

export type LabSpeaker = 'researcherA' | 'researcherB' | 'jang_yunji';
export const LAB_NAMES: Readonly<Record<LabSpeaker, string>> = { researcherA: '연구원 A', researcherB: '연구원 B', jang_yunji: '장윤지' };

/** 명세 4. `[who, text, expression?]` */
export type LabLine = readonly [who: LabSpeaker, text: string, expression?: string];
export const CONTROL_LINES: readonly LabLine[] = [
  ['researcherA', '침입자입니다! 경비 인력이 전부 당했습니다!'],
  ['researcherB', '저 여자... 위도우 아닙니까?!'],
  ['jang_yunji', '위도우?', 'neutral'],
  ['researcherB', '천항그룹을 무너뜨린 그 여자 말입니다!'],
  // she looks at the screen
  ['jang_yunji', '...격리실을 개방해.', 'cold'],
  ['researcherA', '예?'],
  ['jang_yunji', '실험체들을 전부 풀어놓으라고.', 'cold'],
  ['researcherA', '하지만 아직 통제할 방법이...!'],
  ['jang_yunji', '어차피 실패작들이야.', 'weary'],
  ['jang_yunji', '이럴 때라도 써먹어야지.', 'bitter'],
];
/** Lines before she turns to the screen. */
export const BEFORE_LOOK = 4;

export const LAB_RECORD_HEAD = '연구 기록';
export interface LabRecord { no: string; title: string; lines: readonly string[] }
/** 명세 41, in the order she comes by them. All of them can be left alone. */
export const LAB_RECORDS: Readonly<Record<string, LabRecord>> = {
  rec_support: { no: '01', title: '지원 중단', lines: ['아포크라파의 연구비 지급이 중단되었다.', '장비와 시약의 공급도 함께 끊겼다.', '문의에 대한 회신은 없다.'] },
  rec_plan: { no: '02', title: '독자 연구 계획', lines: ['남아 있는 실험체로 연구를 계속한다.', '목표는 우리 손으로 AT 능력자를 만들어 내는 것.', '이식은 외부에 알리지 않고 진행한다.'] },
  rec_fit: { no: '03', title: '적합성 검사', lines: ['실험체들의 AT 에너지 적합성이 예상보다 낮다.', '재검사 결과도 같았다.', '이식 일정은 변경하지 않는다.'] },
  rec_mutation: { no: '04', title: '변이 발생', lines: ['이식을 마친 실험체들의 신체에 비정상적인 변화.', '조직이 자라나고, 멈추지 않는다.', '이름을 불러도 반응하지 않는다.'] },
  rec_isolation: { no: '05', title: '격리 조치', lines: ['실험체들은 더 이상 통제할 수 없는 상태다.', '전원을 지하 격리 시설에 수용하였다.', '격리실의 개방 권한은 중앙 관제실에만 둔다.'] },
  rec_director: { no: '06', title: '연구 책임자', lines: ['책임 연구원 장윤지.', '아포크라파는 우리를 쓰고 버렸다.', '이 연구로 반드시 되갚아 준다.'] },
};

export const LAB_TEXT = { read: '↑ 조사', close: 'Z 닫기' } as const;

/** What is made so far ends in front of the last door (명세 31): not story, not a clear. */
export const STAGE04_END = { head: '개발 중', text: '이후 구간은 아직 구현되지 않았습니다.', note: '스테이지 클리어로 기록되지 않습니다.', leave: '아지트로 돌아가기', stay: '연구소에 남기' } as const;
