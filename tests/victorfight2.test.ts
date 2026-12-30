import { absorb } from '../src/config/AtAbilities';
import { describe, expect, it } from 'vitest';
import { ATTACKS } from '../src/combat/AttackData';
import { LOW_GRAVITY, VICTOR } from '../src/enemies/VictorData';
import { airDashRect, fightPhase, victorAction } from '../src/enemies/VictorAI';
import { stage02Save } from '../src/story/PresetSaves';
import { parseStage02 } from '../src/story/RaidSave';
import { Arena } from './victorstage';

const second = (): Arena => new Arena().fight().second();
/** She hangs on the right (or left) wall at this height of the room. */
const cling = (a: Arena, y: number, side: 1 | -1 = 1): void => {
  a.put(side > 0 ? a.room.x1 - a.room.x0 - a.p.box.w / 2 : a.p.box.w / 2, a.room.ceil + y + a.p.box.h / 2);
  a.p.grounded = false;
  a.w.movement.refreshContacts();
  a.w.movement.surface.enterWall(side);
  a.go();
  expect(a.p.move).toBe('wallCling');
};
/** He stays out of it. */
const alone = (a: Arena): Arena => { a.w.flags.aiStop = true; a.e.noContact = true; a.e.vel.set(0, 0); return a; };

describe('low gravity (명세 31, 36–40, 60)', () => {
  it('a short press goes high; held, it goes just under the spikes; falling is slow', () => {
    const rise = (hold: number): number => {
      const a = alone(second());
      cling(a, 250);
      let top = 1e9;
      a.go(1, ['jump'], ['jump']);
      for (let i = 0; i < 90; i++) { a.go(1, [...(i < hold ? ['jump' as const] : []), 'right']); top = Math.min(top, a.her.y); if (a.p.move === 'wallCling') break; }
      return 250 - top;
    };
    const tap = rise(2), full = rise(80);
    expect(tap).toBeGreaterThan(60);
    expect(tap).toBeLessThan(140);
    expect(full).toBeGreaterThan(175);
    expect(LOW_GRAVITY.jumpHeight).toBeLessThan(336 - 16 - 16 - 80); // from the very floor her head stays under the tips
    const a = alone(second());
    a.put(200, a.room.ceil + 130);
    a.p.grounded = false;
    const y = a.her.y;
    a.go(60);
    expect(a.her.y - y).toBeGreaterThan(60);
    expect(a.her.y - y).toBeLessThan(170);
    expect(a.p.vel.y).toBeLessThanOrEqual(LOW_GRAVITY.maxFall);
  });

  it('held too long from high up, she does reach the ceiling spikes: death', () => {
    const a = alone(second());
    cling(a, 150);
    a.go(1, ['jump'], ['jump']);
    a.until(() => a.p.dead, 120, ['jump']);
    expect(a.p.dead).toBe(true);
  });

  it('both rows kill through invulnerability', () => {
    for (const y of [40, 279]) {
      const a = alone(second());
      cling(a, 160);
      a.p.invuln = 600;
      a.put(200, a.room.ceil + y + 40);
      a.p.invuln = 600;
      a.p.grounded = false;
      a.until(() => a.p.dead, 60, y < 100 ? ['jump'] : []);
      if (y > 100) expect(a.p.dead).toBe(true);
    }
  });

  it('wall: no sliding, climbing as ever; wire: level, wall to wall, same height; dash as ever', () => {
    const a = alone(second());
    a.e.box.y = a.room.ceil + 30; a.e.hurtbox.active = false;
    cling(a, 200);
    a.go(120);
    expect(a.her.y).toBeCloseTo(200, 0);
    a.go(30, ['up']);
    expect(200 - a.her.y).toBeCloseTo(90, -1);
    const y = a.her.y;
    a.go(2); a.go(1, ['left'], ['wire']);
    a.until(() => !a.w.thread.active, 60); // to the cables in the middle…
    expect(Math.abs(a.p.cx - a.room.cx)).toBeLessThan(16);
    a.go(1, ['left'], ['wire']);              // …and from there to the other wall
    a.until(() => a.p.move === 'wallCling' && a.her.x < 40, 90);
    expect(a.her.x).toBeLessThan(12);
    expect(a.her.y).toBeCloseTo(y, 0);
    a.go(30);
    a.go(6, ['jump'], ['jump']);
    a.go(1, ['right', 'dash'], ['dash']);
    a.until(() => a.p.vel.x > 0, 6, ['right', 'dash']);
    expect(a.p.vel.x).toBe(a.w.tuning.airDashSpeed);
  });

  it('the wire stays level at every height while the cranes of the harbour go on working', () => {
    const a = alone(second());
    a.e.hurtbox.active = false;
    for (let i = 0; i < 24; i++) {
      cling(a, 90 + (i % 7) * 24);
      a.go(17 + i * 5);
      const y = a.her.y;
      a.go(1, ['left'], ['wire']);
      a.until(() => !a.w.thread.active, 60);
      expect(Math.abs(a.her.y - y)).toBeLessThan(2);
      a.go(1, ['left'], ['wire']);
      expect(a.until(() => a.p.move === 'wallCling' && a.her.x < 40, 60)).toBe(true);
      expect(Math.abs(a.her.y - y)).toBeLessThan(2);
    }
  });
});

describe('phase 2 patterns (명세 36–40, 60)', () => {
  it('debris, then at once the air dash, then an opening; nothing of phase 1', () => {
    const a = second(), seen: string[] = [];
    a.w.flags.god = true;
    let last = '';
    const before = { ...a.s.used };
    a.mode('hover', 5);
    a.until(() => { const k = a.s.mode; if (k !== last) seen.push(k); last = k; return seen.length >= 10; }, 60 * 60);
    expect(seen.slice(0, 10)).toEqual(['hover', 'debris', 'airDash', 'hover', 'debris', 'airDash', 'hover', 'debris', 'airDash', 'hover']);
    for (const k of ['crates', 'charge', 'plunge']) expect(a.s.used[k] ?? 0).toBe(before[k] ?? 0);
  });

  it('each piece: its line is fixed and shown for half a second; 30, once; moving off the line is enough', () => {
    const a = second();
    cling(a, 160);
    a.mode('debris');
    a.until(() => a.room.chunks.some((c) => c.state === 'aim'), 200);
    const c = a.room.chunks.find((q) => q.state === 'aim')!, dir = { ...c.dir };
    let n = 0;
    while (c.state === 'aim') { a.go(1, a.her.y < 250 ? ['down'] : []); n++; }
    expect(n).toBeGreaterThan(28);
    expect(c.dir).toEqual(dir);
    a.losses(() => c.state !== 'fly', 90);
    expect(a.p.hp).toBe(100);
    const b = second();
    cling(b, 160);
    b.e.noContact = true;
    b.mode('debris');
    const lost = b.losses(() => b.room.chunks.filter((q) => q.state === 'scrap').length > 0 && b.p.hp < 100, 400);
    expect(lost).toEqual([30]);
  });

  it('the pieces gather around him, well away from her on a wall, and are fired from there, clockwise from the top', () => {
    for (const y of [80, 160, 250]) for (const side of [1, -1] as const) {
      const a = second(), R = VICTOR.debris.ring;
      cling(a, y, side);
      a.w.flags.god = true;
      a.mode('debris');
      a.until(() => a.room.chunks.every((c) => c.state === 'held' || c.state === 'aim'), 90);
      const order: number[] = [], him = { x: a.e.cx, y: a.e.cy };
      for (const c of a.room.chunks) {
        expect(Math.abs(c.x - a.e.cx)).toBeLessThan(R.x + 8);
        expect(Math.abs(c.y - a.e.cy)).toBeLessThan(R.y + 8);
        expect(Math.hypot(c.x - a.p.cx, c.y - a.p.cy)).toBeGreaterThan(200);
      }
      expect(a.room.chunks[0].y).toBeLessThan(a.e.cy - 60);  // the first: over his head
      expect(a.room.chunks[1].x).toBeGreaterThan(a.e.cx + 40); // the next to its right
      while (a.s.mode === 'debris') {
        a.go();
        a.room.chunks.forEach((c, i) => { if (c.state === 'aim' && !order.includes(i)) { order.push(i); expect(Math.hypot(c.x - a.e.cx, c.y - a.e.cy)).toBeLessThan(110); } });
        expect(Math.hypot(a.e.cx - him.x, a.e.cy - him.y)).toBeLessThan(30); // he holds his place
      }
      expect(order).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });

  it('air dash: 40, once; the way is fixed first; afterwards he floats within reach for more than a second', () => {
    const a = second();
    cling(a, 160);
    a.w.flags.god = true;
    a.mode('airDash', 900);
    a.until(() => a.room.chunks.every((c) => c.state === 'scrap'), 60);
    a.w.flags.god = false;
    a.p.hp = 100; a.p.invuln = 0;
    a.until(() => a.s.locked, 60);
    const to = { ...a.s.to };
    let n = 0;
    while (a.s.step === 'prepare') { a.go(); n++; }
    expect(n).toBeGreaterThanOrEqual(28);
    const lost = a.losses(() => a.s.step === 'recover', 90);
    expect(a.s.to).toEqual(to);
    expect(lost).toEqual([40]);
    n = 0;
    while (a.s.step === 'recover' && n < 300) { expect(victorAction(a.e)).toBe('ATTACK_RECOVERY'); a.go(1, ['right']); n++; }
    expect(n).toBeGreaterThan(90);
    const { y0, y1 } = a.room.free;
    expect(a.e.box.y).toBeGreaterThan(y0);
    expect(a.e.feetY).toBeLessThan(y1);
  });

  it('there is a way past the air dash from any height of the wall, by climbing or one kick', () => {
    for (let y = 70; y <= 250; y += 20) {
      let clear = false;
      for (const way of ['up', 'down', 'kick'] as const) {
        const a = second();
        a.w.flags.god = true;
        cling(a, y);
        a.mode('airDash', 900);
        a.until(() => a.room.chunks.every((c) => c.state === 'scrap') && a.s.t > 0.2, 60);
        cling(a, y);
        a.until(() => a.s.locked, 60);
        a.go(12); // she has to see it first
        if (way === 'kick') a.go(1, ['jump', 'right'], ['jump']);
        let hit = false, spiked = false;
        for (let i = 0; i < 90 && a.s.step !== 'recover'; i++) {
          a.go(1, way === 'kick' ? (i < 14 ? ['jump', 'right'] : ['right']) : a.her.y < 64 || a.her.y > 256 ? [] : [way]);
          const r = airDashRect(a.e), b = a.p.box;
          if (a.s.step === 'active' && r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y) hit = true;
          if (a.w.gimmicks.spikes.at(b)) spiked = true;
        }
        if (!hit && !spiked) clear = true;
      }
      expect(clear, `height ${y}`).toBe(true);
    }
  }, 30000);

  it('wire to him: the spin cuts for 25 and his body does not hurt on the way (명세 57)', () => {
    const a = second();
    a.w.flags.god = true;
    a.mode('airDash', 900);
    a.until(() => a.s.step === 'recover' && a.s.t > 0.9, 300); // from the far wall, in one wire
    a.w.flags.god = false;
    const side = a.e.cx > a.room.cx ? -1 : 1;
    cling(a, a.e.cy - a.room.ceil, side);
    a.p.hp = 100; a.p.invuln = 0;
    const hp = a.e.hp;
    a.go(1, [], ['wire']);
    const lost = a.losses(() => false, 50);
    expect(a.e.hp).toBe(hp - 25);
    expect(lost).toEqual([]);
  });

  it('needles go through the sword guard and never hold him up', () => {
    const a = second();
    a.w.flags.god = true;
    a.mode('debris');
    a.e.guard!.left = 40;
    const t = a.s.t, hp = a.e.hp;
    a.w.combat.weaponIndex = 1;
    const x = a.e.cx;
    for (let i = 0; i < 160; i++) { if (i % 8 === 0) a.w.combatSys.hitEnemy(a.e, ATTACKS.needle1, 1, 4); a.go(); }
    expect(hp - a.e.hp).toBe(80);
    expect(a.s.t - t).toBeGreaterThan((160 / 60) * 0.4); // the hit stop of the whole picture, nothing of his own
    expect(Math.abs(a.e.cx - x)).toBeLessThan(260);
  });
});

describe('beaten (명세 51–53, 61)', () => {
  const beat = (): Arena => { const a = second(); a.w.flags.god = true; a.mode('debris'); a.go(120); a.w.flags.god = false; a.p.hp = 40; a.p.invuln = 0; a.e.hp = 5; a.w.combatSys.hitEnemy(a.e, { id: 'sword1', weapon: 'sword', damage: 15 } as never, 1, 15); return a; };

  it('in that very tick everything stops: attacks, spikes, low gravity, contact; she lands on her feet', () => {
    const a = beat();
    a.go();
    expect(a.e.down).toBe(true);
    expect(fightPhase(a.e)).toBe('DEFEATED');
    expect(a.room.stage).toBe('calm');
    expect(a.room.chunks.length + a.room.waves.length).toBe(0);
    expect(a.room.spikesOn).toBe(false);
    expect(a.w.movement.field).toBeNull();
    expect(a.e.noContact).toBe(true);
    a.go(85, ['down']); // what follows begins at once (클리어 후 시나리오 명세 2), she cannot be hurt any more
    expect(a.d.phase).toBe('finale');
    expect(a.p.sceneSafe).toBe(true);
    expect(a.p.hp).toBe(40);
    expect(a.p.dead).toBe(false);
    expect(a.p.grounded).toBe(true);
    expect(a.s.clip).toBe('defeated');
    expect(a.e.grounded).toBe(true);
    expect(a.d.bossBar).toBeNull();
    let n = 0;
    expect(a.until(() => { if (++n % 20 === 0) a.go(1, [], ['jump']); return a.d.phase === 'play'; }, 1800)).toBe(true);
    expect(a.p.sceneSafe).toBe(false);
    expect(a.p.hp).toBe(40);
  });

  it('it is saved at once, the gate opens again once he is dead, and the stage is not cleared by it', () => {
    const a = beat();
    a.go();
    expect(a.saves.at(-1)!.stage02).toMatchObject({ bossDefeated: true, bossIntroSeen: true });
    let n = 0;
    expect(a.until(() => { if (++n % 20 === 0) a.go(1, [], ['jump']); return a.d.phase === 'play'; }, 1800)).toBe(true);
    expect(a.w.gimmicks.door('bossDoor')!.open || !a.room.locked).toBe(true);
    expect(a.saves.at(-1)!.stage02).toMatchObject({ bossDefeated: true, victorExecuted: true, reachedEnd: false, stageClear: false });
    expect(a.until(() => a.d.phase === 'office', 600, ['right'])).toBe(true);
    expect(a.saves.at(-1)!.stage02).toMatchObject({ reachedEnd: true, stageClear: false });
  });

  it('coming back later: he lies there, nothing starts again, nothing is left over', () => {
    const sv = stage02Save('bossGate');
    sv.stage02.bossDefeated = sv.stage02.victorExecuted = true;
    sv.absorb = absorb(sv.absorb, 'gravity'); // and what was left of him is hers
    const a = new Arena(sv);
    a.until(() => a.d.phase === 'play', 200);
    a.until(() => a.p.cx > a.room.cx, 600, ['right']);
    expect(a.d.phase).toBe('play');
    expect(a.room.stage).toBe('calm');
    expect(a.e.down).toBe(true);
    expect(a.w.movement.field).toBeNull();
    expect(a.room.spikesOn).toBe(false);
    a.go(100, ['right']);
    expect(a.p.hp).toBe(100);
  });
});

describe('again (명세 48–50, 55, 61)', () => {
  const whole = (a: Arena): void => {
    expect(a.room.stage).toBe('open');
    expect(a.e.hp).toBe(600);
    expect(a.e.phase).toBe(0);
    expect(a.w.movement.field).toBeNull();
    expect(a.room.spikesOn).toBe(false);
    expect(a.room.spikeK).toBe(0);
    expect(a.w.gimmicks.spikes.at({ x: a.room.cx, y: a.room.floor - 6, w: 4, h: 6 })).toBe(false);
    expect(a.room.platforms.every((q) => !q.broken && !q.solid.disabled)).toBe(true);
    expect(a.room.crates.every((c) => c.state === 'rest')).toBe(true);
    expect(a.room.chunks.length + a.room.waves.length).toBe(0);
    expect(a.room.ceilBroken).toBeNull();
    expect(a.room.floorBroken).toBeNull();
    expect(a.room.hold).toBe(false);
  };

  it('killed in phase 2: back at the gate, everything as before the fight, phase 1 again, scene skippable', () => {
    const a = second();
    a.w.combatSys.killPlayer();
    expect(a.until(() => !a.p.dead, 300)).toBe(true);
    whole(a);
    expect(a.p.cx).toBeLessThan(a.room.x0);
    expect(a.p.hp).toBe(100);
    a.until(() => a.d.phase === 'boss', 300, ['right']);
    a.go(2);
    expect(a.d.canSkipBoss).toBe(true);
    a.go(1, [], ['dash']);
    a.until(() => a.room.stage === 'fight', 60);
    expect(fightPhase(a.e)).toBe('PHASE_1');
    a.second();
    expect(a.p.dead).toBe(false);
  });

  it('killed in phase 1, in his hand or in the change of phase', () => {
    for (const set of [(a: Arena) => a.go(30), (a: Arena) => { a.put(300); a.call('charge'); a.mode('grab', 200); a.go(5); }]) {
      const a = new Arena().fight();
      set(a);
      a.w.combatSys.killPlayer();
      a.until(() => !a.p.dead, 300);
      whole(a);
    }
  });

  it('a new world from the same save, and other places of the stage: normal gravity', () => {
    const a = second();
    const b = new Arena(a.saves.at(-1)!);
    b.until(() => b.d.phase === 'play', 200);
    whole(b);
    a.w.teleport(a.w.stage.zones[0].id);
    a.go(5);
    expect(a.w.movement.field).toBeNull();
  });

  it('old saves: no word about him means he is still there', () => {
    const old = parseStage02({ active: true, checkpoint: 'control' });
    expect([old.bossDefeated, old.bossIntroSeen]).toEqual([false, false]);
    expect(parseStage02({ bossDefeated: 'yes', bossIntroSeen: 1 })).toMatchObject({ bossDefeated: false, bossIntroSeen: false });
  });
});
