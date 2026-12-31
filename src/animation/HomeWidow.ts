import people from '../../assets/characters/interlude02/people.json';
import type { BoneName } from './Bone';
import { PastWidowPose } from './PastWidowPose';

/** One pose of the dream at home (scripts/build_interlude02_people.py, clips_home): degrees, px from the feet, y down. */
export interface HomePose {
  hip: number[]; lean: number; head: number; sway: number; up: number; face: string;
  /** Hands from the shoulders, ankles from the floor under her: near, far. */
  near: number[]; far: number[]; feet: number[][];
  /** Elbows up instead of down; knees forward instead of back. */
  elbow: boolean[]; knees: boolean[];
  /** The far arm lies over the body. */
  front: boolean;
  /** Direction of the screwdriver in the far hand (rad), when she holds it. */
  driver: number | null;
}
interface Clip { frames: number[]; ticks: number[]; loop: boolean }
export const HOME = people.home as unknown as { clips: Record<string, Clip>; poses: HomePose[] };

const D = Math.PI / 180;
/** Her hip joints on the rig (middle of both), and how high an ankle is over its sole. */
const HIP = { x: 1, y: -42 }, ANKLE = 9;
/** Share of a new pose taken over in 1/60 s: a pose is reached in about 0.15 s, and nothing jumps. */
const EASE = 0.3;

const shut = new Set(['shut', 'laugh', 'smile', 'down', 'smileTalk', 'shutTalk']);
const speaks = new Set(['laugh', 'talk', 'smileTalk', 'shutTalk', 'brightTalk', 'downTalk']);

/**
 * Widow at home in the dream (INTERLUDE 02): the rig of the past Widow on the poses of the scene. Hands and feet go to
 * their places by IK, hair and cardigan by their springs. She does not breathe: in the dream a body moves only when it
 * speaks or acts (user request).
 */
export class HomeWidow {
  readonly body = new PastWidowPose();
  /** Screwdriver in the far hand (rad). */
  driver: number | null = null;
  private at: number[] | null = null;

  constructor() { this.body.still(); this.body.physics.params.bust.enabled = false; }

  update(dt: number, q: HomePose, x: number, y: number, facing: 1 | -1): void {
    const goal = [...q.hip, q.lean, q.head, q.up, ...q.near, ...q.far, ...q.feet[0], ...q.feet[1]];
    const k = this.at ? 1 - (1 - EASE) ** (dt * 60) : 1;
    this.at = this.at ? this.at.map((v, i) => v + (goal[i] - v) * k) : goal;
    const [hx, hy, lean, head, up, nx, ny, fx, fy, nfx, nfy, ffx, ffy] = this.at;
    const { rig } = this.body, L = lean * D, S = Math.sin(L), C = Math.cos(L);
    rig.resetPose();
    rig.bone('Pelvis').angle = L;
    // the head keeps about half of her lean: she looks where she works
    rig.bone('Head').angle = (head - lean * 0.45) * D;
    rig.bone('PonytailRoot').angle = -(head + lean * 0.55) * 0.75 * D;
    for (const n of ['JacketTailNear', 'JacketTailFar'] as const) rig.bone(n).angle = -L * 0.5;
    // hips to their place: standing she is a little shorter in the leg than the pose says
    const hipY = hy + Math.max(0, -hy - 34) * 0.1 - up * 0.5;
    rig.update();
    const mid = (a: BoneName, b: BoneName) => ({ x: (rig.bone(a).worldX + rig.bone(b).worldX) / 2, y: (rig.bone(a).worldY + rig.bone(b).worldY) / 2 });
    const m = mid('ThighNear', 'ThighFar');
    rig.rootOffsetX = hx + HIP.x - m.x;
    rig.rootOffsetY = hipY - m.y;
    rig.update();
    for (const [side, ax, ay, bend] of [['Near', nfx, nfy, q.knees[0]], ['Far', ffx, ffy, q.knees[1]]] as const) {
      rig.solveTwoBoneIK(`Thigh${side}`, `Shin${side}`, { x: ax, y: ay + 4 - ANKLE }, hy < -30 || bend === ax > rig.bone(`Thigh${side}`).worldX ? 1 : -1, 1, false);
      const f = rig.bone(`Foot${side}`);
      f.angle -= f.worldRotation;
      rig.update();
    }
    // the places of the hands are counted from the shoulders of the pose, not from her wider ones: what they touch stays touched
    for (const [side, sx, sy, dx, dy, high] of [['Near', -6, 21, nx, ny, q.elbow[0]], ['Far', 6, 20, fx, fy, q.elbow[1]]] as const) {
      const n = Math.hypot(dx, dy) || 1, to = { x: hx + C * sx + S * sy + dx + dx / n * 3, y: hy + S * sx - C * (sy + up) + dy + dy / n * 3 };
      const s = rig.bone(`UpperArm${side}`), ahead = to.x > s.worldX;
      rig.solveTwoBoneIK(`UpperArm${side}`, `Forearm${side}`, to, high === ahead ? 1 : -1);
    }
    for (const n of ['upper_arm_far', 'forearm_far', 'hand_far']) { const p = rig.part(n)!; p.zOverride = q.front ? 92 + p.def.z / 100 : null; }
    for (const n of ['upper_arm_near', 'forearm_near', 'hand_near']) { const p = rig.part(n)!; p.zOverride = ny < -12 ? 132 + p.def.z / 100 : null; } // thrown up: beside the head, not behind it
    if (hy > -30) this.body.layOverThigh();
    this.body.face(shut.has(q.face) ? 'shut' : 'open', speaks.has(q.face) ? 'mouth_open' : q.face === 'smile' || q.face === 'bright' ? 'mouth_grin' : q.face === 'down' ? 'mouth_idle' : 'mouth_smile');
    this.body.swing(dt, x, y, facing);
    this.driver = q.driver;
  }
}
