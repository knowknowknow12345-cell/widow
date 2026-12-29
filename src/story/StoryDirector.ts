import { newWeapons } from '../config/Weapons';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { TUTORIAL_STEPS, TutorialTracker, say, type TutorialStep } from './Tutorial';
import type { SaveData } from './SaveData';
import { allUnlocked, type AbilityId } from './Abilities';

/**
 * Opening → 15-step tutorial → ending (오프닝·튜토리얼 명세 3, 9–13). DOM-free:
 * it drives the dialogue runner, reads what the player does, and reports saves
 * and the stage change through callbacks. Renderers read `view`-like fields only.
 */
export type StoryPhase =
  | 'opening' | 'stepIntro' | 'step' | 'stepDone'
  | 'endingTalk' | 'toDoor' | 'doorTalk' | 'walkOut' | 'fadeOut' | 'title' | 'next';

export interface StoryCallbacks {
  /** Persist progress (called on every step completion and at the end). */
  save(data: SaveData): void;
  /** The tutorial is over: go to the next stage ('raid4'). */
  finish(nextStage: string): void;
}

/** Zone each step continues from (index = step). */
const STEP_ZONE = ['living', 'move', 'dash', 'dash', 'dash', 'wall', 'sword', 'sword', 'sword', 'sword', 'sword', 'needle', 'needle', 'needle', 'combo'];

export const TITLE_SECONDS = 5;
/** Check mark time after a step is done (명세 10: 완료 표시). */
export const STEP_DONE_SECONDS = 0.9;

export class StoryDirector implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly tracker: TutorialTracker;
  phase: StoryPhase = 'opening';
  stepIndex = 0;
  /** Seconds in the current phase (renderer animations). */
  phaseTime = 0;
  /** Sounds for the browser shell (drained by it). */
  readonly sounds: string[] = [];
  /** Eased camera focus while a cutscene points the camera somewhere. */
  private focus: { x: number; y: number } | null = null;
  /** The ending's scripted walk to the door. */
  private walkTarget = 0;
  /** Unlock-everything developer switch (never saved). */
  devUnlocked = false;

  constructor(readonly w: GameWorld, readonly save: SaveData, private cb: StoryCallbacks) {
    this.tracker = new TutorialTracker(w);
    w.director = this;
    w.safeMode = true;
    w.abilities = { ...save.abilities };
    w.combat.loadout = newWeapons();
    w.combat.ensureWeaponUnlocked();
    this.stepIndex = Math.min(save.tutorialStep, TUTORIAL_STEPS.length);
    if (save.tutorialDone) {
      this.stepIndex = TUTORIAL_STEPS.length;
      w.teleport('door');
      this.enterToDoor();
    } else if (!save.openingSeen) {
      this.playOpening();
    } else {
      if (this.stepIndex > 0) w.teleport(STEP_ZONE[this.stepIndex] ?? 'living');
      this.dialogue.setFade(1);
      this.dialogue.play([{ type: 'fade', to: 0, seconds: 0.8 }], () => this.startStep(this.stepIndex), false);
      this.phase = 'stepIntro';
    }
  }

  get step(): TutorialStep | null { return TUTORIAL_STEPS[this.stepIndex] ?? null; }
  get stepCount(): number { return TUTORIAL_STEPS.length; }
  /** Tutorial panel is shown (명세 10). */
  get showTutorialUi(): boolean { return this.phase === 'step' || this.phase === 'stepDone' || (this.phase === 'stepIntro' && this.stepIndex > 0 && !this.dialogue.blocking); }

  private setPhase(p: StoryPhase): void { this.phase = p; this.phaseTime = 0; }

  private point(id: string): { x: number; y: number } {
    return this.w.stage.points?.find((p) => p.id === id) ?? { x: this.w.player.cx, y: this.w.player.cy };
  }

  // ------------------------------------------------------------------ opening

  private playOpening(): void {
    this.setPhase('opening');
    this.dialogue.setFade(1);
    const dummy = this.point('openingDummy');
    const steps: SequenceStep[] = [
      { type: 'sound', id: 'ambience' },
      { type: 'wait', seconds: 0.6 },
      { type: 'fade', to: 0, seconds: 1.5 },
      { type: 'wait', seconds: 0.4 },
      { type: 'line', line: say('……벌써 세 곳인가.', { pauseBefore: 0.2 }) },
      { type: 'line', line: say('그렇게 뒤집어 놓고도 제대로 된 단서 하나 없다니.') },
      { type: 'line', line: say('이번에는 뭐라도 건졌으면 좋겠는데.') },
      { type: 'close' },
      { type: 'camera', target: dummy, seconds: 1.6 },
      { type: 'line', line: say('뭐, 서두르다가 죽으면 아무 의미도 없으니까.') },
      { type: 'line', line: say('나는 절대로 죽을 수 없어.') },
      { type: 'line', line: say('절대로.', { pauseBefore: 0.7 }) }, // 0.7 s of silence first (명세 3)
      { type: 'line', line: say('……자, 가볍게 몸이나 풀어 볼까.') },
      { type: 'close' },
      { type: 'camera', target: null, seconds: 0.5 },
    ];
    this.dialogue.play(steps, () => {
      this.save.openingSeen = true;
      this.persist();
      this.startStep(0);
    });
  }

  // ------------------------------------------------------------------ tutorial

  private startStep(i: number): void {
    this.stepIndex = i;
    const s = TUTORIAL_STEPS[i];
    if (!s) { this.startEnding(); return; }
    if (s.before && s.before.length > 0) {
      this.setPhase('stepIntro');
      this.dialogue.play(s.before.map((line) => ({ type: 'line' as const, line })), () => this.beginStep());
    } else this.beginStep();
  }

  private beginStep(): void {
    this.tracker.reset();
    this.setPhase('step');
  }

  private completeStep(): void {
    this.sounds.push('check');
    this.setPhase('stepDone');
    this.save.tutorialStep = this.stepIndex + 1;
    this.persist();
  }

  // ------------------------------------------------------------------ ending

  private startEnding(): void {
    this.setPhase('endingTalk');
    this.dialogue.play([
      { type: 'wait', seconds: 0.8 }, // the goal UI is gone; a moment of idle
      { type: 'line', line: say('……이 정도면 됐나.') },
      { type: 'line', line: say('감각도 나쁘지 않고.') },
    ], () => {
      this.save.tutorialDone = true;
      this.persist();
      this.enterToDoor();
    });
  }

  private enterToDoor(): void { this.setPhase('toDoor'); }

  /** Objective text after the tutorial (명세 13: 문으로 안내). */
  get objective(): string | null {
    return this.phase === 'toDoor' ? '출구로 이동' : null;
  }

  /** Where the screen-edge arrow points (null: none). */
  get goalX(): number | null {
    if (this.phase === 'toDoor') return this.point('doorTrigger').x;
    if (this.phase === 'step') return this.step?.goalX ?? null;
    return null;
  }

  // ------------------------------------------------------------------ tick

  update(input: InputState, events: readonly WorldEvent[]): InputState {
    const w = this.w;
    this.phaseTime += FIXED_DT;
    this.dialogue.update(input);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.tracker.observe(events);
    this.updateCamera();

    switch (this.phase) {
      case 'step': {
        const s = this.step;
        if (s && s.check(this.tracker)) this.completeStep();
        break;
      }
      case 'stepDone':
        if (this.phaseTime >= STEP_DONE_SECONDS) this.startStep(this.stepIndex + 1);
        break;
      case 'toDoor': {
        const trig = this.point('doorTrigger');
        if (w.player.grounded && w.player.cx >= trig.x) {
          this.setPhase('doorTalk');
          this.dialogue.play([
            { type: 'line', line: say('네 번째.') },
            { type: 'line', line: say('이번에는 제발 헛걸음이 아니었으면 좋겠네.') },
          ], () => {
            this.walkTarget = this.point('door').x;
            this.setPhase('walkOut');
          });
        }
        break;
      }
      case 'walkOut': {
        // scripted walk into the door (명세 13), then fade
        if (w.player.cx >= this.walkTarget - 4 || this.phaseTime > 4) {
          this.setPhase('fadeOut');
          this.sounds.push('door');
          this.dialogue.play([{ type: 'fade', to: 1, seconds: 1 }], () => {
            this.setPhase('title');
            this.sounds.push('title');
            this.save.stage = 'raid4';
            this.persist();
          });
          return InputState.EMPTY;
        }
        return InputState.of({ held: ['right'] });
      }
      case 'fadeOut':
        return InputState.EMPTY;
      case 'title':
        if (this.phaseTime >= TITLE_SECONDS || (this.phaseTime > 1.5 && (input.pressed('jump') || input.pressed('confirm')))) {
          this.setPhase('next');
          this.cb.finish('raid4');
        }
        return InputState.EMPTY;
      case 'next':
        return InputState.EMPTY;
      default: break;
    }
    return this.dialogue.blocking ? InputState.EMPTY : input;
  }

  /** Cutscene camera: ease toward the requested point, then back to the player. */
  private updateCamera(): void {
    const w = this.w, req = this.dialogue.camera, p = w.player;
    if (!req && !this.focus) return;
    const cur = this.focus ?? { x: p.cx, y: p.cy };
    const tgt = req ?? { x: p.cx, y: p.cy };
    const k = 1 - Math.exp((req ? -3.2 : -6) * FIXED_DT); // pans out slowly, returns faster
    cur.x += (tgt.x - cur.x) * k;
    cur.y += (tgt.y - cur.y) * k;
    this.focus = cur;
    if (!req && Math.hypot(tgt.x - cur.x, tgt.y - cur.y) < 6) { this.focus = null; w.cameraFocus = null; return; }
    w.cameraFocus = { x: cur.x, y: cur.y };
  }

  private persist(): void {
    if (this.devUnlocked) {
      // dev unlocks are never written: save the real unlock state
      this.cb.save({ ...this.save, abilities: { ...this.save.abilities } });
    } else {
      this.save.abilities = { ...this.w.abilities };
      this.cb.save({ ...this.save, abilities: { ...this.save.abilities } });
    }
  }

  /** Unlock an ability for real (later stages); saved. */
  unlock(id: AbilityId): void {
    this.save.abilities[id] = true;
    this.w.abilities[id] = true;
    this.persist();
  }

  /** Developer switch: everything unlocked for this session only (명세 8: 일반 플레이에는 노출하지 않음). */
  devUnlockAll(): void {
    this.devUnlocked = true;
    this.w.abilities = allUnlocked();
  }

  /** Developer: jump to a tutorial step (debug panel). */
  devSkipTo(i: number): void {
    this.dialogue.play([], undefined, false);
    this.w.cameraFocus = null;
    this.focus = null;
    const clamped = Math.max(0, Math.min(TUTORIAL_STEPS.length, i));
    if (clamped < TUTORIAL_STEPS.length) this.w.teleport(STEP_ZONE[clamped] ?? 'living');
    this.startStep(clamped);
  }
}
