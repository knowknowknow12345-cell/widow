import { describe, expect, it } from 'vitest';
import type { GameWorld } from '../src/core/GameWorld';
import type { Solid } from '../src/physics/Collision';
import type { EnemySpawn } from '../src/stages/StageData';
import { GRENADE, onScreen, portMuzzle, RIFLE, SHOTGUN } from '../src/enemies/PortAI';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { gimmickWorld, run, step, until } from './helpers';

/** Harbour soldiers (STAGE 02 명세 21–26): burst rifle, shotgun, grenadier, baton. */
const world = (s: Omit<EnemySpawn, 'facing'>, extra: Omit<Solid, 'id'>[] = []): GameWorld => gimmickWorld([], extra, [{ facing: -1, ...s }]);
const shots = (w: GameWorld, kind: string) => w.combatSys.projectiles.filter((p) => p.kind === kind);

describe('burst rifle', () => {
  it('ready pose first, then 4–6 rounds one after another along one line, then a long reload', () => {
    const w = world({ kind: 'portRifle', x: 440, y: 400, hold: true }), e = w.enemies[0], p = w.player;
    w.flags.god = true;
    expect(until(w, () => e.attack?.id === 'portBurst', 300)).toBeGreaterThan(20);
    expect(shots(w, 'bullet').length).toBe(0);
    const at: number[] = [], ang: number[] = [];
    let seen = new Set<number>(), t = 0;
    while (e.attack?.id === 'portBurst') {
      run(w, 1); t++;
      for (const b of shots(w, 'bullet')) if (!seen.has(b.id)) { seen.add(b.id); at.push(t); ang.push(Math.atan2(b.vy, b.vx)); }
    }
    expect(at.length).toBeGreaterThanOrEqual(4);
    expect(at.length).toBeLessThanOrEqual(6);
    expect(at[0]).toBeGreaterThanOrEqual(30); // a readable wind-up
    for (let i = 1; i < at.length; i++) { expect(at[i] - at[i - 1]).toBe(RIFLE.every); expect(ang[i]).toBeCloseTo(ang[0], 6); }
    expect(e.attack?.id).toBe('portReload');
    const open = until(w, () => e.attack?.id === 'portBurst', 400);
    expect(open).toBeGreaterThan(60);
    expect(p.dead).toBe(false);
  });

  it('one jump at the first shot clears the whole burst', () => {
    const w = world({ kind: 'portRifle', x: 440, y: 400, hold: true }), e = w.enemies[0], p = w.player;
    until(w, () => shots(w, 'bullet').length > 0, 400);
    const d = shots(w, 'bullet')[0].x - p.cx - 13;
    run(w, Math.max(0, Math.floor((d / RIFLE.speed) * 60) - 7)); // when the first one is close
    run(w, 60, ['jump'], ['jump']);
    expect(p.hp).toBe(100);
    expect(e.down).toBe(false);
    // towards the shooter there is far more room: any press between 20 and 6 ticks before it
    for (const early of [20, 14, 9, 6]) {
      const w2 = world({ kind: 'portRifle', x: 440, y: 400, hold: true }), p2 = w2.player;
      until(w2, () => shots(w2, 'bullet').length > 0, 400);
      const d2 = shots(w2, 'bullet')[0].x - p2.cx - 13;
      run(w2, Math.max(0, Math.floor((d2 / RIFLE.speed) * 60) - early));
      for (let i = 0; i < 26; i++) step(w2, i < 22 ? ['jump', 'right'] : ['right'], i === 0 ? ['jump'] : []);
      expect(p2.hp, `${early} ticks early`).toBe(100);
    }
  });

  it('standing still, a burst hurts once (the hurt invulnerability covers the rest of it)', () => {
    const w = world({ kind: 'portRifle', x: 440, y: 400, hold: true }), p = w.player;
    until(w, () => p.hp < 100, 500);
    expect(p.hp).toBe(100 - RIFLE.damage);
    until(w, () => shots(w, 'bullet').length === 0, 200);
    expect(p.hp).toBe(100 - RIFLE.damage);
  });

  it('never opens fire from off the screen or through a wall', () => {
    const far = world({ kind: 'portRifle', x: 700, y: 400, hold: true });
    far.enemies[0].alert = 'combat'; far.enemies[0].awareness = 1.5;
    run(far, 300);
    expect(onScreen(far, far.enemies[0])).toBe(false);
    expect(shots(far, 'bullet').length).toBe(0);
    const wall = world({ kind: 'portRifle', x: 440, y: 400, hold: true }, [{ x: 320, y: 200, w: 30, h: 200 }]);
    wall.enemies[0].alert = 'combat'; wall.enemies[0].awareness = 1.5;
    for (let i = 0; i < 300; i++) { run(wall, 1); expect(shots(wall, 'bullet').length).toBe(0); }
  });

  it('from the top of a container it aims down at her', () => {
    const w = world({ kind: 'portRifle', x: 420, y: 272, hold: true }, [{ x: 400, y: 272, w: 160, h: 128 }]), e = w.enemies[0];
    until(w, () => shots(w, 'bullet').length > 0, 500);
    const b = shots(w, 'bullet')[0];
    expect(b.vy).toBeGreaterThan(60);
    expect(e.feetY).toBe(272);
    const m = portMuzzle(e);
    expect(m.y).toBeLessThan(272);
  });

  it('a hit interrupts the burst, and it does not start over at once', () => {
    const w = world({ kind: 'portRifle', x: 300, y: 400, hold: true }), e = w.enemies[0];
    w.flags.god = true;
    until(w, () => e.attack?.id === 'portBurst' && e.attack.frame > 10, 400);
    e.hp = 999;
    step(w, ['right'], []); run(w, 10, ['right']);
    step(w, [], ['attack']);
    until(w, () => e.attack === null, 60);
    expect(e.attack).toBeNull();
    expect(e.cooldown).toBeGreaterThan(60);
  });

  it('diving is cover: a round loses its force in water at once', () => {
    const w = gimmickWorld([{ id: 'sea', kind: 'water', rects: [{ x: 260, y: 300, w: 400, h: 100 }], level: 300 }], [], [{ kind: 'portRifle', x: 700, y: 300, facing: -1, hold: true }]);
    const e = w.enemies[0];
    const b = w.combatSys.spawnEnemyProjectile(e, 'bullet', 420, 280, -200, 240, 20, 3, 2);
    until(w, () => b.y > 300, 60);
    const x = b.x;
    until(w, () => b.dead, 60);
    expect(b.dead).toBe(true);
    expect(Math.abs(b.x - x)).toBeLessThan(40);
  });
});

describe('shotgun', () => {
  it('comes close, short aim, a fan of pellets of short range, longer reload than the rifle', () => {
    const w = world({ kind: 'portShotgun', x: 450, y: 400 }), e = w.enemies[0], p = w.player;
    w.flags.god = true;
    until(w, () => e.attack?.id === 'portBlast', 600);
    expect(Math.abs(e.cx - p.cx)).toBeLessThanOrEqual(SHOTGUN.range);
    const aim = until(w, () => shots(w, 'pellet').length > 0, 100);
    expect(aim).toBeGreaterThanOrEqual(20);
    expect(aim).toBeLessThan(RIFLE.ready);
    const ps = shots(w, 'pellet');
    expect(ps.length).toBe(SHOTGUN.pellets);
    const a = ps.map((q) => Math.atan2(q.vy, -q.vx));
    expect(Math.max(...a) - Math.min(...a)).toBeCloseTo((SHOTGUN.spread * 2 * Math.PI) / 180, 1);
    const x0 = ps[0].x;
    until(w, () => shots(w, 'pellet').length === 0, 100);
    expect(Math.abs(x0 - ps[0].x)).toBeLessThan(200);
    expect(SHOTGUN.reload).toBeGreaterThan(RIFLE.reload);
  });

  it('several pellets of one blast hurt once, even without the hurt invulnerability', () => {
    const w = world({ kind: 'portShotgun', x: 290, y: 400, hold: true }), p = w.player;
    w.tuning.invulnTime = 0;
    until(w, () => shots(w, 'pellet').length > 0, 400);
    for (let i = 0; i < 40; i++) { run(w, 1); p.invuln = 0; }
    expect(p.hp).toBe(100 - SHOTGUN.damage);
  });
});

describe('grenadier', () => {
  it('wind-up, a parabola over an obstacle, a short fuse with its landing point known, then one blast', () => {
    const w = world({ kind: 'portBomber', x: 460, y: 400, hold: true }, [{ x: 300, y: 300, w: 40, h: 100 }]), p = w.player;
    until(w, () => shots(w, 'grenade').length > 0, 500);
    const g = shots(w, 'grenade')[0];
    expect(g.vy).toBeLessThan(0);
    expect(g.mark).toBeDefined();
    expect(Math.abs(g.mark!.x - p.cx)).toBeLessThan(30);
    let top = g.y;
    until(w, () => { top = Math.min(top, g.y); return g.fuse !== undefined; }, 200);
    expect(top).toBeLessThan(300);
    const n = until(w, () => g.dead, 200);
    expect(n).toBeGreaterThanOrEqual(30);
    run(w, 2);
    expect(w.combatSys.enemyBlasts.length).toBe(1);
    expect(p.hp).toBe(100 - GRENADE.damage); // she stood there: hurt, not killed
    expect(p.dead).toBe(false);
  });

  it('walking away after it lands is enough', () => {
    const w = world({ kind: 'portBomber', x: 460, y: 400, hold: true }), p = w.player;
    until(w, () => shots(w, 'grenade').some((g) => g.fuse !== undefined), 500);
    run(w, 60, ['left']);
    expect(p.hp).toBe(100);
  });

  it('a grenade lying on a container that moves away falls on', () => {
    const w = world({ kind: 'portBomber', x: 900, y: 400, hold: true });
    const slab: Solid = { id: 990000, x: 300, y: 340, w: 40, h: 10 };
    w.collision.addDynamic(slab);
    const g = w.combatSys.throwGrenade(w.enemies[0], 320, 300, 0, 0, 30);
    until(w, () => g.fuse !== undefined, 60);
    expect(g.y).toBeLessThan(341);
    slab.disabled = true;
    until(w, () => g.y > 390, 60);
    expect(g.y).toBeGreaterThan(390);
  });
});

describe('baton and shared rules', () => {
  it('the baton man uses the ordinary melee AI with a readable swing', () => {
    const w = world({ kind: 'portMelee', x: 380, y: 400 }), e = w.enemies[0], p = w.player;
    e.noContact = true;
    until(w, () => e.attack?.id === 'portBaton', 600);
    until(w, () => p.hp < 100, 60);
    expect(p.hp).toBe(84);
  });

  it('nobody walks into spikes', () => {
    const w = gimmickWorld([{ id: 's', kind: 'spikes', dir: 'up', rect: { x: 300, y: 388, w: 64, h: 12 } }], [], [{ kind: 'portMelee', x: 460, y: 400, facing: -1 }]);
    w.enemies[0].alert = 'combat'; w.enemies[0].awareness = 1.5;
    run(w, 400);
    expect(w.enemies[0].down).toBe(false);
    expect(w.enemies[0].box.x).toBeGreaterThan(350);
  });

  it('numbers stay on STAGE 01\'s scale (a single shot 30, contact 20, guard HP 24–70); no one-shot attacks', () => {
    for (const k of ['portMelee', 'portRifle', 'portShotgun', 'portBomber'] as const) {
      expect(ENEMY_DEFS[k].hp).toBeGreaterThanOrEqual(24);
      expect(ENEMY_DEFS[k].hp).toBeLessThanOrEqual(70);
      expect(ENEMY_DEFS[k].contactDamage).toBe(20);
    }
    for (const d of [RIFLE.damage, SHOTGUN.damage, GRENADE.damage]) expect(d).toBeLessThanOrEqual(30);
  });

  it('the wire reaches them: spin slash on arrival', () => {
    const w = world({ kind: 'portRifle', x: 440, y: 400, hold: true }), e = w.enemies[0];
    w.flags.aiStop = true;
    e.hp = 500;
    step(w, ['right'], ['wire']);
    expect(w.thread.lastResult).toBe('enemy');
    until(w, () => e.hp < 500, 90);
    expect(e.hp).toBe(475);
  });
});
