import type { SoundKit } from './HarborSounds';

const wet = (k: SoundKit, t: number, f: number, g: number): void => { k.band(0.12, f, 3, g, t, 0.02); k.sweep(f * 0.42, f * 0.2, t, 0.1, g * 0.5, 'sine'); };

/** Sounds of STAGE 04 (지하 생명공학 연구소, 명세 43). All generated: flesh is low bands of noise and falling sines, voices are saws through a throat. */
export const BIOLAB_SOUNDS: Record<string, (k: SoundKit) => void> = {
  docOpen: (k) => { k.noise(0.16, 3200, 0.05); k.noise(0.1, 2300, 0.04, 0.1); },
  // ---- the building
  labAlarm: (k) => { for (const t of [0, 0.5]) { k.sweep(410, 560, t, 0.4, 0.028, 'square'); k.sweep(205, 280, t, 0.4, 0.02, 'sawtooth'); } },
  cellAlarm: (k) => { for (const t of [0, 0.17, 0.34]) k.tone(880, t, 0.1, 0.045, 'square'); k.noise(0.3, 300, 0.16, 0.05); },
  cellOpen: (k) => { k.noise(0.1, 1400, 0.34); k.tone(62, 0, 0.7, 0.13, 'sawtooth'); k.band(0.7, 1900, 7, 0.12, 0.06, 0.25); k.noise(0.3, 340, 0.4, 0.62); k.sweep(110, 38, 0.62, 0.35, 0.16, 'sine'); },
  tubeStir: (k) => { for (let i = 0; i < 7; i++) k.sweep(180 + i * 37, 420 + i * 40, i * 0.08, 0.09, 0.035, 'sine'); k.noise(0.12, 500, 0.2, 0.3); k.band(0.2, 4200, 9, 0.08, 0.42, 0.01); },
  tubeBreak: (k) => { k.noise(0.25, 6200, 0.34); [2637, 3322, 1976, 4186].forEach((f, i) => k.tone(f, i * 0.035, 0.22, 0.03, 'triangle')); k.band(0.9, 760, 0.9, 0.26, 0.05, 0.05); for (let i = 0; i < 6; i++) k.tone(3000 + i * 410, 0.2 + i * 0.07, 0.07, 0.014, 'triangle'); },
  // ---- tissue
  tissueWarn: (k) => { wet(k, 0, 420, 0.13); wet(k, 0.14, 520, 0.12); k.sweep(70, 120, 0, 0.32, 0.07, 'sine'); },
  tissueGrow: (k) => { k.band(0.28, 520, 1.6, 0.34, 0, 0.03); k.sweep(150, 46, 0, 0.3, 0.17, 'sine'); wet(k, 0.1, 760, 0.12); },
  tentacleWarn: (k) => { k.band(0.34, 900, 5, 0.12, 0, 0.24); k.sweep(120, 230, 0, 0.34, 0.045, 'triangle'); },
  tentacleStrike: (k) => { k.band(0.16, 1700, 1.2, 0.3, 0, 0.01); k.sweep(520, 130, 0, 0.13, 0.08, 'triangle'); wet(k, 0.09, 600, 0.16); },
  sensorWake: (k) => { [1760, 1397, 1865, 1480].forEach((f, i) => k.tone(f, i * 0.045, 0.1, 0.022, 'triangle')); k.band(0.25, 2600, 8, 0.06, 0, 0.08); },
  acidSwell: (k) => { k.sweep(90, 210, 0, 0.5, 0.05, 'sine'); for (let i = 0; i < 4; i++) wet(k, i * 0.12, 380 + i * 90, 0.07); },
  acidShot: (k) => { k.sweep(420, 140, 0, 0.12, 0.09, 'sine'); k.band(0.14, 1300, 2, 0.18, 0, 0.01); },
  acidSplash: (k) => { k.noise(0.12, 1200, 0.18); k.band(0.7, 5200, 1.2, 0.08, 0.04, 0.05); },
  pulseStir: (k) => { k.sweep(96, 58, 0, 0.13, 0.12, 'sine'); k.sweep(96, 58, 0.17, 0.13, 0.1, 'sine'); },
  pulseGone: (k) => { k.band(0.2, 480, 1.6, 0.22, 0, 0.02); k.sweep(210, 60, 0, 0.2, 0.09, 'sine'); },
  coreHit: (k) => { wet(k, 0, 700, 0.26); k.sweep(330, 120, 0, 0.16, 0.1, 'triangle'); },
  coreBurst: (k) => { k.noise(0.3, 900, 0.42); wet(k, 0.04, 480, 0.3); wet(k, 0.13, 330, 0.24); k.sweep(620, 60, 0, 0.5, 0.11, 'sawtooth'); k.band(0.6, 2600, 1, 0.12, 0.08, 0.04); },
  membraneOpen: (k) => { k.band(0.6, 700, 1.4, 0.3, 0, 0.08); k.sweep(140, 44, 0, 0.55, 0.12, 'sine'); for (let i = 0; i < 5; i++) wet(k, 0.08 + i * 0.09, 640 - i * 70, 0.12); },
  // ---- the failures: voices without words
  failureCry: (k) => { k.sweep(300, 640, 0, 0.16, 0.05, 'sawtooth'); k.sweep(640, 170, 0.15, 0.55, 0.055, 'sawtooth'); k.band(0.6, 1500, 4, 0.13, 0.08, 0.08); k.sweep(306, 176, 0.16, 0.5, 0.03, 'square'); },
  failureGroan: (k) => { k.sweep(104, 78, 0, 0.7, 0.07, 'sawtooth'); k.sweep(109, 74, 0.05, 0.65, 0.05, 'sawtooth'); k.band(0.7, 520, 4, 0.13, 0, 0.2); },
  failureRush: (k) => { k.sweep(170, 430, 0, 0.3, 0.07, 'sawtooth'); k.band(0.35, 1250, 3, 0.18, 0, 0.12); },
  clawSwing: (k) => { k.band(0.18, 2100, 1.4, 0.26, 0, 0.05); k.sweep(480, 190, 0, 0.15, 0.04, 'triangle'); },
  crawlerHiss: (k) => { k.band(0.36, 4300, 2, 0.12, 0, 0.1); for (let i = 0; i < 5; i++) k.noise(0.02, 3600, 0.12, i * 0.05); },
  crawlerLeap: (k) => { k.sweep(380, 900, 0, 0.16, 0.05, 'sawtooth'); k.band(0.18, 2600, 2, 0.16, 0, 0.03); },
  crawlerLand: (k) => { for (const t of [0, 0.035, 0.08]) k.noise(0.04, 1500, 0.17, t); },
  shellRaise: (k) => { k.sweep(64, 118, 0, 0.6, 0.1, 'sawtooth'); for (const t of [0.05, 0.2, 0.34, 0.46]) k.band(0.06, 1500, 7, 0.16, t, 0.01); },
  shellSlam: (k) => { k.noise(0.42, 420, 0.56); k.sweep(120, 32, 0, 0.5, 0.23, 'sine'); k.band(0.25, 2300, 2, 0.14, 0.02, 0.01); },
  shellHit: (k) => { k.tone(392, 0, 0.12, 0.07, 'triangle'); k.tone(587, 0, 0.07, 0.04, 'square'); k.band(0.1, 2700, 6, 0.18, 0, 0.005); },
  // ---- 등딱지
  carapaceGuard: (k) => { k.tone(1568, 0, 0.32, 0.055, 'triangle'); k.tone(2349, 0.015, 0.4, 0.035, 'sine'); k.tone(784, 0, 0.18, 0.05, 'triangle'); k.band(0.18, 4600, 5, 0.12, 0, 0.005); },
};
