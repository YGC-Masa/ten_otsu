import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  OCEAN_GRID_STEP,
  createOceanSurface,
  createSummerSkyDome,
  type OceanUniforms,
  type SkyUniforms,
} from './waterShader';

export type ModelKey =
  | 'player_ship'
  | 'enemy_ship'
  | 'boss_flagship'
  | 'boss_kraken'
  | 'treasure_chest';

export interface LoadedModels {
  player_ship: THREE.Object3D;
  enemy_ship: THREE.Object3D;
  boss_flagship: THREE.Object3D;
  boss_kraken: THREE.Object3D;
  treasure_chest: THREE.Object3D;
}

/**
 * Creates a flat ±45° broadside firing arc sector on the ocean surface.
 * side = -1 (port / -X), side = +1 (starboard / +X).
 */
export function createBroadsideArcMesh(
  side: -1 | 1,
  innerRadius: number,
  outerRadius: number,
): { group: THREE.Group; fillMat: THREE.MeshBasicMaterial; rimMat: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();

  // Plane lies in XY before rotateX(-PI/2):
  // In XY, angle 0 is +X, +PI/2 is +Y -> after rotateX(-PI/2), +Y becomes -Z (bow), +X stays +X (starboard), -X stays -X (port).
  const centerAngle = side === 1 ? 0 : Math.PI;
  const halfAngle = Math.PI / 4; // ±45°
  const startAngle = centerAngle - halfAngle;
  const sweep = halfAngle * 2;

  const fillGeo = new THREE.RingGeometry(innerRadius, outerRadius, 28, 1, startAngle, sweep);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x9cf0ff,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.16;

  const rimGeo = new THREE.RingGeometry(outerRadius - 0.65, outerRadius, 28, 1, startAngle, sweep);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new THREE.MeshBasicMaterial({
    color: 0xd0f9ff,
    transparent: true,
    opacity: 0.58,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const rimMesh = new THREE.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.18;

  // Radial side boundary lines for clear ±45° visual readability
  const linePts: THREE.Vector3[] = [];
  for (const ang of [startAngle, startAngle + sweep]) {
    const cx = Math.cos(ang);
    const cz = -Math.sin(ang);
    linePts.push(new THREE.Vector3(cx * innerRadius, 0.2, cz * innerRadius));
    linePts.push(new THREE.Vector3(cx * outerRadius, 0.2, cz * outerRadius));
  }
  const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
  const lineMat = new THREE.LineBasicMaterial({
    color: 0xc8f8ff,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  const borderLines = new THREE.LineSegments(lineGeo, lineMat);

  group.add(fillMesh, rimMesh, borderLines);
  return { group, fillMat, rimMat };
}

/**
 * Red water-surface firing telegraph for enemy broadside attacks.
 * Oriented along +Z in local space from 0 to `length`, with a glowing impact ring at the end.
 */
export function createEnemyTelegraphMesh(
  length: number,
  halfWidth: number,
): { group: THREE.Group; fillMesh: THREE.Mesh; ringMesh: THREE.Mesh } {
  const group = new THREE.Group();

  // Outer corridor outline
  const shape = new THREE.Shape();
  shape.moveTo(-halfWidth * 0.45, 0);
  shape.lineTo(halfWidth * 0.45, 0);
  shape.lineTo(halfWidth, length);
  shape.lineTo(-halfWidth, length);
  shape.closePath();

  const laneGeo = new THREE.ShapeGeometry(shape);
  laneGeo.rotateX(Math.PI / 2); // +Y in shape becomes +Z in world
  const laneMat = new THREE.MeshBasicMaterial({
    color: 0xff2b2b,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const laneMesh = new THREE.Mesh(laneGeo, laneMat);
  laneMesh.position.y = 0.16;

  // Advancing charge fill
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xff4545,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fillMesh = new THREE.Mesh(laneGeo, fillMat);
  fillMesh.position.y = 0.18;
  fillMesh.scale.set(1, 1, 0.05);

  // Impact zone ring at the aimed point
  const ringGeo = new THREE.RingGeometry(halfWidth * 0.72, halfWidth * 0.95, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xff3b3b,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.set(0, 0.2, length);

  group.add(laneMesh, fillMesh, ringMesh);
  return { group, fillMesh, ringMesh };
}

export function createLockRingMesh(colorHex: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(2.3, 2.9, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.22;
  mesh.visible = false;
  return mesh;
}

export interface KrakenTentacleArm {
  side: -1 | 1;
  index: number;
  baseYaw: number;
  basePivot: THREE.Group;
  midPivot: THREE.Group;
  tipPivot: THREE.Group;
  phase: number;
}

/**
 * Builds 6 articulated purple tentacles (3 left, 3 right) spreading wide from the Kraken's body
 * so the boss silhouette has unmistakable animated tentacles above the water alongside its yellow-eyed face.
 */
export function createKrakenTentaclesRig(): {
  group: THREE.Group;
  arms: KrakenTentacleArm[];
} {
  const group = new THREE.Group();
  const arms: KrakenTentacleArm[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.46, 0.12, 0.34),
    roughness: 0.58,
    metalness: 0.08,
    flatShading: true,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.28, 0.07, 0.24),
    roughness: 0.65,
    metalness: 0.05,
    flatShading: true,
  });
  const suckerMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.88, 0.45, 0.62),
    roughness: 0.55,
    metalness: 0.0,
    flatShading: true,
  });

  const seg1Geo = new THREE.CylinderGeometry(0.62, 0.95, 3.6, 7);
  seg1Geo.translate(0, 1.8, 0);
  const seg2Geo = new THREE.CylinderGeometry(0.42, 0.62, 3.3, 7);
  seg2Geo.translate(0, 1.65, 0);
  const seg3Geo = new THREE.ConeGeometry(0.42, 3.0, 6);
  seg3Geo.translate(0, 1.5, 0);
  const suckerGeo = new THREE.SphereGeometry(0.22, 6, 5);

  // 3 tentacles on port (-X) and 3 on starboard (+X), fanning out clearly to left & right of the -Z face
  const layout: Array<{ side: -1 | 1; index: number; angleFromSide: number; offsetZ: number; scale: number }> = [
    { side: -1, index: 0, angleFromSide: -0.32, offsetZ: -0.6, scale: 0.92 },
    { side: -1, index: 1, angleFromSide: 0.08, offsetZ: 0.7, scale: 1.02 },
    { side: -1, index: 2, angleFromSide: 0.46, offsetZ: 2.0, scale: 0.88 },
    { side: 1, index: 0, angleFromSide: -0.32, offsetZ: -0.6, scale: 0.92 },
    { side: 1, index: 1, angleFromSide: 0.08, offsetZ: 0.7, scale: 1.02 },
    { side: 1, index: 2, angleFromSide: 0.46, offsetZ: 2.0, scale: 0.88 },
  ];

  for (const cfg of layout) {
    const basePivot = new THREE.Group();
    basePivot.position.set(cfg.side * 3.5, 0.35, cfg.offsetZ);
    const baseYaw = cfg.side === 1 ? -cfg.angleFromSide : Math.PI + cfg.angleFromSide;
    basePivot.rotation.y = baseYaw;
    basePivot.scale.setScalar(cfg.scale);

    // Lean outward along local +X by rotating around Z
    const seg1 = new THREE.Mesh(seg1Geo, bodyMat);
    basePivot.add(seg1);

    // Underside suckers on segment 1
    for (let s = 0; s < 3; s++) {
      const sk = new THREE.Mesh(suckerGeo, suckerMat);
      sk.position.set(0.58 - s * 0.08, 0.9 + s * 0.95, 0);
      basePivot.add(sk);
    }

    const midPivot = new THREE.Group();
    midPivot.position.set(0, 3.45, 0);
    const seg2 = new THREE.Mesh(seg2Geo, darkMat);
    midPivot.add(seg2);

    for (let s = 0; s < 2; s++) {
      const sk = new THREE.Mesh(suckerGeo, suckerMat);
      sk.position.set(0.42 - s * 0.06, 0.8 + s * 1.1, 0);
      sk.scale.setScalar(0.82);
      midPivot.add(sk);
    }
    basePivot.add(midPivot);

    const tipPivot = new THREE.Group();
    tipPivot.position.set(0, 3.15, 0);
    const seg3 = new THREE.Mesh(seg3Geo, bodyMat);
    tipPivot.add(seg3);
    midPivot.add(tipPivot);

    group.add(basePivot);
    arms.push({
      side: cfg.side,
      index: cfg.index,
      baseYaw,
      basePivot,
      midPivot,
      tipPivot,
      phase: cfg.index * 1.35 + (cfg.side > 0 ? 0.8 : 0),
    });
  }

  return { group, arms };
}

/**
 * Builds two large, protruding glowing yellow eyes with fierce black pupils and angled brow ridges
 * on the Kraken's player-facing (-Z) head surface so they are always clearly visible and never buried.
 */
export function createKrakenEyesRig(): THREE.Group {
  const group = new THREE.Group();

  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xffe438,
    emissive: 0xffb800,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x08040a,
    roughness: 0.12,
    metalness: 0.1,
  });
  const glintMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  const browMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.24, 0.05, 0.2),
    roughness: 0.58,
    metalness: 0.05,
    flatShading: true,
  });

  const scleraGeo = new THREE.SphereGeometry(0.76, 14, 12);
  const pupilGeo = new THREE.SphereGeometry(0.4, 12, 10);
  const glintGeo = new THREE.SphereGeometry(0.11, 8, 6);
  const browGeo = new THREE.BoxGeometry(1.5, 0.28, 0.58);

  for (const side of [-1, 1] as const) {
    const eyeGroup = new THREE.Group();
    // Positioned proud of the purple head surface and above front tentacle nubs so both eyes are 100% unobstructed
    eyeGroup.position.set(side * 1.18, 4.65, -2.72);
    eyeGroup.rotation.y = -side * 0.22;

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(0.92, 1.08, 0.72);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.62, 1.25, 0.44);
    pupil.position.set(0, 0, -0.5);
    eyeGroup.add(pupil);

    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(-side * 0.12, 0.22, -0.66);
    eyeGroup.add(glint);

    const brow = new THREE.Mesh(browGeo, browMat);
    brow.position.set(0, 0.72, -0.22);
    brow.rotation.z = side * 0.26;
    eyeGroup.add(brow);

    group.add(eyeGroup);
  }

  return group;
}


/**
 * Red water-surface circular warning telegraph for the Kraken's tentacle slam attack.
 */
export function createKrakenWarningCircleMesh(radius: number): {
  group: THREE.Group;
  fillMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  const outerRingGeo = new THREE.RingGeometry(radius - 0.55, radius, 36);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xff2842,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ringMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
  ringMesh.position.y = 0.22;

  const baseDiscGeo = new THREE.CircleGeometry(radius, 36);
  baseDiscGeo.rotateX(-Math.PI / 2);
  const baseDiscMat = new THREE.MeshBasicMaterial({
    color: 0xff1e38,
    transparent: true,
    opacity: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const baseDisc = new THREE.Mesh(baseDiscGeo, baseDiscMat);
  baseDisc.position.y = 0.17;

  const fillGeo = new THREE.CircleGeometry(radius, 36);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0xff3c52,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.2;
  fillMesh.scale.set(0.08, 1, 0.08);

  group.add(baseDisc, fillMesh, ringMesh);
  return { group, fillMesh, ringMesh };
}

/**
 * Low-poly sunlit cloud cluster for 360-degree sky motion & heading reference.
 */
export function createCloudCluster(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf7fcff,
    roughness: 0.95,
    metalness: 0.0,
    emissive: 0xd8f1ff,
    emissiveIntensity: 0.25,
    flatShading: true,
  });
  const puffGeo = new THREE.DodecahedronGeometry(1, 0);
  const offsets: Array<[number, number, number, number, number, number]> = [
    [0, 0, 0, 5.5, 2.5, 4.0],
    [-4.2, -0.4, 0.8, 3.8, 2.0, 3.2],
    [4.4, -0.3, -0.6, 4.1, 2.1, 3.3],
    [1.2, 1.1, 0.3, 3.4, 2.2, 2.9],
  ];
  for (const [x, y, z, sx, sy, sz] of offsets) {
    const m = new THREE.Mesh(puffGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    group.add(m);
  }
  return group;
}

export class WorldRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly sunLight: THREE.DirectionalLight;
  readonly skyDome: THREE.Mesh;
  readonly skyUniforms: SkyUniforms;
  readonly oceanMesh: THREE.Mesh;
  readonly oceanUniforms: OceanUniforms;
  readonly models: Partial<LoadedModels> = {};

  private canvas: HTMLCanvasElement;
  private resizeHandler: () => void;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8ee0ff');
    this.scene.fog = new THREE.Fog('#c2f0ff', 110, 260);

    this.camera = new THREE.PerspectiveCamera(56, 9 / 16, 0.5, 520);
    this.camera.position.set(0, 16.5, 27.0);
    this.camera.lookAt(0, 1.5, -6.0);

    // 3-point sunlit summer rig
    const hemi = new THREE.HemisphereLight('#daf6ff', '#0b5a75', 1.48);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight('#fff8e3', 2.45);
    this.sunLight.position.set(24, 38, -20);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 130;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight('#7ce0ff', 0.65);
    rimLight.position.set(-22, 16, 26);
    this.scene.add(rimLight);

    // 360-degree summer sky dome & infinite sparkling ocean
    const sky = createSummerSkyDome();
    this.skyDome = sky.mesh;
    this.skyUniforms = sky.uniforms;
    this.scene.add(this.skyDome);

    const ocean = createOceanSurface();
    this.oceanMesh = ocean.mesh;
    this.oceanUniforms = ocean.uniforms;
    this.scene.add(this.oceanMesh);

    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    this.resizeHandler = () => this.resize();
    window.addEventListener('resize', this.resizeHandler);
    this.resize();
  }

  /** Keeps the infinite ocean grid and sky dome centered around the player without vertex jitter. */
  syncEnvironmentToPlayer(px: number, pz: number, simTime: number): void {
    this.skyUniforms.uTime.value = simTime;
    this.skyDome.position.set(px, 0, pz);

    this.oceanUniforms.uTime.value = simTime;
    this.oceanUniforms.uPlayerPos.value.set(px, 0, pz);

    const snapX = Math.floor(px / OCEAN_GRID_STEP) * OCEAN_GRID_STEP;
    const snapZ = Math.floor(pz / OCEAN_GRID_STEP) * OCEAN_GRID_STEP;
    this.oceanMesh.position.set(snapX, -0.35, snapZ);

    this.sunLight.position.set(px + 24, 38, pz - 20);
    this.sunLight.target.position.set(px, 0, pz);
    this.sunLight.target.updateMatrixWorld();
  }

  resize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  async loadModels(): Promise<LoadedModels> {
    const loader = new GLTFLoader();
    const entries: Array<[ModelKey, string]> = [
      ['player_ship', 'assets/models/player_ship.glb'],
      ['enemy_ship', 'assets/models/enemy_ship.glb'],
      ['boss_flagship', 'assets/models/boss_flagship.glb'],
      ['boss_kraken', 'assets/models/boss_kraken.glb'],
      ['treasure_chest', 'assets/models/treasure_chest.glb'],
    ];

    await Promise.all(
      entries.map(async ([key, url]) => {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = key !== 'treasure_chest' && key !== 'boss_kraken';
            obj.receiveShadow = false;
          }
        });
        this.models[key] = root;
      }),
    );

    return this.models as LoadedModels;
  }

  cloneModel(key: ModelKey): THREE.Object3D {
    const src = this.models[key];
    if (!src) {
      throw new Error(`Model not loaded: ${key}`);
    }
    return src.clone(true);
  }

  async warmup(deferredObjects: THREE.Object3D[]): Promise<void> {
    const staging = new THREE.Group();
    for (const obj of deferredObjects) {
      if (!obj.parent) staging.add(obj);
    }
    if (staging.children.length > 0) this.scene.add(staging);

    const saved: Array<{ obj: THREE.Object3D; visible: boolean; frustumCulled: boolean }> = [];
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Light || obj instanceof THREE.Camera) return;
      if (!obj.visible || obj.frustumCulled) {
        saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });

    try {
      await this.renderer.compileAsync(this.scene, this.camera);
      this.renderer.render(this.scene, this.camera);
    } finally {
      for (const s of saved) {
        s.obj.visible = s.visible;
        s.obj.frustumCulled = s.frustumCulled;
      }
      if (staging.parent) {
        for (const c of [...staging.children]) staging.remove(c);
        this.scene.remove(staging);
      }
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.dispose();
  }
}
