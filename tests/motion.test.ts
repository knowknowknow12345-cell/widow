import { describe, expect, it } from 'vitest';
import REFS from '../assets/characters/protagonist/source/motion_refs/refs.json';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { CLIPS, clipFromJson, clipToJson, keyIndexAt, sampleExtras } from '../src/animation/Clips';
import { PoseEditor, POSE_EDIT_STORAGE_KEY } from '../src/animation/PoseEditor';
import { clipSocket } from '../src/animation/PoseQuery';
import { MemoryStorage } from '../src/config/Storage';

const input = (over: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
  moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
  anchor: null, threadSocket: 'handL', upper: null, grounded: true, ...over,
});

describe('key pose data (키 포즈 데이터화)', () => {
  it('per-key extras are step values: the key at or before the time wins', () => {
    const c = clipFromJson('t', { duration: 1, loop: false, keys: [[0, {}], [0.5, { Spine: 10 }, { hide: ['hand_near'], face: 'effort' }], [1, {}]] });
    expect(keyIndexAt(c, 0.49)).toBe(0);
    expect(sampleExtras(c, 0.49)).toBeUndefined();
    expect(sampleExtras(c, 0.5)?.hide).toEqual(['hand_near']);
    expect(sampleExtras(c, 0.9)?.face).toBe('effort');
    expect(clipToJson(c).keys[1]).toEqual([0.5, { Spine: 10 }, { hide: ['hand_near'], face: 'effort' }]);
  });

  it('a key that hides parts hides them only while it is current', () => {
    CLIPS.__hideTest = clipFromJson('__hideTest', { duration: 1, loop: false, keys: [[0, {}, { hide: ['hand_near', 'hand_far'] }], [0.5, {}]] });
    const a = new AnimationController();
    a.preview.clip = '__hideTest';
    a.preview.playing = false;
    a.preview.time = 0.1;
    a.update(1 / 60, input());
    const names = a.rig.partsInDrawOrder().map((p) => p.name);
    expect(names).not.toContain('hand_near');
    expect(names).not.toContain('hand_far');
    a.preview.time = 0.6;
    a.update(1 / 60, input());
    expect(a.rig.partsInDrawOrder().map((p) => p.name)).toContain('hand_near');
    delete CLIPS.__hideTest;
  });

  it('clipSocket gives the hand of the clip pose (projectiles spawn from the hand)', () => {
    // needles are shot from the left (near) hand
    const rest = clipSocket('idle', 0, 'handL');
    const reach = clipSocket('needle', CLIPS.needle.impact ?? 0.3, 'handL');
    expect(Number.isFinite(reach.x) && Number.isFinite(reach.y)).toBe(true);
    expect(reach.x).toBeGreaterThan(rest.x + 5); // the arm is thrust forward at the hit pose
  });
});

describe('pose editor (개별 관절 조정, JSON 내보내기 / 가져오기)', () => {
  it('edits a key, exports only edited clips, reverts, and imports them back', () => {
    const st = new MemoryStorage();
    const ed = new PoseEditor(st);
    const before = ed.get('run', 0, 'Spine');
    ed.set('run', 0, 'Spine', before + 12);
    expect(CLIPS.run.keys[0].pose.Spine).toBeCloseTo(before + 12);
    const json = ed.export();
    expect(Object.keys(JSON.parse(json).clips)).toEqual(['run']);
    expect(st.getItem(POSE_EDIT_STORAGE_KEY)).toBe(json);
    ed.revert('run');
    expect(ed.get('run', 0, 'Spine')).toBeCloseTo(before);
    expect(st.getItem(POSE_EDIT_STORAGE_KEY)).toBeNull();
    const ed2 = new PoseEditor();
    expect(ed2.import(json)).toBe(1);
    expect(ed2.get('run', 0, 'Spine')).toBeCloseTo(before + 12);
    ed2.revert();
    expect(ed2.get('run', 0, 'Spine')).toBeCloseTo(before);
    expect(() => ed2.import('{"clips": {"x": {"duration": 0, "keys": []}}}')).toThrow();
  });
});
describe('motion references (refs.json)', () => {
  it('lists the 42 reference poses (spear poses removed with the spear), each mapped to an existing clip and a time in 0..1', () => {
    const poses = (REFS as { poses: { id: string; clip: string; t: number; box: number[] }[] }).poses;
    expect(poses.length).toBe(42);
    expect(new Set(poses.map((p) => p.id)).size).toBe(42);
    for (const p of poses) {
      expect(CLIPS[p.clip], `${p.id} -> ${p.clip}`).toBeDefined();
      expect(p.t).toBeGreaterThanOrEqual(0);
      expect(p.t).toBeLessThanOrEqual(1);
      expect(p.box.length).toBe(4);
    }
  });
});
