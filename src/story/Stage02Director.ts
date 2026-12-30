import { acquire, isCoreId, hasItem, type AtItemId } from '../config/AtParts';
import { absorb, refillAbsorb, type AttrId } from '../config/AtAbilities';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import { isCeilingMove, isWallMove } from '../player/PlayerState';
import { allUnlocked } from './Abilities';
import { ABILITY_CARD } from './AbsorbText';
import { AbsorbScene } from './AbsorbScene';
import { ACQUIRE } from './AcquireText';
import { CutsceneCamera } from './CutsceneCamera';
import { DialogueRunner } from './Dialogue';
import { Stage02Boss } from './Stage02Boss';
import { FOUND_LINE } from './Stage02AfterText';
import { Stage02Finale } from './Stage02Finale';
import { OFFICE, Stage02Office } from './Stage02Office';
import { Stage02Opening } from './Stage02Opening';
import { SkipHold } from './SkipHold';
import { TradeTerminal } from './TradeTerminal';
import type { RaidSave, Stage02Progress } from './RaidSave';
import { lineFromData } from './Speakers';
import type { BossBarView, Toast } from './Stage01Director';
import { CONTROL_NOTES, WIRE_LESSONS, WIRE_LINES, type LessonText } from './Stage02Text';

export interface Stage02Callbacks {
  save(data: RaidSave): void;
  /** The clear screen was closed: on to what follows the stage. */
  cleared(): void;
}

/**
 * enter: fade in · opening: the scene at the gate (first time only) · title: its place name · play: free · event: the wire event · card: NEW ABILITY · record: a paper is open ·
 * acquire: an AT part or core is taken in, then its card ·
 * boss: the scene in front of the boss · bossCard: his card ·
 * finale: the end of Victor Cross · absorb: what is left of him goes into her thread · absorbCard: the technique · office: the clerk is questioned · terminal: the office computer ·
 * clear: STAGE CLEAR, the last thing here.
 */
export type Stage02Phase = 'enter' | 'opening' | 'title' | 'play' | 'event' | 'card' | 'record' | 'acquire' | 'boss' | 'bossCard' | 'finale' | 'absorb' | 'absorbCard' | 'office' | 'terminal' | 'clear';

export const STAGE02_CAPTION_SECONDS = 4.2;
/** The card and a paper cannot be closed before they were seen (seconds). */
export const CARD_MIN = 0.8;
export const RECORD_MIN = 0.4;
/** Boss card (seconds). */
export const BOSS_CARD_SECONDS = 2.7;
/** The pink thread at her hand after the event (seconds). */
export const THREAD_SHOW = 1.4;

/** The clear screen cannot be closed before (seconds). */
export const CLEAR_MIN = 2.2;
/** Seconds a learned lesson stays with its check mark, and a fade. */
const LEARNED_HOLD = 0.8;
const LESSON_FADE = 0.25;

/** A lesson is shown while she is in its area (tiles) until it is learned, or left behind for good (past `x1`). */
interface Lesson {
  id: string;
  text: LessonText;
  area: { x0: number; y0: number; x1: number; y1: number };
  /** Needs the wire. */
  wire?: boolean;
  done(d: Stage02Director): boolean;
}

/** In route order: the four wire lessons (명세 10) and the two controls that are new here. */
export const STAGE02_LESSONS: readonly Lesson[] = [
  { id: 'lever', text: CONTROL_NOTES.lever, area: { x0: 318, y0: 80, x1: 346, y1: 100 }, done: (d) => d.leverOn('levYard') },
  { id: 'forward', text: WIRE_LESSONS.forward, area: { x0: 420, y0: 72, x1: 449, y1: 96 }, wire: true, done: (d) => d.learned.walls > 0 },
  { id: 'up', text: WIRE_LESSONS.up, area: { x0: 445, y0: 60, x1: 465, y1: 82 }, wire: true, done: (d) => d.learned.ceilings > 0 },
  { id: 'chain', text: WIRE_LESSONS.chain, area: { x0: 464, y0: 30, x1: 487, y1: 70 }, wire: true, done: (d) => d.learned.chained > 1 },
  { id: 'enemy', text: WIRE_LESSONS.enemy, area: { x0: 486, y0: 28, x1: 516, y1: 46 }, wire: true, done: (d) => d.learned.enemies > 0 },
  { id: 'swim', text: CONTROL_NOTES.swim, area: { x0: 1026, y0: 88, x1: 1074, y1: 126 }, done: (d) => d.learned.swum > 4 },
];

export interface LessonView { id: string; hint: LessonText; alpha: number; /** Learned: check mark. */ done: boolean }

/**
 * STAGE 02 (천항그룹 : 밤의 항구) story layer. DOM-free. It opens the wire in the closed passage (명세 8),
 * teaches it on the way (10), keeps the save (42, 43), brings her to Victor Cross (보스전 명세) and, after him, to
 * the clerk, his computer and the clear screen (클리어 후 시나리오 명세). Progress only ever goes forward; every scene hands the controls back.
 */
export class Stage02Director implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: Stage02Phase = 'enter';
  /** Seconds since the start and in the current phase. */
  time = 0;
  phaseTime = 0;
  /** The place name is shown (setting out, not when continuing). */
  readonly showCaption: boolean;
  toast: Toast | null = null;
  lesson: LessonView | null = null;
  /** Seconds since the thread appeared at her hand (null: none). */
  threadT: number | null = null;
  /** The open paper. */
  record: string | null = null;
  /** The AT part or core of phase 'acquire'. */
  acquired: AtItemId | null = null;
  /** The scene in front of the boss (null: not running). */
  boss: Stage02Boss | null = null;
  /** His HP bar: how full, the part just lost, how visible, flash of a hit (null: no fight). */
  bossBar: BossBarView | null = null;
  /** The end of Victor Cross (null: not running). */
  finale: Stage02Finale | null = null;
  /** She takes his AT in (null: not running), the card of a technique, and its first try (null: none). */
  absorbing: AbsorbScene | null = null;
  abilityCard: AttrId | null = null;
  practice: { id: AttrId; t: number; from: number; done: number | null; alpha: number } | null = null;
  /** The clerk's office: who and what is in it. */
  readonly office: Stage02Office;
  /** The computer she sits at (null: none). */
  terminal: TradeTerminal | null = null;
  /** C held to leave out the scenes after the fight. */
  readonly skip = new SkipHold();
  /** What she has done since the stage was opened: wall / ceiling wires, wall-to-wall wires, wires to an enemy, seconds swum. */
  readonly learned = { walls: 0, ceilings: 0, chained: 0, enemies: 0, swum: 0 };
  /** The opening scene, and what it leaves behind (null: seen on an earlier visit). */
  opening: Stage02Opening | null = null;
  /** The gate as the opening leaves it: the container is cut open. */
  get gateBroken(): boolean { return this.s.openingSeen; }
  /** `time` at which the place name begins. */
  private captionAt = 0;
  private readonly view: CutsceneCamera;
  /** Cutscene walk: she goes on to this x. */
  private walkX: number | null = null;
  /** Seconds since the lesson on screen ended (null: it runs). */
  private lessonOver: number | null = null;
  private wireSeen = 0;
  private bgm = '';
  private ambience = '';

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: Stage02Callbacks) {
    w.director = this;
    const s = this.s;
    this.view = new CutsceneCamera(w);
    this.showCaption = s.beacon === null;
    w.abilities = { ...save.abilities };
    w.special.load(save.absorb);
    if (s.wireEvent || this.pastWire(s.beacon)) w.abilities.wire = w.abilities.ceilingHang = true; // opened for good
    w.parts = new Set(save.atParts.equipped);
    for (const it of w.gimmicks.atItems) it.taken = hasItem(save.atParts, it.item); // hers for good, on every visit
    w.combat.loadout = save.weapons;
    w.combat.ensureWeaponUnlocked();
    w.gimmicks.restore(s.beacons, [], s.levers, s.dropped, s.records);
    if (s.beacon) w.gimmicks.useCheckpoint(s.beacon);
    w.enemyMgr.dropPassed(w.gimmicks.activated);
    const room = w.gimmicks.bossRoom;
    if (room) { room.beaten = s.bossDefeated; room.executed = s.victorExecuted; room.onBeaten = () => this.bossBeaten(); }
    this.office = new Stage02Office(w, this.sounds, s.clerkDead);
    w.respawn();
    w.zone = w.zoneAt(w.player.cx, w.player.cy) ?? w.zone;
    this.persist({ active: true });
    this.dialogue.setFade(1);
    if (s.filesSecured && !s.stageClear) { this.showClear(); return; } // she had them already
    if (!s.openingSeen && s.beacon === null) { this.startOpening(); return; }
    this.dialogue.play([{ type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: this.showCaption ? 1.4 : 0.7 }], () => this.go('play'));
  }

  get s(): Stage02Progress { return this.save.stage02; }
  /** She is not in control: the HUD steps aside. */
  get cutscene(): boolean { return this.phase !== 'play'; }
  get holdsWorld(): boolean { return this.phase === 'record' || this.phase === 'acquire' || this.phase === 'absorbCard' || this.phase === 'terminal' || this.phase === 'clear'; }

  /** The scene, then the place name, then music, HUD and controls (AT 파츠 명세 47–54). */
  private startOpening(): void {
    const o = (this.opening = new Stage02Opening(this.w, this.sounds));
    this.captionAt = Infinity;
    this.go('opening');
    this.dialogue.camera = o.view;
    this.view.cut(o.view);
    this.w.cameraFocus = o.view;
    this.w.camera.snapTo(o.view.x, o.view.y);
    this.dialogue.play([{ type: 'wait', seconds: 0.5 }, ...o.steps()], () => {
      this.go('title');
      this.captionAt = this.time;
      this.sounds.push('title');
      this.dialogue.play([{ type: 'wait', seconds: STAGE02_CAPTION_SECONDS }], () => { o.end(); this.persist({ openingSeen: true }); this.go('play'); });
    });
  }

  /** She is not on stage yet. */
  get hidePlayer(): boolean { return this.opening?.hidePlayer ?? false; }

  /** Seconds since the place name began. */
  get captionTime(): number { return this.time - this.captionAt; }
  /** Place name: alpha 0..1. */
  get captionAlpha(): number {
    if (!this.showCaption) return 0;
    const t = this.captionTime, T = STAGE02_CAPTION_SECONDS;
    return Math.max(0, Math.min(1, (t - 0.4) / 0.5, (T - t) / 0.7));
  }

  /** A checkpoint that cannot be reached without the wire. */
  private pastWire(id: string | null): boolean {
    const order = this.w.gimmicks.checkpoints.map((c) => c.id);
    return id !== null && order.indexOf(id) > order.indexOf('wire');
  }

  leverOn(id: string): boolean { return this.w.gimmicks.levers.list.some((l) => l.spec.id === id && l.on); }

  private go(p: Stage02Phase): void { this.phase = p; this.phaseTime = 0; }

  private point(id: string): { x: number; y: number } {
    const p = this.w.stage.points?.find((q) => q.id === id);
    if (!p) throw new Error(`STAGE 02 has no point "${id}"`);
    return { x: p.x, y: p.y };
  }

  // ------------------------------------------------------------------ tick

  update(input: InputState, events: readonly WorldEvent[]): InputState {
    const w = this.w, dt = FIXED_DT, was = this.phase;
    this.time += dt;
    this.phaseTime += dt;
    if (this.threadT !== null && (this.threadT += dt) > THREAD_SHOW) { this.threadT = null; w.player.scriptUpper = null; }
    if (this.toast && (this.toast.t += dt) > 2.4) this.toast = null;
    this.dialogue.update(was === 'event' || was === 'opening' || was === 'boss' || was === 'finale' || was === 'absorb' || was === 'office' || was === 'terminal' ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.view.update(this.dialogue.camera);
    if (was === 'opening' || was === 'title') this.opening!.update(); else this.opening?.after();
    if (this.boss) this.boss.update();
    if (this.finale) this.finale.update();
    this.absorbing?.update();
    this.updatePractice();
    this.office.update();
    this.updateBossBar();
    this.observe(events);
    this.updateMusic();
    this.updateLesson();
    const out = this.step(input);
    w.scanner.hold = this.phase !== 'play';
    w.gimmicks.water.hold = this.phase !== 'play'; // no air is used while she cannot act (명세 29)
    return was === 'play' || this.phase !== 'play' ? out : InputState.EMPTY; // the press that closed something never reaches the game
  }

  /** What gameplay gets this tick. */
  private step(input: InputState): InputState {
    const ok = input.pressed('jump') || input.pressed('confirm');
    switch (this.phase) {
      case 'play':
        if (this.atPc && input.pressed('jump')) { this.openTerminal(); break; }
        this.triggers();
        return this.cutscene ? InputState.EMPTY : input;
      case 'opening': return this.opening!.input();
      case 'event': return this.script();
      case 'boss':
        if (this.canSkipBoss && input.pressed('dash')) { this.sounds.push('confirm'); this.dialogue.stop(); this.startBossFight(true); break; }
        return this.boss!.input();
      case 'bossCard':
        if (this.phaseTime >= BOSS_CARD_SECONDS) this.startBossFight(false);
        break;
      case 'card':
        if (ok && this.phaseTime >= CARD_MIN) { this.sounds.push('confirm'); this.go('play'); }
        break;
      case 'record':
        if (ok && this.phaseTime >= RECORD_MIN) { this.sounds.push('docClose'); this.record = null; this.go('play'); }
        break;
      case 'acquire':
        if (this.phaseTime >= ACQUIRE.absorb && this.phaseTime - FIXED_DT < ACQUIRE.absorb) { if (isCoreId(this.acquired)) this.sounds.push('atCore'); else this.sounds.push('atPart'); }
        if (ok && this.phaseTime >= ACQUIRE.close) {
          this.sounds.push('confirm');
          this.acquired = null;
          this.w.player.invuln = Math.max(this.w.player.invuln, Math.round(ACQUIRE.safe / FIXED_DT)); // the world stood still: no hit out of nowhere
          this.go('play');
        }
        break;
      case 'finale':
        if (this.skip.update(input)) { this.dialogue.stop(); this.endFinale(true); break; }
        return this.finale!.input();
      case 'absorb':
        if (this.skip.update(input)) { this.dialogue.stop(); this.endAbsorb(); break; }
        return this.absorbing!.input();
      case 'absorbCard':
        if (ok && this.phaseTime >= ABILITY_CARD.close) this.closeAbility();
        break;
      case 'office':
        if (this.skip.update(input)) { this.dialogue.stop(); this.endOffice(true); break; }
        return this.office.input();
      case 'terminal': this.updateTerminal(input); break;
      case 'clear': if (ok && this.phaseTime >= CLEAR_MIN) { this.sounds.push('confirm'); this.phaseTime = -Infinity; this.cb.cleared(); } break;
    }
    return InputState.EMPTY;
  }

  /** Places that start something by themselves while she is free. */
  private triggers(): void {
    const p = this.w.player;
    if (p.dead) return;
    if (!this.s.wireEvent) {
      // as soon as she lets herself down into the passage: she lands in front of the spikes, never in them (명세 8)
      const at = this.point('wirePocket'), T = this.w.stage.tile;
      if (Math.abs(p.cx - at.x) < 1.7 * T && p.feetY > at.y - 11 * T && p.feetY < at.y + 2) { this.startWireEvent(); return; }
    }
    const room = this.w.gimmicks.bossRoom;
    if (room && !room.beaten) {
      if (room.stage === 'open' && room.boss && p.grounded && p.cx >= this.point('bossRoom').x) this.startBoss();
      return;
    }
    // beaten, and the story has not gone on yet: also on a save from before there was more to it (명세 50)
    if (room && !this.s.victorExecuted) { if (room.contains(p.cx, p.cy)) this.startFinale(room.t > 3); return; }
    // his AT is still there (she left in the middle of it, or the save is older than the absorption)
    if (room && !this.save.absorb.events.includes('gravity')) { if (p.grounded && room.contains(p.cx, p.cy) && p.cx > room.boss!.cx - 220) this.startAbsorb(); return; }
    if (this.save.absorb.notice.length) { this.showAbility(this.save.absorb.notice[0]); return; }
    if (!this.s.clerkDead && p.grounded && p.cx >= this.point('office').x) this.startOffice();
  }

  // ------------------------------------------------------------------ after the fight (클리어 후 시나리오 명세)

  private quiet(): void { if (this.bgm) this.sounds.push('bgmFade'); this.bgm = ''; }
  private cutBox = (): void => { Object.assign(this.dialogue.view, { box: 0, portrait: 0, text: '', shown: 0, waiting: false }); };
  /** The camera goes back to play. */
  private release(): void { this.dialogue.camera = null; }

  private startFinale(late: boolean): void {
    const f = (this.finale = new Stage02Finale(this.w, this.w.gimmicks.bossRoom!, this.sounds, late));
    f.cutBox = this.cutBox;
    this.quiet();
    this.skip.start();
    this.go('finale');
    this.dialogue.camera = f.view;
    this.dialogue.play(f.steps(), () => this.endFinale(false));
  }

  private endFinale(skipped: boolean): void {
    this.finale!.end(skipped);
    this.finale = null;
    this.persist({ victorExecuted: true });
    if (!this.save.absorb.events.includes('gravity')) { this.startAbsorb(); return; }
    this.release();
    this.go('play');
  }

  // ------------------------------------------------------------------ what is left of him (AT 능력 흡수 명세 3)

  private startAbsorb(): void {
    const room = this.w.gimmicks.bossRoom!;
    const a = (this.absorbing = new AbsorbScene(this.w, 'gravity', { x: room.boss!.cx, floor: room.floor }, this.sounds, () => this.absorbed('gravity')));
    this.quiet();
    this.skip.start();
    this.go('absorb');
    this.dialogue.play(a.steps(), () => this.endAbsorb());
  }

  /** Hers from this tick, and saved: whatever happens next, it is never given twice. The card is still owed (`notice`). */
  private absorbed(id: AttrId): void {
    this.save.absorb = absorb(this.save.absorb, id, true);
    this.w.special.load(this.save.absorb);
    this.cb.save(this.save);
  }

  private endAbsorb(): void {
    this.absorbing?.end();
    this.absorbing = null;
    this.cutBox();
    this.release();
    this.showAbility('gravity');
  }

  private showAbility(id: AttrId): void {
    this.abilityCard = id;
    this.sounds.push('absorbCard');
    this.go('absorbCard');
  }

  private closeAbility(): void {
    const id = this.abilityCard!;
    this.sounds.push('confirm');
    this.abilityCard = null;
    this.save.absorb = { ...this.save.absorb, notice: this.save.absorb.notice.filter((n) => n !== id) };
    this.cb.save(this.save);
    this.practice = { id, t: 0, from: this.w.gravity.count, done: null, alpha: 0 };
    this.w.special.free = true;
    this.go('play');
  }

  /** A try in the empty room: shown until she did it or goes on. What it takes is given back. */
  private updatePractice(): void {
    const q = this.practice, room = this.w.gimmicks.bossRoom, dt = FIXED_DT;
    if (!q || this.phase !== 'play') return;
    q.t += dt;
    if (q.done === null && this.w.gravity.count > q.from) { q.done = 0; this.sounds.push('check'); }
    if (q.done !== null) q.done += dt;
    const over = (q.done !== null && q.done > 1.6) || !room?.contains(this.w.player.cx, this.w.player.cy);
    q.alpha = Math.max(0, Math.min(1, q.alpha + (over ? -dt : dt) / 0.3));
    if (!over || q.alpha > 0) return;
    this.endPractice();
  }

  private endPractice(): void {
    if (!this.practice) return;
    this.practice = null;
    this.w.special.free = false;
    this.save.absorb = refillAbsorb(this.save.absorb);
    this.w.special.load(this.save.absorb);
    this.cb.save(this.save);
  }

  private startOffice(): void {
    this.endPractice();
    this.w.combat.cancel();
    this.w.thread.abort('state');
    this.quiet();
    this.skip.start();
    this.persist({ reachedEnd: true });
    this.go('office');
    this.dialogue.camera = this.office.view;
    this.dialogue.play(this.office.steps(this.s.clerkQuestioned, () => this.persist({ clerkQuestioned: true })), () => this.endOffice(false));
  }

  private endOffice(skipped: boolean): void {
    this.office.end(skipped);
    this.persist({ clerkQuestioned: true, clerkDead: true });
    this.release();
    this.go('play');
  }

  /** She stands at the computer and there is something left to read. */
  get atPc(): boolean {
    const p = this.w.player;
    return this.phase === 'play' && this.s.clerkDead && !this.s.filesSecured && p.grounded && !p.dead && Math.abs(p.cx - this.point('officePc').x) < OFFICE.reach;
  }

  private openTerminal(): void {
    this.w.combat.cancel();
    this.w.player.vel.set(0, 0);
    this.terminal = new TradeTerminal(new Set(this.s.files), (id) => this.persist({ files: [...new Set([...this.s.files, id])] }));
    this.go('terminal');
  }

  private updateTerminal(input: InputState): void {
    const t = this.terminal!, r = this.dialogue.running ? null : t.update(input);
    while (t.sounds.length) this.sounds.push(t.sounds.shift()!);
    if (r === 'leave') { this.terminal = null; this.go('play'); }
    else if (r === 'found') this.dialogue.play([{ type: 'wait', seconds: 0.5 }, { type: 'line', line: lineFromData({ speaker: 'widow', text: FOUND_LINE }) }, { type: 'close' }], () => t.save());
    else if (r === 'done') {
      this.persist({ filesSecured: true });
      this.dialogue.play([{ type: 'fade', to: 1, seconds: 0.9 }, { type: 'wait', seconds: 0.4 }], () => this.showClear());
    }
  }

  /** STAGE 02 is over: saved before the screen shows. */
  private showClear(): void {
    if (!this.save.absorb.owned.includes('gravity')) this.save.absorb = absorb(this.save.absorb, 'gravity', true); // a save from after the room: told at the hideout
    this.terminal = null;
    this.persist({ stageClear: true, active: false });
    this.dialogue.setFade(0);
    this.sounds.push('bgmStop', 'ambienceStop', 'stageClear');
    this.bgm = this.ambience = '';
    this.go('clear');
  }

  // ------------------------------------------------------------------ the boss (STAGE 02 보스전 명세 12–15, 50–52)

  /** Her way is shown from the second time on. */
  get canSkipBoss(): boolean { return this.phase === 'boss' && this.s.bossIntroSeen; }

  private startBoss(): void {
    const room = this.w.gimmicks.bossRoom!, b = (this.boss = new Stage02Boss(this.w, room, this.sounds));
    b.cutBox = this.cutBox;
    this.sounds.push('bgmFade');
    this.bgm = '';
    this.go('boss');
    this.dialogue.camera = b.view;
    this.dialogue.play(b.steps(), () => {
      this.persist({ bossIntroSeen: true });
      this.go('bossCard');
      this.sounds.push('bossCard');
      this.w.camera.shake(5 * this.w.tuning.shakeScale, 24);
    });
  }

  /** Everything is as it has to be, whether the scene was watched or skipped; then the controls are hers. */
  private startBossFight(skipped: boolean): void {
    const w = this.w;
    this.boss!.end(skipped);
    this.boss = null;
    this.dialogue.camera = null;
    this.view.cut(null);
    w.cameraFocus = null;
    w.player.sceneSafe = false;
    w.player.invuln = 0;
    w.gimmicks.bossRoom!.startFight();
    this.go('play');
  }

  /** Beaten: kept at once; his end follows in the next tick (`triggers`). */
  private bossBeaten(): void { this.persist({ bossDefeated: true, bossIntroSeen: true }); }

  private updateBossBar(): void {
    const room = this.w.gimmicks.bossRoom, e = room?.boss, dt = FIXED_DT;
    const on = !!room && !!e && (room.stage === 'fight' || room.stage === 'shift' || room.stage === 'wreck');
    if (!on || !e) {
      if (this.bossBar && (room?.stage === 'open' || (this.bossBar.alpha -= dt * 2.5) <= 0)) this.bossBar = null;
      if (this.bossBar) { this.bossBar.hp = 0; this.bossBar.trail = Math.max(0, this.bossBar.trail - dt * 0.6); }
      return;
    }
    const h = e.def.humanoid!, hp = Math.max(0, e.hp) / e.def.hp;
    const b = (this.bossBar ??= { hp, trail: hp, alpha: 0, flash: 0, phase: 1, name: h.title, nameEn: h.grade });
    if (hp < b.hp) b.flash = 1;
    b.hp = hp;
    b.trail = Math.max(hp, b.trail - dt * 0.28);
    b.alpha = Math.min(1, b.alpha + dt * 3);
    b.flash = Math.max(0, b.flash - dt * 6);
    b.phase = room!.stage === 'wreck' || (room!.stage === 'shift' && room!.t > 2) ? 2 : 1;
  }

  // ------------------------------------------------------------------ the wire event (명세 8)

  private startWireEvent(): void {
    const w = this.w, p = w.player, at = this.point('wirePocket'), spikes = this.point('wireSpikes'), wall = this.point('wireWall');
    const her = { x: at.x + 60, y: at.y - 44 };
    const widow = (text: string) => ({ type: 'line' as const, line: lineFromData({ speaker: 'widow', text }) });
    w.combat.cancel();
    this.go('event');
    this.dialogue.play([
      { type: 'until', cond: () => p.grounded, timeout: 5 },
      { type: 'event', run: () => { p.facing = 1; } },
      { type: 'camera', target: her, seconds: 0.6 },
      // the spikes, the wall beyond them, and back to her
      { type: 'camera', target: spikes, seconds: 1.4 },
      { type: 'camera', target: wall, seconds: 1.7 },
      { type: 'camera', target: her, seconds: 1.3 },
      widow(WIRE_LINES[0]),
      { type: 'close' },
      // she steps up to the edge and looks across
      { type: 'event', run: () => { this.walkX = this.point('wireEdge').x; } },
      { type: 'until', cond: () => this.walkX === null, timeout: 2 },
      { type: 'event', run: () => { this.walkX = null; p.scriptSpeedMul = 1; p.scriptSlowWalk = false; p.facing = 1; } },
      { type: 'wait', seconds: 0.3 },
      { type: 'camera', target: wall, seconds: 1.4 },
      { type: 'camera', target: her, seconds: 1.1 },
      widow(WIRE_LINES[1]),
      { type: 'close' },
      { type: 'wait', seconds: 0.25 },
      // the pink thread at her hand, with the arm she fires the wire with: nothing new, only its new use
      { type: 'event', run: () => { this.threadT = 0; p.scriptUpper = { clip: 'wireFire', t: 1, ikArm: 'far' }; this.sounds.push('threadShow'); } },
      { type: 'wait', seconds: THREAD_SHOW - 0.2 },
      { type: 'event', run: () => this.openWire() },
      { type: 'camera', target: null },
    ], () => this.go('card'));
  }

  /** The wire (and hanging from what it reaches) is hers from now on, in every stage: saved before the card shows. */
  private openWire(): void {
    this.w.abilities.wire = this.w.abilities.ceilingHang = true;
    this.save.abilities = { ...this.save.abilities, wire: true, ceilingHang: true };
    this.persist({ wireEvent: true });
    this.sounds.push('wireUnlock');
  }

  /** Her own moves in the event: down to the floor of the passage (behind its curb, never on it), then slowly on to `walkX`. */
  private script(): InputState {
    const p = this.w.player;
    if (!p.grounded) return InputState.of({ held: isWallMove(p.move) ? ['down'] : p.cx > this.point('wireEdge').x ? ['left'] : [] });
    if (this.walkX === null) return InputState.EMPTY;
    const dx = this.walkX - p.cx, there = Math.abs(dx) < 2;
    if (there) this.walkX = null;
    p.scriptSpeedMul = there ? 1 : 0.2;
    p.scriptSlowWalk = !there;
    return there ? InputState.EMPTY : InputState.of({ held: [dx > 0 ? 'right' : 'left'] });
  }

  // ------------------------------------------------------------------ what happened, save

  private observe(events: readonly WorldEvent[]): void {
    const w = this.w, p = w.player, add = (list: string[], id: string) => [...new Set([...list, id])];
    for (const e of events) {
      if (e.type === 'checkpoint') {
        this.save.absorb = { ...this.save.absorb, gauge: { ...this.save.absorb.gauge, ...w.special.checkpoint } };
        if (this.s.beacon !== e.id) this.persist({ beacon: e.id, beacons: add(this.s.beacons, e.id) });
        if (e.first) this.say('체크포인트', 'checkpoint');
      } else if (e.type === 'lever') {
        this.persist({ levers: add(this.s.levers, e.id) });
        this.say(`${e.label} 작동`, 'clear');
      } else if (e.type === 'record') {
        this.persist({ records: add(this.s.records, e.id) });
        this.record = e.id;
        this.go('record');
      } else if (e.type === 'atItem') {
        // hers, and saved, on the tick she touches it: whatever happens next
        if (!acquire(this.save.atParts, e.id)) continue;
        this.cb.save(this.save);
        if (this.phase !== 'play' || p.dead) continue;
        this.acquired = e.id;
        this.go('acquire');
      }
    }
    const down = w.gimmicks.solids.dropped;
    if (down.size !== this.s.dropped.length) this.persist({ dropped: [...down] });
    if (w.zone.id !== this.s.zone) this.persist({ zone: w.zone.id });
    // a wire that brought her to a wall or a ceiling (each shot counts once, also when the next one follows at once)
    if (p.wireArriveFrames > 0 && !w.thread.active && w.thread.fired !== this.wireSeen) {
      this.wireSeen = w.thread.fired;
      if (isWallMove(p.move)) { this.learned.walls++; if (p.wireFrom === 'wall') this.learned.chained++; }
      else if (isCeilingMove(p.move)) this.learned.ceilings++;
    }
    this.learned.enemies = w.thread.spins;
    if (p.swimming && this.phase === 'play') this.learned.swum += FIXED_DT;
  }

  private say(text: string, kind: Toast['kind']): void { this.toast = { text, kind, t: 0 }; }

  /** Music and background noise of the area she is in; the wire event is quiet. */
  private updateMusic(): void {
    if (this.phase === 'clear') return;
    const z = this.w.zone, fight = this.bossMusic(), bgm = fight !== null ? fight : this.phase === 'event' || this.phase === 'opening' || this.phase === 'title' ? '' : z.bgm ?? '', ambience = z.ambience ?? '';
    if (bgm !== this.bgm) { this.bgm = bgm; this.sounds.push(bgm || 'bgmStop'); }
    if (ambience !== this.ambience) { this.ambience = ambience; this.sounds.push('ambienceStop'); if (ambience) this.sounds.push(ambience); }
  }

  /** Music of the boss room; null: not its business. */
  private bossMusic(): string | null {
    const room = this.w.gimmicks.bossRoom;
    if (this.phase === 'boss' || this.phase === 'bossCard' || this.phase === 'finale' || this.phase === 'absorb' || this.phase === 'absorbCard') return '';
    if (!room || !room.contains(this.w.player.cx, this.w.player.cy)) return null;
    return room.stage === 'fight' ? 'bgmVictor' : room.stage === 'wreck' ? 'bgmVictor2' : room.stage === 'open' ? null : '';
  }

  private persist(p: Partial<Stage02Progress>): void {
    this.save.stage02 = { ...this.save.stage02, ...p };
    this.cb.save(this.save);
  }

  // ------------------------------------------------------------------ lessons (명세 10)

  private updateLesson(): void {
    const dt = FIXED_DT, p = this.w.player, T = this.w.stage.tile, x = p.cx / T, y = p.cy / T;
    const here = (l: Lesson) => x >= l.area.x0 && x < l.area.x1 && y >= l.area.y0 && y < l.area.y1;
    const v = this.lesson;
    if (!v) {
      if (this.phase !== 'play' || p.dead) return;
      const l = STAGE02_LESSONS.find((q) => !this.s.hints.includes(q.id) && (!q.wire || this.w.abilities.wire) && here(q));
      if (l) { this.lesson = { id: l.id, hint: l.text, alpha: 0, done: false }; this.lessonOver = null; }
      return;
    }
    const l = STAGE02_LESSONS.find((q) => q.id === v.id)!;
    if (this.lessonOver === null && (l.done(this) || x >= l.area.x1)) {
      v.done = l.done(this);
      this.lessonOver = 0;
      if (v.done) this.sounds.push('check');
      this.persist({ hints: [...this.s.hints, v.id] });
    }
    if (this.lessonOver !== null) this.lessonOver += dt;
    // gone back the way she came: it goes too, and is there again when she returns
    const show = this.lessonOver === null ? here(l) : v.done && this.lessonOver < LEARNED_HOLD;
    v.alpha = Math.max(0, Math.min(1, v.alpha + (show ? dt : -dt) / LESSON_FADE));
    if (!show && v.alpha === 0) this.lesson = null;
  }

  // ------------------------------------------------------------------ development (debug panel; unlocks are not saved)

  /** Every ability for this session only. */
  devUnlockAll(): void { this.w.abilities = allUnlocked(); }

  /** To a checkpoint; past the wire event she has the wire. */
  devGoTo(id: string): void {
    const w = this.w;
    if (this.phase !== 'play' || !w.gimmicks.checkpoints.some((c) => c.id === id)) return;
    if (this.pastWire(id)) w.abilities.wire = w.abilities.ceilingHang = true;
    w.gimmicks.useCheckpoint(id);
    w.respawn();
  }
}
