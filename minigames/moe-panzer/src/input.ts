export interface InputState {
  moveX: number;      // -1..1 (turn hull or strafe-steer)
  moveY: number;      // -1..1 (+1 forward, -1 reverse)
  isTouchMove: boolean;
  turretTurn: number; // -1..1 (right stick X or ArrowLeft/ArrowRight)
  barrelPitchInput: number; // -1..1 (+1 elevate up, -1 lower down: right stick Y or ArrowUp/ArrowDown)
  fireHeld: boolean;
  bombPressed: boolean;
  lockOnTogglePressed: boolean;
}

export class InputManager {
  public readonly state: InputState = {
    moveX: 0,
    moveY: 0,
    isTouchMove: false,
    turretTurn: 0,
    barrelPitchInput: 0,
    fireHeld: false,
    bombPressed: false,
    lockOnTogglePressed: false,
  };

  private keys = new Set<string>();
  private touchActive = false;

  // Multi-touch pointer tracking
  private leftStickId: number | null = null;
  private rightStickId: number | null = null;
  private firePointerId: number | null = null;

  private leftVec = { x: 0, y: 0 };
  private rightVec = { x: 0, y: 0 };
  private touchFireHeld = false;
  private bombQueued = false;
  private lockOnQueued = false;
  private prevGamepadBomb = false;

  private touchContainer: HTMLElement | null = null;
  private leftZone: HTMLElement | null = null;
  private rightZone: HTMLElement | null = null;
  private leftKnob: HTMLElement | null = null;
  private rightKnob: HTMLElement | null = null;
  private fireBtn: HTMLElement | null = null;
  private bombBtn: HTMLElement | null = null;
  private lockOnBtn: HTMLElement | null = null;

  private onFirstGesture: () => void;

  constructor(onFirstGesture: () => void) {
    this.onFirstGesture = onFirstGesture;
    this.bindKeyboard();
    this.bindTouchDom();
    this.detectCoarsePointer();
  }

  public isTouchDevice(): boolean {
    return this.touchActive;
  }

  public clearQueuedActions(): void {
    this.bombQueued = false;
    this.lockOnQueued = false;
  }

  public setTouchVisible(visible: boolean): void {
    if (!this.touchContainer) return;
    if (visible && this.touchActive) {
      this.touchContainer.classList.remove('hidden');
    } else {
      this.touchContainer.classList.add('hidden');
      this.resetTouch();
    }
  }

  public setBombCooldownVisual(onCooldown: boolean): void {
    if (!this.bombBtn) return;
    this.bombBtn.classList.toggle('cooldown', onCooldown);
  }

  private enableTouchMode(): void {
    if (!this.touchActive) {
      this.touchActive = true;
    }
    document.body.classList.add('touch-device');
  }

  private detectCoarsePointer(): void {
    const coarse =
      window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;
    if (coarse) {
      this.enableTouchMode();
      const hint = document.getElementById('title-controls-hint');
      if (hint) {
        hint.textContent = '左スティック: 走行 / 右スティック: 砲塔・仰角 / 主砲長押し連射 / 後方ボム / ロックオン';
      }
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      this.onFirstGesture();
      const code = e.code;
      if (
        code === 'Space' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown'
      ) {
        e.preventDefault();
      }
      if (code === 'KeyB' && !this.keys.has('KeyB')) {
        this.bombQueued = true;
      }
      if (code === 'KeyL' && !this.keys.has('KeyL')) {
        this.lockOnQueued = true;
      }
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.resetTouch();
    });
  }

  private bindTouchDom(): void {
    this.touchContainer = document.getElementById('touch-controls');
    this.leftZone = document.getElementById('stick-left');
    this.rightZone = document.getElementById('stick-right');
    this.leftKnob = document.getElementById('knob-left');
    this.rightKnob = document.getElementById('knob-right');
    this.fireBtn = document.getElementById('btn-touch-fire');
    this.bombBtn = document.getElementById('btn-touch-bomb');
    this.lockOnBtn = document.getElementById('btn-lockon');

    window.addEventListener(
      'pointerdown',
      (e) => {
        this.onFirstGesture();
        if (e.pointerType === 'touch') {
          this.enableTouchMode();
        }
      },
      { passive: true },
    );

    const handleStick = (
      zone: HTMLElement | null,
      knob: HTMLElement | null,
      vec: { x: number; y: number },
      getId: () => number | null,
      setId: (id: number | null) => void,
    ) => {
      if (!zone) return;
      const updateFromEvent = (e: PointerEvent) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = rect.width * 0.36;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        vec.x = dx / maxR;
        vec.y = -dy / maxR; // up = +1
        if (knob) {
          knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        }
      };

      zone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.touchActive = true;
        if (getId() !== null) return;
        setId(e.pointerId);
        zone.setPointerCapture(e.pointerId);
        updateFromEvent(e);
      });

      zone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== getId()) return;
        e.preventDefault();
        updateFromEvent(e);
      });

      const endStick = (e: PointerEvent) => {
        if (e.pointerId !== getId()) return;
        setId(null);
        vec.x = 0;
        vec.y = 0;
        if (knob) knob.style.transform = 'translate(0px, 0px)';
      };
      zone.addEventListener('pointerup', endStick);
      zone.addEventListener('pointercancel', endStick);
    };

    handleStick(
      this.leftZone,
      this.leftKnob,
      this.leftVec,
      () => this.leftStickId,
      (id) => {
        this.leftStickId = id;
      },
    );
    handleStick(
      this.rightZone,
      this.rightKnob,
      this.rightVec,
      () => this.rightStickId,
      (id) => {
        this.rightStickId = id;
      },
    );

    if (this.fireBtn) {
      this.fireBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.firePointerId = e.pointerId;
        this.fireBtn?.setPointerCapture(e.pointerId);
        this.touchFireHeld = true;
        this.fireBtn?.classList.add('pressed');
      });
      const endFire = (e: PointerEvent) => {
        if (e.pointerId !== this.firePointerId) return;
        this.firePointerId = null;
        this.touchFireHeld = false;
        this.fireBtn?.classList.remove('pressed');
      };
      this.fireBtn.addEventListener('pointerup', endFire);
      this.fireBtn.addEventListener('pointercancel', endFire);
    }

    if (this.bombBtn) {
      this.bombBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.bombQueued = true;
        this.bombBtn?.classList.add('pressed');
        setTimeout(() => this.bombBtn?.classList.remove('pressed'), 120);
      });
    }

    if (this.lockOnBtn) {
      this.lockOnBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFirstGesture();
        if (e.pointerType === 'touch') {
          this.enableTouchMode();
        }
        this.lockOnQueued = true;
        this.lockOnBtn?.classList.add('pressed');
        setTimeout(() => this.lockOnBtn?.classList.remove('pressed'), 120);
      });
    }
  }

  private resetTouch(): void {
    this.leftStickId = null;
    this.rightStickId = null;
    this.firePointerId = null;
    this.leftVec.x = 0;
    this.leftVec.y = 0;
    this.rightVec.x = 0;
    this.rightVec.y = 0;
    this.touchFireHeld = false;
    if (this.leftKnob) this.leftKnob.style.transform = 'translate(0px, 0px)';
    if (this.rightKnob) this.rightKnob.style.transform = 'translate(0px, 0px)';
    this.fireBtn?.classList.remove('pressed');
  }

  public poll(): InputState {
    // Keyboard: WASD for hull movement, ArrowLeft/Right (Q/E) for turret yaw, ArrowUp/Down for barrel elevation
    let kbMoveY = 0;
    let kbMoveX = 0;
    if (this.keys.has('KeyW')) kbMoveY += 1;
    if (this.keys.has('KeyS')) kbMoveY -= 1;
    if (this.keys.has('KeyA')) kbMoveX -= 1;
    if (this.keys.has('KeyD')) kbMoveX += 1;

    let kbTurret = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyQ')) kbTurret += 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyE')) kbTurret -= 1;

    let kbPitch = 0;
    if (this.keys.has('ArrowUp')) kbPitch += 1;
    if (this.keys.has('ArrowDown')) kbPitch -= 1;

    const kbFire = this.keys.has('Space');

    // Hardware Gamepad
    let gpMoveX = 0;
    let gpMoveY = 0;
    let gpTurret = 0;
    let gpPitch = 0;
    let gpFire = false;
    let gpBomb = false;

    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        const lx = Math.abs(pad.axes[0] ?? 0) > 0.18 ? pad.axes[0] : 0;
        const ly = Math.abs(pad.axes[1] ?? 0) > 0.18 ? -pad.axes[1] : 0;
        const rx = Math.abs(pad.axes[2] ?? 0) > 0.18 ? pad.axes[2] : 0;
        const ry = Math.abs(pad.axes[3] ?? 0) > 0.18 ? -pad.axes[3] : 0;
        gpMoveX = lx;
        gpMoveY = ly;
        gpTurret = -rx;
        gpPitch = ry;
        gpFire = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
        gpBomb = Boolean(pad.buttons[1]?.pressed || pad.buttons[6]?.pressed);
        break;
      }
    }
    if (gpBomb && !this.prevGamepadBomb) {
      this.bombQueued = true;
    }
    this.prevGamepadBomb = gpBomb;

    // Combine touch + keyboard + gamepad
    const hasTouchMove = Math.hypot(this.leftVec.x, this.leftVec.y) > 0.12;
    if (hasTouchMove) {
      this.state.moveX = this.leftVec.x;
      this.state.moveY = this.leftVec.y;
      this.state.isTouchMove = true;
    } else if (Math.hypot(gpMoveX, gpMoveY) > 0.15) {
      this.state.moveX = gpMoveX;
      this.state.moveY = gpMoveY;
      this.state.isTouchMove = true;
    } else {
      this.state.moveX = kbMoveX;
      this.state.moveY = kbMoveY;
      this.state.isTouchMove = false;
    }

    const touchTurret = Math.abs(this.rightVec.x) > 0.12 ? -this.rightVec.x : 0;
    const touchPitch = Math.abs(this.rightVec.y) > 0.16 ? this.rightVec.y : 0;
    this.state.turretTurn = Math.abs(touchTurret) > 0.01 ? touchTurret : kbTurret !== 0 ? kbTurret : gpTurret;
    this.state.barrelPitchInput = Math.abs(touchPitch) > 0.01 ? touchPitch : kbPitch !== 0 ? kbPitch : gpPitch;
    this.state.fireHeld = this.touchFireHeld || kbFire || gpFire;
    this.state.bombPressed = this.bombQueued;
    this.bombQueued = false;
    this.state.lockOnTogglePressed = this.lockOnQueued;
    this.lockOnQueued = false;

    return this.state;
  }
}
