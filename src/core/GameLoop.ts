import { FIXED_DT } from './GameTime';

/**
 * Pure fixed-timestep accumulator. Physics always advances in FIXED_DT steps
 * regardless of the display refresh rate. Large deltas are clamped so a stall
 * cannot cause a "spiral of death" or tunnelling.
 */
export class FixedStepper {
  accumulator = 0;
  constructor(public readonly step = FIXED_DT, public maxFrameTime = 0.1, public maxSteps = 6) {}

  /** Adds real elapsed seconds and returns how many fixed steps to run. */
  advance(dt: number): number {
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    this.accumulator += Math.min(dt, this.maxFrameTime);
    let steps = 0;
    while (this.accumulator >= this.step - 1e-9 && steps < this.maxSteps) {
      this.accumulator -= this.step;
      steps++;
    }
    if (steps === this.maxSteps) this.accumulator = Math.min(this.accumulator, this.step);
    return steps;
  }

  /** Interpolation factor between the last two physics states. */
  alpha(): number { return Math.max(0, Math.min(1, this.accumulator / this.step)); }
  reset(): void { this.accumulator = 0; }
}

/** requestAnimationFrame driver (browser only). */
export class GameLoop {
  private stepper = new FixedStepper();
  private last = 0;
  private handle = 0;
  running = false;
  fps = 0;
  /** Game speed (debug): scales simulated time per real second. */
  timeScale = 1;
  private fpsFrames = 0;
  private fpsTimer = 0;
  /** An error in a tick or a drawing: the game goes on with the next one instead of standing still for good. */
  onFault: (error: unknown, where: 'tick' | 'draw') => void = (e) => { console.error(e); };

  constructor(private update: () => void, private render: (alpha: number) => void) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.stepper.reset();
    const frame = (now: number) => {
      if (!this.running) return;
      const dt = (now - this.last) / 1000;
      this.last = now;
      this.fpsFrames++;
      this.fpsTimer += dt;
      if (this.fpsTimer >= 0.5) {
        this.fps = this.fpsFrames / this.fpsTimer;
        this.fpsFrames = 0;
        this.fpsTimer = 0;
      }
      this.handle = requestAnimationFrame(frame); // asked for first: nothing below can stop the next frame
      const steps = this.stepper.advance(dt * this.timeScale);
      for (let i = 0; i < steps; i++) this.guard('tick', this.update);
      this.guard('draw', () => this.render(this.stepper.alpha()));
    };
    this.handle = requestAnimationFrame(frame);
  }

  private guard(where: 'tick' | 'draw', f: () => void): void {
    try { f(); } catch (e) { this.onFault(e, where); }
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.handle);
  }
}
