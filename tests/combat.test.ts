import { describe, expect, it } from 'vitest';
import { ATTACKS, WEAPONS, WEAPON_MOVES, buildDashAttack, totalFrames } from '../src/combat/AttackData';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import { clipSocket } from '../src/animation/PoseQuery';
import { CLIPS } from '../src/animation/Clips';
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
  it('four weapons (no whip) in order, S next / A previous, wrapping around', () => {
    const w = makeWorld();
    expect(WEAPONS).toEqual(['sword', 'spear', 'needle', 'bind']);
    expect(WEAPONS as string[]).not.toContain('whip');
    expect(Object.values(ATTACKS).some((a) => (a.weapon as string) === 'whip')).toBe(false);
    expect(w.combat.weapon).toBe('sword');
    step(w, [], ['prevWeapon']);
    expect(w.combat.weapon).toBe('bind');
    step(w, [], ['nextWeapon']);
    step(w, [], ['nextWeapon']);
    expect(w.combat.weapon).toBe('spear');
    for (let i = 0; i < 3; i++) step(w, [], ['nextWeapon']);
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
    expect(w.combat.weapon).toBe('spear');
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

  it('every weapon has ground, air and dash moves with valid data; all but the bomb have a charge', () => {
    for (const id of WEAPONS) {
      const m = WEAPON_MOVES[id];
      expect(m.ground.length).toBeGreaterThan(0);
      expect(m.charge === null).toBe(id === 'bind');
      const dash = buildDashAttack(id, DEFAULT_TUNING, 620, false);
      for (const a of [ATTACKS[m.ground], ATTACKS[m.air], dash, ...(m.charge ? [ATTACKS[m.charge]] : [])]) {
        expect(a).toBeDefined();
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
  it('spear charge is a piercing dash', () => {
    const w = dummyWorld(320);
    selectWeapon(w, 'spear');
    const x0 = w.player.cx;
    xHold(w, 60);
    run(w, 40);
    expect(w.player.cx - x0).toBeGreaterThan(100);
    expect(w.player.cx).toBeGreaterThan(w.enemies[0].box.x + w.enemies[0].box.w); // passed through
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

  it('holding X with the bomb does nothing (no charge); release still throws nothing extra', () => {
    const w = makeWorld();
    selectWeapon(w, 'bind');
    step(w, [], ['attack']);
    for (let i = 0; i < 70; i++) step(w, ['attack']);
    expect(w.combat.charging).toBe(false);
    expect(w.combat.chargeFrames).toBe(0);
    step(w, [], [], ['attack']);
    run(w, 5);
    expect(w.combat.attack?.kind ?? 'none').not.toBe('charge');
    expect(w.combatSys.projectiles.filter((p) => p.team === 'player').length).toBeLessThanOrEqual(1);
  });

  it('bind bomb flies in a parabola (rises, then falls) using the tuning speed / angle / gravity', () => {
    const w = makeWorld();
    selectWeapon(w, 'bind');
    step(w, [], ['attack']);
    const pr = (() => { for (let i = 0; i < 20; i++) { const q = w.combatSys.projectiles.find((p) => p.team === 'player'); if (q) return q; run(w, 1); } return undefined; })();
    expect(pr).toBeDefined();
    expect(pr!.gravity).toBe(w.tuning.bindBombGravity);
    const rad = (w.tuning.bindBombAngle * Math.PI) / 180;
    expect(pr!.vx).toBeCloseTo(w.tuning.bindBombSpeed * Math.cos(rad), 0);
    expect(pr!.vy).toBeLessThan(0);
    const ys: number[] = [];
    for (let i = 0; i < 40 && w.combatSys.projectiles.includes(pr!); i++) { ys.push(pr!.y); run(w, 1); }
    const top = Math.min(...ys);
    expect(top).toBeLessThan(ys[0] - 5); // went up
    expect(ys[ys.length - 1]).toBeGreaterThan(top + 5); // and came down
  });

  it('flipping: the bomb and needle go left when facing left', () => {
    for (const wpn of ['bind', 'needle'] as const) {
      const w = makeWorld();
      selectWeapon(w, wpn);
      step(w, ['left']);
      step(w, [], ['attack']);
      run(w, 10);
      const pr = w.combatSys.projectiles.find((p) => p.team === 'player');
      expect(pr, wpn).toBeDefined();
      expect(pr!.vx, wpn).toBeLessThan(0);
    }
  });

  it('needle spawns at the hand joint (not the body centre)', () => {
    const w = makeWorld();
    selectWeapon(w, 'needle');
    step(w, [], ['attack']);
    let pr;
    for (let i = 0; i < 20 && !pr; i++) { run(w, 1); pr = w.combatSys.projectiles.find((p) => p.team === 'player'); }
    expect(pr).toBeDefined();
    // the LEFT hand, in front of the body and above the hips
    const c = CLIPS.needle;
    const h = clipSocket('needle', c.impact!, 'handL');
    // (the needle may already have flown one tick: 660 px/s / 60)
    expect(Math.abs(pr!.x - (w.player.cx + h.x))).toBeLessThanOrEqual(Math.abs(pr!.vx) / 60 + 0.5);
    expect(pr!.x - w.player.cx).toBeGreaterThan(8);
    expect(pr!.y).toBeLessThan(w.player.box.y + w.player.box.h);
  });

  it('spear: one thrust; the pull-back (recovery) deals no damage and is not a second attack', () => {
    const w = dummyWorld(250, 'dummy');
    selectWeapon(w, 'spear');
    expect(ATTACKS.spear1.next).toBeFalsy();
    const e = w.enemies[0];
    const hp0 = e.hp;
    step(w, [], ['attack']);
    const a = w.combat.attack!;
    let hits = 0, prev = hp0;
    for (let i = 0; i < totalFrames(a) + 4; i++) {
      run(w, 1);
      if (e.hp < prev) { hits++; prev = e.hp; if (w.combat.frame > a.startup + a.active) throw new Error('damage in recovery'); }
    }
    expect(hits).toBe(1);
  });

  it('charge spear really moves through collision: a wall stops the rush', () => {
    const w = makeWorld([{ x: 300, y: 300, w: 20, h: 100 }]);
    selectWeapon(w, 'spear');
    xHold(w, 60);
    for (let i = 0; i < 30; i++) {
      run(w, 1);
      expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(300.01);
    }
  });

  it('charge spear rush distance follows the tuning (not a teleport: moves over several frames)', () => {
    const w = dummyWorld(800);
    selectWeapon(w, 'spear');
    const x0 = w.player.cx;
    xHold(w, 60);
    const xs: number[] = [];
    let after = false;
    for (let i = 0; i < 30; i++) { run(w, 1); xs.push(w.player.cx); after ||= w.leavesAfterImages(); }
    expect(after).toBe(true); // afterimages during the rush
    const steps = xs.map((x, i) => x - (i ? xs[i - 1] : x0));
    expect(Math.max(...steps)).toBeLessThan(w.tuning.spearChargeDistance / 3);
    expect(steps.slice(0, 3).every((d) => Math.abs(d) < 0.01)).toBe(true); // the pull-back stands still
    expect(w.player.cx - x0).toBeGreaterThan(w.tuning.spearChargeDistance * 0.7);
    expect(w.player.cx - x0).toBeLessThan(w.tuning.spearChargeDistance * 1.3);
  });

  it('sword charge slams the ground: a ground-impact event fires once', () => {
    const w = makeWorld();
    const got: { x: number; y: number }[] = [];
    w.combat.onGroundImpact.push((x, y) => got.push({ x, y }));
    xHold(w, 60);
    run(w, 40);
    expect(got.length).toBe(1);
    expect(got[0].y).toBeCloseTo(w.player.box.y + w.player.box.h, 0);
    expect(got[0].x).toBeGreaterThan(w.player.cx);
  });

  /** Charge on the ground, jump while holding X, release in the air. */
  const airRelease = (w: GameWorld) => {
    step(w, [], ['attack']);
    for (let i = 0; i < 60; i++) step(w, ['attack']);
    run(w, 1, ['jump', 'attack'], ['jump']);
    run(w, 8, ['jump', 'attack']);
    expect(w.player.grounded).toBe(false);
    step(w, ['jump'], [], ['attack']);
  };

  it('air charged sword: released in the air, holds the height through wind-up and hit, then falls', () => {
    const w = makeWorld();
    airRelease(w);
    run(w, 1, ['jump']);
    const a = w.combat.attack!;
    expect(a.id).toBe('swordChargeAir');
    const y0 = w.player.box.y;
    while (w.combat.state === 'attack' && w.combat.frame < a.startup + a.active - 1) {
      run(w, 1, ['jump']);
      expect(w.player.box.y).toBeCloseTo(y0, 5);
    }
    run(w, 30);
    expect(w.player.box.y).toBeGreaterThan(y0 + 5); // falls afterwards
    expect(a.damage).toBe(ATTACKS.swordCharge.damage);
  });

  it('air charged spear: the rush runs along the air at the same height, a wall stops it', () => {
    const w = makeWorld();
    selectWeapon(w, 'spear');
    const x0 = w.player.cx;
    airRelease(w);
    run(w, 1, ['jump']);
    expect(w.combat.attack?.id).toBe('spearChargeAir');
    const y0 = w.player.box.y;
    let after = false;
    while (w.combat.state === 'attack' && w.combat.frame < w.combat.attack!.startup + w.combat.attack!.active - 1) {
      run(w, 1); after ||= w.leavesAfterImages();
      expect(w.player.box.y).toBeCloseTo(y0, 5);
    }
    expect(after).toBe(true);
    expect(w.player.cx - x0).toBeGreaterThan(w.tuning.spearChargeDistance * 0.7);
    const w2 = makeWorld([{ x: 300, y: 200, w: 20, h: 200 }]);
    selectWeapon(w2, 'spear');
    airRelease(w2);
    for (let i = 0; i < 40; i++) { run(w2, 1); expect(w2.player.box.x + w2.player.box.w).toBeLessThanOrEqual(300.01); }
  });

  it('no air charge for the needle (and none for the bomb)', () => {
    const w = makeWorld();
    selectWeapon(w, 'needle');
    airRelease(w);
    run(w, 2, ['jump']);
    expect(w.combat.attack?.kind ?? 'none').not.toBe('charge');
    expect(WEAPON_MOVES.needle.chargeAir).toBeNull();
    expect(WEAPON_MOVES.bind.chargeAir).toBeNull();
  });

  it('sword combo: three distinct hits, each damages once', () => {
    const w = dummyWorld(240, 'dummy');
    const e = w.enemies[0];
    const ids: string[] = [];
    let hits = 0, prev = e.hp;
    step(w, [], ['attack']);
    for (let i = 0; i < 90; i++) {
      if (i % 6 === 0) step(w, [], ['attack']); else run(w, 1);
      const id = w.combat.attack?.id;
      if (id && ids[ids.length - 1] !== id) ids.push(id);
      if (ids.length > 3) break; // a new combo started
      if (e.hp < prev) { hits++; prev = e.hp; }
    }
    expect(ids.slice(0, 3)).toEqual(['sword1', 'sword2', 'sword3']);
    expect(hits).toBe(3);
    const r = (id: string) => ATTACKS[id].arc!.r;
    expect(r('sword1')).toBeLessThan(r('sword2'));
    expect(r('sword2')).toBeLessThan(r('sword3'));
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

describe('dash attack (X during a ground / air dash)', () => {
  /** Start a ground dash to the right and hold C for n frames. */
  const groundDash = (w: GameWorld, n = 3) => {
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, n, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
  };
  /** Jump, then air dash to the right (C held). */
  const airDash = (w: GameWorld) => {
    run(w, 1, ['jump'], ['jump']);
    run(w, 8, ['jump']);
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 2, ['right', 'dash']);
    expect(w.player.move).toBe('airDash');
  };
  const total = (w: GameWorld) => totalFrames(w.combat.attack!);

  it('settings live in the tuning: 150% damage, 130% range, 0.2s active, 0.08s delay', () => {
    const t = DEFAULT_TUNING;
    expect([t.dashAttackDamageMul, t.dashAttackRangeMul, t.dashAttackDuration, t.dashAttackRecovery]).toEqual([1.5, 1.3, 0.2, 0.08]);
    for (const id of WEAPONS) {
      const base = ATTACKS[WEAPON_MOVES[id].ground];
      const d = buildDashAttack(id, t, 620, false);
      expect(d.kind).toBe('dash');
      expect(d.active).toBe(12);
      expect(d.recovery).toBe(5);
      expect(d.damage).toBeCloseTo(base.damage * 1.5);
      expect(d.pierce).toBe(false);
      expect(d.hitboxes.length).toBe(base.hitboxes.length);
      d.hitboxes.forEach((b, i) => {
        expect(b.w).toBeCloseTo(base.hitboxes[i].w * 1.3);
        expect(b.h).toBeCloseTo(base.hitboxes[i].h * 1.3);
      });
      if (base.projectile) {
        expect(d.projectile!.damage).toBeCloseTo(base.projectile.damage * 1.5);
        expect(d.projectile!.radius).toBeCloseTo(base.projectile.radius * 1.3);
        expect(d.projectile!.speed * d.projectile!.life).toBeCloseTo(base.projectile.speed * base.projectile.life * 1.3);
      }
    }
    // the sword's is a wide forward slash
    const sw = buildDashAttack('sword', t, 620, false);
    expect(sw.arc!.to - sw.arc!.from).toBeGreaterThanOrEqual(150);
    // changing the setting changes the attack
    const longer = buildDashAttack('sword', { ...t, dashAttackDuration: 0.4, dashAttackDamageMul: 2 }, 620, false);
    expect(longer.active).toBe(24);
    expect(longer.damage).toBe(20);
  });

  it('ground: X during a dash starts the dash attack, rushes forward, then stops with no slide', () => {
    const w = makeWorld();
    groundDash(w);
    const started = w.combat.attacksStarted;
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    expect(w.combat.attacksStarted).toBe(started + 1); // no normal attack on top of it
    expect(w.player.move).not.toBe('dash'); // the dash state ended; the attack's rush owns the speed
    expect(w.player.dashAttackUsed).toBe(true);
    expect(w.leavesAfterImages()).toBe(true);
    // rush at dash speed during startup + active, C released (the attack still completes)
    const a = w.combat.attack!;
    let x = w.player.box.x;
    run(w, 2, []);
    expect(w.player.box.x - x).toBeCloseTo(2 * w.tuning.dashSpeed / 60, 0);
    expect(w.combat.attack?.kind).toBe('dash');
    expect(w.player.invulnerable).toBe(false); // no invulnerability
    while (w.combat.frame < a.startup + a.active) { expect(w.leavesAfterImages()).toBe(true); run(w, 1); }
    // recovery and after: no rush, no slide
    x = w.player.box.x;
    run(w, a.recovery + 2);
    expect(w.combat.state).toBe('none');
    expect(Math.abs(w.player.box.x - x)).toBeLessThanOrEqual(w.tuning.dashSpeed / 60 + 0.01); // at most the tick it ended
    x = w.player.box.x;
    run(w, 3);
    expect(w.player.box.x).toBe(x);
    expect(w.player.move).toBe('idle');
    // after the attack, normal run speed at once
    run(w, 1, ['right']);
    expect(w.player.vel.x).toBe(w.tuning.runSpeed);
  });

  it('air: X during an air dash starts the dash attack, holds the height, then falls normally', () => {
    const w = makeWorld();
    airDash(w);
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    expect(w.combat.attack?.lunge).toBe(w.tuning.airDashSpeed);
    expect(w.player.move).not.toBe('airDash');
    const a = w.combat.attack!;
    const y0 = w.player.box.y;
    let x = w.player.box.x;
    while (w.combat.frame < a.startup + a.active) run(w, 1);
    expect(w.player.box.x - x).toBeGreaterThan(w.tuning.airDashSpeed * 0.15);
    expect(Math.abs(w.player.box.y - y0)).toBeLessThan(6); // the rush keeps the height
    run(w, a.recovery + 1);
    expect(w.combat.state).toBe('none');
    // normal air control: no arrow, no horizontal speed (no dash momentum kept)
    x = w.player.box.x;
    run(w, 2);
    expect(w.player.box.x).toBe(x);
    expect(w.player.dashJump).toBe(false);
    until(w, () => w.player.grounded, 200);
    expect(w.player.grounded).toBe(true);
  });

  it('one dash attack per dash; a new press of C allows a new one', () => {
    const w = makeWorld();
    groundDash(w);
    step(w, ['right', 'dash'], ['attack']);
    const n = w.combat.attacksStarted;
    // X again during the dash attack: nothing new while it runs, C held does not restart a dash
    step(w, ['right', 'dash'], ['attack']);
    run(w, total(w) + 2, ['right', 'dash']);
    expect(w.player.move).not.toBe('dash');
    expect(w.combat.attacksStarted).toBeLessThanOrEqual(n + 1);
    expect(w.combat.attack?.kind ?? 'none').not.toBe('dash');
    run(w, 10);
    // new dash: new dash attack
    groundDash(w);
    expect(w.player.dashAttackUsed).toBe(false);
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
  });

  it('after the dash attack: C still held and dash time left -> back to the dash; never extends the max dash time', () => {
    const w = makeWorld();
    w.tuning.dashDuration = 1.5; // long max so time is left after the attack
    groundDash(w, 1);
    const maxF = Math.round(w.tuning.dashDuration * 60);
    let dashTicks = 2; // the start tick + 1 held tick
    step(w, ['right', 'dash'], ['attack']);
    const a = w.combat.attack!;
    for (let i = 0; i < totalFrames(a) + 1; i++) run(w, 1, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
    // keep holding: the dash ends no later than the original max time (attack time counted)
    let n = 0;
    while (w.player.move === 'dash' && n < 400) { run(w, 1, ['right', 'dash']); n++; }
    dashTicks += totalFrames(a) + 1 + n;
    expect(dashTicks).toBeLessThanOrEqual(maxF + 3);
    // C released at the end of the attack: normal movement
    const w2 = makeWorld();
    w2.tuning.dashDuration = 1.5;
    groundDash(w2, 1);
    step(w2, ['right', 'dash'], ['attack']);
    run(w2, totalFrames(w2.combat.attack!) + 1, []);
    expect(w2.player.move).toBe('idle');
  });

  it('X during a dash jump is the normal air attack', () => {
    const w = makeWorld();
    groundDash(w);
    step(w, ['right', 'dash', 'jump'], ['jump']);
    run(w, 4, ['right', 'jump']);
    expect(w.player.dashJump).toBe(true);
    step(w, ['right', 'jump'], ['attack']);
    expect(w.combat.attack?.kind).toBe('air');
  });

  it('150% damage, one hit per enemy, no pierce: the rush stops at the first enemy', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 290, y: 400 }, { kind: 'dummy', x: 315, y: 400 }]);
    w.flags.aiStop = true;
    settle(w, 2);
    const [e1, e2] = w.enemies;
    const hp1 = e1.hp, hp2 = e2.hp;
    groundDash(w, 1);
    step(w, ['right', 'dash'], ['attack']);
    run(w, total(w) + 2);
    expect(hp1 - e1.hp).toBe(15); // sword basic 10 x 1.5
    expect(e2.hp).toBe(hp2); // the enemy behind is not reached
    expect(w.combat.hitsLanded).toBe(1);
  });

  it('terrain still blocks the rush', () => {
    const w = makeWorld([{ x: 260, y: 300, w: 40, h: 100 }]);
    settle(w, 2);
    run(w, 1, ['right', 'dash'], ['dash']);
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    run(w, total(w) + 2);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(260 + 0.01);
  });

  it('every weapon has a dash attack; needle fires two needles', () => {
    for (const id of WEAPONS) {
      const w = makeWorld();
      selectWeapon(w, id);
      groundDash(w);
      const before = w.combatSys.projectiles.length;
      step(w, ['right', 'dash'], ['attack']);
      expect(w.combat.attack?.kind, id).toBe('dash');
      run(w, 3);
      if (id === 'needle') expect(w.combatSys.projectiles.length - before).toBe(2);
      if (id === 'bind') expect(w.combatSys.projectiles.length - before).toBe(1);
    }
  });
});

describe('attack animation sync (hit pose = hitbox = slash effect)', () => {
  it('every attack has its clip; the clip reaches its hit pose on the frame the hitbox starts', async () => {
    const { CLIPS, attackClipTime } = await import('../src/animation/Clips');
    const all = [...Object.values(ATTACKS), ...WEAPONS.map((id) => buildDashAttack(id, DEFAULT_TUNING, 620, false))];
    for (const a of all) {
      const c = CLIPS[a.clip];
      expect(c, a.clip).toBeDefined();
      expect(c.impact, a.clip).toBeDefined();
      const total = totalFrames(a);
      expect(attackClipTime(c, a.startup / total, a.startup / total)).toBeCloseTo(c.impact!, 6);
      expect(attackClipTime(c, 0, a.startup / total)).toBe(0);
      expect(attackClipTime(c, 1, a.startup / total)).toBeCloseTo(1, 6);
    }
  });

  it('in play: the slash effect and the hitbox appear on the same tick, when the clip is at its hit pose', async () => {
    const { CLIPS, attackClipTime } = await import('../src/animation/Clips');
    for (const start of ['ground', 'dash'] as const) {
      // no enemy: the dash attack clears its box on its first hit (no pierce), which would hide it here
      const w = start === 'dash' ? makeWorld() : dummyWorld(260, 'infiniteDummy');
      if (start === 'dash') { run(w, 1, ['right', 'dash'], ['dash']); step(w, ['right', 'dash'], ['attack']); }
      else step(w, [], ['attack']);
      const a = w.combat.attack!;
      let fxTick = -1, boxTick = -1, impactTick = -1;
      for (let i = 0; i < 30 && w.combat.attack; i++) {
        // state after tick i: what the renderer shows this frame
        const u = w.combat.upperAnim()!;
        const ct = attackClipTime(CLIPS[u.clip], u.t, u.startupT);
        if (impactTick < 0 && ct >= CLIPS[u.clip].impact! - 1e-6) impactTick = i;
        if (boxTick < 0 && w.combat.hitbox.rects.length) boxTick = i;
        const before = w.fx.slashes.length + w.fx.sprites.length;
        run(w, 1);
        if (fxTick < 0 && w.fx.slashes.length + w.fx.sprites.length > before) fxTick = i + 1;
      }
      expect(a.arc, start).toBeDefined();
      expect(boxTick, start).toBeGreaterThanOrEqual(0);
      // the frame that first shows the hitbox also shows the new slash effect and the hit pose
      expect(boxTick, start).toBe(impactTick);
      expect(fxTick, start).toBe(boxTick);
    }
  });
});

describe('sword: walking slash vs standing combo', () => {
  it('X while ←/→ is held: one walking slash, she keeps walking at full speed, never the combo', () => {
    const w = makeWorld(); settle(w, 2);
    run(w, 4, ['right']);
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) {
      step(w, ['right'], i % 5 === 0 ? ['attack'] : []);
      const id = w.combat.attack?.id;
      if (id && ids[ids.length - 1] !== id) ids.push(id);
      if (w.combat.attack) expect(w.player.vel.x).toBeCloseTo(w.tuning.runSpeed, 3);
    }
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids)).toEqual(new Set(['swordWalk']));
    expect(ATTACKS.swordWalk.damage).toBe(ATTACKS.sword1.damage);
    expect(ATTACKS.swordWalk.next).toBeUndefined();
  });

  it('standing still: the 3-hit combo; moving at the next press gives the walking slash instead', () => {
    const w = makeWorld(); settle(w, 2);
    const ids: string[] = [];
    for (let i = 0; i < 60; i++) {
      step(w, [], i % 4 === 0 && i < 40 ? ['attack'] : []);
      const id = w.combat.attack?.id;
      if (id && ids[ids.length - 1] !== id) ids.push(id);
    }
    expect(ids.slice(0, 3)).toEqual(['sword1', 'sword2', 'sword3']);
    const m = makeWorld(); settle(m, 2);
    step(m, [], ['attack']);
    let got = '';
    for (let i = 0; i < 30 && !got; i++) { step(m, ['right'], i % 3 === 0 ? ['attack'] : []); if (m.combat.attack && m.combat.attack.id !== 'sword1') got = m.combat.attack.id; }
    expect(got).toBe('swordWalk');
  });
});

