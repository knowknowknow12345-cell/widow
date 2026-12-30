import { absorb, type AttrId } from '../config/AtAbilities';
import { AbsorbScene } from './AbsorbScene';
import { ABILITY_CARD } from './AbsorbText';
import { acquire, hasItem, isCoreId, type AtItemId } from '../config/AtParts';
import { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { ScrapRun } from '../gimmicks/ScrapRun';
import { ACQUIRE, GAUGE } from './AcquireText';
import { CutsceneCamera } from './CutsceneCamera';
import { DialogueRunner, type SequenceStep } from './Dialogue';
import { PhoneCall } from './PhoneCall';
import type { RaidSave } from './RaidSave';
import type { RouteProgress } from './Routes';
import { lineFromData } from './Speakers';
import type { Toast } from './Stage01Director';
import { BROADCAST, ENTRY_LINES, ESCAPED_LINES, FINAL_GATE_NOTE, SCRAP_LINES, type ScrapLine } from './Stage03Text';

export interface Stage03Callbacks { save(data: RaidSave): void }

/**
 * enter: fade in · call: the informant, outside (first time only) · title: the place name · play: free ·
 * acquire: an AT part or core is taken in, then its card ·
 * scrap: the disposal line wakes · warning: its card, then it is on her · escaped: she is out · scrapClear: that card.
 */
export type Stage03Phase = 'enter' | 'call' | 'title' | 'play' | 'acquire' | 'scrap' | 'warning' | 'escaped' | 'scrapClear';

export const STAGE03_CAPTION_SECONDS = 4.2;
/** The warning, in full and when she tries again (seconds). */
export const WARNING_SECONDS = 2.6;
export const WARNING_AGAIN = 1.25;
export const SCRAP_CLEAR_SECONDS = 3.2;
/** Belt under her while the scene runs (share of her running speed): she walks against it and stays where she is. */
const WAKE_BELT = 0.18;

/** Scenes in `RouteProgress.seen`. */
const SEEN = { call: 'call', scrap: 'scrap' } as const;

/**
 * STAGE 03 (중공업 제련 시설) story layer. DOM-free: the call outside (명세 6), the disposal line's two scenes and its
 * retries (10), what she finds, the save (18). There is no final boss yet: she can reach the last gate, which is
 * written down (`reachedEnd`) and clears nothing.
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
  /** The warning on the screen is the short one. */
  again = false;
  private captionAt = 0;
  private readonly view: CutsceneCamera;
  private walkX: number | null = null;
  private bgm = '';
  private ambience = '';

  /** `openGate` (development): the last gate stands open. */
  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: Stage03Callbacks, openGate = false) {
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
    if (openGate) w.gimmicks.setDoor('bossGate', true);
    w.respawn();
    w.zone = w.zoneAt(w.player.cx, w.player.cy) ?? w.zone;
    this.persist({ active: true, entered: true });
    this.dialogue.setFade(1);
    if (s.beacon === null && !s.seen.includes(SEEN.call)) { this.arrive(); return; }
    this.dialogue.play([{ type: 'wait', seconds: 0.4 }, { type: 'fade', to: 0, seconds: this.showCaption ? 1.4 : 0.7 }], () => this.go('play'));
  }

  get s(): RouteProgress { return this.save.routes.stages.stage03; }
  get scrap(): ScrapRun { return this.w.gimmicks.scrap!; }
  /** She is not in control: the HUD steps aside. */
  get cutscene(): boolean { return this.phase !== 'play'; }
  get holdsWorld(): boolean { return this.phase === 'acquire'; }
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
    this.save.routes.stages.stage03 = { ...this.s, ...p };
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
    this.dialogue.update(was === 'call' || was === 'scrap' || was === 'escaped' ? input : InputState.EMPTY);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.view.update(this.dialogue.camera);
    this.call?.update();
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
    const near = p.cx > this.point('finalGate').x - (this.atGate ? 90 : 40);
    if (near && !this.atGate && !this.w.gimmicks.doors.get('bossGate')?.open) this.say(FINAL_GATE_NOTE, 'warn');
    this.atGate = near;
  }
  private atGate = false;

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
    const z = this.w.zone, st = this.scrap.state;
    const bgm = this.phase === 'call' || this.phase === 'escaped' ? '' : st === 'run' || this.phase === 'warning' ? 'bgmCrusher' : st === 'ready' ? '' : z.bgm ?? '', ambience = z.ambience ?? '';
    if (bgm !== this.bgm) { this.bgm = bgm; this.sounds.push(bgm || 'bgmStop'); }
    if (ambience !== this.ambience) { this.ambience = ambience; this.sounds.push('ambienceStop'); if (ambience) this.sounds.push(ambience); }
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
