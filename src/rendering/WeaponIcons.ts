import { loadArt } from './ArtLoader';
import type { WeaponId } from '../combat/AttackData';

const URLS = import.meta.glob('../../assets/weapons/icons/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const cache = new Map<string, HTMLImageElement>();
export type WeaponIconId = WeaponId | 'charge';
function icon(id: string): HTMLImageElement {
  let im = cache.get(id);
  if (!im) {
    im = new Image();
    const key = Object.keys(URLS).find((k) => k.endsWith(`/${id}.png`));
    if (key) void loadArt(im, URLS[key]);
    cache.set(id, im);
  }
  return im;
}
export const preloadWeaponIcons = (): void => { for (const id of ['sword', 'spear', 'needle', 'gun', 'bind', 'charge']) icon(id); };

/** 28x28 icon, `k` whole times as large, centred on (x, y). */
export function drawWeaponIcon(g: CanvasRenderingContext2D, id: WeaponIconId, x: number, y: number, k = 1, alpha = 1): void {
  const im = icon(id);
  if (!im.complete || !im.naturalWidth) return;
  const s = g.imageSmoothingEnabled;
  g.save();
  g.imageSmoothingEnabled = false;
  g.globalAlpha *= alpha;
  g.drawImage(im, Math.round(x - 14 * k), Math.round(y - 14 * k), 28 * k, 28 * k);
  g.restore();
  g.imageSmoothingEnabled = s;
}

/** A small padlock for what is not hers yet. */
export function drawLock(g: CanvasRenderingContext2D, x: number, y: number, c: string): void {
  g.fillStyle = c;
  g.fillRect(x - 5, y - 1, 11, 8); g.fillRect(x - 3, y - 6, 2, 5); g.fillRect(x + 2, y - 6, 2, 5); g.fillRect(x - 2, y - 7, 5, 2);
  g.fillStyle = '#080914'; g.fillRect(x, y + 1, 1, 3);
}
