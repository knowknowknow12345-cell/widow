import data from '../../../assets/characters/stage03/foundry_rooms.json';
import type { Solid } from '../../physics/Collision';
import type { StageData } from '../../stages/StageData';
import { F, glow, hash, type G } from '../cheonhang/HarborDraw';
import { HarborTerrain, type Look, type TerrainKit } from '../cheonhang/HarborTerrain';
import { put } from './FoundryDraw';
import { drawFoundryStatic, foundryBounds } from './FoundryScenery';

const rust = (mat: string, o: Partial<Look> = {}): Look => ({ mat, top: ['#f0c79a', '#b27a4e', '#4a2f22'], side: ['#a8704a', '#38241b'], under: ['#8a5a3e', '#2b1c16'], ...o });
const LOOKS: Record<string, Look> = {
  plant: rust('plant', { top: ['#c79a78', '#7a5640', '#33241d'], side: ['#8a6048', '#2a1d18'], under: ['#7a543f', '#231814'] }),
  yard: rust('yard', { top: ['#e0c0a0', '#94725a', '#43322a'], joint: 96, drop: true }),
  scrap: rust('scrap', { top: ['#ffd8a4', '#d08a4c', '#5a3420'], side: ['#c07a44', '#3a2318'], joint: 24 }),
  steel: rust('steel', { top: ['#e6ddd2', '#a39488', '#443a34'], side: ['#93857a', '#322a26'], under: ['#7a6e64', '#28211e'], joint: 32 }),
  press: rust('press', { joint: 32, drop: true }),
  belt: rust('belt', { joint: 16 }),
  deck: rust('deck', { top: ['#f2e6d8', '#b8a898', '#4c423c'], side: ['#9c8c7e', '#362e2a'], joint: 24 }),
  machine: rust('machine', { top: ['#ffe2a8', '#e0a23e', '#5a3a1a'], side: ['#f0b85a', '#6a451c'], under: ['#c08a3a', '#3a2814'] }),
  furnace: rust('furnace', { top: ['#ffd0a0', '#d0773c', '#542a1a'], side: ['#c4703c', '#40221a'], under: ['#ff9a4a', '#5a2413'], joint: 32 }),
  lab: rust('lab', { top: ['#dbeaf0', '#8ea6b0', '#33424a'], side: ['#7f97a2', '#27333a'], under: ['#6b828c', '#1f292e'], joint: 64 }),
};
const PAINT = 4;

/** The solids of STAGE 03 that are pictures of their own. */
function solid(g: G, s: Solid, _ax: number, ay: number): boolean {
  if (s.skin === 'stack') {
    for (let y = s.y + s.h - 128, n = 0; y > s.y - 128; y -= 128, n++) if (y < ay + 256 && y + 128 > ay) put(g, `fbox${s.w}_${(Math.floor(hash(s.x / 16, 5) * PAINT) + n * 3) % PAINT}`, s.x, y);
    F(g, '#ffdcb0', s.x + 1, s.y, s.w - 2, 1);
    return true;
  }
  if (s.skin === 'crate') { put(g, 'crate64x48', s.x, s.y); F(g, '#ffe8c0', s.x, s.y, s.w, 1); return true; }
  if (s.skin === 'beam') { // lit from below: the thread holds here
    const { x, y, w, h } = s, b = y + h;
    F(g, '#0b0908', x - 1, y - 1, w + 2, h + 2); F(g, '#4a4a4c', x, y, w, h); F(g, '#8b959b', x, y, w, 2); F(g, '#2b3136', x + 3, y + 7, w - 6, h - 15);
    for (let xx = x + 8; xx < x + w - 12; xx += 26) { F(g, '#5e686f', xx, y + 5, 4, h - 11); F(g, '#0d2f33', xx + 7, b - 6, 14, 5); F(g, '#8ff0e6', xx + 8, b - 5, 12, 3); F(g, '#e8fffb', xx + 9, b - 5, 8, 1); glow(g, xx + 14, b - 3, 16, '120,240,228', 0.2, 3); }
    return true;
  }
  return false;
}

export const FOUNDRY_KIT: TerrainKit = {
  rooms: data.rooms, materials: data.materials, mat: data.mat, looks: LOOKS, closed: new Set(['heap', 'duct', 'crush', 'under', 'ante']),
  walk: ['#f4e6d6', '#a08874', '#33291f', '#94725a', '#6b5a52'], caps: ['#0b0807', '#4a352a', '#c0906c', '#241913', '#94725a', '#33251e'], props: drawFoundryStatic, bounds: foundryBounds, solid,
};

/** What hides a secret looks exactly like the ground around it: the same map once more with the covers filled in. */
export class StageCovers {
  private full: HarborTerrain;
  private seen: number[];
  constructor(private stage: StageData, kit: TerrainKit = FOUNDRY_KIT) {
    const covers = stage.covers ?? [];
    this.seen = covers.map(() => 1);
    this.full = new HarborTerrain({ ...stage, solids: [...stage.solids, ...covers.map((c, i): Solid => ({ id: 990000 + i, x: c.x, y: c.y, w: c.w, h: c.h, skin: c.look }))] }, kit);
  }
  /** `box` = her: a cover she is behind goes away, and comes back once she has left; one that waits for something (`until`) goes for good. */
  draw(g: G, box: { x: number; y: number; w: number; h: number }, v: { x: number; y: number; w: number; h: number }, dt: number, t: number, open: (id: string) => boolean = () => false): void {
    (this.stage.covers ?? []).forEach((c, i) => {
      const inside = c.until ? open(c.until) : box.x + box.w > c.x - 4 && box.x < c.x + c.w + 4 && box.y + box.h > c.y - 4 && box.y < c.y + c.h + 4;
      this.seen[i] += ((inside ? 0.05 : 1) - this.seen[i]) * Math.min(1, dt * (inside ? 7 : 3));
      const x0 = Math.max(c.x - 8, Math.floor(v.x)), y0 = Math.max(c.y - 8, Math.floor(v.y)), x1 = Math.min(c.x + c.w + 8, Math.ceil(v.x + v.w)), y1 = Math.min(c.y + c.h + 8, Math.ceil(v.y + v.h));
      if (x1 <= x0 || y1 <= y0) return;
      g.save();
      g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
      g.globalAlpha = this.seen[i];
      this.full.draw(g, x0, y0, x1 - x0, y1 - y0);
      g.globalAlpha = 1;
      g.restore();
      const k = (t * 0.33 + i * 0.37) % 1; // a breath of AT light through the seams now and then: something is behind it
      if (k < 0.3 && this.seen[i] > 0.7) { const a = Math.sin((k / 0.3) * Math.PI); F(g, `rgba(111,233,255,${(a * 0.5).toFixed(3)})`, c.x + c.w * 0.5 - 7, c.y + c.h * 0.5, 14, 1); F(g, `rgba(230,253,255,${(a * 0.6).toFixed(3)})`, c.x + c.w * 0.5 - 3, c.y + c.h * 0.5, 6, 1); }
    });
  }
}
