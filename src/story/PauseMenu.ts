import { MELEE_IDS, RANGED_IDS, ownsWeapon } from '../config/Weapons';
import type { WeaponId } from '../combat/AttackData';
import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';

export const PAUSE_TEXT = {
  title: 'PAUSED',
  resume: '계속하기',
  weapons: 'WEAPONS',
  weaponsNote: '무기 장착',
  melee: '근거리 무기',
  ranged: '원거리 무기',
  aux: '보조',
  technique: '테크닉',
  charge: '차지 근거리 공격',
  chargeText: '지상에서 X를 길게 눌렀다가 놓는다.',
  locked: '잠김',
  lockedText: '아직 얻지 못했다.',
  busy: '전투 중에는 무기를 바꿀 수 없습니다.',
} as const;
export const PAUSE_ITEMS = ['resume', 'weapons'] as const;

/** Rows of the WEAPONS page: the melee weapons, then the ranged ones. */
export const WEAPON_ROWS: readonly WeaponId[] = [...MELEE_IDS, ...RANGED_IDS];

/** An enemy is on to her near by, or a boss room is on: weapons stay as they are. */
export function inCombat(w: GameWorld): boolean {
  const room = w.gimmicks.bossRoom, p = w.player;
  if (room && room.stage !== 'open' && !room.beaten && room.contains(p.cx, p.cy)) return true;
  return w.enemies.some((e) => !e.down && !e.def.training && !e.def.infinite && !e.def.story && (e.alert === 'combat' || e.alert === 'alert') && Math.hypot(e.cx - p.cx, e.cy - p.cy) < 700);
}

/**
 * What ESC opens over the stopped game: go on, or WEAPONS (one melee and one ranged weapon, chosen on their own).
 * DOM-free; `Game` opens and feeds it, `PauseRenderer` draws it. The world does not run under it, so nothing it
 * changes can shorten a recovery or a cooldown (`CombatController.equip` refuses in the middle of an attack).
 */
export class PauseMenu {
  readonly sounds: string[] = [];
  page: 'main' | 'weapons' = 'main';
  item = 0;
  /** Row of `WEAPON_ROWS`. */
  row: number;
  /** Seconds since a change was refused / made (picture). */
  refused: number | null = null;
  changed = Infinity;
  time = 0;

  constructor(readonly w: GameWorld, private onChange: () => void) {
    this.row = WEAPON_ROWS.indexOf(w.combat.loadout.equipped.melee);
  }

  get selected(): WeaponId { return WEAPON_ROWS[this.row]; }
  owned(id: WeaponId): boolean { return ownsWeapon(this.w.combat.loadout, id); }
  equipped(id: WeaponId): boolean { const e = this.w.combat.loadout.equipped; return e.melee === id || e.ranged === id; }

  /** False: closed, the game goes on. */
  update(input: InputState): boolean {
    this.time += FIXED_DT;
    this.changed += FIXED_DT;
    if (this.refused !== null && (this.refused += FIXED_DT) > 1.8) this.refused = null;
    const ok = input.pressed('jump') || input.pressed('confirm');
    const turn = (input.pressed('down') ? 1 : 0) - (input.pressed('up') ? 1 : 0);
    if (this.page === 'main') {
      if (input.pressed('pause')) return false;
      if (turn) { this.item = (this.item + turn + PAUSE_ITEMS.length) % PAUSE_ITEMS.length; this.sounds.push('menu'); }
      else if (ok) {
        this.sounds.push('confirm');
        if (PAUSE_ITEMS[this.item] === 'resume') return false;
        this.page = 'weapons';
      }
      return true;
    }
    if (input.pressed('pause')) { this.page = 'main'; this.refused = null; this.sounds.push('menu'); return true; }
    if (turn) {
      const i = Math.max(0, Math.min(WEAPON_ROWS.length - 1, this.row + turn));
      if (i !== this.row) { this.row = i; this.sounds.push('menu'); }
    } else if (ok) this.equip(this.selected);
    return true;
  }

  private equip(id: WeaponId): void {
    if (this.equipped(id)) return;
    const r = !this.owned(id) ? 'locked' : inCombat(this.w) ? 'busy' : this.w.combat.equip(id);
    if (r !== 'ok') { this.refused = 0; this.sounds.push('atFull'); return; }
    this.refused = null;
    this.changed = 0;
    this.sounds.push('atEquip');
    this.onChange();
  }
}
