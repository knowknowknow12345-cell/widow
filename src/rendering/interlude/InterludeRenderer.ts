import { VIEW_H, VIEW_W } from '../../camera/Camera';
import { AnimationController, type AnimInput } from '../../animation/AnimationController';
import { CharacterRenderer } from '../CharacterRenderer';
import { StoryRenderer } from '../StoryRenderer';
import { FONT, FONT_BOLD } from '../Fonts';
import { INTERLUDE01_LAYOUT, type Interlude01Director, type InterludeActor } from '../../story/Interlude01Director';
import { INTERLUDE01_FILE_LABEL } from '../../story/Interlude01Text';
import { BAR_TABLE, drawBarTable, interludeBackground } from './InterludeBackgrounds';
import { SoyulRenderer } from './SoyulRenderer';
import { paintActor, type ActorFrame } from './TempActors';

/**
 * INTERLUDE 01 view (read-only): scene background, Soyul and Widow's rigs, temporary chief and informant,
 * props, the 'WIDOW' close-up, captions, then the shared dialogue box / Widow's hi-res portrait (the same
 * `StoryRenderer` pieces as the raid, so the box, fades and breathing portrait are identical).
 */

const FLOOR = INTERLUDE01_LAYOUT.floorY;
/** Widow sinks this far when seated (her pelvis on the bench; the table hides her legs). */
const WIDOW_SEAT_DROP = 18;

const ease = (k: number) => 1 - (1 - k) * (1 - k);
type G = CanvasRenderingContext2D;
const R = (g: G, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

export class InterludeRenderer {
  private readonly story = new StoryRenderer(null);
  private soyul = new SoyulRenderer();
  private lastScene?: Interlude01Director['scene'];
  private readonly widowAnim = new AnimationController();
  private readonly widowPaint = new CharacterRenderer();
  private buf: HTMLCanvasElement | null = null;
  private clock = 0;
  private last = 0;
  /** Last frame drew a portrait (e2e). */
  portraitDrawn = false;

  draw(g: G, d: Interlude01Director, hi: G | null): void {
    const now = performance.now();
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (!d.paused) this.clock += dt;
    g.save();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = false;
    R(g, 0, 0, VIEW_W, VIEW_H, '#000');
    if (d.scene !== 'black') {
      g.drawImage(interludeBackground(d.scene), 0, 0);
      this.drawActors(g, d, d.paused ? 0 : dt);
    }
    g.restore();
    this.drawUi(g, d, hi, d.paused ? 0 : dt);
  }

  private talking(d: Interlude01Director, a: InterludeActor): boolean {
    const v = d.dialogue.view;
    return d.speaking === a.id && v.box >= 1 && v.shown < v.text.length;
  }

  private drawActors(g: G, d: Interlude01Director, dt: number): void {
    const t = d.time;
    if (this.lastScene !== d.scene) {
      this.soyul = new SoyulRenderer();
      this.lastScene = d.scene;
    }
    const frames: Partial<Record<string, ActorFrame>> = {};
    for (const id of ['chief', 'soyul', 'informant'] as const) {
      const a = d.actors[id];
      if (!a.visible) continue;
      if ((d.scene === 'bar') !== (id === 'informant')) continue;
      frames[id] = id === 'soyul'
        ? this.soyul.draw(g, a, FLOOR, dt, this.talking(d, a), d.props.file === 'soyul')
        : paintActor(g, a, FLOOR, t, this.talking(d, a));
    }
    // case file in a hand
    if (d.scene === 'office' || d.scene === 'hallway') {
      const holder = d.props.file === 'chief' ? frames.chief : d.props.file === 'soyul' ? frames.soyul : undefined;
      const a = d.props.file === 'soyul' ? d.actors.soyul : d.actors.chief;
      if (holder) this.drawFile(g, holder, a);
    }
    if (d.scene === 'bar') {
      const w = d.actors.widow;
      if (w.visible) this.drawWidow(g, d, w, dt);
      drawBarTable(g);
      this.drawBarProps(g, d, frames.informant);
    }
  }

  /** The case file: folded at the side, held out when handed over, open in both hands when read. */
  private drawFile(g: G, f: ActorFrame, a: InterludeActor): void {
    const reading = a.id === 'soyul' && (a.pose === 'read' || a.pose === 'flustered');
    if (reading) {
      const x = Math.round((f.nearHand.x + f.farHand.x) / 2), y = Math.round(Math.min(f.nearHand.y, f.farHand.y));
      R(g, x - 9, y - 3, 18, 5, '#c9a76a');
      R(g, x - 8, y - 4, 16, 2, '#f1ece0');
      R(g, x - 1, y - 4, 1, 6, '#a88a52');
      return;
    }
    const hand = a.pose === 'receive' ? f.farHand : f.nearHand;
    const x = Math.round(hand.x), y = Math.round(hand.y);
    R(g, x - 2, y - 12, 4, 16, '#c9a76a');
    R(g, x - 2, y - 12, 4, 1, '#e0c58a');
    R(g, x + (a.facing > 0 ? 1 : -2), y - 10, 1, 4, '#f1ece0');
  }

  /** Widow in the bar: her real rig (no new art). Seated = sunk behind the table; stands, then walks out. */
  private drawWidow(g: G, d: Interlude01Director, w: InterludeActor, dt: number): void {
    const feetY = FLOOR + Math.round(WIDOW_SEAT_DROP * ease(w.seated));
    const walking = w.pose === 'walk';
    const reach = w.pose === 'reach';
    const target = d.props.envelope === 'table'
      ? { x: w.x + INTERLUDE01_LAYOUT.bar.envelopeDx, y: BAR_TABLE.top - 2 }
      : { x: w.x + 30, y: BAR_TABLE.top - 2 };
    const s: AnimInput = {
      move: walking ? 'run' : 'idle', facing: w.facing, feetX: w.x, feetY, vx: walking ? w.facing * w.speed : 0, vy: 0,
      runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 30, dashJump: false, skidFrames: 0, turnFrames: 0,
      wallKickFrames: 99, wireArriveFrames: 0, anchor: null, threadSocket: 'handR', grounded: true,
      upper: reach ? { clip: 'grabCollar', t: Math.min(1, w.poseT / 0.4), ik: target, ikArm: 'near' } : null,
      walk: walking, face: w.face,
    };
    this.widowAnim.update(dt, s);
    this.widowPaint.paint(this.widowAnim, w.x, feetY, this.widowAnim.facing);
    g.save();
    g.beginPath(); g.rect(0, 0, VIEW_W, FLOOR); g.clip(); // sunk legs never show under the floor
    g.drawImage(this.widowPaint.canvas, Math.round(w.x - CharacterRenderer.OX), Math.round(feetY - CharacterRenderer.OY));
    g.restore();
  }

  private drawBarProps(g: G, d: Interlude01Director, inf: ActorFrame | undefined): void {
    const p = d.props, top = BAR_TABLE.top;
    const glassAt = (x: number, y: number) => {
      R(g, x - 3, y - 8, 7, 8, 'rgba(210,230,240,0.55)');
      if (p.glassFill > 0) { const h = Math.max(1, Math.round(6 * p.glassFill)); R(g, x - 2, y - 1 - h, 5, h, '#c9852f'); }
      R(g, x - 3, y - 8, 7, 1, '#e8f4fa');
      R(g, x - 3, y - 1, 7, 1, '#a9c0cc');
    };
    if (p.glass === 'table') glassAt(d.actors.informant.x - 24, top + 1);
    else if (inf) glassAt(Math.round(inf.nearHand.x), Math.round(inf.nearHand.y + 4));
    if (p.envelope === 'table') { const ex = d.actors.widow.x + INTERLUDE01_LAYOUT.bar.envelopeDx - 8; R(g, ex, top - 2, 16, 3, '#b8925a'); R(g, ex, top - 2, 16, 1, '#d6b078'); }
    if (p.money) { const mx = INTERLUDE01_LAYOUT.bar.widow + 26; R(g, mx, top - 2, 12, 3, '#7d9a7a'); R(g, mx, top - 2, 12, 1, '#a6c2a2'); }
    if (p.envelope === 'widow') {
      const w = d.actors.widow;
      if (!w.visible) return;
      if (w.pose === 'sit' || w.pose === 'reach') { R(g, w.x + 14, top - 2, 14, 3, '#b8925a'); R(g, w.x + 14, top - 2, 14, 1, '#d6b078'); return; }
      const feetY = FLOOR + Math.round(WIDOW_SEAT_DROP * ease(w.seated));
      const h = this.widowAnim.socketWorld('handL', w.x, feetY, this.widowAnim.facing);
      R(g, h.x - 3, h.y - 5, 6, 10, '#b8925a'); R(g, h.x - 3, h.y - 5, 6, 1, '#d6b078');
    }
  }

  // ------------------------------------------------------------------ UI (pixel buffer + hi-res portrait)

  private drawUi(g: G, d: Interlude01Director, hi: G | null, dt: number): void {
    if (!this.buf) { this.buf = document.createElement('canvas'); this.buf.width = VIEW_W; this.buf.height = VIEW_H; }
    const u = this.buf.getContext('2d')!;
    u.setTransform(1, 0, 0, 1, 0, 0);
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    u.imageSmoothingEnabled = false;
    const v = d.dialogue.view;
    if (d.insert.alpha > 0) this.drawInsert(u, ease(d.insert.alpha));
    this.story.drawDialogue(u, v);
    if (v.fade > 0) { u.fillStyle = `rgba(0,0,0,${v.fade})`; u.fillRect(0, 0, VIEW_W, VIEW_H); }
    if (d.caption.alpha > 0) this.drawCaption(u, d.caption.lines, d.caption.alpha);
    if (d.paused) {
      u.fillStyle = 'rgba(0,0,0,0.5)'; u.fillRect(0, 0, VIEW_W, VIEW_H);
      u.textAlign = 'center'; u.fillStyle = '#fff';
      u.font = '16px monospace'; u.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
      u.font = '8px monospace'; u.fillText('ESC 재개', VIEW_W / 2, VIEW_H / 2 + 14);
      u.textAlign = 'left';
    }

    const target = hi ?? g;
    const k = target === g ? 1 : target.canvas.width / VIEW_W;
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    if (hi) hi.clearRect(0, 0, hi.canvas.width, hi.canvas.height);
    this.story.portrait.draw(target, v, this.clock, dt);
    this.portraitDrawn = this.story.portrait.drawn !== '';
    target.imageSmoothingEnabled = false;
    target.drawImage(this.buf, 0, 0, VIEW_W * k, VIEW_H * k);
    target.restore();
  }

  /** Close-up of the case file: a manila folder whose label reads 'WIDOW' (nothing else is written on it). */
  private drawInsert(u: G, a: number): void {
    u.save();
    u.globalAlpha = a;
    u.fillStyle = 'rgba(0,0,0,0.55)'; u.fillRect(0, 0, VIEW_W, VIEW_H);
    const x = 196, y = 66 + Math.round((1 - a) * 6), w = 248, h = 150;
    R(u, x + 4, y + 4, w, h, 'rgba(0,0,0,0.5)');
    R(u, x + 18, y - 10, 70, 14, '#c29c5c'); // tab
    R(u, x, y, w, h, '#c9a76a');
    R(u, x, y, w, 2, '#ddc088');
    R(u, x + w - 2, y, 2, h, '#a88a52');
    R(u, x + 6, y + h - 8, w - 12, 2, '#b8955c');
    R(u, x + 24, y + 22, 36, 6, '#9a9aa2'); R(u, x + 24, y + 22, 6, 18, '#9a9aa2'); // paper clip
    // label
    R(u, x + 54, y + 52, 140, 46, '#f2eee2');
    R(u, x + 54, y + 52, 140, 2, '#ffffff');
    R(u, x + 60, y + 90, 128, 1, '#cfc8b4');
    u.fillStyle = '#26221e';
    u.textAlign = 'center'; u.textBaseline = 'alphabetic';
    u.font = 'bold 24px Galmuri11Bold, Galmuri11, monospace';
    u.fillText(INTERLUDE01_FILE_LABEL, x + 124, y + 85);
    u.textAlign = 'left';
    u.restore();
  }

  private drawCaption(u: G, lines: readonly string[], a: number): void {
    u.save();
    u.globalAlpha = Math.max(0, Math.min(1, a));
    u.textAlign = 'center'; u.textBaseline = 'alphabetic';
    const y0 = VIEW_H / 2 - (lines.length - 1) * 11;
    lines.forEach((l, i) => {
      u.font = i === 0 ? FONT_BOLD : FONT;
      u.fillStyle = i === 0 ? '#f3e6cf' : '#c9c2b4';
      u.fillText(l, VIEW_W / 2, y0 + i * 22);
    });
    u.textAlign = 'left';
    u.restore();
  }
}
