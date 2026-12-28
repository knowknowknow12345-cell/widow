/**
 * STAGE 02 (천항그룹 : 밤의 항구) text. Widow's lines, the ability card and the wire lessons are the
 * user's, word for word: do not reword them and do not add story lines.
 */
export const STAGE02_TITLE = { code: 'STAGE 02', name: '밤의 항구', place: '천항그룹' } as const;

/** 오프닝 (AT 파츠 명세 49–52), word for word. The other end of the line is never heard. */
export const OPENING_NAMES = { clerk: '밀수 담당 직원', guard: '전투원' } as const;
export const OPENING_LINES = {
  clerk: [
    '……뭐요?', '실험체는 이제 안 받겠다고?',
    '아니, 갑자기 거래를 끊으시면 저희는 어떡합니까?', '지금까지 넘긴 실험체들에 대한 비용도 아직 전부 정산되지 않았습니다.', '오늘까지 지급하기로 한 금액은 어떻게 하실 겁니까?',
    '그쪽에서 먼저 요구한 물량 아닙니까!', '이제 와서 필요 없어졌다고 하면……!',
    '뭐, 뭐야……?!',
    '침입자다! 전투원 전부 불러!', '당장 이쪽으로 오라고!!',
  ],
  guard: '침입자다!',
} as const;

/** 와이어 해금 이벤트 (명세 8). */
export const WIRE_LINES = ['……뛰어넘기는 힘들겠네.', '실을 쓰면 되겠어.'] as const;
export const WIRE_CARD = { head: 'NEW ABILITY', name: 'WIRE — 와이어', uses: ['V : 전방 와이어 발사', '↑ + V : 상단 와이어 발사'] } as const;

/** A lesson or control hint. "V — …": the keys before the dash are drawn as key caps. */
export interface LessonText { text: string; sub?: string }

/** The wire lessons (명세 10; `up.sub` and `enemy` are control notes, the spec gives no wording for them). */
export const WIRE_LESSONS = {
  forward: { text: 'V — 전방으로 와이어를 발사합니다.', sub: '벽에 연결하면 해당 벽으로 빠르게 이동할 수 있습니다.' },
  up: { text: '↑ + V — 위쪽으로 와이어를 발사합니다.', sub: '천장에서는 ←→로 이동하고 ↓로 내려옵니다.' },
  chain: { text: '지형에 연결한 와이어는 재사용 대기시간이 발생하지 않습니다.' },
  enemy: { text: 'V — 적에게 맞히면 다가가 회전 베기를 합니다.' },
} as const satisfies Record<string, LessonText>;

/** Controls that are new in this stage (control notes, no story). */
export const CONTROL_NOTES = {
  lever: { text: 'X — 제어기를 공격하면 작동합니다.' },
  swim: { text: '방향키로 헤엄치고 C로 짧게 돌진합니다.', sub: 'AIR가 바닥나면 HP가 줄어듭니다. 물 밖에서 회복합니다.' },
} as const satisfies Record<string, LessonText>;

/**
 * Cargo papers found off the way (명세 32, 36: 화물 기록, 화물 명단, 중단된 운송 기록). PROVISIONAL wording,
 * written for this build and listed in docs/STAGE02_CHEONHANG_PROGRESS.md for the user's approval. Form
 * entries only: nobody speaks, no names, and nothing the spec keeps back.
 */
export interface CargoRecord { title: string; no: string; rows: readonly (readonly [string, string])[] }
export const CARGO_RECORDS: Record<string, CargoRecord> = {
  recYard: { title: '컨테이너 반출 전표', no: 'CH-0417', rows: [['품목', '기재 없음'], ['환기구', '개방 유지'], ['급수', '1일 2회'], ['검수', '생략']] },
  recPool: { title: '적재 확인서', no: 'CH-0388', rows: [['항만 등록', '하지 않음'], ['하역', '야간에만'], ['침수 사고', '보고하지 않음'], ['처리', '서류 폐기']] },
  recSide: { title: '하역 일지', no: 'CH-0402', rows: [['인원 확인', '문을 열기 전 두드릴 것'], ['인수처', '기재 없음'], ['인수 서명', '없음']] },
  recCells: { title: '운송 기록', no: 'CH-0431', rows: [['화물 명단', '01 – 24, 전량 인도'], ['다음 운송', '중단'], ['재개 일정', '없음'], ['수용 구역', '비워 둘 것']] },
};

/** 보스전 직전 이벤트 (STAGE 02 보스전 명세 13), word for word, in the order they are spoken by each. */
export const BOSS_LINES = {
  victor: [
    '오. 왔구나!', '우리 고용주님이 잡아달라고 하는 그... 위도우?', '키야... 앙칼지네! 마음에 드는 성격이야.',
    '잠깐... 가만보니 너...', '꽤나 예쁜데?', '너... 나한테 한 번만 해주면...',
    '워우. 순순히 잡혀줄 생각은 없나보네.', '때려 눕혀서 즐기는 수 밖에.',
  ],
  widow: ['비켜.', '...'],
} as const;
/** Boss card (명세 15) and the control note while a scene she has seen is running (명세 50). */
export const BOSS_CARD = { grade: '암시장 3등급 용병', name: ['VICTOR', 'CROSS'], korean: '빅터 크로스', power: 'GRAVITY MANIPULATOR' } as const;
export const BOSS_SKIP = 'C — 건너뛰기';

/** Past the boss room nothing exists yet: a plain development notice, no story. */
export const STAGE02_END = { text: '[개발 중] 이 뒤는 아직 준비 중입니다.', options: ['아지트로 돌아간다.', '이 자리에 남는다.'] } as const;
