import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import { BASE_SPOTS, type BaseSpot } from '../stages/HideoutBaseStage';
import { DialogueRunner } from './Dialogue';
import { missionList, type MissionEntry } from './Missions';
import type { HideoutProgress, RaidSave } from './RaidSave';
import { lineFromData } from './Speakers';

/** Fixed text of the base (아지트 명세). Do not reword or add lines. */
export const BASE_TEXT = {
  caption: 'HIDEOUT',
  arrive: '가져온 정보로 습격해볼까.',
  guide: '사건 게시판으로 이동하세요.',
  notOut: '지금은 나갈 필요 없다.',
  options: ['출발한다.', '취소한다.'],
  notReady: '해당 임무는 아직 준비 중입니다.',
} as const;

export const BASE_CAPTION_SECONDS = 2.8;
/** The board comes closer when it is opened (seconds, picture only). */
export const MISSION_OPEN_SECONDS = 0.22;

export interface HideoutCallbacks {
  save(data: RaidSave): void;
  /** Is this mission playable? False: the notice is shown and the mission screen stays. */
  canDepart(mission: string): boolean;
  /** Called after the fade out. */
  depart(mission: string): void;
  /**
   * Where the right-hand door leads right now (daily outings, never raids). Absent / null: Widow stays in.
   * The returned function is called after the fade out.
   */
  outing?(save: RaidSave): (() => void) | null;
}

/** enter: fade in · talk: a line of Widow's · missions: mission screen · ask / notice: box over it. */
export type HideoutPhase = 'enter' | 'free' | 'talk' | 'missions' | 'ask' | 'notice' | 'leaving';

/**
 * The hideout as home base: a safe room between missions. The case board opens the mission screen (raids),
 * the right-hand door is for daily outings later. Z near either uses it instead of jumping; everywhere else Z
 * jumps as always. It unlocks nothing and heals nothing by itself. DOM-free.
 */
export class HideoutDirector implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: HideoutPhase = 'enter';
  /** Seconds since entering (caption). */
  time = 0;
  /** Spot in reach while free. */
  spot: BaseSpot | null = null;
  /** Mission screen: listed cases, the selected one, and the selected answer of the question. */
  readonly missions: readonly MissionEntry[];
  selected = 0;
  choice = 0;
  /** 0..1, the board coming closer. */
  missionOpen = 0;

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: HideoutCallbacks) {
    w.director = this;
    w.abilities = { ...save.abilities };
    w.combat.ensureWeaponUnlocked();
    this.missions = missionList(save);
    this.mark({ entered: true });
    const free = () => { this.phase = 'free'; };
    this.dialogue.setFade(1);
    this.dialogue.play([
      { type: 'sound', id: 'ambience' },
      { type: 'wait', seconds: 0.5 },
      { type: 'fade', to: 0, seconds: 1.2 },
    ], () => {
      if (save.hideout.arrivalSeen || save.hideout.missionTutorialDone) { free(); return; }
      this.phase = 'talk';
      this.dialogue.play([
        { type: 'wait', seconds: BASE_CAPTION_SECONDS - 1.7 }, // the place name goes first
        { type: 'line', line: lineFromData({ speaker: 'widow', text: BASE_TEXT.arrive }) },
      ], () => { this.mark({ arrivalSeen: true }); free(); });
    });
  }

  /** Place name: alpha 0..1. */
  get captionAlpha(): number {
    const t = this.time, T = BASE_CAPTION_SECONDS;
    return Math.max(0, Math.min(1, (t - 0.2) / 0.4, (T - t) / 0.6));
  }

  /** First visit: the board is still to be opened. */
  get guiding(): boolean { return this.phase === 'free' && !this.save.hideout.missionTutorialDone; }

  /** Top-centre guide text of the first visit. */
  get objective(): string | null {
    if (!this.guiding) return null;
    return this.spot?.id === 'board' ? `Z — ${this.spot.label}` : BASE_TEXT.guide;
  }

  /** The mission screen (with its boxes) covers the game. */
  get missionScreen(): boolean { return this.phase === 'missions' || this.phase === 'ask' || this.phase === 'notice'; }

  /** ESC belongs to the mission screen while it is open, not to the pause. */
  get ownsEscape(): boolean { return this.missionScreen; }

  update(input: InputState, _events: readonly WorldEvent[]): InputState {
    this.time += FIXED_DT;
    const talking = this.phase === 'talk';
    this.dialogue.update(talking ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    if (talking) return InputState.EMPTY; // also on the tick it ends: the closing Z never jumps
    if (this.missionScreen) this.missionOpen = Math.min(1, this.missionOpen + FIXED_DT / MISSION_OPEN_SECONDS);
    const ok = input.pressed('jump') || input.pressed('confirm'), back = input.pressed('pause');
    const turn = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0);
    const p = this.w.player;
    switch (this.phase) {
      case 'free':
        this.spot = p.grounded && !p.dead ? BASE_SPOTS.find((s) => Math.abs(p.cx - s.x) <= s.half) ?? null : null;
        // interaction before the jump: this Z goes no further
        if (this.spot && input.pressed('jump')) { this.use(this.spot); return InputState.EMPTY; }
        return input;
      case 'missions': {
        const e = this.missions[this.selected];
        if (back) { this.sounds.push('menu'); this.phase = 'free'; break; }
        if (turn) {
          const i = Math.max(0, Math.min(this.missions.length - 1, this.selected + turn));
          if (i !== this.selected) { this.selected = i; this.sounds.push('paper'); }
        } else if (ok && e?.status === 'available') { this.sounds.push('confirm'); this.choice = 0; this.phase = 'ask'; }
        break;
      }
      case 'ask':
        if (back) { this.sounds.push('menu'); this.phase = 'missions'; break; }
        if (turn) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
        else if (ok) { this.sounds.push('confirm'); if (this.choice === 0) this.depart(this.missions[this.selected].mission.id); else this.phase = 'missions'; }
        break;
      case 'notice':
        if (ok || back) { this.sounds.push('confirm'); this.phase = 'missions'; }
        break;
    }
    return InputState.EMPTY;
  }

  private use(spot: BaseSpot): void {
    this.spot = null;
    switch (spot.id) {
      case 'board':
        this.sounds.push('paper');
        this.selected = Math.max(0, this.missions.findIndex((e) => e.status === 'available'));
        this.missionOpen = 0;
        this.phase = 'missions';
        if (!this.save.hideout.missionTutorialDone) this.mark({ missionTutorialDone: true });
        break;
      case 'exit': {
        const go = this.cb.outing?.(this.save);
        if (go) { this.fadeOut(go); break; }
        this.phase = 'talk';
        this.dialogue.play([{ type: 'line', line: lineFromData({ speaker: 'widow', text: BASE_TEXT.notOut }) }], () => { this.phase = 'free'; });
        break;
      }
    }
  }

  private depart(mission: string): void {
    if (!this.cb.canDepart(mission)) { this.phase = 'notice'; return; }
    this.mark({ departReady: mission });
    this.fadeOut(() => this.cb.depart(mission));
  }

  private fadeOut(then: () => void): void {
    this.phase = 'leaving';
    this.sounds.push('door');
    this.dialogue.play([{ type: 'fade', to: 1, seconds: 0.8 }], then);
  }

  private mark(p: Partial<HideoutProgress>): void {
    this.save.hideout = { ...this.save.hideout, ...p };
    this.cb.save(this.save);
  }
}
