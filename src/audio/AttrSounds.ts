import type { SoundKit } from './HarborSounds';

/** Absorbed AT: techniques, what answers to them, the absorption itself, special AT items. All generated. */
export const ATTR_SOUNDS: Record<string, (k: SoundKit) => void> = {
  // ---- 내려꽂아 베기
  plungeDrop: (k) => { k.sweep(620, 130, 0, 0.2, 0.09, 'sawtooth'); k.band(0.24, 2600, 1.2, 0.16, 0, 0.02); },
  plungeLand: (k) => { k.noise(0.16, 620, 0.4); k.sweep(150, 48, 0, 0.2, 0.18, 'sine'); k.band(0.12, 3100, 4, 0.1, 0, 0.005); },
  gravityField: (k) => { k.sweep(118, 26, 0, 1.05, 0.3, 'sine'); k.sweep(236, 41, 0.02, 0.75, 0.1, 'sawtooth'); k.noise(0.5, 190, 0.42, 0.02); k.band(0.7, 420, 2, 0.13, 0.06, 0.1); k.tone(33, 0.1, 0.9, 0.17, 'triangle'); },
  robotFall: (k) => { k.noise(0.18, 760, 0.4); k.sweep(190, 60, 0, 0.18, 0.12, 'square'); k.band(0.25, 2900, 6, 0.09, 0.02, 0.01); },
  // ---- 화염 올려베기
  riseSwing: (k) => { k.band(0.26, 1900, 0.8, 0.24, 0, 0.06); k.sweep(260, 760, 0, 0.2, 0.05, 'triangle'); },
  flameIgnite: (k) => { k.noise(0.5, 1300, 0.26); k.band(0.55, 640, 0.9, 0.24, 0, 0.09); k.sweep(110, 420, 0, 0.24, 0.08, 'sawtooth'); for (let i = 0; i < 6; i++) k.noise(0.02, 4200, 0.09, 0.12 + i * 0.053); },
  weakHit: (k) => { k.noise(0.22, 1500, 0.34); k.tone(1568, 0, 0.09, 0.06, 'square'); k.tone(2093, 0.06, 0.2, 0.06, 'triangle'); k.sweep(720, 90, 0, 0.28, 0.12, 'sawtooth'); },
  specialUp: (k) => { [587, 740, 1109, 1480].forEach((f, i) => { k.tone(f, i * 0.05, 0.26, 0.042, 'sine'); k.tone(f * 1.007, i * 0.05, 0.26, 0.03, 'triangle'); }); k.sweep(300, 1400, 0, 0.34, 0.035, 'sine'); },
  // ---- what answers to them
  ceilingCreak: (k) => { k.sweep(172, 118, 0, 0.42, 0.045, 'sawtooth'); k.band(0.4, 880, 9, 0.07, 0.04, 0.14); k.tone(1310, 0.31, 0.03, 0.02, 'square'); },
  ceilingShake: (k) => { k.noise(0.9, 240, 0.3); for (let i = 0; i < 7; i++) { k.tone(900 + (i % 3) * 230, 0.06 + i * 0.12, 0.04, 0.04, 'square'); k.noise(0.05, 2100, 0.12, 0.05 + i * 0.12); } k.sweep(150, 88, 0, 0.9, 0.08, 'sawtooth'); },
  ceilingFall: (k) => { k.noise(0.7, 480, 0.55); k.sweep(130, 30, 0, 0.6, 0.24, 'sine'); for (const t of [0.05, 0.18, 0.27, 0.43, 0.61]) { k.noise(0.09, 1800, 0.22, t); k.tone(420 - t * 300, t, 0.12, 0.06, 'square'); } },
  ladderRoll: (k) => { for (let i = 0; i < 9; i++) { k.tone(720 + (i % 2) * 180, i * 0.065, 0.035, 0.045, 'square'); k.noise(0.03, 2600, 0.09, i * 0.065); } },
  ladderStop: (k) => { k.noise(0.12, 1000, 0.3); k.tone(330, 0, 0.2, 0.08, 'square'); k.tone(494, 0.03, 0.16, 0.05, 'triangle'); },
  meltAway: (k) => { k.band(1.4, 5200, 0.8, 0.16, 0, 0.1); k.band(1.2, 900, 1.5, 0.07, 0.1, 0.3); },
  meltDone: (k) => { k.band(0.3, 2400, 1, 0.12, 0, 0.02); k.sweep(500, 240, 0, 0.18, 0.05, 'sine'); },
  burnAway: (k) => { k.noise(1.1, 1000, 0.2); for (let i = 0; i < 12; i++) k.noise(0.018, 3800, 0.13, i * 0.09 + (i % 3) * 0.02); },
  burnDone: (k) => { k.noise(0.25, 700, 0.2); k.band(0.4, 2600, 1, 0.06, 0.03, 0.1); },
  // ---- taking it in
  residueRise: (k) => { k.tone(48, 0, 1.9, 0.14, 'sine'); k.tone(72.5, 0.1, 1.7, 0.07, 'triangle'); k.sweep(90, 210, 0, 1.4, 0.05, 'sine'); k.band(1.5, 520, 5, 0.05, 0.1, 0.7); },
  absorbFlow: (k) => { k.sweep(140, 980, 0, 2, 0.055, 'triangle'); k.sweep(70, 250, 0, 2, 0.1, 'sine'); k.band(2, 1500, 3, 0.07, 0, 1.4); },
  absorbed: (k) => { k.sweep(1300, 160, 0, 0.45, 0.07, 'triangle'); k.tone(58, 0.03, 0.7, 0.18, 'sine'); k.tone(880, 0.05, 0.6, 0.035, 'sine'); k.tone(1319, 0.12, 0.55, 0.03, 'sine'); },
  absorbCard: (k) => { k.sweep(80, 420, 0, 1.05, 0.06, 'sawtooth'); k.band(1.05, 1400, 2, 0.09, 0, 0.95); k.noise(0.3, 900, 0.34, 1.08); [392, 587, 784, 1175].forEach((f, i) => k.tone(f, 1.1 + i * 0.05, 0.75, 0.05, 'triangle')); k.tone(65, 1.1, 0.8, 0.17, 'sine'); },
};
