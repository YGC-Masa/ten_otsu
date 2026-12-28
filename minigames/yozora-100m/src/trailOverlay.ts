import * as THREE from 'three';
import type { ArrowTrailData } from './arrow';

interface ScreenPoint {
  x: number;
  y: number;
}

// Distance (m) over which the near-side bow offset smoothly converges onto the exact 3D projected path.
// For a 10m front shot, fadeDist = 10m so the curve starts at the foreground bow and lands cleanly at the impact point.
const MAX_OFFSET_FADE_DIST = 12.0;

// Distance (m) over which the trail tip smoothly emerges from the foreground bow right after release
// (matches the near-range distance where the 3D arrow model is hidden).
const LAUNCH_EMERGE_DIST = 2.4;

/**
 * 2D Canvas overlay rendering a vivid, softly glowing 7-color rainbow light tail
 * from the foreground bow (bottom-center slightly right) to the projected tip of each flying/recent arrow.
 */
export class RainbowTrailOverlay {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private hasDrawnFrame = false;

  // Reusable scratch vectors to avoid per-frame allocations
  private readonly tmpWorld = new THREE.Vector3();
  private readonly tmpView = new THREE.Vector3();
  private readonly tmpProj = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to initialize 2D context for trail overlay');
    }
    this.ctx = ctx;
  }

  public resize(width: number, height: number): void {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    const backingW = Math.round(this.width * this.dpr);
    const backingH = Math.round(this.height * this.dpr);
    if (this.canvas.width !== backingW || this.canvas.height !== backingH) {
      this.canvas.width = backingW;
      this.canvas.height = backingH;
    }
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.hasDrawnFrame = false;
  }

  public clear(): void {
    if (!this.hasDrawnFrame) return;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.hasDrawnFrame = false;
  }

  public render(
    trails: readonly ArrowTrailData[],
    camera: THREE.PerspectiveCamera,
    arrowCamActive = false,
    hideLeadIn = false,
    opacityScale = 1.0
  ): void {
    if (trails.length === 0 || opacityScale <= 0.004) {
      this.clear();
      return;
    }

    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    this.hasDrawnFrame = true;

    const w = this.width;
    const h = this.height;

    // Foreground bow anchor (used only in archer view, not arrow-cam)
    const bowAnchorX = w * 0.545;
    const bowAnchorY = h * 0.855;

    for (const trail of trails) {
      const effOpacity = trail.opacity * opacityScale;
      if (effOpacity <= 0.004) continue;
      const screenPts = arrowCamActive
        ? this.projectTrailPointsArrowCam(trail, camera, w, h, hideLeadIn)
        : this.projectTrailPoints(trail, camera, w, h, bowAnchorX, bowAnchorY);
      if (screenPts.length < 2) continue;
      this.drawRainbowArc(ctx, screenPts, effOpacity, !trail.impacted && !arrowCamActive);
    }
  }

  private projectViewPointToScreen(
    viewPt: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    w: number,
    h: number
  ): ScreenPoint {
    this.tmpProj.copy(viewPt).applyMatrix4(camera.projectionMatrix);
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * w,
      y: (-this.tmpProj.y * 0.5 + 0.5) * h,
    };
  }

  /**
   * Arrow-cam trail projection: clips the 3D trajectory cleanly against the camera near plane
   * so the rainbow tail streams from the bottom edge of the screen directly into the arrow's nock.
   */
  private projectTrailPointsArrowCam(
    trail: ArrowTrailData,
    camera: THREE.PerspectiveCamera,
    w: number,
    h: number,
    hideLeadIn = false
  ): ScreenPoint[] {
    const zClip = -0.18;
    const worldPts: THREE.Vector3[] = [];

    // Prepend a short lead-in behind launch origin during forward arrow-cam so the tail streams from screen bottom
    if (!hideLeadIn) {
      const leadIn = trail.origin.clone().addScaledVector(trail.launchDir, -1.6);
      worldPts.push(leadIn);
    }

    for (let i = 0; i < trail.points.length; i++) {
      worldPts.push(trail.points[i]);
    }

    // End the rainbow wake cleanly at the arrow's nock/fletching end so the bamboo shaft stays crisp in front
    const nockPt = trail.tipPos.clone().addScaledVector(trail.tipDir, -0.78);
    // Only trim back to nock if the arrow has moved past the lead-in; otherwise connect to nock
    const lastRecorded = worldPts[worldPts.length - 1];
    if (lastRecorded && lastRecorded.distanceToSquared(nockPt) > 0.0025) {
      // Remove any trailing points that are ahead of the nock along the flight path
      while (worldPts.length > 2) {
        const p = worldPts[worldPts.length - 1];
        const toP = this.tmpWorld.copy(p).sub(nockPt);
        if (toP.dot(trail.tipDir) > 0) {
          worldPts.pop();
        } else {
          break;
        }
      }
      worldPts.push(nockPt);
    }

    if (worldPts.length < 2) return [];

    // Transform into camera view space and clip segments against z <= zClip
    const out: ScreenPoint[] = [];
    const viewA = new THREE.Vector3();
    const viewB = new THREE.Vector3();
    const clipped = new THREE.Vector3();

    const pushScreen = (sp: ScreenPoint) => {
      const prev = out[out.length - 1];
      if (!prev) {
        out.push(sp);
        return;
      }
      const dx = sp.x - prev.x;
      const dy = sp.y - prev.y;
      if (dx * dx + dy * dy >= 2.5) {
        out.push(sp);
      }
    };

    viewA.copy(worldPts[0]).applyMatrix4(camera.matrixWorldInverse);
    if (viewA.z <= zClip) {
      pushScreen(this.projectViewPointToScreen(viewA, camera, w, h));
    }

    for (let i = 1; i < worldPts.length; i++) {
      viewB.copy(worldPts[i]).applyMatrix4(camera.matrixWorldInverse);
      const aIn = viewA.z <= zClip;
      const bIn = viewB.z <= zClip;

      if (aIn && bIn) {
        pushScreen(this.projectViewPointToScreen(viewB, camera, w, h));
      } else if (!aIn && bIn) {
        const t = (zClip - viewA.z) / Math.min(-1e-6, viewB.z - viewA.z);
        clipped.lerpVectors(viewA, viewB, THREE.MathUtils.clamp(t, 0, 1));
        pushScreen(this.projectViewPointToScreen(clipped, camera, w, h));
        pushScreen(this.projectViewPointToScreen(viewB, camera, w, h));
      } else if (aIn && !bIn) {
        const t = (zClip - viewA.z) / Math.max(1e-6, viewB.z - viewA.z);
        clipped.lerpVectors(viewA, viewB, THREE.MathUtils.clamp(t, 0, 1));
        pushScreen(this.projectViewPointToScreen(clipped, camera, w, h));
      }

      viewA.copy(viewB);
    }

    return out;
  }

  private projectPointToScreen(
    worldPt: THREE.Vector3,
    camera: THREE.PerspectiveCamera,
    w: number,
    h: number
  ): ScreenPoint | null {
    this.tmpView.copy(worldPt).applyMatrix4(camera.matrixWorldInverse);
    // Reject points behind or right on the camera plane
    if (this.tmpView.z >= -0.12) return null;

    this.tmpProj.copy(worldPt).project(camera);
    return {
      x: (this.tmpProj.x * 0.5 + 0.5) * w,
      y: (-this.tmpProj.y * 0.5 + 0.5) * h,
    };
  }

  private projectTrailPoints(
    trail: ArrowTrailData,
    camera: THREE.PerspectiveCamera,
    w: number,
    h: number,
    bowAnchorX: number,
    bowAnchorY: number
  ): ScreenPoint[] {
    const tipDist = trail.tipPos.distanceTo(trail.origin);
    if (tipDist < 0.05) return [];

    const tipProj = this.projectPointToScreen(trail.tipPos, camera, w, h);
    if (!tipProj) return [];

    // Smooth launch emergence while the 3D arrow is hidden in near range (0 -> 2.4m)
    const emerge = THREE.MathUtils.smoothstep(tipDist, 0.0, LAUNCH_EMERGE_DIST);
    const fadeDist = Math.min(Math.max(tipDist, 0.5), MAX_OFFSET_FADE_DIST);

    const out: ScreenPoint[] = [{ x: bowAnchorX, y: bowAnchorY }];
    const pts = trail.points;

    // Build a dense sequence of 3D points along the flown trajectory ending at tipPos
    const appendSample = (worldPt: THREE.Vector3) => {
      const d = worldPt.distanceTo(trail.origin);
      if (d < 0.22) return;

      const proj = this.projectPointToScreen(worldPt, camera, w, h);
      if (!proj) return;

      const s = THREE.MathUtils.clamp(d / fadeDist, 0, 1);
      const effS = s * emerge;

      // Stronger near-side offset on Y than X creates a natural rising curve from the bow into the line of sight
      const wx = Math.pow(1 - effS, 1.45);
      const wy = Math.pow(1 - effS, 2.05);

      const sx = proj.x + (bowAnchorX - proj.x) * wx;
      const sy = proj.y + (bowAnchorY - proj.y) * wy;

      const prev = out[out.length - 1];
      const dx = sx - prev.x;
      const dy = sy - prev.y;
      if (dx * dx + dy * dy >= 4.0) {
        out.push({ x: sx, y: sy });
      }
    };

    // Subdivide early segments so the arc is silky smooth even right after launch
    const segCount = pts.length;
    for (let i = 0; i < segCount; i++) {
      const curr = pts[i];
      const next = i + 1 < segCount ? pts[i + 1] : trail.tipPos;
      const segDist = curr.distanceTo(next);

      if (i > 0) {
        appendSample(curr);
      }

      if (segDist > 0.35) {
        const subSteps = Math.min(8, Math.ceil(segDist / 0.35));
        for (let k = 1; k < subSteps; k++) {
          this.tmpWorld.lerpVectors(curr, next, k / subSteps);
          appendSample(this.tmpWorld);
        }
      }
    }

    // Ensure the final point is the exact current tip (emerged cleanly to exact 3D projection once dist >= 2.4m)
    const tipEffS = emerge;
    const tipWx = Math.pow(1 - tipEffS, 1.45);
    const tipWy = Math.pow(1 - tipEffS, 2.05);
    const finalX = tipProj.x + (bowAnchorX - tipProj.x) * tipWx;
    const finalY = tipProj.y + (bowAnchorY - tipProj.y) * tipWy;

    const last = out[out.length - 1];
    if (Math.hypot(finalX - last.x, finalY - last.y) >= 0.5) {
      out.push({ x: finalX, y: finalY });
    } else if (out.length > 1) {
      out[out.length - 1] = { x: finalX, y: finalY };
    }

    return out;
  }

  private traceSmoothPath(ctx: CanvasRenderingContext2D, pts: ScreenPoint[]): void {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 2) {
      ctx.lineTo(pts[1].x, pts[1].y);
      return;
    }
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) * 0.5;
      const midY = (pts[i].y + pts[i + 1].y) * 0.5;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  private drawRainbowArc(
    ctx: CanvasRenderingContext2D,
    pts: ScreenPoint[],
    opacity: number,
    isFlying: boolean
  ): void {
    const start = pts[0];
    const end = pts[pts.length - 1];
    const chordLen = Math.hypot(end.x - start.x, end.y - start.y);
    if (chordLen < 2) return;

    // 7-color rainbow gradient: 赤・橙・黄・緑・水・青・紫
    const grad = ctx.createLinearGradient(start.x, start.y, end.x, end.y);
    grad.addColorStop(0.0, 'rgba(255, 48, 76, 0.25)');   // Soft fade-in at bow (赤)
    grad.addColorStop(0.06, 'rgba(255, 52, 80, 0.94)');  // 赤 Red
    grad.addColorStop(0.20, 'rgba(255, 146, 44, 0.96)'); // 橙 Orange
    grad.addColorStop(0.35, 'rgba(255, 234, 66, 0.96)'); // 黄 Yellow
    grad.addColorStop(0.51, 'rgba(64, 232, 120, 0.96)'); // 緑 Green
    grad.addColorStop(0.67, 'rgba(56, 224, 255, 0.96)'); // 水 Cyan
    grad.addColorStop(0.83, 'rgba(72, 126, 255, 0.96)'); // 青 Blue
    grad.addColorStop(1.0, 'rgba(182, 88, 255, 0.96)');  // 紫 Violet

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Pass 1: Soft outer luminous glow (additive)
    this.traceSmoothPath(ctx, pts);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = opacity * 0.28;
    ctx.strokeStyle = grad;
    ctx.lineWidth = 18;
    ctx.shadowColor = 'rgba(185, 225, 255, 0.55)';
    ctx.shadowBlur = 16;
    ctx.stroke();

    // Pass 2: Main vivid 7-color rainbow band (width 10px, within 8~12px)
    this.traceSmoothPath(ctx, pts);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = opacity * 0.88;
    ctx.strokeStyle = grad;
    ctx.lineWidth = 10;
    ctx.shadowColor = 'rgba(220, 240, 255, 0.45)';
    ctx.shadowBlur = 10;
    ctx.stroke();

    // Pass 3: Subtle starlight core filament for soft translucent luminosity
    this.traceSmoothPath(ctx, pts);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = opacity * 0.34;
    ctx.strokeStyle = 'rgba(255, 252, 244, 0.85)';
    ctx.lineWidth = 3.0;
    ctx.shadowBlur = 0;
    ctx.stroke();

    // Subtle tip glint while flying
    if (isFlying) {
      const r = 11;
      const glint = ctx.createRadialGradient(end.x, end.y, 0.5, end.x, end.y, r);
      glint.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      glint.addColorStop(0.4, 'rgba(195, 160, 255, 0.45)');
      glint.addColorStop(1, 'rgba(182, 88, 255, 0)');
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = opacity * 0.9;
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(end.x, end.y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
