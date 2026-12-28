import * as THREE from 'three';

export interface OceanUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
  uDeepColor: { value: THREE.Color };
  uShallowColor: { value: THREE.Color };
  uFoamColor: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

export interface SkyUniforms {
  [uniform: string]: THREE.IUniform;
  uTime: { value: number };
  uZenith: { value: THREE.Color };
  uMid: { value: THREE.Color };
  uHorizon: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

export function createSummerSkyDome(): { mesh: THREE.Mesh; uniforms: SkyUniforms } {
  const geo = new THREE.SphereGeometry(420, 32, 20);
  const uniforms: SkyUniforms = {
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color('#1478cc') },
    uMid: { value: new THREE.Color('#57c2f4') },
    uHorizon: { value: new THREE.Color('#d2f4ff') },
    uSunDir: { value: new THREE.Vector3(0.38, 0.44, -0.81).normalize() },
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
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export const OCEAN_SIZE = 440;
export const OCEAN_SEGMENTS = 140;
export const OCEAN_GRID_STEP = OCEAN_SIZE / OCEAN_SEGMENTS;

export function createOceanSurface(): { mesh: THREE.Mesh; uniforms: OceanUniforms } {
  const geo = new THREE.PlaneGeometry(OCEAN_SIZE, OCEAN_SIZE, OCEAN_SEGMENTS, OCEAN_SEGMENTS);
  geo.rotateX(-Math.PI / 2);

  const uniforms: OceanUniforms = {
    uTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
    uDeepColor: { value: new THREE.Color('#044b70') },
    uShallowColor: { value: new THREE.Color('#0f9cb5') },
    uFoamColor: { value: new THREE.Color('#ecfdff') },
    uSunDir: { value: new THREE.Vector3(0.38, 0.52, -0.76).normalize() },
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
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, -0.35, 0);
  return { mesh, uniforms };
}
