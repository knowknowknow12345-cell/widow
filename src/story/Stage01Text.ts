/**
 * STAGE 01 (승사전자) text. Every line here is fixed by the spec (명세 37–47): do not reword, add
 * explanations, or add anything about 아포크라파, Widow's past or the next target.
 */
export const BROADCAST_LINES = [
  '비인가 침입자 확인.',
  'AT 구동 방어 시스템을 가동합니다.',
  '침입자 제거 절차를 개시합니다.',
] as const;

export const WIDOW_BOSS_LINE = '……귀찮게.';

export const INTERROGATION = {
  widow: '아포크라파에 대해서 알고 있니?',
  chief1: '아, 아포크라파……?',
  chief2: '모, 모릅니다!',
} as const;

export const ENDING_LINES = ['……고작 전기세 따위 때문에 AT 에너지를 쓰고 있었던 거야?', '……허탕이네.'] as const;

export type TerminalId = 't1' | 't2' | 't3' | 't4';

export interface TerminalDoc {
  id: TerminalId;
  /** Story point id of the terminal in the data room. */
  point: string;
  /** Classification label (top right). */
  label: string;
  title: string;
  /** Paragraph lines (shown as written). */
  body: string[];
  /** Bulleted items (shown as "· item"). */
  bullets?: string[];
}

export const TERMINALS: TerminalDoc[] = [
  {
    id: 't1', point: 'term1', label: '사내 기밀',
    title: '[사내 기밀] AT 에너지 기반 발전 기술 연구',
    body: [
      '기존 전력 공급망을 대체할 수 있는 신규 발전 기술의 개발을 목표로 한다.',
      'AT 에너지의 전력 변환 가능성을 확인하였으며, 현재 출력 안정화 및 지속적인 공급을 위한 실험을 진행 중이다.',
      '연구가 성공할 경우 생산 시설에 필요한 외부 전력 구매량을 대폭 감소시킬 수 있을 것으로 예상된다.',
    ],
  },
  {
    id: 't2', point: 'term2', label: '경영 기밀',
    title: '[경영 기밀] 신규 발전 설비 도입에 따른 비용 절감 전망',
    body: [],
    bullets: ['생산 시설 전력 구매 비용 감소', '전자기기 생산 원가 절감', '영업 이익률 개선', '장기적인 자체 발전 체계 구축', '발전 기술의 독점적 이용'],
  },
  {
    id: 't3', point: 'term3', label: '보안 부서',
    title: '[보안 부서] AT 구동 방어 시스템 운용 기록',
    body: [
      'AT 에너지 기반 발전 설비를 활용한 자동 방어 시스템의 시험 운용을 개시한다.',
      '연구 시설 및 핵심 기밀 자료에 대한 외부 침입을 방지하는 것을 목적으로 한다.',
      '외부 전력 공급이 중단된 상황에서도 방어 시스템의 독립적인 가동이 가능하도록 설계한다.',
    ],
  },
  {
    id: 't4', point: 'term4', label: '내부 검색',
    title: '사내 통합 검색',
    body: [],
  },
];

/** Terminal 4: what is searched and where (명세 46). */
export const SEARCH_TERM = '아포크라파';
export const SEARCH_NONE = '일치하는 자료 없음';
export const SEARCH_CATEGORIES = ['데이터베이스', '연구 기록', '인사 기록', '외부 거래 기록', '기밀 문서'] as const;

/** The last screen she reads before she takes her hands off the keyboard (명세 47). No numbers. */
export const FINAL_REVIEW = { title: '신규 발전 설비 운용 자료', rows: ['발전 효율', '생산 원가', '예상 수익'] } as const;
