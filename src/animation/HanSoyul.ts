import config from '../../assets/characters/han_soyul/rig/rig_config.json';
import cuts from '../../assets/characters/han_soyul/rig/parts.json';
import motion from '../../assets/characters/han_soyul/animations/animations.json';
import springs from '../../assets/characters/han_soyul/animations/physics.json';
import { CharacterRig, type RigData } from './CharacterRig';
import { clipFromJson, samplePose, type Clip, type ClipJson } from './Clips';
import { CharacterPhysics } from './SpringPhysics';
import type { BoneName } from './Bone';

export const HAN_SOYUL = config;
export const SOYUL_TILES = cuts.parts;
export type SoyulClip = keyof typeof motion.clips;
export const SOYUL_CLIPS = Object.fromEntries(
  Object.entries(motion.clips).map(([name, src]) => [name, clipFromJson(name, src as unknown as ClipJson)]),
) as Record<SoyulClip, Clip>;

const D = Math.PI / 180;
const ref = config.reference;
export const SOYUL_SCALE = config.height / (ref.feet[1] - ref.crown);
const point = (x: number, y: number) => ({
  x: (x - ref.feet[0]) * SOYUL_SCALE,
  y: (y - ref.feet[1]) * SOYUL_SCALE,
});
type Joint = [string, string | null, number, number, number?, number?];
export const SOYUL_RIG: RigData = {
  version: 1,
  height: config.height,
  headTop: -config.height,
  headHeight: (ref.chin - ref.crown) * SOYUL_SCALE,
  chinY: point(0, ref.chin).y,
  bones: (config.joints as Joint[]).map(([name, parent, x, y, tx = x, ty = y]) => ({
    name,
    parent,
    ...point(x, y),
    angle: Math.atan2(ty - y, tx - x) / D,
    length: Math.hypot(tx - x, ty - y) * SOYUL_SCALE,
  })),
  parts: cuts.parts.map(({ name, bone, z, source }) => ({
    name,
    bone,
    z,
    image: name,
    ...point(source[0], source[1]),
  })),
};

export interface SoyulInput {
  clip: SoyulClip;
  x: number;
  y: number;
  facing: 1 | -1;
  speed?: number;
  talking?: boolean;
  file?: boolean;
}
export const smooth = (x: number) => x * x * (3 - 2 * x);
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const angleMix = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
export const sine = (u: number) => Math.sin(2 * Math.PI * u);

/** Scene actor only. No player, actions, weapons, collision or story mutations. */
export class HanSoyul {
  readonly rig = new CharacterRig(SOYUL_RIG);
  readonly physics = new CharacterPhysics(springs);
  facing: 1 | -1 = 1;
  private last: SoyulClip | null = null;
  private phase = 0;
  private elapsed = 0;
  private blend = 1;
  private from = new Map<BoneName, number>();
  private fromY = 0;
  private accessories = { angle: 0, speed: 0, velocity: 0 };
  private turnTime = 0;
  private heading: 1 | -1 = 1;
  private readonly soles = (['Near', 'Far'] as const).map((side) => {
    const foot = this.rig.bone(`Foot${side}`);
    const inv = foot.restWorld.invert();
    return {
      foot,
      points: ref[`sole${side}`].map(([x, y]) => {
        const p = point(x, y);
        return inv.apply(p.x, p.y);
      }),
    };
  });

  /** The heel and toe are sampled from the supplied shoe, not a box around the leg. */
  lowestFoot(): number {
    return Math.max(...this.soles.flatMap(({ foot, points }) => points.map((p) => foot.world.apply(p.x, p.y).y)));
  }

  /** The run's legs are placed by IK. The walk is plain keys (Widow's walk, scripts/author_han_soyul_walk.py). */
  private stride(u: number, speed: number) {
    const r = this.rig;
    const s = motion.stride.run;
    const duration = SOYUL_CLIPS.run.duration;
    const step = Math.min(14, (speed * duration * s.stance) / 2);
    r.rootOffsetY = s.squat - s.rise * (0.5 - 0.5 * Math.cos(4 * Math.PI * (u - 0.12)));
    r.update();
    for (const i of [0, 1]) {
      const side = i === 0 ? 'Near' : 'Far';
      const { foot, points } = this.soles[i];
      const thigh = r.bone(`Thigh${side}`);
      const phase = (u + i * 0.5) % 1;
      const ground = phase < s.stance;
      const t = ground ? phase / s.stance : (phase - s.stance) / (1 - s.stance);
      const lift = ground ? 0 : s.lift * Math.sin(t * Math.PI) ** 1.35;
      const dx = ground ? mix(step, -step, t) : mix(-step, step, smooth(t));
      const pitch = ground
        ? s.heel * Math.max(0, 1 - 5 * t) + s.toe * Math.max(0, 5 * t - 4)
        : mix(s.toe, s.heel, smooth(t)) + s.swing * Math.sin(Math.PI * t);
      const a = foot.restWorld.rotation() + pitch * D;
      const sole = Math.max(...points.map((p) => Math.sin(a) * p.x + Math.cos(a) * p.y));
      const target = { x: thigh.worldX + dx, y: -sole - lift };
      r.solveTwoBoneIK(`Thigh${side}`, `Shin${side}`, target, 1, 1, false);
      foot.angle = a - foot.parent!.worldRotation - foot.restAngle;
      r.update();
    }
  }

  private hold(clip: keyof typeof motion.props) {
    const r = this.rig;
    const goals = motion.props[clip];
    for (const i of [0, 1]) {
      const side = i === 0 ? 'Near' : 'Far';
      const [x, y] = goals[i];
      r.solveTwoBoneIK(`UpperArm${side}`, `Forearm${side}`, { x, y }, -1);
    }
  }

  // Rotate an accessory around its individual pin, expressed in the bone's rest frame.
  private pin(name: string, angle: number) {
    const p = this.rig.part(name)!;
    const [x, y] = cuts.parts[p.def.z].pivot;
    const anchor = point(x, y);
    const v = p.bone.restWorld.invert().apply(anchor.x, anchor.y);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    p.rotation = angle;
    p.offsetX = v.x * (1 - c) + v.y * s;
    p.offsetY = v.y * (1 - c) - v.x * s;
  }

  private detail(dt: number, velocity: number, turn: boolean) {
    const a = this.accessories;
    if (dt > 0) {
      a.speed += Math.max(-1.7, Math.min(1.7, (velocity - a.velocity) * 0.012));
      if (turn) a.speed += 1.25;
      a.velocity = velocity;
      // Integrate in small substeps, also at low refresh rates.
      const steps = Math.ceil(dt * 120);
      const h = dt / steps;
      for (let i = 0; i < steps; i++) {
        a.speed +=
          (velocity * 0.014 + Math.abs(velocity) * 0.012 * sine(this.phase * 2) - 94 * a.angle - 13 * a.speed) * h;
        a.angle = Math.max(-0.14, Math.min(0.14, a.angle + a.speed * h));
      }
    }
    this.pin('tie', a.angle * 0.28);
    this.pin('police_id', a.angle);
  }

  update(frameTime: number, input: SoyulInput): void {
    const dt = Math.min(0.1, Math.max(0, frameTime));
    const r = this.rig;
    if (dt === 0 && this.last !== null) return;
    if (this.last === null) this.heading = this.facing = input.facing;
    if (input.facing !== this.heading) {
      this.heading = input.facing;
      this.turnTime = SOYUL_CLIPS.turn.duration;
    }
    const turned = this.facing !== this.heading && this.turnTime <= SOYUL_CLIPS.turn.duration * 0.5;
    if (turned) this.facing = this.heading;
    const name = this.turnTime > 0 ? 'turn' : input.clip;
    this.turnTime = Math.max(0, this.turnTime - dt);
    const speed = input.speed ?? (name === 'run' ? motion.runSpeed : name === 'walk' ? motion.walkSpeed : 0);
    const clip = SOYUL_CLIPS[name];
    const changed = name !== this.last;
    if (changed) {
      this.from.clear();
      for (const b of r.bones.values()) this.from.set(b.name, b.angle);
      // Reapply current spring displacements once, never bake them into the next clip.
      for (const chain of [this.physics.ponytail, this.physics.jacket]) {
        chain.params.joints.forEach((joint, i) => {
          const name = joint.bone as BoneName;
          this.from.set(name, this.from.get(name)! - chain.theta[i]);
        });
      }
      this.fromY = r.rootOffsetY;
      this.blend = this.last === null ? 1 : 0;
      this.phase = 0;
      this.last = name;
    }
    this.elapsed += dt;
    // The walk's rate follows the ground speed, so the feet do not slide.
    const rate = name === 'walk' ? Math.min(2.2, Math.max(0.4, speed / motion.walkSpeed)) : 1;
    this.phase += (dt * rate) / clip.duration;
    this.phase = clip.loop ? this.phase % 1 : Math.min(1, this.phase);
    this.blend = Math.min(1, this.blend + dt / motion.blendTime);
    const u = this.phase;
    const pose = samplePose(clip, u);
    r.resetPose();
    for (const b of r.bones.values()) b.angle = (pose[b.name] ?? 0) * D;
    r.update();
    if (name === 'run') this.stride(u, speed);
    if (name === 'receive' || name === 'read' || (name === 'surprise' && input.file)) this.hold(name);
    if (this.blend < 1) {
      const k = smooth(this.blend);
      for (const b of r.bones.values()) b.angle = angleMix(this.from.get(b.name)!, b.angle, k);
      r.rootOffsetY = mix(this.fromY, r.rootOffsetY, k);
    }
    const speaking = input.talking || name === 'talk';
    if (speaking) {
      const nod = sine(this.elapsed * 4.3);
      r.bone('Mouth').offsetY = 0.33 * (1 + nod);
      r.bone('Head').angle += nod * 0.012;
    }
    if (name === 'look' || name === 'read') r.bone('Eyes').offsetX = 0.46 * sine(u);
    if (name === 'surprise') r.bone('Eyebrows').offsetY = -0.86 * Math.sin(u * Math.PI);
    if (name === 'displeased') r.bone('Eyebrows').offsetY = 0.46;
    r.update();
    const ground = this.lowestFoot();
    const flying = name === 'run' && this.blend === 1 && u % 0.5 > motion.stride.run.stance;
    if (!flying || ground > 0) r.rootOffsetY -= ground;
    r.update();
    this.detail(dt, speed * this.facing, turned);
    this.physics.update(r, dt, {
      feetX: input.x,
      feetY: input.y,
      facing: this.facing,
      hang: false,
      grounded: !flying,
    });
  }
}
