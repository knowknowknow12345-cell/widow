import { describe, expect, it } from 'vitest';
import { makeWorld, run, settle, step } from './helpers';
import type { WeaponId } from '../src/combat/AttackData';
import { BLAST_FRAMES } from '../src/combat/CombatSystem';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import { sz } from '../src/config/CharacterScale';

// 무기 간소화 및 전투 시스템 개선 — 4. 실 바늘 발사 제한, 5. 실 구속 폭탄 개편

type W = ReturnType<typeof makeWorld>;
const select = (w: W, id: WeaponId) => { for (let i = 0; i < 4 && w.combat.weapon !== id; i++) step(w, [], ['nextWeapon']); expect(w.combat.weapon).toBe(id); };
const needles = (w: W) => w.combatSys.projectiles.filter((p) => p.group === 'needle');
const volley = (w: W) => w.combatSys.projectiles.filter((p) => p.group === 'needleCharge');
const bombs = (w: W) => w.combatSys.projectiles.filter((p) => p.group === 'bomb');
const charge = (w: W, held: ('jump' | 'right')[] = []) => {
  step(w, held, ['attack']);
  for (let i = 0; i < 70; i++) step(w, [...held, 'attack']);
  step(w, held, [], ['attack']);
};

describe('needle limits', () => {
  it('settings', () => {
    expect([DEFAULT_TUNING.needleMax, DEFAULT_TUNING.needleChargeMax, DEFAULT_TUNING.bindBombMax]).toEqual([3, 1, 2]);
  });

  it('at most 3 basic needles alive; a press at the limit fires nothing; slots come back when needles end', () => {
    const w = makeWorld(); settle(w, 2);
    select(w, 'needle');
    let max = 0, blocked = 0;
    for (let i = 0; i < 90; i++) {
      const before = w.combat.attacksStarted;
      const press = i % 4 === 0;
      step(w, [], press ? ['attack'] : []);
      if (press && needles(w).length >= 3 && w.combat.attacksStarted === before && w.combat.state !== 'attack') blocked++;
      max = Math.max(max, needles(w).length);
    }
    expect(max).toBe(3);
    expect(blocked).toBeGreaterThan(0);
    run(w, 60); // all expired (life 0.7 s)
    expect(needles(w).length).toBe(0);
    step(w, [], ['attack']);
    run(w, 6);
    expect(needles(w).length).toBe(1);
  });

  it('moving, air and dash needles share the same 3', () => {
    const w = makeWorld(); settle(w, 2);
    select(w, 'needle');
    step(w, ['right'], ['attack']); run(w, 14, ['right']);
    run(w, 1, ['jump'], ['jump']);
    step(w, ['jump'], ['attack']); run(w, 14, ['jump']);
    expect(needles(w).length).toBe(2);
    run(w, 30); // land
    run(w, 1, ['right', 'dash'], ['dash']);
    step(w, ['right', 'dash'], ['attack']); // dash needle shoots 2: only 1 slot left
    run(w, 12, ['right', 'dash']);
    expect(needles(w).length).toBeLessThanOrEqual(3);
    expect(w.combatSys.needlesLive).toBeLessThanOrEqual(3);
  });

  it('charged needle: one volley at a time, counted apart from the basic needles', () => {
    const w = makeWorld(); settle(w, 2);
    select(w, 'needle');
    charge(w);
    run(w, 8);
    expect(volley(w).length).toBe(5);
    expect(w.combatSys.needleVolleysLive).toBe(1);
    run(w, 14);
    // a second charge while the volley flies: nothing
    charge(w);
    run(w, 8);
    expect(new Set(volley(w).map((p) => p.shot)).size).toBe(1);
    // basic needles still work (separate limit)
    while (w.combat.state === 'attack') run(w, 1);
    step(w, [], ['attack']); run(w, 6);
    expect(needles(w).length).toBe(1);
    run(w, 60);
    expect(volley(w).length).toBe(0);
    charge(w); run(w, 8);
    expect(volley(w).length).toBe(5); // free again
  });

  it('switching weapons does not remove needles in flight', () => {
    const w = makeWorld(); settle(w, 2);
    select(w, 'needle');
    step(w, [], ['attack']); run(w, 6);
    expect(needles(w).length).toBe(1);
    step(w, [], ['nextWeapon']);
    expect(needles(w).length).toBe(1);
  });
});

describe('bind bomb', () => {
  it('parabola: thrown forward-up, then falls (gravity), explodes once on the floor', () => {
    const w = makeWorld(); settle(w, 2);
    select(w, 'bind');
    step(w, [], ['attack']);
    run(w, 5);
    const b = bombs(w)[0];
    expect(b).toBeDefined();
    expect(b.vx).toBeGreaterThan(0);
    expect(b.vy).toBeLessThan(0);
    const xs: number[] = [], vys: number[] = [];
    while (bombs(w).length) { xs.push(b.x); vys.push(b.vy); run(w, 1); }
    expect(vys[vys.length - 1]).toBeGreaterThan(0); // came down
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
    expect(w.combatSys.bombsExploded).toBe(1);
    expect(w.combatSys.blasts.length).toBe(1);
    expect(w.combatSys.blasts[0].y).toBeLessThanOrEqual(400);
    expect(w.combatSys.blasts[0].y).toBeGreaterThan(390);
    run(w, BLAST_FRAMES + 2);
    expect(w.combatSys.blasts.length).toBe(0); // nobody bound: slot back after the blast
    expect(w.combatSys.bombsExploded).toBe(1);
  });

  it('explodes on a wall, and at the end of its flight time', () => {
    const w = makeWorld([{ x: 280, y: 200, w: 20, h: 200 }]); settle(w, 2);
    select(w, 'bind');
    step(w, [], ['attack']);
    for (let i = 0; i < 60 && w.combatSys.bombsExploded === 0; i++) run(w, 1);
    expect(w.combatSys.bombsExploded).toBe(1);
    expect(w.combatSys.blasts[0].x).toBeLessThan(280);
    const v = makeWorld(); settle(v, 2);
    v.tuning.bindBombGravity = 0; v.tuning.bindBombAngle = 80; // straight up, never lands
    select(v, 'bind');
    step(v, [], ['attack']);
    run(v, 6);
    const life = bombs(v)[0].life;
    let n = 0;
    while (bombs(v).length && n++ < 200) run(v, 1);
    expect(n).toBeGreaterThanOrEqual(Math.floor(life * 60) - 1);
    expect(v.combatSys.bombsExploded).toBe(1);
  });

  it('area blast: every enemy in the radius is bound (and damaged once when a damage is set), the one outside is not', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 330, y: 400 }, { kind: 'dummy', x: 380, y: 400 }, { kind: 'dummy', x: 700, y: 400 }]);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    w.tuning.bombDamage = 10;
    settle(w, 2);
    select(w, 'bind');
    const hp = w.enemies.map((e) => e.hp);
    step(w, [], ['attack']);
    for (let i = 0; i < 90 && w.combatSys.bombsExploded === 0; i++) run(w, 1);
    expect(w.combatSys.bombsExploded).toBe(1);
    const b = w.combatSys.blasts[0];
    expect(b.radius).toBe(sz(64));
    expect(w.enemies[0].bound).toBe(true);
    expect(w.enemies[1].bound).toBe(true);
    expect(w.enemies[2].bound).toBe(false);
    run(w, 20);
    const dmg = 10 * w.tuning.damageMultiplier;
    expect(hp[0] - w.enemies[0].hp).toBeCloseTo(dmg, 5); // direct hit: once, not twice
    expect(hp[1] - w.enemies[1].hp).toBeCloseTo(dmg, 5);
    expect(hp[2] - w.enemies[2].hp).toBe(0);
  });

  it('default blast damage is the old bomb damage (0); binds for 2 s, no stacking, then the enemy acts again', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 340, y: 400 }]);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    settle(w, 2);
    select(w, 'bind');
    const e = w.enemies[0];
    const hp = e.hp;
    step(w, [], ['attack']);
    for (let i = 0; i < 90 && !e.bound; i++) run(w, 1);
    expect(e.bound).toBe(true);
    expect(e.hp).toBe(hp);
    expect(e.bindTimer).toBeLessThanOrEqual(2 * e.def.bindResist + 1e-9);
    // a second bomb on the bound enemy does not add time
    while (w.combat.state === 'attack') run(w, 1);
    step(w, [], ['attack']);
    let maxT = 0;
    for (let i = 0; i < 60; i++) { run(w, 1); maxT = Math.max(maxT, e.bindTimer); }
    expect(maxT).toBeLessThanOrEqual(2 * e.def.bindResist + 1e-9);
    run(w, 150);
    expect(e.bound).toBe(false);
    expect(e.canAct || e.hitstun > 0 || e.stagger > 0).toBe(true);
  });

  it('at most 2 bombs (flying + exploding + binding); the slot of a binding bomb returns when its binds end', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 340, y: 400 }]);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    settle(w, 2);
    select(w, 'bind');
    let max = 0;
    for (let i = 0; i < 120; i++) {
      step(w, [], i % 3 === 0 ? ['attack'] : []);
      max = Math.max(max, w.combatSys.bombsActive);
      expect(w.combatSys.bombsActive).toBeLessThanOrEqual(2);
    }
    expect(max).toBe(2);
    const bound = w.combatSys.blasts.filter((b) => b.state === 'binding');
    expect(bound.length).toBeGreaterThan(0); // the dummy keeps a blast in its binding phase
    // when the dummy's bind ends, the slot comes back
    w.enemies[0].bindTimer = 0;
    run(w, 2);
    expect(w.combatSys.blasts.filter((b) => b.state === 'binding').length).toBe(0);
  });
});
