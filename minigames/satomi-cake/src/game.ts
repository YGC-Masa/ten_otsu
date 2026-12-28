import {
  ASSETS,
  BASE_SPEED,
  BOOST_SPEED,
  COUNTDOWN_STEP_SECONDS,
  CUTIN_DURATION,
  CUTIN_EXPRESSION_LIST,
  GOAL_CLEAR_ZONE,
  HIT_Z_MAX,
  HIT_Z_MIN,
  INPUT_COOLDOWN_MS,
  INVINCIBLE_DURATION,
  JUMP_GRAVITY,
  JUMP_VELOCITY,
  LANE_LOCK_Z,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  LOW_OBSTACLE_CLEAR_HEIGHT,
  PALETTE,
  RECOVERY_MARK_INTERVAL,
  RECOVERY_MARK_START,
  SOBA_BIKE_APPROACH_SPEED,
  SOBA_BIKE_SPAWN_Z,
  SPAWN_START_DISTANCE,
  SPECIAL_GAIN_STEP,
  SPECIAL_GAUGE_INITIAL,
  SPECIAL_GAUGE_MAX,
  SPECIAL_MAX_STAGES,
  SPECIAL_STAGE_UNIT,
  STUN_DURATION,
  TIME_LIMIT,
  TOTAL_DISTANCE,
  VISIBLE_DISTANCE,
  getBoostDurationForStages,
} from './constants';
import { StreetRenderer, projectPoint } from './renderer';
import { loadBestTime, readBestTimeSync, saveBestTime } from './storage';
import {
  CutinExpression,
  FloatingText,
  FlyingObstacle,
  GameHandle,
  GamePhase,
  GameStateSnapshot,
  HandballEffect,
  LaneIndex,
  Obstacle,
  ObstacleKind,
  Particle,
  PlayerState,
  RecoveryMark,
  SpecialStockStage,
} from './types';

function formatBoostSeconds(sec: number): string {
  return Number.isInteger(sec) ? `${sec}秒` : `${sec.toFixed(1)}秒`;
}

function isJumpableObstacle(kind: ObstacleKind): boolean {
  return (
    kind === 'crate' ||
    kind === 'puddle' ||
    kind === 'cat' ||
    kind === 'dog' ||
    kind === 'pigeon'
  );
}

function isLivingObstacle(kind: ObstacleKind): boolean {
  return (
    kind === 'cat' ||
    kind === 'dog' ||
    kind === 'pigeon' ||
    kind === 'crow' ||
    kind === 'ojisan' ||
    kind === 'soba_bike'
  );
}

interface DomRefs {
  stage: HTMLElement;
  canvas: HTMLCanvasElement;
  titleScreen: HTMLElement;
  howtoModal: HTMLElement;
  hud: HTMLElement;
  controls: HTMLElement;
  countdownOverlay: HTMLElement;
  countdownNumber: HTMLElement;
  cutinOverlay: HTMLElement;
  cutinBand: HTMLElement;
  cutinStreaks: HTMLElement;
  pauseModal: HTMLElement;
  goalScreen: HTMLElement;
  timeupScreen: HTMLElement;
  titleBestWrap: HTMLElement;
  titleBestValue: HTMLElement;
  hudTime: HTMLElement;
  hudDist: HTMLElement;
  hudProgressFill: HTMLElement;
  hudProgressRunner: HTMLElement;
  hudStatusBadge: HTMLElement;
  btnStart: HTMLButtonElement;
  btnHowto: HTMLButtonElement;
  btnHowtoClose: HTMLButtonElement;
  btnPause: HTMLButtonElement;
  btnResume: HTMLButtonElement;
  btnPauseRetry: HTMLButtonElement;
  btnPauseTitle: HTMLButtonElement;
  btnLeft: HTMLButtonElement;
  btnJump: HTMLButtonElement;
  btnRight: HTMLButtonElement;
  btnSpecial: HTMLButtonElement;
  specialTitle: HTMLElement;
  specialDuration: HTMLElement;
  specialPct: HTMLElement;
  specialGainPop: HTMLElement;
  btnGoalRetry: HTMLButtonElement;
  btnGoalTitle: HTMLButtonElement;
  btnTimeupRetry: HTMLButtonElement;
  btnTimeupTitle: HTMLButtonElement;
  goalTimeValue: HTMLElement;
  goalBestValue: HTMLElement;
  goalNewRecord: HTMLElement;
  timeupRemainValue: HTMLElement;
}

export class RunnerGame {
  private dom: DomRefs;
  private renderer: StreetRenderer;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  private phase: GamePhase = 'title';
  private simTime = 0;
  private distance = 0;
  private timeRemaining = TIME_LIMIT;
  private bestTime: number | null = readBestTimeSync();
  private isNewRecord = false;
  private specialGauge = SPECIAL_GAUGE_INITIAL;
  private activeBoostStage: SpecialStockStage = 0;
  private specialActivations = 0;
  private countdownTimer = 0;
  private cutinTimer = 0;
  private cutinQueue: CutinExpression[] = [];
  private lastCutinExpression: CutinExpression | null = null;
  private currentCutinExpression: CutinExpression = 'expectation';
  private cutinHistory: CutinExpression[] = [];
  private howtoOpen = false;

  private player: PlayerState = this.createInitialPlayer();
  private obstacles: Obstacle[] = [];
  private recoveryMarks: RecoveryMark[] = [];
  private flyingObstacles: FlyingObstacle[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private handball: HandballEffect = { active: false, z: 0, spin: 0, rings: [] };

  private nextObstacleId = 1;
  private nextRecoveryMarkId = 1;
  private nextSpawnWorldDist = SPAWN_START_DISTANCE;
  private nextRecoveryWorldDist = RECOVERY_MARK_START;
  private lastOpenLane: LaneIndex = 0;
  private waveCount = 0;
  private obstacleBag: ObstacleKind[] = [];
  private seenObstacleKinds = new Set<ObstacleKind>();

  // Input conflict guards
  private lastLaneInputAt = -1000;
  private lastJumpInputAt = -1000;
  private activePointerId: number | null = null;
  private pointerStartX = 0;
  private pointerStartY = 0;
  private pointerStartTime = 0;
  private pointerGestureConsumed = false;

  private loadedAssets: Record<string, boolean> = {
    expectation: false,
    cutin: false,
    cutinDetermined: false,
    cutinShy: false,
    cutinSmile: false,
    smile: false,
    sadness: false,
  };

  constructor(dom: DomRefs) {
    this.dom = dom;
    this.dom.canvas.width = LOGICAL_WIDTH;
    this.dom.canvas.height = LOGICAL_HEIGHT;
    const ctx = this.dom.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to initialize 2D canvas context');
    }
    this.renderer = new StreetRenderer(ctx);

    this.preloadAssets();
    this.bindEvents();
    this.syncBestTimeAsync();
    this.syncUI();
    this.renderFrame();
  }

  private createInitialPlayer(): PlayerState {
    return {
      lane: 0,
      visualLane: 0,
      jumpHeight: 0,
      jumpVel: 0,
      isJumping: false,
      stunTimer: 0,
      invincibleTimer: 0,
      boostTimer: 0,
      runCycle: 0,
      hitFlashTimer: 0,
    };
  }

  private preloadAssets(): void {
    const entries = Object.entries(ASSETS) as Array<[keyof typeof ASSETS, string]>;
    for (const [key, src] of entries) {
      const img = new Image();
      img.onload = () => {
        this.loadedAssets[key] = img.naturalWidth > 0;
      };
      img.onerror = () => {
        this.loadedAssets[key] = false;
      };
      img.src = src;
    }
  }

  private async syncBestTimeAsync(): Promise<void> {
    const loaded = await loadBestTime();
    if (loaded !== null && (this.bestTime === null || loaded < this.bestTime)) {
      this.bestTime = loaded;
      this.syncUI();
    }
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.1);
      this.update(dt);
      this.renderFrame();
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public getHandle(): GameHandle {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const gameRef = this;
    return {
      get state(): GameStateSnapshot {
        return gameRef.getStateSnapshot();
      },
      sim: (seconds: number) => this.sim(seconds),
      pause: () => this.pause(),
      resume: () => this.resume(),
      startRun: () => this.startRun(),
      triggerSpecial: () => this.triggerSpecial(),
      moveLane: (delta: -1 | 1) => this.moveLane(delta, true),
      jump: () => this.jump(true),
      goToTitle: () => this.goToTitle(),
      debugForceGoal: (elapsed?: number) => this.debugForceGoal(elapsed),
      debugForceTimeUp: () => this.debugForceTimeUp(),
      debugTriggerCutin: (expr?: CutinExpression) => this.debugTriggerCutin(expr),
      debugSetSpecialGauge: (value: number) => this.debugSetSpecialGauge(value),
      debugAddSpecialGauge: (amount?: number, source?: 'jump' | 'mark') =>
        this.debugAddSpecialGauge(amount, source),
    };
  }

  private getStockStages(): SpecialStockStage {
    const stages = Math.floor(this.specialGauge / SPECIAL_STAGE_UNIT);
    return Math.max(0, Math.min(SPECIAL_MAX_STAGES, stages)) as SpecialStockStage;
  }

  public getStateSnapshot(): GameStateSnapshot {
    const screen: 'title' | 'playing' | 'gameover' =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'goal' || this.phase === 'timeup'
          ? 'gameover'
          : 'playing';
    const pt = projectPoint(0, this.player.visualLane);
    const stockStages = this.getStockStages();
    return {
      screen,
      phase: this.phase,
      score: Math.floor(this.distance),
      lives: this.phase === 'timeup' ? 0 : 1,
      distance: Number(this.distance.toFixed(2)),
      remainingDistance: Number(Math.max(0, TOTAL_DISTANCE - this.distance).toFixed(2)),
      timeRemaining: Number(Math.max(0, this.timeRemaining).toFixed(2)),
      elapsedTime: Number((TIME_LIMIT - this.timeRemaining).toFixed(2)),
      bestTime: this.bestTime,
      specialUsed: stockStages === 0 || this.player.boostTimer > 0,
      specialGauge: this.specialGauge,
      specialGaugeMax: SPECIAL_GAUGE_MAX,
      specialStockStages: stockStages,
      specialActivatableDuration: getBoostDurationForStages(stockStages),
      activeBoostStage: this.player.boostTimer > 0 ? this.activeBoostStage : 0,
      specialActivations: this.specialActivations,
      cutinActive: this.phase === 'playing' && this.cutinTimer > 0,
      cutinTimer: Number(this.cutinTimer.toFixed(3)),
      cutinExpression: this.currentCutinExpression,
      cutinHistory: [...this.cutinHistory],
      cutinQueueRemaining: [...this.cutinQueue],
      handballActive: this.handball.active,
      isPaused: this.phase === 'paused',
      loadedAssets: { ...this.loadedAssets },
      player: {
        x: Math.round(pt.x),
        y: Math.round(pt.y - this.player.jumpHeight * 125),
        lane: this.player.lane,
        isJumping: this.player.isJumping,
        stunTimer: Number(this.player.stunTimer.toFixed(2)),
        invincibleTimer: Number(this.player.invincibleTimer.toFixed(2)),
        boostTimer: Number(this.player.boostTimer.toFixed(2)),
      },
      obstacleCount: this.obstacles.length,
      recoveryMarkCount: this.recoveryMarks.length,
      seenObstacleKinds: Array.from(this.seenObstacleKinds),
    };
  }

  public sim(seconds: number): void {
    const step = 1 / 60;
    let remaining = Math.max(0, seconds);
    while (remaining > 1e-6) {
      const dt = Math.min(step, remaining);
      this.update(dt);
      remaining -= dt;
    }
    this.renderFrame();
  }

  public startRun(): void {
    this.howtoOpen = false;
    this.phase = 'countdown';
    this.countdownTimer = COUNTDOWN_STEP_SECONDS * 3;
    this.cutinTimer = 0;
    this.distance = 0;
    this.timeRemaining = TIME_LIMIT;
    this.isNewRecord = false;
    this.specialGauge = SPECIAL_GAUGE_INITIAL;
    this.activeBoostStage = 0;
    this.specialActivations = 0;
    this.player = this.createInitialPlayer();
    this.obstacles = [];
    this.recoveryMarks = [];
    this.flyingObstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.handball = { active: false, z: 0, spin: 0, rings: [] };
    this.nextSpawnWorldDist = SPAWN_START_DISTANCE;
    this.nextRecoveryWorldDist = RECOVERY_MARK_START;
    this.lastOpenLane = 0;
    this.waveCount = 0;
    this.obstacleBag = [];
    this.seenObstacleKinds.clear();
    this.refillObstacleBag();
    this.activePointerId = null;
    this.pointerGestureConsumed = false;
    this.dom.specialGainPop.classList.remove('pop');
    this.syncUI();
    this.renderFrame();
  }

  public goToTitle(): void {
    this.howtoOpen = false;
    this.phase = 'title';
    this.cutinTimer = 0;
    this.distance = 0;
    this.timeRemaining = TIME_LIMIT;
    this.specialGauge = SPECIAL_GAUGE_INITIAL;
    this.activeBoostStage = 0;
    this.specialActivations = 0;
    this.player = this.createInitialPlayer();
    this.obstacles = [];
    this.recoveryMarks = [];
    this.flyingObstacles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.handball = { active: false, z: 0, spin: 0, rings: [] };
    this.obstacleBag = [];
    this.seenObstacleKinds.clear();
    this.activePointerId = null;
    this.dom.specialGainPop.classList.remove('pop');
    this.syncUI();
    this.renderFrame();
  }

  public pause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.activePointerId = null;
      this.syncUI();
    }
  }

  public resume(): void {
    if (this.phase === 'paused') {
      this.phase = 'playing';
      this.lastTimestamp = performance.now();
      this.syncUI();
    }
  }

  public moveLane(delta: -1 | 1, bypassCooldown = false): boolean {
    if (this.phase !== 'playing' || this.player.stunTimer > 0) {
      return false;
    }
    const now = performance.now();
    if (!bypassCooldown && now - this.lastLaneInputAt < INPUT_COOLDOWN_MS) {
      return false;
    }
    const nextLane = Math.max(-1, Math.min(1, this.player.lane + delta)) as LaneIndex;
    if (nextLane === this.player.lane) {
      return false;
    }
    this.lastLaneInputAt = now;
    this.player.lane = nextLane;
    return true;
  }

  public jump(bypassCooldown = false): boolean {
    if (this.phase !== 'playing' || this.player.stunTimer > 0) {
      return false;
    }
    if (this.player.isJumping) {
      return false;
    }
    const now = performance.now();
    if (!bypassCooldown && now - this.lastJumpInputAt < INPUT_COOLDOWN_MS) {
      return false;
    }
    this.lastJumpInputAt = now;
    this.player.isJumping = true;
    this.player.jumpVel = JUMP_VELOCITY;
    this.spawnDustBurst(0, 6);
    return true;
  }

  private refillCutinQueue(): void {
    const bag: CutinExpression[] = [...CUTIN_EXPRESSION_LIST];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    // Guarantee no back-to-back repeat across cycle boundaries
    if (this.lastCutinExpression !== null && bag[0] === this.lastCutinExpression) {
      const swapIdx = 1 + Math.floor(Math.random() * (bag.length - 1));
      const tmp = bag[0];
      bag[0] = bag[swapIdx];
      bag[swapIdx] = tmp;
    }
    this.cutinQueue = bag;
  }

  private drawNextCutinExpression(): CutinExpression {
    if (this.cutinQueue.length === 0) {
      this.refillCutinQueue();
    }
    const next = this.cutinQueue.shift()!;
    this.lastCutinExpression = next;
    this.currentCutinExpression = next;
    this.cutinHistory.push(next);
    this.applyCutinExpression(next);
    return next;
  }

  private applyCutinExpression(expr: CutinExpression): void {
    this.dom.cutinBand.dataset.expr = expr;
  }

  public triggerSpecial(): boolean {
    if (
      this.phase !== 'playing' ||
      this.player.boostTimer > 0 ||
      this.player.stunTimer > 0
    ) {
      return false;
    }
    const stages = this.getStockStages();
    if (stages <= 0) {
      return false;
    }
    // Consume only full 100% stages; carry over remainder (< 100%)
    this.specialGauge = Math.max(0, this.specialGauge - stages * SPECIAL_STAGE_UNIT);
    const duration = getBoostDurationForStages(stages);
    this.activeBoostStage = stages;
    this.specialActivations++;
    // Clear any in-progress jump-over flags since we are entering invincible dash
    for (const obs of this.obstacles) {
      obs.clearedInAir = false;
    }
    // Draw next shuffled expression & launch non-blocking sky-strip cut-in + immediate stage-scaled boost
    this.drawNextCutinExpression();
    this.cutinTimer = CUTIN_DURATION;
    this.launchHandballBoost(duration);
    this.syncUI();
    return true;
  }

  private debugSetSpecialGauge(value: number): void {
    this.specialGauge = Math.max(0, Math.min(SPECIAL_GAUGE_MAX, Math.round(value)));
    this.syncUI();
  }

  private debugAddSpecialGauge(amount = SPECIAL_GAIN_STEP, source: 'jump' | 'mark' = 'mark'): void {
    this.addSpecialGauge(amount, source);
    this.syncUI();
  }

  private debugTriggerCutin(expr?: CutinExpression): boolean {
    if (this.phase !== 'playing') {
      return false;
    }
    if (this.specialGauge < SPECIAL_STAGE_UNIT) {
      this.specialGauge = SPECIAL_STAGE_UNIT;
    }
    this.player.boostTimer = 0;
    this.activeBoostStage = 0;
    this.player.stunTimer = 0;
    if (expr) {
      const stages = this.getStockStages();
      this.specialGauge = Math.max(0, this.specialGauge - stages * SPECIAL_STAGE_UNIT);
      const duration = getBoostDurationForStages(stages);
      this.activeBoostStage = stages;
      this.specialActivations++;
      for (const obs of this.obstacles) {
        obs.clearedInAir = false;
      }
      this.currentCutinExpression = expr;
      this.applyCutinExpression(expr);
      this.cutinTimer = CUTIN_DURATION;
      this.launchHandballBoost(duration);
      this.syncUI();
      return true;
    }
    return this.triggerSpecial();
  }

  private debugForceGoal(elapsed = 48.25): void {
    this.distance = TOTAL_DISTANCE;
    this.timeRemaining = Math.max(0.01, TIME_LIMIT - elapsed);
    this.completeGoal();
  }

  private debugForceTimeUp(): void {
    this.distance = Math.min(242.5, this.distance || 242.5);
    this.timeRemaining = 0;
    this.cutinTimer = 0;
    this.phase = 'timeup';
    this.syncUI();
    this.renderFrame();
  }

  private update(dt: number): void {
    this.simTime += dt;

    // Gentle idle animation on title screen
    if (this.phase === 'title') {
      this.distance = (this.distance + dt * 2.2) % 60;
      this.player.runCycle += dt * 7;
      return;
    }

    if (this.phase === 'paused' || this.phase === 'goal' || this.phase === 'timeup') {
      return;
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      this.player.runCycle += dt * 4;
      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.phase = 'playing';
      }
      this.syncUI();
      return;
    }

    // === PLAYING PHASE ===
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    if (this.timeRemaining <= 0) {
      this.timeRemaining = 0;
      this.cutinTimer = 0;
      this.phase = 'timeup';
      this.syncUI();
      return;
    }

    // Advance non-blocking eye-strip cut-in timer concurrently with gameplay
    if (this.cutinTimer > 0) {
      this.cutinTimer = Math.max(0, this.cutinTimer - dt);
    }

    // Decay visual hit flash
    if (this.player.hitFlashTimer > 0) {
      this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
    }

    // Handle stun vs running
    let currentSpeed = 0;
    if (this.player.stunTimer > 0) {
      this.player.stunTimer -= dt;
      if (this.player.stunTimer <= 0) {
        this.player.stunTimer = 0;
        this.player.invincibleTimer = INVINCIBLE_DURATION;
      }
    } else {
      if (this.player.invincibleTimer > 0) {
        this.player.invincibleTimer = Math.max(0, this.player.invincibleTimer - dt);
      }
      if (this.player.boostTimer > 0) {
        this.player.boostTimer = Math.max(0, this.player.boostTimer - dt);
        if (this.player.boostTimer <= 0) {
          this.activeBoostStage = 0;
        }
      }

      currentSpeed = this.player.boostTimer > 0 ? BOOST_SPEED : BASE_SPEED;
      this.distance += currentSpeed * dt;
      this.player.runCycle += dt * (this.player.boostTimer > 0 ? 19 : 12.5);

      // Goal check immediately stops the clock!
      if (this.distance >= TOTAL_DISTANCE) {
        this.distance = TOTAL_DISTANCE;
        this.completeGoal();
        return;
      }
    }

    // Smooth lane interpolation
    const laneDiff = this.player.lane - this.player.visualLane;
    this.player.visualLane += laneDiff * Math.min(1, dt * 18);
    if (Math.abs(this.player.lane - this.player.visualLane) < 0.005) {
      this.player.visualLane = this.player.lane;
    }

    // Jump physics
    if (this.player.isJumping) {
      this.player.jumpHeight += this.player.jumpVel * dt;
      this.player.jumpVel -= JUMP_GRAVITY * dt;
      if (this.player.jumpHeight <= 0) {
        this.player.jumpHeight = 0;
        this.player.jumpVel = 0;
        this.player.isJumping = false;
        this.spawnDustBurst(0, 5);
      }
    }

    // Spawn fair upcoming obstacle waves (visible >= 1.8s ahead)
    while (
      this.nextSpawnWorldDist <= TOTAL_DISTANCE - GOAL_CLEAR_ZONE &&
      this.nextSpawnWorldDist - this.distance <= VISIBLE_DISTANCE
    ) {
      const spawnZ = this.nextSpawnWorldDist - this.distance;
      this.spawnFairWave(spawnZ);
      const spacing = 9.0 + ((this.waveCount * 37) % 24) * 0.1; // 9.0m - 11.3m
      this.nextSpawnWorldDist += spacing;
    }

    // Spawn glowing mint "⚡＋" recovery marks roughly every 25m (never overlapping obstacles)
    while (
      this.nextRecoveryWorldDist <= TOTAL_DISTANCE - GOAL_CLEAR_ZONE &&
      this.nextRecoveryWorldDist - this.distance <= VISIBLE_DISTANCE
    ) {
      const spawnZ = this.nextRecoveryWorldDist - this.distance;
      if (this.trySpawnRecoveryMark(spawnZ)) {
        this.nextRecoveryWorldDist += RECOVERY_MARK_INTERVAL;
      } else {
        this.nextRecoveryWorldDist += 3.5;
      }
    }

    // Advance obstacles & update approaching/lane-changing behaviors
    const moveDist = currentSpeed * dt;
    this.updateObstacles(dt, moveDist);

    // Advance recovery marks & check pickup
    this.updateRecoveryMarks(dt, moveDist);

    // Update handball projectile & blow away inanimate obstacles / yield living ones
    this.updateHandball(dt);

    // Update flying obstacles
    for (let i = this.flyingObstacles.length - 1; i >= 0; i--) {
      const f = this.flyingObstacles[i];
      f.lane += f.vx * dt;
      f.y += f.vy * dt;
      f.vy -= 14 * dt;
      f.z += f.vz * dt;
      f.rot += f.vrot * dt;
      f.alpha -= dt * 1.15;
      if (f.alpha <= 0 || f.z > 42) {
        this.flyingObstacles.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update floating +25% texts
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }

    // Boost trail particles
    if (this.player.boostTimer > 0 && Math.random() < 0.65) {
      const pt = projectPoint(0, this.player.visualLane);
      this.particles.push({
        x: pt.x + (Math.random() - 0.5) * 44,
        y: pt.y - 20 - Math.random() * 50,
        vx: (Math.random() - 0.5) * 40,
        vy: 140 + Math.random() * 90,
        size: 3 + Math.random() * 4,
        color: Math.random() < 0.5 ? PALETTE.goldLight : PALETTE.strawberryLight,
        alpha: 0.9,
        life: 0.32,
        maxLife: 0.32,
      });
    }

    // Collision & jump-over bonus check (strictly blocked during stun, invincibility, or boost)
    if (
      this.player.stunTimer <= 0 &&
      this.player.invincibleTimer <= 0 &&
      this.player.boostTimer <= 0
    ) {
      this.checkCollisions();
    } else {
      // Ensure no jump-over bonus is ever granted during invincibility/boost/stun
      for (const obs of this.obstacles) {
        obs.clearedInAir = false;
      }
    }

    this.syncUI();
  }

  private refillObstacleBag(): void {
    const bag: ObstacleKind[] = [
      'cat',
      'dog',
      'pigeon',
      'crow',
      'ojisan',
      'soba_bike',
      'crate',
      'puddle',
      'sign',
    ];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = bag[i];
      bag[i] = bag[j];
      bag[j] = tmp;
    }
    this.obstacleBag.push(...bag);
  }

  private drawNextObstacleKind(): ObstacleKind {
    if (this.obstacleBag.length === 0) {
      this.refillObstacleBag();
    }
    const kind = this.obstacleBag.shift()!;
    // Avoid overlapping two soba bikes simultaneously
    if (kind === 'soba_bike' && this.obstacles.some((o) => o.kind === 'soba_bike')) {
      this.obstacleBag.push('soba_bike');
      return this.obstacleBag.shift() ?? 'crate';
    }
    return kind;
  }

  private createObstacle(
    kind: ObstacleKind,
    lane: LaneIndex,
    z: number,
    opts?: {
      targetLane?: LaneIndex;
      ojisanFeintDir?: -1 | 1;
      pigeonStartLane?: number;
      pigeonEndLane?: number;
    }
  ): Obstacle {
    let approachSpeed = 0;
    if (kind === 'cat') approachSpeed = 1.6;
    else if (kind === 'dog') approachSpeed = 2.2;
    else if (kind === 'pigeon') approachSpeed = 2.8;
    else if (kind === 'crow') approachSpeed = 2.4;
    else if (kind === 'ojisan') approachSpeed = 1.4;
    else if (kind === 'soba_bike') approachSpeed = SOBA_BIKE_APPROACH_SPEED;

    const startLane = opts?.pigeonStartLane ?? lane;
    const endLane = opts?.pigeonEndLane ?? lane;

    this.seenObstacleKinds.add(kind);
    return {
      id: this.nextObstacleId++,
      lane,
      lanePos: startLane,
      homeLane: lane,
      targetLane: opts?.targetLane ?? lane,
      z,
      spawnZ: z,
      kind,
      approachSpeed,
      animPhase: Math.random() * Math.PI * 2,
      hit: false,
      clearedInAir: false,
      jumpCleared: false,
      yielding: false,
      yieldDir: lane < 0 ? -1 : lane > 0 ? 1 : Math.random() < 0.5 ? -1 : 1,
      dogSwitched: false,
      dogSwitchProgress: 0,
      ojisanFeintDir: opts?.ojisanFeintDir ?? (lane <= 0 ? 1 : -1),
      pigeonStartLane: startLane,
      pigeonEndLane: endLane,
    };
  }

  private hasRecoveryMarkNear(z: number, lane?: LaneIndex): boolean {
    return this.recoveryMarks.some(
      (m) =>
        !m.collected &&
        Math.abs(m.z - z) < 3.4 &&
        (lane === undefined || m.lane === lane)
    );
  }

  private trySpawnRecoveryMark(z: number): boolean {
    const allLanes: LaneIndex[] = [-1, 0, 1];
    // Never overlap any obstacle (check generous z band)
    const busyGlobal = this.obstacles.some((o) => Math.abs(o.z - z) < 3.2);
    if (busyGlobal) {
      return false;
    }

    // Pick a clean lane (preferring lastOpenLane or a lane clear of nearby obstacles)
    const freeLanes = allLanes.filter(
      (lane) =>
        !this.obstacles.some(
          (o) => Math.abs(o.z - z) < 6.0 && (o.lane === lane || o.targetLane === lane)
        )
    );
    const chosenLane =
      freeLanes.length > 0
        ? freeLanes[Math.floor(Math.random() * freeLanes.length)]
        : this.lastOpenLane;

    this.recoveryMarks.push({
      id: this.nextRecoveryMarkId++,
      lane: chosenLane,
      z,
      collected: false,
      pulsePhase: Math.random() * Math.PI * 2,
    });
    return true;
  }

  private spawnFairWave(z: number): void {
    // Avoid overlapping a recovery mark at the same z
    if (this.hasRecoveryMarkNear(z)) {
      return;
    }

    this.waveCount++;
    const allLanes: LaneIndex[] = [-1, 0, 1];
    const primaryKind = this.drawNextObstacleKind();

    // Pick a guaranteed open lane reachable within 1 shift from previous open lane
    const reachable = allLanes.filter((l) => Math.abs(l - this.lastOpenLane) <= 1);
    let openLane = reachable[Math.floor(Math.random() * reachable.length)];

    // For cat/dog/crow (which use 2 adjacent lanes), ensure openLane is -1 or 1 so the other 2 lanes are adjacent!
    if (primaryKind === 'cat' || primaryKind === 'dog' || primaryKind === 'crow') {
      const edgeReachable = reachable.filter((l) => l !== 0);
      openLane = edgeReachable[Math.floor(Math.random() * edgeReachable.length)];
    }

    this.lastOpenLane = openLane;
    const candidateLanes = allLanes.filter((l) => l !== openLane);

    if (primaryKind === 'soba_bike') {
      // Spawn fast soba delivery bike alone at SOBA_BIKE_SPAWN_Z with 2 open lanes for fair dodging
      const bikeLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
      this.obstacles.push(this.createObstacle('soba_bike', bikeLane, SOBA_BIKE_SPAWN_Z));
      return;
    }

    if (primaryKind === 'pigeon') {
      // Low-altitude pigeon crosses diagonally across lanes and settles away from openLane
      const endLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
      const startLane: LaneIndex = endLane <= 0 ? 1 : -1;
      this.obstacles.push(
        this.createObstacle('pigeon', endLane, z + 2.0, {
          pigeonStartLane: startLane,
          pigeonEndLane: endLane,
        })
      );
      return;
    }

    if (primaryKind === 'cat' || primaryKind === 'dog' || primaryKind === 'crow') {
      // candidateLanes are guaranteed adjacent (either [-1,0] or [0,1]); openLane stays 100% clear!
      const swap = Math.random() < 0.5;
      const home = swap ? candidateLanes[1] : candidateLanes[0];
      const target = swap ? candidateLanes[0] : candidateLanes[1];
      this.obstacles.push(
        this.createObstacle(primaryKind, home, z, {
          targetLane: target,
        })
      );
      return;
    }

    if (primaryKind === 'ojisan') {
      const ojisanLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
      // Feint sideways slightly (preferring toward center or non-open lane) and return to ojisanLane
      const otherCand = candidateLanes.find((l) => l !== ojisanLane) ?? openLane;
      const feintDir: -1 | 1 = otherCand > ojisanLane ? 1 : -1;
      this.obstacles.push(
        this.createObstacle('ojisan', ojisanLane, z, {
          ojisanFeintDir: feintDir,
        })
      );
      // Optionally add a low static obstacle in the other non-open lane if ojisan feints outward
      if (Math.random() < 0.35 && otherCand !== openLane) {
        const staticKind: ObstacleKind = Math.random() < 0.5 ? 'crate' : 'puddle';
        this.obstacles.push(this.createObstacle(staticKind, otherCand, z));
      }
      return;
    }

    // Classic static wave (crate / puddle / sign)
    const twoObstacleChance = this.distance < 40 ? 0.35 : 0.6;
    const count = Math.random() < twoObstacleChance ? 2 : 1;
    if (Math.random() < 0.5) {
      candidateLanes.reverse();
    }
    const chosenLanes = candidateLanes.slice(0, count);
    const staticKinds: ObstacleKind[] = ['crate', 'puddle', 'sign'];

    chosenLanes.forEach((lane, idx) => {
      const kind = idx === 0 ? primaryKind : staticKinds[Math.floor(Math.random() * staticKinds.length)];
      this.obstacles.push(this.createObstacle(kind, lane, z));
    });
  }

  private updateObstacles(dt: number, moveDist: number): void {
    const isBoostActive = this.player.boostTimer > 0 || this.handball.active;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      obs.z -= moveDist + obs.approachSpeed * dt;
      obs.animPhase +=
        dt *
        (obs.kind === 'soba_bike'
          ? 16
          : obs.kind === 'pigeon'
            ? 13
            : obs.kind === 'crow'
              ? 12
              : 9.5);

      // During "里美の本気", living creatures and people safely step/move out of the way!
      if (isLivingObstacle(obs.kind) && isBoostActive && !obs.yielding && obs.z <= 19 && obs.z >= -1.0) {
        obs.yielding = true;
        obs.clearedInAir = false;
        obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
      }

      if (obs.yielding) {
        const safeEdge = obs.yieldDir * 1.85;
        obs.lanePos += (safeEdge - obs.lanePos) * Math.min(1, dt * 6.5);
      } else if (obs.kind === 'cat') {
        // Cat wanders back and forth between homeLane and targetLane, locking well before player
        if (obs.z > LANE_LOCK_Z + 1.5) {
          const t = 0.5 - 0.5 * Math.cos(obs.animPhase * 0.38);
          obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * t;
          obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex;
        } else {
          obs.lanePos += (obs.lane - obs.lanePos) * Math.min(1, dt * 10);
        }
      } else if (obs.kind === 'dog') {
        // Dog changes lane once to an adjacent lane well ahead of the player
        if (!obs.dogSwitched && obs.z <= 16.5) {
          obs.dogSwitched = true;
        }
        if (obs.dogSwitched && obs.dogSwitchProgress < 1) {
          obs.dogSwitchProgress = Math.min(1, obs.dogSwitchProgress + dt * 1.65);
          const p = obs.dogSwitchProgress;
          const u = p * p * (3 - 2 * p);
          obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * u;
          obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex;
        }
      } else if (obs.kind === 'pigeon') {
        // Low-flying pigeon flaps diagonally across lanes and settles cleanly before LANE_LOCK_Z
        const lockZ = LANE_LOCK_Z + 1.5;
        const progress = Math.max(
          0,
          Math.min(1, (obs.spawnZ - obs.z) / Math.max(1, obs.spawnZ - lockZ))
        );
        obs.lanePos = obs.pigeonStartLane + (obs.pigeonEndLane - obs.pigeonStartLane) * progress;
        obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex;
      } else if (obs.kind === 'crow') {
        // Head-height crow wanders between adjacent lanes, then locks its lane early so an escape path remains
        if (obs.z > LANE_LOCK_Z + 2.0) {
          const t = 0.5 - 0.5 * Math.cos(obs.animPhase * 0.34);
          obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * t;
          obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos))) as LaneIndex;
        } else {
          obs.lanePos += (obs.lane - obs.lanePos) * Math.min(1, dt * 12);
        }
      } else if (obs.kind === 'ojisan') {
        // Ojisan does a brief sideways feint between z=16.5 and z=9.0, then returns to homeLane
        if (obs.z <= 16.5 && obs.z >= 9.0) {
          const u = (16.5 - obs.z) / 7.5;
          obs.lanePos = obs.homeLane + Math.sin(u * Math.PI) * 0.56 * obs.ojisanFeintDir;
        } else {
          obs.lanePos += (obs.homeLane - obs.lanePos) * Math.min(1, dt * 12);
        }
        obs.lane = obs.homeLane;
      }

      if (obs.z < -3.0) {
        this.obstacles.splice(i, 1);
      }
    }
  }

  private updateRecoveryMarks(dt: number, moveDist: number): void {
    for (let i = this.recoveryMarks.length - 1; i >= 0; i--) {
      const mark = this.recoveryMarks[i];
      mark.z -= moveDist;
      mark.pulsePhase += dt * 4.5;

      // Touching a recovery mark grants +25% (capped at 300%, even during boost!)
      if (
        !mark.collected &&
        this.player.stunTimer <= 0 &&
        mark.z >= -0.75 &&
        mark.z <= 0.95 &&
        Math.abs(mark.lane - this.player.visualLane) < 0.55
      ) {
        mark.collected = true;
        this.addSpecialGauge(SPECIAL_GAIN_STEP, 'mark');
      }

      if (mark.collected || mark.z < -2.5) {
        this.recoveryMarks.splice(i, 1);
      }
    }
  }

  private addSpecialGauge(amount: number, source: 'jump' | 'mark'): void {
    const prev = this.specialGauge;
    const prevStages = Math.floor(prev / SPECIAL_STAGE_UNIT);
    this.specialGauge = Math.min(SPECIAL_GAUGE_MAX, this.specialGauge + amount);
    const nextStages = Math.floor(this.specialGauge / SPECIAL_STAGE_UNIT);
    const crossedStage = nextStages > prevStages;

    // Sparkle particles around Satomi
    const pt = projectPoint(0, this.player.visualLane);
    const baseY = pt.y - 68 - this.player.jumpHeight * 125;
    for (let i = 0; i < 14; i++) {
      const ang = (i * Math.PI * 2) / 14;
      const spd = 65 + Math.random() * 85;
      this.particles.push({
        x: pt.x,
        y: baseY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? PALETTE.mint : PALETTE.goldLight,
        alpha: 1,
        life: 0.48,
        maxLife: 0.48,
      });
    }

    // Floating "+25%" sparkle text on canvas
    let label: string;
    if (prev >= SPECIAL_GAUGE_MAX) {
      label = '✨ MAX 300%! ✨';
    } else if (crossedStage) {
      const dur = formatBoostSeconds(getBoostDurationForStages(nextStages));
      label = `✨ ${nextStages}段OK (${dur}) ✨`;
    } else {
      label = source === 'jump' ? '✨ +25% ✨' : '⚡ +25% ✨';
    }
    this.floatingTexts.push({
      x: pt.x,
      y: baseY - 26,
      vy: -78,
      text: label,
      color: prev >= SPECIAL_GAUGE_MAX || crossedStage ? '#FFE875' : '#98F5D8',
      stroke: '#1F5C49',
      life: 0.85,
      maxLife: 0.85,
    });

    // Trigger "+25%" / stage-up sparkle pop badge above the special button
    const pop = this.dom.specialGainPop;
    if (prev >= SPECIAL_GAUGE_MAX) {
      pop.textContent = '✨ 3段MAX 300%！ ✨';
    } else if (crossedStage) {
      const dur = formatBoostSeconds(getBoostDurationForStages(nextStages));
      pop.textContent = `✨ ${nextStages}段ストック (${dur}) ✨`;
    } else {
      pop.textContent = '✨ +25% ✨';
    }
    pop.classList.remove('pop');
    void pop.offsetWidth; // restart CSS animation cleanly
    pop.classList.add('pop');
  }

  private checkCollisions(): void {
    for (const obs of this.obstacles) {
      if (obs.hit || obs.yielding) continue;

      const sameLane = Math.abs(obs.lanePos - this.player.lane) < 0.45;

      // Inside collision Z window
      if (obs.z >= HIT_Z_MIN && obs.z <= HIT_Z_MAX) {
        if (!sameLane) continue;

        // Jumpable obstacles (crate, puddle, cat, dog, bird) can be cleared by jumping!
        if (isJumpableObstacle(obs.kind) && this.player.jumpHeight >= LOW_OBSTACLE_CLEAR_HEIGHT) {
          obs.clearedInAir = true;
          continue;
        }

        // Collision! 1.6s stun, then 1.5s invincibility, no multi-collision
        obs.hit = true;
        obs.clearedInAir = false;
        this.player.stunTimer = STUN_DURATION;
        this.player.hitFlashTimer = 0.36;
        this.player.jumpHeight = 0;
        this.player.jumpVel = 0;
        this.player.isJumping = false;
        this.spawnHitStars();
        break;
      }

      // Moment Satomi cleanly clears the obstacle she jumped over in the same lane -> +25% once!
      if (obs.z < HIT_Z_MIN && obs.clearedInAir && !obs.jumpCleared) {
        obs.jumpCleared = true;
        obs.clearedInAir = false;
        this.addSpecialGauge(SPECIAL_GAIN_STEP, 'jump');
      }
    }
  }

  private launchHandballBoost(duration: number): void {
    this.player.boostTimer = duration;
    this.player.invincibleTimer = Math.max(this.player.invincibleTimer, duration);
    this.handball = {
      active: true,
      z: 0.4,
      spin: 0,
      rings: [{ z: 0.8, radius: 130, alpha: 0.95 }],
    };

    // Immediately cue nearby living obstacles to step aside safely
    for (const obs of this.obstacles) {
      if (isLivingObstacle(obs.kind) && !obs.yielding && obs.z <= 22 && obs.z >= -1.0) {
        obs.yielding = true;
        obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
      }
    }

    // Spawn wind particles across the road
    for (let i = 0; i < 24; i++) {
      this.particles.push({
        x: LOGICAL_WIDTH * 0.5 + (Math.random() - 0.5) * 320,
        y: 660 - Math.random() * 240,
        vx: (Math.random() - 0.5) * 260,
        vy: -220 - Math.random() * 260,
        size: 4 + Math.random() * 5,
        color: i % 2 === 0 ? PALETTE.mint : PALETTE.vanilla,
        alpha: 0.95,
        life: 0.55,
        maxLife: 0.55,
      });
    }
  }

  private updateHandball(dt: number): void {
    if (!this.handball.active) return;

    this.handball.z += 44 * dt;
    this.handball.spin += 24 * dt;

    // Emit wind vortex rings
    if (
      this.handball.rings.length === 0 ||
      this.handball.z - this.handball.rings[this.handball.rings.length - 1].z > 2.4
    ) {
      this.handball.rings.push({
        z: this.handball.z,
        radius: 170,
        alpha: 0.92,
      });
    }

    for (let i = this.handball.rings.length - 1; i >= 0; i--) {
      const ring = this.handball.rings[i];
      ring.radius += 180 * dt;
      ring.alpha -= 1.8 * dt;
      if (ring.alpha <= 0) {
        this.handball.rings.splice(i, 1);
      }
    }

    // Blow away inanimate obstacles (crate, puddle, sign); living creatures/people safely yield!
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const obs = this.obstacles[i];
      if (obs.z <= this.handball.z + 3.2 && obs.z >= -1.0) {
        if (isLivingObstacle(obs.kind)) {
          if (!obs.yielding) {
            obs.yielding = true;
            obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
          }
          continue;
        }
        const dir = obs.lane === 0 ? (obs.id % 2 === 0 ? 1 : -1) : Math.sign(obs.lane);
        this.flyingObstacles.push({
          lane: obs.lane,
          z: obs.z,
          kind: obs.kind,
          vx: dir * (3.8 + Math.random() * 2.2),
          vy: 5.5 + Math.random() * 3.0,
          vz: 12 + Math.random() * 6,
          y: 0.1,
          rot: 0,
          vrot: dir * (9 + Math.random() * 6),
          alpha: 1.0,
        });
        this.obstacles.splice(i, 1);
      }
    }

    if (this.handball.z > VISIBLE_DISTANCE + 8) {
      this.handball.active = false;
    }
  }

  private completeGoal(): void {
    this.cutinTimer = 0;
    this.phase = 'goal';
    const arrivalTime = Math.max(0.01, Math.round((TIME_LIMIT - this.timeRemaining) * 100) / 100);
    if (this.bestTime === null || arrivalTime < this.bestTime) {
      this.bestTime = arrivalTime;
      this.isNewRecord = true;
      saveBestTime(arrivalTime);
    } else {
      this.isNewRecord = false;
    }
    this.syncUI();
    this.renderFrame();
  }

  private spawnDustBurst(z: number, count: number): void {
    const pt = projectPoint(z, this.player.visualLane);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: pt.x + (Math.random() - 0.5) * 28,
        y: pt.y - 4,
        vx: (Math.random() - 0.5) * 90,
        vy: -20 - Math.random() * 55,
        size: 4 + Math.random() * 4,
        color: '#FFF8EC',
        alpha: 0.85,
        life: 0.35,
        maxLife: 0.35,
      });
    }
  }

  private spawnHitStars(): void {
    const pt = projectPoint(0, this.player.visualLane);
    for (let i = 0; i < 12; i++) {
      const ang = (i * Math.PI * 2) / 12;
      this.particles.push({
        x: pt.x,
        y: pt.y - 68,
        vx: Math.cos(ang) * (80 + Math.random() * 70),
        vy: Math.sin(ang) * (80 + Math.random() * 70),
        size: 5 + Math.random() * 3,
        color: i % 2 === 0 ? PALETTE.goldLight : PALETTE.strawberry,
        alpha: 1,
        life: 0.48,
        maxLife: 0.48,
      });
    }
  }

  private renderFrame(): void {
    this.renderer.render({
      phase: this.phase,
      distance: this.distance,
      time: this.simTime,
      player: this.player,
      obstacles: this.obstacles,
      recoveryMarks: this.recoveryMarks,
      flyingObstacles: this.flyingObstacles,
      handball: this.handball,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
    });
  }

  private syncUI(): void {
    const d = this.dom;
    const isInRun =
      this.phase === 'countdown' ||
      this.phase === 'playing' ||
      this.phase === 'paused';
    const showCutin = this.phase === 'playing' && this.cutinTimer > 0;

    d.titleScreen.classList.toggle('hidden', this.phase !== 'title');
    d.howtoModal.classList.toggle('hidden', !this.howtoOpen);
    d.hud.classList.toggle('hidden', !isInRun);
    d.controls.classList.toggle('hidden', !isInRun);
    d.countdownOverlay.classList.toggle('hidden', this.phase !== 'countdown');
    d.cutinOverlay.classList.toggle('hidden', !showCutin);
    d.pauseModal.classList.toggle('hidden', this.phase !== 'paused');
    d.goalScreen.classList.toggle('hidden', this.phase !== 'goal');
    d.timeupScreen.classList.toggle('hidden', this.phase !== 'timeup');

    // Title best time
    if (this.bestTime !== null) {
      d.titleBestWrap.classList.remove('hidden');
      d.titleBestValue.textContent = `${this.bestTime.toFixed(2)}秒`;
    } else {
      d.titleBestWrap.classList.add('hidden');
    }

    // Countdown number (3, 2, 1)
    if (this.phase === 'countdown') {
      const num = Math.max(1, Math.min(3, Math.ceil(this.countdownTimer / COUNTDOWN_STEP_SECONDS)));
      d.countdownNumber.textContent = String(num);
    }

    // Non-blocking sky-strip eye cut-in (quick slide-in from right, crisp hold, quick exit left)
    if (showCutin) {
      const progress = Math.max(0, Math.min(1, (CUTIN_DURATION - this.cutinTimer) / CUTIN_DURATION));
      let txPct = 0;
      let opacity = 1;
      if (progress < 0.18) {
        const u = progress / 0.18;
        const ease = 1 - Math.pow(1 - u, 3);
        txPct = (1 - ease) * 105;
        opacity = 0.25 + 0.75 * ease;
      } else if (progress <= 0.8) {
        const u = (progress - 0.18) / 0.62;
        txPct = -u * 3.5;
        opacity = 1;
      } else {
        const u = (progress - 0.8) / 0.2;
        const ease = u * u * u;
        txPct = -3.5 - ease * 108;
        opacity = 1 - ease;
      }
      d.cutinBand.style.transform = `translate3d(${txPct.toFixed(2)}%, 0, 0)`;
      d.cutinBand.style.opacity = opacity.toFixed(3);
      const streakShift = -progress * 38;
      d.cutinStreaks.style.transform = `translate3d(${streakShift.toFixed(2)}%, 0, 0)`;
    } else {
      d.cutinBand.style.transform = '';
      d.cutinBand.style.opacity = '';
      d.cutinStreaks.style.transform = '';
    }

    // HUD values
    if (isInRun) {
      d.hudTime.textContent = `${this.timeRemaining.toFixed(2)}`;
      d.hudTime.classList.toggle('urgent', this.timeRemaining <= 10);
      const remDist = Math.max(0, Math.ceil(TOTAL_DISTANCE - this.distance));
      d.hudDist.textContent = `${remDist}`;

      const pct = Math.max(0, Math.min(100, (this.distance / TOTAL_DISTANCE) * 100));
      d.hudProgressFill.style.width = `${pct.toFixed(1)}%`;
      d.hudProgressRunner.style.left = `${pct.toFixed(1)}%`;

      // Status badge (boost / stun / invincible); hidden during 0.85s eye cut-in so no text covers Satomi's eyes
      if (showCutin) {
        d.hudStatusBadge.textContent = '';
        d.hudStatusBadge.className = 'status-badge hidden';
      } else if (this.player.boostTimer > 0) {
        const stg = this.activeBoostStage || 1;
        d.hudStatusBadge.textContent = `本気${stg}段・無敵加速！ ${this.player.boostTimer.toFixed(1)}秒`;
        d.hudStatusBadge.className = 'status-badge boost';
      } else if (this.player.stunTimer > 0) {
        d.hudStatusBadge.textContent = `転んじゃった… ${this.player.stunTimer.toFixed(1)}秒`;
        d.hudStatusBadge.className = 'status-badge stun';
      } else if (this.player.invincibleTimer > 0) {
        d.hudStatusBadge.textContent = '復帰無敵！';
        d.hudStatusBadge.className = 'status-badge inv';
      } else {
        d.hudStatusBadge.textContent = '';
        d.hudStatusBadge.className = 'status-badge hidden';
      }

      // 3-Stage Stock Special Gauge button state (each stage = 100%, 4 ticks x 25%)
      const isDashing = this.player.boostTimer > 0;
      const stockStages = this.getStockStages();
      const canActivateStock = stockStages >= 1;
      const canSpecial =
        this.phase === 'playing' && canActivateStock && !isDashing && this.player.stunTimer <= 0;

      d.btnSpecial.disabled = !canSpecial;
      d.btnSpecial.classList.toggle('ready', canActivateStock && !isDashing);
      d.btnSpecial.classList.toggle('stage-1', !isDashing && stockStages === 1);
      d.btnSpecial.classList.toggle('stage-2', !isDashing && stockStages === 2);
      d.btnSpecial.classList.toggle('stage-3', !isDashing && stockStages === 3);
      d.btnSpecial.classList.toggle('dashing', isDashing);
      d.btnSpecial.classList.toggle('charging', !canActivateStock && !isDashing);

      const roundedGauge = Math.round(this.specialGauge);
      if (isDashing) {
        const stg = this.activeBoostStage || 1;
        d.specialTitle.textContent = `本気${stg}段ダッシュ！`;
        d.specialDuration.textContent = `残り ${this.player.boostTimer.toFixed(1)}秒`;
        d.specialPct.textContent = `残 ${roundedGauge}%`;
      } else if (canActivateStock) {
        const dur = formatBoostSeconds(getBoostDurationForStages(stockStages));
        d.specialTitle.textContent = '里美の本気！';
        d.specialDuration.textContent = `${stockStages}段 ${dur}`;
        d.specialPct.textContent = `${roundedGauge}%`;
      } else {
        const need = Math.max(0, SPECIAL_STAGE_UNIT - roundedGauge);
        d.specialTitle.textContent = '本気チャージ';
        d.specialDuration.textContent = `あと${need}%`;
        d.specialPct.textContent = `${roundedGauge}%`;
      }

      const stageEls = d.btnSpecial.querySelectorAll('.gauge-stage');
      stageEls.forEach((stageEl, stageIdx) => {
        const stageVal = Math.max(
          0,
          Math.min(SPECIAL_STAGE_UNIT, this.specialGauge - stageIdx * SPECIAL_STAGE_UNIT)
        );
        const stageTicks = Math.floor(stageVal / SPECIAL_GAIN_STEP);
        const stageFull = stageVal >= SPECIAL_STAGE_UNIT;
        stageEl.classList.toggle('stage-full', stageFull);
        const segs = stageEl.querySelectorAll('.gauge-seg');
        segs.forEach((seg, segIdx) => {
          seg.classList.toggle('filled', segIdx < stageTicks);
        });
      });
    }

    // Goal screen values
    if (this.phase === 'goal') {
      const arrival = Math.max(0.01, TIME_LIMIT - this.timeRemaining);
      d.goalTimeValue.textContent = `${arrival.toFixed(2)}秒`;
      d.goalBestValue.textContent =
        this.bestTime !== null ? `${this.bestTime.toFixed(2)}秒` : `${arrival.toFixed(2)}秒`;
      d.goalNewRecord.classList.toggle('hidden', !this.isNewRecord);
    }

    // Time up screen values
    if (this.phase === 'timeup') {
      const rem = Math.max(0.1, TOTAL_DISTANCE - this.distance);
      d.timeupRemainValue.textContent = `あと ${rem.toFixed(1)}m でした…`;
    }
  }

  private bindEvents(): void {
    const d = this.dom;

    // Title & modal buttons
    d.btnStart.addEventListener('click', () => this.startRun());
    d.btnHowto.addEventListener('click', () => {
      this.howtoOpen = true;
      this.syncUI();
    });
    d.btnHowtoClose.addEventListener('click', () => {
      this.howtoOpen = false;
      this.syncUI();
    });
    d.howtoModal.addEventListener('click', (e) => {
      if (e.target === d.howtoModal) {
        this.howtoOpen = false;
        this.syncUI();
      }
    });

    // Pause controls
    d.btnPause.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.phase === 'playing') this.pause();
      else if (this.phase === 'paused') this.resume();
    });
    d.btnResume.addEventListener('click', () => this.resume());
    d.btnPauseRetry.addEventListener('click', () => this.startRun());
    d.btnPauseTitle.addEventListener('click', () => this.goToTitle());

    // Result buttons
    d.btnGoalRetry.addEventListener('click', () => this.startRun());
    d.btnGoalTitle.addEventListener('click', () => this.goToTitle());
    d.btnTimeupRetry.addEventListener('click', () => this.startRun());
    d.btnTimeupTitle.addEventListener('click', () => this.goToTitle());

    // On-screen action buttons (pointerdown prevents click/canvas double-fire!)
    const bindActionBtn = (btn: HTMLButtonElement, fn: () => void) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      });
      // Prevent accidental keyboard Space triggering focused button after click
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.blur();
      });
    };

    bindActionBtn(d.btnLeft, () => this.moveLane(-1));
    bindActionBtn(d.btnRight, () => this.moveLane(1));
    bindActionBtn(d.btnJump, () => this.jump());
    bindActionBtn(d.btnSpecial, () => this.triggerSpecial());

    // Canvas swipe & tap gestures (single active pointer, zero conflict with buttons)
    d.canvas.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'playing' || this.player.stunTimer > 0) return;
      if (this.activePointerId !== null) return;
      e.preventDefault();
      this.activePointerId = e.pointerId;
      this.pointerStartX = e.clientX;
      this.pointerStartY = e.clientY;
      this.pointerStartTime = performance.now();
      this.pointerGestureConsumed = false;
    });

    d.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId || this.pointerGestureConsumed) return;
      const dx = e.clientX - this.pointerStartX;
      const dy = e.clientY - this.pointerStartY;
      const threshold = 26;

      if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.15) {
        this.pointerGestureConsumed = true;
        this.moveLane(dx < 0 ? -1 : 1);
      } else if (dy <= -threshold && Math.abs(dy) > Math.abs(dx) * 1.15) {
        this.pointerGestureConsumed = true;
        this.jump();
      }
    });

    const finishPointer = (e: PointerEvent, allowTap: boolean) => {
      if (e.pointerId !== this.activePointerId) return;
      const dx = e.clientX - this.pointerStartX;
      const dy = e.clientY - this.pointerStartY;
      const elapsed = performance.now() - this.pointerStartTime;
      const wasConsumed = this.pointerGestureConsumed;

      this.activePointerId = null;
      this.pointerGestureConsumed = false;

      if (allowTap && !wasConsumed && Math.hypot(dx, dy) < 22 && elapsed < 280) {
        this.jump();
      }
    };

    d.canvas.addEventListener('pointerup', (e) => finishPointer(e, true));
    d.canvas.addEventListener('pointercancel', (e) => finishPointer(e, false));

    // Keyboard controls (PC)
    window.addEventListener('keydown', (e) => {
      if (this.howtoOpen) {
        if (e.code === 'Escape') {
          this.howtoOpen = false;
          this.syncUI();
        }
        return;
      }

      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'ArrowUp' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.phase === 'playing') this.pause();
        else if (this.phase === 'paused') this.resume();
        return;
      }

      if (this.phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          this.startRun();
        }
        return;
      }

      if (this.phase !== 'playing') return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        this.moveLane(-1);
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        this.moveLane(1);
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        this.jump();
      } else if (e.code === 'KeyB') {
        this.triggerSpecial();
      }
    });

    // Auto-pause on tab hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.phase === 'playing') {
        this.pause();
      }
    });
  }
}
