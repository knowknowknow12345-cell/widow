import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/camera/Camera';
import { ATTACKS } from '../src/combat/AttackData';
import { BOSS_SCALE, ENEMY_SCALE, PLAYER_COLLIDER, STAND_HEIGHT } from '../src/config/CharacterScale';
import { DEFAULT_TUNING } from '../src/config/Tuning';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { makeWorld, run } from './helpers';

describe('4-head scale revision', () => {
  it('heroine is 96px with a collider independent of the sprite', () => {
    expect(STAND_HEIGHT).toBe(96);
    const w = makeWorld();
    expect(w.player.box.h).toBe(PLAYER_COLLIDER.h);
    expect(w.player.box.w).toBe(PLAYER_COLLIDER.w);
    expect(PLAYER_COLLIDER.h).toBeLessThan(STAND_HEIGHT); // ponytail / hair excluded
  });

  it('enemy heights stay in the recommended bands and keep their relative order', () => {
    const d = ENEMY_DEFS;
    expect(d.flyer.h).toBeGreaterThanOrEqual(30);
    expect(d.melee.h).toBeGreaterThanOrEqual(85);
    expect(d.melee.h).toBeLessThanOrEqual(105);
    expect(d.elite.h).toBeGreaterThan(d.melee.h);
    expect(d.elite.h).toBeLessThanOrEqual(145);
    expect(d.boss.h).toBeGreaterThan(d.elite.h);
    // HP / damage are not scaled by size
    expect(d.melee.hp).toBe(60);
    expect(d.boss.hp).toBe(1400);
    expect(ENEMY_SCALE).toBeGreaterThan(BOSS_SCALE);
  });

  it('attack data keeps damage and timing; only shapes scale', () => {
    const a = ATTACKS.sword1;
    expect(a.damage).toBe(15);
    // user request: sword damage raised x1.5, thread needle shots 4 each
    expect([ATTACKS.sword2.damage, ATTACKS.sword3.damage, ATTACKS.swordAir.damage, ATTACKS.swordCharge.damage]).toEqual([18, 27, 17, 60]);
    for (const id of ['needle1', 'needleAir', 'needleCharge']) expect(ATTACKS[id].projectile!.damage).toBe(4);
    expect(a.startup).toBe(3);
    expect(a.active).toBe(4);
    expect(a.hitboxes[0].w).toBeGreaterThan(0);
  });

  it('camera zoom is manual: default 1, never changed by the game', () => {
    expect(DEFAULT_TUNING.cameraZoom).toBe(1);
    const w = makeWorld();
    run(w, 60, ['right']);
    expect(w.camera.zoom).toBe(1);
    expect(w.camera.viewW).toBe(VIEW_W);
    w.tuning.cameraZoom = 1.25;
    run(w, 2);
    expect(w.camera.viewW).toBeCloseTo(VIEW_W / 1.25);
    expect(w.camera.viewH).toBeCloseTo(VIEW_H / 1.25);
    // the player stays inside the visible area at the new zoom
    const p = w.player;
    run(w, 60);
    expect(p.cx).toBeGreaterThan(w.camera.x);
    expect(p.cx).toBeLessThan(w.camera.x + w.camera.viewW);
  });

  it('debug enemy size scale applies on reset and leaves HP unchanged', () => {
    const w = makeWorld([], [{ kind: 'melee', x: 500, y: 400 }]);
    const e = w.enemies[0];
    expect(e.box.h).toBe(ENEMY_DEFS.melee.h);
    w.tuning.enemySizeScale = 1.2;
    w.resetEnemies();
    expect(e.box.h).toBe(Math.round(ENEMY_DEFS.melee.h * 1.2));
    expect(e.feetY).toBeCloseTo(400);
    expect(e.hp).toBe(ENEMY_DEFS.melee.hp);
  });

  it('debug attack range scale grows hitboxes about the player', () => {
    const w = makeWorld();
    run(w, 1, [], ['attack']);
    run(w, 3);
    const base = w.combat.hitRects();
    expect(base.length).toBeGreaterThan(0);
    w.tuning.attackRangeScale = 1.5;
    const big = w.combat.hitRects();
    expect(big[0].w).toBeCloseTo(base[0].w * 1.5);
    expect(big[0].h).toBeCloseTo(base[0].h * 1.5);
  });
});

describe('stage fixes for the 80px collider', () => {
  it('a crouching heroine is hidden behind 4-tile low cover (stealth zone)', async () => {
    const { canSee } = await import('../src/enemies/EnemyAI');
    // cover 32x64 right in front of the player, patrol facing her 170px away (sight range 190)
    const w = makeWorld([{ x: 224, y: 336, w: 32, h: 64 }], [{ kind: 'patrol', x: 370, y: 400, facing: -1 }]);
    run(w, 10, ['down']);
    expect(w.player.box.h).toBe(PLAYER_COLLIDER.crouchH);
    const e = w.enemies[0];
    expect(canSee(w, e)).toBe(false);
    run(w, 10); // stand up
    expect(w.player.box.h).toBe(PLAYER_COLLIDER.h);
    expect(canSee(w, e)).toBe(true);
  });

  it('the boss arena entrance under the left wall fits the standing collider', async () => {
    const { buildTestStage } = await import('../src/stages/TestStage');
    const st = buildTestStage();
    const wall = st.solids.find((s) => s.x === 770 * st.tile && s.y === 40 * st.tile)!;
    const floor = st.solids.find((s) => s.x === 770 * st.tile && s.w === 90 * st.tile && s.y > wall.y)!;
    expect(floor.y - (wall.y + wall.h)).toBeGreaterThanOrEqual(PLAYER_COLLIDER.h + 8);
  });
});
