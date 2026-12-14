import type { InputManager } from '../core/InputManager';
import type { GameWorld, WorldFlags } from '../core/GameWorld';
import type { GameLoop } from '../core/GameLoop';
import type { KeyValueStorage } from '../config/Storage';
import { DEFAULT_TUNING, GROUP_LABELS, TUNING_META, resetTuning, saveTuning, type TuningMeta } from '../config/Tuning';
import { ALERT_LABEL } from '../enemies/Enemy';
import { WEAPON_LABELS } from '../combat/AttackData';
import type { Renderer } from '../rendering/Renderer';

/** One selectable row of the panel. */
type Item =
  | { kind: 'button'; label: string; run: () => void; el?: HTMLElement }
  | { kind: 'flag'; label: string; get: () => boolean; set: (v: boolean) => void; el?: HTMLElement }
  | { kind: 'num'; label: string; get: () => number; set: (v: number) => void; min: number; max: number; step: number; def: number; el?: HTMLElement };

/**
 * Debug panel (HTML, outside the canvas). Fully keyboard operated:
 *   ↑/↓ select · ←/→ change (Shift ×10) · Z/Enter activate or reset value
 *   PageUp/PageDown jump section · Tab switch panel ↔ game input · F1/`/Esc close.
 * While the panel has the keyboard, the game receives no input at all (separate
 * input context via InputManager.keyHandler). Tuning changes are saved to
 * LocalStorage automatically.
 */
export class DebugPanel {
  readonly root: HTMLElement;
  private stats: HTMLElement;
  private enemyList: HTMLElement;
  private ctxLabel: HTMLElement;
  private items: Item[] = [];
  private sectionStarts: number[] = [];
  selected = 0;
  /** true = panel owns the keyboard; false = game keeps playing with the panel open. */
  panelFocus = true;
  private lastStatsUpdate = 0;
  visible = false;
  private saveTimer = 0;

  constructor(
    host: HTMLElement,
    private world: GameWorld,
    private input: InputManager,
    private loop: GameLoop,
    private storage: KeyValueStorage,
    private canvas: HTMLCanvasElement,
    private renderer?: Renderer,
  ) {
    this.root = el('aside', 'debug-panel');
    this.root.id = 'debug-panel';
    this.root.hidden = true;
    host.appendChild(this.root);

    const head = el('div', 'dp-head');
    this.ctxLabel = el('span', 'dp-ctx');
    head.append(el('strong', '', 'DEBUG'), this.ctxLabel);
    this.root.appendChild(head);
    this.root.appendChild(el('div', 'dp-hint', '↑↓ 선택 · ←→ 변경(Shift ×10) · Z/Enter 실행·기본값 · PgUp/PgDn 구역 · Tab 패널↔게임 · F1/`/Esc 닫기'));

    this.stats = el('pre', 'dp-stats');
    this.root.appendChild(section('상태', this.stats));
    this.enemyList = el('div', 'dp-enemies');
    this.root.appendChild(section('적 경계 상태', this.enemyList));

    this.buildItems();
    this.root.addEventListener('pointerup', () => setTimeout(() => this.canvas.focus({ preventScroll: true }), 0));
    this.highlight();
  }

  // ------------------------------------------------------------ items

  private buildItems(): void {
    const w = this.world, f = w.flags;
    const flag = (label: string, key: keyof WorldFlags): Item => ({ kind: 'flag', label, get: () => f[key], set: (v) => { f[key] = v; } });
    const groups: { title: string; items: Item[] }[] = [];
    groups.push({
      title: '테스트 기능',
      items: [
        flag('무적', 'god'),
        flag('무한 체력', 'infiniteHp'),
        flag('와이어 쿨타임 제거', 'noWireCooldown'),
        flag('무한 공중 대시', 'infiniteAirDash'),
        flag('적 AI 정지', 'aiStop'),
        { kind: 'button', label: '적 초기화', run: () => w.resetEnemies() },
        { kind: 'button', label: '플레이어 초기화 (체크포인트)', run: () => w.respawn() },
        { kind: 'button', label: '보스전 재시작', run: () => w.restartBoss() },
        flag('충돌 범위 표시', 'showColliders'),
        flag('공격 판정 표시', 'showHitboxes'),
        flag('본(뼈대) 표시', 'showBones'),
        flag('적 시야 표시', 'showVision'),
        { kind: 'num', label: '게임 속도', get: () => w.timeScale, set: (v) => { w.timeScale = v; }, min: 0.1, max: 2, step: 0.05, def: 1 },
        { kind: 'flag', label: '키 안내 표시', get: () => this.renderer?.showKeyGuide ?? true, set: (v) => { if (this.renderer) this.renderer.showKeyGuide = v; } },
        { kind: 'flag', label: '일시정지', get: () => w.time.paused, set: (v) => { w.time.paused = v; } },
      ],
    });
    groups.push({
      title: '구역 이동',
      items: w.stage.zones.map((z): Item => ({ kind: 'button', label: z.name, run: () => w.teleport(z.id) })),
    });
    let cur: { title: string; items: Item[] } | null = null;
    for (const meta of TUNING_META) {
      const title = `조작감 · ${GROUP_LABELS[meta.group]}`;
      if (!cur || cur.title !== title) { cur = { title, items: [] }; groups.push(cur); }
      cur.items.push(this.tuningItem(meta));
    }
    groups.push({
      title: '설정 저장',
      items: [
        { kind: 'button', label: '지금 저장 (LocalStorage)', run: () => { saveTuning(w.tuning, this.storage); this.flash('설정 저장됨'); } },
        { kind: 'button', label: '모든 수치 기본값 복원', run: () => { resetTuning(w.tuning); saveTuning(w.tuning, this.storage); this.flash('기본값으로 복원'); } },
      ],
    });

    for (const g of groups) {
      const list = el('div', 'dp-list');
      this.sectionStarts.push(this.items.length);
      for (const it of g.items) {
        const row = el('div', `dp-row dp-${it.kind}`);
        row.dataset.label = it.label;
        row.append(el('span', 'dp-name', it.label), el('span', 'dp-val'));
        const idx = this.items.length;
        row.addEventListener('click', () => { this.selected = idx; this.activate(); this.highlight(); });
        it.el = row;
        list.appendChild(row);
        this.items.push(it);
      }
      this.root.appendChild(section(g.title, list));
    }
  }

  private tuningItem(meta: TuningMeta): Item {
    const t = this.world.tuning;
    if (meta.bool) {
      return { kind: 'flag', label: meta.label, get: () => t[meta.key] !== 0, set: (v) => { t[meta.key] = v ? 1 : 0; this.scheduleSave(); } };
    }
    return {
      kind: 'num', label: meta.label, min: meta.min, max: meta.max, step: meta.step, def: DEFAULT_TUNING[meta.key],
      get: () => t[meta.key], set: (v) => { t[meta.key] = v; this.scheduleSave(); },
    };
  }

  private scheduleSave(): void {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => saveTuning(this.world.tuning, this.storage), 250);
  }

  // ------------------------------------------------------------ keyboard

  toggle(force?: boolean): void {
    this.visible = force ?? !this.visible;
    this.root.hidden = !this.visible;
    document.body.classList.toggle('debug-open', this.visible);
    this.panelFocus = true;
    this.input.clear(); // never leave game keys held across a context switch
    this.input.keyHandler = this.visible ? this.onKey : null;
    window.dispatchEvent(new Event('resize'));
    this.canvas.focus({ preventScroll: true });
    this.highlight();
  }

  /** Panel input context. Returns true when the key is consumed (game must not see it). */
  onKey = (code: string, e: KeyboardEvent): boolean => {
    if (code === 'F1' || code === 'Backquote') { e.preventDefault(); if (!e.repeat) this.toggle(false); return true; }
    if (code === 'Tab') {
      e.preventDefault();
      if (!e.repeat) { this.panelFocus = !this.panelFocus; this.input.clear(); this.highlight(); }
      return true;
    }
    if (!this.panelFocus) return false; // game context: keys go to the game
    e.preventDefault();
    const big = e.shiftKey ? 10 : 1;
    switch (code) {
      case 'Escape': if (!e.repeat) this.toggle(false); break;
      case 'ArrowUp': this.move(-1); break;
      case 'ArrowDown': this.move(1); break;
      case 'PageUp': this.jumpSection(-1); break;
      case 'PageDown': this.jumpSection(1); break;
      case 'ArrowLeft': this.adjust(-big); break;
      case 'ArrowRight': this.adjust(big); break;
      case 'KeyZ': case 'Enter': case 'Space': if (!e.repeat) this.activate(); break;
      default: break;
    }
    this.highlight();
    return true;
  };

  move(d: number): void {
    const n = this.items.length;
    this.selected = (this.selected + d + n) % n;
  }

  jumpSection(d: number): void {
    const s = this.sectionStarts;
    let i = s.findIndex((start, k) => this.selected >= start && (k === s.length - 1 || this.selected < s[k + 1]));
    i = (i + d + s.length) % s.length;
    this.selected = s[i];
  }

  adjust(steps: number): void {
    const it = this.items[this.selected];
    if (it.kind === 'num') {
      const v = clamp(round(it.get() + it.step * steps, it.step), it.min, it.max);
      it.set(v);
    } else if (it.kind === 'flag') {
      it.set(steps > 0);
    }
  }

  activate(): void {
    const it = this.items[this.selected];
    if (it.kind === 'button') it.run();
    else if (it.kind === 'flag') it.set(!it.get());
    else it.set(it.def); // Z on a value restores its default
  }

  /** Select by label (tests / automation). */
  select(label: string): boolean {
    const i = this.items.findIndex((it) => it.label === label);
    if (i >= 0) { this.selected = i; this.highlight(); }
    return i >= 0;
  }

  private highlight(): void {
    this.ctxLabel.textContent = this.panelFocus ? '[패널 입력]' : '[게임 입력 — Tab 으로 패널]';
    this.root.classList.toggle('game-ctx', !this.panelFocus);
    this.items.forEach((it, i) => it.el?.classList.toggle('sel', i === this.selected));
    this.root.dataset.selected = this.items[this.selected]?.label ?? '';
    this.items[this.selected]?.el?.scrollIntoView?.({ block: 'nearest' });
    this.refreshValues();
  }

  private refreshValues(): void {
    for (const it of this.items) {
      const out = it.el?.querySelector('.dp-val') as HTMLElement | null;
      if (!out) continue;
      if (it.kind === 'num') {
        const v = it.get();
        out.textContent = fmt(v, it.step);
        out.classList.toggle('changed', Math.abs(v - it.def) > 1e-9);
      } else if (it.kind === 'flag') {
        out.textContent = it.get() ? 'ON' : 'OFF';
        it.el!.classList.toggle('on', it.get());
      } else out.textContent = '▶';
    }
  }

  private flashTimer = 0;
  private flash(msg: string): void {
    this.world.fx.text(this.world.player.cx, this.world.player.box.y - 14, msg, '#ffd6ec');
    this.root.dataset.flash = msg;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => { delete this.root.dataset.flash; }, 1500);
  }

  // ------------------------------------------------------------- update

  /** Called every rendered frame; text refresh is throttled. */
  update(now: number): void {
    if (!this.visible) return;
    if (now - this.lastStatsUpdate < 100) return;
    this.lastStatsUpdate = now;
    this.refreshValues();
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
  const p = w.player, t = w.tuning, th = w.thread, c = w.combat;
  const yes = (b: boolean) => (b ? 'O' : '-');
  const tgt = th.target;
  const tgtText = !tgt ? '-' : tgt.kind === 'terrain' ? `지형 ${tgt.anchor.x.toFixed(0)},${tgt.anchor.y.toFixed(0)}` : `적 ${tgt.enemy.def.name}`;
  const atk = c.attack ? `${c.attack.id} f${c.frame}/${c.attack.startup + c.attack.active + c.attack.recovery}` : '-';
  return [
    `FPS        ${fps.toFixed(1)}   틱 60Hz 고정  속도 x${w.timeScale.toFixed(2)}${w.time.paused ? '  [일시정지]' : ''}`,
    `HP / MP    ${Math.ceil(p.hp)} / ${Math.floor(p.mp)}${t.mpEnabled ? '' : ' (MP 제한 꺼짐)'}`,
    `구역       ${w.zone.id} — ${w.zone.name}`,
    `위치       ${p.cx.toFixed(1)}, ${p.box.y.toFixed(1)}`,
    `속도       ${p.vel.x.toFixed(1)}, ${p.vel.y.toFixed(1)}  (|v| ${Math.hypot(p.vel.x, p.vel.y).toFixed(0)})`,
    `이동 상태  ${p.move}${p.dashJump ? ' +대시점프' : ''}`,
    `공격 상태  ${c.state}  ${atk}`,
    `무기       ${WEAPON_LABELS[c.prevWeapon]} < [${WEAPON_LABELS[c.weapon]}] > ${WEAPON_LABELS[c.nextWeapon]}`,
    `차지       ${c.charging ? `${(c.chargeFrames / 60).toFixed(2)}s / ${t.chargeTime.toFixed(2)}s${c.charged ? ' 완료' : ''}` : '-'}`,
    `지면 ${yes(p.grounded)}  벽 ${p.wallDir === 0 ? '-' : p.wallDir < 0 ? '좌' : '우'}  벽점프범위 ${p.wallNear === 0 ? '-' : p.wallNear < 0 ? '좌' : '우'}  천장 ${yes(p.ceilingTouch)}`,
    `표면       ${w.movement.surface.state(th.phase)}  법선 ${p.surfaceNormal.x.toFixed(2)},${p.surfaceNormal.y.toFixed(2)}  접선 ${p.surfaceTangent.x.toFixed(2)},${p.surfaceTangent.y.toFixed(2)}${p.corner ? `  모서리 ${p.corner.kind} ${p.corner.frame}/${p.corner.total}f` : ''}`,
    `공중 대시  ${w.flags.infiniteAirDash ? '∞' : `${p.airDashesLeft} / ${t.airDashCount}`}`,
    `와이어     ${th.phase}  방향 ${th.dir.x.toFixed(2)},${th.dir.y.toFixed(2)}  대상 ${tgtText}`,
    `와이어 쿨  ${Math.max(0, th.cooldown).toFixed(2)}s${th.ready ? ' 준비' : ''}  최근 ${th.lastResult ?? '-'} / 중단 ${th.lastAbort ?? '-'}`,
    `회전 무적  ${p.spinInvuln}f   피격 무적 ${p.invuln}f   히트스톱 ${w.time.hitstopFrames}f`,
    `무적 ${w.flags.god ? 'ON' : 'OFF'}  무한HP ${w.flags.infiniteHp ? 'ON' : 'OFF'}  AI정지 ${w.flags.aiStop ? 'ON' : 'OFF'}  사망 ${w.deaths}`,
  ].join('\n');
}

function el(tag: string, cls = '', text?: string): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function section(title: string, body: HTMLElement): HTMLElement {
  const d = document.createElement('div');
  d.className = 'dp-section';
  d.append(el('div', 'dp-title', title), body);
  return d;
}

function clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)); }
function round(v: number, step: number): number { return Math.round(v / step) * step; }

function fmt(v: number, step: number): string {
  const dec = step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3;
  return v.toFixed(dec);
}
