import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/camera/Camera';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { chargeBox, furnaceHitRects, spinBoxes } from '../src/enemies/FurnaceAI';
import { FURNACE as D, LAVA, type FurnacePattern } from '../src/enemies/FurnaceData';
import { hammerHead } from '../src/enemies/FurnaceRig';
import { overlaps } from '../src/physics/Collision';
import { Forge } from './furnacestage';

/** FURNACE: the room and the four patterns (최종보스 명세 11, 13–19, 27). The fight as a whole: furnacefight; the story: furnacestory. */
const lava = (f: Forge) => f.w.combatSys.projectiles.filter((p) => p.kind === 'lava');
const over = (f: Forge) => (): boolean => f.s.mode === 'idle';

describe('the central furnace (명세 11)', () => {
  it('as large as the screen, two walls to hold on to, a flat floor without lava, no way out during the fight', () => {
    const f = new Forge().fight(), r = f.room, c = f.w.camera;
    expect([r.x1 - r.x0, r.floor - r.ceil]).toEqual([624, 336]);
    f.w.flags.god = true; f.go(150);
    expect([c.x <= r.x0 - 7.9, c.x + VIEW_W >= r.x1 + 7.9, c.y <= r.ceil - 7.9, c.y + VIEW_H >= r.floor + 15.9]).toEqual([true, true, true, true]);
    const at = c.x; f.until(() => false, 300, ['left']); expect(f.p.cx).toBeGreaterThan(r.x0); f.until(() => false, 300, ['right']); expect(f.p.cx).toBeLessThan(r.x1); expect(c.x).toBeCloseTo(at, 1);
    expect(f.w.stage.gimmicks!.some((l) => l.kind === 'lava' && l.rect.x < r.x1 && l.rect.x + l.rect.w > r.x0)).toBe(false);
  });
  it('from anywhere on the floor the plain wire reaches the ceiling, without any part', () => {
    const f = new Forge().fight(); f.w.flags.aiStop = true; f.w.flags.god = true; f.e.hurtbox.active = false; expect([...f.w.parts]).toEqual(['scanner']);
    for (let x = 14; x < 620; x += 55) { f.w.thread.reset(); f.hang(x); expect(f.p.box.y).toBeCloseTo(f.room.ceil, 0); }
  });
});

describe('strength (명세 13.4)', () => {
  it('measured against Victor; never more than half her health at once', () => {
    const d = ENEMY_DEFS.furnace; expect([d.hp, d.humanoid!.phaseHp, d.contactDamage]).toEqual([600, 300, 30]);
    expect(Math.max(...Object.values(D.damage))).toBeLessThanOrEqual(50);
  });
  it('a sword string ends in 0.8 s of guard, needles always hurt', () => {
    const f = new Forge().fight(); f.w.flags.aiStop = true; f.put(f.e.cx - f.room.x0 - 62); f.p.facing = 1;
    for (let i = 0; i < 60; i++) f.go(1, [], i % 6 ? [] : ['attack']); expect(600 - f.e.hp).toBe(60); expect(f.e.guard!.active || f.e.hp === 540).toBe(true);
  });
});

describe('one after the other (명세 13)', () => {
  const run = (f: Forge, n: number): FurnacePattern[] => {
    const seen: FurnacePattern[] = []; let was = ''; f.w.flags.god = true;
    for (let i = 0; i < 40000 && seen.length < n; i++) { f.go(); const m = f.s.mode; if (m !== was && ['charge', 'barrage', 'spin', 'clock'].includes(m)) seen.push(m as FurnacePattern); was = m; }
    return seen;
  };
  it('phase 1: three, never the same twice running, each before one comes again; the clock never', () => {
    const l = run(new Forge().fight(), 12); expect(new Set(l)).toEqual(new Set(['charge', 'barrage', 'spin'])); l.forEach((k, i) => { if (i) expect(k).not.toBe(l[i - 1]); });
    for (let i = 0; i < 12; i += 3) expect(new Set(l.slice(i, i + 3)).size).toBe(3);
  });
  it('phase 2: all four', () => { const l = run(new Forge().fight().second(), 8); for (let i = 0; i < 8; i += 4) expect(new Set(l.slice(i, i + 4)).size).toBe(4); });
  it('nothing hurts during a tell; every pattern leaves her open for at least 1.6 s', () => {
    for (const k of ['charge', 'barrage', 'spin', 'clock'] as const) {
      const f = new Forge().fight(); if (k === 'clock') f.second(); f.w.flags.god = true; f.put(k === 'charge' ? 40 : 60); f.call(k);
      let tell = 0, open = 0; f.until(() => { if (f.s.step === 'prepare') { tell++; expect(furnaceHitRects(f.e)).toEqual([]); } if (f.s.mode === k && f.s.step === 'recover') { open++; expect(furnaceHitRects(f.e)).toEqual([]); } return f.s.mode === 'idle' && open > 0; }, 1500);
      expect(tell / 60).toBeGreaterThanOrEqual(k === 'barrage' ? 0.54 : 0.85); expect(open / 60).toBeGreaterThan(1.55);
    }
  });
});

describe('폭발 돌진 (명세 14)', () => {
  it('straight, in the direction fixed at the end of the tell; into the wall; lava out of it; stuck', () => {
    const f = new Forge().fight(); f.put(60); f.call('charge'); expect(f.until(() => f.s.locked)).toBe(true); const dir = f.s.dir; expect(dir).toBe(-1);
    f.hang(500); f.until(() => f.s.step === 'active'); const y = f.e.box.y; f.until(() => f.s.step === 'recover'); expect([f.s.dir, f.e.box.y]).toEqual([dir, y]);
    const head = hammerHead(f.e, f.s); expect(Math.abs(head.x - f.room.x0)).toBeLessThan(24); expect(lava(f).length).toBe(D.charge.shots[0]);
    expect(lava(f).every((p) => p.vx > 0)).toBe(true); expect(['crash', 'stuck']).toContain(f.s.clip); f.until(() => f.s.clip === 'pull'); expect(f.s.clip).toBe('pull');
  });
  it('she is hit once, and can jump over it', () => {
    const f = new Forge().fight(); f.put(60); f.call('charge'); f.until(() => f.s.step === 'active'); expect(f.losses(() => f.s.step === 'recover')).toEqual([D.damage.charge]);
    const g = new Forge().fight(); g.put(60); g.call('charge'); g.until(() => g.s.step === 'active' && g.e.cx - g.p.cx < 290); g.go(1, ['jump', 'right'], ['jump']); expect(g.losses(() => g.s.step === 'recover', 200, ['jump', 'right'])).toEqual([]);
  });
  it('the lava falls in arcs, lands all over the floor with room between, and is gone', () => {
    const f = new Forge().fight(); f.w.flags.god = true; f.put(60); f.call('charge'); f.until(() => f.s.step === 'recover'); f.hang(20);
    const lands = new Map<number, number>(); for (let i = 0; i < 300; i++) { for (const p of lava(f)) lands.set(p.id, p.x - f.room.x0); f.go(); }
    const at = [...lands.values()].sort((a, b) => a - b); expect(lava(f).length).toBe(0); expect(at.length).toBe(D.charge.shots[0]); expect(at.at(-1)! - at[0]).toBeGreaterThan(300);
    expect(at.some((x, i) => i > 0 && x - at[i - 1] > 20 + LAVA.radius * 2)).toBe(true);
  });
});

describe('연속 화염 내려찍기 (명세 15)', () => {
  it('fixed place and direction, a wave for every slam to the far wall, all of them at one speed', () => {
    const f = new Forge().fight(); f.w.flags.god = true; f.put(500); f.call('barrage'); const x = f.e.cx, dir = f.s.dir; let waves = 0, far = 0, was = 0;
    f.until(() => { const v = f.room.waves; if (v.length > was) waves += v.length - was; was = v.length; for (const q of v) { expect(q.speed).toBe(D.barrage.wave.speed[0]); far = Math.max(far, (q.x - f.e.cx) * dir); } expect(Math.abs(f.e.cx - x)).toBeLessThan(0.01); return f.s.mode === 'idle'; }, 1500);
    expect(waves).toBe(D.barrage.count[0]); expect(far).toBeGreaterThan(500); f.go(200); expect(f.room.waves.length).toBe(0);
  });
  it('one jump a wave is enough', () => {
    const f = new Forge().fight(); f.put(500); f.call('barrage');
    expect(f.losses(() => { const v = f.room.waves.find((q) => (f.p.cx - q.x) * q.dir > 0 && Math.abs(f.p.cx - q.x) < 70); if (v && f.p.grounded) f.go(1, ['jump'], ['jump']); return f.s.mode === 'idle' && !f.room.waves.length; }, 1500, ['jump'])).toEqual([]);
  });
  it('hammer and wave of one slam never both', () => { const f = new Forge().fight(); f.call('barrage'); f.p.hp = 1000; f.put(f.e.cx - f.room.x0 + f.s.dir * 60); const l = f.losses(() => f.s.count >= 1); expect(l.length).toBeLessThanOrEqual(1); });
});

describe('회전 분쇄 (명세 16)', () => {
  it('from wall to wall on the floor, no leap, no lava; who hangs from the ceiling is never touched, wherever', () => {
    for (const x of [30, 312, 594]) {
      const f = new Forge().fight(); f.hang(x); f.call('spin'); const y = f.e.box.y; let l = 1e9, r = 0;
      expect(f.losses(() => { if (f.s.step === 'active') { l = Math.min(l, f.e.cx); r = Math.max(r, f.e.cx); expect(f.e.box.y).toBeCloseTo(y, 1); expect(lava(f).length).toBe(0); for (const b of spinBoxes(f.e, 1)) expect(overlaps(b, f.p.box)).toBe(false); } return over(f)(); }, 1500)).toEqual([]);
      expect(f.p.move).toBe('ceilingCling'); expect([l - f.room.x0, f.room.x1 - r].every((q) => q < D.spin.margin + 3)).toBe(true);
    }
  });
  it('whoever stands on the floor is hit; the tell is long enough to get up there', () => {
    const f = new Forge().fight(); f.put(312); f.call('spin'); expect(f.losses(over(f), 1500)[0]).toBe(D.damage.spin);
    const g = new Forge().fight(); g.put(g.e.cx - g.room.x0 + 70); g.call('spin'); g.go(30); g.go(1, ['up'], ['wire']); expect(g.losses(over(g), 1500)).toEqual([]);
  });
});

describe('용암 시계 (명세 18)', () => {
  const start = () => { const f = new Forge().fight().second(); f.w.flags.god = true; f.put(40); f.call('clock'); return f; };
  it('in the middle, three turns clockwise in about 2.5 s each, from twelve o\'clock, a second of tell, two of rest', () => {
    const f = start(); expect(Math.abs(f.e.cx - f.room.cx)).toBeLessThan(3); let tell = 0; f.until(() => { tell++; return f.s.step === 'active'; }); expect(tell / 60).toBeGreaterThan(0.95);
    const from = f.s.turn; let last = from, t = 0; f.until(() => { if (f.s.step === 'active') { expect(f.s.turn).toBeGreaterThanOrEqual(last); last = f.s.turn; t++; } return f.s.step === 'recover'; });
    expect((last - from) / (Math.PI * 2)).toBeCloseTo(3, 0); expect(t / 60).toBeGreaterThan(7); expect(t / 60).toBeLessThan(9.5); let r = 0; f.until(() => { r++; return f.s.mode === 'idle'; }); expect(r / 60).toBeGreaterThan(2);
  });
  it('every shot flies the way the hammer points when it leaves: no aim, no curve; up to the ceiling as well', () => {
    const f = start(); f.until(() => f.s.step === 'active'); const seen = new Set<number>(), dirs: number[] = []; let high = 1e9;
    f.until(() => { for (const p of lava(f)) { high = Math.min(high, p.y); if (!seen.has(p.id)) { seen.add(p.id); const a = Math.atan2(p.vy, p.vx); dirs.push(a); const d = Math.abs(Math.atan2(Math.sin(a - f.s.turn), Math.cos(a - f.s.turn))); expect(d).toBeLessThan(0.06); expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(D.clock.speed, 3); expect(p.gravity).toBeUndefined(); } } return f.s.step === 'recover'; });
    expect(high - f.room.ceil).toBeLessThan(14); expect(new Set(dirs.map((a) => Math.round(a * 4))).size).toBeGreaterThan(14);
  });
  it('shots are used again, leave when they meet a wall, and are few', () => {
    const f = start(); let most = 0; f.until(() => { most = Math.max(most, lava(f).length); return f.s.mode === 'idle'; }); expect(most).toBeLessThan(24); f.go(200); expect(lava(f).length).toBe(0); expect(f.w.combatSys.pool.length).toBeLessThanOrEqual(most + 12);
  });
  it('the same shots however fast the pictures come: a count of ticks', () => { const n = [0, 1].map(() => { const f = start(); f.room.shots = 0; f.until(() => f.s.step === 'recover'); return f.room.shots; }); expect(n[0]).toBe(n[1]); expect(n[0]).toBeGreaterThan(45); });
});

describe('the end of everything of hers (명세 20.1, 27)', () => {
  it('Widow dies: she stops; from the checkpoint the room is as before the fight', () => {
    const f = new Forge().fight().second(); f.w.flags.god = true; f.put(40); f.call('clock'); f.until(() => lava(f).length > 5); f.w.flags.god = false; f.w.combatSys.killPlayer(); f.go(5); expect(f.p.dead).toBe(true);
    f.until(() => !f.p.dead, 300); f.go(2); expect([f.room.stage, f.e.hp, f.e.phase, lava(f).length, f.room.waves.length, f.room.torn, f.d.bossBar, f.p.sceneSafe]).toEqual(['open', 600, 0, 0, 0, false, null, false]);
    expect([...f.w.gimmicks.activated].at(-1)).toBe('finalGate'); f.fight(); expect(f.room.stage).toBe('fight');
  });
  it('beaten in the middle of a pattern: no shot, no wave, no hit area is left in that tick', () => {
    const f = new Forge().fight().second(); f.w.flags.god = true; f.put(40); f.call('clock'); f.until(() => lava(f).length > 5); f.e.hp = 1; f.hurt(5);
    expect([f.e.down, lava(f).length, f.room.waves.length, furnaceHitRects(f.e).length, f.room.stage]).toEqual([true, 0, 0, 0, 'calm']); f.w.flags.god = false; const hp = f.p.hp; f.go(300); expect(f.p.hp).toBe(hp);
  });
  it('the charge covers what is drawn: body and hammer, from the wall she hits backwards', () => { const f = new Forge().fight(); f.w.flags.god = true; f.put(60); f.call('charge'); f.until(() => f.s.step === 'active'); const b = chargeBox(f.e, f.s), h = hammerHead(f.e, f.s); expect(h.x).toBeGreaterThan(b.x - 2); expect(h.x).toBeLessThan(b.x + b.w); expect(h.y).toBeGreaterThan(b.y); expect(h.y).toBeLessThan(b.y + b.h); });
});
