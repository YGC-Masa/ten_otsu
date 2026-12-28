import { createAudio } from '@pillowfort/web-kit/audio';
import type { HitPart } from './types';

// Intentionally NO background music (音楽なし) as requested.
// Only crisp, subtle procedural kyudo sound effects connected to @pillowfort/web-kit/audio sfxGain.
export class KyudoSfx {
  private audio = createAudio({
    bgmVolume: 0,
    sfxVolume: 0.72,
    muteStorageKey: 'yozora_kyudo_muted',
  });
  private noiseBuffer: AudioBuffer | null = null;
  private lastDrawTick = 0;

  public unlock(): void {
    this.audio.unlock();
    this.ensureNoiseBuffer();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public toggleMute(): boolean {
    this.audio.toggleMute();
    return this.audio.isMuted();
  }

  public dispose(): void {
    this.audio.dispose();
  }

  private ensureNoiseBuffer(): AudioBuffer | null {
    const ctx = this.audio.context;
    if (!ctx) return null;
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.6);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public playUiClick(): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(990, now + 0.045);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playFocusToggle(focused: boolean): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(focused ? 440 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(focused ? 660 : 410, now + 0.1);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playHeartMeteor(): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const now = ctx.currentTime;

    // 1. Descending-to-rising luminous meteor whoosh sweep
    const buf = this.ensureNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2400, now);
      filter.frequency.exponentialRampToValueAtTime(680, now + 0.48);
      filter.Q.value = 2.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.16, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      src.connect(filter);
      filter.connect(g);
      g.connect(out);
      src.start(now);
      src.stop(now + 0.56);
    }

    // 2. Sparkling golden stardust bell cascade at meteor impact (~0.48s)
    const notes = [880, 1174.66, 1318.51, 1760, 2093.0, 2637.02];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + 0.46 + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.13 - i * 0.014, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.65);
      osc.connect(g);
      g.connect(out);
      osc.start(t);
      osc.stop(t + 0.66);
    });
  }

  public playDrawCreak(tension: number): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const nowMs = performance.now();
    if (nowMs - this.lastDrawTick < 110) return;
    this.lastDrawTick = nowMs;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const baseFreq = 110 + tension * 95;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.linearRampToValueAtTime(baseFreq * 1.08, now + 0.045);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340 + tension * 260;
    filter.Q.value = 3.2;

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  /** Traditional kyudo bowstring twang (弦音) + arrow air whoosh */
  public playRelease(tension: number): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const now = ctx.currentTime;

    // 1. Taut string twang
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = 185 + tension * 140;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(78 + tension * 25, now + 0.22);
    gain.gain.setValueAtTime(0.24 + tension * 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.27);

    // 2. Crisp bamboo snap / air whoosh
    const buf = this.ensureNoiseBuffer();
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600 + tension * 1200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.24);
      filter.Q.value = 1.4;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.20 + tension * 0.14, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now);
      src.stop(now + 0.26);
    }
  }

  public playHit(part: HitPart): void {
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || this.audio.isMuted()) return;
    const now = ctx.currentTime;

    // Base impact thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(part === 'miss' ? 95 : 155, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    thudGain.gain.setValueAtTime(part === 'miss' ? 0.18 : 0.26, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    thud.connect(thudGain);
    thudGain.connect(out);
    thud.start(now);
    thud.stop(now + 0.17);

    if (part === 'miss') return;

    // Part-specific Japanese chime / resonance
    if (part === 'heart') {
      // Resonant celebratory bell chime + golden meteor cascade
      [587.33, 880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18 - i * 0.03, t);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.55);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.56);
      });
      this.playHeartMeteor();
    } else if (part === 'apple') {
      // Crisp bright pop + high chime
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(784, now);
      osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.14);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.34);
    } else if (part === 'head') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, now);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      // Torso straw hit: crisp wood/straw rustle
      const buf = this.ensureNoiseBuffer();
      if (buf) {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const f = ctx.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 950;
        f.Q.value = 1.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        src.connect(f);
        f.connect(g);
        g.connect(out);
        src.start(now);
        src.stop(now + 0.13);
      }
    }
  }
}
