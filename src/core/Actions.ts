import type { KeyValueStorage } from '../config/Storage';

/** Logical actions. Game logic only ever reads these, never raw keys. */
export const ACTIONS = [
  'left', 'right', 'up', 'down', 'jump', 'dash', 'attack', 'special', 'swing', 'wire',
  'bind', 'interact', 'guard', 'sneak', 'threadJump', 'weapon1', 'weapon2', 'weapon3',
  'trap', 'detect', 'debug', 'respawn', 'resetEnemies', 'god', 'infMp', 'pause',
] as const;
export type Action = (typeof ACTIONS)[number];

export const ACTION_LABELS: Record<Action, string> = {
  left: '왼쪽', right: '오른쪽', up: '위 / 실 감기', down: '아래 / 실 풀기', jump: '점프 / 벽차기',
  dash: '대시', attack: '검 공격', special: '특수 무기', swing: '웹스윙(유지)', wire: '와이어 대시',
  bind: '실 구속', interact: '암살 / 상호작용', guard: '방어 / 패링', sneak: '잠입 자세',
  threadJump: '실 도약', weapon1: '채찍', weapon2: '창', weapon3: '바늘', trap: '실 함정',
  detect: '실 감지', debug: '디버그 패널', respawn: '초기 위치 복귀', resetEnemies: '적 초기화',
  god: '무적 모드', infMp: '무한 마력', pause: '일시정지',
};

/**
 * Codes are KeyboardEvent.code values, or Mouse0/Mouse1/Mouse2 for pointer buttons.
 * Function keys have alternates because browsers may reserve them.
 */
export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  dash: ['ShiftLeft', 'ShiftRight'],
  attack: ['Mouse0', 'KeyJ'],
  special: ['Mouse2', 'KeyK'],
  swing: ['KeyQ'],
  wire: ['KeyE'],
  bind: ['KeyR'],
  interact: ['KeyF'],
  guard: ['KeyC'],
  sneak: ['ControlLeft', 'ControlRight', 'KeyZ'],
  threadJump: ['KeyV'],
  weapon1: ['Digit1'],
  weapon2: ['Digit2'],
  weapon3: ['Digit3'],
  trap: ['KeyT'],
  detect: ['KeyG'],
  debug: ['F1', 'Backquote'],
  respawn: ['F2', 'Digit7'],
  resetEnemies: ['F3', 'Digit8'],
  god: ['F4', 'Digit9'],
  infMp: ['F5', 'Digit0'],
  pause: ['Escape', 'KeyP'],
};

export type Bindings = Record<Action, string[]>;
export const BINDINGS_STORAGE_KEY = 'wft.bindings.v1';

export function cloneBindings(b: Bindings): Bindings {
  const out = {} as Bindings;
  for (const a of ACTIONS) out[a] = [...b[a]];
  return out;
}

export function loadBindings(storage: KeyValueStorage): Bindings {
  const b = cloneBindings(DEFAULT_BINDINGS);
  try {
    const raw = storage.getItem(BINDINGS_STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as Record<string, unknown>;
      for (const a of ACTIONS) {
        const v = data[a];
        if (Array.isArray(v) && v.every((s) => typeof s === 'string')) b[a] = v as string[];
      }
    }
  } catch { /* ignore corrupt data */ }
  return b;
}

export function saveBindings(b: Bindings, storage: KeyValueStorage): void {
  storage.setItem(BINDINGS_STORAGE_KEY, JSON.stringify(b));
}

/**
 * Immutable per-tick snapshot of the input. Pure data so it can be created in tests.
 * `mouse` is in internal canvas pixels (0..640, 0..360).
 */
export class InputState {
  constructor(
    readonly heldSet: ReadonlySet<Action> = new Set(),
    readonly pressedSet: ReadonlySet<Action> = new Set(),
    readonly releasedSet: ReadonlySet<Action> = new Set(),
    readonly mouse: { x: number; y: number } = { x: 320, y: 180 },
  ) {}

  held(a: Action): boolean { return this.heldSet.has(a); }
  pressed(a: Action): boolean { return this.pressedSet.has(a); }
  released(a: Action): boolean { return this.releasedSet.has(a); }
  /** -1, 0, 1 horizontal intent. */
  axisX(): number { return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); }
  axisY(): number { return (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0); }

  static of(opts: { held?: Action[]; pressed?: Action[]; released?: Action[]; mouse?: { x: number; y: number } } = {}): InputState {
    const held = new Set(opts.held ?? []);
    for (const p of opts.pressed ?? []) held.add(p);
    return new InputState(held, new Set(opts.pressed ?? []), new Set(opts.released ?? []), opts.mouse ?? { x: 320, y: 180 });
  }

  static readonly EMPTY = new InputState();
}
