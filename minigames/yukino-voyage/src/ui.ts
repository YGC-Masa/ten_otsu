import type { HudSnapshot, LeaderboardEntry, RadarSnapshot, ScoreBreakdown } from './types';
import type { NavalGame } from './game';
import { loadTop5 } from './storage';

export class GameUI {
  private game: NavalGame;

  private screenTitle = document.getElementById('screen-title')!;
  private hud = document.getElementById('hud')!;
  private countdownOverlay = document.getElementById('countdown-overlay')!;
  private countdownNum = document.getElementById('countdown-num')!;
  private countdownSub = document.getElementById('countdown-sub')!;
  private screenResult = document.getElementById('screen-result')!;

  private modalHowto = document.getElementById('modal-howto')!;
  private modalRanking = document.getElementById('modal-ranking')!;
  private modalPause = document.getElementById('modal-pause')!;

  private btnStart = document.getElementById('btn-start') as HTMLButtonElement;
  private btnHowto = document.getElementById('btn-howto')!;
  private btnRanking = document.getElementById('btn-ranking')!;
  private btnCloseHowto = document.getElementById('btn-close-howto')!;
  private btnCloseRanking = document.getElementById('btn-close-ranking')!;

  private btnPause = document.getElementById('btn-pause')!;
  private btnResume = document.getElementById('btn-resume')!;
  private btnPauseRetry = document.getElementById('btn-pause-retry')!;
  private btnPauseTitle = document.getElementById('btn-pause-title')!;

  private btnRetry = document.getElementById('btn-retry')!;
  private btnToTitle = document.getElementById('btn-to-title')!;

  // HUD readouts
  private hudHpNum = document.getElementById('hud-hp-num')!;
  private hudHpPips = Array.from(document.querySelectorAll<HTMLElement>('#hud-hp-pips .hp-pip'));
  private hudTime = document.getElementById('hud-time')!;
  private hudSunk = document.getElementById('hud-sunk')!;
  private hudTreasure = document.getElementById('hud-treasure')!;
  private hudScore = document.getElementById('hud-score')!;
  private hudSpeed = document.getElementById('hud-speed')!;

  private bossBarFlagship = document.getElementById('boss-bar-flagship')!;
  private bossFillFlagship = document.getElementById('boss-fill-flagship')!;
  private bossHpFlagship = document.getElementById('boss-hp-flagship')!;
  private bossBarKraken = document.getElementById('boss-bar-kraken')!;
  private bossFillKraken = document.getElementById('boss-fill-kraken')!;
  private bossHpKraken = document.getElementById('boss-hp-kraken')!;
  private eventBanner = document.getElementById('event-banner')!;
  private tCrossBanner = document.getElementById('tcross-banner')!;
  private lockReticle = document.getElementById('lock-reticle')!;
  private lockReticleLabel = document.getElementById('lock-reticle-label')!;

  // Mini-Radar
  private radarCanvas = document.getElementById('radar-canvas') as HTMLCanvasElement;
  private radarCtx = this.radarCanvas.getContext('2d');

  // Steering rail, right camera stick, Auto-Lock toggle & Salvo Fire
  private stickSteer = document.getElementById('stick-steer')!;
  private stickSteerKnob = document.getElementById('stick-steer-knob')!;
  private stickCam = document.getElementById('stick-cam')!;
  private stickCamKnob = document.getElementById('stick-cam-knob')!;
  private btnAutoLock = document.getElementById('btn-autolock')!;
  private autoLockStateLabel = document.getElementById('autolock-state')!;
  private btnSalvo = document.getElementById('btn-salvo')!;
  private subSalvo = document.getElementById('sub-salvo')!;
  private gaugeSalvo = document.getElementById('gauge-salvo')!;

  // Bottom multi-touch action buttons (減速 / ダッシュ / Uターン)
  private btnBrake = document.getElementById('btn-brake')!;
  private btnDash = document.getElementById('btn-dash')!;
  private btnUTurn = document.getElementById('btn-uturn')!;
  private subBrake = document.getElementById('sub-brake')!;
  private subDash = document.getElementById('sub-dash')!;
  private subUTurn = document.getElementById('sub-uturn')!;
  private gaugeBrake = document.getElementById('gauge-brake')!;
  private gaugeDash = document.getElementById('gauge-dash')!;
  private gaugeUTurn = document.getElementById('gauge-uturn')!;

  // Result elements
  private resultTitle = document.getElementById('result-title')!;
  private resultQuote = document.getElementById('result-quote')!;
  private resSunkCount = document.getElementById('res-sunk-count')!;
  private resSunkScore = document.getElementById('res-sunk-score')!;
  private resTreasureCount = document.getElementById('res-treasure-count')!;
  private resTreasureScore = document.getElementById('res-treasure-score')!;
  private resBossLabel = document.getElementById('res-boss-label')!;
  private resBossScore = document.getElementById('res-boss-score')!;
  private resSurviveScore = document.getElementById('res-survive-score')!;
  private resTotalScore = document.getElementById('res-total-score')!;
  private resultRankList = document.getElementById('result-rank-list')!;
  private modalRankList = document.getElementById('modal-rank-list')!;

  // Independent multi-touch pointer IDs
  private steerPointerId: number | null = null;
  private camPointerId: number | null = null;
  private salvoPointers = new Set<number>();
  private brakePointers = new Set<number>();
  private dashPointers = new Set<number>();
  private uTurnPointers = new Set<number>();

  constructor(game: NavalGame) {
    this.game = game;
    this.bindButtons();
    this.bindMultiTouchControls();
    this.bindKeyboard();
  }

  markReady(): void {
    this.btnStart.disabled = false;
    this.btnStart.textContent = '出航';
    this.btnStart.setAttribute('data-gate', 'ready');
  }

  private bindButtons(): void {
    this.btnStart.addEventListener('click', () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.startVoyage();
    });

    this.btnHowto.addEventListener('click', () => {
      this.modalHowto.classList.remove('hidden');
    });
    this.btnCloseHowto.addEventListener('click', () => {
      this.modalHowto.classList.add('hidden');
    });

    this.btnRanking.addEventListener('click', async () => {
      const top5 = await loadTop5();
      this.renderRankList(this.modalRankList, top5, null);
      this.modalRanking.classList.remove('hidden');
    });
    this.btnCloseRanking.addEventListener('click', () => {
      this.modalRanking.classList.add('hidden');
    });

    this.btnPause.addEventListener('click', () => {
      this.resetAllInputs();
      this.game.pause();
    });
    this.btnResume.addEventListener('click', () => {
      this.game.resume();
    });
    this.btnPauseRetry.addEventListener('click', () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.startVoyage();
    });
    this.btnPauseTitle.addEventListener('click', () => {
      this.closeAllModals();
      this.resetAllInputs();
      this.game.returnToTitle();
    });

    this.btnRetry.addEventListener('click', () => {
      this.screenResult.classList.add('hidden');
      this.resetAllInputs();
      this.game.startVoyage();
    });
    this.btnToTitle.addEventListener('click', () => {
      this.screenResult.classList.add('hidden');
      this.resetAllInputs();
      this.game.returnToTitle();
    });
  }

  private closeAllModals(): void {
    this.modalHowto.classList.add('hidden');
    this.modalRanking.classList.add('hidden');
    this.modalPause.classList.add('hidden');
  }

  private resetAllInputs(): void {
    this.game.keyTurnLeft = false;
    this.game.keyTurnRight = false;
    this.game.keyCamLeft = false;
    this.game.keyCamRight = false;
    this.game.keyCamUp = false;
    this.game.keyCamDown = false;
    this.game.keySalvo = false;
    this.game.keyBrake = false;
    this.game.holdSalvo = false;
    this.game.holdBrake = false;
    this.game.stickSteerX = 0;
    this.game.stickCamX = 0;
    this.game.stickCamY = 0;
    this.steerPointerId = null;
    this.camPointerId = null;
    this.salvoPointers.clear();
    this.brakePointers.clear();
    this.dashPointers.clear();
    this.uTurnPointers.clear();
    this.btnSalvo.classList.remove('pressed');
    this.btnBrake.classList.remove('pressed');
    this.btnDash.classList.remove('pressed');
    this.btnUTurn.classList.remove('pressed');
  }

  private bindHorizontalSlider(
    rail: HTMLElement,
    getPointerId: () => number | null,
    setPointerId: (id: number | null) => void,
    onValue: (x: number) => void,
  ): void {
    const updateFromClientX = (clientX: number) => {
      const rect = rail.getBoundingClientRect();
      const maxX = Math.max(1, rect.width * 0.5 - 20);
      const cx = rect.left + rect.width * 0.5;
      const dx = Math.max(-1, Math.min(1, (clientX - cx) / maxX));
      onValue(dx);
    };

    rail.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (getPointerId() !== null) return;
      setPointerId(e.pointerId);
      try {
        rail.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture failure
      }
      updateFromClientX(e.clientX);
    });

    rail.addEventListener('pointermove', (e) => {
      if (e.pointerId !== getPointerId()) return;
      e.preventDefault();
      updateFromClientX(e.clientX);
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== getPointerId()) return;
      setPointerId(null);
      onValue(0);
    };
    rail.addEventListener('pointerup', release);
    rail.addEventListener('pointercancel', release);
    rail.addEventListener('lostpointercapture', release);
  }

  private bindAnalogStick(
    pad: HTMLElement,
    getPointerId: () => number | null,
    setPointerId: (id: number | null) => void,
    onVector: (x: number, y: number) => void,
  ): void {
    const updateFromClient = (clientX: number, clientY: number) => {
      const rect = pad.getBoundingClientRect();
      const maxR = Math.max(1, rect.width * 0.42);
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = (clientX - cx) / maxR;
      let dy = (cy - clientY) / maxR; // up is positive +1
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      onVector(dx, dy);
    };

    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (getPointerId() !== null) return;
      setPointerId(e.pointerId);
      try {
        pad.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture failure
      }
      updateFromClient(e.clientX, e.clientY);
    });

    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== getPointerId()) return;
      e.preventDefault();
      updateFromClient(e.clientX, e.clientY);
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== getPointerId()) return;
      setPointerId(null);
      onVector(0, 0);
    };
    pad.addEventListener('pointerup', release);
    pad.addEventListener('pointercancel', release);
    pad.addEventListener('lostpointercapture', release);
  }

  private bindMultiTouchControls(): void {
    // Left horizontal rail: Left/Right Steering only (no vertical input)
    this.bindHorizontalSlider(
      this.stickSteer,
      () => this.steerPointerId,
      (id) => {
        this.steerPointerId = id;
      },
      (x) => {
        this.game.stickSteerX = x;
      },
    );

    // Right stick: 360° Camera Orbit (X) & Pitch (Y)
    this.bindAnalogStick(
      this.stickCam,
      () => this.camPointerId,
      (id) => {
        this.camPointerId = id;
      },
      (x, y) => {
        this.game.stickCamX = x;
        this.game.stickCamY = y;
      },
    );

    // Auto-Lock ON/OFF toggle button directly above right stick
    this.btnAutoLock.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.game.toggleAutoLock();
    });

    // Unified Salvo Fire ("一斉射撃") button centered (multi-touch hold-to-rapid-fire)
    this.btnSalvo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.salvoPointers.add(e.pointerId);
      try {
        this.btnSalvo.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.game.holdSalvo = true;
      this.btnSalvo.classList.add('pressed');
    });
    const releaseSalvo = (e: PointerEvent) => {
      this.salvoPointers.delete(e.pointerId);
      if (this.salvoPointers.size === 0) {
        this.game.holdSalvo = false;
        if (!this.game.keySalvo) {
          this.btnSalvo.classList.remove('pressed');
        }
      }
    };
    this.btnSalvo.addEventListener('pointerup', releaseSalvo);
    this.btnSalvo.addEventListener('pointercancel', releaseSalvo);
    this.btnSalvo.addEventListener('lostpointercapture', releaseSalvo);

    // Brake ("減速") button (independent multi-touch hold: 35% cruise speed while held)
    this.btnBrake.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.brakePointers.add(e.pointerId);
      try {
        this.btnBrake.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.game.holdBrake = true;
      this.btnBrake.classList.add('pressed');
    });
    const releaseBrake = (e: PointerEvent) => {
      this.brakePointers.delete(e.pointerId);
      if (this.brakePointers.size === 0) {
        this.game.holdBrake = false;
        if (!this.game.keyBrake) {
          this.btnBrake.classList.remove('pressed');
        }
      }
    };
    this.btnBrake.addEventListener('pointerup', releaseBrake);
    this.btnBrake.addEventListener('pointercancel', releaseBrake);
    this.btnBrake.addEventListener('lostpointercapture', releaseBrake);

    // Dash ("ダッシュ") button (independent tap)
    this.btnDash.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dashPointers.add(e.pointerId);
      try {
        this.btnDash.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.btnDash.classList.add('pressed');
      this.game.triggerTurbo();
    });
    const releaseDash = (e: PointerEvent) => {
      this.dashPointers.delete(e.pointerId);
      if (this.dashPointers.size === 0) {
        this.btnDash.classList.remove('pressed');
      }
    };
    this.btnDash.addEventListener('pointerup', releaseDash);
    this.btnDash.addEventListener('pointercancel', releaseDash);
    this.btnDash.addEventListener('lostpointercapture', releaseDash);

    // U-Turn ("Uターン") button (independent 1-tap 180° smooth turn, 3s cooldown)
    this.btnUTurn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.uTurnPointers.add(e.pointerId);
      try {
        this.btnUTurn.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
      this.btnUTurn.classList.add('pressed');
      this.game.triggerUTurn();
    });
    const releaseUTurn = (e: PointerEvent) => {
      this.uTurnPointers.delete(e.pointerId);
      if (this.uTurnPointers.size === 0) {
        this.btnUTurn.classList.remove('pressed');
      }
    };
    this.btnUTurn.addEventListener('pointerup', releaseUTurn);
    this.btnUTurn.addEventListener('pointercancel', releaseUTurn);
    this.btnUTurn.addEventListener('lostpointercapture', releaseUTurn);
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyA') {
        this.game.keyTurnLeft = true;
      } else if (e.code === 'KeyD') {
        this.game.keyTurnRight = true;
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.game.keyCamLeft = true;
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.game.keyCamRight = true;
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        this.game.keyCamUp = true;
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        this.game.keyCamDown = true;
      } else if (e.code === 'KeyC') {
        if (!e.repeat) {
          this.game.toggleAutoLock();
        }
      } else if (e.code === 'KeyF') {
        this.game.keySalvo = true;
        this.btnSalvo.classList.add('pressed');
      } else if (e.code === 'KeyZ') {
        this.game.keyBrake = true;
        this.btnBrake.classList.add('pressed');
      } else if (e.code === 'KeyX') {
        if (!e.repeat) {
          this.btnUTurn.classList.add('pressed');
          this.game.triggerUTurn();
        }
      } else if (e.code === 'Space') {
        if (this.game.screen === 'playing') {
          e.preventDefault();
          if (!e.repeat) {
            this.btnDash.classList.add('pressed');
            this.game.triggerTurbo();
          }
        }
      } else if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.game.screen === 'playing' || this.game.screen === 'countdown') {
          this.resetAllInputs();
          this.game.pause();
        } else if (this.game.screen === 'paused') {
          this.game.resume();
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'KeyA') {
        this.game.keyTurnLeft = false;
      } else if (e.code === 'KeyD') {
        this.game.keyTurnRight = false;
      } else if (e.code === 'ArrowLeft') {
        this.game.keyCamLeft = false;
      } else if (e.code === 'ArrowRight') {
        this.game.keyCamRight = false;
      } else if (e.code === 'ArrowUp') {
        this.game.keyCamUp = false;
      } else if (e.code === 'ArrowDown') {
        this.game.keyCamDown = false;
      } else if (e.code === 'KeyF') {
        this.game.keySalvo = false;
        if (this.salvoPointers.size === 0) {
          this.btnSalvo.classList.remove('pressed');
        }
      } else if (e.code === 'KeyZ') {
        this.game.keyBrake = false;
        if (this.brakePointers.size === 0) {
          this.btnBrake.classList.remove('pressed');
        }
      } else if (e.code === 'KeyX') {
        if (this.uTurnPointers.size === 0) {
          this.btnUTurn.classList.remove('pressed');
        }
      } else if (e.code === 'Space') {
        if (this.dashPointers.size === 0) {
          this.btnDash.classList.remove('pressed');
        }
      }
    });

    window.addEventListener('blur', () => {
      this.resetAllInputs();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.resetAllInputs();
      }
    });
  }

  private renderRadar(radar: RadarSnapshot): void {
    const ctx = this.radarCtx;
    if (!ctx) return;

    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const radius = w * 0.45;

    ctx.clearRect(0, 0, w, h);

    // Range rings & compass crosshairs
    ctx.strokeStyle = 'rgba(118, 212, 255, 0.24)';
    ctx.lineWidth = 1.5;
    for (const f of [0.35, 0.7, 1.0]) {
      ctx.beginPath();
      ctx.arc(cx, cy, radius * f, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius);
    ctx.lineTo(cx, cy + radius);
    ctx.moveTo(cx - radius, cy);
    ctx.lineTo(cx + radius, cy);
    ctx.stroke();

    // "N" North marker
    ctx.fillStyle = 'rgba(255, 229, 145, 0.85)';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('N', cx, 4);

    // Camera FOV cone (world-space, north = -Z = canvas up)
    const camCanvasAng = -Math.PI * 0.5 - radar.camWorldYaw;
    const halfFov = Math.max(0.25, Math.min(1.1, radar.fovRad * 0.55));
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 0.96, camCanvasAng - halfFov, camCanvasAng + halfFov);
    ctx.closePath();
    ctx.fillStyle = 'rgba(118, 212, 255, 0.20)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(140, 230, 255, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Subtle player broadside ±45° arcs on radar (aligned with 1.3x playerRange)
    const playerCanvasAng = -Math.PI * 0.5 - radar.playerYaw;
    const broadsideR = Math.min(radius * 0.96, (radar.playerRange / radar.range) * radius);
    ctx.save();
    ctx.fillStyle = 'rgba(124, 232, 255, 0.14)';
    for (const sideAng of [playerCanvasAng - Math.PI * 0.5, playerCanvasAng + Math.PI * 0.5]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, broadsideR, sideAng - Math.PI * 0.25, sideAng + Math.PI * 0.25);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Treasure chests (gold dots)
    for (const c of radar.chests) {
      const rx = (c.dx / radar.range) * radius;
      const ry = (c.dz / radar.range) * radius;
      if (Math.hypot(rx, ry) > radius * 0.94) continue;
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(cx + rx, cy + ry, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemy ships & Giant Kraken (purple marker) clamped to radar edge if distant
    for (const e of radar.enemies) {
      let rx = (e.dx / radar.range) * radius;
      let ry = (e.dz / radar.range) * radius;
      const d = Math.hypot(rx, ry);
      const maxD = radius * 0.9;
      if (d > maxD) {
        rx = (rx / d) * maxD;
        ry = (ry / d) * maxD;
      }
      const ex = cx + rx;
      const ey = cy + ry;

      if (e.kind === 'kraken') {
        // Distinct glowing purple boss marker for Giant Kraken
        ctx.save();
        ctx.translate(ex, ey);
        ctx.beginPath();
        const spikes = 6;
        for (let s = 0; s < spikes * 2; s++) {
          const r = s % 2 === 0 ? 10.5 : 5.4;
          const a = (s / (spikes * 2)) * Math.PI * 2;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#c44dff';
        ctx.fill();
        ctx.strokeStyle = '#f6dcff';
        ctx.lineWidth = 2.0;
        ctx.stroke();
        ctx.restore();
        continue;
      }

      const eAng = -Math.PI * 0.5 - e.yaw;
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(eAng);
      const sz = e.kind === 'flagship' ? 9.5 : 6.8;
      ctx.beginPath();
      ctx.moveTo(sz, 0); // bow
      ctx.lineTo(-sz * 0.72, -sz * 0.62);
      ctx.lineTo(-sz * 0.42, 0);
      ctx.lineTo(-sz * 0.72, sz * 0.62);
      ctx.closePath();
      ctx.fillStyle = e.kind === 'flagship' ? '#ffaa2b' : '#ff4d4d';
      ctx.fill();
      ctx.strokeStyle = e.kind === 'flagship' ? '#fff4b8' : '#ffd2d2';
      ctx.lineWidth = e.kind === 'flagship' ? 2.0 : 1.3;
      ctx.stroke();
      ctx.restore();
    }

    // Player ship arrow at center
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(playerCanvasAng);
    ctx.beginPath();
    ctx.moveTo(9.5, 0);
    ctx.lineTo(-6.5, -5.8);
    ctx.lineTo(-3.8, 0);
    ctx.lineTo(-6.5, 5.8);
    ctx.closePath();
    ctx.fillStyle = '#6cf2ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  updateHud(snap: HudSnapshot): void {
    // Screen visibility
    this.screenTitle.classList.toggle('hidden', snap.screen !== 'title');
    this.hud.classList.toggle(
      'hidden',
      snap.screen !== 'playing' && snap.screen !== 'countdown' && snap.screen !== 'paused',
    );
    this.countdownOverlay.classList.toggle('hidden', snap.screen !== 'countdown');
    this.modalPause.classList.toggle('hidden', snap.screen !== 'paused');
    if (snap.screen !== 'gameover') {
      this.screenResult.classList.add('hidden');
    }

    if (snap.screen === 'countdown') {
      const n = Math.max(1, snap.countdownValue);
      this.countdownNum.textContent = String(n);
      this.countdownSub.textContent = n === 1 ? '面舵いっぱーい！' : '出航カウントダウン';
    }

    // HP
    this.hudHpNum.textContent = `${snap.hp}/${snap.maxHp}`;
    for (let i = 0; i < this.hudHpPips.length; i++) {
      this.hudHpPips[i].classList.toggle('lost', i >= snap.hp);
    }

    // Timer & stats
    this.hudTime.textContent = snap.timeLeft.toFixed(1);
    this.hudTime.classList.toggle('urgent', snap.timeLeft <= 15);
    this.hudSunk.textContent = String(snap.sunk);
    this.hudTreasure.textContent = String(snap.treasures);
    this.hudScore.textContent = snap.score.toLocaleString('ja-JP');
    this.hudSpeed.textContent = `${snap.speedKnots} kt`;

    // Flagship bar
    this.bossBarFlagship.classList.toggle('hidden', !snap.flagshipActive);
    if (snap.flagshipActive) {
      const pct = Math.max(0, Math.round(snap.flagshipHpRatio * 100));
      this.bossFillFlagship.style.width = `${pct}%`;
      this.bossHpFlagship.textContent = `${pct}%`;
    }

    // Giant Kraken bar
    this.bossBarKraken.classList.toggle('hidden', !snap.krakenActive);
    if (snap.krakenActive) {
      const pct = Math.max(0, Math.round(snap.krakenHpRatio * 100));
      this.bossFillKraken.style.width = `${pct}%`;
      this.bossHpKraken.textContent = `${pct}%`;
    }

    // Event banner
    if (snap.bannerText) {
      this.eventBanner.textContent = snap.bannerText;
      this.eventBanner.classList.remove('hidden');
    } else {
      this.eventBanner.classList.add('hidden');
    }

    // Crossing the T banner
    if (snap.tCrossBannerText) {
      this.tCrossBanner.textContent = snap.tCrossBannerText;
      this.tCrossBanner.classList.remove('hidden');
    } else {
      this.tCrossBanner.classList.add('hidden');
    }

    // Projected Auto-Lock reticle
    if (snap.lockReticle.visible) {
      this.lockReticle.classList.remove('hidden');
      this.lockReticle.classList.toggle('kraken', snap.lockReticle.isKraken);
      this.lockReticle.style.left = `${(snap.lockReticle.xNorm * 100).toFixed(2)}%`;
      this.lockReticle.style.top = `${(snap.lockReticle.yNorm * 100).toFixed(2)}%`;
      this.lockReticleLabel.textContent = `LOCK: ${snap.lockReticle.label}`;
    } else {
      this.lockReticle.classList.add('hidden');
    }

    // Mini-Radar
    if (snap.screen === 'playing' || snap.screen === 'countdown') {
      this.renderRadar(snap.radar);
    }

    // Horizontal steering knob (X only) & Right camera stick knob (X/Y)
    const railWidth = this.stickSteer.clientWidth || 120;
    const railTravel = Math.max(22, railWidth * 0.5 - 24);
    this.stickSteerKnob.style.transform = `translate(calc(-50% + ${snap.steerX * railTravel}px), -50%)`;

    const camKnobTravel = 23;
    this.stickCamKnob.style.transform = `translate(calc(-50% + ${snap.camStickX * camKnobTravel}px), calc(-50% + ${-snap.camStickY * camKnobTravel}px))`;

    // Auto-Lock ON/OFF toggle button state
    this.btnAutoLock.classList.toggle('active', snap.autoLockEnabled);
    this.autoLockStateLabel.textContent = snap.autoLockEnabled ? 'ON' : 'OFF';

    // Unified Salvo Fire ("一斉射撃") button state
    const salvoAnyTCross = snap.leftTCross || snap.rightTCross;
    const salvoAnyInRange = snap.leftInRange || snap.rightInRange || snap.frontInRange;
    this.btnSalvo.classList.toggle('in-range', salvoAnyInRange && !salvoAnyTCross);
    this.btnSalvo.classList.toggle('t-cross', salvoAnyTCross);
    this.subSalvo.textContent = salvoAnyTCross
      ? '丁字×2！一斉!'
      : salvoAnyInRange
        ? '射界内！3方向'
        : '3方向連射';
    this.gaugeSalvo.style.width = `${Math.round(snap.salvoReloadRatio * 100)}%`;

    // Brake ("減速") button state
    this.btnBrake.classList.toggle('active', snap.braking);
    this.subBrake.textContent = snap.braking ? '減速・小回り中' : '押す間 35%';
    this.gaugeBrake.style.width = `${Math.round(snap.speedRatio * 100)}%`;

    // Dash ("ダッシュ") button state
    this.btnDash.classList.toggle('ready', snap.dashState === 'ready');
    this.btnDash.classList.toggle('active', snap.dashState === 'active');
    this.subDash.textContent =
      snap.dashState === 'active'
        ? '無敵・吸引中！'
        : snap.dashState === 'ready'
          ? '準備OK'
          : '再充填中';
    this.gaugeDash.style.width = `${Math.round(snap.dashRatio * 100)}%`;

    // U-Turn ("Uターン") button state
    this.btnUTurn.classList.toggle('ready', snap.uTurnState === 'ready');
    this.btnUTurn.classList.toggle('active', snap.uTurnState === 'active');
    this.btnUTurn.classList.toggle('cooldown', snap.uTurnState === 'cooldown');
    this.subUTurn.textContent =
      snap.uTurnState === 'active'
        ? '旋回中！'
        : snap.uTurnState === 'cooldown'
          ? `あと ${snap.uTurnCooldown.toFixed(1)}秒`
          : '180°反転';
    this.gaugeUTurn.style.width = `${Math.round(snap.uTurnRatio * 100)}%`;
  }

  showResult(breakdown: ScoreBreakdown, top5: LeaderboardEntry[], runId: string): void {
    this.screenTitle.classList.add('hidden');
    this.hud.classList.add('hidden');
    this.countdownOverlay.classList.add('hidden');
    this.modalPause.classList.add('hidden');
    this.screenResult.classList.remove('hidden');

    if (!breakdown.survived) {
      this.resultTitle.textContent = '沈没… 航海終了';
      this.resultQuote.textContent = '「くぅ〜っ、次は丁字戦法と一斉射撃で絶対に沈まないわよ！」';
    } else if (breakdown.flagshipDefeated && breakdown.krakenDefeated) {
      this.resultTitle.textContent = '両ボス撃破！ 大海原 完全制覇！';
      this.resultQuote.textContent = '「敵旗艦も巨大クラーケンも撃破！ 大海原はあたしのものよっ！」';
    } else if (breakdown.krakenDefeated) {
      this.resultTitle.textContent = '巨大クラーケン撃破！ 完走！';
      this.resultQuote.textContent = '「あの巨大クラーケンを退治したわ！ 次は敵旗艦も沈めるわよっ！」';
    } else if (breakdown.flagshipDefeated) {
      this.resultTitle.textContent = '敵旗艦撃沈！ 大航海 完走！';
      this.resultQuote.textContent = '「敵旗艦を撃沈！ 次はクラーケンも一緒に倒してみせるわっ！」';
    } else {
      this.resultTitle.textContent = '90秒 大航海 完走！';
      this.resultQuote.textContent = '「面舵いっぱーい！ お宝いっぱい手に入れたわねっ！」';
    }

    this.resSunkCount.textContent = String(breakdown.sunkCount);
    this.resSunkScore.textContent = breakdown.sunkScore.toLocaleString('ja-JP');
    this.resTreasureCount.textContent = String(breakdown.treasureCount);
    this.resTreasureScore.textContent = breakdown.treasureScore.toLocaleString('ja-JP');
    this.resBossLabel.textContent =
      breakdown.bossDefeatedCount > 0
        ? `ボス撃破ボーナス (${breakdown.bossDefeatedCount}体)`
        : 'ボス撃破ボーナス';
    this.resBossScore.textContent = breakdown.bossScore.toLocaleString('ja-JP');
    this.resSurviveScore.textContent = breakdown.surviveScore.toLocaleString('ja-JP');
    this.resTotalScore.textContent = breakdown.totalScore.toLocaleString('ja-JP');

    this.renderRankList(this.resultRankList, top5, runId);
  }

  private renderRankList(container: HTMLElement, entries: LeaderboardEntry[], highlightId: string | null): void {
    container.innerHTML = '';
    if (entries.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'rank-empty';
      empty.textContent = 'まだ記録がありません。出航してスコアを残そう！';
      container.appendChild(empty);
      return;
    }

    entries.forEach((entry, idx) => {
      const row = document.createElement('div');
      row.className = 'rank-item' + (highlightId && entry.id === highlightId ? ' highlight' : '');

      const num = document.createElement('div');
      num.className = 'rank-num';
      num.textContent = `${idx + 1}`;

      const info = document.createElement('div');
      info.innerHTML = `<div class="rank-meta">撃沈 ${entry.sunk}隻 / 財宝 ${entry.treasures}個 / ${entry.outcome}</div>`;

      const score = document.createElement('div');
      score.className = 'rank-score';
      score.textContent = entry.score.toLocaleString('ja-JP');

      row.append(num, info, score);
      container.appendChild(row);
    });
  }
}
