import type { InputState } from '../core/Actions';
import type { CollisionWorld } from '../physics/Collision';
import type { Tuning } from '../config/Tuning';
import { jumpVelocity } from '../config/Tuning';
import { approach } from '../math/Vector2';
import { FIXED_DT } from '../core/GameTime';
import type { Player } from './Player';

/** Phase 1 placeholder: run, gravity, jump. Replaced in Phase 2. */
export class MovementController {
  constructor(private p: Player, private world: CollisionWorld, private t: Tuning) {}

  update(input: InputState): void {
    const p = this.p, t = this.t, dt = FIXED_DT;
    const ax = input.axisX();
    if (ax !== 0) p.facing = ax > 0 ? 1 : -1;
    p.vel.x = approach(p.vel.x, ax * t.runSpeed, (ax ? t.groundAccel : t.groundDecel) * dt);
    if (p.grounded && input.pressed('jump')) p.vel.y = -jumpVelocity(t);
    p.vel.y = Math.min(p.vel.y + t.gravity * dt, t.maxFallSpeed);
    const rx = this.world.moveX(p.box, p.vel.x * dt);
    if (rx.hit) p.vel.x = 0;
    const ry = this.world.moveY(p.box, p.vel.y * dt);
    if (ry.hit) p.vel.y = 0;
    p.grounded = !!this.world.touching(p.box, 'down');
    p.setMove(p.grounded ? (Math.abs(p.vel.x) > 5 ? 'run' : 'idle') : p.vel.y < 0 ? 'jump' : 'fall');
  }
}
