import { describe, expect, it } from 'vitest';
import { makeWorld, run, step, until } from './helpers';
import type { Action } from '../src/core/Actions';
import {
  SPIN_ATTACK_DURATION, SPIN_EFFECT_FPS, SPIN_EFFECT_FRAME_COUNT, SPIN_EFFECT_SIZE_MULTIPLIER, SPIN_FX_KIND,
  SPIN_HIT_END_FRAME, SPIN_HIT_START_FRAME, SPIN_ROTATIONS_PER_SECOND,
} from '../src/config/SpinFx';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import SPIN_META from '../assets/effects/spin/meta.json';
import { existsSync } from 'node:fs';

// 공중 회전 베기 모션 및 검격 요구사항

const fire = (w: ReturnType<typeof makeWorld>, dirs: Action[] = []) => step(w, dirs, ['wire']);
const spinFx = (w: ReturnType<typeof makeWorld>) => w.fx.sprites.filter((s) => s.kind === SPIN_FX_KIND);

/** Wire to a dummy, stop when the spin starts. Hitstop off so every tick advances. */
function toSpin(x = 420, dirs: Action[] = []) {
  const w = makeWorld([], [{ kind: 'dummy', x, y: 400 }]);
  w.flags.aiStop = true;
  w.tuning.hitstopScale = 0;
  if (x < 200) { run(w, 1, ['left']); }
  fire(w, dirs);
  expect(w.thread.lastResult).toBe('enemy');
  expect(until(w, () => w.thread.phase === 'spin', 90)).toBeGreaterThan(0);
  return w;
}

describe('spin slash: settings and resources', () => {
  it('spec values are the defaults', () => {
    expect(DEFAULT_TUNING.spinDuration).toBeCloseTo(SPIN_ATTACK_DURATION);
    expect(SPIN_ATTACK_DURATION).toBeCloseTo(10 / 60);
    expect(DEFAULT_TUNING.spinRotationsPerSecond).toBe(SPIN_ROTATIONS_PER_SECOND);
    expect(SPIN_ROTATIONS_PER_SECOND).toBe(12);
    expect(SPIN_EFFECT_FRAME_COUNT).toBe(10);
    expect(DEFAULT_TUNING.spinFxFps).toBe(SPIN_EFFECT_FPS);
    expect(SPIN_EFFECT_FPS).toBe(60);
    expect(DEFAULT_TUNING.spinFxSizeMul).toBe(SPIN_EFFECT_SIZE_MULTIPLIER);
    expect(SPIN_EFFECT_SIZE_MULTIPLIER).toBe(1.5);
    expect([DEFAULT_TUNING.spinHitStartFrame, DEFAULT_TUNING.spinHitEndFrame]).toEqual([SPIN_HIT_START_FRAME, SPIN_HIT_END_FRAME]);
    expect([SPIN_HIT_START_FRAME, SPIN_HIT_END_FRAME]).toEqual([3, 6]);
  });

  it('frames 01..10 and the body image exist; one square canvas centred on the dot', () => {
    for (let i = 1; i <= 10; i++) expect(existsSync(`assets/effects/spin/slash/${String(i).padStart(2, '0')}.png`)).toBe(true);
    expect(existsSync('assets/effects/spin/body.png')).toBe(true);
    expect(existsSync('assets/effects/spin/source/spin_body.webp')).toBe(true);
    expect(existsSync('assets/effects/spin/source/spin_slash.webp')).toBe(true);
    const m = SPIN_META as { frames: number; slashSize: number; slashDiameter: number; frameBounds: number[][] };
    expect(m.frames).toBe(10);
    // largest drawn extent = slashDiameter (= 1.5 × 96 at scale 1), inside the canvas
    let widest = 0;
    for (const [x0, y0, x1, y1] of m.frameBounds) {
      widest = Math.max(widest, x1 - x0, y1 - y0);
      expect(x0).toBeGreaterThanOrEqual(0); expect(y0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(m.slashSize); expect(y1).toBeLessThanOrEqual(m.slashSize);
    }
    expect(Math.abs(widest - m.slashDiameter)).toBeLessThanOrEqual(2);
    expect(m.slashDiameter).toBeCloseTo(1.5 * 96, 0);
  });
});

describe('spin slash: playback', () => {
  it('plays frames 1..10 in order, one per tick at 60 fps, no loop, removed with the spin', () => {
    const w = toSpin();
    const seen: number[] = [];
    let fx = spinFx(w);
    expect(fx.length).toBe(1);
    seen.push(w.fx.spriteFrame(fx[0]));
    for (let i = 0; i < 12 && w.thread.phase === 'spin'; i++) {
      run(w, 1);
      fx = spinFx(w);
      expect(fx.length).toBeLessThanOrEqual(1);
      if (fx.length) seen.push(w.fx.spriteFrame(fx[0]));
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(w.thread.phase).toBe('idle');
    expect(spinFx(w).length).toBe(0);
    run(w, 30);
    expect(spinFx(w).length).toBe(0); // never comes back (no loop)
  });

  it('centred on the body centre every tick; frame index matches the spin tick', () => {
    const w = toSpin();
    while (w.thread.phase === 'spin') {
      const s = spinFx(w)[0];
      expect(s.followTicks).toBeGreaterThan(0);
      // the renderer places it at feet centre + (ox, oy) = body centre
      expect(w.player.cx + s.ox).toBeCloseTo(w.player.cx);
      expect(w.player.box.y + w.player.box.h + s.oy).toBeCloseTo(w.player.cy);
      expect(w.fx.spriteFrame(s)).toBe(w.thread.spinFrame);
      run(w, 1);
    }
  });

  it('mirrors with facing (spin to the left)', () => {
    const w = toSpin(60, ['left']);
    expect(w.player.facing).toBe(-1);
    expect(spinFx(w)[0].facing).toBe(-1);
    const r = toSpin(420);
    expect(spinFx(r)[0].facing).toBe(1);
  });

  it('no afterimages and no code-drawn ring / arc come from the spin', () => {
    const w = toSpin();
    w.fx.afterImages = [];
    const rings = w.fx.rings.length, arcs = w.fx.slashes.filter((s) => s.follow).length;
    while (w.thread.phase === 'spin') run(w, 1);
    expect(w.fx.afterImages.length).toBe(0);
    expect(w.fx.rings.length).toBeLessThanOrEqual(rings);
    expect(w.fx.slashes.filter((s) => s.follow).length).toBe(arcs);
  });
});

describe('spin slash: hit timing', () => {
  it('cuts only on effect frames 3..6, once per enemy', () => {
    const w = toSpin();
    const e = w.enemies[0];
    const hp0 = e.hp;
    const hitFrames: number[] = [];
    let last = e.hp;
    while (w.thread.phase === 'spin') {
      run(w, 1);
      if (e.hp !== last) { hitFrames.push(w.thread.spinFrame + 1); last = e.hp; }
    }
    expect(hitFrames).toEqual([3]);
    expect(hp0 - e.hp).toBeCloseTo(25 * w.tuning.damageMultiplier, 5);
  });

  it('an enemy that only reaches the circle while the slash fades (frame 7+) is not hit', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 420, y: 400 }, { kind: 'dummy', x: 900, y: 400 }]);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    fire(w);
    until(w, () => w.thread.phase === 'spin', 90);
    const late = w.enemies[1];
    const hp = late.hp;
    while (w.thread.phase === 'spin' && w.thread.spinFrame < 6) run(w, 1);
    // move the second dummy onto the player for the fading frames
    late.box.x = w.player.cx - late.box.w / 2;
    late.box.y = w.player.box.y + w.player.box.h - late.box.h;
    while (w.thread.phase === 'spin') { expect(w.thread.spinHitActive).toBe(false); run(w, 1); }
    expect(late.hp).toBe(hp);
  });

  it('a different hit window from the tuning moves the hit', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 420, y: 400 }]);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    w.tuning.spinHitStartFrame = 5;
    w.tuning.spinHitEndFrame = 6;
    fire(w);
    until(w, () => w.thread.phase === 'spin', 90);
    const e = w.enemies[0];
    let at = -1;
    const hp = e.hp;
    while (w.thread.phase === 'spin') { run(w, 1); if (at < 0 && e.hp !== hp) at = w.thread.spinFrame + 1; }
    expect(at).toBe(5);
  });
});

describe('spin slash: end and cancel', () => {
  it('end: slash gone, jointed movement state back (jump in the air / idle on the floor)', () => {
    const w = toSpin();
    while (w.thread.phase === 'spin') run(w, 1);
    expect(spinFx(w).length).toBe(0);
    expect(w.player.move).not.toBe('wireSpin');
    expect(['idle', 'jump', 'fall', 'land']).toContain(w.player.move);
    expect(w.player.spinInvuln).toBe(0);
    expect(w.thread.spinFrame).toBe(-1);
  });

  it('cancel mid-spin (abort, respawn): nothing of the spin stays', () => {
    const w = toSpin();
    run(w, 3);
    w.thread.abort('state');
    expect(spinFx(w).length).toBe(0);
    expect(w.thread.phase).toBe('idle');
    expect(w.thread.spinHitbox.rects.length).toBe(0);
    expect(w.player.move).not.toBe('wireSpin');
    const r = toSpin();
    run(r, 2);
    r.respawn();
    run(r, 1);
    expect(spinFx(r).length).toBe(0);
    expect(r.thread.phase).toBe('idle');
  });

  it('hitstop freezes the spin and its slash together', () => {
    const w = toSpin();
    w.tuning.hitstopScale = 1;
    while (w.thread.phase === 'spin' && w.time.hitstopFrames === 0) run(w, 1);
    if (w.thread.phase !== 'spin') return; // the dummy gave no hitstop: nothing to check
    const f = w.thread.spinFrame, sf = w.fx.spriteFrame(spinFx(w)[0]);
    run(w, 1);
    expect(w.thread.spinFrame).toBe(f);
    expect(w.fx.spriteFrame(spinFx(w)[0])).toBe(sf);
  });
});

describe('sword air attack = spin slash (same look as the wire spin)', () => {
  /** Jump, then X in the air a few ticks later (hitstop off so every tick advances). */
  function airSpin(enemyX?: number) {
    const w = makeWorld([], enemyX !== undefined ? [{ kind: 'dummy', x: enemyX, y: 400 }] : []);
    w.flags.aiStop = true;
    w.tuning.hitstopScale = 0;
    run(w, 2);
    run(w, 1, ['jump'], ['jump']);
    run(w, 2, ['jump']);
    expect(w.player.grounded).toBe(false);
    step(w, ['jump'], ['attack']);
    expect(w.combat.attack?.id).toBe('swordSpin');
    return w;
  }

  it('sword X in free air starts the spin: 10 frames, slash 1..10 in order, all gone at the end', () => {
    const w = airSpin();
    const a = w.combat.attack!;
    expect([a.startup, a.active, a.recovery, a.stiff]).toEqual([2, 4, 12, 0]); // recovery / stiffness: CombatBalance (no stiffness in the air)
    expect(a.damage).toBe(11); // swordAir's damage, unchanged
    const seen: number[] = [];
    for (let i = 0; i < 12 && w.combat.spinAttackFrames !== null; i++) {
      const fx = spinFx(w);
      expect(fx.length).toBe(1);
      seen.push(w.fx.spriteFrame(fx[0]));
      expect(w.player.box.y + w.player.box.h + fx[0].oy).toBeCloseTo(w.player.cy);
      run(w, 1, ['jump']);
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(w.combat.spinAttackFrames).toBeNull();
    expect(spinFx(w).length).toBe(0);
    // the ball is gone after its 10 frames; the rest of the recovery (to 6 + 12 = 18) shows the normal body
    expect(w.combat.state).toBe('attack');
    expect(w.combat.upperAnim()).toBeNull();
    run(w, 8, ['jump']);
    expect(w.combat.state).toBe('none');
  });

  it('circular hit around the body on effect frames 3..6 only, once, both sides', () => {
    for (const ex of [240, 160]) { // in front and behind
      const w = airSpin(ex);
      const e = w.enemies[0];
      const hp = e.hp;
      const at: number[] = [];
      let last = hp;
      while (w.combat.spinAttackFrames !== null) {
        run(w, 1, ['jump']);
        const f = w.combat.spinAttackFrames;
        if (e.hp !== last) { at.push(f ?? -1); last = e.hp; }
      }
      expect(at.length).toBe(1);
      expect(at[0]).toBe(2); // combat frame 2 = effect frame 3
      expect(hp - e.hp).toBeCloseTo(11 * w.tuning.damageMultiplier, 5);
    }
  });

  it('other weapons keep their own air attack', () => {
    const w = makeWorld();
    w.combat.switchWeapon(1); // needle
    run(w, 2);
    run(w, 1, ['jump'], ['jump']);
    run(w, 2, ['jump']);
    step(w, ['jump'], ['attack']);
    expect(w.combat.attack?.spin).toBeFalsy();
    expect(spinFx(w).length).toBe(0);
  });

  it('cancelled by a hit: nothing of the spin stays', () => {
    const w = airSpin();
    run(w, 3, ['jump']);
    w.combatSys.hurtPlayer(5, w.player.cx + 10);
    run(w, 1);
    expect(w.combat.spinAttackFrames).toBeNull();
    expect(spinFx(w).length).toBe(0);
  });
});
