export type GameScreen = 'title' | 'playing' | 'gameover';
export type GameMode = 1 | 3;
export type HitPart = 'heart' | 'apple' | 'head' | 'torso' | 'miss';
export type MountType = 'flat' | 'hill' | 'tower';

export const HIT_PART_LABELS: Record<HitPart, string> = {
  heart: 'ハート',
  apple: 'リンゴ',
  head: '頭',
  torso: '胴体',
  miss: '外れ',
};

export const HIT_PART_BASE_POINTS: Record<HitPart, number> = {
  heart: 120,
  apple: 80,
  head: 50,
  torso: 30,
  miss: 0,
};

export interface PendulumConfig {
  /** Suspension arm length from overhead pivot to scarecrow base (meters) */
  armLength: number;
  /** Maximum swing angle from vertical (radians) */
  maxAngleRad: number;
  /** Full oscillation period (seconds) */
  periodSec: number;
  /** Initial phase offset (radians) */
  phaseRad: number;
}

export interface ScarecrowConfig {
  id: number;
  angleDeg: number;
  distanceM: number;
  scale: number;
  elevationY: number;
  mountType: MountType;
  pendulum?: PendulumConfig;
}

export interface WindState {
  /** World-space direction the wind is blowing TOWARD (radians; 0 = -Z, +PI/2 = +X) */
  directionRad: number;
  /** Wind speed in m/s */
  speedMs: number;
  /** World-space horizontal velocity vector X (m/s) */
  vx: number;
  /** World-space horizontal velocity vector Z (m/s) */
  vz: number;
}

export interface ShotRecord {
  shotIndex: number;
  part: HitPart;
  distanceM: number | null;
  scale: number | null;
  baseMultiplier: number | null;
  pendulumMultiplier: number;
  scoreMultiplier: number | null;
  isPendulum: boolean;
  elevationM: number | null;
  basePoints: number;
  points: number;
  tension: number;
}

export interface TargetDebugInfo {
  id: number;
  angleDeg: number;
  distanceM: number;
  scale: number;
  elevationY: number;
  isPendulum: boolean;
  scoreMultiplier: number;
  heartWorldPos: { x: number; y: number; z: number } | null;
  aimCenter: { x: number; y: number; z: number };
}

export interface GameStateSnapshot {
  screen: GameScreen;
  mode: GameMode;
  score: number;
  lives: number;
  arrowsRemaining: number;
  shotsTaken: number;
  zoom: number;
  focus: boolean;
  focusRemainingSec: number;
  focusUsed: boolean;
  wind: WindState;
  drawTension: number;
  isArrowFlying: boolean;
  arrowCamActive: boolean;
  arrowCamPhase: 'idle' | 'flying' | 'linger';
  heartLookbackActive: boolean;
  arrowCamPanProgress: number;
  meteorActive: boolean;
  heartCutinActive: boolean;
  heartCutinPhase: 'idle' | 'in' | 'hold' | 'out';
  heartCutinImage: string | null;
  yozoraVisible: boolean;
  yozoraPhase: string;
  pendulumTime: number;
  targetCount: number;
  player: {
    yaw: number;
    pitch: number;
    reticleX: number;
    reticleY: number;
  };
  shots: ShotRecord[];
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startMode(mode: GameMode): void;
  fireAtTension(tension: number): boolean;
  setAim(yaw: number, pitch: number, reticleX?: number, reticleY?: number): void;
  setZoom(zoom: number): void;
  setDrawTension(tension: number): void;
  activateFocus(): boolean;
  toggleFocus(): void;
  setWind(speedMs: number, directionRad: number): void;
  getTargets(): TargetDebugInfo[];
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
