import type { GameWorld } from '../core/GameWorld';
import { lineOfSight } from '../physics/Raycast';
import type { Enemy } from './Enemy';

/**
 * Fixed defence turret (STAGE 01 명세 19). Floor-mounted, never turns around (spawn facing). When the
 * player is in front of it, in range and in line of sight it aims: a thin aim line tracks her for
 * TURRET.track frames, then the line locks and blinks for TURRET.lock frames (the shot follows exactly
 * the locked line), then one energy bolt. Long cooldown. Logic only: TurretRenderer draws the state.
 */
export const TURRET = { track: 36, lock: 22, recovery: 20, speed: 300, damage: 6, range: 300, maxDy: 150 } as const;

export function turretMuzzle(e: Enemy): { x: number; y: number } {
  return { x: e.cx + e.facing * (e.box.w / 2 + 2), y: e.box.y + 6 };
}

function canSee(e: Enemy, w: GameWorld): boolean {
  const p = w.player;
  if (p.dead) return false;
  const m = turretMuzzle(e);
  const dx = p.cx - m.x, dy = p.cy - m.y;
  if (dx * e.facing <= 0 || Math.abs(dx) > TURRET.range || Math.abs(dy) > TURRET.maxDy) return false;
  return lineOfSight(w.collision, m, { x: p.cx, y: p.cy });
}

export function updateTurret(e: Enemy, w: GameWorld): void {
  e.aiTimer++;
  const m = turretMuzzle(e);
  const a = e.attack;
  if (!a) {
    e.alert = canSee(e, w) ? 'combat' : 'calm';
    if (e.cooldown > 0 || e.alert !== 'combat') return;
    e.attack = { id: 'turretShot', frame: 0, windup: TURRET.track + TURRET.lock, active: 1, recovery: TURRET.recovery, hitDone: new Set(), dir: e.facing, tx: w.player.cx, ty: w.player.cy };
    w.sounds.push('turretAim');
    return;
  }
  a.frame++;
  if (a.frame <= TURRET.track) {
    // tracking: the aim follows her (clamped to the front cone); out of sight: give up
    if (!canSee(e, w)) { e.attack = null; e.cooldown = 30; return; }
    a.tx = w.player.cx; a.ty = w.player.cy;
  }
  if (a.frame === a.windup) {
    const dx = (a.tx ?? m.x) - m.x, dy = (a.ty ?? m.y) - m.y, l = Math.hypot(dx, dy) || 1;
    w.combatSys.spawnEnemyProjectile(e, 'energy', m.x, m.y, (dx / l) * TURRET.speed, (dy / l) * TURRET.speed, e.shotDamage(TURRET.damage), 4, 1.4);
    w.sounds.push('turretShot');
  }
  if (a.frame >= a.windup + a.active + a.recovery) {
    e.attack = null;
    e.cooldown = e.def.attackCooldown ?? 100;
  }
}
