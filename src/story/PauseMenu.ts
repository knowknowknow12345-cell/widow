import { MELEE_IDS, RANGED_IDS, ownsWeapon, slotOf } from '../config/Weapons';
import type { WeaponId } from '../combat/AttackData';
import type { SpecialAt } from '../combat/SpecialAt';
import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import type { GameWorld } from '../core/GameWorld';
import type { Tuning } from '../config/Tuning';
import type { WeaponsSave } from '../config/Weapons';
import type { AbilityUnlocks } from './Abilities';
import type { RaidSave } from './RaidSave';

export const PAUSE_TEXT = {
  title: 'PAUSED',
  resume: '계속하기',
  weapons: 'WEAPONS',
  weaponsNote: '무기 장착',
  abilities: 'AT ABILITIES',
  abilitiesNote: '흡수한 능력',
  melee: '근거리 무기',
  ranged: '원거리 무기',
  aux: '보조',
  technique: '테크닉',
  charge: '차지 근거리 공격',
  chargeText: '지상에서 X를 길게 눌렀다가 놓는다.',
  locked: '잠김',
  lockedText: '아직 얻지 못했다.',
  busy: '전투 중에는 무기를 바꿀 수 없습니다.',
  leave: '아지트로 돌아가기',
  leaveAsk: '아지트로 돌아가시겠습니까?',
  leaveNote: '획득한 것과 마지막 체크포인트는 유지됩니다.',
  leaveOptions: ['계속한다.', '돌아간다.'],
} as const;
export const PAUSE_ITEMS = ['resume', 'weapons'] as const;
/** On a mission that can be left and taken up again. */
export type PauseItem = (typeof PAUSE_ITEMS)[number] | 'abilities' | 'leave';

/** What the WEAPONS page works on: a running world, or the save before a mission sets out (`saveHost`). */
export interface WeaponHost {
  readonly combat: { readonly loadout: WeaponsSave; equip(id: WeaponId): 'ok' | 'same' | 'locked' | 'busy' };
  readonly abilities: AbilityUnlocks;
  readonly tuning: Tuning;
}

/** Her weapons without a world: nothing is running, so nothing can refuse a change but a weapon she does not have. */
export function saveHost(s: RaidSave, tuning: Tuning): WeaponHost {
  const loadout = s.weapons;
  return {
    abilities: s.abilities, tuning,
    combat: {
      loadout,
      equip(id) {
        const slot = slotOf(id);
        if (slot === 'aux' || !ownsWeapon(loadout, id)) return 'locked';
        if (loadout.equipped[slot] === id) return 'same';
        (loadout.equipped as Record<string, WeaponId>)[slot] = id;
        return 'ok';
      },
    },
  };
}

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
  page: 'main' | 'weapons' | 'abilities' | 'leave' = 'main';
  /** Row of the AT ABILITIES page. */
  ability = 0;
  item = 0;
  /** Row of `WEAPON_ROWS`. */
  row: number;
  /** Seconds since a change was refused / made (picture). */
  refused: number | null = null;
  changed = Infinity;
  time = 0;

  /** Answer of the question before she leaves the mission. */
  choice = 0;

  /** `leave`: back to the hideout, on a mission that can be taken up again. */
  constructor(readonly w: GameWorld | WeaponHost, private onChange: () => void, private leave: (() => void) | null = null) {
    this.row = WEAPON_ROWS.indexOf(w.combat.loadout.equipped.melee);
  }

  /** Special AT of the running world (null: a page before a mission). Nothing is chosen or worn there. */
  get special(): SpecialAt | null { return 'special' in this.w && this.w.special.owned.length ? this.w.special : null; }
  get items(): readonly PauseItem[] { return [...PAUSE_ITEMS, ...(this.special ? ['abilities' as const] : []), ...(this.leave ? ['leave' as const] : [])]; }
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
      const items = this.items;
      if (turn) { this.item = (this.item + turn + items.length) % items.length; this.sounds.push('menu'); }
      else if (ok) {
        this.sounds.push('confirm');
        if (items[this.item] === 'resume') return false;
        const it = items[this.item];
        this.page = it === 'leave' || it === 'abilities' ? it : 'weapons';
        this.choice = 0;
      }
      return true;
    }
    if (this.page === 'leave') {
      if (input.pressed('pause') || (ok && this.choice === 0)) { this.page = 'main'; this.sounds.push('menu'); }
      else if (turn) { this.choice = 1 - this.choice; this.sounds.push('menu'); }
      else if (ok) { this.sounds.push('confirm'); this.leave!(); return false; }
      return true;
    }
    if (this.page === 'abilities') {
      const n = this.special?.owned.length ?? 1, i = Math.max(0, Math.min(n - 1, this.ability + turn));
      if (input.pressed('pause')) { this.page = 'main'; this.sounds.push('menu'); }
      else if (i !== this.ability) { this.ability = i; this.sounds.push('menu'); }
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
    const r = !this.owned(id) ? 'locked' : 'gimmicks' in this.w && inCombat(this.w) ? 'busy' : this.w.combat.equip(id);
    if (r !== 'ok') { this.refused = 0; this.sounds.push('atFull'); return; }
    this.refused = null;
    this.changed = 0;
    this.sounds.push('atEquip');
    this.onChange();
  }
}
