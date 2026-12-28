import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { STORAGE_KEY_BEST_TIME } from './constants';

interface BestTimeRecord {
  bestTime: number | null;
}

export function readBestTimeSync(): number | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_BEST_TIME);
    if (!raw) return null;
    const val = Number(raw);
    if (Number.isFinite(val) && val > 0 && val <= 60) {
      return val;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

export async function loadBestTime(): Promise<number | null> {
  const localVal = readBestTimeSync();
  try {
    const remote = await loadState<BestTimeRecord>(STORAGE_KEY_BEST_TIME, {
      bestTime: localVal,
    });
    const remoteVal =
      remote && typeof remote.bestTime === 'number' && Number.isFinite(remote.bestTime)
        ? remote.bestTime
        : null;
    if (localVal !== null && remoteVal !== null) {
      return Math.min(localVal, remoteVal);
    }
    return remoteVal ?? localVal;
  } catch {
    return localVal;
  }
}

export function saveBestTime(seconds: number): void {
  const rounded = Math.round(seconds * 100) / 100;
  try {
    window.localStorage.setItem(STORAGE_KEY_BEST_TIME, rounded.toFixed(2));
  } catch {
    // Ignore storage errors
  }
  void saveState<BestTimeRecord>(STORAGE_KEY_BEST_TIME, { bestTime: rounded }).catch(() => {
    // Ignore remote save failures
  });
}
