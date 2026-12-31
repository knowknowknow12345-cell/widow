/**
 * Environment gimmicks as data (STAGE 01 명세 16). Nothing here is specific to 승사전자: any stage can
 * list gimmicks in `StageData.gimmicks` and `GimmickSystem` runs them. Positions and sizes are in px
 * (stage builders convert from tiles). Timings are in seconds at the fixed 60 Hz step.
 *
 * Extension (명세 16 확장성): a new kind = a new union member here + a case in GimmickSystem
 * (update / reset) + a draw function in GimmickRenderer. The kinds STAGE 02 added (spikes, falling
 * containers, moving blocks, levers, water) live in their own modules (Spikes, MovingSolids, Levers,
 * Water) that GimmickSystem runs; none of them knows which stage it is in.
 */
import type { AtItemId } from '../config/AtParts';
import type { AttrId } from '../config/AtAbilities';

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
export interface ConveyorSpec extends Base { kind: 'conveyor'; x: number; y: number; w: number; speed: number; /** Its speed is the scrap run's (`ScrapRun`), a share of her running speed. */ run?: boolean }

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
  /** Part of the disposal line: it works only while the scrap run does. */
  run?: boolean;
}

/** Molten metal (STAGE 03 명세 11): touching it kills at once, whatever she wears. `rect` = what is drawn, its top the crest of the surface. */
export interface LavaSpec extends Base { kind: 'lava'; rect: Rect }
/** How far below the drawn crest it kills (px). */
export const LAVA_INSET = 4;

/** Saw blade: kills on contact. It may run back and forth on a rail to `to` at `speed` px/s (`offset` 0..2 into the round trip). */
export interface SawSpec extends Base { kind: 'saw'; x: number; y: number; r: number; to?: { x: number; y: number }; speed?: number; offset?: number }
/** The tips of the teeth do not count (px). */
export const SAW_INSET = 4;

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
  /** A steam vent (STAGE 03): the same rules, hot steam instead of current. */
  look?: 'steam';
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
  /** Renderer look (default: the sliding facility door). */
  look?: 'shutter' | 'sluice' | 'bulkhead';
  /** Opens by itself once every enemy of this post (`EnemySpawn.post`) is down. */
  guard?: string;
}

/** Which way the points of a spike row face (away from the surface it is bolted to). */
export type SpikeDir = 'up' | 'down' | 'left' | 'right';

/**
 * Instant-death spikes (STAGE 02 명세 18): any contact of the body collider kills, whatever the HP, the
 * hurt invulnerability, the dash or the wire. `rect` is the drawn metal; the lethal box is that rect
 * less `SPIKE_INSET` at the tips and the row ends, so nothing outside the picture ever kills. The body
 * path of the tick is swept (Spikes.ts), so no speed can jump a row. Under water they are the same.
 */
export interface SpikesSpec extends Base { kind: 'spikes'; rect: Rect; dir: SpikeDir }
export const SPIKE_INSET = { tip: 3, end: 3 } as const;

/**
 * Container dropped by a crane (STAGE 02 명세 19). hang → warn (red landing area, alarm, `warn` s) →
 * fall → rest on the ground → lift back up → hang. A full moving solid: it can be stood on, clung to and
 * wired to; only being caught under it while it falls (or pinned against terrain while it moves) kills.
 * With `cycle` it repeats, exactly every `period` s (a function of time: a restart is predictable).
 * Without, it drops once, from `trigger` or a lever, and stays where it landed (a new way through).
 */
export interface FallingContainerSpec extends Base {
  kind: 'fallingContainer';
  x: number; w: number; h: number;
  /** Its bottom edge while it hangs and when it has landed (y). */
  top: number;
  bottom: number;
  /** Warning before the fall (s): 0.8–1.2 (tested). */
  warn: number;
  cycle?: { period: number; rest: number; lift: number; offset?: number };
  /** Drop-once kind: the player entering this area sets it off. */
  trigger?: Rect;
  /** Paint (renderer). */
  paint?: string;
  /** Crane rail the cable hangs from (y, renderer). */
  rail?: number;
}
/** Acceleration and top speed of a falling container (px/s², px/s). */
export const CONTAINER_FALL = { gravity: 2200, max: 900 } as const;

/**
 * Solid block that travels between stops (a container on a crane, a lift): stand on it, cling to it, hang
 * under it, wire to it; whoever is attached moves along. `path` = its top-left corner at each stop
 * (ping-pong; `loop` = back to the first after the last). `offset` s into the route at the start.
 */
export interface MovingBlockSpec extends Base {
  kind: 'movingBlock';
  w: number; h: number;
  path: { x: number; y: number }[];
  loop?: boolean;
  speed: number;
  wait: number;
  offset?: number;
  paint?: string;
  look?: 'container' | 'lift' | 'steel';
  rail?: number;
  noThread?: boolean;
}

/**
 * Control device worked by an attack (sword, needle, spin): no new key (STAGE 02 명세 33). Works once:
 * opens doors, drops containers, drains water. Stays thrown after a death; the save keeps it.
 */
export interface LeverSpec extends Base {
  kind: 'lever';
  /** Centre of the device (px). */
  x: number; y: number;
  label: string;
  look?: 'lever' | 'valve';
  opens?: string[];
  drops?: string[];
  drains?: string[];
}
/** Half size of a lever's hit area (px). */
export const LEVER_REACH = 18;
/** Height of its centre above the floor (px) when it stands on one: within the sword's swing and the needles' flight (64 px). */
export const LEVER_HEIGHT = 52;

/**
 * Body of water (STAGE 02 명세 27): everything inside `rects` below the surface `level` (y). A lever can
 * drain it: the surface sinks to `drainTo` at `drainSpeed` px/s.
 */
export interface WaterSpec extends Base { kind: 'water'; rects: Rect[]; level: number; drainTo?: number; drainSpeed?: number }

/** Air left under a ceiling inside a body of water: breathing space (its bottom edge is a small surface). */
export interface AirPocketSpec extends Base { kind: 'airPocket'; rect: Rect }

/** Current: carries a swimmer at (vx, vy) px/s. Clinging to a surface or riding the wire resists it. */
export interface CurrentSpec extends Base { kind: 'current'; rect: Rect; vx: number; vy: number }

/** Checkpoint beacon: touching it moves the respawn point here (and the save, via the story layer). */
export interface CheckpointSpec extends Base {
  kind: 'checkpoint'; x: number; y: number; label: string;
  /** How high above its foot (px) passing by still counts (default 90): open places she may leap through. */
  tall?: number;
  /** Cannot be touched until the story unlocks it (GimmickSystem.unlockCheckpoint). */
  locked?: boolean;
}

/** Health pickup: heals `amount` once (comes back after a death; a death refills HP anyway). */
export interface RecoveryPickupSpec extends Base { kind: 'recoveryPickup'; x: number; y: number; amount: number }

/**
 * Optional record lying in a side room (STAGE 02 명세 32): touching it raises a `record` event once; the
 * story layer shows its text and keeps it in the save. Feet position, like a pickup.
 */
/** `ask`: it lies there until she looks into it (↑, standing at it: `recordNear`, `readRecord`), as often as she likes. */
export interface RecordSpec extends Base { kind: 'record'; x: number; y: number; ask?: boolean }

/**
 * AT part or core lying hidden in the stage (AT 파츠 명세 15, 16): touching it raises an `atItem` event once;
 * the story layer saves it and shows the card. Feet position; it floats above it.
 */
export interface AtItemSpec extends Base { kind: 'atItem'; item: AtItemId; x: number; y: number }
/** Height of its centre above the floor and half size of its touch area (px). */
export const AT_ITEM = { lift: 30, reach: 15 } as const;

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

/**
 * Room of a humanoid boss (STAGE 02 보스전): what belongs to the fight and changes with its phases. `rect` is
 * the free inside. The gate behind her becomes a wall (`seal`: as far as it reaches into the room), which can
 * be held on to and wired to like any other.
 */
export interface BossRoomSpec extends Base {
  kind: 'bossRoom';
  rect: Rect;
  /** Where the camera looks while she is in it. */
  view: { x: number; y: number };
  door: string;
  /** Door in the far wall: opens once he is dead. */
  exit: string;
  /** The far wall of the fight, flush in front of that door; gone once he is dead. */
  far: Rect;
  seal: Rect;
  /** Steel platforms (one-way), broken in the change of phase. */
  platforms: { x: number; y: number; w: number }[];
  /** Small containers lying about: middle of the base, size. */
  crates: { x: number; w: number; h: number }[];
  /** Depth of the spikes that come out of floor and ceiling. */
  spike: number;
}

/** Room of FURNACE (STAGE 03 최종보스 명세 11): `rect` is the free inside, one screen; `seal` the gate as a wall of the fight. */
export interface FurnaceRoomSpec extends Base {
  kind: 'furnaceRoom';
  rect: Rect;
  view: { x: number; y: number };
  door: string;
  seal: Rect;
}

/** Something lying on the disposal line: goes with the belt, can be stood on, is chewed up at its end. `y` = its foot. */
export interface ScrapCrateSpec { x: number; y: number; w: number; h: number; look?: 'crate' | 'wreck' | 'drum' }

/**
 * SCRAP CRUSHER (STAGE 03 명세 10): the driven stretch between two bulkheads. `legs`: up to which x, the belt as a
 * share of her running speed, the scroll in px/s. `view` = top edge of the screen. The conveyors and compressors
 * of it carry `run: true`.
 */
export interface ScrapRunSpec extends Base {
  kind: 'scrapRun';
  /** Where the distance counts from, and where she sets it off. */
  start: number;
  trigger: Rect;
  view: number;
  door: string;
  legs: { to: number; belt: number; scroll: number }[];
  crates: ScrapCrateSpec[];
  /** The last bulkhead: the opening it shuts, how near she is when it starts to come down and how long it takes. */
  exit: Rect & { closeFrom: number; closeTime: number };
}

/**
 * Something that answers to an absorbed AT ability (AttrObjects). `rect`: what stands there now and is touched; it
 * blocks the way (except a rolled ladder, a rope and a device). Afterwards: gone, or as `to` says.
 */
export interface AttrObjectSpec extends Base {
  kind: 'attrObject';
  attribute: AttrId;
  look: 'weakCeiling' | 'ladder' | 'ice' | 'compound' | 'waste' | 'rope' | 'atMatter' | 'heatDevice';
  rect: Rect;
  /** Ladder: the length she can climb once it is down. Rope: where its load `from` comes to rest. */
  to?: Rect;
  from?: Rect;
  /** Doors it opens. */
  opens?: string[];
  /** Gravity: she has to stand in here as well (default: on the same screen is enough). */
  within?: Rect;
  /** Whole again after a death, never saved (test map). */
  again?: boolean;
}

export type Side = 'up' | 'down' | 'left' | 'right';

/** Living wall (STAGE 04 명세 8): `rect` at rest, grows by `size` towards `dir`, shrinks again. Always a wall; hurts while it is grown. */
export interface TissueSpec extends Base {
  kind: 'tissue';
  rect: Rect;
  dir: Side;
  size: number;
  cycle: { rest: number; warn: number; grow: number; hold: number; shrink: number; offset?: number };
  damage: number;
}
/** Tentacle on a surface (명세 9). `dir`: away from the surface. */
export interface TentacleSpec extends Base {
  kind: 'tentacle';
  x: number;
  y: number;
  dir: Side;
  /** How far it feels her and how far it strikes. */
  reach: number;
  windup: number;
  rest: number;
  damage: number;
  /** Curled up and harmless until this sensor membrane is disturbed. */
  sensor?: string;
  /** Curled up until this ambush has come to that wave. */
  ambush?: { id: string; wave: number };
}
/** Sheer sensing membrane (명세 10): walking through is safe; a blade or needles near it wake the tentacles named after it. */
export interface SensorSpec extends Base { kind: 'sensor'; rect: Rect; delay: number; /** Seconds the tentacles stay awake. */ awake: number }
/** Gland that spits a corrosive drop (명세 11); where the drop lands the surface is corrosive for a while. */
export interface GlandSpec extends Base {
  kind: 'gland';
  x: number;
  y: number;
  dir: Side;
  /** Direction (deg, 0 = right, 90 = down) and speed of the drop. */
  aim: number;
  speed: number;
  gravity?: number;
  every: number;
  offset?: number;
  damage: number;
  ambush?: { id: string; wave: number };
}
/** Platform of living tissue (명세 12): stood on, it stirs for `stay` s, is gone for `gone` s and comes back. */
export interface PulseSpec extends Base { kind: 'pulse'; x: number; y: number; w: number; stay: number; gone: number }
/** Knot that keeps a membrane shut (명세 13). `dir`: away from the surface it sits on. */
export interface BioCoreSpec extends Base { kind: 'bioCore'; x: number; y: number; dir: Side }
/**
 * Thick living membrane across a way. Shut until all `cores` are destroyed / the item `item` is hers;
 * `initial: 'open'`: stands open and is shut and opened by an ambush.
 */
export interface BioGateSpec extends Base { kind: 'bioGate'; rect: Rect; cores?: string[]; item?: string; initial?: 'open' }
/** Iron door of a cell: warns, opens, and what is in it (`EnemySpawn.cell`) comes out. Without `trigger` only an ambush opens it. */
export interface CellSpec extends Base { kind: 'cell'; rect: Rect; trigger?: Rect; delay?: number; /** Which subject the plate names. */ label?: string }
/** A fight between shut membranes: wave after wave of cells; afterwards the gates stand open for good. */
export interface AmbushSpec extends Base { kind: 'ambush'; trigger: Rect; gates: string[]; waves: string[][]; label: string }

export type BioSpec = TissueSpec | TentacleSpec | SensorSpec | GlandSpec | PulseSpec | BioCoreSpec | BioGateSpec | CellSpec | AmbushSpec;

export type GimmickSpec =
  | BioSpec
  | ConveyorSpec | MovingPlatformSpec | CrusherSpec | ElectricFloorSpec | ElectricEmitterSpec
  | HazardZoneSpec | AutomaticDoorSpec | CheckpointSpec | RecoveryPickupSpec | CombatZoneSpec
  | SpikesSpec | FallingContainerSpec | MovingBlockSpec | LeverSpec | WaterSpec | AirPocketSpec | CurrentSpec | RecordSpec | AtItemSpec | BossRoomSpec | FurnaceRoomSpec | LavaSpec | SawSpec | ScrapRunSpec | AttrObjectSpec;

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
