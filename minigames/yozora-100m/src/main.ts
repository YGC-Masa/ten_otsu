import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import {
  HIT_PART_LABELS,
  type GameMode,
  type GameScreen,
  type GameStateSnapshot,
  type ShotRecord,
  type WindState,
} from './types';
import { KyudoSfx } from './sfx';
import { createDojoEnvironment, type DojoEnvironment } from './environment';
import { createScarecrowSystem, type ScarecrowSystem } from './scarecrows';
import { JapaneseBowViewmodel } from './bow';
import { ArrowSystem, type ArrowResolveEvent } from './arrow';
import { RainbowTrailOverlay } from './trailOverlay';
import { HeartMeteorEffect } from './meteor';
import { KyudoControls } from './controls';
import { warmupShaders } from './shaderWarmup';
import { YozoraArcher } from './yozoraArcher';

// Enable BVH-accelerated raycasting for fast 3D hit detection
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const EYE_HEIGHT = 1.55;
const FOV_1X = 56;

/** Continuous true optical magnification: tan(fov / 2) = tan(FOV_1X / 2) / zoom */
function zoomToFov(zoom: number): number {
  const z = THREE.MathUtils.clamp(zoom, 1.0, 4.0);
  return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(FOV_1X * 0.5)) / z));
}

function formatElevation(elevM: number): string {
  if (Math.abs(elevM) < 0.05) return '±0.0m';
  return `${elevM > 0 ? '+' : ''}${elevM.toFixed(1)}m`;
}

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const trailCanvas = document.getElementById('trail-canvas') as HTMLCanvasElement;
  const titleScreenEl = document.getElementById('title-screen')!;
  const howtoScreenEl = document.getElementById('howto-screen')!;
  const resultScreenEl = document.getElementById('result-screen')!;
  const hudLayerEl = document.getElementById('hud-layer')!;
  const reticleWrapEl = document.getElementById('reticle-wrap')!;
  const reticleInfoEl = document.getElementById('reticle-info')!;
  const reticleDistEl = document.getElementById('reticle-dist')!;
  const reticleElevEl = document.getElementById('reticle-elev')!;
  const reticleMultRowEl = document.getElementById('reticle-mult-row')!;
  const reticleScoreMultEl = document.getElementById('reticle-score-mult')!;
  const reticleZoomEl = document.getElementById('reticle-zoom')!;
  const rangeCompassTrackEl = document.getElementById('range-compass-track')!;
  const scopeVignetteEl = document.getElementById('scope-vignette')!;
  const focusBtnEl = document.getElementById('focus-btn') as HTMLButtonElement;

  const hudModeLabelEl = document.getElementById('hud-mode-label')!;
  const hudArrowsIconsEl = document.getElementById('hud-arrows-icons')!;
  const hudScoreEl = document.getElementById('hud-score')!;
  const windArrowEl = document.getElementById('wind-arrow-svg')!;
  const windSpeedEl = document.getElementById('wind-speed-val')!;

  const shotFeedbackEl = document.getElementById('shot-feedback')!;
  const fbPartEl = document.getElementById('fb-part')!;
  const fbMetaEl = document.getElementById('fb-meta')!;
  const fbScoreEl = document.getElementById('fb-score')!;
  const heartCutinEl = document.getElementById('heart-cutin')!;
  const heartCutinImgEls = Array.from(
    heartCutinEl.querySelectorAll<HTMLImageElement>('.heart-cutin-img')
  );

  const btnMode1 = document.getElementById('btn-mode-1') as HTMLButtonElement;
  const btnMode3 = document.getElementById('btn-mode-3') as HTMLButtonElement;
  const btnHowto = document.getElementById('btn-howto') as HTMLButtonElement;
  const btnHowtoClose = document.getElementById('btn-howto-close') as HTMLButtonElement;
  const btnSfx = document.getElementById('btn-sfx') as HTMLButtonElement;
  const btnHudTitle = document.getElementById('btn-hud-title') as HTMLButtonElement;
  const btnRetry = document.getElementById('btn-retry') as HTMLButtonElement;
  const btnToTitle = document.getElementById('btn-to-title') as HTMLButtonElement;

  const resultModeTitleEl = document.getElementById('result-mode-title')!;
  const resultTotalEl = document.getElementById('result-total')!;
  const resultTbodyEl = document.getElementById('result-tbody')!;

  // Renderer setup
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#081024');
  scene.fog = new THREE.FogExp2('#12203f', 0.0056);

  const camera = new THREE.PerspectiveCamera(FOV_1X, window.innerWidth / Math.max(window.innerHeight, 1), 0.08, 360);
  camera.rotation.order = 'YXZ';
  camera.position.set(0, EYE_HEIGHT, 0);
  scene.add(camera);

  // Lighting rig (constant light count — never toggled/removed during gameplay)
  const hemiLight = new THREE.HemisphereLight('#84a4e8', '#222b3d', 1.4);
  scene.add(hemiLight);

  const moonDirLight = new THREE.DirectionalLight('#dce9ff', 2.25);
  moonDirLight.position.set(18, 36, -54);
  moonDirLight.castShadow = true;
  moonDirLight.shadow.mapSize.set(1024, 1024);
  moonDirLight.shadow.camera.near = 5;
  moonDirLight.shadow.camera.far = 120;
  const d = 28;
  moonDirLight.shadow.camera.left = -d;
  moonDirLight.shadow.camera.right = d;
  moonDirLight.shadow.camera.top = d;
  moonDirLight.shadow.camera.bottom = -d;
  moonDirLight.shadow.bias = -0.0005;
  scene.add(moonDirLight);

  const warmFillLight = new THREE.DirectionalLight('#ffd599', 0.65);
  warmFillLight.position.set(-14, 10, 18);
  warmFillLight.castShadow = false;
  scene.add(warmFillLight);

  // Two subtle warm lantern PointLights near the firing deck (capped at 2 for mobile perf)
  const lanternLightL = new THREE.PointLight('#ffba66', 18, 22, 2);
  lanternLightL.position.set(-4.6, 1.7, -7.2);
  scene.add(lanternLightL);

  const lanternLightR = new THREE.PointLight('#ffba66', 18, 22, 2);
  lanternLightR.position.set(4.6, 1.7, -7.2);
  scene.add(lanternLightR);

  // Load environment first to share groundTex with hills, then load scarecrows
  const gltfLoader = new GLTFLoader();
  const texLoader = new THREE.TextureLoader();

  const env: DojoEnvironment = await createDojoEnvironment(gltfLoader, texLoader);
  const scarecrows: ScarecrowSystem = await createScarecrowSystem(gltfLoader, env.groundTex);

  scene.add(env.group);
  scene.add(scarecrows.group);

  // Attach first-person flexing Japanese bow to camera
  const bow = new JapaneseBowViewmodel();
  camera.add(bow.group);

  // Arrow physics & sticking system
  const arrows = new ArrowSystem();
  scene.add(arrows.group);

  // 2D rainbow trail overlay
  const trailOverlay = new RainbowTrailOverlay(trailCanvas);

  // Heart-only golden meteor + stardust burst VFX
  const meteors = new HeartMeteorEffect();
  scene.add(meteors.group);

  // 3D Yozora archer placed at firing position in the main scene (hidden unless heart arrow-tip look-back)
  const yozoraArcher = new YozoraArcher();
  scene.add(yozoraArcher.group);

  // Sound effects (NO BGM)
  const sfx = new KyudoSfx();
  const syncMuteLabel = () => {
    btnSfx.textContent = sfx.isMuted() ? '音 OFF' : '音 ON';
  };
  syncMuteLabel();

  // Game state
  let screen: GameScreen = 'title';
  let mode: GameMode = 3;
  let totalScore = 0;
  let arrowsRemaining = 3;
  let shots: ShotRecord[] = [];
  let zoom = 1.0;
  const FOCUS_DURATION_SEC = 3.0;
  let focusActive = false;
  let focusRemainingSec = 0;
  let focusUsedThisArrow = false;
  let focusBlend = 0;
  let paused = false;
  let elapsedSec = 0;
  let pendulumTime = 0;
  let feedbackTimer = 0;
  let stuckArrowMeshForLinger: THREE.Group | null = null;

  // Build lightweight DOM blip pool for subtle range/direction compass (zero per-frame DOM allocations)
  interface CompassBlipEntry {
    el: HTMLDivElement;
    lblEl: HTMLSpanElement | null;
    distanceM: number;
    isPendulum: boolean;
  }
  const compassBlips: CompassBlipEntry[] = [];
  rangeCompassTrackEl.innerHTML = '';
  for (const inst of scarecrows.instances) {
    const cfg = inst.config;
    const isPendulum = Boolean(cfg.pendulum);
    const isDistant = cfg.distanceM >= 45;
    const el = document.createElement('div');
    el.className = `compass-blip${isPendulum ? ' pendulum' : ''}${isDistant ? ' distant' : ''}`;
    const dot = document.createElement('span');
    dot.className = 'compass-dot';
    el.appendChild(dot);

    let lblEl: HTMLSpanElement | null = null;
    if (isDistant || isPendulum) {
      lblEl = document.createElement('span');
      lblEl.className = 'compass-dist-lbl';
      lblEl.textContent = `${Math.round(cfg.distanceM)}m`;
      el.appendChild(lblEl);
    }

    rangeCompassTrackEl.appendChild(el);
    compassBlips.push({
      el,
      lblEl,
      distanceM: cfg.distanceM,
      isPendulum,
    });
  }

  // Heart-only top-of-screen slide cut-in timing (left-offscreen -> short hold -> right-offscreen)
  const HEART_CUTIN_SLIDE_IN_SEC = 0.24;
  const HEART_CUTIN_HOLD_SEC = 0.78;
  const HEART_CUTIN_SLIDE_OUT_SEC = 0.30;
  const HEART_CUTIN_TOTAL_SEC =
    HEART_CUTIN_SLIDE_IN_SEC + HEART_CUTIN_HOLD_SEC + HEART_CUTIN_SLIDE_OUT_SEC;
  // Offset cut-in, rainbow trail, and 3D arrow so they never cover Yozora's eyes or fist during the ~0.45s close-up
  const LOOKBACK_HOLD_SEC = 0.45;
  const LOOKBACK_PAN_DURATION_SEC = 0.70;
  const LOOKBACK_ARROW_SHOW_SEC = 0.52;
  const LOOKBACK_TRAIL_START_SEC = 0.50;
  const LOOKBACK_TRAIL_FULL_SEC = 0.80;
  const HEART_CUTIN_DELAY_SEC = 0.62;
  let heartCutinAge = -1;
  let pendingHeartCutinDelay = -1;
  let heartCutinPhase: 'idle' | 'in' | 'hold' | 'out' = 'idle';
  let lastHeartCutinImage: string | null = null;

  let resultDelayTimer = 0;
  let pendingGameOver = false;
  let reloadArrowTimer = 0;
  let lastDrawAudioTension = 0;

  // Arrow-follow camera (arrow-cam) state
  type ArrowCamPhase = 'idle' | 'flying' | 'linger';
  let arrowCamPhase: ArrowCamPhase = 'idle';
  let arrowCamLingerTimer = 0;
  let arrowCamStopped = false;
  let arrowCamStopDist = 2.6;
  let heartLookbackActive = false;
  let heartLookbackAge = 0;
  let arrowCamPanProgress = 0;
  let arrowCamShotTotalDist = 10.0;
  const heartLookbackLaunchHorizFwd = new THREE.Vector3(0, 0, -1);
  const arrowCamPos = new THREE.Vector3();
  const arrowCamLook = new THREE.Vector3();
  const arrowCamWorldUp = new THREE.Vector3(0, 1, 0);
  const arrowCamTmpFwd = new THREE.Vector3();
  const arrowCamTmpHorizFwd = new THREE.Vector3();
  const arrowCamTmpHorizRight = new THREE.Vector3();
  const arrowCamTmpDesired = new THREE.Vector3();
  const arrowCamTmpBackPos = new THREE.Vector3();
  const arrowCamTmpYozoraFocus = new THREE.Vector3();
  const arrowCamTmpDirBack = new THREE.Vector3();
  const arrowCamTmpDirFwd = new THREE.Vector3();
  const arrowCamTmpLookDir = new THREE.Vector3();

  const isArrowCamActive = (): boolean => arrowCamPhase !== 'idle';

  const applyHeartCutinTransform = () => {
    if (heartCutinAge < 0 || heartCutinAge >= HEART_CUTIN_TOTAL_SEC) {
      heartCutinPhase = 'idle';
      heartCutinEl.classList.remove('visible');
      heartCutinEl.style.transform = 'translate3d(-160vw, 0, 0)';
      return;
    }

    const vw = window.innerWidth;
    const cardW = heartCutinEl.offsetWidth || Math.min(vw * 0.78, 390);
    // Distance from centered position (-50% of card) to fully off-screen left/right
    const offscreenDist = vw * 0.5 + cardW * 0.5 + 32;
    let offsetX = 0;

    if (heartCutinAge < HEART_CUTIN_SLIDE_IN_SEC) {
      heartCutinPhase = 'in';
      const u = THREE.MathUtils.clamp(heartCutinAge / HEART_CUTIN_SLIDE_IN_SEC, 0, 1);
      // Crisp ease-out cubic from left off-screen to center
      const eased = 1 - Math.pow(1 - u, 3);
      offsetX = -offscreenDist * (1 - eased);
    } else if (heartCutinAge < HEART_CUTIN_SLIDE_IN_SEC + HEART_CUTIN_HOLD_SEC) {
      heartCutinPhase = 'hold';
      offsetX = 0;
    } else {
      heartCutinPhase = 'out';
      const u = THREE.MathUtils.clamp(
        (heartCutinAge - HEART_CUTIN_SLIDE_IN_SEC - HEART_CUTIN_HOLD_SEC) / HEART_CUTIN_SLIDE_OUT_SEC,
        0,
        1
      );
      // Crisp ease-in cubic from center to right off-screen
      const eased = u * u * u;
      offsetX = offscreenDist * eased;
    }

    heartCutinEl.style.transform = `translate3d(calc(-50% + ${offsetX.toFixed(1)}px), 0, 0)`;
  };

  const clearHeartCutin = () => {
    heartCutinAge = -1;
    pendingHeartCutinDelay = -1;
    heartCutinPhase = 'idle';
    heartCutinEl.classList.remove('visible');
    heartCutinEl.style.transform = 'translate3d(-160vw, 0, 0)';
  };

  const triggerHeartCutin = () => {
    if (heartCutinImgEls.length > 0) {
      const idx = Math.floor(Math.random() * heartCutinImgEls.length);
      for (let i = 0; i < heartCutinImgEls.length; i++) {
        heartCutinImgEls[i].classList.toggle('active', i === idx);
      }
      lastHeartCutinImage = heartCutinImgEls[idx].dataset.cutin ?? null;
    }
    heartCutinAge = 0;
    heartCutinPhase = 'in';
    heartCutinEl.classList.remove('visible');
    void heartCutinEl.offsetWidth;
    heartCutinEl.classList.add('visible');
    applyHeartCutinTransform();
  };

  // Per-shot world-space wind
  let wind: WindState = { directionRad: 0, speedMs: 2.0, vx: 0, vz: -2.0 };

  const setWindState = (speedMs: number, directionRad: number) => {
    const s = Math.max(0, Math.round(speedMs * 10) / 10);
    wind = {
      directionRad,
      speedMs: s,
      vx: Math.sin(directionRad) * s,
      vz: -Math.cos(directionRad) * s,
    };
  };

  const rollNewWind = () => {
    const dir = Math.random() * Math.PI * 2;
    const spd = Math.round((0.6 + Math.random() * 5.9) * 10) / 10; // 0.6 ~ 6.5 m/s
    setWindState(spd, dir);
  };

  // Aim raycaster for exact world-space direction & distance/elevation readout
  const aimRaycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();

  const syncCameraTransform = () => {
    camera.position.set(0, EYE_HEIGHT, 0);
    camera.up.set(0, 1, 0);
    camera.rotation.set(controls.pitch, controls.yaw, 0, 'YXZ');
    camera.updateMatrixWorld(true);
  };

  /**
   * Computes current smooth breathing sway in NDC coordinates so reticle display
   * and arrow launch direction are 100% synchronized.
   * Focus mode reduces sway amplitude by ~80%.
   */
  const getBreathingSwayNdc = (): { x: number; y: number } => {
    const swayScale = 1 - 0.8 * focusBlend;
    const breathPitchRad =
      (Math.sin(elapsedSec * 1.72) * 0.0052 + Math.sin(elapsedSec * 0.88 + 1.1) * 0.0014) * swayScale;
    const breathYawRad =
      (Math.sin(elapsedSec * 1.14 + 0.6) * 0.0038 + Math.sin(elapsedSec * 2.35) * 0.0011) * swayScale;

    const halfTanV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    const halfTanH = halfTanV * Math.max(camera.aspect, 0.25);
    return {
      x: Math.tan(breathYawRad) / Math.max(halfTanH, 1e-4),
      y: Math.tan(breathPitchRad) / Math.max(halfTanV, 1e-4),
    };
  };

  const getEffectiveReticleNdc = (): { x: number; y: number } => {
    const sway = getBreathingSwayNdc();
    return {
      x: THREE.MathUtils.clamp(controls.reticleX + sway.x, -0.88, 0.88),
      y: THREE.MathUtils.clamp(controls.reticleY + sway.y, -0.88, 0.88),
    };
  };

  const getBaseAimWorldDirection = (): THREE.Vector3 => {
    syncCameraTransform();
    ndcVec.set(controls.reticleX, controls.reticleY);
    aimRaycaster.setFromCamera(ndcVec, camera);
    return aimRaycaster.ray.direction.clone().normalize();
  };

  const getSwayedAimWorldDirection = (): THREE.Vector3 => {
    syncCameraTransform();
    const eff = getEffectiveReticleNdc();
    ndcVec.set(eff.x, eff.y);
    aimRaycaster.setFromCamera(ndcVec, camera);
    return aimRaycaster.ray.direction.clone().normalize();
  };

  const syncScopeVignette = () => {
    if (screen !== 'playing' || isArrowCamActive()) {
      scopeVignetteEl.style.opacity = '0';
      return;
    }
    const t = THREE.MathUtils.clamp((zoom - 1.2) / 2.2, 0, 1);
    scopeVignetteEl.style.opacity = String(t);
  };

  const syncArrowCamUi = () => {
    const camActive = isArrowCamActive();
    hudLayerEl.classList.toggle('arrow-cam-active', camActive);
    reticleWrapEl.classList.toggle('visible', screen === 'playing' && !camActive);
    syncScopeVignette();
  };

  const canActivateFocus = (): boolean =>
    screen === 'playing' &&
    !paused &&
    !pendingGameOver &&
    arrowsRemaining > 0 &&
    !arrows.isFlying() &&
    !isArrowCamActive() &&
    !focusActive &&
    !focusUsedThisArrow;

  const syncFocusUi = () => {
    const canUse = canActivateFocus();
    focusBtnEl.classList.toggle('active', focusActive);
    focusBtnEl.classList.toggle('used', !focusActive && focusUsedThisArrow);
    focusBtnEl.disabled = !canUse;
    focusBtnEl.setAttribute('aria-disabled', String(!canUse));

    if (focusActive) {
      const displaySec = Math.min(FOCUS_DURATION_SEC, Math.max(0.1, Math.ceil(focusRemainingSec * 10) / 10));
      const label = `集中 ${displaySec.toFixed(1)}秒`;
      if (focusBtnEl.textContent !== label) {
        focusBtnEl.textContent = label;
      }
    } else if (focusUsedThisArrow) {
      if (focusBtnEl.textContent !== '使用済み') {
        focusBtnEl.textContent = '使用済み';
      }
    } else {
      if (focusBtnEl.textContent !== '集中') {
        focusBtnEl.textContent = '集中';
      }
    }

    reticleWrapEl.classList.toggle('focused', focusActive);
  };

  /**
   * Continuous zoom (1.0x - 4.0x) while preserving the exact aimed 3D world direction!
   */
  const setZoom = (nextZoom: number) => {
    const clamped = THREE.MathUtils.clamp(nextZoom, 1.0, 4.0);
    if (Math.abs(clamped - zoom) < 0.002) return;

    const aimDir = getBaseAimWorldDirection();
    zoom = clamped;
    camera.fov = zoomToFov(zoom);
    camera.updateProjectionMatrix();

    // Preserve exact aimed world direction if reticle was offset from center
    if (Math.abs(controls.reticleX) > 1e-4 || Math.abs(controls.reticleY) > 1e-4) {
      controls.pitch = THREE.MathUtils.clamp(
        Math.asin(THREE.MathUtils.clamp(aimDir.y, -0.99, 0.99)),
        THREE.MathUtils.degToRad(-35),
        THREE.MathUtils.degToRad(62)
      );
      controls.yaw = Math.atan2(-aimDir.x, -aimDir.z);
      controls.reticleX = 0;
      controls.reticleY = 0;
    }

    controls.setZoomFactor(zoom);
    syncCameraTransform();
    syncScopeVignette();
    reticleZoomEl.textContent = `${zoom.toFixed(1)}x`;
  };

  const activateFocus = (): boolean => {
    if (!canActivateFocus()) return false;
    focusActive = true;
    focusRemainingSec = FOCUS_DURATION_SEC;
    focusUsedThisArrow = true;
    syncFocusUi();
    sfx.playFocusToggle(true);
    return true;
  };

  const updateWindHud = () => {
    // Camera horizontal forward & right basis vectors
    const fwdX = -Math.sin(controls.yaw);
    const fwdZ = -Math.cos(controls.yaw);
    const rightX = Math.cos(controls.yaw);
    const rightZ = -Math.sin(controls.yaw);

    // Project world wind blowing direction onto camera's local forward/right plane
    const relRight = wind.vx * rightX + wind.vz * rightZ;
    const relFwd = wind.vx * fwdX + wind.vz * fwdZ;
    const arrowDeg = THREE.MathUtils.radToDeg(Math.atan2(relRight, relFwd));

    windArrowEl.style.transform = `rotate(${arrowDeg.toFixed(1)}deg)`;
    windSpeedEl.textContent = `${wind.speedMs.toFixed(1)}m/s`;
  };

  const updateHudDom = () => {
    hudModeLabelEl.textContent = mode === 1 ? '1本モード' : '3本モード';
    hudScoreEl.textContent = `${totalScore}点`;
    hudArrowsIconsEl.innerHTML = '';
    for (let i = 0; i < mode; i++) {
      const span = document.createElement('span');
      const active = i < arrowsRemaining;
      span.textContent = active ? '➶' : '・';
      span.style.opacity = active ? '1' : '0.32';
      hudArrowsIconsEl.appendChild(span);
    }
    updateWindHud();
  };

  const showShotFeedback = (rec: ShotRecord) => {
    fbPartEl.textContent = rec.part === 'heart' ? '⭐️ ハート命中！ ⭐️' : HIT_PART_LABELS[rec.part];
    fbPartEl.className = `fb-part ${rec.part}`;
    if (rec.part === 'miss' || rec.distanceM === null || rec.scale === null || rec.scoreMultiplier === null) {
      fbMetaEl.textContent = '的を外れました';
      fbScoreEl.textContent = '0点';
    } else {
      const elevStr = rec.elevationM !== null ? ` ／ 高低差 ${formatElevation(rec.elevationM)}` : '';
      const pendulumStr = rec.isPendulum ? ' ／ 振り子×2' : '';
      fbMetaEl.textContent = `距離 ${rec.distanceM.toFixed(1)}m${elevStr}${pendulumStr} ／ 合計倍率 ${rec.scoreMultiplier.toFixed(2)}倍`;
      fbScoreEl.textContent = `+${rec.points}点`;
    }
    shotFeedbackEl.classList.add('visible');
    feedbackTimer = rec.part === 'heart' ? 3.2 : 2.5;
  };

  const updateArrowCamera = () => {
    if (arrowCamPhase === 'flying') {
      const pose = arrows.getActiveFlightPose();
      if (pose) {
        if (pose.velocity.lengthSq() > 1e-6) {
          arrowCamTmpFwd.copy(pose.velocity).normalize();
        } else {
          arrowCamTmpFwd.set(0, 0, -1);
        }

        // Standard forward-facing arrow-follow position (behind and slightly above arrow shaft)
        const backDist = 1.55;
        const upDist = 0.26;
        arrowCamTmpDesired
          .copy(pose.position)
          .addScaledVector(arrowCamTmpFwd, -backDist)
          .addScaledVector(arrowCamWorldUp, upDist);
        arrowCamTmpDesired.y = Math.max(0.42, arrowCamTmpDesired.y);

        if (heartLookbackActive) {
          // Heart-hit predicted shot:
          // 0.00s -> 0.45s: Tight eye-level close-up looking back along arrow axis at Yozora,
          //                 pulling back gently with the arrow while keeping the bottom edge below frame
          // 0.45s -> 1.15s: Smooth horizontal 180-degree pan around world Y BEFORE bottom edge appears
          // 1.15s -> impact: Fully forward-facing toward the target through impact
          const age = pose.playbackAge;
          heartLookbackAge = age;
          const panStartSec = LOOKBACK_HOLD_SEC;
          const panEndSec = Math.min(panStartSec + LOOKBACK_PAN_DURATION_SEC, pose.playbackDuration * 0.58);
          const panT =
            age <= panStartSec
              ? 0
              : age >= panEndSec
                ? 1
                : THREE.MathUtils.smoothstep(age, panStartSec, panEndSec);
          arrowCamPanProgress = panT;

          arrowCamTmpHorizFwd.set(arrowCamTmpFwd.x, 0, arrowCamTmpFwd.z);
          if (arrowCamTmpHorizFwd.lengthSq() < 1e-6) {
            arrowCamTmpHorizFwd.set(0, 0, -1);
          } else {
            arrowCamTmpHorizFwd.normalize();
          }
          arrowCamTmpHorizRight.crossVectors(arrowCamTmpHorizFwd, arrowCamWorldUp).normalize();

          if (panT < 1) {
            // Pull back smoothly along launch axis during the 0.45s close-up (D: 1.24m -> 1.46m).
            // With plane height 1.68m and 56° vertical FOV, H_vis(1.46m)=1.55m < 1.68m,
            // so the bottom edge of the illustration stays cleanly cropped below the viewport.
            const holdFrac = THREE.MathUtils.clamp(age / Math.max(panStartSec, 1e-4), 0, 1);
            const holdEased = 1 - Math.pow(1 - holdFrac, 2);
            const pullbackDist = THREE.MathUtils.lerp(1.24, 1.46, holdEased);

            arrowCamTmpBackPos
              .copy(yozoraArcher.group.position)
              .addScaledVector(heartLookbackLaunchHorizFwd, pullbackDist);
            arrowCamTmpBackPos.y = EYE_HEIGHT;

            // Lag position pull-away behind yaw rotation (panT * panT) so the camera turns
            // horizontally off the illustration before pulling back further (bottom edge never appears).
            const posBlend = panT * panT;
            arrowCamPos.lerpVectors(arrowCamTmpBackPos, arrowCamTmpDesired, posBlend);
            arrowCamPos.addScaledVector(arrowCamTmpHorizRight, Math.sin(panT * Math.PI) * 0.22);
            arrowCamPos.y = Math.max(0.45, arrowCamPos.y);

            // Look-back direction toward Yozora's close-up face & foreground bow grip
            yozoraArcher.getLookFocusWorldPos(arrowCamTmpYozoraFocus, camera.aspect);
            arrowCamTmpDirBack.subVectors(arrowCamTmpYozoraFocus, arrowCamPos).normalize();

            // Forward direction along arrow flight toward target
            const distToImpact = arrowCamPos.distanceTo(pose.impactPoint);
            if (distToImpact <= arrowCamStopDist + 1.2) {
              arrowCamTmpDirFwd.subVectors(pose.impactPoint, arrowCamPos).normalize();
            } else {
              arrowCamTmpDirFwd
                .copy(pose.position)
                .addScaledVector(arrowCamTmpFwd, 12.0)
                .sub(arrowCamPos)
                .normalize();
            }

            // Pure horizontal yaw sweep + pitch interpolation (level horizon, zero roll/flip)
            const backYaw = Math.atan2(arrowCamTmpDirBack.x, arrowCamTmpDirBack.z);
            const backPitch = Math.asin(THREE.MathUtils.clamp(arrowCamTmpDirBack.y, -0.75, 0.75));
            const fwdYaw = Math.atan2(arrowCamTmpDirFwd.x, arrowCamTmpDirFwd.z);
            const fwdPitch = Math.asin(THREE.MathUtils.clamp(arrowCamTmpDirFwd.y, -0.75, 0.75));
            const deltaYaw = ((fwdYaw - backYaw) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);

            const curYaw = backYaw + deltaYaw * panT;
            const curPitch = THREE.MathUtils.lerp(backPitch, fwdPitch, panT);
            const cosP = Math.cos(curPitch);
            arrowCamTmpLookDir.set(Math.sin(curYaw) * cosP, Math.sin(curPitch), Math.cos(curYaw) * cosP);
            arrowCamLook.copy(arrowCamPos).addScaledVector(arrowCamTmpLookDir, 10.0);

            // Cleanly fade & hide close-up illustration as the camera sweeps away past it
            if (panT >= 0.42) {
              if (yozoraArcher.isVisible()) {
                yozoraArcher.hide();
              }
            } else if (panT > 0.25) {
              yozoraArcher.setOpacity(1 - (panT - 0.25) / 0.17);
            } else {
              yozoraArcher.setOpacity(1);
            }
          } else {
            // Pan finished well before impact: keep Yozora hidden and track forward into impact
            if (yozoraArcher.isVisible()) {
              yozoraArcher.hide();
            }
            if (!arrowCamStopped) {
              const camDistToImpact = arrowCamTmpDesired.distanceTo(pose.impactPoint);
              const arrowDistToImpact = pose.position.distanceTo(pose.impactPoint);
              if (camDistToImpact <= arrowCamStopDist || arrowDistToImpact <= Math.max(0.9, arrowCamStopDist - 0.9)) {
                arrowCamStopped = true;
              }
              arrowCamPos.copy(arrowCamTmpDesired);
            }
            if (arrowCamStopped) {
              arrowCamLook.copy(pose.impactPoint);
            } else {
              arrowCamLook.copy(pose.position).addScaledVector(arrowCamTmpFwd, 12.0);
            }
          }
        } else {
          // Non-heart shot (torso / head / apple / miss): standard forward-facing arrow-follow from frame 0
          arrowCamPanProgress = 1;
          if (!arrowCamStopped) {
            const camDistToImpact = arrowCamTmpDesired.distanceTo(pose.impactPoint);
            const arrowDistToImpact = pose.position.distanceTo(pose.impactPoint);
            if (camDistToImpact <= arrowCamStopDist || arrowDistToImpact <= Math.max(0.9, arrowCamStopDist - 0.9)) {
              arrowCamStopped = true;
              arrowCamPos.copy(arrowCamTmpDesired);
            } else {
              arrowCamPos.copy(arrowCamTmpDesired);
            }
          }

          if (arrowCamStopped) {
            arrowCamLook.copy(pose.impactPoint);
          } else {
            arrowCamLook.copy(pose.position).addScaledVector(arrowCamTmpFwd, 12.0);
          }
        }
      }
    } else if (arrowCamPhase === 'linger' && stuckArrowMeshForLinger) {
      stuckArrowMeshForLinger.getWorldPosition(arrowCamLook);
    }

    camera.position.copy(arrowCamPos);
    camera.up.set(0, 1, 0);
    camera.lookAt(arrowCamLook);
    camera.updateMatrixWorld(true);
    if (yozoraArcher.isVisible()) {
      yozoraArcher.faceCamera(camera.position);
    }
  };

  const exitArrowCamToArcher = (prepareNextShot: boolean) => {
    arrowCamPhase = 'idle';
    arrowCamLingerTimer = 0;
    arrowCamStopped = false;
    stuckArrowMeshForLinger = null;
    heartLookbackActive = false;
    arrowCamPanProgress = 0;
    yozoraArcher.hide();
    clearHeartCutin();

    camera.fov = zoomToFov(zoom);
    camera.updateProjectionMatrix();
    syncCameraTransform();
    controls.setZoomFactor(zoom);

    if (prepareNextShot && arrowsRemaining > 0) {
      bow.setArrowNocked(true);
      focusActive = false;
      focusRemainingSec = 0;
      focusUsedThisArrow = false;
      rollNewWind();
    }

    syncArrowCamUi();
    syncFocusUi();
    updateHudDom();
    updateReticleDom();
  };

  const showResultScreen = () => {
    screen = 'gameover';
    pendingGameOver = false;
    arrowCamPhase = 'idle';
    arrowCamLingerTimer = 0;
    arrowCamStopped = false;
    stuckArrowMeshForLinger = null;
    heartLookbackActive = false;
    arrowCamPanProgress = 0;
    yozoraArcher.hide();
    focusActive = false;
    focusRemainingSec = 0;
    clearHeartCutin();
    syncArrowCamUi();
    syncFocusUi();
    hudLayerEl.classList.remove('visible');
    reticleWrapEl.classList.remove('visible');
    scopeVignetteEl.style.opacity = '0';
    shotFeedbackEl.classList.remove('visible');

    resultModeTitleEl.textContent = `${mode}本モード 結果`;
    const computedTotal = shots.reduce((sum, rec) => sum + rec.points, 0);
    totalScore = computedTotal;
    resultTotalEl.textContent = `${computedTotal}点`;
    resultTbodyEl.innerHTML = '';

    for (const rec of shots) {
      const tr = document.createElement('tr');
      const distStr = rec.distanceM !== null ? `${rec.distanceM.toFixed(1)}m` : '—';
      const partHtml =
        rec.part !== 'miss' && rec.isPendulum
          ? `${HIT_PART_LABELS[rec.part]}<span class="pendulum-tag">振り子×2</span>`
          : HIT_PART_LABELS[rec.part];
      const multHtml =
        rec.scoreMultiplier !== null
          ? rec.isPendulum && rec.baseMultiplier !== null
            ? `${rec.scoreMultiplier.toFixed(2)}倍<span class="mult-sub">(${rec.baseMultiplier.toFixed(2)}×2)</span>`
            : `${rec.scoreMultiplier.toFixed(2)}倍`
          : '—';
      tr.innerHTML = `
        <td>第${rec.shotIndex}射</td>
        <td>${partHtml}</td>
        <td>${distStr}</td>
        <td>${multHtml}</td>
        <td style="color: var(--gold-bright); font-weight: 700;">${rec.points}点</td>
      `;
      resultTbodyEl.appendChild(tr);
    }

    resultScreenEl.classList.add('visible');
  };

  const onArrowResolved = (ev: ArrowResolveEvent) => {
    const shotIndex = shots.length + 1;
    const rec: ShotRecord = ev.hit
      ? {
          shotIndex,
          part: ev.hit.part,
          distanceM: ev.hit.distanceM,
          scale: ev.hit.scale,
          baseMultiplier: ev.hit.baseMultiplier,
          pendulumMultiplier: ev.hit.pendulumMultiplier,
          scoreMultiplier: ev.hit.scoreMultiplier,
          isPendulum: ev.hit.isPendulum,
          elevationM: ev.hit.elevationM,
          basePoints: ev.hit.basePoints,
          points: ev.hit.points,
          tension: ev.tension,
        }
      : {
          shotIndex,
          part: 'miss',
          distanceM: null,
          scale: null,
          baseMultiplier: null,
          pendulumMultiplier: 1,
          scoreMultiplier: null,
          isPendulum: false,
          elevationM: null,
          basePoints: 0,
          points: 0,
          tension: ev.tension,
        };

    shots.push(rec);
    totalScore += rec.points;
    showShotFeedback(rec);
    sfx.playHit(rec.part);

    // Stay in arrow-cam linger at the pre-impact vantage point to showcase impact & golden meteor
    yozoraArcher.hide();
    arrowCamPhase = 'linger';
    arrowCamStopped = true;
    stuckArrowMeshForLinger = ev.hit?.isPendulum ? ev.stuckArrowMesh : null;
    arrowCamLook.copy(ev.impactPoint);
    updateArrowCamera();

    // Heart-only golden meteor & stardust celebration (at 1.0x arrow-cam FOV)!
    if (rec.part === 'heart') {
      meteors.trigger(ev.impactPoint, camera.position, 1.0);
    }

    if (arrowsRemaining <= 0) {
      pendingGameOver = true;
      focusActive = false;
      focusRemainingSec = 0;
      // Show full impact / golden meteor & stardust before transitioning to results
      resultDelayTimer = rec.part === 'heart' ? 2.5 : 1.45;
      arrowCamLingerTimer = resultDelayTimer + 0.5;
    } else {
      // Linger long enough to enjoy impact sparks / golden meteor before returning to archer view
      arrowCamLingerTimer = rec.part === 'heart' ? 2.35 : rec.part === 'miss' ? 1.05 : 1.35;
      reloadArrowTimer = 0;
    }

    syncArrowCamUi();
    syncFocusUi();
    updateHudDom();
  };

  const fireShot = (tension: number): boolean => {
    if (
      screen !== 'playing' ||
      arrowsRemaining <= 0 ||
      arrows.isFlying() ||
      isArrowCamActive() ||
      pendingGameOver
    ) {
      return false;
    }
    const clampedT = THREE.MathUtils.clamp(tension, 0.05, 1.0);
    // Synchronize arrow launch direction with the current breathing-swayed (focused) reticle!
    const dir = getSwayedAimWorldDirection();
    const origin = new THREE.Vector3(0, EYE_HEIGHT, 0);

    // Immediately end focus effect upon arrow release (preserving the focused aim captured above)
    if (focusActive) {
      focusActive = false;
      focusRemainingSec = 0;
    }

    arrowsRemaining--;
    updateHudDom();
    bow.triggerRelease(clampedT);
    sfx.playRelease(clampedT);

    // Reset per-shot heart cinematics before evaluating the new shot's physics prediction
    heartLookbackActive = false;
    arrowCamPanProgress = 0;
    stuckArrowMeshForLinger = null;
    yozoraArcher.hide();
    clearHeartCutin();

    // Pre-simulate the full shot with frozen initial velocity, sway, wind, gravity, target elevations,
    // and moving pendulum kinematics evaluated at exact physics time (pendulumTime + t).
    const precomputed = arrows.fire(origin, dir, clampedT, wind, scarecrows, pendulumTime);
    const isHeartPredicted = precomputed.hit?.part === 'heart';

    // Engage arrow-follow camera immediately on release (1.0x FOV, hide bow & control UI)
    arrowCamPhase = 'flying';
    arrowCamStopped = false;
    const totalDist = origin.distanceTo(precomputed.impactPoint);
    arrowCamShotTotalDist = totalDist;
    arrowCamStopDist =
      totalDist < 5.2
        ? Math.max(1.4, totalDist * 0.45)
        : THREE.MathUtils.clamp(totalDist * 0.28, 2.4, 3.0);

    if (isHeartPredicted) {
      heartLookbackActive = true;
      heartLookbackAge = 0;
      arrowCamPanProgress = 0;
      arrowCamTmpHorizFwd.set(dir.x, 0, dir.z);
      if (arrowCamTmpHorizFwd.lengthSq() < 1e-6) {
        arrowCamTmpHorizFwd.set(0, 0, -1);
      } else {
        arrowCamTmpHorizFwd.normalize();
      }
      heartLookbackLaunchHorizFwd.copy(arrowCamTmpHorizFwd);
      yozoraArcher.showForHeartRelease(clampedT, arrowCamTmpHorizFwd, elapsedSec);
      pendingHeartCutinDelay = HEART_CUTIN_DELAY_SEC;
    } else {
      heartLookbackActive = false;
      heartLookbackAge = 0;
      arrowCamPanProgress = 1;
      yozoraArcher.hide();
    }

    // Disable scope zoom during flight without altering saved `zoom`
    camera.fov = FOV_1X;
    camera.updateProjectionMatrix();
    bow.group.visible = false;
    controls.cancelDraw();
    updateArrowCamera();

    syncArrowCamUi();
    syncFocusUi();
    return true;
  };

  const controls = new KyudoControls(canvas, {
    canPlay: () => screen === 'playing' && !paused && !pendingGameOver && !isArrowCamActive(),
    canDraw: () =>
      screen === 'playing' &&
      !paused &&
      arrowsRemaining > 0 &&
      !arrows.isFlying() &&
      !isArrowCamActive() &&
      !pendingGameOver,
    onUnlockAudio: () => sfx.unlock(),
    onActivateFocus: () => {
      activateFocus();
    },
    onZoomChange: (z) => setZoom(z),
    onDrawChange: (t) => {
      if (t > 0.06 && Math.abs(t - lastDrawAudioTension) > 0.14) {
        sfx.playDrawCreak(t);
        lastDrawAudioTension = t;
      } else if (t === 0) {
        lastDrawAudioTension = 0;
      }
    },
    onFire: (t) => {
      fireShot(t);
    },
    onCancelDraw: () => {
      lastDrawAudioTension = 0;
    },
  });

  // Handle resize cleanly (also re-aligns vertical bar knobs)
  const handleResize = () => {
    const w = window.innerWidth;
    const h = Math.max(window.innerHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    trailOverlay.resize(w, h);
    controls.updateZoomBarVisual(zoom);
    controls.updateDrawBarVisual(controls.drawTension);
    if (heartCutinAge >= 0) {
      applyHeartCutinTransform();
    }
  };
  handleResize();
  window.addEventListener('resize', handleResize);

  // Handle WebGL context loss
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  const startMode = (selectedMode: GameMode) => {
    sfx.unlock();
    sfx.playUiClick();
    mode = selectedMode;
    screen = 'playing';
    totalScore = 0;
    arrowsRemaining = mode;
    shots = [];
    pendingGameOver = false;
    resultDelayTimer = 0;
    feedbackTimer = 0;
    reloadArrowTimer = 0;
    arrowCamPhase = 'idle';
    arrowCamLingerTimer = 0;
    arrowCamStopped = false;
    stuckArrowMeshForLinger = null;
    heartLookbackActive = false;
    arrowCamPanProgress = 0;

    // Reset zoom to 1.0x, focus ready (unused, 0s timer), fresh wind, and aim at Scarecrow #1 (10m straight ahead)
    zoom = 1.0;
    focusActive = false;
    focusRemainingSec = 0;
    focusUsedThisArrow = false;
    focusBlend = 0;
    camera.fov = zoomToFov(zoom);
    camera.updateProjectionMatrix();
    controls.setZoomFactor(1.0);
    controls.resetAim();
    syncCameraTransform();
    rollNewWind();

    arrows.clearAll();
    trailOverlay.clear();
    meteors.clearAll();
    clearHeartCutin();
    bow.setArrowNocked(true);
    yozoraArcher.hide();

    titleScreenEl.classList.remove('visible');
    howtoScreenEl.classList.remove('visible');
    resultScreenEl.classList.remove('visible');
    shotFeedbackEl.classList.remove('visible');
    syncArrowCamUi();
    syncFocusUi();
    reticleZoomEl.textContent = '1.0x';

    hudLayerEl.classList.add('visible');
    reticleWrapEl.classList.add('visible');
    // Re-sync vertical bar knobs after HUD becomes visible so clientHeight is live
    controls.updateZoomBarVisual(zoom);
    controls.updateDrawBarVisual(0);
    updateHudDom();
    updateReticleDom();
    updateRangeCompass();
  };

  const returnToTitle = () => {
    sfx.unlock();
    sfx.playUiClick();
    screen = 'title';
    pendingGameOver = false;
    arrowCamPhase = 'idle';
    arrowCamLingerTimer = 0;
    arrowCamStopped = false;
    stuckArrowMeshForLinger = null;
    heartLookbackActive = false;
    arrowCamPanProgress = 0;
    zoom = 1.0;
    focusActive = false;
    focusRemainingSec = 0;
    focusUsedThisArrow = false;
    focusBlend = 0;
    camera.fov = zoomToFov(zoom);
    camera.updateProjectionMatrix();
    controls.setZoomFactor(1.0);
    controls.resetAim();
    arrows.clearAll();
    trailOverlay.clear();
    meteors.clearAll();
    clearHeartCutin();
    bow.setArrowNocked(true);
    yozoraArcher.hide();
    syncArrowCamUi();
    syncFocusUi();

    hudLayerEl.classList.remove('visible');
    reticleWrapEl.classList.remove('visible');
    scopeVignetteEl.style.opacity = '0';
    shotFeedbackEl.classList.remove('visible');
    resultScreenEl.classList.remove('visible');
    howtoScreenEl.classList.remove('visible');
    titleScreenEl.classList.add('visible');
  };

  // DOM Button wiring
  btnMode1.addEventListener('click', () => startMode(1));
  btnMode3.addEventListener('click', () => startMode(3));
  btnHowto.addEventListener('click', () => {
    sfx.unlock();
    sfx.playUiClick();
    howtoScreenEl.classList.add('visible');
  });
  btnHowtoClose.addEventListener('click', () => {
    sfx.playUiClick();
    howtoScreenEl.classList.remove('visible');
  });
  btnSfx.addEventListener('click', () => {
    sfx.unlock();
    sfx.toggleMute();
    syncMuteLabel();
    if (!sfx.isMuted()) sfx.playUiClick();
  });
  btnHudTitle.addEventListener('click', () => returnToTitle());
  btnRetry.addEventListener('click', () => startMode(mode));
  btnToTitle.addEventListener('click', () => returnToTitle());

  // Subtle top-center compass strip guiding players toward distant & pendulum targets
  const updateRangeCompass = () => {
    if (screen !== 'playing' || isArrowCamActive()) return;
    // Camera azimuth matching angleDeg convention: 0 = -Z, +PI/2 = +X
    const camAzimuth = -controls.yaw;
    const maxSpanRad = THREE.MathUtils.degToRad(62);
    const labelSpanRad = THREE.MathUtils.degToRad(44);

    for (let i = 0; i < scarecrows.instances.length; i++) {
      const inst = scarecrows.instances[i];
      const blip = compassBlips[i];
      if (!blip) continue;

      const targetAz = Math.atan2(inst.aimCenter.x, -inst.aimCenter.z);
      let diff = targetAz - camAzimuth;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;

      if (Math.abs(diff) <= maxSpanRad) {
        const pct = (0.5 + diff / (maxSpanRad * 2)) * 100;
        blip.el.style.left = `${pct.toFixed(1)}%`;
        blip.el.classList.add('visible');
        if (blip.lblEl) {
          blip.lblEl.style.display = Math.abs(diff) <= labelSpanRad ? 'block' : 'none';
        }
      } else {
        blip.el.classList.remove('visible');
      }
    }
  };

  // Crosshair DOM positioning & live distance / elevation / total score multiplier / zoom readout
  const updateReticleDom = () => {
    if (screen !== 'playing') return;
    const vw = window.innerWidth;
    const vh = Math.max(window.innerHeight, 1);
    const minTopPx = Math.min(112, vh * 0.30);
    const maxNdcY = 1 - (minTopPx / vh) * 2;
    if (controls.reticleY > maxNdcY) {
      controls.reticleY = maxNdcY;
    }

    const eff = getEffectiveReticleNdc();
    const screenX = (eff.x * 0.5 + 0.5) * vw;
    const screenY = (-eff.y * 0.5 + 0.5) * vh;
    reticleWrapEl.style.left = `${screenX.toFixed(1)}px`;
    reticleWrapEl.style.top = `${screenY.toFixed(1)}px`;

    // Keep readout clear of top HUD and viewport edges
    if (eff.x < -0.15) {
      reticleInfoEl.style.right = 'auto';
      reticleInfoEl.style.left = '34px';
    } else {
      reticleInfoEl.style.left = 'auto';
      reticleInfoEl.style.right = '34px';
    }
    reticleInfoEl.style.top = screenY < 145 ? '26px' : '-22px';

    ndcVec.set(eff.x, eff.y);
    aimRaycaster.setFromCamera(ndcVec, camera);
    const targetInfo = scarecrows.getAimedTargetInfo(aimRaycaster);
    if (targetInfo) {
      reticleDistEl.textContent = `${targetInfo.distanceM.toFixed(1)}m`;
      reticleElevEl.textContent = formatElevation(targetInfo.elevationM);
      if (targetInfo.scoreMultiplier !== null) {
        reticleMultRowEl.classList.remove('hidden');
        reticleScoreMultEl.textContent = targetInfo.isPendulum
          ? `${targetInfo.scoreMultiplier.toFixed(2)}倍 (振り子×2)`
          : `${targetInfo.scoreMultiplier.toFixed(2)}倍`;
        reticleScoreMultEl.classList.toggle('pendulum', targetInfo.isPendulum);
      } else {
        reticleMultRowEl.classList.add('hidden');
        reticleScoreMultEl.classList.remove('pendulum');
      }
    } else {
      reticleMultRowEl.classList.add('hidden');
      reticleScoreMultEl.classList.remove('pendulum');
      const groundHits = aimRaycaster.intersectObject(env.groundMesh, false);
      if (groundHits.length > 0 && groundHits[0].distance <= 140) {
        reticleDistEl.textContent = `${groundHits[0].distance.toFixed(1)}m`;
        reticleElevEl.textContent = formatElevation(groundHits[0].point.y);
      } else {
        reticleDistEl.textContent = '--m';
        reticleElevEl.textContent = '--m';
      }
    }
    reticleZoomEl.textContent = `${zoom.toFixed(1)}x`;
  };

  // Fixed-step simulation helper (used by both rAF and window.game.sim)
  const stepSimulation = (dt: number) => {
    elapsedSec += dt;
    env.update(elapsedSec);

    if (screen === 'title') {
      pendulumTime += dt;
      scarecrows.setPendulumTime(pendulumTime);
      camera.position.set(0, EYE_HEIGHT, 0);
      camera.rotation.set(0.06, Math.sin(elapsedSec * 0.14) * 0.45, 0, 'YXZ');
      bow.update(dt, 0, 1.0, elapsedSec);
      return;
    }

    if (screen === 'playing') {
      const camActive = isArrowCamActive();
      if (!arrows.isFlying()) {
        pendulumTime += dt;
        scarecrows.setPendulumTime(pendulumTime);
      }

      if (!camActive) {
        controls.update(dt);
        syncCameraTransform();

        // Delta-time driven 3-second single-use focus countdown (no stale setTimeout timers)
        if (focusActive) {
          focusRemainingSec -= dt;
          if (focusRemainingSec <= 0) {
            focusActive = false;
            focusRemainingSec = 0;
            sfx.playFocusToggle(false);
          }
          syncFocusUi();
        }

        // Smooth focus blend for breathing sway reduction
        const focusTarget = focusActive ? 1 : 0;
        focusBlend += (focusTarget - focusBlend) * Math.min(1, dt * 8.5);

        if (reloadArrowTimer > 0) {
          reloadArrowTimer -= dt;
          if (reloadArrowTimer <= 0 && arrowsRemaining > 0) {
            bow.setArrowNocked(true);
          }
        }

        bow.update(dt, controls.drawTension, zoom, elapsedSec);
      } else {
        bow.group.visible = false;
      }

      if (yozoraArcher.isVisible()) {
        yozoraArcher.update(dt, elapsedSec);
      }

      const suppressArrowMesh = heartLookbackActive && heartLookbackAge < LOOKBACK_ARROW_SHOW_SEC;
      const syncedSimTime = arrows.update(
        dt,
        camera.position,
        scarecrows,
        onArrowResolved,
        isArrowCamActive(),
        suppressArrowMesh
      );
      if (syncedSimTime !== null) {
        pendulumTime = syncedSimTime;
      }
      if (isArrowCamActive()) {
        updateArrowCamera();
      }
      meteors.update(dt, camera.position);
      updateWindHud();

      if (pendingHeartCutinDelay > 0) {
        pendingHeartCutinDelay -= dt;
        if (pendingHeartCutinDelay <= 0) {
          pendingHeartCutinDelay = -1;
          if (heartLookbackActive && isArrowCamActive()) {
            triggerHeartCutin();
          }
        }
      }

      if (heartCutinAge >= 0) {
        heartCutinAge += dt;
        if (heartCutinAge >= HEART_CUTIN_TOTAL_SEC) {
          clearHeartCutin();
        } else {
          applyHeartCutinTransform();
        }
      }

      if (feedbackTimer > 0) {
        feedbackTimer -= dt;
        if (feedbackTimer <= 0) {
          shotFeedbackEl.classList.remove('visible');
        }
      }

      if (arrowCamPhase === 'linger' && !pendingGameOver) {
        arrowCamLingerTimer -= dt;
        if (arrowCamLingerTimer <= 0) {
          exitArrowCamToArcher(true);
        }
      }

      if (pendingGameOver) {
        resultDelayTimer -= dt;
        if (resultDelayTimer <= 0) {
          showResultScreen();
        }
      }

      if (!isArrowCamActive() && screen === 'playing') {
        updateReticleDom();
        updateRangeCompass();
      }
    } else if (screen === 'gameover') {
      pendulumTime += dt;
      scarecrows.setPendulumTime(pendulumTime);
      bow.update(dt, 0, 1.0, elapsedSec);
      arrows.update(dt, camera.position, scarecrows, onArrowResolved, false);
      meteors.update(dt, camera.position);
    }
  };

  const buildStateSnapshot = (): GameStateSnapshot => ({
    screen,
    mode,
    score: totalScore,
    lives: arrowsRemaining,
    arrowsRemaining,
    shotsTaken: shots.length,
    zoom,
    focus: focusActive,
    focusRemainingSec: Math.max(0, Math.round(focusRemainingSec * 100) / 100),
    focusUsed: focusUsedThisArrow,
    wind: { ...wind },
    drawTension: controls.drawTension,
    isArrowFlying: arrows.isFlying(),
    arrowCamActive: isArrowCamActive(),
    arrowCamPhase,
    heartLookbackActive,
    arrowCamPanProgress: Math.round(arrowCamPanProgress * 1000) / 1000,
    meteorActive: meteors.isActive(),
    heartCutinActive: heartCutinAge >= 0 && heartCutinAge < HEART_CUTIN_TOTAL_SEC,
    heartCutinPhase,
    heartCutinImage: lastHeartCutinImage,
    yozoraVisible: yozoraArcher.isVisible(),
    yozoraPhase: yozoraArcher.getPhase(),
    pendulumTime: Math.round(pendulumTime * 1000) / 1000,
    targetCount: scarecrows.instances.length,
    player: {
      yaw: controls.yaw,
      pitch: controls.pitch,
      reticleX: controls.reticleX,
      reticleY: controls.reticleY,
    },
    shots: shots.map((s) => ({ ...s })),
  });

  const tmpHeartPos = new THREE.Vector3();

  // Register deterministic window.game handle
  window.game = {
    get state() {
      return buildStateSnapshot();
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const fixedDt = 1 / 60;
      for (let i = 0; i < steps; i++) {
        stepSimulation(fixedDt);
      }
    },
    pause() {
      paused = true;
      syncFocusUi();
    },
    resume() {
      paused = false;
      syncFocusUi();
    },
    startMode(m: GameMode) {
      startMode(m);
    },
    fireAtTension(t: number) {
      return fireShot(t);
    },
    setAim(yaw: number, pitch: number, reticleX = 0, reticleY = 0) {
      controls.yaw = yaw;
      controls.pitch = THREE.MathUtils.clamp(
        pitch,
        THREE.MathUtils.degToRad(-35),
        THREE.MathUtils.degToRad(62)
      );
      controls.reticleX = THREE.MathUtils.clamp(reticleX, -0.78, 0.78);
      controls.reticleY = THREE.MathUtils.clamp(reticleY, -0.78, 0.78);
      if (!isArrowCamActive()) {
        syncCameraTransform();
        updateWindHud();
        updateReticleDom();
        updateRangeCompass();
      }
    },
    setZoom(z: number) {
      if (!isArrowCamActive()) {
        setZoom(z);
      }
    },
    setDrawTension(t: number) {
      const clamped = THREE.MathUtils.clamp(t, 0, 1);
      controls.drawTension = clamped;
      controls.updateDrawBarVisual(clamped);
    },
    activateFocus() {
      return activateFocus();
    },
    toggleFocus() {
      activateFocus();
    },
    setWind(speedMs: number, directionRad: number) {
      setWindState(speedMs, directionRad);
      updateWindHud();
    },
    getTargets() {
      return scarecrows.instances.map((inst) => {
        const baseM = Math.pow(inst.config.distanceM / 10, 1.5) / inst.config.scale;
        const mult = baseM * (inst.config.pendulum ? 2 : 1);
        let heartWorldPos: { x: number; y: number; z: number } | null = null;
        if (inst.heartMesh) {
          inst.heartMesh.getWorldPosition(tmpHeartPos);
          heartWorldPos = { x: tmpHeartPos.x, y: tmpHeartPos.y, z: tmpHeartPos.z };
        }
        return {
          id: inst.config.id,
          angleDeg: inst.config.angleDeg,
          distanceM: inst.config.distanceM,
          scale: inst.config.scale,
          elevationY: inst.config.elevationY,
          isPendulum: Boolean(inst.config.pendulum),
          scoreMultiplier: mult,
          heartWorldPos,
          aimCenter: { x: inst.aimCenter.x, y: inst.aimCenter.y, z: inst.aimCenter.z },
        };
      });
    },
  };

  // Preload & decode all UI images (3 heart cut-ins + title KV + result art) + Zanshin billboard texture, then warm up shaders
  const extraUiImages = [
    document.getElementById('title-kv-img') as HTMLImageElement | null,
    document.getElementById('result-yozora-img') as HTMLImageElement | null,
  ].filter((el): el is HTMLImageElement => el !== null);

  const preloadUiImages = Promise.all(
    [...heartCutinImgEls, ...extraUiImages].map((img) => {
      if (img.complete && img.naturalWidth > 0) {
        return img.decode().catch(() => {});
      }
      return new Promise<void>((resolve) => {
        const done = () => {
          img.decode().catch(() => {}).finally(() => resolve());
        };
        img.addEventListener('load', done, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      });
    })
  );

  await Promise.all([preloadUiImages, yozoraArcher.loadTexture(texLoader)]);

  await warmupShaders({
    renderer,
    scene,
    camera,
    deferredObjects: arrows.getWarmupObjects(),
    textures: [...env.textures, ...scarecrows.textures, ...meteors.textures, ...yozoraArcher.textures],
  });

  // Unlock title screen buttons once shaders, Zanshin billboard, and UI illustrations are warm
  titleScreenEl.setAttribute('data-gate', 'ready');
  btnMode1.disabled = false;
  btnMode3.disabled = false;

  // Main render loop using THREE.Timer
  const timer = new THREE.Timer();
  const animate = (now: number) => {
    requestAnimationFrame(animate);
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.05);
    if (!paused) {
      stepSimulation(dt);
    }
    renderer.render(scene, camera);
    const hideTrailLeadIn = heartLookbackActive && arrowCamPanProgress < 0.85;
    const trailOpacityScale = heartLookbackActive
      ? THREE.MathUtils.smoothstep(heartLookbackAge, LOOKBACK_TRAIL_START_SEC, LOOKBACK_TRAIL_FULL_SEC)
      : 1.0;
    trailOverlay.render(
      arrows.getActiveTrails(),
      camera,
      isArrowCamActive(),
      hideTrailLeadIn,
      trailOpacityScale
    );
  };
  requestAnimationFrame(animate);
}

bootstrap().catch((err) => {
  console.error('Bootstrap failed:', err);
});
