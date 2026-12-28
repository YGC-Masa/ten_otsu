import type { GameMode, HookData, PlatformData, ZoneId } from './types';

export const TOTAL_STEPS = 30;
export const CHALLENGE_100_STEPS = 100;
export const CHECKPOINT_STEPS = [5, 10, 15, 20, 25];
/** Playable horizontal half-width (~1.8x wider than the original 6.8u -> 12.2u). */
export const STAGE_HALF_WIDTH = 12.2;

export function getTotalStepsForMode(mode: GameMode): number {
  return mode === 'challenge100' ? CHALLENGE_100_STEPS : TOTAL_STEPS;
}

export function getZoneForStep(step: number, mode: GameMode = 'normal30'): ZoneId {
  if (step <= 8) return 'sunset';
  if (step <= 16) return 'neon';
  if (step <= 23) return 'starry';
  if (mode === 'normal30') return 'clouds';

  // 100 Challenge: 雲上 -> 成層圏 -> 星空 -> 宇宙
  if (step <= 44) return 'clouds';
  if (step <= 62) return 'stratosphere';
  if (step <= 80) return 'deep_starry';
  return 'space';
}

export function getZoneLabel(zone: ZoneId): string {
  switch (zone) {
    case 'sunset':
      return '夕焼けの商店街';
    case 'neon':
      return 'ビルのネオン街';
    case 'starry':
      return '星空の摩天楼';
    case 'clouds':
      return '雲上の電波塔';
    case 'stratosphere':
      return '成層圏';
    case 'deep_starry':
      return '星空の彼方';
    case 'space':
      return '宇宙空間';
  }
}

export function getSignalBarsForStep(step: number, mode: GameMode = 'normal30'): number {
  if (mode === 'challenge100') {
    if (step >= CHALLENGE_100_STEPS) return 4;
    if (step >= 75) return 3;
    if (step >= 50) return 2;
    if (step >= 25) return 1;
    return 0;
  }
  if (step >= TOTAL_STEPS) return 4;
  if (step >= 20) return 3;
  if (step >= 12) return 2;
  if (step >= 6) return 1;
  return 0;
}

export interface SectionNotice {
  id: string;
  text: string;
}

/** Short Japanese section banner shown when entering key sections. */
export function getSectionNoticeForStep(step: number, mode: GameMode = 'normal30'): SectionNotice | null {
  if (mode === 'normal30') {
    if (step >= 6 && step <= 9) {
      return { id: 'sec_6_9', text: '6〜9段：ゆっくり動く足場区間 ↔' };
    }
    if (step >= 16 && step <= 19) {
      return { id: 'sec_16_19', text: '16〜19段：逆向き・別周期の往復区間 ⇄' };
    }
    if (step >= 26 && step <= 29) {
      return { id: 'sec_26_29', text: '26〜29段：横＋上下移動の最終区間 ↕↔' };
    }
    return null;
  }

  // 100 Challenge milestone notices
  if (step === 30) {
    return { id: 'c100_30', text: '30階通過！さらに雲の上へ！' };
  }
  if (step === 45) {
    return { id: 'c100_45', text: '45階：成層圏エリア突入！' };
  }
  if (step === 63) {
    return { id: 'c100_63', text: '63階：星空エリア — 月はまだ先！' };
  }
  if (step === 81) {
    return { id: 'c100_81', text: '81階：宇宙空間 — 青い地球が見える！' };
  }
  if (step === 95) {
    return { id: 'c100_95', text: '95階：もうすぐ月面！あと5階！' };
  }
  return null;
}

interface StepBlueprint {
  x: number;
  dy: number;
  width: number;
  moveAmpX?: number;
  moveSpeedX?: number;
  movePhaseX?: number;
  moveAmpY?: number;
  moveSpeedY?: number;
  movePhaseY?: number;
  hookOffset?: { dx: number; dy: number } | null;
}

/**
 * Hand-tuned 30-step wide vertical course (~1.8x horizontal width: x in [-12.2, +12.2]).
 *
 * Physics guarantees:
 *  - Jump max height ~= 3.67 units (JUMP_SPEED = 15.8, GRAVITY = 34.0)
 *  - Normal horizontal jump reach ~= 5.7 units at dy = 2.35
 *  - Every consecutive step has a guaranteed approach window per cycle well within jump reach
 */
const BLUEPRINTS_30: StepBlueprint[] = [
  // Step 0: Starting rooftop (夕焼けの商店街)
  { x: 0, dy: 0, width: 7.4, hookOffset: null },

  // --- PRACTICE SECTION (Steps 1–5) ---
  // Step 1: Gentle step right + early wire hook shortcut toward Step 2/3
  { x: 3.6, dy: 2.15, width: 4.2, hookOffset: { dx: 2.6, dy: 3.1 } },
  // Step 2: Sweep further right to introduce the wider stage
  { x: 7.2, dy: 2.25, width: 4.0, hookOffset: { dx: -2.4, dy: 3.2 } },
  // Step 3: Early gentle moving platform near the start!
  {
    x: 3.4,
    dy: 2.25,
    width: 3.8,
    moveAmpX: 2.0,
    moveSpeedX: 0.95,
    movePhaseX: 0.0,
    hookOffset: { dx: -4.2, dy: 3.2 },
  },
  // Step 4: Traverse back toward the left
  { x: -2.2, dy: 2.25, width: 4.0, hookOffset: null },
  // Step 5: CHECKPOINT 1 (fixed, left side) + wire shortcut toward Step 7
  { x: -6.4, dy: 2.25, width: 5.2, hookOffset: { dx: 4.2, dy: 3.3 } },

  // --- MOVING SECTION 1 (Steps 6–9): ALL slowly moving left/right, NO fixed platforms ---
  // Step 6 (Signal 1 bar!)
  {
    x: -4.2,
    dy: 2.25,
    width: 3.8,
    moveAmpX: 2.3,
    moveSpeedX: 0.9,
    movePhaseX: 0.0,
    hookOffset: null,
  },
  // Step 7 + wide wire shortcut toward Step 8/9
  {
    x: -0.6,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.4,
    moveSpeedX: 0.95,
    movePhaseX: 1.2,
    hookOffset: { dx: 4.2, dy: 3.3 },
  },
  // Step 8
  {
    x: 3.2,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.4,
    moveSpeedX: 0.9,
    movePhaseX: 2.4,
    hookOffset: null,
  },
  // Step 9 (ビルのネオン街)
  {
    x: 6.4,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.2,
    moveSpeedX: 1.0,
    movePhaseX: 3.6,
    hookOffset: { dx: -3.2, dy: 3.1 },
  },

  // Step 10: CHECKPOINT 2 (fixed, right side)
  { x: 6.8, dy: 2.25, width: 5.2, hookOffset: { dx: -4.6, dy: 3.4 } },

  // --- WIDE TRAVERSE & SHORTCUTS (Steps 11–14, ビルのネオン街) ---
  // Step 11 + wire shortcut to leap across center toward Step 13
  { x: 2.8, dy: 2.35, width: 3.8, hookOffset: { dx: -5.2, dy: 3.4 } },
  // Step 12 (Signal 2 bars!)
  { x: -1.8, dy: 2.35, width: 3.8, hookOffset: null },
  // Step 13 + wire shortcut swinging back right toward CP3
  { x: -6.4, dy: 2.35, width: 3.8, hookOffset: { dx: 4.0, dy: 3.3 } },
  // Step 14: Far-left neon rooftop
  { x: -8.6, dy: 2.35, width: 3.6, hookOffset: { dx: 4.2, dy: 3.1 } },

  // Step 15: CHECKPOINT 3 (fixed, left side)
  { x: -5.4, dy: 2.3, width: 5.2, hookOffset: { dx: 4.0, dy: 3.3 } },

  // --- MOVING SECTION 2 (Steps 16–19): ALL opposite directions & different periods, NO fixed platforms ---
  // Step 16: moves right first (+), period ~5.24s
  {
    x: -3.2,
    dy: 2.3,
    width: 3.6,
    moveAmpX: 2.6,
    moveSpeedX: 1.2,
    movePhaseX: 0.0,
    hookOffset: null,
  },
  // Step 17 (星空の摩天楼): moves left first (-), period ~4.19s + wire shortcut right
  {
    x: 0.4,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.8,
    moveSpeedX: 1.5,
    movePhaseX: Math.PI,
    hookOffset: { dx: 4.4, dy: 3.3 },
  },
  // Step 18: moves right first (+), period ~4.76s
  {
    x: 3.8,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.7,
    moveSpeedX: 1.32,
    movePhaseX: 0.35,
    hookOffset: null,
  },
  // Step 19: moves left first (-), period ~3.74s
  {
    x: 6.4,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.5,
    moveSpeedX: 1.68,
    movePhaseX: Math.PI + 0.4,
    hookOffset: { dx: -3.4, dy: 3.1 },
  },

  // Step 20: CHECKPOINT 4 (fixed, right side, Signal 3 bars!)
  { x: 5.8, dy: 2.3, width: 5.2, hookOffset: { dx: -4.4, dy: 3.4 } },

  // --- WIDE STARRY TRAVERSE & SHORTCUTS (Steps 21–24) ---
  // Step 21 + wire shortcut leaping far left toward Step 23
  { x: 1.6, dy: 2.35, width: 3.6, hookOffset: { dx: -5.2, dy: 3.4 } },
  // Step 22
  { x: -3.0, dy: 2.35, width: 3.6, hookOffset: null },
  // Step 23: Far-left starry rooftop + wire shortcut right to CP5
  { x: -7.4, dy: 2.35, width: 3.6, hookOffset: { dx: 4.6, dy: 3.3 } },
  // Step 24 (雲上の電波塔)
  { x: -3.4, dy: 2.35, width: 3.6, hookOffset: { dx: -3.2, dy: 3.1 } },

  // Step 25: CHECKPOINT 5 (fixed, left side)
  { x: -5.8, dy: 2.3, width: 5.2, hookOffset: { dx: 4.4, dy: 3.3 } },

  // --- MOVING SECTION 3 (Steps 26–29): ALL horizontal + short vertical oscillation, NO fixed platforms ---
  // Step 26
  {
    x: -3.6,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.5,
    moveSpeedX: 1.15,
    movePhaseX: 0.0,
    moveAmpY: 0.45,
    moveSpeedY: 1.85,
    movePhaseY: 0.0,
    hookOffset: null,
  },
  // Step 27 + wire shortcut across clouds
  {
    x: 0.6,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.7,
    moveSpeedX: 1.38,
    movePhaseX: Math.PI,
    moveAmpY: 0.48,
    moveSpeedY: 2.1,
    movePhaseY: 1.5,
    hookOffset: { dx: 4.4, dy: 3.3 },
  },
  // Step 28
  {
    x: 4.4,
    dy: 2.25,
    width: 3.5,
    moveAmpX: 2.6,
    moveSpeedX: 1.25,
    movePhaseX: 0.7,
    moveAmpY: 0.5,
    moveSpeedY: 1.95,
    movePhaseY: 3.1,
    hookOffset: null,
  },
  // Step 29: Final 2D moving springboard + dramatic wire shortcut to summit
  {
    x: 1.8,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.6,
    moveSpeedX: 1.48,
    movePhaseX: Math.PI + 0.5,
    moveAmpY: 0.46,
    moveSpeedY: 2.2,
    movePhaseY: 0.8,
    hookOffset: { dx: -3.4, dy: 3.1 },
  },

  // Step 30: GOAL SUMMIT in normal30 (pass-through milestone in challenge100)
  { x: 0, dy: 2.3, width: 7.6, hookOffset: null },
];

/**
 * Generates Steps 31..100 for 100 Challenge on top of the exact Steps 0..30 foundation.
 * Every consecutive step (k -> k+1) is guaranteed reachable via normal jump with
 * generous horizontal margin, while wire hooks offer thrilling diagonal shortcuts.
 */
function buildChallenge100Blueprints(): StepBlueprint[] {
  const bps: StepBlueprint[] = BLUEPRINTS_30.map((bp, idx) => {
    if (idx === 30) {
      // Step 30 is a pass-through milestone platform with a wire hook up into 31/32
      return {
        ...bp,
        width: 6.2,
        hookOffset: { dx: 3.6, dy: 3.25 },
      };
    }
    return { ...bp };
  });

  // Deterministic, rhythmic zigzag ascent across the wide stage from Step 31 to Step 99
  let prevX = 0;
  let dir = 1; // +1 sweeps right, -1 sweeps left

  for (let step = 31; step <= 99; step++) {
    // Milestone breather pads every 10 floors (40, 50, 60, 70, 80, 90)
    const isMilestone = step % 10 === 0;
    const progress = (step - 30) / 70; // 0..1 from floor 30 to 100

    // Determine horizontal step offset (always well within normal jump reach <= 4.3u center-to-center)
    let stepSpan: number;
    if (step === 99) {
      // Final springboard near center for a grand leap onto the Moon at Step 100!
      stepSpan = 0;
    } else if (isMilestone) {
      stepSpan = 3.2;
    } else {
      // Vary span between 3.3 and 4.3 units for lively wide-stage movement
      stepSpan = 3.4 + ((step * 7) % 5) * 0.22;
    }

    let targetX: number;
    if (step === 99) {
      targetX = Math.max(-3.0, Math.min(3.0, prevX * 0.45));
    } else {
      targetX = prevX + dir * stepSpan;
      // Bounce cleanly inside stage margins (leaving room for moving amplitude + half width)
      const safeLimit = 7.4;
      if (targetX > safeLimit) {
        dir = -1;
        targetX = prevX - stepSpan;
      } else if (targetX < -safeLimit) {
        dir = 1;
        targetX = prevX + stepSpan;
      }
    }

    // Width tapers gently with altitude while staying fair and readable
    const width = isMilestone
      ? 4.8
      : Math.max(3.15, Number((3.75 - progress * 0.55).toFixed(2)));

    // Vertical spacing strictly within comfortable jump apex (3.67u max)
    const dy = isMilestone ? 2.25 : step >= 81 ? 2.3 : 2.25 + ((step % 3) * 0.04);

    // Moving platform variety by zone & pattern
    let moveAmpX = 0;
    let moveSpeedX = 0;
    let movePhaseX = 0;
    let moveAmpY = 0;
    let moveSpeedY = 0;
    let movePhaseY = 0;

    if (!isMilestone) {
      const mod5 = step % 5;
      if (step <= 44) {
        // Clouds (31-44): gentle horizontal movers on ~60% of steps
        if (mod5 === 1 || mod5 === 2 || mod5 === 4) {
          moveAmpX = 2.0 + (step % 3) * 0.25;
          moveSpeedX = 0.95 + (step % 4) * 0.1;
          movePhaseX = (step * 1.15) % (Math.PI * 2);
        }
      } else if (step <= 62) {
        // Stratosphere (45-62): opposing-phase horizontal movers + occasional vertical drift
        if (mod5 !== 0) {
          moveAmpX = 2.2 + (step % 3) * 0.28;
          moveSpeedX = 1.12 + (step % 4) * 0.12;
          movePhaseX = step % 2 === 0 ? 0.3 : Math.PI + 0.3;
        }
        if (mod5 === 3) {
          moveAmpY = 0.34;
          moveSpeedY = 1.65;
          movePhaseY = (step * 0.9) % (Math.PI * 2);
        }
      } else if (step <= 80) {
        // Deep Starry (63-80): lively horizontal + vertical combos
        if (mod5 !== 0) {
          moveAmpX = 2.3 + (step % 3) * 0.28;
          moveSpeedX = 1.22 + (step % 4) * 0.14;
          movePhaseX = step % 2 === 0 ? 0.0 : Math.PI;
        }
        if (mod5 === 2 || mod5 === 4) {
          moveAmpY = 0.38;
          moveSpeedY = 1.85 + (step % 2) * 0.2;
          movePhaseY = (step * 1.3) % (Math.PI * 2);
        }
      } else {
        // Space (81-99): dynamic cosmic platforms with clear rhythm
        moveAmpX = step === 99 ? 1.8 : 2.3 + (step % 3) * 0.3;
        moveSpeedX = 1.25 + (step % 4) * 0.14;
        movePhaseX = step % 2 === 0 ? 0.4 : Math.PI + 0.4;
        if (step !== 99 && (mod5 === 1 || mod5 === 3 || mod5 === 4)) {
          moveAmpY = 0.4;
          moveSpeedY = 1.9 + (step % 3) * 0.15;
          movePhaseY = (step * 1.1) % (Math.PI * 2);
        }
      }
    }

    // Clamp baseX so full horizontal excursion never clips the stage walls
    const maxBaseX = STAGE_HALF_WIDTH - width * 0.5 - moveAmpX - 0.5;
    targetX = Math.max(-maxBaseX, Math.min(maxBaseX, targetX));

    // Place wire-hook shortcuts roughly every 2–3 steps (aimed diagonally upward along travel direction)
    let hookOffset: { dx: number; dy: number } | null = null;
    if (step === 98) {
      // Dramatic final wire hook toward the Moon!
      hookOffset = { dx: -targetX * 0.55, dy: 3.25 };
    } else if (step < 98 && (isMilestone || step % 3 === 1)) {
      const hookDx = dir * (3.6 + (step % 2) * 0.6);
      hookOffset = { dx: hookDx, dy: 3.25 };
    }

    bps.push({
      x: Number(targetX.toFixed(2)),
      dy: Number(dy.toFixed(2)),
      width,
      moveAmpX: moveAmpX > 0 ? Number(moveAmpX.toFixed(2)) : undefined,
      moveSpeedX: moveSpeedX > 0 ? Number(moveSpeedX.toFixed(2)) : undefined,
      movePhaseX: moveAmpX > 0 ? Number(movePhaseX.toFixed(2)) : undefined,
      moveAmpY: moveAmpY > 0 ? Number(moveAmpY.toFixed(2)) : undefined,
      moveSpeedY: moveSpeedY > 0 ? Number(moveSpeedY.toFixed(2)) : undefined,
      movePhaseY: moveAmpY > 0 ? Number(movePhaseY.toFixed(2)) : undefined,
      hookOffset,
    });

    prevX = targetX;
  }

  // Step 100: THE MOON SURFACE (100階 月面ゴール!)
  bps.push({
    x: 0,
    dy: 2.25,
    width: 17.6,
    hookOffset: null,
  });

  return bps;
}

export function buildCourse(mode: GameMode = 'normal30'): {
  platforms: PlatformData[];
  hooks: HookData[];
} {
  const blueprints = mode === 'challenge100' ? buildChallenge100Blueprints() : BLUEPRINTS_30;
  const goalStep = getTotalStepsForMode(mode);

  const platforms: PlatformData[] = [];
  const hooks: HookData[] = [];

  let currentY = 0;
  let hookId = 1;

  for (let step = 0; step < blueprints.length; step++) {
    const bp = blueprints[step];
    currentY += bp.dy;
    const zone = getZoneForStep(step, mode);
    const isCheckpoint = mode === 'normal30' && CHECKPOINT_STEPS.includes(step);
    const isGoal = step === goalStep;
    const isMoonGoal = mode === 'challenge100' && isGoal;

    const moveAmpX = bp.moveAmpX ?? 0;
    const moveSpeedX = bp.moveSpeedX ?? 0;
    const movePhaseX = bp.movePhaseX ?? 0;
    const moveAmpY = bp.moveAmpY ?? 0;
    const moveSpeedY = bp.moveSpeedY ?? 0;
    const movePhaseY = bp.movePhaseY ?? 0;

    const initX = moveAmpX > 0 ? bp.x + Math.sin(movePhaseX) * moveAmpX : bp.x;
    const initY = moveAmpY > 0 ? currentY + Math.sin(movePhaseY) * moveAmpY : currentY;

    platforms.push({
      step,
      x: initX,
      baseX: bp.x,
      prevX: initX,
      y: initY,
      baseY: currentY,
      prevY: initY,
      deltaX: 0,
      deltaY: 0,
      width: bp.width,
      height: isMoonGoal ? 1.05 : step === 0 || isGoal ? 1.1 : 0.82,
      depth: isMoonGoal ? 3.0 : step === 0 || isGoal ? 3.8 : 2.9,
      zone,
      isCheckpoint,
      isGoal,
      isMoonGoal,
      moveAmpX,
      moveSpeedX,
      movePhaseX,
      moveAmpY,
      moveSpeedY,
      movePhaseY,
      vx: 0,
      vy: 0,
    });

    if (bp.hookOffset) {
      const hx = Math.max(
        -STAGE_HALF_WIDTH + 1.2,
        Math.min(STAGE_HALF_WIDTH - 1.2, bp.x + bp.hookOffset.dx),
      );
      hooks.push({
        id: hookId++,
        step,
        x: hx,
        y: currentY + bp.hookOffset.dy,
        zone,
      });
    }
  }

  return { platforms, hooks };
}
