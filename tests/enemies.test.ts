import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { canSee } from '../src/enemies/EnemyAI';
import { BOSS_ATTACKS, BOSS_PATTERN_IDS, bossHitRects, forceBossPattern } from '../src/enemies/BossAI';
import { makeWorld } from './helpers';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import type { EnemyKind } from '../src/stages/StageData';
import { bs } from '../src/config/CharacterScale';

const tick = (w: GameWorld, n = 1, held: any[] = [], pressed: any[] = []) => {
  for (let i = 0; i < n; i++) w.update(InputState.of({ held, pressed: i === 0 ? pressed : [] }));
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
        tick(w, 1, sneak ? ['testSneak'] : []);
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
    tick(w, 1, [], ['attack']);
    tick(w, 60);
    expect(w.enemies[0].alert === 'combat' || w.enemies[0].down).toBe(true);
    expect(['alert', 'combat']).toContain(w.enemies[1].alert);
  });
});

describe('contact damage (user request: touching an enemy hurts)', () => {
  it('every hostile enemy hurts on touch; story / training targets do not', () => {
    for (const kind of ['melee', 'patrol', 'ranged', 'flyer', 'elite', 'guard', 'guardRanged', 'guardElite', 'boss'] as EnemyKind[]) {
      expect(ENEMY_DEFS[kind].contactDamage, kind).toBeGreaterThan(0);
    }
    for (const kind of ['doctor', 'dummy', 'trainingDummy'] as EnemyKind[]) expect(ENEMY_DEFS[kind].contactDamage, kind).toBe(0);
  });

  it('walking into a guard hurts by its contact damage, knocks back, then the hurt invulnerability holds', () => {
    const w = makeWorld([], [{ kind: 'guard', x: 330, y: 400, facing: -1 }]);
    const hp = w.player.hp;
    for (let i = 0; i < 120 && w.player.hp === hp; i++) tick(w, 1, ['right']);
    expect(hp - w.player.hp).toBe(ENEMY_DEFS.guard.contactDamage);
    expect(w.player.invuln).toBeGreaterThan(0);
    expect(w.player.vel.x).toBeLessThan(0); // pushed away from the guard
  });

  it('a downed / hit-stunned enemy does not hurt on touch', () => {
    const w = makeWorld([], [{ kind: 'guard', x: 215, y: 400, facing: -1 }]);
    const g = w.enemies[0];
    const touch = (): void => {
      tick(w, 40); // any hurt state from the spawn is over
      w.player.placeAt(g.cx, 400); // standing inside the guard
      w.player.hp = w.tuning.maxHp;
      w.player.invuln = 0;
    };
    touch();
    g.hitstun = 30;
    tick(w, 1);
    expect(w.player.hp).toBe(w.tuning.maxHp);
    g.hitstun = 0;
    touch();
    g.hitstun = 0;
    tick(w, 1);
    expect(w.player.hp).toBe(w.tuning.maxHp - ENEMY_DEFS.guard.contactDamage); // control: an able guard does hurt
  });
});

describe('assassination', () => {
  it('unaware normal enemy is incapacitated instantly from behind', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 225, y: 400, facing: 1 }]); // faces away from the player
    const e = w.enemies[0];
    tick(w, 2);
    expect(w.skills.assassinTarget).toBe(e);
    tick(w, 1, [], ['testAssassinate']);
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
    // right behind the elite but not touching it (touching an enemy now hurts)
    const w = makeWorld([], [{ kind: 'elite', x: 243, y: 400, facing: 1 }, { kind: 'boss', x: 600, y: 400 }]);
    const elite = w.enemies[0];
    tick(w, 2);
    tick(w, 1, [], ['testAssassinate']);
    tick(w, 50);
    expect(elite.down).toBe(false);
    expect(elite.hp).toBeLessThan(elite.def.hp);
    const boss = w.enemies[1];
    w.player.placeAt(boss.cx - 30, 400);
    tick(w, 2);
    expect(w.skills.assassinTarget).toBeNull();
    tick(w, 1, [], ['testAssassinate']);
    tick(w, 40);
    expect(boss.hp).toBe(boss.def.hp);
  });

  it('ceiling ambush: assassinate an enemy below while hanging', () => {
    // ceiling 150px above the floor (x1.5 of the former 100px room for the 96px heroine)
    const w = makeWorld([{ x: 0, y: 240, w: 600, h: 10 }], [{ kind: 'patrol', x: 210, y: 400, facing: 1 }]);
    w.player.placeAt(200, 400);
    tick(w, 1, ['up', 'jump'], ['jump']);
    tick(w, 20, ['up', 'jump']);
    expect(w.player.move).toBe('ceilingCling');
    expect(w.skills.assassinTarget).toBe(w.enemies[0]);
    tick(w, 1, [], ['testAssassinate']);
    tick(w, 50);
    expect(w.enemies[0].down).toBe(true);
  });
});

describe('lure (test input F near a lure post)', () => {
  it('lure draws unaware enemies to investigate', () => {
    const w = makeWorld([], [{ kind: 'patrol', x: 500, y: 400, facing: 1 }]);
    w.stage.interactables.push({ id: 9, kind: 'lure', x: 205, y: 400 });
    tick(w, 1, [], ['testAssassinate']);
    const e = w.enemies[0];
    expect(e.alert).toBe('suspicious');
    const x0 = e.cx;
    tick(w, 60, ['testSneak']);
    expect(e.cx).toBeLessThan(x0 - 10);
  });
});

describe('enemy attacks', () => {
  it('melee enemy telegraphs then damages (no guard exists)', () => {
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
    w.teleport('H');
    for (let i = 0; i < 3; i++) w.update();
    return w;
  };
  it('activates in the arena, uses several patterns with telegraphs, and is vulnerable afterwards', () => {
    const w = bossWorld();
    w.flags.god = true;
    const boss = w.enemies.find((e) => e.def.boss)!;
    w.player.placeAt(w.stage.bossArena.x0 + 120, w.stage.bossArena.floorY);
    const attacks = new Set<string>();
    let telegraphed = 0, vulnerable = 0;
    for (let i = 0; i < 60 * 40; i++) {
      tick(w);
      if (boss.attack) { attacks.add(boss.attack.id); if (boss.attack.frame === 1) telegraphed++; }
      if (boss.vulnerable) vulnerable++;
    }
    expect(boss.phase).toBeGreaterThan(0);
    expect(attacks.size).toBeGreaterThanOrEqual(4);
    expect(telegraphed).toBeGreaterThan(5);
    expect(vulnerable).toBeGreaterThan(60);
  });

  it('covers melee, ranged, dash, aerial and AoE patterns; every one has a windup ≥ 0.4s', () => {
    for (const id of ['slam', 'orbs', 'rush', 'airSlam', 'nova'] as const) expect(BOSS_PATTERN_IDS).toContain(id);
    for (const id of BOSS_PATTERN_IDS) expect(BOSS_ATTACKS[id].windup, id).toBeGreaterThanOrEqual(24);
    for (const id of BOSS_PATTERN_IDS) expect(BOSS_ATTACKS[id].recovery, id).toBeGreaterThanOrEqual(30);
  });

  /** Force a pattern with the player at `dx` from the boss; `dodge` drives the player each frame. */
  const runPattern = (id: (typeof BOSS_PATTERN_IDS)[number], dx: number, dodge: (w: GameWorld, f: number) => void) => {
    const w = bossWorld();
    const boss = w.enemies.find((e) => e.def.boss)!;
    w.player.placeAt(boss.cx + dx, w.stage.bossArena.floorY);
    tick(w, 2);
    forceBossPattern(boss, w, id);
    const hp = w.player.hp;
    for (let f = 0; f < 240 && boss.attack; f++) dodge(w, f);
    return { w, boss, hurt: w.player.hp < hp };
  };
  const idle = (w: GameWorld) => tick(w);

  it('each pattern hits a player who does nothing (sanity)', () => {
    expect(runPattern('slam', -bs(40), idle).hurt).toBe(true); // bigger boss body: -40 would overlap it
    expect(runPattern('rush', -160, idle).hurt).toBe(true);
    expect(runPattern('nova', -120, idle).hurt).toBe(true);
  });

  it('patterns are avoidable without guard/parry: jump over the rush and the nova ring, back off from the slam', () => {
    // rush: jump when the boss gets close
    const rush = runPattern('rush', -170, (w, f) => {
      const b = w.enemies.find((e) => e.def.boss)!;
      const near = Math.abs(b.cx - w.player.cx) < 150 && b.attack && b.attack.frame >= b.attack.windup;
      tick(w, 1, near ? ['jump'] : [], near && w.player.grounded ? ['jump'] : []);
      void f;
    });
    expect(rush.hurt).toBe(false);
    // nova: jump when a ring edge approaches
    const nova = runPattern('nova', -110, (w) => {
      const b = w.enemies.find((e) => e.def.boss)!;
      const rects = bossHitRects(b, w);
      const near = rects.some((r) => Math.abs(r.x + r.w / 2 - w.player.cx) < 60);
      tick(w, 1, near ? ['jump'] : [], near && w.player.grounded ? ['jump'] : []);
    });
    expect(nova.hurt).toBe(false);
    // slam: dash away during the windup
    const slam = runPattern('slam', -bs(40), (w, f) => tick(w, 1, ['left'], f === 2 ? ['dash'] : []));
    expect(slam.hurt).toBe(false);
  });

  it('orbs are ranged projectiles (kind orb)', () => {
    const r = runPattern('orbs', -150, (w) => tick(w));
    void r;
    const w = bossWorld();
    const boss = w.enemies.find((e) => e.def.boss)!;
    w.player.placeAt(boss.cx - 150, w.stage.bossArena.floorY);
    forceBossPattern(boss, w, 'orbs');
    tick(w, BOSS_ATTACKS.orbs.windup + 2);
    expect(w.combatSys.projectiles.some((p) => p.kind === 'orb')).toBe(true);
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
    w.player.placeAt(w.stage.bossArena.x0 + 120, w.stage.bossArena.floorY);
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
    const actions: any[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'prevWeapon', 'nextWeapon', 'testSneak', 'testAssassinate'];
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    for (const z of w.stage.zones) {
      w.teleport(z.id);
      let held: any[] = [];
      for (let i = 0; i < 900; i++) {
        if (i % 12 === 0) held = actions.filter(() => rnd() < 0.18);
        const pressed = held.filter(() => rnd() < 0.3);
        w.update(InputState.of({ held, pressed }));
        const p = w.player;
        expect(Number.isFinite(p.box.x) && Number.isFinite(p.box.y) && Number.isFinite(p.vel.x)).toBe(true);
        expect(w.collision.overlapsSolid(p.box), `zone ${z.id} frame ${i} move ${p.move}`).toBe(false);
      }
    }
  });
});
