import {
  ActiveTarget,
  BladePoint,
  COUNTDOWN_DURATION,
  FloatingCallout,
  FlyingBanana,
  FRENZY_START_REMAINING,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  Particle,
  PlaySubState,
  ROUND_DURATION,
  SakuraPetal,
  ScreenPhase,
  SlashFlash,
  SlicedHalf,
  TARGET_CONFIGS,
  TargetKind,
} from './types';

const GRAVITY = 890;
const FRUIT_KINDS: TargetKind[] = [
  'pineapple',
  'banana_bunch',
  'watermelon',
  'apple',
  'bamboo',
  'makiwara',
];
const HAZARD_KINDS: TargetKind[] = ['bomb', 'omamori'];

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Exact line-segment vs circle intersection for fast swipe reliability */
export function segmentIntersectsCircle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  cx: number,
  cy: number,
  r: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 0.0001) {
    const px = cx - x1;
    const py = cy - y1;
    return px * px + py * py <= r * r;
  }
  const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
  const nearestX = x1 + t * dx;
  const nearestY = y1 + t * dy;
  const distX = cx - nearestX;
  const distY = cy - nearestY;
  return distX * distX + distY * distY <= r * r;
}

export interface SimulationCallbacks {
  onRoundFinished: () => void;
  onHudDirty: () => void;
}

export class GameSimulation {
  public screen: ScreenPhase = 'title';
  public subState: PlaySubState = 'countdown';

  public score = 0;
  public timeLeft = ROUND_DURATION;
  public countdownLeft = COUNTDOWN_DURATION;
  public combo = 0;
  public maxCombo = 0;
  public slicedCount = 0;
  public bestScore = 0;
  public topScores: number[] = [];
  public isNewBest = false;

  public frenzyActive = false;
  public cutInTimer = 0;
  public readonly cutInDuration = 1.9;
  public shakeTimer = 0;
  public shakeIntensity = 0;
  public damageFlash = 0;
  public frenzyFlash = 0;
  public elapsedPlayTime = 0;

  public targets: ActiveTarget[] = [];
  public halves: SlicedHalf[] = [];
  public flyingBananas: FlyingBanana[] = [];
  public particles: Particle[] = [];
  public callouts: FloatingCallout[] = [];
  public bladeTrail: BladePoint[] = [];
  public slashFlashes: SlashFlash[] = [];
  public sakuraPetals: SakuraPetal[] = [];

  public pointerPos = { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 };

  private nextTargetId = 1;
  private spawnTimer = 0;
  private openingStep = 0;
  private wavesSinceSignature = 0;
  private comboDecayTimer = 0;

  // Single-stroke multi-slash tracking
  private strokeHitCount = 0;
  private strokeWindowTimer = 0;
  private strokeCentroidX = 0;
  private strokeCentroidY = 0;
  private strokeBonusAwardedForCount = 0;

  private callbacks: SimulationCallbacks;

  constructor(callbacks: SimulationCallbacks) {
    this.callbacks = callbacks;
    this.initSakuraPetals();
  }

  private initSakuraPetals(): void {
    this.sakuraPetals = [];
    for (let i = 0; i < 24; i++) {
      this.sakuraPetals.push(this.createSakuraPetal(true));
    }
  }

  private createSakuraPetal(randomY: boolean): SakuraPetal {
    return {
      x: randRange(-30, LOGICAL_WIDTH + 30),
      y: randomY ? randRange(-20, LOGICAL_HEIGHT + 20) : randRange(-60, -10),
      vx: randRange(-28, -8),
      vy: randRange(32, 68),
      size: randRange(7, 14),
      rotation: randRange(0, Math.PI * 2),
      vr: randRange(-1.8, 1.8),
      swayPhase: randRange(0, Math.PI * 2),
      swaySpeed: randRange(1.4, 2.8),
      alpha: randRange(0.45, 0.85),
    };
  }

  public startNewRound(): void {
    this.screen = 'playing';
    this.subState = 'countdown';
    this.score = 0;
    this.timeLeft = ROUND_DURATION;
    this.countdownLeft = COUNTDOWN_DURATION;
    this.combo = 0;
    this.maxCombo = 0;
    this.slicedCount = 0;
    this.isNewBest = false;

    this.frenzyActive = false;
    this.cutInTimer = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.damageFlash = 0;
    this.frenzyFlash = 0;
    this.elapsedPlayTime = 0;

    this.targets = [];
    this.halves = [];
    this.flyingBananas = [];
    this.particles = [];
    this.callouts = [];
    this.bladeTrail = [];
    this.slashFlashes = [];

    this.spawnTimer = 0.12;
    this.openingStep = 0;
    this.wavesSinceSignature = 0;
    this.comboDecayTimer = 0;
    this.resetStroke();

    this.callbacks.onHudDirty();
  }

  public returnToTitle(): void {
    this.screen = 'title';
    this.subState = 'countdown';
    this.targets = [];
    this.halves = [];
    this.flyingBananas = [];
    this.particles = [];
    this.callouts = [];
    this.bladeTrail = [];
    this.slashFlashes = [];
    this.frenzyActive = false;
    this.cutInTimer = 0;
    this.callbacks.onHudDirty();
  }

  public pause(): void {
    if (this.screen === 'playing' && this.subState !== 'paused') {
      this.subState = 'paused';
      this.bladeTrail = [];
      this.resetStroke();
      this.callbacks.onHudDirty();
    }
  }

  public resume(): void {
    if (this.screen === 'playing' && this.subState === 'paused') {
      this.subState = this.countdownLeft > 0 ? 'countdown' : 'active';
      this.callbacks.onHudDirty();
    }
  }

  public beginStroke(x: number, y: number): void {
    this.pointerPos.x = x;
    this.pointerPos.y = y;
    this.resetStroke();
    this.addBladePoint(x, y);
  }

  public endStroke(): void {
    this.resetStroke();
  }

  private resetStroke(): void {
    this.strokeHitCount = 0;
    this.strokeWindowTimer = 0;
    this.strokeBonusAwardedForCount = 0;
  }

  public addBladePoint(x: number, y: number): void {
    this.bladeTrail.push({
      x,
      y,
      age: 0,
      maxAge: 0.18,
    });
    if (this.bladeTrail.length > 36) {
      this.bladeTrail.shift();
    }
  }

  /** Called on pointermove while dragging */
  public handleSwipeSegment(x1: number, y1: number, x2: number, y2: number): void {
    this.pointerPos.x = x2;
    this.pointerPos.y = y2;
    this.addBladePoint(x2, y2);

    if (this.screen !== 'playing' || this.subState !== 'active') return;

    const dx = x2 - x1;
    const dy = y2 - y1;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 1.5) return;

    const slashAngle = Math.atan2(dy, dx);
    const hitTargets: ActiveTarget[] = [];

    for (const target of this.targets) {
      if (target.sliced) continue;
      // Generous hit radius for snappy mobile swipe feel
      const effectiveRadius = target.hitRadius * (TARGET_CONFIGS[target.kind].isHazard ? 0.92 : 1.12);
      if (segmentIntersectsCircle(x1, y1, x2, y2, target.x, target.y, effectiveRadius)) {
        hitTargets.push(target);
      }
    }

    if (hitTargets.length === 0) return;

    // Sort hits along the swipe direction for crisp visual ordering
    hitTargets.sort((a, b) => {
      const da = (a.x - x1) * dx + (a.y - y1) * dy;
      const db = (b.x - x1) * dx + (b.y - y1) * dy;
      return da - db;
    });

    for (const target of hitTargets) {
      this.sliceTarget(target, slashAngle);
    }

    this.callbacks.onHudDirty();
  }

  private sliceTarget(target: ActiveTarget, slashAngle: number): void {
    target.sliced = true;
    const cfg = TARGET_CONFIGS[target.kind];
    const mult = this.frenzyActive ? 2 : 1;

    // Diagonal slash flash across the sliced target
    const flashLen = Math.max(target.drawWidth, target.drawHeight) * 0.95;
    this.slashFlashes.push({
      x1: target.x - Math.cos(slashAngle) * flashLen,
      y1: target.y - Math.sin(slashAngle) * flashLen,
      x2: target.x + Math.cos(slashAngle) * flashLen,
      y2: target.y + Math.sin(slashAngle) * flashLen,
      life: 0.2,
      maxLife: 0.2,
      color: cfg.isHazard ? '#ff595e' : this.frenzyActive ? '#ffe680' : '#ffffff',
    });

    if (cfg.isHazard) {
      this.score = Math.max(0, this.score + cfg.points);
      this.combo = 0;
      this.comboDecayTimer = 0;
      this.resetStroke();

      this.shakeTimer = 0.3;
      this.shakeIntensity = 12;
      this.damageFlash = 0.42;

      this.spawnHazardBurst(target.x, target.y, cfg.particleColors);
      this.callouts.push({
        x: clamp(target.x, 85, LOGICAL_WIDTH - 85),
        y: clamp(target.y - 16, 120, LOGICAL_HEIGHT - 120),
        vy: -75,
        text: `${cfg.points}`,
        subText: target.kind === 'bomb' ? '爆弾！連斬解除' : 'お守り！連斬解除',
        color: '#ff7582',
        strokeColor: '#240509',
        fontSize: 32,
        life: 0.95,
        maxLife: 0.95,
        scale: 1.15,
      });
      return;
    }

    // Valid target sliced!
    this.slicedCount += 1;
    this.combo += 1;
    this.comboDecayTimer = 3.2;
    if (this.combo > this.maxCombo) {
      this.maxCombo = this.combo;
    }

    const gained = cfg.points * mult;
    this.score += gained;

    // Single-stroke multi-slash tracking
    this.strokeHitCount += 1;
    this.strokeWindowTimer = 0.2;
    this.strokeCentroidX =
      this.strokeHitCount === 1
        ? target.x
        : (this.strokeCentroidX * (this.strokeHitCount - 1) + target.x) / this.strokeHitCount;
    this.strokeCentroidY =
      this.strokeHitCount === 1
        ? target.y
        : (this.strokeCentroidY * (this.strokeHitCount - 1) + target.y) / this.strokeHitCount;

    if (this.strokeHitCount >= 2 && this.strokeHitCount > this.strokeBonusAwardedForCount) {
      const bonus = 80 * (this.strokeHitCount - 1) * mult;
      this.score += bonus;
      this.strokeBonusAwardedForCount = this.strokeHitCount;

      this.callouts.push({
        x: clamp(this.strokeCentroidX, 110, LOGICAL_WIDTH - 110),
        y: clamp(this.strokeCentroidY - 48, 130, LOGICAL_HEIGHT - 160),
        vy: -65,
        text: `${this.strokeHitCount}連斬！`,
        subText: `+${bonus}`,
        color: '#ffe680',
        strokeColor: '#3a1400',
        fontSize: Math.min(46, 30 + this.strokeHitCount * 3),
        life: 1.0,
        maxLife: 1.0,
        scale: 1.25,
      });
    }

    // Score popup at target location
    this.callouts.push({
      x: clamp(target.x, 70, LOGICAL_WIDTH - 70),
      y: clamp(target.y - 10, 120, LOGICAL_HEIGHT - 100),
      vy: -85,
      text: `+${gained}`,
      color: cfg.points >= 200 ? '#ffe680' : '#ffffff',
      strokeColor: '#091020',
      fontSize: cfg.points >= 200 ? 30 : 24,
      life: 0.72,
      maxLife: 0.72,
      scale: 1.0,
    });

    // Split visual feedback
    if (target.kind === 'banana_bunch') {
      this.spawnBananaBurst(target);
    } else {
      this.spawnSplitHalves(target, slashAngle);
    }
    this.spawnHitParticles(target, slashAngle);
  }

  private spawnSplitHalves(target: ActiveTarget, slashAngle: number): void {
    const localCutAngle = slashAngle - target.rotation;
    const normalAngle = slashAngle + Math.PI / 2;
    const sepSpeed = randRange(125, 185);
    const nx = Math.cos(normalAngle);
    const ny = Math.sin(normalAngle);

    for (const side of [-1, 1] as const) {
      this.halves.push({
        kind: target.kind,
        x: target.x + nx * side * 8,
        y: target.y + ny * side * 8,
        vx: target.vx * 0.7 + nx * side * sepSpeed,
        vy: Math.min(target.vy * 0.65, -80) + ny * side * sepSpeed * 0.75 - 40,
        rotation: target.rotation,
        vr: target.vr + side * randRange(3.2, 5.8),
        drawWidth: target.drawWidth,
        drawHeight: target.drawHeight,
        localCutAngle,
        side,
        alpha: 1,
        life: 1.4,
        maxLife: 1.4,
      });
    }
  }

  private spawnBananaBurst(target: ActiveTarget): void {
    // 5 individual curved bananas burst outward from the bunch!
    const count = 5;
    for (let i = 0; i < count; i++) {
      const fanAngle = -Math.PI * 0.85 + (i / (count - 1)) * Math.PI * 0.7 + randRange(-0.15, 0.15);
      const speed = randRange(210, 360);
      this.flyingBananas.push({
        x: target.x + randRange(-14, 14),
        y: target.y + randRange(-12, 12),
        vx: target.vx * 0.35 + Math.cos(fanAngle) * speed,
        vy: Math.min(target.vy * 0.4, -100) + Math.sin(fanAngle) * speed - 90,
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-9, 9),
        scale: randRange(0.32, 0.4),
        alpha: 1,
        life: 1.45,
        maxLife: 1.45,
      });
    }
  }

  private spawnHitParticles(target: ActiveTarget, slashAngle: number): void {
    const cfg = TARGET_CONFIGS[target.kind];
    const count = cfg.particleStyle === 'banana' ? 16 : 20;

    // Expanding slash ring
    this.particles.push({
      x: target.x,
      y: target.y,
      vx: 0,
      vy: 0,
      size: target.hitRadius * 0.7,
      color: this.frenzyActive ? '#ffe680' : '#ffd1e6',
      alpha: 0.9,
      life: 0.24,
      maxLife: 0.24,
      rotation: 0,
      vr: 0,
      shape: 'ring',
      gravity: 0,
    });

    for (let i = 0; i < count; i++) {
      const spread = randRange(-Math.PI, Math.PI);
      const alongSlash = Math.random() < 0.45 ? slashAngle + randRange(-0.45, 0.45) : spread;
      const speed = randRange(120, 440);
      const color = cfg.particleColors[i % cfg.particleColors.length];
      const shape: Particle['shape'] =
        cfg.particleStyle === 'wood' || cfg.particleStyle === 'straw'
          ? 'splinter'
          : cfg.particleStyle === 'banana'
            ? i % 2 === 0
              ? 'spark'
              : 'drop'
            : 'drop';

      this.particles.push({
        x: target.x + randRange(-10, 10),
        y: target.y + randRange(-10, 10),
        vx: Math.cos(alongSlash) * speed,
        vy: Math.sin(alongSlash) * speed - randRange(40, 140),
        size: shape === 'splinter' ? randRange(9, 18) : randRange(4, 10),
        color,
        alpha: 1,
        life: randRange(0.38, 0.72),
        maxLife: 0.72,
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-12, 12),
        shape,
        gravity: shape === 'spark' ? 240 : 680,
      });
    }
  }

  private spawnHazardBurst(x: number, y: number, colors: string[]): void {
    this.particles.push({
      x,
      y,
      vx: 0,
      vy: 0,
      size: 46,
      color: '#ff4d5a',
      alpha: 1,
      life: 0.3,
      maxLife: 0.3,
      rotation: 0,
      vr: 0,
      shape: 'ring',
      gravity: 0,
    });

    for (let i = 0; i < 26; i++) {
      const ang = randRange(0, Math.PI * 2);
      const spd = randRange(140, 480);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        size: randRange(5, 13),
        color: colors[i % colors.length],
        alpha: 1,
        life: randRange(0.4, 0.78),
        maxLife: 0.78,
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-10, 10),
        shape: i % 3 === 0 ? 'spark' : 'drop',
        gravity: 460,
      });
    }
  }

  public update(dt: number): void {
    const safeDt = Math.min(Math.max(dt, 0), 0.05);

    // Always animate drifting sakura petals
    this.updateSakuraPetals(safeDt);

    if (this.screen !== 'playing' || this.subState === 'paused') {
      return;
    }

    // Update blade trail
    for (let i = this.bladeTrail.length - 1; i >= 0; i--) {
      this.bladeTrail[i].age += safeDt;
      if (this.bladeTrail[i].age >= this.bladeTrail[i].maxAge) {
        this.bladeTrail.splice(i, 1);
      }
    }

    if (this.subState === 'countdown') {
      this.countdownLeft -= safeDt;
      if (this.countdownLeft <= 0) {
        this.countdownLeft = 0;
        this.subState = 'active';
        this.callbacks.onHudDirty();
      }
      return;
    }

    // Active gameplay
    this.elapsedPlayTime += safeDt;
    this.timeLeft = Math.max(0, this.timeLeft - safeDt);

    // Trigger 『大乱舞』 at 10 seconds remaining WITHOUT stopping time or input!
    if (!this.frenzyActive && this.timeLeft <= FRENZY_START_REMAINING && this.timeLeft > 0) {
      this.frenzyActive = true;
      this.cutInTimer = this.cutInDuration;
      this.frenzyFlash = 0.55;
      this.spawnTimer = Math.min(this.spawnTimer, 0.15);
      this.callbacks.onHudDirty();
    }

    if (this.cutInTimer > 0) {
      this.cutInTimer = Math.max(0, this.cutInTimer - safeDt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - safeDt * 1.4);
    }
    if (this.frenzyFlash > 0) {
      this.frenzyFlash = Math.max(0, this.frenzyFlash - safeDt * 1.2);
    }

    // Stroke multi-hit window
    if (this.strokeWindowTimer > 0) {
      this.strokeWindowTimer -= safeDt;
      if (this.strokeWindowTimer <= 0) {
        this.resetStroke();
      }
    }

    // Combo decay timer
    if (this.combo > 0 && this.comboDecayTimer > 0) {
      this.comboDecayTimer -= safeDt;
      if (this.comboDecayTimer <= 0) {
        this.combo = 0;
        this.callbacks.onHudDirty();
      }
    }

    // Spawning waves
    if (this.timeLeft > 0.6) {
      this.spawnTimer -= safeDt;
      if (this.spawnTimer <= 0) {
        this.spawnWave();
      }
    }

    // Update targets
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      if (t.sliced) {
        this.targets.splice(i, 1);
        continue;
      }
      t.x += t.vx * safeDt;
      t.y += t.vy * safeDt;
      t.vy += GRAVITY * safeDt;
      t.rotation += t.vr * safeDt;

      // Remove once fallen off screen
      if (t.y > LOGICAL_HEIGHT + 160 || t.x < -180 || t.x > LOGICAL_WIDTH + 180) {
        this.targets.splice(i, 1);
      }
    }

    // Update sliced halves
    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.x += h.vx * safeDt;
      h.y += h.vy * safeDt;
      h.vy += GRAVITY * 1.05 * safeDt;
      h.rotation += h.vr * safeDt;
      h.life -= safeDt;
      h.alpha = clamp(h.life / (h.maxLife * 0.45), 0, 1);
      if (h.life <= 0 || h.y > LOGICAL_HEIGHT + 180) {
        this.halves.splice(i, 1);
      }
    }

    // Update bursting individual bananas
    for (let i = this.flyingBananas.length - 1; i >= 0; i--) {
      const b = this.flyingBananas[i];
      b.x += b.vx * safeDt;
      b.y += b.vy * safeDt;
      b.vy += GRAVITY * 1.05 * safeDt;
      b.rotation += b.vr * safeDt;
      b.life -= safeDt;
      b.alpha = clamp(b.life / (b.maxLife * 0.4), 0, 1);
      if (b.life <= 0 || b.y > LOGICAL_HEIGHT + 160) {
        this.flyingBananas.splice(i, 1);
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * safeDt;
      p.y += p.vy * safeDt;
      p.vy += p.gravity * safeDt;
      p.rotation += p.vr * safeDt;
      p.life -= safeDt;
      p.alpha = clamp(p.life / p.maxLife, 0, 1);
      if (p.shape === 'ring') {
        p.size += 280 * safeDt;
      }
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // Update slash flashes
    for (let i = this.slashFlashes.length - 1; i >= 0; i--) {
      this.slashFlashes[i].life -= safeDt;
      if (this.slashFlashes[i].life <= 0) {
        this.slashFlashes.splice(i, 1);
      }
    }

    // Update callouts
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.y += c.vy * safeDt;
      c.vy *= 0.94;
      c.life -= safeDt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
      }
    }

    // Round end check
    if (this.timeLeft <= 0) {
      this.screen = 'gameover';
      this.bladeTrail = [];
      this.resetStroke();
      this.callbacks.onRoundFinished();
    }
  }

  private updateSakuraPetals(dt: number): void {
    const speedBoost = this.frenzyActive ? 1.8 : 1.0;
    for (const p of this.sakuraPetals) {
      p.swayPhase += p.swaySpeed * dt * speedBoost;
      p.x += (p.vx + Math.sin(p.swayPhase) * 24) * dt * speedBoost;
      p.y += p.vy * dt * speedBoost;
      p.rotation += p.vr * dt * speedBoost;

      if (p.y > LOGICAL_HEIGHT + 30 || p.x < -50) {
        const fresh = this.createSakuraPetal(false);
        p.x = randRange(0, LOGICAL_WIDTH + 80);
        p.y = fresh.y;
        p.vx = fresh.vx;
        p.vy = fresh.vy;
        p.size = fresh.size;
      }
    }
  }

  private spawnWave(): void {
    // Guaranteed pineapple & banana bunch repeatedly from the first 5 seconds!
    if (this.openingStep === 0) {
      this.openingStep = 1;
      this.launchTarget('pineapple', 'bottom', 0.36);
      this.launchTarget('apple', 'bottom', 0.66);
      this.spawnTimer = 1.45;
      return;
    }
    if (this.openingStep === 1) {
      this.openingStep = 2;
      this.launchTarget('banana_bunch', 'left', 0.45);
      this.launchTarget('watermelon', 'right', 0.55);
      this.spawnTimer = 1.45;
      return;
    }
    if (this.openingStep === 2) {
      this.openingStep = 3;
      this.launchTarget('pineapple', 'bottom', 0.28);
      this.launchTarget('banana_bunch', 'bottom', 0.54);
      this.launchTarget('bamboo', 'right', 0.72);
      this.spawnTimer = 1.5;
      return;
    }

    // Final 10 seconds: 『大乱舞』 — massive fruit storm, 2x score, zero hazards!
    if (this.frenzyActive) {
      const count = Math.random() < 0.5 ? 4 : 5;
      const edges: Array<'bottom' | 'left' | 'right'> = ['bottom', 'left', 'right'];
      for (let i = 0; i < count; i++) {
        const kind =
          i === 0
            ? Math.random() < 0.5
              ? 'pineapple'
              : 'banana_bunch'
            : FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)];
        const edge = edges[Math.floor(Math.random() * edges.length)];
        const lane = (i + 0.5) / count;
        this.launchTarget(kind, edge, lane);
      }
      this.spawnTimer = randRange(0.58, 0.78);
      return;
    }

    // Progressive pacing from elapsed 5s -> 50s
    const progress = clamp((this.elapsedPlayTime - 5) / 45, 0, 1);
    const minCount = progress < 0.35 ? 2 : progress < 0.72 ? 3 : 4;
    const maxCount = progress < 0.35 ? 3 : progress < 0.72 ? 4 : 5;
    const totalCount = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));

    // Decide hazards (none in early safe phase < 7s, gradual ramp after)
    let hazardCount = 0;
    if (this.elapsedPlayTime > 7) {
      const hazardChance = 0.18 + progress * 0.26;
      if (Math.random() < hazardChance) {
        hazardCount = 1;
        if (progress > 0.65 && totalCount >= 4 && Math.random() < 0.25) {
          hazardCount = 2;
        }
      }
    }

    const fruitCount = Math.max(2, totalCount - hazardCount);
    const kinds: TargetKind[] = [];

    // Ensure pineapple & banana bunch keep appearing frequently!
    this.wavesSinceSignature += 1;
    let hasSignature = false;
    if (this.wavesSinceSignature >= 2 || Math.random() < 0.55) {
      kinds.push(Math.random() < 0.5 ? 'pineapple' : 'banana_bunch');
      hasSignature = true;
      this.wavesSinceSignature = 0;
    }

    while (kinds.length < fruitCount) {
      const k = this.pickWeightedFruit();
      if (k === 'pineapple' || k === 'banana_bunch') hasSignature = true;
      kinds.push(k);
    }
    if (hasSignature) this.wavesSinceSignature = 0;

    for (let h = 0; h < hazardCount; h++) {
      kinds.push(HAZARD_KINDS[Math.floor(Math.random() * HAZARD_KINDS.length)]);
    }

    // Shuffle launch order
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = kinds[i];
      kinds[i] = kinds[j];
      kinds[j] = tmp;
    }

    for (let i = 0; i < kinds.length; i++) {
      const lane = (i + 0.5) / kinds.length;
      const roll = Math.random();
      const edge: 'bottom' | 'left' | 'right' =
        roll < 0.58 ? 'bottom' : roll < 0.79 ? 'left' : 'right';
      this.launchTarget(kinds[i], edge, lane);
    }

    this.spawnTimer = randRange(1.52 - progress * 0.52, 1.85 - progress * 0.55);
  }

  private pickWeightedFruit(): TargetKind {
    const r = Math.random();
    if (r < 0.22) return 'pineapple';
    if (r < 0.44) return 'banana_bunch';
    if (r < 0.59) return 'watermelon';
    if (r < 0.74) return 'apple';
    if (r < 0.87) return 'bamboo';
    return 'makiwara';
  }

  private launchTarget(kind: TargetKind, edge: 'bottom' | 'left' | 'right', laneRatio: number): void {
    const cfg = TARGET_CONFIGS[kind];
    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;

    if (edge === 'bottom') {
      x = clamp(70 + laneRatio * (LOGICAL_WIDTH - 140) + randRange(-32, 32), 68, LOGICAL_WIDTH - 68);
      y = LOGICAL_HEIGHT + 75;
      // Aim peak around y = 165..340 inside the screen
      const peakY = randRange(170, 340);
      const rise = y - peakY;
      vy = -Math.sqrt(2 * GRAVITY * rise);
      const targetPeakX = randRange(115, LOGICAL_WIDTH - 115);
      const timeToPeak = -vy / GRAVITY;
      vx = clamp((targetPeakX - x) / timeToPeak, -230, 230);
    } else if (edge === 'left') {
      x = -65;
      y = randRange(LOGICAL_HEIGHT * 0.46, LOGICAL_HEIGHT * 0.74);
      const peakY = randRange(175, Math.min(y - 140, 380));
      const rise = Math.max(120, y - peakY);
      vy = -Math.sqrt(2 * GRAVITY * rise);
      vx = randRange(230, 355);
    } else {
      x = LOGICAL_WIDTH + 65;
      y = randRange(LOGICAL_HEIGHT * 0.46, LOGICAL_HEIGHT * 0.74);
      const peakY = randRange(175, Math.min(y - 140, 380));
      const rise = Math.max(120, y - peakY);
      vy = -Math.sqrt(2 * GRAVITY * rise);
      vx = -randRange(230, 355);
    }

    this.targets.push({
      id: this.nextTargetId++,
      kind,
      x,
      y,
      vx,
      vy,
      rotation: randRange(-0.4, 0.4),
      vr: randRange(-3.4, 3.4) || 1.6,
      hitRadius: cfg.hitRadius,
      drawWidth: cfg.drawWidth,
      drawHeight: cfg.drawHeight,
      sliced: false,
      spawnTime: this.elapsedPlayTime,
    });
  }

  /** Deterministic test helper to slice all active non-hazard targets */
  public slashAllActiveForTest(): number {
    let count = 0;
    for (const t of this.targets) {
      if (!t.sliced && !TARGET_CONFIGS[t.kind].isHazard) {
        this.sliceTarget(t, -Math.PI / 5);
        count++;
      }
    }
    this.callbacks.onHudDirty();
    return count;
  }
}
