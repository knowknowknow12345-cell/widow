import { describe, expect, it } from 'vitest';
import { acquire, AT_CAPACITY_START, hasItem, newAtParts, parseAtParts, PART_IDS, PARTS, partsCost, SCANNER, STAGE_AT_ITEMS, stageTally, togglePart, type PartId } from '../src/config/AtParts';
import type { KeyValueStorage } from '../src/config/Storage';
import { InputState } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { Scanner } from '../src/gimmicks/Scanner';
import { loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave } from '../src/story/RaidSave';
import { makeWorld, run, step, until } from './helpers';

const on = (w: GameWorld, ...ids: PartId[]): GameWorld => { w.parts = new Set(ids); return w; };
const store = (): KeyValueStorage => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v); } } as KeyValueStorage; };

describe('AT parts: data and loadout', () => {
  it('has the eight parts of the spec with their costs, and nothing else', () => {
    expect(Object.fromEntries(PART_IDS.map((id) => [id, PARTS[id].cost]))).toEqual({ scanner: 1, deflector: 3, ricochet: 2, refresh: 3, repeater: 2, reverse: 1, release: 2, gill: 3, absorber: 3, accelerator: 2, recycler: 2, phantom: 4, carapace: 4, superconductor: 3 }); // the last three: STAGE 04 명세 32–35
    expect(JSON.stringify(PARTS).toLowerCase()).not.toMatch(/infinity|afterimage|인피니티|애프터이미지/);
    const s2 = STAGE_AT_ITEMS.stage02;
    expect(s2).toHaveLength(8);
    expect(s2).not.toContain('scanner');
    expect(s2.filter((i) => i.startsWith('core_'))).toHaveLength(1);
  });

  it('owns once, equips within the capacity, takes off at any time', () => {
    const s = newAtParts();
    expect(togglePart(s, 'scanner')).toBe('none');
    for (const id of ['scanner', 'deflector', 'ricochet', 'gill'] as const) { expect(acquire(s, id)).toBe(true); expect(acquire(s, id)).toBe(false); }
    expect(s.owned).toHaveLength(4);
    expect(s.equipped).toEqual([]); // never put on by itself
    expect([togglePart(s, 'scanner'), togglePart(s, 'deflector'), togglePart(s, 'ricochet')]).toEqual(['on', 'on', 'on']);
    expect(partsCost(s.equipped)).toBe(6);
    expect(togglePart(s, 'gill')).toBe('full');
    expect(s.equipped).toHaveLength(3);
    expect(togglePart(s, 'deflector')).toBe('off');
    expect(togglePart(s, 'gill')).toBe('on');
    expect(partsCost(s.equipped)).toBe(6);
  });

  it('a core adds one for good, once; the wire master loadout (7) needs it', () => {
    const s = newAtParts();
    for (const id of ['refresh', 'repeater', 'release'] as const) acquire(s, id);
    expect([togglePart(s, 'refresh'), togglePart(s, 'repeater'), togglePart(s, 'release')]).toEqual(['on', 'on', 'full']);
    expect(acquire(s, 'core_cheonhang')).toBe(true);
    expect(acquire(s, 'core_cheonhang')).toBe(false);
    expect(s.capacity).toBe(AT_CAPACITY_START + 1);
    expect(togglePart(s, 'release')).toBe('on');
    expect(stageTally(s, 'stage02')).toEqual({ parts: [3, 7], cores: [1, 1] });
  });

  it('survives the save; broken, doubled and overfull data is put right', () => {
    const st = store(), s = newRaidSave();
    acquire(s.atParts, 'scanner'); acquire(s.atParts, 'gill'); acquire(s.atParts, 'core_cheonhang'); togglePart(s.atParts, 'gill');
    writeRaidSave(st, s);
    expect(loadRaidSave(st)!.atParts).toEqual(s.atParts);
    const p = parseAtParts({ owned: ['gill', 'gill', 'infinity', 'deflector', 'refresh', 3], equipped: ['gill', 'gill', 'deflector', 'refresh', 'scanner'], cores: ['core_cheonhang', 'core_cheonhang', 'core_x'], capacity: 99 });
    expect(p).toMatchObject({ owned: ['gill', 'deflector', 'refresh'], equipped: ['gill', 'deflector'], capacity: 7, cores: ['core_cheonhang'], scannerGiven: false });
  });

  it('a save from before the parts loads with everything it had, and no parts yet', () => {
    const st = store(), s = newRaidSave() as unknown as Record<string, unknown>;
    delete s.atParts;
    s.interlude01 = 'stage02Ready';
    s.stage02 = { active: true, beacon: 'crane', beacons: ['gate', 'crane'], records: ['recYard'], wireEvent: true };
    st.setItem(RAID_SAVE_KEY, JSON.stringify(s));
    const l = loadRaidSave(st)!;
    expect(l.atParts).toEqual(newAtParts());
    expect(l.stage02).toMatchObject({ beacon: 'crane', records: ['recYard'], openingSeen: true }); // no opening in the middle of a mission
    s.stage02 = {};
    st.setItem(RAID_SAVE_KEY, JSON.stringify(s));
    expect(loadRaidSave(st)!.stage02.openingSeen).toBe(false);
  });

  it('a save with the removed part has the new one in its place: owned, worn, taken, once', () => {
    const old = { owned: ['scanner', 'steel_grip', 'release'], equipped: ['steel_grip', 'release'], cores: ['core_cheonhang'], capacity: 7, scannerGiven: true, tutorialDone: true };
    const st = store(), s = newRaidSave() as unknown as Record<string, unknown>;
    s.atParts = old;
    st.setItem(RAID_SAVE_KEY, JSON.stringify(s));
    const l = loadRaidSave(st)!;
    expect(l.atParts).toEqual({ ...old, owned: ['scanner', 'reverse', 'release'], equipped: ['reverse', 'release'] });
    expect(partsCost(l.atParts.equipped)).toBe(3);
    expect(hasItem(l.atParts, 'reverse')).toBe(true); // so it does not lie in the stage again
    expect(acquire(l.atParts, 'reverse')).toBe(false);
    expect(stageTally(l.atParts, 'stage02')).toEqual({ parts: [2, 7], cores: [1, 1] });
    writeRaidSave(st, l);
    expect(loadRaidSave(st)!.atParts).toEqual(l.atParts);
    expect(parseAtParts({ owned: ['steel_grip', 'reverse'], equipped: ['reverse', 'steel_grip'] })).toMatchObject({ owned: ['reverse'], equipped: ['reverse'] });
    expect(parseAtParts({ owned: ['steel_grip'] })).toMatchObject({ owned: ['reverse'], equipped: [] });
    expect(parseAtParts({ owned: ['toString', 'scanner'] }).owned).toEqual(['scanner']);
    expect(hasItem(parseAtParts({ owned: ['scanner'] }), 'reverse')).toBe(false);
  });
});

/** Enemy bullet flying at her from the right. */
const shoot = (w: GameWorld, kind: 'bullet' | 'pellet' | 'orb' | 'energy', dx = 70, dy = 0): void => {
  const p = w.player, e = { id: 99 } as never;
  w.combatSys.spawnEnemyProjectile(e, kind, p.cx + dx, p.cy + dy, -300, 0, 20, 2, 3);
};

describe('AT parts: effects', () => {
  it('deflector: a live blade cuts common shots, nothing else and never without it', () => {
    for (const [parts, kind, gone] of [[['deflector'], 'bullet', true], [['deflector'], 'pellet', true], [['deflector'], 'energy', false], [[], 'bullet', false]] as const) {
      const w = on(makeWorld(), ...parts);
      run(w, 5);
      step(w, ['attack'], ['attack']);
      until(w, () => w.combat.hitbox.rects.length > 0, 30);
      shoot(w, kind, 50);
      run(w, 2);
      expect(w.combatSys.projectiles.length === 0, `${parts} ${kind}`).toBe(gone);
      expect(w.player.hp).toBe(100);
    }
  });

  it('deflector: no guard outside the hit frames', () => {
    const w = on(makeWorld(), 'deflector');
    run(w, 5);
    shoot(w, 'bullet', 40);
    until(w, () => w.combatSys.projectiles.length === 0, 30);
    expect(w.player.hp).toBe(80);
  });

  it('deflector works in the air spin as well', () => {
    const w = on(makeWorld(), 'deflector');
    run(w, 5);
    step(w, ['jump'], ['jump']); run(w, 10, ['jump']);
    step(w, ['jump', 'attack'], ['attack']);
    until(w, () => w.combat.hitbox.rects.length > 0, 10);
    shoot(w, 'bullet', -50);
    run(w, 1);
    expect(w.combatSys.projectiles).toHaveLength(0);
  });

  it('ricochet: once off a fixed wall, same needle, same damage; the second wall ends it', () => {
    const walls = [{ x: 420, y: 200, w: 20, h: 200 }, { x: 60, y: 200, w: 20, h: 200 }];
    for (const has of [true, false]) {
      const w = on(makeWorld(walls), ...(has ? ['ricochet' as const] : []));
      run(w, 5);
      step(w, [], ['nextWeapon']);
      step(w, ['attack'], ['attack']);
      until(w, () => w.combatSys.projectiles.length > 0, 30);
      const n = w.combatSys.projectiles[0], dmg = n.damage;
      until(w, () => n.dead || !!n.bounced, 60);
      expect(!!n.bounced).toBe(has);
      if (!has) continue;
      expect(n.vx).toBeLessThan(0);
      expect(n.damage).toBe(dmg);
      expect(w.combatSys.projectiles.filter((q) => q.team === 'player')).toHaveLength(1); // no second needle
      n.life = 5;
      until(w, () => n.dead, 200);
      expect(n.x).toBeLessThan(90);
    }
  });

  it('ricochet does not bounce off something that moves', () => {
    const w = on(makeWorld(), 'ricochet');
    w.collision.addDynamic({ id: 77, x: 420, y: 200, w: 40, h: 200 });
    run(w, 5);
    step(w, [], ['nextWeapon']); step(w, ['attack'], ['attack']);
    until(w, () => w.combatSys.projectiles.length > 0, 30);
    const n = w.combatSys.projectiles[0];
    until(w, () => n.dead, 60);
    expect(n.bounced).toBeUndefined();
  });

  /** In the air with the air dash used, a wall 300 px to the right. */
  const airborne = (...ids: PartId[]): GameWorld => {
    const w = on(makeWorld([{ x: 560, y: 0, w: 20, h: 400 }]), ...ids);
    run(w, 5);
    step(w, ['jump'], ['jump']); run(w, 14, ['jump']);
    w.player.airDashesLeft = 0;
    return w;
  };

  it('refresh: the air dash is back once the wire holds, not when it is fired or misses', () => {
    const w = airborne('refresh');
    step(w, ['right', 'wire'], ['wire']);
    expect(w.player.airDashesLeft).toBe(0);
    until(w, () => w.thread.phase === 'travel', 10);
    expect(w.player.airDashesLeft).toBe(1);
    const miss = airborne('refresh');
    step(miss, ['left', 'wire'], ['wire']);
    run(miss, 5);
    expect(miss.player.airDashesLeft).toBe(0);
    const none = airborne();
    step(none, ['right', 'wire'], ['wire']);
    until(none, () => none.thread.phase === 'travel', 10);
    expect(none.player.airDashesLeft).toBe(0);
  });

  it('release: Z and C let go of the wire, without it the wire runs to its end', () => {
    const travel = (...ids: PartId[]): GameWorld => { const w = airborne(...ids); step(w, ['right', 'wire'], ['wire']); until(w, () => w.thread.phase === 'travel', 10); run(w, 2, ['right']); return w; };
    const plain = travel();
    step(plain, ['jump'], ['jump']);
    expect(plain.thread.phase).toBe('travel');
    const z = travel('release');
    step(z, ['jump'], ['jump']);
    expect(z.thread.phase).toBe('idle');
    expect(z.player.vel.y).toBeLessThan(0);
    const c = travel('release'); // no air dash left: C does nothing
    step(c, ['right', 'dash'], ['dash']);
    expect(c.thread.phase).toBe('travel');
    const both = travel('release', 'refresh');
    step(both, ['right', 'dash'], ['dash']);
    expect(both.player.move).toBe('airDash');
    expect(both.player.airDashesLeft).toBe(0); // not given back by the same wire
  });

  it('release: jumps out of wires are no ladder', () => {
    const w = on(makeWorld([{ x: 420, y: -3000, w: 20, h: 3400, }, { x: 0, y: -3000, w: 20, h: 3400 }]), 'release', 'refresh');
    run(w, 5);
    step(w, ['jump'], ['jump']); run(w, 12, ['jump']);
    let top = w.player.cy;
    for (let i = 0; i < 40; i++) {
      const dir = i % 2 ? 'left' as const : 'right' as const;
      step(w, [dir, 'wire'], ['wire']);
      for (let k = 0; k < 8 && w.thread.phase !== 'travel'; k++) step(w, [dir]);
      step(w, ['jump'], ['jump']);
      run(w, 6, ['jump']);
      top = Math.min(top, w.player.cy);
    }
    expect(w.player.grounded || w.player.cy > 100).toBe(true);
    expect(top).toBeGreaterThan(80); // floor 400: one jump and one jump out of a wire
  });

  it('repeater: only a kill by the spin at the end of a wire makes the wire ready', () => {
    for (const [has, hp, ready] of [[true, 5, true], [true, 999, false], [false, 5, false]] as const) {
      const w = on(makeWorld([], [{ kind: 'melee', x: 420, y: 400 }]), ...(has ? ['repeater' as const] : []));
      w.flags.aiStop = true;
      run(w, 5);
      w.enemies[0].hp = hp;
      step(w, ['right', 'wire'], ['wire']);
      until(w, () => w.thread.phase === 'spin', 60);
      until(w, () => w.thread.phase === 'idle', 60);
      expect(w.thread.cooldown === 0).toBe(ready);
    }
    const w = on(makeWorld([], [{ kind: 'melee', x: 250, y: 400 }]), 'repeater');
    w.flags.aiStop = true;
    run(w, 5);
    w.enemies[0].hp = 1; w.thread.cooldown = 1;
    step(w, ['attack'], ['attack']);
    until(w, () => w.enemies[0].down, 40);
    expect(w.thread.cooldown).toBeGreaterThan(0);
  });

  it('the wall is a base ability: she holds without sliding, climbs and kicks with any loadout; a hit knocks her off', () => {
    for (const parts of [[], ['reverse']] as PartId[][]) {
      const w = on(makeWorld([{ x: 300, y: 0, w: 20, h: 400 }]), ...parts);
      const hold = (): void => {
        run(w, 5);
        step(w, ['right', 'jump'], ['jump']);
        run(w, 20, ['right', 'jump']);
        expect(until(w, () => w.player.move === 'wallCling', 80, ['right'])).toBeGreaterThanOrEqual(0);
      };
      hold();
      const y = w.player.cy;
      run(w, 60);
      expect(w.player.cy).toBeCloseTo(y, 3);
      run(w, 20, ['up']);
      expect(w.player.cy).toBeCloseTo(y - w.tuning.wallClimbUpSpeed / 3, 0);
      step(w, ['jump'], ['jump']);
      expect(w.player.move).toBe('jump');
      until(w, () => w.player.grounded, 200);
      hold();
      w.combatSys.hurtPlayer(20, w.player.cx - 50);
      run(w, 20);
      expect(w.player.hp).toBe(80);
      expect(w.player.move).not.toBe('wallCling');
    }
  });

  it('gill: no air used, no alarm, no drowning; swimming is the same', () => {
    for (const has of [true, false]) {
      const w = on(makeWorld([], []), ...(has ? ['gill' as const] : []));
      w.gimmicks.water.add({ id: 'w', kind: 'water', level: 0, rects: [{ x: 0, y: 0, w: 2000, h: 400 }] });
      run(w, 60 * 22);
      expect(w.player.air).toBe(has ? 100 : 0);
      if (has) expect(w.player.hp).toBe(100); else expect(w.player.hp).toBeLessThan(100);
      const x = w.player.cx;
      run(w, 10, ['right']);
      expect(w.player.cx - x).toBeCloseTo(w.tuning.waterWalkSpeed / 6, 0);
    }
  });

  it('scanner: pings near an item, faster when closer, silent out of range, taken or held', () => {
    const pings = (d: number, o: { has?: boolean; taken?: boolean; hold?: boolean } = {}): number => {
      const w = on(makeWorld(), ...(o.has === false ? [] : ['scanner' as const]));
      run(w, 5);
      w.gimmicks.atItems.push({ id: 'x', kind: 'atItem', item: 'gill', x: w.player.cx + d, y: w.player.feetY, taken: !!o.taken });
      w.scanner.hold = !!o.hold;
      w.sounds.length = 0;
      let n = 0;
      for (let i = 0; i < 360; i++) { w.update(InputState.EMPTY); n += w.sounds.filter((s) => s === 'scanPing').length; w.sounds.length = 0; }
      return n;
    };
    const far = pings(SCANNER.range - 40), near = pings(80);
    expect(far).toBeGreaterThan(2);
    expect(near).toBeGreaterThan(far * 2);
    expect(pings(SCANNER.range + 60)).toBe(0);
    expect(pings(80, { taken: true })).toBe(0);
    expect(pings(80, { hold: true })).toBe(0);
    expect(pings(80, { has: false })).toBe(0);
    expect(Scanner.interval(0)).toBeLessThan(Scanner.interval(300));
  });
});
