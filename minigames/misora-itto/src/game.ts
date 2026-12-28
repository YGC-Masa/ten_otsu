import {
  DEFAULT_CHARACTER,
  getCharacterById,
  pickRandomOpponents,
  type CharacterSpec,
} from './characters';
import { DojoRenderer, LOGICAL_HEIGHT, LOGICAL_WIDTH } from './dojoRenderer';
import { loadBestTimeMs, saveBestTimeMs } from './storage';
import {
  evaluateRank,
  formatSeconds,
  type ActiveFeintVisual,
  type FeintEvent,
  type FeintType,
  type GameMode,
  type GamePublicState,
  type MatchPhase,
  type RoundOutcomeType,
  type RoundResult,
  type ScreenState,
  type SlashEffectState,
} from './types';
import { GameUI } from './ui';

const WIN_THRESHOLD_MS = 300;
const TIMEOUT_MS = 2000;
const READY_BRIEF_MS = 420;
const REAL_LUNGE_MS = 160;
const SINGLE_RESOLVE_MS = 1250;
const MULTI_ROUND_RESOLVE_AUTO_MS = 1750;
const MULTI_ROUND_MIN_ADVANCE_MS = 480;

export class SetsunaGame {
  private canvas: HTMLCanvasElement;
  private renderer: DojoRenderer;
  private ui: GameUI;

  private screen: ScreenState = 'title';
  private mode: GameMode = 'single';
  private phase: MatchPhase = 'ready';

  private matchOpponents: CharacterSpec[] = [DEFAULT_CHARACTER];
  private singleOpponentId: string = DEFAULT_CHARACTER.id;
  private customOpponentId: string = DEFAULT_CHARACTER.id;
  private currentOpponent: CharacterSpec = DEFAULT_CHARACTER;

  private roundIndex = 0;
  private results: RoundResult[] = [];
  private bestTimeMs: number | null = null;
  private achievedNewBestInMatch = false;

  private timeSec = 0;
  private phaseElapsedMs = 0;
  private waitTargetMs = 2400;
  private realLungeStarted = false;
  private footworkSeed = 0;

  // Exact timestamp captured inside requestAnimationFrame when the red "！" is first rendered
  private signalVisible = false;
  private signalShownAtPerfMs: number | null = null;
  private signalElapsedMs = 0;

  // Feint scheduling & active visual
  private scheduledFeints: FeintEvent[] = [];
  private feintVisual: ActiveFeintVisual | null = null;

  // Slash / Stamp feedback state
  private slash: SlashEffectState = {
    active: false,
    elapsedMs: 0,
    durationMs: SINGLE_RESOLVE_MS,
    isSuccess: false,
    stampChar: '勝',
    stampSubText: '',
    reactionText: '',
    isNewBest: false,
  };

  // Input safety guards
  private roundResolved = false;
  private spaceHeld = false;
  private ignoreSpaceUntilRelease = false;
  private inputGuardUntilPerfMs = 0;
  private isCoarsePointer = false;

  // Loop state
  private rafId: number | null = null;
  private lastRafPerfMs: number | null = null;
  private paused = false;
  private disposed = false;

  private lastReactionMs: number | null = null;
  private lastOutcome: RoundOutcomeType | null = null;

  constructor(canvas: HTMLCanvasElement, atlasImg: HTMLImageElement) {
    this.canvas = canvas;
    this.renderer = new DojoRenderer(canvas);
    this.renderer.setAtlasImage(atlasImg);

    this.isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;

    this.ui = new GameUI(atlasImg, {
      onSelectSingleOpponent: (characterId: string) => {
        this.singleOpponentId = characterId;
        this.startMatch('single', characterId);
      },
      onStartFive: () => this.startMatch('five'),
      onStartGauntlet3: () => this.startMatch('gauntlet3'),
      onSelectCustomOpponent: (characterId: string) => {
        this.customOpponentId = characterId;
        this.startMatch('custom', characterId);
      },
      onAbort: () => this.returnToTitle(),
      onRetry: () => {
        if (this.mode === 'single') {
          this.startMatch('single', this.singleOpponentId);
        } else if (this.mode === 'custom') {
          this.startMatch('custom', this.customOpponentId);
        } else {
          this.startMatch(this.mode);
        }
      },
      onChangeSingleOpponent: () => {
        this.returnToTitle();
        this.ui.openRoster('single');
      },
      onReturnTitle: () => this.returnToTitle(),
    });

    this.bindInputs();
    this.registerWindowHandle();
    this.ui.showTitle(this.bestTimeMs);

    // Load saved personal best asynchronously (never blocks boot)
    void loadBestTimeMs().then((loaded) => {
      if (this.disposed) return;
      if (loaded !== null && (this.bestTimeMs === null || loaded < this.bestTimeMs)) {
        this.bestTimeMs = loaded;
        if (this.screen === 'title') {
          this.ui.updateTitleBest(this.bestTimeMs);
        }
      }
      this.syncPublicState();
    });

    this.startLoop();
  }

  private bindInputs(): void {
    // Strike input uses pointerdown ONLY (prevents misfire from start button release & double fire)
    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.pointerType === 'touch') {
        this.isCoarsePointer = true;
      }
      e.preventDefault();
      this.handleStrikeInput(performance.now());
    });

    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      e.preventDefault();

      // Ignore key repeat completely
      if (e.repeat) return;

      // Ignore if already held down
      if (this.spaceHeld) return;
      this.spaceHeld = true;

      if (this.ignoreSpaceUntilRelease) return;

      if (this.ui.isHowToOpen()) {
        this.ui.closeHowTo();
        return;
      }
      if (this.ui.isRosterOpen()) {
        return;
      }

      if (this.screen === 'playing') {
        this.handleStrikeInput(performance.now());
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' || e.key === ' ') {
        this.spaceHeld = false;
        this.ignoreSpaceUntilRelease = false;
      }
    });

    window.addEventListener('blur', () => {
      this.spaceHeld = false;
      this.ignoreSpaceUntilRelease = false;
    });

    window.addEventListener('resize', () => {
      this.renderer.resize();
    });
  }

  public startMatch(mode: GameMode, opponentId?: string): void {
    this.mode = mode;
    this.screen = 'playing';
    this.roundIndex = 0;
    this.results = [];
    this.achievedNewBestInMatch = false;
    this.lastReactionMs = null;
    this.lastOutcome = null;
    this.inputGuardUntilPerfMs = performance.now() + 320;

    if (mode === 'single') {
      const chosen = getCharacterById(opponentId ?? this.singleOpponentId);
      this.singleOpponentId = chosen.id;
      this.matchOpponents = [chosen];
    } else if (mode === 'five') {
      this.matchOpponents = Array.from({ length: 5 }, () => DEFAULT_CHARACTER);
    } else if (mode === 'gauntlet3') {
      this.matchOpponents = pickRandomOpponents(3);
    } else {
      const chosen = getCharacterById(opponentId ?? this.customOpponentId);
      this.customOpponentId = chosen.id;
      this.matchOpponents = [chosen];
    }

    if (this.spaceHeld) {
      this.ignoreSpaceUntilRelease = true;
    }

    this.beginRound(0);
  }

  private getTotalRounds(): number {
    return this.matchOpponents.length;
  }

  private hasNextRoundAfterCurrent(): boolean {
    if (this.mode === 'single' || this.mode === 'custom') {
      return false;
    }
    if (this.mode === 'gauntlet3') {
      const last = this.results[this.results.length - 1];
      if (last && !last.won) return false; // Gauntlet ends immediately on defeat
      return this.roundIndex + 1 < this.matchOpponents.length;
    }
    // five-round practice always plays all 5 rounds
    return this.roundIndex + 1 < this.matchOpponents.length;
  }

  private beginRound(index: number): void {
    this.roundIndex = index;
    this.currentOpponent = this.matchOpponents[index] ?? DEFAULT_CHARACTER;
    this.phase = 'ready';
    this.phaseElapsedMs = 0;
    this.realLungeStarted = false;
    this.footworkSeed = Math.random() * Math.PI * 2;
    this.signalVisible = false;
    this.signalShownAtPerfMs = null;
    this.signalElapsedMs = 0;
    this.roundResolved = false;
    this.feintVisual = null;
    this.slash.active = false;
    this.renderer.clearPetals();

    const plan = this.buildRoundTimingPlan(this.currentOpponent);
    this.waitTargetMs = plan.waitTargetMs;
    this.scheduledFeints = plan.feints;

    this.ui.showMatchHud(
      this.mode,
      this.roundIndex,
      this.getTotalRounds(),
      this.currentOpponent,
      this.results,
    );
    this.syncPublicState();
  }

  private buildRoundTimingPlan(opponent: CharacterSpec): {
    waitTargetMs: number;
    feints: FeintEvent[];
  } {
    // Special case: 美空 occasionally executes a 0.53s 速攻 (no feints)
    if (
      opponent.occasionalFastMs &&
      opponent.occasionalFastChance &&
      Math.random() < opponent.occasionalFastChance
    ) {
      return {
        waitTargetMs: opponent.occasionalFastMs,
        feints: [],
      };
    }

    const waitMs =
      opponent.waitMinMs + Math.random() * Math.max(0, opponent.waitMaxMs - opponent.waitMinMs);

    const feintCount =
      opponent.feintCounts[Math.floor(Math.random() * opponent.feintCounts.length)] ?? 0;

    if (feintCount <= 0) {
      return { waitTargetMs: waitMs, feints: [] };
    }

    const minStartMs = 200;
    const hardEndMs = waitMs - REAL_LUNGE_MS - 240;
    const windowEndMs = opponent.lureEarly
      ? Math.min(waitMs * 0.5, hardEndMs)
      : hardEndMs;

    if (windowEndMs <= minStartMs + 140) {
      return { waitTargetMs: waitMs, feints: [] };
    }

    const span = windowEndMs - minStartMs;
    const slotLen = span / feintCount;
    const feintDuration = Math.min(340, Math.max(210, slotLen * 0.68));
    const events: FeintEvent[] = [];

    let prevType: FeintType | null = null;
    for (let i = 0; i < feintCount; i++) {
      const slotStart = minStartMs + i * slotLen;
      const jitterRoom = Math.max(12, slotLen - feintDuration - 24);
      const triggerOffsetMs = slotStart + Math.random() * jitterRoom;

      const roll = Math.random();
      let type: FeintType;
      if (roll < 0.52) {
        type = 'step_lunge';
      } else if (roll < 0.78) {
        type = 'eye_cutin';
      } else {
        type = 'white_petals';
      }
      if (prevType === 'eye_cutin' && type === 'eye_cutin') {
        type = 'step_lunge';
      }
      prevType = type;

      events.push({
        type,
        triggerOffsetMs,
        durationMs: feintDuration,
        triggered: false,
      });
    }

    return { waitTargetMs: waitMs, feints: events };
  }

  public returnToTitle(): void {
    this.screen = 'title';
    this.phase = 'ready';
    this.currentOpponent = DEFAULT_CHARACTER;
    this.signalVisible = false;
    this.signalShownAtPerfMs = null;
    this.feintVisual = null;
    this.slash.active = false;
    this.renderer.clearPetals();
    this.ui.showTitle(this.bestTimeMs);
    this.syncPublicState();
  }

  private handleStrikeInput(inputPerfMs: number): void {
    if (this.screen !== 'playing' || this.paused) return;

    // Allow snappy tap-to-advance between rounds in multi-round modes
    if (this.phase === 'resolved') {
      if (
        this.hasNextRoundAfterCurrent() &&
        this.slash.elapsedMs >= MULTI_ROUND_MIN_ADVANCE_MS
      ) {
        this.beginRound(this.roundIndex + 1);
      }
      return;
    }

    // Ignore double firing in the same round
    if (this.roundResolved) return;

    // Brief stance-in phase: ignore carry-over tap from opponent selection or start buttons
    if (this.phase === 'ready') {
      if (this.phaseElapsedMs < 250 || inputPerfMs < this.inputGuardUntilPerfMs) return;
      this.resolveRound('early', null);
      return;
    }

    if (this.phase === 'waiting') {
      // Pressed before the real red "！" at the lunge peak (including during any feint) -> instant loss
      this.resolveRound('early', null);
      return;
    }

    if (this.phase === 'signal') {
      // Measure real reaction time from the exact rAF timestamp when "！" was rendered
      const reactionMs =
        this.signalShownAtPerfMs !== null
          ? Math.max(1, inputPerfMs - this.signalShownAtPerfMs)
          : Math.max(1, this.signalElapsedMs);

      const outcome: RoundOutcomeType = reactionMs <= WIN_THRESHOLD_MS ? 'win' : 'slow';
      this.resolveRound(outcome, reactionMs);
    }
  }

  private resolveRound(outcome: RoundOutcomeType, reactionMs: number | null): void {
    if (this.roundResolved) return;
    this.roundResolved = true;
    this.phase = 'resolved';
    this.phaseElapsedMs = 0;
    this.signalVisible = false;
    this.feintVisual = null;

    const won = outcome === 'win';
    const rank = reactionMs !== null ? evaluateRank(reactionMs) : null;

    let isNewBest = false;
    if (reactionMs !== null && Number.isFinite(reactionMs) && reactionMs > 0) {
      if (this.bestTimeMs === null || reactionMs < this.bestTimeMs) {
        this.bestTimeMs = Math.round(reactionMs);
        isNewBest = true;
        this.achievedNewBestInMatch = true;
        void saveBestTimeMs(this.bestTimeMs);
      }
    }

    const roundResult: RoundResult = {
      roundIndex: this.roundIndex,
      opponentId: this.currentOpponent.id,
      opponentName: this.currentOpponent.name,
      outcome,
      won,
      reactionMs: reactionMs !== null ? Math.round(reactionMs) : null,
      rank,
    };
    this.results.push(roundResult);
    this.lastReactionMs = roundResult.reactionMs;
    this.lastOutcome = outcome;

    let stampChar = '勝';
    let stampSubText = '';
    let reactionText = '';

    if (outcome === 'win' && reactionMs !== null) {
      stampChar = '勝';
      reactionText = formatSeconds(reactionMs);
      stampSubText = `見切り成功・${rank}`;
    } else if (outcome === 'slow' && reactionMs !== null) {
      stampChar = '遅';
      reactionText = formatSeconds(reactionMs);
      stampSubText = `見切り遅れ・${rank}`;
    } else if (outcome === 'early') {
      stampChar = '早';
      reactionText = 'お手付き';
      stampSubText = '早押し即負け';
    } else {
      stampChar = '負';
      reactionText = '時間切れ';
      stampSubText = '2.000秒経過';
    }

    const isMulti = this.mode === 'five' || this.mode === 'gauntlet3';
    this.slash = {
      active: true,
      elapsedMs: 0,
      durationMs: isMulti ? MULTI_ROUND_RESOLVE_AUTO_MS : SINGLE_RESOLVE_MS,
      isSuccess: won,
      stampChar,
      stampSubText,
      reactionText,
      isNewBest,
    };

    if (outcome === 'win' || outcome === 'slow') {
      this.renderer.spawnSlashPetals(won);
    }

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(won ? 18 : 30);
      }
    } catch {
      // Ignore if unsupported
    }

    this.ui.showMatchHud(
      this.mode,
      this.roundIndex,
      this.getTotalRounds(),
      this.currentOpponent,
      this.results,
    );
    this.syncPublicState();
  }

  private finishMatchToResult(): void {
    this.screen = 'gameover';
    this.slash.active = false;
    this.signalVisible = false;
    this.feintVisual = null;
    this.ui.showResult(
      this.mode,
      this.currentOpponent,
      this.results,
      this.bestTimeMs,
      this.achievedNewBestInMatch,
    );
    this.syncPublicState();
  }

  private stepSimulation(dtMs: number, framePerfMs: number): void {
    const dtSec = dtMs / 1000;
    this.timeSec += dtSec;
    this.renderer.updateParticles(dtSec);

    if (this.screen !== 'playing') {
      return;
    }

    this.phaseElapsedMs += dtMs;

    if (this.feintVisual) {
      this.feintVisual.elapsedMs += dtMs;
      if (this.feintVisual.elapsedMs >= this.feintVisual.durationMs) {
        this.feintVisual = null;
      }
    }

    if (this.phase === 'ready') {
      if (this.phaseElapsedMs >= READY_BRIEF_MS) {
        this.phase = 'waiting';
        this.phaseElapsedMs = 0;
      }
    } else if (this.phase === 'waiting') {
      // Trigger scheduled feints
      for (const f of this.scheduledFeints) {
        if (!f.triggered && this.phaseElapsedMs >= f.triggerOffsetMs) {
          f.triggered = true;
          this.feintVisual = {
            type: f.type,
            elapsedMs: 0,
            durationMs: f.durationMs,
          };
          this.renderer.spawnFootDust('feint');
          if (f.type === 'white_petals') {
            this.renderer.spawnFeintPetals();
          }
        }
      }

      // Begin decisive forward lunge during the final REAL_LUNGE_MS before signal peak
      const lungeStartMs = Math.max(0, this.waitTargetMs - REAL_LUNGE_MS);
      if (!this.realLungeStarted && this.phaseElapsedMs >= lungeStartMs) {
        this.realLungeStarted = true;
        this.feintVisual = null;
        this.renderer.spawnFootDust('lunge');
      }

      // At the peak of the real lunge -> flash the red "！" and record exact rAF performance.now()
      if (this.phaseElapsedMs >= this.waitTargetMs) {
        this.phase = 'signal';
        this.phaseElapsedMs = 0;
        this.signalVisible = true;
        this.signalElapsedMs = 0;
        this.signalShownAtPerfMs = framePerfMs;
      }
    } else if (this.phase === 'signal') {
      this.signalElapsedMs =
        this.signalShownAtPerfMs !== null
          ? Math.max(0, framePerfMs - this.signalShownAtPerfMs)
          : this.signalElapsedMs + dtMs;

      if (this.signalElapsedMs >= TIMEOUT_MS) {
        this.resolveRound('timeout', null);
      }
    } else if (this.phase === 'resolved') {
      this.slash.elapsedMs += dtMs;
      if (this.slash.elapsedMs >= this.slash.durationMs) {
        if (this.hasNextRoundAfterCurrent()) {
          this.beginRound(this.roundIndex + 1);
        } else {
          this.finishMatchToResult();
        }
      }
    }
  }

  private computeMotionSignals(): {
    footworkOffset: number;
    feintLunge: number;
    realLunge: number;
  } {
    if (this.screen !== 'playing' || this.phase !== 'waiting') {
      return {
        footworkOffset: 0,
        feintLunge: 0,
        realLunge: this.phase === 'signal' ? 1 : 0,
      };
    }

    // Subtle organic forward/backward footwork (前後の足運び)
    const t = this.phaseElapsedMs / 1000;
    const footworkOffset =
      Math.sin(t * 2.55 + this.footworkSeed) * 0.72 +
      Math.sin(t * 5.2 + this.footworkSeed * 1.7) * 0.28;

    // Quick step-in and pull-back curve during an active feint
    let feintLunge = 0;
    if (this.feintVisual) {
      const p = Math.min(1, this.feintVisual.elapsedMs / Math.max(1, this.feintVisual.durationMs));
      if (p < 0.38) {
        const u = p / 0.38;
        feintLunge = 1 - Math.pow(1 - u, 2);
      } else {
        const u = (p - 0.38) / 0.62;
        feintLunge = Math.pow(1 - u, 1.8);
      }
    }

    // Decisive forward lunge during the final REAL_LUNGE_MS, peaking at 1.0 right as red "！" appears
    let realLunge = 0;
    const lungeStartMs = Math.max(0, this.waitTargetMs - REAL_LUNGE_MS);
    if (this.phaseElapsedMs >= lungeStartMs) {
      const denom = Math.max(1, this.waitTargetMs - lungeStartMs);
      const u = Math.min(1, (this.phaseElapsedMs - lungeStartMs) / denom);
      // Accelerating ease-out-quad lunge into the peak
      realLunge = 1 - Math.pow(1 - u, 2.2);
    }

    return { footworkOffset, feintLunge, realLunge };
  }

  private renderFrame(): void {
    const motion = this.computeMotionSignals();
    const isMulti = this.mode === 'five' || this.mode === 'gauntlet3';

    this.renderer.render({
      screen: this.screen,
      phase: this.phase,
      opponent: this.currentOpponent,
      timeSec: this.timeSec,
      phaseElapsedMs: this.phaseElapsedMs,
      footworkOffset: motion.footworkOffset,
      feintLunge: motion.feintLunge,
      realLunge: motion.realLunge,
      signalVisible: this.signalVisible,
      signalElapsedMs: this.signalElapsedMs,
      feintVisual: this.feintVisual,
      slash: this.slash,
      isCoarsePointer: this.isCoarsePointer,
      canAdvanceMultiRound:
        this.phase === 'resolved' && this.slash.elapsedMs >= MULTI_ROUND_MIN_ADVANCE_MS,
      isMultiRound: isMulti,
      hasNextRound: this.hasNextRoundAfterCurrent(),
    });
  }

  private startLoop(): void {
    const tick = (now: number) => {
      if (this.disposed) return;
      if (this.lastRafPerfMs === null) {
        this.lastRafPerfMs = now;
      }
      const rawDt = now - this.lastRafPerfMs;
      this.lastRafPerfMs = now;
      const dtMs = Math.min(Math.max(rawDt, 0), 100);

      if (!this.paused) {
        const framePerfMs = performance.now();
        this.stepSimulation(dtMs, framePerfMs);
        this.syncPublicState();
      }

      this.renderFrame();
      this.rafId = window.requestAnimationFrame(tick);
    };

    this.rafId = window.requestAnimationFrame(tick);
  }

  private buildPublicState(): GamePublicState {
    const wins = this.results.filter((r) => r.won).length;
    const totalRounds = this.getTotalRounds();
    return {
      screen: this.screen,
      score: wins,
      lives:
        this.mode === 'five'
          ? Math.max(0, totalRounds - this.results.length)
          : this.screen === 'gameover'
            ? 0
            : 1,
      mode: this.mode,
      phase: this.phase,
      round: this.roundIndex + 1,
      totalRounds,
      wins,
      opponentId: this.currentOpponent.id,
      opponentName: this.currentOpponent.name,
      bestTimeMs: this.bestTimeMs,
      lastReactionMs: this.lastReactionMs,
      lastOutcome: this.lastOutcome,
      feintActive: this.feintVisual ? this.feintVisual.type : null,
      player: { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT * 0.5 },
    };
  }

  private syncPublicState(): void {
    if (window.game) {
      window.game.state = this.buildPublicState();
    }
  }

  private registerWindowHandle(): void {
    window.game = {
      state: this.buildPublicState(),
      sim: (seconds: number) => {
        const totalMs = Math.max(0, seconds * 1000);
        const step = 16.6667;
        let remaining = totalMs;
        let virtualNow = performance.now();
        while (remaining > 0) {
          const dt = Math.min(step, remaining);
          virtualNow += dt;
          this.stepSimulation(dt, virtualNow);
          remaining -= dt;
        }
        this.syncPublicState();
        this.renderFrame();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
        this.lastRafPerfMs = null;
      },
    };
  }
}
