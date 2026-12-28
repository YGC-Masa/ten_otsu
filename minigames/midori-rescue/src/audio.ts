import { createAudio, type AudioManager } from '@pillowfort/web-kit/audio';

export class VaultAudio {
  private audio: AudioManager;
  private bgmLoaded = false;
  private bgmStarted = false;

  constructor() {
    this.audio = createAudio({
      bgmVolume: 0.34,
      sfxVolume: 0.65,
      muteStorageKey: 'midori_vault_muted',
      defaultSfxMinGapMs: 40,
    });
  }

  async initAndUnlock(): Promise<void> {
    this.audio.unlock();
    if (!this.bgmLoaded) {
      this.bgmLoaded = true;
      await this.audio.load({ bgm: 'assets/audio/bgm_vault.mp3' });
    }
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.audio.playBgm('bgm', { loop: true, volume: 0.34, fadeMs: 600 });
    }
  }

  toggleMute(): boolean {
    this.audio.unlock();
    return this.audio.toggleMute();
  }

  isMuted(): boolean {
    return this.audio.isMuted();
  }

  private getCtx(): { ctx: AudioContext; out: GainNode } | null {
    if (this.audio.isMuted()) return null;
    if (!this.audio.context || !this.audio.sfxGain) return null;
    return { ctx: this.audio.context, out: this.audio.sfxGain };
  }

  playUiClick(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playPinPull(linked = false): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;

    // Metallic slide shimmer
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(linked ? 520 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(linked ? 1240 : 960, now + 0.12);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.16);

    // Crisp brass latch click
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1400, now + 0.02);
    click.frequency.exponentialRampToValueAtTime(520, now + 0.07);
    cg.gain.setValueAtTime(0.18, now + 0.02);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    click.connect(cg).connect(out);
    click.start(now + 0.02);
    click.stop(now + 0.09);
  }

  playWaterFlow(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const dur = 0.28;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(1600, now + dur);
    filter.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter).connect(g).connect(out);
    src.start(now);
  }

  playSteamCool(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const dur = 0.48;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.3);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(hp).connect(g).connect(out);
    src.start(now);

    // Solidify thud
    const thud = ctx.createOscillator();
    const tg = ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(160, now + 0.06);
    thud.frequency.exponentialRampToValueAtTime(55, now + 0.22);
    tg.gain.setValueAtTime(0.2, now + 0.06);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tg).connect(out);
    thud.start(now + 0.06);
    thud.stop(now + 0.25);
  }

  playGemCollect(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const notes = [880, 1108.73, 1318.51, 1760];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playBombExplode(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.36);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.4);

    const dur = 0.32;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 600;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(lp).connect(ng).connect(out);
    noise.start(now);
  }

  playClear(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.5);
    });
  }

  playFail(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const notes = [330, 293.66, 246.94];
    notes.forEach((f, i) => {
      const t = now + i * 0.1;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playHint(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(987.77, now);
    osc.frequency.setValueAtTime(1318.51, now + 0.09);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  playKeyUnlock(): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    // Crisp tumbler click + golden unlock chime
    const notes = [659.25, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.05;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playCountdown(go = false): void {
    const h = this.getCtx();
    if (!h) return;
    const { ctx, out } = h;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(go ? 880 : 523.25, now);
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (go ? 0.34 : 0.16));
    osc.connect(g).connect(out);
    osc.start(now);
    osc.stop(now + (go ? 0.36 : 0.18));
  }
}
