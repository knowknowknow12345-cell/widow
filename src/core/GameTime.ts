export const FIXED_DT = 1 / 60;

/** In-game time control: frame counter, hitstop and pause. Never blocks the main thread. */
export class GameTime {
  frame = 0;
  /** Gameplay seconds elapsed (excludes hitstop and pause). */
  elapsed = 0;
  hitstopFrames = 0;
  paused = false;

  /** Requests a hitstop; overlapping requests keep the longest one. */
  hitstop(frames: number): void {
    this.hitstopFrames = Math.max(this.hitstopFrames, Math.round(frames));
  }

  /** Returns true when gameplay simulation should advance this tick. */
  tick(): boolean {
    this.frame++;
    if (this.hitstopFrames > 0) {
      this.hitstopFrames--;
      return false;
    }
    this.elapsed += FIXED_DT;
    return true;
  }
}
