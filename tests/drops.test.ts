import { describe, expect, it } from 'vitest';
import { newAbsorb } from '../src/config/AtAbilities';
import { DROPS, drawDrop, Drops, leavesDrop } from '../src/combat/Drops';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import type { GameWorld } from '../src/core/GameWorld';
import type { PartId } from '../src/config/AtParts';
import { gimmickWorld, run, step } from './helpers';

/** Recovery items (STAGE 03 명세 12, 13.3): one system for every stage. */
const N = 200000;
function share(factor: number, special = false): { small: number; large: number; special: number; none: number } {
  const d = new Drops(null as unknown as GameWorld, 77), n = { small: 0, large: 0, special: 0, none: 0 };
  for (let i = 0; i < N; i++) n[drawDrop(d.rand(), factor, special) ?? 'none']++;
  return { small: n.small / N, large: n.large / N, special: n.special / N, none: n.none / N };
}

describe('chances', () => {
  it('8 % / 1 % / 91 % over 200 000 draws; 16 % / 2 % / 82 % with the circuit; one draw, one result', () => {
    const a = share(1), b = share(DROPS.recycle);
    expect(a.small).toBeCloseTo(0.08, 2); expect(a.large).toBeCloseTo(0.01, 2); expect(a.none).toBeCloseTo(0.91, 2);
    expect(b.small).toBeCloseTo(0.16, 2); expect(b.large).toBeCloseTo(0.02, 2); expect(b.none).toBeCloseTo(0.82, 2);
    expect([drawDrop(0.0799), drawDrop(0.0801), drawDrop(0.0899), drawDrop(0.0901)]).toEqual(['small', 'large', 'large', null]);
  });
  it('special AT: 5 % / 10 % of the same single draw, only once she has absorbed something', () => {
    const a = share(1, true), b = share(DROPS.recycle, true);
    expect([a.small, a.large, a.special, a.none].map((v) => +v.toFixed(2))).toEqual([0.08, 0.01, 0.05, 0.86]);
    expect([b.small, b.large, b.special, b.none].map((v) => +v.toFixed(2))).toEqual([0.16, 0.02, 0.1, 0.72]);
    expect(share(1).special).toBe(0);
  });
  it('really asked for with every ordinary enemy, whatever she kills it with; twice the chance only while the circuit is worn', () => {
    const kills = (parts: PartId[], kind: 'melee' | 'atFlyer'): number => {
      let n = 0;
      const w = gimmickWorld([], [], Array.from({ length: 40 }, () => ({ kind, x: 600, y: 400 }))); w.parts = new Set(parts); w.flags.aiStop = true;
      for (let k = 0; k < 75; k++) { for (const e of w.enemies) { e.reset(); w.combatSys.defeat(e); w.combatSys.defeat(e); } w.drops.clear(); run(w, 1); n += w.drops.items.length; }
      expect(w.drops.drawn).toBe(3000); return n / 3000;
    };
    const a = kills([], 'melee'), b = kills(['recycler'], 'atFlyer');
    // 14 % and 28 % since special AT items exist (화염 추가 수정 6): the test world owns the abilities
    expect(a).toBeGreaterThan(0.12); expect(a).toBeLessThan(0.16); expect(b).toBeGreaterThan(0.255); expect(b).toBeLessThan(0.305);
    const w = gimmickWorld([], [], Array.from({ length: 40 }, () => ({ kind: 'melee' as const, x: 600, y: 400 }))); w.special.load(newAbsorb()); w.flags.aiStop = true;
    for (let k = 0; k < 75; k++) { for (const e of w.enemies) { e.reset(); w.combatSys.defeat(e); } expect(w.drops.items.some((d) => d.kind === 'special')).toBe(false); w.drops.clear(); }
  });
  it('bosses, story people, dummies and targets leave nothing; one enemy is asked once per life', () => {
    const none = Object.values(ENEMY_DEFS).filter((d) => !leavesDrop({ def: d } as never)).map((d) => d.kind);
    expect(none.sort()).toEqual(['atBoss', 'boss', 'chief', 'doctor', 'dummy', 'flameDummy', 'furnace', 'infiniteDummy', 'trainingDummy', 'trainingDummyFar', 'trainingDummyHigh', 'victorCross']);
    const w = gimmickWorld([], [], [{ kind: 'melee', x: 500, y: 400 }]); w.combatSys.defeat(w.enemies[0]); run(w, 200); w.combatSys.defeat(w.enemies[0]); run(w, 10); expect(w.drops.drawn).toBe(1);
    w.enemies[0].reset(); w.combatSys.defeat(w.enemies[0]); run(w, 2); expect(w.drops.drawn).toBe(2);
  });
});

describe('the thing itself', () => {
  it('pops up, falls, bounces a little, rests on the floor; gone after ten seconds, never through the floor', () => {
    const w = gimmickWorld([]), d = w.drops.spawn('small', 500, 300)!; const y0 = d.box.y; let top = y0, bounces = 0, up = false;
    for (let i = 0; i < 590; i++) { run(w, 1); top = Math.min(top, d.box.y); if (d.vy < 0 && !up && d.age > 0.5) bounces++; up = d.vy < 0; expect(d.box.y + d.box.h).toBeLessThanOrEqual(400.01); }
    expect(top).toBeLessThan(y0 - 12); expect(bounces).toBeGreaterThan(0); expect(d.resting).toBe(true); expect(w.drops.items.length).toBe(1);
    run(w, 20); expect(w.drops.items.length).toBe(0);
  });
  it('walls hold it; lava and blades swallow it', () => {
    const w = gimmickWorld([], [{ x: 520, y: 200, w: 20, h: 200 }]), d = w.drops.spawn('large', 508, 300)!; d.vx = 400; run(w, 60); expect(d.box.x + d.box.w).toBeLessThanOrEqual(520.01);
    const l = gimmickWorld([{ kind: 'lava', id: 'l', rect: { x: 450, y: 390, w: 100, h: 40 } }]); l.drops.spawn('small', 500, 340); run(l, 90); expect(l.drops.items.length).toBe(0);
    const s = gimmickWorld([{ kind: 'saw', id: 's', x: 500, y: 390, r: 30 }]); s.drops.spawn('small', 500, 320); run(s, 90); expect(s.drops.items.length).toBe(0);
  });
  it('a machine shot down in the air leaves it there and it comes down', () => {
    const w = gimmickWorld([], [], [{ kind: 'atFlyer', x: 500, y: 300 }]), e = w.enemies[0];
    for (let k = 0; k < 400 && !w.drops.items.length; k++) { e.reset(); w.combatSys.defeat(e); run(w, 1); }
    const d = w.drops.items[0]; expect(d.box.y).toBeLessThan(300); w.player.box.x = 40; run(w, 120); expect(d.resting).toBe(true);
  });
  it('touched: heals at once what is missing, says so, holds nothing up', () => {
    for (const [kind, hp, got] of [['small', 50, 20], ['large', 20, 60], ['large', 85, 15], ['small', 100, 0]] as const) {
      const w = gimmickWorld([]); w.player.hp = hp; w.drops.spawn(kind, 300, 380); const x = w.player.box.x; let said = '';
      for (let i = 0; i < 40; i++) { step(w, ['right']); for (const e of w.events) if (e.type === 'heal') { expect(e.amount).toBe(got); said = w.fx.texts.at(-1)!.text; expect(w.player.healed).not.toBeNull(); } }
      expect([w.player.hp, said, w.drops.items.length]).toEqual([hp + got, `+${got}`, 0]); expect(w.player.box.x - x).toBeCloseTo((280 * 40) / 60, 0);
    }
  });
  it('a restart leaves none lying about', () => { const w = gimmickWorld([]); w.drops.spawn('small', 500, 300); w.respawn(); expect(w.drops.items.length).toBe(0); });
});
