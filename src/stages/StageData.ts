import type { Solid } from '../physics/Collision';

export type EnemyKind =
  | 'dummy' | 'infiniteDummy' | 'melee' | 'ranged' | 'flyer' | 'elite' | 'patrol' | 'boss';

export interface EnemySpawn {
  kind: EnemyKind;
  /** feet position in px */
  x: number;
  y: number;
  patrol?: [number, number];
  facing?: 1 | -1;
}

export interface Zone {
  id: string;
  name: string;
  x0: number;
  x1: number;
  /** respawn point (feet) */
  spawn: { x: number; y: number };
}

export interface Interactable {
  id: number;
  kind: 'lure';
  x: number;
  y: number;
}

export interface Marker { x: number; y: number; text: string }

export interface StageData {
  width: number;
  height: number;
  killY: number;
  tile: number;
  solids: Solid[];
  zones: Zone[];
  enemies: EnemySpawn[];
  interactables: Interactable[];
  markers: Marker[];
  bossArena: { x0: number; x1: number; floorY: number };
}
