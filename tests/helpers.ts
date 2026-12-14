import { InputState, type Action } from '../src/core/Actions';
import { GameWorld } from '../src/core/GameWorld';
import type { Solid } from '../src/physics/Collision';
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
    enemies, interactables: [], markers: [], bossArena: { x0: 99999, x1: 99999 },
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
export function run(w: GameWorld, n: number, held: Action[] = [], pressFirst: Action[] = [], mouse?: { x: number; y: number }): void {
  for (let i = 0; i < n; i++) {
    w.update(InputState.of({ held, pressed: i === 0 ? pressFirst : [], mouse }));
  }
}

/** Mouse (internal screen px) that points at a world position for the current camera. */
export function mouseAt(w: GameWorld, x: number, y: number): { x: number; y: number } {
  return { x: x - w.camera.x, y: y - w.camera.y };
}
