import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';

/** Seconds C has to be held to leave out a scene: a dash pressed out of the fight never does it. */
export const SKIP_HOLD = 0.9;
/** The note about it shows itself after the scene has run this long. */
const SHOW_AFTER = 1.2;

/** Leaving out a scene after the fight with Victor: hold C (the key that leaves out the scene before it). */
export class SkipHold {
  /** 0..1. */
  k = 0;
  private t = 0;
  private armed = false;

  get visible(): boolean { return this.t > SHOW_AFTER; }

  /** A new scene. */
  start(): void { this.k = 0; this.t = 0; this.armed = false; }

  /** One tick of a running scene; true in the tick it is left out. */
  update(input: InputState): boolean {
    this.t += FIXED_DT;
    const held = input.held('dash');
    if (!held) this.armed = true; // held on from before: counts only once it was let go
    this.k = held && this.armed ? this.k + FIXED_DT / SKIP_HOLD : 0;
    if (this.k < 1) return false;
    this.start();
    return true;
  }
}
