import type { AttrId } from '../config/AtAbilities';
import { ABILITY_CARD } from './AbsorbText';
import { acquire, type AtItemId } from '../config/AtParts';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import { BASE_SPOTS, type BaseSpot } from '../stages/HideoutBaseStage';
import { ACQUIRE } from './AcquireText';
import { CustomizeMenu } from './CustomizeMenu';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { openNextPeriod } from './Memories';
import { MEMORIES_TEXT, TEMP_REST_END, TEMP_REST_START } from './MemoriesText';
import { missionList, type MissionEntry } from './Missions';
import { PhoneCall } from './PhoneCall';
import type { HideoutProgress, RaidSave } from './RaidSave';
import { contactDue, openSecondRest, ROUTE_IDS } from './Routes';
import { CONTACT_LINES, CONTACT_SEND } from './RoutesText';
import { lineFromData } from './Speakers';

/** Fixed text of the base (아지트 명세). Do not reword or add lines. */
export const BASE_TEXT = {
  caption: 'HIDEOUT',
  arrive: '아까 받은 물건이나 장착해 볼까.',
  sofaGuide: '소파로 이동하여 AT 파츠를 장착하세요.',
  ready: '그럼... 준비도 마쳤으니 슬슬 가볼까.',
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
  /** Her rest begins (MEMORIES): opens the choice of the places, after the fade out. Absent: nothing happens. */
  rest?(): void;
  /** MISSION SELECT opens, after the fade out. Absent: the informant does not call. */
  routes?(): void;
}

/** enter: fade in · acquire: a part handed in late · talk: a line of Widow's · call: the informant on the telephone · customize: the sofa · missions: mission screen · ask / notice: box over it. */
export type HideoutPhase = 'enter' | 'free' | 'acquire' | 'ability' | 'talk' | 'call' | 'customize' | 'missions' | 'ask' | 'notice' | 'leaving';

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
  /** The board has the four routes too: the row under the missions leads to MISSION SELECT. */
  readonly routeRow: boolean;
  choice = 0;
  /** The customising screen while it is open. */
  menu: CustomizeMenu | null = null;
  /** The informant's call (null: none in this visit). */
  call: PhoneCall | null = null;
  /** The part on the card (phase 'acquire') and seconds since. */
  acquired: { id: AtItemId; t: number } | null = null;
  /** An absorbed ability an older save is owed the card of (phase 'ability'). */
  ability: { id: AttrId; t: number } | null = null;
  /** 0..1, the board coming closer. */
  missionOpen = 0;

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: HideoutCallbacks) {
    w.director = this;
    w.abilities = { ...save.abilities };
    w.special.load(save.absorb);
    w.parts = new Set(save.atParts.equipped);
    w.combat.loadout = save.weapons;
    w.combat.ensureWeaponUnlocked();
    this.missions = missionList(save);
    this.routeRow = !!cb.routes && save.routes.contacted;
    this.mark({ entered: true });
    this.dialogue.setFade(1);
    this.dialogue.play([
      { type: 'sound', id: 'ambience' },
      { type: 'wait', seconds: 0.5 },
      { type: 'fade', to: 0, seconds: 1.2 },
    ], () => {
      // a save from after the bar that never got the scanner (older than the parts): it is handed in here (명세 58)
      const late = !save.atParts.scannerGiven && acquire(save.atParts, 'scanner');
      if (late) { this.cb.save(this.save); this.acquired = { id: 'scanner', t: ACQUIRE.absorb }; this.phase = 'acquire'; this.sounds.push('atPart'); return; }
      this.arrive(false);
    });
  }

  /** Taken over from a save older than the absorption: the card is shown once, before anything else here. */
  private owed(): boolean {
    const id = this.save.absorb.notice[0];
    if (!id) return false;
    this.ability = { id, t: 0 };
    this.phase = 'ability';
    this.sounds.push('absorbCard');
    return true;
  }

  /** First visit since the parts: she looks at the thing she was given. */
  private arrive(late: boolean): void {
    if (this.owed()) return;
    const h = this.save.hideout, m = this.save.memories;
    if (this.cb.rest) openSecondRest(this.save); // two of the selectable stages are done: the next period opens (no scene of its own yet)
    if (this.cb.rest && openNextPeriod(this.save)) {
      this.cb.save(this.save);
      this.talk([{ type: 'wait', seconds: BASE_CAPTION_SECONDS - 1.2 }, ...TEMP_REST_START.map((d): SequenceStep => ({ type: 'line', line: lineFromData(d) }))], () => this.fadeOut(() => this.cb.rest!()));
      return;
    }
    if (m.state === 'done' && !m.returned) { // the rest is over: back in the main story
      this.save.memories = { ...m, returned: true };
      this.cb.save(this.save);
      this.talk([{ type: 'wait', seconds: BASE_CAPTION_SECONDS - 1.2 }, ...TEMP_REST_END.map((d): SequenceStep => ({ type: 'line', line: lineFromData(d) }))], () => { if (!this.contact()) this.phase = 'free'; });
      return;
    }
    if (this.contact()) return; // she was back already, from before there was a call
    if (this.save.atParts.tutorialDone) { if (h.readySeen) this.phase = 'free'; else this.ready(); return; }
    if (h.arrivalSeen && !late) { this.phase = 'free'; return; }
    this.phase = 'talk';
    this.dialogue.play([
      { type: 'wait', seconds: late ? 0.3 : BASE_CAPTION_SECONDS - 1.7 }, // the place name goes first
      { type: 'line', line: lineFromData({ speaker: 'widow', text: BASE_TEXT.arrive }) },
    ], () => { this.mark({ arrivalSeen: true }); this.phase = 'free'; });
  }

  /**
   * The informant calls (선택형 스테이지 명세 2): once, the first time she is back from a rest. Her telephone buzzes,
   * the controls are gone, they talk, the four routes arrive, he hangs up, and MISSION SELECT opens.
   */
  private contact(): boolean {
    if (!this.cb.routes || !contactDue(this.save)) return false;
    const call = (this.call = new PhoneCall(this.w, this.sounds));
    this.w.combat.cancel();
    this.phase = 'call';
    this.dialogue.play([{ type: 'wait', seconds: 0.9 }, ...call.steps(CONTACT_LINES, CONTACT_SEND)], () => {
      this.save.routes.contacted = true;
      this.cb.save(this.save);
      this.openRoutes();
    });
    return true;
  }

  /** To MISSION SELECT, over a short fade. */
  private openRoutes(): void {
    this.phase = 'leaving';
    this.dialogue.play([{ type: 'fade', to: 1, seconds: 0.45 }], () => this.cb.routes!());
  }

  private talk(steps: SequenceStep[], then: () => void): void {
    this.phase = 'talk';
    this.dialogue.play(steps, then);
  }

  /** The part is on: ready to go, and on to the case board (명세 31). */
  private ready(): void {
    this.phase = 'talk';
    this.dialogue.play([
      { type: 'wait', seconds: 0.25 },
      { type: 'line', line: lineFromData({ speaker: 'widow', text: BASE_TEXT.ready }) },
    ], () => { this.mark({ readySeen: true }); this.phase = 'free'; });
  }

  /** Place name: alpha 0..1. */
  get captionAlpha(): number {
    const t = this.time, T = BASE_CAPTION_SECONDS;
    return Math.max(0, Math.min(1, (t - 0.2) / 0.4, (T - t) / 0.6));
  }

  /** The row of the four routes is selected. */
  get onRoutes(): boolean { return this.routeRow && this.selected === this.missions.length; }

  /** Spot the guide points at: the sofa until a part was put on, then the board until it was opened (and again for the four routes, until she set out for one). */
  get guideSpot(): 'sofa' | 'board' | null {
    if (this.phase !== 'free' || this.save.memories.state === 'select') return null;
    const r = this.save.routes;
    return !this.save.atParts.tutorialDone ? 'sofa' : !this.save.hideout.missionTutorialDone || (this.routeRow && ROUTE_IDS.every((id) => !r.stages[id].entered)) ? 'board' : null;
  }
  get guiding(): boolean { return this.guideSpot !== null; }

  /** Top-centre guide text of the first visit. */
  get objective(): string | null {
    const g = this.guideSpot;
    if (this.phase === 'free' && this.save.memories.state === 'select') return this.spot?.id === 'exit' ? `Z — ${MEMORIES_TEXT.outing}` : MEMORIES_TEXT.toDoor;
    if (!g) return null;
    return this.spot?.id === g ? `Z — ${this.spot.label}` : g === 'sofa' ? BASE_TEXT.sofaGuide : BASE_TEXT.guide;
  }

  /** The mission screen (with its boxes) covers the game. */
  get missionScreen(): boolean { return this.phase === 'missions' || this.phase === 'ask' || this.phase === 'notice'; }

  /** ESC belongs to a screen while it is open, not to the pause. */
  get ownsEscape(): boolean { return this.missionScreen || this.phase === 'customize'; }

  update(input: InputState, _events: readonly WorldEvent[]): InputState {
    this.time += FIXED_DT;
    const talking = this.phase === 'talk' || this.phase === 'call';
    if (this.phase === 'call') this.call!.update();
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
      case 'ability': {
        const a = this.ability!;
        a.t += FIXED_DT;
        if (!ok || a.t < ABILITY_CARD.close) break;
        this.sounds.push('confirm');
        this.ability = null;
        this.save.absorb = { ...this.save.absorb, notice: this.save.absorb.notice.filter((n) => n !== a.id) };
        this.cb.save(this.save);
        this.arrive(false);
        break;
      }
      case 'acquire': {
        const a = this.acquired!;
        a.t += FIXED_DT;
        if (ok && a.t >= ACQUIRE.close) { this.sounds.push('confirm'); this.acquired = null; this.arrive(true); }
        break;
      }
      case 'customize': {
        const m = this.menu!, open = m.update(input);
        while (m.sounds.length) this.sounds.push(m.sounds.shift()!);
        if (open) break;
        this.menu = null;
        if (this.save.atParts.tutorialDone && !this.save.hideout.readySeen) this.ready(); else this.phase = 'free';
        break;
      }
      case 'missions': {
        const e = this.missions[this.selected];
        if (back) { this.sounds.push('menu'); this.phase = 'free'; break; }
        if (turn) {
          const i = Math.max(0, Math.min(this.missions.length - (this.routeRow ? 0 : 1), this.selected + turn));
          if (i !== this.selected) { this.selected = i; this.sounds.push('paper'); }
        } else if (ok && this.onRoutes) { this.sounds.push('confirm'); this.openRoutes(); } else if (ok && e?.status === 'available') { this.sounds.push('confirm'); this.choice = 0; this.phase = 'ask'; }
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
        this.selected = this.routeRow ? this.missions.length : Math.max(0, this.missions.findIndex((e) => e.status === 'available'));
        this.missionOpen = 0;
        this.phase = 'missions';
        if (!this.save.hideout.missionTutorialDone) this.mark({ missionTutorialDone: true });
        break;
      case 'sofa':
        this.w.combat.cancel();
        this.sounds.push('paper');
        this.menu = new CustomizeMenu(this.save.atParts, !this.save.atParts.tutorialDone, (on) => {
          if (on === 'scanner') this.save.atParts.tutorialDone = true;
          this.w.parts = new Set(this.save.atParts.equipped);
          this.cb.save(this.save);
        });
        this.phase = 'customize';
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
