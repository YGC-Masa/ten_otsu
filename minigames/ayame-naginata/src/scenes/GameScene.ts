import Phaser from 'phaser';
import { getAnimMeta, playAlignedAnim, type AnimKey } from '../animHelper';
import { sfx } from '../audio';
import {
  AREA_1_END,
  AREA_2_END,
  buildCourseTimeline,
  getAreaAtTime,
  getAreaLabel,
  TOTAL_RUN_SECONDS,
} from '../levelData';
import { getBestScore, recordRunScore } from '../storage';
import type { AreaId, GameScreen, RunResult, ScheduledObstacle } from '../types';

type PlayerActionState = 'run' | 'slash' | 'vault' | 'slide' | 'air_spin' | 'deflect' | 'trip' | 'goal';

interface ActiveObstacle {
  data: ScheduledObstacle;
  worldX: number;
  resolved: boolean;
  hit: boolean;
  sprite?: Phaser.GameObjects.Image;
  cueContainer?: Phaser.GameObjects.Container;
  gapGraphic?: Phaser.GameObjects.Graphics;
  subTiles?: Array<{
    sprite: Phaser.GameObjects.Image;
    offsetX: number;
    deflected: boolean;
    vx: number;
    vy: number;
    rot: number;
  }>;
  airCueShown?: boolean;
  shattering?: boolean;
  shatterDone?: boolean;
}

interface FloatingPetal {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  rotSpeed: number;
}

const BASE_SPEED = 430; // Virtual world px/sec
const OUGI_SPEED_MULT = 3;
const GRAVITY = 1580;
const JUMP_VY = -724;
const AIR_SLASH_VY = -255;

export class GameScene extends Phaser.Scene {
  // Visual layers
  private bgSky!: Phaser.GameObjects.TileSprite;
  private bgMachiya!: Phaser.GameObjects.TileSprite;
  private groundCobble!: Phaser.GameObjects.TileSprite;
  private groundRoof!: Phaser.GameObjects.TileSprite;
  private gapMaskGraphics!: Phaser.GameObjects.Graphics;
  private vfxGraphics!: Phaser.GameObjects.Graphics;

  // Entities
  private player!: Phaser.GameObjects.Sprite;
  private maneki!: Phaser.GameObjects.Sprite;
  private castleGate?: Phaser.GameObjects.Image;
  private obstacles: ActiveObstacle[] = [];
  private petals: FloatingPetal[] = [];

  // HUD
  private hudContainer!: Phaser.GameObjects.Container;
  private timerText!: Phaser.GameObjects.Text;
  private areaText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private gaugePetals: Phaser.GameObjects.Arc[] = [];
  private gaugeLabel!: Phaser.GameObjects.Text;
  private ougiBarBg!: Phaser.GameObjects.Rectangle;
  private ougiBarFill!: Phaser.GameObjects.Rectangle;
  private muteBtn!: Phaser.GameObjects.Container;
  private muteLabel!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;

  // Cut-in & Goal overlays
  private cutinGroup!: Phaser.GameObjects.Container;
  private goalBubble!: Phaser.GameObjects.Container;

  // Layout metrics
  private viewW = 1280;
  private viewH = 720;
  private worldScale = 1;
  private playerBaseX = 240;
  private groundY = 540;

  // Simulation state
  private screenState: GameScreen = 'countdown';
  private countdownTimer = 2.1;
  private lastCountdownBeat = 4;
  private elapsed = 0;
  private runDistance = 0;
  private currentArea: AreaId = 'cobble';
  private score = 0;
  private combo = 0;
  private maxCombo = 0;
  private clearedCount = 0;
  private ougiCount = 0;
  private gauge = 0; // 0..5

  // Player kinematics & action state
  private playerState: PlayerActionState = 'run';
  private playerOffsetY = 0; // <= 0 when airborne
  private playerVy = 0;
  private playerOffsetX = 0; // dips negative on trip
  private actionTimer = 0;
  private invulnTimer = 0;
  private airSlashUsed = false;
  private vaultPoleX: number | null = null;
  private vaultPoleTimer = 0;

  // Ultimate (奥義『桜花乱舞』)
  private cutinTimer = 0;
  private ougiActive = false;
  private ougiRemaining = 0;

  // Goal sequence
  private goalTimer = 0;
  private gateWorldX = 0;
  private manekiOffsetX = -220;

  // Input & gesture tracking
  private pointerDown = false;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerDownTime = 0;
  private gestureConsumed = false;
  private holdingDeflect = false;
  private keyHoldDeflect = false;
  private bufferedAction: 'tap' | 'up' | 'down' | null = null;
  private bufferedTimer = 0;
  private gamepadPrevButtons: boolean[] = [];

  // Visual FX timers
  private slashArcTimer = 0;
  private slashArcAngle = 0;
  private ougiStormTick = 0;
  private hitstopTimer = 0;
  private isPausedSim = false;

  constructor() {
    super('GameScene');
  }

  init(): void {
    this.screenState = 'countdown';
    this.countdownTimer = 2.05;
    this.lastCountdownBeat = 4;
    this.registry.set('fell',false); this.elapsed = 0;
    this.runDistance = 0;
    this.currentArea = 'cobble';
    this.score = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.clearedCount = 0;
    this.ougiCount = 0;
    this.gauge = 0;

    this.playerState = 'run';
    this.playerOffsetY = 0;
    this.playerVy = 0;
    this.playerOffsetX = 0;
    this.actionTimer = 0;
    this.invulnTimer = 0;
    this.airSlashUsed = false;
    this.vaultPoleX = null;
    this.vaultPoleTimer = 0;

    this.cutinTimer = 0;
    this.ougiActive = false;
    this.ougiRemaining = 0;
    this.goalTimer = 0;
    this.manekiOffsetX = -260;

    this.pointerDown = false;
    this.gestureConsumed = false;
    this.holdingDeflect = false;
    this.keyHoldDeflect = false;
    this.bufferedAction = null;
    this.bufferedTimer = 0;
    this.slashArcTimer = 0;
    this.ougiStormTick = 0;
    this.hitstopTimer = 0;
    this.isPausedSim = false;
    this.obstacles = [];
    this.petals = [];
    this.castleGate = undefined;
  }

  create(): void {
    const { width, height } = this.scale;
    this.viewW = width;
    this.viewH = height;

    // 1. Multi-layer parallax backgrounds
    this.bgSky = this.add.tileSprite(0, 0, width, height, 'bg_sky').setOrigin(0, 0).setDepth(0);
    this.bgMachiya = this.add.tileSprite(0, 0, width, height, 'bg_machiya').setOrigin(0, 0).setDepth(2);
    this.groundCobble = this.add.tileSprite(0, 0, width, 200, 'ground_cobble').setOrigin(0, 0).setDepth(6);
    this.groundRoof = this.add
      .tileSprite(0, 0, width, 200, 'ground_roof')
      .setOrigin(0, 0)
      .setDepth(6)
      .setVisible(false);

    this.gapMaskGraphics = this.add.graphics().setDepth(7);
    this.vfxGraphics = this.add.graphics().setDepth(22);

    // 2. Build all scheduled obstacles along the 60-second course
    const timeline = buildCourseTimeline();
    for (const item of timeline) {
      this.createObstacleEntity(item);
    }

    // Castle gate at 60s
    this.gateWorldX = TOTAL_RUN_SECONDS * BASE_SPEED + 160;
    this.castleGate = this.add.image(-9999, 0, 'castle_gate').setOrigin(0.5, 1).setDepth(18);

    // 3. Giant Maneki-Neko (appears in Area 3 behind Ayame)
    const manekiKey = this.anims.exists('maneki_chase') ? 'maneki_chase__f000' : 'maneki_idle';
    this.maneki = this.add.sprite(-9999, 0, manekiKey).setDepth(14).setVisible(false);
    if (this.anims.exists('maneki_chase')) {
      playAlignedAnim(this, this.maneki, 'maneki_chase', false, 1.0);
    } else {
      this.maneki.setOrigin(0.5, 1);
    }

    // 4. Chibi Ayame player sprite
    const ayameKey = this.anims.exists('ayame_run') ? 'ayame_run__f000' : 'ayame_idle';
    this.player = this.add.sprite(0, 0, ayameKey).setDepth(16);
    this.playPlayerAnim('ayame_run', false);

    // 5. Ambient drifting sakura petals
    for (let i = 0; i < 18; i++) {
      const p = this.add
        .image(Phaser.Math.Between(0, width), Phaser.Math.Between(0, height), 'sakura_petal')
        .setDepth(24)
        .setScale(Phaser.Math.FloatBetween(0.45, 0.95))
        .setAlpha(Phaser.Math.FloatBetween(0.55, 0.9));
      this.petals.push({
        sprite: p,
        vx: Phaser.Math.FloatBetween(-160, -70),
        vy: Phaser.Math.FloatBetween(25, 70),
        rotSpeed: Phaser.Math.FloatBetween(-3, 3),
      });
    }

    // 6. HUD, Banner, Cut-in, Goal Bubble
    this.createHud();
    this.createCutInOverlay();
    this.createGoalBubble();

    // 7. Full-screen Gesture + Keyboard Controls
    this.setupInput();

    // 8. Responsive layout
    this.layout(width, height);
    this.scale.on('resize', this.handleResize, this);

    this.events.once('shutdown', () => {
      this.scale.off('resize', this.handleResize, this);
    });

    // Expose deterministic hooks on window.game
    this.syncWindowGame();
    if (window.game) {
      window.game.triggerAction = (act) => this.handleDebugAction(act);
      window.game.pause = () => {
        this.isPausedSim = true;
      };
      window.game.resume = () => {
        this.isPausedSim = false;
      };
    }
  }

  private createObstacleEntity(item: ScheduledObstacle): void {
    const worldX = item.time * BASE_SPEED;
    const obs: ActiveObstacle = {
      data: item,
      worldX,
      resolved: false,
      hit: false,
    };

    if (item.kind === 'roof_gap') {
      obs.gapGraphic = this.add.graphics().setDepth(8);
    } else if (item.kind === 'roof_tile') {
      const count = item.tileCount ?? 2;
      obs.subTiles = [];
      for (let i = 0; i < count; i++) {
        const sp = this.add.image(-9999, 0, 'obs_roof_tile').setOrigin(0.5, 0.5).setDepth(15);
        obs.subTiles.push({
          sprite: sp,
          offsetX: i * 115,
          deflected: false,
          vx: 0,
          vy: 0,
          rot: 0,
        });
      }
    } else {
      const texMap: Record<string, string> = {
        bamboo_fence: 'obs_bamboo_fence',
        cargo: 'obs_cargo',
        wall: 'obs_wall',
        tall_bamboo: 'obs_tall_bamboo',
        cart: 'obs_cart',
      };
      const key = texMap[item.kind] ?? 'obs_bamboo_fence';
      obs.sprite = this.add.image(-9999, 0, key).setOrigin(0.5, 1).setDepth(15);
    }

    // Large, readable Japanese action cue badge floating above the obstacle
    obs.cueContainer = this.createActionCueBadge(item.cueText, item.action);
    this.obstacles.push(obs);
  }

  private createActionCueBadge(text: string, action: ScheduledObstacle['action']): Phaser.GameObjects.Container {
    const c = this.add.container(-9999, -9999).setDepth(26);
    const colorMap: Record<ScheduledObstacle['action'], { fill: number; border: number }> = {
      tap: { fill: 0xb8295c, border: 0xffd97a },
      up: { fill: 0x26659e, border: 0x8be4ff },
      gap_air: { fill: 0x22708f, border: 0xffe484 },
      down: { fill: 0x2a7a52, border: 0x9bffc4 },
      hold: { fill: 0x7b3294, border: 0xffc6ec },
    };
    const palette = colorMap[action];

    const label = this.add
      .text(0, 0, text, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#1b0d24',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const bw = Math.max(108, label.width + 26);
    const bh = 38;
    const bg = this.add.graphics();
    bg.fillStyle(palette.fill, 0.94);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    bg.lineStyle(2.5, palette.border, 1);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
    // Small downward pointer triangle
    bg.fillStyle(palette.fill, 0.94);
    bg.fillTriangle(-7, bh / 2 - 1, 7, bh / 2 - 1, 0, bh / 2 + 9);

    c.add([bg, label]);
    return c;
  }

  private createHud(): void {
    this.hudContainer = this.add.container(0, 0).setDepth(40);

    // Top-center Timer & Area plate (clear of top-left host menu & top-right mute)
    const centerPlate = this.add.graphics().setName('centerPlate');
    this.timerText = this.add
      .text(0, 0, '60.0', {
        fontFamily: 'SpectralBold, Georgia, serif',
        fontSize: '28px',
        fontStyle: 'bold',
        color: '#fff6d6',
        stroke: '#240f33',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0);

    this.areaText = this.add
      .text(0, 0, getAreaLabel('cobble'), {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffc6df',
        stroke: '#240f33',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0);

    // Score & Combo plate (top-left below host safe zone or right side)
    this.scoreText = this.add
      .text(0, 0, '0 点', {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffe596',
        stroke: '#230d30',
        strokeThickness: 4,
      })
      .setOrigin(0, 0);

    this.comboText = this.add
      .text(0, 0, '', {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ff9ec7',
        stroke: '#230d30',
        strokeThickness: 4,
      })
      .setOrigin(0, 0);

    // 花吹雪ゲージ (5 sakura petals)
    this.gaugeLabel = this.add
      .text(0, 0, '花吹雪', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#ffd7e9',
        stroke: '#240f33',
        strokeThickness: 3,
      })
      .setOrigin(0, 0.5);

    this.gaugePetals = [];
    for (let i = 0; i < 5; i++) {
      const dot = this.add.circle(0, 0, 8, 0x452754, 0.9).setStrokeStyle(2, 0xf2c572);
      this.gaugePetals.push(dot);
    }

    // Ougi active duration bar
    this.ougiBarBg = this.add
      .rectangle(0, 0, 160, 12, 0x261036, 0.9)
      .setStrokeStyle(2, 0xffd76e)
      .setOrigin(0.5)
      .setVisible(false);
    this.ougiBarFill = this.add
      .rectangle(0, 0, 156, 8, 0xff94c8, 1)
      .setOrigin(0, 0.5)
      .setVisible(false);

    // Mute toggle top-right
    this.muteBtn = this.add.container(0, 0);
    const mBg = this.add.graphics();
    mBg.fillStyle(0x1f1030, 0.8);
    mBg.fillRoundedRect(-44, -22, 88, 44, 22);
    mBg.lineStyle(1.5, 0xe8c474, 0.85);
    mBg.strokeRoundedRect(-44, -22, 88, 44, 22);
    this.muteLabel = this.add
      .text(0, 0, sfx.isMuted() ? '音：消' : '音：入', {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#fff4d6',
      })
      .setOrigin(0.5);
    const mZone = this.add.zone(0, 0, 88, 44).setInteractive({ useHandCursor: true });
    mZone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      pointer.event?.stopPropagation?.();
      this.gestureConsumed = true;
      const muted = sfx.toggleMute();
      this.muteLabel.setText(muted ? '音：消' : '音：入');
      if (!muted) sfx.playUiTap();
    });
    this.muteBtn.add([mBg, this.muteLabel, mZone]);

    // Center dramatic banner (Countdown / Area transition / Ougi callout)
    this.bannerText = this.add
      .text(0, 0, '', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '58px',
        fontStyle: 'bold',
        color: '#fff8e1',
        stroke: '#3a1147',
        strokeThickness: 8,
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(45);

    this.hudContainer.add([
      centerPlate,
      this.timerText,
      this.areaText,
      this.scoreText,
      this.comboText,
      this.gaugeLabel,
      ...this.gaugePetals,
      this.ougiBarBg,
      this.ougiBarFill,
      this.muteBtn,
    ]);
    this.hudContainer.setScrollFactor(0, 0, true);
  }

  private createCutInOverlay(): void {
    this.cutinGroup = this.add.container(0, 0).setDepth(60).setVisible(false);
    const backdrop = this.add.rectangle(0, 0, 2000, 2000, 0x160724, 0.72).setName('cutinBg');
    const band = this.add.rectangle(0, 0, 2000, 240, 0x3f1459, 0.92).setStrokeStyle(4, 0xffd773).setName('cutinBand');
    const art = this.add.image(0, 0, 'art_cutin').setName('cutinArt');
    const lineText = this.add
      .text(0, 0, '「お覚悟は、よろしくて？」', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '34px',
        fontStyle: 'bold',
        color: '#fff8de',
        stroke: '#330c42',
        strokeThickness: 7,
      })
      .setOrigin(0.5)
      .setName('cutinLine');
    const ougiTitle = this.add
      .text(0, 0, '奥義『桜花乱舞』', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '26px',
        fontStyle: 'bold',
        color: '#ffb7db',
        stroke: '#2c0b38',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setName('cutinTitle');

    this.cutinGroup.add([backdrop, band, art, lineText, ougiTitle]);
  }

  private createGoalBubble(): void {
    this.goalBubble = this.add.container(0, 0).setDepth(55).setVisible(false);
    const text = this.add
      .text(0, 0, '「……最後のは、何なんでしょうね？」', {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#2c1238',
        align: 'center',
      })
      .setOrigin(0.5);

    const bw = text.width + 38;
    const bh = text.height + 26;
    const bg = this.add.graphics();
    bg.fillStyle(0xfff9f0, 0.96);
    bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
    bg.lineStyle(3, 0xb8295c, 1);
    bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
    bg.fillStyle(0xfff9f0, 0.96);
    bg.fillTriangle(-10, bh / 2 - 2, 10, bh / 2 - 2, 0, bh / 2 + 14);

    this.goalBubble.add([bg, text]);
  }

  private setupInput(): void {
    // Full-screen touch / mouse gestures
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      sfx.unlock();
      if (this.screenState === 'goal' && this.goalTimer > 0.7) {
        this.finishToResult();
        return;
      }
      if (this.screenState !== 'playing') return;

      // Ignore taps on top-right mute button
      if (pointer.x > this.viewW - 115 && pointer.y < 70) return;

      this.pointerDown = true;
      this.pointerStartX = pointer.x;
      this.pointerStartY = pointer.y;
      this.pointerDownTime = this.time.now;
      this.gestureConsumed = false;
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.pointerDown || this.gestureConsumed || this.screenState !== 'playing') return;
      const dy = pointer.y - this.pointerStartY;
      if (dy <= -26) {
        this.gestureConsumed = true;
        this.holdingDeflect = false;
        this.queueAction('up');
      } else if (dy >= 26) {
        this.gestureConsumed = true;
        this.holdingDeflect = false;
        this.queueAction('down');
      }
    });

    const onPointerRelease = () => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      if (this.holdingDeflect) {
        this.holdingDeflect = false;
        this.endDeflectIfIdle();
        return;
      }
      if (!this.gestureConsumed && this.screenState === 'playing') {
        this.queueAction('tap');
      }
    };

    this.input.on('pointerup', onPointerRelease);
    this.input.on('pointerupoutside', onPointerRelease);

    // Keyboard controls for PC players
    const kb = this.input.keyboard;
    if (kb) {
      kb.on('keydown-SPACE', () => this.onKeyAction('tap'));
      kb.on('keydown-ENTER', () => this.onKeyAction('tap'));
      kb.on('keydown-Z', () => this.onKeyAction('tap'));
      kb.on('keydown-J', () => this.onKeyAction('tap'));

      kb.on('keydown-UP', () => this.onKeyAction('up'));
      kb.on('keydown-W', () => this.onKeyAction('up'));

      kb.on('keydown-DOWN', () => this.onKeyAction('down'));
      kb.on('keydown-S', () => this.onKeyAction('down'));

      const startHold = () => {
        if (this.screenState !== 'playing') return;
        sfx.unlock();
        this.keyHoldDeflect = true;
        this.startDeflect();
      };
      const endHold = () => {
        this.keyHoldDeflect = false;
        this.endDeflectIfIdle();
      };
      kb.on('keydown-SHIFT', startHold);
      kb.on('keyup-SHIFT', endHold);
      kb.on('keydown-X', startHold);
      kb.on('keyup-X', endHold);
      kb.on('keydown-K', startHold);
      kb.on('keyup-K', endHold);
      kb.on('keydown-RIGHT', startHold);
      kb.on('keyup-RIGHT', endHold);
      kb.on('keydown-D', startHold);
      kb.on('keyup-D', endHold);
    }
  }

  private onKeyAction(act: 'tap' | 'up' | 'down'): void {
    sfx.unlock();
    if (this.screenState === 'goal' && this.goalTimer > 0.7) {
      this.finishToResult();
      return;
    }
    if (this.screenState !== 'playing') return;
    this.queueAction(act);
  }

  private handleDebugAction(act: 'tap' | 'up' | 'down' | 'hold_start' | 'hold_end'): void {
    if (this.screenState !== 'playing') return;
    if (act === 'hold_start') {
      this.keyHoldDeflect = true;
      this.startDeflect();
    } else if (act === 'hold_end') {
      this.keyHoldDeflect = false;
      this.endDeflectIfIdle();
    } else {
      this.queueAction(act);
    }
  }

  private pollHardwareGamepad(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad) return;

    const btn = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
    const rising = (idx: number) => btn(idx) && !this.gamepadPrevButtons[idx];

    if (this.screenState === 'playing') {
      if (rising(0) || rising(2)) this.queueAction('tap'); // A / X
      if (rising(12) || rising(1)) this.queueAction('up'); // D-pad Up / B
      if (rising(13)) this.queueAction('down'); // D-pad Down
      const holdNow = btn(4) || btn(5) || btn(3); // L1 / R1 / Y
      if (holdNow && !this.keyHoldDeflect) {
        this.keyHoldDeflect = true;
        this.startDeflect();
      } else if (!holdNow && this.keyHoldDeflect) {
        this.keyHoldDeflect = false;
        this.endDeflectIfIdle();
      }
    }

    this.gamepadPrevButtons = pad.buttons.map((b) => b.pressed);
  }

  private queueAction(act: 'tap' | 'up' | 'down'): void {
    // Generous early input buffer (0.28s)
    this.bufferedAction = act;
    this.bufferedTimer = 0.28;
    this.tryConsumeBufferedAction();
  }

  private tryConsumeBufferedAction(): void {
    if (!this.bufferedAction || this.playerState === 'trip') return;

    const act = this.bufferedAction;
    const airborne = this.playerOffsetY < -6;

    if (act === 'up') {
      if (!airborne) {
        this.bufferedAction = null;
        this.performVault();
      }
    } else if (act === 'down') {
      if (!airborne) {
        this.bufferedAction = null;
        this.performSlide();
      }
    } else if (act === 'tap') {
      if (airborne && !this.airSlashUsed) {
        this.bufferedAction = null;
        this.performAirSpinSlash();
      } else if (!airborne) {
        this.bufferedAction = null;
        this.performSlash();
      }
    }
  }

  private performSlash(): void {
    this.playerState = 'slash';
    this.actionTimer = 0.34;
    this.slashArcTimer = 0.24;
    this.slashArcAngle = Phaser.Math.FloatBetween(-0.22, 0.22);
    this.playPlayerAnim('ayame_slash', false, 1.0);
    sfx.playSlash(this.combo);
    this.spawnSakuraBurst(this.player.x + 58 * this.worldScale, this.player.y - 54 * this.worldScale, 7);
    this.checkImmediateSlashHits();
  }

  private performVault(): void {
    this.playerState = 'vault';
    this.playerVy = JUMP_VY;
    this.playerOffsetY = -4;
    this.actionTimer = 0.75;
    this.airSlashUsed = false;
    this.vaultPoleX = this.runDistance + 24;
    this.vaultPoleTimer = 0.45;
    this.playPlayerAnim('ayame_vault', false, 1.0);
    sfx.playVault();
    this.spawnSakuraBurst(this.player.x + 20 * this.worldScale, this.groundY - 8, 8);
  }

  private performSlide(): void {
    this.playerState = 'slide';
    this.actionTimer = 0.56;
    this.playPlayerAnim('ayame_slide', false, 1.0);
    sfx.playSlide();
    this.spawnSakuraBurst(this.player.x - 10 * this.worldScale, this.groundY - 8, 5);
  }

  private performAirSpinSlash(): void {
    this.airSlashUsed = true;
    this.playerState = 'air_spin';
    this.playerVy = Math.min(this.playerVy, AIR_SLASH_VY);
    this.actionTimer = 0.38;
    this.slashArcTimer = 0.32;
    this.playPlayerAnim('ayame_spin', false, 1.35);
    sfx.playAirSpin();
    this.spawnSakuraBurst(this.player.x + 15 * this.worldScale, this.player.y - 48 * this.worldScale, 10);
  }

  private startDeflect(): void {
    if (this.playerState === 'trip' || this.playerOffsetY < -6) return;
    if (this.playerState !== 'deflect') {
      this.playerState = 'deflect';
      this.playPlayerAnim('ayame_spin', false, 1.45);
    }
  }

  private endDeflectIfIdle(): void {
    if (this.playerState === 'deflect' && !this.holdingDeflect && !this.keyHoldDeflect) {
      this.playerState = 'run';
      this.playPlayerAnim('ayame_run', false);
    }
  }

  private playPlayerAnim(key: AnimKey, ignoreIfPlaying = true, timeScale = 1): void {
    if (this.anims.exists(key)) {
      playAlignedAnim(this, this.player, key, ignoreIfPlaying, timeScale);
    } else {
      this.player.setTexture('ayame_idle').setOrigin(0.5, 1);
    }
  }

  private handleResize(gameSize: Phaser.Structs.Size): void {
    this.layout(gameSize.width, gameSize.height);
  }

  private layout(w: number, h: number): void {
    this.viewW = w;
    this.viewH = h;
    const isPortrait = h > w * 1.05;

    // Generous lookahead in portrait mode ("スマホ縦でも先が見える")!
    if (isPortrait) {
      this.worldScale = Phaser.Math.Clamp(w / 680, 0.52, 0.92);
      this.playerBaseX = Math.round(w * 0.20);
      this.groundY = Math.round(h * 0.69);
    } else {
      this.worldScale = Phaser.Math.Clamp(Math.min(w / 980, h / 560), 0.58, 1.15);
      this.playerBaseX = Math.round(w * 0.24);
      this.groundY = Math.round(h * 0.78);
    }

    // Backgrounds
    this.bgSky.setSize(w, h);
    const skyScale = h / 1024;
    this.bgSky.setTileScale(skyScale, skyScale);

    const groundH = Math.max(80, h - this.groundY + 16);
    this.groundCobble.setPosition(0, this.groundY - 4).setSize(w, groundH);
    const gScale = Math.max(groundH / 512, this.worldScale * 0.65);
    this.groundCobble.setTileScale(gScale, gScale);

    this.groundRoof.setPosition(0, this.groundY - 4).setSize(w, groundH);
    this.groundRoof.setTileScale(gScale, gScale);

    const machiyaH = Math.round(this.groundY * 0.74);
    this.bgMachiya.setPosition(0, this.groundY - machiyaH + 22).setSize(w, machiyaH);
    const mScale = machiyaH / 1024;
    this.bgMachiya.setTileScale(mScale, mScale);

    // Uniform scale on animated sprites (preserving animation.json origin alignment)
    this.player.setScale(this.worldScale);
    this.maneki.setScale(this.worldScale * 1.05);
    if (this.castleGate) {
      this.castleGate.setScale(this.worldScale * 0.86);
    }

    // HUD layout with safe margins
    const topSafe = isPortrait ? 52 : 16;
    const cx = w / 2;

    const plate = this.hudContainer.getByName('centerPlate') as Phaser.GameObjects.Graphics | null;
    if (plate) {
      plate.clear();
      plate.fillStyle(0x1f0e30, 0.78);
      plate.fillRoundedRect(cx - 88, topSafe - 4, 176, 62, 14);
      plate.lineStyle(2, 0xe8c474, 0.9);
      plate.strokeRoundedRect(cx - 88, topSafe - 4, 176, 62, 14);
    }

    this.timerText.setPosition(cx, topSafe + 2);
    this.areaText.setPosition(cx, topSafe + 34);

    // Score & gauge placed cleanly without colliding with top-left host menu
    if (isPortrait) {
      this.scoreText.setPosition(16, topSafe + 68);
      this.comboText.setPosition(16, topSafe + 94);
      this.gaugeLabel.setPosition(w - 158, topSafe + 80);
      for (let i = 0; i < 5; i++) {
        this.gaugePetals[i].setPosition(w - 94 + i * 20, topSafe + 80);
      }
      this.ougiBarBg.setPosition(cx, topSafe + 76);
      this.ougiBarFill.setPosition(cx - 78, topSafe + 76);
    } else {
      // Landscape: Score & Gauge right of center or bottom-safe left
      this.scoreText.setPosition(18, topSafe + 52);
      this.comboText.setPosition(18, topSafe + 78);
      this.gaugeLabel.setPosition(w - 224, topSafe + 56);
      for (let i = 0; i < 5; i++) {
        this.gaugePetals[i].setPosition(w - 158 + i * 22, topSafe + 56);
      }
      this.ougiBarBg.setPosition(cx, topSafe + 72);
      this.ougiBarFill.setPosition(cx - 78, topSafe + 72);
    }

    this.muteBtn.setPosition(w - 58, topSafe + 22);
    this.bannerText.setPosition(cx, isPortrait ? h * 0.36 : h * 0.34);

    // Cut-in overlay positioning
    const cutinBg = this.cutinGroup.getByName('cutinBg') as Phaser.GameObjects.Rectangle | null;
    const cutinBand = this.cutinGroup.getByName('cutinBand') as Phaser.GameObjects.Rectangle | null;
    const cutinArt = this.cutinGroup.getByName('cutinArt') as Phaser.GameObjects.Image | null;
    const cutinLine = this.cutinGroup.getByName('cutinLine') as Phaser.GameObjects.Text | null;
    const cutinTitle = this.cutinGroup.getByName('cutinTitle') as Phaser.GameObjects.Text | null;

    if (cutinBg) cutinBg.setPosition(cx, h / 2).setSize(w + 40, h + 40);
    if (cutinBand) cutinBand.setPosition(cx, h * 0.48).setSize(w + 40, isPortrait ? 260 : 240);
    if (cutinArt) {
      const artScale = Math.min((w * 0.92) / cutinArt.width, (h * 0.42) / cutinArt.height);
      cutinArt.setScale(artScale).setPosition(cx, h * 0.45);
    }
    if (cutinTitle) {
      cutinTitle
        .setFontSize(isPortrait ? '22px' : '28px')
        .setPosition(cx, h * 0.48 - (isPortrait ? 105 : 102));
    }
    if (cutinLine) {
      cutinLine
        .setFontSize(isPortrait ? '24px' : '36px')
        .setPosition(cx, h * 0.48 + (isPortrait ? 105 : 102));
    }

    // Goal speech bubble
    this.goalBubble.setPosition(cx, Math.max(150, this.groundY - 190 * this.worldScale));
    const bubbleScale = Math.min(1, (w - 32) / 420);
    this.goalBubble.setScale(bubbleScale);
  }

  public stepSimulation(dt: number): void {
    if (this.isPausedSim) return;

    // 1. Countdown phase (3 -> 2 -> 1 -> 疾走！)
    if (this.screenState === 'countdown') {
      this.countdownTimer -= dt;
      const beat = Math.ceil(this.countdownTimer / 0.65);
      if (beat !== this.lastCountdownBeat && beat >= 0) {
        this.lastCountdownBeat = beat;
        if (beat >= 1 && beat <= 3) {
          this.showBanner(`${beat}`, 520, '#fff5cc');
          sfx.playCountdown(false);
        } else if (beat <= 0) {
          this.showBanner('疾走！', 620, '#ffb5d8');
          sfx.playCountdown(true);
          this.screenState = 'playing';
        }
      }
      this.updateVisualTransforms(dt, 0);
      this.syncWindowGame();
      return;
    }

    // 2. Ultimate Cut-in pause (1.25s)
    if (this.screenState === 'cutin') {
      this.cutinTimer -= dt;
      this.updatePetals(dt, 3.2);
      if (this.cutinTimer <= 0) {
        this.cutinGroup.setVisible(false);
        this.screenState = 'playing';
        this.ougiActive = true;
        this.ougiRemaining = 4.0;
        this.ougiCount += 1;
        this.gauge = 0;
        this.updateGaugeHud();
        this.showBanner('奥義『桜花乱舞』！', 900, '#ffe37a');
        sfx.playSlash(8);
      }
      this.syncWindowGame();
      return;
    }

    // 3. Goal celebration sequence
    if (this.screenState === 'goal') {
      this.goalTimer += dt;
      this.updatePetals(dt, 1.4);
      this.updateVisualTransforms(dt, 0);
      if (this.goalTimer >= 2.7) {
        this.finishToResult();
      }
      this.syncWindowGame();
      return;
    }

    if (this.screenState !== 'playing') return;

    // Brief impact hitstop for juicy cleaves
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updatePetals(dt, 0.5);
      return;
    }

    // Check hold-for-deflect threshold on pointer
    if (
      this.pointerDown &&
      !this.gestureConsumed &&
      !this.holdingDeflect &&
      this.time.now - this.pointerDownTime >= 155
    ) {
      this.holdingDeflect = true;
      this.startDeflect();
    }

    // Poll hardware gamepad
    this.pollHardwareGamepad();

    // Update Ougi timer
    if (this.ougiActive) {
      this.ougiRemaining -= dt;
      this.ougiStormTick += dt;
      if (this.ougiStormTick >= 0.08) {
        this.ougiStormTick = 0;
        this.spawnSakuraBurst(
          this.player.x + Phaser.Math.Between(-30, 90) * this.worldScale,
          this.player.y - Phaser.Math.Between(10, 110) * this.worldScale,
          3,
        );
      }
      if (this.ougiRemaining <= 0) {
        this.ougiActive = false;
        this.ougiRemaining = 0;
        this.ougiBarBg.setVisible(false);
        this.ougiBarFill.setVisible(false);
      } else {
        this.ougiBarBg.setVisible(true);
        this.ougiBarFill.setVisible(true);
        this.ougiBarFill.width = 156 * Phaser.Math.Clamp(this.ougiRemaining / 4.0, 0, 1);
      }
    }

    // Advance run time & distance
    if(this.registry.get('fell'))return; const speedMult = this.ougiActive ? OUGI_SPEED_MULT : this.playerState === 'trip' ? 0.62 : 1.0;
    const speed = BASE_SPEED * speedMult;
    this.elapsed = Math.min(TOTAL_RUN_SECONDS, (this.runDistance + speed*dt)/BASE_SPEED);
    this.runDistance += speed * dt;

    // Area transitions (20s -> 屋根, 40s -> 城門 + 巨大招き猫)
    const nextArea = getAreaAtTime(this.elapsed);
    if (nextArea !== this.currentArea) {
      this.currentArea = nextArea;
      this.areaText.setText(getAreaLabel(nextArea));
      this.groundCobble.setVisible(nextArea !== 'roof');
      this.groundRoof.setVisible(nextArea === 'roof');
      if (nextArea === 'roof') {
        this.showBanner('弐ノ段・屋根伝い！', 1100, '#b5e8ff');
      } else if (nextArea === 'gate') {
        this.showBanner('参ノ段・城門疾走！\n巨大招き猫 接近！', 1350, '#ffd480');
        this.maneki.setVisible(true);
        this.manekiOffsetX = -260;
      }
    }

    // Input buffer decay
    if (this.bufferedTimer > 0) {
      this.bufferedTimer -= dt;
      if (this.bufferedTimer <= 0) {
        this.bufferedAction = null;
      } else {
        this.tryConsumeBufferedAction();
      }
    }

    // Player vertical physics & action timers
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.slashArcTimer > 0) this.slashArcTimer -= dt;
    if (this.vaultPoleTimer > 0) this.vaultPoleTimer -= dt;

    if (this.playerOffsetY < 0 || this.playerVy < 0) {
      this.playerVy += GRAVITY * dt;
      this.playerOffsetY += this.playerVy * dt * (this.playerState==='air_spin' && this.playerVy>0 ? .5 : 1);
      if (this.playerOffsetY >= 0) {
        this.playerOffsetY = 0;
        this.playerVy = 0;
        this.airSlashUsed = false;
        if (this.playerState === 'vault' || this.playerState === 'air_spin') {
          this.playerState = 'run';
          this.playPlayerAnim('ayame_run', false);
          this.tryConsumeBufferedAction();
        }
      }
    }

    if (this.actionTimer > 0) {
      this.actionTimer -= dt;
      if (this.actionTimer <= 0) {
        if (this.playerState === 'slash' || this.playerState === 'slide' || this.playerState === 'trip') {
          this.playerState = this.holdingDeflect || this.keyHoldDeflect ? 'deflect' : 'run';
          this.playPlayerAnim(this.playerState === 'deflect' ? 'ayame_spin' : 'ayame_run', false);
        }
      }
    }

    // Smoothly recover trip backward offset
    const targetOffsetX = this.playerState === 'trip' ? -42 : 0;
    this.playerOffsetX = Phaser.Math.Linear(this.playerOffsetX, targetOffsetX, Math.min(1, dt * 8));

    // Sync run gait speed
    if (this.playerState === 'run' && this.anims.exists('ayame_run')) {
      const meta = getAnimMeta(this, 'ayame_run');
      const cycle = meta.cycleSeconds ?? 0.52;
      const stride = meta.strideHeights ?? 1.8;
      const rate = Phaser.Math.Clamp((speed * cycle) / (stride * 125), 0.75, 1.9);
      this.player.anims.timeScale = rate;
    }

    // Area 3 Maneki-Neko chase offset
    if (this.currentArea === 'gate') {
      const targetCatOffset = this.playerState === 'trip' ? -115 : this.ougiActive ? -250 : -168;
      this.manekiOffsetX = Phaser.Math.Linear(this.manekiOffsetX, targetCatOffset, Math.min(1, dt * 3.2));
    }

    // Resolve obstacles
    this.updateObstacles(dt); if(this.registry.get('fell'))return;

    // Check Goal (60s or passing Castle Gate)
    if (this.elapsed >= TOTAL_RUN_SECONDS || this.runDistance >= this.gateWorldX - 40) {
      this.enterGoalSequence();
    }

    // Update visuals & HUD
    this.updateVisualTransforms(dt, speed);
    this.updatePetals(dt, this.ougiActive ? 2.6 : 1.0);
    this.timerText.setText(Math.max(0, TOTAL_RUN_SECONDS - this.elapsed).toFixed(1));
    this.syncWindowGame();
  }

  private checkImmediateSlashHits(): void {
    for (const obs of this.obstacles) {
      if (obs.resolved) continue;
      const dx = obs.worldX - this.runDistance;
      if (
        (obs.data.kind === 'bamboo_fence' || obs.data.kind === 'cargo' || obs.data.kind === 'cart') &&
        dx >= -55 &&
        dx <= 175
      ) {
        this.succeedObstacle(obs, '斬！');
        this.shatterObstacleSprite(obs);
        break;
      }
    }
  }

  private updateObstacles(dt: number): void {
    for (const obs of this.obstacles) {
      const dx = obs.worldX - this.runDistance;

      // Animate already-deflected tiles
      if (obs.subTiles) {
        for (const t of obs.subTiles) {
          if (t.deflected) {
            t.sprite.x += t.vx * dt;
            t.sprite.y += t.vy * dt;
            t.vy += 900 * dt;
            t.sprite.rotation += t.rot * dt;
            t.sprite.alpha = Math.max(0, t.sprite.alpha - dt * 1.6);
          }
        }
      }

      if (obs.resolved) continue;

      // Ougi auto-breakthrough!
      if (this.ougiActive && dx <= 155 && dx >= -60) {
        this.slashArcTimer = 0.22;
        this.slashArcAngle = Phaser.Math.FloatBetween(-0.4, 0.4);
        this.succeedObstacle(obs, '桜花乱舞！');
        if (obs.data.kind === 'roof_tile' && obs.subTiles) {
          obs.subTiles.forEach((t) => {
            t.deflected = true;
            t.vx = 480;
            t.vy = -340;
            t.rot = 12;
          });
          sfx.playDeflect();
        } else {
          this.shatterObstacleSprite(obs);
        }
        continue;
      }

      const kind = obs.data.kind;

      // 1. Slashable obstacles (bamboo_fence, cargo, cart)
      if (kind === 'bamboo_fence' || kind === 'cargo' || kind === 'cart') {
        if (this.playerState === 'slash' && dx >= -55 && dx <= 175) {
          this.succeedObstacle(obs, '斬！');
          this.shatterObstacleSprite(obs);
          continue;
        }
        if (dx < 34 && dx > -42 && this.playerOffsetY > -68) {
          this.triggerTrip(obs);
        } else if (dx < -45) {
          // Cleared by jumping over
          this.succeedObstacle(obs, '回避！');
        }
      }

      // 2. Wall (上フリック 棒高跳び)
      else if (kind === 'wall') {
        if (dx < 36 && dx > -44) {
          if (this.playerOffsetY < -52 || this.playerState === 'vault') {
            if (dx < -10) {
              this.succeedObstacle(obs, '跳躍！');
            }
          } else {
            this.triggerTrip(obs);
          }
        } else if (dx <= -44) {
          this.succeedObstacle(obs, '見事！');
        }
      }

      // 3. Tall Bamboo (下フリック 滑り込み)
      else if (kind === 'tall_bamboo') {
        if (dx < 38 && dx > -44) {
          if (this.playerState === 'slide') {
            if (dx < -10) {
              this.succeedObstacle(obs, '滑り込み！');
            }
          } else {
            this.triggerTrip(obs);
          }
        } else if (dx <= -44) {
          this.succeedObstacle(obs, '見事！');
        }
      }

      // 4. Roof Gap (跳躍 + 空中回転斬り滞空延長)
      else if (kind === 'roof_gap') {
        const gapW = obs.data.gapWidth ?? 180;
        // Mid-air tap prompt when entering wide gap
        if (obs.data.needsAirSlash && !obs.airCueShown && dx < 40 && this.playerOffsetY < -10) {
          obs.airCueShown = true;
          this.spawnFloatingText(this.player.x + 20, this.player.y - 130 * this.worldScale, '空中タップ！', '#ffe675');
        }
        if (dx < -15 && dx > -(gapW - 25)) {
          if (this.playerOffsetY >= -8) {
            // Clipped gap edge -> quick acrobatic recovery trip
            this.registry.set('fell',true);
              this.showBanner('落下！',850,'#ffbddc');
              this.tweens.add({targets:this.player,y:this.viewH+160,angle:140,duration:450,ease:'Quad.easeIn'});
              this.time.delayedCall(720,()=>this.finishToResult());
              return;
          }
        } else if (dx <= -(gapW - 10)) {
          this.succeedObstacle(obs, obs.data.needsAirSlash ? '滞空成功！' : '跳躍！');
        }
      }

      // 5. Flying Roof Tiles (長押し防御)
      else if (kind === 'roof_tile' && obs.subTiles) {
        let allDeflected = true;
        for (const t of obs.subTiles) {
          if (t.deflected) continue;
          const tileDx = dx + t.offsetX;
          if (tileDx <= 110 && tileDx >= -35) {
            if (this.playerState === 'deflect' || this.playerState === 'air_spin' || this.playerState === 'slash') {
              t.deflected = true;
              t.vx = 520;
              t.vy = -320;
              t.rot = 14;
              sfx.playDeflect();
              this.spawnSakuraBurst(t.sprite.x, t.sprite.y, 6);
            } else if (tileDx <= 28 && tileDx >= -28) {
              this.triggerTrip(obs);
              break;
            } else {
              allDeflected = false;
            }
          } else if (tileDx > 110) {
            allDeflected = false;
          }
        }
        if (!obs.resolved && allDeflected) {
          this.succeedObstacle(obs, '防御！');
        }
      }
    }
  }

  private succeedObstacle(obs: ActiveObstacle, callout: string): void {
    if (obs.resolved) return;
    obs.resolved = true;
    obs.cueContainer?.setVisible(false);

    this.combo += 1;
    this.clearedCount += 1;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;

    const gained = 100 + (this.combo - 1) * 20;
    this.score += gained;
    this.scoreText.setText(`${this.score.toLocaleString()} 点`);
    this.comboText.setText(this.combo >= 2 ? `${this.combo} 連続！` : '');

    sfx.playCleave(this.combo);
    this.hitstopTimer = 0.025;
    this.cameras.main.shake(90, 0.004);

    // Floating score & callout
    const fxX = this.player.x + 56 * this.worldScale;
    const fxY = this.player.y - 96 * this.worldScale;
    this.spawnFloatingText(fxX, fxY, `${callout} +${gained}`, '#ffe785');

    // Fill 花吹雪ゲージ (5 consecutive successes -> Cut-in & Ougi!)
    if (!this.ougiActive) {
      this.gauge = Math.min(5, this.gauge + 1);
      this.updateGaugeHud();
      if (this.gauge >= 5) {
        this.triggerCutIn();
      }
    }
  }

  private shatterObstacleSprite(obs: ActiveObstacle): void {
    const sp = obs.sprite;
    if (!sp) return;
    obs.shattering = true;
    this.spawnSakuraBurst(sp.x, sp.y - 45 * this.worldScale, 12);
    this.tweens.add({
      targets: sp,
      x: sp.x + 110 * this.worldScale,
      y: sp.y - 65 * this.worldScale,
      angle: 52,
      alpha: 0,
      duration: 280,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        obs.shatterDone = true;
        if (sp.active) sp.setVisible(false);
      },
    });
  }

  private triggerTrip(obs: ActiveObstacle): void {
    if (obs.resolved) return;
    obs.resolved = true;
    obs.hit = true;
    obs.cueContainer?.setVisible(false);

    if (this.invulnTimer > 0 || this.ougiActive) return;

    this.combo = 0;
    this.gauge = 0;
    this.comboText.setText('');
    this.updateGaugeHud();

    this.playerState = 'trip';
    this.actionTimer = 0.55;
    this.invulnTimer = 0.85;
    this.holdingDeflect = false;
    this.playPlayerAnim('ayame_trip', false, 1.0);

    sfx.playTrip();
    this.cameras.main.shake(170, 0.011);
    this.spawnFloatingText(this.player.x, this.player.y - 100 * this.worldScale, 'つまずき！', '#ff8aa3');

    // Flash red-white briefly using Phaser 4 TintModes.FILL safely
    this.player.setTint(0xff99aa).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(120, () => {
      if (this.player?.active) {
        this.player.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    });
  }

  private triggerCutIn(): void {
    this.screenState = 'cutin';
    this.cutinTimer = 1.25;
    this.cutinGroup.setVisible(true);
    sfx.playCutIn();

    const art = this.cutinGroup.getByName('cutinArt') as Phaser.GameObjects.Image | null;
    if (art) {
      const targetX = this.viewW / 2;
      art.x = targetX - 90;
      art.alpha = 0;
      this.tweens.add({
        targets: art,
        x: targetX,
        alpha: 1,
        duration: 220,
        ease: 'Back.easeOut',
      });
    }
  }

  private enterGoalSequence(): void {
    this.screenState = 'goal';
    this.goalTimer = 0;
    this.ougiActive = false;
    this.ougiBarBg.setVisible(false);
    this.ougiBarFill.setVisible(false);
    this.playerState = 'goal';
    this.playerOffsetY = 0;
    this.playerVy = 0;

    // Ayame turns back toward the giant Maneki-Neko!
    this.player.setFlipX(true);
    this.playPlayerAnim('ayame_run', false, 0.25);
    this.player.anims.stop();

    this.goalBubble.setVisible(true);
    this.goalBubble.setScale(0.6);
    this.tweens.add({
      targets: this.goalBubble,
      scale: Math.min(1, (this.viewW - 32) / 420),
      duration: 280,
      ease: 'Back.easeOut',
    });

    sfx.playGoal();
    this.spawnSakuraBurst(this.viewW / 2, this.groundY - 120 * this.worldScale, 26);
  }

  private finishToResult(): void {
    const { isNewRecord, bestScore } = recordRunScore(this.score);
    const result: RunResult = {
      score: this.score,
      bestScore,
      isNewRecord,
      maxCombo: this.maxCombo,
      clearedCount: this.clearedCount,
      ougiCount: this.ougiCount,
      finished: !this.registry.get('fell'),
    };
    this.scene.start('ResultScene', result);
  }

  private updateGaugeHud(): void {
    for (let i = 0; i < 5; i++) {
      const lit = i < this.gauge;
      this.gaugePetals[i].setFillStyle(lit ? 0xff8ec4 : 0x452754, lit ? 1 : 0.85);
      this.gaugePetals[i].setScale(lit ? 1.15 : 1.0);
    }
  }

  private updateVisualTransforms(dt: number, speed: number): void {
    // Scroll parallax layers
    const distDelta = speed * dt;
    this.bgSky.tilePositionX += distDelta * 0.05;
    this.bgMachiya.tilePositionX += distDelta * 0.24;
    this.groundCobble.tilePositionX += distDelta * 0.92;
    this.groundRoof.tilePositionX += distDelta * 0.92;

    // Position player
    const px = this.playerBaseX + this.playerOffsetX * this.worldScale;
    const py = this.groundY + this.playerOffsetY * this.worldScale;
    this.player.setPosition(px, py);
    const low=this.playerState==='slide';
    this.player.setScale(this.worldScale*(low?1.23:1),this.worldScale*(low?.68:1));
    if(this.ougiActive && Math.floor(this.time.now/65)!==this.registry.get('ghostTick')){
      this.registry.set('ghostTick',Math.floor(this.time.now/65));
      const ghost=this.add.image(px,py,this.player.texture.key,this.player.frame.name).setScale(this.player.scaleX,this.player.scaleY).setOrigin(this.player.originX,this.player.originY).setDepth(this.player.depth-1).setTint(0xffb1de).setAlpha(.55);
      this.tweens.add({targets:ghost,x:px-230*this.worldScale,alpha:0,duration:215,onComplete:()=>ghost.destroy()});
    }

    // Position Giant Maneki-Neko in Area 3
    if (this.maneki.visible) {
      const mx = this.playerBaseX + this.manekiOffsetX * this.worldScale;
      this.maneki.setPosition(mx, this.groundY + 6 * this.worldScale);
    }

    // Position Castle Gate
    if (this.castleGate) {
      const gateScreenX = this.playerBaseX + (this.gateWorldX - this.runDistance) * this.worldScale;
      this.castleGate.setPosition(gateScreenX, this.groundY + 14 * this.worldScale);
      this.castleGate.setVisible(gateScreenX < this.viewW + 420 && gateScreenX > -420);
    }

    // Position obstacles, roof gaps, and action cue badges
    this.gapMaskGraphics.clear();
    const bob = Math.sin(this.time.now * 0.009) * 5;

    for (const obs of this.obstacles) {
      const dx = obs.worldX - this.runDistance;
      const sx = this.playerBaseX + dx * this.worldScale;
      const onScreen = sx > -260 && sx < this.viewW + 320;

      if (obs.data.kind === 'roof_gap') {
        const gapW = (obs.data.gapWidth ?? 180) * this.worldScale;
        if (sx+gapW>=0 && sx<this.viewW) {
          // Draw deep twilight drop chasm over roof tile strip
          this.gapMaskGraphics.fillStyle(0x1b0e2a, 1);
          this.gapMaskGraphics.fillRect(sx, this.groundY - 6, gapW, this.viewH - this.groundY + 20);
          this.gapMaskGraphics.lineStyle(3, 0xffc6df, 0.6);
          this.gapMaskGraphics.lineBetween(sx, this.groundY - 4, sx, this.viewH);
          this.gapMaskGraphics.lineBetween(sx + gapW, this.groundY - 4, sx + gapW, this.viewH);
        }
        if (obs.cueContainer) {
          obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 30);
          obs.cueContainer.setPosition(sx + gapW * 0.35, this.groundY - 125 * this.worldScale + bob);
          obs.cueContainer.setScale(Phaser.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
        }
      } else if (obs.data.kind === 'roof_tile' && obs.subTiles) {
        const flyY = this.groundY - 78 * this.worldScale;
        for (const t of obs.subTiles) {
          if (!t.deflected) {
            const tsx = this.playerBaseX + (dx + t.offsetX) * this.worldScale;
            t.sprite.setPosition(tsx, flyY);
            t.sprite.setScale(this.worldScale * 0.42);
            t.sprite.rotation -= dt * 11;
            t.sprite.setVisible(tsx > -120 && tsx < this.viewW + 180);
          }
        }
        if (obs.cueContainer) {
          obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 20);
          obs.cueContainer.setPosition(sx + 36 * this.worldScale, flyY - 72 * this.worldScale + bob);
          obs.cueContainer.setScale(Phaser.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
        }
      } else if (obs.sprite) {
        if (!obs.shattering) {
          obs.sprite.setPosition(sx, this.groundY + 6 * this.worldScale);
          const scaleByKind: Record<string, number> = {
            bamboo_fence: 0.56,
            cargo: 0.54,
            wall: 0.46,
            tall_bamboo: 0.56,
            cart: 0.52,
          };
          obs.sprite.setScale(this.worldScale * (scaleByKind[obs.data.kind] ?? 0.54));
          obs.sprite.setVisible(onScreen);
        }
        if (obs.cueContainer) {
          const cueOffsetY = obs.data.kind === 'wall' || obs.data.kind === 'tall_bamboo' ? 210 : 152;
          obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 25);
          obs.cueContainer.setPosition(sx, this.groundY - cueOffsetY * this.worldScale + bob);
          obs.cueContainer.setScale(Phaser.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
        }
      }
    }

    this.cleanupOffscreenObstacles();

    // Draw custom VFX: Golden Slash Arc, Pole-Vault Planted Naginata, Deflect Ring, Ougi Aura
    this.vfxGraphics.clear();
    if(low||this.ougiActive){
      for(let i=0;i<(low?10:23);i++){
        const u=(this.time.now/310+i*.371)%1, z=this.worldScale;
        const x=px-(24+u*(low?145:340))*z,y=py-(low?5+i%4*6+u*10:8+i*5)*z;
        this.vfxGraphics.lineStyle((low?3:2)*z,i%2?0xffdf75:0xffeef1,1-u).lineBetween(x,y,x-(low?35:120)*z,y);
        if(low)this.vfxGraphics.fillStyle(0xffd3a0,.65*(1-u)).fillCircle(x,y,(3+10*u)*z);
      }
    }

    // 1. Golden Slash Arc (金の斬撃弧)
    if (this.slashArcTimer > 0) {
      const alpha = Phaser.Math.Clamp(this.slashArcTimer / 0.24, 0, 1);
      const r = (this.ougiActive ? 132 : 98) * this.worldScale;
      const cx = this.player.x + 28 * this.worldScale;
      const cy = this.player.y - 54 * this.worldScale;

      this.vfxGraphics.lineStyle(18 * this.worldScale * alpha, 0xffc83d, alpha * 0.45);
      this.vfxGraphics.beginPath();
      this.vfxGraphics.arc(cx, cy, r, -1.25 + this.slashArcAngle, 1.05 + this.slashArcAngle, false);
      this.vfxGraphics.strokePath();

      this.vfxGraphics.lineStyle(7 * this.worldScale * alpha, 0xfff8d1, alpha);
      this.vfxGraphics.beginPath();
      this.vfxGraphics.arc(cx, cy, r * 0.96, -1.15 + this.slashArcAngle, 0.95 + this.slashArcAngle, false);
      this.vfxGraphics.strokePath();
    }

    // 2. Pole-Vault Planted Naginata Anchor (石突きを地面に固定し前方回転)
    if (this.vaultPoleTimer > 0 && this.vaultPoleX !== null) {
      const poleScreenX = this.playerBaseX + (this.vaultPoleX - this.runDistance) * this.worldScale;
      const alpha = Phaser.Math.Clamp(this.vaultPoleTimer / 0.22, 0, 1);
      this.vfxGraphics.lineStyle(5 * this.worldScale, 0x5c3317, alpha);
      this.vfxGraphics.lineBetween(poleScreenX, this.groundY, this.player.x, this.player.y - 40 * this.worldScale);
      this.vfxGraphics.fillStyle(0xffdf78, alpha);
      this.vfxGraphics.fillCircle(poleScreenX, this.groundY, 8 * this.worldScale);
    }

    // 3. Spin Deflect Ring (薙刀回転防御)
    if (this.playerState === 'deflect' || this.playerState === 'air_spin') {
      const cx = this.player.x + 24 * this.worldScale;
      const cy = this.player.y - 54 * this.worldScale;
      const spin = this.time.now * 0.025;
      const r = 64 * this.worldScale;
      this.vfxGraphics.lineStyle(5 * this.worldScale, 0xffd773, 0.85);
      this.vfxGraphics.beginPath();
      this.vfxGraphics.arc(cx, cy, r, spin, spin + Math.PI * 1.45, false);
      this.vfxGraphics.strokePath();
      this.vfxGraphics.lineStyle(3 * this.worldScale, 0xffb3dc, 0.75);
      this.vfxGraphics.beginPath();
      this.vfxGraphics.arc(cx, cy, r * 0.78, -spin, -spin + Math.PI * 1.25, false);
      this.vfxGraphics.strokePath();
    }

    // 4. Ougi Golden-Sakura Aura (奥義『桜花乱舞』)
    if (this.ougiActive) {
      const cx = this.player.x + 8 * this.worldScale;
      const cy = this.player.y - 54 * this.worldScale;
      const pulse = 74 + Math.sin(this.time.now * 0.02) * 10;
      this.vfxGraphics.lineStyle(6 * this.worldScale, 0xffd76e, 0.72);
      this.vfxGraphics.strokeCircle(cx, cy, pulse * this.worldScale);
      this.vfxGraphics.lineStyle(3 * this.worldScale, 0xff94cb, 0.65);
      this.vfxGraphics.strokeCircle(cx, cy, (pulse + 16) * this.worldScale);
    }
  }

  private destroyObstacleEntity(obs: ActiveObstacle): void {
    if (obs.sprite) {
      this.tweens.killTweensOf(obs.sprite);
      obs.sprite.destroy();
      obs.sprite = undefined;
    }
    if (obs.cueContainer) {
      obs.cueContainer.destroy(true);
      obs.cueContainer = undefined;
    }
    if (obs.gapGraphic) {
      obs.gapGraphic.destroy();
      obs.gapGraphic = undefined;
    }
    if (obs.subTiles) {
      for (const t of obs.subTiles) {
        t.sprite.destroy();
      }
      obs.subTiles = undefined;
    }
  }

  private cleanupOffscreenObstacles(): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      const dx = obs.worldX - this.runDistance;
      const sx = this.playerBaseX + dx * this.worldScale;
      let shouldRemove = false;

      if (obs.shatterDone) {
        shouldRemove = true;
      } else if (obs.data.kind === 'roof_gap') {
        const gapW = (obs.data.gapWidth ?? 180) * this.worldScale;
        shouldRemove = sx + gapW < -220;
      } else if (obs.data.kind === 'roof_tile' && obs.subTiles) {
        shouldRemove = obs.subTiles.every((t) => {
          if (t.deflected) {
            return t.sprite.alpha <= 0.01 || t.sprite.x > this.viewW + 240 || t.sprite.y > this.viewH + 240;
          }
          const tsx = this.playerBaseX + (dx + t.offsetX) * this.worldScale;
          return tsx < -180;
        });
      } else if (!obs.shattering) {
        shouldRemove = sx < -220;
      }

      if (shouldRemove) {
        this.destroyObstacleEntity(obs);
        this.obstacles.splice(i, 1);
      }
    }
  }

  private updatePetals(dt: number, mult: number): void {
    for (const p of this.petals) {
      p.sprite.x += p.vx * mult * dt;
      p.sprite.y += p.vy * dt;
      p.sprite.rotation += p.rotSpeed * dt;
      if (p.sprite.x < -30 || p.sprite.y > this.viewH + 30) {
        p.sprite.x = Phaser.Math.Between(Math.floor(this.viewW * 0.35), this.viewW + 40);
        p.sprite.y = Phaser.Math.Between(-30, Math.floor(this.viewH * 0.55));
      }
    }
  }

  private spawnSakuraBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const tex = i % 3 === 0 ? 'gold_spark' : 'sakura_petal';
      const p = this.add
        .image(x, y, tex)
        .setDepth(28)
        .setScale(Phaser.Math.FloatBetween(0.45, 1.05));
      const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
      const dist = Phaser.Math.FloatBetween(36, 115) * this.worldScale;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist + 18,
        rotation: Phaser.Math.FloatBetween(-4, 4),
        alpha: 0,
        duration: Phaser.Math.Between(280, 480),
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  private spawnFloatingText(x: number, y: number, msg: string, color: string): void {
    const t = this.add
      .text(x, y, msg, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: `${Math.round(22 * Math.max(0.85, this.worldScale))}px`,
        fontStyle: 'bold',
        color,
        stroke: '#250c33',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(35);

    this.tweens.add({
      targets: t,
      y: y - 48,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => t.destroy(),
    });
  }

  private showBanner(msg: string, durationMs: number, color: string): void {
    this.tweens.killTweensOf(this.bannerText);
    const isPortrait = this.viewH > this.viewW * 1.05;
    this.bannerText
      .setText(msg)
      .setColor(color)
      .setFontSize(msg.length > 6 ? (isPortrait ? '28px' : '38px') : '64px')
      .setAlpha(1)
      .setScale(0.75);

    this.tweens.add({
      targets: this.bannerText,
      scale: 1.05,
      duration: 180,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: this.bannerText,
          alpha: 0,
          duration: 240,
          delay: Math.max(120, durationMs - 240),
        });
      },
    });
  }

  private syncWindowGame(): void {
    if (!window.game) return;
    window.game.state = {
      screen: this.screenState,
      score: this.score,
      bestScore: Math.max(getBestScore(), this.score),
      combo: this.combo,
      maxCombo: this.maxCombo,
      gauge: this.gauge,
      ougiActive: this.ougiActive,
      ougiRemaining: Number(this.ougiRemaining.toFixed(2)),
      elapsed: Number(this.elapsed.toFixed(2)),
      area: this.currentArea,
      lives: 1,
      player: {
        x: Math.round(this.player?.x ?? 0),
        y: Math.round(this.player?.y ?? 0),
        state: this.playerState,
      },
    };
  }

  update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.stepSimulation(dt);
  }
}
