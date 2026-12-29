import { STANDINGS, expressionOf } from '../config/Standings';
import type { DialogueLine } from './Dialogue';

/**
 * Dialogue data as written in JSON: who, which expression, what; `era` / `body` pick another standing illustration,
 * e.g. { "speaker": "widow", "era": "past", "body": "default", "expression": "playful", "text": "…" }.
 */
export interface LineData { speaker: string; era?: string; body?: string; expression?: string; /** Another name on the plate. */ name?: string; text: string }

/** Data → dialogue line: the name plate and portrait come from the character's own config. */
export function lineFromData(d: LineData, extra: Partial<DialogueLine> = {}): DialogueLine {
  const c = STANDINGS[d.speaker];
  return {
    speakerId: d.speaker, speakerName: d.name ?? c?.displayName ?? d.speaker, portraitId: c ? d.speaker : '',
    expressionId: d.expression ?? (c ? expressionOf(c, '', d.era) : 'neutral'), portraitPosition: c?.screen.side ?? 'left',
    ...(d.era ? { era: d.era } : {}), ...(d.body ? { body: d.body } : {}),
    text: d.text, ...extra,
  };
}

/** TEMPORARY check of a standing illustration (`?stage=raid4&from=<checkpoint>&talk=<id>[&say=<own line>]`, never saved). Not story text. */
export function standingTest(id: string, say?: string | null): DialogueLine[] {
  if (say) return [lineFromData({ speaker: id, text: say })];
  const c = STANDINGS[id];
  // a character with several expressions: all of them, era by era, then ids that do not exist
  const all = c ? Object.entries(c.eras).flatMap(([era, e]) => Object.keys(e.expressions).map((expression) => ({ era, expression }))) : [];
  if (all.length > 1) {
    const other = Object.keys(STANDINGS).find((k) => k !== id)!;
    return [
      ...all.map((l) => lineFromData({ speaker: id, ...l, text: `[테스트] ${l.era} / ${l.expression}` })),
      ...Object.keys(c.eras).map((era) => lineFromData({ speaker: id, era, expression: 'none', text: `[테스트] ${era}에 없는 표정을 부르면 기본 표정이 나옵니다.` })),
      lineFromData({ speaker: other, text: '[테스트] 다른 인물로 바뀌면 페이드로 교체됩니다.' }),
      lineFromData({ speaker: id, text: '[테스트] 마지막 줄입니다. 대화가 끝나면 스탠딩도 사라집니다.' }),
    ];
  }
  return [
    lineFromData({ speaker: id, expression: 'neutral', text: '[테스트] 기본 표정입니다. Enter로 다음 줄로 넘어갑니다.' }),
    lineFromData({ speaker: id, expression: 'smile', text: '[테스트] 아직 없는 표정(smile)을 부르면 기본 표정이 나옵니다.' }),
    lineFromData({ speaker: 'widow', text: '[테스트] 다른 인물로 바뀌면 페이드로 교체됩니다.' }),
    lineFromData({ speaker: id, text: '[테스트] 화면 오른쪽에 두면 좌우가 뒤집혀 화면 중앙을 봅니다.' }, { portraitPosition: 'right' }),
    lineFromData({ speaker: id, text: '[테스트] 마지막 줄입니다. 대화가 끝나면 스탠딩도 사라집니다.' }),
  ];
}
