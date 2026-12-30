/**
 * FURNACE in numbers (STAGE 03 최종보스 명세 13–18). Seconds and px. Her HP and her blows are measured against Victor
 * Cross (600, change at 300, 30–50 per blow) and Widow's own 100. Four patterns, no more.
 */
export const FURNACE = {
  /** Body contact is `EnemyDefs.furnace.contactDamage` (30). */
  damage: { charge: 40, hammer: 50, wave: 30, lava: 30, spin: 40, shot: 25 },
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
  /** 연속 화염 내려찍기: one wave a slam, along the floor to the far wall. `strike` = how long the hammer itself hits. */
  barrage: {
    raise: [0.65, 0.55], count: [4, 5], every: [0.9, 0.82], down: 0.05, strike: 0.08, lift: 0.32, recover: [1.9, 1.6],
    wave: { speed: [360, 390], w: 30, h: 40 },
  },
  /** 회전 분쇄: she grips, crouches (time to get to the ceiling), then from wall to wall. `legs`: two a round trip. */
  spin: {
    prepare: [1.15, 1.05], legs: [4, 6], speed: [420, 470], up: 0.7, down: 0.6, margin: 86, turn: 0.09, rate: 2.6, recover: [2.1, 1.8],
    /** Half the width of the ring the head runs on and its height over the floor: the picture is drawn with the same numbers. */
    reach: 80, y: 50, half: 24,
  },
  /**
   * 용암 시계: in the middle, clockwise, a shot in the direction of the hammer every `every`. One turn a `turn`; slower at the
   * beginning (`up`) and the end (`down`). Measured for a room of 624 × 336: beside her at 250 px two shots pass 99 px apart, and Widow
   * is 80 tall (tests/furnacefight: with `every` 8 the automatic player lost ten fights of 24, with 9 none).
   */
  clock: { prepare: 1.05, turn: 2.5, turns: 3, up: 1.0, down: 0.9, every: 9, speed: 250, radius: 5, life: 2.4, muzzle: 60, recover: 2.2 },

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

export type FurnacePattern = 'charge' | 'barrage' | 'spin' | 'clock';
