export type ScreenState = 'title' | 'playing' | 'gameover';

export type GameMode = 'single' | 'five' | 'gauntlet3' | 'custom';

export type MatchPhase = 'ready' | 'waiting' | 'signal' | 'resolved';

export type RoundOutcomeType = 'win' | 'slow' | 'early' | 'timeout';

export type FeintType = 'step_lunge' | 'eye_cutin' | 'white_petals';

export type RankName = '神速' | '達人' | '剣豪' | '有段者' | '修行あるのみ';

export interface RoundResult {
  roundIndex: number; // 0-based
  opponentId: string;
  opponentName: string;
  outcome: RoundOutcomeType;
  won: boolean;
  reactionMs: number | null; // null for early press or timeout
  rank: RankName | null;
}

export interface FeintEvent {
  type: FeintType;
  triggerOffsetMs: number; // elapsed time in waiting phase
  durationMs: number;
  triggered: boolean;
}

export interface ActiveFeintVisual {
  type: FeintType;
  elapsedMs: number;
  durationMs: number;
}

export interface SlashEffectState {
  active: boolean;
  elapsedMs: number;
  durationMs: number;
  isSuccess: boolean;
  stampChar: string;
  stampSubText: string;
  reactionText: string;
  isNewBest: boolean;
}

export interface GamePublicState {
  screen: ScreenState;
  score: number;
  lives: number;
  mode: GameMode;
  phase: MatchPhase;
  round: number;
  totalRounds: number;
  wins: number;
  opponentId: string;
  opponentName: string;
  bestTimeMs: number | null;
  lastReactionMs: number | null;
  lastOutcome: RoundOutcomeType | null;
  feintActive: FeintType | null;
  player: { x: number; y: number };
}

export interface GameHandle {
  state: GamePublicState;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}

export function evaluateRank(reactionMs: number): RankName {
  if (reactionMs <= 150) return '神速';
  if (reactionMs <= 200) return '達人';
  if (reactionMs <= 250) return '剣豪';
  if (reactionMs <= 300) return '有段者';
  return '修行あるのみ';
}

export function formatSeconds(ms: number): string {
  const clamped = Math.max(0, ms);
  return `${(clamped / 1000).toFixed(3)}秒`;
}
