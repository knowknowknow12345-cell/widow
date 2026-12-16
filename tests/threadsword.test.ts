import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { makeWorld, run, settle, step } from './helpers';
import { ATTACKS, totalFrames } from '../src/combat/AttackData';
import { swordVisual } from '../src/rendering/SwordVisual';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import { STAND_HEIGHT } from '../src/config/CharacterScale';
import META from '../assets/weapons/thread_sword.json';

// 실 검 스프라이트 적용

type W = ReturnType<typeof makeWorld>;
const vis = (w: W, carried = false) => swordVisual(w.combat, w.tuning, 0, carried);

describe('thread sword sprite asset', () => {
  it('cropped, transparent, hilt left / point right, 80% of the standing height, grip pivot (not the centre)', () => {
    expect(existsSync('assets/weapons/thread_sword.png')).toBe(true);
    expect(existsSync('assets/weapons/thread_sword/source/thread_sword_source.png')).toBe(true);
    expect(META.length).toBe(Math.round(DEFAULT_TUNING.swordLengthRatio * STAND_HEIGHT));
    expect(DEFAULT_TUNING.swordLengthRatio).toBe(0.8);
    // aspect ratio of the source crop kept
    expect(META.w / META.h).toBeCloseTo(META.sourceCrop[2] / META.sourceCrop[3], 0);
    // the grip: between the pommel and the guard, near the hilt end, on the blade axis
    expect(META.pivot[0]).toBeGreaterThan(META.w * 0.08);
    expect(META.pivot[0]).toBeLessThan(META.w * 0.2);
    expect(Math.abs(META.pivot[1] - META.h / 2)).toBeLessThan(2);
    // PNG signature + colour type 6 (RGBA)
    const png = readFileSync('assets/weapons/thread_sword.png');
    expect(png.readUInt32BE(16)).toBe(META.w);
    expect(png.readUInt32BE(20)).toBe(META.h);
    expect(png[25]).toBe(6);
  });
});

describe('thread sword visibility (visual only)', () => {
  it('hidden when idle, running, jumping, dashing and while a charge is held', () => {
    const w = makeWorld(); settle(w, 2);
    expect(vis(w).visible).toBe(false);
    run(w, 10, ['right']); expect(vis(w).visible).toBe(false);
    step(w, [], ['jump']); run(w, 4, ['jump']); expect(vis(w).visible).toBe(false);
    settle(w, 60);
    step(w, ['dash'], ['dash']); run(w, 3, ['dash']); expect(vis(w).visible).toBe(false);
    settle(w, 40);
    step(w, ['attack'], ['attack']);
    run(w, 30, ['attack']);
    expect(w.combat.charging).toBe(true);
    expect(w.combat.state).not.toBe('attack');
    expect(vis(w).visible).toBe(false);
  });

  it('forms hilt -> point at once (no delay), whole through the hit frames, unravels only in the recovery end', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    const a = w.combat.attack!;
    expect(a.id).toBe('sword1');
    const seen: { f: number; r: number; ph: string }[] = [];
    while (w.combat.state === 'attack') { const v = vis(w); seen.push({ f: w.combat.frame, r: v.reveal, ph: v.phase }); run(w, 1); }
    expect(seen[0].r).toBeGreaterThanOrEqual(0); // frame 0: forming
    // whole by ~40 ms (2.4 frames)
    for (const s of seen) if (s.f >= 3) expect(s.r === 1 || s.ph === 'dissolve', `f${s.f}`).toBe(true);
    // the hit frames: whole
    for (const s of seen) if (s.f >= a.startup && s.f < a.startup + a.active) expect(s.r, `hit f${s.f}`).toBe(1);
    // unravel: only after the hit frames, inside the last ~65 ms (3.9 frames), down to ~0 at the end
    const d = seen.filter((s) => s.ph === 'dissolve');
    expect(d.length).toBeGreaterThan(0);
    for (const s of d) expect(s.f).toBeGreaterThanOrEqual(Math.max(a.startup + a.active, totalFrames(a) - 3.9));
    expect(d[d.length - 1].r).toBeLessThan(0.5);
    for (let i = 1; i < d.length; i++) expect(d[i].r).toBeLessThanOrEqual(d[i - 1].r);
    expect(vis(w).visible).toBe(false); // gone once the attack ended
  });

  it('frames and recovery are not changed by the sprite (sword attacks keep their data)', () => {
    expect([ATTACKS.sword1.startup, ATTACKS.sword1.active, ATTACKS.sword1.recovery]).toEqual([3, 4, 6]);
    expect(ATTACKS.sword3.recovery).toBe(12);
    expect(ATTACKS.swordCharge.recovery).toBe(18);
  });

  it('a reserved combo hit keeps the sword whole and the next hit starts with it (carried)', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']);
    while (w.combat.frame < w.combat.attack!.startup + w.combat.attack!.active) run(w, 1);
    step(w, [], ['attack']); // reserved during the recovery
    expect(w.combat.swordComboQueued).toBe(true);
    let minReveal = 1;
    while (w.combat.attack?.id === 'sword1') { minReveal = Math.min(minReveal, vis(w).reveal); run(w, 1); }
    expect(minReveal).toBe(1);
    expect(w.combat.attack?.id).toBe('sword2');
    expect(vis(w, true).reveal).toBe(1);
    expect(vis(w, false).reveal).toBeLessThan(1); // not carried: forms again
  });

  it('cut off (hit / cancel) or the air spin: nothing drawn', () => {
    const w = makeWorld(); settle(w, 2);
    step(w, [], ['attack']); run(w, 3);
    expect(vis(w).visible).toBe(true);
    w.combat.cancel();
    expect(vis(w).visible).toBe(false);
    // air spin (sword air attack in free air): the body ball, no sword sprite
    step(w, [], ['jump']); run(w, 6, ['jump']);
    step(w, [], ['attack']); run(w, 1);
    expect(w.combat.attack?.id).toBe('swordSpin');
    for (let i = 0; i < 8 && w.combat.attack; i++) { expect(vis(w).visible).toBe(false); run(w, 1); }
  });

  it('needle and bomb never show the sword', () => {
    const w = makeWorld(); settle(w, 2);
    for (const weapon of ['needle', 'bind'] as const) {
      step(w, [], ['nextWeapon']); settle(w, 20); // sword -> needle -> bind (S)
      step(w, [], ['attack']);
      expect(w.combat.attack?.weapon).toBe(weapon);
      for (let i = 0; i < 6; i++) { expect(vis(w).visible).toBe(false); run(w, 1); }
      settle(w, 40);
    }
  });
});
