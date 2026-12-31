import { describe, expect, it } from 'vitest';
import { acquire, AT_CAPACITY_START, newAtParts, PARTS, parseAtParts, partsCost, STAGE_AT_ITEMS, stageTally, togglePart, type PartId } from '../src/config/AtParts';
import { AT_ABILITIES } from '../src/config/AtAbilities';
import { fromBehind } from '../src/combat/Carapace';
import { GUARD_LIT } from '../src/combat/CombatSystem';
import { SpecialAt } from '../src/combat/SpecialAt';
import type { GameWorld } from '../src/core/GameWorld';
import { makeWorld, run, step, until } from './helpers';

const NEW = ['phantom', 'carapace', 'superconductor'] as const;
const on = (w: GameWorld, ...p: PartId[]) => { w.parts = new Set(p); };
/** Holds C for `n` ticks. */
const dash = (w: GameWorld, n = 3) => { step(w, ['dash'], ['dash']); for (let i = 1; i < n; i++) step(w, ['dash']); };

describe('STAGE 04 parts: data and save (명세 32, 45)', () => {
  it('costs and names are the ones given; three parts and one core belong to the stage', () => {
    expect(NEW.map((id) => [PARTS[id].name, PARTS[id].code, PARTS[id].cost])).toEqual([['팬텀', 'PHANTOM', 4], ['등딱지', 'CARAPACE', 4], ['AT 초전도', 'AT SUPERCONDUCTOR', 3]]);
    expect(STAGE_AT_ITEMS.stage04).toEqual([...NEW, 'core_biolab']);
    expect(stageTally(newAtParts(), 'stage04')).toEqual({ parts: [0, 3], cores: [0, 1] });
  });
  it('owned at once, never put on by itself, never twice; the capacity holds', () => {
    const s = newAtParts();
    for (const id of NEW) { expect(acquire(s, id)).toBe(true); expect(acquire(s, id)).toBe(false); }
    expect(s.equipped).toEqual([]);
    expect(togglePart(s, 'phantom')).toBe('on'); expect(togglePart(s, 'carapace')).toBe('full');
    acquire(s, 'core_biolab'); expect(s.capacity).toBe(AT_CAPACITY_START + 1);
    expect(togglePart(s, 'superconductor')).toBe('on'); expect(partsCost(s.equipped)).toBe(7);
    expect(parseAtParts(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
  it('a save from before knows nothing of them and stays as it was', () => {
    const old = { owned: ['scanner', 'absorber'], equipped: ['absorber'], cores: ['core_foundry'], capacity: 7, scannerGiven: true, tutorialDone: true };
    expect(parseAtParts(old)).toEqual(old);
  });
});

describe('팬텀 (명세 33)', () => {
  it('hits during a dash on the ground and in the air do nothing at all; without the part they do', () => {
    for (const air of [false, true]) for (const part of [true, false]) {
      const w = makeWorld(); on(w, ...(part ? ['phantom' as const] : []));
      if (air) { step(w, ['jump'], ['jump']); run(w, 14, ['jump']); }
      dash(w); expect(w.player.move).toBe(air ? 'airDash' : 'dash');
      const v = w.player.vel.x, res = w.combatSys.hurtPlayer(20, w.player.cx + 30);
      expect(res).toBe(part ? 'ignored' : 'hit');
      if (part) { expect(w.player.hp).toBe(w.tuning.maxHp); expect(w.player.vel.x).toBe(v); expect(w.player.move).toBe(air ? 'airDash' : 'dash'); }
    }
  });
  it('is over in the very tick the dash is: let go of C, or the longest dash', () => {
    const w = makeWorld(); on(w, 'phantom');
    dash(w, 5); expect(w.player.invulnerable).toBe(true);
    step(w); expect(w.player.move).not.toBe('dash'); expect(w.player.invulnerable).toBe(false);
    expect(w.combatSys.hurtPlayer(20, w.player.cx + 30)).toBe('hit');
  });
  it('neither the time nor the way of a dash changes', () => {
    const way = (p: PartId[]) => { const w = makeWorld(); on(w, ...p); const x = w.player.cx; let n = 0; step(w, ['dash'], ['dash']); while (w.player.move === 'dash') { n++; step(w, ['dash']); } return [n, w.player.cx - x]; };
    expect(way(['phantom'])).toEqual(way([]));
  });
  it('turned round by 리버스 it is the same dash, and as short', () => {
    const w = makeWorld(); on(w, 'phantom', 'reverse');
    step(w, ['dash', 'right'], ['dash', 'right']); let n = 1;
    for (let i = 0; w.player.move === 'dash' && i < 60; i++) { expect(w.player.invulnerable).toBe(true); step(w, ['dash', i % 8 < 4 ? 'left' : 'right'], i % 4 ? [] : [i % 8 < 4 ? 'left' : 'right']); n++; }
    expect(n).toBeLessThan(24); expect(w.player.invulnerable).toBe(false);
  });
  it('a dash attack is covered only as long as the dash it came from', () => {
    const w = makeWorld(); on(w, 'phantom');
    dash(w, 3); step(w, ['dash', 'attack'], ['attack']); step(w, ['dash']);
    expect(w.combat.attack?.kind).toBe('dash'); expect(w.player.invulnerable).toBe(true);
    step(w); expect(w.combat.attack?.kind).toBe('dash'); expect(w.player.invulnerable).toBe(false);
    const v = makeWorld(); on(v, 'phantom'); step(v, ['attack'], ['attack']); expect(v.player.invulnerable).toBe(false);
  });
  it('spikes, lava, falls and presses kill in the middle of a dash', () => {
    const w = makeWorld(); on(w, 'phantom'); dash(w);
    expect(w.combatSys.killPlayer()).toBe(true); expect(w.player.dead).toBe(true);
  });
  it('the wire is no dash', () => { const w = makeWorld(); on(w, 'phantom'); w.player.move = 'wire'; expect(w.player.phasing()).toBe(false); });
});

describe('등딱지 (명세 34)', () => {
  const box = { x: 90, y: 0, w: 20, h: 80 };
  it('place and direction both have to be behind her', () => {
    expect(fromBehind(box, 1, { srcX: 40 })).toBe(true); expect(fromBehind(box, 1, { srcX: 160 })).toBe(false);
    expect(fromBehind(box, -1, { srcX: 160 })).toBe(true); expect(fromBehind(box, -1, { srcX: 40 })).toBe(false);
    // it touches her back but goes the other way; it comes from behind but lands on her front
    expect(fromBehind(box, 1, { srcX: 90, at: { x: 91, y: 40 }, flow: { x: -1, y: 0 } })).toBe(false);
    expect(fromBehind(box, 1, { srcX: 110, at: { x: 109, y: 40 }, flow: { x: 1, y: 0 } })).toBe(false);
    expect(fromBehind(box, 1, { srcX: 90, at: { x: 91, y: 40 }, flow: { x: 1, y: 0.4 } })).toBe(true);
  });
  it('straight from above or below, and what has no direction, is not from behind', () => {
    expect(fromBehind(box, 1, { srcX: 95, at: { x: 95, y: 0 }, flow: { x: 0.1, y: 1 } })).toBe(false);
    expect(fromBehind(box, 1, { srcX: 40, flow: 'all' })).toBe(false);
    expect(fromBehind(box, 1, { srcX: 96, body: { x: 80, y: -60, w: 34, h: 62 } })).toBe(false);
  });
  it('a blow from behind: no HP, no push, no stagger, its own light, as often as it comes; the front is open', () => {
    const w = makeWorld(); on(w, 'carapace'); const p = w.player; p.facing = 1;
    for (let i = 0; i < 6; i++) { w.sounds.length = 0; expect(w.combatSys.hurtPlayer(40, p.cx - 60)).toBe('guarded'); expect([p.hp, p.vel.x, p.move, p.invuln, p.guardLit]).toEqual([w.tuning.maxHp, 0, 'idle', 0, GUARD_LIT]); run(w, 20); }
    expect(w.combatSys.hurtPlayer(20, p.cx + 60)).toBe('hit'); expect(p.hp).toBe(w.tuning.maxHp - 20);
  });
  it('turns with her at once', () => {
    const w = makeWorld(); on(w, 'carapace'); const p = w.player; p.facing = -1;
    expect(w.combatSys.hurtPlayer(20, p.cx + 60)).toBe('guarded'); p.facing = 1; expect(w.combatSys.hurtPlayer(20, p.cx + 60)).toBe('hit');
  });
  it('shots from behind break on it, shots from ahead hit; needs neither special AT nor AT', () => {
    for (const side of [-1, 1]) {
      const w = makeWorld(); on(w, 'carapace'); const p = w.player; p.facing = 1; const mp = p.mp, sp = w.special.amount('gravity');
      const q = w.combatSys.enemyShot('bullet', p.cx + side * 60, p.cy, -side * 300, 0, 30, 3, 2); run(w, 30);
      expect(q.dead).toBe(true); expect(p.hp).toBe(w.tuning.maxHp - (side > 0 ? 30 : 0)); expect(w.special.amount('gravity')).toBe(sp); expect(p.mp).toBeGreaterThanOrEqual(mp);
    }
  });
  it('kills it cannot stop; in a dash of 팬텀 it is not even asked', () => {
    const w = makeWorld(); on(w, 'carapace', 'phantom'); w.player.facing = 1; dash(w);
    expect(w.combatSys.hurtPlayer(20, w.player.cx - 60)).toBe('ignored'); expect(w.player.guardLit).toBe(0);
    expect(w.combatSys.killPlayer()).toBe(true);
  });
  it('with 충격 완충기: from ahead the damage stays, only the push is gone', () => {
    const w = makeWorld(); on(w, 'carapace', 'absorber'); w.player.facing = 1;
    w.combatSys.hurtPlayer(20, w.player.cx + 50); expect([w.player.hp, w.player.vel.x, w.player.move]).toEqual([w.tuning.maxHp - 20, 0, 'hurt']);
  });
  it('is nothing in the way: she fits where she fits without it', () => { const w = makeWorld(); const b = { ...w.player.box }; on(w, 'carapace'); run(w, 2); expect([w.player.box.w, w.player.box.h]).toEqual([b.w, b.h]); });
});

describe('AT 초전도 (명세 35)', () => {
  it('halves what every technique takes, in one place; the base costs stay', () => {
    for (const id of Object.keys(AT_ABILITIES) as (keyof typeof AT_ABILITIES)[]) {
      const s = new SpecialAt(), base = AT_ABILITIES[id].cost, full = s.amount(id); expect(s.cost(id)).toBe(base);
      s.share = () => 0.5; expect(s.cost(id)).toBe(Math.ceil(base / 2)); expect(AT_ABILITIES[id].cost).toBe(base);
      s.use(id); expect(s.amount(id)).toBe(full - Math.ceil(base / 2)); expect(s.max(id)).toBe(AT_ABILITIES[id].max);
    }
  });
  it('20→10, 30→15, 40→20, 50→25; odd ones round up, nothing is ever free', () => {
    const s = new SpecialAt(); s.share = () => 0.5; const was = AT_ABILITIES.gravity.cost, a = AT_ABILITIES.gravity as { cost: number };
    try { for (const [b, c] of [[20, 10], [30, 15], [40, 20], [50, 25], [15, 8], [1, 1]]) { a.cost = b; expect(s.cost('gravity')).toBe(c); } } finally { a.cost = was; }
  });
  it('what is enough is measured by the halved cost, and only while it is worn', () => {
    const w = makeWorld(); const half = Math.ceil(AT_ABILITIES.gravity.cost / 2);
    while (w.special.can('gravity')) w.special.use('gravity');
    w.special.load({ owned: ['gravity', 'flame'], gauge: { gravity: half, flame: half } } as never);
    expect(w.special.can('gravity')).toBe(false); on(w, 'superconductor'); expect(w.special.can('gravity')).toBe(true);
    expect(w.special.use('gravity')).toBe(true); expect(w.special.amount('gravity')).toBe(0); expect(w.special.use('gravity')).toBe(false);
  });
});

describe('combinations (명세 46): nothing adds up to no hurt at all, no dash without end', () => {
  /** In the air, the air dash used, a wall 300 px to the right, the wire holding. */
  const onWire = (...p: PartId[]): GameWorld => {
    const w = makeWorld([{ x: 560, y: 0, w: 20, h: 400 }]); on(w, ...p); run(w, 5); step(w, ['jump'], ['jump']); run(w, 14, ['jump']); w.player.airDashesLeft = 0;
    step(w, ['right', 'wire'], ['wire']); until(w, () => w.thread.phase === 'travel', 10); return w;
  };
  it('팬텀 + 리프레시: one more air dash per wire, as long as any other, and open to blows between them', () => {
    const w = onWire('phantom', 'refresh'); expect(w.player.airDashesLeft).toBe(1);
    expect(w.player.invulnerable).toBe(false); // the wire itself covers nothing
    const long = (p: PartId[]): number => { const v = makeWorld(); on(v, ...p); step(v, ['jump'], ['jump']); run(v, 14, ['jump']); step(v, ['dash'], ['dash']); let n = 0; while (v.player.move === 'airDash') { n++; step(v, ['dash']); } expect(v.player.invulnerable).toBe(false); step(v, [], []); step(v, ['dash'], ['dash']); expect(v.player.move).not.toBe('airDash'); return n; };
    expect(long(['phantom', 'refresh'])).toBe(long([]));
  });
  it('팬텀 + 리프레시 + 릴리스: off the wire into one covered dash, and no second one out of the same wire', () => {
    const w = onWire('phantom', 'refresh', 'release'); run(w, 2, ['right']); step(w, ['right', 'dash'], ['dash']);
    expect(w.player.move).toBe('airDash'); expect(w.player.airDashesLeft).toBe(0); expect(w.player.invulnerable).toBe(true);
    step(w, ['right']); expect(w.player.invulnerable).toBe(false); expect(w.combatSys.hurtPlayer(20, w.player.cx + 40)).toBe('hit');
  });
  it('팬텀 + 릴리스: jumping off the wire is no dash', () => {
    const w = onWire('phantom', 'release'); run(w, 2, ['right']); step(w, ['jump'], ['jump']);
    expect(w.thread.phase).toBe('idle'); expect(w.player.invulnerable).toBe(false);
  });
  it('AT 초전도: 중력 낙하 베기 and 화염 올려베기 take half, once, when they are struck', () => {
    for (const [id, air] of [['gravity', true], ['flame', false]] as const) for (const part of [false, true]) {
      const w = makeWorld(); on(w, ...(part ? ['superconductor' as const] : [])); w.special.load({ owned: ['gravity', 'flame'], gauge: { gravity: 100, flame: 100 } } as never);
      if (air) { step(w, ['jump'], ['jump']); run(w, 16, ['jump']); step(w, ['down', 'attack'], ['attack']); } else step(w, ['up', 'attack'], ['attack']);
      run(w, 60, []); expect(w.special.amount(id), `${id} ${part}`).toBe(100 - (part ? AT_ABILITIES[id].cost / 2 : AT_ABILITIES[id].cost));
      expect(w.special.amount(id === 'gravity' ? 'flame' : 'gravity')).toBe(100);
    }
  });
});
