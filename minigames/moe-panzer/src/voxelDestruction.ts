import * as THREE from 'three';
import type { GameTextures } from './textures';

interface DebrisVoxel {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  angVel: THREE.Vector3;
  size: number;
  age: number;
  maxAge: number;
}

interface RollingLog {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  rollAngle: number;
  radius: number;
  length: number;
  age: number;
  maxAge: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  maxScale: number;
}

const MAX_DEBRIS = 960;
const MAX_LOGS = 64;
const MAX_RINGS = 16;

export class VoxelDestructionSystem {
  public readonly debrisMesh: THREE.InstancedMesh;
  public readonly logMesh: THREE.InstancedMesh;
  public readonly ringGroup: THREE.Group;

  private debris: DebrisVoxel[] = [];
  private debrisCursor = 0;
  private logs: RollingLog[] = [];
  private logCursor = 0;
  private rings: ShockwaveRing[] = [];

  private dummy = new THREE.Object3D();
  private zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  private tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene, textures: GameTextures) {
    // 1. Pooled bouncing voxel debris (1 draw call!)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const boxMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.debrisMesh = new THREE.InstancedMesh(boxGeo, boxMat, MAX_DEBRIS);
    this.debrisMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.castShadow = false;
    this.debrisMesh.receiveShadow = false;

    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        angVel: new THREE.Vector3(),
        size: 0.5,
        age: 0,
        maxAge: 2,
      });
      this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
      this.debrisMesh.setColorAt(i, this.tmpColor.setHex(0xffffff));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    scene.add(this.debrisMesh);

    // 2. Pooled rolling bark logs (1 draw call!)
    const logGeo = new THREE.CylinderGeometry(0.45, 0.48, 2.6, 8);
    logGeo.rotateZ(Math.PI / 2); // Align log along X so rotating around X rolls it
    const logMat = new THREE.MeshLambertMaterial({ map: textures.bark });
    this.logMesh = new THREE.InstancedMesh(logGeo, logMat, MAX_LOGS);
    this.logMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.logMesh.frustumCulled = false;
    this.logMesh.castShadow = true;
    this.logMesh.receiveShadow = true;

    for (let i = 0; i < MAX_LOGS; i++) {
      this.logs.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        yaw: 0,
        rollAngle: 0,
        radius: 0.45,
        length: 2.6,
        age: 0,
        maxAge: 7,
      });
      this.logMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.logMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.logMesh);

    // 3. Pooled explosion shockwave rings
    this.ringGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.65, 1.0, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffd15c,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.ringGroup.add(mesh);
      this.rings.push({ mesh, mat, active: false, age: 0, maxAge: 0.4, maxScale: 6 });
    }
    scene.add(this.ringGroup);
  }

  public spawnVoxel(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    size: number,
    burstOrigin?: THREE.Vector3,
    speedScale = 1,
  ): void {
    const idx = this.debrisCursor;
    this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
    const d = this.debris[idx];
    d.active = true;
    d.pos.set(x, Math.max(size * 0.5, y), z);
    d.size = size;
    d.age = 0;
    d.maxAge = 1.45 + Math.random() * 1.15;

    let dx = (Math.random() - 0.5) * 2;
    let dz = (Math.random() - 0.5) * 2;
    if (burstOrigin) {
      dx = x - burstOrigin.x + (Math.random() - 0.5) * 1.4;
      dz = z - burstOrigin.z + (Math.random() - 0.5) * 1.4;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
    }

    const horiz = (4.5 + Math.random() * 9.5) * speedScale;
    const up = (5.5 + Math.random() * 9.5) * speedScale;
    d.vel.set(dx * horiz, up, dz * horiz);
    d.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    d.angVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
    );

    this.debrisMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }

  public spawnBurst(
    origin: THREE.Vector3,
    colors: number[],
    count: number,
    sizeRange: [number, number] = [0.35, 0.72],
    speedScale = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const sz = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
      this.spawnVoxel(
        origin.x + (Math.random() - 0.5) * 1.4,
        origin.y + Math.random() * 1.2,
        origin.z + (Math.random() - 0.5) * 1.4,
        col,
        sz,
        origin,
        speedScale,
      );
    }
  }

  public spawnRollingLog(
    x: number,
    y: number,
    z: number,
    pushDirX: number,
    pushDirZ: number,
    scale = 1,
  ): void {
    const idx = this.logCursor;
    this.logCursor = (this.logCursor + 1) % MAX_LOGS;
    const l = this.logs[idx];
    l.active = true;
    l.pos.set(x, Math.max(0.6, y), z);
    const len = Math.hypot(pushDirX, pushDirZ) || 1;
    const nx = pushDirX / len;
    const nz = pushDirZ / len;
    const spd = 5.5 + Math.random() * 5.0;
    l.vel.set(nx * spd, 4.0 + Math.random() * 3.5, nz * spd);
    // Orient log perpendicular to travel direction so it rolls naturally!
    l.yaw = Math.atan2(nx, nz);
    l.rollAngle = Math.random() * Math.PI * 2;
    l.radius = 0.45 * scale;
    l.length = 1.0 * scale;
    l.age = 0;
    l.maxAge = 5.5 + Math.random() * 2.5;
  }

  public spawnShockwave(x: number, y: number, z: number, maxScale: number, colorHex = 0xffd15c): void {
    const slot = this.rings.find((r) => !r.active) ?? this.rings[0];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.36;
    slot.maxScale = maxScale;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(x, Math.max(0.18, y), z);
    slot.mesh.scale.set(0.5, 1, 0.5);
    slot.mesh.visible = true;
  }

  public clearAll(): void {
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris[i].active = false;
      this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < MAX_LOGS; i++) {
      this.logs[i].active = false;
      this.logMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.logMesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
  }

  public update(dt: number): void {
    const gravity = 28;
    let debrisDirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }

      d.vel.y -= gravity * dt;
      d.pos.addScaledVector(d.vel, dt);

      const floorY = d.size * 0.5;
      if (d.pos.y < floorY) {
        d.pos.y = floorY;
        if (Math.abs(d.vel.y) > 1.8) {
          d.vel.y = -d.vel.y * 0.48;
          d.vel.x *= 0.76;
          d.vel.z *= 0.76;
          d.angVel.multiplyScalar(0.8);
        } else {
          d.vel.y = 0;
          d.vel.x *= Math.max(0, 1 - 6 * dt);
          d.vel.z *= Math.max(0, 1 - 6 * dt);
          d.angVel.multiplyScalar(Math.max(0, 1 - 6 * dt));
        }
      }

      d.rot.x += d.angVel.x * dt;
      d.rot.y += d.angVel.y * dt;
      d.rot.z += d.angVel.z * dt;

      const fadeT = Math.max(0, (d.age - d.maxAge * 0.68) / (d.maxAge * 0.32));
      const scale = d.size * (1 - fadeT);

      this.dummy.position.copy(d.pos);
      this.dummy.rotation.copy(d.rot);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (debrisDirty) this.debrisMesh.instanceMatrix.needsUpdate = true;

    let logsDirty = false;
    for (let i = 0; i < MAX_LOGS; i++) {
      const l = this.logs[i];
      if (!l.active) continue;
      logsDirty = true;
      l.age += dt;
      if (l.age >= l.maxAge) {
        l.active = false;
        this.logMesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }

      l.vel.y -= gravity * dt;
      l.pos.addScaledVector(l.vel, dt);
      if (l.pos.y < l.radius) {
        l.pos.y = l.radius;
        if (Math.abs(l.vel.y) > 1.2) {
          l.vel.y = -l.vel.y * 0.34;
        } else {
          l.vel.y = 0;
        }
        // Rolling friction
        const drag = Math.max(0, 1 - 1.35 * dt);
        l.vel.x *= drag;
        l.vel.z *= drag;
      }

      const horizSpeed = Math.hypot(l.vel.x, l.vel.z);
      l.rollAngle += (horizSpeed / Math.max(0.2, l.radius)) * dt;

      const fadeT = Math.max(0, (l.age - l.maxAge * 0.78) / (l.maxAge * 0.22));
      const s = l.length * (1 - fadeT);

      this.dummy.position.copy(l.pos);
      this.dummy.rotation.set(0, l.yaw, 0);
      this.dummy.rotateX(l.rollAngle);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.logMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (logsDirty) this.logMesh.instanceMatrix.needsUpdate = true;

    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = r.age / r.maxAge;
      const sc = 0.5 + (r.maxScale - 0.5) * (1 - Math.pow(1 - p, 2));
      r.mesh.scale.set(sc, 1, sc);
      r.mat.opacity = (1 - p) * 0.85;
    }
  }
}
