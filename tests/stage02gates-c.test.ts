import { describe, expect, it } from 'vitest';
import { GATE_PARTS, GATES, searchGate } from './gates';

// STAGE 02 명세 11, 48, 49: every wire-mandatory place is searched for a way without the wire. The searches
// are long, so they are split over four files that run side by side (gates-a … gates-d cover all of them).
describe('STAGE 02 wire gates (c)', () => {
  for (const i of GATE_PARTS.c) {
    const g = GATES[i];
    it(`${g.id}: no way through without the wire`, () => {
      const r = searchGate(g);
      expect(r.cut).toBe(false);                 // searched to the end
      expect(r.nodes).toBeGreaterThan(2000);     // and she did move about in there
      expect(r.path.map((a) => a.held.join('+'))).toEqual([]);
      expect(r.ok).toBe(false);
    }, 120_000);
  }
});
