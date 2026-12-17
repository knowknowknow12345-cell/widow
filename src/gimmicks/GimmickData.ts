/**
 * Environment gimmicks as data (STAGE 01 명세 16). Nothing here is specific to 승사전자: any stage can
 * list gimmicks in `StageData.gimmicks` and `GimmickSystem` runs them. Positions and sizes are in px
 * (stage builders convert from tiles). Timings are in seconds at the fixed 60 Hz step.
 *
 * Extension (명세 16 확장성): a new kind = a new union member here + a case in GimmickSystem
 * (update / reset) + a draw function in GimmickRenderer. Planned later kinds (instant-death spikes,
 * crossing lasers, wire-only terrain, crumbling platforms, forced scroll, chasers, compound crushers)
 * are not placed in STAGE 01.
 */
export interface Rect { x: number; y: number; w: number; h: number }

/**
 * Repeating off → warn → on cycle (electric floor, emitter). `offset` shifts the phase so neighbours
 * can alternate. The cycle restarts from `offset` on every respawn (predictable state, 명세 21).
 */
export interface Cycle { off: number; warn: number; on: number; offset?: number }

interface Base {
  id: string;
}

/** Belt on top of a solid: a player (or enemy) standing on it is carried at `speed` px/s (+ right). */
export interface ConveyorSpec extends Base { kind: 'conveyor'; x: number; y: number; w: number; speed: number }

/**
 * One-way platform that loops along `path` (ping-pong), waiting `wait` s at each end. Whoever stands on
 * it moves with it; jumping off detaches at once (no momentum is added). One-way, so it never pushes
 * the player sideways or crushes her against a ceiling: she just drops through if blocked.
 */
export interface MovingPlatformSpec extends Base {
  kind: 'movingPlatform';
  w: number;
  path: { x: number; y: number }[];
  speed: number;
  wait: number;
}

/**
 * Industrial press. Cycle (명세 12 B): idle (up) → warn (lamp blinks) → down (falls) → hold (short
 * stop on the floor) → up (rises) → idle. A moving collision solid (2차 플레이 피드백): the head and
 * its column (from `columnTop`, the press beam, down to the head) block like a wall, so it cannot be
 * jumped over and touching it never hurts. Only being caught under the falling head kills (crushed);
 * a body caught only at the very edge is pushed out sideways instead.
 */
export interface CrusherSpec extends Base {
  kind: 'crusher';
  x: number;
  w: number;
  /** Head bottom when raised (y) and when down (y, usually the floor). */
  top: number;
  bottom: number;
  /** Head height (px). */
  h: number;
  idle: number; warn: number; down: number; hold: number; up: number;
  offset?: number;
  /** Top of the solid column (the beam the press hangs from). Default: the head top (head only). */
  columnTop?: number;
}

/** Floor strip that is electrified on its cycle: standing on it while `on` hurts (jump / air dash over it). */
export interface ElectricFloorSpec extends Base { kind: 'electricFloor'; x: number; y: number; w: number; cycle: Cycle; damage: number }

/**
 * Wall / ceiling device that discharges along a fixed beam on its cycle. The beam rect is exactly the
 * damage rect and exactly what is drawn (명세 14 B: 판정과 이펙트 범위 일치).
 */
export interface ElectricEmitterSpec extends Base {
  kind: 'electricEmitter';
  /** Device position (px) and the direction the beam goes. */
  x: number; y: number;
  dir: 'down' | 'up' | 'left' | 'right';
  length: number;
  width: number;
  cycle: Cycle;
  damage: number;
}

/** Plain damaging area; `lethal` = a fall pit (kills at once, the death plays out, checkpoint restart). */
export interface HazardZoneSpec extends Base { kind: 'hazardZone'; rect: Rect; damage: number; lethal?: boolean }

/**
 * Automatic door: a dynamic solid. `sensor` doors open by themselves when the player comes within
 * `sensor` px and stay open. Combat-zone doors are driven by their zone.
 */
export interface AutomaticDoorSpec extends Base {
  kind: 'automaticDoor';
  rect: Rect;
  initial: 'open' | 'closed';
  sensor?: number;
}

/** Checkpoint beacon: touching it moves the respawn point here (and the save, via the story layer). */
export interface CheckpointSpec extends Base {
  kind: 'checkpoint'; x: number; y: number; label: string;
  /** Cannot be touched until the story unlocks it (GimmickSystem.unlockCheckpoint). */
  locked?: boolean;
}

/** Health pickup: heals `amount` once (comes back after a death; a death refills HP anyway). */
export interface RecoveryPickupSpec extends Base { kind: 'recoveryPickup'; x: number; y: number; amount: number }

/**
 * Combat lock (명세 20): entering `trigger` closes `doors`, wakes the enemies of `group` (stage enemies
 * with that `group`), and opens the doors when all of them are down. Used sparingly; ordinary stretches
 * can be run past.
 */
export interface CombatZoneSpec extends Base { kind: 'combatZone'; trigger: Rect; doors: string[]; group: string; label?: string }

/**
 * Ceiling-hatch entrance of combat-zone enemies (STAGE 01 피드백 1). Per enemy: red landing marker →
 * the hatch above it opens (mechanical sound) → the enemy falls with gravity → lands (dust, sound),
 * the marker goes, the hatch closes → `ready` later it fights. Enemies of one wave are staggered; a
 * wave (`EnemySpawn.wave`) starts when every enemy of the previous one is down.
 */
export const ZONE_DROP = {
  /** Lock → first marker (the doors close first). */
  first: 0.35,
  /** Between two markers of the same wave. */
  stagger: 0.3,
  /** Marker → hatch starts opening. */
  openAt: 0.12,
  /** Marker → the enemy is let go (hatch fully open). Landing follows ≈0.35–0.45 s later. */
  releaseAt: 0.3,
  /** Landing → the enemy may act. */
  ready: 0.2,
  /** Hatch bottom above the landing floor (px): high enough to read as ceiling equipment, low enough to
   * stay on screen. Clamped below the real ceiling. Drawn only (no collision). */
  height: 196,
  /** Hatch opening / closing speed (fraction per second). */
  hatchSpeed: 7,
  /** Never fall longer than this (s): a stuck drop is landed where it is. */
  maxFall: 2,
} as const;

export type GimmickSpec =
  | ConveyorSpec | MovingPlatformSpec | CrusherSpec | ElectricFloorSpec | ElectricEmitterSpec
  | HazardZoneSpec | AutomaticDoorSpec | CheckpointSpec | RecoveryPickupSpec | CombatZoneSpec;

export type GimmickKind = GimmickSpec['kind'];

/** Phase of a Cycle at time t (s). */
export function cyclePhase(c: Cycle, t: number): { phase: 'off' | 'warn' | 'on'; k: number } {
  const total = c.off + c.warn + c.on;
  let u = (t + (c.offset ?? 0)) % total;
  if (u < 0) u += total;
  if (u < c.off) return { phase: 'off', k: u / c.off };
  u -= c.off;
  if (u < c.warn) return { phase: 'warn', k: u / c.warn };
  u -= c.warn;
  return { phase: 'on', k: u / c.on };
}

/** Electric emitter beam rect (device at x,y; the beam starts at the device). */
export function emitterBeam(s: ElectricEmitterSpec): Rect {
  const hw = s.width / 2;
  switch (s.dir) {
    case 'down': return { x: s.x - hw, y: s.y, w: s.width, h: s.length };
    case 'up': return { x: s.x - hw, y: s.y - s.length, w: s.width, h: s.length };
    case 'left': return { x: s.x - s.length, y: s.y - hw, w: s.length, h: s.width };
    case 'right': return { x: s.x, y: s.y - hw, w: s.length, h: s.width };
  }
}
