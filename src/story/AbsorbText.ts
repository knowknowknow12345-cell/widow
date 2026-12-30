import type { AttrId } from '../config/AtAbilities';

/** What she says while she takes a dead ability user's AT in (AT 능력 흡수 명세 3.3 · 21.2). Fixed wording, nothing added. */
export const ABSORB_LINES: Record<AttrId, readonly string[]> = {
  gravity: ['……뭐야, 저건?', '죽었는데도 AT가 남아 있다고?', '어……?', '잠깐, 잠깐……!', '……흡수한 건가?', '이건…… 아까 그 녀석이 쓰던 힘이잖아.', '이런 것도 되는구나…… 신기하네.', '잘만 쓰면 꽤 쓸 만하겠는데.'],
  flame: ['……또 나왔네.', '강한 능력자한테서만 이런 게 남는 건가?', '이번엔 불이네.', '……이제 좀 감이 오는 것 같아.'],
};

/** The card of a new technique: thread and energy meet, then it opens; it cannot be closed before (seconds). */
export const ABILITY_CARD = { open: 1.1, close: 2.3 } as const;
