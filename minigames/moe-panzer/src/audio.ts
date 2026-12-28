import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';
import type { WeaponTier } from './types';

/**
 * Sound-Effects-Only procedural WebAudio engine (音楽なし・効果音のみ).
 * Connects all synthesized SFX nodes into @pillowfort/web-kit/audio sfxGain
 * so gesture unlock and mute persistence work automatically.
 */
export class SfxEngine {
  private audio: AudioManager;
  private noiseBuffer: AudioBuffer | null = null;
  private lastVoxelSoundTime = 0;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0,
      sfxVolume: 0.72,
      muteStorageKey: 'moe_panzer_mute_v1',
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
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  public suspend(): void {
    const ctx = this.audio.context;
    if (ctx && ctx.state === 'running') {
      void ctx.suspend();
    }
  }

  public resume(): void {
    const ctx = this.audio.context;
    if (ctx && ctx.state === 'suspended' && !this.audio.isMuted()) {
      void ctx.resume();
    }
  }

  private getCtxAndOut(): { ctx: AudioContext; out: GainNode } | null {
    if (this.audio.isMuted()) return null;
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || ctx.state !== 'running') return null;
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

  public playCannon(tier: WeaponTier): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);

    if (tier === 'shimeji') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(85, t + 0.11);
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.start(t);
      osc.stop(t + 0.13);
      this.playNoiseBurst(0.06, 900, 0.16);
    } else if (tier === 'eringi') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.start(t);
      osc.stop(t + 0.21);
      this.playNoiseBurst(0.11, 1400, 0.24);
    } else if (tier === 'matsutake') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.28);
      gain.gain.setValueAtTime(0.5, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.31);
      this.playNoiseBurst(0.22, 620, 0.34);
    } else {
      // giant_matsutake
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.42);
      gain.gain.setValueAtTime(0.55, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.start(t);
      osc.stop(t + 0.46);
      this.playNoiseBurst(0.34, 480, 0.44);
    }
  }

  public playEnokiShot(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(780 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.055);
  }

  public playBombDeploy(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playBombExplode(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + 0.48);
    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.52);
    this.playNoiseBurst(0.42, 420, 0.48);
  }

  public playVoxelShatter(scale = 1): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    if (t - this.lastVoxelSoundTime < 0.045) return;
    this.lastVoxelSoundTime = t;

    // Crunchy wooden/stone clatter pop
    this.playNoiseBurst(0.09 * scale, 1200 + Math.random() * 500, Math.min(0.28, 0.18 * scale));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    const baseFreq = 260 + Math.random() * 190;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, t + 0.06);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.075);
  }

  public playTreeFall(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.24);
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.27);
    this.playNoiseBurst(0.18, 700, 0.22);
  }

  public playEnemyExplode(isBoss = false): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const dur = isBoss ? 0.9 : 0.38;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isBoss ? 120 : 180, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + dur);
    gain.gain.setValueAtTime(isBoss ? 0.65 : 0.44, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);

    this.playNoiseBurst(dur * 0.9, isBoss ? 360 : 540, isBoss ? 0.55 : 0.36);
  }

  public playSporePickup(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.09);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playEvolution(isMax: boolean): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const notes = isMax ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isMax ? 'sawtooth' : 'triangle';
      const st = t + idx * 0.065;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(isMax ? 0.2 : 0.18, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + (isMax ? 0.32 : 0.2));
      osc.connect(gain);
      gain.connect(out);
      osc.start(st);
      osc.stop(st + (isMax ? 0.34 : 0.22));
    });
  }

  public playCountdown(isGo: boolean): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, t);
    if (isGo) {
      osc.frequency.setValueAtTime(1174.66, t + 0.08);
    }
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (isGo ? 0.35 : 0.18));
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + (isGo ? 0.37 : 0.2));
  }

  public playPlayerHit(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.21);
    this.playNoiseBurst(0.14, 500, 0.25);
  }

  public playUiClick(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.05);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.065);
  }

  public playTitleBoom(): void {
    this.playCannon('matsutake');
    setTimeout(() => this.playTreeFall(), 90);
  }

  public playUfoTelegraph(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.36);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  public playUfoLaser(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.34);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.38);
    this.playNoiseBurst(0.24, 1800, 0.2);
  }

  public playPartBreak(): void {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.52);
    gain.gain.setValueAtTime(0.56, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.57);
    this.playNoiseBurst(0.42, 650, 0.44);
  }

  private playNoiseBurst(duration: number, filterFreq: number, volume: number): void {
    const io = this.getCtxAndOut();
    if (!io || !this.noiseBuffer) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t);
    src.stop(t + duration + 0.01);
  }
}
