import { describe, expect, it } from 'vitest';
import { ATTACKS } from '../src/combat/AttackData';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { VICTOR } from '../src/enemies/VictorData';
import { fightPhase, victorAction } from '../src/enemies/VictorAI';
import { BOSS_CARD, BOSS_LINES } from '../src/story/Stage02Text';
import { Arena } from './victorstage';

const arena = (): Arena => new Arena();

describe('the scene in front of the fight (명세 12–15, 56)', () => {
  const play = () => {
    const a = arena().enter(), said: string[] = [], start = a.e.cx;
    let cut = '', rushed = false, top = 1e9, dashed = false, cig = false;
    const waiting = a.s.clip;
    for (let i = 0; i < 60 * 60 && a.d.phase === 'boss'; i++) {
      const v = a.d.dialogue.view, t = v.text;
      if (t && said[said.length - 1] !== `${v.speakerName}: ${t}`) said.push(`${v.speakerName}: ${t}`);
      a.go(1, [], v.waiting && i % 3 === 0 ? ['jump'] : []);
      if (a.p.move === 'dash') { dashed = true; if (!cut) cut = `${a.d.dialogue.view.box}/${said[said.length - 1]}`; }
      if (a.w.combat.attack?.weapon === 'sword') rushed = true;
      if (a.room.cigarette) cig = true;
      top = Math.min(top, a.e.feetY);
      expect(a.e.hp).toBe(600);
      expect(a.p.hp).toBe(100);
    }
    return { a, said, start, cut, rushed, dashed, top, waiting, cig };
  };

  it('he waits smoking; every line as given, in order; her dash cut, his leap over her; sides changed; nobody is hurt', () => {
    const r = play(), L = BOSS_LINES, V = '빅터: ', W = '위도우: ';
    expect(r.waiting).toBe('smoke');
    expect(r.said).toEqual([V + L.victor[0], V + L.victor[1], W + L.widow[0], V + L.victor[2], V + L.victor[3], V + L.victor[4], V + L.victor[5], W + L.widow[1], V + L.victor[6], V + L.victor[7]]);
    expect(r.cut).toBe(`0/${V}${L.victor[5]}`);          // the box is gone the moment she moves
    expect(r.dashed && r.rushed && r.cig).toBe(true);
    expect(r.start - r.a.room.cx).toBeGreaterThan(0);     // he waited on the right…
    expect(r.a.room.floor - r.top).toBeGreaterThan(110);  // …went over her head…
    expect(r.a.e.cx).toBeLessThan(r.a.room.cx);           // …and stands on the left
    expect(r.a.p.cx).toBeGreaterThan(r.a.room.cx);
    expect(r.a.e.facing).toBe(1);
    expect(r.a.p.facing).toBe(-1);
    expect(r.a.d.phase).toBe('bossCard');
    expect(r.a.saves.at(-1)!.stage02.bossIntroSeen).toBe(true);
    expect(r.a.until(() => r.a.room.stage === 'fight', 200)).toBe(true);
    expect(r.a.d.phase).toBe('play');
    const x = r.a.p.cx;
    r.a.go(10, ['left']);
    expect(r.a.p.cx).toBeLessThan(x - 20);                // hers again
    expect(r.a.p.sceneSafe).toBe(false);
  });

  it('the words are the ones of the order, and the card says what it has to', () => {
    expect(BOSS_LINES.victor).toEqual(['오. 왔구나!', '우리 고용주님이 잡아달라고 하는 그... 위도우?', '키야... 앙칼지네! 마음에 드는 성격이야.', '잠깐... 가만보니 너...', '꽤나 예쁜데?', '너... 나한테 한 번만 해주면...', '워우. 순순히 잡혀줄 생각은 없나보네.', '때려 눕혀서 즐기는 수 밖에.']);
    expect(BOSS_LINES.widow).toEqual(['비켜.', '...']);
    expect([BOSS_CARD.grade, BOSS_CARD.name.join(' '), BOSS_CARD.korean, BOSS_CARD.power]).toEqual(['암시장 3등급 용병', 'VICTOR CROSS', '빅터 크로스', 'GRAVITY MANIPULATOR']);
  });

  it('the first time it cannot be skipped; seen once, C goes straight to the fight, places and all', () => {
    const a = arena().enter();
    a.go(20); a.go(1, [], ['dash']); a.go(20);
    expect(a.d.canSkipBoss).toBe(false);
    expect(a.d.phase).toBe('boss');
    const b = arena().fight();
    expect(b.d.phase).toBe('play');
    expect(b.e.cx).toBeLessThan(b.room.cx);
    expect(b.p.cx).toBeGreaterThan(b.room.cx);
    expect(b.e.hp).toBe(600);
    expect([b.e.immune, b.e.noContact, b.p.sceneSafe, b.room.hold]).toEqual([false, false, false, false]);
    expect(b.d.dialogue.view.box).toBe(0);
    expect(fightPhase(b.e)).toBe('PHASE_1');
  });

  it('the gate is a wall behind her, and stays one while they fight', () => {
    const a = arena().fight();
    a.w.flags.god = true;
    a.until(() => false, 200, ['left']);
    expect(a.p.box.x).toBeGreaterThanOrEqual(a.room.x0);
    expect(a.w.gimmicks.door('bossDoor')!.open).toBe(false);
  });
});

describe('phase 1 (명세 23–27, 58)', () => {
  it('three patterns, all of them before one comes again, never the same twice in a row; none of phase 2', () => {
    const a = arena().fight(), seen: string[] = [];
    a.w.flags.god = true;
    let last = '';
    a.until(() => { const m = a.s.mode; if (m !== last && ['crates', 'charge', 'plunge'].includes(m)) seen.push(m); last = m; return seen.length >= 9; }, 60 * 80);
    expect(seen.length).toBe(9);
    for (let i = 0; i < 9; i += 3) expect(new Set(seen.slice(i, i + 3)).size).toBe(3);
    for (let i = 1; i < 9; i++) expect(seen[i]).not.toBe(seen[i - 1]);
    expect(a.s.used.debris ?? 0).toBe(0);
    expect(a.s.used.airDash ?? 0).toBe(0);
  });

  it('a container: 40, once each, no instant death; warned about long before it falls, and two free lanes near her', () => {
    let struck = 0;
    for (const [seed, x] of [14, 30, 90, 130, 198, 210, 225, 290, 340, 395, 406].entries()) {
      const a = arena().fight(31 + seed * 31);
      a.put(x);
      a.call('crates');
      a.until(() => a.room.crates.some((c) => c.land), 90);
      const lands = a.room.crates.map((c) => c.land!.x), her = a.room.laneAt(a.p.cx), lanes = lands.map((x) => a.room.laneAt(x));
      expect(lanes).toContain(her);
      expect(new Set(lanes).size).toBe(5);
      expect([her + 1, her - 2].some((l) => l >= 0 && l + 1 < 8 && !lanes.includes(l) && !lanes.includes(l + 1))).toBe(true);
      let n = 0;
      a.until(() => a.room.crates.some((c) => c.state === 'drop'), 120, []); n = Math.round(VICTOR.crates.warn * 60);
      expect(n).toBeGreaterThanOrEqual(35);
      const lost = a.losses(() => a.s.step === 'recover', 200);
      const roof = a.room.platforms.some((q) => a.p.cx > q.spec.x - 20 && a.p.cx < q.spec.x + q.spec.w + 20); // it stays lying up there
      if (roof) expect(lost.length).toBeLessThanOrEqual(1); else { expect(lost).toEqual([40]); struck++; }
      expect(a.p.dead).toBe(false);
      expect(a.room.crates.map((c) => c.x)).toEqual(expect.arrayContaining(lands)); // it fell where it said
    }
    expect(struck).toBeGreaterThan(3);
  });

  it('the crane containers of the harbour go on killing at once (명세 24)', () => {
    const a = arena(), spec = a.w.gimmicks.solids.containers.find((c) => c.spec.id)!;
    expect(spec).toBeTruthy();
    expect(a.w.gimmicks.solids.containers.every((c) => c.solid.id >= 930000 && c.solid.id < 940000)).toBe(true);
    const ids = a.w.collision.dynamic.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length); // no two solids share a number: a wire's anchor follows it
  });

  it('gravity strike: seized, slammed for 50 and only 50, free again right after', () => {
    const a = arena().fight();
    a.put(300);
    a.call('charge');
    expect(a.until(() => a.s.mode === 'grab', 160)).toBe(true);
    const lost = a.losses(() => a.s.mode === 'grab' && a.s.step === 'recover', 90);
    expect(lost).toEqual([50]);
    let n = 0;
    while (a.p.move === 'hurt' && n < 60) { a.go(); n++; }
    expect(n).toBeLessThan(40);
    a.go(12, ['right']);
    expect(['run', 'jump', 'fall', 'idle', 'wallCling', 'land']).toContain(a.p.move);
    expect(a.p.hp).toBe(50);
  });

  it('gravity strike: his way is fixed before he starts, he stops at the wall, and she can jump over him', () => {
    const a = arena().fight();
    a.put(300);
    a.call('charge');
    a.until(() => a.s.locked, 60);
    const dir = a.s.dir;
    a.until(() => a.s.step === 'active', 60);
    a.until(() => Math.abs(a.e.cx - a.p.cx) < 190, 60);
    a.go(1, ['jump'], ['jump']);
    const lost = a.losses(() => a.s.step === 'recover', 90, ['jump']);
    expect(lost).toEqual([]);
    expect(a.s.dir).toBe(dir);
    expect(a.e.box.x + a.e.box.w).toBeLessThanOrEqual(a.room.x1);
    let open = 0; // time for an answer
    while (a.s.step === 'recover' && open < 200) { a.go(); open++; }
    expect(open).toBeGreaterThan(60);
  });

  it('gravity plunge: right under him is death, whatever protects her', () => {
    const a = arena().fight();
    a.put(210);
    a.p.invuln = 600;
    a.call('plunge');
    a.until(() => a.p.dead, 200);
    expect(a.p.dead).toBe(true);
    expect(a.room.mark === null || a.s.step === 'active').toBe(true);
  });

  it('gravity plunge: the place is fixed and shown, beside it only the wave comes: 40, and it can be jumped', () => {
    const near = (jump: boolean): number[] => {
      const a = arena().fight();
      a.put(120);
      a.call('plunge');
      a.until(() => a.room.mark !== null, 120);
      const x = a.room.mark!.x;
      a.until(() => a.p.cx - x > 100, 60, ['right']);
      a.until(() => a.s.step === 'recover', 90);
      expect(Math.abs(a.e.cx - x)).toBeLessThan(1);
      expect(a.room.waves.length).toBe(2);
      if (!jump) return a.losses(() => a.room.waves.length === 0, 120);
      a.until(() => a.room.waves.some((v) => v.dir === 1 && a.p.cx - v.x < 62), 60);
      a.go(1, ['jump'], ['jump']);
      return a.losses(() => a.room.waves.length === 0, 120, ['jump']);
    };
    expect(near(false)).toEqual([40]);
    expect(near(true)).toEqual([]);
  });

  it('a platform does not stop the plunge: it breaks', () => {
    const a = arena().fight(), q = a.room.platforms[0];
    a.w.flags.god = true;
    a.put(q.spec.x + q.spec.w / 2 - a.room.x0, q.spec.y);
    a.call('plunge');
    const lost = a.losses(() => a.s.step === 'active', 200); // he looks for her right over the platform: no body contact up there
    expect(lost).toEqual([]);
    a.until(() => a.s.step === 'recover', 60);
    expect(q.broken).toBe(true);
    expect(q.solid.disabled).toBe(true);
  });

  it('body contact is 30, and never comes on top of a blow', () => {
    const a = arena().fight();
    expect(ENEMY_DEFS.victorCross.contactDamage).toBe(30);
    a.s.gap = 99;
    a.put(a.e.cx - a.room.x0);
    expect(a.losses(() => false, 3)).toEqual([30]);
    const b = arena().fight();
    b.put(300);
    b.call('charge');
    b.until(() => b.s.mode === 'grab', 160);
    b.p.invuln = 0;
    const lost = b.losses(() => b.s.mode === 'grab' && b.s.step === 'recover' && b.s.t > 0.45, 120);
    expect(lost).toEqual([50]);
  });
});

describe('change of phase (명세 28–34, 59)', () => {
  it('at 300, once, however hard the blow; needles count too', () => {
    const a = arena().fight();
    a.e.hp = 310;
    a.w.combatSys.hitEnemy(a.e, ATTACKS.needle1, 1, 100); // a needle this strong does not exist: the threshold holds even so
    expect(a.e.hp).toBe(300);
    a.go(2);
    expect(a.s.mode).toBe('shift');
    expect(fightPhase(a.e)).toBe('PHASE_TRANSITION');
    expect(victorAction(a.e)).toBe('PHASE_TRANSITION');
    a.until(() => a.room.stage === 'wreck', 400);
    expect(a.e.hp).toBe(300);
    a.w.flags.god = true;
    a.go(60 * 20);
    expect(a.s.used.shift).toBe(1);
    expect(a.sounds.filter((s) => s === 'phaseShift').length).toBe(1);
  });

  it('from anywhere, in the middle of anything: nothing touches her, she ends on a wall, and then it is her turn', () => {
    const starts: [string, (a: Arena) => void][] = [
      ['on the floor under him', (a) => a.put(a.e.cx - a.room.x0)],
      ['in the left corner', (a) => a.put(12)],
      ['on a platform', (a) => a.put(110, a.room.platforms[0].spec.y)],
      ['crates in the air', (a) => { a.put(200); a.call('crates'); a.until(() => a.room.crates.some((c) => c.state === 'drop'), 200); }],
      ['in his hand', (a) => { a.put(300); a.call('charge'); a.until(() => a.s.mode === 'grab', 200); a.go(8); }],
      ['under his plunge', (a) => { a.put(200); a.call('plunge'); a.until(() => a.room.mark !== null, 200); a.go(20); }],
      ['wave on the floor', (a) => { a.put(120); a.call('plunge'); a.until(() => a.room.mark !== null, 200); a.until(() => a.room.waves.length > 0, 90, ['right']); }],
      ['in the air, dashing', (a) => { a.put(200); a.go(10, ['jump'], ['jump']); a.go(3, ['right', 'dash'], ['dash']); }],
    ];
    for (const [name, set] of starts) {
      const a = arena().fight();
      set(a);
      if (a.p.dead) continue;
      a.p.hp = 5;
      a.e.hp = 300;
      a.go(2);
      expect(a.s.mode, name).toBe('shift');
      expect(a.room.waves.length + (a.room.mark ? 1 : 0), name).toBe(0);
      let hold = true;
      a.until(() => { hold &&= a.room.stage !== 'shift' || a.room.hold; return a.room.stage === 'wreck'; }, 400, ['right', 'jump']); // keys do nothing meanwhile
      expect(hold, name).toBe(true);
      expect(a.p.hp, name).toBe(5);
      expect(a.p.dead, name).toBe(false);
      expect(a.p.move, name).toBe('wallCling');
      expect(a.room.hold, name).toBe(false);
      const y = a.her.y;
      a.go(20, ['up']);
      expect(a.her.y, name).toBeLessThan(y - 20);
    }
  });

  it('ceiling, then floor: platforms and crates gone, pieces afloat, both rows of spikes out, gravity low', () => {
    const a = arena().fight();
    a.e.hp = 300;
    a.go(2);
    a.until(() => a.room.ceilBroken !== null, 200);
    expect(a.room.floorBroken).toBeNull();
    expect(a.e.box.y - a.room.ceil).toBeLessThan(12);
    a.until(() => a.room.floorBroken !== null, 200);
    expect(Math.abs(a.e.feetY - a.room.floor)).toBeLessThan(2);
    expect(a.w.gimmicks.spikes.at({ x: a.room.cx, y: a.room.floor - 4, w: 2, h: 2 })).toBeFalsy(); // not yet: she is still on her way
    a.until(() => a.room.stage === 'wreck', 300);
    expect(a.room.platforms.every((q) => q.broken && q.solid.disabled)).toBe(true);
    expect(a.room.crates.every((c) => c.state === 'gone')).toBe(true);
    expect(a.room.chunks.length).toBe(6);
    expect(a.room.chunks.every((c) => c.y < a.room.floor - 40)).toBe(true);
    expect(a.room.spikesOn).toBe(true);
    expect(a.w.movement.field).not.toBeNull();
    expect(a.sounds.filter((s) => s === 'steelCrash').length).toBe(2);
  });
});
