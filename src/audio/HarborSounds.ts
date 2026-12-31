/**
 * Sounds of STAGE 02 (명세 41), all generated. One entry per id, written with the few tools of `SoundKit`;
 * Sfx plays them through its own output (so the under-water filter reaches them too).
 */
export interface SoundKit {
  /** A note of `freq` Hz from `t0`, dying away over `dur` seconds. */
  tone(freq: number, t0: number, dur: number, gain: number, type?: OscillatorType): void;
  /** The same, gliding from `a` to `b` Hz. */
  sweep(a: number, b: number, t0: number, dur: number, gain: number, type?: OscillatorType): void;
  /** Noise under `cutoff` Hz, loudest at its start. */
  noise(dur: number, cutoff: number, gain: number, delay?: number): void;
  /** Noise around `freq` Hz (`q`: how narrow), swelling for `rise` seconds first. */
  band(dur: number, freq: number, q: number, gain: number, delay?: number, rise?: number): void;
}

const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
const blips = (k: SoundKit, n: number, t0: number, span: number, gain: number): void => {
  for (let i = 0; i < n; i++) { const f = rnd(260, 620); k.sweep(f, f * 1.9, t0 + rnd(0, span), 0.07, gain * rnd(0.6, 1), 'sine'); }
};

export const HARBOR_SOUNDS: Record<string, (k: SoundKit) => void> = {
  // ---- INTERLUDE 02
  heartbeat: (k) => { for (const [t, v] of [[0, 1], [0.95, 0.8], [1.9, 0.55]]) { k.sweep(62, 38, t, 0.2, 0.34 * v, 'sine'); k.sweep(52, 32, t + 0.24, 0.24, 0.24 * v, 'sine'); } },
  /** His voice, farther away each time. */
  voiceFar: (k) => { for (let i = 0; i < 3; i++) for (const [t, f] of [[0, 196], [0.17, 174], [0.34, 155]]) k.sweep(f, f * 0.86, i * 0.75 + t, 0.18, 0.05 / (1 + i * 1.7), 'triangle'); },
  tapeStart: (k) => { k.noise(0.06, 1500, 0.24); k.tone(130, 0, 0.07, 0.06); k.noise(0.05, 900, 0.2, 0.28); k.sweep(90, 300, 0.32, 0.9, 0.02, 'sawtooth'); k.band(1.5, 2600, 1.5, 0.05, 0.3, 0.6); },
  staticSoft: (k) => { k.band(0.34, 3400, 0.8, 0.06, 0, 0.05); k.tone(60, 0, 0.3, 0.02, 'sawtooth'); },
  staticHard: (k) => { k.band(1.5, 2600, 0.5, 0.2, 0, 0.03); k.band(0.4, 5200, 0.8, 0.09, 0.5); k.tone(59, 0, 1.3, 0.06, 'sawtooth'); k.sweep(1500, 240, 0, 0.3, 0.03, 'square'); },
  tapeStop: (k) => { k.sweep(220, 28, 0, 0.5, 0.05, 'sawtooth'); k.noise(0.07, 1200, 0.2, 0.42); },
  beepFar: (k) => k.tone(988, 0, 0.09, 0.0035, 'sine'),
  beepNear: (k) => k.tone(988, 0, 0.09, 0.008, 'sine'),
  screw: (k) => { for (let i = 0; i < 3; i++) { k.band(0.13, 1500 + i * 160, 6, 0.06, i * 0.27, 0.04); k.tone(330 + i * 30, i * 0.27 + 0.1, 0.03, 0.01, 'triangle'); } },
  woodKnock: (k) => { k.tone(240, 0, 0.07, 0.07, 'triangle'); k.noise(0.05, 900, 0.14); k.tone(190, 0.16, 0.08, 0.05, 'triangle'); },
  cloth: (k) => k.band(0.3, 900, 0.6, 0.05, 0, 0.1),
  // ---- spear, gun, charge (무기 확장): a short sharp crack; air cut in a line; force drawn in, then let go
  gunShot: (k) => { k.noise(0.035, 7000, 0.34); k.sweep(1900, 260, 0, 0.07, 0.075, 'sawtooth'); k.band(0.14, 3000, 1.4, 0.16, 0.01); k.sweep(3400, 1500, 0.02, 0.18, 0.016, 'triangle'); },
  spearThrust: (k) => { k.band(0.13, 2900, 1.6, 0.26, 0, 0.03); k.sweep(1100, 2700, 0, 0.09, 0.022, 'triangle'); },
  spearThrust2: (k) => { k.band(0.2, 2100, 1.2, 0.36, 0, 0.04); k.sweep(700, 2300, 0, 0.13, 0.034, 'triangle'); k.noise(0.12, 480, 0.2, 0.02); },
  chargeReady: (k) => { k.tone(1568, 0, 0.16, 0.035, 'triangle'); k.tone(2349, 0.05, 0.3, 0.03, 'triangle'); k.band(0.25, 5200, 3, 0.05, 0, 0.12); },
  spearCharged: (k) => { k.sweep(420, 3200, 0, 0.22, 0.05, 'sawtooth'); k.band(0.36, 2400, 0.9, 0.5, 0, 0.03); k.noise(0.42, 380, 0.46); k.sweep(150, 46, 0, 0.42, 0.2, 'sine'); k.tone(2637, 0.03, 0.5, 0.016, 'triangle'); },
  // ---- hazards and machinery
  spikeDeath: (k) => { k.band(0.14, 3200, 3, 0.4); k.noise(0.22, 520, 0.4, 0.02); k.tone(1760, 0, 0.07, 0.04, 'triangle'); k.sweep(220, 55, 0.03, 0.5, 0.11, 'sawtooth'); },
  crushDeath: (k) => { k.noise(0.35, 260, 0.55); k.sweep(74, 34, 0, 0.5, 0.24, 'sine'); k.band(0.16, 1700, 2, 0.2); },
  lever: (k) => { k.noise(0.05, 1700, 0.22); k.tone(180, 0, 0.06, 0.06); k.noise(0.07, 900, 0.3, 0.09); k.tone(118, 0.09, 0.12, 0.07); },
  craneMove: (k) => { k.sweep(64, 88, 0, 0.55, 0.045, 'sawtooth'); k.noise(0.45, 260, 0.08); k.band(0.2, 1900, 8, 0.05, 0.08); },
  containerWarn: (k) => { k.tone(466, 0, 0.17, 0.06, 'sawtooth'); k.tone(622, 0.17, 0.2, 0.06, 'sawtooth'); },
  containerFall: (k) => { k.noise(0.08, 1500, 0.26); k.tone(150, 0, 0.09, 0.07); k.sweep(980, 240, 0.03, 0.5, 0.035, 'triangle'); },
  containerHit: (k) => {
    k.noise(0.8, 170, 0.75); k.sweep(92, 30, 0, 0.75, 0.32, 'sine'); k.band(0.55, 640, 4, 0.34); k.noise(0.22, 3200, 0.1);
    k.tone(233, 0, 0.8, 0.035, 'triangle'); k.tone(352, 0.01, 0.55, 0.025, 'triangle');
  },
  drain: (k) => { k.band(2.6, 620, 0.6, 0.34, 0, 0.5); k.noise(2.2, 240, 0.3, 0.15); k.sweep(58, 40, 0, 2.2, 0.08, 'sawtooth'); k.band(0.3, 1500, 9, 0.12, 0.05); blips(k, 9, 0.5, 1.6, 0.03); },
  // ---- water
  waterIn: (k) => { k.band(0.4, 1300, 0.7, 0.4); k.noise(0.5, 460, 0.34, 0.03); k.sweep(400, 100, 0, 0.26, 0.08, 'sine'); blips(k, 5, 0.12, 0.35, 0.03); },
  waterOut: (k) => { k.band(0.32, 1900, 0.8, 0.24); k.sweep(170, 430, 0, 0.15, 0.045, 'sine'); for (let i = 0; i < 4; i++) k.sweep(rnd(1300, 1900), rnd(800, 1100), 0.18 + i * 0.09, 0.05, 0.012, 'sine'); },
  bubble: (k) => blips(k, 3, 0, 0.16, 0.045),
  airAlarm: (k) => { k.tone(988, 0, 0.07, 0.05); k.tone(988, 0.12, 0.07, 0.05); k.sweep(84, 44, 0, 0.18, 0.16, 'sine'); },
  drown: (k) => { k.sweep(280, 90, 0, 0.32, 0.08, 'sine'); k.noise(0.2, 420, 0.22); blips(k, 5, 0.04, 0.3, 0.04); },
  // ---- soldiers
  gunReady: (k) => { k.noise(0.04, 2600, 0.16); k.noise(0.05, 1800, 0.18, 0.09); k.tone(640, 0.09, 0.04, 0.02); },
  pinPull: (k) => { k.tone(2349, 0, 0.07, 0.03, 'triangle'); k.noise(0.03, 5200, 0.12, 0.05); },
  rifleShot: (k) => { k.noise(0.09, 3600, 0.24); k.sweep(340, 85, 0, 0.1, 0.08); k.noise(0.24, 640, 0.12, 0.01); },
  shotgunShot: (k) => { k.noise(0.34, 1500, 0.5); k.sweep(150, 40, 0, 0.34, 0.24, 'sine'); k.noise(0.12, 4400, 0.16); },
  reload: (k) => { k.noise(0.05, 1500, 0.14, 0.24); k.noise(0.06, 1100, 0.16, 0.42); k.tone(420, 0.42, 0.04, 0.02); },
  bombThrow: (k) => { k.band(0.2, 900, 1, 0.12, 0, 0.06); k.sweep(280, 520, 0, 0.16, 0.025, 'triangle'); },
  bombLand: (k) => { k.noise(0.05, 900, 0.24); k.tone(310, 0, 0.06, 0.05); k.tone(233, 0.09, 0.05, 0.03); },
  bombBlast: (k) => { k.noise(0.9, 420, 0.65); k.sweep(110, 27, 0, 0.85, 0.34, 'sine'); k.noise(0.16, 5200, 0.18); k.noise(1.3, 160, 0.4, 0.05); },
  // ---- MEMORIES: a shot in another booth, far behind the wall · the memory itself
  rangeShot: (k) => { k.noise(0.1, 900, 0.09); k.sweep(150, 60, 0, 0.12, 0.022, 'sine'); k.noise(0.5, 260, 0.05, 0.05); },
  pastShot: (k) => { k.noise(0.08, 1700, 0.13); k.sweep(210, 70, 0, 0.12, 0.035, 'sine'); k.noise(0.5, 420, 0.05, 0.05); },
  glitch: (k) => { k.band(0.55, 2600, 0.8, 0.07, 0, 0.12); k.band(0.09, 5200, 3, 0.09, 0.08); k.band(0.13, 1400, 4, 0.09, 0.27); k.sweep(118, 96, 0, 0.6, 0.02, 'sawtooth'); },
  glitchSmall: (k) => { k.band(0.22, 3000, 1.2, 0.045, 0, 0.05); k.band(0.05, 1500, 4, 0.05, 0.09); },
  waves: (k) => { k.band(3.4, 520, 0.5, 0.2, 0, 1.3); k.band(2.6, 1500, 0.6, 0.07, 0.9, 1); },
  splash: (k) => { k.band(0.3, 1700, 0.8, 0.13); k.noise(0.3, 520, 0.12, 0.03); blips(k, 4, 0.1, 0.3, 0.018); },
  reel: (k) => { for (let i = 0; i < 9; i++) k.band(0.018, 3800, 6, 0.1, i * 0.055); },
  breath: (k) => { k.band(1.1, 1300, 0.7, 0.05, 0, 0.7); k.band(1.3, 850, 0.7, 0.05, 1.5, 0.2); },
  // ---- AT parts
  scanPing: (k) => { k.tone(1480, 0, 0.07, 0.045, 'sine'); k.tone(2217, 0.012, 0.05, 0.016, 'sine'); },
  deflect: (k) => { k.band(0.09, 4200, 5, 0.3); k.tone(2093, 0, 0.12, 0.045, 'triangle'); k.tone(3136, 0.01, 0.09, 0.02, 'triangle'); },
  ricochet: (k) => { k.sweep(2600, 1250, 0, 0.11, 0.035, 'triangle'); k.noise(0.03, 5200, 0.1); },
  repeater: (k) => { k.tone(988, 0, 0.07, 0.035, 'triangle'); k.tone(1480, 0.05, 0.12, 0.035, 'triangle'); },
  atTouch: (k) => { k.sweep(420, 1680, 0, 0.6, 0.035, 'sine'); k.sweep(210, 840, 0.05, 0.55, 0.03, 'triangle'); k.band(0.6, 3800, 2, 0.05, 0, 0.45); },
  atPart: (k) => { [523, 784, 1047, 1568].forEach((f, i) => k.tone(f, i * 0.07, 0.6, 0.045, 'triangle')); k.sweep(98, 131, 0, 0.5, 0.08, 'sine'); },
  atCore: (k) => { [262, 392, 523, 784, 1047, 1568, 2093].forEach((f, i) => k.tone(f, i * 0.085, 1.5, 0.045, 'triangle')); k.sweep(65, 196, 0, 1.2, 0.14, 'sine'); k.band(1.4, 5200, 1.2, 0.05, 0.4, 0.4); },
  atEquip: (k) => { k.noise(0.04, 2400, 0.16); k.tone(587, 0.03, 0.09, 0.04, 'triangle'); k.tone(1175, 0.09, 0.2, 0.04, 'triangle'); },
  atUnequip: (k) => { k.tone(784, 0, 0.08, 0.035, 'triangle'); k.tone(440, 0.06, 0.16, 0.035, 'triangle'); k.noise(0.04, 1500, 0.12, 0.05); },
  atFull: (k) => { k.tone(196, 0, 0.1, 0.05, 'square'); k.tone(185, 0.12, 0.16, 0.05, 'square'); },
  // ---- Victor Cross: gravity is a falling hum, steel is steel
  cigDrop: (k) => { k.noise(0.03, 4200, 0.12); k.tone(1900, 0, 0.03, 0.02, 'triangle'); k.noise(0.02, 3600, 0.06, 0.09); k.band(0.4, 5200, 2, 0.04, 0.12); },
  knuckles: (k) => { for (const t of [0, 0.07, 0.13]) { k.noise(0.03, 1500, 0.3, t); k.tone(170, t, 0.03, 0.06); } },
  bossCard: (k) => { k.noise(0.9, 180, 0.7); k.sweep(130, 30, 0, 0.95, 0.34, 'sine'); k.band(0.5, 900, 3, 0.25); k.tone(73.4, 0.05, 1.5, 0.09, 'sawtooth'); k.tone(110, 0.05, 1.3, 0.05, 'sawtooth'); k.sweep(900, 120, 0.1, 0.8, 0.03, 'triangle'); },
  gravityCharge: (k) => { k.sweep(48, 150, 0, 0.62, 0.17, 'sine'); k.sweep(96, 310, 0.05, 0.55, 0.045, 'triangle'); k.band(0.6, 420, 3, 0.16, 0, 0.5); },
  gravityLift: (k) => { k.sweep(60, 124, 0, 0.8, 0.15, 'sine'); k.sweep(240, 470, 0.05, 0.75, 0.03, 'sine'); k.band(0.7, 700, 5, 0.12, 0, 0.45); k.tone(196, 0.1, 0.3, 0.025, 'triangle'); },
  gravityLeap: (k) => { k.sweep(70, 420, 0, 0.32, 0.13, 'sine'); k.band(0.3, 1400, 1, 0.2, 0, 0.1); },
  gravityBurst: (k) => { k.noise(1.1, 240, 0.75); k.sweep(210, 28, 0, 1.1, 0.34, 'sine'); k.band(0.8, 1200, 0.8, 0.22, 0, 0.12); k.sweep(620, 80, 0.04, 0.8, 0.04, 'sawtooth'); },
  phaseShift: (k) => { k.sweep(300, 60, 0, 0.45, 0.12, 'sawtooth'); k.noise(0.35, 700, 0.3); },
  chargeLock: (k) => { k.tone(740, 0, 0.07, 0.05, 'square'); k.tone(987, 0.08, 0.12, 0.05, 'square'); },
  charge: (k) => { k.noise(0.5, 620, 0.42); k.sweep(150, 62, 0, 0.5, 0.17, 'sawtooth'); k.band(0.45, 1500, 0.8, 0.18, 0, 0.1); },
  airCharge: (k) => { k.noise(0.45, 1300, 0.42); k.sweep(480, 90, 0, 0.42, 0.12, 'sawtooth'); k.sweep(120, 44, 0, 0.45, 0.22, 'sine'); },
  chargeSwing: (k) => { k.band(0.16, 900, 1, 0.36, 0, 0.08); },
  grabHit: (k) => { k.noise(0.12, 900, 0.55); k.sweep(190, 70, 0, 0.16, 0.24, 'sine'); k.noise(0.06, 3000, 0.14); },
  plungeWarn: (k) => { k.tone(622, 0, 0.1, 0.055, 'square'); k.tone(622, 0.16, 0.1, 0.055, 'square'); k.tone(830, 0.32, 0.18, 0.055, 'square'); },
  plunge: (k) => { k.sweep(1100, 160, 0, 0.26, 0.07, 'sawtooth'); k.noise(0.26, 1800, 0.3); },
  floorSlam: (k) => { k.noise(0.7, 190, 0.8); k.sweep(110, 28, 0, 0.7, 0.36, 'sine'); k.band(0.35, 800, 3, 0.26); },
  shockwave: (k) => { k.band(0.8, 340, 1.2, 0.34, 0.04, 0.08); k.sweep(130, 52, 0.04, 0.8, 0.12, 'sawtooth'); },
  crateDrop: (k) => { k.sweep(760, 210, 0, 0.3, 0.035, 'triangle'); k.noise(0.06, 1500, 0.14); },
  crateHit: (k) => { k.noise(0.35, 420, 0.5); k.sweep(130, 48, 0, 0.32, 0.22, 'sine'); k.band(0.4, 900, 6, 0.24); k.tone(311, 0, 0.4, 0.03, 'triangle'); },
  steelBreak: (k) => { k.band(0.5, 1500, 4, 0.36); k.noise(0.45, 520, 0.42); k.tone(415, 0, 0.5, 0.035, 'triangle'); k.tone(587, 0.03, 0.35, 0.03, 'triangle'); k.noise(0.2, 2600, 0.14, 0.2); },
  steelCrash: (k) => { k.noise(1.3, 200, 0.85); k.sweep(100, 26, 0, 1.2, 0.36, 'sine'); k.band(1.1, 720, 5, 0.42); k.band(0.7, 2100, 6, 0.2, 0.05); k.tone(208, 0, 1.4, 0.045, 'triangle'); for (let i = 0; i < 5; i++) k.noise(0.08, rnd(900, 2600), 0.16, 0.3 + i * 0.13); },
  spikesOut: (k) => { k.band(0.45, 3000, 5, 0.32, 0, 0.3); k.sweep(500, 1900, 0, 0.42, 0.035, 'triangle'); k.noise(0.05, 5200, 0.3, 0.42); k.tone(1760, 0.42, 0.25, 0.03, 'triangle'); },
  debrisFire: (k) => { k.band(0.28, 760, 1.2, 0.36, 0, 0.04); k.sweep(330, 90, 0, 0.28, 0.11, 'sawtooth'); k.noise(0.05, 2600, 0.16); },
  debrisHit: (k) => { k.noise(0.22, 800, 0.36); k.band(0.3, 1300, 6, 0.22); k.tone(277, 0, 0.22, 0.03, 'triangle'); },
  victorHit: (k) => { k.noise(0.09, 1400, 0.34); k.sweep(210, 90, 0, 0.12, 0.13, 'sawtooth'); k.noise(0.04, 4400, 0.12); },
  guardClang: (k) => { k.tone(1244, 0, 0.13, 0.04, 'triangle'); k.tone(1865, 0.01, 0.1, 0.025, 'triangle'); k.sweep(420, 160, 0, 0.1, 0.05, 'sine'); k.band(0.08, 3400, 6, 0.14); },
  victorDown: (k) => { k.noise(1.2, 260, 0.7); k.sweep(260, 30, 0, 1.4, 0.3, 'sine'); k.sweep(620, 70, 0.05, 1.5, 0.045, 'sawtooth'); k.band(0.9, 1100, 3, 0.2, 0.1); k.tone(98, 0.3, 1.8, 0.06, 'triangle'); },
  // ---- the opening on the quay
  steelBlow: (k) => { k.noise(0.7, 210, 0.8); k.sweep(120, 38, 0, 0.7, 0.34, 'sine'); k.band(0.9, 520, 9, 0.4); k.tone(174, 0, 1.2, 0.04, 'triangle'); },
  threadCut: (k) => { for (const t of [0, 0.09, 0.19]) { k.sweep(4200, 1200, t, 0.16, 0.045, 'sawtooth'); k.band(0.16, 6400, 3, 0.22, t); } },
  steelCut: (k) => { k.band(0.35, 5200, 2, 0.4); k.sweep(3200, 700, 0, 0.28, 0.05, 'sawtooth'); k.noise(0.9, 900, 0.55, 0.05); k.sweep(150, 34, 0.05, 0.9, 0.34, 'sine'); k.band(0.8, 1500, 6, 0.3, 0.1); },
  steelFall: (k) => { k.noise(0.4, 320, 0.5); k.band(0.5, 860, 7, 0.28); k.tone(208, 0, 0.6, 0.03, 'triangle'); },
  harborAlarm: (k) => { for (let i = 0; i < 4; i++) { k.sweep(392, 740, i * 1.1, 0.55, 0.035, 'sawtooth'); k.sweep(740, 392, i * 1.1 + 0.55, 0.5, 0.035, 'sawtooth'); } },
  // ---- story
  // after the fight (클리어 후 시나리오 명세): his end, the office, the computer
  bossCut: (k) => { k.band(0.3, 6200, 2, 0.5); k.sweep(4600, 700, 0, 0.3, 0.07, 'sawtooth'); k.noise(0.5, 700, 0.5, 0.03); k.sweep(170, 36, 0.04, 0.8, 0.3, 'sine'); k.band(0.7, 2600, 9, 0.16, 0.05); },
  swordDraw: (k) => { k.sweep(1400, 3600, 0, 0.3, 0.03, 'triangle'); k.band(0.3, 5600, 4, 0.12, 0, 0.2); },
  gasp: (k) => { k.band(0.22, 1700, 1.4, 0.16, 0, 0.16); },
  terminalOpen: (k) => { k.tone(120, 0, 0.5, 0.03, 'sawtooth'); k.sweep(300, 1500, 0, 0.18, 0.025, 'sine'); for (let i = 0; i < 12; i++) k.noise(0.02, 3800, 0.05, 0.2 + i * 0.08 + rnd(0, 0.03)); },
  terminalGranted: (k) => { k.tone(1200, 0, 0.06, 0.03, 'square'); k.tone(1600, 0.08, 0.06, 0.03, 'square'); k.tone(2000, 0.16, 0.12, 0.03, 'square'); },
  docOpen: (k) => { k.tone(700, 0, 0.05, 0.025, 'square'); k.tone(1050, 0.05, 0.07, 0.022, 'square'); },
  dataSave: (k) => { for (let i = 0; i < 5; i++) { k.tone(660 * 1.189 ** i, i * 0.32, 0.12, 0.035, 'triangle'); k.noise(0.03, 4200, 0.06, i * 0.32); } k.sweep(110, 220, 0, 1.6, 0.05, 'sine'); },
  record: (k) => { k.noise(0.14, 3400, 0.06); k.tone(587, 0.06, 0.2, 0.03, 'triangle'); },
  // ---- MEMORIES: a thread drawn across the picture; threads gathering
  threadCross: (k) => { k.sweep(520, 2100, 0, 0.8, 0.022, 'sine'); k.sweep(1040, 4200, 0.05, 0.7, 0.01, 'triangle'); k.band(0.9, 4200, 2, 0.05, 0, 0.6); k.tone(1319, 0.8, 1.2, 0.02, 'triangle'); },
  threadGather: (k) => { [392, 494, 587, 784, 988, 1175].forEach((f, i) => k.tone(f, i * 0.36, 1.4, 0.022, 'triangle')); k.sweep(196, 392, 0, 2.4, 0.03, 'sine'); k.band(2.4, 5200, 2, 0.03, 0, 2); },
  threadShow: (k) => { k.sweep(880, 1760, 0, 0.55, 0.024, 'sine'); k.tone(1319, 0.14, 0.55, 0.02, 'triangle'); k.tone(1976, 0.3, 0.7, 0.016, 'triangle'); },
  wireUnlock: (k) => {
    [330, 494, 659, 988, 1319].forEach((f, i) => k.tone(f, i * 0.09, 1.1 + i * 0.15, 0.05 - i * 0.005, 'triangle'));
    k.sweep(660, 2640, 0.1, 0.6, 0.014, 'sine'); k.band(0.9, 5200, 1.5, 0.03, 0.3, 0.3); k.sweep(82, 164, 0, 0.9, 0.08, 'sine');
  },
};

/** Beds of sound under a place, and what is heard in them now and then. */
export type AmbienceKind = 'city' | 'sea' | 'deep' | 'hull' | 'tape' | 'ward' | 'range' | 'pier' | 'peak' | 'yard' | 'plant' | 'furnace' | 'biolab';
export interface AmbienceBed {
  /** Looping noise (hissing if it is `highpass`): filter, loudness, and how slowly / deeply it swells (Hz, 0–1). */
  noise: { type: BiquadFilterType; freq: number; gain: number; swell: number; depth: number }[];
  /** Steady tones [Hz, gain]. */
  hum: [number, number][];
  /** Every `min`–`max` seconds. */
  now: { min: number; max: number; play: (k: SoundKit) => void }[];
}
export const AMBIENCES: Record<Exclude<AmbienceKind, 'city'>, AmbienceBed> = {
  /** Harbour at night: waves against the quay, thin rain, a buoy bell and a ship's horn far off. */
  sea: {
    noise: [{ type: 'lowpass', freq: 380, gain: 0.19, swell: 0.12, depth: 0.55 }, { type: 'highpass', freq: 5200, gain: 0.006, swell: 0.05, depth: 0.3 }],
    hum: [[58, 0.008]],
    now: [
      { min: 7, max: 15, play: (k) => { k.tone(1175, 0, 1.6, 0.007, 'sine'); k.tone(1568, 0, 1.1, 0.004, 'sine'); } },
      { min: 24, max: 45, play: (k) => { k.band(2.6, 110, 6, 0.3, 0, 0.7); k.tone(98, 0.1, 2.6, 0.02, 'sawtooth'); } },
      { min: 11, max: 22, play: (k) => k.band(0.9, 520, 9, 0.05, 0, 0.05) },
    ],
  },
  /** STAGE 03. The scrap yard: wind over the heaps, the plant far off, sheet metal settling. */
  yard: {
    noise: [{ type: 'lowpass', freq: 340, gain: 0.12, swell: 0.09, depth: 0.7 }, { type: 'lowpass', freq: 90, gain: 0.1, swell: 0.3, depth: 0.2 }],
    hum: [[49, 0.01]],
    now: [
      { min: 5, max: 12, play: (k) => { const f = rnd(310, 520); k.band(1.1, f, 14, 0.05, 0, 0.25); k.tone(f, 0.05, 0.6, 0.004, 'sine'); } },
      { min: 9, max: 19, play: (k) => { k.noise(0.3, 300, 0.09); k.band(0.7, 1300, 6, 0.024, 0.05, 0.03); } },
      { min: 24, max: 44, play: (k) => { k.tone(131, 0, 1.8, 0.014, 'sawtooth'); k.band(1.8, 260, 5, 0.12, 0, 0.4); } },
    ],
  },
  /** Inside: belts, motors, a press somewhere behind the wall. */
  plant: {
    noise: [{ type: 'lowpass', freq: 210, gain: 0.15, swell: 0.7, depth: 0.25 }, { type: 'bandpass', freq: 1500, gain: 0.01, swell: 2.4, depth: 0.5 }],
    hum: [[50, 0.013], [100, 0.005]],
    now: [
      { min: 2.4, max: 2.4, play: (k) => { k.noise(0.16, 170, 0.15); k.band(0.25, 900, 4, 0.02, 0.03, 0.02); } },
      { min: 6, max: 14, play: (k) => k.band(0.8, 3900, 1, 0.028, 0, 0.1) },
    ],
  },
  /** STAGE 04: ventilation and neon tubes, something dripping, and now and then a slow breath in the walls. */
  biolab: {
    noise: [{ type: 'lowpass', freq: 190, gain: 0.17, swell: 0.16, depth: 0.5 }, { type: 'bandpass', freq: 640, gain: 0.012, swell: 0.21, depth: 0.8 }],
    hum: [[60, 0.009], [120, 0.007], [241, 0.002]],
    now: [
      { min: 2.5, max: 6, play: (k) => { const f = rnd(900, 1500); k.sweep(f, f * 1.5, 0, 0.06, 0.012, 'sine'); } },
      { min: 6, max: 13, play: (k) => { k.band(1.5, 300, 3, 0.1, 0, 0.7); k.band(1.3, 240, 3, 0.08, 1.5, 0.3); } },
      { min: 14, max: 30, play: (k) => { const f = rnd(120, 190); k.sweep(f, f * 0.7, 0, 1.1, 0.009, 'sawtooth'); k.band(1.1, 560, 5, 0.03, 0, 0.3); } },
    ],
  },
  /** The furnaces: a deep roar, metal bubbling. */
  furnace: {
    noise: [{ type: 'lowpass', freq: 150, gain: 0.34, swell: 0.35, depth: 0.35 }, { type: 'lowpass', freq: 620, gain: 0.05, swell: 1.1, depth: 0.5 }],
    hum: [[41, 0.012]],
    now: [
      { min: 0.6, max: 1.9, play: (k) => { const f = rnd(90, 170); k.sweep(f, f * 1.7, 0, 0.11, 0.028, 'sine'); } },
      { min: 5, max: 11, play: (k) => k.band(1.2, 2800, 0.8, 0.032, 0, 0.2) },
    ],
  },
  /** INTERLUDE 02: an old tape running; and a hospital room, its monitor counting. */
  tape: {
    noise: [{ type: 'highpass', freq: 4200, gain: 0.0045, swell: 0.21, depth: 0.5 }, { type: 'lowpass', freq: 240, gain: 0.05, swell: 0.5, depth: 0.4 }],
    hum: [[59.7, 0.006], [119.4, 0.003]],
    now: [{ min: 3, max: 8, play: (k) => k.band(rnd(0.05, 0.14), rnd(1800, 3200), 2, 0.02) }],
  },
  /** MEMORIES. An indoor range out of hours: the ventilator, the lamps, once in a while a far-off carrier. */
  range: {
    noise: [{ type: 'lowpass', freq: 260, gain: 0.07, swell: 0.4, depth: 0.12 }, { type: 'highpass', freq: 6200, gain: 0.0016, swell: 0.1, depth: 0.2 }],
    hum: [[100, 0.0028], [59, 0.007], [118, 0.0024]],
    now: [{ min: 14, max: 30, play: (k) => { k.noise(0.05, 700, 0.05); k.band(1.1, 900, 14, 0.02, 0.05, 0.3); k.noise(0.05, 500, 0.05, 1.1); } }],
  },
  /** Waves against the mole, wind, gulls far out. */
  pier: {
    noise: [{ type: 'lowpass', freq: 520, gain: 0.17, swell: 0.13, depth: 0.75 }, { type: 'highpass', freq: 3200, gain: 0.011, swell: 0.13, depth: 0.7 }, { type: 'lowpass', freq: 900, gain: 0.02, swell: 0.05, depth: 0.6 }],
    hum: [],
    now: [
      { min: 5, max: 13, play: (k) => { const n = 2 + Math.floor(Math.random() * 3), f = rnd(1050, 1350), v = rnd(0.006, 0.014); for (let i = 0; i < n; i++) { k.sweep(f, f * 1.32, i * 0.34, 0.1, v, 'triangle'); k.sweep(f * 1.32, f * 0.82, i * 0.34 + 0.08, 0.24, v, 'triangle'); } } },
      { min: 3, max: 7, play: (k) => k.band(1.5, 760, 0.6, 0.05, 0, 0.5) },
    ],
  },
  /** The wood before sunrise: leaves, a wind on the height, the first birds. */
  peak: {
    noise: [{ type: 'highpass', freq: 2600, gain: 0.0085, swell: 0.17, depth: 0.8 }, { type: 'lowpass', freq: 420, gain: 0.05, swell: 0.07, depth: 0.7 }],
    hum: [],
    now: [
      { min: 2.5, max: 7, play: (k) => { const f = rnd(2300, 3300), n = 2 + Math.floor(Math.random() * 4), v = rnd(0.004, 0.011); for (let i = 0; i < n; i++) k.sweep(f * rnd(0.94, 1.06), f * rnd(1.1, 1.3), i * 0.13, 0.08, v, 'sine'); } },
      { min: 8, max: 19, play: (k) => { for (const t of [0, 0.42]) { k.tone(783, t, 0.2, 0.007, 'sine'); k.tone(622, t + 0.2, 0.32, 0.006, 'sine'); } } },
    ],
  },
  ward: {
    noise: [{ type: 'lowpass', freq: 300, gain: 0.035, swell: 0.05, depth: 0.2 }],
    hum: [[100, 0.0025]],
    now: [{ min: 1.05, max: 1.05, play: (k) => k.tone(988, 0, 0.09, 0.014, 'sine') }],
  },
  /** Under water: pressure, and air finding its way up. */
  deep: {
    noise: [{ type: 'lowpass', freq: 190, gain: 0.2, swell: 0.08, depth: 0.4 }],
    hum: [[41, 0.03], [61.5, 0.012]],
    now: [
      { min: 1.5, max: 5, play: (k) => blips(k, 3, 0, 0.4, 0.022) },
      { min: 9, max: 19, play: (k) => { k.sweep(66, 48, 0, 2.4, 0.06, 'sine'); k.band(1.6, 210, 12, 0.14, 0.2, 0.5); } },
    ],
  },
  /** Inside the ship (명세 36): a machine two decks away, plates working in the swell, water dripping. */
  hull: {
    noise: [{ type: 'lowpass', freq: 130, gain: 0.2, swell: 0.07, depth: 0.45 }],
    hum: [[43, 0.024], [43.7, 0.02], [86, 0.007]],
    now: [
      { min: 1.6, max: 5.5, play: (k) => { const f = rnd(1050, 1700); for (let i = 0; i < 4; i++) k.sweep(f, f * 0.55, i * 0.17, 0.06, 0.03 / (1 + i * 1.4), 'sine'); } },
      { min: 8, max: 17, play: (k) => { const f = rnd(58, 82); k.sweep(f, f * 0.72, 0, 2.6, 0.05, 'sawtooth'); k.band(2.2, f * 5, 14, 0.2, 0.1, 0.8); } },
      { min: 5, max: 12, play: (k) => { k.noise(0.25, 240, 0.16); k.band(0.5, rnd(330, 520), 12, 0.09); k.band(0.4, rnd(330, 520), 12, 0.04, 0.42); } },
    ],
  },
};
