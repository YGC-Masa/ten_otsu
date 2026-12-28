import * as THREE from 'three';
import type { CourseData, PlayerState } from './types';
import type { FloorOccluder } from './world';

/**
 * Ray/segment vs AABB intersection test.
 * Returns smallest t in [0, 1] where segment P0 -> P1 enters the box, or null if no hit.
 */
export function segmentIntersectsAABB(
  p0x: number,
  p0y: number,
  p0z: number,
  p1x: number,
  p1y: number,
  p1z: number,
  minX: number,
  minY: number,
  minZ: number,
  maxX: number,
  maxY: number,
  maxZ: number
): number | null {
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (p0x < minX || p0x > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - p0x) * invD;
    let t2 = (maxX - p0x) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dy) < 1e-6) {
    if (p0y < minY || p0y > maxY) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (minY - p0y) * invD;
    let t2 = (maxY - p0y) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (Math.abs(dz) < 1e-6) {
    if (p0z < minZ || p0z > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - p0z) * invD;
    let t2 = (maxZ - p0z) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  return tMin >= 0 && tMin <= 1 ? tMin : null;
}

export class ParkourCamera {
  /** Always 0 (-Z forward) during straight-line 5-layer gameplay! */
  public yaw = 0;
  private currentPos = new THREE.Vector3(0, 11.2, 8.6);
  private currentLook = new THREE.Vector3(0, 12.2, -14.0);
  private roll = 0;
  private goalOrbitAngle = 0;
  private safeDistFactor = 1.0;

  constructor(private camera: THREE.PerspectiveCamera) {}

  snapToPlayer(p: PlayerState): void {
    this.yaw = 0;
    this.roll = 0;
    this.goalOrbitAngle = 0;
    this.safeDistFactor = 1.0;
    const isPortrait = this.camera.aspect < 0.85;
    const dist = isPortrait ? 9.6 : 8.4;
    const height = isPortrait ? 3.8 : 3.2;
    this.currentPos.set(p.x * 0.92, p.y + height, p.z + dist);
    this.currentLook.set(
      p.x * 0.88,
      p.y + (p.currentSection <= 2 ? 4.2 : 2.6),
      p.z - 12.0
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }

  /**
   * Pull camera slightly forward only for solid tall walls; floor slabs between camera & player
   * are smoothly faded transparent by updateFloorOcclusion().
   */
  private computeWallCollisionFactor(
    pivotX: number,
    pivotY: number,
    pivotZ: number,
    camX: number,
    camY: number,
    camZ: number,
    course: CourseData
  ): number {
    let bestT = 1.0;
    const pad = 0.45;

    for (const wall of course.wallPanels) {
      const minX = wall.cx - wall.w * 0.5 - pad;
      const maxX = wall.cx + wall.w * 0.5 + pad;
      const minY = wall.cy - wall.h * 0.5 - pad;
      const maxY = wall.cy + wall.h * 0.5 + pad;
      const minZ = wall.cz - wall.d * 0.5 - pad;
      const maxZ = wall.cz + wall.d * 0.5 + pad;

      const hit = segmentIntersectsAABB(
        pivotX,
        pivotY,
        pivotZ,
        camX,
        camY,
        camZ,
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ
      );
      if (hit !== null && hit > 0.04 && hit < bestT) {
        bestT = hit;
      }
    }

    return Math.max(0.42, bestT < 1.0 ? bestT - 0.1 : 1.0);
  }

  /**
   * Smoothly fade any floor deck, ramp, ledge, or wall panel that sits between the camera and Kohaku
   * so the player's sightline is never blocked across the 5 layers or floating ┗/┛/│ walls!
   */
  updateFloorOcclusion(
    p: PlayerState,
    occluders: FloorOccluder[],
    dt: number
  ): void {
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const targetX = p.x;
    const targetY = p.y + 1.15;
    const targetZ = p.z;

    const fadeLerp = Math.min(1, 14.0 * dt);
    const pad = 0.58;

    for (const occ of occluders) {
      if (occ.slideRef) {
        occ.minX = occ.slideRef.currentX - occ.slideRef.w * 0.5;
        occ.maxX = occ.slideRef.currentX + occ.slideRef.w * 0.5;
        occ.minZ = occ.slideRef.currentZ - occ.slideRef.d * 0.5;
        occ.maxZ = occ.slideRef.currentZ + occ.slideRef.d * 0.5;
      }

      // Never fade the floor Kohaku is standing directly on when camera is above it (walls always fade when blocking!)
      const standingOnThisFloor =
        !occ.isWall &&
        p.grounded &&
        Math.abs(p.y - occ.maxY) < 0.45 &&
        camY >= occ.maxY - 0.15;

      let occluded = false;
      if (!standingOnThisFloor) {
        const hit = segmentIntersectsAABB(
          camX,
          camY,
          camZ,
          targetX,
          targetY,
          targetZ,
          occ.minX - pad,
          occ.minY - 0.3,
          occ.minZ - pad,
          occ.maxX + pad,
          occ.maxY + 0.25,
          occ.maxZ + pad
        );
        if (hit !== null && hit >= 0.0 && hit < 0.97) {
          occluded = true;
        }
      }

      const targetOpacity = occluded ? (occ.isWall ? 0.18 : 0.2) : 1.0;
      if (Math.abs(occ.currentOpacity - targetOpacity) > 0.005) {
        occ.currentOpacity += (targetOpacity - occ.currentOpacity) * fadeLerp;
        if (Math.abs(occ.currentOpacity - targetOpacity) < 0.01) {
          occ.currentOpacity = targetOpacity;
        }
        const writeDepth = occ.currentOpacity > 0.85;
        for (const mat of occ.materials) {
          mat.opacity = occ.currentOpacity;
          mat.depthWrite = writeDepth;
        }
      }
    }
  }

  update(p: PlayerState, course: CourseData, dt: number): void {
    if (p.goalTier !== null) {
      this.goalOrbitAngle += dt * 0.48;
      const angle = Math.PI + Math.sin(this.goalOrbitAngle) * 0.42;
      const dist = 4.4;
      const desiredPos = new THREE.Vector3(
        p.x + Math.sin(angle) * dist,
        p.y + 2.0,
        p.z + Math.cos(angle) * dist
      );
      const desiredLook = new THREE.Vector3(p.x, p.y + 1.25, p.z);
      const k = Math.min(1, 5.5 * dt);
      this.currentPos.lerp(desiredPos, k);
      this.currentLook.lerp(desiredLook, k);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.camera.fov += (56 - this.camera.fov) * Math.min(1, 5 * dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    // Straight-line course: camera ALWAYS faces forward (-Z, yaw = 0)!
    this.yaw = 0;

    const isPortrait = this.camera.aspect < 0.85;
    const hr = course.heartRing;
    const distToHeart = p.z - hr.z; // positive while approaching heart ring
    const isSkyHigh = p.y > 36.5;
    const approachingHeart = distToHeart > -6 && distToHeart < 135 && p.y >= 31.0;

    // Pull back slightly during high sky-route leaps so upcoming sky pads & Heart Ring stay clearly framed!
    const skyBackBoost = isSkyHigh ? Math.min(3.2, (p.y - 36.5) * 0.14) : 0;
    const baseDist = (isPortrait ? 10.2 : 8.8) + (p.sliding ? 0.35 : 0) + skyBackBoost;
    const baseHeight = (isPortrait ? 4.0 : 3.35) - (p.sliding ? 0.3 : 0) + (isSkyHigh ? 0.65 : 0);

    // Blocking walls smoothly turn semi-transparent in updateFloorOcclusion(), keeping camera rock-steady!
    this.safeDistFactor = 1.0;
    const desiredPos = new THREE.Vector3(
      p.x * 0.92,
      p.y + baseHeight,
      p.z + baseDist
    );

    // Slight upward look bias on lower floors so all 5 layers & floating walls ahead remain clearly visible!
    const lookUpBias =
      p.currentSection === 1
        ? 4.0
        : p.currentSection === 2
          ? 3.3
          : p.currentSection === 3
            ? 2.7
            : p.currentSection === 4
              ? 2.2
              : 2.3;
    const climbBoost = Math.max(-1.2, Math.min(2.2, p.vy * 0.08));
    let lookX = p.x * 0.88;
    let lookY = p.y + (p.sliding ? 1.5 : lookUpBias) + climbBoost;
    let lookZ = p.z - 14.0;

    // Frame the Giant Glowing Heart Ring ahead when running on 5F or flying along the final sky staircase!
    if (approachingHeart) {
      const heartBlend =
        distToHeart > 0 && distToHeart < 65 && p.y > 41.0
          ? 0.58 // Strong framing during the final sky-pad launch & dive into the Heart Ring
          : distToHeart > 0 && distToHeart < 120
            ? 0.28 // Clear preview of the glowing Heart Ring from 5F & earlier sky pads
            : 0.0;
      if (heartBlend > 0) {
        lookX = THREE.MathUtils.lerp(lookX, hr.x, heartBlend * 0.5);
        lookY = THREE.MathUtils.lerp(lookY, hr.y - 1.5, heartBlend);
        lookZ = THREE.MathUtils.lerp(lookZ, Math.min(p.z - 14.0, hr.z), heartBlend * 0.45);
      }
    }

    const desiredLook = new THREE.Vector3(lookX, lookY, lookZ);

    const posLerp = Math.min(1, 14.0 * dt);
    const lookLerp = Math.min(1, 15.0 * dt);
    this.currentPos.lerp(desiredPos, posLerp);
    this.currentLook.lerp(desiredLook, lookLerp);

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);

    const targetRoll = p.wallRunning ? -p.wallSide * 0.08 : 0;
    this.roll += (targetRoll - this.roll) * Math.min(1, 8 * dt);
    if (Math.abs(this.roll) > 0.001) {
      this.camera.rotateZ(this.roll);
    }

    const hSpeed = Math.hypot(p.vx, p.vz);
    const baseFov = isPortrait ? 73 : 67;
    const skyFov = isSkyHigh ? Math.min(6.0, (p.y - 36.5) * 0.24) : 0;
    const targetFov =
      baseFov +
      skyFov +
      (p.boostTimer > 0 ? 7.5 : p.wallRunning ? 4.5 : p.sliding ? 4.0 : hSpeed > 14 ? 3.5 : 0);
    if (Math.abs(targetFov - this.camera.fov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
