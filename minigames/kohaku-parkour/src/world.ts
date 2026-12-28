import * as THREE from 'three';
import type { CourseData } from './types';

export interface FloorOccluder {
  id: string;
  section: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  materials: THREE.Material[];
  currentOpacity: number;
  /** True for vertical wall panels so camera occlusion always fades them when blocking Kohaku */
  isWall?: boolean;
  /** Optional dynamic update for X/Z sliding platforms */
  slideRef?: { currentX: number; currentZ: number; w: number; d: number };
}

export interface WorldRefs {
  oceanUniforms: { uTime: { value: number } };
  cloudsGroup: THREE.Group;
  arrowsGroup: THREE.Group;
  checkpointRings: Map<number, THREE.Mesh>;
  liftMeshes: Map<string, THREE.Group>;
  spinningBarMeshes: Map<string, THREE.Group>;
  pendulumMeshes: Map<string, THREE.Group>;
  rotPlatMeshes: Map<string, THREE.Group>;
  slidingPlatMeshes: Map<string, THREE.Group>;
  rotDiscMeshes: Map<string, THREE.Group>;
  bumperMeshes: Map<string, THREE.Group>;
  floorOccluders: FloorOccluder[];
  jumpPadRings: THREE.Mesh[];
  goalBeacons: THREE.Mesh[];
  textures: THREE.Texture[];
  updateSkyEffects: (worldTime: number, dt: number, heartCleared: boolean) => void;
  triggerHeartCelebration: (x: number, y: number, z: number) => void;
}

function createRoundedSlabGeometry(
  w: number,
  h: number,
  d: number,
  cornerRadius = 1.2
): THREE.BufferGeometry {
  const r = Math.min(cornerRadius, w * 0.42, d * 0.42);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const bevel = Math.min(0.14, h * 0.22);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.08, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, -bevel, 0);
  return geo;
}

function createAltitudeSignTexture(label: string, isGoal: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 360;
  canvas.height = 104;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isGoal ? '#2b1a00' : 'rgba(10, 32, 56, 0.92)';
  ctx.beginPath();
  ctx.roundRect(6, 6, 348, 92, 24);
  ctx.fill();

  ctx.lineWidth = 6;
  ctx.strokeStyle = isGoal ? '#ffe04d' : '#18d8d8';
  ctx.stroke();

  ctx.fillStyle = isGoal ? '#fff078' : '#ffffff';
  ctx.font = '900 34px "ChakraPetch", "Hiragino Kaku Gothic ProN", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 180, 54);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSpinBarTexture(primaryHex: string, stripeHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = stripeHex;
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x + 54, 64);
    ctx.lineTo(x + 28, 64);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3.5, 1);
  tex.needsUpdate = true;
  return tex;
}

function createBoostRampTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0e7fa8';
  ctx.fillRect(0, 0, 256, 256);

  // Glowing upward/forward chevrons
  ctx.fillStyle = '#ffdf4d';
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(128, y + 6);
    ctx.lineTo(228, y + 48);
    ctx.lineTo(200, y + 62);
    ctx.lineTo(128, y + 28);
    ctx.lineTo(56, y + 62);
    ctx.lineTo(28, y + 48);
    ctx.closePath();
    ctx.fill();
  }

  // Crisp white border edges
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(242, 0, 14, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3.5);
  tex.needsUpdate = true;
  return tex;
}

function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const sq = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#1a2438';
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  return tex;
}

function createDiscTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const cx = 128;
  const cy = 128;
  const r = 124;

  const slices = 8;
  for (let i = 0; i < slices; i++) {
    const a0 = (i / slices) * Math.PI * 2;
    const a1 = ((i + 1) / slices) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? primaryHex : accentHex;
    ctx.fill();
  }

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildPortTownWorld(
  scene: THREE.Scene,
  course: CourseData
): WorldRefs {
  const textures: THREE.Texture[] = [];
  const texLoader = new THREE.TextureLoader();

  const roofTex = texLoader.load('assets/textures/rooftop_tile.png');
  roofTex.colorSpace = THREE.SRGBColorSpace;
  roofTex.wrapS = THREE.RepeatWrapping;
  roofTex.wrapT = THREE.RepeatWrapping;
  textures.push(roofTex);

  const wallTex = texLoader.load('assets/textures/wallrun_panel.png');
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.wrapS = THREE.RepeatWrapping;
  wallTex.wrapT = THREE.RepeatWrapping;
  textures.push(wallTex);

  const lowBarTex = createSpinBarTexture('#ff7b14', '#ffffff');
  const highBarTex = createSpinBarTexture('#00b8c4', '#ffffff');
  const rampTex = createBoostRampTexture();
  const checkerTex = createCheckerTexture();
  textures.push(lowBarTex, highBarTex, rampTex, checkerTex);

  const floorOccluders: FloorOccluder[] = [];

  // =========================================================================
  // 1. VIBRANT ANIME SKY DOME (Extended to cover the 480m straight course)
  // =========================================================================
  const skyGeo = new THREE.SphereGeometry(920, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color('#0c5ce6') },
      uMid: { value: new THREE.Color('#47b2ff') },
      uHorizon: { value: new THREE.Color('#ccf2ff') },
      uGround: { value: new THREE.Color('#5cb8f5') },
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
          col = mix(low, uZenith, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(uHorizon, uGround, smoothstep(0.0, 0.35, -h));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.position.set(0, 28, -240);
  scene.add(skyDome);

  // Fluffy white anime cumulus clouds flanking the 480m sky course
  const cloudsGroup = new THREE.Group();
  const cloudMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0xdff2ff,
    emissiveIntensity: 0.28,
  });
  const cloudSphere = new THREE.SphereGeometry(1, 10, 8);
  const cloudSpecs: Array<[number, number, number, number]> = [
    [-115, 72, -20, 15],
    [120, 76, -55, 16],
    [-130, 82, -110, 18],
    [132, 78, -145, 17],
    [-115, 86, -210, 19],
    [125, 88, -245, 20],
    [-120, 92, -310, 21],
    [125, 94, -355, 22],
    [-110, 96, -420, 22],
    [115, 98, -460, 23],
    [-75, 102, -540, 24],
    [80, 104, -565, 24],
    [0, 110, -610, 28],
    [-145, 68, 40, 15],
    [145, 72, 35, 16],
  ];
  for (const [cx, cy, cz, s] of cloudSpecs) {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    const puffs: Array<[number, number, number, number]> = [
      [0, 0, 0, s],
      [-s * 0.78, -s * 0.16, 0.1 * s, s * 0.74],
      [s * 0.82, -s * 0.18, -0.1 * s, s * 0.72],
      [s * 0.25, s * 0.35, 0.2 * s, s * 0.65],
      [-s * 0.32, s * 0.26, -0.15 * s, s * 0.58],
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE.Mesh(cloudSphere, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(r * 1.15, r * 0.78, r * 0.9);
      cg.add(m);
    }
    cloudsGroup.add(cg);
  }
  scene.add(cloudsGroup);

  // =========================================================================
  // 2. SPARKLING OPEN OCEAN SHADER (Extended for 480m course)
  // =========================================================================
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: oceanUniforms.uTime,
      uDeep: { value: new THREE.Color('#0c6bd6') },
      uShallow: { value: new THREE.Color('#19b8e8') },
      uFoam: { value: new THREE.Color('#e8fbff') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz * 0.045;
        float w1 = sin(p.x * 1.8 + uTime * 1.3 + sin(p.y * 1.2));
        float w2 = cos(p.y * 2.3 - uTime * 1.1 + cos(p.x * 1.5));
        float wave = (w1 + w2) * 0.5;
        float dist = clamp(length(vWorldPos.xz - vec2(0.0, -240.0)) / 780.0, 0.0, 1.0);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.08, 0.85, dist));
        float sparkle = smoothstep(0.74, 0.96, wave);
        col = mix(col, uFoam, sparkle * 0.42);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -16, -240);
  scene.add(ocean);

  // =========================================================================
  // 3. 5-LAYER STRAIGHT-LINE DECKS & FLOATING LEDGES (Transparent-ready!)
  // =========================================================================
  const goalBeacons: THREE.Mesh[] = [];

  for (const plat of course.platforms) {
    const slabH = plat.deckThickness ?? 1.0;
    const group = new THREE.Group();
    const occluderMats: THREE.Material[] = [];

    const topTex = roofTex.clone();
    topTex.needsUpdate = true;
    topTex.repeat.set(Math.max(1, plat.w / 3.8), Math.max(1, plat.d / 3.8));

    let topTint = 0xfff8eb;
    if (plat.isGoldenLedge) topTint = 0xffe875;
    else if (plat.section === 2) topTint = 0xe8fcfc;
    else if (plat.section === 3) topTint = 0xfff5db;
    else if (plat.section === 4) topTint = 0xe4fff5;
    else if (plat.section === 5) topTint = 0xfff2c2;

    const topMat = new THREE.MeshLambertMaterial({
      map: topTex,
      color: topTint,
      emissive: plat.isGoldenLedge ? 0xffb300 : 0x000000,
      emissiveIntensity: plat.isGoldenLedge ? 0.48 : 0,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    occluderMats.push(topMat);

    const topDeckGeo = createRoundedSlabGeometry(plat.w, 0.34, plat.d, Math.min(1.6, plat.w * 0.2));
    const topDeck = new THREE.Mesh(topDeckGeo, topMat);
    topDeck.position.set(plat.cx, plat.topY, plat.cz);
    topDeck.receiveShadow = true;
    topDeck.castShadow = false;
    group.add(topDeck);

    const bodyMat = new THREE.MeshLambertMaterial({
      color: plat.facadeColor,
      emissive: plat.isGoldenLedge ? 0xff9800 : 0x000000,
      emissiveIntensity: plat.isGoldenLedge ? 0.38 : 0,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    occluderMats.push(bodyMat);

    const bodyGeo = createRoundedSlabGeometry(
      plat.w - 0.14,
      Math.max(0.35, slabH - 0.25),
      plat.d - 0.14,
      Math.min(1.5, plat.w * 0.19)
    );
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.set(plat.cx, plat.topY - 0.28, plat.cz);
    body.receiveShadow = true;
    body.castShadow = plat.section > 1;
    group.add(body);

    if (plat.trimColor) {
      const trimMat = new THREE.MeshLambertMaterial({
        color: plat.trimColor,
        emissive: plat.isGoldenLedge ? 0xffe066 : 0x000000,
        emissiveIntensity: plat.isGoldenLedge ? 0.52 : 0,
        transparent: true,
        opacity: 1.0,
        depthWrite: true,
      });
      occluderMats.push(trimMat);
      const trimGeo = createRoundedSlabGeometry(
        plat.w + 0.26,
        0.24,
        plat.d + 0.26,
        Math.min(1.7, plat.w * 0.21)
      );
      const trim = new THREE.Mesh(trimGeo, trimMat);
      trim.position.set(plat.cx, plat.topY - 0.18, plat.cz);
      group.add(trim);
    }

    scene.add(group);

    floorOccluders.push({
      id: plat.id,
      section: plat.section,
      minX: plat.cx - plat.w * 0.5,
      maxX: plat.cx + plat.w * 0.5,
      minY: plat.topY - slabH - 0.15,
      maxY: plat.topY + 0.1,
      minZ: plat.cz - plat.d * 0.5,
      maxZ: plat.cz + plat.d * 0.5,
      materials: occluderMats,
      currentOpacity: 1.0,
    });
  }

  // Sleek spaced corridor sky-pillars outside 1.5x wider playable lanes with floor-height rings
  const colMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const ringColors = [0xff9a2e, 0x16d4d4, 0xffae38, 0x20c997, 0xffd13b];
  const ringMats = ringColors.map(
    (c) =>
      new THREE.MeshLambertMaterial({
        color: c,
        emissive: c,
        emissiveIntensity: 0.3,
      })
  );
  for (let z = -20; z >= -460; z -= 55) {
    for (const cx of [-23.7, 23.7]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.45, 32, 12), colMat);
      col.position.set(cx, 21.0, z);
      scene.add(col);

      course.floorHeights.forEach((fy, idx) => {
        const band = new THREE.Mesh(
          new THREE.TorusGeometry(0.56, 0.12, 8, 16),
          ringMats[idx % ringMats.length]
        );
        band.rotation.x = Math.PI / 2;
        band.position.set(cx, fy, z);
        scene.add(band);
      });
    }
  }

  // =========================================================================
  // 4. CLIMBABLE INCLINED BOOST RAMPS (斜面)
  // =========================================================================
  const rampRailMat = new THREE.MeshLambertMaterial({
    color: 0xffd13b,
    emissive: 0xff8800,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });

  for (const ramp of course.boostRamps) {
    const dz = ramp.zStart - ramp.zEnd;
    const dy = ramp.endY - ramp.startY;
    const slopeLen = Math.hypot(dz, dy);
    const slopeAngle = Math.atan2(dy, dz);
    const thickness = 0.56;

    const rMat = new THREE.MeshLambertMaterial({
      map: rampTex,
      color: 0xffffff,
      emissive: 0x004466,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const sideMat = new THREE.MeshLambertMaterial({
      color: 0x12c9c9,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });

    const rg = new THREE.Group();
    const midY = (ramp.startY + ramp.endY) * 0.5 - thickness * 0.5 * Math.cos(slopeAngle);
    const midZ = (ramp.zStart + ramp.zEnd) * 0.5;
    rg.position.set(ramp.cx, midY, midZ);
    rg.rotation.x = slopeAngle;

    const slab = new THREE.Mesh(new THREE.BoxGeometry(ramp.w, thickness, slopeLen), [
      sideMat,
      sideMat,
      rMat,
      sideMat,
      sideMat,
      sideMat,
    ]);
    slab.receiveShadow = true;
    slab.castShadow = true;
    rg.add(slab);

    const railGeo = new THREE.BoxGeometry(0.24, 0.32, slopeLen);
    for (const sgn of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, rampRailMat);
      rail.position.set(sgn * (ramp.w * 0.5 + 0.04), thickness * 0.35, 0);
      rg.add(rail);
    }

    scene.add(rg);

    floorOccluders.push({
      id: ramp.id,
      section: ramp.section,
      minX: ramp.cx - ramp.w * 0.5,
      maxX: ramp.cx + ramp.w * 0.5,
      minY: ramp.startY - 0.4,
      maxY: ramp.endY + 0.2,
      minZ: ramp.zEnd,
      maxZ: ramp.zStart,
      materials: [rMat, sideMat],
      currentOpacity: 1.0,
    });
  }

  // =========================================================================
  // 5. X & Z SLIDING FLOORS (左右・前後移動床)
  // =========================================================================
  const slidingPlatMeshes = new Map<string, THREE.Group>();
  const railBarMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0x80f0ff,
    emissiveIntensity: 0.35,
  });

  for (const sp of course.slidingPlatforms) {
    if (sp.amplitudeX > 0.1) {
      const railLen = sp.amplitudeX * 2 + sp.w * 0.5;
      const railGeo = new THREE.CylinderGeometry(0.14, 0.14, railLen, 10);
      railGeo.rotateZ(Math.PI / 2);
      const rail = new THREE.Mesh(railGeo, railBarMat);
      rail.position.set(sp.baseCx, sp.topY - sp.thickness - 0.22, sp.baseCz);
      scene.add(rail);
    }
    if (sp.amplitudeZ > 0.1) {
      const railLen = sp.amplitudeZ * 2 + sp.d * 0.5;
      const railGeo = new THREE.CylinderGeometry(0.14, 0.14, railLen, 10);
      railGeo.rotateX(Math.PI / 2);
      const rail = new THREE.Mesh(railGeo, railBarMat);
      rail.position.set(sp.baseCx, sp.topY - sp.thickness - 0.22, sp.baseCz);
      scene.add(rail);
    }

    const sg = new THREE.Group();
    sg.position.set(sp.currentX, sp.topY, sp.currentZ);

    const deckMat = new THREE.MeshLambertMaterial({
      color: sp.color,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const trimMat = new THREE.MeshLambertMaterial({
      color: sp.trimColor,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });

    const deck = new THREE.Mesh(createRoundedSlabGeometry(sp.w, sp.thickness, sp.d, 1.0), deckMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    sg.add(deck);

    const rim = new THREE.Mesh(
      createRoundedSlabGeometry(sp.w + 0.22, 0.22, sp.d + 0.22, 1.1),
      trimMat
    );
    rim.position.y = -0.14;
    sg.add(rim);

    scene.add(sg);
    slidingPlatMeshes.set(sp.id, sg);

    floorOccluders.push({
      id: sp.id,
      section: sp.section,
      minX: sp.currentX - sp.w * 0.5,
      maxX: sp.currentX + sp.w * 0.5,
      minY: sp.topY - sp.thickness - 0.1,
      maxY: sp.topY + 0.1,
      minZ: sp.currentZ - sp.d * 0.5,
      maxZ: sp.currentZ + sp.d * 0.5,
      materials: [deckMat, trimMat],
      currentOpacity: 1.0,
      slideRef: sp,
    });
  }

  // =========================================================================
  // 6. COUNTER-ROTATING CIRCULAR DISCS (回転床)
  // =========================================================================
  const rotDiscMeshes = new Map<string, THREE.Group>();

  for (const disc of course.rotatingDiscs) {
    const dg = new THREE.Group();
    dg.position.set(disc.cx, disc.topY, disc.cz);
    dg.rotation.y = disc.angle;

    const discTex = createDiscTexture(disc.primaryColor, disc.accentColor);
    textures.push(discTex);

    const topMat = new THREE.MeshLambertMaterial({
      map: discTex,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const sideMat = new THREE.MeshLambertMaterial({
      color: disc.primaryColor,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const rimMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });

    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(disc.radius, disc.radius * 0.94, disc.thickness, 28),
      [sideMat, topMat, sideMat]
    );
    cyl.position.y = -disc.thickness * 0.5;
    cyl.receiveShadow = true;
    cyl.castShadow = true;
    dg.add(cyl);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(disc.radius + 0.04, 0.16, 10, 28),
      rimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.18;
    dg.add(rim);

    scene.add(dg);
    rotDiscMeshes.set(disc.id, dg);

    floorOccluders.push({
      id: disc.id,
      section: disc.section,
      minX: disc.cx - disc.radius,
      maxX: disc.cx + disc.radius,
      minY: disc.topY - disc.thickness - 0.1,
      maxY: disc.topY + 0.1,
      minZ: disc.cz - disc.radius,
      maxZ: disc.cz + disc.radius,
      materials: [topMat, sideMat, rimMat],
      currentOpacity: 1.0,
    });
  }

  // =========================================================================
  // 7. BOUNCY BUMPERS (バンパー)
  // =========================================================================
  const bumperMeshes = new Map<string, THREE.Group>();
  const bmpBodyAmber = new THREE.MeshLambertMaterial({
    color: 0xff8418,
    emissive: 0xff5500,
    emissiveIntensity: 0.25,
  });
  const bmpBodyTurq = new THREE.MeshLambertMaterial({
    color: 0x0fd4d4,
    emissive: 0x00a8b8,
    emissiveIntensity: 0.25,
  });
  const bmpRingMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0xfff5cc,
    emissiveIntensity: 0.45,
  });
  const bmpCapMat = new THREE.MeshLambertMaterial({
    color: 0xffd13b,
    emissive: 0xffa600,
    emissiveIntensity: 0.35,
  });

  course.bumpers.forEach((bmp, idx) => {
    const bg = new THREE.Group();
    bg.position.set(bmp.x, bmp.baseY, bmp.z);

    const bodyMat = idx % 2 === 0 ? bmpBodyAmber : bmpBodyTurq;
    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(bmp.radius * 0.92, bmp.radius * 0.85, bmp.height * 0.72, 20),
      bodyMat
    );
    drum.position.y = bmp.height * 0.36;
    drum.castShadow = true;
    bg.add(drum);

    const belt = new THREE.Mesh(
      new THREE.TorusGeometry(bmp.radius * 0.92, 0.22, 10, 22),
      bmpRingMat
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = bmp.height * 0.52;
    bg.add(belt);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(bmp.radius * 0.94, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bmpCapMat
    );
    dome.position.y = bmp.height * 0.68;
    dome.scale.y = 0.52;
    bg.add(dome);

    scene.add(bg);
    bumperMeshes.set(bmp.id, bg);
  });

  // =========================================================================
  // 8. WALL-KICK PANELS (横壁 / ┗ / ┛ / │ / 5F黄金壁 - 両面キック & カメラ透過対応!)
  // =========================================================================
  for (const wall of course.wallPanels) {
    const wt = wallTex.clone();
    wt.needsUpdate = true;
    wt.repeat.set(Math.max(1, wall.d / 3.0), Math.max(1, wall.h / 2.8));

    const isGold = Boolean(wall.isGolden);
    const panelColor = isGold
      ? 0xffe875
      : wall.shapeKind === 'panel'
        ? 0xd6ffff
        : wall.section >= 3
          ? 0xffe6b3
          : 0xc8f6ff;
    const panelEmissive = isGold
      ? 0xffa600
      : wall.shapeKind === 'panel'
        ? 0x00a6b8
        : wall.section >= 3
          ? 0xcc6600
          : 0x008899;

    const panelMat = new THREE.MeshLambertMaterial({
      map: wt,
      color: panelColor,
      emissive: panelEmissive,
      emissiveIntensity: isGold ? 0.56 : 0.32,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(wall.w, wall.h, wall.d), panelMat);
    panel.position.set(wall.cx, wall.cy, wall.cz);
    panel.castShadow = true;
    panel.receiveShadow = true;
    scene.add(panel);

    const trimColor = isGold
      ? 0xfff3a0
      : wall.shapeKind === 'panel'
        ? 0x5afff0
        : wall.section >= 3
          ? 0xffaa2b
          : 0xffffff;
    const trimEmissive = isGold
      ? 0xffb800
      : wall.shapeKind === 'panel'
        ? 0x00d8ff
        : wall.section >= 3
          ? 0xff8000
          : 0xd0ffff;
    const trimMat = new THREE.MeshLambertMaterial({
      color: trimColor,
      emissive: trimEmissive,
      emissiveIntensity: isGold ? 0.65 : 0.48,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });

    const stripGeo = new THREE.BoxGeometry(wall.w + 0.18, 0.26, wall.d + 0.18);
    const topStrip = new THREE.Mesh(stripGeo, trimMat);
    topStrip.position.set(wall.cx, wall.cy + wall.h * 0.5 + 0.12, wall.cz);
    scene.add(topStrip);

    const botStrip = new THREE.Mesh(stripGeo, trimMat);
    botStrip.position.set(wall.cx, wall.cy - wall.h * 0.5 - 0.12, wall.cz);
    scene.add(botStrip);

    // Register every wall panel as a camera occluder so walls blocking Kohaku smoothly fade semi-transparent!
    floorOccluders.push({
      id: wall.id,
      section: wall.section,
      minX: wall.cx - wall.w * 0.5,
      maxX: wall.cx + wall.w * 0.5,
      minY: wall.cy - wall.h * 0.5,
      maxY: wall.cy + wall.h * 0.5,
      minZ: wall.cz - wall.d * 0.5,
      maxZ: wall.cz + wall.d * 0.5,
      materials: [panelMat, trimMat],
      currentOpacity: 1.0,
      isWall: true,
    });
  }

  // =========================================================================
  // 9. THICK SOFT SPINNING BARS (回転棒)
  // =========================================================================
  const spinningBarMeshes = new Map<string, THREE.Group>();
  const hubMat = new THREE.MeshLambertMaterial({
    color: 0xffb824,
    emissive: 0xff7a00,
    emissiveIntensity: 0.3,
  });
  const hubCapMat = new THREE.MeshLambertMaterial({ color: 0x00b8c4 });
  const lowBarMat = new THREE.MeshLambertMaterial({
    map: lowBarTex,
    emissive: 0xff5e00,
    emissiveIntensity: 0.2,
  });
  const highBarMat = new THREE.MeshLambertMaterial({
    map: highBarTex,
    emissive: 0x00a8b8,
    emissiveIntensity: 0.22,
  });
  const barTipMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0xffe680,
    emissiveIntensity: 0.45,
  });

  for (const bar of course.spinningBars) {
    const bg = new THREE.Group();
    bg.position.set(bar.cx, bar.cy, bar.cz);
    bg.rotation.y = bar.angle;

    const pylonH = Math.max(1.1, bar.cy - (bar.baseY ?? bar.cy - 0.7) + 0.35);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.68, pylonH, 16),
      hubMat
    );
    hub.position.y = -pylonH * 0.5 + 0.25;
    hub.castShadow = true;
    bg.add(hub);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.52, 14, 10), hubCapMat);
    cap.position.y = 0.28;
    cap.scale.y = 0.6;
    bg.add(cap);

    const barGeo = new THREE.CylinderGeometry(bar.radius, bar.radius, bar.length, 16);
    barGeo.rotateZ(Math.PI / 2);
    const barMesh = new THREE.Mesh(barGeo, bar.isHighBar ? highBarMat : lowBarMat);
    barMesh.castShadow = true;
    bg.add(barMesh);

    const tipGeo = new THREE.SphereGeometry(bar.radius * 1.18, 12, 10);
    for (const sgn of [-1, 1]) {
      const tip = new THREE.Mesh(tipGeo, barTipMat);
      tip.position.set(sgn * (bar.length * 0.5), 0, 0);
      bg.add(tip);
    }

    scene.add(bg);
    spinningBarMeshes.set(bar.id, bg);
  }

  // =========================================================================
  // 10. SWINGING PENDULUMS (振り子)
  // =========================================================================
  const pendulumMeshes = new Map<string, THREE.Group>();
  const pendPostMat = new THREE.MeshLambertMaterial({ color: 0xe6f4ff });
  const pendArmMat = new THREE.MeshLambertMaterial({ color: 0x2a3c58 });
  const pendBobMat = new THREE.MeshLambertMaterial({
    color: 0xff5e2b,
    emissive: 0xff3d00,
    emissiveIntensity: 0.28,
  });
  const pendBandMat = new THREE.MeshLambertMaterial({
    color: 0xffe04d,
    emissive: 0xffb800,
    emissiveIntensity: 0.4,
  });

  for (const pend of course.pendulums) {
    const postH = pend.pivotY - pend.baseY;
    const halfSpan = pend.frameWidth * 0.5;
    for (const sgn of [-1, 1]) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.3, postH, 10),
        pendPostMat
      );
      post.position.set(pend.pivotX + sgn * halfSpan, pend.baseY + postH * 0.5, pend.pivotZ);
      scene.add(post);
    }
    const crossBar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, pend.frameWidth + 0.5, 10),
      pendPostMat
    );
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(pend.pivotX, pend.pivotY, pend.pivotZ);
    scene.add(crossBar);

    const pivotGroup = new THREE.Group();
    pivotGroup.position.set(pend.pivotX, pend.pivotY, pend.pivotZ);
    pivotGroup.rotation.z = pend.angle;

    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, pend.armLength, 10),
      pendArmMat
    );
    arm.position.y = -pend.armLength * 0.5;
    pivotGroup.add(arm);

    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(pend.bobRadius, 18, 14),
      pendBobMat
    );
    bob.position.y = -pend.armLength;
    bob.castShadow = true;
    pivotGroup.add(bob);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(pend.bobRadius * 0.96, 0.14, 8, 20),
      pendBandMat
    );
    band.position.y = -pend.armLength;
    pivotGroup.add(band);

    scene.add(pivotGroup);
    pendulumMeshes.set(pend.id, pivotGroup);
  }

  // =========================================================================
  // 11. ROTATING SKY-BRIDGE PLATFORMS (回転橋)
  // =========================================================================
  const rotPlatMeshes = new Map<string, THREE.Group>();
  const rotHubMat = new THREE.MeshLambertMaterial({
    color: 0xff9a2e,
    emissive: 0xff6a00,
    emissiveIntensity: 0.25,
  });

  for (const rp of course.rotatingPlatforms) {
    const rg = new THREE.Group();
    rg.position.set(rp.cx, rp.topY, rp.cz);
    rg.rotation.y = rp.angle;

    const deckTex = roofTex.clone();
    deckTex.needsUpdate = true;
    deckTex.repeat.set(Math.max(1, rp.length / 3.2), Math.max(1, rp.width / 3.2));
    const deckMat = new THREE.MeshLambertMaterial({
      map: deckTex,
      color: 0xe6ffff,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const railMat = new THREE.MeshLambertMaterial({
      color: 0xff9a2e,
      emissive: 0xff6a00,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 1.0,
      depthWrite: true,
    });
    const tipGlowMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
    });

    const deck = new THREE.Mesh(
      createRoundedSlabGeometry(rp.length, rp.thickness, rp.width, 1.2),
      deckMat
    );
    deck.receiveShadow = true;
    deck.castShadow = true;
    rg.add(deck);

    const railGeo = new THREE.BoxGeometry(rp.length - 1.4, 0.24, 0.24);
    for (const sgn of [-1, 1]) {
      const rail = new THREE.Mesh(railGeo, railMat);
      rail.position.set(0, -0.16, sgn * (rp.width * 0.5 + 0.04));
      rg.add(rail);
    }

    const tipGeo = new THREE.BoxGeometry(0.42, 0.22, rp.width - 0.6);
    for (const sgn of [-1, 1]) {
      const tip = new THREE.Mesh(tipGeo, tipGlowMat);
      tip.position.set(sgn * (rp.length * 0.5 - 0.45), -0.06, 0);
      rg.add(tip);
    }

    const centerHub = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 1.2, 16), rotHubMat);
    centerHub.position.y = -rp.thickness - 0.6;
    rg.add(centerHub);

    scene.add(rg);
    rotPlatMeshes.set(rp.id, rg);

    const halfSpan = rp.length * 0.5;
    floorOccluders.push({
      id: rp.id,
      section: rp.section,
      minX: rp.cx - halfSpan,
      maxX: rp.cx + halfSpan,
      minY: rp.topY - rp.thickness - 0.2,
      maxY: rp.topY + 0.1,
      minZ: rp.cz - halfSpan,
      maxZ: rp.cz + halfSpan,
      materials: [deckMat, railMat, tipGlowMat],
      currentOpacity: 1.0,
    });
  }

  // =========================================================================
  // 12. SPRING JUMP PADS (ばね床 + 高空ジャンプ台)
  // =========================================================================
  const jumpPadRings: THREE.Mesh[] = [];
  const padBaseMat = new THREE.MeshLambertMaterial({ color: 0xff8c1a });
  const padTopMat = new THREE.MeshLambertMaterial({
    color: 0x16e0e0,
    emissive: 0x00c8d8,
    emissiveIntensity: 0.55,
  });
  const padRingMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
  });
  const skyPadBaseMat = new THREE.MeshLambertMaterial({
    color: 0xffd700,
    emissive: 0xff9800,
    emissiveIntensity: 0.52,
  });
  const skyPadTopMat = new THREE.MeshLambertMaterial({
    color: 0xff5fa8,
    emissive: 0xff2a88,
    emissiveIntensity: 0.72,
  });
  const skyPadFinalTopMat = new THREE.MeshLambertMaterial({
    color: 0xffe45e,
    emissive: 0xff3b9a,
    emissiveIntensity: 0.88,
  });
  const skyPadCrystalMat = new THREE.MeshLambertMaterial({
    color: 0xfff0a0,
    emissive: 0xffb800,
    emissiveIntensity: 0.65,
  });
  const skyPadHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffe870,
    side: THREE.DoubleSide,
  });

  for (const pad of course.jumpPads) {
    const g = new THREE.Group();
    g.position.set(pad.x, pad.y, pad.z);

    const isSky = Boolean(pad.isSkyPad);
    const isFinal = Boolean(pad.isFinalSkyPad);

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius, pad.radius * 1.12, isSky ? 0.36 : 0.26, 24),
      isSky ? skyPadBaseMat : padBaseMat
    );
    base.position.y = isSky ? 0.08 : 0.13;
    g.add(base);

    const top = new THREE.Mesh(
      new THREE.CylinderGeometry(pad.radius * 0.84, pad.radius * 0.84, 0.18, 24),
      isFinal ? skyPadFinalTopMat : isSky ? skyPadTopMat : padTopMat
    );
    top.position.y = isSky ? 0.28 : 0.28;
    g.add(top);

    if (isSky && pad.y > course.floorHeights[4] + 0.5) {
      // Glowing crystal thruster underside so floating sky jump pads look iconic from below!
      const crystal = new THREE.Mesh(
        new THREE.ConeGeometry(pad.radius * 0.78, 1.35, 16),
        skyPadCrystalMat
      );
      crystal.rotation.x = Math.PI;
      crystal.position.y = -0.78;
      g.add(crystal);

      // Outer golden ring trim
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(pad.radius * 1.05, isFinal ? 0.22 : 0.14, 10, 28),
        skyPadBaseMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.12;
      g.add(rim);
    }

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(pad.radius * 0.62, pad.radius * (isFinal ? 1.08 : 0.92), 24),
      isSky ? skyPadHaloMat : padRingMat
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.38;
    halo.userData.baseY = 0.38;
    halo.userData.phase = (pad.x + pad.z) * 0.25;
    g.add(halo);
    jumpPadRings.push(halo);

    scene.add(g);
  }

  // =========================================================================
  // 12.5 GIANT GLOWING HEART RING (z = -465m), GOLDEN GUIDE PARTICLES & CELEBRATION VFX
  // =========================================================================
  const hr = course.heartRing;
  const heartGroup = new THREE.Group();
  heartGroup.position.set(hr.x, hr.y, hr.z);

  // Build smooth parametric heart curve in XY plane
  const heartPts: THREE.Vector3[] = [];
  const heartSamples = 64;
  const heartScale = 0.48;
  for (let i = 0; i < heartSamples; i++) {
    const t = (i / heartSamples) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * heartScale;
    const hy =
      (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) *
      heartScale +
      0.85;
    heartPts.push(new THREE.Vector3(hx, hy, 0));
  }
  const heartCurve = new THREE.CatmullRomCurve3(heartPts, true);
  const heartTubeGeo = new THREE.TubeGeometry(heartCurve, 96, 0.72, 12, true);
  const heartMat = new THREE.MeshLambertMaterial({
    color: 0xff5fa8,
    emissive: 0xff1e8a,
    emissiveIntensity: 0.95,
  });
  const heartMesh = new THREE.Mesh(heartTubeGeo, heartMat);
  heartGroup.add(heartMesh);

  // Outer golden accent heart halo
  const heartOuterPts = heartPts.map((v) => new THREE.Vector3(v.x * 1.12, v.y * 1.12, 0));
  const heartOuterCurve = new THREE.CatmullRomCurve3(heartOuterPts, true);
  const heartOuterGeo = new THREE.TubeGeometry(heartOuterCurve, 84, 0.26, 10, true);
  const heartGoldMat = new THREE.MeshLambertMaterial({
    color: 0xffe866,
    emissive: 0xffb800,
    emissiveIntensity: 0.9,
  });
  const heartOuterMesh = new THREE.Mesh(heartOuterGeo, heartGoldMat);
  heartGroup.add(heartOuterMesh);

  // Shimmering translucent inner heart portal veil so the heart silhouette reads clearly from far away!
  const heartShape = new THREE.Shape();
  heartPts.forEach((v, idx) => {
    if (idx === 0) heartShape.moveTo(v.x * 0.92, v.y * 0.92);
    else heartShape.lineTo(v.x * 0.92, v.y * 0.92);
  });
  heartShape.closePath();
  const heartVeilMat = new THREE.MeshBasicMaterial({
    color: 0xff85c8,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const heartVeil = new THREE.Mesh(new THREE.ShapeGeometry(heartShape), heartVeilMat);
  heartGroup.add(heartVeil);
  scene.add(heartGroup);

  // Golden parabolic guide particles leading along every sky-pad arc right through the Heart Ring!
  interface GuideOrb {
    mesh: THREE.Mesh;
    arcIdx: number;
    baseFrac: number;
    isHeartArc: boolean;
  }
  const guideOrbs: GuideOrb[] = [];
  const guideGroup = new THREE.Group();
  const guideOrbGeo = new THREE.OctahedronGeometry(0.36, 0);
  const guideGoldMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
  const guidePinkGoldMat = new THREE.MeshBasicMaterial({ color: 0xffd27a });

  course.skyGuideArcs.forEach((arc, arcIdx) => {
    const count = arc.isHeartArc ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(guideOrbGeo, arc.isHeartArc ? guidePinkGoldMat : guideGoldMat);
      guideGroup.add(m);
      guideOrbs.push({
        mesh: m,
        arcIdx,
        baseFrac: i / count,
        isHeartArc: Boolean(arc.isHeartArc),
      });
    }
  });
  scene.add(guideGroup);

  // Pre-warmed 3D Heart Celebration Particle Burst (zero runtime allocations / shader recompiles!)
  interface CelebParticle {
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rotSpeed: number;
    life: number;
    maxLife: number;
  }
  const celebParticles: CelebParticle[] = [];
  const celebGroup = new THREE.Group();
  const celebGeo = new THREE.OctahedronGeometry(0.45, 0);
  const celebColors = [0xff4fa3, 0xffe04d, 0x00f0ff, 0xffffff, 0xff8c24];
  const celebMats = celebColors.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  for (let i = 0; i < 64; i++) {
    const mesh = new THREE.Mesh(celebGeo, celebMats[i % celebMats.length]);
    mesh.visible = false;
    celebGroup.add(mesh);
    celebParticles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      rotSpeed: 0,
      life: 0,
      maxLife: 1.6,
    });
  }
  scene.add(celebGroup);

  const triggerHeartCelebration = (x: number, y: number, z: number) => {
    for (let i = 0; i < celebParticles.length; i++) {
      const cp = celebParticles[i];
      const angle = (i / celebParticles.length) * Math.PI * 2 + (i % 5) * 0.23;
      const elev = ((i % 9) - 4) * 0.24;
      const speed = 10 + (i % 7) * 2.8;
      cp.mesh.position.set(x, y + 1.0, z);
      cp.mesh.visible = true;
      cp.mesh.scale.setScalar(1.1 + (i % 4) * 0.32);
      cp.vx = Math.cos(angle) * Math.cos(elev) * speed;
      cp.vy = Math.sin(elev) * speed + 7.5;
      cp.vz = Math.sin(angle) * Math.cos(elev) * speed - 6.0;
      cp.rotSpeed = 5.0 + (i % 6) * 1.4;
      cp.maxLife = 1.4 + (i % 5) * 0.25;
      cp.life = cp.maxLife;
    }
  };

  const updateSkyEffects = (worldTime: number, dt: number, heartCleared: boolean) => {
    // Gentle pulse on the giant glowing Heart Ring
    const pulse = 1.0 + Math.sin(worldTime * 3.4) * 0.032;
    heartGroup.scale.set(pulse, pulse, 1.0);
    if (heartCleared) {
      heartMat.color.setHex(0xffe870);
      heartMat.emissive.setHex(0xffb800);
      heartMat.emissiveIntensity = 1.15 + Math.sin(worldTime * 10.0) * 0.2;
      heartVeilMat.color.setHex(0xfff080);
      heartVeilMat.opacity = 0.28;
    } else {
      heartMat.color.setHex(0xff5fa8);
      heartMat.emissive.setHex(0xff1e8a);
      heartMat.emissiveIntensity = 0.92 + Math.sin(worldTime * 4.5) * 0.14;
      heartVeilMat.color.setHex(0xff85c8);
      heartVeilMat.opacity = 0.15 + Math.sin(worldTime * 3.2) * 0.04;
    }

    // Flow golden guide particles along the exact physics parabolas (v_fwd = 16 m/s, g = 26 m/s²)
    for (const orb of guideOrbs) {
      const arc = course.skyGuideArcs[orb.arcIdx];
      const flowSpeed = orb.isHeartArc ? 0.34 : 0.42;
      const frac = (orb.baseFrac + worldTime * flowSpeed) % 1.0;
      const t = frac * arc.duration;
      const gx = arc.fromX;
      const gy = arc.fromY + arc.launchVy * t - 13.0 * t * t - 0.217 * t;
      const gz = arc.fromZ - 16.0 * t;
      orb.mesh.position.set(gx, gy + 0.5, gz);
      orb.mesh.rotation.y = worldTime * 3.2 + orb.baseFrac * 6.28;
      orb.mesh.rotation.x = worldTime * 2.1;
      const sc = (orb.isHeartArc ? 1.18 : 0.92) * (0.75 + 0.35 * Math.sin(frac * Math.PI));
      orb.mesh.scale.setScalar(sc);
    }

    // Update celebration burst particles
    for (const cp of celebParticles) {
      if (cp.life <= 0) continue;
      cp.life -= dt;
      if (cp.life <= 0) {
        cp.mesh.visible = false;
        continue;
      }
      cp.vy -= 14.0 * dt;
      cp.mesh.position.x += cp.vx * dt;
      cp.mesh.position.y += cp.vy * dt;
      cp.mesh.position.z += cp.vz * dt;
      cp.mesh.rotation.x += cp.rotSpeed * dt;
      cp.mesh.rotation.y += cp.rotSpeed * 0.8 * dt;
      const fade = Math.max(0.01, cp.life / cp.maxLife);
      cp.mesh.scale.setScalar(fade * 1.35);
    }
  };

  // =========================================================================
  // 13. GRAND 5-LAYER PARALLEL GOAL LINE GATE (z = course.goalZ)
  // =========================================================================
  buildParallelGoalGate(scene, course, checkerTex, goalBeacons);

  // =========================================================================
  // 14. MOVING LIFTS & CHECKPOINT RINGS (kept for interface compatibility)
  // =========================================================================
  const liftMeshes = new Map<string, THREE.Group>();
  const checkpointRings = new Map<number, THREE.Mesh>();

  // =========================================================================
  // 15. WHITE GUIDE ARROWS & 3D SIGNBOARDS
  // =========================================================================
  const arrowsGroup = new THREE.Group();
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(0, 0.92);
  arrowShape.lineTo(0.78, -0.18);
  arrowShape.lineTo(0.32, -0.18);
  arrowShape.lineTo(0.32, -0.78);
  arrowShape.lineTo(-0.32, -0.78);
  arrowShape.lineTo(-0.32, -0.18);
  arrowShape.lineTo(-0.78, -0.18);
  arrowShape.closePath();

  const arrowGeo = new THREE.ExtrudeGeometry(arrowShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  arrowGeo.rotateX(-Math.PI / 2);
  arrowGeo.center();

  const whiteArrowMat = new THREE.MeshLambertMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.72,
  });

  for (const a of course.arrows) {
    const mesh = new THREE.Mesh(arrowGeo, whiteArrowMat);
    mesh.position.set(a.x, a.y, a.z);
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = a.yaw;
    mesh.rotation.x = a.pitch ?? 0.2;
    mesh.userData.baseY = a.y;
    mesh.userData.phase = (a.x + a.z) * 0.2;
    arrowsGroup.add(mesh);
  }
  scene.add(arrowsGroup);

  const signGeo = new THREE.PlaneGeometry(4.8, 1.45);
  for (const s of course.altitudeSigns) {
    const text = s.label ?? `▲ ${s.altitude.toFixed(0)}m`;
    const isGoalSign = text.includes('ゴール') || text.includes('5F') || text.includes('ハート');
    const tex = createAltitudeSignTexture(text, isGoalSign);
    textures.push(tex);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE.DoubleSide,
    });
    const board = new THREE.Mesh(signGeo, mat);
    board.position.set(s.x, s.y + 0.9, s.z);
    board.rotation.y = s.yaw ?? 0;
    scene.add(board);
  }

  // =========================================================================
  // 16. COLORFUL PORT TOWN SCENERY ALONG THE STRAIGHT-LINE COURSE
  // =========================================================================
  buildPortTownScenery(scene);

  return {
    oceanUniforms,
    cloudsGroup,
    arrowsGroup,
    checkpointRings,
    liftMeshes,
    spinningBarMeshes,
    pendulumMeshes,
    rotPlatMeshes,
    slidingPlatMeshes,
    rotDiscMeshes,
    bumperMeshes,
    floorOccluders,
    jumpPadRings,
    goalBeacons,
    textures,
    updateSkyEffects,
    triggerHeartCelebration,
  };
}

function buildParallelGoalGate(
  scene: THREE.Scene,
  course: CourseData,
  checkerTex: THREE.CanvasTexture,
  beacons: THREE.Mesh[]
): void {
  const gz = course.goalZ;
  const towerMat = new THREE.MeshLambertMaterial({
    color: 0xffd700,
    emissive: 0xff9a00,
    emissiveIntensity: 0.42,
  });
  const checkerMat = new THREE.MeshBasicMaterial({
    map: checkerTex,
    side: THREE.DoubleSide,
  });
  const layerColors = [0xff9a2e, 0x16d4d4, 0xffae38, 0x20c997, 0xffd700];

  // Twin towering finish pylons framing all 5 layers (1.5x wider: ±19.8m)!
  for (const tx of [-19.8, 19.8]) {
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 38, 16), towerMat);
    tower.position.set(tx, 24.0, gz);
    scene.add(tower);

    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffe04d,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 1.6, 26, 14, 1, true),
      beaconMat
    );
    beacon.position.set(tx, 54.0, gz);
    scene.add(beacon);
    beacons.push(beacon);
  }

  // Top crown arch connecting the twin towers above 5F (1.5x wider!)
  const crown = new THREE.Mesh(new THREE.TorusGeometry(19.8, 0.56, 12, 36, Math.PI), towerMat);
  crown.position.set(0, 42.0, gz);
  scene.add(crown);

  // Per-floor finish line stripe + overhead banner on all 5 layers (1.5x wider!)
  const deckWidths = [35.4, 32.4, 29.4, 26.4, 23.4];
  course.floorHeights.forEach((fy, idx) => {
    const w = deckWidths[idx] ?? 27;
    const lineStrip = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.0), checkerMat);
    lineStrip.rotation.x = -Math.PI / 2;
    lineStrip.position.set(0, fy + 0.04, gz);
    scene.add(lineStrip);

    const barMat = new THREE.MeshLambertMaterial({
      color: layerColors[idx],
      emissive: layerColors[idx],
      emissiveIntensity: 0.45,
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(39.6, 0.46, 0.46), barMat);
    beam.position.set(0, fy + 3.7, gz);
    scene.add(beam);
  });
}

function buildPortTownScenery(scene: THREE.Scene): void {
  const palette = [
    0xffb59e,
    0xffe399,
    0xa8e6cf,
    0xffd1dc,
    0xfff3e0,
    0xb5d8ff,
    0xf5cba7,
  ];
  const roofPalette = [0xd95f36, 0x2d7dd2, 0xe88b2a, 0x3b9b7e];

  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Colorful port town buildings lining BOTH sides of the 480m straight course (pushed out for 1.5x width)!
  for (let i = 0; i < 136; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (42 + rand() * 78);
    const bz = 32 - rand() * 580;
    const bw = 8 + rand() * 12;
    const bd = 8 + rand() * 12;
    const bh = 12 + rand() * 26;

    const col = palette[Math.floor(rand() * palette.length)];
    const rCol = roofPalette[Math.floor(rand() * roofPalette.length)];
    const b = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      new THREE.MeshLambertMaterial({ color: col })
    );
    b.position.set(bx, -16 + bh * 0.5, bz);
    scene.add(b);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(bw, bd) * 0.72, 3.4, 4),
      new THREE.MeshLambertMaterial({ color: rCol })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(bx, -16 + bh + 1.7, bz);
    scene.add(roof);
  }

  // Harbor breakwater & red-and-white lighthouse near the 480m goal horizon
  const quayMat = new THREE.MeshLambertMaterial({ color: 0xe6dfd3 });
  const breakwater = new THREE.Mesh(new THREE.BoxGeometry(95, 3.5, 6), quayMat);
  breakwater.position.set(-84, -14.8, -516);
  scene.add(breakwater);

  const lhBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 3.1, 19, 14),
    new THREE.MeshLambertMaterial({ color: 0xffffff })
  );
  lhBase.position.set(-46, -4.5, -516);
  scene.add(lhBase);
  const lhCap = new THREE.Mesh(
    new THREE.CylinderGeometry(2.3, 2.3, 4.2, 14),
    new THREE.MeshLambertMaterial({ color: 0xe63946 })
  );
  lhCap.position.set(-46, 6.2, -516);
  scene.add(lhCap);

  // Sailboats on the sparkling blue ocean along the 480m corridor
  const hullMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const sailMat = new THREE.MeshLambertMaterial({ color: 0xfff8ee, side: THREE.DoubleSide });
  const boatCoords: Array<[number, number]> = [
    [-82, -45],
    [88, -85],
    [-94, -165],
    [98, -225],
    [-88, -310],
    [92, -370],
    [-80, -450],
    [62, -530],
    [-34, -555],
  ];
  for (const [bx, bz] of boatCoords) {
    const boat = new THREE.Group();
    boat.position.set(bx, -15.4, bz);
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.2, 6.6), hullMat);
    boat.add(hull);
    const sail = new THREE.Mesh(new THREE.ConeGeometry(2.5, 7.8, 3), sailMat);
    sail.position.set(0, 4.4, 0);
    boat.add(sail);
    scene.add(boat);
  }
}
