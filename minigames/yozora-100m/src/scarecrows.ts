import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HIT_PART_BASE_POINTS, type HitPart, type PendulumConfig, type ScarecrowConfig } from './types';
import {
  createGlowSpriteTexture,
  createHenohenomohejiTexture,
  createPendulumBadgeTexture,
  createTenchoTorsoTexture,
  createWoodDeckTexture,
} from './textures';

/**
 * 24 cute straw scarecrows around the full 360° perimeter (10m to 100m).
 * Preserves all 12 original static targets (#1-#12, including front 10m static #1)
 * and adds 12 new static & pendulum (振り子) targets spanning 10, 20, 30, 45, 60, 80, and 100m.
 * #13 is a near-distance pendulum just to the right of front 10m (#1) for immediate testing.
 */
export const SCARECROW_CONFIGS: ScarecrowConfig[] = [
  // Original 12 static scarecrows (preserved)
  { id: 1, angleDeg: 0, distanceM: 10.0, scale: 1.0, elevationY: 0.0, mountType: 'flat' },
  { id: 2, angleDeg: 27, distanceM: 15.5, scale: 1.15, elevationY: 1.6, mountType: 'hill' },
  { id: 3, angleDeg: 58, distanceM: 23.0, scale: 0.88, elevationY: 3.4, mountType: 'tower' },
  { id: 4, angleDeg: 89, distanceM: 34.0, scale: 1.25, elevationY: 2.2, mountType: 'hill' },
  { id: 5, angleDeg: 118, distanceM: 18.5, scale: 0.72, elevationY: 4.4, mountType: 'tower' },
  { id: 6, angleDeg: 149, distanceM: 42.0, scale: 0.96, elevationY: 5.0, mountType: 'hill' },
  { id: 7, angleDeg: 178, distanceM: 27.0, scale: 0.65, elevationY: 2.8, mountType: 'tower' },
  { id: 8, angleDeg: 211, distanceM: 13.0, scale: 1.08, elevationY: 0.0, mountType: 'flat' },
  { id: 9, angleDeg: 242, distanceM: 37.5, scale: 0.82, elevationY: 5.8, mountType: 'tower' },
  { id: 10, angleDeg: 273, distanceM: 45.0, scale: 1.2, elevationY: 3.8, mountType: 'hill' },
  { id: 11, angleDeg: 304, distanceM: 29.5, scale: 0.75, elevationY: 3.2, mountType: 'tower' },
  { id: 12, angleDeg: 333, distanceM: 17.0, scale: 0.92, elevationY: 1.4, mountType: 'hill' },

  // New near-distance pendulum just to the right of front 10m (#1)
  {
    id: 13,
    angleDeg: 16,
    distanceM: 10.0,
    scale: 0.95,
    elevationY: 0.0,
    mountType: 'flat',
    pendulum: { armLength: 3.3, maxAngleRad: 0.3, periodSec: 3.0, phaseRad: 0.4 },
  },
  // 20m pendulum (staggered between #2 and #3)
  {
    id: 14,
    angleDeg: 43,
    distanceM: 20.0,
    scale: 1.05,
    elevationY: 2.0,
    mountType: 'tower',
    pendulum: { armLength: 4.0, maxAngleRad: 0.35, periodSec: 3.6, phaseRad: 1.3 },
  },
  // 60m static (high hill, staggered between #3 and #4)
  { id: 15, angleDeg: 73, distanceM: 60.0, scale: 1.18, elevationY: 4.5, mountType: 'hill' },
  // 30m pendulum (staggered between #4 and #5)
  {
    id: 16,
    angleDeg: 103,
    distanceM: 30.0,
    scale: 0.92,
    elevationY: 3.2,
    mountType: 'tower',
    pendulum: { armLength: 4.4, maxAngleRad: 0.37, periodSec: 4.1, phaseRad: 2.1 },
  },
  // 80m static (high hill, staggered between #5 and #6)
  { id: 17, angleDeg: 138, distanceM: 80.0, scale: 1.32, elevationY: 6.5, mountType: 'hill' },
  // 45m pendulum (staggered between #6 and #7)
  {
    id: 18,
    angleDeg: 164,
    distanceM: 45.0,
    scale: 1.08,
    elevationY: 4.2,
    mountType: 'tower',
    pendulum: { armLength: 4.8, maxAngleRad: 0.39, periodSec: 4.6, phaseRad: 0.8 },
  },
  // 100m static (tall hill silhouette, staggered between #7 and #8)
  { id: 19, angleDeg: 195, distanceM: 100.0, scale: 1.45, elevationY: 8.0, mountType: 'hill' },
  // 60m pendulum (staggered between #8 and #9)
  {
    id: 20,
    angleDeg: 224,
    distanceM: 60.0,
    scale: 1.22,
    elevationY: 5.2,
    mountType: 'tower',
    pendulum: { armLength: 5.2, maxAngleRad: 0.41, periodSec: 5.1, phaseRad: 2.8 },
  },
  // 20m static (staggered between #9 and #10)
  { id: 21, angleDeg: 257, distanceM: 20.0, scale: 0.85, elevationY: 1.8, mountType: 'hill' },
  // 80m pendulum (staggered between #10 and #11)
  {
    id: 22,
    angleDeg: 288,
    distanceM: 80.0,
    scale: 1.35,
    elevationY: 7.0,
    mountType: 'tower',
    pendulum: { armLength: 5.6, maxAngleRad: 0.42, periodSec: 5.6, phaseRad: 1.7 },
  },
  // 30m static (staggered between #11 and #12)
  { id: 23, angleDeg: 320, distanceM: 30.0, scale: 0.9, elevationY: 2.6, mountType: 'hill' },
  // 100m pendulum (tall gantry tower, staggered between #12 and #1)
  {
    id: 24,
    angleDeg: 346,
    distanceM: 100.0,
    scale: 1.5,
    elevationY: 8.5,
    mountType: 'tower',
    pendulum: { armLength: 6.0, maxAngleRad: 0.43, periodSec: 6.2, phaseRad: 0.2 },
  },
];

export function computeTargetMultipliers(cfg: ScarecrowConfig): {
  baseMultiplier: number;
  pendulumMultiplier: number;
  scoreMultiplier: number;
} {
  const baseMultiplier = Math.pow(cfg.distanceM / 10, 1.5) / cfg.scale;
  const pendulumMultiplier = cfg.pendulum ? 2 : 1;
  const scoreMultiplier = baseMultiplier * pendulumMultiplier;
  return { baseMultiplier, pendulumMultiplier, scoreMultiplier };
}

export interface ScarecrowInstance {
  config: ScarecrowConfig;
  root: THREE.Group;
  swingPivot: THREE.Group | null;
  position: THREE.Vector3;
  aimCenter: THREE.Vector3;
  hitMeshes: THREE.Mesh[];
  heartMesh: THREE.Mesh | null;
}

export interface HitResult {
  scarecrow: ScarecrowInstance;
  part: Exclude<HitPart, 'miss'>;
  point: THREE.Vector3;
  distanceM: number;
  scale: number;
  baseMultiplier: number;
  pendulumMultiplier: number;
  scoreMultiplier: number;
  isPendulum: boolean;
  elevationM: number;
  basePoints: number;
  points: number;
}

export interface AimTargetInfo {
  distanceM: number;
  elevationM: number;
  scale: number | null;
  scoreMultiplier: number | null;
  isPendulum: boolean;
}

export interface ScarecrowSystem {
  group: THREE.Group;
  instances: ScarecrowInstance[];
  allHitMeshes: THREE.Mesh[];
  supportMeshes: THREE.Mesh[];
  textures: THREE.Texture[];
  setPendulumTime(simTimeSec: number): void;
  testSegmentHit(from: THREE.Vector3, to: THREE.Vector3): HitResult | null;
  testSupportHit(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null;
  getAimedTargetInfo(raycaster: THREE.Raycaster): AimTargetInfo | null;
}

function meshNameToPart(name: string): Exclude<HitPart, 'miss'> | null {
  if (name === 'Heart') return 'heart';
  if (name === 'Apple' || name === 'AppleStem' || name === 'AppleLeaf') return 'apple';
  if (name === 'Head') return 'head';
  if (name === 'Torso' || name === 'Belt') return 'torso';
  return null;
}

function buildHillMount(
  elevationY: number,
  scale: number,
  hillMat: THREE.MeshStandardMaterial,
  rockMat: THREE.MeshStandardMaterial,
  seed: number,
  supportMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const topR = 1.45 * Math.max(0.85, scale) + 0.35;
  const botR = topR + elevationY * 1.45 + 1.1;
  const totalH = elevationY + 0.16;

  // Flat-top natural earthen mound whose top plateau sits at exact y = elevationY
  const geo = new THREE.CylinderGeometry(topR, botR, totalH, 24, 5, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const py = pos.getY(i);
    const px = pos.getX(i);
    const pz = pos.getZ(i);
    const r = Math.hypot(px, pz);
    // Keep top plateau completely flat so the scarecrow stands firmly with zero floating
    const isTop = py > totalH * 0.45;
    if (!isTop && r > 0.05) {
      const ang = Math.atan2(pz, px);
      const frac = THREE.MathUtils.clamp((py + totalH * 0.5) / totalH, 0, 1);
      const wobble =
        1 +
        (Math.sin(ang * 3 + seed) * 0.09 + Math.cos(ang * 5 + seed * 1.7) * 0.06) * (1 - frac * 0.65);
      // Smooth bell-like shoulder curve
      const shoulder = 1 + Math.sin(frac * Math.PI) * 0.08;
      pos.setX(i, px * wobble * shoulder);
      pos.setZ(i, pz * wobble * shoulder);
    }
  }
  geo.computeVertexNormals();
  geo.computeBoundsTree();

  const mound = new THREE.Mesh(geo, hillMat);
  mound.position.y = elevationY - totalH * 0.5;
  mound.receiveShadow = true;
  mound.castShadow = false;
  g.add(mound);
  supportMeshes.push(mound);

  // Decorative mossy boulders nestled into the hillside
  const rockGeo = new THREE.DodecahedronGeometry(0.42, 0);
  for (let rIdx = 0; rIdx < 3; rIdx++) {
    const a = seed * 1.3 + rIdx * 2.15;
    const dist = topR + 0.35 + (rIdx % 2) * 0.55;
    const rock = new THREE.Mesh(rockGeo, rockMat);
    rock.position.set(Math.cos(a) * dist, elevationY * 0.58 - rIdx * 0.12, Math.sin(a) * dist);
    rock.scale.set(1.1 + rIdx * 0.18, 0.72, 0.95);
    rock.rotation.set(rIdx * 0.4, a, rIdx * 0.25);
    g.add(rock);
  }

  return g;
}

function buildWoodenTowerMount(
  elevationY: number,
  scale: number,
  woodPostMat: THREE.MeshStandardMaterial,
  woodDeckMat: THREE.MeshStandardMaterial,
  supportMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const deckW = Math.max(2.0, 2.2 * scale);
  const deckD = Math.max(2.0, 2.2 * scale);
  const deckThick = 0.16;
  const halfX = deckW * 0.5 - 0.18;
  const halfZ = deckD * 0.5 - 0.18;

  // Top deck plank slab — top surface at EXACT y = elevationY
  const deckGeo = new THREE.BoxGeometry(deckW, deckThick, deckD);
  deckGeo.computeBoundsTree();
  const deckMesh = new THREE.Mesh(deckGeo, woodDeckMat);
  deckMesh.position.y = elevationY - deckThick * 0.5;
  deckMesh.receiveShadow = true;
  deckMesh.castShadow = false;
  g.add(deckMesh);
  supportMeshes.push(deckMesh);

  // 4 sturdy corner timber posts grounded at y = -0.1 up to deck underside
  const postH = elevationY + 0.1;
  const postGeo = new THREE.BoxGeometry(0.16, postH, 0.16);
  postGeo.computeBoundsTree();
  const corners: Array<[number, number]> = [
    [-halfX, -halfZ],
    [halfX, -halfZ],
    [-halfX, halfZ],
    [halfX, halfZ],
  ];
  for (const [cx, cz] of corners) {
    const post = new THREE.Mesh(postGeo, woodPostMat);
    post.position.set(cx, (elevationY - 0.1) * 0.5, cz);
    post.receiveShadow = true;
    g.add(post);
    supportMeshes.push(post);
  }

  // Horizontal perimeter beams under the deck
  const beamXGeo = new THREE.BoxGeometry(deckW - 0.12, 0.12, 0.12);
  const beamZGeo = new THREE.BoxGeometry(0.12, 0.12, deckD - 0.12);
  const tiers = elevationY >= 3.8 ? [elevationY - 0.24, elevationY * 0.52] : [elevationY - 0.24];
  for (const ty of tiers) {
    for (const sign of [-1, 1]) {
      const bx = new THREE.Mesh(beamXGeo, woodPostMat);
      bx.position.set(0, ty, sign * halfZ);
      g.add(bx);

      const bz = new THREE.Mesh(beamZGeo, woodPostMat);
      bz.position.set(sign * halfX, ty, 0);
      g.add(bz);
    }
  }

  // Diagonal X-bracing timbers on left & right sides (keeps front silhouette crisp & traditional)
  const braceLen = Math.hypot(deckD - 0.36, elevationY - 0.35);
  const braceAngle = Math.atan2(deckD - 0.36, elevationY - 0.35);
  const braceGeo = new THREE.BoxGeometry(0.08, braceLen, 0.08);
  for (const sideX of [-halfX, halfX]) {
    for (const dir of [-1, 1]) {
      const brace = new THREE.Mesh(braceGeo, woodPostMat);
      brace.position.set(sideX, (elevationY - 0.2) * 0.5, 0);
      brace.rotation.x = dir * braceAngle;
      g.add(brace);
    }
  }

  // Low traditional Japanese wooden railings on left, right, and back (+Z is toward player, so leave +Z OPEN!)
  const railH = 0.56;
  const railPostGeo = new THREE.BoxGeometry(0.09, railH, 0.09);
  for (const [cx, cz] of corners) {
    const rp = new THREE.Mesh(railPostGeo, woodPostMat);
    rp.position.set(cx, elevationY + railH * 0.5, cz);
    g.add(rp);
  }
  const topRailXGeo = new THREE.BoxGeometry(deckW - 0.12, 0.07, 0.08);
  const backRail = new THREE.Mesh(topRailXGeo, woodPostMat);
  backRail.position.set(0, elevationY + railH - 0.04, -halfZ);
  g.add(backRail);

  const topRailZGeo = new THREE.BoxGeometry(0.08, 0.07, deckD - 0.12);
  for (const sideX of [-halfX, halfX]) {
    const sideRail = new THREE.Mesh(topRailZGeo, woodPostMat);
    sideRail.position.set(sideX, elevationY + railH - 0.04, 0);
    g.add(sideRail);
  }

  return g;
}

/**
 * Builds a grounded Japanese wooden overhead pendulum gantry (吊り櫓 / 木枠).
 * Local origin is at (0, elevationY, 0); posts extend down to y = -elevationY - 0.1 (ground).
 * Open front (+Z faces player) with wide post clearance so the swinging scarecrow never clips.
 */
function buildPendulumGantry(
  elevationY: number,
  scale: number,
  pendulum: PendulumConfig,
  pivotLocalY: number,
  woodPostMat: THREE.MeshStandardMaterial,
  woodDeckMat: THREE.MeshStandardMaterial,
  goldAccentMat: THREE.MeshStandardMaterial,
  supportMeshes: THREE.Mesh[]
): THREE.Group {
  const g = new THREE.Group();
  const swingHalfWidth = pendulum.armLength * Math.sin(pendulum.maxAngleRad) + 0.88 * scale;
  const halfSpan = Math.max(1.55 * scale, swingHalfWidth);
  const postThick = Math.max(0.16, 0.15 * scale);
  const beamThick = Math.max(0.18, 0.17 * scale);
  const totalPostH = elevationY + pivotLocalY + 0.25;

  // Two main vertical gantry posts grounded at ground y = -elevationY - 0.1
  const postGeo = new THREE.BoxGeometry(postThick, totalPostH, postThick);
  postGeo.computeBoundsTree();
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(postGeo, woodPostMat);
    post.position.set(side * halfSpan, -elevationY - 0.1 + totalPostH * 0.5, 0);
    post.receiveShadow = true;
    g.add(post);
    supportMeshes.push(post);

    // Subtle front/back stability foot struts at the base of each post
    const footGeo = new THREE.BoxGeometry(postThick * 1.35, 0.22, postThick * 4.2);
    const foot = new THREE.Mesh(footGeo, woodPostMat);
    foot.position.set(side * halfSpan, -elevationY + 0.08, 0);
    g.add(foot);
  }

  // Overhead horizontal crossbeam at y = pivotLocalY (with traditional Japanese overhanging ends)
  const beamLen = halfSpan * 2 + 1.15 * scale;
  const beamGeo = new THREE.BoxGeometry(beamLen, beamThick, beamThick);
  beamGeo.computeBoundsTree();
  const topBeam = new THREE.Mesh(beamGeo, woodPostMat);
  topBeam.position.set(0, pivotLocalY, 0);
  g.add(topBeam);
  supportMeshes.push(topBeam);

  // Decorative secondary kasagi-style thin upper cap beam
  const capGeo = new THREE.BoxGeometry(beamLen + 0.35 * scale, beamThick * 0.45, beamThick * 1.28);
  const capBeam = new THREE.Mesh(capGeo, woodDeckMat);
  capBeam.position.set(0, pivotLocalY + beamThick * 0.7, 0);
  g.add(capBeam);

  // Corner knee braces under the overhead beam
  const kneeLen = 0.72 * scale;
  const kneeGeo = new THREE.BoxGeometry(0.1 * scale, kneeLen, 0.1 * scale);
  for (const side of [-1, 1]) {
    const knee = new THREE.Mesh(kneeGeo, woodPostMat);
    knee.position.set(side * (halfSpan - 0.28 * scale), pivotLocalY - 0.32 * scale, 0);
    knee.rotation.z = side * (Math.PI * 0.25);
    g.add(knee);
  }

  // Golden brass pivot collar at center of the overhead beam
  const pivotCollarGeo = new THREE.CylinderGeometry(beamThick * 0.68, beamThick * 0.68, beamThick * 1.4, 12);
  pivotCollarGeo.rotateZ(Math.PI / 2);
  const pivotCollar = new THREE.Mesh(pivotCollarGeo, goldAccentMat);
  pivotCollar.position.set(0, pivotLocalY, 0);
  g.add(pivotCollar);

  // If elevated, add a lower wooden deck & cross-bracing beneath y = 0 (world y = elevationY)
  if (elevationY > 0.05) {
    const deckW = halfSpan * 2 + 0.5;
    const deckD = Math.max(1.3, 1.45 * scale);
    const deckThick = 0.15;
    const deckGeo = new THREE.BoxGeometry(deckW, deckThick, deckD);
    deckGeo.computeBoundsTree();
    const deck = new THREE.Mesh(deckGeo, woodDeckMat);
    deck.position.set(0, -deckThick * 0.5, 0);
    deck.receiveShadow = true;
    g.add(deck);
    supportMeshes.push(deck);

    // Lower horizontal tie beams connecting the tall posts
    const tieGeo = new THREE.BoxGeometry(halfSpan * 2, 0.14, 0.14);
    const tieCount = elevationY >= 4.5 ? 2 : 1;
    for (let t = 1; t <= tieCount; t++) {
      const ty = -elevationY * (t / (tieCount + 1));
      const tie = new THREE.Mesh(tieGeo, woodPostMat);
      tie.position.set(0, ty, 0);
      g.add(tie);
    }
  }

  return g;
}

export async function createScarecrowSystem(
  loader: GLTFLoader,
  groundTex?: THREE.Texture
): Promise<ScarecrowSystem> {
  const group = new THREE.Group();
  group.name = 'Scarecrows';
  const textures: THREE.Texture[] = [];

  const gltf = await loader.loadAsync('assets/models/scarecrow.glb');
  const proto = gltf.scene;

  const headTex = createHenohenomohejiTexture();
  const torsoTex = createTenchoTorsoTexture();
  const uplightTex = createGlowSpriteTexture('rgba(255, 224, 152, 0.55)', 'rgba(255, 198, 108, 0.14)');
  const woodDeckTex = createWoodDeckTexture();
  const pendulumBadgeTex = createPendulumBadgeTexture();
  textures.push(headTex, torsoTex, uplightTex, woodDeckTex, pendulumBadgeTex);

  // Materials for hills, wooden watchtowers, and pendulum gantries
  const hillMat = new THREE.MeshStandardMaterial({
    map: groundTex ?? null,
    color: new THREE.Color('#667d8e'),
    roughness: 0.94,
    metalness: 0.02,
  });

  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#394659'),
    roughness: 0.88,
    metalness: 0.04,
  });

  const woodPostMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a3322'),
    roughness: 0.82,
    metalness: 0.04,
    emissive: new THREE.Color('#1c1108'),
    emissiveIntensity: 0.35,
  });

  const woodDeckMat = new THREE.MeshStandardMaterial({
    map: woodDeckTex,
    color: new THREE.Color('#7a5b3e'),
    roughness: 0.78,
    metalness: 0.04,
    emissive: new THREE.Color('#24180c'),
    emissiveIntensity: 0.35,
  });

  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f0c862'),
    roughness: 0.32,
    metalness: 0.72,
    emissive: new THREE.Color('#6b4d12'),
    emissiveIntensity: 0.55,
  });

  const ropeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e0c286'),
    roughness: 0.72,
    metalness: 0.08,
    emissive: new THREE.Color('#4a3a18'),
    emissiveIntensity: 0.5,
  });

  // Prepare illuminated, bright readable materials for night visibility (明るい的)
  const headMat = new THREE.MeshStandardMaterial({
    map: headTex,
    roughness: 0.76,
    metalness: 0.02,
    emissive: new THREE.Color('#4a4334'),
    emissiveMap: headTex,
    emissiveIntensity: 0.52,
  });

  const torsoMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    roughness: 0.82,
    metalness: 0.02,
    emissive: new THREE.Color('#473b26'),
    emissiveMap: torsoTex,
    emissiveIntensity: 0.48,
  });

  const appleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e61c24'),
    roughness: 0.24,
    metalness: 0.05,
    emissive: new THREE.Color('#7a0c10'),
    emissiveIntensity: 0.72,
  });

  const heartMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#f7113b'),
    roughness: 0.22,
    metalness: 0.08,
    emissive: new THREE.Color('#c80d32'),
    emissiveIntensity: 0.9,
  });

  const poolGeo = new THREE.PlaneGeometry(3.1, 3.1);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: uplightTex,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const badgeSpriteMat = new THREE.SpriteMaterial({
    map: pendulumBadgeTex,
    transparent: true,
    depthWrite: false,
    fog: false,
  });

  const instances: ScarecrowInstance[] = [];
  const pendulumInstances: ScarecrowInstance[] = [];
  const allHitMeshes: THREE.Mesh[] = [];
  const supportMeshes: THREE.Mesh[] = [];

  for (const cfg of SCARECROW_CONFIGS) {
    const rad = THREE.MathUtils.degToRad(cfg.angleDeg);
    // angleDeg = 0 -> straight ahead along -Z: (0, elevationY, -distanceM)
    const x = Math.sin(rad) * cfg.distanceM;
    const z = -Math.cos(rad) * cfg.distanceM;

    const root = new THREE.Group();
    root.name = `Scarecrow_${cfg.id}`;
    root.position.set(x, cfg.elevationY, z);
    // Face horizontally toward the player at the same elevation so scarecrow stands upright!
    root.lookAt(0, cfg.elevationY, 0);

    const model = proto.clone(true);
    model.scale.setScalar(cfg.scale);

    let swingPivot: THREE.Group | null = null;

    if (cfg.pendulum) {
      const p = cfg.pendulum;
      const hangClearance = 0.38 * cfg.scale;
      const pivotLocalY = p.armLength + hangClearance;

      // Grounded wooden overhead pendulum gantry
      const gantry = buildPendulumGantry(
        cfg.elevationY,
        cfg.scale,
        p,
        pivotLocalY,
        woodPostMat,
        woodDeckMat,
        goldAccentMat,
        supportMeshes
      );
      root.add(gantry);

      // Overhead swing pivot group: rotating Z swings the scarecrow left/right along a circular arc
      swingPivot = new THREE.Group();
      swingPivot.name = `PendulumPivot_${cfg.id}`;
      swingPivot.position.set(0, pivotLocalY, 0);
      root.add(swingPivot);

      // Hang the scarecrow model beneath the overhead pivot
      model.position.set(0, -p.armLength, 0);
      swingPivot.add(model);

      // Two taut suspension ropes from overhead pivot down to scarecrow's shoulders (leaves head & apple clear)
      const attachY = -(p.armLength - 1.48 * cfg.scale);
      const attachX = 0.36 * cfg.scale;
      const ropeLen = Math.hypot(attachX, attachY);
      const ropeGeo = new THREE.CylinderGeometry(0.022 * cfg.scale, 0.022 * cfg.scale, ropeLen, 6);
      const ropeAngle = Math.atan2(attachX, Math.abs(attachY));
      for (const side of [-1, 1]) {
        const rope = new THREE.Mesh(ropeGeo, ropeMat);
        rope.position.set(side * attachX * 0.5, attachY * 0.5, 0);
        rope.rotation.z = side * ropeAngle;
        swingPivot.add(rope);
      }

      // Golden small 「振り子 ×2」 badge mounted cleanly above the overhead crossbar
      const badge = new THREE.Sprite(badgeSpriteMat);
      const badgeW = THREE.MathUtils.clamp(1.15 + cfg.distanceM * 0.032, 1.35, 4.4);
      const badgeH = badgeW * (96 / 320);
      badge.scale.set(badgeW, badgeH, 1);
      badge.position.set(0, pivotLocalY + 0.42 + badgeH * 0.5, 0);
      root.add(badge);
    } else {
      // Static scarecrow: build grounded terrain hill or wooden yagura tower beneath elevated scarecrows
      if (cfg.mountType === 'hill' && cfg.elevationY > 0.05) {
        const hill = buildHillMount(cfg.elevationY, cfg.scale, hillMat, rockMat, cfg.id * 1.7, supportMeshes);
        hill.position.set(x, 0, z);
        hill.updateMatrixWorld(true);
        group.add(hill);
      } else if (cfg.mountType === 'tower' && cfg.elevationY > 0.05) {
        const tower = buildWoodenTowerMount(cfg.elevationY, cfg.scale, woodPostMat, woodDeckMat, supportMeshes);
        tower.position.set(x, 0, z);
        // Orient tower so its open +Z side faces directly toward the archer
        tower.lookAt(0, 0, 0);
        tower.updateMatrixWorld(true);
        group.add(tower);
      }

      root.add(model);
    }

    // Subtle warm uplight pool directly on the ground/hill/deck beneath the scarecrow
    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.y = 0.03;
    pool.scale.setScalar(cfg.mountType === 'tower' ? Math.min(cfg.scale, 0.75) : cfg.scale);
    root.add(pool);

    const hitMeshes: THREE.Mesh[] = [];
    let heartMesh: THREE.Mesh | null = null;

    model.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.castShadow = cfg.distanceM <= 24;
      obj.receiveShadow = true;

      if (obj.name === 'Head') {
        obj.material = headMat;
      } else if (obj.name === 'Torso') {
        obj.material = torsoMat;
      } else if (obj.name === 'Apple') {
        obj.material = appleMat;
      } else if (obj.name === 'Heart') {
        obj.material = heartMat;
        heartMesh = obj;
      } else if (obj.material instanceof THREE.MeshStandardMaterial) {
        const mat = obj.material.clone();
        mat.emissive = new THREE.Color('#282218');
        mat.emissiveIntensity = 0.35;
        obj.material = mat;
      }

      const part = meshNameToPart(obj.name);
      if (part) {
        obj.userData.scarecrowId = cfg.id;
        obj.userData.hitPart = part;
        hitMeshes.push(obj);
        allHitMeshes.push(obj);
      }
    });

    root.updateMatrixWorld(true);
    group.add(root);

    const inst: ScarecrowInstance = {
      config: cfg,
      root,
      swingPivot,
      position: new THREE.Vector3(x, cfg.elevationY, z),
      aimCenter: new THREE.Vector3(x, cfg.elevationY + 1.2 * cfg.scale, z),
      hitMeshes,
      heartMesh,
    };
    instances.push(inst);
    if (swingPivot) {
      pendulumInstances.push(inst);
    }
  }

  const instanceById = new Map<number, ScarecrowInstance>();
  for (const inst of instances) instanceById.set(inst.config.id, inst);

  const segRaycaster = new THREE.Raycaster();
  const segDir = new THREE.Vector3();
  const tmpToSc = new THREE.Vector3();
  const tmpLocalAim = new THREE.Vector3();

  const setPendulumTime = (simTimeSec: number): void => {
    for (const inst of pendulumInstances) {
      const p = inst.config.pendulum;
      const pivot = inst.swingPivot;
      if (!p || !pivot) continue;
      // Sinusoidal arc: smooth deceleration to zero angular velocity at both ends
      const theta = p.maxAngleRad * Math.sin((Math.PI * 2 * simTimeSec) / p.periodSec + p.phaseRad);
      pivot.rotation.z = theta;
      pivot.updateMatrixWorld(true);

      // Keep live aimCenter synchronized with the swinging scarecrow's torso center
      tmpLocalAim.set(0, -p.armLength + 1.2 * inst.config.scale, 0);
      inst.aimCenter.copy(tmpLocalAim).applyMatrix4(pivot.matrixWorld);
    }
  };

  // Initialize pendulums at t = 0
  setPendulumTime(0);

  return {
    group,
    instances,
    allHitMeshes,
    supportMeshes,
    textures,
    setPendulumTime,
    testSegmentHit(from: THREE.Vector3, to: THREE.Vector3): HitResult | null {
      segDir.subVectors(to, from);
      const len = segDir.length();
      if (len < 1e-6) return null;
      segDir.divideScalar(len);

      segRaycaster.set(from, segDir);
      segRaycaster.near = 0;
      segRaycaster.far = len;

      const hits = segRaycaster.intersectObjects(allHitMeshes, false);
      if (hits.length === 0) return null;

      const firstHit = hits[0];
      const scId = firstHit.object.userData.scarecrowId as number;
      const scarecrow = instanceById.get(scId);
      if (!scarecrow) return null;

      // Check overlapping parts on the SAME scarecrow within a small depth along the arrow path
      segRaycaster.far = Math.min(len + 0.35, firstHit.distance + 0.35);
      const sameScarecrowHits = segRaycaster.intersectObjects(scarecrow.hitMeshes, false);

      let bestPart: Exclude<HitPart, 'miss'> = firstHit.object.userData.hitPart as Exclude<HitPart, 'miss'>;
      let bestBase = HIT_PART_BASE_POINTS[bestPart];
      let bestPoint = firstHit.point.clone();

      for (const h of sameScarecrowHits) {
        const part = h.object.userData.hitPart as Exclude<HitPart, 'miss'> | undefined;
        if (!part) continue;
        const pts = HIT_PART_BASE_POINTS[part];
        if (pts > bestBase) {
          bestBase = pts;
          bestPart = part;
          bestPoint = h.point.clone();
        }
      }

      const distanceM = scarecrow.config.distanceM;
      const scale = scarecrow.config.scale;
      const { baseMultiplier, pendulumMultiplier, scoreMultiplier } = computeTargetMultipliers(scarecrow.config);
      const points = Math.round(bestBase * scoreMultiplier);

      return {
        scarecrow,
        part: bestPart,
        point: bestPoint,
        distanceM,
        scale,
        baseMultiplier,
        pendulumMultiplier,
        scoreMultiplier,
        isPendulum: Boolean(scarecrow.config.pendulum),
        elevationM: scarecrow.config.elevationY,
        basePoints: bestBase,
        points,
      };
    },
    testSupportHit(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 | null {
      if (supportMeshes.length === 0) return null;
      segDir.subVectors(to, from);
      const len = segDir.length();
      if (len < 1e-6) return null;
      segDir.divideScalar(len);
      segRaycaster.set(from, segDir);
      segRaycaster.near = 0;
      segRaycaster.far = len;
      const hits = segRaycaster.intersectObjects(supportMeshes, false);
      return hits.length > 0 ? hits[0].point.clone() : null;
    },
    getAimedTargetInfo(raycaster: THREE.Raycaster): AimTargetInfo | null {
      // 1. Direct raycast onto a scarecrow hit mesh
      const hits = raycaster.intersectObjects(allHitMeshes, false);
      if (hits.length > 0) {
        const scId = hits[0].object.userData.scarecrowId as number;
        const sc = instanceById.get(scId);
        if (sc) {
          const { scoreMultiplier } = computeTargetMultipliers(sc.config);
          return {
            distanceM: sc.config.distanceM,
            elevationM: sc.config.elevationY,
            scale: sc.config.scale,
            scoreMultiplier,
            isPendulum: Boolean(sc.config.pendulum),
          };
        }
      }

      // 2. Angular-nearest scarecrow within a 7-degree cone (helpful when holding over for drop/wind)
      let bestInst: ScarecrowInstance | null = null;
      let bestCos = Math.cos(THREE.MathUtils.degToRad(7.0));
      for (const inst of instances) {
        tmpToSc.subVectors(inst.aimCenter, raycaster.ray.origin).normalize();
        const dot = tmpToSc.dot(raycaster.ray.direction);
        if (dot > bestCos) {
          bestCos = dot;
          bestInst = inst;
        }
      }
      if (bestInst) {
        const { scoreMultiplier } = computeTargetMultipliers(bestInst.config);
        return {
          distanceM: bestInst.config.distanceM,
          elevationM: bestInst.config.elevationY,
          scale: bestInst.config.scale,
          scoreMultiplier,
          isPendulum: Boolean(bestInst.config.pendulum),
        };
      }

      // 3. Direct raycast onto a hill or wooden tower (up to 140m)
      if (supportMeshes.length > 0) {
        const supHits = raycaster.intersectObjects(supportMeshes, false);
        if (supHits.length > 0 && supHits[0].distance <= 140) {
          return {
            distanceM: supHits[0].distance,
            elevationM: supHits[0].point.y,
            scale: null,
            scoreMultiplier: null,
            isPendulum: false,
          };
        }
      }

      return null;
    },
  };
}

