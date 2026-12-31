import { VIEW_H, VIEW_W } from '../camera/Camera';
import { WEAPON_INFO, weaponStats } from '../config/Weapons';
import { AT_ABILITIES } from '../config/AtAbilities';
import { drawAttrIcon } from './AttrIcons';
import type { WeaponId } from '../combat/AttackData';
import { weaponUnlocked } from '../story/Abilities';
import { PAUSE_TEXT, WEAPON_ROWS, type PauseItem, type PauseMenu } from '../story/PauseMenu';
import { FONT, FONT_BOLD } from './Fonts';
import { drawLock, drawWeaponIcon } from './WeaponIcons';

/** ESC: the pause list and the WEAPONS page (무기 장착). Black, navy and pink slants, as the customising screen. */
type G = CanvasRenderingContext2D;
const C = { navy: '#0f1228', panel: '#12152e', line: '#2a2e56', pink: '#ff4fa8', soft: '#ffb3dc', dark: '#7a2a58', text: '#f6f3fa', dim: '#a3a4c4', faint: '#60638a' };
const BIG = '24px Galmuri11Bold, Galmuri11, monospace';
const R = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const T = (g: G, s: string, x: number, y: number, c: string, font = FONT): void => { g.font = font; g.fillStyle = c; g.fillText(s, x, y); };
const slant = (g: G, c: string, x: number, y: number, w: number, h: number, k: number): void => { g.fillStyle = c; g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w + k, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill(); };

let buffer: HTMLCanvasElement | null = null;

/** Drawn into a 640x360 buffer and laid over everything (dialogue and standing on the hi-res layer too). */
export function drawPauseMenu(game: G, ui: G | null, m: PauseMenu): void {
  if (!buffer) { buffer = document.createElement('canvas'); buffer.width = VIEW_W; buffer.height = VIEW_H; }
  const g = buffer.getContext('2d')!;
  g.clearRect(0, 0, VIEW_W, VIEW_H);
  drawPausePage(g, m);
  const out = ui ?? game;
  out.save();
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.imageSmoothingEnabled = false;
  out.globalAlpha = 1;
  out.drawImage(buffer, 0, 0, out.canvas.width, out.canvas.height);
  out.restore();
}

/** Its pages, on a 640x360 canvas. `tab`: the page beside WEAPONS can be turned to (MISSION SELECT: her AT parts). */
export function drawPausePage(g: G, m: PauseMenu, tab: string | null = null): void {
  g.save();
  g.textAlign = 'left'; g.textBaseline = 'top';
  if (m.page === 'weapons') weapons(g, m, tab); else if (m.page === 'abilities') abilities(g, m); else { main(g, m); if (m.page === 'leave') leave(g, m); }
  g.restore();
}

function keys(g: G, list: readonly (readonly [string, string])[]): void {
  R(g, '#05060d', 0, VIEW_H - 24, VIEW_W, 24); R(g, C.dark, 0, VIEW_H - 24, VIEW_W, 1);
  let x = 18;
  for (const [cap, label] of list) {
    g.font = FONT; const cw = Math.ceil(g.measureText(cap).width) + 8;
    R(g, '#2a2c48', x, VIEW_H - 20, cw, 16); R(g, '#4a4d78', x, VIEW_H - 5, cw, 1);
    T(g, cap, x + 4, VIEW_H - 18, C.text); T(g, label, x + cw + 6, VIEW_H - 18, C.dim);
    x += cw + 6 + Math.ceil(g.measureText(label).width) + 20;
  }
}

function main(g: G, m: PauseMenu): void {
  const items = m.items, h = 74 + items.length * 34, top = Math.round((VIEW_H - h) / 2) - 5, name: Record<PauseItem, string> = { resume: PAUSE_TEXT.resume, weapons: PAUSE_TEXT.weapons, abilities: PAUSE_TEXT.abilities, leave: PAUSE_TEXT.leave };
  R(g, 'rgba(5,6,13,0.62)', 0, 0, VIEW_W, VIEW_H);
  slant(g, 'rgba(15,18,40,0.92)', 210, top, 220, h, 18); slant(g, C.pink, 210, top, 3, h, 18);
  T(g, PAUSE_TEXT.title, 246, top + 12, C.text, BIG);
  items.forEach((id, i) => {
    const y = top + 54 + i * 34, on = i === m.item;
    slant(g, on ? '#2c1638' : C.panel, 236, y, 168, 26, 6);
    if (on) { slant(g, C.pink, 230 - Math.floor(m.time * 2.5) % 2, y, 3, 26, 6); R(g, C.pink, 236, y + 25, 168, 1); }
    T(g, name[id], 254, y + 7, on ? C.text : C.dim, on ? FONT_BOLD : FONT);
    if (id === 'abilities') T(g, PAUSE_TEXT.abilitiesNote, 342, y + 7, on ? C.soft : C.faint);
    if (id === 'weapons') T(g, PAUSE_TEXT.weaponsNote, 336, y + 7, on ? C.soft : C.faint);
  });
  keys(g, [['↑↓', '선택'], ['Z', '결정'], ['ESC', '재개']]);
}

/** Back to the hideout from the middle of a mission: asked first. */
function leave(g: G, m: PauseMenu): void {
  const w = 316, h = 104, x = (VIEW_W - w) / 2, y = 122, cx = VIEW_W / 2;
  R(g, 'rgba(5,6,13,0.6)', 0, 0, VIEW_W, VIEW_H);
  slant(g, '#0c0e20', x, y, w, h, 14); slant(g, C.pink, x, y, 3, h, 14); slant(g, C.pink, x, y + h - 1, w, 1, 0); slant(g, C.dark, x + 14, y, w, 1, 0);
  g.textAlign = 'center';
  T(g, PAUSE_TEXT.leaveAsk, cx + 6, y + 14, C.text, FONT_BOLD); T(g, PAUSE_TEXT.leaveNote, cx + 6, y + 32, C.dim);
  PAUSE_TEXT.leaveOptions.forEach((t, i) => {
    const on = i === m.choice, yy = y + 58 + i * 19;
    T(g, t, cx + 4, yy, on ? '#ffffff' : C.faint, on ? FONT_BOLD : FONT);
    if (on) { const k = Math.ceil(g.measureText(t).width / 2) + 10; R(g, C.pink, cx - k, yy + 4, 4, 4); R(g, C.pink, cx + k + 4, yy + 4, 4, 4); }
  });
  g.textAlign = 'left';
}

/** What she has taken over from others (AT 능력 흡수 명세 23): to look up, nothing to wear. */
function abilities(g: G, m: PauseMenu): void {
  const s = m.special!, id = s.owned[m.ability] ?? s.owned[0], a = AT_ABILITIES[id], cost = s.cost(id), [dark, main, bright] = a.colors;
  R(g, '#080914', 0, 0, VIEW_W, VIEW_H);
  slant(g, C.navy, -40, 44, 270, VIEW_H, 60);
  R(g, '#05060d', 0, 0, VIEW_W, 44); R(g, C.pink, 0, 43, VIEW_W, 1); R(g, C.dark, 0, 46, VIEW_W, 1);
  slant(g, C.pink, 10, 10, 4, 24, 6); slant(g, C.dark, 17, 10, 2, 24, 6);
  T(g, PAUSE_TEXT.abilities, 30, 8, C.text, BIG);
  T(g, PAUSE_TEXT.abilitiesNote, 38 + Math.ceil(g.measureText(PAUSE_TEXT.abilities).width), 20, C.soft);
  s.owned.forEach((o, i) => {
    const b = AT_ABILITIES[o], y = 64 + i * 58, on = o === id, w = 214;
    slant(g, on ? '#241440' : C.panel, 22, y, w, 48, 8);
    if (on) { slant(g, b.colors[1], 16 - Math.floor(m.time * 2.5) % 2, y, 3, 48, 8); R(g, b.colors[1], 22, y + 47, w, 1); }
    drawAttrIcon(g, o, 40, y + 8, 3);
    T(g, b.name, 88, y + 8, b.colors[2], FONT_BOLD); T(g, b.technique, 88, y + 25, on ? C.text : C.dim);
  });
  const x = 268, y = 60, w = 352, h = 264;
  R(g, C.panel, x, y, w, h); R(g, main, x, y, w, 2); R(g, C.line, x, y + h - 1, w, 1); R(g, C.line, x + w - 1, y, 1, h);
  R(g, dark, x + 14, y + 16, 62, 62); drawAttrIcon(g, id, x + 17, y + 19, 5);
  T(g, a.name, x + 92, y + 12, bright, BIG); T(g, a.techniqueEn, x + 92, y + 42, main, FONT_BOLD); T(g, a.technique, x + 92, y + 60, C.text, FONT_BOLD);
  g.font = FONT_BOLD; const cw = Math.ceil(g.measureText(a.control).width) + 16;
  R(g, main, x + w - cw - 14, y + 16, cw, 20); T(g, a.control, x + w - cw - 6, y + 20, '#ffffff', FONT_BOLD);
  T(g, 'SPECIAL AT', x + 14, y + 94, C.soft, FONT_BOLD); T(g, `${Math.round(s.amount(id))} / ${a.max}`, x + 92, y + 94, C.text, FONT_BOLD);
  T(g, cost < a.cost ? `소비량 ${a.cost} → ${cost}` : `소비량 ${cost}`, x + w - 74, y + 94, C.dim);
  R(g, dark, x + 14, y + 112, w - 28, 8); R(g, main, x + 14, y + 112, ((w - 28) * s.amount(id)) / a.max, 8); R(g, bright, x + 14, y + 112, ((w - 28) * s.amount(id)) / a.max, 2);
  for (let k = 1; k * cost < a.max; k++) R(g, C.panel, x + 14 + ((w - 28) * k * cost) / a.max, y + 112, 2, 8);
  let yy = y + 136;
  for (const [head, text] of [['전투 효과', a.combat], ['지형 상호작용', a.terrain]] as const) {
    R(g, main, x + 14, yy + 2, 2, 9); T(g, head, x + 22, yy, C.soft); yy += 18;
    g.font = FONT; let row = '';
    for (const ch of [...text]) { if (g.measureText(row + ch).width > w - 32) { T(g, row, x + 14, yy, C.text); yy += 16; row = ch.trim(); } else row += ch; }
    T(g, row, x + 14, yy, C.text); yy += 26;
  }
  keys(g, [['↑↓', '능력 선택'], ['ESC', '뒤로']]);
}

const LIST = { x: 22, w: 266, row: 38 };

function weapons(g: G, m: PauseMenu, tab: string | null): void {
  const { combat: c, abilities } = m.w;
  R(g, '#080914', 0, 0, VIEW_W, VIEW_H);
  slant(g, C.navy, -40, 44, 330, VIEW_H, 60);
  for (let i = 0; i < 5; i++) slant(g, 'rgba(255,79,168,0.05)', 330 + i * 70, 44, 14, VIEW_H, 60);
  R(g, '#05060d', 0, 0, VIEW_W, 44); R(g, C.pink, 0, 43, VIEW_W, 1); R(g, C.dark, 0, 46, VIEW_W, 1);
  slant(g, C.pink, 10, 10, 4, 24, 6); slant(g, C.dark, 17, 10, 2, 24, 6);
  T(g, PAUSE_TEXT.weapons, 30, 8, C.text, BIG);
  T(g, PAUSE_TEXT.weaponsNote, 38 + Math.ceil(g.measureText(PAUSE_TEXT.weapons).width), 20, C.soft);
  // what is in the two slots
  const slot = (x: number, label: string, id: WeaponId): void => {
    const flash = m.changed < 0.35 && Math.floor(m.changed * 20) % 2 === 0;
    slant(g, flash ? C.pink : C.panel, x, 5, 118, 32, 8); slant(g, C.pink, x, 36, 118, 1, 0);
    drawWeaponIcon(g, id, x + 24, 22);
    T(g, label, x + 42, 9, flash ? C.text : C.dim); T(g, WEAPON_INFO[id].name, x + 42, 22, C.text, FONT_BOLD);
  };
  slot(362, PAUSE_TEXT.melee, c.loadout.equipped.melee); slot(494, PAUSE_TEXT.ranged, c.loadout.equipped.ranged);
  // ---- the list
  let y = 54;
  WEAPON_ROWS.forEach((id, i) => {
    if (i === 0 || WEAPON_INFO[id].slot !== WEAPON_INFO[WEAPON_ROWS[i - 1]].slot) {
      const melee = WEAPON_INFO[id].slot === 'melee';
      R(g, C.pink, LIST.x, y + 3, 2, 9); T(g, melee ? PAUSE_TEXT.melee : PAUSE_TEXT.ranged, LIST.x + 8, y + 1, C.soft); y += 17;
    }
    row(g, m, id, LIST.x, y, i === m.row); y += LIST.row;
  });
  // ---- bomb and technique: hers or not, nothing to choose
  y += 2;
  const side = (x: number, head: string, on: boolean, icon: 'bind' | 'charge', name: string): void => {
    T(g, head, x + 8, y, C.soft); R(g, C.pink, x, y + 2, 2, 9);
    drawWeaponIcon(g, icon, x + 14, y + 30, 1, on ? 1 : 0.25);
    if (!on) drawLock(g, x + 14, y + 30, C.dim);
    T(g, on ? name : PAUSE_TEXT.locked, x + 33, y + 24, on ? C.text : C.faint);
  };
  side(LIST.x, PAUSE_TEXT.aux, weaponUnlocked(abilities, 'bind'), 'bind', WEAPON_INFO.bind.name);
  side(LIST.x + 134, PAUSE_TEXT.technique, abilities.chargedSword, 'charge', PAUSE_TEXT.charge);
  info(g, m);
  if (m.refused !== null && m.owned(m.selected)) {
    const w = 236, x = 336, yy = 306;
    slant(g, '#ff3a5a', x, yy, w, 22, 6); slant(g, '#2a0612', x + 2, yy + 2, w - 4, 18, 5);
    g.textAlign = 'center'; T(g, PAUSE_TEXT.busy, x + w / 2 + 3, yy + 5, '#ffffff', FONT_BOLD); g.textAlign = 'left';
  }
  keys(g, [['↑↓', '무기 선택'], ['Z', '장착'], ...(tab ? [['←→', tab] as const] : []), ['ESC', '뒤로']]);
}

function row(g: G, m: PauseMenu, id: WeaponId, x: number, y: number, sel: boolean): void {
  const own = m.owned(id), on = m.equipped(id), w = LIST.w, h = LIST.row - 5;
  slant(g, sel ? '#2c1638' : C.panel, x, y, w, h, 6);
  if (sel) { R(g, C.pink, x + 6, y, w, 1); R(g, C.pink, x, y + h - 1, w, 1); slant(g, C.pink, x - 6 - Math.floor(m.time * 2.5) % 2, y, 3, h, 6); }
  if (own) drawWeaponIcon(g, id, x + 26, y + h / 2); else drawLock(g, x + 26, y + h / 2, C.faint);
  T(g, own ? WEAPON_INFO[id].name : PAUSE_TEXT.locked, x + 50, y + 5, own ? (on || sel ? C.text : C.dim) : C.faint, sel ? FONT_BOLD : FONT);
  T(g, own ? WEAPON_INFO[id].code : '— — —', x + 50, y + 18, own ? C.dark : '#34385e');
  if (own) { slant(g, on ? C.pink : '#262a4e', x + w - 62, y + 9, 48, 16, 4); T(g, on ? '장착' : '미장착', x + w - (on ? 46 : 52), y + 11, on ? '#ffffff' : C.faint); }
}

function info(g: G, m: PauseMenu): void {
  const x = 318, y = 56, w = 304, id = m.selected, own = m.owned(id), inf = WEAPON_INFO[id];
  R(g, C.panel, x, y, w, 272); R(g, C.pink, x, y, w, 1); R(g, C.line, x, y + 271, w, 1); R(g, C.line, x + w - 1, y, 1, 272);
  if (!own) { drawLock(g, x + 46, y + 44, C.dim); T(g, PAUSE_TEXT.locked, x + 90, y + 30, C.dim, FONT_BOLD); T(g, PAUSE_TEXT.lockedText, x + 90, y + 48, C.faint); return; }
  drawWeaponIcon(g, id, x + 46, y + 44, 2);
  T(g, inf.code, x + 90, y + 18, C.pink, FONT_BOLD); T(g, inf.name, x + 90, y + 34, C.text, FONT_BOLD);
  T(g, inf.traits.join(' / '), x + 90, y + 54, C.dim);
  T(g, inf.text, x + 14, y + 86, C.text);
  const s = weaponStats(id, m.w.tuning), charge = inf.techniques.charge;
  const bar = (label: string, value: string, k: number, yy: number): void => {
    T(g, label, x + 14, yy, C.dim); R(g, '#262a4e', x + 78, yy + 4, 96, 5); R(g, C.pink, x + 78, yy + 4, 96 * Math.min(1, k), 5);
    T(g, value, x + 182, yy, C.text);
  };
  bar('피해', s.combo.length > 1 ? `${s.combo.join(' + ')} = ${s.total}` : `${s.total}`, s.total / 60, y + 110);
  bar('사거리', `${Math.round(s.reach)}`, Math.min(1, s.reach / 340), y + 127);
  bar('발사 간격', s.cooldown ? `${s.cooldown}초` : '제한 없음', s.cooldown ? 0.6 / s.cooldown * 0.4 : 1, y + 144);
  const rows: [string, string, boolean][] = [['지상', inf.techniques.ground, true], ['공중', inf.techniques.air, true], ['대시', inf.techniques.dash, true]];
  if (charge) rows.push(['차지', charge, id === 'needle' ? m.w.abilities.chargedNeedle : m.w.abilities.chargedSword]);
  T(g, '사용 가능한 테크닉', x + 14, y + 170, C.soft); R(g, C.line, x + 14, y + 184, w - 28, 1);
  rows.forEach(([k, v, open], i) => {
    const xx = x + 14 + (i % 2) * 140, yy = y + 192 + Math.floor(i / 2) * 20;
    T(g, k, xx, yy, C.dark); T(g, open ? v : PAUSE_TEXT.locked, xx + 34, yy, open ? C.text : C.faint);
    if (!open) drawLock(g, xx + 74, yy + 7, C.faint);
  });
}
