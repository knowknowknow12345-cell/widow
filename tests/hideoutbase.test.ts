import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { createTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { BASE, BASE_SPOTS, buildHideoutBaseStage } from '../src/stages/HideoutBaseStage';
import { buildHideoutStage, H_FLOOR, H_TILE, HIDEOUT } from '../src/stages/HideoutStage';
import { HideoutDirector, NEXT_MISSION } from '../src/story/HideoutDirector';
import { LEGACY_SAVE_KEY, loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave, type RaidSave } from '../src/story/RaidSave';

const END = HIDEOUT.livingEnd * H_TILE, WALL = BASE.wall * H_TILE, FLOOR = H_FLOOR * H_TILE;
const saved = (): RaidSave => ({ ...newRaidSave(), openingSeen: true, checkpoint: 'hangar', interlude01: 'stage02Ready' });

function base(ready = false, save = saved()) {
  const w = new GameWorld(createTuning(), buildHideoutBaseStage());
  const saves: RaidSave[] = [], left: string[] = [];
  const d = new HideoutDirector(w, save, { save: (s) => saves.push(structuredClone(s)), canDepart: () => ready, depart: (m) => left.push(m) });
  const go = (n: number, held: Action[] = [], pressed: Action[] = []) => { for (let i = 0; i < n; i++) w.update(InputState.of({ held: [...held, ...(i ? [] : pressed)], pressed: i ? [] : pressed })); };
  return { w, d, saves, left, go };
}
const enter = (b: ReturnType<typeof base>) => { for (let i = 0; i < 300 && b.d.phase !== 'free'; i++) b.go(1); };
const toDoor = (b: ReturnType<typeof base>) => { for (let i = 0; i < 600 && !(b.d.spot && b.w.player.cx > BASE_SPOTS[0].x - 20); i++) b.go(1, ['right']); };

describe('home base stage (아지트 복원)', () => {
  const src = buildHideoutStage(), st = buildHideoutBaseStage();

  it('keeps every prop of the original living area where it was, plus only the original door', () => {
    const original = src.props!.filter((p) => p.x < END);
    expect(original.length).toBe(10);
    expect(st.props!.slice(0, -1)).toEqual(original);
    expect(st.props!.at(-1)).toMatchObject({ kind: 'door', x: BASE.door * H_TILE, y: FLOOR });
    const shelf = src.solids.find((s) => s.oneWay)!;
    expect(st.solids).toContainEqual(shelf);
  });

  it('has nothing of the training ground: no dummies, terrain, triggers, zones or gimmicks', () => {
    expect(st.enemies).toEqual([]);
    expect(st.gimmicks ?? []).toEqual([]);
    expect(st.interactables).toEqual([]);
    expect(st.zones.map((z) => z.id)).toEqual(['living']);
    expect(st.points!.map((p) => p.id)).toEqual(['spawn']);
    expect(st.solids).toHaveLength(5); // left wall, roof, floor, shelf, right wall
    for (const s of st.solids) expect(s.x + s.w).toBeLessThanOrEqual(st.width);
    expect(st.width).toBe(WALL + 2 * H_TILE);
  });

  it('is closed: running, dashing, climbing and jumping at random never leaves the room or shows outside it', () => {
    const b = base();
    enter(b);
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let min = 1e9, max = 0;
    for (let k = 0; k < 500; k++) {
      const held: Action[] = [];
      if (rnd() < 0.85) held.push(Math.floor(k / 12) % 2 ? 'left' : 'right');
      if (rnd() < 0.4) held.push('up');
      const pressed: Action[] = rnd() < 0.4 ? ['jump'] : rnd() < 0.4 ? ['dash'] : rnd() < 0.3 ? ['attack'] : [];
      b.go(12, held, pressed);
      const p = b.w.player.box, c = b.w.camera;
      min = Math.min(min, p.x); max = Math.max(max, p.x + p.w);
      expect(p.x).toBeGreaterThanOrEqual(2 * H_TILE - 0.01);
      expect(p.x + p.w).toBeLessThanOrEqual(WALL + 0.01);
      expect(p.y + p.h).toBeLessThanOrEqual(FLOOR + 0.01);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x + c.viewW).toBeLessThanOrEqual(st.width + 0.01);
    }
    expect(min).toBeLessThan(2 * H_TILE + 1); // both ends really were reached
    expect(max).toBeGreaterThan(WALL - 1);
    expect(b.w.player.hp).toBe(100);
    expect(b.w.deaths).toBe(0);
  });
});

describe('home base play', () => {
  it('fades in without lines, then gives control; abilities stay as saved', () => {
    const s = saved();
    s.abilities.wire = true;
    const b = base(false, s);
    const x0 = b.w.player.cx;
    b.go(20, ['right']);
    expect(b.w.player.cx).toBe(x0);
    enter(b);
    expect(b.d.phase).toBe('free');
    expect(b.d.dialogue.view.box).toBe(0);
    b.go(30, ['right']);
    expect(b.w.player.cx).toBeGreaterThan(x0 + 40);
    expect(b.w.abilities).toEqual({ ...newRaidSave().abilities, wire: true });
    expect(Object.values(base().w.abilities).some(Boolean)).toBe(false);
  });

  it('exit: only in reach, stay closes it, the closing key does not jump', () => {
    const b = base();
    enter(b);
    b.go(1, [], ['confirm']);
    expect(b.d.phase).toBe('free');
    toDoor(b);
    b.go(1, [], ['confirm']);
    expect(b.d.phase).toBe('ask');
    const x = b.w.player.cx;
    b.go(20, ['left']);
    expect(b.w.player.cx).toBeCloseTo(x, 0);
    b.go(1, [], ['down']);
    b.go(1, [], ['jump']);
    expect(b.d.phase).toBe('free');
    b.go(5);
    expect(b.w.player.grounded).toBe(true);
    expect(b.saves.at(-1)!.hideout.departReady).toBeNull();
  });

  it('a mission that is not built shows the notice and returns to the base; it is remembered', () => {
    const b = base();
    enter(b); toDoor(b);
    b.go(1, [], ['confirm']); b.go(1, [], ['confirm']);
    expect(b.d.phase).toBe('notice');
    b.go(200);
    expect(b.left).toEqual([]);
    b.go(1, [], ['confirm']);
    expect(b.d.phase).toBe('free');
    b.go(20, ['left']);
    expect(b.d.dialogue.view.fade).toBe(0);
    expect(b.saves.at(-1)!.hideout).toEqual({ entered: true, departReady: NEXT_MISSION });
  });

  it('a built mission is started once, after the fade', () => {
    const b = base(true);
    enter(b); toDoor(b);
    b.go(1, [], ['confirm']); b.go(1, [], ['confirm']);
    expect(b.left).toEqual([]);
    b.go(200, [], ['confirm']);
    expect(b.left).toEqual([NEXT_MISSION]);
    expect(b.d.dialogue.view.fade).toBe(1);
  });
});

describe('home base save', () => {
  it('round trips, keeps the raid progress, loads saves without the field, never touches v1', () => {
    const st = new MemoryStorage();
    st.setItem(LEGACY_SAVE_KEY, 'old');
    const b = base();
    writeRaidSave(st, b.saves.at(-1)!);
    const back = loadRaidSave(st)!;
    expect(back).toEqual({ ...saved(), hideout: { entered: true, departReady: null } });
    const { hideout: _, ...older } = saved();
    st.setItem(RAID_SAVE_KEY, JSON.stringify(older));
    expect(loadRaidSave(st)!.hideout).toEqual({ entered: false, departReady: null });
    st.setItem(RAID_SAVE_KEY, JSON.stringify({ ...older, hideout: 'x' }));
    expect(loadRaidSave(st)!.hideout).toEqual({ entered: false, departReady: null });
    expect(st.getItem(LEGACY_SAVE_KEY)).toBe('old');
  });
});
