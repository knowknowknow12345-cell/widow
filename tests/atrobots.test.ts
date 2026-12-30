import { describe, expect, it } from 'vitest';
import type { GameWorld } from '../src/core/GameWorld';
import type { Solid } from '../src/physics/Collision';
import type { EnemySpawn } from '../src/stages/StageData';
import { DRONE, GUN, PRESS, SHIELD } from '../src/enemies/AtRobots';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { onScreen } from '../src/enemies/PortAI';
import { gimmickWorld, run, step, until } from './helpers';

/** The AT machines (STAGE 03 명세 9). Flat floor y = 400, she stands at x = 200 looking right. */
const world = (s: EnemySpawn, extra: Omit<Solid, 'id'>[] = []): GameWorld => gimmickWorld([], extra, [{ facing: -1, ...s }]);
const shots = (w: GameWorld) => w.combatSys.projectiles.filter((p) => p.kind === 'atShot');
const place = (w: GameWorld, x: number) => { w.player.box.x = x - 10; w.player.prevX = w.player.box.x; };
const slash = (w: GameWorld) => { step(w, [], ['attack']); run(w, 14); };

describe('the first values (명세 9.1–9.4)', () => {
  it('HP and damage', () => {
    expect((['atFlyer', 'atShield', 'atCrusher', 'atTurret'] as const).map((k) => ENEMY_DEFS[k].hp)).toEqual([35, 60, 90, 30]);
    expect([SHIELD.damage, PRESS.damage]).toEqual([30, 15]);
  });
});

describe('AT drone', () => {
  it('finds her, announces the shot, sends it where she was when it locked, then hangs there open', () => {
    const w = world({ kind: 'atFlyer', x: 430, y: 400 }), e = w.enemies[0];
    until(w, () => !!e.attack, 400); let n = 0; const from = w.player.hp;
    while (!shots(w).length && n < 200) { run(w, 1); n++; }
    expect(n).toBeGreaterThanOrEqual(DRONE.windup - 2); expect(n).toBeGreaterThan(30);
    const s = shots(w)[0]; expect(Math.abs((s.y + ((w.player.cx - s.x) / s.vx) * s.vy) - w.player.cy)).toBeLessThan(14);
    let open = 0; while (e.attack) { run(w, 1); open++; } expect(open).toBeGreaterThanOrEqual(40);
    run(w, 60); expect(from - w.player.hp).toBe(30);
  });
  it('keeps its distance, but backs away only so far: the sword alone reaches it', () => {
    const w = world({ kind: 'atFlyer', x: 460, y: 400 }), e = w.enemies[0]; w.flags.god = true;
    until(w, () => e.alert === 'combat', 400); run(w, 60); expect(Math.abs(e.cx - w.player.cx)).toBeGreaterThan(90);
    let t = 0;
    for (; t < 900 && !e.down; t++) { // run at it, jump under it, cut
      const d = e.cx - w.player.cx, near = Math.abs(d) < 74, dir = d > 0 ? 'right' as const : 'left' as const;
      step(w, [...(near ? [] : [dir]), 'jump'], [...(near && w.player.grounded ? ['jump' as const] : []), ...(near && !w.player.grounded && t % 3 === 0 ? ['attack' as const] : [])]);
    }
    expect(e.down).toBe(true); expect(t).toBeLessThan(700);
  });
});

describe('AT shield bearer', () => {
  const guarded = () => { const w = world({ kind: 'atShield', x: 330, y: 400, hold: true }), e = w.enemies[0]; w.flags.god = true; until(w, () => e.shield >= 1, 300); return { w, e }; };
  it('the shield goes up when he sees her and stops sword and needle from ahead', () => {
    const { w, e } = guarded(); place(w, 282); e.cooldown = 99; slash(w); expect(e.hp).toBe(60);
    run(w, 40); e.cooldown = 99; step(w, [], ['nextWeapon']); run(w, 3); step(w, [], ['attack']); e.cooldown = 99; run(w, 30); expect(e.hp).toBe(60); expect(e.shield).toBe(1);
  });
  it('from behind it does nothing; he turns only after a while', () => {
    const { w, e } = guarded(); place(w, 376); w.player.facing = -1; e.cooldown = 99; run(w, 2);
    let t = 0; while (e.facing === -1 && t < 200) { run(w, 1); t++; } expect(t).toBeGreaterThanOrEqual(30); expect(t).toBeLessThan(60);
    const b = guarded(); place(b.w, 376); b.w.player.facing = -1; slash(b.w); expect(b.e.hp).toBeLessThan(60);
  });
  it('it is down while he winds up, strikes and recovers: then blows from ahead land', () => {
    const { w, e } = guarded(); place(w, 280); until(w, () => !!e.attack, 200); run(w, 8); expect(e.shield).toBe(0);
    slash(w); expect(e.hp).toBeLessThan(60);
    const c = guarded(); c.w.flags.god = false; place(c.w, 280); until(c.w, () => !!c.e.attack, 200); let n = 0; while (c.w.player.hp === 100 && n < 99) { run(c.w, 1); n++; }
    expect(n).toBeGreaterThanOrEqual(28); expect(c.w.player.hp).toBe(70); let open = 0; while (c.e.attack) { run(c.w, 1); open++; } expect(open).toBeGreaterThan(35);
  });
});

describe('compactor', () => {
  it('slow, a long raise, one heavy blow, a long opening; blows do not interrupt it', () => {
    const w = world({ kind: 'atCrusher', x: 420, y: 400 }), e = w.enemies[0];
    until(w, () => !!e.attack, 600); expect(Math.abs(e.vel.x)).toBeLessThanOrEqual(44);
    let n = 0; while (w.player.hp === 100 && n < 120) { run(w, 1); n++; }
    expect(n).toBeGreaterThanOrEqual(45); expect(w.player.hp).toBe(85); let open = 0; while (e.attack) { run(w, 1); open++; } expect(open).toBeGreaterThan(70);
    w.flags.god = true; until(w, () => !!e.attack, 400); w.combatSys.hitEnemy(e, { id: 't', kind: 'basic', weapon: 'sword', damage: 10, knockback: { x: 100, y: -50 }, hitstun: 12, hitstop: 0, shake: 0 } as never, 1); expect(e.attack).not.toBeNull(); expect(e.hp).toBe(80);
  });
  it('a dash away during the raise is enough', () => {
    const w = world({ kind: 'atCrusher', x: 420, y: 400 }), e = w.enemies[0]; until(w, () => !!e.attack, 600); run(w, 20); run(w, 19, ['left', 'dash'], ['dash']); run(w, 60); expect(w.player.hp).toBe(100);
  });
});

describe('AT turret', () => {
  it('on a ceiling or a wall: turns to her, shows its line, fires along it, waits', () => {
    for (const [mount, x, y] of [['ceiling', 320, 200], ['right', 420, 300], ['left', 40, 300]] as const) {
      const w = world({ kind: 'atTurret', x, y, mount }), e = w.enemies[0];
      if (mount === 'ceiling') expect(e.box.y).toBe(y); else expect(mount === 'right' ? e.box.x + e.box.w : e.box.x).toBe(x);
      until(w, () => !!e.attack, 400); let n = 0; while (!shots(w).length && n < 200) { run(w, 1); n++; }
      expect(n).toBeGreaterThanOrEqual(GUN.windup - 2); const s = shots(w)[0]; expect(Math.abs(Math.atan2(s.vy, s.vx) - e.aim)).toBeLessThan(0.001);
      run(w, 70); expect([mount, w.player.hp]).toEqual([mount, 70]);
      expect(until(w, () => !!e.attack, 300)).toBeGreaterThan(30); expect(e.box.y).toBe(e.prevY);
    }
  });
});

describe('all of them', () => {
  it('nothing begins an attack from off the screen; no line of sight, no shot', () => {
    for (const kind of ['atFlyer', 'atShield', 'atCrusher', 'atTurret'] as const) {
      const w = world({ kind, x: 900, y: 400 }), e = w.enemies[0]; e.alert = 'combat'; e.awareness = 1.5;
      for (let i = 0; i < 400; i++) { run(w, 1); if (e.attack && e.attack.frame < 2) expect(onScreen(w, e)).toBe(true); }
    }
    const v = world({ kind: 'atTurret', x: 320, y: 400 }, [{ x: 260, y: 200, w: 20, h: 200 }]); run(v, 400); expect(shots(v).length).toBe(0);
  });
  it('destroyed, they fall apart into lying parts, whatever did it', () => {
    for (const kind of ['atFlyer', 'atShield', 'atCrusher', 'atTurret'] as const) {
      const w = world({ kind, x: 400, y: 400, hold: true }), e = w.enemies[0]; w.combatSys.defeat(e); expect(e.severed!.pieces.length).toBe(kind === 'atTurret' ? 2 : kind === 'atFlyer' ? 4 : 6);
      run(w, 200); expect(e.severed!.pieces.every((p) => p.grounded && p.box.y < 400)).toBe(true);
    }
  });
});
