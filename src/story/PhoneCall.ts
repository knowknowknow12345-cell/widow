import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { SequenceStep } from './Dialogue';
import type { CallLine } from './RoutesText';
import { lineFromData } from './Speakers';

/** Seconds: it buzzes before she takes it, how often, and what is left on the screen after he hung up. */
export const CALL = { ring: 1.9, buzz: 0.95, raise: 0.35, lower: 0.3, over: 0.9, /** Between two routes arriving. */ route: 0.26 } as const;

/**
 * The informant on her telephone: it buzzes, she takes it, they talk, it ends. DOM-free: the strip on the screen
 * (`rendering/CallRenderer`), the phone at her ear and her raised arm (`player.scriptUpper`) read it.
 */
export class PhoneCall {
  state: 'ring' | 'on' | 'over' | 'gone' = 'ring';
  /** Seconds in this state. */
  t = 0;
  /** Seconds since each of the four routes arrived. */
  readonly routes: number[] = [];
  private buzzed = 0;

  constructor(private w: GameWorld, readonly sounds: string[]) {}

  /** `send`: after this line (index) he sends the four routes. */
  steps(lines: readonly CallLine[], send = -1): SequenceStep[] {
    const p = this.w.player;
    return [
      { type: 'event', run: () => this.go('ring') },
      { type: 'wait', seconds: CALL.ring },
      { type: 'event', run: () => { this.go('on'); this.sounds.push('phonePick'); } },
      { type: 'wait', seconds: CALL.raise + 0.3 },
      ...lines.flatMap(([speaker, text], i): SequenceStep[] => [
        { type: 'line', line: lineFromData({ speaker, text }) },
        ...(i === send ? [0, 1, 2, 3].flatMap((): SequenceStep[] => [{ type: 'event', run: () => { this.routes.push(0); this.sounds.push('routeIn'); } }, { type: 'wait', seconds: CALL.route }]) : []),
      ]),
      { type: 'close' },
      { type: 'event', run: () => { this.go('over'); this.sounds.push('phoneEnd'); } },
      { type: 'wait', seconds: CALL.over },
      { type: 'event', run: () => { this.go('gone'); p.scriptUpper = null; } },
    ];
  }

  private go(s: PhoneCall['state']): void { this.state = s; this.t = 0; }

  /** The phone is at her ear: 0..1. */
  get raised(): number {
    if (this.state === 'on') return Math.min(1, this.t / CALL.raise);
    if (this.state === 'over') return Math.max(0, 1 - this.t / CALL.lower);
    return 0;
  }

  update(): void {
    this.t += FIXED_DT;
    for (let i = 0; i < this.routes.length; i++) this.routes[i] += FIXED_DT;
    if (this.state === 'ring') {
      if (this.t >= this.buzzed * CALL.buzz) { this.buzzed++; this.sounds.push('phoneBuzz'); }
    } else if (this.state !== 'gone') this.w.player.scriptUpper = this.raised > 0 ? { clip: 'phoneCall', t: this.raised } : null;
  }
}
