import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createGlowSpriteTexture, createWoodDeckTexture } from './textures';

export interface DojoEnvironment {
  group: THREE.Group;
  groundMesh: THREE.Mesh;
  groundTex: THREE.Texture;
  update(elapsedSec: number): void;
  textures: THREE.Texture[];
}

export async function createDojoEnvironment(
  loader: GLTFLoader,
  texLoader: THREE.TextureLoader
): Promise<DojoEnvironment> {
  const group = new THREE.Group();
  group.name = 'DojoEnvironment';
  const textures: THREE.Texture[] = [];

  // Shared GPU time uniform for swaying pampas grass, bamboo, and twinkling stars
  const uTime = { value: 0 };

  // 1. Atmospheric Moonlit Night Sky Dome
  const skyGeo = new THREE.SphereGeometry(270, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#040919') },
      uMid: { value: new THREE.Color('#0d1a3a') },
      uHorizon: { value: new THREE.Color('#1f325a') },
      uGround: { value: new THREE.Color('#091020') },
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
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col;
        if (h >= 0.0) {
          vec3 low = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(low, uZenith, pow(clamp(h, 0.0, 1.0), 0.62));
        } else {
          col = mix(uHorizon, uGround, pow(clamp(-h, 0.0, 1.0), 0.4));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  group.add(skyDome);

  // 2. Twinkling Starfield (THREE.Points with custom shader)
  const starCount = 1100;
  const starPos = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);
  const starColors = new Float32Array(starCount * 3);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const elev = 0.06 + Math.pow(rand(), 1.3) * (Math.PI * 0.44);
    const r = 225 + rand() * 18;
    starPos[i * 3] = Math.cos(elev) * Math.cos(theta) * r;
    starPos[i * 3 + 1] = Math.sin(elev) * r;
    starPos[i * 3 + 2] = Math.cos(elev) * Math.sin(theta) * r;
    starSizes[i] = 1.4 + Math.pow(rand(), 2.2) * 3.4;
    starPhases[i] = rand() * Math.PI * 2;

    const tint = rand();
    if (tint < 0.25) {
      starColors[i * 3] = 1.0;
      starColors[i * 3 + 1] = 0.91;
      starColors[i * 3 + 2] = 0.72;
    } else if (tint < 0.55) {
      starColors[i * 3] = 0.82;
      starColors[i * 3 + 1] = 0.9;
      starColors[i * 3 + 2] = 1.0;
    } else {
      starColors[i * 3] = 0.96;
      starColors[i * 3 + 1] = 0.97;
      starColors[i * 3 + 2] = 1.0;
    }
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: { uTime },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = color;
        vAlpha = 0.62 + 0.38 * sin(uTime * 1.9 + aPhase);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (260.0 / max(-mvPosition.z, 1.0));
        gl_PointSize = clamp(gl_PointSize, 1.2, 7.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float core = pow(1.0 - d, 2.2);
        gl_FragColor = vec4(vColor, core * vAlpha);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // 3. Full Moon (満月) + Atmospheric Halo
  const moonPos = new THREE.Vector3(34, 62, -165);
  const moonGeo = new THREE.SphereGeometry(10.8, 28, 20);
  const moonMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color('#fff5d8'),
    fog: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.copy(moonPos);
  group.add(moonMesh);

  const moonGlowTex = createGlowSpriteTexture('rgba(255, 246, 212, 0.72)', 'rgba(192, 214, 255, 0.22)');
  textures.push(moonGlowTex);
  const moonHalo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: moonGlowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    })
  );
  moonHalo.position.copy(moonPos);
  moonHalo.scale.set(68, 68, 1);
  group.add(moonHalo);

  // 4. Distant 360° Layered Mountains (遠景の山 — well outside 100m targets & bamboo ring)
  const buildMountainRing = (
    radius: number,
    baseH: number,
    ampH: number,
    colorHex: string,
    seedOffset: number
  ) => {
    const segs = 120;
    const geo = new THREE.CylinderGeometry(radius, radius * 1.04, 1, segs, 1, true);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const ang = Math.atan2(z, x);
      if (y > 0) {
        const ridge =
          Math.sin(ang * 3 + seedOffset) * 0.45 +
          Math.sin(ang * 7 + seedOffset * 1.7) * 0.3 +
          Math.cos(ang * 13 + seedOffset * 0.6) * 0.18 +
          Math.sin(ang * 23 + seedOffset * 2.3) * 0.07;
        pos.setY(i, baseH + (ridge * 0.5 + 0.5) * ampH);
      } else {
        pos.setY(i, -4);
      }
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      side: THREE.BackSide,
      fog: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    group.add(mesh);
  };
  buildMountainRing(195, 18, 36, '#0c1630', 0.4);
  buildMountainRing(148, 9, 20, '#101d3b', 2.1);

  // 5. Moonlit Dojo Ground + Wooden Firing Deck (射場 — extends beyond 100m targets)
  const groundTex = await new Promise<THREE.Texture>((resolve) => {
    texLoader.load(
      'assets/textures/dojo_ground.png',
      (t) => resolve(t),
      undefined,
      () => resolve(createWoodDeckTexture())
    );
  });
  groundTex.colorSpace = THREE.SRGBColorSpace;
  groundTex.wrapS = THREE.RepeatWrapping;
  groundTex.wrapT = THREE.RepeatWrapping;
  groundTex.repeat.set(24, 24);
  groundTex.anisotropy = 4;
  textures.push(groundTex);

  const groundGeo = new THREE.PlaneGeometry(280, 280, 32, 32);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.94,
    metalness: 0.02,
    color: new THREE.Color('#9ab0c8'),
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.name = 'DojoGround';
  group.add(groundMesh);

  // 6. Bamboo Forest Ring (竹林) — InstancedMesh outside 100m targets (114m..132m) with GPU wind sway
  const bambooCount = 260;
  const culmGeo = new THREE.CylinderGeometry(0.11, 0.15, 15.0, 6, 4);
  culmGeo.translate(0, 7.5, 0);
  const culmMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#274736'),
    roughness: 0.65,
    metalness: 0.02,
  });
  culmMat.customProgramCacheKey = () => 'bamboo_sway_v1';
  culmMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hFrac = clamp(position.y / 15.0, 0.0, 1.0);
        float phase = instanceMatrix[3].x * 0.23 + instanceMatrix[3].z * 0.19;
        transformed.x += sin(uTime * 1.15 + phase) * 0.42 * hFrac * hFrac;
        transformed.z += cos(uTime * 0.92 + phase * 1.3) * 0.24 * hFrac * hFrac;`
      );
  };
  const bambooCulms = new THREE.InstancedMesh(culmGeo, culmMat, bambooCount);
  const dummy = new THREE.Object3D();
  const cColor = new THREE.Color();

  for (let i = 0; i < bambooCount; i++) {
    const ang = (i / bambooCount) * Math.PI * 2 + (rand() - 0.5) * 0.04;
    const dist = 114 + rand() * 18;
    dummy.position.set(Math.cos(ang) * dist, 0, Math.sin(ang) * dist);
    dummy.rotation.set((rand() - 0.5) * 0.08, rand() * Math.PI * 2, (rand() - 0.5) * 0.08);
    const sH = 0.85 + rand() * 0.55;
    const sW = 0.85 + rand() * 0.45;
    dummy.scale.set(sW, sH, sW);
    dummy.updateMatrix();
    bambooCulms.setMatrixAt(i, dummy.matrix);
    cColor.setHSL(0.41 + (rand() - 0.5) * 0.04, 0.34, 0.17 + rand() * 0.1);
    bambooCulms.setColorAt(i, cColor);
  }
  bambooCulms.instanceMatrix.needsUpdate = true;
  if (bambooCulms.instanceColor) bambooCulms.instanceColor.needsUpdate = true;
  group.add(bambooCulms);

  // Bamboo delicate leaf fronds (InstancedMesh of slender tilted leaf clusters)
  const leafBladeGeo = new THREE.PlaneGeometry(1.5, 0.42);
  const leafCrownMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#224234'),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const bambooLeaves = new THREE.InstancedMesh(leafBladeGeo, leafCrownMat, 280);
  for (let i = 0; i < 280; i++) {
    const ang = (i / 280) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const dist = 114 + rand() * 18;
    dummy.position.set(Math.cos(ang) * dist, 7.5 + rand() * 7.2, Math.sin(ang) * dist);
    dummy.rotation.set((rand() - 0.5) * 0.7, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
    const s = 0.95 + rand() * 0.85;
    dummy.scale.set(s * 1.25, s, s);
    dummy.updateMatrix();
    bambooLeaves.setMatrixAt(i, dummy.matrix);
  }
  bambooLeaves.instanceMatrix.needsUpdate = true;
  group.add(bambooLeaves);

  // 7. Swaying Pampas Grass (ススキ / 薄) — InstancedMesh with GPU wind sway
  const susukiCount = 360;
  // Slender grass blade + silvery plume silhouette
  const stalkGeo = new THREE.ConeGeometry(0.026, 1.35, 4, 4);
  stalkGeo.translate(0, 0.675, 0);
  const susukiMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#dfd7b8'),
    emissive: new THREE.Color('#423d2d'),
    emissiveIntensity: 0.4,
    roughness: 0.85,
  });
  susukiMat.customProgramCacheKey = () => 'susuki_sway_v1';
  susukiMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float hFrac = clamp(position.y / 1.35, 0.0, 1.0);
        float phase = instanceMatrix[3].x * 0.45 + instanceMatrix[3].z * 0.37;
        float gust = sin(uTime * 2.1 + phase) + 0.45 * sin(uTime * 3.6 + phase * 1.7);
        transformed.x += gust * 0.24 * hFrac * hFrac;
        transformed.z += cos(uTime * 1.7 + phase) * 0.14 * hFrac * hFrac;`
      );
  };
  const susukiMesh = new THREE.InstancedMesh(stalkGeo, susukiMat, susukiCount);
  let placed = 0;
  for (let i = 0; i < susukiCount * 2 && placed < susukiCount; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 7.5 + rand() * 52;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    // Keep the immediate straight-ahead sightline to Scarecrow #1 (0, 0, -10) and near pendulum #13 (2.76, 0, -9.6) clear
    if (z < 0 && z > -13.5 && x > -2.8 && x < 5.2) continue;

    dummy.position.set(x, 0, z);
    dummy.rotation.set((rand() - 0.5) * 0.32, rand() * Math.PI * 2, (rand() - 0.5) * 0.32);
    const s = 0.6 + rand() * 0.65;
    dummy.scale.set(s, s * (0.85 + rand() * 0.4), s);
    dummy.updateMatrix();
    susukiMesh.setMatrixAt(placed, dummy.matrix);
    cColor.setHSL(0.12 + (rand() - 0.5) * 0.03, 0.24, 0.72 + rand() * 0.16);
    susukiMesh.setColorAt(placed, cColor);
    placed++;
  }
  susukiMesh.count = placed;
  susukiMesh.instanceMatrix.needsUpdate = true;
  if (susukiMesh.instanceColor) susukiMesh.instanceColor.needsUpdate = true;
  group.add(susukiMesh);

  // 8. Warm Stone Lanterns (石灯籠) from Blender GLB
  const lanternGlowTex = createGlowSpriteTexture('rgba(255, 206, 118, 0.85)', 'rgba(255, 162, 66, 0.24)');
  textures.push(lanternGlowTex);

  const lanternGltf = await loader.loadAsync('assets/models/stone_lantern.glb');
  const lanternProto = lanternGltf.scene;
  lanternProto.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = false;
      obj.receiveShadow = true;
    }
  });

  const lanternPositions: Array<[number, number]> = [
    [-4.6, -7.2],
    [4.6, -7.2],
    [13.5, -10.0],
    [-14.5, -9.5],
    [16.0, 9.5],
    [-16.0, 9.5],
    [0.0, 17.5],
    [28.0, -22.0],
    [-28.0, -22.0],
    [26.0, 24.0],
    [-26.0, 24.0],
  ];

  // Subtle warm ground glow pools under lanterns
  const poolGeo = new THREE.PlaneGeometry(5.6, 5.6);
  poolGeo.rotateX(-Math.PI / 2);
  const poolMat = new THREE.MeshBasicMaterial({
    map: lanternGlowTex,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  for (const [lx, lz] of lanternPositions) {
    const lantern = lanternProto.clone(true);
    lantern.position.set(lx, 0, lz);
    lantern.lookAt(0, 0, 0);
    group.add(lantern);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: lanternGlowTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.78,
      })
    );
    halo.position.set(lx, 1.54, lz);
    halo.scale.set(2.8, 2.8, 1);
    group.add(halo);

    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.position.set(lx, 0.03, lz);
    group.add(pool);
  }

  return {
    group,
    groundMesh,
    groundTex,
    textures,
    update(elapsedSec: number) {
      uTime.value = elapsedSec;
    },
  };
}
