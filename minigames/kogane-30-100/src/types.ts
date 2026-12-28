export type GameScreen = 'title' | 'playing' | 'gameover';

export type GameMode = 'normal30' | 'challenge100';

export type RunOutcome = 'none' | 'cleared' | 'fell';

export type ZoneId =
  | 'sunset'
  | 'neon'
  | 'starry'
  | 'clouds'
  | 'stratosphere'
  | 'deep_starry'
  | 'space';

export interface Challenge100Record {
  bestFloor: number;
  bestClearTime: number | null;
}

export interface PlatformData {
  step: number;
  x: number;
  baseX: number;
  prevX: number;
  y: number;
  baseY: number;
  prevY: number;
  deltaX: number;
  deltaY: number;
  width: number;
  height: number;
  depth: number;
  zone: ZoneId;
  isCheckpoint: boolean;
  isGoal: boolean;
  isMoonGoal: boolean;
  moveAmpX: number;
  moveSpeedX: number;
  movePhaseX: number;
  moveAmpY: number;
  moveSpeedY: number;
  movePhaseY: number;
  vx: number;
  vy: number;
}

export interface HookData {
  id: number;
  step: number;
  x: number;
  y: number;
  zone: ZoneId;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  standingStep: number;
  maxStep: number;
  checkpointStep: number;
  wireReady: boolean;
  wireActive: boolean;
  wireHookId: number | null;
  wireTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  squashX: number;
  squashY: number;
}

export type CountdownPhase = '3' | '2' | '1' | 'go' | null;

export interface PublicGameState {
  screen: GameScreen;
  mode: GameMode;
  outcome: RunOutcome;
  totalSteps: number;
  score: number;
  lives: number;
  elapsed: number;
  countdownPhase: CountdownPhase;
  countdownActive: boolean;
  step: number;
  maxStep: number;
  checkpointStep: number;
  signalBars: number;
  bestTime: number | null;
  bestFloor100: number;
  bestTime100: number | null;
  cameraBottomY: number;
  wireReady: boolean;
  targetHookId: number | null;
  player: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    onGround: boolean;
    facing: 1 | -1;
  };
}

export interface GameHandle {
  state: PublicGameState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(mode?: GameMode): void;
  restartGame(): void;
  returnToTitle(): void;
  teleportToStep(step: number): void;
  setSyntheticInput(opts: { left?: boolean; right?: boolean; moveX?: number; jump?: boolean; wire?: boolean }): void;
  getCourseInfo(): {
    mode: GameMode;
    totalSteps: number;
    stageHalfWidth: number;
    platforms: ReadonlyArray<PlatformData>;
    hooks: ReadonlyArray<HookData>;
  };
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
