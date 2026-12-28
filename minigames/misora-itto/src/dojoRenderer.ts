import { ATLAS_COLS, ATLAS_ROWS, type CharacterSpec } from './characters';
import type { ActiveFeintVisual, MatchPhase, ScreenState, SlashEffectState } from './types';

export const LOGICAL_WIDTH = 540;
export const LOGICAL_HEIGHT = 960;

const SERIF_FONT =
  '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif CJK JP", "Noto Serif JP", "MS PMincho", Georgia, serif';

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  alpha: number;
  life: number;
  maxLife: number;
  tint: 'white' | 'gold' | 'blush';
}

interface FloorPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
}

export interface RenderContextState {
  screen: ScreenState;
  phase: MatchPhase;
  opponent: CharacterSpec;
  timeSec: number;
  phaseElapsedMs: number;
  footworkOffset: number; // -1..+1 subtle forward/back footwork during waiting
  feintLunge: number; // 0..1 fake step-in amount during feint
  realLunge: number; // 0..1 decisive forward lunge peaking at red "!"
  signalVisible: boolean;
  signalElapsedMs: number;
  feintVisual: ActiveFeintVisual | null;
  slash: SlashEffectState;
  isCoarsePointer: boolean;
  canAdvanceMultiRound: boolean;
  isMultiRound: boolean;
  hasNextRound: boolean;
}

export class DojoRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private atlasImg: HTMLImageElement | null = null;
  private atlasReady = false;
  private bgCache: HTMLCanvasElement | null = null;

  private dustMotes: DustMote[] = [];
  private petals: Petal[] = [];
  private floorPuffs: FloorPuff[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = ctx;
    this.initDustMotes();
    this.resize();
    this.bakeStaticDojo();
  }

  public setAtlasImage(img: HTMLImageElement): void {
    this.atlasImg = img;
    this.atlasReady = img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
  }

  public resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public spawnFootDust(intensity: 'feint' | 'lunge'): void {
    const count = intensity === 'lunge' ? 12 : 6;
    const baseY = intensity === 'lunge' ? 715 : 685;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 === 0 ? -1 : 1;
      const speed = (intensity === 'lunge' ? 95 : 55) + Math.random() * 75;
      this.floorPuffs.push({
        x: LOGICAL_WIDTH / 2 + dir * (28 + Math.random() * 44),
        y: baseY + (Math.random() - 0.5) * 18,
        vx: dir * speed,
        vy: -12 - Math.random() * 28,
        r: (intensity === 'lunge' ? 12 : 8) + Math.random() * 10,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.22,
      });
    }
  }

  public spawnFeintPetals(): void {
    for (let i = 0; i < 16; i++) {
      const yBase = 170 + Math.random() * 440;
      this.petals.push({
        x: -30 - Math.random() * 140,
        y: yBase,
        vx: 620 + Math.random() * 380,
        vy: 60 + Math.random() * 130,
        size: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        alpha: 0.92,
        life: 0,
        maxLife: 0.72 + Math.random() * 0.35,
        tint: 'white',
      });
    }
  }

  public spawnSlashPetals(isSuccess: boolean): void {
    const count = isSuccess ? 26 : 12;
    for (let i = 0; i < count; i++) {
      const t = Math.random();
      const startX = 60 + t * 420;
      const startY = 660 - t * 380 + (Math.random() - 0.5) * 70;
      const angle = -Math.PI * 0.22 + (Math.random() - 0.5) * 1.4;
      const speed = 130 + Math.random() * 290;
      this.petals.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        alpha: 0.95,
        life: 0,
        maxLife: 1.0 + Math.random() * 0.8,
        tint: isSuccess ? (Math.random() < 0.25 ? 'gold' : 'white') : 'blush',
      });
    }
  }

  public clearPetals(): void {
    this.petals.length = 0;
    this.floorPuffs.length = 0;
  }

  public updateParticles(dtSec: number): void {
    for (const m of this.dustMotes) {
      m.x += m.vx * dtSec;
      m.y += m.vy * dtSec;
      m.phase += dtSec * 1.4;
      if (m.x > LOGICAL_WIDTH + 12) m.x = -12;
      if (m.y < 60) {
        m.y = 660;
        m.x = Math.random() * LOGICAL_WIDTH;
      }
    }

    for (let i = this.petals.length - 1; i >= 0; i--) {
      const p = this.petals[i];
      p.life += dtSec;
      if (p.life >= p.maxLife) {
        this.petals.splice(i, 1);
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      p.vy += 95 * dtSec;
      p.vx *= Math.pow(0.45, dtSec);
      p.rot += p.vrot * dtSec;
    }

    for (let i = this.floorPuffs.length - 1; i >= 0; i--) {
      const f = this.floorPuffs[i];
      f.life += dtSec;
      if (f.life >= f.maxLife) {
        this.floorPuffs.splice(i, 1);
        continue;
      }
      f.x += f.vx * dtSec;
      f.y += f.vy * dtSec;
      f.vx *= Math.pow(0.2, dtSec);
      f.r += 18 * dtSec;
    }
  }

  public render(state: RenderContextState): void {
    const ctx = this.ctx;
    ctx.save();

    // Subtle camera shake on slash impact
    if (state.slash.active && state.slash.elapsedMs < 220) {
      const decay = 1 - state.slash.elapsedMs / 220;
      const amp = (state.slash.isSuccess ? 9 : 6) * decay * decay;
      const sx = Math.sin(state.slash.elapsedMs * 0.28) * amp;
      const sy = Math.cos(state.slash.elapsedMs * 0.35) * amp * 0.7;
      ctx.translate(sx, sy);
    }

    // 1. Static morning dojo backdrop (shoji light, beams, polished floorboards)
    if (this.bgCache) {
      ctx.drawImage(this.bgCache, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      ctx.fillStyle = '#182236';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // 2. Animated soft morning sunbeams & floating sunlit dust motes
    this.drawSunbeamsAndDust(ctx, state.timeSec, state.screen === 'playing' && state.phase === 'waiting');

    // 3. Opponent full-body sprite sliced directly from dojo14-atlas.png
    this.drawOpponent(ctx, state);

    // 4. Floor step dust puffs
    this.drawFloorPuffs(ctx);

    // 5. Tension vignette during waiting / stance
    if (state.screen === 'playing' && (state.phase === 'ready' || state.phase === 'waiting')) {
      this.drawTensionVignette(ctx, state.phase === 'waiting' ? 0.34 : 0.18);
    }

    // 6. Feint visual (eye cut-in, white petal breeze, or subtle step-in wind)
    if (state.screen === 'playing' && state.feintVisual) {
      this.drawFeintVisual(ctx, state.feintVisual, state.opponent);
    }

    // 7. Fluttering petals (feint & slash burst)
    this.drawPetals(ctx);

    // 8. Match prompts ("構え…")
    if (state.screen === 'playing' && (state.phase === 'ready' || state.phase === 'waiting')) {
      this.drawStanceOverlay(ctx, state);
    }

    // 9. Real signal: Giant Vermilion 「！」 at the peak of the lunge
    if (state.screen === 'playing' && state.signalVisible && state.phase === 'signal') {
      this.drawVermilionSignal(ctx, state.signalElapsedMs);
    }

    // 10. Slash flash, silver-white diagonal sword slash, and calligraphic ink win/loss stamp
    if (state.screen === 'playing' && state.slash.active) {
      this.drawSlashAndStamp(ctx, state);
    }

    ctx.restore();
  }

  private initDustMotes(): void {
    this.dustMotes = [];
    for (let i = 0; i < 28; i++) {
      this.dustMotes.push({
        x: Math.random() * LOGICAL_WIDTH,
        y: 80 + Math.random() * 560,
        r: 1.0 + Math.random() * 2.1,
        vx: 4 + Math.random() * 10,
        vy: -4 - Math.random() * 8,
        alpha: 0.16 + Math.random() * 0.32,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private bakeStaticDojo(): void {
    const off = document.createElement('canvas');
    off.width = LOGICAL_WIDTH;
    off.height = LOGICAL_HEIGHT;
    const ctx = off.getContext('2d');
    if (!ctx) return;

    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;
    const floorY = 635;

    // Upper wall: deep warm indigo-plaster base
    const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
    wallGrad.addColorStop(0, '#131c2e');
    wallGrad.addColorStop(0.35, '#1d2940');
    wallGrad.addColorStop(1, '#273145');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, W, floorY);

    // Back shoji screens (left & right bright morning light panels)
    const shojiTop = 104;
    const shojiBottom = floorY - 34;
    const drawShojiPanel = (x: number, y: number, w: number, h: number) => {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#fff7e6');
      g.addColorStop(0.45, '#f2e6cf');
      g.addColorStop(1, '#d7c8ae');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);

      const rad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.3, 10, x + w * 0.5, y + h * 0.4, w * 1.1);
      rad.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
      rad.addColorStop(1, 'rgba(255, 240, 200, 0)');
      ctx.fillStyle = rad;
      ctx.fillRect(x, y, w, h);

      ctx.strokeStyle = 'rgba(54, 42, 34, 0.55)';
      ctx.lineWidth = 2;
      const cols = 4;
      const rows = 9;
      for (let c = 1; c < cols; c++) {
        const lx = x + (w / cols) * c;
        ctx.beginPath();
        ctx.moveTo(lx, y);
        ctx.lineTo(lx, y + h);
        ctx.stroke();
      }
      for (let r = 1; r < rows; r++) {
        const ly = y + (h / rows) * r;
        ctx.beginPath();
        ctx.moveTo(x, ly);
        ctx.lineTo(x + w, ly);
        ctx.stroke();
      }

      ctx.strokeStyle = '#251e1b';
      ctx.lineWidth = 5;
      ctx.strokeRect(x, y, w, h);
    };

    drawShojiPanel(28, shojiTop, 166, shojiBottom - shojiTop);
    drawShojiPanel(W - 194, shojiTop, 166, shojiBottom - shojiTop);

    // Center alcove (tokonoma / shomen)
    const alcoveX = 200;
    const alcoveW = W - 400;
    const alcoveGrad = ctx.createLinearGradient(0, shojiTop, 0, floorY);
    alcoveGrad.addColorStop(0, '#162035');
    alcoveGrad.addColorStop(0.6, '#1c2942');
    alcoveGrad.addColorStop(1, '#141c2e');
    ctx.fillStyle = alcoveGrad;
    ctx.fillRect(alcoveX, shojiTop, alcoveW, floorY - shojiTop);

    // Hanging scroll ("無心")
    const scrollW = 94;
    const scrollH = 260;
    const scrollX = (W - scrollW) / 2;
    const scrollY = shojiTop + 34;
    ctx.fillStyle = '#26344f';
    ctx.fillRect(scrollX - 6, scrollY - 8, scrollW + 12, scrollH + 16);
    ctx.strokeStyle = 'rgba(216, 181, 102, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(scrollX - 6, scrollY - 8, scrollW + 12, scrollH + 16);
    ctx.fillStyle = '#ebe3d2';
    ctx.fillRect(scrollX, scrollY, scrollW, scrollH);

    ctx.save();
    ctx.fillStyle = 'rgba(24, 34, 54, 0.35)';
    ctx.font = `700 44px ${SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('無', W / 2, scrollY + 86);
    ctx.fillText('心', W / 2, scrollY + 158);
    ctx.fillStyle = 'rgba(201, 56, 43, 0.55)';
    ctx.fillRect(scrollX + 18, scrollY + 196, 14, 14);
    ctx.restore();

    // Wooden architectural beams and pillars
    ctx.fillStyle = '#1b1615';
    ctx.fillRect(0, 0, W, shojiTop);
    ctx.fillStyle = '#2c221d';
    ctx.fillRect(0, shojiTop - 12, W, 16);
    ctx.fillStyle = '#c8a65a';
    for (const gx of [26, 198, W - 198, W - 26]) {
      ctx.beginPath();
      ctx.arc(gx, shojiTop - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = '#221a17';
    ctx.fillRect(0, shojiTop, 28, floorY - shojiTop);
    ctx.fillRect(W - 28, shojiTop, 28, floorY - shojiTop);
    ctx.fillRect(194, shojiTop, 8, floorY - shojiTop);
    ctx.fillRect(W - 202, shojiTop, 8, floorY - shojiTop);

    ctx.fillStyle = '#29201b';
    ctx.fillRect(28, shojiBottom, W - 56, floorY - shojiBottom);
    ctx.fillStyle = '#3a2c24';
    ctx.fillRect(28, shojiBottom, W - 56, 4);

    // Polished wooden floorboards
    const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
    floorGrad.addColorStop(0, '#4f3a2a');
    floorGrad.addColorStop(0.28, '#664a34');
    floorGrad.addColorStop(0.7, '#4c3525');
    floorGrad.addColorStop(1, '#2c1e15');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, floorY, W, H - floorY);

    const leftReflect = ctx.createLinearGradient(0, floorY, 0, H);
    leftReflect.addColorStop(0, 'rgba(255, 241, 206, 0.34)');
    leftReflect.addColorStop(0.55, 'rgba(255, 232, 185, 0.12)');
    leftReflect.addColorStop(1, 'rgba(255, 232, 185, 0)');
    ctx.fillStyle = leftReflect;
    ctx.beginPath();
    ctx.moveTo(30, floorY);
    ctx.lineTo(194, floorY);
    ctx.lineTo(155, H);
    ctx.lineTo(-40, H);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W - 194, floorY);
    ctx.lineTo(W - 30, floorY);
    ctx.lineTo(W + 40, H);
    ctx.lineTo(W - 155, H);
    ctx.closePath();
    ctx.fill();

    const vanishX = W / 2;
    const vanishY = floorY - 210;
    ctx.strokeStyle = 'rgba(26, 16, 10, 0.42)';
    ctx.lineWidth = 1.4;
    for (let i = -8; i <= 8; i++) {
      const bottomX = vanishX + i * 74;
      const topX = vanishX + (bottomX - vanishX) * ((floorY - vanishY) / (H - vanishY));
      ctx.beginPath();
      ctx.moveTo(topX, floorY);
      ctx.lineTo(bottomX, H);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(26, 16, 10, 0.25)';
    ctx.lineWidth = 1;
    const jointYs = [floorY + 26, floorY + 62, floorY + 112, floorY + 178, floorY + 255];
    for (const jy of jointYs) {
      ctx.beginPath();
      ctx.moveTo(0, jy);
      ctx.lineTo(W, jy);
      ctx.stroke();
    }

    const polish = ctx.createLinearGradient(0, floorY, 0, floorY + 46);
    polish.addColorStop(0, 'rgba(255, 245, 220, 0.26)');
    polish.addColorStop(1, 'rgba(255, 245, 220, 0)');
    ctx.fillStyle = polish;
    ctx.fillRect(0, floorY, W, 46);

    const vig = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.28, W / 2, H * 0.5, H * 0.72);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(10, 15, 26, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    this.bgCache = off;
  }

  private drawSunbeamsAndDust(ctx: CanvasRenderingContext2D, timeSec: number, isTense: boolean): void {
    const W = LOGICAL_WIDTH;
    const beamAlpha = (isTense ? 0.065 : 0.1) + Math.sin(timeSec * 0.65) * 0.015;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const g1 = ctx.createLinearGradient(40, 120, 320, 680);
    g1.addColorStop(0, `rgba(255, 243, 210, ${beamAlpha})`);
    g1.addColorStop(1, 'rgba(255, 243, 210, 0)');
    ctx.fillStyle = g1;
    ctx.beginPath();
    ctx.moveTo(28, 120);
    ctx.lineTo(194, 120);
    ctx.lineTo(360, 740);
    ctx.lineTo(120, 740);
    ctx.closePath();
    ctx.fill();

    const g2 = ctx.createLinearGradient(W - 40, 120, W - 320, 680);
    g2.addColorStop(0, `rgba(255, 243, 210, ${beamAlpha * 0.85})`);
    g2.addColorStop(1, 'rgba(255, 243, 210, 0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.moveTo(W - 194, 120);
    ctx.lineTo(W - 28, 120);
    ctx.lineTo(W - 120, 740);
    ctx.lineTo(W - 360, 740);
    ctx.closePath();
    ctx.fill();

    for (const m of this.dustMotes) {
      const a = m.alpha * (0.65 + 0.35 * Math.sin(m.phase));
      ctx.fillStyle = `rgba(255, 244, 212, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawOpponent(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    if (!this.atlasImg || !this.atlasReady) return;

    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;
    const cellW = this.atlasImg.naturalWidth / ATLAS_COLS;
    const cellH = this.atlasImg.naturalHeight / ATLAS_ROWS;
    const srcX = state.opponent.col * cellW;
    const srcY = state.opponent.row * cellH;
    const aspect = cellW / cellH;

    // Careful full-body framing so head-to-feet are NEVER clipped on 9:16 mobile
    let targetH = 420;
    let centerY = 392;
    let zoomBoost = 1.0;
    let offsetX = 0;
    let offsetY = 0;

    if (state.screen === 'title') {
      // Positioned cleanly between top title header and bottom menu buttons
      targetH = 408;
      centerY = 382;
    } else if (state.screen === 'playing') {
      targetH = 445;
      centerY = 475;

      if (state.phase === 'waiting') {
        // Subtle forward/backward footwork + feint step-in + real lunge wind-up
        const fw = state.footworkOffset; // -1..+1
        const feint = state.feintLunge; // 0..1
        const real = state.realLunge; // 0..1

        zoomBoost = 1 + fw * 0.035 + feint * 0.085 + real * 0.145;
        offsetY = fw * 11 + feint * 24 + real * 42;
        offsetX = Math.sin(state.timeSec * 1.9) * 5 * (1 - real);
      } else if (state.phase === 'signal') {
        // Committed peak of the forward lunge where the red "！" flashes
        zoomBoost = 1.155;
        offsetY = 44;
      } else if (state.phase === 'resolved' && state.slash.active) {
        const t = Math.min(1, state.slash.elapsedMs / 320);
        if (state.slash.isSuccess) {
          // Knockback recoil on clean counter
          zoomBoost = 1.13 - t * 0.09;
          offsetY = 36 - t * 28;
        } else {
          zoomBoost = 1.1;
          offsetY = 30;
        }
      }
    } else if (state.screen === 'gameover') {
      // Compact full-body framing cleanly above the result card
      targetH = 328;
      centerY = 278;
    }

    const breathSpeed = state.screen === 'playing' && state.phase === 'waiting' ? 1.6 : 2.1;
    const breathAmp = state.screen === 'playing' && state.phase === 'waiting' ? 2.2 : 3.6;
    const bobY = Math.sin(state.timeSec * breathSpeed) * breathAmp;

    const drawH = targetH * zoomBoost;
    const drawW = drawH * aspect;
    const drawX = (W - drawW) / 2 + offsetX;
    const drawY = centerY - drawH / 2 + offsetY + bobY;

    ctx.save();

    // Grounded dojo shadow beneath feet
    const shadowY = Math.min(H - 60, drawY + drawH - 12);
    const shadowRx = Math.min(155, drawW * 0.32);
    const shadowGrad = ctx.createRadialGradient(
      W / 2 + offsetX,
      shadowY,
      10,
      W / 2 + offsetX,
      shadowY,
      shadowRx,
    );
    shadowGrad.addColorStop(0, 'rgba(12, 16, 28, 0.52)');
    shadowGrad.addColorStop(1, 'rgba(12, 16, 28, 0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(W / 2 + offsetX, shadowY, shadowRx, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm morning rim-glow behind character
    const halo = ctx.createRadialGradient(
      W / 2 + offsetX,
      drawY + drawH * 0.42,
      24,
      W / 2 + offsetX,
      drawY + drawH * 0.45,
      drawW * 0.62,
    );
    halo.addColorStop(0, 'rgba(255, 244, 214, 0.24)');
    halo.addColorStop(0.6, 'rgba(216, 181, 102, 0.08)');
    halo.addColorStop(1, 'rgba(216, 181, 102, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 80, W, H - 80);

    // Draw exact atlas cell with zero margin/spacing
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.atlasImg, srcX, srcY, cellW, cellH, drawX, drawY, drawW, drawH);

    // Subtle floor fade at the very bottom for UI legibility
    const bottomFade = ctx.createLinearGradient(0, H - 180, 0, H);
    bottomFade.addColorStop(0, 'rgba(14, 20, 34, 0)');
    bottomFade.addColorStop(1, 'rgba(12, 18, 30, 0.68)');
    ctx.fillStyle = bottomFade;
    ctx.fillRect(0, H - 180, W, 180);

    ctx.restore();
  }

  private drawFloorPuffs(ctx: CanvasRenderingContext2D): void {
    if (this.floorPuffs.length === 0) return;
    ctx.save();
    for (const f of this.floorPuffs) {
      const p = f.life / f.maxLife;
      const alpha = (1 - p) * 0.28;
      ctx.fillStyle = `rgba(245, 236, 216, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawTensionVignette(ctx: CanvasRenderingContext2D, strength: number): void {
    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;
    const g = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.22, W / 2, H * 0.48, H * 0.65);
    g.addColorStop(0, 'rgba(10, 16, 28, 0)');
    g.addColorStop(1, `rgba(8, 13, 24, ${strength.toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  private drawFeintVisual(
    ctx: CanvasRenderingContext2D,
    feint: ActiveFeintVisual,
    opponent: CharacterSpec,
  ): void {
    const W = LOGICAL_WIDTH;
    const progress = Math.min(1, feint.elapsedMs / feint.durationMs);

    if (feint.type === 'eye_cutin') {
      // Thin horizontal cut-in of the current opponent's eyes (NO red "!")
      const alpha =
        progress < 0.18
          ? progress / 0.18
          : progress > 0.72
            ? (1 - progress) / 0.28
            : 1;

      const bandH = 78;
      const bandY = 278;
      const slideX = (1 - Math.min(1, progress * 4.5)) * 42;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      ctx.fillStyle = 'rgba(13, 20, 36, 0.94)';
      ctx.fillRect(0, bandY - 4, W, bandH + 8);

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, bandY, W, bandH);
      ctx.clip();

      if (this.atlasImg && this.atlasReady) {
        const cellW = this.atlasImg.naturalWidth / ATLAS_COLS;
        const cellH = this.atlasImg.naturalHeight / ATLAS_ROWS;
        const sx = opponent.col * cellW + cellW * 0.24;
        const sy = opponent.row * cellH + cellH * 0.22;
        const sw = cellW * 0.52;
        const sh = cellH * 0.115;
        ctx.drawImage(this.atlasImg, sx, sy, sw, sh, -slideX, bandY - 2, W + 48, bandH + 4);
      }

      const tint = ctx.createLinearGradient(0, bandY, W, bandY);
      tint.addColorStop(0, 'rgba(16, 26, 46, 0.58)');
      tint.addColorStop(0.5, 'rgba(216, 181, 102, 0.08)');
      tint.addColorStop(1, 'rgba(16, 26, 46, 0.58)');
      ctx.fillStyle = tint;
      ctx.fillRect(0, bandY, W, bandH);

      ctx.strokeStyle = 'rgba(244, 220, 150, 0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 6; i++) {
        const ly = bandY + 10 + i * 12;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(W, ly);
        ctx.stroke();
      }
      ctx.restore();

      ctx.fillStyle = '#e7c97c';
      ctx.fillRect(0, bandY - 2, W, 2.5);
      ctx.fillRect(0, bandY + bandH, W, 2.5);
      ctx.restore();
    } else if (feint.type === 'white_petals') {
      const alpha = Math.sin(progress * Math.PI) * 0.14;
      ctx.save();
      const grad = ctx.createLinearGradient(0, 220, W, 520);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.5, `rgba(250, 252, 255, ${alpha.toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 180, W, 420);
      ctx.restore();
    } else if (feint.type === 'step_lunge') {
      // Subtle gold-white air pressure arcs around the opponent during a fake step-in (NO red "!")
      const alpha = Math.sin(progress * Math.PI) * 0.32;
      ctx.save();
      ctx.strokeStyle = `rgba(244, 232, 198, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 2.5;
      const spread = 120 + progress * 55;
      ctx.beginPath();
      ctx.arc(W / 2, 490, spread, -Math.PI * 0.72, -Math.PI * 0.28);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPetals(ctx: CanvasRenderingContext2D): void {
    if (this.petals.length === 0) return;

    ctx.save();
    for (const p of this.petals) {
      const lifeRatio = p.life / p.maxLife;
      const alpha = p.alpha * (lifeRatio > 0.7 ? (1 - lifeRatio) / 0.3 : 1);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

      if (p.tint === 'gold') {
        ctx.fillStyle = '#f5dd98';
      } else if (p.tint === 'blush') {
        ctx.fillStyle = '#e8c4bf';
      } else {
        ctx.fillStyle = '#fbfaf5';
      }

      const s = p.size;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.85, -s * 0.55, s * 0.7, s * 0.65, 0, s);
      ctx.bezierCurveTo(-s * 0.7, s * 0.65, -s * 0.85, -s * 0.55, 0, -s);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  private drawStanceOverlay(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;

    ctx.save();

    const bannerY = H - 122;
    const grad = ctx.createLinearGradient(44, bannerY, W - 44, bannerY);
    grad.addColorStop(0, 'rgba(14, 21, 36, 0)');
    grad.addColorStop(0.2, 'rgba(14, 21, 36, 0.84)');
    grad.addColorStop(0.8, 'rgba(14, 21, 36, 0.84)');
    grad.addColorStop(1, 'rgba(14, 21, 36, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(24, bannerY - 38, W - 48, 84);

    ctx.strokeStyle = 'rgba(216, 181, 102, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(82, bannerY - 38);
    ctx.lineTo(W - 82, bannerY - 38);
    ctx.moveTo(82, bannerY + 46);
    ctx.lineTo(W - 82, bannerY + 46);
    ctx.stroke();

    const pulse = 0.84 + 0.16 * Math.sin(state.timeSec * 3.0);
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#f7f2e7';
    ctx.font = `700 34px ${SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 10;
    ctx.fillText('構え…', W / 2, bannerY - 4);

    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#e7cf8f';
    ctx.font = `500 14px ${SERIF_FONT}`;
    const prompt = state.isCoarsePointer
      ? '踏み込みの頂点の赤い「！」でタップ'
      : '踏み込みの頂点の赤い「！」でクリック / Space';
    ctx.fillText(prompt, W / 2, bannerY + 26);

    ctx.restore();
  }

  private drawVermilionSignal(ctx: CanvasRenderingContext2D, elapsedMs: number): void {
    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;
    const cx = W / 2;
    const cy = H * 0.42;

    ctx.save();

    if (elapsedMs < 90) {
      const f = (1 - elapsedMs / 90) * 0.28;
      ctx.fillStyle = `rgba(255, 224, 195, ${f.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    const popScale =
      elapsedMs < 80
        ? 1.24 - (elapsedMs / 80) * 0.24
        : 1.0 + Math.sin(elapsedMs * 0.025) * 0.03;
    const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, 185);
    aura.addColorStop(0, 'rgba(235, 62, 46, 0.62)');
    aura.addColorStop(0.45, 'rgba(201, 56, 43, 0.26)');
    aura.addColorStop(1, 'rgba(201, 56, 43, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, 185, 0, Math.PI * 2);
    ctx.fill();

    const ringP = Math.min(1, elapsedMs / 320);
    if (ringP < 1) {
      ctx.strokeStyle = `rgba(244, 220, 150, ${(1 - ringP) * 0.85})`;
      ctx.lineWidth = 4 * (1 - ringP) + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 55 + ringP * 145, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.translate(cx, cy);
    ctx.scale(popScale, popScale);

    ctx.font = `900 220px ${SERIF_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20, 10, 12, 0.88)';
    ctx.strokeText('！', 0, 8);

    ctx.lineWidth = 5;
    ctx.strokeStyle = '#f6dc93';
    ctx.strokeText('！', 0, 8);

    const fillG = ctx.createLinearGradient(0, -100, 0, 100);
    fillG.addColorStop(0, '#ff5947');
    fillG.addColorStop(0.55, '#dc3324');
    fillG.addColorStop(1, '#a91e14');
    ctx.fillStyle = fillG;
    ctx.fillText('！', 0, 8);

    ctx.restore();
  }

  private drawSlashAndStamp(ctx: CanvasRenderingContext2D, state: RenderContextState): void {
    const W = LOGICAL_WIDTH;
    const H = LOGICAL_HEIGHT;
    const slash = state.slash;
    const t = slash.elapsedMs;

    ctx.save();

    // 1. Initial Flash
    if (t < 190) {
      const f = Math.pow(1 - t / 190, 1.8) * (slash.isSuccess ? 0.88 : 0.42);
      ctx.fillStyle = slash.isSuccess
        ? `rgba(255, 252, 242, ${f.toFixed(3)})`
        : `rgba(180, 195, 220, ${f.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    // 2. Silver-white diagonal sword slash
    if (t < 520) {
      const drawProgress = Math.min(1, t / 85);
      const fadeOut = t < 160 ? 1 : Math.max(0, 1 - (t - 160) / 360);

      const x0 = 32;
      const y0 = 675;
      const x1 = W - 26;
      const y1 = 235;
      const curX = x0 + (x1 - x0) * drawProgress;
      const curY = y0 + (y1 - y0) * drawProgress;

      ctx.save();
      ctx.globalAlpha = fadeOut;

      ctx.strokeStyle = slash.isSuccess ? 'rgba(210, 232, 255, 0.72)' : 'rgba(140, 160, 195, 0.5)';
      ctx.lineWidth = slash.isSuccess ? 26 * fadeOut : 14 * fadeOut;
      ctx.lineCap = 'round';
      ctx.shadowColor = slash.isSuccess ? '#ffffff' : '#8ea2c4';
      ctx.shadowBlur = slash.isSuccess ? 28 : 12;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(curX, curY);
      ctx.stroke();

      const angle = Math.atan2(y1 - y0, x1 - x0);
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      const midX = (x0 + curX) * 0.52;
      const midY = (y0 + curY) * 0.52;
      const halfThick = (slash.isSuccess ? 14 : 7) * fadeOut;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo(midX + nx * halfThick, midY + ny * halfThick, curX, curY);
      ctx.quadraticCurveTo(midX - nx * halfThick, midY - ny * halfThick, x0, y0);
      ctx.closePath();
      ctx.fill();

      if (slash.isSuccess) {
        ctx.strokeStyle = 'rgba(248, 224, 152, 0.9)';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(x0 + 28, y0 - 14);
        ctx.lineTo(curX - 18, curY + 8);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 3. Calligraphic Ink Win/Loss Stamp
    if (t >= 95) {
      const st = t - 95;
      const slamP = Math.min(1, st / 130);
      const scale = 1.65 - 0.65 * (1 - Math.pow(1 - slamP, 3));
      const alpha = Math.min(1, st / 90);

      const cx = W / 2;
      const cy = H * 0.42;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      const isWin = slash.isSuccess;
      ctx.fillStyle = isWin ? 'rgba(18, 26, 44, 0.88)' : 'rgba(16, 20, 30, 0.9)';
      ctx.beginPath();
      ctx.arc(0, 0, 82, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isWin ? '#e04234' : '#7f8da6';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0.12, Math.PI * 1.94);
      ctx.stroke();

      ctx.strokeStyle = isWin ? 'rgba(244, 220, 150, 0.75)' : 'rgba(160, 174, 198, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 66, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isWin ? 'rgba(224, 66, 52, 0.78)' : 'rgba(28, 36, 52, 0.85)';
      const dots = [
        [-92, -32, 4.5],
        [88, -44, 3.5],
        [96, 22, 5],
        [-84, 54, 3.8],
        [46, -86, 3],
        [-52, 84, 4],
      ];
      for (const [dx, dy, dr] of dots) {
        ctx.beginPath();
        ctx.arc(dx, dy, dr, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isWin ? '#ff5b4d' : '#cfd7e6';
      ctx.font = `900 84px ${SERIF_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
      ctx.shadowBlur = 10;
      ctx.fillText(slash.stampChar, 0, 3);
      ctx.restore();

      // Reaction time & outcome plate
      ctx.save();
      ctx.globalAlpha = Math.min(1, st / 140);
      const plateY = H * 0.62;
      ctx.fillStyle = 'rgba(14, 21, 36, 0.88)';
      ctx.fillRect(68, plateY - 42, W - 136, 98);
      ctx.strokeStyle = isWin ? '#d8b566' : 'rgba(160, 175, 200, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(68, plateY - 42, W - 136, 98);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isWin ? '#f4dc96' : '#d5dde9';
      ctx.font = `700 36px ${SERIF_FONT}`;
      ctx.fillText(slash.reactionText, W / 2, plateY - 8);

      ctx.fillStyle = '#f7f2e7';
      ctx.font = `600 18px ${SERIF_FONT}`;
      ctx.fillText(slash.stampSubText, W / 2, plateY + 30);

      if (slash.isNewBest) {
        ctx.fillStyle = '#e04234';
        ctx.fillRect(W / 2 - 78, plateY - 68, 156, 24);
        ctx.strokeStyle = '#f4dc96';
        ctx.lineWidth = 1;
        ctx.strokeRect(W / 2 - 78, plateY - 68, 156, 24);
        ctx.fillStyle = '#fff9ee';
        ctx.font = `700 13px ${SERIF_FONT}`;
        ctx.fillText('自己最速更新！', W / 2, plateY - 56);
      }

      if (state.isMultiRound && state.canAdvanceMultiRound && state.hasNextRound) {
        ctx.fillStyle = 'rgba(244, 220, 150, 0.9)';
        ctx.font = `500 14px ${SERIF_FONT}`;
        ctx.fillText(
          state.isCoarsePointer ? 'タップで次の勝負へ' : 'クリック または Space で次の勝負へ',
          W / 2,
          plateY + 78,
        );
      }
      ctx.restore();
    }

    ctx.restore();
  }
}
