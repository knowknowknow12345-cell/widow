import type { CombatController } from '../combat/CombatController';
import { totalFrames } from '../combat/AttackData';
import type { Tuning } from '../config/Tuning';

/**
 * Thread sword visibility ("실 검 스프라이트 적용"): the sword is formed from thread for a sword attack
 * and is not carried otherwise. Pure read of the combat state (no DOM) so the rules are unit tested.
 *
 * - shown only during a sword attack that is not the air spin (the spin draws its own body ball);
 *   hidden while charging, for the needle / bomb, in movement, wall / ceiling and wire states;
 * - `reveal` 0..1 is how much of it exists, measured from the pommel: it grows hilt -> point over
 *   `swordFormMs` from the attack's first frame (the attack itself is not delayed) and shrinks
 *   point -> hilt over the last `swordDissolveMs` of the recovery (never during the hit frames);
 * - the spear is the same, and is also out while a charge holds it back; the gun is whole from its first tick;
 * - a reserved combo hit keeps it whole (no unravel), and the next attack then starts with it whole
 *   (`carried`), so a 3-hit combo holds one sword that only changes angle.
 */
export interface SwordVisualState {
  visible: boolean;
  reveal: number;
  phase: 'hidden' | 'form' | 'hold' | 'dissolve';
  attackId: number;
  /** What is in her hand. */
  weapon: 'sword' | 'spear' | 'gun';
}

export const SWORD_HIDDEN: SwordVisualState = { visible: false, reveal: 0, phase: 'hidden', attackId: -1, weapon: 'sword' };

/** Ticks the spear takes to form when it is drawn back for a charge. */
const HOLD_FORM = 8;

/** @param sub render interpolation (0..1 of a tick) @param carried this attack took over a whole sword */
export function swordVisual(c: CombatController, t: Tuning, sub: number, carried: boolean): SwordVisualState {
  const a = c.state === 'attack' ? c.attack : null;
  if (!a && c.spearHeld) {
    const reveal = Math.min(1, (c.spearHeldFor + sub) / HOLD_FORM);
    return { visible: true, reveal, phase: reveal < 1 ? 'form' : 'hold', attackId: c.attacksStarted, weapon: 'spear' };
  }
  if (!a || a.spin || (a.weapon !== 'sword' && a.weapon !== 'spear' && a.weapon !== 'gun')) return SWORD_HIDDEN;
  const weapon = a.weapon;
  const speed = Math.max(0.01, t.attackSpeed);
  const f = c.frame + sub * speed; // attack frames (advance by attackSpeed a tick)
  const formF = (t.swordFormMs / 1000) * 60 * speed;
  const dissolveF = (t.swordDissolveMs / 1000) * 60 * speed;
  const form = carried || weapon === 'gun' /* the shot leaves on the first tick: it is whole */ || formF <= 0 ? 1 : Math.min(1, Math.max(0, f / formF));
  const total = totalFrames(a);
  const dStart = Math.max(a.startup + a.active, total - dissolveF);
  let reveal = form, phase: SwordVisualState['phase'] = form < 1 ? 'form' : 'hold';
  if (!c.swordComboQueued && f >= dStart) {
    const left = dissolveF <= 0 ? 0 : 1 - (f - dStart) / dissolveF;
    if (left < reveal) { reveal = Math.max(0, left); phase = 'dissolve'; }
  }
  return { visible: reveal > 0, reveal, phase, attackId: c.attacksStarted, weapon };
}
