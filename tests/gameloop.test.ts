import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLoop } from '../src/core/GameLoop';

afterEach(() => { vi.unstubAllGlobals(); });

describe('GameLoop: an error never stands the game still', () => {
  it('ticks and drawings go on after either threw, and each error is reported', () => {
    let next: ((t: number) => void) | null = null, ticks = 0, draws = 0;
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => { next = f; return 1; });
    vi.stubGlobal('cancelAnimationFrame', () => { next = null; });
    const faults: string[] = [];
    const loop = new GameLoop(() => { if (++ticks === 3) throw new Error('t'); }, () => { if (++draws <= 4) throw new Error('d'); });
    loop.onFault = (e, where) => faults.push(`${where} ${(e as Error).message}`);
    loop.start();
    const t0 = performance.now();
    for (let i = 1; i <= 20; i++) { const f = next!; next = null; f(t0 + i * 17); expect(next).not.toBeNull(); }
    expect(draws).toBe(20); expect(ticks).toBeGreaterThan(15);
    expect(faults.filter((f) => f === 'draw d').length).toBe(4); expect(faults).toContain('tick t');
    loop.stop(); expect(next).toBeNull();
  });
});
