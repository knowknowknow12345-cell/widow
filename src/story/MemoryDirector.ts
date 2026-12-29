import { InputState, type Action } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { Solid } from '../physics/Collision';
import { MEMORY_PLACES, groundAt, type MemoryPlace, type MemorySpot } from '../stages/MemoryStages';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { completeEvent, leavePlace } from './Memories';
import { MEMORIES_TEXT, TEMP_SCRIPTS, type MemoryScript, type PlaceId } from './MemoriesText';
import type { RaidSave } from './RaidSave';
import { lineFromData, type LineData } from './Speakers';

/** Her pace here, px/s (in a fight she runs 280). */
export const MEMORY_WALK = 112;
export const MEMORY_CAPTION = 3.4;
/** Seconds: the threads gather around her; the card cannot be closed before. */
export const WEAVE = 2.6;
export const CARD_CLOSE = 1.8;
/** Her centre stands this far below the middle of the picture (tall places). */
const LOOK_UP = 40;

export type MemoryPhase = 'enter' | 'free' | 'look' | 'recall' | 'weave' | 'card' | 'ask' | 'leaving';

/**
 * One visit (자유행동): she walks about slowly, looks at things with Z, and at the main spot the recollection plays: the
 * camera leaves her, the picture turns warm, back to now, threads gather, the ability is hers. No fighting of any kind:
 * only ← / → reach the world. DOM-free.
 */
export class MemoryDirector implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: MemoryPhase = 'enter';
  /** Seconds since she came, and in this phase. */
  time = 0;
  t = 0;
  spot: MemorySpot | null = null;
  readonly place: MemoryPlace;
  readonly script: MemoryScript;
  /** How far the picture is in the past, 0..1. */
  recall = 0;
  private recallTo = 0;
  /** The part of the recollection that is on. */
  part = 0;
  choice = 0;
  private floor: Solid;
  private view: { x: number; y: number } | null = null;
  private cam: { x: number; y: number };

  constructor(readonly w: GameWorld, readonly save: RaidSave, readonly id: PlaceId, private cb: { save(d: RaidSave): void; leave(): void }) {
    this.place = MEMORY_PLACES[id];
    this.script = TEMP_SCRIPTS[id];
    w.director = this;
    w.abilities = { ...save.abilities };
    w.parts = new Set(save.atParts.equipped);
    w.combat.loadout = save.weapons;
    w.combat.ensureWeaponUnlocked();
    this.floor = { id: 970001, x: -100, y: groundAt(this.place, w.player.cx), w: w.stage.width + 200, h: 400 };
    w.collision.addDynamic(this.floor);
    this.cam = this.camHome();
    w.camera.snapTo(this.cam.x, this.cam.y);
    w.cameraFocus = this.cam;
    this.dialogue.setFade(1);
    this.dialogue.play([
      { type: 'sound', id: this.place.ambience }, { type: 'sound', id: 'bgmRest' },
      { type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: 1.4 },
    ], () => this.to('free'));
  }

  /** The recollection of this place was seen. */
  get done(): boolean { return this.save.memories.events.includes(this.id); }
  get captionAlpha(): number { return this.phase === 'leaving' ? 0 : Math.max(0, Math.min(1, (this.time - 0.9) / 0.6, (MEMORY_CAPTION + 0.9 - this.time) / 0.7)); }
  /** Main spot, still to come: an arrow over it. */
  get goal(): MemorySpot | null { return this.phase === 'free' && !this.done ? this.place.spots.find((s) => s.main)! : null; }
  get objective(): string | null { return this.phase === 'free' && this.done ? MEMORIES_TEXT.leaveGuide : null; }
  /** What Z does at the spot in reach. */
  labelOf(s: MemorySpot): string { return this.done && (s.main || s.way) ? MEMORIES_TEXT.leave : s.label; }

  private camHome(): { x: number; y: number } { const p = this.w.player; return { x: p.cx, y: p.cy - LOOK_UP }; }

  private to(phase: MemoryPhase): void { this.phase = phase; this.t = 0; }

  update(input: InputState, _events: readonly WorldEvent[]): InputState {
    this.time += FIXED_DT;
    this.t += FIXED_DT;
    const phase = this.phase, talks = phase === 'look' || phase === 'recall';
    this.dialogue.update(talks ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.recall += Math.max(-FIXED_DT / 1.6, Math.min(FIXED_DT / 1.6, this.recallTo - this.recall));
    const p = this.w.player, ok = input.pressed('jump') || input.pressed('confirm');
    let out = InputState.EMPTY;
    if (!talks) switch (phase) {
      case 'free':
        this.spot = p.grounded ? this.place.spots.find((s) => Math.abs(p.cx - s.x) <= s.half) ?? null : null;
        if (this.spot && input.pressed('jump')) { this.use(this.spot); break; }
        out = InputState.of({ held: (['left', 'right'] as Action[]).filter((a) => input.held(a)), pressed: (['left', 'right'] as Action[]).filter((a) => input.pressed(a)) });
        break;
      case 'weave':
        if (this.t < WEAVE) break;
        completeEvent(this.save, this.id); // hers from this moment, saved before the card is up
        this.w.abilities = { ...this.save.abilities };
        this.cb.save(this.save);
        this.sounds.push('wireUnlock');
        this.to('card');
        break;
      case 'card':
        if (ok && this.t >= CARD_CLOSE) { this.sounds.push('confirm', 'bgmRest'); this.to('free'); }
        break;
      case 'ask': {
        const back = input.pressed('pause');
        if (input.pressed('up') || input.pressed('down')) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
        else if (back || (ok && this.choice === 1)) { this.sounds.push('menu'); this.to('free'); }
        else if (ok) this.leave();
        break;
      }
    }
    this.walkGround(out);
    this.look();
    return out;
  }

  /** ESC belongs to the question while it is up. */
  get ownsEscape(): boolean { return this.phase === 'ask'; }

  /** Moves the ground under her to where the path is after this tick's step. */
  private walkGround(input: InputState): void {
    const p = this.w.player, c = this.w.collision;
    p.scriptSlowWalk = true;
    p.scriptSpeedMul = MEMORY_WALK / this.w.tuning.runSpeed;
    const dir = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
    const x = Math.max(this.place.x0 + p.box.w / 2, Math.min(this.place.x1 - p.box.w / 2, p.cx + dir * MEMORY_WALK * FIXED_DT));
    const dy = groundAt(this.place, x) - this.floor.y;
    if (!dy) return;
    const stands = p.grounded;
    if (dy < 0 && stands) c.moveY(p.box, dy);
    this.floor.y += dy;
    if (dy > 0 && stands) c.moveY(p.box, dy);
  }

  /** Free: with her. In the recollection: slowly over to its views, and slowly back. */
  private look(): void {
    const home = this.camHome(), want = this.view ?? home;
    const k = this.phase === 'free' || this.phase === 'enter' ? 1 : 1 - Math.exp(-(this.view ? 1.5 : 2.6) * FIXED_DT);
    this.cam = { x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k };
    this.w.cameraFocus = this.cam;
  }

  private use(s: MemorySpot): void {
    this.spot = null;
    if (this.done && (s.main || s.way)) { this.choice = 0; this.sounds.push('confirm'); this.to('ask'); return; }
    if (s.main) { this.remember(); return; }
    this.sounds.push('menu');
    this.to('look');
    this.dialogue.play(this.lines(this.script.looks[s.id] ?? []), () => this.to('free'));
  }

  private lines(l: readonly LineData[]): SequenceStep[] { return l.map((d) => ({ type: 'line', line: lineFromData(d) })); }

  private remember(): void {
    const views = this.place.views;
    this.to('recall');
    this.w.player.facing = this.place.face;
    this.dialogue.play([
      { type: 'sound', id: 'bgmFade' },
      { type: 'event', run: () => { this.part = 0; this.view = views[0]; } }, // the place, as it is
      { type: 'wait', seconds: 1.6 },
      { type: 'sound', id: 'bgmMemory' }, { type: 'sound', id: 'threadShow' },
      { type: 'event', run: () => { this.recallTo = 1; } },
      { type: 'wait', seconds: 1.9 },
      ...this.script.recall.flatMap((l, i): SequenceStep[] => [
        ...(i ? [{ type: 'close' }, { type: 'event', run: () => { this.part = i; this.view = views[Math.min(i, views.length - 1)]; } }, { type: 'wait', seconds: 1.8 }] as SequenceStep[] : []),
        ...this.lines(l),
      ]),
      { type: 'close' }, { type: 'wait', seconds: 1 },
      { type: 'event', run: () => { this.recallTo = 0; this.view = null; } }, // back to now
      { type: 'wait', seconds: 1.8 },
      ...this.lines(this.script.after), { type: 'close' },
    ], () => { this.sounds.push('threadGather'); this.to('weave'); });
  }

  private leave(): void {
    this.sounds.push('threadCross', 'bgmFade');
    this.to('leaving');
    this.dialogue.play([{ type: 'wait', seconds: 0.55 }, { type: 'fade', to: 1, seconds: 0.8 }, { type: 'wait', seconds: 0.2 }], () => {
      if (!leavePlace(this.save, this.id)) return;
      this.cb.save(this.save);
      this.cb.leave();
    });
  }
}
