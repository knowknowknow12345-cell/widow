import { describe, expect, it } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ATTACKS } from '../src/combat/AttackData';
import { SLASH_FX_KINDS, SWORD_ATTACK_FX, CHARGE_IMPACT_FRAME, SLASH_03_GROUND_TIP } from '../src/config/SlashFx';
import { makeWorld, run, settle, step } from './helpers';
import type { GameWorld } from '../src/core/GameWorld';
import type { SpriteFx } from '../src/core/Effects';

const FX_DIR = join(__dirname, '../assets/effects/sword');
const pngSize = (f: string) => { const b = readFileSync(f); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

const dummyWorld = (x = 260, kind: 'dummy' | 'infiniteDummy' = 'infiniteDummy') => {
  const w = makeWorld([], [{ kind, x, y: 400 }]);
  w.flags.aiStop = true;
  settle(w, 2);
  return w;
};
const swordFx = (w: GameWorld): SpriteFx[] => w.fx.sprites.filter((s) => s.group === 'playerSword');
const kinds = (w: GameWorld) => w.fx.sprites.map((s) => s.kind);
/** Full charge on the ground then release (the press itself starts the basic slash first). */
const chargeRelease = (w: GameWorld) => {
  step(w, [], ['attack']);
  for (let i = 1; i < 60; i++) step(w, ['attack']);
  step(w, [], [], ['attack']);
};
/** Run until the charged slash sprite appears; returns the tick count. */
const untilChargeSlash = (w: GameWorld) => {
  for (let i = 0; i < 40; i++) {
    const s = swordFx(w)[0];
    if (s && w.combat.attack?.kind === 'charge') return i;
    run(w, 1);
  }
  throw new Error('no charged slash');
};

describe('slash sprite resources', () => {
  it('5 sheets x 10 frames, one canvas size per sheet (matches meta.json), originals kept', () => {
    const meta = JSON.parse(readFileSync(join(FX_DIR, 'meta.json'), 'utf8'));
    expect(meta.fps).toBe(60);
    for (const k of SLASH_FX_KINDS) {
      expect(existsSync(join(FX_DIR, 'source', `${k}.webp`))).toBe(true);
      for (let i = 1; i <= 10; i++) {
        const sz = pngSize(join(FX_DIR, k, `${String(i).padStart(2, '0')}.png`));
        expect(sz).toEqual({ w: meta.sheets[k].w, h: meta.sheets[k].h });
      }
    }
    // target sizes (H = 96): the sheet's biggest frame, not each frame, is sized
    const H = 96, s = meta.sheets;
    const big = (k: string, ax: 0 | 1) => Math.max(...s[k].frameBounds.filter(Boolean).map((b: number[]) => b[2 + ax] - b[ax]));
    expect(Math.abs(big('slash_01', 0) - 1.1 * H)).toBeLessThanOrEqual(2);
    expect(Math.abs(big('slash_02', 1) - 1.2 * H)).toBeLessThanOrEqual(2);
    expect(Math.abs(big('slash_03', 1) - 1.5 * H)).toBeLessThanOrEqual(2);
    expect(Math.abs(big('slash_charge_impact', 1) - 1.5 * H)).toBeLessThanOrEqual(2);
    expect(Math.abs(big('slash_dash', 0) - 1.5 * H)).toBeLessThanOrEqual(2);
    // the original grows then fades: the first frame is much smaller than the 5th
    const area = (b: number[] | null) => (b ? (b[2] - b[0]) * (b[3] - b[1]) : 0);
    for (const k of SLASH_FX_KINDS) expect(area(s[k].frameBounds[0])).toBeLessThan(area(s[k].frameBounds[4]) * 0.5);
  });

  it('every sword attack has a slash sheet (the spin uses the spin slash); no other weapon uses one', () => {
    for (const a of Object.values(ATTACKS)) {
      if (a.tech) { expect(SWORD_ATTACK_FX[a.id], a.id).toBeUndefined(); continue; } // drawn by TechniqueRenderer
      if (a.spin) expect(SWORD_ATTACK_FX[a.id], a.id).toBeUndefined();
      else if (a.weapon === 'sword') expect(SWORD_ATTACK_FX[a.id], a.id).toBeDefined();
      else expect(SWORD_ATTACK_FX[a.id], a.id).toBeUndefined();
    }
  });
});

describe('slash playback', () => {
  it('3-hit combo: slash_01 / 02 / 03, each 10 ticks at 60 fps, appearing with the hitbox', () => {
    const w = makeWorld(); settle(w, 2); // no enemy: no hitstop, so the frames advance every tick
    const seen: { kind: string; spawn: number; box: boolean; frames: number[] }[] = [];
    let maxAlive = 0;
    for (let i = 0; i < 90; i++) {
      step(w, [], i % 4 === 0 && i < 50 ? ['attack'] : []);
      maxAlive = Math.max(maxAlive, swordFx(w).length);
      for (const s of swordFx(w)) {
        let rec = seen.find((r) => r.kind === s.kind && r.spawn === s.attackId);
        if (!rec) { rec = { kind: s.kind, spawn: s.attackId, box: w.combat.hitbox.rects.length > 0, frames: [] }; seen.push(rec); }
        rec.frames.push(w.fx.spriteFrame(s));
      }
    }
    expect(seen.map((r) => r.kind).slice(0, 3)).toEqual(['slash_01', 'slash_02', 'slash_03']);
    for (const r of seen.slice(0, 3)) expect(r.box, r.kind).toBe(true); // first visible frame = hitbox frame
    // never two player slashes at once
    expect(maxAlive).toBe(1);
    // the last one plays out fully: frames 1..10 in order, one per tick
    const last = seen[2];
    expect(last.frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('the next attack removes the previous slash before its own appears', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    run(w, 4);
    expect(swordFx(w).map((s) => s.kind)).toEqual(['slash_01']);
    // press again: as soon as sword2 starts, slash_01 is gone (no forced wait)
    let started = -1;
    for (let i = 0; i < 20; i++) {
      step(w, [], i === 0 ? ['attack'] : []);
      if (w.combat.attack?.id === 'sword2') { started = i; break; }
    }
    expect(started).toBeGreaterThanOrEqual(0);
    expect(kinds(w)).not.toContain('slash_01');
  });

  it('a cancelled / hit attack takes its slash with it', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    run(w, 4);
    expect(swordFx(w).length).toBe(1);
    w.combat.cancel();
    expect(swordFx(w).length).toBe(0);
  });

  it('hitstop freezes the slash with the rest of the game', () => {
    const w = dummyWorld();
    step(w, [], ['attack']);
    run(w, 3);
    const s = swordFx(w)[0];
    expect(s).toBeDefined();
    w.time.hitstop(5);
    const f = w.fx.spriteFrame(s);
    run(w, 5);
    expect(w.fx.spriteFrame(s)).toBe(f);
    run(w, 1);
    expect(w.fx.spriteFrame(s)).toBe(f + 1);
  });

  it('left facing mirrors the slash and its position', () => {
    const r = makeWorld(); settle(r, 2);
    step(r, [], ['attack']); run(r, 4);
    const l = makeWorld(); settle(l, 2);
    run(l, 1, ['left']);
    step(l, [], ['attack']); run(l, 4);
    const sr = swordFx(r)[0], sl = swordFx(l)[0];
    expect(sr.facing).toBe(1);
    expect(sl.facing).toBe(-1);
    expect(sl.x - l.player.cx).toBeCloseTo(-(sr.x - r.player.cx), 3);
    expect(sl.y).toBeCloseTo(sr.y, 3);
  });

  it('frame rate independence: the playback is driven by fixed ticks and the fps setting only', () => {
    const w = makeWorld(); settle(w, 2);
    w.tuning.slashFxFps = 30;
    step(w, [], ['attack']);
    let alive = 0;
    for (let i = 0; i < 40; i++) { run(w, 1); if (swordFx(w).length) alive++; }
    expect(alive).toBe(20); // 10 frames at 30 fps = 20 ticks
  });
});

describe('charged sword: slash_03 + ground shockwave', () => {
  it('main slash is slash_03 scaled up; the shockwave starts on its 5th frame and plays its own 10 frames', () => {
    const w = makeWorld(); settle(w, 2);
    chargeRelease(w);
    untilChargeSlash(w);
    const main = swordFx(w)[0];
    expect(main.kind).toBe('slash_03');
    expect(main.scale).toBeCloseTo(w.tuning.chargeSlashFxScale, 5);
    // anchored by the crescent's lower end, which is where the shockwave will rise
    expect(main.anchor).toEqual(SLASH_03_GROUND_TIP);
    expect(main.y).toBeCloseTo(w.player.box.y + w.player.box.h, 3);
    const rows: [number, number | null][] = [];
    for (let t = 0; t < 16; t++) {
      const m = w.fx.sprites.find((s) => s === main);
      const imp = w.fx.sprites.find((s) => s.kind === 'slash_charge_impact');
      rows.push([m ? w.fx.spriteFrame(m) + 1 : 0, imp ? w.fx.spriteFrame(imp) + 1 : null]);
      run(w, 1);
    }
    // spec 6.4 timeline
    expect(rows.slice(0, 15)).toEqual([
      [1, null], [2, null], [3, null], [4, null], [5, 1], [6, 2], [7, 3], [8, 4], [9, 5], [10, 6],
      [0, 7], [0, 8], [0, 9], [0, 10], [0, null],
    ]);
    expect(CHARGE_IMPACT_FRAME).toBe(5);
    expect(w.combat.groundImpacts).toBe(1);
  });

  it('shockwave sits on the floor ahead, stays at its world position, leaves a fading mark', () => {
    const w = makeWorld(); settle(w, 2);
    chargeRelease(w);
    untilChargeSlash(w);
    run(w, 4);
    const imp = w.fx.sprites.find((s) => s.kind === 'slash_charge_impact')!;
    expect(imp).toBeDefined();
    const floor = w.player.box.y + w.player.box.h;
    expect(imp.y).toBeCloseTo(floor, 3);
    expect(imp.x).toBeGreaterThan(w.player.cx);
    expect(w.fx.groundMarks.length).toBe(1);
    // the shockwave rises from the slash's lower end
    const main = swordFx(w)[0];
    expect(main).toBeDefined();
    expect(Math.abs(imp.x - main.x)).toBeLessThan(1);
    expect(imp.y).toBeCloseTo(main.y, 3);
    const x0 = imp.x;
    run(w, 30, ['left']); // she moves away: the shockwave does not follow
    expect(imp.x).toBe(x0);
    // mark: 0.4-0.6 s, then gone; no hitbox from either
    expect(w.tuning.groundMarkLife).toBeGreaterThanOrEqual(0.4);
    expect(w.tuning.groundMarkLife).toBeLessThanOrEqual(0.6);
    run(w, 40);
    expect(w.fx.groundMarks.length).toBe(0);
  });

  it('the shockwave adds no damage: one hit of the charge damage', () => {
    const w = dummyWorld(250, 'dummy');
    const e = w.enemies[0];
    chargeRelease(w);
    const before = e.hp;
    const hits0 = w.combat.hitsLanded;
    untilChargeSlash(w);
    run(w, 30);
    expect(w.combat.hitsLanded - hits0).toBe(1);
    expect(before - e.hp).toBeCloseTo(ATTACKS.swordCharge.damage * w.tuning.damageMultiplier, 3);
  });

  it('the 5th-frame event fires once even when frames are skipped (fps 120 = 2 frames a tick)', () => {
    const w = makeWorld(); settle(w, 2);
    w.tuning.slashFxFps = 120;
    chargeRelease(w);
    untilChargeSlash(w);
    run(w, 20);
    expect(w.combat.groundImpacts).toBe(1);
    expect(w.fx.groundMarks.length).toBeLessThanOrEqual(1);
  });

  it('no floating shockwave: over a pit (no floor ahead within reach) or in the air there is none', () => {
    // pit right in front of the feet: the search steps back toward her and finds her own floor edge
    const w = makeWorld(); settle(w, 2);
    chargeRelease(w);
    untilChargeSlash(w);
    run(w, 6);
    const imp = w.fx.sprites.find((s) => s.kind === 'slash_charge_impact');
    expect(imp && w.collision.solidAt(imp.x, imp.y + 1)).toBeTruthy();
    // air charge: no shockwave at all
    const a = makeWorld(); settle(a, 2);
    step(a, [], ['attack']);
    for (let i = 0; i < 60; i++) step(a, ['attack']);
    run(a, 1, ['jump', 'attack'], ['jump']);
    run(a, 8, ['jump', 'attack']);
    step(a, ['jump'], [], ['attack']);
    run(a, 30);
    expect(a.combat.groundImpacts).toBe(0);
    expect(a.fx.sprites.some((s) => s.kind === 'slash_charge_impact')).toBe(false);
  });
});

describe('dash slash', () => {
  it('slash_dash follows the rush while active, then stays where it was', () => {
    const w = makeWorld(); settle(w, 2);
    run(w, 1, ['right', 'dash'], ['dash']);
    step(w, ['right', 'dash'], ['attack']);
    let s: SpriteFx | undefined;
    for (let i = 0; i < 10 && !s; i++) { run(w, 1, ['right', 'dash']); s = swordFx(w)[0]; }
    expect(s!.kind).toBe('slash_dash');
    const rel0 = s!.x - w.player.cx;
    run(w, 2, ['right', 'dash']);
    expect(s!.x - w.player.cx).toBeCloseTo(rel0, 3); // keeps up with the player
    for (let i = 0; i < 20 && s!.followTicks > 0; i++) run(w, 1, ['right', 'dash']);
    const x = s!.x;
    run(w, 1, ['right', 'dash']);
    if (swordFx(w).includes(s!)) expect(s!.x).toBe(x); // fading part stays put
    run(w, 20);
    expect(swordFx(w).length).toBe(0); // never lingers
  });
});
