export type GameScreen = 'title' | 'countdown' | 'playing' | 'cutin' | 'goal' | 'gameover';

export type AreaId = 'cobble' | 'roof' | 'gate';

export type ObstacleKind =
  | 'bamboo_fence'
  | 'cargo'
  | 'wall'
  | 'tall_bamboo'
  | 'roof_gap'
  | 'roof_tile'
  | 'cart';

export type RequiredAction = 'tap' | 'up' | 'down' | 'hold' | 'gap_air';

export interface ScheduledObstacle {
  id: number;
  time: number; // Scheduled arrival time at player (seconds into the 60s run)
  kind: ObstacleKind;
  area: AreaId;
  action: RequiredAction;
  cueText: string;
  gapWidth?: number; // For roof_gap
  needsAirSlash?: boolean; // Wide gap cueing mid-air tap
  tileCount?: number; // For roof_tile bursts
}

export interface RunResult {
  score: number;
  bestScore: number;
  isNewRecord: boolean;
  maxCombo: number;
  clearedCount: number;
  ougiCount: number;
  finished: boolean;
}

export interface AnimMeta {
  origin: [number, number];
  textureSize: [number, number];
  contentBox?: [number, number, number, number];
  cycleSeconds?: number;
  strideHeights?: number;
  frameRate?: number;
  frameCount?: number;
}

export interface GameStateSnapshot {
  screen: GameScreen;
  score: number;
  bestScore: number;
  combo: number;
  maxCombo: number;
  gauge: number; // 0..5
  ougiActive: boolean;
  ougiRemaining: number;
  elapsed: number; // 0..60
  area: AreaId;
  lives: number;
  player: {
    x: number;
    y: number;
    state: string;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  triggerAction?: (action: 'tap' | 'up' | 'down' | 'hold_start' | 'hold_end') => void;
  startRun?: () => void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
