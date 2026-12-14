import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { canSee } from '../src/enemies/EnemyAI';
import { makeWorld, mouseAt } from './helpers';

const tick = (w: GameWorld, n = 1, held: any[] = [], pressed: any[] = [], mouse?: { x: number; y: number }) => {
  for (let i = 0; i < n; i++) w.update(InputState.of({ held, pressed: i === 0 ? pressed : [], mouse }));
};

describe('perception and alert states', () => {
  it('sees in front within range, not behind, not through walls', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 300, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    expect(canSee(w, e)).toBe(true); // player at x=200, enemy faces left
    e.facing = 1;
    expect(canSee(w, e)).toBe(false);
    const w2 = makeWorld([{ x: 250, y: 300, w: 10, h: 100 }], [{ kind: 'patrol', x: 300, y: 400, facing: -1 }]);
    expect(canSee(w2, w2.enemies[0])).toBe(false);
  });

  it('calm -> suspicious -> alert -> combat while the player is visible', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 330, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    e.reset();
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) { tick(w); seen.add(e.alert); }
    expect([...seen]).toEqual(expect.arrayContaining(['calm', 'suspicious', 'alert', 'combat']));
  });

  it('sneaking is detected much more slowly', () => {
    const t = (sneak: boolean) => {
      const w = makeWorld([], [{ kind: 'patrol', x: 330, y: 400, facing: -1 }]);
      const e = w.enemies[0];
      for (let i = 0; i < 300; i++) {
        tick(w, 1, sneak ? ['sneak'] : []);
        if (e.alert === 'alert' || e.alert === 'combat') return i;
      }
      return 999;
    };
    expect(t(true)).toBeGreaterThan(t(false) * 1.8);
  });

  it('loses the player -> searching -> calms down', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 330, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    e.alert = 'combat'; e.awareness = 1.5;
    w.player.placeAt(-800, 400); // far away, out of sight
    let sawSearching = false;
    for (let i = 0; i < 1200; i++) { tick(w); if ((e.alert as string) === 'searching') sawSearching = true; }
    expect(sawSearching).toBe(true);
    expect(['calm', 'suspicious']).toContain(e.alert);
  });

  it('hitting an enemy makes it aware; nearby allies get alerted', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 240, y: 400, facing: 1 }, { kind: 'patrol', x: 330, y: 400, facing: 1 }]);
    tick(w, 1, [], ['attack'], mouseAt(w, 400, 380));
    tick(w, 60);
    expect(w.enemies[0].alert === 'combat' || w.enemies[0].down).toBe(true);
    expect(['alert', 'combat']).toContain(w.enemies[1].alert);
  });
});

describe('assassination', () => {
  it('unaware normal enemy is incapacitated instantly from behind', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 225, y: 400, facing: 1 }]); // faces away from the player
    const e = w.enemies[0];
    tick(w, 2);
    expect(w.skills.assassinTarget).toBe(e);
    tick(w, 1, [], ['interact']);
    expect(w.player.move).toBe('locked');
    tick(w, 50);
    expect(e.down).toBe(true);
    expect(w.skills.assassinations).toBe(1);
    expect(w.player.move).not.toBe('locked');
    expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
  });

  it('aware enemies cannot be assassinated', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 225, y: 400, facing: -1 }]);
    w.enemies[0].alert = 'combat';
    tick(w, 1);
    expect(w.skills.assassinTarget).toBeNull();
  });

  it('elite takes ambush damage instead of dying; boss is never assassinated', () => {
    const w = makeWorld([], [{ kind: 'elite', x: 225, y: 400, facing: 1 }, { kind: 'boss', x: 600, y: 400 }]);
    const elite = w.enemies[0];
    tick(w, 2);
    tick(w, 1, [], ['interact']);
    tick(w, 50);
    expect(elite.down).toBe(false);
    expect(elite.hp).toBeLessThan(elite.def.hp);
    const boss = w.enemies[1];
    w.player.placeAt(boss.cx - 30, 400);
    tick(w, 2);
    expect(w.skills.assassinTarget).toBeNull();
    tick(w, 1, [], ['interact']);
    tick(w, 40);
    expect(boss.hp).toBe(boss.def.hp);
  });

  it('ceiling ambush: assassinate an enemy below while hanging', () => {
    const w = makeWorld([{ x: 0, y: 290, w: 600, h: 10 }], [{ kind: 'patrol', x: 210, y: 400, facing: 1 }]);
    w.player.placeAt(200, 360);
    tick(w, 1, ['up', 'jump'], ['jump']);
    tick(w, 20, ['up', 'jump']);
    expect(w.player.move).toBe('ceilingHang');
    expect(w.skills.assassinTarget).toBe(w.enemies[0]);
    tick(w, 1, [], ['interact']);
    tick(w, 50);
    expect(w.enemies[0].down).toBe(true);
  });
});

describe('bind, trap, sense, lure', () => {
  it('bind stops a normal enemy for the configured time and costs MP', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 236, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    tick(w, 1, [], ['bind'], mouseAt(w, 300, 380));
    expect(e.bound).toBe(true);
    expect(e.bindTimer).toBeCloseTo(w.tuning.bindDuration, 1);
    expect(w.player.mp).toBeLessThanOrEqual(w.tuning.maxMp - w.tuning.bindCost + 1);
    const x = e.cx;
    tick(w, 60);
    expect(e.cx).toBeCloseTo(x, 0);
    expect(e.attack).toBeNull();
    // can still be attacked while bound
    tick(w, 1, [], ['attack'], mouseAt(w, 300, 380));
    tick(w, 20);
    expect(e.hp).toBeLessThan(e.def.hp);
  });

  it('elite and boss resist bind', () => {
    const w = makeWorld([], [{ kind: 'elite', x: 300, y: 400 }]);
    tick(w, 1, [], ['bind'], mouseAt(w, 300, 380));
    expect(w.enemies[0].bindTimer).toBeLessThan(w.tuning.bindDuration * 0.6);
  });

  it('trap binds an enemy that walks into it', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 360, y: 400, facing: -1 }]);
    tick(w, 1, [], ['trap']);
    expect(w.skills.traps.length).toBe(1);
    const e = w.enemies[0];
    e.alert = 'combat'; e.awareness = 1.5;
    for (let i = 0; i < 200 && !e.trapped; i++) tick(w);
    expect(e.trapped).toBe(true);
    expect(e.bound).toBe(true);
  });

  it('thread sense reveals enemies in range', () => {
    const w = makeWorld([{ x: 260, y: 200, w: 20, h: 200 }], [{ kind: 'patrol', x: 400, y: 400 }]);
    tick(w, 1, [], ['detect']);
    expect(w.enemies[0].revealed).toBeGreaterThan(0);
  });

  it('lure draws unaware enemies to investigate', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 500, y: 400, facing: 1 }]);
    w.stage.interactables.push({ id: 9, kind: 'lure', x: 205, y: 400 });
    tick(w, 1, [], ['interact']);
    const e = w.enemies[0];
    expect(e.alert).toBe('suspicious');
    const x0 = e.cx;
    tick(w, 60, ['sneak']);
    expect(e.cx).toBeLessThan(x0 - 10);
  });
});

describe('enemy attacks', () => {
  it('melee enemy telegraphs then damages; guard blocks', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 240, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    e.alert = 'combat'; e.awareness = 1.5; e.cooldown = 0;
    let sawWindup = false;
    for (let i = 0; i < 120 && w.player.hp === w.tuning.maxHp; i++) {
      tick(w);
      if (e.attack && e.attack.frame < e.attack.windup) sawWindup = true;
    }
    expect(sawWindup).toBe(true);
    expect(w.player.hp).toBeLessThan(w.tuning.maxHp);
  });

  it('ranged enemy shoots projectiles at the player', () => {
    const w = makeWorld([], [{ kind: 'ranged', x: 380, y: 400, facing: -1 }]);
    const e = w.enemies[0];
    e.alert = 'combat'; e.awareness = 1.5; e.cooldown = 0;
    let shot = false;
    for (let i = 0; i < 120; i++) { tick(w); if (w.combatSys.projectiles.some((p) => p.team === 'enemy')) shot = true; }
    expect(shot).toBe(true);
  });
});

describe('boss', () => {
  const bossWorld = () => {
    const w = new GameWorld();
    w.teleport('G');
    w.player.placeAt(w.stage.bossArena.x0 + 40, 800);
    for (let i = 0; i < 3; i++) w.update();
    return w;
  };
  it('activates in the arena, telegraphs attacks and is vulnerable afterwards', () => {
    const w = bossWorld();
    w.flags.god = true;
    const boss = w.enemies.find((e) => e.def.boss)!;
    const attacks = new Set<string>();
    let telegraphed = 0, vulnerable = 0;
    for (let i = 0; i < 60 * 25; i++) {
      tick(w);
      if (boss.attack) { attacks.add(boss.attack.id); if (boss.attack.frame === 1) telegraphed++; }
      if (boss.vulnerable) vulnerable++;
    }
    expect(boss.phase).toBeGreaterThan(0);
    expect(attacks.size).toBeGreaterThanOrEqual(3);
    expect(telegraphed).toBeGreaterThan(3);
    expect(vulnerable).toBeGreaterThan(30);
  });

  it('gravity well pulls the player', () => {
    const w = bossWorld();
    const p = w.player;
    w.hazards.push({ x: p.cx + 60, y: p.cy, r: 120, strength: 950, life: 2, maxLife: 2, tick: 0 });
    const x = p.cx;
    tick(w, 20);
    expect(p.cx).toBeGreaterThan(x + 5);
  });

  it('phase 2 below half HP and restart resets the fight', () => {
    const w = bossWorld();
    const boss = w.enemies.find((e) => e.def.boss)!;
    tick(w, 5);
    boss.hp = boss.def.hp * 0.4;
    tick(w, 2);
    expect(boss.phase).toBe(2);
    w.restartBoss();
    expect(boss.hp).toBe(boss.def.hp);
    expect(boss.phase).toBe(0);
    expect(w.hazards.length).toBe(0);
  });
});

describe('reset & robustness', () => {
  it('reset enemies restores everything', () => {
    const w = new GameWorld();
    for (const e of w.enemies) { e.hp = 0; e.incapacitate(); }
    w.resetEnemies();
    expect(w.enemies.every((e) => !e.down && e.hp === e.def.hp && e.alert === 'calm')).toBe(true);
  });

  it('random play on the real stage never produces NaN or terrain overlap', () => {
    const w = new GameWorld();
    w.flags.god = true;
    const actions: any[] = ['left', 'right', 'jump', 'dash', 'attack', 'special', 'swing', 'wire', 'up', 'down', 'threadJump', 'guard', 'bind', 'interact', 'trap', 'detect', 'sneak'];
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (const z of w.stage.zones) {
      w.teleport(z.id);
      let held: any[] = [];
      for (let i = 0; i < 900; i++) {
        if (i % 12 === 0) held = actions.filter(() => rnd() < 0.18);
        const pressed = held.filter(() => rnd() < 0.3);
        w.update(InputState.of({ held, pressed, mouse: { x: rnd() * 640, y: rnd() * 360 } }));
        const p = w.player;
        expect(Number.isFinite(p.box.x) && Number.isFinite(p.box.y) && Number.isFinite(p.vel.x)).toBe(true);
        expect(w.collision.overlapsSolid(p.box), `zone ${z.id} frame ${i} move ${p.move}`).toBe(false);
      }
    }
  });
});
