import { buildCheonhangStage, type WireGate } from '../src/stages/CheonhangStage';
import { cropStage, reach, type ReachResult } from './reach';

const T = (t: number): number => t * 16;

/**
 * Looks for a way through a wire-mandatory place of STAGE 02 without the wire (STAGE 02 명세 48). Moving
 * solids stand at both of their stops (containers: on the floor), so whatever she could use of them is there.
 */
export function searchGate(gate: WireGate, step = 4, cell = 9): ReachResult {
  const st = buildCheonhangStage();
  const area = { x: T(gate.area.x), y: T(gate.area.y), w: T(gate.area.w), h: T(gate.area.h) };
  const goal = { x: T(gate.goal.x), y: T(gate.goal.y), w: T(gate.goal.w), h: T(gate.goal.h) };
  const crop = cropStage(st.solids, st.gimmicks!, area);
  let id = 1e6;
  for (const m of st.gimmicks!) {
    if (m.kind === 'fallingContainer') crop.solids.push({ id: id++, x: m.x, y: m.bottom - m.h, w: m.w, h: m.h });
    if (m.kind === 'movingBlock') crop.solids.push({ id: id++, ...m.path[0], w: m.w, h: m.h });
  }
  const start = [{ x: T(gate.start.x), feet: T(gate.start.row) }];
  const inGoal = (p: { cx: number; cy: number }): boolean => p.cx >= goal.x && p.cx < goal.x + goal.w && p.cy >= goal.y && p.cy < goal.y + goal.h;
  // hanging from a ceiling comes with the wire: only the very first place is searched without it
  return reach(crop, start, inGoal, { area, ceiling: gate.id !== FIRST_GATE, step, cell });
}

export const FIRST_GATE = '04 first passage';
export const GATES: WireGate[] = buildCheonhangStage().gates;

/**
 * Which file searches which gates (index in GATES): about the same time each, so that the four files that
 * run side by side end together. `stage02route.test.ts` checks that none is left out.
 */
export const GATE_PARTS: Record<'a' | 'b' | 'c' | 'd', number[]> = { a: [3, 14, 6], b: [13, 11], c: [2, 10, 12, 8], d: [1, 5, 0, 15, 7, 4, 9] };
