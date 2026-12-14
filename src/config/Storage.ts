/** Storage abstraction so core logic does not depend on window.localStorage. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements KeyValueStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null { return this.map.has(key) ? this.map.get(key)! : null; }
  setItem(key: string, value: string): void { this.map.set(key, value); }
  removeItem(key: string): void { this.map.delete(key); }
}

/** Returns window.localStorage when usable, otherwise an in-memory fallback. */
export function getBrowserStorage(): KeyValueStorage {
  try {
    const ls = (globalThis as any).localStorage as KeyValueStorage | undefined;
    if (ls) {
      ls.setItem('__wft_probe', '1');
      ls.removeItem('__wft_probe');
      return ls;
    }
  } catch { /* storage blocked (e.g. sandboxed iframe) */ }
  return new MemoryStorage();
}
