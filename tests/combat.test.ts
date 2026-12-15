import { describe, expect, it } from 'vitest';
import { ATTACKS, WEAPONS, WEAPON_MOVES, totalFrames } from '../src/combat/AttackData';
import { makeWorld, run, settle, step, until } from './helpers';
import type { GameWorld } from '../src/core/GameWorld';

const dummyWorld = (x = 240, kind: 'dummy' | 'infiniteDummy' | 'elite' | 'boss' | 'melee' = 'infiniteDummy') => {
  const w = makeWorld([], [{ kind, x, y: 400 }]);
  w.flags.aiStop = true;
  settle(w, 2);
  return w;
};
const selectWeapon = (w: GameWorld, id: (typeof WEAPONS)[number]) => {
  while (w.combat.weapon !== id) step(w, [], ['nextWeapon']);
};
/** Press X, hold n frames, release. */
const xHold = (w: GameWorld, n: number, held: ('left' | 'right' | 'up' | 'down')[] = []) => {
  step(w, held, ['attack']);
  for (let i = 1; i < n; i++) step(w, [...held, 'attack']);
  step(w, held, [], ['attack']);
};

describe('weapons A/S', () => {
  it('five weapons in order, S next / A previous, wrapping around', () => {
    const w = makeWorld();
    expect(WEAPONS).toEqual(['sword', 'whip', 'spear', 'needle', 'bind']);
    expect(w.combat.weapon).toBe('sword');
    step(w, [], ['prevWeapon']);
    expect(w.combat.weapon).toBe('bind');
    step(w, [], ['nextWeapon']);
    step(w, [], ['nextWeapon']);
    expect(w.combat.weapon).toBe('whip');
    for (let i = 0; i < 4; i++) step(w, [], ['nextWeapon']);
    expect(w.combat.weapon).toBe('sword');
  });

  it('switching keeps movement speed (no forced stop)', () => {
    const w = makeWorld();
    run(w, 20, ['right']);
    const v = w.player.vel.x;
    step(w, ['right'], ['nextWeapon']);
    expect(w.player.vel.x).toBeCloseTo(v, 3);
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 3, ['right', 'dash']);
    step(w, ['right', 'dash'], ['prevWeapon']);
    expect(w.player.move).toBe('dash');
  });

  it('a running attack keeps its own data when switching mid-swing', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    run(w, 1);
    const id = w.combat.attack?.id;
    expect(id).toBe('sword1');
    step(w, [], ['nextWeapon']);
    expect(w.combat.attack?.id).toBe('sword1');
    expect(w.combat.weapon).toBe('whip');
  });

  it('switching resets the charge (temporary rule)', () => {
    const w = makeWorld();
    step(w, [], ['attack']);
    for (let i = 0; i < 30; i++) step(w, ['attack']);
    expect(w.combat.charging).toBe(true);
    step(w, ['attack'], ['nextWeapon']);
    expect(w.combat.charging).toBe(false);
    expect(w.combat.chargeFrames).toBe(0);
  });

  it('every weapon has ground, air, dash and charge moves with valid data', () => {
    for (const id of WEAPONS) {
      const m = WEAPON_MOVES[id];
      expect(m.ground.length).toBeGreaterThan(0);
      for (const k of [m.ground, m.air, m.dash, m.charge]) {
        const a = ATTACKS[k];
        expect(a, k).toBeDefined();
        expect(a.cancelFrom).toBeGreaterThan(0);
        expect(a.cancelFrom).toBeLessThanOrEqual(totalFrames(a));
      }
    }
  });
});

describe('X attack and charge', () => {
  it('X press attacks immediately', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    expect(w.combat.state).toBe('attack');
  });

  it('sword: 3-hit combo with repeated presses', () => {
    const w = dummyWorld();
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) {
      step(w, [], i % 6 === 0 ? ['attack'] : []);
      const id = w.combat.attack?.id;
      if (id && ids[ids.length - 1] !== id) ids.push(id);
    }
    expect(ids.slice(0, 3)).toEqual(['sword1', 'sword2', 'sword3']);
  });

  it('holding X 0.8s then releasing fires the charge attack', () => {
    const w = dummyWorld();
    xHold(w, 60);
    run(w, 2);
    expect(w.combat.attack?.id).toBe('swordCharge');
  });

  it('early release gives nothing extra', () => {
    const w = dummyWorld();
    xHold(w, 30);
    let charge = false;
    for (let i = 0; i < 40; i++) { run(w, 1); if (w.combat.attack?.kind === 'charge') charge = true; }
    expect(charge).toBe(false);
  });

  it('charging works while running, jumping, dashing, and during the wire', () => {
    const w = makeWorld([{ x: 520, y: 100, w: 20, h: 300 }]);
    step(w, ['right'], ['attack']);
    for (let i = 0; i < 6; i++) step(w, ['right', 'attack']);
    step(w, ['right', 'attack'], ['jump']);
    for (let i = 0; i < 6; i++) step(w, ['right', 'attack', 'jump']);
    step(w, ['right', 'attack'], ['dash']);
    for (let i = 0; i < 6; i++) step(w, ['right', 'attack']);
    expect(w.combat.charging).toBe(true);
    step(w, ['attack'], ['wire']);
    for (let i = 0; i < 30; i++) step(w, ['attack']);
    expect(w.combat.charging).toBe(true);
    expect(w.combat.charged).toBe(true);
  });

  it('air attack in the air, dash attack while dashing', () => {
    const w = makeWorld();
    run(w, 1, ['jump'], ['jump']);
    run(w, 5, ['jump']);
    step(w, ['jump'], ['attack']);
    expect(w.combat.attack?.kind).toBe('air');
    const w2 = makeWorld();
    run(w2, 1, ['right', 'dash'], ['dash']);
    run(w2, 3, ['right', 'dash']);
    step(w2, ['right', 'dash'], ['attack']);
    expect(w2.combat.attack?.kind).toBe('dash');
  });

  it('no duplicate hits from one swing', () => {
    const w = dummyWorld(240, 'dummy');
    const e = w.enemies[0];
    step(w, [], ['attack']);
    let hits = 0, last = e.hp;
    for (let i = 0; i < 30; i++) { run(w, 1); if (e.hp < last) { hits++; last = e.hp; } }
    expect(hits).toBe(1);
  });

  it('ground attack cannot be cancelled into a dash before its cancel frame', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    step(w, ['right'], ['dash']);
    expect(w.player.move).not.toBe('dash');
    expect(w.player.actionLock).toBe(true);
    // once the cancel window opens, C dashes out of the recovery
    const a = w.combat.attack!;
    until(w, () => w.combat.frame >= a.cancelFrom, 60);
    step(w, ['right'], ['dash']);
    run(w, 1, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
  });
});

describe('weapon specifics', () => {
  it('whip hits several targets at mid range', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 260, y: 400 }, { kind: 'dummy', x: 275, y: 400 }]);
    w.flags.aiStop = true;
    selectWeapon(w, 'whip');
    const hp = w.enemies.map((e) => e.hp);
    step(w, [], ['attack']);
    run(w, 20);
    expect(w.enemies.filter((e, i) => e.hp < hp[i]).length).toBe(2);
  });

  it('spear charge is a piercing dash', () => {
    const w = dummyWorld(320);
    selectWeapon(w, 'spear');
    const x0 = w.player.cx;
    xHold(w, 60);
    run(w, 20);
    expect(w.player.cx - x0).toBeGreaterThan(100);
  });

  it('needle fires a projectile in the arrow direction (↑ fires up)', () => {
    const w = makeWorld();
    selectWeapon(w, 'needle');
    step(w, ['up'], ['attack']);
    run(w, 8, ['up']);
    const pr = w.combatSys.projectiles.find((p) => p.team === 'player');
    expect(pr).toBeDefined();
    expect(pr!.vy).toBeLessThan(0);
    expect(Math.abs(pr!.vx)).toBeLessThan(1);
  });

  it('needle charge fires several needles', () => {
    const w = makeWorld();
    selectWeapon(w, 'needle');
    xHold(w, 60);
    run(w, 10);
    expect(w.combatSys.projectiles.filter((p) => p.team === 'player').length).toBeGreaterThanOrEqual(5);
  });

  it('bind projectile binds a normal enemy; elite resists (shorter); boss never permanently', () => {
    const shoot = (kind: 'melee' | 'elite' | 'boss') => {
      const w = dummyWorld(320, kind);
      selectWeapon(w, 'bind');
      step(w, [], ['attack']);
      run(w, 30);
      return w;
    };
    const m = shoot('melee').enemies[0];
    const el = shoot('elite').enemies[0];
    expect(m.bindTimer).toBeGreaterThan(0);
    expect(el.bindTimer).toBeLessThan(m.bindTimer);
    const wb = shoot('boss');
    const b = wb.enemies[0];
    // boss: bound briefly at most, then immune for a while
    run(wb, 600);
    expect(b.bindTimer).toBe(0);
  });

  it('bind charge binds in an area', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 260, y: 400 }, { kind: 'melee', x: 300, y: 400 }]);
    w.flags.aiStop = true;
    selectWeapon(w, 'bind');
    xHold(w, 60);
    run(w, 25);
    expect(w.enemies.every((e) => e.bindTimer > 0)).toBe(true);
  });
});

describe('MP', () => {
  it('MP limits are disabled by default (attacks never blocked by MP)', () => {
    const w = dummyWorld();
    expect(w.tuning.mpEnabled).toBe(0);
    w.player.mp = 0;
    selectWeapon(w, 'needle');
    xHold(w, 60);
    run(w, 5);
    expect(w.combat.attack?.kind).toBe('charge');
  });
});
