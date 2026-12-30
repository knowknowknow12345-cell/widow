import { afterEach, describe, expect, it, vi } from 'vitest';
import { blank, loadArt } from '../src/rendering/ArtLoader';
import { sheet } from '../src/rendering/StageArt';

/** An image whose first `fails` requests are lost. */
function picture(fails: number): HTMLImageElement & { asked: string[] } {
  const im = { asked: [] as string[], complete: true, naturalWidth: 0, set src(u: string) { im.asked.push(u); im.naturalWidth = im.asked.length > fails ? 8 : 0; }, decode: () => (im.naturalWidth ? Promise.resolve() : Promise.reject(new Error('EncodingError'))) };
  return im as never;
}
const now = () => Promise.resolve();
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('pictures that fail to load', () => {
  it('are asked for again, under another address', async () => {
    const im = picture(2), done = vi.fn();
    expect(await loadArt(im, 'a.png', done, now)).toBe(true);
    expect(im.asked).toEqual(['a.png', 'a.png?again=1', 'a.png?again=2']);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it('do not hold the game back for ever, never reject, and still arrive later', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const im = picture(5), done = vi.fn();
    expect(await loadArt(im, 'a.png', done, now)).toBe(false);
    expect(done).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(done).toHaveBeenCalledTimes(1));
  });
  it('a sheet that is not there draws nothing instead of throwing (the freeze on entering STAGE 03)', () => {
    vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0 }) });
    expect(sheet('atFlyer.png')).toBe(blank());
    expect(sheet('atFlyer.png').width).toBe(1);
  });
});
