import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { ENEMY_ATTACKS } from '../src/enemies/EnemyAI';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { TURRET } from '../src/enemies/TurretAI';
import { cyclePhase, ZONE_DROP, type GimmickSpec } from '../src/gimmicks/GimmickData';
import { AT } from '../src/enemies/AtBossAI';
import { buildLabStage, L_TILE } from '../src/stages/LabStage';
import { S1, S1_ENEMY_DAMAGE_MUL, S1_HAZARD_DAMAGE } from '../src/stages/SeungsaStage';
import type { EnemySpawn } from '../src/stages/StageData';
import type { Solid } from '../src/physics/Collision';
import { newGameUnlocks } from '../src/story/Abilities';
import { flatStage, playerInsideTerrain, run, settle, until } from './helpers';

/**
 * 승사전자 스테이지 1차 플레이 피드백: normal enemies hit ×2, traps hit 40 once per activation,
 * combat-zone enemies enter through ceiling hatches.
 */

const T = (t: number) => t * L_TILE;

function gWorld(gimmicks: GimmickSpec[], extra: Omit<Solid, 'id'>[] = [], enemies: EnemySpawn[] = []): GameWorld {
  const st = flatStage(extra, enemies);
  st.gimmicks = gimmicks;
  const w = new GameWorld(undefined, st);
  settle(w);
  return w;
}

/** Every hit the player takes over `ticks` (HP deltas). */
function hits(w: GameWorld, ticks: number, stopAfter = 1): number[] {
  const out: number[] = [];
  let hp = w.player.hp;
  for (let i = 0; i < ticks && out.length < stopAfter; i++) {
    w.update(InputState.EMPTY);
    if (w.player.hp < hp) out.push(hp - w.player.hp);
    hp = w.player.hp;
    if (w.player.dead) break;
  }
  return out;
}

describe('STAGE 01 enemy damage ×2', () => {
  const stage = buildLabStage();
  const s1Enemies = stage.enemies.filter((e) => e.x >= T(600));

  it('every normal STAGE 01 enemy carries ×2, the AT boss and the chief do not, the lab tutorial stays ×1', () => {
    expect(S1_ENEMY_DAMAGE_MUL).toBe(2);
    const normal = s1Enemies.filter((e) => e.kind !== 'atBoss' && e.kind !== 'chief');
    expect(normal.length).toBeGreaterThan(10);
    for (const e of normal) expect(e.damageMul, e.kind).toBe(2);
    for (const e of s1Enemies.filter((e) => e.kind === 'atBoss' || e.kind === 'chief')) expect(e.damageMul ?? 1).toBe(1);
    for (const e of stage.enemies.filter((e) => e.x < T(600))) expect(e.damageMul ?? 1).toBe(1);
  });

  /** Real AI, player standing still in front of one enemy; first hit with ×1 and with ×2. */
  function firstHit(kind: EnemySpawn['kind'], mul: number, dx: number): number {
    const w = gWorld([], [], [{ kind, x: 200 + dx, y: 400, facing: -1, damageMul: mul }]);
    for (const e of w.enemies) { e.noContact = true; e.alert = 'combat'; e.awareness = 1.5; }
    const h = hits(w, 60 * 10);
    expect(h.length, `${kind} ×${mul} never hit`).toBe(1);
    return h[0];
  }

  it.each([
    ['guard', 60, ENEMY_ATTACKS.guardSwing.damage],
    ['guardElite', 60, ENEMY_ATTACKS.guardEliteSwing.damage],
    ['guardRanged', 200, ENEMY_ATTACKS.guardShoot.damage],
    ['turret', 200, TURRET.damage],
  ] as const)('%s: first hit is exactly twice the old value', (kind, dx, base) => {
    const one = firstHit(kind, 1, dx), two = firstHit(kind, 2, dx);
    expect(one).toBe(base);
    expect(two).toBe(base * 2);
  });

  it('old → new values (melee 6→12, elite 9→18, shot 5→10, turret 6→12)', () => {
    expect([ENEMY_ATTACKS.guardSwing.damage, ENEMY_ATTACKS.guardEliteSwing.damage, ENEMY_ATTACKS.guardShoot.damage, TURRET.damage]).toEqual([6, 9, 5, 6]);
  });

  it.each([['guard', 5], ['guardRanged', 4], ['guardElite', 7]] as const)('%s contact damage %i → ×2', (kind, base) => {
    expect(ENEMY_DEFS[kind].contactDamage).toBe(base);
    const w = gWorld([], [], [{ kind, x: 700, y: 400, facing: -1, damageMul: 2 }]);
    const e = w.enemies[0];
    e.cooldown = 9999;
    e.box.x = w.player.cx - e.box.w / 2; e.prevX = e.box.x;
    const h = hits(w, 30);
    expect(h).toEqual([base * 2]);
  });

  it('no double application: projectile damage is fixed when fired (×2 once)', () => {
    const w = gWorld([], [], [{ kind: 'guardRanged', x: 400, y: 400, facing: -1, damageMul: 2 }]);
    for (const e of w.enemies) { e.noContact = true; e.alert = 'combat'; e.awareness = 1.5; }
    const ok = until(w, () => w.combatSys.projectiles.some((p) => p.team === 'enemy'), 600);
    expect(ok).toBeGreaterThanOrEqual(0);
    expect(w.combatSys.projectiles.find((p) => p.team === 'enemy')!.damage).toBe(ENEMY_ATTACKS.guardShoot.damage * 2);
  });
});

describe('STAGE 01 traps: 40 per activation', () => {
  const stage = buildLabStage();
  const traps = stage.gimmicks!.filter((g) => g.kind === 'electricFloor' || g.kind === 'electricEmitter');

  it('every damaging trap deals 40 (electric floors incl. the warehouse pit, emitters; presses kill instead)', () => {
    expect(S1_HAZARD_DAMAGE).toBe(40);
    expect(traps.length).toBeGreaterThanOrEqual(7);
    for (const t of traps) expect((t as { damage: number }).damage, t.id).toBe(40);
    expect(stage.gimmicks!.some((g) => g.kind === 'crusher' && 'damage' in g)).toBe(false);
  });

  it('max HP 100 unchanged: two trap hits leave 20 HP, the third kills', () => {
    const w = gWorld([]);
    expect(w.tuning.maxHp).toBe(100);
    expect(w.player.hp).toBe(100);
    const hit = () => { w.player.invuln = 0; w.combatSys.hurtPlayer(S1_HAZARD_DAMAGE, 0); };
    hit(); hit();
    expect(w.player.hp).toBe(20);
    expect(w.player.dead).toBe(false);
    hit();
    expect(w.player.dead).toBe(true);
  });

  const floor: GimmickSpec = { id: 'f', kind: 'electricFloor', x: 120, y: 400, w: 400, cycle: { off: 0.2, warn: 0.5, on: 3 }, damage: 40 };
  const beam: GimmickSpec = { id: 'e', kind: 'electricEmitter', x: 210, y: 200, dir: 'down', length: 200, width: 400, cycle: { off: 0.2, warn: 0.5, on: 3 }, damage: 40 };

  it.each([['electric floor', floor], ['emitter beam', beam]] as const)('%s: standing in it for a whole 3 s activation = exactly one 40 hit', (_n, spec) => {
    const w = gWorld([spec]);
    w.player.hp = 100;
    const h = hits(w, Math.round(3.5 * 60), 10);
    expect(h).toEqual([40]);
    expect(w.player.dead).toBe(false);
  });

  it('the next activation can hit again (not a one-off)', () => {
    const w = gWorld([{ id: 'f', kind: 'electricFloor', x: -400, y: 400, w: 1200, cycle: { off: 0.2, warn: 0.5, on: 0.8 }, damage: 40 }]);
    const h = hits(w, Math.round(2.6 * 60), 10);
    expect(h).toEqual([40, 40]);
    expect(w.player.hp).toBe(20);
  });

  it('the real STAGE 01 strips and crushers: 40, at most once per activation while walking through', () => {
    const w = new GameWorld(undefined, buildLabStage());
    w.abilities = newGameUnlocks();
    w.flags.aiStop = true;
    for (const id of ['strip1', 'strip3']) {
      const f = w.gimmicks.floors.find((s) => s.id === id)!;
      w.respawnAt(f.x + f.w / 2, f.y);
      w.player.hp = 100;
      const h = hits(w, 4 * 60, 10);
      expect(h.length, id).toBeGreaterThanOrEqual(1);
      for (const v of h) expect(v).toBe(40);
      // stood still on the strip: one hit per 'on' phase (a cycle is ≥3.6 s)
      expect(h.length).toBeLessThanOrEqual(2);
    }
  });

  it('2차: every AT boss pattern hits 50 (slam, charge, shots, electric floor, overload), body contact 40', () => {
    expect([AT.slam.damage, AT.charge.damage, AT.shots.damage, AT.floor.damage, AT.overload.damage]).toEqual([50, 50, 50, 50, 50]);
    const boss = stage.enemies.find((e) => e.kind === 'atBoss')!;
    expect(boss.damageMul ?? 1).toBe(1);
    expect(boss.contactDamage).toBe(40);
  });
});

describe('ceiling-hatch entrance', () => {
  function zoneWorld(enemies: EnemySpawn[] = [{ kind: 'guard', x: 700, y: 400, group: 'g1' }]): GameWorld {
    return gWorld([
      { id: 'dl', kind: 'automaticDoor', rect: { x: 100, y: 300, w: 16, h: 100 }, initial: 'open' },
      { id: 'dr', kind: 'automaticDoor', rect: { x: 900, y: 300, w: 16, h: 100 }, initial: 'open' },
      { id: 'z', kind: 'combatZone', trigger: { x: 300, y: 300, w: 40, h: 100 }, doors: ['dl', 'dr'], group: 'g1', label: '' },
    ], [], enemies);
  }
  const enter = (w: GameWorld) => until(w, () => w.gimmicks.zone('z')!.state === 'locked', 120, ['right']) >= 0;

  it('sequence: doors close → marker on the landing spot → hatch opens → fall with gravity → land → marker gone, hatch shuts → fights 0.2 s later', () => {
    const w = zoneWorld();
    expect(enter(w)).toBe(true);
    const z = w.gimmicks.zone('z')!;
    expect(w.gimmicks.door('dl')!.open).toBe(false);
    const hatch = z.hatches[0];
    expect(hatch.x).toBe(700);
    expect(hatch.y).toBeCloseTo(400 - ZONE_DROP.height, 0);
    // the marker comes first, with the hatch still shut
    expect(until(w, () => w.gimmicks.markers().length === 1, 60)).toBeGreaterThanOrEqual(0);
    const m = w.gimmicks.markers()[0];
    expect(m.landX).toBe(700); expect(m.landY).toBe(400);
    expect(hatch.open).toBe(false);
    expect(w.enemies.length).toBe(0);
    let tMarker = 0;
    const sounds: string[] = [];
    let ys: number[] = [], vy: number[] = [];
    for (let i = 0; i < 120 && w.gimmicks.markers().length; i++) {
      w.update(InputState.EMPTY); tMarker++;
      sounds.push(...w.sounds);
      const e = w.enemies[0];
      if (e) { expect(e.dropping).toBe(true); ys.push(e.box.y); vy.push(e.vel.y); }
    }
    expect(sounds).toContain('hatchOpen');
    expect(sounds).toContain('enemyLand');
    expect(sounds).toContain('hatchClose');
    // ≈0.7 s marker
    expect(tMarker / 60).toBeGreaterThan(0.55);
    expect(tMarker / 60).toBeLessThan(0.9);
    // fell (y increasing, accelerating) from the hatch mouth to the floor
    expect(ys[0]).toBeLessThan(400 - ZONE_DROP.height);
    for (let i = 1; i < ys.length; i++) expect(ys[i]).toBeGreaterThanOrEqual(ys[i - 1]);
    expect(Math.max(...vy)).toBeGreaterThan(300);
    const e = w.enemies[0];
    expect(e.grounded).toBe(true);
    expect(e.cx).toBeCloseTo(700, 0);
    expect(hatch.open).toBe(false);
    // ready after ≈0.2 s
    expect(e.dropping).toBe(true);
    run(w, Math.round(ZONE_DROP.ready * 60) + 1);
    expect(e.dropping).toBe(false);
  });

  it('nothing hurts during the entrance, even standing on the marker; no hit right after landing', () => {
    const w = zoneWorld([{ kind: 'guardElite', x: 360, y: 400, group: 'g1' }]);
    expect(enter(w)).toBe(true);
    // walk onto the marker and stand there
    until(w, () => w.player.cx >= 355, 60, ['right']);
    const hp = w.player.hp;
    const z = w.gimmicks.zone('z')!;
    until(w, () => z.drops[0].phase === 'done', 180);
    expect(w.player.hp).toBe(hp);
    // overlapping right after the landing: no contact hit until they separate
    const e = w.enemies[0];
    run(w, 5);
    expect(e.landGrace || w.player.hp === hp).toBe(true);
    expect(w.player.hp).toBe(hp);
  });

  it('player keeps control during the entrance', () => {
    const w = zoneWorld();
    expect(enter(w)).toBe(true);
    const x0 = w.player.cx;
    run(w, 30, ['left']);
    expect(w.player.cx).toBeLessThan(x0 - 50);
    run(w, 2, [], ['jump']);
    expect(w.player.grounded).toBe(false);
  });

  it('a dropping enemy does not attack or touch', () => {
    const w = zoneWorld([{ kind: 'guard', x: 360, y: 400, group: 'g1' }]);
    expect(enter(w)).toBe(true);
    let attacked = false;
    for (let i = 0; i < 120; i++) {
      w.update(InputState.EMPTY);
      for (const e of w.enemies) if (e.dropping && e.attack) attacked = true;
    }
    expect(attacked).toBe(false);
  });

  it('released box never overlaps terrain (low platform above the landing spot)', () => {
    const w = gWorld([
      { id: 'z', kind: 'combatZone', trigger: { x: 300, y: 300, w: 40, h: 100 }, doors: [], group: 'g1' },
    ], [{ x: 660, y: 260, w: 80, h: 16 }], [{ kind: 'guard', x: 700, y: 400, group: 'g1' }]);
    expect(until(w, () => w.gimmicks.zone('z')!.state === 'locked', 120, ['right'])).toBeGreaterThanOrEqual(0);
    const z = w.gimmicks.zone('z')!;
    expect(z.hatches[0].y).toBeGreaterThan(276); // under the platform
    for (let i = 0; i < 120; i++) {
      w.update(InputState.EMPTY);
      for (const e of w.enemies) expect(w.collision.overlapsSolid(e.box)).toBe(false);
    }
    expect(w.enemies[0].grounded).toBe(true);
    expect(w.enemies[0].box.y + w.enemies[0].box.h).toBeCloseTo(400, 0);
  });

  it('waves: the second wave drops only after the first is down; the zone opens after the last', () => {
    const w = zoneWorld([
      { kind: 'guard', x: 600, y: 400, group: 'g1' },
      { kind: 'guard', x: 700, y: 400, group: 'g1' },
      { kind: 'guardRanged', x: 800, y: 400, group: 'g1', wave: 1 },
    ]);
    expect(enter(w)).toBe(true);
    const z = w.gimmicks.zone('z')!;
    expect(z.hatches.length).toBe(3);
    until(w, () => z.drops.every((d) => d.phase === 'done'), 240);
    expect(w.enemies.length).toBe(2);
    // one marker per enemy, staggered
    expect(z.drops[1].delay - z.drops[0].delay).toBeCloseTo(ZONE_DROP.stagger, 5);
    run(w, 60);
    expect(w.enemies.length).toBe(2); // wave 1 waits
    expect(z.state).toBe('locked');
    w.enemies[0].hp = 0; w.enemies[0].incapacitate();
    run(w, 30);
    expect(w.enemies.length).toBe(2);
    w.enemies[1].hp = 0; w.enemies[1].incapacitate();
    run(w, 2);
    expect(z.wave).toBe(1);
    expect(z.state).toBe('locked');
    expect(w.gimmicks.door('dr')!.open).toBe(false);
    expect(until(w, () => w.gimmicks.markers().length === 1, 60)).toBeGreaterThanOrEqual(0);
    expect(w.gimmicks.markers()[0].landX).toBe(800);
    until(w, () => z.drops[0].phase === 'done', 180);
    const last = w.enemies.find((e) => e.spawn.wave === 1)!;
    expect(last.dropping).toBe(false);
    last.hp = 0; last.incapacitate();
    run(w, 2);
    expect(z.state).toBe('cleared');
    expect(w.gimmicks.door('dr')!.open).toBe(true);
  });

  it('killed mid-air still counts; the zone does not open while drops are pending', () => {
    const w = zoneWorld([{ kind: 'guard', x: 600, y: 400, group: 'g1' }, { kind: 'guard', x: 700, y: 400, group: 'g1' }]);
    expect(enter(w)).toBe(true);
    const z = w.gimmicks.zone('z')!;
    until(w, () => w.enemies.length === 1, 120);
    w.enemies[0].hp = 0; w.enemies[0].incapacitate();
    run(w, 3);
    expect(z.state).toBe('locked'); // the second is still to come
    until(w, () => z.drops.every((d) => d.phase === 'done'), 240);
    w.enemies.find((e) => !e.down)!.incapacitate();
    run(w, 2);
    expect(z.state).toBe('cleared');
  });

  it('death during the entrance: zone resets, hatches shut, the next try drops again', () => {
    const w = zoneWorld();
    expect(enter(w)).toBe(true);
    until(w, () => w.enemies.length === 1, 120);
    w.combatSys.killPlayer();
    until(w, () => !w.player.dead, 300);
    const z = w.gimmicks.zone('z')!;
    expect(z.state).toBe('idle');
    expect(z.hatches[0].open).toBe(false);
    expect(w.enemies.length).toBe(0);
    expect(w.enemyMgr.reserved('g1').length).toBe(1);
    expect(enter(w)).toBe(true);
    expect(until(w, () => w.enemies.length === 1 && !w.enemies[0].dropping, 180)).toBeGreaterThanOrEqual(0);
    expect(w.enemies[0].hp).toBe(w.enemies[0].def.hp);
  });

  it('STAGE 01 office and warehouse: hatches under the ceiling, on screen height, every landing spot on the floor', () => {
    const w = new GameWorld(undefined, buildLabStage());
    for (const id of ['officeRoom', 'warehouseArena']) {
      const z = w.gimmicks.zone(id)!;
      expect(z.hatches.length).toBe(4); // 2차: a second wave of 4, one new hatch, the rest shared
      for (const h of z.hatches) {
        expect(h.y).toBeGreaterThan(h.ceilY);
        const sp = w.stage.enemies.find((e) => e.group === z.spec.group && e.x === h.x)!;
        expect(sp.y - h.y).toBeLessThanOrEqual(ZONE_DROP.height);
        expect(sp.y - h.y).toBeGreaterThan(120);
        // the floor under the marker is solid, the drop column is free
        expect(w.collision.solidAt(sp.x, sp.y + 2)).not.toBeNull();
        expect(w.collision.overlapsSolid({ x: sp.x - 15, y: h.y - 10, w: 30, h: sp.y - h.y + 8 })).toBe(false);
      }
    }
  });
});

describe('2차 플레이 피드백', () => {
  const stage = buildLabStage();
  const T16 = (t: number) => t * 16;

  it('touch 20 and bullets 30 for every normal STAGE 01 enemy (turrets do not touch), melee swings stay ×2', () => {
    const normal = stage.enemies.filter((e) => e.x >= T16(600) && e.kind !== 'atBoss' && e.kind !== 'chief');
    for (const e of normal) { expect(e.contactDamage, e.kind).toBe(20); expect(e.shotDamage, e.kind).toBe(30); expect(e.damageMul).toBe(2); }
    // tutorial guards untouched
    for (const e of stage.enemies.filter((e) => e.x < T16(600))) { expect(e.contactDamage).toBeUndefined(); expect(e.shotDamage).toBeUndefined(); }
  });

  it.each([['guard', 20], ['guardElite', 20], ['guardRanged', 20]] as const)('real contact: %s → %i', (kind, dmg) => {
    const w = gWorld([], [], [{ kind, x: 700, y: 400, facing: -1, damageMul: 2, contactDamage: 20, shotDamage: 30 }]);
    const e = w.enemies[0];
    e.cooldown = 9999;
    e.box.x = w.player.cx - e.box.w / 2; e.prevX = e.box.x;
    expect(hits(w, 30)).toEqual([dmg]);
  });

  it.each([['guardRanged', 200], ['turret', 200]] as const)('real bullet: %s → 30', (kind, dx) => {
    const w = gWorld([], [], [{ kind, x: 200 + dx, y: 400, facing: -1, damageMul: 2, contactDamage: 20, shotDamage: 30 }]);
    for (const e of w.enemies) { e.noContact = true; e.alert = 'combat'; e.awareness = 1.5; }
    expect(hits(w, 600)).toEqual([30]);
  });

  it('AT boss body contact = 40 in the real stage data', () => {
    const boss = stage.enemies.find((e) => e.kind === 'atBoss')!;
    const st = flatStage([], [{ ...boss, x: 700, y: 400 }]);
    const w = new GameWorld(undefined, st);
    settle(w, 3);
    const e = w.enemies[0];
    expect(e.contactDamage()).toBe(40);
  });

  // ---- presses
  const press = (x: number, extra: Partial<GimmickSpec & { kind: 'crusher' }> = {}): GimmickSpec =>
    ({ id: 'c', kind: 'crusher', x, w: 48, top: 288, bottom: 400, h: 64, idle: 0.6, warn: 0.6, down: 0.15, hold: 0.35, up: 0.35, columnTop: 144, ...extra });

  it('press: being caught under the falling head = instant death', () => {
    const w = gWorld([press(180)]);
    expect(w.player.hp).toBe(100);
    until(w, () => w.player.dead, 200);
    expect(w.player.dead).toBe(true);
  });

  it('press: touching the resting press (and its column) never hurts, it blocks like a wall', () => {
    const w = gWorld([press(260)]);
    until(w, () => w.gimmicks.crushers[0].phase === 'hold', 200);
    run(w, 18, ['right']);
    expect(w.player.hp).toBe(100);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(260.01);
    // keep pushing through a whole cycle: still nothing
    run(w, 150, ['right']);
    expect(w.player.hp).toBe(100);
    expect(w.player.dead).toBe(false);
  });

  it('press: it cannot be jumped over (column up to the beam), but can be passed under while raised', () => {
    const w = gWorld([press(300, { hold: 2.5 })], [{ x: 280, y: 128, w: 120, h: 16 }]);
    until(w, () => w.gimmicks.crushers[0].phase === 'hold', 200);
    for (let i = 0; i < 100; i++) run(w, 1, ['right'], i % 30 === 10 ? ['jump'] : []);
    expect(w.gimmicks.crushers[0].phase).toBe('hold');
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(300.01);
    // next raise: run under
    until(w, () => w.gimmicks.crushers[0].phase === 'idle', 200);
    run(w, 3, ['left']);
    until(w, () => w.player.grounded, 60);
    run(w, 20, ['right']);
    expect(w.player.cx).toBeGreaterThan(348);
    expect(w.player.dead).toBe(false);
  });

  it('press: a sliver at the edge is pushed out, not crushed; infinite HP is never pinned', () => {
    const w = gWorld([press(219)]); // player box 190–210: 0 overlap; nudge to a 3 px overlap
    w.player.box.x = 222 - w.player.box.w; // right edge 3 px into the head
    until(w, () => w.gimmicks.crushers[0].phase === 'hold', 200);
    expect(w.player.dead).toBe(false);
    const c = w.gimmicks.crushers[0];
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(c.solid.x + 0.5);
    const w2 = gWorld([press(180)]);
    w2.flags.infiniteHp = true;
    run(w2, 200);
    expect(playerInsideTerrain(w2)).toBe(false);
  });

  it('press: faster cycle in STAGE 01 (3.33 s → 2.05 s), solid column up to the press beam', () => {
    const cr = stage.gimmicks!.filter((g) => g.kind === 'crusher') as (GimmickSpec & { kind: 'crusher' })[];
    expect(cr.length).toBe(3);
    for (const c of cr) {
      expect(c.idle + c.warn + c.down + c.hold + c.up).toBeCloseTo(2.05, 5);
      expect(c.warn).toBeGreaterThanOrEqual(0.5);
      expect(c.columnTop).toBe(T16(24));
      // the beam really is there above it
      expect(stage.solids.some((s) => s.y + s.h === T16(24) && s.x <= c.x && s.x + s.w >= c.x + c.w)).toBe(true);
    }
  });

  it('press: the real production line is crossable by waiting for each raise (no infinite HP)', () => {
    const w = new GameWorld(undefined, stage);
    w.abilities = newGameUnlocks();
    w.flags.aiStop = true;
    for (const e of w.enemies) { e.hp = 0; e.incapacitate(); }
    w.respawnAt(T16(750), T16(S1.lowFloor));
    const cr = w.gimmicks.crushers;
    const goal = T16(812);
    let ok = false;
    for (let i = 0; i < 60 * 30 && !w.player.dead; i++) {
      const p = w.player;
      if (p.cx >= goal) { ok = true; break; }
      // the next press ahead: go only if it is raised (idle) and has ≥ 0.45 s of idle left, else wait
      const ahead = cr.filter((c) => c.spec.x + c.spec.w > p.box.x).sort((a, b) => a.spec.x - b.spec.x)[0];
      let go = true;
      if (ahead && ahead.spec.x - (p.box.x + p.box.w) < 40) {
        const total = ahead.spec.idle + ahead.spec.warn + ahead.spec.down + ahead.spec.hold + ahead.spec.up;
        const u = (w.gimmicks.time + (ahead.spec.offset ?? 0)) % total;
        go = ahead.phase === 'idle' && ahead.spec.idle - u > 0.0 && u < ahead.spec.idle && (ahead.spec.idle - u) + ahead.spec.warn > 0.45;
        if (p.box.x + p.box.w > ahead.spec.x) go = true; // already under: keep going
      }
      w.update(InputState.of({ held: go ? ['right'] : [] }));
    }
    expect(w.player.dead).toBe(false);
    expect(ok).toBe(true);
  });

  // ---- warehouse pit
  it('warehouse pit floor is always live: 40 per hit, never an off/warn phase', () => {
    const pit = stage.gimmicks!.find((g) => g.id === 'pitStrip') as GimmickSpec & { kind: 'electricFloor' };
    expect(pit).toBeDefined();
    expect(pit.x).toBe(T16(S1.warehouse.pit[0]));
    expect(pit.w).toBe(T16(S1.warehouse.pit[1] - S1.warehouse.pit[0]));
    expect(pit.y).toBe(T16(S1.lowFloor));
    for (let t = 0; t < 10; t += 0.05) expect(cyclePhase(pit.cycle, t).phase).toBe('on');
    const w = new GameWorld(undefined, stage);
    w.abilities = newGameUnlocks();
    w.flags.aiStop = true;
    w.respawnAt(pit.x + pit.w / 2, T16(S1.officeFloor) - 4); // falls off the shuttle level into the pit
    w.player.hp = 100;
    const h = hits(w, 90, 1);
    expect(h).toEqual([40]);
    expect(w.player.dead).toBe(false); // one hit, then invulnerability: time to climb out
  });

  // ---- second wave and insertion passage
  it('office and warehouse: 3 first, 4 more drop from the ceiling after the first 3 are down', () => {
    for (const g of ['office', 'warehouse']) {
      const ws = stage.enemies.filter((e) => e.group === g);
      expect(ws.filter((e) => (e.wave ?? 0) === 0).length).toBe(3);
      expect(ws.filter((e) => e.wave === 1).length).toBe(4);
    }
    const w = new GameWorld(undefined, stage);
    w.abilities = newGameUnlocks();
    w.flags.aiStop = true;
    const z = w.gimmicks.zone('officeRoom')!;
    w.respawnAt(T16(619), T16(S1.officeFloor));
    expect(until(w, () => z.state === 'locked', 30)).toBeGreaterThanOrEqual(0);
    until(w, () => z.drops.every((d) => d.phase === 'done'), 300);
    expect(w.enemyMgr.groupMembers('office').length).toBe(3);
    for (const e of w.enemyMgr.groupMembers('office')) { e.hp = 0; e.incapacitate(); }
    run(w, 2);
    expect(z.wave).toBe(1);
    expect(z.state).toBe('locked');
    until(w, () => z.drops.every((d) => d.phase === 'done'), 400);
    const wave1 = w.enemyMgr.groupMembers('office').filter((e) => e.spawn.wave === 1);
    expect(wave1.length).toBe(4);
    for (const e of wave1) { expect(e.grounded).toBe(true); expect(w.collision.overlapsSolid(e.box)).toBe(false); }
    for (const e of wave1) { e.hp = 0; e.incapacitate(); }
    run(w, 2);
    expect(z.state).toBe('cleared');
  });
});

describe('3차 플레이 피드백: no way over the presses', () => {
  const stage = buildLabStage();
  const T16 = (t: number) => t * 16;
  const [L, R] = [S1.production.beam[0][0], S1.production.beam[S1.production.beam.length - 1][1]];

  it('solid from the ceiling down to the press frames over the whole press stretch (no gap to stand in)', () => {
    for (let x = T16(L) + 1; x < T16(R); x += 4) for (let y = T16(4) + 1; y < T16(24); y += 4) {
      expect(stage.solids.some((s) => !s.oneWay && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h), `${x / 16},${y / 16}`).toBe(true);
    }
  });

  it('the old exploit (jump from the raised belt machine onto the frame, climb, run right) no longer gets above the presses', () => {
    const tries: [number, number, Action[]][] = [];
    for (let start = 733; start <= 748; start += 1) for (let jumpAt = 0; jumpAt < 30; jumpAt += 3) for (const climb of [['up'], ['up', 'right'], ['right']] as Action[][]) tries.push([start, jumpAt, climb]);
    const over: string[] = [];
    for (const [start, jumpAt, climb] of tries) {
      const w = new GameWorld(undefined, stage);
      w.abilities = newGameUnlocks(); w.flags.aiStop = true; w.flags.infiniteHp = true;
      w.respawnAt(T16(start), T16(36));
      for (let i = 0; i < 5; i++) w.update(InputState.EMPTY);
      for (let i = 0; i < 200; i++) {
        const held: Action[] = i < jumpAt ? [] : i < jumpAt + 40 ? ['right', 'jump'] : climb;
        const pressed: Action[] = i === jumpAt || (i > jumpAt + 60 && i % 20 === 0) ? ['jump'] : [];
        w.update(InputState.of({ held: [...held, ...pressed], pressed }));
        if (w.player.feetY < T16(24) + 1 && w.player.cx > T16(L)) { over.push(`${start}/${jumpAt}/${climb}`); break; }
      }
    }
    expect(over).toEqual([]);
  }, 60000);
});
