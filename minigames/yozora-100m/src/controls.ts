import * as THREE from 'three';

export interface ControlsCallbacks {
  canPlay(): boolean;
  canDraw(): boolean;
  onUnlockAudio(): void;
  onActivateFocus(): void;
  onZoomChange(zoom: number): void;
  onDrawChange(tension: number): void;
  onFire(tension: number): void;
  onCancelDraw(): void;
}

export class KyudoControls {
  // Camera orientation (yaw infinite 360°, pitch clamped)
  public yaw = 0;
  public pitch = 0;

  // Crosshair position in NDC (persists when stick/keys released)
  public reticleX = 0;
  public reticleY = 0;

  // Bow draw tension [0..1]
  public drawTension = 0;

  private readonly maxReticleX = 0.64;
  private readonly maxReticleY = 0.52;
  private readonly minReticleY = -0.58;
  private readonly minPitch = THREE.MathUtils.degToRad(-35);
  private readonly maxPitch = THREE.MathUtils.degToRad(62);
  private readonly minFireTension = 0.05;

  // Virtual stick states (each tracks its own pointerId via setPointerCapture)
  private sightPointerId: number | null = null;
  private sightInput = { x: 0, y: 0 };

  private lookPointerId: number | null = null;
  private lookInput = { x: 0, y: 0 };

  // Canvas drag state (mouse or single-finger background look)
  private canvasPointerId: number | null = null;
  private canvasLastPos = { x: 0, y: 0 };

  // Left-edge vertical zoom bar state
  private zoomPointerId: number | null = null;

  // Right-edge vertical draw bar state
  private drawPointerId: number | null = null;
  private drawStartY = 0;
  private drawMoved = false;

  // Keyboard states
  private keys = new Set<string>();
  private spaceHolding = false;
  private spaceTension = 0;

  private readonly canvas: HTMLCanvasElement;
  private readonly sightStickEl: HTMLElement;
  private readonly sightKnobEl: HTMLElement;
  private readonly lookStickEl: HTMLElement;
  private readonly lookKnobEl: HTMLElement;
  private readonly focusBtnEl: HTMLButtonElement;
  private readonly zoomTrackEl: HTMLElement;
  private readonly zoomKnobEl: HTMLElement;
  private readonly zoomFillEl: HTMLElement;
  private readonly zoomValEl: HTMLElement;
  private readonly drawTrackEl: HTMLElement;
  private readonly drawKnobEl: HTMLElement;
  private readonly drawFillEl: HTMLElement;
  private readonly drawPctEl: HTMLElement;
  private readonly cb: ControlsCallbacks;

  private zoomFactor = 1.0;

  constructor(canvas: HTMLCanvasElement, cb: ControlsCallbacks) {
    this.canvas = canvas;
    this.cb = cb;

    this.sightStickEl = document.getElementById('sight-stick')!;
    this.sightKnobEl = document.getElementById('sight-knob')!;
    this.lookStickEl = document.getElementById('look-stick')!;
    this.lookKnobEl = document.getElementById('look-knob')!;
    this.focusBtnEl = document.getElementById('focus-btn') as HTMLButtonElement;
    this.zoomTrackEl = document.getElementById('zoom-track')!;
    this.zoomKnobEl = document.getElementById('zoom-knob')!;
    this.zoomFillEl = document.getElementById('zoom-fill')!;
    this.zoomValEl = document.getElementById('zoom-bar-val')!;
    this.drawTrackEl = document.getElementById('draw-track')!;
    this.drawKnobEl = document.getElementById('draw-knob')!;
    this.drawFillEl = document.getElementById('draw-fill')!;
    this.drawPctEl = document.getElementById('draw-bar-pct')!;

    this.bindVirtualStick(
      this.sightStickEl,
      this.sightKnobEl,
      () => this.sightPointerId,
      (id) => (this.sightPointerId = id),
      (x, y) => {
        this.sightInput.x = x;
        this.sightInput.y = y;
      }
    );

    this.bindVirtualStick(
      this.lookStickEl,
      this.lookKnobEl,
      () => this.lookPointerId,
      (id) => (this.lookPointerId = id),
      (x, y) => {
        this.lookInput.x = x;
        this.lookInput.y = y;
      }
    );

    this.bindFocusButton();
    this.bindZoomBar();
    this.bindDrawBar();
    this.bindCanvasDrag();
    this.bindKeyboard();
    this.updateZoomBarVisual(1.0);
    this.updateDrawBarVisual(0);
  }

  public setZoomFactor(z: number): void {
    this.zoomFactor = THREE.MathUtils.clamp(z, 1.0, 4.0);
    this.updateZoomBarVisual(this.zoomFactor);
  }

  public resetAim(): void {
    this.yaw = 0;
    this.pitch = 0;
    this.reticleX = 0;
    this.reticleY = 0;
    this.cancelDraw();
  }

  public cancelDraw(): void {
    this.drawPointerId = null;
    this.drawMoved = false;
    this.spaceHolding = false;
    this.spaceTension = 0;
    this.drawTension = 0;
    this.updateDrawBarVisual(0);
    this.cb.onDrawChange(0);
  }

  private bindVirtualStick(
    el: HTMLElement,
    knobEl: HTMLElement,
    getId: () => number | null,
    setId: (id: number | null) => void,
    onMove: (nx: number, ny: number) => void
  ): void {
    const updateFromEvent = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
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
      knobEl.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      onMove(dx / maxR, dy / maxR);
    };

    el.addEventListener('pointerdown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay() || getId() !== null) return;
      e.preventDefault();
      e.stopPropagation();
      setId(e.pointerId);
      el.setPointerCapture(e.pointerId);
      updateFromEvent(e);
    });

    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== getId()) return;
      e.preventDefault();
      updateFromEvent(e);
    });

    const endStick = (e: PointerEvent) => {
      if (e.pointerId !== getId()) return;
      setId(null);
      if (el.hasPointerCapture(e.pointerId)) {
        el.releasePointerCapture(e.pointerId);
      }
      knobEl.style.transform = 'translate3d(0px, 0px, 0)';
      onMove(0, 0);
    };

    el.addEventListener('pointerup', endStick);
    el.addEventListener('pointercancel', endStick);
  }

  private bindFocusButton(): void {
    this.focusBtnEl.addEventListener('pointerdown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay() || this.focusBtnEl.disabled) return;
      e.preventDefault();
      e.stopPropagation();
      this.cb.onActivateFocus();
    });
  }

  private bindZoomBar(): void {
    // Top = 4.0x (max zoom), Bottom = 1.0x (normal)
    const calcZoom = (clientY: number): number => {
      const rect = this.zoomTrackEl.getBoundingClientRect();
      const knobH = this.zoomKnobEl.offsetHeight || 40;
      const pad = 6;
      const usable = Math.max(1, rect.height - knobH - pad * 2);
      const relY = clientY - (rect.top + pad + knobH * 0.5);
      const tFromTop = THREE.MathUtils.clamp(relY / usable, 0, 1);
      const tZoom = 1 - tFromTop; // 0 at bottom (1x), 1 at top (4x)
      return 1.0 + tZoom * 3.0;
    };

    this.zoomTrackEl.addEventListener('pointerdown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay() || this.zoomPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.zoomPointerId = e.pointerId;
      this.zoomTrackEl.setPointerCapture(e.pointerId);
      const z = calcZoom(e.clientY);
      this.cb.onZoomChange(z);
    });

    this.zoomTrackEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.zoomPointerId) return;
      e.preventDefault();
      if (!this.cb.canPlay()) return;
      const z = calcZoom(e.clientY);
      this.cb.onZoomChange(z);
    });

    const endZoom = (e: PointerEvent) => {
      if (e.pointerId !== this.zoomPointerId) return;
      this.zoomPointerId = null;
      if (this.zoomTrackEl.hasPointerCapture(e.pointerId)) {
        this.zoomTrackEl.releasePointerCapture(e.pointerId);
      }
    };

    this.zoomTrackEl.addEventListener('pointerup', endZoom);
    this.zoomTrackEl.addEventListener('pointercancel', endZoom);
  }

  public updateZoomBarVisual(zoom: number): void {
    const z = THREE.MathUtils.clamp(zoom, 1.0, 4.0);
    this.zoomValEl.textContent = `${z.toFixed(1)}x`;

    const trackH = this.zoomTrackEl.clientHeight || 220;
    const knobH = this.zoomKnobEl.offsetHeight || 40;
    const usable = Math.max(1, trackH - knobH - 12);
    const tZoom = (z - 1.0) / 3.0; // 0 at bottom, 1 at top
    const yFromTop = (1 - tZoom) * usable;
    this.zoomKnobEl.style.transform = `translate3d(0, ${yFromTop}px, 0)`;
    const fillH = Math.max(0, tZoom * usable + knobH * 0.5);
    this.zoomFillEl.style.height = `${fillH}px`;
  }

  private bindDrawBar(): void {
    const calcTension = (clientY: number): number => {
      const rect = this.drawTrackEl.getBoundingClientRect();
      const knobH = this.drawKnobEl.offsetHeight || 44;
      const pad = 6;
      const usable = Math.max(1, rect.height - knobH - pad * 2);
      const relY = clientY - (rect.top + pad + knobH * 0.5);
      return THREE.MathUtils.clamp(relY / usable, 0, 1);
    };

    this.drawTrackEl.addEventListener('pointerdown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay() || !this.cb.canDraw() || this.drawPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.drawPointerId = e.pointerId;
      this.drawStartY = e.clientY;
      this.drawMoved = false;
      this.drawTrackEl.setPointerCapture(e.pointerId);
      this.drawTension = 0;
      this.updateDrawBarVisual(this.drawTension);
      this.cb.onDrawChange(this.drawTension);
    });

    this.drawTrackEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.drawPointerId) return;
      e.preventDefault();
      if (!this.cb.canDraw()) {
        this.cancelDraw();
        return;
      }
      const dragDeltaY = e.clientY - this.drawStartY;
      if (dragDeltaY > 6) {
        this.drawMoved = true;
      }
      const rect = this.drawTrackEl.getBoundingClientRect();
      const knobH = this.drawKnobEl.offsetHeight || 44;
      const usable = Math.max(1, rect.height - knobH - 12);
      const byTrack = calcTension(e.clientY);
      const byDelta = THREE.MathUtils.clamp(dragDeltaY / usable, 0, 1);
      const tension = this.drawMoved ? Math.max(byDelta, byTrack * (dragDeltaY > 0 ? 1 : 0)) : 0;
      this.drawTension = THREE.MathUtils.clamp(tension, 0, 1);
      this.updateDrawBarVisual(this.drawTension);
      this.cb.onDrawChange(this.drawTension);
    });

    const releaseDraw = (e: PointerEvent, canceled: boolean) => {
      if (e.pointerId !== this.drawPointerId) return;
      this.drawPointerId = null;
      if (this.drawTrackEl.hasPointerCapture(e.pointerId)) {
        this.drawTrackEl.releasePointerCapture(e.pointerId);
      }
      const finalTension = this.drawTension;
      const wasDragged = this.drawMoved;
      this.drawMoved = false;
      this.drawTension = 0;
      this.updateDrawBarVisual(0);
      this.cb.onDrawChange(0);

      if (!canceled && wasDragged && finalTension >= this.minFireTension && this.cb.canDraw()) {
        this.cb.onFire(finalTension);
      } else {
        this.cb.onCancelDraw();
      }
    };

    this.drawTrackEl.addEventListener('pointerup', (e) => releaseDraw(e, false));
    this.drawTrackEl.addEventListener('pointercancel', (e) => releaseDraw(e, true));
  }

  private bindCanvasDrag(): void {
    this.canvas.addEventListener('pointerdown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay() || this.canvasPointerId !== null) return;
      if (e.button === 2) {
        if (this.drawTension > 0) {
          this.cancelDraw();
          this.cb.onCancelDraw();
        }
        return;
      }
      this.canvasPointerId = e.pointerId;
      this.canvasLastPos.x = e.clientX;
      this.canvasLastPos.y = e.clientY;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.canvasPointerId) return;
      const dx = e.clientX - this.canvasLastPos.x;
      const dy = e.clientY - this.canvasLastPos.y;
      this.canvasLastPos.x = e.clientX;
      this.canvasLastPos.y = e.clientY;

      const sens = 0.0038 / Math.pow(this.zoomFactor, 0.85);
      this.yaw -= dx * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, this.minPitch, this.maxPitch);
    });

    const endCanvas = (e: PointerEvent) => {
      if (e.pointerId !== this.canvasPointerId) return;
      this.canvasPointerId = null;
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    };
    this.canvas.addEventListener('pointerup', endCanvas);
    this.canvas.addEventListener('pointercancel', endCanvas);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Mouse wheel on canvas smoothly adjusts zoom (up = zoom in, down = zoom out)
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.cb.canPlay()) return;
        e.preventDefault();
        const delta = -Math.sign(e.deltaY) * 0.25;
        this.cb.onZoomChange(THREE.MathUtils.clamp(this.zoomFactor + delta, 1.0, 4.0));
      },
      { passive: false }
    );
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      this.cb.onUnlockAudio();
      if (!this.cb.canPlay()) return;

      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
      }

      if (e.code === 'KeyZ') {
        if (!e.repeat) {
          this.cb.onActivateFocus();
        }
        return;
      }

      if (e.code === 'Escape' && !e.repeat) {
        if (this.drawTension > 0 || this.spaceHolding) {
          this.cancelDraw();
          this.cb.onCancelDraw();
        }
        return;
      }

      if (e.code === 'Space' && !e.repeat) {
        if (this.cb.canDraw() && this.drawPointerId === null) {
          this.spaceHolding = true;
          this.spaceTension = 0;
        }
        return;
      }

      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);

      if (e.code === 'Space' && this.spaceHolding) {
        this.spaceHolding = false;
        const t = this.spaceTension;
        this.spaceTension = 0;
        this.drawTension = 0;
        this.updateDrawBarVisual(0);
        this.cb.onDrawChange(0);

        if (t >= this.minFireTension && this.cb.canDraw()) {
          this.cb.onFire(t);
        } else {
          this.cb.onCancelDraw();
        }
      }
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      if (this.spaceHolding) {
        this.cancelDraw();
      }
    });
  }

  public updateDrawBarVisual(tension: number): void {
    const pct = Math.round(THREE.MathUtils.clamp(tension, 0, 1) * 100);
    this.drawPctEl.textContent = `${pct}%`;

    const trackH = this.drawTrackEl.clientHeight || 240;
    const knobH = this.drawKnobEl.offsetHeight || 44;
    const usable = Math.max(1, trackH - knobH - 12);
    const yPx = tension * usable;
    this.drawKnobEl.style.transform = `translate3d(0, ${yPx}px, 0)`;
    this.drawFillEl.style.height = `${Math.max(0, yPx + knobH * 0.5)}px`;
  }

  public update(dt: number): void {
    if (!this.cb.canPlay()) return;

    // 1. Camera look from Right Stick + Arrow Keys
    const lookSpeed = 1.75 / Math.pow(this.zoomFactor, 0.85);
    let lookX = this.lookInput.x;
    let lookY = this.lookInput.y;
    if (this.keys.has('ArrowLeft')) lookX -= 1;
    if (this.keys.has('ArrowRight')) lookX += 1;
    if (this.keys.has('ArrowUp')) lookY -= 1;
    if (this.keys.has('ArrowDown')) lookY += 1;

    if (Math.abs(lookX) > 0.01) {
      this.yaw -= lookX * lookSpeed * dt;
    }
    if (Math.abs(lookY) > 0.01) {
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - lookY * lookSpeed * 0.78 * dt,
        this.minPitch,
        this.maxPitch
      );
    }

    // 2. Crosshair fine-tuning from Left Stick + WASD (holds position on release!)
    const reticleSpeed = 0.62 / Math.pow(this.zoomFactor, 0.3);
    let retX = this.sightInput.x;
    let retY = -this.sightInput.y;
    if (this.keys.has('KeyA')) retX -= 1;
    if (this.keys.has('KeyD')) retX += 1;
    if (this.keys.has('KeyW')) retY += 1;
    if (this.keys.has('KeyS')) retY -= 1;

    if (Math.abs(retX) > 0.01) {
      this.reticleX = THREE.MathUtils.clamp(
        this.reticleX + retX * reticleSpeed * dt,
        -this.maxReticleX,
        this.maxReticleX
      );
    }
    if (Math.abs(retY) > 0.01) {
      this.reticleY = THREE.MathUtils.clamp(
        this.reticleY + retY * reticleSpeed * dt,
        this.minReticleY,
        this.maxReticleY
      );
    }

    // 3. Spacebar hold bow draw (0 -> 100% over ~1.05s)
    if (this.spaceHolding) {
      if (!this.cb.canDraw()) {
        this.cancelDraw();
      } else {
        this.spaceTension = Math.min(1, this.spaceTension + dt * 0.95);
        this.drawTension = this.spaceTension;
        this.updateDrawBarVisual(this.drawTension);
        this.cb.onDrawChange(this.drawTension);
      }
    }
  }
}
