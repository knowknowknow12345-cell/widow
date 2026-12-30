import { describe, expect, it } from 'vitest';
import { VIEW_H, VIEW_W } from '../src/camera/Camera';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { chargeBox, clockCentre, furnaceHitRects, spinBoxes } from '../src/enemies/FurnaceAI';
import { FURNACE as D, LAVA, SCRAP, type FurnacePattern } from '../src/enemies/FurnaceData';
import { furnaceCel, hammerHead, hammerPose } from '../src/enemies/FurnaceRig';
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

describe('용암 검기 (공격 패턴 수정 §2)', () => {
  const volley = (phase = 0, x = 500) => { const f = new Forge().fight(); if (phase) f.second(); f.w.flags.god = true; f.put(x); f.call('barrage'); return f; };
  it('nothing runs along the floor any more: every blade is let go at the head of the hammer, level, at one speed, to the far wall', () => {
    for (const phase of [0, 1]) {
      const f = volley(phase), seen = new Set<number>(); let far = 0, h = hammerHead(f.e, f.s);
      f.until(() => {
        for (const v of f.room.blades) {
          if (!seen.has(v.n)) { seen.add(v.n); expect(Math.abs(h.x - (v.x - v.dir * v.speed / 60)), 'x').toBeLessThan(46); expect(Math.abs(h.y - v.y), 'y').toBeLessThan(30); }
          expect(v.speed).toBe(D.barrage.blade.speed[phase]); expect(f.room.floor - v.y).toBeGreaterThanOrEqual(50); far = Math.max(far, Math.abs(v.x - f.e.cx));
        }
        h = hammerHead(f.e, f.s); // where it was a tick ago: the swing is that fast
        return f.s.mode === 'idle';
      }, 1500);
      expect(seen.size).toBe(D.barrage.count[phase]); expect(far).toBeGreaterThan(400); f.go(200); expect(f.room.blades).toEqual([]);
      expect(f.sounds.filter((q) => q === 'furnaceSlash').length).toBe(D.barrage.count[phase]); expect(f.sounds).not.toContain('furnaceSlam');
    }
  });
  it('the first four at all four heights, in an order that changes; one after the other, never two in one place', () => {
    const orders = new Set<string>();
    for (let k = 0; k < 6; k++) {
      const f = new Forge().fight(k * 77 + 5); f.w.flags.god = true; f.put(500); f.call('barrage'); const rows: number[] = []; let last = -1, t = 0, least = 9;
      f.until(() => { t++; const v = f.room.blades.at(-1); if (v && v.n !== rows.length - 1) { rows.push(f.room.floor - v.y); if (last >= 0) least = Math.min(least, (t - last) / 60); last = t; } return f.s.step === 'recover'; }, 1500);
      expect([...rows.slice(0, 4)].sort((a, b) => a - b)).toEqual([...D.barrage.rows]); orders.add(rows.slice(0, 4).join()); expect(least).toBeGreaterThan(0.7);
    }
    expect(orders.size).toBeGreaterThan(2);
  });
  it('at whatever height she hangs on the wall without moving, she is hit; 30, once a blade; the same on the floor', () => {
    for (const up of [0, 40, 80, 120, 160, 200, 250]) {
      const f = new Forge().fight(up + 3); f.put(312); f.call('barrage'); const side = f.s.dir > 0 ? f.room.x1 - 10 - f.room.x0 : 10, grip = f.s.dir > 0 ? 'right' as const : 'left' as const; f.p.hp = 1000;
      f.put(side, f.room.floor - up); if (up) f.go(2, [grip]);
      if (up) expect(f.p.move, `${up}`).toBe('wallCling');
      const l = f.losses(() => f.s.step === 'recover' && !f.room.blades.length, 1500); expect(l.length, `${up}`).toBeGreaterThan(0); expect(l[0]).toBe(D.damage.blade);
    }
  });
  it('a jump gets her over a low one', () => {
    const f = new Forge().fight(); f.put(500); f.call('barrage');
    expect(f.losses(() => { const v = f.room.blades.find((q) => (f.p.cx - q.x) * q.dir > 0 && Math.abs(f.p.cx - q.x) < 150 && f.room.floor - q.y < 80); if (v && f.p.grounded) f.go(1, ['jump'], ['jump']); return f.s.mode === 'idle' && !f.room.blades.length; }, 1500, ['jump']).length).toBeLessThanOrEqual(1);
  });
  it('hammer and blade of one swing never both', () => { const f = new Forge().fight(); f.call('barrage'); f.p.hp = 1000; f.put(f.e.cx - f.room.x0 + f.s.dir * 60); const l = f.losses(() => f.s.count >= 1); expect(l.length).toBeLessThanOrEqual(1); });
  it('whoever gets behind her does not stay there unseen: she turns round between two swings', () => {
    const f = volley(); f.until(() => f.s.count === 1); const dir = f.s.dir; f.put(dir > 0 ? 14 : 610); f.until(() => f.s.dir !== dir, 120); expect(f.s.dir).toBe(-dir);
  });
});

describe('회전 분쇄와 고철 (§3, §4)', () => {
  it('1.5 to 2 times as fast as it was, the hammer with it, the tell as long as before', () => {
    for (const [i, old] of [420, 470].entries()) { expect(D.spin.speed[i] / old).toBeGreaterThanOrEqual(1.5); expect(D.spin.speed[i] / old).toBeLessThanOrEqual(2); }
    expect(D.spin.rate / 2.6).toBeCloseTo(D.spin.speed[0] / 420, 0); expect(D.spin.prepare).toEqual([1.15, 1.05]);
    const f = new Forge().fight(); f.hang(312); f.call('spin'); let top = 0; f.until(() => { top = Math.max(top, Math.abs(f.e.cx - f.e.prevX - f.e.box.w / 2)); return f.s.step === 'recover'; }); expect(top * 60).toBeGreaterThan(D.spin.speed[0] - 5);
  });
  it('from wall to wall on the floor; who hangs from the middle of the ceiling is never touched', () => {
    for (const x of [130, 312, 494]) {
      const f = new Forge().fight(); f.hang(x); f.call('spin'); const y = f.e.box.y; let l = 1e9, r = 0;
      expect(f.losses(() => { if (f.s.step === 'active') { l = Math.min(l, f.e.cx); r = Math.max(r, f.e.cx); expect(f.e.box.y).toBeCloseTo(y, 1); expect(lava(f).length).toBe(0); for (const b of spinBoxes(f.e, 1)) expect(overlaps(b, f.p.box)).toBe(false); } return over(f)(); }, 1500)).toEqual([]);
      expect(f.p.move).toBe('ceilingCling'); expect([l - f.room.x0, f.room.x1 - r].every((q) => q < D.spin.margin + 3)).toBe(true);
    }
  });
  it('whoever stands on the floor is hit; the tell is long enough to get up there', () => {
    const f = new Forge().fight(); f.put(312); f.call('spin'); expect(f.losses(over(f), 1500)[0]).toBe(D.damage.spin);
    const g = new Forge().fight(); g.put(g.e.cx - g.room.x0 + 70); g.call('spin'); g.go(30); g.go(1, ['up'], ['wire']); expect(g.losses(over(g), 1500)).toEqual([]);
  });
  it('every wall she hits, and only that one, lets go of scrap: a clang, a jolt, a warning, then it falls and breaks on the floor', () => {
    const f = new Forge().fight(); f.hang(312); f.call('spin'); f.until(() => f.s.step === 'active'); f.sounds.length = 0; let hits = 0, was = 0;
    f.until(() => { // each new load on the side she has just run into
      if (f.s.count !== was) { was = f.s.count; hits++; const side = -f.s.dir, fresh = f.room.scrap.filter((q) => q.t === 0 && q.wait > SCRAP.warn - 0.05); expect(fresh.length).toBe(SCRAP.x.length); for (const q of fresh) { expect(q.side).toBe(side); expect(side > 0 ? f.room.x1 - q.x : q.x - f.room.x0).toBeLessThan(101); } expect(f.w.camera).toBeTruthy(); }
      return f.s.step === 'recover';
    }, 1500);
    expect(hits).toBe(D.spin.legs[0]); expect(f.sounds.filter((q) => q === 'furnaceClang').length).toBe(hits);
    f.go(200); expect(f.room.scrap).toEqual([]); expect(f.sounds.filter((q) => q === 'scrapShatter').length).toBe(hits * SCRAP.x.length);
  });
  it('the scrap falls faster and faster, hurts nobody while it still hangs, takes 30 from whoever clings to that wall, and never kills', () => {
    const f = new Forge().fight(); f.w.flags.aiStop = true; const g = f.room;
    f.put(10, g.floor - 150); f.go(2, ['left']); expect(f.p.move).toBe('wallCling'); g.crash(-1, g.floor - 50);
    let t = 0; const l = f.losses(() => { t++; return !g.scrap.length; }, 300); expect(l).toEqual([30]); expect(t / 60).toBeGreaterThan(SCRAP.warn);
    const h = new Forge().fight(); h.w.flags.aiStop = true; h.put(614, h.room.floor - 150); h.go(2, ['right']); h.room.crash(-1, 0); expect(h.losses(() => !h.room.scrap.length, 300)).toEqual([]); // the other wall
    const k = new Forge().fight(); k.w.flags.aiStop = true; k.put(10, k.room.floor - 150); k.go(2, ['left']); k.room.crash(-1, 0); k.go(12); const v0 = k.room.scrap[0].vy; k.until(() => k.room.scrap.some((q) => q.t > 0.3)); expect(Math.max(...k.room.scrap.map((q) => q.vy))).toBeGreaterThan(v0 + 300);
  });
  it('off the wall in time: a jump away, a dash in the air, a wire', () => {
    const start = () => { const f = new Forge().fight(); f.w.flags.aiStop = true; f.e.hurtbox.active = false; f.e.box.x = f.room.x1 - 60; f.put(10, f.room.floor - 120); f.go(2, ['left']); f.room.crash(-1, 0); f.go(14); return f; };
    const a = start(); a.go(1, ['right', 'jump'], ['jump']); expect(a.losses(() => !a.room.scrap.length, 200, ['right'])).toEqual([]);
    const b = start(); b.go(1, ['right', 'jump'], ['jump']); b.go(6, ['right']); b.go(1, ['right', 'dash'], ['dash']); expect(b.losses(() => !b.room.scrap.length, 200, ['right'])).toEqual([]);
    const c = start(); c.go(1, ['right', 'jump'], ['jump']); c.go(8, ['right', 'jump']); c.go(1, ['right', 'up', 'wire'], ['wire']); expect(c.w.thread.active).toBe(true); expect(c.losses(() => !c.room.scrap.length, 200, ['right'])).toEqual([]);
  });
  it('one after the other never both at once: scrap in the second after the spin has hit her does nothing', () => {
    const f = new Forge().fight(); f.w.flags.aiStop = true; f.p.hp = 1000; f.put(20); expect(f.w.combatSys.hurtPlayer(D.damage.spin, f.p.cx + 30)).toBe('hit'); f.room.crash(-1, 0); for (const q of f.room.scrap) q.wait = 0.05; f.put(20); f.p.invuln = 50;
    expect(f.losses(() => !f.room.scrap.length, 45)).toEqual([]);
  });
});

describe('2페이즈 나선 화염 (§5–§10)', () => {
  const start = (x = 40, seed?: number) => { const f = new Forge().fight(seed).second(); f.w.flags.god = true; f.put(x); f.call('clock'); return f; };
  it('up into the middle of the room, still in the air there; three turns of 1.5–2 s, one way or the other; then down, and open', () => {
    const ways = new Set<number>();
    for (let k = 0; k < 6; k++) {
      const f = start(40, [37e6, 9e8, 15e8, 3e8, 12e8, 21e8][k]); f.until(() => f.s.step === 'active'); const from = f.s.turn, at = [f.e.cx, f.e.box.y]; let last = from, t = 0; ways.add(f.s.dir);
      expect(Math.abs(f.e.cx - f.room.cx)).toBeLessThan(3); expect(Math.abs(clockCentre(f.e).y - (f.room.ceil + f.room.floor) / 2)).toBeLessThan(2);
      f.until(() => { if (f.s.step === 'active') { expect((f.s.turn - last) * f.s.dir).toBeGreaterThanOrEqual(0); last = f.s.turn; t++; expect(f.e.cx).toBeCloseTo(at[0], 3); expect(f.e.box.y).toBeCloseTo(at[1], 3); } return f.s.step === 'recover'; });
      expect(Math.abs(last - from) / (Math.PI * 2)).toBeGreaterThan(2.95); expect(Math.abs(last - from) / (Math.PI * 2)).toBeLessThan(4); expect(D.clock.turn).toBeGreaterThanOrEqual(1.5); expect(D.clock.turn).toBeLessThanOrEqual(2);
      let r = 0; f.until(() => { r++; return f.s.mode === 'idle'; }); expect(r / 60).toBeGreaterThan(2.2); expect(f.e.grounded).toBe(true);
    }
    expect(ways.size).toBe(2);
  });
  it('like a machine gun: 14 to 25 a second, 0.04–0.07 s apart, each straight on the way the hammer points as it leaves', () => {
    const f = start(); f.until(() => f.s.step === 'active'); const dirs: number[] = [], seen = new Map<number, number>(); let t = 0, most = 0, high = 1e9, low = 0, left = 1e9, right = 0;
    f.until(() => {
      t++; let now = 0;
      for (const p of lava(f)) {
        high = Math.min(high, p.y); low = Math.max(low, p.y); left = Math.min(left, p.x); right = Math.max(right, p.x);
        const a = Math.atan2(p.vy, p.vx);
        if (!seen.has(p.id)) { seen.set(p.id, a); dirs.push(a); now++; expect(Math.abs(Math.atan2(Math.sin(a - f.s.turn), Math.cos(a - f.s.turn)))).toBeLessThan(0.08); expect(Math.hypot(p.vx, p.vy)).toBeCloseTo(D.clock.speed, 3); }
        expect(a).toBeCloseTo(seen.get(p.id)!, 6); expect(p.gravity).toBeUndefined(); expect(p.damage).toBe(25);
      }
      most = Math.max(most, now); return f.s.step === 'recover';
    });
    expect(D.clock.every).toBeGreaterThanOrEqual(0.04); expect(D.clock.every).toBeLessThanOrEqual(0.07); expect(1 / D.clock.every).toBeLessThanOrEqual(25); expect(dirs.length / (t / 60)).toBeGreaterThan(12); expect(most).toBe(1); // one by one, never all round at once
    expect(new Set(dirs.map((a) => Math.floor(((a + Math.PI) / (Math.PI * 2)) * 24) % 24)).size).toBe(24); // the whole circle
    expect(high - f.room.ceil).toBeLessThan(14); expect(f.room.floor - low).toBeLessThan(14); expect(left - f.room.x0).toBeLessThan(14); expect(f.room.x1 - right).toBeLessThan(14);
  });
  it('a real spiral: what left earlier is farther out, and lies further back along the turn', () => {
    const f = start(); f.until(() => f.s.step === 'active' && f.s.t > 2.6); const c = clockCentre(f.e), l = lava(f).map((p) => ({ id: p.id, r: Math.hypot(p.x - c.x, p.y - c.y), a: Math.atan2(p.y - c.y, p.x - c.x) })).sort((a, b) => b.id - a.id);
    expect(l.length).toBeGreaterThan(10); let back = 0;
    l.forEach((q, i) => { if (!i) return; expect(q.r).toBeGreaterThan(l[i - 1].r); const d = -(q.a - l[i - 1].a) * f.s.dir, k = Math.atan2(Math.sin(d), Math.cos(d)); expect(k).toBeGreaterThan(0); back += k; }); expect(back).toBeGreaterThan(Math.PI);
  });
  it('the picture and the shots agree: her cel turns with the hammer, a new one at least every 20 degrees', () => {
    const f = start(); f.until(() => f.s.step === 'active'); const cels = new Set<number>(); f.until(() => { if (f.s.step === 'active') { cels.add(furnaceCel(f.s)); expect(hammerPose(f.s)!.angle).toBeCloseTo((f.s.turn * 180) / Math.PI, 6); } return f.s.step === 'recover'; }); expect(cels.size).toBeGreaterThanOrEqual(18);
  });
  it('shots are used again, leave at the walls, and are not many', () => {
    const f = start(); let most = 0; f.until(() => { most = Math.max(most, lava(f).length); return f.s.mode === 'idle'; }); expect(most).toBeLessThan(32); expect(lava(f).length).toBe(0); expect(f.w.combatSys.pool.length).toBeLessThanOrEqual(most + 12);
  });
  it('one sound for six shots: never more than one of them at a time', () => {
    const f = start(); f.until(() => f.s.step === 'active'); let last = -99, t = 0, n = 0; f.sounds.length = 0; f.until(() => { t++; if (f.sounds.includes('furnaceGun')) { expect(t - last).toBeGreaterThan(18); last = t; n++; } f.sounds.length = 0; return f.s.step === 'recover'; }); expect(n).toBeGreaterThan(8);
  });
  it('the same shots however fast the pictures come: a count of ticks', () => { const n = [0, 1].map(() => { const f = start(); f.room.shots = 0; f.until(() => f.s.step === 'recover'); return f.room.shots; }); expect(n[0]).toBe(n[1]); expect(n[0]).toBeGreaterThan(60); });
});

describe('the end of everything of hers (명세 20.1, 27)', () => {
  it('Widow dies: she stops; from the checkpoint the room is as before the fight', () => {
    const f = new Forge().fight().second(); f.w.flags.god = true; f.put(40); f.call('clock'); f.until(() => lava(f).length > 5); f.w.flags.god = false; f.w.combatSys.killPlayer(); f.go(5); expect(f.p.dead).toBe(true);
    f.until(() => !f.p.dead, 300); f.go(2); expect([f.room.stage, f.e.hp, f.e.phase, lava(f).length, f.room.blades.length, f.room.torn, f.d.bossBar, f.p.sceneSafe]).toEqual(['open', 600, 0, 0, 0, false, null, false]);
    expect([...f.w.gimmicks.activated].at(-1)).toBe('finalGate'); f.fight(); expect(f.room.stage).toBe('fight');
  });
  it('beaten in the middle of a pattern: no shot, no blade, no hit area is left in that tick', () => {
    const f = new Forge().fight().second(); f.w.flags.god = true; f.put(40); f.call('clock'); f.until(() => lava(f).length > 5); f.e.hp = 1; f.hurt(5);
    expect([f.e.down, lava(f).length, f.room.blades.length, furnaceHitRects(f.e).length, f.room.stage]).toEqual([true, 0, 0, 0, 'calm']); f.w.flags.god = false; const hp = f.p.hp; f.go(300); expect(f.p.hp).toBe(hp);
  });
  it('the charge covers what is drawn: body and hammer, from the wall she hits backwards', () => { const f = new Forge().fight(); f.w.flags.god = true; f.put(60); f.call('charge'); f.until(() => f.s.step === 'active'); const b = chargeBox(f.e, f.s), h = hammerHead(f.e, f.s); expect(h.x).toBeGreaterThan(b.x - 2); expect(h.x).toBeLessThan(b.x + b.w); expect(h.y).toBeGreaterThan(b.y); expect(h.y).toBeLessThan(b.y + b.h); });
});
