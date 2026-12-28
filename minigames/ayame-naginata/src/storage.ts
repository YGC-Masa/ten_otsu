import { loadState, saveState } from '@pillowfort/web-kit/platform';

const BEST_SCORE_KEY = 'ayame_naginata_best_score';

let cachedBestScore = 0;
let hydrationStarted = false;
const listeners = new Set<(best: number) => void>();

/**
 * Starts non-blocking background hydration of the personal best score.
 * Never blocks game startup!
 */
export function hydrateBestScoreInBackground(): void {
  if (hydrationStarted) return;
  hydrationStarted = true;

  loadState<number>(BEST_SCORE_KEY, 0)
    .then((val) => {
      const clean = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
      if (clean > cachedBestScore) {
        cachedBestScore = clean;
        listeners.forEach((cb) => cb(cachedBestScore));
      }
    })
    .catch(() => {
      // Ignore storage errors gracefully
    });
}

export function getBestScore(): number {
  return cachedBestScore;
}

export function onBestScoreChange(cb: (best: number) => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/**
 * Updates cached best score immediately and persists asynchronously without blocking.
 * Returns true if this score is a new personal record (> previous best and > 0).
 */
export function recordRunScore(score: number): { isNewRecord: boolean; bestScore: number } {
  const cleanScore = Math.max(0, Math.floor(score));
  const isNewRecord = cleanScore > 0 && cleanScore > cachedBestScore;
  if (isNewRecord) {
    cachedBestScore = cleanScore;
    listeners.forEach((cb) => cb(cachedBestScore));
    saveState(BEST_SCORE_KEY, cachedBestScore).catch(() => {});
  }
  return { isNewRecord, bestScore: cachedBestScore };
}
