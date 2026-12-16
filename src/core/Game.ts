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
import { clearSave, loadSave, newSave, writeSave, type SaveData } from '../story/SaveData';
import { Sfx } from '../audio/Sfx';

export type GameMode = 'menu' | 'play' | 'transition';

/**
 * Browser shell: wires loop, input, screen, renderer and UI around GameWorld.
 *
 * Boot: the main menu (새 게임 / 이어하기 / 개발용 테스트 맵). `?stage=test` boots
 * straight into the development test map with every ability (automated
 * scripts use it); `?stage=hideout` starts a new game without the menu.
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
  }

  get menuItems(): MenuItem[] {
    const save = loadSave(this.storage);
    return [
      { id: 'new', label: '새 게임', enabled: true },
      { id: 'continue', label: '이어하기', enabled: !!save, note: save ? (save.stage === 'raid4' ? '네 번째 습격 앞' : `튜토리얼 ${String(Math.min(15, save.tutorialStep + 1)).padStart(2, '0')} / 15`) : '저장 없음' },
      { id: 'test', label: '개발용 테스트 맵', enabled: true, note: '모든 능력 해금 · 저장 안 함' },
    ];
  }

  /** Creates the world, renderer and debug panel (once per page). */
  private createWorld(world: GameWorld): void {
    this.world = world;
    this.renderer = new Renderer(this.ctx, world);
    this.debug = new DebugPanel(document.getElementById('app')!, world, this.input, this.loop, this.storage, this.canvas, this.renderer);
    this.mode = 'play';
  }

  /** Development sandbox (A–I zones), everything unlocked, no story, no save. */
  startTest(): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.createWorld(new GameWorld(tuning));
  }

  /** The hideout: opening + tutorial (or continue from the save). */
  startHideout(save: SaveData): void {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    const world = new GameWorld(tuning, buildHideoutStage());
    this.story = new StoryDirector(world, save, {
      save: (d) => writeSave(this.storage, d),
      finish: (next) => this.goToStage(next),
    });
    this.createWorld(world);
  }

  /** Next stage. The 4th raid stage does not exist yet: a placeholder transition screen, no crash (명세 13). */
  goToStage(id: string): void {
    this.transitionStage = id;
    this.mode = 'transition';
    this.sfx.play('ambienceStop');
  }

  private menuChoose(id: string): void {
    this.sfx.play('confirm');
    if (id === 'new') { clearSave(this.storage); const s = newSave(); writeSave(this.storage, s); this.startHideout(s); }
    else if (id === 'continue') {
      const s = loadSave(this.storage);
      if (!s) return;
      if (s.stage === 'raid4') this.goToStage('raid4');
      else this.startHideout(s);
    } else if (id === 'test') this.startTest();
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
    if (this.mode === 'menu') { this.menuR.draw(this.ctx, this.menuItems, this.menuIndex); return; }
    if (this.mode === 'transition') { this.menuR.drawTransition(this.ctx, this.transitionStage); return; }
    this.loop.timeScale = this.world.timeScale;
    // no ticks run while paused: draw the last tick as is, or interpolation would keep swinging
    this.renderer!.render(this.autoPaused || this.world.time.paused ? 1 : alpha);
    this.debug?.update(performance.now());
  }

  start(): void {
    this.canvas.focus();
    this.loop.start();
  }
}
