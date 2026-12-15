import type { AnimationController } from '../animation/AnimationController';
import { CharacterRig } from '../animation/CharacterRig';
import { CLIPS, type Clip } from '../animation/Clips';
import { clipSocket } from '../animation/PoseQuery';
import { ATTACKS, WEAPONS, buildDashAttack, totalFrames, type AttackData } from '../combat/AttackData';
import type { GameWorld } from '../core/GameWorld';
import MANIFEST from '../../assets/characters/protagonist/parts/manifest.json';
import REFS from '../../assets/characters/protagonist/source/motion_refs/refs.json';

/** One reference pose (assets/characters/protagonist/source/motion_refs/refs.json). */
export interface RefPose { id: string; label: string; image: string; box: number[]; clip: string; t: number; flip?: boolean }
export const REF_POSES: RefPose[] = (REFS as { poses: RefPose[] }).poses;

const REF_URLS = import.meta.glob('../../assets/characters/protagonist/source/motion_refs/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const REF_IMAGES = new Map<string, HTMLImageElement>();
function refImage(file: string): HTMLImageElement | null {
  let im = REF_IMAGES.get(file);
  if (!im) {
    const url = Object.entries(REF_URLS).find(([k]) => k.endsWith(`/${file}`))?.[1];
    if (!url || typeof Image === 'undefined') return null;
    im = new Image();
    im.src = url;
    REF_IMAGES.set(file, im);
  }
  return im.complete && im.naturalWidth ? im : null;
}

/** Reference pose closest to clip time u of `clip` (null when the clip has none). */
export function refPoseFor(clip: string, u: number, loop: boolean): RefPose | null {
  let best: RefPose | null = null, bd = Infinity;
  for (const r of REF_POSES) {
    if (r.clip !== clip) continue;
    let d = Math.abs(r.t - u);
    if (loop) d = Math.min(d, 1 - d);
    if (d < bd) { bd = d; best = r; }
  }
  return best;
}

/** Attack whose animation is `clip` (basic, air, charge or dash attack of a weapon). */
export function attackForClip(clip: string, w: GameWorld): AttackData | null {
  for (const a of Object.values(ATTACKS)) if (a.clip === clip) return a;
  for (const wp of WEAPONS) {
    const d = buildDashAttack(wp, w.tuning, w.tuning.dashSpeed, false);
    if (d.clip === clip) return d;
  }
  return null;
}

/** Attack frame for clip time u (inverse of attackClipTime). */
export function frameAtClipTime(c: Clip, a: AttackData, u: number): number {
  const total = totalFrames(a), im = c.impact ?? a.startup / total;
  if (a.startup <= 0) return (u - im) / Math.max(1e-6, 1 - im) * total;
  return u < im ? (u / Math.max(1e-6, im)) * a.startup : a.startup + ((u - im) / Math.max(1e-6, 1 - im)) * (total - a.startup);
}

/**
 * 모션 검수 overlays (debug only, visual): part bounds, weapon socket and projectile spawn point,
 * the attack box of the previewed attack clip (solid while active), and the reference pose of the
 * current clip time drawn beside the character.
 */
export class MotionInspector {
  constructor(private w: GameWorld) {}

  /** The clip and time that own the body now (preview, combat overlay or movement). */
  current(anim: AnimationController): { clip: string; u: number } {
    if (anim.preview.clip) return { clip: anim.preview.clip, u: anim.preview.time };
    const up = this.w.combat.upperAnim();
    if (up && CLIPS[up.clip]) return { clip: up.clip, u: anim.upperU };
    return { clip: anim.baseClip, u: anim.baseU };
  }

  draw(g: CanvasRenderingContext2D, anim: AnimationController, fx: number, fy: number): void {
    const d = anim.display, f = anim.facing, rig = anim.rig;
    const W = (p: { x: number; y: number }) => CharacterRig.toWorld(p, fx, fy, f);
    if (d.partBounds) {
      g.lineWidth = 1;
      for (const part of rig.partsInDrawOrder()) {
        const m = (MANIFEST.parts as Record<string, { w: number; h: number }>)[part.image];
        if (!m) continue;
        const t = part.transform();
        const pts = [[0, 0], [m.w, 0], [m.w, m.h], [0, m.h]].map(([x, y]) => W(t.apply(x, y)));
        g.strokeStyle = 'rgba(80,200,255,0.55)';
        g.beginPath();
        pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.closePath();
        g.stroke();
      }
    }
    const { clip, u } = this.current(anim);
    const c = CLIPS[clip];
    const atk = c ? attackForClip(clip, this.w) : null;
    if (d.sockets) {
      const hand = W(rig.socket('handR')), handL = W(rig.socket('handL'));
      g.fillStyle = '#ffe040'; g.fillRect(Math.round(hand.x) - 2, Math.round(hand.y) - 2, 4, 4);
      g.fillStyle = '#40e0ff'; g.fillRect(Math.round(handL.x) - 1, Math.round(handL.y) - 1, 3, 3);
      if (atk?.projectile && c) {
        // where the logic spawns the projectile: the far hand at the clip's hit pose
        const s = W(clipSocket(clip, c.impact ?? 0.3, 'handR'));
        g.strokeStyle = '#ff4040';
        g.beginPath(); g.arc(s.x, s.y, 4, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(s.x - 6, s.y); g.lineTo(s.x + 6, s.y); g.moveTo(s.x, s.y - 6); g.lineTo(s.x, s.y + 6); g.stroke();
      }
    }
    if (d.attackPreview && atk && c) {
      const fr = frameAtClipTime(c, atk, u);
      const active = fr >= atk.startup && fr < atk.startup + atk.active;
      const p = this.w.player, cx = fx, cy = fy - p.box.h / 2;
      g.strokeStyle = active ? '#ff3060' : 'rgba(255,48,96,0.45)';
      g.setLineDash(active ? [] : [3, 3]);
      for (const b of atk.hitboxes) {
        const x = atk.omni ? cx + b.x : f > 0 ? cx + b.x : cx - b.x - b.w;
        g.strokeRect(Math.round(x) + 0.5, Math.round(cy + b.y) + 0.5, b.w, b.h);
      }
      g.setLineDash([]);
      g.fillStyle = '#ffd0e0'; g.font = '8px monospace'; g.textAlign = 'left';
      g.fillText(`${atk.id} f${fr.toFixed(1)} ${active ? 'ACTIVE' : ''}`, fx - 30, fy + 10);
    }
    if (d.refPose && c) {
      const r = refPoseFor(clip, u, c.loop);
      const im = r ? refImage(r.image) : null;
      if (r && im) {
        const [bx, by, bw, bh] = r.box;
        const k = 110 / Math.max(bw, bh);
        const ox = Math.round(fx + 60), oy = Math.round(fy - bh * k);
        g.fillStyle = 'rgba(20,12,30,0.8)'; g.fillRect(ox - 2, oy - 12, bw * k + 4, bh * k + 14);
        g.save();
        if (r.flip) { g.translate(ox + bw * k, oy); g.scale(-1, 1); g.drawImage(im, bx, by, bw, bh, 0, 0, bw * k, bh * k); }
        else g.drawImage(im, bx, by, bw, bh, ox, oy, bw * k, bh * k);
        g.restore();
        g.fillStyle = '#ffe0f0'; g.font = '8px monospace'; g.textAlign = 'left';
        g.fillText(`${r.id} ${r.label}`, ox, oy - 3);
      }
    }
  }
}
