import type { AtItemId } from '../config/AtParts';

/**
 * AT parts and the AT core as things (AT 파츠 명세 15), all code-drawn pixels: a small metal casing whose
 * outline differs per part, condensed energy in the middle and the part's own mark over it. One 34×34
 * picture per item, used in the world, on the cards and in the customising screen.
 */
type G = CanvasRenderingContext2D;
const SIZE = 34;

interface Look { shape: 'oct' | 'dia' | 'hex' | 'square' | 'round' | 'waist'; color: string; light: string; accent?: string; dark: string; mark: string[] }

// 13×13 marks: # colour of the light, o the accent, + white, . nothing
const LOOK: Record<string, Look> = {
  scanner: { shape: 'round', color: '#4fd6e8', light: '#c8fbff', dark: '#0e3a4a', mark: [
    '....#####....', '..##.....##..', '.#....+....#.', '.#..##+##..#.', '#..#..+..#..#', '#.#...+...#.#', '#.#..+++..#.#', '#.#...+...#.#', '#..#.....#..#', '.#..#####..#.', '.#.........#.', '..##.....##..', '....#####....'] },
  deflector: { shape: 'hex', color: '#ff9ac8', light: '#ffe3f1', dark: '#5a1c3e', mark: [
    '...........++', '.########.++.', '.#......#++..', '.#.....++#...', '.#....++.#...', '.#...++..#...', '.#..++...#...', '.#.++....#...', '..++....#....', '.+++...#.....', '++..###......', '+....#.......', '.............'] },
  ricochet: { shape: 'dia', color: '#ffc94a', light: '#fff2c0', dark: '#5a3c0a', mark: [
    '............+', '#...........+', '##.........++', '.##.......##+', '..##.....##..', '...##...##...', '....##.##....', '.....###.....', '......#......', '.............', '+++++++++++++', '.+.+.+.+.+.+.', '.............'] },
  refresh: { shape: 'round', color: '#5ee8a0', light: '#d8ffe8', dark: '#0e4a2e', mark: [
    '.......+.....', '....####+....', '..##...+++...', '.##.....+....', '.#...........', '#...........#', '#...........#', '...........#.', '....+.....##.', '...+++...##..', '....+####....', '.....+.......', '.............'] },
  repeater: { shape: 'oct', color: '#ff4fa8', light: '#ffd0e8', dark: '#5a1238', mark: [
    '..##.....##..', '.#..#...#..#.', '#....#.#....#', '......+......', '#....#.#....#', '.#..#...#..#.', '..##.....##..', '.#..#...#..#.', '#....#.#....#', '......+......', '#....#.#....#', '.#..#...#..#.', '..##.....##..'] },
  reverse: { shape: 'waist', color: '#2fd0c4', light: '#ff8cca', accent: '#7ff5ea', dark: '#0c3a40', mark: [
    '........#....', '........##...', '..########+..', '.##########+.', '.#......##...', '.#......#....', '......+......', '....o......o.', '...oo......o.', '.+oooooooooo.', '..+oooooooo..', '...oo........', '....o........'] },
  release: { shape: 'dia', color: '#ff8a5a', light: '#ffe0d0', dark: '#5a2410', mark: [
    '.......####..', '......#....#.', '.....#......#', '...+..#.....#', '.+..+......#.', '......+...#..', '..+.....+.#..', '..#...+......', '.#......+..+.', '#.....#..+...', '#......#.....', '.#....#......', '..####.......'] },
  gill: { shape: 'hex', color: '#5a9cff', light: '#d8e8ff', dark: '#12285a', mark: [
    '..........##.', '.........#..#', '..##.....#..#', '.#..#.....##.', '.#..#........', '..##.....+...', '.............', '#..#..#......', '.#..#..#..++.', '.#..#..#..++.', '.#..#..#.....', '#..#..#...+..', '.............'] },
  absorber: { shape: 'square', color: '#ff9a3c', light: '#ffe2b8', accent: '#c4ccd8', dark: '#3a3f4a', mark: [
    'ooooooooooooo', '.o.........o.', '..#########..', '...#.....#...', '..#...+...#..', '.#...+++...#.', '..#...+...#..', '...#.....#...', '..#########..', '.#.........#.', '..#########..', '.o.........o.', 'ooooooooooooo'] },
  accelerator: { shape: 'waist', color: '#4a9cff', light: '#d6ecff', accent: '#dfe6f0', dark: '#1a2c50', mark: [
    '.............', '.#...#...oooo', '..#...#..oooo', '...#...#.oo++', '....#...#oo++', '.....#...#o++', '......#...#++', '.....#...#o++', '....#...#oo++', '...#...#.oo++', '..#...#..oooo', '.#...#...oooo', '.............'] },
  recycler: { shape: 'round', color: '#a45cff', light: '#7dff9a', accent: '#d8b4ff', dark: '#2c1450', mark: [
    '......o......', '....oooo.....', '...o..o..#...', '..o......##..', '.o...++..###.', '.o..+..+..#..', 'ooo.+..+..#..', '.o..+..+..#..', '.....++..#...', '..#.....#....', '...#..o......', '....#oooo....', '......o......'] },
  phantom: { shape: 'oct', color: '#ff6ac8', light: '#ffe0f4', accent: '#a83e8c', dark: '#3a1240', mark: [
    '......o...#..', '....o....###.', '..o...o..###.', '....o....##..', '.o....o.####.', '...o...o.####', '.o...o..##+#.', '...o...o.###.', '..o...o..###.', '....o....#.#.', '..o...o.##.#.', '....o...#..##', '.o....o.#...#'] },
  carapace: { shape: 'hex', color: '#f4a8d0', light: '#ffffff', accent: '#ff5aa8', dark: '#4a1c3c', mark: [
    '....#####....', '..##..o..##..', '.#....o....#.', '.#...ooo...#.', '#...o...o...#', '#..o..+..o..#', '#ooo.+++.ooo#', '#..o..+..o..#', '#...o...o...#', '.#...ooo...#.', '.#....o....#.', '..##..o..##..', '....#####....'] },
  superconductor: { shape: 'square', color: '#3fd0c8', light: '#f2ffff', accent: '#b8c4d0', dark: '#0e3438', mark: [
    'oo.#######.oo', 'o.#.......#.o', '.#..#####..#.', '#..#.....#..#', '#.#..+++..#.#', '#.#.+...+.#.#', '#.#.+.+.+.#.#', '#.#.+...+.#.#', '#.#..+++..#.#', '#..#.....#..#', '.#..#...#..#.', 'o.#.#...#.#.o', 'oo..#...#..oo'] },
  core: { shape: 'dia', color: '#ff5ab4', light: '#ffffff', dark: '#5a1048', mark: [] },
};

const cache = new Map<string, HTMLCanvasElement>();
const isCore = (id: string): boolean => id.startsWith('core');

/** Half width of the casing at row y (−15..15). */
function half(shape: Look['shape'], y: number): number {
  const a = Math.abs(y);
  switch (shape) {
    case 'round': return Math.sqrt(Math.max(0, 15.5 * 15.5 - y * y));
    case 'dia': return a > 15 ? 0 : Math.min(15, 19 - a);
    case 'hex': return a > 14 ? 0 : Math.min(15, 22 - a);
    case 'waist': return a > 14 ? 0 : a > 12 ? 12 : Math.min(15, 11 + a * 0.4);
    case 'square': return a > 14 ? 0 : a > 12 ? 11 : 14;
    default: return a > 14 ? 0 : Math.min(14, 21 - a);
  }
}

function picture(id: string): HTMLCanvasElement {
  const key = isCore(id) ? 'core' : id, hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!, L = LOOK[key] ?? LOOK.scanner, m = SIZE / 2;
  const P = (col: string, x: number, y: number, w = 1, h = 1): void => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  if (key === 'core') {
    // a cut crystal between four metal claws
    for (let y = -15; y <= 15; y++) {
      const w = Math.floor((15 - Math.abs(y)) * 0.72);
      for (let x = -w; x <= w; x++) {
        const edge = Math.abs(x) >= w - 0.5, d = Math.abs(x) + Math.abs(y) * 0.7;
        P(edge ? '#2a0a26' : d < 3 ? '#ffffff' : x < 0 ? (y < 0 ? '#ffc4e6' : '#ff7ac4') : y < 0 ? '#ff5ab4' : '#b8287e', m + x, m + y);
      }
    }
    for (let i = 0; i < 9; i++) { P('#ffffff', m - 1 - Math.floor(i * 0.4), m - 10 + i, 1, 1); P('#7a1858', m + 2 + Math.floor(i * 0.4), m + 2 + i, 1, 1); }
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) for (let i = 0; i < 7; i++) {
      const x = m + sx * (15 - i), y = m + sy * (8 + i);
      P('#0b0d14', x - 1, y - 1, 3, 3); P(sy < 0 ? '#dfe6f0' : '#7d889a', x, y, 1, 1); P('#97a2b4', x, y + 1, 1, 1);
    }
    cache.set(key, c);
    return c;
  }
  for (let y = -16; y <= 16; y++) {
    const w = Math.floor(half(L.shape, y));
    if (w <= 0) continue;
    for (let x = -w; x <= w; x++) {
      const inner = half(L.shape, y * 1.26 + 0) * 0.79, edge = Math.abs(x) >= w - 0.5 || Math.floor(half(L.shape, y + Math.sign(y))) < Math.abs(x);
      const metal = Math.abs(x) > inner || Math.abs(y) > 11.6;
      const r = Math.hypot(x, y);
      P(edge ? '#0b0d14' : metal ? (x + y < -9 ? '#dfe6f0' : x + y > 11 ? '#566074' : '#8e99ac') : r < 5 ? mix(L.dark, L.color, 0.55) : r < 8.5 ? mix(L.dark, L.color, 0.25) : L.dark, m + x, m + y);
    }
  }
  // contacts of the circuit on the casing
  for (const [x, y, w, h] of [[-3, -14, 2, 2], [2, -14, 2, 2], [-3, 12, 2, 2], [2, 12, 2, 2]] as const) P(L.color, m + x, m + y, w, h);
  L.mark.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { P('#06070d', m - 6 + i, m - 5 + j); } }));
  L.mark.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') P(ch === '+' ? '#ffffff' : ch === 'o' ? L.accent ?? L.light : L.light, m - 6 + i, m - 6 + j); }));
  cache.set(key, c);
  return c;
}

function mix(a: string, b: string, k: number): string {
  const p = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)).join(',')})`;
}

export const partColor = (id: string): string => (LOOK[isCore(id) ? 'core' : id] ?? LOOK.scanner).color;

/** The icon centred on (x, y), whole pixels; `scale` a multiple of the picture (nearest). */
export function drawPartIcon(g: G, id: string, x: number, y: number, scale = 1, alpha = 1): void {
  const s = Math.round(SIZE * scale);
  g.save();
  g.globalAlpha *= alpha;
  g.imageSmoothingEnabled = false;
  g.drawImage(picture(id), Math.round(x - s / 2), Math.round(y - s / 2), s, s);
  g.restore();
}

/** Rings of light behind an item. */
function aura(g: G, x: number, y: number, r: number, color: string, a: number): void {
  g.save();
  g.fillStyle = color;
  for (let i = 5; i > 0; i--) { g.globalAlpha = a / 5; g.beginPath(); g.arc(x, y, (r * i) / 5, 0, Math.PI * 2); g.fill(); }
  g.restore();
}

/** An item lying in a stage: floats a little over (x, y = centre), motes of energy around it. */
export function drawAtItem(g: G, id: AtItemId, x: number, y: number, t: number): void {
  const core = isCore(id), col = partColor(id), yy = y + Math.round(Math.sin(t * 2.2) * 2.4), scale = core ? 1.3 : 0.8;
  aura(g, x, yy, (core ? 46 : 30) + Math.sin(t * 3) * 3, col, core ? 0.5 : 0.36);
  g.save();
  if (core) for (let i = 0; i < 4; i++) { // light turning behind the crystal
    const a = t * 0.7 + (i * Math.PI) / 2;
    g.globalAlpha = 0.3; g.fillStyle = '#ffd0ec';
    for (let k = 12; k < 40; k += 2) g.fillRect(Math.round(x + Math.cos(a) * k), Math.round(yy + Math.sin(a) * k), 2, 2);
  }
  for (let i = 0; i < (core ? 12 : 7); i++) {
    const p = (t * 0.45 + i * 0.173) % 1, a = i * 2.4 + t * 0.6, r = (core ? 30 : 20) * (1 - p * 0.55);
    g.globalAlpha = Math.sin(p * Math.PI) * 0.9;
    g.fillStyle = i % 3 ? col : '#ffffff';
    g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(yy + 9 - p * 26 + Math.sin(a) * 5), i % 4 ? 1 : 2, i % 4 ? 1 : 2);
  }
  g.restore();
  drawPartIcon(g, id, x, yy, scale);
}

/** k 0..1: it flares up and is drawn into her. */
export function drawAbsorb(g: G, id: AtItemId, x: number, y: number, px: number, py: number, k: number): void {
  const core = isCore(id), col = partColor(id), go = Math.max(0, (k - 0.35) / 0.65), e = go * go;
  const ix = x + (px - x) * e, iy = y + (py - y) * e;
  aura(g, ix, iy, (core ? 64 : 42) * (0.6 + 0.6 * Math.sin(Math.min(1, k * 1.6) * Math.PI)), k < 0.35 ? '#ffffff' : col, 0.75 * (1 - e * 0.5));
  if (go < 0.96) drawPartIcon(g, id, ix, iy, (core ? 1.3 : 0.8) * (1 - e * 0.7), 1 - e * 0.4);
  g.save();
  const n = core ? 46 : 26;
  for (let i = 0; i < n; i++) { // threads of light running into her
    const p = Math.max(0, Math.min(1, k * 1.7 - (i / n) * 0.7)), a = i * 2.4, r = (core ? 54 : 36) * (1 - p);
    if (p <= 0 || p >= 1) continue;
    g.globalAlpha = 0.35 + p * 0.65;
    g.fillStyle = i % 3 ? col : '#ffffff';
    const cx = x + (px - x) * p, cy = y + (py - y) * p;
    g.fillRect(Math.round(cx + Math.cos(a + p * 3) * r), Math.round(cy + Math.sin(a + p * 3) * r), 2, 2);
  }
  if (k > 0.8) { g.globalAlpha = (1 - k) * 3; g.strokeStyle = '#ffd0ec'; g.lineWidth = 2; g.beginPath(); g.arc(px, py, (k - 0.8) * (core ? 420 : 260), 0, Math.PI * 2); g.stroke(); }
  g.restore();
}
