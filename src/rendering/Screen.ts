import { VIEW_H, VIEW_W } from '../camera/Camera';

/**
 * Keeps a 640x360 canvas crisp: integer scaling when it fits, otherwise
 * fractional fit-to-container (small previews). Letterboxing is the container
 * background. Also converts client coordinates to internal canvas pixels.
 */
export class Screen {
  scale = 1;
  constructor(public canvas: HTMLCanvasElement, private container: HTMLElement) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(container);
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize(): void {
    const cw = this.container.clientWidth;
    const ch = this.container.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    const scale = chooseScale(cw, ch, window.devicePixelRatio || 1);
    this.scale = scale;
    this.canvas.style.width = `${Math.round(VIEW_W * scale * 1000) / 1000}px`;
    this.canvas.style.height = `${Math.round(VIEW_H * scale * 1000) / 1000}px`;
  }

  /** Client (CSS px) -> internal canvas px, correct for any CSS size / letterbox. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    return clientToInternal(clientX, clientY, this.canvas.getBoundingClientRect());
  }
}

/**
 * Integer scale in *device* pixels (perfectly even pixels) when it fills at
 * least 75% of the available size; otherwise a fractional fit (nearest-neighbour,
 * slightly uneven pixels) so the game doesn't shrink to a tiny box, e.g. when
 * the debug panel takes part of a 1280px window.
 */
export function chooseScale(cw: number, ch: number, dpr: number): number {
  const fit = Math.min(cw / VIEW_W, ch / VIEW_H);
  const devFit = fit * dpr;
  const intDev = Math.floor(devFit);
  if (intDev >= 1 && intDev / devFit >= 0.75) return intDev / dpr;
  return fit;
}

export function clientToInternal(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }):
  { x: number; y: number } {
  const x = ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
  const y = ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;
  return { x: Math.max(0, Math.min(VIEW_W, x)), y: Math.max(0, Math.min(VIEW_H, y)) };
}
