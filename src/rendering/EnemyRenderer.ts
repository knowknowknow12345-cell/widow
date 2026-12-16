import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { PAL } from './Palette';
import { BOSS_SCALE, ENEMY_SCALE } from '../config/CharacterScale';
import { AtBossRenderer } from './AtBossRenderer';
import { TURRET, turretMuzzle } from '../enemies/TurretAI';

/** Placeholder pixel figures for enemies (code-drawn, replaceable by sprites). */
export class EnemyRenderer {
  /** Figure scale: the placeholder figures were drawn for the 64px era and scale with the colliders. */
  private k = 1;
  /** Render interpolation factor for this frame (set by Renderer). */
  alpha = 1;
  /** Offset from the tick position to the interpolated one, for the enemy being drawn. */
  private ox = 0;
  private oy = 0;

  readonly atR: AtBossRenderer;

  constructor(private w: GameWorld) { this.atR = new AtBossRenderer(w); }

  draw(g: CanvasRenderingContext2D, frame: number): void {
    const now = performance.now() / 1000;
    for (const e of this.w.enemies) {
      const margin = e.def.atBoss ? 260 : 60;
      if (e.box.x > this.w.camera.x + this.w.camera.viewW + margin || e.box.x + e.box.w < this.w.camera.x - margin) continue;
      if (e.def.atBoss) this.atR.drawTelegraphs(g, e, now);
      if (e.def.turret) this.drawTurretAim(g, e, frame);
      g.save();
      this.ox = (e.prevX - e.box.x) * (1 - this.alpha);
      this.oy = (e.prevY - e.box.y) * (1 - this.alpha);
      const x = Math.round(e.cx + this.ox), y = Math.round(e.feetY + this.oy);
      g.translate(x, y);
      this.k = (e.def.boss ? BOSS_SCALE : ENEMY_SCALE) * e.sizeScale;
      if (e.def.atBoss) { this.atR.draw(g, e, now); g.restore(); continue; }
      if (e.def.kind === 'chief') { this.drawChief(g, e, frame); g.restore(); continue; }
      if (e.def.story) { this.drawDoctor(g, e, frame); g.restore(); continue; }
      if (e.def.turret) { this.drawTurret(g, e, frame); g.restore(); if (!e.down) this.drawStatus(g, e, frame); continue; }
      if (e.down) {
        g.globalAlpha = Math.max(0.35, 1 - e.downTimer / 240);
        g.rotate(-Math.PI / 2 * e.facing * Math.min(1, e.downTimer / 12));
      }
      if (e.def.flying) this.drawFlyer(g, e, frame);
      else if (e.def.boss) this.drawBoss(g, e, frame);
      else if (e.def.training) this.drawTrainingDummy(g, e);
      else if (e.def.stationary) this.drawDummy(g, e);
      else if (e.def.guard) this.drawGuard(g, e, frame);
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
   * The opening's doctor (오프닝 전면 개편 9): a 4-head pixel figure in a white lab coat, posed by the
   * RaidDirector (`scriptPose`): phone / listen / laugh / startled / turn / down. No face details beyond
   * glasses; never fights.
   */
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

  /**
   * The executive (STAGE 01 명세 36): an adult man in a dark suit, white shirt, dark tie. Minimal figure
   * (no name, age or title). Poses from the director: idle, backAway, cornered, grabbed, snap, limp,
   * fall, dead (lying; no blood, no gore).
   */
  private drawChief(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const pose = e.scriptPose ?? 'idle', t = e.scriptPoseTime;
    const f = e.facing;
    const B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, x * f + (f < 0 ? -w : 0), y, w, h);
    const suit = '#2a2f3a', suitShade = '#1d212a', shirt = '#e6ecf2', tie = '#5a1e28', skin = '#dcbfa2', hair = '#2a2420', shoe = '#121418';
    if (pose === 'dead') {
      g.scale(-f, 1);
      B(suit, -22, -5, 16, 4); B(shoe, -26, -5, 4, 4); B(suit, -8, -7, 18, 6); B(shirt, 4, -7, 3, 4); B(tie, 5, -6, 1, 3);
      B(skin, 10, -6, 8, 6); B(hair, 14, -7, 4, 6); B(suit, -2, -1, 12, 1);
      return;
    }
    if (pose === 'fall') {
      const k = Math.min(1, t / 16);
      g.rotate(f * (Math.PI / 2) * k * k * 0.95);
    }
    const tremble = pose === 'backAway' || pose === 'cornered' || pose === 'grabbed' ? (Math.floor(frame / 3) % 2) * 0.5 : 0;
    const lean = pose === 'cornered' ? -1.5 : pose === 'grabbed' ? 1.5 : 0;
    const lift = pose === 'grabbed' || pose === 'snap' ? -2 : 0;
    const limp = pose === 'limp' || pose === 'fall';
    // legs
    B(suitShade, -4, -14 + lift, 3, 14 - (lift ? 0 : 0)); B(suitShade, 1, -14 + lift, 3, 14);
    B(shoe, -5, -2 + lift, 4, 2); B(shoe, 1, -2 + lift, 4, 2);
    // jacket, shirt, tie
    const bx = tremble + lean;
    B(suit, -6 + bx, -36 + lift, 12, 23); B(suitShade, -6 + bx, -15 + lift, 12, 2);
    B(shirt, -2 + bx, -36 + lift, 4, 7); B(tie, -1 + bx, -35 + lift, 2, 8);
    // head: drops sideways after the snap (no gore), hangs when limp
    const snapped = pose === 'snap' || limp;
    const hx = bx + (snapped ? 3 : lean * 0.5), hy = -48 + lift + (snapped ? 3 : 0);
    B(skin, -5 + hx, hy, 10, 11); B(hair, -5 + hx, hy - 1, 10, 3); B(hair, -6 + hx, hy, 2, 5);
    if (!snapped) {
      B('#1a1d24', 1 + hx, hy + 4, 2, 1); B('#1a1d24', 4 + hx, hy + 4, 1, 1);
      if (pose === 'backAway' || pose === 'cornered' || pose === 'grabbed') B('#3a1e1e', 2 + hx, hy + 8, 2, 2); // mouth open (fear)
    } else B('#1a1d24', 1 + hx, hy + 5, 3, 1); // eyes shut
    // arms: raised in front (fear) while backing away / cornered, slack when limp
    if (pose === 'backAway' || pose === 'cornered') { B(suit, 4 + bx, -36 + lift, 3, 6); B(suit, 6 + bx, -40 + lift, 3, 5); B(skin, 7 + bx, -43 + lift, 3, 3); B(suitShade, -7 + bx, -34 + lift, 3, 6); B(skin, -6 + bx, -38 + lift, 3, 3); }
    else if (pose === 'grabbed') { B(suit, 4 + bx, -34 + lift, 3, 8); B(skin, 5 + bx, -27 + lift, 3, 2); B(suitShade, -7 + bx, -34 + lift, 3, 12); }
    else { B(suit, 4 + bx, -36 + lift, 3, 14); B(skin, 4 + bx, -22 + lift, 3, 3); B(suitShade, -7 + bx, -36 + lift, 3, 14); }
    // Widow's hand on his collar (grab → snap): her red sleeve reaching in from the front side
    if (pose === 'grabbed' || pose === 'snap') {
      B('#8e1c3a', 7 + bx, -37 + lift, 9, 3); B('#c8325a', 7 + bx, -37 + lift, 9, 1);
      B('#f1d9cf', 2 + bx, -38 + lift, 5, 4); B('#d8bfb4', 2 + bx, -35 + lift, 5, 1);
    }
  }

  private drawDoctor(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const pose = e.scriptPose ?? 'idle';
    const t = e.scriptPoseTime;
    const B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, x, y, w, h);
    const coat = '#e6e3dc', coatShade = '#bdb9b0', skin = '#e2c4a6', hair = '#5d5048', pants = '#3a3f4a';
    if (pose === 'down' || e.down) {
      const k = Math.min(1, t / 14);
      if (k < 1) {
        // falling: tips over backwards (away from the cut)
        g.rotate(-Math.PI / 2 * -e.facing * k * k);
        this.drawDoctorStanding(g, e, 'startled', 0, frame);
        return;
      }
      // lying on his back on the floor, coat spread (no gore)
      const f = -e.facing; // head away from the side he was cut from
      g.scale(f, 1);
      B(pants, -24, -5, 14, 4); B('#1a1d24', -28, -5, 4, 4);
      B(coat, -12, -8, 20, 7); B(coatShade, -12, -2, 20, 1); B(coat, -16, -3, 6, 3);
      B('#5a8a8c', -4, -8, 3, 6); // tie
      B(skin, 8, -8, 9, 7); B(hair, 13, -9, 5, 8);
      B('#9ab8c8', 9, -7, 3, 1);
      B(coat, -2, -1, 12, 2); B(skin, 9, 0, 3, 1); // arm out
      return;
    }
    this.drawDoctorStanding(g, e, pose, t, frame);
  }

  private drawDoctorStanding(g: CanvasRenderingContext2D, e: Enemy, pose: string, t: number, frame: number): void {
    const f = e.facing;
    const B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, x * f + (f < 0 ? -w : 0), y, w, h);
    const coat = '#e6e3dc', coatShade = '#bdb9b0', skin = '#e2c4a6', hair = '#5d5048', pants = '#3a3f4a';
    const laugh = pose === 'laugh' && t < 70;
    const startled = pose === 'startled' || pose === 'turn';
    const hop = startled && t < 8 ? -Math.round(Math.sin((t / 8) * Math.PI) * 2) : 0;
    const shakeX = laugh ? (Math.floor(frame / 3) % 2) * 0.5 : 0;
    const nod = pose === 'listen' ? Math.round(Math.sin(frame * 0.12)) * 0.5 : 0;
    const y0 = hop;
    // legs + shoes
    B(pants, -4, -14 + y0, 3, 14); B(pants, 1, -14 + y0, 3, 14);
    B('#1a1d24', -5, -2 + y0, 4, 2); B('#1a1d24', 1, -2 + y0, 4, 2);
    // lab coat (long, to the knee), shirt and teal tie
    B(coat, -6 + shakeX, -37 + y0, 12, 25); B(coatShade, -6 + shakeX, -14 + y0, 12, 2);
    B(coatShade, -1 + shakeX, -30 + y0, 1, 16);
    B('#cfd8de', -2 + shakeX, -37 + y0, 4, 6); B('#2f6f72', -1 + shakeX, -35 + y0, 2, 6);
    B(coatShade, 3 + shakeX, -26 + y0, 2, 3); // pocket
    // head (4-head figure: about a quarter of the height), hair, glasses
    const hx = (laugh ? -1 : 0) + shakeX, hy = -49 + y0 + nod + (laugh ? -1 : 0);
    B(skin, -5 + hx, hy, 10, 11);
    B(hair, -5 + hx, hy - 1, 10, 3); B(hair, -6 + hx, hy, 2, 6);
    B('#9ab8c8', 0 + hx, hy + 4, 4, 1); B('#405060', 0 + hx, hy + 4, 1, 2);
    if (startled) B('#1a1d24', 2 + hx, hy + 8, 2, 2); // open mouth
    else if (laugh) B('#6a3a3a', 1 + hx, hy + 8, 3, 1);
    // arms: the near arm holds the phone to the ear in the call poses
    const phone = pose === 'phone' || pose === 'listen' || pose === 'laugh';
    if (phone) {
      B(coat, 4 + shakeX, -36 + y0, 3, 7); B(coat, 5 + hx, hy + 6, 3, 6); B(skin, 4 + hx, hy + 4, 3, 3);
      B('#12161d', 4 + hx, hy + 1, 2, 7); B('#4fb8b0', 4 + hx, hy + 2, 1, 2); // phone
    } else if (startled) {
      B(coat, 4, -36 + y0, 3, 6); B(coat, 6, -38 + y0, 3, 4); B(skin, 7, -40 + y0, 3, 3);
      if (pose === 'startled') { B('#12161d', 7, -44 + y0, 2, 5); } // phone still in hand
    } else {
      B(coat, 4, -36 + y0, 3, 14); B(skin, 4, -22 + y0, 3, 3);
    }
    // far arm
    if (laugh) { B(coatShade, -6 + shakeX, -30 + y0, 3, 4); B(skin, -4 + shakeX, -27 + y0, 3, 2); }
    else B(coatShade, -7, -36 + y0, 3, 14);
  }

  /**
   * Facility guards (명세 21): dark navy uniform, helmet with a teal visor. Baton (melee), rifle (ranged);
   * the elite wears plating with a red stripe. Wind-ups are slow and clearly shown: the weapon rises,
   * the visor turns red and a red mark blinks over the head.
   */
  private drawGuard(g: CanvasRenderingContext2D, e: Enemy, frame: number): void {
    const f = e.facing;
    const elite = e.def.kind === 'guardElite', ranged = e.def.kind === 'guardRanged';
    const walk = Math.abs(e.vel.x) > 5 && e.grounded ? Math.round(Math.sin(frame * 0.3) * 2) : 0;
    const a = e.attack;
    const wind = !!a && a.frame < a.windup;
    const windK = wind ? a!.frame / Math.max(1, a!.windup) : 0;
    const active = !!a && !wind && a.frame < a.windup + 6;
    const B = (c: string, x: number, y: number, w: number, h: number) => this.body(g, e, c, f > 0 ? x : -x - w, y, w, h);
    const uni = e.def.color, dark = '#161b24';
    if (elite) this.k *= 1.08;
    // legs + boots
    B('#1c2230', -4 + walk, -14, 3, 14); B('#20283a', 1 - walk, -14, 3, 14);
    B(dark, -5 + walk, -2, 4, 2); B(dark, 1 - walk, -2, 4, 2);
    // torso: uniform, vest, belt
    B(uni, -6, -36, 12, 22); B('#252f40', -6, -34, 12, 12); B(dark, -6, -16, 12, 2);
    B('#8a96a6', -1, -16, 2, 2);
    if (elite) { B('#4a5466', -7, -37, 14, 5); B('#c03040', -7, -33, 14, 1); B('#4a5466', -7, -24, 3, 6); }
    // head: helmet + visor (red during a wind-up / when alerted)
    B('#c8b8a8', -4, -46, 8, 9);
    B('#2a3242', -5, -49, 10, 6); B('#3a4456', -5, -49, 10, 1);
    const alert = e.alert === 'combat' || e.alert === 'alert';
    B(wind || active ? '#ff3a46' : alert ? '#ff8a6a' : '#4fd6d0', 0, -45, 5, 2);
    // weapon
    if (ranged) {
      // rifle held forward; aims straight while winding up
      B(dark, 2, -31, 14, 3); B('#3a4456', 6, -29, 4, 4); B('#c8b8a8', 3, -30, 3, 3);
      if (wind) { B(Math.floor(frame / 4) % 2 ? '#ff3a46' : '#ffd0d0', 16, -31, 2, 2); }
    } else {
      // baton: raised slowly through the wind-up, swung down on the active frames
      g.save();
      g.translate(Math.round(f * 5 * this.k), Math.round(-30 * this.k));
      g.scale(this.k, this.k);
      const ang = wind ? -0.4 - 2.0 * windK : active ? 0.9 : 0.35;
      g.rotate(f * ang);
      g.fillStyle = e.flash > 0 ? '#fff' : wind && windK > 0.7 ? '#ff9a9a' : '#5a6474';
      g.fillRect(f > 0 ? 0 : -2, elite ? -20 : -16, 2, elite ? 20 : 16);
      g.fillStyle = '#c8b8a8'; g.fillRect(f > 0 ? -1 : -2, -2, 3, 3);
      g.restore();
    }
    if (wind) {
      // telegraph: blinking red mark over the head, faster near the hit
      const on = Math.floor(frame / (windK > 0.6 ? 3 : 6)) % 2 === 0;
      if (on) { g.fillStyle = '#ff3a46'; this.rect(g, -1, -60, 3, 6); this.rect(g, -1, -52, 3, 2); }
    }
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
