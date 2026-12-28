import { RunnerGame } from './game';

function getEl<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required DOM element: #${id}`);
  }
  return el as T;
}

function boot(): void {
  const game = new RunnerGame({
    stage: getEl<HTMLElement>('game-stage'),
    canvas: getEl<HTMLCanvasElement>('game-canvas'),
    titleScreen: getEl<HTMLElement>('screen-title'),
    howtoModal: getEl<HTMLElement>('modal-howto'),
    hud: getEl<HTMLElement>('game-hud'),
    controls: getEl<HTMLElement>('game-controls'),
    countdownOverlay: getEl<HTMLElement>('overlay-countdown'),
    countdownNumber: getEl<HTMLElement>('countdown-number'),
    cutinOverlay: getEl<HTMLElement>('overlay-cutin'),
    cutinBand: getEl<HTMLElement>('cutin-band'),
    cutinStreaks: getEl<HTMLElement>('cutin-streaks'),
    pauseModal: getEl<HTMLElement>('modal-pause'),
    goalScreen: getEl<HTMLElement>('screen-goal'),
    timeupScreen: getEl<HTMLElement>('screen-timeup'),
    titleBestWrap: getEl<HTMLElement>('title-best-wrap'),
    titleBestValue: getEl<HTMLElement>('title-best-value'),
    hudTime: getEl<HTMLElement>('hud-time'),
    hudDist: getEl<HTMLElement>('hud-dist'),
    hudProgressFill: getEl<HTMLElement>('hud-progress-fill'),
    hudProgressRunner: getEl<HTMLElement>('hud-progress-runner'),
    hudStatusBadge: getEl<HTMLElement>('hud-status-badge'),
    btnStart: getEl<HTMLButtonElement>('btn-start'),
    btnHowto: getEl<HTMLButtonElement>('btn-howto'),
    btnHowtoClose: getEl<HTMLButtonElement>('btn-howto-close'),
    btnPause: getEl<HTMLButtonElement>('btn-pause'),
    btnResume: getEl<HTMLButtonElement>('btn-resume'),
    btnPauseRetry: getEl<HTMLButtonElement>('btn-pause-retry'),
    btnPauseTitle: getEl<HTMLButtonElement>('btn-pause-title'),
    btnLeft: getEl<HTMLButtonElement>('btn-left'),
    btnJump: getEl<HTMLButtonElement>('btn-jump'),
    btnRight: getEl<HTMLButtonElement>('btn-right'),
    btnSpecial: getEl<HTMLButtonElement>('btn-special'),
    specialTitle: getEl<HTMLElement>('special-title'),
    specialDuration: getEl<HTMLElement>('special-duration'),
    specialPct: getEl<HTMLElement>('special-pct'),
    specialGainPop: getEl<HTMLElement>('special-gain-pop'),
    btnGoalRetry: getEl<HTMLButtonElement>('btn-goal-retry'),
    btnGoalTitle: getEl<HTMLButtonElement>('btn-goal-title'),
    btnTimeupRetry: getEl<HTMLButtonElement>('btn-timeup-retry'),
    btnTimeupTitle: getEl<HTMLButtonElement>('btn-timeup-title'),
    goalTimeValue: getEl<HTMLElement>('goal-time-value'),
    goalBestValue: getEl<HTMLElement>('goal-best-value'),
    goalNewRecord: getEl<HTMLElement>('goal-new-record'),
    timeupRemainValue: getEl<HTMLElement>('timeup-remain-value'),
  });

  window.game = game.getHandle();
  game.startLoop();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
