import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import { BASE_SPOTS, type BaseSpot } from '../stages/HideoutBaseStage';
import { DialogueRunner } from './Dialogue';
import type { RaidSave } from './RaidSave';

/** The mission Widow leaves for next. Only its id: STAGE 02 itself is not built. */
export const NEXT_MISSION = 'stage02';

/** Fixed UI text of the base (아지트 명세 6, 7). No story lines here. */
export const BASE_TEXT = {
  caption: 'HIDEOUT',
  prompt: '출발',
  ask: '다음 임무로 출발하시겠습니까?',
  options: ['출발한다.', '아직 머무른다.'],
  notReady: ['다음 임무는 아직 개발 중입니다.', '진행 상황은 저장되었습니다. 아지트로 돌아갑니다.'],
} as const;

export const BASE_CAPTION_SECONDS = 2.8;

export interface HideoutCallbacks {
  save(data: RaidSave): void;
  /** Is this mission playable? False: the notice is shown and Widow stays. */
  canDepart(mission: string): boolean;
  /** Called after the fade out. */
  depart(mission: string): void;
}

export type HideoutPhase = 'enter' | 'free' | 'ask' | 'notice' | 'leaving';

/**
 * The hideout as home base: a safe room between missions. Fades in, shows the place name and hands over
 * control; the exit asks before leaving. It unlocks nothing and heals nothing by itself. DOM-free.
 */
export class HideoutDirector implements WorldDirector {
  /** Fades only (shared story UI); no lines are played here. */
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: HideoutPhase = 'enter';
  /** Seconds since entering (caption). */
  time = 0;
  /** Spot in reach while free. */
  spot: BaseSpot | null = null;
  /** Selected option of the question. */
  choice = 0;

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: HideoutCallbacks) {
    w.director = this;
    w.abilities = { ...save.abilities };
    w.combat.ensureWeaponUnlocked();
    this.save.hideout = { ...this.save.hideout, entered: true };
    this.persist();
    this.dialogue.setFade(1);
    this.dialogue.play([
      { type: 'sound', id: 'ambience' },
      { type: 'wait', seconds: 0.5 },
      { type: 'fade', to: 0, seconds: 1.2 },
    ], () => { this.phase = 'free'; });
  }

  /** Place name: alpha 0..1. */
  get captionAlpha(): number {
    const t = this.time, T = BASE_CAPTION_SECONDS;
    return Math.max(0, Math.min(1, (t - 0.2) / 0.4, (T - t) / 0.6));
  }

  update(input: InputState, _events: readonly WorldEvent[]): InputState {
    this.time += FIXED_DT;
    this.dialogue.update(InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    const p = this.w.player;
    const ok = input.pressed('confirm') || input.pressed('jump');
    switch (this.phase) {
      case 'free':
        this.spot = p.grounded && !p.dead ? BASE_SPOTS.find((s) => Math.abs(p.cx - s.x) <= s.half) ?? null : null;
        if (this.spot && input.pressed('confirm')) { this.use(this.spot); return InputState.EMPTY; }
        return input;
      case 'ask':
        if (input.pressed('up') || input.pressed('down')) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
        if (ok) { this.sounds.push('confirm'); if (this.choice === 0) this.leave(); else this.phase = 'free'; }
        return InputState.EMPTY; // the closing key never becomes a jump
      case 'notice':
        if (ok) { this.sounds.push('confirm'); this.phase = 'free'; }
        return InputState.EMPTY;
      default:
        return InputState.EMPTY;
    }
  }

  private use(spot: BaseSpot): void {
    this.spot = null;
    this.sounds.push('confirm');
    switch (spot.id) {
      case 'exit': this.choice = 0; this.phase = 'ask'; break;
    }
  }

  private leave(): void {
    this.save.hideout = { ...this.save.hideout, departReady: NEXT_MISSION };
    this.persist();
    if (!this.cb.canDepart(NEXT_MISSION)) { this.phase = 'notice'; return; }
    this.phase = 'leaving';
    this.sounds.push('door');
    this.dialogue.play([{ type: 'fade', to: 1, seconds: 0.8 }], () => this.cb.depart(NEXT_MISSION));
  }

  private persist(): void { this.cb.save(this.save); }
}
