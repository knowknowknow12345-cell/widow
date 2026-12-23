import type { GameWorld } from '../core/GameWorld';
import { lineOfSight } from '../physics/Raycast';
import type { Enemy } from './Enemy';
import { perceive, stateMachine, walkTo } from './EnemyAI';

/**
 * Harbour soldiers (STAGE 02 명세 21–25): burst rifle, shotgun, grenadier. (The baton man is the
 * ordinary melee AI with its own attack entry.) Shared rules: nobody opens fire from off the screen, the
 * ready pose always comes first, and after every attack comes a long, open reload. A hit interrupts the
 * attack but not the cooldown, which starts together with it.
 */

/** Ticks (60 Hz), px, px/s. */
export const RIFLE = { range: 340, ready: 44, lock: 14, rounds: 5, every: 6, after: 14, reload: 92, speed: 330, damage: 20, radius: 3, life: 1.5 } as const;
export const SHOTGUN = { range: 160, maxDy: 90, ready: 30, lock: 10, pellets: 6, spread: 16, after: 14, reload: 104, speed: 400, damage: 30, radius: 3, life: 0.45 } as const;
export const GRENADE = { range: 330, maxDy: 260, ready: 38, after: 22, reload: 90, gravity: 900, flight: 0.95, fuse: 44, radius: 58, damage: 30 } as const;

/** Off-screen margin: the shooter's body must be this far inside the view before it starts. */
const SCREEN_MARGIN = 6;

export function onScreen(w: GameWorld, e: Enemy): boolean {
  const c = w.camera;
  return e.cx > c.x + SCREEN_MARGIN && e.cx < c.x + c.viewW - SCREEN_MARGIN && e.cy > c.y + SCREEN_MARGIN && e.cy < c.y + c.viewH - SCREEN_MARGIN;
}

/** Where the barrel ends (aiming level), relative to the way it looks. */
export function portMuzzle(e: Enemy): { x: number; y: number } {
  return { x: e.cx + e.facing * 26, y: e.box.y + 28 };
}
const hand = (e: Enemy): { x: number; y: number } => ({ x: e.cx + e.facing * 8, y: e.box.y + 6 });

function clearShot(e: Enemy, w: GameWorld): boolean {
  const p = w.player, m = portMuzzle(e);
  return lineOfSight(w.collision, { x: e.cx, y: m.y }, m) && lineOfSight(w.collision, m, { x: p.cx, y: p.cy });
}

/** Release speed of a grenade thrown from (x, y) at (tx, ty). */
export function lob(x: number, y: number, tx: number, ty: number): { vx: number; vy: number } {
  const T = GRENADE.flight * (0.68 + 0.32 * Math.min(1, Math.abs(tx - x) / 260));
  return { vx: (tx - x) / T, vy: (ty - y - (GRENADE.gravity * T * T) / 2) / T };
}

function begin(e: Enemy, id: 'portBurst' | 'portBlast' | 'portThrow', ready: number, active: number, after: number, reload: number, w: GameWorld): void {
  e.attack = { id, frame: 0, windup: ready, active, recovery: after, hitDone: new Set(), dir: e.facing, tx: w.player.cx, ty: w.player.cy };
  e.cooldown = ready + active + after + reload;
  w.sounds.push(id === 'portThrow' ? 'pinPull' : 'gunReady');
}

function step(e: Enemy, w: GameWorld): void {
  const a = e.attack!, p = w.player;
  a.frame++;
  if (e.grounded) e.vel.x = 0;
  if (a.id === 'portReload') { if (a.frame >= a.recovery) e.attack = null; return; }
  const rifle = a.id === 'portBurst', lock = rifle ? RIFLE.lock : a.id === 'portBlast' ? SHOTGUN.lock : 0;
  if (a.frame < a.windup - lock) { // the aim follows her, then stays put
    e.facing = p.cx >= e.cx ? 1 : -1;
    a.tx = p.cx; a.ty = p.cy;
    if (!onScreen(w, e) || (a.id !== 'portThrow' && !clearShot(e, w)) || p.dead) { e.attack = null; e.cooldown = 26; return; }
  }
  const t = a.frame - a.windup;
  if (t >= 0 && t < a.active) {
    const m = portMuzzle(e), ang = Math.atan2(a.ty! - m.y, a.tx! - m.x);
    if (rifle && t % RIFLE.every === 0) {
      w.combatSys.spawnEnemyProjectile(e, 'bullet', m.x, m.y, Math.cos(ang) * RIFLE.speed, Math.sin(ang) * RIFLE.speed, e.shotDamage(RIFLE.damage), RIFLE.radius, RIFLE.life);
      w.sounds.push('rifleShot');
    } else if (a.id === 'portBlast') {
      const hit = new Set<number>(); // shared: one blast hurts once, however many pellets reach her
      for (let i = 0; i < SHOTGUN.pellets; i++) {
        const off = (((i / (SHOTGUN.pellets - 1)) * 2 - 1) * SHOTGUN.spread * Math.PI) / 180;
        const pr = w.combatSys.spawnEnemyProjectile(e, 'pellet', m.x, m.y, Math.cos(ang + off) * SHOTGUN.speed, Math.sin(ang + off) * SHOTGUN.speed, e.shotDamage(SHOTGUN.damage), SHOTGUN.radius, SHOTGUN.life);
        pr.hit = hit;
      }
      w.sounds.push('shotgunShot');
      w.camera.shake(1.5 * w.tuning.shakeScale, 6);
    } else if (a.id === 'portThrow') {
      const h = hand(e), v = lob(h.x, h.y, p.cx, p.feetY - 4);
      w.combatSys.throwGrenade(e, h.x, h.y, v.vx, v.vy, e.shotDamage(GRENADE.damage));
      w.sounds.push('bombThrow');
    }
  }
  if (a.frame >= a.windup + a.active + a.recovery) {
    const reload = Math.max(1, e.cooldown);
    e.attack = { id: 'portReload', frame: 0, windup: 0, active: 0, recovery: reload, hitDone: new Set(), dir: e.facing };
    if (a.id !== 'portThrow') w.sounds.push('reload');
  }
}

export function updatePort(e: Enemy, w: GameWorld): void {
  const p = w.player, kind = e.def.port!;
  e.aiTimer++;
  perceive(e, w);
  // a grenadier needs no line of sight: he notices whoever is near on the screen
  if (kind === 'bomber' && !p.dead && Math.abs(p.cx - e.cx) < GRENADE.range && Math.abs(p.cy - e.cy) < GRENADE.maxDy && onScreen(w, e)) {
    e.canSeePlayer = true;
    e.awareness += 0.04;
    e.lastSeen = { x: p.cx, y: p.cy };
  }
  stateMachine(e, w);
  if (e.attack) { step(e, w); return; }
  const dx = p.cx - e.cx, dist = Math.abs(dx), dy = Math.abs(p.cy - e.cy), speed = e.def.speed;
  switch (e.alert) {
    case 'alert': case 'combat': {
      e.facing = dx >= 0 ? 1 : -1;
      if (e.alert === 'alert') { e.vel.x = 0; return; }
      const ready = e.cooldown <= 0 && onScreen(w, e) && !p.dead;
      if (kind === 'rifle') {
        if (ready && dist < RIFLE.range && e.canSeePlayer && clearShot(e, w)) { begin(e, 'portBurst', RIFLE.ready, (RIFLE.rounds - 1) * RIFLE.every + 1, RIFLE.after, RIFLE.reload, w); return; }
        if (e.spawn.hold) e.vel.x = 0;
        else if (dist < 110) { walkTo(e, e.cx - Math.sign(dx || 1) * 40, speed, w); e.facing = dx >= 0 ? 1 : -1; }
        else if (dist > 260 && e.canSeePlayer) walkTo(e, p.cx, speed, w);
        else e.vel.x = 0;
      } else if (kind === 'shotgun') {
        if (ready && dist < SHOTGUN.range && dy < SHOTGUN.maxDy && clearShot(e, w)) { begin(e, 'portBlast', SHOTGUN.ready, 1, SHOTGUN.after, SHOTGUN.reload, w); return; }
        if (e.spawn.hold || dist < 90) e.vel.x = 0;
        else walkTo(e, p.cx, speed, w);
      } else { // bomber
        if (ready && dist < GRENADE.range && dy < GRENADE.maxDy) { begin(e, 'portThrow', GRENADE.ready, 1, GRENADE.after, GRENADE.reload, w); return; }
        if (!e.spawn.hold && dist < 90 && dy < 60) { walkTo(e, e.cx - Math.sign(dx || 1) * 50, speed, w); e.facing = dx >= 0 ? 1 : -1; } else e.vel.x = 0;
      }
      return;
    }
    case 'calm':
      if (e.spawn.patrol) {
        const [a, b] = e.spawn.patrol;
        if (e.aiTimer % 400 > 330) e.vel.x = 0;
        else if (walkTo(e, e.patrolDir > 0 ? b : a, speed * 0.55, w)) e.patrolDir = e.patrolDir > 0 ? -1 : 1;
      } else e.vel.x = 0;
      return;
    default: { // suspicious, searching
      const t = e.interest ?? e.lastSeen;
      if (t && !e.spawn.hold) walkTo(e, t.x, speed * 0.6, w);
      else { e.vel.x = 0; if (t) e.facing = t.x >= e.cx ? 1 : -1; }
    }
  }
}

