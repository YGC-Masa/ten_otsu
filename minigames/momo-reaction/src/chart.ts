import {
  ADVANCED_FLICK_COUNTS_PER_LANE,
  INTERMEDIATE_PAIR_COUNTS,
  NOTES_PER_ROUND,
  ROUND_FLICK_COUNTS,
  type Difficulty,
  type NoteType,
  type RoundNote,
} from './types';

const FLICK_DIRS: NoteType[] = ['up', 'down', 'left', 'right'];

// Safe playfield zone within 540x960 (below LIVE HUD + Momo speech bubble, above viewer comments + penlights)
const ZONE_MIN_X = 72;
const ZONE_MAX_X = 468;
const ZONE_MIN_Y = 236;
const ZONE_MAX_Y = 724;

// Beginner: 8 notes, radius 42px (diameter 84px) -> 114px min center distance
const BEGINNER_MIN_DIST = 114;

// Intermediate: 10..12 notes, radius 38px (diameter 76px) -> 96px min center distance
const INTERMEDIATE_MIN_DIST = 96;
const INTER_LEFT_MIN_X = 62;
const INTER_LEFT_MAX_X = 232;
const INTER_RIGHT_MIN_X = 308;
const INTER_RIGHT_MAX_X = 478;
const INTER_MIN_Y = 232;
const INTER_MAX_Y = 730;

// Advanced: 8 notes per lane (16 total), radius 32px (diameter 64px) -> 78px min center distance
const ADVANCED_MIN_DIST = 78;
const ADV_LEFT_MIN_X = 56;
const ADV_LEFT_MAX_X = 224;
const ADV_RIGHT_MIN_X = 316;
const ADV_RIGHT_MAX_X = 484;
const ADV_MIN_Y = 232;
const ADV_MAX_Y = 732;

// Fallback non-overlapping layouts for Beginner (normalized 0..1)
const BEGINNER_FALLBACKS: Array<Array<[number, number]>> = [
  [
    [0.14, 0.14], [0.50, 0.08], [0.86, 0.16], [0.74, 0.46],
    [0.32, 0.44], [0.14, 0.78], [0.52, 0.88], [0.86, 0.76],
  ],
  [
    [0.84, 0.12], [0.48, 0.14], [0.14, 0.22], [0.28, 0.52],
    [0.68, 0.48], [0.86, 0.80], [0.48, 0.88], [0.14, 0.82],
  ],
  [
    [0.18, 0.84], [0.16, 0.48], [0.22, 0.12], [0.54, 0.24],
    [0.84, 0.14], [0.82, 0.50], [0.52, 0.62], [0.80, 0.86],
  ],
];

function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}

function shuffle<T>(arr: T[]): T[] {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

function randomFlick(exclude?: NoteType): NoteType {
  const pool = exclude ? FLICK_DIRS.filter((d) => d !== exclude) : FLICK_DIRS;
  return pool[Math.floor(Math.random() * pool.length)];
}

function collidesAny(
  x: number,
  y: number,
  pts: ReadonlyArray<{ x: number; y: number }>,
  minDist: number,
): boolean {
  for (let i = 0; i < pts.length; i++) {
    if (dist(x, y, pts[i].x, pts[i].y) < minDist) {
      return true;
    }
  }
  return false;
}

function generateBeginnerPoints(): Array<{ x: number; y: number }> {
  const w = ZONE_MAX_X - ZONE_MIN_X;
  const h = ZONE_MAX_Y - ZONE_MIN_Y;

  for (let attempt = 0; attempt < 40; attempt++) {
    const pts: Array<{ x: number; y: number }> = [];
    let ok = true;

    for (let i = 0; i < NOTES_PER_ROUND; i++) {
      let placed = false;
      for (let tries = 0; tries < 120; tries++) {
        const cx = ZONE_MIN_X + Math.random() * w;
        const cy = ZONE_MIN_Y + Math.random() * h;
        if (!collidesAny(cx, cy, pts, BEGINNER_MIN_DIST)) {
          pts.push({ x: Math.round(cx), y: Math.round(cy) });
          placed = true;
          break;
        }
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok && pts.length === NOTES_PER_ROUND) return pts;
  }

  const tpl = shuffle(BEGINNER_FALLBACKS[Math.floor(Math.random() * BEGINNER_FALLBACKS.length)]);
  return tpl.map(([nx, ny]) => ({
    x: Math.round(ZONE_MIN_X + nx * w),
    y: Math.round(ZONE_MIN_Y + ny * h),
  }));
}

function generateBeginnerNotes(roundIndex: number): RoundNote[] {
  const pts = generateBeginnerPoints();
  const flickCount = ROUND_FLICK_COUNTS[roundIndex] ?? 0;

  const flickSlots = new Set<number>();
  while (flickSlots.size < Math.min(flickCount, NOTES_PER_ROUND)) {
    flickSlots.add(Math.floor(Math.random() * NOTES_PER_ROUND));
  }

  const notes: RoundNote[] = [];
  for (let i = 0; i < NOTES_PER_ROUND; i++) {
    const type: NoteType = flickSlots.has(i) ? randomFlick() : 'tap';
    notes.push({
      id: i,
      roundIndex,
      numberInGroup: i + 1,
      type,
      x: pts[i].x,
      y: pts[i].y,
      cleared: false,
      side: 'center',
      isPair: false,
    });
  }
  return notes;
}

type PairPattern = 'simultaneous_tap' | 'tap_plus_flick' | 'diff_double_flick';

function buildPairPatterns(pairCount: number, roundIndex: number): PairPattern[] {
  // Always ensure all three pair types appear across rounds (and in 3-pair / 4-pair rounds)
  if (pairCount <= 2) {
    // Round 1 (2 pairs): simultaneous_tap + either tap_plus_flick or diff_double_flick
    const second: PairPattern = roundIndex === 0
      ? (Math.random() < 0.5 ? 'tap_plus_flick' : 'diff_double_flick')
      : 'tap_plus_flick';
    return shuffle<PairPattern>(['simultaneous_tap', second]);
  }
  const base: PairPattern[] = ['simultaneous_tap', 'tap_plus_flick', 'diff_double_flick'];
  const all: PairPattern[] = ['simultaneous_tap', 'tap_plus_flick', 'diff_double_flick'];
  while (base.length < pairCount) {
    base.push(all[Math.floor(Math.random() * all.length)]);
  }
  return shuffle(base);
}

function typesForPairPattern(pattern: PairPattern): [NoteType, NoteType] {
  if (pattern === 'simultaneous_tap') {
    return ['tap', 'tap'];
  }
  if (pattern === 'tap_plus_flick') {
    const f = randomFlick();
    return Math.random() < 0.5 ? ['tap', f] : [f, 'tap'];
  }
  // diff_double_flick: two different directions (e.g. up & right)
  const first = randomFlick();
  const second = randomFlick(first);
  return [first, second];
}

function generateIntermediateNotes(roundIndex: number): RoundNote[] {
  const pairCount = INTERMEDIATE_PAIR_COUNTS[roundIndex] ?? 2;
  const pairNumbers = new Set<number>(
    shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, pairCount),
  );
  const patterns = buildPairPatterns(pairCount, roundIndex);

  // Pick 1..2 flicks among single notes too
  const singleNumbers = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !pairNumbers.has(n));
  const singleFlickCount = Math.min(singleNumbers.length, roundIndex === 0 ? 1 : 2);
  const singleFlickSet = new Set<number>(shuffle(singleNumbers).slice(0, singleFlickCount));

  // Place pairs first (left half + right half), then singles anywhere, all with zero overlap
  const placedPositions = new Map<string, { x: number; y: number }>();

  let placementOk = false;
  for (let attempt = 0; attempt < 60; attempt++) {
    placedPositions.clear();
    const allPts: Array<{ x: number; y: number }> = [];
    let ok = true;

    // 1. Place all pairs
    for (const num of pairNumbers) {
      let pairPlaced = false;
      for (let tries = 0; tries < 140; tries++) {
        const lx = INTER_LEFT_MIN_X + Math.random() * (INTER_LEFT_MAX_X - INTER_LEFT_MIN_X);
        const ly = INTER_MIN_Y + Math.random() * (INTER_MAX_Y - INTER_MIN_Y);
        if (collidesAny(lx, ly, allPts, INTERMEDIATE_MIN_DIST)) continue;

        const rx = INTER_RIGHT_MIN_X + Math.random() * (INTER_RIGHT_MAX_X - INTER_RIGHT_MIN_X);
        // Keep partner within reasonable vertical band for clear rainbow readability
        const ryMin = Math.max(INTER_MIN_Y, ly - 170);
        const ryMax = Math.min(INTER_MAX_Y, ly + 170);
        const ry = ryMin + Math.random() * (ryMax - ryMin);
        if (dist(lx, ly, rx, ry) < INTERMEDIATE_MIN_DIST) continue;
        if (collidesAny(rx, ry, allPts, INTERMEDIATE_MIN_DIST)) continue;

        const pL = { x: Math.round(lx), y: Math.round(ly) };
        const pR = { x: Math.round(rx), y: Math.round(ry) };
        allPts.push(pL, pR);
        placedPositions.set(`${num}:L`, pL);
        placedPositions.set(`${num}:R`, pR);
        pairPlaced = true;
        break;
      }
      if (!pairPlaced) {
        ok = false;
        break;
      }
    }

    // 2. Place singles
    if (ok) {
      for (const num of singleNumbers) {
        let singlePlaced = false;
        for (let tries = 0; tries < 140; tries++) {
          const sx = INTER_LEFT_MIN_X + Math.random() * (INTER_RIGHT_MAX_X - INTER_LEFT_MIN_X);
          const sy = INTER_MIN_Y + Math.random() * (INTER_MAX_Y - INTER_MIN_Y);
          if (!collidesAny(sx, sy, allPts, INTERMEDIATE_MIN_DIST)) {
            const pS = { x: Math.round(sx), y: Math.round(sy) };
            allPts.push(pS);
            placedPositions.set(`${num}:C`, pS);
            singlePlaced = true;
            break;
          }
        }
        if (!singlePlaced) {
          ok = false;
          break;
        }
      }
    }

    if (ok) {
      placementOk = true;
      break;
    }
  }

  // Deterministic non-overlapping 4x3 grid fallback if random ever saturates
  if (!placementOk) {
    placedPositions.clear();
    const leftSlots = shuffle([
      { x: 96, y: 268 }, { x: 204, y: 310 },
      { x: 96, y: 410 }, { x: 204, y: 460 },
      { x: 96, y: 555 }, { x: 204, y: 610 },
      { x: 96, y: 700 },
    ]);
    const rightSlots = shuffle([
      { x: 444, y: 268 }, { x: 336, y: 310 },
      { x: 444, y: 410 }, { x: 336, y: 460 },
      { x: 444, y: 555 }, { x: 336, y: 610 },
      { x: 444, y: 700 },
    ]);
    let li = 0;
    let ri = 0;
    for (const num of pairNumbers) {
      placedPositions.set(`${num}:L`, leftSlots[li++]);
      placedPositions.set(`${num}:R`, rightSlots[ri++]);
    }
    const remaining = shuffle([...leftSlots.slice(li), ...rightSlots.slice(ri)]);
    singleNumbers.forEach((num, idx) => {
      placedPositions.set(`${num}:C`, remaining[idx]);
    });
  }

  const notes: RoundNote[] = [];
  let nextId = 0;
  let patternIdx = 0;

  for (let num = 1; num <= NOTES_PER_ROUND; num++) {
    if (pairNumbers.has(num)) {
      const [typeL, typeR] = typesForPairPattern(patterns[patternIdx++]);
      const pL = placedPositions.get(`${num}:L`)!;
      const pR = placedPositions.get(`${num}:R`)!;
      notes.push({
        id: nextId++,
        roundIndex,
        numberInGroup: num,
        type: typeL,
        x: pL.x,
        y: pL.y,
        cleared: false,
        side: 'left',
        isPair: true,
      });
      notes.push({
        id: nextId++,
        roundIndex,
        numberInGroup: num,
        type: typeR,
        x: pR.x,
        y: pR.y,
        cleared: false,
        side: 'right',
        isPair: true,
      });
    } else {
      const pC = placedPositions.get(`${num}:C`)!;
      notes.push({
        id: nextId++,
        roundIndex,
        numberInGroup: num,
        type: singleFlickSet.has(num) ? randomFlick() : 'tap',
        x: pC.x,
        y: pC.y,
        cleared: false,
        side: 'center',
        isPair: false,
      });
    }
  }

  return notes;
}

function generateLanePoints(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
): Array<{ x: number; y: number }> {
  const w = maxX - minX;
  const h = maxY - minY;

  for (let attempt = 0; attempt < 50; attempt++) {
    const pts: Array<{ x: number; y: number }> = [];
    let ok = true;
    for (let i = 0; i < NOTES_PER_ROUND; i++) {
      let placed = false;
      for (let tries = 0; tries < 140; tries++) {
        const cx = minX + Math.random() * w;
        const cy = minY + Math.random() * h;
        if (!collidesAny(cx, cy, pts, ADVANCED_MIN_DIST)) {
          pts.push({ x: Math.round(cx), y: Math.round(cy) });
          placed = true;
          break;
        }
      }
      if (!placed) {
        ok = false;
        break;
      }
    }
    if (ok && pts.length === NOTES_PER_ROUND) return pts;
  }

  // Fallback: shuffled 2x4 staggered grid inside the lane (guaranteed >= 84px apart)
  const col0 = Math.round(minX + w * 0.22);
  const col1 = Math.round(minX + w * 0.78);
  const rows = [0.06, 0.34, 0.62, 0.90];
  const grid: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < 4; r++) {
    const baseY = minY + rows[r] * h;
    grid.push({ x: col0, y: Math.round(baseY) });
    grid.push({ x: col1, y: Math.round(Math.min(maxY, baseY + 24)) });
  }
  return shuffle(grid);
}

function generateAdvancedNotes(roundIndex: number): RoundNote[] {
  const flickPerLane = ADVANCED_FLICK_COUNTS_PER_LANE[roundIndex] ?? 2;
  const leftPts = generateLanePoints(ADV_LEFT_MIN_X, ADV_LEFT_MAX_X, ADV_MIN_Y, ADV_MAX_Y);
  const rightPts = generateLanePoints(ADV_RIGHT_MIN_X, ADV_RIGHT_MAX_X, ADV_MIN_Y, ADV_MAX_Y);

  const leftFlicks = new Set<number>(
    shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, flickPerLane),
  );
  const rightFlicks = new Set<number>(
    shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, flickPerLane),
  );

  const notes: RoundNote[] = [];
  let nextId = 0;

  for (let i = 0; i < NOTES_PER_ROUND; i++) {
    notes.push({
      id: nextId++,
      roundIndex,
      numberInGroup: i + 1,
      type: leftFlicks.has(i) ? randomFlick() : 'tap',
      x: leftPts[i].x,
      y: leftPts[i].y,
      cleared: false,
      side: 'left',
      isPair: false,
      lane: 'left',
    });
  }

  for (let i = 0; i < NOTES_PER_ROUND; i++) {
    notes.push({
      id: nextId++,
      roundIndex,
      numberInGroup: i + 1,
      type: rightFlicks.has(i) ? randomFlick() : 'tap',
      x: rightPts[i].x,
      y: rightPts[i].y,
      cleared: false,
      side: 'right',
      isPair: false,
      lane: 'right',
    });
  }

  return notes;
}

/**
 * Generates non-overlapping notes for the given difficulty and round index (0..2).
 */
export function generateRoundNotes(
  roundIndex: number,
  difficulty: Difficulty = 'beginner',
): RoundNote[] {
  if (difficulty === 'intermediate') {
    return generateIntermediateNotes(roundIndex);
  }
  if (difficulty === 'advanced') {
    return generateAdvancedNotes(roundIndex);
  }
  return generateBeginnerNotes(roundIndex);
}
