import { loadArt } from './ArtLoader';
import { MemoryDirector } from '../story/MemoryDirector';
import { disturbLayer } from './MemoryPeopleRenderer';
import { drawMemoryUi } from './MemoryRenderer';
import FRAME_URL from '../../assets/ui/dialogue/dialogue_frame.png?url';
import PLATE_URL from '../../assets/ui/dialogue/dialogue_nameplate.png?url';
import NEXT_URL from '../../assets/ui/dialogue/dialogue_next.png?url';
import UI from '../../assets/ui/dialogue/dialogue_ui.json';
import { VIEW_H, VIEW_W } from '../camera/Camera';
import type { GameWorld } from '../core/GameWorld';
import { StoryDirector, TITLE_SECONDS } from '../story/StoryDirector';
import { RAID_TITLE_SECONDS, type RaidDirector } from '../story/RaidDirector';
import { HideoutDirector } from '../story/HideoutDirector';
import { Stage02Director } from '../story/Stage02Director';
import { Stage03Director } from '../story/Stage03Director';
import { Stage04Director } from '../story/Stage04Director';
import { drawStage04Caption, drawStage04Ui } from './Stage04UiRenderer';
import type { LessonText } from '../story/Stage02Text';
import { drawBaseBox, drawBaseCaption } from './HideoutUiRenderer';
import { drawStage03Caption, drawStage03Result, drawStage03Ui } from './Stage03UiRenderer';
import { drawStage02Caption, drawStage02Clear, drawStage02Ui } from './Stage02UiRenderer';
import { drawAcquireCard } from './AcquireRenderer';
import { drawAbsorbCard, drawTechniqueLesson } from './AbilityCard';
import { drawCallStrip } from './CallRenderer';
import { drawCustomize, drawCustomizeBack } from './CustomizeRenderer';
import { drawMissionScreen } from './MissionRenderer';
import type { DialogueView } from '../story/Dialogue';
import { CALL_TEXT } from '../story/RoutesText';
import { FONT, FONT_BOLD } from './Fonts';
import { PortraitStage } from './PortraitStage';

/**
 * Screen-space story UI (오프닝·튜토리얼 명세 7, 10, 13): dialogue portrait and
 * box, tutorial panel, goal arrow, fades and the title card. Reads state only.
 * Draw order (명세 7): world → overlay → portrait → box → name plate → text → ▼.
 */
const load = (src: string): HTMLImageElement => { const im = new Image(); void loadArt(im, src); return im; };
const ok = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;

/** Dialogue layout on the 640x360 canvas (명세 7: box 2–3 % margins, ~20 % height; portraits: PortraitStage). */
export const DIALOGUE_LAYOUT = {
  boxX: 12, boxW: VIEW_W - 24, boxH: 72, boxBottom: 10,
  lineHeight: 16,
};

const ease = (k: number) => 1 - (1 - k) * (1 - k);

/** One hint: key caps before (`lead`) and after the text (`keys`). */
interface HintPanel { lead?: readonly string[]; text: string; keys: readonly string[]; sub?: string }

/** "↑ + V — 위쪽으로…": the keys in front of the dash become key caps. */
function lessonPanel(l: LessonText): HintPanel {
  const cut = l.text.indexOf(' — ');
  return cut < 0 ? { text: l.text, keys: [], sub: l.sub } : { lead: [...l.text.slice(0, cut).split(' '), '—'], text: l.text.slice(cut + 3), keys: [], sub: l.sub };
}

export class StoryRenderer {
  private frame = load(FRAME_URL);
  private plate = load(PLATE_URL);
  private next = load(NEXT_URL);
  readonly portrait = new PortraitStage();
  /** Visual clock for breathing (never reset between lines). */
  private clock = 0;
  private last = 0;
  /** Portrait size multiplier (debug panel), anchored at the portrait's bottom. */
  portraitScale = 1;
  /** 640x360 UI buffer: box, text, hints, fades, title (pixel art, nearest), composited over the portrait. */
  private buf: HTMLCanvasElement | null = null;
  /** Someone of the past: drawn here first, then disturbed onto the picture. */
  private side: HTMLCanvasElement | null = null;
  /** Last frame drew a portrait (tests / e2e). */
  portraitDrawn = false;

  /** `w` is only needed for the hideout's goal arrow; the interlude has no world. */
  constructor(private w: GameWorld | null = null) {}

  /**
   * Story UI. With a hi-res layer `hi`: the standing illustration is drawn there smooth at device
   * resolution, then the pixel UI buffer is scaled over it (nearest), so the box covers the waist and the
   * world canvas stays pixel art. Without one, everything goes on `g`.
   */
  draw(g: CanvasRenderingContext2D, d: StoryDirector | RaidDirector | HideoutDirector | Stage02Director | Stage03Director | Stage04Director | MemoryDirector, now: number, hi: CanvasRenderingContext2D | null = null): void {
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    this.clock += dt;
    if (!this.buf) { this.buf = document.createElement('canvas'); this.buf.width = VIEW_W; this.buf.height = VIEW_H; }
    const u = this.buf.getContext('2d')!;
    u.setTransform(1, 0, 0, 1, 0, 0);
    u.clearRect(0, 0, VIEW_W, VIEW_H);
    u.imageSmoothingEnabled = false;
    const v = d.dialogue.view;
    if (d instanceof StoryDirector) {
      if (d.showTutorialUi) this.drawTutorial(u, d);
      if (d.objective) this.drawObjective(u, d.objective);
      const gx = d.goalX;
      if (gx !== null && !d.dialogue.blocking) this.drawGoalArrow(u, gx);
    } else if (d instanceof HideoutDirector) {
      if (d.objective) this.drawObjective(u, d.objective);
      if (d.missionScreen) drawMissionScreen(u, d, this.clock, wrap);
      if (d.menu) drawCustomize(u, d.menu, d.w.player.hp, d.w.tuning.maxHp, wrap);
      if (d.acquired) drawAcquireCard(u, d.acquired.id, d.save.atParts.capacity, d.acquired.t, this.clock, wrap);
      if (d.ability) drawAbsorbCard(u, d.ability.id, d.ability.t, this.clock, wrap);
      drawBaseBox(u, d, (x, y, w, h) => this.drawFrame(u, x, y, w, h));
    } else if (d instanceof MemoryDirector) {
      if (d.objective) this.drawObjective(u, d.objective);
      drawMemoryUi(u, d, this.clock, (x, y, w, h) => this.drawFrame(u, x, y, w, h), wrap);
    } else if (d instanceof Stage02Director) {
      if (d.lesson && d.phase === 'play') this.drawHint(u, lessonPanel(d.lesson.hint), d.lesson.alpha, d.lesson.done, d.w.abilities.wire ? 242 : 184);
      drawStage02Ui(u, d, this.clock);
      if (d.practice) drawTechniqueLesson(u, d.practice.alpha, d.practice.done !== null, this.clock);
      if (d.abilityCard) drawAbsorbCard(u, d.abilityCard, d.phaseTime, this.clock, wrap);
      if (d.acquired) drawAcquireCard(u, d.acquired, d.save.atParts.capacity, d.phaseTime, this.clock, wrap);
    } else if (d instanceof Stage03Director) {
      drawStage03Ui(u, d, this.clock);
      if (d.abilityCard) drawAbsorbCard(u, d.abilityCard, d.phaseTime, this.clock, wrap);
      if (d.acquired) drawAcquireCard(u, d.acquired, d.save.atParts.capacity, d.phaseTime, this.clock, wrap);
    } else if (d instanceof Stage04Director) {
      drawStage04Ui(u, d, this.clock);
      if (d.acquired) drawAcquireCard(u, d.acquired, d.save.atParts.capacity, d.phaseTime, this.clock, wrap);
    } else {
      if (d.hintView && d.phase === 'play' && !d.dialogue.blocking) this.drawHint(u, d.hintView.hint, d.hintView.alpha, d.hintView.done);
      // (the old "not built yet" note at the bulkhead is gone: STAGE 01 continues behind it)
    }
    const pastTalks = d instanceof MemoryDirector && d.pastTalks ? d.glitch : null;
    if ((d instanceof HideoutDirector || d instanceof Stage03Director) && d.call) drawCallStrip(u, d.call, this.clock, v.speakerName === CALL_TEXT.who && v.shown < v.text.length);
    this.drawDialogue(u, v, pastTalks);
    const fade = v.fade;
    if (fade > 0) { u.fillStyle = `rgba(0,0,0,${fade})`; u.fillRect(0, 0, VIEW_W, VIEW_H); }
    if (d instanceof StoryDirector) {
      if (d.phase === 'title' || d.phase === 'next') this.drawTitle(u, d.phaseTime, d.phase === 'next', TITLE_SECONDS);
    } else if (d instanceof HideoutDirector) drawBaseCaption(u, d);
    else if (d instanceof Stage02Director) { drawStage02Caption(u, d); drawStage02Clear(u, d, this.clock); }
    else if (d instanceof Stage03Director) { drawStage03Caption(u, d); drawStage03Result(u, d, this.clock); }
    else if (d instanceof Stage04Director) drawStage04Caption(u, d);
    else if (d instanceof MemoryDirector) { /* its caption goes under the fade */ }
    else if (d.phase === 'title') this.drawTitle(u, d.phaseTime, false, RAID_TITLE_SECONDS);

    // composite: portrait (smooth, hi-res) under the pixel UI
    const target = hi ?? g;
    const k = target === g ? 1 : target.canvas.width / VIEW_W;
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    if (d instanceof HideoutDirector && d.menu) drawCustomizeBack(target, d.menu, this.portrait.standing, this.clock, k);
    if (pastTalks !== null && target !== g) {
      const c = this.side ??= document.createElement('canvas');
      if (c.width !== target.canvas.width || c.height !== target.canvas.height) { c.width = target.canvas.width; c.height = target.canvas.height; }
      const q = c.getContext('2d')!;
      q.setTransform(1, 0, 0, 1, 0, 0);
      q.clearRect(0, 0, c.width, c.height);
      this.portrait.draw(q, v, this.clock, dt, this.portraitScale);
      if (this.portrait.drawn) disturbLayer(target, { x: v.portraitPosition === 'right' ? VIEW_W / 2 - 10 : 0, y: 0, w: VIEW_W / 2 + 10, h: VIEW_H }, k, pastTalks, this.clock, c);
    } else this.portrait.draw(target, v, this.clock, dt, this.portraitScale);
    this.portraitDrawn = this.portrait.drawn !== '';
    target.imageSmoothingEnabled = false;
    target.drawImage(this.buf, 0, 0, VIEW_W * k, VIEW_H * k);
    target.restore();
  }

  // ------------------------------------------------------------------ dialogue

  drawDialogue(g: CanvasRenderingContext2D, v: DialogueView, disturbed: number | null = null): void {
    if (v.box <= 0) return;
    const L = DIALOGUE_LAYOUT;
    const boxY = VIEW_H - L.boxBottom - L.boxH;
    if (v.box <= 0) return;
    // box: rises 8 px and fades (0.18 s)
    const kb = ease(v.box);
    const by = Math.round(boxY + (1 - kb) * 8);
    g.save();
    g.globalAlpha = kb;
    this.drawFrame(g, L.boxX, by, L.boxW, L.boxH);
    // name plate (hexagon, stretched only in its plain middle)
    g.font = FONT_BOLD;
    const nameW = Math.ceil(g.measureText(v.speakerName).width);
    const pw = Math.max(UI.nameplate.w, nameW + 28);
    const plx = L.boxX + UI.layout.plateX, ply = by + UI.layout.plateY;
    this.drawPlate(g, plx, ply, pw);
    if (disturbed !== null) { g.globalAlpha = 1; disturbLayer(g, { x: 0, y: by - 12, w: VIEW_W, h: L.boxH + 14 }, 1, disturbed * 0.6, this.clock); g.globalAlpha = kb; } // the frame only: the words stay clear
    g.fillStyle = UI.colors.name;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(v.speakerName, plx + Math.round(pw / 2), ply + Math.round(UI.nameplate.h / 2) + 1);
    // text (typewriter)
    g.font = FONT;
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.fillStyle = UI.colors.text;
    const lines = wrap(g, v.text.slice(0, v.shown), L.boxW - UI.layout.textX * 2);
    lines.forEach((ln, i) => g.fillText(ln, L.boxX + UI.layout.textX, by + UI.layout.textY + 6 + i * L.lineHeight));
    // ▼ next icon (bobs 1 px)
    if (v.waiting && ok(this.next)) {
      const bob = Math.floor(this.clock * 2.5) % 2;
      g.drawImage(this.next, L.boxX + L.boxW - 24, by + L.boxH - 18 + bob);
    }
    g.restore();
  }

  /** 9-slice: corners as they are, edges and centre tiled (the frame's ornaments stay unstretched). */
  private drawFrame(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const im = this.frame, s = UI.frame.slice, fw = UI.frame.w, fh = UI.frame.h;
    if (!ok(im)) { g.fillStyle = UI.colors.inner; g.fillRect(x, y, w, h); return; }
    const mw = fw - s.left - s.right, mh = fh - s.top - s.bottom;
    const tw = w - s.left - s.right, th = h - s.top - s.bottom;
    const tile = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => {
      // repeat the source strip without scaling
      for (let yy = 0; yy < dh; yy += Math.max(1, sh)) {
        const hh = Math.min(Math.max(1, sh), dh - yy);
        for (let xx = 0; xx < dw; xx += sw) {
          const ww = Math.min(sw, dw - xx);
          g.drawImage(im, sx, sy, ww, hh, dx + xx, dy + yy, ww, hh);
        }
      }
    };
    // the frame has no middle row (top + bottom = full height): extra height repeats the top slice's last row
    const midSy = mh > 0 ? s.top : s.top - 1, midSh = mh > 0 ? mh : 1;
    g.drawImage(im, 0, 0, s.left, s.top, x, y, s.left, s.top);
    g.drawImage(im, fw - s.right, 0, s.right, s.top, x + w - s.right, y, s.right, s.top);
    g.drawImage(im, 0, fh - s.bottom, s.left, s.bottom, x, y + h - s.bottom, s.left, s.bottom);
    g.drawImage(im, fw - s.right, fh - s.bottom, s.right, s.bottom, x + w - s.right, y + h - s.bottom, s.right, s.bottom);
    tile(s.left, 0, mw, s.top, x + s.left, y, tw, s.top);
    tile(s.left, fh - s.bottom, mw, s.bottom, x + s.left, y + h - s.bottom, tw, s.bottom);
    if (th > 0) {
      tile(0, midSy, s.left, midSh, x, y + s.top, s.left, th);
      tile(fw - s.right, midSy, s.right, midSh, x + w - s.right, y + s.top, s.right, th);
      tile(s.left, midSy, mw, midSh, x + s.left, y + s.top, tw, th);
    }
  }

  private drawPlate(g: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    const im = this.plate, s = UI.nameplate.slice, pw = UI.nameplate.w, ph = UI.nameplate.h;
    if (!ok(im)) { g.fillStyle = UI.colors.plateInner; g.fillRect(x, y, w, ph); return; }
    g.drawImage(im, 0, 0, s.left, ph, x, y, s.left, ph);
    g.drawImage(im, pw - s.right, 0, s.right, ph, x + w - s.right, y, s.right, ph);
    const mw = pw - s.left - s.right, tw = w - s.left - s.right;
    for (let xx = 0; xx < tw; xx += mw) {
      const ww = Math.min(mw, tw - xx);
      g.drawImage(im, s.left, 0, ww, ph, x + s.left + xx, y, ww, ph);
    }
  }

  // ------------------------------------------------------------------ tutorial

  private drawTutorial(g: CanvasRenderingContext2D, d: StoryDirector): void {
    const step = d.step;
    if (!step) return;
    const done = d.phase === 'stepDone';
    const W = 336, H = step.hint ? 50 : 36, x = Math.round((VIEW_W - W) / 2), y = 6;
    g.fillStyle = 'rgba(14,10,24,0.82)'; g.fillRect(x, y, W, H);
    g.fillStyle = done ? '#ffb3dc' : '#6a3a5e'; g.fillRect(x, y, W, 1); g.fillRect(x, y + H - 1, W, 1);
    g.fillRect(x, y, 1, H); g.fillRect(x + W - 1, y, 1, H);
    g.textBaseline = 'top';
    g.font = '8px monospace';
    g.textAlign = 'left';
    g.fillStyle = '#ff4fa8';
    g.fillText('TRAINING', x + 6, y + 4);
    g.textAlign = 'right';
    g.fillStyle = '#c9b8d8';
    const n = String(d.stepIndex + 1).padStart(2, '0'), total = String(d.stepCount).padStart(2, '0');
    g.font = FONT;
    g.fillText(`진행도 ${n} / ${total}`, x + W - 6, y + 3);
    // title + key caps
    g.textAlign = 'left';
    g.fillStyle = done ? '#ffd6ec' : '#f3e6cf';
    g.fillText(step.title, x + 6, y + 18);
    let kx = x + 8 + Math.ceil(g.measureText(step.title).width) + 6;
    g.font = '8px monospace';
    for (const k of step.keys) {
      const kw = Math.max(13, Math.ceil(g.measureText(k).width) + 6);
      g.fillStyle = '#2a2236'; g.fillRect(kx, y + 18, kw, 12);
      g.fillStyle = '#8a7aa0'; g.fillRect(kx, y + 29, kw, 1);
      g.fillStyle = '#e9e3f5'; g.textAlign = 'center';
      g.fillText(k, kx + kw / 2, y + 20);
      g.textAlign = 'left';
      kx += kw + 3;
    }
    const prog = step.progress?.(d.tracker);
    if (prog && !done) { g.fillStyle = '#ffb3dc'; g.textAlign = 'right'; g.font = FONT; g.fillText(prog, x + W - 6, y + 18); }
    if (step.hint) {
      g.font = FONT; g.textAlign = 'left'; g.fillStyle = 'rgba(233,227,245,0.62)';
      g.fillText(step.hint, x + 6, y + 33);
    }
    if (done) {
      // check mark + flash
      const k = Math.min(1, d.phaseTime / 0.25);
      g.fillStyle = `rgba(255,79,168,${0.25 * (1 - k)})`; g.fillRect(x, y, W, H);
      g.fillStyle = '#ff4fa8';
      const cx = x + W - 22, cy = y + 22;
      for (let i = 0; i < 4; i++) g.fillRect(cx - 6 + i, cy + i - 1, 2, 2);
      for (let i = 0; i < 8; i++) g.fillRect(cx - 2 + i, cy + 2 - i, 2, 2);
      g.font = FONT; g.textAlign = 'right'; g.fillStyle = '#ffd6ec';
      g.fillText('완료', cx - 10, y + 18);
    }
  }

  /**
   * Hint panel (raid tutorial 명세 18, STAGE 02 lessons): top centre, one at a time, fades, never blocks the
   * view of the player. `minX`: where the HUD's top-left panels (HP, weapons, wire, dash) end.
   */
  private drawHint(g: CanvasRenderingContext2D, h: HintPanel, alpha: number, done: boolean, minX = 184): void {
    g.save();
    g.globalAlpha = alpha;
    g.font = FONT;
    const textW = Math.ceil(g.measureText(h.text).width);
    const measure = (keys: readonly string[]) => keys.map((k) => {
      const sep = k === '+' || k === '→' || k === '/' || k === '—';
      g.font = sep || /^[A-Z←→↑↓]$/.test(k) ? '8px monospace' : FONT;
      return { k, sep, w: sep ? Math.ceil(g.measureText(k).width) + 2 : Math.max(13, Math.ceil(g.measureText(k).width) + 8) };
    });
    const lead = measure(h.lead ?? []), caps = measure(h.keys);
    const width = (c: typeof caps) => c.reduce((a, q) => a + q.w + 3, 0);
    const leadW = lead.length ? width(lead) + 3 : 0;
    g.font = FONT;
    const subW = h.sub ? Math.ceil(g.measureText(h.sub).width) : 0;
    const W = Math.max(leadW + textW + width(caps) + 34, subW + 20), H = h.sub ? 36 : 22;
    // centred, but never over the HUD
    const x = Math.min(VIEW_W - W - 4, Math.max(Math.round((VIEW_W - W) / 2), minX));
    const y = x + W > VIEW_W - 78 ? 18 : 6; // a long one leaves the zone name in the corner readable
    g.fillStyle = 'rgba(14,10,24,0.8)'; g.fillRect(x, y, W, H);
    g.fillStyle = done ? '#ffb3dc' : '#ff4fa8'; g.fillRect(x, y, 2, H);
    g.fillStyle = 'rgba(255,79,168,0.35)'; g.fillRect(x, y + H - 1, W, 1);
    g.textBaseline = 'top'; g.textAlign = 'left';
    const draw = (list: typeof caps, from: number) => {
      let kx = from;
      for (const c of list) {
        const small = /^[A-Z←→↑↓]$/.test(c.k);
        if (c.sep) {
          g.font = '8px monospace'; g.fillStyle = '#c9b8d8';
          g.fillText(c.k, kx + 1, y + 7);
        } else {
          g.fillStyle = '#2a2236'; g.fillRect(kx, y + 4, c.w, 13);
          g.fillStyle = '#8a7aa0'; g.fillRect(kx, y + 16, c.w, 1);
          g.font = small ? '8px monospace' : FONT;
          g.fillStyle = '#e9e3f5'; g.textAlign = 'center';
          g.fillText(c.k, kx + c.w / 2, small ? y + 7 : y + 5);
          g.textAlign = 'left';
        }
        kx += c.w + 3;
      }
    };
    draw(lead, x + 10);
    g.font = FONT; g.fillStyle = done ? '#ffd6ec' : '#f3e6cf';
    g.fillText(h.text, x + 10 + leadW, y + 5);
    draw(caps, x + 10 + leadW + textW + 8);
    if (h.sub) { g.font = FONT; g.fillStyle = 'rgba(233,227,245,0.62)'; g.fillText(h.sub, x + 10, y + 20); }
    if (done) {
      const cx = x + W - 12, cy = y + 11;
      g.fillStyle = '#ff4fa8';
      for (let i = 0; i < 3; i++) g.fillRect(cx - 5 + i, cy + i - 1, 2, 2);
      for (let i = 0; i < 6; i++) g.fillRect(cx - 2 + i, cy + 1 - i, 2, 2);
    }
    g.restore();
  }

  private drawObjective(g: CanvasRenderingContext2D, text: string): void {
    g.font = FONT;
    const w = Math.ceil(g.measureText(text).width) + 24, x = Math.round((VIEW_W - w) / 2);
    g.fillStyle = 'rgba(14,10,24,0.78)'; g.fillRect(x, 6, w, 20);
    g.fillStyle = '#ff4fa8'; g.fillRect(x, 6, 2, 20);
    g.fillStyle = '#f3e6cf'; g.textAlign = 'center'; g.textBaseline = 'top';
    g.fillText(text, x + w / 2, 10);
  }

  /** Pink arrow at the screen edge toward an off-screen goal. */
  private drawGoalArrow(g: CanvasRenderingContext2D, gx: number): void {
    if (!this.w) return;
    const cam = this.w.camera;
    const sx = (gx - cam.x) * cam.zoom;
    if (sx > 24 && sx < VIEW_W - 24) return;
    const right = sx >= VIEW_W - 24;
    const bob = Math.floor(this.clock * 3) % 2;
    const x = right ? VIEW_W - 14 - bob : 14 + bob, y = Math.round(VIEW_H / 2 - 20);
    g.fillStyle = '#ff4fa8';
    for (let i = 0; i < 7; i++) {
      const hgt = (7 - i) * 2 - 1;
      g.fillRect(right ? x - 6 + i : x + 6 - i, y - hgt / 2, 1, hgt);
    }
  }

  // ------------------------------------------------------------------ title

  /** "WIDOW / Forgotten Thread" with a pink thread drawn across (명세 13). */
  private drawTitle(g: CanvasRenderingContext2D, t: number, hold: boolean, seconds: number): void {
    const k = hold ? 1 : t;
    g.fillStyle = '#000'; g.fillRect(0, 0, VIEW_W, VIEW_H);
    const a = Math.min(1, k / 0.8) * (hold ? 1 : Math.min(1, Math.max(0, (seconds - t) / 0.6)));
    g.save();
    g.globalAlpha = a;
    const cy = 168;
    // thread: grows from the left, gently waving, then a short stitch under the title
    const grow = Math.min(1, k / Math.min(1.6, seconds * 0.55));
    g.fillStyle = '#ff4fa8';
    const x0 = 120, x1 = 120 + Math.round(400 * grow);
    for (let x = x0; x < x1; x++) {
      const yy = cy + 14 + Math.round(Math.sin(x * 0.045 + k * 2.2) * 2);
      g.fillRect(x, yy, 1, 1);
    }
    if (grow >= 1) {
      g.fillStyle = '#ffb3dc';
      const sx = 120 + ((Math.floor(k * 60) * 3) % 400);
      g.fillRect(sx, cy + 13 + Math.round(Math.sin(sx * 0.045 + k * 2.2) * 2), 2, 2);
    }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#f3e6cf';
    g.font = 'bold 40px Galmuri11Bold, Galmuri11, monospace';
    g.fillText('WIDOW', VIEW_W / 2, cy);
    g.font = FONT;
    g.fillStyle = '#ffb3dc';
    g.fillText('Forgotten Thread', VIEW_W / 2, cy + 34);
    g.restore();
  }
}

/** Word wrap (Korean breaks at spaces; very long words break anywhere). */
export function wrap(g: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const word of text.split(/(\s+)/)) {
    const tryLine = line + word;
    if (g.measureText(tryLine).width <= maxW || line === '') { line = tryLine; continue; }
    out.push(line.trimEnd());
    line = word.trimStart();
  }
  if (line) out.push(line);
  return out;
}
