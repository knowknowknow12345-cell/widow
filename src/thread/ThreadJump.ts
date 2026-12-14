import type { InputState } from '../core/Actions';
import type { Player } from '../player/Player';
import type { Tuning } from '../config/Tuning';

/** Elastic thread leap. Returns true if it fired. */
export function tryThreadJump(p: Player, t: Tuning, input: InputState): boolean {
  if (p.threadJumpCharges <= 0 || p.threadJumpCooldown > 0) return false;
  const ax = input.axisX();
  // up by default; left/right tilt the launch; holding down while airborne gives a flatter dash-leap
  let dx = ax * 0.55, dy = -1;
  if (input.held('down') && !p.grounded) { dx = (ax || p.facing) * 1; dy = -0.35; }
  const len = Math.hypot(dx, dy);
  dx /= len; dy /= len;
  const power = t.threadJumpPower;
  p.vel.x = dx !== 0 ? (Math.sign(dx) === Math.sign(p.vel.x) ? Math.max(Math.abs(p.vel.x), Math.abs(dx * power)) * Math.sign(dx) : dx * power) : p.vel.x * 0.6;
  p.vel.y = Math.min(p.vel.y, dy * power);
  p.threadJumpCharges--;
  p.threadJumpCooldown = t.threadJumpCooldown;
  p.grounded = false;
  p.jumpCutArmed = false;
  if (Math.abs(p.vel.x) > t.runSpeed) p.dashMomentum = true;
  p.setMove('threadJump');
  return true;
}
