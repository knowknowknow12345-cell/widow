import { InputState, type Action } from '../src/core/Actions';
import { NEEDLE_HIT } from '../src/combat/CombatSystem';
import { GameWorld } from '../src/core/GameWorld';
import type { Enemy } from '../src/enemies/Enemy';
import { furnaceState, type FurnaceMode, type FurnaceState } from '../src/enemies/FurnaceAI';
import type { FurnacePattern } from '../src/enemies/FurnaceData';
import type { FurnaceRoom } from '../src/gimmicks/FurnaceRoom';
import { buildFoundryStage } from '../src/stages/FoundryStage';
import { stage03Save } from '../src/story/PresetSaves';
import type { RaidSave } from '../src/story/RaidSave';
import { Stage03Director } from '../src/story/Stage03Director';

/** STAGE 03 from its last gate, with the real director: keys in, state out. */
export class Forge {
  readonly w: GameWorld;
  readonly d: Stage03Director;
  readonly room: FurnaceRoom;
  readonly saves: RaidSave[] = [];
  readonly sounds: string[] = [];
  readonly said: string[] = [];
  left = 0;
  private held: Action[] = [];
  private was = '';

  constructor(save: RaidSave = stage03Save('finalGate')) {
    this.w = new GameWorld(undefined, buildFoundryStage());
    this.d = new Stage03Director(this.w, save, { save: (s) => { this.saves.push(structuredClone(s)); }, cleared: () => { this.left++; } });
    this.room = this.w.gimmicks.furnace!;
  }
  get e(): Enemy { return this.room.boss!; }
  get s(): FurnaceState { return furnaceState(this.e); }
  get p() { return this.w.player; }
  get last(): RaidSave { return this.saves.at(-1)!; }

  go(n = 1, held: Action[] = [], pressed: Action[] = []): void {
    for (let i = 0; i < n; i++) {
      const now = [...new Set([...held, ...(i ? [] : pressed)])];
      this.w.update(InputState.of({ held: now, pressed: i ? [] : [...pressed, ...held.filter((a) => !this.held.includes(a))], released: this.held.filter((a) => !now.includes(a)) }));
      this.held = now;
      this.after();
    }
  }
  /** One tick with an input made elsewhere (the bot). */
  feed(input: InputState): void { this.w.update(input); this.after(); }
  private after(): void {
    this.sounds.push(...this.w.sounds, ...this.d.sounds);
    this.w.sounds.length = this.d.sounds.length = 0;
    const v = this.d.dialogue.view, l = v.text ? `${v.speakerName}: ${v.text}` : '';
    if (l && l !== this.was) this.said.push(l);
    if (l) this.was = l;
  }
  until(cond: () => boolean, max = 1800, held: Action[] = []): boolean { for (let i = 0; i < max && !cond(); i++) this.go(1, held); return cond(); }
  /** Z whenever a line waits for it. */
  hear(cond: () => boolean, max = 6000): boolean { for (let i = 0; i < max && !cond(); i++) this.go(1, [], this.d.dialogue.view.waiting ? ['jump'] : []); return cond(); }
  /** Through the gate, up to the first tick of the scene. */
  enter(): this { if (!this.until(() => this.d.phase === 'play', 200) || !this.until(() => this.d.phase === 'boss', 900, ['right'])) throw new Error('no scene'); return this; }
  /** Into the fight; the scene is left out. */
  fight(seed?: number): this {
    this.d.s.bossSeen = true;
    this.enter();
    this.go(2); this.go(1, [], ['dash']);
    if (seed !== undefined) (this.room as unknown as { seed: number }).seed = seed;
    if (!this.until(() => this.room.stage === 'fight', 200)) throw new Error('no fight');
    this.go();
    return this;
  }
  /** Calls one of her patterns next, and waits for it. */
  call(k: FurnacePattern): this {
    Object.assign(this.s, { mode: 'idle', t: 0, bag: [k], last: '', gap: 0.02 });
    if (!this.until(() => this.s.mode === k, 240)) throw new Error('did not come');
    return this;
  }
  /** Second phase, the scene left out. */
  second(): this {
    this.e.hp = 300;
    if (!this.until(() => this.room.stage === 'shift', 900)) throw new Error('no shift');
    this.go(3);
    if (!this.until(() => this.room.stage === 'overheat', 200, ['dash'])) throw new Error('no second phase');
    return this;
  }
  mode(m: FurnaceMode, max = 1200): boolean { return this.until(() => this.s.mode === m, max); }
  put(x: number, feetY = this.room.floor): void { this.p.reset(this.room.x0 + x, feetY, this.w.tuning); this.w.movement.refreshContacts(); }
  /** Under the ceiling, holding on. */
  hang(x: number): void {
    this.put(x); this.go(1, ['up'], ['wire']);
    if (!this.until(() => this.p.move === 'ceilingCling', 90)) throw new Error('not on the ceiling');
  }
  /** A blow of so much damage. */
  hurt(damage: number): void { this.w.combatSys.hitEnemy(this.e, NEEDLE_HIT, 1, damage); }
  heal(): void { this.p.hp = this.w.tuning.maxHp; this.p.invuln = 0; }
  /** Everything she loses until `cond`, blow by blow. */
  losses(cond: () => boolean, max = 900, held: Action[] = []): number[] {
    const out: number[] = [];
    let hp = this.p.hp;
    for (let i = 0; i < max && !cond(); i++) { this.go(1, held); if (this.p.hp !== hp) { if (this.p.hp < hp) out.push(hp - this.p.hp); hp = this.p.hp; } }
    return out;
  }
}
