import { describe, expect, it } from 'vitest';
import { GameWorld } from '../src/core/GameWorld';
import { GimmickSystem } from '../src/gimmicks/GimmickSystem';
import { cyclePhase, emitterBeam, type GimmickSpec } from '../src/gimmicks/GimmickData';
import type { EnemySpawn } from '../src/stages/StageData';
import type { Solid } from '../src/physics/Collision';
import { flatStage, playerInsideTerrain, run, settle, until } from './helpers';

/** Flat floor at y=400, player at x=200, plus gimmicks. */
function gWorld(gimmicks: GimmickSpec[], extra: Omit<Solid, 'id'>[] = [], enemies: EnemySpawn[] = []): GameWorld {
  const st = flatStage(extra, enemies);
  st.gimmicks = gimmicks;
  const w = new GameWorld(undefined, st);
  settle(w);
  return w;
}

describe('gimmick data helpers', () => {
  it('cycle phases loop off → warn → on with offset', () => {
    const c = { off: 1, warn: 0.5, on: 0.5 };
    expect(cyclePhase(c, 0.2).phase).toBe('off');
    expect(cyclePhase(c, 1.2).phase).toBe('warn');
    expect(cyclePhase(c, 1.7).phase).toBe('on');
    expect(cyclePhase(c, 2.2).phase).toBe('off');
    expect(cyclePhase({ ...c, offset: 1 }, 0.2).phase).toBe('warn');
  });
  it('emitter beam starts at the device', () => {
    expect(emitterBeam({ id: 'e', kind: 'electricEmitter', x: 100, y: 50, dir: 'down', length: 80, width: 10, cycle: { off: 1, warn: 1, on: 1 }, damage: 5 }))
      .toEqual({ x: 95, y: 50, w: 10, h: 80 });
  });
  it('crusher cycle: idle → warn → down → hold → up, telegraph at least 0.5 s', () => {
    const s = { id: 'c', kind: 'crusher' as const, x: 0, w: 40, top: 200, bottom: 400, h: 60, idle: 1, warn: 0.6, down: 0.2, hold: 0.4, up: 0.8, damage: 15 };
    expect(GimmickSystem.crusherState(s, 0.5).phase).toBe('idle');
    expect(GimmickSystem.crusherState(s, 1.3).phase).toBe('warn');
    expect(GimmickSystem.crusherState(s, 1.7).phase).toBe('down');
    expect(GimmickSystem.crusherState(s, 2.0).phase).toBe('hold');
    expect(GimmickSystem.crusherState(s, 2.5).phase).toBe('up');
    expect(GimmickSystem.crusherBottom(s, 'hold', 0)).toBe(400);
    expect(GimmickSystem.crusherBottom(s, 'idle', 0)).toBe(200);
    expect(s.warn).toBeGreaterThanOrEqual(0.5);
  });
});

describe('conveyor', () => {
  const belt = (speed: number): GimmickSpec => ({ id: 'b', kind: 'conveyor', x: 0, y: 400, w: 800, speed });

  it('carries a standing player at its speed', () => {
    const w = gWorld([belt(90)]);
    const x0 = w.player.cx;
    run(w, 60);
    expect(w.player.cx - x0).toBeGreaterThan(80);
    expect(w.player.cx - x0).toBeLessThan(100);
  });

  it('input still works on it and the speed never builds up (no blow-up)', () => {
    const w = gWorld([belt(-90)]);
    const x0 = w.player.cx;
    run(w, 60, ['right']);
    // run 280 + belt -90 = 190 px/s, never more
    expect(w.player.cx - x0).toBeGreaterThan(180);
    expect(w.player.cx - x0).toBeLessThan(200);
    expect(Math.abs(w.player.vel.x)).toBeLessThanOrEqual(w.tuning.runSpeed + 1);
  });

  it('jumping leaves the belt: no carry in the air', () => {
    const w = gWorld([belt(120)]);
    run(w, 1, [], ['jump']);
    run(w, 4, ['jump']);
    expect(w.player.grounded).toBe(false);
    const x0 = w.player.cx;
    run(w, 10, ['jump']);
    expect(Math.abs(w.player.cx - x0)).toBeLessThan(1);
  });

  it('dash on a belt adds only the belt speed', () => {
    const w = gWorld([belt(90)]);
    const x0 = w.player.cx;
    run(w, 10, ['right', 'dash'], ['dash']);
    const dx = w.player.cx - x0;
    expect(dx).toBeLessThan((w.tuning.dashSpeed + 90) * 10 / 60 + 2);
  });
});

describe('moving platform', () => {
  const plat = (path: { x: number; y: number }[], speed = 60): GimmickSpec => ({ id: 'p', kind: 'movingPlatform', w: 96, path, speed, wait: 0.5 });

  it('carries a rider horizontally and she stays on it', () => {
    const w = gWorld([plat([{ x: 600, y: 300 }, { x: 900, y: 300 }])]);
    w.respawnAt(600, 300);
    settle(w, 10);
    expect(w.player.grounded).toBe(true);
    run(w, 120);
    expect(w.player.grounded).toBe(true);
    expect(Math.abs(w.player.cx - (w.gimmicks.platforms[0].solid.x + 48))).toBeLessThan(2);
    expect(w.player.cx).toBeGreaterThan(640);
  });

  it('vertical platform lifts and lowers its rider without jitter or fall-through', () => {
    const w = gWorld([plat([{ x: 600, y: 360 }, { x: 600, y: 160 }], 80)]);
    w.respawnAt(600, 360);
    settle(w, 5);
    let lost = 0;
    for (let i = 0; i < 400; i++) {
      run(w, 1);
      const s = w.gimmicks.platforms[0].solid;
      if (Math.abs(w.player.feetY - s.y) > 1.5) lost++;
    }
    expect(lost).toBe(0);
    expect(playerInsideTerrain(w)).toBe(false);
  });

  it('jumping off detaches at once (no momentum added)', () => {
    const w = gWorld([plat([{ x: 600, y: 300 }, { x: 900, y: 300 }])]);
    w.respawnAt(600, 300);
    settle(w, 40);
    run(w, 1, [], ['jump']);
    expect(w.player.vel.x).toBe(0);
    const x0 = w.player.cx;
    run(w, 10, ['jump']);
    expect(Math.abs(w.player.cx - x0)).toBeLessThan(1);
  });

  it('is one-way: a player under it is never pushed or crushed', () => {
    const w = gWorld([plat([{ x: 200, y: 200 }, { x: 200, y: 395 }], 120)]);
    for (let i = 0; i < 300; i++) {
      run(w, 1);
      expect(playerInsideTerrain(w)).toBe(false);
    }
    expect(w.player.dead).toBe(false);
  });
});

describe('crusher', () => {
  const press = (x: number): GimmickSpec => ({ id: 'c', kind: 'crusher', x, w: 48, top: 260, bottom: 400, h: 80, idle: 0.6, warn: 0.6, down: 0.15, hold: 0.4, up: 0.6, damage: 15 });

  it('hurts but never kills, and pushes the player out so she is never stuck', () => {
    const w = gWorld([press(180)]);
    const hp = w.player.hp;
    for (let i = 0; i < 160; i++) run(w, 1);
    expect(w.player.hp).toBe(hp - 15);
    expect(w.player.dead).toBe(false);
    const c = w.gimmicks.crushers[0];
    expect(c.head.x + c.head.w <= w.player.box.x || c.head.x >= w.player.box.x + w.player.box.w).toBe(true);
  });

  it('no damage while idle / warning (telegraph only)', () => {
    const w = gWorld([press(180)]);
    const hp = w.player.hp;
    run(w, Math.floor(1.1 * 60) - 20);
    expect(w.player.hp).toBe(hp);
  });

  it('standing next to it is safe', () => {
    const w = gWorld([press(260)]);
    const hp = w.player.hp;
    run(w, 300);
    expect(w.player.hp).toBe(hp);
  });

  it('walking under a raised crusher after the slam is safe', () => {
    const w = gWorld([press(320)]);
    until(w, () => w.gimmicks.crushers[0].phase === 'up', 300);
    until(w, () => w.gimmicks.crushers[0].phase === 'idle', 300);
    const hp = w.player.hp;
    run(w, 25, ['right']);
    expect(w.player.hp).toBe(hp);
  });
});

describe('electric floor and emitter', () => {
  const floor: GimmickSpec = { id: 'f', kind: 'electricFloor', x: 100, y: 400, w: 200, cycle: { off: 1, warn: 0.6, on: 0.6 }, damage: 10 };

  it('only hurts while on, and the hurt invulnerability prevents chains', () => {
    const w = gWorld([floor]);
    const hp = w.player.hp;
    const cyc = (floor as any).cycle;
    until(w, () => cyclePhase(cyc, w.gimmicks.time + 1 / 60).phase === 'on', 200);
    expect(w.player.hp).toBe(hp); // off + warn: no damage
    run(w, 36);
    // one hit (+ knockback toward the nearer edge); at most two with the 1 s invulnerability
    expect(hp - w.player.hp).toBeGreaterThanOrEqual(10);
    expect(hp - w.player.hp).toBeLessThanOrEqual(10);
  });

  it('jumping over it while live is safe', () => {
    const w = gWorld([floor]);
    const hp = w.player.hp;
    until(w, () => cyclePhase((floor as any).cycle, w.gimmicks.time).phase === 'warn', 200);
    run(w, 1, [], ['jump']);
    run(w, 37, ['jump']);
    expect(w.player.grounded).toBe(false);
    expect(cyclePhase((floor as any).cycle, w.gimmicks.time).phase).toBe('on');
    expect(w.player.hp).toBe(hp);
  });

  it('emitter beam hurts exactly inside its drawn rect', () => {
    const em: GimmickSpec = { id: 'e', kind: 'electricEmitter', x: 260, y: 200, dir: 'down', length: 200, width: 24, cycle: { off: 0.5, warn: 0.5, on: 0.5 }, damage: 10 };
    const w = gWorld([em]);
    const hp = w.player.hp;
    run(w, 120); // player at 200, beam 248..272: never touched
    expect(w.player.hp).toBe(hp);
    const w2 = gWorld([{ ...em, x: 205 } as GimmickSpec]);
    run(w2, 90);
    expect(w2.player.hp).toBeLessThan(hp);
  });
});

describe('hazard zone, door, checkpoint, pickup', () => {
  it('lethal hazard kills and the player respawns at the checkpoint', () => {
    const w = gWorld([
      { id: 'cp', kind: 'checkpoint', x: 260, y: 400, label: 'A' },
      { id: 'pit', kind: 'hazardZone', rect: { x: 500, y: 300, w: 40, h: 100 }, damage: 0, lethal: true },
    ]);
    run(w, 30, ['right']);
    expect(w.gimmicks.current).toBe('cp');
    until(w, () => w.player.dead, 200, ['right']);
    expect(w.player.dead).toBe(true);
    until(w, () => !w.player.dead, 200);
    expect(Math.abs(w.player.cx - 260)).toBeLessThan(2);
  });

  it('checkpoint emits one event the first time', () => {
    const w = gWorld([{ id: 'cp', kind: 'checkpoint', x: 230, y: 400, label: 'A' }]);
    const evs: string[] = [];
    for (let i = 0; i < 40; i++) { run(w, 1, ['right']); for (const e of w.events) if (e.type === 'checkpoint') evs.push(e.id); }
    expect(evs).toEqual(['cp']);
  });

  it('pickup heals once and returns after a respawn', () => {
    const w = gWorld([{ id: 'hp', kind: 'recoveryPickup', x: 240, y: 400, amount: 30 }]);
    w.player.hp = 50;
    run(w, 20, ['right']);
    expect(w.player.hp).toBe(80);
    run(w, 20, ['left']);
    run(w, 20, ['right']);
    expect(w.player.hp).toBe(80);
    w.respawn();
    expect(w.gimmicks.pickups[0].taken).toBe(false);
  });

  it('sensor door opens when approached and blocks while closed', () => {
    const w = gWorld([{ id: 'd', kind: 'automaticDoor', rect: { x: 400, y: 300, w: 16, h: 100 }, initial: 'closed', sensor: 60 }]);
    run(w, 120, ['right']);
    expect(w.player.cx).toBeGreaterThan(420);
  });

  it('closed door without sensor blocks', () => {
    const w = gWorld([{ id: 'd', kind: 'automaticDoor', rect: { x: 400, y: 300, w: 16, h: 100 }, initial: 'closed' }]);
    run(w, 120, ['right']);
    expect(w.player.box.x + w.player.box.w).toBeLessThanOrEqual(400.01);
  });
});

describe('combat zone', () => {
  function zoneWorld(): GameWorld {
    return gWorld([
      { id: 'dl', kind: 'automaticDoor', rect: { x: 100, y: 300, w: 16, h: 100 }, initial: 'open' },
      { id: 'dr', kind: 'automaticDoor', rect: { x: 900, y: 300, w: 16, h: 100 }, initial: 'open' },
      { id: 'z', kind: 'combatZone', trigger: { x: 300, y: 300, w: 40, h: 100 }, doors: ['dl', 'dr'], group: 'g1', label: '경비 구역' },
    ], [], [{ kind: 'guard', x: 700, y: 400, group: 'g1' }]);
  }

  it('enemies wait out of the world until the zone locks, doors close, clear opens', () => {
    const w = zoneWorld();
    expect(w.enemies.length).toBe(0);
    expect(w.enemyMgr.reserved('g1').length).toBe(1);
    run(w, 30, ['right']);
    expect(w.gimmicks.zone('z')!.state).toBe('locked');
    expect(w.enemies.length).toBe(0); // warning first
    run(w, 40);
    expect(w.enemies.length).toBe(1);
    expect(w.gimmicks.door('dl')!.open).toBe(false);
    run(w, 2);
    expect(w.gimmicks.door('dr')!.solid.disabled).toBe(false);
    // defeat
    w.enemies[0].hp = 0; w.enemies[0].incapacitate();
    run(w, 2);
    expect(w.gimmicks.zone('z')!.state).toBe('cleared');
    expect(w.gimmicks.door('dr')!.open).toBe(true);
    expect(w.gimmicks.door('dr')!.solid.disabled).toBe(true);
  });

  it('a death inside the locked zone resets it (enemies back to waiting, doors open)', () => {
    const w = zoneWorld();
    run(w, 30, ['right']);
    run(w, 40);
    expect(w.gimmicks.zone('z')!.state).toBe('locked');
    expect(w.enemies.length).toBe(1);
    w.combatSys.killPlayer();
    until(w, () => !w.player.dead, 300);
    expect(w.gimmicks.zone('z')!.state).toBe('idle');
    expect(w.enemies.length).toBe(0);
    expect(w.enemyMgr.reserved('g1').length).toBe(1);
    expect(w.gimmicks.door('dl')!.open).toBe(true);
  });

  it('restore: a cleared zone stays cleared and its enemies never return', () => {
    const w = zoneWorld();
    w.gimmicks.restore(['cp'], ['z']);
    expect(w.gimmicks.zone('z')!.state).toBe('cleared');
    expect(w.enemyMgr.reserved('g1').length).toBe(0);
    run(w, 60, ['right']);
    expect(w.enemies.length).toBe(0);
  });

  it('door never closes on the player (waits until the doorway is clear)', () => {
    const w = gWorld([
      { id: 'd', kind: 'automaticDoor', rect: { x: 195, y: 300, w: 16, h: 100 }, initial: 'open' },
      { id: 'z', kind: 'combatZone', trigger: { x: 150, y: 300, w: 100, h: 100 }, doors: ['d'], group: 'g', label: '' },
    ], [], [{ kind: 'guard', x: 700, y: 400, group: 'g' }]);
    run(w, 2);
    expect(w.gimmicks.door('d')!.open).toBe(false);
    expect(w.gimmicks.door('d')!.solid.disabled).toBe(true); // she is in the doorway
    expect(playerInsideTerrain(w)).toBe(false);
    run(w, 30, ['left']);
    expect(w.gimmicks.door('d')!.solid.disabled).toBe(false);
    expect(playerInsideTerrain(w)).toBe(false);
  });
});

describe('gimmick sounds and robustness', () => {
  it('raises sounds into world.sounds near the camera', () => {
    const w = gWorld([{ id: 'c', kind: 'crusher', x: 300, w: 48, top: 260, bottom: 400, h: 80, idle: 0.3, warn: 0.6, down: 0.15, hold: 0.4, up: 0.6, damage: 15 }]);
    const heard = new Set<string>();
    for (let i = 0; i < 160; i++) { run(w, 1); for (const s of w.sounds) heard.add(s); w.sounds.length = 0; }
    expect(heard.has('crusherWarn')).toBe(true);
    expect(heard.has('crusherHit')).toBe(true);
  });

  it('random input among all gimmicks: no NaN, no stuck in terrain', () => {
    const w = gWorld([
      { id: 'b', kind: 'conveyor', x: 0, y: 400, w: 300, speed: -100 },
      { id: 'c', kind: 'crusher', x: 340, w: 48, top: 260, bottom: 400, h: 80, idle: 0.6, warn: 0.6, down: 0.15, hold: 0.4, up: 0.6, damage: 15 },
      { id: 'f', kind: 'electricFloor', x: 420, y: 400, w: 100, cycle: { off: 1, warn: 0.6, on: 0.6 }, damage: 10 },
      { id: 'p', kind: 'movingPlatform', w: 96, path: [{ x: 600, y: 330 }, { x: 600, y: 200 }], speed: 80, wait: 0.4 },
    ]);
    w.flags.infiniteHp = true;
    const acts = ['left', 'right', 'jump', 'dash', 'attack', 'up', 'down'] as const;
    let seed = 7;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    for (let i = 0; i < 1500; i++) {
      const held = acts.filter(() => rnd() < 0.3);
      run(w, 1, [...held], rnd() < 0.2 ? [acts[Math.floor(rnd() * acts.length)]] : []);
      expect(Number.isFinite(w.player.box.x) && Number.isFinite(w.player.box.y)).toBe(true);
      expect(playerInsideTerrain(w)).toBe(false);
    }
  });
});
