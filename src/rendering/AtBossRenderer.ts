import atlas from '../../assets/characters/stage01/defence.json';
import { sheet } from './StageArt';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { AT, atBossHitRects, atBossState, atCore } from '../enemies/AtBossAI';

/**
 * AT 구동 방어 시스템 (STAGE 01 명세 26): a large industrial robot on an articulated pixel rig (the hitbox is the enemy box, never this
 * drawing). White / navy / grey armour, a central core, two mechanical arms, a tracked drive, red
 * sensors, cables and the company mark. Every telegraph is drawn on its real hit area.
 *
 * Motions: inactive (hanging, lights off), boot (lights come on), idle (breathing hum), move, wind-up
 * per pattern, slam, charge (crouched), shots, floor discharge, hit flash, overload, phase-2 damage,
 * shutdown and destruction (from Enemy.downTimer).
 */
export class AtBossRenderer {
  private direction = 0;
  private turned = -1;
  constructor(private w: GameWorld) {}

  private hash(a: number, b: number): number {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  }

  /** World-space telegraphs (drawn before the body so the body stays readable). */
  drawTelegraphs(g: CanvasRenderingContext2D, e: Enemy, now: number): void {
    if (e.down) return;
    const s = atBossState(e);
    const blink = Math.floor(now * 10) % 2 === 0;
    if (s.mode === 'slam' && s.step === 'wind') {
      // the exact slam rect, warning red
      const f = e.facing,
        reach = AT.slam.reach;
      const x = f > 0 ? e.cx + 30 : e.cx - 30 - reach;
      g.fillStyle = `rgba(255,40,60,${blink ? 0.28 : 0.14})`;
      g.fillRect(x, s.floorY - AT.slam.h, reach, AT.slam.h);
      g.fillStyle = '#ff3a46';
      g.fillRect(x, s.floorY - 2, reach, 2);
      g.fillRect(x, s.floorY - AT.slam.h, reach, 1);
      for (const edge of [x, x + reach - 2]) g.fillRect(edge, s.floorY - AT.slam.h, 2, AT.slam.h);
    }
    if (s.mode === 'charge' && s.step === 'wind') {
      const stopX = s.dir > 0 ? s.x1 - AT.charge.margin : s.x0 + AT.charge.margin;
      const x0 = s.dir > 0 ? e.box.x : stopX,
        x1 = s.dir > 0 ? stopX : e.box.x + e.box.w;
      g.fillStyle = `rgba(255,40,60,${blink ? 0.22 : 0.1})`;
      g.fillRect(x0, s.floorY - AT.crouchH, x1 - x0, AT.crouchH);
      g.fillStyle = blink ? '#ffac6f' : '#ff5848';
      for (let x = x0 + 12; x < x1 - 12; x += 34) {
        for (let j = -5; j <= 5; j++) g.fillRect(Math.round(x - s.dir * Math.abs(j)), s.floorY - 19 + j, 3, 1);
      }
    }
    if (s.mode === 'shots' && s.step !== 'open') {
      const c = atCore(e);
      g.strokeStyle = s.step === 'wind' ? `rgba(255,58,70,${blink ? 0.9 : 0.5})` : 'rgba(255,58,70,0.35)';
      g.lineWidth = 1;
      g.setLineDash(s.step === 'wind' ? [6, 3] : [2, 4]);
      const dx = s.aim.x - c.x,
        dy = s.aim.y - c.y,
        l = Math.hypot(dx, dy) || 1;
      g.beginPath();
      g.moveTo(c.x, c.y);
      g.lineTo(c.x + (dx / l) * 700, c.y + (dy / l) * 700);
      g.stroke();
      g.setLineDash([]);
    }
    if (s.mode === 'floor' && s.zoneState !== 'none') {
      for (const z of s.zones) {
        // The HP strip crosses the bottom rows of the arena. Repeat both limits above it.
        const warning = s.zoneState === 'warn';
        g.fillStyle = warning ? (blink ? '#fff2a0' : '#ffac3c') : '#90ecff';
        for (const edge of [z.x, z.x + z.w - 2]) g.fillRect(Math.round(edge), s.floorY - 27, 2, 27);
        for (let x = z.x + 10; x < z.x + z.w - 8; x += 19) {
          if (warning) {
            for (let j = -4; j <= 4; j++) g.fillRect(Math.round(x + j), s.floorY - 15 - Math.abs(j), 1, 3);
          } else {
            const h = Math.round(5 * Math.sin(x + now * 32));
            g.fillRect(Math.round(x) - 5, s.floorY - 11 + h, 11, 2);
            g.fillRect(Math.round(x), s.floorY - 17 + h, 1, 10);
          }
        }
        if (warning) {
          g.fillStyle = blink ? 'rgba(255,200,60,0.85)' : 'rgba(255,200,60,0.3)';
          g.fillRect(z.x, s.floorY - 3, z.w, 3);
          g.fillStyle = 'rgba(255,200,60,0.08)';
          g.fillRect(z.x, s.floorY - 18, z.w, 15);
        } else {
          g.fillStyle = 'rgba(200,240,255,0.9)';
          g.fillRect(z.x, s.floorY - 3, z.w, 3);
          g.fillStyle = 'rgba(160,220,255,0.16)';
          g.fillRect(z.x, s.floorY - 18, z.w, 15);
          g.strokeStyle = 'rgba(230,250,255,0.9)';
          g.lineWidth = 1;
          const seed = Math.floor(now * 24);
          for (let k = 0; k < 7; k++) {
            g.beginPath();
            const x0 = z.x + 6 + this.hash(k, seed) * (z.w - 12);
            g.moveTo(x0, s.floorY - 2);
            for (let i = 1; i <= 4; i++) g.lineTo(x0 + (this.hash(k + i, seed) - 0.5) * 12, s.floorY - 2 - i * 6);
            g.stroke();
          }
        }
      }
    }
    if (s.mode === 'overload') {
      const c = atCore(e);
      if (s.step === 'wind') {
        g.strokeStyle = blink ? 'rgba(255,58,70,0.95)' : 'rgba(255,58,70,0.4)';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(c.x, c.y, AT.overload.radius, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,40,60,0.06)';
        g.beginPath();
        g.arc(c.x, c.y, AT.overload.radius, 0, Math.PI * 2);
        g.fill();
      } else if (s.step === 'act') {
        const r = AT.overload.radius * s.burst;
        g.strokeStyle = 'rgba(255,255,255,0.95)';
        g.lineWidth = 4;
        g.beginPath();
        g.arc(c.x, c.y, r, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(255,220,230,0.18)';
        g.beginPath();
        g.arc(c.x, c.y, r, 0, Math.PI * 2);
        g.fill();
      }
    }
    // slam impact: a shock line along the exact hit rect
    if (s.mode === 'slam' && (s.step === 'act' || (s.step === 'open' && s.t < 0.25))) {
      const f = e.facing,
        reach = AT.slam.reach,
        x = f > 0 ? e.cx + 30 : e.cx - 30 - reach;
      const k = s.step === 'act' ? 1 : 1 - s.t / 0.25;
      g.fillStyle = `rgba(255,255,255,${0.7 * k})`;
      for (let i = 0; i < reach; i += 4)
        g.fillRect(
          Math.round(x + i),
          Math.round(s.floorY - 4 - Math.abs(Math.sin(i * 0.2 + now * 30)) * 10 * k),
          3,
          3,
        );
      g.fillStyle = `rgba(200,210,220,${0.25 * k})`;
      g.fillRect(x, s.floorY - AT.slam.h, reach, AT.slam.h);
    }
  }

  /** World coordinates already interpolated at the soles. All part offsets in local right-facing pixels. */
  draw(g: CanvasRenderingContext2D, e: Enemy): void {
    const s = atBossState(e),
      now = this.w.time.elapsed,
      dt = e.downTimer;
    const { mode, step, t } = s;
    const broken = s.phase2 || e.down;
    const clamp = (v: number) => Math.min(1, Math.max(0, v));
    const collapse = e.down ? clamp((dt - 80) / 50) : 0;
    const low = e.box.h <= AT.crouchH;
    const live = mode === 'dormant' ? 0 : mode === 'boot' ? s.boot : 1;
    const lit = e.down ? clamp(1 - (dt - 72) / 35) : live;
    const wind = step === 'wind',
      open = step === 'open';
    const atlasImage = sheet(atlas.src);
    const part = (name: keyof typeof atlas.parts, x: number, y: number, angle = 0, scale = 1, sy = scale) => {
      const i = atlas.parts[name],
        { w, h, cols, anchor } = atlas;
      g.save();
      g.translate(Math.round(x), Math.round(y));
      if (angle) g.rotate(angle);
      if (scale !== 1 || sy !== 1) g.scale(scale, sy);
      g.drawImage(atlasImage, (i % cols) * w, Math.floor(i / cols) * h, w, h, -anchor[0], -anchor[1], w, h);
      g.restore();
    };
    if (e.facing !== this.direction) {
      if (this.direction) this.turned = now;
      this.direction = e.facing;
    }
    g.save();
    g.scale(e.facing, 1);
    if (!e.down && (mode === 'dormant' || mode === 'boot' || mode === 'drop')) g.translate(0, -Math.round(s.hang));
    if (e.flash > 0 && e.flash % 3) g.filter = 'brightness(165%)';
    const spin = mode === 'move' || (mode === 'charge' && !open);
    const belt = spin && !e.down ? Math.floor(now * (low ? 35 : 14)) % 3 : 0;
    part(belt === 0 ? 'track0' : belt === 1 ? 'track1' : 'track2', 0, 0);
    const shock = mode === 'phaseShift' || (e.down && dt < 80) ? Math.round(Math.sin(now * 78) * 2) : 0;
    const stun = mode === 'overload' && open ? Math.min(1, (AT.overload.stun - t) * 3) : 0;
    const cy = low ? -50 : -114 + Math.round(52 * collapse + 16 * stun);
    const y = cy - 17;
    if (!low && !collapse) part('lift', 0, cy + 40, 0, 1, 1 - 0.38 * stun);
    if (mode === 'charge' && step === 'act' && !e.down) {
      for (let i = 0; i < 7; i++) {
        g.fillStyle = i % 2 ? '#f59743' : '#ffdd8a';
        g.fillRect(-54 - Math.floor((now * 460 + i * 17) % 66), -3 - i * i, 9 + i * 3, 2);
      }
    }
    g.translate(shock, 0);
    const impact = mode === 'slam' && step === 'act';
    const arm = (front: boolean) => {
      const side = front ? 1 : -1,
        x = 43 * side;
      // The two hydraulic sections share an elbow. Aim the pile driver at the impact point.
      let ex = 61 * side,
        ey = y + 45,
        hx = 62 * side,
        hy = -47 + Math.sin(now * 3 + side) * 2,
        angle = -0.14 * side;
      const mix = (k: number, a: number, b: number, c: number, d: number, rot: number) => {
        ex += (a - ex) * k;
        ey += (b - ey) * k;
        hx += (c - hx) * k;
        hy += (d - hy) * k;
        angle += (rot - angle) * k;
      };
      if (mode === 'slam' && front) {
        const raise = clamp(t / (AT.slam.wind[s.phase2 ? 1 : 0] * 0.62));
        if (wind || impact) mix(wind ? raise : 1, 90, -155, 93, -211, -2.95);
        if (!wind) {
          const k = impact ? clamp(t / 0.05) : clamp((AT.slam.open[s.phase2 ? 1 : 0] - t) * 3.5);
          mix(k, 83, -94, 30 + AT.slam.reach * 0.6, -29, -0.08);
        }
      }
      if (mode === 'shots') {
        const aim = Math.atan2(s.aim.y - atCore(e).y, Math.abs(s.aim.x - atCore(e).x));
        const kick = !wind && s.shots > 0 ? clamp(1 - t / 0.16) * 11 : 0;
        const reach = 104 - kick;
        if (front)
          mix(
            open ? clamp(1 - t * 3) : clamp(t * 5 + (wind ? 0 : 1)),
            76,
            cy + 21,
            38 + reach * 0.67 * Math.cos(aim),
            Math.min(-43, cy + reach * 0.67 * Math.sin(aim)),
            aim - Math.PI / 2,
          );
      }
      if (mode === 'floor') mix(open ? clamp(1 - t * 3) : clamp(t * 2), 91 * side, -105, 87 * side, -29, 0);
      if (mode === 'overload' || mode === 'phaseShift') {
        mix(open ? 0 : clamp(t * 2 + (wind ? 0 : 1)), 88 * side, -135, 106 * side, -186, -2.72 * side);
      }
      if (mode === 'move') mix(0.65, 57 * side, -90, 68 * side, -64 + side * Math.sin(now * 8) * 14, -side * 0.43);
      if (e.down)
        mix(
          1,
          65 * side,
          -67 + collapse * 28,
          side * (76 + collapse * 16),
          -32 + collapse * 10,
          -side * (0.6 + collapse * 0.55),
        );
      const link = (id: 'link' | 'ram', x0: number, y0: number, x1: number, y1: number, size: number) => {
        const dx = x1 - x0,
          dy = y1 - y0;
        part(id, x0, y0, Math.atan2(-dx, dy), 1, Math.hypot(dx, dy) / size);
      };
      link('link', x, y, ex, ey, 49);
      link('ram', ex, ey, hx, hy, 64);
      part(broken && front ? 'hammer1' : 'hammer0', hx, hy, angle);
      if (front && mode === 'shots' && !open && !e.down) {
        g.save();
        g.translate(Math.round(hx), Math.round(hy));
        g.rotate(angle);
        g.fillStyle = '#141629';
        g.fillRect(-7, 18, 14, 18);
        g.fillStyle = '#8894b5';
        g.fillRect(-6, 21, 3, 12);
        g.fillStyle = '#ef5233';
        g.fillRect(-5, 31, 10, 3);
        if (!wind && s.shots > 0 && t < 0.1) part('glow', 0, 36, 0, 0.83);
        g.restore();
      }
      if (!e.down && ((front && mode === 'slam' && wind) || (mode === 'floor' && !open))) {
        g.globalAlpha = 0.6 + 0.38 * Math.sin(now * 24);
        part('glow', hx, hy, angle, 0.62);
        g.globalAlpha = 1;
      }
    };
    if (!low) arm(false);
    part(broken ? 'body1' : 'body0', 0, cy, 0, low ? 0.82 : 1, low ? 0.55 : 1);
    const headY = low
      ? -70
      : cy - 46 + Math.round(11 * (1 - live) + 14 * collapse + 9 * stun + Math.sin(now * 3) * live * (1 - collapse));
    const headX = Math.round(10 * collapse - 12 * clamp(1 - (now - this.turned) * 6));
    part('optic', headX, headY, 0.34 * collapse, low ? 0.72 : 1);
    if (lit > 0.1) {
      g.globalAlpha = lit * (low && wind && Math.floor(now * 12) % 2 ? 0.2 : 1);
      part('sensor', headX + 3, headY - 1, 0, low ? 0.72 : 1);
      if (broken) part('sensor', headX + 6, headY + 6, 0, 0.53);
      let pulse = broken ? 0.5 + 0.5 * this.hash(1, Math.floor(now * 14)) : 0.9 + 0.1 * Math.sin(now * 6);
      if ((mode === 'overload' && wind) || e.down) pulse = Math.floor(now * 18) % 2 ? 0.2 : 1;
      if (mode === 'floor' && !open) pulse = 0.66 + 0.34 * Math.sin(now * 20);
      g.globalAlpha = lit * pulse * (1 - 0.82 * stun);
      part('glow', 6, cy, 0, low ? 0.67 : mode === 'shots' && step !== 'wind' && t < 0.12 ? 1.55 : 1);
      g.globalAlpha = 1;
    }
    if (!low) arm(true);
    for (const side of [-1, 1]) {
      part(
        broken && side < 0 ? 'shoulder1' : 'shoulder0',
        side * (low ? 35 : 43),
        y + (low ? 14 : 0),
        -0.08 * side,
        low ? 0.5 : 1,
      );
    }
    if (broken) {
      const seed = Math.floor(now * 15);
      if (dt < 120) {
        for (let i = 0; i < 4; i++) {
          const k = (now * 1.4 + i * 0.25) % 1;
          g.globalAlpha = 0.48 * (1 - k);
          part('smoke', -42 - k * 20, cy - 20 - k * 64, 0, 0.32 + k * 0.78);
        }
        g.globalAlpha = 1;
        if (mode === 'overload' && !open && !e.down) {
          for (const side of [-1, 1]) {
            let x = 6,
              y = cy;
            g.fillStyle = '#ffea95';
            for (let i = 1; i <= 22; i++) {
              const nx = Math.round(6 + side * 4.5 * i),
                ny = Math.round(cy - i * 3 + this.hash(seed, i * side) * 12 - 6);
              g.fillRect(Math.min(x, nx), y, Math.abs(x - nx) + 1, 1);
              g.fillRect(nx, Math.min(y, ny), 1, Math.abs(y - ny) + 1);
              x = nx;
              y = ny;
            }
          }
        }
        for (let i = 0; i < 7; i++) {
          const r = this.hash(i, seed);
          if (r < 0.38) continue;
          g.fillStyle = i % 2 ? '#ffb55a' : '#fffad0';
          g.fillRect(-28 - Math.round(r * 21), cy + Math.round(this.hash(seed, i) * 39) - 20, 3, 2);
        }
      }
      if (e.down) {
        for (let i = 0; i < 12; i++) {
          const k = clamp((dt - 19 - i * 4) / 58),
            side = i % 2 ? 1 : -1;
          if (k === 0) continue;
          const x = side * (20 + k * (46 + this.hash(i, 9) * 88)),
            y = -8 - 105 * (1 - k) - Math.sin(k * Math.PI) * (45 + 50 * this.hash(i, 3));
          part('shard', x, y, k * (i + 3), 0.5 + this.hash(i, 1) * 0.65);
          if (k < 0.24) {
            g.globalAlpha = 1 - k / 0.24;
            part('glow', x, y, 0, 1 + k * 7);
            g.globalAlpha = 1;
          }
        }
      }
    }
    g.restore();
  }

  debugRects(): { x: number; y: number; w: number; h: number }[] {
    const e = this.w.enemies.find((x) => x.def.atBoss);
    return e ? atBossHitRects(e) : [];
  }
}
