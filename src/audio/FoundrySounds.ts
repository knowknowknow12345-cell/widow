import type { SoundKit } from './HarborSounds';

/** Sounds of the selectable stages: the telephone, MISSION SELECT, STAGE 03 (중공업 제련 시설). All generated. */
export const FOUNDRY_SOUNDS: Record<string, (k: SoundKit) => void> = {
  // ---- the telephone
  phoneBuzz: (k) => { for (const t of [0, 0.3]) { for (let i = 0; i < 9; i++) k.tone(154 + (i % 2) * 9, t + i * 0.022, 0.026, 0.085, 'square'); k.band(0.22, 330, 5, 0.12, t, 0.02); } },
  phonePick: (k) => { k.tone(1175, 0, 0.05, 0.035, 'sine'); k.tone(1568, 0.05, 0.08, 0.03, 'sine'); k.noise(0.05, 2400, 0.07, 0.02); k.band(0.4, 2100, 0.8, 0.03, 0.1, 0.05); },
  phoneEnd: (k) => { k.noise(0.03, 2200, 0.08); for (let i = 0; i < 3; i++) k.tone(480, 0.12 + i * 0.26, 0.15, 0.026, 'sine'); },
  routeIn: (k) => { k.tone(880, 0, 0.05, 0.035, 'triangle'); k.tone(1319, 0.045, 0.16, 0.035, 'triangle'); k.noise(0.03, 5200, 0.05); },
  // ---- recovery items, the core on the scanner
  dropOut: (k) => { k.tone(740, 0, 0.05, 0.03, 'triangle'); k.tone(1109, 0.05, 0.07, 0.028, 'triangle'); },
  healSmall: (k) => { [659, 880, 1319].forEach((f, i) => k.tone(f, i * 0.055, 0.16, 0.05, 'triangle')); k.band(0.25, 5200, 3, 0.03, 0.02, 0.1); },
  healLarge: (k) => { [523, 659, 880, 1319, 1760].forEach((f, i) => k.tone(f, i * 0.06, 0.3, 0.055, 'triangle')); k.sweep(440, 1760, 0, 0.45, 0.04, 'sine'); k.band(0.5, 5200, 2, 0.05, 0.05, 0.2); },
  scanPingCore: (k) => { k.tone(1480, 0, 0.07, 0.06, 'sine'); k.tone(2217, 0.07, 0.16, 0.055, 'sine'); },
  // ---- the AT machines
  robotSpot: (k) => { k.tone(988, 0, 0.05, 0.04, 'square'); k.tone(1319, 0.07, 0.09, 0.04, 'square'); },
  atCharge: (k) => { k.sweep(260, 1500, 0, 0.6, 0.05, 'triangle'); k.band(0.6, 3200, 6, 0.05, 0, 0.45); },
  atShot: (k) => { k.sweep(1900, 260, 0, 0.18, 0.11, 'square'); k.noise(0.09, 2600, 0.18); },
  shieldUp: (k) => { k.sweep(220, 880, 0, 0.2, 0.06, 'triangle'); k.band(0.25, 2400, 4, 0.07, 0, 0.1); },
  shieldDown: (k) => { k.sweep(820, 190, 0, 0.16, 0.055, 'triangle'); },
  shieldBlock: (k) => { k.tone(1244, 0, 0.16, 0.07, 'triangle'); k.tone(1865, 0, 0.1, 0.05, 'sine'); k.band(0.16, 3600, 5, 0.2, 0, 0.005); },
  shieldReady: (k) => { k.sweep(180, 90, 0, 0.3, 0.09, 'sawtooth'); k.noise(0.12, 900, 0.12); },
  shieldBash: (k) => { k.noise(0.14, 1100, 0.3); k.sweep(240, 70, 0, 0.18, 0.12, 'sawtooth'); },
  pressRaise: (k) => { k.sweep(70, 170, 0, 0.75, 0.09, 'sawtooth'); k.band(0.7, 1300, 3, 0.09, 0.05, 0.3); for (const t of [0.1, 0.3, 0.5]) k.noise(0.04, 1800, 0.12, t); },
  pressSlam: (k) => { k.noise(0.4, 420, 0.55); k.sweep(120, 34, 0, 0.5, 0.22, 'sine'); k.band(0.3, 2200, 4, 0.12, 0.02, 0.01); },
  robotBreak: (k) => { k.noise(0.45, 900, 0.42); k.sweep(420, 50, 0, 0.42, 0.13, 'sawtooth'); k.band(0.5, 3300, 5, 0.12, 0.04, 0.02); k.tone(110, 0.02, 0.3, 0.08, 'square'); },
  // ---- STAGE 03: machines and molten metal
  steamWarn: (k) => { k.band(0.45, 5200, 3, 0.05, 0, 0.35); },
  steam: (k) => { k.band(0.9, 4200, 0.7, 0.2, 0, 0.04); k.noise(0.7, 1700, 0.12, 0.03); },
  sawRun: (k) => { k.band(0.5, 2700, 9, 0.045, 0, 0.12); k.tone(312, 0, 0.5, 0.012, 'sawtooth'); },
  sawDeath: (k) => { k.band(0.5, 3400, 4, 0.3, 0, 0.02); k.noise(0.3, 900, 0.4); k.sweep(900, 180, 0, 0.45, 0.08, 'sawtooth'); },
  scrapGrind: (k) => { k.band(0.5, 520, 1.4, 0.13, 0, 0.1); k.noise(0.45, 220, 0.16); k.tone(58, 0, 0.45, 0.05, 'sawtooth'); },
  scrapGrindNear: (k) => { k.band(0.5, 900, 1.2, 0.26, 0, 0.08); k.noise(0.45, 340, 0.28); k.tone(58, 0, 0.45, 0.08, 'sawtooth'); k.band(0.4, 3100, 8, 0.1, 0.05, 0.1); },
  scrapChew: (k) => { k.noise(0.28, 800, 0.34); k.band(0.35, 2200, 2, 0.16, 0.02, 0.02); k.sweep(240, 60, 0, 0.3, 0.09, 'sawtooth'); },
  scrapBreak: (k) => { k.noise(0.2, 1200, 0.26); k.tone(140, 0, 0.12, 0.08, 'square'); },
  scrapAlarm: (k) => { for (const t of [0, 0.24, 0.48]) { k.tone(660, t, 0.12, 0.05, 'square'); k.tone(495, t + 0.12, 0.1, 0.045, 'square'); } },
  scrapStart: (k) => { k.sweep(28, 74, 0, 1.6, 0.16, 'sawtooth'); k.noise(1.5, 240, 0.3); for (const t of [0, 0.32, 0.58, 0.8, 0.98, 1.13]) k.noise(0.08, 700, 0.22, t); k.band(1.2, 2600, 7, 0.07, 0.6, 0.6); },
  scrapWarning: (k) => { for (const t of [0, 0.55]) { k.sweep(440, 880, t, 0.42, 0.06, 'square'); k.sweep(330, 660, t, 0.42, 0.035, 'sawtooth'); } k.noise(0.5, 260, 0.4); k.tone(55, 0, 1.2, 0.1, 'sawtooth'); },
  /** The core: the gauge grows by one. */
  atGauge: (k) => { k.sweep(330, 990, 0, 0.55, 0.05, 'triangle'); k.tone(1319, 0.5, 0.5, 0.05, 'triangle'); k.tone(1976, 0.56, 0.6, 0.035, 'sine'); k.band(0.6, 4800, 3, 0.05, 0.1, 0.4); },
  scrapGate: (k) => { k.noise(1.2, 260, 0.26); k.tone(70, 0, 1.2, 0.07, 'sawtooth'); for (const t of [0, 0.3, 0.6, 0.9]) k.tone(880, t, 0.14, 0.05, 'square'); },
  scrapSlam: (k) => { k.noise(0.5, 380, 0.6); k.sweep(130, 36, 0, 0.6, 0.2, 'sine'); k.band(0.7, 1500, 5, 0.08, 0.03, 0.02); },
  lavaSplash: (k) => { k.noise(0.35, 700, 0.3); k.band(0.8, 3000, 1, 0.1, 0.1, 0.1); },
  lavaDeath: (k) => { k.noise(0.4, 600, 0.45); k.band(1.3, 3600, 0.9, 0.22, 0.08, 0.06); k.sweep(300, 60, 0, 0.6, 0.1, 'sine'); },
  // ---- MISSION SELECT: a point, four threads running out, four cards struck on, the name
  routeOpen: (k) => {
    k.sweep(98, 196, 0, 0.75, 0.09, 'sine'); k.sweep(620, 2600, 0.28, 0.5, 0.022, 'sine'); k.band(0.5, 4600, 2, 0.07, 0.3, 0.35);
    [196, 233, 294, 349].forEach((f, i) => { const t = 0.75 + i * 0.28; k.noise(0.13, 900, 0.34, t); k.sweep(f, f * 0.5, t, 0.2, 0.09, 'sawtooth'); k.tone(f * 4, t, 0.3, 0.022, 'triangle'); });
    k.noise(0.5, 420, 0.4, 1.9); [147, 220, 294, 440].forEach((f) => k.tone(f, 1.9, 1.3, 0.035, 'sawtooth')); k.sweep(1760, 880, 1.9, 0.5, 0.02, 'triangle');
  },
  routeGo: (k) => { k.band(0.35, 2400, 1.1, 0.26, 0, 0.05); k.sweep(180, 720, 0, 0.3, 0.05, 'sawtooth'); k.noise(0.4, 300, 0.4, 0.05); k.tone(880, 0.05, 0.5, 0.03, 'triangle'); k.tone(1319, 0.12, 0.6, 0.026, 'triangle'); },
};
