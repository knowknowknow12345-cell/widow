import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import type { PartId } from '../src/config/AtParts';
import { BL } from '../src/stages/BiolabStage';
import { drive } from './bot03';
import { Bot04, biolabWorld } from './bot04';

/** Checkpoint to checkpoint with keys only (명세 14: no part, no weapon out of MEMORIES, no combination is asked for). */
const AT: Record<string, [number, number]> = { start: [8, 40], implant: [367, 66], tissue: [466, 34], phantomGate: [580, 36], vault: [628, 58], carapaceGate: [627, 72], analysis: [717, 72], central: [816, 72] };
function play(from: string, parts: PartId[], foes: boolean, wait: number, item?: string) {
  const w = biolabWorld(parts, foes), [x, row] = AT[from]; w.checkpoint = { x: x * 16, y: (row + BL.drop) * 16 }; w.respawn();
  for (let i = 0; i < wait; i++) w.update(InputState.EMPTY);
  const b = new Bot04(w); b.fights = foes;
  return { ...drive(w, b, item ? b.hidden(item) : b.leg(from), 20_000), seen: [...w.gimmicks.activated], opened: w.gimmicks.bio.gates.filter((g) => g.open).map((g) => g.spec.id) };
}
/** Like a player she may have to try again: within five tries, each at another moment of what breathes. */
function tries(from: string, parts: PartId[], foes: boolean, item?: string) { let r = play(from, parts, foes, 0, item); for (let i = 1; i < 5 && r.error; i++) r = play(from, parts, foes, i * 37, item); return r; }
const WAY: [string, string][] = [['start', 'implant'], ['implant', 'tissue'], ['tissue', 'analysis'], ['analysis', 'central'], ['central', 'finalLab']];

describe('STAGE 04: the way, without any part', () => {
  for (const [from, next] of WAY) it(`${from} → ${next}`, () => { const r = tries(from, [], false); expect([r.error, r.error ? r.log.slice(-6) : []]).toEqual([null, []]); expect(r.seen).toContain(next); });
  for (const [from, next] of WAY) it(`${from} → ${next}, everybody in the way, the sword and the needle`, () => { const r = tries(from, [], true); expect([r.error, r.error ? r.log.slice(-6) : []]).toEqual([null, []]); expect(r.seen).toContain(next); });
  it('the same with everything on that changes how she moves', () => {
    for (const [from, next] of WAY.slice(0, 4)) { const r = tries(from, ['phantom', 'refresh', 'release'] as PartId[], false); expect([from, r.error]).toEqual([from, null]); expect(r.seen).toContain(next); }
  });
});

describe('STAGE 04: the two shut wings (명세 36, 37, 39)', () => {
  it('신경 반응 시험실: through all four parts of it without the phantom, and out again by the way that opens', () => { const r = tries('phantomGate', [], true); expect([r.error, r.got]).toEqual([null, ['phantom']]); expect(r.opened).toContain('gatePhantom'); expect(r.hurt).toBeLessThan(100); });
  it('고위험 실험체 격리실: every room fought through without the carapace, and up to where she came in', () => { const r = tries('carapaceGate', [], true); expect([r.error, r.got]).toEqual([null, ['carapace']]); expect(r.opened).toContain('gateCarapace'); });
});

describe('STAGE 04: the hidden stores of the analysis hall (명세 38, 40)', () => {
  for (const item of ['superconductor', 'core_biolab']) it(item, () => { let r = tries('analysis', [], false, item); for (let i = 5; i < 9 && !r.got.length; i++) r = play('analysis', [], false, i * 37, item); expect([r.error, r.got]).toEqual([null, [item]]); });
});
