import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import type { AttackData } from './AttackData';
import type { Projectile } from './Projectile';
import type { Hurtbox } from './Hurtbox';
import { lineOfSight, raycast } from '../physics/Raycast';
import { FIXED_DT } from '../core/GameTime';
import { alertNearby } from '../enemies/EnemyAI';

let PROJ_ID = 1;

export interface PlayerHitOptions {
  /** Enemy that dealt the hit. */
  attacker?: Enemy;
  projectile?: Projectile;
  knockbackX?: number;
  knockbackY?: number;
}

/** Damage resolution between player, enemies and projectiles. */
export class CombatSystem {
  projectiles: Projectile[] = [];
  readonly playerHurtbox: Hurtbox;

  constructor(private w: GameWorld) {
    this.playerHurtbox = { id: 1, team: 'player', rect: w.player.box, active: true };
  }

  /** Player attack -> enemy. */
  hitEnemy(e: Enemy, a: AttackData, dir: number, damageOverride?: number): void {
    const w = this.w, t = w.tuning, p = w.player;
    if (e.down) return;
    const dmg = Math.round((damageOverride ?? a.damage) * t.damageMultiplier);
    if (!e.def.infinite) e.hp -= dmg;
    e.flash = 6;
    const boss = !!e.def.boss;
    // bosses have super armour except during their recovery window (stagger > 0)
    if (!boss || e.stagger > 0 || e.vulnerable) e.hitstun = Math.max(e.hitstun, Math.round(a.hitstun * (e.def.elite ? 0.6 : 1)));
    // bosses are not knocked around (no forced stagger, spec 11.5)
    if (!e.def.stationary && (!boss || e.vulnerable)) {
      e.vel.x = a.knockback.x * dir * e.def.weight;
      e.vel.y = a.knockback.y * Math.min(1, e.def.weight * 1.4);
      if (e.vel.y < 0) e.grounded = false;
    }
    // getting hit makes anyone aware
    if (e.def.ai && e.alert !== 'combat') { e.alert = 'combat'; e.awareness = 1.5; e.aiTimer = 0; alertNearby(w, e); }
    e.lastSeen = { x: p.cx, y: p.cy };
    if (e.attack && !boss) e.attack = null; // interrupt
    // feedback
    w.time.hitstop(a.hitstop * t.hitstopScale);
    w.camera.shake(a.shake * t.shakeScale, 10);
    w.fx.text(e.cx, e.box.y - 4, e.def.infinite ? `${dmg}` : `${dmg}`, dmg >= 30 ? '#ffd0ea' : '#ffffff');
    w.fx.burst(e.cx, e.cy, 10, '#ff4fa8', 190, 0.3, 300, 2);
    w.fx.cut(e.cx, e.cy - 4, dir > 0 ? -25 : 205, 22);
    p.mp = Math.min(t.maxMp, p.mp + 2);
    if (e.hp <= 0 && !e.def.infinite) this.defeat(e);
  }

  defeat(e: Enemy): void {
    e.hp = 0;
    e.incapacitate();
    e.vel.y = -160;
    this.w.fx.burst(e.cx, e.cy, 26, '#ff4fa8', 260, 0.6, 300, 2);
    this.w.camera.shake(3 * this.w.tuning.shakeScale, 12);
  }

  /** Enemy/boss/hazard -> player. There is no guard or parry in this game. */
  hurtPlayer(amount: number, srcX: number, opt: PlayerHitOptions = {}): 'hit' | 'ignored' {
    const w = this.w, p = w.player, t = w.tuning;
    if (p.dead || p.invulnerable || p.move === 'locked') return 'ignored';
    if (w.flags.god) {
      w.fx.text(p.cx, p.box.y - 8, `(${amount})`, '#888888');
      p.invuln = 20;
      return 'ignored';
    }
    p.hp -= amount;
    p.hurtHeavy = amount >= w.tuning.heavyHurtDamage;
    if (w.flags.infiniteHp) p.hp = Math.max(p.hp, 1);
    w.fx.text(p.cx, p.box.y - 8, `-${amount}`, '#ff6080');
    w.time.hitstop(5 * t.hitstopScale);
    w.camera.shake(3 * t.shakeScale, 12);
    w.thread.abort('hurt');
    w.combat.cancel();
    const dir = Math.sign(p.cx - srcX) || -p.facing;
    p.vel.x = dir * (opt.knockbackX ?? 180);
    p.vel.y = opt.knockbackY ?? -200;
    p.dashJump = false;
    if (p.crouching) w.movement.standUp();
    if (w.collision.overlapsSolid(p.box)) w.collision.depenetrate(p.box);
    if (p.hp <= 0) {
      p.hp = 0;
      p.setMove('dead');
      p.deadFrames = 0;
      w.fx.burst(p.cx, p.cy, 30, '#ff4fa8', 200, 0.8, 200, 2);
    } else {
      p.setMove('hurt');
      p.hurtFrames = 16;
      p.invuln = Math.round(t.invulnTime * 60);
    }
    void opt.attacker;
    return 'hit';
  }

  /**
   * Needle or bind bomb fired by the player. Needles fly straight along (dx, dy); the bind bomb
   * (`projectile.arc`) is thrown forward-up at bindBombAngle with bindBombSpeed and falls under
   * bindBombGravity (a parabola); only the horizontal sign of dx is used for it.
   */
  spawnPlayerProjectile(x: number, y: number, dx: number, dy: number, a: AttackData): Projectile {
    const pr = a.projectile!, t = this.w.tuning;
    let vx = dx * pr.speed, vy = dy * pr.speed, gravity: number | undefined;
    if (pr.arc) {
      const ang = (t.bindBombAngle * Math.PI) / 180;
      vx = (Math.sign(dx) || 1) * t.bindBombSpeed * Math.cos(ang);
      vy = -t.bindBombSpeed * Math.sin(ang);
      gravity = t.bindBombGravity;
    }
    const out: Projectile = {
      id: PROJ_ID++, team: 'player', kind: pr.kind, x, y, vx, vy, gravity,
      radius: pr.radius, damage: pr.damage, life: pr.life, hit: new Set(), dead: false,
      bind: pr.kind === 'bind' ? t.bindDuration : undefined,
    };
    this.projectiles.push(out);
    return out;
  }

  /** Bind charge: every visible enemy within the radius. Returns how many were bound. */
  areaBind(x: number, y: number, radius: number): number {
    const w = this.w;
    let n = 0;
    w.fx.ring(x, y, radius, 0.35);
    for (const e of w.enemies) {
      if (e.down) continue;
      const qx = Math.max(e.box.x, Math.min(x, e.box.x + e.box.w));
      const qy = Math.max(e.box.y, Math.min(y, e.box.y + e.box.h));
      if (Math.hypot(qx - x, qy - y) > radius) continue;
      if (!lineOfSight(w.collision, { x, y }, { x: e.cx, y: e.cy })) continue;
      if (w.skills.applyBind(e, w.tuning.bindDuration)) {
        n++;
        w.fx.threadGhost(x, y, e.cx, e.cy, false, 0.4);
      }
    }
    return n;
  }

  spawnEnemyProjectile(owner: Enemy, kind: Projectile['kind'], x: number, y: number, vx: number, vy: number, damage: number, radius = 3, life = 2.5): Projectile {
    const pr: Projectile = { id: PROJ_ID++, team: 'enemy', kind, x, y, vx, vy, radius, damage, life, hit: new Set(), dead: false, owner: owner.id };
    this.projectiles.push(pr);
    return pr;
  }

  updateProjectiles(): void {
    const w = this.w, dt = FIXED_DT;
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      pr.life -= dt;
      if (pr.life <= 0) { pr.dead = true; continue; }
      if (pr.kind === 'orb') pr.vy += 60 * dt;
      if (pr.gravity) pr.vy += pr.gravity * dt;
      const dx = pr.vx * dt, dy = pr.vy * dt;
      const len = Math.hypot(dx, dy);
      const hit = len > 0 ? raycast(w.collision, { x: pr.x, y: pr.y }, { x: dx, y: dy }, len) : null;
      if (hit) {
        pr.x = hit.point.x; pr.y = hit.point.y; pr.dead = true;
        w.fx.burst(pr.x, pr.y, 4, pr.team === 'player' ? '#ff4fa8' : '#b49bff', 80, 0.2, 100, 1);
        continue;
      }
      pr.x += dx; pr.y += dy;
      const r = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
      if (pr.team === 'player') {
        for (const e of w.enemies) {
          if (e.down || pr.hit.has(e.id)) continue;
          if (overlap(r, e.box)) {
            pr.hit.add(e.id);
            if (pr.kind === 'bind') {
              if (w.skills.applyBind(e, pr.bind ?? w.tuning.bindDuration)) {
                w.fx.threadGhost(w.player.cx, w.player.cy - 8, e.cx, e.cy, false, 0.35);
                if (w.combat.state !== 'attack') w.combat.playScripted('bindHold', 24); // hold pose while the thread tightens
              }
              w.time.hitstop(2 * w.tuning.hitstopScale);
            } else {
              const fake = { ...NEEDLE_HIT, damage: pr.damage };
              this.hitEnemy(e, fake, Math.sign(pr.vx) || 1);
            }
            pr.dead = true;
            break;
          }
        }
      } else if (overlap(r, w.player.box) && !pr.hit.has(1)) {
        const res = this.hurtPlayer(pr.damage, pr.x - pr.vx * 0.01, { projectile: pr, knockbackX: 140, knockbackY: -140 });
        if (res === 'hit') { pr.hit.add(1); pr.dead = true; }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  clear(): void { this.projectiles = []; }
}

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const NEEDLE_HIT: AttackData = {
  id: 'needleHit', weapon: 'needle', kind: 'ground', clip: 'needle', startup: 0, active: 1, recovery: 0, damage: 7, hitboxes: [],
  knockback: { x: 50, y: -30 }, hitstun: 12, hitstop: 1, shake: 0.4, speedMul: 1, cancelFrom: 0,
};
