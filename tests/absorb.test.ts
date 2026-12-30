import { describe, expect, it } from 'vitest';
import { AFFINITY_MUL, AT_ABILITIES, absorb, GRAVITY_FIELD, newAbsorb, parseAbsorb, refillAbsorb } from '../src/config/AtAbilities';
import { MemoryStorage } from '../src/config/Storage';
import type { Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { ATTR_CHANGE } from '../src/gimmicks/AttrObjects';
import type { AttrObjectSpec } from '../src/gimmicks/GimmickData';
import { afterStage02Save, baseSave, memoriesSave, routesSave, stage02Save } from '../src/story/PresetSaves';
import { loadRaidSave, RAID_SAVE_KEY, writeRaidSave } from '../src/story/RaidSave';
import { departRoute } from '../src/story/Routes';
import { gimmickWorld, makeWorld, run, step, until } from './helpers';

/** AT 능력 흡수: the gauge, the two techniques, attributes, what answers to them, the save. Floor y = 400, she stands at x = 200. */
const jump = (w: GameWorld, ticks = 24): void => { run(w, ticks, ['jump'], ['jump']); };
const plunge = (w: GameWorld): void => { step(w, ['down'], ['attack']); };
const spear = (w: GameWorld): void => { w.combat.loadout.equipped.melee = 'spear'; };
const box = (o: Partial<AttrObjectSpec> & Pick<AttrObjectSpec, 'look' | 'attribute' | 'rect'>): AttrObjectSpec => ({ kind: 'attrObject', id: 'o', ...o });
const tick = (w: GameWorld, held: Action[], n = 1): string[] => { const e: string[] = []; for (let i = 0; i < n; i++) { run(w, 1, held); for (const q of w.events) if (q.type === 'object' || q.type === 'technique') e.push(`${q.type}:${q.id}`); } return e; };

describe('special AT', () => {
  it('one amount per ability, 100 at the start, 20 a use, five uses, never below zero, apart from HP and AT', () => {
    const w = makeWorld(), mp = w.player.mp;
    for (let i = 0; i < 5; i++) { expect(w.special.can('gravity')).toBe(true); jump(w); plunge(w); until(w, () => w.combat.state === 'none' && w.player.grounded, 200); expect(w.special.amount('gravity')).toBe(80 - 20 * i); run(w, 10); }
    expect(w.special.amount('flame')).toBe(100);
    expect(w.gravity.count).toBe(5);
    jump(w); plunge(w); until(w, () => w.combat.state === 'none' && w.player.grounded, 200);
    expect(w.special.amount('gravity')).toBe(0);
    expect(w.gravity.count).toBe(5); // came down all the same, without the field
    expect(w.combat.landed!.paid).toBe(false);
    run(w, 1200);
    expect(w.special.amount('gravity')).toBe(0); // nothing comes back by itself
    expect(w.player.mp).toBeGreaterThanOrEqual(mp);
    expect(w.player.hp).toBe(100);
  });
  it('a checkpoint keeps the amount, starting again there brings it back; the save holds that amount', () => {
    const w = gimmickWorld([{ kind: 'checkpoint', id: 'cp', label: '', x: 320, y: 400 }]);
    w.special.use('gravity'); until(w, () => w.gimmicks.activated.has('cp'), 200, ['right']);
    w.special.use('gravity'); w.special.use('gravity'); w.special.use('flame');
    expect(w.special.checkpoint).toMatchObject({ gravity: 80, flame: 100 });
    w.respawn();
    expect([w.special.amount('gravity'), w.special.amount('flame')]).toEqual([80, 100]);
  });
  it('changing the weapon, a healing item, a held button: nothing is refilled or taken twice', () => {
    const w = makeWorld(); jump(w); step(w, ['down'], ['attack']); run(w, 60, ['down', 'attack']); expect(w.special.uses).toBe(1);
    w.combat.equip('spear'); expect(w.special.amount('gravity')).toBe(80);
  });
  it('nothing while she owns nothing: the old air and ground attacks', () => {
    const w = makeWorld(); w.special.load(newAbsorb());
    expect(w.special.owned).toEqual([]);
    jump(w); plunge(w); expect(w.combat.attack!.tech).toBeUndefined();
    until(w, () => w.player.grounded && w.combat.state === 'none', 200); step(w, ['up'], ['attack']); run(w, 1, ['up']); expect(w.combat.attack!.tech).toBeUndefined();
  });
});

describe('내려꽂아 베기', () => {
  for (const id of ['sword', 'spear'] as const) it(`${id}: only in the air, straight down, faster than any fall, a short recovery, then hers again`, () => {
    const w = makeWorld(); if (id === 'spear') spear(w);
    step(w, ['down'], ['attack']); expect(w.combat.attack?.plunge).toBeFalsy(); until(w, () => w.combat.state === 'none', 100); run(w, 20);
    run(w, 26, ['jump', 'right'], ['jump']); step(w, ['down', 'right'], ['attack']);
    expect(w.combat.attack!.id).toBe(`${id}Plunge`);
    run(w, 9, ['right']); const x = w.player.cx; expect(w.player.vel.y).toBe(GRAVITY_FIELD.plunge); expect(GRAVITY_FIELD.plunge).toBeGreaterThan(w.tuning.maxFallSpeed);
    until(w, () => w.player.grounded, 60, ['right']); expect(w.player.cx).toBeCloseTo(x, 1);
    expect(w.gravity.count).toBe(1);
    const still = until(w, () => Math.abs(w.player.vel.x) > 50, 60, ['right']); expect(still).toBeGreaterThan(5); expect(still).toBeLessThan(22);
  });
  it('hits what is under her once; the hit window ends on the floor', () => {
    const w = makeWorld([], [{ kind: 'infiniteDummy', x: 200, y: 400 }]); let hits = 0;
    jump(w, 30); plunge(w); for (let i = 0; i < 80; i++) { step(w); hits += w.events.filter((e) => e.type === 'hit').length; }
    expect(hits).toBe(1);
  });
  it('flyers on the screen come down, lie about two seconds, and fly again; off the screen nothing happens', () => {
    const w = makeWorld([], [{ kind: 'atFlyer', x: 420, y: 250 }, { kind: 'atFlyer', x: 2600, y: 250 }]); w.flags.aiStop = true;
    const [a, far] = w.enemies; jump(w); plunge(w); until(w, () => w.gravity.count > 0, 60);
    expect(w.gravity.last.flyers).toBe(1); expect(far.pull).toBeNull();
    const down = until(w, () => a.feetY > 396, 60); expect(down).toBeGreaterThan(0); expect(down).toBeLessThan(30);
    until(w, () => a.heavy > 0, 10); const lay = until(w, () => a.heavy <= 0, 240); expect(lay).toBeGreaterThan(100); expect(lay).toBeLessThan(135);
    w.flags.aiStop = false; expect(until(w, () => a.feetY < 380, 400)).toBeGreaterThan(0);
  });
  it('over a gap a flyer catches itself instead of falling for ever', () => {
    const w = makeWorld([], [{ kind: 'atFlyer', x: 420, y: 250 }]); w.flags.aiStop = true; const e = w.enemies[0];
    e.box.x = -1400; e.box.y = 200; w.player.box.x = -960; Object.assign(w.camera, { x: -1500, y: 100 });
    w.gravity.trigger(-960, 400); expect(e.pull).toMatchObject({ floor: false }); run(w, 200); expect(e.box.y).toBeLessThan(1500); expect(e.down).toBe(false); expect(e.pull).toBeNull();
  });
  it('walkers grow slow for a moment; the gravity of the world is not touched', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 460, y: 400 }]), g = w.tuning.gravity; jump(w); plunge(w); until(w, () => w.gravity.count > 0, 60);
    expect(w.enemies[0].slowed).toBeGreaterThan(0); expect(w.tuning.gravity).toBe(g); expect(until(w, () => w.enemies[0].slowed <= 0, 200)).toBeLessThan(110);
  });
});

describe('화염 올려베기', () => {
  for (const id of ['sword', 'spear'] as const) it(`${id}: feet on the floor, no step, no projectile, nothing left burning; high over her and ahead`, () => {
    const w = makeWorld([], [{ kind: 'infiniteDummy', x: 238, y: 400 }]); if (id === 'spear') spear(w);
    const x = w.player.cx, y = w.player.feetY; let hits = 0, high = 0;
    step(w, ['up'], ['attack']); expect(w.combat.attack!.id).toBe(`${id}Rise`);
    for (let i = 0; i < 50; i++) { run(w, 1, ['up']); hits += w.events.filter((e) => e.type === 'hit').length; for (const r of w.combat.hitbox.rects) high = Math.max(high, w.player.cy - r.y); expect(w.player.grounded).toBe(true); expect(w.combatSys.projectiles.length).toBe(0); }
    expect([w.player.cx, w.player.feetY]).toEqual([x, y]); expect(hits).toBe(1); expect(high).toBeGreaterThan(100); expect(w.special.amount('flame')).toBe(80); expect(w.special.amount('gravity')).toBe(100);
  });
  it('not in the air, not on a dash, and without the charge ability it is there all the same', () => {
    const w = makeWorld(); w.abilities.chargedSword = false; jump(w); step(w, ['up'], ['attack']); expect(w.combat.attack?.tech).toBeUndefined();
    until(w, () => w.player.grounded && w.combat.state === 'none', 200); run(w, 20);
    run(w, 3, ['right', 'dash'], ['dash']); step(w, ['up', 'right', 'dash'], ['attack']); run(w, 1, ['up', 'right', 'dash']); expect(w.combat.attack?.tech).toBeUndefined();
    until(w, () => w.combat.state === 'none' && w.player.grounded && w.player.move === 'idle', 300); run(w, 30);
    step(w, ['up'], ['attack']); expect(w.combat.attack!.id).toBe('swordRise');
  });
  it('damage by attribute: 2 / 1 / 0.5 / 0, from data; without special AT there is no attribute', () => {
    expect(AFFINITY_MUL).toEqual({ weak: 2, normal: 1, resist: 0.5, immune: 0 });
    const hit = (kind: 'flameDummy' | 'infiniteDummy', paid = true): number => { const w = makeWorld([], [{ kind, x: 238, y: 400 }]); if (!paid) w.special.load({ ...newAbsorb(), owned: ['flame'], gauge: { flame: 10 } }); step(w, ['up'], ['attack']); let d = -1; for (let i = 0; i < 40; i++) { run(w, 1); for (const e of w.events) if (e.type === 'hit') d = e.damage; } return d; };
    expect(hit('infiniteDummy')).toBe(40); expect(hit('flameDummy')).toBe(80); expect(hit('flameDummy', false)).toBe(18);
  });
});

describe('what answers to an attribute', () => {
  const ceiling = box({ look: 'weakCeiling', attribute: 'gravity', rect: { x: 170, y: 180, w: 60, h: 20 } });
  it('a weak ceiling: nothing but a paid field brings it down, with no enemy about; the way is open and stays open', () => {
    const w = gimmickWorld([ceiling]), o = w.gimmicks.attr.get('o')!;
    for (const [held, press] of [[['up'], ['attack']], [[], ['attack']]] as [Action[], Action[]][]) { jump(w, 16); step(w, held, press); until(w, () => w.player.grounded && w.combat.state === 'none', 200); }
    step(w, ['up'], ['wire']); run(w, 60); w.special.load({ ...newAbsorb(), owned: ['gravity'], gauge: { gravity: 0 } });
    until(w, () => w.player.grounded, 200); run(w, 20); jump(w); plunge(w); until(w, () => w.player.grounded, 100); run(w, 60);
    expect(o.phase).toBe('whole'); expect(o.solid.disabled).toBeFalsy();
    w.special.add(100); jump(w); plunge(w); const e = tick(w, [], 80);
    expect(e).toContain('object:o'); expect(o.phase).toBe('going'); run(w, 90); expect(o.solid.disabled).toBe(true); run(w, 60); expect(o.phase).toBe('done');
    w.respawn(); expect(o.phase).toBe('done'); expect(w.player.hp).toBe(100);
    const v = gimmickWorld([ceiling]); v.gimmicks.restore([], [], [], [], [], ['o']); expect(v.gimmicks.attr.get('o')!.solid.disabled).toBe(true);
  });
  it('the rolled ladder comes down and can be climbed', () => {
    const w = gimmickWorld([box({ look: 'ladder', attribute: 'gravity', rect: { x: 290, y: 140, w: 30, h: 16 }, to: { x: 300, y: 150, w: 12, h: 200 } })]);
    jump(w); plunge(w); until(w, () => w.gimmicks.attr.get('o')!.phase === 'done', 200); run(w, 20);
    until(w, () => w.player.cx > 262, 100, ['right']); run(w, 24, ['jump', 'right'], ['jump']); until(w, () => w.player.feetY < 200, 200, ['up', 'right']); expect(w.player.feetY).toBeLessThan(210);
  });
  it('ice, compound, AT matter, waste, rope, heat device: only the burning blow itself; not the plain one, not a charge, not gravity', () => {
    for (const look of ['ice', 'compound', 'atMatter', 'waste', 'heatDevice', 'rope'] as const) {
      const mk = () => gimmickWorld([box({ look, attribute: 'flame', rect: { x: 236, y: 320, w: 24, h: 80 }, ...(look === 'rope' ? { from: { x: 300, y: 200, w: 40, h: 30 }, to: { x: 300, y: 370, w: 40, h: 30 } } : {}) })]);
      const w = mk(), o = w.gimmicks.attr.get('o')!;
      step(w, [], ['attack']); run(w, 60); run(w, 80, ['attack'], ['attack']); run(w, 80); jump(w); plunge(w); run(w, 90);
      w.special.load({ ...newAbsorb(), owned: ['flame'], gauge: { flame: 0 } }); step(w, ['up'], ['attack']); run(w, 60);
      expect(o.phase, look).toBe('whole');
      w.special.add(100); w.player.facing = 1; step(w, ['up'], ['attack']); run(w, 12); expect(o.phase, look).toBe('going');
      run(w, Math.ceil(ATTR_CHANGE[look].end * 60) + 60); expect(o.phase, look).toBe('done'); expect(o.solid.disabled, look).toBe(true);
      if (look === 'rope') expect(o.held!.y).toBe(370);
    }
  });
});

describe('the save', () => {
  it('taken in once: no second gauge, no refill; broken data reads as what it can be', () => {
    const a = absorb(newAbsorb(), 'gravity'); a.gauge.gravity = 40;
    expect(absorb(a, 'gravity')).toBe(a); expect(refillAbsorb(a).gauge).toEqual({ gravity: 100 });
    expect(parseAbsorb(undefined)).toEqual(newAbsorb());
    expect(parseAbsorb({ events: ['gravity', 'x'], gauge: { gravity: 999 } })).toEqual({ opened: true, owned: ['gravity'], gauge: { gravity: 100 }, events: ['gravity'], notice: [] });
    expect(parseAbsorb({ owned: ['flame'], gauge: { flame: 'a' } })).toMatchObject({ events: ['flame'], gauge: { flame: 100 } });
  });
  it('older saves: past STAGE 02 gravity is made up for once, before it nothing is given', () => {
    const load = (s: object, strip: boolean) => { const st = new MemoryStorage(); writeRaidSave(st, s as never); const raw = JSON.parse(st.getItem(RAID_SAVE_KEY)!); if (strip) delete raw.absorb; st.setItem(RAID_SAVE_KEY, JSON.stringify(raw)); return loadRaidSave(st)!; };
    const old = load(routesSave(), true); expect(old.absorb).toMatchObject({ owned: ['gravity'], notice: ['gravity'], gauge: { gravity: 100 } });
    expect(old.routes.contacted).toBe(true);
    expect(load({ ...old, absorb: { ...old.absorb, notice: [] } }, false).absorb).toMatchObject({ owned: ['gravity'], notice: [] });
    expect(load(baseSave(), true).absorb.owned).toEqual([]); expect(load(stage02Save('bossGate'), true).absorb.owned).toEqual([]);
  });
  it('full again on setting out and after a rest, not in between', () => {
    const s = afterStage02Save('complete'); s.absorb.gauge.gravity = 20; const r = routesSave(); r.absorb.gauge.gravity = 20;
    expect(departRoute(r, 'stage03')).toBe(true); expect(r.absorb.gauge.gravity).toBe(100); expect(memoriesSave(['breakwater']).absorb.gauge.gravity).toBe(100);
    expect(Object.values(AT_ABILITIES).every((a) => a.max === 100 && a.cost === 20 && a.start === 100)).toBe(true);
  });
});
