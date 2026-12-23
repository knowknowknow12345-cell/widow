import { describe, expect, it } from 'vitest';
import { ATTACKS, wireSpinAttack } from '../src/combat/AttackData';
import type { EnemyKind } from '../src/stages/StageData';
import { SEVER_PARTS } from '../src/enemies/Sever';
import { makeWorld, run, until } from './helpers';

const kill = (kind: EnemyKind, attack = ATTACKS.sword1, extra: Parameters<typeof makeWorld>[0] = [], dir = 1) => {
  const w = makeWorld(extra, [{ kind, x: 260, y: 400 } as never]);
  w.flags.aiStop = true;
  const e = w.enemies[0];
  w.combatSys.hitEnemy(e, attack, dir, 9999);
  return { w, e };
};

describe('blade kills dismember enemies', () => {
  it.each(['guard', 'guardRanged', 'guardElite', 'melee', 'patrol', 'ranged', 'elite'] as EnemyKind[])('%s falls apart into head, torso, two arms and two legs', (kind) => {
    const { w, e } = kill(kind);
    expect(e.down).toBe(true);
    expect(e.severed!.pieces.map((p) => p.shape.name).sort()).toEqual(['armB', 'armF', 'head', 'legB', 'legF', 'torso']);
    run(w, 240);
    for (const p of e.severed!.pieces) {
      expect(p.grounded).toBe(true);
      expect(p.vx).toBe(0);
      expect(p.box.y + p.box.h).toBeCloseTo(400, 2);
      if (p.shape.rest !== 'roll') expect(Math.abs(Math.cos(p.angle))).toBeLessThan(0.01);
    }
    const xs = e.severed!.pieces.map((p) => p.box.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(50);
  });

  it('every sword attack and the wire spin cut; needle and bomb kills keep the old collapse', () => {
    for (const a of Object.values(ATTACKS)) expect(!!kill('guard', a).e.severed, a.id).toBe(a.weapon === 'sword');
    expect(kill('guard', wireSpinAttack(30)).e.severed).not.toBeNull();
  });

  it('a real X press cuts the enemy, and a non-lethal hit does not', () => {
    const w = makeWorld([], [{ kind: 'guard', x: 245, y: 400 }]);
    w.flags.aiStop = true; w.flags.god = true;
    const e = w.enemies[0];
    run(w, 14, [], ['attack']);
    expect(e.hp).toBeLessThan(e.def.hp);
    expect(e.severed).toBeNull();
    e.hp = 1;
    run(w, 40);
    run(w, 1, [], ['attack']);
    expect(until(w, () => e.down, 60)).toBeGreaterThanOrEqual(0);
    expect(e.severed).not.toBeNull();
  });

  it('bosses, turrets, targets and story actors are never cut apart', () => {
    for (const k of ['atBoss', 'boss', 'turret', 'dummy', 'chief'] as EnemyKind[]) expect(kill(k).e.severed, k).toBeNull();
    expect(kill('flyer').e.severed!.pieces).toHaveLength(SEVER_PARTS.flyer.length);
  });

  it('the doctor loses only his head; the body stays', () => {
    const { w, e } = kill('doctor');
    expect(e.down).toBe(true);
    expect(e.severed!.pieces.map((p) => p.shape.name)).toEqual(['head']);
    run(w, 240);
    expect(e.severed!.pieces[0].grounded).toBe(true);
    expect(Math.abs(e.cx - 260)).toBeLessThan(1);
  });

  it('parts stay out of walls, never touch the player, and disappear on reset', () => {
    const { w, e } = kill('guardElite', ATTACKS.sword1, [{ x: 280, y: 200, w: 40, h: 200 }]);
    const hp = w.player.hp;
    for (let i = 0; i < 200; i++) {
      run(w, 1);
      for (const p of e.severed!.pieces) {
        expect(Number.isFinite(p.box.x + p.box.y + p.angle)).toBe(true);
        expect(w.collision.overlapsSolid(p.box)).toBe(false);
      }
    }
    expect(w.player.hp).toBe(hp);
    e.reset();
    expect(e.severed).toBeNull();
  });
});
