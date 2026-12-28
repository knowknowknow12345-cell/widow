import { describe, expect, it } from 'vitest';
import { acquire, newAtParts, PARTS, partsCost, SCANNER, togglePart, type PartId } from '../src/config/AtParts';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { FallingContainerSpec, SpikesSpec } from '../src/gimmicks/GimmickData';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { gimmickWorld, makeWorld, playerInsideTerrain, run, step, until } from './helpers';

/** AT part REVERSE: the opposite arrow turns a running dash around; everything else of the dash stays as it is. */

const on = (w: GameWorld, ...ids: PartId[]): GameWorld => { w.parts = new Set(ids); return w; };
const other = (d: Action): Action => (d === 'right' ? 'left' : 'right');
type Kind = 'dash' | 'airDash';

/** The first tick of a dash to the right, on the ground or in the air. */
function dashing(kind: Kind, ids: PartId[] = ['reverse'], w = makeWorld()): GameWorld {
  on(w, ...ids);
  if (kind === 'airDash') { run(w, 1, ['jump'], ['jump']); run(w, 12, ['jump']); }
  step(w, ['right'], ['dash']);
  expect(w.player.move).toBe(kind);
  return w;
}

/** Holds C to the end of the dash; `turn(i)` = arrow of tick i. Ticks, path length, dashes used, C kept held on. */
function follow(w: GameWorld, kind: Kind, turn: (i: number) => Action) {
  let ticks = 0, path = 0, turns = 0, dir = w.player.dashDir;
  while (w.player.move === kind && ticks < 200) {
    const x = w.player.box.x;
    step(w, [turn(ticks), 'dash']);
    if (w.player.move !== kind) break;
    path += Math.abs(w.player.box.x - x);
    if (w.player.dashDir !== dir) { dir = w.player.dashDir; turns++; }
    ticks++;
  }
  return { ticks, path, turns };
}

describe('REVERSE: data and loadout', () => {
  it('costs 1, says what the spec says, is put on and taken off like any part', () => {
    expect(PARTS.reverse).toMatchObject({ code: 'REVERSE', name: '리버스', cost: 1, effect: '대시 도중 반대 방향으로 전환할 수 있다.' });
    const s = newAtParts();
    expect(togglePart(s, 'reverse')).toBe('none');
    expect([acquire(s, 'reverse'), acquire(s, 'reverse')]).toEqual([true, false]);
    expect(togglePart(s, 'reverse')).toBe('on');
    expect(partsCost(s.equipped)).toBe(1);
    expect(togglePart(s, 'reverse')).toBe('off');
  });

  it('lies where the old part lay, and the scanner hears it', () => {
    const w = on(new GameWorld(undefined, buildCheonhangStage()), 'scanner');
    const it0 = w.gimmicks.atItems.filter((i) => i.item === 'reverse');
    expect(it0).toHaveLength(1);
    expect([it0[0].x, it0[0].y]).toEqual([512 * 16, 30 * 16]);
    w.checkpoint = { x: 506 * 16, y: 30 * 16 };
    w.respawn();
    expect(Math.abs(it0[0].x - w.player.cx)).toBeLessThan(SCANNER.range);
    let pings = 0;
    for (let i = 0; i < 180; i++) { w.update(InputState.EMPTY); pings += w.sounds.filter((s) => s === 'scanPing').length; w.sounds.length = 0; }
    expect(pings).toBeGreaterThan(0);
  });
});

describe('REVERSE: turning', () => {
  for (const kind of ['dash', 'airDash'] as const) {
    const speed = (w: GameWorld): number => (kind === 'dash' ? w.tuning.dashSpeed : w.tuning.airDashSpeed);

    it(`${kind}: turns on that very tick at full speed, facing and afterimages with it, and back again`, () => {
      const w = dashing(kind);
      run(w, 3, ['right', 'dash']);
      const y = w.player.cy, left = w.player.airDashesLeft;
      for (const d of ['left', 'right', 'left'] as const) {
        const sign = d === 'left' ? -1 : 1, x = w.player.cx;
        step(w, [d, 'dash']);
        expect(w.player.move).toBe(kind);
        expect(w.player.vel.x).toBe(sign * speed(w));
        expect(w.player.cx - x).toBeCloseTo((sign * speed(w)) / 60, 5);
        expect(w.player.facing).toBe(sign);
        w.fx.afterImages.length = 0;
        run(w, 1, [d, 'dash']);
        until(w, () => w.fx.afterImages.length > 0, 2, [d, 'dash']);
        expect(w.fx.afterImages.at(-1)!.facing).toBe(sign);
      }
      expect(w.player.airDashesLeft).toBe(left);
      expect(w.player.cy).toBeCloseTo(y, 5);
    });

    it(`${kind}: the last arrow pressed counts, also with the first one still held`, () => {
      const w = dashing(kind);
      step(w, ['right', 'dash'], ['left']);
      expect(w.player.dashDir).toBe(-1);
      run(w, 3, ['right', 'left', 'dash']);
      expect(w.player.dashDir).toBe(-1);
      step(w, ['right', 'dash'], [], ['left']);
      expect(w.player.dashDir).toBe(1);
    });

    it(`${kind}: turning never makes it longer: same ticks and same path in all, whatever the turning`, () => {
      const plain = follow(dashing(kind, []), kind, () => 'right');
      for (const every of [1, 2, 3, 5]) {
        const t = follow(dashing(kind), kind, (i) => (Math.floor(i / every) % 2 ? 'right' : 'left'));
        expect(t.turns).toBeGreaterThan(1);
        expect(t.ticks, `every ${every}`).toBe(plain.ticks);
        expect(t.path).toBeCloseTo(plain.path, 4);
      }
    });

    it(`${kind}: letting go of C ends it on that tick, also right after or together with a turn`, () => {
      const w = dashing(kind);
      run(w, 2, ['left', 'dash']);
      step(w, ['left'], [], ['dash']);
      expect(w.player.move).not.toBe(kind);
      expect(w.player.vel.x).toBe(-w.tuning.runSpeed);
      const w2 = dashing(kind);
      step(w2, ['left'], ['left'], ['dash']);
      expect(w2.player.move).not.toBe(kind);
      expect(Math.abs(w2.player.vel.x)).toBe(w2.tuning.runSpeed);
    });

    it(`${kind}: without the part, or with it taken off again, it is the dash it always was`, () => {
      const off = dashing(kind);
      off.parts = new Set();
      for (const w of [dashing(kind, []), off]) {
        step(w, ['left', 'dash']);
        if (kind === 'dash') { expect(w.player.move).toBe('run'); expect(w.player.vel.x).toBe(-w.tuning.runSpeed); }
        else { expect(w.player.move).toBe('airDash'); expect(w.player.vel.x).toBe(w.tuning.airDashSpeed); }
      }
    });
  }

  it('no second air dash out of turning; landing gives it back as before', () => {
    const w = dashing('airDash');
    expect(w.player.airDashesLeft).toBe(0);
    follow(w, 'airDash', (i) => (i % 2 ? 'right' : 'left'));
    expect(w.player.airDashesLeft).toBe(0);
    step(w, ['left'], ['dash']);
    expect(w.player.move).not.toBe('airDash');
    until(w, () => w.player.grounded, 200);
    expect(w.player.airDashesLeft).toBe(1);
  });

  it('holding C past the end does not dash again, turning or not', () => {
    const w = dashing('dash');
    follow(w, 'dash', (i) => (i % 2 ? 'right' : 'left'));
    for (let i = 0; i < 30; i++) { step(w, [i % 2 ? 'right' : 'left', 'dash']); expect(w.player.move).not.toBe('dash'); }
  });

  it('under water: the short burst turns too and is no longer for it', () => {
    const swim = (ids: PartId[]): GameWorld => {
      const w = on(makeWorld(), ...ids);
      w.gimmicks.water.add({ id: 'w', kind: 'water', level: 0, rects: [{ x: 0, y: 0, w: 2000, h: 400 }] });
      w.player.placeAt(600, 250);
      run(w, 5);
      step(w, ['right'], ['dash']);
      expect(w.player.move).toBe('airDash');
      return w;
    };
    const a = follow(swim([]), 'airDash', () => 'right'), b = follow(swim(['reverse']), 'airDash', (i) => (i % 2 ? 'right' : 'left'));
    expect(b.turns).toBeGreaterThan(2);
    expect(b.ticks).toBe(a.ticks);
    expect(b.path).toBeCloseTo(a.path, 4);
  });

  it('a dash jump goes the way she turned', () => {
    const w = dashing('dash');
    run(w, 2, ['left', 'dash']);
    step(w, ['left', 'dash'], ['jump']);
    expect(w.player.move).toBe('jump');
    expect(w.player.vel.x).toBeLessThan(-w.tuning.runSpeed);
  });

  it('with release and refresh: out of the wire into an air dash, turned, and nothing given back by it', () => {
    const w = on(makeWorld([{ x: 560, y: 0, w: 20, h: 400 }]), 'release', 'refresh', 'reverse');
    run(w, 1, ['jump'], ['jump']); run(w, 14, ['jump']);
    w.player.airDashesLeft = 0;
    step(w, ['right'], ['wire']);
    until(w, () => w.thread.phase === 'travel', 10);
    expect(w.player.airDashesLeft).toBe(1);
    step(w, ['right'], ['dash']);
    expect(w.player.move).toBe('airDash');
    const x = w.player.cx;
    run(w, 4, ['left', 'dash']);
    expect(w.player.cx).toBeLessThan(x);
    expect(w.player.airDashesLeft).toBe(0);
  });
});

describe('REVERSE: fighting out of a turned dash', () => {
  const foe = (x: number) => { const w = makeWorld([], [{ kind: 'melee', x, y: 400 }]); w.flags.aiStop = true; w.enemies[0].hp = 9999; return w; };

  for (const kind of ['dash', 'airDash'] as const) {
    it(`${kind}: the sword cuts to the side she turned to, once`, () => {
      const w = on(foe(130), 'reverse');
      if (kind === 'airDash') { w.player.placeAt(200, 380); run(w, 1); } // a little above the floor
      step(w, ['right'], ['dash']);
      run(w, 2, ['left', 'dash']);
      expect(w.player.move).toBe(kind);
      const hp = w.enemies[0].hp;
      step(w, ['left', 'dash'], ['attack']);
      expect(w.combat.attack?.kind).toBe('dash');
      expect(w.player.vel.x).toBeLessThan(0);
      let hits = 0, last = hp;
      // C held and arrows hammered through the attack and the rest of the dash
      for (let i = 0; i < 40; i++) {
        step(w, [i % 2 ? 'right' : 'left', 'dash']);
        if (w.enemies[0].hp < last) { hits++; last = w.enemies[0].hp; }
      }
      expect(hits).toBe(1);
    });
  }

  it('turn and X on the same tick: the attack goes the new way', () => {
    const w = dashing('dash');
    step(w, ['left', 'dash'], ['left', 'attack']);
    expect(w.combat.attack?.kind).toBe('dash');
    expect(w.player.facing).toBe(-1);
    expect(w.player.vel.x).toBeLessThan(0);
  });

  it('an attack under way is not turned: its rush and its box stay on its side', () => {
    const w = dashing('dash', ['reverse'], foe(150));
    step(w, ['right', 'dash'], ['attack']);
    let ticks = 0;
    while (w.combat.state === 'attack' && w.combat.attack?.kind === 'dash') {
      for (const r of w.combat.hitbox.rects) expect(r.x + r.w / 2).toBeGreaterThan(w.player.cx);
      if (w.player.forceVelX !== null) expect(w.player.vel.x).toBeGreaterThanOrEqual(0);
      step(w, ['left', 'dash']);
      ticks++;
    }
    expect(ticks).toBeGreaterThan(12);
    expect(w.enemies[0].hp).toBe(9999);
  });

  it('one dash attack per dash: turning gives no new one, and turning alone hits nobody', () => {
    const w = dashing('dash', ['reverse'], foe(330));
    w.tuning.dashDuration = 2;
    step(w, ['right'], ['dash']);
    follow(w, 'dash', (i) => (Math.floor(i / 6) % 2 ? 'right' : 'left'));
    expect(w.enemies[0].hp).toBe(9999);
    step(w, ['right'], ['dash']);
    step(w, ['right', 'dash'], ['attack']);
    until(w, () => w.combat.state !== 'attack', 60, ['right', 'dash']);
    expect(w.player.move).toBe('dash');
    const n = w.combat.attacksStarted;
    run(w, 3, ['left', 'dash']);
    expect(w.player.dashDir).toBe(-1);
    step(w, ['left', 'dash'], ['attack']);
    expect(w.combat.attack?.kind).not.toBe('dash');
    expect(w.combat.attacksStarted - n).toBeLessThanOrEqual(1);
  });

  it('needles: thrown the way she faces; the ones in the air keep their way when she turns', () => {
    const w = on(makeWorld(), 'reverse');
    step(w, [], ['nextWeapon']);
    w.tuning.dashDuration = 1;
    step(w, ['right'], ['dash']);
    step(w, ['right', 'dash'], ['attack']);
    until(w, () => w.combatSys.projectiles.length > 0, 20, ['right', 'dash']);
    const first = [...w.combatSys.projectiles], v = first.map((q) => q.vx);
    until(w, () => w.combat.state !== 'attack', 60, ['left', 'dash']);
    run(w, 3, ['left', 'dash']);
    expect(w.player.dashDir).toBe(-1);
    expect(first.map((q) => q.vx)).toEqual(v);
    expect(Math.min(...v)).toBeGreaterThan(0);
    const w2 = on(makeWorld(), 'reverse');
    step(w2, [], ['nextWeapon']);
    step(w2, ['right'], ['dash']);
    run(w2, 2, ['left', 'dash']);
    step(w2, ['left', 'dash'], ['attack']);
    until(w2, () => w2.combatSys.projectiles.length > 0, 20, ['left', 'dash']);
    expect(Math.max(...w2.combatSys.projectiles.map((q) => q.vx))).toBeLessThan(0);
  });
});

describe('REVERSE: no protection', () => {
  it('a hit lands in the middle of a turned dash as in any dash', () => {
    for (const ids of [[], ['reverse']] as PartId[][]) {
      const w = dashing('airDash', ids);
      run(w, 2, ['left', 'dash']);
      expect(w.player.invulnerable).toBe(false);
      expect(w.combatSys.hurtPlayer(20, w.player.cx + 40)).toBe('hit');
      expect(w.player.hp).toBe(80);
      expect(w.player.move).toBe('hurt');
    }
  });

  it('spikes on the floor, the ceiling, a wall and under water kill her out of a turned dash', () => {
    const S = (dir: SpikesSpec['dir'], x: number, y: number, w: number, h: number): SpikesSpec => ({ id: 's', kind: 'spikes', dir, rect: { x, y, w, h } });
    const cases: [string, SpikesSpec, boolean, boolean][] = [
      ['floor', S('up', 100, 384, 48, 16), false, false],
      ['wall', S('right', 100, 200, 16, 200), true, false],
      ['ceiling', S('down', 60, 200, 60, 100), true, false],
      ['water', S('up', 120, 180, 40, 220), true, true],
    ];
    for (const [name, spec, air, water] of cases) {
      const w = on(gimmickWorld([spec]), 'reverse');
      if (water) w.gimmicks.water.add({ id: 'w', kind: 'water', level: 0, rects: [{ x: -900, y: 0, w: 3000, h: 400 }] });
      if (air) w.player.placeAt(200, name === 'ceiling' ? 340 : 320);
      run(w, 1);
      w.player.invuln = 600;
      step(w, ['right'], ['dash']);
      run(w, 2, ['right', 'dash']);
      expect(w.player.dead, name).toBe(false);
      until(w, () => w.player.dead, 60, ['left', 'dash']);
      expect(w.player.dead, name).toBe(true);
    }
  });

  it('turning to and fro at the edge of a thin row does not slip through it', () => {
    for (const every of [1, 2, 3]) {
      const w = on(gimmickWorld([{ id: 's', kind: 'spikes', dir: 'left', rect: { x: 240, y: 300, w: 8, h: 100 } }]), 'reverse');
      w.tuning.dashSpeed = 2600; w.tuning.dashDuration = 1;
      step(w, ['right'], ['dash']);
      let far = 0;
      for (let i = 0; i < 40 && !w.player.dead; i++) { step(w, [Math.floor(i / every) % 2 ? 'left' : 'right', 'dash']); if (!w.player.dead) far = Math.max(far, w.player.box.x + w.player.box.w); }
      expect(w.player.dead).toBe(true);
      expect(far).toBeLessThan(248);
    }
  });

  it('a falling container: turning back out from under it saves her, staying under it kills her', () => {
    const c: FallingContainerSpec = { id: 'c1', kind: 'fallingContainer', x: 300, w: 160, h: 100, top: 120, bottom: 400, warn: 1, cycle: { period: 6, rest: 1.5, lift: 1.5 } };
    for (const [out, dead] of [[true, false], [false, true]] as const) {
      const w = on(gimmickWorld([c]), 'reverse');
      w.player.placeAt(330, 400);
      until(w, () => w.gimmicks.solids.containers[0].phase === 'fall', 600);
      expect(w.player.dead).toBe(false);
      step(w, ['right'], ['dash']);
      for (let i = 0; i < 16; i++) step(w, [out || i % 2 ? 'left' : 'right', 'dash']);
      run(w, 60);
      expect(w.player.dead).toBe(dead);
    }
  });

  it('terrain: never into or through a wall however she turns (narrow room, thin walls, very fast)', () => {
    for (const speed of [620, 5000]) for (const every of [1, 2, 4, 7]) {
      const w = on(makeWorld([{ x: 150, y: -40, w: 4, h: 440 }, { x: 260, y: -40, w: 4, h: 440 }, { x: 150, y: -60, w: 114, h: 20 }]), 'reverse');
      w.tuning.dashSpeed = w.tuning.airDashSpeed = speed;
      let d: Action = 'right';
      for (let i = 0; i < 600; i++) {
        if (i % every === 0) d = other(d);
        const press: Action[] = i % 25 === 0 ? ['dash'] : i % 25 === 12 ? ['jump'] : [];
        step(w, [d, 'dash', ...(i % 50 > 12 && i % 50 < 30 ? ['jump' as const] : [])], press);
        expect(playerInsideTerrain(w)).toBe(false);
        expect(w.player.box.x).toBeGreaterThanOrEqual(154 - 1e-6);
        expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(260 + 1e-6);
      }
    }
  });

  it('turning into a wall in the air ends the dash there as before', () => {
    const w = dashing('airDash', ['reverse'], makeWorld([{ x: 150, y: 0, w: 20, h: 400 }]));
    until(w, () => w.player.move !== 'airDash', 30, ['left', 'dash']);
    expect(w.player.box.x).toBeGreaterThanOrEqual(170 - 1e-6);
    expect(w.player.move).toBe('wallCling');
  });
});
