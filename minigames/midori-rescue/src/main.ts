import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { VaultAudio } from './audio';
import { evaluateBlockerForPuzzle } from './blocker';
import {
  type EndlessSuspendSave,
  ENDLESS_SAVE_VERSION,
  hydratePuzzleStateFromSave,
  loadEndlessSuspendSave,
  writeEndlessSuspendSave,
} from './endlessSave';
import { generatePuzzle, resolveQuestionDifficulty } from './generator';
import { resolveSeedInput } from './prng';
import { VaultRenderer } from './renderer';
import {
  createInitialState,
  getHintPin,
  getLinkedPinIds,
  simulatePinPull,
  solveFromState,
} from './solver';
import type {
  Difficulty,
  GameMode,
  PuzzleDef,
  PuzzleState,
  SaveRecords,
  ScreenState,
  Substance,
} from './types';

const DEFAULT_RECORDS: SaveRecords = {
  best60: 0,
  bestEndless: 0,
  bestRelaxed: 0,
};

const MIDORI_SUCCESS = 'キミ、なかなかやるじゃないか';
const MIDORI_FAIL = 'おや、もう一度考えてみようか';

class MidoriVaultGame {
  private canvas: HTMLCanvasElement;
  private renderer: VaultRenderer;
  private audio: VaultAudio;

  // DOM elements
  private titleOverlay: HTMLElement;
  private hudOverlay: HTMLElement;
  private countdownOverlay: HTMLElement;
  private resultOverlay: HTMLElement;
  private failOverlay: HTMLElement;
  private failDialogueEl: HTMLElement;
  private confirmModal: HTMLElement;
  private confirmModalSummary: HTMLElement;
  private saveToastEl: HTMLElement;
  private seedInput: HTMLInputElement;
  private diffRow: HTMLElement;
  private endlessResumePanel: HTMLElement;
  private resumeQnumEl: HTMLElement;
  private resumeScoreEl: HTMLElement;
  private resumeSeedEl: HTMLElement;
  private best60El: HTMLElement;
  private bestEndlessEl: HTMLElement;

  private hudModeLabel: HTMLElement;
  private hudQnum: HTMLElement;
  private hudScore: HTMLElement;
  private hudTimerPill: HTMLElement;
  private hudTimer: HTMLElement;
  private hudSeed: HTMLElement;
  private midoriDialogue: HTMLElement;
  private ruleBannerEl: HTMLElement;
  private btnMute: HTMLButtonElement;
  private btnReset: HTMLButtonElement;
  private btnFinish: HTMLButtonElement;
  private btnSaveTitle: HTMLButtonElement;

  private countdownNum: HTMLElement;
  private resultTitle: HTMLElement;
  private resultDialogue: HTMLElement;
  private resultScore: HTMLElement;
  private resultBest: HTMLElement;
  private resultSeed: HTMLElement;

  // Game state
  private screen: ScreenState = 'title';
  private mode: GameMode = 'challenge60';
  private difficulty: Difficulty = 'easy';
  private activeSeed = '00000000';
  private score = 0;
  private questionNumber = 1;
  private timeRemaining = 60;
  private puzzleTime = 0;
  private countdownLeft = 3;
  private lastCountdownInt = 3;
  private paused = false;
  private modalPaused = false;
  private records: SaveRecords = { ...DEFAULT_RECORDS };
  private endlessSave: EndlessSuspendSave | null = null;
  private endlessSaveHydrated = false;
  private endlessSaveSeq = 0;
  private saveInProgress = false;
  private dialogueText = 'さて、どのシャッターから開ける？';
  private dialogueMood: 'normal' | 'success' | 'fail' = 'normal';
  private saveToastTimerId: number | null = null;

  private puzzle: PuzzleDef | null = null;
  private puzzleState: PuzzleState | null = null;
  private transitionTimer = 0;
  private pendingAction: 'next_puzzle' | 'reset_puzzle' | 'blocker_fail' | null = null;
  private pendingBlockerImpact: { x: number; y: number } | null = null;
  private lastFrameMs = 0;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new VaultRenderer(this.canvas);
    this.audio = new VaultAudio();

    this.titleOverlay = document.getElementById('title-overlay')!;
    this.hudOverlay = document.getElementById('hud-overlay')!;
    this.countdownOverlay = document.getElementById('countdown-overlay')!;
    this.resultOverlay = document.getElementById('result-overlay')!;
    this.failOverlay = document.getElementById('fail-overlay')!;
    this.failDialogueEl = document.getElementById('fail-dialogue')!;
    this.confirmModal = document.getElementById('confirm-modal')!;
    this.confirmModalSummary = document.getElementById('confirm-modal-summary')!;
    this.saveToastEl = document.getElementById('save-toast')!;
    this.seedInput = document.getElementById('seed-input') as HTMLInputElement;
    this.diffRow = document.getElementById('diff-row')!;
    this.endlessResumePanel = document.getElementById('endless-resume-panel')!;
    this.resumeQnumEl = document.getElementById('resume-qnum')!;
    this.resumeScoreEl = document.getElementById('resume-score')!;
    this.resumeSeedEl = document.getElementById('resume-seed')!;
    this.best60El = document.getElementById('best-60')!;
    this.bestEndlessEl = document.getElementById('best-endless')!;

    this.hudModeLabel = document.getElementById('hud-mode-label')!;
    this.hudQnum = document.getElementById('hud-qnum')!;
    this.hudScore = document.getElementById('hud-score')!;
    this.hudTimerPill = document.getElementById('hud-timer-pill')!;
    this.hudTimer = document.getElementById('hud-timer')!;
    this.hudSeed = document.getElementById('hud-seed')!;
    this.midoriDialogue = document.getElementById('midori-dialogue')!;
    this.ruleBannerEl = document.getElementById('rule-banner')!;
    this.btnMute = document.getElementById('btn-mute') as HTMLButtonElement;
    this.btnReset = document.getElementById('btn-reset') as HTMLButtonElement;
    this.btnFinish = document.getElementById('btn-finish') as HTMLButtonElement;
    this.btnSaveTitle = document.getElementById('btn-save-title') as HTMLButtonElement;

    this.countdownNum = document.getElementById('countdown-num')!;
    this.resultTitle = document.getElementById('result-title')!;
    this.resultDialogue = document.getElementById('result-dialogue')!;
    this.resultScore = document.getElementById('result-score')!;
    this.resultBest = document.getElementById('result-best')!;
    this.resultSeed = document.getElementById('result-seed')!;

    this.bindUI();
    this.bindCanvasInput();
    this.exposeWindowGame();
    this.renderEndlessResumeUI();
    void this.hydrateRecords();
    void this.hydrateEndlessSave();

    // Render title PC desk background behind the title screen
    this.puzzle = generatePuzzle('04829173', 'relaxed', 'normal', 1);
    this.puzzleState = createInitialState(this.puzzle);
    this.renderer.resetForPuzzle(this.puzzle);
    this.renderer.setTitleMode(true);
    this.syncWindowState();

    window.addEventListener('resize', () => this.renderer.resize());
    this.lastFrameMs = performance.now();
    requestAnimationFrame((now) => this.loop(now));
  }

  private async hydrateRecords(): Promise<void> {
    try {
      const saved = await loadState<Partial<SaveRecords>>('midori_vault_records', DEFAULT_RECORDS);
      this.records = {
        best60: Number.isFinite(saved?.best60) ? Number(saved.best60) : 0,
        bestEndless: Number.isFinite(saved?.bestEndless) ? Number(saved.bestEndless) : 0,
        bestRelaxed: Number.isFinite(saved?.bestRelaxed) ? Number(saved.bestRelaxed) : 0,
      };
      this.updateBestDisplay();
    } catch {
      // Fallback to defaults
    }
  }

  private updateBestDisplay(): void {
    this.best60El.textContent = String(this.records.best60);
    this.bestEndlessEl.textContent = String(this.records.bestEndless);
  }

  private renderEndlessResumeUI(): void {
    const showResume = this.mode === 'endless' && this.endlessSave !== null;
    this.endlessResumePanel.classList.toggle('hidden', !showResume);
    if (this.endlessSave) {
      this.resumeQnumEl.textContent = String(this.endlessSave.questionNumber);
      this.resumeScoreEl.textContent = String(this.endlessSave.score);
      this.resumeSeedEl.textContent = this.endlessSave.seed;
    }
  }

  private async hydrateEndlessSave(): Promise<EndlessSuspendSave | null> {
    const seq = ++this.endlessSaveSeq;
    try {
      const loaded = await loadEndlessSuspendSave();
      if (seq !== this.endlessSaveSeq) {
        // A newer save or read superseded this one; never overwrite newer state
        return this.endlessSave;
      }
      this.endlessSave = loaded;
      this.endlessSaveHydrated = true;
      this.renderEndlessResumeUI();
      this.syncWindowState();
      return this.endlessSave;
    } catch {
      if (seq === this.endlessSaveSeq) {
        this.endlessSaveHydrated = true;
      }
      return this.endlessSave;
    }
  }

  private bindUI(): void {
    // Mode buttons
    const modeBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-btn'));
    modeBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        const m = btn.dataset.mode as GameMode;
        this.mode = m;
        modeBtns.forEach((b) => b.classList.toggle('active', b === btn));
        this.diffRow.classList.toggle('hidden', this.mode !== 'relaxed');
        this.renderEndlessResumeUI();
        if (this.mode === 'endless' && this.endlessSave === null) {
          void this.hydrateEndlessSave();
        }
      });
    });

    // Difficulty buttons
    const diffBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.diff-btn'));
    diffBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.difficulty = btn.dataset.diff as Difficulty;
        diffBtns.forEach((b) => b.classList.toggle('active', b === btn));
      });
    });

    // Clear seed button
    document.getElementById('btn-clear-seed')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.seedInput.value = '';
      this.seedInput.focus();
    });

    // Start button (does NOT delete existing Endless suspend save)
    document.getElementById('btn-start')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      const seed = resolveSeedInput(this.seedInput.value);
      this.startRun(this.mode, seed, this.difficulty);
    });

    // Resume Endless button
    document.getElementById('btn-resume-endless')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      void this.resumeEndlessRun();
    });

    // Mute button
    this.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
    });

    // Hint button
    document.getElementById('btn-hint')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.triggerHint();
    });

    // Reset current puzzle button
    this.btnReset.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.resetCurrentPuzzle();
    });

    // Finish button (for relaxed / endless)
    this.btnFinish.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.finishRun();
    });

    // Save & Return to Title button (Endless only)
    this.btnSaveTitle.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      void this.requestEndlessSaveAndReturn();
    });

    // Overwrite confirmation modal buttons
    document.getElementById('btn-confirm-overwrite')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      void this.performEndlessSaveAndReturn();
    });

    document.getElementById('btn-confirm-cancel')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.closeConfirmModal();
    });

    // Dismiss save toast on tap
    this.saveToastEl.addEventListener('click', () => {
      this.hideSaveToast();
    });

    // Back to title button
    document.getElementById('btn-title')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.showTitle();
    });

    // Result: Retry same SEED
    document.getElementById('btn-retry-seed')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.startRun(this.mode, this.activeSeed, this.difficulty);
    });

    // Result: Back to title
    document.getElementById('btn-result-title')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.showTitle();
    });

    // Fail Big-Cut: Retry (same seed/mode/difficulty; same question in relaxed)
    document.getElementById('btn-fail-retry')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.retryAfterFail();
    });

    // Fail Big-Cut: Back to title
    document.getElementById('btn-fail-title')!.addEventListener('click', () => {
      void this.audio.initAndUnlock();
      this.audio.playUiClick();
      this.showTitle();
    });

    // Keyboard shortcuts (desktop convenience)
    window.addEventListener('keydown', (e) => {
      if (this.modalPaused) {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.closeConfirmModal();
        }
        return;
      }
      if (this.screen === 'title') {
        if (e.key === 'Enter' || (e.key === ' ' && document.activeElement !== this.seedInput)) {
          e.preventDefault();
          void this.audio.initAndUnlock();
          this.audio.playUiClick();
          const seed = resolveSeedInput(this.seedInput.value);
          this.startRun(this.mode, seed, this.difficulty);
        }
        return;
      }
      if (document.activeElement === this.seedInput) return;
      if (this.screen === 'playing') {
        if (e.key === 'r' || e.key === 'R') {
          this.resetCurrentPuzzle();
        } else if (e.key === 'h' || e.key === 'H') {
          this.triggerHint();
        } else if (!this.pendingAction) {
          let digitChar: string | null = null;
          if (e.key >= '0' && e.key <= '9') {
            digitChar = e.key;
          } else if (e.code.startsWith('Digit') && e.code.length === 6) {
            digitChar = e.code[5];
          } else if (e.code.startsWith('Numpad') && e.code.length === 7) {
            digitChar = e.code[6];
          }
          if (digitChar !== null && digitChar >= '0' && digitChar <= '9') {
            const num = digitChar === '0' ? 10 : Number(digitChar);
            const pinId = this.renderer.getPinIdByNumber(num);
            if (pinId && this.puzzleState && !this.puzzleState.pulledPins.has(pinId)) {
              e.preventDefault();
              void this.audio.initAndUnlock();
              this.pullPin(pinId);
            }
          }
        }
      }
    });
  }

  private bindCanvasInput(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.pendingAction || this.modalPaused) return;
      void this.audio.initAndUnlock();
      const pinId = this.renderer.hitTestPin(e.clientX, e.clientY, this.puzzleState);
      if (pinId) {
        this.pullPin(pinId);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.screen !== 'playing' || this.modalPaused) {
        this.renderer.setHoveredPin(null);
        this.canvas.style.cursor = 'default';
        return;
      }
      const pinId = this.renderer.hitTestPin(e.clientX, e.clientY, this.puzzleState);
      this.renderer.setHoveredPin(pinId);
      this.canvas.style.cursor = pinId ? 'pointer' : 'default';
    });
  }

  private setDialogue(text: string, mood: 'normal' | 'success' | 'fail' = 'normal'): void {
    this.dialogueText = text;
    this.dialogueMood = mood;
    this.midoriDialogue.textContent = text;
    this.midoriDialogue.classList.remove('state-success', 'state-fail');
    if (mood === 'success') this.midoriDialogue.classList.add('state-success');
    if (mood === 'fail') this.midoriDialogue.classList.add('state-fail');
  }

  private showSaveToast(message: string): void {
    this.saveToastEl.textContent = message;
    this.saveToastEl.classList.remove('hidden');
    if (this.saveToastTimerId !== null) {
      window.clearTimeout(this.saveToastTimerId);
    }
    this.saveToastTimerId = window.setTimeout(() => {
      this.hideSaveToast();
    }, 4500);
  }

  private hideSaveToast(): void {
    if (this.saveToastTimerId !== null) {
      window.clearTimeout(this.saveToastTimerId);
      this.saveToastTimerId = null;
    }
    this.saveToastEl.classList.add('hidden');
  }

  private openConfirmModal(existing: EndlessSuspendSave): void {
    this.modalPaused = true;
    this.confirmModalSummary.textContent =
      `保存中: 第${existing.questionNumber}問 ／ 救出 ${existing.score}件 ／ SEED: ${existing.seed}`;
    this.confirmModal.classList.remove('hidden');
  }

  private closeConfirmModal(): void {
    this.modalPaused = false;
    this.confirmModal.classList.add('hidden');
  }

  private async requestEndlessSaveAndReturn(): Promise<void> {
    if (this.saveInProgress) return;
    if (this.mode !== 'endless' || this.screen !== 'playing' || !this.puzzle || !this.puzzleState) {
      return;
    }
    if (this.puzzleState.status === 'lost') return;

    if (!this.endlessSaveHydrated) {
      await this.hydrateEndlessSave();
      const latestState = this.puzzleState as PuzzleState | null;
      if (this.mode !== 'endless' || this.screen !== 'playing' || !this.puzzle || !latestState) {
        return;
      }
      if (latestState.status === 'lost') return;
    }

    const existing = this.endlessSave;
    if (existing !== null) {
      this.openConfirmModal(existing);
      return;
    }
    await this.performEndlessSaveAndReturn();
  }

  private async performEndlessSaveAndReturn(): Promise<boolean> {
    if (this.saveInProgress) return false;
    if (this.mode !== 'endless' || this.screen !== 'playing' || !this.puzzle || !this.puzzleState) {
      this.closeConfirmModal();
      return false;
    }
    if (this.puzzleState.status === 'lost') {
      this.closeConfirmModal();
      return false;
    }

    this.saveInProgress = true;
    try {
      const effectiveDiff = resolveQuestionDifficulty('endless', this.difficulty, this.questionNumber);
      const clonedContents: Record<string, typeof this.puzzleState.contents[string]> = {};
      for (const [k, v] of Object.entries(this.puzzleState.contents)) {
        clonedContents[k] = [...v];
      }

      const savePayload: EndlessSuspendSave = {
        version: ENDLESS_SAVE_VERSION,
        mode: 'endless',
        savedAt: Date.now(),
        seed: this.activeSeed,
        questionNumber: this.questionNumber,
        difficulty: effectiveDiff,
        score: this.score,
        puzzleTime: this.puzzleTime,
        puzzleId: this.puzzle.id,
        puzzleState: {
          pulledPins: Array.from(this.puzzleState.pulledPins),
          contents: clonedContents,
          keyUnlocked: this.puzzleState.keyUnlocked,
          status: this.puzzleState.status,
          gemsCollected: this.puzzleState.gemsCollected,
          totalGems: this.puzzleState.totalGems,
        },
        visualState: this.renderer.exportBoardVisualState(),
        pendingAction: this.pendingAction,
        transitionTimer: this.transitionTimer,
        pendingBlockerImpact: this.pendingBlockerImpact ? { ...this.pendingBlockerImpact } : null,
        dialogueText: this.dialogueText,
        dialogueMood: this.dialogueMood,
        resetPulse: this.btnReset.classList.contains('primary-pulse'),
      };

      const result = await writeEndlessSuspendSave(savePayload);
      this.closeConfirmModal();

      if (result.ok) {
        this.endlessSaveSeq++;
        this.endlessSave = savePayload;
        this.endlessSaveHydrated = true;
        this.hideSaveToast();
        this.showTitle();
        return true;
      }

      // Save failed: notify clearly in Japanese and keep playing!
      this.audio.playFail();
      this.showSaveToast(
        '中断セーブの保存に失敗しました。ブラウザの保存設定や空き容量を確認してください。このままプレイを続けられます。',
      );
      this.setDialogue(
        '中断セーブの保存に失敗したよ。ブラウザの保存設定や空き容量を確認してね。このままプレイを続けられるよ。',
        'fail',
      );
      this.syncWindowState();
      return false;
    } finally {
      this.saveInProgress = false;
    }
  }

  private async resumeEndlessRun(): Promise<boolean> {
    const save = this.endlessSave ?? (await this.hydrateEndlessSave());
    if (!save) {
      this.renderEndlessResumeUI();
      this.showSaveToast('有効な中断セーブが見つかりませんでした。');
      return false;
    }

    const effectiveDiff = resolveQuestionDifficulty('endless', save.difficulty, save.questionNumber);
    const puzzle = generatePuzzle(save.seed, 'endless', effectiveDiff, save.questionNumber);
    const hydrated = hydratePuzzleStateFromSave(puzzle, save);
    if (!hydrated) {
      this.showSaveToast('中断セーブの復元に失敗しました。');
      return false;
    }

    this.mode = 'endless';
    this.difficulty = effectiveDiff;
    this.activeSeed = save.seed;
    this.score = save.score;
    this.questionNumber = save.questionNumber;
    this.timeRemaining = 60;
    this.puzzleTime = save.puzzleTime;
    this.puzzle = puzzle;
    this.puzzleState = hydrated;
    this.pendingAction = save.pendingAction;
    this.transitionTimer = save.transitionTimer;
    this.pendingBlockerImpact = save.pendingBlockerImpact ? { ...save.pendingBlockerImpact } : null;

    this.closeConfirmModal();
    this.hideSaveToast();
    this.titleOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.failOverlay.classList.add('hidden');
    this.countdownOverlay.classList.add('hidden');
    this.hudOverlay.classList.remove('hidden');

    this.renderer.setTitleMode(false);
    this.renderer.setHasSuspendBar(true);
    this.renderer.resetForPuzzle(puzzle);
    this.renderer.restoreBoardVisualState(puzzle, hydrated, save.visualState);
    this.applyRuleBannerForPuzzle(puzzle);

    this.hudSeed.textContent = `SEED: ${this.activeSeed}`;
    this.hudTimerPill.classList.add('hidden');
    this.btnFinish.classList.remove('hidden');
    this.btnSaveTitle.classList.remove('hidden');
    this.hudModeLabel.textContent = 'エンドレス';

    this.btnReset.classList.toggle('primary-pulse', save.resetPulse);
    this.setDialogue(
      save.dialogueText || 'おかえり。続きからデータ救出を再開しよう。',
      save.dialogueMood,
    );

    this.screen = 'playing';
    this.syncHud();
    this.syncWindowState();
    return true;
  }

  startRun(mode: GameMode, seed: string, difficulty: Difficulty): void {
    this.mode = mode;
    this.difficulty = mode === 'endless' ? resolveQuestionDifficulty('endless', difficulty, 1) : difficulty;
    this.activeSeed = seed;
    this.score = 0;
    this.questionNumber = 1;
    this.timeRemaining = 60;
    this.pendingAction = null;
    this.pendingBlockerImpact = null;
    this.transitionTimer = 0;

    this.closeConfirmModal();
    this.hideSaveToast();
    this.titleOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.failOverlay.classList.add('hidden');
    this.hudOverlay.classList.remove('hidden');
    this.renderer.setTitleMode(false);
    this.renderer.setHasSuspendBar(this.mode === 'endless');

    this.hudSeed.textContent = `SEED: ${this.activeSeed}`;
    this.hudTimerPill.classList.toggle('hidden', this.mode !== 'challenge60');
    this.btnFinish.classList.toggle('hidden', this.mode === 'challenge60');
    this.btnSaveTitle.classList.toggle('hidden', this.mode !== 'endless');

    const diffLabel =
      this.difficulty === 'easy' ? '初級' : this.difficulty === 'normal' ? '中級' : '上級';
    this.hudModeLabel.textContent =
      this.mode === 'challenge60'
        ? '60秒'
        : this.mode === 'relaxed'
          ? `じっくり(${diffLabel})`
          : 'エンドレス';

    this.loadQuestion(1);

    if (this.mode === 'challenge60') {
      this.screen = 'countdown';
      this.countdownLeft = 3.0;
      this.lastCountdownInt = 3;
      this.countdownNum.textContent = '3';
      this.countdownOverlay.classList.remove('hidden');
      this.audio.playCountdown(false);
    } else {
      this.screen = 'playing';
      this.countdownOverlay.classList.add('hidden');
    }

    this.syncHud();
    this.syncWindowState();
  }

  private hasActualLinkedShutters(puzzle: PuzzleDef): boolean {
    const counts = new Map<string, number>();
    for (const p of puzzle.pins) {
      if (!p.linkGroup) continue;
      const n = (counts.get(p.linkGroup) ?? 0) + 1;
      if (n >= 2) return true;
      counts.set(p.linkGroup, n);
    }
    return false;
  }

  private applyRuleBannerForPuzzle(puzzle: PuzzleDef): {
    hasLinked: boolean;
    hasKey: boolean;
    hasBlocker: boolean;
  } {
    const hasLinked = this.hasActualLinkedShutters(puzzle);
    const hasKey = puzzle.chambers.some((c) => c.role === 'keyhole');
    const hasBlocker = Boolean(puzzle.blockers && puzzle.blockers.length > 0);
    let bannerText = puzzle.ruleBanner ?? '';
    if (hasLinked && !bannerText.includes('同じ色・文字の扉は連動')) {
      bannerText = hasKey
        ? '同じ色・文字の扉は連動 ／ 🔑 キーで認証解除'
        : '同じ色・文字の扉は連動';
    }
    if (hasBlocker) {
      if (hasLinked && hasKey) {
        bannerText = '色・文字は連動 ／ 🔑認証 ／ ブロックの隙に通す';
      } else if (hasLinked) {
        bannerText = '同じ色・文字の扉は連動 ／ ブロックの隙に通す';
      } else if (hasKey) {
        bannerText = '🔑キーで認証解除 ／ ブロックの隙に通す';
      } else {
        bannerText = '移動ブロックが端に寄った隙にデータを通そう';
      }
    }
    puzzle.ruleBanner = bannerText || undefined;

    this.ruleBannerEl.textContent = bannerText;
    this.ruleBannerEl.classList.toggle('hidden', bannerText.length === 0);
    this.ruleBannerEl.classList.toggle('linked-rule', hasLinked);
    this.renderer.setHasRuleBanner(bannerText.length > 0);
    return { hasLinked, hasKey, hasBlocker };
  }

  private loadQuestion(qNum: number): void {
    this.questionNumber = qNum;
    if (this.mode === 'endless') {
      this.difficulty = resolveQuestionDifficulty('endless', this.difficulty, qNum);
    }
    this.puzzleTime = 0;
    this.puzzle = generatePuzzle(this.activeSeed, this.mode, this.difficulty, qNum);
    this.puzzleState = createInitialState(this.puzzle);
    this.renderer.resetForPuzzle(this.puzzle);

    const { hasLinked, hasKey, hasBlocker } = this.applyRuleBannerForPuzzle(this.puzzle);

    this.btnReset.classList.remove('primary-pulse');
    this.pendingAction = null;
    this.pendingBlockerImpact = null;
    this.transitionTimer = 0;

    if (qNum === 1 && hasBlocker) {
      this.setDialogue('上級は大型回路だよ。往復するお邪魔ブロックの隙を見極めてシャッターを開いてごらん。', 'normal');
    } else if (qNum === 1) {
      this.setDialogue('さて、どのシャッターから開ける？', 'normal');
    } else if (hasBlocker && hasLinked) {
      this.setDialogue('連動シャッターとお邪魔ブロックの組み合わせだね。手順とタイミングの両方を組み立てよう。', 'normal');
    } else if (hasBlocker && hasKey) {
      this.setDialogue('認証キーとお邪魔ブロックがある大型回路だね。まずは落ち着いてルートを整理しよう。', 'normal');
    } else if (hasBlocker) {
      this.setDialogue(this.puzzle.gimmickHint, 'normal');
    } else if (hasKey && hasLinked) {
      this.setDialogue('アクセスキーと連動シャッターの組み合わせだね。回路の手順を組み立ててごらん。', 'normal');
    } else if (hasKey) {
      this.setDialogue('ロックされた転送回路があるね。まずはアクセスキーを認証ポートへ導こう。', 'normal');
    } else if (hasLinked) {
      this.setDialogue('連動するシャッターがあるようだね。同じ色・文字の扉をよく見て。', 'normal');
    } else {
      this.setDialogue(this.puzzle.gimmickHint, 'normal');
    }
    this.syncHud();
  }

  private resetCurrentPuzzle(): void {
    if (!this.puzzle || this.screen !== 'playing') return;
    this.puzzleTime = 0;
    this.puzzleState = createInitialState(this.puzzle);
    this.renderer.resetForPuzzle(this.puzzle);
    this.btnReset.classList.remove('primary-pulse');
    this.pendingAction = null;
    this.pendingBlockerImpact = null;
    this.transitionTimer = 0;
    this.setDialogue('回路を初期状態に戻したよ。落ち着いてルートを見直してみよう。', 'normal');
    this.syncWindowState();
  }

  private triggerHint(): void {
    if (!this.puzzle || !this.puzzleState || this.screen !== 'playing') return;
    if (this.puzzleState.status !== 'active') return;

    const nextPin = getHintPin(this.puzzle, this.puzzleState);
    if (nextPin) {
      this.renderer.setHintPin(nextPin);
      this.audio.playHint();
      const blockers = this.puzzle.blockers ?? [];
      if (blockers.length > 0) {
        const pinObj = this.puzzle.pins.find((p) => p.id === nextPin);
        const guardsBlocker = Boolean(
          pinObj && blockers.some((b) => pinObj.chuteIds.includes(b.chuteId)),
        );
        if (guardsBlocker) {
          this.setDialogue(
            'ふむ……光っているシャッターだよ。お邪魔ブロックが端へ寄って緑の通過枠が開いた瞬間に開いてごらん。',
            'normal',
          );
        } else {
          this.setDialogue(
            'ふむ……まずは光っているシャッターだよ。データを通す時はお邪魔ブロックが端へ寄る隙を狙おう。',
            'normal',
          );
        }
      } else {
        this.setDialogue('ふむ……まずは光っているシャッターを開いてみるといいよ。', 'normal');
      }
    } else {
      this.renderer.setHintPin(null);
      this.audio.playFail();
      this.btnReset.classList.add('primary-pulse');
      this.setDialogue('おや、このままでは救出できないようだね。「やり直す」を押してみよう。', 'fail');
    }
  }

  private formatFailDialogue(reason: PuzzleState['failReason']): string {
    switch (reason) {
      case 'lava_gem':
        return `${MIDORI_FAIL}。赤熱チップでデータが破損したよ。`;
      case 'lava_chest':
        return `${MIDORI_FAIL}。赤熱チップが保存先SSDに流れ込んだね。`;
      case 'bomb_gem':
        return `${MIDORI_FAIL}。赤いバグにデータが破壊されたよ。`;
      case 'bomb_chest':
        return `${MIDORI_FAIL}。赤いバグが保存先SSDに侵入したね。`;
      case 'gem_drain':
        return `${MIDORI_FAIL}。データが隔離ゴミ箱へ落ちてしまったよ。`;
      case 'key_lost':
        return `${MIDORI_FAIL}。アクセスキーを失ってしまったね。`;
      case 'blocker_hit':
        return `${MIDORI_FAIL}。お邪魔ブロックにデータが接触したよ。`;
      default:
        return MIDORI_FAIL;
    }
  }

  pullPin(pinId: string): boolean {
    if (this.screen !== 'playing' || !this.puzzle || !this.puzzleState) return false;
    if (this.puzzleState.status !== 'active' || this.pendingAction) return false;

    const pinObj = this.puzzle.pins.find((p) => p.id === pinId);
    if (!pinObj || this.puzzleState.pulledPins.has(pinId)) return false;

    const { nextState, events } = simulatePinPull(this.puzzle, this.puzzleState, pinId);

    // Check real-time moving blocker contact ONLY when a flowing data file or key crosses a blocker chute
    const blockers = this.puzzle.blockers ?? [];
    if (blockers.length > 0) {
      const arrivalDelayByChamberSub = new Map<string, number>();
      let hitInfo: {
        chuteId: string;
        tPos: number;
        substance: 'gem' | 'key';
        hitDelay: number;
        impactX: number;
        impactY: number;
        eventIndex: number;
      } | null = null;

      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        if (ev.type !== 'move' || !ev.from || !ev.to || !ev.substance) continue;
        const dur = ev.substance === 'water' || ev.substance === 'lava' ? 0.34 : 0.40;
        const fromKey = `${ev.from}|${ev.substance}`;
        const delay = arrivalDelayByChamberSub.get(fromKey) ?? 0;

        if ((ev.substance === 'gem' || ev.substance === 'key') && ev.chuteId) {
          const blk = blockers.find((b) => b.chuteId === ev.chuteId);
          if (blk) {
            const hitDelay = delay + blk.tPos * dur;
            const snap = evaluateBlockerForPuzzle(this.puzzle, blk, this.puzzleTime + hitDelay);
            if (snap && snap.isBlocking) {
              hitInfo = {
                chuteId: blk.chuteId,
                tPos: blk.tPos,
                substance: ev.substance,
                hitDelay,
                impactX: snap.crossX,
                impactY: snap.crossY,
                eventIndex: i,
              };
              break;
            }
          }
        }
        arrivalDelayByChamberSub.set(`${ev.to}|${ev.substance}`, delay + dur * 0.85);
      }

      if (hitInfo) {
        // Shutter opens, data flows down the chute, and visibly collides with the moving block!
        const linkedIds = getLinkedPinIds(this.puzzle, pinId);
        for (const id of linkedIds) {
          this.puzzleState.pulledPins.add(id);
        }
        const hitEv = events[hitInfo.eventIndex];
        if (hitEv.from && this.puzzleState.contents[hitEv.from]) {
          const idx = this.puzzleState.contents[hitEv.from].indexOf(hitInfo.substance);
          if (idx >= 0) this.puzzleState.contents[hitEv.from].splice(idx, 1);
        }

        const eventsUpToHit = events.slice(0, hitInfo.eventIndex + 1);
        this.renderer.setHintPin(null);
        this.renderer.triggerEvents(this.puzzle, eventsUpToHit, {
          chuteId: hitInfo.chuteId,
          maxT: hitInfo.tPos,
          substance: hitInfo.substance,
        });
        this.audio.playPinPull(Boolean(pinObj.linkGroup));
        if (typeof navigator !== 'undefined' && navigator.vibrate) {
          navigator.vibrate(12);
        }

        this.pendingAction = 'blocker_fail';
        this.pendingBlockerImpact = { x: hitInfo.impactX, y: hitInfo.impactY };
        this.transitionTimer = Math.max(0.14, hitInfo.hitDelay);
        this.syncHud();
        this.syncWindowState();
        return true;
      }
    }

    this.puzzleState = nextState;
    this.renderer.setHintPin(null);
    this.renderer.triggerEvents(this.puzzle, events);

    // Trigger fitting SFX
    this.audio.playPinPull(Boolean(pinObj.linkGroup));
    if (events.some((e) => e.type === 'move' && e.substance === 'water')) {
      this.audio.playWaterFlow();
    }
    if (events.some((e) => e.type === 'cool_steam')) {
      this.audio.playSteamCool();
    }
    if (events.some((e) => e.type === 'key_unlock')) {
      this.audio.playKeyUnlock();
    }
    if (events.some((e) => e.type === 'explode')) {
      this.audio.playBombExplode();
    }
    if (events.some((e) => e.type === 'gem_collect')) {
      this.audio.playGemCollect();
    }

    // Light haptic pulse on mobile
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate(12);
    }

    if (nextState.status === 'won') {
      this.score += 1;
      this.audio.playClear();
      this.setDialogue(MIDORI_SUCCESS, 'success');
      this.pendingAction = 'next_puzzle';
      this.transitionTimer = 0.85;
      void this.persistBestIfNeeded();
    } else if (nextState.status === 'lost') {
      this.audio.playFail();
      this.setDialogue(this.formatFailDialogue(nextState.failReason), 'fail');
      this.showFailCut(nextState.failReason);
      return true;
    } else {
      // Check if player entered a dead-end (詰み)
      const sol = solveFromState(this.puzzle, nextState);
      if (sol === null) {
        this.btnReset.classList.add('primary-pulse');
        this.setDialogue('おや、データ救出が手詰まりになったね。「やり直す」で再挑戦できるよ。', 'fail');
      }
    }

    this.syncHud();
    this.syncWindowState();
    return true;
  }

  private showFailCut(reason?: PuzzleState['failReason']): void {
    this.screen = 'gameover';
    this.pendingAction = null;
    this.pendingBlockerImpact = null;
    this.transitionTimer = 0;
    if (reason === 'blocker_hit') {
      this.failDialogueEl.innerHTML =
        '惜しかったね、キミ。<br>お邪魔ブロックに接触してしまったよ。タイミングを見てやり直そうか？';
    } else {
      this.failDialogueEl.innerHTML = '惜しかったね、キミ。<br>もう一度やってみるかい？';
    }
    this.countdownOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.failOverlay.classList.remove('hidden');
    this.syncHud();
    this.syncWindowState();
  }

  private retryAfterFail(): void {
    this.failOverlay.classList.add('hidden');
    if (this.mode === 'relaxed') {
      // じっくりモードの場合は同じ問題からやり直す（同一シード・同じモードと難易度）
      this.screen = 'playing';
      this.pendingAction = null;
      this.transitionTimer = 0;
      this.loadQuestion(this.questionNumber);
      this.syncWindowState();
    } else {
      // 60秒チャレンジ / エンドレスは同一シード・同じモードと難易度で再挑戦
      this.startRun(this.mode, this.activeSeed, this.difficulty);
    }
  }

  private async persistBestIfNeeded(): Promise<void> {
    let changed = false;
    if (this.mode === 'challenge60' && this.score > this.records.best60) {
      this.records.best60 = this.score;
      changed = true;
    } else if (this.mode === 'endless' && this.score > this.records.bestEndless) {
      this.records.bestEndless = this.score;
      changed = true;
    } else if (this.mode === 'relaxed' && this.score > this.records.bestRelaxed) {
      this.records.bestRelaxed = this.score;
      changed = true;
    }
    if (changed) {
      this.updateBestDisplay();
      try {
        await saveState('midori_vault_records', this.records);
      } catch {
        // ignore storage errors
      }
    }
  }

  private finishRun(): void {
    this.screen = 'gameover';
    this.pendingAction = null;
    this.countdownOverlay.classList.add('hidden');
    this.failOverlay.classList.add('hidden');
    this.resultOverlay.classList.remove('hidden');

    void this.persistBestIfNeeded();

    const best =
      this.mode === 'challenge60'
        ? this.records.best60
        : this.mode === 'endless'
          ? this.records.bestEndless
          : this.records.bestRelaxed;

    this.resultTitle.textContent =
      this.mode === 'challenge60'
        ? '60秒データ救出 完了！'
        : this.mode === 'endless'
          ? 'エンドレス救出 結果'
          : 'じっくり救出 結果';

    this.resultScore.textContent = `${this.score}件`;
    this.resultBest.textContent = `${best}件`;
    this.resultSeed.textContent = this.activeSeed;

    if (this.score >= 5) {
      this.resultDialogue.textContent = `${MIDORI_SUCCESS}。見事なデータ救出だったよ。`;
    } else if (this.score >= 1) {
      this.resultDialogue.textContent = `${MIDORI_SUCCESS}。同じSEEDでさらに救出数を伸ばしてみるかい？`;
    } else {
      this.resultDialogue.textContent = `${MIDORI_FAIL}。回路の順番を見直せば次はきっと救出できるよ。`;
    }

    this.syncWindowState();
  }

  private showTitle(): void {
    this.screen = 'title';
    this.pendingAction = null;
    this.closeConfirmModal();
    this.hideSaveToast();
    this.countdownOverlay.classList.add('hidden');
    this.resultOverlay.classList.add('hidden');
    this.failOverlay.classList.add('hidden');
    this.hudOverlay.classList.add('hidden');
    this.titleOverlay.classList.remove('hidden');
    this.renderer.setTitleMode(true);
    this.renderer.setHasSuspendBar(false);
    document.querySelectorAll<HTMLButtonElement>('.mode-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.mode === this.mode);
    });
    this.diffRow.classList.toggle('hidden', this.mode !== 'relaxed');
    this.updateBestDisplay();
    this.renderEndlessResumeUI();
    if (!this.endlessSaveHydrated || this.endlessSave === null) {
      void this.hydrateEndlessSave();
    }
    this.syncWindowState();
  }

  private syncHud(): void {
    this.hudQnum.textContent = String(this.questionNumber);
    this.hudScore.textContent = String(this.score);
    this.hudTimer.textContent = Math.max(0, this.timeRemaining).toFixed(1);
    this.hudTimerPill.classList.toggle('timer-warn', this.timeRemaining <= 10);
  }

  private step(dt: number): void {
    if (this.paused || this.modalPaused) return;

    this.renderer.update(dt, this.puzzle, this.puzzleState);

    if (this.screen === 'countdown') {
      this.countdownLeft -= dt;
      const curInt = Math.ceil(this.countdownLeft);
      if (curInt !== this.lastCountdownInt && curInt >= 1) {
        this.lastCountdownInt = curInt;
        this.countdownNum.textContent = String(curInt);
        this.audio.playCountdown(false);
      }
      if (this.countdownLeft <= 0) {
        this.countdownOverlay.classList.add('hidden');
        this.screen = 'playing';
        this.audio.playCountdown(true);
        this.syncWindowState();
      }
      return;
    }

    if (this.screen === 'playing') {
      this.puzzleTime += dt;

      if (this.mode === 'challenge60') {
        this.timeRemaining -= dt;
        if (this.timeRemaining <= 0) {
          this.timeRemaining = 0;
          this.syncHud();
          this.finishRun();
          return;
        }
        this.syncHud();
      }

      if (this.pendingAction) {
        this.transitionTimer -= dt;
        if (this.transitionTimer <= 0) {
          const act = this.pendingAction;
          this.pendingAction = null;
          if (act === 'next_puzzle') {
            this.loadQuestion(this.questionNumber + 1);
          } else if (act === 'reset_puzzle') {
            this.resetCurrentPuzzle();
          } else if (act === 'blocker_fail') {
            if (this.pendingBlockerImpact) {
              this.renderer.triggerBlockerImpact(
                this.pendingBlockerImpact.x,
                this.pendingBlockerImpact.y,
              );
              this.pendingBlockerImpact = null;
            }
            if (this.puzzleState) {
              this.puzzleState.status = 'lost';
              this.puzzleState.failReason = 'blocker_hit';
            }
            this.audio.playBombExplode();
            this.audio.playFail();
            this.setDialogue(this.formatFailDialogue('blocker_hit'), 'fail');
            this.showFailCut('blocker_hit');
            return;
          }
          this.syncWindowState();
        }
      }
    }
  }

  private loop(nowMs: number): void {
    const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;

    this.step(dt);
    this.renderer.render(this.puzzle, this.puzzleState, this.puzzleTime);
    requestAnimationFrame((t) => this.loop(t));
  }

  private syncWindowState(): void {
    if (!window.game) return;
    const pulled = this.puzzleState ? Array.from(this.puzzleState.pulledPins) : [];
    const available = this.puzzle
      ? this.puzzle.pins
          .filter((p) => !this.puzzleState?.pulledPins.has(p.id))
          .map((p) => p.id)
      : [];

    const clonedContents: Record<string, Substance[]> = {};
    if (this.puzzleState) {
      for (const [k, v] of Object.entries(this.puzzleState.contents)) {
        clonedContents[k] = [...v];
      }
    }

    window.game.state = {
      screen: this.screen,
      mode: this.mode,
      difficulty: this.difficulty,
      seed: this.activeSeed,
      score: this.score,
      lives: 1,
      questionNumber: this.questionNumber,
      timeRemaining: Number(this.timeRemaining.toFixed(2)),
      puzzleTime: Number(this.puzzleTime.toFixed(3)),
      puzzleStatus: this.puzzleState?.status ?? 'active',
      pulledPins: pulled,
      availablePins: available,
      pinNumberMap: this.renderer.getPinNumberMap(),
      solution: this.puzzle ? [...this.puzzle.solution] : [],
      archetypeId: this.puzzle?.archetypeId ?? '',
      isomorphismSig: this.puzzle?.isomorphismSig ?? '',
      openingRole: this.puzzle?.openingRole ?? '',
      solutionPattern: this.puzzle?.solutionPattern ?? '',
      ruleBanner: this.puzzle?.ruleBanner ?? '',
      keyUnlocked: this.puzzleState?.keyUnlocked ?? false,
      isLargeMap: Boolean(this.puzzle?.isLargeMap),
      blockerCount: this.puzzle?.blockers?.length ?? 0,
      hasEndlessSave: this.endlessSave !== null,
      endlessSaveHydrated: this.endlessSaveHydrated,
      contents: clonedContents,
      travelingCount: this.renderer.getTravelingCount(),
      player: { x: 0, y: 0 },
    };
  }

  private exposeWindowGame(): void {
    window.game = {
      state: {
        screen: this.screen,
        mode: this.mode,
        difficulty: this.difficulty,
        seed: this.activeSeed,
        score: this.score,
        lives: 1,
        questionNumber: this.questionNumber,
        timeRemaining: this.timeRemaining,
        puzzleTime: 0,
        puzzleStatus: 'active',
        pulledPins: [],
        availablePins: [],
        pinNumberMap: {},
        solution: [],
        archetypeId: '',
        isomorphismSig: '',
        openingRole: '',
        solutionPattern: '',
        ruleBanner: '',
        keyUnlocked: false,
        isLargeMap: false,
        blockerCount: 0,
        player: { x: 0, y: 0 },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.ceil(seconds / 0.016));
        const dt = seconds / steps;
        for (let i = 0; i < steps; i++) {
          this.step(dt);
        }
        this.renderer.render(this.puzzle, this.puzzleState, this.puzzleTime);
        this.syncWindowState();
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      pullPin: (pinId: string) => this.pullPin(pinId),
      startMode: (mode: GameMode, seed?: string, difficulty?: Difficulty) => {
        const resolved = resolveSeedInput(seed ?? this.seedInput.value);
        this.startRun(mode, resolved, difficulty ?? this.difficulty);
      },
    };
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new MidoriVaultGame();
});
