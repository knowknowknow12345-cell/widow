import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { Enemy } from '../src/enemies/Enemy';
import { victorState, type VictorMode, type VictorState } from '../src/enemies/VictorAI';
import type { BossRoom } from '../src/gimmicks/BossRoom';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { stage02Save } from '../src/story/PresetSaves';
import type { RaidSave } from '../src/story/RaidSave';
import { Stage02Director } from '../src/story/Stage02Director';

/** STAGE 02 from the gate of the boss room, with the real director: keys in, state out. */
export class Arena {
  readonly w: GameWorld;
  readonly d: Stage02Director;
  readonly room: BossRoom;
  readonly saves: RaidSave[] = [];
  readonly sounds: string[] = [];
  left = 0;
  private held: Action[] = [];

  constructor(save: RaidSave = stage02Save('bossGate')) {
    this.w = new GameWorld(undefined, buildCheonhangStage());
    this.d = new Stage02Director(this.w, save, { save: (s) => { this.saves.push(structuredClone(s)); }, cleared: () => { this.left++; } });
    this.room = this.w.gimmicks.bossRoom!;
  }
  get e(): Enemy { return this.room.boss!; }
  get s(): VictorState { return victorState(this.e); }
  get p() { return this.w.player; }
  /** Pixels in the room: from its left wall / its ceiling. */
  get her() { return { x: this.p.cx - this.room.x0, y: this.p.cy - this.room.ceil }; }

  go(n = 1, held: Action[] = [], pressed: Action[] = []): void {
    for (let i = 0; i < n; i++) {
      const now = [...new Set([...held, ...(i ? [] : pressed)])];
      this.w.update(InputState.of({ held: now, pressed: i ? [] : [...pressed, ...held.filter((a) => !this.held.includes(a))], released: this.held.filter((a) => !now.includes(a)) }));
      this.held = now;
      this.sounds.push(...this.w.sounds);
      this.w.sounds.length = 0;
    }
  }
  until(cond: () => boolean, max = 1800, held: Action[] = []): boolean {
    for (let i = 0; i < max && !cond(); i++) this.go(1, held);
    return cond();
  }
  /** Through the door, up to the first tick of the scene. */
  enter(): this { if (!this.until(() => this.d.phase === 'play', 200) || !this.until(() => this.d.phase === 'boss', 600, ['right'])) throw new Error('no scene'); return this; }
  /** Into the fight; the scene is skipped. */
  fight(seed?: number): this {
    this.d.s.bossIntroSeen = true;
    this.enter();
    this.go(2); this.go(1, [], ['dash']);
    if (seed !== undefined) (this.room as unknown as { seed: number }).seed = seed;
    if (!this.until(() => this.room.stage === 'fight', 200)) throw new Error('no fight');
    this.go();
    return this;
  }
  /** Calls one of his phase 1 patterns next. */
  call(pattern: 'crates' | 'charge' | 'plunge'): this {
    const s = this.s;
    s.mode = 'idle'; s.t = 0; s.bag = [pattern]; s.last = ''; s.gap = 0.02;
    if (!this.until(() => this.s.mode === pattern, 90)) throw new Error('did not come');
    return this;
  }
  /** Second phase, she on a wall, controls hers. */
  second(): this {
    this.e.hp = 300;
    if (!this.until(() => this.room.stage === 'wreck', 400)) throw new Error('no second phase');
    return this;
  }
  mode(m: VictorMode, max = 900): boolean { return this.until(() => this.s.mode === m, max); }
  put(x: number, feetY = this.room.floor): void { this.p.reset(this.room.x0 + x, feetY, this.w.tuning); this.w.movement.refreshContacts(); }
  /** Everything she loses until `cond`, blow by blow. */
  losses(cond: () => boolean, max = 600, held: Action[] = []): number[] {
    const out: number[] = [];
    let hp = this.p.hp;
    for (let i = 0; i < max && !cond(); i++) { this.go(1, held); if (this.p.hp !== hp) { out.push(hp - this.p.hp); hp = this.p.hp; } }
    return out;
  }
}
