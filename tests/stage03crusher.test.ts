import { describe, expect, it } from 'vitest';
import { InputState } from '../src/core/Actions';
import type { PartId } from '../src/config/AtParts';
import { buildFoundryStage, FS } from '../src/stages/FoundryStage';
import { Bot03, drive, foundryWorld } from './bot03';

const T = 16;
function start(parts: PartId[] = [], foes = false, late = 0) {
  const w = foundryWorld(parts, foes); w.checkpoint = { x: (FS.run.start + 2) * T, y: FS.upper * T }; w.respawn();
  for (let i = 0; i < 20; i++) w.update(InputState.EMPTY);
  const s = w.gimmicks.scrap!; s.wake(); s.begin(); for (let i = 0; i < late; i++) w.update(InputState.EMPTY);
  return { w, s, b: new Bot03(w) };
}

describe('SCRAP CRUSHER in the stage (명세 10)', () => {
  it('without any part: out through the bulkhead, five legs, the belt 45/65/85/105 %, progress to 100 %, no jump of the screen', () => {
    const { w, s, b } = start(), belts = new Set<number>(); let last = -1, back = 0, cam = w.camera.x, jump = 0, outside = 0;
    const r = drive(w, b, b.escape(), 9000, () => {
      belts.add(+s.belt.toFixed(2)); if (s.state !== 'run') return;
      if (s.progress < last - 0.02) back++; last = Math.max(last, s.progress);
      jump = Math.max(jump, w.camera.x - cam); if (w.camera.x < cam - 0.01) back++; cam = w.camera.x;
      if (w.player.box.x > w.camera.x + w.camera.viewW) outside++;
    });
    expect([r.error, s.state, w.player.dead, s.progress]).toEqual([null, 'clear', false, 1]);
    for (const v of [0.45, 0.65, 0.85, 1.05]) expect(belts.has(v), `${v}`).toBe(true);
    expect(back).toBe(0); expect(jump).toBeLessThanOrEqual(14); expect(outside).toBe(0);
    expect(s.time).toBeGreaterThan(40); expect(s.time).toBeLessThan(90);
  });

  it('with its guards, whenever she sets off', () => {
    for (const late of [0, 21, 49, 77]) { const { w, s, b } = start([], true, late), r = drive(w, b, b.escape()); expect([late, r.error, s.state, w.player.hp > 0]).toEqual([late, null, 'clear', true]); }
  });

  it('with the acceleration module as well', () => { const { w, b, s } = start(['accelerator']); expect(drive(w, b, b.escape()).error).toBeNull(); expect(s.state).toBe('clear'); });

  it('caught: death, whatever protects her; then all of it is as it was', () => {
    const { w, s } = start(['absorber'], true);
    const crates = s.crates.map((c) => c.spec.x), foes = w.enemies.length;
    for (let i = 0; i < 900 && !w.player.dead; i++) { w.player.invuln = 99; w.update(InputState.EMPTY); }
    expect(w.player.dead).toBe(true); expect(w.player.box.x + w.player.box.w).toBeGreaterThan(w.camera.x); // on the screen
    for (let i = 0; i < 200 && w.player.dead; i++) w.update(InputState.EMPTY);
    expect([s.state, +s.progress.toFixed(2), s.belt, s.time, s.leg, s.gate, s.chewed]).toEqual(['idle', 0, 0, 0, -1, 0, 0]);
    expect(s.crates.map((c) => c.solid.x)).toEqual(crates); expect(w.enemies.length).toBe(foes); expect(w.enemies.every((e) => !e.down)).toBe(true);
    expect(w.gimmicks.crushers.filter((c) => c.spec.run).length).toBeGreaterThan(6);
    expect(w.gimmicks.conveyors.filter((c) => c.run).every((c) => c.speed === 0)).toBe(true);
    s.wake(); s.begin(); for (let i = 0; i < 30; i++) w.update(InputState.of({ held: ['right'] })); expect([s.state, w.player.dead]).toEqual(['run', false]);
  });

  it('nobody inside has to be beaten: nothing on the line waits for a fight', () => {
    const inside = buildFoundryStage().gimmicks!.filter((g) => g.kind === 'combatZone' || g.kind === 'automaticDoor' && g.guard !== undefined);
    expect(inside).toEqual([]);
  });
});
