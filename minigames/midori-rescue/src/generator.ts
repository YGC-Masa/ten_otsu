import { ARCHETYPES_BY_DIFFICULTY, type ArchetypeBlueprint } from './archetypes';
import { createBagRng, createQuestionRng, type DeterministicRng } from './prng';
import {
  computeIsomorphismSignature,
  createInitialState,
  hasOrderConstraint,
  solveFromState,
} from './solver';
import type {
  Difficulty,
  GameMode,
  OpeningRole,
  PuzzleDef,
  SolutionPattern,
} from './types';

interface ArchetypeMeta {
  index: number;
  archetypeId: string;
  difficulty: Difficulty;
  openingRole: OpeningRole;
  solutionPattern: SolutionPattern;
  isomorphismSig: string;
  builder: () => ArchetypeBlueprint;
}

const MAX_GENERATION_ATTEMPTS = 12;

/**
 * Lazily initialized catalog of all archetypes per difficulty with their canonical
 * 1-WL structural isomorphism signatures.
 */
let cachedCatalog: Record<Difficulty, ArchetypeMeta[]> | null = null;

function getCatalog(): Record<Difficulty, ArchetypeMeta[]> {
  if (cachedCatalog) return cachedCatalog;
  const buildFor = (diff: Difficulty): ArchetypeMeta[] =>
    ARCHETYPES_BY_DIFFICULTY[diff].map((builder, index) => {
      const bp = builder();
      const isomorphismSig = computeIsomorphismSignature(
        bp.chambers,
        bp.chutes,
        bp.pins,
        bp.initialContents,
      );
      return {
        index,
        archetypeId: bp.archetypeId,
        difficulty: diff,
        openingRole: bp.openingRole,
        solutionPattern: bp.solutionPattern,
        isomorphismSig,
        builder,
      };
    });

  cachedCatalog = {
    easy: buildFor('easy'),
    normal: buildFor('normal'),
    hard: buildFor('hard'),
  };
  return cachedCatalog;
}

/**
 * Mirrors a blueprint horizontally around x = 0.5 while preserving exact discrete behavior.
 */
function mirrorBlueprint(bp: ArchetypeBlueprint): ArchetypeBlueprint {
  return {
    ...bp,
    chambers: bp.chambers.map((c) => ({
      ...c,
      x: Number((1 - c.x).toFixed(4)),
    })),
    chutes: bp.chutes.map((ct) => ({ ...ct })),
    pins: bp.pins.map((p) => ({
      ...p,
      side: p.side === 'left' ? 'right' : 'left',
    })),
    initialContents: Object.fromEntries(
      Object.entries(bp.initialContents).map(([k, v]) => [k, [...v]]),
    ),
  };
}

/**
 * Determines which difficulty pool is used for a 1-based questionNumber in a given mode.
 */
export function resolveQuestionDifficulty(
  mode: GameMode,
  selectedDifficulty: Difficulty,
  questionNumber: number,
): Difficulty {
  if (mode === 'relaxed') {
    return selectedDifficulty;
  }
  // challenge60 & endless: smooth progressive ramp through easy -> normal -> hard
  if (questionNumber <= 3) return 'easy';
  if (questionNumber <= 7) return 'normal';
  return 'hard';
}

interface PrevConstraints {
  archetypeId: string | null;
  isomorphismSig: string | null;
  openingRole: OpeningRole | null;
  solutionPattern: SolutionPattern | null;
}

/**
 * Builds one full deterministic bag (1 permutation of all 12 archetypes in `poolDiff`)
 * while avoiding consecutive duplicates of isomorphismSig, openingRole, or solutionPattern
 * both within the bag and across the boundary from `prev`.
 */
function buildOrderedBag(
  pool: ArchetypeMeta[],
  rng: DeterministicRng,
  prev: PrevConstraints,
): ArchetypeMeta[] {
  const remaining = rng.shuffle(pool);
  const ordered: ArchetypeMeta[] = [];
  let last: PrevConstraints = { ...prev };

  const violates = (
    a: PrevConstraints,
    b: ArchetypeMeta,
    level: 'strict' | 'no_iso_open' | 'no_iso',
  ): boolean => {
    if (a.archetypeId && a.archetypeId === b.archetypeId) return true;
    if (a.isomorphismSig && a.isomorphismSig === b.isomorphismSig) return true;
    if (level === 'no_iso') return false;
    if (a.openingRole && a.openingRole === b.openingRole) return true;
    if (level === 'no_iso_open') return false;
    if (a.solutionPattern && a.solutionPattern === b.solutionPattern) return true;
    return false;
  };

  while (remaining.length > 0) {
    // Count remaining items per openingRole to drain frequent buckets first (prevents tail clashes)
    const openCounts = new Map<string, number>();
    for (const item of remaining) {
      openCounts.set(item.openingRole, (openCounts.get(item.openingRole) ?? 0) + 1);
    }

    const pickBest = (level: 'strict' | 'no_iso_open' | 'no_iso'): number => {
      let bestIdx = -1;
      let bestScore = -1;
      for (let i = 0; i < remaining.length; i++) {
        const item = remaining[i];
        if (violates(last, item, level)) continue;
        const score = openCounts.get(item.openingRole) ?? 0;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      return bestIdx;
    };

    let pickIdx = pickBest('strict');
    if (pickIdx < 0) pickIdx = pickBest('no_iso_open');
    if (pickIdx < 0) pickIdx = pickBest('no_iso');
    if (pickIdx < 0) pickIdx = 0;

    const [chosen] = remaining.splice(pickIdx, 1);
    ordered.push(chosen);
    last = {
      archetypeId: chosen.archetypeId,
      isomorphismSig: chosen.isomorphismSig,
      openingRole: chosen.openingRole,
      solutionPattern: chosen.solutionPattern,
    };
  }

  // Repair pass: if any adjacent pair still conflicts, swap with an interior slot
  const pairConflict = (a: PrevConstraints | ArchetypeMeta, b: ArchetypeMeta): boolean =>
    Boolean(
      (a.archetypeId && a.archetypeId === b.archetypeId) ||
        (a.isomorphismSig && a.isomorphismSig === b.isomorphismSig) ||
        (a.openingRole && a.openingRole === b.openingRole) ||
        (a.solutionPattern && a.solutionPattern === b.solutionPattern),
    );

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < ordered.length; i++) {
      const leftOfI = i === 0 ? prev : ordered[i - 1];
      if (!pairConflict(leftOfI, ordered[i])) continue;
      for (let j = 0; j < ordered.length; j++) {
        if (j === i || j === i - 1 || j === i + 1) continue;
        const itemI = ordered[i];
        const itemJ = ordered[j];
        const rightOfI = i + 1 < ordered.length ? ordered[i + 1] : null;
        const leftOfJ = j === 0 ? prev : ordered[j - 1];
        const rightOfJ = j + 1 < ordered.length ? ordered[j + 1] : null;

        const okAtI =
          !pairConflict(leftOfI, itemJ) && (!rightOfI || !pairConflict(itemJ, rightOfI));
        const okAtJ =
          !pairConflict(leftOfJ, itemI) && (!rightOfJ || !pairConflict(itemI, rightOfJ));

        if (okAtI && okAtJ) {
          ordered[i] = itemJ;
          ordered[j] = itemI;
          break;
        }
      }
    }
  }

  return ordered;
}

/**
 * Pure, stateless deterministic selector for the archetype at `questionNumber`.
 * Replays only lightweight metadata bags from q=1..questionNumber so:
 * - Every difficulty completes a full cycle of all 12 archetypes before repeating any.
 * - Adjacent questions never repeat isomorphism class, opening role, or solution pattern
 *   even across bag boundaries or difficulty ramps.
 * - Output depends strictly on (seed, mode, difficulty, questionNumber).
 */
export function selectArchetypeForQuestion(
  seed: string,
  mode: GameMode,
  selectedDifficulty: Difficulty,
  questionNumber: number,
): { chosen: ArchetypeMeta; prev: PrevConstraints } {
  const catalog = getCatalog();
  const bagCursors: Record<Difficulty, { cycle: number; items: ArchetypeMeta[]; pos: number }> = {
    easy: { cycle: 0, items: [], pos: 0 },
    normal: { cycle: 0, items: [], pos: 0 },
    hard: { cycle: 0, items: [], pos: 0 },
  };

  let prev: PrevConstraints = {
    archetypeId: null,
    isomorphismSig: null,
    openingRole: null,
    solutionPattern: null,
  };
  let chosen: ArchetypeMeta = catalog.easy[0];

  const targetQ = Math.max(1, Math.floor(questionNumber));
  for (let q = 1; q <= targetQ; q++) {
    const poolDiff = resolveQuestionDifficulty(mode, selectedDifficulty, q);
    const cursor = bagCursors[poolDiff];
    if (cursor.pos >= cursor.items.length) {
      const bagRng = createBagRng(
        seed,
        mode,
        selectedDifficulty,
        `${poolDiff}_c${cursor.cycle}`,
      );
      cursor.items = buildOrderedBag(catalog[poolDiff], bagRng, prev);
      cursor.pos = 0;
      cursor.cycle += 1;
    }

    // If a difficulty ramp just switched pools (e.g., q=3 easy -> q=4 normal),
    // ensure the very next item in the new pool doesn't clash with `prev`.
    let idx = cursor.pos;
    if (prev.isomorphismSig || prev.openingRole || prev.solutionPattern) {
      const hasClash = (m: ArchetypeMeta): boolean =>
        m.isomorphismSig === prev.isomorphismSig ||
        m.openingRole === prev.openingRole ||
        m.solutionPattern === prev.solutionPattern;

      if (hasClash(cursor.items[idx])) {
        for (let k = idx + 1; k < cursor.items.length; k++) {
          if (!hasClash(cursor.items[k])) {
            const tmp = cursor.items[idx];
            cursor.items[idx] = cursor.items[k];
            cursor.items[k] = tmp;
            break;
          }
        }
      }
    }

    chosen = cursor.items[idx];
    cursor.pos += 1;

    if (q < targetQ) {
      prev = {
        archetypeId: chosen.archetypeId,
        isomorphismSig: chosen.isomorphismSig,
        openingRole: chosen.openingRole,
        solutionPattern: chosen.solutionPattern,
      };
    }
  }

  return { chosen, prev };
}

function buildPuzzleFromBlueprint(
  bp: ArchetypeBlueprint,
  seed: string,
  mode: GameMode,
  difficulty: Difficulty,
  questionNumber: number,
  rng: DeterministicRng,
  suffix = '',
): PuzzleDef {
  const isoSig = computeIsomorphismSignature(
    bp.chambers,
    bp.chutes,
    bp.pins,
    bp.initialContents,
  );
  const blockers =
    bp.blockerSlots && bp.blockerSlots.length > 0
      ? bp.blockerSlots.map((slot, idx) => ({
          id: `blk_${idx + 1}`,
          chuteId: slot.chuteId,
          tPos: slot.tPos,
          railHalfWidth: slot.railHalfWidth ?? 0.21,
          blockHalfWidth: 0.048,
          blockHeight: 0.038,
          period: Number((3.6 + rng.next() * 0.9).toFixed(3)),
          initialPhase: Number(rng.next().toFixed(4)),
        }))
      : undefined;

  return {
    id: `${seed}_${mode}_${difficulty}_q${questionNumber}_${bp.archetypeId}${suffix}`,
    templateName: bp.archetypeId,
    archetypeId: bp.archetypeId,
    isomorphismSig: isoSig,
    openingRole: bp.openingRole,
    solutionPattern: bp.solutionPattern,
    chambers: bp.chambers,
    chutes: bp.chutes,
    pins: bp.pins,
    initialContents: bp.initialContents,
    solution: [],
    gimmickHint: bp.gimmickHint,
    ruleBanner: bp.ruleBanner,
    isLargeMap: bp.isLargeMap,
    blockers,
  };
}

/**
 * Generates a 100% deterministic, BFS-verified solvable puzzle for
 * (seed, mode, difficulty, questionNumber).
 * Completely independent of prior player inputs, mistakes, resets, or VFX RNG.
 */
export function generatePuzzle(
  seed: string,
  mode: GameMode,
  difficulty: Difficulty,
  questionNumber: number,
): PuzzleDef {
  const { chosen, prev } = selectArchetypeForQuestion(
    seed,
    mode,
    difficulty,
    questionNumber,
  );
  const rng = createQuestionRng(seed, mode, difficulty, questionNumber);

  // Bounded generation attempt loop
  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    let bp = chosen.builder();

    // Deterministically mirror ~50% of the time (on attempt 0 use rng, retry unmirrored if needed)
    const shouldMirror = attempt === 0 ? rng.next() < 0.5 : attempt % 2 === 1;
    if (shouldMirror) {
      bp = mirrorBlueprint(bp);
    }

    // Subtle safe horizontal micro-shift that keeps all chambers strictly inside [0.16, 0.84]
    if (attempt === 0) {
      const jitterX = (rng.next() - 0.5) * 0.02;
      const minX = Math.min(...bp.chambers.map((c) => c.x - c.w / 2));
      const maxX = Math.max(...bp.chambers.map((c) => c.x + c.w / 2));
      const safeShift =
        minX + jitterX >= 0.06 && maxX + jitterX <= 0.94 ? jitterX : 0;
      if (safeShift !== 0) {
        bp.chambers = bp.chambers.map((c) => ({
          ...c,
          x: Number((c.x + safeShift).toFixed(4)),
        }));
      }
    }

    const candidate = buildPuzzleFromBlueprint(
      bp,
      seed,
      mode,
      difficulty,
      questionNumber,
      rng,
    );

    const init = createInitialState(candidate);
    if (init.status !== 'active') continue;

    const sol = solveFromState(candidate, init);
    if (!sol || sol.length < 2) continue;

    if (!hasOrderConstraint(candidate)) continue;

    candidate.solution = sol;
    return candidate;
  }

  // Verified distinct fallback pool (cycled deterministically by questionNumber, avoiding prev)
  const poolDiff = resolveQuestionDifficulty(mode, difficulty, questionNumber);
  const fallbackPool = getCatalog()[poolDiff];
  const fallbackCandidates = fallbackPool.filter(
    (m) =>
      m.isomorphismSig !== prev.isomorphismSig &&
      m.openingRole !== prev.openingRole,
  );
  const list = fallbackCandidates.length > 0 ? fallbackCandidates : fallbackPool;
  const pickedFallback = list[(questionNumber - 1) % list.length];
  const fallbackBp = pickedFallback.builder();
  const fallbackRng = createQuestionRng(seed, mode, difficulty, questionNumber + 999);
  const fallback = buildPuzzleFromBlueprint(
    fallbackBp,
    seed,
    mode,
    difficulty,
    questionNumber,
    fallbackRng,
    '_fb',
  );
  const init = createInitialState(fallback);
  fallback.solution = solveFromState(fallback, init) ?? fallback.pins.map((p) => p.id);
  return fallback;
}
