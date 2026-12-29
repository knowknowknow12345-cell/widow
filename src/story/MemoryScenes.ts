/**
 * The recollections (MEMORY 01–03). Every line is the user's own wording: do not reword, shorten or add lines
 * (tests/memories.test.ts compares them with the full text of the request). What stands between the lines (who stands
 * where, the glitches, the camera) may change freely.
 *
 * She of the past and he are figures of assets/characters/memories/past/<husband|past_widow>; both, and his standing
 * illustration (assets/portraits/husband), are stand-ins until the real designs are there.
 */
import type { MemoryClip } from '../animation/MemoryActor';
import type { PlaceId } from './MemoriesText';
import type { Held } from './MemoryPeople';
import type { LineData } from './Speakers';

export type PastWho = 'him' | 'her';
export interface PastChange { x?: number; face?: 1 | -1; clip?: MemoryClip; back?: boolean; held?: Held | null; seat?: number | null }
export type MemoryBeat =
  | { line: LineData }
  | { wait: number }
  | { sound: string }
  /** Puts them somewhere at once, or changes what they do. */
  | { set: Partial<Record<PastWho, PastChange>> }
  /** Walks, and the scene waits for it; then `set`. */
  | { walk: Partial<Record<PastWho, number>>; speed?: number; clip?: MemoryClip }
  | { appear: true } | { vanish: PastWho | 'both' }
  /** A disturbance of the picture, 0..1, dying away. */
  | { glitch: number }
  /** The camera goes over there (`cut`: in a disturbance, at once). `light`: hour of the morning on the mountain, 0..1. */
  | { view: number; cut?: boolean; light?: number }
  | { shot: PastWho }
  /** Heard once more, faintly. */
  | { echo: string; seconds: number }
  | { chairs: readonly number[] }
  /** The old couple goes by behind her. */
  | { pass: string; x: number; to: number }
  /** She of today: sits, gets up, looks at her hand. */
  | { her: 'sit' | 'stand' | 'hand' }
  /** The threads begin to gather around her. */
  | { gather: true };

export interface MemoryScene {
  title: string;
  /** Today, before it; the past; today again. */
  before: readonly MemoryBeat[];
  past: readonly MemoryBeat[];
  after: readonly MemoryBeat[];
}

/** Names on the plate. */
export const PAST_NAME = '위도우 (과거)';
const line = (d: LineData): MemoryBeat => ({ line: d });
/** Widow today · he · she then. */
const W = (text: string) => line({ speaker: 'widow', text });
const H = (text: string) => line({ speaker: 'husband', text });
const P = (text: string, expression = 'gentle') => line({ speaker: 'widow', name: PAST_NAME, era: 'past', expression, text });
const wait = (s: number): MemoryBeat => ({ wait: s });
const set = (him?: PastChange, her?: PastChange): MemoryBeat => ({ set: { ...(him ? { him } : {}), ...(her ? { her } : {}) } });

export const MEMORY_SCENARIOS: Readonly<Record<PlaceId, MemoryScene>> = {
  shooting_range: {
    title: '사격장의 기억',
    before: [
      wait(0.5),
      W('여기도 여전하네.'),
      W('그때랑 달라진 게 거의 없어.'),
    ],
    past: [
      set({ x: 1112, face: 1 }, { x: 1174, face: -1 }), { appear: true }, wait(1.3),
      H('이번에도 내기할래?'),
      P('지난번에도 네가 졌잖아. 또 하게?', 'playful'),
      H('지난번에는 컨디션이 안 좋았던 거고.'),
      P('그 전에는 조명이 이상하다며.', 'confident'),
      H('오늘은 진짜 다르다니까.'),
      P('그래. 이번에도 진 사람이 저녁 사기.', 'playful'),
      H('좋아. 대신 메뉴는 이긴 사람이 정하는 거다.'),
      P('당연하지.', 'confident'),
      // they shoot
      { view: 1 }, { walk: { her: 1240 }, speed: 52, clip: 'stroll' }, wait(0.2),
      set({ x: 1120, back: true, face: 1, clip: 'aimBack', held: 'pistol' }, { back: true, face: 1, clip: 'aimBack', held: 'pistol' }), wait(1),
      { shot: 'him' }, wait(0.75), { shot: 'her' }, wait(0.55), { shot: 'her' }, wait(0.4), { shot: 'him' }, wait(0.6), { shot: 'her' }, wait(0.5), { shot: 'him' }, wait(1.1),
      set({ clip: 'lowBack' }, { clip: 'lowBack' }), wait(0.9),
      set({ back: false, held: null, clip: 'scratch', face: 1 }, { back: false, held: null, clip: 'idle', face: -1 }),
      { walk: { her: 1178 }, speed: 52, clip: 'stroll' }, { view: 0 },
      H('……아니, 이게 왜 이렇게 나오지?'),
      P('뭐가?', 'surprised'),
      H('분명히 제대로 했는데.'),
      P('변명하지 말고 점수나 봐.', 'confident'),
      set({ clip: 'idle' }, { clip: 'proud' }),
      H('너는 쉬는 날에도 너무 진심인 거 아니냐?'),
      P('먼저 내기하자고 한 사람이 누구였더라?', 'playful'),
      H('알았어, 알았어. 뭐 먹을래?'),
      P('고기.', 'confident'),
      H('또?'),
      P('싫으면 다음번에 이기든가.', 'playful'),
      set(undefined, { clip: 'idle' }),
      H('참나. 내가 누구랑 결혼한 거야.'),
      P('후회해?', 'gentle'),
      { glitch: 0.35 },
      H('아니.'),
      H('내가 평생 저녁 사줘야 하는 사람과 결혼한 것 같아서 그렇지.'),
      P('이제 알았어?', 'laughing'),
      { set: { him: { clip: 'laugh' }, her: { clip: 'laugh' } } }, { wait: 1.9 }, set({ clip: 'idle' }, { clip: 'idle' }), wait(0.5),
      H('다음 휴가 때는 여기 말고 다른 데 가자.'),
      P('어디?', 'surprised'),
      H('글쎄. 바다도 좋고, 산도 좋고.'),
      H('맨날 일하고 총만 쏘고 있으니까 좀 지겹잖아.'),
      P('네가 먼저 여기 오자고 했으면서.', 'pout'),
      H('그러니까 다음에는 네가 정해.'),
      P('좋아. 대신 운전은 네가 해.', 'playful'),
      H('그것도 내가?'),
      P('응.', 'confident'),
      wait(0.6), { glitch: 0.4 },
      H('……사랑한다.'),
      P('갑자기?', 'surprised'),
      H('그냥.'),
      P('나도 사랑해.', 'gentle'),
      wait(0.9), { glitch: 1 }, { vanish: 'both' }, wait(1.2),
    ],
    after: [
      W('……저녁은 아직도 못 얻어먹었는데.'),
      wait(1.5), { her: 'hand' }, wait(0.7), { gather: true }, { sound: 'threadGather' }, wait(2.2),
      W('잊어버린 줄 알았는데.'),
      W('몸은 아직 기억하고 있었나 봐.'),
      { her: 'stand' },
    ],
  },

  breakwater: {
    title: '바닷가의 기억',
    before: [
      { sound: 'waves' }, { pass: 'pier_husband', x: 1390, to: 1610 }, wait(6.5),
      W('……여기였지.'),
      wait(0.6),
    ],
    past: [
      { chairs: [1330, 1384] },
      set({ x: 1384, face: 1, clip: 'fish', seat: 29, held: 'rod' }, { x: 1330, face: 1, clip: 'sit', seat: 29 }), { appear: true }, wait(1.5),
      P('언제까지 이러고 있어야 해?', 'pout'),
      H('물고기가 잡힐 때까지.'),
      P('벌써 한 시간 넘었잖아.', 'pout'),
      H('원래 낚시라는 게 그런 거야.'),
      P('이럴 거면 그냥 횟집에 가지.', 'playful'),
      H('직접 잡아 먹는 거랑은 다르지.'),
      P('잡기는 할 수 있는 거야?', 'playful'),
      H('조금만 기다려 봐.'),
      P('아까도 그렇게 말했어.', 'pout'),
      wait(1.1),
      H('꼭 뭔가를 해야만 시간이 의미 있는 건 아니잖아.'),
      P('갑자기 무슨 소리야?', 'surprised'),
      H('그냥 이렇게 같이 앉아 있는 것도 좋다고.'),
      P('……그런가.', 'gentle'),
      H('너 평소에 너무 바쁘잖아.'),
      P('너도 마찬가지면서.', 'playful'),
      H('그러니까 둘 다 좀 쉬자는 거지.'),
      wait(0.8), { sound: 'reel' }, set({ clip: 'tug', seat: null }), wait(0.7),
      H('어? 왔다!'),
      P('뭐가?', 'surprised'),
      H('물고기! 물고기!'),
      set(undefined, { clip: 'idle', seat: null }),
      P('야, 잠깐만! 그렇게 잡아당기면 되는 거야?', 'surprised'),
      H('괜찮아, 괜찮아!'),
      { sound: 'reel' }, wait(1.4), { sound: 'splash' }, set({ clip: 'lift', held: 'fish', face: -1 }), wait(1),
      P('……그거 하나 잡으려고 두 시간을 기다린 거야?', 'surprised'),
      H('그래도 잡았잖아.'),
      P('너무 작은데.', 'playful'),
      H('보내주자.'),
      P('먹는 거 아니었어?', 'surprised'),
      H('얘는 좀 더 커야겠다.'),
      set({ clip: 'release', face: 1 }), wait(0.95), { sound: 'splash' }, set({ held: null }), wait(0.9), set({ clip: 'idle', face: -1 }),
      P('결국 아무것도 못 잡은 거랑 똑같네.', 'pout'),
      H('아니지. 재미있었잖아.'),
      P('너만 재미있었던 것 같은데.', 'playful'),
      wait(0.5), { glitch: 0.35 }, { view: 1 }, set({ clip: 'sit', seat: 29, face: 1 }, { clip: 'sit', seat: 29, face: 1 }), wait(2),
      H('나중에 우리 애가 생기면 데리고 오자.'),
      P('낚시하러?', 'surprised'),
      H('응. 셋이서.'),
      P('너처럼 낚시 좋아하면 어떡하지.', 'gentle'),
      H('좋은 거 아니야?'),
      P('그럼 나는 둘이 물고기 잡을 때까지 기다려야 하잖아.', 'pout'),
      H('그럼 넌 옆에서 자면 되지.'),
      P('……그것도 나쁘지 않네.', 'gentle'),
      H('그치?'),
      P('대신 애한테 이상한 거 가르치지 마.', 'playful'),
      H('내가 뭘 가르친다고.'),
      P('벌써 걱정된다.', 'laughing'),
      { set: { him: { clip: 'sitLaugh' }, her: { clip: 'sitLaugh' } } }, wait(1.8), set({ clip: 'sit' }, { clip: 'sit' }), { sound: 'waves' }, wait(1.6),
      { glitch: 0.8 }, { vanish: 'him' }, wait(1.7), set(undefined, { clip: 'sitClose' }), wait(0.9), { glitch: 0.7 }, { vanish: 'her' }, wait(1.3), { chairs: [] },
    ],
    after: [
      W('……셋이서 오자고 했잖아.'),
      { sound: 'waves' }, wait(3.4),
      W('아직 약속 안 끝났어.'),
      { her: 'hand' }, wait(0.4),
    ],
  },

  mountain_observatory: {
    title: '산 정상의 기억',
    before: [
      wait(0.7), { her: 'sit' }, { pass: 'peak_husband', x: 1290, to: 1420 }, wait(3.6),
      W('……생각보다 힘드네.'),
      wait(0.8),
    ],
    past: [
      { view: 0, cut: true, light: 0.3 },
      set({ x: 500, face: 1 }, { x: 548, face: 1 }), { appear: true }, wait(0.3), { walk: { him: 578, her: 640 }, speed: 30, clip: 'climb' },
      set({ clip: 'pant' }),
      H('잠깐만. 좀 쉬었다 가자.'),
      P('얼마 안 남았어.', 'gentle'),
      H('그 말 아까도 했잖아.'),
      P('해 뜨기 전에 도착해야지.', 'confident'),
      H('그러다 쓰러지겠다.'),
      P('이 정도로 안 쓰러져.', 'confident'),
      set({ clip: 'idle' }),
      H('그래도 좀 쉬어.'),
      P('괜찮다니까.', 'pout'),
      H('내가 안 괜찮아.'),
      wait(0.5), set({ clip: 'pant' }, { face: -1 }), wait(0.8),
      P('……힘들어?', 'surprised'),
      H('응. 엄청.'),
      P('체력 좀 길러야겠네.', 'playful'),
      H('그러게 말이다.'),
      set({ clip: 'idle' }, { face: 1 }), { view: 1, light: 0.48 }, { walk: { him: 714, her: 756 }, speed: 44, clip: 'stroll' },
      set({ clip: 'sit', seat: 20 }, { clip: 'sit', seat: 20 }), wait(1.2),
      // the water
      set({ clip: 'offer', held: 'bottle' }), wait(0.7),
      P('너 마셔.', 'gentle'),
      H('너부터.'),
      P('난 괜찮아.', 'gentle'),
      H('또 그 소리.'),
      P('뭐가?', 'surprised'),
      H('너는 맨날 괜찮다고 하잖아.'),
      P('진짜 괜찮으니까 그러지.', 'pout'),
      H('안 괜찮을 때도 그러던데.'),
      set({ clip: 'sit' }, { clip: 'sitClose' }), wait(1.7),
      H('지난번 사건 끝나고도 그랬잖아.'),
      H('집에 와서 아무것도 못 하고 잠들었으면서.'),
      P('……그걸 아직 기억해?', 'surprised'),
      H('당연히 기억하지.'),
      { glitch: 0.4 },
      H('내 아내인데.'),
      P('……', 'gentle'),
      H('힘들면 힘들다고 해도 돼.'),
      H('나한테까지 괜찮은 척할 필요는 없잖아.'),
      P('알았어.', 'gentle'),
      H('진짜로?'),
      set(undefined, { clip: 'sit' }),
      P('응. 그러니까 물 좀 줘.', 'playful'),
      { set: { him: { clip: 'sitLaugh' } } }, wait(1), set({ clip: 'offer' }), wait(0.9), set({ held: null, clip: 'sit' }, { held: 'bottle', clip: 'sitDrink' }), wait(2.6), set(undefined, { clip: 'sit' }), wait(0.3),
      // the summit
      { view: 2, cut: true, light: 0.72 }, set({ x: 1408, face: 1, clip: 'idle', seat: null }, { x: 1450, face: 1, clip: 'idle', seat: null, held: null }),
      { walk: { him: 1456, her: 1500 }, speed: 46, clip: 'stroll' }, { view: 2, light: 1 }, wait(1.6),
      P('다행이다. 늦지 않았네.', 'laughing'),
      H('거봐. 쉬어도 도착할 수 있잖아.'),
      set(undefined, { face: -1 }),
      P('그러게.', 'gentle'),
      H('뭐든 빨리 끝내려고만 하지 마.'),
      H('가끔은 멈춰서 힘을 모으는 것도 필요한 거니까.'),
      P('오늘따라 되게 어른스럽네.', 'playful'),
      H('나 원래 어른이야.'),
      P('아까 힘들다고 징징댄 사람이?', 'playful'),
      H('그건 별개지.'),
      { set: { her: { clip: 'laugh' } } }, wait(1.6), set(undefined, { clip: 'idle' }),
      H('앞으로도 이렇게 같이 다니자.'),
      P('응.', 'gentle'),
      { glitch: 0.35 },
      H('힘들면 쉬고, 괜찮아지면 다시 가고.'),
      P('알았어.', 'gentle'),
      H('약속이다?'),
      P('약속.', 'laughing'),
      set({ back: true, clip: 'gazeBack' }, { back: true, clip: 'gazeBack', face: 1 }), wait(2.2),
      { echo: '힘들면 쉬고…… 괜찮아지면 다시 가고……', seconds: 4.2 },
      { glitch: 0.9 }, { vanish: 'both' }, wait(1.6),
    ],
    after: [
      wait(0.6),
      W('……나, 많이 힘들어.'),
      wait(2.8),
      W('네가 없으니까.'),
      wait(1), { sound: 'breath' }, wait(1.4), { gather: true }, { sound: 'threadGather' }, wait(2.4),
      W('그래도 조금만 쉬었다가 갈게.'),
      W('그러니까 기다려 줘.'),
      wait(0.5), { her: 'stand' }, wait(0.7),
    ],
  },
};
