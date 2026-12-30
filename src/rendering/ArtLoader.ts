/** Seconds of patience, in ms: how long after each failure a picture is asked for again (the last wait repeats). */
export const RETRY_MS = [300, 1000, 3000, 8000, 20000] as const;
/** Failures after which the game no longer waits for a picture to begin. */
const HOLD = 3;
/** After this many failures it is left alone. */
const GIVE_UP = 12;

export const usable = (im: HTMLImageElement | null | undefined): im is HTMLImageElement => !!im && im.complete && im.naturalWidth > 0;

async function decoded(im: HTMLImageElement, url: string): Promise<boolean> {
  im.src = url;
  try { await im.decode(); } catch { /* a refused decode may still leave a picture that can be drawn */ }
  return usable(im);
}

/**
 * Loads a picture into `im` and asks again when that fails: one lost request must not leave a hole for the whole
 * session. Resolves (never rejects) with true once it is there, or with false when the start of the game should
 * not wait any longer; the tries go on behind it, and `done` runs whenever it arrives.
 */
export function loadArt(im: HTMLImageElement, url: string, done: () => void = () => undefined, wait = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); })): Promise<boolean> {
  return new Promise((resolve) => {
    void (async () => {
      for (let n = 0; n < GIVE_UP; n++) {
        // another address after a failure: the browser may have kept the bad answer
        const src = n && !url.startsWith('data:') ? `${url}${url.includes('?') ? '&' : '?'}again=${n}` : url;
        if (await decoded(im, src)) { done(); resolve(true); return; }
        if (n + 1 === HOLD) { console.warn('picture still missing', url.slice(0, 120)); resolve(false); }
        await wait(RETRY_MS[Math.min(n, RETRY_MS.length - 1)]);
      }
    })();
  });
}

let empty: HTMLCanvasElement | null = null;
/** Drawn in place of a picture that is not there: nothing. (A broken image would throw in `drawImage`.) */
export function blank(): HTMLImageElement {
  if (!empty) { empty = document.createElement('canvas'); empty.width = empty.height = 1; }
  return empty as unknown as HTMLImageElement;
}
