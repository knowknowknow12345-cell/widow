import { describe, expect, it } from 'vitest';
import { FurnaceBot } from './furnacebot';
import { Forge } from './furnacestage';

/** The whole fight through keys: sword only, no part, no technique (명세 13.3). */
describe('FURNACE can be beaten with what everyone has', () => {
  it.each([1, 5, 10, 14])('round %i', (n) => {
    const f = new Forge().fight(n * 991), b = new FurnaceBot(f.w); let shifts = 0, was = '';
    expect([...f.w.parts]).toEqual(['scanner']);
    for (let t = 0; t < 60 * 240 && !f.p.dead && !f.room.beaten; t++) {
      if (f.room.stage === 'shift') { f.go(1, f.room.t > 0.1 ? ['dash'] : []); } else f.feed(b.input());
      if (f.room.stage === 'shift' && was !== 'shift') shifts++;
      was = f.room.stage;
      if (!Number.isFinite(f.p.cx + f.e.cx)) throw new Error('NaN');
    }
    expect([f.p.dead, f.room.beaten, shifts, f.w.special.amount('gravity')]).toEqual([false, true, 1, f.w.special.max('gravity')]);
  }, 30000);
});
