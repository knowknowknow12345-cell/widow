import { FIXED_DT } from '../core/GameTime';
import type { InputState } from '../core/Actions';

/**
 * Reusable dialogue / cutscene runner (오프닝·튜토리얼 명세 7, 14). DOM-free:
 * the renderer only reads `view`. Ticked at the fixed 60 Hz step.
 *
 * Controls: Z (jump) or Enter (confirm). While a line is typing the press shows
 * the whole line; while it waits the press goes to the next step.
 */
export interface DialogueLine {
  speakerId: string;
  speakerName: string;
  portraitId: string;
  /** Unknown ids fall back to the portrait's default expression (neutral). */
  expressionId?: string;
  /** Standing illustration of another time or in another outfit (config/Standings); left out: the character's default. */
  era?: string;
  body?: string;
  portraitPosition?: 'left' | 'right';
  text: string;
  /** Characters per second (default 35). */
  typingSpeed?: number;
  /** Seconds before typing starts / after the line is confirmed. */
  pauseBefore?: number;
  pauseAfter?: number;
  soundEffect?: string;
  /**
   * Cut the line off: when only this many characters are left to type, the line ends by itself and the
   * next step runs (e.g. "…소란스러워서—" interrupted by the window breaking). No input needed.
   */
  cutAt?: number;
  /** Continue by itself this many seconds after the line is fully shown (no input). */
  autoAdvance?: number;
  onStart?: () => void;
  onComplete?: () => void;
}

export type SequenceStep =
  | { type: 'line'; line: DialogueLine }
  /** Close the box and portrait (exit animation). */
  | { type: 'close' }
  | { type: 'wait'; seconds: number }
  /** Pan the camera to a point (null: back to the player). Does not wait unless `seconds` is given. */
  | { type: 'camera'; target: { x: number; y: number } | null; seconds?: number }
  /** Fade the screen to black (to 1) or back (to 0) over `seconds`. */
  | { type: 'fade'; to: number; seconds: number }
  | { type: 'sound'; id: string }
  | { type: 'event'; run: () => void }
  /** Wait until the condition holds (checked every tick), or `timeout` seconds pass. */
  | { type: 'until'; cond: () => boolean; timeout?: number };

export const DEFAULT_TYPING_SPEED = 35;
/** Enter / exit animation lengths (명세 7: portrait 0.2–0.3 s, box 0.15–0.2 s). */
export const PORTRAIT_ANIM = 0.25;
export const BOX_ANIM = 0.18;

export type DialoguePhase = 'idle' | 'enter' | 'pauseBefore' | 'typing' | 'waiting' | 'pauseAfter' | 'exit' | 'wait' | 'fade' | 'until';

/** Everything the dialogue view needs (read-only for renderers). */
export interface DialogueView {
  /** 0 = hidden, 1 = fully shown (enter / exit progress). */
  box: number;
  portrait: number;
  speakerName: string;
  portraitId: string;
  expressionId: string;
  /** '' = the character's default. */
  era: string;
  body: string;
  portraitPosition: 'left' | 'right';
  text: string;
  shown: number;
  /** ▼ icon: the line is complete and waits for Z / Enter. */
  waiting: boolean;
  /** Black overlay 0..1. */
  fade: number;
}

export class DialogueRunner {
  private steps: SequenceStep[] = [];
  private index = 0;
  phase: DialoguePhase = 'idle';
  private timer = 0;
  private dur = 0;
  private line: DialogueLine | null = null;
  private shownF = 0;
  private fadeFrom = 0;
  private fadeTo = 0;
  private cond: (() => boolean) | null = null;
  /** Blocks gameplay input while running. */
  blocking = false;
  private onDone: (() => void) | null = null;
  readonly view: DialogueView = {
    box: 0, portrait: 0, speakerName: '', portraitId: '', expressionId: 'neutral', era: '', body: '', portraitPosition: 'left',
    text: '', shown: 0, waiting: false, fade: 0,
  };
  /** Camera request of the running sequence (undefined: unchanged). */
  camera: { x: number; y: number } | null = null;
  /** Sound ids raised since the last drain (typing, confirm …); the browser shell plays them. */
  sounds: string[] = [];
  /** Lines shown so far (tests). */
  linesShown = 0;

  get running(): boolean { return this.phase !== 'idle'; }

  /** Start a sequence. `block` stops gameplay input until it ends. */
  play(steps: SequenceStep[], onDone?: () => void, block = true): void {
    this.steps = steps;
    this.index = 0;
    this.blocking = block;
    this.onDone = onDone ?? null;
    this.next();
  }

  /** Jump straight to the end state of the fade (e.g. a scene that starts black). */
  setFade(v: number): void { this.view.fade = v; }

  /** Break the sequence off: nothing of it is left on the screen, and `onDone` is not called. */
  stop(): void {
    this.steps = [];
    this.onDone = null;
    this.line = null;
    this.cond = null;
    this.blocking = false;
    this.phase = 'idle';
    Object.assign(this.view, { box: 0, portrait: 0, text: '', shown: 0, waiting: false, fade: 0 });
  }

  private next(): void {
    if (this.index >= this.steps.length) {
      // sequence over: an open box closes first
      if (this.view.box > 0 || this.view.portrait > 0) { this.startExit(); return; }
      this.phase = 'idle';
      this.blocking = false;
      const cb = this.onDone;
      this.onDone = null;
      cb?.();
      return;
    }
    const s = this.steps[this.index++];
    switch (s.type) {
      case 'line': this.startLine(s.line); break;
      case 'close': this.startExit(); break;
      case 'wait': this.phase = 'wait'; this.timer = 0; this.dur = s.seconds; break;
      case 'camera':
        this.camera = s.target;
        if (s.seconds) { this.phase = 'wait'; this.timer = 0; this.dur = s.seconds; } else this.next();
        break;
      case 'fade': this.phase = 'fade'; this.timer = 0; this.dur = s.seconds; this.fadeFrom = this.view.fade; this.fadeTo = s.to; break;
      case 'sound': this.sounds.push(s.id); this.next(); break;
      case 'event': s.run(); this.next(); break;
      case 'until':
        if (s.cond()) { this.next(); break; }
        this.phase = 'until'; this.timer = 0; this.dur = s.timeout ?? Infinity; this.cond = s.cond;
        break;
    }
  }

  private startLine(l: DialogueLine): void {
    const v = this.view;
    const sameSpeaker = v.box >= 1 && v.portrait >= 1 && v.portraitId === l.portraitId;
    this.line = l;
    v.speakerName = l.speakerName;
    v.portraitId = l.portraitId;
    v.expressionId = l.expressionId ?? 'neutral';
    v.era = l.era ?? '';
    v.body = l.body ?? '';
    v.portraitPosition = l.portraitPosition ?? 'left';
    v.text = l.text;
    v.shown = 0;
    v.waiting = false;
    this.shownF = 0;
    l.onStart?.();
    if (l.soundEffect) this.sounds.push(l.soundEffect);
    this.linesShown++;
    if (sameSpeaker) this.startPauseBefore(); // same speaker: no re-entry animation (명세 7)
    else { this.phase = 'enter'; this.timer = 0; }
  }

  private startPauseBefore(): void {
    this.phase = 'pauseBefore';
    this.timer = 0;
    this.dur = this.line?.pauseBefore ?? 0;
  }

  private startExit(): void {
    this.phase = 'exit';
    this.timer = 0;
    this.view.waiting = false;
  }

  /** One fixed tick. `input` is the raw input (Z = jump, Enter = confirm). */
  update(input: InputState): void {
    const dt = FIXED_DT, v = this.view;
    const press = input.pressed('jump') || input.pressed('confirm');
    this.timer += dt;
    switch (this.phase) {
      case 'idle': return;
      case 'enter': {
        v.portrait = Math.min(1, v.portrait + dt / PORTRAIT_ANIM);
        v.box = Math.min(1, v.box + dt / BOX_ANIM);
        if (v.portrait >= 1 && v.box >= 1) this.startPauseBefore();
        return;
      }
      case 'pauseBefore':
        if (this.timer >= this.dur) { this.phase = 'typing'; this.timer = 0; }
        return;
      case 'typing': {
        const l = this.line!;
        const before = Math.floor(this.shownF);
        this.shownF += (l.typingSpeed ?? DEFAULT_TYPING_SPEED) * dt;
        v.shown = Math.min(l.text.length, Math.floor(this.shownF));
        if (v.shown > before && v.shown % 2 === 1 && l.text[v.shown - 1] !== ' ') this.sounds.push('type');
        if (l.cutAt !== undefined) {
          // interrupted line: ends by itself just before its last characters
          if (v.shown >= l.text.length - l.cutAt) { this.line = null; l.onComplete?.(); this.next(); }
          return;
        }
        if (press) v.shown = l.text.length; // Z / Enter: show the whole line
        if (v.shown >= l.text.length) { this.phase = 'waiting'; this.timer = 0; v.waiting = l.autoAdvance === undefined; }
        return;
      }
      case 'waiting':
        if (this.line?.autoAdvance !== undefined) {
          if (this.timer >= this.line.autoAdvance) { this.phase = 'pauseAfter'; this.timer = 0; this.dur = this.line.pauseAfter ?? 0; }
          return;
        }
        if (press && this.timer > 0) {
          v.waiting = false;
          this.sounds.push('confirm');
          this.phase = 'pauseAfter';
          this.timer = 0;
          this.dur = this.line?.pauseAfter ?? 0;
        }
        return;
      case 'pauseAfter':
        if (this.timer >= this.dur) {
          const l = this.line;
          this.line = null;
          l?.onComplete?.();
          this.next();
        }
        return;
      case 'exit': {
        v.portrait = Math.max(0, v.portrait - dt / PORTRAIT_ANIM);
        v.box = Math.max(0, v.box - dt / BOX_ANIM);
        if (v.portrait <= 0 && v.box <= 0) {
          v.text = '';
          v.shown = 0;
          this.next();
        }
        return;
      }
      case 'wait':
        if (this.timer >= this.dur) this.next();
        return;
      case 'until':
        if (this.cond?.() || this.timer >= this.dur) { this.cond = null; this.next(); }
        return;
      case 'fade': {
        const k = this.dur > 0 ? Math.min(1, this.timer / this.dur) : 1;
        v.fade = this.fadeFrom + (this.fadeTo - this.fadeFrom) * k;
        if (k >= 1) this.next();
        return;
      }
    }
  }
}
