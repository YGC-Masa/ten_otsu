import type { GameAssets } from './assets';
import type { GameSimulation } from './simulation';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  SlicedHalf,
  TARGET_CONFIGS,
} from './types';

const FONT_BRUSH =
  '"Hiragino Mincho ProN", "Yu Mincho", "IPA PMincho", "Noto Serif JP", "IPAPGothic", "WenQuanYi Zen Hei", serif';

export class GameRenderer {
  private ctx: CanvasRenderingContext2D;
  private assets: GameAssets;

  constructor(ctx: CanvasRenderingContext2D, assets: GameAssets) {
    this.ctx = ctx;
    this.assets = assets;
  }

  public setAssets(assets: GameAssets): void {
    this.assets = assets;
  }

  public render(sim: GameSimulation): void {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake on bomb / hazard hit
    if (sim.shakeTimer > 0) {
      const mag = sim.shakeIntensity * (sim.shakeTimer / 0.3);
      ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
    }

    this.drawBackground(sim);
    this.drawSakuraPetals(sim, false);

    if (sim.screen === 'playing') {
      this.drawSlicedHalves(sim);
      this.drawFlyingBananas(sim);
      this.drawActiveTargets(sim);
      this.drawParticles(sim);
      this.drawSlashFlashes(sim);
      this.drawBladeTrail(sim);
      this.drawCallouts(sim);

      if (sim.subState === 'countdown') {
        this.drawCountdown(sim);
      }

      if (sim.cutInTimer > 0) {
        this.drawFrenzyEyeCutIn(sim);
      }

      if (sim.damageFlash > 0) {
        ctx.fillStyle = `rgba(210, 28, 42, ${sim.damageFlash * 0.55})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }

      if (sim.frenzyFlash > 0) {
        ctx.fillStyle = `rgba(255, 224, 120, ${sim.frenzyFlash * 0.35})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
    }

    this.drawSakuraPetals(sim, true);
    ctx.restore();
  }

  private drawBackground(sim: GameSimulation): void {
    const ctx = this.ctx;
    if (this.assets.dojoBg) {
      ctx.drawImage(this.assets.dojoBg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    } else {
      // Fallback ink-navy moonlit dojo gradient
      const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
      g.addColorStop(0, '#0a1226');
      g.addColorStop(0.5, '#121d38');
      g.addColorStop(1, '#080d1a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    // Subtle atmospheric vignette for high target contrast
    const vig = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.45,
      LOGICAL_WIDTH * 0.25,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      LOGICAL_HEIGHT * 0.68,
    );
    vig.addColorStop(0, 'rgba(8, 13, 28, 0.04)');
    vig.addColorStop(1, 'rgba(4, 8, 18, 0.46)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    // Golden-sakura aura border during 『大乱舞』
    if (sim.frenzyActive && sim.screen === 'playing') {
      const pulse = 0.55 + 0.45 * Math.sin(sim.elapsedPlayTime * 9);
      const borderGrad = ctx.createLinearGradient(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      borderGrad.addColorStop(0, `rgba(245, 200, 76, ${0.22 + 0.16 * pulse})`);
      borderGrad.addColorStop(0.5, `rgba(255, 190, 220, ${0.12 + 0.1 * pulse})`);
      borderGrad.addColorStop(1, `rgba(245, 200, 76, ${0.22 + 0.16 * pulse})`);
      ctx.strokeStyle = borderGrad;
      ctx.lineWidth = 10;
      ctx.strokeRect(5, 5, LOGICAL_WIDTH - 10, LOGICAL_HEIGHT - 10);
    }
  }

  private drawSakuraPetals(sim: GameSimulation, foregroundOnly: boolean): void {
    const ctx = this.ctx;
    for (let i = 0; i < sim.sakuraPetals.length; i++) {
      const isFg = i % 4 === 0;
      if (isFg !== foregroundOnly) continue;
      const p = sim.sakuraPetals[i];
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = isFg ? p.alpha * 0.65 : p.alpha * 0.55;

      const s = p.size;
      const grad = ctx.createRadialGradient(-s * 0.2, -s * 0.2, 1, 0, 0, s);
      grad.addColorStop(0, '#fff5f9');
      grad.addColorStop(0.6, '#ffc8df');
      grad.addColorStop(1, '#f498be');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, -s * 0.65);
      ctx.bezierCurveTo(s * 0.55, -s * 0.55, s * 0.6, s * 0.4, 0, s * 0.72);
      ctx.bezierCurveTo(-s * 0.6, s * 0.4, -s * 0.55, -s * 0.55, 0, -s * 0.65);
      ctx.fill();
      ctx.restore();
    }
  }

  private drawActiveTargets(sim: GameSimulation): void {
    const ctx = this.ctx;
    for (const t of sim.targets) {
      if (t.sliced) continue;
      const cfg = TARGET_CONFIGS[t.kind];
      const img = this.assets.targets[t.kind];

      ctx.save();
      ctx.translate(t.x, t.y);
      ctx.rotate(t.rotation);

      // Subtle soft radial glow for hazards and 200-pt signature targets
      if (cfg.isHazard) {
        const pulse = 0.5 + 0.5 * Math.sin(sim.elapsedPlayTime * 14 + t.id);
        const r = t.hitRadius * 1.25;
        const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
        const alpha = 0.22 + 0.16 * pulse;
        grad.addColorStop(0, t.kind === 'bomb' ? `rgba(255, 92, 24, ${alpha})` : `rgba(225, 42, 66, ${alpha})`);
        grad.addColorStop(1, 'rgba(255, 50, 50, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (cfg.points >= 200) {
        const r = t.hitRadius * 1.22;
        const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
        grad.addColorStop(0, 'rgba(255, 226, 110, 0.24)');
        grad.addColorStop(1, 'rgba(255, 226, 110, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (img) {
        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 12;
        ctx.shadowOffsetY = 6;
        ctx.drawImage(img, -t.drawWidth / 2, -t.drawHeight / 2, t.drawWidth, t.drawHeight);
      } else {
        // Fallback shaded circle if image not yet loaded
        ctx.fillStyle = cfg.crossSectionOuter;
        ctx.beginPath();
        ctx.arc(0, 0, t.hitRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  private drawSlicedHalves(sim: GameSimulation): void {
    const ctx = this.ctx;
    for (const h of sim.halves) {
      this.drawSingleHalf(ctx, h);
    }
  }

  private drawSingleHalf(ctx: CanvasRenderingContext2D, h: SlicedHalf): void {
    const img = this.assets.targets[h.kind];
    const cfg = TARGET_CONFIGS[h.kind];
    const maxDim = Math.max(h.drawWidth, h.drawHeight);

    ctx.save();
    ctx.globalAlpha = h.alpha;
    ctx.translate(h.x, h.y);
    ctx.rotate(h.rotation);

    // Clip to one side of the slash line in local coordinates
    ctx.save();
    ctx.rotate(h.localCutAngle);
    ctx.beginPath();
    if (h.side === 1) {
      ctx.rect(-maxDim, 0, maxDim * 2, maxDim);
    } else {
      ctx.rect(-maxDim, -maxDim, maxDim * 2, maxDim);
    }
    ctx.clip();

    // Rotate back to draw sprite in its own local frame
    ctx.rotate(-h.localCutAngle);
    if (img) {
      ctx.drawImage(img, -h.drawWidth / 2, -h.drawHeight / 2, h.drawWidth, h.drawHeight);
    } else {
      ctx.fillStyle = cfg.crossSectionOuter;
      ctx.beginPath();
      ctx.arc(0, 0, maxDim * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Hand-painted cross-section along the cut plane!
    ctx.save();
    ctx.rotate(h.localCutAngle);
    const cutLen = Math.min(h.drawWidth, h.drawHeight) * 0.42;
    const thickness = Math.max(7, cutLen * 0.24);
    const yOff = h.side * 1.5;

    // Outer rind/bark rim
    ctx.fillStyle = cfg.crossSectionOuter;
    ctx.beginPath();
    ctx.ellipse(0, yOff, cutLen, thickness + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner juicy flesh / hollow bamboo / coiled straw
    ctx.fillStyle = cfg.crossSectionInner;
    ctx.beginPath();
    ctx.ellipse(0, yOff, cutLen * 0.88, thickness * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    // Species-specific cross-section detail
    if (h.kind === 'watermelon') {
      ctx.fillStyle = '#1b1116';
      for (let s = -2; s <= 2; s++) {
        ctx.beginPath();
        ctx.ellipse(s * cutLen * 0.28, yOff, 2.5, 1.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (h.kind === 'bamboo') {
      // Hollow dark-green interior cavity
      ctx.fillStyle = '#2d4f28';
      ctx.beginPath();
      ctx.ellipse(0, yOff, cutLen * 0.5, thickness * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (h.kind === 'makiwara') {
      // Concentric coiled straw rings
      ctx.strokeStyle = '#9e7438';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, yOff, cutLen * 0.55, thickness * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (h.kind === 'pineapple') {
      // Bright fibrous core
      ctx.fillStyle = '#fff9c4';
      ctx.beginPath();
      ctx.ellipse(0, yOff, cutLen * 0.35, thickness * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bright specular highlight along the fresh cut
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-cutLen * 0.85, yOff);
    ctx.lineTo(cutLen * 0.85, yOff);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  private drawFlyingBananas(sim: GameSimulation): void {
    const ctx = this.ctx;
    const img = this.assets.bananaSingle;
    for (const b of sim.flyingBananas) {
      ctx.save();
      ctx.globalAlpha = b.alpha;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rotation);
      const size = 256 * b.scale;
      if (img) {
        ctx.drawImage(img, -size / 2, -size / 2, size, size);
      } else {
        ctx.fillStyle = '#ffe135';
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawParticles(sim: GameSimulation): void {
    const ctx = this.ctx;
    for (const p of sim.particles) {
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 3.5 * p.alpha;
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.shape === 'splinter') {
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 0.5, -p.size * 0.16, p.size, p.size * 0.32);
      } else if (p.shape === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.moveTo(0, -p.size);
        ctx.lineTo(p.size * 0.35, 0);
        ctx.lineTo(0, p.size);
        ctx.lineTo(-p.size * 0.35, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        // Juicy droplet
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawSlashFlashes(sim: GameSimulation): void {
    const ctx = this.ctx;
    for (const f of sim.slashFlashes) {
      const t = f.life / f.maxLife;
      ctx.save();
      ctx.globalAlpha = t;
      ctx.lineCap = 'round';

      // Outer pale-sakura / gold glow
      ctx.strokeStyle = '#ffbddb';
      ctx.lineWidth = 10 * t;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();

      // Razor-sharp silver-white core
      ctx.strokeStyle = f.color;
      ctx.lineWidth = 4 * t;
      ctx.beginPath();
      ctx.moveTo(f.x1, f.y1);
      ctx.lineTo(f.x2, f.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawBladeTrail(sim: GameSimulation): void {
    const pts = sim.bladeTrail;
    if (pts.length < 2) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Pale-sakura glowing outer blade trail
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const lifeRatio = 1 - p1.age / p1.maxAge;
      const tipRatio = i / (pts.length - 1);
      const width = Math.max(1.5, 16 * lifeRatio * tipRatio);

      ctx.strokeStyle = `rgba(255, 198, 224, ${lifeRatio * 0.55})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // Crisp luminous silver-white inner sword flash (剣閃)
    for (let i = 1; i < pts.length; i++) {
      const p0 = pts[i - 1];
      const p1 = pts[i];
      const lifeRatio = 1 - p1.age / p1.maxAge;
      const tipRatio = i / (pts.length - 1);
      const width = Math.max(1, 6.5 * lifeRatio * tipRatio);

      ctx.strokeStyle = `rgba(246, 250, 255, ${lifeRatio * 0.96})`;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  private drawCallouts(sim: GameSimulation): void {
    const ctx = this.ctx;
    for (const c of sim.callouts) {
      const progress = 1 - c.life / c.maxLife;
      const alpha = progress > 0.7 ? (1 - progress) / 0.3 : 1;
      const pop = progress < 0.15 ? 0.82 + (progress / 0.15) * 0.28 : 1.0;

      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(c.x, c.y);
      ctx.scale(c.scale * pop, c.scale * pop);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = `900 ${c.fontSize}px ${FONT_BRUSH}`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 6;
      ctx.strokeStyle = c.strokeColor;
      ctx.strokeText(c.text, 0, 0);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, 0, 0);

      if (c.subText) {
        ctx.font = `800 ${Math.round(c.fontSize * 0.5)}px ${FONT_BRUSH}`;
        ctx.lineWidth = 4;
        ctx.strokeText(c.subText, 0, c.fontSize * 0.72);
        ctx.fillStyle = '#fff5f7';
        ctx.fillText(c.subText, 0, c.fontSize * 0.72);
      }

      ctx.restore();
    }
  }

  private drawCountdown(sim: GameSimulation): void {
    const ctx = this.ctx;
    const countNum = Math.ceil(sim.countdownLeft);
    const frac = sim.countdownLeft - Math.floor(sim.countdownLeft);
    const scale = 0.85 + Math.sin(frac * Math.PI) * 0.32;
    const text = countNum >= 1 ? `${countNum}` : '始め！';

    ctx.save();
    ctx.translate(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.46);

    // Subtle dark brush ink halo behind number
    const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 115);
    halo.addColorStop(0, 'rgba(8, 13, 28, 0.72)');
    halo.addColorStop(1, 'rgba(8, 13, 28, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, 115, 0, Math.PI * 2);
    ctx.fill();

    // Diagonal golden accent slash
    ctx.save();
    ctx.rotate(-0.18);
    const g = ctx.createLinearGradient(-150, 0, 150, 0);
    g.addColorStop(0, 'rgba(245, 200, 76, 0)');
    g.addColorStop(0.5, 'rgba(255, 230, 138, 0.9)');
    g.addColorStop(1, 'rgba(245, 200, 76, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-150, -3, 300, 6);
    ctx.restore();

    ctx.scale(scale, scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 118px ${FONT_BRUSH}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#070b14';
    ctx.strokeText(text, 0, 0);

    const textGrad = ctx.createLinearGradient(0, -60, 0, 60);
    textGrad.addColorStop(0, '#ffffff');
    textGrad.addColorStop(0.6, '#e3eeff');
    textGrad.addColorStop(1, '#b6c9e8');
    ctx.fillStyle = textGrad;
    ctx.fillText(text, 0, 0);

    ctx.font = `700 20px ${FONT_BRUSH}`;
    ctx.lineWidth = 5;
    ctx.strokeText('スワイプで斬れ！', 0, 86);
    ctx.fillStyle = '#ffd1e6';
    ctx.fillText('スワイプで斬れ！', 0, 86);

    ctx.restore();
  }

  /**
   * Final 10 seconds 『大乱舞』 cut-in:
   * Horizontally crops ONLY Misora's two eyes from the uploaded WebP image
   * and flashes it across the upper area without pausing time or input!
   */
  private drawFrenzyEyeCutIn(sim: GameSimulation): void {
    const ctx = this.ctx;
    const t = 1 - sim.cutInTimer / sim.cutInDuration; // 0 -> 1

    // Fast slide-in (0..0.14), steady hold (0.14..0.78), crisp fade/slide-out (0.78..1.0)
    let slideX = 0;
    let alpha = 1;
    if (t < 0.14) {
      const p = t / 0.14;
      slideX = (1 - p) * (1 - p) * LOGICAL_WIDTH;
      alpha = p;
    } else if (t > 0.78) {
      const p = (t - 0.78) / 0.22;
      slideX = -p * p * LOGICAL_WIDTH * 0.75;
      alpha = 1 - p;
    }

    const bannerTop = 108;
    const bannerH = 114;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.translate(slideX, 0);

    // Ink-navy & crimson speed-line backdrop band
    const bgGrad = ctx.createLinearGradient(0, bannerTop, LOGICAL_WIDTH, bannerTop);
    bgGrad.addColorStop(0, 'rgba(10, 16, 32, 0.94)');
    bgGrad.addColorStop(0.5, 'rgba(34, 20, 48, 0.95)');
    bgGrad.addColorStop(1, 'rgba(10, 16, 32, 0.94)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, bannerH);

    // Draw ONLY Misora's eyes cropped horizontally from misora_budo_gi_main40.webp (1024x1536)
    const misora = this.assets.misora;
    if (misora && misora.naturalWidth > 0 && misora.naturalHeight > 0) {
      const mw = misora.naturalWidth;
      const mh = misora.naturalHeight;
      // Tight horizontal band containing ONLY both eyes & eyebrows (no ear/mouth)
      const sx = mw * 0.43;
      const sy = mh * 0.172;
      const sw = mw * 0.305;
      const sh = mh * 0.068;

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, bannerTop + 4, LOGICAL_WIDTH, bannerH - 8);
      ctx.clip();

      // Draw crisp wide horizontal eye strip centered in the upper cut-in band
      const destH = bannerH - 8;
      const destW = (sw / sh) * destH;
      const destX = (LOGICAL_WIDTH - destW) / 2;
      ctx.drawImage(misora, sx, sy, sw, sh, destX, bannerTop + 4, destW, destH);

      // Soft horizontal vignette blending the edges into the ink-navy band
      const edgeFade = ctx.createLinearGradient(0, bannerTop, LOGICAL_WIDTH, bannerTop);
      edgeFade.addColorStop(0, 'rgba(10, 16, 32, 0.92)');
      edgeFade.addColorStop(0.16, 'rgba(10, 16, 32, 0)');
      edgeFade.addColorStop(0.84, 'rgba(10, 16, 32, 0)');
      edgeFade.addColorStop(1, 'rgba(10, 16, 32, 0.92)');
      ctx.fillStyle = edgeFade;
      ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, bannerH);
      ctx.restore();
    }

    // Golden horizontal borders & diagonal slash streaks
    ctx.fillStyle = '#f5c84c';
    ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, 3.5);
    ctx.fillRect(0, bannerTop + bannerH - 3.5, LOGICAL_WIDTH, 3.5);

    ctx.strokeStyle = 'rgba(255, 236, 150, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, bannerTop + bannerH - 12);
    ctx.lineTo(130, bannerTop + 10);
    ctx.moveTo(LOGICAL_WIDTH - 130, bannerTop + bannerH - 10);
    ctx.lineTo(LOGICAL_WIDTH - 14, bannerTop + 12);
    ctx.stroke();

    // Calligraphy callout overlaid cleanly along the lower-right / left without hiding eyes
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `900 32px ${FONT_BRUSH}`;
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#14070c';
    ctx.strokeText('大乱舞', 18, bannerTop + bannerH * 0.5);
    ctx.fillStyle = '#ffe680';
    ctx.fillText('大乱舞', 18, bannerTop + bannerH * 0.5);

    ctx.textAlign = 'right';
    ctx.font = `900 22px ${FONT_BRUSH}`;
    ctx.lineWidth = 5;
    ctx.strokeText('得点2倍！', LOGICAL_WIDTH - 18, bannerTop + bannerH * 0.52);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('得点2倍！', LOGICAL_WIDTH - 18, bannerTop + bannerH * 0.52);

    ctx.restore();
  }
}
