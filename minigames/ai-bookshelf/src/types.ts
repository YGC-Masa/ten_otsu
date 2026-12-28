export type DifficultyId = 'beginner' | 'intermediate' | 'advanced' | 'super' | 'chaos';

export type BookColor = 'indigo' | 'yellow' | 'red' | 'blue' | 'green';

export interface BookDef {
  id: string;
  label: string;
  color: BookColor;
  colorNameJa: string;
  symbol: string;
  symbolNameJa: string;
  targetIndex: number;
}

export interface TargetSegment {
  text: string;
  color: BookColor;
}

export interface DifficultyConfig {
  id: DifficultyId;
  name: string;
  shortRule: string;
  subLabel: string;
  totalBooks: number;
  deskRows: 2 | 4;
  useLowerTier: boolean;
  stackedDesk: boolean;
  targetSegments: TargetSegment[];
  books: BookDef[];
  fastThresholdMs: number;
  goodThresholdMs: number;
}

export type GamePhase =
  | 'title'
  | 'intro_tidy'
  | 'intro_crash'
  | 'countdown'
  | 'playing'
  | 'result';

export type BestTimesMap = Record<DifficultyId, number | null>;

export interface GameHandleState {
  screen: 'title' | 'playing' | 'gameover';
  phase: GamePhase;
  difficulty: DifficultyId;
  elapsedMs: number;
  score: number;
  lives: number;
  removeCount: number;
  shelfCount: number;
  totalBooks: number;
  isSolved: boolean;
  player: { x: number; y: number };
}

export interface GameHandle {
  state: GameHandleState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startDifficulty(id: DifficultyId): void;
  flickDeskSlot(slotIndex: number): boolean;
  flickShelfIndex(shelfIndex: number): boolean;
  cycleChaosStack(stackIndex: number, dir?: -1 | 1): boolean;
  solveNextBook(): boolean;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
