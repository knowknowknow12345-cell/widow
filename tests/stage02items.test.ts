import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { PartId } from '../src/config/AtParts';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { newGameUnlocks } from '../src/story/Abilities';
import { Bot } from './bot02';

/** The bot fetches one item and comes back out: keys only, abilities of STAGE 02, `parts` equipped. */
function fetch(item: string, x: number, row: number, parts: PartId[] = [], enemies = false) {
  const w = new GameWorld(undefined, buildCheonhangStage());
  w.abilities = { ...newGameUnlocks(), wire: true, ceilingHang: true };
  w.parts = new Set(parts);
  if (!enemies) for (let i = w.enemyMgr.list.length - 1; i >= 0; i--) if (w.enemyMgr.list[i].spawn.post === undefined) w.enemyMgr.list.splice(i, 1);
  w.checkpoint = { x: x * 16, y: row * 16 };
  w.respawn();
  const bot = new Bot(w), log: string[] = [], got: string[] = [];
  bot.fights = enemies || item === 'repeater';
  let prev: Action[] = [], n = 0, error: string | null = null, air = 100;
  try {
    for (const keys of bot.hidden(item)) {
      const u = [...new Set(keys)];
      w.update(InputState.of({ held: u, pressed: u.filter((k) => !prev.includes(k)), released: prev.filter((k) => !u.includes(k)) }));
      prev = u;
      air = Math.min(air, w.player.air);
      for (const e of w.events) if (e.type === 'atItem') got.push(e.id);
      if (n % 10 === 0) log.push(`${bot.x.toFixed(1)},${bot.row.toFixed(1)} ${w.player.move} ${w.thread.phase}`);
      if (w.player.dead) { error = 'died'; break; }
      if (++n > 7200) { error = 'too long'; break; }
    }
  } catch (e) { error = (e as Error).message; }
  if (process.env.TRIP) console.log(`${item} ${n} ${error} ${got}`, 'air', air.toFixed(0), '\n' + log.join('\n'));
  return { w, got, error, x: bot.x, row: bot.row, air, ticks: n };
}

/** Where each trip starts and where it has to end (tiles). */
const TRIPS: [string, number, number, (x: number, row: number) => boolean][] = [
  ['deflector', 278, 96, (_x, row) => row <= 96.1],
  ['steel_grip', 492, 37, (x, row) => x < 500 && row <= 37.1],
  ['refresh', 892, 44, (_x, row) => row <= 44.1],
  ['release', 993, 44, (_x, row) => row <= 44.1],
  ['gill', 1113, 112, (_x, row) => row < 115],
  ['ricochet', 1402, 124, (_x, row) => row <= 124.1],
  ['repeater', 1456, 88, (x, row) => x < 1549 && row <= 78.1],
  ['core_cheonhang', 1464, 131, (x, row) => x < 1467 && row < 132],
];

describe('STAGE 02: every AT item can be had and carried out with the abilities of the stage, no part equipped (AT 파츠 명세 32)', () => {
  for (const [item, x, row, out] of TRIPS) {
    it(item, () => {
      const t = fetch(item, x, row);
      expect(t.error).toBeNull();
      expect(t.got).toEqual([item]);
      expect(out(t.x, t.row), `ended at ${t.x.toFixed(1)}, ${t.row.toFixed(1)}`).toBe(true);
      expect(t.air, 'breath left').toBeGreaterThan(0);
    });
  }
});
