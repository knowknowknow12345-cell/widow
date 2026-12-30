import { INFORMANT, INFORMANT_SCALE, INFORMANT_TILES, Informant, type InformantClip } from '../../animation/Informant';
import type { InterludeActor } from '../../story/Interlude01Director';
import { blank, loadArt, usable } from '../ArtLoader';
import { paintRig } from './RigPainter';
import { SEAT_H, type ActorFrame } from './TempActors';

let texture: HTMLImageElement | undefined;
let loading: Promise<void> | undefined;
export function preloadInformant(): Promise<void> {
  if (!loading) {
    texture = new Image();
    loading = loadArt(texture, new URL('../../../assets/characters/informant/rig/parts.png', import.meta.url).href).then(() => undefined);
  }
  return loading;
}

const SEATED = new Set<InterludeActor['pose']>(['sit', 'laugh', 'drink', 'setGlass', 'handEnvelope', 'fingerPrice', 'leaf', 'gaze']);

/** The director's pose → his clip, and whether he sits. */
export function informantClip(pose: InterludeActor['pose'], talking: boolean): { clip: InformantClip; seated: boolean } {
  const seated = SEATED.has(pose);
  if (seated) return { clip: talking && (pose === 'sit' || pose === 'gaze') ? 'sitTalk' : (pose as InformantClip), seated };
  if (pose === 'walk' || pose === 'startle') return { clip: pose, seated };
  return { clip: talking ? 'talk' : 'idle', seated };
}

/** 정보상 in a scene (bar, hospital room). The booth of the bar unless the actor names another seat height: then a chair. */
export class InformantRenderer {
  readonly actor = new Informant();

  paint(g: CanvasRenderingContext2D, x: number, y: number): ActorFrame {
    const { rig, facing } = this.actor;
    return paintRig(g, { texture: usable(texture) ? texture : blank(), tiles: INFORMANT_TILES, scale: INFORMANT_SCALE, height: INFORMANT.height, rig, facing, mouth: 'Head' }, x, y);
  }

  draw(g: CanvasRenderingContext2D, a: InterludeActor, floor: number, dt: number, talking: boolean): ActorFrame {
    const { clip, seated } = informantClip(a.pose, talking);
    this.actor.update(dt, {
      clip, x: a.x, y: floor, facing: a.facing, speed: a.pose === 'walk' ? a.speed : 0,
      seat: seated ? { on: a.seatH === undefined ? 'bench' : 'chair', height: a.seatH ?? SEAT_H } : null,
    });
    // the hem of the long coat (and, on the low bench, his shoes) never reach below the floor
    g.save();
    g.beginPath();
    g.rect(a.x - 100, floor - 160, 200, 160);
    g.clip();
    const frame = this.paint(g, a.x, floor);
    g.restore();
    return frame;
  }
}
