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
    const fit = Math.min(cw / VIEW_W, ch / VIEW_H);
    const dpr = window.devicePixelRatio || 1;
    // integer scale in *device* pixels when possible for perfectly even pixels
    const devFit = fit * dpr;
    const scale = devFit >= 1 ? Math.floor(devFit) / dpr : fit;
    this.scale = scale;
    this.canvas.style.width = `${Math.round(VIEW_W * scale * 1000) / 1000}px`;
    this.canvas.style.height = `${Math.round(VIEW_H * scale * 1000) / 1000}px`;
  }

  /** Client (CSS px) -> internal canvas px, correct for any CSS size / letterbox. */
  toInternal(clientX: number, clientY: number): { x: number; y: number } {
    return clientToInternal(clientX, clientY, this.canvas.getBoundingClientRect());
  }
}

export function clientToInternal(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }):
  { x: number; y: number } {
  const x = ((clientX - rect.left) / Math.max(1, rect.width)) * VIEW_W;
  const y = ((clientY - rect.top) / Math.max(1, rect.height)) * VIEW_H;
  return { x: Math.max(0, Math.min(VIEW_W, x)), y: Math.max(0, Math.min(VIEW_H, y)) };
}
