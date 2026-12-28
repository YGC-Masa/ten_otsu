import Phaser from 'phaser';
import { idolAudio } from '../audio';
import {
  getBestMap,
  getBestTimeFor,
  getCachedRecord,
  onRecordUpdated,
  resolveBestTime,
  startBackgroundHydration,
} from '../storage';
import {
  DIFFICULTIES,
  DIFFICULTY_INFO,
  FONT_DISPLAY,
  FONT_JP,
  NOTES_PER_ROUND,
  STAGE_H,
  STAGE_W,
  TOTAL_ROUNDS,
  type Difficulty,
  type SaveRecord,
} from '../types';

interface FloatingSpark {
  sprite: Phaser.GameObjects.Image;
  speedY: number;
  phase: number;
  baseX: number;
}

interface DiffCardUi {
  difficulty: Difficulty;
  container: Phaser.GameObjects.Container;
  bgGfx: Phaser.GameObjects.Graphics;
  selectedBadge: Phaser.GameObjects.Text;
  bestText: Phaser.GameObjects.Text;
}

export class TitleScene extends Phaser.Scene {
  private selectedDifficulty: Difficulty = 'beginner';
  private momo!: Phaser.GameObjects.Image;
  private penlights: Phaser.GameObjects.Image[] = [];
  private sparks: FloatingSpark[] = [];
  private liveDot!: Phaser.GameObjects.Arc;
  private elapsed = 0;
  private starting = false;
  private lastTouchAt = 0;
  private lastMuteToggleAt = 0;
  private muteBtnText!: Phaser.GameObjects.Text;
  private diffCards: DiffCardUi[] = [];
  private ruleSummaryText?: Phaser.GameObjects.Text;
  private startBtnText?: Phaser.GameObjects.Text;
  private unsubRecord?: () => void;

  constructor() {
    super('TitleScene');
  }

  init(data?: { difficulty?: Difficulty }): void {
    this.elapsed = 0;
    this.starting = false;
    this.lastTouchAt = 0;
    this.lastMuteToggleAt = 0;
    this.penlights = [];
    this.sparks = [];
    this.diffCards = [];
    this.ruleSummaryText = undefined;
    this.startBtnText = undefined;
    if (data?.difficulty && DIFFICULTIES.includes(data.difficulty)) {
      this.selectedDifficulty = data.difficulty;
    }
    this.unsubRecord?.();
    this.unsubRecord = undefined;
  }

  private isSyntheticMouse(p: Phaser.Input.Pointer): boolean {
    const pointerType = (p.event as PointerEvent | undefined)?.pointerType;
    const isTouch = Boolean(p.wasTouch || pointerType === 'touch');
    const now = performance.now();
    if (isTouch) {
      this.lastTouchAt = now;
      return false;
    }
    return this.lastTouchAt > 0 && now - this.lastTouchAt < 450;
  }

  private formatShortBest(bestTotalSec: number | null): string {
    return `ベスト ${resolveBestTime(bestTotalSec).toFixed(2)}秒`;
  }

  private applyRecordToUi(rec: SaveRecord): void {
    if (!this.scene.isActive()) return;
    for (const card of this.diffCards) {
      if (card.bestText?.scene) {
        card.bestText.setText(this.formatShortBest(rec[card.difficulty].bestTotalSec));
      }
    }
    this.syncHandle();
  }

  private drawDifficultyCard(card: DiffCardUi): void {
    if (!card.bgGfx?.scene) return;
    const isSelected = card.difficulty === this.selectedDifficulty;
    const info = DIFFICULTY_INFO[card.difficulty];
    const w = 158;
    const h = 104;

    card.bgGfx.clear();
    if (isSelected) {
      card.bgGfx.fillStyle(0x3a1263, 0.96);
      card.bgGfx.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
      card.bgGfx.lineStyle(3.5, 0xffe875, 1);
      card.bgGfx.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      card.bgGfx.lineStyle(2, info.accentColor, 0.95);
      card.bgGfx.strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 14);
      card.container.setScale(1.04);
      card.container.setDepth(29);
    } else {
      card.bgGfx.fillStyle(0x1f0a36, 0.86);
      card.bgGfx.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
      card.bgGfx.lineStyle(2, info.accentColor, 0.55);
      card.bgGfx.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      card.container.setScale(0.97);
      card.container.setDepth(27);
    }
    card.selectedBadge.setVisible(isSelected);
  }

  private selectDifficulty(diff: Difficulty, playSound = true): void {
    if (!DIFFICULTIES.includes(diff)) return;
    this.selectedDifficulty = diff;
    if (playSound) {
      try {
        idolAudio.unlock();
        idolAudio.playButton();
      } catch {
        // Ignore audio errors
      }
    }

    for (const card of this.diffCards) {
      this.drawDifficultyCard(card);
    }
    const info = DIFFICULTY_INFO[diff];
    if (this.ruleSummaryText?.scene) {
      this.ruleSummaryText.setText(info.ruleSummary);
    }
    if (this.startBtnText?.scene) {
      this.startBtnText.setText(`♪ ${info.label} 配信スタート！ ♪`);
    }
    this.syncHandle();
  }

  create(): void {
    const rec = getCachedRecord();

    // Stage background (existing)
    const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, 'stage_bg');
    const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
    bg.setScale(bgScale).setDepth(0);

    // Subtle dreamy top vignette for title contrast
    const topGrad = this.add.graphics().setDepth(2);
    topGrad.fillGradientStyle(0x1f0738, 0x1f0738, 0x1f0738, 0x1f0738, 0.78, 0.78, 0, 0);
    topGrad.fillRect(0, 0, STAGE_W, 255);

    // Ambient floating stars & hearts
    for (let i = 0; i < 24; i++) {
      const key = i % 3 === 0 ? 'heart_pt' : i % 2 === 0 ? 'spark_pt' : 'star_pt';
      const x = 30 + Math.random() * (STAGE_W - 60);
      const y = Math.random() * STAGE_H;
      const sp = this.add
        .image(x, y, key)
        .setDepth(5)
        .setScale(0.3 + Math.random() * 0.5)
        .setAlpha(0.45 + Math.random() * 0.45)
        .setTint(i % 2 === 0 ? 0xffa6d8 : 0xffe478);
      this.sparks.push({
        sprite: sp,
        speedY: 18 + Math.random() * 28,
        phase: Math.random() * Math.PI * 2,
        baseX: x,
      });
    }

    // Soft halo behind Momo
    const halo = this.add
      .image(STAGE_W / 2, 430, 'glow_pt')
      .setScale(6.2)
      .setTint(0xff99cc)
      .setAlpha(0.32)
      .setDepth(8);
    this.tweens.add({
      targets: halo,
      scale: 7.0,
      alpha: 0.44,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Momo title pose (existing illustration preserved prominently)
    this.momo = this.add.image(STAGE_W / 2, 444, 'momo_title').setScale(0.48).setDepth(12);

    // Cheering audience penlights along bottom edge (existing)
    const penCount = 9;
    for (let i = 0; i < penCount; i++) {
      const px = 42 + (i * (STAGE_W - 84)) / (penCount - 1);
      const py = STAGE_H - 14 + (i % 2 === 0 ? 0 : 10);
      const pl = this.add
        .image(px, py, 'penlight')
        .setOrigin(0.5, 0.92)
        .setScale(0.44)
        .setAlpha(0.88)
        .setDepth(15);
      this.penlights.push(pl);
    }

    // Top-left LIVE stream badge (safe area, clear of title)
    const liveBadge = this.add.container(22, 34).setDepth(35);
    const liveBg = this.add.graphics();
    liveBg.fillStyle(0xd91445, 0.96);
    liveBg.fillRoundedRect(0, -16, 108, 32, 16);
    liveBg.lineStyle(2, 0xffffff, 0.9);
    liveBg.strokeRoundedRect(0, -16, 108, 32, 16);
    liveBadge.add(liveBg);

    this.liveDot = this.add.circle(20, 0, 6, 0xffffff, 1);
    const liveLabel = this.add
      .text(34, 0, 'LIVE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5);
    liveBadge.add([this.liveDot, liveLabel]);

    // Decorative title emblem
    const titleGroup = this.add.container(STAGE_W / 2, 134).setDepth(25);

    const subRibbon = this.add.graphics();
    subRibbon.fillStyle(0xff4da6, 0.94);
    subRibbon.fillRoundedRect(-142, -74, 284, 28, 14);
    subRibbon.lineStyle(2, 0xffe680, 1);
    subRibbon.strokeRoundedRect(-142, -74, 284, 28, 14);
    titleGroup.add(subRibbon);

    const subLabel = this.add
      .text(0, -60, '★ 芝桜 桃の生配信スペシャル ★', {
        fontFamily: FONT_JP,
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fff8d6',
      })
      .setOrigin(0.5);
    titleGroup.add(subLabel);

    const titleLine1 = this.add
      .text(0, -16, '桃の配信', {
        fontFamily: FONT_JP,
        fontSize: '44px',
        fontStyle: 'bold',
        color: '#ffebf6',
        stroke: '#c81d77',
        strokeThickness: 10,
        shadow: { offsetX: 0, offsetY: 5, color: '#59083a', blur: 10, fill: true, stroke: true },
      })
      .setOrigin(0.5);
    titleGroup.add(titleLine1);

    const titleLine2 = this.add
      .text(0, 34, 'リアクションコーナー！', {
        fontFamily: FONT_JP,
        fontSize: '37px',
        fontStyle: 'bold',
        color: '#ffe875',
        stroke: '#b52275',
        strokeThickness: 9,
        shadow: { offsetX: 0, offsetY: 5, color: '#59083a', blur: 10, fill: true, stroke: true },
      })
      .setOrigin(0.5);
    titleGroup.add(titleLine2);

    this.tweens.add({
      targets: titleGroup,
      y: 140,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Difficulty Selection Cards (初級 / 中級 / 上級) + Each Personal Best
    const cardSpacing = 170;
    const cardY = 668;
    DIFFICULTIES.forEach((diff, idx) => {
      const info = DIFFICULTY_INFO[diff];
      const cx = STAGE_W / 2 + (idx - 1) * cardSpacing;
      const container = this.add.container(cx, cardY).setDepth(27);
      const bgGfx = this.add.graphics();
      container.add(bgGfx);

      const selectedBadge = this.add
        .text(0, -41, '★ 選択中 ★', {
          fontFamily: FONT_JP,
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#ffe875',
          stroke: '#59083a',
          strokeThickness: 3,
        })
        .setOrigin(0.5);
      container.add(selectedBadge);

      const labelTxt = this.add
        .text(0, -14, info.label, {
          fontFamily: FONT_JP,
          fontSize: '25px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#400a36',
          strokeThickness: 5,
        })
        .setOrigin(0.5);
      container.add(labelTxt);

      const shortDescTxt = this.add
        .text(0, 12, info.shortDesc, {
          fontFamily: FONT_JP,
          fontSize: '12px',
          fontStyle: 'bold',
          color: info.accentHex,
        })
        .setOrigin(0.5);
      container.add(shortDescTxt);

      const bestText = this.add
        .text(0, 34, this.formatShortBest(rec[diff].bestTotalSec), {
          fontFamily: FONT_JP,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#fff2a6',
        })
        .setOrigin(0.5);
      container.add(bestText);

      const hit = this.add.zone(0, 0, 162, 108).setInteractive({ useHandCursor: true });
      container.add(hit);
      hit.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (this.starting || this.isSyntheticMouse(p)) return;
        this.selectDifficulty(diff, true);
      });

      const ui: DiffCardUi = {
        difficulty: diff,
        container,
        bgGfx,
        selectedBadge,
        bestText,
      };
      this.diffCards.push(ui);
      this.drawDifficultyCard(ui);
    });

    // Dynamic rule summary pill for selected difficulty
    const rulePill = this.add.graphics().setDepth(26);
    rulePill.fillStyle(0x210a38, 0.88);
    rulePill.fillRoundedRect(STAGE_W / 2 - 246, 730, 492, 32, 16);
    rulePill.lineStyle(1.5, 0xffa6d8, 0.78);
    rulePill.strokeRoundedRect(STAGE_W / 2 - 246, 730, 492, 32, 16);

    this.ruleSummaryText = this.add
      .text(STAGE_W / 2, 746, DIFFICULTY_INFO[this.selectedDifficulty].ruleSummary, {
        fontFamily: FONT_JP,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffe6f4',
      })
      .setOrigin(0.5)
      .setDepth(27);

    // Big primary Start button (thumb-friendly >= 68px tall)
    const startBtn = this.add.container(STAGE_W / 2, 814).setDepth(30);
    const btnBg = this.add.graphics();
    const drawBtn = (pressed: boolean): void => {
      if (!btnBg.scene || !btnBg.active) return;
      btnBg.clear();
      btnBg.fillStyle(0x8c0e4f, 0.9);
      btnBg.fillRoundedRect(-170, pressed ? -28 : -24, 340, 68, 34);
      btnBg.fillGradientStyle(
        pressed ? 0xff4da6 : 0xff75be,
        pressed ? 0xff4da6 : 0xff75be,
        pressed ? 0xd91c7a : 0xf02e8c,
        pressed ? 0xd91c7a : 0xf02e8c,
        1,
      );
      btnBg.fillRoundedRect(-170, pressed ? -32 : -34, 340, 66, 33);
      btnBg.lineStyle(3, 0xfff2a6, 1);
      btnBg.strokeRoundedRect(-170, pressed ? -32 : -34, 340, 66, 33);
    };
    drawBtn(false);
    startBtn.add(btnBg);

    this.startBtnText = this.add
      .text(0, -1, `♪ ${DIFFICULTY_INFO[this.selectedDifficulty].label} 配信スタート！ ♪`, {
        fontFamily: FONT_JP,
        fontSize: '23px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#9e1158',
        strokeThickness: 5,
      })
      .setOrigin(0.5);
    startBtn.add(this.startBtnText);

    const hitZone = this.add
      .zone(0, 0, 360, 88)
      .setInteractive({ useHandCursor: true });
    startBtn.add(hitZone);

    hitZone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.starting || this.isSyntheticMouse(p)) return;
      drawBtn(true);
      this.startLive();
    });
    hitZone.on('pointerup', () => {
      if (!this.starting) drawBtn(false);
    });
    hitZone.on('pointerout', () => {
      if (!this.starting) drawBtn(false);
    });

    this.tweens.add({
      targets: startBtn,
      scale: 1.035,
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Control hint on dark translucent pill for crisp legibility over stage floor
    const hintPill = this.add.graphics().setDepth(26);
    hintPill.fillStyle(0x1f0836, 0.84);
    hintPill.fillRoundedRect(STAGE_W / 2 - 236, 866, 472, 28, 14);
    hintPill.lineStyle(1.5, 0xffa6d8, 0.65);
    hintPill.strokeRoundedRect(STAGE_W / 2 - 236, 866, 472, 28, 14);

    this.add
      .text(STAGE_W / 2, 880, '●タップ ／ ↑↓←→フリック（マルチタッチ同時操作対応・ペナルティなし）', {
        fontFamily: FONT_JP,
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#ffeef8',
      })
      .setOrigin(0.5)
      .setDepth(27);

    // Mute toggle button (top-right safe area, 46x46)
    const muteContainer = this.add.container(STAGE_W - 40, 38).setDepth(40);
    const muteCircle = this.add.circle(0, 0, 23, 0x260b40, 0.82).setStrokeStyle(2, 0xffa6d8);
    this.muteBtnText = this.add
      .text(0, 0, idolAudio.isMuted() ? '🔇' : '🔊', {
        fontFamily: FONT_DISPLAY,
        fontSize: '20px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    muteContainer.add([muteCircle, this.muteBtnText]);
    muteCircle.setInteractive({ useHandCursor: true }).on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isSyntheticMouse(p)) return;
      const now = performance.now();
      if (now - this.lastMuteToggleAt < 250) return;
      this.lastMuteToggleAt = now;
      const muted = idolAudio.toggleMute();
      this.muteBtnText.setText(muted ? '🔇' : '🔊');
      this.syncHandle();
    });

    // Keyboard shortcuts: Left/Right to switch difficulty, Enter/Space to start
    this.input.keyboard?.on('keydown-LEFT', () => {
      const idx = DIFFICULTIES.indexOf(this.selectedDifficulty);
      this.selectDifficulty(DIFFICULTIES[(idx + DIFFICULTIES.length - 1) % DIFFICULTIES.length], true);
    });
    this.input.keyboard?.on('keydown-RIGHT', () => {
      const idx = DIFFICULTIES.indexOf(this.selectedDifficulty);
      this.selectDifficulty(DIFFICULTIES[(idx + 1) % DIFFICULTIES.length], true);
    });
    this.input.keyboard?.on('keydown-ENTER', () => this.startLive());
    this.input.keyboard?.on('keydown-SPACE', () => this.startLive());

    // Subscribe to late background hydration updates & clean up on shutdown/destroy
    this.unsubRecord = onRecordUpdated((updated) => {
      this.applyRecordToUi(updated);
    });
    const cleanup = (): void => {
      this.unsubRecord?.();
      this.unsubRecord = undefined;
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);

    // Ensure background hydration has started (no-op if already completed or in flight)
    startBackgroundHydration();

    this.syncHandle();
  }

  private startLive(overrideDiff?: Difficulty): void {
    if (this.starting || !this.scene.isActive()) return;
    if (overrideDiff && DIFFICULTIES.includes(overrideDiff)) {
      this.selectedDifficulty = overrideDiff;
    }
    this.starting = true;
    try {
      idolAudio.unlock();
      idolAudio.playButton();
    } catch {
      // Proceed to LiveScene even if Web Audio initialization/unlock fails
    }
    this.scene.start('LiveScene', { difficulty: this.selectedDifficulty });
  }

  update(_time: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1000, 0.05)) : 0;
    this.elapsed += dt;

    // Gentle breathing / idol sway
    this.momo.y = 444 + Math.sin(this.elapsed * 2.8) * 6;
    this.momo.rotation = Math.sin(this.elapsed * 1.4) * 0.025;

    // Pulse LIVE dot
    if (this.liveDot?.scene) {
      this.liveDot.setAlpha(0.45 + Math.abs(Math.sin(this.elapsed * 3.2)) * 0.55);
    }

    // Sway audience penlights
    const beatPhase = this.elapsed * Math.PI * 2;
    this.penlights.forEach((pl, i) => {
      pl.rotation = Math.sin(beatPhase + i * 0.45) * 0.24;
    });

    // Float sparkles upward
    for (const sp of this.sparks) {
      sp.sprite.y -= sp.speedY * dt;
      sp.sprite.x = sp.baseX + Math.sin(this.elapsed * 1.6 + sp.phase) * 14;
      if (sp.sprite.y < -24) {
        sp.sprite.y = STAGE_H + 24;
      }
    }
  }

  private syncHandle(): void {
    if (!window.game) return;
    window.game.state = {
      screen: 'title',
      phase: 'title',
      difficulty: this.selectedDifficulty,
      score: 0,
      roundIndex: 0,
      roundNumber: 1,
      totalRounds: TOTAL_ROUNDS,
      nextNumber: 1,
      notesClearedInRound: 0,
      totalNotesInRound: NOTES_PER_ROUND,
      roundTimeSec: 0,
      lapTimes: [],
      totalTimeSec: 0,
      bestTotalSec: getBestTimeFor(this.selectedDifficulty),
      bestByDifficulty: getBestMap(),
      muted: idolAudio.isMuted(),
    };
    window.game.selectDifficulty = (diff: Difficulty) => this.selectDifficulty(diff, false);
    window.game.startLive = (diff?: Difficulty) => this.startLive(diff);
  }
}
