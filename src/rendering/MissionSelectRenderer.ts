import { loadArt } from './ArtLoader';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import { PARTS } from '../config/AtParts';
import { WEAPON_INFO } from '../config/Weapons';
import { ROUTE_IDS, ROUTES, firstClears, routeTally, type RouteId } from '../story/Routes';
import { SELECT_DEPART, SELECT_NOTE, type MissionSelectMenu } from '../story/MissionSelectMenu';
import { SELECT_TEXT } from '../story/RoutesText';
import { drawCustomize, drawCustomizeBack } from './CustomizeRenderer';
import { FONT, FONT_BOLD } from './Fonts';
import { drawPartIcon } from './PartIcons';
import { drawPausePage } from './PauseRenderer';
import { StandingRenderer } from './StandingRenderer';
import { wrap } from './StoryRenderer';
import { drawWeaponIcon, preloadWeaponIcons } from './WeaponIcons';

/**
 * MISSION SELECT (선택형 스테이지 명세 4), read only: black and dark violet, slanted plates, pink threads. Four cards
 * with a picture, a colour and a number of their own; then the details of one; her weapons and parts on the pages
 * the game already has for them.
 */
type G = CanvasRenderingContext2D;
const C = { bg: '#07050d', plum: '#150a24', panel: '#120b1f', line: '#33224a', pink: '#ff4fa8', soft: '#ffb3dc', dark: '#7a2a58', white: '#f7f3fb', dim: '#a79bb8', faint: '#6a5e7c' };
const BIG = '24px Galmuri11Bold, Galmuri11, monospace', HUGE = '48px Galmuri11Bold, Galmuri11, monospace';
/** Cards: two by two, leaning right by `lean`. */
const CARD = { x: 8, y: 65, w: 301, h: 117, gapX: 9, gapY: 8, lean: 12, cut: 153 };
const DETAIL = { x: 10, y: 62, w: 320, h: 180, lean: 16, tx: 358 };
/** Which part of the 320x180 picture the card shows (its left and upper edge). */
const CROP: Record<RouteId, readonly [number, number]> = { stage03: [150, 44], stage04: [74, 32], stage05: [74, 32], stage06: [88, 40] };

const URLS = import.meta.glob('../../assets/ui/missions/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const images = new Map<RouteId, HTMLImageElement>();
function picture(id: RouteId): HTMLImageElement {
  let im = images.get(id);
  if (!im) { im = new Image(); void loadArt(im, URLS[`../../assets/ui/missions/${id}.png`]); images.set(id, im); }
  return im;
}

const clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
const out = (k: number): number => 1 - (1 - k) ** 3;
const R = (g: G, c: string, x: number, y: number, w: number, h: number): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const T = (g: G, s: string, x: number, y: number, c: string, font = FONT): number => { g.font = font; g.fillStyle = c; g.fillText(s, Math.round(x), Math.round(y)); return Math.ceil(g.measureText(s).width); };
const path = (g: G, x: number, y: number, w: number, h: number, k: number): void => { g.beginPath(); g.moveTo(x + k, y); g.lineTo(x + w + k, y); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.closePath(); };
const slant = (g: G, c: string, x: number, y: number, w: number, h: number, k: number): void => { g.fillStyle = c; path(g, x, y, w, h, k); g.fill(); };
const hash = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class MissionSelectRenderer {
  private standing = new StandingRenderer();
  private page: HTMLCanvasElement | null = null;

  constructor() { preloadWeaponIcons(); for (const id of ROUTE_IDS) picture(id); }

  /** `ui`: the smooth layer over the pixels (Widow beside her AT parts); without it everything goes on `g`. */
  draw(g: G, m: MissionSelectMenu, ui: G | null): void {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    if (m.page === 'equip' && m.equip) { this.equip(g, m, ui); return; }
    g.save();
    g.textAlign = 'left'; g.textBaseline = 'top';
    this.back(g, m);
    if (m.page === 'cards') {
      this.threads(g, m);
      ROUTE_IDS.forEach((id, i) => this.card(g, m, id, i));
      this.knot(g, m);
    } else this.detail(g, m);
    this.head(g, m);
    this.foot(g, m);
    if (m.departing !== null) this.leave(g, m);
    g.restore();
  }

  /** When a card is struck on (seconds), and how far the header is in. */
  private cardK(m: MissionSelectMenu, i: number): number { return clamp((m.time - (m.first ? 0.75 + i * 0.28 : 0.04 + i * 0.07)) / 0.26); }
  private headK(m: MissionSelectMenu): number { return clamp((m.time - (m.first ? 1.9 : 0)) / 0.32); }

  private back(g: G, m: MissionSelectMenu): void {
    const t = m.time, col = ROUTES[m.id].color;
    R(g, C.bg, 0, 0, VIEW_W, VIEW_H);
    slant(g, C.plum, 150, 0, 330, VIEW_H, 120); slant(g, '#0e0719', 230, 0, 90, VIEW_H, 120);
    for (let i = 0; i < 9; i++) slant(g, 'rgba(255,79,168,0.035)', -120 + i * 90 + ((t * 9) % 90), 0, 26, VIEW_H, 120);
    // the colour of the selected route lies on the ground behind it
    g.save(); g.globalAlpha = 0.13 + 0.03 * Math.sin(t * 2); slant(g, col, m.cursor & 1 ? 380 : -60, 0, 210, VIEW_H, 120); g.restore();
    for (let y = 0; y < VIEW_H; y += 4) for (let x = (y % 8 ? 2 : 0) + 470 - Math.round(y * 0.33); x < VIEW_W; x += 4) if ((x + y * 0.33 - 470) / 230 > hash(x, y) * 1.1) R(g, 'rgba(120,60,140,0.16)', x, y, 2, 2);
  }

  /** The line a thread takes between two points, sagging and a little alive. */
  private thread(g: G, x0: number, y0: number, x1: number, y1: number, k: number, sag: number, c: string, t: number): void {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    g.fillStyle = c;
    for (let i = 0; i <= n * k; i++) { const u = i / n; g.fillRect(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * (sag + Math.sin(t * 1.3 + u * 6) * 1.5)), 1, 1); }
  }

  private threads(g: G, m: MissionSelectMenu): void {
    const t = m.time, k = clamp((t - (m.first ? 0.32 : 0)) / (m.first ? 0.45 : 0.2)), cx = VIEW_W / 2 + 1, cy = CARD.y + CARD.h + CARD.gapY / 2;
    if (k <= 0) return;
    // out from the middle to the four corners of the screen; the cards are struck on over them
    [[-20, 30], [VIEW_W + 20, 40], [-20, VIEW_H - 26], [VIEW_W + 20, VIEW_H - 34]].forEach(([x, y], i) => {
      const on = i === m.cursor && !m.onEquip;
      this.thread(g, cx, cy, x, y, k, i < 2 ? -9 : 9, on ? C.pink : 'rgba(255,79,168,0.45)', t + i);
      this.thread(g, cx, cy, x + (i % 2 ? -70 : 70), y + (i < 2 ? -40 : 30), k, i < 2 ? -20 : 18, 'rgba(255,79,168,0.22)', t * 0.8 + i * 2);
    });
  }

  /** Where the four threads meet: between the cards. */
  private knot(g: G, m: MissionSelectMenu): void {
    const cx = VIEW_W / 2 + 1, cy = CARD.y + CARD.h + CARD.gapY / 2, t = m.time, s = m.first ? clamp(t / 0.3) : 1;
    const wide = m.first && t < 0.9 ? Math.round(14 * Math.sin(clamp(t / 0.75) * Math.PI)) : 0;
    if (wide) { g.save(); g.globalAlpha = 0.25; g.fillStyle = C.pink; g.beginPath(); g.arc(cx, cy, wide * 2.4, 0, Math.PI * 2); g.fill(); g.globalAlpha = 0.5; g.beginPath(); g.arc(cx, cy, wide, 0, Math.PI * 2); g.fill(); g.restore(); }
    for (let i = 0; i < 26 * s; i++) { const a = i * 2.4 + t * 0.4, r = 1.5 + (i % 5) * 0.9; R(g, i % 3 ? C.pink : '#ffd6ec', cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2, 1); }
  }

  private card(g: G, m: MissionSelectMenu, id: RouteId, i: number): void {
    const k = this.cardK(m, i);
    if (k <= 0) return;
    const r = ROUTES[id], p = m.save.routes.stages[id], sel = m.cursor === i && !m.onEquip && m.open >= 1, clear = p.clear, n = routeTally(m.save.atParts, id), { w, h, lean, cut } = CARD, t = m.time;
    const e = out(k), side = i & 1 ? 1 : -1;
    // struck on from the outside, past its place and back
    const x = Math.round(CARD.x + (i & 1) * (w + CARD.gapX) + side * ((1 - e) * 170 - Math.sin(k * Math.PI) * 5)) - (sel ? 1 : 0), y = CARD.y + (i >> 1) * (h + CARD.gapY) - (sel ? 2 : 0);
    g.save();
    g.globalAlpha = clamp(k * 3);
    slant(g, 'rgba(0,0,0,0.55)', x + 4, y + 5, w, h, lean);
    slant(g, sel ? '#1d1030' : C.panel, x, y, w, h, lean);
    // the picture, cut by a steeper line than the card's
    const px = x + cut, pw = w - cut;
    g.save();
    path(g, x, y, w, h, lean); g.clip();
    g.beginPath(); g.moveTo(px + 34, y); g.lineTo(px + pw + 20, y); g.lineTo(px + pw + 20, y + h); g.lineTo(px, y + h); g.closePath(); g.clip();
    const im = picture(id), [sx, sy] = CROP[id];
    if (im.complete && im.naturalWidth) g.drawImage(im, sx, sy, pw + lean, h, px, y, pw + lean, h);
    if (!r.built) { g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha *= 0.7; R(g, '#808080', px, y, pw + 20, h); g.restore(); R(g, 'rgba(8,5,16,0.5)', px, y, pw + 20, h); }
    if (!sel) R(g, 'rgba(10,5,20,0.36)', px, y, pw + 20, h);
    else { const g2 = (t * 150) % 520 - 90; g.globalCompositeOperation = 'lighter'; slant(g, 'rgba(255,255,255,0.09)', px + g2, y, 26, h, 34); g.globalCompositeOperation = 'source-over'; }
    for (let q = 0; q < 26; q++) R(g, `rgba(${sel ? '29,16,48' : '18,11,31'},${1 - q / 26})`, px + 34 - (q >= 0 ? 0 : 0) + q - 34 * 0.5, y, 1, h);
    g.restore();
    // cutting lines in the colour of the route
    g.fillStyle = r.color; g.beginPath(); g.moveTo(px + 30, y); g.lineTo(px + 34, y); g.lineTo(px, y + h); g.lineTo(px - 4, y + h); g.fill();
    g.fillStyle = r.dark; g.beginPath(); g.moveTo(px + 24, y); g.lineTo(px + 27, y); g.lineTo(px - 7, y + h); g.lineTo(px - 10, y + h); g.fill();
    // its number, large, half in the dark
    g.save(); g.globalAlpha *= sel ? 0.95 : 0.6; g.textAlign = 'right'; T(g, r.code.slice(-2), x + w + 1, y + h - 50, '#000000', HUGE); T(g, r.code.slice(-2), x + w - 1, y + h - 52, r.color, HUGE); g.restore();
    // left edge
    slant(g, r.color, x, y, 5, h, lean);
    // ---- words, along the lean
    const at = (dy: number): number => x + lean * (1 - dy / h) + 13;
    const cw = T(g, r.code, at(7), y + 7, r.color, FONT_BOLD);
    slant(g, r.color, at(7) + cw + 7, y + 4, 32, 16, 4); T(g, r.kind, at(7) + cw + 14, y + 7, '#0b0612', FONT_BOLD);
    T(g, r.route, at(22), y + 22, C.dim);
    T(g, r.name, at(38), y + 38, C.white, FONT_BOLD);
    R(g, r.color, at(54), y + 54, 26, 1); R(g, C.line, at(54) + 26, y + 54, 70, 1);
    const count = (label: string, [got, of]: readonly [number, number], dy: number): void => {
      T(g, label, at(dy), y + dy, C.dim); T(g, `${got} / ${of}`, at(dy) + 65, y + dy, got === of ? r.soft : C.white);
      for (let q = 0; q < of; q++) slant(g, q < got ? r.color : '#3a2a50', at(dy) + 97 + q * 7, y + dy + 2, 5, 8, 2);
    };
    count(SELECT_TEXT.parts, n.parts, 60); count(SELECT_TEXT.core, n.cores, 76);
    const sw = T(g, `${SELECT_TEXT.status}:`, at(95) - 6, y + 95, C.faint); T(g, clear ? SELECT_TEXT.yes : SELECT_TEXT.no, at(95) + sw - 2, y + 95, clear ? r.color : C.dim, clear ? FONT_BOLD : FONT);
    if (!r.built) this.tape(g, x, y, w, h, lean, px);
    if (clear) this.stamp(g, px + 78, y + 40, r.color);
    if (k < 1) { g.globalAlpha = 1 - k; slant(g, '#ffffff', x, y, w, h, lean); } // the blow
    if (sel) this.edge(g, x, y, w, h, lean, t); else { g.globalAlpha = clamp(k * 3); this.outline(g, x, y, w, h, lean, clear ? r.color : C.line); }
    g.restore();
  }

  /** Not built yet: a barrier tape across the picture. */
  private tape(g: G, x: number, y: number, w: number, h: number, lean: number, px: number): void {
    g.save();
    path(g, x, y, w, h, lean); g.clip();
    g.beginPath(); g.moveTo(px + 34, y); g.lineTo(px + 260, y); g.lineTo(px + 260, y + h); g.lineTo(px, y + h); g.closePath(); g.clip();
    const cx = px + 82, cy = y + 36;
    g.translate(cx, cy); g.rotate(-0.1);
    R(g, 'rgba(0,0,0,0.6)', -140, -9, 280, 24); R(g, '#d8b02c', -140, -11, 280, 22);
    for (let i = -10; i < 11; i++) for (const yy of [-11, 7]) slant(g, '#171018', i * 14, yy, 7, 4, 4);
    R(g, '#171018', -34, -7, 68, 14);
    g.textAlign = 'center'; T(g, SELECT_TEXT.building, 0, -5, '#ffe27a', FONT_BOLD);
    g.restore();
  }

  private stamp(g: G, x: number, y: number, c: string): void {
    g.save(); g.translate(x, y); g.rotate(-0.16); g.textAlign = 'center';
    R(g, 'rgba(6,4,12,0.75)', -44, -12, 88, 24); g.strokeStyle = c; g.lineWidth = 2; g.strokeRect(-43, -11, 86, 22); T(g, SELECT_TEXT.yes, 1, -5, c, FONT_BOLD);
    g.restore();
  }

  private outline(g: G, x: number, y: number, w: number, h: number, lean: number, c: string): void {
    R(g, c, x + lean, y, w, 1); R(g, c, x, y + h - 1, w, 1);
    g.fillStyle = c; for (let q = 0; q < h; q++) { const o = Math.round(x + lean * (1 - q / h)); g.fillRect(o + w - 1, y + q, 1, 1); }
  }

  /** The selected card: light running round it, brackets at its corners. */
  private edge(g: G, x: number, y: number, w: number, h: number, lean: number, t: number): void {
    const total = 2 * (w + h), run = t * 90;
    const at = (d: number): [number, number] => d < w ? [x + lean + d, y - 1] : d < w + h ? [x + w + lean * (1 - (d - w) / h), y + d - w] : d < 2 * w + h ? [x + w - (d - w - h), y + h] : [x - 1 + lean * (1 - (2 * w + 2 * h - d) / h), y + h - (d - 2 * w - h)];
    for (let d = 0; d < total; d++) { const [px, py] = at(d), q = (d - run) % 60, u = q < 0 ? q + 60 : q; g.fillStyle = u < 6 ? '#ffffff' : u < 34 ? C.pink : '#a83478'; g.fillRect(Math.round(px), Math.round(py), 1, u < 34 ? 2 : 1); }
    const b = 3 + Math.round(Math.sin(t * 5) + 0.5);
    for (const [cx, cy, sx, sy] of [[x + lean - b, y - b, 1, 1], [x + w + lean + b, y - b, -1, 1], [x - b, y + h + b - 1, 1, -1], [x + w + b, y + h + b - 1, -1, -1]]) { R(g, '#ffffff', sx > 0 ? cx : cx - 11, cy, 12, 1); R(g, '#ffffff', cx, sy > 0 ? cy : cy - 7, 1, 8); }
  }

  private head(g: G, m: MissionSelectMenu): void {
    const k = this.headK(m), e = out(k), x = Math.round((1 - e) * -280);
    if (k <= 0) return;
    g.save();
    slant(g, 'rgba(4,2,8,0.92)', x - 40, 0, 440, 58, 26); slant(g, C.pink, x + 402, 0, 4, 58, 26); slant(g, C.dark, x + 411, 0, 2, 58, 26);
    slant(g, C.pink, x + 8, 8, 176, 25, 9); slant(g, '#000000', x + 192, 12, 18, 21, 8); slant(g, C.dark, x + 216, 12, 6, 21, 8);
    T(g, SELECT_TEXT.title, x + 23, 11, '#4a0a2c', BIG); T(g, SELECT_TEXT.title, x + 21, 9, '#ffffff', BIG);
    const said = m.first ? Math.floor(SELECT_TEXT.sub.length * clamp((m.time - 2.05) / 0.5)) : SELECT_TEXT.sub.length;
    T(g, SELECT_TEXT.sub.slice(0, said), x + 20, 40, C.soft);
    // how far she is
    const n = firstClears(m.save.routes), rx = VIEW_W - Math.round((e) * 172);
    slant(g, 'rgba(4,2,8,0.92)', rx - 10, 6, 220, 38, 14); slant(g, C.pink, rx - 10, 6, 3, 38, 14);
    T(g, SELECT_TEXT.cleared, rx + 16, 13, C.dim);
    for (let i = 0; i < ROUTE_IDS.length; i++) slant(g, m.save.routes.stages[ROUTE_IDS[i]].clear ? ROUTES[ROUTE_IDS[i]].color : '#3a2a50', rx + 14 + i * 13, 29, 9, 8, 3);
    g.textAlign = 'right'; T(g, `${n} / ${ROUTE_IDS.length}`, rx + 160, 13, C.white, BIG);
    g.restore();
  }

  /** What she has on, and the keys. */
  private foot(g: G, m: MissionSelectMenu): void {
    const k = clamp((m.time - (m.first ? 2.2 : 0.2)) / 0.3), s = m.save, sel = m.page === 'cards' && m.onEquip, t = m.time;
    if (k <= 0) return;
    g.save(); g.globalAlpha = k;
    const y = 313, h = 21, x = 8, w = 618;
    slant(g, sel ? '#2c1638' : 'rgba(10,6,18,0.92)', x, y, w, h, 5);
    slant(g, C.pink, x, y, 3, h, 5);
    if (sel) this.edge(g, x, y, w, h, 5, t); else { R(g, C.line, x + 5, y, w, 1); R(g, C.line, x, y + h - 1, w, 1); }
    T(g, SELECT_TEXT.equip, x + 14, y + 5, C.soft, FONT_BOLD);
    const eq = s.weapons.equipped;
    let q = x + 50;
    for (const id of [eq.melee, eq.ranged]) { drawWeaponIcon(g, id, q + 10, y + 10, 0.65); q += 24 + T(g, WEAPON_INFO[id].name, q + 24, y + 5, C.white) + 16; }
    R(g, C.line, q, y + 4, 1, 13); q += 10;
    q += T(g, 'AT', q, y + 5, C.soft, FONT_BOLD) + 6;
    q += T(g, `${s.atParts.equipped.reduce((a, id) => a + PARTS[id].cost, 0)} / ${s.atParts.capacity}`, q, y + 5, C.white) + 10;
    for (const id of s.atParts.equipped) { drawPartIcon(g, id, q + 8, y + 10, 0.5); q += 19; }
    if (m.page === 'cards') {
      const bw = 92, bx = x + w - bw - 4;
      slant(g, sel ? C.pink : '#2a1c40', bx, y + 3, bw, h - 6, 4); g.textAlign = 'center'; T(g, SELECT_TEXT.rows.equip, bx + bw / 2 + 2, y + 5, sel ? '#ffffff' : C.dim, sel ? FONT_BOLD : FONT); g.textAlign = 'left';
    }
    this.keys(g, m.page === 'cards' ? [['←→↑↓', '선택'], ['Z', m.onEquip ? '열기' : '상세 정보'], ['ESC', '아지트로']] : [['↑↓', '선택'], ...(m.rows[m.row] === 'from' ? [['←→', '변경'] as const] : []), ['Z', '결정'], ['ESC', '뒤로']]);
    g.restore();
  }

  private keys(g: G, list: readonly (readonly [string, string])[]): void {
    let x = 14;
    for (const [cap, label] of list) {
      g.font = FONT; const cw = Math.ceil(g.measureText(cap).width) + 8;
      R(g, '#2a2040', x, VIEW_H - 19, cw, 15); R(g, '#4f3f6e', x, VIEW_H - 5, cw, 1);
      T(g, cap, x + 4, VIEW_H - 17, C.white); x += cw + 6 + T(g, label, x + cw + 6, VIEW_H - 17, C.dim) + 20;
    }
  }

  // ---------------------------------------------------------------- details of one stage

  private detail(g: G, m: MissionSelectMenu): void {
    const id = m.id, r = ROUTES[id], p = m.save.routes.stages[id], n = routeTally(m.save.atParts, id), k = clamp(m.pageT / 0.22), e = out(k), t = m.time;
    const { y, w, h, lean } = DETAIL, x = Math.round(DETAIL.x - (1 - e) * 60);
    g.save();
    g.globalAlpha = k;
    // the whole picture
    slant(g, 'rgba(0,0,0,0.6)', x + 5, y + 6, w, h, lean);
    g.save(); path(g, x, y, w, h, lean); g.clip();
    const im = picture(id);
    R(g, r.dark, x, y, w + lean, h);
    if (im.complete && im.naturalWidth) g.drawImage(im, x + lean / 2, y);
    if (!r.built) { g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha *= 0.7; R(g, '#808080', x, y, w + lean, h); g.restore(); R(g, 'rgba(8,5,16,0.42)', x, y, w + lean, h); }
    g.save(); g.globalAlpha *= 0.85; g.textAlign = 'right'; T(g, r.code.slice(-2), x + w + 2, y + h - 52, '#000000', HUGE); T(g, r.code.slice(-2), x + w, y + h - 54, r.color, HUGE); g.restore();
    g.restore();
    if (!r.built) this.tape(g, x, y + 30, w, h - 30, lean, x + 60);
    if (p.clear) this.stamp(g, x + 62, y + 32, r.color);
    this.outline(g, x, y, w, h, lean, r.color); slant(g, r.color, x, y, 4, h, lean);
    // how far she is there
    const cell = (i: number, label: string, value: string, on: boolean, got = -1, of = 0): void => {
      const cx = x + 2 + (i & 1) * 168, cy = y + h + 7 + (i >> 1) * 29, cw = 162;
      slant(g, C.panel, cx, cy, cw, 24, 5); slant(g, on ? r.color : C.line, cx, cy, 3, 24, 5);
      T(g, label, cx + 11, cy + 7, C.dim);
      g.textAlign = 'right'; T(g, value, cx + cw - 3, cy + 7, on ? r.soft : C.white, on ? FONT_BOLD : FONT); g.textAlign = 'left';
      for (let q = 0; q < of; q++) slant(g, q < got ? r.color : '#3a2a50', cx + 78 + q * 9, cy + 8, 6, 9, 2);
    };
    const yes = (v: boolean): string => (v ? SELECT_TEXT.yes : SELECT_TEXT.no);
    cell(0, SELECT_TEXT.parts, `${n.parts[0]} / ${n.parts[1]}`, n.parts[0] === n.parts[1], n.parts[0], n.parts[1]);
    cell(1, SELECT_TEXT.core, `${n.cores[0]} / ${n.cores[1]}`, n.cores[0] === n.cores[1], n.cores[0], n.cores[1]);
    cell(2, SELECT_TEXT.midBoss, yes(p.midBoss), p.midBoss); cell(3, SELECT_TEXT.mission, yes(p.clear), p.clear);
    // ---- right: what it is
    const tx = Math.round(DETAIL.tx + (1 - e) * 60), tw = 264;
    const cw = T(g, r.code, tx, y + 2, r.color, FONT_BOLD);
    slant(g, r.color, tx + cw + 10, y - 1, 34, 16, 4); T(g, r.kind, tx + cw + 17, y + 2, '#0b0612', FONT_BOLD);
    T(g, r.route, tx, y + 18, C.dim);
    T(g, r.name, tx + 1, y + 35, '#000000', BIG); T(g, r.name, tx, y + 34, C.white, BIG);
    slant(g, r.color, tx, y + 64, 46, 3, 2); R(g, C.line, tx + 48, y + 65, tw - 50, 1);
    let yy = y + 74;
    g.font = FONT;
    const body = !r.built ? [SELECT_TEXT.building] : [r.text, ...(p.entered && r.known ? [r.known] : [])];
    for (const para of body) { for (const l of wrap(g, para, tw - 8)) { T(g, l, tx, yy, C.white); yy += 14; } yy += 3; }
    // ---- what to do
    const rows = m.rows, top = y + h + 66 - rows.length * 23;
    rows.forEach((row, i) => {
      const on = i === m.row && m.departing === null, ry = top + i * 23, off = row === 'depart' && !r.built;
      slant(g, on ? (off ? '#3a2a44' : row === 'depart' ? C.pink : '#2c1638') : C.panel, tx, ry, tw, 20, 5);
      if (on) { slant(g, '#ffffff', tx - 7 - Math.floor(t * 3) % 2, ry, 3, 20, 5); if (row !== 'depart') { R(g, C.pink, tx + 5, ry, tw, 1); R(g, C.pink, tx, ry + 19, tw, 1); } }
      T(g, SELECT_TEXT.rows[row], tx + 16, ry + 4, off ? C.faint : on ? '#ffffff' : C.dim, on || row === 'depart' ? FONT_BOLD : FONT);
      if (row === 'from') {
        const s = m.starts, label = s[m.from]?.label ?? '';
        g.textAlign = 'center'; T(g, label, tx + 178, ry + 4, on ? r.soft : C.white); g.textAlign = 'left';
        for (const [dir, show] of [[-1, m.from > 0], [1, m.from < s.length - 1]] as const) if (show) for (let q = 0; q < 5; q++) R(g, on ? C.pink : C.faint, tx + 178 + dir * (76 - q), ry + 9 - (q), 1, 1 + q * 2);
      }
    });
    if (m.refused !== null) { // it does not exist yet
      const a = clamp((SELECT_NOTE - m.refused) / 0.3), shake = m.refused < 0.3 ? Math.round(Math.sin(m.refused * 70) * 3) : 0, bw = 250, bx = x + 44 + shake, by = y + h - 40;
      g.save(); g.globalAlpha = a; slant(g, '#ff3a5a', bx - 2, by - 2, bw + 4, 28, 7); slant(g, '#24040e', bx, by, bw, 24, 6); g.textAlign = 'center'; T(g, SELECT_TEXT.notReady, bx + bw / 2 + 3, by + 6, '#ffffff', FONT_BOLD); g.restore();
    }
    g.restore();
  }

  /** She sets out: slanted cuts in the colour of the route, then black. */
  private leave(g: G, m: MissionSelectMenu): void {
    const k = clamp(m.departing! / SELECT_DEPART), c = ROUTES[m.id].color;
    for (let i = 0; i < 6; i++) { const e = out(clamp((k - i * 0.07) / 0.45)), w = 150; slant(g, i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? C.pink : c, -260 + i * 118, 0, w * e, VIEW_H, 150); }
    for (let i = 0; i < 6; i++) { const e = out(clamp((k - 0.18 - i * 0.07) / 0.45)); slant(g, '#050308', -262 + i * 118, 0, 156 * e, VIEW_H, 150); }
    if (k > 0.86) R(g, '#000000', 0, 0, VIEW_W, VIEW_H);
  }

  // ---------------------------------------------------------------- equipment, on the pages the game has for it

  private equip(g: G, m: MissionSelectMenu, ui: G | null): void {
    const e = m.equip!, back = ui ?? g, k = ui ? ui.canvas.width / VIEW_W : 1;
    if (!this.page) { this.page = document.createElement('canvas'); this.page.width = VIEW_W; this.page.height = VIEW_H; }
    const u = this.page.getContext('2d')!;
    u.setTransform(1, 0, 0, 1, 0, 0); u.imageSmoothingEnabled = false; u.clearRect(0, 0, VIEW_W, VIEW_H);
    if (e.tab === 'weapons') drawPausePage(u, e.weapons, 'AT 파츠');
    else { drawCustomizeBack(back, e.parts, this.standing, m.time, k); drawCustomize(u, e.parts, e.tuning.maxHp, e.tuning.maxHp, wrap, '무기'); }
    u.save(); u.textBaseline = 'top'; u.textAlign = 'center';
    (['weapons', 'parts'] as const).forEach((tab, i) => { const on = e.tab === tab, x = VIEW_W - 176 + i * 84; slant(u, on ? C.pink : '#2a2c48', x, VIEW_H - 20, 76, 16, 5); T(u, tab === 'weapons' ? '무기' : 'AT 파츠', x + 41, VIEW_H - 18, on ? '#ffffff' : '#a3a4c4', on ? FONT_BOLD : FONT); });
    u.restore();
    back.save(); back.setTransform(1, 0, 0, 1, 0, 0); back.imageSmoothingEnabled = false; back.globalAlpha = 1;
    back.drawImage(this.page, 0, 0, VIEW_W * k, VIEW_H * k);
    back.restore();
  }
}
