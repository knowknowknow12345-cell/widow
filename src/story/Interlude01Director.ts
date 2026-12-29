import { acquire, type AtItemId } from '../config/AtParts';
import { STANDINGS } from '../config/Standings';
import { FIXED_DT } from '../core/GameTime';
import { InputState } from '../core/Actions';
import { ACQUIRE } from './AcquireText';
import { DialogueRunner, type DialogueLine, type SequenceStep } from './Dialogue';
import { advanceInterlude01, type Interlude01State, type RaidSave } from './RaidSave';
import {
  INTERLUDE01_CAPTIONS, INTERLUDE01_LINES, INTERLUDE01_NAMES,
  type Interlude01LineId, type InterludeSpeaker,
} from './Interlude01Text';

/**
 * INTERLUDE 01 (막간 명세): STAGE 01 clear → the detective office → the police hallway → the underground
 * bar → STAGE 02 ready. A cutscene only: no map, no physics, no combat. DOM-free (the shell ticks it at
 * 60 Hz and drains `sounds`; `InterludeRenderer` only reads it).
 *
 * Every beat is a `DialogueRunner` step (lines, waits, `event`s that set poses / props, `until` for walks),
 * so input is the dialogue's own (Z / Enter to advance) and nothing can be triggered twice.
 */

export type InterludeScene = 'black' | 'office' | 'hallway' | 'bar';

/**
 * Poses of the scene characters (rigs `HanSoyul`, `Informant`; the superior is code-drawn, `TempActors`). Widow's poses are her real rig in the bar:
 * 'sit' / 'reach' (near arm IK to the table) / 'stand' / 'walk'.
 */
export type InterludePose =
  // 한소율
  | 'idle' | 'walk' | 'receive' | 'read' | 'flustered' | 'displeased' | 'sigh'
  // 상관
  | 'handFile'
  // 정보상 (seated)
  | 'sit' | 'laugh' | 'drink' | 'setGlass' | 'handEnvelope' | 'fingerPrice'
  // INTERLUDE 02: he leafs through the papers, looks at her, jumps up
  | 'leaf' | 'gaze' | 'startle'
  // 위도우 (rig)
  | 'reach' | 'stand'
  // INTERLUDE 02: papers on the table, losing her balance, reaching for the table, on the floor
  | 'place' | 'sway' | 'brace' | 'faint';

export interface InterludeActor {
  id: InterludeSpeaker;
  x: number;
  facing: 1 | -1;
  pose: InterludePose;
  visible: boolean;
  /** Walk target (px); null = standing / seated. */
  target: number | null;
  /** Walk speed (px/s). */
  speed: number;
  /** Seconds spent walking (leg phase of the temporary characters). */
  walkT: number;
  /** Seconds in the current pose (pose blends, idle motion). */
  poseT: number;
  /** 1 = seated (bar), eased to 0 when standing up. */
  seated: number;
  /** Widow's in-world face (expressions.json id) in the bar; the portrait stays neutral. */
  face: string;
  /** Height of the seat under him (px); the bench of the bar when missing. */
  seatH?: number;
}

export const setPose = (a: InterludeActor, p: InterludePose): void => { if (a.pose !== p) { a.pose = p; a.poseT = 0; } };
export function walkActor(a: InterludeActor, x: number, speed: number): void {
  a.target = x; a.speed = speed; a.visible = true;
  setPose(a, 'walk');
}
/** One tick of an actor: pose clock, and the walk up to its target. */
export function stepActor(a: InterludeActor): void {
  a.poseT += FIXED_DT;
  if (a.target === null) return;
  const d = a.target - a.x, step = a.speed * FIXED_DT;
  a.facing = d >= 0 ? 1 : -1;
  a.walkT += FIXED_DT;
  if (Math.abs(d) <= step) { a.x = a.target; a.target = null; setPose(a, a.id === 'widow' ? 'stand' : 'idle'); }
  else a.x += Math.sign(d) * step;
}

export interface InterludeProps {
  /** Who holds the case file (office / hallway). */
  file: 'chief' | 'soyul' | 'none';
  /** The informant's glass: in his hand, at his mouth or on the table; fill 0..1. */
  glass: 'hand' | 'mouth' | 'table';
  glassFill: number;
  /** The envelope: inside his coat, on the table, in Widow's hand. */
  envelope: 'hidden' | 'table' | 'widow';
  /** Widow's money on the table. */
  money: boolean;
  /** The small AT part he gives her: in his coat, on the table, hers. */
  part: 'hidden' | 'table' | 'widow';
}

/** Positions and timing (px on the 640x360 view, seconds). Data, not code (CLAUDE.md: numbers in data). */
export const INTERLUDE01_LAYOUT = {
  /** Feet line: above the dialogue box (box top = 278), so nobody stands behind the box. */
  floorY: 266,
  office: { door: 46, chief: 442, soyulStop: 384, soyulSpeed: 72 },
  hallway: { start: -30, stop: 318, exit: 700, speed: 64 },
  /** `exit`: Widow walks out past the stairs (off screen). `envelopeDx`: the envelope is slid to her side of the table. */
  bar: { widow: 262, informant: 404, tableL: 236, tableR: 410, exit: -60, widowSpeed: 78, envelopeDx: 32 },
  caption: { fadeIn: 0.7, hold: 2.0, fadeOut: 0.7 },
  /** Fade from / to black between scenes. */
  sceneFade: 1.1,
  /** The 'WIDOW' close-up on the case file. */
  insertFade: 0.25,
  /** Standing up from the booth. */
  standUp: 0.55,
} as const;

export interface Interlude01Callbacks {
  /** Persist the save (the shell writes `wft.save.v2`; dev entries pass a no-op). */
  save(s: RaidSave): void;
  /** The interlude is over: STAGE 02 ready (placeholder screen). */
  finish(): void;
}

const NONE = InputState.EMPTY;

export class Interlude01Director {
  readonly dialogue = new DialogueRunner();
  scene: InterludeScene = 'black';
  readonly actors: Record<InterludeSpeaker, InterludeActor>;
  readonly props: InterludeProps = { file: 'chief', glass: 'hand', glassFill: 0.6, envelope: 'hidden', money: false, part: 'hidden' };
  /** Scene caption on black (alpha eased toward `target`). */
  readonly caption = { lines: [] as readonly string[], alpha: 0, target: 0 };
  /** Close-up of the 'WIDOW' label on the case file. */
  readonly insert = { alpha: 0, target: 0 };
  /** The part on the card (acquired) and seconds since. */
  acquired: { id: AtItemId; t: number } | null = null;
  /** Z / Enter was pressed this tick (closes the card). */
  private ok = false;
  /** Who is speaking (the renderer moves that character's mouth while the line types). */
  speaking: InterludeSpeaker | null = null;
  /** Sound ids for the shell (plus `dialogue.sounds`). */
  sounds: string[] = [];
  /** ESC pause (the shell toggles it): nothing advances. */
  paused = false;
  finished = false;
  /** Lines shown, in order (tests). */
  readonly linesShown: Interlude01LineId[] = [];
  /** Scene clock (idle motion of the drawings). */
  time = 0;

  constructor(readonly save: RaidSave, private cb: Interlude01Callbacks, from: 'office' | 'bar' | null = null) {
    const a = (id: InterludeSpeaker, x: number, facing: 1 | -1, pose: InterludePose, visible = true): InterludeActor =>
      ({ id, x, facing, pose, visible, target: null, speed: 70, walkT: 0, poseT: 0, seated: 0, face: 'smug' });
    const L = INTERLUDE01_LAYOUT;
    this.actors = {
      soyul: a('soyul', L.office.door, 1, 'idle', false),
      chief: a('chief', L.office.chief, -1, 'idle'),
      informant: a('informant', L.bar.informant, -1, 'sit', false),
      widow: a('widow', L.bar.widow, 1, 'sit', false),
    };
    this.dialogue.setFade(1); // starts on black (after the STAGE 01 clear screen)
    const start = from ?? (save.interlude01 === 'informant' ? 'bar' : 'office');
    this.dialogue.play(start === 'bar' ? this.barSteps() : [...this.officeSteps(), ...this.hallwaySteps(), ...this.barSteps()], () => this.end());
  }

  get state(): Interlude01State { return this.save.interlude01; }

  private setState(s: Interlude01State): void {
    this.save.interlude01 = advanceInterlude01(this.save.interlude01, s);
    this.cb.save(this.save);
  }

  update(input: InputState): void {
    if (this.paused || this.finished) return;
    this.time += FIXED_DT;
    this.ok = input.pressed('jump') || input.pressed('confirm');
    if (this.acquired) this.acquired.t += FIXED_DT;
    this.dialogue.update(this.dialogue.running ? input : NONE);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    for (const act of Object.values(this.actors)) this.updateActor(act);
    const ease = (o: { alpha: number; target: number }, sec: number) => {
      const d = FIXED_DT / sec;
      o.alpha = o.alpha < o.target ? Math.min(o.target, o.alpha + d) : Math.max(o.target, o.alpha - d);
    };
    ease(this.caption, INTERLUDE01_LAYOUT.caption.fadeIn);
    ease(this.insert, INTERLUDE01_LAYOUT.insertFade);
  }

  private updateActor(a: InterludeActor): void {
    stepActor(a);
    if (a.id === 'widow' && a.pose !== 'sit' && a.pose !== 'reach' && a.seated > 0) a.seated = Math.max(0, a.seated - FIXED_DT / INTERLUDE01_LAYOUT.standUp);
  }

  private pose(id: InterludeSpeaker, p: InterludePose): void { setPose(this.actors[id], p); }
  private walk(id: InterludeSpeaker, x: number, speed: number): void { walkActor(this.actors[id], x, speed); }

  private end(): void {
    this.setState('complete');
    this.setState('stage02Ready');
    this.finished = true;
    this.sounds.push('ambienceStop', 'bgmStop');
    this.cb.finish();
  }

  // ------------------------------------------------------------------ step helpers

  private line(id: Interlude01LineId, extra: Partial<DialogueLine> = {}): SequenceStep {
    const [who, text] = INTERLUDE01_LINES[id];
    const portraitId = who === 'widow' ? 'widow' : who === 'soyul' ? 'han_soyul' : who === 'informant' ? 'informant' : '';
    const { onStart, onComplete, ...rest } = extra;
    return {
      type: 'line',
      line: {
        speakerId: who, speakerName: INTERLUDE01_NAMES[who],
        // standing illustrations exist for Widow, 한소율 and 정보상; the superior speaks from the box alone
        portraitId, portraitPosition: STANDINGS[portraitId]?.screen.side, expressionId: 'neutral',
        text,
        ...rest,
        onStart: () => { this.speaking = who; this.linesShown.push(id); onStart?.(); },
        onComplete: () => { this.speaking = null; onComplete?.(); },
      },
    };
  }

  private ev(run: () => void): SequenceStep { return { type: 'event', run }; }
  private wait(seconds: number): SequenceStep { return { type: 'wait', seconds }; }
  private sound(id: string): SequenceStep { return { type: 'sound', id }; }
  private untilArrived(id: InterludeSpeaker): SequenceStep { return { type: 'until', cond: () => this.actors[id].target === null, timeout: 20 }; }

  /** Caption on black: fade in, hold, fade out. */
  private captionSteps(lines: readonly string[]): SequenceStep[] {
    const C = INTERLUDE01_LAYOUT.caption;
    return [
      this.ev(() => { this.caption.lines = lines; this.caption.target = 1; }),
      this.wait(C.fadeIn + C.hold),
      this.ev(() => { this.caption.target = 0; }),
      this.wait(C.fadeOut + 0.2),
    ];
  }

  private fade(to: number, seconds: number = INTERLUDE01_LAYOUT.sceneFade): SequenceStep { return { type: 'fade', to, seconds }; }

  // ------------------------------------------------------------------ scenes

  /** 특수 사건 형사팀, the next morning: the superior at his desk, 한소율 comes in. */
  private officeSteps(): SequenceStep[] {
    const L = INTERLUDE01_LAYOUT.office;
    const s = this.actors.soyul, c = this.actors.chief;
    return [
      this.ev(() => { this.setState('detective'); this.scene = 'black'; }),
      this.wait(0.6),
      ...this.captionSteps(INTERLUDE01_CAPTIONS.office),
      this.ev(() => {
        this.scene = 'office';
        s.x = L.door; s.facing = 1; s.visible = false; s.pose = 'idle';
        c.x = L.chief; c.facing = -1; c.pose = 'idle'; c.visible = true;
        this.props.file = 'chief';
      }),
      this.sound('ambience'),
      this.fade(0),
      this.wait(0.5),
      this.sound('door'),
      this.wait(0.35),
      this.ev(() => this.walk('soyul', L.soyulStop, L.soyulSpeed)),
      this.sound('footsteps'),
      this.untilArrived('soyul'),
      this.ev(() => { s.facing = 1; }),
      this.wait(0.35),
      this.line('o01'),
      this.line('o02'),
      this.line('o03'),
      this.line('o04'),
      // the superior hands over the case file; 소율 takes it and checks it
      this.ev(() => this.pose('chief', 'handFile')),
      this.wait(0.55),
      this.ev(() => this.pose('soyul', 'receive')),
      this.wait(0.3),
      this.ev(() => { this.props.file = 'soyul'; this.pose('chief', 'idle'); }),
      this.sound('paper'),
      this.wait(0.45),
      this.ev(() => this.pose('soyul', 'read')),
      this.sound('paper'),
      this.wait(0.6),
      this.line('o05'),
      // the 'WIDOW' label, briefly (no photo, no memory, nothing else on the file)
      this.ev(() => { this.insert.target = 1; }),
      this.wait(0.9),
      this.line('o06', { pauseBefore: 0.2 }),
      this.ev(() => { this.insert.target = 0; }),
      this.wait(0.3),
      this.ev(() => this.pose('soyul', 'idle')),
      this.line('o07'),
      this.line('o08'),
      this.line('o09'),
      this.line('o10'),
      // 소율 is flustered
      this.ev(() => this.pose('soyul', 'flustered')),
      this.wait(0.55),
      this.line('o11'),
      this.line('o12'),
      this.ev(() => this.pose('soyul', 'displeased')),
      // cut off: the superior speaks as soon as her line is out (no waiting for Z)
      this.line('o13', { autoAdvance: 0.12 }),
      this.line('o14'),
      this.wait(0.9), // short silence
      this.line('o15'),
      this.wait(1.1), // 소율 says nothing
      this.line('o16'),
      this.ev(() => this.pose('soyul', 'idle')),
      this.line('o17'),
      this.line('o18'),
      { type: 'close' },
      this.wait(0.3),
      // she leaves with the file
      this.ev(() => this.walk('soyul', L.door - 10, L.soyulSpeed)),
      this.sound('footsteps'),
      this.untilArrived('soyul'),
      this.sound('door'),
      this.ev(() => { s.visible = false; }),
      this.wait(0.5),
      this.fade(1),
    ];
  }

  /** The police hallway: a short monologue. */
  private hallwaySteps(): SequenceStep[] {
    const H = INTERLUDE01_LAYOUT.hallway;
    const s = this.actors.soyul;
    return [
      this.ev(() => {
        this.scene = 'hallway';
        this.actors.chief.visible = false;
        s.x = H.start; s.facing = 1; s.visible = true; this.props.file = 'soyul';
      }),
      this.wait(0.3),
      this.ev(() => this.walk('soyul', H.stop, H.speed)),
      this.sound('footsteps'),
      this.fade(0, 0.9),
      this.untilArrived('soyul'),
      this.wait(0.4),
      // she stops and looks at 'WIDOW' on the file
      this.ev(() => this.pose('soyul', 'read')),
      this.sound('paper'),
      this.wait(0.5),
      this.ev(() => { this.insert.target = 1; }),
      this.wait(1.2),
      this.ev(() => { this.insert.target = 0; }),
      this.wait(0.3),
      this.line('h01'),
      { type: 'close' },
      // a small sigh
      this.ev(() => this.pose('soyul', 'sigh')),
      this.sound('sigh'),
      this.wait(1.1),
      this.line('h02'),
      { type: 'close' },
      this.ev(() => this.pose('soyul', 'idle')),
      this.wait(0.4),
      this.ev(() => this.walk('soyul', H.exit, H.speed)),
      this.sound('footsteps'),
      this.wait(1.6),
      this.fade(1, 1.4),
      this.sound('ambienceStop'),
      this.ev(() => { s.visible = false; s.target = null; }),
    ];
  }

  /** The same evening, an underground bar: Widow and the informant at a corner table. */
  private barSteps(): SequenceStep[] {
    const B = INTERLUDE01_LAYOUT.bar;
    const w = this.actors.widow, inf = this.actors.informant;
    return [
      this.ev(() => {
        this.setState('informant');
        this.scene = 'black';
        this.actors.soyul.visible = false; this.actors.chief.visible = false;
        this.props.file = 'none';
      }),
      this.wait(0.5),
      ...this.captionSteps(INTERLUDE01_CAPTIONS.bar),
      this.ev(() => {
        this.scene = 'bar';
        w.x = B.widow; w.facing = 1; w.pose = 'sit'; w.seated = 1; w.visible = true; w.face = 'smug';
        inf.x = B.informant; inf.facing = -1; inf.pose = 'sit'; inf.visible = true;
        Object.assign(this.props, { glass: 'hand', glassFill: 0.6, envelope: 'hidden', money: false, part: 'hidden' });
      }),
      this.sound('barAmbience'),
      this.sound('bgmBar'),
      this.fade(0),
      this.wait(0.7),
      this.line('b01'),
      this.line('b02'),
      this.line('b03'),
      this.line('b04'),
      this.line('b05'),
      this.line('b06', { onStart: () => this.pose('informant', 'laugh'), onComplete: () => this.pose('informant', 'sit') }),
      this.line('b07'),
      { type: 'close' },
      // he sets down his glass
      this.ev(() => this.pose('informant', 'setGlass')),
      this.wait(0.35),
      this.ev(() => { this.props.glass = 'table'; }),
      this.sound('glassSet'),
      this.wait(0.4),
      this.ev(() => this.pose('informant', 'sit')),
      this.line('b08'),
      { type: 'close' },
      // the envelope goes on the table
      this.ev(() => this.pose('informant', 'handEnvelope')),
      this.wait(0.45),
      this.ev(() => { this.props.envelope = 'table'; }),
      this.sound('envelope'),
      this.wait(0.45),
      this.ev(() => this.pose('informant', 'sit')),
      this.line('b09'),
      this.line('b10'),
      this.line('b11'),
      this.line('b12'),
      this.line('b13'),
      this.line('b14'),
      // the music stops for a moment, Widow's face stiffens, a short silence
      this.sound('bgmStop'),
      this.ev(() => { w.face = 'focus'; }),
      { type: 'close' },
      this.wait(1.5),
      this.line('b15'),
      this.line('b16'),
      this.line('b17'),
      { type: 'close' },
      this.sound('bgmBar'),
      // Widow picks up the envelope
      this.ev(() => this.pose('widow', 'reach')),
      this.wait(0.45),
      this.ev(() => { this.props.envelope = 'widow'; }),
      this.sound('envelope'),
      this.wait(0.3),
      this.ev(() => this.pose('widow', 'sit')),
      this.wait(0.3),
      this.line('b18'),
      { type: 'close' },
      // the price on his fingers (no number on screen)
      this.ev(() => this.pose('informant', 'fingerPrice')),
      this.wait(1.2),
      this.line('b19'),
      this.ev(() => this.pose('informant', 'sit')),
      this.line('b20'),
      this.line('b21'),
      { type: 'close' },
      this.wait(0.8), // Widow looks at him
      this.line('b22'),
      { type: 'close' },
      // money on the table, the envelope in hand, she stands up
      this.ev(() => this.pose('widow', 'reach')),
      this.wait(0.4),
      this.ev(() => { this.props.money = true; }),
      this.sound('cash'),
      this.wait(0.35),
      this.ev(() => this.pose('widow', 'sit')),
      // one more thing, on the house (AT 파츠 명세 19)
      this.line('s01'),
      { type: 'close' },
      this.ev(() => this.pose('informant', 'handEnvelope')),
      this.wait(0.45),
      this.ev(() => { this.props.part = 'table'; }),
      this.sound('glassSet'),
      this.wait(0.45),
      this.ev(() => this.pose('informant', 'sit')),
      this.line('s02'),
      this.line('s03'),
      this.line('s04'),
      this.line('s05'),
      this.line('s06'),
      this.line('s07'),
      this.line('s08'),
      { type: 'close' },
      this.ev(() => this.pose('widow', 'reach')),
      this.wait(0.45),
      // hers for good, and saved, before the card shows; nothing is put on
      this.ev(() => {
        this.props.part = 'widow';
        acquire(this.save.atParts, 'scanner');
        this.cb.save(this.save);
        this.acquired = { id: 'scanner', t: ACQUIRE.absorb };
      }),
      this.sound('atPart'),
      { type: 'until', cond: () => this.acquired!.t >= ACQUIRE.close && this.ok },
      this.ev(() => { this.acquired = null; this.pose('widow', 'sit'); }),
      this.sound('confirm'),
      this.wait(0.3),
      this.ev(() => this.pose('widow', 'stand')),
      this.sound('chairStand'),
      this.wait(INTERLUDE01_LAYOUT.standUp + 0.15),
      this.line('b23'),
      this.line('b24'),
      { type: 'close' },
      this.wait(0.3),
      // Widow leaves (past the stairs, off screen)
      this.ev(() => this.walk('widow', B.exit, B.widowSpeed)),
      this.untilArrived('widow'),
      this.sound('door'),
      this.ev(() => { w.visible = false; }),
      this.wait(0.9),
      // he looks at her empty seat, then drinks the rest
      this.ev(() => this.pose('informant', 'sit')),
      this.wait(0.9),
      this.ev(() => { this.props.glass = 'hand'; this.pose('informant', 'drink'); }),
      this.wait(0.4),
      this.ev(() => { this.props.glass = 'mouth'; }),
      this.wait(0.9),
      this.ev(() => { this.props.glassFill = 0; this.props.glass = 'hand'; this.pose('informant', 'setGlass'); }),
      this.wait(0.35),
      this.ev(() => { this.props.glass = 'table'; }),
      this.sound('glassSet'),
      this.wait(0.3),
      this.ev(() => this.pose('informant', 'sit')),
      this.wait(0.6),
      this.fade(1, 1.8),
      this.wait(0.6),
    ];
  }
}
