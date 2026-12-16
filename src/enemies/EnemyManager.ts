import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { approach } from '../math/Vector2';
import { overlaps } from '../physics/Collision';
import { Enemy } from './Enemy';
import { updateEnemyAI } from './EnemyAI';

/** Owns enemy instances: physics, status timers, contact damage and AI dispatch. */
export class EnemyManager {
  readonly list: Enemy[];

  constructor(private w: GameWorld) {
    this.list = w.stage.enemies.map((s) => new Enemy(s));
  }

  reset(onlyBoss = false): void {
    for (const e of this.list) if (!onlyBoss || e.def.boss) e.reset(this.w.tuning.enemySizeScale);
  }

  /** @param aiStop debug: enemies keep physics and hit reactions but make no decisions. */
  update(aiStop = false): void {
    const w = this.w, dt = FIXED_DT;
    for (const e of this.list) {
      if (e.flash > 0) e.flash--;
      if (e.hitSway > 0) e.hitSway--;
      if (e.hitstun > 0) e.hitstun--;
      if (e.stagger > 0) e.stagger--;
      if (e.cooldown > 0) e.cooldown--;
      if (e.bindImmune > 0 && e.bindTimer <= 0) e.bindImmune = Math.max(0, e.bindImmune - dt);
      if (e.bindTimer > 0) {
        e.bindTimer = Math.max(0, e.bindTimer - dt);
      }
      if (e.down) {
        e.downTimer++;
        this.physics(e, true);
        continue;
      }
      if (e.def.ai && e.canAct && !aiStop) updateEnemyAI(e, w);
      else if (!e.canAct) e.floating = false;
      if (e.bound) {
        e.vel.x = 0;
        if (e.def.flying) e.vel.y = 0;
      }
      this.physics(e, true);
      // contact damage
      if (e.def.contactDamage > 0 && e.canAct && !aiStop && overlaps(e.box, w.player.box)) {
        w.combatSys.hurtPlayer(e.def.contactDamage, e.cx, { attacker: e });
      }
    }
  }

  private physics(e: Enemy, gravity: boolean): void {
    const w = this.w, dt = FIXED_DT;
    if (e.def.stationary) {
      e.vel.set(0, 0);
      return;
    }
    const flyingActive = (e.def.flying || e.floating) && !e.down;
    if (gravity && !flyingActive) {
      e.vel.y = Math.min(e.vel.y + w.tuning.gravity * dt, 600);
    } else if (flyingActive && e.hitstun > 0) {
      e.vel.x *= 0.9; e.vel.y *= 0.9;
    }
    if (e.grounded && (e.hitstun > 0 || e.down || e.bound)) e.vel.x = approach(e.vel.x, 0, 900 * dt);
    const rx = w.collision.moveX(e.box, e.vel.x * dt);
    if (rx.hit) e.vel.x = 0;
    const ry = w.collision.moveY(e.box, e.vel.y * dt);
    if (ry.hit) e.vel.y = 0;
    e.grounded = !!w.collision.touching(e.box, 'down');
    if (e.box.y > w.stage.killY) { // fell into a pit
      e.incapacitate();
      e.vel.set(0, 0);
      e.box.y = w.stage.killY;
    }
  }
}
