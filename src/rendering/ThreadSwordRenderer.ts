import type { GameWorld } from '../core/GameWorld';
import type { AnimationController } from '../animation/AnimationController';
import SWORD_URL from '../../assets/weapons/thread_sword.png?url';
import SWORD_META from '../../assets/weapons/thread_sword.json';
import { STAND_HEIGHT } from '../config/CharacterScale';
import { PAL } from './Palette';
import { SWORD_HIDDEN, swordVisual, type SwordVisualState } from './SwordVisual';

const META = SWORD_META as { w: number; h: number; length: number; pivot: number[] };
let image: HTMLImageElement | null = null;
function swordImage(): HTMLImageElement {
  if (!image) { image = new Image(); image.src = SWORD_URL; }
  return image;
}
export const preloadThreadSword = (): void => { swordImage(); };

interface Mote { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string }
interface Placed { x: number; y: number; ang: number; flip: number; scale: number }

/**
 * The thread sword sprite (assets/weapons/thread_sword.png, built by scripts/build_thread_sword.py).
 * Visual only: hit boxes, frames and recovery come from AttackData as before.
 *
 * Placement per frame: the grip pivot (meta `pivot`, not the image centre) sits on the far hand
 * socket plus the key's dx/dy; it points along the forearm + the key's `weapon.angle` (the two-hand
 * grip keeps the keyed direction, `anim.weaponRot`); facing left mirrors it (flip across the blade
 * axis, so the guard curls stay mirrored, not rotated). Size = swordLengthRatio x 96 px x key `len`.
 * Its own little thread motes (forming / unravelling) live here, render side, in world space.
 */
export class ThreadSwordRenderer {
  private state: SwordVisualState = SWORD_HIDDEN;
  private lastPlaced: Placed | null = null;
  private motes: Mote[] = [];
  private lastMs = 0;
  /** layer the sword is drawn on this frame (set by `update`) */
  layer: 'front' | 'back' = 'front';

  constructor(private w: GameWorld) {}

  /** Advance the visual state once per render frame (before drawing either layer). */
  update(anim: AnimationController, sub: number): void {
    const c = this.w.combat;
    const prev = this.state;
    const id = c.attacksStarted;
    // a new attack takes over a whole sword when the previous one was still fully formed (combo)
    const carried = prev.attackId === id ? this.carried : (prev.visible && prev.reveal >= 1);
    this.carried = carried;
    let now = swordVisual(c, this.w.tuning, this.w.time.hitstopFrames > 0 ? 0 : sub, carried);
    const held = this.w.player.scriptSword; // a scene has her hold it
    if (held > now.reveal) now = { visible: true, reveal: held, phase: held >= 1 ? 'hold' : this.held <= held ? 'form' : 'dissolve', attackId: now.visible ? now.attackId : id };
    this.held = held;
    // cut off (hit, death, cancel, state change): unravel at once into motes, nothing stays drawn
    // (a finished unravel leaves only a few motes at the grip)
    if (prev.visible && !now.visible && this.lastPlaced) this.burst(this.lastPlaced, prev.reveal, prev.reveal > 0.3 ? 12 : 3);
    this.state = now;
    this.layer = anim.weapon?.layer === 'back' ? 'back' : 'front';
    if (!now.visible) this.lastPlaced = null;
  }
  private carried = false;
  private held = 0;

  get visual(): SwordVisualState { return this.state; }

  draw(g: CanvasRenderingContext2D, anim: AnimationController, hand: { x: number; y: number; ang: number }, layer: 'front' | 'back', frame: number): void {
    const s = this.state;
    if (!s.visible || anim.weapon?.hide || layer !== this.layer) return;
    const im = swordImage();
    if (!im.complete || im.naturalWidth === 0) return;
    const wp = anim.weapon;
    const facing = anim.facing >= 0 ? 1 : -1;
    const ang = hand.ang + ((wp?.angle ?? 0) * Math.PI / 180) * facing;
    const scale = (this.w.tuning.swordLengthRatio * STAND_HEIGHT / META.length) * (wp?.len ?? 1);
    // dx along the blade, dy across it (mirrored with facing)
    const dx = wp?.dx ?? 0, dy = (wp?.dy ?? 0) * facing;
    const x = hand.x + Math.cos(ang) * dx - Math.sin(ang) * dy;
    const y = hand.y + Math.sin(ang) * dx + Math.cos(ang) * dy;
    const placed: Placed = { x, y, ang, flip: facing, scale };
    this.lastPlaced = placed;
    const cut = Math.max(1, Math.round(META.w * s.reveal)); // revealed columns from the pommel
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(scale, scale * facing);
    const prevSmooth = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    g.drawImage(im, 0, 0, cut, META.h, -META.pivot[0], -META.pivot[1], cut, META.h);
    g.imageSmoothingEnabled = prevSmooth;
    if (s.phase === 'form' || s.phase === 'dissolve') {
      // the weave / unravel edge: a flickering seam of bright thread across the blade
      const ex = cut - META.pivot[0];
      const half = s.reveal < 0.3 ? 9 : 4; // across the guard while it forms, the blade after
      for (let i = -half; i <= half; i++) {
        if ((i + frame) % 3 === 0) continue;
        g.fillStyle = (i + frame) % 2 ? '#ffffff' : PAL.threadBright;
        g.fillRect(ex - 1 + ((i * 7 + frame) % 2), i - 0.5, 1, 1);
      }
    }
    g.restore();
    if (s.phase === 'dissolve' && frame % 2 === 0) this.emit(placed, s.reveal, 2);
    if (s.phase === 'form' && frame % 2 === 0) this.emit(placed, s.reveal, 1);
  }

  /** Thread motes: drawn every frame (after the sword), they outlive it. */
  drawMotes(g: CanvasRenderingContext2D): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : 0;
    const dt = this.lastMs ? Math.min(0.05, (nowMs - this.lastMs) / 1000) : 1 / 60;
    this.lastMs = nowMs;
    const frozen = this.w.time.paused || this.w.timeScale === 0;
    for (const m of this.motes) {
      if (!frozen) { m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 40 * dt; }
      if (m.life <= 0) continue;
      g.globalAlpha = Math.min(1, m.life / m.max + 0.2);
      g.fillStyle = m.color;
      g.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
    }
    g.globalAlpha = 1;
    this.motes = this.motes.filter((m) => m.life > 0);
  }

  /** Motes at the reveal edge (sword space -> world). */
  private emit(p: Placed, reveal: number, n: number): void {
    const len = META.length * p.scale;
    const along = reveal * len - META.pivot[0] * p.scale;
    for (let i = 0; i < n; i++) this.mote(p, along, (Math.random() - 0.5) * 6 * p.scale);
  }

  /** Whole remaining blade unravels into motes (an attack cut off). */
  private burst(p: Placed, reveal: number, n: number): void {
    const len = META.length * p.scale * reveal;
    for (let i = 0; i < n; i++) this.mote(p, Math.random() * len - META.pivot[0] * p.scale, (Math.random() - 0.5) * 5 * p.scale);
  }

  private mote(p: Placed, along: number, across: number): void {
    const c = Math.cos(p.ang), s = Math.sin(p.ang);
    const x = p.x + c * along - s * across * p.flip, y = p.y + s * along + c * across * p.flip;
    const max = 0.18 + Math.random() * 0.14;
    this.motes.push({
      x, y, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 30, life: max, max,
      color: Math.random() < 0.35 ? '#ffffff' : (Math.random() < 0.5 ? PAL.threadBright : PAL.thread),
    });
    if (this.motes.length > 80) this.motes.shift();
  }
}
