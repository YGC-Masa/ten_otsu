import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { BestTimesMap, DifficultyId } from './types';

const STORAGE_KEY = 'ai_bookshelf_best_times_v1';

const DEFAULT_BESTS: BestTimesMap = {
  beginner: null,
  intermediate: null,
  advanced: null,
  super: null,
  chaos: null,
};

const DIFF_IDS: DifficultyId[] = ['beginner', 'intermediate', 'advanced', 'super', 'chaos'];

export async function loadBestTimes(): Promise<BestTimesMap> {
  const raw = await loadState<Partial<BestTimesMap>>(STORAGE_KEY, DEFAULT_BESTS);
  const result: BestTimesMap = { ...DEFAULT_BESTS };
  if (raw && typeof raw === 'object') {
    for (const id of DIFF_IDS) {
      const val = raw[id];
      if (typeof val === 'number' && Number.isFinite(val) && val > 0 && val < 3600000) {
        result[id] = val;
      }
    }
  }
  return result;
}

export async function saveBestTime(
  current: BestTimesMap,
  id: DifficultyId,
  elapsedMs: number,
): Promise<{ bests: BestTimesMap; isNewRecord: boolean }> {
  const rounded = Math.max(10, Math.round(elapsedMs));
  const prev = current[id];
  const isNewRecord = prev === null || rounded < prev;
  if (!isNewRecord) {
    return { bests: current, isNewRecord: false };
  }
  const updated: BestTimesMap = { ...current, [id]: rounded };
  try {
    await saveState(STORAGE_KEY, updated);
  } catch {
    // Platform storage wrapper already falls back to localStorage; ignore if unavailable.
  }
  return { bests: updated, isNewRecord: true };
}

export function formatTime(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) {
    return '--.--';
  }
  const clamped = Math.max(0, ms);
  const seconds = clamped / 1000;
  if (seconds < 10) {
    return `0${seconds.toFixed(2)}`;
  }
  return seconds.toFixed(2);
}
