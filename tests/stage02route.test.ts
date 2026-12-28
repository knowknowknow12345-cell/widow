import { describe, expect, it } from 'vitest';
import { InputState, type Action } from '../src/core/Actions';
import type { PartId } from '../src/config/AtParts';
import { GameWorld } from '../src/core/GameWorld';
import { buildCheonhangStage } from '../src/stages/CheonhangStage';
import { newGameUnlocks } from '../src/story/Abilities';
import { Bot, type Play } from './bot02';
import { GATE_PARTS, GATES } from './gates';

/** A world of the stage with the abilities of the story so far (the wire only from its checkpoint on). */
function stage02(from: string | null, enemies: boolean): GameWorld {
  const w = new GameWorld(undefined, buildCheonhangStage());
  w.abilities = newGameUnlocks();
  if (!enemies) { w.enemyMgr.list.length = 0; w.flags.aiStop = true; }
  if (from) {
    for (const c of w.gimmicks.checkpoints) { w.gimmicks.useCheckpoint(c.id); if (c.id === from) break; }
    if (w.gimmicks.activated.has('wire')) w.abilities.wire = w.abilities.ceilingHang = true;
    w.enemyMgr.dropPassed(w.gimmicks.activated);
    w.respawn();
  }
  return w;
}

interface Trip { reached: string[]; deaths: number; ticks: number; events: string[]; x: number; row: number; error: string | null; /** Ticks she overlapped solid ground (must stay 0). */ stuck: string[] }

/** Lets the bot play from where the world is until it has passed `to` (or gives up). Only keys go in. */
function play(w: GameWorld, to: string, o: { deaths: number; seconds: number }): Trip {
  const bot = new Bot(w);
  bot.fights = w.enemies.length > 0;
  const trip: Trip = { reached: [], deaths: 0, ticks: 0, events: [], x: 0, row: 0, error: null, stuck: [] };
  let prev: Action[] = [], cp = w.gimmicks.current, gen = bot.leg(cp);
  const send = (keys: Action[]): void => {
    const u = [...new Set(keys)];
    w.update(InputState.of({ held: u, pressed: u.filter((k) => !prev.includes(k)), released: prev.filter((k) => !u.includes(k)) }));
    prev = u;
    trip.ticks++;
    for (const e of w.events) if (e.type === 'record' || e.type === 'lever') trip.events.push(e.id);
    if (!w.player.dead && w.collision.overlapsSolid(w.player.box)) trip.stuck.push(`${bot.x.toFixed(1)}, ${bot.row.toFixed(1)} ${w.player.move}`);
  };
  while (trip.ticks < o.seconds * 60 && w.gimmicks.current !== to) {
    if (w.player.dead) {
      if (++trip.deaths > o.deaths) break;
      while (w.player.dead) send([]);
      if (bot.fights) { w.resetEnemies(); w.enemyMgr.dropPassed(w.gimmicks.activated); }
      gen = bot.leg(w.gimmicks.current);
      continue;
    }
    if (w.gimmicks.current !== cp) {
      cp = w.gimmicks.current;
      trip.reached.push(cp!);
      if (cp === 'wire') w.abilities.wire = w.abilities.ceilingHang = true; // what the story event does
      gen = bot.leg(cp);
    }
    try {
      const r = gen.next();
      if (r.done) { trip.error = 'the leg ended without a checkpoint'; break; }
      send(r.value);
    } catch (e) { trip.error = (e as Error).message; break; }
  }
  if (w.gimmicks.current === to) trip.reached.push(to);
  trip.x = bot.x; trip.row = bot.row;
  return trip;
}

/** One optional way of the bot, from a spot near its entrance. */
function detour(x: number, row: number, way: (b: Bot) => Play): { w: GameWorld; events: string[]; x: number; row: number } {
  const w = stage02('wire', false);
  w.checkpoint = { x: x * 16, y: row * 16 };
  w.respawn();
  const bot = new Bot(w), events: string[] = [];
  bot.fights = false;
  let prev: Action[] = [], n = 0;
  for (const keys of way(bot)) {
    const u = [...new Set(keys)];
    w.update(InputState.of({ held: u, pressed: u.filter((k) => !prev.includes(k)), released: prev.filter((k) => !u.includes(k)) }));
    prev = u;
    for (const e of w.events) if (e.type === 'record' || e.type === 'lever' || e.type === 'pickup') events.push(e.id);
    if (w.player.dead || ++n > 3600) break;
  }
  return { w, events, x: bot.x, row: bot.row };
}

const ORDER = buildCheonhangStage().gimmicks!.flatMap((g) => (g.kind === 'checkpoint' ? [g.id] : []));

describe('STAGE 02 route: played with keys only', () => {
  it('from the gate to the door of the boss in one go, without dying (no soldiers)', () => {
    const t = play(stage02(null, false), 'bossGate', { deaths: 0, seconds: 400 });
    expect(t.error).toBeNull();
    expect(t.deaths).toBe(0);
    expect(t.reached).toEqual(ORDER);
    expect(t.events).toEqual(expect.arrayContaining(['levYard', 'levSluice', 'levDrain', 'levHold']));
    expect(t.stuck).toEqual([]);               // never inside the ground or a moving container
  });

  it('the same with every part that changes how she moves put on (AT 파츠 명세 46)', () => {
    const w = stage02(null, false);
    w.parts = new Set<PartId>(['refresh', 'release', 'reverse', 'gill', 'repeater', 'ricochet', 'deflector']);
    const t = play(w, 'bossGate', { deaths: 0, seconds: 400 });
    expect([t.error, t.deaths, t.stuck]).toEqual([null, 0, []]);
    expect(t.reached).toEqual(ORDER);
  });
  it('and with none of them', () => {
    const w = stage02(null, false);
    w.parts = new Set<PartId>();
    const t = play(w, 'bossGate', { deaths: 0, seconds: 400 });
    expect([t.error, t.deaths, t.stuck]).toEqual([null, 0, []]);
    expect(t.reached).toEqual(ORDER);
  });

  it('and with every soldier fighting back (deaths restart at the last checkpoint)', () => {
    const t = play(stage02(null, true), 'bossGate', { deaths: 12, seconds: 700 });
    expect(t.error).toBeNull();
    expect(t.reached).toEqual(ORDER);
    expect(t.deaths).toBeLessThanOrEqual(8);
  }, 60_000);

  it('the first three areas need no wire, the fourth ends where it is found', () => {
    const w = stage02(null, false);
    const t = play(w, 'wire', { deaths: 0, seconds: 120 });
    expect(t.error).toBeNull();
    expect(t.reached).toEqual(['gate', 'yard', 'unload', 'wire']);
    expect(w.abilities.wire).toBe(false);
  });
});

describe('STAGE 02 optional ways', () => {
  it('hidden container in the yard: record and recovery, and back', () => {
    const d = detour(201, 96, (b) => b.sideYard());
    expect(d.events.sort()).toEqual(['hpYard', 'recYard']);
    expect(d.x).toBeGreaterThan(200);
  });
  it('the upper way over the high stack comes out at the last stack', () => {
    const d = detour(196, 72, (b) => b.upperYard());
    expect(d.events).toContain('hpStack');
    expect(d.x).toBeGreaterThan(254);
    expect(d.w.player.dead).toBe(false);
  });
  it('sunken container: in and out on one breath', () => {
    const d = detour(1046, 108, (b) => b.sidePool());
    expect(d.events).toEqual(['recPool']);
    expect(d.w.player.air).toBeGreaterThan(40);
  });
  it('emergency door: a dry way back from the hub to the first pool', () => {
    const d = detour(1106, 100, (b) => b.sideShort());
    expect(d.events).toEqual(['levShort']);
    expect(d.x).toBeLessThan(1076);
  });
  it('the pocket of air behind the side current is reached on the wire', () => {
    const d = detour(1112, 130, (b) => b.sidePocket());
    expect(d.events.sort()).toEqual(['hpSide', 'recSide']);
    expect(d.w.player.dead).toBe(false);
  });
});

describe('STAGE 02 wire gates are all searched', () => {
  it('covers every gate of the stage', () => {
    expect(GATES.length).toBe(16);
    expect(new Set(GATES.map((g) => g.id)).size).toBe(16);
    expect(Object.values(GATE_PARTS).flat().sort((a, b) => a - b)).toEqual(GATES.map((_, i) => i)); // every one of them is searched
  });
});
