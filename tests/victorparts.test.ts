import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/Actions';
import { ATTACKS } from '../src/combat/AttackData';
import type { PartId } from '../src/config/AtParts';
import { VictorBot } from './victorbot';
import { Arena } from './victorstage';

const with_ = (a: Arena, ...ids: PartId[]): Arena => { a.w.parts = new Set(ids); return a; };
const cling = (a: Arena, y: number, side: 1 | -1): void => {
  a.put(side > 0 ? a.room.x1 - a.room.x0 - 10 : 10, a.room.ceil + y + 40);
  a.p.grounded = false;
  a.w.movement.refreshContacts();
  a.w.movement.surface.enterWall(side);
  a.go();
};

describe('AT parts in the fight (명세 43–44)', () => {
  it('ricochet: a needle that comes back from the wall hurts him', () => {
    for (const on of [false, true]) {
      const a = with_(new Arena().fight(), ...(on ? ['ricochet' as const] : []));
      a.w.flags.aiStop = true;
      a.e.noContact = true;
      a.e.box.x = a.room.x1 - 180;
      a.w.combatSys.spawnPlayerProjectile(a.e.cx + 80, a.e.cy, 1, 0, ATTACKS.needle1); // away from him, to the wall
      a.go(90);
      expect(a.e.hp < 300).toBe(on);
    }
  });

  it('deflector: a sword stroke does not remove his debris', () => {
    const a = with_(new Arena().fight().second(), 'deflector');
    a.w.flags.god = true;
    a.mode('debris');
    a.until(() => a.room.chunks.some((c) => c.state === 'fly'), 200);
    const n = a.room.chunks.length;
    for (let i = 0; i < 40; i++) a.go(1, ['right'], i % 5 === 0 ? ['attack'] : []);
    expect(a.room.chunks.length).toBe(n);
  });

  it('repeater: his wound is no kill, the cooldown of the wire stays; refresh and release work as ever', () => {
    const a = with_(new Arena().fight().second(), 'repeater');
    a.go(3);
    a.w.flags.aiStop = true;
    a.e.noContact = true; a.e.vel.set(0, 0);
    cling(a, a.e.cy - a.room.ceil, 1);
    a.go(1, [], ['wire']);
    expect(a.until(() => a.w.thread.phase === 'spin', 40)).toBe(true);
    a.until(() => a.w.thread.phase === 'idle', 40);
    expect(a.e.hp).toBe(125);
    expect(a.w.thread.cooldown).toBeGreaterThan(0.5);
    const b = with_(new Arena().fight().second(), 'refresh', 'release');
    b.w.flags.aiStop = true;
    b.e.hurtbox.active = false; b.e.noContact = true;
    cling(b, 200, 1);
    b.p.airDashesLeft = 0;
    b.go(1, ['left'], ['wire']);
    b.until(() => b.w.thread.phase === 'travel' && b.her.x < 260, 40);
    expect(b.p.airDashesLeft).toBeGreaterThan(0);
    b.go(1, ['left', 'jump'], ['jump']);
    expect(b.p.move).toBe('jump');
    expect(b.w.thread.phase).toBe('idle');
  });

  it('reverse: a dash turns round in here as well', () => {
    const a = with_(new Arena().fight(), 'reverse');
    a.w.flags.aiStop = true; a.e.noContact = true;
    a.put(250);
    a.go(4, ['right', 'dash'], ['dash']);
    a.go(3, ['left', 'dash']);
    expect(a.p.vel.x).toBeLessThan(-300);
  });
});

describe('the room holds (명세 11, 44, 60)', () => {
  const inside = (a: Arena): boolean => a.p.box.x >= a.room.x0 - 0.5 && a.p.box.x + a.p.box.w <= a.room.x1 + 0.5 && a.p.box.y >= a.room.ceil - 0.5 && a.p.feetY <= a.room.floor + 0.5;
  const KEYS: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'nextWeapon'];

  it.each([1, 2])('whatever keys, whatever parts, phase %i: she never gets out, and nothing breaks', (phase) => {
    for (let run = 0; run < 5; run++) {
      const a = with_(new Arena().fight(run * 13 + 5), 'refresh', 'release', 'reverse', 'ricochet', 'repeater', 'deflector');
      if (phase === 2) a.second();
      a.w.flags.god = true;
      let seed = run * 97 + phase * 7 + 3;
      const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      let held: Action[] = [];
      for (let i = 0; i < 1500 && a.d.phase === 'play'; i++) {
        if (i % 7 === 0) held = KEYS.filter(() => rnd() < 0.3);
        a.e.hp = phase === 1 ? 300 : 150;
        a.go(1, held, i % 7 === 0 ? held : []);
        if (a.p.dead) break;
        expect(Number.isFinite(a.p.cx + a.p.cy + a.e.cx + a.e.cy)).toBe(true);
        expect(inside(a)).toBe(true);
        expect(a.e.box.x).toBeGreaterThanOrEqual(a.room.x0 - 1);
        expect(a.e.box.x + a.e.box.w).toBeLessThanOrEqual(a.room.x1 + 1);
      }
    }
  }, 30000);
});

describe('he can be beaten with nothing but her keys (명세 40, 64)', () => {
  it('no parts, sword and wire only, 0.2 s to react: most rounds are won', () => {
    let won = 0;
    for (const seed of [100, 177, 331, 793]) {
      const a = new Arena().fight(seed), bot = new VictorBot(a.w);
      a.w.parts = new Set();
      expect([a.w.flags.god, a.w.flags.infiniteHp]).toEqual([false, false]);
      let n = 0;
      for (; n < 60 * 180 && !a.p.dead && !a.e.down; n++) { a.w.update(bot.input()); a.w.sounds.length = 0; }
      if (a.e.down && a.p.hp > 0) won++;
    }
    expect(won).toBeGreaterThanOrEqual(2);
  }, 60000);
});
