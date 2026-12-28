import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { Difficulty, PuzzleDef, PuzzleState, Substance } from './types';

export const ENDLESS_SAVE_KEY = 'midori_vault_endless_suspend_v1';
export const ENDLESS_SAVE_VERSION = 1;

const VALID_SUBSTANCES = new Set<Substance>(['gem', 'water', 'lava', 'bomb', 'stone', 'key']);
const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'normal', 'hard']);
const VALID_PENDING_ACTIONS = new Set(['next_puzzle', 'reset_puzzle', 'blocker_fail']);
const VALID_MOODS = new Set(['normal', 'success', 'fail']);

export interface SavedTravelingItem {
  substance: Substance;
  fromId: string;
  toId: string;
  t: number;
  maxT: number;
  delay: number;
  duration: number;
}

export interface BoardVisualState {
  pinPullProgress: Record<string, number>;
  traveling: SavedTravelingItem[];
  hintPinId: string | null;
}

export interface EndlessSuspendSave {
  version: number;
  mode: 'endless';
  savedAt: number;
  seed: string;
  questionNumber: number;
  difficulty: Difficulty;
  score: number;
  puzzleTime: number;
  puzzleId: string;
  puzzleState: {
    pulledPins: string[];
    contents: Record<string, Substance[]>;
    keyUnlocked: boolean;
    status: 'active' | 'won';
    gemsCollected: number;
    totalGems: number;
  };
  visualState: BoardVisualState;
  pendingAction: 'next_puzzle' | 'reset_puzzle' | 'blocker_fail' | null;
  transitionTimer: number;
  pendingBlockerImpact: { x: number; y: number } | null;
  dialogueText: string;
  dialogueMood: 'normal' | 'success' | 'fail';
  resetPulse: boolean;
}

export interface SaveWriteResult {
  ok: boolean;
  reason?: string;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function validateSaveShape(input: unknown): EndlessSuspendSave | null {
  let raw: unknown = input;
  if (typeof raw === 'string') {
    if (raw.length === 0) return null;
    try {
      raw = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!isPlainObject(raw)) return null;
  if (raw.version !== ENDLESS_SAVE_VERSION) return null;
  if (raw.mode !== 'endless') return null;
  if (typeof raw.seed !== 'string' || raw.seed.length === 0) return null;
  if (typeof raw.questionNumber !== 'number' || !Number.isInteger(raw.questionNumber) || raw.questionNumber < 1) {
    return null;
  }
  if (typeof raw.difficulty !== 'string' || !VALID_DIFFICULTIES.has(raw.difficulty as Difficulty)) {
    return null;
  }
  if (typeof raw.score !== 'number' || !Number.isInteger(raw.score) || raw.score < 0) {
    return null;
  }
  if (typeof raw.puzzleTime !== 'number' || !Number.isFinite(raw.puzzleTime) || raw.puzzleTime < 0) {
    return null;
  }
  if (!isPlainObject(raw.puzzleState)) return null;

  const ps = raw.puzzleState;
  if (!Array.isArray(ps.pulledPins) || !ps.pulledPins.every((id) => typeof id === 'string')) {
    return null;
  }
  if (!isPlainObject(ps.contents)) return null;
  const cleanContents: Record<string, Substance[]> = {};
  for (const [chamberId, items] of Object.entries(ps.contents)) {
    if (!Array.isArray(items)) return null;
    const validItems: Substance[] = [];
    for (const item of items) {
      if (typeof item !== 'string' || !VALID_SUBSTANCES.has(item as Substance)) {
        return null;
      }
      validItems.push(item as Substance);
    }
    cleanContents[chamberId] = validItems;
  }
  if (typeof ps.keyUnlocked !== 'boolean') return null;
  if (ps.status !== 'active' && ps.status !== 'won') return null;
  if (typeof ps.gemsCollected !== 'number' || !Number.isInteger(ps.gemsCollected) || ps.gemsCollected < 0) {
    return null;
  }
  if (typeof ps.totalGems !== 'number' || !Number.isInteger(ps.totalGems) || ps.totalGems < 0) {
    return null;
  }

  // Visual state (optional fields gracefully defaulted)
  const cleanPullProgress: Record<string, number> = {};
  const cleanTraveling: SavedTravelingItem[] = [];
  let hintPinId: string | null = null;
  if (isPlainObject(raw.visualState)) {
    const vs = raw.visualState;
    if (isPlainObject(vs.pinPullProgress)) {
      for (const [k, v] of Object.entries(vs.pinPullProgress)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          cleanPullProgress[k] = Math.min(1, Math.max(0, v));
        }
      }
    }
    if (Array.isArray(vs.traveling)) {
      for (const item of vs.traveling) {
        if (!isPlainObject(item)) continue;
        if (
          typeof item.substance === 'string' &&
          VALID_SUBSTANCES.has(item.substance as Substance) &&
          typeof item.fromId === 'string' &&
          typeof item.toId === 'string' &&
          typeof item.t === 'number' &&
          Number.isFinite(item.t) &&
          typeof item.maxT === 'number' &&
          Number.isFinite(item.maxT) &&
          typeof item.delay === 'number' &&
          Number.isFinite(item.delay) &&
          typeof item.duration === 'number' &&
          Number.isFinite(item.duration) &&
          item.duration > 0
        ) {
          cleanTraveling.push({
            substance: item.substance as Substance,
            fromId: item.fromId,
            toId: item.toId,
            t: Math.max(0, item.t),
            maxT: Math.min(1, Math.max(0, item.maxT)),
            delay: Math.max(0, item.delay),
            duration: item.duration,
          });
        }
      }
    }
    if (typeof vs.hintPinId === 'string') {
      hintPinId = vs.hintPinId;
    }
  }

  const pendingAction =
    typeof raw.pendingAction === 'string' && VALID_PENDING_ACTIONS.has(raw.pendingAction)
      ? (raw.pendingAction as 'next_puzzle' | 'reset_puzzle' | 'blocker_fail')
      : null;

  const transitionTimer =
    typeof raw.transitionTimer === 'number' && Number.isFinite(raw.transitionTimer) && raw.transitionTimer >= 0
      ? raw.transitionTimer
      : 0;

  let pendingBlockerImpact: { x: number; y: number } | null = null;
  if (
    isPlainObject(raw.pendingBlockerImpact) &&
    typeof raw.pendingBlockerImpact.x === 'number' &&
    Number.isFinite(raw.pendingBlockerImpact.x) &&
    typeof raw.pendingBlockerImpact.y === 'number' &&
    Number.isFinite(raw.pendingBlockerImpact.y)
  ) {
    pendingBlockerImpact = {
      x: raw.pendingBlockerImpact.x,
      y: raw.pendingBlockerImpact.y,
    };
  }

  const dialogueText = typeof raw.dialogueText === 'string' ? raw.dialogueText : '';
  const dialogueMood =
    typeof raw.dialogueMood === 'string' && VALID_MOODS.has(raw.dialogueMood)
      ? (raw.dialogueMood as 'normal' | 'success' | 'fail')
      : 'normal';

  return {
    version: ENDLESS_SAVE_VERSION,
    mode: 'endless',
    savedAt: typeof raw.savedAt === 'number' && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now(),
    seed: raw.seed,
    questionNumber: raw.questionNumber,
    difficulty: raw.difficulty as Difficulty,
    score: raw.score,
    puzzleTime: raw.puzzleTime,
    puzzleId: typeof raw.puzzleId === 'string' ? raw.puzzleId : '',
    puzzleState: {
      pulledPins: [...ps.pulledPins],
      contents: cleanContents,
      keyUnlocked: ps.keyUnlocked,
      status: ps.status,
      gemsCollected: ps.gemsCollected,
      totalGems: ps.totalGems,
    },
    visualState: {
      pinPullProgress: cleanPullProgress,
      traveling: cleanTraveling,
      hintPinId,
    },
    pendingAction,
    transitionTimer,
    pendingBlockerImpact,
    dialogueText,
    dialogueMood,
    resetPulse: Boolean(raw.resetPulse),
  };
}

function readLegacyLocalStorageSave(): EndlessSuspendSave | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const rawStr = window.localStorage.getItem(ENDLESS_SAVE_KEY);
    if (!rawStr) return null;
    return validateSaveShape(rawStr);
  } catch {
    return null;
  }
}

export async function loadEndlessSuspendSave(): Promise<EndlessSuspendSave | null> {
  try {
    const raw = await loadState<unknown>(ENDLESS_SAVE_KEY, null);
    const validated = validateSaveShape(raw);
    if (validated) return validated;
  } catch {
    // Fall through to legacy read-only localStorage check
  }
  return readLegacyLocalStorageSave();
}

export async function writeEndlessSuspendSave(save: EndlessSuspendSave): Promise<SaveWriteResult> {
  try {
    const payload = JSON.parse(JSON.stringify(save)) as EndlessSuspendSave;
    const validPayload = validateSaveShape(payload);
    if (!validPayload) {
      return { ok: false, reason: 'invalid save payload' };
    }

    await saveState(ENDLESS_SAVE_KEY, validPayload);

    // Verify persistence by reading back through the same platform storage layer
    const readBackRaw = await loadState<unknown>(ENDLESS_SAVE_KEY, null);
    const readBack = validateSaveShape(readBackRaw);
    if (
      !readBack ||
      readBack.savedAt !== validPayload.savedAt ||
      readBack.seed !== validPayload.seed ||
      readBack.questionNumber !== validPayload.questionNumber ||
      readBack.score !== validPayload.score
    ) {
      return { ok: false, reason: 'storage verification failed' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Reconstructs a live PuzzleState from a validated EndlessSuspendSave,
 * ensuring chamber IDs and pin IDs match the deterministically regenerated PuzzleDef.
 */
export function hydratePuzzleStateFromSave(
  puzzle: PuzzleDef,
  save: EndlessSuspendSave,
): PuzzleState | null {
  const validPinIds = new Set(puzzle.pins.map((p) => p.id));
  const pulledPins = new Set<string>();
  for (const pinId of save.puzzleState.pulledPins) {
    if (!validPinIds.has(pinId)) return null;
    pulledPins.add(pinId);
  }

  const contents: Record<string, Substance[]> = {};
  for (const ch of puzzle.chambers) {
    const savedList = save.puzzleState.contents[ch.id];
    if (!Array.isArray(savedList)) return null;
    contents[ch.id] = [...savedList];
  }

  return {
    pulledPins,
    contents,
    keyUnlocked: save.puzzleState.keyUnlocked,
    status: save.puzzleState.status,
    gemsCollected: save.puzzleState.gemsCollected,
    totalGems: save.puzzleState.totalGems,
  };
}
