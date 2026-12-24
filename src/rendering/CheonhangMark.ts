/**
 * 천항그룹(天航그룹) identity: colours (명세 38: deep navy, teal, dark grey, black; orange, yellow and red only
 * as accents) and the emblem, a sail under a star over two waves. Used on signs, papers, screens and uniforms.
 */
export const CHEONHANG = {
  black: '#05070d', night: '#0a1020', navy: '#101a30', navyMid: '#182742', navyLight: '#24395c',
  teal: '#1f6f78', tealLight: '#3fa7ab', tealPale: '#9fdcd8',
  steelDark: '#1a2029', steel: '#2b333f', steelMid: '#3e4857', steelLight: '#5d6a7c', steelPale: '#93a2b3',
  orange: '#e8842c', orangeSoft: '#ffb765', lamp: '#ffd9a0',
  yellow: '#e6bd3a', yellowDark: '#7c6220', red: '#e0303c', redDark: '#5c161f',
  white: '#dfe9ee', rust: '#6b3a2a',
} as const;

const MARK = [
  '......#........',
  '.....###.......',
  '......#........',
  '...............',
  '.......#.......',
  '......##.#.....',
  '.....###.##....',
  '....####.###...',
  '...#####.####..',
  '..######.#####.',
  '...............',
  '~~..~~~..~~~..~',
  '..~~...~~...~~.',
];

/** Emblem centred on (cx, cy), `s` px per art pixel. `wave`: colour of the water lines (default: like the sail). */
export function drawChMark(g: CanvasRenderingContext2D, cx: number, cy: number, s: number, sail: string, wave = sail): void {
  const x0 = Math.round(cx - 7.5 * s), y0 = Math.round(cy - 6.5 * s);
  MARK.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = row[x];
      if (c === '.') continue;
      g.fillStyle = c === '~' ? wave : sail;
      g.fillRect(x0 + x * s, y0 + y * s, s, s);
    }
  });
}
