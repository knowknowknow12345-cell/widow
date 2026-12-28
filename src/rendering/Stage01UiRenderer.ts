import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { GameWorld } from '../core/GameWorld';
import { DOC_TIMING, type BossBarView, type Stage01Director, type Toast } from '../story/Stage01Director';
import { FINAL_REVIEW, SEARCH_CATEGORIES, SEARCH_NONE, SEARCH_TERM } from '../story/Stage01Text';
import { FONT, FONT_BOLD } from './Fonts';
import { SEUNGSA, SeungsaRenderer } from './SeungsaRenderer';

/**
 * STAGE 01 screen UI (read only): checkpoint / lock toasts, the terminal prompt, the long boss bar,
 * the corporate document terminal (dark navy + teal / white, apart from the pink dialogue box) and the
 * STAGE CLEAR screen (black, white / pink, pink threads; no rank, score or time).
 */
const K = SEUNGSA;
const BIG = '24px Galmuri11Bold, Galmuri11, monospace';

export class Stage01UiRenderer {
  private logo: SeungsaRenderer;

  constructor(w: GameWorld) { this.logo = new SeungsaRenderer(w); }

  /** World pass (camera transform on): "[Enter] 조사" over a terminal. */
  drawWorld(g: CanvasRenderingContext2D, s: Stage01Director, now: number): void {
    const pr = s.prompt;
    if (!pr) return;
    const bob = Math.round(Math.sin(now * 4) * 1.5);
    const text = pr.read ? '다시 조사' : '조사';
    g.font = FONT;
    const tw = Math.ceil(g.measureText(text).width);
    const w = tw + 52, x = Math.round(pr.x - w / 2), y = Math.round(pr.y + bob);
    g.fillStyle = 'rgba(8,14,24,0.85)'; g.fillRect(x, y, w, 18);
    g.fillStyle = K.teal; g.fillRect(x, y, w, 1); g.fillRect(x, y + 17, w, 1);
    g.fillStyle = K.white; g.fillRect(x + 4, y + 3, 38, 12);
    g.fillStyle = K.navyDark; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '8px monospace'; g.fillText('ENTER', x + 23, y + 9);
    g.font = FONT; g.fillStyle = K.white; g.textAlign = 'left';
    g.fillText(text, x + 47, y + 10);
    g.textBaseline = 'alphabetic';
  }

  /** Screen pass under the dialogue layer: toast, boss bar, document terminal. */
  drawScreen(g: CanvasRenderingContext2D, s: Stage01Director, now: number): void {
    if (s.toast) drawToast(g, s.toast, K.teal, K.white);
    if (s.bossBar) this.drawBossBar(g, s, now);
    if (s.doc) this.drawDoc(g, s, now);
  }

  /** Long bar at the bottom: black / dark purple frame, pink → red fill, damage trail, 50 % mark (명세 35). */
  private drawBossBar(g: CanvasRenderingContext2D, s: Stage01Director, now: number): void { drawLongBossBar(g, s.bossBar!, now); }

  // ------------------------------------------------------------------ document terminal

  private drawDoc(g: CanvasRenderingContext2D, s: Stage01Director, now: number): void {
    const d = s.doc!;
    const W = 500, H = 268, x = Math.round((VIEW_W - W) / 2), y = Math.round((VIEW_H - H) / 2) - 6;
    const open = Math.min(1, (d.step === 'auth' ? d.t : 1) / 0.15);
    g.save();
    g.fillStyle = `rgba(0,0,0,${0.55 * open})`; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalAlpha = open;
    g.fillStyle = '#0a121e'; g.fillRect(x, y, W, H);
    g.fillStyle = '#0e1a2a'; for (let yy = y + 2; yy < y + H; yy += 3) g.fillRect(x, yy, W, 1); // scanlines
    g.fillStyle = K.teal; g.fillRect(x, y, W, 1); g.fillRect(x, y + H - 1, W, 1); g.fillRect(x, y, 1, H); g.fillRect(x + W - 1, y, 1, H);
    // header: logo, system name, classification
    g.fillStyle = K.navy; g.fillRect(x + 1, y + 1, W - 2, 28);
    this.logo.drawLogo(g, x + 20, y + 19, 0.7, true, false);
    g.font = FONT_BOLD; g.fillStyle = K.white; g.textAlign = 'left';
    g.fillText('승사전자 사내 보안 단말', x + 40, y + 18);
    g.font = '8px monospace'; g.fillStyle = K.tealSoft;
    g.fillText('SEUNGSA ELECTRONICS · INTERNAL SYSTEM', x + 40, y + 26);
    const t = d.terminal;
    const label = t ? t.label : '운용 자료';
    g.font = FONT; const lw = Math.ceil(g.measureText(label).width) + 14;
    g.strokeStyle = K.teal; g.lineWidth = 1; g.strokeRect(x + W - lw - 9.5, y + 7.5, lw, 15);
    g.fillStyle = K.teal; g.textAlign = 'center'; g.fillText(label, x + W - 9 - lw / 2, y + 19);
    const bx = x + 18, by = y + 48, bw = W - 36;
    g.textAlign = 'left';
    switch (d.step) {
      case 'auth': {
        g.font = FONT; g.fillStyle = K.tealSoft;
        g.fillText('> 사원 인증 요청', bx, by);
        g.fillText('> 인증 정보 확인 중' + '.'.repeat(1 + Math.floor(d.t * 6) % 3), bx, by + 18);
        if (Math.floor(now * 3) % 2) { g.fillStyle = K.white; g.fillRect(bx, by + 28, 7, 2); }
        break;
      }
      case 'progress': case 'granted': {
        g.font = FONT; g.fillStyle = K.tealSoft;
        g.fillText('> 사원 인증 요청', bx, by);
        g.fillText('> 보안 등급 확인', bx, by + 18);
        const k = d.step === 'granted' ? 1 : Math.min(1, d.t / DOC_TIMING.progress);
        g.fillStyle = '#16283a'; g.fillRect(bx, by + 32, bw, 10);
        g.fillStyle = K.teal; g.fillRect(bx, by + 32, Math.round(bw * k), 10);
        g.fillStyle = K.white; g.textAlign = 'right'; g.fillText(`${Math.round(k * 100)}%`, bx + bw, by + 58);
        if (d.step === 'granted') {
          g.textAlign = 'center'; g.font = FONT_BOLD;
          g.fillStyle = Math.floor(d.t * 8) % 2 ? K.white : K.teal;
          g.fillText('접근 허가 · ACCESS GRANTED', x + W / 2, by + 96);
        }
        break;
      }
      case 'doc': if (t) this.drawDocument(g, t.title, t.body, t.bullets, bx, by, bw, d.t); break;
      case 'search': this.drawSearch(g, d.t, d.searched, bx, by, bw, now); break;
      case 'review': this.drawReview(g, d.t, bx, by, bw); break;
    }
    // footer
    g.fillStyle = '#16283a'; g.fillRect(x + 1, y + H - 18, W - 2, 17);
    g.font = '8px monospace'; g.textAlign = 'left'; g.fillStyle = '#5f7f94';
    g.fillText('더 나은 기술, 더 나은 내일.', x + 10, y + H - 7);
    if (d.closable) {
      g.textAlign = 'right'; g.font = FONT;
      g.fillStyle = Math.floor(now * 2) % 2 ? K.white : K.tealSoft;
      g.fillText('Enter / Z : 닫기', x + W - 10, y + H - 5);
    }
    g.restore();
  }

  private drawDocument(g: CanvasRenderingContext2D, title: string, body: string[], bullets: string[] | undefined, x: number, y: number, w: number, t: number): void {
    // short load: lines appear one after another
    g.font = FONT_BOLD; g.fillStyle = K.white;
    let yy = y;
    for (const l of wrap(g, title, w)) { g.fillText(l, x, yy); yy += 16; }
    g.fillStyle = K.teal; g.fillRect(x, yy - 8, w, 1);
    yy += 10;
    g.font = FONT;
    let i = 0;
    const shown = Math.floor(t / 0.12);
    for (const para of body) {
      for (const l of wrap(g, para, w)) { if (i++ < shown) { g.fillStyle = '#d8e8ee'; g.fillText(l, x, yy); } yy += 16; }
      yy += 6;
    }
    for (const b of bullets ?? []) {
      if (i++ < shown) { g.fillStyle = K.teal; g.fillRect(x + 2, yy - 6, 3, 3); g.fillStyle = '#d8e8ee'; g.fillText(b, x + 12, yy); }
      yy += 18;
    }
  }

  private drawSearch(g: CanvasRenderingContext2D, t: number, searched: number, x: number, y: number, w: number, now: number): void {
    g.font = FONT_BOLD; g.fillStyle = K.white;
    g.fillText('사내 통합 검색', x, y);
    g.fillStyle = K.teal; g.fillRect(x, y + 8, w, 1);
    // the query field
    g.strokeStyle = K.teal; g.strokeRect(x + 0.5, y + 18.5, w - 1, 19);
    const n = Math.min(SEARCH_TERM.length, Math.floor(t / DOC_TIMING.typing * SEARCH_TERM.length));
    g.font = FONT; g.fillStyle = K.white;
    const q = SEARCH_TERM.slice(0, n);
    g.fillText('검색어: ' + q, x + 8, y + 32);
    if (Math.floor(now * 3) % 2 && t < DOC_TIMING.typing + 0.3) { g.fillRect(x + 12 + g.measureText('검색어: ' + q).width, y + 23, 6, 11); }
    // categories
    let yy = y + 60;
    for (let i = 0; i < SEARCH_CATEGORIES.length; i++) {
      const done = i < searched, active = i === searched && t >= DOC_TIMING.typing;
      g.fillStyle = done ? '#d8e8ee' : '#5f7f94';
      g.fillText(SEARCH_CATEGORIES[i], x + 8, yy);
      g.textAlign = 'right';
      if (done) { g.fillStyle = '#ff8c9a'; g.fillText(SEARCH_NONE, x + w - 8, yy); }
      else if (active) { g.fillStyle = K.tealSoft; g.fillText('검색 중' + '.'.repeat(1 + Math.floor(now * 6) % 3), x + w - 8, yy); }
      g.textAlign = 'left';
      g.fillStyle = '#16283a'; g.fillRect(x, yy + 6, w, 1);
      yy += 22;
    }
  }

  /** The last screen before she lets go of the keyboard: efficiency / cost / profit (no numbers). */
  private drawReview(g: CanvasRenderingContext2D, t: number, x: number, y: number, w: number): void {
    g.font = FONT_BOLD; g.fillStyle = K.white;
    g.fillText(FINAL_REVIEW.title, x, y);
    g.fillStyle = K.teal; g.fillRect(x, y + 8, w, 1);
    g.font = FONT;
    FINAL_REVIEW.rows.forEach((row, i) => {
      const yy = y + 36 + i * 40;
      g.fillStyle = '#d8e8ee'; g.fillText(row, x + 4, yy);
      // trend line, no figures
      g.strokeStyle = i === 1 ? '#ff8c9a' : K.teal; g.lineWidth = 1;
      g.beginPath();
      const k = Math.min(1, t / 1.2);
      for (let j = 0; j <= 20 * k; j++) {
        const px = x + 120 + j * ((w - 130) / 20);
        const v = i === 1 ? j / 20 : 1 - j / 20;
        g.lineTo(px, yy - 4 - Math.round(v * 16) + (j % 3 === 1 ? 1 : 0));
      }
      g.stroke();
      g.fillStyle = '#16283a'; g.fillRect(x, yy + 10, w, 1);
    });
  }

  // ------------------------------------------------------------------ clear screen (명세 49)

  drawClear(g: CanvasRenderingContext2D, s: Stage01Director, now: number): void {
    if (s.clear) drawClearScreen(g, { code: 'STAGE 01', name: '승사전자', sub: '陞巳電子' }, s.clear.t, s.clear.canLeave, now);
  }
}

/** What the clear screen says: number, name, a small line, and (from STAGE 02 on) what was found of the AT PARTS. */
export interface ClearText { code: string; name: string; sub: string; found?: readonly string[] }
export function drawClearScreen(g: CanvasRenderingContext2D, s: ClearText, t: number, canLeave: boolean, now: number): void {
    const a = Math.min(1, t / 0.8);
    g.save();
    g.fillStyle = '#000'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    g.globalAlpha = a;
    // pink threads drifting across
    for (let i = 0; i < 7; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,79,168,0.45)' : 'rgba(255,140,198,0.25)';
      g.lineWidth = 1;
      g.beginPath();
      const y0 = 40 + i * 44, ph = now * 0.6 + i * 1.7;
      for (let x = -10; x <= VIEW_W + 10; x += 8) g.lineTo(x, y0 + Math.sin(x * 0.012 + ph) * 14 + Math.sin(x * 0.031 + ph * 1.3) * 5);
      g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const rise = Math.round((1 - a) * 8);
    g.font = BIG; g.fillStyle = '#ff4fa8'; g.fillText('STAGE CLEAR', VIEW_W / 2 + 1, 132 + rise + 1);
    g.fillStyle = '#ffffff'; g.fillText('STAGE CLEAR', VIEW_W / 2, 132 + rise);
    g.fillStyle = '#ff4fa8'; g.fillRect(VIEW_W / 2 - 90, 146 + rise, 180, 1);
    g.font = FONT_BOLD; g.fillStyle = '#ff8cc6'; g.fillText(s.code, VIEW_W / 2, 170 + rise);
    g.font = FONT_BOLD; g.fillStyle = '#ffffff'; g.fillText(s.name, VIEW_W / 2, 196 + rise);
    g.font = FONT; g.fillStyle = '#c8b8d0'; g.fillText(s.sub, VIEW_W / 2, 214 + rise);
    s.found?.forEach((l, i) => { g.fillStyle = '#7fd6da'; g.fillText(l, VIEW_W / 2, 240 + i * 17 + rise); });
    if (canLeave) {
      g.font = FONT; g.fillStyle = Math.floor(now * 2) % 2 ? '#ff8cc6' : '#ff4fa8';
      g.fillText('Z / Enter', VIEW_W / 2, 290);
    }
    g.restore();
}

/** Short message at the top centre: `main` = checkpoint colour, `light` = done / worked. */
export function drawToast(g: CanvasRenderingContext2D, t: Toast, main: string, light: string): void {
  const a = Math.min(1, t.t / 0.15, (2.4 - t.t) / 0.4);
  if (a <= 0) return;
  const col = t.kind === 'warn' ? '#ff3a46' : t.kind === 'clear' ? light : main;
  g.save();
  g.globalAlpha = a;
  g.font = FONT_BOLD;
  const w = Math.ceil(g.measureText(t.text).width) + 40, x = Math.round((VIEW_W - w) / 2), y = 54;
  g.fillStyle = 'rgba(6,8,14,0.82)'; g.fillRect(x, y, w, 22);
  g.fillStyle = col; g.fillRect(x, y, 3, 22); g.fillRect(x + w - 3, y, 3, 22);
  if (t.kind === 'checkpoint') { g.fillRect(x + 10, y + 8, 6, 6); }
  else if (t.kind === 'warn') { g.fillRect(x + 12, y + 6, 2, 7); g.fillRect(x + 12, y + 15, 2, 2); }
  g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(t.text, x + w / 2 + 6, y + 12);
  g.restore();
  g.textBaseline = 'alphabetic';
}

/** Greedy wrap on spaces (Korean sentences break between words). */
export function wrap(g: CanvasRenderingContext2D, text: string, width: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const tryLine = line ? line + ' ' + word : word;
    if (line && g.measureText(tryLine).width > width) { out.push(line); line = word; } else line = tryLine;
  }
  if (line) out.push(line);
  return out;
}

/** Colours of a long boss bar; `notch`: a small mark over the line at which the second phase begins. */
export interface BossBarLook { frame: string; glow: string; fill1: readonly [string, string]; fill2: readonly [string, string]; notch?: boolean; /** One line at the very bottom, names beside the bar: the floor above it stays in sight. */ slim?: boolean }
const AT_BAR: BossBarLook = { frame: '#2a1238', glow: '255,40,70', fill1: ['#ff4fa8', '#e0305a'], fill2: ['#ff2a4a', '#c0102a'] };

/** Long bar at the bottom: dark frame, fill, damage trail, mark at the half (명세 35; also the STAGE 02 boss). */
export function drawLongBossBar(g: CanvasRenderingContext2D, b: BossBarView, now: number, c: BossBarLook = AT_BAR): void {
  const slim = !!c.slim, W = slim ? 236 : 440, H = slim ? 7 : 8, x = Math.round((VIEW_W - W) / 2), y = VIEW_H - (slim ? 11 : 22);
  const side = slim ? 102 : 6, over = slim ? 5 : 16, full = H + (slim ? 9 : 22), fx = x - side, fw0 = W + side * 2;
  g.save();
  g.globalAlpha = b.alpha;
  // frame
  g.fillStyle = 'rgba(6,2,10,0.9)'; g.fillRect(fx, y - over, fw0, full);
  g.fillStyle = c.frame; g.fillRect(fx, y - over, fw0, 1); g.fillRect(fx, y - over + full - 1, fw0, 1);
  g.fillRect(fx, y - over, 1, full); g.fillRect(fx + fw0 - 1, y - over, 1, full);
  const p2 = b.phase === 2;
  if (p2) { // phase 2: the frame glows
    g.fillStyle = `rgba(${c.glow},${0.35 + 0.25 * Math.sin(now * 6)})`;
    g.fillRect(fx, y - over - 1, fw0, 1); g.fillRect(fx, y - over + full, fw0, 1);
  }
  g.fillStyle = '#1a0a22'; g.fillRect(x - 1, y - 1, W + 2, H + 2);
  g.fillStyle = '#12060e'; g.fillRect(x, y, W, H);
  // damage trail, then the fill
  g.fillStyle = '#f0d0e0'; g.fillRect(x, y, Math.round(W * b.trail), H);
  const fw = Math.round(W * b.hp);
  const grad = g.createLinearGradient(x, 0, x + W, 0);
  const [from, to] = p2 ? c.fill2 : c.fill1;
  grad.addColorStop(0, from); grad.addColorStop(1, to);
  g.fillStyle = grad; g.fillRect(x, y, fw, H);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x, y, fw, 2);
  if (b.flash > 0) { g.fillStyle = `rgba(255,255,255,${b.flash * 0.7})`; g.fillRect(x, y, W, H); }
  // 50 % marker (phase line)
  if (c.notch) { g.fillStyle = p2 ? '#5b4a7a' : '#f3e6ef'; for (let i = 0; i < 3; i++) g.fillRect(x + W / 2 - 2 + i, y - 4 + i, 5 - i * 2, 1); }
  g.fillStyle = p2 ? '#ff8ca0' : '#d8c8e8'; g.fillRect(x + W / 2, y - (slim ? 1 : 3), 1, H + (slim ? 2 : 6));
  // names
  g.textAlign = 'left'; g.font = FONT_BOLD; g.fillStyle = '#f3e6ef';
  if (slim) { g.textBaseline = 'middle'; g.fillText(b.name, fx + 6, y + 4); } else g.fillText(b.name, x, y - 4);
  g.font = '8px monospace'; g.fillStyle = '#a890b8';
  g.textAlign = 'right';
  if (slim) { g.textAlign = 'left'; g.fillText(p2 ? b.nameEn + ' · II' : b.nameEn, x + W + 9, y + 4); } else g.fillText(p2 ? 'PHASE 2 · ' + b.nameEn : b.nameEn, x + W, y - 5);
  g.restore();
}
