import data from '../../assets/characters/stage03/furnace.json';
import type { AABB } from '../physics/Collision';
import type { Enemy } from './Enemy';
import type { FurnaceState } from './FurnaceAI';

/** Hammer in the hands: the grip relative to the soles (facing right), degrees clockwise from ahead, over or under the body. */
export interface HammerPose { x: number; y: number; angle: number; over: boolean }
type Rect = readonly [number, number, number, number, number, number];
type Cel = readonly [Rect, Rect | null, readonly [number, number, number, number] | null];

export const CELS = data.frames as unknown as readonly Cel[];
const CLIPS = data.clips as unknown as Record<string, { fps: number; loop: boolean; frames: number[] }>;
const [AT, LONG, BROAD] = data.head;
const TURN = Math.PI * 2;

/** Cel of a clip at `t` seconds. */
export function furnaceFrame(clip: string, t: number): number {
  const c = CLIPS[clip] ?? CLIPS.idle, i = Math.floor(t * c.fps);
  return c.frames[c.loop ? i % c.frames.length : Math.min(i, c.frames.length - 1)];
}
/** Seconds until a clip that does not loop stands still. */
export const clipLength = (clip: string): number => CLIPS[clip].frames.length / CLIPS[clip].fps;

/** The cel she shows: the clock turns the whole of her, one for every twenty-fourth of a turn, the spin has one for every eighth. */
export function furnaceCel(s: FurnaceState): number {
  if (s.clip === 'clock' || s.clip === 'spin') { const f = CLIPS[s.clip].frames, n = f.length; return f[((Math.floor((s.turn / TURN) * n + (s.clip === 'clock' ? 0.5 : 0)) % n) + n) % n]; }
  return furnaceFrame(s.clip, s.clipT);
}

const LAID = new Set(['kneel', 'kneelTalk', 'kneelLaugh', 'fall', 'dead']);
/** Where the hammer is. null: spun round flat (`spinRing`), or not in her hands. */
export function hammerPose(s: FurnaceState): HammerPose | null {
  const h = CELS[furnaceCel(s)][2];
  if (!h) return null;
  if (s.scripted && LAID.has(s.clip)) return { x: -112, y: h[1], angle: 180 - h[2], over: false }; // the last scene: out of her reach behind her, nobody stands on it
  return { x: h[0], y: h[1], angle: s.clip === 'clock' ? (s.turn * 180) / Math.PI : h[2], over: h[3] === 1 };
}

/** Middle of the hammer's head in the world. */
export function hammerHead(e: Enemy, s: FurnaceState, along: number = AT): { x: number; y: number } {
  const p = hammerPose(s) ?? { x: 0, y: -50, angle: 0 }, a = (p.angle * Math.PI) / 180;
  return { x: e.cx + e.facing * (p.x + Math.cos(a) * along), y: e.feetY + p.y + Math.sin(a) * along };
}

/** Box round the drawn head: what it hits is where it is. */
export function hammerRect(e: Enemy, s: FurnaceState): AABB {
  const p = hammerPose(s) ?? { x: 0, y: -50, angle: 0 }, a = (p.angle * Math.PI) / 180, c = hammerHead(e, s);
  const w = Math.abs(Math.cos(a)) * LONG + Math.abs(Math.sin(a)) * BROAD, h = Math.abs(Math.sin(a)) * LONG + Math.abs(Math.cos(a)) * BROAD;
  return { x: c.x - w, y: c.y - h, w: w * 2, h: h * 2 };
}
