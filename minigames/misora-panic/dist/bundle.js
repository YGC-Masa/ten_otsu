(() => {
  // src/assets.ts
  var ASSET_PATHS = {
    dojoBg: "assets/backgrounds/dojo_bg.png",
    misora: "assets/images/misora_budo_gi_main40.webp",
    bananaSingle: "assets/sprites/banana_single.png",
    pineapple: "assets/sprites/pineapple.png",
    banana_bunch: "assets/sprites/banana_bunch.png",
    watermelon: "assets/sprites/watermelon.png",
    apple: "assets/sprites/apple.png",
    bamboo: "assets/sprites/bamboo.png",
    makiwara: "assets/sprites/makiwara.png",
    bomb: "assets/sprites/bomb.png",
    omamori: "assets/sprites/omamori.png"
  };
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
  async function loadAllAssets() {
    const [
      dojoBg,
      misora,
      bananaSingle,
      pineapple,
      banana_bunch,
      watermelon,
      apple,
      bamboo,
      makiwara,
      bomb,
      omamori
    ] = await Promise.all([
      loadImage(ASSET_PATHS.dojoBg),
      loadImage(ASSET_PATHS.misora),
      loadImage(ASSET_PATHS.bananaSingle),
      loadImage(ASSET_PATHS.pineapple),
      loadImage(ASSET_PATHS.banana_bunch),
      loadImage(ASSET_PATHS.watermelon),
      loadImage(ASSET_PATHS.apple),
      loadImage(ASSET_PATHS.bamboo),
      loadImage(ASSET_PATHS.makiwara),
      loadImage(ASSET_PATHS.bomb),
      loadImage(ASSET_PATHS.omamori)
    ]);
    return {
      dojoBg,
      misora,
      bananaSingle,
      targets: {
        pineapple,
        banana_bunch,
        watermelon,
        apple,
        bamboo,
        makiwara,
        bomb,
        omamori
      }
    };
  }

  // src/types.ts
  var LOGICAL_WIDTH = 540;
  var LOGICAL_HEIGHT = 960;
  var ROUND_DURATION = 60;
  var COUNTDOWN_DURATION = 3;
  var FRENZY_START_REMAINING = 10;
  var TARGET_CONFIGS = {
    pineapple: {
      kind: "pineapple",
      label: "\u30D1\u30A4\u30CA\u30C3\u30D7\u30EB",
      points: 200,
      isHazard: false,
      drawWidth: 96,
      drawHeight: 158,
      hitRadius: 56,
      crossSectionOuter: "#d98a18",
      crossSectionInner: "#ffe96b",
      particleColors: ["#ffe45e", "#ffb703", "#fff4a3", "#52b788"],
      particleStyle: "juice"
    },
    banana_bunch: {
      kind: "banana_bunch",
      label: "\u623F\u30D0\u30CA\u30CA",
      points: 200,
      isHazard: false,
      drawWidth: 132,
      drawHeight: 132,
      hitRadius: 58,
      crossSectionOuter: "#f2c922",
      crossSectionInner: "#fff8cf",
      particleColors: ["#ffe44d", "#fff6b8", "#f5b800"],
      particleStyle: "banana"
    },
    watermelon: {
      kind: "watermelon",
      label: "\u7E1E\u30B9\u30A4\u30AB",
      points: 100,
      isHazard: false,
      drawWidth: 118,
      drawHeight: 118,
      hitRadius: 54,
      crossSectionOuter: "#2d7a36",
      crossSectionInner: "#ff3b4e",
      particleColors: ["#ff3b4e", "#ff6b7a", "#d90429", "#2b9348"],
      particleStyle: "juice"
    },
    apple: {
      kind: "apple",
      label: "\u8D64\u30EA\u30F3\u30B4",
      points: 100,
      isHazard: false,
      drawWidth: 96,
      drawHeight: 96,
      hitRadius: 46,
      crossSectionOuter: "#c9182b",
      crossSectionInner: "#fff5d6",
      particleColors: ["#ff4d5a", "#fff1cc", "#d90429"],
      particleStyle: "juice"
    },
    bamboo: {
      kind: "bamboo",
      label: "\u9752\u7AF9",
      points: 100,
      isHazard: false,
      drawWidth: 74,
      drawHeight: 148,
      hitRadius: 50,
      crossSectionOuter: "#3c8d30",
      crossSectionInner: "#e7f0c3",
      particleColors: ["#69b34c", "#c8e096", "#2f6f24", "#eef5cf"],
      particleStyle: "wood"
    },
    makiwara: {
      kind: "makiwara",
      label: "\u5DFB\u85C1",
      points: 100,
      isHazard: false,
      drawWidth: 76,
      drawHeight: 148,
      hitRadius: 52,
      crossSectionOuter: "#b88b4a",
      crossSectionInner: "#f0d28b",
      particleColors: ["#e3be74", "#c99b4f", "#f5dfa6", "#9e7438"],
      particleStyle: "straw"
    },
    bomb: {
      kind: "bomb",
      label: "\u7206\u5F3E",
      points: -300,
      isHazard: true,
      drawWidth: 102,
      drawHeight: 102,
      hitRadius: 43,
      crossSectionOuter: "#1c1f26",
      crossSectionInner: "#ff6b1a",
      particleColors: ["#ff5400", "#ffbe0b", "#2b2d42", "#e5383b"],
      particleStyle: "hazard"
    },
    omamori: {
      kind: "omamori",
      label: "\u304A\u5B88\u308A",
      points: -200,
      isHazard: true,
      drawWidth: 74,
      drawHeight: 136,
      hitRadius: 42,
      crossSectionOuter: "#a4161a",
      crossSectionInner: "#ffd166",
      particleColors: ["#e5383b", "#ffccd5", "#f5c84c"],
      particleStyle: "hazard"
    }
  };

  // src/renderer.ts
  var FONT_BRUSH = '"Hiragino Mincho ProN", "Yu Mincho", "IPA PMincho", "Noto Serif JP", "IPAPGothic", "WenQuanYi Zen Hei", serif';
  var GameRenderer = class {
    ctx;
    assets;
    constructor(ctx, assets) {
      this.ctx = ctx;
      this.assets = assets;
    }
    setAssets(assets) {
      this.assets = assets;
    }
    render(sim) {
      const ctx = this.ctx;
      ctx.save();
      if (sim.shakeTimer > 0) {
        const mag = sim.shakeIntensity * (sim.shakeTimer / 0.3);
        ctx.translate((Math.random() * 2 - 1) * mag, (Math.random() * 2 - 1) * mag);
      }
      this.drawBackground(sim);
      this.drawSakuraPetals(sim, false);
      if (sim.screen === "playing") {
        this.drawSlicedHalves(sim);
        this.drawFlyingBananas(sim);
        this.drawActiveTargets(sim);
        this.drawParticles(sim);
        this.drawSlashFlashes(sim);
        this.drawBladeTrail(sim);
        this.drawCallouts(sim);
        if (sim.subState === "countdown") {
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
    drawBackground(sim) {
      const ctx = this.ctx;
      if (this.assets.dojoBg) {
        ctx.drawImage(this.assets.dojoBg, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
        g.addColorStop(0, "#0a1226");
        g.addColorStop(0.5, "#121d38");
        g.addColorStop(1, "#080d1a");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      const vig = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.45,
        LOGICAL_WIDTH * 0.25,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        LOGICAL_HEIGHT * 0.68
      );
      vig.addColorStop(0, "rgba(8, 13, 28, 0.04)");
      vig.addColorStop(1, "rgba(4, 8, 18, 0.46)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      if (sim.frenzyActive && sim.screen === "playing") {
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
    drawSakuraPetals(sim, foregroundOnly) {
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
        grad.addColorStop(0, "#fff5f9");
        grad.addColorStop(0.6, "#ffc8df");
        grad.addColorStop(1, "#f498be");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.65);
        ctx.bezierCurveTo(s * 0.55, -s * 0.55, s * 0.6, s * 0.4, 0, s * 0.72);
        ctx.bezierCurveTo(-s * 0.6, s * 0.4, -s * 0.55, -s * 0.55, 0, -s * 0.65);
        ctx.fill();
        ctx.restore();
      }
    }
    drawActiveTargets(sim) {
      const ctx = this.ctx;
      for (const t of sim.targets) {
        if (t.sliced) continue;
        const cfg = TARGET_CONFIGS[t.kind];
        const img = this.assets.targets[t.kind];
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rotation);
        if (cfg.isHazard) {
          const pulse = 0.5 + 0.5 * Math.sin(sim.elapsedPlayTime * 14 + t.id);
          const r = t.hitRadius * 1.25;
          const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
          const alpha = 0.22 + 0.16 * pulse;
          grad.addColorStop(0, t.kind === "bomb" ? `rgba(255, 92, 24, ${alpha})` : `rgba(225, 42, 66, ${alpha})`);
          grad.addColorStop(1, "rgba(255, 50, 50, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (cfg.points >= 200) {
          const r = t.hitRadius * 1.22;
          const grad = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
          grad.addColorStop(0, "rgba(255, 226, 110, 0.24)");
          grad.addColorStop(1, "rgba(255, 226, 110, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
        if (img) {
          ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
          ctx.shadowBlur = 12;
          ctx.shadowOffsetY = 6;
          ctx.drawImage(img, -t.drawWidth / 2, -t.drawHeight / 2, t.drawWidth, t.drawHeight);
        } else {
          ctx.fillStyle = cfg.crossSectionOuter;
          ctx.beginPath();
          ctx.arc(0, 0, t.hitRadius, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    drawSlicedHalves(sim) {
      const ctx = this.ctx;
      for (const h of sim.halves) {
        this.drawSingleHalf(ctx, h);
      }
    }
    drawSingleHalf(ctx, h) {
      const img = this.assets.targets[h.kind];
      const cfg = TARGET_CONFIGS[h.kind];
      const maxDim = Math.max(h.drawWidth, h.drawHeight);
      ctx.save();
      ctx.globalAlpha = h.alpha;
      ctx.translate(h.x, h.y);
      ctx.rotate(h.rotation);
      ctx.save();
      ctx.rotate(h.localCutAngle);
      ctx.beginPath();
      if (h.side === 1) {
        ctx.rect(-maxDim, 0, maxDim * 2, maxDim);
      } else {
        ctx.rect(-maxDim, -maxDim, maxDim * 2, maxDim);
      }
      ctx.clip();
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
      ctx.save();
      ctx.rotate(h.localCutAngle);
      const cutLen = Math.min(h.drawWidth, h.drawHeight) * 0.42;
      const thickness = Math.max(7, cutLen * 0.24);
      const yOff = h.side * 1.5;
      ctx.fillStyle = cfg.crossSectionOuter;
      ctx.beginPath();
      ctx.ellipse(0, yOff, cutLen, thickness + 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = cfg.crossSectionInner;
      ctx.beginPath();
      ctx.ellipse(0, yOff, cutLen * 0.88, thickness * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      if (h.kind === "watermelon") {
        ctx.fillStyle = "#1b1116";
        for (let s = -2; s <= 2; s++) {
          ctx.beginPath();
          ctx.ellipse(s * cutLen * 0.28, yOff, 2.5, 1.5, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (h.kind === "bamboo") {
        ctx.fillStyle = "#2d4f28";
        ctx.beginPath();
        ctx.ellipse(0, yOff, cutLen * 0.5, thickness * 0.42, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (h.kind === "makiwara") {
        ctx.strokeStyle = "#9e7438";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, yOff, cutLen * 0.55, thickness * 0.46, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (h.kind === "pineapple") {
        ctx.fillStyle = "#fff9c4";
        ctx.beginPath();
        ctx.ellipse(0, yOff, cutLen * 0.35, thickness * 0.3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-cutLen * 0.85, yOff);
      ctx.lineTo(cutLen * 0.85, yOff);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
    drawFlyingBananas(sim) {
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
          ctx.fillStyle = "#ffe135";
          ctx.beginPath();
          ctx.ellipse(0, 0, 26, 10, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    drawParticles(sim) {
      const ctx = this.ctx;
      for (const p of sim.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        if (p.shape === "ring") {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 3.5 * p.alpha;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.shape === "splinter") {
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size * 0.5, -p.size * 0.16, p.size, p.size * 0.32);
        } else if (p.shape === "spark") {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.35, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.35, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    drawSlashFlashes(sim) {
      const ctx = this.ctx;
      for (const f of sim.slashFlashes) {
        const t = f.life / f.maxLife;
        ctx.save();
        ctx.globalAlpha = t;
        ctx.lineCap = "round";
        ctx.strokeStyle = "#ffbddb";
        ctx.lineWidth = 10 * t;
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.strokeStyle = f.color;
        ctx.lineWidth = 4 * t;
        ctx.beginPath();
        ctx.moveTo(f.x1, f.y1);
        ctx.lineTo(f.x2, f.y2);
        ctx.stroke();
        ctx.restore();
      }
    }
    drawBladeTrail(sim) {
      const pts = sim.bladeTrail;
      if (pts.length < 2) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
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
    drawCallouts(sim) {
      const ctx = this.ctx;
      for (const c of sim.callouts) {
        const progress = 1 - c.life / c.maxLife;
        const alpha = progress > 0.7 ? (1 - progress) / 0.3 : 1;
        const pop = progress < 0.15 ? 0.82 + progress / 0.15 * 0.28 : 1;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.translate(c.x, c.y);
        ctx.scale(c.scale * pop, c.scale * pop);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.font = `900 ${c.fontSize}px ${FONT_BRUSH}`;
        ctx.lineJoin = "round";
        ctx.lineWidth = 6;
        ctx.strokeStyle = c.strokeColor;
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, 0, 0);
        if (c.subText) {
          ctx.font = `800 ${Math.round(c.fontSize * 0.5)}px ${FONT_BRUSH}`;
          ctx.lineWidth = 4;
          ctx.strokeText(c.subText, 0, c.fontSize * 0.72);
          ctx.fillStyle = "#fff5f7";
          ctx.fillText(c.subText, 0, c.fontSize * 0.72);
        }
        ctx.restore();
      }
    }
    drawCountdown(sim) {
      const ctx = this.ctx;
      const countNum = Math.ceil(sim.countdownLeft);
      const frac = sim.countdownLeft - Math.floor(sim.countdownLeft);
      const scale = 0.85 + Math.sin(frac * Math.PI) * 0.32;
      const text = countNum >= 1 ? `${countNum}` : "\u59CB\u3081\uFF01";
      ctx.save();
      ctx.translate(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT * 0.46);
      const halo = ctx.createRadialGradient(0, 0, 12, 0, 0, 115);
      halo.addColorStop(0, "rgba(8, 13, 28, 0.72)");
      halo.addColorStop(1, "rgba(8, 13, 28, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 115, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.rotate(-0.18);
      const g = ctx.createLinearGradient(-150, 0, 150, 0);
      g.addColorStop(0, "rgba(245, 200, 76, 0)");
      g.addColorStop(0.5, "rgba(255, 230, 138, 0.9)");
      g.addColorStop(1, "rgba(245, 200, 76, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(-150, -3, 300, 6);
      ctx.restore();
      ctx.scale(scale, scale);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `900 118px ${FONT_BRUSH}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 10;
      ctx.strokeStyle = "#070b14";
      ctx.strokeText(text, 0, 0);
      const textGrad = ctx.createLinearGradient(0, -60, 0, 60);
      textGrad.addColorStop(0, "#ffffff");
      textGrad.addColorStop(0.6, "#e3eeff");
      textGrad.addColorStop(1, "#b6c9e8");
      ctx.fillStyle = textGrad;
      ctx.fillText(text, 0, 0);
      ctx.font = `700 20px ${FONT_BRUSH}`;
      ctx.lineWidth = 5;
      ctx.strokeText("\u30B9\u30EF\u30A4\u30D7\u3067\u65AC\u308C\uFF01", 0, 86);
      ctx.fillStyle = "#ffd1e6";
      ctx.fillText("\u30B9\u30EF\u30A4\u30D7\u3067\u65AC\u308C\uFF01", 0, 86);
      ctx.restore();
    }
    /**
     * Final 10 seconds 『大乱舞』 cut-in:
     * Horizontally crops ONLY Misora's two eyes from the uploaded WebP image
     * and flashes it across the upper area without pausing time or input!
     */
    drawFrenzyEyeCutIn(sim) {
      const ctx = this.ctx;
      const t = 1 - sim.cutInTimer / sim.cutInDuration;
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
      const bgGrad = ctx.createLinearGradient(0, bannerTop, LOGICAL_WIDTH, bannerTop);
      bgGrad.addColorStop(0, "rgba(10, 16, 32, 0.94)");
      bgGrad.addColorStop(0.5, "rgba(34, 20, 48, 0.95)");
      bgGrad.addColorStop(1, "rgba(10, 16, 32, 0.94)");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, bannerH);
      const misora = this.assets.misora;
      if (misora && misora.naturalWidth > 0 && misora.naturalHeight > 0) {
        const mw = misora.naturalWidth;
        const mh = misora.naturalHeight;
        const sx = mw * 0.43;
        const sy = mh * 0.172;
        const sw = mw * 0.305;
        const sh = mh * 0.068;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, bannerTop + 4, LOGICAL_WIDTH, bannerH - 8);
        ctx.clip();
        const destH = bannerH - 8;
        const destW = sw / sh * destH;
        const destX = (LOGICAL_WIDTH - destW) / 2;
        ctx.drawImage(misora, sx, sy, sw, sh, destX, bannerTop + 4, destW, destH);
        const edgeFade = ctx.createLinearGradient(0, bannerTop, LOGICAL_WIDTH, bannerTop);
        edgeFade.addColorStop(0, "rgba(10, 16, 32, 0.92)");
        edgeFade.addColorStop(0.16, "rgba(10, 16, 32, 0)");
        edgeFade.addColorStop(0.84, "rgba(10, 16, 32, 0)");
        edgeFade.addColorStop(1, "rgba(10, 16, 32, 0.92)");
        ctx.fillStyle = edgeFade;
        ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, bannerH);
        ctx.restore();
      }
      ctx.fillStyle = "#f5c84c";
      ctx.fillRect(0, bannerTop, LOGICAL_WIDTH, 3.5);
      ctx.fillRect(0, bannerTop + bannerH - 3.5, LOGICAL_WIDTH, 3.5);
      ctx.strokeStyle = "rgba(255, 236, 150, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(14, bannerTop + bannerH - 12);
      ctx.lineTo(130, bannerTop + 10);
      ctx.moveTo(LOGICAL_WIDTH - 130, bannerTop + bannerH - 10);
      ctx.lineTo(LOGICAL_WIDTH - 14, bannerTop + 12);
      ctx.stroke();
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.font = `900 32px ${FONT_BRUSH}`;
      ctx.lineJoin = "round";
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#14070c";
      ctx.strokeText("\u5927\u4E71\u821E", 18, bannerTop + bannerH * 0.5);
      ctx.fillStyle = "#ffe680";
      ctx.fillText("\u5927\u4E71\u821E", 18, bannerTop + bannerH * 0.5);
      ctx.textAlign = "right";
      ctx.font = `900 22px ${FONT_BRUSH}`;
      ctx.lineWidth = 5;
      ctx.strokeText("\u5F97\u70B92\u500D\uFF01", LOGICAL_WIDTH - 18, bannerTop + bannerH * 0.52);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("\u5F97\u70B92\u500D\uFF01", LOGICAL_WIDTH - 18, bannerTop + bannerH * 0.52);
      ctx.restore();
    }
  };

  // src/simulation.ts
  var GRAVITY = 890;
  var FRUIT_KINDS = [
    "pineapple",
    "banana_bunch",
    "watermelon",
    "apple",
    "bamboo",
    "makiwara"
  ];
  var HAZARD_KINDS = ["bomb", "omamori"];
  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }
  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }
  function segmentIntersectsCircle(x1, y1, x2, y2, cx, cy, r) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-4) {
      const px = cx - x1;
      const py = cy - y1;
      return px * px + py * py <= r * r;
    }
    const t = clamp(((cx - x1) * dx + (cy - y1) * dy) / lenSq, 0, 1);
    const nearestX = x1 + t * dx;
    const nearestY = y1 + t * dy;
    const distX = cx - nearestX;
    const distY = cy - nearestY;
    return distX * distX + distY * distY <= r * r;
  }
  var GameSimulation = class {
    screen = "title";
    subState = "countdown";
    score = 0;
    timeLeft = ROUND_DURATION;
    countdownLeft = COUNTDOWN_DURATION;
    combo = 0;
    maxCombo = 0;
    slicedCount = 0;
    bestScore = 0;
    topScores = [];
    isNewBest = false;
    frenzyActive = false;
    cutInTimer = 0;
    cutInDuration = 1.9;
    shakeTimer = 0;
    shakeIntensity = 0;
    damageFlash = 0;
    frenzyFlash = 0;
    elapsedPlayTime = 0;
    targets = [];
    halves = [];
    flyingBananas = [];
    particles = [];
    callouts = [];
    bladeTrail = [];
    slashFlashes = [];
    sakuraPetals = [];
    pointerPos = { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT / 2 };
    nextTargetId = 1;
    spawnTimer = 0;
    openingStep = 0;
    wavesSinceSignature = 0;
    comboDecayTimer = 0;
    // Single-stroke multi-slash tracking
    strokeHitCount = 0;
    strokeWindowTimer = 0;
    strokeCentroidX = 0;
    strokeCentroidY = 0;
    strokeBonusAwardedForCount = 0;
    callbacks;
    constructor(callbacks) {
      this.callbacks = callbacks;
      this.initSakuraPetals();
    }
    initSakuraPetals() {
      this.sakuraPetals = [];
      for (let i = 0; i < 24; i++) {
        this.sakuraPetals.push(this.createSakuraPetal(true));
      }
    }
    createSakuraPetal(randomY) {
      return {
        x: randRange(-30, LOGICAL_WIDTH + 30),
        y: randomY ? randRange(-20, LOGICAL_HEIGHT + 20) : randRange(-60, -10),
        vx: randRange(-28, -8),
        vy: randRange(32, 68),
        size: randRange(7, 14),
        rotation: randRange(0, Math.PI * 2),
        vr: randRange(-1.8, 1.8),
        swayPhase: randRange(0, Math.PI * 2),
        swaySpeed: randRange(1.4, 2.8),
        alpha: randRange(0.45, 0.85)
      };
    }
    startNewRound() {
      this.screen = "playing";
      this.subState = "countdown";
      this.score = 0;
      this.timeLeft = ROUND_DURATION;
      this.countdownLeft = COUNTDOWN_DURATION;
      this.combo = 0;
      this.maxCombo = 0;
      this.slicedCount = 0;
      this.isNewBest = false;
      this.frenzyActive = false;
      this.cutInTimer = 0;
      this.shakeTimer = 0;
      this.shakeIntensity = 0;
      this.damageFlash = 0;
      this.frenzyFlash = 0;
      this.elapsedPlayTime = 0;
      this.targets = [];
      this.halves = [];
      this.flyingBananas = [];
      this.particles = [];
      this.callouts = [];
      this.bladeTrail = [];
      this.slashFlashes = [];
      this.spawnTimer = 0.12;
      this.openingStep = 0;
      this.wavesSinceSignature = 0;
      this.comboDecayTimer = 0;
      this.resetStroke();
      this.callbacks.onHudDirty();
    }
    returnToTitle() {
      this.screen = "title";
      this.subState = "countdown";
      this.targets = [];
      this.halves = [];
      this.flyingBananas = [];
      this.particles = [];
      this.callouts = [];
      this.bladeTrail = [];
      this.slashFlashes = [];
      this.frenzyActive = false;
      this.cutInTimer = 0;
      this.callbacks.onHudDirty();
    }
    pause() {
      if (this.screen === "playing" && this.subState !== "paused") {
        this.subState = "paused";
        this.bladeTrail = [];
        this.resetStroke();
        this.callbacks.onHudDirty();
      }
    }
    resume() {
      if (this.screen === "playing" && this.subState === "paused") {
        this.subState = this.countdownLeft > 0 ? "countdown" : "active";
        this.callbacks.onHudDirty();
      }
    }
    beginStroke(x, y) {
      this.pointerPos.x = x;
      this.pointerPos.y = y;
      this.resetStroke();
      this.addBladePoint(x, y);
    }
    endStroke() {
      this.resetStroke();
    }
    resetStroke() {
      this.strokeHitCount = 0;
      this.strokeWindowTimer = 0;
      this.strokeBonusAwardedForCount = 0;
    }
    addBladePoint(x, y) {
      this.bladeTrail.push({
        x,
        y,
        age: 0,
        maxAge: 0.18
      });
      if (this.bladeTrail.length > 36) {
        this.bladeTrail.shift();
      }
    }
    /** Called on pointermove while dragging */
    handleSwipeSegment(x1, y1, x2, y2) {
      this.pointerPos.x = x2;
      this.pointerPos.y = y2;
      this.addBladePoint(x2, y2);
      if (this.screen !== "playing" || this.subState !== "active") return;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 1.5) return;
      const slashAngle = Math.atan2(dy, dx);
      const hitTargets = [];
      for (const target of this.targets) {
        if (target.sliced) continue;
        const effectiveRadius = target.hitRadius * (TARGET_CONFIGS[target.kind].isHazard ? 0.92 : 1.12);
        if (segmentIntersectsCircle(x1, y1, x2, y2, target.x, target.y, effectiveRadius)) {
          hitTargets.push(target);
        }
      }
      if (hitTargets.length === 0) return;
      hitTargets.sort((a, b) => {
        const da = (a.x - x1) * dx + (a.y - y1) * dy;
        const db = (b.x - x1) * dx + (b.y - y1) * dy;
        return da - db;
      });
      for (const target of hitTargets) {
        this.sliceTarget(target, slashAngle);
      }
      this.callbacks.onHudDirty();
    }
    sliceTarget(target, slashAngle) {
      target.sliced = true;
      const cfg = TARGET_CONFIGS[target.kind];
      const mult = this.frenzyActive ? 2 : 1;
      const flashLen = Math.max(target.drawWidth, target.drawHeight) * 0.95;
      this.slashFlashes.push({
        x1: target.x - Math.cos(slashAngle) * flashLen,
        y1: target.y - Math.sin(slashAngle) * flashLen,
        x2: target.x + Math.cos(slashAngle) * flashLen,
        y2: target.y + Math.sin(slashAngle) * flashLen,
        life: 0.2,
        maxLife: 0.2,
        color: cfg.isHazard ? "#ff595e" : this.frenzyActive ? "#ffe680" : "#ffffff"
      });
      if (cfg.isHazard) {
        this.score = Math.max(0, this.score + cfg.points);
        this.combo = 0;
        this.comboDecayTimer = 0;
        this.resetStroke();
        this.shakeTimer = 0.3;
        this.shakeIntensity = 12;
        this.damageFlash = 0.42;
        this.spawnHazardBurst(target.x, target.y, cfg.particleColors);
        this.callouts.push({
          x: clamp(target.x, 85, LOGICAL_WIDTH - 85),
          y: clamp(target.y - 16, 120, LOGICAL_HEIGHT - 120),
          vy: -75,
          text: `${cfg.points}`,
          subText: target.kind === "bomb" ? "\u7206\u5F3E\uFF01\u9023\u65AC\u89E3\u9664" : "\u304A\u5B88\u308A\uFF01\u9023\u65AC\u89E3\u9664",
          color: "#ff7582",
          strokeColor: "#240509",
          fontSize: 32,
          life: 0.95,
          maxLife: 0.95,
          scale: 1.15
        });
        return;
      }
      this.slicedCount += 1;
      this.combo += 1;
      this.comboDecayTimer = 3.2;
      if (this.combo > this.maxCombo) {
        this.maxCombo = this.combo;
      }
      const gained = cfg.points * mult;
      this.score += gained;
      this.strokeHitCount += 1;
      this.strokeWindowTimer = 0.2;
      this.strokeCentroidX = this.strokeHitCount === 1 ? target.x : (this.strokeCentroidX * (this.strokeHitCount - 1) + target.x) / this.strokeHitCount;
      this.strokeCentroidY = this.strokeHitCount === 1 ? target.y : (this.strokeCentroidY * (this.strokeHitCount - 1) + target.y) / this.strokeHitCount;
      if (this.strokeHitCount >= 2 && this.strokeHitCount > this.strokeBonusAwardedForCount) {
        const bonus = 80 * (this.strokeHitCount - 1) * mult;
        this.score += bonus;
        this.strokeBonusAwardedForCount = this.strokeHitCount;
        this.callouts.push({
          x: clamp(this.strokeCentroidX, 110, LOGICAL_WIDTH - 110),
          y: clamp(this.strokeCentroidY - 48, 130, LOGICAL_HEIGHT - 160),
          vy: -65,
          text: `${this.strokeHitCount}\u9023\u65AC\uFF01`,
          subText: `+${bonus}`,
          color: "#ffe680",
          strokeColor: "#3a1400",
          fontSize: Math.min(46, 30 + this.strokeHitCount * 3),
          life: 1,
          maxLife: 1,
          scale: 1.25
        });
      }
      this.callouts.push({
        x: clamp(target.x, 70, LOGICAL_WIDTH - 70),
        y: clamp(target.y - 10, 120, LOGICAL_HEIGHT - 100),
        vy: -85,
        text: `+${gained}`,
        color: cfg.points >= 200 ? "#ffe680" : "#ffffff",
        strokeColor: "#091020",
        fontSize: cfg.points >= 200 ? 30 : 24,
        life: 0.72,
        maxLife: 0.72,
        scale: 1
      });
      if (target.kind === "banana_bunch") {
        this.spawnBananaBurst(target);
      } else {
        this.spawnSplitHalves(target, slashAngle);
      }
      this.spawnHitParticles(target, slashAngle);
    }
    spawnSplitHalves(target, slashAngle) {
      const localCutAngle = slashAngle - target.rotation;
      const normalAngle = slashAngle + Math.PI / 2;
      const sepSpeed = randRange(125, 185);
      const nx = Math.cos(normalAngle);
      const ny = Math.sin(normalAngle);
      for (const side of [-1, 1]) {
        this.halves.push({
          kind: target.kind,
          x: target.x + nx * side * 8,
          y: target.y + ny * side * 8,
          vx: target.vx * 0.7 + nx * side * sepSpeed,
          vy: Math.min(target.vy * 0.65, -80) + ny * side * sepSpeed * 0.75 - 40,
          rotation: target.rotation,
          vr: target.vr + side * randRange(3.2, 5.8),
          drawWidth: target.drawWidth,
          drawHeight: target.drawHeight,
          localCutAngle,
          side,
          alpha: 1,
          life: 1.4,
          maxLife: 1.4
        });
      }
    }
    spawnBananaBurst(target) {
      const count = 5;
      for (let i = 0; i < count; i++) {
        const fanAngle = -Math.PI * 0.85 + i / (count - 1) * Math.PI * 0.7 + randRange(-0.15, 0.15);
        const speed = randRange(210, 360);
        this.flyingBananas.push({
          x: target.x + randRange(-14, 14),
          y: target.y + randRange(-12, 12),
          vx: target.vx * 0.35 + Math.cos(fanAngle) * speed,
          vy: Math.min(target.vy * 0.4, -100) + Math.sin(fanAngle) * speed - 90,
          rotation: randRange(0, Math.PI * 2),
          vr: randRange(-9, 9),
          scale: randRange(0.32, 0.4),
          alpha: 1,
          life: 1.45,
          maxLife: 1.45
        });
      }
    }
    spawnHitParticles(target, slashAngle) {
      const cfg = TARGET_CONFIGS[target.kind];
      const count = cfg.particleStyle === "banana" ? 16 : 20;
      this.particles.push({
        x: target.x,
        y: target.y,
        vx: 0,
        vy: 0,
        size: target.hitRadius * 0.7,
        color: this.frenzyActive ? "#ffe680" : "#ffd1e6",
        alpha: 0.9,
        life: 0.24,
        maxLife: 0.24,
        rotation: 0,
        vr: 0,
        shape: "ring",
        gravity: 0
      });
      for (let i = 0; i < count; i++) {
        const spread = randRange(-Math.PI, Math.PI);
        const alongSlash = Math.random() < 0.45 ? slashAngle + randRange(-0.45, 0.45) : spread;
        const speed = randRange(120, 440);
        const color = cfg.particleColors[i % cfg.particleColors.length];
        const shape = cfg.particleStyle === "wood" || cfg.particleStyle === "straw" ? "splinter" : cfg.particleStyle === "banana" ? i % 2 === 0 ? "spark" : "drop" : "drop";
        this.particles.push({
          x: target.x + randRange(-10, 10),
          y: target.y + randRange(-10, 10),
          vx: Math.cos(alongSlash) * speed,
          vy: Math.sin(alongSlash) * speed - randRange(40, 140),
          size: shape === "splinter" ? randRange(9, 18) : randRange(4, 10),
          color,
          alpha: 1,
          life: randRange(0.38, 0.72),
          maxLife: 0.72,
          rotation: randRange(0, Math.PI * 2),
          vr: randRange(-12, 12),
          shape,
          gravity: shape === "spark" ? 240 : 680
        });
      }
    }
    spawnHazardBurst(x, y, colors) {
      this.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 46,
        color: "#ff4d5a",
        alpha: 1,
        life: 0.3,
        maxLife: 0.3,
        rotation: 0,
        vr: 0,
        shape: "ring",
        gravity: 0
      });
      for (let i = 0; i < 26; i++) {
        const ang = randRange(0, Math.PI * 2);
        const spd = randRange(140, 480);
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          size: randRange(5, 13),
          color: colors[i % colors.length],
          alpha: 1,
          life: randRange(0.4, 0.78),
          maxLife: 0.78,
          rotation: randRange(0, Math.PI * 2),
          vr: randRange(-10, 10),
          shape: i % 3 === 0 ? "spark" : "drop",
          gravity: 460
        });
      }
    }
    update(dt) {
      const safeDt = Math.min(Math.max(dt, 0), 0.05);
      this.updateSakuraPetals(safeDt);
      if (this.screen !== "playing" || this.subState === "paused") {
        return;
      }
      for (let i = this.bladeTrail.length - 1; i >= 0; i--) {
        this.bladeTrail[i].age += safeDt;
        if (this.bladeTrail[i].age >= this.bladeTrail[i].maxAge) {
          this.bladeTrail.splice(i, 1);
        }
      }
      if (this.subState === "countdown") {
        this.countdownLeft -= safeDt;
        if (this.countdownLeft <= 0) {
          this.countdownLeft = 0;
          this.subState = "active";
          this.callbacks.onHudDirty();
        }
        return;
      }
      this.elapsedPlayTime += safeDt;
      this.timeLeft = Math.max(0, this.timeLeft - safeDt);
      if (!this.frenzyActive && this.timeLeft <= FRENZY_START_REMAINING && this.timeLeft > 0) {
        this.frenzyActive = true;
        this.cutInTimer = this.cutInDuration;
        this.frenzyFlash = 0.55;
        this.spawnTimer = Math.min(this.spawnTimer, 0.15);
        this.callbacks.onHudDirty();
      }
      if (this.cutInTimer > 0) {
        this.cutInTimer = Math.max(0, this.cutInTimer - safeDt);
      }
      if (this.shakeTimer > 0) {
        this.shakeTimer = Math.max(0, this.shakeTimer - safeDt);
      }
      if (this.damageFlash > 0) {
        this.damageFlash = Math.max(0, this.damageFlash - safeDt * 1.4);
      }
      if (this.frenzyFlash > 0) {
        this.frenzyFlash = Math.max(0, this.frenzyFlash - safeDt * 1.2);
      }
      if (this.strokeWindowTimer > 0) {
        this.strokeWindowTimer -= safeDt;
        if (this.strokeWindowTimer <= 0) {
          this.resetStroke();
        }
      }
      if (this.combo > 0 && this.comboDecayTimer > 0) {
        this.comboDecayTimer -= safeDt;
        if (this.comboDecayTimer <= 0) {
          this.combo = 0;
          this.callbacks.onHudDirty();
        }
      }
      if (this.timeLeft > 0.6) {
        this.spawnTimer -= safeDt;
        if (this.spawnTimer <= 0) {
          this.spawnWave();
        }
      }
      for (let i = this.targets.length - 1; i >= 0; i--) {
        const t = this.targets[i];
        if (t.sliced) {
          this.targets.splice(i, 1);
          continue;
        }
        t.x += t.vx * safeDt;
        t.y += t.vy * safeDt;
        t.vy += GRAVITY * safeDt;
        t.rotation += t.vr * safeDt;
        if (t.y > LOGICAL_HEIGHT + 160 || t.x < -180 || t.x > LOGICAL_WIDTH + 180) {
          this.targets.splice(i, 1);
        }
      }
      for (let i = this.halves.length - 1; i >= 0; i--) {
        const h = this.halves[i];
        h.x += h.vx * safeDt;
        h.y += h.vy * safeDt;
        h.vy += GRAVITY * 1.05 * safeDt;
        h.rotation += h.vr * safeDt;
        h.life -= safeDt;
        h.alpha = clamp(h.life / (h.maxLife * 0.45), 0, 1);
        if (h.life <= 0 || h.y > LOGICAL_HEIGHT + 180) {
          this.halves.splice(i, 1);
        }
      }
      for (let i = this.flyingBananas.length - 1; i >= 0; i--) {
        const b = this.flyingBananas[i];
        b.x += b.vx * safeDt;
        b.y += b.vy * safeDt;
        b.vy += GRAVITY * 1.05 * safeDt;
        b.rotation += b.vr * safeDt;
        b.life -= safeDt;
        b.alpha = clamp(b.life / (b.maxLife * 0.4), 0, 1);
        if (b.life <= 0 || b.y > LOGICAL_HEIGHT + 160) {
          this.flyingBananas.splice(i, 1);
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * safeDt;
        p.y += p.vy * safeDt;
        p.vy += p.gravity * safeDt;
        p.rotation += p.vr * safeDt;
        p.life -= safeDt;
        p.alpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.shape === "ring") {
          p.size += 280 * safeDt;
        }
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
      for (let i = this.slashFlashes.length - 1; i >= 0; i--) {
        this.slashFlashes[i].life -= safeDt;
        if (this.slashFlashes[i].life <= 0) {
          this.slashFlashes.splice(i, 1);
        }
      }
      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.y += c.vy * safeDt;
        c.vy *= 0.94;
        c.life -= safeDt;
        if (c.life <= 0) {
          this.callouts.splice(i, 1);
        }
      }
      if (this.timeLeft <= 0) {
        this.screen = "gameover";
        this.bladeTrail = [];
        this.resetStroke();
        this.callbacks.onRoundFinished();
      }
    }
    updateSakuraPetals(dt) {
      const speedBoost = this.frenzyActive ? 1.8 : 1;
      for (const p of this.sakuraPetals) {
        p.swayPhase += p.swaySpeed * dt * speedBoost;
        p.x += (p.vx + Math.sin(p.swayPhase) * 24) * dt * speedBoost;
        p.y += p.vy * dt * speedBoost;
        p.rotation += p.vr * dt * speedBoost;
        if (p.y > LOGICAL_HEIGHT + 30 || p.x < -50) {
          const fresh = this.createSakuraPetal(false);
          p.x = randRange(0, LOGICAL_WIDTH + 80);
          p.y = fresh.y;
          p.vx = fresh.vx;
          p.vy = fresh.vy;
          p.size = fresh.size;
        }
      }
    }
    spawnWave() {
      if (this.openingStep === 0) {
        this.openingStep = 1;
        this.launchTarget("pineapple", "bottom", 0.36);
        this.launchTarget("apple", "bottom", 0.66);
        this.spawnTimer = 1.45;
        return;
      }
      if (this.openingStep === 1) {
        this.openingStep = 2;
        this.launchTarget("banana_bunch", "left", 0.45);
        this.launchTarget("watermelon", "right", 0.55);
        this.spawnTimer = 1.45;
        return;
      }
      if (this.openingStep === 2) {
        this.openingStep = 3;
        this.launchTarget("pineapple", "bottom", 0.28);
        this.launchTarget("banana_bunch", "bottom", 0.54);
        this.launchTarget("bamboo", "right", 0.72);
        this.spawnTimer = 1.5;
        return;
      }
      if (this.frenzyActive) {
        const count = Math.random() < 0.5 ? 4 : 5;
        const edges = ["bottom", "left", "right"];
        for (let i = 0; i < count; i++) {
          const kind = i === 0 ? Math.random() < 0.5 ? "pineapple" : "banana_bunch" : FRUIT_KINDS[Math.floor(Math.random() * FRUIT_KINDS.length)];
          const edge = edges[Math.floor(Math.random() * edges.length)];
          const lane = (i + 0.5) / count;
          this.launchTarget(kind, edge, lane);
        }
        this.spawnTimer = randRange(0.58, 0.78);
        return;
      }
      const progress = clamp((this.elapsedPlayTime - 5) / 45, 0, 1);
      const minCount = progress < 0.35 ? 2 : progress < 0.72 ? 3 : 4;
      const maxCount = progress < 0.35 ? 3 : progress < 0.72 ? 4 : 5;
      const totalCount = minCount + Math.floor(Math.random() * (maxCount - minCount + 1));
      let hazardCount = 0;
      if (this.elapsedPlayTime > 7) {
        const hazardChance = 0.18 + progress * 0.26;
        if (Math.random() < hazardChance) {
          hazardCount = 1;
          if (progress > 0.65 && totalCount >= 4 && Math.random() < 0.25) {
            hazardCount = 2;
          }
        }
      }
      const fruitCount = Math.max(2, totalCount - hazardCount);
      const kinds = [];
      this.wavesSinceSignature += 1;
      let hasSignature = false;
      if (this.wavesSinceSignature >= 2 || Math.random() < 0.55) {
        kinds.push(Math.random() < 0.5 ? "pineapple" : "banana_bunch");
        hasSignature = true;
        this.wavesSinceSignature = 0;
      }
      while (kinds.length < fruitCount) {
        const k = this.pickWeightedFruit();
        if (k === "pineapple" || k === "banana_bunch") hasSignature = true;
        kinds.push(k);
      }
      if (hasSignature) this.wavesSinceSignature = 0;
      for (let h = 0; h < hazardCount; h++) {
        kinds.push(HAZARD_KINDS[Math.floor(Math.random() * HAZARD_KINDS.length)]);
      }
      for (let i = kinds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = kinds[i];
        kinds[i] = kinds[j];
        kinds[j] = tmp;
      }
      for (let i = 0; i < kinds.length; i++) {
        const lane = (i + 0.5) / kinds.length;
        const roll = Math.random();
        const edge = roll < 0.58 ? "bottom" : roll < 0.79 ? "left" : "right";
        this.launchTarget(kinds[i], edge, lane);
      }
      this.spawnTimer = randRange(1.52 - progress * 0.52, 1.85 - progress * 0.55);
    }
    pickWeightedFruit() {
      const r = Math.random();
      if (r < 0.22) return "pineapple";
      if (r < 0.44) return "banana_bunch";
      if (r < 0.59) return "watermelon";
      if (r < 0.74) return "apple";
      if (r < 0.87) return "bamboo";
      return "makiwara";
    }
    launchTarget(kind, edge, laneRatio) {
      const cfg = TARGET_CONFIGS[kind];
      let x = 0;
      let y = 0;
      let vx = 0;
      let vy = 0;
      if (edge === "bottom") {
        x = clamp(70 + laneRatio * (LOGICAL_WIDTH - 140) + randRange(-32, 32), 68, LOGICAL_WIDTH - 68);
        y = LOGICAL_HEIGHT + 75;
        const peakY = randRange(170, 340);
        const rise = y - peakY;
        vy = -Math.sqrt(2 * GRAVITY * rise);
        const targetPeakX = randRange(115, LOGICAL_WIDTH - 115);
        const timeToPeak = -vy / GRAVITY;
        vx = clamp((targetPeakX - x) / timeToPeak, -230, 230);
      } else if (edge === "left") {
        x = -65;
        y = randRange(LOGICAL_HEIGHT * 0.46, LOGICAL_HEIGHT * 0.74);
        const peakY = randRange(175, Math.min(y - 140, 380));
        const rise = Math.max(120, y - peakY);
        vy = -Math.sqrt(2 * GRAVITY * rise);
        vx = randRange(230, 355);
      } else {
        x = LOGICAL_WIDTH + 65;
        y = randRange(LOGICAL_HEIGHT * 0.46, LOGICAL_HEIGHT * 0.74);
        const peakY = randRange(175, Math.min(y - 140, 380));
        const rise = Math.max(120, y - peakY);
        vy = -Math.sqrt(2 * GRAVITY * rise);
        vx = -randRange(230, 355);
      }
      this.targets.push({
        id: this.nextTargetId++,
        kind,
        x,
        y,
        vx,
        vy,
        rotation: randRange(-0.4, 0.4),
        vr: randRange(-3.4, 3.4) || 1.6,
        hitRadius: cfg.hitRadius,
        drawWidth: cfg.drawWidth,
        drawHeight: cfg.drawHeight,
        sliced: false,
        spawnTime: this.elapsedPlayTime
      });
    }
    /** Deterministic test helper to slice all active non-hazard targets */
    slashAllActiveForTest() {
      let count = 0;
      for (const t of this.targets) {
        if (!t.sliced && !TARGET_CONFIGS[t.kind].isHazard) {
          this.sliceTarget(t, -Math.PI / 5);
          count++;
        }
      }
      this.callbacks.onHudDirty();
      return count;
    }
  };

  // ../opt/pillowfort/web-kit/platform.ts
  var HOST_STORAGE_TIMEOUT_MS = 2e3;
  var timedOutStorages = /* @__PURE__ */ new WeakSet();
  function getPillowfort() {
    return globalThis.pillowfort;
  }
  function callHostStorage(storage, fn) {
    if (timedOutStorages.has(storage)) {
      return Promise.reject(new Error("Host storage timed out"));
    }
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        timedOutStorages.add(storage);
        console.warn(
          "[web-kit] host storage timed out; falling back to localStorage for this session."
        );
        reject(new Error("Host storage timed out"));
      }, HOST_STORAGE_TIMEOUT_MS);
      Promise.resolve().then(fn).then(
        (value) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(value);
          }
        },
        (err) => {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }
  function readLocalStorage(key, defaultValue) {
    try {
      const raw = globalThis.localStorage?.getItem(key);
      if (raw === null || raw === void 0) return defaultValue;
      return JSON.parse(raw);
    } catch {
      return defaultValue;
    }
  }
  function writeLocalStorage(key, value) {
    try {
      if (value === void 0) {
        globalThis.localStorage?.removeItem(key);
        return;
      }
      const serialized = JSON.stringify(value);
      if (serialized !== void 0) {
        globalThis.localStorage?.setItem(key, serialized);
      }
    } catch {
    }
  }
  async function loadState(key, defaultValue) {
    const storage = getPillowfort()?.storage;
    if (storage?.get) {
      try {
        const value = await callHostStorage(
          storage,
          () => storage.get(key, defaultValue)
        );
        return value === null || value === void 0 ? defaultValue : value;
      } catch {
      }
    }
    return readLocalStorage(key, defaultValue);
  }
  async function saveState(key, value) {
    const storage = getPillowfort()?.storage;
    if (storage?.set) {
      try {
        return await callHostStorage(storage, () => storage.set(key, value));
      } catch {
      }
    }
    writeLocalStorage(key, value);
    return value;
  }

  // src/storage.ts
  var STORAGE_KEY = "misora_panic_slash_top5_v1";
  var MAX_RECORDS = 5;
  var memoryFallbackScores = [];
  function normalizeScores(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map((v) => typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : -1).filter((v) => v >= 0).sort((a, b) => b - a).slice(0, MAX_RECORDS);
  }
  async function loadTopScores() {
    try {
      const saved = await loadState(STORAGE_KEY, { scores: [] });
      const parsed = normalizeScores(saved?.scores);
      if (parsed.length > 0) {
        memoryFallbackScores = [...parsed];
        return parsed;
      }
    } catch {
    }
    try {
      const raw = window.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = normalizeScores(JSON.parse(raw));
        if (parsed.length > 0) {
          memoryFallbackScores = [...parsed];
          return parsed;
        }
      }
    } catch {
    }
    return [...memoryFallbackScores];
  }
  async function recordScore(newScore) {
    const cleanScore = Math.max(0, Math.floor(Number.isFinite(newScore) ? newScore : 0));
    const current = await loadTopScores();
    const prevBest = current.length > 0 ? current[0] : 0;
    const isNewBest = cleanScore > prevBest && cleanScore > 0;
    const updated = [...current, cleanScore].sort((a, b) => b - a).slice(0, MAX_RECORDS);
    memoryFallbackScores = [...updated];
    try {
      await saveState(STORAGE_KEY, { scores: updated });
    } catch {
    }
    try {
      window.localStorage?.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
    }
    return { topScores: updated, isNewBest };
  }

  // src/main.ts
  function getEl(id) {
    const el = document.getElementById(id);
    if (!el) throw new Error(`Missing required element #${id}`);
    return el;
  }
  async function bootstrap() {
    const canvas = getEl("game-canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("2D canvas context unavailable");
    const titleLayer = getEl("title-layer");
    const hudLayer = getEl("hud-layer");
    const resultLayer = getEl("result-layer");
    const howtoModal = getEl("howto-modal");
    const pauseModal = getEl("pause-modal");
    const btnStart = getEl("btn-start");
    const btnHowto = getEl("btn-howto");
    const btnHowtoClose = getEl("btn-howto-close");
    const btnPause = getEl("btn-pause");
    const btnResume = getEl("btn-resume");
    const btnPauseRetry = getEl("btn-pause-retry");
    const btnPauseTitle = getEl("btn-pause-title");
    const btnRetry = getEl("btn-retry");
    const btnToTitle = getEl("btn-to-title");
    const rankingList = getEl("ranking-list");
    const rankingBestLabel = getEl("ranking-best-label");
    const hudTimerBox = getEl("hud-timer-box");
    const hudTimerVal = getEl("hud-timer-val");
    const hudScoreVal = getEl("hud-score-val");
    const hudFrenzyPill = getEl("hud-frenzy-pill");
    const hudComboBadge = getEl("hud-combo-badge");
    const resScore = getEl("res-score");
    const resSliced = getEl("res-sliced");
    const resMaxCombo = getEl("res-max-combo");
    const resBest = getEl("res-best");
    const resNewBest = getEl("result-new-best");
    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(LOGICAL_WIDTH * dpr);
      canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    const sim = new GameSimulation({
      onRoundFinished: () => {
        void handleRoundFinished();
      },
      onHudDirty: () => {
        syncHud();
      }
    });
    const renderer = new GameRenderer(ctx, {
      dojoBg: null,
      misora: null,
      bananaSingle: null,
      targets: {
        pineapple: null,
        banana_bunch: null,
        watermelon: null,
        apple: null,
        bamboo: null,
        makiwara: null,
        bomb: null,
        omamori: null
      }
    });
    function renderTopScores() {
      rankingList.innerHTML = "";
      const scores = sim.topScores;
      const best = scores.length > 0 ? scores[0] : 0;
      sim.bestScore = best;
      rankingBestLabel.textContent = `\u6700\u9AD8 ${best.toLocaleString()}\u70B9`;
      for (let i = 0; i < 5; i++) {
        const li = document.createElement("li");
        li.className = `ranking-item${i === 0 ? " top1" : ""}`;
        const rank = document.createElement("div");
        rank.className = "ranking-rank";
        rank.textContent = `${i + 1}\u4F4D`;
        const val = document.createElement("div");
        val.className = "ranking-score";
        val.textContent = i < scores.length ? `${scores[i].toLocaleString()}` : "---";
        li.appendChild(rank);
        li.appendChild(val);
        rankingList.appendChild(li);
      }
    }
    function syncOverlays() {
      titleLayer.classList.toggle("hidden", sim.screen !== "title");
      hudLayer.classList.toggle("hidden", sim.screen !== "playing");
      resultLayer.classList.toggle("hidden", sim.screen !== "gameover");
      pauseModal.classList.toggle("hidden", !(sim.screen === "playing" && sim.subState === "paused"));
    }
    function syncHud() {
      hudTimerVal.textContent = sim.timeLeft.toFixed(1);
      hudScoreVal.textContent = sim.score.toLocaleString();
      hudTimerBox.classList.toggle("frenzy", sim.frenzyActive);
      hudFrenzyPill.classList.toggle("hidden", !sim.frenzyActive);
      if (sim.combo >= 2) {
        hudComboBadge.textContent = `${sim.combo}\u9023\u65AC`;
        hudComboBadge.classList.remove("hidden");
      } else {
        hudComboBadge.classList.add("hidden");
      }
    }
    async function handleRoundFinished() {
      const { topScores, isNewBest } = await recordScore(sim.score);
      sim.topScores = topScores;
      sim.bestScore = topScores.length > 0 ? topScores[0] : sim.score;
      sim.isNewBest = isNewBest;
      resScore.textContent = sim.score.toLocaleString();
      resSliced.textContent = `${sim.slicedCount}`;
      resMaxCombo.textContent = `${sim.maxCombo}`;
      resBest.textContent = sim.bestScore.toLocaleString();
      resNewBest.classList.toggle("hidden", !isNewBest);
      renderTopScores();
      syncOverlays();
    }
    function startGame() {
      howtoModal.classList.add("hidden");
      sim.startNewRound();
      syncHud();
      syncOverlays();
    }
    function openTitle() {
      howtoModal.classList.add("hidden");
      sim.returnToTitle();
      renderTopScores();
      syncOverlays();
    }
    btnStart.addEventListener("click", startGame);
    btnHowto.addEventListener("click", () => howtoModal.classList.remove("hidden"));
    btnHowtoClose.addEventListener("click", () => howtoModal.classList.add("hidden"));
    howtoModal.addEventListener("click", (e) => {
      if (e.target === howtoModal) howtoModal.classList.add("hidden");
    });
    btnPause.addEventListener("click", () => {
      sim.pause();
      syncOverlays();
    });
    btnResume.addEventListener("click", () => {
      sim.resume();
      syncOverlays();
    });
    btnPauseRetry.addEventListener("click", startGame);
    btnPauseTitle.addEventListener("click", openTitle);
    btnRetry.addEventListener("click", startGame);
    btnToTitle.addEventListener("click", openTitle);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && sim.screen === "playing") {
        if (sim.subState === "paused") {
          sim.resume();
        } else {
          sim.pause();
        }
        syncOverlays();
      } else if ((e.key === "Enter" || e.key === " ") && sim.screen === "title" && howtoModal.classList.contains("hidden")) {
        e.preventDefault();
        startGame();
      }
    });
    let activePointerId = null;
    let lastX = 0;
    let lastY = 0;
    function clientToLogical(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const scaleX = LOGICAL_WIDTH / Math.max(1, rect.width);
      const scaleY = LOGICAL_HEIGHT / Math.max(1, rect.height);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY
      };
    }
    canvas.addEventListener("pointerdown", (e) => {
      if (sim.screen !== "playing" || sim.subState === "paused") return;
      e.preventDefault();
      activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
      }
      const pt = clientToLogical(e.clientX, e.clientY);
      lastX = pt.x;
      lastY = pt.y;
      sim.beginStroke(pt.x, pt.y);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      if (sim.screen !== "playing" || sim.subState === "paused") return;
      e.preventDefault();
      const events = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [e];
      const list = events.length > 0 ? events : [e];
      for (const ev of list) {
        const pt = clientToLogical(ev.clientX, ev.clientY);
        sim.handleSwipeSegment(lastX, lastY, pt.x, pt.y);
        lastX = pt.x;
        lastY = pt.y;
      }
    });
    function finishPointer(e) {
      if (activePointerId === null || e.pointerId !== activePointerId) return;
      activePointerId = null;
      sim.endStroke();
    }
    canvas.addEventListener("pointerup", finishPointer);
    canvas.addEventListener("pointercancel", finishPointer);
    canvas.addEventListener("lostpointercapture", () => {
      activePointerId = null;
      sim.endStroke();
    });
    const [loadedScores, loadedAssets] = await Promise.all([loadTopScores(), loadAllAssets()]);
    sim.topScores = loadedScores;
    renderer.setAssets(loadedAssets);
    renderTopScores();
    syncOverlays();
    window.game = {
      get state() {
        return {
          screen: sim.screen,
          subState: sim.subState,
          score: sim.score,
          lives: 1,
          timeLeft: Number(sim.timeLeft.toFixed(2)),
          countdownLeft: Number(sim.countdownLeft.toFixed(2)),
          combo: sim.combo,
          maxCombo: sim.maxCombo,
          slicedCount: sim.slicedCount,
          bestScore: sim.bestScore,
          frenzyActive: sim.frenzyActive,
          cutInTimer: Number(sim.cutInTimer.toFixed(2)),
          targetsCount: sim.targets.length,
          topScores: [...sim.topScores],
          player: { x: sim.pointerPos.x, y: sim.pointerPos.y }
        };
      },
      sim(seconds) {
        const step = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / step));
        for (let i = 0; i < steps; i++) {
          sim.update(step);
        }
        syncHud();
        syncOverlays();
        renderer.render(sim);
      },
      pause() {
        sim.pause();
        syncOverlays();
      },
      resume() {
        sim.resume();
        syncOverlays();
      },
      startGame,
      setTimeLeftForTest(seconds) {
        sim.timeLeft = seconds;
        syncHud();
      },
      slashAllActiveForTest() {
        return sim.slashAllActiveForTest();
      }
    };
    let lastTimestamp = performance.now();
    let hudTickAccum = 0;
    function frame(now) {
      const dt = Math.min(Math.max((now - lastTimestamp) / 1e3, 0), 0.05);
      lastTimestamp = now;
      sim.update(dt);
      if (sim.screen === "playing" && sim.subState === "active") {
        hudTickAccum += dt;
        if (hudTickAccum >= 0.05) {
          hudTickAccum = 0;
          syncHud();
        }
      }
      renderer.render(sim);
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  void bootstrap();
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2Fzc2V0cy50cyIsICIuLi9zcmMvdHlwZXMudHMiLCAiLi4vc3JjL3JlbmRlcmVyLnRzIiwgIi4uL3NyYy9zaW11bGF0aW9uLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vc3JjL3N0b3JhZ2UudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImltcG9ydCB0eXBlIHsgVGFyZ2V0S2luZCB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVBc3NldHMge1xuICBkb2pvQmc6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsO1xuICBtaXNvcmE6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsO1xuICBiYW5hbmFTaW5nbGU6IEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsO1xuICB0YXJnZXRzOiBSZWNvcmQ8VGFyZ2V0S2luZCwgSFRNTEltYWdlRWxlbWVudCB8IG51bGw+O1xufVxuXG5jb25zdCBBU1NFVF9QQVRIUyA9IHtcbiAgZG9qb0JnOiAnYXNzZXRzL2JhY2tncm91bmRzL2Rvam9fYmcucG5nJyxcbiAgbWlzb3JhOiAnYXNzZXRzL2ltYWdlcy9taXNvcmFfYnVkb19naV9tYWluNDAud2VicCcsXG4gIGJhbmFuYVNpbmdsZTogJ2Fzc2V0cy9zcHJpdGVzL2JhbmFuYV9zaW5nbGUucG5nJyxcbiAgcGluZWFwcGxlOiAnYXNzZXRzL3Nwcml0ZXMvcGluZWFwcGxlLnBuZycsXG4gIGJhbmFuYV9idW5jaDogJ2Fzc2V0cy9zcHJpdGVzL2JhbmFuYV9idW5jaC5wbmcnLFxuICB3YXRlcm1lbG9uOiAnYXNzZXRzL3Nwcml0ZXMvd2F0ZXJtZWxvbi5wbmcnLFxuICBhcHBsZTogJ2Fzc2V0cy9zcHJpdGVzL2FwcGxlLnBuZycsXG4gIGJhbWJvbzogJ2Fzc2V0cy9zcHJpdGVzL2JhbWJvby5wbmcnLFxuICBtYWtpd2FyYTogJ2Fzc2V0cy9zcHJpdGVzL21ha2l3YXJhLnBuZycsXG4gIGJvbWI6ICdhc3NldHMvc3ByaXRlcy9ib21iLnBuZycsXG4gIG9tYW1vcmk6ICdhc3NldHMvc3ByaXRlcy9vbWFtb3JpLnBuZycsXG59IGFzIGNvbnN0O1xuXG5mdW5jdGlvbiBsb2FkSW1hZ2Uoc3JjOiBzdHJpbmcpOiBQcm9taXNlPEhUTUxJbWFnZUVsZW1lbnQgfCBudWxsPiB7XG4gIHJldHVybiBuZXcgUHJvbWlzZSgocmVzb2x2ZSkgPT4ge1xuICAgIGNvbnN0IGltZyA9IG5ldyBJbWFnZSgpO1xuICAgIGltZy5vbmxvYWQgPSAoKSA9PiByZXNvbHZlKGltZyk7XG4gICAgaW1nLm9uZXJyb3IgPSAoKSA9PiByZXNvbHZlKG51bGwpO1xuICAgIGltZy5zcmMgPSBzcmM7XG4gIH0pO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZEFsbEFzc2V0cygpOiBQcm9taXNlPEdhbWVBc3NldHM+IHtcbiAgY29uc3QgW1xuICAgIGRvam9CZyxcbiAgICBtaXNvcmEsXG4gICAgYmFuYW5hU2luZ2xlLFxuICAgIHBpbmVhcHBsZSxcbiAgICBiYW5hbmFfYnVuY2gsXG4gICAgd2F0ZXJtZWxvbixcbiAgICBhcHBsZSxcbiAgICBiYW1ib28sXG4gICAgbWFraXdhcmEsXG4gICAgYm9tYixcbiAgICBvbWFtb3JpLFxuICBdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5kb2pvQmcpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5taXNvcmEpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5iYW5hbmFTaW5nbGUpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5waW5lYXBwbGUpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5iYW5hbmFfYnVuY2gpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy53YXRlcm1lbG9uKSxcbiAgICBsb2FkSW1hZ2UoQVNTRVRfUEFUSFMuYXBwbGUpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5iYW1ib28pLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5tYWtpd2FyYSksXG4gICAgbG9hZEltYWdlKEFTU0VUX1BBVEhTLmJvbWIpLFxuICAgIGxvYWRJbWFnZShBU1NFVF9QQVRIUy5vbWFtb3JpKSxcbiAgXSk7XG5cbiAgcmV0dXJuIHtcbiAgICBkb2pvQmcsXG4gICAgbWlzb3JhLFxuICAgIGJhbmFuYVNpbmdsZSxcbiAgICB0YXJnZXRzOiB7XG4gICAgICBwaW5lYXBwbGUsXG4gICAgICBiYW5hbmFfYnVuY2gsXG4gICAgICB3YXRlcm1lbG9uLFxuICAgICAgYXBwbGUsXG4gICAgICBiYW1ib28sXG4gICAgICBtYWtpd2FyYSxcbiAgICAgIGJvbWIsXG4gICAgICBvbWFtb3JpLFxuICAgIH0sXG4gIH07XG59XG4iLCAiZXhwb3J0IGNvbnN0IExPR0lDQUxfV0lEVEggPSA1NDA7XG5leHBvcnQgY29uc3QgTE9HSUNBTF9IRUlHSFQgPSA5NjA7XG5leHBvcnQgY29uc3QgUk9VTkRfRFVSQVRJT04gPSA2MDtcbmV4cG9ydCBjb25zdCBDT1VOVERPV05fRFVSQVRJT04gPSAzO1xuZXhwb3J0IGNvbnN0IEZSRU5aWV9TVEFSVF9SRU1BSU5JTkcgPSAxMDtcblxuZXhwb3J0IHR5cGUgU2NyZWVuUGhhc2UgPSAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJztcbmV4cG9ydCB0eXBlIFBsYXlTdWJTdGF0ZSA9ICdjb3VudGRvd24nIHwgJ2FjdGl2ZScgfCAncGF1c2VkJztcblxuZXhwb3J0IHR5cGUgVGFyZ2V0S2luZCA9XG4gIHwgJ3BpbmVhcHBsZSdcbiAgfCAnYmFuYW5hX2J1bmNoJ1xuICB8ICd3YXRlcm1lbG9uJ1xuICB8ICdhcHBsZSdcbiAgfCAnYmFtYm9vJ1xuICB8ICdtYWtpd2FyYSdcbiAgfCAnYm9tYidcbiAgfCAnb21hbW9yaSc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgVGFyZ2V0Q29uZmlnIHtcbiAga2luZDogVGFyZ2V0S2luZDtcbiAgbGFiZWw6IHN0cmluZztcbiAgcG9pbnRzOiBudW1iZXI7IC8vIHBvc2l0aXZlIGZvciB0YXJnZXRzLCBuZWdhdGl2ZSBmb3IgaGF6YXJkc1xuICBpc0hhemFyZDogYm9vbGVhbjtcbiAgZHJhd1dpZHRoOiBudW1iZXI7XG4gIGRyYXdIZWlnaHQ6IG51bWJlcjtcbiAgaGl0UmFkaXVzOiBudW1iZXI7XG4gIGNyb3NzU2VjdGlvbk91dGVyOiBzdHJpbmc7XG4gIGNyb3NzU2VjdGlvbklubmVyOiBzdHJpbmc7XG4gIHBhcnRpY2xlQ29sb3JzOiBzdHJpbmdbXTtcbiAgcGFydGljbGVTdHlsZTogJ2p1aWNlJyB8ICd3b29kJyB8ICdzdHJhdycgfCAnYmFuYW5hJyB8ICdoYXphcmQnO1xufVxuXG5leHBvcnQgY29uc3QgVEFSR0VUX0NPTkZJR1M6IFJlY29yZDxUYXJnZXRLaW5kLCBUYXJnZXRDb25maWc+ID0ge1xuICBwaW5lYXBwbGU6IHtcbiAgICBraW5kOiAncGluZWFwcGxlJyxcbiAgICBsYWJlbDogJ1x1MzBEMVx1MzBBNFx1MzBDQVx1MzBDM1x1MzBEN1x1MzBFQicsXG4gICAgcG9pbnRzOiAyMDAsXG4gICAgaXNIYXphcmQ6IGZhbHNlLFxuICAgIGRyYXdXaWR0aDogOTYsXG4gICAgZHJhd0hlaWdodDogMTU4LFxuICAgIGhpdFJhZGl1czogNTYsXG4gICAgY3Jvc3NTZWN0aW9uT3V0ZXI6ICcjZDk4YTE4JyxcbiAgICBjcm9zc1NlY3Rpb25Jbm5lcjogJyNmZmU5NmInLFxuICAgIHBhcnRpY2xlQ29sb3JzOiBbJyNmZmU0NWUnLCAnI2ZmYjcwMycsICcjZmZmNGEzJywgJyM1MmI3ODgnXSxcbiAgICBwYXJ0aWNsZVN0eWxlOiAnanVpY2UnLFxuICB9LFxuICBiYW5hbmFfYnVuY2g6IHtcbiAgICBraW5kOiAnYmFuYW5hX2J1bmNoJyxcbiAgICBsYWJlbDogJ1x1NjIzRlx1MzBEMFx1MzBDQVx1MzBDQScsXG4gICAgcG9pbnRzOiAyMDAsXG4gICAgaXNIYXphcmQ6IGZhbHNlLFxuICAgIGRyYXdXaWR0aDogMTMyLFxuICAgIGRyYXdIZWlnaHQ6IDEzMixcbiAgICBoaXRSYWRpdXM6IDU4LFxuICAgIGNyb3NzU2VjdGlvbk91dGVyOiAnI2YyYzkyMicsXG4gICAgY3Jvc3NTZWN0aW9uSW5uZXI6ICcjZmZmOGNmJyxcbiAgICBwYXJ0aWNsZUNvbG9yczogWycjZmZlNDRkJywgJyNmZmY2YjgnLCAnI2Y1YjgwMCddLFxuICAgIHBhcnRpY2xlU3R5bGU6ICdiYW5hbmEnLFxuICB9LFxuICB3YXRlcm1lbG9uOiB7XG4gICAga2luZDogJ3dhdGVybWVsb24nLFxuICAgIGxhYmVsOiAnXHU3RTFFXHUzMEI5XHUzMEE0XHUzMEFCJyxcbiAgICBwb2ludHM6IDEwMCxcbiAgICBpc0hhemFyZDogZmFsc2UsXG4gICAgZHJhd1dpZHRoOiAxMTgsXG4gICAgZHJhd0hlaWdodDogMTE4LFxuICAgIGhpdFJhZGl1czogNTQsXG4gICAgY3Jvc3NTZWN0aW9uT3V0ZXI6ICcjMmQ3YTM2JyxcbiAgICBjcm9zc1NlY3Rpb25Jbm5lcjogJyNmZjNiNGUnLFxuICAgIHBhcnRpY2xlQ29sb3JzOiBbJyNmZjNiNGUnLCAnI2ZmNmI3YScsICcjZDkwNDI5JywgJyMyYjkzNDgnXSxcbiAgICBwYXJ0aWNsZVN0eWxlOiAnanVpY2UnLFxuICB9LFxuICBhcHBsZToge1xuICAgIGtpbmQ6ICdhcHBsZScsXG4gICAgbGFiZWw6ICdcdThENjRcdTMwRUFcdTMwRjNcdTMwQjQnLFxuICAgIHBvaW50czogMTAwLFxuICAgIGlzSGF6YXJkOiBmYWxzZSxcbiAgICBkcmF3V2lkdGg6IDk2LFxuICAgIGRyYXdIZWlnaHQ6IDk2LFxuICAgIGhpdFJhZGl1czogNDYsXG4gICAgY3Jvc3NTZWN0aW9uT3V0ZXI6ICcjYzkxODJiJyxcbiAgICBjcm9zc1NlY3Rpb25Jbm5lcjogJyNmZmY1ZDYnLFxuICAgIHBhcnRpY2xlQ29sb3JzOiBbJyNmZjRkNWEnLCAnI2ZmZjFjYycsICcjZDkwNDI5J10sXG4gICAgcGFydGljbGVTdHlsZTogJ2p1aWNlJyxcbiAgfSxcbiAgYmFtYm9vOiB7XG4gICAga2luZDogJ2JhbWJvbycsXG4gICAgbGFiZWw6ICdcdTk3NTJcdTdBRjknLFxuICAgIHBvaW50czogMTAwLFxuICAgIGlzSGF6YXJkOiBmYWxzZSxcbiAgICBkcmF3V2lkdGg6IDc0LFxuICAgIGRyYXdIZWlnaHQ6IDE0OCxcbiAgICBoaXRSYWRpdXM6IDUwLFxuICAgIGNyb3NzU2VjdGlvbk91dGVyOiAnIzNjOGQzMCcsXG4gICAgY3Jvc3NTZWN0aW9uSW5uZXI6ICcjZTdmMGMzJyxcbiAgICBwYXJ0aWNsZUNvbG9yczogWycjNjliMzRjJywgJyNjOGUwOTYnLCAnIzJmNmYyNCcsICcjZWVmNWNmJ10sXG4gICAgcGFydGljbGVTdHlsZTogJ3dvb2QnLFxuICB9LFxuICBtYWtpd2FyYToge1xuICAgIGtpbmQ6ICdtYWtpd2FyYScsXG4gICAgbGFiZWw6ICdcdTVERkJcdTg1QzEnLFxuICAgIHBvaW50czogMTAwLFxuICAgIGlzSGF6YXJkOiBmYWxzZSxcbiAgICBkcmF3V2lkdGg6IDc2LFxuICAgIGRyYXdIZWlnaHQ6IDE0OCxcbiAgICBoaXRSYWRpdXM6IDUyLFxuICAgIGNyb3NzU2VjdGlvbk91dGVyOiAnI2I4OGI0YScsXG4gICAgY3Jvc3NTZWN0aW9uSW5uZXI6ICcjZjBkMjhiJyxcbiAgICBwYXJ0aWNsZUNvbG9yczogWycjZTNiZTc0JywgJyNjOTliNGYnLCAnI2Y1ZGZhNicsICcjOWU3NDM4J10sXG4gICAgcGFydGljbGVTdHlsZTogJ3N0cmF3JyxcbiAgfSxcbiAgYm9tYjoge1xuICAgIGtpbmQ6ICdib21iJyxcbiAgICBsYWJlbDogJ1x1NzIwNlx1NUYzRScsXG4gICAgcG9pbnRzOiAtMzAwLFxuICAgIGlzSGF6YXJkOiB0cnVlLFxuICAgIGRyYXdXaWR0aDogMTAyLFxuICAgIGRyYXdIZWlnaHQ6IDEwMixcbiAgICBoaXRSYWRpdXM6IDQzLFxuICAgIGNyb3NzU2VjdGlvbk91dGVyOiAnIzFjMWYyNicsXG4gICAgY3Jvc3NTZWN0aW9uSW5uZXI6ICcjZmY2YjFhJyxcbiAgICBwYXJ0aWNsZUNvbG9yczogWycjZmY1NDAwJywgJyNmZmJlMGInLCAnIzJiMmQ0MicsICcjZTUzODNiJ10sXG4gICAgcGFydGljbGVTdHlsZTogJ2hhemFyZCcsXG4gIH0sXG4gIG9tYW1vcmk6IHtcbiAgICBraW5kOiAnb21hbW9yaScsXG4gICAgbGFiZWw6ICdcdTMwNEFcdTVCODhcdTMwOEEnLFxuICAgIHBvaW50czogLTIwMCxcbiAgICBpc0hhemFyZDogdHJ1ZSxcbiAgICBkcmF3V2lkdGg6IDc0LFxuICAgIGRyYXdIZWlnaHQ6IDEzNixcbiAgICBoaXRSYWRpdXM6IDQyLFxuICAgIGNyb3NzU2VjdGlvbk91dGVyOiAnI2E0MTYxYScsXG4gICAgY3Jvc3NTZWN0aW9uSW5uZXI6ICcjZmZkMTY2JyxcbiAgICBwYXJ0aWNsZUNvbG9yczogWycjZTUzODNiJywgJyNmZmNjZDUnLCAnI2Y1Yzg0YyddLFxuICAgIHBhcnRpY2xlU3R5bGU6ICdoYXphcmQnLFxuICB9LFxufTtcblxuZXhwb3J0IGludGVyZmFjZSBBY3RpdmVUYXJnZXQge1xuICBpZDogbnVtYmVyO1xuICBraW5kOiBUYXJnZXRLaW5kO1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgcm90YXRpb246IG51bWJlcjtcbiAgdnI6IG51bWJlcjtcbiAgaGl0UmFkaXVzOiBudW1iZXI7XG4gIGRyYXdXaWR0aDogbnVtYmVyO1xuICBkcmF3SGVpZ2h0OiBudW1iZXI7XG4gIHNsaWNlZDogYm9vbGVhbjtcbiAgc3Bhd25UaW1lOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2xpY2VkSGFsZiB7XG4gIGtpbmQ6IFRhcmdldEtpbmQ7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICByb3RhdGlvbjogbnVtYmVyO1xuICB2cjogbnVtYmVyO1xuICBkcmF3V2lkdGg6IG51bWJlcjtcbiAgZHJhd0hlaWdodDogbnVtYmVyO1xuICAvKiogU2xhc2ggYW5nbGUgaW4gdGhlIHNwcml0ZSdzIGxvY2FsIHNwYWNlICovXG4gIGxvY2FsQ3V0QW5nbGU6IG51bWJlcjtcbiAgLyoqICsxIG9yIC0xIHNpZGUgb2YgdGhlIGN1dCBsaW5lICovXG4gIHNpZGU6IDEgfCAtMTtcbiAgYWxwaGE6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgRmx5aW5nQmFuYW5hIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHJvdGF0aW9uOiBudW1iZXI7XG4gIHZyOiBudW1iZXI7XG4gIHNjYWxlOiBudW1iZXI7XG4gIGFscGhhOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHNpemU6IG51bWJlcjtcbiAgY29sb3I6IHN0cmluZztcbiAgYWxwaGE6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIHJvdGF0aW9uOiBudW1iZXI7XG4gIHZyOiBudW1iZXI7XG4gIHNoYXBlOiAnZHJvcCcgfCAnc3BsaW50ZXInIHwgJ3NwYXJrJyB8ICdyaW5nJztcbiAgZ3Jhdml0eTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEZsb2F0aW5nQ2FsbG91dCB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICB0ZXh0OiBzdHJpbmc7XG4gIHN1YlRleHQ/OiBzdHJpbmc7XG4gIGNvbG9yOiBzdHJpbmc7XG4gIHN0cm9rZUNvbG9yOiBzdHJpbmc7XG4gIGZvbnRTaXplOiBudW1iZXI7XG4gIGxpZmU6IG51bWJlcjtcbiAgbWF4TGlmZTogbnVtYmVyO1xuICBzY2FsZTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJsYWRlUG9pbnQge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgYWdlOiBudW1iZXI7XG4gIG1heEFnZTogbnVtYmVyO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNsYXNoRmxhc2gge1xuICB4MTogbnVtYmVyO1xuICB5MTogbnVtYmVyO1xuICB4MjogbnVtYmVyO1xuICB5MjogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgY29sb3I6IHN0cmluZztcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTYWt1cmFQZXRhbCB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBzaXplOiBudW1iZXI7XG4gIHJvdGF0aW9uOiBudW1iZXI7XG4gIHZyOiBudW1iZXI7XG4gIHN3YXlQaGFzZTogbnVtYmVyO1xuICBzd2F5U3BlZWQ6IG51bWJlcjtcbiAgYWxwaGE6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBHYW1lSGFuZGxlIHtcbiAgc3RhdGU6IHtcbiAgICBzY3JlZW46IFNjcmVlblBoYXNlO1xuICAgIHN1YlN0YXRlOiBQbGF5U3ViU3RhdGU7XG4gICAgc2NvcmU6IG51bWJlcjtcbiAgICBsaXZlczogbnVtYmVyO1xuICAgIHRpbWVMZWZ0OiBudW1iZXI7XG4gICAgY291bnRkb3duTGVmdDogbnVtYmVyO1xuICAgIGNvbWJvOiBudW1iZXI7XG4gICAgbWF4Q29tYm86IG51bWJlcjtcbiAgICBzbGljZWRDb3VudDogbnVtYmVyO1xuICAgIGJlc3RTY29yZTogbnVtYmVyO1xuICAgIGZyZW56eUFjdGl2ZTogYm9vbGVhbjtcbiAgICBjdXRJblRpbWVyOiBudW1iZXI7XG4gICAgdGFyZ2V0c0NvdW50OiBudW1iZXI7XG4gICAgdG9wU2NvcmVzOiBudW1iZXJbXTtcbiAgICBwbGF5ZXI6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfTtcbiAgfTtcbiAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQ7XG4gIHBhdXNlKCk6IHZvaWQ7XG4gIHJlc3VtZSgpOiB2b2lkO1xuICBzdGFydEdhbWUoKTogdm9pZDtcbiAgc2V0VGltZUxlZnRGb3JUZXN0PyhzZWNvbmRzOiBudW1iZXIpOiB2b2lkO1xuICBzbGFzaEFsbEFjdGl2ZUZvclRlc3Q/KCk6IG51bWJlcjtcbn1cblxuZGVjbGFyZSBnbG9iYWwge1xuICBpbnRlcmZhY2UgV2luZG93IHtcbiAgICBnYW1lPzogR2FtZUhhbmRsZTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgR2FtZUFzc2V0cyB9IGZyb20gJy4vYXNzZXRzJztcbmltcG9ydCB0eXBlIHsgR2FtZVNpbXVsYXRpb24gfSBmcm9tICcuL3NpbXVsYXRpb24nO1xuaW1wb3J0IHtcbiAgTE9HSUNBTF9IRUlHSFQsXG4gIExPR0lDQUxfV0lEVEgsXG4gIFNsaWNlZEhhbGYsXG4gIFRBUkdFVF9DT05GSUdTLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgRk9OVF9CUlVTSCA9XG4gICdcIkhpcmFnaW5vIE1pbmNobyBQcm9OXCIsIFwiWXUgTWluY2hvXCIsIFwiSVBBIFBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIEpQXCIsIFwiSVBBUEdvdGhpY1wiLCBcIldlblF1YW5ZaSBaZW4gSGVpXCIsIHNlcmlmJztcblxuZXhwb3J0IGNsYXNzIEdhbWVSZW5kZXJlciB7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG4gIHByaXZhdGUgYXNzZXRzOiBHYW1lQXNzZXRzO1xuXG4gIGNvbnN0cnVjdG9yKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBhc3NldHM6IEdhbWVBc3NldHMpIHtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgICB0aGlzLmFzc2V0cyA9IGFzc2V0cztcbiAgfVxuXG4gIHB1YmxpYyBzZXRBc3NldHMoYXNzZXRzOiBHYW1lQXNzZXRzKTogdm9pZCB7XG4gICAgdGhpcy5hc3NldHMgPSBhc3NldHM7XG4gIH1cblxuICBwdWJsaWMgcmVuZGVyKHNpbTogR2FtZVNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgLy8gU2NyZWVuIHNoYWtlIG9uIGJvbWIgLyBoYXphcmQgaGl0XG4gICAgaWYgKHNpbS5zaGFrZVRpbWVyID4gMCkge1xuICAgICAgY29uc3QgbWFnID0gc2ltLnNoYWtlSW50ZW5zaXR5ICogKHNpbS5zaGFrZVRpbWVyIC8gMC4zKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBtYWcsIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogbWFnKTtcbiAgICB9XG5cbiAgICB0aGlzLmRyYXdCYWNrZ3JvdW5kKHNpbSk7XG4gICAgdGhpcy5kcmF3U2FrdXJhUGV0YWxzKHNpbSwgZmFsc2UpO1xuXG4gICAgaWYgKHNpbS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5kcmF3U2xpY2VkSGFsdmVzKHNpbSk7XG4gICAgICB0aGlzLmRyYXdGbHlpbmdCYW5hbmFzKHNpbSk7XG4gICAgICB0aGlzLmRyYXdBY3RpdmVUYXJnZXRzKHNpbSk7XG4gICAgICB0aGlzLmRyYXdQYXJ0aWNsZXMoc2ltKTtcbiAgICAgIHRoaXMuZHJhd1NsYXNoRmxhc2hlcyhzaW0pO1xuICAgICAgdGhpcy5kcmF3QmxhZGVUcmFpbChzaW0pO1xuICAgICAgdGhpcy5kcmF3Q2FsbG91dHMoc2ltKTtcblxuICAgICAgaWYgKHNpbS5zdWJTdGF0ZSA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgICAgdGhpcy5kcmF3Q291bnRkb3duKHNpbSk7XG4gICAgICB9XG5cbiAgICAgIGlmIChzaW0uY3V0SW5UaW1lciA+IDApIHtcbiAgICAgICAgdGhpcy5kcmF3RnJlbnp5RXllQ3V0SW4oc2ltKTtcbiAgICAgIH1cblxuICAgICAgaWYgKHNpbS5kYW1hZ2VGbGFzaCA+IDApIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDIxMCwgMjgsIDQyLCAke3NpbS5kYW1hZ2VGbGFzaCAqIDAuNTV9KWA7XG4gICAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChzaW0uZnJlbnp5Rmxhc2ggPiAwKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgyNTUsIDIyNCwgMTIwLCAke3NpbS5mcmVuenlGbGFzaCAqIDAuMzV9KWA7XG4gICAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5kcmF3U2FrdXJhUGV0YWxzKHNpbSwgdHJ1ZSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JhY2tncm91bmQoc2ltOiBHYW1lU2ltdWxhdGlvbik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGlmICh0aGlzLmFzc2V0cy5kb2pvQmcpIHtcbiAgICAgIGN0eC5kcmF3SW1hZ2UodGhpcy5hc3NldHMuZG9qb0JnLCAwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEZhbGxiYWNrIGluay1uYXZ5IG1vb25saXQgZG9qbyBncmFkaWVudFxuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCAwLCBMT0dJQ0FMX0hFSUdIVCk7XG4gICAgICBnLmFkZENvbG9yU3RvcCgwLCAnIzBhMTIyNicpO1xuICAgICAgZy5hZGRDb2xvclN0b3AoMC41LCAnIzEyMWQzOCcpO1xuICAgICAgZy5hZGRDb2xvclN0b3AoMSwgJyMwODBkMWEnKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBnO1xuICAgICAgY3R4LmZpbGxSZWN0KDAsIDAsIExPR0lDQUxfV0lEVEgsIExPR0lDQUxfSEVJR0hUKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgYXRtb3NwaGVyaWMgdmlnbmV0dGUgZm9yIGhpZ2ggdGFyZ2V0IGNvbnRyYXN0XG4gICAgY29uc3QgdmlnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgTE9HSUNBTF9XSURUSCAqIDAuNSxcbiAgICAgIExPR0lDQUxfSEVJR0hUICogMC40NSxcbiAgICAgIExPR0lDQUxfV0lEVEggKiAwLjI1LFxuICAgICAgTE9HSUNBTF9XSURUSCAqIDAuNSxcbiAgICAgIExPR0lDQUxfSEVJR0hUICogMC41LFxuICAgICAgTE9HSUNBTF9IRUlHSFQgKiAwLjY4LFxuICAgICk7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgwLCAncmdiYSg4LCAxMywgMjgsIDAuMDQpJyk7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgxLCAncmdiYSg0LCA4LCAxOCwgMC40NiknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gdmlnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG5cbiAgICAvLyBHb2xkZW4tc2FrdXJhIGF1cmEgYm9yZGVyIGR1cmluZyBcdTMwMEVcdTU5MjdcdTRFNzFcdTgyMUVcdTMwMEZcbiAgICBpZiAoc2ltLmZyZW56eUFjdGl2ZSAmJiBzaW0uc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC41NSArIDAuNDUgKiBNYXRoLnNpbihzaW0uZWxhcHNlZFBsYXlUaW1lICogOSk7XG4gICAgICBjb25zdCBib3JkZXJHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIDAsIExPR0lDQUxfV0lEVEgsIExPR0lDQUxfSEVJR0hUKTtcbiAgICAgIGJvcmRlckdyYWQuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDI0NSwgMjAwLCA3NiwgJHswLjIyICsgMC4xNiAqIHB1bHNlfSlgKTtcbiAgICAgIGJvcmRlckdyYWQuYWRkQ29sb3JTdG9wKDAuNSwgYHJnYmEoMjU1LCAxOTAsIDIyMCwgJHswLjEyICsgMC4xICogcHVsc2V9KWApO1xuICAgICAgYm9yZGVyR3JhZC5hZGRDb2xvclN0b3AoMSwgYHJnYmEoMjQ1LCAyMDAsIDc2LCAkezAuMjIgKyAwLjE2ICogcHVsc2V9KWApO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYm9yZGVyR3JhZDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxMDtcbiAgICAgIGN0eC5zdHJva2VSZWN0KDUsIDUsIExPR0lDQUxfV0lEVEggLSAxMCwgTE9HSUNBTF9IRUlHSFQgLSAxMCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2FrdXJhUGV0YWxzKHNpbTogR2FtZVNpbXVsYXRpb24sIGZvcmVncm91bmRPbmx5OiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzaW0uc2FrdXJhUGV0YWxzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBpc0ZnID0gaSAlIDQgPT09IDA7XG4gICAgICBpZiAoaXNGZyAhPT0gZm9yZWdyb3VuZE9ubHkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgcCA9IHNpbS5zYWt1cmFQZXRhbHNbaV07XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShwLngsIHAueSk7XG4gICAgICBjdHgucm90YXRlKHAucm90YXRpb24pO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gaXNGZyA/IHAuYWxwaGEgKiAwLjY1IDogcC5hbHBoYSAqIDAuNTU7XG5cbiAgICAgIGNvbnN0IHMgPSBwLnNpemU7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KC1zICogMC4yLCAtcyAqIDAuMiwgMSwgMCwgMCwgcyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAnI2ZmZjVmOScpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMC42LCAnI2ZmYzhkZicpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJyNmNDk4YmUnKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKDAsIC1zICogMC42NSk7XG4gICAgICBjdHguYmV6aWVyQ3VydmVUbyhzICogMC41NSwgLXMgKiAwLjU1LCBzICogMC42LCBzICogMC40LCAwLCBzICogMC43Mik7XG4gICAgICBjdHguYmV6aWVyQ3VydmVUbygtcyAqIDAuNiwgcyAqIDAuNCwgLXMgKiAwLjU1LCAtcyAqIDAuNTUsIDAsIC1zICogMC42NSk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdBY3RpdmVUYXJnZXRzKHNpbTogR2FtZVNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBmb3IgKGNvbnN0IHQgb2Ygc2ltLnRhcmdldHMpIHtcbiAgICAgIGlmICh0LnNsaWNlZCkgY29udGludWU7XG4gICAgICBjb25zdCBjZmcgPSBUQVJHRVRfQ09ORklHU1t0LmtpbmRdO1xuICAgICAgY29uc3QgaW1nID0gdGhpcy5hc3NldHMudGFyZ2V0c1t0LmtpbmRdO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZSh0LngsIHQueSk7XG4gICAgICBjdHgucm90YXRlKHQucm90YXRpb24pO1xuXG4gICAgICAvLyBTdWJ0bGUgc29mdCByYWRpYWwgZ2xvdyBmb3IgaGF6YXJkcyBhbmQgMjAwLXB0IHNpZ25hdHVyZSB0YXJnZXRzXG4gICAgICBpZiAoY2ZnLmlzSGF6YXJkKSB7XG4gICAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4oc2ltLmVsYXBzZWRQbGF5VGltZSAqIDE0ICsgdC5pZCk7XG4gICAgICAgIGNvbnN0IHIgPSB0LmhpdFJhZGl1cyAqIDEuMjU7XG4gICAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoMCwgMCwgciAqIDAuMiwgMCwgMCwgcik7XG4gICAgICAgIGNvbnN0IGFscGhhID0gMC4yMiArIDAuMTYgKiBwdWxzZTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgdC5raW5kID09PSAnYm9tYicgPyBgcmdiYSgyNTUsIDkyLCAyNCwgJHthbHBoYX0pYCA6IGByZ2JhKDIyNSwgNDIsIDY2LCAke2FscGhhfSlgKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCA1MCwgNTAsIDApJyk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBncmFkO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoMCwgMCwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfSBlbHNlIGlmIChjZmcucG9pbnRzID49IDIwMCkge1xuICAgICAgICBjb25zdCByID0gdC5oaXRSYWRpdXMgKiAxLjIyO1xuICAgICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KDAsIDAsIHIgKiAwLjE1LCAwLCAwLCByKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCAyMjYsIDExMCwgMC4yNCknKTtcbiAgICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyMjYsIDExMCwgMCknKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYygwLCAwLCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChpbWcpIHtcbiAgICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC41NSknO1xuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDEyO1xuICAgICAgICBjdHguc2hhZG93T2Zmc2V0WSA9IDY7XG4gICAgICAgIGN0eC5kcmF3SW1hZ2UoaW1nLCAtdC5kcmF3V2lkdGggLyAyLCAtdC5kcmF3SGVpZ2h0IC8gMiwgdC5kcmF3V2lkdGgsIHQuZHJhd0hlaWdodCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBGYWxsYmFjayBzaGFkZWQgY2lyY2xlIGlmIGltYWdlIG5vdCB5ZXQgbG9hZGVkXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBjZmcuY3Jvc3NTZWN0aW9uT3V0ZXI7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYygwLCAwLCB0LmhpdFJhZGl1cywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuXG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1NsaWNlZEhhbHZlcyhzaW06IEdhbWVTaW11bGF0aW9uKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgZm9yIChjb25zdCBoIG9mIHNpbS5oYWx2ZXMpIHtcbiAgICAgIHRoaXMuZHJhd1NpbmdsZUhhbGYoY3R4LCBoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTaW5nbGVIYWxmKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBoOiBTbGljZWRIYWxmKTogdm9pZCB7XG4gICAgY29uc3QgaW1nID0gdGhpcy5hc3NldHMudGFyZ2V0c1toLmtpbmRdO1xuICAgIGNvbnN0IGNmZyA9IFRBUkdFVF9DT05GSUdTW2gua2luZF07XG4gICAgY29uc3QgbWF4RGltID0gTWF0aC5tYXgoaC5kcmF3V2lkdGgsIGguZHJhd0hlaWdodCk7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IGguYWxwaGE7XG4gICAgY3R4LnRyYW5zbGF0ZShoLngsIGgueSk7XG4gICAgY3R4LnJvdGF0ZShoLnJvdGF0aW9uKTtcblxuICAgIC8vIENsaXAgdG8gb25lIHNpZGUgb2YgdGhlIHNsYXNoIGxpbmUgaW4gbG9jYWwgY29vcmRpbmF0ZXNcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5yb3RhdGUoaC5sb2NhbEN1dEFuZ2xlKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgaWYgKGguc2lkZSA9PT0gMSkge1xuICAgICAgY3R4LnJlY3QoLW1heERpbSwgMCwgbWF4RGltICogMiwgbWF4RGltKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY3R4LnJlY3QoLW1heERpbSwgLW1heERpbSwgbWF4RGltICogMiwgbWF4RGltKTtcbiAgICB9XG4gICAgY3R4LmNsaXAoKTtcblxuICAgIC8vIFJvdGF0ZSBiYWNrIHRvIGRyYXcgc3ByaXRlIGluIGl0cyBvd24gbG9jYWwgZnJhbWVcbiAgICBjdHgucm90YXRlKC1oLmxvY2FsQ3V0QW5nbGUpO1xuICAgIGlmIChpbWcpIHtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoaW1nLCAtaC5kcmF3V2lkdGggLyAyLCAtaC5kcmF3SGVpZ2h0IC8gMiwgaC5kcmF3V2lkdGgsIGguZHJhd0hlaWdodCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBjZmcuY3Jvc3NTZWN0aW9uT3V0ZXI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIDAsIG1heERpbSAqIDAuNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIC8vIEhhbmQtcGFpbnRlZCBjcm9zcy1zZWN0aW9uIGFsb25nIHRoZSBjdXQgcGxhbmUhXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgucm90YXRlKGgubG9jYWxDdXRBbmdsZSk7XG4gICAgY29uc3QgY3V0TGVuID0gTWF0aC5taW4oaC5kcmF3V2lkdGgsIGguZHJhd0hlaWdodCkgKiAwLjQyO1xuICAgIGNvbnN0IHRoaWNrbmVzcyA9IE1hdGgubWF4KDcsIGN1dExlbiAqIDAuMjQpO1xuICAgIGNvbnN0IHlPZmYgPSBoLnNpZGUgKiAxLjU7XG5cbiAgICAvLyBPdXRlciByaW5kL2JhcmsgcmltXG4gICAgY3R4LmZpbGxTdHlsZSA9IGNmZy5jcm9zc1NlY3Rpb25PdXRlcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgeU9mZiwgY3V0TGVuLCB0aGlja25lc3MgKyAyLjUsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gSW5uZXIganVpY3kgZmxlc2ggLyBob2xsb3cgYmFtYm9vIC8gY29pbGVkIHN0cmF3XG4gICAgY3R4LmZpbGxTdHlsZSA9IGNmZy5jcm9zc1NlY3Rpb25Jbm5lcjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgeU9mZiwgY3V0TGVuICogMC44OCwgdGhpY2tuZXNzICogMC43OCwgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBTcGVjaWVzLXNwZWNpZmljIGNyb3NzLXNlY3Rpb24gZGV0YWlsXG4gICAgaWYgKGgua2luZCA9PT0gJ3dhdGVybWVsb24nKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMxYjExMTYnO1xuICAgICAgZm9yIChsZXQgcyA9IC0yOyBzIDw9IDI7IHMrKykge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5lbGxpcHNlKHMgKiBjdXRMZW4gKiAwLjI4LCB5T2ZmLCAyLjUsIDEuNSwgMC4zLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChoLmtpbmQgPT09ICdiYW1ib28nKSB7XG4gICAgICAvLyBIb2xsb3cgZGFyay1ncmVlbiBpbnRlcmlvciBjYXZpdHlcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzJkNGYyOCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguZWxsaXBzZSgwLCB5T2ZmLCBjdXRMZW4gKiAwLjUsIHRoaWNrbmVzcyAqIDAuNDIsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfSBlbHNlIGlmIChoLmtpbmQgPT09ICdtYWtpd2FyYScpIHtcbiAgICAgIC8vIENvbmNlbnRyaWMgY29pbGVkIHN0cmF3IHJpbmdzXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzllNzQzOCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoMCwgeU9mZiwgY3V0TGVuICogMC41NSwgdGhpY2tuZXNzICogMC40NiwgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH0gZWxzZSBpZiAoaC5raW5kID09PSAncGluZWFwcGxlJykge1xuICAgICAgLy8gQnJpZ2h0IGZpYnJvdXMgY29yZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmOWM0JztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5lbGxpcHNlKDAsIHlPZmYsIGN1dExlbiAqIDAuMzUsIHRoaWNrbmVzcyAqIDAuMywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICAvLyBCcmlnaHQgc3BlY3VsYXIgaGlnaGxpZ2h0IGFsb25nIHRoZSBmcmVzaCBjdXRcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjc1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtY3V0TGVuICogMC44NSwgeU9mZik7XG4gICAgY3R4LmxpbmVUbyhjdXRMZW4gKiAwLjg1LCB5T2ZmKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdGbHlpbmdCYW5hbmFzKHNpbTogR2FtZVNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBjb25zdCBpbWcgPSB0aGlzLmFzc2V0cy5iYW5hbmFTaW5nbGU7XG4gICAgZm9yIChjb25zdCBiIG9mIHNpbS5mbHlpbmdCYW5hbmFzKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYi5hbHBoYTtcbiAgICAgIGN0eC50cmFuc2xhdGUoYi54LCBiLnkpO1xuICAgICAgY3R4LnJvdGF0ZShiLnJvdGF0aW9uKTtcbiAgICAgIGNvbnN0IHNpemUgPSAyNTYgKiBiLnNjYWxlO1xuICAgICAgaWYgKGltZykge1xuICAgICAgICBjdHguZHJhd0ltYWdlKGltZywgLXNpemUgLyAyLCAtc2l6ZSAvIDIsIHNpemUsIHNpemUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZlMTM1JztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguZWxsaXBzZSgwLCAwLCAyNiwgMTAsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFydGljbGVzKHNpbTogR2FtZVNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBmb3IgKGNvbnN0IHAgb2Ygc2ltLnBhcnRpY2xlcykge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHAuYWxwaGE7XG4gICAgICBjdHgudHJhbnNsYXRlKHAueCwgcC55KTtcbiAgICAgIGN0eC5yb3RhdGUocC5yb3RhdGlvbik7XG5cbiAgICAgIGlmIChwLnNoYXBlID09PSAncmluZycpIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcC5jb2xvcjtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDMuNSAqIHAuYWxwaGE7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYygwLCAwLCBwLnNpemUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfSBlbHNlIGlmIChwLnNoYXBlID09PSAnc3BsaW50ZXInKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBwLmNvbG9yO1xuICAgICAgICBjdHguZmlsbFJlY3QoLXAuc2l6ZSAqIDAuNSwgLXAuc2l6ZSAqIDAuMTYsIHAuc2l6ZSwgcC5zaXplICogMC4zMik7XG4gICAgICB9IGVsc2UgaWYgKHAuc2hhcGUgPT09ICdzcGFyaycpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbygwLCAtcC5zaXplKTtcbiAgICAgICAgY3R4LmxpbmVUbyhwLnNpemUgKiAwLjM1LCAwKTtcbiAgICAgICAgY3R4LmxpbmVUbygwLCBwLnNpemUpO1xuICAgICAgICBjdHgubGluZVRvKC1wLnNpemUgKiAwLjM1LCAwKTtcbiAgICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gSnVpY3kgZHJvcGxldFxuICAgICAgICBjdHguZmlsbFN0eWxlID0gcC5jb2xvcjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKDAsIDAsIHAuc2l6ZSAqIDAuNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTbGFzaEZsYXNoZXMoc2ltOiBHYW1lU2ltdWxhdGlvbik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGZvciAoY29uc3QgZiBvZiBzaW0uc2xhc2hGbGFzaGVzKSB7XG4gICAgICBjb25zdCB0ID0gZi5saWZlIC8gZi5tYXhMaWZlO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHQ7XG4gICAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG5cbiAgICAgIC8vIE91dGVyIHBhbGUtc2FrdXJhIC8gZ29sZCBnbG93XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmYmRkYic7XG4gICAgICBjdHgubGluZVdpZHRoID0gMTAgKiB0O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhmLngxLCBmLnkxKTtcbiAgICAgIGN0eC5saW5lVG8oZi54MiwgZi55Mik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIFJhem9yLXNoYXJwIHNpbHZlci13aGl0ZSBjb3JlXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBmLmNvbG9yO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDQgKiB0O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhmLngxLCBmLnkxKTtcbiAgICAgIGN0eC5saW5lVG8oZi54MiwgZi55Mik7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0JsYWRlVHJhaWwoc2ltOiBHYW1lU2ltdWxhdGlvbik6IHZvaWQge1xuICAgIGNvbnN0IHB0cyA9IHNpbS5ibGFkZVRyYWlsO1xuICAgIGlmIChwdHMubGVuZ3RoIDwgMikgcmV0dXJuO1xuXG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcblxuICAgIC8vIFBhbGUtc2FrdXJhIGdsb3dpbmcgb3V0ZXIgYmxhZGUgdHJhaWxcbiAgICBmb3IgKGxldCBpID0gMTsgaSA8IHB0cy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgcDAgPSBwdHNbaSAtIDFdO1xuICAgICAgY29uc3QgcDEgPSBwdHNbaV07XG4gICAgICBjb25zdCBsaWZlUmF0aW8gPSAxIC0gcDEuYWdlIC8gcDEubWF4QWdlO1xuICAgICAgY29uc3QgdGlwUmF0aW8gPSBpIC8gKHB0cy5sZW5ndGggLSAxKTtcbiAgICAgIGNvbnN0IHdpZHRoID0gTWF0aC5tYXgoMS41LCAxNiAqIGxpZmVSYXRpbyAqIHRpcFJhdGlvKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjU1LCAxOTgsIDIyNCwgJHtsaWZlUmF0aW8gKiAwLjU1fSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHdpZHRoO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwMC54LCBwMC55KTtcbiAgICAgIGN0eC5saW5lVG8ocDEueCwgcDEueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gQ3Jpc3AgbHVtaW5vdXMgc2lsdmVyLXdoaXRlIGlubmVyIHN3b3JkIGZsYXNoIChcdTUyNjNcdTk1ODMpXG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCBwdHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IHAwID0gcHRzW2kgLSAxXTtcbiAgICAgIGNvbnN0IHAxID0gcHRzW2ldO1xuICAgICAgY29uc3QgbGlmZVJhdGlvID0gMSAtIHAxLmFnZSAvIHAxLm1heEFnZTtcbiAgICAgIGNvbnN0IHRpcFJhdGlvID0gaSAvIChwdHMubGVuZ3RoIC0gMSk7XG4gICAgICBjb25zdCB3aWR0aCA9IE1hdGgubWF4KDEsIDYuNSAqIGxpZmVSYXRpbyAqIHRpcFJhdGlvKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjQ2LCAyNTAsIDI1NSwgJHtsaWZlUmF0aW8gKiAwLjk2fSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHdpZHRoO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhwMC54LCBwMC55KTtcbiAgICAgIGN0eC5saW5lVG8ocDEueCwgcDEueSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NhbGxvdXRzKHNpbTogR2FtZVNpbXVsYXRpb24pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmN0eDtcbiAgICBmb3IgKGNvbnN0IGMgb2Ygc2ltLmNhbGxvdXRzKSB7XG4gICAgICBjb25zdCBwcm9ncmVzcyA9IDEgLSBjLmxpZmUgLyBjLm1heExpZmU7XG4gICAgICBjb25zdCBhbHBoYSA9IHByb2dyZXNzID4gMC43ID8gKDEgLSBwcm9ncmVzcykgLyAwLjMgOiAxO1xuICAgICAgY29uc3QgcG9wID0gcHJvZ3Jlc3MgPCAwLjE1ID8gMC44MiArIChwcm9ncmVzcyAvIDAuMTUpICogMC4yOCA6IDEuMDtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIGFscGhhKSk7XG4gICAgICBjdHgudHJhbnNsYXRlKGMueCwgYy55KTtcbiAgICAgIGN0eC5zY2FsZShjLnNjYWxlICogcG9wLCBjLnNjYWxlICogcG9wKTtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgICAgY3R4LmZvbnQgPSBgOTAwICR7Yy5mb250U2l6ZX1weCAke0ZPTlRfQlJVU0h9YDtcbiAgICAgIGN0eC5saW5lSm9pbiA9ICdyb3VuZCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gNjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGMuc3Ryb2tlQ29sb3I7XG4gICAgICBjdHguc3Ryb2tlVGV4dChjLnRleHQsIDAsIDApO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGMuY29sb3I7XG4gICAgICBjdHguZmlsbFRleHQoYy50ZXh0LCAwLCAwKTtcblxuICAgICAgaWYgKGMuc3ViVGV4dCkge1xuICAgICAgICBjdHguZm9udCA9IGA4MDAgJHtNYXRoLnJvdW5kKGMuZm9udFNpemUgKiAwLjUpfXB4ICR7Rk9OVF9CUlVTSH1gO1xuICAgICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgICAgY3R4LnN0cm9rZVRleHQoYy5zdWJUZXh0LCAwLCBjLmZvbnRTaXplICogMC43Mik7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZjVmNyc7XG4gICAgICAgIGN0eC5maWxsVGV4dChjLnN1YlRleHQsIDAsIGMuZm9udFNpemUgKiAwLjcyKTtcbiAgICAgIH1cblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb3VudGRvd24oc2ltOiBHYW1lU2ltdWxhdGlvbik6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGNvbnN0IGNvdW50TnVtID0gTWF0aC5jZWlsKHNpbS5jb3VudGRvd25MZWZ0KTtcbiAgICBjb25zdCBmcmFjID0gc2ltLmNvdW50ZG93bkxlZnQgLSBNYXRoLmZsb29yKHNpbS5jb3VudGRvd25MZWZ0KTtcbiAgICBjb25zdCBzY2FsZSA9IDAuODUgKyBNYXRoLnNpbihmcmFjICogTWF0aC5QSSkgKiAwLjMyO1xuICAgIGNvbnN0IHRleHQgPSBjb3VudE51bSA+PSAxID8gYCR7Y291bnROdW19YCA6ICdcdTU5Q0JcdTMwODFcdUZGMDEnO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKExPR0lDQUxfV0lEVEggLyAyLCBMT0dJQ0FMX0hFSUdIVCAqIDAuNDYpO1xuXG4gICAgLy8gU3VidGxlIGRhcmsgYnJ1c2ggaW5rIGhhbG8gYmVoaW5kIG51bWJlclxuICAgIGNvbnN0IGhhbG8gPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoMCwgMCwgMTIsIDAsIDAsIDExNSk7XG4gICAgaGFsby5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoOCwgMTMsIDI4LCAwLjcyKScpO1xuICAgIGhhbG8uYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDgsIDEzLCAyOCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gaGFsbztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCAxMTUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gRGlhZ29uYWwgZ29sZGVuIGFjY2VudCBzbGFzaFxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnJvdGF0ZSgtMC4xOCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgtMTUwLCAwLCAxNTAsIDApO1xuICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI0NSwgMjAwLCA3NiwgMCknKTtcbiAgICBnLmFkZENvbG9yU3RvcCgwLjUsICdyZ2JhKDI1NSwgMjMwLCAxMzgsIDAuOSknKTtcbiAgICBnLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNDUsIDIwMCwgNzYsIDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGc7XG4gICAgY3R4LmZpbGxSZWN0KC0xNTAsIC0zLCAzMDAsIDYpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICBjdHguc2NhbGUoc2NhbGUsIHNjYWxlKTtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5mb250ID0gYDkwMCAxMThweCAke0ZPTlRfQlJVU0h9YDtcbiAgICBjdHgubGluZUpvaW4gPSAncm91bmQnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxMDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzA3MGIxNCc7XG4gICAgY3R4LnN0cm9rZVRleHQodGV4dCwgMCwgMCk7XG5cbiAgICBjb25zdCB0ZXh0R3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAtNjAsIDAsIDYwKTtcbiAgICB0ZXh0R3JhZC5hZGRDb2xvclN0b3AoMCwgJyNmZmZmZmYnKTtcbiAgICB0ZXh0R3JhZC5hZGRDb2xvclN0b3AoMC42LCAnI2UzZWVmZicpO1xuICAgIHRleHRHcmFkLmFkZENvbG9yU3RvcCgxLCAnI2I2YzllOCcpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB0ZXh0R3JhZDtcbiAgICBjdHguZmlsbFRleHQodGV4dCwgMCwgMCk7XG5cbiAgICBjdHguZm9udCA9IGA3MDAgMjBweCAke0ZPTlRfQlJVU0h9YDtcbiAgICBjdHgubGluZVdpZHRoID0gNTtcbiAgICBjdHguc3Ryb2tlVGV4dCgnXHUzMEI5XHUzMEVGXHUzMEE0XHUzMEQ3XHUzMDY3XHU2NUFDXHUzMDhDXHVGRjAxJywgMCwgODYpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZDFlNic7XG4gICAgY3R4LmZpbGxUZXh0KCdcdTMwQjlcdTMwRUZcdTMwQTRcdTMwRDdcdTMwNjdcdTY1QUNcdTMwOENcdUZGMDEnLCAwLCA4Nik7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgLyoqXG4gICAqIEZpbmFsIDEwIHNlY29uZHMgXHUzMDBFXHU1OTI3XHU0RTcxXHU4MjFFXHUzMDBGIGN1dC1pbjpcbiAgICogSG9yaXpvbnRhbGx5IGNyb3BzIE9OTFkgTWlzb3JhJ3MgdHdvIGV5ZXMgZnJvbSB0aGUgdXBsb2FkZWQgV2ViUCBpbWFnZVxuICAgKiBhbmQgZmxhc2hlcyBpdCBhY3Jvc3MgdGhlIHVwcGVyIGFyZWEgd2l0aG91dCBwYXVzaW5nIHRpbWUgb3IgaW5wdXQhXG4gICAqL1xuICBwcml2YXRlIGRyYXdGcmVuenlFeWVDdXRJbihzaW06IEdhbWVTaW11bGF0aW9uKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY29uc3QgdCA9IDEgLSBzaW0uY3V0SW5UaW1lciAvIHNpbS5jdXRJbkR1cmF0aW9uOyAvLyAwIC0+IDFcblxuICAgIC8vIEZhc3Qgc2xpZGUtaW4gKDAuLjAuMTQpLCBzdGVhZHkgaG9sZCAoMC4xNC4uMC43OCksIGNyaXNwIGZhZGUvc2xpZGUtb3V0ICgwLjc4Li4xLjApXG4gICAgbGV0IHNsaWRlWCA9IDA7XG4gICAgbGV0IGFscGhhID0gMTtcbiAgICBpZiAodCA8IDAuMTQpIHtcbiAgICAgIGNvbnN0IHAgPSB0IC8gMC4xNDtcbiAgICAgIHNsaWRlWCA9ICgxIC0gcCkgKiAoMSAtIHApICogTE9HSUNBTF9XSURUSDtcbiAgICAgIGFscGhhID0gcDtcbiAgICB9IGVsc2UgaWYgKHQgPiAwLjc4KSB7XG4gICAgICBjb25zdCBwID0gKHQgLSAwLjc4KSAvIDAuMjI7XG4gICAgICBzbGlkZVggPSAtcCAqIHAgKiBMT0dJQ0FMX1dJRFRIICogMC43NTtcbiAgICAgIGFscGhhID0gMSAtIHA7XG4gICAgfVxuXG4gICAgY29uc3QgYmFubmVyVG9wID0gMTA4O1xuICAgIGNvbnN0IGJhbm5lckggPSAxMTQ7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIGFscGhhKSk7XG4gICAgY3R4LnRyYW5zbGF0ZShzbGlkZVgsIDApO1xuXG4gICAgLy8gSW5rLW5hdnkgJiBjcmltc29uIHNwZWVkLWxpbmUgYmFja2Ryb3AgYmFuZFxuICAgIGNvbnN0IGJnR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBiYW5uZXJUb3AsIExPR0lDQUxfV0lEVEgsIGJhbm5lclRvcCk7XG4gICAgYmdHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxMCwgMTYsIDMyLCAwLjk0KScpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMC41LCAncmdiYSgzNCwgMjAsIDQ4LCAwLjk1KScpO1xuICAgIGJnR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTAsIDE2LCAzMiwgMC45NCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gYmdHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCBiYW5uZXJUb3AsIExPR0lDQUxfV0lEVEgsIGJhbm5lckgpO1xuXG4gICAgLy8gRHJhdyBPTkxZIE1pc29yYSdzIGV5ZXMgY3JvcHBlZCBob3Jpem9udGFsbHkgZnJvbSBtaXNvcmFfYnVkb19naV9tYWluNDAud2VicCAoMTAyNHgxNTM2KVxuICAgIGNvbnN0IG1pc29yYSA9IHRoaXMuYXNzZXRzLm1pc29yYTtcbiAgICBpZiAobWlzb3JhICYmIG1pc29yYS5uYXR1cmFsV2lkdGggPiAwICYmIG1pc29yYS5uYXR1cmFsSGVpZ2h0ID4gMCkge1xuICAgICAgY29uc3QgbXcgPSBtaXNvcmEubmF0dXJhbFdpZHRoO1xuICAgICAgY29uc3QgbWggPSBtaXNvcmEubmF0dXJhbEhlaWdodDtcbiAgICAgIC8vIFRpZ2h0IGhvcml6b250YWwgYmFuZCBjb250YWluaW5nIE9OTFkgYm90aCBleWVzICYgZXllYnJvd3MgKG5vIGVhci9tb3V0aClcbiAgICAgIGNvbnN0IHN4ID0gbXcgKiAwLjQzO1xuICAgICAgY29uc3Qgc3kgPSBtaCAqIDAuMTcyO1xuICAgICAgY29uc3Qgc3cgPSBtdyAqIDAuMzA1O1xuICAgICAgY29uc3Qgc2ggPSBtaCAqIDAuMDY4O1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJlY3QoMCwgYmFubmVyVG9wICsgNCwgTE9HSUNBTF9XSURUSCwgYmFubmVySCAtIDgpO1xuICAgICAgY3R4LmNsaXAoKTtcblxuICAgICAgLy8gRHJhdyBjcmlzcCB3aWRlIGhvcml6b250YWwgZXllIHN0cmlwIGNlbnRlcmVkIGluIHRoZSB1cHBlciBjdXQtaW4gYmFuZFxuICAgICAgY29uc3QgZGVzdEggPSBiYW5uZXJIIC0gODtcbiAgICAgIGNvbnN0IGRlc3RXID0gKHN3IC8gc2gpICogZGVzdEg7XG4gICAgICBjb25zdCBkZXN0WCA9IChMT0dJQ0FMX1dJRFRIIC0gZGVzdFcpIC8gMjtcbiAgICAgIGN0eC5kcmF3SW1hZ2UobWlzb3JhLCBzeCwgc3ksIHN3LCBzaCwgZGVzdFgsIGJhbm5lclRvcCArIDQsIGRlc3RXLCBkZXN0SCk7XG5cbiAgICAgIC8vIFNvZnQgaG9yaXpvbnRhbCB2aWduZXR0ZSBibGVuZGluZyB0aGUgZWRnZXMgaW50byB0aGUgaW5rLW5hdnkgYmFuZFxuICAgICAgY29uc3QgZWRnZUZhZGUgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgYmFubmVyVG9wLCBMT0dJQ0FMX1dJRFRILCBiYW5uZXJUb3ApO1xuICAgICAgZWRnZUZhZGUuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDEwLCAxNiwgMzIsIDAuOTIpJyk7XG4gICAgICBlZGdlRmFkZS5hZGRDb2xvclN0b3AoMC4xNiwgJ3JnYmEoMTAsIDE2LCAzMiwgMCknKTtcbiAgICAgIGVkZ2VGYWRlLmFkZENvbG9yU3RvcCgwLjg0LCAncmdiYSgxMCwgMTYsIDMyLCAwKScpO1xuICAgICAgZWRnZUZhZGUuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDEwLCAxNiwgMzIsIDAuOTIpJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZWRnZUZhZGU7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgYmFubmVyVG9wLCBMT0dJQ0FMX1dJRFRILCBiYW5uZXJIKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gR29sZGVuIGhvcml6b250YWwgYm9yZGVycyAmIGRpYWdvbmFsIHNsYXNoIHN0cmVha3NcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmNWM4NGMnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBiYW5uZXJUb3AsIExPR0lDQUxfV0lEVEgsIDMuNSk7XG4gICAgY3R4LmZpbGxSZWN0KDAsIGJhbm5lclRvcCArIGJhbm5lckggLSAzLjUsIExPR0lDQUxfV0lEVEgsIDMuNSk7XG5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDIzNiwgMTUwLCAwLjg1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMTQsIGJhbm5lclRvcCArIGJhbm5lckggLSAxMik7XG4gICAgY3R4LmxpbmVUbygxMzAsIGJhbm5lclRvcCArIDEwKTtcbiAgICBjdHgubW92ZVRvKExPR0lDQUxfV0lEVEggLSAxMzAsIGJhbm5lclRvcCArIGJhbm5lckggLSAxMCk7XG4gICAgY3R4LmxpbmVUbyhMT0dJQ0FMX1dJRFRIIC0gMTQsIGJhbm5lclRvcCArIDEyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDYWxsaWdyYXBoeSBjYWxsb3V0IG92ZXJsYWlkIGNsZWFubHkgYWxvbmcgdGhlIGxvd2VyLXJpZ2h0IC8gbGVmdCB3aXRob3V0IGhpZGluZyBleWVzXG4gICAgY3R4LnRleHRBbGlnbiA9ICdsZWZ0JztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZvbnQgPSBgOTAwIDMycHggJHtGT05UX0JSVVNIfWA7XG4gICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICBjdHgubGluZVdpZHRoID0gNjtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzE0MDcwYyc7XG4gICAgY3R4LnN0cm9rZVRleHQoJ1x1NTkyN1x1NEU3MVx1ODIxRScsIDE4LCBiYW5uZXJUb3AgKyBiYW5uZXJIICogMC41KTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZmU2ODAnO1xuICAgIGN0eC5maWxsVGV4dCgnXHU1OTI3XHU0RTcxXHU4MjFFJywgMTgsIGJhbm5lclRvcCArIGJhbm5lckggKiAwLjUpO1xuXG4gICAgY3R4LnRleHRBbGlnbiA9ICdyaWdodCc7XG4gICAgY3R4LmZvbnQgPSBgOTAwIDIycHggJHtGT05UX0JSVVNIfWA7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDU7XG4gICAgY3R4LnN0cm9rZVRleHQoJ1x1NUY5N1x1NzBCOTJcdTUwMERcdUZGMDEnLCBMT0dJQ0FMX1dJRFRIIC0gMTgsIGJhbm5lclRvcCArIGJhbm5lckggKiAwLjUyKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNmZmZmZmYnO1xuICAgIGN0eC5maWxsVGV4dCgnXHU1Rjk3XHU3MEI5Mlx1NTAwRFx1RkYwMScsIExPR0lDQUxfV0lEVEggLSAxOCwgYmFubmVyVG9wICsgYmFubmVySCAqIDAuNTIpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIEFjdGl2ZVRhcmdldCxcbiAgQmxhZGVQb2ludCxcbiAgQ09VTlRET1dOX0RVUkFUSU9OLFxuICBGbG9hdGluZ0NhbGxvdXQsXG4gIEZseWluZ0JhbmFuYSxcbiAgRlJFTlpZX1NUQVJUX1JFTUFJTklORyxcbiAgTE9HSUNBTF9IRUlHSFQsXG4gIExPR0lDQUxfV0lEVEgsXG4gIFBhcnRpY2xlLFxuICBQbGF5U3ViU3RhdGUsXG4gIFJPVU5EX0RVUkFUSU9OLFxuICBTYWt1cmFQZXRhbCxcbiAgU2NyZWVuUGhhc2UsXG4gIFNsYXNoRmxhc2gsXG4gIFNsaWNlZEhhbGYsXG4gIFRBUkdFVF9DT05GSUdTLFxuICBUYXJnZXRLaW5kLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgR1JBVklUWSA9IDg5MDtcbmNvbnN0IEZSVUlUX0tJTkRTOiBUYXJnZXRLaW5kW10gPSBbXG4gICdwaW5lYXBwbGUnLFxuICAnYmFuYW5hX2J1bmNoJyxcbiAgJ3dhdGVybWVsb24nLFxuICAnYXBwbGUnLFxuICAnYmFtYm9vJyxcbiAgJ21ha2l3YXJhJyxcbl07XG5jb25zdCBIQVpBUkRfS0lORFM6IFRhcmdldEtpbmRbXSA9IFsnYm9tYicsICdvbWFtb3JpJ107XG5cbmZ1bmN0aW9uIHJhbmRSYW5nZShtaW46IG51bWJlciwgbWF4OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gbWluICsgTWF0aC5yYW5kb20oKSAqIChtYXggLSBtaW4pO1xufVxuXG5mdW5jdGlvbiBjbGFtcCh2OiBudW1iZXIsIG1pbjogbnVtYmVyLCBtYXg6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBNYXRoLm1heChtaW4sIE1hdGgubWluKG1heCwgdikpO1xufVxuXG4vKiogRXhhY3QgbGluZS1zZWdtZW50IHZzIGNpcmNsZSBpbnRlcnNlY3Rpb24gZm9yIGZhc3Qgc3dpcGUgcmVsaWFiaWxpdHkgKi9cbmV4cG9ydCBmdW5jdGlvbiBzZWdtZW50SW50ZXJzZWN0c0NpcmNsZShcbiAgeDE6IG51bWJlcixcbiAgeTE6IG51bWJlcixcbiAgeDI6IG51bWJlcixcbiAgeTI6IG51bWJlcixcbiAgY3g6IG51bWJlcixcbiAgY3k6IG51bWJlcixcbiAgcjogbnVtYmVyLFxuKTogYm9vbGVhbiB7XG4gIGNvbnN0IGR4ID0geDIgLSB4MTtcbiAgY29uc3QgZHkgPSB5MiAtIHkxO1xuICBjb25zdCBsZW5TcSA9IGR4ICogZHggKyBkeSAqIGR5O1xuICBpZiAobGVuU3EgPCAwLjAwMDEpIHtcbiAgICBjb25zdCBweCA9IGN4IC0geDE7XG4gICAgY29uc3QgcHkgPSBjeSAtIHkxO1xuICAgIHJldHVybiBweCAqIHB4ICsgcHkgKiBweSA8PSByICogcjtcbiAgfVxuICBjb25zdCB0ID0gY2xhbXAoKChjeCAtIHgxKSAqIGR4ICsgKGN5IC0geTEpICogZHkpIC8gbGVuU3EsIDAsIDEpO1xuICBjb25zdCBuZWFyZXN0WCA9IHgxICsgdCAqIGR4O1xuICBjb25zdCBuZWFyZXN0WSA9IHkxICsgdCAqIGR5O1xuICBjb25zdCBkaXN0WCA9IGN4IC0gbmVhcmVzdFg7XG4gIGNvbnN0IGRpc3RZID0gY3kgLSBuZWFyZXN0WTtcbiAgcmV0dXJuIGRpc3RYICogZGlzdFggKyBkaXN0WSAqIGRpc3RZIDw9IHIgKiByO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFNpbXVsYXRpb25DYWxsYmFja3Mge1xuICBvblJvdW5kRmluaXNoZWQ6ICgpID0+IHZvaWQ7XG4gIG9uSHVkRGlydHk6ICgpID0+IHZvaWQ7XG59XG5cbmV4cG9ydCBjbGFzcyBHYW1lU2ltdWxhdGlvbiB7XG4gIHB1YmxpYyBzY3JlZW46IFNjcmVlblBoYXNlID0gJ3RpdGxlJztcbiAgcHVibGljIHN1YlN0YXRlOiBQbGF5U3ViU3RhdGUgPSAnY291bnRkb3duJztcblxuICBwdWJsaWMgc2NvcmUgPSAwO1xuICBwdWJsaWMgdGltZUxlZnQgPSBST1VORF9EVVJBVElPTjtcbiAgcHVibGljIGNvdW50ZG93bkxlZnQgPSBDT1VOVERPV05fRFVSQVRJT047XG4gIHB1YmxpYyBjb21ibyA9IDA7XG4gIHB1YmxpYyBtYXhDb21ibyA9IDA7XG4gIHB1YmxpYyBzbGljZWRDb3VudCA9IDA7XG4gIHB1YmxpYyBiZXN0U2NvcmUgPSAwO1xuICBwdWJsaWMgdG9wU2NvcmVzOiBudW1iZXJbXSA9IFtdO1xuICBwdWJsaWMgaXNOZXdCZXN0ID0gZmFsc2U7XG5cbiAgcHVibGljIGZyZW56eUFjdGl2ZSA9IGZhbHNlO1xuICBwdWJsaWMgY3V0SW5UaW1lciA9IDA7XG4gIHB1YmxpYyByZWFkb25seSBjdXRJbkR1cmF0aW9uID0gMS45O1xuICBwdWJsaWMgc2hha2VUaW1lciA9IDA7XG4gIHB1YmxpYyBzaGFrZUludGVuc2l0eSA9IDA7XG4gIHB1YmxpYyBkYW1hZ2VGbGFzaCA9IDA7XG4gIHB1YmxpYyBmcmVuenlGbGFzaCA9IDA7XG4gIHB1YmxpYyBlbGFwc2VkUGxheVRpbWUgPSAwO1xuXG4gIHB1YmxpYyB0YXJnZXRzOiBBY3RpdmVUYXJnZXRbXSA9IFtdO1xuICBwdWJsaWMgaGFsdmVzOiBTbGljZWRIYWxmW10gPSBbXTtcbiAgcHVibGljIGZseWluZ0JhbmFuYXM6IEZseWluZ0JhbmFuYVtdID0gW107XG4gIHB1YmxpYyBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHVibGljIGNhbGxvdXRzOiBGbG9hdGluZ0NhbGxvdXRbXSA9IFtdO1xuICBwdWJsaWMgYmxhZGVUcmFpbDogQmxhZGVQb2ludFtdID0gW107XG4gIHB1YmxpYyBzbGFzaEZsYXNoZXM6IFNsYXNoRmxhc2hbXSA9IFtdO1xuICBwdWJsaWMgc2FrdXJhUGV0YWxzOiBTYWt1cmFQZXRhbFtdID0gW107XG5cbiAgcHVibGljIHBvaW50ZXJQb3MgPSB7IHg6IExPR0lDQUxfV0lEVEggLyAyLCB5OiBMT0dJQ0FMX0hFSUdIVCAvIDIgfTtcblxuICBwcml2YXRlIG5leHRUYXJnZXRJZCA9IDE7XG4gIHByaXZhdGUgc3Bhd25UaW1lciA9IDA7XG4gIHByaXZhdGUgb3BlbmluZ1N0ZXAgPSAwO1xuICBwcml2YXRlIHdhdmVzU2luY2VTaWduYXR1cmUgPSAwO1xuICBwcml2YXRlIGNvbWJvRGVjYXlUaW1lciA9IDA7XG5cbiAgLy8gU2luZ2xlLXN0cm9rZSBtdWx0aS1zbGFzaCB0cmFja2luZ1xuICBwcml2YXRlIHN0cm9rZUhpdENvdW50ID0gMDtcbiAgcHJpdmF0ZSBzdHJva2VXaW5kb3dUaW1lciA9IDA7XG4gIHByaXZhdGUgc3Ryb2tlQ2VudHJvaWRYID0gMDtcbiAgcHJpdmF0ZSBzdHJva2VDZW50cm9pZFkgPSAwO1xuICBwcml2YXRlIHN0cm9rZUJvbnVzQXdhcmRlZEZvckNvdW50ID0gMDtcblxuICBwcml2YXRlIGNhbGxiYWNrczogU2ltdWxhdGlvbkNhbGxiYWNrcztcblxuICBjb25zdHJ1Y3RvcihjYWxsYmFja3M6IFNpbXVsYXRpb25DYWxsYmFja3MpIHtcbiAgICB0aGlzLmNhbGxiYWNrcyA9IGNhbGxiYWNrcztcbiAgICB0aGlzLmluaXRTYWt1cmFQZXRhbHMoKTtcbiAgfVxuXG4gIHByaXZhdGUgaW5pdFNha3VyYVBldGFscygpOiB2b2lkIHtcbiAgICB0aGlzLnNha3VyYVBldGFscyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjQ7IGkrKykge1xuICAgICAgdGhpcy5zYWt1cmFQZXRhbHMucHVzaCh0aGlzLmNyZWF0ZVNha3VyYVBldGFsKHRydWUpKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZVNha3VyYVBldGFsKHJhbmRvbVk6IGJvb2xlYW4pOiBTYWt1cmFQZXRhbCB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHJhbmRSYW5nZSgtMzAsIExPR0lDQUxfV0lEVEggKyAzMCksXG4gICAgICB5OiByYW5kb21ZID8gcmFuZFJhbmdlKC0yMCwgTE9HSUNBTF9IRUlHSFQgKyAyMCkgOiByYW5kUmFuZ2UoLTYwLCAtMTApLFxuICAgICAgdng6IHJhbmRSYW5nZSgtMjgsIC04KSxcbiAgICAgIHZ5OiByYW5kUmFuZ2UoMzIsIDY4KSxcbiAgICAgIHNpemU6IHJhbmRSYW5nZSg3LCAxNCksXG4gICAgICByb3RhdGlvbjogcmFuZFJhbmdlKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgIHZyOiByYW5kUmFuZ2UoLTEuOCwgMS44KSxcbiAgICAgIHN3YXlQaGFzZTogcmFuZFJhbmdlKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgIHN3YXlTcGVlZDogcmFuZFJhbmdlKDEuNCwgMi44KSxcbiAgICAgIGFscGhhOiByYW5kUmFuZ2UoMC40NSwgMC44NSksXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydE5ld1JvdW5kKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc3ViU3RhdGUgPSAnY291bnRkb3duJztcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLnRpbWVMZWZ0ID0gUk9VTkRfRFVSQVRJT047XG4gICAgdGhpcy5jb3VudGRvd25MZWZ0ID0gQ09VTlRET1dOX0RVUkFUSU9OO1xuICAgIHRoaXMuY29tYm8gPSAwO1xuICAgIHRoaXMubWF4Q29tYm8gPSAwO1xuICAgIHRoaXMuc2xpY2VkQ291bnQgPSAwO1xuICAgIHRoaXMuaXNOZXdCZXN0ID0gZmFsc2U7XG5cbiAgICB0aGlzLmZyZW56eUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuY3V0SW5UaW1lciA9IDA7XG4gICAgdGhpcy5zaGFrZVRpbWVyID0gMDtcbiAgICB0aGlzLnNoYWtlSW50ZW5zaXR5ID0gMDtcbiAgICB0aGlzLmRhbWFnZUZsYXNoID0gMDtcbiAgICB0aGlzLmZyZW56eUZsYXNoID0gMDtcbiAgICB0aGlzLmVsYXBzZWRQbGF5VGltZSA9IDA7XG5cbiAgICB0aGlzLnRhcmdldHMgPSBbXTtcbiAgICB0aGlzLmhhbHZlcyA9IFtdO1xuICAgIHRoaXMuZmx5aW5nQmFuYW5hcyA9IFtdO1xuICAgIHRoaXMucGFydGljbGVzID0gW107XG4gICAgdGhpcy5jYWxsb3V0cyA9IFtdO1xuICAgIHRoaXMuYmxhZGVUcmFpbCA9IFtdO1xuICAgIHRoaXMuc2xhc2hGbGFzaGVzID0gW107XG5cbiAgICB0aGlzLnNwYXduVGltZXIgPSAwLjEyO1xuICAgIHRoaXMub3BlbmluZ1N0ZXAgPSAwO1xuICAgIHRoaXMud2F2ZXNTaW5jZVNpZ25hdHVyZSA9IDA7XG4gICAgdGhpcy5jb21ib0RlY2F5VGltZXIgPSAwO1xuICAgIHRoaXMucmVzZXRTdHJva2UoKTtcblxuICAgIHRoaXMuY2FsbGJhY2tzLm9uSHVkRGlydHkoKTtcbiAgfVxuXG4gIHB1YmxpYyByZXR1cm5Ub1RpdGxlKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3RpdGxlJztcbiAgICB0aGlzLnN1YlN0YXRlID0gJ2NvdW50ZG93bic7XG4gICAgdGhpcy50YXJnZXRzID0gW107XG4gICAgdGhpcy5oYWx2ZXMgPSBbXTtcbiAgICB0aGlzLmZseWluZ0JhbmFuYXMgPSBbXTtcbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMuY2FsbG91dHMgPSBbXTtcbiAgICB0aGlzLmJsYWRlVHJhaWwgPSBbXTtcbiAgICB0aGlzLnNsYXNoRmxhc2hlcyA9IFtdO1xuICAgIHRoaXMuZnJlbnp5QWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy5jdXRJblRpbWVyID0gMDtcbiAgICB0aGlzLmNhbGxiYWNrcy5vbkh1ZERpcnR5KCk7XG4gIH1cblxuICBwdWJsaWMgcGF1c2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5zdWJTdGF0ZSAhPT0gJ3BhdXNlZCcpIHtcbiAgICAgIHRoaXMuc3ViU3RhdGUgPSAncGF1c2VkJztcbiAgICAgIHRoaXMuYmxhZGVUcmFpbCA9IFtdO1xuICAgICAgdGhpcy5yZXNldFN0cm9rZSgpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25IdWREaXJ0eSgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyByZXN1bWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5zdWJTdGF0ZSA9PT0gJ3BhdXNlZCcpIHtcbiAgICAgIHRoaXMuc3ViU3RhdGUgPSB0aGlzLmNvdW50ZG93bkxlZnQgPiAwID8gJ2NvdW50ZG93bicgOiAnYWN0aXZlJztcbiAgICAgIHRoaXMuY2FsbGJhY2tzLm9uSHVkRGlydHkoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgYmVnaW5TdHJva2UoeDogbnVtYmVyLCB5OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnBvaW50ZXJQb3MueCA9IHg7XG4gICAgdGhpcy5wb2ludGVyUG9zLnkgPSB5O1xuICAgIHRoaXMucmVzZXRTdHJva2UoKTtcbiAgICB0aGlzLmFkZEJsYWRlUG9pbnQoeCwgeSk7XG4gIH1cblxuICBwdWJsaWMgZW5kU3Ryb2tlKCk6IHZvaWQge1xuICAgIHRoaXMucmVzZXRTdHJva2UoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRTdHJva2UoKTogdm9pZCB7XG4gICAgdGhpcy5zdHJva2VIaXRDb3VudCA9IDA7XG4gICAgdGhpcy5zdHJva2VXaW5kb3dUaW1lciA9IDA7XG4gICAgdGhpcy5zdHJva2VCb251c0F3YXJkZWRGb3JDb3VudCA9IDA7XG4gIH1cblxuICBwdWJsaWMgYWRkQmxhZGVQb2ludCh4OiBudW1iZXIsIHk6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYmxhZGVUcmFpbC5wdXNoKHtcbiAgICAgIHgsXG4gICAgICB5LFxuICAgICAgYWdlOiAwLFxuICAgICAgbWF4QWdlOiAwLjE4LFxuICAgIH0pO1xuICAgIGlmICh0aGlzLmJsYWRlVHJhaWwubGVuZ3RoID4gMzYpIHtcbiAgICAgIHRoaXMuYmxhZGVUcmFpbC5zaGlmdCgpO1xuICAgIH1cbiAgfVxuXG4gIC8qKiBDYWxsZWQgb24gcG9pbnRlcm1vdmUgd2hpbGUgZHJhZ2dpbmcgKi9cbiAgcHVibGljIGhhbmRsZVN3aXBlU2VnbWVudCh4MTogbnVtYmVyLCB5MTogbnVtYmVyLCB4MjogbnVtYmVyLCB5MjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5wb2ludGVyUG9zLnggPSB4MjtcbiAgICB0aGlzLnBvaW50ZXJQb3MueSA9IHkyO1xuICAgIHRoaXMuYWRkQmxhZGVQb2ludCh4MiwgeTIpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5zdWJTdGF0ZSAhPT0gJ2FjdGl2ZScpIHJldHVybjtcblxuICAgIGNvbnN0IGR4ID0geDIgLSB4MTtcbiAgICBjb25zdCBkeSA9IHkyIC0geTE7XG4gICAgY29uc3Qgc2VnTGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgIGlmIChzZWdMZW4gPCAxLjUpIHJldHVybjtcblxuICAgIGNvbnN0IHNsYXNoQW5nbGUgPSBNYXRoLmF0YW4yKGR5LCBkeCk7XG4gICAgY29uc3QgaGl0VGFyZ2V0czogQWN0aXZlVGFyZ2V0W10gPSBbXTtcblxuICAgIGZvciAoY29uc3QgdGFyZ2V0IG9mIHRoaXMudGFyZ2V0cykge1xuICAgICAgaWYgKHRhcmdldC5zbGljZWQpIGNvbnRpbnVlO1xuICAgICAgLy8gR2VuZXJvdXMgaGl0IHJhZGl1cyBmb3Igc25hcHB5IG1vYmlsZSBzd2lwZSBmZWVsXG4gICAgICBjb25zdCBlZmZlY3RpdmVSYWRpdXMgPSB0YXJnZXQuaGl0UmFkaXVzICogKFRBUkdFVF9DT05GSUdTW3RhcmdldC5raW5kXS5pc0hhemFyZCA/IDAuOTIgOiAxLjEyKTtcbiAgICAgIGlmIChzZWdtZW50SW50ZXJzZWN0c0NpcmNsZSh4MSwgeTEsIHgyLCB5MiwgdGFyZ2V0LngsIHRhcmdldC55LCBlZmZlY3RpdmVSYWRpdXMpKSB7XG4gICAgICAgIGhpdFRhcmdldHMucHVzaCh0YXJnZXQpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChoaXRUYXJnZXRzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXG4gICAgLy8gU29ydCBoaXRzIGFsb25nIHRoZSBzd2lwZSBkaXJlY3Rpb24gZm9yIGNyaXNwIHZpc3VhbCBvcmRlcmluZ1xuICAgIGhpdFRhcmdldHMuc29ydCgoYSwgYikgPT4ge1xuICAgICAgY29uc3QgZGEgPSAoYS54IC0geDEpICogZHggKyAoYS55IC0geTEpICogZHk7XG4gICAgICBjb25zdCBkYiA9IChiLnggLSB4MSkgKiBkeCArIChiLnkgLSB5MSkgKiBkeTtcbiAgICAgIHJldHVybiBkYSAtIGRiO1xuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCB0YXJnZXQgb2YgaGl0VGFyZ2V0cykge1xuICAgICAgdGhpcy5zbGljZVRhcmdldCh0YXJnZXQsIHNsYXNoQW5nbGUpO1xuICAgIH1cblxuICAgIHRoaXMuY2FsbGJhY2tzLm9uSHVkRGlydHkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2xpY2VUYXJnZXQodGFyZ2V0OiBBY3RpdmVUYXJnZXQsIHNsYXNoQW5nbGU6IG51bWJlcik6IHZvaWQge1xuICAgIHRhcmdldC5zbGljZWQgPSB0cnVlO1xuICAgIGNvbnN0IGNmZyA9IFRBUkdFVF9DT05GSUdTW3RhcmdldC5raW5kXTtcbiAgICBjb25zdCBtdWx0ID0gdGhpcy5mcmVuenlBY3RpdmUgPyAyIDogMTtcblxuICAgIC8vIERpYWdvbmFsIHNsYXNoIGZsYXNoIGFjcm9zcyB0aGUgc2xpY2VkIHRhcmdldFxuICAgIGNvbnN0IGZsYXNoTGVuID0gTWF0aC5tYXgodGFyZ2V0LmRyYXdXaWR0aCwgdGFyZ2V0LmRyYXdIZWlnaHQpICogMC45NTtcbiAgICB0aGlzLnNsYXNoRmxhc2hlcy5wdXNoKHtcbiAgICAgIHgxOiB0YXJnZXQueCAtIE1hdGguY29zKHNsYXNoQW5nbGUpICogZmxhc2hMZW4sXG4gICAgICB5MTogdGFyZ2V0LnkgLSBNYXRoLnNpbihzbGFzaEFuZ2xlKSAqIGZsYXNoTGVuLFxuICAgICAgeDI6IHRhcmdldC54ICsgTWF0aC5jb3Moc2xhc2hBbmdsZSkgKiBmbGFzaExlbixcbiAgICAgIHkyOiB0YXJnZXQueSArIE1hdGguc2luKHNsYXNoQW5nbGUpICogZmxhc2hMZW4sXG4gICAgICBsaWZlOiAwLjIsXG4gICAgICBtYXhMaWZlOiAwLjIsXG4gICAgICBjb2xvcjogY2ZnLmlzSGF6YXJkID8gJyNmZjU5NWUnIDogdGhpcy5mcmVuenlBY3RpdmUgPyAnI2ZmZTY4MCcgOiAnI2ZmZmZmZicsXG4gICAgfSk7XG5cbiAgICBpZiAoY2ZnLmlzSGF6YXJkKSB7XG4gICAgICB0aGlzLnNjb3JlID0gTWF0aC5tYXgoMCwgdGhpcy5zY29yZSArIGNmZy5wb2ludHMpO1xuICAgICAgdGhpcy5jb21ibyA9IDA7XG4gICAgICB0aGlzLmNvbWJvRGVjYXlUaW1lciA9IDA7XG4gICAgICB0aGlzLnJlc2V0U3Ryb2tlKCk7XG5cbiAgICAgIHRoaXMuc2hha2VUaW1lciA9IDAuMztcbiAgICAgIHRoaXMuc2hha2VJbnRlbnNpdHkgPSAxMjtcbiAgICAgIHRoaXMuZGFtYWdlRmxhc2ggPSAwLjQyO1xuXG4gICAgICB0aGlzLnNwYXduSGF6YXJkQnVyc3QodGFyZ2V0LngsIHRhcmdldC55LCBjZmcucGFydGljbGVDb2xvcnMpO1xuICAgICAgdGhpcy5jYWxsb3V0cy5wdXNoKHtcbiAgICAgICAgeDogY2xhbXAodGFyZ2V0LngsIDg1LCBMT0dJQ0FMX1dJRFRIIC0gODUpLFxuICAgICAgICB5OiBjbGFtcCh0YXJnZXQueSAtIDE2LCAxMjAsIExPR0lDQUxfSEVJR0hUIC0gMTIwKSxcbiAgICAgICAgdnk6IC03NSxcbiAgICAgICAgdGV4dDogYCR7Y2ZnLnBvaW50c31gLFxuICAgICAgICBzdWJUZXh0OiB0YXJnZXQua2luZCA9PT0gJ2JvbWInID8gJ1x1NzIwNlx1NUYzRVx1RkYwMVx1OTAyM1x1NjVBQ1x1ODlFM1x1OTY2NCcgOiAnXHUzMDRBXHU1Qjg4XHUzMDhBXHVGRjAxXHU5MDIzXHU2NUFDXHU4OUUzXHU5NjY0JyxcbiAgICAgICAgY29sb3I6ICcjZmY3NTgyJyxcbiAgICAgICAgc3Ryb2tlQ29sb3I6ICcjMjQwNTA5JyxcbiAgICAgICAgZm9udFNpemU6IDMyLFxuICAgICAgICBsaWZlOiAwLjk1LFxuICAgICAgICBtYXhMaWZlOiAwLjk1LFxuICAgICAgICBzY2FsZTogMS4xNSxcbiAgICAgIH0pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFZhbGlkIHRhcmdldCBzbGljZWQhXG4gICAgdGhpcy5zbGljZWRDb3VudCArPSAxO1xuICAgIHRoaXMuY29tYm8gKz0gMTtcbiAgICB0aGlzLmNvbWJvRGVjYXlUaW1lciA9IDMuMjtcbiAgICBpZiAodGhpcy5jb21ibyA+IHRoaXMubWF4Q29tYm8pIHtcbiAgICAgIHRoaXMubWF4Q29tYm8gPSB0aGlzLmNvbWJvO1xuICAgIH1cblxuICAgIGNvbnN0IGdhaW5lZCA9IGNmZy5wb2ludHMgKiBtdWx0O1xuICAgIHRoaXMuc2NvcmUgKz0gZ2FpbmVkO1xuXG4gICAgLy8gU2luZ2xlLXN0cm9rZSBtdWx0aS1zbGFzaCB0cmFja2luZ1xuICAgIHRoaXMuc3Ryb2tlSGl0Q291bnQgKz0gMTtcbiAgICB0aGlzLnN0cm9rZVdpbmRvd1RpbWVyID0gMC4yO1xuICAgIHRoaXMuc3Ryb2tlQ2VudHJvaWRYID1cbiAgICAgIHRoaXMuc3Ryb2tlSGl0Q291bnQgPT09IDFcbiAgICAgICAgPyB0YXJnZXQueFxuICAgICAgICA6ICh0aGlzLnN0cm9rZUNlbnRyb2lkWCAqICh0aGlzLnN0cm9rZUhpdENvdW50IC0gMSkgKyB0YXJnZXQueCkgLyB0aGlzLnN0cm9rZUhpdENvdW50O1xuICAgIHRoaXMuc3Ryb2tlQ2VudHJvaWRZID1cbiAgICAgIHRoaXMuc3Ryb2tlSGl0Q291bnQgPT09IDFcbiAgICAgICAgPyB0YXJnZXQueVxuICAgICAgICA6ICh0aGlzLnN0cm9rZUNlbnRyb2lkWSAqICh0aGlzLnN0cm9rZUhpdENvdW50IC0gMSkgKyB0YXJnZXQueSkgLyB0aGlzLnN0cm9rZUhpdENvdW50O1xuXG4gICAgaWYgKHRoaXMuc3Ryb2tlSGl0Q291bnQgPj0gMiAmJiB0aGlzLnN0cm9rZUhpdENvdW50ID4gdGhpcy5zdHJva2VCb251c0F3YXJkZWRGb3JDb3VudCkge1xuICAgICAgY29uc3QgYm9udXMgPSA4MCAqICh0aGlzLnN0cm9rZUhpdENvdW50IC0gMSkgKiBtdWx0O1xuICAgICAgdGhpcy5zY29yZSArPSBib251cztcbiAgICAgIHRoaXMuc3Ryb2tlQm9udXNBd2FyZGVkRm9yQ291bnQgPSB0aGlzLnN0cm9rZUhpdENvdW50O1xuXG4gICAgICB0aGlzLmNhbGxvdXRzLnB1c2goe1xuICAgICAgICB4OiBjbGFtcCh0aGlzLnN0cm9rZUNlbnRyb2lkWCwgMTEwLCBMT0dJQ0FMX1dJRFRIIC0gMTEwKSxcbiAgICAgICAgeTogY2xhbXAodGhpcy5zdHJva2VDZW50cm9pZFkgLSA0OCwgMTMwLCBMT0dJQ0FMX0hFSUdIVCAtIDE2MCksXG4gICAgICAgIHZ5OiAtNjUsXG4gICAgICAgIHRleHQ6IGAke3RoaXMuc3Ryb2tlSGl0Q291bnR9XHU5MDIzXHU2NUFDXHVGRjAxYCxcbiAgICAgICAgc3ViVGV4dDogYCske2JvbnVzfWAsXG4gICAgICAgIGNvbG9yOiAnI2ZmZTY4MCcsXG4gICAgICAgIHN0cm9rZUNvbG9yOiAnIzNhMTQwMCcsXG4gICAgICAgIGZvbnRTaXplOiBNYXRoLm1pbig0NiwgMzAgKyB0aGlzLnN0cm9rZUhpdENvdW50ICogMyksXG4gICAgICAgIGxpZmU6IDEuMCxcbiAgICAgICAgbWF4TGlmZTogMS4wLFxuICAgICAgICBzY2FsZTogMS4yNSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFNjb3JlIHBvcHVwIGF0IHRhcmdldCBsb2NhdGlvblxuICAgIHRoaXMuY2FsbG91dHMucHVzaCh7XG4gICAgICB4OiBjbGFtcCh0YXJnZXQueCwgNzAsIExPR0lDQUxfV0lEVEggLSA3MCksXG4gICAgICB5OiBjbGFtcCh0YXJnZXQueSAtIDEwLCAxMjAsIExPR0lDQUxfSEVJR0hUIC0gMTAwKSxcbiAgICAgIHZ5OiAtODUsXG4gICAgICB0ZXh0OiBgKyR7Z2FpbmVkfWAsXG4gICAgICBjb2xvcjogY2ZnLnBvaW50cyA+PSAyMDAgPyAnI2ZmZTY4MCcgOiAnI2ZmZmZmZicsXG4gICAgICBzdHJva2VDb2xvcjogJyMwOTEwMjAnLFxuICAgICAgZm9udFNpemU6IGNmZy5wb2ludHMgPj0gMjAwID8gMzAgOiAyNCxcbiAgICAgIGxpZmU6IDAuNzIsXG4gICAgICBtYXhMaWZlOiAwLjcyLFxuICAgICAgc2NhbGU6IDEuMCxcbiAgICB9KTtcblxuICAgIC8vIFNwbGl0IHZpc3VhbCBmZWVkYmFja1xuICAgIGlmICh0YXJnZXQua2luZCA9PT0gJ2JhbmFuYV9idW5jaCcpIHtcbiAgICAgIHRoaXMuc3Bhd25CYW5hbmFCdXJzdCh0YXJnZXQpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNwYXduU3BsaXRIYWx2ZXModGFyZ2V0LCBzbGFzaEFuZ2xlKTtcbiAgICB9XG4gICAgdGhpcy5zcGF3bkhpdFBhcnRpY2xlcyh0YXJnZXQsIHNsYXNoQW5nbGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3blNwbGl0SGFsdmVzKHRhcmdldDogQWN0aXZlVGFyZ2V0LCBzbGFzaEFuZ2xlOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBsb2NhbEN1dEFuZ2xlID0gc2xhc2hBbmdsZSAtIHRhcmdldC5yb3RhdGlvbjtcbiAgICBjb25zdCBub3JtYWxBbmdsZSA9IHNsYXNoQW5nbGUgKyBNYXRoLlBJIC8gMjtcbiAgICBjb25zdCBzZXBTcGVlZCA9IHJhbmRSYW5nZSgxMjUsIDE4NSk7XG4gICAgY29uc3QgbnggPSBNYXRoLmNvcyhub3JtYWxBbmdsZSk7XG4gICAgY29uc3QgbnkgPSBNYXRoLnNpbihub3JtYWxBbmdsZSk7XG5cbiAgICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSBhcyBjb25zdCkge1xuICAgICAgdGhpcy5oYWx2ZXMucHVzaCh7XG4gICAgICAgIGtpbmQ6IHRhcmdldC5raW5kLFxuICAgICAgICB4OiB0YXJnZXQueCArIG54ICogc2lkZSAqIDgsXG4gICAgICAgIHk6IHRhcmdldC55ICsgbnkgKiBzaWRlICogOCxcbiAgICAgICAgdng6IHRhcmdldC52eCAqIDAuNyArIG54ICogc2lkZSAqIHNlcFNwZWVkLFxuICAgICAgICB2eTogTWF0aC5taW4odGFyZ2V0LnZ5ICogMC42NSwgLTgwKSArIG55ICogc2lkZSAqIHNlcFNwZWVkICogMC43NSAtIDQwLFxuICAgICAgICByb3RhdGlvbjogdGFyZ2V0LnJvdGF0aW9uLFxuICAgICAgICB2cjogdGFyZ2V0LnZyICsgc2lkZSAqIHJhbmRSYW5nZSgzLjIsIDUuOCksXG4gICAgICAgIGRyYXdXaWR0aDogdGFyZ2V0LmRyYXdXaWR0aCxcbiAgICAgICAgZHJhd0hlaWdodDogdGFyZ2V0LmRyYXdIZWlnaHQsXG4gICAgICAgIGxvY2FsQ3V0QW5nbGUsXG4gICAgICAgIHNpZGUsXG4gICAgICAgIGFscGhhOiAxLFxuICAgICAgICBsaWZlOiAxLjQsXG4gICAgICAgIG1heExpZmU6IDEuNCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25CYW5hbmFCdXJzdCh0YXJnZXQ6IEFjdGl2ZVRhcmdldCk6IHZvaWQge1xuICAgIC8vIDUgaW5kaXZpZHVhbCBjdXJ2ZWQgYmFuYW5hcyBidXJzdCBvdXR3YXJkIGZyb20gdGhlIGJ1bmNoIVxuICAgIGNvbnN0IGNvdW50ID0gNTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGZhbkFuZ2xlID0gLU1hdGguUEkgKiAwLjg1ICsgKGkgLyAoY291bnQgLSAxKSkgKiBNYXRoLlBJICogMC43ICsgcmFuZFJhbmdlKC0wLjE1LCAwLjE1KTtcbiAgICAgIGNvbnN0IHNwZWVkID0gcmFuZFJhbmdlKDIxMCwgMzYwKTtcbiAgICAgIHRoaXMuZmx5aW5nQmFuYW5hcy5wdXNoKHtcbiAgICAgICAgeDogdGFyZ2V0LnggKyByYW5kUmFuZ2UoLTE0LCAxNCksXG4gICAgICAgIHk6IHRhcmdldC55ICsgcmFuZFJhbmdlKC0xMiwgMTIpLFxuICAgICAgICB2eDogdGFyZ2V0LnZ4ICogMC4zNSArIE1hdGguY29zKGZhbkFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5taW4odGFyZ2V0LnZ5ICogMC40LCAtMTAwKSArIE1hdGguc2luKGZhbkFuZ2xlKSAqIHNwZWVkIC0gOTAsXG4gICAgICAgIHJvdGF0aW9uOiByYW5kUmFuZ2UoMCwgTWF0aC5QSSAqIDIpLFxuICAgICAgICB2cjogcmFuZFJhbmdlKC05LCA5KSxcbiAgICAgICAgc2NhbGU6IHJhbmRSYW5nZSgwLjMyLCAwLjQpLFxuICAgICAgICBhbHBoYTogMSxcbiAgICAgICAgbGlmZTogMS40NSxcbiAgICAgICAgbWF4TGlmZTogMS40NSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25IaXRQYXJ0aWNsZXModGFyZ2V0OiBBY3RpdmVUYXJnZXQsIHNsYXNoQW5nbGU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNmZyA9IFRBUkdFVF9DT05GSUdTW3RhcmdldC5raW5kXTtcbiAgICBjb25zdCBjb3VudCA9IGNmZy5wYXJ0aWNsZVN0eWxlID09PSAnYmFuYW5hJyA/IDE2IDogMjA7XG5cbiAgICAvLyBFeHBhbmRpbmcgc2xhc2ggcmluZ1xuICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgeDogdGFyZ2V0LngsXG4gICAgICB5OiB0YXJnZXQueSxcbiAgICAgIHZ4OiAwLFxuICAgICAgdnk6IDAsXG4gICAgICBzaXplOiB0YXJnZXQuaGl0UmFkaXVzICogMC43LFxuICAgICAgY29sb3I6IHRoaXMuZnJlbnp5QWN0aXZlID8gJyNmZmU2ODAnIDogJyNmZmQxZTYnLFxuICAgICAgYWxwaGE6IDAuOSxcbiAgICAgIGxpZmU6IDAuMjQsXG4gICAgICBtYXhMaWZlOiAwLjI0LFxuICAgICAgcm90YXRpb246IDAsXG4gICAgICB2cjogMCxcbiAgICAgIHNoYXBlOiAncmluZycsXG4gICAgICBncmF2aXR5OiAwLFxuICAgIH0pO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBzcHJlYWQgPSByYW5kUmFuZ2UoLU1hdGguUEksIE1hdGguUEkpO1xuICAgICAgY29uc3QgYWxvbmdTbGFzaCA9IE1hdGgucmFuZG9tKCkgPCAwLjQ1ID8gc2xhc2hBbmdsZSArIHJhbmRSYW5nZSgtMC40NSwgMC40NSkgOiBzcHJlYWQ7XG4gICAgICBjb25zdCBzcGVlZCA9IHJhbmRSYW5nZSgxMjAsIDQ0MCk7XG4gICAgICBjb25zdCBjb2xvciA9IGNmZy5wYXJ0aWNsZUNvbG9yc1tpICUgY2ZnLnBhcnRpY2xlQ29sb3JzLmxlbmd0aF07XG4gICAgICBjb25zdCBzaGFwZTogUGFydGljbGVbJ3NoYXBlJ10gPVxuICAgICAgICBjZmcucGFydGljbGVTdHlsZSA9PT0gJ3dvb2QnIHx8IGNmZy5wYXJ0aWNsZVN0eWxlID09PSAnc3RyYXcnXG4gICAgICAgICAgPyAnc3BsaW50ZXInXG4gICAgICAgICAgOiBjZmcucGFydGljbGVTdHlsZSA9PT0gJ2JhbmFuYSdcbiAgICAgICAgICAgID8gaSAlIDIgPT09IDBcbiAgICAgICAgICAgICAgPyAnc3BhcmsnXG4gICAgICAgICAgICAgIDogJ2Ryb3AnXG4gICAgICAgICAgICA6ICdkcm9wJztcblxuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IHRhcmdldC54ICsgcmFuZFJhbmdlKC0xMCwgMTApLFxuICAgICAgICB5OiB0YXJnZXQueSArIHJhbmRSYW5nZSgtMTAsIDEwKSxcbiAgICAgICAgdng6IE1hdGguY29zKGFsb25nU2xhc2gpICogc3BlZWQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbG9uZ1NsYXNoKSAqIHNwZWVkIC0gcmFuZFJhbmdlKDQwLCAxNDApLFxuICAgICAgICBzaXplOiBzaGFwZSA9PT0gJ3NwbGludGVyJyA/IHJhbmRSYW5nZSg5LCAxOCkgOiByYW5kUmFuZ2UoNCwgMTApLFxuICAgICAgICBjb2xvcixcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIGxpZmU6IHJhbmRSYW5nZSgwLjM4LCAwLjcyKSxcbiAgICAgICAgbWF4TGlmZTogMC43MixcbiAgICAgICAgcm90YXRpb246IHJhbmRSYW5nZSgwLCBNYXRoLlBJICogMiksXG4gICAgICAgIHZyOiByYW5kUmFuZ2UoLTEyLCAxMiksXG4gICAgICAgIHNoYXBlLFxuICAgICAgICBncmF2aXR5OiBzaGFwZSA9PT0gJ3NwYXJrJyA/IDI0MCA6IDY4MCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25IYXphcmRCdXJzdCh4OiBudW1iZXIsIHk6IG51bWJlciwgY29sb3JzOiBzdHJpbmdbXSk6IHZvaWQge1xuICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgeCxcbiAgICAgIHksXG4gICAgICB2eDogMCxcbiAgICAgIHZ5OiAwLFxuICAgICAgc2l6ZTogNDYsXG4gICAgICBjb2xvcjogJyNmZjRkNWEnLFxuICAgICAgYWxwaGE6IDEsXG4gICAgICBsaWZlOiAwLjMsXG4gICAgICBtYXhMaWZlOiAwLjMsXG4gICAgICByb3RhdGlvbjogMCxcbiAgICAgIHZyOiAwLFxuICAgICAgc2hhcGU6ICdyaW5nJyxcbiAgICAgIGdyYXZpdHk6IDAsXG4gICAgfSk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI2OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IHJhbmRSYW5nZSgwLCBNYXRoLlBJICogMik7XG4gICAgICBjb25zdCBzcGQgPSByYW5kUmFuZ2UoMTQwLCA0ODApO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHgsXG4gICAgICAgIHksXG4gICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3BkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwZCAtIDYwLFxuICAgICAgICBzaXplOiByYW5kUmFuZ2UoNSwgMTMpLFxuICAgICAgICBjb2xvcjogY29sb3JzW2kgJSBjb2xvcnMubGVuZ3RoXSxcbiAgICAgICAgYWxwaGE6IDEsXG4gICAgICAgIGxpZmU6IHJhbmRSYW5nZSgwLjQsIDAuNzgpLFxuICAgICAgICBtYXhMaWZlOiAwLjc4LFxuICAgICAgICByb3RhdGlvbjogcmFuZFJhbmdlKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgICAgdnI6IHJhbmRSYW5nZSgtMTAsIDEwKSxcbiAgICAgICAgc2hhcGU6IGkgJSAzID09PSAwID8gJ3NwYXJrJyA6ICdkcm9wJyxcbiAgICAgICAgZ3Jhdml0eTogNDYwLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHVwZGF0ZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2FmZUR0ID0gTWF0aC5taW4oTWF0aC5tYXgoZHQsIDApLCAwLjA1KTtcblxuICAgIC8vIEFsd2F5cyBhbmltYXRlIGRyaWZ0aW5nIHNha3VyYSBwZXRhbHNcbiAgICB0aGlzLnVwZGF0ZVNha3VyYVBldGFscyhzYWZlRHQpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgdGhpcy5zdWJTdGF0ZSA9PT0gJ3BhdXNlZCcpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgYmxhZGUgdHJhaWxcbiAgICBmb3IgKGxldCBpID0gdGhpcy5ibGFkZVRyYWlsLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICB0aGlzLmJsYWRlVHJhaWxbaV0uYWdlICs9IHNhZmVEdDtcbiAgICAgIGlmICh0aGlzLmJsYWRlVHJhaWxbaV0uYWdlID49IHRoaXMuYmxhZGVUcmFpbFtpXS5tYXhBZ2UpIHtcbiAgICAgICAgdGhpcy5ibGFkZVRyYWlsLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAodGhpcy5zdWJTdGF0ZSA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgIHRoaXMuY291bnRkb3duTGVmdCAtPSBzYWZlRHQ7XG4gICAgICBpZiAodGhpcy5jb3VudGRvd25MZWZ0IDw9IDApIHtcbiAgICAgICAgdGhpcy5jb3VudGRvd25MZWZ0ID0gMDtcbiAgICAgICAgdGhpcy5zdWJTdGF0ZSA9ICdhY3RpdmUnO1xuICAgICAgICB0aGlzLmNhbGxiYWNrcy5vbkh1ZERpcnR5KCk7XG4gICAgICB9XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQWN0aXZlIGdhbWVwbGF5XG4gICAgdGhpcy5lbGFwc2VkUGxheVRpbWUgKz0gc2FmZUR0O1xuICAgIHRoaXMudGltZUxlZnQgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVMZWZ0IC0gc2FmZUR0KTtcblxuICAgIC8vIFRyaWdnZXIgXHUzMDBFXHU1OTI3XHU0RTcxXHU4MjFFXHUzMDBGIGF0IDEwIHNlY29uZHMgcmVtYWluaW5nIFdJVEhPVVQgc3RvcHBpbmcgdGltZSBvciBpbnB1dCFcbiAgICBpZiAoIXRoaXMuZnJlbnp5QWN0aXZlICYmIHRoaXMudGltZUxlZnQgPD0gRlJFTlpZX1NUQVJUX1JFTUFJTklORyAmJiB0aGlzLnRpbWVMZWZ0ID4gMCkge1xuICAgICAgdGhpcy5mcmVuenlBY3RpdmUgPSB0cnVlO1xuICAgICAgdGhpcy5jdXRJblRpbWVyID0gdGhpcy5jdXRJbkR1cmF0aW9uO1xuICAgICAgdGhpcy5mcmVuenlGbGFzaCA9IDAuNTU7XG4gICAgICB0aGlzLnNwYXduVGltZXIgPSBNYXRoLm1pbih0aGlzLnNwYXduVGltZXIsIDAuMTUpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25IdWREaXJ0eSgpO1xuICAgIH1cblxuICAgIGlmICh0aGlzLmN1dEluVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmN1dEluVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmN1dEluVGltZXIgLSBzYWZlRHQpO1xuICAgIH1cbiAgICBpZiAodGhpcy5zaGFrZVRpbWVyID4gMCkge1xuICAgICAgdGhpcy5zaGFrZVRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5zaGFrZVRpbWVyIC0gc2FmZUR0KTtcbiAgICB9XG4gICAgaWYgKHRoaXMuZGFtYWdlRmxhc2ggPiAwKSB7XG4gICAgICB0aGlzLmRhbWFnZUZsYXNoID0gTWF0aC5tYXgoMCwgdGhpcy5kYW1hZ2VGbGFzaCAtIHNhZmVEdCAqIDEuNCk7XG4gICAgfVxuICAgIGlmICh0aGlzLmZyZW56eUZsYXNoID4gMCkge1xuICAgICAgdGhpcy5mcmVuenlGbGFzaCA9IE1hdGgubWF4KDAsIHRoaXMuZnJlbnp5Rmxhc2ggLSBzYWZlRHQgKiAxLjIpO1xuICAgIH1cblxuICAgIC8vIFN0cm9rZSBtdWx0aS1oaXQgd2luZG93XG4gICAgaWYgKHRoaXMuc3Ryb2tlV2luZG93VGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnN0cm9rZVdpbmRvd1RpbWVyIC09IHNhZmVEdDtcbiAgICAgIGlmICh0aGlzLnN0cm9rZVdpbmRvd1RpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5yZXNldFN0cm9rZSgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIENvbWJvIGRlY2F5IHRpbWVyXG4gICAgaWYgKHRoaXMuY29tYm8gPiAwICYmIHRoaXMuY29tYm9EZWNheVRpbWVyID4gMCkge1xuICAgICAgdGhpcy5jb21ib0RlY2F5VGltZXIgLT0gc2FmZUR0O1xuICAgICAgaWYgKHRoaXMuY29tYm9EZWNheVRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5jb21ibyA9IDA7XG4gICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uSHVkRGlydHkoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTcGF3bmluZyB3YXZlc1xuICAgIGlmICh0aGlzLnRpbWVMZWZ0ID4gMC42KSB7XG4gICAgICB0aGlzLnNwYXduVGltZXIgLT0gc2FmZUR0O1xuICAgICAgaWYgKHRoaXMuc3Bhd25UaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuc3Bhd25XYXZlKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHRhcmdldHNcbiAgICBmb3IgKGxldCBpID0gdGhpcy50YXJnZXRzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCB0ID0gdGhpcy50YXJnZXRzW2ldO1xuICAgICAgaWYgKHQuc2xpY2VkKSB7XG4gICAgICAgIHRoaXMudGFyZ2V0cy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgdC54ICs9IHQudnggKiBzYWZlRHQ7XG4gICAgICB0LnkgKz0gdC52eSAqIHNhZmVEdDtcbiAgICAgIHQudnkgKz0gR1JBVklUWSAqIHNhZmVEdDtcbiAgICAgIHQucm90YXRpb24gKz0gdC52ciAqIHNhZmVEdDtcblxuICAgICAgLy8gUmVtb3ZlIG9uY2UgZmFsbGVuIG9mZiBzY3JlZW5cbiAgICAgIGlmICh0LnkgPiBMT0dJQ0FMX0hFSUdIVCArIDE2MCB8fCB0LnggPCAtMTgwIHx8IHQueCA+IExPR0lDQUxfV0lEVEggKyAxODApIHtcbiAgICAgICAgdGhpcy50YXJnZXRzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgc2xpY2VkIGhhbHZlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLmhhbHZlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgaCA9IHRoaXMuaGFsdmVzW2ldO1xuICAgICAgaC54ICs9IGgudnggKiBzYWZlRHQ7XG4gICAgICBoLnkgKz0gaC52eSAqIHNhZmVEdDtcbiAgICAgIGgudnkgKz0gR1JBVklUWSAqIDEuMDUgKiBzYWZlRHQ7XG4gICAgICBoLnJvdGF0aW9uICs9IGgudnIgKiBzYWZlRHQ7XG4gICAgICBoLmxpZmUgLT0gc2FmZUR0O1xuICAgICAgaC5hbHBoYSA9IGNsYW1wKGgubGlmZSAvIChoLm1heExpZmUgKiAwLjQ1KSwgMCwgMSk7XG4gICAgICBpZiAoaC5saWZlIDw9IDAgfHwgaC55ID4gTE9HSUNBTF9IRUlHSFQgKyAxODApIHtcbiAgICAgICAgdGhpcy5oYWx2ZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBidXJzdGluZyBpbmRpdmlkdWFsIGJhbmFuYXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5mbHlpbmdCYW5hbmFzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBiID0gdGhpcy5mbHlpbmdCYW5hbmFzW2ldO1xuICAgICAgYi54ICs9IGIudnggKiBzYWZlRHQ7XG4gICAgICBiLnkgKz0gYi52eSAqIHNhZmVEdDtcbiAgICAgIGIudnkgKz0gR1JBVklUWSAqIDEuMDUgKiBzYWZlRHQ7XG4gICAgICBiLnJvdGF0aW9uICs9IGIudnIgKiBzYWZlRHQ7XG4gICAgICBiLmxpZmUgLT0gc2FmZUR0O1xuICAgICAgYi5hbHBoYSA9IGNsYW1wKGIubGlmZSAvIChiLm1heExpZmUgKiAwLjQpLCAwLCAxKTtcbiAgICAgIGlmIChiLmxpZmUgPD0gMCB8fCBiLnkgPiBMT0dJQ0FMX0hFSUdIVCArIDE2MCkge1xuICAgICAgICB0aGlzLmZseWluZ0JhbmFuYXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBwYXJ0aWNsZXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBhcnRpY2xlc1tpXTtcbiAgICAgIHAueCArPSBwLnZ4ICogc2FmZUR0O1xuICAgICAgcC55ICs9IHAudnkgKiBzYWZlRHQ7XG4gICAgICBwLnZ5ICs9IHAuZ3Jhdml0eSAqIHNhZmVEdDtcbiAgICAgIHAucm90YXRpb24gKz0gcC52ciAqIHNhZmVEdDtcbiAgICAgIHAubGlmZSAtPSBzYWZlRHQ7XG4gICAgICBwLmFscGhhID0gY2xhbXAocC5saWZlIC8gcC5tYXhMaWZlLCAwLCAxKTtcbiAgICAgIGlmIChwLnNoYXBlID09PSAncmluZycpIHtcbiAgICAgICAgcC5zaXplICs9IDI4MCAqIHNhZmVEdDtcbiAgICAgIH1cbiAgICAgIGlmIChwLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIHNsYXNoIGZsYXNoZXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5zbGFzaEZsYXNoZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIHRoaXMuc2xhc2hGbGFzaGVzW2ldLmxpZmUgLT0gc2FmZUR0O1xuICAgICAgaWYgKHRoaXMuc2xhc2hGbGFzaGVzW2ldLmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLnNsYXNoRmxhc2hlcy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gVXBkYXRlIGNhbGxvdXRzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuY2FsbG91dHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGMgPSB0aGlzLmNhbGxvdXRzW2ldO1xuICAgICAgYy55ICs9IGMudnkgKiBzYWZlRHQ7XG4gICAgICBjLnZ5ICo9IDAuOTQ7XG4gICAgICBjLmxpZmUgLT0gc2FmZUR0O1xuICAgICAgaWYgKGMubGlmZSA8PSAwKSB7XG4gICAgICAgIHRoaXMuY2FsbG91dHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFJvdW5kIGVuZCBjaGVja1xuICAgIGlmICh0aGlzLnRpbWVMZWZ0IDw9IDApIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICAgIHRoaXMuYmxhZGVUcmFpbCA9IFtdO1xuICAgICAgdGhpcy5yZXNldFN0cm9rZSgpO1xuICAgICAgdGhpcy5jYWxsYmFja3Mub25Sb3VuZEZpbmlzaGVkKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVTYWt1cmFQZXRhbHMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNwZWVkQm9vc3QgPSB0aGlzLmZyZW56eUFjdGl2ZSA/IDEuOCA6IDEuMDtcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5zYWt1cmFQZXRhbHMpIHtcbiAgICAgIHAuc3dheVBoYXNlICs9IHAuc3dheVNwZWVkICogZHQgKiBzcGVlZEJvb3N0O1xuICAgICAgcC54ICs9IChwLnZ4ICsgTWF0aC5zaW4ocC5zd2F5UGhhc2UpICogMjQpICogZHQgKiBzcGVlZEJvb3N0O1xuICAgICAgcC55ICs9IHAudnkgKiBkdCAqIHNwZWVkQm9vc3Q7XG4gICAgICBwLnJvdGF0aW9uICs9IHAudnIgKiBkdCAqIHNwZWVkQm9vc3Q7XG5cbiAgICAgIGlmIChwLnkgPiBMT0dJQ0FMX0hFSUdIVCArIDMwIHx8IHAueCA8IC01MCkge1xuICAgICAgICBjb25zdCBmcmVzaCA9IHRoaXMuY3JlYXRlU2FrdXJhUGV0YWwoZmFsc2UpO1xuICAgICAgICBwLnggPSByYW5kUmFuZ2UoMCwgTE9HSUNBTF9XSURUSCArIDgwKTtcbiAgICAgICAgcC55ID0gZnJlc2gueTtcbiAgICAgICAgcC52eCA9IGZyZXNoLnZ4O1xuICAgICAgICBwLnZ5ID0gZnJlc2gudnk7XG4gICAgICAgIHAuc2l6ZSA9IGZyZXNoLnNpemU7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bldhdmUoKTogdm9pZCB7XG4gICAgLy8gR3VhcmFudGVlZCBwaW5lYXBwbGUgJiBiYW5hbmEgYnVuY2ggcmVwZWF0ZWRseSBmcm9tIHRoZSBmaXJzdCA1IHNlY29uZHMhXG4gICAgaWYgKHRoaXMub3BlbmluZ1N0ZXAgPT09IDApIHtcbiAgICAgIHRoaXMub3BlbmluZ1N0ZXAgPSAxO1xuICAgICAgdGhpcy5sYXVuY2hUYXJnZXQoJ3BpbmVhcHBsZScsICdib3R0b20nLCAwLjM2KTtcbiAgICAgIHRoaXMubGF1bmNoVGFyZ2V0KCdhcHBsZScsICdib3R0b20nLCAwLjY2KTtcbiAgICAgIHRoaXMuc3Bhd25UaW1lciA9IDEuNDU7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLm9wZW5pbmdTdGVwID09PSAxKSB7XG4gICAgICB0aGlzLm9wZW5pbmdTdGVwID0gMjtcbiAgICAgIHRoaXMubGF1bmNoVGFyZ2V0KCdiYW5hbmFfYnVuY2gnLCAnbGVmdCcsIDAuNDUpO1xuICAgICAgdGhpcy5sYXVuY2hUYXJnZXQoJ3dhdGVybWVsb24nLCAncmlnaHQnLCAwLjU1KTtcbiAgICAgIHRoaXMuc3Bhd25UaW1lciA9IDEuNDU7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGlmICh0aGlzLm9wZW5pbmdTdGVwID09PSAyKSB7XG4gICAgICB0aGlzLm9wZW5pbmdTdGVwID0gMztcbiAgICAgIHRoaXMubGF1bmNoVGFyZ2V0KCdwaW5lYXBwbGUnLCAnYm90dG9tJywgMC4yOCk7XG4gICAgICB0aGlzLmxhdW5jaFRhcmdldCgnYmFuYW5hX2J1bmNoJywgJ2JvdHRvbScsIDAuNTQpO1xuICAgICAgdGhpcy5sYXVuY2hUYXJnZXQoJ2JhbWJvbycsICdyaWdodCcsIDAuNzIpO1xuICAgICAgdGhpcy5zcGF3blRpbWVyID0gMS41O1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEZpbmFsIDEwIHNlY29uZHM6IFx1MzAwRVx1NTkyN1x1NEU3MVx1ODIxRVx1MzAwRiBcdTIwMTQgbWFzc2l2ZSBmcnVpdCBzdG9ybSwgMnggc2NvcmUsIHplcm8gaGF6YXJkcyFcbiAgICBpZiAodGhpcy5mcmVuenlBY3RpdmUpIHtcbiAgICAgIGNvbnN0IGNvdW50ID0gTWF0aC5yYW5kb20oKSA8IDAuNSA/IDQgOiA1O1xuICAgICAgY29uc3QgZWRnZXM6IEFycmF5PCdib3R0b20nIHwgJ2xlZnQnIHwgJ3JpZ2h0Jz4gPSBbJ2JvdHRvbScsICdsZWZ0JywgJ3JpZ2h0J107XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgICAgY29uc3Qga2luZCA9XG4gICAgICAgICAgaSA9PT0gMFxuICAgICAgICAgICAgPyBNYXRoLnJhbmRvbSgpIDwgMC41XG4gICAgICAgICAgICAgID8gJ3BpbmVhcHBsZSdcbiAgICAgICAgICAgICAgOiAnYmFuYW5hX2J1bmNoJ1xuICAgICAgICAgICAgOiBGUlVJVF9LSU5EU1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBGUlVJVF9LSU5EUy5sZW5ndGgpXTtcbiAgICAgICAgY29uc3QgZWRnZSA9IGVkZ2VzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGVkZ2VzLmxlbmd0aCldO1xuICAgICAgICBjb25zdCBsYW5lID0gKGkgKyAwLjUpIC8gY291bnQ7XG4gICAgICAgIHRoaXMubGF1bmNoVGFyZ2V0KGtpbmQsIGVkZ2UsIGxhbmUpO1xuICAgICAgfVxuICAgICAgdGhpcy5zcGF3blRpbWVyID0gcmFuZFJhbmdlKDAuNTgsIDAuNzgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFByb2dyZXNzaXZlIHBhY2luZyBmcm9tIGVsYXBzZWQgNXMgLT4gNTBzXG4gICAgY29uc3QgcHJvZ3Jlc3MgPSBjbGFtcCgodGhpcy5lbGFwc2VkUGxheVRpbWUgLSA1KSAvIDQ1LCAwLCAxKTtcbiAgICBjb25zdCBtaW5Db3VudCA9IHByb2dyZXNzIDwgMC4zNSA/IDIgOiBwcm9ncmVzcyA8IDAuNzIgPyAzIDogNDtcbiAgICBjb25zdCBtYXhDb3VudCA9IHByb2dyZXNzIDwgMC4zNSA/IDMgOiBwcm9ncmVzcyA8IDAuNzIgPyA0IDogNTtcbiAgICBjb25zdCB0b3RhbENvdW50ID0gbWluQ291bnQgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAobWF4Q291bnQgLSBtaW5Db3VudCArIDEpKTtcblxuICAgIC8vIERlY2lkZSBoYXphcmRzIChub25lIGluIGVhcmx5IHNhZmUgcGhhc2UgPCA3cywgZ3JhZHVhbCByYW1wIGFmdGVyKVxuICAgIGxldCBoYXphcmRDb3VudCA9IDA7XG4gICAgaWYgKHRoaXMuZWxhcHNlZFBsYXlUaW1lID4gNykge1xuICAgICAgY29uc3QgaGF6YXJkQ2hhbmNlID0gMC4xOCArIHByb2dyZXNzICogMC4yNjtcbiAgICAgIGlmIChNYXRoLnJhbmRvbSgpIDwgaGF6YXJkQ2hhbmNlKSB7XG4gICAgICAgIGhhemFyZENvdW50ID0gMTtcbiAgICAgICAgaWYgKHByb2dyZXNzID4gMC42NSAmJiB0b3RhbENvdW50ID49IDQgJiYgTWF0aC5yYW5kb20oKSA8IDAuMjUpIHtcbiAgICAgICAgICBoYXphcmRDb3VudCA9IDI7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBmcnVpdENvdW50ID0gTWF0aC5tYXgoMiwgdG90YWxDb3VudCAtIGhhemFyZENvdW50KTtcbiAgICBjb25zdCBraW5kczogVGFyZ2V0S2luZFtdID0gW107XG5cbiAgICAvLyBFbnN1cmUgcGluZWFwcGxlICYgYmFuYW5hIGJ1bmNoIGtlZXAgYXBwZWFyaW5nIGZyZXF1ZW50bHkhXG4gICAgdGhpcy53YXZlc1NpbmNlU2lnbmF0dXJlICs9IDE7XG4gICAgbGV0IGhhc1NpZ25hdHVyZSA9IGZhbHNlO1xuICAgIGlmICh0aGlzLndhdmVzU2luY2VTaWduYXR1cmUgPj0gMiB8fCBNYXRoLnJhbmRvbSgpIDwgMC41NSkge1xuICAgICAga2luZHMucHVzaChNYXRoLnJhbmRvbSgpIDwgMC41ID8gJ3BpbmVhcHBsZScgOiAnYmFuYW5hX2J1bmNoJyk7XG4gICAgICBoYXNTaWduYXR1cmUgPSB0cnVlO1xuICAgICAgdGhpcy53YXZlc1NpbmNlU2lnbmF0dXJlID0gMDtcbiAgICB9XG5cbiAgICB3aGlsZSAoa2luZHMubGVuZ3RoIDwgZnJ1aXRDb3VudCkge1xuICAgICAgY29uc3QgayA9IHRoaXMucGlja1dlaWdodGVkRnJ1aXQoKTtcbiAgICAgIGlmIChrID09PSAncGluZWFwcGxlJyB8fCBrID09PSAnYmFuYW5hX2J1bmNoJykgaGFzU2lnbmF0dXJlID0gdHJ1ZTtcbiAgICAgIGtpbmRzLnB1c2goayk7XG4gICAgfVxuICAgIGlmIChoYXNTaWduYXR1cmUpIHRoaXMud2F2ZXNTaW5jZVNpZ25hdHVyZSA9IDA7XG5cbiAgICBmb3IgKGxldCBoID0gMDsgaCA8IGhhemFyZENvdW50OyBoKyspIHtcbiAgICAgIGtpbmRzLnB1c2goSEFaQVJEX0tJTkRTW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIEhBWkFSRF9LSU5EUy5sZW5ndGgpXSk7XG4gICAgfVxuXG4gICAgLy8gU2h1ZmZsZSBsYXVuY2ggb3JkZXJcbiAgICBmb3IgKGxldCBpID0ga2luZHMubGVuZ3RoIC0gMTsgaSA+IDA7IGktLSkge1xuICAgICAgY29uc3QgaiA9IE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIChpICsgMSkpO1xuICAgICAgY29uc3QgdG1wID0ga2luZHNbaV07XG4gICAgICBraW5kc1tpXSA9IGtpbmRzW2pdO1xuICAgICAga2luZHNbal0gPSB0bXA7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBraW5kcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgbGFuZSA9IChpICsgMC41KSAvIGtpbmRzLmxlbmd0aDtcbiAgICAgIGNvbnN0IHJvbGwgPSBNYXRoLnJhbmRvbSgpO1xuICAgICAgY29uc3QgZWRnZTogJ2JvdHRvbScgfCAnbGVmdCcgfCAncmlnaHQnID1cbiAgICAgICAgcm9sbCA8IDAuNTggPyAnYm90dG9tJyA6IHJvbGwgPCAwLjc5ID8gJ2xlZnQnIDogJ3JpZ2h0JztcbiAgICAgIHRoaXMubGF1bmNoVGFyZ2V0KGtpbmRzW2ldLCBlZGdlLCBsYW5lKTtcbiAgICB9XG5cbiAgICB0aGlzLnNwYXduVGltZXIgPSByYW5kUmFuZ2UoMS41MiAtIHByb2dyZXNzICogMC41MiwgMS44NSAtIHByb2dyZXNzICogMC41NSk7XG4gIH1cblxuICBwcml2YXRlIHBpY2tXZWlnaHRlZEZydWl0KCk6IFRhcmdldEtpbmQge1xuICAgIGNvbnN0IHIgPSBNYXRoLnJhbmRvbSgpO1xuICAgIGlmIChyIDwgMC4yMikgcmV0dXJuICdwaW5lYXBwbGUnO1xuICAgIGlmIChyIDwgMC40NCkgcmV0dXJuICdiYW5hbmFfYnVuY2gnO1xuICAgIGlmIChyIDwgMC41OSkgcmV0dXJuICd3YXRlcm1lbG9uJztcbiAgICBpZiAociA8IDAuNzQpIHJldHVybiAnYXBwbGUnO1xuICAgIGlmIChyIDwgMC44NykgcmV0dXJuICdiYW1ib28nO1xuICAgIHJldHVybiAnbWFraXdhcmEnO1xuICB9XG5cbiAgcHJpdmF0ZSBsYXVuY2hUYXJnZXQoa2luZDogVGFyZ2V0S2luZCwgZWRnZTogJ2JvdHRvbScgfCAnbGVmdCcgfCAncmlnaHQnLCBsYW5lUmF0aW86IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGNmZyA9IFRBUkdFVF9DT05GSUdTW2tpbmRdO1xuICAgIGxldCB4ID0gMDtcbiAgICBsZXQgeSA9IDA7XG4gICAgbGV0IHZ4ID0gMDtcbiAgICBsZXQgdnkgPSAwO1xuXG4gICAgaWYgKGVkZ2UgPT09ICdib3R0b20nKSB7XG4gICAgICB4ID0gY2xhbXAoNzAgKyBsYW5lUmF0aW8gKiAoTE9HSUNBTF9XSURUSCAtIDE0MCkgKyByYW5kUmFuZ2UoLTMyLCAzMiksIDY4LCBMT0dJQ0FMX1dJRFRIIC0gNjgpO1xuICAgICAgeSA9IExPR0lDQUxfSEVJR0hUICsgNzU7XG4gICAgICAvLyBBaW0gcGVhayBhcm91bmQgeSA9IDE2NS4uMzQwIGluc2lkZSB0aGUgc2NyZWVuXG4gICAgICBjb25zdCBwZWFrWSA9IHJhbmRSYW5nZSgxNzAsIDM0MCk7XG4gICAgICBjb25zdCByaXNlID0geSAtIHBlYWtZO1xuICAgICAgdnkgPSAtTWF0aC5zcXJ0KDIgKiBHUkFWSVRZICogcmlzZSk7XG4gICAgICBjb25zdCB0YXJnZXRQZWFrWCA9IHJhbmRSYW5nZSgxMTUsIExPR0lDQUxfV0lEVEggLSAxMTUpO1xuICAgICAgY29uc3QgdGltZVRvUGVhayA9IC12eSAvIEdSQVZJVFk7XG4gICAgICB2eCA9IGNsYW1wKCh0YXJnZXRQZWFrWCAtIHgpIC8gdGltZVRvUGVhaywgLTIzMCwgMjMwKTtcbiAgICB9IGVsc2UgaWYgKGVkZ2UgPT09ICdsZWZ0Jykge1xuICAgICAgeCA9IC02NTtcbiAgICAgIHkgPSByYW5kUmFuZ2UoTE9HSUNBTF9IRUlHSFQgKiAwLjQ2LCBMT0dJQ0FMX0hFSUdIVCAqIDAuNzQpO1xuICAgICAgY29uc3QgcGVha1kgPSByYW5kUmFuZ2UoMTc1LCBNYXRoLm1pbih5IC0gMTQwLCAzODApKTtcbiAgICAgIGNvbnN0IHJpc2UgPSBNYXRoLm1heCgxMjAsIHkgLSBwZWFrWSk7XG4gICAgICB2eSA9IC1NYXRoLnNxcnQoMiAqIEdSQVZJVFkgKiByaXNlKTtcbiAgICAgIHZ4ID0gcmFuZFJhbmdlKDIzMCwgMzU1KTtcbiAgICB9IGVsc2Uge1xuICAgICAgeCA9IExPR0lDQUxfV0lEVEggKyA2NTtcbiAgICAgIHkgPSByYW5kUmFuZ2UoTE9HSUNBTF9IRUlHSFQgKiAwLjQ2LCBMT0dJQ0FMX0hFSUdIVCAqIDAuNzQpO1xuICAgICAgY29uc3QgcGVha1kgPSByYW5kUmFuZ2UoMTc1LCBNYXRoLm1pbih5IC0gMTQwLCAzODApKTtcbiAgICAgIGNvbnN0IHJpc2UgPSBNYXRoLm1heCgxMjAsIHkgLSBwZWFrWSk7XG4gICAgICB2eSA9IC1NYXRoLnNxcnQoMiAqIEdSQVZJVFkgKiByaXNlKTtcbiAgICAgIHZ4ID0gLXJhbmRSYW5nZSgyMzAsIDM1NSk7XG4gICAgfVxuXG4gICAgdGhpcy50YXJnZXRzLnB1c2goe1xuICAgICAgaWQ6IHRoaXMubmV4dFRhcmdldElkKyssXG4gICAgICBraW5kLFxuICAgICAgeCxcbiAgICAgIHksXG4gICAgICB2eCxcbiAgICAgIHZ5LFxuICAgICAgcm90YXRpb246IHJhbmRSYW5nZSgtMC40LCAwLjQpLFxuICAgICAgdnI6IHJhbmRSYW5nZSgtMy40LCAzLjQpIHx8IDEuNixcbiAgICAgIGhpdFJhZGl1czogY2ZnLmhpdFJhZGl1cyxcbiAgICAgIGRyYXdXaWR0aDogY2ZnLmRyYXdXaWR0aCxcbiAgICAgIGRyYXdIZWlnaHQ6IGNmZy5kcmF3SGVpZ2h0LFxuICAgICAgc2xpY2VkOiBmYWxzZSxcbiAgICAgIHNwYXduVGltZTogdGhpcy5lbGFwc2VkUGxheVRpbWUsXG4gICAgfSk7XG4gIH1cblxuICAvKiogRGV0ZXJtaW5pc3RpYyB0ZXN0IGhlbHBlciB0byBzbGljZSBhbGwgYWN0aXZlIG5vbi1oYXphcmQgdGFyZ2V0cyAqL1xuICBwdWJsaWMgc2xhc2hBbGxBY3RpdmVGb3JUZXN0KCk6IG51bWJlciB7XG4gICAgbGV0IGNvdW50ID0gMDtcbiAgICBmb3IgKGNvbnN0IHQgb2YgdGhpcy50YXJnZXRzKSB7XG4gICAgICBpZiAoIXQuc2xpY2VkICYmICFUQVJHRVRfQ09ORklHU1t0LmtpbmRdLmlzSGF6YXJkKSB7XG4gICAgICAgIHRoaXMuc2xpY2VUYXJnZXQodCwgLU1hdGguUEkgLyA1KTtcbiAgICAgICAgY291bnQrKztcbiAgICAgIH1cbiAgICB9XG4gICAgdGhpcy5jYWxsYmFja3Mub25IdWREaXJ0eSgpO1xuICAgIHJldHVybiBjb3VudDtcbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbmNvbnN0IFNUT1JBR0VfS0VZID0gJ21pc29yYV9wYW5pY19zbGFzaF90b3A1X3YxJztcbmNvbnN0IE1BWF9SRUNPUkRTID0gNTtcblxuaW50ZXJmYWNlIFN0b3JlZExlYWRlcmJvYXJkIHtcbiAgc2NvcmVzOiBudW1iZXJbXTtcbn1cblxubGV0IG1lbW9yeUZhbGxiYWNrU2NvcmVzOiBudW1iZXJbXSA9IFtdO1xuXG5mdW5jdGlvbiBub3JtYWxpemVTY29yZXMocmF3OiB1bmtub3duKTogbnVtYmVyW10ge1xuICBpZiAoIUFycmF5LmlzQXJyYXkocmF3KSkgcmV0dXJuIFtdO1xuICByZXR1cm4gcmF3XG4gICAgLm1hcCgodikgPT4gKHR5cGVvZiB2ID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1heCgwLCBNYXRoLmZsb29yKHYpKSA6IC0xKSlcbiAgICAuZmlsdGVyKCh2KSA9PiB2ID49IDApXG4gICAgLnNvcnQoKGEsIGIpID0+IGIgLSBhKVxuICAgIC5zbGljZSgwLCBNQVhfUkVDT1JEUyk7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkVG9wU2NvcmVzKCk6IFByb21pc2U8bnVtYmVyW10+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCBzYXZlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTdG9yZWRMZWFkZXJib2FyZD4oU1RPUkFHRV9LRVksIHsgc2NvcmVzOiBbXSB9KTtcbiAgICBjb25zdCBwYXJzZWQgPSBub3JtYWxpemVTY29yZXMoc2F2ZWQ/LnNjb3Jlcyk7XG4gICAgaWYgKHBhcnNlZC5sZW5ndGggPiAwKSB7XG4gICAgICBtZW1vcnlGYWxsYmFja1Njb3JlcyA9IFsuLi5wYXJzZWRdO1xuICAgICAgcmV0dXJuIHBhcnNlZDtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIFBsYXRmb3JtIHN0b3JhZ2UgdW5hdmFpbGFibGU7IGZhbGwgYmFjayB0byBsb2NhbFN0b3JhZ2Ugb3IgbWVtb3J5XG4gIH1cblxuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IHdpbmRvdy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oU1RPUkFHRV9LRVkpO1xuICAgIGlmIChyYXcpIHtcbiAgICAgIGNvbnN0IHBhcnNlZCA9IG5vcm1hbGl6ZVNjb3JlcyhKU09OLnBhcnNlKHJhdykpO1xuICAgICAgaWYgKHBhcnNlZC5sZW5ndGggPiAwKSB7XG4gICAgICAgIG1lbW9yeUZhbGxiYWNrU2NvcmVzID0gWy4uLnBhcnNlZF07XG4gICAgICAgIHJldHVybiBwYXJzZWQ7XG4gICAgICB9XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBsb2NhbFN0b3JhZ2UgdW5hdmFpbGFibGUgKHByaXZhdGUgYnJvd3Npbmcgb3Igc2FuZGJveGVkIGlmcmFtZSlcbiAgfVxuXG4gIHJldHVybiBbLi4ubWVtb3J5RmFsbGJhY2tTY29yZXNdO1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gcmVjb3JkU2NvcmUobmV3U2NvcmU6IG51bWJlcik6IFByb21pc2U8eyB0b3BTY29yZXM6IG51bWJlcltdOyBpc05ld0Jlc3Q6IGJvb2xlYW4gfT4ge1xuICBjb25zdCBjbGVhblNjb3JlID0gTWF0aC5tYXgoMCwgTWF0aC5mbG9vcihOdW1iZXIuaXNGaW5pdGUobmV3U2NvcmUpID8gbmV3U2NvcmUgOiAwKSk7XG4gIGNvbnN0IGN1cnJlbnQgPSBhd2FpdCBsb2FkVG9wU2NvcmVzKCk7XG4gIGNvbnN0IHByZXZCZXN0ID0gY3VycmVudC5sZW5ndGggPiAwID8gY3VycmVudFswXSA6IDA7XG4gIGNvbnN0IGlzTmV3QmVzdCA9IGNsZWFuU2NvcmUgPiBwcmV2QmVzdCAmJiBjbGVhblNjb3JlID4gMDtcblxuICBjb25zdCB1cGRhdGVkID0gWy4uLmN1cnJlbnQsIGNsZWFuU2NvcmVdXG4gICAgLnNvcnQoKGEsIGIpID0+IGIgLSBhKVxuICAgIC5zbGljZSgwLCBNQVhfUkVDT1JEUyk7XG5cbiAgbWVtb3J5RmFsbGJhY2tTY29yZXMgPSBbLi4udXBkYXRlZF07XG5cbiAgdHJ5IHtcbiAgICBhd2FpdCBzYXZlU3RhdGU8U3RvcmVkTGVhZGVyYm9hcmQ+KFNUT1JBR0VfS0VZLCB7IHNjb3JlczogdXBkYXRlZCB9KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIHN0b3JhZ2Ugd3JpdGUgZmFpbHVyZVxuICB9XG5cbiAgdHJ5IHtcbiAgICB3aW5kb3cubG9jYWxTdG9yYWdlPy5zZXRJdGVtKFNUT1JBR0VfS0VZLCBKU09OLnN0cmluZ2lmeSh1cGRhdGVkKSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBsb2NhbFN0b3JhZ2UgZmFpbHVyZVxuICB9XG5cbiAgcmV0dXJuIHsgdG9wU2NvcmVzOiB1cGRhdGVkLCBpc05ld0Jlc3QgfTtcbn1cbiIsICJpbXBvcnQgeyBsb2FkQWxsQXNzZXRzIH0gZnJvbSAnLi9hc3NldHMnO1xuaW1wb3J0IHsgR2FtZVJlbmRlcmVyIH0gZnJvbSAnLi9yZW5kZXJlcic7XG5pbXBvcnQgeyBHYW1lU2ltdWxhdGlvbiB9IGZyb20gJy4vc2ltdWxhdGlvbic7XG5pbXBvcnQgeyBsb2FkVG9wU2NvcmVzLCByZWNvcmRTY29yZSB9IGZyb20gJy4vc3RvcmFnZSc7XG5pbXBvcnQgeyBMT0dJQ0FMX0hFSUdIVCwgTE9HSUNBTF9XSURUSCB9IGZyb20gJy4vdHlwZXMnO1xuXG5mdW5jdGlvbiBnZXRFbDxUIGV4dGVuZHMgSFRNTEVsZW1lbnQ+KGlkOiBzdHJpbmcpOiBUIHtcbiAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gIGlmICghZWwpIHRocm93IG5ldyBFcnJvcihgTWlzc2luZyByZXF1aXJlZCBlbGVtZW50ICMke2lkfWApO1xuICByZXR1cm4gZWwgYXMgVDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gYm9vdHN0cmFwKCk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBjYW52YXMgPSBnZXRFbDxIVE1MQ2FudmFzRWxlbWVudD4oJ2dhbWUtY2FudmFzJyk7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICBpZiAoIWN0eCkgdGhyb3cgbmV3IEVycm9yKCcyRCBjYW52YXMgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuXG4gIC8vIFVJIGVsZW1lbnRzXG4gIGNvbnN0IHRpdGxlTGF5ZXIgPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ3RpdGxlLWxheWVyJyk7XG4gIGNvbnN0IGh1ZExheWVyID0gZ2V0RWw8SFRNTERpdkVsZW1lbnQ+KCdodWQtbGF5ZXInKTtcbiAgY29uc3QgcmVzdWx0TGF5ZXIgPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ3Jlc3VsdC1sYXllcicpO1xuICBjb25zdCBob3d0b01vZGFsID0gZ2V0RWw8SFRNTERpdkVsZW1lbnQ+KCdob3d0by1tb2RhbCcpO1xuICBjb25zdCBwYXVzZU1vZGFsID0gZ2V0RWw8SFRNTERpdkVsZW1lbnQ+KCdwYXVzZS1tb2RhbCcpO1xuXG4gIGNvbnN0IGJ0blN0YXJ0ID0gZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tc3RhcnQnKTtcbiAgY29uc3QgYnRuSG93dG8gPSBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1ob3d0bycpO1xuICBjb25zdCBidG5Ib3d0b0Nsb3NlID0gZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4taG93dG8tY2xvc2UnKTtcbiAgY29uc3QgYnRuUGF1c2UgPSBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1wYXVzZScpO1xuICBjb25zdCBidG5SZXN1bWUgPSBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1yZXN1bWUnKTtcbiAgY29uc3QgYnRuUGF1c2VSZXRyeSA9IGdldEVsPEhUTUxCdXR0b25FbGVtZW50PignYnRuLXBhdXNlLXJldHJ5Jyk7XG4gIGNvbnN0IGJ0blBhdXNlVGl0bGUgPSBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1wYXVzZS10aXRsZScpO1xuICBjb25zdCBidG5SZXRyeSA9IGdldEVsPEhUTUxCdXR0b25FbGVtZW50PignYnRuLXJldHJ5Jyk7XG4gIGNvbnN0IGJ0blRvVGl0bGUgPSBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi10by10aXRsZScpO1xuXG4gIGNvbnN0IHJhbmtpbmdMaXN0ID0gZ2V0RWw8SFRNTE9MaXN0RWxlbWVudD4oJ3JhbmtpbmctbGlzdCcpO1xuICBjb25zdCByYW5raW5nQmVzdExhYmVsID0gZ2V0RWw8SFRNTFNwYW5FbGVtZW50PigncmFua2luZy1iZXN0LWxhYmVsJyk7XG5cbiAgY29uc3QgaHVkVGltZXJCb3ggPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ2h1ZC10aW1lci1ib3gnKTtcbiAgY29uc3QgaHVkVGltZXJWYWwgPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ2h1ZC10aW1lci12YWwnKTtcbiAgY29uc3QgaHVkU2NvcmVWYWwgPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ2h1ZC1zY29yZS12YWwnKTtcbiAgY29uc3QgaHVkRnJlbnp5UGlsbCA9IGdldEVsPEhUTUxEaXZFbGVtZW50PignaHVkLWZyZW56eS1waWxsJyk7XG4gIGNvbnN0IGh1ZENvbWJvQmFkZ2UgPSBnZXRFbDxIVE1MRGl2RWxlbWVudD4oJ2h1ZC1jb21iby1iYWRnZScpO1xuXG4gIGNvbnN0IHJlc1Njb3JlID0gZ2V0RWw8SFRNTFNwYW5FbGVtZW50PigncmVzLXNjb3JlJyk7XG4gIGNvbnN0IHJlc1NsaWNlZCA9IGdldEVsPEhUTUxEaXZFbGVtZW50PigncmVzLXNsaWNlZCcpO1xuICBjb25zdCByZXNNYXhDb21ibyA9IGdldEVsPEhUTUxEaXZFbGVtZW50PigncmVzLW1heC1jb21ibycpO1xuICBjb25zdCByZXNCZXN0ID0gZ2V0RWw8SFRNTERpdkVsZW1lbnQ+KCdyZXMtYmVzdCcpO1xuICBjb25zdCByZXNOZXdCZXN0ID0gZ2V0RWw8SFRNTFNwYW5FbGVtZW50PigncmVzdWx0LW5ldy1iZXN0Jyk7XG5cbiAgLy8gSGlnaC1EUEkgbG9naWNhbCA1NDB4OTYwIGNhbnZhcyBzZXR1cFxuICBmdW5jdGlvbiByZXNpemVDYW52YXMoKTogdm9pZCB7XG4gICAgY29uc3QgZHByID0gTWF0aC5taW4od2luZG93LmRldmljZVBpeGVsUmF0aW8gfHwgMSwgMik7XG4gICAgY2FudmFzLndpZHRoID0gTWF0aC5yb3VuZChMT0dJQ0FMX1dJRFRIICogZHByKTtcbiAgICBjYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZChMT0dJQ0FMX0hFSUdIVCAqIGRwcik7XG4gICAgY3R4IS5zZXRUcmFuc2Zvcm0oZHByLCAwLCAwLCBkcHIsIDAsIDApO1xuICB9XG4gIHJlc2l6ZUNhbnZhcygpO1xuICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncmVzaXplJywgcmVzaXplQ2FudmFzKTtcblxuICAvLyBJbml0aWFsaXplIHNpbXVsYXRpb24gJiByZW5kZXJlciAoc3RyaWN0bHkgU0lMRU5UIC8gXHU3MTIxXHU5N0YzIFx1MjAxNCBubyBhdWRpbyBpbml0aWFsaXplZClcbiAgY29uc3Qgc2ltID0gbmV3IEdhbWVTaW11bGF0aW9uKHtcbiAgICBvblJvdW5kRmluaXNoZWQ6ICgpID0+IHtcbiAgICAgIHZvaWQgaGFuZGxlUm91bmRGaW5pc2hlZCgpO1xuICAgIH0sXG4gICAgb25IdWREaXJ0eTogKCkgPT4ge1xuICAgICAgc3luY0h1ZCgpO1xuICAgIH0sXG4gIH0pO1xuXG4gIGNvbnN0IHJlbmRlcmVyID0gbmV3IEdhbWVSZW5kZXJlcihjdHgsIHtcbiAgICBkb2pvQmc6IG51bGwsXG4gICAgbWlzb3JhOiBudWxsLFxuICAgIGJhbmFuYVNpbmdsZTogbnVsbCxcbiAgICB0YXJnZXRzOiB7XG4gICAgICBwaW5lYXBwbGU6IG51bGwsXG4gICAgICBiYW5hbmFfYnVuY2g6IG51bGwsXG4gICAgICB3YXRlcm1lbG9uOiBudWxsLFxuICAgICAgYXBwbGU6IG51bGwsXG4gICAgICBiYW1ib286IG51bGwsXG4gICAgICBtYWtpd2FyYTogbnVsbCxcbiAgICAgIGJvbWI6IG51bGwsXG4gICAgICBvbWFtb3JpOiBudWxsLFxuICAgIH0sXG4gIH0pO1xuXG4gIGZ1bmN0aW9uIHJlbmRlclRvcFNjb3JlcygpOiB2b2lkIHtcbiAgICByYW5raW5nTGlzdC5pbm5lckhUTUwgPSAnJztcbiAgICBjb25zdCBzY29yZXMgPSBzaW0udG9wU2NvcmVzO1xuICAgIGNvbnN0IGJlc3QgPSBzY29yZXMubGVuZ3RoID4gMCA/IHNjb3Jlc1swXSA6IDA7XG4gICAgc2ltLmJlc3RTY29yZSA9IGJlc3Q7XG4gICAgcmFua2luZ0Jlc3RMYWJlbC50ZXh0Q29udGVudCA9IGBcdTY3MDBcdTlBRDggJHtiZXN0LnRvTG9jYWxlU3RyaW5nKCl9XHU3MEI5YDtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBsaSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2xpJyk7XG4gICAgICBsaS5jbGFzc05hbWUgPSBgcmFua2luZy1pdGVtJHtpID09PSAwID8gJyB0b3AxJyA6ICcnfWA7XG4gICAgICBjb25zdCByYW5rID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICByYW5rLmNsYXNzTmFtZSA9ICdyYW5raW5nLXJhbmsnO1xuICAgICAgcmFuay50ZXh0Q29udGVudCA9IGAke2kgKyAxfVx1NEY0RGA7XG5cbiAgICAgIGNvbnN0IHZhbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgdmFsLmNsYXNzTmFtZSA9ICdyYW5raW5nLXNjb3JlJztcbiAgICAgIHZhbC50ZXh0Q29udGVudCA9IGkgPCBzY29yZXMubGVuZ3RoID8gYCR7c2NvcmVzW2ldLnRvTG9jYWxlU3RyaW5nKCl9YCA6ICctLS0nO1xuXG4gICAgICBsaS5hcHBlbmRDaGlsZChyYW5rKTtcbiAgICAgIGxpLmFwcGVuZENoaWxkKHZhbCk7XG4gICAgICByYW5raW5nTGlzdC5hcHBlbmRDaGlsZChsaSk7XG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3luY092ZXJsYXlzKCk6IHZvaWQge1xuICAgIHRpdGxlTGF5ZXIuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc2ltLnNjcmVlbiAhPT0gJ3RpdGxlJyk7XG4gICAgaHVkTGF5ZXIuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgc2ltLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKTtcbiAgICByZXN1bHRMYXllci5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBzaW0uc2NyZWVuICE9PSAnZ2FtZW92ZXInKTtcbiAgICBwYXVzZU1vZGFsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICEoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHNpbS5zdWJTdGF0ZSA9PT0gJ3BhdXNlZCcpKTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNIdWQoKTogdm9pZCB7XG4gICAgaHVkVGltZXJWYWwudGV4dENvbnRlbnQgPSBzaW0udGltZUxlZnQudG9GaXhlZCgxKTtcbiAgICBodWRTY29yZVZhbC50ZXh0Q29udGVudCA9IHNpbS5zY29yZS50b0xvY2FsZVN0cmluZygpO1xuICAgIGh1ZFRpbWVyQm94LmNsYXNzTGlzdC50b2dnbGUoJ2ZyZW56eScsIHNpbS5mcmVuenlBY3RpdmUpO1xuICAgIGh1ZEZyZW56eVBpbGwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIXNpbS5mcmVuenlBY3RpdmUpO1xuXG4gICAgaWYgKHNpbS5jb21ibyA+PSAyKSB7XG4gICAgICBodWRDb21ib0JhZGdlLnRleHRDb250ZW50ID0gYCR7c2ltLmNvbWJvfVx1OTAyM1x1NjVBQ2A7XG4gICAgICBodWRDb21ib0JhZGdlLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICBodWRDb21ib0JhZGdlLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGhhbmRsZVJvdW5kRmluaXNoZWQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgeyB0b3BTY29yZXMsIGlzTmV3QmVzdCB9ID0gYXdhaXQgcmVjb3JkU2NvcmUoc2ltLnNjb3JlKTtcbiAgICBzaW0udG9wU2NvcmVzID0gdG9wU2NvcmVzO1xuICAgIHNpbS5iZXN0U2NvcmUgPSB0b3BTY29yZXMubGVuZ3RoID4gMCA/IHRvcFNjb3Jlc1swXSA6IHNpbS5zY29yZTtcbiAgICBzaW0uaXNOZXdCZXN0ID0gaXNOZXdCZXN0O1xuXG4gICAgcmVzU2NvcmUudGV4dENvbnRlbnQgPSBzaW0uc2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICByZXNTbGljZWQudGV4dENvbnRlbnQgPSBgJHtzaW0uc2xpY2VkQ291bnR9YDtcbiAgICByZXNNYXhDb21iby50ZXh0Q29udGVudCA9IGAke3NpbS5tYXhDb21ib31gO1xuICAgIHJlc0Jlc3QudGV4dENvbnRlbnQgPSBzaW0uYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCk7XG4gICAgcmVzTmV3QmVzdC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNOZXdCZXN0KTtcblxuICAgIHJlbmRlclRvcFNjb3JlcygpO1xuICAgIHN5bmNPdmVybGF5cygpO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRHYW1lKCk6IHZvaWQge1xuICAgIGhvd3RvTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgc2ltLnN0YXJ0TmV3Um91bmQoKTtcbiAgICBzeW5jSHVkKCk7XG4gICAgc3luY092ZXJsYXlzKCk7XG4gIH1cblxuICBmdW5jdGlvbiBvcGVuVGl0bGUoKTogdm9pZCB7XG4gICAgaG93dG9Nb2RhbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICBzaW0ucmV0dXJuVG9UaXRsZSgpO1xuICAgIHJlbmRlclRvcFNjb3JlcygpO1xuICAgIHN5bmNPdmVybGF5cygpO1xuICB9XG5cbiAgLy8gQnV0dG9uIHdpcmluZ1xuICBidG5TdGFydC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIHN0YXJ0R2FtZSk7XG4gIGJ0bkhvd3RvLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gaG93dG9Nb2RhbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKSk7XG4gIGJ0bkhvd3RvQ2xvc2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBob3d0b01vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpKTtcbiAgaG93dG9Nb2RhbC5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgaWYgKGUudGFyZ2V0ID09PSBob3d0b01vZGFsKSBob3d0b01vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICB9KTtcblxuICBidG5QYXVzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICBzaW0ucGF1c2UoKTtcbiAgICBzeW5jT3ZlcmxheXMoKTtcbiAgfSk7XG4gIGJ0blJlc3VtZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICBzaW0ucmVzdW1lKCk7XG4gICAgc3luY092ZXJsYXlzKCk7XG4gIH0pO1xuICBidG5QYXVzZVJldHJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgc3RhcnRHYW1lKTtcbiAgYnRuUGF1c2VUaXRsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIG9wZW5UaXRsZSk7XG5cbiAgYnRuUmV0cnkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCBzdGFydEdhbWUpO1xuICBidG5Ub1RpdGxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgb3BlblRpdGxlKTtcblxuICAvLyBLZXlib2FyZCBzaG9ydGN1dHM6IEVzY2FwZSBmb3IgcGF1c2UsIEVudGVyL1NwYWNlIHRvIHN0YXJ0IG9uIHRpdGxlXG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnICYmIHNpbS5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgaWYgKHNpbS5zdWJTdGF0ZSA9PT0gJ3BhdXNlZCcpIHtcbiAgICAgICAgc2ltLnJlc3VtZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgc2ltLnBhdXNlKCk7XG4gICAgICB9XG4gICAgICBzeW5jT3ZlcmxheXMoKTtcbiAgICB9IGVsc2UgaWYgKFxuICAgICAgKGUua2V5ID09PSAnRW50ZXInIHx8IGUua2V5ID09PSAnICcpICYmXG4gICAgICBzaW0uc2NyZWVuID09PSAndGl0bGUnICYmXG4gICAgICBob3d0b01vZGFsLmNsYXNzTGlzdC5jb250YWlucygnaGlkZGVuJylcbiAgICApIHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIHN0YXJ0R2FtZSgpO1xuICAgIH1cbiAgfSk7XG5cbiAgLy8gQ29vcmRpbmF0ZS1zY2FsZWQgUG9pbnRlciBJbnB1dCAoc3VwcG9ydHMgYm90aCBmaW5nZXIgc3dpcGUgJiBtb3VzZSBwcmVzcy1hbmQtZHJhZylcbiAgbGV0IGFjdGl2ZVBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIGxldCBsYXN0WCA9IDA7XG4gIGxldCBsYXN0WSA9IDA7XG5cbiAgZnVuY3Rpb24gY2xpZW50VG9Mb2dpY2FsKGNsaWVudFg6IG51bWJlciwgY2xpZW50WTogbnVtYmVyKTogeyB4OiBudW1iZXI7IHk6IG51bWJlciB9IHtcbiAgICBjb25zdCByZWN0ID0gY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHNjYWxlWCA9IExPR0lDQUxfV0lEVEggLyBNYXRoLm1heCgxLCByZWN0LndpZHRoKTtcbiAgICBjb25zdCBzY2FsZVkgPSBMT0dJQ0FMX0hFSUdIVCAvIE1hdGgubWF4KDEsIHJlY3QuaGVpZ2h0KTtcbiAgICByZXR1cm4ge1xuICAgICAgeDogKGNsaWVudFggLSByZWN0LmxlZnQpICogc2NhbGVYLFxuICAgICAgeTogKGNsaWVudFkgLSByZWN0LnRvcCkgKiBzY2FsZVksXG4gICAgfTtcbiAgfVxuXG4gIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgaWYgKHNpbS5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCBzaW0uc3ViU3RhdGUgPT09ICdwYXVzZWQnKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGFjdGl2ZVBvaW50ZXJJZCA9IGUucG9pbnRlcklkO1xuICAgIHRyeSB7XG4gICAgICBjYW52YXMuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIGlmIHBvaW50ZXIgY2FwdHVyZSBpcyB1bnN1cHBvcnRlZFxuICAgIH1cbiAgICBjb25zdCBwdCA9IGNsaWVudFRvTG9naWNhbChlLmNsaWVudFgsIGUuY2xpZW50WSk7XG4gICAgbGFzdFggPSBwdC54O1xuICAgIGxhc3RZID0gcHQueTtcbiAgICBzaW0uYmVnaW5TdHJva2UocHQueCwgcHQueSk7XG4gIH0pO1xuXG4gIGNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgaWYgKGFjdGl2ZVBvaW50ZXJJZCA9PT0gbnVsbCB8fCBlLnBvaW50ZXJJZCAhPT0gYWN0aXZlUG9pbnRlcklkKSByZXR1cm47XG4gICAgaWYgKHNpbS5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCBzaW0uc3ViU3RhdGUgPT09ICdwYXVzZWQnKSByZXR1cm47XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgLy8gVXNlIGNvYWxlc2NlZCBldmVudHMgd2hlbiBhdmFpbGFibGUgZm9yIHVsdHJhLXNtb290aCBmYXN0IHN3aXBlc1xuICAgIGNvbnN0IGV2ZW50cyA9IHR5cGVvZiBlLmdldENvYWxlc2NlZEV2ZW50cyA9PT0gJ2Z1bmN0aW9uJyA/IGUuZ2V0Q29hbGVzY2VkRXZlbnRzKCkgOiBbZV07XG4gICAgY29uc3QgbGlzdCA9IGV2ZW50cy5sZW5ndGggPiAwID8gZXZlbnRzIDogW2VdO1xuICAgIGZvciAoY29uc3QgZXYgb2YgbGlzdCkge1xuICAgICAgY29uc3QgcHQgPSBjbGllbnRUb0xvZ2ljYWwoZXYuY2xpZW50WCwgZXYuY2xpZW50WSk7XG4gICAgICBzaW0uaGFuZGxlU3dpcGVTZWdtZW50KGxhc3RYLCBsYXN0WSwgcHQueCwgcHQueSk7XG4gICAgICBsYXN0WCA9IHB0Lng7XG4gICAgICBsYXN0WSA9IHB0Lnk7XG4gICAgfVxuICB9KTtcblxuICBmdW5jdGlvbiBmaW5pc2hQb2ludGVyKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQge1xuICAgIGlmIChhY3RpdmVQb2ludGVySWQgPT09IG51bGwgfHwgZS5wb2ludGVySWQgIT09IGFjdGl2ZVBvaW50ZXJJZCkgcmV0dXJuO1xuICAgIGFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgc2ltLmVuZFN0cm9rZSgpO1xuICB9XG5cbiAgY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGZpbmlzaFBvaW50ZXIpO1xuICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIGZpbmlzaFBvaW50ZXIpO1xuICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignbG9zdHBvaW50ZXJjYXB0dXJlJywgKCkgPT4ge1xuICAgIGFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgc2ltLmVuZFN0cm9rZSgpO1xuICB9KTtcblxuICAvLyBMb2FkIGluaXRpYWwgc2NvcmVzICYgdmlzdWFsIGFzc2V0cyBpbiBwYXJhbGxlbFxuICBjb25zdCBbbG9hZGVkU2NvcmVzLCBsb2FkZWRBc3NldHNdID0gYXdhaXQgUHJvbWlzZS5hbGwoW2xvYWRUb3BTY29yZXMoKSwgbG9hZEFsbEFzc2V0cygpXSk7XG4gIHNpbS50b3BTY29yZXMgPSBsb2FkZWRTY29yZXM7XG4gIHJlbmRlcmVyLnNldEFzc2V0cyhsb2FkZWRBc3NldHMpO1xuICByZW5kZXJUb3BTY29yZXMoKTtcbiAgc3luY092ZXJsYXlzKCk7XG5cbiAgLy8gRXhwb3NlIGRldGVybWluaXN0aWMgd2luZG93LmdhbWUgaGFuZGxlXG4gIHdpbmRvdy5nYW1lID0ge1xuICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHNjcmVlbjogc2ltLnNjcmVlbixcbiAgICAgICAgc3ViU3RhdGU6IHNpbS5zdWJTdGF0ZSxcbiAgICAgICAgc2NvcmU6IHNpbS5zY29yZSxcbiAgICAgICAgbGl2ZXM6IDEsXG4gICAgICAgIHRpbWVMZWZ0OiBOdW1iZXIoc2ltLnRpbWVMZWZ0LnRvRml4ZWQoMikpLFxuICAgICAgICBjb3VudGRvd25MZWZ0OiBOdW1iZXIoc2ltLmNvdW50ZG93bkxlZnQudG9GaXhlZCgyKSksXG4gICAgICAgIGNvbWJvOiBzaW0uY29tYm8sXG4gICAgICAgIG1heENvbWJvOiBzaW0ubWF4Q29tYm8sXG4gICAgICAgIHNsaWNlZENvdW50OiBzaW0uc2xpY2VkQ291bnQsXG4gICAgICAgIGJlc3RTY29yZTogc2ltLmJlc3RTY29yZSxcbiAgICAgICAgZnJlbnp5QWN0aXZlOiBzaW0uZnJlbnp5QWN0aXZlLFxuICAgICAgICBjdXRJblRpbWVyOiBOdW1iZXIoc2ltLmN1dEluVGltZXIudG9GaXhlZCgyKSksXG4gICAgICAgIHRhcmdldHNDb3VudDogc2ltLnRhcmdldHMubGVuZ3RoLFxuICAgICAgICB0b3BTY29yZXM6IFsuLi5zaW0udG9wU2NvcmVzXSxcbiAgICAgICAgcGxheWVyOiB7IHg6IHNpbS5wb2ludGVyUG9zLngsIHk6IHNpbS5wb2ludGVyUG9zLnkgfSxcbiAgICAgIH07XG4gICAgfSxcbiAgICBzaW0oc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBjb25zdCBzdGVwID0gMSAvIDYwO1xuICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgLyBzdGVwKSk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgc2ltLnVwZGF0ZShzdGVwKTtcbiAgICAgIH1cbiAgICAgIHN5bmNIdWQoKTtcbiAgICAgIHN5bmNPdmVybGF5cygpO1xuICAgICAgcmVuZGVyZXIucmVuZGVyKHNpbSk7XG4gICAgfSxcbiAgICBwYXVzZSgpIHtcbiAgICAgIHNpbS5wYXVzZSgpO1xuICAgICAgc3luY092ZXJsYXlzKCk7XG4gICAgfSxcbiAgICByZXN1bWUoKSB7XG4gICAgICBzaW0ucmVzdW1lKCk7XG4gICAgICBzeW5jT3ZlcmxheXMoKTtcbiAgICB9LFxuICAgIHN0YXJ0R2FtZSxcbiAgICBzZXRUaW1lTGVmdEZvclRlc3Qoc2Vjb25kczogbnVtYmVyKSB7XG4gICAgICBzaW0udGltZUxlZnQgPSBzZWNvbmRzO1xuICAgICAgc3luY0h1ZCgpO1xuICAgIH0sXG4gICAgc2xhc2hBbGxBY3RpdmVGb3JUZXN0KCkge1xuICAgICAgcmV0dXJuIHNpbS5zbGFzaEFsbEFjdGl2ZUZvclRlc3QoKTtcbiAgICB9LFxuICB9O1xuXG4gIC8vIE1haW4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lIGxvb3BcbiAgbGV0IGxhc3RUaW1lc3RhbXAgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgbGV0IGh1ZFRpY2tBY2N1bSA9IDA7XG5cbiAgZnVuY3Rpb24gZnJhbWUobm93OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKE1hdGgubWF4KChub3cgLSBsYXN0VGltZXN0YW1wKSAvIDEwMDAsIDApLCAwLjA1KTtcbiAgICBsYXN0VGltZXN0YW1wID0gbm93O1xuXG4gICAgc2ltLnVwZGF0ZShkdCk7XG5cbiAgICBpZiAoc2ltLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHNpbS5zdWJTdGF0ZSA9PT0gJ2FjdGl2ZScpIHtcbiAgICAgIGh1ZFRpY2tBY2N1bSArPSBkdDtcbiAgICAgIGlmIChodWRUaWNrQWNjdW0gPj0gMC4wNSkge1xuICAgICAgICBodWRUaWNrQWNjdW0gPSAwO1xuICAgICAgICBzeW5jSHVkKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgcmVuZGVyZXIucmVuZGVyKHNpbSk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGZyYW1lKTtcbiAgfVxuXG4gIHJlcXVlc3RBbmltYXRpb25GcmFtZShmcmFtZSk7XG59XG5cbnZvaWQgYm9vdHN0cmFwKCk7XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQVNBLE1BQU0sY0FBYztBQUFBLElBQ2xCLFFBQVE7QUFBQSxJQUNSLFFBQVE7QUFBQSxJQUNSLGNBQWM7QUFBQSxJQUNkLFdBQVc7QUFBQSxJQUNYLGNBQWM7QUFBQSxJQUNkLFlBQVk7QUFBQSxJQUNaLE9BQU87QUFBQSxJQUNQLFFBQVE7QUFBQSxJQUNSLFVBQVU7QUFBQSxJQUNWLE1BQU07QUFBQSxJQUNOLFNBQVM7QUFBQSxFQUNYO0FBRUEsV0FBUyxVQUFVLEtBQStDO0FBQ2hFLFdBQU8sSUFBSSxRQUFRLENBQUMsWUFBWTtBQUM5QixZQUFNLE1BQU0sSUFBSSxNQUFNO0FBQ3RCLFVBQUksU0FBUyxNQUFNLFFBQVEsR0FBRztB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
