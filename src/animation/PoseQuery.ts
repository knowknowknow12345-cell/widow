import { CharacterRig } from './CharacterRig';
import { CLIPS, samplePose } from './Clips';
import type { SocketName } from '../thread/ThreadTypes';

const D = Math.PI / 180;
const rig = new CharacterRig();
const cache = new Map<string, { x: number; y: number }>();

/**
 * Rig-space socket position of a clip pose (whole body, no blending or secondary motion).
 * Used by the game logic to spawn projectiles from the hand at the attack's hit pose
 * (`Clip.impact`), without depending on the renderer's live animation state.
 * Pure data: the same rig.json / animations.json the renderer uses.
 */
export function clipSocket(clipName: string, t: number, socket: SocketName = 'handR'): { x: number; y: number } {
  const key = `${clipName}|${t.toFixed(4)}|${socket}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const c = CLIPS[clipName];
  rig.resetPose();
  if (c) {
    const pose = samplePose(c, t);
    if (socket === 'handR' && pose.handX !== undefined && pose.handY !== undefined) { // the arm is put there by IK
      const at = { x: pose.handX, y: pose.handY };
      cache.set(key, at);
      return at;
    }
    for (const [n, v] of Object.entries(pose)) {
      if (n === 'rootX') rig.rootOffsetX = v as number;
      else if (n === 'rootY') rig.rootOffsetY = v as number;
      else if (n === 'body') rig.bodyRotation = (v as number) * D;
      else if (rig.bones.has(n as never)) rig.bone(n as never).angle = (v as number) * D;
    }
  }
  rig.update();
  const p = rig.socket(socket);
  const out = { x: p.x, y: p.y };
  cache.set(key, out);
  return out;
}

/** Drop cached sockets (the pose editor changed a clip). */
export function clearPoseCache(): void { cache.clear(); }
