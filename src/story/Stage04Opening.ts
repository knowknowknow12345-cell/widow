import { FIXED_DT } from '../core/GameTime';
import type { SequenceStep } from './Dialogue';
import { lineFromData } from './Speakers';
import { BEFORE_LOOK, CONTROL_LINES, LAB_NAMES, type LabLine, type LabSpeaker } from './Stage04Text';

export type LabPose = 'stand' | 'alarm' | 'point' | 'type' | 'back';
export interface LabActor { who: LabSpeaker; x: number; facing: 1 | -1; pose: LabPose; /** Seconds in it. */ t: number }

/** Iron doors of the picture, the seconds between them, and how long one takes. */
export const CELL_DOORS = 5;
export const CELL_EVERY = 0.62;
export const CELL_OPENS = 0.9;

/**
 * The opening of STAGE 04 (명세 4), told in two pictures: the control room, then the isolation block whose doors the
 * researchers open on purpose. State only; rendering/biolab/OpeningRooms draws it over the stage.
 */
export class Stage04Opening {
  place: 'control' | 'cells' | null = 'control';
  /** Seconds in this place · the lamps · how far she has turned to the screens (0..1) · the locks: null shut, else seconds since. */
  t = 0;
  clock = 0;
  look = 0;
  locks: number | null = null;
  readonly doors: number[] = Array(CELL_DOORS).fill(0);
  /** Something is awake in the dark behind the doors (0..1). */
  eyes = 0;
  shake = 0;
  readonly actors: LabActor[] = [
    { who: 'researcherA', x: 168, facing: 1, pose: 'type', t: 0 },
    { who: 'jang_yunji', x: 322, facing: 1, pose: 'stand', t: 0 },
    { who: 'researcherB', x: 470, facing: -1, pose: 'stand', t: 0 },
  ];
  /** Who is speaking (their figure moves, the others' do not). */
  speaking: LabSpeaker | null = null;
  private turning = false;
  private opened = 0;
  private nextAlarm = 0;

  constructor(private sounds: string[]) {}

  private who(id: LabSpeaker): LabActor { return this.actors.find((a) => a.who === id)!; }
  private pose(id: LabSpeaker, pose: LabPose, facing?: 1 | -1): void { const a = this.who(id); if (a.pose !== pose) { a.pose = pose; a.t = 0; } if (facing) a.facing = facing; }

  update(speaking: string | null): void {
    const dt = FIXED_DT;
    this.t += dt; this.clock += dt;
    this.speaking = this.actors.find((a) => LAB_NAMES[a.who] === speaking)?.who ?? null;
    for (const a of this.actors) a.t += dt;
    if (this.turning) this.look = Math.min(1, this.look + dt / 0.8);
    if (this.locks !== null) this.locks += dt;
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.place && (this.nextAlarm -= dt) <= 0) { this.nextAlarm = 2.4; this.sounds.push('labAlarm'); }
    if (this.place !== 'cells') return;
    const due = Math.min(CELL_DOORS, Math.floor((this.t - 0.7) / CELL_EVERY) + 1);
    while (this.opened < due) { this.opened++; this.shake = 1; this.sounds.push('cellOpen'); }
    for (let i = 0; i < this.opened; i++) this.doors[i] = Math.min(1, this.doors[i] + dt / CELL_OPENS);
    if (this.opened >= CELL_DOORS) this.eyes = Math.min(1, this.eyes + dt / 0.7);
  }

  private line(l: LabLine): SequenceStep[] {
    const [speaker, text, expression] = l;
    return [
      { type: 'event', run: () => this.gesture(l) },
      { type: 'line', line: lineFromData({ speaker, name: LAB_NAMES[speaker], text, ...(expression ? { expression } : {}) }) },
    ];
  }
  /** What a body does with a line; nobody moves without one. */
  private gesture([who]: LabLine): void {
    if (who === 'researcherA') this.pose('researcherA', 'alarm', 1);
    else if (who === 'researcherB') this.pose('researcherB', 'point', -1);
  }

  /** From the alarm to the cries in the dark. `out`: the picture goes black and she is outside again. */
  steps(out: () => void): SequenceStep[] {
    return [
      { type: 'wait', seconds: 0.9 }, { type: 'fade', to: 0, seconds: 0.9 }, { type: 'wait', seconds: 0.8 },
      ...CONTROL_LINES.slice(0, BEFORE_LOOK).flatMap((l) => this.line(l)),
      { type: 'close' },
      { type: 'event', run: () => { this.turning = true; this.pose('jang_yunji', 'back'); } }, { type: 'wait', seconds: 1.7 },
      ...CONTROL_LINES.slice(BEFORE_LOOK).flatMap((l) => this.line(l)),
      { type: 'close' },
      { type: 'event', run: () => { this.pose('researcherA', 'type', -1); this.sounds.push('confirm'); } }, { type: 'wait', seconds: 0.9 },
      { type: 'event', run: () => { this.locks = 0; this.sounds.push('cellAlarm'); } }, { type: 'wait', seconds: 1.5 },
      { type: 'fade', to: 1, seconds: 0.35 },
      { type: 'event', run: () => { this.place = 'cells'; this.t = 0; } }, { type: 'fade', to: 0, seconds: 0.35 },
      { type: 'until', cond: () => this.doors.every((k) => k >= 1), timeout: 8 },
      { type: 'event', run: () => { this.sounds.push('failureCry'); } }, { type: 'wait', seconds: 1 },
      { type: 'event', run: () => { this.sounds.push('failureGroan', 'failureCry'); } }, { type: 'wait', seconds: 1.5 },
      { type: 'fade', to: 1, seconds: 0.5 },
      { type: 'event', run: out },
    ];
  }
}
