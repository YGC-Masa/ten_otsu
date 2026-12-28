import * as THREE from 'three';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { SfxEngine } from './audio';
import { EnemyManager, type EnemyEntity } from './enemies';
import { InputManager } from './input';
import { MAX_BARREL_PITCH, PlayerTank } from './playerTank';
import { warmupShaders } from './shaderWarmup';
import { createGameTextures, type GameTextures } from './textures';
import type {
  BossPartName,
  EnemyKind,
  GameScreen,
  GameStateSnapshot,
  RunStats,
  SaveData,
  WeaponTier,
} from './types';
import { VoxelDestructionSystem } from './voxelDestruction';
import { WeaponSystem } from './weapons';
import { ARENA_RADIUS, ForestWorld } from './world';

const DEFAULT_SAVE: SaveData = {
  schemaVersion: 1,
  bestScore: 0,
  unlockedLostForest: false,
};

const TOTAL_WAVES = 5;

interface WaveSpawnGroup {
  kind: EnemyKind;
  count: number;
  minR: number;
  maxR: number;
}

const WAVE_CONFIGS: Record<number, { groups: WaveSpawnGroup[]; toast: string; warn: boolean }> = {
  1: {
    groups: [
      { kind: 'logging_tank', count: 3, minR: 52, maxR: 78 },
      { kind: 'armored_car', count: 4, minR: 44, maxR: 68 },
    ],
    toast: 'WAVE 1 開始！戦車と装甲車を撃退せよ！',
    warn: false,
  },
  2: {
    groups: [
      { kind: 'logging_tank', count: 3, minR: 56, maxR: 84 },
      { kind: 'helicopter', count: 4, minR: 46, maxR: 74 },
    ],
    toast: 'WAVE 2 襲来！戦車と攻撃ヘリ出現！',
    warn: false,
  },
  3: {
    groups: [{ kind: 'ufo', count: 5, minR: 50, maxR: 82 }],
    toast: 'WAVE 3 襲来！円盤型UFOの予告線レーザーに注意！',
    warn: true,
  },
  4: {
    groups: [
      { kind: 'logging_tank', count: 3, minR: 58, maxR: 88 },
      { kind: 'armored_car', count: 3, minR: 48, maxR: 78 },
      { kind: 'helicopter', count: 2, minR: 52, maxR: 80 },
      { kind: 'ufo', count: 3, minR: 54, maxR: 86 },
    ],
    toast: 'WAVE 4 襲来！地上部隊＆UFO混成軍！',
    warn: true,
  },
  5: {
    groups: [
      { kind: 'boss_corp', count: 1, minR: 68, maxR: 68 },
      { kind: 'ufo', count: 4, minR: 52, maxR: 82 },
    ],
    toast: 'FINAL WAVE！巨大二足ロボ『森林開発株式会社』＋護衛UFO出現！',
    warn: true,
  },
};

const TOTAL_RUN_ENEMIES = Object.values(WAVE_CONFIGS).reduce(
  (sum, cfg) => sum + cfg.groups.reduce((gSum, g) => gSum + g.count, 0),
  0,
);

const WEAPON_LABELS: Record<WeaponTier, { name: string; tag: string }> = {
  shimeji: { name: 'しめじ速射', tag: 'Lv.1' },
  eringi: { name: 'エリンギ貫通', tag: 'Lv.2' },
  matsutake: { name: '松茸大爆発', tag: 'Lv.3' },
  giant_matsutake: { name: '巨大松茸砲', tag: 'MAX!' },
};

const RESULT_MOE_QUOTE = '多少の犠牲は。。。やむを得ません！';

export class ForestPanzerGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private timer = new THREE.Timer();

  private sfx: SfxEngine;
  private input: InputManager;
  private textures!: GameTextures;
  private world!: ForestWorld;
  private destruction!: VoxelDestructionSystem;
  private tank!: PlayerTank;
  private enemies!: EnemyManager;
  private weapons!: WeaponSystem;

  private screen: GameScreen = 'title';
  private paused = false;
  private ready = false;
  private rafId = 0;

  // Run state
  private score = 0;
  private wave = 1;
  private totalEnemiesInRun = TOTAL_RUN_ENEMIES;
  private defeatedEnemies = 0;
  private mushroomsConsumed = 0;
  private spore = 0;
  private weaponTier: WeaponTier = 'shimeji';
  private maxModeTimer = 0;
  private victory = false;
  private lostForestAchievement = false;
  private saveData: SaveData = { ...DEFAULT_SAVE };

  // Timers & feedback
  private countdownTimer = 0;
  private lastCountdownStep = -1;
  private fireCooldown = 0;
  private enokiCooldown = 0;
  private bombCooldown = 0;
  private cameraShake = 0;
  private toastTimer = 0;
  private cutinTimer = 0;
  private misfireToastCooldown = 0;

  // Title comedy loop
  private titleTimer = 0;
  private titlePhase = 0;

  // Camera smooth state
  private camPos = new THREE.Vector3(7.5, 4.4, -7.2);
  private camLook = new THREE.Vector3(0, 1.8, 0.5);

  // Aim assist & Manual Lock-On (ground + air!)
  private lockedTarget: EnemyEntity | null = null;
  private manualLockTarget: EnemyEntity | null = null;
  private indicatorPool: HTMLDivElement[] = [];

  // DOM refs
  private elTitle = document.getElementById('title-screen')!;
  private elTitleSpeech = document.getElementById('title-speech')!;
  private elTitleBoom = document.getElementById('title-boom-sfx')!;
  private elTitleMoeImg = document.getElementById('title-moe-img')!;
  private elTitleBest = document.getElementById('title-best-score')!;
  private elBtnStart = document.getElementById('btn-start')!;
  private elCountdown = document.getElementById('countdown-overlay')!;
  private elCountdownText = document.getElementById('countdown-text')!;
  private elHud = document.getElementById('hud')!;
  private elHpText = document.getElementById('hp-text')!;
  private elHpFill = document.getElementById('hp-fill')!;
  private elForestText = document.getElementById('forest-text')!;
  private elForestFill = document.getElementById('forest-fill')!;
  private elWaveLabel = document.getElementById('wave-label')!;
  private elEnemyCount = document.getElementById('enemy-count-label')!;
  private elScoreVal = document.getElementById('score-val')!;
  private elBtnMute = document.getElementById('btn-mute')!;
  private elWeaponLabel = document.getElementById('weapon-label')!;
  private elWeaponTag = document.getElementById('weapon-tier-tag')!;
  private elSporeFill = document.getElementById('spore-fill')!;
  private elBombStatus = document.getElementById('bomb-status')!;
  private elElevationLabel = document.getElementById('elevation-label')!;
  private elBossBarWrap = document.getElementById('boss-bar-wrap')!;
  private elBossHpFill = document.getElementById('boss-hp-fill')!;
  private elBossPartLeft = document.getElementById('boss-part-left')!;
  private elBossPartRight = document.getElementById('boss-part-right')!;
  private elBossPartLegs = document.getElementById('boss-part-legs')!;
  private elBossPartCore = document.getElementById('boss-part-core')!;
  private elToast = document.getElementById('toast-banner')!;
  private elReticle = document.getElementById('reticle')!;
  private elReticleAngle = document.getElementById('reticle-angle')!;
  private elLockOnMarker = document.getElementById('lockon-marker')!;
  private elLockOnBtn = document.getElementById('btn-lockon')!;
  private elLockOnLabel = document.getElementById('btn-lockon-label')!;
  private elIndicators = document.getElementById('enemy-indicators')!;
  private elCutin = document.getElementById('cutin-overlay')!;
  private elResult = document.getElementById('result-screen')!;
  private elResTitle = document.getElementById('result-title')!;
  private elResMoeQuote = document.getElementById('result-moe-quote')!;
  private elResDefeat = document.getElementById('res-defeat-rate')!;
  private elResForest = document.getElementById('res-forest-rate')!;
  private elResMushrooms = document.getElementById('res-mushrooms')!;
  private elResBonus = document.getElementById('res-forest-bonus')!;
  private elResScore = document.getElementById('res-score')!;
  private elResBest = document.getElementById('res-best')!;
  private elAchievementBox = document.getElementById('achievement-box')!;
  private elBtnRetry = document.getElementById('btn-retry')!;
  private elBtnToTitle = document.getElementById('btn-to-title')!;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.sfx = new SfxEngine();
    this.input = new InputManager(() => this.sfx.unlock());

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.4, 480);

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.sfx.suspend();
      } else {
        this.sfx.resume();
      }
    });

    this.bindUiEvents();
  }

  public async init(): Promise<void> {
    this.textures = await createGameTextures();
    this.destruction = new VoxelDestructionSystem(this.scene, this.textures);
    this.world = new ForestWorld(this.scene, this.textures);
    this.tank = new PlayerTank(this.scene, this.textures);
    this.enemies = new EnemyManager(this.scene, this.textures);
    this.weapons = new WeaponSystem(this.scene);

    // Load persistent best score
    try {
      const loaded = await loadState<SaveData>('moe_panzer_save', DEFAULT_SAVE);
      this.saveData = {
        ...DEFAULT_SAVE,
        ...loaded,
        bestScore: Number.isFinite(loaded?.bestScore) ? loaded.bestScore : 0,
      };
    } catch {
      this.saveData = { ...DEFAULT_SAVE };
    }
    this.elTitleBest.textContent = `ベストスコア: ${this.saveData.bestScore.toLocaleString()}`;
    this.updateMuteLabel();

    this.setupTitleScene();

    await warmupShaders(this.renderer, this.scene, this.camera);
    this.ready = true;
    this.elBtnStart.setAttribute('data-gate', 'ready');

    this.registerWindowHandle();
    this.startLoop();
  }

  private bindUiEvents(): void {
    this.elBtnStart.addEventListener('click', () => {
      if (!this.ready) return;
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.startRun();
    });

    this.elBtnRetry.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.startRun();
    });

    this.elBtnToTitle.addEventListener('click', () => {
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.returnToTitle();
    });

    this.elBtnMute.addEventListener('click', () => {
      this.sfx.toggleMute();
      this.updateMuteLabel();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' && this.screen === 'title' && this.ready) {
        this.sfx.unlock();
        this.sfx.playUiClick();
        this.startRun();
      }
    });
  }

  private updateMuteLabel(): void {
    this.elBtnMute.textContent = this.sfx.isMuted() ? '効果音 OFF' : '効果音 ON';
  }

  private handleResize = (): void => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 66 : 56;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };

  private setupTitleScene(): void {
    this.screen = 'title';
    this.tank.reset();
    this.tank.hullYaw = 0.85;
    this.tank.turretYaw = 0.42;
    this.tank.barrelPitch = 0;
    this.tank.syncVisuals(0, 0, 0);

    this.world.restoreTitleTrees();
    this.enemies.clear();
    this.weapons.clear();
    this.destruction.clearAll();
    this.clearManualLock();
    this.input.clearQueuedActions();

    this.titleTimer = 0;
    this.titlePhase = 0;
    this.elTitleSpeech.textContent = '『我々は森を守りたいのです！』';
    this.elTitleBoom.classList.remove('show');

    this.elTitle.classList.remove('hidden');
    this.elCountdown.classList.add('hidden');
    this.elHud.classList.add('hidden');
    this.elResult.classList.add('hidden');
    this.input.setTouchVisible(false);

    this.camPos.set(-6.4, 3.35, -5.6);
    this.camLook.set(0.3, 1.5, 1.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  public returnToTitle(): void {
    this.world.populateForest();
    this.setupTitleScene();
  }

  public startRun(): void {
    this.world.populateForest();
    this.destruction.clearAll();
    this.enemies.clear();
    this.weapons.clear();
    this.tank.reset();
    this.clearManualLock();
    this.input.clearQueuedActions();

    this.score = 0;
    this.wave = 1;
    this.totalEnemiesInRun = TOTAL_RUN_ENEMIES;
    this.defeatedEnemies = 0;
    this.mushroomsConsumed = 0;
    this.spore = 0;
    this.weaponTier = 'shimeji';
    this.maxModeTimer = 0;
    this.victory = false;
    this.lostForestAchievement = false;
    this.fireCooldown = 0;
    this.enokiCooldown = 0;
    this.bombCooldown = 0;
    this.cutinTimer = 0;
    this.elCutin.classList.remove('active');
    this.elBossBarWrap.classList.add('hidden');

    this.screen = 'countdown';
    this.countdownTimer = 3.2;
    this.lastCountdownStep = -1;

    this.elTitle.classList.add('hidden');
    this.elResult.classList.add('hidden');
    this.elHud.classList.remove('hidden');
    this.elCountdown.classList.remove('hidden');
    this.elReticle.classList.add('hidden');
    this.input.setTouchVisible(true);

    this.spawnWave(1, false);
    this.updateHud();
  }

  private spawnWave(waveNum: number, showWaveToast = true): void {
    this.wave = waveNum;
    const cfg = WAVE_CONFIGS[waveNum];
    if (!cfg) return;

    for (const grp of cfg.groups) {
      if (grp.kind === 'boss_corp') {
        // Place giant bipedal boss prominently ahead of the player
        const ang = this.tank.turretYaw;
        const bx = THREE.MathUtils.clamp(this.tank.position.x - Math.sin(ang) * grp.minR, -ARENA_RADIUS + 18, ARENA_RADIUS - 18);
        const bz = THREE.MathUtils.clamp(this.tank.position.z - Math.cos(ang) * grp.minR, -ARENA_RADIUS + 18, ARENA_RADIUS - 18);
        this.enemies.spawnEnemy('boss_corp', bx, bz);
      } else {
        for (let i = 0; i < grp.count; i++) {
          const ang = (i / grp.count) * Math.PI * 2 + Math.random() * 0.65;
          const r = grp.minR + Math.random() * (grp.maxR - grp.minR);
          const ex = Math.cos(ang) * r;
          const ez = Math.sin(ang) * r;
          this.enemies.spawnEnemy(grp.kind, ex, ez);
        }
      }
    }

    if (showWaveToast) {
      this.showToast(cfg.toast, cfg.warn);
    }
  }

  private showToast(msg: string, isWarn: boolean): void {
    this.elToast.textContent = msg;
    this.elToast.classList.toggle('warn', isWarn);
    this.elToast.classList.add('show');
    this.toastTimer = 2.6;
  }

  private triggerMaxCutin(): void {
    this.weaponTier = 'giant_matsutake';
    this.maxModeTimer = 10.5;
    this.tank.setWeaponTierVisual('giant_matsutake');
    this.sfx.playEvolution(true);
    this.elCutin.classList.add('active');
    this.cutinTimer = 2.3;
    this.cameraShake = Math.max(this.cameraShake, 0.55);
  }

  private addSpore(amount: number): void {
    if (this.weaponTier === 'giant_matsutake') return;
    const prevTier = this.weaponTier;
    this.spore = Math.min(100, this.spore + amount);

    if (this.spore >= 100) {
      this.triggerMaxCutin();
      return;
    }

    let nextTier: WeaponTier = 'shimeji';
    if (this.spore >= 66) nextTier = 'matsutake';
    else if (this.spore >= 33) nextTier = 'eringi';

    if (nextTier !== prevTier) {
      this.weaponTier = nextTier;
      this.tank.setWeaponTierVisual(nextTier);
      this.sfx.playEvolution(false);
      this.showToast(`主砲進化！『${WEAPON_LABELS[nextTier].name}』！`, false);
    }
  }

  private startLoop(): void {
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      if (this.paused) return;
      this.timer.update(now);
      const dt = Math.min(0.05, Math.max(0.001, this.timer.getDelta()));
      this.step(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public step(dt: number): void {
    if (!this.ready) return;

    this.destruction.update(dt);
    this.world.update(dt, this.tank.position);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elToast.classList.remove('show');
    }
    if (this.cutinTimer > 0) {
      this.cutinTimer -= dt;
      if (this.cutinTimer <= 0) this.elCutin.classList.remove('active');
    }
    if (this.misfireToastCooldown > 0) this.misfireToastCooldown -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);

    if (this.screen === 'title') {
      this.updateTitleComedy(dt);
      return;
    }

    if (this.screen === 'countdown') {
      this.input.clearQueuedActions();
      this.updateCountdown(dt);
      this.updateChaseCamera(dt);
      this.updateReticlePosition();
      return;
    }

    if (this.screen === 'playing') {
      this.updateGameplay(dt);
      this.updateChaseCamera(dt);
      this.updateReticlePosition();
      this.updateHud();
      this.updateLockOnMarker();
      this.updateOffscreenIndicators();
    } else if (this.screen === 'gameover') {
      this.updateChaseCamera(dt);
    }
  }

  private updateTitleComedy(dt: number): void {
    this.titleTimer += dt;
    const sway = Math.sin(this.titleTimer * 0.6) * 0.4;
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.6;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.4;
    this.camera.position.set(-6.4 + sway + shakeX, 3.35 + shakeY, -5.6);
    this.camera.lookAt(0.3, 1.5, 1.1);

    if (this.titlePhase === 0 && this.titleTimer >= 2.2) {
      this.titlePhase = 1;
      this.tank.triggerRecoil(0.55);
      this.cameraShake = 0.7;
      this.elTitleBoom.classList.add('show');
      this.elTitleMoeImg.classList.add('bounce');
      this.sfx.playTitleBoom();
      this.world.explodeTitleTrees(this.destruction, 0);
      this.destruction.spawnShockwave(0, 0.3, 14, 9, 0xffd15c);
    } else if (this.titlePhase === 1 && this.titleTimer >= 3.4) {
      this.titlePhase = 2;
      this.elTitleBoom.classList.remove('show');
      this.elTitleMoeImg.classList.remove('bounce');
      this.elTitleSpeech.textContent = '『あえて！仕方なく！』';
    } else if (this.titlePhase === 2 && this.titleTimer >= 5.5) {
      this.titlePhase = 3;
      this.tank.triggerRecoil(0.6);
      this.cameraShake = 0.85;
      this.elTitleBoom.classList.add('show');
      this.elTitleMoeImg.classList.add('bounce');
      this.sfx.playTitleBoom();
      this.world.explodeTitleTrees(this.destruction, 1);
      this.destruction.spawnShockwave(1, 0.3, 19, 11, 0xff9933);
    } else if (this.titlePhase === 3 && this.titleTimer >= 6.8) {
      this.titlePhase = 4;
      this.elTitleBoom.classList.remove('show');
      this.elTitleMoeImg.classList.remove('bounce');
    } else if (this.titlePhase === 4 && this.titleTimer >= 9.0) {
      this.titlePhase = 0;
      this.titleTimer = 0;
      this.world.restoreTitleTrees();
      this.elTitleSpeech.textContent = '『我々は森を守りたいのです！』';
    }

    this.tank.syncVisuals(dt, 0, 0);
  }

  private updateCountdown(dt: number): void {
    this.countdownTimer -= dt;
    let step = 3;
    if (this.countdownTimer <= 0.45) step = 0;
    else if (this.countdownTimer <= 1.35) step = 1;
    else if (this.countdownTimer <= 2.25) step = 2;

    if (step !== this.lastCountdownStep) {
      this.lastCountdownStep = step;
      const label = step === 0 ? 'GO!' : String(step);
      this.elCountdownText.textContent = label;
      this.elCountdownText.style.animation = 'none';
      void this.elCountdownText.offsetWidth;
      this.elCountdownText.style.animation = 'popCount 0.45s cubic-bezier(0.2, 1.4, 0.4, 1)';
      this.sfx.playCountdown(step === 0);
    }

    if (this.countdownTimer <= 0) {
      this.screen = 'playing';
      this.elCountdown.classList.add('hidden');
      this.elReticle.classList.remove('hidden');
      this.showToast(WAVE_CONFIGS[1].toast, false);
    }
    this.tank.syncVisuals(dt, 0, 0);
  }

  private getEnemyAimPoint(e: EnemyEntity, out: THREE.Vector3): THREE.Vector3 {
    if (e.kind === 'boss_corp' && e.bossParts) {
      return this.enemies.getBossPartWorldCenter(e, 'core', out);
    }
    if (e.isFlying) {
      return out.copy(e.pos);
    }
    return out.set(e.pos.x, e.pos.y + e.height * 0.52, e.pos.z);
  }

  /**
   * Finds the nearest surviving enemy INCLUDING airborne enemies (helicopters & UFOs)!
   */
  private findNearestEnemy(excludeId?: number): EnemyEntity | null {
    let nearest: EnemyEntity | null = null;
    let bestDistSq = Infinity;
    const px = this.tank.position.x;
    const py = 2.2;
    const pz = this.tank.position.z;
    const tmp = new THREE.Vector3();

    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      if (excludeId !== undefined && e.id === excludeId) continue;
      this.getEnemyAimPoint(e, tmp);
      const dx = tmp.x - px;
      const dy = tmp.y - py;
      const dz = tmp.z - pz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearest = e;
      }
    }
    return nearest;
  }

  private syncLockOnButton(): void {
    const active = this.manualLockTarget !== null && this.manualLockTarget.alive;
    this.elLockOnBtn.classList.toggle('active', active);
    this.elLockOnBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
    this.elLockOnLabel.textContent = active ? 'ロック解除' : 'ロックオン';
    if (!active) {
      this.elLockOnMarker.classList.add('hidden');
    }
  }

  private clearManualLock(): void {
    this.manualLockTarget = null;
    this.syncLockOnButton();
  }

  private toggleManualLock(): void {
    if (this.manualLockTarget !== null) {
      this.clearManualLock();
      this.sfx.playUiClick();
      return;
    }
    const target = this.findNearestEnemy();
    if (target) {
      this.manualLockTarget = target;
      this.syncLockOnButton();
      this.sfx.playUiClick();
    } else {
      this.clearManualLock();
    }
  }

  private updateGameplay(dt: number): void {
    const inp = this.input.poll();

    // 0. Lock-On Toggle (button click/tap or L key)
    if (inp.lockOnTogglePressed) {
      this.toggleManualLock();
    }

    // 1. Turret Yaw & Barrel Elevation (0..60°, hold on release; manual yaw or pitch cancels lock-on)
    const turretTurnSpeed = 2.15;
    const pitchSpeed = 1.15; // ~66 deg/s smooth continuous elevation
    const hasManualAim = Math.abs(inp.turretTurn) > 0.01 || Math.abs(inp.barrelPitchInput) > 0.01;

    if (hasManualAim) {
      if (this.manualLockTarget !== null) {
        this.clearManualLock();
      }
      this.tank.turretYaw += inp.turretTurn * turretTurnSpeed * dt;
      this.tank.barrelPitch = THREE.MathUtils.clamp(
        this.tank.barrelPitch + inp.barrelPitchInput * pitchSpeed * dt,
        0,
        MAX_BARREL_PITCH,
      );
    } else if (this.manualLockTarget !== null) {
      if (!this.manualLockTarget.alive) {
        this.manualLockTarget = this.findNearestEnemy();
        this.syncLockOnButton();
      }
      if (this.manualLockTarget) {
        const aimPt = this.getEnemyAimPoint(this.manualLockTarget, new THREE.Vector3());
        const turretOriginY = this.tank.position.y + 2.28;
        const dx = aimPt.x - this.tank.position.x;
        const dy = aimPt.y - turretOriginY;
        const dz = aimPt.z - this.tank.position.z;
        const horizDist = Math.hypot(dx, dz) || 0.01;

        // Smooth Yaw tracking
        const desiredYaw = Math.atan2(-dx, -dz);
        let diffYaw = desiredYaw - this.tank.turretYaw;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        const maxTurn = 6.2 * dt;
        const smoothYaw = diffYaw * (1 - Math.exp(-9.0 * dt));
        this.tank.turretYaw += THREE.MathUtils.clamp(smoothYaw, -maxTurn, maxTurn);

        // Smooth Elevation (Pitch) tracking for both ground & airborne enemies!
        const desiredPitch = THREE.MathUtils.clamp(Math.atan2(dy, horizDist), 0, MAX_BARREL_PITCH);
        const diffPitch = desiredPitch - this.tank.barrelPitch;
        const maxPitchStep = 3.2 * dt;
        const smoothPitch = diffPitch * (1 - Math.exp(-8.5 * dt));
        this.tank.barrelPitch = THREE.MathUtils.clamp(
          this.tank.barrelPitch + THREE.MathUtils.clamp(smoothPitch, -maxPitchStep, maxPitchStep),
          0,
          MAX_BARREL_PITCH,
        );
      }
    }

    // 2. Hull Movement
    const maxSpeed = 15.2;
    let leftTrackDelta = 0;
    let rightTrackDelta = 0;

    if (inp.isTouchMove) {
      const mag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
      if (mag > 0.1) {
        const stickAngle = Math.atan2(-inp.moveX, inp.moveY);
        const targetHullYaw = this.tank.turretYaw + stickAngle;
        let diff = targetHullYaw - this.tank.hullYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.tank.hullYaw += THREE.MathUtils.clamp(diff, -5.2 * dt, 5.2 * dt);

        const moveDist = mag * maxSpeed * dt;
        const fwdX = -Math.sin(this.tank.hullYaw);
        const fwdZ = -Math.cos(this.tank.hullYaw);
        this.tank.position.x += fwdX * moveDist;
        this.tank.position.z += fwdZ * moveDist;
        leftTrackDelta = moveDist;
        rightTrackDelta = moveDist;
      }
    } else {
      const hullTurn = -inp.moveX * 2.35 * dt;
      this.tank.hullYaw += hullTurn;
      const moveDist = inp.moveY * maxSpeed * dt;
      const fwdX = -Math.sin(this.tank.hullYaw);
      const fwdZ = -Math.cos(this.tank.hullYaw);
      this.tank.position.x += fwdX * moveDist;
      this.tank.position.z += fwdZ * moveDist;
      leftTrackDelta = moveDist - hullTurn * 1.4;
      rightTrackDelta = moveDist + hullTurn * 1.4;
    }

    // Clamp tank inside 1.4x expanded 360-degree forest arena & push away from solid intact props
    const distCenter = Math.hypot(this.tank.position.x, this.tank.position.z);
    if (distCenter > ARENA_RADIUS - 2.6) {
      const s = (ARENA_RADIUS - 2.6) / distCenter;
      this.tank.position.x *= s;
      this.tank.position.z *= s;
    }
    for (const prop of this.world.props) {
      if (!prop.alive) continue;
      const dx = this.tank.position.x - prop.x;
      const dz = this.tank.position.z - prop.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const minD = prop.radius + 2.0;
      if (d < minD) {
        const push = minD - d;
        this.tank.position.x += (dx / d) * push;
        this.tank.position.z += (dz / d) * push;
      }
    }

    this.tank.syncVisuals(dt, leftTrackDelta, rightTrackDelta);

    // 3. MAX Mode Timer
    if (this.weaponTier === 'giant_matsutake') {
      this.maxModeTimer -= dt;
      this.spore = Math.max(0, (this.maxModeTimer / 10.5) * 100);
      if (this.maxModeTimer <= 0) {
        this.weaponTier = 'matsutake';
        this.spore = 70;
        this.tank.setWeaponTierVisual('matsutake');
      }
    }

    // 4. 3D Aim Assist (supports both ground targets & elevated air targets!)
    if (this.manualLockTarget && this.manualLockTarget.alive) {
      const muzzle = this.tank.getMuzzleWorldPosition(new THREE.Vector3());
      const barrelFwd = this.tank.getBarrelForward(new THREE.Vector3());
      const aimPt = this.getEnemyAimPoint(this.manualLockTarget, new THREE.Vector3());
      const toTarget = aimPt.sub(muzzle).normalize();
      const dot = toTarget.dot(barrelFwd);
      this.lockedTarget = dot > 0.9 ? this.manualLockTarget : this.findAimAssistTarget();
    } else {
      this.lockedTarget = this.findAimAssistTarget();
    }
    this.elReticle.classList.toggle('locked', this.lockedTarget !== null);

    // 5. Main Cannon Firing (hold for rapid fire!)
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (inp.fireHeld && this.fireCooldown <= 0) {
      this.fireMainCannon();
    }

    // 6. Rear Mushroom Bomb (B key or Bomb button)
    if (this.bombCooldown > 0) this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.input.setBombCooldownVisual(this.bombCooldown > 0);
    if (inp.bombPressed && this.bombCooldown <= 0) {
      this.deployRearBomb();
    }

    // 7. Independent Anti-Air Enoki Gatling (auto rapid-fires at helicopters & UFOs!)
    if (this.enokiCooldown > 0) this.enokiCooldown -= dt;
    this.updateEnokiGatling(dt);

    // 8. Update Projectiles, Bombs, Spore Orbs, and Enemies
    this.updateProjectiles(dt);
    this.updateRearBombs(dt);
    this.updateSporeOrbs(dt);

    this.enemies.update(
      dt,
      this.tank.position,
      this.world,
      this.destruction,
      (origin, dir, dmg, spd) => this.weapons.spawnEnemyBolt(origin, dir, dmg, spd),
      (dmg) => this.damagePlayer(dmg),
      () => this.sfx.playTreeFall(),
      () => this.sfx.playUfoTelegraph(),
      () => this.sfx.playUfoLaser(),
    );

    // 9. Wave Clear / Victory Check (5 Waves!)
    if (this.enemies.getAliveCount() === 0) {
      if (this.wave < TOTAL_WAVES) {
        this.spawnWave(this.wave + 1, true);
      } else {
        this.finishRun(true);
      }
    }
  }

  private findAimAssistTarget(): EnemyEntity | null {
    const muzzle = this.tank.getMuzzleWorldPosition(new THREE.Vector3());
    const barrelFwd = this.tank.getBarrelForward(new THREE.Vector3());
    const aimPt = new THREE.Vector3();
    const toE = new THREE.Vector3();
    let best: EnemyEntity | null = null;
    let bestScore = Infinity;

    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      this.getEnemyAimPoint(e, aimPt);
      toE.subVectors(aimPt, muzzle);
      const dist = toE.length();
      if (dist > 96 || dist < 1.2) continue;
      toE.divideScalar(dist);
      const dot = toE.dot(barrelFwd);
      // Generous 3D aim assist cone (~18°), keeping ground shots effortless while allowing air hits
      const threshold = e.isFlying ? 0.945 : this.tank.barrelPitch < 0.14 ? 0.94 : 0.955;
      if (dot > threshold) {
        const metric = dist * (1.2 - dot);
        if (metric < bestScore) {
          bestScore = metric;
          best = e;
        }
      }
    }
    return best;
  }

  private fireMainCannon(): void {
    const cooldowns: Record<WeaponTier, number> = {
      shimeji: 0.17,
      eringi: 0.28,
      matsutake: 0.44,
      giant_matsutake: 0.36,
    };
    this.fireCooldown = cooldowns[this.weaponTier];
    this.mushroomsConsumed++;

    const muzzle = this.tank.getMuzzleWorldPosition(new THREE.Vector3());
    const dir = this.tank.getBarrelForward(new THREE.Vector3());

    // If aiming directly at a boss, let player aim at individual parts without snapping away to core
    // unless manually locked-on!
    if (this.lockedTarget) {
      const isFreeAimBoss = this.lockedTarget.kind === 'boss_corp' && this.manualLockTarget === null;
      if (!isFreeAimBoss) {
        const targetPos = this.getEnemyAimPoint(this.lockedTarget, new THREE.Vector3());
        dir.copy(targetPos).sub(muzzle).normalize();
      }
    }

    this.weapons.spawnPlayerShot(muzzle, dir, this.weaponTier);
    this.tank.triggerRecoil(this.weaponTier === 'giant_matsutake' ? 0.62 : 0.35);
    this.sfx.playCannon(this.weaponTier);
    if (this.weaponTier === 'giant_matsutake') {
      this.cameraShake = Math.max(this.cameraShake, 0.35);
    }
  }

  private deployRearBomb(): void {
    this.bombCooldown = 3.2;
    this.mushroomsConsumed++;
    const origin = this.tank.getRearBombWorldPosition(new THREE.Vector3());
    const rearDir = new THREE.Vector3(Math.sin(this.tank.hullYaw), 0, Math.cos(this.tank.hullYaw));
    this.weapons.spawnRearBomb(origin, rearDir);
    this.sfx.playBombDeploy();
  }

  private updateEnokiGatling(dt: number): void {
    // Independent auto-targeting anti-air Enoki Gatling for helicopters & UFOs within 56m
    let nearestFlyer: EnemyEntity | null = null;
    let bestD = 56;
    for (const e of this.enemies.enemies) {
      if (!e.alive || !e.isFlying) continue;
      const d = e.pos.distanceTo(this.tank.position);
      if (d < bestD) {
        bestD = d;
        nearestFlyer = e;
      }
    }

    this.tank.aimEnokiAt(nearestFlyer ? nearestFlyer.pos : null, dt);

    if (nearestFlyer && this.enokiCooldown <= 0) {
      this.enokiCooldown = 0.12;
      const origin = this.tank.getEnokiWorldPosition(new THREE.Vector3());
      const dir = nearestFlyer.pos.clone().sub(origin).normalize();
      this.weapons.spawnPlayerShot(origin, dir, 'enoki');
      this.sfx.playEnokiShot();
    }
  }

  private onBossPartDestroyed(part: BossPartName): void {
    this.sfx.playPartBreak();
    this.cameraShake = Math.max(this.cameraShake, 0.85);
    if (part === 'left_arm') {
      this.score += 500;
      this.showToast('左腕破壊！武装が弱体化！', false);
    } else if (part === 'right_arm') {
      this.score += 500;
      this.showToast('右腕破壊！武装が弱体化！', false);
    } else if (part === 'legs') {
      this.score += 600;
      this.showToast('脚部破壊！歩行速度が大幅低下！', false);
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.weapons.playerProjectiles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.tier !== 'enoki') {
        p.mesh.rotation.z += dt * 9;
      }

      let exploded = false;

      if (p.pos.y <= 0.2) {
        exploded = true;
      }

      // Enemy collision (with per-part 3D hitboxes for Wave 5 Bipedal Boss!)
      if (!exploded) {
        const extraR = p.tier === 'giant_matsutake' ? 2.1 : p.tier === 'enoki' ? 0.8 : 1.05;
        for (const e of this.enemies.enemies) {
          if (!e.alive || p.hitIds.has(e.id)) continue;

          if (e.kind === 'boss_corp' && e.bossParts) {
            const hitPart = this.enemies.findHitBossPart(e, p.pos, extraR);
            if (hitPart) {
              p.hitIds.add(e.id);
              const res = this.enemies.damageEnemy(e, p.damage, p.pos, this.destruction, hitPart);
              this.sfx.playVoxelShatter(p.tier === 'giant_matsutake' ? 1.5 : 1.05);
              if (res.destroyedPart && res.destroyedPart !== 'core') {
                this.onBossPartDestroyed(res.destroyedPart);
              }
              if (res.killed) this.onEnemyKilled(e);
              if (!p.piercing) {
                exploded = true;
                break;
              }
            }
          } else {
            const ey = e.isFlying ? e.pos.y : e.height * 0.5;
            const airBonus = e.isFlying && p.tier !== 'enoki' ? 0.55 : 0;
            const d = Math.hypot(p.pos.x - e.pos.x, p.pos.y - ey, p.pos.z - e.pos.z);
            if (d <= e.radius + extraR + airBonus) {
              p.hitIds.add(e.id);
              const res = this.enemies.damageEnemy(e, p.damage, p.pos, this.destruction);
              this.sfx.playVoxelShatter(p.tier === 'giant_matsutake' ? 1.5 : 1.0);
              if (res.killed) this.onEnemyKilled(e);
              if (!p.piercing) {
                exploded = true;
                break;
              }
            }
          }
        }
      }

      // Destructible environment collision (trees, rocks, cabins)
      if (!exploded && p.tier !== 'enoki') {
        const propRes = this.world.damagePropsAt(p.pos, p.piercing ? 1.4 : 1.15, this.destruction);
        if (propRes.hitAny) {
          this.sfx.playVoxelShatter(1.0);
          if (propRes.destroyedTree) this.onPlayerMisfireTree();
          if (!p.piercing) exploded = true;
        }
      }

      if (exploded) {
        p.active = false;
        if (p.blastRadius > 2.2) {
          this.applySplashDamage(p.pos, p.blastRadius, p.damage * 0.72, p.hitIds, true);
          this.destruction.spawnShockwave(
            p.pos.x,
            Math.max(0.28, p.pos.y),
            p.pos.z,
            p.blastRadius,
            p.tier === 'giant_matsutake' ? 0xffaa00 : 0xffd15c,
          );
          this.destruction.spawnBurst(
            p.pos,
            [0xffd15c, 0xff7b29, 0xfff3b0, 0x8c4a1c],
            p.tier === 'giant_matsutake' ? 28 : 14,
            [0.35, 0.75],
            1.25,
          );
          if (p.tier === 'giant_matsutake') {
            this.cameraShake = Math.max(this.cameraShake, 0.65);
          }
        }
      }
    }

    // Enemy bolts hitting player
    for (const eb of this.weapons.enemyBolts) {
      if (!eb.active) continue;
      eb.age += dt;
      if (eb.age >= eb.maxAge || eb.pos.y <= 0.15) {
        eb.active = false;
        continue;
      }
      eb.pos.addScaledVector(eb.vel, dt);
      eb.mesh.position.copy(eb.pos);

      const dp = Math.hypot(eb.pos.x - this.tank.position.x, eb.pos.z - this.tank.position.z);
      if (dp < 2.25 && eb.pos.y < 3.0) {
        eb.active = false;
        this.damagePlayer(eb.damage);
      }
    }

    this.weapons.cleanupInactive();
  }

  private updateRearBombs(dt: number): void {
    for (const b of this.weapons.rearBombs) {
      if (!b.active) continue;
      b.age += dt;
      b.vel.y -= 24 * dt;
      b.pos.addScaledVector(b.vel, dt);
      if (b.pos.y < 0.25) {
        b.pos.y = 0.25;
        b.vel.set(b.vel.x * 0.4, 0, b.vel.z * 0.4);
      }
      b.mesh.position.copy(b.pos);
      const pulse = 1 + Math.sin(b.age * 26) * 0.16;
      b.mesh.scale.set(pulse, pulse, pulse);

      let trigger = b.age >= b.fuse;
      if (!trigger) {
        for (const e of this.enemies.enemies) {
          if (!e.alive || e.isFlying) continue;
          if (Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < e.radius + 2.4) {
            trigger = true;
            break;
          }
        }
      }

      if (trigger) {
        b.active = false;
        this.sfx.playBombExplode();
        this.cameraShake = Math.max(this.cameraShake, 0.72);
        this.destruction.spawnShockwave(b.pos.x, 0.3, b.pos.z, 11.5, 0xff4d5a);
        this.destruction.spawnBurst(
          b.pos,
          [0xff4d5a, 0xffd166, 0xfff8dc, 0xff8800],
          32,
          [0.35, 0.85],
          1.4,
        );
        this.applySplashDamage(b.pos, 10.5, 85, new Set(), true);
      }
    }
  }

  private applySplashDamage(
    center: THREE.Vector3,
    radius: number,
    damage: number,
    alreadyHit: Set<number>,
    isPlayerSource: boolean,
  ): void {
    for (const e of this.enemies.enemies) {
      if (!e.alive || alreadyHit.has(e.id)) continue;
      const ey = e.isFlying ? e.pos.y : e.height * 0.45;
      const d = Math.hypot(e.pos.x - center.x, ey - center.y, e.pos.z - center.z);
      if (d <= radius + e.radius) {
        const res = this.enemies.damageEnemy(e, damage, center, this.destruction);
        if (res.destroyedPart && res.destroyedPart !== 'core') {
          this.onBossPartDestroyed(res.destroyedPart);
        }
        if (res.killed) this.onEnemyKilled(e);
      }
    }
    const propRes = this.world.damagePropsAt(center, radius * 0.78, this.destruction);
    if (propRes.destroyedTree && isPlayerSource) {
      this.onPlayerMisfireTree();
    }
  }

  private updateSporeOrbs(dt: number): void {
    for (const s of this.weapons.sporeOrbs) {
      if (!s.active) continue;
      s.age += dt;
      s.vel.y -= 16 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < 1.1) {
        s.pos.y = 1.1;
        s.vel.y = 0;
        s.vel.x *= 0.9;
        s.vel.z *= 0.9;
      }

      const dx = this.tank.position.x - s.pos.x;
      const dz = this.tank.position.z - s.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 20) {
        const pull = 30 * dt;
        s.pos.x += (dx / (dist || 1)) * pull;
        s.pos.z += (dz / (dist || 1)) * pull;
      }
      if (dist < 2.6 || s.age > 12) {
        s.active = false;
        if (dist < 2.6) {
          this.addSpore(s.value);
          this.sfx.playSporePickup();
        }
      }
      s.mesh.position.set(s.pos.x, s.pos.y + Math.sin(s.age * 6) * 0.25, s.pos.z);
      s.mesh.rotation.y += dt * 4.5;
    }
  }

  private onEnemyKilled(enemy: EnemyEntity): void {
    this.defeatedEnemies++;
    this.score += enemy.scoreValue;
    this.sfx.playEnemyExplode(enemy.kind === 'boss_corp');
    if (enemy.kind === 'boss_corp') {
      this.cameraShake = 1.15;
    }
    this.addSpore(Math.round(enemy.sporeValue * 0.55));
    this.weapons.spawnSporeOrb(enemy.pos, Math.round(enemy.sporeValue * 0.65));

    if (this.manualLockTarget === enemy) {
      this.manualLockTarget = this.findNearestEnemy(enemy.id);
      this.syncLockOnButton();
    }
  }

  private onPlayerMisfireTree(): void {
    this.sfx.playTreeFall();
    if (this.misfireToastCooldown <= 0) {
      this.misfireToastCooldown = 2.8;
      this.showToast('あっ！木に当たりました！森林保護率ダウン！', true);
    }
  }

  private damagePlayer(amount: number): void {
    if (this.screen !== 'playing') return;
    this.tank.hp = Math.max(0, this.tank.hp - amount);
    this.tank.triggerHitFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.42);
    this.sfx.playPlayerHit();

    if (this.tank.hp <= 0) {
      this.destruction.spawnBurst(
        this.tank.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        [0xb97e48, 0x1d4528, 0xe83b3b, 0xffe44d],
        34,
        [0.35, 0.8],
        1.25,
      );
      this.sfx.playEnemyExplode(false);
      this.finishRun(false);
    }
  }

  private updateChaseCamera(dt: number): void {
    // Synchronize chase camera pitch with barrel elevation (0°..60°) so airborne enemies stay cleanly framed!
    const pitchRatio = this.tank.barrelPitch / MAX_BARREL_PITCH; // 0..1
    const baseDist = this.camera.aspect < 1 ? 14.5 : 12.2;
    const baseHeight = this.camera.aspect < 1 ? 8.2 : 6.6;

    const distBack = baseDist - pitchRatio * 1.6;
    const height = Math.max(2.6, baseHeight - pitchRatio * 3.5);

    const backX = Math.sin(this.tank.turretYaw);
    const backZ = Math.cos(this.tank.turretYaw);

    const desiredPos = new THREE.Vector3(
      this.tank.position.x + backX * distBack,
      height,
      this.tank.position.z + backZ * distBack,
    );

    const barrelFwd = this.tank.getBarrelForward(new THREE.Vector3());
    const lookDist = 18.0 + pitchRatio * 14.0;
    const desiredLook = new THREE.Vector3(
      this.tank.position.x + barrelFwd.x * lookDist,
      2.15 + barrelFwd.y * lookDist,
      this.tank.position.z + barrelFwd.z * lookDist,
    );

    const smooth = 1 - Math.exp(-8.0 * dt);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth);

    const sx = (Math.random() - 0.5) * this.cameraShake * 0.7;
    const sy = (Math.random() - 0.5) * this.cameraShake * 0.5;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);

    this.world.updateCameraOcclusion(this.camera.position, this.tank.position);
  }

  /**
   * Projects the exact 3D barrel aim line onto the screen so the reticle is synchronized
   * with barrel muzzle, elevation pitch, and 3D projectile trajectory!
   */
  private updateReticlePosition(): void {
    const muzzle = this.tank.getMuzzleWorldPosition(new THREE.Vector3());
    const fwd = this.tank.getBarrelForward(new THREE.Vector3());
    const aimWorld = muzzle.addScaledVector(fwd, 52);
    const proj = aimWorld.project(this.camera);

    const w = window.innerWidth;
    const h = window.innerHeight;
    if (proj.z <= 1) {
      const px = THREE.MathUtils.clamp((proj.x * 0.5 + 0.5) * w, w * 0.18, w * 0.82);
      const py = THREE.MathUtils.clamp((-proj.y * 0.5 + 0.5) * h, h * 0.14, h * 0.76);
      this.elReticle.style.left = `${px.toFixed(1)}px`;
      this.elReticle.style.top = `${py.toFixed(1)}px`;
    } else {
      this.elReticle.style.left = '50%';
      this.elReticle.style.top = '46%';
    }
  }

  private updateHud(): void {
    const hpPct = Math.max(0, Math.round((this.tank.hp / this.tank.maxHp) * 100));
    this.elHpText.textContent = `${Math.ceil(this.tank.hp)} / ${this.tank.maxHp}`;
    this.elHpFill.style.width = `${hpPct}%`;
    this.elHpFill.classList.toggle('low', hpPct <= 30);

    const forestRate = this.world.getForestRate();
    this.elForestText.textContent = `${forestRate}%`;
    this.elForestFill.style.width = `${forestRate}%`;
    this.elForestFill.classList.toggle('warn', forestRate > 0 && forestRate <= 45);
    this.elForestFill.classList.toggle('zero', forestRate === 0);

    this.elWaveLabel.textContent = `WAVE ${this.wave} / ${TOTAL_WAVES}`;
    this.elEnemyCount.textContent = `残敵 ${this.enemies.getAliveCount()}`;
    this.elScoreVal.textContent = this.score.toLocaleString();

    const wInfo = WEAPON_LABELS[this.weaponTier];
    this.elWeaponLabel.textContent = wInfo.name;
    this.elWeaponTag.textContent = wInfo.tag;
    this.elWeaponTag.classList.toggle('max', this.weaponTier === 'giant_matsutake');
    this.elSporeFill.style.width = `${Math.round(this.spore)}%`;

    this.elBombStatus.textContent =
      this.bombCooldown > 0 ? `ボム: ${this.bombCooldown.toFixed(1)}秒` : 'ボム: 準備OK';

    const pitchDeg = Math.round(THREE.MathUtils.radToDeg(this.tank.barrelPitch));
    this.elElevationLabel.textContent = `${pitchDeg}°`;
    this.elReticleAngle.textContent = `${pitchDeg}°`;

    const boss = this.enemies.getBoss();
    if (boss && boss.bossParts) {
      this.elBossBarWrap.classList.remove('hidden');
      const core = boss.bossParts.core;
      this.elBossHpFill.style.width = `${Math.max(0, (core.hp / core.maxHp) * 100)}%`;

      const setChip = (el: HTMLElement, label: string, part: { hp: number; maxHp: number; destroyed: boolean }) => {
        const pct = Math.max(0, Math.round((part.hp / part.maxHp) * 100));
        el.textContent = part.destroyed ? `${label} 破壊` : `${label} ${pct}%`;
        el.classList.toggle('destroyed', part.destroyed);
      };
      setChip(this.elBossPartLeft, '左腕', boss.bossParts.left_arm);
      setChip(this.elBossPartRight, '右腕', boss.bossParts.right_arm);
      setChip(this.elBossPartLegs, '脚部', boss.bossParts.legs);
      setChip(this.elBossPartCore, 'コア', boss.bossParts.core);
    } else {
      this.elBossBarWrap.classList.add('hidden');
    }
  }

  private updateLockOnMarker(): void {
    const target = this.manualLockTarget;
    if (!target || !target.alive || this.screen !== 'playing') {
      this.elLockOnMarker.classList.add('hidden');
      return;
    }

    const worldCenter = this.getEnemyAimPoint(target, new THREE.Vector3());
    const proj = worldCenter.clone().project(this.camera);
    if (proj.z > 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05) {
      this.elLockOnMarker.classList.add('hidden');
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const px = (proj.x * 0.5 + 0.5) * w;
    const py = (-proj.y * 0.5 + 0.5) * h;

    const dist = Math.max(4, this.camera.position.distanceTo(worldCenter));
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const worldSize = Math.max(target.radius * 2.1, target.height * 0.9);
    const rawSize = (worldSize / (2 * dist * Math.tan(fovRad * 0.5))) * h;
    const size = Math.round(THREE.MathUtils.clamp(rawSize, 56, 168));

    this.elLockOnMarker.style.left = `${px.toFixed(1)}px`;
    this.elLockOnMarker.style.top = `${py.toFixed(1)}px`;
    this.elLockOnMarker.style.width = `${size}px`;
    this.elLockOnMarker.style.height = `${size}px`;
    this.elLockOnMarker.classList.remove('hidden');
  }

  private updateOffscreenIndicators(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pad = 34;
    const proj = new THREE.Vector3();

    let used = 0;
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      proj.set(e.pos.x, e.pos.y + 1.5, e.pos.z).project(this.camera);
      const isBehind = proj.z > 1;
      const inView = !isBehind && Math.abs(proj.x) <= 0.94 && Math.abs(proj.y) <= 0.92;
      if (inView) continue;

      let sx = proj.x;
      let sy = proj.y;
      if (isBehind) {
        sx = -sx;
        sy = -sy;
      }

      const ang = Math.atan2(-sy, sx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const halfW = w * 0.5 - pad;
      const halfH = h * 0.5 - pad;
      const scale = Math.min(
        Math.abs(cos) > 0.001 ? halfW / Math.abs(cos) : Infinity,
        Math.abs(sin) > 0.001 ? halfH / Math.abs(sin) : Infinity,
      );
      const px = w * 0.5 + cos * scale;
      const py = h * 0.5 + sin * scale;

      let el = this.indicatorPool[used];
      if (!el) {
        el = document.createElement('div');
        el.className = 'enemy-arrow';
        const tri = document.createElement('div');
        tri.className = 'enemy-arrow-tri';
        el.appendChild(tri);
        this.elIndicators.appendChild(el);
        this.indicatorPool.push(el);
      }
      el.style.display = 'flex';
      el.style.left = `${px.toFixed(0)}px`;
      el.style.top = `${py.toFixed(0)}px`;
      el.style.transform = `rotate(${(ang + Math.PI / 2).toFixed(2)}rad)`;
      el.classList.toggle('flying', e.isFlying);
      el.classList.toggle('boss', e.kind === 'boss_corp');
      el.classList.toggle('lockon-target', this.manualLockTarget === e);
      used++;
    }

    for (let i = used; i < this.indicatorPool.length; i++) {
      this.indicatorPool[i].style.display = 'none';
    }
  }

  private finishRun(isVictory: boolean): void {
    this.screen = 'gameover';
    this.victory = isVictory;
    this.clearManualLock();
    this.input.setTouchVisible(false);
    this.elCutin.classList.remove('active');

    const forestRate = this.world.getForestRate();
    const defeatRate =
      this.totalEnemiesInRun > 0
        ? Math.min(100, Math.round((this.defeatedEnemies / this.totalEnemiesInRun) * 100))
        : 0;

    const forestBonus = isVictory ? Math.round(forestRate * 45) : Math.round(forestRate * 10);
    const totalScore = this.score + forestBonus;
    this.score = totalScore;

    this.lostForestAchievement = isVictory && forestRate === 0;
    const isNewBest = totalScore > this.saveData.bestScore;
    if (isNewBest) {
      this.saveData.bestScore = totalScore;
    }
    if (this.lostForestAchievement) {
      this.saveData.unlockedLostForest = true;
    }
    void saveState('moe_panzer_save', this.saveData);
    this.elTitleBest.textContent = `ベストスコア: ${this.saveData.bestScore.toLocaleString()}`;

    const stats: RunStats = {
      victory: isVictory,
      score: totalScore,
      forestBonus,
      bestScore: this.saveData.bestScore,
      defeatedEnemies: this.defeatedEnemies,
      totalEnemies: this.totalEnemiesInRun,
      defeatRate,
      forestRate,
      mushroomsConsumed: this.mushroomsConsumed,
      lostForestAchievement: this.lostForestAchievement,
    };

    this.elResTitle.textContent = stats.victory ? '森の防衛成功！' : '作戦失敗…';
    this.elResTitle.classList.toggle('defeat', !stats.victory);
    // Always display exact required dialogue on ALL result screens (Victory & Defeat)
    this.elResMoeQuote.textContent = RESULT_MOE_QUOTE;
    this.elResDefeat.textContent = `${stats.defeatRate}%`;
    this.elResForest.textContent = `${stats.forestRate}%`;
    this.elResMushrooms.textContent = `${stats.mushroomsConsumed}本`;
    this.elResBonus.textContent = `+${stats.forestBonus.toLocaleString()}`;
    this.elResScore.textContent = stats.score.toLocaleString();
    this.elResBest.textContent = isNewBest
      ? `NEW BEST! ${stats.bestScore.toLocaleString()}`
      : `ベスト: ${stats.bestScore.toLocaleString()}`;

    this.elAchievementBox.classList.toggle('hidden', !stats.lostForestAchievement);
    this.elResult.classList.remove('hidden');
  }

  private getStateSnapshot(): GameStateSnapshot {
    const lockActive = this.manualLockTarget !== null && this.manualLockTarget.alive;
    const boss = this.enemies.getBoss();
    return {
      screen: this.screen,
      score: this.score,
      lives: this.tank.hp > 0 ? 1 : 0,
      hp: Math.ceil(this.tank.hp),
      maxHp: this.tank.maxHp,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      forestRate: this.world.getForestRate(),
      spore: Math.round(this.spore),
      weaponTier: this.weaponTier,
      enemiesRemaining: this.enemies.getAliveCount(),
      defeatedEnemies: this.defeatedEnemies,
      totalEnemiesInRun: this.totalEnemiesInRun,
      mushroomsConsumed: this.mushroomsConsumed,
      barrelPitchDeg: Math.round(THREE.MathUtils.radToDeg(this.tank.barrelPitch)),
      player: {
        x: Math.round(this.tank.position.x * 100) / 100,
        y: Math.round(this.tank.position.y * 100) / 100,
        z: Math.round(this.tank.position.z * 100) / 100,
        hullYaw: Math.round(this.tank.hullYaw * 100) / 100,
        turretYaw: Math.round(this.tank.turretYaw * 100) / 100,
        barrelPitch: Math.round(this.tank.barrelPitch * 1000) / 1000,
      },
      victory: this.victory,
      lostForestAchievement: this.lostForestAchievement,
      lockOnActive: lockActive,
      lockOnTargetId: lockActive && this.manualLockTarget ? this.manualLockTarget.id : null,
      lockOnTargetKind: lockActive && this.manualLockTarget ? this.manualLockTarget.kind : null,
      bossParts: boss ? this.enemies.getBossPartsSnapshot(boss) : null,
    };
  }

  private registerWindowHandle(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds: number) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = 1 / 60;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startGame() {
        self.startRun();
      },
      debugDestroyAllTrees() {
        for (const p of self.world.props) {
          if (p.alive && p.kind === 'tree') {
            self.world.damagePropsAt(new THREE.Vector3(p.x, 1.5, p.z), 5, self.destruction);
          }
        }
        self.updateHud();
      },
      debugTriggerMax() {
        self.addSpore(100);
        self.updateHud();
      },
      debugJumpToWave(wave: number) {
        const targetWave = THREE.MathUtils.clamp(Math.round(wave), 1, TOTAL_WAVES);
        self.enemies.clear();
        self.weapons.clear();
        self.clearManualLock();
        self.screen = 'playing';
        self.elTitle.classList.add('hidden');
        self.elCountdown.classList.add('hidden');
        self.elResult.classList.add('hidden');
        self.elHud.classList.remove('hidden');
        self.elReticle.classList.remove('hidden');
        self.spawnWave(targetWave, true);
        self.updateHud();
      },
      debugDamageBossPart(part: BossPartName, dmg: number) {
        const boss = self.enemies.getBoss();
        if (!boss) return;
        const pt = self.enemies.getBossPartWorldCenter(boss, part, new THREE.Vector3());
        const res = self.enemies.damageEnemy(boss, dmg, pt, self.destruction, part);
        if (res.destroyedPart && res.destroyedPart !== 'core') {
          self.onBossPartDestroyed(res.destroyedPart);
        }
        if (res.killed) {
          self.onEnemyKilled(boss);
        }
        self.updateHud();
      },
      debugSetElevation(deg: number) {
        self.tank.barrelPitch = THREE.MathUtils.clamp(THREE.MathUtils.degToRad(deg), 0, MAX_BARREL_PITCH);
        self.tank.syncVisuals(0, 0, 0);
        self.updateHud();
      },
      debugToggleLockOn() {
        self.toggleManualLock();
      },
      debugForceDefeat() {
        self.screen = 'playing';
        self.damagePlayer(self.tank.maxHp + 100);
      },
      debugForceVictory() {
        self.defeatedEnemies = self.totalEnemiesInRun;
        self.finishRun(true);
      },
    };
  }
}
