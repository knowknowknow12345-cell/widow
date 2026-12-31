import { drawAcid } from './biolab/BiolabDraw';
import { loadArt } from './ArtLoader';
import { drawEnemyBlasts, drawGrenade, drawPellet } from './PortShots';
import type { GameWorld } from '../core/GameWorld';
import type { AnimationController } from '../animation/AnimationController';
import { PAL } from './Palette';
import SLASH_META from '../../assets/effects/sword/meta.json';
import { SLASH_FX, SLASH_FX_KINDS, type SlashFxKind } from '../config/SlashFx';
import type { SpriteFx } from '../core/Effects';
import SPIN_META from '../../assets/effects/spin/meta.json';
import { SPIN_EFFECT_FRAME_COUNT, SPIN_FX_KIND } from '../config/SpinFx';
import { BLAST_FRAMES } from '../combat/CombatSystem';
import type { Projectile } from '../combat/Projectile';
import { STAND_HEIGHT } from '../config/CharacterScale';

// Sword slash frames (assets/effects/sword/<kind>/01..10.png), loaded once at start-up.
const SLASH_URLS = import.meta.glob('../../assets/effects/sword/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const SLASH_IMAGES: Partial<Record<SlashFxKind, HTMLImageElement[]>> = {};
function slashImages(kind: SlashFxKind): HTMLImageElement[] {
  let list = SLASH_IMAGES[kind];
  if (!list) {
    list = [];
    for (let i = 1; i <= 10; i++) {
      const key = Object.keys(SLASH_URLS).find((k) => k.endsWith(`/${kind}/${String(i).padStart(2, '0')}.png`));
      const im = new Image();
      if (key) void loadArt(im, SLASH_URLS[key]);
      list.push(im);
    }
    SLASH_IMAGES[kind] = list;
  }
  return list;
}
/** Start loading every slash frame (called once by the renderer's constructor). */
export function preloadSlashFx(): void {
  for (const k of SLASH_FX_KINDS) slashImages(k);
  spinImages();
}
// Wire spin slash (assets/effects/spin: slash/01..10.png on one square canvas centred on the body, body.png)
const SPIN_URLS = import.meta.glob('../../assets/effects/spin/**/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const SPIN = SPIN_META as { slashSize: number; slashDiameter: number; bodySize: number };
let spinFrames: HTMLImageElement[] | null = null;
let spinBody: HTMLImageElement | null = null;
function spinImages(): { frames: HTMLImageElement[]; body: HTMLImageElement } {
  if (!spinFrames || !spinBody) {
    const load = (suffix: string) => {
      const im = new Image();
      const key = Object.keys(SPIN_URLS).find((k) => k.endsWith(suffix));
      if (key) void loadArt(im, SPIN_URLS[key]);
      return im;
    };
    spinFrames = [];
    for (let i = 1; i <= SPIN_EFFECT_FRAME_COUNT; i++) spinFrames.push(load(`/spin/slash/${String(i).padStart(2, '0')}.png`));
    spinBody = load('/spin/body.png');
  }
  return { frames: spinFrames, body: spinBody };
}
const ready = (im: HTMLImageElement | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;
const SHEET_META = (SLASH_META as { sheets: Record<string, { w: number; h: number }> }).sheets;

/** Weapons formed from thread, slash arcs, projectiles, damage numbers. */
export class CombatRenderer {
  constructor(private w: GameWorld) {}

  handWorld(anim: AnimationController, feetX: number, feetY: number, facing: number, left = false) {
    const hand = anim.socketWorld(left ? 'handL' : 'handR', feetX, feetY, facing);
    // the sword keeps its keyed direction when the two-hand grip IK bends the front arm
    const rot = (!left && anim.weaponRot !== null) ? anim.weaponRot : anim.rig.bone(left ? 'ForearmNear' : 'ForearmFar').worldRotation;
    const ang = facing > 0 ? rot : Math.PI - rot;
    return { ...hand, ang };
  }

  drawWeapon(g: CanvasRenderingContext2D, anim: AnimationController, feetX: number, feetY: number, frame: number): void {
    const w = this.w, c = w.combat, p = w.player;
    const h = this.handWorld(anim, feetX, feetY, anim.facing);
    if (c.state === 'attack' && c.attack) {
      const a = c.attack;
      // the sword is the ThreadSwordRenderer sprite (formed / unravelled, front / back layer)
      if (a.weapon === 'needle' && c.frame < a.startup) {
        // the needle forms at the LEFT hand's fingertips (no gun): a short bright sliver along the arm
        const l = this.handWorld(anim, feetX, feetY, anim.facing, true);
        g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
        g.beginPath(); g.moveTo(l.x, l.y); g.lineTo(l.x + Math.cos(l.ang) * 7, l.y + Math.sin(l.ang) * 7); g.stroke();
      } else if (a.weapon === 'bind' && c.frame < a.startup) {
        // the bomb in the hand before the throw: a ball of wound thread
        this.drawThreadBall(g, h.x, h.y, 4, frame);
      }
    }
    if (c.charging && c.chargeFrames > 4) {
      // no sword while the charge is held (it forms on release): thread gathers at the hand only
      const k = c.chargeRatio;
      if (frame % 3 === 0) w.fx.particles.push({ x: h.x + (Math.random() - 0.5) * 20, y: h.y + (Math.random() - 0.5) * 20, vx: 0, vy: 0, life: 0.15, maxLife: 0.15, color: k >= 1 ? '#ffffff' : PAL.thread, size: 1, gravity: 0 });
      if (k >= 1) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(p.cx, p.cy - 4, 18 + (frame % 10), 0, Math.PI * 2); g.stroke(); }
    }
  }

  /** A ball of wound pink thread (the bind bomb). */
  private drawThreadBall(g: CanvasRenderingContext2D, x: number, y: number, r: number, frame: number): void {
    g.fillStyle = PAL.threadDark;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = PAL.threadBright; g.lineWidth = 1;
    const spin = frame * 0.25;
    for (let i = 0; i < 3; i++) {
      const a = spin + (i * Math.PI) / 3;
      g.beginPath(); g.ellipse(x, y, r, r * 0.45, a, 0, Math.PI * 2); g.stroke();
    }
    g.fillStyle = '#ffffff'; g.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), 1, 1);
  }

  /** Where a sprite effect is anchored this render frame (following ones use the interpolated player). */
  spriteAnchor(s: SpriteFx, feetX: number, feetY: number): { x: number; y: number } {
    return s.followTicks > 0 ? { x: feetX + s.ox, y: feetY + s.oy } : { x: s.x, y: s.y };
  }

  /** Canvas rectangle of a sprite effect in world space (debug outline). */
  spriteRect(s: SpriteFx, feetX: number, feetY: number): { x: number; y: number; w: number; h: number; ax: number; ay: number } {
    const kind = s.kind as SlashFxKind;
    const m = SHEET_META[kind], def = SLASH_FX[kind];
    const a = this.spriteAnchor(s, feetX, feetY);
    const w = m.w * s.scale, h = m.h * s.scale;
    const an = s.anchor ?? def.anchor;
    const left = s.facing > 0 ? a.x - an[0] * w : a.x - (1 - an[0]) * w;
    const top = s.flipY ? a.y - (1 - an[1]) * h : a.y - an[1] * h;
    return { x: left, y: top, w, h, ax: a.x, ay: a.y };
  }

  /** Frame-based slash / shockwave sprites: nearest-neighbour, mirrored by facing (and flipY on ceilings). */
  drawSpriteFx(g: CanvasRenderingContext2D, feetX: number, feetY: number): void {
    const prev = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    for (const s of this.w.fx.sprites) {
      if (s.kind === SPIN_FX_KIND) { this.drawSpinSlash(g, s, feetX, feetY); continue; }
      const kind = s.kind as SlashFxKind;
      const m = SHEET_META[kind], def = SLASH_FX[kind];
      if (!m || !def) continue;
      const f = this.w.fx.spriteFrame(s);
      const im = slashImages(kind)[f];
      if (!im || !im.complete || !im.naturalWidth) continue;
      const a = this.spriteAnchor(s, feetX, feetY);
      g.save();
      g.translate(Math.round(a.x), Math.round(a.y));
      g.scale(s.facing * s.scale, (s.flipY ? -1 : 1) * s.scale);
      if (s.tilt) g.rotate(s.tilt * Math.PI / 180);
      const an = s.anchor ?? def.anchor;
      g.drawImage(im, -an[0] * m.w, -an[1] * m.h);
      g.restore();
    }
    g.imageSmoothingEnabled = prev;
  }

  /** Size (world px) of the spin slash canvas: the largest frame's diameter = spinFxSizeMul × H. */
  spinSlashSize(): number {
    return (SPIN.slashSize * this.w.tuning.spinFxSizeMul * STAND_HEIGHT) / SPIN.slashDiameter;
  }

  /** One spin slash frame, canvas centre on the body centre (same centre every frame), mirrored by facing. */
  private drawSpinSlash(g: CanvasRenderingContext2D, s: SpriteFx, feetX: number, feetY: number): void {
    const im = spinImages().frames[this.w.fx.spriteFrame(s)];
    if (!ready(im)) return;
    const c = this.spriteAnchor(s, feetX, feetY), size = this.spinSlashSize();
    g.save();
    g.translate(Math.round(c.x), Math.round(c.y));
    g.scale(s.facing, 1);
    g.drawImage(im, -size / 2, -size / 2, size, size);
    g.restore();
  }

  /**
   * The curled spinning body that replaces the jointed rig during the wire spin: fixed size and
   * centre, rotated `spinRotationsPerSecond` turns a second (clockwise facing right, mirrored and
   * counter-clockwise facing left), nearest-neighbour. `t` = seconds since the spin started.
   */
  drawSpinBody(g: CanvasRenderingContext2D, cx: number, cy: number, facing: number, t: number): void {
    const im = spinImages().body;
    if (!ready(im)) return;
    const prev = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = false;
    const turns = t * this.w.tuning.spinRotationsPerSecond;
    g.save();
    g.translate(Math.round(cx), Math.round(cy));
    g.rotate(facing * turns * Math.PI * 2);
    g.scale(facing, 1);
    g.drawImage(im, -SPIN.bodySize / 2, -SPIN.bodySize / 2);
    g.restore();
    g.imageSmoothingEnabled = prev;
  }

  /** Debug: canvas outline, anchor cross, kind / frame label; shockwave spawn point. */
  drawSpriteFxDebug(g: CanvasRenderingContext2D, feetX: number, feetY: number): void {
    g.lineWidth = 1;
    g.font = '7px monospace';
    g.textAlign = 'left';
    for (const s of this.w.fx.sprites) {
      if (s.kind === SPIN_FX_KIND) {
        const c = this.spriteAnchor(s, feetX, feetY), half = this.spinSlashSize() / 2;
        g.strokeStyle = 'rgba(80,255,200,0.8)';
        g.strokeRect(Math.round(c.x - half) + 0.5, Math.round(c.y - half) + 0.5, Math.round(half * 2), Math.round(half * 2));
        g.fillStyle = '#00ff78';
        g.fillRect(Math.round(c.x) - 3, Math.round(c.y), 7, 1);
        g.fillRect(Math.round(c.x), Math.round(c.y) - 3, 1, 7);
        g.fillText(`spin ${this.w.fx.spriteFrame(s) + 1}/${s.frames}${this.w.thread.spinHitActive ? ' HIT' : ''}`, Math.round(c.x - half), Math.round(c.y - half) - 2);
        continue;
      }
      if (!SHEET_META[s.kind]) continue;
      const r = this.spriteRect(s, feetX, feetY);
      g.strokeStyle = s.group === 'world' ? 'rgba(255,220,80,0.8)' : 'rgba(80,255,200,0.8)';
      g.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.round(r.w), Math.round(r.h));
      g.fillStyle = '#00ff78';
      g.fillRect(Math.round(r.ax) - 3, Math.round(r.ay), 7, 1);
      g.fillRect(Math.round(r.ax), Math.round(r.ay) - 3, 1, 7);
      g.fillText(`${s.kind} ${this.w.fx.spriteFrame(s) + 1}/${s.frames}`, Math.round(r.x), Math.round(r.y) - 2);
    }
    const imp = this.w.combat.lastImpact;
    if (imp) { g.strokeStyle = '#ffdc50'; g.strokeRect(Math.round(imp.x) - 3.5, Math.round(imp.y) - 3.5, 7, 7); }
  }

  /** Pink cut on the floor after the charged slam: bright, then darker and transparent (0.4-0.6 s). */
  drawGroundMarks(g: CanvasRenderingContext2D): void {
    for (const m of this.w.fx.groundMarks) {
      const k = m.life / m.maxLife; // 1 -> 0
      const mix = (a: number[], b: number[]) => a.map((v, i) => Math.round(b[i] + (v - b[i]) * k));
      const edge = mix([255, 79, 168], [90, 24, 56]);
      const core = mix([255, 230, 244], [160, 50, 110]);
      g.globalAlpha = Math.min(1, k * 1.4);
      const x0 = Math.round(m.x), y0 = Math.round(m.y);
      // tapered streak lying on the floor surface (drawn over the terrain, never into it)
      const rows: [number, number, number[]][] = [[-1, 1, edge], [-2, 0.7, edge], [-2, 0.4, core], [-3, 0.35, edge]];
      for (const [dy, frac, col] of rows) {
        const hw = Math.round((m.w / 2) * frac);
        g.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
        g.fillRect(x0 - hw, y0 + dy, hw * 2, 1);
      }
      // a few short cracks
      g.fillStyle = `rgb(${edge[0]},${edge[1]},${edge[2]})`;
      for (const [dx, len] of [[-22, 3], [-9, 4], [12, 4], [25, 2]]) g.fillRect(x0 + dx, y0 - 1 - len, 1, len);
    }
    g.globalAlpha = 1;
  }

  drawSlashes(g: CanvasRenderingContext2D): void {
    const p = this.w.player;
    for (const s of this.w.fx.slashes) {
      const k = s.life / s.maxLife;
      const cx = s.follow ? p.cx + s.x : s.x, cy = s.follow ? p.cy + s.y : s.y;
      const toRad = (deg: number) => {
        const a = (deg * Math.PI) / 180;
        return s.facing > 0 ? a : Math.PI - a;
      };
      const prog = 1 - k;
      const a0 = toRad(s.from), a1 = toRad(s.from + (s.to - s.from) * Math.min(1, prog * 1.8 + 0.2));
      const ccw = s.facing > 0 ? s.to < s.from : s.to > s.from;
      g.globalAlpha = Math.min(1, k * 1.5);
      g.strokeStyle = s.color;
      g.lineWidth = Math.max(1, s.width * k);
      g.beginPath();
      g.arc(cx, cy, s.radius, a0, a1, ccw);
      g.stroke();
      if (s.width > 3) {
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1;
        g.beginPath();
        g.arc(cx, cy, s.radius + 1, a0, a1, ccw);
        g.stroke();
      }
    }
    g.globalAlpha = 1;
  }

  drawProjectiles(g: CanvasRenderingContext2D, frame: number): void {
    for (const pr of this.w.combatSys.projectiles) {
      if (pr.kind === 'bind') {
        // bind bomb: a ball of pink thread (not a metal grenade), spinning as it flies
        this.drawThreadBall(g, pr.x, pr.y, pr.radius + 1, frame);
      } else if (pr.kind === 'needle' || pr.team === 'player') {
        // thread needle: thin sharp pink sliver with a white tip
        const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l;
        g.strokeStyle = PAL.thread; g.lineWidth = 1; g.globalAlpha = 0.6;
        g.beginPath(); g.moveTo(pr.x - ux * 4, pr.y - uy * 4); g.lineTo(pr.x - ux * 14, pr.y - uy * 14); g.stroke(); g.globalAlpha = 1;
        g.strokeStyle = PAL.threadBright;
        g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(pr.x - ux * 9, pr.y - uy * 9); g.stroke();
        g.fillStyle = '#ffffff'; g.fillRect(Math.round(pr.x), Math.round(pr.y), 1, 1);
      } else if (pr.kind === 'energy') {
        // energy bolt (turret / boss): white-hot head, red trail; neutral colours (AT is not defined)
        const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l;
        for (let i=0;i<4;i++) {
          g.fillStyle = i%2 ? '#ff692b95' : '#ffa655c0';
          g.fillRect(Math.round(pr.x-ux*i*6)-2,Math.round(pr.y-uy*i*6)-2,4,4);
        }
        g.strokeStyle = 'rgba(255,58,70,0.6)'; g.lineWidth = Math.max(1, pr.radius - 2);
        g.beginPath(); g.moveTo(pr.x, pr.y); g.lineTo(pr.x - ux * pr.radius * 4, pr.y - uy * pr.radius * 4); g.stroke();
        g.fillStyle = frame % 4 < 2 ? '#ffffff' : '#ffd0d4';
        g.beginPath(); g.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2); g.fill();
      } else if (pr.kind === 'atShot') { // AT shot of a machine: a bright slug in a ring of its own light, a tail of sparks
        const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l, t = Math.round(pr.life * 60);
        for (let i = 6; i > 0; i--) { g.fillStyle = i > 3 ? '#1f9fc466' : '#6fe9ffaa'; const q = Math.max(1, 5 - (i >> 1)), o = ((t + i) % 3 - 1) * (i > 3 ? 2 : 1); g.fillRect(Math.round(pr.x - ux * i * 5 - uy * o - q / 2), Math.round(pr.y - uy * i * 5 + ux * o - q / 2), q, q); }
        const x = Math.round(pr.x), y = Math.round(pr.y);
        g.fillStyle = '#0d4a63'; g.fillRect(x - 5, y - 3, 10, 6); g.fillRect(x - 3, y - 5, 6, 10);
        g.fillStyle = '#6fe9ff'; g.fillRect(x - 4, y - 2, 8, 4); g.fillRect(x - 2, y - 4, 4, 8);
        g.fillStyle = t % 4 < 2 ? '#ffffff' : '#ffd6ec'; g.fillRect(x - 2, y - 2, 4, 4);
      } else if (pr.kind === 'acid') drawAcid(g, pr.x, pr.y, pr.vx, pr.vy, Math.round(pr.life * 60));
      else if (pr.kind === 'lava' && pr.gravity === undefined) drawFireBolt(g, pr);
      else if (pr.kind === 'lava') { // molten metal: dark rim, orange, a white heart that is easy to follow
        const x = Math.round(pr.x), y = Math.round(pr.y), r = pr.radius, l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l, n = Math.round(pr.life * 60);
        for (let i = 4; i > 0; i--) { const q = Math.max(1, r - i), o = ((n + i) % 3) - 1; g.fillStyle = i > 2 ? '#c22e0a' : '#ff7a1e'; g.globalAlpha = 0.85 - i * 0.15; g.fillRect(Math.round(pr.x - ux * i * 4 - uy * o - q / 2), Math.round(pr.y - uy * i * 4 + ux * o - q / 2), q, q); }
        g.globalAlpha = 1;
        g.fillStyle = '#5a1206'; g.fillRect(x - r - 1, y - r + 1, r * 2 + 2, r * 2 - 2); g.fillRect(x - r + 1, y - r - 1, r * 2 - 2, r * 2 + 2);
        g.fillStyle = '#ff7a1e'; g.fillRect(x - r, y - r + 2, r * 2, r * 2 - 4); g.fillRect(x - r + 2, y - r, r * 2 - 4, r * 2);
        g.fillStyle = '#ffd86a'; g.fillRect(x - r + 2, y - r + 2, r * 2 - 4, r * 2 - 4);
        g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - 2, 4, 4);
      } else if (pr.kind === 'pellet') drawPellet(g, pr);
      else if (pr.kind === 'grenade') drawGrenade(g, pr, this.w.time.elapsed);
      else if (pr.kind === 'orb') {
        g.fillStyle = '#2a1a4a'; g.beginPath(); g.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2); g.fill();
        g.strokeStyle = frame % 6 < 3 ? '#b49bff' : '#e0d0ff'; g.beginPath(); g.arc(pr.x, pr.y, pr.radius + 1, 0, Math.PI * 2); g.stroke();
      } else {
        const x=Math.round(pr.x), y=Math.round(pr.y), len=Math.hypot(pr.vx,pr.vy)||1;
        for(let i=1;i<=4;i++) {
          g.fillStyle=i<3?'#ffad43':'#f9622599';
          g.fillRect(x-Math.round(pr.vx*i*3/len)-1,y-Math.round(pr.vy*i*3/len)-1,3,2);
        }
        g.fillStyle='#f76029'; g.fillRect(x-3,y-2,6,4);
        g.fillStyle='#fff4c7'; g.fillRect(x-2,y-1,4,2);
      }
    }
  }

  /**
   * Bind bomb blast (BLAST_FRAMES ≈ 10 ticks), pixel-style canvas drawing: pink-white centre flash,
   * threads shooting out in every direction, a ring opening to the blast radius, threads snapping
   * onto every enemy it bound (the wrap stays drawn by EnemyRenderer while they are bound). The
   * fading thread scraps are particles spawned by CombatSystem.explode.
   */
  drawBlasts(g: CanvasRenderingContext2D): void {
    drawEnemyBlasts(g, this.w.combatSys.enemyBlasts);
    const px = (x: number, y: number, s = 1) => g.fillRect(Math.round(x), Math.round(y), s, s);
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
      for (let i = 0; i <= n; i++) px(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n);
    };
    for (const b of this.w.combatSys.blasts) {
      const k = b.frame;
      if (k >= BLAST_FRAMES) continue;
      const fade = 1 - Math.max(0, (k - 5) / (BLAST_FRAMES - 5));
      // 3) ring opening to the radius (fast at first)
      const rr = b.radius * Math.min(1, 1 - Math.pow(1 - Math.min(1, (k + 1) / 6), 2));
      g.globalAlpha = 0.9 * fade;
      g.fillStyle = '#ff4fa8';
      const steps = Math.max(24, Math.round(rr * 0.9));
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        px(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr, 2);
      }
      g.fillStyle = '#ffd0ea';
      for (let i = 0; i < steps; i += 2) {
        const a = (i / steps) * Math.PI * 2 + 0.1;
        px(b.x + Math.cos(a) * (rr - 2), b.y + Math.sin(a) * (rr - 2));
      }
      // 2) threads shooting out in every direction (slightly crooked), white tips
      const len = b.radius * Math.min(1, (k + 1) / 3) * 0.95;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + ((b.id * 7 + i * 3) % 5) * 0.06;
        const l = len * (0.75 + ((b.id + i * 5) % 4) * 0.08);
        const mx = b.x + Math.cos(a + 0.12) * l * 0.5, my = b.y + Math.sin(a + 0.12) * l * 0.5;
        const ex = b.x + Math.cos(a) * l, ey = b.y + Math.sin(a) * l;
        g.globalAlpha = 0.85 * fade;
        g.fillStyle = '#ff8cc6';
        line(b.x, b.y, mx, my); line(mx, my, ex, ey);
        g.fillStyle = '#ffffff';
        px(ex, ey);
      }
      // 1) centre flash: white, then pink, shrinking
      const fr = Math.max(0, 9 - k * 1.6);
      if (fr > 0) {
        g.globalAlpha = 1;
        g.fillStyle = k < 2 ? '#ffffff' : '#ffb3dc';
        g.fillRect(Math.round(b.x - fr), Math.round(b.y - fr / 2), Math.round(fr * 2), Math.round(fr));
        g.fillRect(Math.round(b.x - fr / 2), Math.round(b.y - fr), Math.round(fr), Math.round(fr * 2));
        if (k < 3) { g.fillStyle = '#ff4fa8'; g.globalAlpha = 0.5; g.fillRect(Math.round(b.x - fr * 1.4), Math.round(b.y - 1), Math.round(fr * 2.8), 2); }
      }
      // 4) threads snapping onto each bound enemy and wrapping it
      for (const id of b.bound) {
        const e = this.w.enemies.find((en) => en.id === id);
        if (!e) continue;
        g.globalAlpha = fade;
        g.fillStyle = '#ffd0ea';
        if (k < 6) line(b.x, b.y, e.cx, e.cy);
        g.fillStyle = '#ff4fa8';
        const wraps = Math.min(4, 1 + Math.floor(k / 2));
        for (let i = 0; i < wraps; i++) {
          const yy = e.box.y + 6 + (i * (e.box.h - 12)) / 3;
          line(e.box.x - 3, yy, e.box.x + e.box.w + 3, yy + 4);
        }
      }
    }
    g.globalAlpha = 1;
  }

  drawTexts(g: CanvasRenderingContext2D): void {
    g.font = '8px monospace';
    g.textAlign = 'center';
    for (const t of this.w.fx.texts) {
      g.globalAlpha = Math.min(1, t.life * 2);
      g.fillStyle = '#140d1c';
      g.fillText(t.text, Math.round(t.x) + 1, Math.round(t.y) + 1);
      g.fillStyle = t.color;
      g.fillText(t.text, Math.round(t.x), Math.round(t.y));
    }
    g.globalAlpha = 1;
  }
}

/** One shot of the fire spiral: a bolt pointing the way it flies, white in front, tongues and sparks behind. Never smaller than it hurts. */
function drawFireBolt(g: CanvasRenderingContext2D, pr: Projectile): void {
  const l = Math.hypot(pr.vx, pr.vy) || 1, ux = pr.vx / l, uy = pr.vy / l, r = pr.radius, n = Math.round(pr.life * 60) + pr.id * 7;
  const at = (back: number, side: number, q: number, c: string): void => { g.fillStyle = c; g.fillRect(Math.round(pr.x - ux * back - uy * side - q / 2), Math.round(pr.y - uy * back + ux * side - q / 2), q, q); };
  for (let i = 0; i < 4; i++) { const u = ((n * 0.09 + i * 0.25) % 1); g.globalAlpha = 1 - u; at(12 + u * 26, Math.sin(i * 2.4 + n * 0.3) * (2 + u * 6), i % 2 ? 2 : 1, u < 0.4 ? '#ffe27a' : '#ff6a1e'); }
  g.globalAlpha = 1;
  for (let i = 6; i > 0; i--) at(3 + i * 3.4, (((n >> 1) + i) % 3 - 1) * (i > 3 ? 2 : 1), Math.max(2, r * 2 + 2 - i * 1.6 | 0), i > 4 ? '#8a1c0a' : i > 2 ? '#d8380c' : '#ff7a1e');
  const x = Math.round(pr.x), y = Math.round(pr.y), round = (q: number, c: string, dx = 0, dy = 0): void => { g.fillStyle = c; const k = Math.max(1, Math.round(q * 0.4)); g.fillRect(x + dx - q, y + dy - q + k, q * 2, (q - k) * 2); g.fillRect(x + dx - q + k, y + dy - q, (q - k) * 2, q * 2); };
  round(r + 2, '#7a1406'); round(r + 1, '#ff6a1e'); round(r - 1, '#ffc23a', Math.round(ux), Math.round(uy)); round(r - 3, '#fffbe0', Math.round(ux * 2), Math.round(uy * 2));
}
