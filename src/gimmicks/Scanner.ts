import { SCANNER } from '../config/AtParts';
import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { AT_ITEM } from './GimmickData';

/**
 * Scanner (AT 파츠 명세 6): while it is on, pings when an AT part or core she does not have yet is near,
 * faster the closer it is, through walls too. Nothing tells where it is. The story layer holds it while
 * she is not in control; a paused world does not tick at all.
 */
export class Scanner {
  hold = false;
  /** Distance to the nearest item in range (px), or null. */
  distance: number | null = null;
  /** Seconds since the last ping (the HUD icon blinks with it). */
  sincePing = Infinity;
  private wait = 0;

  constructor(private w: GameWorld) {}

  /** Seconds between two pings at this distance. */
  static interval(d: number): number { return SCANNER.near + (SCANNER.far - SCANNER.near) * Math.min(1, d / SCANNER.range); }

  update(): void {
    const w = this.w, p = w.player;
    this.distance = null;
    this.sincePing += FIXED_DT;
    if (!w.parts.has('scanner') || this.hold || p.dead) { this.wait = 0; return; }
    let d = Infinity;
    for (const it of w.gimmicks.atItems) if (!it.taken) d = Math.min(d, Math.hypot(it.x - p.cx, it.y - AT_ITEM.lift - p.cy));
    if (d > SCANNER.range) { this.wait = 0; return; }
    this.distance = d;
    this.wait += FIXED_DT;
    if (this.wait < Scanner.interval(d) && this.sincePing !== Infinity) return;
    this.wait = 0;
    this.sincePing = 0;
    w.sounds.push('scanPing');
  }
}
