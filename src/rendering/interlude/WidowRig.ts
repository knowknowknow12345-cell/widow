import { AnimationController, type AnimInput } from '../../animation/AnimationController';
import type { InterludeActor } from '../../story/Interlude01Director';
import { CharacterRenderer } from '../CharacterRenderer';

/** Widow in a story scene without a world: her real rig (no new art), posed by clips. */
export class WidowRig {
  private readonly anim = new AnimationController();
  private readonly paint = new CharacterRenderer();

  /** `clipY`: nothing of her shows below it (sunk behind a table). */
  draw(g: CanvasRenderingContext2D, w: InterludeActor, feetY: number, dt: number, upper: AnimInput['upper'], clipY: number): void {
    const walking = w.pose === 'walk';
    this.anim.update(dt, {
      move: walking ? 'run' : 'idle', facing: w.facing, feetX: w.x, feetY, vx: walking ? w.facing * w.speed : 0, vy: 0,
      runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 30, dashJump: false, skidFrames: 0, turnFrames: 0,
      wallKickFrames: 99, wireArriveFrames: 0, anchor: null, threadSocket: 'handR', grounded: true,
      upper, walk: walking, face: w.face,
    });
    this.paint.paint(this.anim, w.x, feetY, this.anim.facing);
    g.save();
    g.beginPath(); g.rect(0, 0, g.canvas.width, clipY); g.clip();
    g.drawImage(this.paint.canvas, Math.round(w.x - CharacterRenderer.OX), Math.round(feetY - CharacterRenderer.OY));
    g.restore();
  }

  hand(socket: 'handL' | 'handR', x: number, feetY: number): { x: number; y: number } { return this.anim.socketWorld(socket, x, feetY, this.anim.facing); }
}
