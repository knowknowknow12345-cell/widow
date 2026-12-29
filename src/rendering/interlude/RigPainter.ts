import type { BoneName } from '../../animation/Bone';
import type { CharacterRig } from '../../animation/CharacterRig';
import { Transform2D } from '../../math/Transform2D';
import type { ActorFrame } from './TempActors';

/** A scene character cut from one full figure: its atlas, the crops in it (in z order) and the posed rig. */
export interface PaintedRig {
  texture: CanvasImageSource;
  tiles: readonly { atlas: number[] }[];
  /** Game px per source px. */
  scale: number;
  height: number;
  rig: CharacterRig;
  facing: 1 | -1;
  mouth: BoneName;
}

/** Native crops retain their source phase. One common feet transform mirrors the full skeleton. */
export function paintRig(g: CanvasRenderingContext2D, a: PaintedRig, x: number, y: number): ActorFrame {
  const { rig, facing, scale } = a;
  const ox = Math.round(x), oy = Math.round(y);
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
    const [sx, sy, w, h] = a.tiles[part.def.z].atlas;
    let m = part.transform();
    let ancestor = part.bone;
    while (ancestor.parent && ancestor !== head) ancestor = ancestor.parent;
    if (ancestor === head) m = correction.multiply(m);
    g.save();
    g.transform(m.a, m.b, m.c, m.d, m.e, m.f);
    g.drawImage(a.texture, sx, sy, w, h, 0, 0, w * scale, h * scale);
    g.restore();
  }
  g.restore();
  const world = (p: { x: number; y: number }) => ({ x: ox + facing * p.x, y: oy + p.y });
  const near = rig.bone('HandNear'), far = rig.bone('HandFar');
  return {
    nearHand: world(near.pointAt(near.length)),
    farHand: world(far.pointAt(far.length)),
    mouth: world(correction.multiply(rig.bone(a.mouth).world).apply(0, 0)),
    headTop: world(correction.multiply(head.world).multiply(head.restWorld.invert()).apply(0, -a.height)),
  };
}
