import { clamp, damp } from '../math/Vector2';
import type { Tuning } from '../config/Tuning';

export const VIEW_W = 640;
export const VIEW_H = 360;

/**
 * World camera. `x,y` is the unshaken top-left in world space and is what
 * gameplay uses. Shake is a separate render-only offset so it can
 * never affect aiming or collision.
 */
export class Camera {
  x = 0;
  y = 0;
  /** Position at the start of the last tick: the renderer interpolates prev → x like the player. */
  prevX = 0;
  prevY = 0;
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
  /** Visible world size (VIEW / zoom). Zoom is a manual debug/tuning value only: never automatic. */
  viewW = VIEW_W;
  viewH = VIEW_H;
  zoom = 1;
  framingY = -20;

  setZoom(zoom: number): void {
    this.zoom = clamp(zoom, 0.5, 2);
    this.viewW = VIEW_W / this.zoom;
    this.viewH = VIEW_H / this.zoom;
  }

  constructor(public bounds = { x0: 0, y0: 0, x1: 4000, y1: 1000 }) {}

  snapTo(tx: number, ty: number): void {
    this.focusX = tx;
    this.focusY = ty;
    this.lookX = 0;
    this.lookY = 0;
    this.x = tx - this.viewW / 2;
    this.y = ty - this.viewH / 2 + this.framingY;
    this.clampToBounds();
    this.prevX = this.x;
    this.prevY = this.y;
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
   * @param fastMove true during wire / dash / air dash: tighter tracking
   * @param exact comes to rest exactly on the target (no dead zone, no look-ahead)
   */
  update(tx: number, ty: number, vx: number, vy: number, t: Tuning, dt: number, fastMove: boolean, exact = false): void {
    this.prevX = this.x;
    this.prevY = this.y;
    this.setZoom(t.cameraZoom);
    this.framingY = t.cameraFramingY;
    // dead zone around the focus point
    const dzx = exact ? 0 : t.cameraDeadzoneX, dzy = exact ? 0 : t.cameraDeadzoneY;
    if (tx > this.focusX + dzx) this.focusX = tx - dzx;
    if (tx < this.focusX - dzx) this.focusX = tx + dzx;
    if (ty > this.focusY + dzy) this.focusY = ty - dzy;
    if (ty < this.focusY - dzy) this.focusY = ty + dzy;

    const speed = Math.hypot(vx, vy);
    const speedFactor = clamp(speed / 300, 0, 1.6);
    if (exact) this.lookX = this.lookY = 0;
    const targetLookX = exact ? 0 : clamp(vx / 200, -1, 1) * t.cameraLookAhead * (1 + speedFactor * 0.5);
    const targetLookY = exact ? 0 : clamp(vy / 400, -1, 1) * t.cameraLookAhead * 0.5;
    this.lookX += (targetLookX - this.lookX) * damp(3.5 + speedFactor * 2, dt);
    this.lookY += (targetLookY - this.lookY) * damp(2.5, dt);

    const desiredX = this.focusX + this.lookX - this.viewW / 2;
    const desiredY = this.focusY + this.lookY - this.viewH / 2 + this.framingY;
    const rate = t.cameraSmoothing * (fastMove ? 1.8 : 1) * (1 + speedFactor * 0.6);
    this.x += (desiredX - this.x) * damp(rate, dt);
    this.y += (desiredY - this.y) * damp(rate * 0.9, dt);

    // never let the target leave the screen even at extreme speed
    const margin = 48;
    this.x = clamp(this.x, tx - this.viewW + margin, tx - margin);
    this.y = clamp(this.y, ty - this.viewH + margin, ty - margin);
    this.clampToBounds();
    this.updateShake();
  }

  /** The screen is taken along by something else (forced scroll): exactly there, and the follow camera picks up from it. */
  drive(x: number, y: number): void {
    this.prevX = this.x; this.prevY = this.y;
    this.x = x; this.y = y;
    this.clampToBounds();
    this.focusX = this.x + this.viewW / 2; this.focusY = this.y + this.viewH / 2 - this.framingY;
    this.lookX = this.lookY = 0;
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
    this.x = clamp(this.x, b.x0, Math.max(b.x0, b.x1 - this.viewW));
    this.y = clamp(this.y, b.y0, Math.max(b.y0, b.y1 - this.viewH));
  }

  /** Camera between the last two ticks (alpha = GameLoop interpolation factor), shake included. */
  viewAt(alpha: number): { x: number; y: number } {
    return {
      x: this.prevX + (this.x - this.prevX) * alpha + this.shakeX,
      y: this.prevY + (this.y - this.prevY) * alpha + this.shakeY,
    };
  }

  /** Internal screen pixel -> world (uses the unshaken camera). */
  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: this.x + sx / this.zoom, y: this.y + sy / this.zoom };
  }
}

/**
 * Pixel snap for one rendered frame. Rounding the player and the camera separately makes the
 * player's screen position flicker by 1px whenever the two fractions cross .5 at different
 * frames (micro-jitter while running). Here the player's world position is snapped first and
 * the camera is derived from the rounded *screen* offset, so the player sits still on screen
 * while the world scrolls in whole pixels.
 */
export function snapView(camX: number, camY: number, px: number, py: number): { cx: number; cy: number; px: number; py: number } {
  const spx = Math.round(px), spy = Math.round(py);
  return { cx: spx - Math.round(px - camX), cy: spy - Math.round(py - camY), px: spx, py: spy };
}
