import { loadAllAssets } from './assets';
import { GameRenderer } from './renderer';
import { GameSimulation } from './simulation';
import { loadTopScores, recordScore } from './storage';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './types';

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing required element #${id}`);
  return el as T;
}

async function bootstrap(): Promise<void> {
  const canvas = getEl<HTMLCanvasElement>('game-canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context unavailable');

  // UI elements
  const titleLayer = getEl<HTMLDivElement>('title-layer');
  const hudLayer = getEl<HTMLDivElement>('hud-layer');
  const resultLayer = getEl<HTMLDivElement>('result-layer');
  const howtoModal = getEl<HTMLDivElement>('howto-modal');
  const pauseModal = getEl<HTMLDivElement>('pause-modal');

  const btnStart = getEl<HTMLButtonElement>('btn-start');
  const btnHowto = getEl<HTMLButtonElement>('btn-howto');
  const btnHowtoClose = getEl<HTMLButtonElement>('btn-howto-close');
  const btnPause = getEl<HTMLButtonElement>('btn-pause');
  const btnResume = getEl<HTMLButtonElement>('btn-resume');
  const btnPauseRetry = getEl<HTMLButtonElement>('btn-pause-retry');
  const btnPauseTitle = getEl<HTMLButtonElement>('btn-pause-title');
  const btnRetry = getEl<HTMLButtonElement>('btn-retry');
  const btnToTitle = getEl<HTMLButtonElement>('btn-to-title');

  const rankingList = getEl<HTMLOListElement>('ranking-list');
  const rankingBestLabel = getEl<HTMLSpanElement>('ranking-best-label');

  const hudTimerBox = getEl<HTMLDivElement>('hud-timer-box');
  const hudTimerVal = getEl<HTMLDivElement>('hud-timer-val');
  const hudScoreVal = getEl<HTMLDivElement>('hud-score-val');
  const hudFrenzyPill = getEl<HTMLDivElement>('hud-frenzy-pill');
  const hudComboBadge = getEl<HTMLDivElement>('hud-combo-badge');

  const resScore = getEl<HTMLSpanElement>('res-score');
  const resSliced = getEl<HTMLDivElement>('res-sliced');
  const resMaxCombo = getEl<HTMLDivElement>('res-max-combo');
  const resBest = getEl<HTMLDivElement>('res-best');
  const resNewBest = getEl<HTMLSpanElement>('result-new-best');

  // High-DPI logical 540x960 canvas setup
  function resizeCanvas(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Initialize simulation & renderer (strictly SILENT / 無音 — no audio initialized)
  const sim = new GameSimulation({
    onRoundFinished: () => {
      void handleRoundFinished();
    },
    onHudDirty: () => {
      syncHud();
    },
  });

  const renderer = new GameRenderer(ctx, {
    dojoBg: null,
    misora: null,
    bananaSingle: null,
    targets: {
      pineapple: null,
      banana_bunch: null,
      watermelon: null,
      apple: null,
      bamboo: null,
      makiwara: null,
      bomb: null,
      omamori: null,
    },
  });

  function renderTopScores(): void {
    rankingList.innerHTML = '';
    const scores = sim.topScores;
    const best = scores.length > 0 ? scores[0] : 0;
    sim.bestScore = best;
    rankingBestLabel.textContent = `最高 ${best.toLocaleString()}点`;

    for (let i = 0; i < 5; i++) {
      const li = document.createElement('li');
      li.className = `ranking-item${i === 0 ? ' top1' : ''}`;
      const rank = document.createElement('div');
      rank.className = 'ranking-rank';
      rank.textContent = `${i + 1}位`;

      const val = document.createElement('div');
      val.className = 'ranking-score';
      val.textContent = i < scores.length ? `${scores[i].toLocaleString()}` : '---';

      li.appendChild(rank);
      li.appendChild(val);
      rankingList.appendChild(li);
    }
  }

  function syncOverlays(): void {
    titleLayer.classList.toggle('hidden', sim.screen !== 'title');
    hudLayer.classList.toggle('hidden', sim.screen !== 'playing');
    resultLayer.classList.toggle('hidden', sim.screen !== 'gameover');
    pauseModal.classList.toggle('hidden', !(sim.screen === 'playing' && sim.subState === 'paused'));
  }

  function syncHud(): void {
    hudTimerVal.textContent = sim.timeLeft.toFixed(1);
    hudScoreVal.textContent = sim.score.toLocaleString();
    hudTimerBox.classList.toggle('frenzy', sim.frenzyActive);
    hudFrenzyPill.classList.toggle('hidden', !sim.frenzyActive);

    if (sim.combo >= 2) {
      hudComboBadge.textContent = `${sim.combo}連斬`;
      hudComboBadge.classList.remove('hidden');
    } else {
      hudComboBadge.classList.add('hidden');
    }
  }

  async function handleRoundFinished(): Promise<void> {
    const { topScores, isNewBest } = await recordScore(sim.score);
    sim.topScores = topScores;
    sim.bestScore = topScores.length > 0 ? topScores[0] : sim.score;
    sim.isNewBest = isNewBest;

    resScore.textContent = sim.score.toLocaleString();
    resSliced.textContent = `${sim.slicedCount}`;
    resMaxCombo.textContent = `${sim.maxCombo}`;
    resBest.textContent = sim.bestScore.toLocaleString();
    resNewBest.classList.toggle('hidden', !isNewBest);

    renderTopScores();
    syncOverlays();
  }

  function startGame(): void {
    howtoModal.classList.add('hidden');
    sim.startNewRound();
    syncHud();
    syncOverlays();
  }

  function openTitle(): void {
    howtoModal.classList.add('hidden');
    sim.returnToTitle();
    renderTopScores();
    syncOverlays();
  }

  // Button wiring
  btnStart.addEventListener('click', startGame);
  btnHowto.addEventListener('click', () => howtoModal.classList.remove('hidden'));
  btnHowtoClose.addEventListener('click', () => howtoModal.classList.add('hidden'));
  howtoModal.addEventListener('click', (e) => {
    if (e.target === howtoModal) howtoModal.classList.add('hidden');
  });

  btnPause.addEventListener('click', () => {
    sim.pause();
    syncOverlays();
  });
  btnResume.addEventListener('click', () => {
    sim.resume();
    syncOverlays();
  });
  btnPauseRetry.addEventListener('click', startGame);
  btnPauseTitle.addEventListener('click', openTitle);

  btnRetry.addEventListener('click', startGame);
  btnToTitle.addEventListener('click', openTitle);

  // Keyboard shortcuts: Escape for pause, Enter/Space to start on title
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sim.screen === 'playing') {
      if (sim.subState === 'paused') {
        sim.resume();
      } else {
        sim.pause();
      }
      syncOverlays();
    } else if (
      (e.key === 'Enter' || e.key === ' ') &&
      sim.screen === 'title' &&
      howtoModal.classList.contains('hidden')
    ) {
      e.preventDefault();
      startGame();
    }
  });

  // Coordinate-scaled Pointer Input (supports both finger swipe & mouse press-and-drag)
  let activePointerId: number | null = null;
  let lastX = 0;
  let lastY = 0;

  function clientToLogical(clientX: number, clientY: number): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_WIDTH / Math.max(1, rect.width);
    const scaleY = LOGICAL_HEIGHT / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (sim.screen !== 'playing' || sim.subState === 'paused') return;
    e.preventDefault();
    activePointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    const pt = clientToLogical(e.clientX, e.clientY);
    lastX = pt.x;
    lastY = pt.y;
    sim.beginStroke(pt.x, pt.y);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    if (sim.screen !== 'playing' || sim.subState === 'paused') return;
    e.preventDefault();

    // Use coalesced events when available for ultra-smooth fast swipes
    const events = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : [e];
    const list = events.length > 0 ? events : [e];
    for (const ev of list) {
      const pt = clientToLogical(ev.clientX, ev.clientY);
      sim.handleSwipeSegment(lastX, lastY, pt.x, pt.y);
      lastX = pt.x;
      lastY = pt.y;
    }
  });

  function finishPointer(e: PointerEvent): void {
    if (activePointerId === null || e.pointerId !== activePointerId) return;
    activePointerId = null;
    sim.endStroke();
  }

  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('lostpointercapture', () => {
    activePointerId = null;
    sim.endStroke();
  });

  // Load initial scores & visual assets in parallel
  const [loadedScores, loadedAssets] = await Promise.all([loadTopScores(), loadAllAssets()]);
  sim.topScores = loadedScores;
  renderer.setAssets(loadedAssets);
  renderTopScores();
  syncOverlays();

  // Expose deterministic window.game handle
  window.game = {
    get state() {
      return {
        screen: sim.screen,
        subState: sim.subState,
        score: sim.score,
        lives: 1,
        timeLeft: Number(sim.timeLeft.toFixed(2)),
        countdownLeft: Number(sim.countdownLeft.toFixed(2)),
        combo: sim.combo,
        maxCombo: sim.maxCombo,
        slicedCount: sim.slicedCount,
        bestScore: sim.bestScore,
        frenzyActive: sim.frenzyActive,
        cutInTimer: Number(sim.cutInTimer.toFixed(2)),
        targetsCount: sim.targets.length,
        topScores: [...sim.topScores],
        player: { x: sim.pointerPos.x, y: sim.pointerPos.y },
      };
    },
    sim(seconds: number) {
      const step = 1 / 60;
      const steps = Math.max(1, Math.round(seconds / step));
      for (let i = 0; i < steps; i++) {
        sim.update(step);
      }
      syncHud();
      syncOverlays();
      renderer.render(sim);
    },
    pause() {
      sim.pause();
      syncOverlays();
    },
    resume() {
      sim.resume();
      syncOverlays();
    },
    startGame,
    setTimeLeftForTest(seconds: number) {
      sim.timeLeft = seconds;
      syncHud();
    },
    slashAllActiveForTest() {
      return sim.slashAllActiveForTest();
    },
  };

  // Main requestAnimationFrame loop
  let lastTimestamp = performance.now();
  let hudTickAccum = 0;

  function frame(now: number): void {
    const dt = Math.min(Math.max((now - lastTimestamp) / 1000, 0), 0.05);
    lastTimestamp = now;

    sim.update(dt);

    if (sim.screen === 'playing' && sim.subState === 'active') {
      hudTickAccum += dt;
      if (hudTickAccum >= 0.05) {
        hudTickAccum = 0;
        syncHud();
      }
    }

    renderer.render(sim);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

void bootstrap();
