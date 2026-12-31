import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from '../enemies/Enemy';
import { isMelee, type AttackData } from './AttackData';
import type { Projectile } from './Projectile';
import type { Hurtbox } from './Hurtbox';
import { lineOfSight, raycast } from '../physics/Raycast';
import { FIXED_DT } from '../core/GameTime';
import { alertNearby } from '../enemies/EnemyAI';
import { GRENADE } from '../enemies/PortAI';
import { hurtHumanoid, isSwordHit } from '../enemies/HumanoidBoss';
import { breakApart, isBlade, sever } from '../enemies/Sever';
import { fromBehind, type HitFlow } from './Carapace';
import { shieldStops } from '../enemies/AtRobots';
import { sz } from '../config/CharacterScale';
import { AFFINITY_MUL, AT_ABILITIES, type AttrId } from '../config/AtAbilities';

let PROJ_ID = 1;
let SHOT_ID = 1;
let BLAST_ID = 1;

/** The two blows with the melee weapon that push (사용자 요청): the third cut of the sword, the second thrust of the spear. */
const PUSHES: ReadonlySet<string> = new Set(['sword3', 'spear2']);
/** Made while walking on. */
const WALKING: ReadonlySet<string> = new Set(['swordWalk', 'spearWalk']);
/** Machines never give way to a blade; anyone else only to those two. Needles, bombs and shots push as ever. */
export const knocksBack = (a: AttackData, e: Enemy): boolean => !isSwordHit(a) || (PUSHES.has(a.id) && !e.def.robot && !e.def.turret && !e.def.atBoss);

/** Frames of the bomb blast visual (center flash, threads, ring) — about 10 frames. */
export const BLAST_FRAMES = 10;

/**
 * A bind bomb after it went off. It keeps its slot (Tuning.bindBombMax) while the blast plays
 * ('exploding') and while any enemy it bound is still bound ('binding'); then it is removed.
 */
export interface BombBlast {
  id: number;
  x: number; y: number;
  radius: number;
  frame: number;
  state: 'exploding' | 'binding';
  /** Enemies bound by this blast (its slot returns when all of them are free). */
  bound: number[];
  /** Enemies the blast reached (damage / bind once each). */
  hit: number[];
  /** Spawned this tick: frame 0 is shown before it advances. */
  fresh: boolean;
}

export interface PlayerHitOptions {
  /** Enemy that dealt the hit. */
  attacker?: Enemy;
  projectile?: Projectile;
  knockbackX?: number;
  knockbackY?: number;
  /** Where it touches her and which way it goes, where that is not simply "from srcX" ('all': no direction). */
  at?: { x: number; y: number };
  flow?: HitFlow;
}

/** Explosion of an enemy grenade (STAGE 02 명세 24): drawn for GRENADE_BLAST_FRAMES; the damage is dealt on its first tick. */
export interface EnemyBlast { id: number; x: number; y: number; radius: number; frame: number }
export const GRENADE_BLAST_FRAMES = 18;
/** Ticks the shell of 등딱지 stays bright after it took a blow. */
export const GUARD_LIT = 26;

/** Damage resolution between player, enemies and projectiles. */
export class CombatSystem {
  projectiles: Projectile[] = [];
  /** Bind bombs that went off (blast + bind phase). */
  blasts: BombBlast[] = [];
  /** Enemy grenades that went off. */
  enemyBlasts: EnemyBlast[] = [];
  /** Stats for tests / debug. */
  bombsExploded = 0;
  readonly playerHurtbox: Hurtbox;

  constructor(private w: GameWorld) {
    this.playerHurtbox = { id: 1, team: 'player', rect: w.player.box, active: true };
  }

  /** Player attack -> enemy. */
  hitEnemy(e: Enemy, a: AttackData, dir: number, damageOverride?: number): void {
    const w = this.w, t = w.tuning, p = w.player;
    if (e.down || e.caged) return;
    if (e.immune || (e.guard && isSwordHit(a) && !e.guard.accept(a, w))) { this.nullify(e, dir); return; }
    if (shieldStops(e, w, dir)) { this.block(e, dir); return; }
    const kin = a.attr ? e.def.affinity?.[a.attr] ?? 'normal' : 'normal', weak = kin === 'weak';
    if (kin === 'immune') { this.nullify(e, dir); return; }
    const shell = e.def.front !== undefined && dir !== e.facing && !e.bound, soft = e.def.soft && isMelee(a.weapon) ? e.def.soft : 1;
    const dmg = Math.max(1, Math.round((damageOverride ?? a.damage) * t.damageMultiplier * AFFINITY_MUL[kin] * (shell ? e.def.front! : soft)));
    if (shell) { e.blocked = 0; w.sounds.push('shellHit'); w.fx.burst(e.cx + e.facing * e.box.w * 0.5, e.cy - 8, 8, '#cfe0cf', 170, 0.25, 320, 2); }
    w.events.push({ type: 'hit', attackId: a.id, weapon: a.weapon, kind: a.kind, enemyId: e.id, enemyKind: e.spawn.kind, damage: dmg });
    if (e.def.humanoid) { hurtHumanoid(e, dmg); if (e.def.kind === 'furnace') w.sounds.push('furnaceHurt'); else w.sounds.push('victorHit'); }
    else if (!e.def.infinite) e.hp -= dmg;
    e.flash = 6;
    e.hitDir = dir;
    e.hitSway = 24;
    const boss = !!e.def.boss;
    // bosses have super armour except during their recovery window (stagger > 0)
    if (!e.def.armored && (!boss || e.stagger > 0 || e.vulnerable)) {
      e.hitstun = Math.max(e.hitstun, Math.round(a.hitstun * (e.def.elite ? 0.6 : 1)));
      e.cutInPassing = WALKING.has(a.id);
    }
    // bosses are not knocked around (no forced stagger, spec 11.5)
    if (!e.def.stationary && (!boss || e.vulnerable)) {
      if (knocksBack(a, e)) {
        e.vel.x = a.knockback.x * dir * e.def.weight;
        e.vel.y = a.knockback.y * Math.min(1, e.def.weight * 1.4);
        if (e.vel.y < 0) e.grounded = false;
      } else { // cut where it is
        e.vel.x = 0;
        if (e.def.flying) e.vel.y = 0;
      }
    }
    // getting hit makes anyone aware
    if (e.def.ai && e.alert !== 'combat') { e.alert = 'combat'; e.awareness = 1.5; e.aiTimer = 0; alertNearby(w, e); }
    e.lastSeen = { x: p.cx, y: p.cy };
    if (e.attack && !boss && !e.def.armored) e.attack = null; // interrupt
    // feedback
    w.time.hitstop(a.hitstop * t.hitstopScale);
    w.camera.shake(a.shake * t.shakeScale, 10);
    if (a.attr) this.attrHit(e, a.attr, weak);
    w.fx.text(e.cx, e.box.y - 4, weak ? `${dmg}!` : `${dmg}`, a.attr ? AT_ABILITIES[a.attr].colors[weak ? 2 : 3] : dmg >= 30 ? '#ffd0ea' : '#ffffff');
    w.fx.burst(e.cx, e.cy, 10, '#ff4fa8', 190, 0.3, 300, 2);
    w.fx.cut(e.cx, e.cy - 4, dir > 0 ? -25 : 205, 22);
    p.mp = Math.min(t.maxMp, p.mp + 2);
    if (e.hp <= 0 && !e.def.infinite) {
      this.defeat(e);
      if (isBlade(a)) sever(e, w, a, dir);
    }
  }

  /** A blow that carries an attribute: its own sparks; far more of them, a word and a sound where it is a weakness. */
  private attrHit(e: Enemy, attr: AttrId, weak: boolean): void {
    const w = this.w, c = AT_ABILITIES[attr].colors;
    w.fx.burst(e.cx, e.cy, weak ? 34 : 12, c[1], weak ? 300 : 190, weak ? 0.55 : 0.35, attr === 'flame' ? -120 : 300, 2);
    w.fx.burst(e.cx, e.cy, weak ? 16 : 5, c[2], weak ? 210 : 130, 0.4, attr === 'flame' ? -160 : 200, 1);
    if (!weak) return;
    w.fx.ring(e.cx, e.cy, 54, 0.3, c[2]);
    w.fx.text(e.cx, e.box.y - 18, 'WEAKNESS', c[2]);
    w.sounds.push('weakHit');
  }

  /** The blow does nothing: a sword against a boss's guard, or anything against one in a cutscene. */
  private nullify(e: Enemy, dir: number): void {
    const w = this.w, p = w.player;
    const x = dir > 0 ? Math.max(e.box.x + 4, Math.min(p.cx + 34, e.cx)) : Math.min(e.box.x + e.box.w - 4, Math.max(p.cx - 34, e.cx));
    const y = Math.max(e.box.y + 14, Math.min(p.cy - 6, e.feetY - 14));
    w.fx.ring(x, y, 20, 0.18, '#b48cff');
    w.fx.burst(x, y, 7, '#d9c8ff', 150, 0.18, 0, 1);
    w.sounds.push('guardClang');
  }

  /** An AT shield takes the blow: no damage, no reeling. */
  private block(e: Enemy, dir: number): void {
    const w = this.w, x = dir > 0 ? e.box.x - 8 : e.box.x + e.box.w + 8, y = Math.max(e.box.y + 16, Math.min(w.player.cy - 6, e.feetY - 20));
    e.blocked = 0;
    if (e.alert !== 'combat') { e.alert = 'combat'; e.awareness = 1.5; e.aiTimer = 0; }
    e.lastSeen = { x: w.player.cx, y: w.player.cy };
    w.time.hitstop(2 * w.tuning.hitstopScale);
    w.fx.ring(x, y, 26, 0.2, '#7fe8ff');
    w.fx.burst(x, y, 10, '#c8f6ff', 180, 0.22, 0, 1);
    w.sounds.push('shieldBlock');
  }

  /** `slain`: by her own hand (else a machine did it). */
  defeat(e: Enemy, slain = true): void {
    e.hp = 0;
    e.slain = slain;
    e.incapacitate();
    if (!e.def.atBoss && !e.def.humanoid) e.vel.y = -160; // these bosses do not hop: their defeat is played
    e.onDefeat?.();
    if (e.def.robot) { breakApart(e, this.w, e.hitDir || 1); this.w.sounds.push('robotBreak'); }
    this.w.fx.burst(e.cx, e.cy, 26, '#ff4fa8', 260, 0.6, 300, 2);
    this.w.camera.shake(3 * this.w.tuning.shakeScale, 12);
  }

  /**
   * Instant death (a bottomless gap whose tutorial was already passed). Ignores the hurt
   * invulnerability; the debug god / infinite-HP switches keep her alive (returns false).
   */
  killPlayer(): boolean {
    const w = this.w, p = w.player;
    if (p.dead) return true;
    if (w.flags.god || w.flags.infiniteHp) return false;
    w.thread.abort('hurt');
    w.combat.cancel();
    p.hp = 0;
    p.dashJump = false;
    p.setMove('dead');
    p.deadFrames = 0;
    return true;
  }

  /**
   * Out of air under water (STAGE 02 명세 29): straight off the HP. No knockback, no invulnerability before
   * or after it, so a hit taken earlier never holds it off.
   */
  drown(amount: number): void {
    const w = this.w, p = w.player;
    if (p.dead || w.flags.god) return;
    p.hp -= amount;
    if (w.flags.infiniteHp) p.hp = Math.max(p.hp, 1);
    w.fx.text(p.cx, p.box.y - 8, `-${amount}`, '#7fe0ea');
    w.camera.shake(1.5 * w.tuning.shakeScale, 8);
    w.sounds.push('drown');
    if (p.hp <= 0) this.killPlayer();
  }

  /** The shell on her back takes the blow: light and a sound, once per blow (a touch that goes on does not repeat it at once). */
  private guardBack(opt: PlayerHitOptions): void {
    const w = this.w, p = w.player;
    if (p.guardLit > GUARD_LIT - 14) { p.guardLit = GUARD_LIT; return; }
    p.guardLit = GUARD_LIT;
    const x = p.cx - p.facing * 20, y = opt.at ? Math.max(p.box.y + 8, Math.min(p.feetY - 8, opt.at.y)) : p.cy - 6;
    w.sounds.push('carapaceGuard');
    w.events.push({ type: 'guard' });
    w.fx.burst(x, y, 12, '#ff9ad0', 210, 0.28, 60, 2);
    w.fx.burst(x, y, 6, '#ffffff', 130, 0.18, 0, 1);
    w.fx.ring(x, y, 26, 0.2, '#ffc4e2');
  }

  /** Enemy/boss/hazard -> player. There is no guard or parry in this game. */
  hurtPlayer(amount: number, srcX: number, opt: PlayerHitOptions = {}): 'hit' | 'ignored' | 'guarded' {
    const w = this.w, p = w.player, t = w.tuning;
    if (p.dead || p.invulnerable || p.move === 'locked') return 'ignored';
    if (w.flags.god) {
      w.fx.text(p.cx, p.box.y - 8, `(${amount})`, '#888888');
      p.invuln = 20;
      return 'ignored';
    }
    // AT part CARAPACE: nothing at all of an ordinary blow from behind gets through
    if (w.parts.has('carapace') && fromBehind(p.box, p.facing, { srcX, body: opt.at ? undefined : opt.attacker?.box, at: opt.at, flow: opt.flow })) { this.guardBack(opt); return 'guarded'; }
    p.hp -= amount;
    p.hurtHeavy = amount >= w.tuning.heavyHurtDamage;
    if (w.flags.infiniteHp) p.hp = Math.max(p.hp, 1);
    w.fx.text(p.cx, p.box.y - 8, `-${amount}`, '#ff6080');
    w.time.hitstop(5 * t.hitstopScale);
    w.camera.shake(3 * t.shakeScale, 12);
    w.thread.abort('hurt');
    w.combat.cancel();
    const dir = Math.sign(p.cx - srcX) || -p.facing;
    // AT part IMPACT ABSORBER: a blow does not move her at all; everything else about being hit stays
    const still = w.parts.has('absorber');
    p.vel.x = still ? 0 : dir * (opt.knockbackX ?? 180);
    p.vel.y = still ? 0 : opt.knockbackY ?? -200;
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
  /** Live basic needles (basic, moving, air and dash shots share the limit). */
  get needlesLive(): number {
    return this.projectiles.filter((p) => !p.dead && p.group === 'needle').length;
  }

  /** Charged needle volleys still in the air (a volley counts once until all its needles are gone). */
  get needleVolleysLive(): number {
    return new Set(this.projectiles.filter((p) => !p.dead && p.group === 'needleCharge').map((p) => p.shot)).size;
  }

  /** Bombs holding a slot: flying, exploding or binding. */
  get bombsActive(): number {
    return this.projectiles.filter((p) => !p.dead && p.group === 'bomb').length + this.blasts.length;
  }

  /** Free shots for this attack's projectile under the live limits (0 = it may not fire). */
  shotsAvailable(a: AttackData): number {
    const pr = a.projectile, t = this.w.tuning;
    if (!pr) return Infinity;
    if (pr.kind === 'bind') return Math.max(0, t.bindBombMax - this.bombsActive);
    if (a.kind === 'charge') return this.needleVolleysLive < t.needleChargeMax ? (pr.count ?? 1) : 0;
    return Math.max(0, t.needleMax - this.needlesLive);
  }

  /** New volley id for spawnPlayerProjectile (shots fired together share it). */
  newShot(): number { return SHOT_ID++; }

  spawnPlayerProjectile(x: number, y: number, dx: number, dy: number, a: AttackData, shot = SHOT_ID++): Projectile {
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
      group: pr.kind === 'bind' ? 'bomb' : a.kind === 'charge' ? 'needleCharge' : 'needle', shot, source: a.id,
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
      if (e.down || e.caged) continue;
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
    const used = kind === 'lava' ? this.pool.pop() : undefined;
    if (used) { // a shot that has been: its hits, its curve and everything else of it are new
      used.hit.clear();
      Object.assign(used, { id: PROJ_ID++, x, y, vx, vy, radius, damage, life, dead: false, owner: owner.id, gravity: undefined });
      this.projectiles.push(used);
      return used;
    }
    const pr: Projectile = { id: PROJ_ID++, team: 'enemy', kind, x, y, vx, vy, radius, damage, life, hit: new Set(), dead: false, owner: owner.id };
    this.projectiles.push(pr);
    return pr;
  }

  /** A shot that belongs to nobody (a thing of the stage), or whose owner is noted later. */
  enemyShot(kind: Projectile['kind'], x: number, y: number, vx: number, vy: number, damage: number, radius: number, life: number): Projectile {
    const pr: Projectile = { id: PROJ_ID++, team: 'enemy', kind, x, y, vx, vy, radius, damage, life, hit: new Set(), dead: false };
    this.projectiles.push(pr);
    return pr;
  }

  /** Shots of the furnace boss that are over: used again instead of made anew (명세 27). */
  readonly pool: Projectile[] = [];

  /** Takes every shot of one kind out of the air. */
  clearKind(kind: Projectile['kind']): void {
    for (const p of this.projectiles) if (p.kind === kind) this.keep(p);
    this.projectiles = this.projectiles.filter((p) => p.kind !== kind);
  }
  private keep(p: Projectile): void { if (p.kind === 'lava' && this.pool.length < 96) this.pool.push(p); }

  /** Grenade of a harbour soldier: a parabola, a short fuse once it lies on the floor, then the blast. */
  throwGrenade(owner: Enemy, x: number, y: number, vx: number, vy: number, damage: number): Projectile {
    const pr = this.spawnEnemyProjectile(owner, 'grenade', x, y, vx, vy, damage, 4, 5);
    pr.gravity = GRENADE.gravity;
    // where it will come down (shown to the player): the same flight, ahead of time
    const ghost: Projectile = { ...pr, hit: new Set() };
    for (let i = 0; i < 180 && ghost.fuse === undefined; i++) this.flyGrenade(ghost);
    if (ghost.fuse !== undefined) pr.mark = { x: ghost.x, y: ghost.y };
    return pr;
  }

  /** One tick of a grenade's flight: off walls and ceilings it bounces, on a floor it stays and arms. */
  private flyGrenade(pr: Projectile): void {
    const dt = FIXED_DT;
    pr.vy = Math.min(700, pr.vy + (pr.gravity ?? 0) * dt);
    const dx = pr.vx * dt, dy = pr.vy * dt, len = Math.hypot(dx, dy);
    const hit = len > 0 ? raycast(this.w.collision, { x: pr.x, y: pr.y }, { x: dx, y: dy }, len) : null;
    if (!hit) { pr.x += dx; pr.y += dy; return; }
    pr.x = hit.point.x + hit.normal.x * 2; pr.y = hit.point.y + hit.normal.y * 2;
    if (hit.normal.y < -0.5) { pr.vx = pr.vy = 0; pr.fuse = GRENADE.fuse; } else if (hit.normal.y > 0.5) pr.vy = Math.abs(pr.vy) * 0.3;
    else pr.vx *= -0.35;
  }

  private updateGrenade(pr: Projectile): void {
    const w = this.w;
    if (pr.fuse === undefined) {
      this.flyGrenade(pr);
      if (pr.fuse !== undefined) { pr.mark = undefined; w.sounds.push('bombLand'); w.fx.dust(pr.x, pr.y + 2, 1, 2); }
      return;
    }
    if (!raycast(w.collision, { x: pr.x, y: pr.y }, { x: 0, y: 1 }, 8)) { pr.fuse = undefined; return; } // what it lay on moved away
    if (--pr.fuse > 0) return;
    pr.dead = true;
    const r = GRENADE.radius, p = w.player, b = p.box;
    this.enemyBlasts.push({ id: BLAST_ID++, x: pr.x, y: pr.y - 4, radius: r, frame: 0 });
    w.sounds.push('bombBlast');
    w.camera.shake(3 * w.tuning.shakeScale, 14);
    w.fx.burst(pr.x, pr.y - 4, 22, '#ffb04a', 230, 0.45, 260, 2);
    w.fx.burst(pr.x, pr.y - 4, 12, '#5a5f6c', 90, 0.8, -30, 3);
    const c = { x: pr.x, y: pr.y - 4 };
    const near = { x: Math.max(b.x, Math.min(c.x, b.x + b.w)), y: Math.max(b.y, Math.min(c.y, b.y + b.h)) };
    if (Math.hypot(near.x - c.x, near.y - c.y) > r) return;
    if (!lineOfSight(w.collision, c, { x: p.cx, y: p.cy }) && !lineOfSight(w.collision, c, near)) return;
    this.hurtPlayer(pr.damage, c.x, { projectile: pr, flow: 'all', knockbackX: 220, knockbackY: -240 });
  }

  /**
   * Deflector: a common shot whose path of this tick crosses a live sword hit area is gone (basic slashes,
   * combo, dash slash, both spins). Only the hit area, only while it is live; grenades and the energy shots
   * of machines are not common shots.
   */
  private deflect(pr: Projectile, dx: number, dy: number): boolean {
    const w = this.w;
    if (!w.parts.has('deflector') || !DEFLECTABLE.has(pr.kind)) return false;
    const c = w.combat, p = w.player, spin = w.thread.spinHitbox.rects.length > 0;
    const sword = c.state === 'attack' && c.attack?.weapon === 'sword' && c.hitbox.rects.length > 0;
    if (!spin && !sword) return false;
    const round = spin || !!c.attack?.spin, r = w.tuning.spinRadius + pr.radius;
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
    for (let i = 0; i <= n; i++) {
      const x = pr.x + (dx * i) / n, y = pr.y + (dy * i) / n;
      const cut = round ? Math.hypot(x - p.cx, y - p.cy) <= r
        : c.hitbox.rects.some((b) => x > b.x - pr.radius && x < b.x + b.w + pr.radius && y > b.y - pr.radius && y < b.y + b.h + pr.radius);
      if (!cut) continue;
      pr.dead = true;
      w.sounds.push('deflect');
      w.fx.burst(x, y, 7, '#ff8cc6', 170, 0.22, 60, 1);
      w.fx.burst(x, y, 3, '#ffffff', 90, 0.12, 0, 1);
      return true;
    }
    return false;
  }

  updateProjectiles(): void {
    const w = this.w, dt = FIXED_DT;
    const water = w.gimmicks.water;
    this.enemyBlasts = this.enemyBlasts.filter((b) => ++b.frame < GRENADE_BLAST_FRAMES);
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      if (pr.kind === 'grenade') {
        pr.life -= dt;
        if (pr.life <= 0) pr.dead = true; else this.updateGrenade(pr);
        continue;
      }
      // shots lose their force in water within a moment (STAGE 02: diving is cover)
      if ((pr.kind === 'bullet' || pr.kind === 'pellet') && water.bodies.length && water.inWater(pr.x, pr.y)) {
        if (pr.life > 0.2) { pr.life = 0.2; water.bubbles(pr.x, pr.y, 3); }
        pr.vx *= 0.9; pr.vy *= 0.9;
      }
      pr.life -= dt;
      if (pr.life <= 0) {
        if (pr.group === 'bomb') this.explode(pr, pr.x, pr.y); // longest flight time reached
        else pr.dead = true;
        continue;
      }
      if (pr.kind === 'orb') pr.vy += 60 * dt;
      if (pr.gravity) pr.vy += pr.gravity * dt;
      const dx = pr.vx * dt, dy = pr.vy * dt;
      const len = Math.hypot(dx, dy);
      if (pr.team === 'enemy' && this.deflect(pr, dx, dy)) continue;
      const hit = len > 0 ? raycast(w.collision, { x: pr.x, y: pr.y }, { x: dx, y: dy }, len) : null;
      if (hit) {
        if (pr.group === 'bomb') {
          // floor / wall / ceiling: the blast centre sits just off the surface (so it sees past it)
          this.explode(pr, hit.point.x + hit.normal.x * 3, hit.point.y + hit.normal.y * 3);
          continue;
        }
        if (pr.kind === 'needle' && !pr.bounced && !hit.solid.dynamic && w.parts.has('ricochet')) {
          // the same needle goes on, mirrored at the face it hit
          const n = hit.normal, d = 2 * (pr.vx * n.x + pr.vy * n.y);
          pr.vx -= d * n.x; pr.vy -= d * n.y;
          pr.x = hit.point.x + n.x; pr.y = hit.point.y + n.y;
          pr.bounced = true;
          w.sounds.push('ricochet');
          w.fx.burst(pr.x, pr.y, 5, '#ffd0ea', 120, 0.16, 0, 1);
          continue;
        }
        pr.x = hit.point.x; pr.y = hit.point.y; pr.dead = true;
        if (pr.kind === 'acid') w.gimmicks.bio.splash(pr.x, pr.y, hit.normal, pr.damage);
        else if (pr.kind === 'lava') { // sparks where it lands, and gone
          w.fx.burst(pr.x, pr.y, 5, '#ff9a3c', 130, 0.3, 420, 2);
          if (pr.gravity) w.sounds.push('lavaDrop');
        } else w.fx.burst(pr.x, pr.y, 4, pr.team === 'player' ? '#ff4fa8' : '#b49bff', 80, 0.2, 100, 1);
        continue;
      }
      pr.x += dx; pr.y += dy;
      const r = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
      if (pr.team === 'player') {
        for (const e of w.enemies) {
          if (e.down || e.caged || pr.hit.has(e.id)) continue;
          if (overlap(r, e.box)) {
            pr.hit.add(e.id);
            if (pr.group === 'bomb') {
              // direct hit: only the blast deals damage / binds (no double hit on this enemy)
              this.explode(pr, pr.x, pr.y);
              break;
            } else {
              const fake = { ...NEEDLE_HIT, damage: pr.damage, id: pr.source ?? NEEDLE_HIT.id };
              this.hitEnemy(e, fake, Math.sign(pr.vx) || 1);
            }
            pr.dead = true;
            break;
          }
        }
      } else if (overlap(r, w.player.box) && !pr.hit.has(1)) {
        const res = this.hurtPlayer(pr.damage, pr.x - pr.vx * 0.01, { projectile: pr, at: { x: pr.x, y: pr.y }, flow: { x: pr.vx, y: pr.vy }, knockbackX: 140, knockbackY: -140 });
        if (res !== 'ignored') { pr.hit.add(1); pr.dead = true; }
      }
    }
    if (this.projectiles.some((p) => p.dead)) { for (const p of this.projectiles) if (p.dead) this.keep(p); this.projectiles = this.projectiles.filter((p) => !p.dead); }
    this.updateBlasts();
  }

  /**
   * Bind bomb goes off at (x, y), once. Every enemy whose box touches the circle (and is in sight of
   * the centre) takes the blast damage and the bind, once each. Bosses / special enemies follow
   * their bind resistance (ThreadSkills.applyBind); a bind never stacks (max of the timers).
   */
  explode(pr: Projectile, x: number, y: number): BombBlast | null {
    const w = this.w, t = w.tuning;
    if (pr.dead) return null;
    pr.dead = true;
    pr.x = x; pr.y = y;
    const radius = sz(t.bombExplosionRadius);
    const blast: BombBlast = { id: BLAST_ID++, x, y, radius, frame: 0, state: 'exploding', bound: [], hit: [], fresh: true };
    this.blasts.push(blast);
    this.bombsExploded++;
    for (const e of w.enemies) {
      if (e.down || blast.hit.includes(e.id)) continue;
      const qx = Math.max(e.box.x, Math.min(x, e.box.x + e.box.w));
      const qy = Math.max(e.box.y, Math.min(y, e.box.y + e.box.h));
      if (Math.hypot(qx - x, qy - y) > radius) continue;
      if (!lineOfSight(w.collision, { x, y }, { x: e.cx, y: e.cy }) && !lineOfSight(w.collision, { x, y }, { x: qx, y: qy })) continue;
      blast.hit.push(e.id);
      if (t.bombDamage > 0) this.hitEnemy(e, BOMB_HIT, Math.sign(e.cx - x) || 1, t.bombDamage);
      if (!e.down && w.skills.applyBind(e, pr.bind ?? t.bindDuration)) blast.bound.push(e.id);
    }
    if (blast.bound.length && w.combat.state !== 'attack') w.combat.playScripted('bindHold', 24); // hold pose while the threads tighten
    // leftover thread scraps drifting out and fading (the blast itself is drawn from `blasts`)
    for (let i = 0; i < 14; i++) {
      const a = w.fx.rand() * Math.PI * 2, sp = 40 + w.fx.rand() * 90;
      const life = 0.35 + w.fx.rand() * 0.35;
      w.fx.particles.push({ x: x + Math.cos(a) * radius * 0.3, y: y + Math.sin(a) * radius * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
        life, maxLife: life, color: i % 3 === 0 ? '#ffffff' : '#ff8cc6', size: 1, gravity: 60 });
    }
    w.time.hitstop(2 * t.hitstopScale);
    w.camera.shake(2 * t.shakeScale, 8);
    return blast;
  }

  /** Blast visual for BLAST_FRAMES, then 'binding' while an enemy it bound is still bound; then the slot frees. */
  private updateBlasts(): void {
    const w = this.w;
    for (const b of this.blasts) {
      if (b.fresh) { b.fresh = false; continue; }
      b.frame++;
      if (b.state === 'exploding' && b.frame >= BLAST_FRAMES) b.state = 'binding';
    }
    const stillBound = (b: BombBlast) => b.bound.some((id) => { const e = w.enemies.find((en) => en.id === id); return !!e && !e.down && e.bound; });
    this.blasts = this.blasts.filter((b) => b.state === 'exploding' || stillBound(b));
  }

  clear(): void { this.projectiles = []; this.blasts = []; this.enemyBlasts = []; }
}

const overlap = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Shots a blade can cut out of the air. */
const DEFLECTABLE: ReadonlySet<Projectile['kind']> = new Set(['bullet', 'pellet', 'orb', 'atShot'] as const);

const BOMB_HIT: AttackData = {
  id: 'bombBlast', weapon: 'bind', kind: 'ground', clip: 'bind', startup: 0, active: 1, recovery: 0, damage: 0, hitboxes: [],
  knockback: { x: 0, y: 0 }, hitstun: 10, hitstop: 2, shake: 1, speedMul: 1, cancelFrom: 0,
};

export const NEEDLE_HIT: AttackData = {
  id: 'needleHit', weapon: 'needle', kind: 'ground', clip: 'needle', startup: 0, active: 1, recovery: 0, damage: 4, hitboxes: [],
  knockback: { x: 50, y: -30 }, hitstun: 12, hitstop: 1, shake: 0.4, speedMul: 1, cancelFrom: 0,
};
