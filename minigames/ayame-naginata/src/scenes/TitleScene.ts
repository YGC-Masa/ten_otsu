import Phaser from 'phaser';
import { sfx } from '../audio';
import { getBestScore, onBestScoreChange } from '../storage';

interface Petal {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  rotSpeed: number;
  swayPhase: number;
}

export class TitleScene extends Phaser.Scene {
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgMachiya!: Phaser.GameObjects.TileSprite;
  private groundStrip!: Phaser.GameObjects.TileSprite;
  private ayameArt!: Phaser.GameObjects.Image;
  private titleGroup!: Phaser.GameObjects.Container;
  private startBtn!: Phaser.GameObjects.Container;
  private guideBox!: Phaser.GameObjects.Container;
  private bestText!: Phaser.GameObjects.Text;
  private muteBtn!: Phaser.GameObjects.Container;
  private muteLabel!: Phaser.GameObjects.Text;
  private petals: Petal[] = [];
  private starting = false;
  private unsubBest?: () => void;

  constructor() {
    super('TitleScene');
  }

  init(): void {
    this.starting = false;
    this.petals = [];
  }

  create(): void {
    const { width, height } = this.scale;

    // 1. Live animated Ukiyo-e multi-layer parallax world
    this.bgSky = this.add.tileSprite(0, 0, width, height, 'bg_sky').setOrigin(0, 0).setDepth(0);
    this.bgMachiya = this.add.tileSprite(0, 0, width, height, 'bg_machiya').setOrigin(0, 0).setDepth(2);
    this.groundStrip = this.add.tileSprite(0, 0, width, 160, 'ground_cobble').setOrigin(0, 0).setDepth(4);

    // Subtle atmospheric dusk gradient veil for crisp text readability
    const veil = this.add.rectangle(0, 0, width, height, 0x160a24, 0.22).setOrigin(0, 0).setDepth(5);
    veil.setName('veil');

    // 2. Waist-shot Ayame title illustration (top of head to obi/waist, hands holding naginata visible)
    const titleArtKey = this.ensureTitleWaistTexture();
    this.ayameArt = this.add.image(0, 0, titleArtKey).setDepth(6);

    // 3. Drifting sakura petals
    for (let i = 0; i < 24; i++) {
      const p = this.add
        .image(Phaser.Math.Between(0, width), Phaser.Math.Between(0, height), 'sakura_petal')
        .setDepth(7)
        .setScale(Phaser.Math.FloatBetween(0.45, 1.15))
        .setAlpha(Phaser.Math.FloatBetween(0.65, 0.95));
      this.petals.push({
        sprite: p,
        vx: Phaser.Math.FloatBetween(-55, -22),
        vy: Phaser.Math.FloatBetween(20, 52),
        rotSpeed: Phaser.Math.FloatBetween(-2.2, 2.2),
        swayPhase: Phaser.Math.FloatBetween(0, Math.PI * 2),
      });
    }

    // 4. Title crest & calligraphy container
    this.titleGroup = this.add.container(0, 0).setDepth(10);
    const titleBacking = this.add.graphics();
    titleBacking.fillStyle(0x1f0f30, 0.78);
    titleBacking.fillRoundedRect(-215, -62, 430, 124, 14);
    titleBacking.lineStyle(2.5, 0xe6be6a, 0.95);
    titleBacking.strokeRoundedRect(-215, -62, 430, 124, 14);
    titleBacking.lineStyle(1, 0xf7a8c8, 0.55);
    titleBacking.strokeRoundedRect(-209, -56, 418, 112, 10);

    const mainTitle = this.add
      .text(0, -16, '彩愛の薙刀絵巻', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#fff6e0',
        stroke: '#361347',
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    const subTitle = this.add
      .text(0, 32, '〜 桜花疾走 〜', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#ffbdd9',
        stroke: '#2d0f3a',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.titleGroup.add([titleBacking, mainTitle, subTitle]);

    // 5. Personal Best badge
    const levels=this.add.container(0,0).setName('levels').setDepth(22);
    const options=['初級','中級','上級'].map((name,i)=>{
      const label=this.add.text((i-1)*99,0,name,{fontSize:'18px',fontStyle:'bold',align:'center',fixedWidth:93,fixedHeight:40,padding:{top:9}}).setOrigin(.5).setInteractive({useHandCursor:true});
      levels.add(label);
      label.on('pointerdown',()=>{Reflect.set(globalThis,'ayameLevel',i);paint()});
      return label;
    });
    const paint=()=>options.forEach((o,i)=>o.setBackgroundColor(i===(Reflect.get(globalThis,'ayameLevel')||0)?'#ae345a':'#291b39').setColor(i===(Reflect.get(globalThis,'ayameLevel')||0)?'#ffe29b':'#eee2f8'));
    paint();
    this.bestText = this.add
      .text(0, 0, this.formatBestText(getBestScore()), {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffe394',
        backgroundColor: 'rgba(30, 14, 46, 0.78)',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(11);

    this.unsubBest = onBestScoreChange((best) => {
      if (this.bestText && this.bestText.active) {
        this.bestText.setText(this.formatBestText(best));
      }
    });

    // 6. Start CTA button (large, tactile, >44px tall)
    this.startBtn = this.add.container(0, 0).setDepth(12);
    const btnBg = this.add.graphics();
    btnBg.fillStyle(0xb8295c, 1);
    btnBg.fillRoundedRect(-126, -32, 252, 64, 32);
    btnBg.lineStyle(3, 0xf5d07a, 1);
    btnBg.strokeRoundedRect(-126, -32, 252, 64, 32);

    const btnText = this.add
      .text(0, 0, '出陣する', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#fff9ec',
        stroke: '#4a0c23',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const btnZone = this.add
      .zone(0, 0, 260, 72)
      .setInteractive({ useHandCursor: true });

    btnZone.on('pointerdown', () => {
      this.startBtn.setScale(0.95);
      this.beginGame();
    });
    btnZone.on('pointerup', () => this.startBtn.setScale(1));
    btnZone.on('pointerout', () => this.startBtn.setScale(1));

    this.startBtn.add([btnBg, btnText, btnZone]);

    // Gentle pulse animation on CTA
    this.tweens.add({
      targets: this.startBtn,
      scale: { from: 1, to: 1.04 },
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 7. Compact control guide plate
    const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    const guideLines = isCoarse
      ? 'タップ：薙ぎ払い / 空中回転斬り\n上フリック：棒高跳び　下フリック：滑り込み\n長押し：薙刀回転（飛来瓦防御）'
      : 'クリック / Space：薙ぎ払い・空中回転斬り\n上ドラッグ / W・↑：棒高跳び　下ドラッグ / S・↓：滑り込み\n長押し / Shift：薙刀回転（飛来瓦防御）';

    this.guideBox = this.add.container(0, 0).setDepth(11);
    const guideText = this.add
      .text(0, 0, guideLines, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '14px',
        color: '#f5eaf9',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);
    const gw = Math.max(300, guideText.width + 28);
    const gh = guideText.height + 18;
    const guideBg = this.add.graphics();
    guideBg.fillStyle(0x1a0d28, 0.78);
    guideBg.fillRoundedRect(-gw / 2, -gh / 2, gw, gh, 10);
    guideBg.lineStyle(1.5, 0xc79de0, 0.6);
    guideBg.strokeRoundedRect(-gw / 2, -gh / 2, gw, gh, 10);
    this.guideBox.add([guideBg, guideText]);

    // 8. Top-right Sound Toggle button (clear of top-left host menu!)
    this.muteBtn = this.add.container(0, 0).setDepth(15);
    const muteBg = this.add.graphics();
    muteBg.fillStyle(0x1e102e, 0.82);
    muteBg.fillRoundedRect(-52, -22, 104, 44, 22);
    muteBg.lineStyle(1.5, 0xe8c474, 0.85);
    muteBg.strokeRoundedRect(-52, -22, 104, 44, 22);
    this.muteLabel = this.add
      .text(0, 0, sfx.isMuted() ? '音：消' : '音：入', {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#fff4d6',
      })
      .setOrigin(0.5);
    const muteZone = this.add.zone(0, 0, 104, 44).setInteractive({ useHandCursor: true });
    muteZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.();
      const muted = sfx.toggleMute();
      this.muteLabel.setText(muted ? '音：消' : '音：入');
      if (!muted) sfx.playUiTap();
    });
    this.muteBtn.add([muteBg, this.muteLabel, muteZone]);

    // Keyboard shortcut to start
    this.input.keyboard?.on('keydown-SPACE', () => this.beginGame());
    this.input.keyboard?.on('keydown-ENTER', () => this.beginGame());

    // Initial responsive layout + resize listener
    this.layout(width, height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
      this.unsubBest?.();
    });

    // Update window.game state handle
    if (window.game) {
      window.game.state.screen = 'title';
      window.game.state.score = 0;
      window.game.state.bestScore = getBestScore();
      window.game.startRun = () => this.beginGame();
    }
  }

  private ensureTitleWaistTexture(): string {
    const waistKey = 'art_title_waist';
    if (this.textures.exists(waistKey)) {
      return waistKey;
    }
    const tex = this.textures.get('art_title');
    const source = tex?.getSourceImage() as HTMLImageElement | HTMLCanvasElement | undefined;
    if (!source) {
      return 'art_title';
    }

    const srcW = source.width || 864;
    const srcH = source.height || 1152;
    // Crop from just above naginata tip / hair bun (y=20) down to below obi, waist, and lower hand (y=660)
    const cropY = Math.round(srcH * (20 / 1152));
    const cropBottom = Math.round(srcH * (660 / 1152));
    const cropH = Math.max(1, cropBottom - cropY);

    const canvasTex = this.textures.createCanvas(waistKey, srcW, cropH);
    if (!canvasTex) {
      return 'art_title';
    }
    const ctx = canvasTex.getContext();
    ctx.clearRect(0, 0, srcW, cropH);
    ctx.drawImage(source, 0, cropY, srcW, cropH, 0, 0, srcW, cropH);

    // Subtle soft fade on the bottom 22px so the waist edge blends cleanly in portrait and landscape
    const fadeH = Math.max(12, Math.round(cropH * 0.035));
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createLinearGradient(0, cropH - fadeH, 0, cropH);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 1)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, cropH - fadeH, srcW, fadeH);
    ctx.restore();

    canvasTex.refresh();
    return waistKey;
  }

  private formatBestText(best: number): string {
    return `自己ベスト：${best.toLocaleString()} 点`;
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(w: number, h: number): void {
    const isPortrait = h > w * 1.05;

    // Sky & Machiya parallax fit
    this.bgSky.setSize(w, h);
    const skyScale = h / 1024;
    this.bgSky.setTileScale(skyScale, skyScale);

    const groundH = Math.max(76, Math.round(h * 0.14));
    this.groundStrip.setPosition(0, h - groundH);
    this.groundStrip.setSize(w, groundH);
    const gScale = groundH / 220;
    this.groundStrip.setTileScale(gScale, gScale);

    const machiyaH = Math.round(h * 0.62);
    this.bgMachiya.setPosition(0, h - groundH - machiyaH + 24);
    this.bgMachiya.setSize(w, machiyaH);
    const mScale = machiyaH / 1024;
    this.bgMachiya.setTileScale(mScale, mScale);

    const veil = this.children.getByName('veil') as Phaser.GameObjects.Rectangle | null;
    if (veil) {
      veil.setSize(w, h);
    }

    // Mute button top-right with safe margin
    this.muteBtn.setPosition(w - 64, 34);

    if (isPortrait) {
      // Portrait layout: Title at top, enlarged waist-shot Ayame cleanly between Title and Best/CTA (zero overlap!)
      const titleScale = Math.min(1, (w - 28) / 430);
      const titleHalfH = 62 * titleScale;
      const titleY = Math.max(66 + titleHalfH, h * 0.145);
      this.titleGroup.setScale(titleScale).setPosition(w * 0.5, titleY);

      const guideScale = Math.min(1, (w - 24) / 360);
      const guideY = Math.min(h - 44, h * 0.935);
      this.guideBox.setScale(guideScale).setPosition(w * 0.5, guideY);

      const startBtnScale = Math.min(1, (w - 40) / 280);
      const startBtnY = Math.min(guideY - 76, h * 0.835);
      this.startBtn.setScale(startBtnScale).setPosition(w * 0.5, startBtnY);

      const bestY = startBtnY - 108;
      this.children.getByName('levels')?.setPosition(w/2,startBtnY-66).setScale(Math.min(1,w/315));
      this.bestText.setPosition(w * 0.5, bestY);

      const artTopLimit = titleY + titleHalfH + 6;
      const artBottomLimit = bestY - 20;
      const availH = Math.max(160, artBottomLimit - artTopLimit);
      // Keep both naginata-holding hands (spanning ~430px around center in 864px texture) comfortably inside viewport width
      const maxScaleByHands = (w - 16) / 440;
      const artScale = Math.min(availH / this.ayameArt.height, maxScaleByHands);
      this.ayameArt
        .setScale(artScale)
        .setOrigin(0.5, 1)
        .setPosition(w * 0.5, artBottomLimit);
    } else {
      // Landscape layout: Title & CTA on left, enlarged waist-shot Ayame rising from bottom-right with zero overlap
      const leftX = w * 0.30;
      const titleScale = Math.min(1, (w * 0.48) / 430, (h * 0.30) / 124);
      this.titleGroup.setScale(titleScale).setPosition(leftX, h * 0.24);

      this.bestText.setPosition(leftX,h*.415);
      this.children.getByName('levels')?.setPosition(leftX,h*.505).setScale(Math.min(1,h/520,w/560));

      const btnScale = Math.min(1, h / 460);
      this.startBtn.setScale(btnScale).setPosition(leftX, h * 0.635);

      const guideScale = Math.min(1, (w * 0.50) / 420, h / 480);
      this.guideBox.setScale(guideScale).setPosition(leftX, Math.min(h - 42, h * 0.85));

      const leftUiRightEdge = leftX + Math.max(215 * titleScale, 130 * btnScale);
      const artX = Math.max(w * 0.75, leftUiRightEdge + (w - leftUiRightEdge) * 0.52);
      const availH = h * 0.96;
      // Lower hand + naginata shaft extend ~270px left of center in texture; keep clear of left UI column
      const maxScaleByLeftClearance = Math.max(0.25, (artX - leftUiRightEdge - 8) / 275);
      const artScale = Math.min(availH / this.ayameArt.height, maxScaleByLeftClearance);
      this.ayameArt
        .setScale(artScale)
        .setOrigin(0.5, 1)
        .setPosition(artX, h);
    }
  }

  private beginGame(): void {
    if (this.starting) return;
    this.starting = true;
    sfx.unlock();
    sfx.playUiTap();
    this.scene.start('GameScene');
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const { width, height } = this.scale;

    // Gentle ukiyo-e parallax drift
    this.bgSky.tilePositionX += 14 * dt;
    this.bgMachiya.tilePositionX += 48 * dt;
    this.groundStrip.tilePositionX += 110 * dt;

    // Floating sakura petals
    for (const p of this.petals) {
      p.swayPhase += dt * 2.2;
      p.sprite.x += (p.vx + Math.sin(p.swayPhase) * 18) * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.rotSpeed * dt;
      if (p.sprite.x < -30 || p.sprite.y > height + 30) {
        p.sprite.x = Phaser.Math.Between(Math.floor(width * 0.15), width + 40);
        p.sprite.y = Phaser.Math.Between(-40, -10);
      }
    }
  }
}
