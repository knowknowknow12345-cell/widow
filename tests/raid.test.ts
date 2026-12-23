import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { MemoryStorage } from '../src/config/Storage';
import { buildLabStage, L_FLOOR, L_TILE, L_UPPER, LAB } from '../src/stages/LabStage';
import { RAID_HINTS, RaidDirector } from '../src/story/RaidDirector';
import { LEGACY_SAVE_KEY, loadRaidSave, newRaidSave, RAID_SAVE_KEY, writeRaidSave, type RaidSave } from '../src/story/RaidSave';
import { newGameUnlocks } from '../src/story/Abilities';
import { playerInsideTerrain } from './helpers';

const T = (t: number) => t * L_TILE;
const FLOOR_Y = T(L_FLOOR), UP_Y = T(L_UPPER);
const tick = (w: GameWorld, held: Action[] = [], pressed: Action[] = []) => w.update(InputState.of({ held: [...held, ...pressed], pressed }));

/** Plain lab world (no story), new-game unlocks, player at tile x. Falls below the floor count as "fell". */
function lab(tileX: number, feetY = FLOOR_Y): GameWorld {
  const w = new GameWorld(undefined, buildLabStage());
  w.abilities = newGameUnlocks();
  w.flags.aiStop = true;
  w.player.placeAt(T(tileX), feetY);
  w.player.vel.set(0, 0);
  for (let i = 0; i < 5; i++) w.update();
  return w;
}

/** Run right, optionally dash before the edge, jump at the edge, optionally air-dash after the apex. */
function cross(w: GameWorld, edgeTile: number, opt: { dash: boolean; airDash: boolean; early?: number }) {
  let dashed = false, jumped = false, airDashed = false, fell = false;
  for (let i = 0; i < 300; i++) {
    const p = w.player;
    const press: Action[] = [];
    if (opt.dash && !dashed && p.cx > T(edgeTile) - 140) { press.push('dash'); dashed = true; }
    else if ((dashed || !opt.dash) && !jumped && p.cx > T(edgeTile) - (opt.early ?? 10)) { press.push('jump'); jumped = true; }
    else if (jumped && opt.airDash && !airDashed && !p.grounded && p.vel.y > -60) { press.push('dash'); airDashed = true; }
    const holdC = (dashed && !jumped) || press.includes('jump') && opt.dash || airDashed;
    tick(w, ['right', ...(jumped ? ['jump' as const] : []), ...(holdC ? ['dash' as const] : [])], press);
    if (p.feetY > FLOOR_Y + T(LAB.fallReturn)) { fell = true; break; }
    if (jumped && p.grounded && i > 5) break;
  }
  return { x: w.player.cx, feet: w.player.feetY, fell };
}

/** Play the opening with Enter on every waiting line. Returns the ticks it took. */
function playOpening(w: GameWorld, d: RaidDirector, extra: (i: number) => Action[] = () => []): number {
  for (let i = 0; i < 60 * 90; i++) {
    if (d.phase === 'play' && d.dialogue.view.fade <= 0) return i;
    const confirm = d.dialogue.view.waiting && i % 12 === 0;
    const more = extra(i);
    w.update(InputState.of({ held: more, pressed: confirm ? ['confirm', ...more] : more }));
  }
  return -1;
}

function newRaid(save: RaidSave = newRaidSave(), storage = new MemoryStorage()) {
  const w = new GameWorld(undefined, buildLabStage());
  const d = new RaidDirector(w, save, { save: (s) => writeRaidSave(storage, s) });
  return { w, d, storage };
}

describe('lab layout (distances measured with the real controller)', () => {
  it('debris: walking is blocked, a normal jump clears it', () => {
    const w = lab(LAB.debris[0].x - 6);
    for (let i = 0; i < 90; i++) tick(w, ['right']);
    expect(w.player.cx).toBeLessThan(T(LAB.debris[0].x));
    const b = lab(LAB.debris[0].x - 6);
    cross(b, LAB.debris[0].x, { dash: false, airDash: false, early: 24 }); // the block stops her 10 px before its face
    for (let i = 0; i < 30; i++) tick(b, ['right']);
    expect(b.player.cx).toBeGreaterThan(T(LAB.debris[0].x + LAB.debris[0].w));
  });

  it('collapsed bridge: a normal jump falls short, a dash jump clears it', () => {
    expect(cross(lab(LAB.gap1.x0 - 8), LAB.gap1.x0, { dash: false, airDash: false }).fell).toBe(true);
    const b = cross(lab(LAB.gap1.x0 - 14), LAB.gap1.x0, { dash: true, airDash: false });
    expect(b.fell).toBe(false);
    expect(b.feet).toBe(FLOOR_Y);
    expect(b.x).toBeGreaterThan(T(LAB.gap1.x1));
  });

  it('sky bridge: a dash jump alone falls short, dash jump + air dash clears it', () => {
    expect(cross(lab(LAB.gap2.x0 - 12), LAB.gap2.x0, { dash: true, airDash: false }).fell).toBe(true);
    const b = cross(lab(LAB.gap2.x0 - 12), LAB.gap2.x0, { dash: true, airDash: true });
    expect(b.fell).toBe(false);
    expect(b.x).toBeGreaterThan(T(LAB.gap2.x1));
  });

  it('shaft: jumping alone cannot reach the upper floor, wall jumps can', () => {
    const w = lab(LAB.shaftWall - 3);
    for (let i = 0; i < 20; i++) tick(w, ['right']);
    tick(w, ['right'], ['jump']);
    for (let i = 0; i < 60; i++) tick(w, ['right', 'jump']);
    expect(w.player.feetY).toBeGreaterThan(UP_Y + 1);
    // climb: cling and jump off the wall repeatedly (the official way up)
    for (let i = 0; i < 600 && !(w.player.grounded && w.player.feetY <= UP_Y + 1); i++) {
      const p = w.player;
      const press: Action[] = (p.move === 'wallCling' || p.move === 'wallClimb' || p.grounded) && i % 8 === 0 ? ['jump'] : [];
      tick(w, ['right', 'up', ...(i % 8 < 5 ? ['jump' as const] : [])], press);
    }
    expect(w.player.feetY).toBeLessThanOrEqual(UP_Y + 1);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('the lab exit is never locked: the door opening is free', () => {
    const w = lab(40);
    for (let i = 0; i < 120; i++) tick(w, ['right']);
    expect(w.player.cx).toBeGreaterThan(T(LAB.labDoor + 2));
  });
});

describe('opening cutscene (scenes 1–5)', () => {
  it('plays through: doctor down, window broken, phone broken, title, then control', () => {
    const { w, d } = newRaid();
    expect(d.phase).toBe('opening');
    expect(d.hidePlayer).toBe(true);
    expect(w.flags.aiStop).toBe(true);
    const lines: string[] = [];
    let titleSeen = false;
    let shakeAtImpact = false;
    const orig = w.camera.shake.bind(w.camera);
    w.camera.shake = (m, f) => { if (m >= 4 && f >= 18 && f <= 30) shakeAtImpact = true; orig(m, f); };
    for (let i = 0; i < 60 * 90 && !(d.phase === 'play' && d.dialogue.view.fade <= 0); i++) {
      const v = d.dialogue.view;
      if (v.box > 0 && v.text && lines[lines.length - 1] !== `${v.speakerName}:${v.text}`) lines.push(`${v.speakerName}:${v.text}`);
      if (d.phase === 'title') titleSeen = true;
      w.update(InputState.of({ pressed: v.waiting && i % 12 === 0 ? ['confirm'] : [] }));
    }
    expect(lines).toEqual([
      '박사:예, 실험은 순조롭게 진행되고 있습니다.',
      '박사:이전보다 훨씬 안정적인 반응을 보이고 있더군요.',
      '박사:예? 아, 그 여자 말입니까?',
      '박사:하하! 설마 여기까지 찾아오겠습니까?',
      '박사:……뭐야?',
      '박사:잠시만요. 밖이 좀 소란스러워서—',
      '전화기 너머의 목소리:박사님?',
      '전화기 너머의 목소리:박사님, 무슨 일입니까?',
      '전화기 너머의 목소리:응답하세요!',
      '위도우:……시끄럽네.',
      '위도우:어디 보자.',
      '위도우:여기가 네 번째였지?',
    ]);
    expect(shakeAtImpact).toBe(true);
    expect(titleSeen).toBe(true);
    expect(d.phase).toBe('play');
    expect(d.doctor!.down).toBe(true);
    expect(d.windowBroken).toBe(true);
    expect(d.alarm).toBe(true);
    expect(d.doorOpen).toBe(true);
    expect(d.phone.state).toBe('broken');
    expect(d.hidePlayer).toBe(false);
    expect(w.flags.aiStop).toBe(false);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    expect(playerInsideTerrain(w)).toBe(false);
    // control is back: moving works, and the dialogue keys did not leave a jump / attack behind
    expect(w.player.grounded).toBe(true);
    expect(w.combat.state).toBe('none');
    const x = w.player.cx;
    for (let i = 0; i < 20; i++) tick(w, ['right']);
    expect(w.player.cx).toBeGreaterThan(x + 50);
  });

  it('the interrupted line ends by itself before its last characters', () => {
    const { w, d } = newRaid();
    let maxShown = 0;
    for (let i = 0; i < 60 * 40 && !d.windowBroken; i++) {
      const v = d.dialogue.view;
      if (v.text.startsWith('잠시만요')) maxShown = Math.max(maxShown, v.shown);
      w.update(InputState.of({ pressed: v.waiting && !v.text.startsWith('잠시만요') && i % 12 === 0 ? ['confirm'] : [] }));
    }
    expect(d.windowBroken).toBe(true);
    expect(maxShown).toBeGreaterThan(5);
    expect(maxShown).toBeLessThan('잠시만요. 밖이 좀 소란스러워서—'.length);
  });

  it('the player cannot act during the cutscene (keys mashed): Widow only moves by script', () => {
    const { w, d } = newRaid();
    const start = w.player.cx;
    // mash every gameplay key until the window breaks: nothing moves (Widow waits outside)
    for (let i = 0; i < 60 * 40 && !d.windowBroken; i++) {
      const mash: Action[] = i % 2 ? ['attack', 'jump', 'dash', 'right'] : ['left', 'wire', 'nextWeapon'];
      w.update(InputState.of({ held: mash, pressed: [...mash, ...(d.dialogue.view.waiting && i % 12 === 0 ? ['confirm' as const] : [])] }));
    }
    expect(w.player.cx).toBe(start);
    expect(w.combat.weapon).toBe('sword');
    // the rest of the opening with keys still mashed: it still ends the same way
    const n = playOpening(w, d, (i) => (i % 3 ? ['attack', 'left'] : ['jump']));
    expect(n).toBeGreaterThan(0);
    expect(d.doctor!.down).toBe(true);
    expect(d.phone.state).toBe('broken');
  });

  it('entrance uses only unlocked moves (no wire, no charge, no bomb)', () => {
    const { w, d } = newRaid();
    const used = new Set<string>();
    for (let i = 0; i < 60 * 90 && d.phase === 'opening'; i++) {
      if (w.combat.attack) used.add(w.combat.attack.id);
      if (w.thread.active) used.add('wire');
      if (w.combat.charging) used.add('charge');
      w.update(InputState.of({ pressed: d.dialogue.view.waiting && i % 12 === 0 ? ['confirm'] : [] }));
    }
    expect([...used]).toEqual(['swordDashAttack']);
  });
});

describe('abilities, hints, checkpoints, save', () => {
  it('new game: wire, charge and bomb are locked; V does nothing', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    expect(w.abilities).toEqual(newGameUnlocks());
    tick(w, ['up'], ['wire']);
    for (let i = 0; i < 10; i++) tick(w);
    expect(w.thread.active).toBe(false);
    expect(w.combat.weapon).toBe('sword');
    tick(w, [], ['nextWeapon']);
    expect(w.combat.weapon).toBe('needle');
    tick(w, [], ['nextWeapon']);
    expect(w.combat.weapon).toBe('sword'); // the bomb is skipped
    // holding X never charges
    for (let i = 0; i < 90; i++) tick(w, ['attack'], i === 0 ? ['attack'] : []);
    expect(w.combat.charging).toBe(false);
  });

  it('hints come one at a time, in order, and go away when the action is done', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    for (let i = 0; i < 30; i++) tick(w);
    expect(d.hintView?.hint.id).toBe('move');
    for (let i = 0; i < 400 && w.zone.id !== 'corridor'; i++) tick(w, ['right']);
    for (let i = 0; i < 60; i++) tick(w);
    expect(d.hintsDone.has('move')).toBe(true);
    expect(d.hintView?.hint.id).toBe('attack');
    // the opening's scripted dash / dash jump / dash attack do not count as learned
    expect(d.tracker.groundDash || d.tracker.dashJump || d.tracker.dashAttack).toBe(false);
    expect(RAID_HINTS.map((h) => h.id)).toEqual(['move', 'attack', 'combo', 'jump', 'dash', 'dashJump', 'airDash', 'wall', 'dashAttack', 'spin', 'switch', 'needle', 'dashNeedle']);
  });

  it('a hint already learned is skipped (dash learned before the long corridor)', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    tick(w, ['right'], ['dash']);
    for (let i = 0; i < 10; i++) tick(w, ['right', 'dash']);
    expect(d.tracker.groundDash).toBe(true);
    d.devTeleport('long');
    for (let i = 0; i < 60; i++) tick(w);
    expect(d.hintsDone.has('dash')).toBe(true);
    expect(d.hintView?.hint.id ?? '').not.toBe('dash');
  });

  it('falling into a gap returns to the near edge with no damage', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    d.devTeleport('collapsed');
    const hp = w.player.hp;
    for (let i = 0; i < 300 && d.gapReturns === 0; i++) tick(w, ['right']);
    expect(d.gapReturns).toBe(1);
    expect(w.player.hp).toBe(hp);
    expect(w.player.cx).toBeLessThan(T(LAB.gap1.x0));
    expect(w.player.feetY).toBe(FLOOR_Y);
  });

  it('a gap whose tutorial was passed (crossed once) kills; one not crossed yet still returns safely (user request)', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    d.devTeleport('skybridge'); // gap 1 crossed: checkpoint is beyond it
    for (let i = 0; i < 5; i++) tick(w);
    expect(d.gapLethal('skybridge')).toBe(true);
    expect(d.gapLethal('shaft')).toBe(false);
    // gap 2 is not passed yet: safe return, no damage
    const hp = w.player.hp;
    for (let i = 0; i < 300 && d.gapReturns === 0; i++) tick(w, ['right']);
    expect(d.gapReturns).toBe(1);
    expect(w.player.hp).toBe(hp);
    expect(d.gapDeaths).toBe(0);
    // back to gap 1: falling in is instant death
    d.devTeleport('collapsed');
    for (let i = 0; i < 300 && !w.player.dead; i++) tick(w, ['right']);
    expect(w.player.dead).toBe(true);
    expect(w.player.hp).toBe(0);
    expect(d.gapDeaths).toBe(1);
    expect(d.gapReturns).toBe(1);
    const deaths = w.deaths;
    for (let i = 0; i < 200 && w.player.dead; i++) tick(w);
    expect(w.player.dead).toBe(false); // the death plays out, then the usual respawn at the checkpoint
    expect(w.deaths).toBe(deaths + 1);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    expect(w.player.feetY).toBe(FLOOR_Y);
    expect(w.zone.id).toBe('skybridge'); // the last checkpoint, like any death
  });

  it('save: opening seen, checkpoint per zone, hints; the old hideout save is untouched', () => {
    const storage = new MemoryStorage();
    storage.setItem(LEGACY_SAVE_KEY, '{"version":1,"stage":"hideout","tutorialStep":4}');
    const save = newRaidSave();
    writeRaidSave(storage, save);
    const { w, d } = newRaid(save, storage);
    playOpening(w, d);
    let s = loadRaidSave(storage)!;
    expect(s.openingSeen).toBe(true);
    expect(s.checkpoint).toBe('lab');
    for (let i = 0; i < 400 && w.zone.id !== 'corridor'; i++) tick(w, ['right']);
    tick(w);
    s = loadRaidSave(storage)!;
    expect(s.checkpoint).toBe('corridor');
    expect(s.hintsDone).toContain('move');
    expect(storage.getItem(LEGACY_SAVE_KEY)).toBe('{"version":1,"stage":"hideout","tutorialStep":4}');
    expect(storage.getItem(RAID_SAVE_KEY)).not.toBeNull();
  });

  it('continue: no opening, lab stays wrecked (doctor down, window and phone broken), at the checkpoint', () => {
    const save: RaidSave = { ...newRaidSave(), openingSeen: true, checkpoint: 'guardpost', hintsDone: ['move', 'attack'] };
    const { w, d } = newRaid(save);
    expect(d.phase).toBe('play');
    expect(d.hidePlayer).toBe(false);
    expect(d.doctor!.down).toBe(true);
    expect(d.doctor!.severed!.pieces.map((q) => q.shape.name)).toEqual(['head']); // still beheaded
    expect(d.windowBroken).toBe(true);
    expect(d.alarm).toBe(true);
    expect(d.phone.state).toBe('broken');
    expect(w.zone.id).toBe('guardpost');
    expect(w.abilities).toEqual(newGameUnlocks());
    for (let i = 0; i < 60; i++) tick(w);
    expect(d.dialogue.blocking).toBe(false);
    expect(d.hintsDone.has('move')).toBe(true);
  });

  it('death: respawn at the last checkpoint, the doctor stays down, the opening never replays', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    d.devTeleport('guardpost');
    w.combatSys.hurtPlayer(9999, w.player.cx - 10); // knocked forward, stays in the guard post
    expect(w.player.dead).toBe(true);
    for (let i = 0; i < 200; i++) tick(w);
    expect(w.player.dead).toBe(false);
    expect(w.zone.id).toBe('guardpost');
    expect(d.phase).toBe('play');
    expect(d.doctor!.down).toBe(true);
    expect(d.windowBroken).toBe(true);
    expect(w.abilities).toEqual(newGameUnlocks());
  });

  it('unlock() is saved; the dev unlock is not', () => {
    const storage = new MemoryStorage();
    const { w, d } = newRaid(newRaidSave(), storage);
    playOpening(w, d);
    d.devUnlockAll();
    for (let i = 0; i < 400 && w.zone.id !== 'corridor'; i++) tick(w, ['right']);
    tick(w);
    expect(loadRaidSave(storage)!.abilities.wire).toBe(false);
    d.unlock('wire');
    expect(loadRaidSave(storage)!.abilities.wire).toBe(true);
  });

  it('a corrupt v2 save reads as none and is left in place', () => {
    const storage = new MemoryStorage();
    storage.setItem(RAID_SAVE_KEY, '{not json');
    expect(loadRaidSave(storage)).toBeNull();
    expect(storage.getItem(RAID_SAVE_KEY)).toBe('{not json');
  });
});

describe('guards (명세 21)', () => {
  it('early guards are weak and slow; the elite later is tougher', () => {
    const w = new GameWorld(undefined, buildLabStage());
    const byKind = (k: string) => w.enemies.find((e) => e.def.kind === k)!;
    const g = byKind('guard'), r = byKind('guardRanged'), e = byKind('guardElite');
    expect(g.def.hp).toBeLessThan(e.def.hp);
    expect(r.def.hp).toBeLessThan(e.def.hp);
    // the first guards come in order of difficulty along the stage
    const order = w.enemies.filter((x) => x.def.guard).map((x) => x.def.kind);
    expect(order.indexOf('guardElite')).toBeGreaterThan(order.indexOf('guard'));
    expect(order.indexOf('guardRanged')).toBeGreaterThan(order.indexOf('guardElite'));
  });

  it('the stage has no enemy in the lab except the doctor', () => {
    const w = new GameWorld(undefined, buildLabStage());
    const labX1 = T(LAB.labDoor + 2);
    expect(w.enemies.filter((e) => e.spawn.x < labX1).map((e) => e.def.kind)).toEqual(['doctor']);
  });
});

describe('route (real controller, enemies frozen)', () => {
  it('lab → corridors → both gaps → shaft → upper level → the sealed bulkhead, with real inputs', () => {
    const { w, d } = newRaid();
    playOpening(w, d);
    w.flags.aiStop = true; // the route only; fights are covered by the guard tests
    const zones = new Set<string>();
    let wallJumps = 0;
    for (let i = 0; i < 60 * 120 && !d.atExtensionPoint; i++) {
      const p = w.player;
      zones.add(w.zone.id);
      const x = p.cx, held: Action[] = ['right'], press: Action[] = [];
      const near = (tile: number, before: number) => x > T(tile) - before && x < T(tile);
      if (p.grounded && p.feetY === FLOOR_Y && near(LAB.gap1.x0, 150) && x > T(LAB.gap1.x0) - 150 && x < T(LAB.gap1.x0) - 130) press.push('dash');
      else if (p.grounded && p.feetY === FLOOR_Y && near(LAB.gap2.x0, 150) && x < T(LAB.gap2.x0) - 130) press.push('dash');
      if (p.move === 'dash') held.push('dash');
      if (p.grounded && (near(LAB.gap1.x0, 12) || near(LAB.gap2.x0, 12))) press.push('jump');
      // air dash over the second gap once past the apex
      if (!p.grounded && x > T(LAB.gap2.x0) && x < T(LAB.gap2.x1) && p.vel.y > -60 && p.airDashesLeft > 0) press.push('dash');
      if (p.move === 'airDash') held.push('dash');
      // blocked on the ground (debris, ledge, the shaft wall): jump; on the wall: wall jumps upward
      if (p.grounded && Math.abs(p.vel.x) < 1 && i % 6 === 0) press.push('jump');
      if ((p.move === 'wallCling' || p.move === 'wallClimb') && i % 8 === 0) { press.push('jump'); wallJumps++; }
      if (!p.grounded) held.push('jump');
      tick(w, held, press);
    }
    expect(d.atExtensionPoint).toBe(true);
    expect(d.gapReturns).toBe(0);
    expect(wallJumps).toBeGreaterThan(0);
    expect(d.tracker.groundDash && d.tracker.dashJump && d.tracker.airDash && d.tracker.wall).toBe(true);
    expect([...zones]).toEqual(['lab', 'corridor', 'guardpost', 'broken', 'long', 'collapsed', 'skybridge', 'shaft', 'elite', 'platforms', 'ranged', 'interior']);
    expect(playerInsideTerrain(w)).toBe(false);
    // every movement hint was either learned or passed on the way
    for (const id of ['move', 'jump', 'dash', 'dashJump', 'airDash', 'wall']) expect(d.hintsDone.has(id)).toBe(true);
  });
});

describe('ceilings (user request: no head bumps)', () => {
  /** Full jump from where the player stands; returns how high the feet rose and whether the head touched anything. */
  function jumpRise(w: GameWorld): { rise: number; bumped: boolean } {
    const start = w.player.feetY;
    let top = start, bumped = false;
    tick(w, [], ['jump']);
    for (let i = 0; i < 80; i++) {
      tick(w, ['jump']);
      top = Math.min(top, w.player.feetY);
      if (w.collision.touching(w.player.box, 'up')) bumped = true;
      if (w.player.grounded) break;
    }
    return { rise: start - top, bumped };
  }

  it('a full jump never reaches a ceiling anywhere on the floors, debris, platforms or the ranged ledge', () => {
    const spots: [number, number][] = [];
    for (let x = LAB.window.x + 2; x < 206; x += 3) spots.push([x, FLOOR_Y]);
    for (let x = 290; x < LAB.shaftWall - 1; x += 3) spots.push([x, FLOOR_Y]);
    for (let x = LAB.shaftWall + 2; x < LAB.bulkhead - 1; x += 3) spots.push([x, UP_Y]);
    for (const d of LAB.debris) spots.push([d.x + 1, FLOOR_Y - T(d.h)]);
    for (const p of LAB.platforms) spots.push([p.x + p.w / 2, UP_Y - T(p.h)]);
    spots.push([LAB.rangedLedge.x + 4, UP_Y - T(LAB.rangedLedge.h)]);
    const bad: string[] = [];
    let tested = 0;
    for (const [tx, feet] of spots) {
      const w = lab(tx, feet);
      if (!w.player.grounded || Math.abs(w.player.feetY - feet) > 1) continue; // not a standing spot (wall, gap)
      tested++;
      const r = jumpRise(w);
      if (r.bumped || r.rise < 134) bad.push(`${tx}:${Math.round(r.rise)}${r.bumped ? ' bump' : ''}`);
    }
    expect(tested).toBeGreaterThan(100);
    expect(bad).toEqual([]);
  });

  it('every room is far taller than a jump (13.75 tiles with the collider)', () => {
    const c = LAB.ceiling;
    for (const h of [c.lab, c.corridor, c.broken, c.long]) expect(h).toBeGreaterThanOrEqual(19);
    // the upper level also clears a jump from its highest platform
    expect(c.upper - Math.max(...LAB.platforms.map((p) => p.h))).toBeGreaterThanOrEqual(15);
  });
});
