import data from '../../../assets/characters/stage02/victor.json';
import { FIXED_DT } from '../../core/GameTime';
import type { GameWorld } from '../../core/GameWorld';
import type { Enemy } from '../../enemies/Enemy';
import { victorState } from '../../enemies/VictorAI';
import { readySheet, sheet } from '../StageArt';
import { F, hash, type G } from './HarborDraw';

const FRAMES = data.frames as unknown as readonly (readonly [number, number, number, number, number, number])[];
const CLIPS = data.clips as unknown as Record<string, { fps: number; loop: boolean; frames: number[] }>;

/** Frame of a clip at `t` seconds. */
export function clipFrame(clip: string, t: number): number {
  const c = CLIPS[clip] ?? CLIPS.idle, i = Math.floor(t * c.fps);
  return c.frames[c.loop ? i % c.frames.length : Math.min(i, c.frames.length - 1)];
}

const tints = new Map<string, HTMLCanvasElement>();
/** The whole sheet as a one-colour silhouette (made once per colour). */
function tinted(color: string): HTMLCanvasElement {
  let c = tints.get(color);
  if (!c) {
    const im = sheet(data.src);
    c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const g = c.getContext('2d')!;
    g.drawImage(im, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    if (readySheet(data.src)) tints.set(color, c);
  }
  return c;
}

/** Clips in which gravity gathers around him. */
const GATHER = new Set(['lift', 'liftHold', 'chargePrep', 'chargeHold', 'coil', 'hover', 'command', 'airPrep', 'airPrepHold', 'burst', 'stagger']);
const FAST = 330;

/**
 * Victor Cross on the stage (STAGE 02 보스전 명세 5–7, 18, 46). Reads state only. His own colour is purple; while
 * the sword guard holds he flickers between his picture and a purple one, and never disappears.
 */
export class VictorSprite {
  constructor(private w: GameWorld) {}

  private put(g: G, id: number, src: CanvasImageSource): void {
    const [sx, sy, w, h, ox, oy] = FRAMES[id];
    g.drawImage(src, sx, sy, w, h, ox, oy, w, h);
  }

  /** At his feet (origin already moved there), under everything else of him. */
  drawBehind(g: G, e: Enemy, t: number): void {
    const s = victorState(e), id = clipFrame(s.clip, s.clipT), v = Math.hypot(e.vel.x, e.vel.y);
    if (!e.down && v > FAST) { // where he was a moment ago
      for (let i = 4; i > 0; i--) {
        const k = i * 2.1 * FIXED_DT;
        g.save();
        g.globalAlpha = 0.42 - i * 0.075;
        g.translate(Math.round(-e.vel.x * k), Math.round(-e.vel.y * k));
        g.scale(e.facing, 1);
        this.put(g, id, tinted(i % 2 ? '#7a4fd8' : '#3b1f78'));
        g.restore();
      }
    }
    const heavy = !e.down && GATHER.has(s.clip), air = !e.down && e.floating && e.phase === 1;
    if (heavy || air) this.field(g, e, t, heavy ? Math.min(1, s.clipT * 3 + 0.35) : 0.55);
  }

  /** Dark rings that close in on him, and grains that rise instead of falling. */
  private field(g: G, e: Enemy, t: number, k: number): void {
    const cy = -e.box.h * 0.5;
    g.save();
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const u = 1 - ((t * 0.9 + i / 3) % 1), r = 34 + u * 46;
      g.globalAlpha = k * (1 - u) * 0.75;
      g.strokeStyle = i % 2 ? '#7a4fd8' : '#b48cff';
      g.beginPath(); g.ellipse(0, Math.round(cy), r, r * 0.94, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#0c0618';
      g.beginPath(); g.ellipse(0, Math.round(cy), r + 2, r * 0.94 + 2, 0, 0, Math.PI * 2); g.stroke();
    }
    for (let i = 0; i < 16; i++) {
      const h = hash(i, 7), u = (t * (0.55 + h * 0.7) + h) % 1, x = (hash(i, 3) - 0.5) * 92 * (1 - u * 0.35);
      g.globalAlpha = k * Math.sin(u * Math.PI);
      F(g, i % 3 ? '#8f62ea' : '#e0ccff', x, -u * e.box.h * 1.12 + 4, i % 4 ? 1 : 2, i % 4 ? 2 : 2);
    }
    g.restore();
  }

  draw(g: G, e: Enemy): void {
    const s = victorState(e), id = clipFrame(s.clip, s.clipT), guard = e.guard, on = !!guard?.active && !e.down;
    this.drawBehind(g, e, performance.now() / 1000);
    g.save();
    g.scale(e.facing, 1);
    // hit: one white flash; sword guard: he flickers purple at an even beat; the last moments of it faster
    const beat = on ? Math.floor(guard!.left / ((guard!.left < 0.2 ? 2 : 4) * FIXED_DT)) % 2 === 0 : false;
    if (e.flash > 3) this.put(g, id, tinted('#ffffff'));
    else {
      if (beat) g.globalAlpha = 0.62;
      this.put(g, id, sheet(data.src));
      if (beat) { g.globalAlpha = 0.5; this.put(g, id, tinted('#b48cff')); }
    }
    g.restore();
    if (on) this.guardMark(g, e, guard!.left / guard!.total);
  }

  /** What is left of the sword guard: a thin arc over his head, running out. */
  private guardMark(g: G, e: Enemy, k: number): void {
    const y = -e.box.h - 14, n = 13;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (1.18 + (0.64 * i) / (n - 1)), lit = i / (n - 1) <= k;
      F(g, '#0c0618', Math.cos(a) * 26 - 1, y + 24 + Math.sin(a) * 24 - 1, 4, 4);
      F(g, lit ? '#d9c8ff' : '#4a2f86', Math.cos(a) * 26, y + 24 + Math.sin(a) * 24, 2, 2);
    }
  }

  /** The path of his charge / air dash while its direction is fixed (world space, under him). */
  drawTelegraph(g: G, e: Enemy, t: number): void {
    const s = victorState(e), room = this.w.gimmicks.bossRoom;
    if (!room || e.down || s.step !== 'prepare' || !s.locked) return;
    const blink = 0.55 + 0.45 * Math.sin(t * 26);
    if (s.mode === 'charge') {
      const x0 = e.cx, x1 = s.dir > 0 ? room.x1 : room.x0, a = Math.min(x0, x1), w = Math.abs(x1 - x0), y = room.floor;
      g.globalAlpha = 0.16; F(g, '#ff3b4e', a, y - 90, w, 90);
      g.globalAlpha = 0.35 + 0.5 * blink; F(g, '#ff3b4e', a, y - 3, w, 3); F(g, '#ff3b4e', a, y - 90, w, 1);
      for (let i = 0; i * 26 < w - 12; i++) this.arrow(g, x0 + s.dir * (14 + i * 26 + ((t * 90) % 26)), y - 45, s.dir, 0);
      g.globalAlpha = 1;
    } else if (s.mode === 'airDash') {
      const a = Math.atan2(s.to.y - e.cy, s.to.x - e.cx), len = Math.hypot(s.to.x - e.cx, s.to.y - e.cy) + 26, half = 38;
      g.save();
      g.translate(Math.round(e.cx), Math.round(e.cy));
      g.rotate(a);
      g.globalAlpha = 0.17; g.fillStyle = '#ff3b4e'; g.fillRect(0, -half, len, half * 2);
      g.globalAlpha = 0.35 + 0.5 * blink; g.fillRect(0, -half, len, 1); g.fillRect(0, half, len, 1); g.fillRect(len, -half, 1, half * 2);
      for (let i = 0; i * 30 < len - 16; i++) this.arrow(g, 10 + i * 30 + ((t * 120) % 30), 0, 1, 0);
      g.restore();
      g.globalAlpha = 1;
    }
  }

  private arrow(g: G, x: number, y: number, dir: number, _r: number): void {
    for (let i = 0; i < 7; i++) { F(g, '#ff8a94', x - dir * i, y - i, 2, 1); F(g, '#ff8a94', x - dir * i, y + i, 2, 1); }
  }
}
