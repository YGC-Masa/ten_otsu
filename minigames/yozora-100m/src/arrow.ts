import * as THREE from 'three';
import type { HitResult, ScarecrowSystem } from './scarecrows';
import type { WindState } from './types';

export const ARROW_GRAVITY = 9.8;
// Tuned aerodynamic wind acceleration coefficient:
// At 10m (t~0.17s) with 5m/s crosswind -> ~0.05m drift (very friendly)
// At 25m (t~0.42s) with 5m/s crosswind -> ~0.29m drift (clear wind reading)
// At 45m (t~0.75s) with 5m/s crosswind -> ~0.91m drift (rewarding long-range compensation)
export const WIND_ACCEL_FACTOR = 0.65;

const SIM_DT = 1 / 120;
const MAX_FLIGHT_TIME = 5.5;
const MAX_FLIGHT_DIST = 145;

// Rainbow trail post-impact persistence (hold 0.6s, then fade smoothly)
const TRAIL_HOLD_AFTER_IMPACT = 0.6;
const TRAIL_FADE_DURATION = 0.6;
const MAX_TRAIL_POINTS = 320;
// Hide the 3D arrow mesh while very close to the camera so shaft/fletching never obstructs view
const ARROW_NEAR_HIDE_DIST = 2.4;

export function getArrowLaunchSpeed(tension: number): number {
  const t = THREE.MathUtils.clamp(tension, 0.05, 1.0);
  // 100% draw -> 60 m/s (at 10m: drop = 0.136m; at 100m: ~8° holdover, easily reachable!)
  // 50% draw  -> 37 m/s (more drop)
  return 14 + 46 * t;
}

export interface TrajectorySample {
  t: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
}

export interface PrecomputedTrajectory {
  samples: TrajectorySample[];
  totalDuration: number;
  launchSimTime: number;
  impactSimTime: number;
  hit: HitResult | null;
  impactPoint: THREE.Vector3;
  impactVel: THREE.Vector3;
  tension: number;
}

export interface ArrowResolveEvent {
  hit: HitResult | null;
  tension: number;
  impactPoint: THREE.Vector3;
  stuckArrowMesh: THREE.Group;
}

export interface ArrowTrailData {
  origin: THREE.Vector3;
  launchDir: THREE.Vector3;
  points: THREE.Vector3[];
  tipPos: THREE.Vector3;
  tipDir: THREE.Vector3;
  impacted: boolean;
  fadeAge: number;
  opacity: number;
  active: boolean;
}

export interface ArrowFlightPose {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  impactPoint: THREE.Vector3;
  origin: THREE.Vector3;
  progress: number;
  playbackAge: number;
  playbackDuration: number;
  physicsTime: number;
}

/**
 * Deterministic pre-simulation of a single arrow shot from launch to its first impact.
 * Evaluates moving pendulum scarecrows at the exact same physics time axis (launchSimTime + t)
 * so heart prediction and slow-motion playback stay 100% synchronized with zero desync.
 */
export function simulateArrowTrajectory(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  tension: number,
  wind: WindState,
  scarecrows: ScarecrowSystem,
  launchSimTime: number
): PrecomputedTrajectory {
  const speed = getArrowLaunchSpeed(tension);
  const vel = direction.clone().normalize().multiplyScalar(speed);
  const pos = origin.clone();
  const prevPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();

  const samples: TrajectorySample[] = [{ t: 0, pos: pos.clone(), vel: vel.clone() }];
  let t = 0;

  try {
    while (t < MAX_FLIGHT_TIME) {
      prevPos.copy(pos);
      vel.y -= ARROW_GRAVITY * SIM_DT;
      vel.x += wind.vx * WIND_ACCEL_FACTOR * SIM_DT;
      vel.z += wind.vz * WIND_ACCEL_FACTOR * SIM_DT;
      nextPos.copy(prevPos).addScaledVector(vel, SIM_DT);

      const segLen = prevPos.distanceTo(nextPos);

      // Evaluate pendulum poses at the exact physics time of this flight segment
      scarecrows.setPendulumTime(launchSimTime + t + SIM_DT * 0.5);

      // 1. Test scarecrow hit meshes in world coordinates (including live moving pendulums)
      const hit = scarecrows.testSegmentHit(prevPos, nextPos);
      if (hit) {
        const frac = segLen > 1e-6 ? THREE.MathUtils.clamp(prevPos.distanceTo(hit.point) / segLen, 0, 1) : 1;
        const impactTime = t + SIM_DT * frac;
        const impactPt = hit.point.clone();
        samples.push({ t: impactTime, pos: impactPt.clone(), vel: vel.clone() });
        return {
          samples,
          totalDuration: impactTime,
          launchSimTime,
          impactSimTime: launchSimTime + impactTime,
          hit,
          impactPoint: impactPt,
          impactVel: vel.clone(),
          tension,
        };
      }

      // 2. Test hill / wooden tower / gantry support structure impact
      const supportPt = scarecrows.testSupportHit(prevPos, nextPos);
      if (supportPt) {
        const frac = segLen > 1e-6 ? THREE.MathUtils.clamp(prevPos.distanceTo(supportPt) / segLen, 0, 1) : 1;
        const impactTime = t + SIM_DT * frac;
        samples.push({ t: impactTime, pos: supportPt.clone(), vel: vel.clone() });
        return {
          samples,
          totalDuration: impactTime,
          launchSimTime,
          impactSimTime: launchSimTime + impactTime,
          hit: null,
          impactPoint: supportPt.clone(),
          impactVel: vel.clone(),
          tension,
        };
      }

      // 3. Test ground impact (y <= 0.04)
      if (nextPos.y <= 0.04) {
        const tGround =
          prevPos.y > 0.04 ? (prevPos.y - 0.04) / Math.max(prevPos.y - nextPos.y, 1e-5) : 1;
        const clampedT = THREE.MathUtils.clamp(tGround, 0, 1);
        const groundPt = prevPos.clone().lerp(nextPos, clampedT);
        groundPt.y = 0.04;
        const impactTime = t + SIM_DT * clampedT;
        samples.push({ t: impactTime, pos: groundPt.clone(), vel: vel.clone() });
        return {
          samples,
          totalDuration: impactTime,
          launchSimTime,
          impactSimTime: launchSimTime + impactTime,
          hit: null,
          impactPoint: groundPt.clone(),
          impactVel: vel.clone(),
          tension,
        };
      }

      t += SIM_DT;
      pos.copy(nextPos);
      samples.push({ t, pos: pos.clone(), vel: vel.clone() });

      // 4. Out-of-bounds / timeout miss
      if (pos.length() > MAX_FLIGHT_DIST) {
        return {
          samples,
          totalDuration: t,
          launchSimTime,
          impactSimTime: launchSimTime + t,
          hit: null,
          impactPoint: pos.clone(),
          impactVel: vel.clone(),
          tension,
        };
      }
    }

    return {
      samples,
      totalDuration: t,
      launchSimTime,
      impactSimTime: launchSimTime + t,
      hit: null,
      impactPoint: pos.clone(),
      impactVel: vel.clone(),
      tension,
    };
  } finally {
    // Always restore pendulums to the exact launch moment so frame 0 has zero visual jump
    scarecrows.setPendulumTime(launchSimTime);
  }
}

/**
 * Maps real physics flight duration to a cinematic playback duration without altering physics.
 * Heart-hit shots use a slightly slower cinematic duration so even close-range shots cleanly
 * showcase the arrow-tip look-back at Yozora, 180-degree horizontal pan, and target impact.
 */
function computePlaybackDuration(physicsDuration: number, isHeartHit: boolean): number {
  if (isHeartHit) {
    if (physicsDuration <= 0.001) return 2.65;
    return THREE.MathUtils.clamp(2.45 + physicsDuration * 0.45, 2.65, 3.4);
  }
  if (physicsDuration <= 0.001) return 1.15;
  if (physicsDuration < 1.6) {
    return Math.max(1.15, 1.05 + physicsDuration * 0.45);
  }
  return Math.min(physicsDuration, 2.8);
}

interface ActiveArrow {
  mesh: THREE.Group;
  trail: ArrowTrailData;
  trajectory: PrecomputedTrajectory;
  sampleCursor: number;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  playbackAge: number;
  playbackDuration: number;
  currentPhysicsTime: number;
  flying: boolean;
}

export class ArrowSystem {
  public readonly group = new THREE.Group();
  private arrows: ActiveArrow[] = [];
  private activeFlight: ActiveArrow | null = null;
  private activeTrailsBuffer: ArrowTrailData[] = [];

  private readonly shaftGeo: THREE.CylinderGeometry;
  private readonly tipGeo: THREE.ConeGeometry;
  private readonly fletchGeo: THREE.PlaneGeometry;
  private readonly shaftMat: THREE.MeshStandardMaterial;
  private readonly tipMat: THREE.MeshStandardMaterial;
  private readonly fletchMat: THREE.MeshStandardMaterial;

  private readonly tmpLook = new THREE.Vector3();

  // Impact burst particles (lightweight pool)
  private sparks: Array<{ mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }> = [];
  private readonly sparkGeo = new THREE.SphereGeometry(0.032, 6, 6);
  private readonly sparkGoldMat = new THREE.MeshBasicMaterial({ color: 0xf7df99 });
  private readonly sparkCrimsonMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c });

  constructor() {
    this.group.name = 'ArrowSystem';

    // Arrow oriented along +Z (so lookAt(pos + vel) points tip forward!)
    this.shaftGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.86, 8);
    this.shaftGeo.rotateX(Math.PI / 2);

    this.tipGeo = new THREE.ConeGeometry(0.022, 0.075, 6);
    this.tipGeo.rotateX(Math.PI / 2);

    this.fletchGeo = new THREE.PlaneGeometry(0.048, 0.13);

    this.shaftMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dfc282'),
      roughness: 0.48,
      emissive: new THREE.Color('#3b2c12'),
      emissiveIntensity: 0.4,
    });
    this.tipMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#e0e8f5'),
      roughness: 0.25,
      metalness: 0.85,
    });
    this.fletchMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#fff9ec'),
      emissive: new THREE.Color('#7a6845'),
      emissiveIntensity: 0.55,
      side: THREE.DoubleSide,
    });
  }

  /** Warm-up hook kept for shaderWarmup compatibility. */
  public getWarmupObjects(): THREE.Object3D[] {
    return [];
  }

  public isFlying(): boolean {
    return this.activeFlight !== null;
  }

  /**
   * Returns the exact simulation time (launchSimTime + currentFlightPhysicsTime) for the
   * currently flying arrow so pendulums stay locked to the arrow's physics clock even during slow-motion.
   */
  public getActiveFlightSimTime(): number | null {
    const a = this.activeFlight;
    if (!a || !a.flying) return null;
    return a.trajectory.launchSimTime + a.currentPhysicsTime;
  }

  /** Returns live world pose & trajectory metadata of the currently flying arrow for arrow-cam. */
  public getActiveFlightPose(): ArrowFlightPose | null {
    const a = this.activeFlight;
    if (!a || !a.flying) return null;
    const first = a.trajectory.samples[0];
    return {
      position: a.position.clone(),
      velocity: a.velocity.clone(),
      impactPoint: a.trajectory.impactPoint.clone(),
      origin: first.pos.clone(),
      progress: THREE.MathUtils.clamp(a.playbackAge / Math.max(a.playbackDuration, 1e-4), 0, 1),
      playbackAge: a.playbackAge,
      playbackDuration: a.playbackDuration,
      physicsTime: a.currentPhysicsTime,
    };
  }

  /** Returns currently active (flying or fading) arrow trails for 2D overlay rendering. */
  public getActiveTrails(): readonly ArrowTrailData[] {
    this.activeTrailsBuffer.length = 0;
    for (const a of this.arrows) {
      if (a.trail.active && a.trail.opacity > 0.004) {
        this.activeTrailsBuffer.push(a.trail);
      }
    }
    return this.activeTrailsBuffer;
  }

  public clearAll(): void {
    for (const a of this.arrows) {
      a.mesh.parent?.remove(a.mesh);
      a.trail.active = false;
      a.trail.opacity = 0;
    }
    this.arrows = [];
    this.activeFlight = null;
    this.activeTrailsBuffer.length = 0;

    for (const s of this.sparks) {
      this.group.remove(s.mesh);
    }
    this.sparks = [];
  }

  private createTrailData(startPt: THREE.Vector3, launchDir: THREE.Vector3): ArrowTrailData {
    const dir = launchDir.clone().normalize();
    return {
      origin: startPt.clone(),
      launchDir: dir.clone(),
      points: [startPt.clone()],
      tipPos: startPt.clone(),
      tipDir: dir.clone(),
      impacted: false,
      fadeAge: 0,
      opacity: 1.0,
      active: true,
    };
  }

  private appendTrailPoint(trail: ArrowTrailData, pt: THREE.Vector3, force = false): void {
    const pts = trail.points;
    const last = pts[pts.length - 1];
    if (!force && last && last.distanceToSquared(pt) < 0.025) {
      return;
    }
    if (pts.length < MAX_TRAIL_POINTS) {
      pts.push(pt.clone());
    } else {
      pts[pts.length - 1].copy(pt);
    }
  }

  private createArrowMesh(): THREE.Group {
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(this.shaftGeo, this.shaftMat);
    shaft.position.z = -0.43; // Tip is at local z = 0 so sticking into hit.point embeds tip cleanly
    g.add(shaft);

    const tip = new THREE.Mesh(this.tipGeo, this.tipMat);
    tip.position.z = 0.01;
    g.add(tip);

    // Arrange 3 fletchings symmetrically (down, up-left, up-right) so no top fin blocks arrow-cam view
    for (let i = 0; i < 3; i++) {
      const f = new THREE.Mesh(this.fletchGeo, this.fletchMat);
      const ang = (i / 3) * Math.PI * 2 + Math.PI / 6;
      f.rotation.x = Math.PI / 2;
      f.rotation.y = ang;
      f.position.set(Math.cos(ang) * 0.022, Math.sin(ang) * 0.022, -0.78);
      g.add(f);
    }
    return g;
  }

  /**
   * Pre-computes the entire trajectory & first impact immediately on release,
   * launches the visual arrow to play back that exact path, and returns the precomputed result.
   */
  public fire(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    tension: number,
    wind: WindState,
    scarecrows: ScarecrowSystem,
    launchSimTime: number
  ): PrecomputedTrajectory {
    const trajectory = simulateArrowTrajectory(origin, direction, tension, wind, scarecrows, launchSimTime);
    const first = trajectory.samples[0];

    const isHeartHit = trajectory.hit?.part === 'heart';

    const mesh = this.createArrowMesh();
    mesh.position.copy(first.pos);
    this.tmpLook.copy(first.pos).add(first.vel);
    mesh.lookAt(this.tmpLook);
    mesh.visible = !isHeartHit;
    this.group.add(mesh);

    const trail = this.createTrailData(first.pos, first.vel);

    const arrow: ActiveArrow = {
      mesh,
      trail,
      trajectory,
      sampleCursor: 0,
      position: first.pos.clone(),
      velocity: first.vel.clone(),
      playbackAge: 0,
      playbackDuration: computePlaybackDuration(trajectory.totalDuration, isHeartHit),
      currentPhysicsTime: 0,
      flying: true,
    };

    this.arrows.push(arrow);
    this.activeFlight = arrow;
    return trajectory;
  }

  private spawnImpactSparks(point: THREE.Vector3, isHeartOrApple: boolean): void {
    const count = isHeartOrApple ? 16 : 9;
    const mat = isHeartOrApple ? this.sparkCrimsonMat : this.sparkGoldMat;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(point);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.8;
      const spd = 1.6 + Math.random() * 3.4;
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.cos(phi) * spd + 1.2,
        Math.sin(phi) * Math.sin(theta) * spd
      );
      this.group.add(m);
      this.sparks.push({ mesh: m, vel, life: 0, maxLife: 0.55 + Math.random() * 0.25 });
    }
  }

  public update(
    dt: number,
    cameraPos: THREE.Vector3,
    scarecrows: ScarecrowSystem,
    onResolve: (ev: ArrowResolveEvent) => void,
    arrowCamActive = false,
    suppressActiveArrowMesh = false
  ): number | null {
    // Update impact sparks
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.group.remove(s.mesh);
        this.sparks.splice(i, 1);
        continue;
      }
      s.vel.y -= 6.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      const scale = 1 - s.life / s.maxLife;
      s.mesh.scale.setScalar(Math.max(0.01, scale));
    }

    let syncedSimTime: number | null = null;

    // Play back active arrow along its precomputed trajectory (time-scaled for cinematic flight)
    const arrow = this.activeFlight;
    if (arrow && arrow.flying) {
      arrow.playbackAge += dt;
      const traj = arrow.trajectory;
      const samples = traj.samples;
      const progress = Math.min(1, arrow.playbackAge / Math.max(arrow.playbackDuration, 1e-4));
      const targetT = progress * traj.totalDuration;
      arrow.currentPhysicsTime = targetT;

      // Sync pendulums to the exact same physics time as the arrow before positioning/impact
      syncedSimTime = traj.launchSimTime + targetT;
      scarecrows.setPendulumTime(syncedSimTime);

      // Advance through all traversed precomputed samples and record them into the rainbow trail
      while (arrow.sampleCursor < samples.length - 2 && samples[arrow.sampleCursor + 1].t <= targetT) {
        arrow.sampleCursor++;
        this.appendTrailPoint(arrow.trail, samples[arrow.sampleCursor].pos);
      }

      if (arrow.playbackAge >= arrow.playbackDuration) {
        // Exact precomputed impact arrival
        syncedSimTime = traj.impactSimTime;
        scarecrows.setPendulumTime(syncedSimTime);

        arrow.position.copy(traj.impactPoint);
        arrow.velocity.copy(traj.impactVel);
        arrow.mesh.position.copy(traj.impactPoint);
        this.tmpLook.copy(traj.impactPoint).add(traj.impactVel);
        arrow.mesh.lookAt(this.tmpLook);
        arrow.mesh.updateMatrixWorld(true);
        arrow.mesh.visible = suppressActiveArrowMesh
          ? false
          : arrowCamActive
            ? arrow.position.distanceTo(cameraPos) >= 0.32
            : arrow.position.distanceTo(cameraPos) >= ARROW_NEAR_HIDE_DIST;

        // If we hit a swinging pendulum scarecrow, attach the stuck arrow to its swingPivot so it swings naturally!
        if (traj.hit?.scarecrow.swingPivot) {
          traj.hit.scarecrow.swingPivot.attach(arrow.mesh);
        }

        arrow.trail.tipPos.copy(traj.impactPoint);
        if (traj.impactVel.lengthSq() > 1e-6) {
          arrow.trail.tipDir.copy(traj.impactVel).normalize();
        }
        this.appendTrailPoint(arrow.trail, traj.impactPoint, true);
        arrow.trail.impacted = true;
        arrow.trail.fadeAge = 0;

        arrow.flying = false;
        this.activeFlight = null;

        if (traj.hit) {
          this.spawnImpactSparks(traj.impactPoint, traj.hit.part === 'heart' || traj.hit.part === 'apple');
        }

        onResolve({
          hit: traj.hit,
          tension: traj.tension,
          impactPoint: traj.impactPoint.clone(),
          stuckArrowMesh: arrow.mesh,
        });
      } else {
        const s0 = samples[arrow.sampleCursor];
        const s1 = samples[Math.min(arrow.sampleCursor + 1, samples.length - 1)];
        const span = Math.max(s1.t - s0.t, 1e-6);
        const alpha = THREE.MathUtils.clamp((targetT - s0.t) / span, 0, 1);

        arrow.position.lerpVectors(s0.pos, s1.pos, alpha);
        arrow.velocity.lerpVectors(s0.vel, s1.vel, alpha);
        arrow.mesh.position.copy(arrow.position);
        this.tmpLook.copy(arrow.position).add(arrow.velocity);
        arrow.mesh.lookAt(this.tmpLook);
        arrow.mesh.visible = suppressActiveArrowMesh
          ? false
          : arrowCamActive
            ? arrow.position.distanceTo(cameraPos) >= 0.32
            : arrow.position.distanceTo(cameraPos) >= ARROW_NEAR_HIDE_DIST;

        arrow.trail.tipPos.copy(arrow.position);
        if (arrow.velocity.lengthSq() > 1e-6) {
          arrow.trail.tipDir.copy(arrow.velocity).normalize();
        }
        this.appendTrailPoint(arrow.trail, arrow.position);
      }
    }

    // Update all active and fading rainbow trails (0.6s hold after impact, then smooth ease-out fade)
    for (const a of this.arrows) {
      const trail = a.trail;
      if (!trail.active) continue;

      if (trail.impacted) {
        trail.fadeAge += dt;
        if (trail.fadeAge <= TRAIL_HOLD_AFTER_IMPACT) {
          trail.opacity = 1.0;
        } else {
          const fadeT = (trail.fadeAge - TRAIL_HOLD_AFTER_IMPACT) / TRAIL_FADE_DURATION;
          if (fadeT >= 1.0) {
            trail.opacity = 0;
            trail.active = false;
            continue;
          }
          const rem = 1.0 - fadeT;
          trail.opacity = rem * rem;
        }
      } else {
        trail.opacity = 1.0;
      }
    }

    return syncedSimTime;
  }
}

