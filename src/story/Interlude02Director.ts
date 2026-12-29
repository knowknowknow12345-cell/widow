import { FIXED_DT } from '../core/GameTime';
import type { InputState } from '../core/Actions';
import { STANDINGS } from '../config/Standings';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { setPose, stepActor, walkActor, type InterludeActor, type InterludePose } from './Interlude01Director';
import { BAR02, DREAM02, DREAM_FACES, NAMES02, VOICE02, WARD02, type Speaker02 } from './Interlude02Text';
import { advanceInterlude02, type Interlude02State, type RaidSave } from './RaidSave';
import { SkipHold } from './SkipHold';

export type Scene02 = 'bar' | 'dream' | 'ward';
/** What is on the picture (the black between the scenes shows nothing). */
export type Shown02 = Scene02 | 'black';
export type CribState = 'parts' | 'partial' | 'almost' | 'done';

/** Places (px on the 640x360 view) and times. */
export const LAYOUT02 = {
  floorY: 266,
  bar: { from: -40, widow: 207, speed: 74, informant: 404, papers: 252, papersHis: 372 },
  home: { her: 268, him: 316, herNear: 280, himStand: 330, herStand: 289, crib: 356, cribY: 188 },
  /** What the picture shows of the room: middle and enlargement. While they talk both stand clear of her illustration (left, to x 230). */
  view: { room: { x: 306, y: 201, k: 1.25 }, close: { x: 296, y: 214, k: 1.6 }, wish: { x: 324, y: 215, k: 1.6 }, crib: { x: 414, y: 220, k: 1.9 }, pair: { x: 325, y: 208, k: 1.45 } },
  ward: { bed: 222, bedY: 230, informant: 458, door: 592, seatH: 32 },
} as const;

/** A person of the dream or in the hospital bed: a clip of `people.json`. */
export interface Figure { clip: string; t: number; x: number; facing: 1 | -1 }
export interface Eased { v: number; to: number; sec: number }
const eased = (v = 0): Eased => ({ v, to: v, sec: 1 });

export interface Interlude02Callbacks { save(s: RaidSave): void; finish(): void }

/** The scene a save goes on with. */
export const sceneOf = (s: Interlude02State): Scene02 => (s === 'fainted' ? 'dream' : s === 'dreamt' ? 'ward' : 'bar');

/**
 * INTERLUDE 02 — 지쳐버린 실 (STAGE 02 클리어 후 시나리오 명세 15–37): the bar, where she faints; a happy day long ago,
 * dreamt in black and white; the hospital; then the rest period. DOM-free and driven by `DialogueRunner` steps
 * like INTERLUDE 01. The three scenes run one after the other; holding C leaves out the one that runs, with
 * everything it leads to in place.
 */
export class Interlude02Director {
  readonly dialogue = new DialogueRunner();
  readonly skip = new SkipHold();
  /** The scene that runs, and what can be seen of it. */
  scene: Scene02;
  shown: Shown02 = 'black';
  readonly widow: InterludeActor;
  readonly informant: InterludeActor;
  readonly props = { glass: 'hand' as 'hand' | 'mouth' | 'table', glassFill: 0.7, papers: 'none' as 'none' | 'hand' | 'hers' | 'his' };
  // ---- before she faints: 0..1 each
  readonly shake = eased();
  readonly edge = eased();
  readonly blur = eased();
  // ---- the dream
  readonly her: Figure = { clip: 'watch', t: 0, x: LAYOUT02.home.her, facing: 1 };
  readonly him: Figure = { clip: 'read', t: 0, x: LAYOUT02.home.him, facing: 1 };
  crib: CribState = 'parts';
  /** Tape: 1 while the picture is the black and white one; `noise`: how much of it is static; `warp`: he comes apart. */
  tape = false;
  readonly noise = eased();
  readonly warp = eased();
  readonly couple = eased(1);
  readonly closeup = eased();
  readonly view: { x: number; y: number; k: number } = { ...LAYOUT02.view.room };
  private viewTo: { x: number; y: number; k: number } = { ...LAYOUT02.view.room };
  private viewFrom = { ...LAYOUT02.view.room } as { x: number; y: number; k: number };
  private viewT = 1;
  private viewSec = 1;
  // ---- the hospital
  readonly patient: Figure = { clip: 'sleep', t: 0, x: LAYOUT02.ward.bed, facing: 1 };
  door = false;

  speaking: Speaker02 | null = null;
  readonly linesShown: string[] = [];
  sounds: string[] = [];
  paused = false;
  finished = false;
  time = 0;

  constructor(readonly save: RaidSave, private cb: Interlude02Callbacks, from: Scene02 | null = null) {
    const a = (id: 'widow' | 'informant', x: number, facing: 1 | -1, pose: InterludePose): InterludeActor => ({ id, x, facing, pose, visible: true, target: null, speed: 70, walkT: 0, poseT: 0, seated: 0, face: 'focus' });
    this.widow = a('widow', LAYOUT02.bar.from, 1, 'stand');
    this.informant = a('informant', LAYOUT02.bar.informant, -1, 'sit');
    this.scene = from ?? sceneOf(save.interlude02);
    this.start(this.scene);
  }

  private start(s: Scene02): void {
    this.scene = s;
    this.shown = 'black';
    this.tape = false;
    this.speaking = null;
    this.dialogue.setFade(1);
    this.skip.start();
    this.dialogue.play(s === 'bar' ? this.barSteps() : s === 'dream' ? this.dreamSteps() : this.wardSteps(), () => this.leave());
  }

  /** The scene is over, watched or left out: what it leads to holds from now on. */
  private leave(): void {
    this.sounds.push('bgmStop', 'ambienceStop', 'muffleOff');
    if (this.scene === 'bar') { this.state('requested'); this.state('fainted'); this.start('dream'); return; }
    if (this.scene === 'dream') { this.state('dreamt'); this.start('ward'); return; }
    this.save.resting = true;
    this.state('complete');
    this.shown = 'black';
    this.finished = true;
    this.cb.finish();
  }

  private state(s: Interlude02State): void {
    this.save.interlude02 = advanceInterlude02(this.save.interlude02, s);
    this.cb.save(this.save);
  }

  update(input: InputState): void {
    if (this.paused || this.finished) return;
    this.time += FIXED_DT;
    if (this.skip.update(input)) { this.dialogue.stop(); this.leave(); return; }
    this.dialogue.update(input);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    stepActor(this.widow);
    stepActor(this.informant);
    this.patient.t++;
    // in the dream a body moves only while its line is being spoken; else it holds still (hands at work go on)
    const v = this.dialogue.view, talking = v.box >= 1 && v.shown < v.text.length;
    for (const [f, who] of [[this.her, 'widow'], [this.him, 'husband']] as const) f.t = ACTS.has(f.clip) || (talking && this.speaking === who) ? f.t + 1 : 0;
    for (const e of [this.shake, this.edge, this.blur, this.noise, this.warp, this.couple, this.closeup]) {
      const d = FIXED_DT / e.sec;
      e.v = e.v < e.to ? Math.min(e.to, e.v + d) : Math.max(e.to, e.v - d);
    }
    if (this.viewT < 1) {
      this.viewT = Math.min(1, this.viewT + FIXED_DT / this.viewSec);
      const u = this.viewT * this.viewT * (3 - 2 * this.viewT);
      for (const k of ['x', 'y', 'k'] as const) this.view[k] = this.viewFrom[k] + (this.viewTo[k] - this.viewFrom[k]) * u;
    }
  }

  // ------------------------------------------------------------------ step helpers

  private ev(run: () => void): SequenceStep { return { type: 'event', run }; }
  private wait(seconds: number): SequenceStep { return { type: 'wait', seconds }; }
  private sound(id: string): SequenceStep { return { type: 'sound', id }; }
  private fade(to: number, seconds: number): SequenceStep { return { type: 'fade', to, seconds }; }
  private close: SequenceStep = { type: 'close' };
  private to(e: Eased, to: number, sec: number): SequenceStep { return this.ev(() => { e.to = to; e.sec = sec; }); }
  private look(v: keyof typeof LAYOUT02.view, sec: number): SequenceStep {
    return this.ev(() => {
      this.viewTo = { ...LAYOUT02.view[v] };
      if (sec) { this.viewFrom = { ...this.view }; this.viewT = 0; this.viewSec = sec; } else { this.viewT = 1; Object.assign(this.view, this.viewTo); }
    });
  }
  /** A clip from its beginning; the same clip goes on. */
  private set(f: Figure, clip: string, facing?: 1 | -1): void { if (f.clip !== clip) { f.clip = clip; f.t = 0; } if (facing) f.facing = facing; }
  private clip(f: Figure, clip: string, facing?: 1 | -1): SequenceStep { return this.ev(() => this.set(f, clip, facing)); }
  private pose(a: InterludeActor, p: InterludePose): SequenceStep { return this.ev(() => setPose(a, p)); }

  /**
   * Lines. `start` / `end`: what the speaker does while saying line n and falls back to (by index).
   * `portrait`: the standing illustrations of the two, as they are now (`false`: voices out of the dark or slipping
   * away from her); lines of the dream bring hers of the past.
   */
  private say(lines: readonly (readonly [Speaker02, string])[], o: { start?: (i: number, who: Speaker02) => void; end?: (i: number, who: Speaker02) => void; portrait?: boolean; him?: boolean; speed?: number } = {}): SequenceStep[] {
    return lines.map((line, i) => {
      const [who, text] = line, past = PAST_FACE.get(line);
      const portraitId = who === 'widow' ? (o.portrait || past ? 'widow' : '') : who === 'informant' && (o.portrait || o.him) ? 'informant' : '';
      return {
        type: 'line',
        line: {
          speakerId: who, speakerName: NAMES02[who], portraitId, portraitPosition: STANDINGS[portraitId]?.screen.side, expressionId: past ?? 'neutral', era: past ? 'past' : undefined, text, typingSpeed: o.speed,
          onStart: () => { this.speaking = who; this.linesShown.push(`${NAMES02[who]}: ${text}`); o.start?.(i, who); },
          onComplete: () => { this.speaking = null; o.end?.(i, who); },
        },
      };
    });
  }
  /** Lines of the dream: she and he each with a clip that moves while they speak ('<clip>Talk'). */
  private talk(lines: readonly (readonly [Speaker02, string])[], her: string | string[], him: string | string[], face: { her?: 1 | -1; him?: 1 | -1 } = {}): SequenceStep[] {
    const at = (c: string | string[], i: number): string => (typeof c === 'string' ? c : c[Math.min(i, c.length - 1)]);
    const rest = (i: number): void => { this.set(this.her, at(her, i), face.her); this.set(this.him, at(him, i), face.him); };
    return this.say(lines, {
      start: (i, who) => { rest(i); const f = who === 'widow' ? this.her : this.him, c = f.clip; this.set(f, TALKS.has(c) ? c + 'Talk' : c); },
      end: (i) => rest(i),
    });
  }

  // ------------------------------------------------------------------ the bar (명세 15–18)

  private barSteps(): SequenceStep[] {
    const L = LAYOUT02.bar, w = this.widow, inf = this.informant;
    const own = { portrait: true };
    return [
      this.ev(() => {
        this.state('bar');
        Object.assign(w, { x: L.from, facing: 1, pose: 'stand', target: null, face: 'focus' });
        Object.assign(inf, { x: L.informant, facing: -1, pose: 'sit', target: null, seatH: undefined, visible: true });
        Object.assign(this.props, { glass: 'hand', glassFill: 0.7, papers: 'hand' });
        this.shown = 'bar';
      }),
      this.wait(0.9),
      this.sound('barAmbience'), this.sound('bgmBar'),
      this.fade(0, 1.4),
      // he waits over a drink
      this.pose(inf, 'drink'), this.wait(0.4), this.ev(() => { this.props.glass = 'mouth'; }), this.wait(0.9),
      this.ev(() => { this.props.glass = 'hand'; this.props.glassFill = 0.45; setPose(inf, 'setGlass'); }), this.wait(0.35),
      this.ev(() => { this.props.glass = 'table'; }), this.sound('glassSet'), this.wait(0.3), this.pose(inf, 'sit'), this.wait(0.4),
      // she comes in from the stairs and stops at the table: she does not sit down
      this.sound('door'), this.ev(() => walkActor(w, L.widow, L.speed)), { type: 'until', cond: () => w.target === null, timeout: 8 }, this.wait(0.4),
      ...this.say(BAR02.news, { ...own, start: (i) => setPose(inf, i === 0 ? 'laugh' : 'sit'), end: () => setPose(inf, 'sit') }),
      ...this.say(BAR02.rank, { ...own, start: (i) => setPose(inf, i === 2 ? 'fingerPrice' : 'sit') , end: () => setPose(inf, 'sit') }), this.close,
      // the records on the table, in front of him
      this.pose(w, 'place'), this.wait(0.45), this.ev(() => { this.props.papers = 'hers'; }), this.sound('paper'), this.wait(0.35),
      this.pose(inf, 'handEnvelope'), this.wait(0.3), this.ev(() => { this.props.papers = 'his'; setPose(w, 'stand'); }), this.sound('paper'), this.wait(0.35), this.pose(inf, 'gaze'),
      ...this.say(BAR02.papers, own), this.close,
      this.pose(inf, 'leaf'), this.sound('paper'), this.wait(0.8), this.sound('paper'), this.wait(0.8), this.sound('paper'), this.wait(0.5),
      ...this.say(BAR02.leaf, own), this.close,
      this.pose(inf, 'gaze'), this.sound('paper'), this.wait(0.7),
      ...this.say(BAR02.gaze, own), this.close,
      // she is worn out, nothing else: the seven steps of 명세 18
      this.ev(() => { w.face = 'dead'; }),
      this.to(this.shake, 1, 1.5), this.wait(0.9),
      this.to(this.edge, 1, 3.2), this.wait(0.8),
      this.to(this.blur, 1, 2.6), this.wait(0.8),
      this.sound('muffleOn'), this.wait(0.5),
      this.sound('bgmFade'), this.wait(0.8),
      this.sound('heartbeat'), this.wait(1.2),
      this.pose(w, 'sway'), this.wait(1.3),
      ...this.say(BAR02.sway, { portrait: false }), this.close,
      this.pose(w, 'brace'), this.wait(0.62), this.sound('glassSet'), this.wait(0.4),
      this.pose(w, 'faint'), this.wait(0.55), this.sound('bodyFall'), this.wait(0.35),
      this.ev(() => { setPose(inf, 'startle'); }), this.sound('chairStand'),
      ...this.say(BAR02.fall.slice(0, 1)),
      this.to(this.edge, 1.6, 1),
      ...this.say(BAR02.fall.slice(1)),
      this.sound('voiceFar'), this.fade(1, 2.2), this.sound('ambienceStop'), this.wait(1.2),
      this.ev(() => { this.shown = 'black'; for (const e of [this.shake, this.edge, this.blur]) e.v = e.to = 0; }),
    ];
  }

  // ------------------------------------------------------------------ the dream (명세 19–31)

  private dreamSteps(): SequenceStep[] {
    const L = LAYOUT02.home, { her, him } = this;
    const steps: SequenceStep[] = [
      this.ev(() => {
        for (const e of [this.shake, this.edge, this.blur, this.warp, this.closeup, this.noise]) e.v = e.to = 0;
        this.couple.v = this.couple.to = 1;
        this.crib = 'parts';
        Object.assign(her, { x: L.her, facing: 1 }); this.set(her, 'watch');
        Object.assign(him, { x: L.him, facing: 1 }); this.set(him, 'read');
      }),
      this.look('room', 0),
      this.wait(1.6),
      // a tape begins, still on black: static, lines, and the picture comes up slowly
      this.ev(() => { this.tape = true; }), this.sound('tapeStart'), this.to(this.noise, 0.55, 1.2), this.wait(1.3),
      this.sound('tapeAmbience'), this.sound('staticSoft'), this.to(this.noise, 0.3, 0.2), this.wait(0.35), this.to(this.noise, 0.75, 0.15), this.wait(0.3), this.to(this.noise, 0.4, 0.5), this.wait(0.5),
      this.ev(() => { this.shown = 'dream'; }), this.sound('bgmHome'), this.to(this.noise, 0, 2.6), this.fade(0, 2.6),
      // SCENE A: he has been at the plan for a while
      this.wait(0.8), this.clip(him, 'scratch'), this.wait(1.3), this.clip(him, 'read'), this.wait(0.5), this.clip(her, 'laugh'), this.wait(0.7),
      ...this.talk(DREAM02.plan.slice(0, 1), 'laugh', 'read'),
      ...this.talk(DREAM02.plan.slice(1), ['watch', 'lean', 'lean', 'lean'], ['read', 'read', 'sit', 'sit']), this.close,
      this.clip(him, 'give', -1), this.wait(0.35), this.clip(her, 'take'), this.wait(0.12), this.clip(him, 'sit', -1), this.sound('cloth'), this.wait(0.9),
      // she reads, she tries it herself
      this.ev(() => { this.set(him, 'sit', 1); this.set(her, 'try'); }), this.look('close', 2.4), this.sound('paper'), this.wait(1.2), this.sound('screw'), this.wait(1.1), this.ev(() => { this.crib = 'partial'; }), this.sound('woodKnock'), this.wait(0.9),
      this.clip(her, 'puzzled'), this.wait(0.7),
      ...this.talk(DREAM02.try.slice(0, 2), 'puzzled', 'sit'),
      ...this.talk(DREAM02.try.slice(2, 3), 'hush', 'sit'),
      ...this.talk(DREAM02.try.slice(3, 4), 'hush', 'snicker'),
      ...this.talk(DREAM02.try.slice(4), 'protest', 'snicker'), this.close,
      this.ev(() => { this.set(her, 'laugh'); this.set(him, 'laugh'); }), this.wait(1.6),
      // SCENE B: a cut in the tape, and some time has gone by
      this.sound('staticSoft'), this.to(this.noise, 0.95, 0.12), this.wait(0.22),
      this.ev(() => { this.crib = 'almost'; her.x = L.herNear; this.set(her, 'lean'); this.set(him, 'work'); }), this.look('room', 0),
      this.to(this.noise, 0, 0.5), this.wait(0.5), this.sound('screw'), this.wait(1.1),
      ...this.talk(DREAM02.made.slice(0, 4), ['lean', 'lean', 'lean', 'lean'], ['work', 'work', 'work', 'ask']),
      ...this.talk(DREAM02.made.slice(4), 'proud', 'ask'), this.close,
      this.clip(her, 'hug'), this.sound('cloth'), this.look('close', 2.2), this.wait(1),
      ...this.talk(DREAM02.which.slice(0, 4), ['hug', 'hug', 'hugTease', 'hug'], ['work', 'work', 'work', 'ask']),
      ...this.talk(DREAM02.which.slice(4), 'hug', 'ask'), this.close,
      this.clip(her, 'joy'), this.wait(1.1),
      ...this.talk(DREAM02.like.slice(0, 1), 'joy', 'ask'), this.close,
      this.clip(him, 'shy'), this.wait(0.8),
      ...this.talk(DREAM02.like.slice(1), ['hugTease', 'hugTease', 'hugTease', 'laugh'], ['shy', 'shy', 'ask', 'shy']), this.close, this.clip(her, 'laugh'), this.wait(1.5),
      // SCENE C: the last screw, together
      this.look('room', 2), this.ev(() => { this.set(her, 'hold'); this.set(him, 'turn'); }), this.wait(0.7), this.sound('screw'), this.wait(1), this.sound('screw'), this.wait(1.1),
      this.ev(() => { this.crib = 'done'; this.set(him, 'work'); }), this.sound('woodKnock'), this.wait(0.7),
      ...this.talk(DREAM02.done.slice(0, 1), 'hold', 'work'), this.close,
      this.ev(() => { this.set(her, 'rise'); this.set(him, 'rise'); }), this.wait(0.24),
      this.ev(() => { this.set(her, 'cheer'); this.set(him, 'look'); her.x = L.herStand; him.x = L.himStand; }), this.sound('cloth'),
      ...this.talk(DREAM02.done.slice(1), 'cheer', 'look'), this.close, this.wait(0.7),
      this.clip(her, 'look'), this.wait(1.1), this.look('wish', 5.5), this.wait(5),
      ...this.talk(DREAM02.wish, 'look', 'look'), this.close,
      this.look('pair', 3), this.wait(2), this.clip(him, 'reach'), this.wait(0.45), this.ev(() => { this.set(him, 'hand'); this.set(her, 'hand'); }), this.sound('cloth'), this.wait(1.2),
      ...this.talk(DREAM02.three, ['handLook', 'hand'], 'hand'), this.close,
      this.wait(0.4), this.to(this.closeup, 1, 1.2), this.wait(3.4),
      ...this.talk(DREAM02.love, ['handLook', 'handLook'], 'hand'), this.close,
      this.wait(0.8), this.look('pair', 0), this.to(this.closeup, 0, 1.4), this.clip(her, 'hand'), this.wait(5),
      // the tape breaks (명세 31): static, the piano gone at once, he comes apart, both are gone, and the crib stays
      this.sound('staticHard'), this.to(this.noise, 0.85, 0.15), this.wait(0.35), this.sound('bgmStop'), this.sound('tapeStop'),
      this.to(this.warp, 1, 1.1), this.to(this.noise, 0.45, 0.4), this.wait(1), this.sound('staticSoft'), this.to(this.noise, 0.8, 0.3), this.wait(0.45),
      this.to(this.couple, 0, 0.5), this.wait(0.6), this.to(this.noise, 0.12, 0.7), this.look('crib', 6), this.wait(4.6),
      this.fade(1, 1.8), this.to(this.noise, 0, 0.9), this.sound('ambienceStop'), this.wait(1),
      this.ev(() => { this.tape = false; this.shown = 'black'; }), this.wait(0.8),
    ];
    return steps;
  }

  // ------------------------------------------------------------------ the hospital (명세 32–36)

  private wardSteps(): SequenceStep[] {
    const L = LAYOUT02.ward, p = this.patient, inf = this.informant;
    const lying = (who: Speaker02): void => this.set(p, who === 'widow' ? 'lieTalk' : 'lie');
    const sitting = (who: Speaker02): void => this.set(p, who === 'widow' ? 'sitTalk' : 'sit');
    return [
      this.ev(() => {
        this.tape = false; this.door = false;
        this.set(p, 'sleep');
        Object.assign(inf, { x: L.informant, facing: -1, pose: 'gaze', target: null, seatH: L.seatH, visible: true });
      }),
      this.wait(0.8),
      // only his voice, and black
      ...this.say(VOICE02.slice(0, 1), { speed: 16 }), this.close, this.wait(1.3),
      ...this.say(VOICE02.slice(1)), this.close, this.wait(0.5),
      this.sound('beepFar'), this.wait(1.05), this.sound('beepFar'), this.wait(1.05), this.sound('beepNear'), this.wait(1.05), this.sound('beepNear'), this.wait(0.6),
      this.sound('wardAmbience'), this.ev(() => { this.shown = 'ward'; }), this.fade(0, 2.4), this.wait(0.8),
      this.clip(p, 'wake'), this.wait(1.3), this.clip(p, 'lie'), this.wait(0.8),
      ...this.say(WARD02.wake, { him: true, start: (_, who) => lying(who), end: () => this.set(p, 'lie') }), this.close,
      this.clip(p, 'getUp'), this.sound('cloth'), this.wait(0.62), this.clip(p, 'sit'), this.wait(0.5),
      ...this.say(WARD02.up.slice(0, 5), { him: true, start: (i, who) => { sitting(who); setPose(inf, i === 1 ? 'sit' : 'gaze'); }, end: () => this.set(p, 'sit') }),
      ...this.say(WARD02.up.slice(5, 9), { him: true, start: (_, who) => this.set(p, who === 'widow' ? 'quietTalk' : 'quiet'), end: () => this.set(p, 'quiet') }),
      ...this.say(WARD02.up.slice(9), { him: true, start: (_, who) => sitting(who), end: () => this.set(p, 'sit') }), this.close,
      // a small laugh, and he gets up
      this.pose(inf, 'laugh'), this.wait(0.8), this.ev(() => { setPose(inf, 'idle'); inf.x = L.informant - 14; }), this.sound('chairStand'), this.wait(0.6),
      ...this.say(WARD02.leave, { him: true, start: (_, who) => sitting(who), end: () => this.set(p, 'sit') }), this.close,
      this.ev(() => walkActor(inf, L.door, 62)), this.sound('footsteps'), this.wait(1.2), this.ev(() => { this.door = true; }), this.sound('door'),
      { type: 'until', cond: () => inf.target === null, timeout: 6 }, this.wait(0.25), this.ev(() => { inf.visible = false; }), this.wait(0.4), this.ev(() => { this.door = false; }), this.sound('door'), this.wait(1.1),
      this.clip(p, 'layDown'), this.sound('cloth'), this.wait(0.5), this.clip(p, 'lie'), this.wait(3), this.clip(p, 'sleep'), this.wait(1.6),
      this.fade(1, 2.4), this.sound('ambienceStop'), this.wait(0.6),
    ];
  }
}

/** What she and he do with their hands, once or for a while: it goes on without a line. */
const ACTS = new Set(['take', 'give', 'rise', 'reach', 'try', 'turn', 'scratch']);
/** Clips of the dream with a '<clip>Talk' twin. */
const TALKS = new Set(['watch', 'puzzled', 'hush', 'protest', 'lean', 'proud', 'hug', 'hugTease', 'hold', 'look', 'hand', 'handLook', 'read', 'sit', 'work', 'shy', 'ask']);
/** Her lines of the dream -> the expression of the past. */
const PAST_FACE = new Map<readonly [Speaker02, string], string>();
for (const k of Object.keys(DREAM02) as (keyof typeof DREAM02)[]) {
  (DREAM02[k] as readonly (readonly [Speaker02, string])[]).filter(([who]) => who === 'widow').forEach((line, i) => PAST_FACE.set(line, DREAM_FACES[k][i]));
}
