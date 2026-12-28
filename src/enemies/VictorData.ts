/**
 * VICTOR CROSS in numbers (STAGE 02 보스전 명세 23–42). Seconds and px. `damage` is fixed by the spec: tune
 * the fight with the times, speeds, counts and places instead.
 */
export const VICTOR = {
  /** Contact is `EnemyDefs.victorCross.contactDamage` (30); a direct plunge is an instant death, like spikes. */
  damage: { crate: 40, slam: 50, wave: 40, debris: 30, airDash: 40 },
  /** Standing still between two patterns, before the very first one, and the walk after it. */
  gap: 0.75, firstGap: 1.1,
  walk: { speed: 105, max: 1.3, near: 170 },
  /** No body contact for this long after one of his attacks has hit. */
  grace: 0.6,
  /** Nor while she spins on her wire, and this long after it: the approach by wire is an attack, not a collision. */
  wireGrace: 0.55,

  // ---- phase 1
  /** 컨테이너 낙하: they rise, the lanes are chosen (warning), they fall one after another. */
  crates: { count: 5, lanes: 12, rise: 0.5, warn: 0.6, every: 0.1, gravity: 5200, max: 1700, start: 300, recover: 1.35, under: 30 },
  /** 중력 강타: crouch (still turning to her), direction fixed, dash; `margin`: he stops this far from a wall. */
  charge: { prepare: 0.55, lock: 0.35, speed: 540, margin: 14, reach: 26, low: 96, grab: 0.2, lift: 0.42, slam: 0.12, hold: 0.35, recover: 1.45, afterGrab: 1.0 },
  /** 중력 낙하: up, over her, place fixed (warning), down, two waves along the floor. */
  plunge: { prepare: 0.5, rise: 950, hover: 0.55, follow: 560, warn: 0.62, speed: 1500, recover: 1.5, wave: { speed: 330, w: 30, h: 34 } },

  // ---- phase 2
  air: { speed: 170, settle: 0.9, edge: 34, spread: 150 },
  /**
   * 중력 파편 난사: gathered in a ring around him (`ring`: half axes), which he holds still; then fired from there one
   * after another, clockwise from the top. The line is fixed `aim` before it flies.
   */
  debris: { count: 6, gather: 0.95, aim: 0.7, every: 0.95, speed: 390, ring: { x: 84, y: 86 }, glide: 300, sizes: [13, 17, 11, 15, 19, 12] },
  /** 중력 공중 돌진: aim, direction fixed (path shown), dash to the edge of the room, opening: he drifts `back` px/s to
   * `away` from the wall, where one wire (420) reaches him from either wall. */
  airDash: { prepare: 0.5, lock: 0.68, speed: 820, margin: 6, away: 160, back: 210, recover: 2.2 },

  /** Change of phase: seconds from its start. */
  shift: { burst: 0.45, leap: 1.0, ceiling: 1.45, dive: 1.8, floor: 2.05, glide: [1.0, 2.0], spikes: 2.55, spikesOn: 3.05, floatUp: 2.75, end: 3.85 },
  /** Beaten: the way out opens after this. */
  doorAfter: 3,
} as const;

/** Her gravity in phase 2 (명세 31): only in this room, only in this phase. Heights measured from the room: see docs. */
export const LOW_GRAVITY = {
  gravity: 480,
  maxFall: 165,
  /** Highest rise with Z held; let go early, the rise is cut by `jumpCut`: from the middle of the room a short press ends just under the spikes. */
  jumpHeight: 220,
  jumpCut: 0.57,
} as const;
