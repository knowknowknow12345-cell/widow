import { GameLoop } from './GameLoop';
import { GameWorld } from './GameWorld';
import { InputManager } from './InputManager';
import { loadBindings } from './Actions';
import { Renderer } from '../rendering/Renderer';
import { Screen } from '../rendering/Screen';
import { createTuning, loadTuning } from '../config/Tuning';
import { getBrowserStorage } from '../config/Storage';

/** Browser shell: wires loop, input, screen, renderer and UI around GameWorld. */
export class Game {
  readonly world: GameWorld;
  readonly input: InputManager;
  readonly screen: Screen;
  readonly loop: GameLoop;
  readonly storage = getBrowserStorage();
  private renderer: Renderer;
  /** Paused automatically when the tab is hidden; separate from the user pause. */
  private autoPaused = false;

  constructor(private canvas: HTMLCanvasElement, container: HTMLElement) {
    const tuning = createTuning();
    loadTuning(tuning, this.storage);
    this.world = new GameWorld(tuning);
    this.screen = new Screen(canvas, container);
    this.input = new InputManager(
      canvas,
      loadBindings(this.storage),
      (x, y) => this.screen.toInternal(x, y),
      () => this.isFocused(),
    );
    const ctx = canvas.getContext('2d', { alpha: false })!;
    this.renderer = new Renderer(ctx, this.world);
    this.loop = new GameLoop(() => this.tick(), (a) => this.renderer.render(a));
    document.addEventListener('visibilitychange', () => {
      this.autoPaused = document.hidden;
    });
    window.addEventListener('blur', () => this.input.clear());
  }

  isFocused(): boolean {
    const a = document.activeElement;
    return a === this.canvas || a === document.body || a === null;
  }

  private tick(): void {
    const input = this.input.snapshot();
    if (input.pressed('pause')) this.world.time.paused = !this.world.time.paused;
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
