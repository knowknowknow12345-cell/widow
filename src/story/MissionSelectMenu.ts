import type { Tuning } from '../config/Tuning';
import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import { EquipMenu } from './EquipMenu';
import type { RaidSave } from './RaidSave';
import { departRoute, ROUTE_IDS, ROUTES, type RouteId } from './Routes';
import { SELECT_TEXT } from './RoutesText';

/** Seconds: the screen opens (the first time his four routes run out from the middle), and she is gone. */
export const SELECT_OPEN = { first: 2.7, again: 0.6 } as const;
export const SELECT_DEPART = 1.15;
/** A refusal stays this long. */
export const SELECT_NOTE = 2;

export interface MissionSelectCallbacks {
  save(d: RaidSave): void;
  /** Checkpoints of a stage, in route order. */
  points(id: RouteId): readonly { id: string; label: string }[];
  /** She sets out; the save says where to. */
  go(id: RouteId): void;
  /** Back to the hideout. */
  back(): void;
}

export type DetailRow = 'depart' | 'from' | 'equip' | 'back';

/**
 * MISSION SELECT (선택형 스테이지 명세 4): four stages on a 2x2 board, the details of one, the equipment. In any
 * order; a stage that does not exist yet can be looked at and never entered. DOM-free; its renderer reads it.
 */
export class MissionSelectMenu {
  readonly sounds: string[] = ['ambienceStop', 'bgmMission'];
  time = 0;
  /** Opened for the first time: the long opening. */
  readonly first: boolean;
  page: 'cards' | 'detail' | 'equip' = 'cards';
  /** Card (index of ROUTE_IDS), or the button under them. */
  cursor: number;
  onEquip = false;
  /** Row of the details. */
  row = 0;
  /** Where she starts: 0 = the beginning, then the checkpoints she has touched. */
  from = 0;
  equip: EquipMenu | null = null;
  /** Where the equipment was opened from. */
  private equipFrom: 'cards' | 'detail' = 'cards';
  /** Seconds since something was refused. */
  refused: number | null = null;
  /** Seconds since the page changed, and since she set out. */
  pageT = 0;
  departing: number | null = null;
  private left = false;

  constructor(readonly save: RaidSave, private tuning: Tuning, private cb: MissionSelectCallbacks) {
    const r = save.routes;
    this.first = !r.opened;
    this.cursor = ROUTE_IDS.indexOf(r.selected);
    if (this.first) { this.sounds.push('routeOpen'); r.opened = true; cb.save(save); }
  }

  get id(): RouteId { return ROUTE_IDS[this.cursor]; }
  get openSeconds(): number { return this.first ? SELECT_OPEN.first : SELECT_OPEN.again; }
  /** 0..1. */
  get open(): number { return Math.min(1, this.time / this.openSeconds); }

  /** Where the selected stage can be started from: its beginning, and every checkpoint she has touched there. */
  get starts(): { id: string | null; label: string }[] {
    const p = this.save.routes.stages[this.id];
    return [{ id: null, label: SELECT_TEXT.start }, ...(ROUTES[this.id].built ? this.cb.points(this.id).filter((q) => p.beacons.includes(q.id)) : [])];
  }
  get rows(): DetailRow[] { return this.starts.length > 1 ? ['depart', 'from', 'equip', 'back'] : ['depart', 'equip', 'back']; }

  update(input: InputState): void {
    this.time += FIXED_DT;
    this.pageT += FIXED_DT;
    if (this.refused !== null && (this.refused += FIXED_DT) > SELECT_NOTE) this.refused = null;
    if (this.left) return;
    if (this.departing !== null) {
      this.departing += FIXED_DT;
      if (this.departing >= SELECT_DEPART) { this.left = true; this.cb.go(this.id); }
      return;
    }
    if (this.open < 1) return;
    if (this.page === 'equip') { this.updateEquip(input); return; }
    const ok = input.pressed('jump') || input.pressed('confirm'), back = input.pressed('pause');
    const dx = (input.pressed('right') ? 1 : 0) - (input.pressed('left') ? 1 : 0), dy = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0);
    if (this.page === 'cards') this.updateCards(ok, back, dx, dy); else this.updateDetail(ok, back, dx, dy);
  }

  private show(page: 'cards' | 'detail' | 'equip'): void { this.page = page; this.pageT = 0; this.refused = null; }

  private updateCards(ok: boolean, back: boolean, dx: number, dy: number): void {
    if (back) { this.left = true; this.sounds.push('menu'); this.keep(); this.cb.back(); return; }
    const at = this.cursor, was = this.onEquip;
    if (this.onEquip) { if (dy < 0 || dx) this.onEquip = false; }
    else if (dy > 0 && at > 1) this.onEquip = true;
    else {
      if (dx) this.cursor = (at & ~1) | (dx > 0 ? 1 : 0);
      if (dy) this.cursor = (this.cursor & 1) | (dy > 0 ? 2 : 0);
    }
    if (this.cursor !== at || this.onEquip !== was) { this.sounds.push('menu'); return; }
    if (!ok) return;
    this.sounds.push('confirm');
    if (this.onEquip) { this.openEquip('cards'); return; }
    this.keep();
    this.row = 0;
    const last = this.save.routes.stages[this.id].beacon;
    this.from = Math.max(0, this.starts.findIndex((s) => s.id !== null && s.id === last)); // on from where she was
    this.show('detail');
  }

  private updateDetail(ok: boolean, back: boolean, dx: number, dy: number): void {
    const rows = this.rows, row = rows[this.row];
    if (back) { this.sounds.push('menu'); this.show('cards'); return; }
    if (dy) {
      const i = Math.max(0, Math.min(rows.length - 1, this.row + dy));
      if (i !== this.row) { this.row = i; this.sounds.push('menu'); }
      return;
    }
    if (row === 'from' && (dx || ok)) {
      const n = this.starts.length, i = dx ? Math.max(0, Math.min(n - 1, this.from + dx)) : (this.from + 1) % n;
      if (i !== this.from) { this.from = i; this.sounds.push('menu'); }
      return;
    }
    if (!ok) return;
    switch (row) {
      case 'depart':
        if (!departRoute(this.save, this.id, this.starts[this.from]?.id ?? null)) { this.refused = 0; this.sounds.push('atFull'); return; }
        this.cb.save(this.save); // out on it from here on
        this.departing = 0;
        this.sounds.push('routeGo', 'bgmFade');
        break;
      case 'equip': this.sounds.push('confirm'); this.openEquip('detail'); break;
      case 'back': this.sounds.push('menu'); this.show('cards'); break;
    }
  }

  private openEquip(from: 'cards' | 'detail'): void {
    this.equipFrom = from;
    this.equip = new EquipMenu(this.save, this.tuning, () => this.cb.save(this.save));
    this.show('equip');
  }

  private updateEquip(input: InputState): void {
    const e = this.equip!, open = e.update(input);
    while (e.sounds.length) this.sounds.push(e.sounds.shift()!);
    if (!open) { this.equip = null; this.show(this.equipFrom); }
  }

  /** The stage she looked at last is where the cursor is the next time. */
  private keep(): void {
    if (this.save.routes.selected === this.id) return;
    this.save.routes.selected = this.id;
    this.cb.save(this.save);
  }
}
