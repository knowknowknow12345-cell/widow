import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { stage03Save } from '../src/story/PresetSaves';
import { loadRaidSave, RAID_SAVE_KEY, type RaidSave } from '../src/story/RaidSave';
import { departRoute, firstClears, secondRestDue } from '../src/story/Routes';
import { RESULT_MIN } from '../src/story/Stage03Director';
import { Forge } from './furnacestage';

/** FURNACE: her scenes, what is left of her, the clear and the save (최종보스 명세 12, 17, 20, 21, 24, 26). */
const lines = (id: string): string[] => { const a = readFileSync(new URL('./fixtures/absorb-lines.txt', import.meta.url), 'utf8').trim().split('\n'), i = a.indexOf(`[${id}]`), n = a.slice(i + 1).findIndex((l) => l.startsWith('[')); return a.slice(i + 1, n < 0 ? undefined : i + 1 + n); };
const reload = (s: RaidSave): RaidSave => loadRaidSave({ getItem: (k: string) => (k === RAID_SAVE_KEY ? JSON.stringify(s) : null) } as never)!;
const kill = (f: Forge): void => { f.e.immune = false; f.e.hp = 1; f.hurt(5); f.go(2); };
const beaten = (): Forge => { const f = new Forge().fight().second(); kill(f); return f; };
const stage = (f: Forge) => f.last.routes.stages.stage03;
const card = (f: Forge): void => { expect(f.hear(() => f.d.phase === 'absorbCard')).toBe(true); f.go(200); f.go(1, [], ['jump']); };

describe('her entrance (명세 12)', () => {
  it('the gate shuts, the lines word for word, the card, the fight', () => {
    const f = new Forge().enter(); expect(f.hear(() => f.d.phase === 'bossCard')).toBe(true); expect(f.said).toEqual(lines('entrance'));
    expect([f.room.locked, f.w.gimmicks.doors.get('bossGate')!.open, f.p.hp, stage(f).bossSeen]).toEqual([true, false, 100, true]);
    f.until(() => f.d.phase === 'play', 300); expect([f.room.stage, f.p.sceneSafe, f.d.banner!.name]).toEqual(['fight', false, 'IGNITION']); const x = f.p.cx; f.go(20, ['right']); expect(f.p.cx).toBeGreaterThan(x + 60);
  });
  it('the first time it cannot be left out by a tap; from the second time C does', () => {
    const f = new Forge().enter(); f.go(30); f.go(1, [], ['dash']); expect(f.d.phase).toBe('boss');
    const g = new Forge(reload((() => { const s = stage03Save('finalGate'); s.routes.stages.stage03.bossSeen = true; return s; })())); g.enter(); g.go(5); g.go(1, [], ['dash']); expect([g.d.phase, g.room.stage]).toEqual(['play', 'fight']);
  });
});

describe('the second phase (명세 17)', () => {
  it('after the running pattern has ended, once, with her lines; nothing can happen to either meanwhile', () => {
    const f = new Forge().fight(); f.w.flags.god = true; f.put(500); f.call('barrage'); f.until(() => f.s.step === 'active'); f.e.hp = 300; f.go(5); expect(f.s.mode).toBe('barrage');
    f.w.flags.god = false; f.heal(); f.until(() => f.d.phase === 'bossShift', 900); f.said.length = 0; const hp = f.p.hp; f.hurt(50); expect(f.e.hp).toBe(300);
    expect(f.hear(() => f.d.phase === 'play')).toBe(true); expect(f.said).toEqual(lines('phase2')); expect([f.room.stage, f.p.hp, f.d.banner!.name, f.room.torn, f.p.sceneSafe]).toEqual(['overheat', hp, 'OVERHEAT', true, false]);
    f.go(3); expect(f.d.bossBar!.phase).toBe(2); f.e.hp = 100; f.w.flags.god = true; f.go(1500); expect(f.room.stage).toBe('overheat');
  });
  it('also while she hangs from the ceiling: she still hangs there afterwards', () => { const f = new Forge().fight(); f.hang(300); f.second(); expect(f.p.move).toBe('ceilingCling'); });
  it('a great blow does not skip it', () => { const f = new Forge().fight(); f.hurt(5000); expect([f.e.down, f.e.hp]).toEqual([false, 300]); });
});

describe('her end, her flame, the clear (명세 20, 21, 24)', () => {
  it('the lines, the flame, the card, the result; saved at every step; back out', () => {
    const f = beaten(); expect([stage(f).bossDefeated, stage(f).bossDead, stage(f).clear]).toEqual([true, false, false]); f.said.length = 0;
    expect(f.hear(() => f.d.phase === 'absorb')).toBe(true); expect(f.said).toEqual(lines('defeat')); expect([stage(f).bossDead, f.s.clip]).toEqual([true, 'dead']); f.said.length = 0;
    expect(f.hear(() => f.d.phase === 'absorbCard')).toBe(true); expect(f.said).toEqual(lines('flame')); expect([f.last.absorb.owned, f.last.absorb.events, stage(f).clear]).toEqual([['gravity', 'flame'], expect.arrayContaining(['flame']), false]);
    f.go(200); f.go(1, [], ['jump']); f.until(() => f.d.phase === 'clear', 60); expect([stage(f).clear, stage(f).active, f.last.routes.cleared, f.last.absorb.notice]).toEqual([true, false, ['stage03'], []]);
    expect(f.d.result).toMatchObject({ boss: true, mid: true, flame: true }); f.go(20, [], ['jump']); expect(f.left).toBe(0); f.go(Math.ceil(RESULT_MIN * 60)); f.go(1, [], ['jump']); f.go(60, [], ['jump']); expect(f.left).toBe(1);
  }, 20000);
  it('C held leaves her scenes out, never the ability', () => { const f = beaten(); f.go(3); f.until(() => f.d.phase === 'absorb', 200, ['dash']); f.go(3); f.until(() => f.d.phase === 'absorbCard', 200, ['dash']); expect(f.last.absorb.owned).toContain('flame'); });
});

describe('leaving in the middle (명세 26)', () => {
  it('after the kill: her end when she comes back; after her death: the flame; after the flame: the card, then the clear', () => {
    const a = beaten(), s1 = reload(a.last), b = new Forge(s1); expect(b.room.stage).toBe('calm'); b.until(() => b.d.phase === 'play', 200); expect(b.until(() => b.d.phase === 'finale', 900, ['right'])).toBe(true); expect(b.hear(() => b.d.phase === 'absorb')).toBe(true);
    const c = new Forge(reload(b.last)); c.until(() => c.d.phase === 'play', 200); expect(c.until(() => c.d.phase === 'absorb', 900, ['right'])).toBe(true); expect(c.hear(() => c.last.absorb.owned.includes('flame'))).toBe(true); // hers in this very tick
    const d = new Forge(reload(c.last)); card(d); d.until(() => d.d.phase === 'clear', 60); expect(stage(d).clear).toBe(true);
    expect(d.last.absorb.owned.filter((q) => q === 'flame').length).toBe(1);
  }, 20000);
  it('again after the clear: she stands there, the flame is not given twice, it counts once', () => {
    const f = beaten(); f.go(3); f.until(() => f.d.phase === 'absorb', 200, ['dash']); f.go(3); f.until(() => f.d.phase === 'absorbCard', 200, ['dash']); f.go(200); f.go(1, [], ['jump']); f.until(() => f.d.phase === 'clear', 60);
    const s = reload(f.last); expect(firstClears(s.routes)).toBe(1); expect(secondRestDue(s.routes)).toBe(false); expect(departRoute(s, 'stage03', 'finalGate')).toBe(true); const max = s.absorb.gauge;
    const g = new Forge(reload(s)); expect(g.room.beaten).toBe(false); g.fight().second(); kill(g); g.go(3); g.until(() => g.d.phase !== 'finale', 200, ['dash']); expect(g.until(() => g.d.phase === 'clear', 60)).toBe(true);
    expect([g.last.absorb.owned, g.last.routes.cleared, g.last.absorb.gauge]).toEqual([['gravity', 'flame'], ['stage03'], max]);
  }, 20000);
});
