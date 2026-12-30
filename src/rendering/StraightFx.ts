import { loadArt } from './ArtLoader';
import type { GameWorld } from '../core/GameWorld';
import { GUN_LINE, STRAIGHT_FX, THRUST_FX, type ThrustFx } from '../config/WeaponFx';
import META from '../../assets/weapons/weapons.json';

const URLS = import.meta.glob('../../assets/weapons/*/effects/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cache = new Map<string, HTMLImageElement[]>();
function frames(kind: string): HTMLImageElement[] {
  let list = cache.get(kind);
  if (!list) {
    const n = THRUST_FX[kind as ThrustFx]?.frames ?? GUN_LINE.frames;
    list = Array.from({ length: n }, (_, i) => {
      const im = new Image(), key = Object.keys(URLS).find((k) => k.endsWith(`/${kind}/${String(i + 1).padStart(2, '0')}.png`));
      if (key) void loadArt(im, URLS[key]);
      return im;
    });
    cache.set(kind, list);
  }
  return list;
}
export const preloadStraightFx = (): void => { for (const k of STRAIGHT_FX) frames(k); };

/**
 * Thrusts and the gun: pixel for pixel, cut to the length the hit area has (`SpriteFx.reach`). A thrust keeps its
 * point (the near end is cut off), the gun's line keeps its muzzle end.
 */
export function drawStraightFx(g: CanvasRenderingContext2D, w: GameWorld, feetX: number, feetY: number): void {
  const size = META.fx as Record<string, { w: number; h: number }>;
  for (const s of w.fx.sprites) {
    if (!STRAIGHT_FX.has(s.kind)) continue;
    const im = frames(s.kind)[w.fx.spriteFrame(s)], m = size[s.kind];
    if (!im?.complete || !im.naturalWidth) continue;
    const x = Math.round(s.followTicks > 0 ? feetX + s.ox : s.x), y = Math.round(s.followTicks > 0 ? feetY + s.oy : s.y);
    g.save();
    g.translate(x, y);
    g.scale(s.facing, 1);
    if (s.kind === 'gunFlash') g.drawImage(im, -Math.floor(m.w / 2), -Math.floor(m.h / 2));
    else {
      const reach = Math.max(1, Math.round(s.reach ?? m.w)), n = Math.min(m.w, reach);
      if (s.kind === 'gunLine') g.drawImage(im, 0, 0, n, m.h, 0, -Math.floor(m.h / 2), n, m.h);
      else g.drawImage(im, m.w - n, 0, n, m.h, reach - n, -Math.floor(m.h / 2), n, m.h);
    }
    g.restore();
  }
}
