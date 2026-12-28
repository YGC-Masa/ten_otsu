import * as THREE from 'three';
import { createGlowSpriteTexture } from './textures';

interface SparkParticle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
  twinklePhase: number;
}

interface ActiveMeteor {
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  elapsed: number;
  travelDuration: number;
  impacted: boolean;
  headSprite: THREE.Sprite;
  flareSprite: THREE.Sprite;
  tailBeam: THREE.Mesh;
  trailLine: THREE.Line;
  trailPoints: THREE.Vector3[];
  ringMesh: THREE.Mesh;
  ringAge: number;
  shedTimer: number;
}

function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size * 0.5;

  // Soft golden core
  const grad = ctx.createRadialGradient(c, c, 2, c, c, c * 0.85);
  grad.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 224, 118, 0.9)');
  grad.addColorStop(0.55, 'rgba(245, 182, 56, 0.25)');
  grad.addColorStop(1.0, 'rgba(245, 182, 56, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point star rays
  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    const rayGrad = ctx.createLinearGradient(0, 0, c * 0.96, 0);
    rayGrad.addColorStop(0, 'rgba(255, 252, 225, 0.95)');
    rayGrad.addColorStop(0.45, 'rgba(255, 215, 96, 0.55)');
    rayGrad.addColorStop(1, 'rgba(255, 190, 50, 0.0)');
    ctx.fillStyle = rayGrad;
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(c * 0.96, 0);
    ctx.lineTo(0, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Golden shooting star + stardust burst VFX triggered exclusively on Heart hits.
 */
export class HeartMeteorEffect {
  public readonly group = new THREE.Group();
  public readonly textures: THREE.Texture[] = [];

  private readonly glowTex: THREE.CanvasTexture;
  private readonly flareTex: THREE.CanvasTexture;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly tailBeamGeo: THREE.CylinderGeometry;

  private meteors: ActiveMeteor[] = [];
  private sparks: SparkParticle[] = [];

  constructor() {
    this.group.name = 'HeartMeteorEffect';
    this.glowTex = createGlowSpriteTexture('rgba(255, 246, 200, 1.0)', 'rgba(255, 200, 74, 0.45)');
    this.flareTex = createStarFlareTexture();
    this.textures.push(this.glowTex, this.flareTex);
    this.ringGeo = new THREE.RingGeometry(0.18, 0.28, 32);
    // Tapered cone along +Z: tip at z=0 (tail end), wide luminous head at z=1 (meteor head)
    this.tailBeamGeo = new THREE.CylinderGeometry(0.13, 0.008, 1.0, 10, 1, true);
    this.tailBeamGeo.translate(0, 0.5, 0);
    this.tailBeamGeo.rotateX(Math.PI / 2);
  }

  public isActive(): boolean {
    return this.meteors.length > 0 || this.sparks.length > 0;
  }

  public clearAll(): void {
    for (const m of this.meteors) {
      this.group.remove(m.headSprite);
      this.group.remove(m.flareSprite);
      this.group.remove(m.tailBeam);
      this.group.remove(m.trailLine);
      this.group.remove(m.ringMesh);
      (m.headSprite.material as THREE.Material).dispose();
      (m.flareSprite.material as THREE.Material).dispose();
      (m.tailBeam.material as THREE.Material).dispose();
      m.trailLine.geometry.dispose();
      (m.trailLine.material as THREE.Material).dispose();
      (m.ringMesh.material as THREE.Material).dispose();
    }
    this.meteors = [];

    for (const s of this.sparks) {
      this.group.remove(s.sprite);
      (s.sprite.material as THREE.Material).dispose();
    }
    this.sparks = [];
  }

  /**
   * Launches a golden meteor from the night sky diagonally across the player's view
   * directly into the heart impact point, bursting into shimmering stardust.
   */
  public trigger(targetPos: THREE.Vector3, cameraPos: THREE.Vector3, zoom: number): void {
    const toTarget = targetPos.clone().sub(cameraPos);
    const dist = Math.max(4, toTarget.length());
    const fwd = toTarget.clone().normalize();
    const worldUp = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3().crossVectors(fwd, worldUp).normalize();
    if (right.lengthSq() < 0.01) right.set(1, 0, 0);

    // Scale sky origin relative to distance & zoom so the streak crosses cleanly inside view
    const viewScale = THREE.MathUtils.clamp(dist / (zoom * 1.45), 4.5, 22);
    const sideSign = Math.random() < 0.5 ? -1 : 1;
    const startPos = targetPos
      .clone()
      .addScaledVector(right, sideSign * viewScale * 0.72)
      .addScaledVector(worldUp, viewScale * 0.95)
      .addScaledVector(fwd, viewScale * 0.22);

    const headMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: new THREE.Color('#fff4c4'),
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const headSprite = new THREE.Sprite(headMat);
    const baseHeadScale = THREE.MathUtils.clamp(dist * 0.075, 0.85, 2.6);
    headSprite.scale.setScalar(baseHeadScale);
    headSprite.position.copy(startPos);
    this.group.add(headSprite);

    const flareMat = new THREE.SpriteMaterial({
      map: this.flareTex,
      color: new THREE.Color('#ffe07a'),
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const flareSprite = new THREE.Sprite(flareMat);
    flareSprite.scale.setScalar(baseHeadScale * 1.65);
    flareSprite.position.copy(startPos);
    this.group.add(flareSprite);

    const tailBeamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffda66'),
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const tailBeam = new THREE.Mesh(this.tailBeamGeo, tailBeamMat);
    tailBeam.position.copy(startPos);
    tailBeam.lookAt(targetPos);
    tailBeam.scale.set(baseHeadScale * 0.65, baseHeadScale * 0.65, 0.01);
    this.group.add(tailBeam);

    const trailPoints = [startPos.clone(), startPos.clone()];
    const trailGeo = new THREE.BufferGeometry().setFromPoints(trailPoints);
    const trailMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#ffdf78'),
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const trailLine = new THREE.Line(trailGeo, trailMat);
    trailLine.frustumCulled = false;
    this.group.add(trailLine);

    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe68a'),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const ringMesh = new THREE.Mesh(this.ringGeo, ringMat);
    ringMesh.position.copy(targetPos);
    ringMesh.lookAt(cameraPos);
    ringMesh.visible = false;
    this.group.add(ringMesh);

    this.meteors.push({
      startPos,
      targetPos: targetPos.clone(),
      elapsed: 0,
      travelDuration: 0.52,
      impacted: false,
      headSprite,
      flareSprite,
      tailBeam,
      trailLine,
      trailPoints,
      ringMesh,
      ringAge: 0,
      shedTimer: 0,
    });

    // Immediate small golden flash burst at the heart upon arrow arrival
    this.spawnStardustBurst(targetPos, 14, dist, 0.7);
  }

  private spawnTrailSpark(pos: THREE.Vector3, dist: number): void {
    const scale = THREE.MathUtils.clamp(dist * 0.024, 0.2, 0.72) * (0.65 + Math.random() * 0.7);
    const mat = new THREE.SpriteMaterial({
      map: Math.random() < 0.45 ? this.flareTex : this.glowTex,
      color: new THREE.Color(Math.random() < 0.5 ? '#ffe794' : '#fff8dc'),
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(pos);
    sprite.scale.setScalar(scale);
    this.group.add(sprite);

    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 1.4,
      (Math.random() - 0.3) * 1.2,
      (Math.random() - 0.5) * 1.4
    );
    this.sparks.push({
      sprite,
      vel,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.45,
      baseScale: scale,
      twinklePhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnStardustBurst(center: THREE.Vector3, count: number, dist: number, speedMul = 1.0): void {
    const palette = ['#fff8d6', '#ffe484', '#ffca4b', '#ffd573', '#ff9eb5'];
    const sizeScale = THREE.MathUtils.clamp(dist * 0.032, 0.28, 0.92);

    for (let i = 0; i < count; i++) {
      const useFlare = i % 2 === 0;
      const col = palette[i % palette.length];
      const mat = new THREE.SpriteMaterial({
        map: useFlare ? this.flareTex : this.glowTex,
        color: new THREE.Color(col),
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(center);
      const baseScale = sizeScale * (0.55 + Math.random() * 0.95);
      sprite.scale.setScalar(baseScale);
      this.group.add(sprite);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (2.2 + Math.random() * 5.2) * speedMul * THREE.MathUtils.clamp(dist / 16, 0.75, 2.0);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * speed,
        Math.cos(phi) * speed + 1.4 * speedMul,
        Math.sin(phi) * Math.sin(theta) * speed
      );

      this.sparks.push({
        sprite,
        vel,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.75,
        baseScale,
        twinklePhase: Math.random() * Math.PI * 2,
      });
    }
  }

  public update(dt: number, cameraPos: THREE.Vector3): void {
    // Update meteors
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.elapsed += dt;
      const dist = Math.max(4, m.targetPos.distanceTo(cameraPos));

      if (!m.impacted) {
        const rawT = Math.min(1, m.elapsed / m.travelDuration);
        const easedT = Math.pow(rawT, 1.35);
        const curPos = new THREE.Vector3().lerpVectors(m.startPos, m.targetPos, easedT);
        m.headSprite.position.copy(curPos);
        m.flareSprite.position.copy(curPos);
        m.flareSprite.material.rotation += dt * 5.5;

        // Stretch luminous tapered golden tail from trailing anchor to meteor head
        const tailAnchorT = Math.max(0, easedT - 0.68);
        const tailStart = new THREE.Vector3().lerpVectors(m.startPos, m.targetPos, tailAnchorT);
        const tailLen = Math.max(0.05, tailStart.distanceTo(curPos));
        m.tailBeam.position.copy(tailStart);
        m.tailBeam.lookAt(curPos);
        const beamW = THREE.MathUtils.clamp(dist * 0.045, 0.55, 1.5);
        m.tailBeam.scale.set(beamW, beamW, tailLen);

        // Build long luminous tail behind the meteor
        m.trailPoints.push(curPos.clone());
        if (m.trailPoints.length > 42) {
          m.trailPoints.shift();
        }
        m.trailLine.geometry.setFromPoints(m.trailPoints);

        // Shed sparkling stardust along the meteor tail
        m.shedTimer += dt;
        while (m.shedTimer >= 0.018) {
          m.shedTimer -= 0.018;
          this.spawnTrailSpark(curPos, dist);
        }

        if (rawT >= 1) {
          m.impacted = true;
          m.ringAge = 0;
          m.ringMesh.visible = true;
          m.ringMesh.position.copy(m.targetPos);
          m.ringMesh.lookAt(cameraPos);
          m.headSprite.visible = false;
          m.flareSprite.visible = false;
          // Grand golden stardust explosion at the heart!
          this.spawnStardustBurst(m.targetPos, 52, dist, 1.05);
        }
      } else {
        m.ringAge += dt;
        // Fade out the meteor tail smoothly over 0.65s
        const tailFade = Math.max(0, 1 - m.ringAge / 0.65);
        (m.trailLine.material as THREE.LineBasicMaterial).opacity = tailFade * 0.95;
        (m.tailBeam.material as THREE.MeshBasicMaterial).opacity = tailFade * 0.82;

        // Expanding golden halo ring
        const ringT = Math.min(1, m.ringAge / 0.85);
        const ringScale = (0.6 + ringT * 5.8) * THREE.MathUtils.clamp(dist / 14, 0.75, 2.2);
        m.ringMesh.scale.setScalar(ringScale);
        m.ringMesh.lookAt(cameraPos);
        (m.ringMesh.material as THREE.MeshBasicMaterial).opacity = (1 - ringT) * 0.85;

        if (m.ringAge >= 0.9) {
          this.group.remove(m.headSprite);
          this.group.remove(m.flareSprite);
          this.group.remove(m.tailBeam);
          this.group.remove(m.trailLine);
          this.group.remove(m.ringMesh);
          (m.headSprite.material as THREE.Material).dispose();
          (m.flareSprite.material as THREE.Material).dispose();
          (m.tailBeam.material as THREE.Material).dispose();
          m.trailLine.geometry.dispose();
          (m.trailLine.material as THREE.Material).dispose();
          (m.ringMesh.material as THREE.Material).dispose();
          this.meteors.splice(i, 1);
        }
      }
    }

    // Update stardust particles
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.group.remove(s.sprite);
        (s.sprite.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
        continue;
      }
      const p = s.life / s.maxLife;
      // Gentle gravity + air drag for floaty stardust feel
      s.vel.multiplyScalar(Math.exp(-dt * 1.8));
      s.vel.y -= 2.4 * dt;
      s.sprite.position.addScaledVector(s.vel, dt);

      const twinkle = 0.65 + 0.35 * Math.sin(s.life * 18 + s.twinklePhase);
      const fade = 1 - Math.pow(p, 1.5);
      s.sprite.scale.setScalar(Math.max(0.01, s.baseScale * (0.4 + 0.6 * fade) * twinkle));
      (s.sprite.material as THREE.SpriteMaterial).opacity = fade * twinkle;
      s.sprite.material.rotation += dt * 2.5;
    }
  }
}
