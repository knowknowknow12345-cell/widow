import { acquire, hasItem, isCoreId, type AtItemId } from '../config/AtParts';
import type { AttrId } from '../config/AtAbilities';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { AbsorbScene } from './AbsorbScene';
import { ACQUIRE, GAUGE } from './AcquireText';
import { CutsceneCamera } from './CutsceneCamera';
import { DialogueRunner } from './Dialogue';
import type { RaidSave } from './RaidSave';
import type { RouteProgress } from './Routes';
import { SkipHold } from './SkipHold';
import type { Toast } from './Stage01Director';
import { Stage04Opening } from './Stage04Opening';

export interface Stage04Callbacks { save(data: RaidSave): void; /** She turns back at the last door. */ leave(): void }

/** enter: fade in · opening: control room and cells (first time only) · title: the place name · play: free · acquire: a part or core · record: a paper is open · end: in front of the last door. */
export type Stage04Phase = 'enter' | 'opening' | 'title' | 'play' | 'acquire' | 'record' | 'end';

export const STAGE04_CAPTION_SECONDS = 4.2;
export const LAB_RECORD_MIN = 0.35;
/** She stands this close to the last door when the note opens, and has to go this far away before it does so again (px). */
export const END_NEAR = 70;
const END_AGAIN = 260;
const SEEN = { opening: 'opening' } as const;

/**
 * STAGE 04 (지하 생명공학 연구소) story layer, DOM-free: the opening (명세 4), records (41), what she finds, the save (44, 47)
 * and the last door (31). Behind that door nothing is made yet: `reachedEnd` is kept, the stage is never cleared from here.
 */
export class Stage04Director implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: Stage04Phase = 'enter';
  /** Seconds since the start and in the current phase. */
  time = 0;
  phaseTime = 0;
  readonly showCaption: boolean;
  toast: Toast | null = null;
  acquired: AtItemId | null = null;
  /** The paper she reads (id). */
  record: string | null = null;
  opening: Stage04Opening | null = null;
  readonly skip = new SkipHold();
  /** The note at the last door: 0 back to the hideout, 1 stay. */
  choice = 0;
  /** No technique is taken in here: the renderers that ask read nothing. */
  readonly absorbing: AbsorbScene | null = null;
  readonly abilityCard: AttrId | null = null;
  private captionAt = Infinity;
  private readonly view: CutsceneCamera;
  private bgm = '';
  private ambience = '';
  private told = false;
  private readonly playedBefore: number;

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: Stage04Callbacks) {
    w.director = this;
    const s = this.s;
    this.view = new CutsceneCamera(w);
    this.showCaption = s.beacon === null;
    w.abilities = { ...save.abilities };
    w.special.load(save.absorb);
    w.abilities.wire = w.abilities.ceilingHang = true; // hers since STAGE 02
    w.parts = new Set(save.atParts.equipped);
    for (const it of w.gimmicks.atItems) it.taken = hasItem(save.atParts, it.item);
    w.combat.loadout = save.weapons;
    w.combat.ensureWeaponUnlocked();
    w.gimmicks.restore(s.beacons, [], s.levers, [], s.hints, s.objects);
    if (s.beacon) w.gimmicks.useCheckpoint(s.beacon);
    w.enemyMgr.dropPassed(w.gimmicks.activated);
    w.gimmicks.bio.emptyCells();
    this.playedBefore = s.time;
    w.respawn();
    w.zone = w.zoneAt(w.player.cx, w.player.cy) ?? w.zone;
    this.persist({ active: true, entered: true });
    this.dialogue.setFade(1);
    if (s.beacon === null && !s.seen.includes(SEEN.opening)) { this.startOpening(); return; }
    if (this.showCaption) this.captionAt = 0;
    this.dialogue.play([{ type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: this.showCaption ? 1.4 : 0.7 }], () => this.go('play'));
  }

  get s(): RouteProgress { return this.save.routes.stages.stage04; }
  get played(): number { return this.playedBefore + this.time; }
  get cutscene(): boolean { return this.phase !== 'play'; }
  get holdsWorld(): boolean { return this.phase === 'opening' || this.phase === 'acquire' || this.phase === 'record' || this.phase === 'end'; }
  /** The record she stands at and could read now (null: none). */
  get atRecord(): { id: string; x: number; y: number } | null { return this.phase === 'play' ? this.w.gimmicks.recordNear() : null; }

  get captionTime(): number { return this.time - this.captionAt; }
  get captionAlpha(): number { const t = this.captionTime; return Math.max(0, Math.min(1, (t - 0.4) / 0.5, (STAGE04_CAPTION_SECONDS - t) / 0.7)); }

  private go(p: Stage04Phase): void { this.phase = p; this.phaseTime = 0; }
  private persist(p: Partial<RouteProgress>): void {
    this.save.routes.stages.stage04 = { ...this.s, time: Math.round(this.played), ...p };
    this.cb.save(this.save);
  }

  // ------------------------------------------------------------------ the opening (명세 4)

  private startOpening(): void {
    const o = (this.opening = new Stage04Opening(this.sounds));
    this.skip.start();
    this.go('opening');
    this.dialogue.play(o.steps(() => { o.place = null; }), () => this.endOpening());
  }
  /** Watched or left out: she stands at the way in, the place gets its name, then the controls are hers. */
  private endOpening(): void {
    this.opening = null;
    Object.assign(this.dialogue.view, { box: 0, portrait: 0, text: '', shown: 0, waiting: false });
    this.dialogue.setFade(1);
    this.persist({ seen: [...new Set([...this.s.seen, SEEN.opening])] });
    this.go('title');
    this.captionAt = this.time + 0.5;
    this.sounds.push('title');
    this.dialogue.play([{ type: 'wait', seconds: 0.2 }, { type: 'fade', to: 0, seconds: 1 }, { type: 'wait', seconds: STAGE04_CAPTION_SECONDS - 1.2 }], () => this.go('play'));
  }

  // ------------------------------------------------------------------ tick

  update(input: InputState, events: readonly WorldEvent[]): InputState {
    const w = this.w, dt = FIXED_DT, was = this.phase;
    this.time += dt;
    this.phaseTime += dt;
    if (this.toast && (this.toast.t += dt) > 2.4) this.toast = null;
    this.dialogue.update(was === 'opening' ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.view.update(this.dialogue.camera);
    const v = this.dialogue.view;
    this.opening?.update(v.box > 0.5 && v.shown < v.text.length ? v.speakerName : null);
    this.observe(events);
    this.updateMusic();
    const out = this.step(input);
    w.scanner.hold = this.phase !== 'play';
    return was === 'play' || this.phase !== 'play' ? out : InputState.EMPTY; // the key that closed something goes no further
  }

  private step(input: InputState): InputState {
    const ok = input.pressed('jump') || input.pressed('confirm');
    switch (this.phase) {
      case 'opening': if (this.skip.update(input)) { this.dialogue.stop(); this.endOpening(); } break;
      case 'play': return this.free(input);
      case 'record': if (ok && this.phaseTime >= LAB_RECORD_MIN) { this.sounds.push('docClose'); this.record = null; this.go('play'); } break;
      case 'acquire': this.takeIn(ok); break;
      case 'end':
        if (input.pressed('up') || input.pressed('down')) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
        if (!ok || this.phaseTime < 0.5) break;
        this.sounds.push('confirm');
        if (this.choice === 0) { this.phaseTime = -Infinity; this.cb.leave(); } else this.go('play');
        break;
    }
    return InputState.EMPTY;
  }

  private free(input: InputState): InputState {
    const w = this.w, p = w.player, at = this.atRecord;
    if (p.dead) return input;
    if (at && input.pressed('up')) {
      w.gimmicks.readRecord(at.id);
      this.persist({ hints: [...new Set([...this.s.hints, at.id])] });
      this.record = at.id;
      this.sounds.push('docOpen');
      this.go('record');
      return InputState.EMPTY;
    }
    const left = w.stage.points!.find((q) => q.id === 'lastDoor')!.x - p.cx;
    if (left > END_AGAIN) this.told = false;
    if (left < END_NEAR && !this.told && p.grounded) {
      this.told = true;
      this.choice = 0;
      w.combat.cancel(); w.thread.abort('state'); p.vel.set(0, 0);
      if (!this.s.reachedEnd) this.persist({ reachedEnd: true }); // how far she came. Not a clear.
      this.go('end');
      return InputState.EMPTY;
    }
    return input;
  }

  /** The card of a part or core (the same as in the other stages). */
  private takeIn(ok: boolean): void {
    const core = isCoreId(this.acquired), at = (s: number): boolean => this.phaseTime >= s && this.phaseTime - FIXED_DT < s;
    if (at(ACQUIRE.absorb)) this.sounds.push(core ? 'atCore' : 'atPart');
    if (core && at(ACQUIRE.absorb + GAUGE.at)) this.sounds.push('atGauge');
    if (!ok || this.phaseTime < ACQUIRE.close) return;
    this.sounds.push('confirm');
    const p = this.w.player, fx = this.w.fx;
    if (core) { fx.burst(p.cx, p.cy, 26, '#ff4fa8', 150, 0.9, -160, 2); fx.burst(p.cx, p.cy, 14, '#ffd0ea', 90, 1.1, -220, 1); fx.ring(p.cx, p.cy, 70, 0.5, '#ff8cc6'); }
    this.acquired = null;
    p.invuln = Math.max(p.invuln, Math.round(ACQUIRE.safe / FIXED_DT));
    this.go('play');
  }

  // ------------------------------------------------------------------ what happened, save

  private observe(events: readonly WorldEvent[]): void {
    const w = this.w, p = w.player, add = (list: string[], id: string) => [...new Set([...list, id])];
    for (const e of events) {
      if (e.type === 'checkpoint') {
        this.save.absorb = { ...this.save.absorb, gauge: { ...w.special.checkpoint } }; // what she starts again with here
        this.persist({ beacon: e.id, beacons: add(this.s.beacons, e.id) });
        if (e.first) this.toast = { text: '체크포인트', kind: 'checkpoint', t: 0 };
      } else if (e.type === 'object') this.persist({ objects: add(this.s.objects, e.id) });
      else if (e.type === 'atItem') {
        if (!acquire(this.save.atParts, e.id)) continue;
        this.cb.save(this.save);
        if (this.phase !== 'play' || p.dead) continue;
        this.acquired = e.id;
        this.go('acquire');
      }
    }
    if (w.zone.id !== this.s.zone) this.persist({ zone: w.zone.id });
  }

  private updateMusic(): void {
    const z = this.w.zone, quiet = this.phase === 'opening', bgm = quiet ? '' : z.bgm ?? '', ambience = quiet ? 'biolabAmbience' : z.ambience ?? '';
    if (bgm !== this.bgm) { this.bgm = bgm; this.sounds.push(bgm || 'bgmStop'); }
    if (ambience !== this.ambience) { this.ambience = ambience; this.sounds.push('ambienceStop'); if (ambience) this.sounds.push(ambience); }
  }

  // ------------------------------------------------------------------ development

  devGoTo(id: string): void {
    const w = this.w;
    if (this.phase !== 'play' || !w.gimmicks.checkpoints.some((c) => c.id === id)) return;
    w.gimmicks.useCheckpoint(id);
    w.respawn();
  }
}
