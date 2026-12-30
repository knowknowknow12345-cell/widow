import { DROPS, type DropKind, type Drops } from '../combat/Drops';

type G = CanvasRenderingContext2D;
/** Recovery capsules as pixels: `.` nothing, letters into the palette. The large one is bigger and lit from inside. */
const SMALL = ['....kkkk....', '...ksSSmk...', '..kkkkkkkk..', '..kgGWGgdk..', '..kgWWGgdk..', '..kgWGGgdk..', '..kgGGGgdk..', '..kgGGgddk..', '..kkkkkkkk..', '...ksSSmk...', '....kkkk....'];
const LARGE = ['......kkkkkk......', '....kksSSSSmkk....', '...ksSSWWSSSmmk...', '...kkkkkkkkkkkk...', '..kaaGGGGGGGGaak..', '..kaGGWWGGGGGgak..', '..kaGWWWGWWGGgak..', '..kaGWWGGWWGGgak..', '..kaGWGWWWWWWgak..', '..kaGGGWWWWWWgak..', '..kaGGGGGWWGGgak..', '..kaGGGGGWWGggak..', '..kaaGGGGGGgggak..', '...kkkkkkkkkkkk...', '...ksSSSSSSmmmk...', '....kksSSSmmkk....', '......kkkkkk......'];
/** Special AT: a violet-blue case with a cut AT crystal standing in it. */
const SPECIAL = ['.....kkk.....', '....kSWSk....', '..kkkkkkkkk..', '..ksSSSSSmk..', '.kVk..C..kvk.', '.kVk.CWc.kvk.', '.kVkCWCcckvk.', '.kVkCWCcckvk.', '.kVkCCCcckvk.', '.kVkcCccbkvk.', '.kVk.ccb.kvk.', '.kVk..b..kvk.', '..ksSSSSSmk..', '..kkkkkkkkk..', '....ksSmk....', '.....kkk.....'];
const INK: Record<string, string> = { k: '#07130c', s: '#cfe0dc', S: '#8fa6a4', m: '#4f6266', g: '#22a552', d: '#0f6a34', G: '#48e07a', W: '#f0fff2', a: '#b4ffc4', V: '#8a4cff', v: '#4a2bb8', C: '#8fb8ff', c: '#5a6cff', b: '#3a2aa8' };
const cache = new Map<DropKind, HTMLCanvasElement>();
function art(kind: DropKind): HTMLCanvasElement {
  const hit = cache.get(kind); if (hit) return hit;
  const rows = kind === 'small' ? SMALL : kind === 'special' ? SPECIAL : LARGE, c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') { g.fillStyle = INK[ch]; g.fillRect(x, y, 1, 1); } }));
  cache.set(kind, c);
  return c;
}

/** In world coordinates (after the terrain, before her). */
export function drawDrops(g: G, d: Drops, alpha: number, clock: number): void {
  for (const it of d.items) {
    const left = DROPS.life - it.age, special = it.kind === 'special', big = it.kind === 'large' || special;
    if (left < DROPS.blink && Math.floor(it.age * (left < 1 ? 12 : 7)) % 2) continue;
    const x = Math.round(it.prevX + (it.box.x - it.prevX) * alpha + it.box.w / 2), y = Math.round(it.prevY + (it.box.y - it.prevY) * alpha + it.box.h), im = art(it.kind), t = clock + it.id;
    const r = (big ? 30 : 15) + Math.sin(t * 5) * (big ? 4 : 2);
    g.save();
    g.fillStyle = special ? '#7a5cff' : big ? '#7dff9a' : '#35c765';
    for (const [k, a] of [[1, 0.1], [0.66, 0.14], [0.36, 0.2]] as const) { g.globalAlpha = big ? a * 1.7 : a; g.beginPath(); g.arc(x, y - im.height / 2, r * k, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    g.drawImage(im, x - im.width / 2, y - im.height);
    if (big) for (let i = 0; i < 6; i++) { const q = (t * 0.7 + i / 6) % 1; g.globalAlpha = 1 - q; g.fillStyle = special ? (i % 2 ? '#c9a4ff' : '#8fc0ff') : i % 2 ? '#ffffff' : '#8dffa8'; g.fillRect(Math.round(x - 11 + ((i * 7) % 22)), Math.round(y - 4 - q * 30), 2, 2); }
    g.restore();
  }
}
