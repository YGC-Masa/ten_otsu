import { loadState, saveState } from '@pillowfort/web-kit/platform';
import type { LeaderboardEntry } from './types';

const STORAGE_KEY = 'yukino_voyage_top5_v1';
let memoryFallback: LeaderboardEntry[] = [];

function sanitizeEntries(raw: unknown): LeaderboardEntry[] {
  if (!Array.isArray(raw)) return [];
  const valid: LeaderboardEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const score = Number(obj.score);
    if (!Number.isFinite(score) || score < 0) continue;
    valid.push({
      id: typeof obj.id === 'string' ? obj.id : `${Date.now()}_${Math.random()}`,
      score: Math.floor(score),
      sunk: Number.isFinite(Number(obj.sunk)) ? Math.max(0, Math.floor(Number(obj.sunk))) : 0,
      treasures: Number.isFinite(Number(obj.treasures)) ? Math.max(0, Math.floor(Number(obj.treasures))) : 0,
      bosses: Number.isFinite(Number(obj.bosses)) ? Math.max(0, Math.floor(Number(obj.bosses))) : 0,
      outcome:
        obj.outcome === '制覇' || obj.outcome === '沈没' || obj.outcome === '完走'
          ? obj.outcome
          : '完走',
    });
  }
  valid.sort((a, b) => b.score - a.score);
  return valid.slice(0, 5);
}

function readLocalStorageSafe(): LeaderboardEntry[] | null {
  try {
    const text = window.localStorage?.getItem(STORAGE_KEY);
    if (!text) return null;
    return sanitizeEntries(JSON.parse(text));
  } catch {
    return null;
  }
}

function writeLocalStorageSafe(entries: LeaderboardEntry[]): void {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore SecurityError / quota errors; in-memory fallback stays active.
  }
}

export async function loadTop5(): Promise<LeaderboardEntry[]> {
  try {
    const loaded = await loadState<LeaderboardEntry[]>(STORAGE_KEY, []);
    const clean = sanitizeEntries(loaded);
    if (clean.length > 0) {
      memoryFallback = clean;
      writeLocalStorageSafe(clean);
      return clean;
    }
  } catch {
    // Fall through to localStorage / memory fallback
  }
  const local = readLocalStorageSafe();
  if (local && local.length > 0) {
    memoryFallback = local;
    return local;
  }
  return [...memoryFallback];
}

export async function recordRunToTop5(entry: LeaderboardEntry): Promise<LeaderboardEntry[]> {
  const current = await loadTop5();
  const merged = sanitizeEntries([...current, entry]);
  memoryFallback = merged;
  writeLocalStorageSafe(merged);
  try {
    await saveState(STORAGE_KEY, merged);
  } catch {
    // Safe fallback already updated
  }
  return merged;
}
