import { ACTIONS, type Action, type Bindings, InputState } from './Actions';

/**
 * Browser input collector. Converts raw KeyboardEvent.code / pointer buttons into
 * per-fixed-tick InputState snapshots. Edges (pressed/released) persist until a
 * physics tick consumes them, so no press is lost on high refresh displays and
 * no press is counted twice when several ticks run in one frame.
 */
export class InputManager {
  private held = new Set<string>();
  private pressed = new Set<string>();
  private released = new Set<string>();
  mouse = { x: 320, y: 180 };
  /** When set, the next key/button press is delivered here instead of the game (rebinding UI). */
  captureNext: ((code: string) => void) | null = null;
  private reverse = new Map<string, Action[]>();

  constructor(
    private canvas: HTMLCanvasElement,
    public bindings: Bindings,
    private toInternal: (clientX: number, clientY: number) => { x: number; y: number },
    private isGameFocused: () => boolean,
  ) {
    this.rebuild();
    window.addEventListener('keydown', this.onKeyDown, { capture: true });
    window.addEventListener('keyup', this.onKeyUp, { capture: true });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.clear(); });
    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointermove', this.onPointerMove);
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

  /** Drop all held keys (focus loss, tab switch). */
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
    if (this.captureNext) {
      e.preventDefault();
      const cb = this.captureNext;
      this.captureNext = null;
      cb(e.code);
      return;
    }
    if (InputManager.isTextTarget(e.target)) return;
    if (!this.isGameFocused()) return;
    if (this.isBound(e.code) || e.code === 'Tab') e.preventDefault();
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

  private onPointerDown = (e: PointerEvent) => {
    this.canvas.focus();
    e.preventDefault();
    const code = `Mouse${e.button}`;
    if (this.captureNext) {
      const cb = this.captureNext;
      this.captureNext = null;
      cb(code);
      return;
    }
    this.updateMouse(e);
    if (!this.held.has(code)) this.pressed.add(code);
    this.held.add(code);
  };

  private onPointerUp = (e: PointerEvent) => {
    const code = `Mouse${e.button}`;
    if (this.held.has(code)) {
      this.held.delete(code);
      this.released.add(code);
    }
  };

  private onPointerMove = (e: PointerEvent) => this.updateMouse(e);

  private updateMouse(e: { clientX: number; clientY: number }): void {
    this.mouse = this.toInternal(e.clientX, e.clientY);
  }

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
    const state = new InputState(held, pressed, map(this.released), { ...this.mouse });
    this.pressed.clear();
    this.released.clear();
    return state;
  }

  /** Same as snapshot but without consuming edges (used while paused for UI keys). */
  peekPressed(a: Action): boolean {
    for (const c of this.pressed) if (this.reverse.get(c)?.includes(a)) return true;
    return false;
  }
}
