import pastRig from '../../assets/characters/protagonist_past/rig.json';
import pastPhysics from '../../assets/characters/protagonist_past/physics.json';
import { RIG_DATA, type RigData } from './CharacterRig';
import { defaultPhysics, type PhysicsParams } from './SpringPhysics';

/** What Widow looks like: today (pink coat) or in her past (khaki cardigan). Same joints, same clips, other pictures. */
export type LookId = 'present' | 'past';
export interface Look {
  /** Folder of her parts under assets/characters/. */
  folder: string;
  rig: RigData;
  physics(): PhysicsParams;
  /** How much of the coat's keyed swing the garment takes over (a cardigan is short and heavy). */
  cloth: number;
}

const { _doc, cloth, ...PAST } = pastPhysics as unknown as PhysicsParams & { _doc: string; cloth: number };
void _doc;

export const LOOKS: Readonly<Record<LookId, Look>> = {
  present: { folder: 'protagonist', rig: RIG_DATA, physics: defaultPhysics, cloth: 1 },
  past: { folder: 'protagonist_past', rig: pastRig as unknown as RigData, physics: () => JSON.parse(JSON.stringify(PAST)) as PhysicsParams, cloth },
};
