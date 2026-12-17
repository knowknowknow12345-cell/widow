import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { ENEMY_ATTACKS } from '../src/enemies/EnemyAI';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { TURRET } from '../src/enemies/TurretAI';
import { ZONE_DROP, type GimmickSpec } from '../src/gimmicks/GimmickData';
import { AT } from '../src/enemies/AtBossAI';
import { buildLabStage, L_TILE } from '../src/stages/LabStage';
import { S1_ENEMY_DAMAGE_MUL, S1_HAZARD_DAMAGE } from '../src/stages/SeungsaStage';
import type { EnemySpawn } from '../src/stages/StageData';
import type { Solid } from '../src/physics/Collision';
import { newGameUnlocks } from '../src/story/Abilities';
import { flatStage, run, settle, until } from './helpers';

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
  const traps = stage.gimmicks!.filter((g) => g.kind === 'crusher' || g.kind === 'electricFloor' || g.kind === 'electricEmitter');

  it('every damaging trap deals 40 (crushers, floors, emitters)', () => {
    expect(S1_HAZARD_DAMAGE).toBe(40);
    expect(traps.length).toBeGreaterThanOrEqual(9);
    for (const t of traps) expect((t as { damage: number }).damage, t.id).toBe(40);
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

  it('crusher: one hit per stroke, pushed out (never pinned)', () => {
    const w = gWorld([{ id: 'c', kind: 'crusher', x: 180, w: 40, top: 200, bottom: 400, h: 60, idle: 0.2, warn: 0.5, down: 0.2, hold: 1.5, up: 0.5, damage: 40 }]);
    const h = hits(w, 3 * 60, 10);
    expect(h).toEqual([40]);
    const c = w.gimmicks.crushers[0];
    const b = w.player.box;
    expect(b.x + b.w <= c.head.x + 0.5 || b.x >= c.head.x + c.head.w - 0.5).toBe(true);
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

  it('the AT boss keeps its damage (slam 16, charge 14, shots 8, electric floor 12, overload 18) and is no gimmick', () => {
    expect([AT.slam.damage, AT.charge.damage, AT.shots.damage, AT.floor.damage, AT.overload.damage]).toEqual([16, 14, 8, 12, 18]);
    const boss = stage.enemies.find((e) => e.kind === 'atBoss')!;
    expect(boss.damageMul ?? 1).toBe(1);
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
      expect(z.hatches.length).toBe(3);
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
