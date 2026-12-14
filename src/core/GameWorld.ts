import { InputState } from './Actions';
import { FIXED_DT, GameTime } from './GameTime';
import { Effects } from './Effects';
import { Camera } from '../camera/Camera';
import { createTuning, type Tuning } from '../config/Tuning';
import { CollisionWorld } from '../physics/Collision';
import { buildTestStage } from '../stages/TestStage';
import type { StageData, Zone } from '../stages/StageData';
import { Player } from '../player/Player';
import { MovementController } from '../player/MovementController';
import { ThreadController } from '../thread/ThreadController';

export interface WorldFlags {
  god: boolean;
  infiniteMp: boolean;
  showHitboxes: boolean;
  showVision: boolean;
}

/**
 * The whole simulation. Contains no DOM / Canvas code so it can run in tests
 * (node) and be ported to another engine.
 */
export class GameWorld {
  readonly stage: StageData;
  readonly collision: CollisionWorld;
  readonly player = new Player();
  readonly camera: Camera;
  readonly time = new GameTime();
  readonly fx = new Effects();
  readonly movement: MovementController;
  readonly thread: ThreadController;
  flags: WorldFlags = { god: false, infiniteMp: false, showHitboxes: false, showVision: false };
  checkpoint: { x: number; y: number };
  zone: Zone;
  /** Last mouse position in world space (unshaken camera). */
  aim = { x: 0, y: 0 };

  constructor(public tuning: Tuning = createTuning(), stage?: StageData) {
    this.stage = stage ?? buildTestStage();
    this.collision = new CollisionWorld(this.stage.solids);
    this.camera = new Camera({ x0: 0, y0: 0, x1: this.stage.width, y1: this.stage.height });
    this.zone = this.stage.zones[0];
    this.checkpoint = { ...this.zone.spawn };
    this.movement = new MovementController(this.player, this.collision, this.tuning, this.fx);
    this.thread = new ThreadController(this.player, this.collision, this.tuning, this.movement, this.fx, () => this.aim);
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.camera.snapTo(this.player.cx, this.player.cy);
  }

  /** Respawn player at the current checkpoint. */
  respawn(): void {
    this.thread?.release(false);
    this.fx.clear();
    this.player.reset(this.checkpoint.x, this.checkpoint.y, this.tuning);
    this.camera.snapTo(this.player.cx, this.player.cy);
  }

  teleport(zoneId: string): void {
    const z = this.stage.zones.find((zz) => zz.id === zoneId);
    if (!z) return;
    this.zone = z;
    this.checkpoint = { ...z.spawn };
    this.respawn();
  }

  resetEnemies(): void { /* Phase 6 */ }

  /** Handle debug/system actions that also work while paused. */
  handleSystemInput(input: InputState): void {
    if (input.pressed('respawn')) this.respawn();
    if (input.pressed('resetEnemies')) this.resetEnemies();
    if (input.pressed('god')) this.flags.god = !this.flags.god;
    if (input.pressed('infMp')) this.flags.infiniteMp = !this.flags.infiniteMp;
  }

  /** One fixed 60Hz step. */
  update(input: InputState = InputState.EMPTY): void {
    this.handleSystemInput(input);
    const p = this.player;
    p.prevX = p.box.x;
    p.prevY = p.box.y;
    this.aim = this.camera.screenToWorld(input.mouse.x, input.mouse.y);
    if (!this.time.tick()) return; // hitstop: gameplay frozen, input edges are dropped intentionally
    this.thread.preUpdate(input);
    this.movement.update(input);
    this.spawnAfterImages();
    this.updateZone();
    if (p.box.y > this.stage.killY) this.respawn();
    this.fx.update(FIXED_DT);
    this.camera.update(p.cx, p.cy, p.vel.x, p.vel.y, this.tuning, FIXED_DT, this.thread.attached);
  }

  private spawnAfterImages(): void {
    const p = this.player;
    const fast = p.move === 'dash' || p.move === 'airDash' || p.move === 'wireDash'
      || (p.move === 'swing' && p.vel.length() > 380);
    if (fast && this.time.frame % 3 === 0) {
      this.fx.afterImages.push({ x: p.cx, y: p.feetY, facing: p.facing, life: 0.15, pose: null, color: '#ff4fa8' });
    }
  }

  private updateZone(): void {
    const p = this.player;
    for (const z of this.stage.zones) {
      if (p.cx >= z.x0 && p.cx < z.x1) {
        if (z !== this.zone) {
          this.zone = z;
          this.checkpoint = { ...z.spawn };
        }
        break;
      }
    }
  }
}
