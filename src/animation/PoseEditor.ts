import { CLIPS, clipFromJson, clipToJson, type ClipJson, type Pose } from './Clips';
import { clearPoseCache } from './PoseQuery';
import type { KeyValueStorage } from '../config/Storage';
import animJson from '../../assets/characters/protagonist/animations.json';

export const POSE_EDIT_STORAGE_KEY = 'wft.poseEdits.v1';
/** Values a key pose can hold: the bones plus the root offsets and the whole-body rotation. */
export const POSE_CHANNELS = [
  'rootX', 'rootY', 'body', 'Pelvis', 'Spine', 'Head', 'UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar',
  'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar',
  'PonytailRoot', 'PonytailMiddle', 'PonytailTip', 'JacketNear', 'JacketTailNear', 'JacketFar', 'JacketTailFar',
] as const;
export type PoseChannel = (typeof POSE_CHANNELS)[number];

/** shipped values, deep-copied before any edit (CLIPS shares its objects with the imported JSON) */
const ORIGINAL: Record<string, ClipJson> = JSON.parse(JSON.stringify((animJson as unknown as { clips: Record<string, ClipJson> }).clips));

/**
 * 개별 관절 조정 (debug): edits one key of one clip in place (CLIPS is shared by the game, so the
 * change shows at once), remembers which clips changed, and exports / imports them as JSON in the
 * animations.json clip format. Only the edited clips are exported; paste them into animations.json
 * (or the authoring script) to make them permanent.
 */
export class PoseEditor {
  readonly edited = new Set<string>();

  constructor(private storage?: KeyValueStorage) {}

  get(clip: string, key: number, ch: PoseChannel): number {
    const k = CLIPS[clip]?.keys[key];
    return k ? ((k.pose as Record<string, number>)[ch] ?? 0) : 0;
  }

  set(clip: string, key: number, ch: PoseChannel, v: number): void {
    const k = CLIPS[clip]?.keys[key];
    if (!k) return;
    (k.pose as Record<string, number>)[ch] = Math.round(v * 10) / 10;
    this.touch(clip);
  }

  /** Copy every value of another key of the same clip into this key. */
  copyKey(clip: string, from: number, to: number): void {
    const c = CLIPS[clip];
    if (!c?.keys[from] || !c.keys[to] || from === to) return;
    c.keys[to].pose = { ...c.keys[from].pose } as Pose;
    this.touch(clip);
  }

  /** Back to the shipped animations.json values. */
  revert(clip?: string): void {
    const names = clip ? [clip] : [...this.edited];
    for (const n of names) {
      if (ORIGINAL[n]) Object.assign(CLIPS[n], clipFromJson(n, JSON.parse(JSON.stringify(ORIGINAL[n]))));
      this.edited.delete(n);
    }
    clearPoseCache();
    this.save();
  }

  export(): string {
    const clips: Record<string, ClipJson> = {};
    for (const n of this.edited) if (CLIPS[n]) clips[n] = clipToJson(CLIPS[n]);
    return JSON.stringify({ version: 1, clips }, null, 1);
  }

  /** Apply clips from JSON (`{clips: {name: clipJson}}`); unknown clips are added. Returns the count. */
  import(text: string): number {
    const d = JSON.parse(text) as { clips?: Record<string, ClipJson> };
    if (!d.clips || typeof d.clips !== 'object') throw new Error('clips missing');
    let n = 0;
    for (const [name, cj] of Object.entries(d.clips)) {
      if (!Array.isArray(cj.keys) || !cj.keys.length || !(cj.duration > 0)) throw new Error(`bad clip ${name}`);
      const c = clipFromJson(name, cj);
      if (CLIPS[name]) Object.assign(CLIPS[name], c); else CLIPS[name] = c;
      this.edited.add(name);
      n++;
    }
    clearPoseCache();
    this.save();
    return n;
  }

  /** Restore the edits saved in LocalStorage (debug sessions). */
  load(): void {
    const t = this.storage?.getItem(POSE_EDIT_STORAGE_KEY);
    if (!t) return;
    try { this.import(t); } catch { /* ignore broken saves */ }
  }

  private touch(clip: string): void {
    this.edited.add(clip);
    clearPoseCache();
    this.save();
  }

  private save(): void {
    if (!this.storage) return;
    if (this.edited.size) this.storage.setItem(POSE_EDIT_STORAGE_KEY, this.export());
    else this.storage.removeItem(POSE_EDIT_STORAGE_KEY);
  }
}
