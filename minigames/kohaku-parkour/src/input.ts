import type { InputState } from './types';

export class ParkourInput {
  private keys = new Set<string>();
  private jumpEdge = false;
  private slideEdge = false;
  private restartEdge = false;

  // Touch state (multi-touch independent pointer IDs)
  private stickPointerId: number | null = null;
  private stickCenterX = 0;
  private stickCenterY = 0;
  private stickX = 0;
  private stickY = 0;
  private readonly stickMaxRadius = 42;

  private jumpPointerId: number | null = null;
  private slidePointerId: number | null = null;
  private touchJumpHeld = false;
  private touchSlideHeld = false;

  private prevGamepadJump = false;
  private prevGamepadSlide = false;

  public usingTouch = false;

  private touchContainer: HTMLElement | null = null;
  private stickZone: HTMLElement | null = null;
  private stickNub: HTMLElement | null = null;
  private btnJump: HTMLElement | null = null;
  private btnSlide: HTMLElement | null = null;

  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onBlurBound: () => void;

  constructor() {
    this.usingTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window);

    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);

    this.bindTouchDom();
  }

  private bindTouchDom(): void {
    this.touchContainer = document.getElementById('touch-controls');
    this.stickZone = document.getElementById('stick-zone');
    this.stickNub = document.getElementById('stick-nub');
    this.btnJump = document.getElementById('btn-jump');
    this.btnSlide = document.getElementById('btn-slide');

    if (this.stickZone) {
      this.stickZone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (this.stickPointerId !== null) return;
        this.usingTouch = true;
        this.stickPointerId = e.pointerId;
        this.stickZone?.setPointerCapture(e.pointerId);
        const rect = this.stickZone!.getBoundingClientRect();
        this.stickCenterX = rect.left + rect.width * 0.5;
        this.stickCenterY = rect.top + rect.height * 0.5;
        this.updateStick(e.clientX, e.clientY);
      });

      this.stickZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        this.updateStick(e.clientX, e.clientY);
      });

      const endStick = (e: PointerEvent) => {
        if (e.pointerId !== this.stickPointerId) return;
        this.stickPointerId = null;
        this.stickX = 0;
        this.stickY = 0;
        if (this.stickNub) this.stickNub.style.transform = 'translate(0px, 0px)';
      };
      this.stickZone.addEventListener('pointerup', endStick);
      this.stickZone.addEventListener('pointercancel', endStick);
    }

    if (this.btnJump) {
      this.btnJump.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.usingTouch = true;
        this.jumpPointerId = e.pointerId;
        this.btnJump?.setPointerCapture(e.pointerId);
        this.touchJumpHeld = true;
        this.jumpEdge = true;
        this.btnJump?.classList.add('pressed');
      });
      const endJump = (e: PointerEvent) => {
        if (e.pointerId !== this.jumpPointerId) return;
        this.jumpPointerId = null;
        this.touchJumpHeld = false;
        this.btnJump?.classList.remove('pressed');
      };
      this.btnJump.addEventListener('pointerup', endJump);
      this.btnJump.addEventListener('pointercancel', endJump);
    }

    if (this.btnSlide) {
      this.btnSlide.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.usingTouch = true;
        this.slidePointerId = e.pointerId;
        this.btnSlide?.setPointerCapture(e.pointerId);
        this.touchSlideHeld = true;
        this.slideEdge = true;
        this.btnSlide?.classList.add('pressed');
      });
      const endSlide = (e: PointerEvent) => {
        if (e.pointerId !== this.slidePointerId) return;
        this.slidePointerId = null;
        this.touchSlideHeld = false;
        this.btnSlide?.classList.remove('pressed');
      };
      this.btnSlide.addEventListener('pointerup', endSlide);
      this.btnSlide.addEventListener('pointercancel', endSlide);
    }
  }

  private updateStick(clientX: number, clientY: number): void {
    const dx = clientX - this.stickCenterX;
    const dy = clientY - this.stickCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.stickMaxRadius);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 4 ? (Math.cos(ang) * clamped) / this.stickMaxRadius : 0;
    const ny = dist > 4 ? (Math.sin(ang) * clamped) / this.stickMaxRadius : 0;
    this.stickX = nx;
    this.stickY = -ny; // screen up -> positive forward
    if (this.stickNub) {
      this.stickNub.style.transform = `translate(${(nx * this.stickMaxRadius).toFixed(1)}px, ${(ny * this.stickMaxRadius).toFixed(1)}px)`;
    }
  }

  setTouchControlsVisible(visible: boolean): void {
    if (!this.touchContainer) return;
    if (visible && this.usingTouch) {
      this.touchContainer.classList.add('active');
    } else {
      this.touchContainer.classList.remove('active');
    }
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      if (code === 'Space') this.jumpEdge = true;
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyC' || code === 'ControlLeft') {
        this.slideEdge = true;
      }
      if (code === 'KeyR') this.restartEdge = true;
    }
    this.keys.add(code);
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private onBlur(): void {
    this.keys.clear();
    this.stickPointerId = null;
    this.stickX = 0;
    this.stickY = 0;
    this.touchJumpHeld = false;
    this.touchSlideHeld = false;
    if (this.stickNub) this.stickNub.style.transform = 'translate(0px, 0px)';
    this.btnJump?.classList.remove('pressed');
    this.btnSlide?.classList.remove('pressed');
  }

  poll(): InputState {
    let moveX = 0;
    let moveY = 0;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveY -= 1;

    // Blend virtual stick (prioritize full responsive horizontal steering)
    if (Math.hypot(this.stickX, this.stickY) > 0.05) {
      moveX = Math.max(-1, Math.min(1, this.stickX * 1.18));
      moveY = this.stickY;
    }

    let jumpHeld = this.keys.has('Space') || this.touchJumpHeld;
    let slideHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyC') ||
      this.keys.has('ControlLeft') ||
      this.touchSlideHeld;

    let jumpPressed = this.jumpEdge;
    let slidePressed = this.slideEdge;
    const restartPressed = this.restartEdge;

    // Hardware gamepad support
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const ax = Math.abs(pad.axes[0] ?? 0) > 0.14 ? pad.axes[0] : 0;
      const ay = Math.abs(pad.axes[1] ?? 0) > 0.18 ? -(pad.axes[1] ?? 0) : 0;
      if (Math.abs(ax) > 0.14) {
        moveX = Math.max(-1, Math.min(1, ax * 1.15));
      }
      if (Math.abs(ay) > 0.18) {
        moveY = ay;
      }
      const gpJump = Boolean(pad.buttons[0]?.pressed);
      const gpSlide = Boolean(pad.buttons[1]?.pressed || pad.buttons[2]?.pressed || pad.buttons[4]?.pressed);
      if (gpJump && !this.prevGamepadJump) jumpPressed = true;
      if (gpSlide && !this.prevGamepadSlide) slidePressed = true;
      jumpHeld = jumpHeld || gpJump;
      slideHeld = slideHeld || gpSlide;
      this.prevGamepadJump = gpJump;
      this.prevGamepadSlide = gpSlide;
      break;
    }

    // Consume edges
    this.jumpEdge = false;
    this.slideEdge = false;
    this.restartEdge = false;

    return {
      moveX,
      moveY,
      jumpHeld,
      jumpPressed,
      slideHeld,
      slidePressed,
      restartPressed,
      usingTouch: this.usingTouch,
    };
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}
