import { ACTIONS, ACTION_LABELS, DEFAULT_BINDINGS, cloneBindings, saveBindings, type Action } from '../core/Actions';
import type { InputManager } from '../core/InputManager';
import type { GameWorld } from '../core/GameWorld';
import type { GameLoop } from '../core/GameLoop';
import type { KeyValueStorage } from '../config/Storage';
import { DEFAULT_TUNING, TUNING_META, resetTuning, saveTuning, type TuningMeta } from '../config/Tuning';
import { ALERT_LABEL } from '../enemies/Enemy';

/**
 * HTML/CSS debug panel (outside the canvas). Reads world state each frame and
 * writes tuning / flags back. Every control returns focus to the canvas so the
 * game keeps receiving keys.
 */
export class DebugPanel {
  readonly root: HTMLElement;
  private stats: HTMLElement;
  private enemyList: HTMLElement;
  private sliders = new Map<string, { input: HTMLInputElement; out: HTMLElement; meta: TuningMeta }>();
  private bindRows = new Map<Action, HTMLElement>();
  private flagButtons: { el: HTMLButtonElement; get: () => boolean }[] = [];
  private lastStatsUpdate = 0;
  visible = false;

  constructor(
    host: HTMLElement,
    private world: GameWorld,
    private input: InputManager,
    private loop: GameLoop,
    private storage: KeyValueStorage,
    private canvas: HTMLCanvasElement,
  ) {
    this.root = el('aside', 'debug-panel');
    this.root.id = 'debug-panel';
    this.root.hidden = true;
    host.appendChild(this.root);

    const head = el('div', 'dp-head');
    head.append(el('strong', '', 'DEBUG'), el('span', 'dp-hint', 'F1 / ` 로 열기·닫기'));
    this.root.appendChild(head);

    this.stats = el('pre', 'dp-stats');
    this.root.appendChild(section('상태', this.stats));

    this.root.appendChild(section('기능', this.buildActions()));
    this.root.appendChild(section('구역 이동', this.buildZones()));
    this.enemyList = el('div', 'dp-enemies');
    this.root.appendChild(section('적 경계 상태', this.enemyList));
    this.root.appendChild(section('조작감 설정', this.buildTuning()));
    this.root.appendChild(section('키 설정', this.buildBindings(), true));

    // Return focus to the canvas after any pointer interaction with the panel
    // (sliders keep focus while dragging; released afterwards).
    this.root.addEventListener('pointerup', () => setTimeout(() => this.refocus(), 0));
  }

  toggle(force?: boolean): void {
    this.visible = force ?? !this.visible;
    this.root.hidden = !this.visible;
    document.body.classList.toggle('debug-open', this.visible);
    window.dispatchEvent(new Event('resize')); // canvas area changed
    this.refocus();
  }

  refocus(): void {
    const a = document.activeElement as HTMLElement | null;
    if (a && a !== this.canvas && this.root.contains(a) && a.tagName !== 'INPUT') a.blur();
    if (a?.tagName === 'INPUT') a.blur();
    this.canvas.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------- build

  private button(label: string, onClick: () => void, cls = ''): HTMLButtonElement {
    const b = el('button', cls, label) as HTMLButtonElement;
    b.type = 'button';
    b.tabIndex = -1;
    b.addEventListener('click', (e) => { e.preventDefault(); onClick(); this.refocus(); });
    return b;
  }

  private flagButton(label: string, get: () => boolean, toggle: () => void): HTMLButtonElement {
    const b = this.button(label, toggle, 'dp-flag');
    b.dataset.flag = label;
    this.flagButtons.push({ el: b, get });
    return b;
  }

  private buildActions(): HTMLElement {
    const w = this.world, f = w.flags;
    const box = el('div', 'dp-grid');
    box.append(
      this.button('초기 위치 복귀 (F2/7)', () => w.respawn()),
      this.button('적 초기화 (F3/8)', () => w.resetEnemies()),
      this.button('보스전 재시작', () => w.restartBoss()),
      this.flagButton('무적 (F4/9)', () => f.god, () => { f.god = !f.god; }),
      this.flagButton('무한 마력 (F5/0)', () => f.infiniteMp, () => { f.infiniteMp = !f.infiniteMp; }),
      this.flagButton('일시정지 (Esc/P)', () => w.time.paused, () => { w.time.paused = !w.time.paused; }),
      this.flagButton('히트박스 표시', () => f.showHitboxes, () => { f.showHitboxes = !f.showHitboxes; }),
      this.flagButton('시야 표시', () => f.showVision, () => { f.showVision = !f.showVision; }),
    );
    return box;
  }

  private buildZones(): HTMLElement {
    const box = el('div', 'dp-grid dp-zones');
    for (const z of this.world.stage.zones) {
      const b = this.button(z.id, () => this.world.teleport(z.id));
      b.title = z.name;
      b.dataset.zone = z.id;
      box.appendChild(b);
    }
    return box;
  }

  private buildTuning(): HTMLElement {
    const box = el('div', 'dp-tuning');
    let group = '';
    const groupNames: Record<string, string> = { Movement: '이동', Thread: '실', Combat: '전투', Camera: '카메라' };
    for (const meta of TUNING_META) {
      if (meta.group !== group) {
        group = meta.group;
        box.appendChild(el('h4', '', groupNames[group] ?? group));
      }
      const row = el('label', 'dp-row');
      const name = el('span', 'dp-name', meta.label);
      const input = document.createElement('input');
      input.dataset.key = meta.key;
      input.tabIndex = -1;
      const out = el('output', 'dp-val');
      if (meta.bool) {
        input.type = 'checkbox';
        input.addEventListener('change', () => this.setTuning(meta, input.checked ? 1 : 0));
      } else {
        input.type = 'range';
        input.min = String(meta.min);
        input.max = String(meta.max);
        input.step = String(meta.step);
        input.addEventListener('input', () => this.setTuning(meta, Number(input.value)));
        input.addEventListener('change', () => this.refocus());
      }
      row.append(name, input, out);
      box.appendChild(row);
      this.sliders.set(meta.key, { input, out, meta });
    }
    const btns = el('div', 'dp-grid');
    btns.append(
      this.button('저장 (LocalStorage)', () => { saveTuning(this.world.tuning, this.storage); this.flash('설정 저장됨'); }),
      this.button('기본값 복원', () => {
        resetTuning(this.world.tuning);
        saveTuning(this.world.tuning, this.storage);
        this.syncTuning();
        this.flash('기본값으로 복원');
      }),
    );
    box.appendChild(btns);
    this.syncTuning();
    return box;
  }

  private setTuning(meta: TuningMeta, v: number): void {
    this.world.tuning[meta.key] = v;
    this.syncTuning();
  }

  /** Push tuning values into the controls. */
  syncTuning(): void {
    for (const { input, out, meta } of this.sliders.values()) {
      const v = this.world.tuning[meta.key];
      if (meta.bool) input.checked = v !== 0;
      else input.value = String(v);
      const changed = v !== DEFAULT_TUNING[meta.key];
      out.textContent = meta.bool ? (v ? 'ON' : 'OFF') : fmt(v, meta.step);
      out.classList.toggle('changed', changed);
    }
  }

  private buildBindings(): HTMLElement {
    const box = el('div', 'dp-binds');
    for (const a of ACTIONS) {
      const row = el('div', 'dp-bind');
      row.dataset.action = a;
      const keys = el('span', 'dp-keys');
      const set = this.button('변경', () => this.rebind(a, row), 'dp-small');
      const add = this.button('+', () => this.rebind(a, row, true), 'dp-small');
      row.append(el('span', 'dp-name', ACTION_LABELS[a]), keys, set, add);
      box.appendChild(row);
      this.bindRows.set(a, row);
    }
    box.appendChild(this.button('키 설정 기본값', () => {
      this.input.bindings = cloneBindings(DEFAULT_BINDINGS);
      this.input.rebuild();
      saveBindings(this.input.bindings, this.storage);
      this.syncBindings();
      this.flash('키 설정 기본값 복원');
    }));
    this.syncBindings();
    return box;
  }

  private rebind(a: Action, row: HTMLElement, append = false): void {
    row.classList.add('capturing');
    (row.querySelector('.dp-keys') as HTMLElement).textContent = '키 입력 대기… (Esc 취소)';
    this.input.clear();
    this.input.captureNext = (code) => {
      row.classList.remove('capturing');
      if (code !== 'Escape' || a === 'pause') {
        // A code belongs to one action only: remove it elsewhere.
        for (const other of ACTIONS) {
          if (other !== a) this.input.bindings[other] = this.input.bindings[other].filter((c) => c !== code);
        }
        const cur = this.input.bindings[a].filter((c) => c !== code);
        this.input.bindings[a] = append ? [...cur, code] : [code];
        this.input.rebuild();
        saveBindings(this.input.bindings, this.storage);
      }
      this.input.clear();
      this.syncBindings();
      this.refocus();
    };
  }

  private syncBindings(): void {
    for (const [a, row] of this.bindRows) {
      (row.querySelector('.dp-keys') as HTMLElement).textContent = this.input.bindings[a].map(keyName).join(' / ') || '(없음)';
    }
  }

  private flashTimer = 0;
  private flash(msg: string): void {
    this.world.fx.text(this.world.player.cx, this.world.player.box.y - 14, msg, '#ffd6ec');
    this.root.dataset.flash = msg;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => { delete this.root.dataset.flash; }, 1500);
  }

  // --------------------------------------------------------------- update

  /** Called every rendered frame; text refresh is throttled. */
  update(now: number): void {
    if (!this.visible) return;
    for (const f of this.flagButtons) f.el.classList.toggle('on', f.get());
    if (now - this.lastStatsUpdate < 100) return;
    this.lastStatsUpdate = now;
    this.stats.textContent = debugStatsText(this.world, this.loop.fps);
    const lines: string[] = [];
    for (const e of this.world.enemies) {
      if (!e.def.ai && e.def.kind !== 'boss') continue;
      const d = Math.round(Math.abs(e.cx - this.world.player.cx) / 16);
      lines.push(`<div class="dp-enemy a-${e.alert}"><span>${e.def.name}</span><span>${ALERT_LABEL[e.alert]}</span><span>${Math.max(0, Math.ceil(e.hp))}</span><span>${d}칸</span></div>`);
    }
    this.enemyList.innerHTML = lines.join('');
  }
}

/** Plain-text status block (exported for tests). */
export function debugStatsText(w: GameWorld, fps: number): string {
  const p = w.player, t = w.tuning, th = w.thread;
  const a = th.anchor;
  const yes = (b: boolean) => (b ? 'O' : '-');
  const threadInfo = th.mode === 'swing'
    ? `스윙  길이 ${th.swing.length.toFixed(0)}  장력 ${th.swing.tension.toFixed(2)}`
    : th.mode === 'wire' ? '와이어 대시' : th.mode;
  return [
    `FPS        ${fps.toFixed(1)}   틱 60Hz 고정${w.time.paused ? '  [일시정지]' : ''}`,
    `HP / MP    ${Math.ceil(p.hp)} / ${Math.floor(p.mp)}`,
    `구역       ${w.zone.id} — ${w.zone.name}`,
    `위치       ${p.cx.toFixed(1)}, ${p.box.y.toFixed(1)}`,
    `속도       ${p.vel.x.toFixed(1)}, ${p.vel.y.toFixed(1)}  (|v| ${Math.hypot(p.vel.x, p.vel.y).toFixed(0)})`,
    `이동 상태  ${p.move}`,
    `전투 상태  ${w.combat.state}`,
    `지면 ${yes(p.grounded)}  벽 ${p.wallDir === 0 ? '-' : p.wallDir < 0 ? '좌' : '우'}  천장 ${yes(p.ceilingTouch)}`,
    `공중 대시  ${p.airDashesLeft} / ${t.airDashCount}   실 도약 ${p.threadJumpCharges}`,
    `실 연결    ${yes(th.attached)}  ${threadInfo}`,
    `앵커       ${a ? `${a.x.toFixed(0)}, ${a.y.toFixed(0)}` : '-'}`,
    `히트스톱   ${w.time.hitstopFrames}f   무적 ${p.invuln}f`,
    `무적 ${w.flags.god ? 'ON' : 'OFF'}  무한MP ${w.flags.infiniteMp ? 'ON' : 'OFF'}  사망 ${w.deaths}`,
  ].join('\n');
}

function el(tag: string, cls = '', text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function section(title: string, body: HTMLElement, collapsed = false): HTMLElement {
  const d = document.createElement('details');
  d.open = !collapsed;
  const s = document.createElement('summary');
  s.textContent = title;
  s.tabIndex = -1;
  d.append(s, body);
  return d;
}

function fmt(v: number, step: number): string {
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return v.toFixed(dec);
}

export function keyName(code: string): string {
  if (code === 'Mouse0') return '좌클릭';
  if (code === 'Mouse1') return '휠클릭';
  if (code === 'Mouse2') return '우클릭';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return '방향' + ({ Left: '←', Right: '→', Up: '↑', Down: '↓' } as Record<string, string>)[code.slice(5)];
  const map: Record<string, string> = {
    Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl',
    Backquote: '`', Escape: 'Esc',
  };
  return map[code] ?? code;
}
