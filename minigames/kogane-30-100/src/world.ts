import * as THREE from 'three';
import { STAGE_HALF_WIDTH } from './course';
import type { GameMode, HookData, PlatformData, PlayerState, ZoneId } from './types';

interface PlatformVisual {
  group: THREE.Group;
  data: PlatformData;
  cpLightMesh?: THREE.Mesh;
  cpFlagMat?: THREE.MeshStandardMaterial;
  leftArrow?: THREE.Mesh;
  leftArrowMat?: THREE.MeshStandardMaterial;
  rightArrow?: THREE.Mesh;
  rightArrowMat?: THREE.MeshStandardMaterial;
  upArrow?: THREE.Mesh;
  upArrowMat?: THREE.MeshStandardMaterial;
  downArrow?: THREE.Mesh;
  downArrowMat?: THREE.MeshStandardMaterial;
}

interface HookVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  core: THREE.Mesh;
  reticle: THREE.Mesh;
  ringMat: THREE.MeshStandardMaterial;
  reticleMat: THREE.MeshBasicMaterial;
  data: HookData;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  baseScale: number;
}

interface ZonePalette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  ground: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiIntensity: number;
}

const ZONE_PALETTES_30: ZonePalette[] = [
  // 0: Sunset shopping street (夕焼けの商店街)
  {
    zenith: new THREE.Color('#3d3285'),
    horizon: new THREE.Color('#ff9252'),
    ground: new THREE.Color('#ff6959'),
    hemiSky: new THREE.Color('#ffe0ba'),
    hemiGround: new THREE.Color('#6b456e'),
    sunColor: new THREE.Color('#ffc980'),
    sunIntensity: 2.5,
    hemiIntensity: 1.55,
  },
  // 1: Neon city buildings (ビルのネオン)
  {
    zenith: new THREE.Color('#141f57'),
    horizon: new THREE.Color('#c94494'),
    ground: new THREE.Color('#271c4d'),
    hemiSky: new THREE.Color('#c7caff'),
    hemiGround: new THREE.Color('#3b2b66'),
    sunColor: new THREE.Color('#d6dcff'),
    sunIntensity: 2.0,
    hemiIntensity: 1.65,
  },
  // 2: Starry night sky (星空)
  {
    zenith: new THREE.Color('#07102e'),
    horizon: new THREE.Color('#294d94'),
    ground: new THREE.Color('#0f1b3d'),
    hemiSky: new THREE.Color('#a8ceff'),
    hemiGround: new THREE.Color('#2e3e6b'),
    sunColor: new THREE.Color('#dcebff'),
    sunIntensity: 1.9,
    hemiIntensity: 1.75,
  },
  // 3: Cloud-top radio tower (雲上の電波塔)
  {
    zenith: new THREE.Color('#1973eb'),
    horizon: new THREE.Color('#9ef0ff'),
    ground: new THREE.Color('#e0f7ff'),
    hemiSky: new THREE.Color('#ffffff'),
    hemiGround: new THREE.Color('#8ec8f5'),
    sunColor: new THREE.Color('#fff7db'),
    sunIntensity: 2.5,
    hemiIntensity: 1.7,
  },
];

// 100 Challenge palette stops indexed by altitude fraction (0..1)
interface AltitudePaletteStop extends ZonePalette {
  t: number;
}

const CHALLENGE_100_PALETTES: AltitudePaletteStop[] = [
  { t: 0.0, ...ZONE_PALETTES_30[0] }, // Sunset (0-8)
  { t: 0.12, ...ZONE_PALETTES_30[1] }, // Neon (9-16)
  { t: 0.21, ...ZONE_PALETTES_30[2] }, // Starry city (17-23)
  { t: 0.34, ...ZONE_PALETTES_30[3] }, // Clouds (24-44)
  // Stratosphere (45-62): deep royal cobalt zenith -> crisp cyan-violet limb
  {
    t: 0.54,
    zenith: new THREE.Color('#0c216e'),
    horizon: new THREE.Color('#3b8ef5'),
    ground: new THREE.Color('#7cd4ff'),
    hemiSky: new THREE.Color('#d8eeff'),
    hemiGround: new THREE.Color('#3d5a99'),
    sunColor: new THREE.Color('#f0f8ff'),
    sunIntensity: 2.35,
    hemiIntensity: 1.68,
  },
  // Deep Starry Sky (63-80): rich midnight indigo with crisp starlight
  {
    t: 0.72,
    zenith: new THREE.Color('#04081c'),
    horizon: new THREE.Color('#162c6b'),
    ground: new THREE.Color('#0b163b'),
    hemiSky: new THREE.Color('#b8d6ff'),
    hemiGround: new THREE.Color('#2a3a66'),
    sunColor: new THREE.Color('#e0ecff'),
    sunIntensity: 2.1,
    hemiIntensity: 1.72,
  },
  // Outer Space & Moon (81-100): deep cosmic navy-black with bright lunar lighting
  {
    t: 0.9,
    zenith: new THREE.Color('#02040f'),
    horizon: new THREE.Color('#091330'),
    ground: new THREE.Color('#050a1c'),
    hemiSky: new THREE.Color('#d6e6ff'),
    hemiGround: new THREE.Color('#3d4868'),
    sunColor: new THREE.Color('#fff9e6'),
    sunIntensity: 2.35,
    hemiIntensity: 1.65,
  },
  {
    t: 1.0,
    zenith: new THREE.Color('#02030c'),
    horizon: new THREE.Color('#0a1533'),
    ground: new THREE.Color('#070d21'),
    hemiSky: new THREE.Color('#e2eeff'),
    hemiGround: new THREE.Color('#4d5670'),
    sunColor: new THREE.Color('#fffbe8'),
    sunIntensity: 2.45,
    hemiIntensity: 1.7,
  },
];

const PLATFORM_THEME: Record<
  ZoneId,
  { topTint: number; bodyColor: number; edgeColor: number; edgeEmissive: number }
> = {
  sunset: {
    topTint: 0xffebd1,
    bodyColor: 0x8f5b58,
    edgeColor: 0xfff39e,
    edgeEmissive: 0xffa62b,
  },
  neon: {
    topTint: 0xd9e4ff,
    bodyColor: 0x323b6e,
    edgeColor: 0x7df9ff,
    edgeEmissive: 0x1fd0ff,
  },
  starry: {
    topTint: 0xd9ecff,
    bodyColor: 0x2c4075,
    edgeColor: 0xb5f8ff,
    edgeEmissive: 0x4fb4ff,
  },
  clouds: {
    topTint: 0xffffff,
    bodyColor: 0xdce8fa,
    edgeColor: 0xfff599,
    edgeEmissive: 0xffc82e,
  },
  stratosphere: {
    topTint: 0xe3f4ff,
    bodyColor: 0x476cb5,
    edgeColor: 0x82f7ff,
    edgeEmissive: 0x26d9ff,
  },
  deep_starry: {
    topTint: 0xdde6ff,
    bodyColor: 0x353b7a,
    edgeColor: 0xd2b3ff,
    edgeEmissive: 0x8d5cff,
  },
  space: {
    topTint: 0xeaf0ff,
    bodyColor: 0x4a5578,
    edgeColor: 0x9effdb,
    edgeEmissive: 0x38e8b0,
  },
};

function createEarthTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Rich vibrant ocean gradient
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#4bb8ff');
    grad.addColorStop(0.2, '#1474e8');
    grad.addColorStop(0.5, '#0d5bd6');
    grad.addColorStop(0.8, '#1474e8');
    grad.addColorStop(1, '#5ec2ff');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Stylized continents
    ctx.fillStyle = '#3dc975';
    const blobs = [
      [110, 95, 52, 34, 0.2],
      [150, 125, 38, 28, -0.3],
      [135, 165, 26, 36, 0.1],
      [270, 88, 66, 36, -0.1],
      [310, 125, 48, 34, 0.25],
      [260, 145, 34, 42, -0.15],
      [415, 108, 44, 28, 0.2],
      [430, 168, 32, 20, -0.2],
    ];
    for (const [cx, cy, rx, ry, rot] of blobs) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Warm desert / highland accents
    ctx.fillStyle = '#d4c96a';
    ctx.beginPath();
    ctx.ellipse(275, 118, 24, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(115, 100, 18, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Polar ice caps
    ctx.fillStyle = 'rgba(240, 250, 255, 0.85)';
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillRect(0, 238, 512, 18);

    // Swirling white cloud bands
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    for (let i = 0; i < 18; i++) {
      const cx = (i * 73 + 25) % 512;
      const cy = 36 + ((i * 41) % 184);
      const rx = 24 + (i % 4) * 14;
      const ry = 5 + (i % 3) * 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, ((i % 3) - 1) * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createMoonSurfaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#cfd4e0';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle regolith grain & maria patches
    for (let i = 0; i < 45; i++) {
      const x = (i * 97 + 19) % 512;
      const y = (i * 53 + 11) % 256;
      const r = 14 + (i % 5) * 11;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(145, 152, 172, 0.25)' : 'rgba(245, 248, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp crater circles with bright rim + shaded interior
    const craters = [
      [68, 74, 28],
      [152, 148, 36],
      [246, 62, 22],
      [315, 134, 42],
      [422, 84, 30],
      [464, 186, 24],
      [96, 198, 20],
      [212, 194, 26],
      [388, 178, 18],
    ];
    for (const [cx, cy, r] of craters) {
      ctx.fillStyle = '#eef2fa';
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#9aa2b8';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, r * 0.85, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#b4bccf';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class WorldScene {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private skyMat: THREE.ShaderMaterial;
  private skyMesh: THREE.Mesh;
  private sunDisc: THREE.Mesh;
  private moonDisc: THREE.Mesh;
  private earthGroup: THREE.Group;
  private earthMesh: THREE.Mesh;
  private earthAtmoMat: THREE.MeshBasicMaterial;
  private earthMat: THREE.MeshStandardMaterial;
  private fog: THREE.FogExp2;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;

  private starField: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private cloudGroup: THREE.Group;
  private parallaxMidGroup: THREE.Group;
  private parallaxFarGroup: THREE.Group;

  private courseGroup: THREE.Group;
  private platformVisuals: PlatformVisual[] = [];
  private hookVisuals: Map<number, HookVisual> = new Map();
  private summitRings: THREE.Mesh[] = [];

  private playerGroup: THREE.Group;
  private playerMesh: THREE.Mesh;
  private contactShadow: THREE.Mesh;
  private contactShadowMat: THREE.ShaderMaterial;

  private wireRopeMesh: THREE.Mesh;
  private aimGuideLine: THREE.Line;
  private aimGuideGeo: THREE.BufferGeometry;

  private particles: Particle[] = [];
  private particleIdx = 0;

  private tmpColorA = new THREE.Color();
  private tmpColorB = new THREE.Color();
  private tmpColorC = new THREE.Color();

  private camX = 0;
  private camY = 3.2;
  private camZ = 22.6;
  private camYOffset = 2.0;
  private isPortrait = false;
  private viewAspect = 1.6;

  private rooftopTex: THREE.Texture;
  private moonTex: THREE.CanvasTexture;
  private texturesToInit: THREE.Texture[] = [];
  private maxCourseY = 72;
  private mode: GameMode = 'normal30';

  constructor(platforms: PlatformData[], hooks: HookData[], mode: GameMode = 'normal30') {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 320);
    this.mode = mode;

    // Constant fog (animated via color, never toggled)
    this.fog = new THREE.FogExp2('#ff9252', 0.0055);
    this.scene.fog = this.fog;

    // Sky Dome Shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: ZONE_PALETTES_30[0].zenith.clone() },
        uHorizon: { value: ZONE_PALETTES_30[0].horizon.clone() },
        uGround: { value: ZONE_PALETTES_30[0].ground.clone() },
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y + 0.14, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 0.0001), 0.58))
            : mix(uHorizon, uGround, pow(max(-h, 0.0001), 0.55));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(195, 24, 16), this.skyMat);
    this.scene.add(this.skyMesh);

    // Glowing Sunset Sun Disc & Starry Night Moon Disc
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, fog: false, transparent: true, opacity: 0.92 }),
    );
    this.sunDisc.position.set(16, 12, -95);
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(5.2, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff8c7, fog: false, transparent: true, opacity: 0.0 }),
    );
    this.moonDisc.position.set(-14, 58, -90);
    this.scene.add(this.moonDisc);

    // Blue Earth in deep space background (visible in 100 Challenge space/Moon zone)
    const earthTex = createEarthTexture();
    this.texturesToInit.push(earthTex);
    this.earthGroup = new THREE.Group();
    this.earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      emissive: new THREE.Color('#13469e'),
      emissiveIntensity: 0.55,
      roughness: 0.55,
      metalness: 0.05,
      fog: false,
      transparent: true,
      opacity: 0.0,
    });
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(13.5, 32, 24), this.earthMat);
    this.earthGroup.add(this.earthMesh);

    this.earthAtmoMat = new THREE.MeshBasicMaterial({
      color: 0x5cd8ff,
      transparent: true,
      opacity: 0.0,
      fog: false,
      side: THREE.BackSide,
      depthWrite: false,
    });
    const earthAtmo = new THREE.Mesh(new THREE.SphereGeometry(15.1, 28, 20), this.earthAtmoMat);
    this.earthGroup.add(earthAtmo);
    this.earthGroup.position.set(-16, 232, -88);
    this.earthGroup.visible = false;
    this.scene.add(this.earthGroup);

    // 3-Point World Lighting (constant count across all modes)
    this.hemiLight = new THREE.HemisphereLight(0xffe0ba, 0x6b456e, 1.55);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffc980, 2.5);
    this.sunLight.position.set(14, 24, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -0.0012;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x8cd4ff, 0.78);
    this.rimLight.position.set(-14, 10, -10);
    this.scene.add(this.rimLight);

    // Starfield (spans from starry skyscrapers all the way through space & Moon)
    const { points, mat } = this.createStarField();
    this.starField = points;
    this.starMat = mat;
    this.scene.add(this.starField);

    // Load Rooftop Texture + Procedural Moon Surface Texture
    const texLoader = new THREE.TextureLoader();
    this.rooftopTex = texLoader.load('assets/textures/rooftop_tile.png');
    this.rooftopTex.colorSpace = THREE.SRGBColorSpace;
    this.rooftopTex.wrapS = THREE.RepeatWrapping;
    this.rooftopTex.wrapT = THREE.RepeatWrapping;
    this.texturesToInit.push(this.rooftopTex);

    this.moonTex = createMoonSurfaceTexture();
    this.texturesToInit.push(this.moonTex);

    // Distant Parallax Cityscape & Clouds
    this.parallaxMidGroup = new THREE.Group();
    this.parallaxFarGroup = new THREE.Group();
    this.cloudGroup = new THREE.Group();
    this.buildParallaxScenery(this.rooftopTex);
    this.scene.add(this.parallaxFarGroup);
    this.scene.add(this.parallaxMidGroup);
    this.scene.add(this.cloudGroup);

    // Dynamic Course Container (rebuilt cleanly on mode switch)
    this.courseGroup = new THREE.Group();
    this.scene.add(this.courseGroup);
    this.loadCourse(platforms, hooks, mode);

    // Build Kogane Character Sprite + Contact Shadow
    const koganeTex = texLoader.load('assets/sprites/kogane_jump.png');
    koganeTex.colorSpace = THREE.SRGBColorSpace;
    koganeTex.minFilter = THREE.LinearMipmapLinearFilter;
    koganeTex.magFilter = THREE.LinearFilter;
    this.texturesToInit.push(koganeTex);

    this.playerGroup = new THREE.Group();
    const spriteGeo = new THREE.PlaneGeometry(2.85, 2.85);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: koganeTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.playerMesh = new THREE.Mesh(spriteGeo, spriteMat);
    this.playerMesh.position.set(0, 1.36, 1.62);
    this.playerMesh.renderOrder = 4;
    this.playerGroup.add(this.playerMesh);
    this.scene.add(this.playerGroup);

    // Grounded Contact-Shadow Decal
    const shadowGeo = new THREE.PlaneGeometry(1.9, 1.25);
    shadowGeo.rotateX(-Math.PI / 2);
    this.contactShadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { uOpacity: { value: 0.58 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float alpha = (1.0 - smoothstep(0.12, 1.0, d)) * uOpacity;
          gl_FragColor = vec4(0.03, 0.04, 0.1, alpha);
        }
      `,
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, this.contactShadowMat);
    this.contactShadow.renderOrder = 3;
    this.scene.add(this.contactShadow);

    // Active Wire Rope Mesh
    const ropeGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 8, 1);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 0xfff8b0,
      emissive: 0x45f2ff,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    this.wireRopeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    this.wireRopeMesh.visible = false;
    this.scene.add(this.wireRopeMesh);

    // Subtle Aim Preview Line to Highlighted Hook
    this.aimGuideGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3(),
    ]);
    const aimGuideMat = new THREE.LineBasicMaterial({
      color: 0x7df9ff,
      transparent: true,
      opacity: 0.65,
    });
    this.aimGuideLine = new THREE.Line(this.aimGuideGeo, aimGuideMat);
    this.aimGuideLine.visible = false;
    this.scene.add(this.aimGuideLine);

    // Pooled 3D Particles
    this.initParticles();

    this.updateViewportFraming(window.innerWidth, window.innerHeight);
  }

  loadCourse(platforms: PlatformData[], hooks: HookData[], mode: GameMode): void {
    this.mode = mode;
    this.maxCourseY = platforms[platforms.length - 1]?.y ?? 72;

    // Clear previous course meshes
    while (this.courseGroup.children.length > 0) {
      const child = this.courseGroup.children[this.courseGroup.children.length - 1];
      this.courseGroup.remove(child);
    }
    this.platformVisuals = [];
    this.hookVisuals.clear();
    this.summitRings = [];

    this.buildPlatforms(platforms, this.rooftopTex);
    this.buildHooks(hooks);
  }

  resetCamera(startY = 0): void {
    this.camX = 0;
    this.camY = Math.max(2.6, startY + this.camYOffset);
  }

  getVisibleBottomY(): number {
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfH = Math.tan(vFovRad * 0.5) * this.camZ;
    return this.camY + 0.4 - halfH;
  }

  getTexturesToWarm(): THREE.Texture[] {
    return this.texturesToInit;
  }

  private createStarField(): { points: THREE.Points; mat: THREE.PointsMaterial } {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = (i * 137.508 * Math.PI) / 180;
      const radius = 58 + (i % 23) * 2.4;
      positions[i * 3] = Math.cos(angle) * radius;
      // Cover both 30-step starry zone (y ~ 22..100) and 100-challenge space/Moon (y ~ 100..280)
      positions[i * 3 + 1] = 22 + ((i * 37) % 260);
      positions[i * 3 + 2] = -32 - Math.abs(Math.sin(angle)) * 68;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfff8dc,
      size: 0.78,
      transparent: true,
      opacity: 0.0,
      fog: false,
      depthWrite: false,
    });
    return { points: new THREE.Points(geo, mat), mat };
  }

  private buildParallaxScenery(rooftopTex: THREE.Texture): void {
    const winColors = [0xffcf70, 0x70f0ff, 0xff70c8, 0xfff4b8];
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);

    const midMatSunset = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 0x6b4b6e,
      roughness: 0.85,
      metalness: 0.1,
    });
    const midMatNeon = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 0x2c3875,
      roughness: 0.7,
      metalness: 0.25,
    });
    const farMat = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 0x3d3a6b,
      roughness: 0.9,
      metalness: 0.05,
    });

    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (16.5 + ((i * 3.9) % 16));
      const w = 3.4 + (i % 3) * 1.1;
      const h = 11 + (i % 5) * 4.5;
      const d = 3.4 + (i % 3) * 1.1;
      const yBase = -8 + Math.floor(i / 3) * 8.5;
      const z = -14 - (i % 4) * 2.5;

      const mesh = new THREE.Mesh(buildingGeo, yBase > 18 ? midMatNeon : midMatSunset);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, yBase + h * 0.5, z);
      this.parallaxMidGroup.add(mesh);

      const stripMat = new THREE.MeshStandardMaterial({
        color: winColors[i % winColors.length],
        emissive: winColors[i % winColors.length],
        emissiveIntensity: 1.25,
        roughness: 0.4,
      });
      const strip = new THREE.Mesh(buildingGeo, stripMat);
      strip.scale.set(w * 0.68, 0.38, 0.16);
      strip.position.set(x, yBase + h - 0.9, z + d * 0.5 + 0.08);
      this.parallaxMidGroup.add(strip);
    }

    for (let i = 0; i < 22; i++) {
      const x = -52 + i * 5.0 + ((i % 3) - 1) * 0.9;
      const w = 3.0 + (i % 3) * 1.1;
      const h = 14 + (i % 5) * 6.5;
      const z = -32 - (i % 3) * 5;
      const mesh = new THREE.Mesh(buildingGeo, farMat);
      mesh.scale.set(w, h, 4.0);
      mesh.position.set(x, -10 + h * 0.5, z);
      this.parallaxFarGroup.add(mesh);
    }

    // Fluffy 3D clouds spanning Zone 4 (雲上の電波塔, y ~ 50..108)
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xd6f3ff,
      emissiveIntensity: 0.35,
      roughness: 0.95,
      metalness: 0.0,
    });

    for (let i = 0; i < 34; i++) {
      const cluster = new THREE.Group();
      const x = -30 + ((i * 8.3) % 60);
      const y = 50 + (i % 14) * 4.2;
      const z = -8.5 - (i % 5) * 3.6;
      cluster.position.set(x, y, z);

      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        const rx = 1.8 + ((i + p) % 3) * 0.65;
        const ry = 0.85 + (p === 1 ? 0.42 : 0);
        puff.scale.set(rx, ry, rx * 0.75);
        puff.position.set((p - 1) * 1.4, p === 1 ? 0.35 : 0, 0);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
  }

  private createArrowGeometry(): THREE.ExtrudeGeometry {
    const shape = new THREE.Shape();
    shape.moveTo(0.28, 0);
    shape.lineTo(-0.18, 0.22);
    shape.lineTo(-0.08, 0.08);
    shape.lineTo(-0.26, 0.08);
    shape.lineTo(-0.26, -0.08);
    shape.lineTo(-0.08, -0.08);
    shape.lineTo(-0.18, -0.22);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: false,
    });
    geo.center();
    return geo;
  }

  private buildPlatforms(platforms: PlatformData[], rooftopTex: THREE.Texture): void {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    const arrowGeo = this.createArrowGeometry();

    // Shared materials per zone so 101 platforms build instantly and stay GPU-light
    const topMats = new Map<ZoneId, THREE.MeshStandardMaterial>();
    const corniceMats = new Map<ZoneId, THREE.MeshStandardMaterial>();
    const zoneEdgeMats = new Map<ZoneId, THREE.MeshStandardMaterial>();

    const getTopMat = (z: ZoneId) => {
      let m = topMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          map: rooftopTex,
          color: PLATFORM_THEME[z].topTint,
          roughness: 0.68,
          metalness: 0.08,
        });
        topMats.set(z, m);
      }
      return m;
    };

    const getCorniceMat = (z: ZoneId) => {
      let m = corniceMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          map: rooftopTex,
          color: PLATFORM_THEME[z].bodyColor,
          roughness: 0.78,
          metalness: z === 'neon' || z === 'clouds' || z === 'space' ? 0.25 : 0.08,
        });
        corniceMats.set(z, m);
      }
      return m;
    };

    const getZoneEdgeMat = (z: ZoneId) => {
      let m = zoneEdgeMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color: PLATFORM_THEME[z].edgeColor,
          emissive: PLATFORM_THEME[z].edgeEmissive,
          emissiveIntensity: 0.88,
          roughness: 0.25,
        });
        zoneEdgeMats.set(z, m);
      }
      return m;
    };

    const cpEdgeMat = new THREE.MeshStandardMaterial({
      color: 0x9bffb8,
      emissive: 0x24e685,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    const goalEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xfff580,
      emissive: 0xffb700,
      emissiveIntensity: 1.25,
      roughness: 0.25,
    });
    const movingEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xffe478,
      emissive: 0xff941a,
      emissiveIntensity: 1.05,
      roughness: 0.25,
    });
    const moveBarHorizMat = new THREE.MeshStandardMaterial({
      color: 0xffd24d,
      emissive: 0xff8c1a,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const moveBarVertMat = new THREE.MeshStandardMaterial({
      color: 0x6bffd4,
      emissive: 0x16d9a2,
      emissiveIntensity: 1.15,
      roughness: 0.3,
    });
    const badgeBackMat = new THREE.MeshStandardMaterial({
      color: 0x121830,
      roughness: 0.8,
      metalness: 0.1,
    });
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0xe8f0ff,
      metalness: 0.5,
      roughness: 0.3,
    });
    const acMat = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 0xe3e8ef,
      roughness: 0.6,
    });
    const signPinkMat = new THREE.MeshStandardMaterial({
      color: 0xff5ec4,
      emissive: 0xff2fa8,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const signCyanMat = new THREE.MeshStandardMaterial({
      color: 0x4df5ff,
      emissive: 0x1ce0ff,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });

    for (const p of platforms) {
      const group = new THREE.Group();
      group.position.set(p.x, p.y, 0);

      // Special Floor 100 Moon Surface!
      if (p.isMoonGoal) {
        this.buildMoonSurface(group, p);
        this.courseGroup.add(group);
        this.platformVisuals.push({ group, data: p });
        continue;
      }

      const isMoving = p.moveAmpX > 0 || p.moveAmpY > 0;

      // 1. Thick textured rooftop top slab (top surface strictly at local y = 0)
      const slab = new THREE.Mesh(boxGeo, getTopMat(p.zone));
      slab.scale.set(p.width, p.height, p.depth);
      slab.position.set(0, -p.height * 0.5, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);

      // 2. Bright unmistakable front-top landing rim edge
      const edgeMat = p.isCheckpoint
        ? cpEdgeMat
        : p.isGoal
          ? goalEdgeMat
          : isMoving
            ? movingEdgeMat
            : getZoneEdgeMat(p.zone);

      const frontEdge = new THREE.Mesh(boxGeo, edgeMat);
      frontEdge.scale.set(p.width + 0.1, 0.16, 0.22);
      frontEdge.position.set(0, -0.06, p.depth * 0.5 + 0.02);
      group.add(frontEdge);

      const topStrip = new THREE.Mesh(boxGeo, edgeMat);
      topStrip.scale.set(p.width - 0.14, 0.04, 0.2);
      topStrip.position.set(0, 0.008, p.depth * 0.5 - 0.18);
      group.add(topStrip);

      // 3. Underside cornice or moving-platform arrows
      let leftArrow: THREE.Mesh | undefined;
      let leftArrowMat: THREE.MeshStandardMaterial | undefined;
      let rightArrow: THREE.Mesh | undefined;
      let rightArrowMat: THREE.MeshStandardMaterial | undefined;
      let upArrow: THREE.Mesh | undefined;
      let upArrowMat: THREE.MeshStandardMaterial | undefined;
      let downArrow: THREE.Mesh | undefined;
      let downArrowMat: THREE.MeshStandardMaterial | undefined;

      if (p.step === 0) {
        const base = new THREE.Mesh(boxGeo, getCorniceMat(p.zone));
        base.scale.set(p.width * 0.94, 8.0, p.depth * 0.9);
        base.position.set(0, -p.height - 4.0, 0);
        base.receiveShadow = true;
        group.add(base);
      } else if (!isMoving) {
        const cornice = new THREE.Mesh(boxGeo, getCorniceMat(p.zone));
        cornice.scale.set(p.width * 0.88, 0.34, p.depth * 0.84);
        cornice.position.set(0, -p.height - 0.17, -0.04);
        cornice.castShadow = true;
        group.add(cornice);
      } else {
        const underBar = new THREE.Mesh(boxGeo, p.moveAmpY > 0 ? moveBarVertMat : moveBarHorizMat);
        underBar.scale.set(p.width * 0.76, 0.2, p.depth * 0.45);
        underBar.position.set(0, -p.height - 0.11, 0);
        group.add(underBar);

        const badgeBack = new THREE.Mesh(boxGeo, badgeBackMat);
        badgeBack.scale.set(p.width * 0.86, p.height * 0.58, 0.08);
        badgeBack.position.set(0, -p.height * 0.56, p.depth * 0.5 + 0.04);
        group.add(badgeBack);

        const arrowZ = p.depth * 0.5 + 0.15;

        if (p.moveAmpX > 0) {
          leftArrowMat = new THREE.MeshStandardMaterial({
            color: 0xfff3a0,
            emissive: 0xffb700,
            emissiveIntensity: 1.4,
            roughness: 0.2,
          });
          leftArrow = new THREE.Mesh(arrowGeo, leftArrowMat);
          leftArrow.rotation.z = Math.PI;
          leftArrow.position.set(-p.width * 0.3, -p.height * 0.56, arrowZ);
          group.add(leftArrow);

          rightArrowMat = new THREE.MeshStandardMaterial({
            color: 0xfff3a0,
            emissive: 0xffb700,
            emissiveIntensity: 1.4,
            roughness: 0.2,
          });
          rightArrow = new THREE.Mesh(arrowGeo, rightArrowMat);
          rightArrow.position.set(p.width * 0.3, -p.height * 0.56, arrowZ);
          group.add(rightArrow);
        }

        if (p.moveAmpY > 0) {
          upArrowMat = new THREE.MeshStandardMaterial({
            color: 0x9effdf,
            emissive: 0x1ef2a8,
            emissiveIntensity: 1.5,
            roughness: 0.2,
          });
          upArrow = new THREE.Mesh(arrowGeo, upArrowMat);
          upArrow.rotation.z = Math.PI * 0.5;
          upArrow.scale.setScalar(0.82);
          upArrow.position.set(-0.22, -p.height * 0.56, arrowZ);
          group.add(upArrow);

          downArrowMat = new THREE.MeshStandardMaterial({
            color: 0x9effdf,
            emissive: 0x1ef2a8,
            emissiveIntensity: 1.5,
            roughness: 0.2,
          });
          downArrow = new THREE.Mesh(arrowGeo, downArrowMat);
          downArrow.rotation.z = -Math.PI * 0.5;
          downArrow.scale.setScalar(0.82);
          downArrow.position.set(0.22, -p.height * 0.56, arrowZ);
          group.add(downArrow);
        }
      }

      // 4. Zone-themed rooftop props at the back edge
      if (!p.isGoal && !p.isCheckpoint && !isMoving) {
        if (p.zone === 'sunset' && p.step % 2 === 1) {
          const ac = new THREE.Mesh(boxGeo, acMat);
          ac.scale.set(0.75, 0.52, 0.44);
          ac.position.set(p.width * 0.28, 0.26, -p.depth * 0.34);
          group.add(ac);
        } else if (p.zone === 'neon' && p.step % 2 === 0) {
          const sign = new THREE.Mesh(boxGeo, p.step % 4 === 0 ? signPinkMat : signCyanMat);
          sign.scale.set(1.2, 0.62, 0.14);
          sign.position.set(-p.width * 0.22, 0.5, -p.depth * 0.38);
          group.add(sign);
        }
      }

      // 5. Checkpoint Beacon Pole (normal30 only)
      let cpLightMesh: THREE.Mesh | undefined;
      let cpFlagMat: THREE.MeshStandardMaterial | undefined;
      if (p.isCheckpoint) {
        const pole = new THREE.Mesh(cylGeo, poleMat);
        pole.scale.set(0.08, 2.2, 0.08);
        pole.position.set(p.width * 0.38, 1.1, -0.85);
        group.add(pole);

        cpFlagMat = new THREE.MeshStandardMaterial({
          color: 0xffd166,
          emissive: 0xff9900,
          emissiveIntensity: 0.9,
          roughness: 0.3,
        });
        cpLightMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), cpFlagMat);
        cpLightMesh.position.set(p.width * 0.38, 2.35, -0.85);
        group.add(cpLightMesh);
      }

      // 6. Goal Summit Radio Tower (Step 30 in normal30)
      if (p.isGoal) {
        this.buildSummitRadioTower(group);
      }

      this.courseGroup.add(group);
      this.platformVisuals.push({
        group,
        data: p,
        cpLightMesh,
        cpFlagMat,
        leftArrow,
        leftArrowMat,
        rightArrow,
        rightArrowMat,
        upArrow,
        upArrowMat,
        downArrow,
        downArrowMat,
      });
    }
  }

  private buildMoonSurface(parent: THREE.Group, p: PlatformData): void {
    // Broad curved/terraced lunar crust with top landing surface strictly at local y = 0
    const regolithMat = new THREE.MeshStandardMaterial({
      map: this.moonTex,
      color: 0xe8edf7,
      roughness: 0.88,
      metalness: 0.04,
    });
    const underCrustMat = new THREE.MeshStandardMaterial({
      map: this.moonTex,
      color: 0x9aa4bd,
      roughness: 0.92,
      metalness: 0.05,
    });
    const rimGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfff7b8,
      emissive: 0xffe066,
      emissiveIntensity: 0.95,
      roughness: 0.35,
    });

    // Main lunar slab (top strictly at y = 0, compact thickness so Step 99 below stays 100% visible)
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(p.width, p.height, p.depth), regolithMat);
    topSlab.position.set(0, -p.height * 0.5, 0);
    topSlab.receiveShadow = true;
    parent.add(topSlab);

    // Subtle tapered lunar underside bezel (never occludes Step 99 below)
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(p.width * 0.92, 0.36, p.depth * 0.86),
      underCrustMat,
    );
    bezel.position.set(0, -p.height - 0.18, -0.05);
    parent.add(bezel);

    // Bright moonbeam front landing rim so landing plane y = 0 is unmistakable
    const frontRim = new THREE.Mesh(
      new THREE.BoxGeometry(p.width + 0.14, 0.16, 0.18),
      rimGlowMat,
    );
    frontRim.position.set(0, -0.06, p.depth * 0.5 + 0.01);
    parent.add(frontRim);

    // 3D Lunar Craters (raised ring rims + recessed dark crater basins)
    const craterRimMat = new THREE.MeshStandardMaterial({
      color: 0xe3e9f5,
      roughness: 0.85,
    });
    const craterFloorMat = new THREE.MeshStandardMaterial({
      color: 0x7a839c,
      roughness: 0.95,
    });

    const craters: Array<{ x: number; z: number; r: number }> = [
      { x: -6.4, z: -0.35, r: 1.05 },
      { x: -3.1, z: -0.55, r: 0.82 },
      { x: 1.1, z: -0.45, r: 1.12 },
      { x: 5.8, z: -0.3, r: 0.95 },
      { x: -4.6, z: 0.55, r: 0.58 },
      { x: 3.3, z: 0.58, r: 0.62 },
    ];
    for (const c of craters) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(c.r, c.r * 0.16, 8, 22), craterRimMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.set(c.x, 0.07, c.z);
      parent.add(rim);

      const floor = new THREE.Mesh(new THREE.CircleGeometry(c.r * 0.86, 20), craterFloorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.position.set(c.x, 0.025, c.z);
      parent.add(floor);
    }

    // Lunar Signal Antenna & Pulsing Signal Rings (right-back so Kogane stands cleanly in front)
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(5.2, 0, -1.05);

    const mastMat = new THREE.MeshStandardMaterial({
      color: 0xf4f8ff,
      metalness: 0.55,
      roughness: 0.25,
    });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 5.4, 10), mastMat);
    mast.position.y = 2.7;
    antennaGroup.add(mast);

    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      mastMat,
    );
    dish.position.set(0, 4.9, 0);
    dish.rotation.x = Math.PI * 0.75;
    antennaGroup.add(dish);

    const orbMat = new THREE.MeshStandardMaterial({
      color: 0x9effdb,
      emissive: 0x3bffa8,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), orbMat);
    orb.position.y = 5.65;
    antennaGroup.add(orb);

    const ringGeo = new THREE.TorusGeometry(1.0, 0.075, 8, 28);
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x5ef2ff : 0x66ffba,
        transparent: true,
        opacity: 0.85,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 5.65, 0);
      ring.userData.phase = i / 3;
      antennaGroup.add(ring);
      this.summitRings.push(ring);
    }

    parent.add(antennaGroup);
  }

  private buildSummitRadioTower(parent: THREE.Group): void {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(0, 0, -1.0);

    const redMat = new THREE.MeshStandardMaterial({
      color: 0xff4255,
      emissive: 0x660b15,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.45,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xf7fbff,
      roughness: 0.3,
      metalness: 0.4,
    });

    const tiers = [
      { y: 1.1, rBot: 1.35, rTop: 0.95, h: 2.2, mat: redMat },
      { y: 3.2, rBot: 0.95, rTop: 0.62, h: 2.0, mat: whiteMat },
      { y: 5.1, rBot: 0.62, rTop: 0.32, h: 1.8, mat: redMat },
      { y: 6.8, rBot: 0.25, rTop: 0.1, h: 1.6, mat: whiteMat },
    ];
    for (const t of tiers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 8), t.mat);
      m.position.y = t.y;
      towerGroup.add(m);
    }

    const tipMat = new THREE.MeshStandardMaterial({
      color: 0x9effdb,
      emissive: 0x3bffa8,
      emissiveIntensity: 2.0,
      roughness: 0.15,
    });
    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), tipMat);
    tipOrb.position.y = 7.85;
    towerGroup.add(tipOrb);

    const ringGeo = new THREE.TorusGeometry(1.0, 0.07, 8, 28);
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x5ef2ff : 0x66ffba,
        transparent: true,
        opacity: 0.85,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 7.85, 0);
      ring.userData.phase = i / 3;
      towerGroup.add(ring);
      this.summitRings.push(ring);
    }

    parent.add(towerGroup);
  }

  private buildHooks(hooks: HookData[]): void {
    const ringGeo = new THREE.TorusGeometry(0.42, 0.1, 10, 20);
    const coreGeo = new THREE.OctahedronGeometry(0.24, 0);
    const reticleGeo = new THREE.TorusGeometry(0.78, 0.07, 8, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0x47eeff,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });

    for (const h of hooks) {
      const group = new THREE.Group();
      group.position.set(h.x, h.y, 0.4);

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xffe875,
        emissive: 0xffaa00,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.3,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      group.add(ring);

      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);

      const reticleMat = new THREE.MeshBasicMaterial({
        color: 0x6bffd4,
        transparent: true,
        opacity: 0.0,
      });
      const reticle = new THREE.Mesh(reticleGeo, reticleMat);
      group.add(reticle);

      this.courseGroup.add(group);
      this.hookVisuals.set(h.id, { group, ring, core, reticle, ringMat, reticleMat, data: h });
    }
  }

  private initParticles(): void {
    const geo = new THREE.SphereGeometry(0.14, 6, 6);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfff5a8,
        transparent: true,
        opacity: 0.9,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        baseScale: 1,
      });
    }
  }

  spawnBurst(x: number, y: number, colorHex: number, count = 10, speed = 4.2): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIdx];
      this.particleIdx = (this.particleIdx + 1) % this.particles.length;

      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + 1.4;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.maxLife = 0.28 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.baseScale = 0.7 + Math.random() * 0.75;

      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      p.mesh.position.set(x, y, 0.7);
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.visible = true;
    }
  }

  markCheckpointActivated(step: number): void {
    for (const pv of this.platformVisuals) {
      if (pv.data.step === step && pv.cpFlagMat) {
        pv.cpFlagMat.color.setHex(0x66ffba);
        pv.cpFlagMat.emissive.setHex(0x14e888);
        pv.cpFlagMat.emissiveIntensity = 1.8;
      }
    }
  }

  resetCheckpoints(): void {
    for (const pv of this.platformVisuals) {
      if (pv.data.isCheckpoint && pv.cpFlagMat) {
        pv.cpFlagMat.color.setHex(0xffd166);
        pv.cpFlagMat.emissive.setHex(0xff9900);
        pv.cpFlagMat.emissiveIntensity = 0.9;
      }
    }
  }

  updateViewportFraming(width: number, height: number): void {
    const aspect = Math.max(0.4, width / Math.max(1, height));
    this.viewAspect = aspect;
    this.isPortrait = aspect < 0.85;
    this.camera.aspect = aspect;

    if (this.isPortrait) {
      this.camera.fov = 50;
      this.camZ = Math.min(23.0, Math.max(19.5, 10.2 / Math.max(0.45, aspect)));
      this.camYOffset = 0.7;
    } else if (aspect < 1.25) {
      this.camera.fov = 48;
      this.camZ = 22.0;
      this.camYOffset = 1.5;
    } else {
      this.camera.fov = 48;
      this.camZ = 22.6;
      this.camYOffset = 2.0;
    }

    this.camera.updateProjectionMatrix();
  }

  private sampleAltitudePalette(altitudeT: number): { palA: ZonePalette; palB: ZonePalette; blend: number } {
    if (this.mode === 'normal30') {
      const scaled = altitudeT * (ZONE_PALETTES_30.length - 1);
      const idxA = Math.min(ZONE_PALETTES_30.length - 2, Math.floor(scaled));
      return {
        palA: ZONE_PALETTES_30[idxA],
        palB: ZONE_PALETTES_30[idxA + 1],
        blend: scaled - idxA,
      };
    }

    const stops = CHALLENGE_100_PALETTES;
    for (let i = 0; i < stops.length - 1; i++) {
      if (altitudeT <= stops[i + 1].t) {
        const span = Math.max(1e-4, stops[i + 1].t - stops[i].t);
        const blend = THREE.MathUtils.clamp((altitudeT - stops[i].t) / span, 0, 1);
        return { palA: stops[i], palB: stops[i + 1], blend };
      }
    }
    return {
      palA: stops[stops.length - 2],
      palB: stops[stops.length - 1],
      blend: 1,
    };
  }

  sync(
    dt: number,
    time: number,
    player: PlayerState,
    platforms: PlatformData[],
    targetHook: HookData | null,
    activeHook: HookData | null,
    isTitle: boolean,
    isFrozen = false,
    minFloorY = 0,
  ): void {
    // 1. Update platform meshes, directional arrows & checkpoint crystals
    const pulseWave = 0.1 * Math.sin(time * 8.0);
    for (const pv of this.platformVisuals) {
      pv.group.position.x = pv.data.x;
      pv.group.position.y = pv.data.y;

      if (pv.leftArrow && pv.leftArrowMat && pv.rightArrow && pv.rightArrowMat) {
        const movingRight = pv.data.vx > 0.08;
        const movingLeft = pv.data.vx < -0.08;
        pv.rightArrowMat.emissiveIntensity = movingRight ? 2.1 : 0.25;
        pv.rightArrowMat.color.setHex(movingRight ? 0xfff8b0 : 0x706855);
        pv.rightArrow.scale.setScalar(movingRight ? 1.16 + pulseWave : 0.78);

        pv.leftArrowMat.emissiveIntensity = movingLeft ? 2.1 : 0.25;
        pv.leftArrowMat.color.setHex(movingLeft ? 0xfff8b0 : 0x706855);
        pv.leftArrow.scale.setScalar(movingLeft ? 1.16 + pulseWave : 0.78);
      }

      if (pv.upArrow && pv.upArrowMat && pv.downArrow && pv.downArrowMat) {
        const movingUp = pv.data.vy > 0.04;
        const movingDown = pv.data.vy < -0.04;
        pv.upArrowMat.emissiveIntensity = movingUp ? 2.2 : 0.25;
        pv.upArrowMat.color.setHex(movingUp ? 0x8cffda : 0x456b60);
        pv.upArrow.scale.setScalar(movingUp ? 0.96 + pulseWave * 0.8 : 0.66);

        pv.downArrowMat.emissiveIntensity = movingDown ? 2.2 : 0.25;
        pv.downArrowMat.color.setHex(movingDown ? 0xffc66e : 0x6b5a45);
        pv.downArrowMat.emissive.setHex(movingDown ? 0xff8c1a : 0x1ef2a8);
        pv.downArrow.scale.setScalar(movingDown ? 0.96 + pulseWave * 0.8 : 0.66);
      }

      if (pv.cpLightMesh) {
        pv.cpLightMesh.rotation.y = time * 2.2;
        pv.cpLightMesh.position.y = 2.35 + Math.sin(time * 3.5) * 0.14;
      }
    }

    // 2. Update Kogane sprite transform
    this.playerGroup.position.set(player.x, player.y, 0);
    const sx = player.facing * player.squashX;
    const sy = player.squashY;
    this.playerMesh.scale.set(sx, sy, 1);
    this.playerMesh.position.y = 1.36 * sy;

    const targetTilt = isFrozen
      ? 0
      : player.onGround
        ? Math.sin(time * 10) * (Math.abs(player.vx) > 0.5 ? 0.05 : 0.012)
        : THREE.MathUtils.clamp(-player.vx * 0.022, -0.18, 0.18);
    this.playerMesh.rotation.z = isFrozen
      ? 0
      : THREE.MathUtils.lerp(this.playerMesh.rotation.z, targetTilt, Math.min(1, dt * 14));

    // 3. Project grounded contact shadow onto nearest platform directly below Kogane
    let shadowY = -999;
    for (const p of platforms) {
      if (
        player.x >= p.x - p.width * 0.52 &&
        player.x <= p.x + p.width * 0.52 &&
        p.y <= player.y + 0.15 &&
        p.y > shadowY
      ) {
        shadowY = p.y;
      }
    }
    if (shadowY > -900 && player.y - shadowY < 8.5) {
      const hAbove = Math.max(0, player.y - shadowY);
      const scale = Math.max(0.35, 1.0 - hAbove * 0.09);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(player.x, shadowY + 0.03, 0.45);
      this.contactShadow.scale.set(scale, 1, scale);
      this.contactShadowMat.uniforms.uOpacity.value = Math.max(0.14, 0.58 - hAbove * 0.055);
    } else {
      this.contactShadow.visible = false;
    }

    // 4. Update Hooks & Pre-Highlight Target Reticle
    for (const [id, hv] of this.hookVisuals) {
      const isTargeted = targetHook !== null && targetHook.id === id;
      const isActive = activeHook !== null && activeHook.id === id;

      hv.core.rotation.y = time * 2.8 + id;
      hv.core.rotation.x = time * 1.6;
      hv.ring.rotation.z = time * (isTargeted || isActive ? 3.8 : 1.1);

      if (isTargeted || isActive) {
        const pulse = 1.3 + Math.sin(time * 12) * 0.14;
        hv.group.scale.setScalar(pulse);
        hv.ringMat.emissive.setHex(0x45ffcb);
        hv.ringMat.emissiveIntensity = 2.0;
        hv.reticleMat.opacity = 0.95;
        hv.reticle.rotation.z = -time * 4.5;
        hv.reticle.scale.setScalar(1.0 + Math.sin(time * 10) * 0.1);
      } else {
        hv.group.scale.setScalar(1.0);
        hv.ringMat.emissive.setHex(0xffaa00);
        hv.ringMat.emissiveIntensity = 1.1;
        hv.reticleMat.opacity = 0.0;
      }
    }

    // 5. Update Active Wire Rope & Aim Guide Line
    const handX = player.x + player.facing * 0.6;
    const handY = player.y + 1.65;

    if (player.wireActive && activeHook) {
      const dx = activeHook.x - handX;
      const dy = activeHook.y - handY;
      const len = Math.hypot(dx, dy);
      if (len > 0.05) {
        this.wireRopeMesh.visible = true;
        this.wireRopeMesh.position.set(
          (handX + activeHook.x) * 0.5,
          (handY + activeHook.y) * 0.5,
          0.5,
        );
        this.wireRopeMesh.scale.set(1, len, 1);
        this.wireRopeMesh.rotation.z = Math.atan2(dy, dx) - Math.PI * 0.5;
      }
      this.aimGuideLine.visible = false;
    } else {
      this.wireRopeMesh.visible = false;
      if (!isTitle && targetHook && player.wireReady && !player.onGround) {
        const posAttr = this.aimGuideGeo.getAttribute('position') as THREE.BufferAttribute;
        posAttr.setXYZ(0, handX, handY, 0.5);
        posAttr.setXYZ(1, targetHook.x, targetHook.y, 0.5);
        posAttr.needsUpdate = true;
        this.aimGuideLine.visible = true;
      } else {
        this.aimGuideLine.visible = false;
      }
    }

    // 6. Animate Summit Radio / Lunar Signal Rings
    for (const ring of this.summitRings) {
      const p = (time * 0.65 + (ring.userData.phase as number)) % 1.0;
      const s = 0.5 + p * 3.8;
      ring.scale.setScalar(s);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = (1.0 - p) * 0.85;
    }

    // 7. Smooth Camera Tracking
    let nextPlat: PlatformData | null = null;
    for (const p of platforms) {
      if (p.baseY > player.y + 0.45) {
        nextPlat = p;
        break;
      }
    }
    const nextRefX = nextPlat ? nextPlat.baseX * 0.65 + nextPlat.x * 0.35 : player.x;

    let targetCamX: number;
    let targetCamY: number;

    if (isTitle) {
      targetCamX = Math.sin(time * 0.35) * 2.2;
      targetCamY = 3.5 + Math.sin(time * 0.45) * 0.5;
    } else {
      if (this.isPortrait) {
        const lookAhead = THREE.MathUtils.clamp((nextRefX - player.x) * 0.28, -2.2, 2.2);
        const portraitBound = STAGE_HALF_WIDTH - 2.6;
        targetCamX = THREE.MathUtils.clamp(player.x + lookAhead, -portraitBound, portraitBound);
      } else {
        const lookAhead = THREE.MathUtils.clamp((nextRefX - player.x) * 0.14, -1.8, 1.8);
        const maxPan = this.viewAspect >= 1.55 ? 4.4 : 6.8;
        targetCamX = THREE.MathUtils.clamp(player.x * 0.48 + lookAhead, -maxPan, maxPan);
      }

      if (this.mode === 'challenge100') {
        // Anchor camera to highest landed floor (with upward follow on big wire leaps) and NEVER move down
        const anchorY = Math.max(2.6, minFloorY + this.camYOffset);
        const airBoost = Math.max(0, player.y - (minFloorY + 3.0));
        targetCamY = Math.max(anchorY, anchorY + airBoost);
      } else {
        targetCamY = Math.max(2.6, player.y + this.camYOffset);
      }
    }

    const smoothX = Math.min(1, dt * (this.isPortrait ? 5.2 : 4.5));
    const smoothY = Math.min(1, dt * 6.5);
    this.camX = THREE.MathUtils.lerp(this.camX, targetCamX, smoothX);

    if (!isTitle && this.mode === 'challenge100') {
      const nextCamY = THREE.MathUtils.lerp(this.camY, targetCamY, smoothY);
      this.camY = Math.max(this.camY, nextCamY);
    } else {
      this.camY = THREE.MathUtils.lerp(this.camY, targetCamY, smoothY);
    }

    this.camera.position.set(this.camX, this.camY + 2.8, this.camZ);
    this.camera.lookAt(this.camX, this.camY + 0.4, 0);

    // Keep sky dome & shadow frustum centered on camera
    this.skyMesh.position.set(this.camX, this.camY, 0);
    this.sunLight.position.set(this.camX + 14, this.camY + 22, 18);
    this.sunLight.target.position.set(this.camX, this.camY, 0);
    this.sunLight.target.updateMatrixWorld();

    // Vertical parallax shift for distant city & gentle cloud drift
    this.parallaxMidGroup.position.y = this.camY * 0.24;
    this.parallaxFarGroup.position.y = this.camY * 0.46;
    this.cloudGroup.position.x = Math.sin(time * 0.14) * 1.8;

    // 8. Altitude-Driven Sky, Lighting, Stars, Sun, Moon & Blue Earth
    const altitudeT = THREE.MathUtils.clamp(this.camY / Math.max(1, this.maxCourseY), 0, 1);
    const { palA, palB, blend } = this.sampleAltitudePalette(altitudeT);

    this.tmpColorA.copy(palA.zenith).lerp(palB.zenith, blend);
    this.tmpColorB.copy(palA.horizon).lerp(palB.horizon, blend);
    this.tmpColorC.copy(palA.ground).lerp(palB.ground, blend);

    this.skyMat.uniforms.uZenith.value.copy(this.tmpColorA);
    this.skyMat.uniforms.uHorizon.value.copy(this.tmpColorB);
    this.skyMat.uniforms.uGround.value.copy(this.tmpColorC);
    this.fog.color.copy(this.tmpColorB);
    this.fog.density = this.mode === 'challenge100' && altitudeT > 0.65 ? 0.0022 : 0.0055;

    this.hemiLight.color.copy(palA.hemiSky).lerp(palB.hemiSky, blend);
    this.hemiLight.groundColor.copy(palA.hemiGround).lerp(palB.hemiGround, blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(palA.hemiIntensity, palB.hemiIntensity, blend);

    this.sunLight.color.copy(palA.sunColor).lerp(palB.sunColor, blend);
    this.sunLight.intensity = THREE.MathUtils.lerp(palA.sunIntensity, palB.sunIntensity, blend);

    if (this.mode === 'normal30') {
      (this.sunDisc.material as THREE.MeshBasicMaterial).opacity =
        Math.max(0, 1 - altitudeT * 3.2) * 0.92;
      this.sunDisc.position.y = this.camY + 6 - altitudeT * 10;

      const moonVis =
        altitudeT > 0.35 && altitudeT < 0.85
          ? Math.sin(((altitudeT - 0.35) / 0.5) * Math.PI)
          : 0;
      (this.moonDisc.material as THREE.MeshBasicMaterial).opacity = moonVis * 0.95;
      this.moonDisc.position.y = this.camY + 10;

      const starVis =
        altitudeT > 0.22 && altitudeT < 0.88
          ? Math.sin(((altitudeT - 0.22) / 0.66) * Math.PI)
          : 0;
      this.starMat.opacity = starVis * (0.78 + Math.sin(time * 3.0) * 0.15);

      this.earthGroup.visible = false;
    } else {
      // 100 Challenge celestial choreography:
      // Sunset sun near ground (camY 0..22)
      const sunAlpha = THREE.MathUtils.clamp(1 - this.camY / 24, 0, 1);
      (this.sunDisc.material as THREE.MeshBasicMaterial).opacity = sunAlpha * 0.92;
      this.sunDisc.position.y = this.camY + 6 - (1 - sunAlpha) * 10;

      // Distant crescent/full moon disc during city-night (camY 25..62), hidden once approaching space
      const cityMoonVis =
        this.camY > 25 && this.camY < 62 ? Math.sin(((this.camY - 25) / 37) * Math.PI) : 0;
      (this.moonDisc.material as THREE.MeshBasicMaterial).opacity = cityMoonVis * 0.9;
      this.moonDisc.position.y = this.camY + 10;

      // Stars shine in city starry zone (camY 18..62) AND return brilliantly from stratosphere into space (camY 105..max)
      const cityStarVis =
        this.camY > 18 && this.camY < 64 ? Math.sin(((this.camY - 18) / 46) * Math.PI) * 0.78 : 0;
      const spaceStarVis = THREE.MathUtils.clamp((this.camY - 105) / 45, 0, 1) * 0.95;
      const twinkle = 0.84 + Math.sin(time * 3.0) * 0.14;
      this.starMat.opacity = Math.max(cityStarVis, spaceStarVis) * twinkle;

      // Blue Earth rises into view in the starry sky as Kogane climbs into Space (camY > 165)
      const earthVis = THREE.MathUtils.clamp((this.camY - 165) / 36, 0, 1);
      this.earthGroup.visible = earthVis > 0.01;
      if (this.earthGroup.visible) {
        this.earthMat.opacity = earthVis;
        this.earthAtmoMat.opacity = earthVis * 0.34;
        this.earthGroup.position.set(this.camX - 15.5, this.camY + 11.5, -82);
        this.earthMesh.rotation.y = time * 0.06;
      }
    }

    // 9. Update Pooled Particles
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * ratio);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio;
    }
  }
}
