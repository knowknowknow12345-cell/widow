import { readFileSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { MEMORY_PLACES, MEMORY_SCENES, buildMemoryStage, groundAt } from '../src/stages/MemoryStages';
import { FIRST_REST, completeEvent, confirmPlace, currentPlace, leavePlace, newMemories, openNextPeriod, openPlaces, parseMemories, periodId, placeState } from '../src/story/Memories';
import { MemoriesMenu, THREAD_CROSS } from '../src/story/MemoriesMenu';
import { PLACE_IDS, PLACE_INFO, TEMP_LOOKS, type PlaceId } from '../src/story/MemoriesText';
import { MEMORY_LOOKS, MEMORY_MOTIONS, MemoryActor, type MemoryClip } from '../src/animation/MemoryActor';
import { EXTRAS, MemoryCrew } from '../src/story/MemoryPeople';
import { MEMORY_SCENARIOS, PAST_NAME, type MemoryBeat } from '../src/story/MemoryScenes';
import { SKIP_HOLD } from '../src/story/SkipHold';
import { STANDINGS } from '../src/config/Standings';
import WANTED from './fixtures/memory_dialogue.json';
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

  it('keeps the period, its one place and the record; there is no list of choices; broken values fall back', () => {
    const s = memoriesSave([PEAK], RANGE);
    expect(reload(s).memories).toEqual(s.memories);
    expect(s.memories).toEqual({ opened: 2, period: 'rest2', state: 'visit', place: RANGE, consumed: false, finished: [FIRST_REST], visited: [PEAK], recalled: [PEAK], rewards: [PEAK], returnTo: 'base', returned: false });
    expect(parseMemories({ opened: 1, state: 'visit', period: 'rest1', place: 'moon' })).toMatchObject({ state: 'select', place: null });
    expect(parseMemories({ opened: 1, state: 'visit', place: RANGE }).state).toBe('none');
    expect(parseMemories({ opened: 1, state: 'visit', period: 'rest1', place: RANGE, finished: ['rest1'] }).state).toBe('done'); // a used period stays used
    expect(parseMemories('x')).toEqual(newMemories());
  });

  it('one period is one place and one ability; it is used up by going back, and the next one opens only by the story', () => {
    const s = afterStage02Save('complete');
    expect(openNextPeriod(s)).toBe(true);
    expect(openNextPeriod(s)).toBe(false); // one is running
    expect(confirmPlace(s, PIER)).toBe(true);
    for (const p of PLACE_IDS) expect(confirmPlace(s, p)).toBe(false); // for good
    expect(completeEvent(s, RANGE)).toBe(false); // not there
    expect(leavePlace(s, PIER)).toBe(false); // not before the recollection
    expect(completeEvent(s, PIER)).toBe(true);
    expect(completeEvent(s, PIER)).toBe(false);
    expect([s.weapons.melee, s.weapons.ranged, s.abilities.chargedSword]).toEqual([['sword', 'spear'], ['needle'], false]);
    expect(currentPlace(s.memories)).toBe(PIER); // she may stay
    expect(leavePlace(s, PIER)).toBe(true);
    expect(leavePlace(s, PIER)).toBe(false);
    expect(s.memories).toMatchObject({ state: 'done', consumed: true, finished: [FIRST_REST], opened: 1 });
    expect(s.resting).toBe(false);
    for (const q of [s, reload(s), reload(reload(s))]) { expect(openNextPeriod(q)).toBe(false); expect(currentPlace(q.memories)).toBeNull(); for (const p of PLACE_IDS) expect(confirmPlace(q, p)).toBe(false); }
    // a later scene lets her rest again
    s.resting = true;
    expect(openNextPeriod(s)).toBe(true);
    expect(s.memories).toMatchObject({ period: periodId(2), opened: 2, state: 'select', place: null });
    expect(openPlaces(s.memories)).toEqual([RANGE, PEAK]);
    expect(placeState(s.memories, PIER)).toBe('done');
    expect(confirmPlace(s, PIER)).toBe(false);
    expect(confirmPlace(s, PEAK)).toBe(true); completeEvent(s, PEAK); leavePlace(s, PEAK);
    expect(s.abilities.chargedSword).toBe(true); expect(s.weapons.ranged).toEqual(['needle']);
    expect(openPlaces(s.memories)).toEqual([RANGE]); // the last one is kept for later: the number of periods is not limited
    s.resting = true; expect(openNextPeriod(s)).toBe(true); confirmPlace(s, RANGE); completeEvent(s, RANGE); leavePlace(s, RANGE);
    s.resting = true; expect(openNextPeriod(s)).toBe(false); // nothing left to remember
    expect(placeState(newMemories(), RANGE, 2)).toBe('locked'); // a place added for later periods
  });

  it('saves of the two-place version lose nothing and gain nothing', () => {
    const old = (m: object, f: (d: Record<string, never>) => void = () => undefined): RaidSave => {
      const k = store(), d = JSON.parse(JSON.stringify(afterStage02Save('complete'))); d.memories = { opened: true, period: 'rest1', finished: [], state: 'select', chosen: [], events: [], visited: [], rewards: [], returnTo: 'base', returned: false, ...m }; f(d as Record<string, never>);
      k.setItem(RAID_SAVE_KEY, JSON.stringify(d)); return loadRaidSave(k)!;
    };
    expect(old({}).memories).toMatchObject({ state: 'select', place: null, opened: 1 });
    expect(old({ state: 'visit', chosen: [PIER, PEAK] }).memories).toMatchObject({ state: 'visit', place: PIER }); // the first of the two
    const half = old({ state: 'visit', chosen: [PIER, PEAK], events: [PIER], visited: [PIER], rewards: [PIER] }); // on the second one
    expect(half.memories).toMatchObject({ state: 'done', finished: ['rest1'], rewards: [PIER], consumed: true });
    expect(half.resting).toBe(false); expect(openNextPeriod(half)).toBe(false);
    const both = old({ state: 'done', finished: ['rest1'], chosen: [PIER, PEAK], events: [PIER, PEAK], visited: [PIER, PEAK], rewards: [PIER, PEAK], returned: true });
    expect(both.memories).toMatchObject({ opened: 2, state: 'done', rewards: [PIER, PEAK], returned: true });
    expect(openPlaces(both.memories)).toEqual([RANGE]);
  });
});

describe('MEMORIES choice', () => {
  const make = (save = memoriesSave([], null)) => {
    let went = 0, back = 0; const saved: string[] = [];
    const m = new MemoriesMenu(save, { save: (d) => saved.push(JSON.stringify(d.memories)), go: () => { went++; }, back: () => { back++; } });
    const hit = (...a: Action[]) => { m.update(press(...a)); m.update(InputState.EMPTY); };
    for (let i = 0; i < 60; i++) m.update(InputState.EMPTY);
    return { m, save, saved, hit, went: () => went, back: () => back };
  };
  it('one place at a time: another takes its place, a question comes before it is for good', () => {
    const { m, save, saved, hit, went } = make();
    hit('down'); hit('jump'); expect(m.refused?.why).toBe('notYet'); expect(m.ask).toBeNull();
    hit('up'); hit('jump'); expect(m.chosen).toBe(RANGE);
    hit('right'); hit('jump'); expect(m.chosen).toBe(PIER);
    hit('right'); hit('jump'); expect(m.chosen).toBe(PEAK);
    hit('down'); hit('jump'); expect(m.ask).toBe(0);
    hit('down'); hit('jump'); expect([m.ask, m.crossing, m.chosen]).toEqual([null, null, PEAK]); // thinks again
    hit('jump'); hit('pause'); expect(m.ask).toBeNull();
    expect(saved).toHaveLength(0); expect(save.memories).toMatchObject({ state: 'select', place: null });
    hit('jump'); hit('jump');
    expect(save.memories).toMatchObject({ state: 'visit', place: PEAK }); expect(saved).toHaveLength(1);
    for (let i = 0; i < THREAD_CROSS * 60 + 30; i++) m.update(press('jump', 'pause'));
    expect(went()).toBe(1); expect(saved).toHaveLength(1);
  });
  it('a visited place is shown as done and cannot be picked; the others can', () => {
    const { m, hit } = make(memoriesSave([RANGE], null));
    expect(m.cursor).toBe(1); expect(PLACE_IDS.map((p) => m.stateOf(p))).toEqual(['done', 'open', 'open']);
    hit('left'); hit('jump'); expect(m.chosen).toBeNull(); expect(m.refused?.why).toBe('done');
    hit('right'); hit('jump'); expect(m.chosen).toBe(PIER);
  });
  it('ESC goes back once and keeps the period open', () => {
    const { m, save, hit, back } = make();
    hit('jump'); hit('pause'); hit('pause'); m.update(press('jump'));
    expect(back()).toBe(1); expect(save.memories).toMatchObject({ state: 'select', place: null, consumed: false });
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
      const looks = MEMORY_PLACES[p].spots.filter((q) => !q.main && !q.back).map((q) => q.id);
      for (const l of looks) expect(TEMP_LOOKS[p][l]?.length, `${p} ${l}`).toBeGreaterThan(0);
    }
  });

  for (const id of PLACE_IDS) it(`${id}: from end to end on the ground, slowly, nothing but walking`, () => {
    const s = memoriesSave([], id), v = visit(s, id), p = v.w.player, pl = MEMORY_PLACES[id];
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
    const s = memoriesSave([], id), v = visit(s, id), d = v.d;
    const way = MEMORY_PLACES[id].spots.find((q) => q.way)!;
    v.go(way.x); v.tick(1, press('jump'));
    expect(d.phase).toBe('look'); // she does not leave before
    v.talk(() => d.phase === 'free');
    for (const q of MEMORY_PLACES[id].spots.filter((x) => !x.way && !x.main && !x.back)) {
      v.go(q.x); expect(d.spot?.id).toBe(q.id);
      v.tick(1, press('jump')); expect(d.phase).toBe('look');
      v.talk(() => d.phase === 'free'); expect(v.w.player.grounded).toBe(true);
    }
    v.go(v.main.x); v.tick(1, press('jump'));
    expect(d.phase).toBe('recall');
    const said: string[][] = [], near = () => { const l = d.dialogue.view; if (l.waiting) said.push([l.speakerName, l.text]); };
    let warm = 0, away = 0, faint = 1;
    v.till(() => d.phase !== 'recall', () => {
      near(); warm = Math.max(warm, d.recall); faint = Math.min(faint, d.crowd);
      if (d.recall === 1) { away = Math.max(away, Math.abs(v.w.cameraFocus!.x - v.w.player.cx)); expect(Math.abs(v.w.player.cx - d.place.stand)).toBeLessThan(6); expect(v.w.player.vel.x).toBe(0); }
      return InputState.of({ held: ['left', 'attack'], pressed: d.dialogue.view.waiting ? ['jump'] : ['attack', 'wire'] }); // she stands still, whatever is pressed
    }, 20000);
    expect(said).toEqual(WANTED[id]); // word for word, in order, under the right names
    expect(warm).toBe(1); expect(faint).toBeLessThan(0.3); expect(away).toBeGreaterThan(60);
    expect(d.phase).toBe('weave'); expect(d.recall).toBeLessThan(0.05); // back to now before the threads
    expect([d.past.him.seen, d.past.her.seen, d.chairs.length]).toEqual([0, 0, 0]);
    expect(v.saved).toHaveLength(0); expect(s.memories.rewards).toEqual([]);
    v.till(() => d.phase === 'card', () => press('jump'));
    expect(v.saved).toHaveLength(1); expect(s.memories).toMatchObject({ rewards: [id], visited: [id], recalled: [id], consumed: false });
    expect([s.weapons.ranged.includes('gun'), s.weapons.melee.includes('spear'), s.abilities.chargedSword]).toEqual([id === RANGE, id === PIER, id === PEAK]);
    v.till(() => d.phase === 'free', () => press('jump'));
    v.tick(150); expect(d.crowd).toBe(1); expect(v.w.player.scriptUpper).toBeNull();
    // again, for its own sake: nothing is given twice; and it can be left out
    v.go(v.main.x); v.tick(1, press('jump')); expect(d.phase).toBe('recall');
    v.tick(60); v.tick(SKIP_HOLD * 60 + 4, InputState.of({ held: ['dash'] })); expect(d.phase).toBe('free');
    expect(v.saved).toHaveLength(1);
    v.tick(150); expect([d.recall, d.past.him.seen, d.crowd]).toEqual([0, 0, 1]);
    // the way back
    v.go(MEMORY_PLACES[id].spots.find((q) => q.back)!.x); v.tick(1, press('jump')); expect(d.phase).toBe('ask');
    v.tick(1, press('down')); v.tick(1, press('jump')); expect(d.phase).toBe('free'); expect(s.memories.state).toBe('visit');
    v.tick(1, press('jump')); v.tick(1, press('jump')); expect(d.phase).toBe('leaving');
    v.tick(200, press('jump'));
    expect(v.left()).toBe(1); expect(s.memories).toMatchObject({ state: 'done', consumed: true }); expect(s.resting).toBe(false);
    expect(v.saved).toHaveLength(2);
  });

  it('left out by holding C: the ability is given all the same, once', () => {
    const s = memoriesSave([], PEAK), v = visit(s, PEAK), d = v.d;
    v.go(v.main.x); v.tick(1, press('jump'));
    v.till(() => d.past.her.seen === 1, () => (d.dialogue.view.waiting ? press('jump') : InputState.EMPTY));
    v.tick(SKIP_HOLD * 60 + 4, InputState.of({ held: ['dash'] })); expect(d.phase).toBe('weave');
    v.till(() => d.phase === 'card'); expect(s.memories.rewards).toEqual([PEAK]); expect(v.saved).toHaveLength(1);
    v.till(() => d.phase === 'free', () => press('jump')); expect(v.w.player.scriptUpper).toBeNull(); expect(d.light).toBeNull();
  });

  it('left with the card up: the place is entered again, its ability stays one, she can go at once', () => {
    const s = memoriesSave([], RANGE); completeEvent(s, RANGE);
    const r = reload(s); expect(currentPlace(r.memories)).toBe(RANGE);
    const v = visit(r, RANGE); expect(v.d.done).toBe(true); expect(v.d.goal).toBeNull();
    v.go(MEMORY_PLACES[RANGE].spots[0].x); v.tick(1, press('jump')); expect(v.d.phase).toBe('ask');
    expect(r.weapons.ranged).toEqual(['needle', 'gun']);
  });
});

describe('MEMORIES people', () => {
  const clips = Object.keys(MEMORY_MOTIONS) as MemoryClip[];
  it('the number, the figures and the clips are there, all on joints; the past has a front and a back', () => {
    expect(EXTRAS.breakwater.length).toBeGreaterThanOrEqual(6); expect(EXTRAS.breakwater.length).toBeLessThanOrEqual(10);
    expect(EXTRAS.mountain_observatory.length).toBeGreaterThanOrEqual(6); expect(EXTRAS.mountain_observatory.length).toBeLessThanOrEqual(10);
    expect(EXTRAS.shooting_range.length).toBeGreaterThanOrEqual(5); expect(EXTRAS.shooting_range.length).toBeLessThanOrEqual(8);
    for (const p of PLACE_IDS) for (const e of EXTRAS[p]) {
      expect(e.alpha).toBeGreaterThanOrEqual(0.5); expect(e.alpha).toBeLessThanOrEqual(0.7);
      const l = MEMORY_LOOKS[e.look].look;
      for (const j of ['Head', 'Torso', 'Pelvis', 'UpperArmNear', 'ForearmNear', 'HandNear', 'UpperArmFar', 'ForearmFar', 'HandFar', 'ThighNear', 'ShinNear', 'FootNear', 'ThighFar', 'ShinFar', 'FootFar']) expect(l.joints.some((q) => q[0] === j), `${e.look} ${j}`).toBe(true);
      for (const [c] of e.routine ?? []) expect(clips).toContain(c);
      if (e.range) expect(l.view).toBe('back'); // shooters always face the targets
    }
    for (const id of ['husband', 'husband_back', 'husband_range', 'past_widow', 'past_widow_back', 'past_widow_range']) expect(MEMORY_LOOKS[id]).toBeDefined();
    const beats = PLACE_IDS.flatMap((p) => [...MEMORY_SCENARIOS[p].before, ...MEMORY_SCENARIOS[p].past, ...MEMORY_SCENARIOS[p].after]) as MemoryBeat[];
    for (const b of beats) {
      if ('set' in b) for (const c of Object.values(b.set)) if (c!.clip) expect(clips).toContain(c!.clip);
      if (!('line' in b)) continue;
      const c = STANDINGS[b.line.speaker]; expect(c).toBeDefined(); // the names and faces exist
      if (b.line.name === PAST_NAME) expect(c.eras.past.expressions[b.line.expression!], b.line.text).toBeDefined();
    }
  });

  for (const id of PLACE_IDS) it(`${id}: three minutes among them: nobody jumps, floats or walks through the ground, and they do not move in step`, () => {
    const crew = new MemoryCrew(id), place = MEMORY_PLACES[id], actors = crew.all.map((e) => new MemoryActor(e.look)), did = crew.all.map(() => new Set<string>()), last = crew.all.map((e) => e.x);
    let shots = 0, off = 0; const at: number[] = [];
    for (let t = 0; t < 180 * 60; t++) {
      crew.update(1 / 60, () => { shots++; at.push(t); });
      crew.all.forEach((e, i) => {
        did[i].add(e.clip);
        expect(Math.abs(e.x - last[i])).toBeLessThan(0.5); last[i] = e.x; // slower than she is
        if (t % 5) return;
        const y = groundAt(place, e.x);
        actors[i].update(5 / 60, { clip: e.clip, u: e.u, seat: e.seat, time: t / 60, rise: e.def.y ? undefined : (dx) => groundAt(place, e.x + dx * e.facing) - y });
        if (e.seat !== undefined || e.def.y) return;
        const lows = (['Near', 'Far'] as const).map((s) => { const f = actors[i].rig.bone(`Foot${s}`).world, p = f.apply(2, 5); return p.y - (actors[i].look.view === 'back' ? 0 : groundAt(place, e.x + p.x * e.facing) - y); });
        expect(Math.max(...lows), `${e.look} ${e.clip}`).toBeLessThan(6); // not into the ground
        if (Math.max(...lows) < -6) off++;
      });
    }
    expect(off).toBe(0);
    crew.all.forEach((e, i) => { if (e.def.beside === undefined && (e.def.routine?.length ?? 0) > 1) expect(did[i].size, e.look).toBeGreaterThan(1); });
    if (id !== RANGE) return;
    expect(shots).toBeGreaterThan(60);
    expect(new Set(at).size).toBeGreaterThan(at.length * 0.95); // each in his own time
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
    const done = memoriesSave([RANGE]), c = base(done);
    c.till(() => c.d.phase === 'talk'); expect(c.d.phase).toBe('talk'); c.till(() => c.d.phase === 'free');
    expect(done.memories.returned).toBe(true); expect(c.rest()).toBe(0);
    // back in the main story: neither the day after nor a reload opens the second one by itself
    const e = base(reload(done)); e.till(() => e.d.phase === 'free'); expect(e.rest()).toBe(0); expect(e.d.save.memories.opened).toBe(1);
    // a later scene that ends in a rest does
    const later = reload(done); later.resting = true;
    const f = base(later); f.till(() => f.rest() > 0); expect(later.memories).toMatchObject({ opened: 2, state: 'select', rewards: [RANGE] });
  });
  it('a save that is not resting never opens it', () => {
    const s = afterStage02Save('complete'); s.resting = false;
    const a = base(s); a.till(() => a.d.phase === 'free'); expect(a.rest()).toBe(0); expect(s.memories.opened).toBe(0);
  });
});
