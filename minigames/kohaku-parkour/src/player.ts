import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { PlayerState } from './types';

interface KohakuRig {
  hips?: THREE.Object3D;
  torso?: THREE.Object3D;
  head?: THREE.Object3D;
  ptBase?: THREE.Object3D;
  ptMid?: THREE.Object3D;
  ptTip?: THREE.Object3D;
  shoulderL?: THREE.Object3D;
  elbowL?: THREE.Object3D;
  shoulderR?: THREE.Object3D;
  elbowR?: THREE.Object3D;
  hipL?: THREE.Object3D;
  kneeL?: THREE.Object3D;
  footL?: THREE.Object3D;
  hipR?: THREE.Object3D;
  kneeR?: THREE.Object3D;
  footR?: THREE.Object3D;
}

function makeToonGradient(): THREE.DataTexture {
  const data = new Uint8Array([
    155, 155, 155, 255,
    225, 225, 225, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Articulated Kohaku 3D Character Controller.
 *
 * Coordinate convention in kohaku.glb (local model space):
 *  - Character faces +Z (modelContainer.rotation.y = Math.PI maps +Z to world -Z forward).
 *  - Downward limbs (Hip, Knee, Shoulder, Elbow) extend along -Y.
 *  - By right-hand rule around +X:
 *      * rotation.x < 0 swings a downward limb FORWARD (+Z)
 *      * rotation.x > 0 swings a downward limb BACKWARD (-Z)
 *    Therefore:
 *      * Raising thigh / knee forward: hipX < 0
 *      * Extending leg backward:       hipX > 0
 *      * Natural knee bend (backward): kneeX >= 0 (NEVER negative!)
 *      * Swinging arm forward:         shoulderX < 0
 *      * Natural elbow bend (forward): elbowX <= 0 (NEVER positive!)
 *  - Upward torso extends along +Y:
 *      * rotation.x > 0 leans torso FORWARD (+Z)
 *      * rotation.x < 0 leans torso BACKWARD (-Z)
 *  - Flip container pivots around hips center (y = 0.86) for crisp 360° forward vertical flip!
 */
export class KohakuCharacter {
  public readonly root = new THREE.Group();
  public readonly modelContainer = new THREE.Group();
  public readonly flipPivot = new THREE.Group();
  public readonly modelInner = new THREE.Group();
  public readonly dropShadow: THREE.Mesh;
  public readonly landingRing: THREE.Mesh;

  private burstRing: THREE.Mesh;
  private burstRingMat: THREE.MeshBasicMaterial;
  private burstTimer = 0;

  private rig: KohakuRig = {};
  private baseHipsY = 0.86;
  private animPhase = 0;
  private idleTime = 0;

  // Multi-segment spring physics for the vibrant orange high ponytail
  private ptPitch = 0;
  private ptPitchVel = 0;
  private ptSway = 0;
  private ptSwayVel = 0;
  private ptMidPitch = 0;
  private ptMidSway = 0;
  private prevYaw = 0;

  private landingRingMat: THREE.MeshBasicMaterial;
  private shadowMat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    this.root.name = 'KohakuPlayerRoot';
    // Model faces +Z in glTF, world forward is -Z -> rotate container by PI
    this.modelContainer.rotation.y = Math.PI;
    // Flip pivot centered at Kohaku's center of mass (hips height ~0.92m)
    this.flipPivot.position.set(0, 0.92, 0);
    this.modelInner.position.set(0, -0.92, 0);
    this.flipPivot.add(this.modelInner);
    this.modelContainer.add(this.flipPivot);
    this.root.add(this.modelContainer);
    scene.add(this.root);

    // Grounded soft contact drop shadow directly beneath Kohaku
    const shadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.52 } },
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
          gl_FragColor = vec4(0.05, 0.08, 0.16, alpha);
        }
      `,
    });
    this.dropShadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.dropShadow.renderOrder = 2;
    scene.add(this.dropShadow);

    // Crisp glowing landing prediction ring (visible when airborne)
    const ringGeo = new THREE.RingGeometry(0.36, 0.54, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.landingRingMat = new THREE.MeshBasicMaterial({
      color: 0x00f0c8,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.landingRing = new THREE.Mesh(ringGeo, this.landingRingMat);
    this.landingRing.renderOrder = 3;
    scene.add(this.landingRing);

    // Expanding air-ring burst for double jump / aerial trick!
    const burstGeo = new THREE.RingGeometry(0.28, 0.52, 28);
    burstGeo.rotateX(-Math.PI / 2);
    this.burstRingMat = new THREE.MeshBasicMaterial({
      color: 0xffe04d,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.burstRing = new THREE.Mesh(burstGeo, this.burstRingMat);
    this.burstRing.visible = false;
    this.burstRing.renderOrder = 4;
    scene.add(this.burstRing);
  }

  public triggerBurst(x: number, y: number, z: number, colorHex: number): void {
    this.burstRing.position.set(x, y + 0.15, z);
    this.burstRing.scale.set(0.6, 1, 0.6);
    this.burstRingMat.color.setHex(colorHex);
    this.burstRingMat.opacity = 0.92;
    this.burstRing.visible = true;
    this.burstTimer = 0.34;
  }

  async load(): Promise<void> {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('assets/models/kohaku.glb');
    const model = gltf.scene;
    const gradientMap = makeToonGradient();

    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = false;
        const oldMat = obj.material as THREE.MeshStandardMaterial;
        if (oldMat && oldMat.isMeshStandardMaterial) {
          const baseColor = oldMat.color ? oldMat.color.clone() : new THREE.Color(0xffffff);
          if (oldMat.name === 'Mat_Hair') baseColor.setHex(0xff6208);
          else if (oldMat.name === 'Mat_HairBand') baseColor.setHex(0xffb41f);
          else if (oldMat.name === 'Mat_JacketOrange') baseColor.setHex(0xff6a0a);
          else if (oldMat.name === 'Mat_JacketBlack') baseColor.setHex(0x1b202c);
          else if (oldMat.name === 'Mat_Shorts') baseColor.setHex(0x181c26);
          else if (oldMat.name === 'Mat_Skin') baseColor.setHex(0xf2b591);
          const toon = new THREE.MeshToonMaterial({
            color: baseColor,
            map: oldMat.map ?? null,
            gradientMap,
          });
          if (toon.map) {
            toon.map.colorSpace = THREE.SRGBColorSpace;
          }
          obj.material = toon;
        }
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    this.modelInner.add(model);

    const find = (name: string) => model.getObjectByName(name);
    this.rig = {
      hips: find('Hips'),
      torso: find('Torso'),
      head: find('Head'),
      ptBase: find('PonytailBase'),
      ptMid: find('PonytailMid'),
      ptTip: find('PonytailTip'),
      shoulderL: find('ShoulderL'),
      elbowL: find('ElbowL'),
      shoulderR: find('ShoulderR'),
      elbowR: find('ElbowR'),
      hipL: find('HipL'),
      kneeL: find('KneeL'),
      footL: find('FootL'),
      hipR: find('HipR'),
      kneeR: find('KneeR'),
      footR: find('FootR'),
    };
    if (this.rig.hips) {
      this.baseHipsY = this.rig.hips.position.y;
    }
  }

  update(p: PlayerState, dt: number): void {
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = p.facingYaw;

    const hSpeed = Math.hypot(p.vx, p.vz);
    const speedRatio = Math.max(0, Math.min(1.3, hSpeed / 13.0));

    // Wall-run lean away from the wall
    let targetRoll = 0;
    if (p.wallRunning) {
      targetRoll = p.wallSide * 0.42;
    }
    this.modelContainer.rotation.z +=
      (targetRoll - this.modelContainer.rotation.z) * Math.min(1, 14 * dt);

    // 360° graceful vertical forward somersault during aerial trick!
    if (p.airTrickActive) {
      const progress = Math.min(1, p.airTrickTimer / Math.max(0.01, p.airTrickDuration));
      // Smooth ease-in-out acceleration through the 360° frontflip
      const eased =
        progress < 0.5
          ? 2 * progress * progress
          : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      this.flipPivot.rotation.x = eased * Math.PI * 2;
    } else {
      // Snap cleanly back to 0 when not flipping
      this.flipPivot.rotation.x += (0 - this.flipPivot.rotation.x) * Math.min(1, 22 * dt);
      if (Math.abs(this.flipPivot.rotation.x) < 0.01) {
        this.flipPivot.rotation.x = 0;
      }
    }

    // Update burst ring VFX
    if (this.burstTimer > 0) {
      this.burstTimer = Math.max(0, this.burstTimer - dt);
      const t = 1 - this.burstTimer / 0.34;
      const sc = 0.6 + t * 2.1;
      this.burstRing.scale.set(sc, 1, sc);
      this.burstRingMat.opacity = Math.max(0, (1 - t) * 0.88);
      if (this.burstTimer <= 0) {
        this.burstRing.visible = false;
      }
    }

    const lerp = Math.min(1, 18 * dt);
    const setRot = (obj: THREE.Object3D | undefined, x: number, y = 0, z = 0) => {
      if (!obj) return;
      obj.rotation.x += (x - obj.rotation.x) * lerp;
      obj.rotation.y += (y - obj.rotation.y) * lerp;
      obj.rotation.z += (z - obj.rotation.z) * lerp;
    };

    let hipsY = this.baseHipsY;
    let hipsPitch = 0;
    let hipsYaw = 0;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let headPitch = 0;

    // Default upright relaxed standing pose (all joints anatomically neutral, zero twist)
    let hipLX = 0, kneeLX = 0.04, footLX = 0;
    let hipRX = 0, kneeRX = 0.04, footRX = 0;
    let shLX = 0, shLZ = 0.10, elLX = -0.14;
    let shRX = 0, shRZ = -0.10, elRX = -0.14;

    if (p.action === 'run') {
      // Speed-synchronized running gait!
      // Stride cadence scales naturally with ground speed up to 16 m/s sprint
      const strideFreq = 3.2 + Math.min(hSpeed, 17.0) * 0.94;
      this.animPhase += dt * strideFreq;

      const amp = Math.min(1.15, 0.28 + speedRatio * 0.82);
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);

      // Vertical bounce peaks twice per full stride cycle (during flight phases)
      hipsY = this.baseHipsY + Math.abs(c) * 0.065 * amp - 0.03 * amp;
      // Athletic forward lean proportional to speed
      torsoPitch = 0.19 * speedRatio;
      // Natural counter-rotation of hips and shoulders
      hipsYaw = s * 0.10 * amp;
      torsoYaw = -s * 0.16 * amp;
      // Head counter-pitches so eyes stay level looking forward
      headPitch = -torsoPitch * 0.72;

      // ---- LEGS (Hip pivot: < 0 lifts knee FORWARD, > 0 extends leg BACKWARD) ----
      // ---- KNEES (Knee pivot: ALWAYS >= 0, bends calf BACKWARD) ----
      // Left leg: forward drive when s > 0 -> hipLX < 0
      hipLX = -s * 0.88 * amp;
      // Knee bends slightly on forward swing/contact, and folds crisply behind during recovery swing!
      const leftRecovery = Math.max(0, -c); // peaks as leg swings from back to front
      const leftFrontLift = Math.max(0, s);
      kneeLX = 0.18 + leftRecovery * 1.05 * amp + leftFrontLift * 0.42 * amp;
      footLX = -hipLX * 0.25 - kneeLX * 0.18;

      // Right leg: exact 180° opposite phase (-s, -c)
      hipRX = s * 0.88 * amp;
      const rightRecovery = Math.max(0, c);
      const rightFrontLift = Math.max(0, -s);
      kneeRX = 0.18 + rightRecovery * 1.05 * amp + rightFrontLift * 0.42 * amp;
      footRX = -hipRX * 0.25 - kneeRX * 0.18;

      // ---- ARMS (Diagonal coordination: opposite to same-side leg!) ----
      // When Left Leg is forward (s > 0, hipLX < 0), Left Arm swings BACK (shLX > 0) & Right Arm swings FORWARD (shRX < 0)
      shLX = s * 0.82 * amp;
      // Elbows ALWAYS bend forward (negative X), deeper when arm swings forward!
      elLX = -0.82 * amp - Math.max(0, -s) * 0.52 * amp;
      shLZ = 0.11;

      shRX = -s * 0.82 * amp;
      elRX = -0.82 * amp - Math.max(0, s) * 0.52 * amp;
      shRZ = -0.11;
    } else if (p.action === 'trick') {
      // Compact graceful front-tuck somersault pose!
      hipsY = this.baseHipsY + 0.04;
      torsoPitch = 0.38;
      headPitch = 0.22;

      hipLX = -1.35;
      kneeLX = 1.75;
      footLX = 0.35;

      hipRX = -1.25;
      kneeRX = 1.70;
      footRX = 0.35;

      // Arms swept gracefully around tucked knees
      shLX = -0.95;
      shLZ = 0.28;
      elLX = -1.15;

      shRX = -0.95;
      shRZ = -0.28;
      elRX = -1.15;
    } else if (p.action === 'doublejump') {
      // Energetic spring-up double-jump pose with high front knee & raised arms!
      hipsY = this.baseHipsY + 0.05;
      torsoPitch = 0.10;
      headPitch = -0.10;

      hipLX = -1.05;
      kneeLX = 1.35;
      footLX = 0.20;

      hipRX = 0.38;
      kneeRX = 0.72;
      footRX = 0.25;

      shLX = -1.45;
      shLZ = 0.26;
      elLX = -0.68;

      shRX = -1.15;
      shRZ = -0.26;
      elRX = -0.82;
    } else if (p.action === 'jump' || p.action === 'wallkick') {
      hipsY = this.baseHipsY + 0.04;
      torsoPitch = 0.14;
      headPitch = -0.08;

      // Athletic parkour jump: front knee raised high, trail leg swept back
      hipLX = -0.92;
      kneeLX = 1.18;
      footLX = 0.18;

      hipRX = 0.48;
      kneeRX = 0.68;
      footRX = 0.22;

      // Diagonal arms: right arm up-forward, left arm back-out for balance
      shRX = -1.12;
      elRX = -0.78;
      shRZ = -0.22;

      shLX = 0.55;
      elLX = -0.85;
      shLZ = 0.26;
    } else if (p.action === 'fall') {
      hipsY = this.baseHipsY;
      torsoPitch = 0.10;
      headPitch = 0.08;

      hipLX = -0.45;
      kneeLX = 0.72;
      footLX = 0.12;

      hipRX = 0.22;
      kneeRX = 0.48;
      footRX = 0.15;

      // Arms lifted out to balance in mid-air
      shLX = -0.52;
      shLZ = 0.58;
      elLX = -0.48;

      shRX = -0.42;
      shRZ = -0.58;
      elRX = -0.48;
    } else if (p.action === 'wallrun') {
      this.animPhase += dt * 16.0;
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      hipsY = this.baseHipsY;
      torsoPitch = 0.24;
      headPitch = -0.14;

      hipLX = -s * 0.80;
      kneeLX = 0.28 + Math.max(0, -c) * 0.92;
      hipRX = s * 0.80;
      kneeRX = 0.28 + Math.max(0, c) * 0.92;

      shLX = s * 0.72;
      shLZ = 0.36;
      elLX = -0.92;
      shRX = -s * 0.72;
      shRZ = -0.36;
      elRX = -0.92;
    } else if (p.action === 'slide') {
      // Sleek low parkour baseball slide!
      hipsY = 0.34;
      hipsPitch = -0.96; // lean back
      torsoPitch = 0.14;
      headPitch = 0.62; // look forward

      // Right leg extended forward (-X), left leg tucked beneath
      hipRX = -1.08;
      kneeRX = 0.16;
      footRX = 0.28;

      hipLX = -0.58;
      kneeLX = 1.48;
      footLX = 0.20;

      // Arms out for balance
      shLX = 0.42;
      shLZ = 0.68;
      elLX = -0.38;

      shRX = -0.52;
      shRZ = -0.48;
      elRX = -0.48;
    } else if (p.action === 'land') {
      // Springy knee compression absorbing landing impact
      hipsY = this.baseHipsY - 0.16;
      torsoPitch = 0.28;
      headPitch = -0.18;

      hipLX = -0.54;
      kneeLX = 0.98;
      footLX = -0.22;

      hipRX = -0.46;
      kneeRX = 0.90;
      footRX = -0.20;

      shLX = 0.36;
      shLZ = 0.34;
      elLX = -0.62;

      shRX = 0.36;
      shRZ = -0.34;
      elRX = -0.62;
    } else if (p.action === 'goal') {
      // Joyful celebration hop & fist pump!
      this.animPhase += dt * 7.5;
      const bounce = Math.abs(Math.sin(this.animPhase));
      hipsY = this.baseHipsY + bounce * 0.15;
      torsoPitch = -0.06;
      headPitch = -0.06;

      hipLX = -bounce * 0.16;
      kneeLX = bounce * 0.36;
      hipRX = bounce * 0.12;
      kneeRX = bounce * 0.32;

      // Right fist raised high in victory! (-X swings arm up-forward/overhead)
      shRX = -2.62 + Math.sin(this.animPhase * 2) * 0.16;
      shRZ = -0.22;
      elRX = -0.38;

      shLX = -0.45;
      shLZ = 0.35;
      elLX = -0.82;
    } else {
      // Natural upright standing idle with subtle athletic breathing
      this.idleTime += dt * 2.8;
      const b = Math.sin(this.idleTime);
      hipsY = this.baseHipsY + b * 0.010;
      torsoPitch = 0.015;
      headPitch = 0;

      // Upright straight legs with tiny natural softness at knees
      hipLX = 0.0;
      kneeLX = 0.04;
      footLX = 0.0;
      hipRX = 0.0;
      kneeRX = 0.04;
      footRX = 0.0;

      // Relaxed arms at sides with natural slight elbow bend
      shLX = b * 0.025;
      shLZ = 0.09;
      elLX = -0.15;
      shRX = -b * 0.025;
      shRZ = -0.09;
      elRX = -0.15;
    }

    if (this.rig.hips) {
      this.rig.hips.position.y += (hipsY - this.rig.hips.position.y) * lerp;
    }
    setRot(this.rig.hips, hipsPitch, hipsYaw, 0);
    setRot(this.rig.torso, torsoPitch, torsoYaw, 0);
    setRot(this.rig.head, headPitch, 0, 0);

    setRot(this.rig.hipL, hipLX, 0, 0);
    setRot(this.rig.kneeL, kneeLX, 0, 0);
    setRot(this.rig.footL, footLX, 0, 0);

    setRot(this.rig.hipR, hipRX, 0, 0);
    setRot(this.rig.kneeR, kneeRX, 0, 0);
    setRot(this.rig.footR, footRX, 0, 0);

    setRot(this.rig.shoulderL, shLX, 0, shLZ);
    setRot(this.rig.elbowL, elLX, 0, 0);
    setRot(this.rig.shoulderR, shRX, 0, shRZ);
    setRot(this.rig.elbowR, elRX, 0, 0);

    // ===== Lively Cascading Spring Physics for Vibrant Orange High Ponytail =====
    let yawDelta = p.facingYaw - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevYaw = p.facingYaw;

    const runBounce =
      p.action === 'run'
        ? Math.sin(this.animPhase * 2 - 0.5) * 0.24 * speedRatio
        : Math.sin(this.idleTime * 1.4) * 0.04;
    const trickWhip = p.airTrickActive ? 0.65 : 0;
    const targetPitch =
      Math.min(0.95, hSpeed * 0.065) +
      Math.max(-0.45, Math.min(0.75, -p.vy * 0.05)) +
      runBounce +
      trickWhip;

    const targetSway = Math.max(
      -0.75,
      Math.min(
        0.75,
        -yawDelta * 9.0 +
          (p.action === 'run' ? Math.sin(this.animPhase - 0.4) * 0.24 * speedRatio : Math.cos(this.idleTime) * 0.04)
      )
    );

    const stiffness = 92;
    const damping = 8.8;
    this.ptPitchVel += ((targetPitch - this.ptPitch) * stiffness - this.ptPitchVel * damping) * dt;
    this.ptPitch += this.ptPitchVel * dt;

    this.ptSwayVel += ((targetSway - this.ptSway) * stiffness - this.ptSwayVel * damping) * dt;
    this.ptSway += this.ptSwayVel * dt;

    // Slight phase lag for mid & tip segments so ponytail waves fluidly
    const lagLerp = Math.min(1, 11 * dt);
    this.ptMidPitch += (this.ptPitch - this.ptMidPitch) * lagLerp;
    this.ptMidSway += (this.ptSway - this.ptMidSway) * lagLerp;

    if (this.rig.ptBase) {
      this.rig.ptBase.rotation.x = this.ptPitch * 0.58;
      this.rig.ptBase.rotation.z = this.ptSway * 0.60;
    }
    if (this.rig.ptMid) {
      this.rig.ptMid.rotation.x = this.ptMidPitch * 0.52;
      this.rig.ptMid.rotation.z = this.ptMidSway * 0.58;
    }
    if (this.rig.ptTip) {
      this.rig.ptTip.rotation.x = this.ptMidPitch * 0.46;
      this.rig.ptTip.rotation.z = this.ptMidSway * 0.52;
    }

    // ===== Drop Shadow & Landing Prediction Ring =====
    if (p.groundBelowY !== null) {
      const heightAbove = Math.max(0, p.y - p.groundBelowY);
      this.dropShadow.visible = true;
      this.dropShadow.position.set(p.x, p.groundBelowY + 0.03, p.z);
      const sScale = Math.max(0.42, 1.0 - heightAbove * 0.055);
      this.dropShadow.scale.set(sScale, 1, sScale);
      this.shadowMat.uniforms.uOpacity.value = Math.max(0.14, 0.54 - heightAbove * 0.035);

      if (!p.grounded && heightAbove > 0.15) {
        this.landingRing.visible = true;
        this.landingRing.position.set(p.x, p.groundBelowY + 0.045, p.z);
        const rScale = 0.85 + Math.min(1.15, heightAbove * 0.12);
        this.landingRing.scale.set(rScale, 1, rScale);
        this.landingRingMat.color.setHex(p.airTrickPendingLanding ? 0xffd700 : 0x00f0c8);
        this.landingRingMat.opacity = Math.min(0.9, 0.35 + heightAbove * 0.08);
      } else {
        this.landingRing.visible = false;
      }
    } else {
      this.dropShadow.visible = false;
      this.landingRing.visible = false;
    }
  }
}
