export type GameMode = 'challenge60' | 'relaxed' | 'endless';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type ScreenState = 'title' | 'countdown' | 'playing' | 'gameover';

export type ChamberRole = 'normal' | 'chest' | 'drain' | 'keyhole';

export type Substance = 'gem' | 'water' | 'lava' | 'bomb' | 'stone' | 'key';

export type OpeningRole =
  | 'drain_hazard'
  | 'cool_lava'
  | 'unlock_key'
  | 'bypass_open'
  | 'deliver_gem'
  | 'linked_prep';

export type SolutionPattern =
  | 'cool_then_deliver'
  | 'drain_then_deliver'
  | 'bypass_detour'
  | 'key_unlock_route'
  | 'multi_gem_sequence'
  | 'linked_sync'
  | 'drain_then_cool'
  | 'cool_then_key'
  | 'key_then_drain'
  | 'linked_hazard_clear'
  | 'dual_cool_cascade'
  | 'gem_first_then_clear';

export interface ChamberDef {
  id: string;
  /** Normalized board coordinates in [0, 1] x [0, 1] */
  x: number;
  y: number;
  w: number;
  h: number;
  role: ChamberRole;
  /** Optional polygonal bevel style */
  shape?: 'rect' | 'funnel' | 'hex';
}

export interface ChuteDef {
  id: string;
  from: string;
  to: string;
  /** Pin ID that blocks this chute, or null if no pin */
  pinId: string | null;
  /** If true, this chute is sealed until a key reaches a keyhole chamber */
  lockedByKey?: boolean;
  /** Optional deterministic tie-break priority (lower wins) for mirror-invariant solid routing */
  priority?: number;
  /** Width in normalized board units */
  width?: number;
}

export interface PinDef {
  id: string;
  /** Chute IDs blocked by this pin */
  chuteIds: string[];
  /** Optional linked pin group ID: pulling any pin in the group pulls all pins in the group */
  linkGroup?: string;
  /** Visual placement: pin shaft goes across its primary chute */
  side: 'left' | 'right';
  /** Optional position fraction along chute (0.25..0.75, default 0.48) */
  tPos?: number;
}

export interface MovingBlockerDef {
  id: string;
  /** Chute ID that this blocker patrols across */
  chuteId: string;
  /** Fraction along the chute (0..1) where the horizontal rail crosses */
  tPos: number;
  /** Half-width of the horizontal patrol rail in normalized board coordinates */
  railHalfWidth: number;
  /** Half-width of the solid blocker body in normalized board coordinates */
  blockHalfWidth: number;
  /** Height of the blocker body in normalized board coordinates */
  blockHeight: number;
  /** Full back-and-forth cycle period in seconds (SEED-deterministic) */
  period: number;
  /** Initial phase in [0, 1) at puzzleTime = 0 (SEED-deterministic) */
  initialPhase: number;
}

export interface PuzzleDef {
  id: string;
  templateName: string;
  archetypeId: string;
  isomorphismSig: string;
  openingRole: OpeningRole;
  solutionPattern: SolutionPattern;
  chambers: ChamberDef[];
  chutes: ChuteDef[];
  pins: PinDef[];
  /** Initial contents per chamber id */
  initialContents: Record<string, Substance[]>;
  /** Verified optimal solution pin sequence */
  solution: string[];
  /** Hint text tailored to the puzzle's main gimmick */
  gimmickHint: string;
  /** Optional short 1-line rule explanation shown above the board for special mechanics */
  ruleBanner?: string;
  /** True for large multi-tier hard maps that expand vertically */
  isLargeMap?: boolean;
  /** Periodic horizontal moving obstacle blocks (used on hard puzzles) */
  blockers?: MovingBlockerDef[];
}

export interface PuzzleState {
  pulledPins: Set<string>;
  contents: Record<string, Substance[]>;
  keyUnlocked: boolean;
  status: 'active' | 'won' | 'lost';
  failReason?:
    | 'lava_gem'
    | 'lava_chest'
    | 'bomb_gem'
    | 'bomb_chest'
    | 'gem_drain'
    | 'key_lost'
    | 'blocker_hit';
  gemsCollected: number;
  totalGems: number;
}

export interface FlowEvent {
  type:
    | 'pin_pull'
    | 'move'
    | 'cool_steam'
    | 'explode'
    | 'gem_collect'
    | 'key_unlock'
    | 'fail';
  pinIds?: string[];
  substance?: Substance;
  from?: string;
  to?: string;
  chuteId?: string;
  chamberId?: string;
  failReason?: PuzzleState['failReason'];
}

export interface TransitionResult {
  nextState: PuzzleState;
  events: FlowEvent[];
}

export interface SaveRecords {
  best60: number;
  bestEndless: number;
  bestRelaxed: number;
}

export interface GameHandle {
  state: {
    screen: ScreenState;
    mode: GameMode;
    difficulty: Difficulty;
    seed: string;
    score: number;
    lives: number;
    questionNumber: number;
    timeRemaining: number;
    puzzleTime: number;
    puzzleStatus: PuzzleState['status'];
    pulledPins: string[];
    availablePins: string[];
    pinNumberMap: Record<number, string>;
    solution: string[];
    archetypeId: string;
    isomorphismSig: string;
    openingRole: string;
    solutionPattern: string;
    ruleBanner: string;
    keyUnlocked: boolean;
    isLargeMap: boolean;
    blockerCount: number;
    hasEndlessSave?: boolean;
    endlessSaveHydrated?: boolean;
    contents?: Record<string, Substance[]>;
    travelingCount?: number;
    player: { x: number; y: number };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  pullPin(pinId: string): boolean;
  startMode(mode: GameMode, seed?: string, difficulty?: Difficulty): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
