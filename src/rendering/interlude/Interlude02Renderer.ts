import people from '../../../assets/characters/interlude02/people.json';
import home from '../../../assets/scenes/home/home.json';
import cribs from '../../../assets/scenes/crib/crib.json';
import hospital from '../../../assets/scenes/hospital/hospital.json';
import type { AnimInput } from '../../animation/AnimationController';
import { HOME, HomeWidow } from '../../animation/HomeWidow';
import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { LAYOUT02, type Figure, type Interlude02Director } from '../../story/Interlude02Director';
import { CharacterRenderer } from '../CharacterRenderer';
import { drawSkipHold } from '../Stage02UiRenderer';
import { sheet } from '../StageArt';
import { StoryRenderer } from '../StoryRenderer';
import { BAR_TABLE, drawBarLight, drawBarTable, drawTumbler, interludeBackground } from './InterludeBackgrounds';
import { InformantRenderer } from './InformantRenderer';
import type { ActorFrame } from './TempActors';
import { drawVhs } from './Vhs';
import { WidowRig } from './WidowRig';

type G = CanvasRenderingContext2D;
interface Clip { frames: number[]; ticks: number[]; loop: boolean }
interface Sheet { src: string; cols: number; w: number; h: number; anchor: number[]; clips: Record<string, Clip> }
const SHEETS = people as unknown as Record<'husband' | 'gown', Sheet>;
const FLOOR = LAYOUT02.floorY;
const R = (g: G, x: number, y: number, w: number, h: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

/** Picture of a clip at tick `t`. */
export function frameOf(c: Clip, t: number): number {
  const all = c.ticks.reduce((a, b) => a + b, 0);
  let q = c.loop ? t % all : Math.min(t, all - 1);
  for (let i = 0; i < c.frames.length; i++) { if (q < c.ticks[i]) return c.frames[i]; q -= c.ticks[i]; }
  return c.frames[c.frames.length - 1];
}

const layer = (): HTMLCanvasElement => { const c = document.createElement('canvas'); c.width = VIEW_W; c.height = VIEW_H; return c; };

/** INTERLUDE 02 view (read-only): the bar as in INTERLUDE 01, the dream on its old tape, the hospital room. */
export class Interlude02Renderer {
  private readonly story = new StoryRenderer(null);
  private readonly widow = new WidowRig();
  private informant = new InformantRenderer();
  private lastScene = '';
  private readonly pic = layer();
  private readonly ui = layer();
  private readonly one = layer();
  private last = 0;

  draw(g: G, d: Interlude02Director, hi: G | null): void {
    const now = performance.now(), dt = this.last && !d.paused ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    const p = this.pic.getContext('2d')!, v = d.dialogue.view;
    p.setTransform(1, 0, 0, 1, 0, 0);
    p.globalAlpha = 1;
    p.imageSmoothingEnabled = false;
    R(p, 0, 0, VIEW_W, VIEW_H, '#000');
    if (this.lastScene !== d.scene) { this.lastScene = d.scene; this.informant = new InformantRenderer(); }
    if (d.shown === 'bar') this.bar(p, d, dt);
    else if (d.shown === 'dream') this.dream(p, d, dt);
    else if (d.shown === 'ward') this.ward(p, d, dt);

    const u = this.ui.getContext('2d')!;
    u.setTransform(1, 0, 0, 1, 0, 0);
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    u.imageSmoothingEnabled = false;
    const black = (): void => { if (v.fade > 0) { u.fillStyle = `rgba(0,0,0,${v.fade})`; u.fillRect(0, 0, VIEW_W, VIEW_H); } };
    // a voice out of the black: the box stands on it; else it goes dark with everything
    if (d.shown === 'black') { black(); this.story.drawDialogue(u, v); } else { this.story.drawDialogue(u, v); black(); }

    drawSkipHold(u, d.skip, d.tape ? '#b8b8b8' : undefined);
    if (d.paused && !d.tape) this.pause(u);

    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    if (d.tape && hi) R(g, 0, 0, VIEW_W, VIEW_H, '#000'); // the dream is put together on the fine layer
    else g.drawImage(this.pic, 0, 0);
    g.restore();

    const target = hi ?? g, k = target === g ? 1 : target.canvas.width / VIEW_W;
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    if (hi) hi.clearRect(0, 0, hi.canvas.width, hi.canvas.height);
    target.imageSmoothingEnabled = false;
    if (d.tape && hi) target.drawImage(this.pic, 0, 0, VIEW_W * k, VIEW_H * k);
    this.story.portrait.draw(target, v, d.time, dt);
    target.imageSmoothingEnabled = false;
    target.drawImage(this.ui, 0, 0, VIEW_W * k, VIEW_H * k);
    if (d.tape) { // one picture on the tape: the room, she, the box
      drawVhs(target, d.time, d.noise.v);
      if (d.paused) { u.clearRect(0, 0, VIEW_W, VIEW_H); this.pause(u); target.drawImage(this.ui, 0, 0, VIEW_W * k, VIEW_H * k); }
    }
    target.restore();
  }

  private pause(u: G): void {
    u.fillStyle = 'rgba(0,0,0,0.5)'; u.fillRect(0, 0, VIEW_W, VIEW_H);
    u.textAlign = 'center'; u.fillStyle = '#fff';
    u.font = '16px monospace'; u.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    u.font = '8px monospace'; u.fillText('ESC 재개', VIEW_W / 2, VIEW_H / 2 + 14);
    u.textAlign = 'left';
  }

  private talking(d: Interlude02Director, who: string): boolean { const v = d.dialogue.view; return d.speaking === who && v.box >= 1 && v.shown < v.text.length; }

  // ------------------------------------------------------------------ the bar

  private bar(p: G, d: Interlude02Director, dt: number): void {
    const o = this.one.getContext('2d')!;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalAlpha = 1;
    o.drawImage(interludeBackground('bar'), 0, 0);
    drawBarLight(o, d.time);
    const f = this.informant.draw(o, d.informant, FLOOR, dt, this.talking(d, 'informant'));
    const w = d.widow, t = w.poseT;
    const hand = { x: w.x + 30, y: BAR_TABLE.top - 3 };
    const upper: AnimInput['upper'] =
      w.pose === 'place' ? { clip: 'paperPut', t: Math.min(1, t / 0.4), ik: hand, ikArm: 'near' }
        : w.pose === 'sway' ? { clip: 'sway', t: (t / 2.2) % 1 }
          : w.pose === 'brace' ? { clip: 'tableReach', t: Math.min(1, t / 0.9) }
            : w.pose === 'faint' ? { clip: 'faint', t: Math.min(1, t / 0.75) } : null;
    drawBarTable(o);
    // she stands on our side of its end, so that she is seen falling forward along it
    this.widow.draw(o, w, FLOOR, dt, upper, VIEW_H);
    this.barProps(o, d, f);

    // tired eyes: the room sways, sees double, and closes in from the edges
    const s = d.shake.v, b = d.blur.v;
    const x = Math.sin(d.time * 5.1) * 1.6 * s + Math.sin(d.time * 1.9) * 2.4 * b, y = Math.sin(d.time * 6.3) * 1.1 * s;
    p.imageSmoothingEnabled = b > 0;
    const grow = 1 + 0.02 * s, W = VIEW_W * grow, H = VIEW_H * grow, X = (VIEW_W - W) / 2 + x, Y = (VIEW_H - H) / 2 + y;
    p.drawImage(this.one, X, Y, W, H);
    if (b > 0) for (const [dx, dy, a] of [[-5, 1, 0.5], [5, -1, 0.34], [-2, -3, 0.26], [3, 3, 0.2]]) { p.globalAlpha = a * b; p.drawImage(this.one, X + dx * b, Y + dy * b, W, H); }
    p.globalAlpha = 1;
    p.imageSmoothingEnabled = false;
    if (d.edge.v > 0) {
      const e = d.edge.v, pulse = 0.04 * Math.sin(d.time * 6.6);
      const v = p.createRadialGradient(VIEW_W / 2, 190, Math.max(10, 250 - 150 * e), VIEW_W / 2, 190, 430 - 90 * e);
      v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${Math.min(1, 0.9 * e + pulse)})`);
      p.fillStyle = v; p.fillRect(0, 0, VIEW_W, VIEW_H);
    }
  }

  private barProps(g: G, d: Interlude02Director, inf: ActorFrame): void {
    const p = d.props, top = BAR_TABLE.top, L = LAYOUT02.bar;
    const gx = p.glass === 'table' ? L.informant - 32 : Math.round(inf.nearHand.x), gy = p.glass === 'table' ? top + 1 : Math.round(inf.nearHand.y + 4);
    drawTumbler(g, gx, gy, p.glassFill);
    if (p.papers === 'none') return;
    const flat = (x: number): void => { R(g, x - 13, top - 3, 26, 4, '#8f8a7c'); R(g, x - 12, top - 3, 24, 1, '#ffffff'); R(g, x - 12, top - 2, 25, 1, '#d8d2c2'); R(g, x - 11, top - 1, 24, 1, '#f1ece0'); };
    if (p.papers === 'hand') { const h = this.widow.hand('handL', d.widow.x, FLOOR); R(g, h.x - 6, h.y - 3, 13, 17, '#5b564c'); R(g, h.x - 5, h.y - 2, 11, 15, '#f1ece0'); for (let i = 0; i < 4; i++) R(g, h.x - 3, h.y + i * 3, 7 - (i % 2) * 2, 1, '#8b8577'); R(g, h.x - 5, h.y - 2, 11, 2, '#7fb7c0'); return; }
    if (p.papers === 'hers') { flat(L.papers); return; }
    if (d.informant.pose !== 'leaf') { flat(L.papersHis - 2); return; }
    // he leafs through them: the sheaf upright in his hand, one sheet turning over
    const x = Math.round(inf.nearHand.x), y = Math.round(inf.nearHand.y), k = (d.time * 0.9) % 1;
    R(g, x - 4, y - 15, 6, 18, '#5b564c'); R(g, x - 3, y - 14, 4, 16, '#f1ece0'); R(g, x - 2, y - 14, 1, 16, '#c7c0ae');
    const s = Math.round(Math.sin(k * Math.PI) * 9);
    R(g, x + 1, y - 14 - (s >> 2), Math.max(1, s), 15, '#ffffff'); for (let i = 0; i < 4; i++) if (s > 4) R(g, x + 3, y - 11 + i * 3 - (s >> 2), s - 4, 1, '#a8a294');
    flat(L.papersHis - 6);
  }

  // ------------------------------------------------------------------ the dream

  /** Widow at home: her rig of then on the poses of the scene, painted like the playable one. */
  private readonly home = new HomeWidow();
  private readonly homePaint = new CharacterRenderer();
  private atHome(g: G, f: Figure, y: number, dt: number): void {
    this.home.update(dt, HOME.poses[frameOf(HOME.clips[f.clip], f.t)], f.x, y, f.facing);
    this.homePaint.paint(this.home.body, f.x, y, f.facing);
    const X = Math.round(f.x), a = this.home.driver, h = this.home.body.rig.bone('HandFar'), at = h.pointAt(h.length * 0.7);
    if (a !== null) this.driver(g, X + f.facing * at.x, y + at.y, Math.cos(a) * f.facing, Math.sin(a));
    g.drawImage(this.homePaint.canvas, X - CharacterRenderer.OX, y - CharacterRenderer.OY);
  }

  private driver(g: G, x: number, y: number, u: number, v: number): void {
    const line = (c: string, a: number, b: number, w: number): void => { for (let i = a; i <= b; i++) R(g, x + u * i - (w - 1) / 2, y + v * i - (w - 1) / 2, w, w, c); };
    line('#1a121f', -5, 4, 5); line('#1a121f', 4, 13, 3); line('#c25a4a', -4, 3, 3); line('#c9d2da', 4, 12, 1);
  }

  private figure(g: G, who: 'husband' | 'gown', f: Figure, y: number): void {
    const s = SHEETS[who], c = s.clips[f.clip], n = frameOf(c, f.t), [ax, ay] = s.anchor;
    g.save();
    g.translate(Math.round(f.x), y);
    if (f.facing < 0) g.scale(-1, 1);
    g.drawImage(sheet(s.src), (n % s.cols) * s.w, Math.floor(n / s.cols) * s.h, s.w, s.h, -ax, -ay, s.w, s.h);
    g.restore();
  }

  private dream(p: G, d: Interlude02Director, dt: number): void {
    const L = LAYOUT02.home, v = d.view, o = this.one.getContext('2d')!, t = d.time;
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.globalAlpha = 1;
    o.imageSmoothingEnabled = false;
    for (const i of home.items) if (i.id !== 'tools' || d.crib !== 'done') o.drawImage(sheet(i.src), i.x, i.y);
    // dust in the sun
    for (let i = 0; i < 16; i++) {
      const k = (t * 0.03 + i * 0.137) % 1, x = 150 + ((i * 53) % 210) + k * 90 + Math.sin(t * 0.7 + i) * 6, y = 90 + ((i * 37) % 60) + k * 120;
      o.fillStyle = `rgba(255,255,255,${0.35 * Math.sin(k * Math.PI)})`; o.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    const c = cribs.items.find((i) => i.id === d.crib)!;
    o.fillStyle = 'rgba(40,24,14,0.22)'; o.beginPath(); o.ellipse(L.crib + 58, FLOOR + 1, 62, 5, 0, 0, 7); o.fill();
    o.drawImage(sheet(c.src), L.crib, L.cribY);
    if (d.couple.v > 0) {
      for (const f of [d.her, d.him]) { o.fillStyle = `rgba(40,24,14,${0.2 * d.couple.v})`; o.beginPath(); o.ellipse(f.x + 3, FLOOR, 30, 4, 0, 0, 7); o.fill(); }
      o.globalAlpha = d.couple.v;
      if (d.warp.v > 0) this.torn(o, d); else this.figure(o, 'husband', d.him, FLOOR);
      this.atHome(o, d.her, FLOOR, dt);
      o.globalAlpha = 1;
    }
    // light from the window behind them: whatever he turns towards it stays in shade
    const sun = o.createLinearGradient(120, 40, 420, 300);
    sun.addColorStop(0, 'rgba(255,255,255,0.3)'); sun.addColorStop(0.55, 'rgba(255,255,255,0.05)'); sun.addColorStop(1, 'rgba(0,0,0,0.12)');
    o.fillStyle = sun; o.fillRect(0, 0, VIEW_W, VIEW_H);

    const jx = Math.sin(t * 2.3) * 0.5 + (Math.sin(t * 13.7) > 0.93 ? 1 : 0), jy = Math.sin(t * 1.7) * 0.5;
    p.imageSmoothingEnabled = v.k % 1 !== 0;
    p.drawImage(this.one, VIEW_W / 2 - v.x * v.k + jx, VIEW_H / 2 - v.y * v.k + jy, VIEW_W * v.k, VIEW_H * v.k);
    p.imageSmoothingEnabled = false;
    if (d.closeup.v > 0) { p.globalAlpha = d.closeup.v; p.drawImage(sheet('home_hands.png'), Math.round(jx) - 6, Math.round(jy) - 4, VIEW_W + 12, VIEW_H + 7); p.globalAlpha = 1; }
  }

  /** He comes apart in strips, wider and wider. */
  private readonly strip = layer();
  private torn(o: G, d: Interlude02Director): void {
    const s = this.strip.getContext('2d')!, w = d.warp.v, t = Math.floor(d.time * 12);
    s.clearRect(0, 0, VIEW_W, VIEW_H);
    s.imageSmoothingEnabled = false;
    this.figure(s, 'husband', d.him, FLOOR);
    const x0 = d.him.x - 72;
    for (let y = FLOOR - 116; y < FLOOR + 4; y += 4) {
      const k = Math.sin(y * 0.21 + t * 1.3) + Math.sin(y * 0.67 - t * 2.1) * 0.7, dx = Math.round(k * 26 * w * w), wide = 144 * (1 + Math.abs(k) * 0.5 * w);
      o.drawImage(this.strip, x0, y, 144, 4, x0 + dx - (wide - 144) / 2, y, wide, 4);
    }
  }

  // ------------------------------------------------------------------ the hospital

  private ward(p: G, d: Interlude02Director, dt: number): void {
    const L = LAYOUT02.ward, t = d.time;
    for (const i of hospital.items) {
      if ('front' in i) continue;
      p.drawImage(sheet(i.src), i.x, i.y);
      if (i.id === 'door' && d.door) { // open: the bright corridor
        R(p, i.x + 7, i.y + 7, 64, 170, '#10161a'); R(p, i.x + 9, i.y + 9, 60, 168, '#f3f8f5'); R(p, i.x + 9, i.y + 100, 60, 77, '#cfe4df'); R(p, i.x + 9, i.y + 158, 60, 19, '#c4cfce'); R(p, i.x + 9, i.y + 98, 60, 2, '#ffffff');
        R(p, i.x + 66, i.y + 9, 5, 168, '#b2946e');
      }
      if (i.id === 'monitor') this.pulse(p, i.x + 7, i.y + 5, t);
    }
    // the drip and its line
    p.strokeStyle = '#8fb4c0'; p.lineWidth = 1; p.beginPath(); p.moveTo(134.5, 112); p.bezierCurveTo(140, 190, 176, 176, 222, 226); p.stroke();
    const k = (t % 1.6) / 1.6; if (k < 0.3) R(p, 134, 112 + k * 30, 1, 2, '#ffffff');
    const inf = d.informant;
    if (inf.visible) this.informant.draw(p, inf, FLOOR, dt, this.talking(d, 'informant'));
    this.figure(p, 'gown', d.patient, L.bedY);
    const c = hospital.items.find((i) => i.id === 'cover')!;
    p.drawImage(sheet(c.src), c.x, c.y);
  }

  /** The monitor counts with the beep. */
  private pulse(p: G, x: number, y: number, t: number): void {
    const beat = (q: number): number => (q < 0.05 ? -2 : q < 0.1 ? 9 : q < 0.15 ? -5 : q > 0.3 && q < 0.4 ? 2 : 0);
    for (let i = 0; i < 34; i++) { const age = (t / 2.1 - i / 34) % 1, a = 1 - ((age + 1) % 1); R(p, x + 1 + i, y + 13 - beat(((i / 34) * 2) % 1), 1, 1, `rgba(120,240,190,${0.15 + 0.85 * a})`); }
    R(p, x + 2, y + 20, 14, 2, '#5fc7d8'); R(p, x + 2, y + 23, 9, 1, '#e3b552'); R(p, x + 26, y + 20, 7, 4, '#78f0be');
  }
}
