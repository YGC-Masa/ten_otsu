import type { CourseData, GoalTier, InputState, PlayerState } from './types';

export interface PhysicsEvents {
  onJump: () => void;
  onDoubleJump: () => void;
  onAirTrickStart: (spinCount: number, airTime: number) => void;
  onAirTrickLand: (
    points: number,
    chain: number,
    floor: number,
    floorMult: number,
    chainBonus: number,
    goldenBonus: number,
    spinCount: number,
    airTime: number,
    multiSpinBonus: number,
    settledInAir: boolean
  ) => void;
  onJumpPad: (isSkyPad: boolean, isFinalSkyPad: boolean) => void;
  onHeartRingPass: (bonusPoints: number) => void;
  onBoostRamp: () => void;
  onWallRunStart: () => void;
  onWallRunStep: () => void;
  onWallKick: () => void;
  onBarBump: () => void;
  onPendulumBump: () => void;
  onBumperBounce: () => void;
  onSlideStart: () => void;
  onLand: (impactSpeed: number) => void;
  onFootstep: () => void;
  onCheckpoint: (floor: number) => void;
  onRespawn: (floor: number) => void;
  onGoal: (tier: GoalTier, goalFloor: number) => void;
}

export const PHYSICS = {
  GRAVITY: 26.0,
  WALL_SLIDE_MAX_FALL: -3.4,
  AUTO_DASH_SPEED: 16.0,
  RUN_SPEED: 16.0,
  BOOST_RUN_SPEED: 20.5,
  STEER_SPEED: 15.8,
  AIR_ACCEL: 44.0,
  AIR_FRICTION: 8.5,
  GROUND_ACCEL: 78.0,
  GROUND_FRICTION: 54.0,
  SLIDE_INITIAL_SPEED: 16.0,
  SLIDE_MIN_SPEED: 16.0,
  SLIDE_DURATION: 0.56,
  JUMP_VEL: 12.2,
  DOUBLE_JUMP_VEL: 11.8,
  AIR_TRICK_DURATION: 0.42,
  WALLKICK_UP: 13.8,
  WALLKICK_OUT: 10.6,
  WALLKICK_PROXIMITY: 1.32,
  WALL_SLIDE_PROXIMITY: 0.88,
  COYOTE_TIME: 0.14,
  JUMP_BUFFER: 0.18,
  PLAYER_RADIUS: 0.36,
  STAND_HEIGHT: 1.68,
  SLIDE_HEIGHT: 0.84,
  STEP_UP_TOLERANCE: 0.52,
};

/**
 * Compute airborne spin trick reward for both live HUD preview and landing/goal settlement.
 * Preserves existing 1..5F floor multiplier, consecutive chain bonus, and +5,000 golden ledge bonus,
 * while escalating multi-spin + hang-time bonus when spinning repeatedly or staying aloft longer!
 */
export function computeAirTrickReward(
  p: PlayerState,
  landedFloor: number,
  isGoldenLedge: boolean
): {
  total: number;
  basePoints: number;
  multiSpinBonus: number;
  chainBonus: number;
  goldenBonus: number;
  nextChain: number;
  spinCount: number;
  airTime: number;
} {
  const floorMult = Math.max(1, Math.min(5, landedFloor));
  const keptOrClimbed = floorMult >= p.lastTrickFloor;
  const nextChain = p.trickChain > 0 && keptOrClimbed ? p.trickChain + 1 : 1;
  const spinCount = Math.max(1, p.airSpinCount);
  const airTime = Math.max(0, p.airTime);

  const basePoints = 1000 * floorMult;
  let multiSpinBonus = 0;
  if (spinCount >= 2) {
    multiSpinBonus =
      (spinCount - 1) * 1000 * floorMult +
      (spinCount - 1) * spinCount * 350 * floorMult +
      Math.round(airTime * 600 * spinCount);
  } else if (airTime >= 1.2) {
    multiSpinBonus = Math.round(airTime * 500);
  }
  const chainBonus = nextChain > 1 ? (nextChain - 1) * 500 : 0;
  const goldenBonus = isGoldenLedge ? 5000 : 0;
  const total = basePoints + multiSpinBonus + chainBonus + goldenBonus;

  return {
    total,
    basePoints,
    multiSpinBonus,
    chainBonus,
    goldenBonus,
    nextChain,
    spinCount,
    airTime,
  };
}

/** Determine which layer (1..5) corresponds to a world Y height. */
export function getFloorFromY(y: number, floorHeights: number[]): number {
  let floor = 1;
  for (let i = 0; i < floorHeights.length; i++) {
    if (y >= floorHeights[i] - 2.4) {
      floor = i + 1;
    }
  }
  return Math.max(1, Math.min(floorHeights.length, floor));
}

export function createInitialPlayerState(course: CourseData): PlayerState {
  const sp = course.spawn;
  return {
    x: sp.x,
    y: sp.y,
    z: sp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: sp.headingY,
    grounded: true,
    coyoteTimer: PHYSICS.COYOTE_TIME,
    jumpBufferTimer: 0,
    doubleJumpAvailable: true,
    airTrickAvailable: true,
    airTrickActive: false,
    airTrickTimer: 0,
    airTrickDuration: PHYSICS.AIR_TRICK_DURATION,
    airTrickPendingLanding: false,
    airTrickBufferTimer: 0,
    airTime: 0,
    airSpinCount: 0,
    fromJumpPad: false,
    heartRingCleared: false,
    heartRingBonus: 0,
    trickOnlyScore: 0,
    trickScore: 0,
    trickChain: 0,
    maxTrickChain: 0,
    lastLandedY: sp.y,
    lastTrickLandY: sp.y,
    lastTrickFloor: 1,
    maxLandedAltitude: sp.y,
    boostTimer: 0,
    jumpPadCooldown: 0,
    barHitCooldown: 0,
    pendulumHitCooldown: 0,
    bumperHitCooldown: 0,
    sliding: false,
    slideTimer: 0,
    wallRunning: false,
    wallSide: 0,
    wallNormalX: 0,
    wallNormalZ: 0,
    wallRunTimer: 0,
    wallCooldown: 0,
    sameWallCooldown: 0,
    lastWallFaceKey: '',
    wallKickTimer: 0,
    wallIsShaft: false,
    landTimer: 0,
    action: 'idle',
    currentSection: 1,
    highestCheckpoint: 1,
    altitude: sp.y,
    groundBelowY: sp.y,
    goalTier: null,
    goalFloor: null,
    stepTimer: 0,
    wallStepTimer: 0,
    ridingLiftId: null,
    ridingRotPlatId: null,
    ridingSlideId: null,
    ridingDiscId: null,
  };
}

export function resetPlayerToCheckpoint(
  p: PlayerState,
  course: CourseData,
  floorNum: number
): void {
  const cp =
    course.checkpoints.find((c) => c.section === floorNum) ?? course.spawn;
  p.x = cp.x;
  p.y = cp.y + 0.05;
  p.z = cp.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.facingYaw = cp.headingY;
  p.grounded = true;
  p.coyoteTimer = PHYSICS.COYOTE_TIME;
  p.jumpBufferTimer = 0;
  p.doubleJumpAvailable = true;
  p.airTrickAvailable = true;
  p.airTrickActive = false;
  p.airTrickTimer = 0;
  p.airTrickPendingLanding = false;
  p.airTrickBufferTimer = 0;
  p.airTime = 0;
  p.airSpinCount = 0;
  p.fromJumpPad = false;
  p.trickChain = 0;
  p.lastLandedY = cp.y;
  p.boostTimer = 0;
  p.jumpPadCooldown = 0;
  p.barHitCooldown = 0;
  p.pendulumHitCooldown = 0;
  p.bumperHitCooldown = 0;
  p.sliding = false;
  p.slideTimer = 0;
  p.wallRunning = false;
  p.wallSide = 0;
  p.wallNormalX = 0;
  p.wallNormalZ = 0;
  p.wallRunTimer = 0;
  p.wallCooldown = 0;
  p.sameWallCooldown = 0;
  p.lastWallFaceKey = '';
  p.wallKickTimer = 0;
  p.wallIsShaft = false;
  p.landTimer = 0;
  p.action = 'idle';
  p.currentSection = cp.section;
  p.altitude = cp.y;
  p.groundBelowY = cp.y;
  p.ridingLiftId = null;
  p.ridingRotPlatId = null;
  p.ridingSlideId = null;
  p.ridingDiscId = null;
}

/**
 * Respawn on 1F near the player's current Z position without rewinding forward progress!
 */
export function respawnNearCurrentZ(p: PlayerState, course: CourseData): void {
  const safeZ = Math.min(course.startZ, Math.max(course.goalZ + 8, p.z));
  const y1 = course.floorHeights[0];
  p.x = 0;
  p.y = y1 + 0.25;
  p.z = safeZ;
  p.vx = 0;
  p.vy = 0;
  p.vz = -PHYSICS.AUTO_DASH_SPEED;
  p.facingYaw = 0;
  p.grounded = false;
  p.coyoteTimer = 0;
  p.jumpBufferTimer = 0;
  p.doubleJumpAvailable = true;
  p.airTrickAvailable = true;
  p.airTrickActive = false;
  p.airTrickTimer = 0;
  p.airTrickPendingLanding = false;
  p.airTrickBufferTimer = 0;
  p.airTime = 0;
  p.airSpinCount = 0;
  p.fromJumpPad = false;
  p.trickChain = 0;
  p.lastLandedY = y1;
  p.boostTimer = 0;
  p.jumpPadCooldown = 0;
  p.barHitCooldown = 0;
  p.pendulumHitCooldown = 0;
  p.bumperHitCooldown = 0;
  p.sliding = false;
  p.slideTimer = 0;
  p.wallRunning = false;
  p.wallSide = 0;
  p.wallKickTimer = 0;
  p.currentSection = 1;
  p.altitude = y1;
  p.groundBelowY = y1;
  p.ridingLiftId = null;
  p.ridingRotPlatId = null;
  p.ridingSlideId = null;
  p.ridingDiscId = null;
}

/**
 * Advance moving lifts, spinning bars, pendulums, rotating platforms, X/Z sliding floors, rotating discs, and bumper pulses.
 */
export function updateMovingLifts(course: CourseData, worldTime: number, dt = 1 / 60): void {
  for (const lift of course.movingLifts) {
    lift.prevY = lift.currentY;
    const t = 0.5 - 0.5 * Math.cos(worldTime * lift.speed + lift.phase);
    lift.currentY = lift.minY + (lift.maxY - lift.minY) * t;
  }
  for (const bar of course.spinningBars) {
    bar.angle = bar.phase + worldTime * bar.angularSpeed;
  }
  for (const pend of course.pendulums) {
    pend.angle = Math.sin(worldTime * pend.speed + pend.phase) * pend.maxAngle;
    pend.bobX = pend.pivotX + Math.sin(pend.angle) * pend.armLength;
    pend.bobY = pend.pivotY - Math.cos(pend.angle) * pend.armLength;
    pend.bobZ = pend.pivotZ;
  }
  for (const rp of course.rotatingPlatforms) {
    rp.prevAngle = rp.angle;
    rp.angle = rp.phase + worldTime * rp.angularSpeed;
  }
  for (const sp of course.slidingPlatforms) {
    sp.prevX = sp.currentX;
    sp.prevZ = sp.currentZ;
    const s = Math.sin(worldTime * sp.speed + sp.phase);
    sp.currentX = sp.baseCx + s * sp.amplitudeX;
    sp.currentZ = sp.baseCz + s * sp.amplitudeZ;
  }
  for (const disc of course.rotatingDiscs) {
    disc.prevAngle = disc.angle;
    disc.angle = disc.phase + worldTime * disc.angularSpeed;
  }
  for (const bmp of course.bumpers) {
    if (bmp.hitPulse > 0) {
      bmp.hitPulse = Math.max(0, bmp.hitPulse - dt * 4.5);
    }
  }
}

export interface WallProximityHit {
  faceKey: string;
  normalX: number;
  normalZ: number;
  dist: number;
  isFloating: boolean;
}

/**
 * Universal Wall-Kick Proximity Query:
 * Detects ALL vertical wall faces in the course:
 *  - Both sides (left -x and right +x) of every longitudinal & floating wall panel (┗, ┛, │, side walls)
 *  - All vertical sides of every platform box
 */
export function findNearbyWall(
  course: CourseData,
  p: PlayerState,
  maxDist = PHYSICS.WALLKICK_PROXIMITY,
  respectCooldown = true
): WallProximityHit | null {
  let best: WallProximityHit | null = null;
  const tangentPad = 0.72;
  const pBot = p.y + 0.05;
  const pTop = p.y + (p.sliding ? PHYSICS.SLIDE_HEIGHT : PHYSICS.STAND_HEIGHT);

  const checkBoxSides = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    isFloating: boolean
  ) => {
    if (pTop < minY - 0.45 || pBot > maxY + 0.45) return;

    const faces: Array<{
      key: string;
      nx: number;
      nz: number;
      signedDist: number;
      inTangent: boolean;
      priorityBias: number;
    }> = [
      {
        key: `${id}:+x`,
        nx: 1,
        nz: 0,
        signedDist: p.x - maxX,
        inTangent: p.z >= minZ - tangentPad && p.z <= maxZ + tangentPad,
        priorityBias: 0,
      },
      {
        key: `${id}:-x`,
        nx: -1,
        nz: 0,
        signedDist: minX - p.x,
        inTangent: p.z >= minZ - tangentPad && p.z <= maxZ + tangentPad,
        priorityBias: 0,
      },
      {
        key: `${id}:+z`,
        nx: 0,
        nz: 1,
        signedDist: p.z - maxZ,
        inTangent: p.x >= minX - tangentPad && p.x <= maxX + tangentPad,
        priorityBias: 0.35,
      },
      {
        key: `${id}:-z`,
        nx: 0,
        nz: -1,
        signedDist: minZ - p.z,
        inTangent: p.x >= minX - tangentPad && p.x <= maxX + tangentPad,
        priorityBias: 0.35,
      },
    ];

    for (const f of faces) {
      if (!f.inTangent) continue;
      if (f.signedDist < -0.28 || f.signedDist > maxDist) continue;
      if (
        respectCooldown &&
        p.sameWallCooldown > 0 &&
        p.lastWallFaceKey === f.key
      ) {
        continue;
      }
      const effectiveDist = Math.abs(f.signedDist) + f.priorityBias;
      if (!best || effectiveDist < best.dist) {
        best = {
          faceKey: f.key,
          normalX: f.nx,
          normalZ: f.nz,
          dist: effectiveDist,
          isFloating,
        };
      }
    }
  };

  for (const wall of course.wallPanels) {
    checkBoxSides(
      wall.id,
      wall.cx - wall.w * 0.5,
      wall.cx + wall.w * 0.5,
      wall.cy - wall.h * 0.5,
      wall.cy + wall.h * 0.5,
      wall.cz - wall.d * 0.5,
      wall.cz + wall.d * 0.5,
      Boolean(wall.isFloating)
    );
  }

  for (const plat of course.platforms) {
    if (p.y > plat.topY + 0.25) continue;
    const botY = plat.topY - (plat.buildingHeight ?? plat.topY + 20);
    checkBoxSides(
      plat.id,
      plat.cx - plat.w * 0.5,
      plat.cx + plat.w * 0.5,
      botY,
      plat.topY,
      plat.cz - plat.d * 0.5,
      plat.cz + plat.d * 0.5,
      false
    );
  }

  return best;
}

export interface GroundHit {
  topY: number;
  section: number;
  goalTier: GoalTier | null;
  isGoldenLedge?: boolean;
  liftId: string | null;
  rotPlatId: string | null;
  slideId: string | null;
  discId: string | null;
  rampId: string | null;
  rampBoostSpeed?: number;
  rampLaunchVy?: number;
  rampEndZ?: number;
}

/**
 * Find the highest walkable surface beneath (x, y, z).
 */
export function queryGroundBelow(
  course: CourseData,
  x: number,
  y: number,
  z: number,
  radius = PHYSICS.PLAYER_RADIUS
): GroundHit | null {
  let best: GroundHit | null = null;
  const r = radius * 0.88;

  // 1. Static Decks & Floating Ledges
  for (const plat of course.platforms) {
    const halfW = plat.w * 0.5 + r;
    const halfD = plat.d * 0.5 + r;
    if (
      x >= plat.cx - halfW &&
      x <= plat.cx + halfW &&
      z >= plat.cz - halfD &&
      z <= plat.cz + halfD
    ) {
      if (plat.topY <= y + PHYSICS.STEP_UP_TOLERANCE && (!best || plat.topY > best.topY)) {
        best = {
          topY: plat.topY,
          section: plat.section,
          goalTier: plat.isGoal ?? null,
          isGoldenLedge: Boolean(plat.isGoldenLedge),
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: null,
        };
      }
    }
  }

  // 2. X / Z Sliding Floors
  for (const sp of course.slidingPlatforms) {
    const halfW = sp.w * 0.5 + r;
    const halfD = sp.d * 0.5 + r;
    if (
      x >= sp.currentX - halfW &&
      x <= sp.currentX + halfW &&
      z >= sp.currentZ - halfD &&
      z <= sp.currentZ + halfD
    ) {
      if (
        sp.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 &&
        (!best || sp.topY > best.topY)
      ) {
        best = {
          topY: sp.topY,
          section: sp.section,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: sp.id,
          discId: null,
          rampId: null,
        };
      }
    }
  }

  // 3. Counter-Rotating Circular Discs
  for (const disc of course.rotatingDiscs) {
    const dist = Math.hypot(x - disc.cx, z - disc.cz);
    if (dist <= disc.radius + r) {
      if (
        disc.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 &&
        (!best || disc.topY > best.topY)
      ) {
        best = {
          topY: disc.topY,
          section: disc.section,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: disc.id,
          rampId: null,
        };
      }
    }
  }

  // 4. Rotating Sky-Bridge Platforms (OBB test matching Three.js rotation.y)
  for (const rp of course.rotatingPlatforms) {
    const dx = x - rp.cx;
    const dz = z - rp.cz;
    const cosA = Math.cos(rp.angle);
    const sinA = Math.sin(rp.angle);
    const lx = dx * cosA - dz * sinA;
    const lz = dx * sinA + dz * cosA;
    const halfLen = rp.length * 0.5 + r;
    const halfWid = rp.width * 0.5 + r;
    if (Math.abs(lx) <= halfLen && Math.abs(lz) <= halfWid) {
      if (
        rp.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 &&
        (!best || rp.topY > best.topY)
      ) {
        best = {
          topY: rp.topY,
          section: rp.section,
          goalTier: null,
          liftId: null,
          rotPlatId: rp.id,
          slideId: null,
          discId: null,
          rampId: null,
        };
      }
    }
  }

  // 5. Vertical Moving Lifts
  for (const lift of course.movingLifts) {
    const halfW = lift.w * 0.5 + r;
    const halfD = lift.d * 0.5 + r;
    if (
      x >= lift.cx - halfW &&
      x <= lift.cx + halfW &&
      z >= lift.cz - halfD &&
      z <= lift.cz + halfD
    ) {
      if (
        lift.currentY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.25 &&
        (!best || lift.currentY > best.topY)
      ) {
        best = {
          topY: lift.currentY,
          section: lift.section,
          goalTier: null,
          liftId: lift.id,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: null,
        };
      }
    }
  }

  // 6. Climbable Inclined Boost Ramps (斜面)
  for (const ramp of course.boostRamps) {
    const halfW = ramp.w * 0.5 + r;
    if (
      x >= ramp.cx - halfW &&
      x <= ramp.cx + halfW &&
      z <= ramp.zStart + r + 0.3 &&
      z >= ramp.zEnd - r - 0.3
    ) {
      const span = Math.max(0.1, ramp.zStart - ramp.zEnd);
      const frac = Math.max(0, Math.min(1, (ramp.zStart - z) / span));
      const rampY = ramp.startY + (ramp.endY - ramp.startY) * frac;
      if (rampY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.55 && (!best || rampY > best.topY)) {
        const rampSection = frac > 0.65 ? Math.min(course.totalFloors, ramp.section + 1) : ramp.section;
        best = {
          topY: rampY,
          section: rampSection,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: ramp.id,
          rampBoostSpeed: ramp.boostSpeed,
          rampLaunchVy: ramp.launchVy,
          rampEndZ: ramp.zEnd,
        };
      }
    }
  }

  return best;
}

/**
 * Step player physics by fixed dt (1/60 s).
 */
export function stepParkourPhysics(
  p: PlayerState,
  input: InputState,
  course: CourseData,
  cameraYaw: number,
  dt: number,
  allowControl: boolean,
  events: PhysicsEvents
): void {
  if (p.goalTier !== null) {
    p.vx *= Math.max(0, 1 - 10 * dt);
    p.vz *= Math.max(0, 1 - 10 * dt);
    p.action = 'goal';
    return;
  }

  // Carry player vertically on moving lift
  if (p.grounded && p.ridingLiftId) {
    const lift = course.movingLifts.find((l) => l.id === p.ridingLiftId);
    if (lift) {
      p.y += lift.currentY - lift.prevY;
    }
  }

  // Carry player horizontally (X only so 16 m/s forward dash is never slowed!) on sliding floor
  if (p.grounded && p.ridingSlideId) {
    const sp = course.slidingPlatforms.find((s) => s.id === p.ridingSlideId);
    if (sp) {
      p.x += sp.currentX - sp.prevX;
    }
  }

  // Carry player laterally on rotating disc (without slowing forward -Z dash)
  if (p.grounded && p.ridingDiscId) {
    const disc = course.rotatingDiscs.find((d) => d.id === p.ridingDiscId);
    if (disc) {
      const dA = disc.angle - disc.prevAngle;
      if (Math.abs(dA) > 1e-7) {
        const dx = p.x - disc.cx;
        const dz = p.z - disc.cz;
        const cosD = Math.cos(dA);
        const sinD = Math.sin(dA);
        p.x = disc.cx + (dx * cosD + dz * sinD);
      }
    }
  }

  // Carry player laterally on rotating platform (without slowing forward -Z dash)
  if (p.grounded && p.ridingRotPlatId) {
    const rp = course.rotatingPlatforms.find((r) => r.id === p.ridingRotPlatId);
    if (rp) {
      const dA = rp.angle - rp.prevAngle;
      if (Math.abs(dA) > 1e-7) {
        const dx = p.x - rp.cx;
        const dz = p.z - rp.cz;
        const cosD = Math.cos(dA);
        const sinD = Math.sin(dA);
        p.x = rp.cx + (dx * cosD + dz * sinD);
      }
    }
  }

  // Decrement timers
  if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  if (p.wallCooldown > 0) p.wallCooldown = Math.max(0, p.wallCooldown - dt);
  if (p.sameWallCooldown > 0) p.sameWallCooldown = Math.max(0, p.sameWallCooldown - dt);
  if (p.wallKickTimer > 0) p.wallKickTimer = Math.max(0, p.wallKickTimer - dt);
  if (p.landTimer > 0) p.landTimer = Math.max(0, p.landTimer - dt);
  if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
  if (p.jumpPadCooldown > 0) p.jumpPadCooldown = Math.max(0, p.jumpPadCooldown - dt);
  if (p.barHitCooldown > 0) p.barHitCooldown = Math.max(0, p.barHitCooldown - dt);
  if (p.pendulumHitCooldown > 0) p.pendulumHitCooldown = Math.max(0, p.pendulumHitCooldown - dt);
  if (p.bumperHitCooldown > 0) p.bumperHitCooldown = Math.max(0, p.bumperHitCooldown - dt);
  if (p.airTrickBufferTimer > 0) p.airTrickBufferTimer = Math.max(0, p.airTrickBufferTimer - dt);

  if (!p.grounded) {
    p.airTime += dt;
  }

  if (p.airTrickActive) {
    p.airTrickTimer += dt;
    if (p.airTrickTimer >= p.airTrickDuration) {
      p.airTrickActive = false;
      p.airTrickAvailable = true;
    }
  }

  if (allowControl && input.jumpPressed) {
    p.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
  }

  // Horizontal steering only (A/D, Left/Right, left stick X).
  // Forward velocity is locked to automatic 16 m/s dash immediately upon GO!
  const steerX = allowControl ? Math.max(-1, Math.min(1, input.moveX)) : 0;
  const targetForwardSpeed = allowControl
    ? p.boostTimer > 0
      ? PHYSICS.BOOST_RUN_SPEED
      : PHYSICS.AUTO_DASH_SPEED
    : 0;

  // Check if player is currently under a low gate
  let underLowGate = false;
  for (const gate of course.lowGates) {
    const inX = Math.abs(p.x - gate.cx) < gate.width * 0.5 + PHYSICS.PLAYER_RADIUS;
    const inZ = Math.abs(p.z - gate.cz) < gate.depth * 0.5 + PHYSICS.PLAYER_RADIUS + 0.15;
    const inY = p.y >= gate.floorY - 0.3 && p.y < gate.floorY + gate.clearanceY + 0.5;
    if (inX && inZ && inY) {
      underLowGate = true;
      break;
    }
  }

  // ===== CONTINUOUS AERIAL VERTICAL FLIP TRICK (Shift / Slide in mid-air; re-input after each spin!) =====
  if (allowControl && !p.grounded) {
    if (input.slidePressed) {
      if (p.airTrickActive) {
        // Buffer next spin if tapped just before current 360° flip completes
        p.airTrickBufferTimer = 0.14;
      } else if (p.airTrickAvailable) {
        p.airTrickAvailable = false;
        p.airTrickActive = true;
        p.airTrickTimer = 0;
        p.airTrickDuration = PHYSICS.AIR_TRICK_DURATION;
        p.airTrickPendingLanding = true;
        p.airSpinCount += 1;
        p.airTrickBufferTimer = 0;
        events.onAirTrickStart(p.airSpinCount, p.airTime);
      }
    } else if (p.airTrickBufferTimer > 0 && !p.airTrickActive && p.airTrickAvailable) {
      p.airTrickAvailable = false;
      p.airTrickActive = true;
      p.airTrickTimer = 0;
      p.airTrickDuration = PHYSICS.AIR_TRICK_DURATION;
      p.airTrickPendingLanding = true;
      p.airSpinCount += 1;
      p.airTrickBufferTimer = 0;
      events.onAirTrickStart(p.airSpinCount, p.airTime);
    }
  }

  // ===== GROUND SLIDE (Shift / Slide while grounded; preserves 16 m/s forward dash!) =====
  if (allowControl && p.grounded && !p.sliding && (input.slidePressed || input.slideHeld)) {
    p.sliding = true;
    p.slideTimer = PHYSICS.SLIDE_DURATION;
    events.onSlideStart();
  }

  if (p.sliding) {
    p.slideTimer -= dt;
    const targetVx = steerX * PHYSICS.STEER_SPEED * 0.85;
    const slideAccel = Math.abs(steerX) > 0.05 ? 42.0 : 24.0;
    p.vx += (targetVx - p.vx) * Math.min(1, slideAccel * dt);
    if ((p.slideTimer <= 0 && !input.slideHeld && !underLowGate) || !p.grounded) {
      if (!underLowGate) {
        p.sliding = false;
      } else {
        p.slideTimer = 0.08;
      }
    }
  }

  // ===== AUTOMATIC 16 m/s FORWARD DASH + RESPONSIVE HORIZONTAL STEERING =====
  if (!allowControl) {
    p.vx = 0;
    p.vz = 0;
  } else {
    // Lock forward velocity to at least 16 m/s (smoothly easing down from boost pads/ramps)
    const desiredVz = -targetForwardSpeed;
    if (p.vz > desiredVz) {
      p.vz = desiredVz;
    } else {
      p.vz += (desiredVz - p.vz) * Math.min(1, 6.0 * dt);
    }

    if (!p.sliding) {
      const targetVx = steerX * PHYSICS.STEER_SPEED;
      const airAccel = p.wallKickTimer > 0.11 ? 11.5 : PHYSICS.AIR_ACCEL;
      const accel = p.grounded
        ? Math.abs(steerX) > 0.05
          ? PHYSICS.GROUND_ACCEL
          : PHYSICS.GROUND_FRICTION
        : Math.abs(steerX) > 0.05
          ? airAccel
          : PHYSICS.AIR_FRICTION;

      const factor = Math.min(1, accel * dt);
      p.vx += (targetVx - p.vx) * factor;
    }
  }

  // ===== JUMP / UNIVERSAL WALL-KICK / DOUBLE JUMP =====
  p.wallRunning = false;
  p.wallSide = 0;

  // 1) Normal Ground / Coyote Jump
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !underLowGate) {
    p.jumpBufferTimer = 0;
    p.coyoteTimer = 0;
    p.grounded = false;
    p.fromJumpPad = false;
    p.ridingLiftId = null;
    p.ridingRotPlatId = null;
    p.ridingSlideId = null;
    p.ridingDiscId = null;
    p.sliding = false;
    p.vy = PHYSICS.JUMP_VEL;
    events.onJump();
  }
  // 2) Universal Wall-Kick (ALL walls: longitudinal side walls, ┗/┛, │ panels, platforms — maintains 16 m/s forward!)
  else if (
    allowControl &&
    !p.grounded &&
    p.coyoteTimer <= 0 &&
    p.jumpBufferTimer > 0 &&
    p.wallCooldown <= 0
  ) {
    const wallHit = findNearbyWall(course, p, PHYSICS.WALLKICK_PROXIMITY, true);
    if (wallHit) {
      p.jumpBufferTimer = 0;
      p.wallCooldown = 0.05;
      p.sameWallCooldown = 0.22;
      p.lastWallFaceKey = wallHit.faceKey;
      p.wallKickTimer = 0.21;
      p.wallNormalX = wallHit.normalX;
      p.wallNormalZ = wallHit.normalZ;
      p.sliding = false;
      p.fromJumpPad = false;

      p.vy = PHYSICS.WALLKICK_UP;
      // Lateral kick away from wall + steering influence; NEVER slow forward speed!
      const kickDirX =
        wallHit.normalX !== 0
          ? wallHit.normalX
          : Math.abs(steerX) > 0.1
            ? Math.sign(steerX)
            : p.x >= 0
              ? -1
              : 1;
      p.vx = kickDirX * PHYSICS.WALLKICK_OUT + steerX * 4.4;
      p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
      events.onWallKick();
    }
    // 3) Double Jump in mid-air (when not near a wall; resets on landing!)
    else if (p.doubleJumpAvailable) {
      p.jumpBufferTimer = 0;
      p.doubleJumpAvailable = false;
      p.fromJumpPad = false;
      p.vy = PHYSICS.DOUBLE_JUMP_VEL;
      if (Math.abs(steerX) > 0.08) {
        p.vx = p.vx * 0.35 + steerX * PHYSICS.STEER_SPEED * 0.65;
      }
      p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
      events.onDoubleJump();
    }
  }

  // Variable jump height (short tap) — NEVER cut jump-pad arcs short!
  if (
    !p.grounded &&
    p.vy > 4.0 &&
    !input.jumpHeld &&
    p.wallKickTimer <= 0 &&
    p.jumpPadCooldown <= 0 &&
    !p.fromJumpPad
  ) {
    p.vy -= PHYSICS.GRAVITY * 0.48 * dt;
  }

  // Gravity + gentle wall-slide assist when falling right next to any wall
  if (!p.grounded) {
    p.vy -= PHYSICS.GRAVITY * dt;
    if (p.vy <= 0) {
      p.fromJumpPad = false;
    }
    if (p.vy < -34) p.vy = -34;

    if (allowControl && p.vy < -0.8 && p.wallKickTimer <= 0) {
      const slideWall = findNearbyWall(course, p, PHYSICS.WALL_SLIDE_PROXIMITY, false);
      if (slideWall) {
        if (p.vy < PHYSICS.WALL_SLIDE_MAX_FALL) {
          p.vy = PHYSICS.WALL_SLIDE_MAX_FALL;
        }
        p.wallRunning = true;
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);
        const dotR = slideWall.normalX * rightX + slideWall.normalZ * rightZ;
        p.wallSide = dotR < 0 ? 1 : -1;
        p.wallStepTimer += dt;
        if (p.wallStepTimer >= 0.22) {
          p.wallStepTimer = 0;
          events.onWallRunStep();
        }
      }
    }
  }

  // Integrate horizontal motion
  const prevX = p.x;
  const prevY = p.y;
  const prevZ = p.z;

  p.x += p.vx * dt;
  p.z += p.vz * dt;

  // Low-gate beam collision
  const playerHeight = p.sliding ? PHYSICS.SLIDE_HEIGHT : PHYSICS.STAND_HEIGHT;
  for (const gate of course.lowGates) {
    const beamBottom = gate.floorY + gate.clearanceY;
    const beamTop = beamBottom + gate.beamHeight;
    const playerBottom = p.y;
    const playerTop = p.y + playerHeight;

    const overlapsY = playerTop > beamBottom && playerBottom < beamTop;
    const overlapsX = Math.abs(p.x - gate.cx) < gate.width * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfD = gate.depth * 0.5 + PHYSICS.PLAYER_RADIUS;
    const overlapsZ = Math.abs(p.z - gate.cz) < halfD;

    if (overlapsY && overlapsX && overlapsZ) {
      if (prevZ >= gate.cz) {
        p.z = gate.cz + halfD + 0.01;
      } else {
        p.z = gate.cz - halfD - 0.01;
      }
      p.vz = 0;
    }
  }

  // Solid side AABB collision for all wall panels (deflects laterally so 16 m/s forward dash is NEVER stopped!)
  for (const wall of course.wallPanels) {
    const halfW = wall.w * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfH = wall.h * 0.5;
    const halfD = wall.d * 0.5 + PHYSICS.PLAYER_RADIUS;
    if (
      p.y + playerHeight > wall.cy - halfH + 0.05 &&
      p.y < wall.cy + halfH - 0.05 &&
      Math.abs(p.x - wall.cx) < halfW &&
      Math.abs(p.z - wall.cz) < halfD
    ) {
      const sgn = Math.sign(prevX - wall.cx || p.x - wall.cx || (p.x >= 0 ? -1 : 1));
      p.x = wall.cx + sgn * (halfW + 0.005);
      if ((sgn > 0 && p.vx < 0) || (sgn < 0 && p.vx > 0)) p.vx = 0;
    }
  }

  // Integrate vertical motion
  p.y += p.vy * dt;

  // ===== HIGH-ALTITUDE HEART RING PASS-THROUGH CHECK (+1,000,000 pts, once per run, descending only!) =====
  const hr = course.heartRing;
  if (!p.heartRingCleared && prevZ >= hr.z && p.z <= hr.z && p.vy < -0.5) {
    const frac = (prevZ - hr.z) / Math.max(1e-5, prevZ - p.z);
    const ix = prevX + (p.x - prevX) * frac;
    const iy = prevY + (p.y - prevY) * frac;
    const centerY = iy + 0.85;
    const nx = (ix - hr.x) / hr.radiusX;
    const ny = (centerY - hr.y) / hr.radiusY;
    if (nx * nx + ny * ny <= 1.0) {
      p.heartRingCleared = true;
      p.heartRingBonus = hr.bonusPoints;
      p.trickScore += hr.bonusPoints;
      events.onHeartRingPass(hr.bonusPoints);
    }
  }

  // ===== SPINNING BARS COLLISION (sideways + upward bounce ONLY; maintains 16 m/s forward!) =====
  if (p.barHitCooldown <= 0) {
    for (const bar of course.spinningBars) {
      const barBot = bar.cy - bar.radius;
      const barTop = bar.cy + bar.radius;
      if (p.y + playerHeight < barBot || p.y > barTop) continue;

      const dirX = Math.cos(bar.angle);
      const dirZ = -Math.sin(bar.angle);
      const halfLen = bar.length * 0.5;
      const relX = p.x - bar.cx;
      const relZ = p.z - bar.cz;
      const proj = Math.max(-halfLen, Math.min(halfLen, relX * dirX + relZ * dirZ));
      const closestX = bar.cx + dirX * proj;
      const closestZ = bar.cz + dirZ * proj;
      const dx = p.x - closestX;
      const dz = p.z - closestZ;
      const dist = Math.hypot(dx, dz);

      if (dist < bar.radius + PHYSICS.PLAYER_RADIUS) {
        const sweepSgn = Math.sign(bar.angularSpeed * (proj >= 0 ? 1 : -1)) || 1;
        const sideSgn =
          Math.abs(dx) > 0.08
            ? Math.sign(dx)
            : dirZ * sweepSgn !== 0
              ? Math.sign(dirZ * sweepSgn)
              : p.x >= bar.cx
                ? 1
                : -1;

        p.x += sideSgn * 0.42;
        p.vx = sideSgn * 10.8;
        p.vy = Math.max(p.vy, 6.4);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.barHitCooldown = 0.36;
        events.onBarBump();
        break;
      }
    }
  }

  // ===== SWINGING PENDULUMS COLLISION (sideways + upward bounce ONLY; maintains 16 m/s forward!) =====
  if (p.pendulumHitCooldown <= 0) {
    const pCenterY = p.y + playerHeight * 0.5;
    for (const pend of course.pendulums) {
      const dx = p.x - pend.bobX;
      const dy = pCenterY - pend.bobY;
      const dz = p.z - pend.bobZ;
      const minDist = pend.bobRadius + PHYSICS.PLAYER_RADIUS + 0.12;
      if (Math.abs(dz) > minDist + 0.3) continue;
      const dist = Math.hypot(dx, dy * 0.7, dz);
      if (dist < minDist) {
        const pushX = Math.abs(dx) > 0.05 ? Math.sign(dx) : Math.cos(pend.angle) >= 0 ? 1 : -1;
        p.x += pushX * 0.45;
        p.vx = pushX * 11.4;
        p.vy = Math.max(p.vy, 6.8);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.airTrickAvailable = true;
        p.pendulumHitCooldown = 0.38;
        events.onPendulumBump();
        break;
      }
    }
  }

  // ===== BOUNCY BUMPERS COLLISION (sideways + upward bounce ONLY; maintains 16 m/s forward!) =====
  if (p.bumperHitCooldown <= 0) {
    for (const bmp of course.bumpers) {
      if (p.y + playerHeight < bmp.baseY || p.y > bmp.baseY + bmp.height) continue;
      const dx = p.x - bmp.x;
      const dz = p.z - bmp.z;
      const dist = Math.hypot(dx, dz);
      const minDist = bmp.radius + PHYSICS.PLAYER_RADIUS;
      if (dist < minDist) {
        const sideSgn = Math.abs(dx) > 0.05 ? Math.sign(dx) : p.x >= 0 ? -1 : 1;
        p.x = bmp.x + sideSgn * (minDist + 0.16);
        p.vx = sideSgn * (bmp.bounceSpeed * 1.12);
        p.vy = Math.max(p.vy, bmp.bounceVy);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.airTrickAvailable = true;
        p.bumperHitCooldown = 0.25;
        bmp.hitPulse = 1.0;
        events.onBumperBounce();
        break;
      }
    }
  }

  // ===== JUMP PAD TRIGGER CHECK (Including high-altitude Sky Bonus Jump Pads!) =====
  if (p.jumpPadCooldown <= 0) {
    for (const pad of course.jumpPads) {
      const distXZ = Math.hypot(p.x - pad.x, p.z - pad.z);
      const yTol = pad.isSkyPad ? 1.15 : 0.95;
      const inRangeY =
        Math.abs(p.y - pad.y) <= yTol ||
        (prevY >= pad.y - 0.5 && p.y <= pad.y + yTol);
      if (distXZ <= pad.radius + PHYSICS.PLAYER_RADIUS * 0.8 && inRangeY) {
        p.y = pad.y + 0.2;
        p.vy = pad.launchVy;
        if (allowControl) {
          if (pad.isSkyPad && pad.boostFwd === undefined) {
            // Exact 16 m/s forward dash for reverse-calculated sky-pad & Heart Ring parabola!
            p.boostTimer = 0;
            p.vz = -PHYSICS.AUTO_DASH_SPEED;
          } else {
            p.vz = Math.min(
              p.vz,
              -(pad.boostFwd ? Math.max(PHYSICS.AUTO_DASH_SPEED, pad.boostFwd) : PHYSICS.AUTO_DASH_SPEED)
            );
          }
        }
        p.grounded = false;
        p.fromJumpPad = true;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.coyoteTimer = 0;
        p.doubleJumpAvailable = true;
        if (!p.airTrickActive) {
          p.airTrickAvailable = true;
        }
        p.jumpPadCooldown = 0.28;
        p.lastLandedY = pad.y;
        events.onJumpPad(Boolean(pad.isSkyPad), Boolean(pad.isFinalSkyPad));
        break;
      }
    }
  }

  // Helper to settle pending multi-spin tricks (used on both landing and mid-air goal crossing!)
  const settlePendingAirTricks = (
    landedFloor: number,
    isGoldenLedge: boolean,
    settledInAir: boolean
  ) => {
    if (!p.airTrickPendingLanding) return;
    p.airTrickPendingLanding = false;
    p.airTrickActive = false;

    const reward = computeAirTrickReward(p, landedFloor, isGoldenLedge);
    p.trickChain = reward.nextChain;
    p.trickScore += reward.total;
    p.trickOnlyScore += reward.total;
    if (p.trickChain > p.maxTrickChain) {
      p.maxTrickChain = p.trickChain;
    }
    p.lastTrickLandY = p.y;
    p.lastTrickFloor = landedFloor;
    events.onAirTrickLand(
      reward.total,
      p.trickChain,
      landedFloor,
      landedFloor,
      reward.chainBonus,
      reward.goldenBonus,
      reward.spinCount,
      reward.airTime,
      reward.multiSpinBonus,
      settledInAir
    );
  };

  // Resolve landing on decks, ledges, moving platforms, discs, bridges, lifts, or ramps
  const ground = queryGroundBelow(course, p.x, Math.max(prevY, p.y), p.z);
  p.groundBelowY = ground ? ground.topY : null;

  if (
    ground &&
    p.vy <= 0.8 &&
    p.y <= ground.topY + 0.24 &&
    prevY >= ground.topY - PHYSICS.STEP_UP_TOLERANCE - 0.38
  ) {
    const impactSpeed = -p.vy;
    const wasAirborne = !p.grounded;
    const prevFloor = p.currentSection;
    p.y = ground.topY;
    p.vy = 0;
    p.grounded = true;
    p.fromJumpPad = false;
    p.wallRunning = false;
    p.wallSide = 0;
    p.sameWallCooldown = 0;
    p.lastWallFaceKey = '';
    p.coyoteTimer = PHYSICS.COYOTE_TIME;
    p.doubleJumpAvailable = true;
    p.airTrickAvailable = true;
    p.airTrickBufferTimer = 0;
    p.ridingLiftId = ground.liftId;
    p.ridingRotPlatId = ground.rotPlatId;
    p.ridingSlideId = ground.slideId;
    p.ridingDiscId = ground.discId;

    // Boost Ramp acceleration & smooth upper-layer transition
    if (ground.rampId && ground.rampBoostSpeed) {
      const wasBoosted = p.boostTimer > 0.4;
      p.boostTimer = 0.75;
      if (allowControl) {
        p.vz = Math.min(p.vz, -Math.max(PHYSICS.AUTO_DASH_SPEED, ground.rampBoostSpeed));
      }
      if (!wasBoosted) {
        events.onBoostRamp();
      }
      if (ground.rampEndZ !== undefined && p.z <= ground.rampEndZ + 0.8 && ground.rampLaunchVy) {
        p.grounded = false;
        p.vy = ground.rampLaunchVy;
        if (allowControl) {
          p.vz = Math.min(p.vz, -Math.max(PHYSICS.AUTO_DASH_SPEED, ground.rampBoostSpeed));
        }
        p.coyoteTimer = 0;
        p.lastLandedY = ground.topY;
      }
    }

    if (ground.topY > p.maxLandedAltitude) {
      p.maxLandedAltitude = ground.topY;
    }

    const landedFloor = Math.max(1, Math.min(course.totalFloors, ground.section));

    if (wasAirborne) {
      if (p.airTrickPendingLanding) {
        settlePendingAirTricks(landedFloor, Boolean(ground.isGoldenLedge), false);
      } else if (landedFloor < prevFloor) {
        // Dropped to a lower layer -> reset consecutive trick bonus
        p.trickChain = 0;
      }

      p.airTime = 0;
      p.airSpinCount = 0;
      p.lastLandedY = ground.topY;

      if (impactSpeed > 3.5) {
        p.landTimer = 0.16;
        events.onLand(impactSpeed);
      }
    }

    p.currentSection = landedFloor;
  } else {
    if (p.grounded) {
      const under = queryGroundBelow(course, p.x, p.y, p.z);
      if (!under || Math.abs(under.topY - p.y) > 0.45) {
        p.grounded = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
      }
    }
    if (!p.grounded) {
      p.currentSection = getFloorFromY(p.y, course.floorHeights);
    }
  }

  // Prevent clipping horizontally into platform sides below their topY (deflect laterally, never stop forward dash!)
  for (const plat of course.platforms) {
    if (p.y >= plat.topY - 0.18) continue;
    const botY = plat.topY - (plat.buildingHeight ?? plat.topY + 20);
    if (p.y + playerHeight <= botY) continue;
    const halfW = plat.w * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfD = plat.d * 0.5 + PHYSICS.PLAYER_RADIUS;
    if (Math.abs(p.x - plat.cx) < halfW && Math.abs(p.z - plat.cz) < halfD) {
      const sgn = Math.sign(prevX - plat.cx || p.x - plat.cx || 1);
      p.x = plat.cx + sgn * (halfW + 0.01);
      if ((sgn > 0 && p.vx < 0) || (sgn < 0 && p.vx > 0)) p.vx = 0;
    }
  }

  // Update facing yaw smoothly toward horizontal movement
  const hSpeed = Math.hypot(p.vx, p.vz);
  if (hSpeed > 0.55) {
    const targetYaw = Math.atan2(-p.vx, -p.vz);
    let diff = targetYaw - p.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.facingYaw += diff * Math.min(1, 14 * dt);
  }

  // Footstep sound cadence while running
  if (p.grounded && !p.sliding && hSpeed > 2.0) {
    p.stepTimer += dt * (hSpeed / PHYSICS.RUN_SPEED);
    if (p.stepTimer >= 0.25) {
      p.stepTimer = 0;
      events.onFootstep();
    }
  } else {
    p.stepTimer = 0.12;
  }

  p.altitude = Math.max(0, p.y);

  // ===== PARALLEL GOAL LINE CHECK (Any Layer 1F..5F crossing z <= goalZ finishes!) =====
  if (p.z <= course.goalZ) {
    const goalFloor = p.grounded
      ? Math.max(1, Math.min(course.totalFloors, p.currentSection))
      : getFloorFromY(p.y, course.floorHeights);
    // Settle any pending mid-air spin tricks even when crossing the finish line in mid-air!
    if (p.airTrickPendingLanding) {
      settlePendingAirTricks(goalFloor, false, !p.grounded);
    }
    p.airTime = 0;
    p.airSpinCount = 0;
    const tier: GoalTier =
      goalFloor >= 5 ? 'gold' : goalFloor >= 3 ? 'silver' : 'bronze';
    p.goalFloor = goalFloor;
    p.goalTier = tier;
    p.currentSection = goalFloor;
    p.action = 'goal';
    events.onGoal(tier, goalFloor);
    return;
  }

  // Fall off the outer course edge into the ocean -> respawn nearby on 1F WITHOUT rewinding Z!
  if (p.y < -5.5) {
    respawnNearCurrentZ(p, course);
    events.onRespawn(1);
    return;
  }

  // Determine animation action state
  if (p.airTrickActive) {
    p.action = 'trick';
  } else if (p.wallRunning) {
    p.action = 'wallrun';
  } else if (p.wallKickTimer > 0) {
    p.action = 'wallkick';
  } else if (p.sliding) {
    p.action = 'slide';
  } else if (!p.grounded) {
    if (p.vy > 1.2) {
      p.action = !p.doubleJumpAvailable ? 'doublejump' : 'jump';
    } else {
      p.action = 'fall';
    }
  } else if (p.landTimer > 0 && hSpeed < 2.2) {
    p.action = 'land';
  } else if (hSpeed > 0.7) {
    p.action = 'run';
  } else {
    p.action = 'idle';
  }
}
