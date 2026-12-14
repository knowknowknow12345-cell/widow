import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import type { AttackData } from './AttackData';
import type { Projectile } from './Projectile';
import type { Hurtbox } from './Hurtbox';
import { raycast } from '../physics/Raycast';
import { FIXED_DT } from '../core/GameTime';
import { alertNearby } from '../enemies/EnemyAI';

let PROJ_ID = 1;

export interface PlayerHitOptions {
  /** Attack can be parried (most melee + projectiles). */
  parryable?: boolean;
  /** Enemy that dealt the hit (stunned on parry). */
  attacker?: Enemy;
  projectile?: Projectile;
  knockbackX?: number;
  knockbackY?: number;
  /** Unblockable (gravity crush etc.) */
  unblockable?: boolean;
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
    if (!e.def.stationary) {
      if (a.pull) {
        const dx = p.cx - e.cx;
        e.vel.x = Math.sign(dx) * Math.min(Math.abs(dx) * 4.5, 420) * e.def.weight;
        e.vel.y = -140 * e.def.weight;
      } else {
        e.vel.x = a.knockback.x * dir * e.def.weight;
        e.vel.y = a.knockback.y * Math.min(1, e.def.weight * 1.4);
      }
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
    w.fx.burst(e.cx, e.cy, 8, '#ff4fa8', 160, 0.3, 300, 2);
    w.fx.cut(e.cx, e.cy - 4, dir > 0 ? -25 : 205, 22);
    if (!w.flags.infiniteMp) p.mp = Math.min(t.maxMp, p.mp + t.mpOnHit);
    if (e.hp <= 0 && !e.def.infinite) this.defeat(e);
  }

  defeat(e: Enemy): void {
    e.hp = 0;
    e.incapacitate();
    e.vel.y = -160;
    this.w.fx.burst(e.cx, e.cy, 20, '#ff4fa8', 220, 0.6, 300, 2);
    this.w.camera.shake(3 * this.w.tuning.shakeScale, 12);
  }

  /** Enemy/boss/hazard -> player. Returns 'hit' | 'guard' | 'parry' | 'ignored'. */
  hurtPlayer(amount: number, srcX: number, opt: PlayerHitOptions = {}): 'hit' | 'guard' | 'parry' | 'ignored' {
    const w = this.w, p = w.player, t = w.tuning, c = w.combat;
    if (p.dead || p.invuln > 0 || p.move === 'locked') return 'ignored';
    const facingSrc = Math.sign(srcX - p.cx) === p.facing || Math.abs(srcX - p.cx) < 6;
    if (!opt.unblockable && (c.state === 'guard' || c.state === 'parry') && facingSrc) {
      if ((c.isParryWindow() || c.state === 'parry') && opt.parryable !== false) {
        c.onParry();
        p.invuln = Math.max(p.invuln, 20);
        w.time.hitstop(9 * t.hitstopScale);
        w.camera.shake(2 * t.shakeScale, 8);
        w.fx.ring(p.cx + p.facing * 10, p.cy - 6, 26, 0.3, '#ffffff');
        w.fx.text(p.cx, p.box.y - 8, 'PARRY', '#ffe27a');
        if (!w.flags.infiniteMp) p.mp = Math.min(t.maxMp, p.mp + 10);
        if (opt.attacker) {
          const a = opt.attacker;
          a.attack = null;
          a.stagger = a.def.boss ? 70 : 90;
          a.vel.x = Math.sign(a.cx - p.cx) * 120 * a.def.weight;
        }
        if (opt.projectile) { // reflect
          const pr = opt.projectile;
          pr.team = 'player';
          pr.vx = -pr.vx * 1.3;
          pr.vy = -pr.vy * 1.3;
          pr.damage *= 2;
          pr.hit.clear();
          pr.life = 1.2;
        }
        return 'parry';
      }
      // normal guard: no damage, small push
      p.vel.x = -p.facing * 120;
      w.fx.burst(p.cx + p.facing * 8, p.cy - 6, 6, '#ffffff', 100, 0.2, 0, 1);
      w.fx.text(p.cx, p.box.y - 8, 'GUARD', '#c8c8ff');
      w.camera.shake(1 * t.shakeScale, 6);
      if (opt.projectile) opt.projectile.dead = true;
      return 'guard';
    }
    if (w.flags.god) {
      w.fx.text(p.cx, p.box.y - 8, `(${amount})`, '#888888');
      p.invuln = 20;
      return 'ignored';
    }
    p.hp -= amount;
    w.fx.text(p.cx, p.box.y - 8, `-${amount}`, '#ff6080');
    w.time.hitstop(5 * t.hitstopScale);
    w.camera.shake(3 * t.shakeScale, 12);
    w.thread.release(false);
    c.cancel();
    const dir = Math.sign(p.cx - srcX) || -p.facing;
    p.vel.x = dir * (opt.knockbackX ?? 160);
    p.vel.y = opt.knockbackY ?? -160;
    p.crouching = false;
    p.box.h = 54;
    if (w.collision.overlapsSolid(p.box)) w.collision.depenetrate(p.box);
    if (p.hp <= 0) {
      p.hp = 0;
      p.setMove('dead');
      p.deadFrames = 0;
      w.fx.burst(p.cx, p.cy, 30, '#ff4fa8', 200, 0.8, 200, 2);
    } else {
      p.setMove('hurt');
      p.hurtFrames = 18;
      p.invuln = t.invulnFrames;
    }
    return 'hit';
  }

  spawnNeedle(x: number, y: number, dx: number, dy: number, a: AttackData): void {
    const pr = a.projectile!;
    this.projectiles.push({
      id: PROJ_ID++, team: 'player', kind: 'needle', x, y, vx: dx * pr.speed, vy: dy * pr.speed,
      radius: pr.radius, damage: pr.damage, life: pr.life, hit: new Set(), dead: false, parryable: false,
    });
  }

  spawnEnemyProjectile(owner: Enemy, kind: Projectile['kind'], x: number, y: number, vx: number, vy: number, damage: number, radius = 3, life = 2.5): Projectile {
    const pr: Projectile = { id: PROJ_ID++, team: 'enemy', kind, x, y, vx, vy, radius, damage, life, hit: new Set(), dead: false, parryable: true, owner: owner.id };
    this.projectiles.push(pr);
    return pr;
  }

  updateProjectiles(): void {
    const w = this.w, dt = FIXED_DT;
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      pr.life -= dt;
      if (pr.life <= 0) { pr.dead = true; continue; }
      if (pr.kind === 'gravityOrb') pr.vy += 60 * dt;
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
            const fake = { ...NEEDLE_HIT, damage: pr.damage };
            this.hitEnemy(e, fake, Math.sign(pr.vx) || 1);
            if (pr.kind === 'needle') { pr.dead = true; break; }
          }
        }
      } else if (overlap(r, w.player.box) && !pr.hit.has(1)) {
        pr.hit.add(1);
        const owner = w.enemies.find((e) => e.id === pr.owner);
        const res = this.hurtPlayer(pr.damage, pr.x - pr.vx * 0.01, { parryable: pr.parryable, projectile: pr, attacker: undefined, knockbackX: 120, knockbackY: -120 });
        if (res === 'hit' || res === 'ignored') pr.dead = res === 'hit' || pr.dead;
        void owner;
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  clear(): void { this.projectiles = []; }
}

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

const NEEDLE_HIT: AttackData = {
  id: 'needleHit', weapon: 'needle', clip: 'needle', startup: 0, active: 1, recovery: 0, damage: 7, hitboxes: [],
  knockback: { x: 40, y: -30 }, hitstun: 12, hitstop: 2, shake: 0.5, speedMul: 1,
};
