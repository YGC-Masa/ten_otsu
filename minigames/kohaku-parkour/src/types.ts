export type GameScreen = 'title' | 'playing' | 'gameover';

export type GoalTier = 'bronze' | 'silver' | 'gold';

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'doublejump'
  | 'trick'
  | 'fall'
  | 'wallrun'
  | 'wallkick'
  | 'slide'
  | 'land'
  | 'goal';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface PlatformBox {
  id: string;
  section: number; // Floor 1..5
  cx: number;
  topY: number;
  cz: number;
  w: number; // X width
  d: number; // Z depth
  buildingHeight?: number;
  /** Visual slab thickness for floating playground decks */
  deckThickness?: number;
  facadeColor: string;
  trimColor?: string;
  isGoal?: GoalTier;
  isShortcut?: boolean;
  isRescue?: boolean;
  hasParapet?: boolean;
  /** True when part of a floating ┗ or ┛ wall-kick ledge */
  isLedge?: boolean;
  /** True for 5F golden high-risk side ledges (+5,000 extra trick landing bonus) */
  isGoldenLedge?: boolean;
}

export interface WallRunPanel {
  id: string;
  section: number; // Floor 1..5
  /** Center position of the wall panel */
  cx: number;
  cy: number;
  cz: number;
  /** Thickness in X, height in Y, length in Z */
  w: number;
  h: number;
  d: number;
  /** Legacy hint; universal wall-kick works on ALL 4 vertical faces (both sides)! */
  normalX: -1 | 1;
  /** True when suspended in mid-air as an independent floating wall */
  isFloating?: boolean;
  /** True when part of an opposing wall-kick pair */
  isShaft?: boolean;
  /** Visual/structural hint for longitudinal side walls, ┗/┛ walls, and │ panels */
  shapeKind?: 'side' | 'L' | 'J' | 'panel';
  /** True for 5F golden floating side walls */
  isGolden?: boolean;
}

export interface SpinningBar {
  id: string;
  section: number; // Floor 1..5
  cx: number;
  /** Bar center height Y */
  cy: number;
  cz: number;
  /** Total tip-to-tip bar length */
  length: number;
  /** Cross-section radius of the bar */
  radius: number;
  /** Angular speed in rad/s (positive = CCW around +Y) */
  angularSpeed: number;
  phase: number;
  /** Runtime current angle in radians */
  angle: number;
  /** Optional visual distinction for high (slide-under) vs low (jump-over) bars */
  isHighBar?: boolean;
  /** Floor Y beneath the pylon so the central post rests cleanly on the deck */
  baseY?: number;
}

export interface Pendulum {
  id: string;
  section: number; // Floor 1..5
  pivotX: number;
  pivotY: number;
  pivotZ: number;
  armLength: number;
  bobRadius: number;
  /** Maximum swing angle in radians */
  maxAngle: number;
  /** Swing angular frequency in rad/s */
  speed: number;
  phase: number;
  /** Floor Y beneath the overhead gantry */
  baseY: number;
  /** Width of the overhead arch/gantry */
  frameWidth: number;
  /** Runtime current swing angle in radians */
  angle: number;
  /** Runtime bob center position */
  bobX: number;
  bobY: number;
  bobZ: number;
}

export interface RotatingPlatform {
  id: string;
  section: number; // Floor 1..5
  cx: number;
  topY: number;
  cz: number;
  /** Full length along local X axis */
  length: number;
  /** Width along local Z axis */
  width: number;
  thickness: number;
  /** Angular speed in rad/s */
  angularSpeed: number;
  phase: number;
  /** Runtime angles in radians */
  angle: number;
  prevAngle: number;
}

export interface SlidingPlatform {
  id: string;
  section: number; // Floor 1..5
  baseCx: number;
  topY: number;
  baseCz: number;
  w: number;
  d: number;
  thickness: number;
  /** Horizontal oscillation amplitude along X (left/right) */
  amplitudeX: number;
  /** Horizontal oscillation amplitude along Z (forward/back) */
  amplitudeZ: number;
  /** Angular frequency in rad/s */
  speed: number;
  phase: number;
  /** Runtime current/previous center X and Z */
  currentX: number;
  prevX: number;
  currentZ: number;
  prevZ: number;
  color: string;
  trimColor: string;
}

export interface RotatingDisc {
  id: string;
  section: number; // Floor 1..5
  cx: number;
  topY: number;
  cz: number;
  radius: number;
  thickness: number;
  /** Angular speed in rad/s (+ CCW, - CW) */
  angularSpeed: number;
  phase: number;
  angle: number;
  prevAngle: number;
  primaryColor: string;
  accentColor: string;
}

export interface Bumper {
  id: string;
  section: number; // Floor 1..5
  x: number;
  baseY: number;
  z: number;
  radius: number;
  height: number;
  bounceSpeed: number;
  bounceVy: number;
  /** Runtime squash-pulse timer for visual feedback */
  hitPulse: number;
}

export interface LowGate {
  id: string;
  section: number;
  cx: number;
  floorY: number;
  cz: number;
  width: number;
  clearanceY: number;
  beamHeight: number;
  depth: number;
}

export interface JumpPad {
  id: string;
  section: number;
  x: number;
  y: number;
  z: number;
  radius: number;
  launchVy: number;
  boostFwd?: number;
  /** True for floating sky bonus jump pads above 5F */
  isSkyPad?: boolean;
  /** True for the final high-altitude mega jump pad launching into the Heart Ring */
  isFinalSkyPad?: boolean;
}

export interface HeartRing {
  x: number;
  y: number;
  z: number;
  radiusX: number;
  radiusY: number;
  bonusPoints: number;
}

export interface SkyGuideArc {
  fromX: number;
  fromY: number;
  fromZ: number;
  launchVy: number;
  duration: number;
  isHeartArc?: boolean;
}

export interface MovingLift {
  id: string;
  section: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
  minY: number;
  maxY: number;
  speed: number;
  phase: number;
  currentY: number;
  prevY: number;
}

export interface BoostRamp {
  id: string;
  section: number;
  cx: number;
  zStart: number;
  zEnd: number;
  startY: number;
  endY: number;
  w: number;
  boostSpeed: number;
  launchVy: number;
}

export interface AltitudeSign {
  x: number;
  y: number;
  z: number;
  altitude: number;
  label?: string;
  yaw?: number;
}

export interface CheckpointData {
  section: number; // Floor 1..5
  x: number;
  y: number;
  z: number;
  headingY: number; // radians, 0 = -Z
}

export interface GuideArrowData {
  x: number;
  y: number;
  z: number;
  yaw: number; // 0 = -Z
  pitch?: number;
  style: 'main' | 'shortcut' | 'gold' | 'silver' | 'bronze' | 'white';
}

export interface WaypointData {
  floor: number;
  x: number;
  y: number;
  z: number;
  preferredYaw?: number;
}

export interface CourseData {
  totalFloors: number;
  startZ: number;
  goalZ: number;
  courseLength: number;
  floorHeights: number[];
  platforms: PlatformBox[];
  wallPanels: WallRunPanel[];
  spinningBars: SpinningBar[];
  pendulums: Pendulum[];
  rotatingPlatforms: RotatingPlatform[];
  slidingPlatforms: SlidingPlatform[];
  rotatingDiscs: RotatingDisc[];
  bumpers: Bumper[];
  lowGates: LowGate[];
  jumpPads: JumpPad[];
  movingLifts: MovingLift[];
  boostRamps: BoostRamp[];
  altitudeSigns: AltitudeSign[];
  checkpoints: CheckpointData[];
  arrows: GuideArrowData[];
  waypoints: WaypointData[];
  heartRing: HeartRing;
  skyGuideArcs: SkyGuideArc[];
  spawn: CheckpointData;
  fallResetOffset: number;
}

export interface BestRecord {
  goalFloor: number; // 1..5
  trickScore: number;
  time: number;
  tier: GoalTier;
}

export interface InputState {
  moveX: number; // -1..1 (right positive)
  moveY: number; // -1..1 (forward positive)
  jumpHeld: boolean;
  jumpPressed: boolean;
  slideHeld: boolean;
  slidePressed: boolean;
  restartPressed: boolean;
  usingTouch: boolean;
}

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facingYaw: number; // 0 = -Z
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  doubleJumpAvailable: boolean;
  airTrickAvailable: boolean;
  airTrickActive: boolean;
  airTrickTimer: number;
  airTrickDuration: number;
  airTrickPendingLanding: boolean;
  airTrickBufferTimer: number;
  airTime: number;
  airSpinCount: number;
  fromJumpPad: boolean;
  heartRingCleared: boolean;
  heartRingBonus: number;
  trickOnlyScore: number;
  trickScore: number;
  trickChain: number;
  maxTrickChain: number;
  lastLandedY: number;
  lastTrickLandY: number;
  lastTrickFloor: number;
  maxLandedAltitude: number;
  boostTimer: number;
  jumpPadCooldown: number;
  barHitCooldown: number;
  pendulumHitCooldown: number;
  bumperHitCooldown: number;
  sliding: boolean;
  slideTimer: number;
  wallRunning: boolean;
  wallSide: -1 | 0 | 1; // -1 = wall on left, +1 = wall on right (for lean visual)
  wallNormalX: number;
  wallNormalZ: number;
  wallRunTimer: number;
  wallCooldown: number;
  sameWallCooldown: number;
  lastWallFaceKey: string;
  wallKickTimer: number;
  wallIsShaft: boolean;
  landTimer: number;
  action: PlayerAction;
  currentSection: number; // Current floor 1..5
  highestCheckpoint: number;
  altitude: number; // current Y in meters
  groundBelowY: number | null;
  goalTier: GoalTier | null;
  goalFloor: number | null;
  stepTimer: number;
  wallStepTimer: number;
  ridingLiftId: string | null;
  ridingRotPlatId: string | null;
  ridingSlideId: string | null;
  ridingDiscId: string | null;
}

export interface GameHandle {
  state: {
    screen: GameScreen;
    score: number;
    lives: number;
    floor: number;
    totalFloors: number;
    section: number;
    multiplier: number;
    remainingDistance: number;
    altitude: number;
    maxAltitude: number;
    trickScore: number;
    trickOnlyScore: number;
    trickChain: number;
    airTime: number;
    airSpinCount: number;
    heartRingCleared: boolean;
    heartRingBonus: number;
    elapsed: number;
    countdown: number;
    goalTier: GoalTier | null;
    goalFloor: number | null;
    best: BestRecord | null;
    player: {
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      grounded: boolean;
      doubleJumpAvailable: boolean;
      airTrickActive: boolean;
      action: PlayerAction;
    };
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startGame(): void;
  restartRun(): void;
  teleportToFloor(floor: number): void;
  teleportToSection(section: number): void;
  teleportToSkyRoute(): void;
  teleportToGoal(tier?: GoalTier): void;
}

declare global {
  interface Window {
    game?: GameHandle;
  }
}
