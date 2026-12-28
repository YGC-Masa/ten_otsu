import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

/**
 * Sound-effects-only Japanese-flavored Web Audio synthesizer.
 * Zero startup blocking, zero BGM (per explicit user request), instant unlock on first gesture.
 */
class SfxEngine {
  private audio: AudioManager;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0,
      sfxVolume: 0.85,
      muteStorageKey: 'ayame_naginata_mute',
    });
  }

  public unlock(): void {
    this.audio.unlock();
    const ctx = this.audio.context;
    if (ctx && !this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.5);
      const buf = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
  }

  public isMuted(): boolean {
    return this.audio.isMuted();
  }

  public toggleMute(): boolean {
    this.unlock();
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    return next;
  }

  private getBus(): { ctx: AudioContext; out: GainNode } | null {
    if (this.audio.isMuted()) return null;
    this.unlock();
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out) return null;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return { ctx, out };
  }

  /** Crisp naginata slash + golden blade ring */
  public playSlash(combo = 1): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    // 1. Air whoosh (bandpass noise sweep)
    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(420, t + 0.14);
      filter.Q.value = 1.8;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.45, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      src.connect(filter).connect(gain).connect(out);
      src.start(t);
      src.stop(t + 0.17);
    }

    // 2. Metallic blade shimmer (higher pitch with combo)
    const pitchMult = 1 + Math.min(combo, 10) * 0.035;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1180 * pitchMult, t);
    osc.frequency.exponentialRampToValueAtTime(520 * pitchMult, t + 0.12);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);

    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.14);
  }

  /** Obstacle cleave impact (crisp bamboo/wood snap + pentatonic chime) */
  public playCleave(combo = 1): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    // Crisp wood/bamboo snap
    const snap = ctx.createOscillator();
    snap.type = 'square';
    snap.frequency.setValueAtTime(240, t);
    snap.frequency.exponentialRampToValueAtTime(75, t + 0.08);
    const snapG = ctx.createGain();
    snapG.gain.setValueAtTime(0.24, t);
    snapG.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    snap.connect(snapG).connect(out);
    snap.start(t);
    snap.stop(t + 0.1);

    // Pentatonic koto-like success ping (D5, E5, G5, A5, B5, D6)
    const scale = [587.33, 659.25, 783.99, 880.0, 987.77, 1174.66];
    const freq = scale[Math.min(Math.max(0, combo - 1), scale.length - 1)];
    const bell = ctx.createOscillator();
    bell.type = 'sine';
    bell.frequency.setValueAtTime(freq, t);
    const bellG = ctx.createGain();
    bellG.gain.setValueAtTime(0.18, t);
    bellG.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    bell.connect(bellG).connect(out);
    bell.start(t);
    bell.stop(t + 0.24);
  }

  /** Pole-vault: butt-end plant thud + agile upward vault swoosh */
  public playVault(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    // Ground plant thud
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(160, t);
    thud.frequency.exponentialRampToValueAtTime(52, t + 0.09);
    const thudG = ctx.createGain();
    thudG.gain.setValueAtTime(0.35, t);
    thudG.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    thud.connect(thudG).connect(out);
    thud.start(t);
    thud.stop(t + 0.11);

    // Rising airy flip swoosh
    const swoop = ctx.createOscillator();
    swoop.type = 'triangle';
    swoop.frequency.setValueAtTime(320, t + 0.03);
    swoop.frequency.exponentialRampToValueAtTime(860, t + 0.22);
    const swoopG = ctx.createGain();
    swoopG.gain.setValueAtTime(0.001, t + 0.03);
    swoopG.gain.linearRampToValueAtTime(0.2, t + 0.08);
    swoopG.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
    swoop.connect(swoopG).connect(out);
    swoop.start(t + 0.03);
    swoop.stop(t + 0.26);
  }

  /** Low slide swoosh */
  public playSlide(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(320, t + 0.26);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);

      src.connect(filter).connect(gain).connect(out);
      src.start(t);
      src.stop(t + 0.3);
    }
  }

  /** Mid-air spin slash airtime extension */
  public playAirSpin(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.exponentialRampToValueAtTime(1320, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.2);

    this.playSlash(3);
  }

  /** Metallic roof-tile deflection clash (kinn!) */
  public playDeflect(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    const freqs = [1480, 2240, 3120];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.22);
      const g = ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.12, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  /** Trip / stumble + naginata stab */
  public playTrip(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    // Low thud
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.22);

    // Delayed naginata stab into stone
    const stab = ctx.createOscillator();
    stab.type = 'triangle';
    stab.frequency.setValueAtTime(620, t + 0.14);
    stab.frequency.exponentialRampToValueAtTime(220, t + 0.24);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, t + 0.14);
    sg.gain.linearRampToValueAtTime(0.24, t + 0.15);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    stab.connect(sg).connect(out);
    stab.start(t + 0.14);
    stab.stop(t + 0.28);
  }

  /** Countdown hyoushigi wooden clapper (isGo = final taiko + bell) */
  public playCountdown(isGo = false): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    if (!isGo) {
      // Hyoushigi clack
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1250, t);
      osc.frequency.exponentialRampToValueAtTime(780, t + 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.09);
    } else {
      // Taiko drum + bright Japanese bell
      const drum = ctx.createOscillator();
      drum.type = 'sine';
      drum.frequency.setValueAtTime(140, t);
      drum.frequency.exponentialRampToValueAtTime(48, t + 0.28);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(0.45, t);
      dg.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      drum.connect(dg).connect(out);
      drum.start(t);
      drum.stop(t + 0.34);

      [587.33, 880.0, 1174.66].forEach((f, i) => {
        const bell = ctx.createOscillator();
        bell.type = 'sine';
        bell.frequency.setValueAtTime(f, t + i * 0.03);
        const bg = ctx.createGain();
        bg.gain.setValueAtTime(0.18, t + i * 0.03);
        bg.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        bell.connect(bg).connect(out);
        bell.start(t + i * 0.03);
        bell.stop(t + 0.48);
      });
    }
  }

  /** Dramatic Cut-in koto arpeggio + tsuzumi */
  public playCutIn(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    // Tsuzumi strike
    const drum = ctx.createOscillator();
    drum.type = 'sine';
    drum.frequency.setValueAtTime(220, t);
    drum.frequency.exponentialRampToValueAtTime(95, t + 0.16);
    const dg = ctx.createGain();
    dg.gain.setValueAtTime(0.38, t);
    dg.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    drum.connect(dg).connect(out);
    drum.start(t);
    drum.stop(t + 0.22);

    // Japanese Hirajoshi-inspired koto sweep
    const notes = [440, 493.88, 587.33, 659.25, 880, 987.77, 1174.66];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = t + 0.04 + i * 0.045;
      osc.frequency.setValueAtTime(f, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.35);
      osc.connect(g).connect(out);
      osc.start(st);
      osc.stop(st + 0.38);
    });
  }

  /** Goal celebratory fanfare */
  public playGoal(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    const melody = [
      { f: 587.33, d: 0.0 },
      { f: 783.99, d: 0.11 },
      { f: 880.0, d: 0.22 },
      { f: 1174.66, d: 0.34 },
      { f: 1567.98, d: 0.48 },
    ];
    melody.forEach(({ f, d }) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = t + d;
      osc.frequency.setValueAtTime(f, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.45);
      osc.connect(g).connect(out);
      osc.start(st);
      osc.stop(st + 0.48);
    });
  }

  /** Subtle UI tap chime */
  public playUiTap(): void {
    const bus = this.getBus();
    if (!bus) return;
    const { ctx, out } = bus;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1174.66, t + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(g).connect(out);
    osc.start(t);
    osc.stop(t + 0.11);
  }
}

export const sfx = new SfxEngine();
