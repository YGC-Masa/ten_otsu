import * as THREE from 'three';
import type { BossPartName, BossPartSnapshot, EnemyKind } from './types';
import type { GameTextures } from './textures';
import type { ForestWorld } from './world';
import type { VoxelDestructionSystem } from './voxelDestruction';
import { ARENA_RADIUS } from './world';

export interface EnemyVoxelBlock {
  lx: number;
  ly: number;
  lz: number;
  sx: number;
  sy: number;
  sz: number;
  colorHex: number;
  isArmor: boolean;
  intact: boolean;
  part?: BossPartName;
  legSide?: -1 | 1;
}

export interface BossPartState {
  name: BossPartName;
  label: string;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  hitFlash: number;
  localCenter: THREE.Vector3;
  hitRadius: number;
  extraMeshes: THREE.Object3D[];
}

export interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  pos: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  speed: number;
  baseSpeed: number;
  alive: boolean;
  isFlying: boolean;
  fireCooldown: number;
  secondaryCooldown: number;
  chopCooldown: number;
  aiTimer: number;
  walkPhase: number;
  targetTreeId: number | null;
  voxels: EnemyVoxelBlock[];
  extraGroup: THREE.Group;
  spinParts: THREE.Object3D[];
  scoreValue: number;
  sporeValue: number;
  hitFlash: number;
  // UFO telegraph + laser attack state
  laserState?: 'cooldown' | 'telegraph' | 'firing';
  laserTimer?: number;
  laserTarget?: THREE.Vector3;
  laserDidHitPlayer?: boolean;
  telegraphMesh?: THREE.Mesh;
  telegraphRing?: THREE.Mesh;
  laserBeamMesh?: THREE.Mesh;
  // Bipedal Boss parts
  bossParts?: Record<BossPartName, BossPartState>;
}

export interface DamageEnemyResult {
  killed: boolean;
  destroyedPart?: BossPartName;
}

const MAX_ENEMY_VOXELS = 2600;

export class EnemyManager {
  public readonly enemies: EnemyEntity[] = [];
  public readonly voxelMesh: THREE.InstancedMesh;
  public readonly extrasRoot: THREE.Group;
  public readonly fxRoot: THREE.Group;

  private nextId = 1;
  private textures: GameTextures;
  private dummy = new THREE.Object3D();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private tmpColor = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private tmpVec2 = new THREE.Vector3();
  private upVec = new THREE.Vector3(0, 1, 0);
  private tmpQuat = new THREE.Quaternion();

  // Shared geometries/materials for UFO telegraph & laser
  private unitCylGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  private ringGeo = new THREE.RingGeometry(0.68, 1.0, 24);
  private telegraphMat = new THREE.MeshBasicMaterial({
    color: 0xff2a55,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  private laserBeamMat = new THREE.MeshBasicMaterial({
    color: 0x3bf5ff,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  constructor(scene: THREE.Scene, textures: GameTextures) {
    this.textures = textures;
    this.ringGeo.rotateX(-Math.PI / 2);

    this.extrasRoot = new THREE.Group();
    scene.add(this.extrasRoot);

    this.fxRoot = new THREE.Group();
    scene.add(this.fxRoot);

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const boxMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.voxelMesh = new THREE.InstancedMesh(boxGeo, boxMat, MAX_ENEMY_VOXELS);
    this.voxelMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.voxelMesh.castShadow = true;
    this.voxelMesh.receiveShadow = true;
    this.voxelMesh.frustumCulled = false;

    for (let i = 0; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
      this.voxelMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;
    scene.add(this.voxelMesh);
  }

  public clear(): void {
    for (const e of this.enemies) {
      this.cleanupEnemyVisuals(e);
    }
    this.enemies.length = 0;
    for (let i = 0; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
  }

  private cleanupEnemyVisuals(e: EnemyEntity): void {
    this.extrasRoot.remove(e.extraGroup);
    if (e.telegraphMesh) this.fxRoot.remove(e.telegraphMesh);
    if (e.telegraphRing) this.fxRoot.remove(e.telegraphRing);
    if (e.laserBeamMesh) this.fxRoot.remove(e.laserBeamMesh);
  }

  public spawnEnemy(kind: EnemyKind, x: number, z: number): EnemyEntity {
    const extraGroup = new THREE.Group();
    const spinParts: THREE.Object3D[] = [];
    const voxels: EnemyVoxelBlock[] = [];

    let hp = 40;
    let radius = 2.0;
    let height = 2.6;
    let speed = 7.5;
    let isFlying = false;
    let scoreValue = 200;
    let sporeValue = 16;
    let bossParts: Record<BossPartName, BossPartState> | undefined;

    if (kind === 'logging_tank') {
      hp = 68;
      radius = 2.4;
      height = 2.6;
      speed = 6.8;
      scoreValue = 300;
      sporeValue = 22;
      this.buildLoggingTankVoxels(voxels, extraGroup, spinParts);
    } else if (kind === 'armored_car') {
      hp = 46;
      radius = 2.0;
      height = 2.3;
      speed = 11.2;
      scoreValue = 240;
      sporeValue = 18;
      this.buildArmoredCarVoxels(voxels, extraGroup, spinParts);
    } else if (kind === 'helicopter') {
      hp = 38;
      radius = 2.2;
      height = 2.2;
      speed = 12.2;
      isFlying = true;
      scoreValue = 320;
      sporeValue = 22;
      this.buildHelicopterVoxels(voxels, extraGroup, spinParts);
    } else if (kind === 'ufo') {
      hp = 52;
      radius = 2.55;
      height = 1.9;
      speed = 11.0;
      isFlying = true;
      scoreValue = 420;
      sporeValue = 26;
      this.buildUfoVoxels(voxels, extraGroup, spinParts);
    } else {
      // Wave 5 Boss: Giant Bipedal Robot『森林開発株式会社』
      hp = 360; // Torso Core HP (main kill condition)
      radius = 5.4;
      height = 12.4;
      speed = 6.0;
      scoreValue = 4000;
      sporeValue = 50;
      bossParts = this.buildBipedalBossVoxels(voxels, extraGroup, spinParts);
    }

    const startY =
      kind === 'ufo'
        ? 11.5 + Math.random() * 3.5
        : kind === 'helicopter'
          ? 8.8 + Math.random() * 2.8
          : 0;
    const pos = new THREE.Vector3(x, startY, z);
    extraGroup.position.copy(pos);
    this.extrasRoot.add(extraGroup);

    const entity: EnemyEntity = {
      id: this.nextId++,
      kind,
      pos,
      yaw: Math.atan2(-x, -z),
      hp,
      maxHp: hp,
      radius,
      height,
      speed,
      baseSpeed: speed,
      alive: true,
      isFlying,
      fireCooldown: 1.5 + Math.random() * 1.4,
      secondaryCooldown: 2.2 + Math.random() * 1.2,
      chopCooldown: 0.4,
      aiTimer: Math.random() * 3,
      walkPhase: 0,
      targetTreeId: null,
      voxels,
      extraGroup,
      spinParts,
      scoreValue,
      sporeValue,
      hitFlash: 0,
      bossParts,
    };

    if (kind === 'ufo') {
      const telegraphMesh = new THREE.Mesh(this.unitCylGeo, this.telegraphMat);
      telegraphMesh.visible = false;
      this.fxRoot.add(telegraphMesh);

      const telegraphRing = new THREE.Mesh(this.ringGeo, this.telegraphMat);
      telegraphRing.visible = false;
      this.fxRoot.add(telegraphRing);

      const laserBeamMesh = new THREE.Mesh(this.unitCylGeo, this.laserBeamMat);
      laserBeamMesh.visible = false;
      this.fxRoot.add(laserBeamMesh);

      entity.laserState = 'cooldown';
      entity.laserTimer = 2.0 + Math.random() * 2.0;
      entity.laserTarget = new THREE.Vector3();
      entity.laserDidHitPlayer = false;
      entity.telegraphMesh = telegraphMesh;
      entity.telegraphRing = telegraphRing;
      entity.laserBeamMesh = laserBeamMesh;
    }

    this.enemies.push(entity);
    return entity;
  }

  private buildLoggingTankVoxels(
    voxels: EnemyVoxelBlock[],
    extraGroup: THREE.Group,
    spinParts: THREE.Object3D[],
  ): void {
    const coreCol = 0x3b3f45;
    const yellowCol = 0xf2b705;
    const darkCol = 0x26282b;
    const redCol = 0xd93829;

    voxels.push({ lx: 0, ly: 1.0, lz: 0, sx: 1.8, sy: 1.0, sz: 2.6, colorHex: coreCol, isArmor: false, intact: true });
    for (const sx of [-1.35, 1.35]) {
      for (let gz = -1.2; gz <= 1.2; gz += 0.8) {
        voxels.push({ lx: sx, ly: 0.45, lz: gz, sx: 0.55, sy: 0.85, sz: 0.72, colorHex: darkCol, isArmor: true, intact: true });
      }
    }
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        voxels.push({
          lx: gx * 0.85,
          ly: 1.55,
          lz: gz * 1.05,
          sx: 0.82,
          sy: 0.62,
          sz: 0.98,
          colorHex: (gx + gz) % 2 === 0 ? yellowCol : 0xd99b04,
          isArmor: true,
          intact: true,
        });
      }
    }
    voxels.push({ lx: 0, ly: 2.25, lz: 0.25, sx: 1.4, sy: 0.85, sz: 1.35, colorHex: yellowCol, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 2.35, lz: -0.45, sx: 1.1, sy: 0.42, sz: 0.2, colorHex: redCol, isArmor: true, intact: true });
    voxels.push({ lx: 0.65, ly: 2.7, lz: 0.9, sx: 0.35, sy: 1.1, sz: 0.35, colorHex: darkCol, isArmor: true, intact: true });

    const sawMat = new THREE.MeshStandardMaterial({ color: 0xcfd6de, metalness: 0.7, roughness: 0.3 });
    const saw = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.14, 12), sawMat);
    saw.position.set(0, 0.85, -2.15);
    extraGroup.add(saw);
    spinParts.push(saw);
  }

  private buildArmoredCarVoxels(
    voxels: EnemyVoxelBlock[],
    extraGroup: THREE.Group,
    spinParts: THREE.Object3D[],
  ): void {
    const slate = 0x5c6670;
    const olive = 0x6b7a4f;
    const dark = 0x252a30;
    const orange = 0xf27d16;

    // Core chassis
    voxels.push({ lx: 0, ly: 0.95, lz: 0, sx: 1.5, sy: 0.85, sz: 2.8, colorHex: dark, isArmor: false, intact: true });
    // 6 heavy wheels
    for (const sx of [-1.1, 1.1]) {
      for (const gz of [-1.15, 0, 1.15]) {
        voxels.push({ lx: sx, ly: 0.48, lz: gz, sx: 0.42, sy: 0.86, sz: 0.82, colorHex: 0x1d2024, isArmor: true, intact: true });
      }
    }
    // Sloped armored body panels
    for (let gz = -1; gz <= 1; gz++) {
      voxels.push({ lx: -0.65, ly: 1.38, lz: gz * 0.95, sx: 0.65, sy: 0.65, sz: 0.9, colorHex: olive, isArmor: true, intact: true });
      voxels.push({ lx: 0.65, ly: 1.38, lz: gz * 0.95, sx: 0.65, sy: 0.65, sz: 0.9, colorHex: slate, isArmor: true, intact: true });
    }
    // Front bullbar & visor
    voxels.push({ lx: 0, ly: 1.15, lz: -1.6, sx: 1.75, sy: 0.5, sz: 0.35, colorHex: orange, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 1.92, lz: 0.1, sx: 1.15, sy: 0.62, sz: 1.15, colorHex: slate, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 1.98, lz: -0.52, sx: 0.86, sy: 0.28, sz: 0.16, colorHex: 0xff3b3b, isArmor: true, intact: true });

    // Roof autocannon barrel
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x333940, metalness: 0.6, roughness: 0.35 });
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.5, 8), gunMat);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0, 2.02, -1.25);
    extraGroup.add(gun);
    spinParts.push(gun);
  }

  private buildHelicopterVoxels(
    voxels: EnemyVoxelBlock[],
    extraGroup: THREE.Group,
    spinParts: THREE.Object3D[],
  ): void {
    const bodyCol = 0x3c4b59;
    const accent = 0xf2b705;
    const glass = 0x56d8ff;
    const dark = 0x222830;

    // Core fuselage
    voxels.push({ lx: 0, ly: 0, lz: 0, sx: 1.35, sy: 1.05, sz: 2.1, colorHex: bodyCol, isArmor: false, intact: true });
    // Cockpit glass nose
    voxels.push({ lx: 0, ly: -0.05, lz: -1.35, sx: 1.15, sy: 0.82, sz: 0.9, colorHex: glass, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 0.58, lz: -0.1, sx: 1.0, sy: 0.42, sz: 1.4, colorHex: accent, isArmor: true, intact: true });
    // Side weapon pods
    voxels.push({ lx: -1.2, ly: -0.18, lz: -0.2, sx: 0.85, sy: 0.45, sz: 1.15, colorHex: dark, isArmor: true, intact: true });
    voxels.push({ lx: 1.2, ly: -0.18, lz: -0.2, sx: 0.85, sy: 0.45, sz: 1.15, colorHex: dark, isArmor: true, intact: true });
    // Tail boom + fin
    voxels.push({ lx: 0, ly: 0.12, lz: 1.75, sx: 0.48, sy: 0.46, sz: 1.7, colorHex: bodyCol, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 0.58, lz: 2.55, sx: 0.25, sy: 1.15, sz: 0.62, colorHex: accent, isArmor: true, intact: true });

    // Main overhead spinning rotor
    const rotorMat = new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.78 });
    const rotorGroup = new THREE.Group();
    rotorGroup.position.set(0, 1.02, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 0.34), rotorMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 5.2), rotorMat);
    rotorGroup.add(blade1, blade2);
    extraGroup.add(rotorGroup);
    spinParts.push(rotorGroup);
  }

  private buildUfoVoxels(
    voxels: EnemyVoxelBlock[],
    extraGroup: THREE.Group,
    spinParts: THREE.Object3D[],
  ): void {
    const silver = 0xcfd9e6;
    const metal = 0x7e8ea3;
    const domeCol = 0x5df2ff;
    const rimCol = 0xff42a1;

    // Central core
    voxels.push({ lx: 0, ly: 0, lz: 0, sx: 2.2, sy: 0.75, sz: 2.2, colorHex: metal, isArmor: false, intact: true });
    // Glowing glass dome on top
    voxels.push({ lx: 0, ly: 0.68, lz: 0, sx: 1.65, sy: 0.78, sz: 1.65, colorHex: domeCol, isArmor: true, intact: true });
    // Underside laser emitter
    voxels.push({ lx: 0, ly: -0.58, lz: 0, sx: 1.05, sy: 0.45, sz: 1.05, colorHex: rimCol, isArmor: true, intact: true });

    // 8-segment circular saucer rim voxels
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const r = 1.95;
      voxels.push({
        lx: Math.cos(ang) * r,
        ly: 0,
        lz: Math.sin(ang) * r,
        sx: 1.15,
        sy: 0.55,
        sz: 1.15,
        colorHex: i % 2 === 0 ? silver : 0x9fb0c4,
        isArmor: true,
        intact: true,
      });
    }

    // Spinning neon ring lights
    const ringGroup = new THREE.Group();
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xff52b8 });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), lightMat);
      bulb.position.set(Math.cos(ang) * 2.55, 0.05, Math.sin(ang) * 2.55);
      ringGroup.add(bulb);
    }
    extraGroup.add(ringGroup);
    spinParts.push(ringGroup);
  }

  /**
   * Builds Wave 5 Giant Bipedal Robot『森林開発株式会社』with 4 destructible parts:
   * - legs (walking bipedal legs)
   * - left_arm (rotary saw + heavy cannon)
   * - right_arm (triple missile/cannon pod)
   * - core (torso + glowing reactor + signboard; destroying core kills boss)
   */
  private buildBipedalBossVoxels(
    voxels: EnemyVoxelBlock[],
    extraGroup: THREE.Group,
    spinParts: THREE.Object3D[],
  ): Record<BossPartName, BossPartState> {
    const yellow = 0xf4b400;
    const amber = 0xd98a00;
    const dark = 0x262a30;
    const steel = 0x4f5863;
    const red = 0xff2b3a;
    const coreGlow = 0xff7700;

    const leftArmExtras: THREE.Object3D[] = [];
    const rightArmExtras: THREE.Object3D[] = [];
    const legExtras: THREE.Object3D[] = [];
    const coreExtras: THREE.Object3D[] = [];

    // ===== 1. LEGS (part: 'legs', y = 0.5 .. 4.4) =====
    for (const side of [-1, 1] as const) {
      const lxBase = side * 2.05;
      // Big stompy foot
      voxels.push({ lx: lxBase, ly: 0.55, lz: -0.35, sx: 1.9, sy: 1.0, sz: 2.7, colorHex: dark, isArmor: true, intact: true, part: 'legs', legSide: side });
      // Lower shin
      voxels.push({ lx: lxBase, ly: 1.75, lz: 0.1, sx: 1.45, sy: 1.5, sz: 1.55, colorHex: yellow, isArmor: true, intact: true, part: 'legs', legSide: side });
      // Knee guard
      voxels.push({ lx: lxBase, ly: 2.55, lz: -0.65, sx: 1.55, sy: 0.85, sz: 0.75, colorHex: amber, isArmor: true, intact: true, part: 'legs', legSide: side });
      // Upper thigh
      voxels.push({ lx: lxBase, ly: 3.45, lz: 0, sx: 1.55, sy: 1.55, sz: 1.65, colorHex: steel, isArmor: true, intact: true, part: 'legs', legSide: side });
    }
    // Pelvis joint
    voxels.push({ lx: 0, ly: 4.35, lz: 0, sx: 4.4, sy: 1.05, sz: 2.4, colorHex: dark, isArmor: true, intact: true, part: 'legs' });

    // ===== 2. TORSO CORE (part: 'core', y = 5.0 .. 9.6) =====
    // Inner torso frame (stays until core destroyed)
    voxels.push({ lx: 0, ly: 6.9, lz: 0, sx: 3.8, sy: 3.4, sz: 2.8, colorHex: steel, isArmor: false, intact: true, part: 'core' });
    // Glowing chest reactor core!
    voxels.push({ lx: 0, ly: 6.95, lz: -1.78, sx: 1.65, sy: 1.65, sz: 0.55, colorHex: red, isArmor: false, intact: true, part: 'core' });
    voxels.push({ lx: 0, ly: 6.95, lz: -1.96, sx: 0.9, sy: 0.9, sz: 0.35, colorHex: coreGlow, isArmor: false, intact: true, part: 'core' });
    // Peelable torso armor blocks
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = 0; gy < 3; gy++) {
        if (gx === 0 && gy === 1) continue; // keep reactor visible in center
        voxels.push({
          lx: gx * 1.55,
          ly: 5.55 + gy * 1.35,
          lz: -1.45,
          sx: 1.45,
          sy: 1.25,
          sz: 0.65,
          colorHex: (gx + gy) % 2 === 0 ? yellow : amber,
          isArmor: true,
          intact: true,
          part: 'core',
        });
        voxels.push({
          lx: gx * 1.55,
          ly: 5.55 + gy * 1.35,
          lz: 1.45,
          sx: 1.45,
          sy: 1.25,
          sz: 0.65,
          colorHex: (gx + gy) % 2 === 0 ? amber : yellow,
          isArmor: true,
          intact: true,
          part: 'core',
        });
      }
    }
    // Head / command cockpit + twin smokestacks
    voxels.push({ lx: 0, ly: 9.45, lz: -0.2, sx: 2.6, sy: 1.4, sz: 2.2, colorHex: yellow, isArmor: true, intact: true, part: 'core' });
    voxels.push({ lx: 0, ly: 9.55, lz: -1.35, sx: 2.1, sy: 0.52, sz: 0.25, colorHex: red, isArmor: true, intact: true, part: 'core' });
    voxels.push({ lx: -1.9, ly: 9.8, lz: 1.35, sx: 0.72, sy: 2.2, sz: 0.72, colorHex: dark, isArmor: true, intact: true, part: 'core' });
    voxels.push({ lx: 1.9, ly: 9.8, lz: 1.35, sx: 0.72, sy: 2.2, sz: 0.72, colorHex: dark, isArmor: true, intact: true, part: 'core' });

    // Corporate signboard 『森林開発株式会社』 mounted proudly on top of the bipedal boss!
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.65, 0.36),
      [
        new THREE.MeshLambertMaterial({ color: 0x222222 }),
        new THREE.MeshLambertMaterial({ color: 0x222222 }),
        new THREE.MeshLambertMaterial({ color: 0x222222 }),
        new THREE.MeshLambertMaterial({ color: 0x222222 }),
        new THREE.MeshLambertMaterial({ map: this.textures.bossSign }),
        new THREE.MeshLambertMaterial({ map: this.textures.bossSign }),
      ],
    );
    signBoard.position.set(0, 11.4, -0.2);
    extraGroup.add(signBoard);
    coreExtras.push(signBoard);

    // ===== 3. LEFT ARM (part: 'left_arm', x = -3.4 .. -5.2) =====
    voxels.push({ lx: -3.55, ly: 7.9, lz: 0, sx: 1.75, sy: 1.65, sz: 1.85, colorHex: yellow, isArmor: true, intact: true, part: 'left_arm' });
    voxels.push({ lx: -4.1, ly: 6.45, lz: -0.4, sx: 1.35, sy: 1.6, sz: 1.45, colorHex: steel, isArmor: true, intact: true, part: 'left_arm' });
    voxels.push({ lx: -4.25, ly: 5.4, lz: -1.5, sx: 1.45, sy: 1.35, sz: 2.1, colorHex: amber, isArmor: true, intact: true, part: 'left_arm' });

    const sawMat = new THREE.MeshStandardMaterial({ color: 0xdce2e8, metalness: 0.72, roughness: 0.28 });
    const leftSaw = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.22, 14), sawMat);
    leftSaw.position.set(-4.25, 5.4, -3.25);
    extraGroup.add(leftSaw);
    spinParts.push(leftSaw);
    leftArmExtras.push(leftSaw);

    // ===== 4. RIGHT ARM (part: 'right_arm', x = +3.4 .. +5.2) =====
    voxels.push({ lx: 3.55, ly: 7.9, lz: 0, sx: 1.75, sy: 1.65, sz: 1.85, colorHex: yellow, isArmor: true, intact: true, part: 'right_arm' });
    voxels.push({ lx: 4.1, ly: 6.45, lz: -0.4, sx: 1.35, sy: 1.6, sz: 1.45, colorHex: steel, isArmor: true, intact: true, part: 'right_arm' });
    voxels.push({ lx: 4.25, ly: 5.5, lz: -1.45, sx: 1.65, sy: 1.55, sz: 2.3, colorHex: dark, isArmor: true, intact: true, part: 'right_arm' });

    const cannonMat = new THREE.MeshStandardMaterial({ map: this.textures.hazardMetal, roughness: 0.55 });
    const rightPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.35, 2.4), cannonMat);
    rightPod.position.set(4.25, 5.5, -2.95);
    extraGroup.add(rightPod);
    rightArmExtras.push(rightPod);

    return {
      left_arm: {
        name: 'left_arm',
        label: '左腕',
        hp: 140,
        maxHp: 140,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE.Vector3(-4.15, 6.2, -1.2),
        hitRadius: 2.5,
        extraMeshes: leftArmExtras,
      },
      right_arm: {
        name: 'right_arm',
        label: '右腕',
        hp: 140,
        maxHp: 140,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE.Vector3(4.15, 6.2, -1.2),
        hitRadius: 2.5,
        extraMeshes: rightArmExtras,
      },
      legs: {
        name: 'legs',
        label: '脚部',
        hp: 160,
        maxHp: 160,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE.Vector3(0, 2.25, 0),
        hitRadius: 3.3,
        extraMeshes: legExtras,
      },
      core: {
        name: 'core',
        label: '胴コア',
        hp: 360,
        maxHp: 360,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE.Vector3(0, 7.1, 0),
        hitRadius: 3.1,
        extraMeshes: coreExtras,
      },
    };
  }

  public getBossPartWorldCenter(boss: EnemyEntity, partName: BossPartName, out: THREE.Vector3): THREE.Vector3 {
    const part = boss.bossParts?.[partName];
    if (!part) return out.copy(boss.pos);
    const cos = Math.cos(boss.yaw);
    const sin = Math.sin(boss.yaw);
    const lc = part.localCenter;
    const dropY = boss.bossParts?.legs.destroyed ? -1.8 : 0;
    out.set(
      boss.pos.x + lc.x * cos - lc.z * sin,
      boss.pos.y + Math.max(0.8, lc.y + dropY),
      boss.pos.z + lc.x * sin + lc.z * cos,
    );
    return out;
  }

  /**
   * Determines which specific intact part of the bipedal boss was struck by a projectile at `point`.
   */
  public findHitBossPart(boss: EnemyEntity, point: THREE.Vector3, extraRadius: number): BossPartName | null {
    if (!boss.alive || !boss.bossParts) return null;
    const order: BossPartName[] = ['left_arm', 'right_arm', 'legs', 'core'];
    let bestPart: BossPartName | null = null;
    let bestScore = Infinity;

    for (const partName of order) {
      const part = boss.bossParts[partName];
      if (part.destroyed) continue;
      this.getBossPartWorldCenter(boss, partName, this.tmpVec);
      const d = point.distanceTo(this.tmpVec);
      const threshold = part.hitRadius + extraRadius;
      if (d <= threshold) {
        const normalized = d / threshold;
        if (normalized < bestScore) {
          bestScore = normalized;
          bestPart = partName;
        }
      }
    }
    return bestPart;
  }

  public getBossPartsSnapshot(boss: EnemyEntity): Record<BossPartName, BossPartSnapshot> | null {
    if (!boss.bossParts) return null;
    const p = boss.bossParts;
    return {
      left_arm: { hp: Math.max(0, Math.ceil(p.left_arm.hp)), maxHp: p.left_arm.maxHp, destroyed: p.left_arm.destroyed },
      right_arm: { hp: Math.max(0, Math.ceil(p.right_arm.hp)), maxHp: p.right_arm.maxHp, destroyed: p.right_arm.destroyed },
      legs: { hp: Math.max(0, Math.ceil(p.legs.hp)), maxHp: p.legs.maxHp, destroyed: p.legs.destroyed },
      core: { hp: Math.max(0, Math.ceil(p.core.hp)), maxHp: p.core.maxHp, destroyed: p.core.destroyed },
    };
  }

  /**
   * Damages an enemy (or a specific part of the bipedal boss).
   * Peels voxels nearest to impactPoint and triggers dramatic bursts on part or enemy destruction.
   */
  public damageEnemy(
    enemy: EnemyEntity,
    damage: number,
    impactPoint: THREE.Vector3,
    destruction: VoxelDestructionSystem,
    targetPart?: BossPartName,
  ): DamageEnemyResult {
    if (!enemy.alive) return { killed: false };

    const wCos = Math.cos(enemy.yaw);
    const wSin = Math.sin(enemy.yaw);

    // ===== BIPEDAL BOSS PART-BASED DAMAGE =====
    if (enemy.kind === 'boss_corp' && enemy.bossParts) {
      const hitPartName: BossPartName =
        targetPart && !enemy.bossParts[targetPart].destroyed
          ? targetPart
          : this.findHitBossPart(enemy, impactPoint, 2.8) ?? 'core';
      const part = enemy.bossParts[hitPartName];
      if (part.destroyed) return { killed: false };

      part.hp -= damage;
      part.hitFlash = 0.16;
      enemy.hitFlash = 0.08;
      if (hitPartName === 'core') {
        enemy.hp = Math.max(0, part.hp);
      }

      // Peel 1-3 armor voxels on the struck part
      const dropY = enemy.bossParts.legs.destroyed ? -1.8 : 0;
      const partVoxels = enemy.voxels.filter((v) => v.intact && v.part === hitPartName && v.isArmor);
      const peelCount = Math.max(1, Math.min(3, Math.ceil(damage / 28)));
      for (let i = 0; i < Math.min(peelCount, partVoxels.length); i++) {
        const blk = partVoxels[i];
        blk.intact = false;
        const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
        const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
        const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
        destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(0.95, (blk.sx + blk.sy) * 0.36), impactPoint, 1.25);
      }

      if (part.hp <= 0) {
        part.hp = 0;
        part.destroyed = true;

        // Remove part extra meshes (saws, rocket pod, etc.)
        for (const m of part.extraMeshes) {
          enemy.extraGroup.remove(m);
        }

        // Scatter ALL remaining voxels belonging to this destroyed part!
        const partCenter = this.getBossPartWorldCenter(enemy, hitPartName, new THREE.Vector3());
        for (const blk of enemy.voxels) {
          if (!blk.intact || blk.part !== hitPartName) continue;
          blk.intact = false;
          const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
          const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
          const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
          destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.1, (blk.sx + blk.sy) * 0.42), partCenter, 1.45);
        }

        destruction.spawnBurst(partCenter, [0xffae00, 0xff4400, 0xffe44d, 0x333333], 24, [0.4, 0.9], 1.35);
        destruction.spawnShockwave(partCenter.x, Math.max(0.35, partCenter.y * 0.35), partCenter.z, 9.5, 0xff7700);

        if (hitPartName === 'legs') {
          // Cripple walking speed severely!
          enemy.speed = enemy.baseSpeed * 0.3;
        }

        // Destroying Torso Core destroys the entire boss!
        if (hitPartName === 'core') {
          enemy.hp = 0;
          enemy.alive = false;
          this.cleanupEnemyVisuals(enemy);
          for (const blk of enemy.voxels) {
            if (!blk.intact) continue;
            blk.intact = false;
            const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
            const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
            const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
            destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.15, (blk.sx + blk.sy) * 0.44), enemy.pos, 1.6);
          }
          destruction.spawnBurst(
            enemy.pos.clone().add(new THREE.Vector3(0, 5.5, 0)),
            [0xffae00, 0xff2e00, 0xffe44d, 0x222222],
            56,
            [0.5, 1.05],
            1.65,
          );
          destruction.spawnShockwave(enemy.pos.x, 0.3, enemy.pos.z, 19, 0xff5500);
          return { killed: true, destroyedPart: 'core' };
        }

        return { killed: false, destroyedPart: hitPartName };
      }

      return { killed: false };
    }

    // ===== STANDARD ENEMY DAMAGE =====
    enemy.hp -= damage;
    enemy.hitFlash = 0.14;

    const dx = impactPoint.x - enemy.pos.x;
    const dy = impactPoint.y - enemy.pos.y;
    const dz = impactPoint.z - enemy.pos.z;
    const cos = Math.cos(-enemy.yaw);
    const sin = Math.sin(-enemy.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;

    const peelCount = Math.max(1, Math.min(5, Math.ceil(damage / 16)));
    const candidates = enemy.voxels
      .filter((v) => v.intact && v.isArmor)
      .map((v) => ({
        v,
        dist: Math.hypot(v.lx - localX, v.ly - dy, v.lz - localZ),
      }))
      .sort((a, b) => a.dist - b.dist);

    for (let i = 0; i < Math.min(peelCount, candidates.length); i++) {
      const blk = candidates[i].v;
      blk.intact = false;
      const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
      const wy = enemy.pos.y + blk.ly;
      const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
      destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(0.85, (blk.sx + blk.sy) * 0.38), impactPoint, 1.15);
    }

    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.cleanupEnemyVisuals(enemy);
      for (const blk of enemy.voxels) {
        if (!blk.intact) continue;
        blk.intact = false;
        const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
        const wy = enemy.pos.y + blk.ly;
        const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
        destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.05, (blk.sx + blk.sy) * 0.42), enemy.pos, 1.25);
      }
      destruction.spawnBurst(
        enemy.pos.clone().add(new THREE.Vector3(0, enemy.isFlying ? 0 : 1.5, 0)),
        enemy.kind === 'ufo' ? [0x3bf5ff, 0xff42a1, 0xcfd9e6, 0xffe44d] : [0xffae00, 0xff4d00, 0xffe44d, 0x333333],
        18,
        [0.3, 0.68],
        1.15,
      );
      destruction.spawnShockwave(enemy.pos.x, Math.max(0.25, enemy.pos.y), enemy.pos.z, 6.8, enemy.kind === 'ufo' ? 0x3bf5ff : 0xffcc33);
      return { killed: true };
    }

    return { killed: false };
  }

  private orientBeamMesh(mesh: THREE.Mesh, start: THREE.Vector3, end: THREE.Vector3, radius: number): void {
    const dir = this.tmpVec2.subVectors(end, start);
    const len = dir.length();
    if (len < 0.05) {
      mesh.visible = false;
      return;
    }
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    dir.normalize();
    this.tmpQuat.setFromUnitVectors(this.upVec, dir);
    mesh.quaternion.copy(this.tmpQuat);
    mesh.scale.set(radius, len, radius);
    mesh.visible = true;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    world: ForestWorld,
    destruction: VoxelDestructionSystem,
    onEnemyShoot: (origin: THREE.Vector3, dir: THREE.Vector3, damage: number, speed: number) => void,
    onMeleePlayer: (damage: number) => void,
    onTreeFelledByEnemy: () => void,
    onUfoTelegraph?: () => void,
    onUfoLaserFire?: () => void,
  ): void {
    let instanceCursor = 0;

    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.aiTimer += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.bossParts) {
        for (const key of ['left_arm', 'right_arm', 'legs', 'core'] as BossPartName[]) {
          if (e.bossParts[key].hitFlash > 0) {
            e.bossParts[key].hitFlash = Math.max(0, e.bossParts[key].hitFlash - dt);
          }
        }
      }

      // Animate spinning parts (saws, rotors, UFO rim lights)
      for (const part of e.spinParts) {
        if (e.kind === 'armored_car') continue;
        part.rotation.y += dt * (e.kind === 'helicopter' ? 28 : e.kind === 'ufo' ? 5.5 : 14);
      }

      const toPlayerX = playerPos.x - e.pos.x;
      const toPlayerZ = playerPos.z - e.pos.z;
      const distPlayer = Math.hypot(toPlayerX, toPlayerZ) || 1;

      if (e.kind === 'helicopter') {
        // Hover & circle overhead, firing downward rockets/bolts
        const desiredDist = 26;
        const radial = distPlayer > desiredDist ? 1 : -0.45;
        const nx = toPlayerX / distPlayer;
        const nz = toPlayerZ / distPlayer;
        const strafeSign = e.id % 2 === 0 ? 1 : -1;
        e.pos.x += (nx * radial - nz * 0.78 * strafeSign) * e.speed * dt;
        e.pos.z += (nz * radial + nx * 0.78 * strafeSign) * e.speed * dt;
        e.pos.y = 9.8 + Math.sin(e.aiTimer * 2.8 + e.id) * 1.3;
        e.yaw = Math.atan2(-toPlayerX, -toPlayerZ);

        // Clamp inside expanded arena
        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - 6) {
          const s = (ARENA_RADIUS - 6) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }

        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && distPlayer < 72) {
          e.fireCooldown = 2.1 + Math.random() * 1.0;
          const dir = new THREE.Vector3(playerPos.x - e.pos.x, 1.1 - e.pos.y, playerPos.z - e.pos.z).normalize();
          onEnemyShoot(e.pos.clone(), dir, 9, 27);
        }
      } else if (e.kind === 'ufo') {
        // Saucer UFO: glides smoothly at altitude 12-16m and fires telegraph-line laser attacks!
        const desiredDist = 30;
        const radial = distPlayer > desiredDist ? 0.9 : distPlayer < 16 ? -0.6 : 0.1;
        const nx = toPlayerX / distPlayer;
        const nz = toPlayerZ / distPlayer;
        const strafeSign = e.id % 2 === 0 ? 1 : -1;
        const moveScale = e.laserState === 'firing' ? 0.2 : e.laserState === 'telegraph' ? 0.45 : 1.0;
        e.pos.x += (nx * radial - nz * 0.82 * strafeSign) * e.speed * moveScale * dt;
        e.pos.z += (nz * radial + nx * 0.82 * strafeSign) * e.speed * moveScale * dt;
        e.pos.y = 13.0 + Math.sin(e.aiTimer * 2.1 + e.id) * 1.6;
        e.yaw += dt * 1.4;

        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - 8) {
          const s = (ARENA_RADIUS - 8) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }

        // UFO Telegraph + Laser state machine
        e.laserTimer = (e.laserTimer ?? 2.5) - dt;
        const origin = this.tmpVec.set(e.pos.x, e.pos.y - 0.75, e.pos.z);

        if (e.laserState === 'cooldown') {
          if (e.telegraphMesh) e.telegraphMesh.visible = false;
          if (e.telegraphRing) e.telegraphRing.visible = false;
          if (e.laserBeamMesh) e.laserBeamMesh.visible = false;

          if (e.laserTimer <= 0 && distPlayer < 78) {
            e.laserState = 'telegraph';
            e.laserTimer = 1.25;
            e.laserTarget!.set(playerPos.x, 0.2, playerPos.z);
            e.laserDidHitPlayer = false;
            onUfoTelegraph?.();
          }
        } else if (e.laserState === 'telegraph') {
          // Track player during first 0.55s, then lock target for last 0.7s so player can dodge!
          if (e.laserTimer > 0.7) {
            e.laserTarget!.lerp(new THREE.Vector3(playerPos.x, 0.2, playerPos.z), Math.min(1, 5.5 * dt));
          }
          const pulse = 0.09 + Math.abs(Math.sin(e.aiTimer * 24)) * 0.08;
          if (e.telegraphMesh) {
            this.orientBeamMesh(e.telegraphMesh, origin, e.laserTarget!, pulse);
          }
          if (e.telegraphRing) {
            e.telegraphRing.position.set(e.laserTarget!.x, 0.16, e.laserTarget!.z);
            const ringScale = 1.4 + Math.sin(e.aiTimer * 22) * 0.35;
            e.telegraphRing.scale.set(ringScale, 1, ringScale);
            e.telegraphRing.visible = true;
          }
          if (e.laserBeamMesh) e.laserBeamMesh.visible = false;

          if (e.laserTimer <= 0) {
            e.laserState = 'firing';
            e.laserTimer = 0.55;
            onUfoLaserFire?.();
            // Damage trees at impact point & spawn sparks
            const res = world.damagePropsAt(e.laserTarget!, 2.8, destruction);
            if (res.destroyedTree) onTreeFelledByEnemy();
            destruction.spawnBurst(e.laserTarget!, [0x3bf5ff, 0xff42a1, 0xffffff], 10, [0.25, 0.5], 0.9);
            destruction.spawnShockwave(e.laserTarget!.x, 0.25, e.laserTarget!.z, 4.2, 0x3bf5ff);
          }
        } else if (e.laserState === 'firing') {
          if (e.telegraphMesh) e.telegraphMesh.visible = false;
          if (e.telegraphRing) e.telegraphRing.visible = false;
          if (e.laserBeamMesh) {
            const beamRadius = 0.55 + Math.sin(e.aiTimer * 40) * 0.12;
            this.orientBeamMesh(e.laserBeamMesh, origin, e.laserTarget!, beamRadius);
          }
          // Hit player if within laser impact zone
          if (!e.laserDidHitPlayer) {
            const dHit = Math.hypot(playerPos.x - e.laserTarget!.x, playerPos.z - e.laserTarget!.z);
            if (dHit < 3.2) {
              e.laserDidHitPlayer = true;
              onMeleePlayer(15);
            }
          }
          if (e.laserTimer <= 0) {
            e.laserState = 'cooldown';
            e.laserTimer = 2.8 + Math.random() * 1.4;
            if (e.laserBeamMesh) e.laserBeamMesh.visible = false;
          }
        }
      } else {
        // Ground enemies: Logging Tank, Armored Car, Giant Bipedal Boss
        const nearestTree = world.findNearestTree(e.pos.x, e.pos.z);
        const preferTree =
          nearestTree !== null &&
          (e.kind === 'armored_car'
            ? distPlayer > 24 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 24
            : e.kind === 'logging_tank'
              ? distPlayer > 22 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 30
              : distPlayer > 32 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 22);

        let goalX = playerPos.x;
        let goalZ = playerPos.z;
        if (preferTree && nearestTree) {
          goalX = nearestTree.x;
          goalZ = nearestTree.z;
        }

        const gx = goalX - e.pos.x;
        const gz = goalZ - e.pos.z;
        const gDist = Math.hypot(gx, gz) || 1;
        const desiredYaw = Math.atan2(-gx, -gz);
        let diff = desiredYaw - e.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = e.kind === 'boss_corp' ? (e.bossParts?.legs.destroyed ? 0.9 : 1.8) : 2.8;
        e.yaw += THREE.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);

        const stopDist = preferTree ? e.radius + 1.8 : e.kind === 'boss_corp' ? 18 : e.kind === 'armored_car' ? 14 : 16;
        if (gDist > stopDist) {
          const fwdX = -Math.sin(e.yaw);
          const fwdZ = -Math.cos(e.yaw);
          e.pos.x += fwdX * e.speed * dt;
          e.pos.z += fwdZ * e.speed * dt;
          if (e.kind === 'boss_corp' && !e.bossParts?.legs.destroyed) {
            e.walkPhase += dt * 4.2;
          }
        }

        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - e.radius) {
          const s = (ARENA_RADIUS - e.radius) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }

        // Chop nearby trees automatically
        e.chopCooldown -= dt;
        if (e.chopCooldown <= 0 && nearestTree) {
          const td = Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z);
          if (td < e.radius + nearestTree.radius + 2.4) {
            e.chopCooldown = e.kind === 'boss_corp' ? 0.45 : 0.75;
            this.tmpVec.set(nearestTree.x, 1.5, nearestTree.z);
            const res = world.damagePropsAt(this.tmpVec, e.kind === 'boss_corp' ? 3.8 : 2.2, destruction);
            if (res.destroyedTree) {
              onTreeFelledByEnemy();
            }
          }
        }

        // Attacks!
        e.fireCooldown -= dt;
        e.secondaryCooldown -= dt;

        if (e.kind === 'logging_tank') {
          if (distPlayer < 56 && e.fireCooldown <= 0) {
            e.fireCooldown = 2.6 + Math.random() * 0.9;
            const origin = new THREE.Vector3(e.pos.x, 2.0, e.pos.z);
            const dir = new THREE.Vector3(playerPos.x - e.pos.x, 1.1 - 2.0, playerPos.z - e.pos.z).normalize();
            onEnemyShoot(origin, dir, 10, 26);
          }
        } else if (e.kind === 'armored_car') {
          if (distPlayer < 54 && e.fireCooldown <= 0) {
            e.fireCooldown = 1.65 + Math.random() * 0.7;
            const origin = new THREE.Vector3(e.pos.x, 2.0, e.pos.z);
            const dir = new THREE.Vector3(playerPos.x - e.pos.x, 1.1 - 2.0, playerPos.z - e.pos.z).normalize();
            onEnemyShoot(origin, dir, 7, 30);
          }
        } else if (e.kind === 'boss_corp' && e.bossParts) {
          const leftOk = !e.bossParts.left_arm.destroyed;
          const rightOk = !e.bossParts.right_arm.destroyed;

          // Melee stomp/saw swipe
          if (distPlayer < e.radius + 3.6 && e.chopCooldown <= 0) {
            e.chopCooldown = 1.0;
            onMeleePlayer(leftOk ? 16 : 9);
          }

          // Right Arm Weapon: 3-way heavy spread barrage (disabled if right_arm destroyed!)
          if (rightOk && distPlayer < 82 && e.fireCooldown <= 0) {
            e.fireCooldown = 2.15;
            const rightOrigin = this.getBossPartWorldCenter(e, 'right_arm', new THREE.Vector3());
            const baseYaw = Math.atan2(-(playerPos.x - rightOrigin.x), -(playerPos.z - rightOrigin.z));
            for (const spread of [-0.2, 0, 0.2]) {
              const yaw = baseYaw + spread;
              const dir = new THREE.Vector3(-Math.sin(yaw), -0.11, -Math.cos(yaw)).normalize();
              onEnemyShoot(rightOrigin.clone(), dir, 11, 30);
            }
          }

          // Left Arm Weapon: Heavy aimed saw-cannon shot (disabled if left_arm destroyed!)
          if (leftOk && distPlayer < 76 && e.secondaryCooldown <= 0) {
            e.secondaryCooldown = 1.55;
            const leftOrigin = this.getBossPartWorldCenter(e, 'left_arm', new THREE.Vector3());
            const dir = new THREE.Vector3(
              playerPos.x - leftOrigin.x,
              1.1 - leftOrigin.y,
              playerPos.z - leftOrigin.z,
            ).normalize();
            onEnemyShoot(leftOrigin, dir, 10, 32);
          }

          // Fallback slow core pulse when both arms are destroyed so boss still fights back weakly
          if (!leftOk && !rightOk && distPlayer < 72 && e.fireCooldown <= 0) {
            e.fireCooldown = 3.1;
            const coreOrigin = this.getBossPartWorldCenter(e, 'core', new THREE.Vector3());
            const dir = new THREE.Vector3(
              playerPos.x - coreOrigin.x,
              1.1 - coreOrigin.y,
              playerPos.z - coreOrigin.z,
            ).normalize();
            onEnemyShoot(coreOrigin, dir, 8, 25);
          }
        }
      }

      // Sync extraGroup transform (drop bipedal boss slightly when legs are destroyed!)
      const bossDropY = e.kind === 'boss_corp' && e.bossParts?.legs.destroyed ? -1.8 : 0;
      e.extraGroup.position.set(e.pos.x, e.pos.y + bossDropY, e.pos.z);
      e.extraGroup.rotation.y = e.yaw;

      // Write intact voxels into shared InstancedMesh
      const cos = Math.cos(e.yaw);
      const sin = Math.sin(e.yaw);
      for (const blk of e.voxels) {
        if (!blk.intact || instanceCursor >= MAX_ENEMY_VOXELS) continue;
        let lx = blk.lx;
        let ly = blk.ly;
        let lz = blk.lz;

        if (e.kind === 'boss_corp') {
          ly = Math.max(0.45, ly + bossDropY);
          // Bipedal walking stride animation for legs!
          if (blk.part === 'legs' && blk.legSide) {
            const stride = Math.sin(e.walkPhase) * blk.legSide;
            lz += stride * 0.85;
            ly += Math.max(0, stride) * 0.45;
          }
        }

        const wx = e.pos.x + lx * cos - lz * sin;
        const wy = e.pos.y + ly;
        const wz = e.pos.z + lx * sin + lz * cos;
        this.dummy.position.set(wx, wy, wz);
        this.dummy.rotation.set(0, e.yaw, 0);
        this.dummy.scale.set(blk.sx, blk.sy, blk.sz);
        this.dummy.updateMatrix();
        this.voxelMesh.setMatrixAt(instanceCursor, this.dummy.matrix);

        const partFlash = e.bossParts && blk.part ? e.bossParts[blk.part].hitFlash > 0 : false;
        const flash = partFlash || e.hitFlash > 0;
        this.voxelMesh.setColorAt(instanceCursor, this.tmpColor.setHex(flash ? 0xffffff : blk.colorHex));
        instanceCursor++;
      }
    }

    for (let i = instanceCursor; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;
  }

  public getAliveCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }

  public getBoss(): EnemyEntity | null {
    for (const e of this.enemies) {
      if (e.alive && e.kind === 'boss_corp') return e;
    }
    return null;
  }
}
