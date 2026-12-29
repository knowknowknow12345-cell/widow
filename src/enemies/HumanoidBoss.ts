import { isMelee, type AttackData } from '../combat/AttackData';
import type { GameWorld } from '../core/GameWorld';
import type { Enemy } from './Enemy';

/**
 * What every humanoid boss has in common (STAGE 02 보스전 명세 16–22). A new boss is a definition with these
 * numbers and an AI of its own; the hit rules below come with it. (The hangar robot of STAGE 01 is not one:
 * its HP and rules stay as they are.)
 */
export interface HumanoidBossDef {
  /** Boss bar. */
  title: string;
  grade: string;
  /** HP at which phase 2 begins (it is never skipped, however strong the blow). */
  phaseHp: number;
  /** Seconds during which swords do nothing after a finished sword attack. */
  swordGuard: number;
}

/** Every attack with a melee weapon (sword or spear: combo, dash, air, charge), and the wire's spin. */
export const isSwordHit = (a: AttackData): boolean => isMelee(a.weapon) || a.kind === 'wire';

/**
 * Sword invulnerability of a humanoid boss. It belongs to him, not to his behaviour: whatever he does, he
 * goes on doing.
 *
 * A blow that did damage opens a chain. The chain is one attack of the three-hit combo after another, each
 * the very next attack she made (`CombatController.attacksStarted`); every other sword attack is a chain of
 * its own. The guard goes up when the chain is over: the last blow has been struck, the time to continue ran
 * out, she left the combo, or she struck with something else. Needles and bombs do not touch any of this.
 */
export class SwordGuard {
  /** Ticks left. */
  left = 0;
  /** Blows that were struck in vain (visual). */
  blocked = 0;
  private chain: { key: number; wire: boolean; id: string; next?: string; end: number } | null = null;

  constructor(private readonly seconds: number) {}

  get active(): boolean { return this.left > 0; }
  /** A combo is being struck: the guard is still down. */
  get open(): boolean { return this.chain !== null; }
  get total(): number { return Math.round(this.seconds * 60); }

  reset(): void { this.left = 0; this.blocked = 0; this.chain = null; }

  /** A blow lands: true = it does damage. */
  accept(a: AttackData, w: GameWorld): boolean {
    if (this.active) { this.blocked++; return false; }
    const wire = a.kind === 'wire', key = wire ? w.thread.spins : w.combat.attacksStarted;
    this.follow(w);
    if (this.chain && (this.chain.wire !== wire || this.chain.key !== key)) { // something else than the next blow of the combo
      this.raise();
      this.blocked++;
      return false;
    }
    this.chain = { key, wire, id: a.id, next: wire ? undefined : a.next, end: a.startup + a.active };
    return true;
  }

  /** After everyone moved and struck. */
  update(w: GameWorld): void {
    if (this.left > 0) { this.left--; return; }
    if (this.chain && !this.follow(w)) this.raise();
  }

  private raise(): void { this.chain = null; this.left = this.total; }

  /** Keeps up with her combo. False: it is over. */
  private follow(w: GameWorld): boolean {
    const c = this.chain, k = w.combat, t = w.thread;
    if (!c) return false;
    if (c.wire) return t.phase === 'spin' && t.spins === c.key && t.spinFrame + 1 <= w.tuning.spinHitEndFrame;
    const a = k.state === 'attack' ? k.attack : null;
    if (a && k.attacksStarted === c.key) return !!c.next || k.frame < c.end;
    if (a && k.attacksStarted === c.key + 1 && a.id === c.next) { // the next blow of the combo is on its way
      this.chain = { key: k.attacksStarted, wire: false, id: a.id, next: a.next, end: a.startup + a.active };
      return true;
    }
    return !a && !!c.next && k.attacksStarted === c.key && k.comboOpenFrom === c.id;
  }
}

/** Damage to a humanoid boss: the first phase never goes below its threshold, the second begins there. */
export function hurtHumanoid(e: Enemy, dmg: number): void {
  const h = e.def.humanoid!;
  e.hp = e.phase === 0 ? Math.max(h.phaseHp, e.hp - dmg) : e.hp - dmg;
  if (e.phase === 0 && e.hp <= h.phaseHp) e.immune = true; // his AI takes it from here
}
