/**
 * INTERLUDE 02 (STAGE 02 클리어 후 시나리오 명세 17, 18, 28–32, 35): every line is the user's, word for word. Do not
 * reword, add or drop any. The breaks between the groups are where somebody moves. This is the only file of
 * the game that may name her husband's role ('남편'): who he is stays open (docs/dev/STORY_SETTINGS_DEV.md).
 */
export type Speaker02 = 'widow' | 'informant' | 'husband';
export const NAMES02: Record<Speaker02, string> = { widow: '위도우', informant: '정보상', husband: '남편' };
type Line = readonly [Speaker02, string];
const W = 'widow', I = 'informant', H = 'husband';

export const BAR02 = {
  news: [[I, '이야! 소식 들었어.'], [I, '3등급이나 되는 용병인 빅터를 때려 잡았다며?'], [I, '암시장이 아주 난리도 아니야.'], [W, '그래서?']],
  rank: [[I, '그래서라니... 용병 등급이 20등급까지 있는 건 알지?'], [I, '그중에서도 한 자릿수에 들어가는 놈들은 하나같이 괴물이라고.'], [I, '그런데 그중에서도 3등급인 놈을 죽였으니...'], [W, '관심 없어.']],
  papers: [[I, '...이건 뭐야?'], [W, '천항그룹의 운송 기록.'], [W, '아포크라파의 시설로 사람들을 실어 나르고 있었어.'], [I, '호오... 드디어 꼬리를 잡았나 보네.'], [W, '여기 적힌 운송 경로를 조사해 줘.'], [W, '놈들의 시설이 정확히 어디에 있는지 알고 싶어.']],
  leaf: [[I, '흠... 한두 곳이 아닌데?'], [I, '시간이 좀 걸리겠어.'], [W, '최대한 빨리.'], [I, '알겠어. 그런데 말이야...']],
  gaze: [[I, '너, 마지막으로 제대로 잔 게 언제야?'], [W, '...기억 안 나.'], [I, '나흘 만에 기업 네 곳을 무너뜨렸잖아.'], [I, '밥은 제대로 먹고 다니는 거야?'], [W, '쓸데없는 소리 하지 말고... 의뢰비나...']],
  sway: [[I, '...위도우?'], [W, '...어?']],
  fall: [[I, '어이!'], [I, '위도우!!']],
} as const satisfies Record<string, readonly Line[]>;

export const DREAM02 = {
  plan: [[W, '푸하하하! 뭐야, 아직도 거기야?'], [H, '잠깐만. 이게 설명서랑 좀 다른데?'], [W, '명색이 형사라는 사람이 설명서 하나 해석을 못 해서 어떡해?'], [H, '형사가 가구 조립하는 직업은 아니잖아.'], [W, '에이, 줘 봐. 이 유능한 아내님께서 도와주실 테니까.']],
  try: [[W, '...어라?'], [H, '왜? 유능하신 아내님?'], [W, '조용히 해 봐.'], [H, '푸흡...'], [W, '웃지 마!']],
  made: [[H, '그냥 사는 게 편했을 텐데.'], [W, '싫어. 우리 애가 처음으로 쓸 침대잖아.'], [W, '이런 건 직접 만들어 주고 싶단 말이지.'], [H, '나중에 애가 마음에 안 들어 하면?'], [W, '그럴 리가 있나! 엄마 아빠가 사랑을 듬뿍 담아서 만든 건데!']],
  which: [[W, '근데 당신은 아들이 좋아, 딸이 좋아?'], [H, '글쎄. 건강하기만 하면 좋겠는데.'], [W, '아유, 재미없는 대답.'], [H, '그럼 당신은?'], [W, '나?']],
  like: [[W, '당신 닮은 애라면 뭐든 좋지!'], [H, '...갑자기 그런 말을 하냐.'], [W, '뭐야? 부끄러워? 아직도?'], [H, '됐으니까 나사나 줘.'], [W, '하하하하! 귀여워 죽겠네, 진짜!']],
  done: [[H, '됐다.'], [W, '오오! 완성!']],
  wish: [[W, '...빨리 보고 싶다.'], [H, '그러게.']],
  three: [[W, '우리 셋이서 진짜 행복하게 살자.'], [H, '그래.']],
  love: [[W, '사랑해, 여보.'], [H, '나도 사랑해.']],
} as const satisfies Record<string, readonly Line[]>;

/** Her standing illustration in the dream (긴 머리, `era: 'past'`): one expression for each of her own lines, in order. */
export const DREAM_FACES: Record<keyof typeof DREAM02, readonly string[]> = {
  plan: ['laughing', 'playful', 'confident'],
  try: ['surprised', 'pout', 'pout'],
  made: ['gentle', 'gentle', 'confident'],
  which: ['playful', 'pout', 'surprised'],
  like: ['confident', 'playful', 'laughing'],
  done: ['confident'],
  wish: ['gentle'],
  three: ['gentle'],
  love: ['gentle'],
};

/** Out of the black, before the hospital. */
export const VOICE02 = [[I, '...위도우.'], [I, '어이, 일어나 봐.'], [I, '들려?']] as const satisfies readonly Line[];

export const WARD02 = {
  wake: [[W, '...여긴 어디야?'], [I, '병원.'], [W, '...내가 왜?'], [I, '갑자기 쓰러졌으니까 그렇지.'], [I, '과로에 영양 부족, 제대로 치료하지도 않은 상처까지.'], [I, '의사가 어떻게 멀쩡히 걸어 다녔냐더라.'], [W, '...얼마나 지났어?'], [I, '하루 정도.']],
  up: [[W, '의뢰는?'], [I, '하... 눈 뜨자마자 그 소리냐.'], [I, '조사하고 있어. 어차피 시간이 좀 걸리는 일이야.'], [W, '얼마나?'], [I, '글쎄. 며칠은 걸리겠지.'], [W, '...'], [I, '그러니까 그동안 좀 쉬어.'], [I, '아무리 강해도 몸은 하나잖아.'], [W, '...알았어.'], [I, '오. 웬일로 말을 다 듣네?'], [W, '시끄러워.']],
  leave: [[I, '병원비는 내가 냈어.'], [W, '...얼마야?'], [I, '됐다. 나중에 술이나 한잔 사.'], [I, '조사 끝나면 연락할게.']],
} as const satisfies Record<string, readonly Line[]>;
