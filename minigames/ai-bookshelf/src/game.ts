import { StudySfx } from './audio';
import { DIFFICULTIES, DIFFICULTY_MAP, getAiResultComment } from './difficulties';
import { formatTime, loadBestTimes, saveBestTime } from './storage';
import {
  BestTimesMap,
  BookDef,
  DifficultyConfig,
  DifficultyId,
  GameHandle,
  GameHandleState,
  GamePhase,
} from './types';

interface ActivePointer {
  kind: 'desk' | 'shelf';
  bookId: string;
  stackIndex: number | null;
  startX: number;
  startY: number;
  triggered: boolean;
  el: HTMLElement | null;
}

const INTRO_TIDY_MS = 950;
const INTRO_CRASH_MS = 900;
const COUNTDOWN_STEP_MS = 600;
const COUNTDOWN_TOTAL_MS = COUNTDOWN_STEP_MS * 3; // 1800ms -> GO! & unlock
const CHAOS_STACK_COUNT = 8;

const DIFFICULTY_CHIBI_CELL: Record<DifficultyId, string> = {
  beginner: 'ai-cell-1-0',
  intermediate: 'ai-cell-1-1',
  advanced: 'ai-cell-1-2',
  super: 'ai-cell-2-0',
  chaos: 'ai-cell-2-1',
};

export class BookshelfGame {
  private sfx: StudySfx;
  private bests: BestTimesMap = {
    beginner: null,
    intermediate: null,
    advanced: null,
    super: null,
    chaos: null,
  };

  private selectedDifficulty: DifficultyId = 'beginner';
  private phase: GamePhase = 'title';
  private phaseElapsedMs = 0;
  private elapsedMs = 0;
  private removeCount = 0;
  private paused = false;
  private lastFrameTime = 0;
  private rafId = 0;
  private lastCountdownShown: number | null = null;
  private goBannerRemainingMs = 0;

  // Board state
  private bookById = new Map<string, BookDef>();
  private homeSlotByBookId = new Map<string, number>();
  private deskSlots: (string | null)[] = [];
  private deskStacks: string[][] = [];
  private shelfIds: string[] = [];
  private activePointers = new Map<number, ActivePointer>();
  private lastSnapBookId: string | null = null;
  private lastRevealedStackIndex: number | null = null;
  private deskHiddenUntilCrashLands = false;

  // DOM refs
  private titleScreen: HTMLElement;
  private gameScreen: HTMLElement;
  private diffListEl: HTMLElement;
  private startBtn: HTMLButtonElement;
  private titleMuteBtn: HTMLButtonElement;
  private gameMuteBtn: HTMLButtonElement;
  private resetBtn: HTMLButtonElement;
  private backTitleBtn: HTMLButtonElement;

  private hudDiffEl: HTMLElement;
  private hudTimeEl: HTMLElement;
  private hudProgressEl: HTMLElement;
  private targetBannerEl: HTMLElement;
  private bookshelfCaseEl: HTMLElement;
  private tierEls: [HTMLElement, HTMLElement];
  private aiStripChibiEl: HTMLElement;
  private aiSpeechEl: HTMLElement;
  private chaosGuideEl: HTMLElement;
  private deskAreaEl: HTMLElement;
  private introTidyAiEl: HTMLElement;
  private flyLayerEl: HTMLElement;
  private centerCalloutEl: HTMLElement;

  private resultBackdropEl: HTMLElement;
  private resultKickerEl: HTMLElement;
  private resultAiPortraitEl: HTMLElement;
  private resultAiFrameEl: HTMLElement;
  private resultTimeEl: HTMLElement;
  private resultNewBadgeEl: HTMLElement;
  private resultRemovesEl: HTMLElement;
  private resultBestEl: HTMLElement;
  private resultAiCommentEl: HTMLElement;
  private retryBtn: HTMLButtonElement;
  private resultTitleBtn: HTMLButtonElement;

  private isCoarsePointer = false;

  constructor(sfx: StudySfx) {
    this.sfx = sfx;
    this.isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    this.titleScreen = this.mustEl('title-screen');
    this.gameScreen = this.mustEl('game-screen');
    this.diffListEl = this.mustEl('difficulty-list');
    this.startBtn = this.mustEl('start-btn') as HTMLButtonElement;
    this.titleMuteBtn = this.mustEl('title-mute-btn') as HTMLButtonElement;
    this.gameMuteBtn = this.mustEl('game-mute-btn') as HTMLButtonElement;
    this.resetBtn = this.mustEl('reset-btn') as HTMLButtonElement;
    this.backTitleBtn = this.mustEl('back-title-btn') as HTMLButtonElement;

    this.hudDiffEl = this.mustEl('hud-diff');
    this.hudTimeEl = this.mustEl('hud-time');
    this.hudProgressEl = this.mustEl('hud-progress');
    this.targetBannerEl = this.mustEl('target-banner');
    this.bookshelfCaseEl = this.mustEl('bookshelf-case');
    this.tierEls = [this.mustEl('shelf-tier-0'), this.mustEl('shelf-tier-1')];
    this.aiStripChibiEl = this.mustEl('ai-strip-chibi');
    this.aiSpeechEl = this.mustEl('ai-speech');
    this.chaosGuideEl = this.mustEl('chaos-guide');
    this.deskAreaEl = this.mustEl('desk-area');
    this.introTidyAiEl = this.mustEl('intro-tidy-ai');
    this.flyLayerEl = this.mustEl('fly-layer');
    this.centerCalloutEl = this.mustEl('center-callout');

    this.resultBackdropEl = this.mustEl('result-backdrop');
    this.resultKickerEl = this.mustEl('result-kicker');
    this.resultAiPortraitEl = this.mustEl('result-ai-portrait');
    this.resultAiFrameEl = this.mustEl('result-ai-frame');
    this.resultTimeEl = this.mustEl('result-time');
    this.resultNewBadgeEl = this.mustEl('result-new-badge');
    this.resultRemovesEl = this.mustEl('result-removes');
    this.resultBestEl = this.mustEl('result-best');
    this.resultAiCommentEl = this.mustEl('result-ai-comment');
    this.retryBtn = this.mustEl('retry-btn') as HTMLButtonElement;
    this.resultTitleBtn = this.mustEl('result-title-btn') as HTMLButtonElement;

    this.bindEvents();
    this.exposeWindowHandle();
  }

  private mustEl(id: string): HTMLElement {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el;
  }

  public async init(): Promise<void> {
    this.bests = await loadBestTimes();
    this.updateMuteButtons();
    this.renderDifficultyList();
    this.showTitleScreen();
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.onAnimationFrame);
  }

  private getConfig(): DifficultyConfig {
    return DIFFICULTY_MAP[this.selectedDifficulty];
  }

  private bindEvents(): void {
    // Unlock audio on first pointer or key interaction
    const unlockOnce = () => {
      this.sfx.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    this.startBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiTap();
      this.startRound(this.selectedDifficulty);
    });

    this.titleMuteBtn.addEventListener('click', () => {
      this.sfx.toggleMute();
      this.updateMuteButtons();
      this.sfx.playUiTap();
    });

    this.gameMuteBtn.addEventListener('click', () => {
      this.sfx.toggleMute();
      this.updateMuteButtons();
      this.sfx.playUiTap();
    });

    this.resetBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiTap();
      this.startRound(this.selectedDifficulty);
    });

    this.backTitleBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiTap();
      this.showTitleScreen();
    });

    this.retryBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiTap();
      this.startRound(this.selectedDifficulty);
    });

    this.resultTitleBtn.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiTap();
      this.showTitleScreen();
    });

    // Wide shelf tier pointerdown (snaps gaps to nearest book in that tier)
    this.tierEls.forEach((tierEl, tierIndex) => {
      tierEl.addEventListener('pointerdown', (e: PointerEvent) => {
        if (this.phase !== 'playing') return;
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        this.sfx.unlock();

        const config = this.getConfig();
        if (tierIndex === 1 && !config.useLowerTier) return;

        // Check if directly on a spine button first, else nearest book in this tier
        const directBtn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
          '.book-spine',
        );
        let bookId: string | null = directBtn?.dataset.bookId ?? null;
        let targetEl: HTMLElement | null = directBtn ?? null;

        if (!bookId) {
          const nearest = this.findNearestShelfSpine(tierIndex, e.clientX);
          if (nearest) {
            bookId = nearest.dataset.bookId ?? null;
            targetEl = nearest;
          }
        }

        if (!bookId) return;

        e.preventDefault();
        this.activePointers.set(e.pointerId, {
          kind: 'shelf',
          bookId,
          stackIndex: null,
          startX: e.clientX,
          startY: e.clientY,
          triggered: false,
          el: targetEl,
        });
      });
    });

    // Desk area pointerdown (delegated for fast multi-touch across slots or Chaos stacks)
    this.deskAreaEl.addEventListener('pointerdown', (e: PointerEvent) => {
      if (this.phase !== 'playing') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.sfx.unlock();

      const config = this.getConfig();
      if (config.stackedDesk) {
        const stackEl = (e.target as HTMLElement | null)?.closest<HTMLElement>('.desk-stack');
        if (!stackEl) return;
        const stackIndex = Number(stackEl.dataset.stackIndex);
        if (!Number.isInteger(stackIndex)) return;
        const stack = this.deskStacks[stackIndex];
        if (!stack || stack.length === 0) return;

        const topBookId = stack[stack.length - 1];
        const topBtn = stackEl.querySelector<HTMLButtonElement>('.desk-book.stack-top');

        e.preventDefault();
        this.activePointers.set(e.pointerId, {
          kind: 'desk',
          bookId: topBookId,
          stackIndex,
          startX: e.clientX,
          startY: e.clientY,
          triggered: false,
          el: topBtn,
        });
        return;
      }

      const bookBtn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>('.desk-book');
      if (!bookBtn) return;
      const bookId = bookBtn.dataset.bookId;
      if (!bookId) return;

      e.preventDefault();
      this.activePointers.set(e.pointerId, {
        kind: 'desk',
        bookId,
        stackIndex: null,
        startX: e.clientX,
        startY: e.clientY,
        triggered: false,
        el: bookBtn,
      });
    });

    // Global pointermove / pointerup / pointercancel for simultaneous two-thumb flicking
    window.addEventListener('pointermove', this.onPointerMove, { passive: false });
    window.addEventListener('pointerup', this.onPointerEnd);
    window.addEventListener('pointercancel', this.onPointerEnd);

    // Keyboard Enter / Space & Left/Right arrow support on labeled book buttons
    this.gameScreen.addEventListener('keydown', (e: KeyboardEvent) => {
      if (this.phase !== 'playing') return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const config = this.getConfig();

      if (
        config.stackedDesk &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight') &&
        target.classList.contains('desk-book')
      ) {
        const stackIndex = Number(target.dataset.stackIndex);
        if (Number.isInteger(stackIndex)) {
          e.preventDefault();
          this.sfx.unlock();
          this.cycleChaosStack(stackIndex, e.key === 'ArrowLeft' ? -1 : 1, true);
        }
        return;
      }

      if (e.key !== 'Enter' && e.key !== ' ') return;

      if (target.classList.contains('desk-book')) {
        const bookId = target.dataset.bookId;
        if (bookId) {
          e.preventDefault();
          this.sfx.unlock();
          this.putBookToShelf(bookId, config.stackedDesk);
        }
      } else if (target.classList.contains('book-spine')) {
        const bookId = target.dataset.bookId;
        if (bookId) {
          e.preventDefault();
          this.sfx.unlock();
          this.removeBookFromShelf(bookId);
        }
      }
    });
  }

  private findNearestShelfSpine(tierIndex: number, clientX: number): HTMLButtonElement | null {
    const tierEl = this.tierEls[tierIndex];
    const spines = Array.from(tierEl.querySelectorAll<HTMLButtonElement>('.book-spine'));
    if (spines.length === 0) return null;

    let best: HTMLButtonElement | null = null;
    let bestDist = Infinity;
    for (const spine of spines) {
      const rect = spine.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const dist = Math.abs(clientX - cx);
      if (dist < bestDist) {
        bestDist = dist;
        best = spine;
      }
    }
    return best;
  }

  private onPointerMove = (e: PointerEvent): void => {
    const gesture = this.activePointers.get(e.pointerId);
    if (!gesture || gesture.triggered) return;
    if (this.phase !== 'playing') {
      this.cleanupPointer(e.pointerId);
      return;
    }

    // Re-resolve live element if another thumb caused a re-render mid-gesture
    if (gesture.el && !gesture.el.isConnected) {
      if (gesture.kind === 'desk') {
        gesture.el = this.deskAreaEl.querySelector<HTMLElement>(
          `.desk-book[data-book-id="${gesture.bookId}"]`,
        );
      } else {
        gesture.el = this.bookshelfCaseEl.querySelector<HTMLElement>(
          `.book-spine[data-book-id="${gesture.bookId}"]`,
        );
      }
    }

    const dx = e.clientX - gesture.startX;
    const dy = e.clientY - gesture.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (gesture.kind === 'desk') {
      const config = this.getConfig();
      if (config.stackedDesk && gesture.stackIndex !== null) {
        if (gesture.el) {
          gesture.el.classList.remove('dragging-up', 'dragging-left', 'dragging-right');
          if (absX >= 5 && absX >= absY * 1.25) {
            gesture.el.classList.add(dx < 0 ? 'dragging-left' : 'dragging-right');
          } else if (dy <= -5 && absY >= absX * 1.25) {
            gesture.el.classList.add('dragging-up');
          }
        }

        // Strict axis separation (ratio >= 1.45) prevents diagonal mis-triggers
        // while keeping short 16px thumb flicks crisp and responsive.
        if (dy <= -16 && absY >= absX * 1.45) {
          gesture.triggered = true;
          gesture.el?.classList.remove('dragging-up', 'dragging-left', 'dragging-right');
          this.putBookToShelf(gesture.bookId);
        } else if (absX >= 16 && absX >= absY * 1.45) {
          gesture.triggered = true;
          gesture.el?.classList.remove('dragging-up', 'dragging-left', 'dragging-right');
          this.cycleChaosStack(gesture.stackIndex, dx < 0 ? -1 : 1);
        }
        return;
      }

      if (dy < -4 && gesture.el) {
        gesture.el.classList.add('dragging-up');
      }
      // Forgiving short upward flick (diagonal allowed) for non-Chaos modes
      if (dy <= -11 && absX <= absY * 2.4) {
        gesture.triggered = true;
        gesture.el?.classList.remove('dragging-up');
        this.putBookToShelf(gesture.bookId);
      }
    } else if (gesture.kind === 'shelf') {
      if (dy > 4 && gesture.el) {
        gesture.el.classList.add('dragging-down');
      }
      // Forgiving short downward flick (~10px, diagonal allowed)
      if (dy >= 10 && absX <= absY * 2.6) {
        gesture.triggered = true;
        gesture.el?.classList.remove('dragging-down');
        this.removeBookFromShelf(gesture.bookId);
      }
    }
  };

  private onPointerEnd = (e: PointerEvent): void => {
    this.cleanupPointer(e.pointerId);
  };

  private cleanupPointer(pointerId: number): void {
    const gesture = this.activePointers.get(pointerId);
    if (gesture?.el) {
      gesture.el.classList.remove(
        'dragging-up',
        'dragging-down',
        'dragging-left',
        'dragging-right',
      );
    }
    this.activePointers.delete(pointerId);
  }

  private clearAllPointers(): void {
    for (const id of Array.from(this.activePointers.keys())) {
      this.cleanupPointer(id);
    }
  }

  private updateMuteButtons(): void {
    const muted = this.sfx.isMuted();
    this.titleMuteBtn.textContent = muted ? '効果音 OFF' : '効果音 ON';
    this.gameMuteBtn.textContent = muted ? '無音' : '音';
    this.titleMuteBtn.setAttribute('aria-pressed', String(!muted));
    this.gameMuteBtn.setAttribute('aria-pressed', String(!muted));
  }

  private renderDifficultyList(): void {
    this.diffListEl.innerHTML = '';
    for (const diff of DIFFICULTIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `diff-card${diff.id === this.selectedDifficulty ? ' selected' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(diff.id === this.selectedDifficulty));
      btn.dataset.diffId = diff.id;

      const bestVal = this.bests[diff.id];
      const bestText = bestVal !== null ? `${formatTime(bestVal)}秒` : '--.--秒';

      btn.innerHTML = `
        <div class="diff-left">
          <span class="ai-sprite diff-chibi ${DIFFICULTY_CHIBI_CELL[diff.id]}" aria-hidden="true"></span>
          <span class="diff-badge">${diff.name}</span>
          <div class="diff-info">
            <div class="diff-rule">${diff.shortRule}</div>
            <div class="diff-sub">${diff.subLabel}</div>
          </div>
        </div>
        <div class="diff-best">
          <div class="diff-best-label">自己ベスト</div>
          <div class="diff-best-val">${bestText}</div>
        </div>
      `;

      btn.addEventListener('click', () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.selectedDifficulty = diff.id;
        this.renderDifficultyList();
      });

      this.diffListEl.appendChild(btn);
    }
  }

  public showTitleScreen(): void {
    this.clearAllPointers();
    this.phase = 'title';
    this.phaseElapsedMs = 0;
    this.goBannerRemainingMs = 0;
    this.hideCallout();
    this.introTidyAiEl.classList.add('hidden');
    this.resultBackdropEl.classList.add('hidden');
    this.gameScreen.classList.add('hidden');
    this.titleScreen.classList.remove('hidden');
    this.flyLayerEl.innerHTML = '';
    this.renderDifficultyList();
  }

  public startRound(diffId: DifficultyId): void {
    this.selectedDifficulty = diffId;
    this.clearAllPointers();
    this.flyLayerEl.innerHTML = '';
    this.resultBackdropEl.classList.add('hidden');
    this.titleScreen.classList.add('hidden');
    this.gameScreen.classList.remove('hidden');

    const config = this.getConfig();
    this.bookById.clear();
    this.homeSlotByBookId.clear();
    for (const book of config.books) {
      this.bookById.set(book.id, book);
    }

    // Phase 1: Show neatly arranged shelf first!
    this.phase = 'intro_tidy';
    this.phaseElapsedMs = 0;
    this.elapsedMs = 0;
    this.removeCount = 0;
    this.lastCountdownShown = null;
    this.goBannerRemainingMs = 0;
    this.lastSnapBookId = null;
    this.deskHiddenUntilCrashLands = false;

    this.shelfIds = config.books.map((b) => b.id);
    this.deskSlots = new Array<string | null>(config.totalBooks).fill(null);
    this.deskStacks = config.stackedDesk
      ? Array.from({ length: CHAOS_STACK_COUNT }, () => [])
      : [];
    this.lastRevealedStackIndex = null;

    this.hudDiffEl.textContent = config.name;
    this.hudTimeEl.textContent = '00.00';
    this.renderTargetBanner(config);
    this.chaosGuideEl.classList.toggle('hidden', !config.stackedDesk);
    this.deskAreaEl.classList.toggle('chaos-mode', config.stackedDesk);
    this.deskAreaEl.classList.toggle('rows-2', !config.stackedDesk && config.deskRows === 2);

    this.aiStripChibiEl.className = `ai-sprite ai-strip-chibi ${DIFFICULTY_CHIBI_CELL[diffId]}`;
    this.aiSpeechEl.textContent = '「きれいに揃いました」';
    this.introTidyAiEl.classList.remove('hidden');
    this.hideCallout();
    this.renderShelf();
    this.renderDesk();
    this.updateProgressHud();
  }

  private renderTargetBanner(config: DifficultyConfig): void {
    this.targetBannerEl.innerHTML = '';
    const lbl = document.createElement('span');
    lbl.className = 'target-label';
    lbl.textContent = '目標順';
    this.targetBannerEl.appendChild(lbl);

    config.targetSegments.forEach((seg, idx) => {
      if (idx > 0) {
        const arrow = document.createElement('span');
        arrow.className = 'target-arrow';
        arrow.textContent = '→';
        this.targetBannerEl.appendChild(arrow);
      }
      const pill = document.createElement('span');
      pill.className = `target-pill color-${seg.color}`;
      pill.textContent = seg.text;
      this.targetBannerEl.appendChild(pill);
    });
  }

  private triggerCrashSequence(): void {
    const config = this.getConfig();
    this.phase = 'intro_crash';
    this.phaseElapsedMs = 0;
    this.introTidyAiEl.classList.add('hidden');

    // Capture neatly arranged shelf rects BEFORE scattering
    const sourceRects = new Map<string, DOMRect>();
    for (const book of config.books) {
      const el = this.bookshelfCaseEl.querySelector<HTMLElement>(
        `.book-spine[data-book-id="${book.id}"]`,
      );
      if (el) {
        sourceRects.set(book.id, el.getBoundingClientRect());
      }
    }

    // Shuffle all books
    const shuffledIds = config.books.map((b) => b.id);
    for (let i = shuffledIds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
    }

    this.shelfIds = [];
    this.homeSlotByBookId.clear();

    if (config.stackedDesk) {
      // Distribute 20 books into 8 stacks of 2-3 books (4 stacks of 3, 4 stacks of 2)
      const stackSizes = [3, 3, 3, 3, 2, 2, 2, 2];
      for (let i = stackSizes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [stackSizes[i], stackSizes[j]] = [stackSizes[j], stackSizes[i]];
      }
      this.deskStacks = [];
      let cursor = 0;
      stackSizes.forEach((size, stackIdx) => {
        const pile = shuffledIds.slice(cursor, cursor + size);
        cursor += size;
        this.deskStacks.push(pile);
        for (const id of pile) {
          this.homeSlotByBookId.set(id, stackIdx);
        }
      });
      this.deskSlots = [];
    } else {
      this.deskSlots = shuffledIds;
      this.deskStacks = [];
      shuffledIds.forEach((id, slotIdx) => {
        this.homeSlotByBookId.set(id, slotIdx);
      });
    }

    this.deskHiddenUntilCrashLands = true;
    this.renderShelf();
    this.renderDesk();
    this.updateProgressHud();

    // Shake bookshelf & play crash sound + callout
    this.bookshelfCaseEl.classList.remove('crash-shake');
    void this.bookshelfCaseEl.offsetWidth;
    this.bookshelfCaseEl.classList.add('crash-shake');
    this.sfx.playCrash();
    navigator.vibrate?.([25, 30, 40]);

    this.aiSpeechEl.textContent = '「……またですか？」';
    this.showCallout('<div class="crash-sfx-text">ガッシャーン！</div>');

    // Spawn falling, rotating book animations from shelf -> desk slots or stack cards
    const destCards = this.deskAreaEl.querySelectorAll<HTMLElement>('[data-book-id]');
    destCards.forEach((destEl, idx) => {
      const bookId = destEl.dataset.bookId;
      if (!bookId) return;
      const srcRect = sourceRects.get(bookId);
      const dstRect = destEl.getBoundingClientRect();
      const book = this.bookById.get(bookId);
      if (!srcRect || !book || dstRect.width === 0) return;

      this.spawnFallingBook(book, srcRect, dstRect, idx);
    });
  }

  private spawnFallingBook(
    book: BookDef,
    from: DOMRect,
    to: DOMRect,
    staggerIdx: number,
  ): void {
    const el = this.createFlyBookEl(book, to.width, to.height);
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.width = `${from.width}px`;
    el.style.height = `${from.height}px`;
    this.flyLayerEl.appendChild(el);

    const dx = to.left - from.left;
    const dy = to.top - from.top;
    const spin = (staggerIdx % 2 === 0 ? 1 : -1) * (160 + (staggerIdx % 5) * 45);
    const delay = (staggerIdx % 6) * 18;

    const anim = el.animate(
      [
        {
          transform: 'translate(0px, 0px) rotate(0deg) scale(1)',
          width: `${from.width}px`,
          height: `${from.height}px`,
          opacity: 1,
        },
        {
          transform: `translate(${dx * 0.45}px, ${dy * 0.35 - 26}px) rotate(${spin * 0.55}deg) scale(1.06)`,
          opacity: 1,
          offset: 0.42,
        },
        {
          transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(1)`,
          width: `${to.width}px`,
          height: `${to.height}px`,
          opacity: 1,
        },
      ],
      {
        duration: 460,
        delay,
        easing: 'cubic-bezier(0.28, 0.72, 0.32, 1)',
        fill: 'forwards',
      },
    );

    anim.onfinish = () => {
      el.remove();
    };
  }

  private spawnMoveAnimation(book: BookDef, from: DOMRect, to: DOMRect): void {
    if (from.width === 0 || to.width === 0) return;
    const el = this.createFlyBookEl(book, to.width, to.height);
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.width = `${from.width}px`;
    el.style.height = `${from.height}px`;
    this.flyLayerEl.appendChild(el);

    const dx = to.left - from.left;
    const dy = to.top - from.top;

    const anim = el.animate(
      [
        {
          transform: 'translate(0px, 0px) scale(1.05)',
          width: `${from.width}px`,
          height: `${from.height}px`,
          opacity: 0.96,
        },
        {
          transform: `translate(${dx}px, ${dy}px) scale(1)`,
          width: `${to.width}px`,
          height: `${to.height}px`,
          opacity: 0.92,
        },
      ],
      {
        duration: 130,
        easing: 'cubic-bezier(0.2, 0.85, 0.3, 1)',
        fill: 'forwards',
      },
    );
    anim.onfinish = () => {
      el.remove();
    };
  }

  private spawnSlideUnderAnimation(book: BookDef, from: DOMRect, dir: -1 | 1): void {
    if (from.width === 0 || from.height === 0) return;
    const el = this.createFlyBookEl(book, from.width, from.height);
    el.style.left = `${from.left}px`;
    el.style.top = `${from.top}px`;
    el.style.width = `${from.width}px`;
    el.style.height = `${from.height}px`;
    this.flyLayerEl.appendChild(el);

    const shiftX = dir * Math.min(46, Math.max(30, from.width * 0.62));
    const rot = dir * 10;

    const anim = el.animate(
      [
        {
          transform: 'translate(0px, 0px) rotate(0deg) scale(1.02)',
          opacity: 0.95,
        },
        {
          transform: `translate(${shiftX}px, -6px) rotate(${rot}deg) scale(0.98)`,
          opacity: 0.9,
          offset: 0.45,
        },
        {
          transform: `translate(${dir * 6}px, -16px) rotate(0deg) scale(0.88)`,
          opacity: 0.0,
        },
      ],
      {
        duration: 165,
        easing: 'cubic-bezier(0.25, 0.8, 0.3, 1)',
        fill: 'forwards',
      },
    );
    anim.onfinish = () => {
      el.remove();
    };
  }

  private createFlyBookEl(book: BookDef, _w: number, _h: number): HTMLElement {
    const el = document.createElement('div');
    el.className = `fly-book book-color-${book.color}`;
    const labelSize = book.label.length >= 2 ? 15 : 18;
    if (book.symbol) {
      el.innerHTML = `<span style="font-size:11px;line-height:1">${book.symbol}</span><span style="font-size:${labelSize}px;line-height:1;white-space:nowrap">${book.label}</span>`;
    } else {
      el.innerHTML = `<span style="font-size:${labelSize}px;line-height:1;white-space:nowrap">${book.label}</span>`;
    }
    return el;
  }

  /** Horizontal flick in Chaos mode -> slides top book aside and cycles it to bottom of the same stack */
  public cycleChaosStack(stackIndex: number, dir: -1 | 1 = 1, keepFocus = false): boolean {
    if (this.phase !== 'playing') return false;
    const config = this.getConfig();
    if (!config.stackedDesk) return false;
    const stack = this.deskStacks[stackIndex];
    if (!stack || stack.length === 0) return false;

    if (stack.length === 1) {
      const onlyBtn = this.deskAreaEl.querySelector<HTMLElement>(
        `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`,
      );
      if (onlyBtn) {
        const cls = dir < 0 ? 'nudge-left' : 'nudge-right';
        onlyBtn.classList.remove('nudge-left', 'nudge-right');
        void onlyBtn.offsetWidth;
        onlyBtn.classList.add(cls);
      }
      return false;
    }

    const topId = stack[stack.length - 1];
    const book = this.bookById.get(topId);
    const srcEl = this.deskAreaEl.querySelector<HTMLElement>(
      `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`,
    );
    const srcRect = srcEl?.getBoundingClientRect() ?? null;

    // Cycle top book to bottom of the SAME stack (never shelves, never increments removeCount)
    stack.pop();
    stack.unshift(topId);
    this.lastRevealedStackIndex = stackIndex;

    this.sfx.playBookSlide();
    navigator.vibrate?.(6);

    this.renderDesk();

    if (keepFocus) {
      const nextTop = this.deskAreaEl.querySelector<HTMLButtonElement>(
        `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`,
      );
      nextTop?.focus();
    }

    if (book && srcRect) {
      this.spawnSlideUnderAnimation(book, srcRect, dir);
    }

    return true;
  }

  /** Flick desk book UP -> always snaps to END of shelf (never rejects/auto-sorts) */
  public putBookToShelf(bookId: string, refocusStack = false): boolean {
    if (this.phase !== 'playing') return false;
    const config = this.getConfig();
    if (this.shelfIds.length >= config.totalBooks) return false;

    const book = this.bookById.get(bookId);
    if (!book) return false;

    let sourceStackIdx = -1;
    let sourceSlotIdx = -1;

    if (config.stackedDesk) {
      sourceStackIdx = this.deskStacks.findIndex(
        (stack) => stack.length > 0 && stack[stack.length - 1] === bookId,
      );
      if (sourceStackIdx === -1) return false;
    } else {
      sourceSlotIdx = this.deskSlots.indexOf(bookId);
      if (sourceSlotIdx === -1) return false;
    }

    const srcEl = this.deskAreaEl.querySelector<HTMLElement>(
      `.desk-book[data-book-id="${bookId}"]`,
    );
    const srcRect = srcEl?.getBoundingClientRect() ?? null;

    // Mutate state immediately so rapid two-thumb input never waits on animation
    if (config.stackedDesk) {
      this.deskStacks[sourceStackIdx].pop();
      this.lastRevealedStackIndex =
        this.deskStacks[sourceStackIdx].length > 0 ? sourceStackIdx : null;
    } else {
      this.deskSlots[sourceSlotIdx] = null;
    }
    this.shelfIds.push(bookId);
    this.lastSnapBookId = bookId;

    this.sfx.playShelfSnap(this.shelfIds.length - 1);
    navigator.vibrate?.(10);

    this.renderShelf();
    this.renderDesk();
    this.updateProgressHud();

    if (refocusStack && config.stackedDesk && sourceStackIdx !== -1) {
      const nextTop = this.deskAreaEl.querySelector<HTMLButtonElement>(
        `.desk-stack[data-stack-index="${sourceStackIdx}"] .desk-book.stack-top`,
      );
      nextTop?.focus();
    }

    if (srcRect) {
      const dstEl = this.bookshelfCaseEl.querySelector<HTMLElement>(
        `.book-spine[data-book-id="${bookId}"]`,
      );
      if (dstEl) {
        this.spawnMoveAnimation(book, srcRect, dstEl.getBoundingClientRect());
      }
    }

    this.checkWinCondition();
    return true;
  }

  /** Flick shelf book DOWN -> returns ONLY that book to its original desk slot (or top of original stack in Chaos) */
  public removeBookFromShelf(bookId: string): boolean {
    if (this.phase !== 'playing') return false;
    const shelfIdx = this.shelfIds.indexOf(bookId);
    if (shelfIdx === -1) return false;

    const book = this.bookById.get(bookId);
    const homeSlot = this.homeSlotByBookId.get(bookId);
    if (!book || homeSlot === undefined) return false;

    const srcEl = this.bookshelfCaseEl.querySelector<HTMLElement>(
      `.book-spine[data-book-id="${bookId}"]`,
    );
    const srcRect = srcEl?.getBoundingClientRect() ?? null;

    const config = this.getConfig();
    this.shelfIds.splice(shelfIdx, 1);
    if (config.stackedDesk) {
      this.deskStacks[homeSlot].push(bookId);
      this.lastRevealedStackIndex = homeSlot;
    } else {
      this.deskSlots[homeSlot] = bookId;
    }
    this.removeCount += 1;
    this.lastSnapBookId = null;

    this.sfx.playBookPull();
    navigator.vibrate?.(8);

    this.renderShelf();
    this.renderDesk();
    this.updateProgressHud();

    if (srcRect) {
      const dstEl = this.deskAreaEl.querySelector<HTMLElement>(
        `.desk-book[data-book-id="${bookId}"]`,
      );
      if (dstEl) {
        this.spawnMoveAnimation(book, srcRect, dstEl.getBoundingClientRect());
      }
    }

    return true;
  }

  private isSolved(): boolean {
    const config = this.getConfig();
    if (this.shelfIds.length !== config.totalBooks) return false;
    for (let i = 0; i < config.totalBooks; i++) {
      if (this.shelfIds[i] !== config.books[i].id) return false;
    }
    return true;
  }

  private checkWinCondition(): void {
    if (!this.isSolved()) return;

    this.phase = 'result';
    this.clearAllPointers();
    this.hideCallout();
    this.hudTimeEl.textContent = formatTime(this.elapsedMs);
    this.sfx.playClear();
    navigator.vibrate?.([20, 40, 30]);

    const config = this.getConfig();
    this.aiSpeechEl.textContent = '「完璧です！ きれいに揃いましたね！」';

    // Persist personal best & display result modal
    const finalMs = this.elapsedMs;
    const removes = this.removeCount;

    void saveBestTime(this.bests, config.id, finalMs).then(({ bests, isNewRecord }) => {
      this.bests = bests;
      const bestForDiff = this.bests[config.id];

      this.resultKickerEl.textContent = `${config.name} クリア`;
      this.resultAiPortraitEl.className = `ai-sprite result-ai-portrait ${
        isNewRecord ? 'ai-cell-0-2' : 'ai-cell-0-1'
      }`;
      this.resultAiFrameEl.classList.toggle('is-record', isNewRecord);
      this.resultTimeEl.textContent = `${formatTime(finalMs)}秒`;
      this.resultNewBadgeEl.classList.toggle('hidden', !isNewRecord);
      this.resultRemovesEl.textContent = `${removes}回`;
      this.resultBestEl.textContent = `${formatTime(bestForDiff)}秒`;
      this.resultAiCommentEl.textContent = getAiResultComment(
        config,
        finalMs,
        removes,
        isNewRecord,
      );
      this.resultBackdropEl.classList.remove('hidden');
      this.retryBtn.focus();
    });
  }

  private renderShelf(): void {
    const config = this.getConfig();

    for (let tier = 0; tier < 2; tier++) {
      const tierEl = this.tierEls[tier];
      tierEl.innerHTML = '';

      if (tier === 1 && !config.useLowerTier) {
        tierEl.classList.add('tier-disabled');
        const note = document.createElement('div');
        note.className = 'tier-disabled-note';
        note.textContent = '初級は上段のみ（10冊）';
        tierEl.appendChild(note);
        continue;
      }

      tierEl.classList.remove('tier-disabled');
      const tag = document.createElement('span');
      tag.className = 'tier-tag';
      tag.textContent = tier === 0 ? '上段' : '下段';
      tierEl.appendChild(tag);

      for (let col = 0; col < 10; col++) {
        const shelfIdx = tier * 10 + col;
        const slot = document.createElement('div');
        slot.className = 'shelf-slot';

        const bookId = this.shelfIds[shelfIdx];
        if (bookId) {
          const book = this.bookById.get(bookId);
          if (book) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `book-spine book-color-${book.color}${
              bookId === this.lastSnapBookId ? ' snap-in' : ''
            }`;
            btn.dataset.bookId = book.id;
            btn.dataset.shelfIndex = String(shelfIdx);
            const tierName = tier === 0 ? '上段' : '下段';
            const colorDesc = book.symbol
              ? `${book.colorNameJa} ${book.symbolNameJa} `
              : '';
            btn.setAttribute(
              'aria-label',
              `${colorDesc}${book.label}（棚の${tierName}${col + 1}番目・下フリックまたはEnterで机へ戻す）`,
            );

            const symHtml = book.symbol
              ? `<span class="spine-sym" aria-hidden="true">${book.symbol}</span>`
              : `<span class="spine-sym" aria-hidden="true"></span>`;
            const twoDigitClass = book.label.length >= 2 ? ' two-digit' : '';
            btn.innerHTML = `${symHtml}<span class="spine-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
            slot.appendChild(btn);
          }
        } else {
          const guide = document.createElement('span');
          guide.className = 'shelf-slot-guide';
          guide.textContent = String(shelfIdx + 1);
          slot.appendChild(guide);
        }

        tierEl.appendChild(slot);
      }
    }
    this.lastSnapBookId = null;
  }

  private getStackCardOffsets(stackLen: number, idx: number): { topPct: number; leftPct: number } {
    if (stackLen >= 3) {
      return { topPct: idx * 18, leftPct: idx * 7 };
    }
    if (stackLen === 2) {
      return { topPct: 8 + idx * 20, leftPct: 4 + idx * 8 };
    }
    return { topPct: 18, leftPct: 8 };
  }

  private renderDesk(): void {
    const config = this.getConfig();
    this.deskAreaEl.innerHTML = '';

    if (config.stackedDesk) {
      for (let stackIdx = 0; stackIdx < CHAOS_STACK_COUNT; stackIdx++) {
        const stackEl = document.createElement('div');
        stackEl.className = 'desk-stack';
        stackEl.dataset.stackIndex = String(stackIdx);

        const pile = this.deskStacks[stackIdx] ?? [];
        const len = pile.length;

        pile.forEach((bookId, idx) => {
          const book = this.bookById.get(bookId);
          if (!book) return;
          const isTop = idx === len - 1;
          const { topPct, leftPct } = this.getStackCardOffsets(len, idx);

          if (!isTop) {
            const under = document.createElement('div');
            under.className = `stack-book-under book-color-${book.color}`;
            under.dataset.bookId = book.id;
            under.setAttribute('aria-hidden', 'true');
            under.style.top = `${topPct}%`;
            under.style.left = `${leftPct}%`;
            under.style.zIndex = String(idx + 1);
            if (this.deskHiddenUntilCrashLands) {
              under.style.opacity = '0';
            }

            const symHtml = book.symbol
              ? `<span class="stack-peek-sym">${book.symbol}</span>`
              : '';
            under.innerHTML = `<span class="stack-peek-tag">${symHtml}<span>${book.label}</span></span>`;
            stackEl.appendChild(under);
          } else {
            const btn = document.createElement('button');
            btn.type = 'button';
            const revealClass =
              this.lastRevealedStackIndex === stackIdx ? ' stack-reveal' : '';
            btn.className = `desk-book stack-top book-color-${book.color}${revealClass}`;
            btn.dataset.bookId = book.id;
            btn.dataset.stackIndex = String(stackIdx);
            btn.style.top = `${topPct}%`;
            btn.style.left = `${leftPct}%`;
            btn.style.zIndex = String(idx + 1);
            if (this.deskHiddenUntilCrashLands) {
              btn.style.opacity = '0';
            }

            const colorDesc = book.symbol
              ? `${book.colorNameJa} ${book.symbolNameJa} `
              : '';
            const stackHint =
              len >= 2
                ? `山${stackIdx + 1}の一番上・全${len}冊・左右フリックまたは左右キーでどかす・上フリックまたはEnterで棚へ`
                : `山${stackIdx + 1}の残り1冊・上フリックまたはEnterで棚へ`;
            btn.setAttribute('aria-label', `${colorDesc}${book.label}（${stackHint}）`);

            const symHtml = book.symbol
              ? `<span class="desk-sym" aria-hidden="true">${book.symbol}</span>`
              : '';
            const twoDigitClass = book.label.length >= 2 ? ' two-digit' : '';
            btn.innerHTML = `${symHtml}<span class="desk-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
            stackEl.appendChild(btn);
          }
        });

        this.deskAreaEl.appendChild(stackEl);
      }
      this.lastRevealedStackIndex = null;
      return;
    }

    for (let i = 0; i < config.totalBooks; i++) {
      const slot = document.createElement('div');
      slot.className = 'desk-slot';
      slot.dataset.slotIndex = String(i);

      const bookId = this.deskSlots[i];
      if (bookId) {
        const book = this.bookById.get(bookId);
        if (book) {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `desk-book book-color-${book.color}`;
          btn.dataset.bookId = book.id;
          btn.dataset.slotIndex = String(i);
          if (this.deskHiddenUntilCrashLands) {
            btn.style.opacity = '0';
          }

          const row = Math.floor(i / 5) + 1;
          const col = (i % 5) + 1;
          const colorDesc = book.symbol
            ? `${book.colorNameJa} ${book.symbolNameJa} `
            : '';
          btn.setAttribute(
            'aria-label',
            `${colorDesc}${book.label}（机の${row}行${col}列・上フリックまたはEnterで棚へ）`,
          );

          const symHtml = book.symbol
            ? `<span class="desk-sym" aria-hidden="true">${book.symbol}</span>`
            : '';
          const twoDigitClass = book.label.length >= 2 ? ' two-digit' : '';
          btn.innerHTML = `${symHtml}<span class="desk-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
          slot.appendChild(btn);
        }
      }

      this.deskAreaEl.appendChild(slot);
    }
  }

  private revealDeskBooks(): void {
    if (!this.deskHiddenUntilCrashLands) return;
    this.deskHiddenUntilCrashLands = false;
    const cards = this.deskAreaEl.querySelectorAll<HTMLElement>(
      '.desk-book, .stack-book-under',
    );
    cards.forEach((b) => {
      b.style.transition = 'opacity 0.14s ease';
      b.style.opacity = '1';
    });
  }

  private updateProgressHud(): void {
    const config = this.getConfig();
    this.hudProgressEl.textContent = `${this.shelfIds.length}/${config.totalBooks}`;
  }

  private showCallout(html: string): void {
    this.centerCalloutEl.innerHTML = html;
    this.centerCalloutEl.classList.remove('hidden');
  }

  private hideCallout(): void {
    this.centerCalloutEl.innerHTML = '';
    this.centerCalloutEl.classList.add('hidden');
  }

  private onAnimationFrame = (now: number): void => {
    const rawDt = now - this.lastFrameTime;
    this.lastFrameTime = now;
    if (!this.paused) {
      const dt = Math.min(Math.max(rawDt, 0), 100);
      this.stepMs(dt);
    }
    this.rafId = requestAnimationFrame(this.onAnimationFrame);
  };

  private stepMs(dtMs: number): void {
    if (dtMs <= 0) return;

    if (this.phase === 'intro_tidy') {
      this.phaseElapsedMs += dtMs;
      if (this.phaseElapsedMs >= INTRO_TIDY_MS) {
        this.triggerCrashSequence();
      }
      return;
    }

    if (this.phase === 'intro_crash') {
      this.phaseElapsedMs += dtMs;
      if (this.phaseElapsedMs >= 460 && this.deskHiddenUntilCrashLands) {
        this.revealDeskBooks();
      }
      if (this.phaseElapsedMs >= INTRO_CRASH_MS) {
        this.revealDeskBooks();
        this.phase = 'countdown';
        this.phaseElapsedMs = 0;
        this.lastCountdownShown = null;
        this.aiSpeechEl.textContent = '「目標の順番どおりに、お願いします！」';
        this.updateCountdownVisual();
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.phaseElapsedMs += dtMs;
      if (this.phaseElapsedMs >= COUNTDOWN_TOTAL_MS) {
        const overflow = this.phaseElapsedMs - COUNTDOWN_TOTAL_MS;
        this.phase = 'playing';
        this.phaseElapsedMs = 0;
        this.elapsedMs = overflow;
        this.goBannerRemainingMs = 460;
        this.sfx.playCountdown(0);
        this.showCallout(
          '<div class="countdown-callout"><div class="ai-sprite countdown-ai ai-cell-2-2" aria-hidden="true"></div><div class="countdown-text is-go">GO!</div></div>',
        );
        const config = this.getConfig();
        if (config.stackedDesk) {
          this.aiSpeechEl.textContent = this.isCoarsePointer
            ? '「横フリックで上の本をどかして、下の本も探しましょう！」'
            : '「横ドラッグ・左右キーでどかして、上やEnterで棚へ！」';
        } else {
          this.aiSpeechEl.textContent = this.isCoarsePointer
            ? '「上フリックで棚へ・下フリックで戻せます」'
            : '「上ドラッグで棚へ・下ドラッグで戻す（Enterでも可）」';
        }
        this.hudTimeEl.textContent = formatTime(this.elapsedMs);
        return;
      }
      this.updateCountdownVisual();
      return;
    }

    if (this.phase === 'playing') {
      this.elapsedMs += dtMs;
      this.hudTimeEl.textContent = formatTime(this.elapsedMs);
      if (this.goBannerRemainingMs > 0) {
        this.goBannerRemainingMs -= dtMs;
        if (this.goBannerRemainingMs <= 0) {
          this.hideCallout();
        }
      }
    }
  }

  private updateCountdownVisual(): void {
    const stepIndex = Math.floor(this.phaseElapsedMs / COUNTDOWN_STEP_MS);
    const num = Math.max(1, 3 - stepIndex) as 3 | 2 | 1;
    if (this.lastCountdownShown !== num) {
      this.lastCountdownShown = num;
      this.sfx.playCountdown(num);
      this.showCallout(
        `<div class="countdown-callout"><div class="ai-sprite countdown-ai ai-cell-2-2" aria-hidden="true"></div><div class="countdown-text">${num}</div></div>`,
      );
    }
  }

  private getPublicState(): GameHandleState {
    const config = this.getConfig();
    const screen: GameHandleState['screen'] =
      this.phase === 'title'
        ? 'title'
        : this.phase === 'result'
          ? 'gameover'
          : 'playing';
    return {
      screen,
      phase: this.phase,
      difficulty: this.selectedDifficulty,
      elapsedMs: Math.round(this.elapsedMs),
      score: this.shelfIds.length,
      lives: 1,
      removeCount: this.removeCount,
      shelfCount: this.shelfIds.length,
      totalBooks: config.totalBooks,
      isSolved: this.isSolved(),
      player: { x: 0, y: 0 },
    };
  }

  private exposeWindowHandle(): void {
    const self = this;
    const handle: GameHandle = {
      get state(): GameHandleState {
        return self.getPublicState();
      },
      sim(seconds: number): void {
        const totalMs = Math.max(0, seconds * 1000);
        const step = 16;
        let remaining = totalMs;
        while (remaining > 0) {
          const dt = Math.min(step, remaining);
          self.stepMs(dt);
          remaining -= dt;
        }
      },
      pause(): void {
        self.paused = true;
      },
      resume(): void {
        self.paused = false;
        self.lastFrameTime = performance.now();
      },
      startDifficulty(id: DifficultyId): void {
        if (DIFFICULTY_MAP[id]) {
          self.startRound(id);
        }
      },
      flickDeskSlot(slotIndex: number): boolean {
        if (self.getConfig().stackedDesk) {
          const stack = self.deskStacks[slotIndex];
          if (!stack || stack.length === 0) return false;
          return self.putBookToShelf(stack[stack.length - 1]);
        }
        const bookId = self.deskSlots[slotIndex];
        if (!bookId) return false;
        return self.putBookToShelf(bookId);
      },
      flickShelfIndex(shelfIndex: number): boolean {
        const bookId = self.shelfIds[shelfIndex];
        if (!bookId) return false;
        return self.removeBookFromShelf(bookId);
      },
      cycleChaosStack(stackIndex: number, dir: -1 | 1 = 1): boolean {
        return self.cycleChaosStack(stackIndex, dir);
      },
      solveNextBook(): boolean {
        if (self.phase !== 'playing') return false;
        const config = self.getConfig();
        const nextIdx = self.shelfIds.length;
        if (nextIdx >= config.totalBooks) return false;
        const targetBook = config.books[nextIdx];
        if (config.stackedDesk) {
          const stackIdx = self.deskStacks.findIndex((s) => s.includes(targetBook.id));
          if (stackIdx === -1) return false;
          let guard = 0;
          while (
            self.deskStacks[stackIdx][self.deskStacks[stackIdx].length - 1] !== targetBook.id &&
            guard < 6
          ) {
            self.cycleChaosStack(stackIdx, 1);
            guard += 1;
          }
        }
        return self.putBookToShelf(targetBook.id);
      },
    };
    window.game = handle;
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerEnd);
    window.removeEventListener('pointercancel', this.onPointerEnd);
  }
}
