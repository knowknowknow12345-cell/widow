import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { TUNING_META } from '../src/config/Tuning';
import { GRIP } from '../src/player/PlayerState';
import { FLOOR, TILE } from '../src/stages/TestStage';
import { makeWorld, playerInsideTerrain, run, settle, step } from './helpers';

type W = ReturnType<typeof makeWorld>;

/** Run frames and assert the collider never overlaps terrain. */
function go(w: W | GameWorld, n: number, held: Action[] = [], pressFirst: Action[] = []): void {
  for (let i = 0; i < n; i++) {
    w.update(InputState.of({ held: [...held, ...(i === 0 ? pressFirst : [])], pressed: i === 0 ? pressFirst : [] }));
    expect(playerInsideTerrain(w as W), `inside terrain (${w.player.move})`).toBe(false);
  }
}

/** Run until `cond`, holding keys; fails the test when it never happens. */
function goUntil(w: W | GameWorld, cond: () => boolean, held: Action[] = [], max = 600): number {
  for (let i = 0; i < max; i++) {
    if (cond()) return i;
    go(w, 1, held);
  }
  expect(cond(), 'condition never met').toBe(true);
  return max;
}

/** Player on the floor (y=400) next to a tall wall at x=300, jumped and clinging to it. */
function onWall(): W {
  const w = makeWorld([{ x: 300, y: -600, w: 32, h: 1000 }]);
  w.player.placeAt(290 - 7, 400);
  settle(w, 2);
  go(w, 1, ['right', 'jump'], ['jump']);
  goUntil(w, () => w.player.move === 'wallCling', ['right', 'jump']);
  return w;
}

/** Floating slab (x 100..300, y 250..298) above the floor; the player hangs from its underside. */
function underSlab(extra: { x: number; y: number; w: number; h: number }[] = [], slabH = 48): W {
  const w = makeWorld([{ x: 100, y: 250, w: 200, h: slabH }, ...extra]);
  w.player.placeAt(200, 400);
  settle(w, 2);
  go(w, 1, ['up', 'jump'], ['jump']);
  goUntil(w, () => w.player.move === 'ceilingCling', ['up', 'jump']);
  return w;
}

describe('wall cling (replaces the wall slide)', () => {
  it('air contact + arrow toward the wall: sticks, no gravity, no slide, no time limit', () => {
    const w = onWall();
    const y = w.player.box.y;
    go(w, 180); // 3 seconds without input
    expect(w.player.move).toBe('wallCling');
    expect(w.player.box.y).toBe(y);
    expect(w.player.mp).toBe(w.tuning.maxMp);
    expect(w.player.surfaceNormal.x).toBe(-1); // wall on the right: normal points left
    expect(w.player.surfaceTangent.y).toBe(-1);
  });

  it('C does nothing on the wall: no dash (any arrow), and the press is not kept for later', () => {
    for (const arrows of [[], ['left'], ['right'], ['up']] as Action[][]) {
      const w = onWall();
      const x = w.player.box.x, y = w.player.box.y, left = w.player.airDashesLeft;
      go(w, 1, [...arrows, 'dash'], ['dash']);
      go(w, 6, [...arrows, 'dash']);
      expect(w.player.move === 'dash' || w.player.move === 'airDash').toBe(false);
      expect(w.player.airDashesLeft).toBe(left);
      if (arrows.length === 0) {
        expect(w.player.move).toBe('wallCling');
        expect(w.player.box.x).toBe(x);
        expect(w.player.box.y).toBe(y);
      }
    }
    // C on the wall, then a wall kick: no air dash fires from the old press
    const w = onWall();
    go(w, 1, ['dash'], ['dash']);
    go(w, 1, ['jump'], ['jump']);
    go(w, 4, ['jump']);
    expect(w.player.move).not.toBe('airDash');
  });

  it('↑ climbs at 180px/s, ↓ climbs down at 220px/s, release stops at once', () => {
    const w = onWall();
    const y0 = w.player.box.y;
    go(w, 30, ['up']);
    expect(w.player.move).toBe('wallClimb');
    expect(y0 - w.player.box.y).toBeCloseTo(180 * 0.5, 0);
    go(w, 1);
    const y1 = w.player.box.y;
    go(w, 10);
    expect(w.player.box.y).toBe(y1); // no inertia
    expect(w.player.move).toBe('wallCling');
    go(w, 30, ['down']);
    expect(w.player.box.y - y1).toBeCloseTo(220 * 0.5, 0);
  });

  it('climbing down to the floor stands up', () => {
    const w = onWall();
    goUntil(w, () => w.player.grounded, ['down']);
    expect(w.player.move).toBe('idle');
    expect(w.player.feetY).toBe(400);
  });

  it('side arrows never let go (request); Z is the wall jump', () => {
    const a = onWall();
    const x0 = a.player.box.x, y0 = a.player.box.y;
    go(a, 30, ['left']); // away from the wall
    expect(a.player.move).toBe('wallCling');
    expect([a.player.box.x, a.player.box.y]).toEqual([x0, y0]);
    go(a, 30, ['right']); // into the wall
    expect(a.player.move).toBe('wallCling');
    expect([a.player.box.x, a.player.box.y]).toEqual([x0, y0]);
    go(a, 20, ['left', 'up']); // diagonal: climbs, stays on
    expect(a.player.move).toBe('wallClimb');
    expect(a.player.box.y).toBeLessThan(y0);
    expect(a.player.facing).toBe(-1); // still facing away from the wall
    // wall jump with the away arrow held still works
    const c = onWall();
    step(c, ['left'], ['jump']);
    expect(c.player.move).toBe('jump');
    expect(c.player.vel.x).toBeLessThan(0);
    const b = onWall();
    step(b, [], ['jump']);
    expect(b.player.move).toBe('jump');
    expect(b.player.vel.y).toBeLessThan(-800);
    expect(b.player.vel.x).toBeLessThan(0);
  });

  it('wire arrival on a wall hangs there', () => {
    const w = makeWorld([{ x: 400, y: -200, w: 40, h: 560 }]); // bottom at 360: clear of the floor path
    go(w, 1, ['jump'], ['jump']);
    go(w, 16, ['jump']);
    go(w, 1, ['right'], ['wire']);
    goUntil(w, () => w.thread.phase === 'idle');
    expect(w.player.move).toBe('wallCling');
    expect(w.player.clingDir).toBe(1);
    const y = w.player.box.y;
    go(w, 30);
    expect(w.player.box.y).toBe(y);
  });

  it('attack and wire work from the wall (forward = away from it)', () => {
    const w = onWall();
    go(w, 1, [], ['attack']);
    expect(w.combat.state).toBe('attack');
    expect(w.combat.dir).toBe(-1);
    expect(w.player.move).toBe('wallCling');
    expect(w.combat.upperAnim()?.clip).toBe('wallSlash');
    expect(w.combat.attack?.spin).toBeFalsy(); // no body-ball spin on a wall
    go(w, 40);
    const v = onWall();
    go(v, 1, [], ['wire']); // no arrow: away from the wall
    expect(v.thread.dir.x).toBe(-1);
    go(v, 1, ['right'], ['wire']); // straight into the wall is turned away
    v.thread.cooldown = 0;
    go(v, 1, ['up'], ['wire']);
    expect(v.thread.dir).toEqual({ x: 0, y: -1 });
  });

  it('no attack while climbing up or down; the press is dropped, not kept for the stop', () => {
    for (const key of ['up', 'down'] as const) for (const weapon of [0, 1]) {
      const w = onWall();
      w.combat.weaponIndex = weapon;
      go(w, 10, [key]);
      const y = w.player.box.y;
      go(w, 1, [key], ['attack']);
      go(w, 5, [key]);
      expect(w.player.move).toBe('wallClimb');
      expect(w.player.box.y).not.toBe(y); // climbing goes on
      go(w, 12); // stops: still nothing
      expect(w.player.move).toBe('wallCling');
      expect(w.combat.attacksStarted).toBe(0);
      go(w, 1, [], ['attack']); // holding still: attacks
      expect(w.combat.state).toBe('attack');
    }
  });

  it('an attack from the wall holds her still until it ends, then climbing works again', () => {
    for (const key of ['up', 'down'] as const) {
      const w = onWall();
      go(w, 1, [], ['attack']);
      const y = w.player.box.y;
      let n = 0;
      while (w.combat.state === 'attack' && n++ < 120) { go(w, 1, [key]); expect(w.player.box.y).toBe(y); }
      expect(n).toBeLessThan(60);
      go(w, 2, [key]);
      expect(w.player.move).toBe('wallClimb');
      expect(w.player.box.y).not.toBe(y);
    }
    const j = onWall(); // the wall kick is not held back
    go(j, 1, [], ['attack']);
    go(j, 2, ['jump'], ['jump']);
    expect(j.player.move).toBe('jump');
  });

  it('repeated wall kicks climb faster than wall climbing', () => {
    const kick = onWall();
    const y0 = kick.player.box.y;
    for (let i = 0; i < 120; i++) {
      const p = kick.player;
      const tap = p.wallNear !== 0 && !p.grounded && p.wallJumpArmed && i % 2 === 0;
      go(kick, 1, ['right', 'jump'], tap ? ['jump'] : []);
    }
    const kickRise = y0 - kick.player.box.y;
    const climb = onWall();
    const c0 = climb.player.box.y;
    go(climb, 120, ['up']);
    const climbRise = c0 - climb.player.box.y;
    expect(climbRise).toBeCloseTo(360, 0);
    expect(kickRise).toBeGreaterThan(climbRise * 1.2);
  });
});

describe('ceiling cling', () => {
  it('jump into a ceiling with ↑: hangs; ←/→ move at 240px/s; release stops; no gravity', () => {
    const w = underSlab();
    expect(w.player.box.y).toBe(298);
    expect(w.player.surfaceNormal.y).toBe(1);
    const x0 = w.player.cx;
    go(w, 15, ['left']);
    expect(w.player.move).toBe('ceilingMove');
    expect(x0 - w.player.cx).toBeCloseTo(240 * 0.25, 0);
    go(w, 1);
    const x1 = w.player.cx;
    go(w, 60);
    expect(w.player.cx).toBe(x1);
    expect(w.player.box.y).toBe(298);
    expect(w.player.move).toBe('ceilingCling');
  });

  it('↓ or Z drops', () => {
    const a = underSlab();
    go(a, 1, [], ['down']);
    expect(a.player.move).toBe('fall');
    const b = underSlab();
    go(b, 1, [], ['jump']);
    expect(b.player.move).toBe('fall');
    go(b, 40);
    expect(b.player.grounded).toBe(true);
  });

  it('wire straight up onto a ceiling hangs from it', () => {
    const w = makeWorld([{ x: 100, y: 0, w: 300, h: 20 }]);
    go(w, 1, ['up'], ['wire']);
    goUntil(w, () => w.thread.phase === 'idle');
    expect(w.player.move).toBe('ceilingCling');
    expect(w.player.box.y).toBe(20);
  });

  it('attack and wire from the ceiling', () => {
    const w = underSlab();
    go(w, 1, [], ['attack']);
    expect(w.combat.state).toBe('attack');
    expect(w.combat.upperAnim()?.clip).toBe('ceilingSlash');
    expect(w.combat.attack?.spin).toBeFalsy();
    expect(w.player.move).toBe('ceilingCling');
    go(w, 40);
    go(w, 1, ['right'], ['wire']);
    expect(w.thread.fired).toBe(1);
    expect(w.player.wireFrom === 'ceiling' || w.thread.lastResult === 'miss').toBe(true);
  });

  it('ponytail hangs toward the floor while upside down', () => {
    const a = new AnimationController();
    const base: AnimInput = {
      move: 'ceilingCling', facing: 1, feetX: 500, feetY: 500, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
      moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
      anchor: null, threadSocket: 'handR', upper: null,
    };
    for (let i = 0; i < 90; i++) a.update(1 / 60, base);
    const pts = a.ponytailPoints(500, 500);
    expect(pts[pts.length - 1].y).toBeGreaterThan(pts[0].y + 10); // tip below the tie
    expect(a.facing).toBe(-1); // inverted clips are drawn mirrored so the face points forward
    // the head is below the feet (upside down)
    expect(a.rig.bone('Head').worldY).toBeGreaterThan(-20);
  });
});

describe('corner transitions', () => {
  it('ceiling outer edge -> outer wall (no fall) -> climb -> roof', () => {
    const w = underSlab();
    goUntil(w, () => w.player.move === 'corner', ['right']);
    expect(w.player.corner?.kind).toBe('ceilingToWall');
    expect(w.player.invulnerable).toBe(false);
    expect(w.player.corner?.total).toBe(5); // 0.08s
    goUntil(w, () => w.player.move !== 'corner', ['right'], 10);
    expect(w.player.move).toBe('wallCling');
    expect(w.player.clingDir).toBe(-1); // the slab's right face is on the player's left
    expect(w.player.box.x).toBe(300);
    expect(w.player.facing).toBe(1);
    goUntil(w, () => w.player.move === 'corner', ['up']);
    expect(w.player.corner?.kind).toBe('wallToRoof');
    goUntil(w, () => w.player.move !== 'corner', ['up'], 10);
    expect(w.player.grounded).toBe(true);
    expect(w.player.feetY).toBe(250);
    expect(w.player.move).toBe('idle');
  });

  it('wall bottom edge -> underside (reverse direction)', () => {
    const w = underSlab();
    goUntil(w, () => w.player.move === 'wallCling', ['right']);
    goUntil(w, () => w.player.move === 'corner', ['down']);
    expect(w.player.corner?.kind).toBe('wallToCeiling');
    goUntil(w, () => w.player.move !== 'corner', ['down'], 10);
    expect(w.player.move).toBe('ceilingCling');
    expect(w.player.box.y).toBe(298);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(300);
  });

  it('a whole loop around a floating block, never inside terrain', () => {
    const w = underSlab();
    // under -> right wall -> roof -> walk left off... -> left wall from the roof is not a climb, so go back down the right face
    goUntil(w, () => w.player.move === 'wallCling', ['right']);
    goUntil(w, () => w.player.move === 'ceilingCling' || w.player.move === 'ceilingMove', ['down']);
    goUntil(w, () => w.player.move === 'wallCling' && w.player.clingDir === 1, ['left']); // left end: wraps onto the left face
    expect(w.player.box.x + w.player.box.w).toBe(100);
    goUntil(w, () => w.player.grounded && w.player.feetY === 250, ['up']);
    expect(w.movement.surface.corners).toBeGreaterThanOrEqual(4);
  });

  it('inner corner: ceiling into a wall and back (wall into ceiling)', () => {
    // slab attached to the left face of a tall wall at x=300
    const w = underSlab([{ x: 300, y: 100, w: 30, h: 300 }], 20);
    goUntil(w, () => w.player.move === 'corner', ['right']);
    expect(w.player.corner?.kind).toBe('innerCeilingToWall');
    goUntil(w, () => w.player.move === 'wallCling', ['right'], 10);
    expect(w.player.clingDir).toBe(1);
    go(w, 6, ['down']); // short: the 80px collider leaves only 50px between the slab and the floor
    expect(w.player.move).toBe('wallClimb');
    goUntil(w, () => w.player.move === 'corner', ['up']);
    expect(w.player.corner?.kind).toBe('innerWallToCeiling');
    goUntil(w, () => w.player.move === 'ceilingCling', ['up'], 10);
    expect(w.player.box.y).toBe(270);
    expect(w.player.facing).toBe(-1);
  });

  it('no valid surface: the ceiling end holds instead of dropping', () => {
    // a 2px thin ceiling: no outer wall to wrap onto
    const w = underSlab([], 3);
    go(w, 120, ['right']);
    expect(w.player.move).toBe('ceilingCling');
    expect(w.player.cx).toBeCloseTo(300, 5);
  });

  it('noThread surfaces cannot be clung to', () => {
    const w = makeWorld([{ x: 300, y: -600, w: 32, h: 1000, noThread: true }]);
    w.player.placeAt(283, 400);
    settle(w, 2);
    go(w, 1, ['right', 'jump'], ['jump']);
    go(w, 40, ['right', 'jump']);
    expect(w.player.move === 'wallCling').toBe(false);
  });

  it('grip point sits on the wall face while clinging', () => {
    const w = onWall();
    const s = w.collision.solidAt(w.player.box.x + w.player.box.w + 0.5, w.player.box.y + GRIP);
    expect(s).not.toBeNull();
  });
});

describe('zone I (test stage structures)', () => {
  const T = (t: number) => t * TILE;
  const at = (tileX: number) => {
    const w = new GameWorld();
    w.flags.aiStop = true;
    w.player.placeAt(T(tileX), T(FLOOR));
    for (let i = 0; i < 5; i++) w.update();
    return w;
  };

  it('I1: the tall single wall can be climbed all the way and stood on', () => {
    const w = at(866.5);
    go(w, 1, ['right', 'jump'], ['jump']);
    goUntil(w, () => w.player.move === 'wallCling', ['right', 'jump']);
    goUntil(w, () => w.player.grounded, ['up'], 400);
    expect(w.player.feetY).toBe(T(22));
  });

  it('I2: long ceiling reachable by jump + ↑, end wraps to the outer wall and the roof', () => {
    const w = at(890);
    go(w, 1, ['up', 'jump'], ['jump']);
    goUntil(w, () => w.player.move === 'ceilingCling', ['up', 'jump']);
    goUntil(w, () => w.player.move === 'wallCling', ['right'], 300);
    goUntil(w, () => w.player.grounded, ['up'], 100);
    expect(w.player.feetY).toBe(T(56));
  });

  it('I3: tower wall -> inner corner -> overhang -> outer corner -> roof', () => {
    const w = at(933.5); // right of the tower: walk left into its right face? use the left face instead
    w.player.placeAt(T(924), T(FLOOR));
    for (let i = 0; i < 3; i++) w.update();
    go(w, 1, ['right', 'jump'], ['jump']);
    goUntil(w, () => w.player.move === 'wallCling', ['right', 'jump']);
    goUntil(w, () => w.player.move === 'ceilingCling', ['up'], 400); // under the overhang
    goUntil(w, () => w.player.move === 'wallCling', ['left'], 200); // around the outer corner
    goUntil(w, () => w.player.grounded, ['up'], 100);
    expect(w.player.feetY).toBe(T(36));
  });

  it('I5: building roof reachable from its wall', () => {
    const w = at(962);
    go(w, 1, ['right', 'jump'], ['jump']);
    goUntil(w, () => w.player.move === 'wallCling', ['right', 'jump']);
    goUntil(w, () => w.player.grounded, ['up'], 300);
    expect(w.player.feetY).toBe(T(50));
  });

  it('random input in zone I never puts the collider inside terrain', () => {
    const w = new GameWorld();
    w.flags.aiStop = true;
    w.teleport('I');
    const acts: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire'];
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    let held: Action[] = [];
    for (let i = 0; i < 3000; i++) {
      if (i % 8 === 0) held = acts.filter(() => rnd() < 0.3);
      const pressed = held.filter(() => rnd() < 0.2);
      w.update(InputState.of({ held, pressed }));
      expect(playerInsideTerrain(w)).toBe(false);
      expect(Number.isFinite(w.player.box.x) && Number.isFinite(w.player.box.y)).toBe(true);
    }
  });
});

describe('debug panel exposure', () => {
  it('surface speeds and corner time are tunable', () => {
    for (const k of ['wallClimbUpSpeed', 'wallClimbDownSpeed', 'ceilingMoveSpeed', 'cornerTime']) {
      expect(TUNING_META.some((m) => m.key === k), k).toBe(true);
    }
  });

  it('runtime change applies at once (climb speed)', () => {
    const w = onWall();
    w.tuning.wallClimbUpSpeed = 600;
    const y = w.player.box.y;
    run(w, 10, ['up']);
    expect(y - w.player.box.y).toBeCloseTo(100, 0);
  });
});
