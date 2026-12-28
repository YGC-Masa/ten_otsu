import { loadState, saveState } from '@pillowfort/web-kit/platform';
import {
  DEFAULT_BEST_TIME_SEC,
  DIFFICULTIES,
  type Difficulty,
  type DifficultyRecord,
  type SaveRecord,
} from './types';

const STORAGE_KEY = 'momo_stream_reaction_records_v1';
const STORAGE_TIMEOUT_MS = 2500;

function createEmptyDiffRecord(): DifficultyRecord {
  return { bestTotalSec: null, playCount: 0 };
}

export function createDefaultRecord(): SaveRecord {
  return {
    beginner: createEmptyDiffRecord(),
    intermediate: createEmptyDiffRecord(),
    advanced: createEmptyDiffRecord(),
  };
}

export const DEFAULT_RECORD: SaveRecord = createDefaultRecord();

type RecordListener = (record: SaveRecord) => void;

interface LegacyOrCurrentRaw {
  bestTotalSec?: unknown;
  playCount?: unknown;
  beginner?: Partial<DifficultyRecord>;
  intermediate?: Partial<DifficultyRecord>;
  advanced?: Partial<DifficultyRecord>;
}

let cachedRecord: SaveRecord = createDefaultRecord();
let hydrateInFlight: Promise<SaveRecord> | null = null;
const listeners = new Set<RecordListener>();

function cloneRecord(rec: SaveRecord): SaveRecord {
  return {
    beginner: { ...rec.beginner },
    intermediate: { ...rec.intermediate },
    advanced: { ...rec.advanced },
  };
}

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.floor(value))
    : 0;
}

export function roundTimeSec(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0.01;
  return Math.max(0.01, Math.round(value * 100) / 100);
}

export function resolveBestTime(bestTotalSec: number | null | undefined): number {
  if (typeof bestTotalSec !== 'number' || !Number.isFinite(bestTotalSec) || bestTotalSec <= 0) {
    return DEFAULT_BEST_TIME_SEC;
  }
  return roundTimeSec(bestTotalSec);
}

function sanitizeBestTime(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  return roundTimeSec(value);
}

function pickBestTime(a: number | null, b: number | null): number | null {
  if (a === null) return b;
  if (b === null) return a;
  return Math.min(a, b);
}

function notifyListeners(): void {
  const snapshot = cloneRecord(cachedRecord);
  for (const listener of listeners) {
    try {
      listener(snapshot);
    } catch {
      // Never let a UI subscriber error break storage updates
    }
  }
}

/**
 * Merges incoming storage payload into cachedRecord.
 * Legacy flat records ({ bestTotalSec, playCount }) are automatically carried over
 * into `beginner` while keeping `intermediate` and `advanced` completely separate.
 */
function mergeRecordBest(incoming: LegacyOrCurrentRaw | null | undefined): boolean {
  if (!incoming || typeof incoming !== 'object') return false;

  const next = cloneRecord(cachedRecord);
  let changed = false;

  // Carry over legacy top-level record into beginner
  const legacyBest = sanitizeBestTime(incoming.bestTotalSec);
  const legacyPlays = sanitizeCount(incoming.playCount);
  if (legacyBest !== null || legacyPlays > 0) {
    const mergedBegBest = pickBestTime(next.beginner.bestTotalSec, legacyBest);
    const mergedBegPlays = Math.max(next.beginner.playCount, legacyPlays);
    if (
      mergedBegBest !== next.beginner.bestTotalSec ||
      mergedBegPlays !== next.beginner.playCount
    ) {
      next.beginner = { bestTotalSec: mergedBegBest, playCount: mergedBegPlays };
      changed = true;
    }
  }

  for (const diff of DIFFICULTIES) {
    const sub = incoming[diff];
    if (!sub || typeof sub !== 'object') continue;
    const mergedBest = pickBestTime(next[diff].bestTotalSec, sanitizeBestTime(sub.bestTotalSec));
    const mergedPlays = Math.max(next[diff].playCount, sanitizeCount(sub.playCount));
    if (
      mergedBest !== next[diff].bestTotalSec ||
      mergedPlays !== next[diff].playCount
    ) {
      next[diff] = { bestTotalSec: mergedBest, playCount: mergedPlays };
      changed = true;
    }
  }

  if (!changed) return false;
  cachedRecord = next;
  return true;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Storage operation timed out'));
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(value);
        }
      },
      (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      },
    );
  });
}

export function getCachedRecord(): SaveRecord {
  return cloneRecord(cachedRecord);
}

export function getBestTimeFor(difficulty: Difficulty): number {
  return resolveBestTime(cachedRecord[difficulty].bestTotalSec);
}

export function getBestMap(): Record<Difficulty, number> {
  return {
    beginner: resolveBestTime(cachedRecord.beginner.bestTotalSec),
    intermediate: resolveBestTime(cachedRecord.intermediate.bestTotalSec),
    advanced: resolveBestTime(cachedRecord.advanced.bestTotalSec),
  };
}

export function onRecordUpdated(listener: RecordListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function hydrateRecord(): Promise<SaveRecord> {
  if (hydrateInFlight) return hydrateInFlight;

  const task = (async (): Promise<SaveRecord> => {
    try {
      const raw = await withTimeout(
        loadState<LegacyOrCurrentRaw>(STORAGE_KEY, createDefaultRecord()),
        STORAGE_TIMEOUT_MS,
      );
      if (mergeRecordBest(raw)) {
        notifyListeners();
      }
    } catch {
      // Preserve existing cachedRecord on storage error, rejection, or timeout
    }
    return cloneRecord(cachedRecord);
  })();

  hydrateInFlight = task;
  void task.finally(() => {
    if (hydrateInFlight === task) {
      hydrateInFlight = null;
    }
  });
  return task;
}

/** Fire-and-forget background hydration that never blocks scene transitions. */
export function startBackgroundHydration(): void {
  void hydrateRecord().catch(() => undefined);
}

/**
 * Updates cached records synchronously for the given difficulty (preserving shortest total time)
 * and persists to storage in the background without ever blocking ResultScene or gameplay.
 * Unrecorded difficulties compare against DEFAULT_BEST_TIME_SEC (99.00s) without overwriting
 * any previously saved real record.
 */
export function commitRunRecord(
  difficulty: Difficulty,
  totalTimeSec: number,
): { record: SaveRecord; diffRecord: DifficultyRecord; isNewBest: boolean } {
  const safeTime = roundTimeSec(totalTimeSec);
  const prevDiff = cachedRecord[difficulty];
  const currentBest = resolveBestTime(prevDiff.bestTotalSec);
  const isNewBest = safeTime < currentBest;
  const nextDiff: DifficultyRecord = {
    bestTotalSec: isNewBest ? safeTime : prevDiff.bestTotalSec,
    playCount: prevDiff.playCount + 1,
  };
  const next = cloneRecord(cachedRecord);
  next[difficulty] = nextDiff;
  cachedRecord = next;
  notifyListeners();

  // Persist asynchronously in background; errors/timeouts are ignored safely.
  void withTimeout(saveState(STORAGE_KEY, next), STORAGE_TIMEOUT_MS).catch(() => undefined);

  return {
    record: cloneRecord(next),
    diffRecord: { ...nextDiff },
    isNewBest,
  };
}
