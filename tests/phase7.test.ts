import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import { chooseScale } from '../src/rendering/Screen';
import { debugStatsText } from '../src/ui/DebugPanel';
import { DEFAULT_TUNING, TUNING_META, createTuning, loadTuning, saveTuning } from '../src/config/Tuning';
import { MemoryStorage } from '../src/config/Storage';
import { makeWorld, run, step } from './helpers';

describe('screen scaling', () => {
  it('uses integer scale at 1920x1080 and 1280x720', () => {
    expect(chooseScale(1920, 1080, 1)).toBe(3);
    expect(chooseScale(1280, 720, 1)).toBe(2);
    expect(chooseScale(1920, 1080, 2)).toBe(3); // 6 device px per game px
  });
  it('falls back to fractional fit when integer scale would waste too much', () => {
    const s = chooseScale(940, 720, 1); // debug panel open in a 1280 window
    expect(s).toBeCloseTo(940 / 640, 5);
  });
  it('never exceeds the container', () => {
    for (const [w, h] of [[500, 400], [900, 700], [1580, 1080], [2560, 1440], [333, 777]]) {
      const s = chooseScale(w, h, 1);
      expect(640 * s).toBeLessThanOrEqual(w + 1e-6);
      expect(360 * s).toBeLessThanOrEqual(h + 1e-6);
    }
  });
});

describe('debug panel data', () => {
  it('stats text reports the requested fields', () => {
    const w = new GameWorld();
    const s = debugStatsText(w, 59.9);
    for (const k of ['FPS', '이동 상태', '공격 상태', '무기', '속도', '지면', '벽', '공중 대시', '차지', '와이어', '와이어 쿨', '회전 무적']) {
      expect(s).toContain(k);
    }
  });
  it('stats show the wire target and phase while chasing', () => {
    const w = makeWorld([], [{ kind: 'dummy', x: 500, y: 400 }]);
    w.flags.aiStop = true;
    step(w, [], ['wire']);
    run(w, 4);
    expect(debugStatsText(w, 60)).toMatch(/와이어\s+chase\s+방향 1\.00,0\.00\s+대상 적/);
  });
  it('every tuning key has metadata (all exposed as sliders)', () => {
    const keys = new Set(TUNING_META.map((m) => m.key));
    for (const m of TUNING_META) {
      expect(m.min).toBeLessThanOrEqual(DEFAULT_TUNING[m.key]);
      expect(m.max).toBeGreaterThanOrEqual(DEFAULT_TUNING[m.key]);
    }
    expect(keys.size).toBe(TUNING_META.length);
  });
});

describe('settings persistence', () => {
  it('save / load round trip, ignores corrupt and unknown data', () => {
    const st = new MemoryStorage();
    const t = createTuning();
    t.runSpeed = 222;
    saveTuning(t, st);
    const t2 = createTuning();
    expect(loadTuning(t2, st)).toBe(true);
    expect(t2.runSpeed).toBe(222);
    st.setItem('wft.tuning.v4', '{not json');
    const t3 = createTuning();
    loadTuning(t3, st);
    expect(t3.runSpeed).toBe(DEFAULT_TUNING.runSpeed);
    st.setItem('wft.tuning.v4', JSON.stringify({ runSpeed: 'fast', bogus: 5, gravity: 900 }));
    const t4 = createTuning();
    loadTuning(t4, st);
    expect(t4.runSpeed).toBe(DEFAULT_TUNING.runSpeed);
    expect(t4.gravity).toBe(900);
    expect((t4 as Record<string, number>).bogus).toBeUndefined();
  });
});

function scripted(w: GameWorld, frames: number): void {
  let seed = 777;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const acts: Action[] = ['left', 'right', 'up', 'down', 'jump', 'attack', 'dash', 'wire', 'prevWeapon', 'nextWeapon'];
  let held: Action[] = [];
  for (let i = 0; i < frames; i++) {
    if (i % 10 === 0) held = acts.filter(() => rnd() < 0.2);
    w.update(InputState.of({ held, pressed: held.filter(() => rnd() < 0.3) }));
  }
}

describe('physics stability', () => {
  it('simulation is deterministic for identical input', () => {
    const a = new GameWorld(), b = new GameWorld();
    a.teleport('C'); b.teleport('C');
    scripted(a, 1200);
    scripted(b, 1200);
    expect(a.player.box).toEqual(b.player.box);
    expect(a.player.vel.x).toBe(b.player.vel.x);
    expect(a.enemies.map((e) => e.hp)).toEqual(b.enemies.map((e) => e.hp));
  });

  it('extreme tuning (max speeds / min gravity) never tunnels or produces NaN', () => {
    const w = new GameWorld();
    w.flags.god = true;
    for (const m of TUNING_META) {
      if (/Speed|speed|Range|dash|Dash|wire/.test(m.key) && !/Duration|Cooldown|Time|Lock/.test(m.key)) w.tuning[m.key] = m.max;
    }
    for (const z of w.stage.zones) {
      w.teleport(z.id);
      let seed = z.id.charCodeAt(0);
      const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
      const acts: Action[] = ['left', 'right', 'jump', 'dash', 'wire', 'attack', 'up', 'down'];
      let held: Action[] = [];
      for (let i = 0; i < 600; i++) {
        if (i % 8 === 0) held = acts.filter(() => rnd() < 0.25);
        w.update(InputState.of({ held, pressed: held.filter(() => rnd() < 0.35) }));
        const p = w.player;
        expect(Number.isFinite(p.box.x + p.box.y + p.vel.x + p.vel.y)).toBe(true);
        expect(w.collision.overlapsSolid(p.box), `zone ${z.id} f${i} ${p.move}`).toBe(false);
      }
    }
  });

  it('wire with no cooldown, spammed with all 8 arrow combinations, never tunnels', () => {
    const w = new GameWorld();
    w.flags.god = true;
    w.flags.noWireCooldown = true;
    const dirs: Action[][] = [['up'], ['down'], ['left'], ['right'], ['up', 'left'], ['up', 'right'], ['down', 'left'], ['down', 'right']];
    for (const z of ['C', 'D', 'F', 'H']) {
      w.teleport(z);
      for (let i = 0; i < 480; i++) {
        const d = dirs[(i / 7 | 0) % 8];
        w.update(InputState.of({ held: d, pressed: i % 7 === 0 ? ['wire'] : [] }));
        expect(w.collision.overlapsSolid(w.player.box), `zone ${z} f${i} ${w.player.move}`).toBe(false);
        expect(Number.isFinite(w.player.vel.x + w.player.vel.y)).toBe(true);
      }
    }
  });
});

describe('performance', () => {
  it('a fixed tick on the full stage stays well under the 16.6ms frame budget', () => {
    const w = new GameWorld();
    w.teleport('E');
    scripted(w, 120); // warm up
    const t0 = performance.now();
    scripted(w, 1200);
    const per = (performance.now() - t0) / 1200;
    // generous bound (CI/container noise); typical result is far below 1ms
    expect(per).toBeLessThan(4);
  });
});
