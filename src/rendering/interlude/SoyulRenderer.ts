import { HanSoyul, HAN_SOYUL, SOYUL_SCALE, SOYUL_TILES, type SoyulClip } from '../../animation/HanSoyul';
import type { InterludeActor } from '../../story/Interlude01Director';
import { paintRig } from './RigPainter';
import type { ActorFrame } from './TempActors';

let texture: HTMLImageElement | undefined;
let loading: Promise<void> | undefined;
export function preloadSoyul(): Promise<void> {
  if (!loading) {
    texture = new Image();
    texture.src = new URL('../../../assets/characters/han_soyul/rig/parts.png', import.meta.url).href;
    loading = texture.decode();
  }
  return loading;
}

export function soyulClip(pose: InterludeActor['pose'], talking: boolean): SoyulClip {
  switch (pose) {
    case 'walk':
    case 'receive':
    case 'read':
    case 'displeased':
    case 'sigh':
      return pose;
    case 'flustered':
      return 'surprise';
    default:
      return talking ? 'talk' : 'idle';
  }
}

export class SoyulRenderer {
  readonly actor = new HanSoyul();

  paint(g: CanvasRenderingContext2D, x: number, y: number): ActorFrame {
    if (!texture?.naturalWidth) throw new Error('Han Soyul atlas has not loaded');
    const { rig, facing } = this.actor;
    return paintRig(g, { texture, tiles: SOYUL_TILES, scale: SOYUL_SCALE, height: HAN_SOYUL.height, rig, facing, mouth: 'Mouth' }, x, y);
  }

  draw(
    g: CanvasRenderingContext2D,
    a: InterludeActor,
    floor: number,
    dt: number,
    talking: boolean,
    file: boolean,
  ) {
    this.actor.update(dt, {
      clip: soyulClip(a.pose, talking),
      talking,
      file,
      facing: a.facing,
      x: a.x,
      y: floor,
      speed: a.pose === 'walk' ? a.speed : 0,
    });
    return this.paint(g, a.x, floor);
  }
}
