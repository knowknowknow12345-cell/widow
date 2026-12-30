import { InputState, type Action } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { Solid } from '../physics/Collision';
import { MEMORY_PLACES, groundAt, type MemoryPlace, type MemorySpot } from '../stages/MemoryStages';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { completeEvent, leavePlace } from './Memories';
import { MEMORIES_TEXT, TEMP_LOOKS, type PlaceId } from './MemoriesText';
import { Figure, MemoryCrew } from './MemoryPeople';
import { MEMORY_SCENARIOS, PAST_NAME, type MemoryBeat, type PastChange, type PastWho } from './MemoryScenes';
import type { RaidSave } from './RaidSave';
import { SkipHold } from './SkipHold';
import { lineFromData, type LineData } from './Speakers';

/** Her pace here, px/s (in a fight she runs 280). */
export const MEMORY_WALK = 112;
export const MEMORY_CAPTION = 3.4;
/** Seconds: the threads gather around her; the card cannot be closed before. */
export const WEAVE = 2.6;
export const CARD_CLOSE = 1.8;
/** Her centre stands this far below the middle of the picture (tall places). */
const LOOK_UP = 40;
/** What is left of the other people while she remembers. */
const CROWD_AWAY = 0.28;
const APPEAR = 1.4, VANISH = 1.3;

export type MemoryPhase = 'enter' | 'free' | 'look' | 'recall' | 'weave' | 'card' | 'ask' | 'leaving';

/** A person of the past in the picture. */
export interface Past { fig: Figure; back: boolean; /** 0..1, and where it goes. */ seen: number; to: 0 | 1; walk: { x: number; speed: number } | null }
const past = (look: string): Past => ({ fig: new Figure(look, 0), back: false, seen: 0, to: 0, walk: null });
const toward = (v: number, to: number, step: number) => v + Math.max(-step, Math.min(step, to - v));

/**
 * One visit (자유행동): she walks about slowly among the other people, looks at things with Z, and at the main spot the
 * recollection plays (MemoryScenes.ts): the camera leaves her, the place falls quiet, he and she of then appear out of a
 * disturbance and talk, and go again; threads gather, the ability is hers (once). Then she is free to stay, to remember
 * it again, or to go back, which uses up the rest period. No fighting of any kind: only ← / → reach the world. DOM-free.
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
  readonly crew: MemoryCrew;
  /** How solid the other people are (1: as they are). */
  crowd = 1;
  private crowdTo = 1;
  /** How far the picture is in the past, 0..1. */
  recall = 0;
  private recallTo = 0;
  readonly past: Record<PastWho, Past> = { him: past('husband'), her: past('past_widow') };
  /** Folding chairs of then. */
  chairs: readonly number[] = [];
  /** Last disturbance, dying away. */
  private burst = 0;
  /** Hour of the morning on the mountain while it is not today's (null: today's). */
  light: number | null = null;
  private lightTo: number | null = null;
  echo: { text: string; t: number; seconds: number } | null = null;
  /** Seconds since the threads began to gather (null: not yet). */
  gather: number | null = null;
  readonly skip = new SkipHold();
  choice = 0;
  private floor: Solid;
  private view: { x: number; y: number } | null = null;
  private cam: { x: number; y: number };
  private walkTo: number | null = null;
  private seated = false;

  constructor(readonly w: GameWorld, readonly save: RaidSave, readonly id: PlaceId, private cb: { save(d: RaidSave): void; leave(): void }) {
    this.place = MEMORY_PLACES[id];
    this.crew = new MemoryCrew(id);
    w.director = this;
    w.abilities = { ...save.abilities };
    w.special.load(save.absorb);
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

  /** The recollection of this place was seen, its ability is hers. */
  get done(): boolean { return this.save.memories.rewards.includes(this.id); }
  get captionAlpha(): number { return this.phase === 'leaving' ? 0 : Math.max(0, Math.min(1, (this.time - 0.9) / 0.6, (MEMORY_CAPTION + 0.9 - this.time) / 0.7)); }
  /** Main spot, still to come: an arrow over it. */
  get goal(): MemorySpot | null { return this.phase === 'free' && !this.done ? this.place.spots.find((s) => s.main)! : null; }
  get objective(): string | null { return this.phase === 'free' && this.done ? MEMORIES_TEXT.leaveGuide : null; }
  /** What Z does at the spot in reach. */
  labelOf(s: MemorySpot): string { return !this.done ? s.label : s.main ? MEMORIES_TEXT.again : s.way || s.back ? MEMORIES_TEXT.back : s.label; }
  /** How much the picture of the past is disturbed, 0..1: always a little while it is there. */
  get glitch(): number { return Math.max(this.recall * 0.2, this.burst); }
  /** The one who talks belongs to the past: the box and the standing illustration are disturbed a little too. */
  get pastTalks(): boolean { const v = this.dialogue.view; return this.phase === 'recall' && v.box > 0 && (v.speakerName === PAST_NAME || v.portraitId === 'husband'); }

  private camHome(): { x: number; y: number } { const p = this.w.player; return { x: p.cx, y: p.cy - LOOK_UP }; }

  private to(phase: MemoryPhase): void { this.phase = phase; this.t = 0; }

  update(input: InputState, _events: readonly WorldEvent[]): InputState {
    const dt = FIXED_DT;
    this.time += dt;
    this.t += dt;
    const phase = this.phase, talks = phase === 'look' || phase === 'recall';
    if (phase === 'recall' && this.skip.update(input)) { this.endRecall(true); return this.world(InputState.EMPTY); }
    this.dialogue.update(talks ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.crew.update(dt, (x) => { if (this.crowd > 0.9 && Math.abs(x - this.cam.x) < 460) this.sounds.push('rangeShot'); });
    this.remembering(dt);
    const p = this.w.player, ok = input.pressed('jump') || input.pressed('confirm');
    let out = InputState.EMPTY;
    if (phase === 'recall' && this.walkTo !== null) {
      const dx = this.walkTo - p.cx;
      if (Math.abs(dx) > 2) out = InputState.of({ held: [dx > 0 ? 'right' : 'left'] });
      else if (Math.abs(p.vel.x) < 1) { this.walkTo = null; p.facing = this.place.face; }
    } else if (!talks) switch (phase) {
      case 'free':
        this.spot = p.grounded ? this.place.spots.find((s) => (!s.back || this.done) && Math.abs(p.cx - s.x) <= s.half) ?? null : null;
        if (this.spot && input.pressed('jump')) { this.use(this.spot); break; }
        out = InputState.of({ held: (['left', 'right'] as Action[]).filter((a) => input.held(a)), pressed: (['left', 'right'] as Action[]).filter((a) => input.pressed(a)) });
        break;
      case 'weave':
        if (this.gather! < WEAVE) break;
        completeEvent(this.save, this.id); // hers from this moment, saved before the card is up
        this.w.abilities = { ...this.save.abilities };
        this.cb.save(this.save);
        this.sounds.push('wireUnlock');
        this.to('card');
        break;
      case 'card':
        if (ok && this.t >= CARD_CLOSE) { this.sounds.push('confirm'); this.now(); }
        break;
      case 'ask': {
        const back = input.pressed('pause');
        if (input.pressed('up') || input.pressed('down')) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
        else if (back || (ok && this.choice === 1)) { this.sounds.push('menu'); this.to('free'); }
        else if (ok) this.leave();
        break;
      }
    }
    return this.world(out);
  }

  /** ESC belongs to the question while it is up. */
  get ownsEscape(): boolean { return this.phase === 'ask'; }

  private world(out: InputState): InputState {
    this.walkGround(out);
    this.look();
    return out;
  }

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
    const near = Math.hypot(home.x - this.cam.x, home.y - this.cam.y) < 3;
    const k = this.phase === 'enter' || (this.phase === 'free' && (near || this.follows)) ? 1 : 1 - Math.exp(-(this.view ? 1.5 : this.phase === 'free' ? 7 : 2.6) * FIXED_DT);
    this.follows = k === 1;
    this.cam = { x: this.cam.x + (want.x - this.cam.x) * k, y: this.cam.y + (want.y - this.cam.y) * k };
    this.w.cameraFocus = this.cam;
  }
  private follows = true;

  private use(s: MemorySpot): void {
    this.spot = null;
    if (this.done && (s.back || s.way)) { this.choice = 0; this.sounds.push('confirm'); this.to('ask'); return; }
    if (s.main) { this.remember(); return; }
    this.sounds.push('menu');
    this.to('look');
    this.dialogue.play(this.lines(TEMP_LOOKS[this.id][s.id] ?? []), () => this.to('free'));
  }

  private lines(l: readonly LineData[]): SequenceStep[] { return l.map((d) => ({ type: 'line', line: lineFromData(d) })); }

  // ------------------------------------------------------------------ the recollection

  private remember(): void {
    const scene = MEMORY_SCENARIOS[this.id], run = (f: () => void): SequenceStep => ({ type: 'event', run: f });
    this.to('recall');
    this.skip.start();
    this.walkTo = this.place.stand;
    this.dialogue.play([
      { type: 'until', cond: () => this.walkTo === null, timeout: 6 },
      run(() => { this.walkTo = null; }),
      ...this.beats(scene.before), { type: 'close' },
      // the camera goes over, the others grow faint, the place falls quiet, then the picture is disturbed
      run(() => { if (this.id !== 'mountain_observatory') this.view = this.place.views[0]; this.crowdTo = 0; }),
      { type: 'sound', id: 'duckOn' }, { type: 'sound', id: 'bgmFade' },
      { type: 'wait', seconds: 1.7 },
      { type: 'sound', id: 'glitch' }, { type: 'sound', id: 'bgmMemory' },
      run(() => { this.recallTo = 1; this.burst = 0.9; }),
      { type: 'wait', seconds: 0.5 },
      ...this.beats(scene.past), { type: 'close' },
      run(() => { this.recallTo = 0; this.view = null; this.lightTo = null; this.light = null; }), // back to now
      { type: 'sound', id: 'bgmFade' }, { type: 'wait', seconds: 1.8 },
      ...this.beats(scene.after), { type: 'close' },
    ], () => this.endRecall(false));
  }

  /** To the threads, the first time; otherwise just back. `skipped`: from anywhere in it. */
  private endRecall(skipped: boolean): void {
    if (skipped) { this.dialogue.stop(); this.sounds.push('duckOn', 'bgmFade'); }
    this.recallTo = 0; this.view = null; this.light = this.lightTo = null; this.chairs = []; this.echo = null; this.walkTo = null;
    for (const w of ['him', 'her'] as const) { const q = this.past[w]; q.to = 0; q.walk = null; }
    if (this.done) { this.now(); return; }
    if (this.gather === null) { this.gather = 0; this.sounds.push('threadGather'); }
    this.to('weave');
  }

  /** The place as it is: its sounds, its people, and she can walk again. */
  private now(): void {
    this.crowdTo = 1; this.gather = null; this.seated = false;
    this.w.player.scriptUpper = null;
    this.sounds.push('duckOff', 'bgmRest');
    this.to('free');
  }

  private beats(l: readonly MemoryBeat[]): SequenceStep[] {
    const out: SequenceStep[] = [];
    let open = false;
    const close = () => { if (open) out.push({ type: 'close' }); open = false; };
    const run = (f: () => void) => out.push({ type: 'event', run: f });
    for (const b of l) {
      if ('line' in b) { out.push(...this.lines([b.line])); open = true; }
      else if ('wait' in b) { if (b.wait >= 0.9) close(); out.push({ type: 'wait', seconds: b.wait }); }
      else if ('sound' in b) out.push({ type: 'sound', id: b.sound });
      else if ('set' in b) run(() => { for (const w of ['him', 'her'] as const) if (b.set[w]) this.change(w, b.set[w]!); });
      else if ('walk' in b) {
        close();
        run(() => { for (const w of ['him', 'her'] as const) if (b.walk[w] !== undefined) this.send(w, b.walk[w]!, b.speed ?? 46, b.clip ?? 'stroll'); });
        out.push({ type: 'until', cond: () => !this.past.him.walk && !this.past.her.walk, timeout: 12 });
      } else if ('appear' in b) run(() => { this.past.him.to = this.past.her.to = 1; });
      else if ('vanish' in b) { close(); out.push({ type: 'sound', id: 'glitchSmall' }); run(() => { for (const w of b.vanish === 'both' ? ['him', 'her'] as const : [b.vanish]) this.past[w].to = 0; }); }
      else if ('glitch' in b) { out.push({ type: 'sound', id: b.glitch > 0.6 ? 'glitch' : 'glitchSmall' }); run(() => { this.burst = Math.max(this.burst, b.glitch); }); }
      else if ('view' in b) {
        if (b.cut) { close(); out.push({ type: 'sound', id: 'glitch' }); run(() => { this.burst = 1; for (const w of ['him', 'her'] as const) if (this.past[w].to) this.past[w].seen = 0; }); }
        run(() => {
          this.view = this.place.views[b.view];
          if (b.light !== undefined) { this.lightTo = b.light; if (b.cut || this.light === null) this.light = b.light; }
          if (b.cut) { this.cam = { ...this.view }; this.w.cameraFocus = this.cam; this.w.camera.snapTo(this.cam.x, this.cam.y); }
        });
      } else if ('shot' in b) { out.push({ type: 'sound', id: 'pastShot' }); run(() => this.past[b.shot].fig.shoot()); }
      else if ('echo' in b) { close(); run(() => { this.echo = { text: b.echo, t: 0, seconds: b.seconds }; }); out.push({ type: 'wait', seconds: b.seconds }); }
      else if ('chairs' in b) run(() => { this.chairs = b.chairs; });
      else if ('pass' in b) run(() => this.crew.find(b.pass).pass(b.x, b.to));
      else if ('her' in b) run(() => this.pose(b.her));
      else if ('gather' in b) run(() => { if (!this.done) this.gather = 0; });
    }
    return out;
  }

  private change(w: PastWho, c: PastChange): void {
    const q = this.past[w], f = q.fig;
    if (c.x !== undefined) f.x = c.x;
    if (c.face) f.facing = c.face;
    if (c.back !== undefined) q.back = c.back;
    if (c.held !== undefined) f.held = c.held;
    if (c.seat !== undefined) f.seat = c.seat ?? undefined;
    if (c.clip) f.play(c.clip);
  }

  private send(w: PastWho, x: number, speed: number, clip: Figure['clip']): void {
    const q = this.past[w];
    q.walk = { x, speed };
    q.back = false;
    q.fig.seat = undefined;
    q.fig.facing = x >= q.fig.x ? 1 : -1;
    q.fig.play(clip);
  }

  private pose(what: 'sit' | 'stand' | 'hand'): void {
    const p = this.w.player;
    if (what === 'sit') this.seated = true;
    if (what === 'stand') { this.seated = false; p.scriptUpper = null; return; }
    p.scriptUpper = { clip: what === 'sit' ? 'benchSit' : this.seated ? 'benchHand' : 'handLook', t: 0 };
  }

  /** Everything of the recollection that goes on by itself. */
  private remembering(dt: number): void {
    this.recall = toward(this.recall, this.recallTo, dt / 1.4);
    this.crowd = toward(this.crowd, this.crowdTo ? 1 : CROWD_AWAY, dt / 1.8);
    this.burst = Math.max(0, this.burst - dt / 1.3);
    if (this.light !== null && this.lightTo !== null) this.light = toward(this.light, this.lightTo, dt / 5);
    if (this.gather !== null) this.gather += dt;
    if (this.echo && (this.echo.t += dt) >= this.echo.seconds) this.echo = null;
    const u = this.w.player.scriptUpper;
    if (u) u.t = (u.t + dt / 3.4) % 1;
    for (const w of ['him', 'her'] as const) {
      const q = this.past[w], f = q.fig;
      q.seen = toward(q.seen, q.to, dt / (q.to ? APPEAR : VANISH));
      if (!q.walk) { f.tick(dt); continue; }
      const step = q.walk.speed * dt, dx = q.walk.x - f.x;
      f.x += Math.max(-step, Math.min(step, dx));
      f.tick(dt, q.walk.speed);
      if (Math.abs(dx) <= step) { q.walk = null; f.play('idle'); }
    }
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
