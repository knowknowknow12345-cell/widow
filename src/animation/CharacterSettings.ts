import type { AnimationController } from './AnimationController';
import { defaultPhysics, type PhysicsParams } from './SpringPhysics';
import type { KeyValueStorage } from '../config/Storage';

export const CHARACTER_STORAGE_KEY = 'wft.character.v3'; // v3: enlarged bust + new bust physics defaults (saved v2 values would hide them)

export interface PartOverride { x: number; y: number; rotation: number; scale: number; z: number | null; visible: boolean }
/** Debug-tuned character settings: physics parameters and per-part overrides. */
export interface CharacterSettings { version: 1; physics: PhysicsParams; parts: Record<string, PartOverride> }

const FACE_PARTS = new Set(['eye_near', 'eye_far', 'eye_closed_near', 'eye_closed_far', 'mouth', 'eyebrow_near', 'eyebrow_far']);

/** Current settings of an animation controller (only parts that differ from rig.json). */
export function captureSettings(anim: AnimationController): CharacterSettings {
  const parts: Record<string, PartOverride> = {};
  for (const p of anim.rig.parts) {
    if (FACE_PARTS.has(p.name)) continue; // the face layer drives these every frame
    const changed = p.offsetX || p.offsetY || p.rotation || p.scale !== 1 || p.zOverride !== null || p.visible !== (p.def.visible ?? true);
    if (changed) parts[p.name] = { x: p.offsetX, y: p.offsetY, rotation: p.rotation, scale: p.scale, z: p.zOverride, visible: p.visible };
  }
  return { version: 1, physics: JSON.parse(JSON.stringify(anim.physics.params)), parts };
}

/** Apply settings (unknown parts / fields are ignored; missing physics fields keep defaults). */
export function applySettings(anim: AnimationController, s: Partial<CharacterSettings>): void {
  const base = defaultPhysics();
  const phys = s.physics ? mergeDeep(base, s.physics) as PhysicsParams : base;
  anim.physics.setParams(phys);
  anim.physics.reset();
  for (const p of anim.rig.parts) {
    if (FACE_PARTS.has(p.name)) continue;
    const o = s.parts?.[p.name];
    p.offsetX = num(o?.x, 0); p.offsetY = num(o?.y, 0); p.rotation = num(o?.rotation, 0); p.scale = num(o?.scale, 1);
    p.zOverride = o && typeof o.z === 'number' ? o.z : null;
    p.visible = o && typeof o.visible === 'boolean' ? o.visible : (p.def.visible ?? true);
  }
  anim.partOverrides = new Set(Object.keys(s.parts ?? {}));
}

export function saveSettings(anim: AnimationController, storage: KeyValueStorage): void {
  storage.setItem(CHARACTER_STORAGE_KEY, JSON.stringify(captureSettings(anim)));
}

/** Load saved settings; returns false when nothing (valid) was stored. */
export function loadSettings(anim: AnimationController, storage: KeyValueStorage): boolean {
  const raw = storage.getItem(CHARACTER_STORAGE_KEY);
  if (!raw) return false;
  try {
    const s = JSON.parse(raw) as Partial<CharacterSettings>;
    if (s.version !== 1) return false;
    applySettings(anim, s);
    return true;
  } catch { return false; }
}

/** Import from JSON text (debug panel). Throws on invalid JSON. */
export function importSettings(anim: AnimationController, text: string): void {
  const s = JSON.parse(text) as Partial<CharacterSettings>;
  if (typeof s !== 'object' || s === null) throw new Error('not an object');
  applySettings(anim, s);
}

export function exportSettings(anim: AnimationController): string {
  return JSON.stringify(captureSettings(anim), null, 1);
}

function num(v: unknown, d: number): number { return typeof v === 'number' && Number.isFinite(v) ? v : d; }

function mergeDeep(base: unknown, over: unknown): unknown {
  if (Array.isArray(base)) {
    const o = Array.isArray(over) ? over : [];
    return base.map((b, i) => mergeDeep(b, o[i]));
  }
  if (base && typeof base === 'object') {
    const out: Record<string, unknown> = {};
    const o = (over && typeof over === 'object' ? over : {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(base)) out[k] = mergeDeep(v, o[k]);
    return out;
  }
  if (typeof base === 'number') return typeof over === 'number' && Number.isFinite(over) ? over : base;
  if (typeof base === 'boolean') return typeof over === 'boolean' ? over : base;
  if (typeof base === 'string') return typeof over === 'string' ? over : base;
  return base;
}
