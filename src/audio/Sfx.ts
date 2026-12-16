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
      default: break;
    }
  }

  private noise(dur: number, cutoff: number, gain: number): void {
    const c = this.ctx!, m = this.master!;
    const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = buf; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(m);
    src.start();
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
