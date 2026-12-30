import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import type { PartId } from '../src/config/AtParts';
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
