import Phaser from 'phaser';
import { startBackgroundHydration } from '../storage';
import { FONT_JP, STAGE_H, STAGE_W } from '../types';

export class BootScene extends Phaser.Scene {
  private transitioned = false;

  constructor() {
    super('BootScene');
  }

  init(): void {
    this.transitioned = false;
  }

  preload(): void {
    // Simple pastel loading indicator
    const bg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2, STAGE_W, STAGE_H, 0x1b0b2e);
    bg.setDepth(0);

    const loadText = this.add.text(STAGE_W / 2, STAGE_H / 2 - 20, '配信じゅんびちゅう…♪', {
      fontFamily: FONT_JP,
      fontSize: '24px',
      color: '#ffd6ec',
      fontStyle: 'bold',
    }).setOrigin(0.5);

    const barBg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2 + 28, 280, 14, 0x3b1d5e).setOrigin(0.5);
    const barFill = this.add.rectangle(STAGE_W / 2 - 136, STAGE_H / 2 + 28, 0, 8, 0xff77bb).setOrigin(0, 0.5);

    this.load.on('progress', (val: number) => {
      barFill.width = 272 * val;
    });
    this.load.once('complete', () => {
      loadText.setText('もうすぐ配信スタート☆');
      barBg.setAlpha(0.7);
    });

    this.load.image('stage_bg', 'assets/backgrounds/stage_bg.png');
    this.load.image('momo_title', 'assets/sprites/momo_title.png');
    this.load.image('momo_sing', 'assets/sprites/momo_sing.png');
    this.load.image('momo_kiss', 'assets/sprites/momo_kiss.png');
    this.load.image('momo_smile', 'assets/sprites/momo_smile.png');
    this.load.image('momo_cutin', 'assets/sprites/momo_cutin.png');
    this.load.image('penlight', 'assets/sprites/penlight.png');
  }

  create(): void {
    this.createParticleTextures();

    // Hydrate saved records in the background without blocking boot
    startBackgroundHydration();

    if (this.transitioned) return;
    this.transitioned = true;
    this.scene.start('TitleScene');
  }

  private createParticleTextures(): void {
    // 4-point sparkle star texture
    if (!this.textures.exists('spark_pt')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.beginPath();
      g.moveTo(16, 0);
      g.lineTo(20, 12);
      g.lineTo(32, 16);
      g.lineTo(20, 20);
      g.lineTo(16, 32);
      g.lineTo(12, 20);
      g.lineTo(0, 16);
      g.lineTo(12, 12);
      g.closePath();
      g.fillPath();
      g.generateTexture('spark_pt', 32, 32);
      g.destroy();
    }

    // 5-point solid star texture
    if (!this.textures.exists('star_pt')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.beginPath();
      const cx = 16;
      const cy = 16;
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 15 : 6.5;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fillPath();
      g.generateTexture('star_pt', 32, 32);
      g.destroy();
    }

    // Cute heart particle texture
    if (!this.textures.exists('heart_pt')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(10, 11, 7.5);
      g.fillCircle(22, 11, 7.5);
      g.fillTriangle(3, 13, 29, 13, 16, 29);
      g.generateTexture('heart_pt', 32, 32);
      g.destroy();
    }

    // Soft radial glow dot
    if (!this.textures.exists('glow_pt')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 0.14);
      g.fillCircle(32, 32, 30);
      g.fillStyle(0xffffff, 0.3);
      g.fillCircle(32, 32, 20);
      g.fillStyle(0xffffff, 0.75);
      g.fillCircle(32, 32, 10);
      g.generateTexture('glow_pt', 64, 64);
      g.destroy();
    }
  }
}
