import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { WorldEvent } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { atBossState, bootAtBoss, haltAtBoss, resetAtBoss, setAtArena, startAtFight } from '../enemies/AtBossAI';
import { L_TILE } from '../stages/LabStage';
import { S1 } from '../stages/SeungsaStage';
import type { DialogueLine, SequenceStep } from './Dialogue';
import type { RaidDirector } from './RaidDirector';
import {
  BROADCAST_LINES, ENDING_LINES, INTERROGATION, SEARCH_CATEGORIES, TERMINALS, WIDOW_BOSS_LINE, type TerminalDoc,
} from './Stage01Text';

/**
 * STAGE 01 (승사전자) story layer, owned by RaidDirector and ticked in its play phase. DOM-free:
 * renderers read `toast`, `bossBar`, `prompt`, `doc`, `clear`, `lights`, `hangarAlarm`.
 *
 * Every event is guarded by a save flag that only goes forward (boss, chief, terminals, clear), so a
 * continue never replays one, and every scripted sequence ends by handing control back.
 */

const T = (t: number) => t * L_TILE;

/** Zones of STAGE 01 in route order (appended to the lab's zone order). */
export const STAGE01_ZONES = ['office', 'production', 'warehouse', 'power', 'research', 'hangar', 'executive', 'dataroom'] as const;

const WIDOW = { speakerId: 'widow', speakerName: '위도우', portraitId: 'widow', expressionId: 'neutral' } as const;
const widow = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ ...WIDOW, text, ...extra });
const broadcast = (text: string): DialogueLine => ({ speakerId: 'broadcast', speakerName: '시설 방송', portraitId: '', text, soundEffect: 'broadcast', autoAdvance: 0.9 });
const chief = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ speakerId: 'chief', speakerName: '최고 책임자', portraitId: '', text, ...extra });

export const BOSS_NAME = 'AT 구동 방어 시스템';
export const BOSS_NAME_EN = 'AT-POWERED DEFENSE SYSTEM';

/** Terminal reading: auth → progress → granted → document / search (명세 44–46). */
export const DOC_TIMING = { auth: 0.6, progress: 1.1, granted: 0.55, typing: 0.8, category: 0.55 } as const;

export type BossFlow = 'idle' | 'intro' | 'fight' | 'defeat' | 'done';
export type DocStep = 'auth' | 'progress' | 'granted' | 'doc' | 'search' | 'review';

export interface Toast { text: string; kind: 'checkpoint' | 'warn' | 'clear'; t: number }
export interface BossBarView { name: string; nameEn: string; hp: number; trail: number; phase: 1 | 2; alpha: number; flash: number }
export interface DocView {
  terminal: TerminalDoc | null;
  step: DocStep;
  t: number;
  /** Terminal 4: categories searched so far (each "일치하는 자료 없음"). */
  searched: number;
  /** The document can be closed (Enter / Z). */
  closable: boolean;
}
export interface ClearView { t: number; canLeave: boolean }

/** The executive is held this far off the floor by his collar (px, visual only). */
export const CHIEF_LIFT = 9;

export class Stage01Director {
  boss: BossFlow = 'idle';
  toast: Toast | null = null;
  bossBar: BossBarView | null = null;
  /** "[Enter] 조사" near a terminal. */
  prompt: { x: number; y: number; read: boolean } | null = null;
  doc: DocView | null = null;
  clear: ClearView | null = null;
  lights: 'normal' | 'emergency' | 'dim' = 'emergency';
  hangarAlarm = 0;
  /** Story sequence running (input blocked even between dialogue lines). */
  locked = false;
  /** The interrogation / ending played (tests). */
  interrogated = false;
  endingStarted = false;
  /** Boss attempts (tests). */
  bossTries = 0;
  private music = '';
  private lastDeaths = 0;
  private alarmTarget = 0;
  private defeatT = -1;
  private chiefTarget: number | null = null;
  /** Widow's hand on the executive's collar (her own arm, `player.scriptUpper`): clip and ticks in it. */
  private grab: { clip: 'grabCollar' | 'grabSnap'; ticks: number } | null = null;
  private readonly terminalsRead = new Set<string>();
  private lastZone = '';

  constructor(private r: RaidDirector) {
    const w = r.w;
    this.lastDeaths = w.deaths;
    const b = this.bossEnemy;
    if (b) { setAtArena(b, T(S1.hangar.x0 + 1), T(S1.hangar.x1 - 1)); resetAtBoss(b); }
  }

  get s() { return this.r.save.stage01; }
  get bossEnemy(): Enemy | undefined { return this.r.w.enemies.find((e) => e.def.kind === 'atBoss'); }
  get chiefEnemy(): Enemy | undefined { return this.r.w.enemies.find((e) => e.def.kind === 'chief'); }
  /** Input blocked by this layer. */
  get blocking(): boolean { return this.locked || !!this.doc || !!this.clear; }

  // ------------------------------------------------------------------ resume (명세 21, 22)

  /** Continue: restore checkpoints, cleared zones, the wreck, the chief, the data room. Returns true when placed at a beacon. */
  restore(): boolean {
    const w = this.r.w, g = w.gimmicks, s = this.s;
    g.restore(s.beacons, s.clearedZones);
    for (const id of s.terminals) this.terminalsRead.add(id);
    if (s.bossDefeated) this.applyBossWreck();
    if (s.chiefDead) this.applyChiefDead();
    if (s.beacon && g.useCheckpoint(s.beacon)) {
      const cp = w.checkpoint;
      const zone = w.stage.zones.find((zz) => cp.x >= zz.x0 && cp.x < zz.x1);
      if (zone) w.zone = zone;
      w.respawn();
      this.lastDeaths = w.deaths;
      return true;
    }
    return false;
  }

  /** Called once the resume fade started: a quit during the ending plays it again from the last terminal. */
  afterResume(): void {
    if (this.s.stageClear) this.showClear(); // cleared before: straight to the clear screen (then the next stage)
    else if (this.s.investigationDone) this.startEnding();
  }

  private applyBossWreck(): void {
    const b = this.bossEnemy, g = this.r.w.gimmicks;
    this.boss = 'done';
    if (b) { haltAtBoss(b); b.hp = 0; b.incapacitate(); b.downTimer = 100000; b.noContact = true; b.hurtbox.active = false; }
    g.setDoor('hangarR', true);
    g.unlockCheckpoint('postBoss');
    const d = g.door('hangarR'); if (d) d.k = 1;
    this.hangarAlarm = this.alarmTarget = 0;
    this.lights = 'dim';
  }

  private applyChiefDead(): void {
    const c = this.chiefEnemy, g = this.r.w.gimmicks;
    this.interrogated = true;
    if (c) {
      const corner = this.r.point('chiefCorner');
      c.box.x = corner.x - c.box.w / 2 - 10;
      c.hp = 0; c.incapacitate(); c.downTimer = 100000; c.scriptPose = 'dead'; c.scriptPoseTime = 999;
    }
    g.setDoor('dataDoor', true);
    const d = g.door('dataDoor'); if (d) d.k = 1;
  }

  // ------------------------------------------------------------------ tick

  /** Returns false when gameplay input must be blocked this tick. */
  update(input: InputState, events: readonly WorldEvent[]): boolean {
    const w = this.r.w, p = w.player, dt = FIXED_DT;
    // toasts / bar / alarm
    if (this.toast) { this.toast.t += dt; if (this.toast.t > 2.4) this.toast = null; }
    this.hangarAlarm += Math.sign(this.alarmTarget - this.hangarAlarm) * Math.min(Math.abs(this.alarmTarget - this.hangarAlarm), dt * 1.5);
    const chiefE = this.chiefEnemy;
    if (chiefE) chiefE.scriptPoseTime++;
    this.updateChiefMove();
    this.updateGrab();

    for (const e of events) {
      if (e.type === 'checkpoint') this.onCheckpoint(e.id);
      else if (e.type === 'zoneLock') this.showToast('경고: 보안 구역 봉쇄', 'warn');
      else if (e.type === 'zoneClear') {
        this.showToast('봉쇄 해제', 'clear');
        if (!this.s.clearedZones.includes(e.id)) { this.s.clearedZones.push(e.id); this.r.persist(); }
      } else if (e.type === 'bossPhase' && this.bossBar) { this.bossBar.phase = 2; this.bossBar.flash = 1; }
    }

    const z = w.zone.id;
    if (z !== this.lastZone) {
      this.lastZone = z;
      if ((STAGE01_ZONES as readonly string[]).includes(z)) {
        if (this.s.zone !== z) { this.s.zone = z; if (z === 'office') this.s.tutorialDone = true; this.r.persist(); }
      }
    }
    this.updateMusic();
    this.updateBoss();

    if (this.clear) { this.updateClear(input); return false; }
    if (this.doc) { this.updateDoc(input); return false; }
    if (this.r.dialogue.blocking || this.locked) return false;

    // triggers (player control only)
    if (!p.dead) {
      if (this.boss === 'idle' && !this.s.bossDefeated && p.cx > this.r.point('bossArenaIn').x && p.cx < T(S1.hangar.x1)) this.startBossIntro();
      else if (this.s.bossDefeated && !this.s.chiefDead && !this.interrogated && p.cx > T(S1.executive.x0 + 3)) this.startInterrogation();
    }
    this.updateTerminals(input);
    return !this.doc;
  }

  private showToast(text: string, kind: Toast['kind']): void { this.toast = { text, kind, t: 0 }; }

  private onCheckpoint(id: string): void {
    const s = this.s;
    this.showToast('체크포인트', 'checkpoint');
    if (s.beacon === id && s.beacons.includes(id)) return;
    s.beacon = id;
    if (!s.beacons.includes(id)) s.beacons.push(id);
    this.r.persist();
  }

  /** Zone music (명세 48): no combat music in the interrogation / investigation. */
  private updateMusic(): void {
    const w = this.r.w, z = w.zone.id, s = this.s;
    let want: string;
    if (this.clear) want = 'none';
    else if (this.boss === 'intro' || this.boss === 'fight') want = this.boss === 'fight' ? 'bgmBoss' : 'none';
    else if (this.boss === 'defeat') want = 'none';
    else if (z === 'office' || z === 'warehouse') want = 'bgmStage';
    else if (z === 'production') want = 'bgmProduction';
    else if (z === 'power' || z === 'research') want = 'bgmPower';
    else if (z === 'hangar') want = s.bossDefeated ? 'hum' : 'bgmPower';
    else if (z === 'executive' || z === 'dataroom') want = 'hum';
    else want = 'bgmStart';
    if (want === this.music) return;
    const prev = this.music;
    this.music = want;
    if (want === 'none') { this.r.sounds.push('bgmStop'); if (prev === 'hum') this.r.sounds.push('serverHumStop'); }
    else if (want === 'hum') this.r.sounds.push('bgmStop', 'serverHum');
    else { if (prev === 'hum') this.r.sounds.push('serverHumStop'); this.r.sounds.push(want); }
  }

  /** RaidDirector started a music track itself (title / resume). */
  noteMusic(id: string): void { this.music = id; }

  // ------------------------------------------------------------------ boss (명세 29–36)

  private startBossIntro(): void {
    const w = this.r.w, b = this.bossEnemy;
    if (!b) return;
    const retry = this.bossTries > 0;
    this.bossTries++;
    this.boss = 'intro';
    this.locked = true;
    setAtArena(b, T(S1.hangar.x0 + 1), T(S1.hangar.x1 - 1));
    const view = this.r.point('bossView');
    const steps: SequenceStep[] = [
      { type: 'event', run: () => { w.gimmicks.setDoor('hangarL', false); this.alarmTarget = 1; this.r.sounds.push('zoneLock'); } },
      { type: 'wait', seconds: 0.5 },
      { type: 'camera', target: { ...view }, seconds: retry ? 0.4 : 0.9 },
      { type: 'event', run: () => { bootAtBoss(b); this.r.sounds.push('bossBoot'); } },
      { type: 'until', cond: () => atBossState(b).mode === 'ready', timeout: 5 },
      { type: 'wait', seconds: 0.35 },
    ];
    if (!retry) {
      for (const text of BROADCAST_LINES) steps.push({ type: 'line', line: broadcast(text) });
      steps.push({ type: 'close' }, { type: 'camera', target: null, seconds: 0.6 }, { type: 'line', line: widow(WIDOW_BOSS_LINE) }, { type: 'close' });
    } else steps.push({ type: 'camera', target: null, seconds: 0.4 });
    steps.push({ type: 'event', run: () => this.beginFight() });
    this.r.dialogue.play(steps, () => { this.locked = false; });
  }

  private beginFight(): void {
    const b = this.bossEnemy;
    if (!b) return;
    this.boss = 'fight';
    this.bossBar = { name: BOSS_NAME, nameEn: BOSS_NAME_EN, hp: 1, trail: 1, phase: 1, alpha: 0, flash: 0 };
    startAtFight(b);
  }

  private updateBoss(): void {
    const w = this.r.w, b = this.bossEnemy, dt = FIXED_DT;
    const bar = this.bossBar;
    if (bar && b) {
      const hp = Math.max(0, b.hp) / b.def.hp;
      bar.hp = hp;
      bar.trail = bar.trail > hp ? Math.max(hp, bar.trail - dt * 0.35) : hp;
      bar.flash = Math.max(0, bar.flash - dt * 2);
      bar.alpha = this.boss === 'fight' ? Math.min(1, bar.alpha + dt * 3) : Math.max(0, bar.alpha - dt * 1.5);
      if (bar.alpha <= 0 && this.boss !== 'fight') this.bossBar = null;
    }
    // fight camera: the arena floor framed, following the player only sideways (명세 34)
    if (b && (this.boss === 'fight' || this.boss === 'defeat') && !this.r.dialogue.camera) {
      const x0 = T(S1.hangar.x0), x1 = T(S1.hangar.x1), half = w.camera.viewW / 2;
      const x = Math.max(x0 + half, Math.min(x1 - half, this.boss === 'defeat' ? b.cx : w.player.cx));
      w.cameraFocus = { x, y: atBossState(b).floorY - 150 };
    }
    // death during the intro / fight: back to the checkpoint before the boss, the robot goes dormant
    if (w.deaths !== this.lastDeaths) {
      this.lastDeaths = w.deaths;
      if (b && (this.boss === 'fight' || this.boss === 'intro')) this.resetBossFight(b);
    }
    if (b && this.boss === 'fight' && b.down) this.startDefeat(b);
    if (this.boss === 'defeat' && this.defeatT >= 0 && b) {
      this.defeatT += dt;
      // sparks and small explosions over the body until it collapses
      const k = Math.floor(this.defeatT / 0.22);
      if (this.defeatT < 1.9 && Math.floor((this.defeatT - dt) / 0.22) !== k) {
        const ex = b.cx + (Math.random() - 0.5) * b.box.w, ey = b.box.y + Math.random() * b.box.h * 0.8;
        w.fx.burst(ex, ey, 10, k % 2 ? '#ffe27a' : '#ff7a3a', 160, 0.45, 300, 2);
        w.fx.ring(ex, ey, 18 + (k % 3) * 6, 0.3, '#ffd0a0');
        this.r.sounds.push(k % 2 ? 'bossShock' : 'bossBoom');
      }
    }
  }

  private resetBossFight(b: Enemy): void {
    const w = this.r.w;
    this.r.dialogue.play([], undefined, false);
    this.locked = false;
    b.reset(w.tuning.enemySizeScale);
    resetAtBoss(b);
    setAtArena(b, T(S1.hangar.x0 + 1), T(S1.hangar.x1 - 1));
    this.boss = 'idle';
    this.bossBar = null;
    this.alarmTarget = 0;
    w.gimmicks.setDoor('hangarL', true);
    w.cameraFocus = null;
  }

  private startDefeat(b: Enemy): void {
    const w = this.r.w;
    this.boss = 'defeat';
    this.locked = true;
    this.defeatT = 0;
    haltAtBoss(b);
    w.combatSys.clear(); // every projectile goes away (명세 36)
    w.hazards = [];
    w.time.hitstopFrames = 18;
    w.camera.shake(4 * w.tuning.shakeScale, 30);
    this.r.sounds.push('bossOverload', 'bgmStop');
    this.music = 'none';
    const steps: SequenceStep[] = [
      { type: 'wait', seconds: 2.0 },
      { type: 'event', run: () => { this.r.sounds.push('bossDestroy'); w.camera.shake(6 * w.tuning.shakeScale, 40); w.fx.burst(b.cx, b.box.y + b.box.h * 0.4, 40, '#ffb070', 240, 0.8, 300, 3); } },
      { type: 'wait', seconds: 1.0 },
      { type: 'event', run: () => { this.alarmTarget = 0; this.hangarAlarm = 0.4; this.lights = 'dim'; this.r.sounds.push('bossPowerDown'); } },
      { type: 'wait', seconds: 1.0 },
      { type: 'event', run: () => this.finishDefeat() },
    ];
    this.r.dialogue.play(steps, () => { this.locked = false; });
  }

  private finishDefeat(): void {
    const w = this.r.w, g = w.gimmicks, s = this.s;
    this.boss = 'done';
    this.defeatT = -1;
    g.setDoor('hangarR', true);
    g.unlockCheckpoint('postBoss');
    g.useCheckpoint('postBoss');
    s.bossDefeated = true;
    s.beacon = 'postBoss';
    if (!s.beacons.includes('postBoss')) s.beacons.push('postBoss');
    this.r.persist();
    w.cameraFocus = null;
    this.showToast('체크포인트', 'checkpoint');
    this.r.sounds.push('checkpoint');
  }

  // ------------------------------------------------------------------ interrogation (명세 38–41)

  private updateChiefMove(): void {
    const c = this.chiefEnemy;
    if (!c || this.chiefTarget === null) return;
    const dx = this.chiefTarget - c.cx;
    if (Math.abs(dx) < 1) { this.chiefTarget = null; c.scriptPose = 'cornered'; c.scriptPoseTime = 0; return; }
    this.r.w.collision.moveX(c.box, Math.sign(dx) * Math.min(Math.abs(dx), 55 * FIXED_DT));
  }

  /**
   * The collar grab is drawn with Widow's own arm: an upper-body overlay clip whose near hand is placed
   * by IK on the executive's collar (it follows him while he is lifted and when the head drops).
   */
  private updateGrab(): void {
    const p = this.r.w.player, c = this.chiefEnemy;
    // held: hoisted a little off the floor, slowing as the arm locks; let go: he drops back at once
    if (c) c.scriptLift = this.grab && !p.dead ? c.scriptLift + (CHIEF_LIFT - c.scriptLift) * 0.14 : Math.max(0, c.scriptLift - 2.5);
    if (!this.grab || !c || p.dead) { if (p.scriptUpper?.clip.startsWith('grab')) p.scriptUpper = null; return; }
    const g = this.grab, dur = g.clip === 'grabSnap' ? 0.45 : 0.4;
    g.ticks++;
    const t = Math.min(1, g.ticks / (dur * 60));
    // collar: just under the chin on the side facing her (chief art units × ENEMY_SCALE, lifted 2 units)
    const twist = g.clip === 'grabSnap' ? Math.sin(Math.min(1, t / 0.3) * Math.PI) * 3 : 0;
    p.scriptUpper = { clip: g.clip, t, ik: { x: c.cx + c.facing * 9, y: c.feetY - 66 - twist - c.scriptLift }, ikArm: 'near' };
  }

  private startInterrogation(): void {
    const w = this.r.w, c = this.chiefEnemy, p = w.player;
    if (!c) { this.s.chiefDead = true; this.r.persist(); return; }
    this.interrogated = true;
    this.locked = true;
    this.r.sounds.push('bgmStop');
    const corner = this.r.point('chiefCorner');
    const pose = (id: string) => ({ type: 'event' as const, run: () => { c.scriptPose = id; c.scriptPoseTime = 0; } });
    const mid = () => ({ x: (p.cx + c.cx) / 2, y: c.box.y + c.box.h - 70 });
    const steps: SequenceStep[] = [
      { type: 'event', run: () => { c.facing = -1; c.scriptPose = 'backAway'; c.scriptPoseTime = 0; this.chiefTarget = corner.x - 10; } },
      { type: 'event', run: () => { this.r.dialogue.camera = mid(); } },
      { type: 'wait', seconds: 0.5 },
      // Widow walks in slowly, never running (명세 39)
      { type: 'event', run: () => this.walkTo(() => c.cx - 30, 0.28, true) },
      { type: 'until', cond: () => !this.r.scriptFn && this.chiefTarget === null, timeout: 9 },
      { type: 'event', run: () => { p.facing = 1; c.facing = -1; this.r.sounds.push('grab'); this.grab = { clip: 'grabCollar', ticks: 0 }; } },
      pose('grabbed'),
      { type: 'event', run: () => { this.r.dialogue.camera = mid(); } },
      { type: 'wait', seconds: 0.5 },
      { type: 'line', line: widow(INTERROGATION.widow) },
      { type: 'line', line: chief(INTERROGATION.chief1) },
      { type: 'line', line: chief(INTERROGATION.chief2, { autoAdvance: 0.35 }) },
      { type: 'close' },
      // the neck (명세 40): short motion, the head drops, a sound, limp, falls — no gore
      pose('snap'),
      { type: 'event', run: () => { this.r.sounds.push('neckSnap'); w.camera.shake(1.5, 6); this.grab = { clip: 'grabSnap', ticks: 0 }; } },
      { type: 'wait', seconds: 0.45 },
      pose('limp'),
      { type: 'wait', seconds: 0.55 },
      // she lets go: the limp body drops
      { type: 'event', run: () => { this.grab = null; } },
      pose('fall'),
      { type: 'wait', seconds: 0.45 },
      { type: 'event', run: () => { this.r.sounds.push('bodyFall'); c.hp = 0; c.incapacitate(); c.downTimer = 100000; c.scriptPose = 'dead'; c.scriptPoseTime = 0; } },
      { type: 'wait', seconds: 0.8 },
      { type: 'event', run: () => { this.s.chiefDead = true; this.r.persist(); w.gimmicks.setDoor('dataDoor', true); } },
      { type: 'camera', target: null, seconds: 0.5 },
      // no guilt, no line: she walks on to the data room (the normal movement motion, user request)
      { type: 'event', run: () => this.walkTo(() => this.r.point('dataIn').x, 0.55, false) },
      { type: 'until', cond: () => !this.r.scriptFn, timeout: 8 },
    ];
    this.r.dialogue.play(steps, () => { this.locked = false; p.scriptSpeedMul = 1; p.scriptSlowWalk = false; this.grab = null; p.scriptUpper = null; });
  }

  /** Cutscene walk (scripted input, slower than the run). `slow`: drawn with the slow walk clip. */
  private walkTo(x: () => number, speedMul: number, slow: boolean): void {
    const p = this.r.w.player;
    p.scriptSpeedMul = speedMul;
    p.scriptSlowWalk = slow;
    let n = 0;
    this.r.scriptFn = () => {
      const dx = x() - p.cx;
      if (++n > 900 || Math.abs(dx) < 4) { p.scriptSpeedMul = 1; p.scriptSlowWalk = false; return null; }
      return { held: [dx > 0 ? 'right' : 'left'], pressed: [] };
    };
  }

  // ------------------------------------------------------------------ data room (명세 42–46)

  private terminalNear(): TerminalDoc | null {
    const p = this.r.w.player;
    if (this.r.w.zone.id !== 'dataroom' || !p.grounded || p.dead) return null;
    for (const t of TERMINALS) if (Math.abs(this.r.point(t.point).x - p.cx) < 22) return t;
    return null;
  }

  private updateTerminals(input: InputState): void {
    const t = this.s.chiefDead && !this.endingStarted ? this.terminalNear() : null;
    if (!t) { this.prompt = null; return; }
    const pt = this.r.point(t.point);
    this.prompt = { x: pt.x, y: pt.y - 110, read: this.terminalsRead.has(t.id) };
    // Enter: the temporary investigate key (명세 43: confirm is not used by gameplay)
    if (input.pressed('confirm')) {
      this.prompt = null;
      this.doc = { terminal: t, step: 'auth', t: 0, searched: 0, closable: false };
      this.r.w.player.facing = pt.x >= this.r.w.player.cx ? 1 : -1;
      this.r.sounds.push('typing');
    }
  }

  private updateDoc(input: InputState): void {
    const d = this.doc!, dt = FIXED_DT;
    d.t += dt;
    const next = (s: DocStep, sound?: string) => { d.step = s; d.t = 0; if (sound) this.r.sounds.push(sound); };
    switch (d.step) {
      case 'auth': if (d.t >= DOC_TIMING.auth) next('progress', 'typing'); return;
      case 'progress': if (d.t >= DOC_TIMING.progress) next('granted', 'dataAccess'); return;
      case 'granted': if (d.t >= DOC_TIMING.granted) next(d.terminal?.id === 't4' ? 'search' : 'doc', d.terminal?.id === 't4' ? 'typing' : undefined); return;
      case 'search': {
        const want = Math.floor(Math.max(0, d.t - DOC_TIMING.typing) / DOC_TIMING.category);
        if (d.t >= DOC_TIMING.typing && want > d.searched && d.searched < SEARCH_CATEGORIES.length) { d.searched++; this.r.sounds.push('searchDone'); }
        d.closable = d.searched >= SEARCH_CATEGORIES.length && d.t >= DOC_TIMING.typing + DOC_TIMING.category * (SEARCH_CATEGORIES.length + 0.5);
        break;
      }
      case 'doc': d.closable = d.t >= 0.35; break;
      case 'review':
        if (d.t >= 2.6) { this.doc = null; }
        return;
    }
    if (d.closable && (input.pressed('confirm') || input.pressed('jump'))) this.closeDoc();
  }

  private closeDoc(): void {
    const d = this.doc!;
    this.doc = null;
    this.r.sounds.push('docClose');
    const id = d.terminal?.id;
    if (!id) return;
    this.terminalsRead.add(id);
    if (!this.s.terminals.includes(id)) { this.s.terminals.push(id); this.r.persist(); }
    if (TERMINALS.every((t) => this.terminalsRead.has(t.id)) && !this.s.investigationDone) {
      this.s.investigationDone = true;
      this.r.persist();
      this.startEnding();
    }
  }

  get terminalsDone(): ReadonlySet<string> { return this.terminalsRead; }

  // ------------------------------------------------------------------ ending (명세 47–49)

  private startEnding(): void {
    if (this.endingStarted) return;
        this.endingStarted = true;
    this.locked = true;
    this.prompt = null;
    // the last screen: efficiency / cost / profit, then she lets go of the keyboard
    this.doc = { terminal: null, step: 'review', t: 0, searched: 0, closable: false };
    const steps: SequenceStep[] = [
      { type: 'until', cond: () => !this.doc, timeout: 4 },
      { type: 'event', run: () => { this.r.sounds.push('serverHumStop'); this.music = 'none'; } },
      { type: 'wait', seconds: 1.4 }, // silence
      { type: 'line', line: widow(ENDING_LINES[0]) },
      { type: 'close' },
      { type: 'wait', seconds: 1.0 },
      { type: 'line', line: widow(ENDING_LINES[1]) },
      { type: 'close' },
      { type: 'event', run: () => { this.lights = 'emergency'; this.r.sounds.push('serverHum'); this.music = 'hum'; } },
      // no walk back out (user request): she stays at the terminals and the screen fades
      { type: 'wait', seconds: 1.5 },
      { type: 'fade', to: 1, seconds: 1.2 },
      { type: 'event', run: () => this.showClear() },
    ];
    this.r.dialogue.play(steps);
  }

  private showClear(): void {
    this.endingStarted = true;
    this.locked = true;
    this.clear = { t: 0, canLeave: false };
    this.r.scriptFn = null;
    this.r.w.player.scriptSpeedMul = 1;
    this.r.w.player.scriptSlowWalk = false;
    this.grab = null;
    this.r.w.player.scriptUpper = null;
    this.r.sounds.push('serverHumStop', 'bgmStop', 'stageClear');
    this.music = 'none';
    // the clear screen paints its own black: the story fade (drawn on the UI layer above) must not cover it
    this.r.dialogue.setFade(0);
    if (!this.s.stageClear) { this.s.stageClear = true; this.r.persist(); }
  }

  private updateClear(input: InputState): void {
    const c = this.clear!;
    c.t += FIXED_DT;
    c.canLeave = c.t >= 2.2;
    if (c.canLeave && (input.pressed('confirm') || input.pressed('jump'))) this.r.finish('stage02');
  }
}
