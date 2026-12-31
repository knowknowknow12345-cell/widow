import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { approach } from '../math/Vector2';
import { overlaps, type AABB } from '../physics/Collision';
import type { Enemy } from './Enemy';
import { perceive, stateMachine, walkTo } from './EnemyAI';
import { onScreen } from './PortAI';

/**
 * The failed subjects of the laboratory (STAGE 04 명세 15–19): once people, no soldiers. They come on crooked and
 * fast, overreach, and stand open afterwards. Same order for each of them: a pose that announces the blow, the
 * blow over exactly the drawn area, an opening. None starts from off the screen. Logic only: rendering/FailurePeople.
 */
/** Ticks (60 Hz), px, px/s; boxes from the body's centre, facing right. */
export const REACH = { range: 78, windup: 30, active: 7, recovery: 44, damage: 30, box: { x: 4, y: -34, w: 84, h: 40 } } as const;
export const RUSH = { from: 110, to: 260, windup: 34, active: 26, recovery: 54, damage: 30, speed: 345, box: { x: -6, y: -30, w: 44, h: 66 } } as const;
export const LEAP = { range: 250, windup: 36, lock: 8, air: 70, recovery: 56, damage: 30, speed: 455, gravity: 620 } as const;
export const SLAM = { range: 92, windup: 54, active: 7, recovery: 74, damage: 40, turn: 40, box: { x: 6, y: -52, w: 94, h: 104 } } as const;
export const SPIT = { range: 330, windup: 48, recovery: 58, damage: 40, gravity: 520, near: 90 } as const;
export const BURST = { x: 104, y: 100, warn: 44, active: 9, recovery: 46, damage: 30, box: { x: 2, y: -36, w: 76, h: 62 } } as const;

type Boxed = { box: { x: number; y: number; w: number; h: number } };
const BLOWS: Record<string, Boxed> = { reach: REACH, rush: RUSH, slam: SLAM, burst: BURST };

export function failureHitRects(e: Enemy): AABB[] {
  const a = e.attack;
  if (!a || a.frame < a.windup || a.frame >= a.windup + a.active) return [];
  if (a.id === 'leap') return [{ x: e.box.x - 2, y: e.box.y - 2, w: e.box.w + 4, h: e.box.h + 4 }];
  const b = BLOWS[a.id]?.box;
  return b ? [{ x: a.dir > 0 ? e.cx + b.x : e.cx - b.x - b.w, y: e.cy + b.y, w: b.w, h: b.h }] : [];
}

function begin(e: Enemy, w: GameWorld, id: string, n: { windup: number; active?: number; recovery: number }, sound: string): void {
  e.attack = { id, frame: 0, windup: n.windup, active: n.active ?? 1, recovery: n.recovery, hitDone: new Set(), dir: e.facing, tx: w.player.cx, ty: w.player.cy };
  w.sounds.push(sound);
}
function finish(e: Enemy): void { e.attack = null; e.cooldown = e.def.attackCooldown ?? 50; }
function strike(e: Enemy, w: GameWorld, damage: number, knock: number): void {
  const a = e.attack!;
  if (a.hitDone.has(1)) return;
  for (const r of failureHitRects(e)) if (overlaps(r, w.player.box) && w.combatSys.hurtPlayer(e.damage(damage), e.cx, { attacker: e, knockbackX: knock, knockbackY: -170 }) !== 'ignored') a.hitDone.add(1);
}

export function updateFailure(e: Enemy, w: GameWorld): void {
  e.aiTimer++;
  if (e.blocked < 99) e.blocked++;
  if (e.caged) { lurk(e, w); return; }
  if (e.leaving) { leave(e, w); return; }
  const was = e.alert;
  perceive(e, w);
  stateMachine(e, w);
  if (e.alert === 'alert' && was !== 'alert' && onScreen(w, e)) w.sounds.push('failureCry');
  switch (e.def.failure) {
    case 'crawler': crawler(e, w); break;
    case 'shell': shell(e, w); break;
    case 'spitter': spitter(e, w); break;
    default: walker(e, w);
  }
}

/** Out through the open door (or down through the open hatch). */
function leave(e: Enemy, w: GameWorld): void {
  const down = e.feetY > e.spawn.y + 24, side = Math.sign(e.facing);
  if (e.def.failure === 'crawler') { e.surface = 'floor'; e.floating = false; e.vel.x = 0; }
  else if (down) e.vel.x = approach(e.vel.x, 0, 500 * FIXED_DT);
  else if (e.grounded) e.vel.x = approach(e.vel.x, side * Math.max(90, e.def.speed), 1200 * FIXED_DT);
  if ((down && e.grounded) || Math.abs(e.cx - e.spawn.x) > 96 || (e.grounded && !!w.collision.touching(e.box, side > 0 ? 'right' : 'left'))) e.leaving = false;
}

/** Part of the wall or a shape in a tube until she comes near: it stirs, then it breaks out. */
function lurk(e: Enemy, w: GameWorld): void {
  const p = w.player;
  e.vel.x = 0;
  if (e.phase === 0) {
    if (p.dead || Math.abs(p.cx - e.cx) > BURST.x || Math.abs(p.feetY - e.feetY) > BURST.y || !onScreen(w, e)) return;
    e.phase = 1; e.stagger = 0; e.behind = 0;
    e.facing = p.cx >= e.cx ? 1 : -1;
    w.sounds.push('tubeStir');
    return;
  }
  if (++e.behind < BURST.warn) return;
  e.free();
  e.phase = 2; e.behind = 0;
  e.alert = 'combat'; e.awareness = 1.5; e.aiTimer = 0;
  begin(e, w, 'burst', { windup: 0, active: BURST.active, recovery: BURST.recovery }, 'tubeBreak');
  e.vel.x = e.facing * 210;
  w.fx.burst(e.cx, e.cy, 26, '#bfe8cf', 260, 0.5, 500, 2);
  w.fx.burst(e.cx, e.cy, 16, '#6fae6a', 180, 0.7, 420, 3);
}

function walker(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack;
  if (a) {
    a.frame++;
    if (a.id === 'rush' && a.frame >= a.windup && a.frame < a.windup + a.active) {
      e.vel.x = a.dir * RUSH.speed;
      if (w.collision.touching(e.box, a.dir > 0 ? 'right' : 'left') || !w.collision.solidAt(e.cx + a.dir * 30, e.feetY + 8)) { e.vel.x = 0; a.frame = a.windup + a.active; }
    } else if (a.id === 'burst' && a.frame < a.active) e.vel.x = a.dir * 210;
    else e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT);
    const runs = a.id === 'rush';
    if (a.frame === a.windup && a.id !== 'burst') w.sounds.push(runs ? 'failureRush' : 'clawSwing');
    strike(e, w, a.id === 'rush' ? RUSH.damage : a.id === 'burst' ? BURST.damage : REACH.damage, 200);
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (e.alert !== 'combat') { idle(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx), dy = Math.abs(p.feetY - e.feetY);
  e.facing = dx >= 0 ? 1 : -1;
  // it comes in fits and starts, never at a soldier's even pace
  const fit = e.aiTimer % 74 < 52 ? 1.15 : 0.45;
  if (dist > REACH.range - 22) walkTo(e, p.cx, e.def.speed * fit, w); else e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT);
  e.facing = dx >= 0 ? 1 : -1;
  if (e.cooldown > 0 || p.dead || dy > 70 || !onScreen(w, e)) return;
  if (dist <= REACH.range) begin(e, w, 'reach', REACH, 'failureGroan');
  else if (dist >= RUSH.from && dist <= RUSH.to && e.canSeePlayer && dy < 24 && (e.aiTimer + e.id) % 3 === 0) begin(e, w, 'rush', RUSH, 'failureCry');
}

/** Holds on to floors, walls and ceilings; leaps where she was, and lies open where it lands. */
function crawler(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack, c = w.collision, dt = FIXED_DT;
  const held = e.surface !== 'floor';
  e.floating = held || (!!a && a.frame >= a.windup && a.frame < a.windup + a.active);
  if (a) {
    a.frame++;
    if (a.frame < a.windup) {
      e.vel.set(0, 0);
      if (a.frame < a.windup - LEAP.lock) { a.tx = p.cx; a.ty = p.cy; e.facing = p.cx >= e.cx ? 1 : -1; a.dir = e.facing; }
      return;
    }
    if (a.frame === a.windup) {
      const dx = a.tx! - e.cx, t = Math.max(0.16, Math.hypot(dx, a.ty! - e.cy) / LEAP.speed), dy = a.ty! - e.cy;
      e.surface = 'floor'; e.floating = true;
      e.vel.set(dx / t, dy / t - (LEAP.gravity * t) / 2);
      w.sounds.push('crawlerLeap');
    } else if (a.frame < a.windup + a.active) {
      e.vel.y += LEAP.gravity * dt;
      const side = c.touching(e.box, 'left') ? 'left' : c.touching(e.box, 'right') ? 'right' : null, up = e.vel.y <= 0 && c.touching(e.box, 'up'), down = a.frame > a.windup + 2 && c.touching(e.box, 'down');
      strike(e, w, LEAP.damage, 180);
      if (down || up || side) {
        e.vel.set(0, 0);
        e.surface = down ? 'floor' : up ? 'ceiling' : side!;
        e.floating = !down;
        a.frame = a.windup + a.active;
        if (onScreen(w, e)) w.sounds.push('crawlerLand');
        w.fx.dust(e.cx, e.feetY, 0, 4);
      }
      return;
    } else { if (held) e.vel.set(0, 0); else e.vel.x = approach(e.vel.x, 0, 1200 * dt); }
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  const aware = e.alert === 'combat' && !p.dead, dx = p.cx - e.cx, d = Math.hypot(dx, p.cy - e.cy);
  if (aware) e.facing = dx >= 0 ? 1 : -1;
  if (held) { // along what it clings to
    const wall = e.surface !== 'ceiling', want = aware ? (wall ? p.cy - e.cy : dx) : 0, go = Math.abs(want) < 26 ? 0 : Math.sign(want) * e.def.speed;
    const [r0, r1] = e.spawn.patrol ?? [-Infinity, Infinity];
    const step = aware ? go : e.spawn.patrol && !wall ? e.patrolDir * e.def.speed * 0.4 : 0;
    if (!aware && step && ((e.patrolDir > 0 && e.cx > r1) || (e.patrolDir < 0 && e.cx < r0))) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
    // it does not crawl past the end of its surface
    const s = Math.sign(step), at = wall ? { x: e.surface === 'left' ? e.box.x - 4 : e.box.x + e.box.w + 4, y: e.cy + s * (e.box.h / 2 + 4) } : { x: e.cx + s * (e.box.w / 2 + 4), y: e.box.y - 4 };
    const ok = s !== 0 && !!c.solidAt(at.x, at.y);
    if (!ok && !aware) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
    e.vel.set(wall || !ok ? 0 : step, wall && ok ? step : 0);
    if (!c.touching(e.box, e.surface === 'ceiling' ? 'up' : e.surface === 'left' ? 'left' : 'right')) { e.surface = 'floor'; e.floating = false; }
  } else if (e.grounded) {
    if (!aware) { idle(e, w); return; }
    if (d > 130) walkTo(e, p.cx, e.def.speed * 1.35, w); else e.vel.x = approach(e.vel.x, 0, 1200 * dt);
  }
  if (aware && e.cooldown <= 0 && d < LEAP.range && e.canSeePlayer && (held || e.grounded) && onScreen(w, e)) { e.vel.set(0, 0); begin(e, w, 'leap', { windup: LEAP.windup, active: LEAP.air, recovery: LEAP.recovery }, 'crawlerHiss'); }
}

function shell(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack;
  if (a) {
    a.frame++;
    e.vel.x = 0;
    if (a.frame === a.windup) {
      w.sounds.push('shellSlam');
      if (onScreen(w, e)) w.camera.shake(4 * w.tuning.shakeScale, 12);
      w.fx.burst(e.cx + a.dir * 70, e.feetY - 3, 16, '#9fb39a', 210, 0.4, 420, 2);
    }
    strike(e, w, SLAM.damage, 250);
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (e.alert !== 'combat' && e.alert !== 'alert') { idle(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx), dir = dx >= 0 ? 1 : -1;
  if (dir !== e.facing) { // the great arm has to come round first: her chance at its back
    e.vel.x = 0;
    if (++e.behind >= SLAM.turn) { e.facing = dir; e.behind = 0; e.cooldown = Math.max(e.cooldown, 12); }
    return;
  }
  e.behind = 0;
  if (e.alert === 'alert' || dist < SLAM.range - 30) e.vel.x = 0; else walkTo(e, p.cx, e.def.speed, w);
  e.facing = dir;
  if (e.alert === 'combat' && e.cooldown <= 0 && dist < SLAM.range && Math.abs(p.feetY - e.feetY) < 110 && onScreen(w, e) && !p.dead) begin(e, w, 'slam', SLAM, 'shellRaise');
}

function spitter(e: Enemy, w: GameWorld): void {
  const p = w.player, a = e.attack;
  if (a) {
    a.frame++;
    e.vel.x = 0;
    if (a.frame < a.windup - 10) { a.tx = p.cx; a.ty = p.feetY - 20; e.facing = p.cx >= e.cx ? 1 : -1; a.dir = e.facing; }
    if (a.frame === a.windup) {
      const x = e.cx + a.dir * 16, y = e.box.y + 22, dx = a.tx! - x, t = Math.max(0.42, Math.min(1.05, Math.abs(dx) / 270));
      w.gimmicks.bio.spit(x, y, dx / t, (a.ty! - y) / t - (SPIT.gravity * t) / 2, SPIT.gravity, e.damage(SPIT.damage), e.id);
    }
    if (a.frame >= a.windup + a.active + a.recovery) finish(e);
    return;
  }
  if (e.alert !== 'combat' && e.alert !== 'alert') { idle(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx);
  e.facing = dx >= 0 ? 1 : -1;
  if (e.alert === 'alert') e.vel.x = 0;
  else if (dist < SPIT.near) walkTo(e, e.cx - Math.sign(dx) * 40, e.def.speed, w);
  else if (dist > SPIT.range - 60) walkTo(e, p.cx, e.def.speed, w);
  else e.vel.x = 0;
  e.facing = dx >= 0 ? 1 : -1;
  if (e.alert === 'combat' && e.cooldown <= 0 && dist < SPIT.range && Math.abs(p.cy - e.cy) < 210 && e.canSeePlayer && onScreen(w, e) && !p.dead) begin(e, w, 'spit', SPIT, 'acidSwell');
}

/** Before it knows of her: it shuffles, stands, turns its head. */
function idle(e: Enemy, w: GameWorld): void {
  if (e.alert === 'alert') { e.vel.x = approach(e.vel.x, 0, 1500 * FIXED_DT); e.facing = w.player.cx >= e.cx ? 1 : -1; return; }
  if (e.alert === 'suspicious' || e.alert === 'searching') {
    const t = e.interest ?? e.lastSeen;
    if (t) walkTo(e, t.x, e.def.speed * 0.5, w); else e.vel.x = 0;
  } else if (e.spawn.patrol) {
    const [a, b] = e.spawn.patrol;
    if (e.aiTimer % 300 > 190) e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT); else if (walkTo(e, e.patrolDir > 0 ? b : a, e.def.speed * 0.4, w)) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
  } else e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT);
}
