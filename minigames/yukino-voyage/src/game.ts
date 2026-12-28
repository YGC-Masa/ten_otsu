import * as THREE from 'three';
import type {
  GameScreen,
  HudSnapshot,
  LeaderboardEntry,
  LockReticleSnapshot,
  RadarChestBlip,
  RadarShipBlip,
  ScoreBreakdown,
} from './types';
import {
  WorldRenderer,
  createBroadsideArcMesh,
  createCloudCluster,
  createEnemyTelegraphMesh,
  createKrakenEyesRig,
  createKrakenTentaclesRig,
  createKrakenWarningCircleMesh,
  createLockRingMesh,
  type KrakenTentacleArm,
} from './world';
import { recordRunToTop5 } from './storage';

interface ShipUnit {
  id: number;
  isFlagship: boolean;
  group: THREE.Group;
  x: number;
  z: number;
  yaw: number;
  speed: number;
  turnRate: number;
  orbitDir: -1 | 1;
  preferredRange: number;
  hp: number;
  maxHp: number;
  fireCooldown: number;
  sinking: boolean;
  sinkTime: number;
  hitFlash: number;
  phase: number;
  radius: number;
}

interface KrakenSlamTelegraph {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  x: number;
  z: number;
  radius: number;
  elapsed: number;
  duration: number;
}

interface KrakenBoss {
  group: THREE.Group;
  model: THREE.Object3D;
  arms: KrakenTentacleArm[];
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  attackCooldown: number;
  slamAnimTimer: number;
  sinking: boolean;
  sinkTime: number;
  hitFlash: number;
  splashTimer: number;
  telegraph: KrakenSlamTelegraph | null;
}

type CombatTarget =
  | { kind: 'ship'; ship: ShipUnit; x: number; z: number; radius: number; label: string }
  | { kind: 'kraken'; kraken: KrakenBoss; x: number; z: number; radius: number; label: string };

interface EnemyTelegraph {
  shipId: number;
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  originX: number;
  originZ: number;
  targetX: number;
  targetZ: number;
  elapsed: number;
  duration: number;
  salvoCount: number;
  isFlagship: boolean;
}

interface Projectile {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  originX: number;
  originZ: number;
  fromPlayer: boolean;
  allowTCross: boolean;
  damage: number;
  isTCross: boolean;
  life: number;
}

interface TreasureChest {
  mesh: THREE.Object3D;
  x: number;
  z: number;
  bobPhase: number;
  life: number;
}

interface VfxParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  scaleRate: number;
  life: number;
  maxLife: number;
}

interface TargetLockInfo {
  target: CombatTarget;
  dist: number;
  isTCross: boolean;
}

const BATTLE_DURATION = 90.0;
const BOSS_SPAWN_TIME_LEFT = 25.0;
const PLAYER_MAX_HP = 5;
const PLAYER_INVULN_TIME = 1.5;
const TURBO_DURATION = 2.0;
const TURBO_COOLDOWN = 6.0;
const CANNON_RELOAD = 0.48;

const FLAGSHIP_MAX_HP = 26;
const KRAKEN_MAX_HP = 24;
const KRAKEN_ATTACK_INTERVAL = 4.0;
const KRAKEN_WARNING_DURATION = 1.6;
const KRAKEN_SLAM_RADIUS = 6.2;

const PLAYER_CRUISE_SPEED = 14.0;
const PLAYER_BRAKE_SPEED = PLAYER_CRUISE_SPEED * 0.35; // 4.9 (35% of cruise speed while held)
const PLAYER_BRAKE_TURN_MULT = 1.45; // Tighter turning radius while braking
const PLAYER_TURN_RATE = 1.48;

const UTURN_DURATION = 0.8;
const UTURN_COOLDOWN = 3.0;

const PLAYER_CANNON_RANGE = 34.0 * 1.3; // 44.2 (1.3x range)
const PLAYER_BROADSIDE_SPEED = 48.0;
const PLAYER_FRONT_SPEED = 50.0;
const PLAYER_PROJECTILE_LIFE = 1.8;
const PLAYER_PROJECTILE_MAX_DIST = PLAYER_CANNON_RANGE + 8.0;

const ENEMY_CANNON_RANGE = 30.0;
const FLAGSHIP_CANNON_RANGE = 36.0;
const COS_45 = Math.SQRT1_2; // cos(45°) ≈ 0.7071
const COS_25 = Math.cos(THREE.MathUtils.degToRad(25)); // cos(25°) ≈ 0.9063

const CAM_DIST_DEFAULT = 31.5;
const CAM_DIST_TURBO = 35.0;
const CAM_PITCH_DEFAULT = 0.43; // ~25° high panoramic view showing horizon + clouds + broadside arcs
const CAM_PITCH_MIN = 0.20;
const CAM_PITCH_MAX = 1.12;
const CAM_YAW_RATE = 2.05;
const CAM_PITCH_RATE = 1.15;

const RADAR_RANGE = 68.0;

function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}

function forwardVec(yaw: number): { x: number; z: number } {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

function rightVec(yaw: number): { x: number; z: number } {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

export class NavalGame {
  private world: WorldRenderer;
  private onHudUpdate: (snap: HudSnapshot) => void;
  private onGameOver: (breakdown: ScoreBreakdown, top5: LeaderboardEntry[], runId: string) => void;

  // Game state
  screen: GameScreen = 'title';
  countdownTimer = 0;
  timeLeft = BATTLE_DURATION;
  simTime = 0;
  hp = PLAYER_MAX_HP;
  invulnTimer = 0;
  sunkCount = 0;
  treasureCount = 0;
  tCrossHits = 0;
  score = 0;
  bossScore = 0;
  flagshipDefeated = false;
  krakenDefeated = false;
  bossesSpawned = false;
  bannerText = '';
  bannerTimer = 0;
  tCrossBannerText = '';
  tCrossBannerTimer = 0;

  // Player ship state (free 360° XZ plane)
  playerGroup = new THREE.Group();
  playerModel: THREE.Object3D | null = null;
  playerArcGroup = new THREE.Group();
  leftArcMats!: { fillMat: THREE.MeshBasicMaterial; rimMat: THREE.MeshBasicMaterial };
  rightArcMats!: { fillMat: THREE.MeshBasicMaterial; rimMat: THREE.MeshBasicMaterial };
  turboAuraMesh: THREE.Mesh;
  playerX = 0;
  playerZ = 0;
  playerYaw = 0;
  playerSpeed = PLAYER_CRUISE_SPEED;
  playerRoll = 0;
  isBraking = false;

  // U-Turn state (1-tap smooth 180° over 0.8s, 3.0s cooldown)
  uTurnActive = false;
  uTurnElapsed = 0;
  private uTurnStartYaw = 0;
  private uTurnDir: -1 | 1 = -1;
  uTurnCooldown = 0;

  // Free 360° orbit camera & Auto-Lock state (relative to playerYaw)
  camRelYaw = 0;
  camPitch = CAM_PITCH_DEFAULT;
  camResetting = false;
  autoLockEnabled = false;
  private autoLockShipId: number | null = null;
  private autoLockIsKraken = false;
  private autoLockRing: THREE.Mesh;
  private projVec = new THREE.Vector3();

  // Input state (horizontal steering rail + camera stick + keyboard + buttons)
  stickSteerX = 0;
  stickCamX = 0;
  stickCamY = 0;

  keyTurnLeft = false;
  keyTurnRight = false;
  keyCamLeft = false;
  keyCamRight = false;
  keyCamUp = false;
  keyCamDown = false;

  holdSalvo = false;
  keySalvo = false;
  holdBrake = false;
  keyBrake = false;

  // Weapons & Dash
  leftReload = 0;
  rightReload = 0;
  frontReload = 0;
  turboActiveTimer = 0;
  turboCooldownTimer = 0;
  leftTarget: TargetLockInfo | null = null;
  rightTarget: TargetLockInfo | null = null;
  frontTarget: TargetLockInfo | null = null;
  leftLockRing: THREE.Mesh;
  rightLockRing: THREE.Mesh;

  // Camera shake
  shakeTimer = 0;
  shakeMagnitude = 0;

  // Entities
  private nextShipId = 1;
  private enemies: ShipUnit[] = [];
  kraken: KrakenBoss | null = null;
  private telegraphs: EnemyTelegraph[] = [];
  private projectiles: Projectile[] = [];
  private chests: TreasureChest[] = [];
  private particles: VfxParticle[] = [];

  // Scenic environment props (zero collision)
  private clouds: Array<{ group: THREE.Group; x: number; y: number; z: number; driftX: number; driftZ: number }> = [];
  private foamFlecks: Array<{ mesh: THREE.Mesh; x: number; z: number; phase: number }> = [];

  // Spawners
  private enemySpawnTimer = 1.0;
  private chestSpawnTimer = 5.0;
  private wakeSpawnTimer = 0;
  private gamepadAutoLockLatch = false;

  // Shared VFX geometries & materials
  private ballGeo = new THREE.SphereGeometry(0.36, 8, 8);
  private playerBallMat = new THREE.MeshStandardMaterial({
    color: 0x242834,
    metalness: 0.7,
    roughness: 0.3,
    emissive: 0xffb347,
    emissiveIntensity: 0.38,
  });
  private tCrossBallMat = new THREE.MeshStandardMaterial({
    color: 0xffe478,
    metalness: 0.8,
    roughness: 0.2,
    emissive: 0xffb800,
    emissiveIntensity: 0.95,
  });
  private enemyBallMat = new THREE.MeshStandardMaterial({
    color: 0x261212,
    metalness: 0.5,
    roughness: 0.4,
    emissive: 0xff3b2f,
    emissiveIntensity: 0.78,
  });
  private flashGeo = new THREE.OctahedronGeometry(0.85, 0);
  private flashMat = new THREE.MeshBasicMaterial({ color: 0xffe478, transparent: true, opacity: 0.95 });
  private splashGeo = new THREE.ConeGeometry(0.9, 3.2, 7);
  private splashMat = new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.88 });
  private fireGeo = new THREE.DodecahedronGeometry(0.95, 0);
  private fireMat = new THREE.MeshBasicMaterial({ color: 0xff6e2e, transparent: true, opacity: 0.92 });
  private wakeGeo = new THREE.CircleGeometry(0.85, 8);
  private wakeMat = new THREE.MeshBasicMaterial({
    color: 0xe8fbff,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
  });
  private fleckGeo = new THREE.CircleGeometry(0.65, 6);
  private fleckMat = new THREE.MeshBasicMaterial({
    color: 0xdffaff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });

  constructor(
    world: WorldRenderer,
    onHudUpdate: (snap: HudSnapshot) => void,
    onGameOver: (breakdown: ScoreBreakdown, top5: LeaderboardEntry[], runId: string) => void,
  ) {
    this.world = world;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;

    this.wakeGeo.rotateX(-Math.PI / 2);
    this.fleckGeo.rotateX(-Math.PI / 2);

    // Golden turbo aura ring around player ship
    const auraGeo = new THREE.RingGeometry(2.2, 3.3, 24);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffdf66,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.turboAuraMesh = new THREE.Mesh(auraGeo, auraMat);
    this.turboAuraMesh.position.y = 0.24;
    this.turboAuraMesh.visible = false;
    this.playerGroup.add(this.turboAuraMesh);
    this.world.scene.add(this.playerGroup);

    // Flat pale-blue ±45° broadside firing arc sectors on ocean surface
    const leftArc = createBroadsideArcMesh(-1, 2.8, PLAYER_CANNON_RANGE);
    const rightArc = createBroadsideArcMesh(1, 2.8, PLAYER_CANNON_RANGE);
    this.leftArcMats = { fillMat: leftArc.fillMat, rimMat: leftArc.rimMat };
    this.rightArcMats = { fillMat: rightArc.fillMat, rimMat: rightArc.rimMat };
    this.playerArcGroup.add(leftArc.group, rightArc.group);
    this.world.scene.add(this.playerArcGroup);

    this.leftLockRing = createLockRingMesh(0xffe169);
    this.rightLockRing = createLockRingMesh(0x69e2ff);
    this.autoLockRing = createLockRingMesh(0xff5cf4);
    this.world.scene.add(this.leftLockRing, this.rightLockRing, this.autoLockRing);
  }

  async init(): Promise<void> {
    await this.world.loadModels();

    // Attach player ship model (Blender -Y exports as +Z, rotate PI to face -Z bow)
    this.playerModel = this.world.cloneModel('player_ship');
    this.playerModel.rotation.y = Math.PI;
    this.playerGroup.add(this.playerModel);

    // Populate 360° sky clouds and drifting ocean foam flecks for crisp speed perception
    this.populateAtmosphere();

    // Warm up all shaders and models asynchronously before enabling Start CTA
    const warmupList: THREE.Object3D[] = [
      this.world.cloneModel('enemy_ship'),
      this.world.cloneModel('boss_flagship'),
      this.world.cloneModel('boss_kraken'),
      this.world.cloneModel('treasure_chest'),
      createKrakenEyesRig(),
      createKrakenTentaclesRig().group,
      createKrakenWarningCircleMesh(KRAKEN_SLAM_RADIUS).group,
      createEnemyTelegraphMesh(24, 3.2).group,
      new THREE.Mesh(this.ballGeo, this.playerBallMat),
      new THREE.Mesh(this.ballGeo, this.tCrossBallMat),
      new THREE.Mesh(this.ballGeo, this.enemyBallMat),
      new THREE.Mesh(this.flashGeo, this.flashMat),
      new THREE.Mesh(this.splashGeo, this.splashMat),
      new THREE.Mesh(this.fireGeo, this.fireMat),
      new THREE.Mesh(this.wakeGeo, this.wakeMat),
    ];
    await this.world.warmup(warmupList);
    this.emitHud();
  }

  private populateAtmosphere(): void {
    // 18 sunlit low-poly cloud clusters wrapping around player in 360°
    for (let i = 0; i < 18; i++) {
      const group = createCloudCluster();
      const ang = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const dist = 65 + Math.random() * 125;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      const y = 42 + Math.random() * 24;
      group.position.set(x, y, z);
      group.rotation.y = Math.random() * Math.PI * 2;
      group.scale.setScalar(0.9 + Math.random() * 0.85);
      this.world.scene.add(group);
      this.clouds.push({
        group,
        x,
        y,
        z,
        driftX: 1.2 + Math.random() * 1.1,
        driftZ: 0.4 + Math.random() * 0.7,
      });
    }

    // 28 ocean surface foam flecks wrapping around player for crisp movement parallax
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE.Mesh(this.fleckGeo, this.fleckMat);
      const ang = Math.random() * Math.PI * 2;
      const dist = 10 + Math.random() * 78;
      const x = Math.cos(ang) * dist;
      const z = Math.sin(ang) * dist;
      mesh.position.set(x, 0.05, z);
      mesh.scale.setScalar(0.6 + Math.random() * 1.1);
      this.world.scene.add(mesh);
      this.foamFlecks.push({ mesh, x, z, phase: Math.random() * Math.PI * 2 });
    }
  }

  private clearDynamicEntities(): void {
    for (const e of this.enemies) this.world.scene.remove(e.group);
    for (const t of this.telegraphs) this.world.scene.remove(t.group);
    for (const p of this.projectiles) this.world.scene.remove(p.mesh);
    for (const c of this.chests) this.world.scene.remove(c.mesh);
    for (const pt of this.particles) this.world.scene.remove(pt.mesh);
    if (this.kraken) {
      if (this.kraken.telegraph) {
        this.world.scene.remove(this.kraken.telegraph.group);
      }
      this.world.scene.remove(this.kraken.group);
      this.kraken = null;
    }

    this.enemies = [];
    this.telegraphs = [];
    this.projectiles = [];
    this.chests = [];
    this.particles = [];
    this.leftLockRing.visible = false;
    this.rightLockRing.visible = false;
    this.autoLockRing.visible = false;
    this.autoLockShipId = null;
    this.autoLockIsKraken = false;
  }

  startVoyage(): void {
    this.clearDynamicEntities();
    this.screen = 'countdown';
    this.countdownTimer = 3.0;
    this.timeLeft = BATTLE_DURATION;
    this.hp = PLAYER_MAX_HP;
    this.invulnTimer = 0;
    this.sunkCount = 0;
    this.treasureCount = 0;
    this.tCrossHits = 0;
    this.score = 0;
    this.bossScore = 0;
    this.flagshipDefeated = false;
    this.krakenDefeated = false;
    this.bossesSpawned = false;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.tCrossBannerText = '';
    this.tCrossBannerTimer = 0;

    this.playerX = 0;
    this.playerZ = 0;
    this.playerYaw = 0;
    this.playerSpeed = PLAYER_CRUISE_SPEED;
    this.playerRoll = 0;
    this.isBraking = false;
    this.uTurnActive = false;
    this.uTurnElapsed = 0;
    this.uTurnCooldown = 0;
    this.playerGroup.position.set(0, 0, 0);
    this.playerGroup.rotation.set(0, 0, 0);
    this.playerGroup.visible = true;
    this.playerArcGroup.position.set(0, 0, 0);
    this.playerArcGroup.rotation.set(0, 0, 0);
    this.playerArcGroup.visible = true;

    this.camRelYaw = 0;
    this.camPitch = CAM_PITCH_DEFAULT;
    this.camResetting = false;
    this.autoLockEnabled = false;
    this.autoLockShipId = null;
    this.autoLockIsKraken = false;

    this.leftReload = 0;
    this.rightReload = 0;
    this.frontReload = 0;
    this.turboActiveTimer = 0;
    this.turboCooldownTimer = 0;
    this.turboAuraMesh.visible = false;

    this.enemySpawnTimer = 2.0;
    this.chestSpawnTimer = 6.0;

    this.emitHud();
  }

  returnToTitle(): void {
    this.clearDynamicEntities();
    this.screen = 'title';
    this.playerX = 0;
    this.playerZ = 0;
    this.playerYaw = 0;
    this.playerSpeed = PLAYER_CRUISE_SPEED;
    this.playerRoll = 0;
    this.isBraking = false;
    this.uTurnActive = false;
    this.uTurnElapsed = 0;
    this.uTurnCooldown = 0;
    this.camRelYaw = 0;
    this.camPitch = CAM_PITCH_DEFAULT;
    this.camResetting = false;
    this.autoLockEnabled = false;
    this.autoLockShipId = null;
    this.autoLockIsKraken = false;
    this.playerGroup.position.set(0, 0, 0);
    this.playerGroup.rotation.set(0, 0, 0);
    this.playerGroup.visible = true;
    this.playerArcGroup.visible = false;
    this.turboAuraMesh.visible = false;
    this.emitHud();
  }

  getPlayerCannonRange(): number {
    return PLAYER_CANNON_RANGE;
  }

  pause(): void {
    if (this.screen === 'playing' || this.screen === 'countdown') {
      this.screen = 'paused';
      this.emitHud();
    }
  }

  resume(): void {
    if (this.screen === 'paused') {
      this.screen = this.countdownTimer > 0 ? 'countdown' : 'playing';
      this.emitHud();
    }
  }

  toggleAutoLock(): void {
    if (this.screen !== 'playing' && this.screen !== 'countdown') return;
    this.autoLockEnabled = !this.autoLockEnabled;
    if (this.autoLockEnabled) {
      this.camResetting = false;
      this.acquireNearestAutoLockTarget();
    } else {
      this.autoLockShipId = null;
      this.autoLockIsKraken = false;
      this.autoLockRing.visible = false;
      this.camResetting = true;
    }
    this.emitHud();
  }

  fireSalvoOnce(): void {
    if (this.screen !== 'playing') return;
    if (this.leftReload <= 0) {
      this.firePlayerBroadside(-1, this.leftTarget);
      this.leftReload = CANNON_RELOAD;
    }
    if (this.rightReload <= 0) {
      this.firePlayerBroadside(1, this.rightTarget);
      this.rightReload = CANNON_RELOAD;
    }
    if (this.frontReload <= 0) {
      this.firePlayerFrontSalvo(this.frontTarget);
      this.frontReload = CANNON_RELOAD;
    }
  }

  triggerTurbo(): void {
    if (this.screen !== 'playing') return;
    if (this.turboActiveTimer > 0 || this.turboCooldownTimer > 0) return;
    this.turboActiveTimer = TURBO_DURATION;
    this.turboAuraMesh.visible = true;
    const fwd = forwardVec(this.playerYaw);
    this.spawnBurst(this.playerX - fwd.x * 2.4, 0.8, this.playerZ - fwd.z * 2.4, 8, 'flash');
  }

  triggerUTurn(): void {
    if (this.screen !== 'playing') return;
    if (this.uTurnActive || this.uTurnCooldown > 0) return;
    this.uTurnActive = true;
    this.uTurnElapsed = 0;
    this.uTurnStartYaw = this.playerYaw;
    const keySteerX = (this.keyTurnRight ? 1 : 0) - (this.keyTurnLeft ? 1 : 0);
    const steerX = this.stickSteerX + keySteerX;
    // Turn left (+PI) if currently steering left, otherwise turn starboard (-PI)
    this.uTurnDir = steerX < -0.1 ? 1 : -1;
    this.spawnBurst(this.playerX, 0.4, this.playerZ, 5, 'splash');
  }

  jumpToBossPhase(): void {
    if (this.screen === 'title' || this.screen === 'gameover') {
      this.startVoyage();
    }
    this.screen = 'playing';
    this.countdownTimer = 0;
    this.timeLeft = BOSS_SPAWN_TIME_LEFT;
    if (!this.bossesSpawned) {
      this.spawnBossFinale();
    }
    this.emitHud();
  }

  private pollGamepad(): {
    steerX: number;
    camX: number;
    camY: number;
    salvo: boolean;
    brake: boolean;
    dash: boolean;
    uTurn: boolean;
    camReset: boolean;
  } {
    const pads = navigator.getGamepads?.();
    if (!pads) {
      return {
        steerX: 0,
        camX: 0,
        camY: 0,
        salvo: false,
        brake: false,
        dash: false,
        uTurn: false,
        camReset: false,
      };
    }
    for (const gp of pads) {
      if (!gp) continue;
      const ax0 = Math.abs(gp.axes[0] ?? 0) > 0.16 ? gp.axes[0] : 0;
      const ax2 = Math.abs(gp.axes[2] ?? 0) > 0.16 ? gp.axes[2] : 0;
      const ax3 = Math.abs(gp.axes[3] ?? 0) > 0.16 ? -(gp.axes[3] ?? 0) : 0;
      const dLeft = gp.buttons[14]?.pressed ? -1 : 0;
      const dRight = gp.buttons[15]?.pressed ? 1 : 0;
      return {
        steerX: Math.max(-1, Math.min(1, ax0 + dLeft + dRight)),
        camX: Math.max(-1, Math.min(1, ax2)),
        camY: Math.max(-1, Math.min(1, ax3)),
        salvo: Boolean(gp.buttons[4]?.pressed || gp.buttons[5]?.pressed || gp.buttons[2]?.pressed),
        brake: Boolean(gp.buttons[6]?.pressed),
        dash: Boolean(gp.buttons[0]?.pressed),
        uTurn: Boolean(gp.buttons[1]?.pressed),
        camReset: Boolean(gp.buttons[3]?.pressed || gp.buttons[11]?.pressed),
      };
    }
    return {
      steerX: 0,
      camX: 0,
      camY: 0,
      salvo: false,
      brake: false,
      dash: false,
      uTurn: false,
      camReset: false,
    };
  }

  step(dt: number): void {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    this.simTime += clampedDt;

    if (this.screen === 'paused') {
      return;
    }

    if (this.screen === 'title' || this.screen === 'gameover') {
      // Gentle scenic cruise on title/result background
      this.playerYaw = Math.sin(this.simTime * 0.25) * 0.28;
      const fwd = forwardVec(this.playerYaw);
      this.playerX += fwd.x * 8.0 * clampedDt;
      this.playerZ += fwd.z * 8.0 * clampedDt;
      this.playerGroup.position.set(
        this.playerX,
        Math.sin(this.simTime * 2.2) * 0.18,
        this.playerZ,
      );
      this.playerGroup.rotation.set(
        Math.sin(this.simTime * 1.8) * 0.03,
        this.playerYaw,
        Math.sin(this.simTime * 1.4) * 0.04,
      );
      this.playerArcGroup.visible = false;
      this.world.syncEnvironmentToPlayer(this.playerX, this.playerZ, this.simTime);
      this.updateAtmosphere(clampedDt);
      this.updateParticles(clampedDt);
      this.updateCamera(clampedDt, 0, 0);
      return;
    }

    if (this.screen === 'countdown') {
      this.countdownTimer -= clampedDt;
      const fwd = forwardVec(this.playerYaw);
      this.playerX += fwd.x * (PLAYER_CRUISE_SPEED * 0.5) * clampedDt;
      this.playerZ += fwd.z * (PLAYER_CRUISE_SPEED * 0.5) * clampedDt;
      this.playerGroup.position.set(
        this.playerX,
        Math.sin(this.simTime * 2.8) * 0.16,
        this.playerZ,
      );
      this.playerGroup.rotation.set(0, this.playerYaw, 0);
      this.playerArcGroup.position.set(this.playerX, 0, this.playerZ);
      this.playerArcGroup.rotation.y = this.playerYaw;
      this.playerArcGroup.visible = true;

      this.spawnShipWake(this.playerX, this.playerZ, this.playerYaw, 0.95);
      this.world.syncEnvironmentToPlayer(this.playerX, this.playerZ, this.simTime);
      this.updateAtmosphere(clampedDt);
      this.updateParticles(clampedDt);
      this.updateCamera(clampedDt, 0, 0);

      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.screen = 'playing';
        this.spawnEnemyShip(false, 26.0, -0.32);
      }
      this.emitHud();
      return;
    }

    // === PLAYING SIMULATION ===
    this.timeLeft = Math.max(0, this.timeLeft - clampedDt);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
      if (this.bannerTimer <= 0) this.bannerText = '';
    }
    if (this.tCrossBannerTimer > 0) {
      this.tCrossBannerTimer -= clampedDt;
      if (this.tCrossBannerTimer <= 0) this.tCrossBannerText = '';
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);
    }

    // Dash (Turbo) timers
    if (this.turboActiveTimer > 0) {
      this.turboActiveTimer -= clampedDt;
      this.turboAuraMesh.rotation.z += clampedDt * 5.2;
      const pulse = 1.0 + Math.sin(this.simTime * 18) * 0.08;
      this.turboAuraMesh.scale.setScalar(pulse);
      if (this.turboActiveTimer <= 0) {
        this.turboActiveTimer = 0;
        this.turboCooldownTimer = TURBO_COOLDOWN;
        this.turboAuraMesh.visible = false;
      }
    } else if (this.turboCooldownTimer > 0) {
      this.turboCooldownTimer = Math.max(0, this.turboCooldownTimer - clampedDt);
    }

    // U-Turn cooldown
    if (!this.uTurnActive && this.uTurnCooldown > 0) {
      this.uTurnCooldown = Math.max(0, this.uTurnCooldown - clampedDt);
    }

    // Gather inputs (horizontal steering rail + camera stick + keyboard + gamepad)
    const gp = this.pollGamepad();
    if (gp.dash) this.triggerTurbo();
    if (gp.uTurn) this.triggerUTurn();
    if (gp.camReset && !this.gamepadAutoLockLatch) {
      this.toggleAutoLock();
    }
    this.gamepadAutoLockLatch = gp.camReset;

    const keySteerX = (this.keyTurnRight ? 1 : 0) - (this.keyTurnLeft ? 1 : 0);
    const steerX = Math.max(-1, Math.min(1, this.stickSteerX + keySteerX + gp.steerX));

    const keyCamX = (this.keyCamRight ? 1 : 0) - (this.keyCamLeft ? 1 : 0);
    const keyCamY = (this.keyCamUp ? 1 : 0) - (this.keyCamDown ? 1 : 0);
    const camInX = Math.max(-1, Math.min(1, this.stickCamX + keyCamX + gp.camX));
    const camInY = Math.max(-1, Math.min(1, this.stickCamY + keyCamY + gp.camY));

    // Brake (hold-only: slows to 35% of cruise speed for tighter turning; releasing returns to cruise)
    this.isBraking = (this.holdBrake || this.keyBrake || gp.brake) && this.turboActiveTimer <= 0;
    const targetCruise = this.isBraking ? PLAYER_BRAKE_SPEED : PLAYER_CRUISE_SPEED;
    this.playerSpeed += (targetCruise - this.playerSpeed) * Math.min(1, clampedDt * 10.0);

    // Steering & U-Turn (heading remains independent of camera during Auto-Lock)
    const prevPlayerYaw = this.playerYaw;
    let targetRoll = 0;

    if (this.uTurnActive) {
      this.uTurnElapsed += clampedDt;
      const t = Math.min(1, this.uTurnElapsed / UTURN_DURATION);
      const smooth = 0.5 - 0.5 * Math.cos(Math.PI * t);
      this.playerYaw = wrapAngle(this.uTurnStartYaw + this.uTurnDir * Math.PI * smooth);
      targetRoll = this.uTurnDir * 0.34 * Math.sin(t * Math.PI);
      if (t >= 1) {
        this.playerYaw = wrapAngle(this.uTurnStartYaw + this.uTurnDir * Math.PI);
        this.uTurnActive = false;
        this.uTurnCooldown = UTURN_COOLDOWN;
      }
    } else {
      // Hold left/right to turn smoothly; release maintains current heading
      const turnScale =
        this.turboActiveTimer > 0
          ? 1.15
          : this.isBraking
            ? PLAYER_BRAKE_TURN_MULT
            : 1.0;
      this.playerYaw = wrapAngle(this.playerYaw - steerX * PLAYER_TURN_RATE * turnScale * clampedDt);
      targetRoll = -steerX * (this.isBraking ? 0.25 : 0.2);
    }

    // Keep world camera angle completely independent of hull rotation while Auto-Lock is active
    if (this.autoLockEnabled) {
      const deltaYaw = wrapAngle(this.playerYaw - prevPlayerYaw);
      this.camRelYaw = wrapAngle(this.camRelYaw - deltaYaw);
    }

    const effectiveSpeed =
      this.turboActiveTimer > 0 ? Math.max(this.playerSpeed * 2.0, 32.0) : this.playerSpeed;

    const fwd = forwardVec(this.playerYaw);
    this.playerX += fwd.x * effectiveSpeed * clampedDt;
    this.playerZ += fwd.z * effectiveSpeed * clampedDt;

    this.playerRoll += (targetRoll - this.playerRoll) * Math.min(1, clampedDt * 8.0);

    this.playerGroup.position.set(
      this.playerX,
      Math.sin(this.simTime * 3.2) * 0.18,
      this.playerZ,
    );
    this.playerGroup.rotation.set(
      Math.sin(this.simTime * 2.4) * 0.032 + (effectiveSpeed - PLAYER_CRUISE_SPEED) * 0.003,
      this.playerYaw,
      this.playerRoll,
    );

    // Keep pale-blue broadside arcs flat on the ocean surface aligned to ship hull yaw
    this.playerArcGroup.position.set(this.playerX, 0, this.playerZ);
    this.playerArcGroup.rotation.y = this.playerYaw;
    this.playerArcGroup.visible = true;

    // Invulnerability blink
    if (this.invulnTimer > 0 && this.turboActiveTimer <= 0) {
      this.playerGroup.visible = Math.floor(this.simTime * 16) % 2 === 0;
    } else {
      this.playerGroup.visible = true;
    }

    // Wake & bow foam scaled by ship speed
    this.wakeSpawnTimer -= clampedDt;
    const wakeInterval = Math.max(0.032, 0.11 - (effectiveSpeed / 36.0) * 0.075);
    if (this.wakeSpawnTimer <= 0) {
      this.wakeSpawnTimer = wakeInterval;
      this.spawnShipWake(
        this.playerX,
        this.playerZ,
        this.playerYaw,
        this.turboActiveTimer > 0
          ? 1.55
          : this.uTurnActive
            ? 1.25
            : 0.72 + (effectiveSpeed / 22.0) * 0.5,
      );
    }

    // Broadside ±45° & Front ±25° targeting (independent of camera)
    this.leftTarget = this.findBroadsideTarget(-1);
    this.rightTarget = this.findBroadsideTarget(1);
    this.frontTarget = this.findFrontTarget();

    // Subtle arc brighten when an enemy is inside that side's firing sector
    this.leftArcMats.fillMat.opacity = this.leftTarget ? 0.25 : 0.15;
    this.leftArcMats.rimMat.opacity = this.leftTarget ? 0.65 : 0.42;
    this.rightArcMats.fillMat.opacity = this.rightTarget ? 0.25 : 0.15;
    this.rightArcMats.rimMat.opacity = this.rightTarget ? 0.65 : 0.42;

    if (this.leftTarget) {
      const t = this.leftTarget.target;
      this.leftLockRing.visible = true;
      this.leftLockRing.position.set(t.x, 0.24, t.z);
      this.leftLockRing.rotation.z = this.simTime * 2.6;
      const mat = this.leftLockRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(
        this.leftTarget.isTCross ? 0xffd740 : t.kind === 'kraken' ? 0xd980ff : 0x7ce8ff,
      );
      this.leftLockRing.scale.setScalar(
        t.kind === 'kraken' ? 2.15 : t.ship.isFlagship ? 1.75 : 1.0,
      );
    } else {
      this.leftLockRing.visible = false;
    }

    if (this.rightTarget) {
      const t = this.rightTarget.target;
      this.rightLockRing.visible = true;
      this.rightLockRing.position.set(t.x, 0.24, t.z);
      this.rightLockRing.rotation.z = -this.simTime * 2.6;
      const mat = this.rightLockRing.material as THREE.MeshBasicMaterial;
      mat.color.setHex(
        this.rightTarget.isTCross ? 0xffd740 : t.kind === 'kraken' ? 0xd980ff : 0x7ce8ff,
      );
      this.rightLockRing.scale.setScalar(
        t.kind === 'kraken' ? 2.15 : t.ship.isFlagship ? 1.75 : 1.0,
      );
    } else {
      this.rightLockRing.visible = false;
    }

    // Unified 3-way Salvo Fire reload & hold-to-fire
    this.leftReload = Math.max(0, this.leftReload - clampedDt);
    this.rightReload = Math.max(0, this.rightReload - clampedDt);
    this.frontReload = Math.max(0, this.frontReload - clampedDt);

    const wantSalvo = this.holdSalvo || this.keySalvo || gp.salvo;

    if (wantSalvo && this.leftReload <= 0) {
      this.firePlayerBroadside(-1, this.leftTarget);
      this.leftReload = CANNON_RELOAD;
    }
    if (wantSalvo && this.rightReload <= 0) {
      this.firePlayerBroadside(1, this.rightTarget);
      this.rightReload = CANNON_RELOAD;
    }
    if (wantSalvo && this.frontReload <= 0) {
      this.firePlayerFrontSalvo(this.frontTarget);
      this.frontReload = CANNON_RELOAD;
    }

    // Wave progression & finale Flagship + Giant Kraken Boss
    this.updateSpawners(clampedDt);
    if (!this.bossesSpawned && this.timeLeft <= BOSS_SPAWN_TIME_LEFT) {
      this.spawnBossFinale();
    }

    // Update world & entities
    this.world.syncEnvironmentToPlayer(this.playerX, this.playerZ, this.simTime);
    this.updateAtmosphere(clampedDt);
    this.updateEnemies(clampedDt);
    this.updateTelegraphs(clampedDt);
    this.updateKraken(clampedDt);
    this.updateChests(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updateParticles(clampedDt);
    this.updateCamera(clampedDt, camInX, camInY);

    // End conditions
    if (this.hp <= 0) {
      this.finishVoyage(false);
      return;
    }
    if (this.timeLeft <= 0) {
      this.finishVoyage(true);
      return;
    }

    this.emitHud();
  }

  /**
   * Checks if firing from (shooterX, shooterZ) onto enemy ship `e` constitutes Crossing the T
   * (shooter positioned within ±45° of enemy's bow or stern).
   */
  private isCrossingTheT(shooterX: number, shooterZ: number, e: ShipUnit): boolean {
    const dx = shooterX - e.x;
    const dz = shooterZ - e.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return false;
    const ef = forwardVec(e.yaw);
    const dot = (dx / dist) * ef.x + (dz / dist) * ef.z;
    return Math.abs(dot) >= COS_45;
  }

  private getLivingTargets(): CombatTarget[] {
    const list: CombatTarget[] = [];
    for (const e of this.enemies) {
      if (e.sinking) continue;
      list.push({
        kind: 'ship',
        ship: e,
        x: e.x,
        z: e.z,
        radius: e.radius,
        label: e.isFlagship ? '敵旗艦' : '敵艦',
      });
    }
    if (this.kraken && !this.kraken.sinking) {
      list.push({
        kind: 'kraken',
        kraken: this.kraken,
        x: this.kraken.x,
        z: this.kraken.z,
        radius: this.kraken.radius,
        label: '巨大クラーケン',
      });
    }
    return list;
  }

  private acquireNearestAutoLockTarget(): CombatTarget | null {
    const targets = this.getLivingTargets();
    let best: CombatTarget | null = null;
    let bestDist = Infinity;
    for (const t of targets) {
      const d = Math.hypot(t.x - this.playerX, t.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        best = t;
      }
    }
    if (!best) {
      this.autoLockShipId = null;
      this.autoLockIsKraken = false;
      return null;
    }
    if (best.kind === 'kraken') {
      this.autoLockIsKraken = true;
      this.autoLockShipId = null;
    } else {
      this.autoLockIsKraken = false;
      this.autoLockShipId = best.ship.id;
    }
    return best;
  }

  private resolveAutoLockTarget(): CombatTarget | null {
    if (!this.autoLockEnabled) return null;
    if (this.autoLockIsKraken) {
      if (this.kraken && !this.kraken.sinking) {
        return {
          kind: 'kraken',
          kraken: this.kraken,
          x: this.kraken.x,
          z: this.kraken.z,
          radius: this.kraken.radius,
          label: '巨大クラーケン',
        };
      }
      // Re-acquire nearest living enemy after Kraken defeat
      return this.acquireNearestAutoLockTarget();
    }
    if (this.autoLockShipId !== null) {
      const ship = this.enemies.find((e) => e.id === this.autoLockShipId && !e.sinking);
      if (ship) {
        return {
          kind: 'ship',
          ship,
          x: ship.x,
          z: ship.z,
          radius: ship.radius,
          label: ship.isFlagship ? '敵旗艦' : '敵艦',
        };
      }
      // Locked ship was defeated: re-acquire next nearest
      return this.acquireNearestAutoLockTarget();
    }
    return this.acquireNearestAutoLockTarget();
  }

  private findBroadsideTarget(side: -1 | 1): TargetLockInfo | null {
    const r = rightVec(this.playerYaw);
    const beamX = r.x * side;
    const beamZ = r.z * side;

    let best: TargetLockInfo | null = null;
    for (const t of this.getLivingTargets()) {
      const dx = t.x - this.playerX;
      const dz = t.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      const maxRange = PLAYER_CANNON_RANGE + (t.kind === 'kraken' ? 3.5 : 0);
      if (dist < 2.2 || dist > maxRange) continue;
      const dot = (dx * beamX + dz * beamZ) / dist;
      if (dot < COS_45) continue;

      if (!best || dist < best.dist) {
        best = {
          target: t,
          dist,
          isTCross:
            t.kind === 'ship' ? this.isCrossingTheT(this.playerX, this.playerZ, t.ship) : false,
        };
      }
    }
    return best;
  }

  private findFrontTarget(): TargetLockInfo | null {
    const fwd = forwardVec(this.playerYaw);
    let best: TargetLockInfo | null = null;
    for (const t of this.getLivingTargets()) {
      const dx = t.x - this.playerX;
      const dz = t.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      const maxRange = PLAYER_CANNON_RANGE + (t.kind === 'kraken' ? 3.5 : 0);
      if (dist < 2.2 || dist > maxRange) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / dist;
      if (dot < COS_25) continue;

      if (!best || dist < best.dist) {
        best = {
          target: t,
          dist,
          isTCross: false,
        };
      }
    }
    return best;
  }

  private firePlayerBroadside(side: -1 | 1, target: TargetLockInfo | null): void {
    const fwd = forwardVec(this.playerYaw);
    const r = rightVec(this.playerYaw);
    const beamX = r.x * side;
    const beamZ = r.z * side;

    const offsetsAlongHull = [-1.45, 0, 1.45];
    const speed = PLAYER_BROADSIDE_SPEED;
    const gravity = 22.0;
    const isTCross = Boolean(target?.isTCross);

    for (const along of offsetsAlongHull) {
      const sx = this.playerX + fwd.x * along + beamX * 1.65;
      const sy = 1.3;
      const sz = this.playerZ + fwd.z * along + beamZ * 1.65;

      let dirX = beamX;
      let dirZ = beamZ;
      // 1.3x dry-fire range (~43.7u from ship center, matching PLAYER_CANNON_RANGE = 44.2u)
      let flightTime = 0.74;

      if (target) {
        const dx = target.target.x - sx;
        const dz = target.target.z - sz;
        const dist = Math.hypot(dx, dz) || 1;
        // Clamp shot strictly within the ±45° broadside sector
        const dot = (dx * beamX + dz * beamZ) / dist;
        if (dot >= COS_45 - 0.04) {
          dirX = dx / dist;
          dirZ = dz / dist;
          flightTime = Math.max(0.2, Math.min(1.25, dist / speed));
        }
      }

      const vx = dirX * speed;
      const vz = dirZ * speed;
      const vy = 0.5 * gravity * flightTime;

      const mesh = new THREE.Mesh(
        this.ballGeo,
        isTCross ? this.tCrossBallMat : this.playerBallMat,
      );
      mesh.position.set(sx, sy, sz);
      if (isTCross) mesh.scale.setScalar(1.22);
      this.world.scene.add(mesh);

      this.projectiles.push({
        mesh,
        x: sx,
        y: sy,
        z: sz,
        vx,
        vy,
        vz,
        originX: this.playerX,
        originZ: this.playerZ,
        fromPlayer: true,
        allowTCross: true,
        damage: 1,
        isTCross,
        life: PLAYER_PROJECTILE_LIFE,
      });

      this.spawnBurst(sx + beamX * 0.35, sy, sz + beamZ * 0.35, 1, 'flash');
    }
  }

  /**
   * Fires bow-chaser shells forward (±25° aim assist, modest damage, independent of camera).
   * Always launches visible cannonballs even when dry-firing.
   */
  private firePlayerFrontSalvo(target: TargetLockInfo | null): void {
    const fwd = forwardVec(this.playerYaw);
    const r = rightVec(this.playerYaw);
    const speed = PLAYER_FRONT_SPEED;
    const gravity = 22.0;

    for (const sideOffset of [-0.65, 0.65]) {
      const sx = this.playerX + fwd.x * 2.4 + r.x * sideOffset;
      const sy = 1.35;
      const sz = this.playerZ + fwd.z * 2.4 + r.z * sideOffset;

      let dirX = fwd.x;
      let dirZ = fwd.z;
      // 1.3x dry-fire range (~46.3u from ship center)
      let flightTime = 0.74;

      if (target) {
        const dx = target.target.x - sx;
        const dz = target.target.z - sz;
        const dist = Math.hypot(dx, dz) || 1;
        const dot = (dx * fwd.x + dz * fwd.z) / dist;
        if (dot >= COS_25 - 0.03) {
          dirX = dx / dist;
          dirZ = dz / dist;
          flightTime = Math.max(0.2, Math.min(1.25, dist / speed));
        }
      }

      const vx = dirX * speed;
      const vz = dirZ * speed;
      const vy = 0.5 * gravity * flightTime;

      const mesh = new THREE.Mesh(this.ballGeo, this.playerBallMat);
      mesh.position.set(sx, sy, sz);
      mesh.scale.setScalar(0.88);
      this.world.scene.add(mesh);

      this.projectiles.push({
        mesh,
        x: sx,
        y: sy,
        z: sz,
        vx,
        vy,
        vz,
        originX: this.playerX,
        originZ: this.playerZ,
        fromPlayer: true,
        allowTCross: false,
        damage: 0.5,
        isTCross: false,
        life: PLAYER_PROJECTILE_LIFE,
      });

      this.spawnBurst(sx + fwd.x * 0.35, sy, sz + fwd.z * 0.35, 1, 'flash');
    }
  }

  private updateSpawners(dt: number): void {
    const elapsed = BATTLE_DURATION - this.timeLeft;
    const activeRegulars = this.enemies.filter((e) => !e.isFlagship && !e.sinking).length;

    // Wave pacing: 1v1 practice for first 18s -> gradual reinforcements -> twin boss focus in last 25s
    let maxRegulars = 1;
    let spawnDelay = 2.8;
    if (this.bossesSpawned) {
      maxRegulars = 1;
      spawnDelay = 7.5;
    } else if (elapsed >= 40) {
      maxRegulars = 4;
      spawnDelay = 2.6;
    } else if (elapsed >= 18) {
      maxRegulars = 2 + (elapsed >= 30 ? 1 : 0);
      spawnDelay = 3.2;
    }

    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0 && activeRegulars < maxRegulars) {
      this.enemySpawnTimer = spawnDelay;
      const spawnDist = elapsed < 18 ? 30 + Math.random() * 8 : 38 + Math.random() * 14;
      const relAngle = (Math.random() * 2 - 1) * Math.PI * 0.85;
      this.spawnEnemyShip(false, spawnDist, relAngle);
    }

    // Occasional floating bonus treasure chests around the open sea
    this.chestSpawnTimer -= dt;
    if (this.chestSpawnTimer <= 0 && this.chests.length < 4) {
      this.chestSpawnTimer = 6.8;
      const ang = this.playerYaw + (Math.random() * 2 - 1) * 1.4;
      const fwd = forwardVec(ang);
      const dist = 24 + Math.random() * 14;
      this.spawnTreasureChest(this.playerX + fwd.x * dist, this.playerZ + fwd.z * dist);
    }
  }

  private spawnEnemyShip(isFlagship: boolean, distance: number, relAngleFromPlayerBow: number): void {
    this.spawnEnemyShipAtWorldHeading(isFlagship, distance, wrapAngle(this.playerYaw + relAngleFromPlayerBow));
  }

  private spawnEnemyShipAtWorldHeading(isFlagship: boolean, distance: number, worldHeading: number): void {
    const dir = forwardVec(worldHeading);
    const sx = this.playerX + dir.x * distance;
    const sz = this.playerZ + dir.z * distance;

    // Face roughly perpendicular/toward player for engaging broadside duel
    const angleToPlayer = Math.atan2(-(this.playerX - sx), -(this.playerZ - sz));
    const orbitDir: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
    const initialYaw = wrapAngle(angleToPlayer + orbitDir * 0.55);

    const group = new THREE.Group();
    const model = this.world.cloneModel(isFlagship ? 'boss_flagship' : 'enemy_ship');
    model.rotation.y = Math.PI; // align bow to -Z
    group.add(model);
    group.position.set(sx, 0, sz);
    group.rotation.y = initialYaw;
    this.world.scene.add(group);

    this.enemies.push({
      id: this.nextShipId++,
      isFlagship,
      group,
      x: sx,
      z: sz,
      yaw: initialYaw,
      speed: isFlagship ? 10.2 : 11.2 + Math.random() * 2.4,
      turnRate: isFlagship ? 0.62 : 0.88,
      orbitDir,
      preferredRange: isFlagship ? 22.0 : 16.5 + Math.random() * 5.0,
      hp: isFlagship ? FLAGSHIP_MAX_HP : 4,
      maxHp: isFlagship ? FLAGSHIP_MAX_HP : 4,
      fireCooldown: isFlagship ? 1.8 : 1.6 + Math.random() * 1.2,
      sinking: false,
      sinkTime: 0,
      hitFlash: 0,
      phase: Math.random() * Math.PI * 2,
      radius: isFlagship ? 4.8 : 2.9,
    });
  }

  private spawnKrakenBoss(distance: number, worldHeading: number): void {
    const dir = forwardVec(worldHeading);
    const kx = this.playerX + dir.x * distance;
    const kz = this.playerZ + dir.z * distance;

    // Verified from boss_kraken.glb: KrakenEye & KrakenPupil sit at local -Z (-2.04..-1.26).
    // Setting rotation.y = atan2(-(playerX - kx), -(playerZ - kz)) aligns local -Z directly at the player ship!
    const yawToPlayer = Math.atan2(-(this.playerX - kx), -(this.playerZ - kz));

    const group = new THREE.Group();
    // Inner visual group applies a permanent 180° (Math.PI) Y-axis flip relative to the root tracking yaw
    // so per-frame updates to group.rotation.y never overwrite the model's forward orientation.
    const visualGroup = new THREE.Group();
    visualGroup.rotation.y = Math.PI;
    const model = this.world.cloneModel('boss_kraken');
    model.scale.setScalar(1.25);
    model.position.set(0, 0.45, 0);
    visualGroup.add(model);
    group.add(visualGroup);

    // Protruding yellow eyes with black pupils on the player-facing (-Z) head surface
    const eyes = createKrakenEyesRig();
    group.add(eyes);

    const tentacles = createKrakenTentaclesRig();
    tentacles.group.scale.setScalar(1.05);
    tentacles.group.position.set(0, 0.25, 0);
    group.add(tentacles.group);

    group.position.set(kx, 0.45, kz);
    group.rotation.y = yawToPlayer;
    this.world.scene.add(group);

    this.kraken = {
      group,
      model,
      arms: tentacles.arms,
      x: kx,
      z: kz,
      yaw: yawToPlayer,
      hp: KRAKEN_MAX_HP,
      maxHp: KRAKEN_MAX_HP,
      radius: 5.5,
      attackCooldown: 2.2,
      slamAnimTimer: 0,
      sinking: false,
      sinkTime: 0,
      hitFlash: 0,
      splashTimer: 0.2,
      telegraph: null,
    };

    this.spawnBurst(kx, 1.0, kz, 10, 'splash');
  }

  private spawnBossFinale(): void {
    this.bossesSpawned = true;
    this.bannerText = '警報！ 敵旗艦＆巨大クラーケンが出現！';
    this.bannerTimer = 4.5;

    // Spawn BOTH bosses within current camera FOV and cannon range, clearly separated left & right
    const camWorldYaw = wrapAngle(this.playerYaw + this.camRelYaw);
    this.spawnEnemyShipAtWorldHeading(true, 28.0, wrapAngle(camWorldYaw + 0.25));
    this.spawnKrakenBoss(27.0, wrapAngle(camWorldYaw - 0.26));
  }

  private spawnTreasureChest(x: number, z: number): void {
    const mesh = this.world.cloneModel('treasure_chest');
    mesh.scale.setScalar(1.4);
    mesh.position.set(x, 0.25, z);
    this.world.scene.add(mesh);
    this.chests.push({
      mesh,
      x,
      z,
      bobPhase: Math.random() * Math.PI * 2,
      life: 24.0,
    });
  }

  private updateEnemies(dt: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.sinking) {
        e.sinkTime += dt;
        e.group.position.y -= dt * (e.isFlagship ? 3.2 : 3.8);
        e.group.rotation.z += dt * 1.25 * e.orbitDir;
        e.group.rotation.x += dt * 0.55;
        if (e.isFlagship && Math.random() < 0.35) {
          this.spawnBurst(
            e.x + (Math.random() * 2 - 1) * 3.2,
            1.4,
            e.z + (Math.random() * 2 - 1) * 3.2,
            2,
            'fire',
          );
        }
        if (e.sinkTime > (e.isFlagship ? 2.2 : 1.35)) {
          this.world.scene.remove(e.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }

      // Tactical AI: maneuver to present broadside to player at preferredRange
      const dxP = this.playerX - e.x;
      const dzP = this.playerZ - e.z;
      const distP = Math.hypot(dxP, dzP) || 1;
      const angleToPlayer = Math.atan2(-dxP, -dzP);

      // Blend radial approach/retreat with perpendicular broadside orbit
      let radialBias = 0;
      if (distP > e.preferredRange + 5) {
        radialBias = 0.72; // turn inward to close distance
      } else if (distP < e.preferredRange - 4.5) {
        radialBias = -0.55; // turn slightly outward to keep broadside room
      }
      const desiredYaw = wrapAngle(
        angleToPlayer + e.orbitDir * (Math.PI * 0.5 - radialBias),
      );

      let deltaYaw = wrapAngle(desiredYaw - e.yaw);
      const maxTurn = e.turnRate * dt;
      if (deltaYaw > maxTurn) deltaYaw = maxTurn;
      if (deltaYaw < -maxTurn) deltaYaw = -maxTurn;
      e.yaw = wrapAngle(e.yaw + deltaYaw);

      const fwd = forwardVec(e.yaw);
      e.x += fwd.x * e.speed * dt;
      e.z += fwd.z * e.speed * dt;

      // Soft hull separation from other enemies (never deals ramming damage)
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j || this.enemies[j].sinking) continue;
        const other = this.enemies[j];
        const sx = e.x - other.x;
        const sz = e.z - other.z;
        const d = Math.hypot(sx, sz);
        const minSep = e.radius + other.radius + 3.0;
        if (d > 0.01 && d < minSep) {
          const push = (minSep - d) * 2.5 * dt;
          e.x += (sx / d) * push;
          e.z += (sz / d) * push;
        }
      }

      // Soft hull separation from player (ZERO ramming damage!)
      const pxDiff = e.x - this.playerX;
      const pzDiff = e.z - this.playerZ;
      const pDist = Math.hypot(pxDiff, pzDiff);
      const minPlayerSep = e.radius + 3.0;
      if (pDist > 0.01 && pDist < minPlayerSep) {
        const push = (minPlayerSep - pDist) * 4.0 * dt;
        e.x += (pxDiff / pDist) * push;
        e.z += (pzDiff / pDist) * push;
      }

      e.group.position.set(e.x, Math.sin(this.simTime * 2.8 + e.phase) * 0.16, e.z);
      e.group.rotation.set(
        Math.sin(this.simTime * 2.0 + e.phase) * 0.035,
        e.yaw,
        -deltaYaw * 3.5 + Math.cos(this.simTime * 2.2 + e.phase) * 0.04,
      );

      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.group.scale.setScalar(1.0 + e.hitFlash * (e.isFlagship ? 0.16 : 0.35));
      } else {
        e.group.scale.setScalar(1.0);
      }

      // Broadside firing check: enemy can ONLY fire when player is within its ±45° port or starboard arc!
      e.fireCooldown -= dt;
      const range = e.isFlagship ? FLAGSHIP_CANNON_RANGE : ENEMY_CANNON_RANGE;
      if (e.fireCooldown <= 0 && distP <= range && distP >= 4.0) {
        const r = rightVec(e.yaw);
        const dotRight = (dxP * r.x + dzP * r.z) / distP;
        if (Math.abs(dotRight) >= COS_45) {
          const firingSide: -1 | 1 = dotRight >= 0 ? 1 : -1;
          this.startEnemyTelegraph(e, firingSide);
          e.fireCooldown = e.isFlagship ? 2.55 : 2.85 + Math.random() * 1.1;
        }
      }
    }
  }

  private startEnemyTelegraph(e: ShipUnit, side: -1 | 1): void {
    const r = rightVec(e.yaw);
    const beamOffset = e.isFlagship ? 2.6 : 1.5;
    const originX = e.x + r.x * side * beamOffset;
    const originZ = e.z + r.z * side * beamOffset;

    // Lock target point on the water surface (non-homing!)
    const targetX = this.playerX;
    const targetZ = this.playerZ;
    const dx = targetX - originX;
    const dz = targetZ - originZ;
    const length = Math.max(6.0, Math.min(e.isFlagship ? FLAGSHIP_CANNON_RANGE : ENEMY_CANNON_RANGE, Math.hypot(dx, dz)));
    const halfWidth = e.isFlagship ? 3.4 : 2.3;

    const { group, fillMesh } = createEnemyTelegraphMesh(length, halfWidth);
    group.position.set(originX, 0, originZ);
    // Telegraph local +Z points along (dx, dz)
    group.rotation.y = Math.atan2(dx, dz);
    this.world.scene.add(group);

    this.telegraphs.push({
      shipId: e.id,
      group,
      fillMesh,
      originX,
      originZ,
      targetX: originX + (dx / (Math.hypot(dx, dz) || 1)) * length,
      targetZ: originZ + (dz / (Math.hypot(dx, dz) || 1)) * length,
      elapsed: 0,
      duration: e.isFlagship ? 0.95 : 0.85,
      salvoCount: e.isFlagship ? 4 : 2,
      isFlagship: e.isFlagship,
    });
  }

  private updateTelegraphs(dt: number): void {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.elapsed += dt;
      const ratio = Math.min(1, t.elapsed / t.duration);
      t.fillMesh.scale.set(1, 1, Math.max(0.05, ratio));

      // Cancel telegraph if the firing ship was already sunk
      const owner = this.enemies.find((e) => e.id === t.shipId && !e.sinking);
      if (!owner) {
        this.world.scene.remove(t.group);
        this.telegraphs.splice(i, 1);
        continue;
      }

      if (t.elapsed >= t.duration) {
        this.fireEnemySalvoFromTelegraph(t);
        this.world.scene.remove(t.group);
        this.telegraphs.splice(i, 1);
      }
    }
  }

  private fireEnemySalvoFromTelegraph(t: EnemyTelegraph): void {
    const dx = t.targetX - t.originX;
    const dz = t.targetZ - t.originZ;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const perpX = -dirZ;
    const perpZ = dirX;

    const speed = t.isFlagship ? 24.5 : 22.0;
    const gravity = 18.0;
    const flightTime = Math.max(0.32, Math.min(1.35, dist / speed));
    const vy = 0.5 * gravity * flightTime;

    for (let k = 0; k < t.salvoCount; k++) {
      const spreadIdx = k - (t.salvoCount - 1) / 2;
      const lateral = spreadIdx * (t.isFlagship ? 1.55 : 1.25);
      const sx = t.originX + perpX * lateral * 0.45;
      const sy = 1.4;
      const sz = t.originZ + perpZ * lateral * 0.45;

      const aimX = t.targetX + perpX * lateral;
      const aimZ = t.targetZ + perpZ * lateral;
      const adx = aimX - sx;
      const adz = aimZ - sz;
      const adist = Math.hypot(adx, adz) || 1;

      const mesh = new THREE.Mesh(this.ballGeo, this.enemyBallMat);
      mesh.position.set(sx, sy, sz);
      if (t.isFlagship) mesh.scale.setScalar(1.2);
      this.world.scene.add(mesh);

      this.projectiles.push({
        mesh,
        x: sx,
        y: sy,
        z: sz,
        vx: (adx / adist) * speed,
        vy,
        vz: (adz / adist) * speed,
        originX: sx,
        originZ: sz,
        fromPlayer: false,
        allowTCross: false,
        damage: 1,
        isTCross: false,
        life: flightTime + 0.45,
      });
    }
    this.spawnBurst(t.originX, 1.4, t.originZ, 2, 'flash');
  }

  private updateKraken(dt: number): void {
    const k = this.kraken;
    if (!k) return;

    if (k.sinking) {
      if (k.telegraph) {
        this.world.scene.remove(k.telegraph.group);
        k.telegraph = null;
      }
      k.sinkTime += dt;
      k.group.position.y -= dt * 2.6;
      k.group.rotation.x += dt * 0.22;
      for (const arm of k.arms) {
        arm.basePivot.rotation.z = -1.42;
        arm.midPivot.rotation.z = -0.45;
      }
      if (Math.random() < 0.45) {
        this.spawnBurst(
          k.x + (Math.random() - 0.5) * 8,
          0.6,
          k.z + (Math.random() - 0.5) * 8,
          3,
          'splash',
        );
      }
      if (k.sinkTime > 2.5) {
        this.world.scene.remove(k.group);
        this.kraken = null;
      }
      return;
    }

    // Chase player's ship while keeping clear of flagship & avoiding direct overlap with player
    const dxP = this.playerX - k.x;
    const dzP = this.playerZ - k.z;
    const distP = Math.hypot(dxP, dzP) || 1;
    const chaseSpeed = distP > 28 ? 13.5 : distP > 15 ? 10.2 : 4.2;
    if (distP > 13.5) {
      k.x += (dxP / distP) * chaseSpeed * dt;
      k.z += (dzP / distP) * chaseSpeed * dt;
    } else if (distP < 11.5) {
      // Soft separation from player hull (zero ramming damage)
      const push = (11.5 - distP) * 3.4 * dt;
      k.x -= (dxP / distP) * push;
      k.z -= (dzP / distP) * push;
    }

    // Soft separation from enemy flagship so both bosses remain clearly distinguishable
    for (const e of this.enemies) {
      if (e.sinking || !e.isFlagship) continue;
      const sx = k.x - e.x;
      const sz = k.z - e.z;
      const d = Math.hypot(sx, sz);
      const minSep = k.radius + e.radius + 7.5;
      if (d > 0.01 && d < minSep) {
        const push = (minSep - d) * 2.8 * dt;
        k.x += (sx / d) * push;
        k.z += (sz / d) * push;
      }
    }

    // Always face yellow eyes (local -Z of boss_kraken.glb) directly toward the player's ship!
    k.yaw = Math.atan2(-(this.playerX - k.x), -(this.playerZ - k.z));

    const ky = 0.45 + Math.sin(this.simTime * 2.0) * 0.22;
    k.group.position.set(k.x, ky, k.z);
    k.group.rotation.set(
      Math.sin(this.simTime * 1.5) * 0.035,
      k.yaw,
      Math.cos(this.simTime * 1.3) * 0.045,
    );

    if (k.hitFlash > 0) {
      k.hitFlash = Math.max(0, k.hitFlash - dt);
      k.group.scale.setScalar(1.0 + k.hitFlash * 0.14);
    } else {
      k.group.scale.setScalar(1.0);
    }

    // Tentacle animation: wide left/right waving in idle, rearing up during 1.6s warning, slamming down on impact
    // Note: basePivot.rotation.y already orients local +X outward on BOTH left and right sides,
    // so negative Z rotation always tilts outward away from the Kraken's face symmetrically!
    let warnRatio = 0;
    if (k.telegraph) {
      warnRatio = Math.min(1, k.telegraph.elapsed / k.telegraph.duration);
    }
    if (k.slamAnimTimer > 0) {
      k.slamAnimTimer = Math.max(0, k.slamAnimTimer - dt);
    }
    const slamFactor = k.slamAnimTimer > 0 ? Math.sin((k.slamAnimTimer / 0.55) * Math.PI) : 0;

    for (const arm of k.arms) {
      const wave = Math.sin(this.simTime * 3.1 + arm.phase);
      const wave2 = Math.cos(this.simTime * 3.8 + arm.phase);
      let baseTilt = 0.95 + wave * 0.16;
      let midCurl = -0.32 + wave2 * 0.22;
      let tipCurl = -0.42 + wave * 0.28;

      if (warnRatio > 0) {
        // Rear tentacles high into the air during warning
        baseTilt = THREE.MathUtils.lerp(baseTilt, 0.28, warnRatio);
        midCurl = THREE.MathUtils.lerp(midCurl, -0.52, warnRatio);
        tipCurl = THREE.MathUtils.lerp(tipCurl, -0.62, warnRatio);
      }
      if (slamFactor > 0) {
        // Whip down onto the water surface!
        baseTilt = THREE.MathUtils.lerp(baseTilt, 1.44, slamFactor);
        midCurl = THREE.MathUtils.lerp(midCurl, 0.22, slamFactor);
        tipCurl = THREE.MathUtils.lerp(tipCurl, 0.15, slamFactor);
      }

      arm.basePivot.rotation.z = -baseTilt;
      arm.midPivot.rotation.z = -midCurl;
      arm.tipPivot.rotation.z = -tipCurl;
      arm.basePivot.rotation.y = arm.baseYaw + arm.side * wave2 * 0.14;
    }

    // Periodic ambient splashes around Kraken
    k.splashTimer -= dt;
    if (k.splashTimer <= 0) {
      k.splashTimer = 0.55;
      this.spawnBurst(
        k.x + (Math.random() - 0.5) * 7,
        0.4,
        k.z + (Math.random() - 0.5) * 7,
        2,
        'splash',
      );
    }

    // Attack cycle: every ~4s show red warning circle on water for 1.6s, then slam tentacles!
    if (k.telegraph) {
      const tg = k.telegraph;
      tg.elapsed += dt;
      const ratio = Math.min(1, tg.elapsed / tg.duration);
      const fillScale = 0.08 + 0.92 * ratio;
      tg.fillMesh.scale.set(fillScale, 1, fillScale);
      const ringMat = tg.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.opacity = 0.65 + 0.35 * Math.sin(this.simTime * 18);

      if (tg.elapsed >= tg.duration) {
        // Tentacle Slam!
        k.slamAnimTimer = 0.55;
        this.spawnBurst(tg.x, 0.5, tg.z, 14, 'splash');
        this.spawnBurst(tg.x, 0.9, tg.z, 5, 'flash');
        this.triggerShake(0.32, 0.72);

        const distPlayerToImpact = Math.hypot(this.playerX - tg.x, this.playerZ - tg.z);
        if (distPlayerToImpact <= tg.radius + 1.4) {
          // Turbo invincibility automatically protects inside damagePlayer()
          this.damagePlayer();
        }

        this.world.scene.remove(tg.group);
        k.telegraph = null;
        k.attackCooldown = KRAKEN_ATTACK_INTERVAL;
      }
    } else {
      k.attackCooldown -= dt;
      if (k.attackCooldown <= 0 && distP <= 38.0) {
        const warn = createKrakenWarningCircleMesh(KRAKEN_SLAM_RADIUS);
        warn.group.position.set(this.playerX, 0, this.playerZ);
        this.world.scene.add(warn.group);
        k.telegraph = {
          group: warn.group,
          fillMesh: warn.fillMesh,
          ringMesh: warn.ringMesh,
          x: this.playerX,
          z: this.playerZ,
          radius: KRAKEN_SLAM_RADIUS,
          elapsed: 0,
          duration: KRAKEN_WARNING_DURATION,
        };
      }
    }
  }

  private updateChests(dt: number): void {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.life -= dt;
      c.bobPhase += dt * 3.8;

      const dx = this.playerX - c.x;
      const dz = this.playerZ - c.z;
      const dist = Math.hypot(dx, dz);

      // Turbo magnetically attracts nearby chests!
      if (this.turboActiveTimer > 0 && dist < 21.0 && dist > 0.1) {
        const pullSpeed = 36.0;
        c.x += (dx / dist) * pullSpeed * dt;
        c.z += (dz / dist) * pullSpeed * dt;
      }

      c.mesh.position.set(c.x, 0.28 + Math.sin(c.bobPhase) * 0.26, c.z);
      c.mesh.rotation.y += dt * 2.2;

      if (Math.hypot(this.playerX - c.x, this.playerZ - c.z) < 3.9) {
        this.treasureCount += 1;
        this.score += 150;
        this.spawnBurst(c.x, 1.0, c.z, 5, 'flash');
        this.world.scene.remove(c.mesh);
        this.chests.splice(i, 1);
        continue;
      }

      if (c.life <= 0 || dist > 110) {
        this.world.scene.remove(c.mesh);
        this.chests.splice(i, 1);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const gravity = p.fromPlayer ? 22.0 : 18.0;
      p.vy -= gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      let remove = false;

      if (p.fromPlayer) {
        // Check hit against Giant Kraken (takes damage from ALL player cannonballs)
        if (
          this.kraken &&
          !this.kraken.sinking &&
          Math.hypot(p.x - this.kraken.x, p.z - this.kraken.z) < 6.4 &&
          p.y < 10.5
        ) {
          const k = this.kraken;
          k.hp -= p.damage;
          k.hitFlash = 0.2;
          this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 3, 'fire');
          this.spawnBurst(p.x, Math.max(0.5, p.y), p.z, 2, 'splash');

          if (k.hp <= 0) {
            k.hp = 0;
            k.sinking = true;
            if (k.telegraph) {
              this.world.scene.remove(k.telegraph.group);
              k.telegraph = null;
            }
            this.krakenDefeated = true;
            this.bossScore += 1500;
            this.score += 1500;
            this.bannerText = '巨大クラーケンを撃破！ +1500点！';
            this.bannerTimer = 3.8;
            this.triggerShake(0.42, 0.85);
            this.spawnBurst(k.x, 2.2, k.z, 14, 'splash');
            this.spawnBurst(k.x, 2.5, k.z, 10, 'fire');
            for (let cIdx = 0; cIdx < 5; cIdx++) {
              const a = (cIdx / 5) * Math.PI * 2;
              this.spawnTreasureChest(k.x + Math.cos(a) * 5.2, k.z + Math.sin(a) * 5.2);
            }
          }
          remove = true;
        }

        if (!remove) {
          for (const e of this.enemies) {
            if (e.sinking) continue;
            const hitR = e.isFlagship ? 5.0 : 3.1;
            if (Math.hypot(p.x - e.x, p.z - e.z) < hitR && p.y < (e.isFlagship ? 7.5 : 4.8)) {
              const tCross =
                p.allowTCross && (p.isTCross || this.isCrossingTheT(p.originX, p.originZ, e));
              const dmg = tCross ? p.damage * 2 : p.damage;
              e.hp -= dmg;
              e.hitFlash = 0.22;

              if (tCross) {
                this.tCrossHits += 1;
                this.tCrossBannerText = '丁字戦法！ダメージ2倍！';
                this.tCrossBannerTimer = 1.65;
                this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 5, 'flash');
                this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 4, 'fire');
              } else {
                this.spawnBurst(p.x, Math.max(0.6, p.y), p.z, 3, 'fire');
              }

              if (e.hp <= 0) {
                e.hp = 0;
                e.sinking = true;
                this.sunkCount += 1;
                if (e.isFlagship) {
                  this.flagshipDefeated = true;
                  this.bossScore += 1500;
                  this.score += 1500;
                  this.bannerText = '敵旗艦を撃沈！ +1500点！';
                  this.bannerTimer = 3.5;
                  this.triggerShake(0.35, 0.75);
                  this.spawnBurst(e.x, 2.0, e.z, 12, 'fire');
                  this.spawnBurst(e.x, 0.5, e.z, 8, 'splash');
                  for (let k = 0; k < 4; k++) {
                    const a = (k / 4) * Math.PI * 2;
                    this.spawnTreasureChest(e.x + Math.cos(a) * 4.5, e.z + Math.sin(a) * 4.5);
                  }
                } else {
                  this.score += 200;
                  this.spawnBurst(e.x, 1.2, e.z, 7, 'fire');
                  this.spawnBurst(e.x, 0.4, e.z, 5, 'splash');
                  this.spawnTreasureChest(e.x, e.z);
                }
              }
              remove = true;
              break;
            }
          }
        }
      } else {
        // Non-homing enemy cannonball vs player
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 2.4 && p.y < 3.4) {
          this.damagePlayer();
          this.spawnBurst(p.x, 1.0, p.z, 4, 'fire');
          remove = true;
        }
      }

      if (!remove && p.y <= 0.0) {
        this.spawnBurst(p.x, 0.2, p.z, 3, 'splash');
        remove = true;
      }

      if (
        !remove &&
        p.fromPlayer &&
        Math.hypot(p.x - p.originX, p.z - p.originZ) > PLAYER_PROJECTILE_MAX_DIST
      ) {
        this.spawnBurst(p.x, 0.2, p.z, 2, 'splash');
        remove = true;
      }

      if (remove || p.life <= 0) {
        this.world.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  private damagePlayer(): void {
    if (this.invulnTimer > 0 || this.turboActiveTimer > 0) return;
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = PLAYER_INVULN_TIME;
    this.triggerShake(0.28, 0.65);
    this.spawnBurst(this.playerX, 1.2, this.playerZ, 6, 'fire');
  }

  private triggerShake(duration: number, magnitude: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }

  private spawnShipWake(x: number, z: number, yaw: number, scale: number): void {
    if (this.particles.length > 150) return;
    const fwd = forwardVec(yaw);
    const r = rightVec(yaw);
    const sternX = x - fwd.x * 3.1;
    const sternZ = z - fwd.z * 3.1;

    for (const side of [-1, 1] as const) {
      const mesh = new THREE.Mesh(this.wakeGeo, this.wakeMat);
      mesh.position.set(sternX + r.x * side * 0.9, 0.08, sternZ + r.z * side * 0.9);
      mesh.scale.setScalar(scale);
      this.world.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: r.x * side * 1.1 + (Math.random() - 0.5) * 0.6,
        vy: 0,
        vz: r.z * side * 1.1 + (Math.random() - 0.5) * 0.6,
        gravity: 0,
        scaleRate: 1.7,
        life: 0.72,
        maxLife: 0.72,
      });
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    z: number,
    count: number,
    kind: 'flash' | 'splash' | 'fire',
  ): void {
    if (this.particles.length > 165) return;
    for (let i = 0; i < count; i++) {
      const geo = kind === 'splash' ? this.splashGeo : kind === 'fire' ? this.fireGeo : this.flashGeo;
      const mat = kind === 'splash' ? this.splashMat : kind === 'fire' ? this.fireMat : this.flashMat;
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const baseScale = kind === 'splash' ? 0.75 + Math.random() * 0.55 : 0.65 + Math.random() * 0.55;
      mesh.scale.setScalar(baseScale);
      this.world.scene.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = kind === 'flash' ? 2.5 : 3.5 + Math.random() * 5.0;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: kind === 'splash' ? 7.5 + Math.random() * 4.5 : 3.5 + Math.random() * 4.0,
        vz: Math.sin(angle) * spd,
        gravity: kind === 'flash' ? 0 : 18.0,
        scaleRate: kind === 'splash' ? 0.6 : -0.7,
        life: kind === 'flash' ? 0.18 : 0.52,
        maxLife: kind === 'flash' ? 0.18 : 0.52,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.world.scene.remove(pt.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy -= pt.gravity * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      const t = pt.life / pt.maxLife;
      const s = Math.max(0.05, pt.mesh.scale.x + pt.scaleRate * dt);
      pt.mesh.scale.setScalar(pt.gravity === 0 ? s : Math.max(0.05, t * 1.15));
    }
  }

  private updateAtmosphere(dt: number): void {
    // Wrap 3D clouds smoothly within 195 units of player
    const cloudBound = 195;
    for (const c of this.clouds) {
      c.x += c.driftX * dt;
      c.z += c.driftZ * dt;
      let dx = c.x - this.playerX;
      let dz = c.z - this.playerZ;
      if (dx > cloudBound) c.x -= cloudBound * 2;
      else if (dx < -cloudBound) c.x += cloudBound * 2;
      if (dz > cloudBound) c.z -= cloudBound * 2;
      else if (dz < -cloudBound) c.z += cloudBound * 2;
      c.group.position.set(c.x, c.y, c.z);
    }

    // Wrap ocean surface foam flecks within 85 units of player for ground-speed reference
    const fleckBound = 85;
    for (const f of this.foamFlecks) {
      const dx = f.x - this.playerX;
      const dz = f.z - this.playerZ;
      if (dx > fleckBound) f.x -= fleckBound * 2;
      else if (dx < -fleckBound) f.x += fleckBound * 2;
      if (dz > fleckBound) f.z -= fleckBound * 2;
      else if (dz < -fleckBound) f.z += fleckBound * 2;
      f.mesh.position.set(f.x, 0.06 + Math.sin(this.simTime * 2.5 + f.phase) * 0.04, f.z);
    }
  }

  private updateCamera(dt: number, camInX: number, camInY: number): void {
    const manualCamInput = Math.abs(camInX) > 0.06 || Math.abs(camInY) > 0.06;

    if (manualCamInput) {
      // Moving right stick or arrow keys seamlessly returns to manual camera control
      if (this.autoLockEnabled) {
        this.autoLockEnabled = false;
        this.autoLockShipId = null;
        this.autoLockIsKraken = false;
      }
      this.camResetting = false;
      this.autoLockRing.visible = false;
      this.camRelYaw = wrapAngle(this.camRelYaw - camInX * CAM_YAW_RATE * dt);
      this.camPitch = Math.max(
        CAM_PITCH_MIN,
        Math.min(CAM_PITCH_MAX, this.camPitch + camInY * CAM_PITCH_RATE * dt),
      );
    } else if (this.autoLockEnabled && this.screen === 'playing') {
      const target = this.resolveAutoLockTarget();
      if (target) {
        const dx = target.x - this.playerX;
        const dz = target.z - this.playerZ;
        const targetWorldYaw = Math.atan2(-dx, -dz);
        const desiredRelYaw = wrapAngle(targetWorldYaw - this.playerYaw);
        const diff = wrapAngle(desiredRelYaw - this.camRelYaw);
        const k = Math.min(1, dt * 7.5);
        this.camRelYaw = wrapAngle(this.camRelYaw + diff * k);
        this.camPitch += (CAM_PITCH_DEFAULT - this.camPitch) * Math.min(1, dt * 4.0);

        this.autoLockRing.visible = true;
        this.autoLockRing.position.set(target.x, 0.28, target.z);
        this.autoLockRing.rotation.z = -this.simTime * 3.2;
        const mat = this.autoLockRing.material as THREE.MeshBasicMaterial;
        mat.color.setHex(target.kind === 'kraken' ? 0xd980ff : 0xff5ca8);
        this.autoLockRing.scale.setScalar(
          target.kind === 'kraken' ? 2.45 : target.ship.isFlagship ? 2.05 : 1.35,
        );
      } else {
        // No living enemies: smoothly return to front-following camera
        this.autoLockRing.visible = false;
        const k = Math.min(1, dt * 6.5);
        this.camRelYaw = wrapAngle(this.camRelYaw * (1 - k));
        this.camPitch += (CAM_PITCH_DEFAULT - this.camPitch) * k;
      }
    } else {
      this.autoLockRing.visible = false;
      if (this.camResetting) {
        const k = Math.min(1, dt * 8.5);
        this.camRelYaw = wrapAngle(this.camRelYaw * (1 - k));
        this.camPitch += (CAM_PITCH_DEFAULT - this.camPitch) * k;
        if (Math.abs(this.camRelYaw) < 0.015 && Math.abs(this.camPitch - CAM_PITCH_DEFAULT) < 0.01) {
          this.camRelYaw = 0;
          this.camPitch = CAM_PITCH_DEFAULT;
          this.camResetting = false;
        }
      }
    }

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      const amp = this.shakeMagnitude * (this.shakeTimer / 0.35);
      shakeX = (Math.random() * 2 - 1) * amp;
      shakeY = (Math.random() * 2 - 1) * amp;
    }

    const camWorldYaw = wrapAngle(this.playerYaw + this.camRelYaw);
    const camFwd = forwardVec(camWorldYaw);
    const camDist = this.turboActiveTimer > 0 ? CAM_DIST_TURBO : CAM_DIST_DEFAULT;
    const horizDist = camDist * Math.cos(this.camPitch);
    const vertDist = camDist * Math.sin(this.camPitch);

    const targetX = this.playerX - camFwd.x * horizDist + shakeX;
    const targetY = Math.max(4.5, vertDist + 1.4) + shakeY;
    const targetZ = this.playerZ - camFwd.z * horizDist;

    this.world.camera.position.set(targetX, targetY, targetZ);
    // Look slightly ahead of player along camera view so player ship stays framed in lower-center with wide horizon sky & clouds
    this.world.camera.lookAt(
      this.playerX + camFwd.x * 11.0,
      2.1,
      this.playerZ + camFwd.z * 11.0,
    );
    this.world.camera.updateMatrixWorld();
  }

  private finishVoyage(survived: boolean): void {
    this.screen = 'gameover';
    this.leftLockRing.visible = false;
    this.rightLockRing.visible = false;
    this.autoLockRing.visible = false;
    this.turboAuraMesh.visible = false;
    this.playerArcGroup.visible = false;

    const regularSunk = Math.max(0, this.sunkCount - (this.flagshipDefeated ? 1 : 0));
    const sunkScore = regularSunk * 200;
    const treasureScore = this.treasureCount * 150;
    const surviveScore = survived ? 500 + this.hp * 200 : 0;
    const totalScore = sunkScore + treasureScore + this.bossScore + surviveScore;
    this.score = totalScore;

    const bossDefeatedCount = (this.flagshipDefeated ? 1 : 0) + (this.krakenDefeated ? 1 : 0);
    const breakdown: ScoreBreakdown = {
      sunkCount: this.sunkCount,
      sunkScore,
      treasureCount: this.treasureCount,
      treasureScore,
      bossDefeatedCount,
      bossScore: this.bossScore,
      surviveScore,
      totalScore,
      survived,
      flagshipDefeated: this.flagshipDefeated,
      krakenDefeated: this.krakenDefeated,
      tCrossHits: this.tCrossHits,
    };

    const runId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const outcome: LeaderboardEntry['outcome'] = !survived
      ? '沈没'
      : this.flagshipDefeated && this.krakenDefeated
        ? '制覇'
        : '完走';

    const entry: LeaderboardEntry = {
      id: runId,
      score: totalScore,
      sunk: this.sunkCount,
      treasures: this.treasureCount,
      bosses: bossDefeatedCount,
      outcome,
    };

    this.emitHud();
    void recordRunToTop5(entry).then((top5) => {
      this.onGameOver(breakdown, top5, runId);
    });
  }

  getAutoLockTargetLabel(): string | null {
    const t = this.resolveAutoLockTarget();
    return t ? t.label : null;
  }

  private computeLockReticle(): LockReticleSnapshot {
    if (!this.autoLockEnabled || this.screen !== 'playing') {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: '', isKraken: false };
    }
    const target = this.resolveAutoLockTarget();
    if (!target) {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: '', isKraken: false };
    }
    const worldY = target.kind === 'kraken' ? 10.4 : target.ship.isFlagship ? 3.5 : 2.3;
    this.projVec.set(target.x, worldY, target.z).project(this.world.camera);
    // z > 1 means behind the camera
    if (this.projVec.z > 1.0) {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: target.label, isKraken: target.kind === 'kraken' };
    }
    const xNorm = Math.max(0.06, Math.min(0.94, (this.projVec.x + 1) * 0.5));
    const yNorm = Math.max(0.14, Math.min(0.76, (1 - this.projVec.y) * 0.5));
    return {
      visible: true,
      xNorm,
      yNorm,
      label: target.label,
      isKraken: target.kind === 'kraken',
    };
  }

  getHudSnapshot(): HudSnapshot {
    const flagship = this.enemies.find((e) => e.isFlagship && !e.sinking);
    const livingKraken = this.kraken && !this.kraken.sinking ? this.kraken : null;

    let dashState: HudSnapshot['dashState'] = 'ready';
    let dashRatio = 1;
    if (this.turboActiveTimer > 0) {
      dashState = 'active';
      dashRatio = this.turboActiveTimer / TURBO_DURATION;
    } else if (this.turboCooldownTimer > 0) {
      dashState = 'recharging';
      dashRatio = 1 - this.turboCooldownTimer / TURBO_COOLDOWN;
    }

    let uTurnState: HudSnapshot['uTurnState'] = 'ready';
    let uTurnRatio = 1;
    if (this.uTurnActive) {
      uTurnState = 'active';
      uTurnRatio = Math.max(0, 1 - this.uTurnElapsed / UTURN_DURATION);
    } else if (this.uTurnCooldown > 0) {
      uTurnState = 'cooldown';
      uTurnRatio = Math.max(0, 1 - this.uTurnCooldown / UTURN_COOLDOWN);
    }

    const effectiveSpeed =
      this.turboActiveTimer > 0 ? Math.max(this.playerSpeed * 2.0, 32.0) : this.playerSpeed;
    const speedRatio = Math.max(0.15, Math.min(1, this.playerSpeed / PLAYER_CRUISE_SPEED));

    const radarEnemies: RadarShipBlip[] = [];
    for (const e of this.enemies) {
      if (e.sinking) continue;
      radarEnemies.push({
        dx: e.x - this.playerX,
        dz: e.z - this.playerZ,
        yaw: e.yaw,
        kind: e.isFlagship ? 'flagship' : 'enemy',
      });
    }
    if (livingKraken) {
      radarEnemies.push({
        dx: livingKraken.x - this.playerX,
        dz: livingKraken.z - this.playerZ,
        yaw: livingKraken.yaw,
        kind: 'kraken',
      });
    }
    const radarChests: RadarChestBlip[] = this.chests.map((c) => ({
      dx: c.x - this.playerX,
      dz: c.z - this.playerZ,
    }));

    const camWorldYaw = wrapAngle(this.playerYaw + this.camRelYaw);
    const vFovRad = THREE.MathUtils.degToRad(this.world.camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * this.world.camera.aspect);

    const keySteerX = (this.keyTurnRight ? 1 : 0) - (this.keyTurnLeft ? 1 : 0);
    const keyCamX = (this.keyCamRight ? 1 : 0) - (this.keyCamLeft ? 1 : 0);
    const keyCamY = (this.keyCamUp ? 1 : 0) - (this.keyCamDown ? 1 : 0);

    const lockReticle = this.computeLockReticle();
    const minReload = Math.min(this.leftReload, this.rightReload, this.frontReload);

    return {
      screen: this.screen,
      countdownValue: Math.ceil(this.countdownTimer),
      timeLeft: this.timeLeft,
      hp: this.hp,
      maxHp: PLAYER_MAX_HP,
      sunk: this.sunkCount,
      treasures: this.treasureCount,
      score: this.score,
      speedKnots: Math.round(effectiveSpeed * 1.4),
      salvoReloadRatio: 1 - minReload / CANNON_RELOAD,
      leftInRange: this.leftTarget !== null,
      rightInRange: this.rightTarget !== null,
      frontInRange: this.frontTarget !== null,
      leftTCross: Boolean(this.leftTarget?.isTCross),
      rightTCross: Boolean(this.rightTarget?.isTCross),
      braking: this.isBraking,
      speedRatio,
      dashState,
      dashRatio,
      uTurnState,
      uTurnCooldown: this.uTurnCooldown,
      uTurnRatio,
      steerX: Math.max(-1, Math.min(1, this.stickSteerX + keySteerX)),
      camStickX: Math.max(-1, Math.min(1, this.stickCamX + keyCamX)),
      camStickY: Math.max(-1, Math.min(1, this.stickCamY + keyCamY)),
      autoLockEnabled: this.autoLockEnabled,
      autoLockLocked: lockReticle.visible,
      lockReticle,
      flagshipActive: Boolean(flagship),
      flagshipHpRatio: flagship ? flagship.hp / flagship.maxHp : 0,
      krakenActive: Boolean(livingKraken),
      krakenHpRatio: livingKraken ? livingKraken.hp / livingKraken.maxHp : 0,
      bannerText: this.bannerText,
      tCrossBannerText: this.tCrossBannerText,
      radar: {
        playerYaw: this.playerYaw,
        camWorldYaw,
        fovRad: hFovRad,
        range: RADAR_RANGE,
        playerRange: PLAYER_CANNON_RANGE,
        enemies: radarEnemies,
        chests: radarChests,
      },
    };
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }
}
