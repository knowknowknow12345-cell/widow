import type { KeyValueStorage } from '../config/Storage';

/**
 * Logical actions. Game logic only ever reads these, never raw keys.
 *
 * OFFICIAL (확정) controls: left/right/up/down (arrows), jump Z, attack X,
 * dash C, wire V, prevWeapon A, nextWeapon S, pause Esc.
 * Dialogue / menus: Z or Enter (confirm). confirm is never read by gameplay.
 * Wall / ceiling cling (arrow toward a wall, ↑ under a ceiling) is official and
 * uses only the arrows / Z / X / V.
 * TEST-ONLY (미확정, 정식 조작 아님): crouch (↓ on the ground) is derived from
 * the arrows; sneak D and
 * assassinate F are separate test keys. debug* actions are tooling.
 */
export const ACTIONS = [
  'left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'prevWeapon', 'nextWeapon', 'pause', 'confirm',
  'testSneak', 'testAssassinate',
  'debugPanel', 'debugRespawn', 'debugResetEnemies', 'debugGod',
] as const;
export type Action = (typeof ACTIONS)[number];

export const OFFICIAL_ACTIONS: ReadonlySet<Action> = new Set<Action>([
  'left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'prevWeapon', 'nextWeapon', 'pause',
]);

export const ACTION_LABELS: Record<Action, string> = {
  left: '왼쪽 이동', right: '오른쪽 이동', up: '위쪽 방향', down: '아래쪽 방향',
  jump: '점프 / 벽차기', attack: '공격 (유지: 차지)', dash: '대시 / 공중 대시', wire: '와이어 액션',
  prevWeapon: '이전 무기', nextWeapon: '다음 무기', pause: '일시정지', confirm: '대화 진행 / 메뉴 선택 (Z와 같음)',
  testSneak: '[테스트] 잠입 자세', testAssassinate: '[테스트] 암살',
  debugPanel: '[디버그] 패널', debugRespawn: '[디버그] 플레이어 초기화',
  debugResetEnemies: '[디버그] 적 초기화', debugGod: '[디버그] 무적',
};

/** KeyboardEvent.code values. The official keys must not be changed (spec 7.2). */
export const DEFAULT_BINDINGS: Record<Action, string[]> = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  up: ['ArrowUp'],
  down: ['ArrowDown'],
  jump: ['KeyZ'],
  attack: ['KeyX'],
  dash: ['KeyC'],
  wire: ['KeyV'],
  prevWeapon: ['KeyA'],
  nextWeapon: ['KeyS'],
  pause: ['Escape'],
  confirm: ['Enter', 'NumpadEnter'],
  testSneak: ['KeyD'],
  testAssassinate: ['KeyF'],
  // Browsers may reserve function keys, so each debug key has an alternate.
  debugPanel: ['F1', 'Backquote'],
  debugRespawn: ['F2', 'Digit7'],
  debugResetEnemies: ['F3', 'Digit8'],
  debugGod: ['F4', 'Digit9'],
};

export type Bindings = Record<Action, string[]>;
export const BINDINGS_STORAGE_KEY = 'wft.bindings.v2';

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

/** Immutable per-tick snapshot of the input. Pure data so it can be created in tests. */
export class InputState {
  constructor(
    readonly heldSet: ReadonlySet<Action> = new Set(),
    readonly pressedSet: ReadonlySet<Action> = new Set(),
    readonly releasedSet: ReadonlySet<Action> = new Set(),
  ) {}

  held(a: Action): boolean { return this.heldSet.has(a); }
  pressed(a: Action): boolean { return this.pressedSet.has(a); }
  released(a: Action): boolean { return this.releasedSet.has(a); }
  /** -1, 0, 1 horizontal intent. */
  axisX(): number { return (this.held('right') ? 1 : 0) - (this.held('left') ? 1 : 0); }
  axisY(): number { return (this.held('down') ? 1 : 0) - (this.held('up') ? 1 : 0); }

  /** 8-way direction from the arrows, or null when no arrow is held. Diagonals are normalized. */
  direction8(): { x: number; y: number } | null {
    const x = this.axisX(), y = this.axisY();
    if (x === 0 && y === 0) return null;
    const l = Math.hypot(x, y);
    return { x: x / l, y: y / l };
  }

  static of(opts: { held?: Action[]; pressed?: Action[]; released?: Action[] } = {}): InputState {
    const held = new Set(opts.held ?? []);
    for (const p of opts.pressed ?? []) held.add(p);
    return new InputState(held, new Set(opts.pressed ?? []), new Set(opts.released ?? []));
  }

  static readonly EMPTY = new InputState();
}
