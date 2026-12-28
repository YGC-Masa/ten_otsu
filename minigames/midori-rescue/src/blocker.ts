import type { ChamberDef, MovingBlockerDef, PuzzleDef } from './types';

export interface BlockerSnapshot {
  /** Crossing point on the chute in normalized board coordinates */
  crossX: number;
  crossY: number;
  /** Rail horizontal endpoints in normalized board coordinates */
  railMinX: number;
  railMaxX: number;
  /** Current center X of the moving block in normalized board coordinates */
  blockX: number;
  /** Current horizontal offset from crossX */
  offsetX: number;
  /** Current movement direction: -1 = moving left, +1 = moving right */
  dir: -1 | 1;
  /** True when the block currently overlaps the chute corridor */
  isBlocking: boolean;
  /** Normalized clearance [0..1] (0 = centered on chute, 1 = fully parked at end) */
  clearance: number;
}

/** Normalized half-width of a traveling data file / access key */
export const TRAVELING_ITEM_HALF_W = 0.026;

/**
 * Evaluates a moving blocker's exact deterministic state at `puzzleTime` (seconds).
 * Pure function of (blocker, fromChamber, toChamber, puzzleTime).
 */
export function evaluateBlocker(
  blocker: MovingBlockerDef,
  from: ChamberDef,
  to: ChamberDef,
  puzzleTime: number,
): BlockerSnapshot {
  const crossX = from.x + (to.x - from.x) * blocker.tPos;
  const crossY = from.y + (to.y - from.y) * blocker.tPos;

  // Keep rail inside board [0.04, 0.96] symmetrically around crossX when possible
  const maxSafeHalf = Math.min(blocker.railHalfWidth, crossX - 0.04, 0.96 - crossX);
  const effectiveHalf = Math.max(blocker.blockHalfWidth + 0.085, maxSafeHalf);
  const railMinX = Math.max(0.03, crossX - effectiveHalf);
  const railMaxX = Math.min(0.97, crossX + effectiveHalf);

  const leftLimit = railMinX + blocker.blockHalfWidth;
  const rightLimit = railMaxX - blocker.blockHalfWidth;
  const midX = (leftLimit + rightLimit) * 0.5;
  const amp = Math.max(0.04, (rightLimit - leftLimit) * 0.5);

  const period = Math.max(1.5, blocker.period);
  const phase = (((blocker.initialPhase + puzzleTime / period) % 1) + 1) % 1;
  const theta = phase * Math.PI * 2;

  const blockX = midX + amp * Math.cos(theta);
  const offsetX = blockX - crossX;

  // Derivative of cos(theta) is -sin(theta)
  const sinVal = Math.sin(theta);
  let dir: -1 | 1;
  if (Math.abs(sinVal) < 0.04) {
    // At turnaround apex, point toward the direction it is about to head
    dir = Math.cos(theta) >= 0 ? -1 : 1;
  } else {
    dir = sinVal > 0 ? -1 : 1;
  }

  const hitThreshold = blocker.blockHalfWidth + TRAVELING_ITEM_HALF_W;
  const isBlocking = Math.abs(offsetX) < hitThreshold;
  const clearance = Math.min(1, Math.max(0, Math.abs(offsetX) / Math.max(0.01, amp)));

  return {
    crossX,
    crossY,
    railMinX,
    railMaxX,
    blockX,
    offsetX,
    dir,
    isBlocking,
    clearance,
  };
}

/**
 * Helper to look up a blocker's chambers and evaluate it at `puzzleTime`.
 */
export function evaluateBlockerForPuzzle(
  puzzle: PuzzleDef,
  blocker: MovingBlockerDef,
  puzzleTime: number,
): BlockerSnapshot | null {
  const chute = puzzle.chutes.find((c) => c.id === blocker.chuteId);
  if (!chute) return null;
  const from = puzzle.chambers.find((c) => c.id === chute.from);
  const to = puzzle.chambers.find((c) => c.id === chute.to);
  if (!from || !to) return null;
  return evaluateBlocker(blocker, from, to, puzzleTime);
}
