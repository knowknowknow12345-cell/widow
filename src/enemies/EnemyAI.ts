import { es } from '../config/CharacterScale';
import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { lineOfSight } from '../physics/Raycast';
import { approach } from '../math/Vector2';
import type { Enemy, EnemyAttackState } from './Enemy';
import { updateBoss, bossHitRects } from './BossAI';
import { updateTurret } from './TurretAI';
import { atBossHitRects, updateAtBoss } from './AtBossAI';
import { updatePort } from './PortAI';
import { robotHitRects, updateRobot } from './AtRobots';
import { failureHitRects, updateFailure } from './Failures';
import { furnaceHitRects, updateFurnace } from './FurnaceAI';
import { updateVictor, victorHitRects } from './VictorAI';

/** Enemy attack table: frames + damage + hitbox (relative to centre, x mirrored by facing). */
export const ENEMY_ATTACKS: Record<string, { windup: number; active: number; recovery: number; damage: number; box?: { x: number; y: number; w: number; h: number } }> = {
  meleeSwing: { windup: 22, active: 6, recovery: 26, damage: 12, box: { x: es(2), y: es(-26), w: es(32), h: es(34) } },
  eliteSwing: { windup: 18, active: 6, recovery: 14, damage: 15, box: { x: es(2), y: es(-32), w: es(38), h: es(44) } },
  eliteDash: { windup: 30, active: 18, recovery: 34, damage: 18, box: { x: es(-4), y: es(-28), w: es(34), h: es(50) } },
  shoot: { windup: 30, active: 1, recovery: 34, damage: 8 },
  // 4th raid guards: long, readable wind-ups and low damage (오프닝 전면 개편 21)
  guardSwing: { windup: 34, active: 6, recovery: 30, damage: 6, box: { x: es(2), y: es(-26), w: es(30), h: es(34) } },
  guardEliteSwing: { windup: 26, active: 6, recovery: 22, damage: 9, box: { x: es(2), y: es(-30), w: es(34), h: es(40) } },
  guardShoot: { windup: 46, active: 1, recovery: 40, damage: 5 },
  // STAGE 02 harbour soldier with a baton (명세 25)
  portBaton: { windup: 30, active: 6, recovery: 28, damage: 16, box: { x: es(2), y: es(-26), w: es(32), h: es(34) } },
  dive: { windup: 26, active: 32, recovery: 30, damage: 10, box: { x: es(-10), y: es(-9), w: es(20), h: es(18) } },
};

const SIGHT_RATE = 1.7; // awareness per second at full visibility
const DECAY = 0.22;

function startAttack(e: Enemy, id: string, dir: number, extra: Partial<EnemyAttackState> = {}): void {
  const a = ENEMY_ATTACKS[id];
  e.attack = { id, frame: 0, windup: a.windup, active: a.active, recovery: a.recovery, hitDone: new Set(), dir, ...extra };
}

/** Visibility multiplier from the player's stance. */
export function stealthFactor(w: GameWorld, e: Enemy): number {
  const p = w.player;
  let f = 1;
  if (p.sneaking) f *= 0.4;
  if (p.crouching) f *= 0.5;
  if (p.move === 'ceilingCling' || p.move === 'ceilingMove' || p.move === 'ceilingDash') f *= p.feetY < e.box.y + 4 ? 0.25 : 0.6;
  return f;
}

/** Vision test: range, cone and line of sight. */
export function canSee(w: GameWorld, e: Enemy): boolean {
  const p = w.player;
  if (p.dead) return false;
  const eye = { x: e.cx, y: e.box.y + 10 };
  const target = { x: p.cx, y: p.box.y + 12 };
  const dx = target.x - eye.x, dy = target.y - eye.y;
  const d = Math.hypot(dx, dy);
  if (d > e.def.sightRange) return false;
  const half = (e.def.sightAngle * Math.PI) / 180;
  const ang = Math.atan2(dy, dx * e.facing); // relative to facing
  if (Math.abs(ang) > half) return false;
  return lineOfSight(w.collision, eye, target);
}

export function alertNearby(w: GameWorld, src: Enemy): void {
  for (const o of w.enemies) {
    if (o === src || o.down || !o.def.ai || o.def.boss) continue;
    if (o.alert === 'combat' || o.alert === 'alert') continue;
    if (Math.hypot(o.cx - src.cx, o.cy - src.cy) > 220) continue;
    if (!lineOfSight(w.collision, { x: src.cx, y: src.cy - 10 }, { x: o.cx, y: o.cy - 10 })) continue;
    o.alert = 'alert';
    o.alertTimer = 20;
    o.awareness = 1;
    o.interest = { x: w.player.cx, y: w.player.cy };
    o.lastSeen = { ...o.interest };
  }
}

/** Makes a noise: unaware enemies in range become suspicious and investigate. */
export function makeNoise(w: GameWorld, x: number, y: number, radius: number): number {
  let n = 0;
  for (const e of w.enemies) {
    if (e.down || !e.def.ai || e.def.boss) continue;
    if (Math.hypot(e.cx - x, e.cy - y) > radius) continue;
    if (e.alert === 'combat' || e.alert === 'alert') continue;
    e.alert = 'suspicious';
    e.awareness = Math.max(e.awareness, 0.5);
    e.interest = { x, y };
    e.aiTimer = 0;
    n++;
  }
  return n;
}

export function perceive(e: Enemy, w: GameWorld): void {
  const p = w.player, dt = FIXED_DT;
  e.canSeePlayer = canSee(w, e);
  if (e.canSeePlayer) {
    const d = Math.hypot(p.cx - e.cx, p.cy - e.cy);
    const dist = 1.6 * (1 - d / e.def.sightRange) + 0.35;
    const rate = SIGHT_RATE * dist * stealthFactor(w, e) * (e.alert === 'searching' ? 2.5 : 1);
    e.awareness += rate * dt;
    e.lastSeen = { x: p.cx, y: p.cy };
  } else {
    // hearing: running / landing close by
    const d = Math.hypot(p.cx - e.cx, p.cy - e.cy);
    const loud = !p.sneaking && !p.crouching && (Math.abs(p.vel.x) > 120 || p.landFrames === 7) && p.grounded;
    if (loud && d < 80) {
      e.awareness += 0.9 * dt;
      e.interest = { x: p.cx, y: p.cy };
    } else if (e.alert === 'calm' || e.alert === 'suspicious') {
      e.awareness = Math.max(0, e.awareness - DECAY * dt);
    }
  }
}

export function stateMachine(e: Enemy, w: GameWorld): void {
  const p = w.player;
  switch (e.alert) {
    case 'calm':
      if (e.awareness > 0.35) { e.alert = 'suspicious'; e.interest = e.lastSeen ?? e.interest ?? { x: p.cx, y: p.cy }; e.aiTimer = 0; }
      break;
    case 'suspicious':
      if (e.awareness >= 1) { e.alert = 'alert'; e.alertTimer = 24; }
      else if (e.awareness <= 0 && e.aiTimer > 120) { e.alert = 'calm'; e.interest = null; }
      break;
    case 'alert':
      if (--e.alertTimer <= 0) { e.alert = 'combat'; e.aiTimer = 0; alertNearby(w, e); }
      break;
    case 'combat':
      if (e.canSeePlayer) e.aiTimer = 0;
      else if (e.aiTimer > 180) { e.alert = 'searching'; e.interest = e.lastSeen; e.aiTimer = 0; }
      if (p.dead) { e.alert = 'searching'; e.aiTimer = 0; }
      break;
    case 'searching':
      if (e.canSeePlayer && e.awareness >= 1) { e.alert = 'combat'; e.aiTimer = 0; }
      else if (e.aiTimer > 330) { e.alert = 'suspicious'; e.awareness = 0.3; e.aiTimer = 0; }
      break;
    default: break;
  }
  if (e.alert === 'combat' || e.alert === 'searching') e.awareness = Math.min(e.awareness, 1.5);
  if (e.awareness > 1.5) e.awareness = 1.5;
}

/** Walk toward x at speed (ground enemies). Returns true when arrived. */
export function walkTo(e: Enemy, x: number, speed: number, w: GameWorld): boolean {
  const dx = x - e.cx;
  if (Math.abs(dx) < 6) { e.vel.x = approach(e.vel.x, 0, 1200 * FIXED_DT); return true; }
  const dir = dx > 0 ? 1 : -1;
  e.facing = dir;
  // don't walk off ledges, nor into spikes
  const probe = { x: dir > 0 ? e.box.x + e.box.w + 2 : e.box.x - 4, y: e.box.y + e.box.h + 2, w: 2, h: 20 };
  const groundAhead = w.collision.query(probe).length > 0;
  const wallAhead = !!w.collision.touching(e.box, dir > 0 ? 'right' : 'left');
  if (!groundAhead || wallAhead || w.gimmicks.spikes.at({ x: dir > 0 ? probe.x : probe.x - 6, y: probe.y - 24, w: 8, h: 44 })) { e.vel.x = 0; return true; }
  e.vel.x = approach(e.vel.x, dir * speed, 1200 * FIXED_DT);
  return false;
}

function processAttack(e: Enemy, w: GameWorld): void {
  const a = e.attack!;
  const def = ENEMY_ATTACKS[a.id];
  a.frame++;
  const activeStart = a.windup, activeEnd = a.windup + a.active;
  if ((a.id === 'shoot' || a.id === 'guardShoot') && a.frame === activeStart) {
    const p = w.player;
    const sx = e.cx + e.facing * 14, sy = e.box.y + 17;
    const dx = p.cx - sx, dy = p.cy - 8 - sy, l = Math.hypot(dx, dy) || 1;
    w.combatSys.spawnEnemyProjectile(e, 'bullet', sx, sy, (dx / l) * 290, (dy / l) * 290, e.shotDamage(def.damage));
  }
  if (a.id === 'eliteDash' && a.frame >= activeStart && a.frame < activeEnd) e.vel.x = a.dir * 380;
  if (a.id === 'dive') {
    if (a.frame < activeStart) { e.vel.x = 0; e.vel.y = -20; }
    else if (a.frame < activeEnd) { e.vel.x = (a.tx ?? 0) * 300; e.vel.y = (a.ty ?? 0) * 300; }
    else { e.vel.x *= 0.9; e.vel.y = -70; }
  } else if (a.frame < activeStart || a.id !== 'eliteDash') {
    if (e.grounded) e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT);
  }
  if (a.frame >= activeStart && a.frame < activeEnd && def.box && !a.hitDone.has(1)) {
    for (const r of enemyHitRects(e, w)) {
      const pb = w.player.box;
      if (r.x < pb.x + pb.w && r.x + r.w > pb.x && r.y < pb.y + pb.h && r.y + r.h > pb.y) {
        a.hitDone.add(1);
        w.combatSys.hurtPlayer(e.damage(def.damage), e.cx, { attacker: e, knockbackX: 180, knockbackY: -150 });
        break;
      }
    }
  }
  if (a.frame >= activeEnd + a.recovery) {
    e.attack = null;
    e.cooldown = e.def.attackCooldown ?? (e.def.elite ? 35 : e.def.kind === 'ranged' ? 70 : e.def.flying ? 60 : 50);
  }
}

/** Main AI tick for non-boss enemies. */
export function updateEnemyAI(e: Enemy, w: GameWorld): void {
  if (e.def.atBoss) { updateAtBoss(e, w); return; }
  if (e.def.kind === 'victorCross') { updateVictor(e, w); return; }
  if (e.def.kind === 'furnace') { updateFurnace(e, w); return; }
  if (e.def.turret) { updateTurret(e, w); return; }
  if (e.def.failure) { updateFailure(e, w); return; }
  if (e.def.robot) { updateRobot(e, w); return; }
  if (e.def.port && e.def.port !== 'melee') { updatePort(e, w); return; }
  if (e.def.boss) { updateBoss(e, w); return; }
  e.aiTimer++;
  perceive(e, w);
  stateMachine(e, w);
  if (e.attack) { processAttack(e, w); return; }
  const p = w.player;
  const dx = p.cx - e.cx;
  const dist = Math.abs(dx);
  const speed = e.def.speed;

  if (e.def.flying) { flyerAI(e, w); return; }

  switch (e.alert) {
    case 'calm': {
      if (e.spawn.patrol) {
        const [a, b] = e.spawn.patrol;
        const target = e.patrolDir > 0 ? b : a;
        if (e.aiTimer % 400 > 340) e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT); // pause & look
        else if (walkTo(e, target, speed * 0.55, w)) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
      } else {
        e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT);
        if (e.aiTimer % 300 === 0 && e.def.kind !== 'ranged' && !e.def.guard) e.facing = e.facing > 0 ? -1 : 1;
      }
      break;
    }
    case 'suspicious':
    case 'searching': {
      const t = e.interest ?? e.lastSeen;
      const arrived = t ? walkTo(e, t.x, speed * (e.alert === 'searching' ? 0.8 : 0.45), w) : true;
      if (arrived && e.aiTimer % 60 === 0) e.facing = e.facing > 0 ? -1 : 1; // look around
      break;
    }
    case 'alert':
      e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT);
      e.facing = dx > 0 ? 1 : -1;
      break;
    case 'combat': {
      e.facing = dx > 0 ? 1 : -1;
      const dy = Math.abs(p.cy - e.cy);
      if (e.def.kind === 'ranged' || e.def.ranged) {
        if (dist < 110) walkTo(e, e.cx - Math.sign(dx) * 40, speed, w);
        else if (dist > 230) walkTo(e, p.cx, speed, w);
        else e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT);
        if (e.cooldown <= 0 && e.canSeePlayer && dist < 300) startAttack(e, e.def.shot ?? 'shoot', e.facing);
      } else {
        const reach = e.def.elite ? 40 : 30;
        if (dist > reach) walkTo(e, p.cx, speed * (e.def.elite ? 1.1 : 1), w);
        else e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT);
        if (e.cooldown <= 0 && dy < 50) {
          if (e.def.elite && dist > 70 && dist < 200 && e.canSeePlayer) startAttack(e, 'eliteDash', e.facing);
          else if (dist <= reach + 6) startAttack(e, e.def.swing ?? (e.def.elite ? 'eliteSwing' : 'meleeSwing'), e.facing);
        }
      }
      break;
    }
    default: break;
  }
}

function flyerAI(e: Enemy, w: GameWorld): void {
  const p = w.player, dt = FIXED_DT;
  const t = e.aiTimer * dt;
  if (e.alert === 'combat') {
    const tx = p.cx + Math.sin(t * 1.3) * 50, ty = p.box.y - 50 + Math.sin(t * 2.1) * 10;
    e.vel.x = approach(e.vel.x, Math.max(-1, Math.min(1, (tx - e.cx) / 60)) * e.def.speed, 500 * dt);
    e.vel.y = approach(e.vel.y, Math.max(-1, Math.min(1, (ty - e.cy) / 60)) * e.def.speed, 500 * dt);
    e.facing = p.cx > e.cx ? 1 : -1;
    if (e.cooldown <= 0 && Math.hypot(p.cx - e.cx, p.cy - e.cy) < 150 && e.canSeePlayer) {
      const dx = p.cx - e.cx, dy = p.cy - e.cy, l = Math.hypot(dx, dy) || 1;
      startAttack(e, 'dive', e.facing, { tx: dx / l, ty: dy / l });
    }
  } else {
    const hx = e.spawn.x + Math.sin(t * 0.8) * 40, hy = e.spawn.y - 40 + Math.sin(t * 1.7) * 8;
    e.vel.x = (hx - e.cx) * 2;
    e.vel.y = (hy - e.cy) * 2;
    if (Math.abs(e.vel.x) > 5) e.facing = e.vel.x > 0 ? 1 : -1;
    if (e.alert === 'suspicious' && e.interest) e.facing = e.interest.x > e.cx ? 1 : -1;
  }
}

/** World-space hitboxes of an enemy's currently active attack (debug + damage). */
export function enemyHitRects(e: Enemy, w: GameWorld): { x: number; y: number; w: number; h: number }[] {
  if (e.def.atBoss) return atBossHitRects(e);
  if (e.def.kind === 'victorCross') return victorHitRects(e);
  if (e.def.kind === 'furnace') return furnaceHitRects(e);
  if (e.def.boss) return bossHitRects(e, w);
  if (e.def.failure) return failureHitRects(e);
  if (e.def.robot) return robotHitRects(e);
  const a = e.attack;
  if (!a) return [];
  const def = ENEMY_ATTACKS[a.id];
  if (!def?.box || a.frame < a.windup || a.frame >= a.windup + a.active) return [];
  const b = def.box;
  const x = def === ENEMY_ATTACKS.dive || def === ENEMY_ATTACKS.eliteDash ? e.cx + (a.dir > 0 ? b.x : -b.x - b.w) : a.dir > 0 ? e.cx + b.x : e.cx - b.x - b.w;
  return [{ x, y: e.cy + b.y, w: b.w, h: b.h }];
}

/** Vision cone for debug drawing. */
export function visionCone(e: Enemy): { x: number; y: number; range: number; dir: number; half: number } {
  return { x: e.cx, y: e.box.y + 10, range: e.def.sightRange, dir: e.facing > 0 ? 0 : Math.PI, half: (e.def.sightAngle * Math.PI) / 180 };
}
