import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { LiveScene } from './scenes/LiveScene';
import { ResultScene } from './scenes/ResultScene';
import { TitleScene } from './scenes/TitleScene';
import { DEFAULT_BEST_TIME_SEC, NOTES_PER_ROUND, STAGE_H, STAGE_W, TOTAL_ROUNDS } from './types';

// Prevent iOS Safari scroll, pinch-zoom, double-tap zoom, and long-press context menu
function installMobileTouchGuards(): void {
  const prevent = (e: Event): void => {
    e.preventDefault();
  };

  document.addEventListener('gesturestart', prevent, { passive: false });
  document.addEventListener('gesturechange', prevent, { passive: false });
  document.addEventListener('gestureend', prevent, { passive: false });
  document.addEventListener('contextmenu', prevent, { passive: false });

  document.addEventListener(
    'touchmove',
    (e: TouchEvent) => {
      e.preventDefault();
    },
    { passive: false },
  );

  // Prevent iOS double-tap zoom
  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e: TouchEvent) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false },
  );
}

installMobileTouchGuards();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: STAGE_W,
  height: STAGE_H,
  backgroundColor: '#190a2e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  input: {
    activePointers: 8,
  },
  render: {
    antialias: true,
    mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
  },
  scene: [BootScene, TitleScene, LiveScene, ResultScene],
};

const game = new Phaser.Game(config);

// Handle WebGL context loss gracefully
game.events.once('ready', () => {
  const canvas = game.canvas;
  if (canvas) {
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });
  }
});

// Expose typed deterministic debug/playtest handle on window.game
window.game = {
  state: {
    screen: 'title',
    phase: 'title',
    difficulty: 'beginner',
    score: 0,
    roundIndex: 0,
    roundNumber: 1,
    totalRounds: TOTAL_ROUNDS,
    nextNumber: 1,
    notesClearedInRound: 0,
    totalNotesInRound: NOTES_PER_ROUND,
    roundTimeSec: 0,
    lapTimes: [],
    totalTimeSec: 0,
    bestTotalSec: DEFAULT_BEST_TIME_SEC,
    bestByDifficulty: {
      beginner: DEFAULT_BEST_TIME_SEC,
      intermediate: DEFAULT_BEST_TIME_SEC,
      advanced: DEFAULT_BEST_TIME_SEC,
    },
    muted: false,
  },
  sim(seconds: number): void {
    const active = game.scene.getScenes(true);
    const live = active.find((s) => s.scene.key === 'LiveScene') as LiveScene | undefined;
    if (live) {
      live.simAdvance(seconds);
    } else {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        game.step(performance.now(), 1000 / 60);
      }
    }
  },
  pause(): void {
    game.loop.sleep();
  },
  resume(): void {
    game.loop.wake();
  },
};
