import { BIOLAB_SOUNDS } from './BiolabSounds';
import { FOUNDRY_SOUNDS } from './FoundrySounds';
import { ATTR_SOUNDS } from './AttrSounds';
import { AMBIENCES, HARBOR_SOUNDS, type AmbienceKind, type SoundKit } from './HarborSounds';

/**
 * Small WebAudio synth for the opening / tutorial (오프닝·튜토리얼 명세 3, 7, 10).
 * The project had no sound system before this; every sound here is generated
 * (no audio files). Browser only; created after the first key press (autoplay
 * rules). Unknown ids are ignored.
 */
interface BgmStyle { bass: number[]; step: number; cutoff: number; gain: number; hats: boolean; kick: number; lead?: number[]; /** Steps of the 32 that beat like a heart, instead of an even kick. */ pulse?: number[]; piano?: readonly (readonly number[])[] }
/** BGM styles (all generated; no commercial music). */
const BGM_STYLES: Record<string, BgmStyle> = {
  raid: { bass: [55, 55, 65.4, 55, 73.4, 55, 65.4, 49], step: 0.16, cutoff: 520, gain: 1, hats: true, kick: 8 },
  stage: { bass: [49, 49, 58.3, 49, 65.4, 49, 58.3, 43.7], step: 0.17, cutoff: 460, gain: 0.9, hats: true, kick: 8 },
  production: { bass: [55, 55, 55, 65.4, 55, 55, 49, 49], step: 0.15, cutoff: 600, gain: 0.9, hats: true, kick: 4 },
  power: { bass: [46.2, 46.2, 55, 46.2, 51.9, 46.2, 61.7, 55], step: 0.16, cutoff: 700, gain: 0.85, hats: true, kick: 8, lead: [370, 0.01, 440, 0.01, 415, 0.01, 330, 0.01] },
  boss: { bass: [41.2, 41.2, 49, 41.2, 55, 41.2, 49, 36.7], step: 0.13, cutoff: 780, gain: 1.1, hats: true, kick: 4, lead: [330, 311, 330, 392, 330, 311, 294, 262] },
  /** INTERLUDE 01 underground bar: a slow, quiet walking bass (no hats, no lead; not ominous). */
  bar: { bass: [55, 65.4, 73.4, 82.4, 73.4, 65.4, 61.7, 49], step: 0.36, cutoff: 340, gain: 0.55, hats: false, kick: 64 },
  data: { bass: [36.7, 0.01, 0.01, 0.01, 41.2, 0.01, 0.01, 0.01], step: 0.3, cutoff: 260, gain: 0.7, hats: false, kick: 64 },
  // ---- STAGE 02 (밤의 항구): open and cold outside, driving on the cranes, almost nothing under water
  harbor: { bass: [41.2, 41.2, 61.7, 41.2, 49, 41.2, 55, 61.7], step: 0.17, cutoff: 480, gain: 0.9, hats: true, kick: 8, lead: [329.6, 0.01, 0.01, 392, 0.01, 0.01, 370, 0.01] },
  passage: { bass: [41.2, 0.01, 0.01, 49, 0.01, 0.01, 38.9, 0.01], step: 0.28, cutoff: 300, gain: 0.7, hats: false, kick: 64 },
  crane: { bass: [55, 55, 82.4, 55, 65.4, 55, 73.4, 82.4], step: 0.14, cutoff: 720, gain: 1, hats: true, kick: 4, lead: [440, 0.01, 523.3, 0.01, 493.9, 0.01, 392, 0.01] },
  flooded: { bass: [36.7, 0.01, 43.7, 0.01, 41.2, 0.01, 32.7, 0.01], step: 0.3, cutoff: 240, gain: 0.9, hats: false, kick: 64, lead: [293.7, 0.01, 0.01, 0.01, 349.2, 0.01, 0.01, 0.01] },
  ship: { bass: [43.7, 43.7, 43.7, 51.9, 43.7, 43.7, 58.3, 49], step: 0.155, cutoff: 560, gain: 0.95, hats: true, kick: 4 },
  control: { bass: [38.9, 0.01, 38.9, 0.01, 46.2, 0.01, 36.7, 0.01], step: 0.22, cutoff: 380, gain: 0.9, hats: false, kick: 64, lead: [311.1, 0.01, 0.01, 0.01, 293.7, 0.01, 0.01, 0.01] },
  /** INTERLUDE 02, the living room: a slow piano in F major, both hands; nothing under it. */
  home: { bass: [], step: 0.42, cutoff: 1800, gain: 1, hats: false, kick: 64, piano: [
    [87.3, 349.2], [174.6], [220, 440], [261.6], [329.6, 523.3], [261.6], [220, 440], [174.6],
    [82.4, 392], [164.8], [196, 523.3], [261.6], [329.6], [261.6, 587.3], [196, 523.3], [164.8],
    [73.4, 440], [146.8], [220, 349.2], [261.6], [349.2, 587.3], [261.6], [220, 523.3], [146.8],
    [58.3, 466.2], [116.5], [174.6, 440], [233.1], [293.7, 349.2], [233.1], [130.8, 392], [164.8, 329.6],
    [87.3, 523.3], [174.6], [220], [261.6, 587.3], [349.2, 659.3], [261.6], [220, 523.3], [174.6, 440],
    [82.4, 523.3], [164.8], [196, 392], [261.6], [329.6, 440], [261.6], [196, 392], [164.8],
    [58.3, 349.2], [116.5], [174.6, 293.7], [233.1], [130.8, 392], [196], [233.1, 329.6], [196],
    [87.3, 349.2], [130.8], [174.6], [220, 261.6], [261.6, 349.2], [], [], [],
  ] },
  /** MEMORIES: few notes, far apart (the choice and the walks); in a recollection a little fuller and warmer. */
  rest: { bass: [], step: 0.62, cutoff: 1400, gain: 1, hats: false, kick: 64, piano: [
    [146.8], [], [220, 293.7], [], [369.9], [], [329.6], [], [123.5], [], [185, 293.7], [], [277.2], [], [], [],
    [98], [], [196, 246.9], [], [293.7], [], [329.6], [], [110], [], [164.8, 220], [], [277.2], [], [], [],
  ] },
  memory: { bass: [], step: 0.44, cutoff: 1800, gain: 1, hats: false, kick: 64, piano: [
    [98, 293.7], [146.8], [196], [246.9, 392], [293.7], [246.9], [196, 369.9], [146.8],
    [92.5, 293.7], [146.8], [220], [277.2, 369.9], [293.7], [220], [185, 329.6], [146.8],
    [82.4, 246.9], [123.5], [196], [246.9, 329.6], [392], [329.6], [246.9, 293.7], [196],
    [110, 277.2], [164.8], [220], [277.2, 329.6], [440], [369.9], [329.6], [277.2],
  ] },
  /** MISSION SELECT: a cool walking bass, the board waiting. */
  mission: { bass: [49, 0.01, 49, 58.3, 0.01, 49, 73.4, 65.4], step: 0.15, cutoff: 640, gain: 0.85, hats: true, kick: 8, lead: [392, 0.01, 0.01, 466.2, 0.01, 440, 0.01, 0.01] },
  // ---- STAGE 03: rust and distance in the yard, a machine's beat inside, heat, and the line that runs away under her
  yard: { bass: [43.7, 0.01, 43.7, 51.9, 0.01, 43.7, 58.3, 0.01], step: 0.18, cutoff: 440, gain: 1, hats: true, kick: 8, lead: [349.2, 0.01, 0.01, 0.01, 311.1, 0.01, 0.01, 261.6] },
  foundry: { bass: [49, 49, 73.4, 49, 49, 58.3, 49, 69.3], step: 0.145, cutoff: 640, gain: 1, hats: true, kick: 4, lead: [392, 0.01, 0.01, 370, 0.01, 0.01, 293.7, 0.01] },
  furnace: { bass: [46.2, 46.2, 46.2, 55, 46.2, 69.3, 61.7, 55], step: 0.15, cutoff: 780, gain: 1.05, hats: true, kick: 4, lead: [370, 0.01, 466.2, 0.01, 440, 0.01, 0.01, 349.2] },
  crusher: { bass: [41.2, 41.2, 82.4, 41.2, 43.7, 41.2, 87.3, 61.7], step: 0.105, cutoff: 900, gain: 1.15, hats: true, kick: 4, lead: [329.6, 349.2, 329.6, 493.9, 329.6, 349.2, 466.2, 440] },
  // ---- STAGE 04: low and uneasy, the beat of something alive under it, never quite where it is expected
  biolab: { bass: [41.2, 0.01, 43.7, 41.2, 0.01, 58.3, 41.2, 38.9], step: 0.148, cutoff: 430, gain: 1.05, hats: true, kick: 64, pulse: [0, 2, 11, 16, 18, 25, 27], lead: [311.1, 0.01, 0.01, 329.6, 0.01, 0.01, 233.1, 0.01] },
  flesh: { bass: [36.7, 36.7, 0.01, 38.9, 36.7, 0.01, 51.9, 49], step: 0.138, cutoff: 360, gain: 1.25, hats: true, kick: 64, pulse: [0, 2, 9, 11, 16, 18, 22, 27, 29], lead: [0.01, 277.2, 0.01, 0.01, 293.7, 0.01, 207.7, 0.01] },
  nerve: { bass: [46.2, 0.01, 46.2, 49, 65.4, 0.01, 46.2, 69.3], step: 0.118, cutoff: 760, gain: 1, hats: true, kick: 64, pulse: [0, 6, 12, 16, 21, 26, 28], lead: [466.2, 0.01, 493.9, 349.2, 0.01, 466.2, 0.01, 329.6] },
  vault: { bass: [38.9, 38.9, 41.2, 0.01, 38.9, 55, 0.01, 58.3], step: 0.128, cutoff: 560, gain: 1.2, hats: true, kick: 64, pulse: [0, 3, 8, 14, 16, 19, 26, 30], lead: [0.01, 0.01, 311.1, 0.01, 293.7, 0.01, 0.01, 220] },
  /** FURNACE: hammering and gleeful, off the beat; then the same running away with itself. */
  ignition: { bass: [41.2, 41.2, 49, 41.2, 61.7, 41.2, 58.3, 49], step: 0.12, cutoff: 980, gain: 1.15, hats: true, kick: 4, lead: [329.6, 392, 0.01, 466.2, 440, 0.01, 392, 370] },
  overheat: { bass: [43.7, 51.9, 43.7, 65.4, 43.7, 61.7, 58.3, 51.9], step: 0.098, cutoff: 1250, gain: 1.2, hats: true, kick: 2, lead: [349.2, 415.3, 523.3, 493.9, 349.2, 523.3, 622.3, 587.3] },
  /** STAGE 02 boss: heavy and swaggering; in his second phase faster, higher and with the lead never resting. */
  victor: { bass: [36.7, 36.7, 43.7, 36.7, 36.7, 55, 51.9, 43.7], step: 0.135, cutoff: 820, gain: 1.15, hats: true, kick: 4, lead: [293.7, 0.01, 349.2, 311.1, 293.7, 0.01, 261.6, 277.2] },
  victor2: { bass: [38.9, 46.2, 38.9, 58.3, 38.9, 46.2, 55, 61.7], step: 0.112, cutoff: 1050, gain: 1.2, hats: true, kick: 2, lead: [311.1, 370, 466.2, 440, 311.1, 370, 554.4, 523.3] },
};

/** Low-pass corner of the output, in the air and with her head under water. */
const OPEN_HZ = 20000, UNDER_WATER_HZ = 620;

/** Seconds the music takes to die away ('bgmFade'). */
const BGM_FADE = 2.6;

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: AudioNode[] = [];
  private ambienceRun = 0;
  /** Everything goes through this low-pass filter: open in the air, nearly closed under water (STAGE 02 명세 41). */
  private filter: BiquadFilterNode | null = null;
  private under = false;
  volume = 0.5;

  /** Must be called from a key handler (user gesture). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC() as AudioContext;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = this.under ? UNDER_WATER_HZ : OPEN_HZ;
    this.master.connect(this.filter);
    this.filter.connect(this.ctx.destination);
  }

  /** Her head is under water: every sound and the music get dull, within a moment. */
  underwater(on: boolean): void {
    if (on === this.under) return;
    this.under = on;
    if (this.ctx && this.filter) this.filter.frequency.setTargetAtTime(on ? UNDER_WATER_HZ : OPEN_HZ, this.ctx.currentTime, on ? 0.06 : 0.12);
  }

  private readonly kit: SoundKit = {
    tone: (freq, t0, dur, gain, type = 'square') => this.kit.sweep(freq, freq, t0, dur, gain, type),
    sweep: (a, b, t0, dur, gain, type = 'square') => {
      const c = this.ctx!, now = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(a, now);
      if (b !== a) o.frequency.exponentialRampToValueAtTime(Math.max(1, b), now + dur);
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(gain, now + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(this.master!); o.start(now); o.stop(now + dur + 0.02);
    },
    noise: (dur, cutoff, gain, delay = 0) => this.noise(dur, cutoff, gain, delay),
    band: (dur, freq, q, gain, delay = 0, rise = 0) => {
      const c = this.ctx!, n = Math.ceil(c.sampleRate * dur), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0), up = Math.max(1, rise * c.sampleRate);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.min(1, i / up) * (1 - i / n);
      const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain * Math.sqrt(q + 1);
      src.connect(f); f.connect(g); g.connect(this.master!); src.start(c.currentTime + delay);
    },
  };

  /** A sound the browser refuses is left out; it never stops the game. */
  play(id: string): void {
    try { this.sound(id); } catch (e) { if (!this.refused.has(id)) { this.refused.add(id); console.error(`sound ${id}`, e); } }
  }
  private refused = new Set<string>();

  private sound(id: string): void {
    const c = this.ctx, m = this.master;
    if (!c || !m) return;
    const now = c.currentTime;
    const tone = (freq: number, t0: number, dur: number, gain: number, type: OscillatorType = 'square') => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(0, now + t0);
      g.gain.linearRampToValueAtTime(gain, now + t0 + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur);
      o.connect(g); g.connect(m);
      o.start(now + t0); o.stop(now + t0 + dur + 0.02);
    };
    switch (id) {
      case 'type': tone(880 + Math.random() * 80, 0, 0.03, 0.025); break;
      case 'confirm': tone(660, 0, 0.06, 0.05); tone(990, 0.04, 0.08, 0.04); break;
      case 'check': tone(784, 0, 0.12, 0.06, 'triangle'); tone(1175, 0.09, 0.22, 0.06, 'triangle'); break;
      case 'menu': tone(520, 0, 0.04, 0.04); break;
      case 'door': this.noise(0.25, 180, 0.12); tone(70, 0, 0.3, 0.08, 'sine'); break;
      case 'title': tone(392, 0, 1.6, 0.05, 'sine'); tone(587, 0.25, 1.6, 0.04, 'sine'); tone(784, 0.5, 1.8, 0.035, 'sine'); break;
      case 'ambience': this.startAmbience(); break;
      case 'ambienceStop': this.stopAmbience(); break;
      // ---- 4th raid opening (오프닝 전면 개편 10–14)
      case 'labAmbience': this.startAmbience(); break;
      case 'impact': this.noise(0.9, 140, 0.5); tone(46, 0, 0.8, 0.22, 'sine'); tone(62, 0.05, 0.5, 0.12, 'sine'); this.noise(0.4, 2400, 0.05); break;
      case 'alarmStart': this.startAlarm(); break;
      case 'alarmStop': this.stopAlarm(); break;
      case 'glass':
        this.noise(0.5, 6000, 0.22);
        for (let i = 0; i < 9; i++) tone(2400 + Math.random() * 2600, 0.02 + i * 0.035, 0.12, 0.025, 'triangle');
        tone(80, 0, 0.3, 0.12, 'sine');
        break;
      case 'hit': this.noise(0.12, 3200, 0.2); tone(180, 0, 0.12, 0.08, 'sawtooth'); break;
      case 'phoneVoice': for (let i = 0; i < 4; i++) tone(240 + Math.random() * 90, i * 0.07, 0.06, 0.02, 'sawtooth'); break;
      case 'phoneMurmur': for (let i = 0; i < 12; i++) tone(200 + Math.random() * 80, 0.1 + i * 0.12, 0.08, 0.012, 'sawtooth'); break;
      case 'phoneDrop': this.noise(0.08, 1800, 0.12); tone(900, 0, 0.04, 0.03); break;
      case 'phoneBreak':
        this.noise(0.18, 2600, 0.25); tone(120, 0, 0.1, 0.1, 'square');
        // the call's beep, cut off short
        tone(1000, 0.16, 0.22, 0.04, 'sine');
        break;
      case 'footsteps': for (let i = 0; i < 6; i++) { this.noise(0.06, 500, 0.06 + i * 0.012, i * 0.16); } break;
      case 'doorOpen': this.noise(0.5, 320, 0.12); tone(110, 0, 0.5, 0.05, 'sawtooth'); tone(220, 0.45, 0.08, 0.04); break;
      case 'bgmStart': this.startBgm('raid'); break;
      case 'bgmStop': this.stopBgm(); break;
      case 'fallReturn': tone(330, 0, 0.08, 0.04, 'triangle'); break;
      case 'fallDeath': tone(220, 0, 0.25, 0.06, 'sawtooth'); tone(110, 0.12, 0.45, 0.06, 'sawtooth'); break;
      // ---- STAGE 01 (승사전자): gimmicks
      case 'conveyor': this.noise(0.08, 260, 0.05); tone(58, 0, 0.08, 0.02, 'sawtooth'); break;
      case 'platform': tone(92, 0, 0.18, 0.018, 'sawtooth'); break;
      case 'crusherWarn': tone(1040, 0, 0.07, 0.035); tone(1040, 0.14, 0.07, 0.035); tone(1040, 0.28, 0.07, 0.035); break;
      case 'crusherHit': this.noise(0.35, 200, 0.4); tone(44, 0, 0.4, 0.2, 'sine'); this.noise(0.1, 2600, 0.06); break;
      case 'electricWarn': for (let i = 0; i < 5; i++) tone(1600 + (i % 2) * 300, i * 0.08, 0.04, 0.015, 'sawtooth'); break;
      case 'electric': this.noise(0.35, 5200, 0.09); tone(60, 0, 0.35, 0.05, 'sawtooth'); tone(2400, 0, 0.12, 0.012, 'square'); break;
      case 'doorClose': this.noise(0.35, 260, 0.14); tone(82, 0, 0.35, 0.07, 'sawtooth'); tone(55, 0.3, 0.2, 0.09, 'sine'); break;
      case 'checkpoint': tone(523, 0, 0.12, 0.05, 'triangle'); tone(784, 0.08, 0.14, 0.05, 'triangle'); tone(1047, 0.16, 0.3, 0.045, 'triangle'); break;
      case 'pickup': tone(660, 0, 0.08, 0.04, 'triangle'); tone(990, 0.06, 0.18, 0.04, 'triangle'); break;
      case 'zoneLock': tone(196, 0, 0.3, 0.06, 'sawtooth'); tone(185, 0.18, 0.4, 0.06, 'sawtooth'); this.noise(0.3, 300, 0.12); break;
      // ---- ceiling-hatch entrance (STAGE 01 피드백 1)
      case 'dropWarn': tone(880, 0, 0.06, 0.03, 'square'); tone(660, 0.08, 0.08, 0.03, 'square'); break;
      case 'hatchOpen': this.noise(0.18, 900, 0.1); tone(140, 0, 0.16, 0.06, 'sawtooth'); tone(320, 0.12, 0.05, 0.04, 'square'); break;
      case 'hatchClose': this.noise(0.12, 700, 0.08); tone(95, 0, 0.12, 0.06, 'sawtooth'); tone(240, 0.08, 0.04, 0.04, 'square'); break;
      case 'enemyLand': this.noise(0.22, 240, 0.22); tone(58, 0, 0.22, 0.12, 'sine'); break;
      case 'enemyIn': this.noise(0.2, 2000, 0.08); tone(330, 0, 0.12, 0.03, 'square'); break;
      case 'zoneClear': tone(392, 0, 0.12, 0.04, 'triangle'); tone(587, 0.1, 0.3, 0.04, 'triangle'); break;
      case 'turretAim': tone(1320, 0, 0.3, 0.012, 'sine'); break;
      case 'turretShot': this.noise(0.08, 3600, 0.1); tone(520, 0, 0.08, 0.04, 'square'); break;
      // ---- boss (AT 구동 방어 시스템)
      case 'bossBoot': tone(40, 0, 1.6, 0.12, 'sawtooth'); tone(80, 0.4, 1.4, 0.06, 'sawtooth'); tone(160, 0.9, 1.0, 0.04, 'square'); this.noise(0.6, 400, 0.12, 0.2); break;
      case 'bossWindup': tone(110, 0, 0.45, 0.06, 'sawtooth'); tone(220, 0.15, 0.35, 0.03, 'sawtooth'); break;
      case 'bossArm': this.noise(0.4, 220, 0.5); tone(38, 0, 0.5, 0.25, 'sine'); break;
      case 'bossCharge': this.noise(0.7, 600, 0.18); tone(70, 0, 0.7, 0.08, 'sawtooth'); break;
      case 'bossShot': tone(880, 0, 0.12, 0.04, 'square'); tone(440, 0.02, 0.1, 0.03, 'sawtooth'); break;
      case 'bossHit': this.noise(0.08, 4200, 0.12); tone(260, 0, 0.06, 0.04, 'square'); break;
      case 'bossOverload': for (let i = 0; i < 10; i++) tone(200 + i * 70, i * 0.08, 0.1, 0.03, 'sawtooth'); this.noise(0.9, 900, 0.2, 0.1); break;
      case 'bossShock': this.noise(0.6, 1600, 0.35); tone(50, 0, 0.6, 0.2, 'sine'); break;
      case 'bossBoom': this.noise(0.5, 700, 0.3); tone(60, 0, 0.4, 0.15, 'sine'); break;
      case 'bossDestroy': this.noise(1.6, 300, 0.6); tone(36, 0, 1.6, 0.3, 'sine'); tone(300, 0, 1.2, 0.03, 'sawtooth'); break;
      case 'bossPowerDown': { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(320, now); o.frequency.exponentialRampToValueAtTime(30, now + 1.4); g.gain.setValueAtTime(0.05, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5); o.connect(g); g.connect(m); o.start(now); o.stop(now + 1.6); break; }
      case 'broadcast': tone(988, 0, 0.12, 0.03, 'sine'); tone(784, 0.14, 0.2, 0.03, 'sine'); break;
      // ---- story
      case 'neckSnap': this.noise(0.05, 3000, 0.25); tone(140, 0, 0.05, 0.06, 'square'); break;
      case 'bodyFall': this.noise(0.25, 300, 0.25); tone(70, 0, 0.2, 0.08, 'sine'); break;
      case 'grab': this.noise(0.1, 1200, 0.1); break;
      case 'typing': for (let i = 0; i < 8; i++) { this.noise(0.025, 3800, 0.05, i * 0.07 + Math.random() * 0.03); } break;
      case 'dataAccess': tone(1200, 0, 0.06, 0.03, 'square'); tone(1600, 0.08, 0.06, 0.03, 'square'); tone(2000, 0.16, 0.12, 0.03, 'square'); break;
      case 'searchDone': tone(660, 0, 0.1, 0.03, 'sine'); tone(440, 0.12, 0.3, 0.03, 'sine'); break;
      case 'docClose': tone(500, 0, 0.05, 0.025, 'square'); break;
      case 'stageClear': tone(523, 0, 1.4, 0.04, 'sine'); tone(659, 0.3, 1.4, 0.035, 'sine'); tone(784, 0.6, 1.6, 0.03, 'sine'); tone(1047, 0.9, 2.0, 0.025, 'sine'); break;
      case 'serverHum': this.startHum(); break;
      case 'serverHumStop': this.stopHum(); break;
      case 'bgmStage': this.startBgm('stage'); break;
      case 'bgmProduction': this.startBgm('production'); break;
      case 'bgmPower': this.startBgm('power'); break;
      case 'bgmBoss': this.startBgm('boss'); break;
      case 'bgmData': this.startBgm('data'); break;
      // ---- INTERLUDE 01 (office / hallway / bar); all generated, nothing taken from other games
      case 'paper': this.noise(0.14, 3400, 0.05); this.noise(0.1, 2200, 0.04, 0.09); break;
      case 'envelope': this.noise(0.18, 2600, 0.06); tone(260, 0.12, 0.05, 0.02, 'triangle'); break;
      case 'glassSet': tone(2093, 0, 0.18, 0.025, 'sine'); tone(3136, 0, 0.1, 0.012, 'sine'); this.noise(0.04, 1800, 0.05); break;
      case 'chairStand': this.noise(0.3, 240, 0.1); tone(98, 0.02, 0.22, 0.03, 'sawtooth'); break;
      case 'cash': this.noise(0.08, 4200, 0.04); this.noise(0.08, 3800, 0.035, 0.07); break;
      case 'sigh': this.noise(0.7, 900, 0.035); break;
      case 'barAmbience': this.startAmbience(); break;
      case 'bgmBar': this.startBgm('bar'); break;
      // ---- STAGE 02 (밤의 항구)
      case 'bgmHarbor': this.startBgm('harbor'); break;
      case 'bgmPassage': this.startBgm('passage'); break;
      case 'bgmCrane': this.startBgm('crane'); break;
      case 'bgmFlooded': this.startBgm('flooded'); break;
      case 'bgmShip': this.startBgm('ship'); break;
      case 'bgmControl': this.startBgm('control'); break;
      case 'bgmVictor': this.startBgm('victor'); break;
      case 'bgmVictor2': this.startBgm('victor2'); break;
      case 'bgmFade': this.bgmFadeAt = c.currentTime; break;
      case 'seaAmbience': this.startAmbience('sea'); break;
      case 'deepAmbience': this.startAmbience('deep'); break;
      case 'bgmHome': this.startBgm('home'); break;
      case 'tapeAmbience': this.startAmbience('tape'); break;
      case 'wardAmbience': this.startAmbience('ward'); break;
      case 'rangeAmbience': this.startAmbience('range'); break;
      case 'pierAmbience': this.startAmbience('pier'); break;
      case 'peakAmbience': this.startAmbience('peak'); break;
      case 'duckOn': this.duck(0.22); break;
      case 'duckOff': this.duck(1); break;
      case 'bgmRest': this.startBgm('rest'); break;
      case 'bgmMemory': this.startBgm('memory'); break;
      case 'muffleOn': this.underwater(true); break;
      case 'muffleOff': this.underwater(false); break;
      case 'hullAmbience': this.startAmbience('hull'); break;
      case 'bgmYard': this.startBgm('yard'); break;
      case 'bgmFoundry': this.startBgm('foundry'); break;
      case 'bgmFurnace': this.startBgm('furnace'); break;
      case 'bgmIgnition': this.startBgm('ignition'); break;
      case 'bgmOverheat': this.startBgm('overheat'); break;
      case 'bgmCrusher': this.startBgm('crusher'); break;
      case 'yardAmbience': this.startAmbience('yard'); break;
      case 'plantAmbience': this.startAmbience('plant'); break;
      case 'furnaceAmbience': this.startAmbience('furnace'); break;
      case 'bgmBiolab': this.startBgm('biolab'); break;
      case 'bgmFlesh': this.startBgm('flesh'); break;
      case 'bgmNerve': this.startBgm('nerve'); break;
      case 'bgmVault': this.startBgm('vault'); break;
      case 'biolabAmbience': this.startAmbience('biolab'); break;
      case 'bgmMission': this.startBgm('mission'); break;
      default: (HARBOR_SOUNDS[id] ?? FOUNDRY_SOUNDS[id] ?? BIOLAB_SOUNDS[id] ?? ATTR_SOUNDS[id])?.(this.kit); break;
    }
  }

  private noise(dur: number, cutoff: number, gain: number, delay = 0): void {
    const c = this.ctx!, m = this.master!;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(m);
    src.start(c.currentTime + delay);
  }

  private alarm: number | null = null;
  /** Facility alarm: a two-tone siren every 0.9 s until stopped (quiet, under the BGM). */
  private startAlarm(): void {
    if (this.alarm !== null) return;
    const beep = () => {
      const c = this.ctx, m = this.master;
      if (!c || !m) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(740, c.currentTime);
      o.frequency.linearRampToValueAtTime(560, c.currentTime + 0.4);
      g.gain.setValueAtTime(0.018, c.currentTime); g.gain.linearRampToValueAtTime(0, c.currentTime + 0.45);
      o.connect(g); g.connect(m); o.start(); o.stop(c.currentTime + 0.5);
    };
    beep();
    this.alarm = window.setInterval(beep, 900);
  }

  private stopAlarm(): void {
    if (this.alarm !== null) window.clearInterval(this.alarm);
    this.alarm = null;
  }

  private bgm: number | null = null;
  private bgmStyle = '';
  private bgmStep = 0;
  /** The music has been dying away since this time (null: full). */
  private bgmFadeAt: number | null = null;
  /**
   * Generated BGM: a bass ostinato with hats, scheduled a bar ahead. One style plays at a time; asking
   * for another style switches. 'raid' is the opening's battle loop (unchanged); STAGE 01 adds
   * stage / production / power / boss / data (data: hats off, slow and sparse).
   */
  private startBgm(style: string): void {
    if (this.bgm !== null && this.bgmStyle === style) return;
    this.stopBgm();
    this.bgmStyle = style;
    if (BGM_STYLES[style]?.piano) this.bgmStep = 0; // a tune, from its beginning
    const st = BGM_STYLES[style] ?? BGM_STYLES.raid;
    const bass = st.bass;
    const stepDur = st.step;
    let next = this.ctx ? this.ctx.currentTime + 0.05 : 0;
    const schedule = () => {
      const c = this.ctx, m = this.master;
      if (!c || !m) return;
      if (next < c.currentTime) next = c.currentTime + 0.05; // after a hidden tab: no burst of late notes
      while (next < c.currentTime + 0.4) {
        const level = this.bgmFadeAt === null ? 1 : 1 - (next - this.bgmFadeAt) / BGM_FADE;
        if (level <= 0.02) { this.stopBgm(); return; }
        if (st.piano) {
          for (const f of st.piano[this.bgmStep++ % st.piano.length]) this.piano(f, next, 0.05 * level);
          next += stepDur;
          continue;
        }
        const i = this.bgmStep++ % 32;
        const f = bass[Math.floor(i / 2) % bass.length] * 1;
        if (i % 2 === 0 && f > 20) {
          const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = st.cutoff;
          g.gain.setValueAtTime(0.05 * st.gain * level, next); g.gain.exponentialRampToValueAtTime(0.0001, next + stepDur * 1.8);
          o.connect(lp); lp.connect(g); g.connect(m); o.start(next); o.stop(next + stepDur * 2);
        }
        if (st.lead && i % 4 === 0 && st.lead[(i / 4) % st.lead.length] > 20) { // thin lead pulse (boss / power)
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'square'; o.frequency.value = st.lead[(i / 4) % st.lead.length];
          g.gain.setValueAtTime(0.012 * level, next); g.gain.exponentialRampToValueAtTime(0.0001, next + stepDur * 3);
          o.connect(g); g.connect(m); o.start(next); o.stop(next + stepDur * 3.2);
        }
        if (!st.hats) { next += stepDur; continue; }
        // hat
        const len = Math.ceil(c.sampleRate * 0.03);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
        const src = c.createBufferSource(), hp = c.createBiquadFilter(), hg = c.createGain();
        src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 6000; hg.gain.value = (i % 4 === 2 ? 0.03 : 0.012) * level;
        src.connect(hp); hp.connect(hg); hg.connect(m); src.start(next);
        if (st.pulse ? st.pulse.includes(i) : i % st.kick === 0) { // kick
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(120, next); o.frequency.exponentialRampToValueAtTime(40, next + 0.12);
          g.gain.setValueAtTime(0.12 * level, next); g.gain.exponentialRampToValueAtTime(0.0001, next + 0.15);
          o.connect(g); g.connect(m); o.start(next); o.stop(next + 0.2);
        }
        next += stepDur;
      }
    };
    schedule();
    this.bgm = window.setInterval(schedule, 100);
  }

  /** One soft piano note: a struck string and its first overtones, each dying sooner than the one below. */
  private piano(f: number, at: number, gain: number): void {
    const c = this.ctx!, lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(3200, f * 7), at); lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.6), at + 1.2);
    lp.connect(this.master!);
    for (const [k, v, dur] of [[1, 1, 2.6], [2.002, 0.34, 1.5], [3.006, 0.13, 0.8], [4.02, 0.06, 0.4]]) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = f * k;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain * v, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      o.connect(g); g.connect(lp); o.start(at); o.stop(at + dur + 0.05);
    }
  }

  private stopBgm(): void {
    if (this.bgm !== null) window.clearInterval(this.bgm);
    this.bgm = null;
    this.bgmFadeAt = null;
    this.bgmStyle = '';
  }

  private hum: AudioNode[] = [];
  /** Server-room hum (data room, post-boss quiet): two low sines and a little filtered air. */
  private startHum(): void {
    const c = this.ctx, m = this.master;
    if (!c || !m || this.hum.length) return;
    const a = c.createOscillator(), b = c.createOscillator(), g = c.createGain();
    a.type = 'sine'; a.frequency.value = 60; b.type = 'sine'; b.frequency.value = 180.5;
    g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(0.02, c.currentTime + 1.5);
    a.connect(g); b.connect(g); g.connect(m); a.start(); b.start();
    this.hum = [a, b, g];
  }

  private stopHum(): void {
    for (const n of this.hum) { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* not a source */ } n.disconnect(); }
    this.hum = [];
  }

  /** Everything looping stops (leaving a stage / going back to the menu). */
  stopAll(): void {
    this.stopAmbience();
    this.stopAlarm();
    this.stopBgm();
    this.stopHum();
    this.underwater(false);
  }

  /** Noise, 4 s, looped: a low rumble, or an even hiss. */
  private rumble(hiss = false): AudioBufferSourceNode {
    const c = this.ctx!, len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const v = Math.random() * 2 - 1; last = last * 0.985 + v * 0.015; d[i] = hiss ? v : last * 4; }
    const src = c.createBufferSource();
    src.buffer = buf; src.loop = true;
    return src;
  }

  /** What a place sounds like. 'city' (warehouse, office, bar): low filtered noise and a faint fluorescent hum;
   * the harbour's beds are data (HarborSounds.ts). One at a time. */
  private startAmbience(kind: AmbienceKind = 'city'): void {
    const c = this.ctx!, m = this.master!;
    if (this.ambience.length) return;
    if (kind !== 'city') { this.startBed(kind); return; }
    const src = this.rumble();
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(0.22, c.currentTime + 2);
    src.connect(f); f.connect(g); g.connect(m); src.start();
    const hum = c.createOscillator(); hum.type = 'sine'; hum.frequency.value = 120;
    const hg = c.createGain(); hg.gain.value = 0.006;
    hum.connect(hg); hg.connect(m); hum.start();
    this.ambience = [src, g, hum, hg];
  }

  private startBed(kind: Exclude<AmbienceKind, 'city'>): void {
    const c = this.ctx!, m = this.master!, bed = AMBIENCES[kind], run = ++this.ambienceRun;
    const out = c.createGain();
    out.gain.setValueAtTime(0, c.currentTime); out.gain.linearRampToValueAtTime(1, c.currentTime + 1.5);
    out.connect(m);
    this.ambience = [out];
    for (const n of bed.noise) {
      const src = this.rumble(n.type === 'highpass'), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), deep = c.createGain();
      f.type = n.type; f.frequency.value = n.freq; g.gain.value = n.gain;
      lfo.frequency.value = n.swell; deep.gain.value = n.gain * n.depth;
      src.connect(f); f.connect(g); g.connect(out); lfo.connect(deep); deep.connect(g.gain);
      src.start(); lfo.start();
      this.ambience.push(src, f, g, lfo, deep);
    }
    for (const [hz, gain] of bed.hum) {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.value = hz; g.gain.value = gain;
      o.connect(g); g.connect(out); o.start();
      this.ambience.push(o, g);
    }
    for (const e of bed.now) { // now and then, as long as this bed is the one playing
      const wait = (): void => { window.setTimeout(() => { if (run !== this.ambienceRun) return; if (!document.hidden) e.play(this.kit); wait(); }, (e.min + Math.random() * (e.max - e.min)) * 1000); };
      wait();
    }
  }

  /** The place goes quiet around a memory, and comes back. */
  private duck(to: number): void {
    const out = this.ambience[0];
    if (this.ctx && out instanceof GainNode) { out.gain.cancelScheduledValues(this.ctx.currentTime); out.gain.setTargetAtTime(to, this.ctx.currentTime, 0.7); }
  }

  private stopAmbience(): void {
    this.ambienceRun++;
    for (const n of this.ambience) { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* not a source */ } n.disconnect(); }
    this.ambience = [];
  }
}
