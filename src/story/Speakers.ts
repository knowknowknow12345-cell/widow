import { STANDINGS } from '../config/Standings';
import type { DialogueLine } from './Dialogue';

/** Dialogue data as written in JSON: who, which expression, what. */
export interface LineData { speaker: string; expression?: string; text: string }

/** Data → dialogue line: the name plate and portrait come from the character's own config. */
export function lineFromData(d: LineData, extra: Partial<DialogueLine> = {}): DialogueLine {
  const c = STANDINGS[d.speaker];
  const widow = d.speaker === 'widow';
  return {
    speakerId: d.speaker, speakerName: c?.displayName ?? (widow ? '위도우' : d.speaker), portraitId: c || widow ? d.speaker : '',
    expressionId: d.expression ?? c?.defaultExpression ?? 'neutral', portraitPosition: c?.screen.side ?? 'left',
    text: d.text, ...extra,
  };
}

/** TEMPORARY check of a standing illustration (`?stage=raid4&from=<checkpoint>&talk=<id>[&say=<own line>]`, never saved). Not story text. */
export function standingTest(id: string, say?: string | null): DialogueLine[] {
  if (say) return [lineFromData({ speaker: id, text: say })];
  return [
    lineFromData({ speaker: id, expression: 'neutral', text: '[테스트] 기본 표정입니다. Enter로 다음 줄로 넘어갑니다.' }),
    lineFromData({ speaker: id, expression: 'smile', text: '[테스트] 아직 없는 표정(smile)을 부르면 기본 표정이 나옵니다.' }),
    lineFromData({ speaker: 'widow', text: '[테스트] 다른 인물로 바뀌면 페이드로 교체됩니다.' }),
    lineFromData({ speaker: id, text: '[테스트] 화면 오른쪽에 두면 좌우가 뒤집혀 화면 중앙을 봅니다.' }, { portraitPosition: 'right' }),
    lineFromData({ speaker: id, text: '[테스트] 마지막 줄입니다. 대화가 끝나면 스탠딩도 사라집니다.' }),
  ];
}
