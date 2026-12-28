import { describe, expect, it } from 'vitest';
import type { GameWorld } from '../src/core/GameWorld';
import type { Enemy } from '../src/enemies/Enemy';
import { ATTACKS } from '../src/combat/AttackData';
import { makeWorld, run, step, until } from './helpers';

/** Him standing still in front of her: only the hit rules are looked at. */
function ring(dx = 52): { w: GameWorld; e: Enemy } {
  const w = makeWorld([], [{ kind: 'victorCross', x: 200 + dx, y: 400, facing: -1 }]);
  w.flags.aiStop = true;
  const e = w.enemies[0];
  w.player.facing = 1;
  return { w, e };
}
const GUARD = 48;
/** Presses X and waits until that attack is over (the next press follows in the combo window). */
const slash = (w: GameWorld): void => { step(w, [], ['attack']); until(w, () => w.combat.state === 'none', 60); };

describe('humanoid boss: definition (명세 16)', () => {
  it('300 HP, second phase at 150, contact 30, taller than Widow', () => {
    const { e } = ring();
    expect(e.hp).toBe(300);
    expect(e.def.humanoid).toMatchObject({ phaseHp: 150, swordGuard: 0.8, title: 'VICTOR CROSS', grade: 'GRADE 03' });
    expect(e.contactDamage()).toBe(30);
    expect(e.box.h).toBeGreaterThan(96);
  });
  it('the robot of STAGE 01 is none of this', () => {
    const w = makeWorld([], [{ kind: 'atBoss', x: 900, y: 400 }]);
    expect(w.enemies[0].guard).toBeNull();
    expect(w.enemies[0].hp).toBe(900);
  });
});

describe('sword guard (명세 17–20)', () => {
  it('all three hits of the combo land, then 0.8 s without sword damage', () => {
    const { w, e } = ring();
    slash(w); expect(e.hp).toBe(285); expect(e.guard!.active).toBe(false);
    slash(w); expect(e.hp).toBe(267); expect(e.guard!.active).toBe(false);
    slash(w); expect(e.hp).toBe(240); expect(e.guard!.active).toBe(true);
    slash(w); slash(w);
    expect(e.hp).toBe(240);
    expect(e.guard!.blocked).toBeGreaterThan(0);
    until(w, () => !e.guard!.active && w.combat.comboOpenFrom === null, 80);
    slash(w);
    expect(e.hp).toBe(225);
  });

  it('lasts 0.8 seconds', () => {
    const { w, e } = ring();
    slash(w); slash(w); step(w, [], ['attack']);
    until(w, () => e.guard!.active, 60);
    let n = 0;
    while (e.guard!.active) { step(w); n++; }
    expect(n).toBeGreaterThanOrEqual(GUARD - 1);
    expect(n).toBeLessThanOrEqual(GUARD);
  });

  it('stopping after the first hit raises it as soon as the combo can no longer go on', () => {
    const { w, e } = ring();
    slash(w);
    expect(e.guard!.active).toBe(false);
    const n = until(w, () => e.guard!.active, 60);
    expect(n).toBeGreaterThan(5);
    expect(n).toBeLessThanOrEqual(14); // ATTACKS.sword1.comboWindow
    slash(w);
    expect(e.hp).toBe(285);
  });

  it('hits 1 and 2 again and again do not get around it', () => {
    const { w, e } = ring();
    let hp = e.hp, blows = 0;
    for (let i = 0; i < 600; i++) {
      // press for hits 1 and 2, then let the window run out
      const want = w.combat.state === 'none' && (w.combat.comboOpenFrom === null || w.combat.comboOpenFrom === 'sword1');
      step(w, [], want ? ['attack'] : []);
      if (e.hp < hp) { hp = e.hp; blows++; }
    }
    // at best two blows per guard: far below three every (combo + 0.8 s)
    expect(blows).toBeLessThanOrEqual(2 * Math.ceil(600 / GUARD));
    expect(300 - e.hp).toBeLessThanOrEqual((15 + 18) * Math.ceil(600 / (GUARD + 20)));
  });

  it('breaking the combo off with a dash or a jump: what follows does no damage', () => {
    for (const key of ['dash', 'jump'] as const) {
      const { w, e } = ring();
      slash(w);
      step(w, ['right', key], [key]);
      run(w, 2, ['right', key]);
      step(w, ['right', key], ['attack']);                 // dash slash / air spin
      run(w, 14, ['right']);
      expect(e.guard!.active, key).toBe(true);
      expect(e.hp, key).toBe(285);
    }
  });

  it('another sword attack out of an open combo does no damage', () => {
    const { w, e } = ring();
    slash(w);
    expect(e.guard!.open).toBe(true);
    w.combat['attacksStarted']++;
    w.combatSys.hitEnemy(e, ATTACKS.swordAir, 1);
    expect(e.hp).toBe(285);
    expect(e.guard!.active).toBe(true);
  });

  it('dash slash, air spin and wire spin: one blow each, then the guard', () => {
    const dash = ring(150);
    step(dash.w, ['right', 'dash'], ['dash']); run(dash.w, 4, ['right', 'dash']);
    step(dash.w, ['right', 'dash'], ['attack']); until(dash.w, () => dash.e.guard!.active, 40);
    expect(dash.e.hp).toBe(300 - 23);
    expect(dash.e.guard!.active).toBe(true);

    const air = ring(60);
    step(air.w, ['jump'], ['jump']); run(air.w, 4, ['jump']);
    step(air.w, [], ['attack']); until(air.w, () => air.e.guard!.active, 40);
    expect(air.e.hp).toBe(300 - 17);
    expect(air.e.guard!.active).toBe(true);

    const wire = ring(250);
    step(wire.w, ['right'], ['wire']);
    until(wire.w, () => wire.w.thread.spins === 1, 80); until(wire.w, () => wire.e.guard!.active, 40);
    expect(wire.e.hp).toBe(300 - 25);
    expect(wire.e.guard!.active).toBe(true);
  });
});

describe('needles and the guard (명세 18)', () => {
  it('needles never raise it, never extend it and always do their 4', () => {
    const { w, e } = ring(120);
    w.combat.switchWeapon(1);
    step(w, [], ['attack']); until(w, () => e.hp < 300, 40);
    expect(e.hp).toBe(296);
    expect(e.guard!.active).toBe(false);
    e.guard!.left = 30;
    const hp = e.hp;
    until(w, () => w.combat.state === 'none', 60);
    step(w, [], ['attack']); until(w, () => e.hp < hp, 29);
    expect(e.hp).toBe(hp - 4);
    expect(e.guard!.left).toBeLessThan(30);
  });
  it('nothing staggers him for good', () => {
    const { w, e } = ring();
    for (let i = 0; i < 200; i++) step(w, [], i % 8 ? [] : ['attack']);
    expect(e.canAct).toBe(true);
    expect(e.hitstun).toBe(0);
  });
});

describe('phases and full invulnerability (명세 16, 21, 28)', () => {
  it('however strong the blow, he stops at 150 and nothing hurts him until the change is over', () => {
    const { w, e } = ring();
    w.combatSys.hitEnemy(e, ATTACKS.sword1, 1, 5000);
    expect(e.hp).toBe(150);
    expect(e.down).toBe(false);
    expect(e.immune).toBe(true);
    w.combatSys.hitEnemy(e, { ...ATTACKS.sword1, id: 'needleHit', weapon: 'needle' }, 1, 4);
    expect(e.hp).toBe(150);
  });
  it('in the second phase he can be beaten, and says so in the same tick', () => {
    const { w, e } = ring();
    let told = 0;
    e.onDefeat = () => { told++; };
    e.phase = 1; e.hp = 10;
    w.combatSys.hitEnemy(e, ATTACKS.sword1, 1);
    expect([e.hp, e.down, told]).toEqual([0, true, 1]);
    expect(e.severed).toBeNull();
  });
});

describe('contact (명세 22)', () => {
  it('30 once, then her own hurt invulnerability; never every frame', () => {
    const w = makeWorld([], [{ kind: 'victorCross', x: 700, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    e.box.x = w.player.box.x + 4;
    step(w);
    expect(w.player.hp).toBe(70);
    for (let i = 0; i < 20; i++) { e.box.x = w.player.box.x + 4; step(w); }
    expect(w.player.hp).toBe(70);
  });
});
