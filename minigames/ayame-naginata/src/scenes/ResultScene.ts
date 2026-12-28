import Phaser from 'phaser';
import { sfx } from '../audio';
import { getBestScore } from '../storage';
import type { RunResult } from '../types';

export class ResultScene extends Phaser.Scene {
  private result!: RunResult;
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgMachiya!: Phaser.GameObjects.TileSprite;
  private ayameArt!: Phaser.GameObjects.Image;
  private cardContainer!: Phaser.GameObjects.Container;
  private retryBtn!: Phaser.GameObjects.Container;
  private titleBtn!: Phaser.GameObjects.Container;
  private petals: Array<{ sprite: Phaser.GameObjects.Image; vx: number; vy: number; rot: number }> = [];
  private navigating = false;

  constructor() {
    super('ResultScene');
  }

  init(data?: Partial<RunResult>): void {
    this.navigating = false;
    this.petals = [];
    this.result = {
      score: data?.score ?? 0,
      bestScore: data?.bestScore ?? getBestScore(),
      isNewRecord: Boolean(data?.isNewRecord),
      maxCombo: data?.maxCombo ?? 0,
      clearedCount: data?.clearedCount ?? 0,
      ougiCount: data?.ougiCount ?? 0,
      finished: data?.finished ?? true,
    };
  }

  create(): void {
    const { width, height } = this.scale;

    // Animated Ukiyo-e backdrop
    this.bgSky = this.add.tileSprite(0, 0, width, height, 'bg_sky').setOrigin(0, 0).setDepth(0);
    this.bgMachiya = this.add.tileSprite(0, 0, width, height, 'bg_machiya').setOrigin(0, 0).setDepth(2);
    const veil = this.add.rectangle(0, 0, width, height, 0x160a24, 0.42).setOrigin(0, 0).setDepth(4).setName('veil');

    // Special New Record illustration (hair untied, slight sweat, smiling looking back) or standard title art
    const artKey = this.result.isNewRecord ? 'art_newrecord' : 'art_title';
    this.ayameArt = this.add.image(0, 0, artKey).setDepth(6);

    // Celebratory sakura petals
    const petalCount = this.result.isNewRecord ? 34 : 18;
    for (let i = 0; i < petalCount; i++) {
      const p = this.add
        .image(Phaser.Math.Between(0, width), Phaser.Math.Between(0, height), 'sakura_petal')
        .setDepth(8)
        .setScale(Phaser.Math.FloatBetween(0.5, 1.15))
        .setAlpha(Phaser.Math.FloatBetween(0.65, 0.95));
      this.petals.push({
        sprite: p,
        vx: Phaser.Math.FloatBetween(-55, -18),
        vy: Phaser.Math.FloatBetween(22, 56),
        rot: Phaser.Math.FloatBetween(-2.5, 2.5),
      });
    }

    // Results summary card
    this.cardContainer = this.add.container(0, 0).setDepth(12);
    const cardW = 350;
    const cardH = 264;
    const cardBg = this.add.graphics();
    cardBg.fillStyle(0x1f0e32, 0.88);
    cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
    cardBg.lineStyle(2.5, this.result.isNewRecord ? 0xffd76e : 0xe3b8ff, 0.95);
    cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);

    const headerStr = !this.result.finished?'落下・挑戦終了':this.result.isNewRecord ? '★ 新記録達成！ ★' : '城門突破・完走！';
    const header = this.add
      .text(0, -104, headerStr, {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: this.result.isNewRecord ? '#ffe169' : '#ffbedd',
        stroke: '#2c0b3a',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const scoreLabel = this.add
      .text(0, -56, '獲得得点', {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '15px',
        color: '#d9c5e8',
      })
      .setOrigin(0.5);

    const scoreVal = this.add
      .text(0, -18, `${this.result.score.toLocaleString()} 点`, {
        fontFamily: 'SpectralBold, "Hiragino Mincho ProN", Georgia, serif',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#fff8de',
        stroke: '#331147',
        strokeThickness: 5,
      })
      .setOrigin(0.5);

    const bestVal = this.add
      .text(0, 34, `自己ベスト：${this.result.bestScore.toLocaleString()} 点`, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffe38c',
      })
      .setOrigin(0.5);

    const statsLine = this.add
      .text(0, 74, `最大連続：${this.result.maxCombo}　突破数：${this.result.clearedCount}　奥義：${this.result.ougiCount}回`, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '14px',
        color: '#f2e4fa',
      })
      .setOrigin(0.5);

    const flavor = this.add
      .text(
        0,
        106,
        !this.result.finished?'「次は空中で回転斬りですわ」':this.result.isNewRecord ? '「ふふ……新記録、気持ちよろしいですわね」' : '「……最後のは、何なんでしょうね？」',
        {
          fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
          fontSize: '14px',
          color: '#ffd6e9',
        },
      )
      .setOrigin(0.5);

    this.cardContainer.add([cardBg, header, scoreLabel, scoreVal, bestVal, statsLine, flavor]);

    // Buttons: 再挑戦 & タイトル (thumb-friendly >= 48px height)
    this.retryBtn = this.createButton('再挑戦', 0xb8295c, 0xf7d27c, () => this.goTo('GameScene'));
    this.titleBtn = this.createButton('タイトル', 0x3b2254, 0xd8b2ff, () => this.goTo('TitleScene'));

    this.input.keyboard?.on('keydown-SPACE', () => this.goTo('GameScene'));
    this.input.keyboard?.on('keydown-ENTER', () => this.goTo('GameScene'));

    this.layout(width, height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
    });

    if (window.game) {
      window.game.state.screen = 'gameover';
      window.game.state.score = this.result.score;
      window.game.state.bestScore = this.result.bestScore;
    }

    // Keep veil reference used
    void veil;
  }

  private createButton(
    label: string,
    fill: number,
    border: number,
    onClick: () => void,
  ): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0).setDepth(14);
    const bg = this.add.graphics();
    bg.fillStyle(fill, 1);
    bg.fillRoundedRect(-86, -28, 172, 56, 28);
    bg.lineStyle(2.5, border, 1);
    bg.strokeRoundedRect(-86, -28, 172, 56, 28);

    const txt = this.add
      .text(0, 0, label, {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#fff9ef',
        stroke: '#2c0b38',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const zone = this.add.zone(0, 0, 176, 60).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', () => {
      c.setScale(0.95);
      onClick();
    });
    zone.on('pointerup', () => c.setScale(1));
    zone.on('pointerout', () => c.setScale(1));

    c.add([bg, txt, zone]);
    return c;
  }

  private goTo(sceneKey: 'GameScene' | 'TitleScene'): void {
    if (this.navigating) return;
    this.navigating = true;
    sfx.unlock();
    sfx.playUiTap();
    this.scene.start(sceneKey);
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(w: number, h: number): void {
    const isPortrait = h > w * 1.05;

    this.bgSky.setSize(w, h);
    const skyScale = h / 1024;
    this.bgSky.setTileScale(skyScale, skyScale);

    const machiyaH = Math.round(h * 0.72);
    this.bgMachiya.setPosition(0, h - machiyaH + 20).setSize(w, machiyaH);
    const mScale = machiyaH / 1024;
    this.bgMachiya.setTileScale(mScale, mScale);

    const veil = this.children.getByName('veil') as Phaser.GameObjects.Rectangle | null;
    if (veil) veil.setSize(w, h);

    if (isPortrait) {
      const artH = Math.min(h * 0.45, w * 0.96);
      const artScale = artH / this.ayameArt.height;
      this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(w * 0.5, h * 0.49);

      const cardScale = Math.min(1, (w - 28) / 360);
      this.cardContainer.setScale(cardScale).setPosition(w * 0.5, h * 0.65);

      const btnY = Math.min(h - 54, h * 0.875);
      const btnScale = Math.min(1, (w - 36) / 370);
      this.retryBtn.setScale(btnScale).setPosition(w * 0.5 - 94 * btnScale, btnY);
      this.titleBtn.setScale(btnScale).setPosition(w * 0.5 + 94 * btnScale, btnY);
    } else {
      const artH = Math.min(h * 0.94, 680);
      const artScale = artH / this.ayameArt.height;
      this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(w * 0.74, h - 4);

      const leftX = w * 0.34;
      const cardScale = Math.min(1, (w * 0.52) / 360, (h * 0.66) / 270);
      this.cardContainer.setScale(cardScale).setPosition(leftX, h * 0.42);

      const btnScale = Math.min(1, h / 460);
      const btnY = Math.min(h - 48, h * 0.81);
      this.retryBtn.setScale(btnScale).setPosition(leftX - 96 * btnScale, btnY);
      this.titleBtn.setScale(btnScale).setPosition(leftX + 96 * btnScale, btnY);
    }
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const { width, height } = this.scale;

    this.bgSky.tilePositionX += 10 * dt;
    this.bgMachiya.tilePositionX += 32 * dt;

    for (const p of this.petals) {
      p.sprite.x += p.vx * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.rot * dt;
      if (p.sprite.x < -30 || p.sprite.y > height + 30) {
        p.sprite.x = Phaser.Math.Between(Math.floor(width * 0.1), width + 40);
        p.sprite.y = Phaser.Math.Between(-40, -10);
      }
    }
  }
}
