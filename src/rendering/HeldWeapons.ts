import { loadArt } from './ArtLoader';
import SPEAR_BUTT from '../../assets/weapons/thread_spear/butt.png?url';
import SPEAR_SHAFT from '../../assets/weapons/thread_spear/shaft.png?url';
import TIP_URL from '../../assets/weapons/thread_spear/tip.png?url';
import GUN_URL from '../../assets/weapons/thread_gun/gun.png?url';
import SWORD_URL from '../../assets/weapons/thread_sword.png?url';
import SWORD_META from '../../assets/weapons/thread_sword.json';
import META from '../../assets/weapons/weapons.json';
import { STAND_HEIGHT } from '../config/CharacterScale';
import type { WeaponId } from '../combat/AttackData';

/** Image of a weapon as it is held this frame: `pivot` = the hand, +x = the way it points. */
export interface HeldArt { image: CanvasImageSource; w: number; h: number; pivot: readonly [number, number]; scale: number }

const load = (url: string): HTMLImageElement => { const im = new Image(); void loadArt(im, url); return im; };
let art: { sword: HTMLImageElement; gun: HTMLImageElement; butt: HTMLImageElement; shaft: HTMLImageElement; tip: HTMLImageElement } | null = null;
const images = () => (art ??= { sword: load(SWORD_URL), gun: load(GUN_URL), butt: load(SPEAR_BUTT), shaft: load(SPEAR_SHAFT), tip: load(TIP_URL) });
export const preloadHeldWeapons = (): void => { images(); };
const ok = (im: HTMLImageElement): boolean => im.complete && im.naturalWidth > 0;

/** Spear: px in front of the hand at `len` 1, and behind it. */
export const SPEAR_FRONT = 78;
export const SPEAR_TIP = META.spear.tip;
const SPEAR_BEHIND = 34;
const spears = new Map<number, HTMLCanvasElement>();

/** A spear of any length is the same threads: more periods of the braid between butt and tip, no stretched pixel. */
function spear(front: number): HTMLCanvasElement | null {
  const i = images(), M = META.spear;
  if (!ok(i.butt) || !ok(i.shaft) || !ok(i.tip)) return null;
  const w = SPEAR_BEHIND + Math.max(M.tip, Math.round(front));
  let c = spears.get(w);
  if (!c) {
    c = document.createElement('canvas');
    c.width = w; c.height = M.h;
    const g = c.getContext('2d')!, end = w - M.tip;
    g.drawImage(i.butt, 0, 0);
    for (let x = M.butt; x < end; x += M.shaft) { const n = Math.min(M.shaft, end - x); g.drawImage(i.shaft, 0, 0, n, M.h, x, 0, n, M.h); }
    g.drawImage(i.tip, end, 0);
    spears.set(w, c);
  }
  return c;
}

/** `len`: the key's `weapon.len` (sword: size; spear: length in front of the hand / 78 px). */
export function heldArt(id: WeaponId, len: number, swordRatio: number): HeldArt | null {
  const i = images();
  if (id === 'spear') {
    const c = spear(SPEAR_FRONT * len);
    return c && { image: c, w: c.width, h: c.height, pivot: [SPEAR_BEHIND, META.spear.cy + 0.5], scale: 1 };
  }
  if (id === 'gun') return ok(i.gun) ? { image: i.gun, w: META.gun.w, h: META.gun.h, pivot: META.gun.pivot as [number, number], scale: 1 } : null;
  if (id !== 'sword' || !ok(i.sword)) return null;
  const s = SWORD_META as { w: number; h: number; length: number; pivot: number[] };
  return { image: i.sword, w: s.w, h: s.h, pivot: s.pivot as [number, number], scale: (swordRatio * STAND_HEIGHT / s.length) * len };
}
