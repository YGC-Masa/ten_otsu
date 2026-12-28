import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { GameAudio } from './audio';
import {
  buildCourse,
  CHALLENGE_100_STEPS,
  CHECKPOINT_STEPS,
  getSectionNoticeForStep,
  getSignalBarsForStep,
  getTotalStepsForMode,
  getZoneForStep,
  getZoneLabel,
  STAGE_HALF_WIDTH,
  TOTAL_STEPS,
} from './course';
import { InputManager } from './input';
import type {
  Challenge100Record,
  CountdownPhase,
  GameHandle,
  GameMode,
  GameScreen,
  HookData,
  PlatformData,
  PlayerState,
  PublicGameState,
  RunOutcome,
  ZoneId,
} from './types';
import { WorldScene } from './world';

const FIXED_DT = 1 / 60;
const GRAVITY = 34.0;
const JUMP_SPEED = 15.8;
const MOVE_SPEED = 8.1;
const AIR_ACCEL = 44.0;
const GROUND_ACCEL = 66.0;
const MAX_FALL_SPEED = -23.0;
const PLAYER_HALF_W = 0.42;
const COYOTE_TIME = 0.11;
const JUMP_BUFFER_TIME = 0.12;

const WIRE_RANGE = 10.8;
const WIRE_DURATION = 0.22;
const WIRE_RELEASE_VY = 12.6;
const WIRE_RELEASE_VX_BOOST = 5.0;

const COUNTDOWN_DURATION = 3.0;
const GO_DISPLAY_DURATION = 0.6;
const TIME_EPSILON = 1e-6;

const BEST_TIME_KEY = 'kogane_signal_best_time_v1';
const CHALLENGE_100_KEY = 'kogane_challenge100_best_v1';

const DEFAULT_CHALLENGE_100_RECORD: Challenge100Record = {
  bestFloor: 0,
  bestClearTime: null,
};

export class SignalClimbGame {
  readonly world: WorldScene;
  readonly audio: GameAudio;
  readonly input: InputManager;

  private mode: GameMode = 'normal30';
  private loadedCourseMode: GameMode = 'normal30';
  private outcome: RunOutcome = 'none';

  private platforms: PlatformData[];
  private hooks: HookData[];

  private screen: GameScreen = 'title';
  private paused = false;
  private simTime = 0;
  private platformTime = 0;
  private runElapsed = 0;
  private countdownRemaining = 0;
  private goBannerRemaining = 0;
  private displayedCountdownPhase: CountdownPhase = null;
  private bestTime: number | null = null;
  private best100: Challenge100Record = { ...DEFAULT_CHALLENGE_100_RECORD };
  private currentZone: ZoneId = 'sunset';
  private toastTimer = 0;
  private shownSectionNotices = new Set<string>();

  private player: PlayerState;
  private targetHook: HookData | null = null;
  private activeHook: HookData | null = null;
  private wireStartX = 0;
  private wireStartY = 0;

  // DOM Elements
  private elHud = document.getElementById('hud');
  private elHudTime = document.getElementById('hud-time');
  private elHudStepLabel = document.getElementById('hud-step-label');
  private elHudStep = document.getElementById('hud-step');
  private elHudBestPill = document.getElementById('hud-best-pill');
  private elHudBest = document.getElementById('hud-best');
  private elSignalBars = document.getElementById('hud-signal-bars');
  private elSignalText = document.getElementById('hud-signal-text');
  private elToast = document.getElementById('toast-banner');
  private elCountdownOverlay = document.getElementById('countdown-overlay');
  private elCountdownText = document.getElementById('countdown-text');
  private elPcHint = document.getElementById('pc-controls-hint');
  private elPcWireChip = document.getElementById('pc-wire-chip');
  private elTouchControls = document.getElementById('touch-controls');
  private elBtnWire = document.getElementById('btn-wire');
  private elBtnMute = document.getElementById('btn-mute');

  private elTitleScreen = document.getElementById('title-screen');
  private elTitleBest30 = document.getElementById('title-best-30');
  private elTitleBest100 = document.getElementById('title-best-100');
  private elBtnStart = document.getElementById('btn-start');
  private elBtnStart100 = document.getElementById('btn-start-100');

  private elGoalScreen = document.getElementById('goal-screen');
  private elGoalCard = document.getElementById('goal-card');
  private elGoalHeadline = document.getElementById('goal-headline');
  private elGoalSignalRow = document.getElementById('goal-signal-row');
  private elGoalArt = document.getElementById('goal-art') as HTMLImageElement | null;
  private elGoalLabel1 = document.getElementById('goal-label-1');
  private elGoalTime = document.getElementById('goal-time');
  private elGoalSub1 = document.getElementById('goal-sub-1');
  private elGoalNewRecord = document.getElementById('goal-new-record');
  private elGoalLabel2 = document.getElementById('goal-label-2');
  private elGoalBest = document.getElementById('goal-best');
  private elGoalSub2 = document.getElementById('goal-sub-2');
  private elBtnRetry = document.getElementById('btn-retry');
  private elBtnTitle = document.getElementById('btn-title');

  readonly handle: GameHandle;

  constructor() {
    const course = buildCourse('normal30');
    this.platforms = course.platforms;
    this.hooks = course.hooks;

    this.audio = new GameAudio();
    this.world = new WorldScene(this.platforms, this.hooks, 'normal30');
    this.input = new InputManager(() => {
      this.audio.unlockAndStartBgm();
    });

    this.player = this.createInitialPlayerState();
    this.bindUI();
    void this.hydrateRecords();
    void this.audio.preload();

    this.handle = {
      state: this.buildPublicState(),
      sim: (seconds: number) => this.stepSimulation(seconds),
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startGame: (mode?: GameMode) => this.startGame(mode),
      restartGame: () => this.startGame(this.mode),
      returnToTitle: () => this.returnToTitle(),
      teleportToStep: (step: number) => this.teleportToStep(step),
      setSyntheticInput: (opts) => this.input.setSyntheticInput(opts),
      getCourseInfo: () => ({
        mode: this.mode,
        totalSteps: getTotalStepsForMode(this.mode),
        stageHalfWidth: STAGE_HALF_WIDTH,
        platforms: this.platforms,
        hooks: this.hooks,
      }),
    };
    window.game = this.handle;
    this.syncUI();
  }

  private createInitialPlayerState(): PlayerState {
    const startPlat = this.platforms[0];
    return {
      x: startPlat.x,
      y: startPlat.y,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      standingStep: 0,
      maxStep: 0,
      checkpointStep: 0,
      wireReady: true,
      wireActive: false,
      wireHookId: null,
      wireTimer: 0,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      squashX: 1,
      squashY: 1,
    };
  }

  private async hydrateRecords(): Promise<void> {
    const [saved30, saved100] = await Promise.all([
      loadState<number | null>(BEST_TIME_KEY, null),
      loadState<Partial<Challenge100Record> | null>(CHALLENGE_100_KEY, null),
    ]);

    if (typeof saved30 === 'number' && Number.isFinite(saved30) && saved30 > 0) {
      this.bestTime = saved30;
    }

    if (saved100 && typeof saved100 === 'object') {
      const bf =
        typeof saved100.bestFloor === 'number' && Number.isFinite(saved100.bestFloor)
          ? Math.max(0, Math.min(CHALLENGE_100_STEPS, Math.floor(saved100.bestFloor)))
          : 0;
      const bt =
        typeof saved100.bestClearTime === 'number' &&
        Number.isFinite(saved100.bestClearTime) &&
        saved100.bestClearTime > 0
          ? saved100.bestClearTime
          : null;
      this.best100 = { bestFloor: bf, bestClearTime: bt };
    }

    this.updateTitleBestBadges();
    this.syncPublicState();
  }

  private updateTitleBestBadges(): void {
    if (this.elTitleBest30) {
      if (this.bestTime !== null) {
        this.elTitleBest30.textContent = `ベスト: ${this.bestTime.toFixed(2)} 秒`;
        this.elTitleBest30.classList.remove('empty');
      } else {
        this.elTitleBest30.textContent = 'ベスト: --.-- 秒';
        this.elTitleBest30.classList.add('empty');
      }
    }

    if (this.elTitleBest100) {
      if (this.best100.bestClearTime !== null) {
        this.elTitleBest100.textContent = `制覇! ${this.best100.bestClearTime.toFixed(2)} 秒`;
        this.elTitleBest100.classList.remove('empty');
      } else if (this.best100.bestFloor > 0) {
        this.elTitleBest100.textContent = `最高到達: ${this.best100.bestFloor} / 100 階`;
        this.elTitleBest100.classList.remove('empty');
      } else {
        this.elTitleBest100.textContent = '最高到達: 0 / 100 階';
        this.elTitleBest100.classList.add('empty');
      }
    }
  }

  private setStartButtonsDisabled(disabled: boolean): void {
    if (this.elBtnStart instanceof HTMLButtonElement) {
      this.elBtnStart.disabled = disabled;
    }
    if (this.elBtnStart100 instanceof HTMLButtonElement) {
      this.elBtnStart100.disabled = disabled;
    }
  }

  private bindUI(): void {
    const launchMode = (mode: GameMode, btn: HTMLElement | null) => {
      if (btn?.getAttribute('data-gate') === 'loading') return;
      if (this.screen !== 'title') return;
      this.setStartButtonsDisabled(true);
      if (btn instanceof HTMLButtonElement) btn.blur();
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.startGame(mode);
    };

    this.elBtnStart?.addEventListener('click', () => launchMode('normal30', this.elBtnStart));
    this.elBtnStart100?.addEventListener('click', () =>
      launchMode('challenge100', this.elBtnStart100),
    );

    this.elBtnRetry?.addEventListener('click', () => {
      if (this.screen !== 'gameover') return;
      if (this.elBtnRetry instanceof HTMLButtonElement) {
        this.elBtnRetry.disabled = true;
        this.elBtnRetry.blur();
      }
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.startGame(this.mode);
    });

    this.elBtnTitle?.addEventListener('click', () => {
      if (this.screen !== 'gameover') return;
      if (this.elBtnTitle instanceof HTMLButtonElement) {
        this.elBtnTitle.blur();
      }
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.returnToTitle();
    });

    this.elBtnMute?.addEventListener('click', () => {
      this.audio.unlockAndStartBgm();
      const muted = this.audio.toggleMute();
      if (this.elBtnMute) {
        this.elBtnMute.textContent = muted ? '🔇' : '🔊';
      }
    });

    if (this.elBtnMute) {
      this.elBtnMute.textContent = this.audio.isMuted() ? '🔇' : '🔊';
    }
  }

  markReady(): void {
    this.elBtnStart?.setAttribute('data-gate', 'ready');
    this.elBtnStart100?.setAttribute('data-gate', 'ready');
  }

  private getCountdownPhase(): CountdownPhase {
    if (this.screen !== 'playing') return null;
    if (this.countdownRemaining > 2.0 + TIME_EPSILON) return '3';
    if (this.countdownRemaining > 1.0 + TIME_EPSILON) return '2';
    if (this.countdownRemaining > TIME_EPSILON) return '1';
    if (this.goBannerRemaining > TIME_EPSILON) return 'go';
    return null;
  }

  private syncCountdownUI(): void {
    const phase = this.getCountdownPhase();
    if (phase === this.displayedCountdownPhase) return;
    this.displayedCountdownPhase = phase;

    if (!this.elCountdownOverlay || !this.elCountdownText) return;

    if (phase === null) {
      this.elCountdownOverlay.classList.remove('active');
      this.elCountdownText.classList.remove('pop', 'is-go');
      return;
    }

    const isGo = phase === 'go';
    this.elCountdownText.textContent = isGo ? 'GO!' : phase;
    this.elCountdownText.classList.toggle('is-go', isGo);
    this.elCountdownText.classList.remove('pop');
    void this.elCountdownText.offsetWidth;
    this.elCountdownText.classList.add('pop');
    this.elCountdownOverlay.classList.add('active');

    this.audio.playCountdownTone(isGo);
  }

  private resetPlatformsToStart(): void {
    this.platformTime = 0;
    this.updatePlatforms(0);
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      p.deltaX = 0;
      p.deltaY = 0;
      p.vx = 0;
      p.vy = 0;
    }
  }

  private ensureCourseLoaded(mode: GameMode): void {
    if (this.loadedCourseMode === mode) return;
    const course = buildCourse(mode);
    this.platforms = course.platforms;
    this.hooks = course.hooks;
    this.loadedCourseMode = mode;
    this.world.loadCourse(this.platforms, this.hooks, mode);
  }

  startGame(mode?: GameMode): void {
    if (mode) {
      this.mode = mode;
    }
    this.ensureCourseLoaded(this.mode);

    this.screen = 'playing';
    this.outcome = 'none';
    this.paused = false;
    this.runElapsed = 0;
    this.countdownRemaining = COUNTDOWN_DURATION;
    this.goBannerRemaining = 0;
    this.displayedCountdownPhase = null;
    this.currentZone = 'sunset';
    this.shownSectionNotices.clear();
    this.resetPlatformsToStart();
    this.player = this.createInitialPlayerState();
    this.targetHook = null;
    this.activeHook = null;
    this.input.clearAll();
    this.input.setTouchEnabled(false);
    this.world.resetCheckpoints();
    this.world.resetCamera(this.platforms[0]?.y ?? 0);

    this.elTitleScreen?.classList.add('hidden');
    this.elGoalScreen?.classList.add('hidden');
    this.elHud?.classList.add('visible');
    this.elPcHint?.classList.add('visible');
    this.elTouchControls?.classList.add('active');

    if (this.mode === 'challenge100') {
      this.showToast('100チャレンジ！落下で即終了・100階の月面へ！', 2.8);
    } else {
      this.showToast('1〜5段 練習区間 — 頂上30段をめざそう！', 2.8);
    }

    this.syncCountdownUI();
    this.syncPublicState();
    this.syncUI();
  }

  returnToTitle(): void {
    this.screen = 'title';
    this.outcome = 'none';
    this.paused = false;
    this.countdownRemaining = 0;
    this.goBannerRemaining = 0;
    this.syncCountdownUI();
    this.input.clearAll();
    this.input.setTouchEnabled(false);
    this.targetHook = null;
    this.activeHook = null;
    this.resetPlatformsToStart();
    this.player = this.createInitialPlayerState();
    this.world.resetCamera(0);

    this.elGoalScreen?.classList.add('hidden');
    this.elHud?.classList.remove('visible');
    this.elPcHint?.classList.remove('visible');
    this.elTouchControls?.classList.remove('active');
    this.elToast?.classList.remove('show');
    this.toastTimer = 0;

    this.updateTitleBestBadges();
    this.setStartButtonsDisabled(false);
    this.elTitleScreen?.classList.remove('hidden');

    this.syncPublicState();
    this.syncUI();
  }

  private getHighestFloorY(): number {
    const plat = this.platforms[this.player.maxStep] ?? this.platforms[0];
    return plat ? plat.baseY : 0;
  }

  private saveChallenge100Record(): void {
    void saveState(CHALLENGE_100_KEY, { ...this.best100 });
    this.updateTitleBestBadges();
  }

  private finishRunOverlayCleanup(): void {
    this.countdownRemaining = 0;
    this.goBannerRemaining = 0;
    this.syncCountdownUI();
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.wireActive = false;
    this.activeHook = null;
    this.targetHook = null;
    this.input.clearAll();
    this.input.setTouchEnabled(false);

    if (this.elBtnRetry instanceof HTMLButtonElement) {
      this.elBtnRetry.disabled = false;
    }

    this.elTouchControls?.classList.remove('active');
    this.elPcHint?.classList.remove('visible');
    this.elToast?.classList.remove('show');
    this.toastTimer = 0;
    this.elGoalScreen?.classList.remove('hidden');
  }

  private triggerGoal(): void {
    this.screen = 'gameover';
    this.outcome = 'cleared';
    this.finishRunOverlayCleanup();

    this.audio.playGoal();
    this.world.spawnBurst(this.player.x, this.player.y + 1.4, 0x66ffba, 24, 6.2);

    const clearTime = Math.max(0.01, this.runElapsed);

    this.elGoalCard?.classList.remove('is-gameover');
    if (this.elGoalArt) {
      this.elGoalArt.src = 'assets/sprites/kogane_goal.png';
      this.elGoalArt.alt = '喜ぶ小麦沢こがね';
    }

    if (this.mode === 'challenge100') {
      const prevBestTime = this.best100.bestClearTime;
      const isNewRecord = prevBestTime === null || clearTime < prevBestTime;
      this.best100.bestFloor = CHALLENGE_100_STEPS;
      if (isNewRecord) {
        this.best100.bestClearTime = clearTime;
      }
      this.saveChallenge100Record();

      if (this.elGoalHeadline) {
        this.elGoalHeadline.innerHTML = '月面到着！<br>電波がつながった！';
      }
      if (this.elGoalSignalRow) {
        this.elGoalSignalRow.textContent = '🌙 100 / 100 階 制覇！アンテナ 4本 バリ4！';
      }
      if (this.elGoalLabel1) this.elGoalLabel1.textContent = '到達階 / タイム';
      if (this.elGoalTime) this.elGoalTime.textContent = `${clearTime.toFixed(2)} 秒`;
      if (this.elGoalSub1) {
        this.elGoalSub1.textContent = '100 / 100 階（月面着地）';
        this.elGoalSub1.classList.remove('hidden');
      }
      if (this.elGoalLabel2) this.elGoalLabel2.textContent = '100チャレンジ ベスト';
      if (this.elGoalBest) {
        this.elGoalBest.textContent = `${(this.best100.bestClearTime ?? clearTime).toFixed(2)} 秒`;
      }
      if (this.elGoalSub2) {
        this.elGoalSub2.textContent = '最高到達: 100 / 100 階';
        this.elGoalSub2.classList.remove('hidden');
      }
      this.elGoalNewRecord?.classList.toggle('hidden', !isNewRecord);
    } else {
      const isNewRecord = this.bestTime === null || clearTime < this.bestTime;
      if (isNewRecord) {
        this.bestTime = clearTime;
        void saveState(BEST_TIME_KEY, clearTime);
        this.updateTitleBestBadges();
      }

      if (this.elGoalHeadline) this.elGoalHeadline.textContent = 'つながった！';
      if (this.elGoalSignalRow) this.elGoalSignalRow.textContent = '📶 アンテナ 4本 バリ4！';
      if (this.elGoalLabel1) this.elGoalLabel1.textContent = '今回の記録';
      if (this.elGoalTime) this.elGoalTime.textContent = `${clearTime.toFixed(2)} 秒`;
      this.elGoalSub1?.classList.add('hidden');
      if (this.elGoalLabel2) this.elGoalLabel2.textContent = 'ベスト記録';
      if (this.elGoalBest) {
        this.elGoalBest.textContent = `${(this.bestTime ?? clearTime).toFixed(2)} 秒`;
      }
      this.elGoalSub2?.classList.add('hidden');
      this.elGoalNewRecord?.classList.toggle('hidden', !isNewRecord);
    }

    this.syncPublicState();
    this.syncUI();
  }

  private triggerFallGameOver(): void {
    this.screen = 'gameover';
    this.outcome = 'fell';
    this.finishRunOverlayCleanup();

    this.audio.playRespawn();

    const reached = this.player.maxStep;
    const isNewBestFloor = reached > this.best100.bestFloor;
    if (isNewBestFloor) {
      this.best100.bestFloor = reached;
      this.saveChallenge100Record();
    }

    this.elGoalCard?.classList.add('is-gameover');
    if (this.elGoalArt) {
      this.elGoalArt.src = 'assets/sprites/kogane_title.png';
      this.elGoalArt.alt = 'スマホを掲げる小麦沢こがね';
    }
    if (this.elGoalHeadline) this.elGoalHeadline.textContent = '落下終了！';
    if (this.elGoalSignalRow) {
      this.elGoalSignalRow.textContent = `到達階：${reached} / ${CHALLENGE_100_STEPS} 階`;
    }
    if (this.elGoalLabel1) this.elGoalLabel1.textContent = '今回の到達階';
    if (this.elGoalTime) this.elGoalTime.textContent = `${reached} / 100 階`;
    if (this.elGoalSub1) {
      this.elGoalSub1.textContent = `タイム ${this.runElapsed.toFixed(2)} 秒`;
      this.elGoalSub1.classList.remove('hidden');
    }
    if (this.elGoalLabel2) this.elGoalLabel2.textContent = '100チャレンジ 自己ベスト';
    if (this.elGoalBest) {
      this.elGoalBest.textContent = `${this.best100.bestFloor} / 100 階`;
    }
    if (this.elGoalSub2) {
      if (this.best100.bestClearTime !== null) {
        this.elGoalSub2.textContent = `最速クリア ${this.best100.bestClearTime.toFixed(2)} 秒`;
        this.elGoalSub2.classList.remove('hidden');
      } else {
        this.elGoalSub2.classList.add('hidden');
      }
    }
    this.elGoalNewRecord?.classList.toggle('hidden', !isNewBestFloor);

    this.syncPublicState();
    this.syncUI();
  }

  teleportToStep(step: number): void {
    const totalSteps = getTotalStepsForMode(this.mode);
    const clamped = Math.max(0, Math.min(totalSteps, Math.floor(step)));
    const p = this.platforms[clamped];
    if (!p) return;
    this.player.x = p.x;
    this.player.y = p.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.standingStep = clamped;
    this.player.maxStep = Math.max(this.player.maxStep, clamped);
    this.player.wireReady = true;
    this.player.wireActive = false;
    this.activeHook = null;

    // Snap camera up to the teleported floor so visible bottom & sky match immediately
    this.world.resetCamera(this.getHighestFloorY());
    this.checkStepProgress(clamped);
    this.syncPublicState();
    this.syncUI();
  }

  private showToast(msg: string, duration = 2.4): void {
    if (!this.elToast) return;
    this.elToast.textContent = msg;
    this.elToast.classList.add('show');
    this.toastTimer = duration;
  }

  private updatePlatforms(dt: number): void {
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;

      if (p.moveAmpX > 0) {
        p.x = p.baseX + Math.sin(this.platformTime * p.moveSpeedX + p.movePhaseX) * p.moveAmpX;
      } else {
        p.x = p.baseX;
      }

      if (p.moveAmpY > 0) {
        p.y = p.baseY + Math.sin(this.platformTime * p.moveSpeedY + p.movePhaseY) * p.moveAmpY;
      } else {
        p.y = p.baseY;
      }

      p.deltaX = p.x - p.prevX;
      p.deltaY = p.y - p.prevY;
      p.vx = dt > 0 ? p.deltaX / dt : 0;
      p.vy = dt > 0 ? p.deltaY / dt : 0;
    }
  }

  private findBestWireHook(moveDir: -1 | 0 | 1): HookData | null {
    if (this.player.onGround || !this.player.wireReady || this.player.wireActive) {
      return null;
    }

    const px = this.player.x;
    const py = this.player.y + 1.1;

    let bestDirHook: HookData | null = null;
    let bestDirScore = Infinity;
    let bestAnyHook: HookData | null = null;
    let bestAnyScore = Infinity;

    for (const h of this.hooks) {
      const dx = h.x - px;
      const dy = h.y - py;
      if (dy < 0.45 || dy > 8.8) continue;
      if (Math.abs(dx) > 9.4) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > WIRE_RANGE || dist < 1.1) continue;

      const score = dist - dy * 0.22;

      if (score < bestAnyScore) {
        bestAnyScore = score;
        bestAnyHook = h;
      }

      if (moveDir !== 0 && dx * moveDir > -0.6) {
        const dirScore = dist - dy * 0.25 - (dx * moveDir > 0.4 ? 1.5 : 0);
        if (dirScore < bestDirScore) {
          bestDirScore = dirScore;
          bestDirHook = h;
        }
      }
    }

    if (moveDir !== 0 && bestDirHook) {
      return bestDirHook;
    }
    return bestAnyHook;
  }

  private checkStepProgress(step: number): void {
    const goalStep = getTotalStepsForMode(this.mode);
    const prevMax = this.player.maxStep;
    if (step > this.player.maxStep) {
      this.player.maxStep = step;
    }

    let showedPriorityToast = false;

    if (this.mode === 'normal30') {
      // Update checkpoint every 5 steps (5, 10, 15, 20, 25)
      for (const cp of CHECKPOINT_STEPS) {
        if (step >= cp && this.player.checkpointStep < cp) {
          this.player.checkpointStep = cp;
          this.world.markCheckpointActivated(cp);
          this.audio.playCheckpoint();
          const cpPlat = this.platforms[cp];
          if (cpPlat) {
            this.world.spawnBurst(cpPlat.x, cpPlat.y + 1.2, 0x66ffba, 16, 5.0);
          }
          this.showToast(`チェックポイント ${cp}段 到達！`, 2.4);
          showedPriorityToast = true;
        }
      }
    } else if (this.player.maxStep > prevMax && this.player.maxStep > this.best100.bestFloor) {
      // Persist best floor every 10 floors during long runs (and always on finish)
      if (this.player.maxStep % 10 === 0) {
        this.best100.bestFloor = this.player.maxStep;
        this.saveChallenge100Record();
      }
    }

    // Section / milestone notices
    const sectionNotice = getSectionNoticeForStep(step, this.mode);
    if (sectionNotice && !this.shownSectionNotices.has(sectionNotice.id)) {
      this.shownSectionNotices.add(sectionNotice.id);
      this.showToast(sectionNotice.text, 3.0);
      showedPriorityToast = true;
    }

    // Announce zone transitions
    const newZone = getZoneForStep(step, this.mode);
    if (newZone !== this.currentZone && step > 0 && step < goalStep) {
      this.currentZone = newZone;
      if (!showedPriorityToast && this.toastTimer <= 0.1) {
        this.showToast(`エリア到達：${getZoneLabel(newZone)}`, 2.2);
      }
    }

    // Goal check (Step 30 in normal30; Step 100 Moon landing in challenge100)
    if (step >= goalStep && this.screen === 'playing') {
      this.triggerGoal();
    }
  }

  private respawnAtCheckpoint(): void {
    const cpPlat = this.platforms[this.player.checkpointStep] ?? this.platforms[0];
    this.player.x = cpPlat.x;
    this.player.y = cpPlat.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.standingStep = cpPlat.step;
    this.player.wireReady = true;
    this.player.wireActive = false;
    this.activeHook = null;
    this.player.squashX = 1.24;
    this.player.squashY = 0.78;

    this.audio.playRespawn();
    this.world.spawnBurst(cpPlat.x, cpPlat.y + 0.8, 0xffe066, 12, 4.2);
    if (cpPlat.step > 0) {
      this.showToast(`${cpPlat.step}段のチェックポイントから復帰！`, 2.0);
    }
  }

  private fixedUpdate(dt: number): void {
    this.simTime += dt;

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) {
        this.elToast?.classList.remove('show');
      }
    }

    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 15);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 15);

    if (this.paused) {
      return;
    }

    if (this.screen !== 'playing') {
      this.platformTime += dt;
      this.updatePlatforms(dt);
      return;
    }

    // 3-second start countdown ("3", "2", "1")
    if (this.countdownRemaining > 0) {
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= TIME_EPSILON) {
        this.countdownRemaining = 0;
        this.goBannerRemaining = GO_DISPLAY_DURATION;
        this.input.setTouchEnabled(true);
        this.syncCountdownUI();
      } else {
        this.input.poll();
        this.syncCountdownUI();
        this.syncPublicState();
        return;
      }
    } else if (this.goBannerRemaining > 0) {
      this.goBannerRemaining -= dt;
      if (this.goBannerRemaining <= TIME_EPSILON) {
        this.goBannerRemaining = 0;
      }
      this.syncCountdownUI();
    }

    this.platformTime += dt;
    this.updatePlatforms(dt);
    this.runElapsed += dt;
    const inp = this.input.poll();

    if (inp.moveDir !== 0) {
      this.player.facing = inp.moveDir;
    }

    // Jump buffer & coyote time
    if (inp.jumpPressed) {
      this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (this.player.jumpBufferTimer > 0) {
      this.player.jumpBufferTimer = Math.max(0, this.player.jumpBufferTimer - dt);
    }

    if (this.player.onGround) {
      this.player.coyoteTimer = COYOTE_TIME;
    } else if (this.player.coyoteTimer > 0) {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
    }

    // Carry player along with moving platform's exact delta movement
    const standingPlatBefore = this.player.onGround ? this.platforms[this.player.standingStep] : null;
    if (this.player.onGround && standingPlatBefore) {
      this.player.x += standingPlatBefore.deltaX;
      this.player.y = standingPlatBefore.y;
    }

    // Pre-highlight best Air Wire hook while airborne and wireReady
    this.targetHook = this.findBestWireHook(inp.moveDir);

    // Trigger Air Wire (1 charge per jump, never consumed on miss)
    if (inp.wirePressed && !this.player.onGround && this.player.wireReady && this.targetHook) {
      this.player.wireReady = false;
      this.player.wireActive = true;
      this.player.wireHookId = this.targetHook.id;
      this.player.wireTimer = WIRE_DURATION;
      this.activeHook = this.targetHook;
      this.wireStartX = this.player.x;
      this.wireStartY = this.player.y;

      if (this.activeHook.x > this.player.x + 0.1) this.player.facing = 1;
      else if (this.activeHook.x < this.player.x - 0.1) this.player.facing = -1;

      this.player.squashX = 0.8;
      this.player.squashY = 1.28;
      this.audio.playWire();
      this.world.spawnBurst(this.activeHook.x, this.activeHook.y, 0x5ef2ff, 12, 4.6);
    }

    // Active Wire Pull Motion
    if (this.player.wireActive && this.activeHook) {
      this.player.wireTimer -= dt;
      const t = Math.min(1, 1 - this.player.wireTimer / WIRE_DURATION);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const destX = this.activeHook.x;
      const destY = this.activeHook.y - 0.55;

      const nextX = this.wireStartX + (destX - this.wireStartX) * eased;
      const nextY = this.wireStartY + (destY - this.wireStartY) * eased;
      this.player.vx = (nextX - this.player.x) / dt;
      this.player.vy = (nextY - this.player.y) / dt;
      this.player.x = nextX;
      this.player.y = nextY;

      if (this.player.wireTimer <= 0) {
        const dx = this.activeHook.x - this.wireStartX;
        const dirSign = inp.moveDir !== 0 ? inp.moveDir : dx >= 0 ? 1 : -1;
        this.player.wireActive = false;
        this.player.wireHookId = null;
        this.activeHook = null;
        this.player.vx = dirSign * WIRE_RELEASE_VX_BOOST;
        this.player.vy = WIRE_RELEASE_VY;
        this.player.squashX = 0.85;
        this.player.squashY = 1.2;
      }
      this.syncPublicState();
      return;
    }

    // Horizontal movement
    const targetVx = inp.moveX * MOVE_SPEED;
    const accel = this.player.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.player.vx < targetVx) {
      this.player.vx = Math.min(targetVx, this.player.vx + accel * dt);
    } else if (this.player.vx > targetVx) {
      this.player.vx = Math.max(targetVx, this.player.vx - accel * dt);
    }

    // Execute Jump
    if (this.player.jumpBufferTimer > 0 && this.player.coyoteTimer > 0) {
      const liftBonus =
        standingPlatBefore && standingPlatBefore.vy > 0 ? standingPlatBefore.vy * 0.25 : 0;
      this.player.vy = JUMP_SPEED + liftBonus;
      this.player.onGround = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBufferTimer = 0;
      this.player.squashX = 0.78;
      this.player.squashY = 1.28;
      this.audio.playJump();
      this.world.spawnBurst(this.player.x, this.player.y + 0.1, 0xfff0b3, 7, 2.8);
    }

    // Variable jump height
    if (!inp.jumpHeld && this.player.vy > 7.5) {
      this.player.vy -= GRAVITY * 0.9 * dt;
    }

    // Apply Gravity
    if (!this.player.onGround) {
      this.player.vy = Math.max(MAX_FALL_SPEED, this.player.vy - GRAVITY * dt);
    }

    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;

    // Keep within horizontal playfield bounds
    this.player.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, this.player.x));

    // Check if walked off current platform
    if (this.player.onGround) {
      const curPlat = this.platforms[this.player.standingStep];
      if (!curPlat || Math.abs(this.player.x - curPlat.x) > curPlat.width * 0.5 + PLAYER_HALF_W) {
        this.player.onGround = false;
      } else {
        this.player.y = curPlat.y;
      }
    }

    // One-Way Platform Landing evaluated in relative coordinates
    if (!this.player.onGround) {
      for (const p of this.platforms) {
        const relVy = this.player.vy - p.vy;
        if (relVy > 0.05) continue;

        const relPrevY = prevY - p.prevY;
        const relCurrY = this.player.y - p.y;
        if (relPrevY < -0.16 || relCurrY > 0.1) continue;

        const denom = relPrevY - relCurrY;
        const tCross = denom > 1e-5 ? Math.max(0, Math.min(1, relPrevY / denom)) : 1;
        const relPrevX = prevX - p.prevX;
        const relCurrX = this.player.x - p.x;
        const relCrossX = relPrevX + (relCurrX - relPrevX) * tCross;
        const halfReach = p.width * 0.5 + PLAYER_HALF_W;

        if (Math.abs(relCurrX) <= halfReach || Math.abs(relCrossX) <= halfReach) {
          this.player.y = p.y;
          this.player.vy = 0;
          this.player.onGround = true;
          this.player.standingStep = p.step;
          this.player.wireReady = true;
          this.player.squashX = 1.24;
          this.player.squashY = 0.76;

          this.audio.playLand();
          this.world.spawnBurst(this.player.x, this.player.y + 0.05, 0xffffff, 5, 2.1);
          this.checkStepProgress(p.step);
          break;
        }
      }
    }

    // Fall check:
    // - normal30: instant checkpoint respawn
    // - challenge100: instant Game Over the moment Kogane drops below the bottom edge of the screen!
    if (this.screen === 'playing') {
      if (this.mode === 'challenge100') {
        const bottomY = this.world.getVisibleBottomY();
        if (this.player.y < bottomY - 0.35) {
          this.triggerFallGameOver();
          return;
        }
      } else {
        const cpPlat = this.platforms[this.player.checkpointStep] ?? this.platforms[0];
        const fallFloorY = cpPlat.y - 6.8;
        if (this.player.y < fallFloorY) {
          this.respawnAtCheckpoint();
        }
      }
    }

    this.syncPublicState();
  }

  stepSimulation(seconds: number): void {
    const steps = Math.max(1, Math.round(seconds / FIXED_DT));
    for (let i = 0; i < steps; i++) {
      this.fixedUpdate(FIXED_DT);
      const isFrozen = this.screen === 'playing' && this.countdownRemaining > TIME_EPSILON;
      this.world.sync(
        FIXED_DT,
        this.simTime,
        this.player,
        this.platforms,
        this.targetHook,
        this.activeHook,
        this.screen === 'title',
        isFrozen,
        this.getHighestFloorY(),
      );
    }
    this.syncPublicState();
    this.syncUI();
  }

  private accumulator = 0;

  updateFrame(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;

    while (this.accumulator >= FIXED_DT) {
      this.fixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    const isFrozen = this.screen === 'playing' && this.countdownRemaining > TIME_EPSILON;
    this.world.sync(
      clampedDt,
      this.simTime,
      this.player,
      this.platforms,
      this.targetHook,
      this.activeHook,
      this.screen === 'title',
      isFrozen,
      this.getHighestFloorY(),
    );
    this.syncUI();
  }

  private buildPublicState(): PublicGameState {
    const step = this.player.onGround ? this.player.standingStep : this.player.maxStep;
    const totalSteps = getTotalStepsForMode(this.mode);
    return {
      screen: this.screen,
      mode: this.mode,
      outcome: this.outcome,
      totalSteps,
      score: this.player.maxStep,
      lives: 1,
      elapsed: Number(this.runElapsed.toFixed(2)),
      countdownPhase: this.getCountdownPhase(),
      countdownActive: this.screen === 'playing' && this.countdownRemaining > TIME_EPSILON,
      step,
      maxStep: this.player.maxStep,
      checkpointStep: this.player.checkpointStep,
      signalBars: getSignalBarsForStep(this.player.maxStep, this.mode),
      bestTime: this.bestTime,
      bestFloor100: this.best100.bestFloor,
      bestTime100: this.best100.bestClearTime,
      cameraBottomY: Number(this.world.getVisibleBottomY().toFixed(2)),
      wireReady: this.player.wireReady,
      targetHookId: this.targetHook?.id ?? null,
      player: {
        x: Number(this.player.x.toFixed(2)),
        y: Number(this.player.y.toFixed(2)),
        vx: Number(this.player.vx.toFixed(2)),
        vy: Number(this.player.vy.toFixed(2)),
        onGround: this.player.onGround,
        facing: this.player.facing,
      },
    };
  }

  private syncPublicState(): void {
    this.handle.state = this.buildPublicState();
  }

  private syncUI(): void {
    if (this.elHudTime) {
      this.elHudTime.textContent = `${this.runElapsed.toFixed(2)} 秒`;
    }

    if (this.mode === 'challenge100') {
      if (this.elHudStepLabel) this.elHudStepLabel.textContent = '最高';
      if (this.elHudStep) {
        this.elHudStep.textContent = `${this.player.maxStep} / ${CHALLENGE_100_STEPS} 階`;
      }
      if (this.elHudBestPill && this.elHudBest) {
        this.elHudBestPill.classList.remove('hidden');
        const liveBest = Math.max(this.best100.bestFloor, this.player.maxStep);
        this.elHudBest.textContent =
          this.best100.bestClearTime !== null
            ? `${this.best100.bestClearTime.toFixed(1)}秒`
            : `${liveBest}階`;
      }
    } else {
      const displayStep = this.player.onGround
        ? this.player.standingStep
        : Math.max(this.player.standingStep, this.player.maxStep);
      if (this.elHudStepLabel) this.elHudStepLabel.textContent = '高さ';
      if (this.elHudStep) {
        this.elHudStep.textContent = `${displayStep} / ${TOTAL_STEPS} 段`;
      }
      this.elHudBestPill?.classList.add('hidden');
    }

    // Smartphone signal bars
    const bars = getSignalBarsForStep(this.player.maxStep, this.mode);
    if (this.elSignalBars) {
      const spans = this.elSignalBars.querySelectorAll<HTMLElement>('.sig-bar');
      spans.forEach((span) => {
        const idx = Number(span.dataset.bar ?? '0');
        const active = idx <= bars;
        span.classList.toggle('active', active);
        span.classList.toggle('low', active && bars <= 2);
      });
    }
    if (this.elSignalText) {
      if (bars === 0) {
        this.elSignalText.textContent = '圏外';
        this.elSignalText.className = 'signal-text out';
      } else if (bars < 4) {
        this.elSignalText.textContent = `弱 ${bars}本`;
        this.elSignalText.className = 'signal-text weak';
      } else {
        this.elSignalText.textContent = 'バリ4!';
        this.elSignalText.className = 'signal-text good';
      }
    }

    const wireUsed = !this.player.wireReady;
    const wireLocked = !this.player.onGround && this.player.wireReady && this.targetHook !== null;

    if (this.elBtnWire) {
      this.elBtnWire.classList.toggle('disabled', wireUsed);
      this.elBtnWire.classList.toggle('locked', wireLocked);
    }

    if (this.elPcWireChip) {
      this.elPcWireChip.classList.toggle('used', wireUsed);
      this.elPcWireChip.classList.toggle('locked', wireLocked);
      if (wireUsed) {
        this.elPcWireChip.textContent = '着地で回復';
      } else if (wireLocked) {
        this.elPcWireChip.textContent = '★ ワイヤーOK!';
      } else {
        this.elPcWireChip.textContent = '空中ワイヤー待機';
      }
    }
  }
}
