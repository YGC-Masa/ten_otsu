import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

/**
 * Pure SE audio engine for Momo's livestream reaction time attack (NO BGM).
 * Uses @pillowfort/web-kit/audio's shared AudioContext & sfxGain for gesture unlock and mute persistence.
 */
class IdolAudioEngine {
  private manager: AudioManager | null = null;
  private fallbackMuted = false;
  private noiseBuffer: AudioBuffer | null = null;

  constructor() {
    try {
      this.manager = createAudio({
        bgmVolume: 0,
        sfxVolume: 0.9,
        muteStorageKey: 'momo_stream_reaction_mute',
      });
    } catch {
      this.manager = null;
    }

    // Ensure iOS Safari unlocks Web Audio on the very first touch gesture without blocking
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const onTouchUnlock = (): void => {
        this.unlock();
      };
      window.addEventListener('touchstart', onTouchUnlock, { passive: true, capture: true });
      window.addEventListener('touchend', onTouchUnlock, { passive: true, capture: true });
    }
  }

  public unlock(): void {
    if (!this.manager) return;
    try {
      void this.manager.unlock().catch(() => undefined);
      const ctx = this.manager.context;
      if (ctx && ctx.state !== 'running' && typeof ctx.resume === 'function') {
        void ctx.resume().catch(() => undefined);
      }
    } catch {
      // Ignore unlock errors on restricted audio environments
    }
  }

  public isMuted(): boolean {
    if (!this.manager) return this.fallbackMuted;
    try {
      return this.manager.isMuted();
    } catch {
      return this.fallbackMuted;
    }
  }

  public toggleMute(): boolean {
    this.unlock();
    if (!this.manager) {
      this.fallbackMuted = !this.fallbackMuted;
      return this.fallbackMuted;
    }
    try {
      const next = this.manager.toggleMute();
      this.fallbackMuted = next;
      if (!next) {
        this.playButton();
      }
      return next;
    } catch {
      this.fallbackMuted = !this.fallbackMuted;
      return this.fallbackMuted;
    }
  }

  private getCtxAndOut(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.manager || this.isMuted()) return null;
    try {
      const ctx = this.manager.context;
      const out = this.manager.sfxGain;
      if (!ctx || !out || ctx.state !== 'running') return null;
      return { ctx, out };
    } catch {
      return null;
    }
  }

  private safePlay(fn: (ctx: AudioContext, out: GainNode, now: number) => void): void {
    const audio = this.getCtxAndOut();
    if (!audio) return;
    try {
      const now = audio.ctx.currentTime;
      if (!Number.isFinite(now)) return;
      fn(audio.ctx, audio.out, now);
    } catch {
      // Never let Web Audio synthesis errors crash gameplay or scene transitions
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 1.2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  public playCountdown(step: 3 | 2 | 1 | 0): void {
    this.safePlay((ctx, out, now) => {
      if (step > 0) {
        const freq = step === 3 ? 523.25 : step === 2 ? 587.33 : 659.25;
        this.tone(ctx, out, freq, 'triangle', now, 0.14, 0.28);
        this.tone(ctx, out, freq * 2, 'sine', now, 0.09, 0.12);
      } else {
        // GO! bright sparkling triad
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
          this.tone(ctx, out, f, 'triangle', now + i * 0.03, 0.26, 0.24);
        });
      }
    });
  }

  /** Ascending idol sparkle chime for notes 1..8 (plus crisp whoosh for flicks). */
  public playNoteHit(numberInGroup: number, isFlick: boolean): void {
    this.safePlay((ctx, out, now) => {
      // Major scale 1..8: C5 D5 E5 F5 G5 A5 B5 C6
      const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];
      const idx = Math.max(0, Math.min(scale.length - 1, numberInGroup - 1));
      const base = scale[idx];
      this.tone(ctx, out, base, 'triangle', now, 0.13, 0.26);
      this.tone(ctx, out, base * 1.5, 'sine', now + 0.015, 0.14, 0.2);

      if (isFlick) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(640, now);
        osc.frequency.exponentialRampToValueAtTime(2200, now + 0.1);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.12);
      }
    });
  }

  /** Soft, non-punishing nudge sound for wrong number / wrong flick direction. */
  public playWrongInput(): void {
    this.safePlay((ctx, out, now) => {
      this.tone(ctx, out, 280, 'sine', now, 0.08, 0.12);
      this.tone(ctx, out, 230, 'sine', now + 0.04, 0.09, 0.1);
    });
  }

  /** Synthesized idol concert crowd cheer SE. */
  public playCheer(intensity: 1 | 2 | 3 = 1): void {
    this.safePlay((ctx, out, now) => {
      const dur = intensity === 3 ? 1.0 : intensity === 2 ? 0.72 : 0.5;
      const vol = intensity === 3 ? 0.22 : intensity === 2 ? 0.16 : 0.12;

      const formants = [720, 1250, 2100];
      formants.forEach((freq, idx) => {
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, now);
        bp.frequency.linearRampToValueAtTime(freq * 1.18, now + dur * 0.45);
        bp.frequency.linearRampToValueAtTime(freq * 0.96, now + dur);
        bp.Q.setValueAtTime(2.6, now);

        const gain = ctx.createGain();
        const layerVol = vol * (idx === 1 ? 1.0 : 0.65);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(layerVol, now + dur * 0.22);
        gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

        src.connect(bp);
        bp.connect(gain);
        gain.connect(out);
        src.start(now);
        src.stop(now + dur + 0.02);
      });
    });
  }

  public playRoundClear(roundNumber: number): void {
    this.safePlay((ctx, out, now) => {
      const notes =
        roundNumber === 3
          ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
          : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        this.tone(ctx, out, f, 'triangle', now + i * 0.04, 0.3, 0.22);
      });
    });
    this.playCheer(roundNumber === 3 ? 2 : 1);
  }

  public playResultFanfare(isNewBest: boolean): void {
    this.safePlay((ctx, out, now) => {
      const chord = isNewBest
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98]
        : [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        this.tone(ctx, out, f, 'triangle', now + i * 0.06, 0.55, 0.22);
      });
    });
    this.playCheer(isNewBest ? 3 : 2);
  }

  public playButton(): void {
    this.safePlay((ctx, out, now) => {
      this.tone(ctx, out, 880, 'sine', now, 0.07, 0.18);
      this.tone(ctx, out, 1318.5, 'sine', now + 0.03, 0.09, 0.16);
    });
  }

  private tone(
    ctx: AudioContext,
    out: GainNode,
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
    osc.connect(gain);
    gain.connect(out);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.01);
  }
}

export const idolAudio = new IdolAudioEngine();
