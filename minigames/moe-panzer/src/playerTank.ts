import * as THREE from 'three';
import type { GameTextures } from './textures';
import type { WeaponTier } from './types';

export const MAX_BARREL_PITCH = THREE.MathUtils.degToRad(60);

export class PlayerTank {
  public readonly root: THREE.Group;
  public readonly hullGroup: THREE.Group;
  public readonly turretPivot: THREE.Group;
  public readonly barrelGroup: THREE.Group;
  public readonly barrelRecoilGroup: THREE.Group;
  public readonly enokiPivot: THREE.Group;
  public readonly enokiBarrels: THREE.Group;

  public readonly position = new THREE.Vector3(0, 0, 0);
  public hullYaw = 0;
  public turretYaw = 0; // world-space yaw of turret
  public barrelPitch = 0; // radians: 0 (horizontal) to 60 deg (upward)
  public speed = 0;
  public hp = 100;
  public maxHp = 100;

  private leftTrackLogs: THREE.Mesh[] = [];
  private rightTrackLogs: THREE.Mesh[] = [];
  private barrelRecoil = 0;
  private hitFlashTimer = 0;
  private muzzleMat: THREE.MeshStandardMaterial;
  private woodMat: THREE.MeshStandardMaterial;
  private ironMat: THREE.MeshStandardMaterial;
  private mushroomGlowMat: THREE.MeshStandardMaterial;

  constructor(scene: THREE.Scene, textures: GameTextures) {
    this.root = new THREE.Group();
    this.hullGroup = new THREE.Group();
    this.turretPivot = new THREE.Group();
    this.barrelGroup = new THREE.Group();
    this.barrelRecoilGroup = new THREE.Group();
    this.enokiPivot = new THREE.Group();
    this.enokiBarrels = new THREE.Group();

    this.root.add(this.hullGroup);

    // Materials
    this.woodMat = new THREE.MeshStandardMaterial({
      map: textures.woodPlank,
      roughness: 0.78,
      metalness: 0.05,
    });
    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0x1d4528,
      roughness: 0.55,
      metalness: 0.42,
    });
    const barkMat = new THREE.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.88,
      metalness: 0.02,
    });
    const stumpTopMat = new THREE.MeshStandardMaterial({
      map: textures.stumpTop,
      roughness: 0.82,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x56a842,
      roughness: 0.9,
    });
    this.muzzleMat = new THREE.MeshStandardMaterial({
      color: 0xd94336,
      roughness: 0.45,
      emissive: 0x000000,
      emissiveIntensity: 0,
    });
    this.mushroomGlowMat = new THREE.MeshStandardMaterial({
      color: 0xffe4b5,
      roughness: 0.5,
      emissive: 0x332200,
      emissiveIntensity: 0.15,
    });

    // Contact shadow decal
    const shadowGeo = new THREE.PlaneGeometry(5.6, 6.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.44 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float d = length((vUv - 0.5) * 2.0);
          float a = (1.0 - smoothstep(0.2, 1.0, d)) * uOpacity;
          gl_FragColor = vec4(0.03, 0.07, 0.04, a);
        }
      `,
    });
    const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.03;
    this.hullGroup.add(shadowMesh);

    // ================= WOODEN PLANK HULL + DARK GREEN IRON FRAME =================
    const mainHull = new THREE.Mesh(new THREE.BoxGeometry(2.5, 1.15, 3.65), this.woodMat);
    mainHull.position.set(0, 1.08, 0);
    mainHull.castShadow = true;
    mainHull.receiveShadow = true;
    this.hullGroup.add(mainHull);

    // Sloped front glacis plank
    const glacis = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.72, 0.9), this.woodMat);
    glacis.position.set(0, 1.0, -1.9);
    glacis.rotation.x = 0.45;
    glacis.castShadow = true;
    this.hullGroup.add(glacis);

    // Dark green iron frame rails & corner guards
    const frameRails: Array<[number, number, number, number, number, number]> = [
      [0, 1.68, -1.78, 2.66, 0.14, 0.18],
      [0, 1.68, 1.78, 2.66, 0.14, 0.18],
      [-1.28, 1.68, 0, 0.16, 0.14, 3.74],
      [1.28, 1.68, 0, 0.16, 0.14, 3.74],
      [0, 0.56, -1.85, 2.74, 0.2, 0.24],
      [0, 0.56, 1.85, 2.74, 0.2, 0.24],
    ];
    for (const [x, y, z, w, h, d] of frameRails) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.ironMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.hullGroup.add(m);
    }

    // Iron fenders over log tracks
    for (const side of [-1, 1]) {
      const fender = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.14, 4.1), this.ironMat);
      fender.position.set(side * 1.56, 1.16, 0);
      fender.castShadow = true;
      this.hullGroup.add(fender);

      // Side wood skirt panel
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 3.75), this.woodMat);
      skirt.position.set(side * 1.92, 0.92, 0);
      skirt.castShadow = true;
      this.hullGroup.add(skirt);
    }

    // Cute warm headlights
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3b0,
      emissive: 0xffd166,
      emissiveIntensity: 0.9,
    });
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.22), lampMat);
      lamp.position.set(side * 0.9, 1.38, -2.02);
      this.hullGroup.add(lamp);
    }

    // Rear mushroom bomb launcher chute (mounted low under rear decal so Moe's face is unobstructed)
    const chute = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.44, 8), this.ironMat);
    chute.rotation.x = Math.PI / 2 - 0.25;
    chute.position.set(0, 0.5, 1.98);
    this.hullGroup.add(chute);

    // ================= LOG CATERPILLAR TRACKS =================
    const logGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.68, 8);
    logGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const z = -1.72 + i * 0.688;
      const leftLog = new THREE.Mesh(logGeo, barkMat);
      leftLog.position.set(-1.54, 0.36, z);
      leftLog.castShadow = true;
      this.hullGroup.add(leftLog);
      this.leftTrackLogs.push(leftLog);

      const rightLog = new THREE.Mesh(logGeo, barkMat);
      rightLog.position.set(1.54, 0.36, z);
      rightLog.castShadow = true;
      this.hullGroup.add(rightLog);
      this.rightTrackLogs.push(rightLog);
    }

    // ================= MOE ITASHA DECALS (LEFT, RIGHT, REAR — PURE ALPHA CUTOUT, NO WHITE PLATE) =================
    const decalMat = new THREE.MeshStandardMaterial({
      map: textures.moeDecal,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.42,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });

    // Left side decal (1:1 aspect matching clean cutout, facing -X, pasted directly onto wood hull)
    const sideDecalGeo = new THREE.PlaneGeometry(0.96, 0.96);
    const leftDecal = new THREE.Mesh(sideDecalGeo, decalMat);
    leftDecal.position.set(-1.27, 1.2, 0.05);
    leftDecal.rotation.y = -Math.PI / 2;
    this.hullGroup.add(leftDecal);

    // Right side decal (facing +X)
    const rightDecal = new THREE.Mesh(sideDecalGeo, decalMat);
    rightDecal.position.set(1.27, 1.2, 0.05);
    rightDecal.rotation.y = Math.PI / 2;
    this.hullGroup.add(rightDecal);

    // Rear hull decal (facing +Z, flush inside rear wooden plank armor between iron rails)
    const rearDecalGeo = new THREE.PlaneGeometry(1.0, 1.0);
    const rearDecal = new THREE.Mesh(rearDecalGeo, decalMat);
    rearDecal.position.set(0, 1.14, 1.85);
    this.hullGroup.add(rearDecal);

    // ================= TREE-STUMP TURRET =================
    this.turretPivot.position.set(0, 1.72, -0.05);
    this.root.add(this.turretPivot);

    // Bark stump cylinder + voxelized bark ribs
    const stumpCore = new THREE.Mesh(
      new THREE.CylinderGeometry(1.08, 1.24, 1.02, 10),
      [barkMat, stumpTopMat, barkMat],
    );
    stumpCore.position.y = 0.51;
    stumpCore.castShadow = true;
    stumpCore.receiveShadow = true;
    this.turretPivot.add(stumpCore);

    // Mossy voxel tufts & cute flowers/mushrooms on turret
    const mossOffsets: Array<[number, number, number, number, number, number]> = [
      [-0.78, 1.02, 0.35, 0.42, 0.16, 0.42],
      [0.65, 1.02, -0.42, 0.38, 0.14, 0.36],
      [0.2, 1.03, 0.72, 0.46, 0.14, 0.32],
    ];
    for (const [x, y, z, w, h, d] of mossOffsets) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mossMat);
      m.position.set(x, y, z);
      this.turretPivot.add(m);
    }

    // Decorative cute red spotted mushrooms on turret & hull corners
    this.addCuteMushroom(this.turretPivot, -0.76, 1.08, 0.36, 0.28, 0xe83b3b);
    this.addCuteMushroom(this.turretPivot, -0.45, 1.04, 0.65, 0.2, 0xff7b3b);
    this.addCuteMushroom(this.hullGroup, -1.56, 1.24, -1.48, 0.22, 0xe83b3b);
    this.addCuteMushroom(this.hullGroup, 1.56, 1.24, 1.38, 0.22, 0xff6b81);

    // Decorative cute voxel flowers on turret & fenders
    this.addCuteFlower(this.turretPivot, 0.62, 1.08, -0.4, 0xffe44d);
    this.addCuteFlower(this.turretPivot, 0.24, 1.08, 0.72, 0xff9ec2);
    this.addCuteFlower(this.hullGroup, 1.56, 1.24, -1.45, 0xffffff);
    this.addCuteFlower(this.hullGroup, -1.56, 1.24, 1.45, 0xffe44d);

    // ================= MAIN CANNON BARREL (0..60° ELEVATION + AXIAL RECOIL) =================
    this.barrelGroup.position.set(0, 0.56, -0.92);
    this.turretPivot.add(this.barrelGroup);

    const mantlet = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.54, 0.54), this.ironMat);
    mantlet.castShadow = true;
    this.barrelGroup.add(mantlet);

    this.barrelGroup.add(this.barrelRecoilGroup);

    const barrelTube = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 2.35, 8), this.woodMat);
    barrelTube.rotation.x = Math.PI / 2;
    barrelTube.position.z = -1.2;
    barrelTube.castShadow = true;
    this.barrelRecoilGroup.add(barrelTube);

    // Iron bands along barrel
    for (const bz of [-0.65, -1.35, -2.0]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8), this.ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.z = bz;
      this.barrelRecoilGroup.add(band);
    }

    // Mushroom-cap muzzle tip
    const muzzleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.32, 8), this.muzzleMat);
    muzzleCap.rotation.x = Math.PI / 2;
    muzzleCap.position.z = -2.38;
    this.barrelRecoilGroup.add(muzzleCap);

    // ================= ANTI-AIR ENOKI GATLING =================
    this.enokiPivot.position.set(0.84, 1.15, 0.12);
    this.turretPivot.add(this.enokiPivot);

    const enokiBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.44), this.ironMat);
    this.enokiPivot.add(enokiBase);

    this.enokiBarrels.position.set(0, 0.08, -0.42);
    this.enokiPivot.add(this.enokiBarrels);

    const enokiStemMat = new THREE.MeshStandardMaterial({ color: 0xfefcf0, roughness: 0.45 });
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      const r = 0.11;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.85, 6), enokiStemMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(Math.cos(ang) * r, Math.sin(ang) * r, -0.2);
      this.enokiBarrels.add(stem);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 6), this.mushroomGlowMat);
      cap.position.set(Math.cos(ang) * r, Math.sin(ang) * r, -0.62);
      this.enokiBarrels.add(cap);
    }

    scene.add(this.root);
  }

  private addCuteMushroom(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    scale: number,
    capColor: number,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const stem = new THREE.Mesh(
      new THREE.BoxGeometry(scale * 0.55, scale * 0.8, scale * 0.55),
      this.mushroomGlowMat,
    );
    stem.position.y = scale * 0.4;
    g.add(stem);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(scale * 1.35, scale * 0.65, scale * 1.35),
      new THREE.MeshStandardMaterial({ color: capColor, roughness: 0.55 }),
    );
    cap.position.y = scale * 0.95;
    g.add(cap);

    // White polka dot on top
    const dot = new THREE.Mesh(
      new THREE.BoxGeometry(scale * 0.35, scale * 0.14, scale * 0.35),
      this.mushroomGlowMat,
    );
    dot.position.set(scale * 0.25, scale * 1.28, scale * 0.15);
    g.add(dot);

    parent.add(g);
  }

  private addCuteFlower(
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    petalColor: number,
  ): void {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const petalMat = new THREE.MeshStandardMaterial({ color: petalColor, roughness: 0.6 });
    const centerMat = new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.5 });

    const center = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.14), centerMat);
    center.position.y = 0.08;
    g.add(center);

    const offsets = [
      [0.14, 0],
      [-0.14, 0],
      [0, 0.14],
      [0, -0.14],
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.12), petalMat);
      p.position.set(ox, 0.08, oz);
      g.add(p);
    }
    parent.add(g);
  }

  public setWeaponTierVisual(tier: WeaponTier): void {
    if (tier === 'shimeji') {
      this.muzzleMat.color.setHex(0xc97b42);
      this.muzzleMat.emissive.setHex(0x000000);
      this.muzzleMat.emissiveIntensity = 0;
      this.barrelGroup.scale.set(1, 1, 1);
    } else if (tier === 'eringi') {
      this.muzzleMat.color.setHex(0xf2e4c4);
      this.muzzleMat.emissive.setHex(0x665522);
      this.muzzleMat.emissiveIntensity = 0.35;
      this.barrelGroup.scale.set(1.06, 1.06, 1.12);
    } else if (tier === 'matsutake') {
      this.muzzleMat.color.setHex(0x8c4a1c);
      this.muzzleMat.emissive.setHex(0xff8c00);
      this.muzzleMat.emissiveIntensity = 0.65;
      this.barrelGroup.scale.set(1.18, 1.18, 1.18);
    } else {
      // giant_matsutake
      this.muzzleMat.color.setHex(0xffc300);
      this.muzzleMat.emissive.setHex(0xff7700);
      this.muzzleMat.emissiveIntensity = 1.4;
      this.barrelGroup.scale.set(1.42, 1.42, 1.32);
    }
  }

  public triggerRecoil(strength = 0.42): void {
    this.barrelRecoil = Math.min(0.65, Math.max(this.barrelRecoil, strength));
  }

  public triggerHitFlash(): void {
    this.hitFlashTimer = 0.2;
  }

  public getMuzzleWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    out.set(0, 0, -2.55);
    this.barrelRecoilGroup.localToWorld(out);
    return out;
  }

  public getEnokiWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    out.set(0, 0, -0.65);
    this.enokiBarrels.localToWorld(out);
    return out;
  }

  public getRearBombWorldPosition(out: THREE.Vector3): THREE.Vector3 {
    this.root.updateMatrixWorld(true);
    out.set(0, 0.85, 2.35);
    this.hullGroup.localToWorld(out);
    return out;
  }

  public getTurretForward(out: THREE.Vector3): THREE.Vector3 {
    out.set(-Math.sin(this.turretYaw), 0, -Math.cos(this.turretYaw));
    return out;
  }

  /**
   * Returns exact 3D unit vector along the elevated barrel direction.
   */
  public getBarrelForward(out: THREE.Vector3): THREE.Vector3 {
    const cosP = Math.cos(this.barrelPitch);
    out.set(
      -Math.sin(this.turretYaw) * cosP,
      Math.sin(this.barrelPitch),
      -Math.cos(this.turretYaw) * cosP,
    );
    return out.normalize();
  }

  public aimEnokiAt(target: THREE.Vector3 | null, dt: number): void {
    if (target) {
      const worldPos = new THREE.Vector3();
      this.enokiPivot.getWorldPosition(worldPos);
      const dx = target.x - worldPos.x;
      const dy = target.y - worldPos.y;
      const dz = target.z - worldPos.z;
      const horiz = Math.hypot(dx, dz) || 1;
      const desiredWorldYaw = Math.atan2(-dx, -dz);
      const localYaw = desiredWorldYaw - this.turretYaw;
      this.enokiPivot.rotation.y = localYaw;
      this.enokiPivot.rotation.x = THREE.MathUtils.clamp(Math.atan2(dy, horiz), -0.1, 1.25);
      this.enokiBarrels.rotation.z += dt * 26;
    } else {
      this.enokiPivot.rotation.y *= Math.max(0, 1 - 6 * dt);
      this.enokiPivot.rotation.x += (0.28 - this.enokiPivot.rotation.x) * Math.min(1, 6 * dt);
    }
  }

  public syncVisuals(dt: number, leftTrackDelta: number, rightTrackDelta: number): void {
    this.barrelPitch = THREE.MathUtils.clamp(this.barrelPitch, 0, MAX_BARREL_PITCH);
    this.root.position.copy(this.position);
    this.hullGroup.rotation.y = this.hullYaw;
    this.turretPivot.rotation.y = this.turretYaw;
    this.barrelGroup.rotation.x = this.barrelPitch;

    // Spin log tracks
    for (const log of this.leftTrackLogs) {
      log.rotation.x -= leftTrackDelta * 3.1;
    }
    for (const log of this.rightTrackLogs) {
      log.rotation.x -= rightTrackDelta * 3.1;
    }

    // Smooth axial barrel recoil recovery along elevated barrel axis
    if (this.barrelRecoil > 0) {
      this.barrelRecoil = Math.max(0, this.barrelRecoil - dt * 2.4);
    }
    this.barrelRecoilGroup.position.z = this.barrelRecoil;

    // Damage flash via emissive (no material flags toggled!)
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.woodMat.emissive.setHex(0xff2222);
      this.woodMat.emissiveIntensity = this.hitFlashTimer * 3.0;
    } else if (this.woodMat.emissiveIntensity > 0) {
      this.woodMat.emissiveIntensity = 0;
    }
  }

  public reset(): void {
    this.position.set(0, 0, 0);
    this.hullYaw = 0;
    this.turretYaw = 0;
    this.barrelPitch = 0;
    this.speed = 0;
    this.hp = this.maxHp;
    this.barrelRecoil = 0;
    this.hitFlashTimer = 0;
    this.woodMat.emissiveIntensity = 0;
    this.setWeaponTierVisual('shimeji');
    this.syncVisuals(0, 0, 0);
  }
}
