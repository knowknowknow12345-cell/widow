import { FacilityPeople } from './FacilityPeople';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { PAL } from './Palette';
import { BOSS_SCALE, ENEMY_SCALE } from '../config/CharacterScale';
import { AtBossRenderer } from './AtBossRenderer';
import type { Severed } from '../enemies/Sever';
import { GUARD_ANCHOR, doctorCut, severedSprite, warmSevered } from './SeveredSprites';
import { TURRET, turretMuzzle } from '../enemies/TurretAI';
import { VictorSprite } from './cheonhang/VictorSprite';
import { FurnaceSprite } from './foundry/FurnaceSprite';
import { RobotPeople, paintRobot, robotPart, type RobotKind } from './RobotPeople';
import { FailurePeople, failurePart, paintFailure, type FailureKind } from './FailurePeople';
import { PortPeople, paintPort, portPart, type PortRole } from './PortPeople';

/** Shared interpolation, stage-specific actor rigs and original training figures. */
export class EnemyRenderer {
  /** Figure scale: the placeholder figures were drawn for the 64px era and scale with the colliders. */
  private k = 1;
  /** Render interpolation factor for this frame (set by Renderer). */
  alpha = 1;
  /** Offset from the tick position to the interpolated one, for the enemy being drawn. */
  private ox = 0;
  private oy = 0;

  /** Guards about: their cut parts are made ahead, one at a time. */
  private cutting: boolean;
  readonly atR: AtBossRenderer;

  private people: FacilityPeople;
  private port: PortPeople;
  private robots: RobotPeople;
  private failures: FailurePeople;
  private victor: VictorSprite;
  private furnace: FurnaceSprite;
  constructor(private w: GameWorld) { this.cutting = w.stage.enemies.some((e) => e.kind.startsWith('guard')); this.people = new FacilityPeople(w); this.port = new PortPeople(w); this.robots = new RobotPeople(w); this.failures = new FailurePeople(w); this.victor = new VictorSprite(w); this.furnace = new FurnaceSprite(w); this.atR = new AtBossRenderer(w); }

  draw(g: CanvasRenderingContext2D, frame: number): void {
    const now = performance.now() / 1000;
    if (this.cutting && frame % 3 === 0) this.cutting = warmSevered();
    for (const e of this.w.enemies) {
      if (e.lost) continue;
      const margin = e.def.atBoss ? 260 : e.severed ? 320 : 60;
      if (e.box.x > this.w.camera.x + this.w.camera.viewW + margin || e.box.x + e.box.w < this.w.camera.x - margin) continue;
      if (e.severed && e.severed.layout !== 'doctor') { this.drawSevered(g, e, e.severed); continue; }
      if (e.def.atBoss) this.atR.drawTelegraphs(g, e, now);
      if (e.def.humanoid) (e.def.kind === 'furnace' ? this.furnace : this.victor).drawTelegraph(g, e, now);
      if (e.def.turret) this.drawTurretAim(g, e, frame);
      g.save();
      this.ox = (e.prevX - e.box.x) * (1 - this.alpha);
      this.oy = (e.prevY - e.box.y) * (1 - this.alpha);
      const x = Math.round(e.cx + this.ox), y = Math.round(e.feetY + this.oy);
      g.translate(x, y);
      if ((e.def.guard || e.def.port || e.def.robot || e.def.atBoss || e.def.turret || e.def.humanoid) && e.hitSway > 15) {
        const k = 24-e.hitSway;
        for (let j=0; j<7; j++) {
          const a = j*2.4, r = (k+1)*(j%3+1);
          g.fillStyle=j%2 ? '#ffe5a4' : '#ff9237';
          g.fillRect(Math.round(-e.hitDir*e.box.w*.46+Math.cos(a)*r),
            Math.round(-e.box.h/2+Math.sin(a)*r), k<4 ? 4 : 2, 2);
        }
      }
      this.k = (e.def.boss ? BOSS_SCALE : ENEMY_SCALE) * e.sizeScale;
      if (e.def.atBoss) { this.atR.draw(g, e); g.restore(); continue; }
      if (e.def.humanoid) { (e.def.kind === 'furnace' ? this.furnace : this.victor).draw(g, e); g.restore(); continue; }
      if (e.def.story || e.def.guard) {
        this.people.draw(g, e);
        g.restore();
        if (e.severed) this.drawSevered(g, e, e.severed); // the doctor's head beside his body
        if (e.def.guard && !e.down) {
          this.drawStatus(g, e, frame);
          if (e.bound) this.drawBind(g, e, frame);
        }
        continue;
      }
      if (e.def.port) {
        this.port.draw(g, e);
        g.restore();
        if (!e.down) { this.drawStatus(g, e, frame); if (e.bound) this.drawBind(g, e, frame); }
        continue;
      }
      if (e.def.failure) {
        this.failures.draw(g, e);
        g.restore();
        if (!e.down && !e.caged) { this.drawStatus(g, e, frame); if (e.bound) this.drawBind(g, e, frame); }
        continue;
      }
      if (e.def.robot) {
        this.robots.draw(g, e);
        g.restore();
        if (!e.down) { this.drawStatus(g, e, frame); if (e.bound) this.drawBind(g, e, frame); }
        continue;
      }
      if (e.def.turret) { this.drawTurret(g, e, frame); g.restore(); if (!e.down) this.drawStatus(g, e, frame); continue; }
      if (e.down) {
        g.globalAlpha = Math.max(0.35, 1 - e.downTimer / 240);
        g.rotate(-Math.PI / 2 * e.facing * Math.min(1, e.downTimer / 12));
      }
      if (e.def.flying) this.drawFlyer(g, e, frame);
      else if (e.def.boss) this.drawBoss(g, e, frame);
      else if (e.def.training) this.drawTrainingDummy(g, e);
      else if (e.def.stationary) this.drawDummy(g, e);
      else this.drawHumanoid(g, e, frame);
      g.restore();
      if (!e.down) {
        this.drawStatus(g, e, frame);
        if (e.bound) this.drawBind(g, e, frame);
      }
    }
  }

  private body(g: CanvasRenderingContext2D, e: Enemy, color: string, x: number, y: number, w: number, h: number): void {
    g.fillStyle = e.flash > 0 ? '#ffffff' : color;
    this.rect(g, x, y, w, h);
  }

  /** Figure rect in pre-scale units, snapped to whole pixels after scaling (no blurred edges). */
  private rect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const k = this.k;
    const x0 = Math.round(x * k), y0 = Math.round(y * k);
    g.fillRect(x0, y0, Math.max(1, Math.round((x + w) * k) - x0), Math.max(1, Math.round((y + h) * k) - y0));
  }

  /** An enemy killed by a blade: its parts, each turned about its own centre (enemies/Sever.ts). */
  private drawSevered(g: CanvasRenderingContext2D, e: Enemy, s: Severed): void {
    const a = this.alpha;
    this.k = s.scale;
    for (const p of s.pieces) {
      const b = p.box, q = p.shape;
      const mx = (q.x0 + q.x1) / 2, my = (q.y0 + q.y1) / 2;
      g.save();
      if (s.layout !== 'doctor') g.globalAlpha = Math.max(0.35, 1 - e.downTimer / 240); // same fade as every fallen enemy
      g.translate(Math.round(p.prevX + (b.x - p.prevX) * a + b.w / 2), Math.round(p.prevY + (b.y - p.prevY) * a + b.h / 2));
      g.rotate(p.prevAngle + (p.angle - p.prevAngle) * a);
      g.scale(s.facing, 1);
      if (s.layout === 'doctor') {
        g.scale(s.scale, s.scale);
        g.drawImage(doctorCut(24, 'head'), -GUARD_ANCHOR[0] - mx, -GUARD_ANCHOR[1] - my);
      } else if (s.layout === 'guard' || s.layout === 'guardElite') {
        const role = e.def.kind as 'guard' | 'guardRanged' | 'guardElite';
        g.scale(s.scale, s.scale);
        g.drawImage(severedSprite(role, s.layout, q.name), -GUARD_ANCHOR[0] - mx, -GUARD_ANCHOR[1] - my);
      } else if (e.def.failure) {
        g.scale(s.scale, s.scale);
        paintFailure(g, e.def.kind as FailureKind, failurePart(e.def.kind as FailureKind, q.name), -mx, -my);
      } else if (e.def.robot) {
        g.scale(s.scale, s.scale);
        paintRobot(g, e.def.kind as RobotKind, robotPart(e.def.kind as RobotKind, q.name), -mx, -my);
      } else if (e.def.port) {
        g.scale(s.scale, s.scale);
        paintPort(g, s.layout as PortRole, portPart(s.layout as PortRole, q.name), -mx, -my);
      } else {
        g.translate(Math.round(-mx * s.scale), Math.round(-my * s.scale));
        this.drawFigurePart(g, e, s, q);
      }
      g.restore();
    }
  }

  /** Parts of the code-drawn figures (test stage), facing right, with a raw cut face. */
  private drawFigurePart(g: CanvasRenderingContext2D, e: Enemy, s: Severed, q: Severed['pieces'][number]['shape']): void {
    const B = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; this.rect(g, x, y, w, h); };
    const W = q.x1 - q.x0, H = q.y1 - q.y0, cut = '#a01838';
    if (s.layout === 'flyer') {
      const wing = q.name === 'armB' || q.name === 'armF';
      B(wing ? '#3a2032' : e.def.color, q.x0, q.y0, W, H);
      if (wing) B(cut, q.name === 'armB' ? q.x1 - 1 : q.x0, q.y0, 1, H);
      else B(cut, q.x0 + 1, q.name === 'head' ? q.y1 - 1 : q.y0, W - 2, 1);
      if (q.name === 'head') B('#ffd0f0', 2, -12, 3, 1);
      return;
    }
    if (q.name === 'head') {
      B('#b8a898', -5, -49, 10, 11); B('#2a2a30', -5, -50, 10, 4); B('#e0e0ff', 2, -45, 2, 2); B(cut, -3, -39, 6, 1);
    } else if (q.name === 'torso') {
      B(e.def.color, q.x0, q.y0, W, H); B('#1a1d24', q.x0, -22, W, 3);
      if (e.def.elite) B('#c03030', q.x0, -38, W, 3);
      B(cut, -3, -38, 6, 1); B(cut, -4, -20, 3, 1); B(cut, 1, -20, 3, 1);
    } else {
      const arm = q.name === 'armB' || q.name === 'armF';
      B(arm ? e.def.color : q.name === 'legB' ? '#1c1f26' : '#22262e', q.x0, q.y0, W, H);
      if (arm) B('#b8a898', q.x0, q.y1 - 3, W, 3);
      B(cut, q.x0, q.y0, W, 1);
    }
  }

  private drawDummy(g: CanvasRenderingContext2D, e: Enemy): void {
    const c = e.def.color;
    this.body(g, e, '#3d2b1d', -2, -44, 4, 44);
    this.body(g, e, c, -9, -40, 18, 22);
    this.body(g, e, '#e8e0d0', -6, -36, 12, 12);
    this.body(g, e, '#c03030', -3, -33, 6, 6);
    this.body(g, e, c, -6, -52, 12, 11);
    this.body(g, e, '#2a2018', -10, -2, 20, 2);
    if (e.def.infinite) { g.fillStyle = '#a0ff80'; g.font = '8px monospace'; g.textAlign = 'center'; g.fillText('∞', 0, Math.round(-55 * this.k)); }
  }

  /**
   * Hideout training dummy (명세 11): a worn canvas-and-leather figure with wooden
   * arms on a metal stand. Hits make it sway away from the hit for 0.4 s
   * (visual only; the dummy never moves). The high dummy hangs from a chain,
   * the far one wears a painted target.
   */
  private drawTrainingDummy(g: CanvasRenderingContext2D, e: Enemy): void {
    const hanging = e.def.kind === 'trainingDummyHigh';
    const k = this.k;
    // sway: damped swing away from the hit, pivot at the stand foot (or the chain hook)
    if (e.hitSway > 0) {
      const t = 24 - e.hitSway;
      const ang = e.hitDir * 0.16 * (e.hitSway / 24) * Math.cos(t * 0.45);
      const py = hanging ? Math.round(-62 * k) : Math.round(-3 * k);
      g.translate(0, py); g.rotate(ang); g.translate(0, -py);
    }
    const B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, x, y, w, h);
    if (hanging) {
      // chain up to the beam (drawn long enough to leave the screen top)
      g.fillStyle = '#4a4f5a';
      for (let y = -60; y > -200; y -= 4) this.rect(g, -1, y - 2, 2, 3);
      g.fillStyle = '#7d8390';
      for (let y = -62; y > -200; y -= 4) this.rect(g, -1, y, 2, 1);
      B('#5a606c', -3, -61, 6, 3); // hook
      B('#3d2b1d', -1, -24, 2, 3); // stub under the hips
    } else {
      // metal stand: base plate, bolts, pole
      B('#2c3038', -12, -3, 24, 3);
      B('#4a505c', -11, -3, 22, 1);
      B('#8a909c', -9, -2, 1, 1); B('#8a909c', 8, -2, 1, 1);
      B('#555b68', -2, -22, 4, 19);
      B('#767d8a', -2, -22, 1, 19);
      B('#3a3f4a', -4, -10, 8, 2); // clamp
    }
    // hips: leather wrap
    B('#4a3424', -7, -25, 14, 4);
    B('#5e4430', -7, -25, 14, 1);
    // torso: patched canvas sack
    B('#7c6a52', -9, -45, 18, 21);
    B('#8e7b60', -9, -45, 18, 2);
    B('#6a5a45', -9, -27, 18, 3);
    B('#9a876a', 3, -40, 4, 5); // patch
    B('#5a4a38', 3, -40, 4, 1); B('#5a4a38', 3, -36, 4, 1);
    for (let y = -43; y < -26; y += 3) B('#54452f', -1, y, 1, 2); // seam stitches
    // leather strap across the chest
    for (let i = 0; i < 14; i++) B('#3e2c1e', -8 + i, -43 + i, 2, 2);
    if (e.def.kind === 'trainingDummyFar') {
      // painted target
      B('#d8c9a8', -6, -40, 12, 12); B('#a8303e', -5, -39, 10, 10); B('#d8c9a8', -3, -37, 6, 6); B('#a8303e', -1, -35, 2, 2);
    }
    // wooden arms (stubs on pegs)
    B('#6e5236', -14, -44, 5, 4); B('#5a422c', -14, -40, 4, 9); B('#7e6042', -14, -44, 5, 1);
    B('#6e5236', 9, -44, 5, 4); B('#5a422c', 10, -40, 4, 9); B('#7e6042', 9, -44, 5, 1);
    B('#3a3f4a', -10, -44, 1, 3); B('#3a3f4a', 9, -44, 1, 3); // pegs
    // neck + head (canvas, rope tie, stitched eyes)
    B('#5e4430', -2, -48, 4, 3);
    B('#857257', -6, -59, 12, 11);
    B('#968266', -6, -59, 12, 2);
    B('#6a5a45', -6, -50, 12, 2);
    B('#b49a6a', -6, -49, 12, 1); // rope
    // stitched X eyes, a sewn seam for a mouth (worn, expressionless)
    B('#2c2220', -4, -56, 1, 1); B('#2c2220', -2, -56, 1, 1); B('#2c2220', -3, -55, 1, 1); B('#2c2220', -4, -54, 1, 1); B('#2c2220', -2, -54, 1, 1);
    B('#2c2220', 2, -56, 1, 1); B('#2c2220', 4, -56, 1, 1); B('#2c2220', 3, -55, 1, 1); B('#2c2220', 2, -54, 1, 1); B('#2c2220', 4, -54, 1, 1);
    B('#4e3e2e', -3, -52, 1, 1); B('#4e3e2e', -1, -52, 1, 1); B('#4e3e2e', 1, -52, 1, 1);
  }

  private drawHumanoid(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const f = e.facing;
    const elite = !!e.def.elite;
    const s = elite ? 1.2 : 1;
    const walk = Math.abs(e.vel.x) > 5 && e.grounded ? Math.sin(frame * 0.3) * 3 : 0;
    const attacking = !!e.attack;
    const wind = attacking && e.attack!.frame < e.attack!.windup;
    this.k *= s;
    // legs
    this.body(g, e, '#1c1f26', -5 + walk, -20, 4, 20);
    this.body(g, e, '#22262e', 1 - walk, -20, 4, 20);
    // coat
    this.body(g, e, e.def.color, -7, -38, 14, 20);
    this.body(g, e, '#1a1d24', -7, -22, 14, 3);
    if (elite) { this.body(g, e, '#c03030', -7, -38, 14, 3); this.body(g, e, '#c03030', -f * 9, -36, 3, 12); }
    // head
    this.body(g, e, '#b8a898', -5, -49, 10, 11);
    this.body(g, e, '#2a2a30', -5, -50, 10, 4);
    const eye = e.alert === 'combat' || e.alert === 'alert' ? '#ff3040' : e.alert === 'suspicious' || e.alert === 'searching' ? '#ffd040' : '#e0e0ff';
    g.fillStyle = eye; this.rect(g, f * 2, -45, 2, 2);
    // weapon
    if (e.def.kind === 'ranged') {
      g.fillStyle = e.flash > 0 ? '#fff' : '#555a66';
      this.rect(g, f > 0 ? 3 : -15, -33, 12, 3);
      if (wind) { g.fillStyle = '#ff5050'; this.rect(g, f > 0 ? 15 : -17, -34, 2, 5); }
    } else {
      g.save();
      g.translate(Math.round(f * 6 * this.k), Math.round(-32 * this.k));
      g.scale(this.k, this.k);
      const ang = attacking ? (wind ? -2.2 : 0.6) : -0.6;
      g.rotate(f * ang);
      g.fillStyle = wind ? '#ff7070' : '#9aa0ad';
      g.fillRect(f > 0 ? 0 : -3, -18, 3, 18);
      g.restore();
    }
    if (wind) { // telegraph flash
      g.globalAlpha = 0.5 + 0.5 * Math.sin(frame * 0.8);
      g.fillStyle = '#ff3040';
      this.rect(g, -2, -60, 4, 6);
      g.globalAlpha = 1;
    }
  }

  /**
   * Fixed defence turret (STAGE 01): navy / white housing on a floor mount, a barrel that follows the
   * aim. Destroyed: a smoking, dark shell (no collapse rotation).
   */
  private drawTurret(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const f = e.facing, B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, f > 0 ? x : -x - w, y, w, h);
    const k = this.k;
    B('#252b36', -9, -3, 18, 3);           // mount plate
    B('#3a4250', -3, -7, 6, 4);            // post
    if (e.down) {
      B('#1c2027', -8, -12, 16, 6); B('#2a2f38', -2, -14, 10, 2);
      if (frame % 20 < 10) { g.fillStyle = 'rgba(120,120,130,0.5)'; g.fillRect(Math.round(-2 * k), Math.round((-18 - (frame % 20) / 2) * k), 3, 3); }
      return;
    }
    B('#1b2a4a', -8, -14, 16, 8); B('#dfe6ee', -8, -14, 16, 2); // housing
    const a = e.attack;
    const lamp = a ? (a.frame > TURRET.track ? (frame % 6 < 3 ? '#ffffff' : '#ff3a46') : '#ff3a46') : e.alert === 'combat' ? '#ffd060' : '#3ad070';
    B(lamp, -6, -11, 3, 2);
    // barrel: angle toward the aim point (locked after the tracking phase)
    const m = turretMuzzle(e);
    let ang = 0;
    if (a && a.tx !== undefined && a.ty !== undefined) ang = Math.atan2(a.ty - m.y, Math.abs(a.tx - m.x));
    g.save();
    g.translate(Math.round(f * 2 * k), Math.round(-10 * k));
    g.rotate(ang * f);
    g.fillStyle = e.flash > 0 ? '#ffffff' : '#4a5668';
    g.fillRect(f > 0 ? 0 : Math.round(-10 * k), Math.round(-1.5 * k), Math.round(10 * k), Math.max(2, Math.round(3 * k)));
    g.restore();
  }

  /** Turret aim line in world space: dotted while tracking, solid blinking once locked (the shot follows it). */
  private drawTurretAim(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const a = e.attack;
    if (!a || e.down || a.frame >= a.windup || a.tx === undefined || a.ty === undefined) return;
    const m = turretMuzzle(e);
    const dx = a.tx - m.x, dy = a.ty - m.y, l = Math.hypot(dx, dy) || 1;
    const locked = a.frame > TURRET.track;
    g.strokeStyle = locked ? (frame % 6 < 3 ? 'rgba(255,255,255,0.9)' : 'rgba(255,58,70,0.9)') : 'rgba(255,58,70,0.45)';
    g.lineWidth = 1;
    g.setLineDash(locked ? [] : [4, 3]);
    g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + (dx / l) * TURRET.range * 1.3, m.y + (dy / l) * TURRET.range * 1.3); g.stroke();
    g.setLineDash([]);
  }

  private drawFlyer(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const flap = Math.sin(frame * 0.5) * 5;
    this.body(g, e, '#3a2032', -12, -12 - flap, 8, 4);
    this.body(g, e, '#3a2032', 4, -12 - flap, 8, 4);
    this.body(g, e, e.def.color, -7, -16, 14, 12);
    g.fillStyle = e.alert === 'combat' ? '#ff3040' : '#ffd0f0';
    this.rect(g, e.facing * 3 - 1, -12, 3, 3);
    if (e.attack && e.attack.frame < e.attack.windup) {
      g.strokeStyle = '#ff3040'; g.strokeRect(Math.round(-9 * this.k) + 0.5, Math.round(-18 * this.k) + 0.5, Math.round(18 * this.k), Math.round(16 * this.k));
    }
  }

  private drawBoss(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const f = e.facing;
    const float = Math.sin(frame * 0.05) * 2;
    // gravity halo
    g.strokeStyle = 'rgba(160,120,255,0.6)';
    g.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const r = (22 + i * 6 + Math.sin(frame * 0.08 + i) * 2) * this.k;
      g.beginPath(); g.ellipse(0, (-46 + float) * this.k, r, r * 0.35, frame * 0.01 + i, 0, Math.PI * 2); g.stroke();
    }
    this.body(g, e, '#1e1530', -12, -40 + float, 24, 40); // robe
    this.body(g, e, e.def.color, -14, -62 + float, 28, 26); // torso / mantle
    this.body(g, e, '#2c1f45', -14, -40 + float, 28, 4);
    this.body(g, e, '#c8c0d8', -7, -78 + float, 14, 15); // head
    this.body(g, e, '#3a2a5a', -8, -80 + float, 16, 6); // hood
    g.fillStyle = e.stagger > 0 ? '#ffffff' : '#c080ff';
    this.rect(g, f * 3 - 1, -72 + float, 3, 2);
    // hands with orbs
    const t = frame * 0.1;
    g.fillStyle = '#b49bff';
    this.rect(g, Math.round(-f * 18 + Math.cos(t) * 2), Math.round(-50 + float + Math.sin(t) * 2), 4, 4);
    this.rect(g, Math.round(f * 18 + Math.cos(t + 2) * 2), Math.round(-50 + float + Math.sin(t + 2) * 2), 4, 4);
    if (e.stagger > 0) { g.fillStyle = '#ffe27a'; g.font = '8px monospace'; g.textAlign = 'center'; g.fillText('BREAK', 0, Math.round(-88 * this.k)); }
  }

  private drawStatus(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const x = Math.round(e.cx + this.ox), y = Math.round(e.box.y + this.oy) - 10;
    g.font = '8px monospace';
    g.textAlign = 'center';
    if (e.def.ai && !e.def.boss) {
      const icon = e.alert === 'suspicious' ? '?' : e.alert === 'searching' ? '??' : e.alert === 'alert' ? '!' : '';
      if (icon) {
        g.fillStyle = e.alert === 'alert' ? '#ff4050' : '#ffd040';
        g.fillText(icon, x, y - (frame % 30 < 15 ? 0 : 1));
      }
      if (e.alert === 'calm' || e.alert === 'suspicious') {
        // awareness meter
        if (e.awareness > 0.02) {
          g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 8, y + 2, 16, 2);
          g.fillStyle = '#ffd040'; g.fillRect(x - 8, y + 2, Math.round(16 * Math.min(1, e.awareness)), 2);
        }
      }
    }
    if (!e.def.boss && !e.def.infinite && e.hp < e.def.hp) {
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(x - 10, y + 5, 20, 2);
      g.fillStyle = '#ff5a7a'; g.fillRect(x - 10, y + 5, Math.round(20 * Math.max(0, e.hp) / e.def.hp), 2);
    }
  }

  private drawBind(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    g.strokeStyle = PAL.thread;
    g.lineWidth = 1;
    const b = e.box;
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const yy = b.y + 6 + i * (b.h - 12) / 3 + Math.sin(frame * 0.3 + i) * 1;
      g.moveTo(b.x - 3, yy);
      g.lineTo(b.x + b.w + 3, yy + 4);
    }
    g.stroke();
  }
}
