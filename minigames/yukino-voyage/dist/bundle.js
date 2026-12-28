// src/main.ts
import * as THREE4 from "three";

// src/world.ts
import * as THREE2 from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

// src/waterShader.ts
import * as THREE from "three";
function createSummerSkyDome() {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const uniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color("#1478cc") },
    uMid: { value: new THREE.Color("#57c2f4") },
    uHorizon: { value: new THREE.Color("#d2f4ff") },
    uSunDir: { value: new THREE.Vector3(0.38, 0.44, -0.81).normalize() }
  };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.26, h));
        col = mix(col, uZenith, smoothstep(0.20, 0.85, h));

        // Soft distant horizon cloud bands for 360-degree orientation cues
        if (d.y > 0.03) {
          vec2 skyUv = d.xz / (d.y + 0.18) * 1.45 + vec2(uTime * 0.012, uTime * 0.006);
          float n = noise(skyUv) * 0.62 + noise(skyUv * 2.3 + 4.1) * 0.38;
          float cloudBand = smoothstep(0.56, 0.78, n) * smoothstep(0.03, 0.18, d.y) * (1.0 - smoothstep(0.45, 0.82, d.y));
          col = mix(col, vec3(0.98, 0.995, 1.0), cloudBand * 0.42);
        }

        // Bright summer sun glow
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.96, 0.82) * pow(sunDot, 22.0) * 0.52;
        col += vec3(1.0, 0.99, 0.92) * smoothstep(0.994, 0.999, sunDot) * 0.85;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
var OCEAN_SIZE = 440;
var OCEAN_SEGMENTS = 140;
var OCEAN_GRID_STEP = OCEAN_SIZE / OCEAN_SEGMENTS;
function createOceanSurface() {
  const geo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, OCEAN_SEGMENTS, OCEAN_SEGMENTS);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
    uDeepColor: { value: new THREE.Color("#044b70") },
    uShallowColor: { value: new THREE.Color("#0f9cb5") },
    uFoamColor: { value: new THREE.Color("#ecfdff") },
    uSunDir: { value: new THREE.Vector3(0.38, 0.52, -0.76).normalize() }
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWaveH;

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wx = wp.x;
        float wz = wp.z;

        float w1 = sin(wx * 0.16 + wz * 0.14 + uTime * 1.9) * 0.36;
        float w2 = cos(wx * 0.29 - wz * 0.25 + uTime * 1.45) * 0.24;
        float w3 = sin((wx * 0.55 - wz * 0.42) * 0.21 - uTime * 1.25) * 0.16;
        float h = w1 + w2 + w3;

        wp.y += h;
        vWaveH = h;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uPlayerPos;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFoamColor;
      uniform vec3 uSunDir;
      varying vec3 vWorldPos;
      varying float vWaveH;

      float waveRipple(vec2 p) {
        float a = sin(p.x * 0.55 + p.y * 0.35 + uTime * 1.6);
        float b = cos(p.x * 0.38 - p.y * 0.62 - uTime * 1.25);
        return (a * b) * 0.5 + 0.5;
      }

      void main() {
        // Crisp low-poly faceted normal
        vec3 dx = dFdx(vWorldPos);
        vec3 dy = dFdy(vWorldPos);
        vec3 N = normalize(cross(dx, dy));

        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uSunDir), 0.0);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);

        float crest = smoothstep(-0.48, 0.52, vWaveH);
        vec3 baseCol = mix(uDeepColor, uShallowColor, crest * 0.84 + 0.14);
        baseCol = mix(baseCol, vec3(0.38, 0.88, 0.96), fresnel * 0.36);

        // World-space foam streaks & sparkling whitecaps for crisp speed perception
        float ripple = waveRipple(vWorldPos.xz);
        float whitecap = smoothstep(0.45, 0.72, vWaveH) * 0.46 + smoothstep(0.84, 0.97, ripple) * smoothstep(0.15, 0.6, vWaveH) * 0.26;

        // Crisp sun specular shimmer across angled low-poly wave facets
        vec3 H = normalize(uSunDir + V);
        float spec = pow(max(dot(N, H), 0.0), 54.0);
        float broadSpec = pow(max(dot(N, H), 0.0), 12.0) * 0.20;

        vec3 col = baseCol * (0.78 + 0.38 * ndl);
        col += vec3(0.98, 0.99, 0.95) * (spec * 1.12 + broadSpec);
        col = mix(col, uFoamColor, clamp(whitecap, 0.0, 0.65));

        // 360-degree horizon atmospheric blend centered around player
        float dist = length(vWorldPos.xz - uPlayerPos.xz);
        float fogT = smoothstep(125.0, 255.0, dist);
        col = mix(col, vec3(0.78, 0.94, 1.0), fogT);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -0.35, 0);
  return { mesh, uniforms };
}

// src/world.ts
function createBroadsideArcMesh(side, innerRadius, outerRadius) {
  const group = new THREE2.Group();
  const centerAngle = side === 1 ? 0 : Math.PI;
  const halfAngle = Math.PI / 4;
  const startAngle = centerAngle - halfAngle;
  const sweep = halfAngle * 2;
  const fillGeo = new THREE2.RingGeometry(innerRadius, outerRadius, 28, 1, startAngle, sweep);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE2.MeshBasicMaterial({
    color: 10285311,
    transparent: true,
    opacity: 0.22,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const fillMesh = new THREE2.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.16;
  const rimGeo = new THREE2.RingGeometry(outerRadius - 0.65, outerRadius, 28, 1, startAngle, sweep);
  rimGeo.rotateX(-Math.PI / 2);
  const rimMat = new THREE2.MeshBasicMaterial({
    color: 13695487,
    transparent: true,
    opacity: 0.58,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const rimMesh = new THREE2.Mesh(rimGeo, rimMat);
  rimMesh.position.y = 0.18;
  const linePts = [];
  for (const ang of [startAngle, startAngle + sweep]) {
    const cx = Math.cos(ang);
    const cz = -Math.sin(ang);
    linePts.push(new THREE2.Vector3(cx * innerRadius, 0.2, cz * innerRadius));
    linePts.push(new THREE2.Vector3(cx * outerRadius, 0.2, cz * outerRadius));
  }
  const lineGeo = new THREE2.BufferGeometry().setFromPoints(linePts);
  const lineMat = new THREE2.LineBasicMaterial({
    color: 13170943,
    transparent: true,
    opacity: 0.65,
    depthWrite: false
  });
  const borderLines = new THREE2.LineSegments(lineGeo, lineMat);
  group.add(fillMesh, rimMesh, borderLines);
  return { group, fillMat, rimMat };
}
function createEnemyTelegraphMesh(length, halfWidth) {
  const group = new THREE2.Group();
  const shape = new THREE2.Shape();
  shape.moveTo(-halfWidth * 0.45, 0);
  shape.lineTo(halfWidth * 0.45, 0);
  shape.lineTo(halfWidth, length);
  shape.lineTo(-halfWidth, length);
  shape.closePath();
  const laneGeo = new THREE2.ShapeGeometry(shape);
  laneGeo.rotateX(Math.PI / 2);
  const laneMat = new THREE2.MeshBasicMaterial({
    color: 16722731,
    transparent: true,
    opacity: 0.22,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const laneMesh = new THREE2.Mesh(laneGeo, laneMat);
  laneMesh.position.y = 0.16;
  const fillMat = new THREE2.MeshBasicMaterial({
    color: 16729413,
    transparent: true,
    opacity: 0.45,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const fillMesh = new THREE2.Mesh(laneGeo, fillMat);
  fillMesh.position.y = 0.18;
  fillMesh.scale.set(1, 1, 0.05);
  const ringGeo = new THREE2.RingGeometry(halfWidth * 0.72, halfWidth * 0.95, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE2.MeshBasicMaterial({
    color: 16726843,
    transparent: true,
    opacity: 0.88,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const ringMesh = new THREE2.Mesh(ringGeo, ringMat);
  ringMesh.position.set(0, 0.2, length);
  group.add(laneMesh, fillMesh, ringMesh);
  return { group, fillMesh, ringMesh };
}
function createLockRingMesh(colorHex) {
  const geo = new THREE2.RingGeometry(2.3, 2.9, 24);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE2.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.88,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const mesh = new THREE2.Mesh(geo, mat);
  mesh.position.y = 0.22;
  mesh.visible = false;
  return mesh;
}
function createKrakenTentaclesRig() {
  const group = new THREE2.Group();
  const arms = [];
  const bodyMat = new THREE2.MeshStandardMaterial({
    color: new THREE2.Color(0.46, 0.12, 0.34),
    roughness: 0.58,
    metalness: 0.08,
    flatShading: true
  });
  const darkMat = new THREE2.MeshStandardMaterial({
    color: new THREE2.Color(0.28, 0.07, 0.24),
    roughness: 0.65,
    metalness: 0.05,
    flatShading: true
  });
  const suckerMat = new THREE2.MeshStandardMaterial({
    color: new THREE2.Color(0.88, 0.45, 0.62),
    roughness: 0.55,
    metalness: 0,
    flatShading: true
  });
  const seg1Geo = new THREE2.CylinderGeometry(0.62, 0.95, 3.6, 7);
  seg1Geo.translate(0, 1.8, 0);
  const seg2Geo = new THREE2.CylinderGeometry(0.42, 0.62, 3.3, 7);
  seg2Geo.translate(0, 1.65, 0);
  const seg3Geo = new THREE2.ConeGeometry(0.42, 3, 6);
  seg3Geo.translate(0, 1.5, 0);
  const suckerGeo = new THREE2.SphereGeometry(0.22, 6, 5);
  const layout = [
    { side: -1, index: 0, angleFromSide: -0.32, offsetZ: -0.6, scale: 0.92 },
    { side: -1, index: 1, angleFromSide: 0.08, offsetZ: 0.7, scale: 1.02 },
    { side: -1, index: 2, angleFromSide: 0.46, offsetZ: 2, scale: 0.88 },
    { side: 1, index: 0, angleFromSide: -0.32, offsetZ: -0.6, scale: 0.92 },
    { side: 1, index: 1, angleFromSide: 0.08, offsetZ: 0.7, scale: 1.02 },
    { side: 1, index: 2, angleFromSide: 0.46, offsetZ: 2, scale: 0.88 }
  ];
  for (const cfg of layout) {
    const basePivot = new THREE2.Group();
    basePivot.position.set(cfg.side * 3.5, 0.35, cfg.offsetZ);
    const baseYaw = cfg.side === 1 ? -cfg.angleFromSide : Math.PI + cfg.angleFromSide;
    basePivot.rotation.y = baseYaw;
    basePivot.scale.setScalar(cfg.scale);
    const seg1 = new THREE2.Mesh(seg1Geo, bodyMat);
    basePivot.add(seg1);
    for (let s = 0; s < 3; s++) {
      const sk = new THREE2.Mesh(suckerGeo, suckerMat);
      sk.position.set(0.58 - s * 0.08, 0.9 + s * 0.95, 0);
      basePivot.add(sk);
    }
    const midPivot = new THREE2.Group();
    midPivot.position.set(0, 3.45, 0);
    const seg2 = new THREE2.Mesh(seg2Geo, darkMat);
    midPivot.add(seg2);
    for (let s = 0; s < 2; s++) {
      const sk = new THREE2.Mesh(suckerGeo, suckerMat);
      sk.position.set(0.42 - s * 0.06, 0.8 + s * 1.1, 0);
      sk.scale.setScalar(0.82);
      midPivot.add(sk);
    }
    basePivot.add(midPivot);
    const tipPivot = new THREE2.Group();
    tipPivot.position.set(0, 3.15, 0);
    const seg3 = new THREE2.Mesh(seg3Geo, bodyMat);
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
      phase: cfg.index * 1.35 + (cfg.side > 0 ? 0.8 : 0)
    });
  }
  return { group, arms };
}
function createKrakenEyesRig() {
  const group = new THREE2.Group();
  const scleraMat = new THREE2.MeshStandardMaterial({
    color: 16770104,
    emissive: 16758784,
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.05
  });
  const pupilMat = new THREE2.MeshStandardMaterial({
    color: 525322,
    roughness: 0.12,
    metalness: 0.1
  });
  const glintMat = new THREE2.MeshBasicMaterial({
    color: 16777215
  });
  const browMat = new THREE2.MeshStandardMaterial({
    color: new THREE2.Color(0.24, 0.05, 0.2),
    roughness: 0.58,
    metalness: 0.05,
    flatShading: true
  });
  const scleraGeo = new THREE2.SphereGeometry(0.76, 14, 12);
  const pupilGeo = new THREE2.SphereGeometry(0.4, 12, 10);
  const glintGeo = new THREE2.SphereGeometry(0.11, 8, 6);
  const browGeo = new THREE2.BoxGeometry(1.5, 0.28, 0.58);
  for (const side of [-1, 1]) {
    const eyeGroup = new THREE2.Group();
    eyeGroup.position.set(side * 1.18, 4.65, -2.72);
    eyeGroup.rotation.y = -side * 0.22;
    const sclera = new THREE2.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(0.92, 1.08, 0.72);
    eyeGroup.add(sclera);
    const pupil = new THREE2.Mesh(pupilGeo, pupilMat);
    pupil.scale.set(0.62, 1.25, 0.44);
    pupil.position.set(0, 0, -0.5);
    eyeGroup.add(pupil);
    const glint = new THREE2.Mesh(glintGeo, glintMat);
    glint.position.set(-side * 0.12, 0.22, -0.66);
    eyeGroup.add(glint);
    const brow = new THREE2.Mesh(browGeo, browMat);
    brow.position.set(0, 0.72, -0.22);
    brow.rotation.z = side * 0.26;
    eyeGroup.add(brow);
    group.add(eyeGroup);
  }
  return group;
}
function createKrakenWarningCircleMesh(radius) {
  const group = new THREE2.Group();
  const outerRingGeo = new THREE2.RingGeometry(radius - 0.55, radius, 36);
  outerRingGeo.rotateX(-Math.PI / 2);
  const outerRingMat = new THREE2.MeshBasicMaterial({
    color: 16721986,
    transparent: true,
    opacity: 0.92,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const ringMesh = new THREE2.Mesh(outerRingGeo, outerRingMat);
  ringMesh.position.y = 0.22;
  const baseDiscGeo = new THREE2.CircleGeometry(radius, 36);
  baseDiscGeo.rotateX(-Math.PI / 2);
  const baseDiscMat = new THREE2.MeshBasicMaterial({
    color: 16719416,
    transparent: true,
    opacity: 0.18,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const baseDisc = new THREE2.Mesh(baseDiscGeo, baseDiscMat);
  baseDisc.position.y = 0.17;
  const fillGeo = new THREE2.CircleGeometry(radius, 36);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE2.MeshBasicMaterial({
    color: 16727122,
    transparent: true,
    opacity: 0.48,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  const fillMesh = new THREE2.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.2;
  fillMesh.scale.set(0.08, 1, 0.08);
  group.add(baseDisc, fillMesh, ringMesh);
  return { group, fillMesh, ringMesh };
}
function createCloudCluster() {
  const group = new THREE2.Group();
  const mat = new THREE2.MeshStandardMaterial({
    color: 16252159,
    roughness: 0.95,
    metalness: 0,
    emissive: 14217727,
    emissiveIntensity: 0.25,
    flatShading: true
  });
  const puffGeo = new THREE2.DodecahedronGeometry(1, 0);
  const offsets = [
    [0, 0, 0, 5.5, 2.5, 4],
    [-4.2, -0.4, 0.8, 3.8, 2, 3.2],
    [4.4, -0.3, -0.6, 4.1, 2.1, 3.3],
    [1.2, 1.1, 0.3, 3.4, 2.2, 2.9]
  ];
  for (const [x, y, z, sx, sy, sz] of offsets) {
    const m = new THREE2.Mesh(puffGeo, mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    group.add(m);
  }
  return group;
}
var WorldRenderer = class {
  renderer;
  scene;
  camera;
  sunLight;
  skyDome;
  skyUniforms;
  oceanMesh;
  oceanUniforms;
  models = {};
  canvas;
  resizeHandler;
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = new THREE2.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE2.SRGBColorSpace;
    this.renderer.toneMapping = THREE2.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE2.PCFShadowMap;
    this.scene = new THREE2.Scene();
    this.scene.background = new THREE2.Color("#8ee0ff");
    this.scene.fog = new THREE2.Fog("#c2f0ff", 110, 260);
    this.camera = new THREE2.PerspectiveCamera(56, 9 / 16, 0.5, 520);
    this.camera.position.set(0, 16.5, 27);
    this.camera.lookAt(0, 1.5, -6);
    const hemi = new THREE2.HemisphereLight("#daf6ff", "#0b5a75", 1.48);
    this.scene.add(hemi);
    this.sunLight = new THREE2.DirectionalLight("#fff8e3", 2.45);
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
    this.sunLight.shadow.bias = -8e-4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    const rimLight = new THREE2.DirectionalLight("#7ce0ff", 0.65);
    rimLight.position.set(-22, 16, 26);
    this.scene.add(rimLight);
    const sky = createSummerSkyDome();
    this.skyDome = sky.mesh;
    this.skyUniforms = sky.uniforms;
    this.scene.add(this.skyDome);
    const ocean = createOceanSurface();
    this.oceanMesh = ocean.mesh;
    this.oceanUniforms = ocean.uniforms;
    this.scene.add(this.oceanMesh);
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    this.resizeHandler = () => this.resize();
    window.addEventListener("resize", this.resizeHandler);
    this.resize();
  }
  /** Keeps the infinite ocean grid and sky dome centered around the player without vertex jitter. */
  syncEnvironmentToPlayer(px, pz, simTime) {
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
  resize() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const w = Math.max(1, parent.clientWidth);
    const h = Math.max(1, parent.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
  async loadModels() {
    const loader = new GLTFLoader();
    const entries = [
      ["player_ship", "assets/models/player_ship.glb"],
      ["enemy_ship", "assets/models/enemy_ship.glb"],
      ["boss_flagship", "assets/models/boss_flagship.glb"],
      ["boss_kraken", "assets/models/boss_kraken.glb"],
      ["treasure_chest", "assets/models/treasure_chest.glb"]
    ];
    await Promise.all(
      entries.map(async ([key, url]) => {
        const gltf = await loader.loadAsync(url);
        const root = gltf.scene;
        root.traverse((obj) => {
          if (obj instanceof THREE2.Mesh) {
            obj.castShadow = key !== "treasure_chest" && key !== "boss_kraken";
            obj.receiveShadow = false;
          }
        });
        this.models[key] = root;
      })
    );
    return this.models;
  }
  cloneModel(key) {
    const src = this.models[key];
    if (!src) {
      throw new Error(`Model not loaded: ${key}`);
    }
    return src.clone(true);
  }
  async warmup(deferredObjects) {
    const staging = new THREE2.Group();
    for (const obj of deferredObjects) {
      if (!obj.parent) staging.add(obj);
    }
    if (staging.children.length > 0) this.scene.add(staging);
    const saved = [];
    this.scene.traverse((obj) => {
      if (obj instanceof THREE2.Light || obj instanceof THREE2.Camera) return;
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
  render() {
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    window.removeEventListener("resize", this.resizeHandler);
    this.renderer.dispose();
  }
};

// src/game.ts
import * as THREE3 from "three";

// ../opt/pillowfort/web-kit/platform.ts
var HOST_STORAGE_TIMEOUT_MS = 2e3;
var timedOutStorages = /* @__PURE__ */ new WeakSet();
function getPillowfort() {
  return globalThis.pillowfort;
}
function callHostStorage(storage, fn) {
  if (timedOutStorages.has(storage)) {
    return Promise.reject(new Error("Host storage timed out"));
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      timedOutStorages.add(storage);
      console.warn(
        "[web-kit] host storage timed out; falling back to localStorage for this session."
      );
      reject(new Error("Host storage timed out"));
    }, HOST_STORAGE_TIMEOUT_MS);
    Promise.resolve().then(fn).then(
      (value) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          resolve(value);
        }
      },
      (err) => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(err);
        }
      }
    );
  });
}
function readLocalStorage(key, defaultValue) {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    if (raw === null || raw === void 0) return defaultValue;
    return JSON.parse(raw);
  } catch {
    return defaultValue;
  }
}
function writeLocalStorage(key, value) {
  try {
    if (value === void 0) {
      globalThis.localStorage?.removeItem(key);
      return;
    }
    const serialized = JSON.stringify(value);
    if (serialized !== void 0) {
      globalThis.localStorage?.setItem(key, serialized);
    }
  } catch {
  }
}
async function loadState(key, defaultValue) {
  const storage = getPillowfort()?.storage;
  if (storage?.get) {
    try {
      const value = await callHostStorage(
        storage,
        () => storage.get(key, defaultValue)
      );
      return value === null || value === void 0 ? defaultValue : value;
    } catch {
    }
  }
  return readLocalStorage(key, defaultValue);
}
async function saveState(key, value) {
  const storage = getPillowfort()?.storage;
  if (storage?.set) {
    try {
      return await callHostStorage(storage, () => storage.set(key, value));
    } catch {
    }
  }
  writeLocalStorage(key, value);
  return value;
}

// src/storage.ts
var STORAGE_KEY = "yukino_voyage_top5_v1";
var memoryFallback = [];
function sanitizeEntries(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const obj = item;
    const score = Number(obj.score);
    if (!Number.isFinite(score) || score < 0) continue;
    valid.push({
      id: typeof obj.id === "string" ? obj.id : `${Date.now()}_${Math.random()}`,
      score: Math.floor(score),
      sunk: Number.isFinite(Number(obj.sunk)) ? Math.max(0, Math.floor(Number(obj.sunk))) : 0,
      treasures: Number.isFinite(Number(obj.treasures)) ? Math.max(0, Math.floor(Number(obj.treasures))) : 0,
      bosses: Number.isFinite(Number(obj.bosses)) ? Math.max(0, Math.floor(Number(obj.bosses))) : 0,
      outcome: obj.outcome === "\u5236\u8987" || obj.outcome === "\u6C88\u6CA1" || obj.outcome === "\u5B8C\u8D70" ? obj.outcome : "\u5B8C\u8D70"
    });
  }
  valid.sort((a, b) => b.score - a.score);
  return valid.slice(0, 5);
}
function readLocalStorageSafe() {
  try {
    const text = window.localStorage?.getItem(STORAGE_KEY);
    if (!text) return null;
    return sanitizeEntries(JSON.parse(text));
  } catch {
    return null;
  }
}
function writeLocalStorageSafe(entries) {
  try {
    window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
  }
}
async function loadTop5() {
  try {
    const loaded = await loadState(STORAGE_KEY, []);
    const clean = sanitizeEntries(loaded);
    if (clean.length > 0) {
      memoryFallback = clean;
      writeLocalStorageSafe(clean);
      return clean;
    }
  } catch {
  }
  const local = readLocalStorageSafe();
  if (local && local.length > 0) {
    memoryFallback = local;
    return local;
  }
  return [...memoryFallback];
}
async function recordRunToTop5(entry) {
  const current = await loadTop5();
  const merged = sanitizeEntries([...current, entry]);
  memoryFallback = merged;
  writeLocalStorageSafe(merged);
  try {
    await saveState(STORAGE_KEY, merged);
  } catch {
  }
  return merged;
}

// src/game.ts
var BATTLE_DURATION = 90;
var BOSS_SPAWN_TIME_LEFT = 25;
var PLAYER_MAX_HP = 5;
var PLAYER_INVULN_TIME = 1.5;
var TURBO_DURATION = 2;
var TURBO_COOLDOWN = 6;
var CANNON_RELOAD = 0.48;
var FLAGSHIP_MAX_HP = 26;
var KRAKEN_MAX_HP = 24;
var KRAKEN_ATTACK_INTERVAL = 4;
var KRAKEN_WARNING_DURATION = 1.6;
var KRAKEN_SLAM_RADIUS = 6.2;
var PLAYER_CRUISE_SPEED = 14;
var PLAYER_BRAKE_SPEED = PLAYER_CRUISE_SPEED * 0.35;
var PLAYER_BRAKE_TURN_MULT = 1.45;
var PLAYER_TURN_RATE = 1.48;
var UTURN_DURATION = 0.8;
var UTURN_COOLDOWN = 3;
var PLAYER_CANNON_RANGE = 34 * 1.3;
var PLAYER_BROADSIDE_SPEED = 48;
var PLAYER_FRONT_SPEED = 50;
var PLAYER_PROJECTILE_LIFE = 1.8;
var PLAYER_PROJECTILE_MAX_DIST = PLAYER_CANNON_RANGE + 8;
var ENEMY_CANNON_RANGE = 30;
var FLAGSHIP_CANNON_RANGE = 36;
var COS_45 = Math.SQRT1_2;
var COS_25 = Math.cos(THREE3.MathUtils.degToRad(25));
var CAM_DIST_DEFAULT = 31.5;
var CAM_DIST_TURBO = 35;
var CAM_PITCH_DEFAULT = 0.43;
var CAM_PITCH_MIN = 0.2;
var CAM_PITCH_MAX = 1.12;
var CAM_YAW_RATE = 2.05;
var CAM_PITCH_RATE = 1.15;
var RADAR_RANGE = 68;
function wrapAngle(a) {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}
function forwardVec(yaw) {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}
function rightVec(yaw) {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}
var NavalGame = class {
  world;
  onHudUpdate;
  onGameOver;
  // Game state
  screen = "title";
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
  bannerText = "";
  bannerTimer = 0;
  tCrossBannerText = "";
  tCrossBannerTimer = 0;
  // Player ship state (free 360° XZ plane)
  playerGroup = new THREE3.Group();
  playerModel = null;
  playerArcGroup = new THREE3.Group();
  leftArcMats;
  rightArcMats;
  turboAuraMesh;
  playerX = 0;
  playerZ = 0;
  playerYaw = 0;
  playerSpeed = PLAYER_CRUISE_SPEED;
  playerRoll = 0;
  isBraking = false;
  // U-Turn state (1-tap smooth 180° over 0.8s, 3.0s cooldown)
  uTurnActive = false;
  uTurnElapsed = 0;
  uTurnStartYaw = 0;
  uTurnDir = -1;
  uTurnCooldown = 0;
  // Free 360° orbit camera & Auto-Lock state (relative to playerYaw)
  camRelYaw = 0;
  camPitch = CAM_PITCH_DEFAULT;
  camResetting = false;
  autoLockEnabled = false;
  autoLockShipId = null;
  autoLockIsKraken = false;
  autoLockRing;
  projVec = new THREE3.Vector3();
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
  leftTarget = null;
  rightTarget = null;
  frontTarget = null;
  leftLockRing;
  rightLockRing;
  // Camera shake
  shakeTimer = 0;
  shakeMagnitude = 0;
  // Entities
  nextShipId = 1;
  enemies = [];
  kraken = null;
  telegraphs = [];
  projectiles = [];
  chests = [];
  particles = [];
  // Scenic environment props (zero collision)
  clouds = [];
  foamFlecks = [];
  // Spawners
  enemySpawnTimer = 1;
  chestSpawnTimer = 5;
  wakeSpawnTimer = 0;
  gamepadAutoLockLatch = false;
  // Shared VFX geometries & materials
  ballGeo = new THREE3.SphereGeometry(0.36, 8, 8);
  playerBallMat = new THREE3.MeshStandardMaterial({
    color: 2369588,
    metalness: 0.7,
    roughness: 0.3,
    emissive: 16757575,
    emissiveIntensity: 0.38
  });
  tCrossBallMat = new THREE3.MeshStandardMaterial({
    color: 16770168,
    metalness: 0.8,
    roughness: 0.2,
    emissive: 16758784,
    emissiveIntensity: 0.95
  });
  enemyBallMat = new THREE3.MeshStandardMaterial({
    color: 2494994,
    metalness: 0.5,
    roughness: 0.4,
    emissive: 16726831,
    emissiveIntensity: 0.78
  });
  flashGeo = new THREE3.OctahedronGeometry(0.85, 0);
  flashMat = new THREE3.MeshBasicMaterial({ color: 16770168, transparent: true, opacity: 0.95 });
  splashGeo = new THREE3.ConeGeometry(0.9, 3.2, 7);
  splashMat = new THREE3.MeshBasicMaterial({ color: 15137791, transparent: true, opacity: 0.88 });
  fireGeo = new THREE3.DodecahedronGeometry(0.95, 0);
  fireMat = new THREE3.MeshBasicMaterial({ color: 16739886, transparent: true, opacity: 0.92 });
  wakeGeo = new THREE3.CircleGeometry(0.85, 8);
  wakeMat = new THREE3.MeshBasicMaterial({
    color: 15268863,
    transparent: true,
    opacity: 0.58,
    depthWrite: false
  });
  fleckGeo = new THREE3.CircleGeometry(0.65, 6);
  fleckMat = new THREE3.MeshBasicMaterial({
    color: 14678783,
    transparent: true,
    opacity: 0.36,
    depthWrite: false
  });
  constructor(world, onHudUpdate, onGameOver) {
    this.world = world;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;
    this.wakeGeo.rotateX(-Math.PI / 2);
    this.fleckGeo.rotateX(-Math.PI / 2);
    const auraGeo = new THREE3.RingGeometry(2.2, 3.3, 24);
    auraGeo.rotateX(-Math.PI / 2);
    const auraMat = new THREE3.MeshBasicMaterial({
      color: 16768870,
      transparent: true,
      opacity: 0.8,
      side: THREE3.DoubleSide,
      depthWrite: false
    });
    this.turboAuraMesh = new THREE3.Mesh(auraGeo, auraMat);
    this.turboAuraMesh.position.y = 0.24;
    this.turboAuraMesh.visible = false;
    this.playerGroup.add(this.turboAuraMesh);
    this.world.scene.add(this.playerGroup);
    const leftArc = createBroadsideArcMesh(-1, 2.8, PLAYER_CANNON_RANGE);
    const rightArc = createBroadsideArcMesh(1, 2.8, PLAYER_CANNON_RANGE);
    this.leftArcMats = { fillMat: leftArc.fillMat, rimMat: leftArc.rimMat };
    this.rightArcMats = { fillMat: rightArc.fillMat, rimMat: rightArc.rimMat };
    this.playerArcGroup.add(leftArc.group, rightArc.group);
    this.world.scene.add(this.playerArcGroup);
    this.leftLockRing = createLockRingMesh(16769385);
    this.rightLockRing = createLockRingMesh(6939391);
    this.autoLockRing = createLockRingMesh(16735476);
    this.world.scene.add(this.leftLockRing, this.rightLockRing, this.autoLockRing);
  }
  async init() {
    await this.world.loadModels();
    this.playerModel = this.world.cloneModel("player_ship");
    this.playerModel.rotation.y = Math.PI;
    this.playerGroup.add(this.playerModel);
    this.populateAtmosphere();
    const warmupList = [
      this.world.cloneModel("enemy_ship"),
      this.world.cloneModel("boss_flagship"),
      this.world.cloneModel("boss_kraken"),
      this.world.cloneModel("treasure_chest"),
      createKrakenEyesRig(),
      createKrakenTentaclesRig().group,
      createKrakenWarningCircleMesh(KRAKEN_SLAM_RADIUS).group,
      createEnemyTelegraphMesh(24, 3.2).group,
      new THREE3.Mesh(this.ballGeo, this.playerBallMat),
      new THREE3.Mesh(this.ballGeo, this.tCrossBallMat),
      new THREE3.Mesh(this.ballGeo, this.enemyBallMat),
      new THREE3.Mesh(this.flashGeo, this.flashMat),
      new THREE3.Mesh(this.splashGeo, this.splashMat),
      new THREE3.Mesh(this.fireGeo, this.fireMat),
      new THREE3.Mesh(this.wakeGeo, this.wakeMat)
    ];
    await this.world.warmup(warmupList);
    this.emitHud();
  }
  populateAtmosphere() {
    for (let i = 0; i < 18; i++) {
      const group = createCloudCluster();
      const ang = i / 18 * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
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
        driftZ: 0.4 + Math.random() * 0.7
      });
    }
    for (let i = 0; i < 28; i++) {
      const mesh = new THREE3.Mesh(this.fleckGeo, this.fleckMat);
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
  clearDynamicEntities() {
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
  startVoyage() {
    this.clearDynamicEntities();
    this.screen = "countdown";
    this.countdownTimer = 3;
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
    this.bannerText = "";
    this.bannerTimer = 0;
    this.tCrossBannerText = "";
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
    this.enemySpawnTimer = 2;
    this.chestSpawnTimer = 6;
    this.emitHud();
  }
  returnToTitle() {
    this.clearDynamicEntities();
    this.screen = "title";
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
  getPlayerCannonRange() {
    return PLAYER_CANNON_RANGE;
  }
  pause() {
    if (this.screen === "playing" || this.screen === "countdown") {
      this.screen = "paused";
      this.emitHud();
    }
  }
  resume() {
    if (this.screen === "paused") {
      this.screen = this.countdownTimer > 0 ? "countdown" : "playing";
      this.emitHud();
    }
  }
  toggleAutoLock() {
    if (this.screen !== "playing" && this.screen !== "countdown") return;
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
  fireSalvoOnce() {
    if (this.screen !== "playing") return;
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
  triggerTurbo() {
    if (this.screen !== "playing") return;
    if (this.turboActiveTimer > 0 || this.turboCooldownTimer > 0) return;
    this.turboActiveTimer = TURBO_DURATION;
    this.turboAuraMesh.visible = true;
    const fwd = forwardVec(this.playerYaw);
    this.spawnBurst(this.playerX - fwd.x * 2.4, 0.8, this.playerZ - fwd.z * 2.4, 8, "flash");
  }
  triggerUTurn() {
    if (this.screen !== "playing") return;
    if (this.uTurnActive || this.uTurnCooldown > 0) return;
    this.uTurnActive = true;
    this.uTurnElapsed = 0;
    this.uTurnStartYaw = this.playerYaw;
    const keySteerX = (this.keyTurnRight ? 1 : 0) - (this.keyTurnLeft ? 1 : 0);
    const steerX = this.stickSteerX + keySteerX;
    this.uTurnDir = steerX < -0.1 ? 1 : -1;
    this.spawnBurst(this.playerX, 0.4, this.playerZ, 5, "splash");
  }
  jumpToBossPhase() {
    if (this.screen === "title" || this.screen === "gameover") {
      this.startVoyage();
    }
    this.screen = "playing";
    this.countdownTimer = 0;
    this.timeLeft = BOSS_SPAWN_TIME_LEFT;
    if (!this.bossesSpawned) {
      this.spawnBossFinale();
    }
    this.emitHud();
  }
  pollGamepad() {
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
        camReset: false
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
        camReset: Boolean(gp.buttons[3]?.pressed || gp.buttons[11]?.pressed)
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
      camReset: false
    };
  }
  step(dt) {
    const clampedDt = Math.min(Math.max(dt, 0), 0.05);
    this.simTime += clampedDt;
    if (this.screen === "paused") {
      return;
    }
    if (this.screen === "title" || this.screen === "gameover") {
      this.playerYaw = Math.sin(this.simTime * 0.25) * 0.28;
      const fwd2 = forwardVec(this.playerYaw);
      this.playerX += fwd2.x * 8 * clampedDt;
      this.playerZ += fwd2.z * 8 * clampedDt;
      this.playerGroup.position.set(
        this.playerX,
        Math.sin(this.simTime * 2.2) * 0.18,
        this.playerZ
      );
      this.playerGroup.rotation.set(
        Math.sin(this.simTime * 1.8) * 0.03,
        this.playerYaw,
        Math.sin(this.simTime * 1.4) * 0.04
      );
      this.playerArcGroup.visible = false;
      this.world.syncEnvironmentToPlayer(this.playerX, this.playerZ, this.simTime);
      this.updateAtmosphere(clampedDt);
      this.updateParticles(clampedDt);
      this.updateCamera(clampedDt, 0, 0);
      return;
    }
    if (this.screen === "countdown") {
      this.countdownTimer -= clampedDt;
      const fwd2 = forwardVec(this.playerYaw);
      this.playerX += fwd2.x * (PLAYER_CRUISE_SPEED * 0.5) * clampedDt;
      this.playerZ += fwd2.z * (PLAYER_CRUISE_SPEED * 0.5) * clampedDt;
      this.playerGroup.position.set(
        this.playerX,
        Math.sin(this.simTime * 2.8) * 0.16,
        this.playerZ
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
        this.screen = "playing";
        this.spawnEnemyShip(false, 26, -0.32);
      }
      this.emitHud();
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - clampedDt);
    if (this.bannerTimer > 0) {
      this.bannerTimer -= clampedDt;
      if (this.bannerTimer <= 0) this.bannerText = "";
    }
    if (this.tCrossBannerTimer > 0) {
      this.tCrossBannerTimer -= clampedDt;
      if (this.tCrossBannerTimer <= 0) this.tCrossBannerText = "";
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - clampedDt);
    }
    if (this.turboActiveTimer > 0) {
      this.turboActiveTimer -= clampedDt;
      this.turboAuraMesh.rotation.z += clampedDt * 5.2;
      const pulse = 1 + Math.sin(this.simTime * 18) * 0.08;
      this.turboAuraMesh.scale.setScalar(pulse);
      if (this.turboActiveTimer <= 0) {
        this.turboActiveTimer = 0;
        this.turboCooldownTimer = TURBO_COOLDOWN;
        this.turboAuraMesh.visible = false;
      }
    } else if (this.turboCooldownTimer > 0) {
      this.turboCooldownTimer = Math.max(0, this.turboCooldownTimer - clampedDt);
    }
    if (!this.uTurnActive && this.uTurnCooldown > 0) {
      this.uTurnCooldown = Math.max(0, this.uTurnCooldown - clampedDt);
    }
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
    this.isBraking = (this.holdBrake || this.keyBrake || gp.brake) && this.turboActiveTimer <= 0;
    const targetCruise = this.isBraking ? PLAYER_BRAKE_SPEED : PLAYER_CRUISE_SPEED;
    this.playerSpeed += (targetCruise - this.playerSpeed) * Math.min(1, clampedDt * 10);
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
      const turnScale = this.turboActiveTimer > 0 ? 1.15 : this.isBraking ? PLAYER_BRAKE_TURN_MULT : 1;
      this.playerYaw = wrapAngle(this.playerYaw - steerX * PLAYER_TURN_RATE * turnScale * clampedDt);
      targetRoll = -steerX * (this.isBraking ? 0.25 : 0.2);
    }
    if (this.autoLockEnabled) {
      const deltaYaw = wrapAngle(this.playerYaw - prevPlayerYaw);
      this.camRelYaw = wrapAngle(this.camRelYaw - deltaYaw);
    }
    const effectiveSpeed = this.turboActiveTimer > 0 ? Math.max(this.playerSpeed * 2, 32) : this.playerSpeed;
    const fwd = forwardVec(this.playerYaw);
    this.playerX += fwd.x * effectiveSpeed * clampedDt;
    this.playerZ += fwd.z * effectiveSpeed * clampedDt;
    this.playerRoll += (targetRoll - this.playerRoll) * Math.min(1, clampedDt * 8);
    this.playerGroup.position.set(
      this.playerX,
      Math.sin(this.simTime * 3.2) * 0.18,
      this.playerZ
    );
    this.playerGroup.rotation.set(
      Math.sin(this.simTime * 2.4) * 0.032 + (effectiveSpeed - PLAYER_CRUISE_SPEED) * 3e-3,
      this.playerYaw,
      this.playerRoll
    );
    this.playerArcGroup.position.set(this.playerX, 0, this.playerZ);
    this.playerArcGroup.rotation.y = this.playerYaw;
    this.playerArcGroup.visible = true;
    if (this.invulnTimer > 0 && this.turboActiveTimer <= 0) {
      this.playerGroup.visible = Math.floor(this.simTime * 16) % 2 === 0;
    } else {
      this.playerGroup.visible = true;
    }
    this.wakeSpawnTimer -= clampedDt;
    const wakeInterval = Math.max(0.032, 0.11 - effectiveSpeed / 36 * 0.075);
    if (this.wakeSpawnTimer <= 0) {
      this.wakeSpawnTimer = wakeInterval;
      this.spawnShipWake(
        this.playerX,
        this.playerZ,
        this.playerYaw,
        this.turboActiveTimer > 0 ? 1.55 : this.uTurnActive ? 1.25 : 0.72 + effectiveSpeed / 22 * 0.5
      );
    }
    this.leftTarget = this.findBroadsideTarget(-1);
    this.rightTarget = this.findBroadsideTarget(1);
    this.frontTarget = this.findFrontTarget();
    this.leftArcMats.fillMat.opacity = this.leftTarget ? 0.25 : 0.15;
    this.leftArcMats.rimMat.opacity = this.leftTarget ? 0.65 : 0.42;
    this.rightArcMats.fillMat.opacity = this.rightTarget ? 0.25 : 0.15;
    this.rightArcMats.rimMat.opacity = this.rightTarget ? 0.65 : 0.42;
    if (this.leftTarget) {
      const t = this.leftTarget.target;
      this.leftLockRing.visible = true;
      this.leftLockRing.position.set(t.x, 0.24, t.z);
      this.leftLockRing.rotation.z = this.simTime * 2.6;
      const mat = this.leftLockRing.material;
      mat.color.setHex(
        this.leftTarget.isTCross ? 16766784 : t.kind === "kraken" ? 14254335 : 8186111
      );
      this.leftLockRing.scale.setScalar(
        t.kind === "kraken" ? 2.15 : t.ship.isFlagship ? 1.75 : 1
      );
    } else {
      this.leftLockRing.visible = false;
    }
    if (this.rightTarget) {
      const t = this.rightTarget.target;
      this.rightLockRing.visible = true;
      this.rightLockRing.position.set(t.x, 0.24, t.z);
      this.rightLockRing.rotation.z = -this.simTime * 2.6;
      const mat = this.rightLockRing.material;
      mat.color.setHex(
        this.rightTarget.isTCross ? 16766784 : t.kind === "kraken" ? 14254335 : 8186111
      );
      this.rightLockRing.scale.setScalar(
        t.kind === "kraken" ? 2.15 : t.ship.isFlagship ? 1.75 : 1
      );
    } else {
      this.rightLockRing.visible = false;
    }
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
    this.updateSpawners(clampedDt);
    if (!this.bossesSpawned && this.timeLeft <= BOSS_SPAWN_TIME_LEFT) {
      this.spawnBossFinale();
    }
    this.world.syncEnvironmentToPlayer(this.playerX, this.playerZ, this.simTime);
    this.updateAtmosphere(clampedDt);
    this.updateEnemies(clampedDt);
    this.updateTelegraphs(clampedDt);
    this.updateKraken(clampedDt);
    this.updateChests(clampedDt);
    this.updateProjectiles(clampedDt);
    this.updateParticles(clampedDt);
    this.updateCamera(clampedDt, camInX, camInY);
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
  isCrossingTheT(shooterX, shooterZ, e) {
    const dx = shooterX - e.x;
    const dz = shooterZ - e.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.01) return false;
    const ef = forwardVec(e.yaw);
    const dot = dx / dist * ef.x + dz / dist * ef.z;
    return Math.abs(dot) >= COS_45;
  }
  getLivingTargets() {
    const list = [];
    for (const e of this.enemies) {
      if (e.sinking) continue;
      list.push({
        kind: "ship",
        ship: e,
        x: e.x,
        z: e.z,
        radius: e.radius,
        label: e.isFlagship ? "\u6575\u65D7\u8266" : "\u6575\u8266"
      });
    }
    if (this.kraken && !this.kraken.sinking) {
      list.push({
        kind: "kraken",
        kraken: this.kraken,
        x: this.kraken.x,
        z: this.kraken.z,
        radius: this.kraken.radius,
        label: "\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3"
      });
    }
    return list;
  }
  acquireNearestAutoLockTarget() {
    const targets = this.getLivingTargets();
    let best = null;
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
    if (best.kind === "kraken") {
      this.autoLockIsKraken = true;
      this.autoLockShipId = null;
    } else {
      this.autoLockIsKraken = false;
      this.autoLockShipId = best.ship.id;
    }
    return best;
  }
  resolveAutoLockTarget() {
    if (!this.autoLockEnabled) return null;
    if (this.autoLockIsKraken) {
      if (this.kraken && !this.kraken.sinking) {
        return {
          kind: "kraken",
          kraken: this.kraken,
          x: this.kraken.x,
          z: this.kraken.z,
          radius: this.kraken.radius,
          label: "\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3"
        };
      }
      return this.acquireNearestAutoLockTarget();
    }
    if (this.autoLockShipId !== null) {
      const ship = this.enemies.find((e) => e.id === this.autoLockShipId && !e.sinking);
      if (ship) {
        return {
          kind: "ship",
          ship,
          x: ship.x,
          z: ship.z,
          radius: ship.radius,
          label: ship.isFlagship ? "\u6575\u65D7\u8266" : "\u6575\u8266"
        };
      }
      return this.acquireNearestAutoLockTarget();
    }
    return this.acquireNearestAutoLockTarget();
  }
  findBroadsideTarget(side) {
    const r = rightVec(this.playerYaw);
    const beamX = r.x * side;
    const beamZ = r.z * side;
    let best = null;
    for (const t of this.getLivingTargets()) {
      const dx = t.x - this.playerX;
      const dz = t.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      const maxRange = PLAYER_CANNON_RANGE + (t.kind === "kraken" ? 3.5 : 0);
      if (dist < 2.2 || dist > maxRange) continue;
      const dot = (dx * beamX + dz * beamZ) / dist;
      if (dot < COS_45) continue;
      if (!best || dist < best.dist) {
        best = {
          target: t,
          dist,
          isTCross: t.kind === "ship" ? this.isCrossingTheT(this.playerX, this.playerZ, t.ship) : false
        };
      }
    }
    return best;
  }
  findFrontTarget() {
    const fwd = forwardVec(this.playerYaw);
    let best = null;
    for (const t of this.getLivingTargets()) {
      const dx = t.x - this.playerX;
      const dz = t.z - this.playerZ;
      const dist = Math.hypot(dx, dz);
      const maxRange = PLAYER_CANNON_RANGE + (t.kind === "kraken" ? 3.5 : 0);
      if (dist < 2.2 || dist > maxRange) continue;
      const dot = (dx * fwd.x + dz * fwd.z) / dist;
      if (dot < COS_25) continue;
      if (!best || dist < best.dist) {
        best = {
          target: t,
          dist,
          isTCross: false
        };
      }
    }
    return best;
  }
  firePlayerBroadside(side, target) {
    const fwd = forwardVec(this.playerYaw);
    const r = rightVec(this.playerYaw);
    const beamX = r.x * side;
    const beamZ = r.z * side;
    const offsetsAlongHull = [-1.45, 0, 1.45];
    const speed = PLAYER_BROADSIDE_SPEED;
    const gravity = 22;
    const isTCross = Boolean(target?.isTCross);
    for (const along of offsetsAlongHull) {
      const sx = this.playerX + fwd.x * along + beamX * 1.65;
      const sy = 1.3;
      const sz = this.playerZ + fwd.z * along + beamZ * 1.65;
      let dirX = beamX;
      let dirZ = beamZ;
      let flightTime = 0.74;
      if (target) {
        const dx = target.target.x - sx;
        const dz = target.target.z - sz;
        const dist = Math.hypot(dx, dz) || 1;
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
      const mesh = new THREE3.Mesh(
        this.ballGeo,
        isTCross ? this.tCrossBallMat : this.playerBallMat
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
        life: PLAYER_PROJECTILE_LIFE
      });
      this.spawnBurst(sx + beamX * 0.35, sy, sz + beamZ * 0.35, 1, "flash");
    }
  }
  /**
   * Fires bow-chaser shells forward (±25° aim assist, modest damage, independent of camera).
   * Always launches visible cannonballs even when dry-firing.
   */
  firePlayerFrontSalvo(target) {
    const fwd = forwardVec(this.playerYaw);
    const r = rightVec(this.playerYaw);
    const speed = PLAYER_FRONT_SPEED;
    const gravity = 22;
    for (const sideOffset of [-0.65, 0.65]) {
      const sx = this.playerX + fwd.x * 2.4 + r.x * sideOffset;
      const sy = 1.35;
      const sz = this.playerZ + fwd.z * 2.4 + r.z * sideOffset;
      let dirX = fwd.x;
      let dirZ = fwd.z;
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
      const mesh = new THREE3.Mesh(this.ballGeo, this.playerBallMat);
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
        life: PLAYER_PROJECTILE_LIFE
      });
      this.spawnBurst(sx + fwd.x * 0.35, sy, sz + fwd.z * 0.35, 1, "flash");
    }
  }
  updateSpawners(dt) {
    const elapsed = BATTLE_DURATION - this.timeLeft;
    const activeRegulars = this.enemies.filter((e) => !e.isFlagship && !e.sinking).length;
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
    this.chestSpawnTimer -= dt;
    if (this.chestSpawnTimer <= 0 && this.chests.length < 4) {
      this.chestSpawnTimer = 6.8;
      const ang = this.playerYaw + (Math.random() * 2 - 1) * 1.4;
      const fwd = forwardVec(ang);
      const dist = 24 + Math.random() * 14;
      this.spawnTreasureChest(this.playerX + fwd.x * dist, this.playerZ + fwd.z * dist);
    }
  }
  spawnEnemyShip(isFlagship, distance, relAngleFromPlayerBow) {
    this.spawnEnemyShipAtWorldHeading(isFlagship, distance, wrapAngle(this.playerYaw + relAngleFromPlayerBow));
  }
  spawnEnemyShipAtWorldHeading(isFlagship, distance, worldHeading) {
    const dir = forwardVec(worldHeading);
    const sx = this.playerX + dir.x * distance;
    const sz = this.playerZ + dir.z * distance;
    const angleToPlayer = Math.atan2(-(this.playerX - sx), -(this.playerZ - sz));
    const orbitDir = Math.random() < 0.5 ? -1 : 1;
    const initialYaw = wrapAngle(angleToPlayer + orbitDir * 0.55);
    const group = new THREE3.Group();
    const model = this.world.cloneModel(isFlagship ? "boss_flagship" : "enemy_ship");
    model.rotation.y = Math.PI;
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
      preferredRange: isFlagship ? 22 : 16.5 + Math.random() * 5,
      hp: isFlagship ? FLAGSHIP_MAX_HP : 4,
      maxHp: isFlagship ? FLAGSHIP_MAX_HP : 4,
      fireCooldown: isFlagship ? 1.8 : 1.6 + Math.random() * 1.2,
      sinking: false,
      sinkTime: 0,
      hitFlash: 0,
      phase: Math.random() * Math.PI * 2,
      radius: isFlagship ? 4.8 : 2.9
    });
  }
  spawnKrakenBoss(distance, worldHeading) {
    const dir = forwardVec(worldHeading);
    const kx = this.playerX + dir.x * distance;
    const kz = this.playerZ + dir.z * distance;
    const yawToPlayer = Math.atan2(-(this.playerX - kx), -(this.playerZ - kz));
    const group = new THREE3.Group();
    const visualGroup = new THREE3.Group();
    visualGroup.rotation.y = Math.PI;
    const model = this.world.cloneModel("boss_kraken");
    model.scale.setScalar(1.25);
    model.position.set(0, 0.45, 0);
    visualGroup.add(model);
    group.add(visualGroup);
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
      telegraph: null
    };
    this.spawnBurst(kx, 1, kz, 10, "splash");
  }
  spawnBossFinale() {
    this.bossesSpawned = true;
    this.bannerText = "\u8B66\u5831\uFF01 \u6575\u65D7\u8266\uFF06\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3\u304C\u51FA\u73FE\uFF01";
    this.bannerTimer = 4.5;
    const camWorldYaw = wrapAngle(this.playerYaw + this.camRelYaw);
    this.spawnEnemyShipAtWorldHeading(true, 28, wrapAngle(camWorldYaw + 0.25));
    this.spawnKrakenBoss(27, wrapAngle(camWorldYaw - 0.26));
  }
  spawnTreasureChest(x, z) {
    const mesh = this.world.cloneModel("treasure_chest");
    mesh.scale.setScalar(1.4);
    mesh.position.set(x, 0.25, z);
    this.world.scene.add(mesh);
    this.chests.push({
      mesh,
      x,
      z,
      bobPhase: Math.random() * Math.PI * 2,
      life: 24
    });
  }
  updateEnemies(dt) {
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
            "fire"
          );
        }
        if (e.sinkTime > (e.isFlagship ? 2.2 : 1.35)) {
          this.world.scene.remove(e.group);
          this.enemies.splice(i, 1);
        }
        continue;
      }
      const dxP = this.playerX - e.x;
      const dzP = this.playerZ - e.z;
      const distP = Math.hypot(dxP, dzP) || 1;
      const angleToPlayer = Math.atan2(-dxP, -dzP);
      let radialBias = 0;
      if (distP > e.preferredRange + 5) {
        radialBias = 0.72;
      } else if (distP < e.preferredRange - 4.5) {
        radialBias = -0.55;
      }
      const desiredYaw = wrapAngle(
        angleToPlayer + e.orbitDir * (Math.PI * 0.5 - radialBias)
      );
      let deltaYaw = wrapAngle(desiredYaw - e.yaw);
      const maxTurn = e.turnRate * dt;
      if (deltaYaw > maxTurn) deltaYaw = maxTurn;
      if (deltaYaw < -maxTurn) deltaYaw = -maxTurn;
      e.yaw = wrapAngle(e.yaw + deltaYaw);
      const fwd = forwardVec(e.yaw);
      e.x += fwd.x * e.speed * dt;
      e.z += fwd.z * e.speed * dt;
      for (let j = 0; j < this.enemies.length; j++) {
        if (i === j || this.enemies[j].sinking) continue;
        const other = this.enemies[j];
        const sx = e.x - other.x;
        const sz = e.z - other.z;
        const d = Math.hypot(sx, sz);
        const minSep = e.radius + other.radius + 3;
        if (d > 0.01 && d < minSep) {
          const push = (minSep - d) * 2.5 * dt;
          e.x += sx / d * push;
          e.z += sz / d * push;
        }
      }
      const pxDiff = e.x - this.playerX;
      const pzDiff = e.z - this.playerZ;
      const pDist = Math.hypot(pxDiff, pzDiff);
      const minPlayerSep = e.radius + 3;
      if (pDist > 0.01 && pDist < minPlayerSep) {
        const push = (minPlayerSep - pDist) * 4 * dt;
        e.x += pxDiff / pDist * push;
        e.z += pzDiff / pDist * push;
      }
      e.group.position.set(e.x, Math.sin(this.simTime * 2.8 + e.phase) * 0.16, e.z);
      e.group.rotation.set(
        Math.sin(this.simTime * 2 + e.phase) * 0.035,
        e.yaw,
        -deltaYaw * 3.5 + Math.cos(this.simTime * 2.2 + e.phase) * 0.04
      );
      if (e.hitFlash > 0) {
        e.hitFlash -= dt;
        e.group.scale.setScalar(1 + e.hitFlash * (e.isFlagship ? 0.16 : 0.35));
      } else {
        e.group.scale.setScalar(1);
      }
      e.fireCooldown -= dt;
      const range = e.isFlagship ? FLAGSHIP_CANNON_RANGE : ENEMY_CANNON_RANGE;
      if (e.fireCooldown <= 0 && distP <= range && distP >= 4) {
        const r = rightVec(e.yaw);
        const dotRight = (dxP * r.x + dzP * r.z) / distP;
        if (Math.abs(dotRight) >= COS_45) {
          const firingSide = dotRight >= 0 ? 1 : -1;
          this.startEnemyTelegraph(e, firingSide);
          e.fireCooldown = e.isFlagship ? 2.55 : 2.85 + Math.random() * 1.1;
        }
      }
    }
  }
  startEnemyTelegraph(e, side) {
    const r = rightVec(e.yaw);
    const beamOffset = e.isFlagship ? 2.6 : 1.5;
    const originX = e.x + r.x * side * beamOffset;
    const originZ = e.z + r.z * side * beamOffset;
    const targetX = this.playerX;
    const targetZ = this.playerZ;
    const dx = targetX - originX;
    const dz = targetZ - originZ;
    const length = Math.max(6, Math.min(e.isFlagship ? FLAGSHIP_CANNON_RANGE : ENEMY_CANNON_RANGE, Math.hypot(dx, dz)));
    const halfWidth = e.isFlagship ? 3.4 : 2.3;
    const { group, fillMesh } = createEnemyTelegraphMesh(length, halfWidth);
    group.position.set(originX, 0, originZ);
    group.rotation.y = Math.atan2(dx, dz);
    this.world.scene.add(group);
    this.telegraphs.push({
      shipId: e.id,
      group,
      fillMesh,
      originX,
      originZ,
      targetX: originX + dx / (Math.hypot(dx, dz) || 1) * length,
      targetZ: originZ + dz / (Math.hypot(dx, dz) || 1) * length,
      elapsed: 0,
      duration: e.isFlagship ? 0.95 : 0.85,
      salvoCount: e.isFlagship ? 4 : 2,
      isFlagship: e.isFlagship
    });
  }
  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.elapsed += dt;
      const ratio = Math.min(1, t.elapsed / t.duration);
      t.fillMesh.scale.set(1, 1, Math.max(0.05, ratio));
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
  fireEnemySalvoFromTelegraph(t) {
    const dx = t.targetX - t.originX;
    const dz = t.targetZ - t.originZ;
    const dist = Math.hypot(dx, dz) || 1;
    const dirX = dx / dist;
    const dirZ = dz / dist;
    const perpX = -dirZ;
    const perpZ = dirX;
    const speed = t.isFlagship ? 24.5 : 22;
    const gravity = 18;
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
      const mesh = new THREE3.Mesh(this.ballGeo, this.enemyBallMat);
      mesh.position.set(sx, sy, sz);
      if (t.isFlagship) mesh.scale.setScalar(1.2);
      this.world.scene.add(mesh);
      this.projectiles.push({
        mesh,
        x: sx,
        y: sy,
        z: sz,
        vx: adx / adist * speed,
        vy,
        vz: adz / adist * speed,
        originX: sx,
        originZ: sz,
        fromPlayer: false,
        allowTCross: false,
        damage: 1,
        isTCross: false,
        life: flightTime + 0.45
      });
    }
    this.spawnBurst(t.originX, 1.4, t.originZ, 2, "flash");
  }
  updateKraken(dt) {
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
          "splash"
        );
      }
      if (k.sinkTime > 2.5) {
        this.world.scene.remove(k.group);
        this.kraken = null;
      }
      return;
    }
    const dxP = this.playerX - k.x;
    const dzP = this.playerZ - k.z;
    const distP = Math.hypot(dxP, dzP) || 1;
    const chaseSpeed = distP > 28 ? 13.5 : distP > 15 ? 10.2 : 4.2;
    if (distP > 13.5) {
      k.x += dxP / distP * chaseSpeed * dt;
      k.z += dzP / distP * chaseSpeed * dt;
    } else if (distP < 11.5) {
      const push = (11.5 - distP) * 3.4 * dt;
      k.x -= dxP / distP * push;
      k.z -= dzP / distP * push;
    }
    for (const e of this.enemies) {
      if (e.sinking || !e.isFlagship) continue;
      const sx = k.x - e.x;
      const sz = k.z - e.z;
      const d = Math.hypot(sx, sz);
      const minSep = k.radius + e.radius + 7.5;
      if (d > 0.01 && d < minSep) {
        const push = (minSep - d) * 2.8 * dt;
        k.x += sx / d * push;
        k.z += sz / d * push;
      }
    }
    k.yaw = Math.atan2(-(this.playerX - k.x), -(this.playerZ - k.z));
    const ky = 0.45 + Math.sin(this.simTime * 2) * 0.22;
    k.group.position.set(k.x, ky, k.z);
    k.group.rotation.set(
      Math.sin(this.simTime * 1.5) * 0.035,
      k.yaw,
      Math.cos(this.simTime * 1.3) * 0.045
    );
    if (k.hitFlash > 0) {
      k.hitFlash = Math.max(0, k.hitFlash - dt);
      k.group.scale.setScalar(1 + k.hitFlash * 0.14);
    } else {
      k.group.scale.setScalar(1);
    }
    let warnRatio = 0;
    if (k.telegraph) {
      warnRatio = Math.min(1, k.telegraph.elapsed / k.telegraph.duration);
    }
    if (k.slamAnimTimer > 0) {
      k.slamAnimTimer = Math.max(0, k.slamAnimTimer - dt);
    }
    const slamFactor = k.slamAnimTimer > 0 ? Math.sin(k.slamAnimTimer / 0.55 * Math.PI) : 0;
    for (const arm of k.arms) {
      const wave = Math.sin(this.simTime * 3.1 + arm.phase);
      const wave2 = Math.cos(this.simTime * 3.8 + arm.phase);
      let baseTilt = 0.95 + wave * 0.16;
      let midCurl = -0.32 + wave2 * 0.22;
      let tipCurl = -0.42 + wave * 0.28;
      if (warnRatio > 0) {
        baseTilt = THREE3.MathUtils.lerp(baseTilt, 0.28, warnRatio);
        midCurl = THREE3.MathUtils.lerp(midCurl, -0.52, warnRatio);
        tipCurl = THREE3.MathUtils.lerp(tipCurl, -0.62, warnRatio);
      }
      if (slamFactor > 0) {
        baseTilt = THREE3.MathUtils.lerp(baseTilt, 1.44, slamFactor);
        midCurl = THREE3.MathUtils.lerp(midCurl, 0.22, slamFactor);
        tipCurl = THREE3.MathUtils.lerp(tipCurl, 0.15, slamFactor);
      }
      arm.basePivot.rotation.z = -baseTilt;
      arm.midPivot.rotation.z = -midCurl;
      arm.tipPivot.rotation.z = -tipCurl;
      arm.basePivot.rotation.y = arm.baseYaw + arm.side * wave2 * 0.14;
    }
    k.splashTimer -= dt;
    if (k.splashTimer <= 0) {
      k.splashTimer = 0.55;
      this.spawnBurst(
        k.x + (Math.random() - 0.5) * 7,
        0.4,
        k.z + (Math.random() - 0.5) * 7,
        2,
        "splash"
      );
    }
    if (k.telegraph) {
      const tg = k.telegraph;
      tg.elapsed += dt;
      const ratio = Math.min(1, tg.elapsed / tg.duration);
      const fillScale = 0.08 + 0.92 * ratio;
      tg.fillMesh.scale.set(fillScale, 1, fillScale);
      const ringMat = tg.ringMesh.material;
      ringMat.opacity = 0.65 + 0.35 * Math.sin(this.simTime * 18);
      if (tg.elapsed >= tg.duration) {
        k.slamAnimTimer = 0.55;
        this.spawnBurst(tg.x, 0.5, tg.z, 14, "splash");
        this.spawnBurst(tg.x, 0.9, tg.z, 5, "flash");
        this.triggerShake(0.32, 0.72);
        const distPlayerToImpact = Math.hypot(this.playerX - tg.x, this.playerZ - tg.z);
        if (distPlayerToImpact <= tg.radius + 1.4) {
          this.damagePlayer();
        }
        this.world.scene.remove(tg.group);
        k.telegraph = null;
        k.attackCooldown = KRAKEN_ATTACK_INTERVAL;
      }
    } else {
      k.attackCooldown -= dt;
      if (k.attackCooldown <= 0 && distP <= 38) {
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
          duration: KRAKEN_WARNING_DURATION
        };
      }
    }
  }
  updateChests(dt) {
    for (let i = this.chests.length - 1; i >= 0; i--) {
      const c = this.chests[i];
      c.life -= dt;
      c.bobPhase += dt * 3.8;
      const dx = this.playerX - c.x;
      const dz = this.playerZ - c.z;
      const dist = Math.hypot(dx, dz);
      if (this.turboActiveTimer > 0 && dist < 21 && dist > 0.1) {
        const pullSpeed = 36;
        c.x += dx / dist * pullSpeed * dt;
        c.z += dz / dist * pullSpeed * dt;
      }
      c.mesh.position.set(c.x, 0.28 + Math.sin(c.bobPhase) * 0.26, c.z);
      c.mesh.rotation.y += dt * 2.2;
      if (Math.hypot(this.playerX - c.x, this.playerZ - c.z) < 3.9) {
        this.treasureCount += 1;
        this.score += 150;
        this.spawnBurst(c.x, 1, c.z, 5, "flash");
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
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      const gravity = p.fromPlayer ? 22 : 18;
      p.vy -= gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);
      let remove = false;
      if (p.fromPlayer) {
        if (this.kraken && !this.kraken.sinking && Math.hypot(p.x - this.kraken.x, p.z - this.kraken.z) < 6.4 && p.y < 10.5) {
          const k = this.kraken;
          k.hp -= p.damage;
          k.hitFlash = 0.2;
          this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 3, "fire");
          this.spawnBurst(p.x, Math.max(0.5, p.y), p.z, 2, "splash");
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
            this.bannerText = "\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3\u3092\u6483\u7834\uFF01 +1500\u70B9\uFF01";
            this.bannerTimer = 3.8;
            this.triggerShake(0.42, 0.85);
            this.spawnBurst(k.x, 2.2, k.z, 14, "splash");
            this.spawnBurst(k.x, 2.5, k.z, 10, "fire");
            for (let cIdx = 0; cIdx < 5; cIdx++) {
              const a = cIdx / 5 * Math.PI * 2;
              this.spawnTreasureChest(k.x + Math.cos(a) * 5.2, k.z + Math.sin(a) * 5.2);
            }
          }
          remove = true;
        }
        if (!remove) {
          for (const e of this.enemies) {
            if (e.sinking) continue;
            const hitR = e.isFlagship ? 5 : 3.1;
            if (Math.hypot(p.x - e.x, p.z - e.z) < hitR && p.y < (e.isFlagship ? 7.5 : 4.8)) {
              const tCross = p.allowTCross && (p.isTCross || this.isCrossingTheT(p.originX, p.originZ, e));
              const dmg = tCross ? p.damage * 2 : p.damage;
              e.hp -= dmg;
              e.hitFlash = 0.22;
              if (tCross) {
                this.tCrossHits += 1;
                this.tCrossBannerText = "\u4E01\u5B57\u6226\u6CD5\uFF01\u30C0\u30E1\u30FC\u30B82\u500D\uFF01";
                this.tCrossBannerTimer = 1.65;
                this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 5, "flash");
                this.spawnBurst(p.x, Math.max(0.8, p.y), p.z, 4, "fire");
              } else {
                this.spawnBurst(p.x, Math.max(0.6, p.y), p.z, 3, "fire");
              }
              if (e.hp <= 0) {
                e.hp = 0;
                e.sinking = true;
                this.sunkCount += 1;
                if (e.isFlagship) {
                  this.flagshipDefeated = true;
                  this.bossScore += 1500;
                  this.score += 1500;
                  this.bannerText = "\u6575\u65D7\u8266\u3092\u6483\u6C88\uFF01 +1500\u70B9\uFF01";
                  this.bannerTimer = 3.5;
                  this.triggerShake(0.35, 0.75);
                  this.spawnBurst(e.x, 2, e.z, 12, "fire");
                  this.spawnBurst(e.x, 0.5, e.z, 8, "splash");
                  for (let k = 0; k < 4; k++) {
                    const a = k / 4 * Math.PI * 2;
                    this.spawnTreasureChest(e.x + Math.cos(a) * 4.5, e.z + Math.sin(a) * 4.5);
                  }
                } else {
                  this.score += 200;
                  this.spawnBurst(e.x, 1.2, e.z, 7, "fire");
                  this.spawnBurst(e.x, 0.4, e.z, 5, "splash");
                  this.spawnTreasureChest(e.x, e.z);
                }
              }
              remove = true;
              break;
            }
          }
        }
      } else {
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 2.4 && p.y < 3.4) {
          this.damagePlayer();
          this.spawnBurst(p.x, 1, p.z, 4, "fire");
          remove = true;
        }
      }
      if (!remove && p.y <= 0) {
        this.spawnBurst(p.x, 0.2, p.z, 3, "splash");
        remove = true;
      }
      if (!remove && p.fromPlayer && Math.hypot(p.x - p.originX, p.z - p.originZ) > PLAYER_PROJECTILE_MAX_DIST) {
        this.spawnBurst(p.x, 0.2, p.z, 2, "splash");
        remove = true;
      }
      if (remove || p.life <= 0) {
        this.world.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }
  damagePlayer() {
    if (this.invulnTimer > 0 || this.turboActiveTimer > 0) return;
    this.hp = Math.max(0, this.hp - 1);
    this.invulnTimer = PLAYER_INVULN_TIME;
    this.triggerShake(0.28, 0.65);
    this.spawnBurst(this.playerX, 1.2, this.playerZ, 6, "fire");
  }
  triggerShake(duration, magnitude) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeMagnitude = Math.max(this.shakeMagnitude, magnitude);
  }
  spawnShipWake(x, z, yaw, scale) {
    if (this.particles.length > 150) return;
    const fwd = forwardVec(yaw);
    const r = rightVec(yaw);
    const sternX = x - fwd.x * 3.1;
    const sternZ = z - fwd.z * 3.1;
    for (const side of [-1, 1]) {
      const mesh = new THREE3.Mesh(this.wakeGeo, this.wakeMat);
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
        maxLife: 0.72
      });
    }
  }
  spawnBurst(x, y, z, count, kind) {
    if (this.particles.length > 165) return;
    for (let i = 0; i < count; i++) {
      const geo = kind === "splash" ? this.splashGeo : kind === "fire" ? this.fireGeo : this.flashGeo;
      const mat = kind === "splash" ? this.splashMat : kind === "fire" ? this.fireMat : this.flashMat;
      const mesh = new THREE3.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      const baseScale = kind === "splash" ? 0.75 + Math.random() * 0.55 : 0.65 + Math.random() * 0.55;
      mesh.scale.setScalar(baseScale);
      this.world.scene.add(mesh);
      const angle = Math.random() * Math.PI * 2;
      const spd = kind === "flash" ? 2.5 : 3.5 + Math.random() * 5;
      this.particles.push({
        mesh,
        vx: Math.cos(angle) * spd,
        vy: kind === "splash" ? 7.5 + Math.random() * 4.5 : 3.5 + Math.random() * 4,
        vz: Math.sin(angle) * spd,
        gravity: kind === "flash" ? 0 : 18,
        scaleRate: kind === "splash" ? 0.6 : -0.7,
        life: kind === "flash" ? 0.18 : 0.52,
        maxLife: kind === "flash" ? 0.18 : 0.52
      });
    }
  }
  updateParticles(dt) {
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
  updateAtmosphere(dt) {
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
  updateCamera(dt, camInX, camInY) {
    const manualCamInput = Math.abs(camInX) > 0.06 || Math.abs(camInY) > 0.06;
    if (manualCamInput) {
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
        Math.min(CAM_PITCH_MAX, this.camPitch + camInY * CAM_PITCH_RATE * dt)
      );
    } else if (this.autoLockEnabled && this.screen === "playing") {
      const target = this.resolveAutoLockTarget();
      if (target) {
        const dx = target.x - this.playerX;
        const dz = target.z - this.playerZ;
        const targetWorldYaw = Math.atan2(-dx, -dz);
        const desiredRelYaw = wrapAngle(targetWorldYaw - this.playerYaw);
        const diff = wrapAngle(desiredRelYaw - this.camRelYaw);
        const k = Math.min(1, dt * 7.5);
        this.camRelYaw = wrapAngle(this.camRelYaw + diff * k);
        this.camPitch += (CAM_PITCH_DEFAULT - this.camPitch) * Math.min(1, dt * 4);
        this.autoLockRing.visible = true;
        this.autoLockRing.position.set(target.x, 0.28, target.z);
        this.autoLockRing.rotation.z = -this.simTime * 3.2;
        const mat = this.autoLockRing.material;
        mat.color.setHex(target.kind === "kraken" ? 14254335 : 16735400);
        this.autoLockRing.scale.setScalar(
          target.kind === "kraken" ? 2.45 : target.ship.isFlagship ? 2.05 : 1.35
        );
      } else {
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
    this.world.camera.lookAt(
      this.playerX + camFwd.x * 11,
      2.1,
      this.playerZ + camFwd.z * 11
    );
    this.world.camera.updateMatrixWorld();
  }
  finishVoyage(survived) {
    this.screen = "gameover";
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
    const breakdown = {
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
      tCrossHits: this.tCrossHits
    };
    const runId = `${Date.now()}_${Math.floor(Math.random() * 1e4)}`;
    const outcome = !survived ? "\u6C88\u6CA1" : this.flagshipDefeated && this.krakenDefeated ? "\u5236\u8987" : "\u5B8C\u8D70";
    const entry = {
      id: runId,
      score: totalScore,
      sunk: this.sunkCount,
      treasures: this.treasureCount,
      bosses: bossDefeatedCount,
      outcome
    };
    this.emitHud();
    void recordRunToTop5(entry).then((top5) => {
      this.onGameOver(breakdown, top5, runId);
    });
  }
  getAutoLockTargetLabel() {
    const t = this.resolveAutoLockTarget();
    return t ? t.label : null;
  }
  computeLockReticle() {
    if (!this.autoLockEnabled || this.screen !== "playing") {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: "", isKraken: false };
    }
    const target = this.resolveAutoLockTarget();
    if (!target) {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: "", isKraken: false };
    }
    const worldY = target.kind === "kraken" ? 10.4 : target.ship.isFlagship ? 3.5 : 2.3;
    this.projVec.set(target.x, worldY, target.z).project(this.world.camera);
    if (this.projVec.z > 1) {
      return { visible: false, xNorm: 0.5, yNorm: 0.5, label: target.label, isKraken: target.kind === "kraken" };
    }
    const xNorm = Math.max(0.06, Math.min(0.94, (this.projVec.x + 1) * 0.5));
    const yNorm = Math.max(0.14, Math.min(0.76, (1 - this.projVec.y) * 0.5));
    return {
      visible: true,
      xNorm,
      yNorm,
      label: target.label,
      isKraken: target.kind === "kraken"
    };
  }
  getHudSnapshot() {
    const flagship = this.enemies.find((e) => e.isFlagship && !e.sinking);
    const livingKraken = this.kraken && !this.kraken.sinking ? this.kraken : null;
    let dashState = "ready";
    let dashRatio = 1;
    if (this.turboActiveTimer > 0) {
      dashState = "active";
      dashRatio = this.turboActiveTimer / TURBO_DURATION;
    } else if (this.turboCooldownTimer > 0) {
      dashState = "recharging";
      dashRatio = 1 - this.turboCooldownTimer / TURBO_COOLDOWN;
    }
    let uTurnState = "ready";
    let uTurnRatio = 1;
    if (this.uTurnActive) {
      uTurnState = "active";
      uTurnRatio = Math.max(0, 1 - this.uTurnElapsed / UTURN_DURATION);
    } else if (this.uTurnCooldown > 0) {
      uTurnState = "cooldown";
      uTurnRatio = Math.max(0, 1 - this.uTurnCooldown / UTURN_COOLDOWN);
    }
    const effectiveSpeed = this.turboActiveTimer > 0 ? Math.max(this.playerSpeed * 2, 32) : this.playerSpeed;
    const speedRatio = Math.max(0.15, Math.min(1, this.playerSpeed / PLAYER_CRUISE_SPEED));
    const radarEnemies = [];
    for (const e of this.enemies) {
      if (e.sinking) continue;
      radarEnemies.push({
        dx: e.x - this.playerX,
        dz: e.z - this.playerZ,
        yaw: e.yaw,
        kind: e.isFlagship ? "flagship" : "enemy"
      });
    }
    if (livingKraken) {
      radarEnemies.push({
        dx: livingKraken.x - this.playerX,
        dz: livingKraken.z - this.playerZ,
        yaw: livingKraken.yaw,
        kind: "kraken"
      });
    }
    const radarChests = this.chests.map((c) => ({
      dx: c.x - this.playerX,
      dz: c.z - this.playerZ
    }));
    const camWorldYaw = wrapAngle(this.playerYaw + this.camRelYaw);
    const vFovRad = THREE3.MathUtils.degToRad(this.world.camera.fov);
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
        chests: radarChests
      }
    };
  }
  emitHud() {
    this.onHudUpdate(this.getHudSnapshot());
  }
};

// src/ui.ts
var GameUI = class {
  game;
  screenTitle = document.getElementById("screen-title");
  hud = document.getElementById("hud");
  countdownOverlay = document.getElementById("countdown-overlay");
  countdownNum = document.getElementById("countdown-num");
  countdownSub = document.getElementById("countdown-sub");
  screenResult = document.getElementById("screen-result");
  modalHowto = document.getElementById("modal-howto");
  modalRanking = document.getElementById("modal-ranking");
  modalPause = document.getElementById("modal-pause");
  btnStart = document.getElementById("btn-start");
  btnHowto = document.getElementById("btn-howto");
  btnRanking = document.getElementById("btn-ranking");
  btnCloseHowto = document.getElementById("btn-close-howto");
  btnCloseRanking = document.getElementById("btn-close-ranking");
  btnPause = document.getElementById("btn-pause");
  btnResume = document.getElementById("btn-resume");
  btnPauseRetry = document.getElementById("btn-pause-retry");
  btnPauseTitle = document.getElementById("btn-pause-title");
  btnRetry = document.getElementById("btn-retry");
  btnToTitle = document.getElementById("btn-to-title");
  // HUD readouts
  hudHpNum = document.getElementById("hud-hp-num");
  hudHpPips = Array.from(document.querySelectorAll("#hud-hp-pips .hp-pip"));
  hudTime = document.getElementById("hud-time");
  hudSunk = document.getElementById("hud-sunk");
  hudTreasure = document.getElementById("hud-treasure");
  hudScore = document.getElementById("hud-score");
  hudSpeed = document.getElementById("hud-speed");
  bossBarFlagship = document.getElementById("boss-bar-flagship");
  bossFillFlagship = document.getElementById("boss-fill-flagship");
  bossHpFlagship = document.getElementById("boss-hp-flagship");
  bossBarKraken = document.getElementById("boss-bar-kraken");
  bossFillKraken = document.getElementById("boss-fill-kraken");
  bossHpKraken = document.getElementById("boss-hp-kraken");
  eventBanner = document.getElementById("event-banner");
  tCrossBanner = document.getElementById("tcross-banner");
  lockReticle = document.getElementById("lock-reticle");
  lockReticleLabel = document.getElementById("lock-reticle-label");
  // Mini-Radar
  radarCanvas = document.getElementById("radar-canvas");
  radarCtx = this.radarCanvas.getContext("2d");
  // Steering rail, right camera stick, Auto-Lock toggle & Salvo Fire
  stickSteer = document.getElementById("stick-steer");
  stickSteerKnob = document.getElementById("stick-steer-knob");
  stickCam = document.getElementById("stick-cam");
  stickCamKnob = document.getElementById("stick-cam-knob");
  btnAutoLock = document.getElementById("btn-autolock");
  autoLockStateLabel = document.getElementById("autolock-state");
  btnSalvo = document.getElementById("btn-salvo");
  subSalvo = document.getElementById("sub-salvo");
  gaugeSalvo = document.getElementById("gauge-salvo");
  // Bottom multi-touch action buttons (減速 / ダッシュ / Uターン)
  btnBrake = document.getElementById("btn-brake");
  btnDash = document.getElementById("btn-dash");
  btnUTurn = document.getElementById("btn-uturn");
  subBrake = document.getElementById("sub-brake");
  subDash = document.getElementById("sub-dash");
  subUTurn = document.getElementById("sub-uturn");
  gaugeBrake = document.getElementById("gauge-brake");
  gaugeDash = document.getElementById("gauge-dash");
  gaugeUTurn = document.getElementById("gauge-uturn");
  // Result elements
  resultTitle = document.getElementById("result-title");
  resultQuote = document.getElementById("result-quote");
  resSunkCount = document.getElementById("res-sunk-count");
  resSunkScore = document.getElementById("res-sunk-score");
  resTreasureCount = document.getElementById("res-treasure-count");
  resTreasureScore = document.getElementById("res-treasure-score");
  resBossLabel = document.getElementById("res-boss-label");
  resBossScore = document.getElementById("res-boss-score");
  resSurviveScore = document.getElementById("res-survive-score");
  resTotalScore = document.getElementById("res-total-score");
  resultRankList = document.getElementById("result-rank-list");
  modalRankList = document.getElementById("modal-rank-list");
  // Independent multi-touch pointer IDs
  steerPointerId = null;
  camPointerId = null;
  salvoPointers = /* @__PURE__ */ new Set();
  brakePointers = /* @__PURE__ */ new Set();
  dashPointers = /* @__PURE__ */ new Set();
  uTurnPointers = /* @__PURE__ */ new Set();
  constructor(game) {
    this.game = game;
    this.bindButtons();
    this.bindMultiTouchControls();
    this.bindKeyboard();
  }
  markReady() {
    this.btnStart.disabled = false;
    this.btnStart.textContent = "\u51FA\u822A";
    this.btnStart.setAttribute("data-gate", "ready");
  }
  bindButtons() {
    this.btnStart.addEventListener("click", () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.startVoyage();
    });
    this.btnHowto.addEventListener("click", () => {
      this.modalHowto.classList.remove("hidden");
    });
    this.btnCloseHowto.addEventListener("click", () => {
      this.modalHowto.classList.add("hidden");
    });
    this.btnRanking.addEventListener("click", async () => {
      const top5 = await loadTop5();
      this.renderRankList(this.modalRankList, top5, null);
      this.modalRanking.classList.remove("hidden");
    });
    this.btnCloseRanking.addEventListener("click", () => {
      this.modalRanking.classList.add("hidden");
    });
    this.btnPause.addEventListener("click", () => {
      this.resetAllInputs();
      this.game.pause();
    });
    this.btnResume.addEventListener("click", () => {
      this.game.resume();
    });
    this.btnPauseRetry.addEventListener("click", () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.startVoyage();
    });
    this.btnPauseTitle.addEventListener("click", () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.returnToTitle();
    });
    this.btnRetry.addEventListener("click", () => {
      this.screenResult.classList.add("hidden");
      this.resetAllInputs();
      this.game.startVoyage();
    });
    this.btnToTitle.addEventListener("click", () => {
      this.screenResult.classList.add("hidden");
      this.resetAllInputs();
      this.game.returnToTitle();
    });
  }
  closeAllModals() {
    this.modalHowto.classList.add("hidden");
    this.modalRanking.classList.add("hidden");
    this.modalPause.classList.add("hidden");
  }
  resetAllInputs() {
    this.game.keyTurnLeft = false;
    this.game.keyTurnRight = false;
    this.game.keyCamLeft = false;
    this.game.keyCamRight = false;
    this.game.keyCamUp = false;
    this.game.keyCamDown = false;
    this.game.keySalvo = false;
    this.game.keyBrake = false;
    this.game.holdSalvo = false;
    this.game.holdBrake = false;
    this.game.stickSteerX = 0;
    this.game.stickCamX = 0;
    this.game.stickCamY = 0;
    this.steerPointerId = null;
    this.camPointerId = null;
    this.salvoPointers.clear();
    this.brakePointers.clear();
    this.dashPointers.clear();
    this.uTurnPointers.clear();
    this.btnSalvo.classList.remove("pressed");
    this.btnBrake.classList.remove("pressed");
    this.btnDash.classList.remove("pressed");
    this.btnUTurn.classList.remove("pressed");
  }
  bindHorizontalSlider(rail, getPointerId, setPointerId, onValue) {
    const updateFromClientX = (clientX) => {
      const rect = rail.getBoundingClientRect();
      const maxX = Math.max(1, rect.width * 0.5 - 20);
      const cx = rect.left + rect.width * 0.5;
      const dx = Math.max(-1, Math.min(1, (clientX - cx) / maxX));
      onValue(dx);
    };
    rail.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (getPointerId() !== null) return;
      setPointerId(e.pointerId);
      try {
        rail.setPointerCapture(e.pointerId);
      } catch {
      }
      updateFromClientX(e.clientX);
    });
    rail.addEventListener("pointermove", (e) => {
      if (e.pointerId !== getPointerId()) return;
      e.preventDefault();
      updateFromClientX(e.clientX);
    });
    const release = (e) => {
      if (e.pointerId !== getPointerId()) return;
      setPointerId(null);
      onValue(0);
    };
    rail.addEventListener("pointerup", release);
    rail.addEventListener("pointercancel", release);
    rail.addEventListener("lostpointercapture", release);
  }
  bindAnalogStick(pad, getPointerId, setPointerId, onVector) {
    const updateFromClient = (clientX, clientY) => {
      const rect = pad.getBoundingClientRect();
      const maxR = Math.max(1, rect.width * 0.42);
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = (clientX - cx) / maxR;
      let dy = (cy - clientY) / maxR;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      onVector(dx, dy);
    };
    pad.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      if (getPointerId() !== null) return;
      setPointerId(e.pointerId);
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {
      }
      updateFromClient(e.clientX, e.clientY);
    });
    pad.addEventListener("pointermove", (e) => {
      if (e.pointerId !== getPointerId()) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    });
    const release = (e) => {
      if (e.pointerId !== getPointerId()) return;
      setPointerId(null);
      onVector(0, 0);
    };
    pad.addEventListener("pointerup", release);
    pad.addEventListener("pointercancel", release);
    pad.addEventListener("lostpointercapture", release);
  }
  bindMultiTouchControls() {
    this.bindHorizontalSlider(
      this.stickSteer,
      () => this.steerPointerId,
      (id) => {
        this.steerPointerId = id;
      },
      (x) => {
        this.game.stickSteerX = x;
      }
    );
    this.bindAnalogStick(
      this.stickCam,
      () => this.camPointerId,
      (id) => {
        this.camPointerId = id;
      },
      (x, y) => {
        this.game.stickCamX = x;
        this.game.stickCamY = y;
      }
    );
    this.btnAutoLock.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.game.toggleAutoLock();
    });
    this.btnSalvo.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.salvoPointers.add(e.pointerId);
      try {
        this.btnSalvo.setPointerCapture(e.pointerId);
      } catch {
      }
      this.game.holdSalvo = true;
      this.btnSalvo.classList.add("pressed");
    });
    const releaseSalvo = (e) => {
      this.salvoPointers.delete(e.pointerId);
      if (this.salvoPointers.size === 0) {
        this.game.holdSalvo = false;
        if (!this.game.keySalvo) {
          this.btnSalvo.classList.remove("pressed");
        }
      }
    };
    this.btnSalvo.addEventListener("pointerup", releaseSalvo);
    this.btnSalvo.addEventListener("pointercancel", releaseSalvo);
    this.btnSalvo.addEventListener("lostpointercapture", releaseSalvo);
    this.btnBrake.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.brakePointers.add(e.pointerId);
      try {
        this.btnBrake.setPointerCapture(e.pointerId);
      } catch {
      }
      this.game.holdBrake = true;
      this.btnBrake.classList.add("pressed");
    });
    const releaseBrake = (e) => {
      this.brakePointers.delete(e.pointerId);
      if (this.brakePointers.size === 0) {
        this.game.holdBrake = false;
        if (!this.game.keyBrake) {
          this.btnBrake.classList.remove("pressed");
        }
      }
    };
    this.btnBrake.addEventListener("pointerup", releaseBrake);
    this.btnBrake.addEventListener("pointercancel", releaseBrake);
    this.btnBrake.addEventListener("lostpointercapture", releaseBrake);
    this.btnDash.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.dashPointers.add(e.pointerId);
      try {
        this.btnDash.setPointerCapture(e.pointerId);
      } catch {
      }
      this.btnDash.classList.add("pressed");
      this.game.triggerTurbo();
    });
    const releaseDash = (e) => {
      this.dashPointers.delete(e.pointerId);
      if (this.dashPointers.size === 0) {
        this.btnDash.classList.remove("pressed");
      }
    };
    this.btnDash.addEventListener("pointerup", releaseDash);
    this.btnDash.addEventListener("pointercancel", releaseDash);
    this.btnDash.addEventListener("lostpointercapture", releaseDash);
    this.btnUTurn.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      this.uTurnPointers.add(e.pointerId);
      try {
        this.btnUTurn.setPointerCapture(e.pointerId);
      } catch {
      }
      this.btnUTurn.classList.add("pressed");
      this.game.triggerUTurn();
    });
    const releaseUTurn = (e) => {
      this.uTurnPointers.delete(e.pointerId);
      if (this.uTurnPointers.size === 0) {
        this.btnUTurn.classList.remove("pressed");
      }
    };
    this.btnUTurn.addEventListener("pointerup", releaseUTurn);
    this.btnUTurn.addEventListener("pointercancel", releaseUTurn);
    this.btnUTurn.addEventListener("lostpointercapture", releaseUTurn);
  }
  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyA") {
        this.game.keyTurnLeft = true;
      } else if (e.code === "KeyD") {
        this.game.keyTurnRight = true;
      } else if (e.code === "ArrowLeft") {
        e.preventDefault();
        this.game.keyCamLeft = true;
      } else if (e.code === "ArrowRight") {
        e.preventDefault();
        this.game.keyCamRight = true;
      } else if (e.code === "ArrowUp") {
        e.preventDefault();
        this.game.keyCamUp = true;
      } else if (e.code === "ArrowDown") {
        e.preventDefault();
        this.game.keyCamDown = true;
      } else if (e.code === "KeyC") {
        if (!e.repeat) {
          this.game.toggleAutoLock();
        }
      } else if (e.code === "KeyF") {
        this.game.keySalvo = true;
        this.btnSalvo.classList.add("pressed");
      } else if (e.code === "KeyZ") {
        this.game.keyBrake = true;
        this.btnBrake.classList.add("pressed");
      } else if (e.code === "KeyX") {
        if (!e.repeat) {
          this.btnUTurn.classList.add("pressed");
          this.game.triggerUTurn();
        }
      } else if (e.code === "Space") {
        if (this.game.screen === "playing") {
          e.preventDefault();
          if (!e.repeat) {
            this.btnDash.classList.add("pressed");
            this.game.triggerTurbo();
          }
        }
      } else if (e.code === "Escape" || e.code === "KeyP") {
        if (this.game.screen === "playing" || this.game.screen === "countdown") {
          this.resetAllInputs();
          this.game.pause();
        } else if (this.game.screen === "paused") {
          this.game.resume();
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "KeyA") {
        this.game.keyTurnLeft = false;
      } else if (e.code === "KeyD") {
        this.game.keyTurnRight = false;
      } else if (e.code === "ArrowLeft") {
        this.game.keyCamLeft = false;
      } else if (e.code === "ArrowRight") {
        this.game.keyCamRight = false;
      } else if (e.code === "ArrowUp") {
        this.game.keyCamUp = false;
      } else if (e.code === "ArrowDown") {
        this.game.keyCamDown = false;
      } else if (e.code === "KeyF") {
        this.game.keySalvo = false;
        if (this.salvoPointers.size === 0) {
          this.btnSalvo.classList.remove("pressed");
        }
      } else if (e.code === "KeyZ") {
        this.game.keyBrake = false;
        if (this.brakePointers.size === 0) {
          this.btnBrake.classList.remove("pressed");
        }
      } else if (e.code === "KeyX") {
        if (this.uTurnPointers.size === 0) {
          this.btnUTurn.classList.remove("pressed");
        }
      } else if (e.code === "Space") {
        if (this.dashPointers.size === 0) {
          this.btnDash.classList.remove("pressed");
        }
      }
    });
    window.addEventListener("blur", () => {
      this.resetAllInputs();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.resetAllInputs();
      }
    });
  }
  renderRadar(radar) {
    const ctx = this.radarCtx;
    if (!ctx) return;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = w * 0.45;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(118, 212, 255, 0.24)";
    ctx.lineWidth = 1.5;
    for (const f of [0.35, 0.7, 1]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * f, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 229, 145, 0.85)";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("N", cx, 4);
    const camCanvasAng = -Math.PI * 0.5 - radar.camWorldYaw;
    const halfFov = Math.max(0.25, Math.min(1.1, radar.fovRad * 0.55));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 0.96, camCanvasAng - halfFov, camCanvasAng + halfFov);
    ctx.closePath();
    ctx.fillStyle = "rgba(118, 212, 255, 0.20)";
    ctx.fill();
    ctx.strokeStyle = "rgba(140, 230, 255, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
    const playerCanvasAng = -Math.PI * 0.5 - radar.playerYaw;
    const broadsideR = Math.min(radius * 0.96, radar.playerRange / radar.range * radius);
    ctx.save();
    ctx.fillStyle = "rgba(124, 232, 255, 0.14)";
    for (const sideAng of [playerCanvasAng - Math.PI * 0.5, playerCanvasAng + Math.PI * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, broadsideR, sideAng - Math.PI * 0.25, sideAng + Math.PI * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    for (const c of radar.chests) {
      const rx = c.dx / radar.range * radius;
      const ry = c.dz / radar.range * radius;
      if (Math.hypot(rx, ry) > radius * 0.94) continue;
      ctx.fillStyle = "#ffe066";
      ctx.beginPath();
      ctx.arc(cx + rx, cy + ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const e of radar.enemies) {
      let rx = e.dx / radar.range * radius;
      let ry = e.dz / radar.range * radius;
      const d = Math.hypot(rx, ry);
      const maxD = radius * 0.9;
      if (d > maxD) {
        rx = rx / d * maxD;
        ry = ry / d * maxD;
      }
      const ex = cx + rx;
      const ey = cy + ry;
      if (e.kind === "kraken") {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.beginPath();
        const spikes = 6;
        for (let s = 0; s < spikes * 2; s++) {
          const r = s % 2 === 0 ? 10.5 : 5.4;
          const a = s / (spikes * 2) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = "#c44dff";
        ctx.fill();
        ctx.strokeStyle = "#f6dcff";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
        continue;
      }
      const eAng = -Math.PI * 0.5 - e.yaw;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(eAng);
      const sz = e.kind === "flagship" ? 9.5 : 6.8;
      ctx.beginPath();
      ctx.moveTo(sz, 0);
      ctx.lineTo(-sz * 0.72, -sz * 0.62);
      ctx.lineTo(-sz * 0.42, 0);
      ctx.lineTo(-sz * 0.72, sz * 0.62);
      ctx.closePath();
      ctx.fillStyle = e.kind === "flagship" ? "#ffaa2b" : "#ff4d4d";
      ctx.fill();
      ctx.strokeStyle = e.kind === "flagship" ? "#fff4b8" : "#ffd2d2";
      ctx.lineWidth = e.kind === "flagship" ? 2 : 1.3;
      ctx.stroke();
      ctx.restore();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(playerCanvasAng);
    ctx.beginPath();
    ctx.moveTo(9.5, 0);
    ctx.lineTo(-6.5, -5.8);
    ctx.lineTo(-3.8, 0);
    ctx.lineTo(-6.5, 5.8);
    ctx.closePath();
    ctx.fillStyle = "#6cf2ff";
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }
  updateHud(snap) {
    this.screenTitle.classList.toggle("hidden", snap.screen !== "title");
    this.hud.classList.toggle(
      "hidden",
      snap.screen !== "playing" && snap.screen !== "countdown" && snap.screen !== "paused"
    );
    this.countdownOverlay.classList.toggle("hidden", snap.screen !== "countdown");
    this.modalPause.classList.toggle("hidden", snap.screen !== "paused");
    if (snap.screen !== "gameover") {
      this.screenResult.classList.add("hidden");
    }
    if (snap.screen === "countdown") {
      const n = Math.max(1, snap.countdownValue);
      this.countdownNum.textContent = String(n);
      this.countdownSub.textContent = n === 1 ? "\u9762\u8235\u3044\u3063\u3071\u30FC\u3044\uFF01" : "\u51FA\u822A\u30AB\u30A6\u30F3\u30C8\u30C0\u30A6\u30F3";
    }
    this.hudHpNum.textContent = `${snap.hp}/${snap.maxHp}`;
    for (let i = 0; i < this.hudHpPips.length; i++) {
      this.hudHpPips[i].classList.toggle("lost", i >= snap.hp);
    }
    this.hudTime.textContent = snap.timeLeft.toFixed(1);
    this.hudTime.classList.toggle("urgent", snap.timeLeft <= 15);
    this.hudSunk.textContent = String(snap.sunk);
    this.hudTreasure.textContent = String(snap.treasures);
    this.hudScore.textContent = snap.score.toLocaleString("ja-JP");
    this.hudSpeed.textContent = `${snap.speedKnots} kt`;
    this.bossBarFlagship.classList.toggle("hidden", !snap.flagshipActive);
    if (snap.flagshipActive) {
      const pct = Math.max(0, Math.round(snap.flagshipHpRatio * 100));
      this.bossFillFlagship.style.width = `${pct}%`;
      this.bossHpFlagship.textContent = `${pct}%`;
    }
    this.bossBarKraken.classList.toggle("hidden", !snap.krakenActive);
    if (snap.krakenActive) {
      const pct = Math.max(0, Math.round(snap.krakenHpRatio * 100));
      this.bossFillKraken.style.width = `${pct}%`;
      this.bossHpKraken.textContent = `${pct}%`;
    }
    if (snap.bannerText) {
      this.eventBanner.textContent = snap.bannerText;
      this.eventBanner.classList.remove("hidden");
    } else {
      this.eventBanner.classList.add("hidden");
    }
    if (snap.tCrossBannerText) {
      this.tCrossBanner.textContent = snap.tCrossBannerText;
      this.tCrossBanner.classList.remove("hidden");
    } else {
      this.tCrossBanner.classList.add("hidden");
    }
    if (snap.lockReticle.visible) {
      this.lockReticle.classList.remove("hidden");
      this.lockReticle.classList.toggle("kraken", snap.lockReticle.isKraken);
      this.lockReticle.style.left = `${(snap.lockReticle.xNorm * 100).toFixed(2)}%`;
      this.lockReticle.style.top = `${(snap.lockReticle.yNorm * 100).toFixed(2)}%`;
      this.lockReticleLabel.textContent = `LOCK: ${snap.lockReticle.label}`;
    } else {
      this.lockReticle.classList.add("hidden");
    }
    if (snap.screen === "playing" || snap.screen === "countdown") {
      this.renderRadar(snap.radar);
    }
    const railWidth = this.stickSteer.clientWidth || 120;
    const railTravel = Math.max(22, railWidth * 0.5 - 24);
    this.stickSteerKnob.style.transform = `translate(calc(-50% + ${snap.steerX * railTravel}px), -50%)`;
    const camKnobTravel = 23;
    this.stickCamKnob.style.transform = `translate(calc(-50% + ${snap.camStickX * camKnobTravel}px), calc(-50% + ${-snap.camStickY * camKnobTravel}px))`;
    this.btnAutoLock.classList.toggle("active", snap.autoLockEnabled);
    this.autoLockStateLabel.textContent = snap.autoLockEnabled ? "ON" : "OFF";
    const salvoAnyTCross = snap.leftTCross || snap.rightTCross;
    const salvoAnyInRange = snap.leftInRange || snap.rightInRange || snap.frontInRange;
    this.btnSalvo.classList.toggle("in-range", salvoAnyInRange && !salvoAnyTCross);
    this.btnSalvo.classList.toggle("t-cross", salvoAnyTCross);
    this.subSalvo.textContent = salvoAnyTCross ? "\u4E01\u5B57\xD72\uFF01\u4E00\u6589!" : salvoAnyInRange ? "\u5C04\u754C\u5185\uFF013\u65B9\u5411" : "3\u65B9\u5411\u9023\u5C04";
    this.gaugeSalvo.style.width = `${Math.round(snap.salvoReloadRatio * 100)}%`;
    this.btnBrake.classList.toggle("active", snap.braking);
    this.subBrake.textContent = snap.braking ? "\u6E1B\u901F\u30FB\u5C0F\u56DE\u308A\u4E2D" : "\u62BC\u3059\u9593 35%";
    this.gaugeBrake.style.width = `${Math.round(snap.speedRatio * 100)}%`;
    this.btnDash.classList.toggle("ready", snap.dashState === "ready");
    this.btnDash.classList.toggle("active", snap.dashState === "active");
    this.subDash.textContent = snap.dashState === "active" ? "\u7121\u6575\u30FB\u5438\u5F15\u4E2D\uFF01" : snap.dashState === "ready" ? "\u6E96\u5099OK" : "\u518D\u5145\u586B\u4E2D";
    this.gaugeDash.style.width = `${Math.round(snap.dashRatio * 100)}%`;
    this.btnUTurn.classList.toggle("ready", snap.uTurnState === "ready");
    this.btnUTurn.classList.toggle("active", snap.uTurnState === "active");
    this.btnUTurn.classList.toggle("cooldown", snap.uTurnState === "cooldown");
    this.subUTurn.textContent = snap.uTurnState === "active" ? "\u65CB\u56DE\u4E2D\uFF01" : snap.uTurnState === "cooldown" ? `\u3042\u3068 ${snap.uTurnCooldown.toFixed(1)}\u79D2` : "180\xB0\u53CD\u8EE2";
    this.gaugeUTurn.style.width = `${Math.round(snap.uTurnRatio * 100)}%`;
  }
  showResult(breakdown, top5, runId) {
    this.screenTitle.classList.add("hidden");
    this.hud.classList.add("hidden");
    this.countdownOverlay.classList.add("hidden");
    this.modalPause.classList.add("hidden");
    this.screenResult.classList.remove("hidden");
    if (!breakdown.survived) {
      this.resultTitle.textContent = "\u6C88\u6CA1\u2026 \u822A\u6D77\u7D42\u4E86";
      this.resultQuote.textContent = "\u300C\u304F\u3045\u301C\u3063\u3001\u6B21\u306F\u4E01\u5B57\u6226\u6CD5\u3068\u4E00\u6589\u5C04\u6483\u3067\u7D76\u5BFE\u306B\u6C88\u307E\u306A\u3044\u308F\u3088\uFF01\u300D";
    } else if (breakdown.flagshipDefeated && breakdown.krakenDefeated) {
      this.resultTitle.textContent = "\u4E21\u30DC\u30B9\u6483\u7834\uFF01 \u5927\u6D77\u539F \u5B8C\u5168\u5236\u8987\uFF01";
      this.resultQuote.textContent = "\u300C\u6575\u65D7\u8266\u3082\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3\u3082\u6483\u7834\uFF01 \u5927\u6D77\u539F\u306F\u3042\u305F\u3057\u306E\u3082\u306E\u3088\u3063\uFF01\u300D";
    } else if (breakdown.krakenDefeated) {
      this.resultTitle.textContent = "\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3\u6483\u7834\uFF01 \u5B8C\u8D70\uFF01";
      this.resultQuote.textContent = "\u300C\u3042\u306E\u5DE8\u5927\u30AF\u30E9\u30FC\u30B1\u30F3\u3092\u9000\u6CBB\u3057\u305F\u308F\uFF01 \u6B21\u306F\u6575\u65D7\u8266\u3082\u6C88\u3081\u308B\u308F\u3088\u3063\uFF01\u300D";
    } else if (breakdown.flagshipDefeated) {
      this.resultTitle.textContent = "\u6575\u65D7\u8266\u6483\u6C88\uFF01 \u5927\u822A\u6D77 \u5B8C\u8D70\uFF01";
      this.resultQuote.textContent = "\u300C\u6575\u65D7\u8266\u3092\u6483\u6C88\uFF01 \u6B21\u306F\u30AF\u30E9\u30FC\u30B1\u30F3\u3082\u4E00\u7DD2\u306B\u5012\u3057\u3066\u307F\u305B\u308B\u308F\u3063\uFF01\u300D";
    } else {
      this.resultTitle.textContent = "90\u79D2 \u5927\u822A\u6D77 \u5B8C\u8D70\uFF01";
      this.resultQuote.textContent = "\u300C\u9762\u8235\u3044\u3063\u3071\u30FC\u3044\uFF01 \u304A\u5B9D\u3044\u3063\u3071\u3044\u624B\u306B\u5165\u308C\u305F\u308F\u306D\u3063\uFF01\u300D";
    }
    this.resSunkCount.textContent = String(breakdown.sunkCount);
    this.resSunkScore.textContent = breakdown.sunkScore.toLocaleString("ja-JP");
    this.resTreasureCount.textContent = String(breakdown.treasureCount);
    this.resTreasureScore.textContent = breakdown.treasureScore.toLocaleString("ja-JP");
    this.resBossLabel.textContent = breakdown.bossDefeatedCount > 0 ? `\u30DC\u30B9\u6483\u7834\u30DC\u30FC\u30CA\u30B9 (${breakdown.bossDefeatedCount}\u4F53)` : "\u30DC\u30B9\u6483\u7834\u30DC\u30FC\u30CA\u30B9";
    this.resBossScore.textContent = breakdown.bossScore.toLocaleString("ja-JP");
    this.resSurviveScore.textContent = breakdown.surviveScore.toLocaleString("ja-JP");
    this.resTotalScore.textContent = breakdown.totalScore.toLocaleString("ja-JP");
    this.renderRankList(this.resultRankList, top5, runId);
  }
  renderRankList(container, entries, highlightId) {
    container.innerHTML = "";
    if (entries.length === 0) {
      const empty = document.createElement("div");
      empty.className = "rank-empty";
      empty.textContent = "\u307E\u3060\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093\u3002\u51FA\u822A\u3057\u3066\u30B9\u30B3\u30A2\u3092\u6B8B\u305D\u3046\uFF01";
      container.appendChild(empty);
      return;
    }
    entries.forEach((entry, idx) => {
      const row = document.createElement("div");
      row.className = "rank-item" + (highlightId && entry.id === highlightId ? " highlight" : "");
      const num = document.createElement("div");
      num.className = "rank-num";
      num.textContent = `${idx + 1}`;
      const info = document.createElement("div");
      info.innerHTML = `<div class="rank-meta">\u6483\u6C88 ${entry.sunk}\u96BB / \u8CA1\u5B9D ${entry.treasures}\u500B / ${entry.outcome}</div>`;
      const score = document.createElement("div");
      score.className = "rank-score";
      score.textContent = entry.score.toLocaleString("ja-JP");
      row.append(num, info, score);
      container.appendChild(row);
    });
  }
};

// src/main.ts
async function bootstrap() {
  const canvas = document.getElementById("game-canvas");
  const world = new WorldRenderer(canvas);
  let ui;
  const game = new NavalGame(
    world,
    (snap) => {
      ui?.updateHud(snap);
    },
    (breakdown, top5, runId) => {
      ui?.showResult(breakdown, top5, runId);
    }
  );
  ui = new GameUI(game);
  const buildPublicState = () => {
    const snap = game.getHudSnapshot();
    return {
      screen: game.screen === "title" ? "title" : game.screen === "gameover" ? "gameover" : "playing",
      phase: game.screen,
      score: game.score,
      lives: game.hp,
      timeLeft: Number(game.timeLeft.toFixed(2)),
      sunk: game.sunkCount,
      treasures: game.treasureCount,
      tCrossHits: game.tCrossHits,
      enemyCount: snap.radar.enemies.length,
      player: {
        x: Number(game.playerX.toFixed(2)),
        z: Number(game.playerZ.toFixed(2)),
        yaw: Number(game.playerYaw.toFixed(3)),
        speed: Number(game.playerSpeed.toFixed(2)),
        turbo: game.turboActiveTimer > 0,
        braking: game.isBraking,
        uTurning: game.uTurnActive,
        uTurnCooldown: Number(game.uTurnCooldown.toFixed(2)),
        cannonRange: game.getPlayerCannonRange()
      },
      camera: {
        relYaw: Number(game.camRelYaw.toFixed(3)),
        pitch: Number(game.camPitch.toFixed(3)),
        autoLock: game.autoLockEnabled,
        lockedTarget: game.getAutoLockTargetLabel()
      },
      bossesSpawned: game.bossesSpawned,
      kraken: game.kraken && !game.kraken.sinking ? {
        active: true,
        hp: Number(game.kraken.hp.toFixed(1)),
        maxHp: game.kraken.maxHp,
        x: Number(game.kraken.x.toFixed(2)),
        z: Number(game.kraken.z.toFixed(2)),
        yaw: Number(game.kraken.yaw.toFixed(3)),
        warningActive: game.kraken.telegraph !== null
      } : {
        active: false,
        hp: 0,
        maxHp: 0,
        x: 0,
        z: 0,
        yaw: 0,
        warningActive: false
      }
    };
  };
  const handle = {
    get state() {
      return buildPublicState();
    },
    sim(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = 1 / 60;
      for (let i = 0; i < steps; i++) {
        game.step(dt);
      }
      world.render();
    },
    pause() {
      game.pause();
    },
    resume() {
      game.resume();
    },
    startVoyage() {
      game.startVoyage();
    },
    jumpToBossPhase() {
      game.jumpToBossPhase();
    },
    toggleAutoLock() {
      game.toggleAutoLock();
    },
    fireSalvoOnce() {
      game.fireSalvoOnce();
    },
    triggerUTurn() {
      game.triggerUTurn();
    },
    setBrake(active) {
      game.holdBrake = active;
    }
  };
  window.game = handle;
  await Promise.all([
    document.fonts?.ready?.catch(() => void 0),
    game.init()
  ]);
  ui.markReady();
  const timer = new THREE4.Timer();
  const loop = (now) => {
    requestAnimationFrame(loop);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    game.step(dt);
    world.render();
  };
  requestAnimationFrame(loop);
}
void bootstrap();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vc3JjL3dvcmxkLnRzIiwgIi4uL3NyYy93YXRlclNoYWRlci50cyIsICIuLi9zcmMvZ2FtZS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uL3NyYy9zdG9yYWdlLnRzIiwgIi4uL3NyYy91aS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHsgV29ybGRSZW5kZXJlciB9IGZyb20gJy4vd29ybGQnO1xuaW1wb3J0IHsgTmF2YWxHYW1lIH0gZnJvbSAnLi9nYW1lJztcbmltcG9ydCB7IEdhbWVVSSB9IGZyb20gJy4vdWknO1xuaW1wb3J0IHR5cGUgeyBHYW1lSGFuZGxlIH0gZnJvbSAnLi90eXBlcyc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhbWUtY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gIGNvbnN0IHdvcmxkID0gbmV3IFdvcmxkUmVuZGVyZXIoY2FudmFzKTtcblxuICBsZXQgdWkhOiBHYW1lVUk7XG4gIGNvbnN0IGdhbWUgPSBuZXcgTmF2YWxHYW1lKFxuICAgIHdvcmxkLFxuICAgIChzbmFwKSA9PiB7XG4gICAgICB1aT8udXBkYXRlSHVkKHNuYXApO1xuICAgIH0sXG4gICAgKGJyZWFrZG93biwgdG9wNSwgcnVuSWQpID0+IHtcbiAgICAgIHVpPy5zaG93UmVzdWx0KGJyZWFrZG93biwgdG9wNSwgcnVuSWQpO1xuICAgIH0sXG4gICk7XG4gIHVpID0gbmV3IEdhbWVVSShnYW1lKTtcblxuICBjb25zdCBidWlsZFB1YmxpY1N0YXRlID0gKCk6IEdhbWVIYW5kbGVbJ3N0YXRlJ10gPT4ge1xuICAgIGNvbnN0IHNuYXAgPSBnYW1lLmdldEh1ZFNuYXBzaG90KCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjpcbiAgICAgICAgZ2FtZS5zY3JlZW4gPT09ICd0aXRsZSdcbiAgICAgICAgICA/ICd0aXRsZSdcbiAgICAgICAgICA6IGdhbWUuc2NyZWVuID09PSAnZ2FtZW92ZXInXG4gICAgICAgICAgICA/ICdnYW1lb3ZlcidcbiAgICAgICAgICAgIDogJ3BsYXlpbmcnLFxuICAgICAgcGhhc2U6IGdhbWUuc2NyZWVuLFxuICAgICAgc2NvcmU6IGdhbWUuc2NvcmUsXG4gICAgICBsaXZlczogZ2FtZS5ocCxcbiAgICAgIHRpbWVMZWZ0OiBOdW1iZXIoZ2FtZS50aW1lTGVmdC50b0ZpeGVkKDIpKSxcbiAgICAgIHN1bms6IGdhbWUuc3Vua0NvdW50LFxuICAgICAgdHJlYXN1cmVzOiBnYW1lLnRyZWFzdXJlQ291bnQsXG4gICAgICB0Q3Jvc3NIaXRzOiBnYW1lLnRDcm9zc0hpdHMsXG4gICAgICBlbmVteUNvdW50OiBzbmFwLnJhZGFyLmVuZW1pZXMubGVuZ3RoLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IE51bWJlcihnYW1lLnBsYXllclgudG9GaXhlZCgyKSksXG4gICAgICAgIHo6IE51bWJlcihnYW1lLnBsYXllcloudG9GaXhlZCgyKSksXG4gICAgICAgIHlhdzogTnVtYmVyKGdhbWUucGxheWVyWWF3LnRvRml4ZWQoMykpLFxuICAgICAgICBzcGVlZDogTnVtYmVyKGdhbWUucGxheWVyU3BlZWQudG9GaXhlZCgyKSksXG4gICAgICAgIHR1cmJvOiBnYW1lLnR1cmJvQWN0aXZlVGltZXIgPiAwLFxuICAgICAgICBicmFraW5nOiBnYW1lLmlzQnJha2luZyxcbiAgICAgICAgdVR1cm5pbmc6IGdhbWUudVR1cm5BY3RpdmUsXG4gICAgICAgIHVUdXJuQ29vbGRvd246IE51bWJlcihnYW1lLnVUdXJuQ29vbGRvd24udG9GaXhlZCgyKSksXG4gICAgICAgIGNhbm5vblJhbmdlOiBnYW1lLmdldFBsYXllckNhbm5vblJhbmdlKCksXG4gICAgICB9LFxuICAgICAgY2FtZXJhOiB7XG4gICAgICAgIHJlbFlhdzogTnVtYmVyKGdhbWUuY2FtUmVsWWF3LnRvRml4ZWQoMykpLFxuICAgICAgICBwaXRjaDogTnVtYmVyKGdhbWUuY2FtUGl0Y2gudG9GaXhlZCgzKSksXG4gICAgICAgIGF1dG9Mb2NrOiBnYW1lLmF1dG9Mb2NrRW5hYmxlZCxcbiAgICAgICAgbG9ja2VkVGFyZ2V0OiBnYW1lLmdldEF1dG9Mb2NrVGFyZ2V0TGFiZWwoKSxcbiAgICAgIH0sXG4gICAgICBib3NzZXNTcGF3bmVkOiBnYW1lLmJvc3Nlc1NwYXduZWQsXG4gICAgICBrcmFrZW46IGdhbWUua3Jha2VuICYmICFnYW1lLmtyYWtlbi5zaW5raW5nXG4gICAgICAgID8ge1xuICAgICAgICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgICAgICAgaHA6IE51bWJlcihnYW1lLmtyYWtlbi5ocC50b0ZpeGVkKDEpKSxcbiAgICAgICAgICAgIG1heEhwOiBnYW1lLmtyYWtlbi5tYXhIcCxcbiAgICAgICAgICAgIHg6IE51bWJlcihnYW1lLmtyYWtlbi54LnRvRml4ZWQoMikpLFxuICAgICAgICAgICAgejogTnVtYmVyKGdhbWUua3Jha2VuLnoudG9GaXhlZCgyKSksXG4gICAgICAgICAgICB5YXc6IE51bWJlcihnYW1lLmtyYWtlbi55YXcudG9GaXhlZCgzKSksXG4gICAgICAgICAgICB3YXJuaW5nQWN0aXZlOiBnYW1lLmtyYWtlbi50ZWxlZ3JhcGggIT09IG51bGwsXG4gICAgICAgICAgfVxuICAgICAgICA6IHtcbiAgICAgICAgICAgIGFjdGl2ZTogZmFsc2UsXG4gICAgICAgICAgICBocDogMCxcbiAgICAgICAgICAgIG1heEhwOiAwLFxuICAgICAgICAgICAgeDogMCxcbiAgICAgICAgICAgIHo6IDAsXG4gICAgICAgICAgICB5YXc6IDAsXG4gICAgICAgICAgICB3YXJuaW5nQWN0aXZlOiBmYWxzZSxcbiAgICAgICAgICB9LFxuICAgIH07XG4gIH07XG5cbiAgY29uc3QgaGFuZGxlOiBHYW1lSGFuZGxlID0ge1xuICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgIHJldHVybiBidWlsZFB1YmxpY1N0YXRlKCk7XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICBjb25zdCBkdCA9IDEgLyA2MDtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICBnYW1lLnN0ZXAoZHQpO1xuICAgICAgfVxuICAgICAgd29ybGQucmVuZGVyKCk7XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIGdhbWUucGF1c2UoKTtcbiAgICB9LFxuICAgIHJlc3VtZSgpIHtcbiAgICAgIGdhbWUucmVzdW1lKCk7XG4gICAgfSxcbiAgICBzdGFydFZveWFnZSgpIHtcbiAgICAgIGdhbWUuc3RhcnRWb3lhZ2UoKTtcbiAgICB9LFxuICAgIGp1bXBUb0Jvc3NQaGFzZSgpIHtcbiAgICAgIGdhbWUuanVtcFRvQm9zc1BoYXNlKCk7XG4gICAgfSxcbiAgICB0b2dnbGVBdXRvTG9jaygpIHtcbiAgICAgIGdhbWUudG9nZ2xlQXV0b0xvY2soKTtcbiAgICB9LFxuICAgIGZpcmVTYWx2b09uY2UoKSB7XG4gICAgICBnYW1lLmZpcmVTYWx2b09uY2UoKTtcbiAgICB9LFxuICAgIHRyaWdnZXJVVHVybigpIHtcbiAgICAgIGdhbWUudHJpZ2dlclVUdXJuKCk7XG4gICAgfSxcbiAgICBzZXRCcmFrZShhY3RpdmU6IGJvb2xlYW4pIHtcbiAgICAgIGdhbWUuaG9sZEJyYWtlID0gYWN0aXZlO1xuICAgIH0sXG4gIH07XG4gIHdpbmRvdy5nYW1lID0gaGFuZGxlO1xuXG4gIC8vIFdhaXQgZm9yIGZvbnRzICYgM0QgYXNzZXRzICsgc2hhZGVyIHdhcm0tdXAgYmVmb3JlIGVuYWJsaW5nIFN0YXJ0IENUQVxuICBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgZG9jdW1lbnQuZm9udHM/LnJlYWR5Py5jYXRjaCgoKSA9PiB1bmRlZmluZWQpLFxuICAgIGdhbWUuaW5pdCgpLFxuICBdKTtcbiAgdWkubWFya1JlYWR5KCk7XG5cbiAgY29uc3QgdGltZXIgPSBuZXcgVEhSRUUuVGltZXIoKTtcbiAgY29uc3QgbG9vcCA9IChub3c6IG51bWJlcikgPT4ge1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbiAgICB0aW1lci51cGRhdGUobm93KTtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKHRpbWVyLmdldERlbHRhKCksIDAuMDUpO1xuICAgIGdhbWUuc3RlcChkdCk7XG4gICAgd29ybGQucmVuZGVyKCk7XG4gIH07XG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbn1cblxudm9pZCBib290c3RyYXAoKTtcbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgeyBHTFRGTG9hZGVyIH0gZnJvbSAndGhyZWUvYWRkb25zL2xvYWRlcnMvR0xURkxvYWRlci5qcyc7XG5pbXBvcnQge1xuICBPQ0VBTl9HUklEX1NURVAsXG4gIGNyZWF0ZU9jZWFuU3VyZmFjZSxcbiAgY3JlYXRlU3VtbWVyU2t5RG9tZSxcbiAgdHlwZSBPY2VhblVuaWZvcm1zLFxuICB0eXBlIFNreVVuaWZvcm1zLFxufSBmcm9tICcuL3dhdGVyU2hhZGVyJztcblxuZXhwb3J0IHR5cGUgTW9kZWxLZXkgPVxuICB8ICdwbGF5ZXJfc2hpcCdcbiAgfCAnZW5lbXlfc2hpcCdcbiAgfCAnYm9zc19mbGFnc2hpcCdcbiAgfCAnYm9zc19rcmFrZW4nXG4gIHwgJ3RyZWFzdXJlX2NoZXN0JztcblxuZXhwb3J0IGludGVyZmFjZSBMb2FkZWRNb2RlbHMge1xuICBwbGF5ZXJfc2hpcDogVEhSRUUuT2JqZWN0M0Q7XG4gIGVuZW15X3NoaXA6IFRIUkVFLk9iamVjdDNEO1xuICBib3NzX2ZsYWdzaGlwOiBUSFJFRS5PYmplY3QzRDtcbiAgYm9zc19rcmFrZW46IFRIUkVFLk9iamVjdDNEO1xuICB0cmVhc3VyZV9jaGVzdDogVEhSRUUuT2JqZWN0M0Q7XG59XG5cbi8qKlxuICogQ3JlYXRlcyBhIGZsYXQgXHUwMEIxNDVcdTAwQjAgYnJvYWRzaWRlIGZpcmluZyBhcmMgc2VjdG9yIG9uIHRoZSBvY2VhbiBzdXJmYWNlLlxuICogc2lkZSA9IC0xIChwb3J0IC8gLVgpLCBzaWRlID0gKzEgKHN0YXJib2FyZCAvICtYKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUJyb2Fkc2lkZUFyY01lc2goXG4gIHNpZGU6IC0xIHwgMSxcbiAgaW5uZXJSYWRpdXM6IG51bWJlcixcbiAgb3V0ZXJSYWRpdXM6IG51bWJlcixcbik6IHsgZ3JvdXA6IFRIUkVFLkdyb3VwOyBmaWxsTWF0OiBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbDsgcmltTWF0OiBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCB9IHtcbiAgY29uc3QgZ3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcblxuICAvLyBQbGFuZSBsaWVzIGluIFhZIGJlZm9yZSByb3RhdGVYKC1QSS8yKTpcbiAgLy8gSW4gWFksIGFuZ2xlIDAgaXMgK1gsICtQSS8yIGlzICtZIC0+IGFmdGVyIHJvdGF0ZVgoLVBJLzIpLCArWSBiZWNvbWVzIC1aIChib3cpLCArWCBzdGF5cyArWCAoc3RhcmJvYXJkKSwgLVggc3RheXMgLVggKHBvcnQpLlxuICBjb25zdCBjZW50ZXJBbmdsZSA9IHNpZGUgPT09IDEgPyAwIDogTWF0aC5QSTtcbiAgY29uc3QgaGFsZkFuZ2xlID0gTWF0aC5QSSAvIDQ7IC8vIFx1MDBCMTQ1XHUwMEIwXG4gIGNvbnN0IHN0YXJ0QW5nbGUgPSBjZW50ZXJBbmdsZSAtIGhhbGZBbmdsZTtcbiAgY29uc3Qgc3dlZXAgPSBoYWxmQW5nbGUgKiAyO1xuXG4gIGNvbnN0IGZpbGxHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KGlubmVyUmFkaXVzLCBvdXRlclJhZGl1cywgMjgsIDEsIHN0YXJ0QW5nbGUsIHN3ZWVwKTtcbiAgZmlsbEdlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gIGNvbnN0IGZpbGxNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweDljZjBmZixcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjIyLFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCBmaWxsTWVzaCA9IG5ldyBUSFJFRS5NZXNoKGZpbGxHZW8sIGZpbGxNYXQpO1xuICBmaWxsTWVzaC5wb3NpdGlvbi55ID0gMC4xNjtcblxuICBjb25zdCByaW1HZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KG91dGVyUmFkaXVzIC0gMC42NSwgb3V0ZXJSYWRpdXMsIDI4LCAxLCBzdGFydEFuZ2xlLCBzd2VlcCk7XG4gIHJpbUdlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gIGNvbnN0IHJpbU1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZDBmOWZmLFxuICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgIG9wYWNpdHk6IDAuNTgsXG4gICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgfSk7XG4gIGNvbnN0IHJpbU1lc2ggPSBuZXcgVEhSRUUuTWVzaChyaW1HZW8sIHJpbU1hdCk7XG4gIHJpbU1lc2gucG9zaXRpb24ueSA9IDAuMTg7XG5cbiAgLy8gUmFkaWFsIHNpZGUgYm91bmRhcnkgbGluZXMgZm9yIGNsZWFyIFx1MDBCMTQ1XHUwMEIwIHZpc3VhbCByZWFkYWJpbGl0eVxuICBjb25zdCBsaW5lUHRzOiBUSFJFRS5WZWN0b3IzW10gPSBbXTtcbiAgZm9yIChjb25zdCBhbmcgb2YgW3N0YXJ0QW5nbGUsIHN0YXJ0QW5nbGUgKyBzd2VlcF0pIHtcbiAgICBjb25zdCBjeCA9IE1hdGguY29zKGFuZyk7XG4gICAgY29uc3QgY3ogPSAtTWF0aC5zaW4oYW5nKTtcbiAgICBsaW5lUHRzLnB1c2gobmV3IFRIUkVFLlZlY3RvcjMoY3ggKiBpbm5lclJhZGl1cywgMC4yLCBjeiAqIGlubmVyUmFkaXVzKSk7XG4gICAgbGluZVB0cy5wdXNoKG5ldyBUSFJFRS5WZWN0b3IzKGN4ICogb3V0ZXJSYWRpdXMsIDAuMiwgY3ogKiBvdXRlclJhZGl1cykpO1xuICB9XG4gIGNvbnN0IGxpbmVHZW8gPSBuZXcgVEhSRUUuQnVmZmVyR2VvbWV0cnkoKS5zZXRGcm9tUG9pbnRzKGxpbmVQdHMpO1xuICBjb25zdCBsaW5lTWF0ID0gbmV3IFRIUkVFLkxpbmVCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhjOGY4ZmYsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC42NSxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgfSk7XG4gIGNvbnN0IGJvcmRlckxpbmVzID0gbmV3IFRIUkVFLkxpbmVTZWdtZW50cyhsaW5lR2VvLCBsaW5lTWF0KTtcblxuICBncm91cC5hZGQoZmlsbE1lc2gsIHJpbU1lc2gsIGJvcmRlckxpbmVzKTtcbiAgcmV0dXJuIHsgZ3JvdXAsIGZpbGxNYXQsIHJpbU1hdCB9O1xufVxuXG4vKipcbiAqIFJlZCB3YXRlci1zdXJmYWNlIGZpcmluZyB0ZWxlZ3JhcGggZm9yIGVuZW15IGJyb2Fkc2lkZSBhdHRhY2tzLlxuICogT3JpZW50ZWQgYWxvbmcgK1ogaW4gbG9jYWwgc3BhY2UgZnJvbSAwIHRvIGBsZW5ndGhgLCB3aXRoIGEgZ2xvd2luZyBpbXBhY3QgcmluZyBhdCB0aGUgZW5kLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlRW5lbXlUZWxlZ3JhcGhNZXNoKFxuICBsZW5ndGg6IG51bWJlcixcbiAgaGFsZldpZHRoOiBudW1iZXIsXG4pOiB7IGdyb3VwOiBUSFJFRS5Hcm91cDsgZmlsbE1lc2g6IFRIUkVFLk1lc2g7IHJpbmdNZXNoOiBUSFJFRS5NZXNoIH0ge1xuICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gIC8vIE91dGVyIGNvcnJpZG9yIG91dGxpbmVcbiAgY29uc3Qgc2hhcGUgPSBuZXcgVEhSRUUuU2hhcGUoKTtcbiAgc2hhcGUubW92ZVRvKC1oYWxmV2lkdGggKiAwLjQ1LCAwKTtcbiAgc2hhcGUubGluZVRvKGhhbGZXaWR0aCAqIDAuNDUsIDApO1xuICBzaGFwZS5saW5lVG8oaGFsZldpZHRoLCBsZW5ndGgpO1xuICBzaGFwZS5saW5lVG8oLWhhbGZXaWR0aCwgbGVuZ3RoKTtcbiAgc2hhcGUuY2xvc2VQYXRoKCk7XG5cbiAgY29uc3QgbGFuZUdlbyA9IG5ldyBUSFJFRS5TaGFwZUdlb21ldHJ5KHNoYXBlKTtcbiAgbGFuZUdlby5yb3RhdGVYKE1hdGguUEkgLyAyKTsgLy8gK1kgaW4gc2hhcGUgYmVjb21lcyArWiBpbiB3b3JsZFxuICBjb25zdCBsYW5lTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZjJiMmIsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC4yMixcbiAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICB9KTtcbiAgY29uc3QgbGFuZU1lc2ggPSBuZXcgVEhSRUUuTWVzaChsYW5lR2VvLCBsYW5lTWF0KTtcbiAgbGFuZU1lc2gucG9zaXRpb24ueSA9IDAuMTY7XG5cbiAgLy8gQWR2YW5jaW5nIGNoYXJnZSBmaWxsXG4gIGNvbnN0IGZpbGxNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmNDU0NSxcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjQ1LFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCBmaWxsTWVzaCA9IG5ldyBUSFJFRS5NZXNoKGxhbmVHZW8sIGZpbGxNYXQpO1xuICBmaWxsTWVzaC5wb3NpdGlvbi55ID0gMC4xODtcbiAgZmlsbE1lc2guc2NhbGUuc2V0KDEsIDEsIDAuMDUpO1xuXG4gIC8vIEltcGFjdCB6b25lIHJpbmcgYXQgdGhlIGFpbWVkIHBvaW50XG4gIGNvbnN0IHJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KGhhbGZXaWR0aCAqIDAuNzIsIGhhbGZXaWR0aCAqIDAuOTUsIDI0KTtcbiAgcmluZ0dlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gIGNvbnN0IHJpbmdNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmM2IzYixcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjg4LFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCByaW5nTWVzaCA9IG5ldyBUSFJFRS5NZXNoKHJpbmdHZW8sIHJpbmdNYXQpO1xuICByaW5nTWVzaC5wb3NpdGlvbi5zZXQoMCwgMC4yLCBsZW5ndGgpO1xuXG4gIGdyb3VwLmFkZChsYW5lTWVzaCwgZmlsbE1lc2gsIHJpbmdNZXNoKTtcbiAgcmV0dXJuIHsgZ3JvdXAsIGZpbGxNZXNoLCByaW5nTWVzaCB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlTG9ja1JpbmdNZXNoKGNvbG9ySGV4OiBudW1iZXIpOiBUSFJFRS5NZXNoIHtcbiAgY29uc3QgZ2VvID0gbmV3IFRIUkVFLlJpbmdHZW9tZXRyeSgyLjMsIDIuOSwgMjQpO1xuICBnZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICBjb25zdCBtYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiBjb2xvckhleCxcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjg4LFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2goZ2VvLCBtYXQpO1xuICBtZXNoLnBvc2l0aW9uLnkgPSAwLjIyO1xuICBtZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgcmV0dXJuIG1lc2g7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgS3Jha2VuVGVudGFjbGVBcm0ge1xuICBzaWRlOiAtMSB8IDE7XG4gIGluZGV4OiBudW1iZXI7XG4gIGJhc2VZYXc6IG51bWJlcjtcbiAgYmFzZVBpdm90OiBUSFJFRS5Hcm91cDtcbiAgbWlkUGl2b3Q6IFRIUkVFLkdyb3VwO1xuICB0aXBQaXZvdDogVEhSRUUuR3JvdXA7XG4gIHBoYXNlOiBudW1iZXI7XG59XG5cbi8qKlxuICogQnVpbGRzIDYgYXJ0aWN1bGF0ZWQgcHVycGxlIHRlbnRhY2xlcyAoMyBsZWZ0LCAzIHJpZ2h0KSBzcHJlYWRpbmcgd2lkZSBmcm9tIHRoZSBLcmFrZW4ncyBib2R5XG4gKiBzbyB0aGUgYm9zcyBzaWxob3VldHRlIGhhcyB1bm1pc3Rha2FibGUgYW5pbWF0ZWQgdGVudGFjbGVzIGFib3ZlIHRoZSB3YXRlciBhbG9uZ3NpZGUgaXRzIHllbGxvdy1leWVkIGZhY2UuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVLcmFrZW5UZW50YWNsZXNSaWcoKToge1xuICBncm91cDogVEhSRUUuR3JvdXA7XG4gIGFybXM6IEtyYWtlblRlbnRhY2xlQXJtW107XG59IHtcbiAgY29uc3QgZ3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgY29uc3QgYXJtczogS3Jha2VuVGVudGFjbGVBcm1bXSA9IFtdO1xuXG4gIGNvbnN0IGJvZHlNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiBuZXcgVEhSRUUuQ29sb3IoMC40NiwgMC4xMiwgMC4zNCksXG4gICAgcm91Z2huZXNzOiAwLjU4LFxuICAgIG1ldGFsbmVzczogMC4wOCxcbiAgICBmbGF0U2hhZGluZzogdHJ1ZSxcbiAgfSk7XG4gIGNvbnN0IGRhcmtNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiBuZXcgVEhSRUUuQ29sb3IoMC4yOCwgMC4wNywgMC4yNCksXG4gICAgcm91Z2huZXNzOiAwLjY1LFxuICAgIG1ldGFsbmVzczogMC4wNSxcbiAgICBmbGF0U2hhZGluZzogdHJ1ZSxcbiAgfSk7XG4gIGNvbnN0IHN1Y2tlck1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6IG5ldyBUSFJFRS5Db2xvcigwLjg4LCAwLjQ1LCAwLjYyKSxcbiAgICByb3VnaG5lc3M6IDAuNTUsXG4gICAgbWV0YWxuZXNzOiAwLjAsXG4gICAgZmxhdFNoYWRpbmc6IHRydWUsXG4gIH0pO1xuXG4gIGNvbnN0IHNlZzFHZW8gPSBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjYyLCAwLjk1LCAzLjYsIDcpO1xuICBzZWcxR2VvLnRyYW5zbGF0ZSgwLCAxLjgsIDApO1xuICBjb25zdCBzZWcyR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC40MiwgMC42MiwgMy4zLCA3KTtcbiAgc2VnMkdlby50cmFuc2xhdGUoMCwgMS42NSwgMCk7XG4gIGNvbnN0IHNlZzNHZW8gPSBuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDAuNDIsIDMuMCwgNik7XG4gIHNlZzNHZW8udHJhbnNsYXRlKDAsIDEuNSwgMCk7XG4gIGNvbnN0IHN1Y2tlckdlbyA9IG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjIyLCA2LCA1KTtcblxuICAvLyAzIHRlbnRhY2xlcyBvbiBwb3J0ICgtWCkgYW5kIDMgb24gc3RhcmJvYXJkICgrWCksIGZhbm5pbmcgb3V0IGNsZWFybHkgdG8gbGVmdCAmIHJpZ2h0IG9mIHRoZSAtWiBmYWNlXG4gIGNvbnN0IGxheW91dDogQXJyYXk8eyBzaWRlOiAtMSB8IDE7IGluZGV4OiBudW1iZXI7IGFuZ2xlRnJvbVNpZGU6IG51bWJlcjsgb2Zmc2V0WjogbnVtYmVyOyBzY2FsZTogbnVtYmVyIH0+ID0gW1xuICAgIHsgc2lkZTogLTEsIGluZGV4OiAwLCBhbmdsZUZyb21TaWRlOiAtMC4zMiwgb2Zmc2V0WjogLTAuNiwgc2NhbGU6IDAuOTIgfSxcbiAgICB7IHNpZGU6IC0xLCBpbmRleDogMSwgYW5nbGVGcm9tU2lkZTogMC4wOCwgb2Zmc2V0WjogMC43LCBzY2FsZTogMS4wMiB9LFxuICAgIHsgc2lkZTogLTEsIGluZGV4OiAyLCBhbmdsZUZyb21TaWRlOiAwLjQ2LCBvZmZzZXRaOiAyLjAsIHNjYWxlOiAwLjg4IH0sXG4gICAgeyBzaWRlOiAxLCBpbmRleDogMCwgYW5nbGVGcm9tU2lkZTogLTAuMzIsIG9mZnNldFo6IC0wLjYsIHNjYWxlOiAwLjkyIH0sXG4gICAgeyBzaWRlOiAxLCBpbmRleDogMSwgYW5nbGVGcm9tU2lkZTogMC4wOCwgb2Zmc2V0WjogMC43LCBzY2FsZTogMS4wMiB9LFxuICAgIHsgc2lkZTogMSwgaW5kZXg6IDIsIGFuZ2xlRnJvbVNpZGU6IDAuNDYsIG9mZnNldFo6IDIuMCwgc2NhbGU6IDAuODggfSxcbiAgXTtcblxuICBmb3IgKGNvbnN0IGNmZyBvZiBsYXlvdXQpIHtcbiAgICBjb25zdCBiYXNlUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBiYXNlUGl2b3QucG9zaXRpb24uc2V0KGNmZy5zaWRlICogMy41LCAwLjM1LCBjZmcub2Zmc2V0Wik7XG4gICAgY29uc3QgYmFzZVlhdyA9IGNmZy5zaWRlID09PSAxID8gLWNmZy5hbmdsZUZyb21TaWRlIDogTWF0aC5QSSArIGNmZy5hbmdsZUZyb21TaWRlO1xuICAgIGJhc2VQaXZvdC5yb3RhdGlvbi55ID0gYmFzZVlhdztcbiAgICBiYXNlUGl2b3Quc2NhbGUuc2V0U2NhbGFyKGNmZy5zY2FsZSk7XG5cbiAgICAvLyBMZWFuIG91dHdhcmQgYWxvbmcgbG9jYWwgK1ggYnkgcm90YXRpbmcgYXJvdW5kIFpcbiAgICBjb25zdCBzZWcxID0gbmV3IFRIUkVFLk1lc2goc2VnMUdlbywgYm9keU1hdCk7XG4gICAgYmFzZVBpdm90LmFkZChzZWcxKTtcblxuICAgIC8vIFVuZGVyc2lkZSBzdWNrZXJzIG9uIHNlZ21lbnQgMVxuICAgIGZvciAobGV0IHMgPSAwOyBzIDwgMzsgcysrKSB7XG4gICAgICBjb25zdCBzayA9IG5ldyBUSFJFRS5NZXNoKHN1Y2tlckdlbywgc3Vja2VyTWF0KTtcbiAgICAgIHNrLnBvc2l0aW9uLnNldCgwLjU4IC0gcyAqIDAuMDgsIDAuOSArIHMgKiAwLjk1LCAwKTtcbiAgICAgIGJhc2VQaXZvdC5hZGQoc2spO1xuICAgIH1cblxuICAgIGNvbnN0IG1pZFBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgbWlkUGl2b3QucG9zaXRpb24uc2V0KDAsIDMuNDUsIDApO1xuICAgIGNvbnN0IHNlZzIgPSBuZXcgVEhSRUUuTWVzaChzZWcyR2VvLCBkYXJrTWF0KTtcbiAgICBtaWRQaXZvdC5hZGQoc2VnMik7XG5cbiAgICBmb3IgKGxldCBzID0gMDsgcyA8IDI7IHMrKykge1xuICAgICAgY29uc3Qgc2sgPSBuZXcgVEhSRUUuTWVzaChzdWNrZXJHZW8sIHN1Y2tlck1hdCk7XG4gICAgICBzay5wb3NpdGlvbi5zZXQoMC40MiAtIHMgKiAwLjA2LCAwLjggKyBzICogMS4xLCAwKTtcbiAgICAgIHNrLnNjYWxlLnNldFNjYWxhcigwLjgyKTtcbiAgICAgIG1pZFBpdm90LmFkZChzayk7XG4gICAgfVxuICAgIGJhc2VQaXZvdC5hZGQobWlkUGl2b3QpO1xuXG4gICAgY29uc3QgdGlwUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aXBQaXZvdC5wb3NpdGlvbi5zZXQoMCwgMy4xNSwgMCk7XG4gICAgY29uc3Qgc2VnMyA9IG5ldyBUSFJFRS5NZXNoKHNlZzNHZW8sIGJvZHlNYXQpO1xuICAgIHRpcFBpdm90LmFkZChzZWczKTtcbiAgICBtaWRQaXZvdC5hZGQodGlwUGl2b3QpO1xuXG4gICAgZ3JvdXAuYWRkKGJhc2VQaXZvdCk7XG4gICAgYXJtcy5wdXNoKHtcbiAgICAgIHNpZGU6IGNmZy5zaWRlLFxuICAgICAgaW5kZXg6IGNmZy5pbmRleCxcbiAgICAgIGJhc2VZYXcsXG4gICAgICBiYXNlUGl2b3QsXG4gICAgICBtaWRQaXZvdCxcbiAgICAgIHRpcFBpdm90LFxuICAgICAgcGhhc2U6IGNmZy5pbmRleCAqIDEuMzUgKyAoY2ZnLnNpZGUgPiAwID8gMC44IDogMCksXG4gICAgfSk7XG4gIH1cblxuICByZXR1cm4geyBncm91cCwgYXJtcyB9O1xufVxuXG4vKipcbiAqIEJ1aWxkcyB0d28gbGFyZ2UsIHByb3RydWRpbmcgZ2xvd2luZyB5ZWxsb3cgZXllcyB3aXRoIGZpZXJjZSBibGFjayBwdXBpbHMgYW5kIGFuZ2xlZCBicm93IHJpZGdlc1xuICogb24gdGhlIEtyYWtlbidzIHBsYXllci1mYWNpbmcgKC1aKSBoZWFkIHN1cmZhY2Ugc28gdGhleSBhcmUgYWx3YXlzIGNsZWFybHkgdmlzaWJsZSBhbmQgbmV2ZXIgYnVyaWVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlS3Jha2VuRXllc1JpZygpOiBUSFJFRS5Hcm91cCB7XG4gIGNvbnN0IGdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG5cbiAgY29uc3Qgc2NsZXJhTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmU0MzgsXG4gICAgZW1pc3NpdmU6IDB4ZmZiODAwLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjg1LFxuICAgIHJvdWdobmVzczogMC4yMixcbiAgICBtZXRhbG5lc3M6IDAuMDUsXG4gIH0pO1xuICBjb25zdCBwdXBpbE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4MDgwNDBhLFxuICAgIHJvdWdobmVzczogMC4xMixcbiAgICBtZXRhbG5lc3M6IDAuMSxcbiAgfSk7XG4gIGNvbnN0IGdsaW50TWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmZmZmYsXG4gIH0pO1xuICBjb25zdCBicm93TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICBjb2xvcjogbmV3IFRIUkVFLkNvbG9yKDAuMjQsIDAuMDUsIDAuMiksXG4gICAgcm91Z2huZXNzOiAwLjU4LFxuICAgIG1ldGFsbmVzczogMC4wNSxcbiAgICBmbGF0U2hhZGluZzogdHJ1ZSxcbiAgfSk7XG5cbiAgY29uc3Qgc2NsZXJhR2VvID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuNzYsIDE0LCAxMik7XG4gIGNvbnN0IHB1cGlsR2VvID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuNCwgMTIsIDEwKTtcbiAgY29uc3QgZ2xpbnRHZW8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC4xMSwgOCwgNik7XG4gIGNvbnN0IGJyb3dHZW8gPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMS41LCAwLjI4LCAwLjU4KTtcblxuICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSBhcyBjb25zdCkge1xuICAgIGNvbnN0IGV5ZUdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgLy8gUG9zaXRpb25lZCBwcm91ZCBvZiB0aGUgcHVycGxlIGhlYWQgc3VyZmFjZSBhbmQgYWJvdmUgZnJvbnQgdGVudGFjbGUgbnVicyBzbyBib3RoIGV5ZXMgYXJlIDEwMCUgdW5vYnN0cnVjdGVkXG4gICAgZXllR3JvdXAucG9zaXRpb24uc2V0KHNpZGUgKiAxLjE4LCA0LjY1LCAtMi43Mik7XG4gICAgZXllR3JvdXAucm90YXRpb24ueSA9IC1zaWRlICogMC4yMjtcblxuICAgIGNvbnN0IHNjbGVyYSA9IG5ldyBUSFJFRS5NZXNoKHNjbGVyYUdlbywgc2NsZXJhTWF0KTtcbiAgICBzY2xlcmEuc2NhbGUuc2V0KDAuOTIsIDEuMDgsIDAuNzIpO1xuICAgIGV5ZUdyb3VwLmFkZChzY2xlcmEpO1xuXG4gICAgY29uc3QgcHVwaWwgPSBuZXcgVEhSRUUuTWVzaChwdXBpbEdlbywgcHVwaWxNYXQpO1xuICAgIHB1cGlsLnNjYWxlLnNldCgwLjYyLCAxLjI1LCAwLjQ0KTtcbiAgICBwdXBpbC5wb3NpdGlvbi5zZXQoMCwgMCwgLTAuNSk7XG4gICAgZXllR3JvdXAuYWRkKHB1cGlsKTtcblxuICAgIGNvbnN0IGdsaW50ID0gbmV3IFRIUkVFLk1lc2goZ2xpbnRHZW8sIGdsaW50TWF0KTtcbiAgICBnbGludC5wb3NpdGlvbi5zZXQoLXNpZGUgKiAwLjEyLCAwLjIyLCAtMC42Nik7XG4gICAgZXllR3JvdXAuYWRkKGdsaW50KTtcblxuICAgIGNvbnN0IGJyb3cgPSBuZXcgVEhSRUUuTWVzaChicm93R2VvLCBicm93TWF0KTtcbiAgICBicm93LnBvc2l0aW9uLnNldCgwLCAwLjcyLCAtMC4yMik7XG4gICAgYnJvdy5yb3RhdGlvbi56ID0gc2lkZSAqIDAuMjY7XG4gICAgZXllR3JvdXAuYWRkKGJyb3cpO1xuXG4gICAgZ3JvdXAuYWRkKGV5ZUdyb3VwKTtcbiAgfVxuXG4gIHJldHVybiBncm91cDtcbn1cblxuXG4vKipcbiAqIFJlZCB3YXRlci1zdXJmYWNlIGNpcmN1bGFyIHdhcm5pbmcgdGVsZWdyYXBoIGZvciB0aGUgS3Jha2VuJ3MgdGVudGFjbGUgc2xhbSBhdHRhY2suXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVLcmFrZW5XYXJuaW5nQ2lyY2xlTWVzaChyYWRpdXM6IG51bWJlcik6IHtcbiAgZ3JvdXA6IFRIUkVFLkdyb3VwO1xuICBmaWxsTWVzaDogVEhSRUUuTWVzaDtcbiAgcmluZ01lc2g6IFRIUkVFLk1lc2g7XG59IHtcbiAgY29uc3QgZ3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcblxuICBjb25zdCBvdXRlclJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KHJhZGl1cyAtIDAuNTUsIHJhZGl1cywgMzYpO1xuICBvdXRlclJpbmdHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICBjb25zdCBvdXRlclJpbmdNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmMjg0MixcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjkyLFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCByaW5nTWVzaCA9IG5ldyBUSFJFRS5NZXNoKG91dGVyUmluZ0dlbywgb3V0ZXJSaW5nTWF0KTtcbiAgcmluZ01lc2gucG9zaXRpb24ueSA9IDAuMjI7XG5cbiAgY29uc3QgYmFzZURpc2NHZW8gPSBuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkocmFkaXVzLCAzNik7XG4gIGJhc2VEaXNjR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgY29uc3QgYmFzZURpc2NNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmMWUzOCxcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjE4LFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gIH0pO1xuICBjb25zdCBiYXNlRGlzYyA9IG5ldyBUSFJFRS5NZXNoKGJhc2VEaXNjR2VvLCBiYXNlRGlzY01hdCk7XG4gIGJhc2VEaXNjLnBvc2l0aW9uLnkgPSAwLjE3O1xuXG4gIGNvbnN0IGZpbGxHZW8gPSBuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkocmFkaXVzLCAzNik7XG4gIGZpbGxHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICBjb25zdCBmaWxsTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZjNjNTIsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC40OCxcbiAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICB9KTtcbiAgY29uc3QgZmlsbE1lc2ggPSBuZXcgVEhSRUUuTWVzaChmaWxsR2VvLCBmaWxsTWF0KTtcbiAgZmlsbE1lc2gucG9zaXRpb24ueSA9IDAuMjtcbiAgZmlsbE1lc2guc2NhbGUuc2V0KDAuMDgsIDEsIDAuMDgpO1xuXG4gIGdyb3VwLmFkZChiYXNlRGlzYywgZmlsbE1lc2gsIHJpbmdNZXNoKTtcbiAgcmV0dXJuIHsgZ3JvdXAsIGZpbGxNZXNoLCByaW5nTWVzaCB9O1xufVxuXG4vKipcbiAqIExvdy1wb2x5IHN1bmxpdCBjbG91ZCBjbHVzdGVyIGZvciAzNjAtZGVncmVlIHNreSBtb3Rpb24gJiBoZWFkaW5nIHJlZmVyZW5jZS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUNsb3VkQ2x1c3RlcigpOiBUSFJFRS5Hcm91cCB7XG4gIGNvbnN0IGdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZjdmY2ZmLFxuICAgIHJvdWdobmVzczogMC45NSxcbiAgICBtZXRhbG5lc3M6IDAuMCxcbiAgICBlbWlzc2l2ZTogMHhkOGYxZmYsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMjUsXG4gICAgZmxhdFNoYWRpbmc6IHRydWUsXG4gIH0pO1xuICBjb25zdCBwdWZmR2VvID0gbmV3IFRIUkVFLkRvZGVjYWhlZHJvbkdlb21ldHJ5KDEsIDApO1xuICBjb25zdCBvZmZzZXRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0+ID0gW1xuICAgIFswLCAwLCAwLCA1LjUsIDIuNSwgNC4wXSxcbiAgICBbLTQuMiwgLTAuNCwgMC44LCAzLjgsIDIuMCwgMy4yXSxcbiAgICBbNC40LCAtMC4zLCAtMC42LCA0LjEsIDIuMSwgMy4zXSxcbiAgICBbMS4yLCAxLjEsIDAuMywgMy40LCAyLjIsIDIuOV0sXG4gIF07XG4gIGZvciAoY29uc3QgW3gsIHksIHosIHN4LCBzeSwgc3pdIG9mIG9mZnNldHMpIHtcbiAgICBjb25zdCBtID0gbmV3IFRIUkVFLk1lc2gocHVmZkdlbywgbWF0KTtcbiAgICBtLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICBtLnNjYWxlLnNldChzeCwgc3ksIHN6KTtcbiAgICBncm91cC5hZGQobSk7XG4gIH1cbiAgcmV0dXJuIGdyb3VwO1xufVxuXG5leHBvcnQgY2xhc3MgV29ybGRSZW5kZXJlciB7XG4gIHJlYWRvbmx5IHJlbmRlcmVyOiBUSFJFRS5XZWJHTFJlbmRlcmVyO1xuICByZWFkb25seSBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIHJlYWRvbmx5IGNhbWVyYTogVEhSRUUuUGVyc3BlY3RpdmVDYW1lcmE7XG4gIHJlYWRvbmx5IHN1bkxpZ2h0OiBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0O1xuICByZWFkb25seSBza3lEb21lOiBUSFJFRS5NZXNoO1xuICByZWFkb25seSBza3lVbmlmb3JtczogU2t5VW5pZm9ybXM7XG4gIHJlYWRvbmx5IG9jZWFuTWVzaDogVEhSRUUuTWVzaDtcbiAgcmVhZG9ubHkgb2NlYW5Vbmlmb3JtczogT2NlYW5Vbmlmb3JtcztcbiAgcmVhZG9ubHkgbW9kZWxzOiBQYXJ0aWFsPExvYWRlZE1vZGVscz4gPSB7fTtcblxuICBwcml2YXRlIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgcmVzaXplSGFuZGxlcjogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgdGhpcy5yZW5kZXJlciA9IG5ldyBUSFJFRS5XZWJHTFJlbmRlcmVyKHtcbiAgICAgIGNhbnZhcyxcbiAgICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICAgIHBvd2VyUHJlZmVyZW5jZTogJ2hpZ2gtcGVyZm9ybWFuY2UnLFxuICAgIH0pO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0UGl4ZWxSYXRpbyhNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKSk7XG4gICAgdGhpcy5yZW5kZXJlci5vdXRwdXRDb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gICAgdGhpcy5yZW5kZXJlci50b25lTWFwcGluZyA9IFRIUkVFLkFDRVNGaWxtaWNUb25lTWFwcGluZztcbiAgICB0aGlzLnJlbmRlcmVyLnRvbmVNYXBwaW5nRXhwb3N1cmUgPSAxLjA2O1xuICAgIHRoaXMucmVuZGVyZXIuc2hhZG93TWFwLmVuYWJsZWQgPSB0cnVlO1xuICAgIHRoaXMucmVuZGVyZXIuc2hhZG93TWFwLnR5cGUgPSBUSFJFRS5QQ0ZTaGFkb3dNYXA7XG5cbiAgICB0aGlzLnNjZW5lID0gbmV3IFRIUkVFLlNjZW5lKCk7XG4gICAgdGhpcy5zY2VuZS5iYWNrZ3JvdW5kID0gbmV3IFRIUkVFLkNvbG9yKCcjOGVlMGZmJyk7XG4gICAgdGhpcy5zY2VuZS5mb2cgPSBuZXcgVEhSRUUuRm9nKCcjYzJmMGZmJywgMTEwLCAyNjApO1xuXG4gICAgdGhpcy5jYW1lcmEgPSBuZXcgVEhSRUUuUGVyc3BlY3RpdmVDYW1lcmEoNTYsIDkgLyAxNiwgMC41LCA1MjApO1xuICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLnNldCgwLCAxNi41LCAyNy4wKTtcbiAgICB0aGlzLmNhbWVyYS5sb29rQXQoMCwgMS41LCAtNi4wKTtcblxuICAgIC8vIDMtcG9pbnQgc3VubGl0IHN1bW1lciByaWdcbiAgICBjb25zdCBoZW1pID0gbmV3IFRIUkVFLkhlbWlzcGhlcmVMaWdodCgnI2RhZjZmZicsICcjMGI1YTc1JywgMS40OCk7XG4gICAgdGhpcy5zY2VuZS5hZGQoaGVtaSk7XG5cbiAgICB0aGlzLnN1bkxpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoJyNmZmY4ZTMnLCAyLjQ1KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnBvc2l0aW9uLnNldCgyNCwgMzgsIC0yMCk7XG4gICAgdGhpcy5zdW5MaWdodC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5tYXBTaXplLnNldCgxMDI0LCAxMDI0KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEubmVhciA9IDY7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLmZhciA9IDEzMDtcbiAgICBjb25zdCBkID0gMzg7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLmxlZnQgPSAtZDtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEucmlnaHQgPSBkO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS50b3AgPSBkO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5ib3R0b20gPSAtZDtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5iaWFzID0gLTAuMDAwODtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnN1bkxpZ2h0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnN1bkxpZ2h0LnRhcmdldCk7XG5cbiAgICBjb25zdCByaW1MaWdodCA9IG5ldyBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0KCcjN2NlMGZmJywgMC42NSk7XG4gICAgcmltTGlnaHQucG9zaXRpb24uc2V0KC0yMiwgMTYsIDI2KTtcbiAgICB0aGlzLnNjZW5lLmFkZChyaW1MaWdodCk7XG5cbiAgICAvLyAzNjAtZGVncmVlIHN1bW1lciBza3kgZG9tZSAmIGluZmluaXRlIHNwYXJrbGluZyBvY2VhblxuICAgIGNvbnN0IHNreSA9IGNyZWF0ZVN1bW1lclNreURvbWUoKTtcbiAgICB0aGlzLnNreURvbWUgPSBza3kubWVzaDtcbiAgICB0aGlzLnNreVVuaWZvcm1zID0gc2t5LnVuaWZvcm1zO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuc2t5RG9tZSk7XG5cbiAgICBjb25zdCBvY2VhbiA9IGNyZWF0ZU9jZWFuU3VyZmFjZSgpO1xuICAgIHRoaXMub2NlYW5NZXNoID0gb2NlYW4ubWVzaDtcbiAgICB0aGlzLm9jZWFuVW5pZm9ybXMgPSBvY2Vhbi51bmlmb3JtcztcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLm9jZWFuTWVzaCk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCd3ZWJnbGNvbnRleHRsb3N0JywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmVzaXplSGFuZGxlciA9ICgpID0+IHRoaXMucmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMucmVzaXplSGFuZGxlcik7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIC8qKiBLZWVwcyB0aGUgaW5maW5pdGUgb2NlYW4gZ3JpZCBhbmQgc2t5IGRvbWUgY2VudGVyZWQgYXJvdW5kIHRoZSBwbGF5ZXIgd2l0aG91dCB2ZXJ0ZXggaml0dGVyLiAqL1xuICBzeW5jRW52aXJvbm1lbnRUb1BsYXllcihweDogbnVtYmVyLCBwejogbnVtYmVyLCBzaW1UaW1lOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNreVVuaWZvcm1zLnVUaW1lLnZhbHVlID0gc2ltVGltZTtcbiAgICB0aGlzLnNreURvbWUucG9zaXRpb24uc2V0KHB4LCAwLCBweik7XG5cbiAgICB0aGlzLm9jZWFuVW5pZm9ybXMudVRpbWUudmFsdWUgPSBzaW1UaW1lO1xuICAgIHRoaXMub2NlYW5Vbmlmb3Jtcy51UGxheWVyUG9zLnZhbHVlLnNldChweCwgMCwgcHopO1xuXG4gICAgY29uc3Qgc25hcFggPSBNYXRoLmZsb29yKHB4IC8gT0NFQU5fR1JJRF9TVEVQKSAqIE9DRUFOX0dSSURfU1RFUDtcbiAgICBjb25zdCBzbmFwWiA9IE1hdGguZmxvb3IocHogLyBPQ0VBTl9HUklEX1NURVApICogT0NFQU5fR1JJRF9TVEVQO1xuICAgIHRoaXMub2NlYW5NZXNoLnBvc2l0aW9uLnNldChzbmFwWCwgLTAuMzUsIHNuYXBaKTtcblxuICAgIHRoaXMuc3VuTGlnaHQucG9zaXRpb24uc2V0KHB4ICsgMjQsIDM4LCBweiAtIDIwKTtcbiAgICB0aGlzLnN1bkxpZ2h0LnRhcmdldC5wb3NpdGlvbi5zZXQocHgsIDAsIHB6KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnRhcmdldC51cGRhdGVNYXRyaXhXb3JsZCgpO1xuICB9XG5cbiAgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IHBhcmVudCA9IHRoaXMuY2FudmFzLnBhcmVudEVsZW1lbnQ7XG4gICAgaWYgKCFwYXJlbnQpIHJldHVybjtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMSwgcGFyZW50LmNsaWVudFdpZHRoKTtcbiAgICBjb25zdCBoID0gTWF0aC5tYXgoMSwgcGFyZW50LmNsaWVudEhlaWdodCk7XG4gICAgdGhpcy5jYW1lcmEuYXNwZWN0ID0gdyAvIGg7XG4gICAgdGhpcy5jYW1lcmEudXBkYXRlUHJvamVjdGlvbk1hdHJpeCgpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0U2l6ZSh3LCBoLCBmYWxzZSk7XG4gIH1cblxuICBhc3luYyBsb2FkTW9kZWxzKCk6IFByb21pc2U8TG9hZGVkTW9kZWxzPiB7XG4gICAgY29uc3QgbG9hZGVyID0gbmV3IEdMVEZMb2FkZXIoKTtcbiAgICBjb25zdCBlbnRyaWVzOiBBcnJheTxbTW9kZWxLZXksIHN0cmluZ10+ID0gW1xuICAgICAgWydwbGF5ZXJfc2hpcCcsICdhc3NldHMvbW9kZWxzL3BsYXllcl9zaGlwLmdsYiddLFxuICAgICAgWydlbmVteV9zaGlwJywgJ2Fzc2V0cy9tb2RlbHMvZW5lbXlfc2hpcC5nbGInXSxcbiAgICAgIFsnYm9zc19mbGFnc2hpcCcsICdhc3NldHMvbW9kZWxzL2Jvc3NfZmxhZ3NoaXAuZ2xiJ10sXG4gICAgICBbJ2Jvc3Nfa3Jha2VuJywgJ2Fzc2V0cy9tb2RlbHMvYm9zc19rcmFrZW4uZ2xiJ10sXG4gICAgICBbJ3RyZWFzdXJlX2NoZXN0JywgJ2Fzc2V0cy9tb2RlbHMvdHJlYXN1cmVfY2hlc3QuZ2xiJ10sXG4gICAgXTtcblxuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgZW50cmllcy5tYXAoYXN5bmMgKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgY29uc3QgZ2x0ZiA9IGF3YWl0IGxvYWRlci5sb2FkQXN5bmModXJsKTtcbiAgICAgICAgY29uc3Qgcm9vdCA9IGdsdGYuc2NlbmU7XG4gICAgICAgIHJvb3QudHJhdmVyc2UoKG9iaikgPT4ge1xuICAgICAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5NZXNoKSB7XG4gICAgICAgICAgICBvYmouY2FzdFNoYWRvdyA9IGtleSAhPT0gJ3RyZWFzdXJlX2NoZXN0JyAmJiBrZXkgIT09ICdib3NzX2tyYWtlbic7XG4gICAgICAgICAgICBvYmoucmVjZWl2ZVNoYWRvdyA9IGZhbHNlO1xuICAgICAgICAgIH1cbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMubW9kZWxzW2tleV0gPSByb290O1xuICAgICAgfSksXG4gICAgKTtcblxuICAgIHJldHVybiB0aGlzLm1vZGVscyBhcyBMb2FkZWRNb2RlbHM7XG4gIH1cblxuICBjbG9uZU1vZGVsKGtleTogTW9kZWxLZXkpOiBUSFJFRS5PYmplY3QzRCB7XG4gICAgY29uc3Qgc3JjID0gdGhpcy5tb2RlbHNba2V5XTtcbiAgICBpZiAoIXNyYykge1xuICAgICAgdGhyb3cgbmV3IEVycm9yKGBNb2RlbCBub3QgbG9hZGVkOiAke2tleX1gKTtcbiAgICB9XG4gICAgcmV0dXJuIHNyYy5jbG9uZSh0cnVlKTtcbiAgfVxuXG4gIGFzeW5jIHdhcm11cChkZWZlcnJlZE9iamVjdHM6IFRIUkVFLk9iamVjdDNEW10pOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBzdGFnaW5nID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgZm9yIChjb25zdCBvYmogb2YgZGVmZXJyZWRPYmplY3RzKSB7XG4gICAgICBpZiAoIW9iai5wYXJlbnQpIHN0YWdpbmcuYWRkKG9iaik7XG4gICAgfVxuICAgIGlmIChzdGFnaW5nLmNoaWxkcmVuLmxlbmd0aCA+IDApIHRoaXMuc2NlbmUuYWRkKHN0YWdpbmcpO1xuXG4gICAgY29uc3Qgc2F2ZWQ6IEFycmF5PHsgb2JqOiBUSFJFRS5PYmplY3QzRDsgdmlzaWJsZTogYm9vbGVhbjsgZnJ1c3R1bUN1bGxlZDogYm9vbGVhbiB9PiA9IFtdO1xuICAgIHRoaXMuc2NlbmUudHJhdmVyc2UoKG9iaikgPT4ge1xuICAgICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLkxpZ2h0IHx8IG9iaiBpbnN0YW5jZW9mIFRIUkVFLkNhbWVyYSkgcmV0dXJuO1xuICAgICAgaWYgKCFvYmoudmlzaWJsZSB8fCBvYmouZnJ1c3R1bUN1bGxlZCkge1xuICAgICAgICBzYXZlZC5wdXNoKHsgb2JqLCB2aXNpYmxlOiBvYmoudmlzaWJsZSwgZnJ1c3R1bUN1bGxlZDogb2JqLmZydXN0dW1DdWxsZWQgfSk7XG4gICAgICAgIG9iai52aXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgb2JqLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRyeSB7XG4gICAgICBhd2FpdCB0aGlzLnJlbmRlcmVyLmNvbXBpbGVBc3luYyh0aGlzLnNjZW5lLCB0aGlzLmNhbWVyYSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLnNjZW5lLCB0aGlzLmNhbWVyYSk7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIGZvciAoY29uc3QgcyBvZiBzYXZlZCkge1xuICAgICAgICBzLm9iai52aXNpYmxlID0gcy52aXNpYmxlO1xuICAgICAgICBzLm9iai5mcnVzdHVtQ3VsbGVkID0gcy5mcnVzdHVtQ3VsbGVkO1xuICAgICAgfVxuICAgICAgaWYgKHN0YWdpbmcucGFyZW50KSB7XG4gICAgICAgIGZvciAoY29uc3QgYyBvZiBbLi4uc3RhZ2luZy5jaGlsZHJlbl0pIHN0YWdpbmcucmVtb3ZlKGMpO1xuICAgICAgICB0aGlzLnNjZW5lLnJlbW92ZShzdGFnaW5nKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZW5kZXIoKTogdm9pZCB7XG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIodGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpO1xuICB9XG5cbiAgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncmVzaXplJywgdGhpcy5yZXNpemVIYW5kbGVyKTtcbiAgICB0aGlzLnJlbmRlcmVyLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcblxuZXhwb3J0IGludGVyZmFjZSBPY2VhblVuaWZvcm1zIHtcbiAgW3VuaWZvcm06IHN0cmluZ106IFRIUkVFLklVbmlmb3JtO1xuICB1VGltZTogeyB2YWx1ZTogbnVtYmVyIH07XG4gIHVQbGF5ZXJQb3M6IHsgdmFsdWU6IFRIUkVFLlZlY3RvcjMgfTtcbiAgdURlZXBDb2xvcjogeyB2YWx1ZTogVEhSRUUuQ29sb3IgfTtcbiAgdVNoYWxsb3dDb2xvcjogeyB2YWx1ZTogVEhSRUUuQ29sb3IgfTtcbiAgdUZvYW1Db2xvcjogeyB2YWx1ZTogVEhSRUUuQ29sb3IgfTtcbiAgdVN1bkRpcjogeyB2YWx1ZTogVEhSRUUuVmVjdG9yMyB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNreVVuaWZvcm1zIHtcbiAgW3VuaWZvcm06IHN0cmluZ106IFRIUkVFLklVbmlmb3JtO1xuICB1VGltZTogeyB2YWx1ZTogbnVtYmVyIH07XG4gIHVaZW5pdGg6IHsgdmFsdWU6IFRIUkVFLkNvbG9yIH07XG4gIHVNaWQ6IHsgdmFsdWU6IFRIUkVFLkNvbG9yIH07XG4gIHVIb3Jpem9uOiB7IHZhbHVlOiBUSFJFRS5Db2xvciB9O1xuICB1U3VuRGlyOiB7IHZhbHVlOiBUSFJFRS5WZWN0b3IzIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVTdW1tZXJTa3lEb21lKCk6IHsgbWVzaDogVEhSRUUuTWVzaDsgdW5pZm9ybXM6IFNreVVuaWZvcm1zIH0ge1xuICBjb25zdCBnZW8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoNDIwLCAzMiwgMjApO1xuICBjb25zdCB1bmlmb3JtczogU2t5VW5pZm9ybXMgPSB7XG4gICAgdVRpbWU6IHsgdmFsdWU6IDAgfSxcbiAgICB1WmVuaXRoOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMxNDc4Y2MnKSB9LFxuICAgIHVNaWQ6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzU3YzJmNCcpIH0sXG4gICAgdUhvcml6b246IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignI2QyZjRmZicpIH0sXG4gICAgdVN1bkRpcjogeyB2YWx1ZTogbmV3IFRIUkVFLlZlY3RvcjMoMC4zOCwgMC40NCwgLTAuODEpLm5vcm1hbGl6ZSgpIH0sXG4gIH07XG4gIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5TaGFkZXJNYXRlcmlhbCh7XG4gICAgc2lkZTogVEhSRUUuQmFja1NpZGUsXG4gICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgdW5pZm9ybXMsXG4gICAgdmVydGV4U2hhZGVyOiBgXG4gICAgICB2YXJ5aW5nIHZlYzMgdkRpcjtcbiAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgdkRpciA9IG5vcm1hbGl6ZShwb3NpdGlvbik7XG4gICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIG1vZGVsVmlld01hdHJpeCAqIHZlYzQocG9zaXRpb24sIDEuMCk7XG4gICAgICB9XG4gICAgYCxcbiAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgIHVuaWZvcm0gdmVjMyB1WmVuaXRoO1xuICAgICAgdW5pZm9ybSB2ZWMzIHVNaWQ7XG4gICAgICB1bmlmb3JtIHZlYzMgdUhvcml6b247XG4gICAgICB1bmlmb3JtIHZlYzMgdVN1bkRpcjtcbiAgICAgIHZhcnlpbmcgdmVjMyB2RGlyO1xuXG4gICAgICBmbG9hdCBoYXNoKHZlYzIgcCkge1xuICAgICAgICByZXR1cm4gZnJhY3Qoc2luKGRvdChwLCB2ZWMyKDEyNy4xLCAzMTEuNykpKSAqIDQzNzU4LjU0NTMpO1xuICAgICAgfVxuXG4gICAgICBmbG9hdCBub2lzZSh2ZWMyIHApIHtcbiAgICAgICAgdmVjMiBpID0gZmxvb3IocCk7XG4gICAgICAgIHZlYzIgZiA9IGZyYWN0KHApO1xuICAgICAgICBmID0gZiAqIGYgKiAoMy4wIC0gMi4wICogZik7XG4gICAgICAgIGZsb2F0IGEgPSBoYXNoKGkpO1xuICAgICAgICBmbG9hdCBiID0gaGFzaChpICsgdmVjMigxLjAsIDAuMCkpO1xuICAgICAgICBmbG9hdCBjID0gaGFzaChpICsgdmVjMigwLjAsIDEuMCkpO1xuICAgICAgICBmbG9hdCBkID0gaGFzaChpICsgdmVjMigxLjAsIDEuMCkpO1xuICAgICAgICByZXR1cm4gbWl4KG1peChhLCBiLCBmLngpLCBtaXgoYywgZCwgZi54KSwgZi55KTtcbiAgICAgIH1cblxuICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICB2ZWMzIGQgPSBub3JtYWxpemUodkRpcik7XG4gICAgICAgIGZsb2F0IGggPSBjbGFtcChkLnksIDAuMCwgMS4wKTtcbiAgICAgICAgdmVjMyBjb2wgPSBtaXgodUhvcml6b24sIHVNaWQsIHNtb290aHN0ZXAoMC4wLCAwLjI2LCBoKSk7XG4gICAgICAgIGNvbCA9IG1peChjb2wsIHVaZW5pdGgsIHNtb290aHN0ZXAoMC4yMCwgMC44NSwgaCkpO1xuXG4gICAgICAgIC8vIFNvZnQgZGlzdGFudCBob3Jpem9uIGNsb3VkIGJhbmRzIGZvciAzNjAtZGVncmVlIG9yaWVudGF0aW9uIGN1ZXNcbiAgICAgICAgaWYgKGQueSA+IDAuMDMpIHtcbiAgICAgICAgICB2ZWMyIHNreVV2ID0gZC54eiAvIChkLnkgKyAwLjE4KSAqIDEuNDUgKyB2ZWMyKHVUaW1lICogMC4wMTIsIHVUaW1lICogMC4wMDYpO1xuICAgICAgICAgIGZsb2F0IG4gPSBub2lzZShza3lVdikgKiAwLjYyICsgbm9pc2Uoc2t5VXYgKiAyLjMgKyA0LjEpICogMC4zODtcbiAgICAgICAgICBmbG9hdCBjbG91ZEJhbmQgPSBzbW9vdGhzdGVwKDAuNTYsIDAuNzgsIG4pICogc21vb3Roc3RlcCgwLjAzLCAwLjE4LCBkLnkpICogKDEuMCAtIHNtb290aHN0ZXAoMC40NSwgMC44MiwgZC55KSk7XG4gICAgICAgICAgY29sID0gbWl4KGNvbCwgdmVjMygwLjk4LCAwLjk5NSwgMS4wKSwgY2xvdWRCYW5kICogMC40Mik7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBCcmlnaHQgc3VtbWVyIHN1biBnbG93XG4gICAgICAgIGZsb2F0IHN1bkRvdCA9IG1heChkb3QoZCwgdVN1bkRpciksIDAuMCk7XG4gICAgICAgIGNvbCArPSB2ZWMzKDEuMCwgMC45NiwgMC44MikgKiBwb3coc3VuRG90LCAyMi4wKSAqIDAuNTI7XG4gICAgICAgIGNvbCArPSB2ZWMzKDEuMCwgMC45OSwgMC45MikgKiBzbW9vdGhzdGVwKDAuOTk0LCAwLjk5OSwgc3VuRG90KSAqIDAuODU7XG5cbiAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIDEuMCk7XG4gICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICB9XG4gICAgYCxcbiAgfSk7XG4gIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChnZW8sIG1hdCk7XG4gIG1lc2gucmVuZGVyT3JkZXIgPSAtMTA7XG4gIHJldHVybiB7IG1lc2gsIHVuaWZvcm1zIH07XG59XG5cbmV4cG9ydCBjb25zdCBPQ0VBTl9TSVpFID0gNDQwO1xuZXhwb3J0IGNvbnN0IE9DRUFOX1NFR01FTlRTID0gMTQwO1xuZXhwb3J0IGNvbnN0IE9DRUFOX0dSSURfU1RFUCA9IE9DRUFOX1NJWkUgLyBPQ0VBTl9TRUdNRU5UUztcblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZU9jZWFuU3VyZmFjZSgpOiB7IG1lc2g6IFRIUkVFLk1lc2g7IHVuaWZvcm1zOiBPY2VhblVuaWZvcm1zIH0ge1xuICBjb25zdCBnZW8gPSBuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeShPQ0VBTl9TSVpFLCBPQ0VBTl9TSVpFLCBPQ0VBTl9TRUdNRU5UUywgT0NFQU5fU0VHTUVOVFMpO1xuICBnZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuXG4gIGNvbnN0IHVuaWZvcm1zOiBPY2VhblVuaWZvcm1zID0ge1xuICAgIHVUaW1lOiB7IHZhbHVlOiAwIH0sXG4gICAgdVBsYXllclBvczogeyB2YWx1ZTogbmV3IFRIUkVFLlZlY3RvcjMoMCwgMCwgMCkgfSxcbiAgICB1RGVlcENvbG9yOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMwNDRiNzAnKSB9LFxuICAgIHVTaGFsbG93Q29sb3I6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzBmOWNiNScpIH0sXG4gICAgdUZvYW1Db2xvcjogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjZWNmZGZmJykgfSxcbiAgICB1U3VuRGlyOiB7IHZhbHVlOiBuZXcgVEhSRUUuVmVjdG9yMygwLjM4LCAwLjUyLCAtMC43Nikubm9ybWFsaXplKCkgfSxcbiAgfTtcblxuICBjb25zdCBtYXQgPSBuZXcgVEhSRUUuU2hhZGVyTWF0ZXJpYWwoe1xuICAgIHVuaWZvcm1zLFxuICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGRQb3M7XG4gICAgICB2YXJ5aW5nIGZsb2F0IHZXYXZlSDtcblxuICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICB2ZWM0IHdwID0gbW9kZWxNYXRyaXggKiB2ZWM0KHBvc2l0aW9uLCAxLjApO1xuICAgICAgICBmbG9hdCB3eCA9IHdwLng7XG4gICAgICAgIGZsb2F0IHd6ID0gd3AuejtcblxuICAgICAgICBmbG9hdCB3MSA9IHNpbih3eCAqIDAuMTYgKyB3eiAqIDAuMTQgKyB1VGltZSAqIDEuOSkgKiAwLjM2O1xuICAgICAgICBmbG9hdCB3MiA9IGNvcyh3eCAqIDAuMjkgLSB3eiAqIDAuMjUgKyB1VGltZSAqIDEuNDUpICogMC4yNDtcbiAgICAgICAgZmxvYXQgdzMgPSBzaW4oKHd4ICogMC41NSAtIHd6ICogMC40MikgKiAwLjIxIC0gdVRpbWUgKiAxLjI1KSAqIDAuMTY7XG4gICAgICAgIGZsb2F0IGggPSB3MSArIHcyICsgdzM7XG5cbiAgICAgICAgd3AueSArPSBoO1xuICAgICAgICB2V2F2ZUggPSBoO1xuICAgICAgICB2V29ybGRQb3MgPSB3cC54eXo7XG4gICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIHZpZXdNYXRyaXggKiB3cDtcbiAgICAgIH1cbiAgICBgLFxuICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICB1bmlmb3JtIGZsb2F0IHVUaW1lO1xuICAgICAgdW5pZm9ybSB2ZWMzIHVQbGF5ZXJQb3M7XG4gICAgICB1bmlmb3JtIHZlYzMgdURlZXBDb2xvcjtcbiAgICAgIHVuaWZvcm0gdmVjMyB1U2hhbGxvd0NvbG9yO1xuICAgICAgdW5pZm9ybSB2ZWMzIHVGb2FtQ29sb3I7XG4gICAgICB1bmlmb3JtIHZlYzMgdVN1bkRpcjtcbiAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGRQb3M7XG4gICAgICB2YXJ5aW5nIGZsb2F0IHZXYXZlSDtcblxuICAgICAgZmxvYXQgd2F2ZVJpcHBsZSh2ZWMyIHApIHtcbiAgICAgICAgZmxvYXQgYSA9IHNpbihwLnggKiAwLjU1ICsgcC55ICogMC4zNSArIHVUaW1lICogMS42KTtcbiAgICAgICAgZmxvYXQgYiA9IGNvcyhwLnggKiAwLjM4IC0gcC55ICogMC42MiAtIHVUaW1lICogMS4yNSk7XG4gICAgICAgIHJldHVybiAoYSAqIGIpICogMC41ICsgMC41O1xuICAgICAgfVxuXG4gICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgIC8vIENyaXNwIGxvdy1wb2x5IGZhY2V0ZWQgbm9ybWFsXG4gICAgICAgIHZlYzMgZHggPSBkRmR4KHZXb3JsZFBvcyk7XG4gICAgICAgIHZlYzMgZHkgPSBkRmR5KHZXb3JsZFBvcyk7XG4gICAgICAgIHZlYzMgTiA9IG5vcm1hbGl6ZShjcm9zcyhkeCwgZHkpKTtcblxuICAgICAgICB2ZWMzIFYgPSBub3JtYWxpemUoY2FtZXJhUG9zaXRpb24gLSB2V29ybGRQb3MpO1xuICAgICAgICBmbG9hdCBuZGwgPSBtYXgoZG90KE4sIHVTdW5EaXIpLCAwLjApO1xuICAgICAgICBmbG9hdCBmcmVzbmVsID0gcG93KDEuMCAtIG1heChkb3QoTiwgViksIDAuMCksIDMuMCk7XG5cbiAgICAgICAgZmxvYXQgY3Jlc3QgPSBzbW9vdGhzdGVwKC0wLjQ4LCAwLjUyLCB2V2F2ZUgpO1xuICAgICAgICB2ZWMzIGJhc2VDb2wgPSBtaXgodURlZXBDb2xvciwgdVNoYWxsb3dDb2xvciwgY3Jlc3QgKiAwLjg0ICsgMC4xNCk7XG4gICAgICAgIGJhc2VDb2wgPSBtaXgoYmFzZUNvbCwgdmVjMygwLjM4LCAwLjg4LCAwLjk2KSwgZnJlc25lbCAqIDAuMzYpO1xuXG4gICAgICAgIC8vIFdvcmxkLXNwYWNlIGZvYW0gc3RyZWFrcyAmIHNwYXJrbGluZyB3aGl0ZWNhcHMgZm9yIGNyaXNwIHNwZWVkIHBlcmNlcHRpb25cbiAgICAgICAgZmxvYXQgcmlwcGxlID0gd2F2ZVJpcHBsZSh2V29ybGRQb3MueHopO1xuICAgICAgICBmbG9hdCB3aGl0ZWNhcCA9IHNtb290aHN0ZXAoMC40NSwgMC43MiwgdldhdmVIKSAqIDAuNDYgKyBzbW9vdGhzdGVwKDAuODQsIDAuOTcsIHJpcHBsZSkgKiBzbW9vdGhzdGVwKDAuMTUsIDAuNiwgdldhdmVIKSAqIDAuMjY7XG5cbiAgICAgICAgLy8gQ3Jpc3Agc3VuIHNwZWN1bGFyIHNoaW1tZXIgYWNyb3NzIGFuZ2xlZCBsb3ctcG9seSB3YXZlIGZhY2V0c1xuICAgICAgICB2ZWMzIEggPSBub3JtYWxpemUodVN1bkRpciArIFYpO1xuICAgICAgICBmbG9hdCBzcGVjID0gcG93KG1heChkb3QoTiwgSCksIDAuMCksIDU0LjApO1xuICAgICAgICBmbG9hdCBicm9hZFNwZWMgPSBwb3cobWF4KGRvdChOLCBIKSwgMC4wKSwgMTIuMCkgKiAwLjIwO1xuXG4gICAgICAgIHZlYzMgY29sID0gYmFzZUNvbCAqICgwLjc4ICsgMC4zOCAqIG5kbCk7XG4gICAgICAgIGNvbCArPSB2ZWMzKDAuOTgsIDAuOTksIDAuOTUpICogKHNwZWMgKiAxLjEyICsgYnJvYWRTcGVjKTtcbiAgICAgICAgY29sID0gbWl4KGNvbCwgdUZvYW1Db2xvciwgY2xhbXAod2hpdGVjYXAsIDAuMCwgMC42NSkpO1xuXG4gICAgICAgIC8vIDM2MC1kZWdyZWUgaG9yaXpvbiBhdG1vc3BoZXJpYyBibGVuZCBjZW50ZXJlZCBhcm91bmQgcGxheWVyXG4gICAgICAgIGZsb2F0IGRpc3QgPSBsZW5ndGgodldvcmxkUG9zLnh6IC0gdVBsYXllclBvcy54eik7XG4gICAgICAgIGZsb2F0IGZvZ1QgPSBzbW9vdGhzdGVwKDEyNS4wLCAyNTUuMCwgZGlzdCk7XG4gICAgICAgIGNvbCA9IG1peChjb2wsIHZlYzMoMC43OCwgMC45NCwgMS4wKSwgZm9nVCk7XG5cbiAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIDEuMCk7XG4gICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICB9XG4gICAgYCxcbiAgfSk7XG5cbiAgY29uc3QgbWVzaCA9IG5ldyBUSFJFRS5NZXNoKGdlbywgbWF0KTtcbiAgbWVzaC5wb3NpdGlvbi5zZXQoMCwgLTAuMzUsIDApO1xuICByZXR1cm4geyBtZXNoLCB1bmlmb3JtcyB9O1xufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHtcbiAgR2FtZVNjcmVlbixcbiAgSHVkU25hcHNob3QsXG4gIExlYWRlcmJvYXJkRW50cnksXG4gIExvY2tSZXRpY2xlU25hcHNob3QsXG4gIFJhZGFyQ2hlc3RCbGlwLFxuICBSYWRhclNoaXBCbGlwLFxuICBTY29yZUJyZWFrZG93bixcbn0gZnJvbSAnLi90eXBlcyc7XG5pbXBvcnQge1xuICBXb3JsZFJlbmRlcmVyLFxuICBjcmVhdGVCcm9hZHNpZGVBcmNNZXNoLFxuICBjcmVhdGVDbG91ZENsdXN0ZXIsXG4gIGNyZWF0ZUVuZW15VGVsZWdyYXBoTWVzaCxcbiAgY3JlYXRlS3Jha2VuRXllc1JpZyxcbiAgY3JlYXRlS3Jha2VuVGVudGFjbGVzUmlnLFxuICBjcmVhdGVLcmFrZW5XYXJuaW5nQ2lyY2xlTWVzaCxcbiAgY3JlYXRlTG9ja1JpbmdNZXNoLFxuICB0eXBlIEtyYWtlblRlbnRhY2xlQXJtLFxufSBmcm9tICcuL3dvcmxkJztcbmltcG9ydCB7IHJlY29yZFJ1blRvVG9wNSB9IGZyb20gJy4vc3RvcmFnZSc7XG5cbmludGVyZmFjZSBTaGlwVW5pdCB7XG4gIGlkOiBudW1iZXI7XG4gIGlzRmxhZ3NoaXA6IGJvb2xlYW47XG4gIGdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgeDogbnVtYmVyO1xuICB6OiBudW1iZXI7XG4gIHlhdzogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICB0dXJuUmF0ZTogbnVtYmVyO1xuICBvcmJpdERpcjogLTEgfCAxO1xuICBwcmVmZXJyZWRSYW5nZTogbnVtYmVyO1xuICBocDogbnVtYmVyO1xuICBtYXhIcDogbnVtYmVyO1xuICBmaXJlQ29vbGRvd246IG51bWJlcjtcbiAgc2lua2luZzogYm9vbGVhbjtcbiAgc2lua1RpbWU6IG51bWJlcjtcbiAgaGl0Rmxhc2g6IG51bWJlcjtcbiAgcGhhc2U6IG51bWJlcjtcbiAgcmFkaXVzOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBLcmFrZW5TbGFtVGVsZWdyYXBoIHtcbiAgZ3JvdXA6IFRIUkVFLkdyb3VwO1xuICBmaWxsTWVzaDogVEhSRUUuTWVzaDtcbiAgcmluZ01lc2g6IFRIUkVFLk1lc2g7XG4gIHg6IG51bWJlcjtcbiAgejogbnVtYmVyO1xuICByYWRpdXM6IG51bWJlcjtcbiAgZWxhcHNlZDogbnVtYmVyO1xuICBkdXJhdGlvbjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgS3Jha2VuQm9zcyB7XG4gIGdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgbW9kZWw6IFRIUkVFLk9iamVjdDNEO1xuICBhcm1zOiBLcmFrZW5UZW50YWNsZUFybVtdO1xuICB4OiBudW1iZXI7XG4gIHo6IG51bWJlcjtcbiAgeWF3OiBudW1iZXI7XG4gIGhwOiBudW1iZXI7XG4gIG1heEhwOiBudW1iZXI7XG4gIHJhZGl1czogbnVtYmVyO1xuICBhdHRhY2tDb29sZG93bjogbnVtYmVyO1xuICBzbGFtQW5pbVRpbWVyOiBudW1iZXI7XG4gIHNpbmtpbmc6IGJvb2xlYW47XG4gIHNpbmtUaW1lOiBudW1iZXI7XG4gIGhpdEZsYXNoOiBudW1iZXI7XG4gIHNwbGFzaFRpbWVyOiBudW1iZXI7XG4gIHRlbGVncmFwaDogS3Jha2VuU2xhbVRlbGVncmFwaCB8IG51bGw7XG59XG5cbnR5cGUgQ29tYmF0VGFyZ2V0ID1cbiAgfCB7IGtpbmQ6ICdzaGlwJzsgc2hpcDogU2hpcFVuaXQ7IHg6IG51bWJlcjsgejogbnVtYmVyOyByYWRpdXM6IG51bWJlcjsgbGFiZWw6IHN0cmluZyB9XG4gIHwgeyBraW5kOiAna3Jha2VuJzsga3Jha2VuOiBLcmFrZW5Cb3NzOyB4OiBudW1iZXI7IHo6IG51bWJlcjsgcmFkaXVzOiBudW1iZXI7IGxhYmVsOiBzdHJpbmcgfTtcblxuaW50ZXJmYWNlIEVuZW15VGVsZWdyYXBoIHtcbiAgc2hpcElkOiBudW1iZXI7XG4gIGdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgZmlsbE1lc2g6IFRIUkVFLk1lc2g7XG4gIG9yaWdpblg6IG51bWJlcjtcbiAgb3JpZ2luWjogbnVtYmVyO1xuICB0YXJnZXRYOiBudW1iZXI7XG4gIHRhcmdldFo6IG51bWJlcjtcbiAgZWxhcHNlZDogbnVtYmVyO1xuICBkdXJhdGlvbjogbnVtYmVyO1xuICBzYWx2b0NvdW50OiBudW1iZXI7XG4gIGlzRmxhZ3NoaXA6IGJvb2xlYW47XG59XG5cbmludGVyZmFjZSBQcm9qZWN0aWxlIHtcbiAgbWVzaDogVEhSRUUuTWVzaDtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHo6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgdno6IG51bWJlcjtcbiAgb3JpZ2luWDogbnVtYmVyO1xuICBvcmlnaW5aOiBudW1iZXI7XG4gIGZyb21QbGF5ZXI6IGJvb2xlYW47XG4gIGFsbG93VENyb3NzOiBib29sZWFuO1xuICBkYW1hZ2U6IG51bWJlcjtcbiAgaXNUQ3Jvc3M6IGJvb2xlYW47XG4gIGxpZmU6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFRyZWFzdXJlQ2hlc3Qge1xuICBtZXNoOiBUSFJFRS5PYmplY3QzRDtcbiAgeDogbnVtYmVyO1xuICB6OiBudW1iZXI7XG4gIGJvYlBoYXNlOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbn1cblxuaW50ZXJmYWNlIFZmeFBhcnRpY2xlIHtcbiAgbWVzaDogVEhSRUUuTWVzaDtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgdno6IG51bWJlcjtcbiAgZ3Jhdml0eTogbnVtYmVyO1xuICBzY2FsZVJhdGU6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBUYXJnZXRMb2NrSW5mbyB7XG4gIHRhcmdldDogQ29tYmF0VGFyZ2V0O1xuICBkaXN0OiBudW1iZXI7XG4gIGlzVENyb3NzOiBib29sZWFuO1xufVxuXG5jb25zdCBCQVRUTEVfRFVSQVRJT04gPSA5MC4wO1xuY29uc3QgQk9TU19TUEFXTl9USU1FX0xFRlQgPSAyNS4wO1xuY29uc3QgUExBWUVSX01BWF9IUCA9IDU7XG5jb25zdCBQTEFZRVJfSU5WVUxOX1RJTUUgPSAxLjU7XG5jb25zdCBUVVJCT19EVVJBVElPTiA9IDIuMDtcbmNvbnN0IFRVUkJPX0NPT0xET1dOID0gNi4wO1xuY29uc3QgQ0FOTk9OX1JFTE9BRCA9IDAuNDg7XG5cbmNvbnN0IEZMQUdTSElQX01BWF9IUCA9IDI2O1xuY29uc3QgS1JBS0VOX01BWF9IUCA9IDI0O1xuY29uc3QgS1JBS0VOX0FUVEFDS19JTlRFUlZBTCA9IDQuMDtcbmNvbnN0IEtSQUtFTl9XQVJOSU5HX0RVUkFUSU9OID0gMS42O1xuY29uc3QgS1JBS0VOX1NMQU1fUkFESVVTID0gNi4yO1xuXG5jb25zdCBQTEFZRVJfQ1JVSVNFX1NQRUVEID0gMTQuMDtcbmNvbnN0IFBMQVlFUl9CUkFLRV9TUEVFRCA9IFBMQVlFUl9DUlVJU0VfU1BFRUQgKiAwLjM1OyAvLyA0LjkgKDM1JSBvZiBjcnVpc2Ugc3BlZWQgd2hpbGUgaGVsZClcbmNvbnN0IFBMQVlFUl9CUkFLRV9UVVJOX01VTFQgPSAxLjQ1OyAvLyBUaWdodGVyIHR1cm5pbmcgcmFkaXVzIHdoaWxlIGJyYWtpbmdcbmNvbnN0IFBMQVlFUl9UVVJOX1JBVEUgPSAxLjQ4O1xuXG5jb25zdCBVVFVSTl9EVVJBVElPTiA9IDAuODtcbmNvbnN0IFVUVVJOX0NPT0xET1dOID0gMy4wO1xuXG5jb25zdCBQTEFZRVJfQ0FOTk9OX1JBTkdFID0gMzQuMCAqIDEuMzsgLy8gNDQuMiAoMS4zeCByYW5nZSlcbmNvbnN0IFBMQVlFUl9CUk9BRFNJREVfU1BFRUQgPSA0OC4wO1xuY29uc3QgUExBWUVSX0ZST05UX1NQRUVEID0gNTAuMDtcbmNvbnN0IFBMQVlFUl9QUk9KRUNUSUxFX0xJRkUgPSAxLjg7XG5jb25zdCBQTEFZRVJfUFJPSkVDVElMRV9NQVhfRElTVCA9IFBMQVlFUl9DQU5OT05fUkFOR0UgKyA4LjA7XG5cbmNvbnN0IEVORU1ZX0NBTk5PTl9SQU5HRSA9IDMwLjA7XG5jb25zdCBGTEFHU0hJUF9DQU5OT05fUkFOR0UgPSAzNi4wO1xuY29uc3QgQ09TXzQ1ID0gTWF0aC5TUVJUMV8yOyAvLyBjb3MoNDVcdTAwQjApIFx1MjI0OCAwLjcwNzFcbmNvbnN0IENPU18yNSA9IE1hdGguY29zKFRIUkVFLk1hdGhVdGlscy5kZWdUb1JhZCgyNSkpOyAvLyBjb3MoMjVcdTAwQjApIFx1MjI0OCAwLjkwNjNcblxuY29uc3QgQ0FNX0RJU1RfREVGQVVMVCA9IDMxLjU7XG5jb25zdCBDQU1fRElTVF9UVVJCTyA9IDM1LjA7XG5jb25zdCBDQU1fUElUQ0hfREVGQVVMVCA9IDAuNDM7IC8vIH4yNVx1MDBCMCBoaWdoIHBhbm9yYW1pYyB2aWV3IHNob3dpbmcgaG9yaXpvbiArIGNsb3VkcyArIGJyb2Fkc2lkZSBhcmNzXG5jb25zdCBDQU1fUElUQ0hfTUlOID0gMC4yMDtcbmNvbnN0IENBTV9QSVRDSF9NQVggPSAxLjEyO1xuY29uc3QgQ0FNX1lBV19SQVRFID0gMi4wNTtcbmNvbnN0IENBTV9QSVRDSF9SQVRFID0gMS4xNTtcblxuY29uc3QgUkFEQVJfUkFOR0UgPSA2OC4wO1xuXG5mdW5jdGlvbiB3cmFwQW5nbGUoYTogbnVtYmVyKTogbnVtYmVyIHtcbiAgbGV0IHIgPSBhICUgKE1hdGguUEkgKiAyKTtcbiAgaWYgKHIgPiBNYXRoLlBJKSByIC09IE1hdGguUEkgKiAyO1xuICBpZiAociA8IC1NYXRoLlBJKSByICs9IE1hdGguUEkgKiAyO1xuICByZXR1cm4gcjtcbn1cblxuZnVuY3Rpb24gZm9yd2FyZFZlYyh5YXc6IG51bWJlcik6IHsgeDogbnVtYmVyOyB6OiBudW1iZXIgfSB7XG4gIHJldHVybiB7IHg6IC1NYXRoLnNpbih5YXcpLCB6OiAtTWF0aC5jb3MoeWF3KSB9O1xufVxuXG5mdW5jdGlvbiByaWdodFZlYyh5YXc6IG51bWJlcik6IHsgeDogbnVtYmVyOyB6OiBudW1iZXIgfSB7XG4gIHJldHVybiB7IHg6IE1hdGguY29zKHlhdyksIHo6IC1NYXRoLnNpbih5YXcpIH07XG59XG5cbmV4cG9ydCBjbGFzcyBOYXZhbEdhbWUge1xuICBwcml2YXRlIHdvcmxkOiBXb3JsZFJlbmRlcmVyO1xuICBwcml2YXRlIG9uSHVkVXBkYXRlOiAoc25hcDogSHVkU25hcHNob3QpID0+IHZvaWQ7XG4gIHByaXZhdGUgb25HYW1lT3ZlcjogKGJyZWFrZG93bjogU2NvcmVCcmVha2Rvd24sIHRvcDU6IExlYWRlcmJvYXJkRW50cnlbXSwgcnVuSWQ6IHN0cmluZykgPT4gdm9pZDtcblxuICAvLyBHYW1lIHN0YXRlXG4gIHNjcmVlbjogR2FtZVNjcmVlbiA9ICd0aXRsZSc7XG4gIGNvdW50ZG93blRpbWVyID0gMDtcbiAgdGltZUxlZnQgPSBCQVRUTEVfRFVSQVRJT047XG4gIHNpbVRpbWUgPSAwO1xuICBocCA9IFBMQVlFUl9NQVhfSFA7XG4gIGludnVsblRpbWVyID0gMDtcbiAgc3Vua0NvdW50ID0gMDtcbiAgdHJlYXN1cmVDb3VudCA9IDA7XG4gIHRDcm9zc0hpdHMgPSAwO1xuICBzY29yZSA9IDA7XG4gIGJvc3NTY29yZSA9IDA7XG4gIGZsYWdzaGlwRGVmZWF0ZWQgPSBmYWxzZTtcbiAga3Jha2VuRGVmZWF0ZWQgPSBmYWxzZTtcbiAgYm9zc2VzU3Bhd25lZCA9IGZhbHNlO1xuICBiYW5uZXJUZXh0ID0gJyc7XG4gIGJhbm5lclRpbWVyID0gMDtcbiAgdENyb3NzQmFubmVyVGV4dCA9ICcnO1xuICB0Q3Jvc3NCYW5uZXJUaW1lciA9IDA7XG5cbiAgLy8gUGxheWVyIHNoaXAgc3RhdGUgKGZyZWUgMzYwXHUwMEIwIFhaIHBsYW5lKVxuICBwbGF5ZXJHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBwbGF5ZXJNb2RlbDogVEhSRUUuT2JqZWN0M0QgfCBudWxsID0gbnVsbDtcbiAgcGxheWVyQXJjR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgbGVmdEFyY01hdHMhOiB7IGZpbGxNYXQ6IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsOyByaW1NYXQ6IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsIH07XG4gIHJpZ2h0QXJjTWF0cyE6IHsgZmlsbE1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7IHJpbU1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwgfTtcbiAgdHVyYm9BdXJhTWVzaDogVEhSRUUuTWVzaDtcbiAgcGxheWVyWCA9IDA7XG4gIHBsYXllclogPSAwO1xuICBwbGF5ZXJZYXcgPSAwO1xuICBwbGF5ZXJTcGVlZCA9IFBMQVlFUl9DUlVJU0VfU1BFRUQ7XG4gIHBsYXllclJvbGwgPSAwO1xuICBpc0JyYWtpbmcgPSBmYWxzZTtcblxuICAvLyBVLVR1cm4gc3RhdGUgKDEtdGFwIHNtb290aCAxODBcdTAwQjAgb3ZlciAwLjhzLCAzLjBzIGNvb2xkb3duKVxuICB1VHVybkFjdGl2ZSA9IGZhbHNlO1xuICB1VHVybkVsYXBzZWQgPSAwO1xuICBwcml2YXRlIHVUdXJuU3RhcnRZYXcgPSAwO1xuICBwcml2YXRlIHVUdXJuRGlyOiAtMSB8IDEgPSAtMTtcbiAgdVR1cm5Db29sZG93biA9IDA7XG5cbiAgLy8gRnJlZSAzNjBcdTAwQjAgb3JiaXQgY2FtZXJhICYgQXV0by1Mb2NrIHN0YXRlIChyZWxhdGl2ZSB0byBwbGF5ZXJZYXcpXG4gIGNhbVJlbFlhdyA9IDA7XG4gIGNhbVBpdGNoID0gQ0FNX1BJVENIX0RFRkFVTFQ7XG4gIGNhbVJlc2V0dGluZyA9IGZhbHNlO1xuICBhdXRvTG9ja0VuYWJsZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBhdXRvTG9ja1NoaXBJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYXV0b0xvY2tJc0tyYWtlbiA9IGZhbHNlO1xuICBwcml2YXRlIGF1dG9Mb2NrUmluZzogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBwcm9qVmVjID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcblxuICAvLyBJbnB1dCBzdGF0ZSAoaG9yaXpvbnRhbCBzdGVlcmluZyByYWlsICsgY2FtZXJhIHN0aWNrICsga2V5Ym9hcmQgKyBidXR0b25zKVxuICBzdGlja1N0ZWVyWCA9IDA7XG4gIHN0aWNrQ2FtWCA9IDA7XG4gIHN0aWNrQ2FtWSA9IDA7XG5cbiAga2V5VHVybkxlZnQgPSBmYWxzZTtcbiAga2V5VHVyblJpZ2h0ID0gZmFsc2U7XG4gIGtleUNhbUxlZnQgPSBmYWxzZTtcbiAga2V5Q2FtUmlnaHQgPSBmYWxzZTtcbiAga2V5Q2FtVXAgPSBmYWxzZTtcbiAga2V5Q2FtRG93biA9IGZhbHNlO1xuXG4gIGhvbGRTYWx2byA9IGZhbHNlO1xuICBrZXlTYWx2byA9IGZhbHNlO1xuICBob2xkQnJha2UgPSBmYWxzZTtcbiAga2V5QnJha2UgPSBmYWxzZTtcblxuICAvLyBXZWFwb25zICYgRGFzaFxuICBsZWZ0UmVsb2FkID0gMDtcbiAgcmlnaHRSZWxvYWQgPSAwO1xuICBmcm9udFJlbG9hZCA9IDA7XG4gIHR1cmJvQWN0aXZlVGltZXIgPSAwO1xuICB0dXJib0Nvb2xkb3duVGltZXIgPSAwO1xuICBsZWZ0VGFyZ2V0OiBUYXJnZXRMb2NrSW5mbyB8IG51bGwgPSBudWxsO1xuICByaWdodFRhcmdldDogVGFyZ2V0TG9ja0luZm8gfCBudWxsID0gbnVsbDtcbiAgZnJvbnRUYXJnZXQ6IFRhcmdldExvY2tJbmZvIHwgbnVsbCA9IG51bGw7XG4gIGxlZnRMb2NrUmluZzogVEhSRUUuTWVzaDtcbiAgcmlnaHRMb2NrUmluZzogVEhSRUUuTWVzaDtcblxuICAvLyBDYW1lcmEgc2hha2VcbiAgc2hha2VUaW1lciA9IDA7XG4gIHNoYWtlTWFnbml0dWRlID0gMDtcblxuICAvLyBFbnRpdGllc1xuICBwcml2YXRlIG5leHRTaGlwSWQgPSAxO1xuICBwcml2YXRlIGVuZW1pZXM6IFNoaXBVbml0W10gPSBbXTtcbiAga3Jha2VuOiBLcmFrZW5Cb3NzIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdGVsZWdyYXBoczogRW5lbXlUZWxlZ3JhcGhbXSA9IFtdO1xuICBwcml2YXRlIHByb2plY3RpbGVzOiBQcm9qZWN0aWxlW10gPSBbXTtcbiAgcHJpdmF0ZSBjaGVzdHM6IFRyZWFzdXJlQ2hlc3RbXSA9IFtdO1xuICBwcml2YXRlIHBhcnRpY2xlczogVmZ4UGFydGljbGVbXSA9IFtdO1xuXG4gIC8vIFNjZW5pYyBlbnZpcm9ubWVudCBwcm9wcyAoemVybyBjb2xsaXNpb24pXG4gIHByaXZhdGUgY2xvdWRzOiBBcnJheTx7IGdyb3VwOiBUSFJFRS5Hcm91cDsgeDogbnVtYmVyOyB5OiBudW1iZXI7IHo6IG51bWJlcjsgZHJpZnRYOiBudW1iZXI7IGRyaWZ0WjogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgZm9hbUZsZWNrczogQXJyYXk8eyBtZXNoOiBUSFJFRS5NZXNoOyB4OiBudW1iZXI7IHo6IG51bWJlcjsgcGhhc2U6IG51bWJlciB9PiA9IFtdO1xuXG4gIC8vIFNwYXduZXJzXG4gIHByaXZhdGUgZW5lbXlTcGF3blRpbWVyID0gMS4wO1xuICBwcml2YXRlIGNoZXN0U3Bhd25UaW1lciA9IDUuMDtcbiAgcHJpdmF0ZSB3YWtlU3Bhd25UaW1lciA9IDA7XG4gIHByaXZhdGUgZ2FtZXBhZEF1dG9Mb2NrTGF0Y2ggPSBmYWxzZTtcblxuICAvLyBTaGFyZWQgVkZYIGdlb21ldHJpZXMgJiBtYXRlcmlhbHNcbiAgcHJpdmF0ZSBiYWxsR2VvID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuMzYsIDgsIDgpO1xuICBwcml2YXRlIHBsYXllckJhbGxNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweDI0MjgzNCxcbiAgICBtZXRhbG5lc3M6IDAuNyxcbiAgICByb3VnaG5lc3M6IDAuMyxcbiAgICBlbWlzc2l2ZTogMHhmZmIzNDcsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMzgsXG4gIH0pO1xuICBwcml2YXRlIHRDcm9zc0JhbGxNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZTQ3OCxcbiAgICBtZXRhbG5lc3M6IDAuOCxcbiAgICByb3VnaG5lc3M6IDAuMixcbiAgICBlbWlzc2l2ZTogMHhmZmI4MDAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuOTUsXG4gIH0pO1xuICBwcml2YXRlIGVuZW15QmFsbE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4MjYxMjEyLFxuICAgIG1ldGFsbmVzczogMC41LFxuICAgIHJvdWdobmVzczogMC40LFxuICAgIGVtaXNzaXZlOiAweGZmM2IyZixcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC43OCxcbiAgfSk7XG4gIHByaXZhdGUgZmxhc2hHZW8gPSBuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuODUsIDApO1xuICBwcml2YXRlIGZsYXNoTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6IDB4ZmZlNDc4LCB0cmFuc3BhcmVudDogdHJ1ZSwgb3BhY2l0eTogMC45NSB9KTtcbiAgcHJpdmF0ZSBzcGxhc2hHZW8gPSBuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDAuOSwgMy4yLCA3KTtcbiAgcHJpdmF0ZSBzcGxhc2hNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhlNmZiZmYsIHRyYW5zcGFyZW50OiB0cnVlLCBvcGFjaXR5OiAwLjg4IH0pO1xuICBwcml2YXRlIGZpcmVHZW8gPSBuZXcgVEhSRUUuRG9kZWNhaGVkcm9uR2VvbWV0cnkoMC45NSwgMCk7XG4gIHByaXZhdGUgZmlyZU1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweGZmNmUyZSwgdHJhbnNwYXJlbnQ6IHRydWUsIG9wYWNpdHk6IDAuOTIgfSk7XG4gIHByaXZhdGUgd2FrZUdlbyA9IG5ldyBUSFJFRS5DaXJjbGVHZW9tZXRyeSgwLjg1LCA4KTtcbiAgcHJpdmF0ZSB3YWtlTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhlOGZiZmYsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC41OCxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgfSk7XG4gIHByaXZhdGUgZmxlY2tHZW8gPSBuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkoMC42NSwgNik7XG4gIHByaXZhdGUgZmxlY2tNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGRmZmFmZixcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAwLjM2LFxuICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICB9KTtcblxuICBjb25zdHJ1Y3RvcihcbiAgICB3b3JsZDogV29ybGRSZW5kZXJlcixcbiAgICBvbkh1ZFVwZGF0ZTogKHNuYXA6IEh1ZFNuYXBzaG90KSA9PiB2b2lkLFxuICAgIG9uR2FtZU92ZXI6IChicmVha2Rvd246IFNjb3JlQnJlYWtkb3duLCB0b3A1OiBMZWFkZXJib2FyZEVudHJ5W10sIHJ1bklkOiBzdHJpbmcpID0+IHZvaWQsXG4gICkge1xuICAgIHRoaXMud29ybGQgPSB3b3JsZDtcbiAgICB0aGlzLm9uSHVkVXBkYXRlID0gb25IdWRVcGRhdGU7XG4gICAgdGhpcy5vbkdhbWVPdmVyID0gb25HYW1lT3ZlcjtcblxuICAgIHRoaXMud2FrZUdlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gICAgdGhpcy5mbGVja0dlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG5cbiAgICAvLyBHb2xkZW4gdHVyYm8gYXVyYSByaW5nIGFyb3VuZCBwbGF5ZXIgc2hpcFxuICAgIGNvbnN0IGF1cmFHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDIuMiwgMy4zLCAyNCk7XG4gICAgYXVyYUdlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gICAgY29uc3QgYXVyYU1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZmRmNjYsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuOCxcbiAgICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICB0aGlzLnR1cmJvQXVyYU1lc2ggPSBuZXcgVEhSRUUuTWVzaChhdXJhR2VvLCBhdXJhTWF0KTtcbiAgICB0aGlzLnR1cmJvQXVyYU1lc2gucG9zaXRpb24ueSA9IDAuMjQ7XG4gICAgdGhpcy50dXJib0F1cmFNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnBsYXllckdyb3VwLmFkZCh0aGlzLnR1cmJvQXVyYU1lc2gpO1xuICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKHRoaXMucGxheWVyR3JvdXApO1xuXG4gICAgLy8gRmxhdCBwYWxlLWJsdWUgXHUwMEIxNDVcdTAwQjAgYnJvYWRzaWRlIGZpcmluZyBhcmMgc2VjdG9ycyBvbiBvY2VhbiBzdXJmYWNlXG4gICAgY29uc3QgbGVmdEFyYyA9IGNyZWF0ZUJyb2Fkc2lkZUFyY01lc2goLTEsIDIuOCwgUExBWUVSX0NBTk5PTl9SQU5HRSk7XG4gICAgY29uc3QgcmlnaHRBcmMgPSBjcmVhdGVCcm9hZHNpZGVBcmNNZXNoKDEsIDIuOCwgUExBWUVSX0NBTk5PTl9SQU5HRSk7XG4gICAgdGhpcy5sZWZ0QXJjTWF0cyA9IHsgZmlsbE1hdDogbGVmdEFyYy5maWxsTWF0LCByaW1NYXQ6IGxlZnRBcmMucmltTWF0IH07XG4gICAgdGhpcy5yaWdodEFyY01hdHMgPSB7IGZpbGxNYXQ6IHJpZ2h0QXJjLmZpbGxNYXQsIHJpbU1hdDogcmlnaHRBcmMucmltTWF0IH07XG4gICAgdGhpcy5wbGF5ZXJBcmNHcm91cC5hZGQobGVmdEFyYy5ncm91cCwgcmlnaHRBcmMuZ3JvdXApO1xuICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKHRoaXMucGxheWVyQXJjR3JvdXApO1xuXG4gICAgdGhpcy5sZWZ0TG9ja1JpbmcgPSBjcmVhdGVMb2NrUmluZ01lc2goMHhmZmUxNjkpO1xuICAgIHRoaXMucmlnaHRMb2NrUmluZyA9IGNyZWF0ZUxvY2tSaW5nTWVzaCgweDY5ZTJmZik7XG4gICAgdGhpcy5hdXRvTG9ja1JpbmcgPSBjcmVhdGVMb2NrUmluZ01lc2goMHhmZjVjZjQpO1xuICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKHRoaXMubGVmdExvY2tSaW5nLCB0aGlzLnJpZ2h0TG9ja1JpbmcsIHRoaXMuYXV0b0xvY2tSaW5nKTtcbiAgfVxuXG4gIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgYXdhaXQgdGhpcy53b3JsZC5sb2FkTW9kZWxzKCk7XG5cbiAgICAvLyBBdHRhY2ggcGxheWVyIHNoaXAgbW9kZWwgKEJsZW5kZXIgLVkgZXhwb3J0cyBhcyArWiwgcm90YXRlIFBJIHRvIGZhY2UgLVogYm93KVxuICAgIHRoaXMucGxheWVyTW9kZWwgPSB0aGlzLndvcmxkLmNsb25lTW9kZWwoJ3BsYXllcl9zaGlwJyk7XG4gICAgdGhpcy5wbGF5ZXJNb2RlbC5yb3RhdGlvbi55ID0gTWF0aC5QSTtcbiAgICB0aGlzLnBsYXllckdyb3VwLmFkZCh0aGlzLnBsYXllck1vZGVsKTtcblxuICAgIC8vIFBvcHVsYXRlIDM2MFx1MDBCMCBza3kgY2xvdWRzIGFuZCBkcmlmdGluZyBvY2VhbiBmb2FtIGZsZWNrcyBmb3IgY3Jpc3Agc3BlZWQgcGVyY2VwdGlvblxuICAgIHRoaXMucG9wdWxhdGVBdG1vc3BoZXJlKCk7XG5cbiAgICAvLyBXYXJtIHVwIGFsbCBzaGFkZXJzIGFuZCBtb2RlbHMgYXN5bmNocm9ub3VzbHkgYmVmb3JlIGVuYWJsaW5nIFN0YXJ0IENUQVxuICAgIGNvbnN0IHdhcm11cExpc3Q6IFRIUkVFLk9iamVjdDNEW10gPSBbXG4gICAgICB0aGlzLndvcmxkLmNsb25lTW9kZWwoJ2VuZW15X3NoaXAnKSxcbiAgICAgIHRoaXMud29ybGQuY2xvbmVNb2RlbCgnYm9zc19mbGFnc2hpcCcpLFxuICAgICAgdGhpcy53b3JsZC5jbG9uZU1vZGVsKCdib3NzX2tyYWtlbicpLFxuICAgICAgdGhpcy53b3JsZC5jbG9uZU1vZGVsKCd0cmVhc3VyZV9jaGVzdCcpLFxuICAgICAgY3JlYXRlS3Jha2VuRXllc1JpZygpLFxuICAgICAgY3JlYXRlS3Jha2VuVGVudGFjbGVzUmlnKCkuZ3JvdXAsXG4gICAgICBjcmVhdGVLcmFrZW5XYXJuaW5nQ2lyY2xlTWVzaChLUkFLRU5fU0xBTV9SQURJVVMpLmdyb3VwLFxuICAgICAgY3JlYXRlRW5lbXlUZWxlZ3JhcGhNZXNoKDI0LCAzLjIpLmdyb3VwLFxuICAgICAgbmV3IFRIUkVFLk1lc2godGhpcy5iYWxsR2VvLCB0aGlzLnBsYXllckJhbGxNYXQpLFxuICAgICAgbmV3IFRIUkVFLk1lc2godGhpcy5iYWxsR2VvLCB0aGlzLnRDcm9zc0JhbGxNYXQpLFxuICAgICAgbmV3IFRIUkVFLk1lc2godGhpcy5iYWxsR2VvLCB0aGlzLmVuZW15QmFsbE1hdCksXG4gICAgICBuZXcgVEhSRUUuTWVzaCh0aGlzLmZsYXNoR2VvLCB0aGlzLmZsYXNoTWF0KSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoKHRoaXMuc3BsYXNoR2VvLCB0aGlzLnNwbGFzaE1hdCksXG4gICAgICBuZXcgVEhSRUUuTWVzaCh0aGlzLmZpcmVHZW8sIHRoaXMuZmlyZU1hdCksXG4gICAgICBuZXcgVEhSRUUuTWVzaCh0aGlzLndha2VHZW8sIHRoaXMud2FrZU1hdCksXG4gICAgXTtcbiAgICBhd2FpdCB0aGlzLndvcmxkLndhcm11cCh3YXJtdXBMaXN0KTtcbiAgICB0aGlzLmVtaXRIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcG9wdWxhdGVBdG1vc3BoZXJlKCk6IHZvaWQge1xuICAgIC8vIDE4IHN1bmxpdCBsb3ctcG9seSBjbG91ZCBjbHVzdGVycyB3cmFwcGluZyBhcm91bmQgcGxheWVyIGluIDM2MFx1MDBCMFxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTg7IGkrKykge1xuICAgICAgY29uc3QgZ3JvdXAgPSBjcmVhdGVDbG91ZENsdXN0ZXIoKTtcbiAgICAgIGNvbnN0IGFuZyA9IChpIC8gMTgpICogTWF0aC5QSSAqIDIgKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAwLjI1O1xuICAgICAgY29uc3QgZGlzdCA9IDY1ICsgTWF0aC5yYW5kb20oKSAqIDEyNTtcbiAgICAgIGNvbnN0IHggPSBNYXRoLmNvcyhhbmcpICogZGlzdDtcbiAgICAgIGNvbnN0IHogPSBNYXRoLnNpbihhbmcpICogZGlzdDtcbiAgICAgIGNvbnN0IHkgPSA0MiArIE1hdGgucmFuZG9tKCkgKiAyNDtcbiAgICAgIGdyb3VwLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICAgIGdyb3VwLnJvdGF0aW9uLnkgPSBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBncm91cC5zY2FsZS5zZXRTY2FsYXIoMC45ICsgTWF0aC5yYW5kb20oKSAqIDAuODUpO1xuICAgICAgdGhpcy53b3JsZC5zY2VuZS5hZGQoZ3JvdXApO1xuICAgICAgdGhpcy5jbG91ZHMucHVzaCh7XG4gICAgICAgIGdyb3VwLFxuICAgICAgICB4LFxuICAgICAgICB5LFxuICAgICAgICB6LFxuICAgICAgICBkcmlmdFg6IDEuMiArIE1hdGgucmFuZG9tKCkgKiAxLjEsXG4gICAgICAgIGRyaWZ0WjogMC40ICsgTWF0aC5yYW5kb20oKSAqIDAuNyxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIDI4IG9jZWFuIHN1cmZhY2UgZm9hbSBmbGVja3Mgd3JhcHBpbmcgYXJvdW5kIHBsYXllciBmb3IgY3Jpc3AgbW92ZW1lbnQgcGFyYWxsYXhcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI4OyBpKyspIHtcbiAgICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaCh0aGlzLmZsZWNrR2VvLCB0aGlzLmZsZWNrTWF0KTtcbiAgICAgIGNvbnN0IGFuZyA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IGRpc3QgPSAxMCArIE1hdGgucmFuZG9tKCkgKiA3ODtcbiAgICAgIGNvbnN0IHggPSBNYXRoLmNvcyhhbmcpICogZGlzdDtcbiAgICAgIGNvbnN0IHogPSBNYXRoLnNpbihhbmcpICogZGlzdDtcbiAgICAgIG1lc2gucG9zaXRpb24uc2V0KHgsIDAuMDUsIHopO1xuICAgICAgbWVzaC5zY2FsZS5zZXRTY2FsYXIoMC42ICsgTWF0aC5yYW5kb20oKSAqIDEuMSk7XG4gICAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcbiAgICAgIHRoaXMuZm9hbUZsZWNrcy5wdXNoKHsgbWVzaCwgeCwgeiwgcGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMiB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNsZWFyRHluYW1pY0VudGl0aWVzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgZSBvZiB0aGlzLmVuZW1pZXMpIHRoaXMud29ybGQuc2NlbmUucmVtb3ZlKGUuZ3JvdXApO1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLnRlbGVncmFwaHMpIHRoaXMud29ybGQuc2NlbmUucmVtb3ZlKHQuZ3JvdXApO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnByb2plY3RpbGVzKSB0aGlzLndvcmxkLnNjZW5lLnJlbW92ZShwLm1lc2gpO1xuICAgIGZvciAoY29uc3QgYyBvZiB0aGlzLmNoZXN0cykgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoYy5tZXNoKTtcbiAgICBmb3IgKGNvbnN0IHB0IG9mIHRoaXMucGFydGljbGVzKSB0aGlzLndvcmxkLnNjZW5lLnJlbW92ZShwdC5tZXNoKTtcbiAgICBpZiAodGhpcy5rcmFrZW4pIHtcbiAgICAgIGlmICh0aGlzLmtyYWtlbi50ZWxlZ3JhcGgpIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUodGhpcy5rcmFrZW4udGVsZWdyYXBoLmdyb3VwKTtcbiAgICAgIH1cbiAgICAgIHRoaXMud29ybGQuc2NlbmUucmVtb3ZlKHRoaXMua3Jha2VuLmdyb3VwKTtcbiAgICAgIHRoaXMua3Jha2VuID0gbnVsbDtcbiAgICB9XG5cbiAgICB0aGlzLmVuZW1pZXMgPSBbXTtcbiAgICB0aGlzLnRlbGVncmFwaHMgPSBbXTtcbiAgICB0aGlzLnByb2plY3RpbGVzID0gW107XG4gICAgdGhpcy5jaGVzdHMgPSBbXTtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMubGVmdExvY2tSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnJpZ2h0TG9ja1JpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgIHRoaXMuYXV0b0xvY2tSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gbnVsbDtcbiAgICB0aGlzLmF1dG9Mb2NrSXNLcmFrZW4gPSBmYWxzZTtcbiAgfVxuXG4gIHN0YXJ0Vm95YWdlKCk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJEeW5hbWljRW50aXRpZXMoKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdjb3VudGRvd24nO1xuICAgIHRoaXMuY291bnRkb3duVGltZXIgPSAzLjA7XG4gICAgdGhpcy50aW1lTGVmdCA9IEJBVFRMRV9EVVJBVElPTjtcbiAgICB0aGlzLmhwID0gUExBWUVSX01BWF9IUDtcbiAgICB0aGlzLmludnVsblRpbWVyID0gMDtcbiAgICB0aGlzLnN1bmtDb3VudCA9IDA7XG4gICAgdGhpcy50cmVhc3VyZUNvdW50ID0gMDtcbiAgICB0aGlzLnRDcm9zc0hpdHMgPSAwO1xuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMuYm9zc1Njb3JlID0gMDtcbiAgICB0aGlzLmZsYWdzaGlwRGVmZWF0ZWQgPSBmYWxzZTtcbiAgICB0aGlzLmtyYWtlbkRlZmVhdGVkID0gZmFsc2U7XG4gICAgdGhpcy5ib3NzZXNTcGF3bmVkID0gZmFsc2U7XG4gICAgdGhpcy5iYW5uZXJUZXh0ID0gJyc7XG4gICAgdGhpcy5iYW5uZXJUaW1lciA9IDA7XG4gICAgdGhpcy50Q3Jvc3NCYW5uZXJUZXh0ID0gJyc7XG4gICAgdGhpcy50Q3Jvc3NCYW5uZXJUaW1lciA9IDA7XG5cbiAgICB0aGlzLnBsYXllclggPSAwO1xuICAgIHRoaXMucGxheWVyWiA9IDA7XG4gICAgdGhpcy5wbGF5ZXJZYXcgPSAwO1xuICAgIHRoaXMucGxheWVyU3BlZWQgPSBQTEFZRVJfQ1JVSVNFX1NQRUVEO1xuICAgIHRoaXMucGxheWVyUm9sbCA9IDA7XG4gICAgdGhpcy5pc0JyYWtpbmcgPSBmYWxzZTtcbiAgICB0aGlzLnVUdXJuQWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy51VHVybkVsYXBzZWQgPSAwO1xuICAgIHRoaXMudVR1cm5Db29sZG93biA9IDA7XG4gICAgdGhpcy5wbGF5ZXJHcm91cC5wb3NpdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5wbGF5ZXJHcm91cC5yb3RhdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5wbGF5ZXJHcm91cC52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLnBsYXllckFyY0dyb3VwLnBvc2l0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllckFyY0dyb3VwLnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllckFyY0dyb3VwLnZpc2libGUgPSB0cnVlO1xuXG4gICAgdGhpcy5jYW1SZWxZYXcgPSAwO1xuICAgIHRoaXMuY2FtUGl0Y2ggPSBDQU1fUElUQ0hfREVGQVVMVDtcbiAgICB0aGlzLmNhbVJlc2V0dGluZyA9IGZhbHNlO1xuICAgIHRoaXMuYXV0b0xvY2tFbmFibGVkID0gZmFsc2U7XG4gICAgdGhpcy5hdXRvTG9ja1NoaXBJZCA9IG51bGw7XG4gICAgdGhpcy5hdXRvTG9ja0lzS3Jha2VuID0gZmFsc2U7XG5cbiAgICB0aGlzLmxlZnRSZWxvYWQgPSAwO1xuICAgIHRoaXMucmlnaHRSZWxvYWQgPSAwO1xuICAgIHRoaXMuZnJvbnRSZWxvYWQgPSAwO1xuICAgIHRoaXMudHVyYm9BY3RpdmVUaW1lciA9IDA7XG4gICAgdGhpcy50dXJib0Nvb2xkb3duVGltZXIgPSAwO1xuICAgIHRoaXMudHVyYm9BdXJhTWVzaC52aXNpYmxlID0gZmFsc2U7XG5cbiAgICB0aGlzLmVuZW15U3Bhd25UaW1lciA9IDIuMDtcbiAgICB0aGlzLmNoZXN0U3Bhd25UaW1lciA9IDYuMDtcblxuICAgIHRoaXMuZW1pdEh1ZCgpO1xuICB9XG5cbiAgcmV0dXJuVG9UaXRsZSgpOiB2b2lkIHtcbiAgICB0aGlzLmNsZWFyRHluYW1pY0VudGl0aWVzKCk7XG4gICAgdGhpcy5zY3JlZW4gPSAndGl0bGUnO1xuICAgIHRoaXMucGxheWVyWCA9IDA7XG4gICAgdGhpcy5wbGF5ZXJaID0gMDtcbiAgICB0aGlzLnBsYXllcllhdyA9IDA7XG4gICAgdGhpcy5wbGF5ZXJTcGVlZCA9IFBMQVlFUl9DUlVJU0VfU1BFRUQ7XG4gICAgdGhpcy5wbGF5ZXJSb2xsID0gMDtcbiAgICB0aGlzLmlzQnJha2luZyA9IGZhbHNlO1xuICAgIHRoaXMudVR1cm5BY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLnVUdXJuRWxhcHNlZCA9IDA7XG4gICAgdGhpcy51VHVybkNvb2xkb3duID0gMDtcbiAgICB0aGlzLmNhbVJlbFlhdyA9IDA7XG4gICAgdGhpcy5jYW1QaXRjaCA9IENBTV9QSVRDSF9ERUZBVUxUO1xuICAgIHRoaXMuY2FtUmVzZXR0aW5nID0gZmFsc2U7XG4gICAgdGhpcy5hdXRvTG9ja0VuYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gbnVsbDtcbiAgICB0aGlzLmF1dG9Mb2NrSXNLcmFrZW4gPSBmYWxzZTtcbiAgICB0aGlzLnBsYXllckdyb3VwLnBvc2l0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllckdyb3VwLnJvdGF0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLnBsYXllckdyb3VwLnZpc2libGUgPSB0cnVlO1xuICAgIHRoaXMucGxheWVyQXJjR3JvdXAudmlzaWJsZSA9IGZhbHNlO1xuICAgIHRoaXMudHVyYm9BdXJhTWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy5lbWl0SHVkKCk7XG4gIH1cblxuICBnZXRQbGF5ZXJDYW5ub25SYW5nZSgpOiBudW1iZXIge1xuICAgIHJldHVybiBQTEFZRVJfQ0FOTk9OX1JBTkdFO1xuICB9XG5cbiAgcGF1c2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgfHwgdGhpcy5zY3JlZW4gPT09ICdjb3VudGRvd24nKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwYXVzZWQnO1xuICAgICAgdGhpcy5lbWl0SHVkKCk7XG4gICAgfVxuICB9XG5cbiAgcmVzdW1lKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BhdXNlZCcpIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gdGhpcy5jb3VudGRvd25UaW1lciA+IDAgPyAnY291bnRkb3duJyA6ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuZW1pdEh1ZCgpO1xuICAgIH1cbiAgfVxuXG4gIHRvZ2dsZUF1dG9Mb2NrKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnICYmIHRoaXMuc2NyZWVuICE9PSAnY291bnRkb3duJykgcmV0dXJuO1xuICAgIHRoaXMuYXV0b0xvY2tFbmFibGVkID0gIXRoaXMuYXV0b0xvY2tFbmFibGVkO1xuICAgIGlmICh0aGlzLmF1dG9Mb2NrRW5hYmxlZCkge1xuICAgICAgdGhpcy5jYW1SZXNldHRpbmcgPSBmYWxzZTtcbiAgICAgIHRoaXMuYWNxdWlyZU5lYXJlc3RBdXRvTG9ja1RhcmdldCgpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gbnVsbDtcbiAgICAgIHRoaXMuYXV0b0xvY2tJc0tyYWtlbiA9IGZhbHNlO1xuICAgICAgdGhpcy5hdXRvTG9ja1JpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgdGhpcy5jYW1SZXNldHRpbmcgPSB0cnVlO1xuICAgIH1cbiAgICB0aGlzLmVtaXRIdWQoKTtcbiAgfVxuXG4gIGZpcmVTYWx2b09uY2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAodGhpcy5sZWZ0UmVsb2FkIDw9IDApIHtcbiAgICAgIHRoaXMuZmlyZVBsYXllckJyb2Fkc2lkZSgtMSwgdGhpcy5sZWZ0VGFyZ2V0KTtcbiAgICAgIHRoaXMubGVmdFJlbG9hZCA9IENBTk5PTl9SRUxPQUQ7XG4gICAgfVxuICAgIGlmICh0aGlzLnJpZ2h0UmVsb2FkIDw9IDApIHtcbiAgICAgIHRoaXMuZmlyZVBsYXllckJyb2Fkc2lkZSgxLCB0aGlzLnJpZ2h0VGFyZ2V0KTtcbiAgICAgIHRoaXMucmlnaHRSZWxvYWQgPSBDQU5OT05fUkVMT0FEO1xuICAgIH1cbiAgICBpZiAodGhpcy5mcm9udFJlbG9hZCA8PSAwKSB7XG4gICAgICB0aGlzLmZpcmVQbGF5ZXJGcm9udFNhbHZvKHRoaXMuZnJvbnRUYXJnZXQpO1xuICAgICAgdGhpcy5mcm9udFJlbG9hZCA9IENBTk5PTl9SRUxPQUQ7XG4gICAgfVxuICB9XG5cbiAgdHJpZ2dlclR1cmJvKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKHRoaXMudHVyYm9BY3RpdmVUaW1lciA+IDAgfHwgdGhpcy50dXJib0Nvb2xkb3duVGltZXIgPiAwKSByZXR1cm47XG4gICAgdGhpcy50dXJib0FjdGl2ZVRpbWVyID0gVFVSQk9fRFVSQVRJT047XG4gICAgdGhpcy50dXJib0F1cmFNZXNoLnZpc2libGUgPSB0cnVlO1xuICAgIGNvbnN0IGZ3ZCA9IGZvcndhcmRWZWModGhpcy5wbGF5ZXJZYXcpO1xuICAgIHRoaXMuc3Bhd25CdXJzdCh0aGlzLnBsYXllclggLSBmd2QueCAqIDIuNCwgMC44LCB0aGlzLnBsYXllclogLSBmd2QueiAqIDIuNCwgOCwgJ2ZsYXNoJyk7XG4gIH1cblxuICB0cmlnZ2VyVVR1cm4oKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICBpZiAodGhpcy51VHVybkFjdGl2ZSB8fCB0aGlzLnVUdXJuQ29vbGRvd24gPiAwKSByZXR1cm47XG4gICAgdGhpcy51VHVybkFjdGl2ZSA9IHRydWU7XG4gICAgdGhpcy51VHVybkVsYXBzZWQgPSAwO1xuICAgIHRoaXMudVR1cm5TdGFydFlhdyA9IHRoaXMucGxheWVyWWF3O1xuICAgIGNvbnN0IGtleVN0ZWVyWCA9ICh0aGlzLmtleVR1cm5SaWdodCA/IDEgOiAwKSAtICh0aGlzLmtleVR1cm5MZWZ0ID8gMSA6IDApO1xuICAgIGNvbnN0IHN0ZWVyWCA9IHRoaXMuc3RpY2tTdGVlclggKyBrZXlTdGVlclg7XG4gICAgLy8gVHVybiBsZWZ0ICgrUEkpIGlmIGN1cnJlbnRseSBzdGVlcmluZyBsZWZ0LCBvdGhlcndpc2UgdHVybiBzdGFyYm9hcmQgKC1QSSlcbiAgICB0aGlzLnVUdXJuRGlyID0gc3RlZXJYIDwgLTAuMSA/IDEgOiAtMTtcbiAgICB0aGlzLnNwYXduQnVyc3QodGhpcy5wbGF5ZXJYLCAwLjQsIHRoaXMucGxheWVyWiwgNSwgJ3NwbGFzaCcpO1xuICB9XG5cbiAganVtcFRvQm9zc1BoYXNlKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJyB8fCB0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJykge1xuICAgICAgdGhpcy5zdGFydFZveWFnZSgpO1xuICAgIH1cbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLmNvdW50ZG93blRpbWVyID0gMDtcbiAgICB0aGlzLnRpbWVMZWZ0ID0gQk9TU19TUEFXTl9USU1FX0xFRlQ7XG4gICAgaWYgKCF0aGlzLmJvc3Nlc1NwYXduZWQpIHtcbiAgICAgIHRoaXMuc3Bhd25Cb3NzRmluYWxlKCk7XG4gICAgfVxuICAgIHRoaXMuZW1pdEh1ZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBwb2xsR2FtZXBhZCgpOiB7XG4gICAgc3RlZXJYOiBudW1iZXI7XG4gICAgY2FtWDogbnVtYmVyO1xuICAgIGNhbVk6IG51bWJlcjtcbiAgICBzYWx2bzogYm9vbGVhbjtcbiAgICBicmFrZTogYm9vbGVhbjtcbiAgICBkYXNoOiBib29sZWFuO1xuICAgIHVUdXJuOiBib29sZWFuO1xuICAgIGNhbVJlc2V0OiBib29sZWFuO1xuICB9IHtcbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKTtcbiAgICBpZiAoIXBhZHMpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHN0ZWVyWDogMCxcbiAgICAgICAgY2FtWDogMCxcbiAgICAgICAgY2FtWTogMCxcbiAgICAgICAgc2Fsdm86IGZhbHNlLFxuICAgICAgICBicmFrZTogZmFsc2UsXG4gICAgICAgIGRhc2g6IGZhbHNlLFxuICAgICAgICB1VHVybjogZmFsc2UsXG4gICAgICAgIGNhbVJlc2V0OiBmYWxzZSxcbiAgICAgIH07XG4gICAgfVxuICAgIGZvciAoY29uc3QgZ3Agb2YgcGFkcykge1xuICAgICAgaWYgKCFncCkgY29udGludWU7XG4gICAgICBjb25zdCBheDAgPSBNYXRoLmFicyhncC5heGVzWzBdID8/IDApID4gMC4xNiA/IGdwLmF4ZXNbMF0gOiAwO1xuICAgICAgY29uc3QgYXgyID0gTWF0aC5hYnMoZ3AuYXhlc1syXSA/PyAwKSA+IDAuMTYgPyBncC5heGVzWzJdIDogMDtcbiAgICAgIGNvbnN0IGF4MyA9IE1hdGguYWJzKGdwLmF4ZXNbM10gPz8gMCkgPiAwLjE2ID8gLShncC5heGVzWzNdID8/IDApIDogMDtcbiAgICAgIGNvbnN0IGRMZWZ0ID0gZ3AuYnV0dG9uc1sxNF0/LnByZXNzZWQgPyAtMSA6IDA7XG4gICAgICBjb25zdCBkUmlnaHQgPSBncC5idXR0b25zWzE1XT8ucHJlc3NlZCA/IDEgOiAwO1xuICAgICAgcmV0dXJuIHtcbiAgICAgICAgc3RlZXJYOiBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgYXgwICsgZExlZnQgKyBkUmlnaHQpKSxcbiAgICAgICAgY2FtWDogTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIGF4MikpLFxuICAgICAgICBjYW1ZOiBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgYXgzKSksXG4gICAgICAgIHNhbHZvOiBCb29sZWFuKGdwLmJ1dHRvbnNbNF0/LnByZXNzZWQgfHwgZ3AuYnV0dG9uc1s1XT8ucHJlc3NlZCB8fCBncC5idXR0b25zWzJdPy5wcmVzc2VkKSxcbiAgICAgICAgYnJha2U6IEJvb2xlYW4oZ3AuYnV0dG9uc1s2XT8ucHJlc3NlZCksXG4gICAgICAgIGRhc2g6IEJvb2xlYW4oZ3AuYnV0dG9uc1swXT8ucHJlc3NlZCksXG4gICAgICAgIHVUdXJuOiBCb29sZWFuKGdwLmJ1dHRvbnNbMV0/LnByZXNzZWQpLFxuICAgICAgICBjYW1SZXNldDogQm9vbGVhbihncC5idXR0b25zWzNdPy5wcmVzc2VkIHx8IGdwLmJ1dHRvbnNbMTFdPy5wcmVzc2VkKSxcbiAgICAgIH07XG4gICAgfVxuICAgIHJldHVybiB7XG4gICAgICBzdGVlclg6IDAsXG4gICAgICBjYW1YOiAwLFxuICAgICAgY2FtWTogMCxcbiAgICAgIHNhbHZvOiBmYWxzZSxcbiAgICAgIGJyYWtlOiBmYWxzZSxcbiAgICAgIGRhc2g6IGZhbHNlLFxuICAgICAgdVR1cm46IGZhbHNlLFxuICAgICAgY2FtUmVzZXQ6IGZhbHNlLFxuICAgIH07XG4gIH1cblxuICBzdGVwKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBjbGFtcGVkRHQgPSBNYXRoLm1pbihNYXRoLm1heChkdCwgMCksIDAuMDUpO1xuICAgIHRoaXMuc2ltVGltZSArPSBjbGFtcGVkRHQ7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwYXVzZWQnKSB7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAndGl0bGUnIHx8IHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICAvLyBHZW50bGUgc2NlbmljIGNydWlzZSBvbiB0aXRsZS9yZXN1bHQgYmFja2dyb3VuZFxuICAgICAgdGhpcy5wbGF5ZXJZYXcgPSBNYXRoLnNpbih0aGlzLnNpbVRpbWUgKiAwLjI1KSAqIDAuMjg7XG4gICAgICBjb25zdCBmd2QgPSBmb3J3YXJkVmVjKHRoaXMucGxheWVyWWF3KTtcbiAgICAgIHRoaXMucGxheWVyWCArPSBmd2QueCAqIDguMCAqIGNsYW1wZWREdDtcbiAgICAgIHRoaXMucGxheWVyWiArPSBmd2QueiAqIDguMCAqIGNsYW1wZWREdDtcbiAgICAgIHRoaXMucGxheWVyR3JvdXAucG9zaXRpb24uc2V0KFxuICAgICAgICB0aGlzLnBsYXllclgsXG4gICAgICAgIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDIuMikgKiAwLjE4LFxuICAgICAgICB0aGlzLnBsYXllclosXG4gICAgICApO1xuICAgICAgdGhpcy5wbGF5ZXJHcm91cC5yb3RhdGlvbi5zZXQoXG4gICAgICAgIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDEuOCkgKiAwLjAzLFxuICAgICAgICB0aGlzLnBsYXllcllhdyxcbiAgICAgICAgTWF0aC5zaW4odGhpcy5zaW1UaW1lICogMS40KSAqIDAuMDQsXG4gICAgICApO1xuICAgICAgdGhpcy5wbGF5ZXJBcmNHcm91cC52aXNpYmxlID0gZmFsc2U7XG4gICAgICB0aGlzLndvcmxkLnN5bmNFbnZpcm9ubWVudFRvUGxheWVyKHRoaXMucGxheWVyWCwgdGhpcy5wbGF5ZXJaLCB0aGlzLnNpbVRpbWUpO1xuICAgICAgdGhpcy51cGRhdGVBdG1vc3BoZXJlKGNsYW1wZWREdCk7XG4gICAgICB0aGlzLnVwZGF0ZVBhcnRpY2xlcyhjbGFtcGVkRHQpO1xuICAgICAgdGhpcy51cGRhdGVDYW1lcmEoY2xhbXBlZER0LCAwLCAwKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdjb3VudGRvd24nKSB7XG4gICAgICB0aGlzLmNvdW50ZG93blRpbWVyIC09IGNsYW1wZWREdDtcbiAgICAgIGNvbnN0IGZ3ZCA9IGZvcndhcmRWZWModGhpcy5wbGF5ZXJZYXcpO1xuICAgICAgdGhpcy5wbGF5ZXJYICs9IGZ3ZC54ICogKFBMQVlFUl9DUlVJU0VfU1BFRUQgKiAwLjUpICogY2xhbXBlZER0O1xuICAgICAgdGhpcy5wbGF5ZXJaICs9IGZ3ZC56ICogKFBMQVlFUl9DUlVJU0VfU1BFRUQgKiAwLjUpICogY2xhbXBlZER0O1xuICAgICAgdGhpcy5wbGF5ZXJHcm91cC5wb3NpdGlvbi5zZXQoXG4gICAgICAgIHRoaXMucGxheWVyWCxcbiAgICAgICAgTWF0aC5zaW4odGhpcy5zaW1UaW1lICogMi44KSAqIDAuMTYsXG4gICAgICAgIHRoaXMucGxheWVyWixcbiAgICAgICk7XG4gICAgICB0aGlzLnBsYXllckdyb3VwLnJvdGF0aW9uLnNldCgwLCB0aGlzLnBsYXllcllhdywgMCk7XG4gICAgICB0aGlzLnBsYXllckFyY0dyb3VwLnBvc2l0aW9uLnNldCh0aGlzLnBsYXllclgsIDAsIHRoaXMucGxheWVyWik7XG4gICAgICB0aGlzLnBsYXllckFyY0dyb3VwLnJvdGF0aW9uLnkgPSB0aGlzLnBsYXllcllhdztcbiAgICAgIHRoaXMucGxheWVyQXJjR3JvdXAudmlzaWJsZSA9IHRydWU7XG5cbiAgICAgIHRoaXMuc3Bhd25TaGlwV2FrZSh0aGlzLnBsYXllclgsIHRoaXMucGxheWVyWiwgdGhpcy5wbGF5ZXJZYXcsIDAuOTUpO1xuICAgICAgdGhpcy53b3JsZC5zeW5jRW52aXJvbm1lbnRUb1BsYXllcih0aGlzLnBsYXllclgsIHRoaXMucGxheWVyWiwgdGhpcy5zaW1UaW1lKTtcbiAgICAgIHRoaXMudXBkYXRlQXRtb3NwaGVyZShjbGFtcGVkRHQpO1xuICAgICAgdGhpcy51cGRhdGVQYXJ0aWNsZXMoY2xhbXBlZER0KTtcbiAgICAgIHRoaXMudXBkYXRlQ2FtZXJhKGNsYW1wZWREdCwgMCwgMCk7XG5cbiAgICAgIGlmICh0aGlzLmNvdW50ZG93blRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5jb3VudGRvd25UaW1lciA9IDA7XG4gICAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgICB0aGlzLnNwYXduRW5lbXlTaGlwKGZhbHNlLCAyNi4wLCAtMC4zMik7XG4gICAgICB9XG4gICAgICB0aGlzLmVtaXRIdWQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyA9PT0gUExBWUlORyBTSU1VTEFUSU9OID09PVxuICAgIHRoaXMudGltZUxlZnQgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVMZWZ0IC0gY2xhbXBlZER0KTtcblxuICAgIGlmICh0aGlzLmJhbm5lclRpbWVyID4gMCkge1xuICAgICAgdGhpcy5iYW5uZXJUaW1lciAtPSBjbGFtcGVkRHQ7XG4gICAgICBpZiAodGhpcy5iYW5uZXJUaW1lciA8PSAwKSB0aGlzLmJhbm5lclRleHQgPSAnJztcbiAgICB9XG4gICAgaWYgKHRoaXMudENyb3NzQmFubmVyVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnRDcm9zc0Jhbm5lclRpbWVyIC09IGNsYW1wZWREdDtcbiAgICAgIGlmICh0aGlzLnRDcm9zc0Jhbm5lclRpbWVyIDw9IDApIHRoaXMudENyb3NzQmFubmVyVGV4dCA9ICcnO1xuICAgIH1cbiAgICBpZiAodGhpcy5pbnZ1bG5UaW1lciA+IDApIHtcbiAgICAgIHRoaXMuaW52dWxuVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmludnVsblRpbWVyIC0gY2xhbXBlZER0KTtcbiAgICB9XG5cbiAgICAvLyBEYXNoIChUdXJibykgdGltZXJzXG4gICAgaWYgKHRoaXMudHVyYm9BY3RpdmVUaW1lciA+IDApIHtcbiAgICAgIHRoaXMudHVyYm9BY3RpdmVUaW1lciAtPSBjbGFtcGVkRHQ7XG4gICAgICB0aGlzLnR1cmJvQXVyYU1lc2gucm90YXRpb24ueiArPSBjbGFtcGVkRHQgKiA1LjI7XG4gICAgICBjb25zdCBwdWxzZSA9IDEuMCArIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDE4KSAqIDAuMDg7XG4gICAgICB0aGlzLnR1cmJvQXVyYU1lc2guc2NhbGUuc2V0U2NhbGFyKHB1bHNlKTtcbiAgICAgIGlmICh0aGlzLnR1cmJvQWN0aXZlVGltZXIgPD0gMCkge1xuICAgICAgICB0aGlzLnR1cmJvQWN0aXZlVGltZXIgPSAwO1xuICAgICAgICB0aGlzLnR1cmJvQ29vbGRvd25UaW1lciA9IFRVUkJPX0NPT0xET1dOO1xuICAgICAgICB0aGlzLnR1cmJvQXVyYU1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy50dXJib0Nvb2xkb3duVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnR1cmJvQ29vbGRvd25UaW1lciA9IE1hdGgubWF4KDAsIHRoaXMudHVyYm9Db29sZG93blRpbWVyIC0gY2xhbXBlZER0KTtcbiAgICB9XG5cbiAgICAvLyBVLVR1cm4gY29vbGRvd25cbiAgICBpZiAoIXRoaXMudVR1cm5BY3RpdmUgJiYgdGhpcy51VHVybkNvb2xkb3duID4gMCkge1xuICAgICAgdGhpcy51VHVybkNvb2xkb3duID0gTWF0aC5tYXgoMCwgdGhpcy51VHVybkNvb2xkb3duIC0gY2xhbXBlZER0KTtcbiAgICB9XG5cbiAgICAvLyBHYXRoZXIgaW5wdXRzIChob3Jpem9udGFsIHN0ZWVyaW5nIHJhaWwgKyBjYW1lcmEgc3RpY2sgKyBrZXlib2FyZCArIGdhbWVwYWQpXG4gICAgY29uc3QgZ3AgPSB0aGlzLnBvbGxHYW1lcGFkKCk7XG4gICAgaWYgKGdwLmRhc2gpIHRoaXMudHJpZ2dlclR1cmJvKCk7XG4gICAgaWYgKGdwLnVUdXJuKSB0aGlzLnRyaWdnZXJVVHVybigpO1xuICAgIGlmIChncC5jYW1SZXNldCAmJiAhdGhpcy5nYW1lcGFkQXV0b0xvY2tMYXRjaCkge1xuICAgICAgdGhpcy50b2dnbGVBdXRvTG9jaygpO1xuICAgIH1cbiAgICB0aGlzLmdhbWVwYWRBdXRvTG9ja0xhdGNoID0gZ3AuY2FtUmVzZXQ7XG5cbiAgICBjb25zdCBrZXlTdGVlclggPSAodGhpcy5rZXlUdXJuUmlnaHQgPyAxIDogMCkgLSAodGhpcy5rZXlUdXJuTGVmdCA/IDEgOiAwKTtcbiAgICBjb25zdCBzdGVlclggPSBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgdGhpcy5zdGlja1N0ZWVyWCArIGtleVN0ZWVyWCArIGdwLnN0ZWVyWCkpO1xuXG4gICAgY29uc3Qga2V5Q2FtWCA9ICh0aGlzLmtleUNhbVJpZ2h0ID8gMSA6IDApIC0gKHRoaXMua2V5Q2FtTGVmdCA/IDEgOiAwKTtcbiAgICBjb25zdCBrZXlDYW1ZID0gKHRoaXMua2V5Q2FtVXAgPyAxIDogMCkgLSAodGhpcy5rZXlDYW1Eb3duID8gMSA6IDApO1xuICAgIGNvbnN0IGNhbUluWCA9IE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCB0aGlzLnN0aWNrQ2FtWCArIGtleUNhbVggKyBncC5jYW1YKSk7XG4gICAgY29uc3QgY2FtSW5ZID0gTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIHRoaXMuc3RpY2tDYW1ZICsga2V5Q2FtWSArIGdwLmNhbVkpKTtcblxuICAgIC8vIEJyYWtlIChob2xkLW9ubHk6IHNsb3dzIHRvIDM1JSBvZiBjcnVpc2Ugc3BlZWQgZm9yIHRpZ2h0ZXIgdHVybmluZzsgcmVsZWFzaW5nIHJldHVybnMgdG8gY3J1aXNlKVxuICAgIHRoaXMuaXNCcmFraW5nID0gKHRoaXMuaG9sZEJyYWtlIHx8IHRoaXMua2V5QnJha2UgfHwgZ3AuYnJha2UpICYmIHRoaXMudHVyYm9BY3RpdmVUaW1lciA8PSAwO1xuICAgIGNvbnN0IHRhcmdldENydWlzZSA9IHRoaXMuaXNCcmFraW5nID8gUExBWUVSX0JSQUtFX1NQRUVEIDogUExBWUVSX0NSVUlTRV9TUEVFRDtcbiAgICB0aGlzLnBsYXllclNwZWVkICs9ICh0YXJnZXRDcnVpc2UgLSB0aGlzLnBsYXllclNwZWVkKSAqIE1hdGgubWluKDEsIGNsYW1wZWREdCAqIDEwLjApO1xuXG4gICAgLy8gU3RlZXJpbmcgJiBVLVR1cm4gKGhlYWRpbmcgcmVtYWlucyBpbmRlcGVuZGVudCBvZiBjYW1lcmEgZHVyaW5nIEF1dG8tTG9jaylcbiAgICBjb25zdCBwcmV2UGxheWVyWWF3ID0gdGhpcy5wbGF5ZXJZYXc7XG4gICAgbGV0IHRhcmdldFJvbGwgPSAwO1xuXG4gICAgaWYgKHRoaXMudVR1cm5BY3RpdmUpIHtcbiAgICAgIHRoaXMudVR1cm5FbGFwc2VkICs9IGNsYW1wZWREdDtcbiAgICAgIGNvbnN0IHQgPSBNYXRoLm1pbigxLCB0aGlzLnVUdXJuRWxhcHNlZCAvIFVUVVJOX0RVUkFUSU9OKTtcbiAgICAgIGNvbnN0IHNtb290aCA9IDAuNSAtIDAuNSAqIE1hdGguY29zKE1hdGguUEkgKiB0KTtcbiAgICAgIHRoaXMucGxheWVyWWF3ID0gd3JhcEFuZ2xlKHRoaXMudVR1cm5TdGFydFlhdyArIHRoaXMudVR1cm5EaXIgKiBNYXRoLlBJICogc21vb3RoKTtcbiAgICAgIHRhcmdldFJvbGwgPSB0aGlzLnVUdXJuRGlyICogMC4zNCAqIE1hdGguc2luKHQgKiBNYXRoLlBJKTtcbiAgICAgIGlmICh0ID49IDEpIHtcbiAgICAgICAgdGhpcy5wbGF5ZXJZYXcgPSB3cmFwQW5nbGUodGhpcy51VHVyblN0YXJ0WWF3ICsgdGhpcy51VHVybkRpciAqIE1hdGguUEkpO1xuICAgICAgICB0aGlzLnVUdXJuQWN0aXZlID0gZmFsc2U7XG4gICAgICAgIHRoaXMudVR1cm5Db29sZG93biA9IFVUVVJOX0NPT0xET1dOO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICAvLyBIb2xkIGxlZnQvcmlnaHQgdG8gdHVybiBzbW9vdGhseTsgcmVsZWFzZSBtYWludGFpbnMgY3VycmVudCBoZWFkaW5nXG4gICAgICBjb25zdCB0dXJuU2NhbGUgPVxuICAgICAgICB0aGlzLnR1cmJvQWN0aXZlVGltZXIgPiAwXG4gICAgICAgICAgPyAxLjE1XG4gICAgICAgICAgOiB0aGlzLmlzQnJha2luZ1xuICAgICAgICAgICAgPyBQTEFZRVJfQlJBS0VfVFVSTl9NVUxUXG4gICAgICAgICAgICA6IDEuMDtcbiAgICAgIHRoaXMucGxheWVyWWF3ID0gd3JhcEFuZ2xlKHRoaXMucGxheWVyWWF3IC0gc3RlZXJYICogUExBWUVSX1RVUk5fUkFURSAqIHR1cm5TY2FsZSAqIGNsYW1wZWREdCk7XG4gICAgICB0YXJnZXRSb2xsID0gLXN0ZWVyWCAqICh0aGlzLmlzQnJha2luZyA/IDAuMjUgOiAwLjIpO1xuICAgIH1cblxuICAgIC8vIEtlZXAgd29ybGQgY2FtZXJhIGFuZ2xlIGNvbXBsZXRlbHkgaW5kZXBlbmRlbnQgb2YgaHVsbCByb3RhdGlvbiB3aGlsZSBBdXRvLUxvY2sgaXMgYWN0aXZlXG4gICAgaWYgKHRoaXMuYXV0b0xvY2tFbmFibGVkKSB7XG4gICAgICBjb25zdCBkZWx0YVlhdyA9IHdyYXBBbmdsZSh0aGlzLnBsYXllcllhdyAtIHByZXZQbGF5ZXJZYXcpO1xuICAgICAgdGhpcy5jYW1SZWxZYXcgPSB3cmFwQW5nbGUodGhpcy5jYW1SZWxZYXcgLSBkZWx0YVlhdyk7XG4gICAgfVxuXG4gICAgY29uc3QgZWZmZWN0aXZlU3BlZWQgPVxuICAgICAgdGhpcy50dXJib0FjdGl2ZVRpbWVyID4gMCA/IE1hdGgubWF4KHRoaXMucGxheWVyU3BlZWQgKiAyLjAsIDMyLjApIDogdGhpcy5wbGF5ZXJTcGVlZDtcblxuICAgIGNvbnN0IGZ3ZCA9IGZvcndhcmRWZWModGhpcy5wbGF5ZXJZYXcpO1xuICAgIHRoaXMucGxheWVyWCArPSBmd2QueCAqIGVmZmVjdGl2ZVNwZWVkICogY2xhbXBlZER0O1xuICAgIHRoaXMucGxheWVyWiArPSBmd2QueiAqIGVmZmVjdGl2ZVNwZWVkICogY2xhbXBlZER0O1xuXG4gICAgdGhpcy5wbGF5ZXJSb2xsICs9ICh0YXJnZXRSb2xsIC0gdGhpcy5wbGF5ZXJSb2xsKSAqIE1hdGgubWluKDEsIGNsYW1wZWREdCAqIDguMCk7XG5cbiAgICB0aGlzLnBsYXllckdyb3VwLnBvc2l0aW9uLnNldChcbiAgICAgIHRoaXMucGxheWVyWCxcbiAgICAgIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDMuMikgKiAwLjE4LFxuICAgICAgdGhpcy5wbGF5ZXJaLFxuICAgICk7XG4gICAgdGhpcy5wbGF5ZXJHcm91cC5yb3RhdGlvbi5zZXQoXG4gICAgICBNYXRoLnNpbih0aGlzLnNpbVRpbWUgKiAyLjQpICogMC4wMzIgKyAoZWZmZWN0aXZlU3BlZWQgLSBQTEFZRVJfQ1JVSVNFX1NQRUVEKSAqIDAuMDAzLFxuICAgICAgdGhpcy5wbGF5ZXJZYXcsXG4gICAgICB0aGlzLnBsYXllclJvbGwsXG4gICAgKTtcblxuICAgIC8vIEtlZXAgcGFsZS1ibHVlIGJyb2Fkc2lkZSBhcmNzIGZsYXQgb24gdGhlIG9jZWFuIHN1cmZhY2UgYWxpZ25lZCB0byBzaGlwIGh1bGwgeWF3XG4gICAgdGhpcy5wbGF5ZXJBcmNHcm91cC5wb3NpdGlvbi5zZXQodGhpcy5wbGF5ZXJYLCAwLCB0aGlzLnBsYXllclopO1xuICAgIHRoaXMucGxheWVyQXJjR3JvdXAucm90YXRpb24ueSA9IHRoaXMucGxheWVyWWF3O1xuICAgIHRoaXMucGxheWVyQXJjR3JvdXAudmlzaWJsZSA9IHRydWU7XG5cbiAgICAvLyBJbnZ1bG5lcmFiaWxpdHkgYmxpbmtcbiAgICBpZiAodGhpcy5pbnZ1bG5UaW1lciA+IDAgJiYgdGhpcy50dXJib0FjdGl2ZVRpbWVyIDw9IDApIHtcbiAgICAgIHRoaXMucGxheWVyR3JvdXAudmlzaWJsZSA9IE1hdGguZmxvb3IodGhpcy5zaW1UaW1lICogMTYpICUgMiA9PT0gMDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5wbGF5ZXJHcm91cC52aXNpYmxlID0gdHJ1ZTtcbiAgICB9XG5cbiAgICAvLyBXYWtlICYgYm93IGZvYW0gc2NhbGVkIGJ5IHNoaXAgc3BlZWRcbiAgICB0aGlzLndha2VTcGF3blRpbWVyIC09IGNsYW1wZWREdDtcbiAgICBjb25zdCB3YWtlSW50ZXJ2YWwgPSBNYXRoLm1heCgwLjAzMiwgMC4xMSAtIChlZmZlY3RpdmVTcGVlZCAvIDM2LjApICogMC4wNzUpO1xuICAgIGlmICh0aGlzLndha2VTcGF3blRpbWVyIDw9IDApIHtcbiAgICAgIHRoaXMud2FrZVNwYXduVGltZXIgPSB3YWtlSW50ZXJ2YWw7XG4gICAgICB0aGlzLnNwYXduU2hpcFdha2UoXG4gICAgICAgIHRoaXMucGxheWVyWCxcbiAgICAgICAgdGhpcy5wbGF5ZXJaLFxuICAgICAgICB0aGlzLnBsYXllcllhdyxcbiAgICAgICAgdGhpcy50dXJib0FjdGl2ZVRpbWVyID4gMFxuICAgICAgICAgID8gMS41NVxuICAgICAgICAgIDogdGhpcy51VHVybkFjdGl2ZVxuICAgICAgICAgICAgPyAxLjI1XG4gICAgICAgICAgICA6IDAuNzIgKyAoZWZmZWN0aXZlU3BlZWQgLyAyMi4wKSAqIDAuNSxcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gQnJvYWRzaWRlIFx1MDBCMTQ1XHUwMEIwICYgRnJvbnQgXHUwMEIxMjVcdTAwQjAgdGFyZ2V0aW5nIChpbmRlcGVuZGVudCBvZiBjYW1lcmEpXG4gICAgdGhpcy5sZWZ0VGFyZ2V0ID0gdGhpcy5maW5kQnJvYWRzaWRlVGFyZ2V0KC0xKTtcbiAgICB0aGlzLnJpZ2h0VGFyZ2V0ID0gdGhpcy5maW5kQnJvYWRzaWRlVGFyZ2V0KDEpO1xuICAgIHRoaXMuZnJvbnRUYXJnZXQgPSB0aGlzLmZpbmRGcm9udFRhcmdldCgpO1xuXG4gICAgLy8gU3VidGxlIGFyYyBicmlnaHRlbiB3aGVuIGFuIGVuZW15IGlzIGluc2lkZSB0aGF0IHNpZGUncyBmaXJpbmcgc2VjdG9yXG4gICAgdGhpcy5sZWZ0QXJjTWF0cy5maWxsTWF0Lm9wYWNpdHkgPSB0aGlzLmxlZnRUYXJnZXQgPyAwLjI1IDogMC4xNTtcbiAgICB0aGlzLmxlZnRBcmNNYXRzLnJpbU1hdC5vcGFjaXR5ID0gdGhpcy5sZWZ0VGFyZ2V0ID8gMC42NSA6IDAuNDI7XG4gICAgdGhpcy5yaWdodEFyY01hdHMuZmlsbE1hdC5vcGFjaXR5ID0gdGhpcy5yaWdodFRhcmdldCA/IDAuMjUgOiAwLjE1O1xuICAgIHRoaXMucmlnaHRBcmNNYXRzLnJpbU1hdC5vcGFjaXR5ID0gdGhpcy5yaWdodFRhcmdldCA/IDAuNjUgOiAwLjQyO1xuXG4gICAgaWYgKHRoaXMubGVmdFRhcmdldCkge1xuICAgICAgY29uc3QgdCA9IHRoaXMubGVmdFRhcmdldC50YXJnZXQ7XG4gICAgICB0aGlzLmxlZnRMb2NrUmluZy52aXNpYmxlID0gdHJ1ZTtcbiAgICAgIHRoaXMubGVmdExvY2tSaW5nLnBvc2l0aW9uLnNldCh0LngsIDAuMjQsIHQueik7XG4gICAgICB0aGlzLmxlZnRMb2NrUmluZy5yb3RhdGlvbi56ID0gdGhpcy5zaW1UaW1lICogMi42O1xuICAgICAgY29uc3QgbWF0ID0gdGhpcy5sZWZ0TG9ja1JpbmcubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gICAgICBtYXQuY29sb3Iuc2V0SGV4KFxuICAgICAgICB0aGlzLmxlZnRUYXJnZXQuaXNUQ3Jvc3MgPyAweGZmZDc0MCA6IHQua2luZCA9PT0gJ2tyYWtlbicgPyAweGQ5ODBmZiA6IDB4N2NlOGZmLFxuICAgICAgKTtcbiAgICAgIHRoaXMubGVmdExvY2tSaW5nLnNjYWxlLnNldFNjYWxhcihcbiAgICAgICAgdC5raW5kID09PSAna3Jha2VuJyA/IDIuMTUgOiB0LnNoaXAuaXNGbGFnc2hpcCA/IDEuNzUgOiAxLjAsXG4gICAgICApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmxlZnRMb2NrUmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucmlnaHRUYXJnZXQpIHtcbiAgICAgIGNvbnN0IHQgPSB0aGlzLnJpZ2h0VGFyZ2V0LnRhcmdldDtcbiAgICAgIHRoaXMucmlnaHRMb2NrUmluZy52aXNpYmxlID0gdHJ1ZTtcbiAgICAgIHRoaXMucmlnaHRMb2NrUmluZy5wb3NpdGlvbi5zZXQodC54LCAwLjI0LCB0LnopO1xuICAgICAgdGhpcy5yaWdodExvY2tSaW5nLnJvdGF0aW9uLnogPSAtdGhpcy5zaW1UaW1lICogMi42O1xuICAgICAgY29uc3QgbWF0ID0gdGhpcy5yaWdodExvY2tSaW5nLm1hdGVyaWFsIGFzIFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsO1xuICAgICAgbWF0LmNvbG9yLnNldEhleChcbiAgICAgICAgdGhpcy5yaWdodFRhcmdldC5pc1RDcm9zcyA/IDB4ZmZkNzQwIDogdC5raW5kID09PSAna3Jha2VuJyA/IDB4ZDk4MGZmIDogMHg3Y2U4ZmYsXG4gICAgICApO1xuICAgICAgdGhpcy5yaWdodExvY2tSaW5nLnNjYWxlLnNldFNjYWxhcihcbiAgICAgICAgdC5raW5kID09PSAna3Jha2VuJyA/IDIuMTUgOiB0LnNoaXAuaXNGbGFnc2hpcCA/IDEuNzUgOiAxLjAsXG4gICAgICApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJpZ2h0TG9ja1JpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgIH1cblxuICAgIC8vIFVuaWZpZWQgMy13YXkgU2Fsdm8gRmlyZSByZWxvYWQgJiBob2xkLXRvLWZpcmVcbiAgICB0aGlzLmxlZnRSZWxvYWQgPSBNYXRoLm1heCgwLCB0aGlzLmxlZnRSZWxvYWQgLSBjbGFtcGVkRHQpO1xuICAgIHRoaXMucmlnaHRSZWxvYWQgPSBNYXRoLm1heCgwLCB0aGlzLnJpZ2h0UmVsb2FkIC0gY2xhbXBlZER0KTtcbiAgICB0aGlzLmZyb250UmVsb2FkID0gTWF0aC5tYXgoMCwgdGhpcy5mcm9udFJlbG9hZCAtIGNsYW1wZWREdCk7XG5cbiAgICBjb25zdCB3YW50U2Fsdm8gPSB0aGlzLmhvbGRTYWx2byB8fCB0aGlzLmtleVNhbHZvIHx8IGdwLnNhbHZvO1xuXG4gICAgaWYgKHdhbnRTYWx2byAmJiB0aGlzLmxlZnRSZWxvYWQgPD0gMCkge1xuICAgICAgdGhpcy5maXJlUGxheWVyQnJvYWRzaWRlKC0xLCB0aGlzLmxlZnRUYXJnZXQpO1xuICAgICAgdGhpcy5sZWZ0UmVsb2FkID0gQ0FOTk9OX1JFTE9BRDtcbiAgICB9XG4gICAgaWYgKHdhbnRTYWx2byAmJiB0aGlzLnJpZ2h0UmVsb2FkIDw9IDApIHtcbiAgICAgIHRoaXMuZmlyZVBsYXllckJyb2Fkc2lkZSgxLCB0aGlzLnJpZ2h0VGFyZ2V0KTtcbiAgICAgIHRoaXMucmlnaHRSZWxvYWQgPSBDQU5OT05fUkVMT0FEO1xuICAgIH1cbiAgICBpZiAod2FudFNhbHZvICYmIHRoaXMuZnJvbnRSZWxvYWQgPD0gMCkge1xuICAgICAgdGhpcy5maXJlUGxheWVyRnJvbnRTYWx2byh0aGlzLmZyb250VGFyZ2V0KTtcbiAgICAgIHRoaXMuZnJvbnRSZWxvYWQgPSBDQU5OT05fUkVMT0FEO1xuICAgIH1cblxuICAgIC8vIFdhdmUgcHJvZ3Jlc3Npb24gJiBmaW5hbGUgRmxhZ3NoaXAgKyBHaWFudCBLcmFrZW4gQm9zc1xuICAgIHRoaXMudXBkYXRlU3Bhd25lcnMoY2xhbXBlZER0KTtcbiAgICBpZiAoIXRoaXMuYm9zc2VzU3Bhd25lZCAmJiB0aGlzLnRpbWVMZWZ0IDw9IEJPU1NfU1BBV05fVElNRV9MRUZUKSB7XG4gICAgICB0aGlzLnNwYXduQm9zc0ZpbmFsZSgpO1xuICAgIH1cblxuICAgIC8vIFVwZGF0ZSB3b3JsZCAmIGVudGl0aWVzXG4gICAgdGhpcy53b3JsZC5zeW5jRW52aXJvbm1lbnRUb1BsYXllcih0aGlzLnBsYXllclgsIHRoaXMucGxheWVyWiwgdGhpcy5zaW1UaW1lKTtcbiAgICB0aGlzLnVwZGF0ZUF0bW9zcGhlcmUoY2xhbXBlZER0KTtcbiAgICB0aGlzLnVwZGF0ZUVuZW1pZXMoY2xhbXBlZER0KTtcbiAgICB0aGlzLnVwZGF0ZVRlbGVncmFwaHMoY2xhbXBlZER0KTtcbiAgICB0aGlzLnVwZGF0ZUtyYWtlbihjbGFtcGVkRHQpO1xuICAgIHRoaXMudXBkYXRlQ2hlc3RzKGNsYW1wZWREdCk7XG4gICAgdGhpcy51cGRhdGVQcm9qZWN0aWxlcyhjbGFtcGVkRHQpO1xuICAgIHRoaXMudXBkYXRlUGFydGljbGVzKGNsYW1wZWREdCk7XG4gICAgdGhpcy51cGRhdGVDYW1lcmEoY2xhbXBlZER0LCBjYW1JblgsIGNhbUluWSk7XG5cbiAgICAvLyBFbmQgY29uZGl0aW9uc1xuICAgIGlmICh0aGlzLmhwIDw9IDApIHtcbiAgICAgIHRoaXMuZmluaXNoVm95YWdlKGZhbHNlKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMudGltZUxlZnQgPD0gMCkge1xuICAgICAgdGhpcy5maW5pc2hWb3lhZ2UodHJ1ZSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgdGhpcy5lbWl0SHVkKCk7XG4gIH1cblxuICAvKipcbiAgICogQ2hlY2tzIGlmIGZpcmluZyBmcm9tIChzaG9vdGVyWCwgc2hvb3RlclopIG9udG8gZW5lbXkgc2hpcCBgZWAgY29uc3RpdHV0ZXMgQ3Jvc3NpbmcgdGhlIFRcbiAgICogKHNob290ZXIgcG9zaXRpb25lZCB3aXRoaW4gXHUwMEIxNDVcdTAwQjAgb2YgZW5lbXkncyBib3cgb3Igc3Rlcm4pLlxuICAgKi9cbiAgcHJpdmF0ZSBpc0Nyb3NzaW5nVGhlVChzaG9vdGVyWDogbnVtYmVyLCBzaG9vdGVyWjogbnVtYmVyLCBlOiBTaGlwVW5pdCk6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGR4ID0gc2hvb3RlclggLSBlLng7XG4gICAgY29uc3QgZHogPSBzaG9vdGVyWiAtIGUuejtcbiAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChkeCwgZHopO1xuICAgIGlmIChkaXN0IDwgMC4wMSkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGVmID0gZm9yd2FyZFZlYyhlLnlhdyk7XG4gICAgY29uc3QgZG90ID0gKGR4IC8gZGlzdCkgKiBlZi54ICsgKGR6IC8gZGlzdCkgKiBlZi56O1xuICAgIHJldHVybiBNYXRoLmFicyhkb3QpID49IENPU180NTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0TGl2aW5nVGFyZ2V0cygpOiBDb21iYXRUYXJnZXRbXSB7XG4gICAgY29uc3QgbGlzdDogQ29tYmF0VGFyZ2V0W10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzKSB7XG4gICAgICBpZiAoZS5zaW5raW5nKSBjb250aW51ZTtcbiAgICAgIGxpc3QucHVzaCh7XG4gICAgICAgIGtpbmQ6ICdzaGlwJyxcbiAgICAgICAgc2hpcDogZSxcbiAgICAgICAgeDogZS54LFxuICAgICAgICB6OiBlLnosXG4gICAgICAgIHJhZGl1czogZS5yYWRpdXMsXG4gICAgICAgIGxhYmVsOiBlLmlzRmxhZ3NoaXAgPyAnXHU2NTc1XHU2NUQ3XHU4MjY2JyA6ICdcdTY1NzVcdTgyNjYnLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGlmICh0aGlzLmtyYWtlbiAmJiAhdGhpcy5rcmFrZW4uc2lua2luZykge1xuICAgICAgbGlzdC5wdXNoKHtcbiAgICAgICAga2luZDogJ2tyYWtlbicsXG4gICAgICAgIGtyYWtlbjogdGhpcy5rcmFrZW4sXG4gICAgICAgIHg6IHRoaXMua3Jha2VuLngsXG4gICAgICAgIHo6IHRoaXMua3Jha2VuLnosXG4gICAgICAgIHJhZGl1czogdGhpcy5rcmFrZW4ucmFkaXVzLFxuICAgICAgICBsYWJlbDogJ1x1NURFOFx1NTkyN1x1MzBBRlx1MzBFOVx1MzBGQ1x1MzBCMVx1MzBGMycsXG4gICAgICB9KTtcbiAgICB9XG4gICAgcmV0dXJuIGxpc3Q7XG4gIH1cblxuICBwcml2YXRlIGFjcXVpcmVOZWFyZXN0QXV0b0xvY2tUYXJnZXQoKTogQ29tYmF0VGFyZ2V0IHwgbnVsbCB7XG4gICAgY29uc3QgdGFyZ2V0cyA9IHRoaXMuZ2V0TGl2aW5nVGFyZ2V0cygpO1xuICAgIGxldCBiZXN0OiBDb21iYXRUYXJnZXQgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdERpc3QgPSBJbmZpbml0eTtcbiAgICBmb3IgKGNvbnN0IHQgb2YgdGFyZ2V0cykge1xuICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3QodC54IC0gdGhpcy5wbGF5ZXJYLCB0LnogLSB0aGlzLnBsYXllclopO1xuICAgICAgaWYgKGQgPCBiZXN0RGlzdCkge1xuICAgICAgICBiZXN0RGlzdCA9IGQ7XG4gICAgICAgIGJlc3QgPSB0O1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoIWJlc3QpIHtcbiAgICAgIHRoaXMuYXV0b0xvY2tTaGlwSWQgPSBudWxsO1xuICAgICAgdGhpcy5hdXRvTG9ja0lzS3Jha2VuID0gZmFsc2U7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gICAgaWYgKGJlc3Qua2luZCA9PT0gJ2tyYWtlbicpIHtcbiAgICAgIHRoaXMuYXV0b0xvY2tJc0tyYWtlbiA9IHRydWU7XG4gICAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gbnVsbDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5hdXRvTG9ja0lzS3Jha2VuID0gZmFsc2U7XG4gICAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gYmVzdC5zaGlwLmlkO1xuICAgIH1cbiAgICByZXR1cm4gYmVzdDtcbiAgfVxuXG4gIHByaXZhdGUgcmVzb2x2ZUF1dG9Mb2NrVGFyZ2V0KCk6IENvbWJhdFRhcmdldCB8IG51bGwge1xuICAgIGlmICghdGhpcy5hdXRvTG9ja0VuYWJsZWQpIHJldHVybiBudWxsO1xuICAgIGlmICh0aGlzLmF1dG9Mb2NrSXNLcmFrZW4pIHtcbiAgICAgIGlmICh0aGlzLmtyYWtlbiAmJiAhdGhpcy5rcmFrZW4uc2lua2luZykge1xuICAgICAgICByZXR1cm4ge1xuICAgICAgICAgIGtpbmQ6ICdrcmFrZW4nLFxuICAgICAgICAgIGtyYWtlbjogdGhpcy5rcmFrZW4sXG4gICAgICAgICAgeDogdGhpcy5rcmFrZW4ueCxcbiAgICAgICAgICB6OiB0aGlzLmtyYWtlbi56LFxuICAgICAgICAgIHJhZGl1czogdGhpcy5rcmFrZW4ucmFkaXVzLFxuICAgICAgICAgIGxhYmVsOiAnXHU1REU4XHU1OTI3XHUzMEFGXHUzMEU5XHUzMEZDXHUzMEIxXHUzMEYzJyxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICAgIC8vIFJlLWFjcXVpcmUgbmVhcmVzdCBsaXZpbmcgZW5lbXkgYWZ0ZXIgS3Jha2VuIGRlZmVhdFxuICAgICAgcmV0dXJuIHRoaXMuYWNxdWlyZU5lYXJlc3RBdXRvTG9ja1RhcmdldCgpO1xuICAgIH1cbiAgICBpZiAodGhpcy5hdXRvTG9ja1NoaXBJZCAhPT0gbnVsbCkge1xuICAgICAgY29uc3Qgc2hpcCA9IHRoaXMuZW5lbWllcy5maW5kKChlKSA9PiBlLmlkID09PSB0aGlzLmF1dG9Mb2NrU2hpcElkICYmICFlLnNpbmtpbmcpO1xuICAgICAgaWYgKHNoaXApIHtcbiAgICAgICAgcmV0dXJuIHtcbiAgICAgICAgICBraW5kOiAnc2hpcCcsXG4gICAgICAgICAgc2hpcCxcbiAgICAgICAgICB4OiBzaGlwLngsXG4gICAgICAgICAgejogc2hpcC56LFxuICAgICAgICAgIHJhZGl1czogc2hpcC5yYWRpdXMsXG4gICAgICAgICAgbGFiZWw6IHNoaXAuaXNGbGFnc2hpcCA/ICdcdTY1NzVcdTY1RDdcdTgyNjYnIDogJ1x1NjU3NVx1ODI2NicsXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgICAvLyBMb2NrZWQgc2hpcCB3YXMgZGVmZWF0ZWQ6IHJlLWFjcXVpcmUgbmV4dCBuZWFyZXN0XG4gICAgICByZXR1cm4gdGhpcy5hY3F1aXJlTmVhcmVzdEF1dG9Mb2NrVGFyZ2V0KCk7XG4gICAgfVxuICAgIHJldHVybiB0aGlzLmFjcXVpcmVOZWFyZXN0QXV0b0xvY2tUYXJnZXQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZmluZEJyb2Fkc2lkZVRhcmdldChzaWRlOiAtMSB8IDEpOiBUYXJnZXRMb2NrSW5mbyB8IG51bGwge1xuICAgIGNvbnN0IHIgPSByaWdodFZlYyh0aGlzLnBsYXllcllhdyk7XG4gICAgY29uc3QgYmVhbVggPSByLnggKiBzaWRlO1xuICAgIGNvbnN0IGJlYW1aID0gci56ICogc2lkZTtcblxuICAgIGxldCBiZXN0OiBUYXJnZXRMb2NrSW5mbyB8IG51bGwgPSBudWxsO1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLmdldExpdmluZ1RhcmdldHMoKSkge1xuICAgICAgY29uc3QgZHggPSB0LnggLSB0aGlzLnBsYXllclg7XG4gICAgICBjb25zdCBkeiA9IHQueiAtIHRoaXMucGxheWVyWjtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeik7XG4gICAgICBjb25zdCBtYXhSYW5nZSA9IFBMQVlFUl9DQU5OT05fUkFOR0UgKyAodC5raW5kID09PSAna3Jha2VuJyA/IDMuNSA6IDApO1xuICAgICAgaWYgKGRpc3QgPCAyLjIgfHwgZGlzdCA+IG1heFJhbmdlKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGRvdCA9IChkeCAqIGJlYW1YICsgZHogKiBiZWFtWikgLyBkaXN0O1xuICAgICAgaWYgKGRvdCA8IENPU180NSkgY29udGludWU7XG5cbiAgICAgIGlmICghYmVzdCB8fCBkaXN0IDwgYmVzdC5kaXN0KSB7XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgdGFyZ2V0OiB0LFxuICAgICAgICAgIGRpc3QsXG4gICAgICAgICAgaXNUQ3Jvc3M6XG4gICAgICAgICAgICB0LmtpbmQgPT09ICdzaGlwJyA/IHRoaXMuaXNDcm9zc2luZ1RoZVQodGhpcy5wbGF5ZXJYLCB0aGlzLnBsYXllclosIHQuc2hpcCkgOiBmYWxzZSxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3Q7XG4gIH1cblxuICBwcml2YXRlIGZpbmRGcm9udFRhcmdldCgpOiBUYXJnZXRMb2NrSW5mbyB8IG51bGwge1xuICAgIGNvbnN0IGZ3ZCA9IGZvcndhcmRWZWModGhpcy5wbGF5ZXJZYXcpO1xuICAgIGxldCBiZXN0OiBUYXJnZXRMb2NrSW5mbyB8IG51bGwgPSBudWxsO1xuICAgIGZvciAoY29uc3QgdCBvZiB0aGlzLmdldExpdmluZ1RhcmdldHMoKSkge1xuICAgICAgY29uc3QgZHggPSB0LnggLSB0aGlzLnBsYXllclg7XG4gICAgICBjb25zdCBkeiA9IHQueiAtIHRoaXMucGxheWVyWjtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeik7XG4gICAgICBjb25zdCBtYXhSYW5nZSA9IFBMQVlFUl9DQU5OT05fUkFOR0UgKyAodC5raW5kID09PSAna3Jha2VuJyA/IDMuNSA6IDApO1xuICAgICAgaWYgKGRpc3QgPCAyLjIgfHwgZGlzdCA+IG1heFJhbmdlKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGRvdCA9IChkeCAqIGZ3ZC54ICsgZHogKiBmd2QueikgLyBkaXN0O1xuICAgICAgaWYgKGRvdCA8IENPU18yNSkgY29udGludWU7XG5cbiAgICAgIGlmICghYmVzdCB8fCBkaXN0IDwgYmVzdC5kaXN0KSB7XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgdGFyZ2V0OiB0LFxuICAgICAgICAgIGRpc3QsXG4gICAgICAgICAgaXNUQ3Jvc3M6IGZhbHNlLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gYmVzdDtcbiAgfVxuXG4gIHByaXZhdGUgZmlyZVBsYXllckJyb2Fkc2lkZShzaWRlOiAtMSB8IDEsIHRhcmdldDogVGFyZ2V0TG9ja0luZm8gfCBudWxsKTogdm9pZCB7XG4gICAgY29uc3QgZndkID0gZm9yd2FyZFZlYyh0aGlzLnBsYXllcllhdyk7XG4gICAgY29uc3QgciA9IHJpZ2h0VmVjKHRoaXMucGxheWVyWWF3KTtcbiAgICBjb25zdCBiZWFtWCA9IHIueCAqIHNpZGU7XG4gICAgY29uc3QgYmVhbVogPSByLnogKiBzaWRlO1xuXG4gICAgY29uc3Qgb2Zmc2V0c0Fsb25nSHVsbCA9IFstMS40NSwgMCwgMS40NV07XG4gICAgY29uc3Qgc3BlZWQgPSBQTEFZRVJfQlJPQURTSURFX1NQRUVEO1xuICAgIGNvbnN0IGdyYXZpdHkgPSAyMi4wO1xuICAgIGNvbnN0IGlzVENyb3NzID0gQm9vbGVhbih0YXJnZXQ/LmlzVENyb3NzKTtcblxuICAgIGZvciAoY29uc3QgYWxvbmcgb2Ygb2Zmc2V0c0Fsb25nSHVsbCkge1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLnBsYXllclggKyBmd2QueCAqIGFsb25nICsgYmVhbVggKiAxLjY1O1xuICAgICAgY29uc3Qgc3kgPSAxLjM7XG4gICAgICBjb25zdCBzeiA9IHRoaXMucGxheWVyWiArIGZ3ZC56ICogYWxvbmcgKyBiZWFtWiAqIDEuNjU7XG5cbiAgICAgIGxldCBkaXJYID0gYmVhbVg7XG4gICAgICBsZXQgZGlyWiA9IGJlYW1aO1xuICAgICAgLy8gMS4zeCBkcnktZmlyZSByYW5nZSAofjQzLjd1IGZyb20gc2hpcCBjZW50ZXIsIG1hdGNoaW5nIFBMQVlFUl9DQU5OT05fUkFOR0UgPSA0NC4ydSlcbiAgICAgIGxldCBmbGlnaHRUaW1lID0gMC43NDtcblxuICAgICAgaWYgKHRhcmdldCkge1xuICAgICAgICBjb25zdCBkeCA9IHRhcmdldC50YXJnZXQueCAtIHN4O1xuICAgICAgICBjb25zdCBkeiA9IHRhcmdldC50YXJnZXQueiAtIHN6O1xuICAgICAgICBjb25zdCBkaXN0ID0gTWF0aC5oeXBvdChkeCwgZHopIHx8IDE7XG4gICAgICAgIC8vIENsYW1wIHNob3Qgc3RyaWN0bHkgd2l0aGluIHRoZSBcdTAwQjE0NVx1MDBCMCBicm9hZHNpZGUgc2VjdG9yXG4gICAgICAgIGNvbnN0IGRvdCA9IChkeCAqIGJlYW1YICsgZHogKiBiZWFtWikgLyBkaXN0O1xuICAgICAgICBpZiAoZG90ID49IENPU180NSAtIDAuMDQpIHtcbiAgICAgICAgICBkaXJYID0gZHggLyBkaXN0O1xuICAgICAgICAgIGRpclogPSBkeiAvIGRpc3Q7XG4gICAgICAgICAgZmxpZ2h0VGltZSA9IE1hdGgubWF4KDAuMiwgTWF0aC5taW4oMS4yNSwgZGlzdCAvIHNwZWVkKSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgdnggPSBkaXJYICogc3BlZWQ7XG4gICAgICBjb25zdCB2eiA9IGRpclogKiBzcGVlZDtcbiAgICAgIGNvbnN0IHZ5ID0gMC41ICogZ3Jhdml0eSAqIGZsaWdodFRpbWU7XG5cbiAgICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgdGhpcy5iYWxsR2VvLFxuICAgICAgICBpc1RDcm9zcyA/IHRoaXMudENyb3NzQmFsbE1hdCA6IHRoaXMucGxheWVyQmFsbE1hdCxcbiAgICAgICk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldChzeCwgc3ksIHN6KTtcbiAgICAgIGlmIChpc1RDcm9zcykgbWVzaC5zY2FsZS5zZXRTY2FsYXIoMS4yMik7XG4gICAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcblxuICAgICAgdGhpcy5wcm9qZWN0aWxlcy5wdXNoKHtcbiAgICAgICAgbWVzaCxcbiAgICAgICAgeDogc3gsXG4gICAgICAgIHk6IHN5LFxuICAgICAgICB6OiBzeixcbiAgICAgICAgdngsXG4gICAgICAgIHZ5LFxuICAgICAgICB2eixcbiAgICAgICAgb3JpZ2luWDogdGhpcy5wbGF5ZXJYLFxuICAgICAgICBvcmlnaW5aOiB0aGlzLnBsYXllclosXG4gICAgICAgIGZyb21QbGF5ZXI6IHRydWUsXG4gICAgICAgIGFsbG93VENyb3NzOiB0cnVlLFxuICAgICAgICBkYW1hZ2U6IDEsXG4gICAgICAgIGlzVENyb3NzLFxuICAgICAgICBsaWZlOiBQTEFZRVJfUFJPSkVDVElMRV9MSUZFLFxuICAgICAgfSk7XG5cbiAgICAgIHRoaXMuc3Bhd25CdXJzdChzeCArIGJlYW1YICogMC4zNSwgc3ksIHN6ICsgYmVhbVogKiAwLjM1LCAxLCAnZmxhc2gnKTtcbiAgICB9XG4gIH1cblxuICAvKipcbiAgICogRmlyZXMgYm93LWNoYXNlciBzaGVsbHMgZm9yd2FyZCAoXHUwMEIxMjVcdTAwQjAgYWltIGFzc2lzdCwgbW9kZXN0IGRhbWFnZSwgaW5kZXBlbmRlbnQgb2YgY2FtZXJhKS5cbiAgICogQWx3YXlzIGxhdW5jaGVzIHZpc2libGUgY2Fubm9uYmFsbHMgZXZlbiB3aGVuIGRyeS1maXJpbmcuXG4gICAqL1xuICBwcml2YXRlIGZpcmVQbGF5ZXJGcm9udFNhbHZvKHRhcmdldDogVGFyZ2V0TG9ja0luZm8gfCBudWxsKTogdm9pZCB7XG4gICAgY29uc3QgZndkID0gZm9yd2FyZFZlYyh0aGlzLnBsYXllcllhdyk7XG4gICAgY29uc3QgciA9IHJpZ2h0VmVjKHRoaXMucGxheWVyWWF3KTtcbiAgICBjb25zdCBzcGVlZCA9IFBMQVlFUl9GUk9OVF9TUEVFRDtcbiAgICBjb25zdCBncmF2aXR5ID0gMjIuMDtcblxuICAgIGZvciAoY29uc3Qgc2lkZU9mZnNldCBvZiBbLTAuNjUsIDAuNjVdKSB7XG4gICAgICBjb25zdCBzeCA9IHRoaXMucGxheWVyWCArIGZ3ZC54ICogMi40ICsgci54ICogc2lkZU9mZnNldDtcbiAgICAgIGNvbnN0IHN5ID0gMS4zNTtcbiAgICAgIGNvbnN0IHN6ID0gdGhpcy5wbGF5ZXJaICsgZndkLnogKiAyLjQgKyByLnogKiBzaWRlT2Zmc2V0O1xuXG4gICAgICBsZXQgZGlyWCA9IGZ3ZC54O1xuICAgICAgbGV0IGRpclogPSBmd2QuejtcbiAgICAgIC8vIDEuM3ggZHJ5LWZpcmUgcmFuZ2UgKH40Ni4zdSBmcm9tIHNoaXAgY2VudGVyKVxuICAgICAgbGV0IGZsaWdodFRpbWUgPSAwLjc0O1xuXG4gICAgICBpZiAodGFyZ2V0KSB7XG4gICAgICAgIGNvbnN0IGR4ID0gdGFyZ2V0LnRhcmdldC54IC0gc3g7XG4gICAgICAgIGNvbnN0IGR6ID0gdGFyZ2V0LnRhcmdldC56IC0gc3o7XG4gICAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeikgfHwgMTtcbiAgICAgICAgY29uc3QgZG90ID0gKGR4ICogZndkLnggKyBkeiAqIGZ3ZC56KSAvIGRpc3Q7XG4gICAgICAgIGlmIChkb3QgPj0gQ09TXzI1IC0gMC4wMykge1xuICAgICAgICAgIGRpclggPSBkeCAvIGRpc3Q7XG4gICAgICAgICAgZGlyWiA9IGR6IC8gZGlzdDtcbiAgICAgICAgICBmbGlnaHRUaW1lID0gTWF0aC5tYXgoMC4yLCBNYXRoLm1pbigxLjI1LCBkaXN0IC8gc3BlZWQpKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjb25zdCB2eCA9IGRpclggKiBzcGVlZDtcbiAgICAgIGNvbnN0IHZ6ID0gZGlyWiAqIHNwZWVkO1xuICAgICAgY29uc3QgdnkgPSAwLjUgKiBncmF2aXR5ICogZmxpZ2h0VGltZTtcblxuICAgICAgY29uc3QgbWVzaCA9IG5ldyBUSFJFRS5NZXNoKHRoaXMuYmFsbEdlbywgdGhpcy5wbGF5ZXJCYWxsTWF0KTtcbiAgICAgIG1lc2gucG9zaXRpb24uc2V0KHN4LCBzeSwgc3opO1xuICAgICAgbWVzaC5zY2FsZS5zZXRTY2FsYXIoMC44OCk7XG4gICAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcblxuICAgICAgdGhpcy5wcm9qZWN0aWxlcy5wdXNoKHtcbiAgICAgICAgbWVzaCxcbiAgICAgICAgeDogc3gsXG4gICAgICAgIHk6IHN5LFxuICAgICAgICB6OiBzeixcbiAgICAgICAgdngsXG4gICAgICAgIHZ5LFxuICAgICAgICB2eixcbiAgICAgICAgb3JpZ2luWDogdGhpcy5wbGF5ZXJYLFxuICAgICAgICBvcmlnaW5aOiB0aGlzLnBsYXllclosXG4gICAgICAgIGZyb21QbGF5ZXI6IHRydWUsXG4gICAgICAgIGFsbG93VENyb3NzOiBmYWxzZSxcbiAgICAgICAgZGFtYWdlOiAwLjUsXG4gICAgICAgIGlzVENyb3NzOiBmYWxzZSxcbiAgICAgICAgbGlmZTogUExBWUVSX1BST0pFQ1RJTEVfTElGRSxcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnNwYXduQnVyc3Qoc3ggKyBmd2QueCAqIDAuMzUsIHN5LCBzeiArIGZ3ZC56ICogMC4zNSwgMSwgJ2ZsYXNoJyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVTcGF3bmVycyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZWxhcHNlZCA9IEJBVFRMRV9EVVJBVElPTiAtIHRoaXMudGltZUxlZnQ7XG4gICAgY29uc3QgYWN0aXZlUmVndWxhcnMgPSB0aGlzLmVuZW1pZXMuZmlsdGVyKChlKSA9PiAhZS5pc0ZsYWdzaGlwICYmICFlLnNpbmtpbmcpLmxlbmd0aDtcblxuICAgIC8vIFdhdmUgcGFjaW5nOiAxdjEgcHJhY3RpY2UgZm9yIGZpcnN0IDE4cyAtPiBncmFkdWFsIHJlaW5mb3JjZW1lbnRzIC0+IHR3aW4gYm9zcyBmb2N1cyBpbiBsYXN0IDI1c1xuICAgIGxldCBtYXhSZWd1bGFycyA9IDE7XG4gICAgbGV0IHNwYXduRGVsYXkgPSAyLjg7XG4gICAgaWYgKHRoaXMuYm9zc2VzU3Bhd25lZCkge1xuICAgICAgbWF4UmVndWxhcnMgPSAxO1xuICAgICAgc3Bhd25EZWxheSA9IDcuNTtcbiAgICB9IGVsc2UgaWYgKGVsYXBzZWQgPj0gNDApIHtcbiAgICAgIG1heFJlZ3VsYXJzID0gNDtcbiAgICAgIHNwYXduRGVsYXkgPSAyLjY7XG4gICAgfSBlbHNlIGlmIChlbGFwc2VkID49IDE4KSB7XG4gICAgICBtYXhSZWd1bGFycyA9IDIgKyAoZWxhcHNlZCA+PSAzMCA/IDEgOiAwKTtcbiAgICAgIHNwYXduRGVsYXkgPSAzLjI7XG4gICAgfVxuXG4gICAgdGhpcy5lbmVteVNwYXduVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuZW5lbXlTcGF3blRpbWVyIDw9IDAgJiYgYWN0aXZlUmVndWxhcnMgPCBtYXhSZWd1bGFycykge1xuICAgICAgdGhpcy5lbmVteVNwYXduVGltZXIgPSBzcGF3bkRlbGF5O1xuICAgICAgY29uc3Qgc3Bhd25EaXN0ID0gZWxhcHNlZCA8IDE4ID8gMzAgKyBNYXRoLnJhbmRvbSgpICogOCA6IDM4ICsgTWF0aC5yYW5kb20oKSAqIDE0O1xuICAgICAgY29uc3QgcmVsQW5nbGUgPSAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIE1hdGguUEkgKiAwLjg1O1xuICAgICAgdGhpcy5zcGF3bkVuZW15U2hpcChmYWxzZSwgc3Bhd25EaXN0LCByZWxBbmdsZSk7XG4gICAgfVxuXG4gICAgLy8gT2NjYXNpb25hbCBmbG9hdGluZyBib251cyB0cmVhc3VyZSBjaGVzdHMgYXJvdW5kIHRoZSBvcGVuIHNlYVxuICAgIHRoaXMuY2hlc3RTcGF3blRpbWVyIC09IGR0O1xuICAgIGlmICh0aGlzLmNoZXN0U3Bhd25UaW1lciA8PSAwICYmIHRoaXMuY2hlc3RzLmxlbmd0aCA8IDQpIHtcbiAgICAgIHRoaXMuY2hlc3RTcGF3blRpbWVyID0gNi44O1xuICAgICAgY29uc3QgYW5nID0gdGhpcy5wbGF5ZXJZYXcgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIDEuNDtcbiAgICAgIGNvbnN0IGZ3ZCA9IGZvcndhcmRWZWMoYW5nKTtcbiAgICAgIGNvbnN0IGRpc3QgPSAyNCArIE1hdGgucmFuZG9tKCkgKiAxNDtcbiAgICAgIHRoaXMuc3Bhd25UcmVhc3VyZUNoZXN0KHRoaXMucGxheWVyWCArIGZ3ZC54ICogZGlzdCwgdGhpcy5wbGF5ZXJaICsgZndkLnogKiBkaXN0KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduRW5lbXlTaGlwKGlzRmxhZ3NoaXA6IGJvb2xlYW4sIGRpc3RhbmNlOiBudW1iZXIsIHJlbEFuZ2xlRnJvbVBsYXllckJvdzogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zcGF3bkVuZW15U2hpcEF0V29ybGRIZWFkaW5nKGlzRmxhZ3NoaXAsIGRpc3RhbmNlLCB3cmFwQW5nbGUodGhpcy5wbGF5ZXJZYXcgKyByZWxBbmdsZUZyb21QbGF5ZXJCb3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25FbmVteVNoaXBBdFdvcmxkSGVhZGluZyhpc0ZsYWdzaGlwOiBib29sZWFuLCBkaXN0YW5jZTogbnVtYmVyLCB3b3JsZEhlYWRpbmc6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGRpciA9IGZvcndhcmRWZWMod29ybGRIZWFkaW5nKTtcbiAgICBjb25zdCBzeCA9IHRoaXMucGxheWVyWCArIGRpci54ICogZGlzdGFuY2U7XG4gICAgY29uc3Qgc3ogPSB0aGlzLnBsYXllclogKyBkaXIueiAqIGRpc3RhbmNlO1xuXG4gICAgLy8gRmFjZSByb3VnaGx5IHBlcnBlbmRpY3VsYXIvdG93YXJkIHBsYXllciBmb3IgZW5nYWdpbmcgYnJvYWRzaWRlIGR1ZWxcbiAgICBjb25zdCBhbmdsZVRvUGxheWVyID0gTWF0aC5hdGFuMigtKHRoaXMucGxheWVyWCAtIHN4KSwgLSh0aGlzLnBsYXllclogLSBzeikpO1xuICAgIGNvbnN0IG9yYml0RGlyOiAtMSB8IDEgPSBNYXRoLnJhbmRvbSgpIDwgMC41ID8gLTEgOiAxO1xuICAgIGNvbnN0IGluaXRpYWxZYXcgPSB3cmFwQW5nbGUoYW5nbGVUb1BsYXllciArIG9yYml0RGlyICogMC41NSk7XG5cbiAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGNvbnN0IG1vZGVsID0gdGhpcy53b3JsZC5jbG9uZU1vZGVsKGlzRmxhZ3NoaXAgPyAnYm9zc19mbGFnc2hpcCcgOiAnZW5lbXlfc2hpcCcpO1xuICAgIG1vZGVsLnJvdGF0aW9uLnkgPSBNYXRoLlBJOyAvLyBhbGlnbiBib3cgdG8gLVpcbiAgICBncm91cC5hZGQobW9kZWwpO1xuICAgIGdyb3VwLnBvc2l0aW9uLnNldChzeCwgMCwgc3opO1xuICAgIGdyb3VwLnJvdGF0aW9uLnkgPSBpbml0aWFsWWF3O1xuICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKGdyb3VwKTtcblxuICAgIHRoaXMuZW5lbWllcy5wdXNoKHtcbiAgICAgIGlkOiB0aGlzLm5leHRTaGlwSWQrKyxcbiAgICAgIGlzRmxhZ3NoaXAsXG4gICAgICBncm91cCxcbiAgICAgIHg6IHN4LFxuICAgICAgejogc3osXG4gICAgICB5YXc6IGluaXRpYWxZYXcsXG4gICAgICBzcGVlZDogaXNGbGFnc2hpcCA/IDEwLjIgOiAxMS4yICsgTWF0aC5yYW5kb20oKSAqIDIuNCxcbiAgICAgIHR1cm5SYXRlOiBpc0ZsYWdzaGlwID8gMC42MiA6IDAuODgsXG4gICAgICBvcmJpdERpcixcbiAgICAgIHByZWZlcnJlZFJhbmdlOiBpc0ZsYWdzaGlwID8gMjIuMCA6IDE2LjUgKyBNYXRoLnJhbmRvbSgpICogNS4wLFxuICAgICAgaHA6IGlzRmxhZ3NoaXAgPyBGTEFHU0hJUF9NQVhfSFAgOiA0LFxuICAgICAgbWF4SHA6IGlzRmxhZ3NoaXAgPyBGTEFHU0hJUF9NQVhfSFAgOiA0LFxuICAgICAgZmlyZUNvb2xkb3duOiBpc0ZsYWdzaGlwID8gMS44IDogMS42ICsgTWF0aC5yYW5kb20oKSAqIDEuMixcbiAgICAgIHNpbmtpbmc6IGZhbHNlLFxuICAgICAgc2lua1RpbWU6IDAsXG4gICAgICBoaXRGbGFzaDogMCxcbiAgICAgIHBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICByYWRpdXM6IGlzRmxhZ3NoaXAgPyA0LjggOiAyLjksXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduS3Jha2VuQm9zcyhkaXN0YW5jZTogbnVtYmVyLCB3b3JsZEhlYWRpbmc6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGRpciA9IGZvcndhcmRWZWMod29ybGRIZWFkaW5nKTtcbiAgICBjb25zdCBreCA9IHRoaXMucGxheWVyWCArIGRpci54ICogZGlzdGFuY2U7XG4gICAgY29uc3Qga3ogPSB0aGlzLnBsYXllclogKyBkaXIueiAqIGRpc3RhbmNlO1xuXG4gICAgLy8gVmVyaWZpZWQgZnJvbSBib3NzX2tyYWtlbi5nbGI6IEtyYWtlbkV5ZSAmIEtyYWtlblB1cGlsIHNpdCBhdCBsb2NhbCAtWiAoLTIuMDQuLi0xLjI2KS5cbiAgICAvLyBTZXR0aW5nIHJvdGF0aW9uLnkgPSBhdGFuMigtKHBsYXllclggLSBreCksIC0ocGxheWVyWiAtIGt6KSkgYWxpZ25zIGxvY2FsIC1aIGRpcmVjdGx5IGF0IHRoZSBwbGF5ZXIgc2hpcCFcbiAgICBjb25zdCB5YXdUb1BsYXllciA9IE1hdGguYXRhbjIoLSh0aGlzLnBsYXllclggLSBreCksIC0odGhpcy5wbGF5ZXJaIC0ga3opKTtcblxuICAgIGNvbnN0IGdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgLy8gSW5uZXIgdmlzdWFsIGdyb3VwIGFwcGxpZXMgYSBwZXJtYW5lbnQgMTgwXHUwMEIwIChNYXRoLlBJKSBZLWF4aXMgZmxpcCByZWxhdGl2ZSB0byB0aGUgcm9vdCB0cmFja2luZyB5YXdcbiAgICAvLyBzbyBwZXItZnJhbWUgdXBkYXRlcyB0byBncm91cC5yb3RhdGlvbi55IG5ldmVyIG92ZXJ3cml0ZSB0aGUgbW9kZWwncyBmb3J3YXJkIG9yaWVudGF0aW9uLlxuICAgIGNvbnN0IHZpc3VhbEdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgdmlzdWFsR3JvdXAucm90YXRpb24ueSA9IE1hdGguUEk7XG4gICAgY29uc3QgbW9kZWwgPSB0aGlzLndvcmxkLmNsb25lTW9kZWwoJ2Jvc3Nfa3Jha2VuJyk7XG4gICAgbW9kZWwuc2NhbGUuc2V0U2NhbGFyKDEuMjUpO1xuICAgIG1vZGVsLnBvc2l0aW9uLnNldCgwLCAwLjQ1LCAwKTtcbiAgICB2aXN1YWxHcm91cC5hZGQobW9kZWwpO1xuICAgIGdyb3VwLmFkZCh2aXN1YWxHcm91cCk7XG5cbiAgICAvLyBQcm90cnVkaW5nIHllbGxvdyBleWVzIHdpdGggYmxhY2sgcHVwaWxzIG9uIHRoZSBwbGF5ZXItZmFjaW5nICgtWikgaGVhZCBzdXJmYWNlXG4gICAgY29uc3QgZXllcyA9IGNyZWF0ZUtyYWtlbkV5ZXNSaWcoKTtcbiAgICBncm91cC5hZGQoZXllcyk7XG5cbiAgICBjb25zdCB0ZW50YWNsZXMgPSBjcmVhdGVLcmFrZW5UZW50YWNsZXNSaWcoKTtcbiAgICB0ZW50YWNsZXMuZ3JvdXAuc2NhbGUuc2V0U2NhbGFyKDEuMDUpO1xuICAgIHRlbnRhY2xlcy5ncm91cC5wb3NpdGlvbi5zZXQoMCwgMC4yNSwgMCk7XG4gICAgZ3JvdXAuYWRkKHRlbnRhY2xlcy5ncm91cCk7XG5cbiAgICBncm91cC5wb3NpdGlvbi5zZXQoa3gsIDAuNDUsIGt6KTtcbiAgICBncm91cC5yb3RhdGlvbi55ID0geWF3VG9QbGF5ZXI7XG4gICAgdGhpcy53b3JsZC5zY2VuZS5hZGQoZ3JvdXApO1xuXG4gICAgdGhpcy5rcmFrZW4gPSB7XG4gICAgICBncm91cCxcbiAgICAgIG1vZGVsLFxuICAgICAgYXJtczogdGVudGFjbGVzLmFybXMsXG4gICAgICB4OiBreCxcbiAgICAgIHo6IGt6LFxuICAgICAgeWF3OiB5YXdUb1BsYXllcixcbiAgICAgIGhwOiBLUkFLRU5fTUFYX0hQLFxuICAgICAgbWF4SHA6IEtSQUtFTl9NQVhfSFAsXG4gICAgICByYWRpdXM6IDUuNSxcbiAgICAgIGF0dGFja0Nvb2xkb3duOiAyLjIsXG4gICAgICBzbGFtQW5pbVRpbWVyOiAwLFxuICAgICAgc2lua2luZzogZmFsc2UsXG4gICAgICBzaW5rVGltZTogMCxcbiAgICAgIGhpdEZsYXNoOiAwLFxuICAgICAgc3BsYXNoVGltZXI6IDAuMixcbiAgICAgIHRlbGVncmFwaDogbnVsbCxcbiAgICB9O1xuXG4gICAgdGhpcy5zcGF3bkJ1cnN0KGt4LCAxLjAsIGt6LCAxMCwgJ3NwbGFzaCcpO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkJvc3NGaW5hbGUoKTogdm9pZCB7XG4gICAgdGhpcy5ib3NzZXNTcGF3bmVkID0gdHJ1ZTtcbiAgICB0aGlzLmJhbm5lclRleHQgPSAnXHU4QjY2XHU1ODMxXHVGRjAxIFx1NjU3NVx1NjVEN1x1ODI2Nlx1RkYwNlx1NURFOFx1NTkyN1x1MzBBRlx1MzBFOVx1MzBGQ1x1MzBCMVx1MzBGM1x1MzA0Q1x1NTFGQVx1NzNGRVx1RkYwMSc7XG4gICAgdGhpcy5iYW5uZXJUaW1lciA9IDQuNTtcblxuICAgIC8vIFNwYXduIEJPVEggYm9zc2VzIHdpdGhpbiBjdXJyZW50IGNhbWVyYSBGT1YgYW5kIGNhbm5vbiByYW5nZSwgY2xlYXJseSBzZXBhcmF0ZWQgbGVmdCAmIHJpZ2h0XG4gICAgY29uc3QgY2FtV29ybGRZYXcgPSB3cmFwQW5nbGUodGhpcy5wbGF5ZXJZYXcgKyB0aGlzLmNhbVJlbFlhdyk7XG4gICAgdGhpcy5zcGF3bkVuZW15U2hpcEF0V29ybGRIZWFkaW5nKHRydWUsIDI4LjAsIHdyYXBBbmdsZShjYW1Xb3JsZFlhdyArIDAuMjUpKTtcbiAgICB0aGlzLnNwYXduS3Jha2VuQm9zcygyNy4wLCB3cmFwQW5nbGUoY2FtV29ybGRZYXcgLSAwLjI2KSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduVHJlYXN1cmVDaGVzdCh4OiBudW1iZXIsIHo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1lc2ggPSB0aGlzLndvcmxkLmNsb25lTW9kZWwoJ3RyZWFzdXJlX2NoZXN0Jyk7XG4gICAgbWVzaC5zY2FsZS5zZXRTY2FsYXIoMS40KTtcbiAgICBtZXNoLnBvc2l0aW9uLnNldCh4LCAwLjI1LCB6KTtcbiAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcbiAgICB0aGlzLmNoZXN0cy5wdXNoKHtcbiAgICAgIG1lc2gsXG4gICAgICB4LFxuICAgICAgeixcbiAgICAgIGJvYlBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICBsaWZlOiAyNC4wLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVFbmVtaWVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gdGhpcy5lbmVtaWVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBlID0gdGhpcy5lbmVtaWVzW2ldO1xuICAgICAgaWYgKGUuc2lua2luZykge1xuICAgICAgICBlLnNpbmtUaW1lICs9IGR0O1xuICAgICAgICBlLmdyb3VwLnBvc2l0aW9uLnkgLT0gZHQgKiAoZS5pc0ZsYWdzaGlwID8gMy4yIDogMy44KTtcbiAgICAgICAgZS5ncm91cC5yb3RhdGlvbi56ICs9IGR0ICogMS4yNSAqIGUub3JiaXREaXI7XG4gICAgICAgIGUuZ3JvdXAucm90YXRpb24ueCArPSBkdCAqIDAuNTU7XG4gICAgICAgIGlmIChlLmlzRmxhZ3NoaXAgJiYgTWF0aC5yYW5kb20oKSA8IDAuMzUpIHtcbiAgICAgICAgICB0aGlzLnNwYXduQnVyc3QoXG4gICAgICAgICAgICBlLnggKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIDMuMixcbiAgICAgICAgICAgIDEuNCxcbiAgICAgICAgICAgIGUueiArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogMy4yLFxuICAgICAgICAgICAgMixcbiAgICAgICAgICAgICdmaXJlJyxcbiAgICAgICAgICApO1xuICAgICAgICB9XG4gICAgICAgIGlmIChlLnNpbmtUaW1lID4gKGUuaXNGbGFnc2hpcCA/IDIuMiA6IDEuMzUpKSB7XG4gICAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoZS5ncm91cCk7XG4gICAgICAgICAgdGhpcy5lbmVtaWVzLnNwbGljZShpLCAxKTtcbiAgICAgICAgfVxuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgLy8gVGFjdGljYWwgQUk6IG1hbmV1dmVyIHRvIHByZXNlbnQgYnJvYWRzaWRlIHRvIHBsYXllciBhdCBwcmVmZXJyZWRSYW5nZVxuICAgICAgY29uc3QgZHhQID0gdGhpcy5wbGF5ZXJYIC0gZS54O1xuICAgICAgY29uc3QgZHpQID0gdGhpcy5wbGF5ZXJaIC0gZS56O1xuICAgICAgY29uc3QgZGlzdFAgPSBNYXRoLmh5cG90KGR4UCwgZHpQKSB8fCAxO1xuICAgICAgY29uc3QgYW5nbGVUb1BsYXllciA9IE1hdGguYXRhbjIoLWR4UCwgLWR6UCk7XG5cbiAgICAgIC8vIEJsZW5kIHJhZGlhbCBhcHByb2FjaC9yZXRyZWF0IHdpdGggcGVycGVuZGljdWxhciBicm9hZHNpZGUgb3JiaXRcbiAgICAgIGxldCByYWRpYWxCaWFzID0gMDtcbiAgICAgIGlmIChkaXN0UCA+IGUucHJlZmVycmVkUmFuZ2UgKyA1KSB7XG4gICAgICAgIHJhZGlhbEJpYXMgPSAwLjcyOyAvLyB0dXJuIGlud2FyZCB0byBjbG9zZSBkaXN0YW5jZVxuICAgICAgfSBlbHNlIGlmIChkaXN0UCA8IGUucHJlZmVycmVkUmFuZ2UgLSA0LjUpIHtcbiAgICAgICAgcmFkaWFsQmlhcyA9IC0wLjU1OyAvLyB0dXJuIHNsaWdodGx5IG91dHdhcmQgdG8ga2VlcCBicm9hZHNpZGUgcm9vbVxuICAgICAgfVxuICAgICAgY29uc3QgZGVzaXJlZFlhdyA9IHdyYXBBbmdsZShcbiAgICAgICAgYW5nbGVUb1BsYXllciArIGUub3JiaXREaXIgKiAoTWF0aC5QSSAqIDAuNSAtIHJhZGlhbEJpYXMpLFxuICAgICAgKTtcblxuICAgICAgbGV0IGRlbHRhWWF3ID0gd3JhcEFuZ2xlKGRlc2lyZWRZYXcgLSBlLnlhdyk7XG4gICAgICBjb25zdCBtYXhUdXJuID0gZS50dXJuUmF0ZSAqIGR0O1xuICAgICAgaWYgKGRlbHRhWWF3ID4gbWF4VHVybikgZGVsdGFZYXcgPSBtYXhUdXJuO1xuICAgICAgaWYgKGRlbHRhWWF3IDwgLW1heFR1cm4pIGRlbHRhWWF3ID0gLW1heFR1cm47XG4gICAgICBlLnlhdyA9IHdyYXBBbmdsZShlLnlhdyArIGRlbHRhWWF3KTtcblxuICAgICAgY29uc3QgZndkID0gZm9yd2FyZFZlYyhlLnlhdyk7XG4gICAgICBlLnggKz0gZndkLnggKiBlLnNwZWVkICogZHQ7XG4gICAgICBlLnogKz0gZndkLnogKiBlLnNwZWVkICogZHQ7XG5cbiAgICAgIC8vIFNvZnQgaHVsbCBzZXBhcmF0aW9uIGZyb20gb3RoZXIgZW5lbWllcyAobmV2ZXIgZGVhbHMgcmFtbWluZyBkYW1hZ2UpXG4gICAgICBmb3IgKGxldCBqID0gMDsgaiA8IHRoaXMuZW5lbWllcy5sZW5ndGg7IGorKykge1xuICAgICAgICBpZiAoaSA9PT0gaiB8fCB0aGlzLmVuZW1pZXNbal0uc2lua2luZykgY29udGludWU7XG4gICAgICAgIGNvbnN0IG90aGVyID0gdGhpcy5lbmVtaWVzW2pdO1xuICAgICAgICBjb25zdCBzeCA9IGUueCAtIG90aGVyLng7XG4gICAgICAgIGNvbnN0IHN6ID0gZS56IC0gb3RoZXIuejtcbiAgICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3Qoc3gsIHN6KTtcbiAgICAgICAgY29uc3QgbWluU2VwID0gZS5yYWRpdXMgKyBvdGhlci5yYWRpdXMgKyAzLjA7XG4gICAgICAgIGlmIChkID4gMC4wMSAmJiBkIDwgbWluU2VwKSB7XG4gICAgICAgICAgY29uc3QgcHVzaCA9IChtaW5TZXAgLSBkKSAqIDIuNSAqIGR0O1xuICAgICAgICAgIGUueCArPSAoc3ggLyBkKSAqIHB1c2g7XG4gICAgICAgICAgZS56ICs9IChzeiAvIGQpICogcHVzaDtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBTb2Z0IGh1bGwgc2VwYXJhdGlvbiBmcm9tIHBsYXllciAoWkVSTyByYW1taW5nIGRhbWFnZSEpXG4gICAgICBjb25zdCBweERpZmYgPSBlLnggLSB0aGlzLnBsYXllclg7XG4gICAgICBjb25zdCBwekRpZmYgPSBlLnogLSB0aGlzLnBsYXllclo7XG4gICAgICBjb25zdCBwRGlzdCA9IE1hdGguaHlwb3QocHhEaWZmLCBwekRpZmYpO1xuICAgICAgY29uc3QgbWluUGxheWVyU2VwID0gZS5yYWRpdXMgKyAzLjA7XG4gICAgICBpZiAocERpc3QgPiAwLjAxICYmIHBEaXN0IDwgbWluUGxheWVyU2VwKSB7XG4gICAgICAgIGNvbnN0IHB1c2ggPSAobWluUGxheWVyU2VwIC0gcERpc3QpICogNC4wICogZHQ7XG4gICAgICAgIGUueCArPSAocHhEaWZmIC8gcERpc3QpICogcHVzaDtcbiAgICAgICAgZS56ICs9IChwekRpZmYgLyBwRGlzdCkgKiBwdXNoO1xuICAgICAgfVxuXG4gICAgICBlLmdyb3VwLnBvc2l0aW9uLnNldChlLngsIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDIuOCArIGUucGhhc2UpICogMC4xNiwgZS56KTtcbiAgICAgIGUuZ3JvdXAucm90YXRpb24uc2V0KFxuICAgICAgICBNYXRoLnNpbih0aGlzLnNpbVRpbWUgKiAyLjAgKyBlLnBoYXNlKSAqIDAuMDM1LFxuICAgICAgICBlLnlhdyxcbiAgICAgICAgLWRlbHRhWWF3ICogMy41ICsgTWF0aC5jb3ModGhpcy5zaW1UaW1lICogMi4yICsgZS5waGFzZSkgKiAwLjA0LFxuICAgICAgKTtcblxuICAgICAgaWYgKGUuaGl0Rmxhc2ggPiAwKSB7XG4gICAgICAgIGUuaGl0Rmxhc2ggLT0gZHQ7XG4gICAgICAgIGUuZ3JvdXAuc2NhbGUuc2V0U2NhbGFyKDEuMCArIGUuaGl0Rmxhc2ggKiAoZS5pc0ZsYWdzaGlwID8gMC4xNiA6IDAuMzUpKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGUuZ3JvdXAuc2NhbGUuc2V0U2NhbGFyKDEuMCk7XG4gICAgICB9XG5cbiAgICAgIC8vIEJyb2Fkc2lkZSBmaXJpbmcgY2hlY2s6IGVuZW15IGNhbiBPTkxZIGZpcmUgd2hlbiBwbGF5ZXIgaXMgd2l0aGluIGl0cyBcdTAwQjE0NVx1MDBCMCBwb3J0IG9yIHN0YXJib2FyZCBhcmMhXG4gICAgICBlLmZpcmVDb29sZG93biAtPSBkdDtcbiAgICAgIGNvbnN0IHJhbmdlID0gZS5pc0ZsYWdzaGlwID8gRkxBR1NISVBfQ0FOTk9OX1JBTkdFIDogRU5FTVlfQ0FOTk9OX1JBTkdFO1xuICAgICAgaWYgKGUuZmlyZUNvb2xkb3duIDw9IDAgJiYgZGlzdFAgPD0gcmFuZ2UgJiYgZGlzdFAgPj0gNC4wKSB7XG4gICAgICAgIGNvbnN0IHIgPSByaWdodFZlYyhlLnlhdyk7XG4gICAgICAgIGNvbnN0IGRvdFJpZ2h0ID0gKGR4UCAqIHIueCArIGR6UCAqIHIueikgLyBkaXN0UDtcbiAgICAgICAgaWYgKE1hdGguYWJzKGRvdFJpZ2h0KSA+PSBDT1NfNDUpIHtcbiAgICAgICAgICBjb25zdCBmaXJpbmdTaWRlOiAtMSB8IDEgPSBkb3RSaWdodCA+PSAwID8gMSA6IC0xO1xuICAgICAgICAgIHRoaXMuc3RhcnRFbmVteVRlbGVncmFwaChlLCBmaXJpbmdTaWRlKTtcbiAgICAgICAgICBlLmZpcmVDb29sZG93biA9IGUuaXNGbGFnc2hpcCA/IDIuNTUgOiAyLjg1ICsgTWF0aC5yYW5kb20oKSAqIDEuMTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRFbmVteVRlbGVncmFwaChlOiBTaGlwVW5pdCwgc2lkZTogLTEgfCAxKTogdm9pZCB7XG4gICAgY29uc3QgciA9IHJpZ2h0VmVjKGUueWF3KTtcbiAgICBjb25zdCBiZWFtT2Zmc2V0ID0gZS5pc0ZsYWdzaGlwID8gMi42IDogMS41O1xuICAgIGNvbnN0IG9yaWdpblggPSBlLnggKyByLnggKiBzaWRlICogYmVhbU9mZnNldDtcbiAgICBjb25zdCBvcmlnaW5aID0gZS56ICsgci56ICogc2lkZSAqIGJlYW1PZmZzZXQ7XG5cbiAgICAvLyBMb2NrIHRhcmdldCBwb2ludCBvbiB0aGUgd2F0ZXIgc3VyZmFjZSAobm9uLWhvbWluZyEpXG4gICAgY29uc3QgdGFyZ2V0WCA9IHRoaXMucGxheWVyWDtcbiAgICBjb25zdCB0YXJnZXRaID0gdGhpcy5wbGF5ZXJaO1xuICAgIGNvbnN0IGR4ID0gdGFyZ2V0WCAtIG9yaWdpblg7XG4gICAgY29uc3QgZHogPSB0YXJnZXRaIC0gb3JpZ2luWjtcbiAgICBjb25zdCBsZW5ndGggPSBNYXRoLm1heCg2LjAsIE1hdGgubWluKGUuaXNGbGFnc2hpcCA/IEZMQUdTSElQX0NBTk5PTl9SQU5HRSA6IEVORU1ZX0NBTk5PTl9SQU5HRSwgTWF0aC5oeXBvdChkeCwgZHopKSk7XG4gICAgY29uc3QgaGFsZldpZHRoID0gZS5pc0ZsYWdzaGlwID8gMy40IDogMi4zO1xuXG4gICAgY29uc3QgeyBncm91cCwgZmlsbE1lc2ggfSA9IGNyZWF0ZUVuZW15VGVsZWdyYXBoTWVzaChsZW5ndGgsIGhhbGZXaWR0aCk7XG4gICAgZ3JvdXAucG9zaXRpb24uc2V0KG9yaWdpblgsIDAsIG9yaWdpblopO1xuICAgIC8vIFRlbGVncmFwaCBsb2NhbCArWiBwb2ludHMgYWxvbmcgKGR4LCBkeilcbiAgICBncm91cC5yb3RhdGlvbi55ID0gTWF0aC5hdGFuMihkeCwgZHopO1xuICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKGdyb3VwKTtcblxuICAgIHRoaXMudGVsZWdyYXBocy5wdXNoKHtcbiAgICAgIHNoaXBJZDogZS5pZCxcbiAgICAgIGdyb3VwLFxuICAgICAgZmlsbE1lc2gsXG4gICAgICBvcmlnaW5YLFxuICAgICAgb3JpZ2luWixcbiAgICAgIHRhcmdldFg6IG9yaWdpblggKyAoZHggLyAoTWF0aC5oeXBvdChkeCwgZHopIHx8IDEpKSAqIGxlbmd0aCxcbiAgICAgIHRhcmdldFo6IG9yaWdpblogKyAoZHogLyAoTWF0aC5oeXBvdChkeCwgZHopIHx8IDEpKSAqIGxlbmd0aCxcbiAgICAgIGVsYXBzZWQ6IDAsXG4gICAgICBkdXJhdGlvbjogZS5pc0ZsYWdzaGlwID8gMC45NSA6IDAuODUsXG4gICAgICBzYWx2b0NvdW50OiBlLmlzRmxhZ3NoaXAgPyA0IDogMixcbiAgICAgIGlzRmxhZ3NoaXA6IGUuaXNGbGFnc2hpcCxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlVGVsZWdyYXBocyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMudGVsZWdyYXBocy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgdCA9IHRoaXMudGVsZWdyYXBoc1tpXTtcbiAgICAgIHQuZWxhcHNlZCArPSBkdDtcbiAgICAgIGNvbnN0IHJhdGlvID0gTWF0aC5taW4oMSwgdC5lbGFwc2VkIC8gdC5kdXJhdGlvbik7XG4gICAgICB0LmZpbGxNZXNoLnNjYWxlLnNldCgxLCAxLCBNYXRoLm1heCgwLjA1LCByYXRpbykpO1xuXG4gICAgICAvLyBDYW5jZWwgdGVsZWdyYXBoIGlmIHRoZSBmaXJpbmcgc2hpcCB3YXMgYWxyZWFkeSBzdW5rXG4gICAgICBjb25zdCBvd25lciA9IHRoaXMuZW5lbWllcy5maW5kKChlKSA9PiBlLmlkID09PSB0LnNoaXBJZCAmJiAhZS5zaW5raW5nKTtcbiAgICAgIGlmICghb3duZXIpIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUodC5ncm91cCk7XG4gICAgICAgIHRoaXMudGVsZWdyYXBocy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBpZiAodC5lbGFwc2VkID49IHQuZHVyYXRpb24pIHtcbiAgICAgICAgdGhpcy5maXJlRW5lbXlTYWx2b0Zyb21UZWxlZ3JhcGgodCk7XG4gICAgICAgIHRoaXMud29ybGQuc2NlbmUucmVtb3ZlKHQuZ3JvdXApO1xuICAgICAgICB0aGlzLnRlbGVncmFwaHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmlyZUVuZW15U2Fsdm9Gcm9tVGVsZWdyYXBoKHQ6IEVuZW15VGVsZWdyYXBoKTogdm9pZCB7XG4gICAgY29uc3QgZHggPSB0LnRhcmdldFggLSB0Lm9yaWdpblg7XG4gICAgY29uc3QgZHogPSB0LnRhcmdldFogLSB0Lm9yaWdpblo7XG4gICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAxO1xuICAgIGNvbnN0IGRpclggPSBkeCAvIGRpc3Q7XG4gICAgY29uc3QgZGlyWiA9IGR6IC8gZGlzdDtcbiAgICBjb25zdCBwZXJwWCA9IC1kaXJaO1xuICAgIGNvbnN0IHBlcnBaID0gZGlyWDtcblxuICAgIGNvbnN0IHNwZWVkID0gdC5pc0ZsYWdzaGlwID8gMjQuNSA6IDIyLjA7XG4gICAgY29uc3QgZ3Jhdml0eSA9IDE4LjA7XG4gICAgY29uc3QgZmxpZ2h0VGltZSA9IE1hdGgubWF4KDAuMzIsIE1hdGgubWluKDEuMzUsIGRpc3QgLyBzcGVlZCkpO1xuICAgIGNvbnN0IHZ5ID0gMC41ICogZ3Jhdml0eSAqIGZsaWdodFRpbWU7XG5cbiAgICBmb3IgKGxldCBrID0gMDsgayA8IHQuc2Fsdm9Db3VudDsgaysrKSB7XG4gICAgICBjb25zdCBzcHJlYWRJZHggPSBrIC0gKHQuc2Fsdm9Db3VudCAtIDEpIC8gMjtcbiAgICAgIGNvbnN0IGxhdGVyYWwgPSBzcHJlYWRJZHggKiAodC5pc0ZsYWdzaGlwID8gMS41NSA6IDEuMjUpO1xuICAgICAgY29uc3Qgc3ggPSB0Lm9yaWdpblggKyBwZXJwWCAqIGxhdGVyYWwgKiAwLjQ1O1xuICAgICAgY29uc3Qgc3kgPSAxLjQ7XG4gICAgICBjb25zdCBzeiA9IHQub3JpZ2luWiArIHBlcnBaICogbGF0ZXJhbCAqIDAuNDU7XG5cbiAgICAgIGNvbnN0IGFpbVggPSB0LnRhcmdldFggKyBwZXJwWCAqIGxhdGVyYWw7XG4gICAgICBjb25zdCBhaW1aID0gdC50YXJnZXRaICsgcGVycFogKiBsYXRlcmFsO1xuICAgICAgY29uc3QgYWR4ID0gYWltWCAtIHN4O1xuICAgICAgY29uc3QgYWR6ID0gYWltWiAtIHN6O1xuICAgICAgY29uc3QgYWRpc3QgPSBNYXRoLmh5cG90KGFkeCwgYWR6KSB8fCAxO1xuXG4gICAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2godGhpcy5iYWxsR2VvLCB0aGlzLmVuZW15QmFsbE1hdCk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldChzeCwgc3ksIHN6KTtcbiAgICAgIGlmICh0LmlzRmxhZ3NoaXApIG1lc2guc2NhbGUuc2V0U2NhbGFyKDEuMik7XG4gICAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcblxuICAgICAgdGhpcy5wcm9qZWN0aWxlcy5wdXNoKHtcbiAgICAgICAgbWVzaCxcbiAgICAgICAgeDogc3gsXG4gICAgICAgIHk6IHN5LFxuICAgICAgICB6OiBzeixcbiAgICAgICAgdng6IChhZHggLyBhZGlzdCkgKiBzcGVlZCxcbiAgICAgICAgdnksXG4gICAgICAgIHZ6OiAoYWR6IC8gYWRpc3QpICogc3BlZWQsXG4gICAgICAgIG9yaWdpblg6IHN4LFxuICAgICAgICBvcmlnaW5aOiBzeixcbiAgICAgICAgZnJvbVBsYXllcjogZmFsc2UsXG4gICAgICAgIGFsbG93VENyb3NzOiBmYWxzZSxcbiAgICAgICAgZGFtYWdlOiAxLFxuICAgICAgICBpc1RDcm9zczogZmFsc2UsXG4gICAgICAgIGxpZmU6IGZsaWdodFRpbWUgKyAwLjQ1LFxuICAgICAgfSk7XG4gICAgfVxuICAgIHRoaXMuc3Bhd25CdXJzdCh0Lm9yaWdpblgsIDEuNCwgdC5vcmlnaW5aLCAyLCAnZmxhc2gnKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlS3Jha2VuKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBrID0gdGhpcy5rcmFrZW47XG4gICAgaWYgKCFrKSByZXR1cm47XG5cbiAgICBpZiAoay5zaW5raW5nKSB7XG4gICAgICBpZiAoay50ZWxlZ3JhcGgpIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoay50ZWxlZ3JhcGguZ3JvdXApO1xuICAgICAgICBrLnRlbGVncmFwaCA9IG51bGw7XG4gICAgICB9XG4gICAgICBrLnNpbmtUaW1lICs9IGR0O1xuICAgICAgay5ncm91cC5wb3NpdGlvbi55IC09IGR0ICogMi42O1xuICAgICAgay5ncm91cC5yb3RhdGlvbi54ICs9IGR0ICogMC4yMjtcbiAgICAgIGZvciAoY29uc3QgYXJtIG9mIGsuYXJtcykge1xuICAgICAgICBhcm0uYmFzZVBpdm90LnJvdGF0aW9uLnogPSAtMS40MjtcbiAgICAgICAgYXJtLm1pZFBpdm90LnJvdGF0aW9uLnogPSAtMC40NTtcbiAgICAgIH1cbiAgICAgIGlmIChNYXRoLnJhbmRvbSgpIDwgMC40NSkge1xuICAgICAgICB0aGlzLnNwYXduQnVyc3QoXG4gICAgICAgICAgay54ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOCxcbiAgICAgICAgICAwLjYsXG4gICAgICAgICAgay56ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOCxcbiAgICAgICAgICAzLFxuICAgICAgICAgICdzcGxhc2gnLFxuICAgICAgICApO1xuICAgICAgfVxuICAgICAgaWYgKGsuc2lua1RpbWUgPiAyLjUpIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoay5ncm91cCk7XG4gICAgICAgIHRoaXMua3Jha2VuID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDaGFzZSBwbGF5ZXIncyBzaGlwIHdoaWxlIGtlZXBpbmcgY2xlYXIgb2YgZmxhZ3NoaXAgJiBhdm9pZGluZyBkaXJlY3Qgb3ZlcmxhcCB3aXRoIHBsYXllclxuICAgIGNvbnN0IGR4UCA9IHRoaXMucGxheWVyWCAtIGsueDtcbiAgICBjb25zdCBkelAgPSB0aGlzLnBsYXllclogLSBrLno7XG4gICAgY29uc3QgZGlzdFAgPSBNYXRoLmh5cG90KGR4UCwgZHpQKSB8fCAxO1xuICAgIGNvbnN0IGNoYXNlU3BlZWQgPSBkaXN0UCA+IDI4ID8gMTMuNSA6IGRpc3RQID4gMTUgPyAxMC4yIDogNC4yO1xuICAgIGlmIChkaXN0UCA+IDEzLjUpIHtcbiAgICAgIGsueCArPSAoZHhQIC8gZGlzdFApICogY2hhc2VTcGVlZCAqIGR0O1xuICAgICAgay56ICs9IChkelAgLyBkaXN0UCkgKiBjaGFzZVNwZWVkICogZHQ7XG4gICAgfSBlbHNlIGlmIChkaXN0UCA8IDExLjUpIHtcbiAgICAgIC8vIFNvZnQgc2VwYXJhdGlvbiBmcm9tIHBsYXllciBodWxsICh6ZXJvIHJhbW1pbmcgZGFtYWdlKVxuICAgICAgY29uc3QgcHVzaCA9ICgxMS41IC0gZGlzdFApICogMy40ICogZHQ7XG4gICAgICBrLnggLT0gKGR4UCAvIGRpc3RQKSAqIHB1c2g7XG4gICAgICBrLnogLT0gKGR6UCAvIGRpc3RQKSAqIHB1c2g7XG4gICAgfVxuXG4gICAgLy8gU29mdCBzZXBhcmF0aW9uIGZyb20gZW5lbXkgZmxhZ3NoaXAgc28gYm90aCBib3NzZXMgcmVtYWluIGNsZWFybHkgZGlzdGluZ3Vpc2hhYmxlXG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcykge1xuICAgICAgaWYgKGUuc2lua2luZyB8fCAhZS5pc0ZsYWdzaGlwKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHN4ID0gay54IC0gZS54O1xuICAgICAgY29uc3Qgc3ogPSBrLnogLSBlLno7XG4gICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChzeCwgc3opO1xuICAgICAgY29uc3QgbWluU2VwID0gay5yYWRpdXMgKyBlLnJhZGl1cyArIDcuNTtcbiAgICAgIGlmIChkID4gMC4wMSAmJiBkIDwgbWluU2VwKSB7XG4gICAgICAgIGNvbnN0IHB1c2ggPSAobWluU2VwIC0gZCkgKiAyLjggKiBkdDtcbiAgICAgICAgay54ICs9IChzeCAvIGQpICogcHVzaDtcbiAgICAgICAgay56ICs9IChzeiAvIGQpICogcHVzaDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBbHdheXMgZmFjZSB5ZWxsb3cgZXllcyAobG9jYWwgLVogb2YgYm9zc19rcmFrZW4uZ2xiKSBkaXJlY3RseSB0b3dhcmQgdGhlIHBsYXllcidzIHNoaXAhXG4gICAgay55YXcgPSBNYXRoLmF0YW4yKC0odGhpcy5wbGF5ZXJYIC0gay54KSwgLSh0aGlzLnBsYXllclogLSBrLnopKTtcblxuICAgIGNvbnN0IGt5ID0gMC40NSArIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDIuMCkgKiAwLjIyO1xuICAgIGsuZ3JvdXAucG9zaXRpb24uc2V0KGsueCwga3ksIGsueik7XG4gICAgay5ncm91cC5yb3RhdGlvbi5zZXQoXG4gICAgICBNYXRoLnNpbih0aGlzLnNpbVRpbWUgKiAxLjUpICogMC4wMzUsXG4gICAgICBrLnlhdyxcbiAgICAgIE1hdGguY29zKHRoaXMuc2ltVGltZSAqIDEuMykgKiAwLjA0NSxcbiAgICApO1xuXG4gICAgaWYgKGsuaGl0Rmxhc2ggPiAwKSB7XG4gICAgICBrLmhpdEZsYXNoID0gTWF0aC5tYXgoMCwgay5oaXRGbGFzaCAtIGR0KTtcbiAgICAgIGsuZ3JvdXAuc2NhbGUuc2V0U2NhbGFyKDEuMCArIGsuaGl0Rmxhc2ggKiAwLjE0KTtcbiAgICB9IGVsc2Uge1xuICAgICAgay5ncm91cC5zY2FsZS5zZXRTY2FsYXIoMS4wKTtcbiAgICB9XG5cbiAgICAvLyBUZW50YWNsZSBhbmltYXRpb246IHdpZGUgbGVmdC9yaWdodCB3YXZpbmcgaW4gaWRsZSwgcmVhcmluZyB1cCBkdXJpbmcgMS42cyB3YXJuaW5nLCBzbGFtbWluZyBkb3duIG9uIGltcGFjdFxuICAgIC8vIE5vdGU6IGJhc2VQaXZvdC5yb3RhdGlvbi55IGFscmVhZHkgb3JpZW50cyBsb2NhbCArWCBvdXR3YXJkIG9uIEJPVEggbGVmdCBhbmQgcmlnaHQgc2lkZXMsXG4gICAgLy8gc28gbmVnYXRpdmUgWiByb3RhdGlvbiBhbHdheXMgdGlsdHMgb3V0d2FyZCBhd2F5IGZyb20gdGhlIEtyYWtlbidzIGZhY2Ugc3ltbWV0cmljYWxseSFcbiAgICBsZXQgd2FyblJhdGlvID0gMDtcbiAgICBpZiAoay50ZWxlZ3JhcGgpIHtcbiAgICAgIHdhcm5SYXRpbyA9IE1hdGgubWluKDEsIGsudGVsZWdyYXBoLmVsYXBzZWQgLyBrLnRlbGVncmFwaC5kdXJhdGlvbik7XG4gICAgfVxuICAgIGlmIChrLnNsYW1BbmltVGltZXIgPiAwKSB7XG4gICAgICBrLnNsYW1BbmltVGltZXIgPSBNYXRoLm1heCgwLCBrLnNsYW1BbmltVGltZXIgLSBkdCk7XG4gICAgfVxuICAgIGNvbnN0IHNsYW1GYWN0b3IgPSBrLnNsYW1BbmltVGltZXIgPiAwID8gTWF0aC5zaW4oKGsuc2xhbUFuaW1UaW1lciAvIDAuNTUpICogTWF0aC5QSSkgOiAwO1xuXG4gICAgZm9yIChjb25zdCBhcm0gb2Ygay5hcm1zKSB7XG4gICAgICBjb25zdCB3YXZlID0gTWF0aC5zaW4odGhpcy5zaW1UaW1lICogMy4xICsgYXJtLnBoYXNlKTtcbiAgICAgIGNvbnN0IHdhdmUyID0gTWF0aC5jb3ModGhpcy5zaW1UaW1lICogMy44ICsgYXJtLnBoYXNlKTtcbiAgICAgIGxldCBiYXNlVGlsdCA9IDAuOTUgKyB3YXZlICogMC4xNjtcbiAgICAgIGxldCBtaWRDdXJsID0gLTAuMzIgKyB3YXZlMiAqIDAuMjI7XG4gICAgICBsZXQgdGlwQ3VybCA9IC0wLjQyICsgd2F2ZSAqIDAuMjg7XG5cbiAgICAgIGlmICh3YXJuUmF0aW8gPiAwKSB7XG4gICAgICAgIC8vIFJlYXIgdGVudGFjbGVzIGhpZ2ggaW50byB0aGUgYWlyIGR1cmluZyB3YXJuaW5nXG4gICAgICAgIGJhc2VUaWx0ID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAoYmFzZVRpbHQsIDAuMjgsIHdhcm5SYXRpbyk7XG4gICAgICAgIG1pZEN1cmwgPSBUSFJFRS5NYXRoVXRpbHMubGVycChtaWRDdXJsLCAtMC41Miwgd2FyblJhdGlvKTtcbiAgICAgICAgdGlwQ3VybCA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKHRpcEN1cmwsIC0wLjYyLCB3YXJuUmF0aW8pO1xuICAgICAgfVxuICAgICAgaWYgKHNsYW1GYWN0b3IgPiAwKSB7XG4gICAgICAgIC8vIFdoaXAgZG93biBvbnRvIHRoZSB3YXRlciBzdXJmYWNlIVxuICAgICAgICBiYXNlVGlsdCA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKGJhc2VUaWx0LCAxLjQ0LCBzbGFtRmFjdG9yKTtcbiAgICAgICAgbWlkQ3VybCA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKG1pZEN1cmwsIDAuMjIsIHNsYW1GYWN0b3IpO1xuICAgICAgICB0aXBDdXJsID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAodGlwQ3VybCwgMC4xNSwgc2xhbUZhY3Rvcik7XG4gICAgICB9XG5cbiAgICAgIGFybS5iYXNlUGl2b3Qucm90YXRpb24ueiA9IC1iYXNlVGlsdDtcbiAgICAgIGFybS5taWRQaXZvdC5yb3RhdGlvbi56ID0gLW1pZEN1cmw7XG4gICAgICBhcm0udGlwUGl2b3Qucm90YXRpb24ueiA9IC10aXBDdXJsO1xuICAgICAgYXJtLmJhc2VQaXZvdC5yb3RhdGlvbi55ID0gYXJtLmJhc2VZYXcgKyBhcm0uc2lkZSAqIHdhdmUyICogMC4xNDtcbiAgICB9XG5cbiAgICAvLyBQZXJpb2RpYyBhbWJpZW50IHNwbGFzaGVzIGFyb3VuZCBLcmFrZW5cbiAgICBrLnNwbGFzaFRpbWVyIC09IGR0O1xuICAgIGlmIChrLnNwbGFzaFRpbWVyIDw9IDApIHtcbiAgICAgIGsuc3BsYXNoVGltZXIgPSAwLjU1O1xuICAgICAgdGhpcy5zcGF3bkJ1cnN0KFxuICAgICAgICBrLnggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA3LFxuICAgICAgICAwLjQsXG4gICAgICAgIGsueiArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDcsXG4gICAgICAgIDIsXG4gICAgICAgICdzcGxhc2gnLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBBdHRhY2sgY3ljbGU6IGV2ZXJ5IH40cyBzaG93IHJlZCB3YXJuaW5nIGNpcmNsZSBvbiB3YXRlciBmb3IgMS42cywgdGhlbiBzbGFtIHRlbnRhY2xlcyFcbiAgICBpZiAoay50ZWxlZ3JhcGgpIHtcbiAgICAgIGNvbnN0IHRnID0gay50ZWxlZ3JhcGg7XG4gICAgICB0Zy5lbGFwc2VkICs9IGR0O1xuICAgICAgY29uc3QgcmF0aW8gPSBNYXRoLm1pbigxLCB0Zy5lbGFwc2VkIC8gdGcuZHVyYXRpb24pO1xuICAgICAgY29uc3QgZmlsbFNjYWxlID0gMC4wOCArIDAuOTIgKiByYXRpbztcbiAgICAgIHRnLmZpbGxNZXNoLnNjYWxlLnNldChmaWxsU2NhbGUsIDEsIGZpbGxTY2FsZSk7XG4gICAgICBjb25zdCByaW5nTWF0ID0gdGcucmluZ01lc2gubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gICAgICByaW5nTWF0Lm9wYWNpdHkgPSAwLjY1ICsgMC4zNSAqIE1hdGguc2luKHRoaXMuc2ltVGltZSAqIDE4KTtcblxuICAgICAgaWYgKHRnLmVsYXBzZWQgPj0gdGcuZHVyYXRpb24pIHtcbiAgICAgICAgLy8gVGVudGFjbGUgU2xhbSFcbiAgICAgICAgay5zbGFtQW5pbVRpbWVyID0gMC41NTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHRnLngsIDAuNSwgdGcueiwgMTQsICdzcGxhc2gnKTtcbiAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHRnLngsIDAuOSwgdGcueiwgNSwgJ2ZsYXNoJyk7XG4gICAgICAgIHRoaXMudHJpZ2dlclNoYWtlKDAuMzIsIDAuNzIpO1xuXG4gICAgICAgIGNvbnN0IGRpc3RQbGF5ZXJUb0ltcGFjdCA9IE1hdGguaHlwb3QodGhpcy5wbGF5ZXJYIC0gdGcueCwgdGhpcy5wbGF5ZXJaIC0gdGcueik7XG4gICAgICAgIGlmIChkaXN0UGxheWVyVG9JbXBhY3QgPD0gdGcucmFkaXVzICsgMS40KSB7XG4gICAgICAgICAgLy8gVHVyYm8gaW52aW5jaWJpbGl0eSBhdXRvbWF0aWNhbGx5IHByb3RlY3RzIGluc2lkZSBkYW1hZ2VQbGF5ZXIoKVxuICAgICAgICAgIHRoaXMuZGFtYWdlUGxheWVyKCk7XG4gICAgICAgIH1cblxuICAgICAgICB0aGlzLndvcmxkLnNjZW5lLnJlbW92ZSh0Zy5ncm91cCk7XG4gICAgICAgIGsudGVsZWdyYXBoID0gbnVsbDtcbiAgICAgICAgay5hdHRhY2tDb29sZG93biA9IEtSQUtFTl9BVFRBQ0tfSU5URVJWQUw7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIGsuYXR0YWNrQ29vbGRvd24gLT0gZHQ7XG4gICAgICBpZiAoay5hdHRhY2tDb29sZG93biA8PSAwICYmIGRpc3RQIDw9IDM4LjApIHtcbiAgICAgICAgY29uc3Qgd2FybiA9IGNyZWF0ZUtyYWtlbldhcm5pbmdDaXJjbGVNZXNoKEtSQUtFTl9TTEFNX1JBRElVUyk7XG4gICAgICAgIHdhcm4uZ3JvdXAucG9zaXRpb24uc2V0KHRoaXMucGxheWVyWCwgMCwgdGhpcy5wbGF5ZXJaKTtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5hZGQod2Fybi5ncm91cCk7XG4gICAgICAgIGsudGVsZWdyYXBoID0ge1xuICAgICAgICAgIGdyb3VwOiB3YXJuLmdyb3VwLFxuICAgICAgICAgIGZpbGxNZXNoOiB3YXJuLmZpbGxNZXNoLFxuICAgICAgICAgIHJpbmdNZXNoOiB3YXJuLnJpbmdNZXNoLFxuICAgICAgICAgIHg6IHRoaXMucGxheWVyWCxcbiAgICAgICAgICB6OiB0aGlzLnBsYXllclosXG4gICAgICAgICAgcmFkaXVzOiBLUkFLRU5fU0xBTV9SQURJVVMsXG4gICAgICAgICAgZWxhcHNlZDogMCxcbiAgICAgICAgICBkdXJhdGlvbjogS1JBS0VOX1dBUk5JTkdfRFVSQVRJT04sXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDaGVzdHMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLmNoZXN0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgYyA9IHRoaXMuY2hlc3RzW2ldO1xuICAgICAgYy5saWZlIC09IGR0O1xuICAgICAgYy5ib2JQaGFzZSArPSBkdCAqIDMuODtcblxuICAgICAgY29uc3QgZHggPSB0aGlzLnBsYXllclggLSBjLng7XG4gICAgICBjb25zdCBkeiA9IHRoaXMucGxheWVyWiAtIGMuejtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeik7XG5cbiAgICAgIC8vIFR1cmJvIG1hZ25ldGljYWxseSBhdHRyYWN0cyBuZWFyYnkgY2hlc3RzIVxuICAgICAgaWYgKHRoaXMudHVyYm9BY3RpdmVUaW1lciA+IDAgJiYgZGlzdCA8IDIxLjAgJiYgZGlzdCA+IDAuMSkge1xuICAgICAgICBjb25zdCBwdWxsU3BlZWQgPSAzNi4wO1xuICAgICAgICBjLnggKz0gKGR4IC8gZGlzdCkgKiBwdWxsU3BlZWQgKiBkdDtcbiAgICAgICAgYy56ICs9IChkeiAvIGRpc3QpICogcHVsbFNwZWVkICogZHQ7XG4gICAgICB9XG5cbiAgICAgIGMubWVzaC5wb3NpdGlvbi5zZXQoYy54LCAwLjI4ICsgTWF0aC5zaW4oYy5ib2JQaGFzZSkgKiAwLjI2LCBjLnopO1xuICAgICAgYy5tZXNoLnJvdGF0aW9uLnkgKz0gZHQgKiAyLjI7XG5cbiAgICAgIGlmIChNYXRoLmh5cG90KHRoaXMucGxheWVyWCAtIGMueCwgdGhpcy5wbGF5ZXJaIC0gYy56KSA8IDMuOSkge1xuICAgICAgICB0aGlzLnRyZWFzdXJlQ291bnQgKz0gMTtcbiAgICAgICAgdGhpcy5zY29yZSArPSAxNTA7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChjLngsIDEuMCwgYy56LCA1LCAnZmxhc2gnKTtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoYy5tZXNoKTtcbiAgICAgICAgdGhpcy5jaGVzdHMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgaWYgKGMubGlmZSA8PSAwIHx8IGRpc3QgPiAxMTApIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoYy5tZXNoKTtcbiAgICAgICAgdGhpcy5jaGVzdHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUHJvamVjdGlsZXMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnByb2plY3RpbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wcm9qZWN0aWxlc1tpXTtcbiAgICAgIHAubGlmZSAtPSBkdDtcbiAgICAgIGNvbnN0IGdyYXZpdHkgPSBwLmZyb21QbGF5ZXIgPyAyMi4wIDogMTguMDtcbiAgICAgIHAudnkgLT0gZ3Jhdml0eSAqIGR0O1xuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnogKz0gcC52eiAqIGR0O1xuICAgICAgcC5tZXNoLnBvc2l0aW9uLnNldChwLngsIHAueSwgcC56KTtcblxuICAgICAgbGV0IHJlbW92ZSA9IGZhbHNlO1xuXG4gICAgICBpZiAocC5mcm9tUGxheWVyKSB7XG4gICAgICAgIC8vIENoZWNrIGhpdCBhZ2FpbnN0IEdpYW50IEtyYWtlbiAodGFrZXMgZGFtYWdlIGZyb20gQUxMIHBsYXllciBjYW5ub25iYWxscylcbiAgICAgICAgaWYgKFxuICAgICAgICAgIHRoaXMua3Jha2VuICYmXG4gICAgICAgICAgIXRoaXMua3Jha2VuLnNpbmtpbmcgJiZcbiAgICAgICAgICBNYXRoLmh5cG90KHAueCAtIHRoaXMua3Jha2VuLngsIHAueiAtIHRoaXMua3Jha2VuLnopIDwgNi40ICYmXG4gICAgICAgICAgcC55IDwgMTAuNVxuICAgICAgICApIHtcbiAgICAgICAgICBjb25zdCBrID0gdGhpcy5rcmFrZW47XG4gICAgICAgICAgay5ocCAtPSBwLmRhbWFnZTtcbiAgICAgICAgICBrLmhpdEZsYXNoID0gMC4yO1xuICAgICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIE1hdGgubWF4KDAuOCwgcC55KSwgcC56LCAzLCAnZmlyZScpO1xuICAgICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIE1hdGgubWF4KDAuNSwgcC55KSwgcC56LCAyLCAnc3BsYXNoJyk7XG5cbiAgICAgICAgICBpZiAoay5ocCA8PSAwKSB7XG4gICAgICAgICAgICBrLmhwID0gMDtcbiAgICAgICAgICAgIGsuc2lua2luZyA9IHRydWU7XG4gICAgICAgICAgICBpZiAoay50ZWxlZ3JhcGgpIHtcbiAgICAgICAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUoay50ZWxlZ3JhcGguZ3JvdXApO1xuICAgICAgICAgICAgICBrLnRlbGVncmFwaCA9IG51bGw7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0aGlzLmtyYWtlbkRlZmVhdGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHRoaXMuYm9zc1Njb3JlICs9IDE1MDA7XG4gICAgICAgICAgICB0aGlzLnNjb3JlICs9IDE1MDA7XG4gICAgICAgICAgICB0aGlzLmJhbm5lclRleHQgPSAnXHU1REU4XHU1OTI3XHUzMEFGXHUzMEU5XHUzMEZDXHUzMEIxXHUzMEYzXHUzMDkyXHU2NDgzXHU3ODM0XHVGRjAxICsxNTAwXHU3MEI5XHVGRjAxJztcbiAgICAgICAgICAgIHRoaXMuYmFubmVyVGltZXIgPSAzLjg7XG4gICAgICAgICAgICB0aGlzLnRyaWdnZXJTaGFrZSgwLjQyLCAwLjg1KTtcbiAgICAgICAgICAgIHRoaXMuc3Bhd25CdXJzdChrLngsIDIuMiwgay56LCAxNCwgJ3NwbGFzaCcpO1xuICAgICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KGsueCwgMi41LCBrLnosIDEwLCAnZmlyZScpO1xuICAgICAgICAgICAgZm9yIChsZXQgY0lkeCA9IDA7IGNJZHggPCA1OyBjSWR4KyspIHtcbiAgICAgICAgICAgICAgY29uc3QgYSA9IChjSWR4IC8gNSkgKiBNYXRoLlBJICogMjtcbiAgICAgICAgICAgICAgdGhpcy5zcGF3blRyZWFzdXJlQ2hlc3Qoay54ICsgTWF0aC5jb3MoYSkgKiA1LjIsIGsueiArIE1hdGguc2luKGEpICogNS4yKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgcmVtb3ZlID0gdHJ1ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIGlmICghcmVtb3ZlKSB7XG4gICAgICAgICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcykge1xuICAgICAgICAgICAgaWYgKGUuc2lua2luZykgY29udGludWU7XG4gICAgICAgICAgICBjb25zdCBoaXRSID0gZS5pc0ZsYWdzaGlwID8gNS4wIDogMy4xO1xuICAgICAgICAgICAgaWYgKE1hdGguaHlwb3QocC54IC0gZS54LCBwLnogLSBlLnopIDwgaGl0UiAmJiBwLnkgPCAoZS5pc0ZsYWdzaGlwID8gNy41IDogNC44KSkge1xuICAgICAgICAgICAgICBjb25zdCB0Q3Jvc3MgPVxuICAgICAgICAgICAgICAgIHAuYWxsb3dUQ3Jvc3MgJiYgKHAuaXNUQ3Jvc3MgfHwgdGhpcy5pc0Nyb3NzaW5nVGhlVChwLm9yaWdpblgsIHAub3JpZ2luWiwgZSkpO1xuICAgICAgICAgICAgICBjb25zdCBkbWcgPSB0Q3Jvc3MgPyBwLmRhbWFnZSAqIDIgOiBwLmRhbWFnZTtcbiAgICAgICAgICAgICAgZS5ocCAtPSBkbWc7XG4gICAgICAgICAgICAgIGUuaGl0Rmxhc2ggPSAwLjIyO1xuXG4gICAgICAgICAgICAgIGlmICh0Q3Jvc3MpIHtcbiAgICAgICAgICAgICAgICB0aGlzLnRDcm9zc0hpdHMgKz0gMTtcbiAgICAgICAgICAgICAgICB0aGlzLnRDcm9zc0Jhbm5lclRleHQgPSAnXHU0RTAxXHU1QjU3XHU2MjI2XHU2Q0Q1XHVGRjAxXHUzMEMwXHUzMEUxXHUzMEZDXHUzMEI4Mlx1NTAwRFx1RkYwMSc7XG4gICAgICAgICAgICAgICAgdGhpcy50Q3Jvc3NCYW5uZXJUaW1lciA9IDEuNjU7XG4gICAgICAgICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHAueCwgTWF0aC5tYXgoMC44LCBwLnkpLCBwLnosIDUsICdmbGFzaCcpO1xuICAgICAgICAgICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIE1hdGgubWF4KDAuOCwgcC55KSwgcC56LCA0LCAnZmlyZScpO1xuICAgICAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIE1hdGgubWF4KDAuNiwgcC55KSwgcC56LCAzLCAnZmlyZScpO1xuICAgICAgICAgICAgICB9XG5cbiAgICAgICAgICAgICAgaWYgKGUuaHAgPD0gMCkge1xuICAgICAgICAgICAgICAgIGUuaHAgPSAwO1xuICAgICAgICAgICAgICAgIGUuc2lua2luZyA9IHRydWU7XG4gICAgICAgICAgICAgICAgdGhpcy5zdW5rQ291bnQgKz0gMTtcbiAgICAgICAgICAgICAgICBpZiAoZS5pc0ZsYWdzaGlwKSB7XG4gICAgICAgICAgICAgICAgICB0aGlzLmZsYWdzaGlwRGVmZWF0ZWQgPSB0cnVlO1xuICAgICAgICAgICAgICAgICAgdGhpcy5ib3NzU2NvcmUgKz0gMTUwMDtcbiAgICAgICAgICAgICAgICAgIHRoaXMuc2NvcmUgKz0gMTUwMDtcbiAgICAgICAgICAgICAgICAgIHRoaXMuYmFubmVyVGV4dCA9ICdcdTY1NzVcdTY1RDdcdTgyNjZcdTMwOTJcdTY0ODNcdTZDODhcdUZGMDEgKzE1MDBcdTcwQjlcdUZGMDEnO1xuICAgICAgICAgICAgICAgICAgdGhpcy5iYW5uZXJUaW1lciA9IDMuNTtcbiAgICAgICAgICAgICAgICAgIHRoaXMudHJpZ2dlclNoYWtlKDAuMzUsIDAuNzUpO1xuICAgICAgICAgICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KGUueCwgMi4wLCBlLnosIDEyLCAnZmlyZScpO1xuICAgICAgICAgICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KGUueCwgMC41LCBlLnosIDgsICdzcGxhc2gnKTtcbiAgICAgICAgICAgICAgICAgIGZvciAobGV0IGsgPSAwOyBrIDwgNDsgaysrKSB7XG4gICAgICAgICAgICAgICAgICAgIGNvbnN0IGEgPSAoayAvIDQpICogTWF0aC5QSSAqIDI7XG4gICAgICAgICAgICAgICAgICAgIHRoaXMuc3Bhd25UcmVhc3VyZUNoZXN0KGUueCArIE1hdGguY29zKGEpICogNC41LCBlLnogKyBNYXRoLnNpbihhKSAqIDQuNSk7XG4gICAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgICAgICAgIHRoaXMuc2NvcmUgKz0gMjAwO1xuICAgICAgICAgICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KGUueCwgMS4yLCBlLnosIDcsICdmaXJlJyk7XG4gICAgICAgICAgICAgICAgICB0aGlzLnNwYXduQnVyc3QoZS54LCAwLjQsIGUueiwgNSwgJ3NwbGFzaCcpO1xuICAgICAgICAgICAgICAgICAgdGhpcy5zcGF3blRyZWFzdXJlQ2hlc3QoZS54LCBlLnopO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICByZW1vdmUgPSB0cnVlO1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIE5vbi1ob21pbmcgZW5lbXkgY2Fubm9uYmFsbCB2cyBwbGF5ZXJcbiAgICAgICAgaWYgKE1hdGguaHlwb3QocC54IC0gdGhpcy5wbGF5ZXJYLCBwLnogLSB0aGlzLnBsYXllclopIDwgMi40ICYmIHAueSA8IDMuNCkge1xuICAgICAgICAgIHRoaXMuZGFtYWdlUGxheWVyKCk7XG4gICAgICAgICAgdGhpcy5zcGF3bkJ1cnN0KHAueCwgMS4wLCBwLnosIDQsICdmaXJlJyk7XG4gICAgICAgICAgcmVtb3ZlID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBpZiAoIXJlbW92ZSAmJiBwLnkgPD0gMC4wKSB7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIDAuMiwgcC56LCAzLCAnc3BsYXNoJyk7XG4gICAgICAgIHJlbW92ZSA9IHRydWU7XG4gICAgICB9XG5cbiAgICAgIGlmIChcbiAgICAgICAgIXJlbW92ZSAmJlxuICAgICAgICBwLmZyb21QbGF5ZXIgJiZcbiAgICAgICAgTWF0aC5oeXBvdChwLnggLSBwLm9yaWdpblgsIHAueiAtIHAub3JpZ2luWikgPiBQTEFZRVJfUFJPSkVDVElMRV9NQVhfRElTVFxuICAgICAgKSB7XG4gICAgICAgIHRoaXMuc3Bhd25CdXJzdChwLngsIDAuMiwgcC56LCAyLCAnc3BsYXNoJyk7XG4gICAgICAgIHJlbW92ZSA9IHRydWU7XG4gICAgICB9XG5cbiAgICAgIGlmIChyZW1vdmUgfHwgcC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy53b3JsZC5zY2VuZS5yZW1vdmUocC5tZXNoKTtcbiAgICAgICAgdGhpcy5wcm9qZWN0aWxlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkYW1hZ2VQbGF5ZXIoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuaW52dWxuVGltZXIgPiAwIHx8IHRoaXMudHVyYm9BY3RpdmVUaW1lciA+IDApIHJldHVybjtcbiAgICB0aGlzLmhwID0gTWF0aC5tYXgoMCwgdGhpcy5ocCAtIDEpO1xuICAgIHRoaXMuaW52dWxuVGltZXIgPSBQTEFZRVJfSU5WVUxOX1RJTUU7XG4gICAgdGhpcy50cmlnZ2VyU2hha2UoMC4yOCwgMC42NSk7XG4gICAgdGhpcy5zcGF3bkJ1cnN0KHRoaXMucGxheWVyWCwgMS4yLCB0aGlzLnBsYXllclosIDYsICdmaXJlJyk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJTaGFrZShkdXJhdGlvbjogbnVtYmVyLCBtYWduaXR1ZGU6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc2hha2VUaW1lciA9IE1hdGgubWF4KHRoaXMuc2hha2VUaW1lciwgZHVyYXRpb24pO1xuICAgIHRoaXMuc2hha2VNYWduaXR1ZGUgPSBNYXRoLm1heCh0aGlzLnNoYWtlTWFnbml0dWRlLCBtYWduaXR1ZGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blNoaXBXYWtlKHg6IG51bWJlciwgejogbnVtYmVyLCB5YXc6IG51bWJlciwgc2NhbGU6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLnBhcnRpY2xlcy5sZW5ndGggPiAxNTApIHJldHVybjtcbiAgICBjb25zdCBmd2QgPSBmb3J3YXJkVmVjKHlhdyk7XG4gICAgY29uc3QgciA9IHJpZ2h0VmVjKHlhdyk7XG4gICAgY29uc3Qgc3Rlcm5YID0geCAtIGZ3ZC54ICogMy4xO1xuICAgIGNvbnN0IHN0ZXJuWiA9IHogLSBmd2QueiAqIDMuMTtcblxuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdIGFzIGNvbnN0KSB7XG4gICAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2godGhpcy53YWtlR2VvLCB0aGlzLndha2VNYXQpO1xuICAgICAgbWVzaC5wb3NpdGlvbi5zZXQoc3Rlcm5YICsgci54ICogc2lkZSAqIDAuOSwgMC4wOCwgc3Rlcm5aICsgci56ICogc2lkZSAqIDAuOSk7XG4gICAgICBtZXNoLnNjYWxlLnNldFNjYWxhcihzY2FsZSk7XG4gICAgICB0aGlzLndvcmxkLnNjZW5lLmFkZChtZXNoKTtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICBtZXNoLFxuICAgICAgICB2eDogci54ICogc2lkZSAqIDEuMSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNixcbiAgICAgICAgdnk6IDAsXG4gICAgICAgIHZ6OiByLnogKiBzaWRlICogMS4xICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMC42LFxuICAgICAgICBncmF2aXR5OiAwLFxuICAgICAgICBzY2FsZVJhdGU6IDEuNyxcbiAgICAgICAgbGlmZTogMC43MixcbiAgICAgICAgbWF4TGlmZTogMC43MixcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25CdXJzdChcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHo6IG51bWJlcixcbiAgICBjb3VudDogbnVtYmVyLFxuICAgIGtpbmQ6ICdmbGFzaCcgfCAnc3BsYXNoJyB8ICdmaXJlJyxcbiAgKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGFydGljbGVzLmxlbmd0aCA+IDE2NSkgcmV0dXJuO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgZ2VvID0ga2luZCA9PT0gJ3NwbGFzaCcgPyB0aGlzLnNwbGFzaEdlbyA6IGtpbmQgPT09ICdmaXJlJyA/IHRoaXMuZmlyZUdlbyA6IHRoaXMuZmxhc2hHZW87XG4gICAgICBjb25zdCBtYXQgPSBraW5kID09PSAnc3BsYXNoJyA/IHRoaXMuc3BsYXNoTWF0IDoga2luZCA9PT0gJ2ZpcmUnID8gdGhpcy5maXJlTWF0IDogdGhpcy5mbGFzaE1hdDtcbiAgICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChnZW8sIG1hdCk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICAgIGNvbnN0IGJhc2VTY2FsZSA9IGtpbmQgPT09ICdzcGxhc2gnID8gMC43NSArIE1hdGgucmFuZG9tKCkgKiAwLjU1IDogMC42NSArIE1hdGgucmFuZG9tKCkgKiAwLjU1O1xuICAgICAgbWVzaC5zY2FsZS5zZXRTY2FsYXIoYmFzZVNjYWxlKTtcbiAgICAgIHRoaXMud29ybGQuc2NlbmUuYWRkKG1lc2gpO1xuXG4gICAgICBjb25zdCBhbmdsZSA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHNwZCA9IGtpbmQgPT09ICdmbGFzaCcgPyAyLjUgOiAzLjUgKyBNYXRoLnJhbmRvbSgpICogNS4wO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIG1lc2gsXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmdsZSkgKiBzcGQsXG4gICAgICAgIHZ5OiBraW5kID09PSAnc3BsYXNoJyA/IDcuNSArIE1hdGgucmFuZG9tKCkgKiA0LjUgOiAzLjUgKyBNYXRoLnJhbmRvbSgpICogNC4wLFxuICAgICAgICB2ejogTWF0aC5zaW4oYW5nbGUpICogc3BkLFxuICAgICAgICBncmF2aXR5OiBraW5kID09PSAnZmxhc2gnID8gMCA6IDE4LjAsXG4gICAgICAgIHNjYWxlUmF0ZToga2luZCA9PT0gJ3NwbGFzaCcgPyAwLjYgOiAtMC43LFxuICAgICAgICBsaWZlOiBraW5kID09PSAnZmxhc2gnID8gMC4xOCA6IDAuNTIsXG4gICAgICAgIG1heExpZmU6IGtpbmQgPT09ICdmbGFzaCcgPyAwLjE4IDogMC41MixcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUGFydGljbGVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHB0ID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwdC5saWZlIC09IGR0O1xuICAgICAgaWYgKHB0LmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLndvcmxkLnNjZW5lLnJlbW92ZShwdC5tZXNoKTtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHB0LnZ5IC09IHB0LmdyYXZpdHkgKiBkdDtcbiAgICAgIHB0Lm1lc2gucG9zaXRpb24ueCArPSBwdC52eCAqIGR0O1xuICAgICAgcHQubWVzaC5wb3NpdGlvbi55ICs9IHB0LnZ5ICogZHQ7XG4gICAgICBwdC5tZXNoLnBvc2l0aW9uLnogKz0gcHQudnogKiBkdDtcbiAgICAgIGNvbnN0IHQgPSBwdC5saWZlIC8gcHQubWF4TGlmZTtcbiAgICAgIGNvbnN0IHMgPSBNYXRoLm1heCgwLjA1LCBwdC5tZXNoLnNjYWxlLnggKyBwdC5zY2FsZVJhdGUgKiBkdCk7XG4gICAgICBwdC5tZXNoLnNjYWxlLnNldFNjYWxhcihwdC5ncmF2aXR5ID09PSAwID8gcyA6IE1hdGgubWF4KDAuMDUsIHQgKiAxLjE1KSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVBdG1vc3BoZXJlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBXcmFwIDNEIGNsb3VkcyBzbW9vdGhseSB3aXRoaW4gMTk1IHVuaXRzIG9mIHBsYXllclxuICAgIGNvbnN0IGNsb3VkQm91bmQgPSAxOTU7XG4gICAgZm9yIChjb25zdCBjIG9mIHRoaXMuY2xvdWRzKSB7XG4gICAgICBjLnggKz0gYy5kcmlmdFggKiBkdDtcbiAgICAgIGMueiArPSBjLmRyaWZ0WiAqIGR0O1xuICAgICAgbGV0IGR4ID0gYy54IC0gdGhpcy5wbGF5ZXJYO1xuICAgICAgbGV0IGR6ID0gYy56IC0gdGhpcy5wbGF5ZXJaO1xuICAgICAgaWYgKGR4ID4gY2xvdWRCb3VuZCkgYy54IC09IGNsb3VkQm91bmQgKiAyO1xuICAgICAgZWxzZSBpZiAoZHggPCAtY2xvdWRCb3VuZCkgYy54ICs9IGNsb3VkQm91bmQgKiAyO1xuICAgICAgaWYgKGR6ID4gY2xvdWRCb3VuZCkgYy56IC09IGNsb3VkQm91bmQgKiAyO1xuICAgICAgZWxzZSBpZiAoZHogPCAtY2xvdWRCb3VuZCkgYy56ICs9IGNsb3VkQm91bmQgKiAyO1xuICAgICAgYy5ncm91cC5wb3NpdGlvbi5zZXQoYy54LCBjLnksIGMueik7XG4gICAgfVxuXG4gICAgLy8gV3JhcCBvY2VhbiBzdXJmYWNlIGZvYW0gZmxlY2tzIHdpdGhpbiA4NSB1bml0cyBvZiBwbGF5ZXIgZm9yIGdyb3VuZC1zcGVlZCByZWZlcmVuY2VcbiAgICBjb25zdCBmbGVja0JvdW5kID0gODU7XG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZm9hbUZsZWNrcykge1xuICAgICAgY29uc3QgZHggPSBmLnggLSB0aGlzLnBsYXllclg7XG4gICAgICBjb25zdCBkeiA9IGYueiAtIHRoaXMucGxheWVyWjtcbiAgICAgIGlmIChkeCA+IGZsZWNrQm91bmQpIGYueCAtPSBmbGVja0JvdW5kICogMjtcbiAgICAgIGVsc2UgaWYgKGR4IDwgLWZsZWNrQm91bmQpIGYueCArPSBmbGVja0JvdW5kICogMjtcbiAgICAgIGlmIChkeiA+IGZsZWNrQm91bmQpIGYueiAtPSBmbGVja0JvdW5kICogMjtcbiAgICAgIGVsc2UgaWYgKGR6IDwgLWZsZWNrQm91bmQpIGYueiArPSBmbGVja0JvdW5kICogMjtcbiAgICAgIGYubWVzaC5wb3NpdGlvbi5zZXQoZi54LCAwLjA2ICsgTWF0aC5zaW4odGhpcy5zaW1UaW1lICogMi41ICsgZi5waGFzZSkgKiAwLjA0LCBmLnopO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlQ2FtZXJhKGR0OiBudW1iZXIsIGNhbUluWDogbnVtYmVyLCBjYW1Jblk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1hbnVhbENhbUlucHV0ID0gTWF0aC5hYnMoY2FtSW5YKSA+IDAuMDYgfHwgTWF0aC5hYnMoY2FtSW5ZKSA+IDAuMDY7XG5cbiAgICBpZiAobWFudWFsQ2FtSW5wdXQpIHtcbiAgICAgIC8vIE1vdmluZyByaWdodCBzdGljayBvciBhcnJvdyBrZXlzIHNlYW1sZXNzbHkgcmV0dXJucyB0byBtYW51YWwgY2FtZXJhIGNvbnRyb2xcbiAgICAgIGlmICh0aGlzLmF1dG9Mb2NrRW5hYmxlZCkge1xuICAgICAgICB0aGlzLmF1dG9Mb2NrRW5hYmxlZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmF1dG9Mb2NrU2hpcElkID0gbnVsbDtcbiAgICAgICAgdGhpcy5hdXRvTG9ja0lzS3Jha2VuID0gZmFsc2U7XG4gICAgICB9XG4gICAgICB0aGlzLmNhbVJlc2V0dGluZyA9IGZhbHNlO1xuICAgICAgdGhpcy5hdXRvTG9ja1JpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgdGhpcy5jYW1SZWxZYXcgPSB3cmFwQW5nbGUodGhpcy5jYW1SZWxZYXcgLSBjYW1JblggKiBDQU1fWUFXX1JBVEUgKiBkdCk7XG4gICAgICB0aGlzLmNhbVBpdGNoID0gTWF0aC5tYXgoXG4gICAgICAgIENBTV9QSVRDSF9NSU4sXG4gICAgICAgIE1hdGgubWluKENBTV9QSVRDSF9NQVgsIHRoaXMuY2FtUGl0Y2ggKyBjYW1JblkgKiBDQU1fUElUQ0hfUkFURSAqIGR0KSxcbiAgICAgICk7XG4gICAgfSBlbHNlIGlmICh0aGlzLmF1dG9Mb2NrRW5hYmxlZCAmJiB0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBjb25zdCB0YXJnZXQgPSB0aGlzLnJlc29sdmVBdXRvTG9ja1RhcmdldCgpO1xuICAgICAgaWYgKHRhcmdldCkge1xuICAgICAgICBjb25zdCBkeCA9IHRhcmdldC54IC0gdGhpcy5wbGF5ZXJYO1xuICAgICAgICBjb25zdCBkeiA9IHRhcmdldC56IC0gdGhpcy5wbGF5ZXJaO1xuICAgICAgICBjb25zdCB0YXJnZXRXb3JsZFlhdyA9IE1hdGguYXRhbjIoLWR4LCAtZHopO1xuICAgICAgICBjb25zdCBkZXNpcmVkUmVsWWF3ID0gd3JhcEFuZ2xlKHRhcmdldFdvcmxkWWF3IC0gdGhpcy5wbGF5ZXJZYXcpO1xuICAgICAgICBjb25zdCBkaWZmID0gd3JhcEFuZ2xlKGRlc2lyZWRSZWxZYXcgLSB0aGlzLmNhbVJlbFlhdyk7XG4gICAgICAgIGNvbnN0IGsgPSBNYXRoLm1pbigxLCBkdCAqIDcuNSk7XG4gICAgICAgIHRoaXMuY2FtUmVsWWF3ID0gd3JhcEFuZ2xlKHRoaXMuY2FtUmVsWWF3ICsgZGlmZiAqIGspO1xuICAgICAgICB0aGlzLmNhbVBpdGNoICs9IChDQU1fUElUQ0hfREVGQVVMVCAtIHRoaXMuY2FtUGl0Y2gpICogTWF0aC5taW4oMSwgZHQgKiA0LjApO1xuXG4gICAgICAgIHRoaXMuYXV0b0xvY2tSaW5nLnZpc2libGUgPSB0cnVlO1xuICAgICAgICB0aGlzLmF1dG9Mb2NrUmluZy5wb3NpdGlvbi5zZXQodGFyZ2V0LngsIDAuMjgsIHRhcmdldC56KTtcbiAgICAgICAgdGhpcy5hdXRvTG9ja1Jpbmcucm90YXRpb24ueiA9IC10aGlzLnNpbVRpbWUgKiAzLjI7XG4gICAgICAgIGNvbnN0IG1hdCA9IHRoaXMuYXV0b0xvY2tSaW5nLm1hdGVyaWFsIGFzIFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsO1xuICAgICAgICBtYXQuY29sb3Iuc2V0SGV4KHRhcmdldC5raW5kID09PSAna3Jha2VuJyA/IDB4ZDk4MGZmIDogMHhmZjVjYTgpO1xuICAgICAgICB0aGlzLmF1dG9Mb2NrUmluZy5zY2FsZS5zZXRTY2FsYXIoXG4gICAgICAgICAgdGFyZ2V0LmtpbmQgPT09ICdrcmFrZW4nID8gMi40NSA6IHRhcmdldC5zaGlwLmlzRmxhZ3NoaXAgPyAyLjA1IDogMS4zNSxcbiAgICAgICAgKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIE5vIGxpdmluZyBlbmVtaWVzOiBzbW9vdGhseSByZXR1cm4gdG8gZnJvbnQtZm9sbG93aW5nIGNhbWVyYVxuICAgICAgICB0aGlzLmF1dG9Mb2NrUmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIGNvbnN0IGsgPSBNYXRoLm1pbigxLCBkdCAqIDYuNSk7XG4gICAgICAgIHRoaXMuY2FtUmVsWWF3ID0gd3JhcEFuZ2xlKHRoaXMuY2FtUmVsWWF3ICogKDEgLSBrKSk7XG4gICAgICAgIHRoaXMuY2FtUGl0Y2ggKz0gKENBTV9QSVRDSF9ERUZBVUxUIC0gdGhpcy5jYW1QaXRjaCkgKiBrO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmF1dG9Mb2NrUmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgICBpZiAodGhpcy5jYW1SZXNldHRpbmcpIHtcbiAgICAgICAgY29uc3QgayA9IE1hdGgubWluKDEsIGR0ICogOC41KTtcbiAgICAgICAgdGhpcy5jYW1SZWxZYXcgPSB3cmFwQW5nbGUodGhpcy5jYW1SZWxZYXcgKiAoMSAtIGspKTtcbiAgICAgICAgdGhpcy5jYW1QaXRjaCArPSAoQ0FNX1BJVENIX0RFRkFVTFQgLSB0aGlzLmNhbVBpdGNoKSAqIGs7XG4gICAgICAgIGlmIChNYXRoLmFicyh0aGlzLmNhbVJlbFlhdykgPCAwLjAxNSAmJiBNYXRoLmFicyh0aGlzLmNhbVBpdGNoIC0gQ0FNX1BJVENIX0RFRkFVTFQpIDwgMC4wMSkge1xuICAgICAgICAgIHRoaXMuY2FtUmVsWWF3ID0gMDtcbiAgICAgICAgICB0aGlzLmNhbVBpdGNoID0gQ0FNX1BJVENIX0RFRkFVTFQ7XG4gICAgICAgICAgdGhpcy5jYW1SZXNldHRpbmcgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGxldCBzaGFrZVggPSAwO1xuICAgIGxldCBzaGFrZVkgPSAwO1xuICAgIGlmICh0aGlzLnNoYWtlVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnNoYWtlVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnNoYWtlVGltZXIgLSBkdCk7XG4gICAgICBjb25zdCBhbXAgPSB0aGlzLnNoYWtlTWFnbml0dWRlICogKHRoaXMuc2hha2VUaW1lciAvIDAuMzUpO1xuICAgICAgc2hha2VYID0gKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBhbXA7XG4gICAgICBzaGFrZVkgPSAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGFtcDtcbiAgICB9XG5cbiAgICBjb25zdCBjYW1Xb3JsZFlhdyA9IHdyYXBBbmdsZSh0aGlzLnBsYXllcllhdyArIHRoaXMuY2FtUmVsWWF3KTtcbiAgICBjb25zdCBjYW1Gd2QgPSBmb3J3YXJkVmVjKGNhbVdvcmxkWWF3KTtcbiAgICBjb25zdCBjYW1EaXN0ID0gdGhpcy50dXJib0FjdGl2ZVRpbWVyID4gMCA/IENBTV9ESVNUX1RVUkJPIDogQ0FNX0RJU1RfREVGQVVMVDtcbiAgICBjb25zdCBob3JpekRpc3QgPSBjYW1EaXN0ICogTWF0aC5jb3ModGhpcy5jYW1QaXRjaCk7XG4gICAgY29uc3QgdmVydERpc3QgPSBjYW1EaXN0ICogTWF0aC5zaW4odGhpcy5jYW1QaXRjaCk7XG5cbiAgICBjb25zdCB0YXJnZXRYID0gdGhpcy5wbGF5ZXJYIC0gY2FtRndkLnggKiBob3JpekRpc3QgKyBzaGFrZVg7XG4gICAgY29uc3QgdGFyZ2V0WSA9IE1hdGgubWF4KDQuNSwgdmVydERpc3QgKyAxLjQpICsgc2hha2VZO1xuICAgIGNvbnN0IHRhcmdldFogPSB0aGlzLnBsYXllclogLSBjYW1Gd2QueiAqIGhvcml6RGlzdDtcblxuICAgIHRoaXMud29ybGQuY2FtZXJhLnBvc2l0aW9uLnNldCh0YXJnZXRYLCB0YXJnZXRZLCB0YXJnZXRaKTtcbiAgICAvLyBMb29rIHNsaWdodGx5IGFoZWFkIG9mIHBsYXllciBhbG9uZyBjYW1lcmEgdmlldyBzbyBwbGF5ZXIgc2hpcCBzdGF5cyBmcmFtZWQgaW4gbG93ZXItY2VudGVyIHdpdGggd2lkZSBob3Jpem9uIHNreSAmIGNsb3Vkc1xuICAgIHRoaXMud29ybGQuY2FtZXJhLmxvb2tBdChcbiAgICAgIHRoaXMucGxheWVyWCArIGNhbUZ3ZC54ICogMTEuMCxcbiAgICAgIDIuMSxcbiAgICAgIHRoaXMucGxheWVyWiArIGNhbUZ3ZC56ICogMTEuMCxcbiAgICApO1xuICAgIHRoaXMud29ybGQuY2FtZXJhLnVwZGF0ZU1hdHJpeFdvcmxkKCk7XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaFZveWFnZShzdXJ2aXZlZDogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLmxlZnRMb2NrUmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy5yaWdodExvY2tSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLmF1dG9Mb2NrUmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy50dXJib0F1cmFNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnBsYXllckFyY0dyb3VwLnZpc2libGUgPSBmYWxzZTtcblxuICAgIGNvbnN0IHJlZ3VsYXJTdW5rID0gTWF0aC5tYXgoMCwgdGhpcy5zdW5rQ291bnQgLSAodGhpcy5mbGFnc2hpcERlZmVhdGVkID8gMSA6IDApKTtcbiAgICBjb25zdCBzdW5rU2NvcmUgPSByZWd1bGFyU3VuayAqIDIwMDtcbiAgICBjb25zdCB0cmVhc3VyZVNjb3JlID0gdGhpcy50cmVhc3VyZUNvdW50ICogMTUwO1xuICAgIGNvbnN0IHN1cnZpdmVTY29yZSA9IHN1cnZpdmVkID8gNTAwICsgdGhpcy5ocCAqIDIwMCA6IDA7XG4gICAgY29uc3QgdG90YWxTY29yZSA9IHN1bmtTY29yZSArIHRyZWFzdXJlU2NvcmUgKyB0aGlzLmJvc3NTY29yZSArIHN1cnZpdmVTY29yZTtcbiAgICB0aGlzLnNjb3JlID0gdG90YWxTY29yZTtcblxuICAgIGNvbnN0IGJvc3NEZWZlYXRlZENvdW50ID0gKHRoaXMuZmxhZ3NoaXBEZWZlYXRlZCA/IDEgOiAwKSArICh0aGlzLmtyYWtlbkRlZmVhdGVkID8gMSA6IDApO1xuICAgIGNvbnN0IGJyZWFrZG93bjogU2NvcmVCcmVha2Rvd24gPSB7XG4gICAgICBzdW5rQ291bnQ6IHRoaXMuc3Vua0NvdW50LFxuICAgICAgc3Vua1Njb3JlLFxuICAgICAgdHJlYXN1cmVDb3VudDogdGhpcy50cmVhc3VyZUNvdW50LFxuICAgICAgdHJlYXN1cmVTY29yZSxcbiAgICAgIGJvc3NEZWZlYXRlZENvdW50LFxuICAgICAgYm9zc1Njb3JlOiB0aGlzLmJvc3NTY29yZSxcbiAgICAgIHN1cnZpdmVTY29yZSxcbiAgICAgIHRvdGFsU2NvcmUsXG4gICAgICBzdXJ2aXZlZCxcbiAgICAgIGZsYWdzaGlwRGVmZWF0ZWQ6IHRoaXMuZmxhZ3NoaXBEZWZlYXRlZCxcbiAgICAgIGtyYWtlbkRlZmVhdGVkOiB0aGlzLmtyYWtlbkRlZmVhdGVkLFxuICAgICAgdENyb3NzSGl0czogdGhpcy50Q3Jvc3NIaXRzLFxuICAgIH07XG5cbiAgICBjb25zdCBydW5JZCA9IGAke0RhdGUubm93KCl9XyR7TWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMTAwMDApfWA7XG4gICAgY29uc3Qgb3V0Y29tZTogTGVhZGVyYm9hcmRFbnRyeVsnb3V0Y29tZSddID0gIXN1cnZpdmVkXG4gICAgICA/ICdcdTZDODhcdTZDQTEnXG4gICAgICA6IHRoaXMuZmxhZ3NoaXBEZWZlYXRlZCAmJiB0aGlzLmtyYWtlbkRlZmVhdGVkXG4gICAgICAgID8gJ1x1NTIzNlx1ODk4NydcbiAgICAgICAgOiAnXHU1QjhDXHU4RDcwJztcblxuICAgIGNvbnN0IGVudHJ5OiBMZWFkZXJib2FyZEVudHJ5ID0ge1xuICAgICAgaWQ6IHJ1bklkLFxuICAgICAgc2NvcmU6IHRvdGFsU2NvcmUsXG4gICAgICBzdW5rOiB0aGlzLnN1bmtDb3VudCxcbiAgICAgIHRyZWFzdXJlczogdGhpcy50cmVhc3VyZUNvdW50LFxuICAgICAgYm9zc2VzOiBib3NzRGVmZWF0ZWRDb3VudCxcbiAgICAgIG91dGNvbWUsXG4gICAgfTtcblxuICAgIHRoaXMuZW1pdEh1ZCgpO1xuICAgIHZvaWQgcmVjb3JkUnVuVG9Ub3A1KGVudHJ5KS50aGVuKCh0b3A1KSA9PiB7XG4gICAgICB0aGlzLm9uR2FtZU92ZXIoYnJlYWtkb3duLCB0b3A1LCBydW5JZCk7XG4gICAgfSk7XG4gIH1cblxuICBnZXRBdXRvTG9ja1RhcmdldExhYmVsKCk6IHN0cmluZyB8IG51bGwge1xuICAgIGNvbnN0IHQgPSB0aGlzLnJlc29sdmVBdXRvTG9ja1RhcmdldCgpO1xuICAgIHJldHVybiB0ID8gdC5sYWJlbCA6IG51bGw7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVMb2NrUmV0aWNsZSgpOiBMb2NrUmV0aWNsZVNuYXBzaG90IHtcbiAgICBpZiAoIXRoaXMuYXV0b0xvY2tFbmFibGVkIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHtcbiAgICAgIHJldHVybiB7IHZpc2libGU6IGZhbHNlLCB4Tm9ybTogMC41LCB5Tm9ybTogMC41LCBsYWJlbDogJycsIGlzS3Jha2VuOiBmYWxzZSB9O1xuICAgIH1cbiAgICBjb25zdCB0YXJnZXQgPSB0aGlzLnJlc29sdmVBdXRvTG9ja1RhcmdldCgpO1xuICAgIGlmICghdGFyZ2V0KSB7XG4gICAgICByZXR1cm4geyB2aXNpYmxlOiBmYWxzZSwgeE5vcm06IDAuNSwgeU5vcm06IDAuNSwgbGFiZWw6ICcnLCBpc0tyYWtlbjogZmFsc2UgfTtcbiAgICB9XG4gICAgY29uc3Qgd29ybGRZID0gdGFyZ2V0LmtpbmQgPT09ICdrcmFrZW4nID8gMTAuNCA6IHRhcmdldC5zaGlwLmlzRmxhZ3NoaXAgPyAzLjUgOiAyLjM7XG4gICAgdGhpcy5wcm9qVmVjLnNldCh0YXJnZXQueCwgd29ybGRZLCB0YXJnZXQueikucHJvamVjdCh0aGlzLndvcmxkLmNhbWVyYSk7XG4gICAgLy8geiA+IDEgbWVhbnMgYmVoaW5kIHRoZSBjYW1lcmFcbiAgICBpZiAodGhpcy5wcm9qVmVjLnogPiAxLjApIHtcbiAgICAgIHJldHVybiB7IHZpc2libGU6IGZhbHNlLCB4Tm9ybTogMC41LCB5Tm9ybTogMC41LCBsYWJlbDogdGFyZ2V0LmxhYmVsLCBpc0tyYWtlbjogdGFyZ2V0LmtpbmQgPT09ICdrcmFrZW4nIH07XG4gICAgfVxuICAgIGNvbnN0IHhOb3JtID0gTWF0aC5tYXgoMC4wNiwgTWF0aC5taW4oMC45NCwgKHRoaXMucHJvalZlYy54ICsgMSkgKiAwLjUpKTtcbiAgICBjb25zdCB5Tm9ybSA9IE1hdGgubWF4KDAuMTQsIE1hdGgubWluKDAuNzYsICgxIC0gdGhpcy5wcm9qVmVjLnkpICogMC41KSk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHZpc2libGU6IHRydWUsXG4gICAgICB4Tm9ybSxcbiAgICAgIHlOb3JtLFxuICAgICAgbGFiZWw6IHRhcmdldC5sYWJlbCxcbiAgICAgIGlzS3Jha2VuOiB0YXJnZXQua2luZCA9PT0gJ2tyYWtlbicsXG4gICAgfTtcbiAgfVxuXG4gIGdldEh1ZFNuYXBzaG90KCk6IEh1ZFNuYXBzaG90IHtcbiAgICBjb25zdCBmbGFnc2hpcCA9IHRoaXMuZW5lbWllcy5maW5kKChlKSA9PiBlLmlzRmxhZ3NoaXAgJiYgIWUuc2lua2luZyk7XG4gICAgY29uc3QgbGl2aW5nS3Jha2VuID0gdGhpcy5rcmFrZW4gJiYgIXRoaXMua3Jha2VuLnNpbmtpbmcgPyB0aGlzLmtyYWtlbiA6IG51bGw7XG5cbiAgICBsZXQgZGFzaFN0YXRlOiBIdWRTbmFwc2hvdFsnZGFzaFN0YXRlJ10gPSAncmVhZHknO1xuICAgIGxldCBkYXNoUmF0aW8gPSAxO1xuICAgIGlmICh0aGlzLnR1cmJvQWN0aXZlVGltZXIgPiAwKSB7XG4gICAgICBkYXNoU3RhdGUgPSAnYWN0aXZlJztcbiAgICAgIGRhc2hSYXRpbyA9IHRoaXMudHVyYm9BY3RpdmVUaW1lciAvIFRVUkJPX0RVUkFUSU9OO1xuICAgIH0gZWxzZSBpZiAodGhpcy50dXJib0Nvb2xkb3duVGltZXIgPiAwKSB7XG4gICAgICBkYXNoU3RhdGUgPSAncmVjaGFyZ2luZyc7XG4gICAgICBkYXNoUmF0aW8gPSAxIC0gdGhpcy50dXJib0Nvb2xkb3duVGltZXIgLyBUVVJCT19DT09MRE9XTjtcbiAgICB9XG5cbiAgICBsZXQgdVR1cm5TdGF0ZTogSHVkU25hcHNob3RbJ3VUdXJuU3RhdGUnXSA9ICdyZWFkeSc7XG4gICAgbGV0IHVUdXJuUmF0aW8gPSAxO1xuICAgIGlmICh0aGlzLnVUdXJuQWN0aXZlKSB7XG4gICAgICB1VHVyblN0YXRlID0gJ2FjdGl2ZSc7XG4gICAgICB1VHVyblJhdGlvID0gTWF0aC5tYXgoMCwgMSAtIHRoaXMudVR1cm5FbGFwc2VkIC8gVVRVUk5fRFVSQVRJT04pO1xuICAgIH0gZWxzZSBpZiAodGhpcy51VHVybkNvb2xkb3duID4gMCkge1xuICAgICAgdVR1cm5TdGF0ZSA9ICdjb29sZG93bic7XG4gICAgICB1VHVyblJhdGlvID0gTWF0aC5tYXgoMCwgMSAtIHRoaXMudVR1cm5Db29sZG93biAvIFVUVVJOX0NPT0xET1dOKTtcbiAgICB9XG5cbiAgICBjb25zdCBlZmZlY3RpdmVTcGVlZCA9XG4gICAgICB0aGlzLnR1cmJvQWN0aXZlVGltZXIgPiAwID8gTWF0aC5tYXgodGhpcy5wbGF5ZXJTcGVlZCAqIDIuMCwgMzIuMCkgOiB0aGlzLnBsYXllclNwZWVkO1xuICAgIGNvbnN0IHNwZWVkUmF0aW8gPSBNYXRoLm1heCgwLjE1LCBNYXRoLm1pbigxLCB0aGlzLnBsYXllclNwZWVkIC8gUExBWUVSX0NSVUlTRV9TUEVFRCkpO1xuXG4gICAgY29uc3QgcmFkYXJFbmVtaWVzOiBSYWRhclNoaXBCbGlwW10gPSBbXTtcbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzKSB7XG4gICAgICBpZiAoZS5zaW5raW5nKSBjb250aW51ZTtcbiAgICAgIHJhZGFyRW5lbWllcy5wdXNoKHtcbiAgICAgICAgZHg6IGUueCAtIHRoaXMucGxheWVyWCxcbiAgICAgICAgZHo6IGUueiAtIHRoaXMucGxheWVyWixcbiAgICAgICAgeWF3OiBlLnlhdyxcbiAgICAgICAga2luZDogZS5pc0ZsYWdzaGlwID8gJ2ZsYWdzaGlwJyA6ICdlbmVteScsXG4gICAgICB9KTtcbiAgICB9XG4gICAgaWYgKGxpdmluZ0tyYWtlbikge1xuICAgICAgcmFkYXJFbmVtaWVzLnB1c2goe1xuICAgICAgICBkeDogbGl2aW5nS3Jha2VuLnggLSB0aGlzLnBsYXllclgsXG4gICAgICAgIGR6OiBsaXZpbmdLcmFrZW4ueiAtIHRoaXMucGxheWVyWixcbiAgICAgICAgeWF3OiBsaXZpbmdLcmFrZW4ueWF3LFxuICAgICAgICBraW5kOiAna3Jha2VuJyxcbiAgICAgIH0pO1xuICAgIH1cbiAgICBjb25zdCByYWRhckNoZXN0czogUmFkYXJDaGVzdEJsaXBbXSA9IHRoaXMuY2hlc3RzLm1hcCgoYykgPT4gKHtcbiAgICAgIGR4OiBjLnggLSB0aGlzLnBsYXllclgsXG4gICAgICBkejogYy56IC0gdGhpcy5wbGF5ZXJaLFxuICAgIH0pKTtcblxuICAgIGNvbnN0IGNhbVdvcmxkWWF3ID0gd3JhcEFuZ2xlKHRoaXMucGxheWVyWWF3ICsgdGhpcy5jYW1SZWxZYXcpO1xuICAgIGNvbnN0IHZGb3ZSYWQgPSBUSFJFRS5NYXRoVXRpbHMuZGVnVG9SYWQodGhpcy53b3JsZC5jYW1lcmEuZm92KTtcbiAgICBjb25zdCBoRm92UmFkID0gMiAqIE1hdGguYXRhbihNYXRoLnRhbih2Rm92UmFkIC8gMikgKiB0aGlzLndvcmxkLmNhbWVyYS5hc3BlY3QpO1xuXG4gICAgY29uc3Qga2V5U3RlZXJYID0gKHRoaXMua2V5VHVyblJpZ2h0ID8gMSA6IDApIC0gKHRoaXMua2V5VHVybkxlZnQgPyAxIDogMCk7XG4gICAgY29uc3Qga2V5Q2FtWCA9ICh0aGlzLmtleUNhbVJpZ2h0ID8gMSA6IDApIC0gKHRoaXMua2V5Q2FtTGVmdCA/IDEgOiAwKTtcbiAgICBjb25zdCBrZXlDYW1ZID0gKHRoaXMua2V5Q2FtVXAgPyAxIDogMCkgLSAodGhpcy5rZXlDYW1Eb3duID8gMSA6IDApO1xuXG4gICAgY29uc3QgbG9ja1JldGljbGUgPSB0aGlzLmNvbXB1dGVMb2NrUmV0aWNsZSgpO1xuICAgIGNvbnN0IG1pblJlbG9hZCA9IE1hdGgubWluKHRoaXMubGVmdFJlbG9hZCwgdGhpcy5yaWdodFJlbG9hZCwgdGhpcy5mcm9udFJlbG9hZCk7XG5cbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIGNvdW50ZG93blZhbHVlOiBNYXRoLmNlaWwodGhpcy5jb3VudGRvd25UaW1lciksXG4gICAgICB0aW1lTGVmdDogdGhpcy50aW1lTGVmdCxcbiAgICAgIGhwOiB0aGlzLmhwLFxuICAgICAgbWF4SHA6IFBMQVlFUl9NQVhfSFAsXG4gICAgICBzdW5rOiB0aGlzLnN1bmtDb3VudCxcbiAgICAgIHRyZWFzdXJlczogdGhpcy50cmVhc3VyZUNvdW50LFxuICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICBzcGVlZEtub3RzOiBNYXRoLnJvdW5kKGVmZmVjdGl2ZVNwZWVkICogMS40KSxcbiAgICAgIHNhbHZvUmVsb2FkUmF0aW86IDEgLSBtaW5SZWxvYWQgLyBDQU5OT05fUkVMT0FELFxuICAgICAgbGVmdEluUmFuZ2U6IHRoaXMubGVmdFRhcmdldCAhPT0gbnVsbCxcbiAgICAgIHJpZ2h0SW5SYW5nZTogdGhpcy5yaWdodFRhcmdldCAhPT0gbnVsbCxcbiAgICAgIGZyb250SW5SYW5nZTogdGhpcy5mcm9udFRhcmdldCAhPT0gbnVsbCxcbiAgICAgIGxlZnRUQ3Jvc3M6IEJvb2xlYW4odGhpcy5sZWZ0VGFyZ2V0Py5pc1RDcm9zcyksXG4gICAgICByaWdodFRDcm9zczogQm9vbGVhbih0aGlzLnJpZ2h0VGFyZ2V0Py5pc1RDcm9zcyksXG4gICAgICBicmFraW5nOiB0aGlzLmlzQnJha2luZyxcbiAgICAgIHNwZWVkUmF0aW8sXG4gICAgICBkYXNoU3RhdGUsXG4gICAgICBkYXNoUmF0aW8sXG4gICAgICB1VHVyblN0YXRlLFxuICAgICAgdVR1cm5Db29sZG93bjogdGhpcy51VHVybkNvb2xkb3duLFxuICAgICAgdVR1cm5SYXRpbyxcbiAgICAgIHN0ZWVyWDogTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIHRoaXMuc3RpY2tTdGVlclggKyBrZXlTdGVlclgpKSxcbiAgICAgIGNhbVN0aWNrWDogTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIHRoaXMuc3RpY2tDYW1YICsga2V5Q2FtWCkpLFxuICAgICAgY2FtU3RpY2tZOiBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgdGhpcy5zdGlja0NhbVkgKyBrZXlDYW1ZKSksXG4gICAgICBhdXRvTG9ja0VuYWJsZWQ6IHRoaXMuYXV0b0xvY2tFbmFibGVkLFxuICAgICAgYXV0b0xvY2tMb2NrZWQ6IGxvY2tSZXRpY2xlLnZpc2libGUsXG4gICAgICBsb2NrUmV0aWNsZSxcbiAgICAgIGZsYWdzaGlwQWN0aXZlOiBCb29sZWFuKGZsYWdzaGlwKSxcbiAgICAgIGZsYWdzaGlwSHBSYXRpbzogZmxhZ3NoaXAgPyBmbGFnc2hpcC5ocCAvIGZsYWdzaGlwLm1heEhwIDogMCxcbiAgICAgIGtyYWtlbkFjdGl2ZTogQm9vbGVhbihsaXZpbmdLcmFrZW4pLFxuICAgICAga3Jha2VuSHBSYXRpbzogbGl2aW5nS3Jha2VuID8gbGl2aW5nS3Jha2VuLmhwIC8gbGl2aW5nS3Jha2VuLm1heEhwIDogMCxcbiAgICAgIGJhbm5lclRleHQ6IHRoaXMuYmFubmVyVGV4dCxcbiAgICAgIHRDcm9zc0Jhbm5lclRleHQ6IHRoaXMudENyb3NzQmFubmVyVGV4dCxcbiAgICAgIHJhZGFyOiB7XG4gICAgICAgIHBsYXllcllhdzogdGhpcy5wbGF5ZXJZYXcsXG4gICAgICAgIGNhbVdvcmxkWWF3LFxuICAgICAgICBmb3ZSYWQ6IGhGb3ZSYWQsXG4gICAgICAgIHJhbmdlOiBSQURBUl9SQU5HRSxcbiAgICAgICAgcGxheWVyUmFuZ2U6IFBMQVlFUl9DQU5OT05fUkFOR0UsXG4gICAgICAgIGVuZW1pZXM6IHJhZGFyRW5lbWllcyxcbiAgICAgICAgY2hlc3RzOiByYWRhckNoZXN0cyxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZW1pdEh1ZCgpOiB2b2lkIHtcbiAgICB0aGlzLm9uSHVkVXBkYXRlKHRoaXMuZ2V0SHVkU25hcHNob3QoKSk7XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHR5cGUgeyBMZWFkZXJib2FyZEVudHJ5IH0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IFNUT1JBR0VfS0VZID0gJ3l1a2lub192b3lhZ2VfdG9wNV92MSc7XG5sZXQgbWVtb3J5RmFsbGJhY2s6IExlYWRlcmJvYXJkRW50cnlbXSA9IFtdO1xuXG5mdW5jdGlvbiBzYW5pdGl6ZUVudHJpZXMocmF3OiB1bmtub3duKTogTGVhZGVyYm9hcmRFbnRyeVtdIHtcbiAgaWYgKCFBcnJheS5pc0FycmF5KHJhdykpIHJldHVybiBbXTtcbiAgY29uc3QgdmFsaWQ6IExlYWRlcmJvYXJkRW50cnlbXSA9IFtdO1xuICBmb3IgKGNvbnN0IGl0ZW0gb2YgcmF3KSB7XG4gICAgaWYgKCFpdGVtIHx8IHR5cGVvZiBpdGVtICE9PSAnb2JqZWN0JykgY29udGludWU7XG4gICAgY29uc3Qgb2JqID0gaXRlbSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPjtcbiAgICBjb25zdCBzY29yZSA9IE51bWJlcihvYmouc2NvcmUpO1xuICAgIGlmICghTnVtYmVyLmlzRmluaXRlKHNjb3JlKSB8fCBzY29yZSA8IDApIGNvbnRpbnVlO1xuICAgIHZhbGlkLnB1c2goe1xuICAgICAgaWQ6IHR5cGVvZiBvYmouaWQgPT09ICdzdHJpbmcnID8gb2JqLmlkIDogYCR7RGF0ZS5ub3coKX1fJHtNYXRoLnJhbmRvbSgpfWAsXG4gICAgICBzY29yZTogTWF0aC5mbG9vcihzY29yZSksXG4gICAgICBzdW5rOiBOdW1iZXIuaXNGaW5pdGUoTnVtYmVyKG9iai5zdW5rKSkgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKE51bWJlcihvYmouc3VuaykpKSA6IDAsXG4gICAgICB0cmVhc3VyZXM6IE51bWJlci5pc0Zpbml0ZShOdW1iZXIob2JqLnRyZWFzdXJlcykpID8gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihOdW1iZXIob2JqLnRyZWFzdXJlcykpKSA6IDAsXG4gICAgICBib3NzZXM6IE51bWJlci5pc0Zpbml0ZShOdW1iZXIob2JqLmJvc3NlcykpID8gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihOdW1iZXIob2JqLmJvc3NlcykpKSA6IDAsXG4gICAgICBvdXRjb21lOlxuICAgICAgICBvYmoub3V0Y29tZSA9PT0gJ1x1NTIzNlx1ODk4NycgfHwgb2JqLm91dGNvbWUgPT09ICdcdTZDODhcdTZDQTEnIHx8IG9iai5vdXRjb21lID09PSAnXHU1QjhDXHU4RDcwJ1xuICAgICAgICAgID8gb2JqLm91dGNvbWVcbiAgICAgICAgICA6ICdcdTVCOENcdThENzAnLFxuICAgIH0pO1xuICB9XG4gIHZhbGlkLnNvcnQoKGEsIGIpID0+IGIuc2NvcmUgLSBhLnNjb3JlKTtcbiAgcmV0dXJuIHZhbGlkLnNsaWNlKDAsIDUpO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlU2FmZSgpOiBMZWFkZXJib2FyZEVudHJ5W10gfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBjb25zdCB0ZXh0ID0gd2luZG93LmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShTVE9SQUdFX0tFWSk7XG4gICAgaWYgKCF0ZXh0KSByZXR1cm4gbnVsbDtcbiAgICByZXR1cm4gc2FuaXRpemVFbnRyaWVzKEpTT04ucGFyc2UodGV4dCkpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZVNhZmUoZW50cmllczogTGVhZGVyYm9hcmRFbnRyeVtdKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgd2luZG93LmxvY2FsU3RvcmFnZT8uc2V0SXRlbShTVE9SQUdFX0tFWSwgSlNPTi5zdHJpbmdpZnkoZW50cmllcykpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgU2VjdXJpdHlFcnJvciAvIHF1b3RhIGVycm9yczsgaW4tbWVtb3J5IGZhbGxiYWNrIHN0YXlzIGFjdGl2ZS5cbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFRvcDUoKTogUHJvbWlzZTxMZWFkZXJib2FyZEVudHJ5W10+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBsb2FkZWQgPSBhd2FpdCBsb2FkU3RhdGU8TGVhZGVyYm9hcmRFbnRyeVtdPihTVE9SQUdFX0tFWSwgW10pO1xuICAgIGNvbnN0IGNsZWFuID0gc2FuaXRpemVFbnRyaWVzKGxvYWRlZCk7XG4gICAgaWYgKGNsZWFuLmxlbmd0aCA+IDApIHtcbiAgICAgIG1lbW9yeUZhbGxiYWNrID0gY2xlYW47XG4gICAgICB3cml0ZUxvY2FsU3RvcmFnZVNhZmUoY2xlYW4pO1xuICAgICAgcmV0dXJuIGNsZWFuO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSAvIG1lbW9yeSBmYWxsYmFja1xuICB9XG4gIGNvbnN0IGxvY2FsID0gcmVhZExvY2FsU3RvcmFnZVNhZmUoKTtcbiAgaWYgKGxvY2FsICYmIGxvY2FsLmxlbmd0aCA+IDApIHtcbiAgICBtZW1vcnlGYWxsYmFjayA9IGxvY2FsO1xuICAgIHJldHVybiBsb2NhbDtcbiAgfVxuICByZXR1cm4gWy4uLm1lbW9yeUZhbGxiYWNrXTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHJlY29yZFJ1blRvVG9wNShlbnRyeTogTGVhZGVyYm9hcmRFbnRyeSk6IFByb21pc2U8TGVhZGVyYm9hcmRFbnRyeVtdPiB7XG4gIGNvbnN0IGN1cnJlbnQgPSBhd2FpdCBsb2FkVG9wNSgpO1xuICBjb25zdCBtZXJnZWQgPSBzYW5pdGl6ZUVudHJpZXMoWy4uLmN1cnJlbnQsIGVudHJ5XSk7XG4gIG1lbW9yeUZhbGxiYWNrID0gbWVyZ2VkO1xuICB3cml0ZUxvY2FsU3RvcmFnZVNhZmUobWVyZ2VkKTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBzYXZlU3RhdGUoU1RPUkFHRV9LRVksIG1lcmdlZCk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIFNhZmUgZmFsbGJhY2sgYWxyZWFkeSB1cGRhdGVkXG4gIH1cbiAgcmV0dXJuIG1lcmdlZDtcbn1cbiIsICJpbXBvcnQgdHlwZSB7IEh1ZFNuYXBzaG90LCBMZWFkZXJib2FyZEVudHJ5LCBSYWRhclNuYXBzaG90LCBTY29yZUJyZWFrZG93biB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBOYXZhbEdhbWUgfSBmcm9tICcuL2dhbWUnO1xuaW1wb3J0IHsgbG9hZFRvcDUgfSBmcm9tICcuL3N0b3JhZ2UnO1xuXG5leHBvcnQgY2xhc3MgR2FtZVVJIHtcbiAgcHJpdmF0ZSBnYW1lOiBOYXZhbEdhbWU7XG5cbiAgcHJpdmF0ZSBzY3JlZW5UaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY3JlZW4tdGl0bGUnKSE7XG4gIHByaXZhdGUgaHVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZCcpITtcbiAgcHJpdmF0ZSBjb3VudGRvd25PdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvdW50ZG93bi1vdmVybGF5JykhO1xuICBwcml2YXRlIGNvdW50ZG93bk51bSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3VudGRvd24tbnVtJykhO1xuICBwcml2YXRlIGNvdW50ZG93blN1YiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3VudGRvd24tc3ViJykhO1xuICBwcml2YXRlIHNjcmVlblJlc3VsdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzY3JlZW4tcmVzdWx0JykhO1xuXG4gIHByaXZhdGUgbW9kYWxIb3d0byA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdtb2RhbC1ob3d0bycpITtcbiAgcHJpdmF0ZSBtb2RhbFJhbmtpbmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnbW9kYWwtcmFua2luZycpITtcbiAgcHJpdmF0ZSBtb2RhbFBhdXNlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXBhdXNlJykhO1xuXG4gIHByaXZhdGUgYnRuU3RhcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXN0YXJ0JykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuSG93dG8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWhvd3RvJykhO1xuICBwcml2YXRlIGJ0blJhbmtpbmcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJhbmtpbmcnKSE7XG4gIHByaXZhdGUgYnRuQ2xvc2VIb3d0byA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2xvc2UtaG93dG8nKSE7XG4gIHByaXZhdGUgYnRuQ2xvc2VSYW5raW5nID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jbG9zZS1yYW5raW5nJykhO1xuXG4gIHByaXZhdGUgYnRuUGF1c2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlJykhO1xuICBwcml2YXRlIGJ0blJlc3VtZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmVzdW1lJykhO1xuICBwcml2YXRlIGJ0blBhdXNlUmV0cnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlLXJldHJ5JykhO1xuICBwcml2YXRlIGJ0blBhdXNlVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXBhdXNlLXRpdGxlJykhO1xuXG4gIHByaXZhdGUgYnRuUmV0cnkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJldHJ5JykhO1xuICBwcml2YXRlIGJ0blRvVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRvLXRpdGxlJykhO1xuXG4gIC8vIEhVRCByZWFkb3V0c1xuICBwcml2YXRlIGh1ZEhwTnVtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1ocC1udW0nKSE7XG4gIHByaXZhdGUgaHVkSHBQaXBzID0gQXJyYXkuZnJvbShkb2N1bWVudC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignI2h1ZC1ocC1waXBzIC5ocC1waXAnKSk7XG4gIHByaXZhdGUgaHVkVGltZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdGltZScpITtcbiAgcHJpdmF0ZSBodWRTdW5rID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdW5rJykhO1xuICBwcml2YXRlIGh1ZFRyZWFzdXJlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10cmVhc3VyZScpITtcbiAgcHJpdmF0ZSBodWRTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2NvcmUnKSE7XG4gIHByaXZhdGUgaHVkU3BlZWQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNwZWVkJykhO1xuXG4gIHByaXZhdGUgYm9zc0JhckZsYWdzaGlwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jvc3MtYmFyLWZsYWdzaGlwJykhO1xuICBwcml2YXRlIGJvc3NGaWxsRmxhZ3NoaXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1maWxsLWZsYWdzaGlwJykhO1xuICBwcml2YXRlIGJvc3NIcEZsYWdzaGlwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jvc3MtaHAtZmxhZ3NoaXAnKSE7XG4gIHByaXZhdGUgYm9zc0JhcktyYWtlbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdib3NzLWJhci1rcmFrZW4nKSE7XG4gIHByaXZhdGUgYm9zc0ZpbGxLcmFrZW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1maWxsLWtyYWtlbicpITtcbiAgcHJpdmF0ZSBib3NzSHBLcmFrZW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1ocC1rcmFrZW4nKSE7XG4gIHByaXZhdGUgZXZlbnRCYW5uZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZXZlbnQtYmFubmVyJykhO1xuICBwcml2YXRlIHRDcm9zc0Jhbm5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0Y3Jvc3MtYmFubmVyJykhO1xuICBwcml2YXRlIGxvY2tSZXRpY2xlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xvY2stcmV0aWNsZScpITtcbiAgcHJpdmF0ZSBsb2NrUmV0aWNsZUxhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2xvY2stcmV0aWNsZS1sYWJlbCcpITtcblxuICAvLyBNaW5pLVJhZGFyXG4gIHByaXZhdGUgcmFkYXJDYW52YXMgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmFkYXItY2FudmFzJykgYXMgSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHByaXZhdGUgcmFkYXJDdHggPSB0aGlzLnJhZGFyQ2FudmFzLmdldENvbnRleHQoJzJkJyk7XG5cbiAgLy8gU3RlZXJpbmcgcmFpbCwgcmlnaHQgY2FtZXJhIHN0aWNrLCBBdXRvLUxvY2sgdG9nZ2xlICYgU2Fsdm8gRmlyZVxuICBwcml2YXRlIHN0aWNrU3RlZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RpY2stc3RlZXInKSE7XG4gIHByaXZhdGUgc3RpY2tTdGVlcktub2IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3RpY2stc3RlZXIta25vYicpITtcbiAgcHJpdmF0ZSBzdGlja0NhbSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGljay1jYW0nKSE7XG4gIHByaXZhdGUgc3RpY2tDYW1Lbm9iID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0aWNrLWNhbS1rbm9iJykhO1xuICBwcml2YXRlIGJ0bkF1dG9Mb2NrID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1hdXRvbG9jaycpITtcbiAgcHJpdmF0ZSBhdXRvTG9ja1N0YXRlTGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYXV0b2xvY2stc3RhdGUnKSE7XG4gIHByaXZhdGUgYnRuU2Fsdm8gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNhbHZvJykhO1xuICBwcml2YXRlIHN1YlNhbHZvID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N1Yi1zYWx2bycpITtcbiAgcHJpdmF0ZSBnYXVnZVNhbHZvID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLXNhbHZvJykhO1xuXG4gIC8vIEJvdHRvbSBtdWx0aS10b3VjaCBhY3Rpb24gYnV0dG9ucyAoXHU2RTFCXHU5MDFGIC8gXHUzMEMwXHUzMEMzXHUzMEI3XHUzMEU1IC8gVVx1MzBCRlx1MzBGQ1x1MzBGMylcbiAgcHJpdmF0ZSBidG5CcmFrZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tYnJha2UnKSE7XG4gIHByaXZhdGUgYnRuRGFzaCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZGFzaCcpITtcbiAgcHJpdmF0ZSBidG5VVHVybiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdXR1cm4nKSE7XG4gIHByaXZhdGUgc3ViQnJha2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3ViLWJyYWtlJykhO1xuICBwcml2YXRlIHN1YkRhc2ggPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3ViLWRhc2gnKSE7XG4gIHByaXZhdGUgc3ViVVR1cm4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnc3ViLXV0dXJuJykhO1xuICBwcml2YXRlIGdhdWdlQnJha2UgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ2F1Z2UtYnJha2UnKSE7XG4gIHByaXZhdGUgZ2F1Z2VEYXNoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dhdWdlLWRhc2gnKSE7XG4gIHByaXZhdGUgZ2F1Z2VVVHVybiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYXVnZS11dHVybicpITtcblxuICAvLyBSZXN1bHQgZWxlbWVudHNcbiAgcHJpdmF0ZSByZXN1bHRUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtdGl0bGUnKSE7XG4gIHByaXZhdGUgcmVzdWx0UXVvdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LXF1b3RlJykhO1xuICBwcml2YXRlIHJlc1N1bmtDb3VudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtc3Vuay1jb3VudCcpITtcbiAgcHJpdmF0ZSByZXNTdW5rU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLXN1bmstc2NvcmUnKSE7XG4gIHByaXZhdGUgcmVzVHJlYXN1cmVDb3VudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtdHJlYXN1cmUtY291bnQnKSE7XG4gIHByaXZhdGUgcmVzVHJlYXN1cmVTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtdHJlYXN1cmUtc2NvcmUnKSE7XG4gIHByaXZhdGUgcmVzQm9zc0xhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1ib3NzLWxhYmVsJykhO1xuICBwcml2YXRlIHJlc0Jvc3NTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtYm9zcy1zY29yZScpITtcbiAgcHJpdmF0ZSByZXNTdXJ2aXZlU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLXN1cnZpdmUtc2NvcmUnKSE7XG4gIHByaXZhdGUgcmVzVG90YWxTY29yZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtdG90YWwtc2NvcmUnKSE7XG4gIHByaXZhdGUgcmVzdWx0UmFua0xpc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LXJhbmstbGlzdCcpITtcbiAgcHJpdmF0ZSBtb2RhbFJhbmtMaXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21vZGFsLXJhbmstbGlzdCcpITtcblxuICAvLyBJbmRlcGVuZGVudCBtdWx0aS10b3VjaCBwb2ludGVyIElEc1xuICBwcml2YXRlIHN0ZWVyUG9pbnRlcklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBjYW1Qb2ludGVySWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNhbHZvUG9pbnRlcnMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgcHJpdmF0ZSBicmFrZVBvaW50ZXJzID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIHByaXZhdGUgZGFzaFBvaW50ZXJzID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIHByaXZhdGUgdVR1cm5Qb2ludGVycyA9IG5ldyBTZXQ8bnVtYmVyPigpO1xuXG4gIGNvbnN0cnVjdG9yKGdhbWU6IE5hdmFsR2FtZSkge1xuICAgIHRoaXMuZ2FtZSA9IGdhbWU7XG4gICAgdGhpcy5iaW5kQnV0dG9ucygpO1xuICAgIHRoaXMuYmluZE11bHRpVG91Y2hDb250cm9scygpO1xuICAgIHRoaXMuYmluZEtleWJvYXJkKCk7XG4gIH1cblxuICBtYXJrUmVhZHkoKTogdm9pZCB7XG4gICAgdGhpcy5idG5TdGFydC5kaXNhYmxlZCA9IGZhbHNlO1xuICAgIHRoaXMuYnRuU3RhcnQudGV4dENvbnRlbnQgPSAnXHU1MUZBXHU4MjJBJztcbiAgICB0aGlzLmJ0blN0YXJ0LnNldEF0dHJpYnV0ZSgnZGF0YS1nYXRlJywgJ3JlYWR5Jyk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRCdXR0b25zKCk6IHZvaWQge1xuICAgIHRoaXMuYnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmNsb3NlQWxsTW9kYWxzKCk7XG4gICAgICB0aGlzLnJlc2V0QWxsSW5wdXRzKCk7XG4gICAgICB0aGlzLmdhbWUuc3RhcnRWb3lhZ2UoKTtcbiAgICB9KTtcblxuICAgIHRoaXMuYnRuSG93dG8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLm1vZGFsSG93dG8uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSk7XG4gICAgdGhpcy5idG5DbG9zZUhvd3RvLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5tb2RhbEhvd3RvLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5SYW5raW5nLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgYXN5bmMgKCkgPT4ge1xuICAgICAgY29uc3QgdG9wNSA9IGF3YWl0IGxvYWRUb3A1KCk7XG4gICAgICB0aGlzLnJlbmRlclJhbmtMaXN0KHRoaXMubW9kYWxSYW5rTGlzdCwgdG9wNSwgbnVsbCk7XG4gICAgICB0aGlzLm1vZGFsUmFua2luZy5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0bkNsb3NlUmFua2luZy5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMubW9kYWxSYW5raW5nLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5QYXVzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICAgIHRoaXMuZ2FtZS5wYXVzZSgpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuUmVzdW1lLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5nYW1lLnJlc3VtZSgpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuUGF1c2VSZXRyeS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2xvc2VBbGxNb2RhbHMoKTtcbiAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICAgIHRoaXMuZ2FtZS5zdGFydFZveWFnZSgpO1xuICAgIH0pO1xuICAgIHRoaXMuYnRuUGF1c2VUaXRsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuY2xvc2VBbGxNb2RhbHMoKTtcbiAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICAgIHRoaXMuZ2FtZS5yZXR1cm5Ub1RpdGxlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0blJldHJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY3JlZW5SZXN1bHQuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnJlc2V0QWxsSW5wdXRzKCk7XG4gICAgICB0aGlzLmdhbWUuc3RhcnRWb3lhZ2UoKTtcbiAgICB9KTtcbiAgICB0aGlzLmJ0blRvVGl0bGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjcmVlblJlc3VsdC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICAgIHRoaXMuZ2FtZS5yZXR1cm5Ub1RpdGxlKCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNsb3NlQWxsTW9kYWxzKCk6IHZvaWQge1xuICAgIHRoaXMubW9kYWxIb3d0by5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLm1vZGFsUmFua2luZy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLm1vZGFsUGF1c2UuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0QWxsSW5wdXRzKCk6IHZvaWQge1xuICAgIHRoaXMuZ2FtZS5rZXlUdXJuTGVmdCA9IGZhbHNlO1xuICAgIHRoaXMuZ2FtZS5rZXlUdXJuUmlnaHQgPSBmYWxzZTtcbiAgICB0aGlzLmdhbWUua2V5Q2FtTGVmdCA9IGZhbHNlO1xuICAgIHRoaXMuZ2FtZS5rZXlDYW1SaWdodCA9IGZhbHNlO1xuICAgIHRoaXMuZ2FtZS5rZXlDYW1VcCA9IGZhbHNlO1xuICAgIHRoaXMuZ2FtZS5rZXlDYW1Eb3duID0gZmFsc2U7XG4gICAgdGhpcy5nYW1lLmtleVNhbHZvID0gZmFsc2U7XG4gICAgdGhpcy5nYW1lLmtleUJyYWtlID0gZmFsc2U7XG4gICAgdGhpcy5nYW1lLmhvbGRTYWx2byA9IGZhbHNlO1xuICAgIHRoaXMuZ2FtZS5ob2xkQnJha2UgPSBmYWxzZTtcbiAgICB0aGlzLmdhbWUuc3RpY2tTdGVlclggPSAwO1xuICAgIHRoaXMuZ2FtZS5zdGlja0NhbVggPSAwO1xuICAgIHRoaXMuZ2FtZS5zdGlja0NhbVkgPSAwO1xuICAgIHRoaXMuc3RlZXJQb2ludGVySWQgPSBudWxsO1xuICAgIHRoaXMuY2FtUG9pbnRlcklkID0gbnVsbDtcbiAgICB0aGlzLnNhbHZvUG9pbnRlcnMuY2xlYXIoKTtcbiAgICB0aGlzLmJyYWtlUG9pbnRlcnMuY2xlYXIoKTtcbiAgICB0aGlzLmRhc2hQb2ludGVycy5jbGVhcigpO1xuICAgIHRoaXMudVR1cm5Qb2ludGVycy5jbGVhcigpO1xuICAgIHRoaXMuYnRuU2Fsdm8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgIHRoaXMuYnRuQnJha2UuY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgIHRoaXMuYnRuRGFzaC5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgdGhpcy5idG5VVHVybi5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRIb3Jpem9udGFsU2xpZGVyKFxuICAgIHJhaWw6IEhUTUxFbGVtZW50LFxuICAgIGdldFBvaW50ZXJJZDogKCkgPT4gbnVtYmVyIHwgbnVsbCxcbiAgICBzZXRQb2ludGVySWQ6IChpZDogbnVtYmVyIHwgbnVsbCkgPT4gdm9pZCxcbiAgICBvblZhbHVlOiAoeDogbnVtYmVyKSA9PiB2b2lkLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCB1cGRhdGVGcm9tQ2xpZW50WCA9IChjbGllbnRYOiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IHJlY3QgPSByYWlsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgICAgY29uc3QgbWF4WCA9IE1hdGgubWF4KDEsIHJlY3Qud2lkdGggKiAwLjUgLSAyMCk7XG4gICAgICBjb25zdCBjeCA9IHJlY3QubGVmdCArIHJlY3Qud2lkdGggKiAwLjU7XG4gICAgICBjb25zdCBkeCA9IE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCAoY2xpZW50WCAtIGN4KSAvIG1heFgpKTtcbiAgICAgIG9uVmFsdWUoZHgpO1xuICAgIH07XG5cbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIGlmIChnZXRQb2ludGVySWQoKSAhPT0gbnVsbCkgcmV0dXJuO1xuICAgICAgc2V0UG9pbnRlcklkKGUucG9pbnRlcklkKTtcbiAgICAgIHRyeSB7XG4gICAgICAgIHJhaWwuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIElnbm9yZSBzeW50aGV0aWMgcG9pbnRlciBjYXB0dXJlIGZhaWx1cmVcbiAgICAgIH1cbiAgICAgIHVwZGF0ZUZyb21DbGllbnRYKGUuY2xpZW50WCk7XG4gICAgfSk7XG5cbiAgICByYWlsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gZ2V0UG9pbnRlcklkKCkpIHJldHVybjtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHVwZGF0ZUZyb21DbGllbnRYKGUuY2xpZW50WCk7XG4gICAgfSk7XG5cbiAgICBjb25zdCByZWxlYXNlID0gKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgaWYgKGUucG9pbnRlcklkICE9PSBnZXRQb2ludGVySWQoKSkgcmV0dXJuO1xuICAgICAgc2V0UG9pbnRlcklkKG51bGwpO1xuICAgICAgb25WYWx1ZSgwKTtcbiAgICB9O1xuICAgIHJhaWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgcmVsZWFzZSk7XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgcmVsZWFzZSk7XG4gICAgcmFpbC5hZGRFdmVudExpc3RlbmVyKCdsb3N0cG9pbnRlcmNhcHR1cmUnLCByZWxlYXNlKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEFuYWxvZ1N0aWNrKFxuICAgIHBhZDogSFRNTEVsZW1lbnQsXG4gICAgZ2V0UG9pbnRlcklkOiAoKSA9PiBudW1iZXIgfCBudWxsLFxuICAgIHNldFBvaW50ZXJJZDogKGlkOiBudW1iZXIgfCBudWxsKSA9PiB2b2lkLFxuICAgIG9uVmVjdG9yOiAoeDogbnVtYmVyLCB5OiBudW1iZXIpID0+IHZvaWQsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHVwZGF0ZUZyb21DbGllbnQgPSAoY2xpZW50WDogbnVtYmVyLCBjbGllbnRZOiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IHJlY3QgPSBwYWQuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBtYXhSID0gTWF0aC5tYXgoMSwgcmVjdC53aWR0aCAqIDAuNDIpO1xuICAgICAgY29uc3QgY3ggPSByZWN0LmxlZnQgKyByZWN0LndpZHRoICogMC41O1xuICAgICAgY29uc3QgY3kgPSByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC41O1xuICAgICAgbGV0IGR4ID0gKGNsaWVudFggLSBjeCkgLyBtYXhSO1xuICAgICAgbGV0IGR5ID0gKGN5IC0gY2xpZW50WSkgLyBtYXhSOyAvLyB1cCBpcyBwb3NpdGl2ZSArMVxuICAgICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgICAgaWYgKGxlbiA+IDEpIHtcbiAgICAgICAgZHggLz0gbGVuO1xuICAgICAgICBkeSAvPSBsZW47XG4gICAgICB9XG4gICAgICBvblZlY3RvcihkeCwgZHkpO1xuICAgIH07XG5cbiAgICBwYWQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgaWYgKGdldFBvaW50ZXJJZCgpICE9PSBudWxsKSByZXR1cm47XG4gICAgICBzZXRQb2ludGVySWQoZS5wb2ludGVySWQpO1xuICAgICAgdHJ5IHtcbiAgICAgICAgcGFkLnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBJZ25vcmUgc3ludGhldGljIHBvaW50ZXIgY2FwdHVyZSBmYWlsdXJlXG4gICAgICB9XG4gICAgICB1cGRhdGVGcm9tQ2xpZW50KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9KTtcblxuICAgIHBhZC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBpZiAoZS5wb2ludGVySWQgIT09IGdldFBvaW50ZXJJZCgpKSByZXR1cm47XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB1cGRhdGVGcm9tQ2xpZW50KGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICB9KTtcblxuICAgIGNvbnN0IHJlbGVhc2UgPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICBpZiAoZS5wb2ludGVySWQgIT09IGdldFBvaW50ZXJJZCgpKSByZXR1cm47XG4gICAgICBzZXRQb2ludGVySWQobnVsbCk7XG4gICAgICBvblZlY3RvcigwLCAwKTtcbiAgICB9O1xuICAgIHBhZC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCByZWxlYXNlKTtcbiAgICBwYWQuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHJlbGVhc2UpO1xuICAgIHBhZC5hZGRFdmVudExpc3RlbmVyKCdsb3N0cG9pbnRlcmNhcHR1cmUnLCByZWxlYXNlKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZE11bHRpVG91Y2hDb250cm9scygpOiB2b2lkIHtcbiAgICAvLyBMZWZ0IGhvcml6b250YWwgcmFpbDogTGVmdC9SaWdodCBTdGVlcmluZyBvbmx5IChubyB2ZXJ0aWNhbCBpbnB1dClcbiAgICB0aGlzLmJpbmRIb3Jpem9udGFsU2xpZGVyKFxuICAgICAgdGhpcy5zdGlja1N0ZWVyLFxuICAgICAgKCkgPT4gdGhpcy5zdGVlclBvaW50ZXJJZCxcbiAgICAgIChpZCkgPT4ge1xuICAgICAgICB0aGlzLnN0ZWVyUG9pbnRlcklkID0gaWQ7XG4gICAgICB9LFxuICAgICAgKHgpID0+IHtcbiAgICAgICAgdGhpcy5nYW1lLnN0aWNrU3RlZXJYID0geDtcbiAgICAgIH0sXG4gICAgKTtcblxuICAgIC8vIFJpZ2h0IHN0aWNrOiAzNjBcdTAwQjAgQ2FtZXJhIE9yYml0IChYKSAmIFBpdGNoIChZKVxuICAgIHRoaXMuYmluZEFuYWxvZ1N0aWNrKFxuICAgICAgdGhpcy5zdGlja0NhbSxcbiAgICAgICgpID0+IHRoaXMuY2FtUG9pbnRlcklkLFxuICAgICAgKGlkKSA9PiB7XG4gICAgICAgIHRoaXMuY2FtUG9pbnRlcklkID0gaWQ7XG4gICAgICB9LFxuICAgICAgKHgsIHkpID0+IHtcbiAgICAgICAgdGhpcy5nYW1lLnN0aWNrQ2FtWCA9IHg7XG4gICAgICAgIHRoaXMuZ2FtZS5zdGlja0NhbVkgPSB5O1xuICAgICAgfSxcbiAgICApO1xuXG4gICAgLy8gQXV0by1Mb2NrIE9OL09GRiB0b2dnbGUgYnV0dG9uIGRpcmVjdGx5IGFib3ZlIHJpZ2h0IHN0aWNrXG4gICAgdGhpcy5idG5BdXRvTG9jay5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLmdhbWUudG9nZ2xlQXV0b0xvY2soKTtcbiAgICB9KTtcblxuICAgIC8vIFVuaWZpZWQgU2Fsdm8gRmlyZSAoXCJcdTRFMDBcdTY1ODlcdTVDMDRcdTY0ODNcIikgYnV0dG9uIGNlbnRlcmVkIChtdWx0aS10b3VjaCBob2xkLXRvLXJhcGlkLWZpcmUpXG4gICAgdGhpcy5idG5TYWx2by5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLnNhbHZvUG9pbnRlcnMuYWRkKGUucG9pbnRlcklkKTtcbiAgICAgIHRyeSB7XG4gICAgICAgIHRoaXMuYnRuU2Fsdm8uc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIElnbm9yZVxuICAgICAgfVxuICAgICAgdGhpcy5nYW1lLmhvbGRTYWx2byA9IHRydWU7XG4gICAgICB0aGlzLmJ0blNhbHZvLmNsYXNzTGlzdC5hZGQoJ3ByZXNzZWQnKTtcbiAgICB9KTtcbiAgICBjb25zdCByZWxlYXNlU2Fsdm8gPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICB0aGlzLnNhbHZvUG9pbnRlcnMuZGVsZXRlKGUucG9pbnRlcklkKTtcbiAgICAgIGlmICh0aGlzLnNhbHZvUG9pbnRlcnMuc2l6ZSA9PT0gMCkge1xuICAgICAgICB0aGlzLmdhbWUuaG9sZFNhbHZvID0gZmFsc2U7XG4gICAgICAgIGlmICghdGhpcy5nYW1lLmtleVNhbHZvKSB7XG4gICAgICAgICAgdGhpcy5idG5TYWx2by5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9O1xuICAgIHRoaXMuYnRuU2Fsdm8uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgcmVsZWFzZVNhbHZvKTtcbiAgICB0aGlzLmJ0blNhbHZvLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCByZWxlYXNlU2Fsdm8pO1xuICAgIHRoaXMuYnRuU2Fsdm8uYWRkRXZlbnRMaXN0ZW5lcignbG9zdHBvaW50ZXJjYXB0dXJlJywgcmVsZWFzZVNhbHZvKTtcblxuICAgIC8vIEJyYWtlIChcIlx1NkUxQlx1OTAxRlwiKSBidXR0b24gKGluZGVwZW5kZW50IG11bHRpLXRvdWNoIGhvbGQ6IDM1JSBjcnVpc2Ugc3BlZWQgd2hpbGUgaGVsZClcbiAgICB0aGlzLmJ0bkJyYWtlLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMuYnJha2VQb2ludGVycy5hZGQoZS5wb2ludGVySWQpO1xuICAgICAgdHJ5IHtcbiAgICAgICAgdGhpcy5idG5CcmFrZS5zZXRQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLy8gSWdub3JlXG4gICAgICB9XG4gICAgICB0aGlzLmdhbWUuaG9sZEJyYWtlID0gdHJ1ZTtcbiAgICAgIHRoaXMuYnRuQnJha2UuY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgIH0pO1xuICAgIGNvbnN0IHJlbGVhc2VCcmFrZSA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIHRoaXMuYnJha2VQb2ludGVycy5kZWxldGUoZS5wb2ludGVySWQpO1xuICAgICAgaWYgKHRoaXMuYnJha2VQb2ludGVycy5zaXplID09PSAwKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5ob2xkQnJha2UgPSBmYWxzZTtcbiAgICAgICAgaWYgKCF0aGlzLmdhbWUua2V5QnJha2UpIHtcbiAgICAgICAgICB0aGlzLmJ0bkJyYWtlLmNsYXNzTGlzdC5yZW1vdmUoJ3ByZXNzZWQnKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH07XG4gICAgdGhpcy5idG5CcmFrZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCByZWxlYXNlQnJha2UpO1xuICAgIHRoaXMuYnRuQnJha2UuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHJlbGVhc2VCcmFrZSk7XG4gICAgdGhpcy5idG5CcmFrZS5hZGRFdmVudExpc3RlbmVyKCdsb3N0cG9pbnRlcmNhcHR1cmUnLCByZWxlYXNlQnJha2UpO1xuXG4gICAgLy8gRGFzaCAoXCJcdTMwQzBcdTMwQzNcdTMwQjdcdTMwRTVcIikgYnV0dG9uIChpbmRlcGVuZGVudCB0YXApXG4gICAgdGhpcy5idG5EYXNoLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHRoaXMuZGFzaFBvaW50ZXJzLmFkZChlLnBvaW50ZXJJZCk7XG4gICAgICB0cnkge1xuICAgICAgICB0aGlzLmJ0bkRhc2guc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIElnbm9yZVxuICAgICAgfVxuICAgICAgdGhpcy5idG5EYXNoLmNsYXNzTGlzdC5hZGQoJ3ByZXNzZWQnKTtcbiAgICAgIHRoaXMuZ2FtZS50cmlnZ2VyVHVyYm8oKTtcbiAgICB9KTtcbiAgICBjb25zdCByZWxlYXNlRGFzaCA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIHRoaXMuZGFzaFBvaW50ZXJzLmRlbGV0ZShlLnBvaW50ZXJJZCk7XG4gICAgICBpZiAodGhpcy5kYXNoUG9pbnRlcnMuc2l6ZSA9PT0gMCkge1xuICAgICAgICB0aGlzLmJ0bkRhc2guY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgfVxuICAgIH07XG4gICAgdGhpcy5idG5EYXNoLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHJlbGVhc2VEYXNoKTtcbiAgICB0aGlzLmJ0bkRhc2guYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHJlbGVhc2VEYXNoKTtcbiAgICB0aGlzLmJ0bkRhc2guYWRkRXZlbnRMaXN0ZW5lcignbG9zdHBvaW50ZXJjYXB0dXJlJywgcmVsZWFzZURhc2gpO1xuXG4gICAgLy8gVS1UdXJuIChcIlVcdTMwQkZcdTMwRkNcdTMwRjNcIikgYnV0dG9uIChpbmRlcGVuZGVudCAxLXRhcCAxODBcdTAwQjAgc21vb3RoIHR1cm4sIDNzIGNvb2xkb3duKVxuICAgIHRoaXMuYnRuVVR1cm4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy51VHVyblBvaW50ZXJzLmFkZChlLnBvaW50ZXJJZCk7XG4gICAgICB0cnkge1xuICAgICAgICB0aGlzLmJ0blVUdXJuLnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBJZ25vcmVcbiAgICAgIH1cbiAgICAgIHRoaXMuYnRuVVR1cm4uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgdGhpcy5nYW1lLnRyaWdnZXJVVHVybigpO1xuICAgIH0pO1xuICAgIGNvbnN0IHJlbGVhc2VVVHVybiA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIHRoaXMudVR1cm5Qb2ludGVycy5kZWxldGUoZS5wb2ludGVySWQpO1xuICAgICAgaWYgKHRoaXMudVR1cm5Qb2ludGVycy5zaXplID09PSAwKSB7XG4gICAgICAgIHRoaXMuYnRuVVR1cm4uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgfVxuICAgIH07XG4gICAgdGhpcy5idG5VVHVybi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCByZWxlYXNlVVR1cm4pO1xuICAgIHRoaXMuYnRuVVR1cm4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHJlbGVhc2VVVHVybik7XG4gICAgdGhpcy5idG5VVHVybi5hZGRFdmVudExpc3RlbmVyKCdsb3N0cG9pbnRlcmNhcHR1cmUnLCByZWxlYXNlVVR1cm4pO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kS2V5Ym9hcmQoKTogdm9pZCB7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUuY29kZSA9PT0gJ0tleUEnKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlUdXJuTGVmdCA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleUQnKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlUdXJuUmlnaHQgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd0xlZnQnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5nYW1lLmtleUNhbUxlZnQgPSB0cnVlO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd1JpZ2h0Jykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlDYW1SaWdodCA9IHRydWU7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0Fycm93VXAnKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy5nYW1lLmtleUNhbVVwID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dEb3duJykge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlDYW1Eb3duID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5QycpIHtcbiAgICAgICAgaWYgKCFlLnJlcGVhdCkge1xuICAgICAgICAgIHRoaXMuZ2FtZS50b2dnbGVBdXRvTG9jaygpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleUYnKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlTYWx2byA9IHRydWU7XG4gICAgICAgIHRoaXMuYnRuU2Fsdm8uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlaJykge1xuICAgICAgICB0aGlzLmdhbWUua2V5QnJha2UgPSB0cnVlO1xuICAgICAgICB0aGlzLmJ0bkJyYWtlLmNsYXNzTGlzdC5hZGQoJ3ByZXNzZWQnKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5WCcpIHtcbiAgICAgICAgaWYgKCFlLnJlcGVhdCkge1xuICAgICAgICAgIHRoaXMuYnRuVVR1cm4uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgICAgIHRoaXMuZ2FtZS50cmlnZ2VyVVR1cm4oKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgaWYgKHRoaXMuZ2FtZS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICBpZiAoIWUucmVwZWF0KSB7XG4gICAgICAgICAgICB0aGlzLmJ0bkRhc2guY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgICAgICAgdGhpcy5nYW1lLnRyaWdnZXJUdXJibygpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdFc2NhcGUnIHx8IGUuY29kZSA9PT0gJ0tleVAnKSB7XG4gICAgICAgIGlmICh0aGlzLmdhbWUuc2NyZWVuID09PSAncGxheWluZycgfHwgdGhpcy5nYW1lLnNjcmVlbiA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgICAgICB0aGlzLnJlc2V0QWxsSW5wdXRzKCk7XG4gICAgICAgICAgdGhpcy5nYW1lLnBhdXNlKCk7XG4gICAgICAgIH0gZWxzZSBpZiAodGhpcy5nYW1lLnNjcmVlbiA9PT0gJ3BhdXNlZCcpIHtcbiAgICAgICAgICB0aGlzLmdhbWUucmVzdW1lKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXl1cCcsIChlKSA9PiB7XG4gICAgICBpZiAoZS5jb2RlID09PSAnS2V5QScpIHtcbiAgICAgICAgdGhpcy5nYW1lLmtleVR1cm5MZWZ0ID0gZmFsc2U7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleUQnKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlUdXJuUmlnaHQgPSBmYWxzZTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dMZWZ0Jykge1xuICAgICAgICB0aGlzLmdhbWUua2V5Q2FtTGVmdCA9IGZhbHNlO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd1JpZ2h0Jykge1xuICAgICAgICB0aGlzLmdhbWUua2V5Q2FtUmlnaHQgPSBmYWxzZTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dVcCcpIHtcbiAgICAgICAgdGhpcy5nYW1lLmtleUNhbVVwID0gZmFsc2U7XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0Fycm93RG93bicpIHtcbiAgICAgICAgdGhpcy5nYW1lLmtleUNhbURvd24gPSBmYWxzZTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnS2V5RicpIHtcbiAgICAgICAgdGhpcy5nYW1lLmtleVNhbHZvID0gZmFsc2U7XG4gICAgICAgIGlmICh0aGlzLnNhbHZvUG9pbnRlcnMuc2l6ZSA9PT0gMCkge1xuICAgICAgICAgIHRoaXMuYnRuU2Fsdm8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGUuY29kZSA9PT0gJ0tleVonKSB7XG4gICAgICAgIHRoaXMuZ2FtZS5rZXlCcmFrZSA9IGZhbHNlO1xuICAgICAgICBpZiAodGhpcy5icmFrZVBvaW50ZXJzLnNpemUgPT09IDApIHtcbiAgICAgICAgICB0aGlzLmJ0bkJyYWtlLmNsYXNzTGlzdC5yZW1vdmUoJ3ByZXNzZWQnKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlYJykge1xuICAgICAgICBpZiAodGhpcy51VHVyblBvaW50ZXJzLnNpemUgPT09IDApIHtcbiAgICAgICAgICB0aGlzLmJ0blVUdXJuLmNsYXNzTGlzdC5yZW1vdmUoJ3ByZXNzZWQnKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdTcGFjZScpIHtcbiAgICAgICAgaWYgKHRoaXMuZGFzaFBvaW50ZXJzLnNpemUgPT09IDApIHtcbiAgICAgICAgICB0aGlzLmJ0bkRhc2guY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcignYmx1cicsICgpID0+IHtcbiAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICB9KTtcblxuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCAoKSA9PiB7XG4gICAgICBpZiAoZG9jdW1lbnQuaGlkZGVuKSB7XG4gICAgICAgIHRoaXMucmVzZXRBbGxJbnB1dHMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUmFkYXIocmFkYXI6IFJhZGFyU25hcHNob3QpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLnJhZGFyQ3R4O1xuICAgIGlmICghY3R4KSByZXR1cm47XG5cbiAgICBjb25zdCB3ID0gdGhpcy5yYWRhckNhbnZhcy53aWR0aDtcbiAgICBjb25zdCBoID0gdGhpcy5yYWRhckNhbnZhcy5oZWlnaHQ7XG4gICAgY29uc3QgY3ggPSB3ICogMC41O1xuICAgIGNvbnN0IGN5ID0gaCAqIDAuNTtcbiAgICBjb25zdCByYWRpdXMgPSB3ICogMC40NTtcblxuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgdywgaCk7XG5cbiAgICAvLyBSYW5nZSByaW5ncyAmIGNvbXBhc3MgY3Jvc3NoYWlyc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDExOCwgMjEyLCAyNTUsIDAuMjQpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGZvciAoY29uc3QgZiBvZiBbMC4zNSwgMC43LCAxLjBdKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGN4LCBjeSwgcmFkaXVzICogZiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhjeCwgY3kgLSByYWRpdXMpO1xuICAgIGN0eC5saW5lVG8oY3gsIGN5ICsgcmFkaXVzKTtcbiAgICBjdHgubW92ZVRvKGN4IC0gcmFkaXVzLCBjeSk7XG4gICAgY3R4LmxpbmVUbyhjeCArIHJhZGl1cywgY3kpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFwiTlwiIE5vcnRoIG1hcmtlclxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDIyOSwgMTQ1LCAwLjg1KSc7XG4gICAgY3R4LmZvbnQgPSAnYm9sZCAxNHB4IHNhbnMtc2VyaWYnO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ3RvcCc7XG4gICAgY3R4LmZpbGxUZXh0KCdOJywgY3gsIDQpO1xuXG4gICAgLy8gQ2FtZXJhIEZPViBjb25lICh3b3JsZC1zcGFjZSwgbm9ydGggPSAtWiA9IGNhbnZhcyB1cClcbiAgICBjb25zdCBjYW1DYW52YXNBbmcgPSAtTWF0aC5QSSAqIDAuNSAtIHJhZGFyLmNhbVdvcmxkWWF3O1xuICAgIGNvbnN0IGhhbGZGb3YgPSBNYXRoLm1heCgwLjI1LCBNYXRoLm1pbigxLjEsIHJhZGFyLmZvdlJhZCAqIDAuNTUpKTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGN4LCBjeSk7XG4gICAgY3R4LmFyYyhjeCwgY3ksIHJhZGl1cyAqIDAuOTYsIGNhbUNhbnZhc0FuZyAtIGhhbGZGb3YsIGNhbUNhbnZhc0FuZyArIGhhbGZGb3YpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTE4LCAyMTIsIDI1NSwgMC4yMCknO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQwLCAyMzAsIDI1NSwgMC41NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBTdWJ0bGUgcGxheWVyIGJyb2Fkc2lkZSBcdTAwQjE0NVx1MDBCMCBhcmNzIG9uIHJhZGFyIChhbGlnbmVkIHdpdGggMS4zeCBwbGF5ZXJSYW5nZSlcbiAgICBjb25zdCBwbGF5ZXJDYW52YXNBbmcgPSAtTWF0aC5QSSAqIDAuNSAtIHJhZGFyLnBsYXllcllhdztcbiAgICBjb25zdCBicm9hZHNpZGVSID0gTWF0aC5taW4ocmFkaXVzICogMC45NiwgKHJhZGFyLnBsYXllclJhbmdlIC8gcmFkYXIucmFuZ2UpICogcmFkaXVzKTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMjQsIDIzMiwgMjU1LCAwLjE0KSc7XG4gICAgZm9yIChjb25zdCBzaWRlQW5nIG9mIFtwbGF5ZXJDYW52YXNBbmcgLSBNYXRoLlBJICogMC41LCBwbGF5ZXJDYW52YXNBbmcgKyBNYXRoLlBJICogMC41XSkge1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCwgY3kpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIGJyb2Fkc2lkZVIsIHNpZGVBbmcgLSBNYXRoLlBJICogMC4yNSwgc2lkZUFuZyArIE1hdGguUEkgKiAwLjI1KTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBUcmVhc3VyZSBjaGVzdHMgKGdvbGQgZG90cylcbiAgICBmb3IgKGNvbnN0IGMgb2YgcmFkYXIuY2hlc3RzKSB7XG4gICAgICBjb25zdCByeCA9IChjLmR4IC8gcmFkYXIucmFuZ2UpICogcmFkaXVzO1xuICAgICAgY29uc3QgcnkgPSAoYy5keiAvIHJhZGFyLnJhbmdlKSAqIHJhZGl1cztcbiAgICAgIGlmIChNYXRoLmh5cG90KHJ4LCByeSkgPiByYWRpdXMgKiAwLjk0KSBjb250aW51ZTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZTA2Nic7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGN4ICsgcngsIGN5ICsgcnksIDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICAvLyBFbmVteSBzaGlwcyAmIEdpYW50IEtyYWtlbiAocHVycGxlIG1hcmtlcikgY2xhbXBlZCB0byByYWRhciBlZGdlIGlmIGRpc3RhbnRcbiAgICBmb3IgKGNvbnN0IGUgb2YgcmFkYXIuZW5lbWllcykge1xuICAgICAgbGV0IHJ4ID0gKGUuZHggLyByYWRhci5yYW5nZSkgKiByYWRpdXM7XG4gICAgICBsZXQgcnkgPSAoZS5keiAvIHJhZGFyLnJhbmdlKSAqIHJhZGl1cztcbiAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KHJ4LCByeSk7XG4gICAgICBjb25zdCBtYXhEID0gcmFkaXVzICogMC45O1xuICAgICAgaWYgKGQgPiBtYXhEKSB7XG4gICAgICAgIHJ4ID0gKHJ4IC8gZCkgKiBtYXhEO1xuICAgICAgICByeSA9IChyeSAvIGQpICogbWF4RDtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGV4ID0gY3ggKyByeDtcbiAgICAgIGNvbnN0IGV5ID0gY3kgKyByeTtcblxuICAgICAgaWYgKGUua2luZCA9PT0gJ2tyYWtlbicpIHtcbiAgICAgICAgLy8gRGlzdGluY3QgZ2xvd2luZyBwdXJwbGUgYm9zcyBtYXJrZXIgZm9yIEdpYW50IEtyYWtlblxuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHgudHJhbnNsYXRlKGV4LCBleSk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY29uc3Qgc3Bpa2VzID0gNjtcbiAgICAgICAgZm9yIChsZXQgcyA9IDA7IHMgPCBzcGlrZXMgKiAyOyBzKyspIHtcbiAgICAgICAgICBjb25zdCByID0gcyAlIDIgPT09IDAgPyAxMC41IDogNS40O1xuICAgICAgICAgIGNvbnN0IGEgPSAocyAvIChzcGlrZXMgKiAyKSkgKiBNYXRoLlBJICogMjtcbiAgICAgICAgICBjb25zdCBweCA9IE1hdGguY29zKGEpICogcjtcbiAgICAgICAgICBjb25zdCBweSA9IE1hdGguc2luKGEpICogcjtcbiAgICAgICAgICBpZiAocyA9PT0gMCkgY3R4Lm1vdmVUbyhweCwgcHkpO1xuICAgICAgICAgIGVsc2UgY3R4LmxpbmVUbyhweCwgcHkpO1xuICAgICAgICB9XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjYzQ0ZGZmJztcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmNmRjZmYnO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gMi4wO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBlQW5nID0gLU1hdGguUEkgKiAwLjUgLSBlLnlhdztcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHgudHJhbnNsYXRlKGV4LCBleSk7XG4gICAgICBjdHgucm90YXRlKGVBbmcpO1xuICAgICAgY29uc3Qgc3ogPSBlLmtpbmQgPT09ICdmbGFnc2hpcCcgPyA5LjUgOiA2Ljg7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHN6LCAwKTsgLy8gYm93XG4gICAgICBjdHgubGluZVRvKC1zeiAqIDAuNzIsIC1zeiAqIDAuNjIpO1xuICAgICAgY3R4LmxpbmVUbygtc3ogKiAwLjQyLCAwKTtcbiAgICAgIGN0eC5saW5lVG8oLXN6ICogMC43Miwgc3ogKiAwLjYyKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBlLmtpbmQgPT09ICdmbGFnc2hpcCcgPyAnI2ZmYWEyYicgOiAnI2ZmNGQ0ZCc7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZS5raW5kID09PSAnZmxhZ3NoaXAnID8gJyNmZmY0YjgnIDogJyNmZmQyZDInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IGUua2luZCA9PT0gJ2ZsYWdzaGlwJyA/IDIuMCA6IDEuMztcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gUGxheWVyIHNoaXAgYXJyb3cgYXQgY2VudGVyXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKGN4LCBjeSk7XG4gICAgY3R4LnJvdGF0ZShwbGF5ZXJDYW52YXNBbmcpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDkuNSwgMCk7XG4gICAgY3R4LmxpbmVUbygtNi41LCAtNS44KTtcbiAgICBjdHgubGluZVRvKC0zLjgsIDApO1xuICAgIGN0eC5saW5lVG8oLTYuNSwgNS44KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNmNmMmZmJztcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZmZmZmJztcbiAgICBjdHgubGluZVdpZHRoID0gMS42O1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgdXBkYXRlSHVkKHNuYXA6IEh1ZFNuYXBzaG90KTogdm9pZCB7XG4gICAgLy8gU2NyZWVuIHZpc2liaWxpdHlcbiAgICB0aGlzLnNjcmVlblRpdGxlLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHNuYXAuc2NyZWVuICE9PSAndGl0bGUnKTtcbiAgICB0aGlzLmh1ZC5jbGFzc0xpc3QudG9nZ2xlKFxuICAgICAgJ2hpZGRlbicsXG4gICAgICBzbmFwLnNjcmVlbiAhPT0gJ3BsYXlpbmcnICYmIHNuYXAuc2NyZWVuICE9PSAnY291bnRkb3duJyAmJiBzbmFwLnNjcmVlbiAhPT0gJ3BhdXNlZCcsXG4gICAgKTtcbiAgICB0aGlzLmNvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdjb3VudGRvd24nKTtcbiAgICB0aGlzLm1vZGFsUGF1c2UuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc25hcC5zY3JlZW4gIT09ICdwYXVzZWQnKTtcbiAgICBpZiAoc25hcC5zY3JlZW4gIT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHRoaXMuc2NyZWVuUmVzdWx0LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIGlmIChzbmFwLnNjcmVlbiA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgIGNvbnN0IG4gPSBNYXRoLm1heCgxLCBzbmFwLmNvdW50ZG93blZhbHVlKTtcbiAgICAgIHRoaXMuY291bnRkb3duTnVtLnRleHRDb250ZW50ID0gU3RyaW5nKG4pO1xuICAgICAgdGhpcy5jb3VudGRvd25TdWIudGV4dENvbnRlbnQgPSBuID09PSAxID8gJ1x1OTc2Mlx1ODIzNVx1MzA0NFx1MzA2M1x1MzA3MVx1MzBGQ1x1MzA0NFx1RkYwMScgOiAnXHU1MUZBXHU4MjJBXHUzMEFCXHUzMEE2XHUzMEYzXHUzMEM4XHUzMEMwXHUzMEE2XHUzMEYzJztcbiAgICB9XG5cbiAgICAvLyBIUFxuICAgIHRoaXMuaHVkSHBOdW0udGV4dENvbnRlbnQgPSBgJHtzbmFwLmhwfS8ke3NuYXAubWF4SHB9YDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuaHVkSHBQaXBzLmxlbmd0aDsgaSsrKSB7XG4gICAgICB0aGlzLmh1ZEhwUGlwc1tpXS5jbGFzc0xpc3QudG9nZ2xlKCdsb3N0JywgaSA+PSBzbmFwLmhwKTtcbiAgICB9XG5cbiAgICAvLyBUaW1lciAmIHN0YXRzXG4gICAgdGhpcy5odWRUaW1lLnRleHRDb250ZW50ID0gc25hcC50aW1lTGVmdC50b0ZpeGVkKDEpO1xuICAgIHRoaXMuaHVkVGltZS5jbGFzc0xpc3QudG9nZ2xlKCd1cmdlbnQnLCBzbmFwLnRpbWVMZWZ0IDw9IDE1KTtcbiAgICB0aGlzLmh1ZFN1bmsudGV4dENvbnRlbnQgPSBTdHJpbmcoc25hcC5zdW5rKTtcbiAgICB0aGlzLmh1ZFRyZWFzdXJlLnRleHRDb250ZW50ID0gU3RyaW5nKHNuYXAudHJlYXN1cmVzKTtcbiAgICB0aGlzLmh1ZFNjb3JlLnRleHRDb250ZW50ID0gc25hcC5zY29yZS50b0xvY2FsZVN0cmluZygnamEtSlAnKTtcbiAgICB0aGlzLmh1ZFNwZWVkLnRleHRDb250ZW50ID0gYCR7c25hcC5zcGVlZEtub3RzfSBrdGA7XG5cbiAgICAvLyBGbGFnc2hpcCBiYXJcbiAgICB0aGlzLmJvc3NCYXJGbGFnc2hpcC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhc25hcC5mbGFnc2hpcEFjdGl2ZSk7XG4gICAgaWYgKHNuYXAuZmxhZ3NoaXBBY3RpdmUpIHtcbiAgICAgIGNvbnN0IHBjdCA9IE1hdGgubWF4KDAsIE1hdGgucm91bmQoc25hcC5mbGFnc2hpcEhwUmF0aW8gKiAxMDApKTtcbiAgICAgIHRoaXMuYm9zc0ZpbGxGbGFnc2hpcC5zdHlsZS53aWR0aCA9IGAke3BjdH0lYDtcbiAgICAgIHRoaXMuYm9zc0hwRmxhZ3NoaXAudGV4dENvbnRlbnQgPSBgJHtwY3R9JWA7XG4gICAgfVxuXG4gICAgLy8gR2lhbnQgS3Jha2VuIGJhclxuICAgIHRoaXMuYm9zc0JhcktyYWtlbi5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhc25hcC5rcmFrZW5BY3RpdmUpO1xuICAgIGlmIChzbmFwLmtyYWtlbkFjdGl2ZSkge1xuICAgICAgY29uc3QgcGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZChzbmFwLmtyYWtlbkhwUmF0aW8gKiAxMDApKTtcbiAgICAgIHRoaXMuYm9zc0ZpbGxLcmFrZW4uc3R5bGUud2lkdGggPSBgJHtwY3R9JWA7XG4gICAgICB0aGlzLmJvc3NIcEtyYWtlbi50ZXh0Q29udGVudCA9IGAke3BjdH0lYDtcbiAgICB9XG5cbiAgICAvLyBFdmVudCBiYW5uZXJcbiAgICBpZiAoc25hcC5iYW5uZXJUZXh0KSB7XG4gICAgICB0aGlzLmV2ZW50QmFubmVyLnRleHRDb250ZW50ID0gc25hcC5iYW5uZXJUZXh0O1xuICAgICAgdGhpcy5ldmVudEJhbm5lci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5ldmVudEJhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICAvLyBDcm9zc2luZyB0aGUgVCBiYW5uZXJcbiAgICBpZiAoc25hcC50Q3Jvc3NCYW5uZXJUZXh0KSB7XG4gICAgICB0aGlzLnRDcm9zc0Jhbm5lci50ZXh0Q29udGVudCA9IHNuYXAudENyb3NzQmFubmVyVGV4dDtcbiAgICAgIHRoaXMudENyb3NzQmFubmVyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRDcm9zc0Jhbm5lci5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICAvLyBQcm9qZWN0ZWQgQXV0by1Mb2NrIHJldGljbGVcbiAgICBpZiAoc25hcC5sb2NrUmV0aWNsZS52aXNpYmxlKSB7XG4gICAgICB0aGlzLmxvY2tSZXRpY2xlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5sb2NrUmV0aWNsZS5jbGFzc0xpc3QudG9nZ2xlKCdrcmFrZW4nLCBzbmFwLmxvY2tSZXRpY2xlLmlzS3Jha2VuKTtcbiAgICAgIHRoaXMubG9ja1JldGljbGUuc3R5bGUubGVmdCA9IGAkeyhzbmFwLmxvY2tSZXRpY2xlLnhOb3JtICogMTAwKS50b0ZpeGVkKDIpfSVgO1xuICAgICAgdGhpcy5sb2NrUmV0aWNsZS5zdHlsZS50b3AgPSBgJHsoc25hcC5sb2NrUmV0aWNsZS55Tm9ybSAqIDEwMCkudG9GaXhlZCgyKX0lYDtcbiAgICAgIHRoaXMubG9ja1JldGljbGVMYWJlbC50ZXh0Q29udGVudCA9IGBMT0NLOiAke3NuYXAubG9ja1JldGljbGUubGFiZWx9YDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5sb2NrUmV0aWNsZS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICAvLyBNaW5pLVJhZGFyXG4gICAgaWYgKHNuYXAuc2NyZWVuID09PSAncGxheWluZycgfHwgc25hcC5zY3JlZW4gPT09ICdjb3VudGRvd24nKSB7XG4gICAgICB0aGlzLnJlbmRlclJhZGFyKHNuYXAucmFkYXIpO1xuICAgIH1cblxuICAgIC8vIEhvcml6b250YWwgc3RlZXJpbmcga25vYiAoWCBvbmx5KSAmIFJpZ2h0IGNhbWVyYSBzdGljayBrbm9iIChYL1kpXG4gICAgY29uc3QgcmFpbFdpZHRoID0gdGhpcy5zdGlja1N0ZWVyLmNsaWVudFdpZHRoIHx8IDEyMDtcbiAgICBjb25zdCByYWlsVHJhdmVsID0gTWF0aC5tYXgoMjIsIHJhaWxXaWR0aCAqIDAuNSAtIDI0KTtcbiAgICB0aGlzLnN0aWNrU3RlZXJLbm9iLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUoY2FsYygtNTAlICsgJHtzbmFwLnN0ZWVyWCAqIHJhaWxUcmF2ZWx9cHgpLCAtNTAlKWA7XG5cbiAgICBjb25zdCBjYW1Lbm9iVHJhdmVsID0gMjM7XG4gICAgdGhpcy5zdGlja0NhbUtub2Iuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZShjYWxjKC01MCUgKyAke3NuYXAuY2FtU3RpY2tYICogY2FtS25vYlRyYXZlbH1weCksIGNhbGMoLTUwJSArICR7LXNuYXAuY2FtU3RpY2tZICogY2FtS25vYlRyYXZlbH1weCkpYDtcblxuICAgIC8vIEF1dG8tTG9jayBPTi9PRkYgdG9nZ2xlIGJ1dHRvbiBzdGF0ZVxuICAgIHRoaXMuYnRuQXV0b0xvY2suY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgc25hcC5hdXRvTG9ja0VuYWJsZWQpO1xuICAgIHRoaXMuYXV0b0xvY2tTdGF0ZUxhYmVsLnRleHRDb250ZW50ID0gc25hcC5hdXRvTG9ja0VuYWJsZWQgPyAnT04nIDogJ09GRic7XG5cbiAgICAvLyBVbmlmaWVkIFNhbHZvIEZpcmUgKFwiXHU0RTAwXHU2NTg5XHU1QzA0XHU2NDgzXCIpIGJ1dHRvbiBzdGF0ZVxuICAgIGNvbnN0IHNhbHZvQW55VENyb3NzID0gc25hcC5sZWZ0VENyb3NzIHx8IHNuYXAucmlnaHRUQ3Jvc3M7XG4gICAgY29uc3Qgc2Fsdm9BbnlJblJhbmdlID0gc25hcC5sZWZ0SW5SYW5nZSB8fCBzbmFwLnJpZ2h0SW5SYW5nZSB8fCBzbmFwLmZyb250SW5SYW5nZTtcbiAgICB0aGlzLmJ0blNhbHZvLmNsYXNzTGlzdC50b2dnbGUoJ2luLXJhbmdlJywgc2Fsdm9BbnlJblJhbmdlICYmICFzYWx2b0FueVRDcm9zcyk7XG4gICAgdGhpcy5idG5TYWx2by5jbGFzc0xpc3QudG9nZ2xlKCd0LWNyb3NzJywgc2Fsdm9BbnlUQ3Jvc3MpO1xuICAgIHRoaXMuc3ViU2Fsdm8udGV4dENvbnRlbnQgPSBzYWx2b0FueVRDcm9zc1xuICAgICAgPyAnXHU0RTAxXHU1QjU3XHUwMEQ3Mlx1RkYwMVx1NEUwMFx1NjU4OSEnXG4gICAgICA6IHNhbHZvQW55SW5SYW5nZVxuICAgICAgICA/ICdcdTVDMDRcdTc1NENcdTUxODVcdUZGMDEzXHU2NUI5XHU1NDExJ1xuICAgICAgICA6ICczXHU2NUI5XHU1NDExXHU5MDIzXHU1QzA0JztcbiAgICB0aGlzLmdhdWdlU2Fsdm8uc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNuYXAuc2Fsdm9SZWxvYWRSYXRpbyAqIDEwMCl9JWA7XG5cbiAgICAvLyBCcmFrZSAoXCJcdTZFMUJcdTkwMUZcIikgYnV0dG9uIHN0YXRlXG4gICAgdGhpcy5idG5CcmFrZS5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBzbmFwLmJyYWtpbmcpO1xuICAgIHRoaXMuc3ViQnJha2UudGV4dENvbnRlbnQgPSBzbmFwLmJyYWtpbmcgPyAnXHU2RTFCXHU5MDFGXHUzMEZCXHU1QzBGXHU1NkRFXHUzMDhBXHU0RTJEJyA6ICdcdTYyQkNcdTMwNTlcdTk1OTMgMzUlJztcbiAgICB0aGlzLmdhdWdlQnJha2Uuc3R5bGUud2lkdGggPSBgJHtNYXRoLnJvdW5kKHNuYXAuc3BlZWRSYXRpbyAqIDEwMCl9JWA7XG5cbiAgICAvLyBEYXNoIChcIlx1MzBDMFx1MzBDM1x1MzBCN1x1MzBFNVwiKSBidXR0b24gc3RhdGVcbiAgICB0aGlzLmJ0bkRhc2guY2xhc3NMaXN0LnRvZ2dsZSgncmVhZHknLCBzbmFwLmRhc2hTdGF0ZSA9PT0gJ3JlYWR5Jyk7XG4gICAgdGhpcy5idG5EYXNoLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNuYXAuZGFzaFN0YXRlID09PSAnYWN0aXZlJyk7XG4gICAgdGhpcy5zdWJEYXNoLnRleHRDb250ZW50ID1cbiAgICAgIHNuYXAuZGFzaFN0YXRlID09PSAnYWN0aXZlJ1xuICAgICAgICA/ICdcdTcxMjFcdTY1NzVcdTMwRkJcdTU0MzhcdTVGMTVcdTRFMkRcdUZGMDEnXG4gICAgICAgIDogc25hcC5kYXNoU3RhdGUgPT09ICdyZWFkeSdcbiAgICAgICAgICA/ICdcdTZFOTZcdTUwOTlPSydcbiAgICAgICAgICA6ICdcdTUxOERcdTUxNDVcdTU4NkJcdTRFMkQnO1xuICAgIHRoaXMuZ2F1Z2VEYXNoLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChzbmFwLmRhc2hSYXRpbyAqIDEwMCl9JWA7XG5cbiAgICAvLyBVLVR1cm4gKFwiVVx1MzBCRlx1MzBGQ1x1MzBGM1wiKSBidXR0b24gc3RhdGVcbiAgICB0aGlzLmJ0blVUdXJuLmNsYXNzTGlzdC50b2dnbGUoJ3JlYWR5Jywgc25hcC51VHVyblN0YXRlID09PSAncmVhZHknKTtcbiAgICB0aGlzLmJ0blVUdXJuLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIHNuYXAudVR1cm5TdGF0ZSA9PT0gJ2FjdGl2ZScpO1xuICAgIHRoaXMuYnRuVVR1cm4uY2xhc3NMaXN0LnRvZ2dsZSgnY29vbGRvd24nLCBzbmFwLnVUdXJuU3RhdGUgPT09ICdjb29sZG93bicpO1xuICAgIHRoaXMuc3ViVVR1cm4udGV4dENvbnRlbnQgPVxuICAgICAgc25hcC51VHVyblN0YXRlID09PSAnYWN0aXZlJ1xuICAgICAgICA/ICdcdTY1Q0JcdTU2REVcdTRFMkRcdUZGMDEnXG4gICAgICAgIDogc25hcC51VHVyblN0YXRlID09PSAnY29vbGRvd24nXG4gICAgICAgICAgPyBgXHUzMDQyXHUzMDY4ICR7c25hcC51VHVybkNvb2xkb3duLnRvRml4ZWQoMSl9XHU3OUQyYFxuICAgICAgICAgIDogJzE4MFx1MDBCMFx1NTNDRFx1OEVFMic7XG4gICAgdGhpcy5nYXVnZVVUdXJuLnN0eWxlLndpZHRoID0gYCR7TWF0aC5yb3VuZChzbmFwLnVUdXJuUmF0aW8gKiAxMDApfSVgO1xuICB9XG5cbiAgc2hvd1Jlc3VsdChicmVha2Rvd246IFNjb3JlQnJlYWtkb3duLCB0b3A1OiBMZWFkZXJib2FyZEVudHJ5W10sIHJ1bklkOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlblRpdGxlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuaHVkLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuY291bnRkb3duT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLm1vZGFsUGF1c2UuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5zY3JlZW5SZXN1bHQuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICBpZiAoIWJyZWFrZG93bi5zdXJ2aXZlZCkge1xuICAgICAgdGhpcy5yZXN1bHRUaXRsZS50ZXh0Q29udGVudCA9ICdcdTZDODhcdTZDQTFcdTIwMjYgXHU4MjJBXHU2RDc3XHU3RDQyXHU0RTg2JztcbiAgICAgIHRoaXMucmVzdWx0UXVvdGUudGV4dENvbnRlbnQgPSAnXHUzMDBDXHUzMDRGXHUzMDQ1XHUzMDFDXHUzMDYzXHUzMDAxXHU2QjIxXHUzMDZGXHU0RTAxXHU1QjU3XHU2MjI2XHU2Q0Q1XHUzMDY4XHU0RTAwXHU2NTg5XHU1QzA0XHU2NDgzXHUzMDY3XHU3RDc2XHU1QkZFXHUzMDZCXHU2Qzg4XHUzMDdFXHUzMDZBXHUzMDQ0XHUzMDhGXHUzMDg4XHVGRjAxXHUzMDBEJztcbiAgICB9IGVsc2UgaWYgKGJyZWFrZG93bi5mbGFnc2hpcERlZmVhdGVkICYmIGJyZWFrZG93bi5rcmFrZW5EZWZlYXRlZCkge1xuICAgICAgdGhpcy5yZXN1bHRUaXRsZS50ZXh0Q29udGVudCA9ICdcdTRFMjFcdTMwRENcdTMwQjlcdTY0ODNcdTc4MzRcdUZGMDEgXHU1OTI3XHU2RDc3XHU1MzlGIFx1NUI4Q1x1NTE2OFx1NTIzNlx1ODk4N1x1RkYwMSc7XG4gICAgICB0aGlzLnJlc3VsdFF1b3RlLnRleHRDb250ZW50ID0gJ1x1MzAwQ1x1NjU3NVx1NjVEN1x1ODI2Nlx1MzA4Mlx1NURFOFx1NTkyN1x1MzBBRlx1MzBFOVx1MzBGQ1x1MzBCMVx1MzBGM1x1MzA4Mlx1NjQ4M1x1NzgzNFx1RkYwMSBcdTU5MjdcdTZENzdcdTUzOUZcdTMwNkZcdTMwNDJcdTMwNUZcdTMwNTdcdTMwNkVcdTMwODJcdTMwNkVcdTMwODhcdTMwNjNcdUZGMDFcdTMwMEQnO1xuICAgIH0gZWxzZSBpZiAoYnJlYWtkb3duLmtyYWtlbkRlZmVhdGVkKSB7XG4gICAgICB0aGlzLnJlc3VsdFRpdGxlLnRleHRDb250ZW50ID0gJ1x1NURFOFx1NTkyN1x1MzBBRlx1MzBFOVx1MzBGQ1x1MzBCMVx1MzBGM1x1NjQ4M1x1NzgzNFx1RkYwMSBcdTVCOENcdThENzBcdUZGMDEnO1xuICAgICAgdGhpcy5yZXN1bHRRdW90ZS50ZXh0Q29udGVudCA9ICdcdTMwMENcdTMwNDJcdTMwNkVcdTVERThcdTU5MjdcdTMwQUZcdTMwRTlcdTMwRkNcdTMwQjFcdTMwRjNcdTMwOTJcdTkwMDBcdTZDQkJcdTMwNTdcdTMwNUZcdTMwOEZcdUZGMDEgXHU2QjIxXHUzMDZGXHU2NTc1XHU2NUQ3XHU4MjY2XHUzMDgyXHU2Qzg4XHUzMDgxXHUzMDhCXHUzMDhGXHUzMDg4XHUzMDYzXHVGRjAxXHUzMDBEJztcbiAgICB9IGVsc2UgaWYgKGJyZWFrZG93bi5mbGFnc2hpcERlZmVhdGVkKSB7XG4gICAgICB0aGlzLnJlc3VsdFRpdGxlLnRleHRDb250ZW50ID0gJ1x1NjU3NVx1NjVEN1x1ODI2Nlx1NjQ4M1x1NkM4OFx1RkYwMSBcdTU5MjdcdTgyMkFcdTZENzcgXHU1QjhDXHU4RDcwXHVGRjAxJztcbiAgICAgIHRoaXMucmVzdWx0UXVvdGUudGV4dENvbnRlbnQgPSAnXHUzMDBDXHU2NTc1XHU2NUQ3XHU4MjY2XHUzMDkyXHU2NDgzXHU2Qzg4XHVGRjAxIFx1NkIyMVx1MzA2Rlx1MzBBRlx1MzBFOVx1MzBGQ1x1MzBCMVx1MzBGM1x1MzA4Mlx1NEUwMFx1N0REMlx1MzA2Qlx1NTAxMlx1MzA1N1x1MzA2Nlx1MzA3Rlx1MzA1Qlx1MzA4Qlx1MzA4Rlx1MzA2M1x1RkYwMVx1MzAwRCc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmVzdWx0VGl0bGUudGV4dENvbnRlbnQgPSAnOTBcdTc5RDIgXHU1OTI3XHU4MjJBXHU2RDc3IFx1NUI4Q1x1OEQ3MFx1RkYwMSc7XG4gICAgICB0aGlzLnJlc3VsdFF1b3RlLnRleHRDb250ZW50ID0gJ1x1MzAwQ1x1OTc2Mlx1ODIzNVx1MzA0NFx1MzA2M1x1MzA3MVx1MzBGQ1x1MzA0NFx1RkYwMSBcdTMwNEFcdTVCOURcdTMwNDRcdTMwNjNcdTMwNzFcdTMwNDRcdTYyNEJcdTMwNkJcdTUxNjVcdTMwOENcdTMwNUZcdTMwOEZcdTMwNkRcdTMwNjNcdUZGMDFcdTMwMEQnO1xuICAgIH1cblxuICAgIHRoaXMucmVzU3Vua0NvdW50LnRleHRDb250ZW50ID0gU3RyaW5nKGJyZWFrZG93bi5zdW5rQ291bnQpO1xuICAgIHRoaXMucmVzU3Vua1Njb3JlLnRleHRDb250ZW50ID0gYnJlYWtkb3duLnN1bmtTY29yZS50b0xvY2FsZVN0cmluZygnamEtSlAnKTtcbiAgICB0aGlzLnJlc1RyZWFzdXJlQ291bnQudGV4dENvbnRlbnQgPSBTdHJpbmcoYnJlYWtkb3duLnRyZWFzdXJlQ291bnQpO1xuICAgIHRoaXMucmVzVHJlYXN1cmVTY29yZS50ZXh0Q29udGVudCA9IGJyZWFrZG93bi50cmVhc3VyZVNjb3JlLnRvTG9jYWxlU3RyaW5nKCdqYS1KUCcpO1xuICAgIHRoaXMucmVzQm9zc0xhYmVsLnRleHRDb250ZW50ID1cbiAgICAgIGJyZWFrZG93bi5ib3NzRGVmZWF0ZWRDb3VudCA+IDBcbiAgICAgICAgPyBgXHUzMERDXHUzMEI5XHU2NDgzXHU3ODM0XHUzMERDXHUzMEZDXHUzMENBXHUzMEI5ICgke2JyZWFrZG93bi5ib3NzRGVmZWF0ZWRDb3VudH1cdTRGNTMpYFxuICAgICAgICA6ICdcdTMwRENcdTMwQjlcdTY0ODNcdTc4MzRcdTMwRENcdTMwRkNcdTMwQ0FcdTMwQjknO1xuICAgIHRoaXMucmVzQm9zc1Njb3JlLnRleHRDb250ZW50ID0gYnJlYWtkb3duLmJvc3NTY29yZS50b0xvY2FsZVN0cmluZygnamEtSlAnKTtcbiAgICB0aGlzLnJlc1N1cnZpdmVTY29yZS50ZXh0Q29udGVudCA9IGJyZWFrZG93bi5zdXJ2aXZlU2NvcmUudG9Mb2NhbGVTdHJpbmcoJ2phLUpQJyk7XG4gICAgdGhpcy5yZXNUb3RhbFNjb3JlLnRleHRDb250ZW50ID0gYnJlYWtkb3duLnRvdGFsU2NvcmUudG9Mb2NhbGVTdHJpbmcoJ2phLUpQJyk7XG5cbiAgICB0aGlzLnJlbmRlclJhbmtMaXN0KHRoaXMucmVzdWx0UmFua0xpc3QsIHRvcDUsIHJ1bklkKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyUmFua0xpc3QoY29udGFpbmVyOiBIVE1MRWxlbWVudCwgZW50cmllczogTGVhZGVyYm9hcmRFbnRyeVtdLCBoaWdobGlnaHRJZDogc3RyaW5nIHwgbnVsbCk6IHZvaWQge1xuICAgIGNvbnRhaW5lci5pbm5lckhUTUwgPSAnJztcbiAgICBpZiAoZW50cmllcy5sZW5ndGggPT09IDApIHtcbiAgICAgIGNvbnN0IGVtcHR5ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBlbXB0eS5jbGFzc05hbWUgPSAncmFuay1lbXB0eSc7XG4gICAgICBlbXB0eS50ZXh0Q29udGVudCA9ICdcdTMwN0VcdTMwNjBcdThBMThcdTkzMzJcdTMwNENcdTMwNDJcdTMwOEFcdTMwN0VcdTMwNUJcdTMwOTNcdTMwMDJcdTUxRkFcdTgyMkFcdTMwNTdcdTMwNjZcdTMwQjlcdTMwQjNcdTMwQTJcdTMwOTJcdTZCOEJcdTMwNURcdTMwNDZcdUZGMDEnO1xuICAgICAgY29udGFpbmVyLmFwcGVuZENoaWxkKGVtcHR5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBlbnRyaWVzLmZvckVhY2goKGVudHJ5LCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHJvdyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgcm93LmNsYXNzTmFtZSA9ICdyYW5rLWl0ZW0nICsgKGhpZ2hsaWdodElkICYmIGVudHJ5LmlkID09PSBoaWdobGlnaHRJZCA/ICcgaGlnaGxpZ2h0JyA6ICcnKTtcblxuICAgICAgY29uc3QgbnVtID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBudW0uY2xhc3NOYW1lID0gJ3JhbmstbnVtJztcbiAgICAgIG51bS50ZXh0Q29udGVudCA9IGAke2lkeCArIDF9YDtcblxuICAgICAgY29uc3QgaW5mbyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgaW5mby5pbm5lckhUTUwgPSBgPGRpdiBjbGFzcz1cInJhbmstbWV0YVwiPlx1NjQ4M1x1NkM4OCAke2VudHJ5LnN1bmt9XHU5NkJCIC8gXHU4Q0ExXHU1QjlEICR7ZW50cnkudHJlYXN1cmVzfVx1NTAwQiAvICR7ZW50cnkub3V0Y29tZX08L2Rpdj5gO1xuXG4gICAgICBjb25zdCBzY29yZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgc2NvcmUuY2xhc3NOYW1lID0gJ3Jhbmstc2NvcmUnO1xuICAgICAgc2NvcmUudGV4dENvbnRlbnQgPSBlbnRyeS5zY29yZS50b0xvY2FsZVN0cmluZygnamEtSlAnKTtcblxuICAgICAgcm93LmFwcGVuZChudW0sIGluZm8sIHNjb3JlKTtcbiAgICAgIGNvbnRhaW5lci5hcHBlbmRDaGlsZChyb3cpO1xuICAgIH0pO1xuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQUEsWUFBWUEsWUFBVzs7O0FDQXZCLFlBQVlDLFlBQVc7QUFDdkIsU0FBUyxrQkFBa0I7OztBQ0QzQixZQUFZLFdBQVc7QUFxQmhCLFNBQVMsc0JBQW1FO0FBQ2pGLFFBQU0sTUFBTSxJQUFVLHFCQUFlLEtBQUssSUFBSSxFQUFFO0FBQ2hELFFBQU0sV0FBd0I7QUFBQSxJQUM1QixPQUFPLEVBQUUsT0FBTyxFQUFFO0FBQUEsSUFDbEIsU0FBUyxFQUFFLE9BQU8sSUFBVSxZQUFNLFNBQVMsRUFBRTtBQUFBLElBQzdDLE1BQU0sRUFBRSxPQUFPLElBQVUsWUFBTSxTQUFTLEVBQUU7QUFBQSxJQUMxQyxVQUFVLEVBQUUsT0FBTyxJQUFVLFlBQU0sU0FBUyxFQUFFO0FBQUEsSUFDOUMsU0FBUyxFQUFFLE9BQU8sSUFBVSxjQUFRLE1BQU0sTUFBTSxLQUFLLEVBQUUsVUFBVSxFQUFFO0FBQUEsRUFDckU7QUFDQSxRQUFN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
