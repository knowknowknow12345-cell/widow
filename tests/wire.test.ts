import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/Actions';
import { makeWorld, playerInsideTerrain, run, settle, step, until } from './helpers';

/** Fire the wire with the given arrow keys held. */
const fire = (w: ReturnType<typeof makeWorld>, dirs: Action[]) => step(w, dirs, ['wire']);

describe('wire: direction and targeting', () => {
  it('no arrow key: fires in the facing direction', () => {
    const w = makeWorld([{ x: 400, y: 200, w: 40, h: 200 }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('terrain');
    expect(w.thread.dir).toEqual({ x: 1, y: 0 });
  });

  it('3 directions only (←, →, ↑): no diagonal wire (↑ wins over a side arrow); ↓ is ignored, never fires downward', () => {
    const cases: [Action[], number, number][] = [
      [['up'], 0, -1], [['left'], -1, 0], [['right'], 1, 0],
      [['up', 'right'], 0, -1], [['up', 'left'], 0, -1],
      // ↓ is dropped from the direction: ↓ alone = forward (facing right), ↘ = →, ↙ = ←
      [['down'], 1, 0], [['down', 'right'], 1, 0], [['down', 'left'], -1, 0],
    ];
    for (const [keys, x, y] of cases) {
      const w = makeWorld();
      fire(w, keys);
      expect(w.thread.dir.x, keys.join('+')).toBeCloseTo(x, 6);
      expect(w.thread.dir.y, keys.join('+')).toBeCloseTo(y, 6);
      expect(w.thread.dir.y, keys.join('+')).toBeLessThanOrEqual(0);
    }
  });

  it('↑+V reaches a ceiling 300px above; beyond 420 is a miss', () => {
    const near = makeWorld([{ x: 100, y: 0, w: 300, h: 20 }]); // bottom at y=20; player head ≈ 346
    fire(near, ['up']);
    expect(near.thread.lastResult).toBe('terrain');
    const far = makeWorld([{ x: 100, y: -200, w: 300, h: 20 }]);
    fire(far, ['up']);
    expect(far.thread.lastResult).toBe('miss');
    expect(far.thread.phase).toBe('idle');
  });

  it('noThread surfaces cannot be grabbed', () => {
    const w = makeWorld([{ x: 400, y: 200, w: 40, h: 200, noThread: true }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('miss');
  });

  it('enemies behind terrain are not targeted', () => {
    const w = makeWorld([{ x: 300, y: 250, w: 16, h: 150 }], [{ kind: 'dummy', x: 360, y: 400 }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('terrain');
  });

  it('nearest valid target wins (enemy before wall)', () => {
    const w = makeWorld([{ x: 500, y: 200, w: 40, h: 200 }], [{ kind: 'dummy', x: 320, y: 400 }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('enemy');
  });

  it('aim tolerance: an enemy slightly off the ray is still caught', () => {
    const w = makeWorld([], [{ kind: 'flyer', x: 330, y: 330 }]);
    w.flags.aiStop = true;
    settle(w, 1);
    const e = w.enemies[0];
    // place the flyer just above the horizontal line from the player's chest
    const oy = w.player.cy - 6;
    e.box.y = oy - e.box.h - w.tuning.wireAimTolerance + 4;
    fire(w, []);
    expect(w.thread.lastResult).toBe('enemy');
  });
});

describe('wire: terrain travel', () => {
  it('travels fast (≈1100 px/s), stops at the surface, never tunnels', () => {
    const w = makeWorld([{ x: 560, y: 200, w: 8, h: 200 }]);
    const x0 = w.player.cx;
    fire(w, []);
    let maxV = 0;
    const n = until(w, () => { maxV = Math.max(maxV, Math.abs(w.player.vel.x)); return w.thread.phase === 'idle'; }, 120);
    expect(n).toBeGreaterThan(0);
    expect(maxV).toBeGreaterThan(900);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(560 + 1e-6);
    expect(w.player.cx).toBeGreaterThan(x0 + 300);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('an obstacle in the path stops the travel (blocked) without tunnelling', () => {
    // anchor on the wall; a low block on the floor passes under the ray but stops the body
    const w = makeWorld([{ x: 580, y: 100, w: 20, h: 300 }, { x: 400, y: 370, w: 6, h: 30 }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('terrain');
    until(w, () => w.thread.phase === 'idle', 120);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(400 + 1e-6);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('Z during the wire cancels into a jump; no horizontal inertia, arrows take over at once', () => {
    const w = makeWorld([{ x: 590, y: 200, w: 20, h: 200 }]);
    fire(w, []);
    run(w, 8);
    expect(w.thread.phase).toBe('travel');
    step(w, [], ['jump']);
    expect(w.thread.phase).toBe('idle');
    expect(w.player.vel.y).toBeLessThan(0);
    run(w, 1, ['jump']);
    expect(w.player.vel.x).toBe(0);
    run(w, 1, ['jump', 'left']);
    expect(w.player.vel.x).toBe(-w.tuning.runSpeed);
  });

  it('arrival on terrain leaves no slide; control is immediate', () => {
    const w = makeWorld([{ x: 560, y: 200, w: 8, h: 200 }]);
    fire(w, []);
    until(w, () => w.thread.phase === 'idle', 120);
    expect(w.player.vel.x).toBe(0);
    const x = w.player.cx;
    run(w, 3);
    expect(Math.abs(w.player.cx - x)).toBeLessThan(0.5);
    // it hangs on the wall: the away arrow no longer lets go (request), ↑ climbs at once
    expect(w.player.move).toBe('wallCling');
    run(w, 1, ['left']);
    expect(w.player.move).toBe('wallCling');
    expect(w.player.vel.x).toBe(0);
    const y = w.player.box.y;
    run(w, 1, ['up']);
    expect(w.player.box.y - y).toBeCloseTo(-w.tuning.wallClimbUpSpeed / 60, 3);
  });
});

describe('wire: enemy chase + spin slash', () => {
  const enemyWorld = (kind: 'dummy' | 'elite' | 'boss' = 'dummy', x = 420) => {
    const w = makeWorld([], [{ kind, x, y: 400 }]);
    w.flags.aiStop = true;
    return w;
  };

  it('chases to the enemy, spins automatically (no X), deals 25 damage', () => {
    const w = enemyWorld();
    const e = w.enemies[0];
    const hp0 = e.hp;
    fire(w, []);
    expect(w.thread.lastResult).toBe('enemy');
    const n = until(w, () => w.thread.phase === 'spin', 60);
    expect(n).toBeGreaterThan(0);
    expect(Math.abs(w.player.cx - e.cx)).toBeLessThan(60);
    until(w, () => w.thread.phase === 'idle', 60);
    expect(hp0 - e.hp).toBeCloseTo(25 * w.tuning.damageMultiplier, 5);
    expect(w.thread.spins).toBe(1);
  });

  it('control returns immediately after the spin (no drift without input)', () => {
    const w = enemyWorld();
    fire(w, []);
    until(w, () => w.thread.phase === 'spin', 60);
    until(w, () => w.thread.phase === 'idle', 60);
    expect(w.player.vel.x).toBe(0);
    run(w, 1, ['left']);
    expect(w.player.vel.x).toBe(-w.tuning.runSpeed);
  });

  it('spin invulnerability lasts only during the spin (10 frames = 10/60 s) and cannot be chained', () => {
    const w = enemyWorld();
    fire(w, []);
    until(w, () => w.thread.phase === 'spin', 60);
    expect(w.player.spinInvuln).toBeGreaterThan(0);
    expect(w.player.invulnerable).toBe(true);
    let spinFrames = 0, guard = 0;
    while (w.thread.phase === 'spin' && guard++ < 80) {
      const frozen = w.time.hitstopFrames > 0; // hitstop pauses game time (and the spin)
      run(w, 1);
      if (!frozen) spinFrames++;
    }
    expect(spinFrames).toBe(10);
    expect(w.player.spinInvuln).toBe(0);
    // re-fire immediately: on cooldown, nothing happens
    fire(w, []);
    expect(w.thread.phase).toBe('idle');
    expect(w.player.spinInvuln).toBe(0);
  });

  it('player is not hurt during the spin', () => {
    const w = enemyWorld();
    fire(w, []);
    until(w, () => w.thread.phase === 'spin', 60);
    const hp = w.player.hp;
    expect(w.combatSys.hurtPlayer(20, w.player.cx + 10)).toBe('ignored');
    expect(w.player.hp).toBe(hp);
  });

  it('target dies mid-chase → aborts safely, no spin', () => {
    const w = enemyWorld('dummy', 600);
    fire(w, []);
    run(w, 5);
    expect(w.thread.phase).toBe('chase');
    w.enemies[0].hp = 0;
    w.enemies[0].alert = 'down';
    run(w, 2);
    expect(w.thread.phase).toBe('idle');
    expect(w.thread.lastAbort).toBe('targetDown');
    expect(Number.isFinite(w.player.vel.x)).toBe(true);
  });

  it('a low obstacle on the chase path → aborts (targetHidden or blocked)', () => {
    const w = makeWorld([{ x: 420, y: 374, w: 8, h: 26 }], [{ kind: 'dummy', x: 560, y: 400 }]);
    w.flags.aiStop = true;
    fire(w, []);
    expect(w.thread.lastResult).toBe('enemy');
    until(w, () => w.thread.phase === 'idle', 60);
    expect(['targetHidden', 'blocked']).toContain(w.thread.lastAbort);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('player hit during the chase aborts the wire', () => {
    const w = enemyWorld('dummy', 600);
    fire(w, []);
    run(w, 4);
    w.combatSys.hurtPlayer(5, w.player.cx + 20);
    run(w, 1);
    expect(w.thread.phase).toBe('idle');
    expect(w.thread.lastAbort).toBe('hurt');
  });

  it('boss is not force-staggered by the spin', () => {
    const w = enemyWorld('boss', 440);
    const boss = w.enemies[0];
    fire(w, []);
    until(w, () => w.thread.phase === 'idle', 90);
    expect(w.thread.spins).toBe(1);
    expect(boss.stagger).toBe(0);
    expect(boss.hp).toBeLessThan(boss.def.hp);
  });
});

describe('wire: cooldown', () => {
  it('enemy wire: 1.5s cooldown starts on press; HUD ready flash when it ends', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 320, y: 400 }]);
    w.flags.aiStop = true;
    fire(w, []);
    expect(w.thread.lastResult).toBe('enemy');
    expect(w.thread.cooldown).toBeCloseTo(1.5 - 0, 1);
    until(w, () => w.thread.phase === 'idle', 120);
    let flashed = false;
    for (let i = 0; i < 100; i++) { run(w, 1); if (w.thread.readyFlash > 0) flashed = true; }
    expect(w.thread.cooldown).toBe(0);
    expect(flashed).toBe(true);
  });

  it('terrain wire: no cooldown (fire again as soon as the last one ends)', () => {
    const w = makeWorld([{ x: 400, y: 200, w: 40, h: 200 }]);
    fire(w, []);
    expect(w.thread.lastResult).toBe('terrain');
    expect(w.thread.cooldown).toBe(0);
    fire(w, ['left']); // still travelling: a second wire cannot start mid-move
    expect(w.thread.fired).toBe(1);
    until(w, () => w.thread.phase === 'idle', 120);
    fire(w, ['up']);
    expect(w.thread.fired).toBe(2);
    // the terrain cooldown stays tunable (debug panel)
    const t = makeWorld([{ x: 400, y: 200, w: 40, h: 200 }]);
    t.tuning.wireTerrainCooldown = 1.5;
    fire(t, []);
    expect(t.thread.cooldown).toBeCloseTo(1.5, 1);
  });

  it('a miss uses the shorter miss cooldown', () => {
    const w = makeWorld();
    fire(w, ['up']);
    expect(w.thread.lastResult).toBe('miss');
    expect(w.thread.cooldownTotal).toBeCloseTo(w.tuning.wireMissCooldown);
  });

  it('pressing V during the cooldown does nothing', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 320, y: 400 }]);
    w.flags.aiStop = true;
    fire(w, []);
    until(w, () => w.thread.phase === 'idle', 120);
    const fired = w.thread.fired;
    fire(w, []);
    run(w, 10);
    expect(w.thread.fired).toBe(fired);
  });

  it('debug: no cooldown flag', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 320, y: 400 }]);
    w.flags.aiStop = true;
    w.flags.noWireCooldown = true;
    fire(w, []);
    until(w, () => w.thread.phase === 'idle', 120);
    fire(w, ['left']);
    expect(w.thread.fired).toBe(2);
  });
});

describe('wire: straight line (STAGE 02 명세 9)', () => {
  it('wall to wall, back and forth: every horizontal wire keeps the height it was fired from', () => {
    const w = makeWorld([{ x: 100, y: -200, w: 40, h: 560 }, { x: 440, y: -200, w: 40, h: 560 }]);
    const p = w.player;
    p.placeAt(151, 200);
    p.vel.set(0, 1);
    run(w, 4, ['left']);
    expect(p.move).toBe('wallCling');
    const y = p.box.y;
    for (let i = 0; i < 6; i++) {
      const from = p.clingDir;
      step(w, [], ['wire']);
      expect(until(w, () => p.move === 'wallCling' && p.clingDir === -from, 60), `hop ${i}`).toBeGreaterThan(0);
      expect(p.box.y, `hop ${i}`).toBeCloseTo(y, 6);
    }
  });
});
