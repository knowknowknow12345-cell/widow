import { restSevered } from '../enemies/Sever';
import { InputState, type Action } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld, WorldDirector, WorldEvent } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { L_FLOOR, L_TILE, L_UPPER, LAB } from '../stages/LabStage';
import { DialogueRunner, type DialogueLine, type SequenceStep } from './Dialogue';
import { allUnlocked, type AbilityId } from './Abilities';
import type { RaidSave } from './RaidSave';
import { Stage01Director, STAGE01_ZONES } from './Stage01Director';

/**
 * The real start of the game since the opening rework (오프닝 전면 개편 7–25): the 4th organisation's
 * research facility. DOM-free like the other story code: it drives the dialogue / cutscene runner,
 * scripted cutscene input, the situational tutorial hints, safe gap returns and the save, and exposes
 * read-only state for the renderers (doctor pose, phone, glass, alarm, hint panel, title).
 *
 * Cutscene system = DialogueRunner steps (line / close / wait / camera / fade / sound / event / until)
 * + this director's actors: cutscene-only input (`script`, separate from the player's keys, which are
 * blocked), actor poses (`Enemy.scriptPose`), show / hide the player, camera focus and shake, object
 * destruction (window, phone), alarm and music cues (sound ids for the browser shell).
 */
export type RaidPhase = 'opening' | 'title' | 'play';

export interface RaidCallbacks {
  save(data: RaidSave): void;
  /** STAGE 01 cleared: go on to the next stage (a placeholder for now). */
  finish?(next: string): void;
}

/** Title card length (명세 14: about 2–3 s). */
export const RAID_TITLE_SECONDS = 2.8;

const T = (t: number) => t * L_TILE;
const FLOOR_Y = T(L_FLOOR);

/** Continued save: where the doctor's head lies, from his feet (px). */
const DOCTOR_HEAD_REST = 98;
const DOCTOR = { speakerId: 'doctor', speakerName: '박사', portraitId: '' } as const;
const PHONE = { speakerId: 'phone', speakerName: '전화기 너머의 목소리', portraitId: '' } as const;
const WIDOW = { speakerId: 'widow', speakerName: '위도우', portraitId: 'widow', expressionId: 'neutral' } as const;
const doc = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ ...DOCTOR, text, ...extra });
const phone = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ ...PHONE, text, soundEffect: 'phoneVoice', ...extra });
const widow = (text: string, extra: Partial<DialogueLine> = {}): DialogueLine => ({ ...WIDOW, text, ...extra });

/** One tick of cutscene-only input. */
interface ScriptTick { held: Action[]; pressed: Action[] }

export interface PhoneState { x: number; y: number; vx: number; vy: number; state: 'held' | 'falling' | 'floor' | 'broken'; t: number }
export interface Shard { x: number; y: number; vx: number; vy: number; life: number; size: number; rest: boolean }

// ------------------------------------------------------------------ hints (명세 17, 18)

/** What the player has done so far (hints already learned are not asked again). Reads the world only. */
export class RaidTracker {
  moved = false;
  swordHit = false;
  combo3 = false;
  groundDash = false;
  dashJump = false;
  airDash = false;
  wall = false;
  dashAttack = false;
  spin = false;
  switched = false;
  needleHit = false;
  dashNeedle = false;
  private startX = 0;
  private startWeapon = '';

  constructor(private w: GameWorld) { this.anchor(); }

  anchor(): void { this.startX = this.w.player.cx; this.startWeapon = this.w.combat.weapon; }

  observe(events: readonly WorldEvent[]): void {
    const w = this.w, p = w.player, c = w.combat;
    if (Math.abs(p.cx - this.startX) > 24) this.moved = true;
    if (p.move === 'dash' && p.grounded) this.groundDash = true;
    if (p.dashJump && !p.grounded) this.dashJump = true;
    if (p.move === 'airDash') this.airDash = true;
    if (p.move === 'wallCling' || p.move === 'wallClimb') this.wall = true;
    if (c.weapon !== this.startWeapon) this.switched = true;
    const a = c.attack;
    if (c.state === 'attack' && a) {
      if (a.id === 'swordSpin') this.spin = true;
      if (a.id === 'needleDashAttack') this.dashNeedle = true;
    }
    for (const e of events) {
      if (e.type !== 'hit' || e.enemyKind === 'doctor') continue;
      if (e.weapon === 'sword') this.swordHit = true;
      if (e.attackId === 'sword3') this.combo3 = true;
      if (e.attackId === 'swordDashAttack') this.dashAttack = true;
      if (e.attackId === 'swordSpin') this.spin = true;
      if (e.weapon === 'needle') this.needleHit = true;
    }
  }
}

export interface RaidHint {
  id: string;
  /** Zone where it shows. */
  zone: string;
  text: string;
  /** Key caps; '+', '→' and '/' are drawn as plain separators. */
  keys: string[];
  sub?: string;
  /** The action is done (also used to skip a hint learned earlier). */
  done: (t: RaidTracker, d: RaidDirector) => boolean;
  /** Informational hint: goes away by itself after this many seconds. */
  autoHide?: number;
}

export const RAID_HINTS: RaidHint[] = [
  { id: 'move', zone: 'lab', text: '좌우 방향키로 이동하세요', keys: ['←', '→'], done: (_t, d) => d.zoneIndex > 0 },
  { id: 'attack', zone: 'corridor', text: 'X를 눌러 실 검으로 공격하세요', keys: ['X'], done: (t) => t.swordHit },
  { id: 'combo', zone: 'guardpost', text: 'X를 연속으로 눌러 3연격을 사용하세요', keys: ['X', '→', 'X', '→', 'X'], done: (t) => t.combo3 },
  { id: 'jump', zone: 'broken', text: 'Z를 눌러 점프하세요', keys: ['Z'], done: (_t, d) => d.w.player.cx > T(LAB.debris[1].x + LAB.debris[1].w) },
  { id: 'dash', zone: 'long', text: 'C를 눌러 빠르게 이동하세요', keys: ['C'], sub: '누르고 있는 시간에 따라 대시 거리가 달라집니다.', done: (t) => t.groundDash },
  { id: 'dashJump', zone: 'collapsed', text: '대시 중 Z를 눌러 더 멀리 점프하세요', keys: ['C', '+', 'Z'], done: (t, d) => t.dashJump || (d.w.player.grounded && d.w.player.cx > T(LAB.gap1.x1)) },
  { id: 'airDash', zone: 'skybridge', text: '공중에서 C를 눌러 대시하세요', keys: ['공중', '+', 'C'], done: (t, d) => t.airDash || (d.w.player.grounded && d.w.player.cx > T(LAB.gap2.x1)) },
  { id: 'wall', zone: 'shaft', text: '벽에 붙은 상태에서 점프하여 위로 올라가세요', keys: ['벽 방향', '+', 'Z'], done: (_t, d) => d.w.player.grounded && d.w.player.feetY <= T(L_UPPER) + 1 },
  { id: 'dashAttack', zone: 'elite', text: '대시 중 X를 눌러 공격하세요', keys: ['C', '→', 'X'], done: (t) => t.dashAttack },
  { id: 'spin', zone: 'platforms', text: '공중에서 X를 눌러 회전 베기를 사용하세요', keys: ['공중', '+', 'X'], done: (t) => t.spin },
  { id: 'switch', zone: 'ranged', text: 'A 또는 S를 눌러 무기를 전환하세요', keys: ['A', '/', 'S'], done: (t, d) => t.switched || d.w.combat.weapon === 'needle' },
  { id: 'needle', zone: 'ranged', text: '실 바늘을 장착한 상태에서 X를 눌러 발사하세요', keys: ['X'], done: (t) => t.needleHit },
  { id: 'dashNeedle', zone: 'ranged', text: '대시하면서 실 바늘을 발사할 수 있습니다', keys: ['C', '+', 'X'], done: (t) => t.dashNeedle, autoHide: 9 },
];

/** Zone order of the lab stage (hints of earlier zones are passed when the player moves on). */
const ZONE_ORDER = ['lab', 'corridor', 'guardpost', 'broken', 'long', 'collapsed', 'skybridge', 'shaft', 'elite', 'platforms', 'ranged', 'interior', ...STAGE01_ZONES];

/** Hint panel state for the renderer. */
export interface HintView { hint: RaidHint; alpha: number; done: boolean; t: number }

export class RaidDirector implements WorldDirector {
  readonly dialogue = new DialogueRunner();
  /** What the player did (the opening's scripted moves never count: a fresh tracker when control is given). */
  tracker: RaidTracker;
  phase: RaidPhase = 'opening';
  phaseTime = 0;
  readonly sounds: string[] = [];
  // ---- cutscene / stage state (renderers read these)
  hidePlayer = false;
  windowBroken = false;
  alarm = false;
  doorOpen = false;
  /** Seconds left of the impact light flicker. */
  flicker = 0;
  /** Seconds since the impact (desk items rattle for a moment). */
  impactT = 99;
  phone: PhoneState;
  readonly shards: Shard[] = [];
  /** Dust falling from the ceiling after the impact. */
  readonly dust: Shard[] = [];
  /** Seconds since the opening ended (title → play): door opening animation. */
  playT = 0;
  // ---- hints
  hintIndex = -1;
  hintView: HintView | null = null;
  private hintTimer = 0;
  readonly hintsDone = new Set<string>();
  /** The player reached the end of the tutorial at the bulkhead (tests; STAGE 01 continues behind it). */
  atExtensionPoint = false;
  // ---- internals
  private script: ScriptTick[] = [];
  /** Cutscene-only input (Stage01Director writes it too). */
  scriptFn: (() => ScriptTick | null) | null = null;
  /** STAGE 01 (승사전자): everything behind the bulkhead. */
  readonly s1: Stage01Director;
  private focus: { x: number; y: number } | null = null;
  private lastZone = '';
  devUnlocked = false;
  /** Gap falls caught (tests). */
  gapReturns = 0;
  /** Gap falls that killed (tests). */
  gapDeaths = 0;

  constructor(readonly w: GameWorld, readonly save: RaidSave, private cb: RaidCallbacks) {
    this.tracker = new RaidTracker(w);
    w.director = this;
    w.abilities = { ...save.abilities };
    w.combat.ensureWeaponUnlocked();
    for (const id of save.hintsDone) this.hintsDone.add(id);
    const d = this.doctor;
    this.phone = { x: d ? d.cx + 10 : 0, y: FLOOR_Y - 58, vx: 0, vy: 0, state: 'held', t: 0 };
    this.s1 = new Stage01Director(this);
    if (save.openingSeen) this.resume();
    else this.playOpening();
  }

  get doctor(): Enemy | undefined { return this.w.enemies.find((e) => e.def.kind === 'doctor'); }
  /** Index of the current zone in the stage order. */
  get zoneIndex(): number { return ZONE_ORDER.indexOf(this.w.zone.id); }
  /** Cutscene running: HUD hidden, player input blocked. */
  get cutscene(): boolean { return this.phase !== 'play' || this.dialogue.blocking || this.s1.blocking; }

  private setPhase(p: RaidPhase): void { this.phase = p; this.phaseTime = 0; }

  point(id: string): { x: number; y: number } {
    return this.w.stage.points?.find((p) => p.id === id) ?? { x: this.w.player.cx, y: this.w.player.cy };
  }

  // ------------------------------------------------------------------ opening (명세 10–14)

  private playOpening(): void {
    const w = this.w, d = this.doctor!;
    this.setPhase('opening');
    this.hidePlayer = true;
    w.flags.aiStop = true;
    const start = this.point('widowStart');
    w.respawnAt(start.x, start.y);
    w.player.facing = 1;
    d.scriptPose = 'phone';
    d.facing = 1;
    const view = { ...this.point('openingView') };
    this.focus = { ...view };
    this.openingView = view;
    w.cameraFocus = { ...view };
    w.camera.snapTo(view.x, view.y);
    this.dialogue.setFade(1);
    const pose = (p: string) => ({ type: 'event' as const, run: () => { d.scriptPose = p; d.scriptPoseTime = 0; } });
    const steps: SequenceStep[] = [
      { type: 'sound', id: 'labAmbience' },
      { type: 'wait', seconds: 0.8 },
      { type: 'fade', to: 0, seconds: 2.2 },
      { type: 'wait', seconds: 0.7 },
      // scene 1: the phone call (명세 10)
      { type: 'line', line: doc('예, 실험은 순조롭게 진행되고 있습니다.') },
      { type: 'line', line: doc('이전보다 훨씬 안정적인 반응을 보이고 있더군요.') },
      { type: 'close' },
      pose('listen'),
      { type: 'sound', id: 'phoneMurmur' },
      { type: 'wait', seconds: 1.7 },
      pose('phone'),
      { type: 'line', line: doc('예? 아, 그 여자 말입니까?') },
      { type: 'line', line: doc('하하! 설마 여기까지 찾아오겠습니까?', { onStart: () => { d.scriptPose = 'laugh'; d.scriptPoseTime = 0; } }) },
      // scene 2: the building shakes the moment the line ends (명세 11)
      { type: 'event', run: () => this.impact() },
      { type: 'close' },
      pose('startled'),
      { type: 'wait', seconds: 0.5 },
      { type: 'line', line: doc('……뭐야?') },
      { type: 'event', run: () => { this.alarm = true; this.sounds.push('alarmStart'); } },
      { type: 'wait', seconds: 0.2 },
      { type: 'line', line: doc('잠시만요. 밖이 좀 소란스러워서—', { cutAt: 2 }) },
      // scene 3: he turns to the window, it shatters, Widow comes in (명세 12)
      { type: 'event', run: () => { d.scriptPose = 'turn'; d.scriptPoseTime = 0; d.facing = -1; } },
      { type: 'close' },
      { type: 'wait', seconds: 0.15 },
      { type: 'event', run: () => this.breakWindow() },
      { type: 'until', cond: () => !!this.doctor?.down, timeout: 4 },
      { type: 'until', cond: () => this.script.length === 0 && !this.scriptFn && w.player.grounded && w.combat.state === 'none', timeout: 3 },
      { type: 'wait', seconds: 0.5 },
      // the phone on the floor (명세 12.4)
      { type: 'line', line: phone('박사님?') },
      { type: 'line', line: phone('박사님, 무슨 일입니까?') },
      { type: 'line', line: phone('응답하세요!') },
      { type: 'close' },
      { type: 'event', run: () => { w.player.facing = this.phone.x >= w.player.cx ? 1 : -1; } },
      { type: 'wait', seconds: 0.7 },
      { type: 'event', run: () => this.startStomp() },
      { type: 'until', cond: () => this.phone.state === 'broken' && !this.scriptFn && this.script.length === 0, timeout: 5 },
      { type: 'wait', seconds: 0.9 },
      // scene 4: Widow's first lines, first appearance of the standing illustration (명세 13)
      { type: 'line', line: widow('……시끄럽네.') },
      { type: 'close' },
      { type: 'sound', id: 'footsteps' },
      { type: 'wait', seconds: 1.0 },
      { type: 'line', line: widow('어디 보자.') },
      { type: 'line', line: widow('여기가 네 번째였지?') },
      { type: 'close' },
      // scene 5: title (명세 14)
      { type: 'fade', to: 1, seconds: 0.45 },
    ];
    this.dialogue.play(steps, () => this.startTitle());
  }

  /** Scene 2: the first impact. */
  private impact(): void {
    const w = this.w;
    w.camera.shake(5, 24); // ~0.4 s; world only (UI is drawn on its own layer)
    this.sounds.push('impact', 'ambienceStop');
    this.flicker = 0.7;
    this.impactT = 0;
    for (let i = 0; i < 26; i++) {
      this.dust.push({ x: T(6) + Math.random() * T(42), y: FLOOR_Y - T(14) + 2, vx: (Math.random() - 0.5) * 20, vy: 20 + Math.random() * 60, life: 1.2 + Math.random(), size: Math.random() < 0.3 ? 2 : 1, rest: false });
    }
  }

  /** Scene 3: the window shatters and the scripted entrance starts. */
  private breakWindow(): void {
    const w = this.w, win = this.point('window');
    this.windowBroken = true;
    this.sounds.push('glass');
    w.camera.shake(4, 14);
    for (let i = 0; i < 48; i++) {
      const y = win.y - 70 + Math.random() * 150;
      this.shards.push({ x: win.x + (Math.random() - 0.3) * 10, y, vx: 60 + Math.random() * 260, vy: -60 - Math.random() * 120, life: 1.6 + Math.random() * 1.4, size: Math.random() < 0.35 ? 2 : 1, rest: false });
    }
    // Widow comes in from outside: ground dash → dash jump through the window → air dash → dash attack
    // (sword). Only abilities she already has (명세 12.3): no wire, no charge, no bomb. Reactive script
    // (reads the world, sends only cutscene input), so it lands the same way whatever the tuning.
    this.hidePlayer = false;
    w.player.facing = 1;
    const winX = T(LAB.window.x);
    let stage: 'run' | 'air' | 'airDash' | 'done' = 'run', t = 0, total = 0;
    this.scriptFn = () => {
      const p = w.player, d = this.doctor;
      t++;
      if (++total > 240) return null; // safety
      switch (stage) {
        case 'run':
          if (t === 1) return { held: ['right', 'dash'], pressed: ['dash'] };
          if (p.cx >= winX - 46) { stage = 'air'; return { held: ['right', 'dash', 'jump'], pressed: ['jump'] }; }
          return { held: ['right', 'dash'], pressed: [] };
        case 'air':
          if (p.grounded && t > 4) { stage = 'airDash'; t = 0; return { held: ['right', 'dash'], pressed: ['dash'] }; }
          return { held: ['right', 'jump'], pressed: [] };
        case 'airDash':
          // landed in front of him: a ground dash, then the dash attack (thread sword + slash)
          if (t >= 2) { stage = 'done'; return { held: ['right', 'dash'], pressed: ['attack'] }; }
          return { held: ['right', 'dash'], pressed: [] };
        case 'done':
          return p.grounded && w.combat.state === 'none' ? null : { held: [], pressed: [] };
      }
    };
  }

  /** Phone hit by the fall of its owner: drops to the floor. */
  private dropPhone(): void {
    const d = this.doctor;
    const ph = this.phone;
    if (ph.state !== 'held') return;
    ph.state = 'falling';
    ph.x = d ? d.cx + 8 * d.facing : ph.x;
    ph.y = d ? d.box.y + 20 : ph.y;
    ph.vx = 90; ph.vy = -140; ph.t = 0;
  }

  /** Scene 3 end: a short step to the phone and a stomp (no kick clip: crouch dip + break effect, 명세 12.4). */
  private startStomp(): void {
    const w = this.w;
    let phaseT = 0, dipped = false;
    this.scriptFn = () => {
      const p = w.player, ph = this.phone;
      const dx = ph.x - p.cx;
      if (!dipped && Math.abs(dx) > 18) return { held: [dx > 0 ? 'right' : 'left'], pressed: [] };
      dipped = true;
      phaseT++;
      if (phaseT === 1) p.facing = dx >= 0 ? 1 : -1;
      if (phaseT === 5) this.breakPhone();
      if (phaseT <= 9) return { held: ['down'], pressed: phaseT === 1 ? ['down'] : [] };
      return null;
    };
  }

  private breakPhone(): void {
    const ph = this.phone;
    ph.state = 'broken';
    ph.t = 0;
    this.sounds.push('phoneBreak');
    this.w.fx.burst(ph.x, ph.y - 2, 10, '#9fd6d0', 70, 0.35, 400, 1);
    this.w.fx.burst(ph.x, ph.y - 2, 6, '#2a2f3a', 50, 0.4, 400, 2);
    this.w.camera.shake(1.5, 6);
  }

  private startTitle(): void {
    this.setPhase('title');
    this.sounds.push('title');
  }

  /** Title over: back to the lab, music, the door opens, control returns, the hints begin (명세 14). */
  private beginPlay(): void {
    const w = this.w;
    this.setPhase('play');
    this.playT = 0;
    this.doorOpen = true;
    this.hidePlayer = false;
    w.flags.aiStop = false;
    w.cameraFocus = null;
    this.focus = null;
    this.openingView = null;
    this.sounds.push('doorOpen', 'bgmStart');
    this.s1.noteMusic('bgmStart');
    this.save.openingSeen = true;
    this.save.checkpoint = 'lab';
    this.persist();
    this.tracker = new RaidTracker(w);
    this.dialogue.setFade(1);
    this.dialogue.play([{ type: 'fade', to: 0, seconds: 0.7 }], undefined, false);
  }

  /** Continue from the save: the opening is never repeated; the lab stays wrecked (명세 22, 25). */
  private resume(): void {
    const w = this.w, d = this.doctor;
    this.windowBroken = true;
    this.alarm = true;
    this.doorOpen = true;
    this.phone = { ...this.phone, state: 'broken', y: FLOOR_Y - 2, x: d ? d.cx + 34 : 0 };
    if (d) { d.hp = 0; d.incapacitate(); d.downTimer = 600; d.scriptPose = 'down'; d.facing = -1; restSevered(d, w, DOCTOR_HEAD_REST); }
    this.restingGlass();
    w.teleport(ZONE_ORDER.includes(this.save.checkpoint) ? this.save.checkpoint : 'lab');
    this.s1.restore(); // STAGE 01: beacon, cleared zones, the wreck, the chief
    this.lastZone = w.zone.id;
    this.setPhase('play');
    this.playT = 10;
    this.sounds.push('alarmStart', 'bgmStart');
    this.s1.noteMusic('bgmStart');
    this.tracker.anchor();
    this.dialogue.setFade(1);
    this.dialogue.play([{ type: 'fade', to: 0, seconds: 0.8 }], undefined, false);
    this.s1.afterResume();
  }

  /** Glass already on the floor (continue). */
  private restingGlass(): void {
    const win = this.point('window');
    let s = 11;
    const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < 30; i++) this.shards.push({ x: win.x + 6 + rnd() * 150, y: FLOOR_Y - 1, vx: 0, vy: 0, life: Infinity, size: rnd() < 0.3 ? 2 : 1, rest: true });
  }

  // ------------------------------------------------------------------ tick

  update(input: InputState, events: readonly WorldEvent[]): InputState {
    const w = this.w;
    this.phaseTime += FIXED_DT;
    this.playT += FIXED_DT;
    this.dialogue.update(input);
    while (this.dialogue.sounds.length) this.sounds.push(this.dialogue.sounds.shift()!);
    this.tracker.observe(events);
    this.updateCamera();
    this.updateProps(events);

    if (this.phase === 'title') {
      if (this.phaseTime >= RAID_TITLE_SECONDS) this.beginPlay();
      return InputState.EMPTY;
    }

    // STAGE 01 runs every play tick, scripted walks included (its own timers, actors and triggers)
    const free = this.phase === 'play' ? this.s1.update(input, events) : true;
    // cutscene-only input (never the player's keys)
    if (this.scriptFn) {
      const t = this.scriptFn();
      if (t) return InputState.of(t);
      this.scriptFn = null;
    }
    const st = this.script.shift();
    if (st) return InputState.of(st);
    if (this.phase === 'opening') return InputState.EMPTY;

    this.updateZone();
    this.updateGaps();
    this.updateHints();
    return this.dialogue.blocking || !free ? InputState.EMPTY : input;
  }

  private updateProps(events: readonly WorldEvent[]): void {
    const dt = FIXED_DT;
    if (this.flicker > 0) this.flicker = Math.max(0, this.flicker - dt);
    this.impactT += dt;
    for (const e of events) {
      if (e.type === 'hit' && e.enemyKind === 'doctor') {
        this.sounds.push('hit');
        this.dropPhone();
        const d = this.doctor;
        if (d) { d.scriptPose = 'down'; d.scriptPoseTime = 0; }
      }
    }
    if (this.doctor) this.doctor.scriptPoseTime++;
    const ph = this.phone;
    ph.t += dt;
    if (ph.state === 'falling') {
      ph.vy += 900 * dt;
      ph.x += ph.vx * dt;
      ph.y += ph.vy * dt;
      if (ph.y >= FLOOR_Y - 2) {
        ph.y = FLOOR_Y - 2;
        if (ph.vy > 160) { ph.vy *= -0.3; ph.vx *= 0.5; this.sounds.push('phoneDrop'); } else { ph.state = 'floor'; ph.vx = ph.vy = 0; }
      }
    }
    const fall = (list: Shard[], floor: boolean) => {
      for (const s of list) {
        if (s.rest) { s.life -= dt; continue; }
        s.vy += 700 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (floor && s.y >= FLOOR_Y - 1) { s.y = FLOOR_Y - 1; s.vx *= 0.4; s.vy *= -0.2; if (Math.abs(s.vy) < 30) { s.vy = 0; s.vx = 0; s.rest = true; } }
        if (!floor && s.y >= FLOOR_Y - 1) s.life = 0;
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].life <= 0) list.splice(i, 1);
    };
    fall(this.shards, true);
    fall(this.dust, false);
    // the flying shards fade after a while (명세 12.1); a few stay on the floor for the rest of the stage (명세 22)
    if (this.windowBroken && this.shards.length === 0 && this.phase === 'play') this.restingGlass();
  }

  /** Checkpoint = zone entered (saved). */
  private updateZone(): void {
    const z = this.w.zone.id;
    if (z === this.lastZone) return;
    this.lastZone = z;
    if (ZONE_ORDER.indexOf(z) > ZONE_ORDER.indexOf(this.save.checkpoint)) {
      this.save.checkpoint = z;
      this.persist();
    }
  }

  /**
   * Falling into one of the open gaps: while its tutorial is not passed yet, the player returns
   * to its near edge with no damage (명세 17 STEP 07). Once she has crossed it (the save's checkpoint
   * reached the zone beyond: skybridge for gap 1, shaft for gap 2), a fall is instant death
   * (user request) and she respawns at the checkpoint like any other death.
   */
  private updateGaps(): void {
    const w = this.w, p = w.player;
    if (p.dead || p.feetY < FLOOR_Y + T(LAB.fallReturn)) return;
    for (const [g, beyond] of [[LAB.gap1, 'skybridge'], [LAB.gap2, 'shaft']] as const) {
      if (p.cx > T(g.x0) - 30 && p.cx < T(g.x1) + 30) {
        if (this.gapLethal(beyond) && w.combatSys.killPlayer()) {
          this.gapDeaths++;
          this.sounds.push('fallDeath');
          return;
        }
        const hp = p.hp;
        w.respawnAt(T(g.x0 - 3), FLOOR_Y);
        p.hp = hp;
        p.facing = 1;
        this.gapReturns++;
        this.sounds.push('fallReturn');
        return;
      }
    }
  }

  /** The gap before `beyond` was crossed already (tutorial passed): falling in kills. */
  gapLethal(beyond: string): boolean {
    return ZONE_ORDER.indexOf(this.save.checkpoint) >= ZONE_ORDER.indexOf(beyond);
  }

  private updateHints(): void {
    const w = this.w, dt = FIXED_DT;
    this.atExtensionPoint = w.player.cx > T(LAB.bulkhead - 6) && w.player.feetY <= T(L_UPPER) + 1;
    const v = this.hintView;
    if (v) {
      v.t += dt;
      if (!v.done && (v.hint.done(this.tracker, this) || this.passed(v.hint) || (v.hint.autoHide !== undefined && v.t >= v.hint.autoHide))) {
        v.done = true;
        this.markHint(v.hint.id);
        const learned = v.hint.done(this.tracker, this);
        // learned: the check mark stays a moment; passed by / timed out: it just fades
        this.hintTimer = learned ? 0 : 0.6;
        if (learned) this.sounds.push('check');
      }
      if (v.done) {
        this.hintTimer += dt;
        if (this.hintTimer > 0.6) v.alpha = Math.max(0, v.alpha - dt / 0.25);
        if (v.alpha <= 0) this.hintView = null;
      } else v.alpha = Math.min(1, v.alpha + dt / 0.25);
      return;
    }
    // next hint: the first one not done for the zone the player is in
    for (let i = 0; i < RAID_HINTS.length; i++) {
      const h = RAID_HINTS[i];
      if (this.hintsDone.has(h.id)) continue;
      if (this.passed(h) || h.done(this.tracker, this)) { this.markHint(h.id); continue; } // learned already / passed: never asked
      if (h.zone !== w.zone.id) break; // hints come in stage order
      this.hintIndex = i;
      this.hintView = { hint: h, alpha: 0, done: false, t: 0 };
      return;
    }
  }

  /** The player moved past the hint's zone (hints never block the way, 명세 18). */
  private passed(h: RaidHint): boolean { return this.zoneIndex > ZONE_ORDER.indexOf(h.zone); }

  private markHint(id: string): void {
    if (this.hintsDone.has(id)) return;
    this.hintsDone.add(id);
    this.save.hintsDone = [...this.hintsDone];
    this.persist();
  }

  /** Fixed opening shot (on the doctor) until Widow's entrance is over. */
  private openingView: { x: number; y: number } | null = null;

  /** Cutscene camera: ease toward the requested point, then back to the player. */
  private updateCamera(): void {
    const w = this.w, p = w.player;
    const released = this.doctor?.down === true && this.script.length === 0;
    const want = this.phase !== 'play' && this.openingView && !released ? this.openingView : this.dialogue.camera;
    if (!want && !this.focus) return;
    const cur = this.focus ?? { x: p.cx, y: p.cy };
    const tgt = want ?? { x: p.cx, y: p.cy };
    const k = 1 - Math.exp((want ? -3.2 : -4) * FIXED_DT);
    cur.x += (tgt.x - cur.x) * k;
    cur.y += (tgt.y - cur.y) * k;
    this.focus = cur;
    if (!want && Math.hypot(tgt.x - cur.x, tgt.y - cur.y) < 4) { this.focus = null; w.cameraFocus = null; return; }
    w.cameraFocus = { x: cur.x, y: cur.y };
  }

  persist(): void {
    const abilities = this.devUnlocked ? { ...this.save.abilities } : { ...this.w.abilities };
    this.save.abilities = abilities;
    this.cb.save({ ...this.save, abilities: { ...abilities }, hintsDone: [...this.save.hintsDone] });
  }

  /** STAGE 01 clear screen confirmed: the next stage (placeholder). */
  finish(next: string): void { this.cb.finish?.(next); }

  /** Unlock an ability for real (later story); saved. Unlock timing is not decided yet (명세 20). */
  unlock(id: AbilityId): void {
    this.save.abilities[id] = true;
    this.w.abilities[id] = true;
    this.persist();
  }

  /** Developer switch: everything unlocked for this session only (never saved). */
  devUnlockAll(): void {
    this.devUnlocked = true;
    this.w.abilities = allUnlocked();
  }

  /** Developer: skip the opening (debug panel / tests). */
  devSkipOpening(): void {
    if (this.phase === 'play') return;
    this.dialogue.play([], undefined, false);
    this.script = [];
    this.scriptFn = null;
    const d = this.doctor;
    if (d && !d.down) { d.hp = 0; d.incapacitate(); d.scriptPose = 'down'; }
    this.windowBroken = true;
    this.alarm = true;
    if (this.phone.state !== 'broken') { this.phone.state = 'broken'; this.phone.y = FLOOR_Y - 2; }
    this.w.teleport('lab');
    this.beginPlay();
  }

  /** Developer: jump to a zone (debug panel). */
  devTeleport(zone: string): void {
    if (this.phase !== 'play') this.devSkipOpening();
    this.w.teleport(zone);
  }
}
