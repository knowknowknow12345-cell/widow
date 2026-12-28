import art from '../../../assets/scenes/office/office.json';
import { OFFICE } from '../../story/Stage02Office';
import type { Stage02Director } from '../../story/Stage02Director';
import { PC_PROMPT } from '../../story/Stage02AfterText';
import { FONT_BOLD } from '../Fonts';
import { sheet } from '../StageArt';
import { drawClerk } from './OpeningScene';
import { F, glow, type G } from './HarborDraw';

const X = OFFICE.x0 * 16, Y = OFFICE.ceil * 16, FLOOR = OFFICE.floor * 16;

/** The clerk's private office (scripts/build_scene_office.py): the room, its things, and the man in it. Reads state only. */
export function drawOffice(g: G, d: Stage02Director, v: { x: number; w: number }, t: number, alpha: number): void {
  if (v.x + v.w < X || v.x > X + art.w) return;
  for (const i of art.items) g.drawImage(sheet(i.src), X + i.x, Y + i.y);
  const pc = art.items.find((i) => i.id === 'computer')!, px = X + pc.x + 28, py = Y + pc.y + 17;
  glow(g, px, py, 40, '110,230,226', 0.1 + 0.02 * Math.sin(t * 2.2), 4);
  if (Math.floor(t * 2) % 2) F(g, '#d9fffb', px + 14, py + 10, 3, 1); // the cursor waits
  drawClerk(g, d.office.clerk, FLOOR, alpha);
}

/** "Z — 컴퓨터 조사" over the desk. */
export function drawPcPrompt(g: G, t: number): void {
  const y = Math.round(FLOOR - 122 + Math.sin(t * 4) * 1.5), x0 = OFFICE.pc * 16;
  g.font = FONT_BOLD; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.ceil(g.measureText(PC_PROMPT).width) + 22, x = Math.round(x0 - w / 2);
  F(g, 'rgba(14,10,24,0.9)', x, y, w, 20); F(g, '#7fd6da', x, y, w, 1); F(g, '#7fd6da', x, y + 19, w, 1);
  g.fillStyle = '#f3e6cf'; g.fillText(PC_PROMPT, x0, y + 11);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}
