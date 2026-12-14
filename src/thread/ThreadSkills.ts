import type { InputState } from '../core/Actions';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import type { Interactable } from '../stages/StageData';
import { lineOfSight } from '../physics/Raycast';
import { makeNoise } from '../enemies/EnemyAI';

const ASSASSINATE_FRAMES = 32;
const ASSASSINATE_HIT = 16;
/** A boss cannot be bound again for this long after a bind ends (never permanently disabled). */
export const BOSS_BIND_IMMUNITY = 4;

/**
 * Stealth and binding helpers.
 * - Assassination and the lure use the TEST-ONLY key F (the final control is not decided).
 * - Binding is applied by the "실 구속" weapon (combat), through applyBind().
 */
export class ThreadSkills {
  /** Enemy that F would assassinate right now (for the on-screen prompt). */
  assassinTarget: Enemy | null = null;
  nearLure: Interactable | null = null;
  assassination: { target: Enemy; frame: number; fromCeiling: boolean } | null = null;
  lureCooldown = 0;
  /** stats for tests */
  assassinations = 0;

  constructor(private w: GameWorld) {}

  reset(): void {
    this.assassination = null;
    this.assassinTarget = null;
  }

  update(input: InputState): void {
    const w = this.w, p = w.player;
    if (this.lureCooldown > 0) this.lureCooldown--;
    if (this.assassination) { this.stepAssassination(); return; }
    if (p.dead || p.move === 'hurt') { this.assassinTarget = null; return; }

    this.assassinTarget = this.findAssassinTarget();
    this.nearLure = w.stage.interactables.find((i) => Math.abs(i.x - p.cx) < 28 && Math.abs(i.y - p.feetY) < 40) ?? null;

    if (input.pressed('testAssassinate')) {
      if (this.assassinTarget) this.startAssassination(this.assassinTarget);
      else if (this.nearLure) this.useLure(this.nearLure);
      else {
        const boss = w.enemies.find((e) => e.def.boss && !e.down && Math.abs(e.cx - p.cx) < 60);
        if (boss) w.fx.text(p.cx, p.box.y - 10, '보스에게 암살 불가', '#c0c0ff');
      }
    }
  }

  // ------------------------------------------------------------ assassination

  findAssassinTarget(): Enemy | null {
    const w = this.w, p = w.player;
    if (p.dead || p.move === 'locked' || w.thread.active) return null;
    const ceiling = (p.move === 'ceilingCling' || p.move === 'ceilingMove');
    let best: Enemy | null = null;
    let bestD = Infinity;
    for (const e of w.enemies) {
      if (e.down || e.def.assassinate === 'none') continue;
      if (!(e.unaware || e.bound)) continue;
      const dx = Math.abs(e.cx - p.cx);
      let ok: boolean;
      if (ceiling) ok = dx < 44 && e.cy > p.cy && e.box.y - p.feetY < 200 && lineOfSight(w.collision, { x: p.cx, y: p.feetY }, { x: e.cx, y: e.box.y + 4 });
      else ok = dx < 46 && Math.abs(e.feetY - p.feetY) < 40;
      if (ok && dx < bestD) { best = e; bestD = dx; }
    }
    return best;
  }

  startAssassination(e: Enemy): void {
    const w = this.w, p = w.player;
    const fromCeiling = (p.move === 'ceilingCling' || p.move === 'ceilingMove');
    w.thread.abort('state');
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

  /**
   * Bind an enemy for `duration` seconds scaled by its resistance. Elites and
   * the boss resist; the boss gets an immunity window afterwards so it can
   * never be kept bound forever. Returns false when the bind had no effect.
   */
  applyBind(e: Enemy, duration: number): boolean {
    const w = this.w;
    if (e.down) return false;
    if (e.bindImmune > 0) {
      w.fx.text(e.cx, e.box.y - 14, '구속 면역', '#c0c0ff');
      return false;
    }
    const dur = duration * e.def.bindResist;
    if (dur <= 0) return false;
    e.bindTimer = Math.max(e.bindTimer, dur);
    if (e.def.boss) e.bindImmune = dur + BOSS_BIND_IMMUNITY;
    if (!e.def.boss) e.attack = null;
    e.vel.x = 0;
    if (e.def.bindResist < 1) w.fx.text(e.cx, e.box.y - 14, '저항', '#c0c0ff');
    w.fx.ring(e.cx, e.cy, 20, 0.25);
    return true;
  }

  // ------------------------------------------------------------ lure

  useLure(l: Interactable): void {
    const w = this.w;
    if (this.lureCooldown > 0) return;
    this.lureCooldown = 60;
    const n = makeNoise(w, l.x, l.y - 20, 300);
    w.fx.ring(l.x, l.y - 24, 60, 0.5, '#ffe27a');
    w.fx.text(l.x, l.y - 40, n > 0 ? `♪ (${n})` : '♪', '#ffe27a');
  }
}
