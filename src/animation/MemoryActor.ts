import extras from '../../assets/characters/memories/extras/rig.json';
import motion from '../../assets/characters/memories/animations.json';
import { CharacterRig, type RigData } from './CharacterRig';
import { clipFromJson, samplePose, type Clip } from './Clips';
import type { BoneName } from './Bone';
import { PastWidowPose } from './PastWidowPose';

/** One figure of scripts/build_memory_people.py: joints, and its parts back to front (`atlas` in the sheet, `at` from the feet). */
export interface MemoryLook {
  height: number; view: string; stoop: number;
  joints: (string | number | null)[][];
  parts: { name: string; bone: string; atlas: number[]; at: number[] }[];
}
/** The past, one folder per person: another parts.png / rig.json there and the person looks different, no code. */
const PAST = import.meta.glob('../../assets/characters/memories/past/*/rig.json', { eager: true, import: 'default' }) as Record<string, Record<string, MemoryLook>>;
/** Look id → its figure and the sheet it is in. */
const HER = (view: string): { look: MemoryLook; sheet: string } => ({ look: { height: 96, view, stoop: 0, joints: [], parts: [] }, sheet: '' });
export const MEMORY_LOOKS: Readonly<Record<string, { look: MemoryLook; sheet: string }>> = Object.fromEntries([
  ...Object.entries(extras as unknown as Record<string, MemoryLook>).map(([id, look]) => [id, { look, sheet: 'extras' }]),
  ...Object.entries(PAST).flatMap(([path, looks]) => Object.entries(looks).map(([id, look]) => [id, { look, sheet: `past/${path.split('/').at(-2)}` }])),
  // she of then is no sheet: the playable rig in its look `past` (PastWidowPose)
  ['past_widow', HER('side')], ['past_widow_back', HER('back')], ['past_widow_range', HER('back')],
]);

export type MemoryClip = keyof typeof motion.clips;
interface Motion { duration: number; loop: boolean; stride?: number; seat?: number; spread?: number; hands?: (number | null)[][]; rod?: number[][] }
export const MEMORY_MOTIONS = motion.clips as unknown as Record<MemoryClip, Motion>;
const CLIPS = Object.fromEntries(Object.entries(motion.clips).map(([n, c]) => [n, clipFromJson(n, c as never)])) as Record<MemoryClip, Clip>;

const D = Math.PI / 180;
/** The clips are written for legs that stand straight down (local degrees); her own stance is apart, like in the picture. */
const STRAIGHT: Readonly<Record<string, number>> = { ThighNear: 180, ThighFar: 180, ShinNear: 0, ShinFar: 0, FootNear: -90, FootFar: -90 };
const STEPS = new Set(Object.entries(motion.clips).filter(([, c]) => JSON.stringify(c.keys).includes('Thigh')).map(([n]) => n));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => x * x * (3 - 2 * x);

function rigOf(l: MemoryLook): RigData {
  return {
    version: 1, height: l.height, headTop: -l.height, headHeight: 23, chinY: -l.height + 23,
    bones: l.joints.map(([name, parent, x, y, tx = x, ty = y]) => ({
      name: name as string, parent: parent as string | null, x: x as number, y: y as number,
      angle: Math.atan2((ty as number) - (y as number), (tx as number) - (x as number)) / D, length: Math.hypot((tx as number) - (x as number), (ty as number) - (y as number)),
    })),
    parts: l.parts.map((p, z) => ({ name: p.name, bone: p.bone, image: p.name, x: p.at[0], y: p.at[1], z })),
  };
}

export interface MemoryPose {
  clip: MemoryClip;
  /** 0..1 in the clip. */
  u: number;
  /** Height of the ground `dx` px in front of the feet against the ground under them (slopes, steps). */
  rise?(dx: number): number;
  /** Sitting: the seat is this far above the ground. */
  seat?: number;
  /** 0..1: the kick of a shot. */
  kick?: number;
  /** Seconds, for what hangs loose. */
  time: number;
  /** Where the feet are in the world and which way they face: what hangs loose follows the way. */
  x?: number;
  y?: number;
  facing?: 1 | -1;
}

/** A figure on its joints: clip, blend into the next one, hands to their places, feet on the ground. No world, no story, no DOM. */
export class MemoryActor {
  readonly look: MemoryLook;
  readonly sheet: string;
  readonly rig: CharacterRig;
  /** She of then: the playable rig in its past look. */
  readonly her: PastWidowPose | null;
  /** Ankle over the sole; how far the sole reaches. */
  private readonly ankle: number;
  /** Direction of the rod (rad), when the clip holds one. */
  rod: number | null = null;
  private last: MemoryClip | null = null;
  private from = new Map<BoneName, number>();
  private fromY = 0;
  private k = 1;

  constructor(readonly id: string) {
    const l = MEMORY_LOOKS[id];
    if (!l) throw new Error(`no figure ${id}`);
    this.look = l.look;
    this.sheet = l.sheet;
    this.her = id.startsWith('past_widow') ? new PastWidowPose(id.endsWith('_range') ? 'range' : l.look.view === 'back' ? 'back' : 'side') : null;
    this.ankle = this.her ? 9 : 5;
    this.rig = this.her?.rig ?? new CharacterRig(rigOf(l.look), ['Root', 'Pelvis', 'Spine', 'Neck', 'Head']);
  }

  update(dt: number, p: MemoryPose): void {
    const r = this.rig, m = MEMORY_MOTIONS[p.clip], u = m.loop ? p.u - Math.floor(p.u) : Math.min(1, p.u);
    if (this.last !== p.clip) {
      this.k = this.last === null ? 1 : 0;
      for (const b of r.bones.values()) this.from.set(b.name, this.her && PastWidowPose.loose(b.name) ? 0 : b.angle);
      this.fromY = r.rootOffsetY;
      this.last = p.clip;
    }
    this.k = Math.min(1, this.k + dt / motion.blend);
    const pose = samplePose(CLIPS[p.clip], u) as Record<string, number>, kick = p.kick ?? 0;
    r.resetPose();
    for (const b of r.bones.values()) b.angle = (pose[b.name] ?? 0) * D;
    if (this.her && STEPS.has(p.clip)) for (const n in STRAIGHT) { const b = r.bone(n as BoneName); b.angle += STRAIGHT[n] * D - b.restAngle; }
    // backs that have carried a long life
    r.bone('Spine').angle += (this.look.stoop - kick * 5) * D;
    r.bone('Head').angle -= (this.look.stoop * 0.75 + kick * 3) * D;
    r.rootOffsetY = pose.rootY ?? 0;
    if (this.her) this.expression(p.clip, u, p.time);
    else if (r.bones.has('PonytailRoot')) {
      r.bone('PonytailRoot').angle = -(r.bone('Spine').angle + r.bone('Head').angle) * 0.8 + Math.sin(p.time * 1.7) * 0.05;
      r.bone('PonytailMiddle').angle = Math.sin(p.time * 1.7 - 0.9) * 0.07;
    }
    r.update();
    this.hands(m, u, kick);
    if (this.k < 1) {
      const k = smooth(this.k);
      for (const b of r.bones.values()) { const a = this.from.get(b.name)!; b.angle = a + Math.atan2(Math.sin(b.angle - a), Math.cos(b.angle - a)) * k; }
      r.rootOffsetY = mix(this.fromY, r.rootOffsetY, k);
      r.update();
    }
    if (m.seat && p.seat !== undefined) this.sit(p); else this.stand(p);
    this.her?.swing(dt, p.x ?? 0, p.y ?? 0, p.facing ?? 1);
    this.rod = m.rod ? (at(m.rod, u, 1) as number) * D : null;
  }

  /** Her small face: she blinks, and laughs with her eyes shut. The lines have their own illustration. */
  private expression(clip: MemoryClip, u: number, time: number): void {
    const laughs = clip === 'laugh' || clip === 'sitLaugh', wink = (time * 0.37) % 1 < 0.045;
    this.her!.face(laughs || wink ? 'shut' : 'open', laughs ? (u < 0.5 ? 'mouth_open' : 'mouth_grin') : 'mouth_smile');
    const r = this.rig, lean = r.bone('Spine').angle;
    r.bone('PonytailRoot').angle = -(lean + r.bone('Head').angle) * 0.7; // hangs down, whichever way she bends
    for (const n of ['JacketTailNear', 'JacketTailFar'] as const) r.bone(n).angle -= lean * 0.6;
  }

  private hands(m: Motion, u: number, kick: number): void {
    const r = this.rig, n = r.bone('Neck');
    if (this.her) for (const q of r.parts) q.zOverride = null;
    if (!m.hands) return;
    for (const [i, side, s] of [[1, 'Near', 1], [3, 'Far', m.spread || this.her ? -1 : 1]] as const) {
      const x = at(m.hands, u, i), y = at(m.hands, u, i + 1);
      if (x === null || y === null) continue;
      // from behind, what she holds in front of her is on the far side of her body
      if (this.her && this.look.view === 'back') for (const q of r.parts) if (q.bone.name === `UpperArm${side}` || q.bone.name === `Forearm${side}` || q.bone.name === `Hand${side}`) q.zOverride = 60 + q.def.z / 100;
      r.solveTwoBoneIK(`UpperArm${side}`, `Forearm${side}`, { x: n.worldX + x - kick * 2, y: n.worldY + y - kick * 4 }, s);
    }
  }

  /** Lowest point of a foot (a flat sole of 12 px). */
  private sole(side: 'Near' | 'Far'): { x: number; y: number } {
    const f = this.rig.bone(`Foot${side}`).world, a = f.apply(-3, this.ankle), b = f.apply(8, this.ankle);
    return a.y > b.y ? a : b;
  }

  /** The lower foot carries the body; on a slope each foot finds its own ground. */
  private stand(p: MemoryPose): void {
    const r = this.rig;
    const low = Math.max(this.sole('Near').y, this.sole('Far').y);
    r.rootOffsetY -= low;
    r.update();
    if (this.her && !MEMORY_MOTIONS[p.clip].stride) this.plant();
    if (!p.rise) return;
    const feet = (['Near', 'Far'] as const).map((side) => { const f = r.bone(`Foot${side}`); return { side, f, x: f.worldX, y: f.worldY, d: p.rise!(f.worldX + 2) }; });
    const drop = Math.max(...feet.map((q) => q.d)); // the lower ground decides how far the hips go down: no leg is stretched
    if (Math.abs(feet[0].d) < 0.5 && Math.abs(feet[1].d) < 0.5) return;
    r.rootOffsetY += drop;
    r.update();
    for (const q of feet) {
      const keep = q.f.worldRotation;
      r.solveTwoBoneIK(`Thigh${q.side}`, `Shin${q.side}`, { x: q.x, y: q.y + q.d }, 1, 1, false);
      q.f.angle += keep - q.f.worldRotation;
      r.update();
    }
  }

  /** Her legs differ a little in length on the picture: standing, both soles are on the floor. */
  private plant(): void {
    const r = this.rig;
    for (const side of ['Near', 'Far'] as const) {
      const f = r.bone(`Foot${side}`), gap = -this.sole(side).y;
      if (gap < 0.5 || gap > 7) continue;
      r.solveTwoBoneIK(`Thigh${side}`, `Shin${side}`, { x: f.worldX, y: -this.ankle }, 1, 1, false);
      f.angle -= f.worldRotation;
      r.update();
    }
  }

  private sit(p: MemoryPose): void {
    const r = this.rig;
    r.rootOffsetY += -(p.seat! + 4) - r.bone('ThighNear').worldY; // hips on the seat
    r.update();
    for (const side of ['Near', 'Far'] as const) {
      const f = r.bone(`Foot${side}`), x = r.bone(`Thigh${side}`).worldX + (side === 'Near' ? 19 : 23) - (this.her ? Math.max(0, p.seat! - 20) * 0.8 : 0);
      r.solveTwoBoneIK(`Thigh${side}`, `Shin${side}`, { x, y: -this.ankle - 0.5 }, 1, 1, false);
      f.angle -= f.worldRotation;
      r.update();
    }
    this.her?.layOverThigh();
  }
}

/** Column `i` of keys [t, …] at u; null where a key leaves it out. */
function at(keys: (number | null)[][], u: number, i: number): number | null {
  let k = 0;
  while (k < keys.length - 2 && (keys[k + 1][0] as number) < u) k++;
  const a = keys[k], b = keys[k + 1];
  if (a[i] === null || b[i] === null) return null;
  return mix(a[i] as number, b[i] as number, smooth(Math.max(0, Math.min(1, (u - (a[0] as number)) / ((b[0] as number) - (a[0] as number))))));
}
