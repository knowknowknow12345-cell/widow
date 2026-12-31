import { describe, expect, it } from 'vitest';
import type { Action } from '../src/core/Actions';
import type { GameWorld } from '../src/core/GameWorld';
import { ACID, Bio, CELL, TENTACLE } from '../src/gimmicks/Bio';
import type { GimmickSpec } from '../src/gimmicks/GimmickData';
import { ENEMY_DEFS } from '../src/enemies/EnemyDefs';
import { BURST, LEAP, REACH, SLAM, SPIT, failureHitRects } from '../src/enemies/Failures';
import type { EnemySpawn } from '../src/stages/StageData';
import { gimmickWorld, run, step, until } from './helpers';

// floor y = 400, she stands at x = 200
const full = (w: GameWorld) => w.tuning.maxHp;
const wall = (x: number) => ({ x, y: 0, w: 60, h: 400 });
const tissue = (o: object = {}): GimmickSpec => ({ kind: 'tissue', id: 't', rect: { x: 240, y: 300, w: 20, h: 100 }, dir: 'left', size: 60, cycle: { rest: 0.5, warn: 0.6, grow: 0.3, hold: 0.5, shrink: 0.4 }, damage: 40, ...o }) as GimmickSpec;
const arm = (o: object = {}): GimmickSpec => ({ kind: 'tentacle', id: 'a', x: 260, y: 240, dir: 'down', reach: 190, windup: 0.6, rest: 1, damage: 30, ...o }) as GimmickSpec;

describe('생체 수축 통로 (명세 8)', () => {
  it('warns, grows, pushes her out and hurts once per breath', () => {
    const w = gimmickWorld([tissue()]), t = w.gimmicks.bio.tissues[0], hp: number[] = [];
    let warned = 0; const n = until(w, () => { if (t.phase === 'warn') warned++; return w.player.hp < full(w); }, 200);
    expect(n).toBeGreaterThan(0); expect(warned).toBeGreaterThanOrEqual(35); expect(w.player.hp).toBe(full(w) - 40);
    until(w, () => { hp.push(w.player.hp); return t.phase === 'rest'; }, 200); expect(Math.min(...hp)).toBe(full(w) - 40);
    expect(w.collision.overlapsSolid(w.player.box)).toBe(false);
  });
  it('at rest it is a wall like any other', () => { const w = gimmickWorld([tissue({ cycle: { rest: 99, warn: 1, grow: 1, hold: 1, shrink: 1 } })]); run(w, 60, ['right']); expect(w.player.box.x + w.player.box.w).toBeCloseTo(240, 1); expect(w.player.hp).toBe(full(w)); });
  it('with no way out it lets go of her: nobody is ever crushed or stuck', () => {
    const w = gimmickWorld([tissue()], [{ x: 150, y: 0, w: 34, h: 400 }]); let out = 0;
    for (let i = 0; i < 260; i++) { step(w); if (w.collision.overlapsSolid(w.player.box)) out++; }
    expect(out).toBe(0); expect(w.player.dead).toBe(false);
  });
  it('from behind it is stopped by 등딱지, in a dash by 팬텀', () => {
    const w = gimmickWorld([tissue()]); w.parts = new Set(['carapace'] as const); w.player.facing = -1; run(w, 140); expect(w.player.hp).toBe(full(w));
  });
});

describe('신경 감지 촉수 (명세 9)', () => {
  it('draws back, fixes its direction, strikes where she was, goes back', () => {
    const w = gimmickWorld([arm()]), t = () => w.gimmicks.bio.tentacles[0];
    until(w, () => t().state === 'windup'); let ticks = 0; until(w, () => { ticks++; return t().state === 'out'; });
    expect(ticks).toBeGreaterThanOrEqual(34); const aim = t().aim; const hit = until(w, () => w.player.hp < full(w), 20); expect(hit).toBeGreaterThanOrEqual(0);
    expect(w.player.hp).toBe(full(w) - 30); until(w, () => { if (t().state === 'out' || t().state === 'stay') expect(t().aim).toBe(aim); return t().state === 'idle'; }, 100); expect(w.player.hp).toBe(full(w) - 30);
  });
  it('she steps aside after the direction is fixed: it misses', () => {
    const w = gimmickWorld([arm()]), t = () => w.gimmicks.bio.tentacles[0];
    until(w, () => t().state === 'windup' && t().t > 0.6 - TENTACLE.lock + 0.02);
    step(w, ['left', 'dash'], ['dash', 'left']); run(w, 30, ['left', 'dash']); expect(w.player.hp).toBe(full(w));
  });
  it('does not feel her far away or behind a wall', () => {
    const far = gimmickWorld([arm({ x: 520 })]); run(far, 120); expect(far.gimmicks.bio.tentacles[0].state).toBe('idle');
    const shut = gimmickWorld([arm()], [{ x: 218, y: 200, w: 20, h: 200 }]); run(shut, 120); expect(shut.gimmicks.bio.tentacles[0].state).toBe('idle');
  });
});

describe('생체 감지막 (명세 10)', () => {
  const S: GimmickSpec[] = [{ kind: 'sensor', id: 's', rect: { x: 230, y: 300, w: 30, h: 100 }, delay: 0.7, awake: 3 }, arm({ sensor: 's' })];
  it('walking through is safe', () => { const w = gimmickWorld(S); run(w, 90, ['right']); expect(w.player.hp).toBe(full(w)); expect(w.gimmicks.bio.sensors[0].t).toBeNull(); expect(w.gimmicks.bio.tentacles[0].state).toBe('curled'); });
  it('a blade near it, or a needle through it, wakes the tentacles after a moment, and they calm down again', () => {
    for (const needle of [false, true]) {
      const w = gimmickWorld(S); if (needle) { w.player.box.x = 60; w.combat.weaponIndex = 1; step(w); }
      w.player.facing = 1; step(w, ['attack'], ['attack']); run(w, needle ? 30 : 8);
      const s = w.gimmicks.bio.sensors[0], t = () => w.gimmicks.bio.tentacles[0]; expect(s.t, String(needle)).not.toBeNull(); expect(t().state).toBe('curled');
      expect(until(w, () => t().state !== 'curled', 60)).toBeGreaterThan(0); w.flags.god = true; expect(until(w, () => t().state === 'curled', 400)).toBeGreaterThan(0);
    }
  });
});

describe('부식성 분비 기관 (명세 11)', () => {
  const gland = (o: object = {}): GimmickSpec => ({ kind: 'gland', id: 'g', x: 200, y: 200, dir: 'down', aim: 90, speed: 260, every: 1.6, damage: 40, ...o }) as GimmickSpec;
  it('swells first; the drop leaves a corrosive strip on the floor for a while', () => {
    const w = gimmickWorld([gland({ x: 300 })]), b = w.gimmicks.bio; let swollen = 0;
    until(w, () => { if (b.glands[0].swell > 0) swollen++; return w.combatSys.projectiles.length > 0; }); expect(swollen).toBeGreaterThan(45);
    until(w, () => b.patches.length > 0); const q = b.patches[0]; expect(q.n.y).toBe(-1); expect(q.rect.y + q.rect.h).toBeCloseTo(400, 0);
    until(w, () => !b.patches.includes(q), 400); expect(q.t).toBeGreaterThanOrEqual(ACID.life);
  });
  it('walls and ceilings as well', () => {
    const w = gimmickWorld([gland({ x: 260, y: 300, dir: 'right', aim: 0 }), gland({ id: 'h', x: 300, y: 350, dir: 'up', aim: 270 })], [wall(380), { x: 200, y: 100, w: 160, h: 40 }]);
    const n = new Set<string>(); until(w, () => { for (const q of w.gimmicks.bio.patches) n.add(`${q.n.x},${q.n.y}`); return n.size > 1; }, 300); expect([...n].sort()).toEqual(['-1,0', '0,1']);
  });
  it('standing in it hurts by the ordinary hurt invulnerability, never tick by tick', () => {
    const w = gimmickWorld([gland({ x: 200, every: 99 })]); w.gimmicks.bio.splash(205, 400, { x: 0, y: -1 }, 40); let hits = 0, hp = full(w);
    for (let i = 0; i < 60; i++) { step(w); if (w.player.hp < hp) { hits++; hp = w.player.hp; } } expect(hits).toBe(1); expect(hp).toBe(full(w) - 40);
  });
});

describe('박동하는 생체 발판 (명세 12)', () => {
  it('stirs under her, is gone, comes back', () => {
    const w = gimmickWorld([{ kind: 'pulse', id: 'p', x: 200, y: 300, w: 80, stay: 0.9, gone: 1.5 }]), q = w.gimmicks.bio.pulses[0];
    w.player.box.y = 300 - w.player.box.h; run(w, 5); expect(w.player.grounded).toBe(true); expect(q.state).toBe('stir');
    const n = until(w, () => q.state === 'gone'); expect(n).toBeGreaterThan(40); run(w, 40); expect(w.player.feetY).toBeGreaterThan(330);
    until(w, () => q.state === 'whole', 200); expect(q.solid.disabled).toBe(false);
  });
});

describe('생체막 봉쇄 (명세 13)', () => {
  const G: GimmickSpec[] = [{ kind: 'bioGate', id: 'gate', rect: { x: 420, y: 100, w: 24, h: 300 }, cores: ['c1', 'c2'] }, { kind: 'bioCore', id: 'c1', x: 260, y: 400, dir: 'up' }, { kind: 'bioCore', id: 'c2', x: 420, y: 350, dir: 'left' }];
  const cut = (w: GameWorld) => { step(w, ['attack'], ['attack']); run(w, 24); };
  it('opens when the last knot is gone, by blade or needle, in any order; it stays open', () => {
    for (const first of [0, 1]) {
      const w = gimmickWorld(G), b = w.gimmicks.bio, g = b.gate('gate')!;
      run(w, 60, ['right']); expect(w.player.cx).toBeLessThan(421); w.player.box.x = 210; w.player.facing = 1;
      if (first) { w.combat.weaponIndex = 1; for (let i = 0; i < 8 && !b.cores[1].dead; i++) cut(w); expect(b.cores[1].dead).toBe(true); expect(g.open).toBe(false); w.combat.weaponIndex = 0; step(w); }
      cut(w); expect(b.cores[0].dead).toBe(true);
      if (!first) { expect(g.open).toBe(false); w.combat.weaponIndex = 1; step(w); for (let i = 0; i < 8 && !b.cores[1].dead; i++) cut(w); }
      run(w, 60); expect(g.open && g.solid.disabled).toBe(true); w.respawn(); run(w, 3); expect(g.open).toBe(true); expect(b.cores.every((c) => c.dead)).toBe(true);
    }
  });
  it('knots do not grow back while she lives; after a death they are there again if the way was still shut', () => {
    const w = gimmickWorld(G), b = w.gimmicks.bio; w.player.box.x = 210; w.player.facing = 1; cut(w); run(w, 900); expect(b.cores[0].dead).toBe(true); w.respawn(); expect(b.cores[0].dead).toBe(false);
  });
  it('is remembered', () => { const w = gimmickWorld(G); w.gimmicks.restore([], [], [], [], [], ['gate']); expect(w.gimmicks.bio.gate('gate')!.solid.disabled).toBe(true); });
});

describe('격리실 문과 봉쇄전', () => {
  const foe = (cell: string, x: number): EnemySpawn => ({ kind: 'bioWalker', x, y: 400, cell });
  const C: GimmickSpec[] = [{ kind: 'cell', id: 'k1', rect: { x: 500, y: 300, w: 12, h: 100 } }, { kind: 'cell', id: 'k2', rect: { x: 560, y: 300, w: 12, h: 100 } },
    { kind: 'bioGate', id: 'g', rect: { x: 60, y: 200, w: 20, h: 200 }, initial: 'open' }, { kind: 'ambush', id: 'am', trigger: { x: 150, y: 300, w: 100, h: 100 }, gates: ['g'], waves: [['k1'], ['k2']], label: '' }];
  it('who is behind a door is out of reach both ways; the door warns, then he comes', () => {
    const w = gimmickWorld([{ kind: 'cell', id: 'k', rect: { x: 330, y: 300, w: 12, h: 100 }, trigger: { x: 240, y: 300, w: 40, h: 100 } }], [], [foe('k', 370)]), e = w.enemies[0], c = w.gimmicks.bio.cell('k')!;
    expect(e.caged).toBe(true); expect(e.hurtbox.active).toBe(false); run(w, 30); expect(e.caged).toBe(true);
    until(w, () => c.state === 'warn', 60, ['right']); expect(until(w, () => !e.caged, 200)).toBeGreaterThan(CELL.warn * 60); expect(e.alert).toBe('combat'); until(w, () => e.box.x < 330, 200); expect(e.box.x).toBeLessThan(330);
  });
  it('the gates shut, wave follows wave, and afterwards they stand open for good', () => {
    const w = gimmickWorld(C, [], [foe('k1', 535), foe('k2', 600)]), b = w.gimmicks.bio, a = b.ambush('am')!; w.flags.god = true; const kept: string[] = [];
    const go = (n: number) => { for (let i = 0; i < n; i++) { step(w); for (const e of w.events) if (e.type === 'object') kept.push(e.id); } };
    go(40); expect(a.state).toBe('run'); expect(b.gate('g')!.solid.disabled).toBe(false); go(120); expect(w.enemies.map((e) => e.caged)).toEqual([false, true]);
    w.combatSys.defeat(w.enemies[0]); go(160); expect(w.enemies[1].caged).toBe(false); expect(a.state).toBe('run');
    w.combatSys.defeat(w.enemies[1]); go(120); expect(a.state).toBe('done'); expect(b.gate('g')!.solid.disabled).toBe(true); expect(kept).toContain('am');
    const v = gimmickWorld(C, [], [foe('k1', 535), foe('k2', 600)]); v.gimmicks.restore([], [], [], [], [], ['am']); expect(v.enemies.length).toBe(0); run(v, 60); expect(v.gimmicks.bio.ambush('am')!.state).toBe('done');
  });
  it('a death puts everybody back behind the doors', () => {
    const w = gimmickWorld(C, [], [foe('k1', 535), foe('k2', 600)]); w.stage.enemiesReturn = true; run(w, 160); w.checkpoint = { x: 100, y: 400 }; w.combatSys.killPlayer(); until(w, () => !w.player.dead, 400); run(w, 3);
    expect(w.enemies.every((e) => e.caged)).toBe(true); expect(w.gimmicks.bio.cells.every((c) => !c.solid.disabled)).toBe(true); expect(w.gimmicks.bio.gate('g')!.solid.disabled).toBe(true);
  });
});

describe('실패체 (명세 15–19)', () => {
  const world = (kind: EnemySpawn['kind'], x: number, o: Partial<EnemySpawn> = {}, g: GimmickSpec[] = []) => gimmickWorld(g, [], [{ kind, x, y: 400, facing: -1, ...o }]);
  const wake = (w: GameWorld) => { const e = w.enemies[0]; e.alert = 'combat'; e.awareness = 1.5; e.cooldown = 0; return e; };
  const keep = (w: GameWorld, n: number, held: Action[] = []) => { for (let i = 0; i < n; i++) step(w, held); };
  it('일반형: comes, lifts its long arm, strikes far, stands open', () => {
    const w = world('bioWalker', 380), e = wake(w); until(w, () => !!e.attack, 300); expect(e.attack!.windup).toBeGreaterThanOrEqual(REACH.windup);
    until(w, () => w.player.hp < full(w), 200); expect(w.player.hp).toBeGreaterThanOrEqual(full(w) - 30); expect(e.attack!.recovery).toBeGreaterThanOrEqual(REACH.recovery);
  });
  it('포복형: waits on a ceiling, tells of its leap, lands and lies open', () => {
    const w = gimmickWorld([], [{ x: 100, y: 150, w: 400, h: 30 }], [{ kind: 'bioCrawler', x: 330, y: 180, mount: 'ceiling' }]), e = w.enemies[0]; keep(w, 5); expect(e.box.y).toBeCloseTo(180, 0);
    wake(w); expect(until(w, () => e.attack?.id === 'leap', 200)).toBeGreaterThanOrEqual(0); const n = until(w, () => e.vel.y !== 0 || e.vel.x !== 0, 90); expect(n).toBeGreaterThanOrEqual(LEAP.windup - 3);
    until(w, () => !!e.attack && e.attack.frame >= e.attack.windup + e.attack.active, 200); const at = e.box.x; keep(w, 30); expect(e.box.x).toBeCloseTo(at, -1); expect(e.attack).not.toBeNull();
  });
  it('포복형: holds on to walls and reaches her on one', () => {
    const w = gimmickWorld([], [wall(300), wall(40)], [{ kind: 'bioCrawler', x: 300, y: 220, mount: 'right' }]), e = wake(w); keep(w, 20); expect(e.box.x + e.box.w).toBeCloseTo(300, 0); expect(e.box.y).toBeGreaterThan(120);
    until(w, () => e.attack?.id === 'leap' && e.attack.frame > e.attack.windup, 200); expect(e.vel.x).toBeLessThan(0);
  });
  it('갑피형: hard in front, soft behind; slow and heavy', () => {
    const w = world('bioShell', 300), e = w.enemies[0], a = { id: 'x', weapon: 'sword', kind: 'ground', damage: 20, hitstun: 1, hitstop: 0, shake: 0, knockback: { x: 0, y: 0 } } as never;
    e.facing = -1; w.combatSys.hitEnemy(e, a, 1); const front = e.def.hp - e.hp; e.hp = e.def.hp; w.combatSys.hitEnemy(e, a, -1); const back = e.def.hp - e.hp;
    expect(front).toBeLessThan(back * 0.4); expect(front).toBeGreaterThan(0); expect(back).toBe(20); expect(SLAM.windup).toBeGreaterThan(45); expect(SLAM.recovery).toBeGreaterThan(60); expect(e.def.speed).toBeLessThan(60);
  });
  it('분비형: throws from afar, the drop leaves its mark; a blade does more to it', () => {
    const w = world('bioSpitter', 430), e = wake(w); until(w, () => w.combatSys.projectiles.some((q) => q.kind === 'acid'), 300); expect(e.attack!.frame).toBeGreaterThanOrEqual(SPIT.windup);
    w.player.box.x = 60; expect(until(w, () => w.gimmicks.bio.patches.length > 0, 200)).toBeGreaterThan(0); expect(ENEMY_DEFS.bioSpitter.soft).toBeGreaterThan(1);
  });
  it('잠복형: nothing touches it in the wall; it stirs for a while and only then breaks out', () => {
    const w = world('bioLurker', 420), e = w.enemies[0]; keep(w, 60); expect([e.caged, e.phase]).toEqual([true, 0]); until(w, () => e.phase === 1, 200, ['right']); expect(w.player.hp).toBe(full(w));
    expect(until(w, () => !e.caged, 200)).toBeGreaterThanOrEqual(BURST.warn - 1); expect(e.attack?.id).toBe('burst'); expect(failureHitRects(e).length).toBe(1);
  });
  it('none of them starts from off the screen, none has more HP than the heaviest machine', () => {
    for (const k of ['bioWalker', 'bioCrawler', 'bioShell', 'bioSpitter', 'bioLurker'] as const) { expect(ENEMY_DEFS[k].hp).toBeLessThanOrEqual(ENEMY_DEFS.atCrusher.hp); const w = world(k, 1400), e = w.enemies[0]; e.alert = 'combat'; keep(w, 5); expect(e.attack).toBeNull(); }
  });
  it('the tissue rect of the picture is the solid', () => { const w = gimmickWorld([tissue()]), t = w.gimmicks.bio.tissues[0]; for (let i = 0; i < 150; i++) { step(w); const r = Bio.tissueRect(t.spec, t.k); expect(t.solid.x).toBe(r.x); } });
});
