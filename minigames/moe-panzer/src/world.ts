import * as THREE from 'three';
import type { GameTextures } from './textures';
import type { PropKind } from './types';
import type { VoxelDestructionSystem } from './voxelDestruction';

export interface PropVoxel {
  instanceIndex: number;
  wx: number;
  wy: number;
  wz: number;
  sx: number;
  sy: number;
  sz: number;
  colorHex: number;
  isTrunk: boolean;
  intact: boolean;
}

export interface DestructibleProp {
  id: number;
  kind: PropKind;
  x: number;
  z: number;
  radius: number;
  height: number;
  alive: boolean;
  isTitleProp: boolean;
  faded: boolean;
  voxels: PropVoxel[];
  intactCount: number;
  initialCount: number;
}

export const ARENA_RADIUS = 129; // 1.4x of original 92 (width & depth each 1.4x)
const MAX_WORLD_VOXELS = 3600;

export class ForestWorld {
  public readonly props: DestructibleProp[] = [];
  public readonly opaqueMesh: THREE.InstancedMesh;
  public readonly fadedMesh: THREE.InstancedMesh;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly cloudsGroup: THREE.Group;

  public initialTreeCount = 0;
  public remainingTreeCount = 0;

  private voxelCursor = 0;
  private dummy = new THREE.Object3D();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene, textures: GameTextures) {
    // 1. Bright blue sky dome shader (expanded for 1.4x arena)
    const skyGeo = new THREE.SphereGeometry(360, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color('#2b8ff0') },
        uHorizon: { value: new THREE.Color('#c8ecff') },
        uGround: { value: new THREE.Color('#6db85a') },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 0.0001), 0.52))
            : mix(uHorizon, uGround, pow(max(-h, 0.0001), 0.4));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));

    // Horizon-matched atmospheric fog scaled for 1.4x arena
    scene.fog = new THREE.Fog('#c6ebff', 95, 285);

    // 2. Balanced 3-point sunlit lighting
    const hemi = new THREE.HemisphereLight(0xd9f2ff, 0x4b7a3a, 1.35);
    scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff6dc, 2.35);
    this.sunLight.position.set(36, 58, 28);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    const fillLight = new THREE.DirectionalLight(0x9ed9ff, 0.55);
    fillLight.position.set(-40, 26, -32);
    scene.add(fillLight);

    // 3. Sunlit dappled forest ground (360-degree wide meadow)
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS + 64, 56);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshLambertMaterial({ map: textures.forestGround });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle sunlit clearing ring in the center
    const pathGeo = new THREE.RingGeometry(15, 19.5, 40);
    pathGeo.rotateX(-Math.PI / 2);
    const pathMat = new THREE.MeshLambertMaterial({
      color: 0xc29e68,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.position.y = 0.02;
    scene.add(pathMesh);

    // 4. Distant mountain & outer forest ridge silhouette for 360-degree depth
    this.buildDistantHorizon(scene);

    // 5. Stylized drifting voxel clouds
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + (i % 3) * 0.2;
      const dist = 96 + (i % 4) * 34;
      const cg = new THREE.Group();
      cg.position.set(Math.cos(ang) * dist, 38 + (i % 3) * 9, Math.sin(ang) * dist);
      const parts: Array<[number, number, number, number, number, number]> = [
        [0, 0, 0, 12, 3.2, 6.5],
        [-5, 1.2, 0.5, 7, 2.8, 5],
        [5.2, 0.8, -0.5, 6.5, 2.5, 4.8],
      ];
      for (const [x, y, z, w, h, dz] of parts) {
        const m = new THREE.Mesh(cloudGeo, cloudMat);
        m.position.set(x, y, z);
        m.scale.set(w, h, dz);
        cg.add(m);
      }
      cg.rotation.y = ang;
      this.cloudsGroup.add(cg);
    }
    scene.add(this.cloudsGroup);

    // 6. Two InstancedMeshes for all destructible world voxels:
    //    opaqueMesh (normal) + fadedMesh (camera-occlusion translucent!)
    const voxGeo = new THREE.BoxGeometry(1, 1, 1);
    const opaqueMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const fadedMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    this.opaqueMesh = new THREE.InstancedMesh(voxGeo, opaqueMat, MAX_WORLD_VOXELS);
    this.opaqueMesh.castShadow = true;
    this.opaqueMesh.receiveShadow = true;
    this.opaqueMesh.frustumCulled = false;

    this.fadedMesh = new THREE.InstancedMesh(voxGeo, fadedMat, MAX_WORLD_VOXELS);
    this.fadedMesh.castShadow = false;
    this.fadedMesh.receiveShadow = false;
    this.fadedMesh.frustumCulled = false;

    for (let i = 0; i < MAX_WORLD_VOXELS; i++) {
      this.opaqueMesh.setMatrixAt(i, this.zeroMatrix);
      this.opaqueMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
      this.fadedMesh.setMatrixAt(i, this.zeroMatrix);
      this.fadedMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.opaqueMesh.instanceMatrix.needsUpdate = true;
    this.fadedMesh.instanceMatrix.needsUpdate = true;
    if (this.opaqueMesh.instanceColor) this.opaqueMesh.instanceColor.needsUpdate = true;
    if (this.fadedMesh.instanceColor) this.fadedMesh.instanceColor.needsUpdate = true;

    scene.add(this.opaqueMesh);
    scene.add(this.fadedMesh);

    this.populateForest();
  }

  private buildDistantHorizon(scene: THREE.Scene): void {
    const hillGeo = new THREE.ConeGeometry(1, 1, 5);
    const hillMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const hills = new THREE.InstancedMesh(hillGeo, hillMat, 64);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < 64; i++) {
      const ang = (i / 64) * Math.PI * 2;
      const r = ARENA_RADIUS + 26 + (i % 3) * 18;
      const h = 18 + (i % 5) * 7.5;
      const w = 18 + (i % 4) * 6;
      dummy.position.set(Math.cos(ang) * r, h * 0.45, Math.sin(ang) * r);
      dummy.rotation.y = i * 0.7;
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
      col.setHex(i % 2 === 0 ? 0x62a876 : 0x52946d);
      hills.setColorAt(i, col);
    }
    hills.instanceMatrix.needsUpdate = true;
    if (hills.instanceColor) hills.instanceColor.needsUpdate = true;
    scene.add(hills);

    // Arena wooden boundary posts so player clearly feels the 360-degree forest perimeter
    const postGeo = new THREE.BoxGeometry(0.95, 2.4, 0.95);
    const postMat = new THREE.MeshLambertMaterial({ color: 0x6f4a2a });
    const posts = new THREE.InstancedMesh(postGeo, postMat, 52);
    for (let i = 0; i < 52; i++) {
      const ang = (i / 52) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * ARENA_RADIUS, 1.2, Math.sin(ang) * ARENA_RADIUS);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    scene.add(posts);
  }

  public populateForest(): void {
    this.props.length = 0;
    this.voxelCursor = 0;
    this.initialTreeCount = 0;
    this.remainingTreeCount = 0;

    for (let i = 0; i < MAX_WORLD_VOXELS; i++) {
      this.opaqueMesh.setMatrixAt(i, this.zeroMatrix);
      this.fadedMesh.setMatrixAt(i, this.zeroMatrix);
    }

    // Deterministic pseudo-random so forest layout is lush, balanced, and unobstructed at spawn
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const occupied: Array<{ x: number; z: number; r: number }> = [
      { x: 0, z: 0, r: 12.5 }, // Clear spawn meadow for tank + camera sightline
    ];

    // Reserve title-screen comedy trees behind the tank (around z = +10..+24, x = -12..+12)
    const titleTreeCoords: Array<[number, number]> = [
      [-6.5, 13.5],
      [0.5, 15.5],
      [7.2, 13.0],
      [-3.5, 20.5],
      [4.8, 21.0],
      [-10.5, 18.0],
      [11.0, 18.5],
    ];
    for (const [tx, tz] of titleTreeCoords) {
      this.createTree(tx, tz, 0.95 + rand() * 0.25, true);
      occupied.push({ x: tx, z: tz, r: 4.5 });
    }

    // Place 10 cute wooden cabins around the expanded forest
    for (let i = 0; i < 10; i++) {
      const ang = (i / 10) * Math.PI * 2 + 0.35;
      const dist = 38 + rand() * 54;
      const cx = Math.cos(ang) * dist;
      const cz = Math.sin(ang) * dist;
      if (occupied.every((o) => Math.hypot(cx - o.x, cz - o.z) > o.r + 6.8)) {
        this.createCabin(cx, cz);
        occupied.push({ x: cx, z: cz, r: 6.8 });
      }
    }

    // Place 30 mossy voxel rocks (scaled for 1.96x area)
    for (let i = 0; i < 30; i++) {
      for (let tries = 0; tries < 22; tries++) {
        const ang = rand() * Math.PI * 2;
        const dist = 17 + rand() * (ARENA_RADIUS - 24);
        const rx = Math.cos(ang) * dist;
        const rz = Math.sin(ang) * dist;
        if (occupied.every((o) => Math.hypot(rx - o.x, rz - o.z) > o.r + 4.2)) {
          this.createRock(rx, rz, 0.85 + rand() * 0.45);
          occupied.push({ x: rx, z: rz, r: 4.2 });
          break;
        }
      }
    }

    // Place 94 lush voxel trees across the 1.4x expanded 360-degree forest (maintains density!)
    for (let i = 0; i < 94; i++) {
      for (let tries = 0; tries < 26; tries++) {
        const ang = rand() * Math.PI * 2;
        // Use sqrt distribution for uniform area density across the wider circle
        const t = Math.sqrt(rand());
        const dist = 16 + t * (ARENA_RADIUS - 22);
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;
        if (occupied.every((o) => Math.hypot(tx - o.x, tz - o.z) > o.r + 5.0)) {
          this.createTree(tx, tz, 0.85 + rand() * 0.4, false);
          occupied.push({ x: tx, z: tz, r: 5.0 });
          break;
        }
      }
    }

    this.opaqueMesh.instanceMatrix.needsUpdate = true;
    this.fadedMesh.instanceMatrix.needsUpdate = true;
    if (this.opaqueMesh.instanceColor) this.opaqueMesh.instanceColor.needsUpdate = true;
    if (this.fadedMesh.instanceColor) this.fadedMesh.instanceColor.needsUpdate = true;
  }

  private pushVoxel(
    prop: DestructibleProp,
    wx: number,
    wy: number,
    wz: number,
    sx: number,
    sy: number,
    sz: number,
    colorHex: number,
    isTrunk: boolean,
  ): void {
    if (this.voxelCursor >= MAX_WORLD_VOXELS) return;
    const idx = this.voxelCursor++;
    const v: PropVoxel = {
      instanceIndex: idx,
      wx,
      wy,
      wz,
      sx,
      sy,
      sz,
      colorHex,
      isTrunk,
      intact: true,
    };
    prop.voxels.push(v);
    prop.intactCount++;
    prop.initialCount++;

    this.dummy.position.set(wx, wy, wz);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    this.opaqueMesh.setMatrixAt(idx, this.dummy.matrix);
    this.opaqueMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
    this.fadedMesh.setMatrixAt(idx, this.zeroMatrix);
    this.fadedMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
  }

  private createTree(x: number, z: number, scale: number, isTitleProp: boolean): void {
    const prop: DestructibleProp = {
      id: this.props.length,
      kind: 'tree',
      x,
      z,
      radius: 1.5 * scale,
      height: 7.4 * scale,
      alive: true,
      isTitleProp,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0,
    };

    const barkColors = [0x6e4726, 0x5c3a1d, 0x7a502c];
    const leafPalettes = [
      [0x3c9d3f, 0x52b848, 0x74cf55, 0x2e7d34],
      [0x4ba83c, 0x67c44b, 0x8ad95b, 0x358230],
      [0x439c4b, 0x5cb55c, 0x91d15e, 0x2f7539],
    ];
    const pal = leafPalettes[prop.id % leafPalettes.length];

    // Trunk: 4 stacked bark blocks
    for (let ty = 0; ty < 4; ty++) {
      this.pushVoxel(
        prop,
        x,
        (0.55 + ty * 1.05) * scale,
        z,
        1.05 * scale,
        1.08 * scale,
        1.05 * scale,
        barkColors[ty % barkColors.length],
        true,
      );
    }

    // Lush voxel canopy: 3 tiers
    const canopyOffsets: Array<[number, number, number, number]> = [
      // Lower wide crown
      [-1.3, 4.4, 0, 1.45],
      [1.3, 4.4, 0, 1.45],
      [0, 4.4, -1.3, 1.45],
      [0, 4.4, 1.3, 1.45],
      [-1.0, 4.5, -1.0, 1.35],
      [1.0, 4.5, -1.0, 1.35],
      [-1.0, 4.5, 1.0, 1.35],
      [1.0, 4.5, 1.0, 1.35],
      // Mid crown
      [-0.85, 5.65, 0, 1.45],
      [0.85, 5.65, 0, 1.45],
      [0, 5.65, -0.85, 1.45],
      [0, 5.65, 0.85, 1.45],
      [0, 5.7, 0, 1.55],
      // Top tuft
      [0, 6.8, 0, 1.35],
    ];
    canopyOffsets.forEach(([ox, oy, oz, sz], idx) => {
      this.pushVoxel(
        prop,
        x + ox * scale,
        oy * scale,
        z + oz * scale,
        sz * scale,
        sz * 0.9 * scale,
        sz * scale,
        pal[idx % pal.length],
        false,
      );
    });

    this.props.push(prop);
    this.initialTreeCount++;
    this.remainingTreeCount++;
  }

  private createRock(x: number, z: number, scale: number): void {
    const prop: DestructibleProp = {
      id: this.props.length,
      kind: 'rock',
      x,
      z,
      radius: 2.0 * scale,
      height: 2.6 * scale,
      alive: true,
      isTitleProp: false,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0,
    };
    const blocks: Array<[number, number, number, number, number, number, number]> = [
      [0, 0.7, 0, 2.2, 1.4, 2.0, 0x8b939c],
      [-1.0, 0.55, 0.6, 1.3, 1.1, 1.3, 0x767f88],
      [1.05, 0.5, -0.5, 1.2, 1.0, 1.3, 0x9aa2ab],
      [0.2, 1.65, -0.1, 1.4, 0.95, 1.3, 0x868f98],
      [-0.2, 2.15, 0.1, 1.0, 0.35, 0.9, 0x5ea844], // mossy cap
    ];
    for (const [ox, oy, oz, sx, sy, sz, col] of blocks) {
      this.pushVoxel(
        prop,
        x + ox * scale,
        oy * scale,
        z + oz * scale,
        sx * scale,
        sy * scale,
        sz * scale,
        col,
        false,
      );
    }
    this.props.push(prop);
  }

  private createCabin(x: number, z: number): void {
    const prop: DestructibleProp = {
      id: this.props.length,
      kind: 'cabin',
      x,
      z,
      radius: 3.1,
      height: 5.2,
      alive: true,
      isTitleProp: false,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0,
    };
    const wallCol = 0xc58d53;
    const darkWood = 0x7b4c24;
    const roofCol = 0xc94b3b;
    const windowCol = 0xfff0a6;

    // 4 walls of voxel blocks (2 tiers high)
    for (let y = 0; y < 2; y++) {
      const wy = 0.75 + y * 1.4;
      for (let gx = -1; gx <= 1; gx++) {
        this.pushVoxel(prop, x + gx * 1.4, wy, z - 1.5, 1.38, 1.38, 0.85, y === 1 && gx === 0 ? windowCol : wallCol, false);
        this.pushVoxel(prop, x + gx * 1.4, wy, z + 1.5, 1.38, 1.38, 0.85, y === 0 && gx === 0 ? darkWood : wallCol, false);
      }
      this.pushVoxel(prop, x - 1.9, wy, z, 0.85, 1.38, 2.2, wallCol, false);
      this.pushVoxel(prop, x + 1.9, wy, z, 0.85, 1.38, 2.2, wallCol, false);
    }

    // Pitched red-terracotta voxel roof
    for (let gx = -1; gx <= 1; gx++) {
      this.pushVoxel(prop, x + gx * 1.55, 3.3, z - 1.15, 1.58, 0.75, 1.75, roofCol, false);
      this.pushVoxel(prop, x + gx * 1.55, 3.3, z + 1.15, 1.58, 0.75, 1.75, roofCol, false);
      this.pushVoxel(prop, x + gx * 1.5, 4.05, z, 1.55, 0.85, 1.7, 0xb23c2e, false);
    }
    // Stone chimney
    this.pushVoxel(prop, x + 1.3, 4.7, z - 0.6, 0.8, 1.2, 0.8, 0x7c828a, false);

    this.props.push(prop);
  }

  public getForestRate(): number {
    if (this.initialTreeCount <= 0) return 0;
    return Math.round((this.remainingTreeCount / this.initialTreeCount) * 100);
  }

  /**
   * Damages props near impactPoint: peels off voxels nearest to impactPoint first,
   * launches bouncing voxels, and collapses trees with rolling logs!
   * Returns { hitProp, destroyedTree }.
   */
  public damagePropsAt(
    impactPoint: THREE.Vector3,
    radius: number,
    destruction: VoxelDestructionSystem,
  ): { hitAny: boolean; destroyedTree: boolean } {
    let hitAny = false;
    let destroyedTree = false;
    let meshDirty = false;

    for (const prop of this.props) {
      if (!prop.alive) continue;
      const distXZ = Math.hypot(prop.x - impactPoint.x, prop.z - impactPoint.z);
      if (distXZ > prop.radius + radius + 1.1) continue;

      let peeledHere = 0;
      let trunkBroken = false;

      for (const v of prop.voxels) {
        if (!v.intact) continue;
        const d = Math.hypot(v.wx - impactPoint.x, v.wy - impactPoint.y, v.wz - impactPoint.z);
        if (d <= radius + Math.max(v.sx, v.sy) * 0.75) {
          v.intact = false;
          prop.intactCount--;
          peeledHere++;
          if (v.isTrunk) trunkBroken = true;
          this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          meshDirty = true;

          destruction.spawnVoxel(
            v.wx,
            v.wy,
            v.wz,
            v.colorHex,
            Math.min(0.85, (v.sx + v.sy) * 0.34),
            impactPoint,
            1.1,
          );
        }
      }

      if (peeledHere > 0) {
        hitAny = true;
        const ratio = prop.intactCount / Math.max(1, prop.initialCount);
        const shouldCollapse =
          (prop.kind === 'tree' && (trunkBroken || ratio < 0.65)) ||
          (prop.kind !== 'tree' && ratio < 0.45);

        if (shouldCollapse) {
          prop.alive = false;
          for (const v of prop.voxels) {
            if (!v.intact) continue;
            v.intact = false;
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            meshDirty = true;
            destruction.spawnVoxel(
              v.wx,
              v.wy,
              v.wz,
              v.colorHex,
              Math.min(0.82, (v.sx + v.sy) * 0.32),
              impactPoint,
              1.15,
            );
          }

          if (prop.kind === 'tree') {
            this.remainingTreeCount = Math.max(0, this.remainingTreeCount - 1);
            destroyedTree = true;
            // Spawn 2 rolling logs tumbling away from the impact!
            const pushX = prop.x - impactPoint.x + (Math.random() - 0.5) * 1.5;
            const pushZ = prop.z - impactPoint.z + (Math.random() - 0.5) * 1.5;
            destruction.spawnRollingLog(prop.x, 1.6, prop.z, pushX, pushZ, 1.0);
            destruction.spawnRollingLog(prop.x + 0.4, 3.0, prop.z - 0.3, -pushZ * 0.6 + pushX, pushX * 0.6 + pushZ, 0.85);
          }
        }
      }
    }

    if (meshDirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }

    return { hitAny, destroyedTree };
  }

  /**
   * Used by Title Screen comedy to blow up trees behind the tank and restore them cleanly.
   */
  public explodeTitleTrees(destruction: VoxelDestructionSystem, batchIndex: number): void {
    const titleTrees = this.props.filter((p) => p.isTitleProp && p.alive);
    if (titleTrees.length === 0) return;
    const count = batchIndex === 0 ? 3 : titleTrees.length;
    for (let i = 0; i < Math.min(count, titleTrees.length); i++) {
      const t = titleTrees[i];
      this.damagePropsAt(new THREE.Vector3(t.x, 2.0, t.z), 4.2, destruction);
    }
  }

  public restoreTitleTrees(): void {
    let dirty = false;
    for (const prop of this.props) {
      if (!prop.isTitleProp || prop.alive) continue;
      prop.alive = true;
      prop.intactCount = prop.initialCount;
      this.remainingTreeCount = Math.min(this.initialTreeCount, this.remainingTreeCount + 1);
      for (const v of prop.voxels) {
        v.intact = true;
        this.dummy.position.set(v.wx, v.wy, v.wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(v.sx, v.sy, v.sz);
        this.dummy.updateMatrix();
        this.opaqueMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
        this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
        dirty = true;
      }
    }
    if (dirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Automatically fades props between cameraPos and targetPos so the tank is never occluded.
   */
  public updateCameraOcclusion(cameraPos: THREE.Vector3, targetPos: THREE.Vector3): void {
    const segX = targetPos.x - cameraPos.x;
    const segZ = targetPos.z - cameraPos.z;
    const segLenSq = segX * segX + segZ * segZ;
    if (segLenSq < 0.01) return;

    let dirty = false;
    for (const prop of this.props) {
      if (!prop.alive) continue;
      const px = prop.x - cameraPos.x;
      const pz = prop.z - cameraPos.z;
      const t = (px * segX + pz * segZ) / segLenSq;
      let shouldFade = false;
      if (t > 0.05 && t < 0.96) {
        const closestX = cameraPos.x + segX * t;
        const closestZ = cameraPos.z + segZ * t;
        const dist = Math.hypot(prop.x - closestX, prop.z - closestZ);
        if (dist < prop.radius + 2.6) {
          shouldFade = true;
        }
      }

      if (shouldFade !== prop.faded) {
        prop.faded = shouldFade;
        dirty = true;
        for (const v of prop.voxels) {
          if (!v.intact) continue;
          this.dummy.position.set(v.wx, v.wy, v.wz);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.set(v.sx, v.sy, v.sz);
          this.dummy.updateMatrix();
          if (shouldFade) {
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
          } else {
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          }
        }
      }
    }

    if (dirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public findNearestTree(x: number, z: number): DestructibleProp | null {
    let best: DestructibleProp | null = null;
    let bestD = Infinity;
    for (const p of this.props) {
      if (!p.alive || p.kind !== 'tree') continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  public update(dt: number, focusPos: THREE.Vector3): void {
    // Keep shadow frustum centered around player tank
    this.sunLight.position.set(focusPos.x + 34, 56, focusPos.z + 26);
    this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
    this.sunLight.target.updateMatrixWorld();

    // Gentle cloud drift
    this.cloudsGroup.rotation.y += dt * 0.008;
  }
}
