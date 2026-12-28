import { loadState, saveState } from '@pillowfort/web-kit/platform';

const STORAGE_KEY = 'misora_setsuna_best_time_ms_v1';

interface SavedRecord {
  bestTimeMs: number | null;
}

function readLocalFallback(): number | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed > 0 && parsed < 60000) {
      return Math.round(parsed);
    }
  } catch {
    // Storage unavailable or blocked; continue gracefully.
  }
  return null;
}

function writeLocalFallback(ms: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, String(Math.round(ms)));
  } catch {
    // Storage unavailable or blocked; continue gracefully.
  }
}

export async function loadBestTimeMs(): Promise<number | null> {
  const localBest = readLocalFallback();
  try {
    const saved = await loadState<SavedRecord>(STORAGE_KEY, { bestTimeMs: null });
    const platformBest =
      saved && typeof saved === 'object' && Number.isFinite(saved.bestTimeMs) && (saved.bestTimeMs as number) > 0
        ? Math.round(saved.bestTimeMs as number)
        : null;

    if (platformBest !== null && localBest !== null) {
      return Math.min(platformBest, localBest);
    }
    return platformBest ?? localBest;
  } catch {
    return localBest;
  }
}

export async function saveBestTimeMs(ms: number): Promise<void> {
  if (!Number.isFinite(ms) || ms <= 0) return;
  const rounded = Math.round(ms);
  writeLocalFallback(rounded);
  try {
    await saveState<SavedRecord>(STORAGE_KEY, { bestTimeMs: rounded });
  } catch {
    // Storage unavailable or blocked; continue gracefully.
  }
}
