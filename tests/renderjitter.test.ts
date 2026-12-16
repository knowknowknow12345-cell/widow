import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { FixedStepper } from '../src/core/GameLoop';
import { snapView } from '../src/camera/Camera';
import { makeWorld } from './helpers';

/**
 * "Micro-jitter while moving" (laptop report): simulate a display whose frames do not line up
 * with the 60Hz ticks, run right at full speed and measure what the screen shows each frame.
 * - player screen x: should stay put once the camera has caught up (any wobble reads as shimmer)
 * - background scroll per frame: should follow the real elapsed time (no 0px / double steps)
 */
function simulate(hz: number, jitterMs: number, mode: 'old' | 'new') {
  const w = makeWorld();
  const stepper = new FixedStepper();
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const right = InputState.of({ held: ['right'] });
  const screenX: number[] = [];
  const scrollErr: number[] = [];
  let lastCx: number | null = null;
  for (let f = 0; f < hz * 5; f++) { // 5 s: stays inside the 4000px test stage
    const dt = 1 / hz + (rnd() * jitterMs) / 1000;
    const steps = stepper.advance(dt);
    for (let i = 0; i < steps; i++) w.update(right);
    const a = stepper.alpha();
    const p = w.player, cam = w.camera;
    const px = p.prevX + (p.box.x - p.prevX) * a + p.box.w / 2;
    let cx: number, sx: number;
    if (mode === 'old') { // before: camera per tick, player interpolated, rounded separately
      cx = Math.round(cam.x + cam.shakeX);
      sx = Math.round(px) - cx;
    } else {
      const c = cam.viewAt(a);
      const v = snapView(c.x, c.y, px, 0);
      cx = v.cx;
      sx = v.px - v.cx;
    }
    if (f > hz * 2) { // camera has caught up with the run
      screenX.push(sx);
      if (lastCx !== null) scrollErr.push(Math.abs(cx - lastCx - w.tuning.runSpeed * dt));
    }
    lastCx = cx;
  }
  return {
    screenSpread: Math.max(...screenX) - Math.min(...screenX),
    maxScrollErr: Math.max(...scrollErr),
  };
}

describe('render jitter', () => {
  for (const [hz, jitter] of [[60, 1.5], [144, 0.5], [120, 0.5], [75, 0.5]] as const) {
    it(`${hz}Hz display (±${jitter}ms): player still on screen, background scrolls evenly`, () => {
      const before = simulate(hz, jitter, 'old');
      const after = simulate(hz, jitter, 'new');
      console.log(`${hz}Hz before`, before, 'after', after);
      expect(after.screenSpread).toBe(0);
      // whole-pixel scrolling can be off by under 1px from the exact distance, never by a tick's worth
      expect(after.maxScrollErr).toBeLessThan(1);
    });
  }
});
