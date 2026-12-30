import type { GameWorld } from '../core/GameWorld';
import type { AnimationController } from '../animation/AnimationController';
import { raycast } from '../physics/Raycast';
import { SPEAR_FRONT, SPEAR_TIP, heldArt } from './HeldWeapons';
import { PAL } from './Palette';
import { SWORD_HIDDEN, swordVisual, type SwordVisualState } from './SwordVisual';

interface Mote { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string }
interface Placed { x: number; y: number; ang: number; flip: number; scale: number; length: number; grip: number }

/**
 * The thread weapon in her hand: sword (assets/weapons/thread_sword.png, built by scripts/build_thread_sword.py),
 * spear and gun (scripts/build_thread_weapons.py, images in HeldWeapons).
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
  /** Length of the spear now: it grows and shrinks towards the key's value, never in one jump. */
  private len = 1;
  private lenMs = 0;
  private back = 0;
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
    const carried = prev.attackId === id ? this.carried : (prev.visible && prev.reveal >= 1 && prev.weapon === c.attack?.weapon);
    this.carried = carried;
    let now = swordVisual(c, this.w.tuning, this.w.time.hitstopFrames > 0 ? 0 : sub, carried);
    const held = this.w.player.scriptSword; // a scene has her hold it
    if (held > now.reveal) now = { visible: true, reveal: held, phase: held >= 1 ? 'hold' : this.held <= held ? 'form' : 'dissolve', attackId: now.visible ? now.attackId : id, weapon: 'sword' };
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

  /** Where the weapon was drawn this frame (null: not shown). */
  get blade(): Placed | null { return this.state.visible ? this.lastPlaced : null; }
  get visual(): SwordVisualState { return this.state; }

  draw(g: CanvasRenderingContext2D, anim: AnimationController, hand: { x: number; y: number; ang: number }, layer: 'front' | 'back', frame: number): void {
    const s = this.state;
    if (!s.visible || anim.weapon?.hide || layer !== this.layer) return;
    const wp = anim.weapon;
    const facing = anim.facing >= 0 ? 1 : -1;
    const art = heldArt(s.weapon, s.weapon === 'spear' ? this.spearLength(anim, hand, wp?.len ?? 1) : wp?.len ?? 1, this.w.tuning.swordLengthRatio);
    if (!art) return;
    const deg = Math.PI / 180;
    // `level`: the weapon's own direction (spear, gun); otherwise along the forearm
    const ang = wp?.level !== undefined ? (facing > 0 ? wp.level * deg : Math.PI - wp.level * deg) : hand.ang + ((wp?.angle ?? 0) * deg) * facing;
    const scale = art.scale;
    // dx along the blade, dy across it (mirrored with facing)
    const dx = (wp?.dx ?? 0) - (s.weapon === 'spear' ? this.back : 0), dy = (wp?.dy ?? 0) * facing;
    const x = hand.x + Math.cos(ang) * dx - Math.sin(ang) * dy;
    const y = hand.y + Math.sin(ang) * dx + Math.cos(ang) * dy;
    const placed: Placed = { x, y, ang, flip: facing, scale, length: art.w, grip: art.pivot[0] };
    this.lastPlaced = placed;
    const cut = Math.max(1, Math.round(art.w * s.reveal)); // revealed columns from the pommel
    g.save();
    g.translate(x, y);
    g.rotate(ang);
    g.scale(scale, scale * facing);
    const prevSmooth = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    g.drawImage(art.image, 0, 0, cut, art.h, -art.pivot[0], -art.pivot[1], cut, art.h);
    g.imageSmoothingEnabled = prevSmooth;
    if (s.phase === 'form' || s.phase === 'dissolve') {
      // the weave / unravel edge: a flickering seam of bright thread across the blade
      const ex = cut - art.pivot[0];
      const half = s.reveal < 0.3 ? 9 : 4; // across the guard while it forms, the blade after
      for (let i = -half; i <= half; i++) {
        if ((i + frame) % 3 === 0) continue;
        g.fillStyle = (i + frame) % 2 ? '#ffffff' : PAL.threadBright;
        g.fillRect(ex - 1 + ((i * 7 + frame) % 2), i - 0.5, 1, 1);
      }
    }
    g.restore();
    const c = this.w.combat;
    if (s.weapon === 'spear' && s.phase !== 'dissolve' && ((c.spearHeld && c.chargeRatio >= 1) || (c.attack?.kind === 'charge' && c.frame < c.attack.startup))) this.shine(g, placed, frame);
    if (s.phase === 'dissolve' && frame % 2 === 0) this.emit(placed, s.reveal, 2);
    if (s.phase === 'form' && frame % 2 === 0) this.emit(placed, s.reveal, 1);
  }

  /** Charged: a white star on the spear's point, threads running up the shaft to it. */
  private shine(g: CanvasRenderingContext2D, p: Placed, frame: number): void {
    const c = Math.cos(p.ang), s = Math.sin(p.ang), end = p.length - p.grip - 1;
    const x = Math.round(p.x + c * end), y = Math.round(p.y + s * end), r = 4 + (Math.floor(frame / 3) % 3) * 2;
    g.fillStyle = PAL.threadBright;
    for (let i = 0; i < 4; i++) {
      const u = end * (((frame * 0.05 + i / 4) % 1)), v = Math.sin(u * 0.3 + frame * 0.2) * 5;
      g.fillRect(Math.round(p.x + c * u - s * v), Math.round(p.y + s * u + c * v), 2, 1);
    }
    g.fillStyle = '#ffffff';
    g.fillRect(x - r, y, r * 2 + 1, 1); g.fillRect(x, y - r, 1, r * 2 + 1); g.fillRect(x - 1, y - 1, 3, 3);
  }

  /** Eased length factor; the point never goes into a wall she stands in front of. */
  private spearLength(anim: AnimationController, hand: { x: number; y: number }, want: number): number {
    const now = performance.now(), dt = Math.min(0.05, (now - this.lenMs) / 1000), held = this.w.time.paused || this.w.time.hitstopFrames > 0;
    if (now - this.lenMs > 150) this.len = Math.min(1, want);
    else if (!held) this.len += (want - this.len) * (1 - Math.exp(-dt * (want > this.len ? 90 : 16)));
    this.lenMs = now;
    const dir = anim.facing >= 0 ? 1 : -1, cx = this.w.player.cx, out = (hand.x - cx) * dir;
    const wall = raycast(this.w.collision, { x: cx, y: hand.y }, { x: dir, y: 0 }, out + SPEAR_FRONT * this.len);
    const room = wall ? wall.distance - out : Infinity;
    this.back = Math.max(0, SPEAR_TIP - room); // too close even for the head alone: the shaft slides back through her hands
    return wall ? Math.max(SPEAR_TIP, room) / SPEAR_FRONT : this.len;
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
    const len = p.length * p.scale;
    const along = reveal * len - p.grip * p.scale;
    for (let i = 0; i < n; i++) this.mote(p, along, (Math.random() - 0.5) * 6 * p.scale);
  }

  /** Whole remaining blade unravels into motes (an attack cut off). */
  private burst(p: Placed, reveal: number, n: number): void {
    const len = p.length * p.scale * reveal;
    for (let i = 0; i < n; i++) this.mote(p, Math.random() * len - p.grip * p.scale, (Math.random() - 0.5) * 5 * p.scale);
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
