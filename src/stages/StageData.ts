import type { Solid } from '../physics/Collision';
import type { GimmickSpec } from '../gimmicks/GimmickData';
import type { CheonhangPropKind } from './CheonhangStage';
import type { FoundryPropKind } from './FoundryStage';
import type { BiolabPropKind } from './BiolabStage';
import type { SeungsaPropKind } from './SeungsaStage';

export type EnemyKind =
  | 'dummy' | 'infiniteDummy' | 'flameDummy' | 'trainingDummy' | 'trainingDummyHigh' | 'trainingDummyFar' | 'melee' | 'ranged' | 'flyer' | 'elite' | 'patrol' | 'boss'
  // 4th raid (lab facility): the doctor of the opening and the facility guards
  | 'doctor' | 'guard' | 'guardRanged' | 'guardElite'
  // STAGE 01 (승사전자): fixed defence turret, the AT-powered defence system (boss), the executive (story)
  | 'turret' | 'atBoss' | 'chief' | 'victorCross' | 'furnace'
  // STAGE 03: AT-armed machines (enemies/AtRobots)
  | 'atFlyer' | 'atShield' | 'atCrusher' | 'atTurret'
  // STAGE 02 (천항그룹): harbour soldiers (enemies/PortAI)
  // STAGE 04: failed subjects (enemies/Failures)
  | 'bioWalker' | 'bioCrawler' | 'bioShell' | 'bioSpitter' | 'bioLurker'
  | 'portMelee' | 'portRifle' | 'portShotgun' | 'portBomber';

export interface EnemySpawn {
  kind: EnemyKind;
  /** feet position in px */
  x: number;
  y: number;
  patrol?: [number, number];
  facing?: 1 | -1;
  /** Combat-zone group (STAGE 01): waits out of the world until its zone locks. */
  group?: string;
  /** Shut up in this cell until its door opens (gimmicks/Bio). */
  cell?: string;
  /** Combat-zone wave (0 first): the next wave drops in once every enemy of this one is down. */
  wave?: number;
  /**
   * Multiplier on every hit this enemy deals (attacks, shots, contact). Per spawn, so a stage can make
   * the same enemy kind hit harder without touching the tutorial (STAGE 01 피드백 1: ×2).
   */
  damageMul?: number;
  /** Fixed contact damage for this spawn (replaces `contactDamage × damageMul`; STAGE 01 2차 피드백). */
  contactDamage?: number;
  /** Fixed damage of this spawn's bullets (replaces `shot damage × damageMul`; STAGE 01 2차 피드백). */
  shotDamage?: number;
  /** A turret bolted to a ceiling or a wall (`left` = the wall on its left): (x, y) is where it is bolted. */
  mount?: 'ceiling' | 'left' | 'right';
  /** Never leaves its post (a soldier on a small platform). */
  hold?: boolean;
  /** Look only (STAGE 02): 'diver' = the harbour soldier in diving gear (flooded rooms). */
  variant?: 'diver';
  /**
   * Does not come back once this checkpoint was touched (STAGE 02 명세 42·43): a soldier whose line of
   * fire covers the respawn point, or one she would have to fight again right behind it.
   */
  until?: string;
  /** Soldiers of one post: a door with this `guard` opens when all of them are down. */
  post?: string;
}

export interface Zone {
  id: string;
  name: string;
  x0: number;
  x1: number;
  /** respawn point (feet) */
  spawn: { x: number; y: number };
  /** Entering does not move the respawn point (STAGE 01: checkpoint beacons do). */
  noCheckpoint?: boolean;
  /** Height range (px), for areas that lie above each other (STAGE 02: deck and hold). Default: any height. */
  y0?: number;
  y1?: number;
  /** Music and background noise of the area (Sfx ids; the stage's director plays them). Default: silence. */
  bgm?: string;
  ambience?: string;
}

/**
 * Camera framing (STAGE 02): while the player is in `rect` the camera eases to a fixed look-at point
 * instead of following her, on the axes that are given. For places she must see as a whole before she
 * moves (the far wall of a spiked passage, the ceiling of a shaft). `rect` must fit the screen.
 */
export interface CameraFrame { rect: { x: number; y: number; w: number; h: number }; x?: number; y?: number; /** Stands still exactly there (no dead zone): the place is as large as the screen. */ fixed?: boolean }

/** Inside of a building (renderer): its back wall is drawn over the outdoor background. */
export interface Room { x: number; y: number; w: number; h: number; theme: string }

export interface Interactable {
  id: number;
  kind: 'lure';
  x: number;
  y: number;
}

export interface Marker { x: number; y: number; text: string }

/** What hides a secret place until she is in it (STAGE 03): drawn over everything, gone while she is inside. `look` = the skin around it. */
/** `until`: hides what is behind it until this attribute object has given way (otherwise until she stands behind it). */
export interface Cover { x: number; y: number; w: number; h: number; look: string; until?: string }

/** Decorative prop drawn by the hideout renderer (no collision). x = centre, y = floor (px). */
export interface Prop {
  kind: 'bed' | 'sofa' | 'desk' | 'lamp' | 'board' | 'coatRack' | 'locker' | 'crates' | 'shelf' | 'door' | 'sign' | 'window' | 'pipe' | 'mat'
    // lab facility (LabRenderer)
    | 'labDesk' | 'monitors' | 'tank' | 'cabinet' | 'server' | 'alarm' | 'labLight' | 'console' | 'labDoor' | 'blastDoor'
    | 'research' | 'cables' | 'vent' | 'debris' | 'warning' | 'equipment' | 'emergencyLight' | 'stairs'
    // STAGE 01 (SeungsaRenderer)
    | SeungsaPropKind
    // STAGE 02 (CheonhangRenderer)
    | CheonhangPropKind
    // STAGE 03 (FoundryRenderer)
    | FoundryPropKind
    // STAGE 04 (BiolabRenderer)
    | BiolabPropKind;
  /** Optional width in px (stairs, debris). */
  w?: number;
  x: number;
  y: number;
  /** Optional label (signs). */
  text?: string;
}

/** A named spot for the story layer (tutorial goals, ending trigger). */
export interface StoryPoint { id: string; x: number; y: number }

export interface StageData {
  /** Stage id ('test' | 'hideout'); also picks the renderer theme. */
  id?: string;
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
  props?: Prop[];
  points?: StoryPoint[];
  /** Environment gimmicks (GimmickSystem). */
  gimmicks?: GimmickSpec[];
  frames?: CameraFrame[];
  rooms?: Room[];
  covers?: Cover[];
  /** Enemies who have not noticed her and are farther than this (px) stand still: no thinking, no physics. */
  sleepFar?: number;
  /** After a death everyone stands at their post again (STAGE 02), except who `EnemySpawn.until` lets go. */
  enemiesReturn?: boolean;
}
