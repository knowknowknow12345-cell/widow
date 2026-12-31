import { CharacterRenderer } from './CharacterRenderer';

/** 팬텀 and 등딱지 as light around her (STAGE 04 명세 32, 33). Pictures only: what they do is in Player / CombatSystem. */
type G = CanvasRenderingContext2D;

/** While a dash passes through blows: her own figure once more, see-through and pink, with a bright double pulling away. */
export function drawPhantom(g: G, charR: CharacterRenderer, x: number, feetY: number, t: number): void {
  const im = charR.snapshot(), px = Math.round(x) - CharacterRenderer.OX, py = Math.round(feetY) - CharacterRenderer.OY;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.globalAlpha = 0.42; g.drawImage(im, px, py);
  g.globalAlpha = 0.2; const d = 3 + Math.round(Math.sin(t * 40)); g.drawImage(im, px - d, py); g.drawImage(im, px + d, py);
  g.restore();
  charR.release(im);
}

/** Height of the shell, how far it bows out behind her, and the plates of its weave (u along the height −1..1, v out 0..1). */
const H = 78, BOW = 17, CELLS: readonly (readonly [number, number])[] = [[-0.7, 0.45], [-0.36, 0.25], [-0.36, 0.78], [0, 0.5], [0.36, 0.25], [0.36, 0.78], [0.7, 0.45]];

/** A turtle's shell woven of thread, always at the back of the way she faces. `lit` 1 right after it took a blow. */
export function drawCarapace(g: G, x: number, feetY: number, facing: number, lit: number, t: number, bodyH: number): void {
  const k = Math.min(1, bodyH / 80), h = H * k, cy = Math.round(feetY - bodyH / 2 - 2), bx = Math.round(x - facing * 13), s = -facing;
  const a = 0.17 + 0.04 * Math.sin(t * 2.4) + 0.72 * lit, out = (u: number): number => BOW * Math.sqrt(Math.max(0, 1 - u * u)) * (1 + lit * 0.12);
  g.save();
  // the film
  for (let y = Math.round(-h / 2); y <= h / 2; y++) {
    const w = Math.round(out(y / (h / 2)));
    if (w < 1) continue;
    g.fillStyle = `rgba(255,150,208,${(a * 0.42).toFixed(3)})`; g.fillRect(s > 0 ? bx : bx - w, cy + y, w, 1);
    g.fillStyle = `rgba(255,238,248,${Math.min(1, a * 1.5).toFixed(3)})`; g.fillRect(s > 0 ? bx + w - 1 : bx - w, cy + y, lit > 0.5 ? 2 : 1, 1); // rim
    if (y % 3 === 0) { g.fillStyle = `rgba(255,190,226,${(a * 0.6).toFixed(3)})`; g.fillRect(bx, cy + y, 1, 2); } // inner hem, stitched
  }
  // plates: hexagons of single threads, squeezed by the bow of the shell
  for (const [u, v] of CELLS) {
    const px = bx + s * out(u) * v, py = cy + (u * h) / 2, ry = 8.4 * k, rx = 4.6 * (0.5 + 0.5 * out(u) / BOW), glow = 0.55 + 0.45 * Math.sin(t * 3 + u * 5);
    g.fillStyle = `rgba(255,${Math.round(205 + 50 * lit)},${Math.round(232 + 23 * lit)},${Math.min(1, a * (0.9 + 0.6 * glow)).toFixed(3)})`;
    for (let i = 0; i < 6; i++) {
      const p = (i * Math.PI) / 3 + Math.PI / 6, q = p + Math.PI / 3;
      for (let j = 0; j < 7; j++) { const e = j / 7, X = Math.cos(p) * (1 - e) + Math.cos(q) * e, Y = Math.sin(p) * (1 - e) + Math.sin(q) * e; g.fillRect(Math.round(px + X * rx), Math.round(py + Y * ry), 1, 1); }
    }
    if (lit > 0.3) { g.fillStyle = `rgba(255,255,255,${(lit * 0.5).toFixed(3)})`; g.fillRect(Math.round(px) - 1, Math.round(py) - 3, 2, 6); }
  }
  if (lit > 0) for (let i = 0; i < 6; i++) { const u = -0.9 + i * 0.36, d = out(u) + (1 - lit) * 16; g.fillStyle = `rgba(255,255,255,${lit.toFixed(3)})`; g.fillRect(Math.round(bx + s * d), Math.round(cy + (u * h) / 2 + u * (1 - lit) * 12), 3, 1); }
  g.restore();
}
