export type NoteType = 'tap' | 'up' | 'down' | 'left' | 'right';

export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type NoteSide = 'center' | 'left' | 'right';

export type GamePhase =
  | 'title'
  | 'countdown'
  | 'playing'
  | 'round_clear'
  | 'result';

export interface DifficultyInfo {
  id: Difficulty;
  label: string;
  shortDesc: string;
  ruleSummary: string;
  roundDescs: readonly [string, string, string];
  accentColor: number;
  accentHex: string;
}

export const DIFFICULTIES: readonly Difficulty[] = [
  'beginner',
  'intermediate',
  'advanced',
];

export const DIFFICULTY_INFO: Record<Difficulty, DifficultyInfo> = {
  beginner: {
    id: 'beginner',
    label: '初級',
    shortDesc: 'シングル 1〜8',
    ruleSummary: '3回勝負！1→8を素早くつなごう（全タップ→矢印2→3個）',
    roundDescs: ['全部タップ（●×8）', '矢印2個ミックス', '矢印3個ミックス'],
    accentColor: 0xff59ab,
    accentHex: '#ff75be',
  },
  intermediate: {
    id: 'intermediate',
    label: '中級',
    shortDesc: '虹ペア 2/3/4組',
    ruleSummary: '3回勝負！虹ラインの左右ペアを2本指で同時入力（250ms以内）',
    roundDescs: ['虹ペア2組ミックス', '虹ペア3組ミックス', '虹ペア4組ミックス'],
    accentColor: 0xffb833,
    accentHex: '#ffd166',
  },
  advanced: {
    id: 'advanced',
    label: '上級',
    shortDesc: '左右独立 各1〜8',
    ruleSummary: '3回勝負！左ピンク＆右水色の独立1〜8を両方クリアで停止！',
    roundDescs: ['左右独立（矢印2×2）', '左右独立（矢印3×2）', '左右独立（矢印4×2）'],
    accentColor: 0x38d9ff,
    accentHex: '#5ce6ff',
  },
};

export interface RoundNote {
  id: number;            // unique within round
  roundIndex: number;    // 0..2
  numberInGroup: number; // 1..8
  type: NoteType;
  x: number;             // logical 540x960 stage X
  y: number;             // logical 540x960 stage Y
  cleared: boolean;
  side: NoteSide;        // 'center' (beginner/single), 'left' | 'right' (pair or advanced lane)
  isPair: boolean;       // true for intermediate rainbow-linked pairs
  lane?: 'left' | 'right'; // populated in advanced mode
}

export interface RunStats {
  difficulty: Difficulty;
  lapTimes: number[];    // 3 pure play times in seconds (rounded to 2 decimals)
  totalTimeSec: number;  // sum of 3 lap times in seconds (rounded to 2 decimals)
  mistakeCount: number;  // informational only (0 time penalty)
}

export interface DifficultyRecord {
  bestTotalSec: number | null; // shortest total time in seconds (null if no record yet)
  playCount: number;
}

export interface SaveRecord {
  beginner: DifficultyRecord;
  intermediate: DifficultyRecord;
  advanced: DifficultyRecord;
}

export interface GameHandle {
  state: {
    screen: 'title' | 'playing' | 'gameover';
    phase: GamePhase;
    difficulty: Difficulty;
    score: number;
    roundIndex: number;
    roundNumber: number;
    totalRounds: number;
    nextNumber: number;
    leftNextNumber?: number;
    rightNextNumber?: number;
    pairPending?: {
      numberInGroup: number;
      firstNoteId: number;
      elapsedMs: number;
    } | null;
    pairFailCount?: number;
    notesClearedInRound: number;
    totalNotesInRound: number;
    roundTimeSec: number;
    lapTimes: number[];
    totalTimeSec: number;
    bestTotalSec: number;
    bestByDifficulty?: Record<Difficulty, number>;
    muted: boolean;
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  selectDifficulty?(difficulty: Difficulty): void;
  startLive?(difficulty?: Difficulty): void;
  getCurrentNotes?(): Array<{
    id: number;
    numberInGroup: number;
    type: NoteType;
    x: number;
    y: number;
    cleared: boolean;
    side: NoteSide;
    isPair: boolean;
    lane?: 'left' | 'right';
  }>;
  getActiveNotes?(): Array<{
    id: number;
    roundIndex: number;
    numberInGroup: number;
    type: NoteType;
    x: number;
    y: number;
    side: NoteSide;
    isPair: boolean;
    lane?: 'left' | 'right';
  }>;
  getActiveNote?(): {
    id: number;
    roundIndex: number;
    numberInGroup: number;
    type: NoteType;
    x: number;
    y: number;
    side: NoteSide;
    isPair: boolean;
    lane?: 'left' | 'right';
  } | null;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}

export const STAGE_W = 540;
export const STAGE_H = 960;
export const TOTAL_ROUNDS = 3;
export const NOTES_PER_ROUND = 8;
export const DEFAULT_BEST_TIME_SEC = 99.0;
export const ROUND_FLICK_COUNTS: readonly number[] = [0, 2, 3];
export const INTERMEDIATE_PAIR_COUNTS: readonly number[] = [2, 3, 4];
export const ADVANCED_FLICK_COUNTS_PER_LANE: readonly number[] = [2, 3, 4];
export const PAIR_SIMULTANEOUS_WINDOW_MS = 250;

export const FONT_JP = "'IdolBody', 'Hiragino Maru Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif";
export const FONT_DISPLAY = "'IdolDisplay', 'IdolBody', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif";
