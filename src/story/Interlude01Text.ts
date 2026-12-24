/**
 * INTERLUDE 01 fixed text (막간 명세). Every line here is the spec's wording, character for character:
 * do not edit, shorten or add lines. Speaker names stay '상관' and '정보상' (no invented names); the
 * company the informant talks about stays unnamed.
 */

export type InterludeSpeaker = 'soyul' | 'chief' | 'informant' | 'widow';

export const INTERLUDE01_NAMES: Record<InterludeSpeaker, string> = {
  soyul: '한소율',
  chief: '상관',
  informant: '정보상',
  widow: '위도우',
};

/** Scene captions (black screen). */
export const INTERLUDE01_CAPTIONS = {
  office: ['특수 사건 형사팀', '다음 날 오전'],
  bar: ['같은 날 저녁'],
} as const;

/** Line ids → [speaker, text]. Ids are only for the director's timeline and tests. */
export const INTERLUDE01_LINES = {
  // ---- office (특수 사건 형사팀)
  o01: ['soyul', '부르셨습니까?'],
  o02: ['chief', '한소율 형사. 승사전자 사건은 들었나?'],
  o03: ['soyul', '네. 어젯밤 발생한 대규모 습격 사건 말씀이십니까?'],
  o04: ['chief', '그래. 앞선 세 건과 동일범의 소행으로 추정하고 있다.'],
  o05: ['chief', "뒷세계에서는 범인을 '위도우'라고 부르는 모양이더군."],
  o06: ['soyul', '위도우……'],
  o07: ['chief', 'AT 에너지와 관련된 시설만 골라 습격하고 있어. 사망자도 계속 늘어나고 있고.'],
  o08: ['chief', '오늘부로 자네가 이 사건을 담당하게.'],
  o09: ['soyul', '알겠습니다. 공개수사는 언제부터 진행합니까?'],
  o10: ['chief', '공개수사는 없다.'],
  o11: ['soyul', '……네?'],
  o12: ['chief', 'AT 에너지에 관한 모든 정보는 국가 기밀이다. 이번 사건 역시 외부로 유출되어서는 안 돼.'],
  o13: ['soyul', '하지만 벌써 네 번째 사건입니다. 이 정도 규모의 사건을 계속 숨기는 건……'],
  o14: ['chief', '한소율 형사.'],
  o15: ['chief', '자네가 해야 할 일은 범인을 잡는 거야. 그 이상은 상부에서 판단할 문제고.'],
  o16: ['soyul', '……알겠습니다.'],
  o17: ['chief', '상대는 AT 에너지 사용자다. 섣불리 접근하지 말도록.'],
  o18: ['soyul', '네.'],
  // ---- hallway
  h01: ['soyul', '……또 숨기라는 거야.'],
  h02: ['soyul', '대체 언제부터 형사가 진실을 숨기는 직업이 된 거지……'],
  // ---- underground bar
  b01: ['informant', '승사전자 소식은 들었어.'],
  b02: ['informant', '이번에도 아주 화려하게 해치웠더군.'],
  b03: ['widow', '허탕이었어.'],
  b04: ['informant', '아포크라파와는 관계가 없었나?'],
  b05: ['widow', '고작 전기세 아끼겠다고 AT 에너지를 연구하고 있더라.'],
  b06: ['informant', '하하. 기업다운 발상이네.'],
  b07: ['widow', '다음은?'],
  b08: ['informant', '성격도 급하시지.'],
  b09: ['informant', '이번에는 항구야. 해외 화물을 취급하는 물류 회사인데, 뒤에서는 밀수업을 하고 있어.'],
  b10: ['widow', 'AT 에너지 관련 물품?'],
  b11: ['informant', '그쪽과 관련된 거래를 했다는 정보가 있어.'],
  b12: ['informant', '그런데 이번에는 꽤 흥미로운 거래 상대가 있더군.'],
  b13: ['widow', '누구?'],
  b14: ['informant', '아포크라파.'],
  b15: ['widow', '……확실해?'],
  b16: ['informant', '적어도 내가 입수한 자료에는 그렇게 나와 있어.'],
  b17: ['informant', '그 회사가 아포크라파와 밀수 거래를 했다는 건 확실해. 구체적으로 무엇을 거래했는지는 나도 몰라.'],
  b18: ['widow', '얼마야?'],
  b19: ['widow', '……이번에도 싸네.'],
  b20: ['informant', '우리 사이에 새삼스럽게 왜 그래?'],
  b21: ['informant', '나 대신 그놈들을 찾아주는 거잖아.'],
  b22: ['widow', '그래. 그랬지.'],
  // the scanner (AT 파츠 명세 19), right after she paid
  s01: ['informant', '아, 잠깐. 가기 전에 받아둬.'],
  s02: ['widow', '……이건 뭐야?'],
  s03: ['informant', 'AT 파츠라는 물건이야. AT 에너지 사용자의 능력을 보조하는 장치지.'],
  s04: ['informant', '종류에 따라 효과도 제각각인데, 이건 주변에 있는 다른 AT 파츠를 감지할 수 있어.'],
  s05: ['widow', '얼마야?'],
  s06: ['informant', '그건 그냥 가져가. 네가 강해져서 나쁠 건 없으니까.'],
  s07: ['widow', '……별일이네.'],
  s08: ['informant', '나름대로 투자하는 거라고 생각해.'],
  b23: ['informant', '이번에는 원하는 걸 찾았으면 좋겠군.'],
  b24: ['widow', '그러게.'],
} as const satisfies Record<string, readonly [InterludeSpeaker, string]>;

export type Interlude01LineId = keyof typeof INTERLUDE01_LINES;

/** Line order per scene (the spec's order). */
export const INTERLUDE01_ORDER_OFFICE: Interlude01LineId[] = ['o01', 'o02', 'o03', 'o04', 'o05', 'o06', 'o07', 'o08', 'o09', 'o10', 'o11', 'o12', 'o13', 'o14', 'o15', 'o16', 'o17', 'o18'];
export const INTERLUDE01_ORDER_HALLWAY: Interlude01LineId[] = ['h01', 'h02'];
export const INTERLUDE01_ORDER_BAR: Interlude01LineId[] = ['b01', 'b02', 'b03', 'b04', 'b05', 'b06', 'b07', 'b08', 'b09', 'b10', 'b11', 'b12', 'b13', 'b14', 'b15', 'b16', 'b17', 'b18', 'b19', 'b20', 'b21', 'b22', 's01', 's02', 's03', 's04', 's05', 's06', 's07', 's08', 'b23', 'b24'];

/** The label on the case file (the only writing shown on it). */
export const INTERLUDE01_FILE_LABEL = 'WIDOW';
