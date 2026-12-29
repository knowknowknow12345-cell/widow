import config from '../../assets/characters/informant/rig/rig_config.json';
import cuts from '../../assets/characters/informant/rig/parts.json';
import motion from '../../assets/characters/informant/animations/animations.json';
import springs from '../../assets/characters/informant/animations/physics.json';
import type { BoneName } from './Bone';
import { CharacterRig, type RigData } from './CharacterRig';
import { clipFromJson, samplePose, type Clip, type ClipJson } from './Clips';
import { angleMix, mix, sine, smooth } from './HanSoyul';
import { PointTracker, SpringChain } from './SpringPhysics';

/**
 * 정보상, a scene character: rig, clips and springs all come from assets/characters/informant.
 * The bandaged arm (near) does everything; the watch hand (far) stays in its pocket.
 */
export const INFORMANT = config;
export const INFORMANT_TILES = cuts.parts;
export type InformantClip = keyof typeof motion.clips;
export type Seat = keyof typeof motion.seats;
export const INFORMANT_CLIPS = Object.fromEntries(
  Object.entries(motion.clips).map(([name, src]) => [name, clipFromJson(name, src as unknown as ClipJson)]),
) as Record<InformantClip, Clip>;

const D = Math.PI / 180;
const ref = config.reference;
export const INFORMANT_SCALE = config.height / (ref.feet[1] - ref.crown);
const point = (x: number, y: number) => ({ x: (x - ref.feet[0]) * INFORMANT_SCALE, y: (y - ref.feet[1]) * INFORMANT_SCALE });
type Joint = [BoneName, BoneName | null, number, number, number?, number?];
const JOINTS = config.joints as Joint[];
export const INFORMANT_RIG: RigData = {
  version: 1,
  height: config.height,
  headTop: -config.height,
  headHeight: (ref.chin - ref.crown) * INFORMANT_SCALE,
  chinY: point(0, ref.chin).y,
  bones: JOINTS.map(([name, parent, x, y, tx = x, ty = y]) => ({
    name, parent, ...point(x, y), angle: Math.atan2(ty - y, tx - x) / D, length: Math.hypot(tx - x, ty - y) * INFORMANT_SCALE,
  })),
  parts: cuts.parts.map(({ name, bone, z, source }) => ({ name, bone, z, image: name, ...point(source[0], source[1]) })),
};
const PELVIS_Y = INFORMANT_RIG.bones.find((b) => b.name === 'Pelvis')!.y;

export interface InformantInput {
  clip: InformantClip;
  x: number;
  y: number;
  facing: 1 | -1;
  speed?: number;
  /** Seated: what on, and how high it is (px). */
  seat?: { on: Seat; height: number } | null;
}

/** Where the hand is at clip time u: [t, x, y] keys, rig px. */
function handAt(keys: number[][], u: number): { x: number; y: number } {
  const i = Math.max(1, keys.findIndex((k) => k[0] >= u)), a = keys[i - 1], b = keys[i];
  const k = smooth(Math.min(1, Math.max(0, (u - a[0]) / (b[0] - a[0]))));
  return { x: mix(a[1], b[1], k), y: mix(a[2], b[2], k) };
}

export class Informant {
  readonly rig = new CharacterRig(INFORMANT_RIG, JOINTS.map((j) => j[0]));
  /** Coat, strap, tie and hair ends, each pulled by the joint it hangs from. */
  readonly chains = ([['coat', 'Pelvis'], ['strap', 'Pelvis'], ['chest', 'Torso'], ['hair', 'Head']] as const)
    .map(([id, at]) => ({ id, at, chain: new SpringChain(springs[id], false), anchor: new PointTracker() }));
  facing: 1 | -1 = 1;
  private heading: 1 | -1 = 1;
  private last = '';
  private phase = 0;
  private breath = 0;
  private blend = 1;
  private from = new Map<BoneName, number>();
  private fromY = 0;
  private fromSeat = false;
  private turnTime = 0;
  private acc = 0;
  private turned = false;
  private readonly soles = (['Near', 'Far'] as const).map((side) => {
    const foot = this.rig.bone(`Foot${side}`), inv = foot.restWorld.invert();
    return { foot, points: ref[`sole${side}`].map(([x, y]) => { const p = point(x, y); return inv.apply(p.x, p.y); }) };
  });

  lowestFoot(): number {
    return Math.max(...this.soles.flatMap(({ foot, points }) => points.map((p) => foot.world.apply(p.x, p.y).y)));
  }

  update(frameTime: number, input: InformantInput): void {
    const dt = Math.min(0.1, Math.max(0, frameTime));
    const r = this.rig, first = this.last === '';
    if (dt === 0 && !first) return;
    if (first) this.heading = this.facing = input.facing;
    const turn = INFORMANT_CLIPS.turn.duration;
    if (input.facing !== this.heading) { this.heading = input.facing; this.turnTime = turn; }
    // the whole figure is mirrored once, in the middle of the turn
    if (this.facing !== this.heading && this.turnTime <= turn / 2) { this.facing = this.heading; this.turned = true; }
    const seat = input.seat ?? null;
    const name: InformantClip = this.turnTime > 0 && !seat ? 'turn' : input.clip;
    this.turnTime = Math.max(0, this.turnTime - dt);
    const clip = INFORMANT_CLIPS[name], key = `${name}/${seat?.on ?? ''}`;
    if (key !== this.last) {
      for (const b of r.bones.values()) this.from.set(b.name, b.angle);
      // the springs come on top again: never bake them into the next clip
      for (const { chain } of this.chains) chain.params.joints.forEach((j, i) => { const n = j.bone as BoneName; this.from.set(n, this.from.get(n)! - chain.theta[i]); });
      this.fromY = r.rootOffsetY;
      this.fromSeat = this.last !== '' && !this.last.endsWith('/');
      this.blend = first ? 1 : 0;
      this.phase = 0;
      this.last = key;
    }
    const rate = name === 'walk' ? Math.min(2.2, Math.max(0.4, (input.speed ?? motion.walkSpeed) / motion.walkSpeed)) : 1;
    this.phase += (dt * rate) / clip.duration;
    this.phase = clip.loop ? this.phase % 1 : Math.min(1, this.phase);
    this.breath = (this.breath + dt / motion.breath.seconds) % 1;
    this.blend = Math.min(1, this.blend + dt / motion.blendTime);

    // ---- the pose
    const u = this.phase, pose = { ...samplePose(clip, u) } as Partial<Record<BoneName, number>>;
    if (seat) for (const [b, a] of Object.entries(motion.seats[seat.on])) pose[b as BoneName] = (pose[b as BoneName] ?? 0) + a;
    r.resetPose();
    for (const b of r.bones.values()) b.angle = (pose[b.name] ?? 0) * D;
    for (const p of r.parts) p.zOverride = clip.order?.[p.name] ?? (seat ? (motion.seatedOrder as Record<string, number>)[p.name] : undefined) ?? null;
    // the chest rises with the breath; standing at rest, his weight drifts from leg to leg with both soles planted
    const breathe = name === 'walk' ? 0 : 0.5 - 0.5 * Math.cos(2 * Math.PI * this.breath);
    r.bone('Torso').offsetX = motion.breath.lift * breathe; // along the spine: up
    if (!seat && (name === 'idle' || name === 'talk')) {
      const s = motion.breath.shift * sine(this.breath);
      r.rootOffsetX = s;
      for (const side of ['Near', 'Far'] as const) {
        const a = Math.atan2(s, r.bone(`Thigh${side}`).length + r.bone(`Shin${side}`).length);
        r.bone(`Thigh${side}`).angle += a;
        r.bone(`Foot${side}`).angle -= a;
      }
    }
    if (seat) r.rootOffsetY = -PELVIS_Y - seat.height;
    r.update();
    const hand = (motion.hands as Record<string, number[][]>)[seat?.on === 'chair' ? (name === 'sitTalk' ? 'lapTalk' : 'lap') : name];
    if (hand) r.solveTwoBoneIK('UpperArmNear', 'ForearmNear', handAt(hand, u), -1);
    if (!seat) { r.rootOffsetY -= this.lowestFoot(); if (hand) { r.update(); r.solveTwoBoneIK('UpperArmNear', 'ForearmNear', handAt(hand, u), -1); } }
    if (this.blend < 1) {
      const k = smooth(this.blend);
      for (const b of r.bones.values()) b.angle = angleMix(this.from.get(b.name)!, b.angle, k);
      r.rootOffsetY = mix(this.fromY, r.rootOffsetY, k);
      if (!seat && !this.fromSeat) { r.update(); r.rootOffsetY -= this.lowestFoot(); }
    }
    r.update();
    this.swing(dt, input);
  }

  private swing(dt: number, input: InformantInput): void {
    const r = this.rig, h = springs.fixedStep;
    this.acc = Math.min(this.acc + dt, h * springs.maxSteps);
    const steps = Math.floor(this.acc / h);
    if (steps > 0) {
      const span = steps * h;
      this.acc -= span;
      for (const c of this.chains) {
        const b = r.bone(c.at);
        if (c.anchor.sample(input.x + b.worldX * this.facing, input.y + b.worldY, span, span, springs.teleportDistance)) c.chain.reset();
        for (let i = 0; i < steps; i++) c.chain.step(r, h, c.anchor, this.facing, false, this.turned && i === 0);
      }
      this.turned = false;
    }
    for (const c of this.chains) c.chain.apply(r);
    r.update();
  }
}
