import people from '../../assets/characters/stage01/people.json';
import type { Enemy } from '../enemies/Enemy';
import { enemyHitRects } from '../enemies/EnemyAI';
import type { GameWorld } from '../core/GameWorld';
import { sheet } from './StageArt';
import { doctorCut } from './SeveredSprites';

type Role = keyof typeof people;
interface Clip {
  frames: number[];
  ticks: number[];
  loop: boolean;
}
type Pose = [string, number];

export function celAt(clip: Clip, ticks: number): number {
  if (clip.loop) ticks %= clip.ticks.reduce((n, v) => n + v, 0);
  for (let i = 0; i < clip.frames.length; i++) {
    ticks -= clip.ticks[i];
    if (ticks < 0) return clip.frames[i];
  }
  return clip.frames[clip.frames.length - 1];
}

function paint(g: CanvasRenderingContext2D, role: Role, name: string, ticks: number, beheaded = false): void {
  const s = people[role];
  const id = celAt((s.clips as Record<string, Clip>)[name], ticks);
  if (beheaded) { g.drawImage(doctorCut(id, 'body'), -s.anchor[0], -s.anchor[1]); return; }
  g.drawImage(
    sheet(s.src),
    (id % s.cols) * s.w,
    Math.floor(id / s.cols) * s.h,
    s.w,
    s.h,
    -s.anchor[0],
    -s.anchor[1],
    s.w,
    s.h,
  );
}

/** All attack clocks are relative to the actual first active tick, including the rifle kick. */
export function attackPose(a: NonNullable<Enemy['attack']>, gun: boolean): Pose {
  const t = a.frame - a.windup;
  if (t < 0) return [gun ? 'aim' : 'wind', a.frame];
  if (gun) return t < 9 ? ['fire', t] : ['recover', t - 9];
  return t < a.active ? ['strike', t] : ['recover', t - a.active];
}

export class FacilityPeople {
  private aim = new WeakMap<Enemy, number>();
  private turns = new WeakMap<Enemy, { facing: number; start: number }>();
  constructor(private w: GameWorld) {}

  private pose(e: Enemy): Pose {
    const tick = Math.round(this.w.time.elapsed * 60);
    if (e.def.kind === 'chief') return [e.scriptPose ?? 'idle', e.scriptPoseTime];
    if (e.down) {
      if (e.downTimer < 3) return ['hit', e.downTimer];
      return e.downTimer < 15 ? ['fall', e.downTimer - 3] : ['dead', 0];
    }
    if (e.def.kind === 'doctor') {
      if (e.scriptPose === 'laugh' && e.scriptPoseTime >= 70) return ['phone', e.scriptPoseTime - 70];
      return [e.scriptPose ?? 'idle', e.scriptPoseTime];
    }
    let turn = this.turns.get(e);
    if (!turn || turn.facing !== e.facing) {
      turn = { facing: e.facing, start: turn ? tick : tick - 10 };
      this.turns.set(e, turn);
    }
    if (e.dropping) {
      for (const z of this.w.gimmicks.zones)
        for (const d of z.drops) {
          if (d.enemy === e) return [d.phase === 'ready' ? 'land' : 'drop', Math.round(d.t * 60)];
        }
    }
    if (e.hitstun > 0 || e.flash > 0)
      return [Math.abs(e.vel.x) > 50 || !e.grounded ? 'knock' : 'hit', Math.max(0, 7 - e.flash)];
    if (e.attack) return attackPose(e.attack, !!e.def.ranged);
    if (tick - turn.start < 9) return ['turn', tick - turn.start];
    if (e.grounded && Math.abs(e.vel.x) > 4) return [e.alert === 'combat' ? 'run' : 'walk', tick + 7 * e.id];
    return ['idle', tick + e.id * 13];
  }

  draw(g: CanvasRenderingContext2D, e: Enemy): void {
    const [pose, t] = this.pose(e);
    const f = e.attack?.dir ?? e.facing;
    const gun = e.def.kind === 'guardRanged';
    const a = e.attack;
    g.scale(f, 1);
    if (e.down && e.def.guard) g.globalAlpha = Math.max(0.35, 1 - e.downTimer / 240);
    if (e.grounded && !e.down) {
      g.fillStyle = '#09091580';
      g.fillRect(-17, -2, 34, 2);
    }
    let angle = this.aim.get(e) ?? 0;
    if (pose === 'aim') {
      const p = this.w.player;
      const dx = (p.cx - e.cx) * f - 14,
        dy = p.cy - 8 - (e.box.y + 17);
      const d = Math.hypot(dx, dy) || 1;
      angle = 30 * Math.max(-2, Math.min(2, Math.round((Math.atan2(dy, Math.abs(dx)) * 6) / Math.PI)));
      this.aim.set(e, angle);
      g.fillStyle = t > 34 ? '#ffb25c' : '#ff694594';
      for (let i = 18; i < Math.min(d, 260); i += 6)
        g.fillRect(Math.round(14 + (dx * i) / d), Math.round(17 - e.box.h + (dy * i) / d), 3, 1);
    }
    if (pose === 'land' || (e.down && e.downTimer >= 14 && e.downTimer < 26)) {
      const k = e.down ? e.downTimer - 14 : t;
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 3 ? '#a29cb594' : '#f5d6acb0';
        g.fillRect(
          (i % 2 ? 1 : -1) * (11 + k * 2 + i),
          -1 - Math.round(Math.sin(k * 0.25) * (i + 1)),
          6 - Math.floor(k / 3),
          2,
        );
      }
    }
    g.save();
    g.translate(0, -Math.round(e.scriptLift));
    g.scale(e.sizeScale, e.sizeScale);
    if (e.flash > 0 && e.flash % 3 !== 0) g.filter = 'brightness(190%)';
    const variant = angle && (pose === 'aim' || pose === 'fire') ? pose + '@' + angle : pose;
    paint(g, e.def.kind as Role, variant, t, e.severed?.layout === 'doctor');
    g.restore();
    if (a && t >= 0 && (pose === 'wind' || pose === 'aim')) {
      const y = -e.box.h - 20;
      g.fillStyle = '#300d24';
      g.fillRect(-4, y - 1, 9, 15);
      g.fillStyle = t > a.windup - 8 ? '#fffbb8' : '#ff633c';
      g.fillRect(-1, y, 3, 8);
      g.fillRect(-1, y + 10, 3, 3);
    }
    if (gun && pose === 'fire' && t < 4) {
      g.save();
      g.translate(10 + Math.min(t, 2), 18 - e.box.h);
      g.rotate((angle * Math.PI) / 180);
      const x = 21,
        y = 0;
      g.fillStyle = '#ff9134';
      g.fillRect(x, y - 4, 7, 9);
      g.fillRect(x + 7, y - 1, 9, 3);
      g.fillStyle = '#fff5ae';
      g.fillRect(x, y - 1, 11, 3);
      g.fillRect(x + 2, y - 7, 2, 15);
      g.restore();
    }
    if (pose === 'strike') {
      // A vertical cut bounded by the active melee rectangle, not an independent range.
      for (const r of enemyHitRects(e, this.w)) {
        const x = Math.round(f > 0 ? r.x - e.cx : e.cx - r.x - r.w);
        for (let i = 0; i < r.h; i++) {
          const q = i / r.h,
            width = Math.floor(Math.sin(q * Math.PI) * 7);
          const end = Math.floor(r.w * Math.sqrt(Math.max(0, 1 - (2 * q - 1) ** 2)));
          const y = Math.round(r.y - e.feetY) + i;
          g.fillStyle = '#ff6139a8';
          g.fillRect(x + end - width, y, width, 1);
          g.fillStyle = Math.abs(q - (t + 1) / 7) < 0.19 ? '#fff8c1' : '#ffa348';
          g.fillRect(x + Math.max(0, end - 2), y, 2, 1);
        }
      }
    }
  }
}

/** A visual-only occupant behind safety glass. No spawn, target, collision, or story flag. */
export class LabStaff {
  private seenAt?: number;
  draw(g: CanvasRenderingContext2D, w: GameWorld, x: number, floor: number): void {
    const tick = Math.round(w.time.elapsed * 60);
    const distance = x - w.player.cx;
    if (Math.abs(distance) < 245) this.seenAt ??= tick;
    const since = this.seenAt == null ? -1 : tick - this.seenAt;
    const left = x - 116,
      top = floor - 175;
    g.save();
    g.fillStyle = '#0e1827';
    g.fillRect(left - 4, top - 4, 240, 113);
    g.beginPath();
    g.rect(left, top, 232, 105);
    g.clip();
    g.fillStyle = '#293f51';
    g.fillRect(left, top, 232, 105);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = '#142436';
      g.fillRect(left + i * 34, top + 9, 29, 79);
      g.fillStyle = '#44707a';
      g.fillRect(left + i * 34 + 2, top + 13, 23, 4);
      for (let j = 0; j < 5; j++) {
        g.fillStyle = '#254057';
        g.fillRect(left + i * 34 + 3, top + 24 + 10 * j, 23, 8);
        g.fillStyle = j === i % 5 ? '#84e0d6' : '#4c7582';
        g.fillRect(left + i * 34 + 5, top + 26 + 10 * j, 3, 2);
      }
    }
    if (since < 110) {
      const pose = since < 0 ? 'idle' : since < 19 ? 'startled' : since < 43 ? 'walk' : since < 65 ? 'run' : 'escape';
      g.save();
      g.translate(x - 42 + Math.max(0, since - 19) + 2 * Math.max(0, since - 43), floor - 70);
      g.scale(since < 19 ? -1 : 1, 1);
      paint(g, 'researcher', pose, Math.max(0, since < 0 ? tick : since));
      g.restore();
    }
    g.fillStyle = '#35667566';
    g.fillRect(left, top, 232, 105);
    for (let j = 0; j < 105; j++) {
      g.fillStyle = '#93e9fc1c';
      g.fillRect(left + 155 - Math.floor(j / 2), top + j, 13, 1);
    }
    g.fillStyle = '#162535';
    g.fillRect(x + 20, top, 4, 105);
    g.fillStyle = '#70c4cb';
    g.fillRect(left, top, 232, 1);
    g.restore();
  }
}
