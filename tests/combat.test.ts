import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { ATTACKS, totalFrames } from '../src/combat/AttackData';
import { Hitbox } from '../src/combat/Hitbox';
import { CHARGE_FULL_FRAMES } from '../src/combat/CombatController';
import { makeWorld, mouseAt, run } from './helpers';
import type { GameWorld } from '../src/core/GameWorld';

/** Steps until hitstop is over so frame counts are deterministic. */
function step(w: GameWorld, n: number, held: any[] = [], pressed: any[] = [], mouse?: { x: number; y: number }) {
  for (let i = 0; i < n; i++) w.update(InputState.of({ held, pressed: i === 0 ? pressed : [], mouse }));
}

function dummyWorld(kind: any = 'infiniteDummy', x = 230) {
  const w = makeWorld([], [{ kind, x, y: 400 }]);
  return w;
}

describe('hitbox bookkeeping', () => {
  it('a hitbox damages each hurtbox at most once', () => {
    const hb = new Hitbox('player', [{ x: 0, y: 0, w: 10, h: 10 }]);
    const target = { id: 5, team: 'enemy' as const, rect: { x: 5, y: 5, w: 10, h: 10 }, active: true };
    expect(hb.collect([target]).length).toBe(1);
    expect(hb.collect([target]).length).toBe(0);
    hb.reset();
    expect(hb.collect([target]).length).toBe(1);
  });
  it('ignores own team and inactive hurtboxes', () => {
    const hb = new Hitbox('player', [{ x: 0, y: 0, w: 10, h: 10 }]);
    expect(hb.collect([{ id: 1, team: 'player', rect: { x: 0, y: 0, w: 5, h: 5 }, active: true }]).length).toBe(0);
    expect(hb.collect([{ id: 2, team: 'enemy', rect: { x: 0, y: 0, w: 5, h: 5 }, active: false }]).length).toBe(0);
  });
});

describe('sword', () => {
  it('slash1 hits a target exactly once over its active frames', () => {
    const w = dummyWorld();
    const e = w.enemies[0];
    step(w, 1, ['attack'], ['attack'], mouseAt(w, 400, 370));
    expect(w.combat.state).toBe('attack');
    expect(w.combat.attack!.id).toBe('slash1');
    step(w, 40, []);
    expect(w.combat.hitsLanded).toBe(1);
    expect(e.hp).toBe(e.def.hp); // infinite dummy
  });

  it('3-hit combo with buffered input', () => {
    const w = dummyWorld('dummy');
    const e = w.enemies[0];
    const seen: string[] = [];
    for (let i = 0; i < 90; i++) {
      const press = i % 10 === 0 && i < 50;
      w.update(InputState.of({ pressed: press ? ['attack'] : [], held: [], mouse: mouseAt(w, 400, 370) }));
      const id = w.combat.attack?.id;
      if (id && !seen.includes(id)) seen.push(id);
    }
    expect(seen).toEqual(['slash1', 'slash2', 'slash3']);
    expect(e.hp).toBe(e.def.hp - 10 - 12 - 18);
  });

  it('dash attack while dashing, air attack while airborne', () => {
    const w = dummyWorld();
    step(w, 1, ['dash'], ['dash']);
    step(w, 2, ['dash']);
    step(w, 1, ['dash', 'attack'], ['attack'], mouseAt(w, 500, 370));
    expect(w.combat.attack?.id).toBe('dashSlash');
    const w2 = dummyWorld();
    step(w2, 1, ['jump'], ['jump']);
    step(w2, 5, ['jump']);
    step(w2, 1, ['attack'], ['attack']);
    expect(w2.combat.attack?.id).toBe('airSlash');
  });

  it('charge attack consumes MP; blocked when MP is insufficient', () => {
    const w = dummyWorld();
    step(w, 1, ['attack'], ['attack']);
    step(w, CHARGE_FULL_FRAMES + 5, ['attack']);
    expect(w.combat.state).toBe('charging');
    const mp = w.player.mp;
    step(w, 1, [], []);
    expect(w.combat.attack?.id).toBe('chargeSlash');
    expect(w.player.mp).toBeLessThan(mp - w.tuning.chargeCost + 1);
    const w2 = dummyWorld();
    w2.player.mp = 2;
    step(w2, 1, ['attack'], ['attack']);
    step(w2, CHARGE_FULL_FRAMES + 30, ['attack']);
    step(w2, 2, []);
    expect(w2.combat.attack?.id ?? 'none').not.toBe('chargeSlash');
  });

  it('damage multiplier and attack speed come from tuning', () => {
    const w = dummyWorld('dummy');
    w.tuning.damageMultiplier = 2;
    w.tuning.attackSpeed = 2;
    step(w, 1, [], ['attack'], mouseAt(w, 400, 370));
    step(w, Math.ceil(totalFrames(ATTACKS.slash1) / 2) + 1 + ATTACKS.slash1.hitstop);
    expect(w.combat.state).toBe('none');
    expect(w.enemies[0].hp).toBe(w.enemies[0].def.hp - 20);
  });

  it('hitstop freezes the simulation for a few frames without blocking', () => {
    const w = dummyWorld();
    step(w, 1, [], ['attack'], mouseAt(w, 400, 370));
    let frozenTicks = 0;
    for (let i = 0; i < 20; i++) {
      const before = w.time.elapsed;
      w.update();
      if (w.time.elapsed === before) frozenTicks++;
    }
    expect(frozenTicks).toBeGreaterThanOrEqual(ATTACKS.slash1.hitstop - 1);
  });
});

describe('attacks do not disturb movement', () => {
  it('attacking during a web swing keeps the swing and its momentum', () => {
    const w = makeWorld([{ x: 380, y: 100, w: 40, h: 10 }]);
    w.player.placeAt(250, 300);
    w.update(InputState.of({ pressed: ['swing'], held: ['swing'], mouse: mouseAt(w, 400, 110) }));
    for (let i = 0; i < 25; i++) w.update(InputState.of({ held: ['swing'] }));
    const v0 = w.player.vel.length();
    w.update(InputState.of({ held: ['swing', 'attack'], pressed: ['attack'] }));
    expect(w.combat.state).toBe('attack');
    expect(w.combat.attack!.id).toBe('airSlash');
    expect(w.thread.mode).toBe('swing');
    expect(w.player.move).toBe('swing');
    expect(Math.abs(w.player.vel.length() - v0)).toBeLessThan(40); // only gravity/rope changes
    expect(w.thread.socket).toBe('handL');
    for (let i = 0; i < 6; i++) w.update(InputState.of({ held: ['swing'] }));
    expect(w.thread.mode).toBe('swing');
    expect(w.thread.handsBusy).toBe(true);
  });

  it('attacking during a wire dash uses the wire slash and keeps travelling', () => {
    const w = makeWorld([{ x: 480, y: 250, w: 60, h: 20 }], [{ kind: 'dummy', x: 330, y: 400 }]);
    w.update(InputState.of({ pressed: ['wire'], mouse: mouseAt(w, 490, 268) }));
    w.update();
    const x = w.player.cx;
    w.update(InputState.of({ pressed: ['attack'] }));
    expect(w.combat.attack?.id).toBe('wireSlash');
    expect(w.thread.mode).toBe('wire');
    for (let i = 0; i < 4; i++) w.update();
    expect(w.player.cx).toBeGreaterThan(x + 20);
  });
});

describe('special weapons', () => {
  it('whip pulls enemies toward the player', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 290, y: 400 }]);
    const e = w.enemies[0];
    step(w, 1, ['weapon1'], ['weapon1']);
    step(w, 1, ['special'], ['special'], mouseAt(w, 400, 370));
    step(w, 12);
    expect(e.vel.x).toBeLessThan(0);
  });
  it('spear pierces multiple targets', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 230, y: 400 }, { kind: 'dummy', x: 260, y: 400 }]);
    step(w, 1, ['weapon2'], ['weapon2']);
    step(w, 1, ['special'], ['special'], mouseAt(w, 400, 380));
    step(w, 30);
    expect(w.enemies.every((e) => e.hp < e.def.hp)).toBe(true);
  });
  it('needle fires a projectile toward the mouse, also from the air', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 360, y: 400 }]);
    step(w, 1, ['weapon3'], ['weapon3']);
    step(w, 1, ['jump'], ['jump']);
    step(w, 1, ['special', 'jump'], ['special'], mouseAt(w, 360, 380));
    step(w, 6, ['jump']);
    expect(w.combatSys.projectiles.length).toBe(1);
    step(w, 30);
    expect(w.enemies[0].hp).toBeLessThan(w.enemies[0].def.hp);
  });
});

describe('guard, parry, damage', () => {
  it('guard blocks frontal damage, parry window negates and stuns', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 260, y: 400 }]);
    const e = w.enemies[0];
    w.player.facing = 1;
    step(w, 1, ['guard'], ['guard']);
    const r1 = w.combatSys.hurtPlayer(10, e.cx, { attacker: e });
    expect(r1).toBe('parry');
    expect(e.stagger).toBeGreaterThan(0);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    step(w, 30, ['guard']);
    const r2 = w.combatSys.hurtPlayer(10, e.cx, { attacker: e });
    expect(r2).toBe('guard');
    expect(w.player.hp).toBe(w.tuning.maxHp);
  });

  it('parry reflects projectiles', () => {
    const w = makeWorld([], [{ kind: 'ranged', x: 400, y: 400 }]);
    const e = w.enemies[0];
    step(w, 1, ['guard'], ['guard']);
    const pr = w.combatSys.spawnEnemyProjectile(e, 'bullet', w.player.cx + 20, w.player.cy - 5, -300, 0, 8);
    step(w, 3, ['guard']);
    expect(pr.team).toBe('player');
    expect(pr.vx).toBeGreaterThan(0);
  });

  it('hits apply damage then invulnerability (no double damage)', () => {
    const w = makeWorld();
    expect(w.combatSys.hurtPlayer(10, w.player.cx + 20)).toBe('hit');
    expect(w.combatSys.hurtPlayer(10, w.player.cx + 20)).toBe('ignored');
    expect(w.player.hp).toBe(w.tuning.maxHp - 10);
    expect(w.player.move).toBe('hurt');
  });

  it('god mode prevents damage', () => {
    const w = makeWorld();
    w.flags.god = true;
    w.combatSys.hurtPlayer(50, w.player.cx + 20);
    expect(w.player.hp).toBe(w.tuning.maxHp);
  });

  it('death respawns the player with full state', () => {
    const w = makeWorld();
    w.player.hp = 5;
    w.combatSys.hurtPlayer(10, w.player.cx + 20);
    expect(w.player.dead).toBe(true);
    step(w, 130);
    expect(w.player.dead).toBe(false);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    expect(w.player.mp).toBe(w.tuning.maxMp);
    expect(w.thread.mode).toBe('none');
    expect(w.combat.state).toBe('none');
    expect(w.deaths).toBe(1);
  });

  it('mp regenerates over time and on hits', () => {
    const w = dummyWorld();
    w.player.mp = 50;
    step(w, 60);
    expect(w.player.mp).toBeCloseTo(50 + w.tuning.mpRegen, 0);
    const mp = w.player.mp;
    step(w, 1, [], ['attack'], mouseAt(w, 400, 370));
    step(w, 10);
    expect(w.player.mp).toBeGreaterThan(mp + w.tuning.mpOnHit - 0.1);
  });
});
