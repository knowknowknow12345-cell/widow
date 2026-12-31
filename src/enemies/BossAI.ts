import { bs } from '../config/CharacterScale';
import type { GameWorld } from '../core/GameWorld';
import { FIXED_DT } from '../core/GameTime';
import { approach } from '../math/Vector2';
import type { Enemy } from './Enemy';

/** Gravity well hazard created by the boss (AoE pull, phase 2). */
export interface GravityWell { x: number; y: number; r: number; strength: number; life: number; maxLife: number; tick: number }

/**
 * Temporary boss pattern table (frames @60Hz). Every attack has a visible
 * windup (telegraph) and a recovery window during which the boss is
 * vulnerable (`e.vulnerable`). No pattern needs guard or parry: each one is
 * avoidable by moving, jumping, dashing or the wire.
 *  - slam     : melee ground slam in front/around (jump or back off)
 *  - orbs     : ranged spread of slow orbs (dash through gaps / jump)
 *  - rush     : dash across the arena (jump over / wire away)
 *  - airSlam  : rises, tracks, slams down with a shockwave (move out)
 *  - nova     : AoE ground ring expanding both ways (jump over the ring)
 *  - well     : AoE gravity well (phase 2, pull; leave the radius)
 */
export const BOSS_ATTACKS = {
  slam: { windup: 32, active: 8, recovery: 46, damage: 18 },
  orbs: { windup: 30, active: 1, recovery: 40, damage: 10 },
  rush: { windup: 34, active: 34, recovery: 52, damage: 16 },
  airSlam: { windup: 50, active: 40, recovery: 60, damage: 20 },
  nova: { windup: 36, active: 40, recovery: 44, damage: 14 },
  well: { windup: 40, active: 1, recovery: 30, damage: 5 },
} as const;
export type BossAttackId = keyof typeof BOSS_ATTACKS;
export const BOSS_PATTERN_IDS = Object.keys(BOSS_ATTACKS) as BossAttackId[];

/** Nova ring max radius (px). */
export const NOVA_RADIUS = 220;
const RUSH_SPEED = 520;

function start(e: Enemy, id: BossAttackId, w: GameWorld): void {
  const a = BOSS_ATTACKS[id];
  e.attack = { id, frame: 0, windup: a.windup, active: a.active, recovery: a.recovery, hitDone: new Set(), dir: e.facing, tx: w.player.cx, ty: w.player.cy };
}

/** Long-range rotation (deterministic → reproducible tests). Phase 2 adds the gravity well. */
const ROTATION: BossAttackId[] = ['orbs', 'rush', 'nova', 'airSlam', 'orbs', 'nova', 'rush', 'airSlam'];
const ROTATION_P2: BossAttackId[] = ['orbs', 'rush', 'well', 'nova', 'airSlam', 'rush', 'orbs', 'nova', 'well', 'airSlam'];

/** Pattern choice: melee/AoE when the player is close, otherwise the rotation. */
function choose(e: Enemy, w: GameWorld, dist: number): BossAttackId {
  e.patternIndex++;
  if (dist < 70) return e.patternIndex % 3 === 0 ? 'nova' : 'slam';
  const list = e.phase === 2 ? ROTATION_P2 : ROTATION;
  let id = list[e.patternIndex % list.length];
  if (id === 'well' && w.hazards.length >= 1) id = 'orbs';
  return id;
}

/** Temporary boss: gravity mage. Telegraphs every attack and leaves an opening afterwards. */
export function updateBoss(e: Enemy, w: GameWorld): void {
  const p = w.player, arena = w.stage.bossArena;
  e.aiTimer++;
  e.alert = 'combat';
  e.vulnerable = false;
  if (e.phase === 0) {
    e.facing = p.cx > e.cx ? 1 : -1;
    if (p.cx > arena.x0 && p.cx < arena.x1 && !p.dead) {
      e.phase = 1;
      e.cooldown = 70;
      w.fx.text(e.cx, e.box.y - 20, '중력술사', '#c080ff');
    }
    return;
  }
  if (e.phase === 1 && e.hp < e.def.hp * 0.5) {
    e.phase = 2;
    w.fx.text(e.cx, e.box.y - 20, 'PHASE 2', '#ff80c0');
    w.fx.ring(e.cx, e.cy, 120, 0.6, '#b49bff');
    w.camera.shake(4 * w.tuning.shakeScale, 20);
  }
  if (e.attack) { processBossAttack(e, w); }
  else {
    e.floating = false;
    e.facing = p.cx > e.cx ? 1 : -1;
    const dx = p.cx - e.cx, dist = Math.abs(dx);
    const want = 130;
    const speed = e.def.speed * (e.phase === 2 ? 1.25 : 1);
    if (dist > want + 30) e.vel.x = approach(e.vel.x, Math.sign(dx) * speed, 600 * FIXED_DT);
    else if (dist < want - 50) e.vel.x = approach(e.vel.x, -Math.sign(dx) * speed * 0.7, 600 * FIXED_DT);
    else e.vel.x = approach(e.vel.x, 0, 600 * FIXED_DT);
    if (e.cooldown <= 0 && !p.dead) {
      const id = choose(e, w, dist);
      e.lastPattern = id;
      start(e, id, w);
    }
  }
  // stay in the arena
  const minX = arena.x0 + 8, maxX = arena.x1 - e.box.w - 8;
  if (e.box.x < minX) { e.box.x = minX; e.vel.x = Math.max(0, e.vel.x); }
  if (e.box.x > maxX) { e.box.x = maxX; e.vel.x = Math.min(0, e.vel.x); }
}

/** Force a pattern (tests / debug). */
export function forceBossPattern(e: Enemy, w: GameWorld, id: BossAttackId): void {
  if (e.phase === 0) e.phase = 1;
  start(e, id, w);
}

function processBossAttack(e: Enemy, w: GameWorld): void {
  const a = e.attack!, p = w.player;
  a.frame++;
  const id = a.id as BossAttackId;
  const def = BOSS_ATTACKS[id];
  const activeStart = a.windup, activeEnd = a.windup + a.active;
  const inRecovery = a.frame >= activeEnd;
  const arena = w.stage.bossArena;
  if (!inRecovery && id !== 'airSlam' && id !== 'rush') e.vel.x = approach(e.vel.x, 0, 900 * FIXED_DT);

  switch (id) {
    case 'slam':
      if (a.frame === activeStart) { w.camera.shake(4 * w.tuning.shakeScale, 14); w.fx.ring(e.cx, e.feetY - 10, 60, 0.3, '#b49bff'); }
      break;
    case 'orbs':
      if (a.frame === activeStart) {
        const n = e.phase === 2 ? 5 : 3;
        const base = Math.atan2(p.cy - (e.box.y + 20), p.cx - e.cx);
        for (let i = 0; i < n; i++) {
          const ang = base + (i - (n - 1) / 2) * 0.3;
          w.combatSys.spawnEnemyProjectile(e, 'orb', e.cx, e.box.y + 20, Math.cos(ang) * 190, Math.sin(ang) * 190, def.damage, 6, 3);
        }
      }
      break;
    case 'rush':
      if (a.frame < activeStart) {
        e.vel.x = approach(e.vel.x, 0, 1200 * FIXED_DT);
        a.dir = p.cx > e.cx ? 1 : -1; // locks at the end of the windup
        e.facing = a.dir > 0 ? 1 : -1;
      } else if (a.frame < activeEnd) {
        e.vel.x = a.dir * RUSH_SPEED * (e.phase === 2 ? 1.1 : 1);
        if ((a.dir > 0 && e.box.x + e.box.w >= arena.x1 - 10) || (a.dir < 0 && e.box.x <= arena.x0 + 10)) {
          a.frame = activeEnd; // hit the arena wall: stop early
          w.camera.shake(3 * w.tuning.shakeScale, 10);
          w.fx.dust(e.cx, e.feetY, -a.dir, 6);
        }
      } else {
        e.vel.x = approach(e.vel.x, 0, 1600 * FIXED_DT);
      }
      break;
    case 'nova':
      if (a.frame === activeStart) { w.camera.shake(3 * w.tuning.shakeScale, 10); a.tx = e.cx; }
      break;
    case 'well':
      if (a.frame === activeStart) {
        const life = 4;
        w.hazards.push({ x: a.tx!, y: Math.min(a.ty!, arena.floorY - 24), r: 110, strength: 900, life, maxLife: life, tick: 0 });
      }
      break;
    case 'airSlam': {
      const groundY = arena.floorY;
      if (a.frame < activeStart) { // rise and track the player
        e.floating = true;
        const targetY = groundY - 170 - e.box.h;
        e.vel.y = (targetY - e.box.y) * 4;
        e.vel.x = approach(e.vel.x, Math.sign(p.cx - e.cx) * 220, 900 * FIXED_DT);
        a.tx = p.cx;
      } else if (a.frame < activeEnd && a.ty !== -1) { // slam
        e.floating = false;
        e.vel.x = 0;
        e.vel.y = 760;
        if (e.grounded && a.frame > activeStart + 1) {
          a.ty = -1; // impact happened
          a.frame = activeEnd - 6; // 6 frames of shockwave
          w.camera.shake(6 * w.tuning.shakeScale, 18);
          w.fx.ring(e.cx, e.feetY, 90, 0.35, '#b49bff');
          w.fx.dust(e.cx, e.feetY, 1, 8); w.fx.dust(e.cx, e.feetY, -1, 8);
        }
      } else {
        e.floating = false;
      }
      break;
    }
  }
  // damage (one hit per attack)
  if (a.frame >= activeStart && a.frame < activeEnd && !a.hitDone.has(1)) {
    for (const r of bossHitRects(e, w)) {
      const pb = p.box;
      if (r.x < pb.x + pb.w && r.x + r.w > pb.x && r.y < pb.y + pb.h && r.y + r.h > pb.y) {
        if (w.combatSys.hurtPlayer(def.damage, e.cx, { attacker: e, knockbackX: 240, knockbackY: -220 }) !== 'ignored') a.hitDone.add(1);
      }
    }
  }
  if (inRecovery) e.vulnerable = true; // opening after every attack
  if (a.frame >= activeEnd + a.recovery) {
    e.attack = null;
    e.floating = false;
    e.cooldown = e.phase === 2 ? 30 : 55;
  }
}

export function bossHitRects(e: Enemy, w: GameWorld): { x: number; y: number; w: number; h: number }[] {
  const a = e.attack;
  if (!a || a.frame < a.windup || a.frame >= a.windup + a.active) return [];
  if (a.id === 'slam') return [{ x: e.cx - bs(56), y: e.feetY - bs(46), w: bs(112), h: bs(46) }];
  if (a.id === 'rush') return [{ x: e.box.x - 4, y: e.box.y + 8, w: e.box.w + 8, h: e.box.h - 8 }];
  if (a.id === 'nova') {
    const k = (a.frame - a.windup + 1) / a.active;
    const r = NOVA_RADIUS * k, cx = a.tx ?? e.cx, y = w.stage.bossArena.floorY - bs(16);
    return [{ x: cx - r - 6, y, w: 12, h: bs(16) }, { x: cx + r - 6, y, w: 12, h: bs(16) }];
  }
  if (a.id === 'airSlam') {
    if (a.ty === -1) return [{ x: e.cx - bs(70), y: e.feetY - bs(22), w: bs(140), h: bs(22) }];
    return [{ x: e.box.x, y: e.box.y, w: e.box.w, h: e.box.h }];
  }
  return [];
}

/** Applies wells to the player and ticks them. */
export function updateHazards(w: GameWorld): void {
  const p = w.player;
  for (const h of w.hazards) {
    h.life -= FIXED_DT;
    h.tick++;
    const dx = h.x - p.cx, dy = h.y - p.cy;
    const d = Math.hypot(dx, dy);
    if (d < h.r && d > 1 && !p.dead) {
      const k = h.strength * (1 - d / h.r) + 120;
      p.extForce.x += (dx / d) * k;
      p.extForce.y += (dy / d) * k;
      if (d < 20 && h.tick % 30 === 0) w.combatSys.hurtPlayer(BOSS_ATTACKS.well.damage, h.x, { flow: 'all', knockbackX: 60, knockbackY: -60 });
    }
  }
  w.hazards = w.hazards.filter((h) => h.life > 0);
}
