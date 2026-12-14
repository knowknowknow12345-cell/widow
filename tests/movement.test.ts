import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { makeWorld, run, settle } from './helpers';

describe('basic movement', () => {
  it('reaches run speed quickly (responsive)', () => {
    const w = makeWorld();
    run(w, 6, ['right']);
    expect(w.player.vel.x).toBeCloseTo(w.tuning.runSpeed, 0);
    expect(w.player.move).toBe('run');
  });

  it('turns around instantly', () => {
    const w = makeWorld();
    run(w, 20, ['right']);
    run(w, 8, ['left']);
    expect(w.player.vel.x).toBeLessThan(-w.tuning.runSpeed * 0.9);
    expect(w.player.facing).toBe(-1);
  });

  it('full jump reaches configured height; tap jump is lower', () => {
    const measure = (holdFrames: number) => {
      const w = makeWorld();
      const y0 = w.player.feetY;
      let minY = y0;
      for (let i = 0; i < 90; i++) {
        w.update(InputState.of({ held: i < holdFrames ? ['jump'] : [], pressed: i === 0 ? ['jump'] : [] }));
        minY = Math.min(minY, w.player.feetY);
      }
      return y0 - minY;
    };
    const full = measure(60), tap = measure(3);
    expect(full).toBeGreaterThan(w0().tuning.jumpHeight - 4);
    expect(full).toBeLessThan(w0().tuning.jumpHeight + 4);
    expect(tap).toBeLessThan(full * 0.6);
  });

  it('coyote time allows a late jump', () => {
    const w = makeWorld();
    // walk off a platform edge: platform ends at x=300 at y=400? use high platform
    const w2 = makeWorld([{ x: 100, y: 300, w: 100, h: 10 }]);
    w2.player.placeAt(194, 300);
    settle(w2, 2);
    run(w2, 8, ['right']);
    expect(w2.player.grounded).toBe(false);
    run(w2, 1, ['right', 'jump'], ['jump']);
    expect(w2.player.vel.y).toBeLessThan(-100);
    expect(w).toBeDefined();
  });

  it('jump buffer: pressing slightly before landing still jumps', () => {
    const w = makeWorld();
    w.player.placeAt(200, 360); // 40px above ground
    w.player.vel.y = 200;
    run(w, 1, [], ['jump']);
    let jumped = false;
    for (let i = 0; i < 12; i++) {
      w.update(InputState.of({ held: ['jump'] }));
      if (w.player.vel.y < -100) jumped = true;
    }
    expect(jumped).toBe(true);
  });

  it('ground dash then dash-jump keeps momentum in the air', () => {
    const w = makeWorld();
    run(w, 1, ['dash'], ['dash']);
    expect(w.player.move).toBe('dash');
    run(w, 4, ['dash']);
    run(w, 1, ['dash', 'right', 'jump'], ['jump']);
    run(w, 10, ['right', 'jump']);
    expect(w.player.grounded).toBe(false);
    expect(w.player.vel.x).toBeGreaterThan(w.tuning.runSpeed * 1.5);
  });

  it('air dash only once before landing', () => {
    const w = makeWorld();
    run(w, 1, ['jump'], ['jump']);
    run(w, 8, ['jump']);
    run(w, 1, ['dash'], ['dash']);
    expect(w.player.move).toBe('airDash');
    run(w, w.tuning.airDashFrames + 2, []);
    run(w, 1, ['dash'], ['dash']);
    expect(w.player.move).not.toBe('airDash');
    settle(w, 80);
    expect(w.player.airDashesLeft).toBe(w.tuning.airDashCount);
  });

  it('wall slide, cling, climb and wall jump', () => {
    const w = makeWorld([{ x: 300, y: 0, w: 40, h: 400 }]);
    w.player.placeAt(280, 300);
    run(w, 30, ['right']);
    expect(w.player.move).toBe('wallSlide');
    expect(w.player.vel.y).toBeLessThanOrEqual(w.tuning.wallSlideSpeed + 1);
    run(w, 5, []);
    expect(w.player.move).toBe('wallCling');
    const y = w.player.box.y;
    run(w, 10, ['up']);
    expect(w.player.move).toBe('wallClimb');
    expect(w.player.box.y).toBeLessThan(y - 10);
    run(w, 1, ['jump'], ['jump']);
    expect(w.player.vel.x).toBeLessThan(-100);
    expect(w.player.vel.y).toBeLessThan(-100);
  });

  it('ceiling hang and move', () => {
    const w = makeWorld([{ x: 0, y: 290, w: 600, h: 10 }]);
    // ceiling bottom at 300, player head ~346 while standing; jump up holding W
    run(w, 1, ['up', 'jump'], ['jump']);
    run(w, 20, ['up', 'jump']);
    expect(w.player.move).toBe('ceilingHang');
    const x = w.player.box.x;
    run(w, 20, ['right']);
    expect(w.player.box.x).toBeGreaterThan(x + 20);
    expect(w.player.move).toBe('ceilingHang');
    run(w, 1, [], ['jump']);
    expect(w.player.move).toBe('fall');
  });

  it('crouch shrinks collider and cannot stand under a low ceiling', () => {
    const w = makeWorld([{ x: 260, y: 350, w: 200, h: 10 }]);
    run(w, 1, ['down']);
    expect(w.player.box.h).toBe(34);
    run(w, 90, ['down', 'right']);
    expect(w.player.box.x).toBeGreaterThan(260);
    run(w, 5, []);
    expect(w.player.crouching).toBe(true); // forced crouch, no headroom
    expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
  });

  it('drop through one-way platforms with down+jump', () => {
    const w = makeWorld([{ x: 0, y: 300, w: 600, h: 6, oneWay: true }]);
    w.player.placeAt(200, 300);
    settle(w, 3);
    expect(w.player.grounded).toBe(true);
    run(w, 1, ['down', 'jump'], ['jump']);
    run(w, 20, []);
    expect(w.player.feetY).toBeGreaterThan(330);
  });
});

function w0() { return makeWorld(); }
