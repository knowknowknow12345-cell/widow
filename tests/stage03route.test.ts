import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import type { PartId } from '../src/config/AtParts';
import { allWeapons } from '../src/config/Weapons';
import { Bot03, drive, foundryWorld } from './bot03';

/** Checkpoint to checkpoint with keys only (명세 3.2, 16: sword, needle, base movement, wire; no part, no MEMORIES ability). */
const LEGS: [string | null, number, number, string][] = [
  [null, 10, 60, 'sort'], ['sort', 208, 60, 'press'], ['press', 387, 60, 'crusher'], ['furnace', 1786, 44, 'furnaceMid'], ['furnaceMid', 1899, 44, 'assembly'],
  ['assembly', 1982, 30, 'assemblyLow'], ['assemblyLow', 2055, 62, 'finalGate'],
];
function leg(id: string | null, x: number, row: number, parts: PartId[], foes: boolean, wait = 0) {
  const w = foundryWorld(parts, foes); w.checkpoint = { x: x * 16, y: row * 16 }; w.respawn();
  for (let i = 0; i < wait; i++) w.update(InputState.EMPTY);
  const b = new Bot03(w), r = drive(w, b, b.leg(id), 20_000);
  return { ...r, seen: [...w.gimmicks.activated] };
}

describe('STAGE 03: the way, without any part', () => {
  for (const [id, x, row, next] of LEGS) it(`${id ?? 'the yard'} → ${next}`, () => { const r = leg(id, x, row, [], false); expect([r.error, r.error ? r.log.slice(-6) : []]).toEqual([null, []]); expect(r.seen).toContain(next); });
  it('the same with everything on that changes how she moves', () => {
    for (const [id, x, row] of LEGS.slice(0, 3)) expect([id, leg(id, x, row, ['accelerator', 'refresh', 'release'] as PartId[], false).error]).toEqual([id, null]);
  });
});

describe('STAGE 03: with everybody in the way, sword only', () => {
  for (const [id, x, row, next] of LEGS) it(`${id ?? 'the yard'} → ${next}`, () => {
    // like a player she may have to try again: within five tries, each at another moment of the machines
    let r = leg(id, x, row, [], true); for (let i = 1; i < 5 && r.error; i++) r = leg(id, x, row, [], true, i * 50);
    expect([r.error, r.error ? r.log.slice(-6) : []]).toEqual([null, []]); expect(r.seen).toContain(next);
  });
});

describe('STAGE 03: the hidden things, fetched and carried out without any part (명세 16)', () => {
  for (const [item, x, row] of [['absorber', 338, 60], ['accelerator', 523, 44], ['recycler', 1899, 44], ['core_foundry', 2055, 62]] as const) it(item, () => {
    const w = foundryWorld(); w.checkpoint = { x: x * 16, y: row * 16 }; w.respawn();
    const b = new Bot03(w), r = drive(w, b, b.hidden(item)); expect([r.error, r.got]).toEqual([null, [item]]);
  });
});

describe('STAGE 03: the shut maintenance room (취약한 천장)', () => {
  const at = (x: number) => { const w = foundryWorld(); w.checkpoint = { x: x * 16, y: 44 * 16 }; w.respawn(); for (let i = 0; i < 30; i++) w.update(InputState.EMPTY); return w; };
  const keys = (w: ReturnType<typeof at>, n: number, held: Action[], first = held) => { for (let i = 0; i < n; i++) w.update(InputState.of({ held, pressed: i ? [] : first })); };
  const plunge = (w: ReturnType<typeof at>) => { keys(w, 22, ['jump']); keys(w, 1, ['down', 'attack']); keys(w, 60, []); };
  it('from anywhere under it the field reaches the hatch, and the scanner has long told of the part', () => {
    for (const x of [484, 488, 494, 500, 505]) { const w = at(x), h = w.gimmicks.attr.get('storeCeiling')!; w.parts = new Set<PartId>(['scanner']); keys(w, 60, []); expect(w.scanner.distance, String(x)).toBeGreaterThan(0); expect(h.phase).toBe('whole'); plunge(w); expect(h.phase, String(x)).not.toBe('whole'); }
  });
  it('no other weapon, no wire, no unpaid plunge, no flame opens it; the way on is open all the same', () => {
    const w = at(494.5), h = w.gimmicks.attr.get('storeCeiling')!, k = w.combat; k.loadout = allWeapons();
    for (const [melee, ranged, i] of [['sword', 'needle', 0], ['sword', 'needle', 1], ['spear', 'gun', 0], ['spear', 'gun', 1], ['sword', 'needle', 2]] as const) {
      k.loadout.equipped = { melee, ranged }; k.weaponIndex = i; const fired = k.attacksStarted;
      for (const jump of [false, true]) { keys(w, 2, ['up', 'attack'], jump ? ['jump', 'attack'] : ['attack']); keys(w, 70, ['up']); keys(w, 60, ['up', 'attack'], ['attack']); keys(w, 60, ['up']); }
      expect(k.attacksStarted + w.combatSys.bombsExploded, `${melee} ${ranged} ${i}`).toBeGreaterThan(fired); expect(h.phase, `${melee} ${ranged} ${i}`).toBe('whole');
    }
    k.loadout.equipped = { melee: 'sword', ranged: 'needle' }; k.weaponIndex = 0;
    keys(w, 1, ['up', 'wire']); keys(w, 60, []); keys(w, 60, ['down']);
    while (w.special.can('gravity')) w.special.use('gravity');
    for (let i = 0; i < 200 && !w.player.grounded; i++) keys(w, 1, ['down'], []);
    plunge(w); expect(w.combat.landed?.paid).toBe(false); expect(h.phase).toBe('whole'); expect(h.solid.disabled).toBeFalsy();
  });
});
