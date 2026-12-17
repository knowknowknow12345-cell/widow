import { GameLoop } from './GameLoop';
import { GameWorld } from './GameWorld';
import { InputManager } from './InputManager';
import { DEFAULT_BINDINGS, cloneBindings, type InputState } from './Actions';
import { Renderer } from '../rendering/Renderer';
import { Screen } from '../rendering/Screen';
import { MenuRenderer, type MenuItem } from '../rendering/MenuRenderer';
import { createTuning, loadTuning } from '../config/Tuning';
import { getBrowserStorage } from '../config/Storage';
import { DebugPanel } from '../ui/DebugPanel';
import { buildHideoutStage } from '../stages/HideoutStage';
import { StoryDirector } from '../story/StoryDirector';
import { newSave, type SaveData } from '../story/SaveData';
import { buildLabStage } from '../stages/LabStage';
import { RaidDirector } from '../story/RaidDirector';
import { hasLegacySave, loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave, type RaidSave } from '../story/RaidSave';
import { postBossSave, RAID_SAVE_BACKUP_KEY } from '../story/PresetSaves';
import { Sfx } from '../audio/Sfx';

export type GameMode = 'menu' | 'play' | 'transition';

/**
 * Dev entry only (`?stage=raid4&from=<zone>&s1=...`, never saved): STAGE 01 progress for screenshots and
 * e2e. Comma list of `beacon=<id>`, `bossDefeated`, `chiefDead`, `terminals=t1+t2`, `investigationDone`.
 */
function devStage01(save: RaidSave, spec: string | null): RaidSave {
  if (!spec) return save;
  const s1 = { ...save.stage01 };
  for (const part of spec.split(',')) {
    const [k, v] = part.split('=');
    if (k === 'beacon' && v) { s1.beacon = v; s1.beacons = [...s1.beacons, v]; }
    else if (k === 'terminals' && v) s1.terminals = v.split('+');
    else if (k === 'bossDefeated' || k === 'chiefDead' || k === 'investigationDone') s1[k] = true;
  }
  return { ...save, stage01: s1 };
}

/**
 * Browser shell: wires loop, input, screen, renderer and UI around GameWorld.
 *
 * Boot: the main menu (새 게임 / 이어하기 / 개발용 테스트 맵 / 개발용 은신처). Since the opening rework
 * a new game starts at the 4th organisation's raid (lab opening → field tutorial), saved under
 * `wft.save.v2`. `?stage=test` boots straight into the development test map with every ability
 * (automated scripts use it); `?stage=raid4` starts the raid without the menu and without saving
 * (`&from=<zone>` skips the opening; dev / e2e); `?stage=hideout` opens the old hideout tutorial
 * (development only, never saves).
 */
export class Game {
  world!: GameWorld;
  readonly input: InputManager;
  readonly screen: Screen;
  readonly loop: GameLoop;
  readonly storage = getBrowserStorage();
  readonly sfx = new Sfx();
  private renderer: Renderer | null = null;
  debug: DebugPanel | null = null;
  story: StoryDirector | null = null;
  raid: RaidDirector | null = null;
  mode: GameMode = 'menu';
  private menuR = new MenuRenderer();
  menuIndex = 0;
  /** Next-stage placeholder text (the 4th raid stage is not built yet). */
  transitionStage = '';
  private ctx: CanvasRenderingContext2D;
  /** Paused automatically when the tab is hidden; separate from the user pause. */
  private autoPaused = false;

  constructor(private canvas: HTMLCanvasElement, container: HTMLElement) {
    this.screen = new Screen(canvas, container);
    this.input = new InputManager(
      canvas,
      cloneBindings(DEFAULT_BINDINGS), // official keys are fixed by the spec: no rebinding
      () => this.isFocused(),
    );
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.loop = new GameLoop(() => this.tick(), (a) => this.render(a));
    document.addEventListener('visibilitychange', () => { this.autoPaused = document.hidden; });
    window.addEventListener('blur', () => this.input.clear());
    window.addEventListener('keydown', () => this.sfx.unlock(), { capture: true });

    const q = new URLSearchParams(location.search);
    const stage = q.get('stage');
    if (stage === 'test') this.startTest();
    else if (stage === 'hideout') this.startHideout(newSave());
    else if (stage === 'raid4') this.startRaid(devStage01(newRaidSave(), q.get('s1')), false, q.get('from'));
  }

  get menuItems(): MenuItem[] {
    const save = loadRaidSave(this.storage);
    const legacy = !save && hasLegacySave(this.storage);
    return [
      { id: 'new', label: '새 게임', enabled: true },
      { id: 'continue', label: '이어하기', enabled: !!save, note: save ? (save.stage01.stageClear ? 'STAGE 01 승사전자 · 클리어' : `네 번째 습격 · ${this.zoneName(save.checkpoint)}`) : legacy ? '이전 버전 저장은 이어할 수 없음 (보관됨)' : '저장 없음' },
      { id: 'postBoss', label: '보스 처치 후부터', enabled: true, note: 'STAGE 01 격납고 · 이 저장으로 바뀜 (이전 저장은 백업)' },
      { id: 'test', label: '개발용 테스트 맵', enabled: true, note: '모든 능력 해금 · 저장 안 함' },
      { id: 'hideout', label: '개발용 은신처', enabled: true, note: '이전 튜토리얼 · 저장 안 함' },
    ];
  }

  private zoneName(id: string): string {
    return buildLabStage().zones.find((z) => z.id === id)?.name ?? '상층 연구실';
  }

  /** Creates the world, renderer and debug panel (once per page). */
  private createWorld(world: GameWorld): void {
    this.world = world;
    this.renderer = new Renderer(this.ctx, world, this.screen.ui?.getContext('2d') ?? null);
    this.debug = new DebugPanel(document.getElementById('app')!, world, this.input, this.loop, this.storage, this.canvas, this.renderer);
    this.mode = 'play';
  }

  /** Development sandbox (A–I zones), everything unlocked, no story, no save. */
  startTest(): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.createWorld(new GameWorld(tuning));
  }

  /**
   * The real game: the 4th organisation's raid (lab opening → field tutorial), or continue from the
   * v2 save. `persist` false = dev / e2e entry that never writes the save. `from` = skip the opening
   * and start at that zone (dev).
   */
  startRaid(save: RaidSave, persist = true, from: string | null = null): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildLabStage());
    if (from) save = { ...save, openingSeen: true, checkpoint: from };
    this.raid = new RaidDirector(world, save, {
      save: (d) => { if (persist) writeRaidSave(this.storage, d); },
      finish: (next) => this.goToStage(next), // STAGE 01 clear → next-stage placeholder
    });
    this.createWorld(world);
  }

  /** The old hideout opening + tutorial: development only since the opening rework, never saved. */
  startHideout(save: SaveData): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildHideoutStage());
    this.story = new StoryDirector(world, save, {
      save: () => { /* dev only: the hideout no longer writes the real save */ },
      finish: (next) => this.goToStage(next),
    });
    this.createWorld(world);
  }

  /** Next stage. The 4th raid stage does not exist yet: a placeholder transition screen, no crash (명세 13). */
  goToStage(id: string): void {
    this.transitionStage = id;
    this.mode = 'transition';
    this.sfx.stopAll();
  }

  private menuChoose(id: string): void {
    this.sfx.play('confirm');
    // a new game replaces only the v2 save; the hideout-era save (wft.save.v1) is never touched
    if (id === 'new') { const s = newRaidSave(); writeRaidSave(this.storage, s); this.startRaid(s); }
    else if (id === 'postBoss') {
      // a ready-made save right after the AT boss (사용자 요청); the save it replaces is kept as a backup
      const old = this.storage.getItem(RAID_SAVE_KEY);
      if (old) this.storage.setItem(RAID_SAVE_BACKUP_KEY, old);
      const s = postBossSave();
      writeRaidSave(this.storage, s);
      this.startRaid(s);
    } else if (id === 'continue') {
      const s = loadRaidSave(this.storage);
      if (s) this.startRaid(s);
    } else if (id === 'test') this.startTest();
    else if (id === 'hideout') this.startHideout(newSave());
  }

  isFocused(): boolean {
    const a = document.activeElement;
    if (a === this.canvas || a === document.body || a === null) return true;
    // Buttons in the debug panel never keep keyboard focus from the game.
    return a instanceof HTMLButtonElement || (a instanceof HTMLElement && a.tagName === 'SUMMARY');
  }

  private tick(): void {
    const input = this.input.snapshot();
    if (this.mode === 'menu') { this.menuTick(input); return; }
    if (this.mode === 'transition') {
      this.menuR.tick(); // animation time per 60Hz tick, not per drawn frame
      if (input.pressed('jump') || input.pressed('confirm')) location.href = location.pathname; // back to the menu
      return;
    }
    const w = this.world;
    if (input.pressed('debugPanel')) this.debug?.toggle();
    if (input.pressed('pause')) w.time.paused = !w.time.paused;
    if (w.time.paused && w.debugSteps > 0 && !this.autoPaused) {
      w.debugSteps--; // debug: one tick while paused
      w.update(input);
      return;
    }
    if (this.autoPaused || w.time.paused) {
      w.handleSystemInput(input);
      return;
    }
    w.update(input);
    if (this.story) while (this.story.sounds.length) this.sfx.play(this.story.sounds.shift()!);
    if (this.raid) while (this.raid.sounds.length) this.sfx.play(this.raid.sounds.shift()!);
    for (const id of new Set(w.sounds)) this.sfx.play(id); // gimmicks (one of each id per tick)
    w.sounds.length = 0;
  }

  private menuTick(input: InputState): void {
    const items = this.menuItems;
    const move = (d: number) => {
      let i = this.menuIndex;
      for (let k = 0; k < items.length; k++) { i = (i + d + items.length) % items.length; if (items[i].enabled) break; }
      if (i !== this.menuIndex) this.sfx.play('menu');
      this.menuIndex = i;
    };
    if (input.pressed('down')) move(1);
    if (input.pressed('up')) move(-1);
    if (!items[this.menuIndex]?.enabled) move(1);
    if (input.pressed('jump') || input.pressed('confirm')) this.menuChoose(items[this.menuIndex].id);
    this.menuR.tick();
  }

  private render(alpha: number): void {
    if (this.mode !== 'play') this.clearUi();
    if (this.mode === 'menu') { this.menuR.draw(this.ctx, this.menuItems, this.menuIndex); return; }
    if (this.mode === 'transition') { this.menuR.drawTransition(this.ctx, this.transitionStage); return; }
    this.loop.timeScale = this.world.timeScale;
    // no ticks run while paused: draw the last tick as is, or interpolation would keep swinging
    this.renderer!.render(this.autoPaused || this.world.time.paused ? 1 : alpha);
    this.debug?.update(performance.now());
  }

  /** The hi-res overlay holds nothing outside play (menu / transition draw on the pixel canvas). */
  private clearUi(): void {
    const u = this.screen.ui;
    if (!u) return;
    const g = u.getContext('2d');
    g?.clearRect(0, 0, u.width, u.height);
  }

  start(): void {
    this.canvas.focus();
    this.loop.start();
  }
}
