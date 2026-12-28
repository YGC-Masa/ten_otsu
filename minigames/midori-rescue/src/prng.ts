import type { Difficulty, GameMode } from './types';

/**
 * Deterministic 128-bit string hash (cyrb128) that preserves leading zeros,
 * empty vs "0" distinction, and all UTF-8 characters identically across devices.
 */
function cyrb128(str: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < str.length; i++) {
    const k = str.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
}

export interface DeterministicRng {
  /** Returns float in [0, 1) */
  next(): number;
  /** Returns integer in [min, max] inclusive */
  int(min: number, max: number): number;
  /** Picks a random element from non-empty array */
  pick<T>(arr: readonly T[]): T;
  /** Returns a shuffled copy */
  shuffle<T>(arr: readonly T[]): T[];
}

/**
 * Mulberry32 deterministic PRNG seeded from a 32-bit unsigned integer.
 */
export function createMulberry32(seed32: number): DeterministicRng {
  let a = seed32 >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(min: number, max: number): number {
      return min + Math.floor(next() * (max - min + 1));
    },
    pick<T>(arr: readonly T[]): T {
      return arr[Math.floor(next() * arr.length)];
    },
    shuffle<T>(arr: readonly T[]): T[] {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

/**
 * Initializes an isolated deterministic PRNG strictly per (seed, mode, difficulty, questionIndex).
 * Completely separated from VFX/animation RNG so animations never alter puzzle generation.
 */
export function createQuestionRng(
  seed: string,
  mode: GameMode,
  difficulty: Difficulty,
  questionIndex: number,
): DeterministicRng {
  const diffPart = mode === 'relaxed' ? difficulty : 'std';
  const key = `midori-vault-v2|seed=${seed}|mode=${mode}|diff=${diffPart}|q=${questionIndex}`;
  const [h1, h2] = cyrb128(key);
  return createMulberry32((h1 ^ Math.imul(h2, 0x9e3779b1)) >>> 0);
}

/**
 * Initializes an isolated deterministic PRNG for seeded bag shuffles per (seed, mode, difficulty, bagKey).
 * Independent of player actions, resets, hints, or VFX RNG.
 */
export function createBagRng(
  seed: string,
  mode: GameMode,
  difficulty: Difficulty,
  bagKey: string,
): DeterministicRng {
  const diffPart = mode === 'relaxed' ? difficulty : 'std';
  const key = `midori-vault-bag-v2|seed=${seed}|mode=${mode}|diff=${diffPart}|bag=${bagKey}`;
  const [h1, h2] = cyrb128(key);
  return createMulberry32((h1 ^ Math.imul(h2, 0x85ebca6b)) >>> 0);
}

/**
 * Generates a fresh 8-digit zero-padded random seed string (e.g. "04829173").
 * Used ONLY when the user leaves the SEED input blank or whitespace-only.
 */
export function generateRandom8DigitSeed(): string {
  let n: number;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    n = buf[0] % 100000000;
  } else {
    n = Math.floor(Math.random() * 100000000);
  }
  return String(n).padStart(8, '0');
}

/**
 * Resolves the active seed from the text input.
 * - Blank or whitespace-only -> fresh 8-digit string.
 * - Non-empty -> preserved verbatim (keeping leading zeros and "0").
 */
export function resolveSeedInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return generateRandom8DigitSeed();
  }
  return trimmed;
}

/**
 * Completely separate PRNG for visual effects (sparkles, steam, dust motes).
 * Never touches puzzle state or generation.
 */
let vfxState = (Date.now() ^ 0x5f3759df) >>> 0;
export function vfxRandom(): number {
  vfxState = (vfxState + 0x6d2b79f5) >>> 0;
  let t = Math.imul(vfxState ^ (vfxState >>> 15), 1 | vfxState);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
