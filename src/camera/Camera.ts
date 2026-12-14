import { clamp, damp } from '../math/Vector2';
import type { Tuning } from '../config/Tuning';

export const VIEW_W = 640;
export const VIEW_H = 360;

/**
 * World camera. `x,y` is the unshaken top-left in world space and is what
 * gameplay (mouse aim) uses. Shake is a separate render-only offset so it can
 * never affect aiming or collision.
 */
export class Camera {
  x = 0;
  y = 0;
  shakeX = 0;
  shakeY = 0;
  private shakeTime = 0;
  private shakeDuration = 0;
  private shakeMag = 0;
  private lookX = 0;
  private lookY = 0;
  private focusX = 0;
  private focusY = 0;
  private seed = 1;

  constructor(public bounds = { x0: 0, y0: 0, x1: 4000, y1: 1000 }) {}

  snapTo(tx: number, ty: number): void {
    this.focusX = tx;
    this.focusY = ty;
    this.lookX = 0;
    this.lookY = 0;
    this.x = tx - VIEW_W / 2;
    this.y = ty - VIEW_H / 2 - 20;
    this.clampToBounds();
  }

  shake(magnitude: number, frames: number): void {
    if (magnitude <= 0) return;
    if (magnitude >= this.shakeMag * (this.shakeTime / Math.max(1, this.shakeDuration))) {
      this.shakeMag = magnitude;
      this.shakeDuration = frames;
      this.shakeTime = frames;
    }
  }

  /**
   * @param tx,ty target (player centre)
   * @param vx,vy target velocity (look ahead)
   * @param fastMove true during swing / wire dash: tighter tracking
   */
  update(tx: number, ty: number, vx: number, vy: number, t: Tuning, dt: number, fastMove: boolean): void {
    // dead zone around the focus point
    const dzx = t.cameraDeadzoneX, dzy = t.cameraDeadzoneY;
    if (tx > this.focusX + dzx) this.focusX = tx - dzx;
    if (tx < this.focusX - dzx) this.focusX = tx + dzx;
    if (ty > this.focusY + dzy) this.focusY = ty - dzy;
    if (ty < this.focusY - dzy) this.focusY = ty + dzy;

    const speed = Math.hypot(vx, vy);
    const speedFactor = clamp(speed / 300, 0, 1.6);
    const targetLookX = clamp(vx / 200, -1, 1) * t.cameraLookAhead * (1 + speedFactor * 0.5);
    const targetLookY = clamp(vy / 400, -1, 1) * t.cameraLookAhead * 0.5;
    this.lookX += (targetLookX - this.lookX) * damp(3.5 + speedFactor * 2, dt);
    this.lookY += (targetLookY - this.lookY) * damp(2.5, dt);

    const desiredX = this.focusX + this.lookX - VIEW_W / 2;
    const desiredY = this.focusY + this.lookY - VIEW_H / 2 - 20;
    const rate = t.cameraSmoothing * (fastMove ? 1.8 : 1) * (1 + speedFactor * 0.6);
    this.x += (desiredX - this.x) * damp(rate, dt);
    this.y += (desiredY - this.y) * damp(rate * 0.9, dt);

    // never let the target leave the screen even at extreme speed
    const margin = 48;
    this.x = clamp(this.x, tx - VIEW_W + margin, tx - margin);
    this.y = clamp(this.y, ty - VIEW_H + margin, ty - margin);
    this.clampToBounds();
    this.updateShake();
  }

  private updateShake(): void {
    if (this.shakeTime > 0) {
      this.shakeTime--;
      const k = this.shakeTime / Math.max(1, this.shakeDuration);
      const m = this.shakeMag * k;
      this.shakeX = (this.rand() * 2 - 1) * m;
      this.shakeY = (this.rand() * 2 - 1) * m;
    } else {
      this.shakeX = this.shakeY = 0;
      this.shakeMag = 0;
    }
  }

  private rand(): number {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private clampToBounds(): void {
    const b = this.bounds;
    this.x = clamp(this.x, b.x0, Math.max(b.x0, b.x1 - VIEW_W));
    this.y = clamp(this.y, b.y0, Math.max(b.y0, b.y1 - VIEW_H));
  }

  /** Integer render offset (pixel snap happens only here). */
  renderX(): number { return Math.round(this.x + this.shakeX); }
  renderY(): number { return Math.round(this.y + this.shakeY); }

  /** Internal screen pixel -> world (uses the unshaken camera). */
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.x + sx, y: this.y + sy };
  }
}
