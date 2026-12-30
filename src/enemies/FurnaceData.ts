/**
 * FURNACE in numbers (STAGE 03 최종보스 명세 13–18). Seconds and px. Her HP and her blows are measured against Victor
 * Cross (600, change at 300, 30–50 per blow) and Widow's own 100. Four patterns, no more.
 */
export const FURNACE = {
  /** Body contact is `EnemyDefs.furnace.contactDamage` (30). */
  damage: { charge: 40, hammer: 50, blade: 30, scrap: 30, lava: 30, spin: 40, shot: 25 },
  /** No body contact for this long after a blow of hers, while Widow spins on her wire, and nothing twice within `again`. */
  grace: 0.6, wireGrace: 0.55, again: 1.1,
  /** Standing between two patterns, before the very first one; her run to the place where a pattern begins. `[phase 1, phase 2]` */
  gap: [0.6, 0.45], firstGap: 0.9,
  run: 330,
  /** Where she stands when she fights from one end, from the wall. */
  end: 58,

  /** 폭발 돌진: still turning to her, then fixed; `room` = the shortest run-up. Lava out of the wall: see `LAVA`. */
  charge: {
    prepare: 0.5, lock: [0.42, 0.36], speed: [760, 820], room: 320, tip: 85,
    body: { back: 26, low: 90 }, shots: [9, 12], stuck: [0.85, 0.7], pull: 0.75, recover: [0.7, 0.55],
  },
  /**
   * 용암 검기: swing after swing, a blade of lava off the hammer with each, level and fast to the far wall. She rises to the height
   * it is to have: `rows` = its middle over the floor, `head` = how high the hammer is over her soles when it lets go. The rows
   * lie so close that whoever stays at one height (80 tall) meets one of the first four, and two blades are `every` × speed
   * apart: there is always a way up or down past the next one.
   */
  barrage: {
    raise: [0.7, 0.6], count: [6, 7], every: [0.76, 0.66], launch: 0.05, strike: 0.08, hold: 0.16, rise: 0.3, recover: [1.9, 1.6],
    rows: [54, 130, 206, 282], head: 54, room: 104,
    blade: { speed: [470, 530], w: 92, h: 22 },
  },
  /**
   * 회전 분쇄: she grips, crouches (time to get out of the way), then from wall to wall. `legs`: two a round trip. Every wall she runs into
   * lets go of what hangs over it (`SCRAP`).
   */
  spin: {
    prepare: [1.15, 1.05], legs: [4, 6], speed: [680, 760], up: 0.5, down: 0.6, margin: 86, turn: 0.14, rate: 4.4, recover: [2.1, 1.8],
    /** Half the width of the ring the head runs on and its height over the floor: the picture is drawn with the same numbers. */
    reach: 80, y: 50, half: 24,
  },
  /**
   * 나선 화염: up into the middle of the room, and there round and round, the whole of her, firing the way the hammer points:
   * `burst` shots `every` seconds apart, then `rest` of them left out. The holes are the way through; they wander from turn to turn
   * because a turn holds no whole number of bursts. The shots are slow enough for most of a turn to stand in the air at once. Found by trying all combinations: standing still anywhere (floor, both walls, ceiling)
   * is hit, climbing alone gets her through with 14 px to spare (tests/furnacedodge).
   */
  clock: {
    prepare: 1.35, rise: 0.4, turn: 1.7, turns: 3, up: 0.5, down: 0.4, every: 0.055, burst: 6, rest: 2,
    speed: 190, radius: 5, life: 3, muzzle: 90, body: 47, reach: 78, land: 0.35, recover: 2.2,
  },

  /** Once at half her HP, after the running pattern has ended. Without a story layer it takes `alone`. */
  shift: { alone: 2.2, after: 0.7 },
} as const;

/**
 * What the wall throws out (px/s, away from the wall; up is negative): a fixed fan, changed by no more than `spread`, so that the
 * places between always stay. High ones, to the middle, low ones, short ones; the first `shots` are used.
 */
export const LAVA = {
  gravity: 720, radius: 6, life: 3, spread: 0.06,
  fan: [[205, -545], [330, -430], [470, -190], [110, -330], [60, -575], [420, -345], [250, -470], [350, -110], [70, -190], [140, -500], [520, -290], [285, -300]],
} as const;

/**
 * What comes down along the wall the spin has run into (px, s): dust and sparks first (`warn`), then a piece in every column (`x` from the
 * wall), one `apart` seconds after another. Beyond the last column nobody is touched.
 */
export const SCRAP = { warn: 0.65, x: [14, 41, 68, 95], apart: 0.1, vy: 70, gravity: 1250, w: 22, h: 20, arm: 0.07 } as const;

export type FurnacePattern = 'charge' | 'barrage' | 'spin' | 'clock';
