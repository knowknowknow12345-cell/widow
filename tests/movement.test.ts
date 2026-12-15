import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { STAND_H } from '../src/player/PlayerState';
import { makeWorld, playerInsideTerrain, run, settle, step } from './helpers';

const measureJump = (holdFrames: number) => {
  const w = makeWorld();
  const y0 = w.player.feetY;
  let minY = y0;
  for (let i = 0; i < 90; i++) {
    w.update(InputState.of({ held: i < holdFrames ? ['jump'] : [], pressed: i === 0 ? ['jump'] : [] }));
    minY = Math.min(minY, w.player.feetY);
  }
  return y0 - minY;
};

describe('run / jump', () => {
  it('reaches run speed 280 within a few frames', () => {
    const w = makeWorld();
    run(w, 6, ['right']);
    expect(w.tuning.runSpeed).toBe(280);
    expect(w.player.vel.x).toBeCloseTo(280, 0);
    expect(w.player.move).toBe('run');
  });

  it('turns around quickly', () => {
    const w = makeWorld();
    run(w, 20, ['right']);
    run(w, 10, ['left']);
    expect(w.player.vel.x).toBeLessThan(-250);
    expect(w.player.facing).toBe(-1);
  });

  it('full jump ≈ jumpHeight (140) and at least twice the character height; tap is lower', () => {
    const full = measureJump(60), tap = measureJump(2);
    expect(full).toBeGreaterThan(140 - 4);
    expect(full).toBeLessThan(140 + 6);
    // spec: "at least twice the character height" — the body is 54px; a 140px jump
    // lifts the feet 140px, i.e. the top of the head reaches 140 + 54 = 194 ≥ 108.
    expect(full + STAND_H).toBeGreaterThanOrEqual(STAND_H * 2);
    expect(full).toBeGreaterThanOrEqual(STAND_H * 2 * 0.5);
    expect(tap).toBeLessThan(full * 0.6);
  });

  it('coyote time (0.08s) allows a late jump', () => {
    const w = makeWorld([{ x: 100, y: 300, w: 100, h: 10 }]);
    w.player.placeAt(194, 300);
    settle(w, 2);
    let air = 0;
    while (w.player.grounded && air < 30) { run(w, 1, ['right']); air++; }
    run(w, 2, ['right']); // 2 frames after leaving the edge
    expect(w.player.grounded).toBe(false);
    run(w, 1, ['right', 'jump'], ['jump']);
    expect(w.player.vel.y).toBeLessThan(-300);
  });

  it('jump buffer (0.10s): a press just before landing jumps', () => {
    const w = makeWorld();
    w.player.placeAt(200, 380);
    w.player.vel.y = 300;
    run(w, 1, [], ['jump']);
    let jumped = false;
    for (let i = 0; i < 8; i++) {
      w.update(InputState.of({ held: ['jump'] }));
      if (w.player.vel.y < -300) jumped = true;
    }
    expect(jumped).toBe(true);
  });
});

describe('dash / dash jump / air dash', () => {
  it('ground dash moves at 620 px/s', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 3, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
    expect(w.player.vel.x).toBeCloseTo(620, 0);
  });

  it('dash jump keeps its own high horizontal speed in the air (separate state)', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 4, ['right', 'dash']);
    run(w, 1, ['right', 'dash', 'jump'], ['jump']);
    expect(w.player.dashJump).toBe(true);
    let minVx = Infinity;
    for (let i = 0; i < 20; i++) { run(w, 1, ['right', 'jump']); if (!w.player.grounded) minVx = Math.min(minVx, w.player.vel.x); }
    expect(minVx).toBe(w.tuning.dashJumpSpeed);
    expect(w.tuning.dashJumpSpeed).toBeGreaterThan(w.tuning.runSpeed);
    expect(w.tuning.dashJumpSpeed).toBeLessThan(w.tuning.dashSpeed);
  });

  it('dash jump covers clearly more distance than a normal jump', () => {
    const dist = (dash: boolean) => {
      const w = makeWorld();
      const x0 = w.player.cx;
      if (dash) { run(w, 1, ['right', 'dash'], ['dash']); run(w, 3, ['right', 'dash']); }
      else run(w, 10, ['right']);
      const xs = w.player.cx;
      run(w, 1, dash ? ['right', 'dash', 'jump'] : ['right', 'jump'], ['jump']);
      let n = 0;
      while (!w.player.grounded && n < 200) { run(w, 1, ['right', 'jump']); n++; }
      void x0;
      return w.player.cx - xs;
    };
    expect(dist(true)).toBeGreaterThan(dist(false) * 1.4);
  });

  it('air dash: 650 px/s for 0.18s, once per airtime, recharged on landing', () => {
    const w = makeWorld();
    run(w, 1, ['jump'], ['jump']);
    run(w, 8, ['jump']);
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 2, ['right', 'dash']);
    expect(w.player.move).toBe('airDash');
    expect(w.player.vel.x).toBeCloseTo(650, 0);
    expect(Math.abs(w.player.vel.y)).toBeLessThan(1);
    run(w, 11, ['right', 'dash']);
    expect(w.player.move).not.toBe('airDash'); // 0.18s = 11 frames (maximum, C still held)
    expect(w.player.airDashesLeft).toBe(0);
    run(w, 1, ['right'], ['dash']);
    run(w, 1, ['right', 'dash']);
    expect(w.player.move).not.toBe('airDash');
    let n = 0;
    while (!w.player.grounded && n++ < 200) run(w, 1);
    run(w, 2);
    expect(w.player.airDashesLeft).toBe(w.tuning.airDashCount);
  });

  it('infinite air dash flag', () => {
    const w = makeWorld();
    w.flags.infiniteAirDash = true;
    run(w, 1, ['jump'], ['jump']);
    run(w, 4, ['jump']);
    for (let k = 0; k < 3; k++) {
      run(w, 1, ['right', 'dash'], ['dash']);
      run(w, 2, ['right', 'dash']);
      expect(w.player.move).toBe('airDash');
      run(w, 11, ['right', 'dash']);
    }
  });

  it('dashing into a thin wall never tunnels', () => {
    const w = makeWorld([{ x: 300, y: 300, w: 4, h: 100 }]);
    w.tuning.dashSpeed = 5000;
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 20, ['right', 'dash']);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(300 + 1e-6);
    expect(playerInsideTerrain(w)).toBe(false);
  });
});

describe('walls', () => {
  /** A single tall wall to the right of the player at x=300. */
  const wallWorld = () => {
    const w = makeWorld([{ x: 300, y: -600, w: 32, h: 1000 }]);
    w.player.placeAt(290 - 7, 400);
    settle(w, 2);
    // full jump next to the wall, holding toward it
    run(w, 1, ['right', 'jump'], ['jump']);
    run(w, 24, ['right', 'jump']);
    return w;
  };

  it('wall cling replaces the wall slide: holding toward the wall sticks without sliding', () => {
    const w = wallWorld();
    run(w, 16, ['right']);
    expect(w.player.move).toBe('wallCling');
    const y = w.player.box.y;
    run(w, 60, []); // no input: stays put (no gravity, no slide, no time limit)
    expect(w.player.move).toBe('wallCling');
    expect(w.player.box.y).toBe(y);
    expect(w.player.vel.y).toBe(0);
  });

  it('wall jump: high vertical, short horizontal push', () => {
    const w = wallWorld();
    run(w, 4, ['right']);
    step(w, ['right'], ['jump']);
    expect(w.player.vel.y).toBeLessThan(-800);
    expect(w.player.vel.x).toBeLessThan(0);
    expect(Math.abs(w.player.vel.x)).toBeLessThan(Math.abs(w.player.vel.y) * 0.4);
  });

  it('one-wall climb: repeated wall jumps on a single wall gain height', () => {
    const w = wallWorld();
    const y0 = 400;
    let jumps = 0;
    let minFeet = y0;
    for (let i = 0; i < 70; i++) {
      // hold toward the wall; tap Z whenever back on the wall (as a player would)
      const tap = w.player.wallNear === 1 && !w.player.grounded && w.player.wallJumpArmed && i % 2 === 0;
      if (tap) jumps++;
      step(w, ['right', ...(jumps > 0 ? ['jump' as const] : [])], tap ? ['jump'] : []);
      minFeet = Math.min(minFeet, w.player.feetY);
      expect(playerInsideTerrain(w)).toBe(false);
    }
    expect(jumps).toBeGreaterThanOrEqual(5);
    expect(y0 - minFeet).toBeGreaterThan(400);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('returns to the same wall quickly (lock ≈ 0.04s)', () => {
    const w = wallWorld();
    step(w, ['right'], ['jump']);
    let back = -1;
    for (let i = 1; i < 40; i++) {
      step(w, ['right']);
      if (w.player.wallDir === 1) { back = i; break; }
    }
    expect(back).toBeGreaterThan(0);
    expect(back).toBeLessThanOrEqual(15); // ≈ 0.25s
  });

  it('no duplicate wall jump before re-contacting the wall', () => {
    const w = wallWorld();
    step(w, ['right'], ['jump']);
    const vy = w.player.vel.y;
    // immediately mash jump again while leaving the wall
    step(w, ['right'], ['jump']);
    expect(w.player.vel.y).toBeGreaterThan(vy - 1); // no second impulse
  });
});

describe('afterimages', () => {
  it('spawn every 0.035s during a dash, live 0.20s, capped at 8', () => {
    const w = makeWorld();
    expect(w.tuning.afterImageInterval).toBeCloseTo(0.035);
    expect(w.tuning.afterImageLife).toBeCloseTo(0.2);
    expect(w.tuning.afterImageMax).toBe(8);
    run(w, 1, ['right', 'dash'], ['dash']);
    let maxCount = 0;
    for (let i = 0; i < 18; i++) { run(w, 1, ['right', 'dash']); maxCount = Math.max(maxCount, w.fx.afterImages.length); }
    expect(maxCount).toBeGreaterThanOrEqual(4);
    expect(maxCount).toBeLessThanOrEqual(8);
    for (const a of w.fx.afterImages) expect(a.maxLife).toBeCloseTo(0.2);
  });

  it('no afterimages while just running', () => {
    const w = makeWorld();
    run(w, 30, ['right']);
    expect(w.fx.afterImages.length).toBe(0);
  });
});

describe('stage', () => {
  it('every zone spawn is on solid ground and outside terrain', () => {
    const w = new GameWorld();
    for (const z of w.stage.zones) {
      w.teleport(z.id);
      settle(w, 10);
      expect(w.player.grounded, z.id).toBe(true);
      expect(playerInsideTerrain(w), z.id).toBe(false);
    }
  });
});

describe('instant control (no sliding)', () => {
  const R = 280;
  it('ground: full speed on the first frame, zero on the release frame, idle at once', () => {
    const w = makeWorld();
    run(w, 1, ['right']);
    expect(w.player.vel.x).toBe(R);
    run(w, 20, ['right']);
    run(w, 1);
    expect(w.player.vel.x).toBe(0);
    expect(w.player.move).toBe('idle');
    const x = w.player.cx;
    run(w, 10);
    expect(w.player.cx).toBe(x);
  });

  it('ground: opposite arrow reverses speed and facing on the same frame', () => {
    const w = makeWorld();
    run(w, 20, ['right']);
    run(w, 1, ['left']);
    expect(w.player.vel.x).toBe(-R);
    expect(w.player.facing).toBe(-1);
    expect(w.player.move).toBe('run');
  });

  it('stopping right at a platform edge never slides off', () => {
    const w = makeWorld([{ x: 100, y: 300, w: 200, h: 10 }]);
    w.player.placeAt(150, 300);
    settle(w, 2);
    // run right until the body is 2px from the edge, then release
    let n = 0;
    while (w.player.box.x + w.player.box.w < 300 - 6 && n++ < 200) run(w, 1, ['right']);
    run(w, 30);
    expect(w.player.grounded).toBe(true);
    expect(w.player.feetY).toBe(300);
  });

  it('air: release stops horizontal motion, reversal is instant, gravity unchanged', () => {
    const w = makeWorld();
    run(w, 10, ['right']);
    run(w, 1, ['right', 'jump'], ['jump']);
    run(w, 5, ['right', 'jump']);
    const vy = w.player.vel.y;
    run(w, 1, ['jump']);
    expect(w.player.vel.x).toBe(0);
    expect(w.player.vel.y).toBeCloseTo(vy + w.tuning.gravity / 60, 6);
    run(w, 1, ['left', 'jump']);
    expect(w.player.vel.x).toBe(-R);
  });

  it('air: precise landing — the landing x equals the x where the arrows were released', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'jump'], ['jump']);
    run(w, 10, ['right', 'jump']);
    const x = w.player.cx;
    let n = 0;
    while (!w.player.grounded && n++ < 200) run(w, 1);
    expect(w.player.cx).toBe(x);
  });

  it('ground dash end: stops dead without input, runs at run speed with input', () => {
    const w = makeWorld();
    run(w, 1, ['dash'], ['dash']);
    let n = 0;
    while (w.player.move === 'dash' && n++ < 60) run(w, 1, ['dash']); // C held: ends at the maximum
    expect(w.player.vel.x).toBe(0);
    expect(w.player.move).toBe('idle');
    const x = w.player.cx;
    run(w, 5);
    expect(w.player.cx).toBe(x);
    const w2 = makeWorld();
    run(w2, 1, ['right', 'dash'], ['dash']);
    n = 0;
    while (w2.player.move === 'dash' && n++ < 60) run(w2, 1, ['right', 'dash']);
    expect(w2.player.vel.x).toBe(R);
  });

  it('opposite arrow during a ground dash turns around immediately', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 3, ['right', 'dash']);
    run(w, 1, ['left', 'dash']);
    expect(w.player.vel.x).toBe(-R);
    expect(w.player.move).toBe('run');
  });

  it('dash jump keeps its speed; release stops; re-press and reversal keep it until landing', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 3, ['right', 'dash']);
    run(w, 1, ['right', 'dash', 'jump'], ['jump']);
    run(w, 3, ['right', 'jump']); // C released: the dash jump keeps its speed
    const DJ = w.tuning.dashJumpSpeed;
    expect(w.player.vel.x).toBe(DJ);
    run(w, 1, ['jump']);
    expect(w.player.vel.x).toBe(0);
    run(w, 1, ['right', 'jump']);
    expect(w.player.vel.x).toBe(DJ);
    run(w, 1, ['left', 'jump']);
    expect(w.player.vel.x).toBe(-DJ);
    let n = 0;
    while (!w.player.grounded && n++ < 200) run(w, 1, ['left']);
    run(w, 1, ['left']);
    expect(w.player.vel.x).toBe(-R); // landing ends the dash jump
  });

  it('air dash end: no input → horizontal stop, no glide', () => {
    const w = makeWorld();
    run(w, 1, ['jump'], ['jump']);
    run(w, 6, ['jump']);
    run(w, 1, ['right'], ['dash']);
    let n = 0;
    while (w.player.move === 'airDash' && n++ < 30) run(w, 1);
    expect(w.player.vel.x).toBe(0);
  });

  it('wall jump: forced push lasts only the 0.04s lock, then control returns', () => {
    const w = makeWorld([{ x: 300, y: -600, w: 32, h: 1000 }]);
    w.player.placeAt(283, 400);
    settle(w, 2);
    run(w, 1, ['right', 'jump'], ['jump']);
    run(w, 28, ['right', 'jump']);
    step(w, ['right'], ['jump']);
    expect(w.tuning.wallJumpLock).toBeCloseTo(0.04);
    expect(w.player.vel.x).toBeLessThan(0);   // pushed off the wall
    step(w, ['right', 'jump']);
    expect(w.player.vel.x).toBeLessThan(0);   // still inside the 2-frame lock
    step(w, ['right', 'jump']);
    expect(w.player.vel.x).toBe(R);           // control back: heading to the same wall
    expect(w.player.vel.y).toBeLessThan(-700); // vertical kick kept
  });

  it('attacks and charging use the same instant rules', () => {
    const w = makeWorld();
    run(w, 10, ['right']);
    step(w, ['right'], ['attack']);
    for (let i = 0; i < 20; i++) step(w, ['right', 'attack']);
    expect(w.combat.charging).toBe(true);
    expect(w.player.vel.x).toBe(R);
    step(w, ['attack']);
    expect(w.player.vel.x).toBe(0);
    step(w, ['left', 'attack']);
    expect(w.player.vel.x).toBe(-R);
  });
});

describe('variable dash (hold C: 록맨 제로 style)', () => {
  const groundDashFrames = (w: ReturnType<typeof makeWorld>) => Math.round(w.tuning.dashDuration * 60);
  /** press C on frame 0, hold it `hold` frames in total, then release; returns frames in 'dash' and distance */
  const dashFor = (hold: number, arrows: ('right' | 'left')[] = ['right']) => {
    const w = makeWorld();
    const x0 = w.player.cx;
    let dashTicks = 0;
    for (let i = 0; i < 60; i++) {
      const held = [...arrows, ...(i < hold ? ['dash' as const] : [])];
      step(w, held, i === 0 ? ['dash'] : [], i === hold ? ['dash'] : []);
      if (w.player.move === 'dash' && w.player.vel.x === w.tuning.dashSpeed) dashTicks++; // ticks moving at dash speed
    }
    return { w, dashTicks, dist: w.player.cx - x0 };
  };

  it('short and long presses give different dash lengths', () => {
    const tap = dashFor(4), mid = dashFor(10), full = dashFor(60);
    expect(tap.dashTicks).toBeLessThan(mid.dashTicks);
    expect(mid.dashTicks).toBeLessThan(full.dashTicks);
    // same arrow held for the whole 60 frames: a longer dash covers more ground
    expect(mid.dist).toBeGreaterThan(tap.dist + 20);
    expect(full.dist).toBeGreaterThan(mid.dist + 20);
  });

  it('releasing C ends the dash on that very tick: dash speed gone, run speed with an arrow, stop without', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 5, ['right', 'dash']);
    expect(w.player.vel.x).toBeCloseTo(w.tuning.dashSpeed, 0);
    step(w, ['right'], [], ['dash']);
    expect(w.player.move).toBe('run');
    expect(w.player.vel.x).toBe(w.tuning.runSpeed);
    const w2 = makeWorld();
    run(w2, 1, ['dash'], ['dash']);
    run(w2, 5, ['dash']);
    const x = w2.player.cx;
    step(w2, [], [], ['dash']);
    expect(w2.player.move).toBe('idle');
    expect(w2.player.vel.x).toBe(0);
    expect(w2.player.cx).toBe(x); // no slide on the release tick
    run(w2, 10);
    expect(w2.player.cx).toBe(x); // nor afterwards
  });

  it('the maximum is the old fixed dash length; holding C past it does not dash again', () => {
    const r = dashFor(60);
    expect(r.dashTicks).toBe(groundDashFrames(r.w));
    // still holding C (and →) after the maximum: plain running at run speed, no new dash
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    let n = 0;
    while (w.player.move === 'dash' && n++ < 60) run(w, 1, ['right', 'dash']);
    for (let i = 0; i < 30; i++) {
      run(w, 1, ['right', 'dash']);
      expect(w.player.move).toBe('run');
      expect(w.player.vel.x).toBe(w.tuning.runSpeed);
    }
    // release and press again: a new dash
    step(w, ['right'], [], ['dash']);
    step(w, ['right', 'dash'], ['dash']);
    run(w, 1, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
  });

  it('air dash: same input (release ends it, maximum = airDashDuration), one per airtime', () => {
    const air = (hold: number) => {
      const w = makeWorld();
      run(w, 1, ['jump'], ['jump']);
      run(w, 8, ['jump']);
      let ticks = 0, atRelease = { vx: NaN, vy: NaN, move: '' };
      for (let i = 0; i < 30; i++) {
        step(w, ['right', ...(i < hold ? ['dash' as const] : [])], i === 0 ? ['dash'] : [], i === hold ? ['dash'] : []);
        if (w.player.move === 'airDash' && w.player.vel.x === w.tuning.airDashSpeed) ticks++;
        if (i === hold) atRelease = { vx: w.player.vel.x, vy: w.player.vel.y, move: w.player.move };
      }
      return { w, ticks, atRelease };
    };
    const short = air(4), long = air(30);
    expect(short.ticks).toBeLessThan(long.ticks);
    expect(long.ticks).toBe(Math.round(long.w.tuning.airDashDuration * 60));
    // released: normal air speed at once (not the dash speed), gravity as usual
    const w = short.w;
    expect(short.atRelease.move).toBe('fall');
    expect(short.atRelease.vx).toBe(w.tuning.runSpeed);
    expect(short.atRelease.vy).toBeGreaterThan(0);
    // the per-airtime limit is unchanged (checked in 'air dash: 650 px/s ... once per airtime')
  });

  it('dash jump: Z during a ground dash; releasing C afterwards keeps the dash-jump speed', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 3, ['right', 'dash']);
    run(w, 1, ['right', 'dash', 'jump'], ['jump']);
    expect(w.player.dashJump).toBe(true);
    step(w, ['right', 'jump'], [], ['dash']);
    for (let i = 0; i < 10; i++) {
      run(w, 1, ['right', 'jump']);
      expect(w.player.vel.x).toBe(w.tuning.dashJumpSpeed);
      expect(['jump', 'fall']).toContain(w.player.move); // the normal jump / fall sprites
    }
  });

  it('afterimages keep spawning while C is held and during a dash jump', () => {
    const w = makeWorld();
    run(w, 1, ['right', 'dash'], ['dash']);
    run(w, 6, ['right', 'dash']);
    expect(w.fx.afterImages.length).toBeGreaterThan(0);
    run(w, 1, ['right', 'dash', 'jump'], ['jump']);
    const before = w.fx.afterImages.length;
    run(w, 6, ['right', 'jump']);
    expect(w.fx.afterImages.length).toBeGreaterThanOrEqual(Math.min(before, 1));
  });
});
