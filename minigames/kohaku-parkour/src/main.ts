import * as THREE from 'three';
import { loadState, saveState } from '@pillowfort/web-kit/platform';
import { buildCourseData } from './course';
import { ParkourAudio } from './audio';
import { ParkourInput } from './input';
import { KohakuCharacter } from './player';
import { ParkourCamera } from './camera';
import { buildPortTownWorld, type WorldRefs } from './world';
import {
  computeAirTrickReward,
  createInitialPlayerState,
  resetPlayerToCheckpoint,
  stepParkourPhysics,
  updateMovingLifts,
  type PhysicsEvents,
} from './physics';
import { warmupShaders } from './shaderWarmup';
import type { BestRecord, GameScreen, GoalTier, PlayerState } from './types';

// Keep legacy 240m key ('kohaku_parkour_straight5_best_v1') untouched; save 480m best separately!
const BEST_STORAGE_KEY = 'kohaku_parkour_straight5_480m_best_v1';

function isBetterRecord(next: BestRecord, prev: BestRecord | null): boolean {
  if (!prev) return true;
  if (next.trickScore > prev.trickScore) return true;
  if (next.trickScore === prev.trickScore) {
    if (next.goalFloor > prev.goalFloor) return true;
    if (next.goalFloor === prev.goalFloor && next.time < prev.time) return true;
  }
  return false;
}

function goalFloorBadgeText(floor: number): string {
  return `🏆 ${floor}F ゴール達成！`;
}

function formatBestText(rec: BestRecord): string {
  return `480m自己ベスト：${rec.goalFloor}Fゴール / ${rec.trickScore.toLocaleString()}点 / ${rec.time.toFixed(2)}秒`;
}

class KohakuParkourGame {
  private canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private dirLight: THREE.DirectionalLight;
  private timer = new THREE.Timer();

  private course = buildCourseData();
  private world!: WorldRefs;
  private kohaku!: KohakuCharacter;
  private camCtrl!: ParkourCamera;
  private input = new ParkourInput();
  private audio = new ParkourAudio();

  private player: PlayerState;
  private screen: GameScreen = 'title';
  private paused = false;
  private elapsed = 0;
  private countdownTimer = 0;
  private goBannerTimer = 0;
  private lastCountdownStep = -1;
  private bestRecord: BestRecord | null = null;
  private accumulator = 0;
  private readonly fixedDt = 1 / 60;
  private toastTimer = 0;
  private trickPopupTimer = 0;
  private heartBannerTimer = 0;
  private worldTime = 0;

  // DOM elements
  private titleScreen = document.getElementById('title-screen')!;
  private startBtn = document.getElementById('start-btn') as HTMLButtonElement;
  private titleBestEl = document.getElementById('title-best')!;
  private hudEl = document.getElementById('hud')!;
  private hudDistEl = document.getElementById('hud-dist')!;
  private hudSecEl = document.getElementById('hud-sec')!;
  private hudMultEl = document.getElementById('hud-mult')!;
  private hudTimeEl = document.getElementById('hud-time')!;
  private hudTrickEl = document.getElementById('hud-trick')!;
  private hudChainEl = document.getElementById('hud-chain')!;
  private airTrickLiveEl = document.getElementById('air-trick-live')!;
  private heartBannerEl = document.getElementById('heart-banner')!;
  private countdownOverlayEl = document.getElementById('countdown-overlay')!;
  private countdownTextEl = document.getElementById('countdown-text')!;
  private statusToastEl = document.getElementById('status-toast')!;
  private trickPopupEl = document.getElementById('trick-popup')!;
  private controlHintEl = document.getElementById('control-hint')!;
  private btnMute = document.getElementById('btn-mute')!;
  private btnRestart = document.getElementById('btn-restart')!;
  private goalScreen = document.getElementById('goal-screen')!;
  private goalTierBadge = document.getElementById('goal-tier-badge')!;
  private goalTitleEl = document.getElementById('goal-title')!;
  private goalFloorEl = document.getElementById('goal-floor')!;
  private goalTrickEl = document.getElementById('goal-trick')!;
  private goalTimeEl = document.getElementById('goal-time')!;
  private goalBreakdownTrickEl = document.getElementById('goal-breakdown-trick')!;
  private goalBreakdownHeartEl = document.getElementById('goal-breakdown-heart')!;
  private goalBestValEl = document.getElementById('goal-best-val')!;
  private goalNewBestEl = document.getElementById('goal-new-best')!;
  private retryBtn = document.getElementById('retry-btn')!;
  private titleBackBtn = document.getElementById('title-back-btn')!;

  private physicsEvents: PhysicsEvents;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#80ccff');
    this.scene.fog = new THREE.Fog('#9cdfff', 190, 720);

    this.camera = new THREE.PerspectiveCamera(
      67,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      1650
    );
    this.camCtrl = new ParkourCamera(this.camera);

    const hemi = new THREE.HemisphereLight(0xdbf3ff, 0xf2c99d, 1.35);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfff6e5, 2.2);
    this.dirLight.position.set(24, 52, 24);
    this.dirLight.castShadow = true;
    const isMobile = window.matchMedia?.('(pointer: coarse)').matches;
    this.dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 150;
    const frustum = 32;
    this.dirLight.shadow.camera.left = -frustum;
    this.dirLight.shadow.camera.right = frustum;
    this.dirLight.shadow.camera.top = frustum;
    this.dirLight.shadow.camera.bottom = -frustum;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    const rim = new THREE.DirectionalLight(0x7fd4ff, 0.55);
    rim.position.set(-28, 22, -32);
    this.scene.add(rim);

    this.player = createInitialPlayerState(this.course);

    this.physicsEvents = {
      onJump: () => this.audio.play('jump', { volume: 0.72, jitter: 0.05 }),
      onDoubleJump: () => {
        this.audio.play('doublejump', { volume: 0.8, jitter: 0.04 });
        this.kohaku.triggerBurst(this.player.x, this.player.y, this.player.z, 0x00f0ff);
      },
      onAirTrickStart: (spinCount) => {
        this.audio.play('trick', {
          volume: 0.8,
          rate: Math.min(1.55, 0.96 + (spinCount - 1) * 0.08),
        });
        this.kohaku.triggerBurst(
          this.player.x,
          this.player.y + 0.5,
          this.player.z,
          spinCount >= 3 ? 0xff4fa3 : 0xffe04d
        );
      },
      onAirTrickLand: (
        points,
        chain,
        floor,
        floorMult,
        chainBonus,
        goldenBonus,
        spinCount,
        airTime,
        multiSpinBonus,
        settledInAir
      ) => {
        this.audio.play('trickLand', {
          volume: goldenBonus > 0 || spinCount >= 3 ? 0.94 : 0.85,
          rate: Math.min(
            1.55,
            (goldenBonus > 0 ? 1.12 : 0.96) + floorMult * 0.05 + (spinCount - 1) * 0.05
          ),
        });
        const spinTag = `${spinCount}回転・滞空${airTime.toFixed(1)}秒`;
        const chainTag =
          chain > 1 ? ` + ${chain}連続(+${chainBonus.toLocaleString()})` : '';
        const multiTag =
          multiSpinBonus > 0 ? ` + 連発(+${multiSpinBonus.toLocaleString()})` : '';
        if (goldenBonus > 0) {
          this.kohaku.triggerBurst(this.player.x, this.player.y + 0.3, this.player.z, 0xffd700);
          this.showTrickPopup(
            `👑 黄金足場 ${spinTag}！ +${points.toLocaleString()}点 (×${floorMult} + 黄金+${goldenBonus.toLocaleString()}${multiTag}${chainTag})`,
            true
          );
        } else if (settledInAir) {
          this.showTrickPopup(
            `✨ 空中ゴール精算 ${spinTag}！ +${points.toLocaleString()}点 (${floor}F×${floorMult}${multiTag}${chainTag})`,
            true
          );
        } else {
          this.showTrickPopup(
            `🌀 ${spinTag}！ +${points.toLocaleString()}点 (${floor}F×${floorMult}${multiTag}${chainTag})`,
            spinCount >= 3
          );
        }
      },
      onJumpPad: (isSkyPad, isFinalSkyPad) => {
        this.audio.play('jumppad', {
          volume: isFinalSkyPad ? 0.95 : isSkyPad ? 0.88 : 0.82,
          rate: isFinalSkyPad ? 1.25 : isSkyPad ? 1.12 : 1.0,
        });
        this.kohaku.triggerBurst(
          this.player.x,
          this.player.y,
          this.player.z,
          isFinalSkyPad ? 0xff4fa3 : isSkyPad ? 0xffd700 : 0xffe04d
        );
        if (isFinalSkyPad) {
          this.showToast('💖 最終大ジャンプ！高空ハートリングを上からくぐれ！', 'pink');
        } else if (isSkyPad) {
          this.showToast('⭐ 高空ジャンプ台！連続回転＆上空へ！', 'gold');
        } else {
          this.showToast('ばね床ジャンプ！上の層へ！', 'gold');
        }
      },
      onHeartRingPass: (bonusPoints) => {
        this.audio.playHeartCelebration();
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.6, this.player.z, 0xff4fa3);
        this.world.triggerHeartCelebration(this.player.x, this.player.y, this.player.z);
        this.heartBannerEl.textContent = `💖 ハートリング突破！ +${bonusPoints.toLocaleString()}点！！`;
        this.heartBannerEl.classList.add('show');
        this.heartBannerTimer = 3.2;
        this.showToast('🎉 100万点ボーナス獲得！そのままゴールへ！', 'pink');
      },
      onBoostRamp: () => {
        this.audio.play('boost', { volume: 0.78 });
        this.showToast('斜面ダッシュ！上層へ乗り換え！', 'orange');
      },
      onWallRunStart: () => {
        this.audio.play('wallrun', { volume: 0.6 });
      },
      onWallRunStep: () => this.audio.play('wallrun', { volume: 0.42, jitter: 0.08 }),
      onWallKick: () => {
        this.audio.play('wallkick', { volume: 0.84, jitter: 0.05 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.4, this.player.z, 0x00f0ff);
        this.showToast('壁キック上昇！', 'cyan');
      },
      onBarBump: () => {
        this.audio.play('jumppad', { volume: 0.68, rate: 1.35 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 0xff9a2e);
        this.showToast('ボヨヨン！回転棒に弾かれた！', 'orange');
      },
      onPendulumBump: () => {
        this.audio.play('jumppad', { volume: 0.72, rate: 1.25 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 0xff5e2b);
        this.showToast('ポヨーン！振り子に弾かれた！', 'orange');
      },
      onBumperBounce: () => {
        this.audio.play('jumppad', { volume: 0.78, rate: 1.48 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 0x16e0e0);
        this.showToast('ポヨーン！バンパーで弾んだ！', 'cyan');
      },
      onSlideStart: () => this.audio.play('slide', { volume: 0.72 }),
      onLand: (spd) =>
        this.audio.play('land', {
          volume: Math.min(0.85, 0.35 + spd * 0.03),
          jitter: 0.06,
        }),
      onFootstep: () => this.audio.play('step', { volume: 0.36, jitter: 0.1 }),
      onCheckpoint: () => {},
      onRespawn: () => {
        this.audio.play('fall', { volume: 0.72 });
        this.showToast('コース復帰！そのまま前へダッシュ！', 'orange');
        if (this.countdownTimer <= 0 && this.goBannerTimer <= 0) {
          this.hideCountdownOverlay();
        }
        this.camCtrl.snapToPlayer(this.player);
      },
      onGoal: (tier, goalFloor) => this.handleGoalReached(tier, goalFloor),
    };

    this.bindUi();
    this.onResize();
    window.addEventListener('resize', () => this.onResize());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.paused = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.paused = false;
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.accumulator = 0;
      }
    });
  }

  async init(): Promise<void> {
    this.world = buildPortTownWorld(this.scene, this.course);
    this.kohaku = new KohakuCharacter(this.scene);

    const [, , savedBest] = await Promise.all([
      this.kohaku.load(),
      this.audio.init(),
      loadState<BestRecord | null>(BEST_STORAGE_KEY, null),
    ]);

    if (
      savedBest &&
      typeof savedBest === 'object' &&
      Number.isFinite(savedBest.goalFloor) &&
      Number.isFinite(savedBest.time)
    ) {
      this.bestRecord = {
        goalFloor: Math.max(1, Math.min(5, Math.round(savedBest.goalFloor))),
        trickScore: Number.isFinite(savedBest.trickScore) ? savedBest.trickScore : 0,
        time: savedBest.time,
        tier: savedBest.tier ?? 'bronze',
      };
      this.updateTitleBest();
    }

    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);

    await warmupShaders(this.renderer, this.scene, this.camera, this.world.textures);

    this.startBtn.textContent = 'スタート';
    this.startBtn.disabled = false;
    this.startBtn.dataset.gate = 'ready';

    this.btnMute.textContent = this.audio.isMuted() ? '🔇' : '🔊';
    this.exposeWindowGame();
    this.loop();
  }

  private bindUi(): void {
    this.startBtn.addEventListener('click', () => {
      if (this.startBtn.disabled) return;
      this.startRun();
    });

    this.retryBtn.addEventListener('click', () => {
      this.startRun();
    });

    this.titleBackBtn.addEventListener('click', () => {
      this.showTitle();
    });

    this.btnMute.addEventListener('click', () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
    });

    this.btnRestart.addEventListener('click', () => {
      if (this.screen === 'playing') {
        this.startRun();
      }
    });
  }

  private updateTitleBest(): void {
    if (this.bestRecord) {
      this.titleBestEl.textContent = formatBestText(this.bestRecord);
      this.titleBestEl.classList.remove('hidden');
    } else {
      this.titleBestEl.classList.add('hidden');
    }
  }

  public showTitle(): void {
    this.screen = 'title';
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    this.titleScreen.classList.remove('hidden');
    this.hudEl.classList.remove('visible');
    this.goalScreen.classList.remove('visible');
    this.input.setTouchControlsVisible(false);
    this.updateTitleBest();
  }

  private refreshControlHint(): void {
    if (this.input.usingTouch) {
      this.controlHintEl.textContent =
        '自動16m/s ｜ 左スティック:操舵 ｜ ジャンプ:壁蹴/2段 ｜ 空中スライド連打:連続回転';
      this.controlHintEl.classList.add('mobile-mode');
    } else {
      this.controlHintEl.textContent =
        '自動16m/s ｜ A/D・←/→:左右操舵 ｜ Space:ジャンプ(壁蹴/2段) ｜ Shift:スライド/空中回転連発 ｜ R:再挑戦';
      this.controlHintEl.classList.remove('mobile-mode');
    }
    this.controlHintEl.classList.remove('hidden');
  }

  public startRun(): void {
    this.audio.unlockAndStartBgm();
    this.screen = 'playing';
    this.paused = false;
    this.elapsed = 0;
    this.countdownTimer = 2.4;
    this.goBannerTimer = 0;
    this.lastCountdownStep = 4;
    this.trickPopupTimer = 0;
    this.trickPopupEl.className = '';
    this.heartBannerTimer = 0;
    this.heartBannerEl.className = '';
    this.airTrickLiveEl.className = '';

    this.countdownOverlayEl.style.display = 'flex';
    this.countdownTextEl.textContent = '3';
    this.countdownTextEl.className = 'show';

    this.player = createInitialPlayerState(this.course);

    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);

    this.titleScreen.classList.add('hidden');
    this.goalScreen.classList.remove('visible');
    this.hudEl.classList.add('visible');
    this.input.setTouchControlsVisible(true);
    this.refreshControlHint();

    this.updateHud();
    this.syncWindowState();
  }

  private hideCountdownOverlay(): void {
    this.countdownTextEl.className = '';
    this.countdownTextEl.textContent = '';
    this.countdownOverlayEl.style.display = 'none';
  }

  private handleGoalReached(tier: GoalTier, goalFloor: number): void {
    this.screen = 'gameover';
    this.audio.play('goal', { volume: 0.88 });
    this.input.setTouchControlsVisible(false);
    this.controlHintEl.classList.add('hidden');
    this.airTrickLiveEl.classList.remove('show');
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();

    const record: BestRecord = {
      goalFloor,
      trickScore: this.player.trickScore,
      time: Math.round(this.elapsed * 100) / 100,
      tier,
    };

    const isNewBest = isBetterRecord(record, this.bestRecord);
    if (isNewBest) {
      this.bestRecord = record;
      void saveState(BEST_STORAGE_KEY, record);
    }

    this.goalTierBadge.textContent = this.player.heartRingCleared
      ? `💖 ${goalFloor}F ゴール & ハート突破！`
      : goalFloorBadgeText(goalFloor);
    this.goalTierBadge.className = `goal-tier-badge ${tier}`;
    this.goalTitleEl.textContent = this.player.heartRingCleared
      ? '💖 ハート突破ゴール！'
      : `${goalFloor}F ゴール！`;
    this.goalFloorEl.textContent = `${goalFloor}F (×${goalFloor})`;
    this.goalTrickEl.textContent = `${record.trickScore.toLocaleString()}点`;
    this.goalTimeEl.textContent = `${record.time.toFixed(2)}秒`;
    this.goalBreakdownTrickEl.textContent = `${this.player.trickOnlyScore.toLocaleString()}点`;
    if (this.player.heartRingCleared) {
      this.goalBreakdownHeartEl.textContent = `+${this.player.heartRingBonus.toLocaleString()}点（達成！）`;
      this.goalBreakdownHeartEl.style.color = '#ffe04d';
    } else {
      this.goalBreakdownHeartEl.textContent = '未達成 (0点)';
      this.goalBreakdownHeartEl.style.color = '#b8c8dc';
    }
    this.goalBestValEl.textContent = this.bestRecord
      ? `${this.bestRecord.goalFloor}F / ${this.bestRecord.trickScore.toLocaleString()}点 / ${this.bestRecord.time.toFixed(2)}秒`
      : '--';
    this.goalNewBestEl.classList.toggle('hidden', !isNewBest);

    this.goalScreen.classList.add('visible');
    this.syncWindowState();
  }

  private showToast(text: string, tone: 'orange' | 'cyan' | 'gold' | 'pink' = 'orange'): void {
    this.statusToastEl.textContent = text;
    this.statusToastEl.className = `show ${tone}`;
    this.toastTimer = 1.65;
  }

  private showTrickPopup(text: string, isGolden = false): void {
    this.trickPopupEl.textContent = text;
    this.trickPopupEl.className = isGolden ? 'show golden' : 'show';
    this.trickPopupTimer = isGolden ? 2.4 : 1.95;
  }

  private updateCountdownDisplay(): void {
    if (this.countdownTimer > 1.6) {
      if (this.lastCountdownStep !== 3) {
        this.lastCountdownStep = 3;
        this.countdownOverlayEl.style.display = 'flex';
        this.countdownTextEl.textContent = '3';
        this.countdownTextEl.className = 'show';
        this.audio.play('countdown', { volume: 0.72 });
      }
    } else if (this.countdownTimer > 0.8) {
      if (this.lastCountdownStep !== 2) {
        this.lastCountdownStep = 2;
        this.countdownOverlayEl.style.display = 'flex';
        this.countdownTextEl.textContent = '2';
        this.countdownTextEl.className = 'show';
        this.audio.play('countdown', { volume: 0.75 });
      }
    } else if (this.countdownTimer > 0) {
      if (this.lastCountdownStep !== 1) {
        this.lastCountdownStep = 1;
        this.countdownOverlayEl.style.display = 'flex';
        this.countdownTextEl.textContent = '1';
        this.countdownTextEl.className = 'show';
        this.audio.play('countdown', { volume: 0.8 });
      }
    }
  }

  private stepSimulation(dt: number): void {
    this.worldTime += dt;
    this.world.oceanUniforms.uTime.value = this.worldTime;

    updateMovingLifts(this.course, this.worldTime, dt);
    for (const lift of this.course.movingLifts) {
      const mesh = this.world.liftMeshes.get(lift.id);
      if (mesh) mesh.position.y = lift.currentY;
    }
    for (const bar of this.course.spinningBars) {
      const mesh = this.world.spinningBarMeshes.get(bar.id);
      if (mesh) mesh.rotation.y = bar.angle;
    }
    for (const pend of this.course.pendulums) {
      const mesh = this.world.pendulumMeshes.get(pend.id);
      if (mesh) mesh.rotation.z = pend.angle;
    }
    for (const rp of this.course.rotatingPlatforms) {
      const mesh = this.world.rotPlatMeshes.get(rp.id);
      if (mesh) mesh.rotation.y = rp.angle;
    }
    for (const sp of this.course.slidingPlatforms) {
      const mesh = this.world.slidingPlatMeshes.get(sp.id);
      if (mesh) {
        mesh.position.x = sp.currentX;
        mesh.position.z = sp.currentZ;
      }
    }
    for (const disc of this.course.rotatingDiscs) {
      const mesh = this.world.rotDiscMeshes.get(disc.id);
      if (mesh) mesh.rotation.y = disc.angle;
    }
    for (const bmp of this.course.bumpers) {
      const mesh = this.world.bumperMeshes.get(bmp.id);
      if (mesh) {
        const s = bmp.hitPulse;
        if (s > 0.001) {
          const bounce = Math.sin(s * Math.PI);
          mesh.scale.set(1 + bounce * 0.28, 1 - bounce * 0.2, 1 + bounce * 0.28);
        } else {
          mesh.scale.set(1, 1, 1);
        }
      }
    }

    for (const ring of this.world.jumpPadRings) {
      const baseY = ring.userData.baseY as number;
      const phase = ring.userData.phase as number;
      const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 5.2 + phase);
      ring.position.y = baseY + pulse * 0.24;
      const sc = 0.92 + pulse * 0.16;
      ring.scale.set(sc, sc, 1);
    }

    this.world.updateSkyEffects(this.worldTime, dt, this.player.heartRingCleared);

    this.world.cloudsGroup.children.forEach((c, idx) => {
      c.position.x += Math.sin(this.worldTime * 0.08 + idx) * 0.015;
    });

    for (const arrow of this.world.arrowsGroup.children) {
      const baseY = arrow.userData.baseY as number;
      const phase = arrow.userData.phase as number;
      arrow.position.y = baseY + Math.sin(this.worldTime * 3.6 + phase) * 0.16;
    }

    if (this.screen === 'playing') {
      const input = this.input.poll();
      if (input.restartPressed) {
        this.startRun();
        return;
      }

      let allowControl = false;
      if (this.countdownTimer > 0) {
        this.countdownTimer = Math.max(0, this.countdownTimer - dt);
        if (this.countdownTimer > 0) {
          this.updateCountdownDisplay();
          allowControl = false;
        } else {
          this.lastCountdownStep = 0;
          this.goBannerTimer = 0.5;
          this.countdownOverlayEl.style.display = 'flex';
          this.countdownTextEl.textContent = 'GO!';
          this.countdownTextEl.className = 'show go';
          this.audio.play('go', { volume: 0.88 });
          allowControl = true;
        }
      } else {
        allowControl = true;
        if (this.goBannerTimer > 0) {
          this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
          if (this.goBannerTimer <= 0) {
            this.lastCountdownStep = -1;
            this.hideCountdownOverlay();
          }
        }
      }

      if (allowControl) {
        this.elapsed += dt;
      }
      stepParkourPhysics(
        this.player,
        input,
        this.course,
        this.camCtrl.yaw,
        dt,
        allowControl,
        this.physicsEvents
      );

      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.statusToastEl.className = '';
        }
      }

      if (this.trickPopupTimer > 0) {
        this.trickPopupTimer -= dt;
        if (this.trickPopupTimer <= 0) {
          this.trickPopupEl.className = '';
        }
      }

      if (this.heartBannerTimer > 0) {
        this.heartBannerTimer -= dt;
        if (this.heartBannerTimer <= 0) {
          this.heartBannerEl.className = '';
        }
      }

      this.updateHud();
    } else if (this.screen === 'gameover') {
      if (this.heartBannerTimer > 0) {
        this.heartBannerTimer -= dt;
        if (this.heartBannerTimer <= 0) {
          this.heartBannerEl.className = '';
        }
      }
      const emptyInput = {
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        slideHeld: false,
        slidePressed: false,
        restartPressed: false,
        usingTouch: this.input.usingTouch,
      };
      stepParkourPhysics(
        this.player,
        emptyInput,
        this.course,
        this.camCtrl.yaw,
        dt,
        false,
        this.physicsEvents
      );
    }

    this.kohaku.update(this.player, dt);
    this.camCtrl.update(this.player, this.course, dt);
    this.camCtrl.updateFloorOcclusion(this.player, this.world.floorOccluders, dt);

    this.dirLight.position.set(this.player.x + 22, this.player.y + 42, this.player.z + 20);
    this.dirLight.target.position.set(this.player.x, this.player.y, this.player.z);
    this.dirLight.target.updateMatrixWorld();

    this.syncWindowState();
  }

  private getRemainingDistance(): number {
    return Math.max(0, Math.round(this.player.z - this.course.goalZ));
  }

  private updateHud(): void {
    const remDist = this.getRemainingDistance();
    const floor = Math.max(1, Math.min(this.course.totalFloors, this.player.currentSection));
    this.hudDistEl.textContent = `${remDist}`;
    this.hudSecEl.textContent = `${floor}F`;
    this.hudMultEl.textContent = `×${floor}`;
    this.hudTimeEl.textContent = this.elapsed.toFixed(2);
    this.hudTrickEl.textContent = this.player.trickScore.toLocaleString();
    if (this.player.trickChain >= 2) {
      this.hudChainEl.textContent = `${this.player.trickChain}連続`;
      this.hudChainEl.classList.add('active');
    } else {
      this.hudChainEl.classList.remove('active');
    }

    // Live airborne spin count, hang-time seconds, and projected points!
    if (!this.player.grounded && this.player.airSpinCount >= 1) {
      const preview = computeAirTrickReward(this.player, floor, false);
      this.airTrickLiveEl.textContent =
        `🌀 ${this.player.airSpinCount}回転 ｜ 滞空 ${this.player.airTime.toFixed(1)}秒 ｜ 加点 +${preview.total.toLocaleString()}点`;
      this.airTrickLiveEl.classList.add('show');
    } else {
      this.airTrickLiveEl.classList.remove('show');
    }
  }

  private onResize(): void {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  private loop = (now?: number): void => {
    requestAnimationFrame(this.loop);
    this.timer.update(now);
    if (this.paused) return;

    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.accumulator += dt;
    while (this.accumulator >= this.fixedDt) {
      this.stepSimulation(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }

    this.renderer.render(this.scene, this.camera);
  };

  private syncWindowState(): void {
    if (!window.game) return;
    const floor = Math.max(1, Math.min(this.course.totalFloors, this.player.currentSection));
    window.game.state.screen = this.screen;
    window.game.state.score = this.player.trickScore;
    window.game.state.floor = floor;
    window.game.state.totalFloors = this.course.totalFloors;
    window.game.state.section = floor;
    window.game.state.multiplier = floor;
    window.game.state.remainingDistance = this.getRemainingDistance();
    window.game.state.altitude = Math.round(this.player.altitude * 10) / 10;
    window.game.state.maxAltitude = Math.round(this.player.maxLandedAltitude * 10) / 10;
    window.game.state.trickScore = this.player.trickScore;
    window.game.state.trickOnlyScore = this.player.trickOnlyScore;
    window.game.state.trickChain = this.player.trickChain;
    window.game.state.airTime = Math.round(this.player.airTime * 100) / 100;
    window.game.state.airSpinCount = this.player.airSpinCount;
    window.game.state.heartRingCleared = this.player.heartRingCleared;
    window.game.state.heartRingBonus = this.player.heartRingBonus;
    window.game.state.elapsed = Math.round(this.elapsed * 100) / 100;
    window.game.state.countdown = Math.max(0, Math.round(this.countdownTimer * 100) / 100);
    window.game.state.goalTier = this.player.goalTier;
    window.game.state.goalFloor = this.player.goalFloor;
    window.game.state.best = this.bestRecord;
    window.game.state.player = {
      x: Math.round(this.player.x * 100) / 100,
      y: Math.round(this.player.y * 100) / 100,
      z: Math.round(this.player.z * 100) / 100,
      vx: Math.round(this.player.vx * 100) / 100,
      vy: Math.round(this.player.vy * 100) / 100,
      vz: Math.round(this.player.vz * 100) / 100,
      grounded: this.player.grounded,
      doubleJumpAvailable: this.player.doubleJumpAvailable,
      airTrickActive: this.player.airTrickActive,
      action: this.player.action,
    };
  }

  private teleportFloor(floor: number): void {
    if (this.screen !== 'playing') this.startRun();
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    resetPlayerToCheckpoint(this.player, this.course, floor);
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    this.updateHud();
    this.syncWindowState();
  }

  private teleportSkyRoute(): void {
    if (this.screen !== 'playing') this.startRun();
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    resetPlayerToCheckpoint(this.player, this.course, 5);
    this.player.x = 0;
    this.player.y = this.course.floorHeights[4];
    this.player.z = -321;
    this.player.vz = -16;
    this.player.grounded = true;
    this.player.currentSection = 5;
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    this.updateHud();
    this.syncWindowState();
  }

  private exposeWindowGame(): void {
    window.game = {
      state: {
        screen: this.screen,
        score: 0,
        lives: 1,
        floor: 1,
        totalFloors: this.course.totalFloors,
        section: 1,
        multiplier: 1,
        remainingDistance: this.course.courseLength,
        altitude: this.player.altitude,
        maxAltitude: this.player.maxLandedAltitude,
        trickScore: 0,
        trickOnlyScore: 0,
        trickChain: 0,
        airTime: 0,
        airSpinCount: 0,
        heartRingCleared: false,
        heartRingBonus: 0,
        elapsed: 0,
        countdown: 0,
        goalTier: null,
        goalFloor: null,
        best: this.bestRecord,
        player: {
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          doubleJumpAvailable: true,
          airTrickActive: false,
          action: 'idle',
        },
      },
      sim: (seconds: number) => {
        const steps = Math.max(1, Math.round(seconds / this.fixedDt));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(this.fixedDt);
        }
        this.renderer.render(this.scene, this.camera);
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startGame: () => this.startRun(),
      restartRun: () => this.startRun(),
      teleportToFloor: (floor: number) => this.teleportFloor(floor),
      teleportToSection: (section: number) => this.teleportFloor(section),
      teleportToSkyRoute: () => this.teleportSkyRoute(),
      teleportToGoal: (tier: GoalTier = 'gold') => {
        if (this.screen !== 'playing') this.startRun();
        this.countdownTimer = 0;
        this.goBannerTimer = 0;
        this.lastCountdownStep = -1;
        this.hideCountdownOverlay();
        const targetFloor = tier === 'gold' ? 5 : tier === 'silver' ? 3 : 1;
        const y = this.course.floorHeights[targetFloor - 1];
        this.player.x = 0;
        this.player.y = y;
        this.player.z = this.course.goalZ - 0.5;
        this.player.vz = -6;
        this.player.grounded = true;
        this.player.currentSection = targetFloor;
        for (let i = 0; i < 10; i++) {
          this.stepSimulation(this.fixedDt);
        }
        this.renderer.render(this.scene, this.camera);
      },
    };
  }
}

const game = new KohakuParkourGame();
void game.init();
