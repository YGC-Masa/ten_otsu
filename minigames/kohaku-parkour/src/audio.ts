import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export type SfxKey =
  | 'jump'
  | 'doublejump'
  | 'trick'
  | 'trickLand'
  | 'jumppad'
  | 'boost'
  | 'wallkick'
  | 'wallrun'
  | 'slide'
  | 'land'
  | 'step'
  | 'countdown'
  | 'go'
  | 'checkpoint'
  | 'fall'
  | 'goal';

export class ParkourAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.36,
      sfxVolume: 0.72,
      muteStorageKey: 'kohaku_parkour_mute',
      defaultSfxMinGapMs: 45,
    });
  }

  async init(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: 'assets/audio/bgm_parkour.mp3',
      jump: 'assets/audio/sfx_jump.wav',
      doublejump: 'assets/audio/sfx_doublejump.wav',
      trick: 'assets/audio/sfx_trick.wav',
      trickLand: 'assets/audio/sfx_trick_land.wav',
      jumppad: 'assets/audio/sfx_jumppad.wav',
      boost: 'assets/audio/sfx_boost.wav',
      wallkick: 'assets/audio/sfx_wallkick.wav',
      wallrun: 'assets/audio/sfx_wallrun.wav',
      slide: 'assets/audio/sfx_slide.wav',
      land: 'assets/audio/sfx_land.wav',
      step: 'assets/audio/sfx_step.wav',
      countdown: 'assets/audio/sfx_countdown.wav',
      go: 'assets/audio/sfx_go.wav',
      checkpoint: 'assets/audio/sfx_checkpoint.wav',
      fall: 'assets/audio/sfx_fall.wav',
      goal: 'assets/audio/sfx_goal.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.36, fadeMs: 400 });
    }
  }

  play(key: SfxKey, opts?: { volume?: number; rate?: number; jitter?: number; minGapMs?: number }): void {
    this.mgr.playSfx(key, opts);
  }

  playHeartCelebration(): void {
    this.mgr.playSfx('checkpoint', { volume: 0.92, rate: 1.15 });
    this.mgr.playSfx('trickLand', { volume: 0.95, rate: 1.35 });
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;

    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      const t0 = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.58);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    });
  }

  toggleMute(): boolean {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  dispose(): void {
    this.mgr.dispose();
  }
}
