import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { Solid } from '../src/physics/Collision';
import type { GimmickSpec } from '../src/gimmicks/GimmickData';
import type { EnemySpawn, StageData } from '../src/stages/StageData';

/** Minimal flat test stage with optional extra solids. */
export function flatStage(extra: Omit<Solid, 'id'>[] = [], enemies: EnemySpawn[] = []): StageData {
  const solids: Solid[] = [
    { id: 1, x: -1000, y: 400, w: 6000, h: 100 },
    ...extra.map((s, i) => ({ ...s, id: i + 2 })),
  ];
  return {
    width: 4000, height: 600, killY: 2000, tile: 16, solids,
    zones: [{ id: 'T', name: 'test', x0: -1000, x1: 5000, spawn: { x: 200, y: 400 } }],
    enemies, interactables: [], markers: [], bossArena: { x0: 99999, x1: 99999, floorY: 0 },
  };
}

export function makeWorld(extra: Omit<Solid, 'id'>[] = [], enemies: EnemySpawn[] = []): GameWorld {
  const w = new GameWorld(undefined, flatStage(extra, enemies));
  settle(w);
  return w;
}

export function settle(w: GameWorld, frames = 20): void {
  for (let i = 0; i < frames; i++) w.update(InputState.EMPTY);
}

/** Runs n frames holding actions; `pressFirst` actions are pressed on the first frame only. */
export function run(w: GameWorld, n: number, held: Action[] = [], pressFirst: Action[] = []): void {
  for (let i = 0; i < n; i++) {
    w.update(InputState.of({ held: [...held, ...(i === 0 ? pressFirst : [])], pressed: i === 0 ? pressFirst : [] }));
  }
}

/** One frame with explicit edges. */
export function step(w: GameWorld, held: Action[] = [], pressed: Action[] = [], released: Action[] = []): void {
  w.update(InputState.of({ held: [...held, ...pressed], pressed, released }));
}

/** Runs frames until `cond` or `max` frames; returns frames used (or -1). */
export function until(w: GameWorld, cond: () => boolean, max = 600, held: Action[] = []): number {
  for (let i = 0; i < max; i++) {
    if (cond()) return i;
    w.update(InputState.of({ held }));
  }
  return cond() ? max : -1;
}

/** Checks that the player box does not overlap any solid terrain. */
export function playerInsideTerrain(w: GameWorld): boolean {
  return w.collision.overlapsSolid(w.player.box);
}

/** Flat test world (floor y = 400, player x = 200) with environment gimmicks. */
export function gimmickWorld(gimmicks: GimmickSpec[], extra: Omit<Solid, 'id'>[] = [], enemies: EnemySpawn[] = [], settleFrames = 5): GameWorld {
  const w = new GameWorld(undefined, { ...flatStage(extra, enemies), gimmicks });
  settle(w, settleFrames);
  return w;
}
