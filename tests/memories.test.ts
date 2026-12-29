import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { MEMORY_PLACES, MEMORY_SCENES, buildMemoryStage, groundAt } from '../src/stages/MemoryStages';
import { FIRST_REST, completeEvent, confirmPlaces, currentPlace, leavePlace, newMemories, openPeriod, openPlaces, parseMemories, placesToChoose } from '../src/story/Memories';
import { MemoriesMenu, THREAD_CROSS } from '../src/story/MemoriesMenu';
import { PLACE_IDS, PLACE_INFO, TEMP_SCRIPTS, type PlaceId } from '../src/story/MemoriesText';
import { MemoryDirector } from '../src/story/MemoryDirector';
import { HideoutDirector } from '../src/story/HideoutDirector';
import { buildHideoutBaseStage } from '../src/stages/HideoutBaseStage';
import { afterStage02Save, memoriesSave } from '../src/story/PresetSaves';
import { RAID_SAVE_KEY, loadRaidSave, newRaidSave, writeRaidSave, type RaidSave } from '../src/story/RaidSave';

const store = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); } }; };
const reload = (s: RaidSave): RaidSave => { const k = store(); writeRaidSave(k, s); return loadRaidSave(k)!; };
const press = (...pressed: Action[]) => InputState.of({ pressed });
const [RANGE, PIER, PEAK] = PLACE_IDS;

function visit(s: RaidSave, id: PlaceId) {
  const w = new GameWorld(undefined, buildMemoryStage(id)), saved: string[] = [];
  let left = 0;
  const d = new MemoryDirector(w, s, id, { save: (q) => saved.push(JSON.stringify(q)), leave: () => { left++; } });
  const tick = (n = 1, i = InputState.EMPTY) => { for (let k = 0; k < n; k++) w.update(i); };
  const till = (f: () => boolean, i = () => InputState.EMPTY, max = 6000) => { let n = 0; while (!f()) { w.update(i()); if (++n > max) throw new Error(`stuck in ${d.phase}`); } };
  const talk = (f: () => boolean) => till(f, () => (d.dialogue.view.waiting ? press('jump') : InputState.EMPTY));
  const go = (x: number) => { const r = x > w.player.cx; till(() => (r ? w.player.cx >= x : w.player.cx <= x), () => InputState.of({ held: [r ? 'right' : 'left'] })); tick(2); };
  till(() => d.phase === 'free');
  return { w, d, saved, tick, till, talk, go, left: () => left, main: MEMORY_PLACES[id].spots.find((q) => q.main)! };
}

describe('MEMORIES save', () => {
  it('older saves read as not opened, keep what they had, and start with the sword and the needle', () => {
    const k = store(), old = JSON.parse(JSON.stringify(afterStage02Save('complete'))) as Record<string, unknown>;
    delete old.memories; delete old.weapons;
    (old.abilities as Record<string, boolean>).wire = true;
    k.setItem(RAID_SAVE_KEY, JSON.stringify(old));
    const s = loadRaidSave(k)!;
    expect(s.memories).toEqual(newMemories());
    expect(s.weapons).toMatchObject(newRaidSave().weapons);
    expect(s.abilities.wire).toBe(true);
    expect(s.abilities.chargedSword).toBe(false);
  });

  it('keeps period, choice, order, visits, events and rewards; broken values fall back', () => {
    const s = memoriesSave([PEAK, RANGE], 1);
    expect(reload(s).memories).toEqual(s.memories);
    expect(s.memories).toMatchObject({ period: FIRST_REST, state: 'visit', chosen: [PEAK, RANGE], visited: [PEAK], events: [PEAK], rewards: [PEAK], returnTo: 'base' });
    expect(parseMemories({ state: 'visit', period: 'rest1', chosen: ['moon', 3] })).toMatchObject({ state: 'select', chosen: [] });
    expect(parseMemories({ state: 'visit', chosen: [RANGE] }).state).toBe('none');
    expect(parseMemories('x')).toEqual(newMemories());
  });

  it('gives each ability once; a period cannot be opened or chosen twice; the place left out is kept for the next one', () => {
    const s = afterStage02Save('complete');
    expect(openPeriod(s, FIRST_REST)).toBe(true);
    expect(openPeriod(s, 'rest2')).toBe(false); // one is running
    expect(confirmPlaces(s, [RANGE])).toBe(false);
    expect(confirmPlaces(s, [RANGE, RANGE])).toBe(false);
    expect(confirmPlaces(s, [...PLACE_IDS])).toBe(false);
    expect(confirmPlaces(s, [PIER, RANGE])).toBe(true);
    expect(confirmPlaces(s, [PEAK, RANGE])).toBe(false);
    expect(completeEvent(s, RANGE)).toBe(false); // not its turn
    expect(leavePlace(s, PIER)).toBe(false); // nothing seen yet
    expect(completeEvent(s, PIER)).toBe(true);
    expect(completeEvent(s, PIER)).toBe(false);
    expect(s.weapons.melee).toEqual(['sword', 'spear']);
    leavePlace(s, PIER);
    expect(currentPlace(s.memories)).toBe(RANGE);
    completeEvent(s, RANGE); leavePlace(s, RANGE);
    expect(s.memories).toMatchObject({ state: 'done', finished: [FIRST_REST] });
    expect(s.resting).toBe(false);
    expect(s.abilities.chargedSword).toBe(false);
    expect(openPeriod(s, FIRST_REST)).toBe(false);
    expect(openPlaces(s.memories)).toEqual([PEAK]);
    expect(openPeriod(s, 'rest2')).toBe(true);
    expect(placesToChoose(s.memories)).toBe(1);
    expect(s.memories.rewards).toEqual([RANGE, PIER].sort((a, b) => s.memories.rewards.indexOf(a) - s.memories.rewards.indexOf(b)));
    expect(confirmPlaces(s, [RANGE])).toBe(false);
    expect(confirmPlaces(s, [PEAK])).toBe(true);
  });
});

describe('MEMORIES choice', () => {
  const make = () => {
    const save = memoriesSave(); let went = 0, back = 0; const saved: string[] = [];
    const m = new MemoriesMenu(save, { save: (d) => saved.push(JSON.stringify(d.memories)), go: () => { went++; }, back: () => { back++; } });
    const hit = (...a: Action[]) => { m.update(press(...a)); m.update(InputState.EMPTY); };
    for (let i = 0; i < 60; i++) m.update(InputState.EMPTY);
    return { m, save, saved, hit, went: () => went, back: () => back };
  };
  it('takes two different places in the order they were picked, changes freely, and refuses less or more', () => {
    const { m, save, saved, hit, went } = make();
    hit('jump'); expect(m.chosen).toEqual([RANGE]);
    hit('down'); hit('jump'); expect(m.refused?.why).toBe('notYet'); expect(m.crossing).toBeNull();
    hit('left'); hit('jump'); expect(m.chosen).toEqual([]);
    hit('right'); hit('right'); hit('jump'); hit('left'); hit('jump'); expect(m.chosen).toEqual([PEAK, PIER]);
    hit('left'); hit('jump'); expect(m.chosen).toEqual([PEAK, PIER]); expect(m.refused?.why).toBe('full');
    expect(saved).toHaveLength(0); expect(save.memories.state).toBe('select');
    hit('down'); hit('jump'); hit('jump');
    expect(save.memories).toMatchObject({ state: 'visit', chosen: [PEAK, PIER] }); expect(saved).toHaveLength(1);
    for (let i = 0; i < THREAD_CROSS * 60 + 30; i++) m.update(press('jump', 'pause'));
    expect(went()).toBe(1);
  });
  it('ESC goes back once and keeps the period open', () => {
    const { m, save, hit, back } = make();
    hit('jump'); hit('pause'); hit('pause'); m.update(press('jump'));
    expect(back()).toBe(1); expect(save.memories).toMatchObject({ state: 'select', chosen: [] });
  });
});

describe('MEMORIES places', () => {
  it('has the wording of the request, and every picture of every place in the project', () => {
    expect(PLACE_IDS.map((p) => PLACE_INFO[p].kind)).toEqual(['NEW WEAPON — RANGED', 'NEW WEAPON — MELEE', 'NEW TECHNIQUE']);
    for (const p of PLACE_IDS) {
      const s = MEMORY_SCENES[p];
      for (const q of [...s.layers, ...s.things]) { const f = `assets/memories/${p}/${q.src}`; expect(existsSync(f), f).toBe(true); expect([readFileSync(f).readUInt32BE(16), readFileSync(f).readUInt32BE(20)], f).toEqual([q.w, q.h]); }
      expect(existsSync(`assets/memories/${p}/thumbnail.png`)).toBe(true);
      expect(new Set(s.layers.map((l) => l.f)).size).toBeGreaterThanOrEqual(3);
      expect(s.layers.some((l) => l.front)).toBe(true);
      for (const l of s.layers) if (l.drift === undefined) expect(l.w, `${p} ${l.id} reaches the end`).toBeGreaterThanOrEqual(Math.floor(640 + (s.w - 640) * l.f));
      const looks = MEMORY_PLACES[p].spots.filter((q) => !q.main).map((q) => q.id);
      for (const l of looks) expect(TEMP_SCRIPTS[p].looks[l]?.length, `${p} ${l}`).toBeGreaterThan(0);
    }
  });

  for (const id of PLACE_IDS) it(`${id}: from end to end on the ground, slowly, nothing but walking`, () => {
    const s = memoriesSave([id, PLACE_IDS.find((p) => p !== id)!]), v = visit(s, id), p = v.w.player, pl = MEMORY_PLACES[id];
    const all: Action[] = ['attack', 'dash', 'wire', 'jump', 'up', 'down', 'weaponNext', 'weaponPrev'].filter((a) => a !== 'jump') as Action[];
    const slot = v.w.combat.weapon;
    let off = 0, most = 0, prev = p.cx;
    for (const x of [pl.x1 - 14, pl.x0 + 14]) {
      let n = 0;
      while (Math.abs(p.cx - x) > 6 && n++ < 3000) {
        v.tick(1, InputState.of({ held: [x > p.cx ? 'right' : 'left', ...all], pressed: n % 7 ? [] : all }));
        if (!p.grounded) off++;
        most = Math.max(most, Math.abs(p.cx - prev)); prev = p.cx;
        expect(Math.abs(p.box.y + p.box.h - groundAt(pl, p.cx))).toBeLessThan(2);
      }
      expect(Math.abs(p.cx - x)).toBeLessThan(8);
    }
    expect(off).toBe(0);
    expect(most * 60).toBeLessThan(130);
    expect(v.w.combat.weapon).toBe(slot);
    expect(v.w.thread.active).toBe(false);
  });

  for (const id of PLACE_IDS) it(`${id}: every spot answers, the recollection runs in order, the ability is saved with the card, then she can go`, () => {
    const s = memoriesSave([id, PLACE_IDS.find((p) => p !== id)!]), v = visit(s, id), d = v.d;
    const way = MEMORY_PLACES[id].spots.find((q) => q.way)!;
    v.go(way.x); v.tick(1, press('jump'));
    expect(d.phase).toBe('look'); // she does not leave before
    v.talk(() => d.phase === 'free');
    for (const q of MEMORY_PLACES[id].spots.filter((x) => !x.way && !x.main)) {
      v.go(q.x); expect(d.spot?.id).toBe(q.id);
      v.tick(1, press('jump')); expect(d.phase).toBe('look');
      v.talk(() => d.phase === 'free'); expect(v.w.player.grounded).toBe(true);
    }
    v.go(v.main.x); v.tick(1, press('jump'));
    expect(d.phase).toBe('recall');
    const x = v.w.player.cx; let warm = 0, away = 0;
    v.till(() => d.phase !== 'recall', () => { warm = Math.max(warm, d.recall); away = Math.max(away, Math.abs(v.w.cameraFocus!.x - x)); return InputState.of({ held: ['left'], pressed: d.dialogue.view.waiting ? ['jump'] : [] }); });
    expect(v.w.player.cx).toBe(x); // she stands still
    expect(warm).toBe(1); expect(away).toBeGreaterThan(60);
    expect(d.phase).toBe('weave'); expect(d.recall).toBeLessThan(0.05); // back to now before the threads
    expect(v.saved).toHaveLength(0); expect(s.memories.rewards).toEqual([]);
    v.till(() => d.phase === 'card', () => press('jump'));
    expect(v.saved).toHaveLength(1); expect(s.memories.rewards).toEqual([id]);
    expect([s.weapons.ranged.includes('gun'), s.weapons.melee.includes('spear'), s.abilities.chargedSword]).toEqual([id === RANGE, id === PIER, id === PEAK]);
    v.till(() => d.phase === 'free', () => press('jump'));
    v.go(v.main.x); v.tick(1, press('jump')); expect(d.phase).toBe('ask');
    v.tick(1, press('down')); v.tick(1, press('jump')); expect(d.phase).toBe('free');
    v.tick(1, press('jump')); v.tick(1, press('jump')); expect(d.phase).toBe('leaving');
    v.tick(200, press('jump'));
    expect(v.left()).toBe(1); expect(s.memories.visited).toEqual([id]);
    expect(v.saved).toHaveLength(2);
  });

  it('left with the card up: the place is entered again, its ability stays one, she can go at once', () => {
    const s = memoriesSave([RANGE, PIER]); completeEvent(s, RANGE);
    const r = reload(s); expect(currentPlace(r.memories)).toBe(RANGE);
    const v = visit(r, RANGE); expect(v.d.done).toBe(true); expect(v.d.goal).toBeNull();
    v.go(MEMORY_PLACES[RANGE].spots[0].x); v.tick(1, press('jump')); expect(v.d.phase).toBe('ask');
    expect(r.weapons.ranged).toEqual(['needle', 'gun']);
  });
});

describe('MEMORIES and the hideout', () => {
  const base = (s: RaidSave) => {
    const w = new GameWorld(undefined, buildHideoutBaseStage()); let rest = 0;
    const d = new HideoutDirector(w, s, { save: () => undefined, depart: () => null, rest: () => { rest++; } } as unknown as ConstructorParameters<typeof HideoutDirector>[2]);
    const till = (f: () => boolean) => { for (let i = 0; i < 4000 && !f(); i++) w.update(d.dialogue.view.waiting ? press('jump') : InputState.EMPTY); };
    return { w, d, till, rest: () => rest };
  };
  it('the first rest opens the choice once; after it the board is free again and says nothing twice', () => {
    const s = afterStage02Save('complete'), a = base(s);
    a.till(() => a.rest() > 0); expect(a.rest()).toBe(1); expect(s.memories.state).toBe('select');
    const b = base(s); b.till(() => b.d.phase === 'free'); expect(b.rest()).toBe(0); expect(b.d.objective).toContain('MEMORIES');
    const done = memoriesSave([RANGE, PIER], 2), c = base(done);
    c.till(() => c.d.phase === 'talk'); expect(c.d.phase).toBe('talk'); c.till(() => c.d.phase === 'free');
    expect(done.memories.returned).toBe(true); expect(c.rest()).toBe(0);
  });
  it('a save that is not resting never opens it', () => {
    const s = afterStage02Save('complete'); s.resting = false;
    const a = base(s); a.till(() => a.d.phase === 'free'); expect(a.rest()).toBe(0); expect(s.memories.opened).toBe(false);
  });
});
