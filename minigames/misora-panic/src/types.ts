export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;
export const ROUND_DURATION = 60;
export const COUNTDOWN_DURATION = 3;
export const FRENZY_START_REMAINING = 10;

export type ScreenPhase = 'title' | 'playing' | 'gameover';
export type PlaySubState = 'countdown' | 'active' | 'paused';

export type TargetKind =
  | 'pineapple'
  | 'banana_bunch'
  | 'watermelon'
  | 'apple'
  | 'bamboo'
  | 'makiwara'
  | 'bomb'
  | 'omamori';

export interface TargetConfig {
  kind: TargetKind;
  label: string;
  points: number; // positive for targets, negative for hazards
  isHazard: boolean;
  drawWidth: number;
  drawHeight: number;
  hitRadius: number;
  crossSectionOuter: string;
  crossSectionInner: string;
  particleColors: string[];
  particleStyle: 'juice' | 'wood' | 'straw' | 'banana' | 'hazard';
}

export const TARGET_CONFIGS: Record<TargetKind, TargetConfig> = {
  pineapple: {
    kind: 'pineapple',
    label: 'パイナップル',
    points: 200,
    isHazard: false,
    drawWidth: 96,
    drawHeight: 158,
    hitRadius: 56,
    crossSectionOuter: '#d98a18',
    crossSectionInner: '#ffe96b',
    particleColors: ['#ffe45e', '#ffb703', '#fff4a3', '#52b788'],
    particleStyle: 'juice',
  },
  banana_bunch: {
    kind: 'banana_bunch',
    label: '房バナナ',
    points: 200,
    isHazard: false,
    drawWidth: 132,
    drawHeight: 132,
    hitRadius: 58,
    crossSectionOuter: '#f2c922',
    crossSectionInner: '#fff8cf',
    particleColors: ['#ffe44d', '#fff6b8', '#f5b800'],
    particleStyle: 'banana',
  },
  watermelon: {
    kind: 'watermelon',
    label: '縞スイカ',
    points: 100,
    isHazard: false,
    drawWidth: 118,
    drawHeight: 118,
    hitRadius: 54,
    crossSectionOuter: '#2d7a36',
    crossSectionInner: '#ff3b4e',
    particleColors: ['#ff3b4e', '#ff6b7a', '#d90429', '#2b9348'],
    particleStyle: 'juice',
  },
  apple: {
    kind: 'apple',
    label: '赤リンゴ',
    points: 100,
    isHazard: false,
    drawWidth: 96,
    drawHeight: 96,
    hitRadius: 46,
    crossSectionOuter: '#c9182b',
    crossSectionInner: '#fff5d6',
    particleColors: ['#ff4d5a', '#fff1cc', '#d90429'],
    particleStyle: 'juice',
  },
  bamboo: {
    kind: 'bamboo',
    label: '青竹',
    points: 100,
    isHazard: false,
    drawWidth: 74,
    drawHeight: 148,
    hitRadius: 50,
    crossSectionOuter: '#3c8d30',
    crossSectionInner: '#e7f0c3',
    particleColors: ['#69b34c', '#c8e096', '#2f6f24', '#eef5cf'],
    particleStyle: 'wood',
  },
  makiwara: {
    kind: 'makiwara',
    label: '巻藁',
    points: 100,
    isHazard: false,
    drawWidth: 76,
    drawHeight: 148,
    hitRadius: 52,
    crossSectionOuter: '#b88b4a',
    crossSectionInner: '#f0d28b',
    particleColors: ['#e3be74', '#c99b4f', '#f5dfa6', '#9e7438'],
    particleStyle: 'straw',
  },
  bomb: {
    kind: 'bomb',
    label: '爆弾',
    points: -300,
    isHazard: true,
    drawWidth: 102,
    drawHeight: 102,
    hitRadius: 43,
    crossSectionOuter: '#1c1f26',
    crossSectionInner: '#ff6b1a',
    particleColors: ['#ff5400', '#ffbe0b', '#2b2d42', '#e5383b'],
    particleStyle: 'hazard',
  },
  omamori: {
    kind: 'omamori',
    label: 'お守り',
    points: -200,
    isHazard: true,
    drawWidth: 74,
    drawHeight: 136,
    hitRadius: 42,
    crossSectionOuter: '#a4161a',
    crossSectionInner: '#ffd166',
    particleColors: ['#e5383b', '#ffccd5', '#f5c84c'],
    particleStyle: 'hazard',
  },
};

export interface ActiveTarget {
  id: number;
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  hitRadius: number;
  drawWidth: number;
  drawHeight: number;
  sliced: boolean;
  spawnTime: number;
}

export interface SlicedHalf {
  kind: TargetKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  drawWidth: number;
  drawHeight: number;
  /** Slash angle in the sprite's local space */
  localCutAngle: number;
  /** +1 or -1 side of the cut line */
  side: 1 | -1;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface FlyingBanana {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  vr: number;
  scale: number;
  alpha: number;
  life: number;
  maxLife: number;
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
  rotation: number;
  vr: number;
  shape: 'drop' | 'splinter' | 'spark' | 'ring';
  gravity: number;
}

export interface FloatingCallout {
  x: number;
  y: number;
  vy: number;
  text: string;
  subText?: string;
  color: string;
  strokeColor: string;
  fontSize: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface BladePoint {
  x: number;
  y: number;
  age: number;
  maxAge: number;
}

export interface SlashFlash {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface SakuraPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  vr: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
}

export interface GameHandle {
  state: {
    screen: ScreenPhase;
    subState: PlaySubState;
    score: number;
    lives: number;
    timeLeft: number;
    countdownLeft: number;
    combo: number;
    maxCombo: number;
    slicedCount: number;
    bestScore: number;
    frenzyActive: boolean;
    cutInTimer: number;
    targetsCount: number;
    topScores: number[];
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  setTimeLeftForTest?(seconds: number): void;
  slashAllActiveForTest?(): number;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
