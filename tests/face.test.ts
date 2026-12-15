import { describe, expect, it } from 'vitest';
import { AnimationController, type AnimInput } from '../src/animation/AnimationController';
import { FaceController } from '../src/animation/FaceController';
import { CLIPS } from '../src/animation/Clips';

const input = (over: Partial<AnimInput> = {}): AnimInput => ({
  move: 'idle', facing: 1, feetX: 0, feetY: 0, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false,
  moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0,
  anchor: null, threadSocket: 'handL', upper: null, grounded: true, ...over,
});

describe('face layer', () => {
  it('default is the smug smile with open eyes', () => {
    const a = new AnimationController();
    a.update(1 / 60, input());
    expect(a.face.expression).toBe('smug');
    expect(a.rig.part('mouth')!.image).toBe('mouth_smile');
    expect(a.rig.part('eye_near')!.visible).toBe(true);
    expect(a.rig.part('eye_closed_near')!.visible).toBe(false);
  });

  it('blinks irregularly every 2-5 seconds', () => {
    const f = new FaceController();
    const starts: number[] = [];
    let wasClosed = false;
    for (let i = 0; i < 60 * 60; i++) {
      f.update(1 / 60, 'smug');
      if (f.eyesClosed && !wasClosed) starts.push(i / 60);
      wasClosed = f.eyesClosed;
    }
    const gaps = starts.slice(1).map((t, i) => t - starts[i]).filter((g) => g > 0.5); // ignore double blinks
    expect(gaps.length).toBeGreaterThan(8);
    for (const g of gaps) { expect(g).toBeGreaterThanOrEqual(1.9); expect(g).toBeLessThanOrEqual(5.3); }
    expect(Math.max(...gaps) - Math.min(...gaps)).toBeGreaterThan(0.5); // irregular
  });

  it('attacks show effort, hurt winces, death closes the eyes', () => {
    const a = new AnimationController();
    a.update(1 / 60, input({ upper: { clip: 'slash1', t: 0.3 } }));
    a.update(1 / 60, input({ upper: { clip: 'slash1', t: 0.4 } }));
    a.update(1 / 60, input({ upper: { clip: 'slash1', t: 0.5 } }));
    expect(a.face.expression).toBe('effort');
    expect(a.rig.part('mouth')!.image).toBe('mouth_open');
    a.update(1 / 60, input({ move: 'hurt' }));
    expect(a.face.expression).toBe('hurt');
    a.update(1 / 60, input({ move: 'dead' }));
    expect(a.face.eyesClosed).toBe(true);
    expect(a.rig.part('eye_near')!.visible).toBe(false);
    expect(a.rig.part('eye_closed_near')!.visible).toBe(true);
  });

  it('every clip face names an existing expression', () => {
    const f = new FaceController();
    for (const c of Object.values(CLIPS)) if (c.face) expect(f.data.expressions[c.face], c.name).toBeTruthy();
  });

  it('every clip draw-order override names an existing part', () => {
    const a = new AnimationController();
    for (const c of Object.values(CLIPS)) for (const n of Object.keys(c.order ?? {})) expect(a.rig.part(n), `${c.name}:${n}`).toBeTruthy();
  });
});

import { MemoryStorage } from '../src/config/Storage';
import { CHARACTER_STORAGE_KEY, exportSettings, importSettings, loadSettings, saveSettings } from '../src/animation/CharacterSettings';

describe('character settings (debug tab persistence)', () => {
  it('saves physics + part overrides to storage and loads them back', () => {
    const a = new AnimationController();
    a.physics.params.bust.stiffness = 77;
    a.physics.params.ponytail.joints[2].maxAngle = 33;
    const p = a.rig.part('hair_front')!;
    p.offsetX = 2; p.rotation = 0.1; p.zOverride = 5; a.partOverrides.add('hair_front');
    const st = new MemoryStorage();
    saveSettings(a, st);
    expect(st.getItem(CHARACTER_STORAGE_KEY)).toBeTruthy();
    const b = new AnimationController();
    expect(loadSettings(b, st)).toBe(true);
    expect(b.physics.params.bust.stiffness).toBe(77);
    expect(b.physics.params.ponytail.joints[2].maxAngle).toBe(33);
    const q = b.rig.part('hair_front')!;
    expect([q.offsetX, q.rotation, q.z]).toEqual([2, 0.1, 5]);
    // the animation's own draw-order overrides do not undo the edit
    b.update(1 / 60, input({ upper: { clip: 'slash3', t: 0.5 } }));
    expect(q.z).toBe(5);
  });

  it('JSON export / import round-trips and rejects garbage without breaking the rig', () => {
    const a = new AnimationController();
    a.physics.params.jacket.joints[0].stiffness = 99;
    const text = exportSettings(a);
    const b = new AnimationController();
    importSettings(b, text);
    expect(b.physics.params.jacket.joints[0].stiffness).toBe(99);
    expect(() => importSettings(b, '{oops')).toThrow();
    importSettings(b, JSON.stringify({ physics: { bust: { stiffness: 'x', damping: 5 } } }));
    expect(b.physics.params.bust.stiffness).toBe(100); // invalid field -> default
    expect(b.physics.params.bust.damping).toBe(5);
  });

  it('preview mode plays a chosen clip with its own clock, frame stepping and flip', () => {
    const a = new AnimationController();
    a.preview.clip = 'slash3';
    a.preview.playing = false;
    a.preview.time = 0.5;
    a.update(1 / 60, input({ move: 'run', vx: 200 }));
    expect(a.baseClip).toBe('slash3');
    expect(a.keyInfo).toContain('slash3');
    expect(a.preview.time).toBe(0.5);
    a.preview.flip = true;
    a.update(1 / 60, input());
    expect(a.facing).toBe(-1);
    a.preview.clip = null; a.preview.flip = false;
    a.update(1 / 60, input());
    expect(a.baseClip).toBe('idle');
  });
});
