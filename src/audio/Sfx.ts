/**
 * Small WebAudio synth for the opening / tutorial (오프닝·튜토리얼 명세 3, 7, 10).
 * The project had no sound system before this; every sound here is generated
 * (no audio files). Browser only; created after the first key press (autoplay
 * rules). Unknown ids are ignored.
 */
export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: AudioNode[] = [];
  volume = 0.5;

  /** Must be called from a key handler (user gesture). */
  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC() as AudioContext;
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(this.ctx.destination);
  }

  play(id: string): void {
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
      case 'bgmStart': this.startBgm(); break;
      case 'bgmStop': this.stopBgm(); break;
      case 'fallReturn': tone(330, 0, 0.08, 0.04, 'triangle'); break;
      case 'fallDeath': tone(220, 0, 0.25, 0.06, 'sawtooth'); tone(110, 0.12, 0.45, 0.06, 'sawtooth'); break;
      default: break;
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
  private bgmStep = 0;
  /** Battle BGM: a generated bass ostinato with hats, scheduled a bar ahead. */
  private startBgm(): void {
    if (this.bgm !== null) return;
    const bass = [55, 55, 65.4, 55, 73.4, 55, 65.4, 49];
    const stepDur = 0.16;
    let next = this.ctx ? this.ctx.currentTime + 0.05 : 0;
    const schedule = () => {
      const c = this.ctx, m = this.master;
      if (!c || !m) return;
      if (next < c.currentTime) next = c.currentTime + 0.05; // after a hidden tab: no burst of late notes
      while (next < c.currentTime + 0.4) {
        const i = this.bgmStep++ % 32;
        const f = bass[Math.floor(i / 2) % bass.length] * 1;
        if (i % 2 === 0) {
          const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
          o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 520;
          g.gain.setValueAtTime(0.05, next); g.gain.exponentialRampToValueAtTime(0.0001, next + stepDur * 1.8);
          o.connect(lp); lp.connect(g); g.connect(m); o.start(next); o.stop(next + stepDur * 2);
        }
        // hat
        const len = Math.ceil(c.sampleRate * 0.03);
        const buf = c.createBuffer(1, len, c.sampleRate);
        const d = buf.getChannelData(0);
        for (let k = 0; k < len; k++) d[k] = (Math.random() * 2 - 1) * (1 - k / len);
        const src = c.createBufferSource(), hp = c.createBiquadFilter(), hg = c.createGain();
        src.buffer = buf; hp.type = 'highpass'; hp.frequency.value = 6000; hg.gain.value = i % 4 === 2 ? 0.03 : 0.012;
        src.connect(hp); hp.connect(hg); hg.connect(m); src.start(next);
        if (i % 8 === 0) { // kick
          const o = c.createOscillator(), g = c.createGain();
          o.type = 'sine'; o.frequency.setValueAtTime(120, next); o.frequency.exponentialRampToValueAtTime(40, next + 0.12);
          g.gain.setValueAtTime(0.12, next); g.gain.exponentialRampToValueAtTime(0.0001, next + 0.15);
          o.connect(g); g.connect(m); o.start(next); o.stop(next + 0.2);
        }
        next += stepDur;
      }
    };
    schedule();
    this.bgm = window.setInterval(schedule, 100);
  }

  private stopBgm(): void {
    if (this.bgm !== null) window.clearInterval(this.bgm);
    this.bgm = null;
  }

  /** Everything looping stops (leaving a stage / going back to the menu). */
  stopAll(): void {
    this.stopAmbience();
    this.stopAlarm();
    this.stopBgm();
  }

  /** Warehouse / city ambience: low filtered noise (traffic, wind) and a faint fluorescent hum. */
  private startAmbience(): void {
    const c = this.ctx!, m = this.master!;
    if (this.ambience.length) return;
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = last * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = last * 4; }
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(0.22, c.currentTime + 2);
    src.connect(f); f.connect(g); g.connect(m); src.start();
    const hum = c.createOscillator(); hum.type = 'sine'; hum.frequency.value = 120;
    const hg = c.createGain(); hg.gain.value = 0.006;
    hum.connect(hg); hg.connect(m); hum.start();
    this.ambience = [src, g, hum, hg];
  }

  private stopAmbience(): void {
    for (const n of this.ambience) { try { (n as AudioScheduledSourceNode).stop?.(); } catch { /* not a source */ } n.disconnect(); }
    this.ambience = [];
  }
}
