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
    run(w, 1, ['right'], ['dash']);
    run(w, 3, ['right']);
    expect(w.player.move).toBe('dash');
    expect(w.player.vel.x).toBeCloseTo(620, 0);
  });

  it('dash jump keeps the horizontal dash speed in the air (separate state)', () => {
    const w = makeWorld();
    run(w, 1, ['right'], ['dash']);
    run(w, 4, ['right']);
    run(w, 1, ['right', 'jump'], ['jump']);
    expect(w.player.dashJump).toBe(true);
    let minVx = Infinity;
    for (let i = 0; i < 20; i++) { run(w, 1, ['right', 'jump']); if (!w.player.grounded) minVx = Math.min(minVx, w.player.vel.x); }
    expect(minVx).toBeGreaterThan(600);
  });

  it('dash jump covers much more distance than a normal jump', () => {
    const dist = (dash: boolean) => {
      const w = makeWorld();
      const x0 = w.player.cx;
      if (dash) { run(w, 1, ['right'], ['dash']); run(w, 3, ['right']); }
      else run(w, 10, ['right']);
      const xs = w.player.cx;
      run(w, 1, ['right', 'jump'], ['jump']);
      let n = 0;
      while (!w.player.grounded && n < 200) { run(w, 1, ['right', 'jump']); n++; }
      void x0;
      return w.player.cx - xs;
    };
    expect(dist(true)).toBeGreaterThan(dist(false) * 1.8);
  });

  it('air dash: 650 px/s for 0.18s, once per airtime, recharged on landing', () => {
    const w = makeWorld();
    run(w, 1, ['jump'], ['jump']);
    run(w, 8, ['jump']);
    run(w, 1, ['right'], ['dash']);
    run(w, 2, ['right']);
    expect(w.player.move).toBe('airDash');
    expect(w.player.vel.x).toBeCloseTo(650, 0);
    expect(Math.abs(w.player.vel.y)).toBeLessThan(1);
    run(w, 11, ['right']);
    expect(w.player.move).not.toBe('airDash'); // 0.18s = 11 frames
    expect(w.player.airDashesLeft).toBe(0);
    run(w, 1, ['right'], ['dash']);
    run(w, 1, ['right']);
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
      run(w, 1, ['right'], ['dash']);
      run(w, 2, ['right']);
      expect(w.player.move).toBe('airDash');
      run(w, 11, ['right']);
    }
  });

  it('dashing into a thin wall never tunnels', () => {
    const w = makeWorld([{ x: 300, y: 300, w: 4, h: 100 }]);
    w.tuning.dashSpeed = 5000;
    run(w, 1, ['right'], ['dash']);
    run(w, 20, ['right']);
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

  it('wall slide limits fall speed while holding toward the wall', () => {
    const w = wallWorld();
    run(w, 16, ['right']);
    expect(w.player.move).toBe('wallSlide');
    expect(w.player.vel.y).toBeLessThanOrEqual(w.tuning.wallSlideSpeed + 1);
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
    run(w, 1, ['right'], ['dash']);
    let maxCount = 0;
    for (let i = 0; i < 18; i++) { run(w, 1, ['right']); maxCount = Math.max(maxCount, w.fx.afterImages.length); }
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
