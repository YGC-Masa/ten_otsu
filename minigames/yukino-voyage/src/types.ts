export type GameScreen = 'title' | 'countdown' | 'playing' | 'paused' | 'gameover';

export interface ScoreBreakdown {
  sunkCount: number;
  sunkScore: number;
  treasureCount: number;
  treasureScore: number;
  bossDefeatedCount: number;
  bossScore: number;
  surviveScore: number;
  totalScore: number;
  survived: boolean;
  flagshipDefeated: boolean;
  krakenDefeated: boolean;
  tCrossHits: number;
}

export interface LeaderboardEntry {
  id: string;
  score: number;
  sunk: number;
  treasures: number;
  bosses: number;
  outcome: '完走' | '制覇' | '沈没';
}

export interface RadarShipBlip {
  dx: number;
  dz: number;
  yaw: number;
  kind: 'enemy' | 'flagship' | 'kraken';
}

export interface RadarChestBlip {
  dx: number;
  dz: number;
}

export interface RadarSnapshot {
  playerYaw: number;
  camWorldYaw: number;
  fovRad: number;
  range: number;
  playerRange: number;
  enemies: RadarShipBlip[];
  chests: RadarChestBlip[];
}

export interface LockReticleSnapshot {
  visible: boolean;
  xNorm: number; // 0..1 screen X
  yNorm: number; // 0..1 screen Y
  label: string;
  isKraken: boolean;
}

export interface HudSnapshot {
  screen: GameScreen;
  countdownValue: number;
  timeLeft: number;
  hp: number;
  maxHp: number;
  sunk: number;
  treasures: number;
  score: number;
  speedKnots: number;
  salvoReloadRatio: number;
  leftInRange: boolean;
  rightInRange: boolean;
  frontInRange: boolean;
  leftTCross: boolean;
  rightTCross: boolean;
  braking: boolean;
  speedRatio: number;
  dashState: 'ready' | 'active' | 'recharging';
  dashRatio: number;
  uTurnState: 'ready' | 'active' | 'cooldown';
  uTurnCooldown: number;
  uTurnRatio: number;
  steerX: number;
  camStickX: number;
  camStickY: number;
  autoLockEnabled: boolean;
  autoLockLocked: boolean;
  lockReticle: LockReticleSnapshot;
  flagshipActive: boolean;
  flagshipHpRatio: number;
  krakenActive: boolean;
  krakenHpRatio: number;
  bannerText: string;
  tCrossBannerText: string;
  radar: RadarSnapshot;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    phase: GameScreen;
    score: number;
    lives: number;
    timeLeft: number;
    sunk: number;
    treasures: number;
    tCrossHits: number;
    enemyCount: number;
    player: {
      x: number;
      z: number;
      yaw: number;
      speed: number;
      turbo: boolean;
      braking: boolean;
      uTurning: boolean;
      uTurnCooldown: number;
      cannonRange: number;
    };
    camera: { relYaw: number; pitch: number; autoLock: boolean; lockedTarget: string | null };
    bossesSpawned: boolean;
    kraken: {
      active: boolean;
      hp: number;
      maxHp: number;
      x: number;
      z: number;
      yaw: number;
      warningActive: boolean;
    };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startVoyage(): void;
  jumpToBossPhase(): void;
  toggleAutoLock(): void;
  fireSalvoOnce(): void;
  triggerUTurn(): void;
  setBrake(active: boolean): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
