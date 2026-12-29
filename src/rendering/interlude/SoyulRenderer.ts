import { Transform2D } from '../../math/Transform2D';
import { HanSoyul, HAN_SOYUL, SOYUL_SCALE, SOYUL_TILES, type SoyulClip } from '../../animation/HanSoyul';
import type { InterludeActor } from '../../story/Interlude01Director';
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

  /** Native crops retain their source phase. One common feet transform mirrors the full skeleton. */
  paint(g: CanvasRenderingContext2D, x: number, y: number): ActorFrame {
    if (!texture?.naturalWidth) throw new Error('Han Soyul atlas has not loaded');
    const { rig, facing } = this.actor;
    const ox = Math.round(x),
      oy = Math.round(y);
    g.save();
    g.imageSmoothingEnabled = false;
    g.translate(ox, oy);
    g.scale(facing, 1);
    // Quantize the head as one group. Independently rounding the eyes, fringe and
    // face would open seams and make the tiny eyes shimmer on a breathing pose.
    const head = rig.bone('Head');
    const delta = head.worldRotation - head.restWorld.rotation();
    const step = Math.PI / 72;
    const hx = head.restWorld.e + Math.round(head.worldX - head.restWorld.e);
    const hy = head.restWorld.f + Math.round(head.worldY - head.restWorld.f);
    const correction = Transform2D.fromTRS(hx, hy, Math.round(delta / step) * step - delta).multiply(
      Transform2D.fromTRS(-head.worldX, -head.worldY, 0),
    );
    for (const part of rig.partsInDrawOrder()) {
      const [sx, sy, w, h] = SOYUL_TILES[part.def.z].atlas;
      let m = part.transform();
      let ancestor = part.bone;
      while (ancestor.parent && ancestor !== head) ancestor = ancestor.parent;
      if (ancestor === head) m = correction.multiply(m);
      g.save();
      g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      g.drawImage(texture, sx, sy, w, h, 0, 0, w * SOYUL_SCALE, h * SOYUL_SCALE);
      g.restore();
    }
    g.restore();
    const world = (p: { x: number; y: number }) => ({ x: ox + facing * p.x, y: oy + p.y });
    const near = rig.bone('HandNear'),
      far = rig.bone('HandFar');
    return {
      nearHand: world(near.pointAt(near.length)),
      farHand: world(far.pointAt(far.length)),
      mouth: world(correction.multiply(rig.bone('Mouth').world).apply(0, 0)),
      headTop: world(
        correction.multiply(head.world).multiply(head.restWorld.invert()).apply(0, -HAN_SOYUL.height),
      ),
    };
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
