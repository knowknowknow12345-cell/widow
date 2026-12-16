import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { AT, atBossHitRects, atBossState, atCore } from '../enemies/AtBossAI';

/**
 * AT 구동 방어 시스템 (STAGE 01 명세 26): a large industrial robot drawn in code as pixel art (a
 * placeholder that can be swapped for a sprite sheet later; the hitbox is the enemy box, never this
 * drawing). White / navy / grey armour, a central core, two mechanical arms, a tracked drive, red
 * sensors, cables and the company mark. Every telegraph is drawn on its real hit area.
 *
 * Motions: inactive (hanging, lights off), boot (lights come on), idle (breathing hum), move, wind-up
 * per pattern, slam, charge (crouched), shots, floor discharge, hit flash, overload, phase-2 damage,
 * shutdown and destruction (from Enemy.downTimer).
 */
const C = {
  white: '#dfe6ee', whiteShade: '#aab6c4', grey: '#6a7484', greyDark: '#3a4250', navy: '#1b2a4a', navyLight: '#2e4472',
  joint: '#252b36', red: '#ff3a46', redDark: '#5a1820', core: '#f2f8ff', amber: '#ffd060',
};

export class AtBossRenderer {
  constructor(private w: GameWorld) {}

  private hash(a: number, b: number): number { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); }

  /** World-space telegraphs (drawn before the body so the body stays readable). */
  drawTelegraphs(g: CanvasRenderingContext2D, e: Enemy, now: number): void {
    if (e.down) return;
    const s = atBossState(e), p = this.w.player;
    const blink = Math.floor(now * 10) % 2 === 0;
    if (s.mode === 'slam' && s.step === 'wind') {
      // the exact slam rect, warning red
      const f = e.facing, reach = AT.slam.reach;
      const x = f > 0 ? e.cx + 30 : e.cx - 30 - reach;
      g.fillStyle = `rgba(255,40,60,${blink ? 0.28 : 0.14})`; g.fillRect(x, s.floorY - AT.slam.h, reach, AT.slam.h);
      g.fillStyle = C.red; g.fillRect(x, s.floorY - 2, reach, 2);
    }
    if (s.mode === 'charge' && s.step === 'wind') {
      const stopX = s.dir > 0 ? s.x1 - AT.charge.margin : s.x0 + AT.charge.margin;
      const x0 = s.dir > 0 ? e.box.x : stopX, x1 = s.dir > 0 ? stopX : e.box.x + e.box.w;
      g.fillStyle = `rgba(255,40,60,${blink ? 0.22 : 0.1})`; g.fillRect(x0, s.floorY - AT.crouchH, x1 - x0, AT.crouchH);
      for (let x = x0; x < x1; x += 24) { g.fillStyle = C.red; g.fillRect(Math.round(x + (s.dir > 0 ? 0 : 12)), s.floorY - 3, 8, 2); }
    }
    if (s.mode === 'shots' && s.step !== 'open') {
      const c = atCore(e);
      g.strokeStyle = s.step === 'wind' ? `rgba(255,58,70,${blink ? 0.9 : 0.5})` : 'rgba(255,58,70,0.35)';
      g.lineWidth = 1; g.setLineDash(s.step === 'wind' ? [6, 3] : [2, 4]);
      const dx = s.aim.x - c.x, dy = s.aim.y - c.y, l = Math.hypot(dx, dy) || 1;
      g.beginPath(); g.moveTo(c.x, c.y); g.lineTo(c.x + (dx / l) * 700, c.y + (dy / l) * 700); g.stroke(); g.setLineDash([]);
    }
    if (s.mode === 'floor' && s.zoneState !== 'none') {
      for (const z of s.zones) {
        if (s.zoneState === 'warn') {
          g.fillStyle = blink ? 'rgba(255,200,60,0.85)' : 'rgba(255,200,60,0.3)'; g.fillRect(z.x, s.floorY - 3, z.w, 3);
          g.fillStyle = 'rgba(255,200,60,0.08)'; g.fillRect(z.x, s.floorY - 50, z.w, 47);
        } else {
          g.fillStyle = 'rgba(200,240,255,0.9)'; g.fillRect(z.x, s.floorY - 3, z.w, 3);
          g.fillStyle = 'rgba(160,220,255,0.16)'; g.fillRect(z.x, s.floorY - 60, z.w, 57);
          g.strokeStyle = 'rgba(230,250,255,0.9)'; g.lineWidth = 1;
          const seed = Math.floor(now * 24);
          for (let k = 0; k < 7; k++) {
            g.beginPath();
            const x0 = z.x + this.hash(k, seed) * z.w;
            g.moveTo(x0, s.floorY - 2);
            for (let i = 1; i <= 4; i++) g.lineTo(x0 + (this.hash(k + i, seed) - 0.5) * 12, s.floorY - 2 - i * 9);
            g.stroke();
          }
        }
      }
    }
    if (s.mode === 'overload') {
      const c = atCore(e);
      if (s.step === 'wind') {
        g.strokeStyle = blink ? 'rgba(255,58,70,0.95)' : 'rgba(255,58,70,0.4)'; g.lineWidth = 2;
        g.beginPath(); g.arc(c.x, c.y, AT.overload.radius, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,40,60,0.06)'; g.beginPath(); g.arc(c.x, c.y, AT.overload.radius, 0, Math.PI * 2); g.fill();
      } else if (s.step === 'act') {
        const r = AT.overload.radius * s.burst;
        g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 4;
        g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,220,230,0.18)'; g.beginPath(); g.arc(c.x, c.y, r, 0, Math.PI * 2); g.fill();
      }
    }
    // slam impact: a shock line along the exact hit rect
    if (s.mode === 'slam' && (s.step === 'act' || (s.step === 'open' && s.t < 0.25))) {
      const f = e.facing, reach = AT.slam.reach, x = f > 0 ? e.cx + 30 : e.cx - 30 - reach;
      const k = s.step === 'act' ? 1 : 1 - s.t / 0.25;
      g.fillStyle = `rgba(255,255,255,${0.7 * k})`;
      for (let i = 0; i < reach; i += 4) g.fillRect(Math.round(x + i), Math.round(s.floorY - 4 - Math.abs(Math.sin(i * 0.2 + now * 30)) * 10 * k), 3, 3);
      g.fillStyle = `rgba(200,210,220,${0.25 * k})`; g.fillRect(x, s.floorY - AT.slam.h, reach, AT.slam.h);
    }
    void p;
  }

  /** The robot, drawn around its feet (translated by EnemyRenderer). */
  draw(g: CanvasRenderingContext2D, e: Enemy, now: number): void {
    const s = atBossState(e);
    const f = e.facing;
    const flash = e.flash > 0;
    const R = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(f > 0 ? x : -x - w), Math.round(y), Math.round(w), Math.round(h)); };
    const W = (c: string) => (flash ? '#ffffff' : c);
    // lights: 0 dormant, boot ramps, 1 running; destruction fades them out
    let lit = s.mode === 'dormant' ? 0 : s.mode === 'boot' ? s.boot : 1;
    let tilt = 0, shake = 0, kneel = 0;
    const dt = e.down ? e.downTimer : 0;
    if (e.down) {
      // destruction: shake + overload (0–80), collapse (80–130), wreck (lights off)
      shake = dt < 80 ? Math.round(Math.sin(dt * 1.7) * 2) : 0;
      const k = Math.min(1, Math.max(0, (dt - 80) / 50));
      // the legs give way and the body slumps forward onto its front track edge (tracks stay on the floor)
      kneel = k; tilt = 0.2 * k * k;
      lit = dt < 80 ? 1 : Math.max(0, 1 - (dt - 80) / 40);
    }
    g.save();
    g.translate(shake, -(s.mode === 'dormant' || s.mode === 'boot' || s.mode === 'drop' ? s.hang : 0));
    if (tilt) { g.translate(f * 58, 0); g.rotate(tilt * f); g.translate(-f * 58, 0); }
    const crouch = s.mode === 'charge' && !(s.step === 'open' && s.t > 0.25);
    const hum = s.mode === 'idle' || s.mode === 'ready' ? Math.round(Math.sin(now * 3) * 1) : 0;

    // ---- drive (tracks) and legs
    R(C.joint, -56, -18, 112, 18); R(W(C.grey), -54, -16, 108, 14);
    for (let x = -50; x < 50; x += 10) R(C.greyDark, x + ((Math.floor(now * (s.mode === 'charge' && s.step === 'act' ? 30 : s.mode === 'move' ? 12 : 0)) % 2) * 5), -14, 4, 10);
    R(C.joint, -60, -12, 8, 8); R(C.joint, 52, -12, 8, 8);
    const legH = crouch ? 6 : Math.round(42 - 34 * kneel);
    R(W(C.greyDark), -38, -18 - legH, 22, legH); R(W(C.greyDark), 16, -18 - legH, 22, legH);
    R(W(C.whiteShade), -38, -18 - legH, 22, 4); R(W(C.whiteShade), 16, -18 - legH, 22, 4);
    // ---- hip
    const hipY = -18 - legH - 16;
    R(C.joint, -46, hipY, 92, 16); R(W(C.navy), -44, hipY + 2, 88, 12);
    // ---- torso armour (rises with the legs)
    const torsoH = crouch ? 52 : 92, ty = hipY - torsoH + hum;
    R(C.joint, -56, ty, 112, torsoH); R(W(C.white), -54, ty + 2, 108, torsoH - 4);
    R(W(C.whiteShade), -54, ty + torsoH - 12, 108, 8);
    R(W(C.navy), -54, ty + 2, 108, 10); R(W(C.navyLight), -54, ty + 11, 108, 2);
    // shoulder plates
    R(W(C.grey), -66, ty - 4, 22, 26); R(W(C.grey), 44, ty - 4, 22, 26); R(W(C.white), -66, ty - 4, 22, 3); R(W(C.white), 44, ty - 4, 22, 3);
    // company mark on the side panel (navy on white)
    R(C.navy, -48, ty + 22, 14, 12); R(C.white, -46, ty + 24, 3, 2); R(C.white, -43, ty + 26, 3, 2); R(C.white, -40, ty + 28, 3, 2);
    // vents
    for (let k = 0; k < 4; k++) R(C.greyDark, 26, ty + 22 + k * 6, 22, 2);
    // ---- core (centre of the chest): colour stays neutral (명세: AT 색 정의 금지)
    const cy = ty + Math.min(46, torsoH * 0.45), cx = 6;
    R(C.joint, cx - 16, cy - 16, 32, 32);
    let coreA = 0.25 + 0.75 * lit;
    if (s.phase2 && !e.down) coreA *= 0.6 + 0.4 * (Math.floor(now * 9) % 2);
    if (s.mode === 'overload' && s.step === 'wind') coreA = Math.floor(now * 16) % 2 ? 1 : 0.3;
    if (s.mode === 'floor' && s.step === 'wind') coreA = 0.6 + 0.4 * Math.sin(now * 20);
    if (e.down && dt >= 80) coreA = Math.max(0, 1 - (dt - 80) / 30) * 0.8;
    g.globalAlpha = 1; R('#10141b', cx - 12, cy - 12, 24, 24);
    g.globalAlpha = coreA; R(C.core, cx - 10, cy - 10, 20, 20); R('#ffffff', cx - 5, cy - 5, 10, 10);
    if (lit > 0.5 && !(e.down && dt >= 80)) { g.globalAlpha = 0.18 * coreA; R(C.core, cx - 22, cy - 22, 44, 44); }
    g.globalAlpha = 1;
    // ring bolts
    for (let k = 0; k < 4; k++) R(C.greyDark, cx - 16 + (k % 2) * 28, cy - 16 + Math.floor(k / 2) * 28, 4, 4);
    // ---- head / sensor visor
    const hy = ty - 24;
    R(C.joint, -26, hy, 52, 26); R(W(C.white), -24, hy + 2, 48, 22); R(W(C.navy), -20, hy + 8, 40, 9);
    const sensorOn = lit > 0.3 && (s.mode !== 'charge' || s.step !== 'wind' || Math.floor(now * 12) % 2 === 0);
    const sensor = e.down && dt >= 80 ? C.redDark : sensorOn ? C.red : C.redDark;
    R(sensor, 2, hy + 10, 8, 4); R(sensor, 14, hy + 10, 4, 4);
    if (sensorOn && lit > 0.5) { g.globalAlpha = 0.25; R(C.red, 0, hy + 8, 22, 8); g.globalAlpha = 1; }
    R(C.greyDark, -10, hy - 8, 3, 8); R(C.red, -10, hy - 10, 3, 2); // antenna
    // ---- cables from the back
    g.fillStyle = '#10141b';
    for (let k = 0; k < 3; k++) for (let i = 0; i < 24; i++) R('#10141b', -58 - i, ty + 10 + k * 12 + Math.round(Math.sin(i * 0.3 + k) * 3), 1, 2);
    // ---- arms
    this.drawArm(g, e, s, f, ty, 'back', now, W);
    this.drawArm(g, e, s, f, ty, 'front', now, W);
    // ---- phase 2 damage: cracks, a missing plate, sparks
    if (s.phase2 || e.down) {
      R('#2a2f38', -30, ty + 30, 3, 14); R('#2a2f38', -28, ty + 42, 8, 2); R('#2a2f38', 30, ty + 50, 10, 2); R('#2a2f38', 36, ty + 44, 2, 8);
      R(C.joint, 44, ty - 4, 10, 12);
      const n = e.down && dt < 80 ? 8 : 3;
      for (let k = 0; k < n; k++) {
        if (this.hash(k, Math.floor(now * 14)) < 0.5) continue;
        const sx = -50 + this.hash(k * 3, Math.floor(now * 14)) * 100, sy = ty + this.hash(Math.floor(now * 14), k) * torsoH;
        R(k % 2 ? '#fff6c0' : C.amber, sx, sy, 2, 2);
      }
    }
    g.restore();
  }

  private drawArm(g: CanvasRenderingContext2D, e: Enemy, s: ReturnType<typeof atBossState>, f: number, ty: number, which: 'front' | 'back', now: number, W: (c: string) => string): void {
    // arm angle (radians, 0 = hanging down, positive = forward/up) per pattern step
    let a = which === 'front' ? 0.15 : -0.1;
    const t = s.t;
    if (s.mode === 'slam' && which === 'front') {
      if (s.step === 'wind') a = 0.15 + Math.min(1, t / 0.35) * 2.6;           // raised overhead
      else if (s.step === 'act') a = 2.75 - Math.min(1, t / AT.slam.act) * 1.65; // slamming down ahead
      else a = 1.1;                                                              // resting on the floor (opening)
    }
    if (s.mode === 'charge') a = which === 'front' ? 1.2 : 0.9;                   // arms forward, ram
    if (s.mode === 'shots' && which === 'front') a = 1.35;                       // arm cannon raised
    if (s.mode === 'floor' && s.step !== 'open') a = which === 'front' ? -0.3 : 0.3; // arms spread, discharging into the floor
    if (s.mode === 'overload') a = s.step === 'open' ? (which === 'front' ? 0.4 : -0.2) : 2.2;
    if (s.mode === 'dormant' || s.mode === 'boot') a = which === 'front' ? 0.05 : -0.05;
    if (e.down) a = which === 'front' ? 0.4 + Math.min(1, e.downTimer / 120) * 0.2 : -0.2;
    const shoulderX = which === 'front' ? 54 : -50, shoulderY = ty + 8;
    g.save();
    g.translate(f * shoulderX, shoulderY);
    g.rotate(-a * f);
    const R = (c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(Math.round(f > 0 ? x : -x - w), Math.round(y), Math.round(w), Math.round(h)); };
    const dim = which === 'back' ? 0.7 : 1;
    g.globalAlpha = dim;
    R('#252b36', -10, -6, 20, 16);                   // shoulder joint
    R(W('#6a7484'), -8, 8, 16, 44);                  // upper arm
    R(W('#dfe6ee'), -8, 8, 4, 44);
    R('#252b36', -9, 50, 18, 10);                    // elbow
    // telescopic forearm: extends for the slam so the claw reaches the floor it hits
    const ext = s.mode === 'slam' && which === 'front' && s.step !== 'wind' ? 64 : 0;
    if (ext) { R('#3a4250', -7, 100, 14, ext); }
    g.translate(0, ext);
    R(W('#dfe6ee'), -11, 58, 22, 46); R(W('#1b2a4a'), -11, 70, 22, 6); // forearm
    // claw / cannon
    if (s.mode === 'shots' && which === 'front') { R('#252b36', -6, 104, 12, 16); R(s.step === 'act' && Math.floor(now * 12) % 2 ? '#ffffff' : '#ff3a46', -3, 116, 6, 4); }
    else { R('#252b36', -14, 104, 10, 18); R('#252b36', 4, 104, 10, 18); R('#3a4250', -14, 118, 4, 6); R('#3a4250', 10, 118, 4, 6); }
    if (s.mode === 'slam' && s.step === 'wind' && which === 'front' && Math.floor(now * 10) % 2) R('#ff3a46', -14, 104, 28, 3);
    g.globalAlpha = 1;
    g.restore();
  }

  /** Debug: hit rects. */
  debugRects(): { x: number; y: number; w: number; h: number }[] {
    const e = this.w.enemies.find((x) => x.def.atBoss);
    return e ? atBossHitRects(e) : [];
  }
}
