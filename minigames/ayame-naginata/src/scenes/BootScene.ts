import Phaser from 'phaser';
import { ANIM_KEYS } from '../animHelper';
import { hydrateBestScoreInBackground } from '../storage';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload(): void {
    // Kick off storage hydration immediately in background (never blocks startup)
    hydrateBestScoreInBackground();

    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    // Minimal elegant Japanese loading screen
    this.cameras.main.setBackgroundColor('#1e122b');

    const title = this.add
      .text(cx, cy - 42, '彩愛の薙刀絵巻', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '28px',
        color: '#f9e6b3',
        fontStyle: 'bold',
      })
      .setOrigin(0.5);

    const barW = Math.min(280, width * 0.7);
    const barH = 10;
    const barBg = this.add.rectangle(cx, cy + 10, barW, barH, 0x3b234d).setStrokeStyle(1, 0xd8a84e);
    const barFill = this.add.rectangle(cx - barW / 2, cy + 10, 4, barH - 2, 0xf6a9c6).setOrigin(0, 0.5);

    this.load.on('progress', (value: number) => {
      barFill.width = Math.max(4, (barW - 2) * value);
    });

    this.load.on('complete', () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Backgrounds
    this.load.image('bg_sky', 'assets/backgrounds/sky_castle.png');
    this.load.image('bg_machiya', 'assets/backgrounds/mid_machiya.png');
    this.load.image('ground_cobble', 'assets/backgrounds/ground_cobble.png');
    this.load.image('ground_roof', 'assets/backgrounds/ground_roof.png');

    // Full-body / Cut-in Illustrations
    this.load.image('art_title', 'assets/art/ayame_title.png');
    this.load.image('art_cutin', 'assets/art/ayame_cutin.png');
    this.load.image('art_newrecord', 'assets/art/ayame_newrecord.png');

    // Fallback idle sprites & Obstacles
    this.load.image('ayame_idle', 'assets/ayame_idle.png');
    this.load.image('maneki_idle', 'assets/maneki_idle.png');
    this.load.image('obs_bamboo_fence', 'assets/sprites/obs_bamboo_fence.png');
    this.load.image('obs_cargo', 'assets/sprites/obs_cargo.png');
    this.load.image('obs_wall', 'assets/sprites/obs_wall.png');
    this.load.image('obs_tall_bamboo', 'assets/sprites/obs_tall_bamboo.png');
    this.load.image('obs_roof_tile', 'assets/sprites/obs_roof_tile.png');
    this.load.image('obs_cart', 'assets/sprites/obs_cart.png');
    this.load.image('castle_gate', 'assets/sprites/castle_gate.png');

    // Animation Packs (each generated in assets/<anim>/pack.json)
    for (const key of ANIM_KEYS) {
      this.load.pack(`${key}_pack`, `assets/${key}/pack.json`);
    }
  }

  create(): void {
    // Generate crisp reusable sakura petal & spark textures once
    if (!this.textures.exists('sakura_petal')) {
      const g = this.add.graphics();
      g.fillStyle(0xffb7d5, 1);
      g.fillEllipse(10, 10, 18, 10);
      g.fillStyle(0xffe6f0, 0.9);
      g.fillEllipse(12, 9, 8, 5);
      g.generateTexture('sakura_petal', 20, 20);
      g.destroy();
    }

    if (!this.textures.exists('gold_spark')) {
      const g = this.add.graphics();
      g.fillStyle(0xfff4c2, 1);
      g.fillCircle(8, 8, 7);
      g.fillStyle(0xffc94d, 0.85);
      g.fillCircle(8, 8, 4);
      g.generateTexture('gold_spark', 16, 16);
      g.destroy();
    }

    this.scene.start('TitleScene');
  }
}
