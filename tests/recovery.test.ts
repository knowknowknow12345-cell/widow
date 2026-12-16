import { describe, expect, it } from 'vitest';
import { makeWorld, run, settle, step } from './helpers';
import { ATTACKS, buildDashAttack, totalFrames } from '../src/combat/AttackData';
import { SWORD_RECOVERY } from '../src/config/CombatBalance';
import { DEFAULT_TUNING } from '../src/config/Tuning';

// 무기 간소화 및 전투 시스템 개선 — 3. 검 공격 후 경직

type W = ReturnType<typeof makeWorld>;
const hitEnd = (w: W) => { const a = w.combat.attack!; return a.startup + a.active; };

describe('sword recovery table', () => {
  it('the table (60 FPS frames): stiffness is part of the recovery; walking / air attacks have none (request)', () => {
    const spec: Record<string, [number, number]> = {
      sword1: [4, 6], sword2: [4, 6], sword3: [8, 12], swordWalk: [0, 8], swordAir: [0, 10],
      swordDashAttack: [6, 12], swordSpin: [0, 12], swordCharge: [10, 18], swordChargeAir: [10, 18],
    };
    for (const [id, [stiff, rec]] of Object.entries(spec)) {
      expect(SWORD_RECOVERY[id], id).toEqual({ stiff, recovery: rec });
      const a = id === 'swordDashAttack' ? buildDashAttack('sword', DEFAULT_TUNING, 600, false) : ATTACKS[id];
      expect([a.stiff, a.recovery], id).toEqual([stiff, rec]);
      expect(a.cancelFrom, id).toBe(a.startup + a.active + stiff);
    }
    // other weapons have no stiffness
    for (const id of ['needle1', 'needleAir', 'needleCharge', 'bind1', 'bindAir']) expect(ATTACKS[id].stiff, id).toBeUndefined();
  });
});

describe('ground stiffness', () => {
  /** Standing sword1, then hold → from the hit window on. Records vel.x per tick. */
  function slashThenHold(): { w: W; vel: number[]; stiff: boolean[]; inAttack: boolean[] } {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    expect(w.combat.attack?.id).toBe('sword1');
    while (w.combat.frame < hitEnd(w) - 1) run(w, 1);
    const vel: number[] = [], stiff: boolean[] = [], inAttack: boolean[] = [];
    for (let i = 0; i < 14; i++) {
      run(w, 1, ['right']);
      vel.push(w.player.vel.x); stiff.push(w.combat.stiffened); inAttack.push(w.combat.state === 'attack');
    }
    return { w, vel, stiff, inAttack };
  }

  it('stops for exactly 4 frames after the hit window even with → held, then moves at once (recovery still running)', () => {
    const { vel, stiff, inAttack } = slashThenHold();
    expect(stiff.filter(Boolean).length).toBe(4);
    const first = stiff.indexOf(true);
    for (let i = first; i < first + 4; i++) expect(vel[i]).toBe(0);
    // the tick after the stiffness: full run speed, no acceleration ramp, while the recovery (6F) is not over
    const free = first + 4;
    expect(inAttack[free]).toBe(true);
    expect(vel[free + 1]).toBe(DEFAULT_TUNING.runSpeed);
  });

  it('jump / dash / wire do not cancel the stiffness; after it they work', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    while (!w.combat.stiffened) run(w, 1);
    const y = w.player.box.y;
    step(w, ['jump'], ['jump']);
    step(w, ['dash'], ['dash']);
    step(w, [], ['wire']);
    expect(w.player.box.y).toBe(y);
    expect(w.player.move).not.toBe('dash');
    expect(w.thread.fired).toBe(0);
    while (w.combat.stiffened) run(w, 1);
    run(w, 1);
    step(w, ['jump'], ['jump']);
    run(w, 2, ['jump']);
    expect(w.player.box.y).toBeLessThan(y);
  });

  it('walking slash: she never stops (no stiffness), but the next attack still waits for its 8F recovery', () => {
    const w = makeWorld(); settle(w, 2);
    run(w, 3, ['right']);
    run(w, 1, ['right'], ['attack']);
    expect(w.combat.attack?.id).toBe('swordWalk');
    const a = w.combat.attack!;
    let ticks = 1;
    step(w, ['right'], ['attack']); // reserved
    ticks++;
    while (w.combat.attacksStarted === 1 && ticks < 60) {
      expect(w.combat.stiffened).toBe(false);
      expect(w.player.vel.x).toBe(w.tuning.runSpeed);
      run(w, 1, ['right']); ticks++;
    }
    expect(ticks - 1).toBe(totalFrames(a)); // the reserved press fired right after the recovery
    expect(a.recovery).toBe(8);
  });
});

describe('combo and reservation', () => {
  it('a press during the recovery is kept and starts the next hit when the recovery ends', () => {
    const w = makeWorld(); settle(w, 2);
    const ids: string[] = [];
    step(w, [], ['attack']);
    ids.push(w.combat.attack!.id);
    for (let hit = 0; hit < 2; hit++) {
      const a = w.combat.attack!;
      while (w.combat.frame < a.startup + a.active + 1) run(w, 1);
      step(w, [], ['attack']); // reserve during the recovery
      expect(w.combat.attack?.id).toBe(a.id); // not yet
      const startedAt: number[] = [];
      for (let i = 0; i < 30 && w.combat.attack?.id === a.id; i++) { run(w, 1); startedAt.push(w.combat.frame); }
      ids.push(w.combat.attack!.id);
    }
    expect(ids).toEqual(['sword1', 'sword2', 'sword3']);
  });

  it('the next hit starts exactly at the end of the recovery (no earlier)', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    const a = w.combat.attack!;
    step(w, [], ['attack']); // reserved right away
    let ticks = 1;
    while (w.combat.attack?.id === 'sword1') { run(w, 1); ticks++; }
    expect(w.combat.attack?.id).toBe('sword2');
    expect(ticks).toBe(totalFrames(a));
  });

  it('switching weapons does not skip the recovery', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    const a = w.combat.attack!;
    while (w.combat.frame < a.startup + a.active) run(w, 1);
    step(w, [], ['nextWeapon']); // needle
    step(w, [], ['attack']);
    expect(w.combat.attack?.id).toBe('sword1'); // the sword recovery still runs
    while (w.combat.attack?.id === 'sword1') run(w, 1);
    expect(w.combat.attack?.weapon).toBe('needle'); // the reserved press fires after it
  });

  it('leaving the ground during the recovery keeps the rest of it (lockout)', () => {
    const w = makeWorld(); settle(w, 2);
    w.tuning.hitstopScale = 0;
    // charged slash: 18F recovery, the first 10F stiff -> 8F in which she may jump but not attack
    step(w, [], ['attack']);
    for (let i = 0; i < 70; i++) step(w, ['attack']);
    step(w, [], [], ['attack']);
    run(w, 1);
    expect(w.combat.attack?.id).toBe('swordCharge');
    while (w.combat.stiffened || w.combat.frame < hitEnd(w)) run(w, 1);
    const left = totalFrames(w.combat.attack!) - w.combat.frame;
    expect(left).toBeGreaterThan(4);
    step(w, ['jump'], ['jump']);
    run(w, 1, ['jump']);
    expect(w.player.grounded).toBe(false);
    expect(w.combat.state).toBe('none');
    expect(w.combat.lockout).toBeGreaterThan(0);
    step(w, ['jump'], ['attack']);
    expect(w.combat.state).toBe('none'); // still locked out: the press is reserved
    let n = 0;
    while (w.combat.state === 'none' && n++ < 20) run(w, 1, ['jump']);
    expect(n).toBeGreaterThan(1);
    expect(w.combat.attack?.kind).toBe('air'); // the reserved press, after the rest of the recovery
  });
});

describe('air attacks', () => {
  it('air spin: horizontal control never stops (no stiffness); the next air attack waits for the 12F recovery', () => {
    const w = makeWorld(); settle(w, 2);
    w.tuning.hitstopScale = 0;
    run(w, 1, ['jump'], ['jump']);
    run(w, 3, ['jump']);
    step(w, ['right', 'jump'], ['attack']);
    const a = w.combat.attack!;
    expect(a.id).toBe('swordSpin');
    step(w, ['right', 'jump'], ['attack']); // reserved
    let ticks = 2;
    while (w.combat.attacksStarted === 1 && ticks < 60) {
      expect(w.combat.stiffened).toBe(false);
      expect(w.player.vel.x).toBe(w.tuning.runSpeed);
      run(w, 1, ['right', 'jump']); ticks++;
    }
    expect(ticks - 1).toBe(totalFrames(a));
  });

  it('air charged slash keeps its stiffness: no horizontal motion, gravity keeps working', () => {
    const w = makeWorld(); settle(w, 2);
    w.tuning.hitstopScale = 0;
    step(w, [], ['attack']);
    for (let i = 0; i < 60; i++) step(w, ['attack']);
    step(w, ['attack', 'jump'], ['jump']);
    run(w, 3, ['attack', 'jump']);
    step(w, ['jump'], [], ['attack']);
    run(w, 1, ['jump']);
    expect(w.combat.attack?.id).toBe('swordChargeAir');
    while (!w.combat.stiffened) run(w, 1, ['right']);
    const vys: number[] = [];
    while (w.combat.stiffened) {
      run(w, 1, ['right']);
      if (w.combat.stiffened && !w.player.grounded) { expect(w.player.vel.x).toBe(0); vys.push(w.player.vel.y); }
    }
    expect(vys.length).toBeGreaterThan(2);
    for (let i = 1; i < vys.length; i++) expect(vys[i]).toBeGreaterThan(vys[i - 1]); // gravity on
  });
});

describe('dash attack', () => {
  it('rushes during the attack, then 6F stiffness; one per dash (no endless rush)', () => {
    const w = makeWorld(); settle(w, 2);
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 2, ['right', 'dash']);
    step(w, ['right', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    const a = w.combat.attack!;
    let stiffTicks = 0;
    while (w.combat.state === 'attack' && w.combat.attack?.kind === 'dash') {
      run(w, 1, ['right', 'dash'], w.combat.frame % 3 === 0 ? ['attack'] : []);
      if (w.combat.stiffened) { stiffTicks++; expect(w.player.vel.x).toBe(0); }
    }
    expect(stiffTicks).toBe(6);
    expect(a.recovery).toBe(12);
    expect(w.combat.attack?.kind ?? 'none').not.toBe('dash'); // no second dash attack in the same dash
  });
});
