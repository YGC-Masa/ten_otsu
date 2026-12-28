export interface InputSnapshot {
  moveX: number;
  moveDir: -1 | 0 | 1;
  jumpHeld: boolean;
  jumpPressed: boolean;
  wirePressed: boolean;
}

const STICK_DEADZONE = 0.12;

export class InputManager {
  private keys = new Set<string>();
  private stickPointerId: number | null = null;
  private stickX = 0;

  private touchJumpIds = new Set<number>();
  private touchWireIds = new Set<number>();

  private jumpQueued = false;
  private wireQueued = false;

  private prevGamepadJump = false;
  private prevGamepadWire = false;

  private synthetic: {
    left: boolean;
    right: boolean;
    moveX?: number;
    jump: boolean;
    wire: boolean;
  } = {
    left: false,
    right: false,
    moveX: undefined,
    jump: false,
    wire: false,
  };
  private prevSyntheticJump = false;
  private prevSyntheticWire = false;

  private stickEl: HTMLElement | null;
  private knobEl: HTMLElement | null;
  private btnJump: HTMLElement | null;
  private btnWire: HTMLElement | null;

  private onFirstGestureCallback?: () => void;
  private touchEnabled = true;

  constructor(onFirstGesture?: () => void) {
    this.onFirstGestureCallback = onFirstGesture;
    this.stickEl = document.getElementById('analog-stick');
    this.knobEl = document.getElementById('analog-knob');
    this.btnJump = document.getElementById('btn-jump');
    this.btnWire = document.getElementById('btn-wire');

    this.bindKeyboard();
    this.bindAnalogStick();
    this.bindTouchButtons();
    this.bindFocusReset();
  }

  private notifyGesture(): void {
    if (this.onFirstGestureCallback) {
      this.onFirstGestureCallback();
    }
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.notifyGesture();
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);

      if (!wasDown) {
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.jumpQueued = true;
        }
        if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
          this.wireQueued = true;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  private bindFocusReset(): void {
    window.addEventListener('blur', () => {
      this.clearAll();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.clearAll();
      }
    });
  }

  private updateStickFromClientX(clientX: number): void {
    if (!this.stickEl) return;
    const rect = this.stickEl.getBoundingClientRect();
    if (rect.width <= 0) return;

    const centerX = rect.left + rect.width * 0.5;
    const knobWidth = this.knobEl ? this.knobEl.getBoundingClientRect().width : rect.width * 0.42;
    const maxRadius = Math.max(1, (rect.width - knobWidth) * 0.5);

    const dx = clientX - centerX;
    const clampedDx = Math.max(-maxRadius, Math.min(maxRadius, dx));
    const rawNorm = clampedDx / maxRadius;
    const absNorm = Math.abs(rawNorm);

    if (absNorm <= STICK_DEADZONE) {
      this.stickX = 0;
    } else {
      const remapped = Math.min(1, (absNorm - STICK_DEADZONE) / (1 - STICK_DEADZONE));
      this.stickX = Math.sign(rawNorm) * remapped;
    }

    if (this.knobEl) {
      this.knobEl.style.transform = `translate3d(${clampedDx.toFixed(1)}px, 0px, 0px)`;
    }
    this.stickEl.setAttribute('aria-valuenow', String(Math.round(this.stickX * 100)));
  }

  private resetStick(): void {
    if (this.stickPointerId !== null && this.stickEl) {
      try {
        if (this.stickEl.hasPointerCapture(this.stickPointerId)) {
          this.stickEl.releasePointerCapture(this.stickPointerId);
        }
      } catch {
        // Ignore if pointer capture is already released or unsupported
      }
    }
    this.stickPointerId = null;
    this.stickX = 0;
    this.stickEl?.classList.remove('dragging');
    this.stickEl?.setAttribute('aria-valuenow', '0');
    if (this.knobEl) {
      this.knobEl.style.transform = 'translate3d(0px, 0px, 0px)';
    }
  }

  private bindAnalogStick(): void {
    const el = this.stickEl;
    if (!el) return;

    const handleDown = (e: PointerEvent) => {
      if (!this.touchEnabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.stickPointerId !== null) return;
      e.preventDefault();
      this.notifyGesture();

      this.stickPointerId = e.pointerId;
      el.classList.add('dragging');
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Window-level listeners still track pointermove/up/cancel by pointerId
      }
      this.updateStickFromClientX(e.clientX);
    };

    const handleMove = (e: PointerEvent) => {
      if (this.stickPointerId === null || e.pointerId !== this.stickPointerId) return;
      this.updateStickFromClientX(e.clientX);
    };

    const handleUpOrCancel = (e: PointerEvent) => {
      if (this.stickPointerId === null || e.pointerId !== this.stickPointerId) return;
      this.resetStick();
    };

    el.addEventListener('pointerdown', handleDown);
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUpOrCancel);
    window.addEventListener('pointercancel', handleUpOrCancel);
  }

  private bindTouchButton(
    el: HTMLElement | null,
    activeSet: Set<number>,
    onPress?: () => void,
  ): void {
    if (!el) return;

    const handleDown = (e: PointerEvent) => {
      if (!this.touchEnabled) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      this.notifyGesture();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if synthetic event lacks active pointer
      }
      const wasEmpty = activeSet.size === 0;
      activeSet.add(e.pointerId);
      el.classList.add('pressed');
      if (wasEmpty && onPress) {
        onPress();
      }
    };

    const handleUp = (e: PointerEvent) => {
      if (!activeSet.has(e.pointerId)) return;
      activeSet.delete(e.pointerId);
      if (activeSet.size === 0) {
        el.classList.remove('pressed');
      }
    };

    el.addEventListener('pointerdown', handleDown);
    el.addEventListener('pointerup', handleUp);
    el.addEventListener('pointercancel', handleUp);
    el.addEventListener('lostpointercapture', handleUp);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
  }

  private bindTouchButtons(): void {
    this.bindTouchButton(this.btnJump, this.touchJumpIds, () => {
      this.jumpQueued = true;
    });
    this.bindTouchButton(this.btnWire, this.touchWireIds, () => {
      this.wireQueued = true;
    });

    window.addEventListener(
      'touchstart',
      () => {
        this.notifyGesture();
      },
      { passive: true },
    );
  }

  setTouchEnabled(enabled: boolean): void {
    this.touchEnabled = enabled;
    if (!enabled) {
      this.resetStick();
      this.touchJumpIds.clear();
      this.touchWireIds.clear();
      this.jumpQueued = false;
      this.wireQueued = false;
      this.btnJump?.classList.remove('pressed');
      this.btnWire?.classList.remove('pressed');
    }
  }

  setSyntheticInput(opts: {
    left?: boolean;
    right?: boolean;
    moveX?: number;
    jump?: boolean;
    wire?: boolean;
  }): void {
    if (opts.left !== undefined) this.synthetic.left = opts.left;
    if (opts.right !== undefined) this.synthetic.right = opts.right;
    if (opts.moveX !== undefined) this.synthetic.moveX = opts.moveX;
    if (opts.jump !== undefined) this.synthetic.jump = opts.jump;
    if (opts.wire !== undefined) this.synthetic.wire = opts.wire;
  }

  clearAll(): void {
    this.keys.clear();
    this.resetStick();
    this.touchJumpIds.clear();
    this.touchWireIds.clear();
    this.jumpQueued = false;
    this.wireQueued = false;
    this.btnJump?.classList.remove('pressed');
    this.btnWire?.classList.remove('pressed');
  }

  poll(): InputSnapshot {
    let gpMoveX = 0;
    let gpJump = false;
    let gpWire = false;

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const dpadLeft = Boolean(pad.buttons[14]?.pressed);
      const dpadRight = Boolean(pad.buttons[15]?.pressed);
      if (dpadLeft && !dpadRight) {
        gpMoveX = -1;
      } else if (dpadRight && !dpadLeft) {
        gpMoveX = 1;
      } else {
        const ax = pad.axes[0] ?? 0;
        const absAx = Math.abs(ax);
        if (absAx > STICK_DEADZONE) {
          gpMoveX = Math.sign(ax) * Math.min(1, (absAx - STICK_DEADZONE) / (1 - STICK_DEADZONE));
        }
      }
      if (pad.buttons[0]?.pressed) gpJump = true;
      if (pad.buttons[1]?.pressed || pad.buttons[2]?.pressed || pad.buttons[5]?.pressed) {
        gpWire = true;
      }
    }

    if (gpJump && !this.prevGamepadJump) this.jumpQueued = true;
    if (gpWire && !this.prevGamepadWire) this.wireQueued = true;
    this.prevGamepadJump = gpJump;
    this.prevGamepadWire = gpWire;

    if (this.synthetic.jump && !this.prevSyntheticJump) this.jumpQueued = true;
    if (this.synthetic.wire && !this.prevSyntheticWire) this.wireQueued = true;
    this.prevSyntheticJump = this.synthetic.jump;
    this.prevSyntheticWire = this.synthetic.wire;

    const keyLeft = this.keys.has('ArrowLeft') || this.keys.has('KeyA');
    const keyRight = this.keys.has('ArrowRight') || this.keys.has('KeyD');
    const keyDir = keyLeft && !keyRight ? -1 : keyRight && !keyLeft ? 1 : 0;

    let synMoveX = 0;
    if (this.synthetic.moveX !== undefined && this.synthetic.moveX !== 0) {
      synMoveX = Math.max(-1, Math.min(1, this.synthetic.moveX));
    } else if (this.synthetic.left && !this.synthetic.right) {
      synMoveX = -1;
    } else if (this.synthetic.right && !this.synthetic.left) {
      synMoveX = 1;
    }

    let moveX = 0;
    if (keyDir !== 0) {
      moveX = keyDir;
    } else if (synMoveX !== 0) {
      moveX = synMoveX;
    } else if (this.stickX !== 0) {
      moveX = this.stickX;
    } else if (gpMoveX !== 0) {
      moveX = gpMoveX;
    }

    const moveDir: -1 | 0 | 1 = moveX > 0 ? 1 : moveX < 0 ? -1 : 0;

    const jumpHeld =
      this.keys.has('Space') ||
      this.keys.has('ArrowUp') ||
      this.keys.has('KeyW') ||
      this.touchJumpIds.size > 0 ||
      gpJump ||
      this.synthetic.jump;

    const jumpPressed = this.jumpQueued;
    const wirePressed = this.wireQueued;
    this.jumpQueued = false;
    this.wireQueued = false;

    return {
      moveX,
      moveDir,
      jumpHeld,
      jumpPressed,
      wirePressed,
    };
  }
}
