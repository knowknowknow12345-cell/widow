import type { InputState } from '../core/Actions';
import type { Tuning } from '../config/Tuning';
import { CustomizeMenu } from './CustomizeMenu';
import { PauseMenu, saveHost } from './PauseMenu';
import type { RaidSave } from './RaidSave';

/**
 * 출격 전 장비 (선택형 스테이지 명세 4.3): the game's own WEAPONS page and AT PARTS page, one key apart, working on
 * the save. The rules are theirs (one weapon per slot, the AT capacity). DOM-free.
 */
export class EquipMenu {
  readonly sounds: string[] = [];
  tab: 'weapons' | 'parts' = 'weapons';
  readonly weapons: PauseMenu;
  readonly parts: CustomizeMenu;

  constructor(save: RaidSave, readonly tuning: Tuning, onChange: () => void) {
    this.weapons = new PauseMenu(saveHost(save, tuning), onChange);
    this.weapons.page = 'weapons';
    this.parts = new CustomizeMenu(save.atParts, false, onChange);
    this.parts.open = 1;
  }

  /** False: closed. */
  update(input: InputState): boolean {
    if (input.pressed('left') || input.pressed('right')) { this.tab = this.tab === 'weapons' ? 'parts' : 'weapons'; this.sounds.push('paper'); return true; }
    if (input.pressed('pause')) { this.sounds.push('menu'); return false; }
    const m = this.tab === 'weapons' ? this.weapons : this.parts;
    m.update(input);
    while (m.sounds.length) this.sounds.push(m.sounds.shift()!);
    return true;
  }
}
