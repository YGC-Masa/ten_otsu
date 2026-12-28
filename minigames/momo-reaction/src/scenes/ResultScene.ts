import Phaser from 'phaser';
import { idolAudio } from '../audio';
import {
  commitRunRecord,
  getBestMap,
  onRecordUpdated,
  resolveBestTime,
  roundTimeSec,
} from '../storage';
import {
  DEFAULT_BEST_TIME_SEC,
  DIFFICULTIES,
  DIFFICULTY_INFO,
  FONT_DISPLAY,
  FONT_JP,
  NOTES_PER_ROUND,
  STAGE_H,
  STAGE_W,
  TOTAL_ROUNDS,
  type Difficulty,
  type RunStats,
} from '../types';

export class ResultScene extends Phaser.Scene {
  private stats!: RunStats;
  private isNewBest = false;
  private bestTotalSec: number = DEFAULT_BEST_TIME_SEC;
  private momo!: Phaser.GameObjects.Image;
  private penlights: Phaser.GameObjects.Image[] = [];
  private elapsed = 0;
  private transitioning = false;
  private lastTouchAt = 0;
  private unsubRecord?: () => void;

  constructor() {
    super('ResultScene');
  }

  init(data?: { stats?: RunStats }): void {
    this.elapsed = 0;
    this.transitioning = false;
    this.lastTouchAt = 0;
    this.penlights = [];
    this.unsubRecord?.();
    this.unsubRecord = undefined;

    const rawDiff = data?.stats?.difficulty;
    const difficulty: Difficulty =
      rawDiff && DIFFICULTIES.includes(rawDiff) ? rawDiff : 'beginner';

    const rawLaps = data?.stats?.lapTimes;
    const laps =
      Array.isArray(rawLaps) && rawLaps.length === TOTAL_ROUNDS
        ? rawLaps.map((v) => roundTimeSec(v))
        : [0.01, 0.01, 0.01];
    const sum = roundTimeSec(laps.reduce((a, b) => a + b, 0));

    this.stats = {
      difficulty,
      lapTimes: laps,
      totalTimeSec: data?.stats?.totalTimeSec ? roundTimeSec(data.stats.totalTimeSec) : sum,
      mistakeCount: data?.stats?.mistakeCount ?? 0,
    };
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

  create(): void {
    const diff = this.stats.difficulty;
    const diffInfo = DIFFICULTY_INFO[diff];

    // Commit record synchronously for this difficulty so we know if it's a New Best
    const res = commitRunRecord(diff, this.stats.totalTimeSec);
    this.isNewBest = res.isNewBest;
    this.bestTotalSec = resolveBestTime(res.diffRecord.bestTotalSec);

    // Stage background
    const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, 'stage_bg');
    const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
    bg.setScale(bgScale).setDepth(0);

    // Warm celebratory glow
    this.add
      .image(STAGE_W / 2, 255, 'glow_pt')
      .setScale(7.5)
      .setTint(0xffa6d8)
      .setAlpha(0.36)
      .setDepth(2);

    // Swirling celebration particles
    this.add
      .particles(0, 0, 'star_pt', {
        x: { min: 20, max: STAGE_W - 20 },
        y: { min: -10, max: 30 },
        lifespan: 4500,
        speedY: { min: 35, max: 85 },
        speedX: { min: -25, max: 25 },
        scale: { start: 0.45, end: 0.1 },
        alpha: { start: 0.85, end: 0 },
        rotate: { min: 0, max: 360 },
        tint: [0xff85c2, 0xffe678, 0xffffff, 0x99ebff],
        frequency: 120,
      })
      .setDepth(4);

    // Momo pose (kiss on New Best, beaming smile otherwise)
    const momoKey = this.isNewBest ? 'momo_kiss' : 'momo_smile';
    this.momo = this.add.image(STAGE_W / 2 - 64, 252, momoKey).setScale(0.45).setDepth(10);

    // Speech bubble
    const bubble = this.add.container(STAGE_W / 2 + 106, 148).setDepth(14);
    const bGfx = this.add.graphics();
    bGfx.fillStyle(0xffffff, 0.96);
    bGfx.fillRoundedRect(-126, -46, 252, 90, 24);
    bGfx.fillTriangle(-88, 40, -62, 40, -104, 66);
    bGfx.lineStyle(4, 0xff59ab, 1);
    bGfx.strokeRoundedRect(-126, -46, 252, 90, 24);
    bubble.add(bGfx);

    const quoteStr = this.isNewBest
      ? `${diffInfo.label}新記録おめでとう！\nみんな大好きー！`
      : `${diffInfo.label}おつかれさまー！\nまた遊ぼうね♪`;
    const quote = this.add
      .text(0, -1, quoteStr, {
        fontFamily: FONT_JP,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#d91678',
        align: 'center',
        lineSpacing: 5,
      })
      .setOrigin(0.5);
    bubble.add(quote);

    this.tweens.add({
      targets: bubble,
      y: 142,
      duration: 950,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Header badge with difficulty name
    this.add
      .text(STAGE_W / 2, 44, `★ ${diffInfo.label} フィニッシュ！ ★`, {
        fontFamily: FONT_JP,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#ffe96b',
        stroke: '#8a0f52',
        strokeThickness: 8,
      })
      .setOrigin(0.5)
      .setDepth(20);

    // Result panel card
    const card = this.add.container(STAGE_W / 2, 608).setDepth(22);

    const panel = this.add.graphics();
    panel.fillStyle(0x1f0836, 0.92);
    panel.fillRoundedRect(-236, -200, 472, 400, 24);
    panel.lineStyle(3, diffInfo.accentColor, 0.95);
    panel.strokeRoundedRect(-236, -200, 472, 400, 24);
    card.add(panel);

    // Difficulty pill badge inside card
    const diffPillGfx = this.add.graphics();
    diffPillGfx.fillStyle(diffInfo.accentColor, 0.96);
    diffPillGfx.fillRoundedRect(-208, -182, 82, 30, 15);
    diffPillGfx.lineStyle(2, 0xffffff, 0.9);
    diffPillGfx.strokeRoundedRect(-208, -182, 82, 30, 15);
    card.add(diffPillGfx);

    card.add(
      this.add
        .text(-167, -167, diffInfo.label, {
          fontFamily: FONT_JP,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#ffffff',
          stroke: '#3a082c',
          strokeThickness: 3,
        })
        .setOrigin(0.5),
    );

    // Total Time (primary metric — shorter is better!)
    card.add(
      this.add
        .text(-114, -167, '合計タイム', {
          fontFamily: FONT_JP,
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#ffcce8',
        })
        .setOrigin(0, 0.5),
    );

    card.add(
      this.add
        .text(208, -148, `${this.stats.totalTimeSec.toFixed(2)} 秒`, {
          fontFamily: FONT_JP,
          fontSize: '38px',
          fontStyle: 'bold',
          color: '#ffe875',
          stroke: '#6b0a42',
          strokeThickness: 6,
        })
        .setOrigin(1, 0.5),
    );

    const bestLabel = this.add
      .text(
        -208,
        -102,
        `${diffInfo.label}ベスト: ${this.bestTotalSec.toFixed(2)} 秒`,
        {
          fontFamily: FONT_JP,
          fontSize: '17px',
          fontStyle: 'bold',
          color: '#e8d4ff',
        },
      )
      .setOrigin(0, 0.5);
    card.add(bestLabel);

    const newRecordBadge = this.add
      .text(208, -102, '★ NEW BEST! ★', {
        fontFamily: FONT_DISPLAY,
        fontSize: '19px',
        color: '#ffeb66',
        stroke: '#c91268',
        strokeThickness: 5,
      })
      .setOrigin(1, 0.5)
      .setVisible(this.isNewBest);
    card.add(newRecordBadge);

    if (this.isNewBest) {
      this.tweens.add({
        targets: newRecordBadge,
        scale: 1.12,
        duration: 450,
        yoyo: true,
        repeat: -1,
      });
    }

    // Divider line
    const div1 = this.add.graphics();
    div1.lineStyle(2, 0xff85c2, 0.45);
    div1.lineBetween(-210, -74, 210, -74);
    card.add(div1);

    // Individual 3-round lap times
    const roundDescs = diffInfo.roundDescs;
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      const rowY = -36 + i * 58;
      const rowBg = this.add.graphics();
      rowBg.fillStyle(0x321254, 0.72);
      rowBg.fillRoundedRect(-208, rowY - 22, 416, 44, 14);
      rowBg.lineStyle(1.5, 0xff99d6, 0.5);
      rowBg.strokeRoundedRect(-208, rowY - 22, 416, 44, 14);
      card.add(rowBg);

      card.add(
        this.add
          .text(-190, rowY, `${i + 1}回目`, {
            fontFamily: FONT_JP,
            fontSize: '20px',
            fontStyle: 'bold',
            color: '#ff99d6',
          })
          .setOrigin(0, 0.5),
      );

      card.add(
        this.add
          .text(-110, rowY, roundDescs[i] ?? '', {
            fontFamily: FONT_JP,
            fontSize: '13px',
            fontStyle: 'bold',
            color: '#d9c2f0',
          })
          .setOrigin(0, 0.5),
      );

      card.add(
        this.add
          .text(192, rowY, `${this.stats.lapTimes[i].toFixed(2)} 秒`, {
            fontFamily: FONT_JP,
            fontSize: '24px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(1, 0.5),
      );
    }

    // Footer caption explaining pure play time
    card.add(
      this.add
        .text(0, 146, '※カウントダウン・演出の待ち時間は除外（短いほど好記録）', {
          fontFamily: FONT_JP,
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#d2b8eb',
        })
        .setOrigin(0.5),
    );

    // Two big action buttons: 再挑戦 (same difficulty) & タイトル
    this.createActionButton(STAGE_W / 2 - 118, 858, `${diffInfo.label} 再挑戦`, 0xff59ab, 0xd41775, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      try {
        idolAudio.unlock();
        idolAudio.playButton();
      } catch {
        // Proceed even if audio fails
      }
      this.scene.start('LiveScene', { difficulty: diff });
    });

    this.createActionButton(STAGE_W / 2 + 118, 858, 'タイトル', 0x6f42b5, 0x452280, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      try {
        idolAudio.unlock();
        idolAudio.playButton();
      } catch {
        // Proceed even if audio fails
      }
      this.scene.start('TitleScene', { difficulty: diff });
    });

    // Penlights cheering at very bottom
    for (let i = 0; i < 9; i++) {
      const px = 42 + (i * (STAGE_W - 84)) / 8;
      const pl = this.add
        .image(px, STAGE_H - 6, 'penlight')
        .setOrigin(0.5, 0.92)
        .setScale(0.36)
        .setAlpha(0.85)
        .setDepth(18);
      this.penlights.push(pl);
    }

    try {
      idolAudio.playResultFanfare(this.isNewBest);
    } catch {
      // Never let audio failures block ResultScene
    }

    // If late hydration arrives with a historical time, update display preserving saved record
    this.unsubRecord = onRecordUpdated((updated) => {
      if (!this.scene.isActive() || !bestLabel.scene) return;
      const updatedBest = updated[diff].bestTotalSec;
      if (updatedBest !== null) {
        this.bestTotalSec = resolveBestTime(updatedBest);
        bestLabel.setText(`${diffInfo.label}ベスト: ${this.bestTotalSec.toFixed(2)} 秒`);
        if (this.stats.totalTimeSec > this.bestTotalSec && newRecordBadge.scene) {
          this.isNewBest = false;
          newRecordBadge.setVisible(false);
        }
      }
      this.syncHandle();
    });
    const cleanup = (): void => {
      this.unsubRecord?.();
      this.unsubRecord = undefined;
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);

    this.syncHandle();
  }

  private createActionButton(
    x: number,
    y: number,
    label: string,
    topColor: number,
    botColor: number,
    onClick: () => void,
  ): void {
    const container = this.add.container(x, y).setDepth(30);
    const g = this.add.graphics();
    g.fillGradientStyle(topColor, topColor, botColor, botColor, 1);
    g.fillRoundedRect(-104, -30, 208, 60, 30);
    g.lineStyle(3, 0xfff0a6, 0.95);
    g.strokeRoundedRect(-104, -30, 208, 60, 30);
    container.add(g);

    const text = this.add
      .text(0, 0, label, {
        fontFamily: FONT_JP,
        fontSize: '21px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#360a38',
        strokeThickness: 4,
      })
      .setOrigin(0.5);
    container.add(text);

    const zone = this.add.zone(0, 0, 214, 66).setInteractive({ useHandCursor: true });
    container.add(zone);
    zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.transitioning || this.isSyntheticMouse(p)) return;
      container.setScale(0.95);
      onClick();
    });
    zone.on('pointerup', () => {
      if (!this.transitioning && container.scene) container.setScale(1);
    });
  }

  update(_time: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1000, 0.05)) : 0;
    this.elapsed += dt;
    this.momo.y = 252 + Math.sin(this.elapsed * 3.0) * 5;
    const beat = this.elapsed * Math.PI * 2;
    this.penlights.forEach((pl, i) => {
      pl.rotation = Math.sin(beat + i * 0.4) * 0.22;
    });
  }

  private syncHandle(): void {
    if (!window.game) return;
    const diff = this.stats.difficulty;
    window.game.state = {
      screen: 'gameover',
      phase: 'result',
      difficulty: diff,
      score: TOTAL_ROUNDS * NOTES_PER_ROUND,
      roundIndex: TOTAL_ROUNDS,
      roundNumber: TOTAL_ROUNDS,
      totalRounds: TOTAL_ROUNDS,
      nextNumber: NOTES_PER_ROUND + 1,
      notesClearedInRound: NOTES_PER_ROUND,
      totalNotesInRound: NOTES_PER_ROUND,
      roundTimeSec: this.stats.lapTimes[TOTAL_ROUNDS - 1] ?? 0,
      lapTimes: [...this.stats.lapTimes],
      totalTimeSec: this.stats.totalTimeSec,
      bestTotalSec: this.bestTotalSec,
      bestByDifficulty: getBestMap(),
      isNewBest: this.isNewBest,
      muted: idolAudio.isMuted(),
    };
  }
}
