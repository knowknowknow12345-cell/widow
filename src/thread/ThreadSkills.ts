import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import type { Interactable } from '../stages/StageData';
import { lineOfSight, raycast } from '../physics/Raycast';
import { makeNoise } from '../enemies/EnemyAI';

export interface ThreadTrap { id: number; x: number; y: number; w: number; h: number; armed: boolean; age: number }

let TRAP_ID = 1;
export const MAX_TRAPS = 3;
const ASSASSINATE_FRAMES = 32;
const ASSASSINATE_HIT = 16;

/**
 * Thread utility skills: bind (R), assassination / interact (F), traps (T),
 * thread sense (G). Separate from the sword so they work in any move state.
 */
export class ThreadSkills {
  traps: ThreadTrap[] = [];
  /** Enemy that F would assassinate right now (for the on-screen prompt). */
  assassinTarget: Enemy | null = null;
  nearLure: Interactable | null = null;
  assassination: { target: Enemy; frame: number; fromCeiling: boolean } | null = null;
  bindLine: { target: Enemy; frames: number } | null = null;
  senseFrames = 0;
  lureCooldown = 0;
  /** stats for tests */
  assassinations = 0;

  constructor(private w: GameWorld) {}

  reset(): void {
    this.traps = [];
    this.assassination = null;
    this.bindLine = null;
    this.assassinTarget = null;
  }

  update(input: InputState): void {
    const w = this.w, p = w.player;
    if (this.senseFrames > 0) this.senseFrames--;
    if (this.lureCooldown > 0) this.lureCooldown--;
    if (this.bindLine && --this.bindLine.frames <= 0) this.bindLine = null;
    this.updateTraps();

    if (this.assassination) { this.stepAssassination(); return; }
    if (p.dead || p.move === 'hurt') { this.assassinTarget = null; return; }

    this.assassinTarget = this.findAssassinTarget();
    this.nearLure = w.stage.interactables.find((i) => Math.abs(i.x - p.cx) < 28 && Math.abs(i.y - p.feetY) < 40) ?? null;

    if (input.pressed('interact')) {
      if (this.assassinTarget) this.startAssassination(this.assassinTarget);
      else if (this.nearLure) this.useLure(this.nearLure);
      else {
        const boss = w.enemies.find((e) => e.def.boss && !e.down && Math.abs(e.cx - p.cx) < 50);
        if (boss) w.fx.text(p.cx, p.box.y - 10, '보스에게 암살 불가', '#c0c0ff');
      }
    }
    if (input.pressed('bind')) this.bind();
    if (input.pressed('trap')) this.placeTrap();
    if (input.pressed('detect')) this.sense();
  }

  private spend(cost: number): boolean {
    const w = this.w, p = w.player;
    if (w.flags.infiniteMp) return true;
    if (p.mp < cost) { w.fx.text(p.cx, p.box.y - 6, 'MP 부족', '#9aa0ff'); return false; }
    p.mp -= cost;
    return true;
  }

  // ------------------------------------------------------------ assassination

  findAssassinTarget(): Enemy | null {
    const w = this.w, p = w.player;
    if (p.dead || p.move === 'locked') return null;
    const ceiling = p.move === 'ceilingHang';
    let best: Enemy | null = null;
    let bestD = Infinity;
    for (const e of w.enemies) {
      if (e.down || e.def.assassinate === 'none') continue;
      if (!(e.unaware || e.bound)) continue;
      const dx = Math.abs(e.cx - p.cx);
      let ok: boolean;
      if (ceiling) ok = dx < 40 && e.cy > p.cy && e.box.y - p.feetY < 170 && lineOfSight(w.collision, { x: p.cx, y: p.feetY }, { x: e.cx, y: e.box.y + 4 });
      else ok = dx < 42 && Math.abs(e.feetY - p.feetY) < 40;
      if (ok && dx < bestD) { best = e; bestD = dx; }
    }
    return best;
  }

  startAssassination(e: Enemy): void {
    const w = this.w, p = w.player;
    const fromCeiling = p.move === 'ceilingHang';
    w.thread.release(false);
    w.combat.cancel();
    // move behind the target, feet on its ground (collision-safe)
    const side = e.unaware ? -e.facing : (p.cx < e.cx ? -1 : 1);
    p.placeAt(e.cx + side * (e.box.w / 2 + 9), e.feetY);
    w.collision.depenetrate(p.box);
    p.facing = side > 0 ? -1 : 1;
    p.vel.set(0, 0);
    p.setMove('locked');
    p.lockFrames = ASSASSINATE_FRAMES;
    p.invuln = Math.max(p.invuln, ASSASSINATE_FRAMES + 10);
    e.bindTimer = Math.max(e.bindTimer, (ASSASSINATE_FRAMES + 4) / 60); // freeze target during the move
    this.assassination = { target: e, frame: 0, fromCeiling };
    w.fx.threadGhost(p.cx, p.cy - 10, e.cx, e.cy - 10, false, 0.3);
  }

  private stepAssassination(): void {
    const w = this.w, a = this.assassination!, e = a.target;
    a.frame++;
    if (a.frame % 4 === 0) w.fx.threadGhost(e.cx - 14, e.box.y + (a.frame % 12) * 3, e.cx + 14, e.box.y + 6 + (a.frame % 8) * 4, false, 0.2);
    if (a.frame === ASSASSINATE_HIT) {
      this.assassinations++;
      w.time.hitstop(10 * w.tuning.hitstopScale);
      w.camera.shake(3 * w.tuning.shakeScale, 12);
      w.fx.burst(e.cx, e.cy, 24, '#ff4fa8', 200, 0.5, 100, 2);
      w.fx.ring(e.cx, e.cy, 40, 0.35);
      if (e.def.assassinate === 'kill') {
        w.fx.text(e.cx, e.box.y - 8, '암살', '#ff8ac8');
        e.hp = 0;
        e.incapacitate();
      } else if (e.def.assassinate === 'damage') {
        const dmg = Math.round(90 * w.tuning.damageMultiplier);
        if (!e.def.infinite) e.hp -= dmg;
        w.fx.text(e.cx, e.box.y - 8, `기습 ${dmg}`, '#ffd0ea');
        e.stagger = 60;
        e.alert = 'combat';
        e.awareness = 1.5;
        if (e.hp <= 0 && !e.def.infinite) w.combatSys.defeat(e);
      }
    }
    if (a.frame >= ASSASSINATE_FRAMES) this.assassination = null;
  }

  // ------------------------------------------------------------ bind

  bindTarget(): Enemy | null {
    const w = this.w, p = w.player;
    const dir = w.combat.aimDir;
    let best: Enemy | null = null, bestScore = Infinity;
    for (const e of w.enemies) {
      if (e.down) continue;
      const dx = e.cx - p.cx, dy = e.cy - (p.cy - 8);
      const d = Math.hypot(dx, dy);
      if (d > 210) continue;
      const cos = (dx * dir.x + dy * dir.y) / (d || 1);
      if (cos < 0.75 && d > 30) continue;
      if (!lineOfSight(w.collision, { x: p.cx, y: p.cy - 8 }, { x: e.cx, y: e.cy })) continue;
      const score = d * (2 - cos);
      if (score < bestScore) { best = e; bestScore = score; }
    }
    return best;
  }

  bind(): boolean {
    const w = this.w, t = w.tuning, p = w.player;
    const e = this.bindTarget();
    if (!e) {
      const d = w.combat.aimDir;
      w.fx.threadGhost(p.cx, p.cy - 8, p.cx + d.x * 120, p.cy - 8 + d.y * 120, true, 0.15);
      return false;
    }
    if (!this.spend(t.bindCost)) return false;
    this.applyBind(e, t.bindDuration);
    this.bindLine = { target: e, frames: 14 };
    w.combat.scriptedClip = { clip: 'bind', frames: 14, total: 14, ik: { x: e.cx, y: e.cy } };
    return true;
  }

  applyBind(e: Enemy, duration: number): void {
    const w = this.w;
    const dur = duration * e.def.bindResist;
    e.bindTimer = Math.max(e.bindTimer, dur);
    e.attack = e.def.boss ? e.attack : null;
    e.vel.x = 0;
    if (e.def.bindResist < 1) w.fx.text(e.cx, e.box.y - 14, '저항', '#c0c0ff');
    w.fx.ring(e.cx, e.cy, 20, 0.25);
  }

  // ------------------------------------------------------------ traps

  placeTrap(): boolean {
    const w = this.w, p = w.player, t = w.tuning;
    const hit = raycast(w.collision, { x: p.cx, y: p.feetY - 4 }, { x: 0, y: 1 }, 90, { includeOneWay: true });
    if (!hit || hit.normal.y !== -1) { w.fx.text(p.cx, p.box.y - 6, '설치 불가', '#c0c0ff'); return false; }
    if (!this.spend(t.trapCost)) return false;
    if (this.traps.length >= MAX_TRAPS) this.traps.shift();
    this.traps.push({ id: TRAP_ID++, x: p.cx - 14, y: hit.point.y - 6, w: 28, h: 6, armed: true, age: 0 });
    w.fx.burst(p.cx, hit.point.y, 6, '#ff4fa8', 60, 0.25, 0, 1);
    return true;
  }

  private updateTraps(): void {
    const w = this.w;
    for (const tr of this.traps) {
      tr.age++;
      if (!tr.armed) continue;
      for (const e of w.enemies) {
        if (e.down || e.def.stationary) continue;
        const b = e.box;
        if (b.x < tr.x + tr.w && b.x + b.w > tr.x && b.y < tr.y + tr.h && b.y + b.h > tr.y) {
          tr.armed = false;
          this.applyBind(e, w.tuning.bindDuration * 1.2);
          e.trapped = true;
          w.fx.text(e.cx, e.box.y - 8, 'TRAP!', '#ffb3dc');
          break;
        }
      }
    }
    this.traps = this.traps.filter((tr) => tr.armed || tr.age < 0);
  }

  // ------------------------------------------------------------ sense / lure

  sense(): boolean {
    const w = this.w, p = w.player;
    if (!this.spend(w.tuning.detectCost)) return false;
    this.senseFrames = 40;
    w.fx.ring(p.cx, p.cy, 420, 0.6);
    for (const e of w.enemies) {
      if (e.down) continue;
      if (Math.hypot(e.cx - p.cx, e.cy - p.cy) < 420) e.revealed = 300;
    }
    return true;
  }

  useLure(l: Interactable): void {
    const w = this.w;
    if (this.lureCooldown > 0) return;
    this.lureCooldown = 60;
    const n = makeNoise(w, l.x, l.y - 20, 300);
    w.fx.ring(l.x, l.y - 24, 60, 0.5, '#ffe27a');
    w.fx.text(l.x, l.y - 40, n > 0 ? `♪ (${n})` : '♪', '#ffe27a');
  }
}
