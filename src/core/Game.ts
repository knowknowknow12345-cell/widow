import { GameLoop } from './GameLoop';
import { GameWorld } from './GameWorld';
import { InputManager } from './InputManager';
import { DEFAULT_BINDINGS, cloneBindings } from './Actions';
import { Renderer } from '../rendering/Renderer';
import { Screen } from '../rendering/Screen';
import { createTuning, loadTuning } from '../config/Tuning';
import { getBrowserStorage } from '../config/Storage';
import { DebugPanel } from '../ui/DebugPanel';

/** Browser shell: wires loop, input, screen, renderer and UI around GameWorld. */
export class Game {
  readonly world: GameWorld;
  readonly input: InputManager;
  readonly screen: Screen;
  readonly loop: GameLoop;
  readonly storage = getBrowserStorage();
  private renderer: Renderer;
  readonly debug: DebugPanel;
  /** Paused automatically when the tab is hidden; separate from the user pause. */
  private autoPaused = false;

  constructor(private canvas: HTMLCanvasElement, container: HTMLElement) {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.world = new GameWorld(tuning);
    this.screen = new Screen(canvas, container);
    this.input = new InputManager(
      canvas,
      cloneBindings(DEFAULT_BINDINGS), // official keys are fixed by the spec: no rebinding
      () => this.isFocused(),
    );
    const ctx = canvas.getContext('2d', { alpha: false })!;
    this.renderer = new Renderer(ctx, this.world);
    this.loop = new GameLoop(() => this.tick(), (a) => {
      this.loop.timeScale = this.world.timeScale;
      this.renderer.render(a);
      this.debug.update(performance.now());
    });
    this.debug = new DebugPanel(document.getElementById('app')!, this.world, this.input, this.loop, this.storage, canvas, this.renderer);
    document.addEventListener('visibilitychange', () => {
      this.autoPaused = document.hidden;
    });
    window.addEventListener('blur', () => this.input.clear());
  }

  isFocused(): boolean {
    const a = document.activeElement;
    if (a === this.canvas || a === document.body || a === null) return true;
    // Buttons in the debug panel never keep keyboard focus from the game.
    return a instanceof HTMLButtonElement || (a instanceof HTMLElement && a.tagName === 'SUMMARY');
  }

  private tick(): void {
    const input = this.input.snapshot();
    if (input.pressed('debugPanel')) this.debug.toggle();
    if (input.pressed('pause')) this.world.time.paused = !this.world.time.paused;
    if (this.world.time.paused && this.world.debugSteps > 0 && !this.autoPaused) {
      this.world.debugSteps--; // debug: one tick while paused
      this.world.update(input);
      return;
    }
    if (this.autoPaused || this.world.time.paused) {
      this.world.handleSystemInput(input);
      return;
    }
    this.world.update(input);
  }

  start(): void {
    this.canvas.focus();
    this.loop.start();
  }
}
