import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { approach } from '../math/Vector2';
import { lineOfSight } from '../physics/Raycast';
import type { Enemy } from './Enemy';
import { perceive, stateMachine, walkTo } from './EnemyAI';
import { onScreen } from './PortAI';

/**
 * AT-armed machines (STAGE 03 명세 9): a drone that shoots, a shield bearer, a rebuilt compactor and a
 * turret for walls and ceilings. They depend on nothing of STAGE 03, so any stage can place them. All
 * follow the same order: a pose and a glow that announce the blow, the blow, then a clear opening.
 * Nothing starts an attack from off the screen. Logic only: rendering/RobotPeople draws the state.
 */

/** Ticks (60 Hz), px, px/s. Damage is multiplied by the spawn like that of every other enemy. */
export const AT_SHOT = { speed: 285, damage: 30, radius: 4, life: 2.2 } as const;
export const DRONE = { range: 330, windup: 42, lock: 14, recovery: 46, keep: 165, near: 105, retreat: 40, leash: 330, above: 20 } as const;
export const SHIELD = { up: 0.1, down: 0.25, turn: 42, range: 58, windup: 34, active: 6, recovery: 44, damage: 30, box: { x: 10, y: -28, w: 52, h: 42 } } as const;
export const PRESS = { range: 86, windup: 52, active: 6, recovery: 82, damage: 15, box: { x: 22, y: -30, w: 70, h: 84 } } as const;
export const GUN = { range: 340, windup: 50, lock: 16, recovery: 22, turn: 0.055, arc: 1.4, barrel: 21 } as const;

/** Where an AT shot leaves the machine. */
export function robotMuzzle(e: Enemy): { x: number; y: number } {
  if (e.def.robot === 'turret') return { x: e.cx + Math.cos(e.aim) * GUN.barrel, y: e.cy + Math.sin(e.aim) * GUN.barrel };
  return { x: e.cx + e.facing * 17, y: e.cy + 8 };
}
/** Direction away from what a turret is bolted to (radians). */
export function mountAngle(e: Enemy): number {
  const m = e.spawn.mount;
  return m === 'ceiling' ? Math.PI / 2 : m === 'left' ? 0 : m === 'right' ? Math.PI : -Math.PI / 2;
}
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** An AT shield stops this blow: it is up, and the blow comes from ahead of the bearer and not from over his head. */
export function shieldStops(e: Enemy, w: GameWorld, dir: number): boolean {
  if (e.def.robot !== 'shield' || e.shield < 1 || e.bound || e.hitstun > 0) return false;
  return dir !== e.facing && w.player.feetY > e.box.y + 12;
}

export function robotHitRects(e: Enemy): { x: number; y: number; w: number; h: number }[] {
  const a = e.attack, b = e.def.robot === 'shield' ? SHIELD.box : e.def.robot === 'crusher' ? PRESS.box : null;
  if (!a || !b || a.frame < a.windup || a.frame >= a.windup + a.active) return [];
  return [{ x: a.dir > 0 ? e.cx + b.x : e.cx - b.x - b.w, y: e.cy + b.y, w: b.w, h: b.h }];
}

function begin(e: Enemy, w: GameWorld, id: string, n: { windup: number; active?: number; recovery: number }, sound: string): void {
  e.attack = { id, frame: 0, windup: n.windup, active: n.active ?? 1, recovery: n.recovery, hitDone: new Set(), dir: e.facing, tx: w.player.cx, ty: w.player.cy };
  w.sounds.push(sound);
}
function finish(e: Enemy): void { e.attack = null; e.cooldown = e.def.attackCooldown ?? 60; }

function shoot(e: Enemy, w: GameWorld, ang: number): void {
  const m = robotMuzzle(e);
  w.combatSys.spawnEnemyProjectile(e, 'atShot', m.x, m.y, Math.cos(ang) * AT_SHOT.speed, Math.sin(ang) * AT_SHOT.speed, e.shotDamage(AT_SHOT.damage), AT_SHOT.radius, AT_SHOT.life);
  w.sounds.push('atShot');
}

/** Body blows: once per swing, over exactly the drawn area. */
function strike(e: Enemy, w: GameWorld, damage: number, knock: number): void {
  const a = e.attack!, b = w.player.box;
  if (a.hitDone.has(1)) return;
  for (const r of robotHitRects(e)) if (r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y) {
    a.hitDone.add(1);
    w.combatSys.hurtPlayer(e.damage(damage), e.cx, { attacker: e, knockbackX: knock, knockbackY: -170 });
  }
}

export function updateRobot(e: Enemy, w: GameWorld): void {
  e.aiTimer++;
  if (e.blocked < 99) e.blocked++;
  if (e.def.robot === 'turret') { turret(e, w); return; }
  const was = e.alert;
  perceive(e, w);
  stateMachine(e, w);
  if (e.alert === 'alert' && was !== 'alert') w.sounds.push('robotSpot');
  if (e.def.robot === 'flyer') drone(e, w); else if (e.def.robot === 'shield') bearer(e, w); else compactor(e, w);
}

function drone(e: Enemy, w: GameWorld): void {
  const p = w.player, dt = FIXED_DT, a = e.attack, t = e.aiTimer * dt;
  const steer = (vx: number, vy: number, rate = 520) => { e.vel.x = approach(e.vel.x, vx, rate * dt); e.vel.y = approach(e.vel.y, vy, rate * dt); };
  if (a) {
    a.frame++;
    if (a.frame < a.windup) { // it stands in the air, the emitter fills, the aim follows her and then stays
      steer(0, 0);
      if (a.frame < a.windup - DRONE.lock) { a.tx = p.cx; a.ty = p.cy; e.facing = p.cx >= e.cx ? 1 : -1; if (p.dead) e.attack = null; }
    } else if (a.frame === a.windup) {
      const m = robotMuzzle(e), ang = Math.atan2(a.ty! - m.y, a.tx! - m.x);
      e.aim = ang;
      shoot(e, w, ang);
      e.vel.x = -Math.cos(ang) * 70; e.vel.y = -Math.sin(ang) * 40;
    } else steer(0, 26, 260); // spent: it sags where it is
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (e.alert !== 'combat' && e.alert !== 'alert') {
    if (e.behind > 0 && e.aiTimer % 4 === 0) e.behind--;
    const [x0, x1] = e.spawn.patrol ?? [e.spawn.x - 34, e.spawn.x + 34], mid = (x0 + x1) / 2, half = (x1 - x0) / 2;
    const hx = mid + Math.sin((t * 46) / Math.max(20, half)) * half, hy = e.spawn.y - 40 - e.box.h / 2 + Math.sin(t * 1.9) * 6;
    steer(Math.max(-1, Math.min(1, (hx - e.cx) / 30)) * e.def.speed * 0.6, Math.max(-1, Math.min(1, (hy - e.cy) / 24)) * e.def.speed * 0.6);
    if (Math.abs(e.vel.x) > 12) e.facing = e.vel.x > 0 ? 1 : -1;
    if (e.interest && e.alert !== 'calm') e.facing = e.interest.x >= e.cx ? 1 : -1;
    return;
  }
  const dx = p.cx - e.cx, dist = Math.abs(dx), side = dx >= 0 ? -1 : 1;
  e.facing = dx >= 0 ? 1 : -1;
  // it backs away from her only so long; then it has to stand until it has caught its breath
  let vx = 0;
  if (dist < DRONE.near && e.behind < DRONE.retreat) { e.behind++; vx = side * e.def.speed; } else {
    if (dist >= DRONE.near && e.behind > 0 && e.aiTimer % 4 === 0) e.behind--;
    if (dist > DRONE.keep + 24) vx = -side * e.def.speed;
  }
  if (Math.abs(e.cx + vx * 0.2 - e.spawn.x) > DRONE.leash && Math.sign(vx) === Math.sign(e.cx - e.spawn.x)) vx = 0;
  const ty = p.box.y - DRONE.above + Math.sin(t * 2.3) * 9;
  steer(vx, Math.max(-1, Math.min(1, (ty - e.cy) / 40)) * e.def.speed);
  if (e.alert === 'combat' && e.cooldown <= 0 && e.canSeePlayer && dist < DRONE.range && onScreen(w, e) && !p.dead) begin(e, w, 'droneShot', DRONE, 'atCharge');
}

function bearer(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack, aware = e.alert === 'combat' || e.alert === 'alert';
  const want = aware && !a ? 1 : 0;
  if (want !== (e.shield > 0 ? 1 : 0)) w.sounds.push(want ? 'shieldUp' : 'shieldDown');
  e.shield = approach(e.shield, want, want ? SHIELD.up : SHIELD.down);
  if (a) {
    a.frame++;
    e.vel.x = a.frame >= a.windup - 4 && a.frame < a.windup + a.active ? a.dir * 150 : 0;
    if (a.frame === a.windup) w.sounds.push('shieldBash');
    strike(e, w, SHIELD.damage, 200);
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (!aware) { idle(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
  // past him: he notices, and only then turns, shield and all
  if (dir !== e.facing) {
    e.vel.x = 0;
    if (++e.behind >= SHIELD.turn) { e.facing = dir; e.behind = 0; e.cooldown = Math.max(e.cooldown, 14); }
    return;
  }
  e.behind = 0;
  if (e.alert === 'alert' || e.spawn.hold || dist < SHIELD.range - 14) e.vel.x = 0; else walkTo(e, p.cx, e.def.speed, w);
  e.facing = dir;
  if (e.alert === 'combat' && e.cooldown <= 0 && dist < SHIELD.range && Math.abs(p.feetY - e.feetY) < 70 && onScreen(w, e) && !p.dead) begin(e, w, 'shieldStrike', SHIELD, 'shieldReady');
}

function compactor(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack;
  if (a) {
    a.frame++;
    e.vel.x = 0;
    if (a.frame === a.windup) {
      w.sounds.push('pressSlam');
      w.camera.shake((onScreen(w, e) ? 4 : 0) * w.tuning.shakeScale, 12);
      w.fx.burst(e.cx + a.dir * 58, e.feetY - 3, 16, '#ffb057', 210, 0.4, 420, 2);
    }
    strike(e, w, PRESS.damage, 240);
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (e.alert !== 'combat' && e.alert !== 'alert') { idle(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
  if (dir !== e.facing) { // the hull swings round slowly
    e.vel.x = 0;
    if (++e.behind >= 26) { e.facing = dir; e.behind = 0; }
    return;
  }
  e.behind = 0;
  if (e.alert === 'alert' || e.spawn.hold || dist < PRESS.range - 26) e.vel.x = 0; else walkTo(e, p.cx, e.def.speed, w);
  e.facing = dir;
  if (e.alert === 'combat' && e.cooldown <= 0 && dist < PRESS.range && Math.abs(p.feetY - e.feetY) < 110 && onScreen(w, e) && !p.dead) begin(e, w, 'pressSlam', PRESS, 'pressRaise');
}

/** Before it knows of her: its beat, or a look to where the noise was. */
function idle(e: Enemy, w: GameWorld): void {
  if (e.alert === 'suspicious' || e.alert === 'searching') {
    const t = e.interest ?? e.lastSeen;
    if (t && !e.spawn.hold) walkTo(e, t.x, e.def.speed * 0.6, w); else { e.vel.x = 0; if (t) e.facing = t.x >= e.cx ? 1 : -1; }
  } else if (e.spawn.patrol) {
    const [a, b] = e.spawn.patrol;
    if (e.aiTimer % 420 > 340) e.vel.x = 0; else if (walkTo(e, e.patrolDir > 0 ? b : a, e.def.speed * 0.6, w)) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
  } else e.vel.x = 0;
}

function turretSees(e: Enemy, w: GameWorld): boolean {
  const p = w.player, d = Math.hypot(p.cx - e.cx, p.cy - e.cy);
  if (p.dead || d > GUN.range || !onScreen(w, e)) return false;
  const ang = Math.atan2(p.cy - e.cy, p.cx - e.cx);
  if (Math.abs(wrap(ang - mountAngle(e))) > GUN.arc) return false;
  const m = { x: e.cx + Math.cos(ang) * GUN.barrel, y: e.cy + Math.sin(ang) * GUN.barrel };
  return lineOfSight(w.collision, m, { x: p.cx, y: p.cy });
}

function turret(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack, seen = turretSees(e, w);
  const locked = a && a.frame >= a.windup - GUN.lock;
  if (!locked) { // the head turns to her at its own speed; with nobody there it sweeps
    const rest = mountAngle(e) + Math.sin(e.aiTimer * 0.012) * 0.7, want = seen ? Math.atan2(p.cy - e.cy, p.cx - e.cx) : rest;
    const d = wrap(want - e.aim), step = seen ? GUN.turn : 0.02;
    e.aim = wrap(e.aim + Math.max(-step, Math.min(step, d)));
    e.facing = Math.cos(e.aim) >= 0 ? 1 : -1;
  }
  if (!a) {
    if (seen && e.alert !== 'combat') { e.alert = 'combat'; e.cooldown = Math.max(e.cooldown, 20); w.sounds.push('robotSpot'); }
    if (!seen) e.alert = 'calm';
    if (seen && e.cooldown <= 0 && Math.abs(wrap(Math.atan2(p.cy - e.cy, p.cx - e.cx) - e.aim)) < 0.25) begin(e, w, 'atTurret', GUN, 'atCharge');
    return;
  }
  a.frame++;
  if (!seen && !locked) { e.attack = null; e.cooldown = 30; return; }
  if (a.frame === a.windup) shoot(e, w, e.aim);
  if (a.frame >= a.windup + a.active + a.recovery) finish(e);
}
