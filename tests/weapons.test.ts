import { describe, expect, it } from 'vitest';
import { ATTACKS, WEAPON_MOVES, totalFrames, type WeaponId } from '../src/combat/AttackData';
import { AnimationController } from '../src/animation/AnimationController';
import { CLIPS } from '../src/animation/Clips';
import { GUN_MUZZLE, THRUST_FX } from '../src/config/WeaponFx';
import { WEAPON_INFO, newWeapons, parseWeapons, unlockWeapon, weaponStats } from '../src/config/Weapons';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import { InputState, type Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { newGameUnlocks } from '../src/story/Abilities';
import { PauseMenu, WEAPON_ROWS, inCombat } from '../src/story/PauseMenu';
import { RAID_SAVE_KEY, loadRaidSave, newRaidSave, writeRaidSave } from '../src/story/RaidSave';
import { makeWorld, run, step } from './helpers';

// MEMORIES·무기 확장 — 9 무기 슬롯, 10 실 총, 11 실 창, 12 차지 근거리 공격

const world = (weapon: WeaponId, extra: Parameters<typeof makeWorld>[0] = [], enemies: Parameters<typeof makeWorld>[1] = []): GameWorld => {
  const w = makeWorld(extra, enemies);
  w.flags.aiStop = true;
  const melee = weapon === 'sword' || weapon === 'spear';
  if (melee) w.combat.loadout.equipped.melee = weapon; else if (weapon !== 'bind') w.combat.loadout.equipped.ranged = weapon as 'gun';
  w.combat.weaponIndex = melee ? 0 : weapon === 'bind' ? 2 : 1;
  return w;
};
const foe = (x: number, y = 400): never => ({ kind: 'infiniteDummy', x, y } as never);
const shots = (w: GameWorld): number => w.fx.sprites.filter((s) => s.kind === 'gunFlash').length;

describe('실 총', () => {
  it('10 damage in the very tick of the press, once, in front of her, no projectile', () => {
    const w = world('gun', [], [foe(400), foe(60)]);
    const [front, back] = w.enemies, hp = front.hp;
    const lost: number[] = [];
    const seen = w.combatSys.hitEnemy.bind(w.combatSys);
    w.combatSys.hitEnemy = ((e: never, a: { damage: number }, ...r: never[]) => { lost.push(a.damage); return (seen as (...x: unknown[]) => void)(e, a, ...r); }) as never;
    step(w, [], ['attack']);
    expect(lost).toEqual([10]);
    expect(w.combatSys.projectiles).toHaveLength(0);
    run(w, 30);
    expect(lost).toEqual([10]); // a shot hits once, and nothing lingers
    expect(front.hp).toBeLessThanOrEqual(hp);
    expect(back.flash).toBe(0);
  });

  it('cooldown 0.6 s: mashing, holding, jumping, dashing, the wire, weapon changes and menu changes never beat it', () => {
    const at = (play: (i: number) => { held?: Action[]; pressed?: Action[] }, between?: (w: GameWorld, i: number) => void): number[] => {
      const w = world('gun', [{ x: 900, y: 100, w: 20, h: 300 }]), out: number[] = [];
      let n = 0;
      for (let i = 0; i < 150; i++) {
        between?.(w, i);
        const k = play(i);
        w.update(InputState.of({ held: [...(k.held ?? []), ...(k.pressed ?? [])], pressed: k.pressed ?? [] }));
        if (w.combat.lastShot && w.combat.attack?.weapon === 'gun' && w.combat.frame === 0 && w.combat.attacksStarted !== n) { n = w.combat.attacksStarted; out.push(i); }
      }
      return out;
    };
    const plays: [string, Parameters<typeof at>][] = [
      ['mash', [() => ({ pressed: ['attack'] })]],
      ['every other tick', [(i) => (i % 2 ? {} : { pressed: ['attack'] })]],
      ['jumping', [(i) => ({ held: ['jump'], pressed: i % 20 === 0 ? ['jump', 'attack'] : ['attack'] })]],
      ['dashing', [(i) => ({ held: ['dash', 'right'], pressed: i % 25 === 0 ? ['dash', 'attack'] : ['attack'] })]],
      ['wire', [(i) => ({ held: ['right'], pressed: i % 30 === 3 ? ['wire', 'attack'] : ['attack'] })]],
      ['switching', [(i) => ({ pressed: [i % 4 === 0 ? 'nextWeapon' : i % 4 === 1 ? 'prevWeapon' : 'attack'] })]],
      ['slots', [() => ({ pressed: ['attack'] }), (w, i) => { if (i % 3 === 0) { w.combat.equip('needle'); w.combat.equip('gun'); } }]],
      ['hurt', [() => ({ pressed: ['attack'] }), (w, i) => { if (i === 20) w.combat.cancel(); }]],
    ];
    for (const [name, args] of plays) {
      const t = at(...args);
      expect(t.length, name).toBeGreaterThan(1);
      for (let i = 1; i < t.length; i++) expect(t[i] - t[i - 1], name).toBeGreaterThanOrEqual(36);
    }
    expect(at(...plays[0][1])).toHaveLength(5); // and it does come back: every 36 ticks
  });

  it('nothing at all happens during the cooldown (no hit, flash or sound)', () => {
    const w = world('gun', [], [foe(400)]);
    step(w, [], ['attack']);
    run(w, 14);
    const n = w.combat.attacksStarted, hp = w.enemies[0].hp;
    w.sounds.length = 0; w.fx.clear();
    step(w, [], ['attack']);
    run(w, 2);
    expect(w.combat.attacksStarted).toBe(n);
    expect(shots(w)).toBe(0);
    expect(w.sounds).not.toContain('gunShot');
    expect(w.enemies[0].hp).toBe(hp);
  });

  it('holding X does not charge and does not fire again', () => {
    const w = world('gun');
    step(w, [], ['attack']);
    run(w, 120, ['attack']);
    expect(w.combat.attacksStarted).toBe(1);
    expect(w.combat.charging).toBe(false);
  });

  it('ends at terrain and at its range; nearest enemy only', () => {
    const w = world('gun', [{ x: 420, y: 200, w: 20, h: 200 }], [foe(500)]);
    const hp = w.enemies[0].hp;
    step(w, [], ['attack']);
    expect(w.combat.lastShot).toMatchObject({ endX: 420, hits: 0 });
    expect(w.enemies[0].hp).toBe(hp);
    const far = world('gun', [], [foe(200 + 700)]);
    step(far, [], ['attack']);
    expect(far.combat.lastShot!.hits).toBe(0);
    expect(far.combat.lastShot!.endX - far.combat.lastShot!.x).toBeCloseTo(340, 0);
    const two = world('gun', [], [foe(420), foe(330)]);
    step(two, [], ['attack']);
    expect(two.combat.lastShot!.hits).toBe(1);
    expect(two.combat.lastShot!.endX).toBeLessThan(345);
    const close = world('gun', [], [foe(222)]); // the barrel is already in it
    step(close, [], ['attack']);
    expect(close.combat.lastShot!.hits).toBe(1);
  });

  it('moving, jumping and dashing go on exactly as without the shot', () => {
    for (const keys of [['right'], ['right', 'dash'], ['right', 'jump']] as Action[][]) {
      const a = world('gun'), b = world('gun');
      for (let i = 0; i < 40; i++) {
        const p: Action[] = i === 0 ? keys.filter((k) => k !== 'right') : [];
        step(a, keys, p); step(b, keys, i === 4 ? [...p, 'attack'] : p);
        expect(b.player.box.x, keys.join()).toBeCloseTo(a.player.box.x, 6);
        expect(b.player.box.y, keys.join()).toBeCloseTo(a.player.box.y, 6);
      }
      expect(b.combat.attacksStarted).toBe(1);
    }
  });

  it('a shot in the wire, then the spin slash and the sword: the gun never blocks them', () => {
    const w = world('gun');
    step(w, [], ['attack']);
    w.combat.weaponIndex = 0;
    let n = 0;
    while (w.combat.attack?.weapon !== 'sword' && n < 40) { step(w, [], ['attack']); n++; }
    expect(n).toBeLessThanOrEqual(10); // recovery 0.15 s, not the 0.6 s cooldown
    expect(w.combat.cooldownLeft('gun')).toBeGreaterThan(20);
  });

  it('the muzzle in the picture is where the shot starts (standing, running, in the air, dashing; both ways)', () => {
    for (const [clip, id, o] of [
      ['gunShot', 'gunShot', {}], ['gunShot', 'gunShot', { move: 'run', vx: 280 }], ['gunAir', 'gunAir', { move: 'jump', grounded: false, vy: -300 }],
      ['gunDash', 'gunDash', { move: 'dash', vx: 600 }],
    ] as const) for (const f of [1, -1]) {
      const a = new AnimationController(), w = world('gun');
      w.player.facing = f as 1; (w.combat as unknown as { dir: number }).dir = f;
      const feet = { x: w.player.cx, y: w.player.box.y + w.player.box.h };
      const base = { move: 'idle', facing: f, feetX: feet.x, feetY: feet.y, vx: 0, vy: 0, runSpeed: 280, landFrames: 0, crouching: false, moveFrames: 10, dashJump: false, skidFrames: 0, turnFrames: 0, wallKickFrames: 99, wireArriveFrames: 0, threadSocket: 'handR', grounded: true, anchor: null, upper: null, ...o };
      for (let i = 0; i < 9; i++) a.update(1 / 60, base as never);
      a.update(1 / 60, { ...base, upper: { clip, t: 0, startupT: 0, now: true } } as never);
      const h = a.socketWorld('handR', feet.x, feet.y, f), m = w.combat.muzzle(ATTACKS[id]);
      expect(Math.abs(h.x + f * GUN_MUZZLE.x - m.x), `${clip} ${f}`).toBeLessThan(1.5);
      expect(Math.abs(h.y + GUN_MUZZLE.y - m.y), `${clip} ${f}`).toBeLessThan(1.5);
    }
  });
});

describe('실 창', () => {
  const sword = weaponStats('sword', DEFAULT_TUNING), spear = weaponStats('spear', DEFAULT_TUNING);
  it('two hits; 75–85% of the sword combo; longer and flatter than each sword hit', () => {
    expect(spear.combo).toHaveLength(2);
    expect(spear.combo.every(Number.isInteger)).toBe(true);
    expect(sword.combo).toEqual([15, 18, 27]);
    expect(spear.total / sword.total).toBeGreaterThanOrEqual(0.75);
    expect(spear.total / sword.total).toBeLessThanOrEqual(0.85);
    for (const [a, b] of [['spear1', 'sword1'], ['spear2', 'sword2']]) {
      const s = ATTACKS[a].hitboxes[0], q = ATTACKS[b].hitboxes[0];
      expect((s.x + s.w) / (q.x + q.w), a).toBeGreaterThanOrEqual(1.6);
      expect((s.x + s.w) / (q.x + q.w), a).toBeLessThanOrEqual(1.8);
      expect(s.h / q.h, a).toBeGreaterThanOrEqual(0.35);
      expect(s.h / q.h, a).toBeLessThanOrEqual(0.5);
    }
  });

  it('hit 1 chains into hit 2 and stops there; neither moves her', () => {
    const w = world('spear', [], [foe(330)]), ids: string[] = [], x = w.player.box.x;
    let n = 0;
    for (let i = 0; i < 34; i++) {
      step(w, [], i % 3 === 0 ? ['attack'] : []);
      if (w.combat.attacksStarted !== n) { n = w.combat.attacksStarted; ids.push(w.combat.attack!.id); }
    }
    expect(ids.slice(0, 2)).toEqual(['spear1', 'spear2']);
    for (let i = 0; i < 90; i++) { step(w, [], i % 3 === 0 ? ['attack'] : []); if (w.combat.attacksStarted !== n) { n = w.combat.attacksStarted; ids.push(w.combat.attack!.id); } }
    expect(ids.slice(2, 4)).toEqual(['spear1', 'spear2']); // the combo starts over
    expect(w.player.box.x).toBeCloseTo(x, 6);
  });

  it('dash thrust: the dash is exactly the dash (length, speed, jump out of it), one thrust per dash', () => {
    for (const jumpAt of [-1, 9]) {
      const a = world('spear'), b = world('spear');
      const n0 = b.combat.attacksStarted;
      for (let i = 0; i < 34; i++) {
        const held: Action[] = ['right', ...(i < 30 ? ['dash' as const] : []), ...(jumpAt >= 0 && i > jumpAt ? ['jump' as const] : [])];
        const p: Action[] = [...(i === 0 ? ['dash' as const] : []), ...(i === jumpAt ? ['jump' as const] : [])];
        step(a, held, p); step(b, held, i === 3 || i === 5 || i === 7 ? [...p, 'attack'] : p);
        if (i < 14) { expect(b.player.box.x, `${jumpAt} ${i}`).toBeCloseTo(a.player.box.x, 6); expect(b.player.box.y).toBeCloseTo(a.player.box.y, 6); }
        if (i === 4) expect(b.combat.attack?.id).toBe('spearDash');
        if (i < 12) expect(b.combat.attacksStarted - n0).toBeLessThanOrEqual(1);
      }
    }
  });

  it('air: a thrust, never the sword’s spin', () => {
    const w = world('spear');
    step(w, ['jump'], ['jump']); run(w, 8, ['jump']);
    step(w, ['jump'], ['attack']);
    expect(w.combat.attack?.id).toBe('spearAir');
    expect(w.combat.attack?.spin).toBeUndefined();
    expect(WEAPON_MOVES.spear.airSpin).toBeUndefined();
  });

  it('a thrust ends at a wall; its picture has the length of the hit area', () => {
    const w = world('spear', [{ x: 270, y: 200, w: 40, h: 200 }], [foe(330)]);
    const hp = w.enemies[0].hp;
    step(w, [], ['attack']);
    let seen = 0;
    for (let i = 0; i < 12; i++) {
      run(w, 1);
      const r = w.combat.hitbox.rects[0], s = w.fx.sprites.find((q) => q.kind === 'thrust1');
      if (!r) continue;
      seen++;
      expect(r.x + r.w).toBeLessThanOrEqual(270.001);
      expect(s!.reach).toBeCloseTo(r.w, 6);
    }
    expect(seen).toBeGreaterThan(1);
    expect(w.enemies[0].hp).toBe(hp);
  });

  it('the wire and its spin slash work with the spear in hand', () => {
    const w = world('spear', [], [foe(420)]);
    step(w, [], ['wire']);
    let spun = false;
    for (let i = 0; i < 80; i++) { run(w, 1); if (w.thread.phase === 'spin') spun = true; }
    expect(spun).toBe(true);
  });

  it('every attack has its clip, with the hit pose on the first hit frame', () => {
    for (const a of Object.values(ATTACKS).filter((q) => q.weapon === 'spear' || q.weapon === 'gun')) {
      const c = CLIPS[a.clip];
      expect(c, a.id).toBeTruthy();
      expect(c.events!.map((e) => e.t), a.id).toEqual([c.impact, c.impact]);
      if (a.thrust) expect(THRUST_FX[a.thrust.fx].frames).toBeGreaterThan(5);
    }
    expect(totalFrames(ATTACKS.gunShot)).toBe(10); // 0.15 s after the shot's own tick
    expect(ATTACKS.gunShot.recovery / 60).toBeCloseTo(0.15, 5);
  });
});

describe('차지 근거리 공격', () => {
  const charge = (w: GameWorld, ticks = 60): void => { step(w, [], ['attack']); run(w, ticks, ['attack']); step(w, [], [], ['attack']); run(w, 1); };
  it('locked: X held and released gives nothing more; open: each melee weapon its own; the order of getting them does not matter', () => {
    for (const [melee, id] of [['sword', 'swordCharge'], ['spear', 'spearCharge']] as const) {
      const w = world(melee);
      w.abilities = { ...newGameUnlocks() };
      charge(w);
      expect(w.combat.attack?.kind ?? 'none').not.toBe('charge');
      w.abilities.chargedSword = true;
      run(w, 60);
      charge(w);
      expect(w.combat.attack?.id).toBe(id);
    }
  });

  it('the charged thrust: she stays where she is; 1.5–1.8 times as long as a thrust, hardly higher, harder than one and not above the slash', () => {
    const w = world('spear', [], [foe(400)]), x = w.player.box.x;
    charge(w);
    run(w, 60);
    expect(w.player.box.x).toBeCloseTo(x, 6);
    const c = ATTACKS.spearCharge, r = c.hitboxes[0].w / ((ATTACKS.spear1.hitboxes[0].w + ATTACKS.spear2.hitboxes[0].w) / 2);
    expect(r).toBeGreaterThanOrEqual(1.5);
    expect(r).toBeLessThanOrEqual(1.8);
    expect(c.hitboxes[0].h / ATTACKS.spear1.hitboxes[0].h).toBeLessThanOrEqual(1.35);
    expect(c.damage).toBeGreaterThan(ATTACKS.spear2.damage);
    expect(c.damage).toBeLessThanOrEqual(ATTACKS.swordCharge.damage);
    expect(c.lunge).toBeUndefined();
  });

  it('changing weapons while charging drops the charge; full charge is heard once', () => {
    const w = world('spear');
    step(w, [], ['attack']);
    w.sounds.length = 0;
    run(w, 60, ['attack']);
    expect(w.sounds.filter((s) => s === 'chargeReady')).toHaveLength(1);
    step(w, ['attack'], ['nextWeapon']);
    step(w, ['attack'], ['prevWeapon']);
    step(w, [], [], ['attack']);
    for (let i = 0; i < 20; i++) { run(w, 1); expect(w.combat.attack?.kind ?? 'none').not.toBe('charge'); }
  });
});

describe('무기 슬롯·저장', () => {
  it('sword and needle at the start; new ones are kept, never twice, never put on by themselves', () => {
    const s = newWeapons();
    expect(s).toEqual({ melee: ['sword'], ranged: ['needle'], equipped: { melee: 'sword', ranged: 'needle' } });
    expect(unlockWeapon(s, 'gun')).toBe(true);
    expect(unlockWeapon(s, 'gun')).toBe(false);
    expect(s).toEqual({ melee: ['sword'], ranged: ['needle', 'gun'], equipped: { melee: 'sword', ranged: 'needle' } });
  });

  it('all four pairs; the other slot and the bomb stay as they are; locked ones are refused', () => {
    const w = makeWorld();
    for (const m of ['sword', 'spear'] as const) for (const r of ['needle', 'gun'] as const) {
      w.combat.equip(m); w.combat.equip(r);
      expect(w.combat.slots).toEqual([m, r, 'bind']);
    }
    w.combat.loadout = newWeapons();
    expect(w.combat.equip('spear')).toBe('locked');
    expect(w.combat.equip('gun')).toBe('locked');
    expect(w.combat.equip('bind')).toBe('locked');
    expect(w.combat.slots).toEqual(['sword', 'needle', 'bind']);
  });

  it('no change in the middle of an attack or its recovery', () => {
    const w = world('sword');
    step(w, [], ['attack']);
    let n = 0;
    while (w.combat.state !== 'none' || w.combat.lockout > 0) { expect(w.combat.equip('spear')).toBe('busy'); run(w, 1); n++; }
    expect(n).toBeGreaterThan(8);
    expect(w.combat.equip('spear')).toBe('ok');
  });

  it('the save keeps them; an old save reads as sword and needle with everything else as it was; broken values never equip a locked weapon', () => {
    const m = new Map<string, string>(), st = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    const s = newRaidSave();
    unlockWeapon(s.weapons, 'spear'); s.weapons.equipped.melee = 'spear'; s.abilities.wire = true;
    writeRaidSave(st, s);
    expect(loadRaidSave(st)!.weapons).toEqual(s.weapons);
    const old = JSON.parse(m.get(RAID_SAVE_KEY)!); delete old.weapons;
    m.set(RAID_SAVE_KEY, JSON.stringify(old));
    const back = loadRaidSave(st)!;
    expect(back.weapons).toEqual(newWeapons());
    expect(back.abilities.wire).toBe(true);
    expect(parseWeapons({ melee: ['whip'], ranged: 3, equipped: { melee: 'spear', ranged: 'gun' } })).toEqual(newWeapons());
  });

  it('the WEAPONS page: one melee and one ranged weapon, locked ones and fights refuse, every change is saved', () => {
    const w = makeWorld();
    w.combat.loadout = newWeapons();
    let saved = 0;
    const menu = new PauseMenu(w, () => saved++), key = (a: Action): boolean => menu.update(InputState.of({ held: [a], pressed: [a] }));
    key('down'); key('jump');
    expect(menu.page).toBe('weapons');
    key('down');
    expect(menu.selected).toBe('spear');
    key('jump');
    expect(menu.refused).not.toBeNull();
    unlockWeapon(w.combat.loadout, 'spear'); unlockWeapon(w.combat.loadout, 'gun');
    key('jump');
    expect([w.combat.loadout.equipped.melee, saved]).toEqual(['spear', 1]);
    for (let i = 0; i < 9; i++) key('down');
    expect(menu.selected).toBe(WEAPON_ROWS[WEAPON_ROWS.length - 1]);
    key('jump');
    expect(w.combat.loadout.equipped).toEqual({ melee: 'spear', ranged: 'gun' });
    expect(key('pause')).toBe(true);
    expect(menu.page).toBe('main');
    expect(key('pause')).toBe(false);
  });

  it('a fight near her is a fight', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 420, y: 400 } as never]);
    w.enemies[0].alert = 'calm';
    expect(inCombat(w)).toBe(false);
    w.enemies[0].alert = 'combat';
    expect(inCombat(w)).toBe(true);
  });

  it('every weapon is described, and nothing in the descriptions is left empty', () => {
    for (const [id, i] of Object.entries(WEAPON_INFO)) {
      expect(i.id).toBe(id);
      for (const s of [i.name, i.code, i.text, ...i.traits, i.techniques.ground, i.techniques.air, i.techniques.dash]) expect(s.length).toBeGreaterThan(1);
      expect(!!i.techniques.charge).toBe(!!WEAPON_MOVES[id as WeaponId].charge);
    }
  });
});
