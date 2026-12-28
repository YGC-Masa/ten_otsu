import Phaser from 'phaser';
import { idolAudio } from '../audio';
import { generateRoundNotes } from '../chart';
import { getBestMap, getBestTimeFor, roundTimeSec } from '../storage';
import {
  ADVANCED_FLICK_COUNTS_PER_LANE,
  DIFFICULTIES,
  DIFFICULTY_INFO,
  FONT_DISPLAY,
  FONT_JP,
  INTERMEDIATE_PAIR_COUNTS,
  NOTES_PER_ROUND,
  PAIR_SIMULTANEOUS_WINDOW_MS,
  ROUND_FLICK_COUNTS,
  STAGE_H,
  STAGE_W,
  TOTAL_ROUNDS,
  type Difficulty,
  type GamePhase,
  type NoteType,
  type RoundNote,
  type RunStats,
} from '../types';

interface PointerTrack {
  pointerId: number;
  startX: number;
  startY: number;
  consumed: boolean;
  targetNoteId: number | null;
  targetLane: 'left' | 'right' | null;
}

interface PairPendingState {
  numberInGroup: number;
  firstNoteId: number;
  firstPointerId: number;
  elapsedMs: number;
}

interface NoteVisual {
  container: Phaser.GameObjects.Container;
  glowGfx: Phaser.GameObjects.Graphics;
  bodyGfx: Phaser.GameObjects.Graphics;
  centerText: Phaser.GameObjects.Text;
  badgeContainer: Phaser.GameObjects.Container;
  noteId: number;
  baseX: number;
  baseY: number;
  radius: number;
}

interface PenlightItem {
  sprite: Phaser.GameObjects.Image;
  baseScale: number;
  phaseOffset: number;
}

const FLICK_MOVE_THRESHOLD = 14;         // Short flick OK during drag
const FLICK_RELEASE_THRESHOLD = 12;      // Short flick OK on release
const COUNTDOWN_STEP_SEC = 0.55;         // Crisp 3 -> 2 -> 1 -> GO!
const ROUND_CLEAR_HOLD_SEC = 1.35;       // Short reaction display before next countdown

const RAINBOW_COLORS = [
  0xff4d88,
  0xff9f33,
  0xffe84d,
  0x4dff99,
  0x38d9ff,
  0xb266ff,
];

const ARROW_SYMBOL: Record<NoteType, string> = {
  tap: '●',
  up: '↑',
  down: '↓',
  left: '←',
  right: '→',
};

const VIEWER_NAMES = [
  'もも推し',
  'ピンクペンラ',
  'さくら組',
  '星くずファン',
  '最前列リスナー',
  '配信待機勢',
  '桃ちゃん神推し',
];

const START_COMMENTS = [
  'はじまったー！',
  '桃ちゃんかわいい！',
  '待機してました☆',
  'タイムアタックがんばれ！',
  'リアクション楽しみ♪',
];

const HIT_COMMENTS = [
  'はやい！！',
  'ナイス反応☆',
  'いいねー！',
  'かわいい〜！',
  'うまっ！',
  'テンポ最高♪',
  'おおお！',
  '神プレイ！',
];

const FLICK_COMMENTS = [
  'ナイスフリック☆',
  '華麗な矢印さばき！',
  'キレキレ！！',
  'お見事〜♪',
];

const PAIR_COMMENTS = [
  '同時押しキレイ！！',
  '虹ペア完璧☆',
  '2本指さばき神！',
  'シンクロ最高〜♪',
];

const CLEAR_COMMENTS = [
  '88888888',
  'はやっwww',
  '最高リアクション！',
  '桃ちゃん天才！',
  '神回きたー！！',
  '尊い…！',
];

export class LiveScene extends Phaser.Scene {
  private difficulty: Difficulty = 'beginner';
  private phase: GamePhase = 'countdown';
  private roundIndex = 0; // 0, 1, 2
  private roundNotes: RoundNote[] = [];

  // Progression pointers
  private nextNumber = 1;       // 1..8 (9 = done) for beginner & intermediate
  private leftNextNumber = 1;   // 1..8 (9 = done) for advanced left lane
  private rightNextNumber = 1;  // 1..8 (9 = done) for advanced right lane
  private pairPending: PairPendingState | null = null;
  private pairFailCount = 0;

  private lapTimes: number[] = [];
  private mistakeCount = 0;
  private totalClearedNotes = 0;

  // Clocks
  private roundTimeSec = 0; // Pure play time for current round (starts at GO!, stops on completion)
  private phaseTimer = 0;
  private elapsed = 0;
  private countdownStep = 3;
  private commentAutoTimer = 0;
  private viewerCount = 1240;

  // Visuals
  private momo!: Phaser.GameObjects.Image;
  private momoHalo!: Phaser.GameObjects.Image;
  private constellationGfx!: Phaser.GameObjects.Graphics;
  private laneGuideGfx!: Phaser.GameObjects.Graphics;
  private laneLabels: Phaser.GameObjects.Text[] = [];
  private noteVisuals = new Map<number, NoteVisual>();
  private penlights: PenlightItem[] = [];

  // Livestream HUD elements
  private liveDot!: Phaser.GameObjects.Arc;
  private viewerCountText!: Phaser.GameObjects.Text;
  private roundText!: Phaser.GameObjects.Text;
  private timerText!: Phaser.GameObjects.Text;
  private lapTexts: Phaser.GameObjects.Text[] = [];
  private muteBtnText!: Phaser.GameObjects.Text;

  // Momo speech reaction strip (top, clear of playfield)
  private momoSpeechText!: Phaser.GameObjects.Text;
  private momoSpeechContainer!: Phaser.GameObjects.Container;

  // Viewer comments strip (bottom, clear of playfield)
  private commentLines: string[] = [];
  private commentTextObjs: Phaser.GameObjects.Text[] = [];

  // Center banner (Countdown / GO! / Round Clear Lap)
  private centerBanner!: Phaser.GameObjects.Text;
  private centerSubBanner!: Phaser.GameObjects.Text;

  // Multi-touch pointer tracking by pointerId
  private pointers = new Map<number, PointerTrack>();
  private finished = false;
  private lastTouchAt = 0;
  private lastMuteToggleAt = 0;

  constructor() {
    super('LiveScene');
  }

  init(data?: { difficulty?: Difficulty }): void {
    this.difficulty =
      data?.difficulty && DIFFICULTIES.includes(data.difficulty)
        ? data.difficulty
        : 'beginner';
    this.phase = 'countdown';
    this.roundIndex = 0;
    this.roundNotes = [];
    this.nextNumber = 1;
    this.leftNextNumber = 1;
    this.rightNextNumber = 1;
    this.pairPending = null;
    this.pairFailCount = 0;
    this.lapTimes = [];
    this.mistakeCount = 0;
    this.totalClearedNotes = 0;

    this.roundTimeSec = 0;
    this.phaseTimer = 0;
    this.elapsed = 0;
    this.countdownStep = 3;
    this.commentAutoTimer = 0;
    this.viewerCount = 1240 + Math.floor(Math.random() * 80);

    this.noteVisuals.clear();
    this.penlights = [];
    this.lapTexts = [];
    this.laneLabels = [];
    this.commentLines = [];
    this.commentTextObjs = [];
    this.pointers.clear();
    this.finished = false;
    this.lastTouchAt = 0;
    this.lastMuteToggleAt = 0;
  }

  private getNoteRadius(): number {
    if (this.difficulty === 'advanced') return 32;
    if (this.difficulty === 'intermediate') return 38;
    return 42;
  }

  private getTapHitRadius(): number {
    return this.getNoteRadius() + 22;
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
    const currentPointers = this.input.manager?.pointersTotal ?? 2;
    if (currentPointers < 8) {
      this.input.addPointer(8 - currentPointers);
    }

    // 1. Background stage (existing)
    const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, 'stage_bg');
    const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
    bg.setScale(bgScale).setDepth(0);

    // Subtle dark veil so bright numbered notes & starry lines pop cleanly
    this.add.rectangle(STAGE_W / 2, STAGE_H / 2, STAGE_W, STAGE_H, 0x120524, 0.3).setDepth(1);

    // 2. Momo on stage (existing sprites: momo_sing / momo_smile / momo_kiss)
    this.momoHalo = this.add
      .image(STAGE_W / 2, 515, 'glow_pt')
      .setScale(6.2)
      .setTint(0xff99d6)
      .setAlpha(0.28)
      .setDepth(6);

    this.momo = this.add
      .image(STAGE_W / 2, 528, 'momo_sing')
      .setScale(0.52)
      .setAlpha(0.84)
      .setDepth(8);

    // 3. Audience penlights along bottom edge (existing)
    this.createPenlights();

    // 4. Advanced lane divider + Constellation guide lines layer
    this.laneGuideGfx = this.add.graphics().setDepth(24);
    this.setupAdvancedLaneOverlay();
    this.constellationGfx = this.add.graphics().setDepth(30);

    // 5. Livestream Top HUD + Momo Reaction Speech Strip + Bottom Viewer Comments
    this.createHud();
    this.createMomoReactionStrip();
    this.createViewerCommentsStrip();

    // 6. Center announcements (3, 2, 1, GO! / Round Clear Lap)
    this.centerBanner = this.add
      .text(STAGE_W / 2, 430, '3', {
        fontFamily: FONT_DISPLAY,
        fontSize: '96px',
        color: '#ffe96b',
        stroke: '#b8146b',
        strokeThickness: 12,
        shadow: { offsetX: 0, offsetY: 6, color: '#3b0529', blur: 12, fill: true, stroke: true },
      })
      .setOrigin(0.5)
      .setDepth(160);

    this.centerSubBanner = this.add
      .text(STAGE_W / 2, 512, '', {
        fontFamily: FONT_JP,
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#fff0f8',
        stroke: '#59083a',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(160);

    // 7. Input handlers (multi-touch by pointerId + mouse + keyboard fallback)
    this.bindInputs();

    // Seed initial livestream comments
    this.pushViewerComment(START_COMMENTS[0]);
    this.pushViewerComment(START_COMMENTS[1]);
    this.pushViewerComment(START_COMMENTS[3]);

    // Begin Round 1 countdown
    this.beginRoundCountdown(0);
  }

  private setupAdvancedLaneOverlay(): void {
    this.laneGuideGfx.clear();
    if (this.difficulty !== 'advanced') return;

    // Subtle vertical divider between Left (Pink) and Right (Cyan) play zones
    this.laneGuideGfx.lineStyle(2, 0xffffff, 0.22);
    for (let y = 200; y < 768; y += 22) {
      this.laneGuideGfx.lineBetween(STAGE_W / 2, y, STAGE_W / 2, y + 11);
    }

    const leftLbl = this.add
      .text(STAGE_W * 0.25, 196, '◀ 左ピンク 1〜8', {
        fontFamily: FONT_JP,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ff99d6',
        stroke: '#2c0726',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);

    const rightLbl = this.add
      .text(STAGE_W * 0.75, 196, '右水色 1〜8 ▶', {
        fontFamily: FONT_JP,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#7ce8ff',
        stroke: '#072238',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(26);

    this.laneLabels = [leftLbl, rightLbl];
  }

  private createPenlights(): void {
    const count = 9;
    const tints = [0xffffff, 0xffb3e6, 0xffe89e, 0xffd1f0];
    for (let i = 0; i < count; i++) {
      const px = 42 + (i * (STAGE_W - 84)) / (count - 1);
      const py = STAGE_H - 8 + (i % 2 === 0 ? 0 : 8);
      const baseScale = 0.36;
      const sp = this.add
        .image(px, py, 'penlight')
        .setOrigin(0.5, 0.92)
        .setScale(baseScale)
        .setDepth(22)
        .setAlpha(0.86)
        .setTint(tints[i % tints.length]);

      this.penlights.push({
        sprite: sp,
        baseScale,
        phaseOffset: i * 0.42,
      });
    }
  }

  private createHud(): void {
    const diffInfo = DIFFICULTY_INFO[this.difficulty];

    // Top translucent stream HUD plate (y: 12..120, well above playfield y >= 232)
    const hudBg = this.add.graphics().setDepth(90);
    hudBg.fillStyle(0x1a0730, 0.86);
    hudBg.fillRoundedRect(12, 12, STAGE_W - 24, 108, 18);
    hudBg.lineStyle(2, diffInfo.accentColor, 0.82);
    hudBg.strokeRoundedRect(12, 12, STAGE_W - 24, 108, 18);

    // LIVE badge (top-left)
    const livePill = this.add.graphics().setDepth(95);
    livePill.fillStyle(0xd91445, 1);
    livePill.fillRoundedRect(24, 22, 82, 26, 13);
    livePill.lineStyle(1.5, 0xffffff, 0.9);
    livePill.strokeRoundedRect(24, 22, 82, 26, 13);

    this.liveDot = this.add.circle(38, 35, 5, 0xffffff, 1).setDepth(96);
    this.add
      .text(49, 35, 'LIVE', {
        fontFamily: FONT_DISPLAY,
        fontSize: '15px',
        color: '#ffffff',
      })
      .setOrigin(0, 0.5)
      .setDepth(96);

    // Viewer count next to LIVE badge
    this.viewerCountText = this.add
      .text(114, 35, `👁 ${this.viewerCount.toLocaleString()}`, {
        fontFamily: FONT_JP,
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#ffd6ee',
      })
      .setOrigin(0, 0.5)
      .setDepth(96);

    // Difficulty + Round indicator below LIVE badge
    this.roundText = this.add
      .text(26, 62, `【${diffInfo.label}】第1回 / ${TOTAL_ROUNDS}`, {
        fontFamily: FONT_JP,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffe885',
      })
      .setOrigin(0, 0.5)
      .setDepth(96);

    // Stopwatch readout (right of center, left of mute button)
    this.timerText = this.add
      .text(STAGE_W - 82, 46, '0.00 秒', {
        fontFamily: FONT_JP,
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fff6a6',
        stroke: '#59083a',
        strokeThickness: 6,
      })
      .setOrigin(1, 0.5)
      .setDepth(96);

    // Mute toggle button (top-right, 44x44 tap target)
    const muteBg = this.add
      .circle(STAGE_W - 42, 44, 22, 0x341154, 0.92)
      .setStrokeStyle(2, 0xffa6d8)
      .setDepth(96)
      .setInteractive({ useHandCursor: true });

    this.muteBtnText = this.add
      .text(STAGE_W - 42, 44, idolAudio.isMuted() ? '🔇' : '🔊', {
        fontFamily: FONT_DISPLAY,
        fontSize: '18px',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(97);

    muteBg.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isSyntheticMouse(p)) return;
      this.pointers.set(p.id, {
        pointerId: p.id,
        startX: p.x,
        startY: p.y,
        consumed: true,
        targetNoteId: null,
        targetLane: null,
      });
      const now = performance.now();
      if (now - this.lastMuteToggleAt < 250) return;
      this.lastMuteToggleAt = now;
      const muted = idolAudio.toggleMute();
      this.muteBtnText.setText(muted ? '🔇' : '🔊');
      this.syncHandle();
    });

    // 3 Lap Time Pills along bottom of HUD plate (y: 84..110)
    const pillW = 156;
    const startX = 26;
    const gap = 10;
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      const px = startX + i * (pillW + gap);
      const pillGfx = this.add.graphics().setDepth(94);
      pillGfx.fillStyle(0x2e114c, 0.92);
      pillGfx.fillRoundedRect(px, 84, pillW, 26, 13);
      pillGfx.lineStyle(1.5, 0xff99d2, 0.65);
      pillGfx.strokeRoundedRect(px, 84, pillW, 26, 13);

      const lapTxt = this.add
        .text(px + pillW / 2, 97, `${i + 1}回目: --.--`, {
          fontFamily: FONT_JP,
          fontSize: '13px',
          fontStyle: 'bold',
          color: '#e8d4ff',
        })
        .setOrigin(0.5)
        .setDepth(95);
      this.lapTexts.push(lapTxt);
    }
  }

  private createMomoReactionStrip(): void {
    // Compact Momo livestream speech bubble right below HUD (y: 128..178), never overlaps playfield
    this.momoSpeechContainer = this.add.container(STAGE_W / 2, 154).setDepth(92);

    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.93);
    bg.fillRoundedRect(-248, -24, 496, 48, 22);
    bg.lineStyle(3, 0xff59ab, 0.95);
    bg.strokeRoundedRect(-248, -24, 496, 48, 22);
    this.momoSpeechContainer.add(bg);

    const tagBg = this.add.graphics();
    tagBg.fillStyle(0xff4da6, 1);
    tagBg.fillRoundedRect(-236, -15, 52, 30, 14);
    this.momoSpeechContainer.add(tagBg);

    const tagTxt = this.add
      .text(-210, 0, '桃', {
        fontFamily: FONT_JP,
        fontSize: '16px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.momoSpeechContainer.add(tagTxt);

    this.momoSpeechText = this.add
      .text(-174, 0, '配信リアクションコーナー始まるよ〜♪', {
        fontFamily: FONT_JP,
        fontSize: '15px',
        fontStyle: 'bold',
        color: '#a80e5c',
      })
      .setOrigin(0, 0.5);
    this.momoSpeechContainer.add(this.momoSpeechText);
  }

  private setMomoReaction(text: string, textureKey?: 'momo_sing' | 'momo_smile' | 'momo_kiss'): void {
    if (this.momoSpeechText?.scene) {
      this.momoSpeechText.setText(text);
      this.tweens.killTweensOf(this.momoSpeechContainer);
      this.momoSpeechContainer.setScale(1.03);
      this.tweens.add({
        targets: this.momoSpeechContainer,
        scale: 1,
        duration: 180,
        ease: 'Quad.easeOut',
      });
    }
    if (textureKey && this.momo?.scene) {
      this.momo.setTexture(textureKey);
    }
  }

  private createViewerCommentsStrip(): void {
    // Non-intrusive livestream chat strip at bottom (y: 792..884, completely below notes)
    const chatBg = this.add.graphics().setDepth(85);
    chatBg.fillStyle(0x160629, 0.78);
    chatBg.fillRoundedRect(16, 792, STAGE_W - 32, 92, 16);
    chatBg.lineStyle(1.5, 0xff99d2, 0.5);
    chatBg.strokeRoundedRect(16, 792, STAGE_W - 32, 92, 16);

    for (let i = 0; i < 3; i++) {
      const t = this.add
        .text(30, 810 + i * 26, '', {
          fontFamily: FONT_JP,
          fontSize: '14px',
          fontStyle: 'bold',
          color: i === 2 ? '#fff4b8' : '#f2d9ff',
        })
        .setOrigin(0, 0.5)
        .setDepth(86);
      this.commentTextObjs.push(t);
    }
  }

  private pushViewerComment(message: string): void {
    const name = VIEWER_NAMES[Math.floor(Math.random() * VIEWER_NAMES.length)];
    const line = `${name}: ${message}`;
    this.commentLines.push(line);
    if (this.commentLines.length > 3) {
      this.commentLines.shift();
    }
    for (let i = 0; i < this.commentTextObjs.length; i++) {
      const obj = this.commentTextObjs[i];
      if (!obj?.scene) continue;
      obj.setText(this.commentLines[i] ?? '');
      obj.setAlpha(i === this.commentLines.length - 1 ? 1 : 0.78);
    }
  }

  private getRoundRuleHint(roundIdx: number): string {
    const roundNum = roundIdx + 1;
    if (this.difficulty === 'intermediate') {
      const pairs = INTERMEDIATE_PAIR_COUNTS[roundIdx] ?? 2;
      return `${roundNum}回目：虹ライン左右ペア ${pairs}組ミックス！`;
    }
    if (this.difficulty === 'advanced') {
      const flicks = ADVANCED_FLICK_COUNTS_PER_LANE[roundIdx] ?? 2;
      return `${roundNum}回目：左ピンク＆右水色 各1〜8（矢印${flicks}×2）`;
    }
    const flickCount = ROUND_FLICK_COUNTS[roundIdx] ?? 0;
    return flickCount === 0
      ? '1回目：全部タップ（●）！'
      : `${roundNum}回目：矢印フリック ${flickCount}個ミックス！`;
  }

  private beginRoundCountdown(roundIdx: number): void {
    this.roundIndex = roundIdx;
    this.phase = 'countdown';
    this.phaseTimer = 0;
    this.countdownStep = 3;
    this.roundTimeSec = 0;
    this.nextNumber = 1;
    this.leftNextNumber = 1;
    this.rightNextNumber = 1;
    this.pairPending = null;
    this.roundNotes = [];
    this.clearAllNoteVisuals();
    this.constellationGfx.clear();

    const roundNum = roundIdx + 1;
    const diffInfo = DIFFICULTY_INFO[this.difficulty];
    const ruleText = this.getRoundRuleHint(roundIdx);

    this.roundText.setText(`【${diffInfo.label}】第${roundNum}回 / ${TOTAL_ROUNDS}`);
    this.timerText.setText('0.00 秒');

    if (this.difficulty === 'intermediate') {
      const pairs = INTERMEDIATE_PAIR_COUNTS[roundIdx] ?? 2;
      this.setMomoReaction(
        `中級${roundNum}回目！虹ペア${pairs}組を2本指で同時にね♪`,
        'momo_sing',
      );
    } else if (this.difficulty === 'advanced') {
      this.setMomoReaction(
        `上級${roundNum}回目！左ピンク＆右水色どちらも8まで☆`,
        'momo_sing',
      );
    } else {
      const flickCount = ROUND_FLICK_COUNTS[roundIdx] ?? 0;
      this.setMomoReaction(
        flickCount === 0
          ? '1回目は全部タップ！1→8を素早く押してね♪'
          : `${roundNum}回目は矢印が${flickCount}個混ざるよ！準備はいい？`,
        'momo_sing',
      );
    }

    idolAudio.playCountdown(3);
    this.centerBanner.setY(430);
    this.centerSubBanner.setY(512);
    this.popBanner('3', ruleText);
    this.syncHandle();
  }

  private startActiveRound(): void {
    this.phase = 'playing';
    this.phaseTimer = 0;
    this.roundTimeSec = 0;
    this.nextNumber = 1;
    this.leftNextNumber = 1;
    this.rightNextNumber = 1;
    this.pairPending = null;
    this.pointers.clear();

    // Generate all non-overlapping notes simultaneously on GO!
    this.roundNotes = generateRoundNotes(this.roundIndex, this.difficulty);
    for (const note of this.roundNotes) {
      this.createNoteVisual(note);
    }
    this.renderConstellationAndNotes();

    idolAudio.playCountdown(0);
    this.centerBanner.setY(430);
    this.centerSubBanner.setY(512);
    this.popBanner('GO!', '');
    this.tweens.add({
      targets: this.centerBanner,
      alpha: 0,
      scale: 1.22,
      delay: 90,
      duration: 210,
      onComplete: () => {
        if (this.centerBanner?.scene && this.phase === 'playing') {
          this.centerBanner.setVisible(false);
        }
      },
    });
    this.centerSubBanner.setVisible(false);

    if (this.difficulty === 'intermediate') {
      this.setMomoReaction('スタート！虹ラインのペアは2本指で同時だよ☆', 'momo_sing');
    } else if (this.difficulty === 'advanced') {
      this.setMomoReaction('スタート！左も右も好きなペースで1→8へ☆', 'momo_sing');
    } else {
      this.setMomoReaction('スタート！光ってる番号から順番にね☆', 'momo_sing');
    }
    this.pushViewerComment(START_COMMENTS[Math.floor(Math.random() * START_COMMENTS.length)]);
    this.syncHandle();
  }

  private bindInputs(): void {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.isSyntheticMouse(p)) return;
      idolAudio.unlock();

      if (this.pointers.has(p.id)) return;

      const track: PointerTrack = {
        pointerId: p.id,
        startX: p.x,
        startY: p.y,
        consumed: false,
        targetNoteId: null,
        targetLane: null,
      };
      this.pointers.set(p.id, track);

      if (this.phase === 'playing') {
        this.handlePointerDownPlaying(p, track);
      }
    });

    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!p.isDown || this.phase !== 'playing') return;
      const track = this.pointers.get(p.id);
      if (!track || track.consumed) return;

      const dx = p.x - track.startX;
      const dy = p.y - track.startY;
      if (Math.hypot(dx, dy) >= FLICK_MOVE_THRESHOLD) {
        const dir = this.computeFlickDir(dx, dy);
        track.consumed = true;
        this.handlePointerFlick(dir, track);
      }
    });

    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const track = this.pointers.get(p.id);
      if (track && !track.consumed && this.phase === 'playing') {
        const dx = p.x - track.startX;
        const dy = p.y - track.startY;
        const dist = Math.hypot(dx, dy);
        if (dist >= FLICK_RELEASE_THRESHOLD) {
          const dir = this.computeFlickDir(dx, dy);
          track.consumed = true;
          this.handlePointerFlick(dir, track);
        } else {
          this.handleShortReleaseWithoutFlick(p, track);
        }
      }
      this.pointers.delete(p.id);
    });

    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => {
      this.pointers.delete(p.id);
    });

    this.input.on('pointercancel', (p: Phaser.Input.Pointer) => {
      this.pointers.delete(p.id);
    });

    this.input.on('gameout', () => {
      this.pointers.clear();
    });

    // Optional keyboard convenience for desktop players alongside mouse/touch
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      idolAudio.unlock();
      if (this.phase !== 'playing') return;
      const active = this.getPrimaryActiveNote();
      if (!active) return;

      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyZ') {
        if (this.difficulty === 'beginner') {
          if (active.type === 'tap') {
            this.completeSingleNote(active);
          } else {
            this.triggerWrongFeedback(active.id, '矢印方向へフリック！');
          }
        }
      } else if (this.difficulty === 'beginner') {
        if (e.code === 'ArrowUp' || e.code === 'KeyW') this.tryHandleBeginnerFlick('up');
        else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.tryHandleBeginnerFlick('down');
        else if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.tryHandleBeginnerFlick('left');
        else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.tryHandleBeginnerFlick('right');
      }
    });
  }

  private computeFlickDir(dx: number, dy: number): NoteType {
    return Math.abs(dx) >= Math.abs(dy)
      ? dx > 0
        ? 'right'
        : 'left'
      : dy > 0
        ? 'down'
        : 'up';
  }

  private getActiveNotesForCurrentStep(): RoundNote[] {
    if (this.difficulty === 'advanced') {
      const out: RoundNote[] = [];
      const l = this.getActiveLaneNote('left');
      const r = this.getActiveLaneNote('right');
      if (l) out.push(l);
      if (r) out.push(r);
      return out;
    }
    return this.roundNotes.filter(
      (n) => !n.cleared && n.numberInGroup === this.nextNumber,
    );
  }

  private getPrimaryActiveNote(): RoundNote | null {
    const list = this.getActiveNotesForCurrentStep();
    return list.length > 0 ? list[0] : null;
  }

  private getActiveLaneNote(lane: 'left' | 'right'): RoundNote | null {
    const targetNum = lane === 'left' ? this.leftNextNumber : this.rightNextNumber;
    if (targetNum > NOTES_PER_ROUND) return null;
    return (
      this.roundNotes.find(
        (n) => !n.cleared && n.lane === lane && n.numberInGroup === targetNum,
      ) ?? null
    );
  }

  private handlePointerDownPlaying(p: Phaser.Input.Pointer, track: PointerTrack): void {
    if (this.difficulty === 'advanced') {
      this.handlePointerDownAdvanced(p, track);
      return;
    }
    if (this.difficulty === 'intermediate') {
      this.handlePointerDownIntermediate(p, track);
      return;
    }
    this.handlePointerDownBeginner(p, track);
  }

  private handlePointerDownBeginner(p: Phaser.Input.Pointer, track: PointerTrack): void {
    const active = this.getPrimaryActiveNote();
    if (!active) return;

    if (active.type === 'tap') {
      const dTarget = Math.hypot(p.x - active.x, p.y - active.y);
      if (dTarget <= this.getTapHitRadius()) {
        track.consumed = true;
        track.targetNoteId = active.id;
        this.completeSingleNote(active);
        return;
      }

      // Check if player tapped a wrong (future) note -> gentle feedback, NO penalty!
      for (const n of this.roundNotes) {
        if (n.cleared || n.id === active.id) continue;
        if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
          track.consumed = true;
          this.triggerWrongFeedback(n.id, `次は ${active.numberInGroup} 番だよ！`);
          return;
        }
      }
    } else {
      track.targetNoteId = active.id;
    }
  }

  private handlePointerDownIntermediate(p: Phaser.Input.Pointer, track: PointerTrack): void {
    const activeList = this.getActiveNotesForCurrentStep();
    if (activeList.length === 0) return;

    // Single note step in intermediate behaves just like beginner
    if (activeList.length === 1) {
      const active = activeList[0];
      if (active.type === 'tap') {
        if (Math.hypot(p.x - active.x, p.y - active.y) <= this.getTapHitRadius()) {
          track.consumed = true;
          track.targetNoteId = active.id;
          this.completeSingleNote(active);
          return;
        }
        for (const n of this.roundNotes) {
          if (n.cleared || n.id === active.id) continue;
          if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
            track.consumed = true;
            this.triggerWrongFeedback(n.id, `次は ${active.numberInGroup} 番だよ！`);
            return;
          }
        }
      } else {
        track.targetNoteId = active.id;
      }
      return;
    }

    // Pair step: 2 notes with same numberInGroup
    const unlocked = activeList.filter((n) => n.id !== this.pairPending?.firstNoteId);
    const tapRadius = this.getTapHitRadius();

    // 1. Check direct tap hit on any unlocked tap note in the pair
    const hitTaps = unlocked
      .filter((n) => n.type === 'tap')
      .map((n) => ({ note: n, d: Math.hypot(p.x - n.x, p.y - n.y) }))
      .filter((item) => item.d <= tapRadius)
      .sort((a, b) => a.d - b.d);

    if (hitTaps.length > 0) {
      const chosen = hitTaps[0].note;
      track.consumed = true;
      track.targetNoteId = chosen.id;
      this.handlePairNoteHit(chosen, p.id);
      return;
    }

    // 2. Bind to an unlocked flick note in the pair (for tap+flick or double-flick)
    const flickCandidates = unlocked.filter((n) => n.type !== 'tap');
    if (flickCandidates.length > 0) {
      // Prefer a flick note not already claimed by another active finger
      const claimedIds = new Set<number>();
      for (const [pid, other] of this.pointers) {
        if (pid !== p.id && !other.consumed && other.targetNoteId !== null) {
          claimedIds.add(other.targetNoteId);
        }
      }
      const unclaimed = flickCandidates.filter((n) => !claimedIds.has(n.id));
      const pool = unclaimed.length > 0 ? unclaimed : flickCandidates;
      pool.sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y));
      track.targetNoteId = pool[0].id;
      return;
    }

    // 3. Both notes are tap notes and player tapped a wrong future note
    for (const n of this.roundNotes) {
      if (n.cleared || n.numberInGroup === this.nextNumber) continue;
      if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
        track.consumed = true;
        this.failAndResetActivePair(n.id, `次は ${this.nextNumber} 番の虹ペアを同時に！`);
        return;
      }
    }
  }

  private handlePointerDownAdvanced(p: Phaser.Input.Pointer, track: PointerTrack): void {
    const leftActive = this.getActiveLaneNote('left');
    const rightActive = this.getActiveLaneNote('right');
    const tapRadius = this.getTapHitRadius();

    // Check direct tap hit on either active lane's tap note
    const tapHits: Array<{ note: RoundNote; d: number }> = [];
    if (leftActive && leftActive.type === 'tap') {
      const d = Math.hypot(p.x - leftActive.x, p.y - leftActive.y);
      if (d <= tapRadius) tapHits.push({ note: leftActive, d });
    }
    if (rightActive && rightActive.type === 'tap') {
      const d = Math.hypot(p.x - rightActive.x, p.y - rightActive.y);
      if (d <= tapRadius) tapHits.push({ note: rightActive, d });
    }

    if (tapHits.length > 0) {
      tapHits.sort((a, b) => a.d - b.d);
      const chosen = tapHits[0].note;
      track.consumed = true;
      track.targetLane = chosen.lane ?? null;
      track.targetNoteId = chosen.id;
      this.completeAdvancedNote(chosen);
      return;
    }

    // Bind pointer to left or right lane for flicks (prefer direct proximity to active note, else screen half)
    let lane: 'left' | 'right' = p.x < STAGE_W / 2 ? 'left' : 'right';
    if (leftActive && Math.hypot(p.x - leftActive.x, p.y - leftActive.y) <= tapRadius + 10) {
      lane = 'left';
    } else if (rightActive && Math.hypot(p.x - rightActive.x, p.y - rightActive.y) <= tapRadius + 10) {
      lane = 'right';
    }

    track.targetLane = lane;
    const activeInLane = lane === 'left' ? leftActive : rightActive;
    track.targetNoteId = activeInLane ? activeInLane.id : null;

    // If active note in this lane is tap and user tapped a future note in this lane -> gentle nudge
    if (activeInLane && activeInLane.type === 'tap') {
      for (const n of this.roundNotes) {
        if (n.cleared || n.lane !== lane || n.id === activeInLane.id) continue;
        if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 10) {
          track.consumed = true;
          const laneName = lane === 'left' ? '左ピンク' : '右水色';
          this.triggerWrongFeedback(n.id, `${laneName}の次は ${activeInLane.numberInGroup} 番だよ！`);
          return;
        }
      }
    }
  }

  private handlePointerFlick(dir: NoteType, track: PointerTrack): void {
    if (this.difficulty === 'advanced') {
      this.tryHandleAdvancedFlick(dir, track);
      return;
    }
    if (this.difficulty === 'intermediate') {
      this.tryHandleIntermediateFlick(dir, track);
      return;
    }
    this.tryHandleBeginnerFlick(dir);
  }

  private handleShortReleaseWithoutFlick(p: Phaser.Input.Pointer, track: PointerTrack): void {
    const tapRadius = this.getTapHitRadius();
    if (this.difficulty === 'advanced') {
      const lane = track.targetLane ?? (p.x < STAGE_W / 2 ? 'left' : 'right');
      const active = this.getActiveLaneNote(lane);
      if (active && active.type !== 'tap' && Math.hypot(p.x - active.x, p.y - active.y) <= tapRadius) {
        this.triggerWrongFeedback(active.id, '矢印方向へフリック！');
      }
      return;
    }

    const activeList = this.getActiveNotesForCurrentStep();
    if (activeList.length === 1) {
      const active = activeList[0];
      if (active.type !== 'tap' && Math.hypot(p.x - active.x, p.y - active.y) <= tapRadius) {
        this.triggerWrongFeedback(active.id, '矢印方向へフリック！');
      }
      return;
    }

    if (activeList.length === 2 && track.targetNoteId !== null) {
      const target = activeList.find((n) => n.id === track.targetNoteId);
      if (target && target.type !== 'tap' && Math.hypot(p.x - target.x, p.y - target.y) <= tapRadius) {
        this.failAndResetActivePair(target.id, '矢印方向へフリック！ペアもう一回同時に！');
      }
    }
  }

  private tryHandleBeginnerFlick(dir: NoteType): void {
    const active = this.getPrimaryActiveNote();
    if (!active) return;

    if (active.type === 'tap') {
      this.triggerWrongFeedback(active.id, `${active.numberInGroup}番をタップ（●）！`);
      return;
    }

    if (active.type === dir) {
      this.completeSingleNote(active);
    } else {
      this.triggerWrongFeedback(active.id, `${ARROW_SYMBOL[active.type]} 方向へフリック！`);
    }
  }

  private tryHandleIntermediateFlick(dir: NoteType, track: PointerTrack): void {
    const activeList = this.getActiveNotesForCurrentStep();
    if (activeList.length === 0) return;

    // Single note step
    if (activeList.length === 1) {
      const active = activeList[0];
      if (active.type === 'tap') {
        this.triggerWrongFeedback(active.id, `${active.numberInGroup}番をタップ（●）！`);
        return;
      }
      if (active.type === dir) {
        this.completeSingleNote(active);
      } else {
        this.triggerWrongFeedback(active.id, `${ARROW_SYMBOL[active.type]} 方向へフリック！`);
      }
      return;
    }

    // Pair step
    const unlocked = activeList.filter((n) => n.id !== this.pairPending?.firstNoteId);
    let target = unlocked.find((n) => n.id === track.targetNoteId && n.type !== 'tap');
    if (!target) {
      const flicks = unlocked.filter((n) => n.type !== 'tap');
      if (flicks.length === 1) {
        target = flicks[0];
      } else if (flicks.length > 1) {
        const preferSide = track.startX < STAGE_W / 2 ? 'left' : 'right';
        target = flicks.find((n) => n.side === preferSide) ?? flicks[0];
      }
    }

    if (!target) {
      this.failAndResetActivePair(activeList[0].id, '虹ペアをタップ（●）で同時に！');
      return;
    }

    if (target.type === dir) {
      this.handlePairNoteHit(target, track.pointerId);
    } else {
      this.failAndResetActivePair(
        target.id,
        `${ARROW_SYMBOL[target.type]} 方向！ペアもう一回同時に！`,
      );
    }
  }

  private tryHandleAdvancedFlick(dir: NoteType, track: PointerTrack): void {
    const lane = track.targetLane ?? (track.startX < STAGE_W / 2 ? 'left' : 'right');
    const active = this.getActiveLaneNote(lane);
    if (!active) return;

    const laneName = lane === 'left' ? '左' : '右';
    if (active.type === 'tap') {
      this.triggerWrongFeedback(active.id, `${laneName}${active.numberInGroup}番をタップ（●）！`);
      return;
    }

    if (active.type === dir) {
      this.completeAdvancedNote(active);
    } else {
      this.triggerWrongFeedback(active.id, `${laneName}は ${ARROW_SYMBOL[active.type]} フリック！`);
    }
  }

  private handlePairNoteHit(note: RoundNote, pointerId: number): void {
    if (note.cleared) return;

    if (this.pairPending === null) {
      this.pairPending = {
        numberInGroup: note.numberInGroup,
        firstNoteId: note.id,
        firstPointerId: pointerId,
        elapsedMs: 0,
      };
      idolAudio.playNoteHit(note.numberInGroup, note.type !== 'tap');
      this.spawnTapBurst(note.x, note.y, 5, [0xffe866, 0xffffff]);
      this.renderConstellationAndNotes();
      this.syncHandle();
      return;
    }

    // Second note of the pair!
    if (
      this.pairPending.numberInGroup === note.numberInGroup &&
      this.pairPending.firstNoteId !== note.id
    ) {
      if (this.pairPending.elapsedMs <= PAIR_SIMULTANEOUS_WINDOW_MS) {
        const firstNote = this.roundNotes.find((n) => n.id === this.pairPending!.firstNoteId);
        this.pairPending = null;
        if (firstNote && !firstNote.cleared) {
          this.completePairNotes(firstNote, note);
        }
      } else {
        this.failAndResetActivePair(note.id, '250ms超過！もう一回ペア同時に！');
      }
    }
  }

  private failAndResetActivePair(noteId: number, hintText: string): void {
    this.pairPending = null;
    this.pairFailCount++;
    this.mistakeCount++;
    idolAudio.playWrongInput();

    // Gently shake both notes of the active pair and reset them for immediate re-input
    const activePair = this.getActiveNotesForCurrentStep();
    const shakeIds = activePair.length > 0 ? activePair.map((n) => n.id) : [noteId];
    for (const id of shakeIds) {
      this.shakeNoteVisual(id);
    }

    this.setMomoReaction(hintText);
    this.renderConstellationAndNotes();
    this.syncHandle();
  }

  private shakeNoteVisual(noteId: number): void {
    const vis = this.noteVisuals.get(noteId);
    if (!vis?.container?.scene) return;
    this.tweens.killTweensOf(vis.container);
    vis.container.x = vis.baseX;
    this.tweens.add({
      targets: vis.container,
      x: vis.baseX + 8,
      duration: 45,
      yoyo: true,
      repeat: 2,
      onComplete: () => {
        if (vis.container?.scene) vis.container.x = vis.baseX;
      },
    });
  }

  private triggerWrongFeedback(noteId: number, hintText: string): void {
    this.mistakeCount++;
    idolAudio.playWrongInput();
    this.shakeNoteVisual(noteId);
    this.setMomoReaction(hintText);
  }

  private spawnHitFeedback(note: RoundNote, label: string, colors: number[]): void {
    this.spawnTapBurst(note.x, note.y, 9, colors);
    const okTxt = this.add
      .text(note.x, note.y - 10, label, {
        fontFamily: FONT_DISPLAY,
        fontSize: '23px',
        color: colors[0] === 0x5ce6ff ? '#80f0ff' : '#ffe966',
        stroke: '#33062b',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(140)
      .setScale(0.7);
    this.tweens.add({
      targets: okTxt,
      y: note.y - 46,
      scale: 1.05,
      alpha: 0,
      duration: 360,
      ease: 'Cubic.easeOut',
      onComplete: () => okTxt.destroy(),
    });
  }

  private bounceMomoAndViewers(commentPool: string[], shouldPostComment: boolean): void {
    this.tweens.add({
      targets: this.momo,
      scaleX: 0.55,
      scaleY: 0.54,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
    this.viewerCount += 2 + Math.floor(Math.random() * 5);
    this.viewerCountText.setText(`👁 ${this.viewerCount.toLocaleString()}`);
    if (shouldPostComment) {
      this.pushViewerComment(commentPool[Math.floor(Math.random() * commentPool.length)]);
    }
  }

  private completeSingleNote(note: RoundNote): void {
    if (note.cleared) return;
    note.cleared = true;
    this.totalClearedNotes++;

    const isFlick = note.type !== 'tap';
    idolAudio.playNoteHit(note.numberInGroup, isFlick);

    const burstColors = isFlick
      ? [0x5ce6ff, 0xffe866, 0xffffff]
      : [0xff75be, 0xffe866, 0xffffff];
    this.spawnHitFeedback(note, isFlick ? 'NICE!' : 'OK!', burstColors);
    this.bounceMomoAndViewers(
      isFlick ? FLICK_COMMENTS : HIT_COMMENTS,
      isFlick || note.numberInGroup === 4 || note.numberInGroup === 7,
    );

    this.destroyNoteVisual(note.id);
    this.nextNumber++;

    if (this.nextNumber > NOTES_PER_ROUND) {
      this.finishCurrentRound();
      return;
    }

    this.renderConstellationAndNotes();
    this.syncHandle();
  }

  private completePairNotes(noteA: RoundNote, noteB: RoundNote): void {
    noteA.cleared = true;
    noteB.cleared = true;
    this.totalClearedNotes += 2;

    const anyFlick = noteA.type !== 'tap' || noteB.type !== 'tap';
    idolAudio.playNoteHit(noteA.numberInGroup, anyFlick);

    this.spawnHitFeedback(noteA, 'PAIR!', [0xffe866, 0xff75be, 0x5ce6ff]);
    this.spawnHitFeedback(noteB, 'PAIR!', [0x5ce6ff, 0xffe866, 0xff75be]);
    this.bounceMomoAndViewers(PAIR_COMMENTS, true);

    this.destroyNoteVisual(noteA.id);
    this.destroyNoteVisual(noteB.id);
    this.nextNumber++;

    if (this.nextNumber > NOTES_PER_ROUND) {
      this.finishCurrentRound();
      return;
    }

    this.renderConstellationAndNotes();
    this.syncHandle();
  }

  private completeAdvancedNote(note: RoundNote): void {
    if (note.cleared) return;
    note.cleared = true;
    this.totalClearedNotes++;

    const isLeft = note.lane === 'left';
    const isFlick = note.type !== 'tap';
    idolAudio.playNoteHit(note.numberInGroup, isFlick);

    const burstColors = isLeft
      ? [0xff75be, 0xffe866, 0xffffff]
      : [0x5ce6ff, 0xffe866, 0xffffff];
    this.spawnHitFeedback(note, isFlick ? 'NICE!' : 'OK!', burstColors);
    this.bounceMomoAndViewers(
      isFlick ? FLICK_COMMENTS : HIT_COMMENTS,
      isFlick || note.numberInGroup === 4 || note.numberInGroup === 8,
    );

    this.destroyNoteVisual(note.id);

    if (isLeft) {
      this.leftNextNumber++;
    } else {
      this.rightNextNumber++;
    }

    // Stop ONLY when BOTH left (1..8) AND right (1..8) are completely finished!
    if (this.leftNextNumber > NOTES_PER_ROUND && this.rightNextNumber > NOTES_PER_ROUND) {
      this.finishCurrentRound();
      return;
    }

    // If one side just finished while the other is still going, celebrate without stopping!
    if (isLeft && this.leftNextNumber > NOTES_PER_ROUND) {
      this.setMomoReaction('左ピンク完了！右水色もラストスパート♪', 'momo_smile');
      this.spawnLaneClearPop(STAGE_W * 0.25, 450, '左 CLEAR!', '#ff99d6');
    } else if (!isLeft && this.rightNextNumber > NOTES_PER_ROUND) {
      this.setMomoReaction('右水色完了！左ピンクもラストスパート♪', 'momo_smile');
      this.spawnLaneClearPop(STAGE_W * 0.75, 450, '右 CLEAR!', '#7ce8ff');
    }

    this.renderConstellationAndNotes();
    this.syncHandle();
  }

  private spawnLaneClearPop(x: number, y: number, text: string, color: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: FONT_JP,
        fontSize: '26px',
        fontStyle: 'bold',
        color,
        stroke: '#2c0726',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(145)
      .setScale(0.6);
    this.tweens.add({
      targets: t,
      y: y - 40,
      scale: 1.05,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private finishCurrentRound(): void {
    // Freeze pure play time immediately
    const lap = roundTimeSec(this.roundTimeSec);
    this.lapTimes.push(lap);
    this.timerText.setText(`${lap.toFixed(2)} 秒`);
    this.pairPending = null;

    // Update lap pill in HUD
    const lapTxt = this.lapTexts[this.roundIndex];
    if (lapTxt?.scene) {
      lapTxt.setText(`${this.roundIndex + 1}回目: ${lap.toFixed(2)}秒`);
      lapTxt.setColor('#ffe875');
    }

    this.constellationGfx.clear();
    this.clearAllNoteVisuals();

    this.phase = 'round_clear';
    this.phaseTimer = 0;

    const roundNum = this.roundIndex + 1;
    idolAudio.playRoundClear(roundNum);
    this.spawnCheerSparkles(22);

    // Momo short celebratory reaction + expression swap (smile / kiss)
    const fastThreshold = this.difficulty === 'advanced' ? 8.5 : this.difficulty === 'intermediate' ? 6.5 : 4.5;
    const fast = lap <= fastThreshold;
    const pose: 'momo_smile' | 'momo_kiss' = roundNum === TOTAL_ROUNDS || fast ? 'momo_kiss' : 'momo_smile';
    const reactions =
      roundNum === TOTAL_ROUNDS
        ? ['3回フィニッシュ！最高だったよ〜！', 'ぜんぶクリア！みんな大好きー♪']
        : fast
          ? ['はやい〜！神リアクション☆', 'すごーいっ！めっちゃ速いよ♪']
          : ['やったー！ナイス反応♪', 'いい感じ〜！次もいっくよー☆'];
    const msg = reactions[Math.floor(Math.random() * reactions.length)];
    this.setMomoReaction(msg, pose);

    // Pop lap banner above Momo's head so her smile/kiss expression stays fully visible
    this.centerBanner.setY(282);
    this.centerSubBanner.setY(346);
    const subMsg =
      roundNum < TOTAL_ROUNDS
        ? `次は第${roundNum + 1}回！`
        : '3回終了！結果発表へ♪';
    this.popBanner(`${lap.toFixed(2)}秒！`, `${roundNum}回目クリア・${subMsg}`);

    // Viewer celebration burst
    this.pushViewerComment(CLEAR_COMMENTS[Math.floor(Math.random() * CLEAR_COMMENTS.length)]);
    this.viewerCount += 18 + Math.floor(Math.random() * 20);
    this.viewerCountText.setText(`👁 ${this.viewerCount.toLocaleString()}`);

    this.syncHandle();
  }

  private goToResults(): void {
    if (this.finished) return;
    this.finished = true;
    const total = roundTimeSec(this.lapTimes.reduce((a, b) => a + b, 0));
    const stats: RunStats = {
      difficulty: this.difficulty,
      lapTimes: [...this.lapTimes],
      totalTimeSec: total,
      mistakeCount: this.mistakeCount,
    };
    this.scene.start('ResultScene', { stats });
  }

  private popBanner(mainText: string, subText: string): void {
    this.tweens.killTweensOf(this.centerBanner);
    this.centerBanner.setText(mainText).setVisible(true).setScale(0.48).setAlpha(1);
    this.centerSubBanner.setText(subText).setVisible(Boolean(subText)).setAlpha(1);
    this.tweens.add({
      targets: this.centerBanner,
      scale: 1,
      duration: 200,
      ease: 'Back.easeOut',
    });
  }

  private createNoteVisual(note: RoundNote): NoteVisual {
    const radius = this.getNoteRadius();
    const container = this.add
      .container(note.x, note.y)
      .setDepth(50 + (NOTES_PER_ROUND - note.numberInGroup));
    const glowGfx = this.add.graphics();
    const bodyGfx = this.add.graphics();
    const isTap = note.type === 'tap';

    // Determine fill/rim palette based on mode & lane
    let fillColor = isTap ? 0xff4da6 : 0x1cb2e8;
    let rimColor = isTap ? 0xfff0a6 : 0xffe866;
    let strokeHex = '#9e0b58';
    let badgeColor = isTap ? 0xffe866 : 0xff3b9a;
    let badgeTextColor = isTap ? '#c40e68' : '#ffffff';

    if (this.difficulty === 'advanced') {
      if (note.lane === 'left') {
        // Left lane: always Pink family
        fillColor = isTap ? 0xff4da6 : 0xd61e7e;
        rimColor = 0xffcce8;
        strokeHex = '#8a0a4d';
        badgeColor = isTap ? 0xffe866 : 0xff75be;
        badgeTextColor = isTap ? '#a80c5c' : '#ffffff';
      } else {
        // Right lane: always Aqua/Cyan family
        fillColor = isTap ? 0x1cb2e8 : 0x0e84c4;
        rimColor = 0xb8f4ff;
        strokeHex = '#074d78';
        badgeColor = isTap ? 0xffe866 : 0x38d9ff;
        badgeTextColor = isTap ? '#0a527a' : '#08253a';
      }
    } else if (note.isPair) {
      // Intermediate rainbow pair rim accent
      rimColor = 0xffe866;
    }

    bodyGfx.fillStyle(fillColor, 0.96);
    bodyGfx.fillCircle(0, 0, radius);
    bodyGfx.lineStyle(note.isPair ? 4.5 : 3.8, rimColor, 1);
    bodyGfx.strokeCircle(0, 0, radius);
    bodyGfx.lineStyle(2, 0xffffff, 0.78);
    bodyGfx.strokeCircle(0, 0, radius - 5.5);

    if (isTap) {
      bodyGfx.fillStyle(0xffffff, 0.3);
      bodyGfx.fillEllipse(-radius * 0.26, -radius * 0.42, radius * 0.56, radius * 0.28);
    } else {
      this.drawBoldArrow(bodyGfx, note.type, radius / 42);
    }

    const numFontSize = Math.round(radius * 1.04);
    const centerText = this.add
      .text(0, 1, isTap ? `${note.numberInGroup}` : '', {
        fontFamily: FONT_DISPLAY,
        fontSize: `${numFontSize}px`,
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: strokeHex,
        strokeThickness: 6,
      })
      .setOrigin(0.5);

    // Top-left badge: ● for Tap, clear number (1..8) for Flick
    const badgeOffset = Math.round(radius * 0.67);
    const badgeR = Math.round(radius * (isTap ? 0.35 : 0.43));
    const badgeContainer = this.add.container(-badgeOffset, -badgeOffset);
    const badgeCircle = this.add
      .circle(0, 0, badgeR, badgeColor, 1)
      .setStrokeStyle(2.2, 0xffffff);
    const badgeText = this.add
      .text(0, 0, isTap ? '●' : `${note.numberInGroup}`, {
        fontFamily: FONT_DISPLAY,
        fontSize: `${Math.round(badgeR * (isTap ? 0.92 : 1.15))}px`,
        color: badgeTextColor,
      })
      .setOrigin(0.5);
    badgeContainer.add([badgeCircle, badgeText]);

    container.add([glowGfx, bodyGfx, centerText, badgeContainer]);
    const visual: NoteVisual = {
      container,
      glowGfx,
      bodyGfx,
      centerText,
      badgeContainer,
      noteId: note.id,
      baseX: note.x,
      baseY: note.y,
      radius,
    };
    this.noteVisuals.set(note.id, visual);
    return visual;
  }

  private drawBoldArrow(g: Phaser.GameObjects.Graphics, dir: NoteType, scale: number): void {
    let angle = 0;
    if (dir === 'down') angle = Math.PI / 2;
    else if (dir === 'left') angle = Math.PI;
    else if (dir === 'up') angle = -Math.PI / 2;

    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const rot = (x: number, y: number): [number, number] => [
      (x * cos - y * sin) * scale,
      (x * sin + y * cos) * scale,
    ];

    const poly: Array<[number, number]> = [
      [-19, -7],
      [2, -7],
      [2, -17],
      [21, 0],
      [2, 17],
      [2, 7],
      [-19, 7],
    ].map(([x, y]) => rot(x, y));

    g.fillStyle(0xffffff, 1);
    g.lineStyle(3.5, 0x094570, 1);
    g.beginPath();
    g.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) {
      g.lineTo(poly[i][0], poly[i][1]);
    }
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  private destroyNoteVisual(noteId: number): void {
    const v = this.noteVisuals.get(noteId);
    if (!v) return;
    v.container.destroy(true);
    this.noteVisuals.delete(noteId);
  }

  private clearAllNoteVisuals(): void {
    for (const id of Array.from(this.noteVisuals.keys())) {
      this.destroyNoteVisual(id);
    }
  }

  private drawRainbowLink(ax: number, ay: number, bx: number, by: number, isActive: boolean): void {
    const dx = bx - ax;
    const dy = by - ay;
    const len = Math.hypot(dx, dy) || 1;
    // Normal vector perpendicular to pair line
    const nx = -dy / len;
    const ny = dx / len;
    const bandSpread = isActive ? 2.6 : 1.9;
    const alpha = isActive ? 0.92 : 0.62;
    const lineW = isActive ? 3.8 : 2.6;

    // Outer soft glow
    this.constellationGfx.lineStyle(isActive ? 18 : 12, 0xffffff, isActive ? 0.24 : 0.12);
    this.constellationGfx.lineBetween(ax, ay, bx, by);

    // 6-band rainbow spectrum
    const half = (RAINBOW_COLORS.length - 1) / 2;
    for (let i = 0; i < RAINBOW_COLORS.length; i++) {
      const offset = (i - half) * bandSpread;
      this.constellationGfx.lineStyle(lineW, RAINBOW_COLORS[i], alpha);
      this.constellationGfx.lineBetween(
        ax + nx * offset,
        ay + ny * offset,
        bx + nx * offset,
        by + ny * offset,
      );
    }

    // Traveling shimmer dots on active rainbow pair
    if (isActive) {
      const t = (this.elapsed * 2.6) % 1;
      const sx1 = Phaser.Math.Linear(ax, bx, t);
      const sy1 = Phaser.Math.Linear(ay, by, t);
      const sx2 = Phaser.Math.Linear(bx, ax, t);
      const sy2 = Phaser.Math.Linear(by, ay, t);
      this.constellationGfx.fillStyle(0xffffff, 0.96);
      this.constellationGfx.fillCircle(sx1, sy1, 5.5);
      this.constellationGfx.fillCircle(sx2, sy2, 5.5);
    }
  }

  private drawStarLineChain(
    points: Array<{ x: number; y: number; isActive: boolean }>,
    outerColor: number,
    activeOuterColor: number,
    dotColor: number,
  ): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const isNextSegment = a.isActive;

      this.constellationGfx.lineStyle(
        isNextSegment ? 8.5 : 4.2,
        isNextSegment ? activeOuterColor : outerColor,
        isNextSegment ? 0.56 : 0.28,
      );
      this.constellationGfx.lineBetween(a.x, a.y, b.x, b.y);

      this.constellationGfx.lineStyle(
        isNextSegment ? 3.2 : 1.8,
        0xffffff,
        isNextSegment ? 0.96 : 0.58,
      );
      this.constellationGfx.lineBetween(a.x, a.y, b.x, b.y);

      if (isNextSegment) {
        const t = (this.elapsed * 2.4) % 1;
        const sx = Phaser.Math.Linear(a.x, b.x, t);
        const sy = Phaser.Math.Linear(a.y, b.y, t);
        this.constellationGfx.fillStyle(dotColor, 0.98);
        this.constellationGfx.fillCircle(sx, sy, 5.5);
      }
    }
  }

  private renderConstellationAndNotes(): void {
    this.constellationGfx.clear();
    if (this.phase !== 'playing') return;

    const pulse = Math.sin(this.elapsed * 11);

    if (this.difficulty === 'advanced') {
      // Independent Pink (Left) & Cyan (Right) star lines
      const leftRem = this.roundNotes.filter((n) => !n.cleared && n.lane === 'left');
      const rightRem = this.roundNotes.filter((n) => !n.cleared && n.lane === 'right');

      this.drawStarLineChain(
        leftRem.map((n) => ({ x: n.x, y: n.y, isActive: n.numberInGroup === this.leftNextNumber })),
        0xff66b8,
        0xff99d6,
        0xffe875,
      );
      this.drawStarLineChain(
        rightRem.map((n) => ({ x: n.x, y: n.y, isActive: n.numberInGroup === this.rightNextNumber })),
        0x38d9ff,
        0x7ce8ff,
        0xffffff,
      );

      for (const n of this.roundNotes) {
        if (n.cleared) continue;
        const vis = this.noteVisuals.get(n.id);
        if (!vis) continue;
        const isCurrent =
          (n.lane === 'left' && n.numberInGroup === this.leftNextNumber) ||
          (n.lane === 'right' && n.numberInGroup === this.rightNextNumber);

        vis.glowGfx.clear();
        if (isCurrent) {
          const ringColor = n.lane === 'left' ? 0xff99d6 : 0x7ce8ff;
          const outerR = vis.radius + 11 + pulse * 3.5;
          vis.glowGfx.fillStyle(ringColor, 0.28 + pulse * 0.08);
          vis.glowGfx.fillCircle(0, 0, outerR + 5);
          vis.glowGfx.lineStyle(4.5, 0xfff280, 0.96);
          vis.glowGfx.strokeCircle(0, 0, outerR);
          vis.container.setScale(1.1 + pulse * 0.035);
          vis.container.setAlpha(1);
          vis.container.setDepth(75);
        } else {
          vis.container.setScale(0.93);
          vis.container.setAlpha(0.84);
          vis.container.setDepth(50 + (NOTES_PER_ROUND - n.numberInGroup));
        }
      }
      return;
    }

    // Beginner & Intermediate: Star line connecting step 1..8 (using pair midpoint for pairs)
    const stepAnchors: Array<{ x: number; y: number; isActive: boolean }> = [];
    for (let num = this.nextNumber; num <= NOTES_PER_ROUND; num++) {
      const group = this.roundNotes.filter((n) => !n.cleared && n.numberInGroup === num);
      if (group.length === 0) continue;
      if (group.length === 2) {
        stepAnchors.push({
          x: (group[0].x + group[1].x) / 2,
          y: (group[0].y + group[1].y) / 2,
          isActive: num === this.nextNumber,
        });
      } else {
        stepAnchors.push({
          x: group[0].x,
          y: group[0].y,
          isActive: num === this.nextNumber,
        });
      }
    }

    this.drawStarLineChain(stepAnchors, 0xff99d6, 0xffe875, 0xfff6a6);

    // Intermediate: draw rainbow lines linking every uncleared pair
    if (this.difficulty === 'intermediate') {
      for (let num = this.nextNumber; num <= NOTES_PER_ROUND; num++) {
        const pair = this.roundNotes.filter((n) => !n.cleared && n.isPair && n.numberInGroup === num);
        if (pair.length === 2) {
          this.drawRainbowLink(pair[0].x, pair[0].y, pair[1].x, pair[1].y, num === this.nextNumber);
        }
      }
    }

    // Highlight active target note(s)
    for (const n of this.roundNotes) {
      if (n.cleared) continue;
      const vis = this.noteVisuals.get(n.id);
      if (!vis) continue;

      const isCurrent = n.numberInGroup === this.nextNumber;
      const isPendingLocked = this.pairPending?.firstNoteId === n.id;

      vis.glowGfx.clear();
      if (isPendingLocked) {
        // First finger of pair hit -> bright white-cyan lock glow while awaiting partner within 250ms
        const outerR = vis.radius + 14;
        vis.glowGfx.fillStyle(0x7ce8ff, 0.45);
        vis.glowGfx.fillCircle(0, 0, outerR + 6);
        vis.glowGfx.lineStyle(5.5, 0xffffff, 1);
        vis.glowGfx.strokeCircle(0, 0, outerR);
        vis.container.setScale(1.14);
        vis.container.setAlpha(1);
        vis.container.setDepth(80);
      } else if (isCurrent) {
        const outerR = vis.radius + 13 + pulse * 3.8;
        vis.glowGfx.fillStyle(0xffe866, 0.26 + pulse * 0.08);
        vis.glowGfx.fillCircle(0, 0, outerR + 6);
        vis.glowGfx.lineStyle(5, 0xfff280, 0.96);
        vis.glowGfx.strokeCircle(0, 0, outerR);
        vis.container.setScale(1.09 + pulse * 0.035);
        vis.container.setAlpha(1);
        vis.container.setDepth(75);
      } else {
        vis.container.setScale(0.94);
        vis.container.setAlpha(0.84);
        vis.container.setDepth(50 + (NOTES_PER_ROUND - n.numberInGroup));
      }
    }
  }

  private spawnTapBurst(x: number, y: number, count: number, tints: number[]): void {
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 36 + Math.random() * 56;
      const key = i % 2 === 0 ? 'star_pt' : 'heart_pt';
      const pt = this.add
        .image(x, y, key)
        .setScale(0.32 + Math.random() * 0.34)
        .setTint(tints[i % tints.length])
        .setDepth(135);
      this.tweens.add({
        targets: pt,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        scale: 0.08,
        angle: (Math.random() - 0.5) * 240,
        duration: 360 + Math.random() * 160,
        ease: 'Quad.easeOut',
        onComplete: () => pt.destroy(),
      });
    }
  }

  private spawnCheerSparkles(count: number): void {
    for (let i = 0; i < count; i++) {
      const x = 35 + Math.random() * (STAGE_W - 70);
      const y = STAGE_H - 40 - Math.random() * 60;
      const pt = this.add
        .image(x, y, i % 3 === 0 ? 'heart_pt' : 'spark_pt')
        .setScale(0.4 + Math.random() * 0.5)
        .setTint(i % 2 === 0 ? 0xff85c2 : 0xffe866)
        .setDepth(130);
      this.tweens.add({
        targets: pt,
        y: y - 160 - Math.random() * 220,
        x: x + (Math.random() - 0.5) * 90,
        alpha: 0,
        duration: 800 + Math.random() * 450,
        ease: 'Quad.easeOut',
        onComplete: () => pt.destroy(),
      });
    }
  }

  private stepSimulation(dt: number): void {
    this.elapsed += dt;

    // Animate Momo & penlights smoothly
    const swayAngle = this.elapsed * Math.PI * 2;
    this.momo.y = 528 + Math.abs(Math.sin(swayAngle)) * -8;
    this.momo.rotation = Math.sin(swayAngle * 0.5) * 0.032;

    if (this.liveDot?.scene) {
      this.liveDot.setAlpha(0.45 + Math.abs(Math.sin(this.elapsed * 3.5)) * 0.55);
    }

    const cheerBoost = this.phase === 'round_clear' ? 1.45 : 1.0;
    for (const p of this.penlights) {
      p.sprite.rotation = Math.sin(swayAngle * cheerBoost + p.phaseOffset) * 0.24;
    }

    // Gentle ambient viewer comment trickle during play
    if (this.phase === 'playing') {
      this.commentAutoTimer += dt;
      if (this.commentAutoTimer >= 2.8) {
        this.commentAutoTimer = 0;
        this.pushViewerComment(HIT_COMMENTS[Math.floor(Math.random() * HIT_COMMENTS.length)]);
      }
    }

    // Phase state machine
    if (this.phase === 'countdown') {
      this.phaseTimer += dt;
      const stepIdx = Math.floor(this.phaseTimer / COUNTDOWN_STEP_SEC);
      const ruleHint = this.getRoundRuleHint(this.roundIndex);

      if (stepIdx === 1 && this.countdownStep === 3) {
        this.countdownStep = 2;
        idolAudio.playCountdown(2);
        this.popBanner('2', ruleHint);
      } else if (stepIdx === 2 && this.countdownStep === 2) {
        this.countdownStep = 1;
        idolAudio.playCountdown(1);
        this.popBanner(
          '1',
          this.difficulty === 'intermediate'
            ? '虹ペアは2本指同時（250ms以内）！'
            : this.difficulty === 'advanced'
              ? '左ピンク＆右水色どちらも8まで！'
              : '1→8を素早くつなごう！',
        );
      } else if (stepIdx >= 3 && this.countdownStep === 1) {
        this.countdownStep = 0;
        // Exact moment of GO!: spawn notes & start timer!
        this.startActiveRound();
      }
      return;
    }

    if (this.phase === 'playing') {
      this.roundTimeSec += dt;
      this.timerText.setText(`${this.roundTimeSec.toFixed(2)} 秒`);

      // Check Intermediate 250ms simultaneous pair window timeout
      if (this.pairPending !== null) {
        this.pairPending.elapsedMs += dt * 1000;
        if (this.pairPending.elapsedMs > PAIR_SIMULTANEOUS_WINDOW_MS) {
          this.failAndResetActivePair(
            this.pairPending.firstNoteId,
            '時間切れ(250ms)！ペアもう一回同時に！',
          );
        }
      }

      this.renderConstellationAndNotes();
      return;
    }

    if (this.phase === 'round_clear') {
      this.phaseTimer += dt;
      if (this.phaseTimer >= ROUND_CLEAR_HOLD_SEC) {
        if (this.roundIndex + 1 < TOTAL_ROUNDS) {
          this.beginRoundCountdown(this.roundIndex + 1);
        } else {
          this.goToResults();
        }
      }
    }
  }

  update(_time: number, delta: number): void {
    const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1000, 0.05)) : 0;
    this.stepSimulation(dt);
  }

  /** Deterministic simulation advance for window.game.sim(seconds). */
  public simAdvance(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds * 60));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
      this.stepSimulation(dt);
      if (this.finished) break;
    }
    this.syncHandle();
  }

  private syncHandle(): void {
    if (!window.game) return;
    const activeNotes = this.getActiveNotesForCurrentStep();
    const active = activeNotes[0] ?? null;
    const totalSoFar = this.lapTimes.reduce((a, b) => a + b, 0);
    const clearedInRound = this.roundNotes.filter((n) => n.cleared).length;
    const totalInRound = this.roundNotes.length || NOTES_PER_ROUND;

    window.game.state = {
      screen: 'playing',
      phase: this.phase,
      difficulty: this.difficulty,
      score: this.totalClearedNotes,
      roundIndex: this.roundIndex,
      roundNumber: this.roundIndex + 1,
      totalRounds: TOTAL_ROUNDS,
      nextNumber: active ? active.numberInGroup : NOTES_PER_ROUND + 1,
      leftNextNumber: this.difficulty === 'advanced' ? this.leftNextNumber : undefined,
      rightNextNumber: this.difficulty === 'advanced' ? this.rightNextNumber : undefined,
      pairPending: this.pairPending
        ? {
            numberInGroup: this.pairPending.numberInGroup,
            firstNoteId: this.pairPending.firstNoteId,
            elapsedMs: Math.round(this.pairPending.elapsedMs),
          }
        : null,
      pairFailCount: this.pairFailCount,
      notesClearedInRound: clearedInRound,
      totalNotesInRound: totalInRound,
      roundTimeSec: Math.round(this.roundTimeSec * 100) / 100,
      lapTimes: [...this.lapTimes],
      totalTimeSec: Math.round(totalSoFar * 100) / 100,
      bestTotalSec: getBestTimeFor(this.difficulty),
      bestByDifficulty: getBestMap(),
      muted: idolAudio.isMuted(),
    };

    window.game.getCurrentNotes = () =>
      this.roundNotes.map((n) => ({
        id: n.id,
        numberInGroup: n.numberInGroup,
        type: n.type,
        x: n.x,
        y: n.y,
        cleared: n.cleared,
        side: n.side,
        isPair: n.isPair,
        lane: n.lane,
      }));

    window.game.getActiveNotes = () =>
      this.getActiveNotesForCurrentStep().map((n) => ({
        id: n.id,
        roundIndex: n.roundIndex,
        numberInGroup: n.numberInGroup,
        type: n.type,
        x: n.x,
        y: n.y,
        side: n.side,
        isPair: n.isPair,
        lane: n.lane,
      }));

    window.game.getActiveNote = () => {
      const note = this.getPrimaryActiveNote();
      if (!note) return null;
      return {
        id: note.id,
        roundIndex: note.roundIndex,
        numberInGroup: note.numberInGroup,
        type: note.type,
        x: note.x,
        y: note.y,
        side: note.side,
        isPair: note.isPair,
        lane: note.lane,
      };
    };
  }
}
