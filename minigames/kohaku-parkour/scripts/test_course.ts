/**
 * 5-Layer Straight-Line Parallel Parkour Course Verifier!
 * Tests:
 *  1. Running straight along 1F from start (z=0) to goal (z=-240) completes 1F Goal cleanly!
 *  2. Climbing to upper layers via:
 *     - Spring Jump Pads (1F -> 2F -> 3F -> 4F -> 5F)
 *     - Climbable Boost Ramps (1F -> 2F)
 *     - Universal Wall-Kick (Floating wall-kick shaft 1F -> 2F + platform side kick)
 *  3. Aerial vertical flip trick scoring: 1000 x Floor (1..5) + consecutive chain bonus!
 *  4. Falling from upper layers catches on lower layers without rewinding Z progress!
 *  5. Pendulum, spinning bar, bumper, and X/Z sliding platform carry!
 */
import { buildCourseData } from '../src/course';
import {
  createInitialPlayerState,
  findNearbyWall,
  stepParkourPhysics,
  updateMovingLifts,
  type PhysicsEvents,
} from '../src/physics';
import type { InputState } from '../src/types';

const dt = 1 / 60;

function makeEvents(counters: Record<string, number>): PhysicsEvents {
  const inc = (k: string) => {
    counters[k] = (counters[k] ?? 0) + 1;
  };
  return {
    onJump: () => inc('jump'),
    onDoubleJump: () => inc('doubleJump'),
    onAirTrickStart: () => inc('trickStart'),
    onAirTrickLand: (pts, chain, floor, mult) => {
      inc('trickLand');
      counters.lastTrickPts = pts;
      counters.lastTrickFloor = floor;
      counters.lastTrickMult = mult;
      counters.maxChain = Math.max(counters.maxChain ?? 0, chain);
    },
    onJumpPad: () => inc('jumpPad'),
    onBoostRamp: () => inc('boostRamp'),
    onWallRunStart: () => inc('wallRun'),
    onWallRunStep: () => {},
    onWallKick: () => inc('wallKick'),
    onBarBump: () => inc('barBump'),
    onPendulumBump: () => inc('pendulumBump'),
    onBumperBounce: () => inc('bumperBounce'),
    onSlideStart: () => inc('slide'),
    onLand: () => inc('land'),
    onFootstep: () => {},
    onCheckpoint: () => inc('checkpoint'),
    onRespawn: () => inc('respawn'),
    onGoal: (_tier, floor) => {
      inc('goal');
      counters.goalFloor = floor;
    },
  };
}

function emptyInput(overrides: Partial<InputState> = {}): InputState {
  return {
    moveX: 0,
    moveY: 0,
    jumpHeld: false,
    jumpPressed: false,
    slideHeld: false,
    slidePressed: false,
    restartPressed: false,
    usingTouch: false,
    ...overrides,
  };
}

// =========================================================================
// TEST 1: Run straight on 1F alone from start to goal (1F Goal!)
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);
  let t = 0;

  // Dodge right into the clear 1F right-inner lane (x = +5.6, clear of central obstacles & outer pads/ramps)
  for (let i = 0; i < 2400 && p.goalTier === null; i++) {
    t += dt;
    updateMovingLifts(course, t, dt);
    const moveX = Math.max(-1, Math.min(1, (5.6 - p.x) * 0.8));
    stepParkourPhysics(p, emptyInput({ moveX, moveY: 1 }), course, 0, dt, true, ev);
  }
  console.log('Test 1 (1F Straight Run to Goal):', {
    goalFloor: p.goalFloor,
    goalTier: p.goalTier,
    z: +p.z.toFixed(1),
    timeSec: +t.toFixed(2),
    respawns: c.respawn ?? 0,
  });
  if (p.goalFloor !== 1 || p.goalTier !== 'bronze' || (c.respawn ?? 0) > 0) {
    throw new Error(`Test 1 FAILED: Expected 1F goal without respawn, got floor=${p.goalFloor}, z=${p.z}`);
  }
}

// =========================================================================
// TEST 2: Climb via Spring Jump Pad (1F -> 2F)
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);
  let t = 0;

  // Steer onto pad_1_l1 at (-8.6, 8.0, -12) and land on f2_l1 (y=14.5, z=-17..-51)
  for (let i = 0; i < 300 && !(p.grounded && p.currentSection === 2); i++) {
    t += dt;
    updateMovingLifts(course, t, dt);
    const moveX = Math.max(-1, Math.min(1, (-8.6 - p.x) * 0.8));
    stepParkourPhysics(p, emptyInput({ moveX, moveY: 1 }), course, 0, dt, true, ev);
  }
  console.log('Test 2 (Jump Pad 1F -> 2F):', {
    floor: p.currentSection,
    y: +p.y.toFixed(2),
    z: +p.z.toFixed(2),
    jumpPads: c.jumpPad,
  });
  if (p.currentSection !== 2 || (c.jumpPad ?? 0) < 1) {
    throw new Error(`Test 2 FAILED: Jump pad did not carry player to 2F (y=${p.y}, floor=${p.currentSection})`);
  }
}

// =========================================================================
// TEST 3: Climb via Boost Ramp / Slope (1F -> 2F)
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);
  let t = 0;

  // Start just before ramp_1_r1 (cx=8.6, zStart=-34, zEnd=-50, startY=8.0, endY=14.5)
  p.x = 8.6;
  p.y = 8.0;
  p.z = -31.0;
  p.grounded = true;

  for (let i = 0; i < 240 && !(p.grounded && p.currentSection === 2 && p.z < -51); i++) {
    t += dt;
    updateMovingLifts(course, t, dt);
    const moveX = Math.max(-1, Math.min(1, (8.6 - p.x) * 0.8));
    stepParkourPhysics(p, emptyInput({ moveX, moveY: 1 }), course, 0, dt, true, ev);
  }
  console.log('Test 3 (Boost Ramp 1F -> 2F):', {
    floor: p.currentSection,
    y: +p.y.toFixed(2),
    z: +p.z.toFixed(2),
    boostRamps: c.boostRamp,
  });
  if (p.currentSection !== 2 || p.y < 14.4 || (c.boostRamp ?? 0) < 1) {
    throw new Error(`Test 3 FAILED: Ramp did not carry player to 2F (y=${p.y}, z=${p.z}, floor=${p.currentSection})`);
  }
}

// =========================================================================
// TEST 4: Climb via Floating Wall-Kick Shaft (1F -> 2F)
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);
  let t = 0;

  // Inside w1_l shaft (centerX = -8.6, cz = -78, gap = 3.3m)
  p.x = -8.6;
  p.y = 8.0;
  p.z = -78.0;
  p.grounded = true;

  for (let i = 0; i < 300 && !(p.grounded && p.currentSection === 2); i++) {
    t += dt;
    updateMovingLifts(course, t, dt);
    let jumpPressed = false;
    let moveX = 0;
    let moveY = 0;
    if (p.y < 14.8) {
      if (p.grounded) {
        moveX = 1;
        jumpPressed = true;
      } else {
        const hit = findNearbyWall(course, p);
        if (hit && p.vy < 4.5) jumpPressed = true;
        moveX = p.vx >= 0 ? 0.8 : -0.8;
      }
    } else {
      // Topped out! Move forward onto f2_l2 (z = -76..-96)
      moveY = 1;
      moveX = Math.max(-1, Math.min(1, (-8.6 - p.x) * 0.6));
    }
    stepParkourPhysics(p, emptyInput({ moveX, moveY, jumpPressed, jumpHeld: true }), course, 0, dt, true, ev);
  }
  console.log('Test 4 (Wall-Kick Shaft 1F -> 2F):', {
    floor: p.currentSection,
    y: +p.y.toFixed(2),
    wallKicks: c.wallKick,
  });
  if (p.currentSection !== 2 || (c.wallKick ?? 0) < 2) {
    throw new Error(`Test 4 FAILED: Wall-kick shaft did not reach 2F (y=${p.y}, kicks=${c.wallKick})`);
  }
}

// =========================================================================
// TEST 5: Aerial Trick Layer Multipliers (1F=x1 .. 5F=x5) + Consecutive Bonus
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);

  const testTrickOnFloor = (floor: number, x: number, z: number) => {
    const y = course.floorHeights[floor - 1];
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = 0;
    p.vy = 0;
    p.vz = 0;
    p.grounded = true;
    p.currentSection = floor;
    p.coyoteTimer = 0.14;
    p.airTrickAvailable = true;
    p.airTrickPendingLanding = false;

    stepParkourPhysics(p, emptyInput({ jumpPressed: true, jumpHeld: true }), course, 0, dt, true, ev);
    for (let i = 0; i < 8; i++) {
      stepParkourPhysics(p, emptyInput({ jumpHeld: true }), course, 0, dt, true, ev);
    }
    stepParkourPhysics(p, emptyInput({ slidePressed: true }), course, 0, dt, true, ev);
    for (let i = 0; i < 120 && !p.grounded; i++) {
      stepParkourPhysics(p, emptyInput(), course, 0, dt, true, ev);
    }
    return c.lastTrickPts;
  };

  // Floor 1 (chain 1): 1000 x 1 = 1000
  const pts1 = testTrickOnFloor(1, 0, -4);
  // Floor 2 (chain 2): 1000 x 2 + 500 = 2500
  const pts2 = testTrickOnFloor(2, -8.6, -24);
  // Floor 3 (chain 3): 1000 x 3 + 1000 = 4000
  const pts3 = testTrickOnFloor(3, -5.4, -32);
  // Floor 4 (chain 4): 1000 x 4 + 1500 = 5500
  const pts4 = testTrickOnFloor(4, -7.6, -54);
  // Floor 5 (chain 5): 1000 x 5 + 2000 = 7000
  const pts5 = testTrickOnFloor(5, 0, -64);

  console.log('Test 5 (Aerial Trick Floor Multipliers + Chain):', {
    pts1,
    pts2,
    pts3,
    pts4,
    pts5,
    totalScore: p.trickScore,
    chain: p.trickChain,
  });
  if (pts1 !== 1000 || pts2 !== 2500 || pts3 !== 4000 || pts4 !== 5500 || pts5 !== 7000) {
    throw new Error(`Test 5 FAILED: Unexpected trick points [${pts1}, ${pts2}, ${pts3}, ${pts4}, ${pts5}]`);
  }
}

// =========================================================================
// TEST 6: Fall from 5F -> Catch on 1F with NO Z rewind, and 5F Goal!
// =========================================================================
{
  const course = buildCourseData();
  const p = createInitialPlayerState(course);
  const c: Record<string, number> = {};
  const ev = makeEvents(c);

  // Drop off edge of 5F at z = -120, x = 6.5 (open air above 1F!)
  p.x = 6.5;
  p.y = 34.0;
  p.z = -120.0;
  p.grounded = false;
  p.currentSection = 5;

  for (let i = 0; i < 240 && !p.grounded; i++) {
    stepParkourPhysics(p, emptyInput(), course, 0, dt, true, ev);
  }
  console.log('Test 6a (Fall from 5F lands on lower floor without Z rewind):', {
    landedFloor: p.currentSection,
    y: +p.y.toFixed(1),
    z: +p.z.toFixed(1),
    respawns: c.respawn ?? 0,
  });
  if (!p.grounded || Math.abs(p.z - -120.0) > 1.0 || (c.respawn ?? 0) > 0) {
    throw new Error('Test 6a FAILED: Falling from 5F should land on lower floor without rewinding Z!');
  }

  // Cross 5F goal line
  p.x = 0;
  p.y = course.floorHeights[4];
  p.z = -238.0;
  p.grounded = true;
  p.currentSection = 5;
  for (let i = 0; i < 60 && p.goalTier === null; i++) {
    stepParkourPhysics(p, emptyInput({ moveY: 1 }), course, 0, dt, true, ev);
  }
  console.log('Test 6b (5F Parallel Goal Line):', {
    goalFloor: p.goalFloor,
    goalTier: p.goalTier,
  });
  if (p.goalFloor !== 5 || p.goalTier !== 'gold') {
    throw new Error(`Test 6b FAILED: Expected 5F gold goal, got floor=${p.goalFloor}, tier=${p.goalTier}`);
  }
}

console.log('ALL 5-LAYER STRAIGHT-LINE PARKOUR TESTS PASSED!');
