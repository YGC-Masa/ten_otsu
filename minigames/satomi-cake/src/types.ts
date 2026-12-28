export type GamePhase =
  | 'title'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'goal'
  | 'timeup';

export type LaneIndex = -1 | 0 | 1;

export type ObstacleKind =
  | 'crate'
  | 'puddle'
  | 'sign'
  | 'cat'
  | 'dog'
  | 'pigeon'
  | 'crow'
  | 'ojisan'
  | 'soba_bike';

export interface Obstacle {
  id: number;
  lane: LaneIndex;
  lanePos: number; // continuous lane position (-1..1, or outside road when yielding)
  homeLane: LaneIndex;
  targetLane: LaneIndex;
  z: number; // distance ahead of player in meters (0 = at player)
  spawnZ: number;
  kind: ObstacleKind;
  approachSpeed: number; // m/s moving toward player (0 for static)
  animPhase: number;
  hit: boolean;
  clearedInAir: boolean; // true while player jumped over in same lane inside hit window
  jumpCleared: boolean; // true once +25% jump bonus has been awarded
  yielding: boolean; // true when living obstacle steps aside during Satomi's Serious Mode
  yieldDir: -1 | 1;
  dogSwitched: boolean;
  dogSwitchProgress: number;
  ojisanFeintDir: -1 | 1;
  pigeonStartLane: number;
  pigeonEndLane: number;
}

export interface RecoveryMark {
  id: number;
  lane: LaneIndex;
  z: number;
  collected: boolean;
  pulsePhase: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  stroke: string;
  life: number;
  maxLife: number;
}

export interface FlyingObstacle {
  lane: number;
  z: number;
  kind: ObstacleKind;
  vx: number;
  vy: number;
  vz: number;
  y: number;
  rot: number;
  vrot: number;
  alpha: number;
}

export interface HandballEffect {
  active: boolean;
  z: number;
  spin: number;
  rings: Array<{ z: number; radius: number; alpha: number }>;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface PlayerState {
  lane: LaneIndex;
  visualLane: number;
  jumpHeight: number; // meters (0 = ground)
  jumpVel: number;
  isJumping: boolean;
  stunTimer: number;
  invincibleTimer: number;
  boostTimer: number;
  runCycle: number;
  hitFlashTimer: number;
}

export type CutinExpression = 'expectation' | 'determined' | 'shy' | 'smile';

export type SpecialStockStage = 0 | 1 | 2 | 3;

export interface GameStateSnapshot {
  screen: 'title' | 'playing' | 'gameover';
  phase: GamePhase;
  score: number;
  lives: number;
  distance: number;
  remainingDistance: number;
  timeRemaining: number;
  elapsedTime: number;
  bestTime: number | null;
  specialUsed: boolean;
  specialGauge: number;
  specialGaugeMax: number;
  specialStockStages: SpecialStockStage;
  specialActivatableDuration: number;
  activeBoostStage: SpecialStockStage;
  specialActivations: number;
  cutinActive: boolean;
  cutinTimer: number;
  cutinExpression: CutinExpression;
  cutinHistory: CutinExpression[];
  cutinQueueRemaining: CutinExpression[];
  handballActive: boolean;
  isPaused: boolean;
  loadedAssets: Record<string, boolean>;
  player: {
    x: number;
    y: number;
    lane: LaneIndex;
    isJumping: boolean;
    stunTimer: number;
    invincibleTimer: number;
    boostTimer: number;
  };
  obstacleCount: number;
  recoveryMarkCount: number;
  seenObstacleKinds: ObstacleKind[];
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startRun(): void;
  triggerSpecial(): boolean;
  moveLane(delta: -1 | 1): boolean;
  jump(): boolean;
  goToTitle(): void;
  debugForceGoal(elapsed?: number): void;
  debugForceTimeUp(): void;
  debugTriggerCutin(expr?: CutinExpression): boolean;
  debugSetSpecialGauge(value: number): void;
  debugAddSpecialGauge(amount?: number, source?: 'jump' | 'mark'): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
