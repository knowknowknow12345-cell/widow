import { ACTIONS, type Action, type Bindings, InputState } from './Actions';

/**
 * Keyboard-only input collector. Converts KeyboardEvent.code into per-fixed-tick
 * InputState snapshots. Edges (pressed/released) persist until a physics tick
 * consumes them, so no press is lost on high refresh displays and no press is
 * counted twice when several ticks run in one frame. OS key repeat is ignored.
 *
 * The mouse is never used for gameplay. A click on the canvas only gives it
 * keyboard focus.
 */
export class InputManager {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  private reverse = new Map<string, Action[]>();
  /**
   * When set, key presses go here instead of the game (debug panel input context).
   * Return true to consume the key. Called for keydown only, repeats included.
   */
  keyHandler: ((code: string, e: KeyboardEvent) => boolean) | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    public bindings: Bindings,
    private isGameFocused: () => boolean,
  ) {
    this.rebuild();
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); canvas.focus(); });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('dragstart', (e) => e.preventDefault());
    canvas.addEventListener('selectstart', (e) => e.preventDefault());
  }

  rebuild(): void {
    this.reverse.clear();
    for (const a of ACTIONS) {
      for (const code of this.bindings[a]) {
        const list = this.reverse.get(code) ?? [];
        list.push(a);
        this.reverse.set(code, list);
      }
    }
  }

  isBound(code: string): boolean { return this.reverse.has(code); }

  /** Release every held key (focus loss, tab switch, input context change). */
  clear(): void {
    for (const c of this.held) this.released.add(c);
    this.held.clear();
    this.pressed.clear();
  }

  private static isTextTarget(t: EventTarget | null): boolean {
    const el = t as HTMLElement | null;
    if (!el || !el.tagName) return false;
    const tag = el.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (InputManager.isTextTarget(e.target)) return;
    if (!this.isGameFocused()) return;
    const bound = this.isBound(e.code);
    // Arrows / Space / function keys / Tab must never scroll the page or trigger browser shortcuts.
    if (bound || e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (this.keyHandler && this.keyHandler(e.code, e)) {
      // panel context: the game must not see this key, and must not keep any key held
      return;
    }
    if (e.repeat) return;
    if (!this.held.has(e.code)) this.pressed.add(e.code);
    this.held.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    if (this.held.has(e.code)) {
      this.held.delete(e.code);
      this.released.add(e.code);
      if (this.isBound(e.code)) e.preventDefault();
    }
  };

  /** Build the snapshot for one fixed tick and consume edges. */
  snapshot(): InputState {
    const map = (codes: Set<string>) => {
      const out = new Set<Action>();
      for (const c of codes) for (const a of this.reverse.get(c) ?? []) out.add(a);
      return out;
    };
    const held = map(this.held);
    const pressed = map(this.pressed);
    // A press+release inside one frame still counts as held for this tick.
    for (const a of pressed) held.add(a);
    const state = new InputState(held, pressed, map(this.released));
    this.pressed.clear();
    this.released.clear();
    return state;
  }
}
