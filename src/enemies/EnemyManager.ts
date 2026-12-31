import type { GameWorld } from '../core/GameWorld';
import { GRAVITY_FIELD } from '../config/AtAbilities';
import { FIXED_DT } from '../core/GameTime';
import { approach } from '../math/Vector2';
import { overlaps } from '../physics/Collision';
import { Enemy } from './Enemy';
import { updateEnemyAI } from './EnemyAI';
import { updateSevered } from './Sever';

/** Owns enemy instances: physics, status timers, contact damage and AI dispatch. */
export class EnemyManager {
  /** Enemies taking part in the world (AI, hits, drawing). */
  readonly list: Enemy[];
  /**
   * Combat-zone enemies waiting for their zone (STAGE 01 명세 20), by group. They are out of `list`
   * until the zone locks, so nothing else (targeting, hits, drawing) sees them.
   */
  private readonly reserve = new Map<string, Enemy[]>();

  constructor(private w: GameWorld) {
    this.list = [];
    for (const s of w.stage.enemies) {
      const e = new Enemy(s);
      if (s.group) {
        const g = this.reserve.get(s.group) ?? [];
        g.push(e);
        this.reserve.set(s.group, g);
      } else this.list.push(e);
    }
  }

  /** Brings a combat-zone group into the fight (already aware of the player). */
  activateGroup(group: string): Enemy[] {
    const g = this.reserve.get(group) ?? [];
    this.reserve.delete(group);
    for (const e of g) {
      e.reset(this.w.tuning.enemySizeScale);
      e.alert = 'combat';
      e.awareness = 1.5;
      e.cooldown = 45;
      this.list.push(e);
    }
    return g;
  }

  /** Brings one waiting combat-zone enemy into the fight as a ceiling-hatch drop: aware of the player,
   * but `dropping` (no AI, no attacks, no contact) until GimmickSystem lands it. False if it is not waiting. */
  activateOne(e: Enemy): boolean {
    const g = this.reserve.get(e.spawn.group ?? '');
    const i = g ? g.indexOf(e) : -1;
    if (!g || i < 0) return false;
    g.splice(i, 1);
    if (!g.length) this.reserve.delete(e.spawn.group!);
    e.reset(this.w.tuning.enemySizeScale);
    e.alert = 'combat';
    e.awareness = 1.5;
    e.cooldown = 45;
    e.dropping = true;
    this.list.push(e);
    return true;
  }

  /** Active members of a group (empty while it waits). */
  groupMembers(group: string): Enemy[] { return this.list.filter((e) => e.spawn.group === group); }

  /** Sends a group back to waiting, fully reset (death inside a locked zone, 명세 21). */
  deactivateGroup(group: string): void {
    const back = this.groupMembers(group);
    if (!back.length) return;
    for (const e of back) { e.reset(this.w.tuning.enemySizeScale); this.list.splice(this.list.indexOf(e), 1); }
    this.reserve.set(group, [...(this.reserve.get(group) ?? []), ...back]);
  }

  /** A zone cleared earlier (save): its enemies never come back. */
  dropGroup(group: string): void {
    this.reserve.delete(group);
    for (const e of this.groupMembers(group)) this.list.splice(this.list.indexOf(e), 1);
  }

  /** Soldiers that guarded the way to a checkpoint she has reached are gone (`EnemySpawn.until`). */
  dropPassed(checkpoints: ReadonlySet<string>): void {
    for (let i = this.list.length - 1; i >= 0; i--) if (checkpoints.has(this.list[i].spawn.until ?? '')) this.list.splice(i, 1);
  }

  /** Waiting group (tests). */
  reserved(group: string): Enemy[] { return this.reserve.get(group) ?? []; }

  reset(onlyBoss = false): void {
    for (const e of this.list) if (!onlyBoss || e.def.boss) e.reset(this.w.tuning.enemySizeScale);
  }

  /** @param aiStop debug: enemies keep physics and hit reactions but make no decisions. */
  update(aiStop = false): void {
    const w = this.w, dt = FIXED_DT, far = w.stage.sleepFar ?? 0;
    for (const e of this.list) {
      if (e.flash > 0) e.flash--;
      if (e.hitSway > 0) e.hitSway--;
      if (e.hitstun > 0) e.hitstun--;
      if (e.stagger > 0) e.stagger--;
      if (e.cooldown > 0) e.cooldown--;
      if (e.slowed > 0) e.slowed--;
      if (!e.down) e.guard?.update(w);
      if (e.bindImmune > 0 && e.bindTimer <= 0) e.bindImmune = Math.max(0, e.bindImmune - dt);
      if (e.bindTimer > 0) {
        e.bindTimer = Math.max(0, e.bindTimer - dt);
      }
      if (e.down) {
        if (!e.looted) w.drops.defeated(e);
        e.downTimer++;
        if (e.severed) updateSevered(e.severed, w);
        this.physics(e, true);
        continue;
      }
      if (e.caged && e.spawn.cell) { this.physics(e, true); continue; } // waits behind its door
      e.asleep = far > 0 && e.alert === 'calm' && !e.dropping && Math.max(Math.abs(e.cx - w.player.cx), Math.abs(e.cy - w.player.cy)) > far;
      if (e.asleep) { e.vel.set(0, 0); continue; }
      if (e.dropping) { this.physics(e, true); continue; } // falling in / getting ready (GimmickSystem)
      if (e.pull || e.heavy > 0) this.weighed(e);
      if (e.def.ai && e.canAct && !aiStop) updateEnemyAI(e, w);
      else if (!e.canAct) e.floating = false;
      if (e.bound) {
        e.vel.x = 0;
        if (e.def.flying) e.vel.y = 0;
      }
      this.physics(e, true);
      // contact damage
      if (e.landGrace && !overlaps(e.box, w.player.box)) e.landGrace = false;
      if (e.def.contactDamage > 0 && e.hurtsToTouch && !e.noContact && !e.landGrace && !aiStop && overlaps(e.box, w.player.box)) {
        w.combatSys.hurtPlayer(e.contactDamage(), e.cx, { attacker: e, ...e.contactKnock });
      }
    }
  }

  /** A flyer in the gravity field: down to the floor, a while on it, up again. With no floor it only drops a little. */
  private weighed(e: Enemy): void {
    const w = this.w, G = GRAVITY_FIELD, u = e.pull;
    if (u) {
      u.t += FIXED_DT;
      e.vel.x = 0;
      e.vel.y = u.floor ? G.pull : 280 * Math.max(0, 1 - u.t / 0.4);
      if (e.grounded && u.t > 0.02) {
        e.pull = null;
        e.heavy = Math.round(G.grounded * 60);
        w.fx.dust(e.cx, e.feetY, 0, 8);
        w.fx.burst(e.cx, e.feetY - 4, 8, '#a978ff', 130, 0.3, 200, 1);
        w.sounds.push('robotFall');
      } else if (u.t > (u.floor ? G.airMax : 0.4)) { e.pull = null; e.cooldown = Math.max(e.cooldown, 30); }
    } else if (--e.heavy <= 0) { e.vel.y = -120; e.grounded = false; e.cooldown = Math.max(e.cooldown, 30); }
    else if (e.grounded && e.hitstun <= 0) e.vel.x = 0;
  }

  private physics(e: Enemy, gravity: boolean): void {
    const w = this.w, dt = FIXED_DT;
    if (e.def.stationary) {
      e.vel.set(0, 0);
      return;
    }
    const flyingActive = (e.def.flying || e.floating) && !e.down && e.heavy <= 0;
    if (gravity && !flyingActive && !e.grounded && w.gimmicks.water.bodies.length && w.gimmicks.water.inWater(e.cx, e.cy)) { // slow under water
      e.vel.x *= 0.94;
      e.vel.y = approach(e.vel.y, 110, 900 * dt);
    } else if (gravity && !flyingActive) {
      e.vel.y = Math.min(e.vel.y + w.tuning.gravity * dt, 600);
    } else if (flyingActive && e.hitstun > 0) {
      e.vel.x *= 0.9; e.vel.y *= 0.9;
    }
    if (e.grounded && (e.hitstun > 0 || e.down || e.bound)) e.vel.x = approach(e.vel.x, 0, 900 * dt);
    const rx = w.collision.moveX(e.box, e.vel.x * dt * (e.slowed > 0 && e.hitstun <= 0 && !e.down ? e.slowTo : 1));
    if (rx.hit) e.vel.x = 0;
    const ry = w.collision.moveY(e.box, e.vel.y * dt, e.dropThrough);
    if (ry.hit) e.vel.y = 0;
    e.grounded = !!w.collision.touching(e.box, 'down');
    if (e.box.y > w.stage.killY) { // fell into a pit
      e.incapacitate();
      e.vel.set(0, 0);
      e.box.y = w.stage.killY;
    }
  }
}
