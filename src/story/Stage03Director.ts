import { absorb, type AttrId } from '../config/AtAbilities';
import { AbsorbScene } from './AbsorbScene';
import { ABILITY_CARD } from './AbsorbText';
import { acquire, hasItem, isCoreId, type AtItemId } from '../config/AtParts';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { FurnaceRoom } from '../gimmicks/FurnaceRoom';
import type { ScrapRun } from '../gimmicks/ScrapRun';
import { ACQUIRE, GAUGE } from './AcquireText';
import { CutsceneCamera } from './CutsceneCamera';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { PhoneCall } from './PhoneCall';
import type { RaidSave } from './RaidSave';
import { clearRoute, type RouteProgress } from './Routes';
import { lineFromData } from './Speakers';
import type { Toast } from './Stage01Director';
import { SkipHold } from './SkipHold';
import type { BossBarView } from './Stage01Director';
import { Stage03Boss, type FurnaceSceneKind } from './Stage03Boss';
import { BROADCAST, ENTRY_LINES, ESCAPED_LINES, FURNACE_PHASES, SCRAP_LINES, type ScrapLine } from './Stage03Text';

export interface Stage03Callbacks { save(data: RaidSave): void; /** The result screen was closed. */ cleared(): void }

/**
 * enter: fade in · call: the informant, outside (first time only) · title: the place name · play: free ·
 * acquire: an AT part or core is taken in, then its card ·
 * scrap: the disposal line wakes · warning: its card, then it is on her · escaped: she is out · scrapClear: that card ·
 * boss: FURNACE comes in · bossCard: her card · bossShift: half her HP · finale: she dies · absorb, absorbCard: her AT · clear: the result.
 */
export type Stage03Phase = 'enter' | 'call' | 'title' | 'play' | 'acquire' | 'scrap' | 'warning' | 'escaped' | 'scrapClear'
  | 'boss' | 'bossCard' | 'bossShift' | 'finale' | 'absorb' | 'absorbCard' | 'clear';

export const STAGE03_CAPTION_SECONDS = 4.2;
/** The warning, in full and when she tries again (seconds). */
export const WARNING_SECONDS = 2.6;
export const WARNING_AGAIN = 1.25;
export const SCRAP_CLEAR_SECONDS = 3.2;
export const FURNACE_CARD_SECONDS = 2.7;
/** The name of a phase stays on the screen for this long; the result can be closed after this. */
export const PHASE_CARD_SECONDS = 2.2;
export const RESULT_MIN = 2.6;
/** Belt under her while the scene runs (share of her running speed): she walks against it and stays where she is. */
const WAKE_BELT = 0.18;

/** Scenes in `RouteProgress.seen`. */
const SEEN = { call: 'call', scrap: 'scrap' } as const;

/**
 * STAGE 03 (중공업 제련 시설) story layer. DOM-free: the call outside (명세 6), the disposal line's two scenes and its
 * retries (10), what she finds, the save (18), and behind the last gate FURNACE: her scenes, what is left of her, the result
 * (최종보스 명세 12–24). Only her death clears the stage.
 */
export class Stage03Director implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  readonly sounds: string[] = [];
  phase: Stage03Phase = 'enter';
  /** Seconds since the start and in the current phase. */
  time = 0;
  phaseTime = 0;
  readonly showCaption: boolean;
  toast: Toast | null = null;
  acquired: AtItemId | null = null;
  /** She takes the AT of the boss in (null: not running), and the card of the technique. */
  absorbing: AbsorbScene | null = null;
  abilityCard: AttrId | null = null;
  /** The informant on the line (null: no call). */
  call: PhoneCall | null = null;
  /** A scene with FURNACE (null: not running), her HP bar, and the name of the phase on the screen with its seconds. */
  boss: Stage03Boss | null = null;
  bossBar: BossBarView | null = null;
  banner: { no: string; name: string; t: number } | null = null;
  readonly skip = new SkipHold();
  /** The warning on the screen is the short one. */
  again = false;
  private captionAt = 0;
  private readonly view: CutsceneCamera;
  private walkX: number | null = null;
  private bgm = '';
  private ambience = '';

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: Stage03Callbacks) {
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
    w.gimmicks.restore(s.beacons, [], s.levers, [], [], s.objects);
    if (s.beacon) w.gimmicks.useCheckpoint(s.beacon);
    w.enemyMgr.dropPassed(w.gimmicks.activated);
    if (s.midBoss) this.scrap.finish();
    this.playedBefore = s.time;
    const room = this.room;
    room.beaten = s.bossDefeated; room.dead = s.bossDead;
    room.onBeaten = () => { this.persist({ bossDefeated: true, bossSeen: true }); };
    room.onShift = () => this.startShift();
    w.respawn();
    w.zone = w.zoneAt(w.player.cx, w.player.cy) ?? w.zone;
    this.persist({ active: true, entered: true });
    this.dialogue.setFade(1);
    if (s.beacon === null && !s.seen.includes(SEEN.call)) { this.arrive(); return; }
    this.dialogue.play([{ type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: this.showCaption ? 1.4 : 0.7 }], () => this.go('play'));
  }

  get s(): RouteProgress { return this.save.routes.stages.stage03; }
  get scrap(): ScrapRun { return this.w.gimmicks.scrap!; }
  get room(): FurnaceRoom { return this.w.gimmicks.furnace!; }
  /** Seconds played on this way through the stage. */
  private readonly playedBefore: number;
  get played(): number { return this.playedBefore + this.time; }
  /** She is not in control: the HUD steps aside. */
  get cutscene(): boolean { return this.phase !== 'play'; }
  get holdsWorld(): boolean { return this.phase === 'acquire' || this.phase === 'absorbCard' || this.phase === 'clear'; }
  /** Red lamps, the machine awake. */
  get alarm(): boolean { const st = this.scrap.state; return st === 'ready' || st === 'run'; }

  get captionTime(): number { return this.time - this.captionAt; }
  get captionAlpha(): number {
    if (!this.showCaption) return 0;
    const t = this.captionTime, T = STAGE03_CAPTION_SECONDS;
    return Math.max(0, Math.min(1, (t - 0.4) / 0.5, (T - t) / 0.7));
  }
  /** Length of the warning on the screen. */
  get warningSeconds(): number { return this.again ? WARNING_AGAIN : WARNING_SECONDS; }

  private go(p: Stage03Phase): void { this.phase = p; this.phaseTime = 0; }
  private point(id: string): { x: number; y: number } {
    const p = this.w.stage.points?.find((q) => q.id === id);
    if (!p) throw new Error(`STAGE 03 has no point "${id}"`);
    return { x: p.x, y: p.y };
  }
  private persist(p: Partial<RouteProgress>): void {
    this.save.routes.stages.stage03 = { ...this.s, time: Math.round(this.played), ...p };
    this.cb.save(this.save);
  }
  private seen(id: string): void { if (!this.s.seen.includes(id)) this.persist({ seen: [...this.s.seen, id] }); }
  private say(text: string, kind: Toast['kind']): void { this.toast = { text, kind, t: 0 }; }

  // ------------------------------------------------------------------ the call outside (명세 6)

  private arrive(): void {
    const w = this.w, call = new PhoneCall(w, this.sounds);
    this.captionAt = Infinity;
    this.go('call');
    this.walkX = this.point('call').x;
    this.dialogue.play([
      { type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: 1.3 },
      { type: 'until', cond: () => this.walkX === null, timeout: 5 },
      { type: 'camera', target: this.point('plant'), seconds: 1.5 },
      { type: 'camera', target: null, seconds: 0.9 },
      { type: 'event', run: () => { this.call = call; } },
      ...call.steps(ENTRY_LINES),
    ], () => {
      this.call = null;
      this.seen(SEEN.call);
      this.go('title');
      this.captionAt = this.time;
      this.sounds.push('title');
      this.dialogue.play([{ type: 'wait', seconds: STAGE03_CAPTION_SECONDS }], () => this.go('play'));
    });
  }

  // ------------------------------------------------------------------ tick

  update(input: InputState, events: readonly WorldEvent[]): InputState {
    const w = this.w, dt = FIXED_DT, was = this.phase;
    this.time += dt;
    this.phaseTime += dt;
    if (this.toast && (this.toast.t += dt) > 2.4) this.toast = null;
    this.dialogue.update(was === 'call' || was === 'scrap' || was === 'escaped' || was === 'boss' || was === 'bossShift' || was === 'finale' || was === 'absorb' ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.view.update(this.dialogue.camera);
    this.call?.update();
    this.boss?.update();
    this.absorbing?.update();
    this.updateBossBar();
    this.observe(events);
    this.updateMusic();
    const out = this.step(input);
    w.scanner.hold = this.phase !== 'play';
    return was === 'play' || this.phase !== 'play' ? out : InputState.EMPTY;
  }

  private step(input: InputState): InputState {
    const ok = input.pressed('jump') || input.pressed('confirm');
    switch (this.phase) {
      case 'play':
        this.triggers();
        return this.cutscene ? InputState.EMPTY : input;
      case 'call': return this.script();
      case 'scrap': return this.against();
      case 'warning':
        if (this.phaseTime >= this.warningSeconds) { this.startRun(); return input; } // from here on her own speed
        return this.against();
      case 'acquire':
        if (this.phaseTime >= ACQUIRE.absorb && this.phaseTime - FIXED_DT < ACQUIRE.absorb) { if (isCoreId(this.acquired)) this.sounds.push('atCore'); else this.sounds.push('atPart'); }
        if (isCoreId(this.acquired) && this.phaseTime >= ACQUIRE.absorb + GAUGE.at && this.phaseTime - FIXED_DT < ACQUIRE.absorb + GAUGE.at) this.sounds.push('atGauge');
        if (ok && this.phaseTime >= ACQUIRE.close) {
          this.sounds.push('confirm');
          if (isCoreId(this.acquired)) this.coreGlow();
          this.acquired = null;
          this.w.player.invuln = Math.max(this.w.player.invuln, Math.round(ACQUIRE.safe / FIXED_DT));
          this.go('play');
        }
        break;
      case 'boss':
        if (this.canSkipBoss && input.pressed('dash')) { this.sounds.push('confirm'); this.dialogue.stop(); this.startFight(true); break; }
        return this.boss!.input();
      case 'bossCard': if (this.phaseTime >= FURNACE_CARD_SECONDS) this.startFight(false); break;
      case 'bossShift': if (this.skip.update(input)) { this.dialogue.stop(); this.endShift(true); } break;
      case 'finale':
        if (this.skip.update(input)) { this.dialogue.stop(); this.endFinale(true); break; }
        return this.boss!.input();
      case 'absorb':
        if (this.skip.update(input)) { this.dialogue.stop(); this.endAbsorb(); break; }
        return this.absorbing!.input();
      case 'absorbCard': if (ok && this.phaseTime >= ABILITY_CARD.close) this.closeAbility(); break;
      case 'clear': if (ok && this.phaseTime >= RESULT_MIN) { this.sounds.push('confirm'); this.phaseTime = -Infinity; this.cb.cleared(); } break;
      case 'scrapClear': if (this.phaseTime >= SCRAP_CLEAR_SECONDS || (ok && this.phaseTime > 1)) this.go('play'); break;
    }
    return InputState.EMPTY;
  }

  /** The new strength runs over her once the card is gone. */
  private coreGlow(): void {
    const fx = this.w.fx, p = this.w.player;
    fx.burst(p.cx, p.cy, 26, '#ff4fa8', 150, 0.9, -160, 2);
    fx.burst(p.cx, p.cy, 14, '#ffd0ea', 90, 1.1, -220, 1);
    fx.ring(p.cx, p.cy, 70, 0.5, '#ff8cc6');
  }

  /** Places that start something by themselves while she is free. */
  private triggers(): void {
    const p = this.w.player, run = this.scrap;
    if (p.dead) return;
    const t = run.spec.trigger;
    if (run.state === 'idle' && p.grounded && p.cx >= t.x && p.cx < t.x + t.w * 3) { if (this.s.seen.includes(SEEN.scrap)) this.warn(true); else this.wakeScene(); return; }
    if (p.cx > this.point('finalGate').x - 90 && !this.s.reachedEnd) this.persist({ reachedEnd: true });
    const room = this.room, inside = p.grounded && p.cx >= this.point('bossSpace').x;
    if (!room.beaten) { if (room.stage === 'open' && inside) this.startBoss(); return; }
    // beaten: whatever of the end has not been seen yet follows, also after she left in the middle of it (명세 26)
    if (!this.s.bossDead) { if (room.contains(p.cx, p.cy) && (inside || room.t < 90)) this.startScene('defeat'); return; }
    if (!this.save.absorb.events.includes('flame')) { if (inside) this.startAbsorb(); return; }
    if (this.save.absorb.notice.includes('flame')) { this.showAbility('flame'); return; }
    this.showClear();
  }

  // ------------------------------------------------------------------ FURNACE (최종보스 명세 12–24)

  /** Her way in is shown from the second time on: C leaves it out. */
  get canSkipBoss(): boolean { return this.phase === 'boss' && this.s.bossSeen; }
  private quiet(): void { if (this.bgm) this.sounds.push('bgmFade'); this.bgm = ''; }
  private cutBox = (): void => { Object.assign(this.dialogue.view, { box: 0, portrait: 0, text: '', shown: 0, waiting: false }); };
  private release(): void { this.dialogue.camera = null; }

  private scene(kind: FurnaceSceneKind): Stage03Boss {
    const b = (this.boss = new Stage03Boss(this.w, this.room, this.sounds, kind));
    b.cutBox = this.cutBox;
    this.skip.start();
    return b;
  }

  private startBoss(): void {
    this.quiet();
    const b = this.scene('entrance');
    this.go('boss');
    this.dialogue.camera = b.view;
    this.dialogue.play(b.steps(), () => {
      this.persist({ bossSeen: true });
      this.go('bossCard');
      this.sounds.push('furnaceCard');
      this.w.camera.shake(5 * this.w.tuning.shakeScale, 24);
    });
  }

  /** Everything is as it has to be, whether the scene was watched or left out; then the controls are hers. */
  private startFight(skipped: boolean): void {
    const w = this.w;
    this.boss!.end(skipped);
    this.boss = null;
    this.cutBox();
    this.dialogue.camera = null;
    this.view.cut(null);
    w.cameraFocus = null;
    w.player.sceneSafe = false;
    w.player.invuln = 0;
    this.room.startFight();
    this.banner = { ...FURNACE_PHASES[0], t: 0 };
    this.go('play');
  }

  /** Called by the room in the tick her running pattern is over. */
  private startShift(): void {
    const b = this.scene('shift');
    this.quiet();
    this.go('bossShift');
    this.dialogue.camera = b.view;
    this.dialogue.play(b.steps(), () => this.endShift(false));
  }
  private endShift(skipped: boolean): void {
    this.boss!.end(skipped);
    this.boss = null;
    this.cutBox();
    this.dialogue.camera = null;
    this.view.cut(null);
    this.w.cameraFocus = null;
    this.room.overheat();
    this.sounds.push('furnaceCard');
    this.banner = { ...FURNACE_PHASES[1], t: 0 };
    this.go('play');
  }

  private startScene(kind: 'defeat'): void {
    const b = this.scene(kind);
    this.quiet();
    this.go('finale');
    this.dialogue.camera = this.room.spec.view;
    this.dialogue.play(b.steps(), () => this.endFinale(false));
  }
  private endFinale(skipped: boolean): void {
    this.boss!.end(skipped);
    this.boss = null;
    this.cutBox();
    this.room.finish();
    this.persist({ bossDead: true });
    if (!this.save.absorb.events.includes('flame')) { this.startAbsorb(); return; }
    this.release();
    this.w.player.sceneSafe = false;
    this.go('play'); // her AT is Widow's already: `triggers` goes on
  }

  private startAbsorb(): void {
    const e = this.room.boss!;
    const a = (this.absorbing = new AbsorbScene(this.w, 'flame', { x: e.cx, floor: this.room.floor }, this.sounds, () => this.absorbed('flame')));
    this.quiet();
    this.skip.start();
    this.go('absorb');
    this.dialogue.play(a.steps(), () => this.endAbsorb());
  }
  /** Hers from this tick, and saved: whatever happens next, it is never given twice. The card is still owed (`notice`). */
  private absorbed(id: AttrId): void {
    this.save.absorb = absorb(this.save.absorb, id, true);
    this.w.special.load(this.save.absorb);
    this.persist({});
  }
  private endAbsorb(): void {
    this.absorbing?.end();
    this.absorbing = null;
    this.cutBox();
    this.release();
    this.showAbility('flame');
  }
  private showAbility(id: AttrId): void { this.abilityCard = id; this.sounds.push('absorbCard'); this.go('absorbCard'); }
  private closeAbility(): void {
    const id = this.abilityCard!;
    this.sounds.push('confirm');
    this.abilityCard = null;
    this.save.absorb = { ...this.save.absorb, notice: this.save.absorb.notice.filter((n) => n !== id) };
    this.persist({});
    this.go('play');
  }

  /** STAGE 03 is over: counted once, and saved before the screen shows. */
  private showClear(): void {
    clearRoute(this.save, 'stage03');
    this.result = { boss: this.s.bossDefeated, mid: this.s.midBoss, flame: this.save.absorb.owned.includes('flame'), time: Math.round(this.played) };
    this.persist({ active: false });
    this.sounds.push('bgmStop', 'ambienceStop', 'stageClear');
    this.bgm = this.ambience = '';
    this.go('clear');
  }
  /** What the result screen says. */
  result: { boss: boolean; mid: boolean; flame: boolean; time: number } | null = null;

  private updateBossBar(): void {
    const room = this.room, e = room.boss, dt = FIXED_DT;
    if (this.banner && (room.stage === 'open' || (this.banner.t += dt) > PHASE_CARD_SECONDS)) this.banner = null;
    if (!e || room.stage === 'open' || room.stage === 'calm') {
      if (this.bossBar && (room.stage === 'open' || (this.bossBar.alpha -= dt * 2.5) <= 0)) this.bossBar = null;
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
    b.phase = room.stage === 'overheat' ? 2 : 1;
    b.nameEn = FURNACE_PHASES[b.phase - 1].name;
  }

  // ------------------------------------------------------------------ SCRAP CRUSHER (명세 10)

  private lines(l: readonly ScrapLine[], a: number, b: number): SequenceStep[] {
    return [...l.slice(a, b).map(([who, text]): SequenceStep => ({ type: 'line', line: lineFromData(who === 'broadcast' ? { speaker: who, name: BROADCAST, text } : { speaker: who, text }) })), { type: 'close' }];
  }

  private still(): void { this.w.combat.cancel(); this.w.thread.abort('state'); this.w.player.vel.set(0, 0); }

  private wakeScene(): void {
    const door = this.point('scrapDoor'), saws = this.point('scrapSaws'), up = (p: { x: number; y: number }) => ({ x: p.x, y: p.y - 90 });
    this.still();
    this.go('scrap');
    this.dialogue.play([
      { type: 'event', run: () => { this.scrap.wake(); this.sounds.push('scrapSlam', 'scrapAlarm'); this.w.camera.shake(4 * this.w.tuning.shakeScale, 16); this.w.player.facing = -1; } },
      { type: 'camera', target: up(door), seconds: 1.3 },
      ...this.lines(SCRAP_LINES, 0, 2),
      { type: 'event', run: () => { this.scrap.wake(WAKE_BELT); this.sounds.push('scrapStart'); this.w.camera.shake(2 * this.w.tuning.shakeScale, 40); } },
      { type: 'camera', target: up(saws), seconds: 2.1 },
      { type: 'camera', target: null, seconds: 0.8 },
      ...this.lines(SCRAP_LINES, 2, 4),
      { type: 'event', run: () => { this.scrap.wake(WAKE_BELT * 2); this.sounds.push('scrapAlarm'); } },
      { type: 'wait', seconds: 0.5 },
    ], () => { this.seen(SEEN.scrap); this.warn(false); });
  }

  /** The card; a retry only gets a short one. */
  private warn(again: boolean): void {
    this.still();
    this.again = again;
    this.scrap.wake(again ? WAKE_BELT : WAKE_BELT * 2);
    this.sounds.push('scrapWarning');
    this.go('warning');
  }

  private startRun(): void {
    const w = this.w, p = w.player;
    this.dialogue.camera = null;
    this.view.cut(null);
    w.cameraFocus = null;
    p.scriptSpeedMul = 1; p.scriptSlowWalk = false; p.facing = 1;
    this.scrap.begin();
    this.go('play');
  }

  /** On the moving belt: she walks against it and stays where she is. */
  private against(): InputState {
    const p = this.w.player, b = this.scrap.belt;
    if (b <= 0 || !p.grounded) { p.scriptSpeedMul = 1; return InputState.EMPTY; }
    const off = (this.scrap.spec.start - p.cx) / 200;
    p.scriptSpeedMul = Math.max(0.05, b + Math.max(-0.1, Math.min(0.1, off)));
    p.scriptSlowWalk = b < 0.3;
    return InputState.of({ held: ['right'] });
  }

  /** She is through (명세 10.9): kept at once, with the checkpoint behind the bulkhead. */
  private escaped(): void {
    const w = this.w;
    this.still();
    w.player.sceneSafe = true;
    w.gimmicks.useCheckpoint('furnace');
    this.persist({ midBoss: true, beacon: 'furnace', beacons: [...new Set([...this.s.beacons, 'furnace'])] });
    w.enemyMgr.dropPassed(w.gimmicks.activated);
    this.go('escaped');
    this.dialogue.play([
      { type: 'until', cond: () => w.player.grounded && this.scrap.gate >= 1, timeout: 3 },
      { type: 'event', run: () => { w.player.facing = -1; } },
      { type: 'wait', seconds: 0.9 },
      ...this.lines(ESCAPED_LINES, 0, 3),
      { type: 'wait', seconds: 0.2 },
    ], () => { w.player.sceneSafe = false; w.player.facing = 1; this.sounds.push('stageClear'); this.go('scrapClear'); });
  }

  // ------------------------------------------------------------------ what happened, save

  private observe(events: readonly WorldEvent[]): void {
    const w = this.w, p = w.player, add = (list: string[], id: string) => [...new Set([...list, id])];
    for (const e of events) {
      if (e.type === 'checkpoint') {
        this.save.absorb = { ...this.save.absorb, gauge: { ...w.special.checkpoint } }; // what she starts again with here
        this.persist({ beacon: e.id, beacons: add(this.s.beacons, e.id) });
        if (e.first) this.say('체크포인트', 'checkpoint');
      } else if (e.type === 'object') this.persist({ objects: add(this.s.objects, e.id) });
      else if (e.type === 'lever') this.persist({ levers: add(this.s.levers, e.id) });
      else if (e.type === 'atItem') {
        if (!acquire(this.save.atParts, e.id)) continue;
        this.cb.save(this.save);
        if (this.phase !== 'play' || p.dead) continue;
        this.acquired = e.id;
        this.go('acquire');
      } else if (e.type === 'scrap' && e.kind === 'clear') this.escaped();
    }
    if (w.zone.id !== this.s.zone) this.persist({ zone: w.zone.id });
  }

  private updateMusic(): void {
    if (this.phase === 'clear') return;
    const z = this.w.zone, st = this.scrap.state, fight = this.bossMusic();
    const bgm = fight !== null ? fight : this.phase === 'call' || this.phase === 'escaped' ? '' : st === 'run' || this.phase === 'warning' ? 'bgmCrusher' : st === 'ready' ? '' : z.bgm ?? '', ambience = z.ambience ?? '';
    if (bgm !== this.bgm) { this.bgm = bgm; this.sounds.push(bgm || 'bgmStop'); }
    if (ambience !== this.ambience) { this.ambience = ambience; this.sounds.push('ambienceStop'); if (ambience) this.sounds.push(ambience); }
  }

  /** Music of her room; null: not its business. */
  private bossMusic(): string | null {
    const p = this.w.player, room = this.room, q = this.phase;
    if (q === 'boss' || q === 'bossCard' || q === 'bossShift' || q === 'finale' || q === 'absorb' || q === 'absorbCard') return '';
    if (!room.contains(p.cx, p.cy)) return null;
    return room.stage === 'fight' ? 'bgmIgnition' : room.stage === 'overheat' ? 'bgmOverheat' : room.stage === 'open' ? null : '';
  }

  /** Her own steps while a scene runs: to `walkX`. */
  private script(): InputState {
    const p = this.w.player;
    if (this.walkX === null || !p.grounded) return InputState.EMPTY;
    const dx = this.walkX - p.cx, there = Math.abs(dx) < 2;
    if (there) this.walkX = null;
    p.scriptSpeedMul = there ? 1 : 0.22;
    p.scriptSlowWalk = !there;
    return there ? InputState.EMPTY : InputState.of({ held: [dx > 0 ? 'right' : 'left'] });
  }

  // ------------------------------------------------------------------ development

  devGoTo(id: string): void {
    const w = this.w;
    if (this.phase !== 'play' || !w.gimmicks.checkpoints.some((c) => c.id === id)) return;
    w.gimmicks.useCheckpoint(id);
    w.respawn();
  }
}
