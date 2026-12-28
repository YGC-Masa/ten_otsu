import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class GameAudio {
  private mgr: AudioManager;
  private loaded = false;
  private bgmStarted = false;

  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.72,
      muteStorageKey: 'kogane_signal_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async preload(): Promise<void> {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: 'assets/audio/bgm_climb.mp3',
      jump: 'assets/audio/sfx_jump.wav',
      land: 'assets/audio/sfx_land.wav',
      wire: 'assets/audio/sfx_wire.wav',
      checkpoint: 'assets/audio/sfx_checkpoint.wav',
      respawn: 'assets/audio/sfx_respawn.wav',
      goal: 'assets/audio/sfx_goal.wav',
      click: 'assets/audio/sfx_click.wav',
    });
  }

  unlockAndStartBgm(): void {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm('bgm', { loop: true, volume: 0.42, fadeMs: 350 });
    }
  }

  playJump(): void {
    this.mgr.playSfx('jump', { volume: 0.65, jitter: 0.06, minGapMs: 70 });
  }

  playLand(): void {
    this.mgr.playSfx('land', { volume: 0.52, jitter: 0.08, minGapMs: 80 });
  }

  playWire(): void {
    this.mgr.playSfx('wire', { volume: 0.75, jitter: 0.04, minGapMs: 80 });
  }

  playCheckpoint(): void {
    this.mgr.playSfx('checkpoint', { volume: 0.78, minGapMs: 250 });
  }

  playRespawn(): void {
    this.mgr.playSfx('respawn', { volume: 0.62, minGapMs: 200 });
  }

  playGoal(): void {
    this.mgr.playSfx('goal', { volume: 0.85, minGapMs: 500 });
  }

  playClick(): void {
    this.mgr.playSfx('click', { volume: 0.6, minGapMs: 60 });
  }

  playCountdownTone(isGo: boolean): void {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    if (!isGo) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      const freqs = [880, 1174.66];
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.24);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }
  }

  toggleMute(): boolean {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }

  isMuted(): boolean {
    return this.mgr.isMuted();
  }

  setPaused(paused: boolean): void {
    const ctx = this.mgr.context;
    if (!ctx) return;
    if (paused && ctx.state === 'running') {
      void ctx.suspend();
    } else if (!paused && ctx.state === 'suspended') {
      void ctx.resume();
    }
  }
}
