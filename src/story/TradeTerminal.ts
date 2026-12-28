import type { InputState } from '../core/Actions';
import { FIXED_DT } from '../core/GameTime';
import { TRADE_FILES } from './Stage02AfterText';

/** connect: getting in · list: the five files · file: one is open · found: her line · saving / saved: the records are hers · off: the screen closes. */
export type TerminalStep = 'connect' | 'list' | 'file' | 'found' | 'saving' | 'saved' | 'off';
/** Seconds of the steps that run by themselves, and before a press counts. */
export const TERMINAL_TIMING = { connect: 1.7, saving: 1.7, saved: 1.1, off: 0.4, min: 0.35 } as const;

/** The office computer (명세 11–13). DOM-free. She has to open every file herself: nothing here does it for her. */
export class TradeTerminal {
  step: TerminalStep = 'connect';
  t = 0;
  /** Selected line: the files, then "닫기". */
  index = 0;
  readonly sounds: string[] = [];

  constructor(readonly read: Set<string>, private onRead: (id: string) => void) { this.sounds.push('terminalOpen'); }

  get complete(): boolean { return TRADE_FILES.every((f) => this.read.has(f.id)); }
  private go(s: TerminalStep): void { this.step = s; this.t = 0; }

  /** Her line has been said: the records are copied. */
  save(): void { this.go('saving'); this.sounds.push('dataSave'); }

  /** One tick. 'leave': she stepped away; 'found': the last file was closed; 'done': everything is saved and the screen is off. */
  update(input: InputState): 'leave' | 'found' | 'done' | null {
    this.t += FIXED_DT;
    const ok = (input.pressed('jump') || input.pressed('confirm')) && this.t > TERMINAL_TIMING.min, n = TRADE_FILES.length + 1;
    switch (this.step) {
      case 'connect':
        if (this.t >= TERMINAL_TIMING.connect) { this.go('list'); this.index = Math.max(0, TRADE_FILES.findIndex((f) => !this.read.has(f.id))); this.sounds.push('terminalGranted'); }
        break;
      case 'list':
        if (input.pressed('down') || input.pressed('up')) { this.index = (this.index + (input.pressed('down') ? 1 : n - 1)) % n; this.sounds.push('menu'); }
        if (!ok) break;
        if (this.index === TRADE_FILES.length) { this.sounds.push('docClose'); return 'leave'; }
        this.sounds.push('docOpen');
        this.go('file');
        break;
      case 'file':
        if (!ok) break;
        this.sounds.push('docClose');
        { const id = TRADE_FILES[this.index].id; if (!this.read.has(id)) { this.read.add(id); this.onRead(id); } }
        if (this.complete) { this.go('found'); return 'found'; }
        this.go('list');
        this.index = Math.max(0, TRADE_FILES.findIndex((f) => !this.read.has(f.id)));
        break;
      case 'saving': if (this.t >= TERMINAL_TIMING.saving) { this.go('saved'); this.sounds.push('check'); } break;
      case 'saved': if (this.t >= TERMINAL_TIMING.saved) { this.go('off'); this.sounds.push('docClose'); } break;
      case 'off': if (this.t >= TERMINAL_TIMING.off) return 'done'; break;
    }
    return null;
  }
}
