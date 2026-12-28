import { createAudio, AudioManager } from '@pillowfort/web-kit/audio';

/**
 * Tactile paper & wood procedural SFX (NO background music per creator spec).
 * Uses @pillowfort/web-kit/audio so unlock, mute persistence, and sfxGain bus work cleanly.
 */
export class StudySfx {
  private audio: AudioManager;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0,
      sfxVolume: 0.9,
      muteStorageKey: 'ai_bookshelf_muted_v1',
    });
  }

  public unlock(): void {
    this.audio.unlock();
    this.ensureNoiseBuffer();
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public toggleMute(): boolean {
    this.unlock();
    return this.audio.toggleMute();
  }

  private getBus(): { ctx: AudioContext; out: GainNode } | null {
    if (this.audio.isMuted()) return null;
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.ensureNoiseBuffer();
    return { ctx, out };
  }

  private ensureNoiseBuffer(): void {
    const ctx = this.audio.context;
    if (!ctx || this.noiseBuffer) return;
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  /** Soft fountain-pen / wood button tap */
  public playUiTap(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /** Crisp paper slide + warm wooden thud when a book snaps into the shelf */
  public playShelfSnap(slotIndex: number): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    // 1. Paper swish (bandpass filtered noise)
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200 + (slotIndex % 10) * 90, now);
      filter.Q.setValueAtTime(1.6, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.18, now + 0.015);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 0.25, 0.085);
    }

    // 2. Warm wooden "spoko / ton" thud
    const basePitch = 155 + (slotIndex % 10) * 14;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(basePitch * 1.45, now + 0.018);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.72, now + 0.095);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.setValueAtTime(0.28, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now + 0.015);
    osc.stop(now + 0.12);
  }

  /** Paper rustle + light wooden pull when removing a book from the shelf */
  public playBookPull(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1400, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 0.2, 0.12);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.085);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  /** Light, snappy paper-over-hardcover slide when cycling a Chaos stack */
  public playBookSlide(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1750, now);
      bp.frequency.exponentialRampToValueAtTime(2900, now + 0.08);
      bp.Q.setValueAtTime(2.1, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.2, now + 0.015);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      src.start(now, Math.random() * 0.25, 0.11);
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(310, now + 0.035);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.setValueAtTime(0.11, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now + 0.032);
    osc.stop(now + 0.1);
  }

  /** Dramatic tumbling books & wooden crash ("ガッシャーン！") */
  public playCrash(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    // Cascading wooden clatters
    const hits = [0, 0.045, 0.09, 0.14, 0.21, 0.28, 0.36];
    hits.forEach((offset, idx) => {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sawtooth';
      const f = 135 + ((idx * 53) % 140);
      osc.frequency.setValueAtTime(f * 1.3, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(55, f * 0.45), t + 0.11);

      const amp = Math.max(0.06, 0.24 - idx * 0.025);
      gain.gain.setValueAtTime(amp, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(950, t);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.13);
    });

    // Paper flutter burst
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1600, now);
      bp.frequency.exponentialRampToValueAtTime(750, now + 0.42);
      bp.Q.setValueAtTime(0.9, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.32, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      src.connect(bp);
      bp.connect(nGain);
      nGain.connect(out);
      src.start(now, 0, 0.48);
    }
  }

  /** Crisp woodblock tick for 3, 2, 1 and resonant wooden chime for GO */
  public playCountdown(step: 3 | 2 | 1 | 0): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    if (step === 0) {
      // GO! crisp double wood-chime
      [587.33, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.03);
        gain.gain.setValueAtTime(0.24, now + i * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.03 + 0.24);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now + i * 0.03);
        osc.stop(now + i * 0.03 + 0.26);
      });
      return;
    }

    // Woodblock tick
    const freq = step === 3 ? 440 : step === 2 ? 493.88 : 554.37;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.075);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Warm wooden marimba/chime flourish when all books are in exact target order */
  public playClear(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }
}
