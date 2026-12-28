import { loadState, saveState } from '@pillowfort/web-kit/platform';

const STORAGE_KEY = 'misora_panic_slash_top5_v1';
const MAX_RECORDS = 5;

interface StoredLeaderboard {
  scores: number[];
}

let memoryFallbackScores: number[] = [];

function normalizeScores(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : -1))
    .filter((v) => v >= 0)
    .sort((a, b) => b - a)
    .slice(0, MAX_RECORDS);
}

export async function loadTopScores(): Promise<number[]> {
  try {
    const saved = await loadState<StoredLeaderboard>(STORAGE_KEY, { scores: [] });
    const parsed = normalizeScores(saved?.scores);
    if (parsed.length > 0) {
      memoryFallbackScores = [...parsed];
      return parsed;
    }
  } catch {
    // Platform storage unavailable; fall back to localStorage or memory
  }

  try {
    const raw = window.localStorage?.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = normalizeScores(JSON.parse(raw));
      if (parsed.length > 0) {
        memoryFallbackScores = [...parsed];
        return parsed;
      }
    }
  } catch {
    // localStorage unavailable (private browsing or sandboxed iframe)
  }

  return [...memoryFallbackScores];
}

export async function recordScore(newScore: number): Promise<{ topScores: number[]; isNewBest: boolean }> {
  const cleanScore = Math.max(0, Math.floor(Number.isFinite(newScore) ? newScore : 0));
  const current = await loadTopScores();
  const prevBest = current.length > 0 ? current[0] : 0;
  const isNewBest = cleanScore > prevBest && cleanScore > 0;

  const updated = [...current, cleanScore]
    .sort((a, b) => b - a)
    .slice(0, MAX_RECORDS);

  memoryFallbackScores = [...updated];

  try {
    await saveState<StoredLeaderboard>(STORAGE_KEY, { scores: updated });
  } catch {
    // Ignore storage write failure
  }

  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore localStorage failure
  }

  return { topScores: updated, isNewBest };
}
