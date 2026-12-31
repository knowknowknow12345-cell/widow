import type { BoneName } from './Bone';
import { CharacterRig, type RigPartDef } from './CharacterRig';
import { CharacterPhysics } from './SpringPhysics';
import { LOOKS } from './Looks';

const LOOK = LOOKS.past;
interface Back { hide: string[]; z: Record<string, number>; parts: RigPartDef[] }
const BACK = (LOOK.rig as unknown as { back: Back }).back;
/** What hangs and swings: never blended, the springs carry it over. */
const LOOSE = new Set<string>([...LOOK.physics().ponytail.joints, ...LOOK.physics().jacket.joints, ...LOOK.physics().locks!.joints].map((j) => j.bone));

/**
 * Widow of the past in a recollection, a figure beside the playable one: the same joints, parts and springs as the look
 * `past` of the player (rig.json, physics.json), posed by the scene instead of by the controls. No world, no DOM.
 */
export class PastWidowPose {
  /** For CharacterRenderer.paint. */
  readonly look = 'past';
  readonly rig: CharacterRig;
  readonly physics = new CharacterPhysics(LOOK.physics());

  /** `view`: from the side, or from behind (hair over the face, the cardigan's back), there with ear protectors. */
  constructor(view: 'side' | 'back' | 'range' = 'side') {
    const { parts } = LOOK.rig;
    this.rig = new CharacterRig(view === 'side' ? LOOK.rig : {
      ...LOOK.rig,
      parts: [
        ...parts.filter((p) => !BACK.hide.includes(p.name) && !BACK.parts.some((b) => b.name === p.name)).map((p) => ({ ...p, z: BACK.z[p.name] ?? p.z })),
        ...BACK.parts.filter((p) => view === 'range' || p.image !== 'ear_protectors'),
      ],
    });
  }

  static loose(bone: BoneName): boolean { return LOOSE.has(bone) || bone === 'Bust'; }

  /** Nothing sways by itself any more (the dream: a body moves only when it speaks or acts). */
  still(): void { for (const c of [this.physics.params.ponytail, this.physics.params.locks!]) for (const j of c.joints) j.sway = 0; }

  /** Eyes open or shut, and one of her mouths. */
  face(eyes: 'open' | 'shut', mouth: 'mouth_smile' | 'mouth_idle' | 'mouth_open' | 'mouth_grin'): void {
    for (const p of this.rig.parts) {
      if (p.name === 'eye_near' || p.name === 'eye_far') p.visible = eyes === 'open';
      else if (p.name.startsWith('eye_closed')) p.visible = eyes === 'shut';
      else if (p.name === 'mouth') p.imageOverride = mouth;
    }
  }

  /** Sitting or kneeling: the far front of the cardigan lies on the thigh instead of hanging through the seat. */
  layOverThigh(): void {
    const t = this.rig.bone('JacketTailFar'), w = this.rig.bone('ThighFar').worldRotation - t.worldRotation;
    t.angle += Math.atan2(Math.sin(w), Math.cos(w));
    this.rig.update();
  }

  /** Hair and cardigan settle on the pose the rig holds, as they do in play. Last thing of a frame. */
  swing(dt: number, x: number, y: number, facing: 1 | -1): void {
    this.physics.update(this.rig, dt, { feetX: x, feetY: y, facing, hang: false, grounded: true });
  }
}
