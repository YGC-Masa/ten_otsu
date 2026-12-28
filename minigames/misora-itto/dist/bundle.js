(() => {
  // src/characters.ts
  var ATLAS_COLS = 7;
  var ATLAS_ROWS = 2;
  var CHARACTERS = [
    // Row 0 (top row, left to right)
    {
      id: "aa_hina",
      name: "\u7DCB\u5948",
      col: 0,
      row: 0,
      waitMinMs: 1250,
      waitMaxMs: 2300,
      feintCounts: [0, 0, 0, 1],
      styleTag: "\u7D20\u76F4\u306A\u4E00\u592A\u5200",
      quote: "\u300C\u307E\u3063\u3059\u3050\u53C2\u308A\u307E\u3059\uFF01\u76EE\u3092\u96E2\u3055\u306A\u3044\u3067\u304F\u3060\u3055\u3044\u306D\u300D"
    },
    {
      id: "ab_ai",
      name: "\u85CD",
      col: 1,
      row: 0,
      waitMinMs: 1900,
      waitMaxMs: 2900,
      feintCounts: [1, 1, 0],
      styleTag: "\u9759\u304B\u306A\u63FA\u3055\u3076\u308A",
      quote: "\u300C\u6CE2\u7D0B\u306B\u60D1\u308F\u305A\u3001\u672C\u547D\u306E\u4E00\u6B69\u3060\u3051\u3092\u898B\u6975\u3081\u3066\u300D"
    },
    {
      id: "ac_midori",
      name: "\u7FE0",
      col: 2,
      row: 0,
      waitMinMs: 3200,
      waitMaxMs: 4600,
      feintCounts: [0, 1],
      styleTag: "\u3058\u3063\u304F\u308A\u9577\u5F85\u3061",
      quote: "\u300C\u7126\u308A\u306F\u7981\u7269\u3067\u3059\u3002\u547C\u5438\u3092\u6DF1\u304F\u6574\u3048\u3066\u2026\u2026\u300D"
    },
    {
      id: "ad_kogane",
      name: "\u3053\u304C\u306D",
      col: 3,
      row: 0,
      waitMinMs: 1350,
      waitMaxMs: 2050,
      feintCounts: [1, 2, 1],
      styleTag: "\u8EFD\u5FEB\u30D5\u30A7\u30A4\u30F3\u30C8",
      quote: "\u300C\u3075\u3075\u3063\u3001\u305D\u306E\u8DB3\u904B\u3073\u3001\u898B\u5207\u308C\u308B\u304B\u306A\uFF1F\u300D"
    },
    {
      id: "ae_kohaku",
      name: "\u7425\u73C0",
      col: 4,
      row: 0,
      waitMinMs: 480,
      waitMaxMs: 920,
      feintCounts: [0],
      styleTag: "\u96FB\u5149\u30FB\u901F\u653B",
      quote: "\u300C\u4E00\u77AC\u3067\u6C7A\u3081\u308B\u3088\uFF01\u69CB\u3048\u305F\u77AC\u9593\u304B\u3089\u6C17\u3092\u3064\u3051\u3066\uFF01\u300D"
    },
    {
      id: "af_manaka",
      name: "\u771F\u82B1",
      col: 5,
      row: 0,
      waitMinMs: 880,
      waitMaxMs: 1850,
      feintCounts: [0, 1],
      styleTag: "\u92ED\u3044\u5148\u624B",
      quote: "\u300C\u8FF7\u3046\u9593\u306F\u4E0E\u3048\u307E\u305B\u3093\u3002\u4E00\u6C17\u306B\u8E0F\u307F\u8FBC\u307F\u307E\u3059\u3088\u300D"
    },
    {
      id: "ag_yukino",
      name: "\u96EA\u4E43",
      col: 6,
      row: 0,
      waitMinMs: 2800,
      waitMaxMs: 4500,
      feintCounts: [2, 2, 1],
      styleTag: "\u51B7\u9759\u306A\u727D\u5236",
      quote: "\u300C\u96EA\u306E\u3088\u3046\u306B\u9759\u304B\u306B\u2026\u2026\u3051\u308C\u3069\u8A98\u3044\u306B\u306F\u6C17\u3092\u3064\u3051\u3066\u300D"
    },
    // Row 1 (bottom row, left to right)
    {
      id: "ah_misora",
      name: "\u7F8E\u7A7A",
      col: 0,
      row: 1,
      waitMinMs: 650,
      waitMaxMs: 4200,
      feintCounts: [0, 1, 2, 3],
      styleTag: "\u81EA\u5728\u30FB\u6642\u3005\u901F\u653B",
      quote: "\u300C\u7126\u3089\u305A\u3001\u8E0F\u307F\u8FBC\u307F\u306E\u9802\u70B9\u306E\u300E\uFF01\u300F\u3092\u3088\u304F\u898B\u3066\u304F\u3060\u3055\u3044\u306D\u300D",
      occasionalFastMs: 530,
      occasionalFastChance: 0.22
    },
    {
      id: "ai_yozora",
      name: "\u591C\u7A7A",
      col: 1,
      row: 1,
      waitMinMs: 3700,
      waitMaxMs: 5400,
      feintCounts: [0, 0, 1],
      styleTag: "\u9759\u5BC2\u306E\u6975\u307F",
      quote: "\u300C\u9577\u3044\u9759\u5BC2\u306B\u8010\u3048\u3089\u308C\u307E\u3059\u304B\u2026\u2026\uFF1F\u4ECA\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3088\u300D"
    },
    {
      id: "aj_momo",
      name: "\u6843",
      col: 2,
      row: 1,
      waitMinMs: 1900,
      waitMaxMs: 3050,
      feintCounts: [2, 3, 2],
      styleTag: "\u9023\u7D9A\u30D5\u30A7\u30A4\u30F3\u30C8",
      quote: "\u300C\u3048\u3044\u3063\u3001\u306A\u3093\u3061\u3083\u3063\u3066\uFF01\u672C\u7269\u306F\u3061\u3083\u3093\u3068\u898B\u3066\u306D\u300D"
    },
    {
      id: "ak_ayame",
      name: "\u5F69\u611B",
      col: 3,
      row: 1,
      waitMinMs: 2900,
      waitMaxMs: 4400,
      feintCounts: [1, 2],
      styleTag: "\u524D\u534A\u306B\u8A98\u3046",
      quote: "\u300C\u5148\u306B\u4ED5\u639B\u3051\u3066\u307F\u307E\u3059\u306D\u3002\u305D\u306E\u5F8C\u304C\u672C\u547D\u3067\u3059\u308F\u300D",
      lureEarly: true
    },
    {
      id: "al_satomi",
      name: "\u91CC\u7F8E",
      col: 4,
      row: 1,
      waitMinMs: 2100,
      waitMaxMs: 3500,
      feintCounts: [0],
      styleTag: "\u771F\u3063\u5411\u52DD\u8CA0",
      quote: "\u300C\u5C0F\u7D30\u5DE5\u306A\u3057\u3002\u6B63\u3005\u5802\u3005\u3001\u4E00\u592A\u5200\u3067\u53C2\u308A\u307E\u3057\u3087\u3046\u300D"
    },
    {
      id: "am_moe",
      name: "\u840C",
      col: 5,
      row: 1,
      waitMinMs: 1550,
      waitMaxMs: 3200,
      feintCounts: [1, 1, 2],
      styleTag: "\u5909\u5E7B\u306E\u8DB3\u904B\u3073",
      quote: "\u300C\u884C\u304D\u307E\u3059\u3088\u2026\u2026\u3042\u3001\u307E\u3060\u3067\u3057\u305F\uFF01\u3088\u304F\u898B\u3066\u304F\u3060\u3055\u3044\u306D\u300D"
    },
    {
      id: "an_chako",
      name: "\u30C1\u30E3\u30B3",
      col: 6,
      row: 1,
      waitMinMs: 2800,
      waitMaxMs: 4300,
      feintCounts: [3, 4, 5],
      styleTag: "\u6012\u6D9B\u306E\u30D5\u30A7\u30A4\u30F3\u30C8",
      quote: "\u300C\u30D5\u30A7\u30A4\u30F3\u30C8\u796D\u308A\u3060\u3088\uFF01\u8D64\u3044\u300E\uFF01\u300F\u304C\u51FA\u308B\u307E\u3067\u6211\u6162\u3057\u3066\u306D\uFF01\u300D"
    }
  ];
  var DEFAULT_CHARACTER = CHARACTERS.find((c) => c.id === "ah_misora") ?? CHARACTERS[7];
  function getCharacterById(id) {
    return CHARACTERS.find((c) => c.id === id) ?? DEFAULT_CHARACTER;
  }
  function pickRandomOpponents(count) {
    const pool = [...CHARACTERS];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i];
      pool[i] = pool[j];
      pool[j] = tmp;
    }
    return pool.slice(0, Math.min(count, pool.length));
  }

  // src/dojoRenderer.ts
  var LOGICAL_WIDTH = 540;
  var LOGICAL_HEIGHT = 960;
  var SERIF_FONT = '"Yu Mincho", "Hiragino Mincho ProN", "Noto Serif CJK JP", "Noto Serif JP", "MS PMincho", Georgia, serif';
  var DojoRenderer = class {
    canvas;
    ctx;
    atlasImg = null;
    atlasReady = false;
    bgCache = null;
    dustMotes = [];
    petals = [];
    floorPuffs = [];
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) {
        throw new Error("Canvas 2D context unavailable");
      }
      this.ctx = ctx;
      this.initDustMotes();
      this.resize();
      this.bakeStaticDojo();
    }
    setAtlasImage(img) {
      this.atlasImg = img;
      this.atlasReady = img.complete && img.naturalWidth > 0 && img.naturalHeight > 0;
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.round(LOGICAL_WIDTH * dpr);
      this.canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    spawnFootDust(intensity) {
      const count = intensity === "lunge" ? 12 : 6;
      const baseY = intensity === "lunge" ? 715 : 685;
      for (let i = 0; i < count; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const speed = (intensity === "lunge" ? 95 : 55) + Math.random() * 75;
        this.floorPuffs.push({
          x: LOGICAL_WIDTH / 2 + dir * (28 + Math.random() * 44),
          y: baseY + (Math.random() - 0.5) * 18,
          vx: dir * speed,
          vy: -12 - Math.random() * 28,
          r: (intensity === "lunge" ? 12 : 8) + Math.random() * 10,
          life: 0,
          maxLife: 0.32 + Math.random() * 0.22
        });
      }
    }
    spawnFeintPetals() {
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
          tint: "white"
        });
      }
    }
    spawnSlashPetals(isSuccess) {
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
          maxLife: 1 + Math.random() * 0.8,
          tint: isSuccess ? Math.random() < 0.25 ? "gold" : "white" : "blush"
        });
      }
    }
    clearPetals() {
      this.petals.length = 0;
      this.floorPuffs.length = 0;
    }
    updateParticles(dtSec) {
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
    render(state) {
      const ctx = this.ctx;
      ctx.save();
      if (state.slash.active && state.slash.elapsedMs < 220) {
        const decay = 1 - state.slash.elapsedMs / 220;
        const amp = (state.slash.isSuccess ? 9 : 6) * decay * decay;
        const sx = Math.sin(state.slash.elapsedMs * 0.28) * amp;
        const sy = Math.cos(state.slash.elapsedMs * 0.35) * amp * 0.7;
        ctx.translate(sx, sy);
      }
      if (this.bgCache) {
        ctx.drawImage(this.bgCache, 0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      } else {
        ctx.fillStyle = "#182236";
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      this.drawSunbeamsAndDust(ctx, state.timeSec, state.screen === "playing" && state.phase === "waiting");
      this.drawOpponent(ctx, state);
      this.drawFloorPuffs(ctx);
      if (state.screen === "playing" && (state.phase === "ready" || state.phase === "waiting")) {
        this.drawTensionVignette(ctx, state.phase === "waiting" ? 0.34 : 0.18);
      }
      if (state.screen === "playing" && state.feintVisual) {
        this.drawFeintVisual(ctx, state.feintVisual, state.opponent);
      }
      this.drawPetals(ctx);
      if (state.screen === "playing" && (state.phase === "ready" || state.phase === "waiting")) {
        this.drawStanceOverlay(ctx, state);
      }
      if (state.screen === "playing" && state.signalVisible && state.phase === "signal") {
        this.drawVermilionSignal(ctx, state.signalElapsedMs);
      }
      if (state.screen === "playing" && state.slash.active) {
        this.drawSlashAndStamp(ctx, state);
      }
      ctx.restore();
    }
    initDustMotes() {
      this.dustMotes = [];
      for (let i = 0; i < 28; i++) {
        this.dustMotes.push({
          x: Math.random() * LOGICAL_WIDTH,
          y: 80 + Math.random() * 560,
          r: 1 + Math.random() * 2.1,
          vx: 4 + Math.random() * 10,
          vy: -4 - Math.random() * 8,
          alpha: 0.16 + Math.random() * 0.32,
          phase: Math.random() * Math.PI * 2
        });
      }
    }
    bakeStaticDojo() {
      const off = document.createElement("canvas");
      off.width = LOGICAL_WIDTH;
      off.height = LOGICAL_HEIGHT;
      const ctx = off.getContext("2d");
      if (!ctx) return;
      const W = LOGICAL_WIDTH;
      const H = LOGICAL_HEIGHT;
      const floorY = 635;
      const wallGrad = ctx.createLinearGradient(0, 0, 0, floorY);
      wallGrad.addColorStop(0, "#131c2e");
      wallGrad.addColorStop(0.35, "#1d2940");
      wallGrad.addColorStop(1, "#273145");
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, W, floorY);
      const shojiTop = 104;
      const shojiBottom = floorY - 34;
      const drawShojiPanel = (x, y, w, h) => {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, "#fff7e6");
        g.addColorStop(0.45, "#f2e6cf");
        g.addColorStop(1, "#d7c8ae");
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        const rad = ctx.createRadialGradient(x + w * 0.5, y + h * 0.3, 10, x + w * 0.5, y + h * 0.4, w * 1.1);
        rad.addColorStop(0, "rgba(255, 250, 232, 0.72)");
        rad.addColorStop(1, "rgba(255, 240, 200, 0)");
        ctx.fillStyle = rad;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = "rgba(54, 42, 34, 0.55)";
        ctx.lineWidth = 2;
        const cols = 4;
        const rows = 9;
        for (let c = 1; c < cols; c++) {
          const lx = x + w / cols * c;
          ctx.beginPath();
          ctx.moveTo(lx, y);
          ctx.lineTo(lx, y + h);
          ctx.stroke();
        }
        for (let r = 1; r < rows; r++) {
          const ly = y + h / rows * r;
          ctx.beginPath();
          ctx.moveTo(x, ly);
          ctx.lineTo(x + w, ly);
          ctx.stroke();
        }
        ctx.strokeStyle = "#251e1b";
        ctx.lineWidth = 5;
        ctx.strokeRect(x, y, w, h);
      };
      drawShojiPanel(28, shojiTop, 166, shojiBottom - shojiTop);
      drawShojiPanel(W - 194, shojiTop, 166, shojiBottom - shojiTop);
      const alcoveX = 200;
      const alcoveW = W - 400;
      const alcoveGrad = ctx.createLinearGradient(0, shojiTop, 0, floorY);
      alcoveGrad.addColorStop(0, "#162035");
      alcoveGrad.addColorStop(0.6, "#1c2942");
      alcoveGrad.addColorStop(1, "#141c2e");
      ctx.fillStyle = alcoveGrad;
      ctx.fillRect(alcoveX, shojiTop, alcoveW, floorY - shojiTop);
      const scrollW = 94;
      const scrollH = 260;
      const scrollX = (W - scrollW) / 2;
      const scrollY = shojiTop + 34;
      ctx.fillStyle = "#26344f";
      ctx.fillRect(scrollX - 6, scrollY - 8, scrollW + 12, scrollH + 16);
      ctx.strokeStyle = "rgba(216, 181, 102, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(scrollX - 6, scrollY - 8, scrollW + 12, scrollH + 16);
      ctx.fillStyle = "#ebe3d2";
      ctx.fillRect(scrollX, scrollY, scrollW, scrollH);
      ctx.save();
      ctx.fillStyle = "rgba(24, 34, 54, 0.35)";
      ctx.font = `700 44px ${SERIF_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("\u7121", W / 2, scrollY + 86);
      ctx.fillText("\u5FC3", W / 2, scrollY + 158);
      ctx.fillStyle = "rgba(201, 56, 43, 0.55)";
      ctx.fillRect(scrollX + 18, scrollY + 196, 14, 14);
      ctx.restore();
      ctx.fillStyle = "#1b1615";
      ctx.fillRect(0, 0, W, shojiTop);
      ctx.fillStyle = "#2c221d";
      ctx.fillRect(0, shojiTop - 12, W, 16);
      ctx.fillStyle = "#c8a65a";
      for (const gx of [26, 198, W - 198, W - 26]) {
        ctx.beginPath();
        ctx.arc(gx, shojiTop - 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#221a17";
      ctx.fillRect(0, shojiTop, 28, floorY - shojiTop);
      ctx.fillRect(W - 28, shojiTop, 28, floorY - shojiTop);
      ctx.fillRect(194, shojiTop, 8, floorY - shojiTop);
      ctx.fillRect(W - 202, shojiTop, 8, floorY - shojiTop);
      ctx.fillStyle = "#29201b";
      ctx.fillRect(28, shojiBottom, W - 56, floorY - shojiBottom);
      ctx.fillStyle = "#3a2c24";
      ctx.fillRect(28, shojiBottom, W - 56, 4);
      const floorGrad = ctx.createLinearGradient(0, floorY, 0, H);
      floorGrad.addColorStop(0, "#4f3a2a");
      floorGrad.addColorStop(0.28, "#664a34");
      floorGrad.addColorStop(0.7, "#4c3525");
      floorGrad.addColorStop(1, "#2c1e15");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorY, W, H - floorY);
      const leftReflect = ctx.createLinearGradient(0, floorY, 0, H);
      leftReflect.addColorStop(0, "rgba(255, 241, 206, 0.34)");
      leftReflect.addColorStop(0.55, "rgba(255, 232, 185, 0.12)");
      leftReflect.addColorStop(1, "rgba(255, 232, 185, 0)");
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
      ctx.strokeStyle = "rgba(26, 16, 10, 0.42)";
      ctx.lineWidth = 1.4;
      for (let i = -8; i <= 8; i++) {
        const bottomX = vanishX + i * 74;
        const topX = vanishX + (bottomX - vanishX) * ((floorY - vanishY) / (H - vanishY));
        ctx.beginPath();
        ctx.moveTo(topX, floorY);
        ctx.lineTo(bottomX, H);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(26, 16, 10, 0.25)";
      ctx.lineWidth = 1;
      const jointYs = [floorY + 26, floorY + 62, floorY + 112, floorY + 178, floorY + 255];
      for (const jy of jointYs) {
        ctx.beginPath();
        ctx.moveTo(0, jy);
        ctx.lineTo(W, jy);
        ctx.stroke();
      }
      const polish = ctx.createLinearGradient(0, floorY, 0, floorY + 46);
      polish.addColorStop(0, "rgba(255, 245, 220, 0.26)");
      polish.addColorStop(1, "rgba(255, 245, 220, 0)");
      ctx.fillStyle = polish;
      ctx.fillRect(0, floorY, W, 46);
      const vig = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.28, W / 2, H * 0.5, H * 0.72);
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(10, 15, 26, 0.46)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);
      this.bgCache = off;
    }
    drawSunbeamsAndDust(ctx, timeSec, isTense) {
      const W = LOGICAL_WIDTH;
      const beamAlpha = (isTense ? 0.065 : 0.1) + Math.sin(timeSec * 0.65) * 0.015;
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      const g1 = ctx.createLinearGradient(40, 120, 320, 680);
      g1.addColorStop(0, `rgba(255, 243, 210, ${beamAlpha})`);
      g1.addColorStop(1, "rgba(255, 243, 210, 0)");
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
      g2.addColorStop(1, "rgba(255, 243, 210, 0)");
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
    drawOpponent(ctx, state) {
      if (!this.atlasImg || !this.atlasReady) return;
      const W = LOGICAL_WIDTH;
      const H = LOGICAL_HEIGHT;
      const cellW = this.atlasImg.naturalWidth / ATLAS_COLS;
      const cellH = this.atlasImg.naturalHeight / ATLAS_ROWS;
      const srcX = state.opponent.col * cellW;
      const srcY = state.opponent.row * cellH;
      const aspect = cellW / cellH;
      let targetH = 420;
      let centerY = 392;
      let zoomBoost = 1;
      let offsetX = 0;
      let offsetY = 0;
      if (state.screen === "title") {
        targetH = 408;
        centerY = 382;
      } else if (state.screen === "playing") {
        targetH = 445;
        centerY = 475;
        if (state.phase === "waiting") {
          const fw = state.footworkOffset;
          const feint = state.feintLunge;
          const real = state.realLunge;
          zoomBoost = 1 + fw * 0.035 + feint * 0.085 + real * 0.145;
          offsetY = fw * 11 + feint * 24 + real * 42;
          offsetX = Math.sin(state.timeSec * 1.9) * 5 * (1 - real);
        } else if (state.phase === "signal") {
          zoomBoost = 1.155;
          offsetY = 44;
        } else if (state.phase === "resolved" && state.slash.active) {
          const t = Math.min(1, state.slash.elapsedMs / 320);
          if (state.slash.isSuccess) {
            zoomBoost = 1.13 - t * 0.09;
            offsetY = 36 - t * 28;
          } else {
            zoomBoost = 1.1;
            offsetY = 30;
          }
        }
      } else if (state.screen === "gameover") {
        targetH = 328;
        centerY = 278;
      }
      const breathSpeed = state.screen === "playing" && state.phase === "waiting" ? 1.6 : 2.1;
      const breathAmp = state.screen === "playing" && state.phase === "waiting" ? 2.2 : 3.6;
      const bobY = Math.sin(state.timeSec * breathSpeed) * breathAmp;
      const drawH = targetH * zoomBoost;
      const drawW = drawH * aspect;
      const drawX = (W - drawW) / 2 + offsetX;
      const drawY = centerY - drawH / 2 + offsetY + bobY;
      ctx.save();
      const shadowY = Math.min(H - 60, drawY + drawH - 12);
      const shadowRx = Math.min(155, drawW * 0.32);
      const shadowGrad = ctx.createRadialGradient(
        W / 2 + offsetX,
        shadowY,
        10,
        W / 2 + offsetX,
        shadowY,
        shadowRx
      );
      shadowGrad.addColorStop(0, "rgba(12, 16, 28, 0.52)");
      shadowGrad.addColorStop(1, "rgba(12, 16, 28, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(W / 2 + offsetX, shadowY, shadowRx, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      const halo = ctx.createRadialGradient(
        W / 2 + offsetX,
        drawY + drawH * 0.42,
        24,
        W / 2 + offsetX,
        drawY + drawH * 0.45,
        drawW * 0.62
      );
      halo.addColorStop(0, "rgba(255, 244, 214, 0.24)");
      halo.addColorStop(0.6, "rgba(216, 181, 102, 0.08)");
      halo.addColorStop(1, "rgba(216, 181, 102, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 80, W, H - 80);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this.atlasImg, srcX, srcY, cellW, cellH, drawX, drawY, drawW, drawH);
      const bottomFade = ctx.createLinearGradient(0, H - 180, 0, H);
      bottomFade.addColorStop(0, "rgba(14, 20, 34, 0)");
      bottomFade.addColorStop(1, "rgba(12, 18, 30, 0.68)");
      ctx.fillStyle = bottomFade;
      ctx.fillRect(0, H - 180, W, 180);
      ctx.restore();
    }
    drawFloorPuffs(ctx) {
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
    drawTensionVignette(ctx, strength) {
      const W = LOGICAL_WIDTH;
      const H = LOGICAL_HEIGHT;
      const g = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.22, W / 2, H * 0.48, H * 0.65);
      g.addColorStop(0, "rgba(10, 16, 28, 0)");
      g.addColorStop(1, `rgba(8, 13, 24, ${strength.toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    drawFeintVisual(ctx, feint, opponent) {
      const W = LOGICAL_WIDTH;
      const progress = Math.min(1, feint.elapsedMs / feint.durationMs);
      if (feint.type === "eye_cutin") {
        const alpha = progress < 0.18 ? progress / 0.18 : progress > 0.72 ? (1 - progress) / 0.28 : 1;
        const bandH = 78;
        const bandY = 278;
        const slideX = (1 - Math.min(1, progress * 4.5)) * 42;
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.fillStyle = "rgba(13, 20, 36, 0.94)";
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
        tint.addColorStop(0, "rgba(16, 26, 46, 0.58)");
        tint.addColorStop(0.5, "rgba(216, 181, 102, 0.08)");
        tint.addColorStop(1, "rgba(16, 26, 46, 0.58)");
        ctx.fillStyle = tint;
        ctx.fillRect(0, bandY, W, bandH);
        ctx.strokeStyle = "rgba(244, 220, 150, 0.35)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) {
          const ly = bandY + 10 + i * 12;
          ctx.beginPath();
          ctx.moveTo(0, ly);
          ctx.lineTo(W, ly);
          ctx.stroke();
        }
        ctx.restore();
        ctx.fillStyle = "#e7c97c";
        ctx.fillRect(0, bandY - 2, W, 2.5);
        ctx.fillRect(0, bandY + bandH, W, 2.5);
        ctx.restore();
      } else if (feint.type === "white_petals") {
        const alpha = Math.sin(progress * Math.PI) * 0.14;
        ctx.save();
        const grad = ctx.createLinearGradient(0, 220, W, 520);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(0.5, `rgba(250, 252, 255, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 180, W, 420);
        ctx.restore();
      } else if (feint.type === "step_lunge") {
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
    drawPetals(ctx) {
      if (this.petals.length === 0) return;
      ctx.save();
      for (const p of this.petals) {
        const lifeRatio = p.life / p.maxLife;
        const alpha = p.alpha * (lifeRatio > 0.7 ? (1 - lifeRatio) / 0.3 : 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        if (p.tint === "gold") {
          ctx.fillStyle = "#f5dd98";
        } else if (p.tint === "blush") {
          ctx.fillStyle = "#e8c4bf";
        } else {
          ctx.fillStyle = "#fbfaf5";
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
    drawStanceOverlay(ctx, state) {
      const W = LOGICAL_WIDTH;
      const H = LOGICAL_HEIGHT;
      ctx.save();
      const bannerY = H - 122;
      const grad = ctx.createLinearGradient(44, bannerY, W - 44, bannerY);
      grad.addColorStop(0, "rgba(14, 21, 36, 0)");
      grad.addColorStop(0.2, "rgba(14, 21, 36, 0.84)");
      grad.addColorStop(0.8, "rgba(14, 21, 36, 0.84)");
      grad.addColorStop(1, "rgba(14, 21, 36, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(24, bannerY - 38, W - 48, 84);
      ctx.strokeStyle = "rgba(216, 181, 102, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(82, bannerY - 38);
      ctx.lineTo(W - 82, bannerY - 38);
      ctx.moveTo(82, bannerY + 46);
      ctx.lineTo(W - 82, bannerY + 46);
      ctx.stroke();
      const pulse = 0.84 + 0.16 * Math.sin(state.timeSec * 3);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = "#f7f2e7";
      ctx.font = `700 34px ${SERIF_FONT}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = 10;
      ctx.fillText("\u69CB\u3048\u2026", W / 2, bannerY - 4);
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = "#e7cf8f";
      ctx.font = `500 14px ${SERIF_FONT}`;
      const prompt = state.isCoarsePointer ? "\u8E0F\u307F\u8FBC\u307F\u306E\u9802\u70B9\u306E\u8D64\u3044\u300C\uFF01\u300D\u3067\u30BF\u30C3\u30D7" : "\u8E0F\u307F\u8FBC\u307F\u306E\u9802\u70B9\u306E\u8D64\u3044\u300C\uFF01\u300D\u3067\u30AF\u30EA\u30C3\u30AF / Space";
      ctx.fillText(prompt, W / 2, bannerY + 26);
      ctx.restore();
    }
    drawVermilionSignal(ctx, elapsedMs) {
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
      const popScale = elapsedMs < 80 ? 1.24 - elapsedMs / 80 * 0.24 : 1 + Math.sin(elapsedMs * 0.025) * 0.03;
      const aura = ctx.createRadialGradient(cx, cy, 12, cx, cy, 185);
      aura.addColorStop(0, "rgba(235, 62, 46, 0.62)");
      aura.addColorStop(0.45, "rgba(201, 56, 43, 0.26)");
      aura.addColorStop(1, "rgba(201, 56, 43, 0)");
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
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineWidth = 14;
      ctx.strokeStyle = "rgba(20, 10, 12, 0.88)";
      ctx.strokeText("\uFF01", 0, 8);
      ctx.lineWidth = 5;
      ctx.strokeStyle = "#f6dc93";
      ctx.strokeText("\uFF01", 0, 8);
      const fillG = ctx.createLinearGradient(0, -100, 0, 100);
      fillG.addColorStop(0, "#ff5947");
      fillG.addColorStop(0.55, "#dc3324");
      fillG.addColorStop(1, "#a91e14");
      ctx.fillStyle = fillG;
      ctx.fillText("\uFF01", 0, 8);
      ctx.restore();
    }
    drawSlashAndStamp(ctx, state) {
      const W = LOGICAL_WIDTH;
      const H = LOGICAL_HEIGHT;
      const slash = state.slash;
      const t = slash.elapsedMs;
      ctx.save();
      if (t < 190) {
        const f = Math.pow(1 - t / 190, 1.8) * (slash.isSuccess ? 0.88 : 0.42);
        ctx.fillStyle = slash.isSuccess ? `rgba(255, 252, 242, ${f.toFixed(3)})` : `rgba(180, 195, 220, ${f.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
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
        ctx.strokeStyle = slash.isSuccess ? "rgba(210, 232, 255, 0.72)" : "rgba(140, 160, 195, 0.5)";
        ctx.lineWidth = slash.isSuccess ? 26 * fadeOut : 14 * fadeOut;
        ctx.lineCap = "round";
        ctx.shadowColor = slash.isSuccess ? "#ffffff" : "#8ea2c4";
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
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo(midX + nx * halfThick, midY + ny * halfThick, curX, curY);
        ctx.quadraticCurveTo(midX - nx * halfThick, midY - ny * halfThick, x0, y0);
        ctx.closePath();
        ctx.fill();
        if (slash.isSuccess) {
          ctx.strokeStyle = "rgba(248, 224, 152, 0.9)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(x0 + 28, y0 - 14);
          ctx.lineTo(curX - 18, curY + 8);
          ctx.stroke();
        }
        ctx.restore();
      }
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
        ctx.fillStyle = isWin ? "rgba(18, 26, 44, 0.88)" : "rgba(16, 20, 30, 0.9)";
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isWin ? "#e04234" : "#7f8da6";
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0.12, Math.PI * 1.94);
        ctx.stroke();
        ctx.strokeStyle = isWin ? "rgba(244, 220, 150, 0.75)" : "rgba(160, 174, 198, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 66, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = isWin ? "rgba(224, 66, 52, 0.78)" : "rgba(28, 36, 52, 0.85)";
        const dots = [
          [-92, -32, 4.5],
          [88, -44, 3.5],
          [96, 22, 5],
          [-84, 54, 3.8],
          [46, -86, 3],
          [-52, 84, 4]
        ];
        for (const [dx, dy, dr] of dots) {
          ctx.beginPath();
          ctx.arc(dx, dy, dr, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = isWin ? "#ff5b4d" : "#cfd7e6";
        ctx.font = `900 84px ${SERIF_FONT}`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
        ctx.shadowBlur = 10;
        ctx.fillText(slash.stampChar, 0, 3);
        ctx.restore();
        ctx.save();
        ctx.globalAlpha = Math.min(1, st / 140);
        const plateY = H * 0.62;
        ctx.fillStyle = "rgba(14, 21, 36, 0.88)";
        ctx.fillRect(68, plateY - 42, W - 136, 98);
        ctx.strokeStyle = isWin ? "#d8b566" : "rgba(160, 175, 200, 0.55)";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(68, plateY - 42, W - 136, 98);
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isWin ? "#f4dc96" : "#d5dde9";
        ctx.font = `700 36px ${SERIF_FONT}`;
        ctx.fillText(slash.reactionText, W / 2, plateY - 8);
        ctx.fillStyle = "#f7f2e7";
        ctx.font = `600 18px ${SERIF_FONT}`;
        ctx.fillText(slash.stampSubText, W / 2, plateY + 30);
        if (slash.isNewBest) {
          ctx.fillStyle = "#e04234";
          ctx.fillRect(W / 2 - 78, plateY - 68, 156, 24);
          ctx.strokeStyle = "#f4dc96";
          ctx.lineWidth = 1;
          ctx.strokeRect(W / 2 - 78, plateY - 68, 156, 24);
          ctx.fillStyle = "#fff9ee";
          ctx.font = `700 13px ${SERIF_FONT}`;
          ctx.fillText("\u81EA\u5DF1\u6700\u901F\u66F4\u65B0\uFF01", W / 2, plateY - 56);
        }
        if (state.isMultiRound && state.canAdvanceMultiRound && state.hasNextRound) {
          ctx.fillStyle = "rgba(244, 220, 150, 0.9)";
          ctx.font = `500 14px ${SERIF_FONT}`;
          ctx.fillText(
            state.isCoarsePointer ? "\u30BF\u30C3\u30D7\u3067\u6B21\u306E\u52DD\u8CA0\u3078" : "\u30AF\u30EA\u30C3\u30AF \u307E\u305F\u306F Space \u3067\u6B21\u306E\u52DD\u8CA0\u3078",
            W / 2,
            plateY + 78
          );
        }
        ctx.restore();
      }
      ctx.restore();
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
  var STORAGE_KEY = "misora_setsuna_best_time_ms_v1";
  function readLocalFallback() {
    try {
      if (typeof window === "undefined" || !window.localStorage) return null;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = Number(raw);
      if (Number.isFinite(parsed) && parsed > 0 && parsed < 6e4) {
        return Math.round(parsed);
      }
    } catch {
    }
    return null;
  }
  function writeLocalFallback(ms) {
    try {
      if (typeof window === "undefined" || !window.localStorage) return;
      window.localStorage.setItem(STORAGE_KEY, String(Math.round(ms)));
    } catch {
    }
  }
  async function loadBestTimeMs() {
    const localBest = readLocalFallback();
    try {
      const saved = await loadState(STORAGE_KEY, { bestTimeMs: null });
      const platformBest = saved && typeof saved === "object" && Number.isFinite(saved.bestTimeMs) && saved.bestTimeMs > 0 ? Math.round(saved.bestTimeMs) : null;
      if (platformBest !== null && localBest !== null) {
        return Math.min(platformBest, localBest);
      }
      return platformBest ?? localBest;
    } catch {
      return localBest;
    }
  }
  async function saveBestTimeMs(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return;
    const rounded = Math.round(ms);
    writeLocalFallback(rounded);
    try {
      await saveState(STORAGE_KEY, { bestTimeMs: rounded });
    } catch {
    }
  }

  // src/types.ts
  function evaluateRank(reactionMs) {
    if (reactionMs <= 150) return "\u795E\u901F";
    if (reactionMs <= 200) return "\u9054\u4EBA";
    if (reactionMs <= 250) return "\u5263\u8C6A";
    if (reactionMs <= 300) return "\u6709\u6BB5\u8005";
    return "\u4FEE\u884C\u3042\u308B\u306E\u307F";
  }
  function formatSeconds(ms) {
    const clamped = Math.max(0, ms);
    return `${(clamped / 1e3).toFixed(3)}\u79D2`;
  }

  // src/ui.ts
  var KANJI_ROUNDS = ["\u7B2C\u4E00\u756A", "\u7B2C\u4E8C\u756A", "\u7B2C\u4E09\u756A", "\u7B2C\u56DB\u756A", "\u7B2C\u4E94\u756A"];
  var GameUI = class {
    atlasImg;
    titleScreen;
    titleBestRecord;
    titleBestValue;
    matchHud;
    hudModeLabel;
    hudOpponentLabel;
    hudRoundPips;
    resultScreen;
    resultStampBadge;
    resultHeading;
    resultNewBest;
    resultMetricLabel;
    resultTimeValue;
    resultRankValue;
    resultSummaryLeft;
    resultBestRight;
    fiveRoundList;
    resultComment;
    resultActions;
    btnChangeOpponent;
    howtoModal;
    rosterModal;
    rosterTitle;
    rosterSub;
    rosterGrid;
    btnRosterClose;
    randomCard = null;
    rosterPurpose = "custom";
    callbacks;
    constructor(atlasImg, callbacks) {
      this.atlasImg = atlasImg;
      this.callbacks = callbacks;
      this.titleScreen = this.req("title-screen");
      this.titleBestRecord = this.req("title-best-record");
      this.titleBestValue = this.req("title-best-value");
      this.matchHud = this.req("match-hud");
      this.hudModeLabel = this.req("hud-mode-label");
      this.hudOpponentLabel = this.req("hud-opponent-label");
      this.hudRoundPips = this.req("hud-round-pips");
      this.resultScreen = this.req("result-screen");
      this.resultStampBadge = this.req("result-stamp-badge");
      this.resultHeading = this.req("result-heading");
      this.resultNewBest = this.req("result-new-best");
      this.resultMetricLabel = this.req("result-metric-label");
      this.resultTimeValue = this.req("result-time-value");
      this.resultRankValue = this.req("result-rank-value");
      this.resultSummaryLeft = this.req("result-summary-left");
      this.resultBestRight = this.req("result-best-right");
      this.fiveRoundList = this.req("five-round-list");
      this.resultComment = this.req("result-comment");
      this.resultActions = this.req("result-actions");
      this.btnChangeOpponent = this.req("btn-change-opponent");
      this.howtoModal = this.req("howto-modal");
      this.rosterModal = this.req("roster-modal");
      this.rosterTitle = this.req("roster-title");
      this.rosterSub = this.req("roster-sub");
      this.rosterGrid = this.req("roster-grid");
      this.btnRosterClose = this.req("btn-roster-close");
      this.bindButtons();
      this.buildRosterGrid();
    }
    req(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing UI element #${id}`);
      return el;
    }
    bindActionEl(el, handler, allowScrollDrag = false) {
      let handledPointer = false;
      let hadPointerDown = false;
      let downX = 0;
      let downY = 0;
      if (allowScrollDrag) {
        el.addEventListener("pointerdown", (e) => {
          if (e.pointerType === "mouse" && e.button !== 0) return;
          e.stopPropagation();
          hadPointerDown = true;
          downX = e.clientX;
          downY = e.clientY;
        });
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          e.preventDefault();
          const dist = hadPointerDown ? Math.hypot(e.clientX - downX, e.clientY - downY) : 0;
          hadPointerDown = false;
          if (dist > 14) return;
          if (el instanceof HTMLButtonElement) {
            el.blur();
          }
          handler();
        });
        return;
      }
      el.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.stopPropagation();
        e.preventDefault();
        handledPointer = true;
        handler();
        window.setTimeout(() => {
          handledPointer = false;
        }, 250);
      });
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (handledPointer) {
          handledPointer = false;
          return;
        }
        handler();
      });
    }
    bindButtons() {
      this.bindActionEl(this.req("btn-single"), () => this.openRoster("single"));
      this.bindActionEl(this.req("btn-five"), () => this.callbacks.onStartFive());
      this.bindActionEl(this.req("btn-gauntlet3"), () => this.callbacks.onStartGauntlet3());
      this.bindActionEl(this.req("btn-roster"), () => this.openRoster("custom"));
      this.bindActionEl(this.btnRosterClose, () => this.closeRoster());
      this.bindActionEl(this.req("btn-howto"), () => this.openHowTo());
      this.bindActionEl(this.req("btn-howto-close"), () => this.closeHowTo());
      this.bindActionEl(this.req("btn-abort"), () => this.callbacks.onAbort());
      this.bindActionEl(this.req("btn-retry"), () => this.callbacks.onRetry());
      this.bindActionEl(this.btnChangeOpponent, () => this.callbacks.onChangeSingleOpponent());
      this.bindActionEl(this.req("btn-to-title"), () => this.callbacks.onReturnTitle());
      this.howtoModal.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (e.target === this.howtoModal) {
          this.closeHowTo();
        }
      });
      this.rosterModal.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (e.target === this.rosterModal) {
          this.closeRoster();
        }
      });
    }
    buildRosterGrid() {
      this.rosterGrid.innerHTML = "";
      const randomBtn = document.createElement("button");
      randomBtn.type = "button";
      randomBtn.id = "roster-card-random";
      randomBtn.className = "roster-card roster-card-random hidden";
      randomBtn.dataset.characterId = "random";
      randomBtn.setAttribute("aria-label", "\u30E9\u30F3\u30C0\u30E0\uFF0814\u4EBA\u304B\u3089\u62BD\u9078\uFF09");
      const randomIcon = document.createElement("div");
      randomIcon.className = "roster-thumb roster-random-icon";
      randomIcon.setAttribute("aria-hidden", "true");
      const qMark = document.createElement("span");
      qMark.className = "roster-random-q";
      qMark.textContent = "\uFF1F";
      randomIcon.appendChild(qMark);
      const randomName = document.createElement("div");
      randomName.className = "roster-name";
      randomName.textContent = "\u30E9\u30F3\u30C0\u30E0";
      const randomTag = document.createElement("div");
      randomTag.className = "roster-tag";
      randomTag.textContent = "14\u4EBA\u304B\u3089\u62BD\u9078";
      randomBtn.append(randomIcon, randomName, randomTag);
      this.bindActionEl(
        randomBtn,
        () => {
          if (!this.isRosterOpen() || this.rosterPurpose !== "single") return;
          const picked = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
          if (!picked) return;
          this.closeRoster();
          this.callbacks.onSelectSingleOpponent(picked.id);
        },
        true
      );
      this.randomCard = randomBtn;
      this.rosterGrid.appendChild(randomBtn);
      const hasAtlas = this.atlasImg.complete && this.atlasImg.naturalWidth > 0 && this.atlasImg.naturalHeight > 0;
      const cellW = hasAtlas ? this.atlasImg.naturalWidth / ATLAS_COLS : 540;
      const cellH = hasAtlas ? this.atlasImg.naturalHeight / ATLAS_ROWS : 540;
      for (const ch of CHARACTERS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "roster-card";
        btn.dataset.characterId = ch.id;
        btn.setAttribute("aria-label", `${ch.name}\uFF08${ch.styleTag}\uFF09`);
        const thumbCanvas = document.createElement("canvas");
        thumbCanvas.width = 160;
        thumbCanvas.height = 160;
        thumbCanvas.className = "roster-thumb";
        const tctx = thumbCanvas.getContext("2d");
        if (tctx && hasAtlas) {
          tctx.imageSmoothingEnabled = true;
          tctx.imageSmoothingQuality = "high";
          tctx.drawImage(
            this.atlasImg,
            ch.col * cellW,
            ch.row * cellH,
            cellW,
            cellH,
            0,
            0,
            thumbCanvas.width,
            thumbCanvas.height
          );
        }
        const nameEl = document.createElement("div");
        nameEl.className = "roster-name";
        nameEl.textContent = ch.name;
        const tagEl = document.createElement("div");
        tagEl.className = "roster-tag";
        tagEl.textContent = ch.styleTag;
        btn.append(thumbCanvas, nameEl, tagEl);
        this.bindActionEl(
          btn,
          () => {
            if (!this.isRosterOpen()) return;
            const purpose = this.rosterPurpose;
            this.closeRoster();
            if (purpose === "single") {
              this.callbacks.onSelectSingleOpponent(ch.id);
            } else {
              this.callbacks.onSelectCustomOpponent(ch.id);
            }
          },
          true
        );
        this.rosterGrid.appendChild(btn);
      }
    }
    isHowToOpen() {
      return !this.howtoModal.classList.contains("hidden");
    }
    openHowTo() {
      this.closeRoster();
      this.howtoModal.classList.remove("hidden");
    }
    closeHowTo() {
      this.howtoModal.classList.add("hidden");
    }
    isRosterOpen() {
      return !this.rosterModal.classList.contains("hidden");
    }
    openRoster(purpose = "custom") {
      this.rosterPurpose = purpose;
      if (this.randomCard) {
        this.randomCard.classList.toggle("hidden", purpose !== "single");
      }
      if (purpose === "single") {
        this.rosterTitle.textContent = "\u4E00\u767A\u52DD\u8CA0\u3000\u76F8\u624B\u3092\u9078\u629E";
        this.rosterSub.textContent = "\u30E9\u30F3\u30C0\u30E0\u307E\u305F\u306F\u5341\u56DB\u4EBA\u304B\u3089\u76F8\u624B\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044";
        this.btnRosterClose.textContent = "\u30BF\u30A4\u30C8\u30EB\u3078\u623B\u308B";
      } else {
        this.rosterTitle.textContent = "\u6307\u540D\u7A3D\u53E4";
        this.rosterSub.textContent = "\u5341\u56DB\u4EBA\u306E\u9053\u5834\u751F\u304B\u3089\u5BFE\u6226\u76F8\u624B\u3092\u9078\u3093\u3067\u304F\u3060\u3055\u3044";
        this.btnRosterClose.textContent = "\u623B\u308B";
      }
      this.closeHowTo();
      this.rosterGrid.scrollTop = 0;
      this.rosterModal.classList.remove("hidden");
    }
    closeRoster() {
      this.rosterModal.classList.add("hidden");
    }
    showTitle(bestTimeMs) {
      this.closeHowTo();
      this.closeRoster();
      this.titleScreen.classList.remove("hidden");
      this.matchHud.classList.add("hidden");
      this.resultScreen.classList.add("hidden");
      this.updateTitleBest(bestTimeMs);
    }
    updateTitleBest(bestTimeMs) {
      if (bestTimeMs !== null && Number.isFinite(bestTimeMs) && bestTimeMs > 0) {
        const rank = evaluateRank(bestTimeMs);
        this.titleBestValue.textContent = `${formatSeconds(bestTimeMs)}\uFF08${rank}\uFF09`;
        this.titleBestRecord.classList.remove("hidden");
      } else {
        this.titleBestRecord.classList.add("hidden");
      }
    }
    showMatchHud(mode, roundIndex, totalRounds, opponent, results) {
      this.closeHowTo();
      this.closeRoster();
      this.titleScreen.classList.add("hidden");
      this.resultScreen.classList.add("hidden");
      this.matchHud.classList.remove("hidden");
      this.hudOpponentLabel.textContent = `\u76F8\u624B\uFF1A${opponent.name}\uFF08${opponent.styleTag}\uFF09`;
      if (mode === "single") {
        this.hudModeLabel.textContent = "\u4E00\u767A\u52DD\u8CA0";
        this.hudRoundPips.classList.add("hidden");
      } else if (mode === "custom") {
        this.hudModeLabel.textContent = "\u6307\u540D\u7A3D\u53E4";
        this.hudRoundPips.classList.add("hidden");
      } else if (mode === "gauntlet3") {
        this.hudModeLabel.textContent = `\u30E9\u30F3\u30C0\u30E03\u4EBA\u629C\u304D\u3000${roundIndex + 1}\u4EBA\u76EE / 3\u4EBA`;
        this.renderRoundPips(totalRounds, roundIndex, results);
      } else {
        const label = KANJI_ROUNDS[roundIndex] ?? `\u7B2C${roundIndex + 1}\u756A`;
        this.hudModeLabel.textContent = `\u4E94\u756A\u7A3D\u53E4\u3000${label} / \u4E94\u756A`;
        this.renderRoundPips(totalRounds, roundIndex, results);
      }
    }
    renderRoundPips(totalRounds, roundIndex, results) {
      this.hudRoundPips.classList.remove("hidden");
      this.hudRoundPips.innerHTML = "";
      for (let i = 0; i < totalRounds; i++) {
        const pip = document.createElement("span");
        pip.className = "round-pip";
        const r = results[i];
        if (r) {
          pip.classList.add(r.won ? "win" : "loss");
          pip.textContent = r.won ? "\u52DD" : "\u8CA0";
        } else if (i === roundIndex) {
          pip.classList.add("current");
          pip.textContent = String(i + 1);
        } else {
          pip.textContent = String(i + 1);
        }
        this.hudRoundPips.appendChild(pip);
      }
    }
    showResult(mode, lastOpponent, results, bestTimeMs, achievedNewBest) {
      this.closeHowTo();
      this.closeRoster();
      this.titleScreen.classList.add("hidden");
      this.matchHud.classList.add("hidden");
      this.resultScreen.classList.remove("hidden");
      if (achievedNewBest) {
        this.resultNewBest.classList.remove("hidden");
      } else {
        this.resultNewBest.classList.add("hidden");
      }
      this.resultBestRight.textContent = bestTimeMs !== null ? `\u81EA\u5DF1\u6700\u901F\uFF1A${formatSeconds(bestTimeMs)}` : "\u81EA\u5DF1\u6700\u901F\uFF1A\u672A\u8A18\u9332";
      const showChangeOpponent = mode === "single";
      this.btnChangeOpponent.classList.toggle("hidden", !showChangeOpponent);
      this.resultActions.classList.toggle("three-actions", showChangeOpponent);
      if (mode === "single" || mode === "custom") {
        this.fiveRoundList.classList.add("hidden");
        const r = results[0];
        const won = r?.won ?? false;
        this.resultStampBadge.textContent = won ? "\u52DD" : r?.outcome === "early" ? "\u65E9" : "\u8CA0";
        this.resultStampBadge.classList.toggle("loss", !won);
        const oppPrefix = `\u5BFE ${lastOpponent.name}\u30FB`;
        if (won) {
          this.resultHeading.textContent = `${oppPrefix}\u898B\u5207\u308A\u6210\u529F`;
        } else if (r?.outcome === "early") {
          this.resultHeading.textContent = `${oppPrefix}\u304A\u624B\u4ED8\u304D`;
        } else if (r?.outcome === "timeout") {
          this.resultHeading.textContent = `${oppPrefix}\u6642\u9593\u5207\u308C`;
        } else {
          this.resultHeading.textContent = `${oppPrefix}\u898B\u5207\u308A\u9045\u308C`;
        }
        this.resultMetricLabel.textContent = "\u53CD\u5FDC\u30BF\u30A4\u30E0";
        if (r && r.reactionMs !== null) {
          this.resultTimeValue.textContent = formatSeconds(r.reactionMs);
          this.resultRankValue.textContent = r.rank ?? evaluateRank(r.reactionMs);
        } else {
          this.resultTimeValue.textContent = r?.outcome === "early" ? "\u304A\u624B\u4ED8\u304D" : "\u6642\u9593\u5207\u308C";
          this.resultRankValue.textContent = "\u4FEE\u884C\u3042\u308B\u306E\u307F";
        }
        this.resultSummaryLeft.textContent = `\u76F8\u624B\uFF1A${lastOpponent.name}\uFF080.300\u79D2\u4EE5\u5185\uFF09`;
        this.resultComment.textContent = this.pickSingleComment(lastOpponent, r);
      } else if (mode === "gauntlet3") {
        const wins = results.filter((r) => r.won).length;
        const cleared = wins >= 3;
        this.resultStampBadge.textContent = cleared ? "\u5236" : "\u6557";
        this.resultStampBadge.classList.toggle("loss", !cleared);
        this.resultHeading.textContent = cleared ? "\u30E9\u30F3\u30C0\u30E03\u4EBA\u629C\u304D\u9054\u6210\uFF01" : `${wins}\u4EBA\u629C\u304D\u30FB\u6557\u9000`;
        const validTimes = results.map((r) => r.reactionMs).filter((v) => v !== null && Number.isFinite(v));
        const fastestMs = validTimes.length > 0 ? Math.min(...validTimes) : null;
        this.resultMetricLabel.textContent = "\u6700\u901F\u30BF\u30A4\u30E0";
        if (fastestMs !== null) {
          this.resultTimeValue.textContent = formatSeconds(fastestMs);
          this.resultRankValue.textContent = evaluateRank(fastestMs);
        } else {
          this.resultTimeValue.textContent = "\u8A18\u9332\u306A\u3057";
          this.resultRankValue.textContent = "\u4FEE\u884C\u3042\u308B\u306E\u307F";
        }
        this.resultSummaryLeft.textContent = `\u6483\u7834\u6570\uFF1A${wins} / 3\u4EBA\uFF083\u9023\u52DD\u3067\u5236\u8987\uFF09`;
        this.renderRoundBreakdown(results, true);
        this.resultComment.textContent = cleared ? "\u300C\u4E09\u4EBA\u306E\u9593\u5408\u3044\u3092\u3059\u3079\u3066\u898B\u5207\u308A\u307E\u3057\u305F\u306D\uFF01\u898B\u4E8B\u306A\u4E09\u9023\u52DD\u3067\u3059\u300D" : `${lastOpponent.name}\u300C\u60DC\u3057\u3044\uFF01${lastOpponent.styleTag}\u306E\u9593\u5408\u3044\u3001\u3082\u3046\u4E00\u5EA6\u6311\u3093\u3067\u307F\u3066\u306D\u300D`;
      } else {
        const wins = results.filter((r) => r.won).length;
        const losses = results.length - wins;
        const overallWin = wins >= 3;
        this.resultStampBadge.textContent = overallWin ? "\u52DD" : "\u8CA0";
        this.resultStampBadge.classList.toggle("loss", !overallWin);
        this.resultHeading.textContent = overallWin ? `${wins}\u52DD${losses}\u6557\u30FB\u52DD\u3061\u8D8A\u3057\uFF01` : `${wins}\u52DD${losses}\u6557\u30FB\u8CA0\u3051\u8D8A\u3057`;
        const validTimes = results.map((r) => r.reactionMs).filter((v) => v !== null && Number.isFinite(v));
        const fastestMs = validTimes.length > 0 ? Math.min(...validTimes) : null;
        this.resultMetricLabel.textContent = "\u4E94\u756A\u6700\u901F\u30BF\u30A4\u30E0";
        if (fastestMs !== null) {
          this.resultTimeValue.textContent = formatSeconds(fastestMs);
          this.resultRankValue.textContent = evaluateRank(fastestMs);
        } else {
          this.resultTimeValue.textContent = "\u8A18\u9332\u306A\u3057";
          this.resultRankValue.textContent = "\u4FEE\u884C\u3042\u308B\u306E\u307F";
        }
        this.resultSummaryLeft.textContent = `\u52DD\u6570\uFF1A${wins}\u52DD / 5\u756A\uFF083\u52DD\u3067\u52DD\u3061\u8D8A\u3057\uFF09`;
        this.renderRoundBreakdown(results, false);
        this.resultComment.textContent = this.pickFiveComment(wins, fastestMs);
      }
    }
    renderRoundBreakdown(results, showOpponentName) {
      this.fiveRoundList.classList.remove("hidden");
      this.fiveRoundList.innerHTML = "";
      results.forEach((r, idx) => {
        const row = document.createElement("div");
        row.className = "five-round-row";
        const idxSpan = document.createElement("span");
        idxSpan.className = "r-idx";
        idxSpan.textContent = showOpponentName ? `${idx + 1}\u4EBA\u76EE ${r.opponentName}` : KANJI_ROUNDS[idx] ?? `\u7B2C${idx + 1}\u756A`;
        const timeSpan = document.createElement("span");
        timeSpan.className = "r-time";
        if (r.reactionMs !== null) {
          timeSpan.textContent = `${formatSeconds(r.reactionMs)}\uFF08${r.rank ?? evaluateRank(r.reactionMs)}\uFF09`;
        } else if (r.outcome === "early") {
          timeSpan.textContent = "\u304A\u624B\u4ED8\u304D";
        } else {
          timeSpan.textContent = "\u6642\u9593\u5207\u308C";
        }
        const markSpan = document.createElement("span");
        markSpan.className = `r-mark ${r.won ? "win" : "loss"}`;
        markSpan.textContent = r.won ? "\u52DD\u3061" : "\u8CA0\u3051";
        row.append(idxSpan, timeSpan, markSpan);
        this.fiveRoundList.appendChild(row);
      });
    }
    pickSingleComment(opponent, r) {
      const name = opponent.name;
      if (!r) return `${name}${opponent.quote}`;
      if (r.outcome === "early") {
        return `${name}\u300C\u30D5\u30A7\u30A4\u30F3\u30C8\u306B\u8A98\u308F\u308C\u307E\u3057\u305F\u306D\u3002\u672C\u547D\u306E\u8E0F\u307F\u8FBC\u307F\u9802\u70B9\u306E\u8D64\u3044\u300E\uFF01\u300F\u3060\u3051\u3092\u898B\u3066\u304F\u3060\u3055\u3044\u300D`;
      }
      if (r.outcome === "timeout") {
        return `${name}\u300C\u5408\u56F3\u3092\u898B\u9003\u3057\u3066\u3057\u307E\u3044\u307E\u3057\u305F\u306D\u3002\u547C\u5438\u3092\u6574\u3048\u3066\u3082\u3046\u4E00\u5EA6\u3044\u304D\u307E\u3057\u3087\u3046\u300D`;
      }
      if (r.reactionMs !== null) {
        if (r.reactionMs <= 150) {
          return `${name}\u300C\u2026\u2026\u304A\u898B\u4E8B\uFF01\u307E\u3055\u306B\u795E\u901F\u306E\u4E00\u592A\u5200\u3067\u3057\u305F\u300D`;
        }
        if (r.reactionMs <= 200) {
          return `${name}\u300C\u7D20\u6674\u3089\u3057\u3044\u898B\u5207\u308A\u3067\u3059\u3002\u8FF7\u3044\u306E\u306A\u3044\u592A\u5200\u7B4B\u3067\u3057\u305F\u3088\u300D`;
        }
        if (r.reactionMs <= 250) {
          return `${name}\u300C\u92ED\u3044\u53CD\u5FDC\u3067\u3059\u306D\u3002\u3053\u306E\u8ABF\u5B50\u3067\u3055\u3089\u306B\u7814\u304E\u6F84\u307E\u305B\u307E\u3057\u3087\u3046\u300D`;
        }
        if (r.reactionMs <= 300) {
          return `${name}\u300C\u898B\u4E8B\u306A\u4E00\u672C\u3067\u3059\u3002\u843D\u3061\u7740\u3044\u3066\u5408\u56F3\u3092\u6349\u3048\u3089\u308C\u307E\u3057\u305F\u306D\u300D`;
        }
        return `${name}\u300C\u5408\u56F3\u306F\u898B\u3048\u3066\u3044\u307E\u3057\u305F\u3088\u3002\u3042\u3068\u4E00\u6B69\u3001\u53CD\u5FDC\u3092\u7814\u304E\u6F84\u307E\u305B\u307E\u3057\u3087\u3046\u300D`;
      }
      return `${name}${opponent.quote}`;
    }
    pickFiveComment(wins, fastestMs) {
      if (wins === 5) {
        return fastestMs !== null && fastestMs <= 180 ? "\u7F8E\u7A7A\u300C\u4E94\u6226\u5168\u52DD\u2026\u2026\u5727\u5DFB\u3067\u3059\u3002\u671D\u306E\u9053\u5834\u306B\u6E05\u3005\u3057\u3044\u592A\u5200\u7B4B\u304C\u97FF\u304D\u307E\u3057\u305F\u300D" : "\u7F8E\u7A7A\u300C\u4E94\u6226\u5168\u52DD\u3001\u304A\u898B\u4E8B\u3067\u3059\uFF01\u6700\u5F8C\u307E\u3067\u96C6\u4E2D\u304C\u9014\u5207\u308C\u307E\u305B\u3093\u3067\u3057\u305F\u306D\u300D";
      }
      if (wins >= 3) {
        return "\u7F8E\u7A7A\u300C\u52DD\u3061\u8D8A\u3057\u304A\u3081\u3067\u3068\u3046\u3054\u3056\u3044\u307E\u3059\u3002\u843D\u3061\u7740\u3044\u305F\u898B\u5207\u308A\u3067\u3057\u305F\u3088\u300D";
      }
      if (wins >= 1) {
        return "\u7F8E\u7A7A\u300C\u60DC\u3057\u3044\u4E00\u756A\u3082\u3042\u308A\u307E\u3057\u305F\u306D\u3002\u7126\u3089\u305A\u3001\u5408\u56F3\u3092\u3088\u304F\u898B\u3066\u3044\u304D\u307E\u3057\u3087\u3046\u300D";
      }
      return "\u7F8E\u7A7A\u300C\u4ECA\u65E5\u306F\u5C11\u3057\u529B\u304C\u5165\u3063\u3066\u3044\u305F\u3088\u3046\u3067\u3059\u3002\u6DF1\u547C\u5438\u3057\u3066\u3001\u307E\u305F\u6311\u3093\u3067\u304F\u3060\u3055\u3044\u306D\u300D";
    }
  };

  // src/game.ts
  var WIN_THRESHOLD_MS = 300;
  var TIMEOUT_MS = 2e3;
  var READY_BRIEF_MS = 420;
  var REAL_LUNGE_MS = 160;
  var SINGLE_RESOLVE_MS = 1250;
  var MULTI_ROUND_RESOLVE_AUTO_MS = 1750;
  var MULTI_ROUND_MIN_ADVANCE_MS = 480;
  var SetsunaGame = class {
    canvas;
    renderer;
    ui;
    screen = "title";
    mode = "single";
    phase = "ready";
    matchOpponents = [DEFAULT_CHARACTER];
    singleOpponentId = DEFAULT_CHARACTER.id;
    customOpponentId = DEFAULT_CHARACTER.id;
    currentOpponent = DEFAULT_CHARACTER;
    roundIndex = 0;
    results = [];
    bestTimeMs = null;
    achievedNewBestInMatch = false;
    timeSec = 0;
    phaseElapsedMs = 0;
    waitTargetMs = 2400;
    realLungeStarted = false;
    footworkSeed = 0;
    // Exact timestamp captured inside requestAnimationFrame when the red "！" is first rendered
    signalVisible = false;
    signalShownAtPerfMs = null;
    signalElapsedMs = 0;
    // Feint scheduling & active visual
    scheduledFeints = [];
    feintVisual = null;
    // Slash / Stamp feedback state
    slash = {
      active: false,
      elapsedMs: 0,
      durationMs: SINGLE_RESOLVE_MS,
      isSuccess: false,
      stampChar: "\u52DD",
      stampSubText: "",
      reactionText: "",
      isNewBest: false
    };
    // Input safety guards
    roundResolved = false;
    spaceHeld = false;
    ignoreSpaceUntilRelease = false;
    inputGuardUntilPerfMs = 0;
    isCoarsePointer = false;
    // Loop state
    rafId = null;
    lastRafPerfMs = null;
    paused = false;
    disposed = false;
    lastReactionMs = null;
    lastOutcome = null;
    constructor(canvas, atlasImg) {
      this.canvas = canvas;
      this.renderer = new DojoRenderer(canvas);
      this.renderer.setAtlasImage(atlasImg);
      this.isCoarsePointer = typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
      this.ui = new GameUI(atlasImg, {
        onSelectSingleOpponent: (characterId) => {
          this.singleOpponentId = characterId;
          this.startMatch("single", characterId);
        },
        onStartFive: () => this.startMatch("five"),
        onStartGauntlet3: () => this.startMatch("gauntlet3"),
        onSelectCustomOpponent: (characterId) => {
          this.customOpponentId = characterId;
          this.startMatch("custom", characterId);
        },
        onAbort: () => this.returnToTitle(),
        onRetry: () => {
          if (this.mode === "single") {
            this.startMatch("single", this.singleOpponentId);
          } else if (this.mode === "custom") {
            this.startMatch("custom", this.customOpponentId);
          } else {
            this.startMatch(this.mode);
          }
        },
        onChangeSingleOpponent: () => {
          this.returnToTitle();
          this.ui.openRoster("single");
        },
        onReturnTitle: () => this.returnToTitle()
      });
      this.bindInputs();
      this.registerWindowHandle();
      this.ui.showTitle(this.bestTimeMs);
      void loadBestTimeMs().then((loaded) => {
        if (this.disposed) return;
        if (loaded !== null && (this.bestTimeMs === null || loaded < this.bestTimeMs)) {
          this.bestTimeMs = loaded;
          if (this.screen === "title") {
            this.ui.updateTitleBest(this.bestTimeMs);
          }
        }
        this.syncPublicState();
      });
      this.startLoop();
    }
    bindInputs() {
      this.canvas.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        if (e.pointerType === "touch") {
          this.isCoarsePointer = true;
        }
        e.preventDefault();
        this.handleStrikeInput(performance.now());
      });
      window.addEventListener("keydown", (e) => {
        if (e.code !== "Space" && e.key !== " ") return;
        e.preventDefault();
        if (e.repeat) return;
        if (this.spaceHeld) return;
        this.spaceHeld = true;
        if (this.ignoreSpaceUntilRelease) return;
        if (this.ui.isHowToOpen()) {
          this.ui.closeHowTo();
          return;
        }
        if (this.ui.isRosterOpen()) {
          return;
        }
        if (this.screen === "playing") {
          this.handleStrikeInput(performance.now());
        }
      });
      window.addEventListener("keyup", (e) => {
        if (e.code === "Space" || e.key === " ") {
          this.spaceHeld = false;
          this.ignoreSpaceUntilRelease = false;
        }
      });
      window.addEventListener("blur", () => {
        this.spaceHeld = false;
        this.ignoreSpaceUntilRelease = false;
      });
      window.addEventListener("resize", () => {
        this.renderer.resize();
      });
    }
    startMatch(mode, opponentId) {
      this.mode = mode;
      this.screen = "playing";
      this.roundIndex = 0;
      this.results = [];
      this.achievedNewBestInMatch = false;
      this.lastReactionMs = null;
      this.lastOutcome = null;
      this.inputGuardUntilPerfMs = performance.now() + 320;
      if (mode === "single") {
        const chosen = getCharacterById(opponentId ?? this.singleOpponentId);
        this.singleOpponentId = chosen.id;
        this.matchOpponents = [chosen];
      } else if (mode === "five") {
        this.matchOpponents = Array.from({ length: 5 }, () => DEFAULT_CHARACTER);
      } else if (mode === "gauntlet3") {
        this.matchOpponents = pickRandomOpponents(3);
      } else {
        const chosen = getCharacterById(opponentId ?? this.customOpponentId);
        this.customOpponentId = chosen.id;
        this.matchOpponents = [chosen];
      }
      if (this.spaceHeld) {
        this.ignoreSpaceUntilRelease = true;
      }
      this.beginRound(0);
    }
    getTotalRounds() {
      return this.matchOpponents.length;
    }
    hasNextRoundAfterCurrent() {
      if (this.mode === "single" || this.mode === "custom") {
        return false;
      }
      if (this.mode === "gauntlet3") {
        const last = this.results[this.results.length - 1];
        if (last && !last.won) return false;
        return this.roundIndex + 1 < this.matchOpponents.length;
      }
      return this.roundIndex + 1 < this.matchOpponents.length;
    }
    beginRound(index) {
      this.roundIndex = index;
      this.currentOpponent = this.matchOpponents[index] ?? DEFAULT_CHARACTER;
      this.phase = "ready";
      this.phaseElapsedMs = 0;
      this.realLungeStarted = false;
      this.footworkSeed = Math.random() * Math.PI * 2;
      this.signalVisible = false;
      this.signalShownAtPerfMs = null;
      this.signalElapsedMs = 0;
      this.roundResolved = false;
      this.feintVisual = null;
      this.slash.active = false;
      this.renderer.clearPetals();
      const plan = this.buildRoundTimingPlan(this.currentOpponent);
      this.waitTargetMs = plan.waitTargetMs;
      this.scheduledFeints = plan.feints;
      this.ui.showMatchHud(
        this.mode,
        this.roundIndex,
        this.getTotalRounds(),
        this.currentOpponent,
        this.results
      );
      this.syncPublicState();
    }
    buildRoundTimingPlan(opponent) {
      if (opponent.occasionalFastMs && opponent.occasionalFastChance && Math.random() < opponent.occasionalFastChance) {
        return {
          waitTargetMs: opponent.occasionalFastMs,
          feints: []
        };
      }
      const waitMs = opponent.waitMinMs + Math.random() * Math.max(0, opponent.waitMaxMs - opponent.waitMinMs);
      const feintCount = opponent.feintCounts[Math.floor(Math.random() * opponent.feintCounts.length)] ?? 0;
      if (feintCount <= 0) {
        return { waitTargetMs: waitMs, feints: [] };
      }
      const minStartMs = 200;
      const hardEndMs = waitMs - REAL_LUNGE_MS - 240;
      const windowEndMs = opponent.lureEarly ? Math.min(waitMs * 0.5, hardEndMs) : hardEndMs;
      if (windowEndMs <= minStartMs + 140) {
        return { waitTargetMs: waitMs, feints: [] };
      }
      const span = windowEndMs - minStartMs;
      const slotLen = span / feintCount;
      const feintDuration = Math.min(340, Math.max(210, slotLen * 0.68));
      const events = [];
      let prevType = null;
      for (let i = 0; i < feintCount; i++) {
        const slotStart = minStartMs + i * slotLen;
        const jitterRoom = Math.max(12, slotLen - feintDuration - 24);
        const triggerOffsetMs = slotStart + Math.random() * jitterRoom;
        const roll = Math.random();
        let type;
        if (roll < 0.52) {
          type = "step_lunge";
        } else if (roll < 0.78) {
          type = "eye_cutin";
        } else {
          type = "white_petals";
        }
        if (prevType === "eye_cutin" && type === "eye_cutin") {
          type = "step_lunge";
        }
        prevType = type;
        events.push({
          type,
          triggerOffsetMs,
          durationMs: feintDuration,
          triggered: false
        });
      }
      return { waitTargetMs: waitMs, feints: events };
    }
    returnToTitle() {
      this.screen = "title";
      this.phase = "ready";
      this.currentOpponent = DEFAULT_CHARACTER;
      this.signalVisible = false;
      this.signalShownAtPerfMs = null;
      this.feintVisual = null;
      this.slash.active = false;
      this.renderer.clearPetals();
      this.ui.showTitle(this.bestTimeMs);
      this.syncPublicState();
    }
    handleStrikeInput(inputPerfMs) {
      if (this.screen !== "playing" || this.paused) return;
      if (this.phase === "resolved") {
        if (this.hasNextRoundAfterCurrent() && this.slash.elapsedMs >= MULTI_ROUND_MIN_ADVANCE_MS) {
          this.beginRound(this.roundIndex + 1);
        }
        return;
      }
      if (this.roundResolved) return;
      if (this.phase === "ready") {
        if (this.phaseElapsedMs < 250 || inputPerfMs < this.inputGuardUntilPerfMs) return;
        this.resolveRound("early", null);
        return;
      }
      if (this.phase === "waiting") {
        this.resolveRound("early", null);
        return;
      }
      if (this.phase === "signal") {
        const reactionMs = this.signalShownAtPerfMs !== null ? Math.max(1, inputPerfMs - this.signalShownAtPerfMs) : Math.max(1, this.signalElapsedMs);
        const outcome = reactionMs <= WIN_THRESHOLD_MS ? "win" : "slow";
        this.resolveRound(outcome, reactionMs);
      }
    }
    resolveRound(outcome, reactionMs) {
      if (this.roundResolved) return;
      this.roundResolved = true;
      this.phase = "resolved";
      this.phaseElapsedMs = 0;
      this.signalVisible = false;
      this.feintVisual = null;
      const won = outcome === "win";
      const rank = reactionMs !== null ? evaluateRank(reactionMs) : null;
      let isNewBest = false;
      if (reactionMs !== null && Number.isFinite(reactionMs) && reactionMs > 0) {
        if (this.bestTimeMs === null || reactionMs < this.bestTimeMs) {
          this.bestTimeMs = Math.round(reactionMs);
          isNewBest = true;
          this.achievedNewBestInMatch = true;
          void saveBestTimeMs(this.bestTimeMs);
        }
      }
      const roundResult = {
        roundIndex: this.roundIndex,
        opponentId: this.currentOpponent.id,
        opponentName: this.currentOpponent.name,
        outcome,
        won,
        reactionMs: reactionMs !== null ? Math.round(reactionMs) : null,
        rank
      };
      this.results.push(roundResult);
      this.lastReactionMs = roundResult.reactionMs;
      this.lastOutcome = outcome;
      let stampChar = "\u52DD";
      let stampSubText = "";
      let reactionText = "";
      if (outcome === "win" && reactionMs !== null) {
        stampChar = "\u52DD";
        reactionText = formatSeconds(reactionMs);
        stampSubText = `\u898B\u5207\u308A\u6210\u529F\u30FB${rank}`;
      } else if (outcome === "slow" && reactionMs !== null) {
        stampChar = "\u9045";
        reactionText = formatSeconds(reactionMs);
        stampSubText = `\u898B\u5207\u308A\u9045\u308C\u30FB${rank}`;
      } else if (outcome === "early") {
        stampChar = "\u65E9";
        reactionText = "\u304A\u624B\u4ED8\u304D";
        stampSubText = "\u65E9\u62BC\u3057\u5373\u8CA0\u3051";
      } else {
        stampChar = "\u8CA0";
        reactionText = "\u6642\u9593\u5207\u308C";
        stampSubText = "2.000\u79D2\u7D4C\u904E";
      }
      const isMulti = this.mode === "five" || this.mode === "gauntlet3";
      this.slash = {
        active: true,
        elapsedMs: 0,
        durationMs: isMulti ? MULTI_ROUND_RESOLVE_AUTO_MS : SINGLE_RESOLVE_MS,
        isSuccess: won,
        stampChar,
        stampSubText,
        reactionText,
        isNewBest
      };
      if (outcome === "win" || outcome === "slow") {
        this.renderer.spawnSlashPetals(won);
      }
      try {
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
          navigator.vibrate(won ? 18 : 30);
        }
      } catch {
      }
      this.ui.showMatchHud(
        this.mode,
        this.roundIndex,
        this.getTotalRounds(),
        this.currentOpponent,
        this.results
      );
      this.syncPublicState();
    }
    finishMatchToResult() {
      this.screen = "gameover";
      this.slash.active = false;
      this.signalVisible = false;
      this.feintVisual = null;
      this.ui.showResult(
        this.mode,
        this.currentOpponent,
        this.results,
        this.bestTimeMs,
        this.achievedNewBestInMatch
      );
      this.syncPublicState();
    }
    stepSimulation(dtMs, framePerfMs) {
      const dtSec = dtMs / 1e3;
      this.timeSec += dtSec;
      this.renderer.updateParticles(dtSec);
      if (this.screen !== "playing") {
        return;
      }
      this.phaseElapsedMs += dtMs;
      if (this.feintVisual) {
        this.feintVisual.elapsedMs += dtMs;
        if (this.feintVisual.elapsedMs >= this.feintVisual.durationMs) {
          this.feintVisual = null;
        }
      }
      if (this.phase === "ready") {
        if (this.phaseElapsedMs >= READY_BRIEF_MS) {
          this.phase = "waiting";
          this.phaseElapsedMs = 0;
        }
      } else if (this.phase === "waiting") {
        for (const f of this.scheduledFeints) {
          if (!f.triggered && this.phaseElapsedMs >= f.triggerOffsetMs) {
            f.triggered = true;
            this.feintVisual = {
              type: f.type,
              elapsedMs: 0,
              durationMs: f.durationMs
            };
            this.renderer.spawnFootDust("feint");
            if (f.type === "white_petals") {
              this.renderer.spawnFeintPetals();
            }
          }
        }
        const lungeStartMs = Math.max(0, this.waitTargetMs - REAL_LUNGE_MS);
        if (!this.realLungeStarted && this.phaseElapsedMs >= lungeStartMs) {
          this.realLungeStarted = true;
          this.feintVisual = null;
          this.renderer.spawnFootDust("lunge");
        }
        if (this.phaseElapsedMs >= this.waitTargetMs) {
          this.phase = "signal";
          this.phaseElapsedMs = 0;
          this.signalVisible = true;
          this.signalElapsedMs = 0;
          this.signalShownAtPerfMs = framePerfMs;
        }
      } else if (this.phase === "signal") {
        this.signalElapsedMs = this.signalShownAtPerfMs !== null ? Math.max(0, framePerfMs - this.signalShownAtPerfMs) : this.signalElapsedMs + dtMs;
        if (this.signalElapsedMs >= TIMEOUT_MS) {
          this.resolveRound("timeout", null);
        }
      } else if (this.phase === "resolved") {
        this.slash.elapsedMs += dtMs;
        if (this.slash.elapsedMs >= this.slash.durationMs) {
          if (this.hasNextRoundAfterCurrent()) {
            this.beginRound(this.roundIndex + 1);
          } else {
            this.finishMatchToResult();
          }
        }
      }
    }
    computeMotionSignals() {
      if (this.screen !== "playing" || this.phase !== "waiting") {
        return {
          footworkOffset: 0,
          feintLunge: 0,
          realLunge: this.phase === "signal" ? 1 : 0
        };
      }
      const t = this.phaseElapsedMs / 1e3;
      const footworkOffset = Math.sin(t * 2.55 + this.footworkSeed) * 0.72 + Math.sin(t * 5.2 + this.footworkSeed * 1.7) * 0.28;
      let feintLunge = 0;
      if (this.feintVisual) {
        const p = Math.min(1, this.feintVisual.elapsedMs / Math.max(1, this.feintVisual.durationMs));
        if (p < 0.38) {
          const u = p / 0.38;
          feintLunge = 1 - Math.pow(1 - u, 2);
        } else {
          const u = (p - 0.38) / 0.62;
          feintLunge = Math.pow(1 - u, 1.8);
        }
      }
      let realLunge = 0;
      const lungeStartMs = Math.max(0, this.waitTargetMs - REAL_LUNGE_MS);
      if (this.phaseElapsedMs >= lungeStartMs) {
        const denom = Math.max(1, this.waitTargetMs - lungeStartMs);
        const u = Math.min(1, (this.phaseElapsedMs - lungeStartMs) / denom);
        realLunge = 1 - Math.pow(1 - u, 2.2);
      }
      return { footworkOffset, feintLunge, realLunge };
    }
    renderFrame() {
      const motion = this.computeMotionSignals();
      const isMulti = this.mode === "five" || this.mode === "gauntlet3";
      this.renderer.render({
        screen: this.screen,
        phase: this.phase,
        opponent: this.currentOpponent,
        timeSec: this.timeSec,
        phaseElapsedMs: this.phaseElapsedMs,
        footworkOffset: motion.footworkOffset,
        feintLunge: motion.feintLunge,
        realLunge: motion.realLunge,
        signalVisible: this.signalVisible,
        signalElapsedMs: this.signalElapsedMs,
        feintVisual: this.feintVisual,
        slash: this.slash,
        isCoarsePointer: this.isCoarsePointer,
        canAdvanceMultiRound: this.phase === "resolved" && this.slash.elapsedMs >= MULTI_ROUND_MIN_ADVANCE_MS,
        isMultiRound: isMulti,
        hasNextRound: this.hasNextRoundAfterCurrent()
      });
    }
    startLoop() {
      const tick = (now) => {
        if (this.disposed) return;
        if (this.lastRafPerfMs === null) {
          this.lastRafPerfMs = now;
        }
        const rawDt = now - this.lastRafPerfMs;
        this.lastRafPerfMs = now;
        const dtMs = Math.min(Math.max(rawDt, 0), 100);
        if (!this.paused) {
          const framePerfMs = performance.now();
          this.stepSimulation(dtMs, framePerfMs);
          this.syncPublicState();
        }
        this.renderFrame();
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }
    buildPublicState() {
      const wins = this.results.filter((r) => r.won).length;
      const totalRounds = this.getTotalRounds();
      return {
        screen: this.screen,
        score: wins,
        lives: this.mode === "five" ? Math.max(0, totalRounds - this.results.length) : this.screen === "gameover" ? 0 : 1,
        mode: this.mode,
        phase: this.phase,
        round: this.roundIndex + 1,
        totalRounds,
        wins,
        opponentId: this.currentOpponent.id,
        opponentName: this.currentOpponent.name,
        bestTimeMs: this.bestTimeMs,
        lastReactionMs: this.lastReactionMs,
        lastOutcome: this.lastOutcome,
        feintActive: this.feintVisual ? this.feintVisual.type : null,
        player: { x: LOGICAL_WIDTH / 2, y: LOGICAL_HEIGHT * 0.5 }
      };
    }
    syncPublicState() {
      if (window.game) {
        window.game.state = this.buildPublicState();
      }
    }
    registerWindowHandle() {
      window.game = {
        state: this.buildPublicState(),
        sim: (seconds) => {
          const totalMs = Math.max(0, seconds * 1e3);
          const step = 16.6667;
          let remaining = totalMs;
          let virtualNow = performance.now();
          while (remaining > 0) {
            const dt = Math.min(step, remaining);
            virtualNow += dt;
            this.stepSimulation(dt, virtualNow);
            remaining -= dt;
          }
          this.syncPublicState();
          this.renderFrame();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
          this.lastRafPerfMs = null;
        }
      };
    }
  };

  // src/main.ts
  function loadImage(src) {
    return new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(img);
      img.src = src;
    });
  }
  async function boot() {
    const canvas = document.getElementById("game-canvas");
    if (!canvas) {
      throw new Error("Missing #game-canvas element");
    }
    const atlasImg = await loadImage("assets/dojo14-atlas.png");
    new SetsunaGame(canvas, atlasImg);
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      void boot();
    });
  } else {
    void boot();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2NoYXJhY3RlcnMudHMiLCAiLi4vc3JjL2Rvam9SZW5kZXJlci50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtLnRzIiwgIi4uL3NyYy9zdG9yYWdlLnRzIiwgIi4uL3NyYy90eXBlcy50cyIsICIuLi9zcmMvdWkudHMiLCAiLi4vc3JjL2dhbWUudHMiLCAiLi4vc3JjL21haW4udHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImV4cG9ydCBpbnRlcmZhY2UgQ2hhcmFjdGVyU3BlYyB7XG4gIGlkOiBzdHJpbmc7XG4gIG5hbWU6IHN0cmluZztcbiAgY29sOiBudW1iZXI7IC8vIDAuLjZcbiAgcm93OiBudW1iZXI7IC8vIDAuLjFcbiAgd2FpdE1pbk1zOiBudW1iZXI7XG4gIHdhaXRNYXhNczogbnVtYmVyO1xuICBmZWludENvdW50czogcmVhZG9ubHkgbnVtYmVyW107XG4gIHN0eWxlVGFnOiBzdHJpbmc7XG4gIHF1b3RlOiBzdHJpbmc7XG4gIC8qKiBUcnVlIGZvciBjaGFyYWN0ZXJzIHdob3NlIGZlaW50cyBhcmUgY29uY2VudHJhdGVkIGluIHRoZSBmaXJzdCBoYWxmIG9mIHRoZSB3YWl0IChcdTVGNjlcdTYxMUIpICovXG4gIGx1cmVFYXJseT86IGJvb2xlYW47XG4gIC8qKiBPY2Nhc2lvbmFsIGZhc3QgcnVzaCBkdXJhdGlvbiBpbiBtcyAoXHU3RjhFXHU3QTdBOiA1MzBtcykgKi9cbiAgb2NjYXNpb25hbEZhc3RNcz86IG51bWJlcjtcbiAgLyoqIFByb2JhYmlsaXR5IG9mIHRyaWdnZXJpbmcgb2NjYXNpb25hbCBmYXN0IHJ1c2ggKi9cbiAgb2NjYXNpb25hbEZhc3RDaGFuY2U/OiBudW1iZXI7XG59XG5cbmV4cG9ydCBjb25zdCBBVExBU19DT0xTID0gNztcbmV4cG9ydCBjb25zdCBBVExBU19ST1dTID0gMjtcblxuZXhwb3J0IGNvbnN0IENIQVJBQ1RFUlM6IHJlYWRvbmx5IENoYXJhY3RlclNwZWNbXSA9IFtcbiAgLy8gUm93IDAgKHRvcCByb3csIGxlZnQgdG8gcmlnaHQpXG4gIHtcbiAgICBpZDogJ2FhX2hpbmEnLFxuICAgIG5hbWU6ICdcdTdEQ0JcdTU5NDgnLFxuICAgIGNvbDogMCxcbiAgICByb3c6IDAsXG4gICAgd2FpdE1pbk1zOiAxMjUwLFxuICAgIHdhaXRNYXhNczogMjMwMCxcbiAgICBmZWludENvdW50czogWzAsIDAsIDAsIDFdLFxuICAgIHN0eWxlVGFnOiAnXHU3RDIwXHU3NkY0XHUzMDZBXHU0RTAwXHU1OTJBXHU1MjAwJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1MzA3RVx1MzA2M1x1MzA1OVx1MzA1MFx1NTNDMlx1MzA4QVx1MzA3RVx1MzA1OVx1RkYwMVx1NzZFRVx1MzA5Mlx1OTZFMlx1MzA1NVx1MzA2QVx1MzA0NFx1MzA2N1x1MzA0Rlx1MzA2MFx1MzA1NVx1MzA0NFx1MzA2RFx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FiX2FpJyxcbiAgICBuYW1lOiAnXHU4NUNEJyxcbiAgICBjb2w6IDEsXG4gICAgcm93OiAwLFxuICAgIHdhaXRNaW5NczogMTkwMCxcbiAgICB3YWl0TWF4TXM6IDI5MDAsXG4gICAgZmVpbnRDb3VudHM6IFsxLCAxLCAwXSxcbiAgICBzdHlsZVRhZzogJ1x1OTc1OVx1MzA0Qlx1MzA2QVx1NjNGQVx1MzA1NVx1MzA3Nlx1MzA4QScsXG4gICAgcXVvdGU6ICdcdTMwMENcdTZDRTJcdTdEMEJcdTMwNkJcdTYwRDFcdTMwOEZcdTMwNUFcdTMwMDFcdTY3MkNcdTU0N0RcdTMwNkVcdTRFMDBcdTZCNjlcdTMwNjBcdTMwNTFcdTMwOTJcdTg5OEJcdTY5NzVcdTMwODFcdTMwNjZcdTMwMEQnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdhY19taWRvcmknLFxuICAgIG5hbWU6ICdcdTdGRTAnLFxuICAgIGNvbDogMixcbiAgICByb3c6IDAsXG4gICAgd2FpdE1pbk1zOiAzMjAwLFxuICAgIHdhaXRNYXhNczogNDYwMCxcbiAgICBmZWludENvdW50czogWzAsIDFdLFxuICAgIHN0eWxlVGFnOiAnXHUzMDU4XHUzMDYzXHUzMDRGXHUzMDhBXHU5NTc3XHU1Rjg1XHUzMDYxJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1NzEyNlx1MzA4QVx1MzA2Rlx1Nzk4MVx1NzI2OVx1MzA2N1x1MzA1OVx1MzAwMlx1NTQ3Q1x1NTQzOFx1MzA5Mlx1NkRGMVx1MzA0Rlx1NjU3NFx1MzA0OFx1MzA2Nlx1MjAyNlx1MjAyNlx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FkX2tvZ2FuZScsXG4gICAgbmFtZTogJ1x1MzA1M1x1MzA0Q1x1MzA2RCcsXG4gICAgY29sOiAzLFxuICAgIHJvdzogMCxcbiAgICB3YWl0TWluTXM6IDEzNTAsXG4gICAgd2FpdE1heE1zOiAyMDUwLFxuICAgIGZlaW50Q291bnRzOiBbMSwgMiwgMV0sXG4gICAgc3R5bGVUYWc6ICdcdThFRkRcdTVGRUJcdTMwRDVcdTMwQTdcdTMwQTRcdTMwRjNcdTMwQzgnLFxuICAgIHF1b3RlOiAnXHUzMDBDXHUzMDc1XHUzMDc1XHUzMDYzXHUzMDAxXHUzMDVEXHUzMDZFXHU4REIzXHU5MDRCXHUzMDczXHUzMDAxXHU4OThCXHU1MjA3XHUzMDhDXHUzMDhCXHUzMDRCXHUzMDZBXHVGRjFGXHUzMDBEJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYWVfa29oYWt1JyxcbiAgICBuYW1lOiAnXHU3NDI1XHU3M0MwJyxcbiAgICBjb2w6IDQsXG4gICAgcm93OiAwLFxuICAgIHdhaXRNaW5NczogNDgwLFxuICAgIHdhaXRNYXhNczogOTIwLFxuICAgIGZlaW50Q291bnRzOiBbMF0sXG4gICAgc3R5bGVUYWc6ICdcdTk2RkJcdTUxNDlcdTMwRkJcdTkwMUZcdTY1M0InLFxuICAgIHF1b3RlOiAnXHUzMDBDXHU0RTAwXHU3N0FDXHUzMDY3XHU2QzdBXHUzMDgxXHUzMDhCXHUzMDg4XHVGRjAxXHU2OUNCXHUzMDQ4XHUzMDVGXHU3N0FDXHU5NTkzXHUzMDRCXHUzMDg5XHU2QzE3XHUzMDkyXHUzMDY0XHUzMDUxXHUzMDY2XHVGRjAxXHUzMDBEJyxcbiAgfSxcbiAge1xuICAgIGlkOiAnYWZfbWFuYWthJyxcbiAgICBuYW1lOiAnXHU3NzFGXHU4MkIxJyxcbiAgICBjb2w6IDUsXG4gICAgcm93OiAwLFxuICAgIHdhaXRNaW5NczogODgwLFxuICAgIHdhaXRNYXhNczogMTg1MCxcbiAgICBmZWludENvdW50czogWzAsIDFdLFxuICAgIHN0eWxlVGFnOiAnXHU5MkVEXHUzMDQ0XHU1MTQ4XHU2MjRCJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1OEZGN1x1MzA0Nlx1OTU5M1x1MzA2Rlx1NEUwRVx1MzA0OFx1MzA3RVx1MzA1Qlx1MzA5M1x1MzAwMlx1NEUwMFx1NkMxN1x1MzA2Qlx1OEUwRlx1MzA3Rlx1OEZCQ1x1MzA3Rlx1MzA3RVx1MzA1OVx1MzA4OFx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FnX3l1a2lubycsXG4gICAgbmFtZTogJ1x1OTZFQVx1NEU0MycsXG4gICAgY29sOiA2LFxuICAgIHJvdzogMCxcbiAgICB3YWl0TWluTXM6IDI4MDAsXG4gICAgd2FpdE1heE1zOiA0NTAwLFxuICAgIGZlaW50Q291bnRzOiBbMiwgMiwgMV0sXG4gICAgc3R5bGVUYWc6ICdcdTUxQjdcdTk3NTlcdTMwNkFcdTcyN0RcdTUyMzYnLFxuICAgIHF1b3RlOiAnXHUzMDBDXHU5NkVBXHUzMDZFXHUzMDg4XHUzMDQ2XHUzMDZCXHU5NzU5XHUzMDRCXHUzMDZCXHUyMDI2XHUyMDI2XHUzMDUxXHUzMDhDXHUzMDY5XHU4QTk4XHUzMDQ0XHUzMDZCXHUzMDZGXHU2QzE3XHUzMDkyXHUzMDY0XHUzMDUxXHUzMDY2XHUzMDBEJyxcbiAgfSxcblxuICAvLyBSb3cgMSAoYm90dG9tIHJvdywgbGVmdCB0byByaWdodClcbiAge1xuICAgIGlkOiAnYWhfbWlzb3JhJyxcbiAgICBuYW1lOiAnXHU3RjhFXHU3QTdBJyxcbiAgICBjb2w6IDAsXG4gICAgcm93OiAxLFxuICAgIHdhaXRNaW5NczogNjUwLFxuICAgIHdhaXRNYXhNczogNDIwMCxcbiAgICBmZWludENvdW50czogWzAsIDEsIDIsIDNdLFxuICAgIHN0eWxlVGFnOiAnXHU4MUVBXHU1NzI4XHUzMEZCXHU2NjQyXHUzMDA1XHU5MDFGXHU2NTNCJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1NzEyNlx1MzA4OVx1MzA1QVx1MzAwMVx1OEUwRlx1MzA3Rlx1OEZCQ1x1MzA3Rlx1MzA2RVx1OTgwMlx1NzBCOVx1MzA2RVx1MzAwRVx1RkYwMVx1MzAwRlx1MzA5Mlx1MzA4OFx1MzA0Rlx1ODk4Qlx1MzA2Nlx1MzA0Rlx1MzA2MFx1MzA1NVx1MzA0NFx1MzA2RFx1MzAwRCcsXG4gICAgb2NjYXNpb25hbEZhc3RNczogNTMwLFxuICAgIG9jY2FzaW9uYWxGYXN0Q2hhbmNlOiAwLjIyLFxuICB9LFxuICB7XG4gICAgaWQ6ICdhaV95b3pvcmEnLFxuICAgIG5hbWU6ICdcdTU5MUNcdTdBN0EnLFxuICAgIGNvbDogMSxcbiAgICByb3c6IDEsXG4gICAgd2FpdE1pbk1zOiAzNzAwLFxuICAgIHdhaXRNYXhNczogNTQwMCxcbiAgICBmZWludENvdW50czogWzAsIDAsIDFdLFxuICAgIHN0eWxlVGFnOiAnXHU5NzU5XHU1QkMyXHUzMDZFXHU2OTc1XHUzMDdGJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1OTU3N1x1MzA0NFx1OTc1OVx1NUJDMlx1MzA2Qlx1ODAxMFx1MzA0OFx1MzA4OVx1MzA4Q1x1MzA3RVx1MzA1OVx1MzA0Qlx1MjAyNlx1MjAyNlx1RkYxRlx1NEVDQVx1MzA2N1x1MzA2Rlx1MzA0Mlx1MzA4QVx1MzA3RVx1MzA1Qlx1MzA5M1x1MzA4OFx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FqX21vbW8nLFxuICAgIG5hbWU6ICdcdTY4NDMnLFxuICAgIGNvbDogMixcbiAgICByb3c6IDEsXG4gICAgd2FpdE1pbk1zOiAxOTAwLFxuICAgIHdhaXRNYXhNczogMzA1MCxcbiAgICBmZWludENvdW50czogWzIsIDMsIDJdLFxuICAgIHN0eWxlVGFnOiAnXHU5MDIzXHU3RDlBXHUzMEQ1XHUzMEE3XHUzMEE0XHUzMEYzXHUzMEM4JyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1MzA0OFx1MzA0NFx1MzA2M1x1MzAwMVx1MzA2QVx1MzA5M1x1MzA2MVx1MzA4M1x1MzA2M1x1MzA2Nlx1RkYwMVx1NjcyQ1x1NzI2OVx1MzA2Rlx1MzA2MVx1MzA4M1x1MzA5M1x1MzA2OFx1ODk4Qlx1MzA2Nlx1MzA2RFx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FrX2F5YW1lJyxcbiAgICBuYW1lOiAnXHU1RjY5XHU2MTFCJyxcbiAgICBjb2w6IDMsXG4gICAgcm93OiAxLFxuICAgIHdhaXRNaW5NczogMjkwMCxcbiAgICB3YWl0TWF4TXM6IDQ0MDAsXG4gICAgZmVpbnRDb3VudHM6IFsxLCAyXSxcbiAgICBzdHlsZVRhZzogJ1x1NTI0RFx1NTM0QVx1MzA2Qlx1OEE5OFx1MzA0NicsXG4gICAgcXVvdGU6ICdcdTMwMENcdTUxNDhcdTMwNkJcdTRFRDVcdTYzOUJcdTMwNTFcdTMwNjZcdTMwN0ZcdTMwN0VcdTMwNTlcdTMwNkRcdTMwMDJcdTMwNURcdTMwNkVcdTVGOENcdTMwNENcdTY3MkNcdTU0N0RcdTMwNjdcdTMwNTlcdTMwOEZcdTMwMEQnLFxuICAgIGx1cmVFYXJseTogdHJ1ZSxcbiAgfSxcbiAge1xuICAgIGlkOiAnYWxfc2F0b21pJyxcbiAgICBuYW1lOiAnXHU5MUNDXHU3RjhFJyxcbiAgICBjb2w6IDQsXG4gICAgcm93OiAxLFxuICAgIHdhaXRNaW5NczogMjEwMCxcbiAgICB3YWl0TWF4TXM6IDM1MDAsXG4gICAgZmVpbnRDb3VudHM6IFswXSxcbiAgICBzdHlsZVRhZzogJ1x1NzcxRlx1MzA2M1x1NTQxMVx1NTJERFx1OENBMCcsXG4gICAgcXVvdGU6ICdcdTMwMENcdTVDMEZcdTdEMzBcdTVERTVcdTMwNkFcdTMwNTdcdTMwMDJcdTZCNjNcdTMwMDVcdTU4MDJcdTMwMDVcdTMwMDFcdTRFMDBcdTU5MkFcdTUyMDBcdTMwNjdcdTUzQzJcdTMwOEFcdTMwN0VcdTMwNTdcdTMwODdcdTMwNDZcdTMwMEQnLFxuICB9LFxuICB7XG4gICAgaWQ6ICdhbV9tb2UnLFxuICAgIG5hbWU6ICdcdTg0MEMnLFxuICAgIGNvbDogNSxcbiAgICByb3c6IDEsXG4gICAgd2FpdE1pbk1zOiAxNTUwLFxuICAgIHdhaXRNYXhNczogMzIwMCxcbiAgICBmZWludENvdW50czogWzEsIDEsIDJdLFxuICAgIHN0eWxlVGFnOiAnXHU1OTA5XHU1RTdCXHUzMDZFXHU4REIzXHU5MDRCXHUzMDczJyxcbiAgICBxdW90ZTogJ1x1MzAwQ1x1ODg0Q1x1MzA0RFx1MzA3RVx1MzA1OVx1MzA4OFx1MjAyNlx1MjAyNlx1MzA0Mlx1MzAwMVx1MzA3RVx1MzA2MFx1MzA2N1x1MzA1N1x1MzA1Rlx1RkYwMVx1MzA4OFx1MzA0Rlx1ODk4Qlx1MzA2Nlx1MzA0Rlx1MzA2MFx1MzA1NVx1MzA0NFx1MzA2RFx1MzAwRCcsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2FuX2NoYWtvJyxcbiAgICBuYW1lOiAnXHUzMEMxXHUzMEUzXHUzMEIzJyxcbiAgICBjb2w6IDYsXG4gICAgcm93OiAxLFxuICAgIHdhaXRNaW5NczogMjgwMCxcbiAgICB3YWl0TWF4TXM6IDQzMDAsXG4gICAgZmVpbnRDb3VudHM6IFszLCA0LCA1XSxcbiAgICBzdHlsZVRhZzogJ1x1NjAxMlx1NkQ5Qlx1MzA2RVx1MzBENVx1MzBBN1x1MzBBNFx1MzBGM1x1MzBDOCcsXG4gICAgcXVvdGU6ICdcdTMwMENcdTMwRDVcdTMwQTdcdTMwQTRcdTMwRjNcdTMwQzhcdTc5NkRcdTMwOEFcdTMwNjBcdTMwODhcdUZGMDFcdThENjRcdTMwNDRcdTMwMEVcdUZGMDFcdTMwMEZcdTMwNENcdTUxRkFcdTMwOEJcdTMwN0VcdTMwNjdcdTYyMTFcdTYxNjJcdTMwNTdcdTMwNjZcdTMwNkRcdUZGMDFcdTMwMEQnLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfQ0hBUkFDVEVSOiBDaGFyYWN0ZXJTcGVjID1cbiAgQ0hBUkFDVEVSUy5maW5kKChjKSA9PiBjLmlkID09PSAnYWhfbWlzb3JhJykgPz8gQ0hBUkFDVEVSU1s3XTtcblxuZXhwb3J0IGZ1bmN0aW9uIGdldENoYXJhY3RlckJ5SWQoaWQ6IHN0cmluZyk6IENoYXJhY3RlclNwZWMge1xuICByZXR1cm4gQ0hBUkFDVEVSUy5maW5kKChjKSA9PiBjLmlkID09PSBpZCkgPz8gREVGQVVMVF9DSEFSQUNURVI7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBwaWNrUmFuZG9tT3Bwb25lbnRzKGNvdW50OiBudW1iZXIpOiBDaGFyYWN0ZXJTcGVjW10ge1xuICBjb25zdCBwb29sID0gWy4uLkNIQVJBQ1RFUlNdO1xuICBmb3IgKGxldCBpID0gcG9vbC5sZW5ndGggLSAxOyBpID4gMDsgaS0tKSB7XG4gICAgY29uc3QgaiA9IE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIChpICsgMSkpO1xuICAgIGNvbnN0IHRtcCA9IHBvb2xbaV07XG4gICAgcG9vbFtpXSA9IHBvb2xbal07XG4gICAgcG9vbFtqXSA9IHRtcDtcbiAgfVxuICByZXR1cm4gcG9vbC5zbGljZSgwLCBNYXRoLm1pbihjb3VudCwgcG9vbC5sZW5ndGgpKTtcbn1cbiIsICJpbXBvcnQgeyBBVExBU19DT0xTLCBBVExBU19ST1dTLCB0eXBlIENoYXJhY3RlclNwZWMgfSBmcm9tICcuL2NoYXJhY3RlcnMnO1xuaW1wb3J0IHR5cGUgeyBBY3RpdmVGZWludFZpc3VhbCwgTWF0Y2hQaGFzZSwgU2NyZWVuU3RhdGUsIFNsYXNoRWZmZWN0U3RhdGUgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IExPR0lDQUxfV0lEVEggPSA1NDA7XG5leHBvcnQgY29uc3QgTE9HSUNBTF9IRUlHSFQgPSA5NjA7XG5cbmNvbnN0IFNFUklGX0ZPTlQgPVxuICAnXCJZdSBNaW5jaG9cIiwgXCJIaXJhZ2lubyBNaW5jaG8gUHJvTlwiLCBcIk5vdG8gU2VyaWYgQ0pLIEpQXCIsIFwiTm90byBTZXJpZiBKUFwiLCBcIk1TIFBNaW5jaG9cIiwgR2VvcmdpYSwgc2VyaWYnO1xuXG5pbnRlcmZhY2UgRHVzdE1vdGUge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgcjogbnVtYmVyO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICBhbHBoYTogbnVtYmVyO1xuICBwaGFzZTogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgUGV0YWwge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgc2l6ZTogbnVtYmVyO1xuICByb3Q6IG51bWJlcjtcbiAgdnJvdDogbnVtYmVyO1xuICBhbHBoYTogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgdGludDogJ3doaXRlJyB8ICdnb2xkJyB8ICdibHVzaCc7XG59XG5cbmludGVyZmFjZSBGbG9vclB1ZmYge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdng6IG51bWJlcjtcbiAgdnk6IG51bWJlcjtcbiAgcjogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZW5kZXJDb250ZXh0U3RhdGUge1xuICBzY3JlZW46IFNjcmVlblN0YXRlO1xuICBwaGFzZTogTWF0Y2hQaGFzZTtcbiAgb3Bwb25lbnQ6IENoYXJhY3RlclNwZWM7XG4gIHRpbWVTZWM6IG51bWJlcjtcbiAgcGhhc2VFbGFwc2VkTXM6IG51bWJlcjtcbiAgZm9vdHdvcmtPZmZzZXQ6IG51bWJlcjsgLy8gLTEuLisxIHN1YnRsZSBmb3J3YXJkL2JhY2sgZm9vdHdvcmsgZHVyaW5nIHdhaXRpbmdcbiAgZmVpbnRMdW5nZTogbnVtYmVyOyAvLyAwLi4xIGZha2Ugc3RlcC1pbiBhbW91bnQgZHVyaW5nIGZlaW50XG4gIHJlYWxMdW5nZTogbnVtYmVyOyAvLyAwLi4xIGRlY2lzaXZlIGZvcndhcmQgbHVuZ2UgcGVha2luZyBhdCByZWQgXCIhXCJcbiAgc2lnbmFsVmlzaWJsZTogYm9vbGVhbjtcbiAgc2lnbmFsRWxhcHNlZE1zOiBudW1iZXI7XG4gIGZlaW50VmlzdWFsOiBBY3RpdmVGZWludFZpc3VhbCB8IG51bGw7XG4gIHNsYXNoOiBTbGFzaEVmZmVjdFN0YXRlO1xuICBpc0NvYXJzZVBvaW50ZXI6IGJvb2xlYW47XG4gIGNhbkFkdmFuY2VNdWx0aVJvdW5kOiBib29sZWFuO1xuICBpc011bHRpUm91bmQ6IGJvb2xlYW47XG4gIGhhc05leHRSb3VuZDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIERvam9SZW5kZXJlciB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRDtcbiAgcHJpdmF0ZSBhdGxhc0ltZzogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGF0bGFzUmVhZHkgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ0NhY2hlOiBIVE1MQ2FudmFzRWxlbWVudCB8IG51bGwgPSBudWxsO1xuXG4gIHByaXZhdGUgZHVzdE1vdGVzOiBEdXN0TW90ZVtdID0gW107XG4gIHByaXZhdGUgcGV0YWxzOiBQZXRhbFtdID0gW107XG4gIHByaXZhdGUgZmxvb3JQdWZmczogRmxvb3JQdWZmW10gPSBbXTtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJywgeyBhbHBoYTogZmFsc2UgfSk7XG4gICAgaWYgKCFjdHgpIHtcbiAgICAgIHRocm93IG5ldyBFcnJvcignQ2FudmFzIDJEIGNvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICB9XG4gICAgdGhpcy5jdHggPSBjdHg7XG4gICAgdGhpcy5pbml0RHVzdE1vdGVzKCk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgICB0aGlzLmJha2VTdGF0aWNEb2pvKCk7XG4gIH1cblxuICBwdWJsaWMgc2V0QXRsYXNJbWFnZShpbWc6IEhUTUxJbWFnZUVsZW1lbnQpOiB2b2lkIHtcbiAgICB0aGlzLmF0bGFzSW1nID0gaW1nO1xuICAgIHRoaXMuYXRsYXNSZWFkeSA9IGltZy5jb21wbGV0ZSAmJiBpbWcubmF0dXJhbFdpZHRoID4gMCAmJiBpbWcubmF0dXJhbEhlaWdodCA+IDA7XG4gIH1cblxuICBwdWJsaWMgcmVzaXplKCk6IHZvaWQge1xuICAgIGNvbnN0IGRwciA9IE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpO1xuICAgIHRoaXMuY2FudmFzLndpZHRoID0gTWF0aC5yb3VuZChMT0dJQ0FMX1dJRFRIICogZHByKTtcbiAgICB0aGlzLmNhbnZhcy5oZWlnaHQgPSBNYXRoLnJvdW5kKExPR0lDQUxfSEVJR0hUICogZHByKTtcbiAgICB0aGlzLmN0eC5zZXRUcmFuc2Zvcm0oZHByLCAwLCAwLCBkcHIsIDAsIDApO1xuICB9XG5cbiAgcHVibGljIHNwYXduRm9vdER1c3QoaW50ZW5zaXR5OiAnZmVpbnQnIHwgJ2x1bmdlJyk6IHZvaWQge1xuICAgIGNvbnN0IGNvdW50ID0gaW50ZW5zaXR5ID09PSAnbHVuZ2UnID8gMTIgOiA2O1xuICAgIGNvbnN0IGJhc2VZID0gaW50ZW5zaXR5ID09PSAnbHVuZ2UnID8gNzE1IDogNjg1O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgZGlyID0gaSAlIDIgPT09IDAgPyAtMSA6IDE7XG4gICAgICBjb25zdCBzcGVlZCA9IChpbnRlbnNpdHkgPT09ICdsdW5nZScgPyA5NSA6IDU1KSArIE1hdGgucmFuZG9tKCkgKiA3NTtcbiAgICAgIHRoaXMuZmxvb3JQdWZmcy5wdXNoKHtcbiAgICAgICAgeDogTE9HSUNBTF9XSURUSCAvIDIgKyBkaXIgKiAoMjggKyBNYXRoLnJhbmRvbSgpICogNDQpLFxuICAgICAgICB5OiBiYXNlWSArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE4LFxuICAgICAgICB2eDogZGlyICogc3BlZWQsXG4gICAgICAgIHZ5OiAtMTIgLSBNYXRoLnJhbmRvbSgpICogMjgsXG4gICAgICAgIHI6IChpbnRlbnNpdHkgPT09ICdsdW5nZScgPyAxMiA6IDgpICsgTWF0aC5yYW5kb20oKSAqIDEwLFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAwLjMyICsgTWF0aC5yYW5kb20oKSAqIDAuMjIsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc3Bhd25GZWludFBldGFscygpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDE2OyBpKyspIHtcbiAgICAgIGNvbnN0IHlCYXNlID0gMTcwICsgTWF0aC5yYW5kb20oKSAqIDQ0MDtcbiAgICAgIHRoaXMucGV0YWxzLnB1c2goe1xuICAgICAgICB4OiAtMzAgLSBNYXRoLnJhbmRvbSgpICogMTQwLFxuICAgICAgICB5OiB5QmFzZSxcbiAgICAgICAgdng6IDYyMCArIE1hdGgucmFuZG9tKCkgKiAzODAsXG4gICAgICAgIHZ5OiA2MCArIE1hdGgucmFuZG9tKCkgKiAxMzAsXG4gICAgICAgIHNpemU6IDcgKyBNYXRoLnJhbmRvbSgpICogNyxcbiAgICAgICAgcm90OiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIHZyb3Q6IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDExLFxuICAgICAgICBhbHBoYTogMC45MixcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC43MiArIE1hdGgucmFuZG9tKCkgKiAwLjM1LFxuICAgICAgICB0aW50OiAnd2hpdGUnLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNwYXduU2xhc2hQZXRhbHMoaXNTdWNjZXNzOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgY291bnQgPSBpc1N1Y2Nlc3MgPyAyNiA6IDEyO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgdCA9IE1hdGgucmFuZG9tKCk7XG4gICAgICBjb25zdCBzdGFydFggPSA2MCArIHQgKiA0MjA7XG4gICAgICBjb25zdCBzdGFydFkgPSA2NjAgLSB0ICogMzgwICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNzA7XG4gICAgICBjb25zdCBhbmdsZSA9IC1NYXRoLlBJICogMC4yMiArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuNDtcbiAgICAgIGNvbnN0IHNwZWVkID0gMTMwICsgTWF0aC5yYW5kb20oKSAqIDI5MDtcbiAgICAgIHRoaXMucGV0YWxzLnB1c2goe1xuICAgICAgICB4OiBzdGFydFgsXG4gICAgICAgIHk6IHN0YXJ0WSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZ2xlKSAqIHNwZWVkLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nbGUpICogc3BlZWQgLSA0MCxcbiAgICAgICAgc2l6ZTogNiArIE1hdGgucmFuZG9tKCkgKiA3LFxuICAgICAgICByb3Q6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgICAgdnJvdDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTAsXG4gICAgICAgIGFscGhhOiAwLjk1LFxuICAgICAgICBsaWZlOiAwLFxuICAgICAgICBtYXhMaWZlOiAxLjAgKyBNYXRoLnJhbmRvbSgpICogMC44LFxuICAgICAgICB0aW50OiBpc1N1Y2Nlc3MgPyAoTWF0aC5yYW5kb20oKSA8IDAuMjUgPyAnZ29sZCcgOiAnd2hpdGUnKSA6ICdibHVzaCcsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgY2xlYXJQZXRhbHMoKTogdm9pZCB7XG4gICAgdGhpcy5wZXRhbHMubGVuZ3RoID0gMDtcbiAgICB0aGlzLmZsb29yUHVmZnMubGVuZ3RoID0gMDtcbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGVQYXJ0aWNsZXMoZHRTZWM6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgbSBvZiB0aGlzLmR1c3RNb3Rlcykge1xuICAgICAgbS54ICs9IG0udnggKiBkdFNlYztcbiAgICAgIG0ueSArPSBtLnZ5ICogZHRTZWM7XG4gICAgICBtLnBoYXNlICs9IGR0U2VjICogMS40O1xuICAgICAgaWYgKG0ueCA+IExPR0lDQUxfV0lEVEggKyAxMikgbS54ID0gLTEyO1xuICAgICAgaWYgKG0ueSA8IDYwKSB7XG4gICAgICAgIG0ueSA9IDY2MDtcbiAgICAgICAgbS54ID0gTWF0aC5yYW5kb20oKSAqIExPR0lDQUxfV0lEVEg7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGV0YWxzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wZXRhbHNbaV07XG4gICAgICBwLmxpZmUgKz0gZHRTZWM7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSkge1xuICAgICAgICB0aGlzLnBldGFscy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgcC54ICs9IHAudnggKiBkdFNlYztcbiAgICAgIHAueSArPSBwLnZ5ICogZHRTZWM7XG4gICAgICBwLnZ5ICs9IDk1ICogZHRTZWM7XG4gICAgICBwLnZ4ICo9IE1hdGgucG93KDAuNDUsIGR0U2VjKTtcbiAgICAgIHAucm90ICs9IHAudnJvdCAqIGR0U2VjO1xuICAgIH1cblxuICAgIGZvciAobGV0IGkgPSB0aGlzLmZsb29yUHVmZnMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGYgPSB0aGlzLmZsb29yUHVmZnNbaV07XG4gICAgICBmLmxpZmUgKz0gZHRTZWM7XG4gICAgICBpZiAoZi5saWZlID49IGYubWF4TGlmZSkge1xuICAgICAgICB0aGlzLmZsb29yUHVmZnMuc3BsaWNlKGksIDEpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIGYueCArPSBmLnZ4ICogZHRTZWM7XG4gICAgICBmLnkgKz0gZi52eSAqIGR0U2VjO1xuICAgICAgZi52eCAqPSBNYXRoLnBvdygwLjIsIGR0U2VjKTtcbiAgICAgIGYuciArPSAxOCAqIGR0U2VjO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyByZW5kZXIoc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG5cbiAgICAvLyBTdWJ0bGUgY2FtZXJhIHNoYWtlIG9uIHNsYXNoIGltcGFjdFxuICAgIGlmIChzdGF0ZS5zbGFzaC5hY3RpdmUgJiYgc3RhdGUuc2xhc2guZWxhcHNlZE1zIDwgMjIwKSB7XG4gICAgICBjb25zdCBkZWNheSA9IDEgLSBzdGF0ZS5zbGFzaC5lbGFwc2VkTXMgLyAyMjA7XG4gICAgICBjb25zdCBhbXAgPSAoc3RhdGUuc2xhc2guaXNTdWNjZXNzID8gOSA6IDYpICogZGVjYXkgKiBkZWNheTtcbiAgICAgIGNvbnN0IHN4ID0gTWF0aC5zaW4oc3RhdGUuc2xhc2guZWxhcHNlZE1zICogMC4yOCkgKiBhbXA7XG4gICAgICBjb25zdCBzeSA9IE1hdGguY29zKHN0YXRlLnNsYXNoLmVsYXBzZWRNcyAqIDAuMzUpICogYW1wICogMC43O1xuICAgICAgY3R4LnRyYW5zbGF0ZShzeCwgc3kpO1xuICAgIH1cblxuICAgIC8vIDEuIFN0YXRpYyBtb3JuaW5nIGRvam8gYmFja2Ryb3AgKHNob2ppIGxpZ2h0LCBiZWFtcywgcG9saXNoZWQgZmxvb3Jib2FyZHMpXG4gICAgaWYgKHRoaXMuYmdDYWNoZSkge1xuICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmJnQ2FjaGUsIDAsIDAsIExPR0lDQUxfV0lEVEgsIExPR0lDQUxfSEVJR0hUKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMTgyMjM2JztcbiAgICAgIGN0eC5maWxsUmVjdCgwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG4gICAgfVxuXG4gICAgLy8gMi4gQW5pbWF0ZWQgc29mdCBtb3JuaW5nIHN1bmJlYW1zICYgZmxvYXRpbmcgc3VubGl0IGR1c3QgbW90ZXNcbiAgICB0aGlzLmRyYXdTdW5iZWFtc0FuZER1c3QoY3R4LCBzdGF0ZS50aW1lU2VjLCBzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzdGF0ZS5waGFzZSA9PT0gJ3dhaXRpbmcnKTtcblxuICAgIC8vIDMuIE9wcG9uZW50IGZ1bGwtYm9keSBzcHJpdGUgc2xpY2VkIGRpcmVjdGx5IGZyb20gZG9qbzE0LWF0bGFzLnBuZ1xuICAgIHRoaXMuZHJhd09wcG9uZW50KGN0eCwgc3RhdGUpO1xuXG4gICAgLy8gNC4gRmxvb3Igc3RlcCBkdXN0IHB1ZmZzXG4gICAgdGhpcy5kcmF3Rmxvb3JQdWZmcyhjdHgpO1xuXG4gICAgLy8gNS4gVGVuc2lvbiB2aWduZXR0ZSBkdXJpbmcgd2FpdGluZyAvIHN0YW5jZVxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAoc3RhdGUucGhhc2UgPT09ICdyZWFkeScgfHwgc3RhdGUucGhhc2UgPT09ICd3YWl0aW5nJykpIHtcbiAgICAgIHRoaXMuZHJhd1RlbnNpb25WaWduZXR0ZShjdHgsIHN0YXRlLnBoYXNlID09PSAnd2FpdGluZycgPyAwLjM0IDogMC4xOCk7XG4gICAgfVxuXG4gICAgLy8gNi4gRmVpbnQgdmlzdWFsIChleWUgY3V0LWluLCB3aGl0ZSBwZXRhbCBicmVlemUsIG9yIHN1YnRsZSBzdGVwLWluIHdpbmQpXG4gICAgaWYgKHN0YXRlLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHN0YXRlLmZlaW50VmlzdWFsKSB7XG4gICAgICB0aGlzLmRyYXdGZWludFZpc3VhbChjdHgsIHN0YXRlLmZlaW50VmlzdWFsLCBzdGF0ZS5vcHBvbmVudCk7XG4gICAgfVxuXG4gICAgLy8gNy4gRmx1dHRlcmluZyBwZXRhbHMgKGZlaW50ICYgc2xhc2ggYnVyc3QpXG4gICAgdGhpcy5kcmF3UGV0YWxzKGN0eCk7XG5cbiAgICAvLyA4LiBNYXRjaCBwcm9tcHRzIChcIlx1NjlDQlx1MzA0OFx1MjAyNlwiKVxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiAoc3RhdGUucGhhc2UgPT09ICdyZWFkeScgfHwgc3RhdGUucGhhc2UgPT09ICd3YWl0aW5nJykpIHtcbiAgICAgIHRoaXMuZHJhd1N0YW5jZU92ZXJsYXkoY3R4LCBzdGF0ZSk7XG4gICAgfVxuXG4gICAgLy8gOS4gUmVhbCBzaWduYWw6IEdpYW50IFZlcm1pbGlvbiBcdTMwMENcdUZGMDFcdTMwMEQgYXQgdGhlIHBlYWsgb2YgdGhlIGx1bmdlXG4gICAgaWYgKHN0YXRlLnNjcmVlbiA9PT0gJ3BsYXlpbmcnICYmIHN0YXRlLnNpZ25hbFZpc2libGUgJiYgc3RhdGUucGhhc2UgPT09ICdzaWduYWwnKSB7XG4gICAgICB0aGlzLmRyYXdWZXJtaWxpb25TaWduYWwoY3R4LCBzdGF0ZS5zaWduYWxFbGFwc2VkTXMpO1xuICAgIH1cblxuICAgIC8vIDEwLiBTbGFzaCBmbGFzaCwgc2lsdmVyLXdoaXRlIGRpYWdvbmFsIHN3b3JkIHNsYXNoLCBhbmQgY2FsbGlncmFwaGljIGluayB3aW4vbG9zcyBzdGFtcFxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzdGF0ZS5zbGFzaC5hY3RpdmUpIHtcbiAgICAgIHRoaXMuZHJhd1NsYXNoQW5kU3RhbXAoY3R4LCBzdGF0ZSk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgaW5pdER1c3RNb3RlcygpOiB2b2lkIHtcbiAgICB0aGlzLmR1c3RNb3RlcyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjg7IGkrKykge1xuICAgICAgdGhpcy5kdXN0TW90ZXMucHVzaCh7XG4gICAgICAgIHg6IE1hdGgucmFuZG9tKCkgKiBMT0dJQ0FMX1dJRFRILFxuICAgICAgICB5OiA4MCArIE1hdGgucmFuZG9tKCkgKiA1NjAsXG4gICAgICAgIHI6IDEuMCArIE1hdGgucmFuZG9tKCkgKiAyLjEsXG4gICAgICAgIHZ4OiA0ICsgTWF0aC5yYW5kb20oKSAqIDEwLFxuICAgICAgICB2eTogLTQgLSBNYXRoLnJhbmRvbSgpICogOCxcbiAgICAgICAgYWxwaGE6IDAuMTYgKyBNYXRoLnJhbmRvbSgpICogMC4zMixcbiAgICAgICAgcGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmFrZVN0YXRpY0Rvam8oKTogdm9pZCB7XG4gICAgY29uc3Qgb2ZmID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gICAgb2ZmLndpZHRoID0gTE9HSUNBTF9XSURUSDtcbiAgICBvZmYuaGVpZ2h0ID0gTE9HSUNBTF9IRUlHSFQ7XG4gICAgY29uc3QgY3R4ID0gb2ZmLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHJldHVybjtcblxuICAgIGNvbnN0IFcgPSBMT0dJQ0FMX1dJRFRIO1xuICAgIGNvbnN0IEggPSBMT0dJQ0FMX0hFSUdIVDtcbiAgICBjb25zdCBmbG9vclkgPSA2MzU7XG5cbiAgICAvLyBVcHBlciB3YWxsOiBkZWVwIHdhcm0gaW5kaWdvLXBsYXN0ZXIgYmFzZVxuICAgIGNvbnN0IHdhbGxHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIDAsIDAsIGZsb29yWSk7XG4gICAgd2FsbEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMTMxYzJlJyk7XG4gICAgd2FsbEdyYWQuYWRkQ29sb3JTdG9wKDAuMzUsICcjMWQyOTQwJyk7XG4gICAgd2FsbEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMjczMTQ1Jyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHdhbGxHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCBXLCBmbG9vclkpO1xuXG4gICAgLy8gQmFjayBzaG9qaSBzY3JlZW5zIChsZWZ0ICYgcmlnaHQgYnJpZ2h0IG1vcm5pbmcgbGlnaHQgcGFuZWxzKVxuICAgIGNvbnN0IHNob2ppVG9wID0gMTA0O1xuICAgIGNvbnN0IHNob2ppQm90dG9tID0gZmxvb3JZIC0gMzQ7XG4gICAgY29uc3QgZHJhd1Nob2ppUGFuZWwgPSAoeDogbnVtYmVyLCB5OiBudW1iZXIsIHc6IG51bWJlciwgaDogbnVtYmVyKSA9PiB7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHgsIHksIHggKyB3LCB5ICsgaCk7XG4gICAgICBnLmFkZENvbG9yU3RvcCgwLCAnI2ZmZjdlNicpO1xuICAgICAgZy5hZGRDb2xvclN0b3AoMC40NSwgJyNmMmU2Y2YnKTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICcjZDdjOGFlJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gZztcbiAgICAgIGN0eC5maWxsUmVjdCh4LCB5LCB3LCBoKTtcblxuICAgICAgY29uc3QgcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHggKyB3ICogMC41LCB5ICsgaCAqIDAuMywgMTAsIHggKyB3ICogMC41LCB5ICsgaCAqIDAuNCwgdyAqIDEuMSk7XG4gICAgICByYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjUwLCAyMzIsIDAuNzIpJyk7XG4gICAgICByYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgMjQwLCAyMDAsIDApJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gcmFkO1xuICAgICAgY3R4LmZpbGxSZWN0KHgsIHksIHcsIGgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSg1NCwgNDIsIDM0LCAwLjU1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGNvbnN0IGNvbHMgPSA0O1xuICAgICAgY29uc3Qgcm93cyA9IDk7XG4gICAgICBmb3IgKGxldCBjID0gMTsgYyA8IGNvbHM7IGMrKykge1xuICAgICAgICBjb25zdCBseCA9IHggKyAodyAvIGNvbHMpICogYztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKGx4LCB5KTtcbiAgICAgICAgY3R4LmxpbmVUbyhseCwgeSArIGgpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgICBmb3IgKGxldCByID0gMTsgciA8IHJvd3M7IHIrKykge1xuICAgICAgICBjb25zdCBseSA9IHkgKyAoaCAvIHJvd3MpICogcjtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHgubW92ZVRvKHgsIGx5KTtcbiAgICAgICAgY3R4LmxpbmVUbyh4ICsgdywgbHkpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMjUxZTFiJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSA1O1xuICAgICAgY3R4LnN0cm9rZVJlY3QoeCwgeSwgdywgaCk7XG4gICAgfTtcblxuICAgIGRyYXdTaG9qaVBhbmVsKDI4LCBzaG9qaVRvcCwgMTY2LCBzaG9qaUJvdHRvbSAtIHNob2ppVG9wKTtcbiAgICBkcmF3U2hvamlQYW5lbChXIC0gMTk0LCBzaG9qaVRvcCwgMTY2LCBzaG9qaUJvdHRvbSAtIHNob2ppVG9wKTtcblxuICAgIC8vIENlbnRlciBhbGNvdmUgKHRva29ub21hIC8gc2hvbWVuKVxuICAgIGNvbnN0IGFsY292ZVggPSAyMDA7XG4gICAgY29uc3QgYWxjb3ZlVyA9IFcgLSA0MDA7XG4gICAgY29uc3QgYWxjb3ZlR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBzaG9qaVRvcCwgMCwgZmxvb3JZKTtcbiAgICBhbGNvdmVHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzE2MjAzNScpO1xuICAgIGFsY292ZUdyYWQuYWRkQ29sb3JTdG9wKDAuNiwgJyMxYzI5NDInKTtcbiAgICBhbGNvdmVHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzE0MWMyZScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBhbGNvdmVHcmFkO1xuICAgIGN0eC5maWxsUmVjdChhbGNvdmVYLCBzaG9qaVRvcCwgYWxjb3ZlVywgZmxvb3JZIC0gc2hvamlUb3ApO1xuXG4gICAgLy8gSGFuZ2luZyBzY3JvbGwgKFwiXHU3MTIxXHU1RkMzXCIpXG4gICAgY29uc3Qgc2Nyb2xsVyA9IDk0O1xuICAgIGNvbnN0IHNjcm9sbEggPSAyNjA7XG4gICAgY29uc3Qgc2Nyb2xsWCA9IChXIC0gc2Nyb2xsVykgLyAyO1xuICAgIGNvbnN0IHNjcm9sbFkgPSBzaG9qaVRvcCArIDM0O1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzI2MzQ0Zic7XG4gICAgY3R4LmZpbGxSZWN0KHNjcm9sbFggLSA2LCBzY3JvbGxZIC0gOCwgc2Nyb2xsVyArIDEyLCBzY3JvbGxIICsgMTYpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIxNiwgMTgxLCAxMDIsIDAuNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgIGN0eC5zdHJva2VSZWN0KHNjcm9sbFggLSA2LCBzY3JvbGxZIC0gOCwgc2Nyb2xsVyArIDEyLCBzY3JvbGxIICsgMTYpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI2ViZTNkMic7XG4gICAgY3R4LmZpbGxSZWN0KHNjcm9sbFgsIHNjcm9sbFksIHNjcm9sbFcsIHNjcm9sbEgpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjQsIDM0LCA1NCwgMC4zNSknO1xuICAgIGN0eC5mb250ID0gYDcwMCA0NHB4ICR7U0VSSUZfRk9OVH1gO1xuICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgY3R4LmZpbGxUZXh0KCdcdTcxMjEnLCBXIC8gMiwgc2Nyb2xsWSArIDg2KTtcbiAgICBjdHguZmlsbFRleHQoJ1x1NUZDMycsIFcgLyAyLCBzY3JvbGxZICsgMTU4KTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjAxLCA1NiwgNDMsIDAuNTUpJztcbiAgICBjdHguZmlsbFJlY3Qoc2Nyb2xsWCArIDE4LCBzY3JvbGxZICsgMTk2LCAxNCwgMTQpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAvLyBXb29kZW4gYXJjaGl0ZWN0dXJhbCBiZWFtcyBhbmQgcGlsbGFyc1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzFiMTYxNSc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIFcsIHNob2ppVG9wKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMyYzIyMWQnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaG9qaVRvcCAtIDEyLCBXLCAxNik7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjYzhhNjVhJztcbiAgICBmb3IgKGNvbnN0IGd4IG9mIFsyNiwgMTk4LCBXIC0gMTk4LCBXIC0gMjZdKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGd4LCBzaG9qaVRvcCAtIDQsIDMuNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyMyMjFhMTcnO1xuICAgIGN0eC5maWxsUmVjdCgwLCBzaG9qaVRvcCwgMjgsIGZsb29yWSAtIHNob2ppVG9wKTtcbiAgICBjdHguZmlsbFJlY3QoVyAtIDI4LCBzaG9qaVRvcCwgMjgsIGZsb29yWSAtIHNob2ppVG9wKTtcbiAgICBjdHguZmlsbFJlY3QoMTk0LCBzaG9qaVRvcCwgOCwgZmxvb3JZIC0gc2hvamlUb3ApO1xuICAgIGN0eC5maWxsUmVjdChXIC0gMjAyLCBzaG9qaVRvcCwgOCwgZmxvb3JZIC0gc2hvamlUb3ApO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMjkyMDFiJztcbiAgICBjdHguZmlsbFJlY3QoMjgsIHNob2ppQm90dG9tLCBXIC0gNTYsIGZsb29yWSAtIHNob2ppQm90dG9tKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzYTJjMjQnO1xuICAgIGN0eC5maWxsUmVjdCgyOCwgc2hvamlCb3R0b20sIFcgLSA1NiwgNCk7XG5cbiAgICAvLyBQb2xpc2hlZCB3b29kZW4gZmxvb3Jib2FyZHNcbiAgICBjb25zdCBmbG9vckdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgZmxvb3JZLCAwLCBIKTtcbiAgICBmbG9vckdyYWQuYWRkQ29sb3JTdG9wKDAsICcjNGYzYTJhJyk7XG4gICAgZmxvb3JHcmFkLmFkZENvbG9yU3RvcCgwLjI4LCAnIzY2NGEzNCcpO1xuICAgIGZsb29yR3JhZC5hZGRDb2xvclN0b3AoMC43LCAnIzRjMzUyNScpO1xuICAgIGZsb29yR3JhZC5hZGRDb2xvclN0b3AoMSwgJyMyYzFlMTUnKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZmxvb3JHcmFkO1xuICAgIGN0eC5maWxsUmVjdCgwLCBmbG9vclksIFcsIEggLSBmbG9vclkpO1xuXG4gICAgY29uc3QgbGVmdFJlZmxlY3QgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgZmxvb3JZLCAwLCBIKTtcbiAgICBsZWZ0UmVmbGVjdC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCAyNDEsIDIwNiwgMC4zNCknKTtcbiAgICBsZWZ0UmVmbGVjdC5hZGRDb2xvclN0b3AoMC41NSwgJ3JnYmEoMjU1LCAyMzIsIDE4NSwgMC4xMiknKTtcbiAgICBsZWZ0UmVmbGVjdC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyMzIsIDE4NSwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gbGVmdFJlZmxlY3Q7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMzAsIGZsb29yWSk7XG4gICAgY3R4LmxpbmVUbygxOTQsIGZsb29yWSk7XG4gICAgY3R4LmxpbmVUbygxNTUsIEgpO1xuICAgIGN0eC5saW5lVG8oLTQwLCBIKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKFcgLSAxOTQsIGZsb29yWSk7XG4gICAgY3R4LmxpbmVUbyhXIC0gMzAsIGZsb29yWSk7XG4gICAgY3R4LmxpbmVUbyhXICsgNDAsIEgpO1xuICAgIGN0eC5saW5lVG8oVyAtIDE1NSwgSCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjb25zdCB2YW5pc2hYID0gVyAvIDI7XG4gICAgY29uc3QgdmFuaXNoWSA9IGZsb29yWSAtIDIxMDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNiwgMTYsIDEwLCAwLjQyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICBmb3IgKGxldCBpID0gLTg7IGkgPD0gODsgaSsrKSB7XG4gICAgICBjb25zdCBib3R0b21YID0gdmFuaXNoWCArIGkgKiA3NDtcbiAgICAgIGNvbnN0IHRvcFggPSB2YW5pc2hYICsgKGJvdHRvbVggLSB2YW5pc2hYKSAqICgoZmxvb3JZIC0gdmFuaXNoWSkgLyAoSCAtIHZhbmlzaFkpKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odG9wWCwgZmxvb3JZKTtcbiAgICAgIGN0eC5saW5lVG8oYm90dG9tWCwgSCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjYsIDE2LCAxMCwgMC4yNSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIGNvbnN0IGpvaW50WXMgPSBbZmxvb3JZICsgMjYsIGZsb29yWSArIDYyLCBmbG9vclkgKyAxMTIsIGZsb29yWSArIDE3OCwgZmxvb3JZICsgMjU1XTtcbiAgICBmb3IgKGNvbnN0IGp5IG9mIGpvaW50WXMpIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgankpO1xuICAgICAgY3R4LmxpbmVUbyhXLCBqeSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgY29uc3QgcG9saXNoID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIGZsb29yWSwgMCwgZmxvb3JZICsgNDYpO1xuICAgIHBvbGlzaC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCAyNDUsIDIyMCwgMC4yNiknKTtcbiAgICBwb2xpc2guYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgMjQ1LCAyMjAsIDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHBvbGlzaDtcbiAgICBjdHguZmlsbFJlY3QoMCwgZmxvb3JZLCBXLCA0Nik7XG5cbiAgICBjb25zdCB2aWcgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoVyAvIDIsIEggKiAwLjQ1LCBXICogMC4yOCwgVyAvIDIsIEggKiAwLjUsIEggKiAwLjcyKTtcbiAgICB2aWcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDAsIDAsIDAsIDApJyk7XG4gICAgdmlnLmFkZENvbG9yU3RvcCgxLCAncmdiYSgxMCwgMTUsIDI2LCAwLjQ2KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSB2aWc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIFcsIEgpO1xuXG4gICAgdGhpcy5iZ0NhY2hlID0gb2ZmO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3VuYmVhbXNBbmREdXN0KGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB0aW1lU2VjOiBudW1iZXIsIGlzVGVuc2U6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBXID0gTE9HSUNBTF9XSURUSDtcbiAgICBjb25zdCBiZWFtQWxwaGEgPSAoaXNUZW5zZSA/IDAuMDY1IDogMC4xKSArIE1hdGguc2luKHRpbWVTZWMgKiAwLjY1KSAqIDAuMDE1O1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZ2xvYmFsQ29tcG9zaXRlT3BlcmF0aW9uID0gJ3NjcmVlbic7XG5cbiAgICBjb25zdCBnMSA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCg0MCwgMTIwLCAzMjAsIDY4MCk7XG4gICAgZzEuYWRkQ29sb3JTdG9wKDAsIGByZ2JhKDI1NSwgMjQzLCAyMTAsICR7YmVhbUFscGhhfSlgKTtcbiAgICBnMS5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyNDMsIDIxMCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZzE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMjgsIDEyMCk7XG4gICAgY3R4LmxpbmVUbygxOTQsIDEyMCk7XG4gICAgY3R4LmxpbmVUbygzNjAsIDc0MCk7XG4gICAgY3R4LmxpbmVUbygxMjAsIDc0MCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjb25zdCBnMiA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChXIC0gNDAsIDEyMCwgVyAtIDMyMCwgNjgwKTtcbiAgICBnMi5hZGRDb2xvclN0b3AoMCwgYHJnYmEoMjU1LCAyNDMsIDIxMCwgJHtiZWFtQWxwaGEgKiAwLjg1fSlgKTtcbiAgICBnMi5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMjU1LCAyNDMsIDIxMCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZzI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oVyAtIDE5NCwgMTIwKTtcbiAgICBjdHgubGluZVRvKFcgLSAyOCwgMTIwKTtcbiAgICBjdHgubGluZVRvKFcgLSAxMjAsIDc0MCk7XG4gICAgY3R4LmxpbmVUbyhXIC0gMzYwLCA3NDApO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMuZHVzdE1vdGVzKSB7XG4gICAgICBjb25zdCBhID0gbS5hbHBoYSAqICgwLjY1ICsgMC4zNSAqIE1hdGguc2luKG0ucGhhc2UpKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgyNTUsIDI0NCwgMjEyLCAke2EudG9GaXhlZCgzKX0pYDtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMobS54LCBtLnksIG0uciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3T3Bwb25lbnQoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYXRsYXNJbWcgfHwgIXRoaXMuYXRsYXNSZWFkeSkgcmV0dXJuO1xuXG4gICAgY29uc3QgVyA9IExPR0lDQUxfV0lEVEg7XG4gICAgY29uc3QgSCA9IExPR0lDQUxfSEVJR0hUO1xuICAgIGNvbnN0IGNlbGxXID0gdGhpcy5hdGxhc0ltZy5uYXR1cmFsV2lkdGggLyBBVExBU19DT0xTO1xuICAgIGNvbnN0IGNlbGxIID0gdGhpcy5hdGxhc0ltZy5uYXR1cmFsSGVpZ2h0IC8gQVRMQVNfUk9XUztcbiAgICBjb25zdCBzcmNYID0gc3RhdGUub3Bwb25lbnQuY29sICogY2VsbFc7XG4gICAgY29uc3Qgc3JjWSA9IHN0YXRlLm9wcG9uZW50LnJvdyAqIGNlbGxIO1xuICAgIGNvbnN0IGFzcGVjdCA9IGNlbGxXIC8gY2VsbEg7XG5cbiAgICAvLyBDYXJlZnVsIGZ1bGwtYm9keSBmcmFtaW5nIHNvIGhlYWQtdG8tZmVldCBhcmUgTkVWRVIgY2xpcHBlZCBvbiA5OjE2IG1vYmlsZVxuICAgIGxldCB0YXJnZXRIID0gNDIwO1xuICAgIGxldCBjZW50ZXJZID0gMzkyO1xuICAgIGxldCB6b29tQm9vc3QgPSAxLjA7XG4gICAgbGV0IG9mZnNldFggPSAwO1xuICAgIGxldCBvZmZzZXRZID0gMDtcblxuICAgIGlmIChzdGF0ZS5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgIC8vIFBvc2l0aW9uZWQgY2xlYW5seSBiZXR3ZWVuIHRvcCB0aXRsZSBoZWFkZXIgYW5kIGJvdHRvbSBtZW51IGJ1dHRvbnNcbiAgICAgIHRhcmdldEggPSA0MDg7XG4gICAgICBjZW50ZXJZID0gMzgyO1xuICAgIH0gZWxzZSBpZiAoc3RhdGUuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIHRhcmdldEggPSA0NDU7XG4gICAgICBjZW50ZXJZID0gNDc1O1xuXG4gICAgICBpZiAoc3RhdGUucGhhc2UgPT09ICd3YWl0aW5nJykge1xuICAgICAgICAvLyBTdWJ0bGUgZm9yd2FyZC9iYWNrd2FyZCBmb290d29yayArIGZlaW50IHN0ZXAtaW4gKyByZWFsIGx1bmdlIHdpbmQtdXBcbiAgICAgICAgY29uc3QgZncgPSBzdGF0ZS5mb290d29ya09mZnNldDsgLy8gLTEuLisxXG4gICAgICAgIGNvbnN0IGZlaW50ID0gc3RhdGUuZmVpbnRMdW5nZTsgLy8gMC4uMVxuICAgICAgICBjb25zdCByZWFsID0gc3RhdGUucmVhbEx1bmdlOyAvLyAwLi4xXG5cbiAgICAgICAgem9vbUJvb3N0ID0gMSArIGZ3ICogMC4wMzUgKyBmZWludCAqIDAuMDg1ICsgcmVhbCAqIDAuMTQ1O1xuICAgICAgICBvZmZzZXRZID0gZncgKiAxMSArIGZlaW50ICogMjQgKyByZWFsICogNDI7XG4gICAgICAgIG9mZnNldFggPSBNYXRoLnNpbihzdGF0ZS50aW1lU2VjICogMS45KSAqIDUgKiAoMSAtIHJlYWwpO1xuICAgICAgfSBlbHNlIGlmIChzdGF0ZS5waGFzZSA9PT0gJ3NpZ25hbCcpIHtcbiAgICAgICAgLy8gQ29tbWl0dGVkIHBlYWsgb2YgdGhlIGZvcndhcmQgbHVuZ2Ugd2hlcmUgdGhlIHJlZCBcIlx1RkYwMVwiIGZsYXNoZXNcbiAgICAgICAgem9vbUJvb3N0ID0gMS4xNTU7XG4gICAgICAgIG9mZnNldFkgPSA0NDtcbiAgICAgIH0gZWxzZSBpZiAoc3RhdGUucGhhc2UgPT09ICdyZXNvbHZlZCcgJiYgc3RhdGUuc2xhc2guYWN0aXZlKSB7XG4gICAgICAgIGNvbnN0IHQgPSBNYXRoLm1pbigxLCBzdGF0ZS5zbGFzaC5lbGFwc2VkTXMgLyAzMjApO1xuICAgICAgICBpZiAoc3RhdGUuc2xhc2guaXNTdWNjZXNzKSB7XG4gICAgICAgICAgLy8gS25vY2tiYWNrIHJlY29pbCBvbiBjbGVhbiBjb3VudGVyXG4gICAgICAgICAgem9vbUJvb3N0ID0gMS4xMyAtIHQgKiAwLjA5O1xuICAgICAgICAgIG9mZnNldFkgPSAzNiAtIHQgKiAyODtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB6b29tQm9vc3QgPSAxLjE7XG4gICAgICAgICAgb2Zmc2V0WSA9IDMwO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzdGF0ZS5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIC8vIENvbXBhY3QgZnVsbC1ib2R5IGZyYW1pbmcgY2xlYW5seSBhYm92ZSB0aGUgcmVzdWx0IGNhcmRcbiAgICAgIHRhcmdldEggPSAzMjg7XG4gICAgICBjZW50ZXJZID0gMjc4O1xuICAgIH1cblxuICAgIGNvbnN0IGJyZWF0aFNwZWVkID0gc3RhdGUuc2NyZWVuID09PSAncGxheWluZycgJiYgc3RhdGUucGhhc2UgPT09ICd3YWl0aW5nJyA/IDEuNiA6IDIuMTtcbiAgICBjb25zdCBicmVhdGhBbXAgPSBzdGF0ZS5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiBzdGF0ZS5waGFzZSA9PT0gJ3dhaXRpbmcnID8gMi4yIDogMy42O1xuICAgIGNvbnN0IGJvYlkgPSBNYXRoLnNpbihzdGF0ZS50aW1lU2VjICogYnJlYXRoU3BlZWQpICogYnJlYXRoQW1wO1xuXG4gICAgY29uc3QgZHJhd0ggPSB0YXJnZXRIICogem9vbUJvb3N0O1xuICAgIGNvbnN0IGRyYXdXID0gZHJhd0ggKiBhc3BlY3Q7XG4gICAgY29uc3QgZHJhd1ggPSAoVyAtIGRyYXdXKSAvIDIgKyBvZmZzZXRYO1xuICAgIGNvbnN0IGRyYXdZID0gY2VudGVyWSAtIGRyYXdIIC8gMiArIG9mZnNldFkgKyBib2JZO1xuXG4gICAgY3R4LnNhdmUoKTtcblxuICAgIC8vIEdyb3VuZGVkIGRvam8gc2hhZG93IGJlbmVhdGggZmVldFxuICAgIGNvbnN0IHNoYWRvd1kgPSBNYXRoLm1pbihIIC0gNjAsIGRyYXdZICsgZHJhd0ggLSAxMik7XG4gICAgY29uc3Qgc2hhZG93UnggPSBNYXRoLm1pbigxNTUsIGRyYXdXICogMC4zMik7XG4gICAgY29uc3Qgc2hhZG93R3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIFcgLyAyICsgb2Zmc2V0WCxcbiAgICAgIHNoYWRvd1ksXG4gICAgICAxMCxcbiAgICAgIFcgLyAyICsgb2Zmc2V0WCxcbiAgICAgIHNoYWRvd1ksXG4gICAgICBzaGFkb3dSeCxcbiAgICApO1xuICAgIHNoYWRvd0dyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDEyLCAxNiwgMjgsIDAuNTIpJyk7XG4gICAgc2hhZG93R3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTIsIDE2LCAyOCwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gc2hhZG93R3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoVyAvIDIgKyBvZmZzZXRYLCBzaGFkb3dZLCBzaGFkb3dSeCwgMjAsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gU3VidGxlIHdhcm0gbW9ybmluZyByaW0tZ2xvdyBiZWhpbmQgY2hhcmFjdGVyXG4gICAgY29uc3QgaGFsbyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChcbiAgICAgIFcgLyAyICsgb2Zmc2V0WCxcbiAgICAgIGRyYXdZICsgZHJhd0ggKiAwLjQyLFxuICAgICAgMjQsXG4gICAgICBXIC8gMiArIG9mZnNldFgsXG4gICAgICBkcmF3WSArIGRyYXdIICogMC40NSxcbiAgICAgIGRyYXdXICogMC42MixcbiAgICApO1xuICAgIGhhbG8uYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjQ0LCAyMTQsIDAuMjQpJyk7XG4gICAgaGFsby5hZGRDb2xvclN0b3AoMC42LCAncmdiYSgyMTYsIDE4MSwgMTAyLCAwLjA4KScpO1xuICAgIGhhbG8uYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDIxNiwgMTgxLCAxMDIsIDApJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGhhbG87XG4gICAgY3R4LmZpbGxSZWN0KDAsIDgwLCBXLCBIIC0gODApO1xuXG4gICAgLy8gRHJhdyBleGFjdCBhdGxhcyBjZWxsIHdpdGggemVybyBtYXJnaW4vc3BhY2luZ1xuICAgIGN0eC5pbWFnZVNtb290aGluZ0VuYWJsZWQgPSB0cnVlO1xuICAgIGN0eC5pbWFnZVNtb290aGluZ1F1YWxpdHkgPSAnaGlnaCc7XG4gICAgY3R4LmRyYXdJbWFnZSh0aGlzLmF0bGFzSW1nLCBzcmNYLCBzcmNZLCBjZWxsVywgY2VsbEgsIGRyYXdYLCBkcmF3WSwgZHJhd1csIGRyYXdIKTtcblxuICAgIC8vIFN1YnRsZSBmbG9vciBmYWRlIGF0IHRoZSB2ZXJ5IGJvdHRvbSBmb3IgVUkgbGVnaWJpbGl0eVxuICAgIGNvbnN0IGJvdHRvbUZhZGUgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgSCAtIDE4MCwgMCwgSCk7XG4gICAgYm90dG9tRmFkZS5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTQsIDIwLCAzNCwgMCknKTtcbiAgICBib3R0b21GYWRlLmFkZENvbG9yU3RvcCgxLCAncmdiYSgxMiwgMTgsIDMwLCAwLjY4KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBib3R0b21GYWRlO1xuICAgIGN0eC5maWxsUmVjdCgwLCBIIC0gMTgwLCBXLCAxODApO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0Zsb29yUHVmZnMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5mbG9vclB1ZmZzLmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgZm9yIChjb25zdCBmIG9mIHRoaXMuZmxvb3JQdWZmcykge1xuICAgICAgY29uc3QgcCA9IGYubGlmZSAvIGYubWF4TGlmZTtcbiAgICAgIGNvbnN0IGFscGhhID0gKDEgLSBwKSAqIDAuMjg7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoMjQ1LCAyMzYsIDIxNiwgJHthbHBoYS50b0ZpeGVkKDMpfSlgO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhmLngsIGYueSwgZi5yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGVuc2lvblZpZ25ldHRlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzdHJlbmd0aDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgVyA9IExPR0lDQUxfV0lEVEg7XG4gICAgY29uc3QgSCA9IExPR0lDQUxfSEVJR0hUO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoVyAvIDIsIEggKiAwLjQ1LCBXICogMC4yMiwgVyAvIDIsIEggKiAwLjQ4LCBIICogMC42NSk7XG4gICAgZy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTAsIDE2LCAyOCwgMCknKTtcbiAgICBnLmFkZENvbG9yU3RvcCgxLCBgcmdiYSg4LCAxMywgMjQsICR7c3RyZW5ndGgudG9GaXhlZCgzKX0pYCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIFcsIEgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RmVpbnRWaXN1YWwoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgZmVpbnQ6IEFjdGl2ZUZlaW50VmlzdWFsLFxuICAgIG9wcG9uZW50OiBDaGFyYWN0ZXJTcGVjLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBXID0gTE9HSUNBTF9XSURUSDtcbiAgICBjb25zdCBwcm9ncmVzcyA9IE1hdGgubWluKDEsIGZlaW50LmVsYXBzZWRNcyAvIGZlaW50LmR1cmF0aW9uTXMpO1xuXG4gICAgaWYgKGZlaW50LnR5cGUgPT09ICdleWVfY3V0aW4nKSB7XG4gICAgICAvLyBUaGluIGhvcml6b250YWwgY3V0LWluIG9mIHRoZSBjdXJyZW50IG9wcG9uZW50J3MgZXllcyAoTk8gcmVkIFwiIVwiKVxuICAgICAgY29uc3QgYWxwaGEgPVxuICAgICAgICBwcm9ncmVzcyA8IDAuMThcbiAgICAgICAgICA/IHByb2dyZXNzIC8gMC4xOFxuICAgICAgICAgIDogcHJvZ3Jlc3MgPiAwLjcyXG4gICAgICAgICAgICA/ICgxIC0gcHJvZ3Jlc3MpIC8gMC4yOFxuICAgICAgICAgICAgOiAxO1xuXG4gICAgICBjb25zdCBiYW5kSCA9IDc4O1xuICAgICAgY29uc3QgYmFuZFkgPSAyNzg7XG4gICAgICBjb25zdCBzbGlkZVggPSAoMSAtIE1hdGgubWluKDEsIHByb2dyZXNzICogNC41KSkgKiA0MjtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWF4KDAsIE1hdGgubWluKDEsIGFscGhhKSk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgxMywgMjAsIDM2LCAwLjk0KSc7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgYmFuZFkgLSA0LCBXLCBiYW5kSCArIDgpO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LnJlY3QoMCwgYmFuZFksIFcsIGJhbmRIKTtcbiAgICAgIGN0eC5jbGlwKCk7XG5cbiAgICAgIGlmICh0aGlzLmF0bGFzSW1nICYmIHRoaXMuYXRsYXNSZWFkeSkge1xuICAgICAgICBjb25zdCBjZWxsVyA9IHRoaXMuYXRsYXNJbWcubmF0dXJhbFdpZHRoIC8gQVRMQVNfQ09MUztcbiAgICAgICAgY29uc3QgY2VsbEggPSB0aGlzLmF0bGFzSW1nLm5hdHVyYWxIZWlnaHQgLyBBVExBU19ST1dTO1xuICAgICAgICBjb25zdCBzeCA9IG9wcG9uZW50LmNvbCAqIGNlbGxXICsgY2VsbFcgKiAwLjI0O1xuICAgICAgICBjb25zdCBzeSA9IG9wcG9uZW50LnJvdyAqIGNlbGxIICsgY2VsbEggKiAwLjIyO1xuICAgICAgICBjb25zdCBzdyA9IGNlbGxXICogMC41MjtcbiAgICAgICAgY29uc3Qgc2ggPSBjZWxsSCAqIDAuMTE1O1xuICAgICAgICBjdHguZHJhd0ltYWdlKHRoaXMuYXRsYXNJbWcsIHN4LCBzeSwgc3csIHNoLCAtc2xpZGVYLCBiYW5kWSAtIDIsIFcgKyA0OCwgYmFuZEggKyA0KTtcbiAgICAgIH1cblxuICAgICAgY29uc3QgdGludCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCBiYW5kWSwgVywgYmFuZFkpO1xuICAgICAgdGludC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTYsIDI2LCA0NiwgMC41OCknKTtcbiAgICAgIHRpbnQuYWRkQ29sb3JTdG9wKDAuNSwgJ3JnYmEoMjE2LCAxODEsIDEwMiwgMC4wOCknKTtcbiAgICAgIHRpbnQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDE2LCAyNiwgNDYsIDAuNTgpJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gdGludDtcbiAgICAgIGN0eC5maWxsUmVjdCgwLCBiYW5kWSwgVywgYmFuZEgpO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNDQsIDIyMCwgMTUwLCAwLjM1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICAgICAgY29uc3QgbHkgPSBiYW5kWSArIDEwICsgaSAqIDEyO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oMCwgbHkpO1xuICAgICAgICBjdHgubGluZVRvKFcsIGx5KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZTdjOTdjJztcbiAgICAgIGN0eC5maWxsUmVjdCgwLCBiYW5kWSAtIDIsIFcsIDIuNSk7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgYmFuZFkgKyBiYW5kSCwgVywgMi41KTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfSBlbHNlIGlmIChmZWludC50eXBlID09PSAnd2hpdGVfcGV0YWxzJykge1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLnNpbihwcm9ncmVzcyAqIE1hdGguUEkpICogMC4xNDtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIDIyMCwgVywgNTIwKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjU1LCAyNTUsIDApJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjUsIGByZ2JhKDI1MCwgMjUyLCAyNTUsICR7YWxwaGEudG9GaXhlZCgzKX0pYCk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNTUsIDI1NSwgMjU1LCAwKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMTgwLCBXLCA0MjApO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9IGVsc2UgaWYgKGZlaW50LnR5cGUgPT09ICdzdGVwX2x1bmdlJykge1xuICAgICAgLy8gU3VidGxlIGdvbGQtd2hpdGUgYWlyIHByZXNzdXJlIGFyY3MgYXJvdW5kIHRoZSBvcHBvbmVudCBkdXJpbmcgYSBmYWtlIHN0ZXAtaW4gKE5PIHJlZCBcIiFcIilcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5zaW4ocHJvZ3Jlc3MgKiBNYXRoLlBJKSAqIDAuMzI7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gYHJnYmEoMjQ0LCAyMzIsIDE5OCwgJHthbHBoYS50b0ZpeGVkKDMpfSlgO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNTtcbiAgICAgIGNvbnN0IHNwcmVhZCA9IDEyMCArIHByb2dyZXNzICogNTU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKFcgLyAyLCA0OTAsIHNwcmVhZCwgLU1hdGguUEkgKiAwLjcyLCAtTWF0aC5QSSAqIDAuMjgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdQZXRhbHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wZXRhbHMubGVuZ3RoID09PSAwKSByZXR1cm47XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBldGFscykge1xuICAgICAgY29uc3QgbGlmZVJhdGlvID0gcC5saWZlIC8gcC5tYXhMaWZlO1xuICAgICAgY29uc3QgYWxwaGEgPSBwLmFscGhhICogKGxpZmVSYXRpbyA+IDAuNyA/ICgxIC0gbGlmZVJhdGlvKSAvIDAuMyA6IDEpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUocC54LCBwLnkpO1xuICAgICAgY3R4LnJvdGF0ZShwLnJvdCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBhbHBoYSkpO1xuXG4gICAgICBpZiAocC50aW50ID09PSAnZ29sZCcpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZjVkZDk4JztcbiAgICAgIH0gZWxzZSBpZiAocC50aW50ID09PSAnYmx1c2gnKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2U4YzRiZic7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmYmZhZjUnO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBzID0gcC5zaXplO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygwLCAtcyk7XG4gICAgICBjdHguYmV6aWVyQ3VydmVUbyhzICogMC44NSwgLXMgKiAwLjU1LCBzICogMC43LCBzICogMC42NSwgMCwgcyk7XG4gICAgICBjdHguYmV6aWVyQ3VydmVUbygtcyAqIDAuNywgcyAqIDAuNjUsIC1zICogMC44NSwgLXMgKiAwLjU1LCAwLCAtcyk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1N0YW5jZU92ZXJsYXkoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHN0YXRlOiBSZW5kZXJDb250ZXh0U3RhdGUpOiB2b2lkIHtcbiAgICBjb25zdCBXID0gTE9HSUNBTF9XSURUSDtcbiAgICBjb25zdCBIID0gTE9HSUNBTF9IRUlHSFQ7XG5cbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgY29uc3QgYmFubmVyWSA9IEggLSAxMjI7XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCg0NCwgYmFubmVyWSwgVyAtIDQ0LCBiYW5uZXJZKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxNCwgMjEsIDM2LCAwKScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuMiwgJ3JnYmEoMTQsIDIxLCAzNiwgMC44NCknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLjgsICdyZ2JhKDE0LCAyMSwgMzYsIDAuODQpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTQsIDIxLCAzNiwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMjQsIGJhbm5lclkgLSAzOCwgVyAtIDQ4LCA4NCk7XG5cbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMTYsIDE4MSwgMTAyLCAwLjU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDE7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oODIsIGJhbm5lclkgLSAzOCk7XG4gICAgY3R4LmxpbmVUbyhXIC0gODIsIGJhbm5lclkgLSAzOCk7XG4gICAgY3R4Lm1vdmVUbyg4MiwgYmFubmVyWSArIDQ2KTtcbiAgICBjdHgubGluZVRvKFcgLSA4MiwgYmFubmVyWSArIDQ2KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjb25zdCBwdWxzZSA9IDAuODQgKyAwLjE2ICogTWF0aC5zaW4oc3RhdGUudGltZVNlYyAqIDMuMCk7XG4gICAgY3R4Lmdsb2JhbEFscGhhID0gcHVsc2U7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZjdmMmU3JztcbiAgICBjdHguZm9udCA9IGA3MDAgMzRweCAke1NFUklGX0ZPTlR9YDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5zaGFkb3dDb2xvciA9ICdyZ2JhKDAsIDAsIDAsIDAuNzUpJztcbiAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgIGN0eC5maWxsVGV4dCgnXHU2OUNCXHUzMDQ4XHUyMDI2JywgVyAvIDIsIGJhbm5lclkgLSA0KTtcblxuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuODg7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjZTdjZjhmJztcbiAgICBjdHguZm9udCA9IGA1MDAgMTRweCAke1NFUklGX0ZPTlR9YDtcbiAgICBjb25zdCBwcm9tcHQgPSBzdGF0ZS5pc0NvYXJzZVBvaW50ZXJcbiAgICAgID8gJ1x1OEUwRlx1MzA3Rlx1OEZCQ1x1MzA3Rlx1MzA2RVx1OTgwMlx1NzBCOVx1MzA2RVx1OEQ2NFx1MzA0NFx1MzAwQ1x1RkYwMVx1MzAwRFx1MzA2N1x1MzBCRlx1MzBDM1x1MzBENydcbiAgICAgIDogJ1x1OEUwRlx1MzA3Rlx1OEZCQ1x1MzA3Rlx1MzA2RVx1OTgwMlx1NzBCOVx1MzA2RVx1OEQ2NFx1MzA0NFx1MzAwQ1x1RkYwMVx1MzAwRFx1MzA2N1x1MzBBRlx1MzBFQVx1MzBDM1x1MzBBRiAvIFNwYWNlJztcbiAgICBjdHguZmlsbFRleHQocHJvbXB0LCBXIC8gMiwgYmFubmVyWSArIDI2KTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdWZXJtaWxpb25TaWduYWwoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGVsYXBzZWRNczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgVyA9IExPR0lDQUxfV0lEVEg7XG4gICAgY29uc3QgSCA9IExPR0lDQUxfSEVJR0hUO1xuICAgIGNvbnN0IGN4ID0gVyAvIDI7XG4gICAgY29uc3QgY3kgPSBIICogMC40MjtcblxuICAgIGN0eC5zYXZlKCk7XG5cbiAgICBpZiAoZWxhcHNlZE1zIDwgOTApIHtcbiAgICAgIGNvbnN0IGYgPSAoMSAtIGVsYXBzZWRNcyAvIDkwKSAqIDAuMjg7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoMjU1LCAyMjQsIDE5NSwgJHtmLnRvRml4ZWQoMyl9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgVywgSCk7XG4gICAgfVxuXG4gICAgY29uc3QgcG9wU2NhbGUgPVxuICAgICAgZWxhcHNlZE1zIDwgODBcbiAgICAgICAgPyAxLjI0IC0gKGVsYXBzZWRNcyAvIDgwKSAqIDAuMjRcbiAgICAgICAgOiAxLjAgKyBNYXRoLnNpbihlbGFwc2VkTXMgKiAwLjAyNSkgKiAwLjAzO1xuICAgIGNvbnN0IGF1cmEgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoY3gsIGN5LCAxMiwgY3gsIGN5LCAxODUpO1xuICAgIGF1cmEuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDIzNSwgNjIsIDQ2LCAwLjYyKScpO1xuICAgIGF1cmEuYWRkQ29sb3JTdG9wKDAuNDUsICdyZ2JhKDIwMSwgNTYsIDQzLCAwLjI2KScpO1xuICAgIGF1cmEuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDIwMSwgNTYsIDQzLCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBhdXJhO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKGN4LCBjeSwgMTg1LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGNvbnN0IHJpbmdQID0gTWF0aC5taW4oMSwgZWxhcHNlZE1zIC8gMzIwKTtcbiAgICBpZiAocmluZ1AgPCAxKSB7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNDQsIDIyMCwgMTUwLCAkeygxIC0gcmluZ1ApICogMC44NX0pYDtcbiAgICAgIGN0eC5saW5lV2lkdGggPSA0ICogKDEgLSByaW5nUCkgKyAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIDU1ICsgcmluZ1AgKiAxNDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICBjdHgudHJhbnNsYXRlKGN4LCBjeSk7XG4gICAgY3R4LnNjYWxlKHBvcFNjYWxlLCBwb3BTY2FsZSk7XG5cbiAgICBjdHguZm9udCA9IGA5MDAgMjIwcHggJHtTRVJJRl9GT05UfWA7XG4gICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcblxuICAgIGN0eC5saW5lV2lkdGggPSAxNDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyMCwgMTAsIDEyLCAwLjg4KSc7XG4gICAgY3R4LnN0cm9rZVRleHQoJ1x1RkYwMScsIDAsIDgpO1xuXG4gICAgY3R4LmxpbmVXaWR0aCA9IDU7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmNmRjOTMnO1xuICAgIGN0eC5zdHJva2VUZXh0KCdcdUZGMDEnLCAwLCA4KTtcblxuICAgIGNvbnN0IGZpbGxHID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIC0xMDAsIDAsIDEwMCk7XG4gICAgZmlsbEcuYWRkQ29sb3JTdG9wKDAsICcjZmY1OTQ3Jyk7XG4gICAgZmlsbEcuYWRkQ29sb3JTdG9wKDAuNTUsICcjZGMzMzI0Jyk7XG4gICAgZmlsbEcuYWRkQ29sb3JTdG9wKDEsICcjYTkxZTE0Jyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGZpbGxHO1xuICAgIGN0eC5maWxsVGV4dCgnXHVGRjAxJywgMCwgOCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2xhc2hBbmRTdGFtcChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IFcgPSBMT0dJQ0FMX1dJRFRIO1xuICAgIGNvbnN0IEggPSBMT0dJQ0FMX0hFSUdIVDtcbiAgICBjb25zdCBzbGFzaCA9IHN0YXRlLnNsYXNoO1xuICAgIGNvbnN0IHQgPSBzbGFzaC5lbGFwc2VkTXM7XG5cbiAgICBjdHguc2F2ZSgpO1xuXG4gICAgLy8gMS4gSW5pdGlhbCBGbGFzaFxuICAgIGlmICh0IDwgMTkwKSB7XG4gICAgICBjb25zdCBmID0gTWF0aC5wb3coMSAtIHQgLyAxOTAsIDEuOCkgKiAoc2xhc2guaXNTdWNjZXNzID8gMC44OCA6IDAuNDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHNsYXNoLmlzU3VjY2Vzc1xuICAgICAgICA/IGByZ2JhKDI1NSwgMjUyLCAyNDIsICR7Zi50b0ZpeGVkKDMpfSlgXG4gICAgICAgIDogYHJnYmEoMTgwLCAxOTUsIDIyMCwgJHtmLnRvRml4ZWQoMyl9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgVywgSCk7XG4gICAgfVxuXG4gICAgLy8gMi4gU2lsdmVyLXdoaXRlIGRpYWdvbmFsIHN3b3JkIHNsYXNoXG4gICAgaWYgKHQgPCA1MjApIHtcbiAgICAgIGNvbnN0IGRyYXdQcm9ncmVzcyA9IE1hdGgubWluKDEsIHQgLyA4NSk7XG4gICAgICBjb25zdCBmYWRlT3V0ID0gdCA8IDE2MCA/IDEgOiBNYXRoLm1heCgwLCAxIC0gKHQgLSAxNjApIC8gMzYwKTtcblxuICAgICAgY29uc3QgeDAgPSAzMjtcbiAgICAgIGNvbnN0IHkwID0gNjc1O1xuICAgICAgY29uc3QgeDEgPSBXIC0gMjY7XG4gICAgICBjb25zdCB5MSA9IDIzNTtcbiAgICAgIGNvbnN0IGN1clggPSB4MCArICh4MSAtIHgwKSAqIGRyYXdQcm9ncmVzcztcbiAgICAgIGNvbnN0IGN1clkgPSB5MCArICh5MSAtIHkwKSAqIGRyYXdQcm9ncmVzcztcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGZhZGVPdXQ7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IHNsYXNoLmlzU3VjY2VzcyA/ICdyZ2JhKDIxMCwgMjMyLCAyNTUsIDAuNzIpJyA6ICdyZ2JhKDE0MCwgMTYwLCAxOTUsIDAuNSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IHNsYXNoLmlzU3VjY2VzcyA/IDI2ICogZmFkZU91dCA6IDE0ICogZmFkZU91dDtcbiAgICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHNsYXNoLmlzU3VjY2VzcyA/ICcjZmZmZmZmJyA6ICcjOGVhMmM0JztcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gc2xhc2guaXNTdWNjZXNzID8gMjggOiAxMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeDAsIHkwKTtcbiAgICAgIGN0eC5saW5lVG8oY3VyWCwgY3VyWSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5hdGFuMih5MSAtIHkwLCB4MSAtIHgwKTtcbiAgICAgIGNvbnN0IG54ID0gLU1hdGguc2luKGFuZ2xlKTtcbiAgICAgIGNvbnN0IG55ID0gTWF0aC5jb3MoYW5nbGUpO1xuICAgICAgY29uc3QgbWlkWCA9ICh4MCArIGN1clgpICogMC41MjtcbiAgICAgIGNvbnN0IG1pZFkgPSAoeTAgKyBjdXJZKSAqIDAuNTI7XG4gICAgICBjb25zdCBoYWxmVGhpY2sgPSAoc2xhc2guaXNTdWNjZXNzID8gMTQgOiA3KSAqIGZhZGVPdXQ7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZmZmZic7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHgwLCB5MCk7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhtaWRYICsgbnggKiBoYWxmVGhpY2ssIG1pZFkgKyBueSAqIGhhbGZUaGljaywgY3VyWCwgY3VyWSk7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhtaWRYIC0gbnggKiBoYWxmVGhpY2ssIG1pZFkgLSBueSAqIGhhbGZUaGljaywgeDAsIHkwKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGlmIChzbGFzaC5pc1N1Y2Nlc3MpIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQ4LCAyMjQsIDE1MiwgMC45KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAyLjU7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyh4MCArIDI4LCB5MCAtIDE0KTtcbiAgICAgICAgY3R4LmxpbmVUbyhjdXJYIC0gMTgsIGN1clkgKyA4KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDMuIENhbGxpZ3JhcGhpYyBJbmsgV2luL0xvc3MgU3RhbXBcbiAgICBpZiAodCA+PSA5NSkge1xuICAgICAgY29uc3Qgc3QgPSB0IC0gOTU7XG4gICAgICBjb25zdCBzbGFtUCA9IE1hdGgubWluKDEsIHN0IC8gMTMwKTtcbiAgICAgIGNvbnN0IHNjYWxlID0gMS42NSAtIDAuNjUgKiAoMSAtIE1hdGgucG93KDEgLSBzbGFtUCwgMykpO1xuICAgICAgY29uc3QgYWxwaGEgPSBNYXRoLm1pbigxLCBzdCAvIDkwKTtcblxuICAgICAgY29uc3QgY3ggPSBXIC8gMjtcbiAgICAgIGNvbnN0IGN5ID0gSCAqIDAuNDI7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC50cmFuc2xhdGUoY3gsIGN5KTtcbiAgICAgIGN0eC5zY2FsZShzY2FsZSwgc2NhbGUpO1xuXG4gICAgICBjb25zdCBpc1dpbiA9IHNsYXNoLmlzU3VjY2VzcztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc1dpbiA/ICdyZ2JhKDE4LCAyNiwgNDQsIDAuODgpJyA6ICdyZ2JhKDE2LCAyMCwgMzAsIDAuOSknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCA4MiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNXaW4gPyAnI2UwNDIzNCcgOiAnIzdmOGRhNic7XG4gICAgICBjdHgubGluZVdpZHRoID0gNjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgMCwgNzQsIDAuMTIsIE1hdGguUEkgKiAxLjk0KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNXaW4gPyAncmdiYSgyNDQsIDIyMCwgMTUwLCAwLjc1KScgOiAncmdiYSgxNjAsIDE3NCwgMTk4LCAwLjQ1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCA2NiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNXaW4gPyAncmdiYSgyMjQsIDY2LCA1MiwgMC43OCknIDogJ3JnYmEoMjgsIDM2LCA1MiwgMC44NSknO1xuICAgICAgY29uc3QgZG90cyA9IFtcbiAgICAgICAgWy05MiwgLTMyLCA0LjVdLFxuICAgICAgICBbODgsIC00NCwgMy41XSxcbiAgICAgICAgWzk2LCAyMiwgNV0sXG4gICAgICAgIFstODQsIDU0LCAzLjhdLFxuICAgICAgICBbNDYsIC04NiwgM10sXG4gICAgICAgIFstNTIsIDg0LCA0XSxcbiAgICAgIF07XG4gICAgICBmb3IgKGNvbnN0IFtkeCwgZHksIGRyXSBvZiBkb3RzKSB7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhkeCwgZHksIGRyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBpc1dpbiA/ICcjZmY1YjRkJyA6ICcjY2ZkN2U2JztcbiAgICAgIGN0eC5mb250ID0gYDkwMCA4NHB4ICR7U0VSSUZfRk9OVH1gO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gJ3JnYmEoMCwgMCwgMCwgMC43KSc7XG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDEwO1xuICAgICAgY3R4LmZpbGxUZXh0KHNsYXNoLnN0YW1wQ2hhciwgMCwgMyk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICAvLyBSZWFjdGlvbiB0aW1lICYgb3V0Y29tZSBwbGF0ZVxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IE1hdGgubWluKDEsIHN0IC8gMTQwKTtcbiAgICAgIGNvbnN0IHBsYXRlWSA9IEggKiAwLjYyO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDE0LCAyMSwgMzYsIDAuODgpJztcbiAgICAgIGN0eC5maWxsUmVjdCg2OCwgcGxhdGVZIC0gNDIsIFcgLSAxMzYsIDk4KTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzV2luID8gJyNkOGI1NjYnIDogJ3JnYmEoMTYwLCAxNzUsIDIwMCwgMC41NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNTtcbiAgICAgIGN0eC5zdHJva2VSZWN0KDY4LCBwbGF0ZVkgLSA0MiwgVyAtIDEzNiwgOTgpO1xuXG4gICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICBjdHgudGV4dEJhc2VsaW5lID0gJ21pZGRsZSc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaXNXaW4gPyAnI2Y0ZGM5NicgOiAnI2Q1ZGRlOSc7XG4gICAgICBjdHguZm9udCA9IGA3MDAgMzZweCAke1NFUklGX0ZPTlR9YDtcbiAgICAgIGN0eC5maWxsVGV4dChzbGFzaC5yZWFjdGlvblRleHQsIFcgLyAyLCBwbGF0ZVkgLSA4KTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZjdmMmU3JztcbiAgICAgIGN0eC5mb250ID0gYDYwMCAxOHB4ICR7U0VSSUZfRk9OVH1gO1xuICAgICAgY3R4LmZpbGxUZXh0KHNsYXNoLnN0YW1wU3ViVGV4dCwgVyAvIDIsIHBsYXRlWSArIDMwKTtcblxuICAgICAgaWYgKHNsYXNoLmlzTmV3QmVzdCkge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNlMDQyMzQnO1xuICAgICAgICBjdHguZmlsbFJlY3QoVyAvIDIgLSA3OCwgcGxhdGVZIC0gNjgsIDE1NiwgMjQpO1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2Y0ZGM5Nic7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgICBjdHguc3Ryb2tlUmVjdChXIC8gMiAtIDc4LCBwbGF0ZVkgLSA2OCwgMTU2LCAyNCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmZjllZSc7XG4gICAgICAgIGN0eC5mb250ID0gYDcwMCAxM3B4ICR7U0VSSUZfRk9OVH1gO1xuICAgICAgICBjdHguZmlsbFRleHQoJ1x1ODFFQVx1NURGMVx1NjcwMFx1OTAxRlx1NjZGNFx1NjVCMFx1RkYwMScsIFcgLyAyLCBwbGF0ZVkgLSA1Nik7XG4gICAgICB9XG5cbiAgICAgIGlmIChzdGF0ZS5pc011bHRpUm91bmQgJiYgc3RhdGUuY2FuQWR2YW5jZU11bHRpUm91bmQgJiYgc3RhdGUuaGFzTmV4dFJvdW5kKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNDQsIDIyMCwgMTUwLCAwLjkpJztcbiAgICAgICAgY3R4LmZvbnQgPSBgNTAwIDE0cHggJHtTRVJJRl9GT05UfWA7XG4gICAgICAgIGN0eC5maWxsVGV4dChcbiAgICAgICAgICBzdGF0ZS5pc0NvYXJzZVBvaW50ZXIgPyAnXHUzMEJGXHUzMEMzXHUzMEQ3XHUzMDY3XHU2QjIxXHUzMDZFXHU1MkREXHU4Q0EwXHUzMDc4JyA6ICdcdTMwQUZcdTMwRUFcdTMwQzNcdTMwQUYgXHUzMDdFXHUzMDVGXHUzMDZGIFNwYWNlIFx1MzA2N1x1NkIyMVx1MzA2RVx1NTJERFx1OENBMFx1MzA3OCcsXG4gICAgICAgICAgVyAvIDIsXG4gICAgICAgICAgcGxhdGVZICsgNzgsXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG5jb25zdCBTVE9SQUdFX0tFWSA9ICdtaXNvcmFfc2V0c3VuYV9iZXN0X3RpbWVfbXNfdjEnO1xuXG5pbnRlcmZhY2UgU2F2ZWRSZWNvcmQge1xuICBiZXN0VGltZU1zOiBudW1iZXIgfCBudWxsO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxGYWxsYmFjaygpOiBudW1iZXIgfCBudWxsIHtcbiAgdHJ5IHtcbiAgICBpZiAodHlwZW9mIHdpbmRvdyA9PT0gJ3VuZGVmaW5lZCcgfHwgIXdpbmRvdy5sb2NhbFN0b3JhZ2UpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHJhdyA9IHdpbmRvdy5sb2NhbFN0b3JhZ2UuZ2V0SXRlbShTVE9SQUdFX0tFWSk7XG4gICAgaWYgKCFyYXcpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHBhcnNlZCA9IE51bWJlcihyYXcpO1xuICAgIGlmIChOdW1iZXIuaXNGaW5pdGUocGFyc2VkKSAmJiBwYXJzZWQgPiAwICYmIHBhcnNlZCA8IDYwMDAwKSB7XG4gICAgICByZXR1cm4gTWF0aC5yb3VuZChwYXJzZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gU3RvcmFnZSB1bmF2YWlsYWJsZSBvciBibG9ja2VkOyBjb250aW51ZSBncmFjZWZ1bGx5LlxuICB9XG4gIHJldHVybiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsRmFsbGJhY2sobXM6IG51bWJlcik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh0eXBlb2Ygd2luZG93ID09PSAndW5kZWZpbmVkJyB8fCAhd2luZG93LmxvY2FsU3RvcmFnZSkgcmV0dXJuO1xuICAgIHdpbmRvdy5sb2NhbFN0b3JhZ2Uuc2V0SXRlbShTVE9SQUdFX0tFWSwgU3RyaW5nKE1hdGgucm91bmQobXMpKSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIFN0b3JhZ2UgdW5hdmFpbGFibGUgb3IgYmxvY2tlZDsgY29udGludWUgZ3JhY2VmdWxseS5cbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZEJlc3RUaW1lTXMoKTogUHJvbWlzZTxudW1iZXIgfCBudWxsPiB7XG4gIGNvbnN0IGxvY2FsQmVzdCA9IHJlYWRMb2NhbEZhbGxiYWNrKCk7XG4gIHRyeSB7XG4gICAgY29uc3Qgc2F2ZWQgPSBhd2FpdCBsb2FkU3RhdGU8U2F2ZWRSZWNvcmQ+KFNUT1JBR0VfS0VZLCB7IGJlc3RUaW1lTXM6IG51bGwgfSk7XG4gICAgY29uc3QgcGxhdGZvcm1CZXN0ID1cbiAgICAgIHNhdmVkICYmIHR5cGVvZiBzYXZlZCA9PT0gJ29iamVjdCcgJiYgTnVtYmVyLmlzRmluaXRlKHNhdmVkLmJlc3RUaW1lTXMpICYmIChzYXZlZC5iZXN0VGltZU1zIGFzIG51bWJlcikgPiAwXG4gICAgICAgID8gTWF0aC5yb3VuZChzYXZlZC5iZXN0VGltZU1zIGFzIG51bWJlcilcbiAgICAgICAgOiBudWxsO1xuXG4gICAgaWYgKHBsYXRmb3JtQmVzdCAhPT0gbnVsbCAmJiBsb2NhbEJlc3QgIT09IG51bGwpIHtcbiAgICAgIHJldHVybiBNYXRoLm1pbihwbGF0Zm9ybUJlc3QsIGxvY2FsQmVzdCk7XG4gICAgfVxuICAgIHJldHVybiBwbGF0Zm9ybUJlc3QgPz8gbG9jYWxCZXN0O1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbG9jYWxCZXN0O1xuICB9XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlQmVzdFRpbWVNcyhtczogbnVtYmVyKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmICghTnVtYmVyLmlzRmluaXRlKG1zKSB8fCBtcyA8PSAwKSByZXR1cm47XG4gIGNvbnN0IHJvdW5kZWQgPSBNYXRoLnJvdW5kKG1zKTtcbiAgd3JpdGVMb2NhbEZhbGxiYWNrKHJvdW5kZWQpO1xuICB0cnkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZTxTYXZlZFJlY29yZD4oU1RPUkFHRV9LRVksIHsgYmVzdFRpbWVNczogcm91bmRlZCB9KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gU3RvcmFnZSB1bmF2YWlsYWJsZSBvciBibG9ja2VkOyBjb250aW51ZSBncmFjZWZ1bGx5LlxuICB9XG59XG4iLCAiZXhwb3J0IHR5cGUgU2NyZWVuU3RhdGUgPSAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJztcblxuZXhwb3J0IHR5cGUgR2FtZU1vZGUgPSAnc2luZ2xlJyB8ICdmaXZlJyB8ICdnYXVudGxldDMnIHwgJ2N1c3RvbSc7XG5cbmV4cG9ydCB0eXBlIE1hdGNoUGhhc2UgPSAncmVhZHknIHwgJ3dhaXRpbmcnIHwgJ3NpZ25hbCcgfCAncmVzb2x2ZWQnO1xuXG5leHBvcnQgdHlwZSBSb3VuZE91dGNvbWVUeXBlID0gJ3dpbicgfCAnc2xvdycgfCAnZWFybHknIHwgJ3RpbWVvdXQnO1xuXG5leHBvcnQgdHlwZSBGZWludFR5cGUgPSAnc3RlcF9sdW5nZScgfCAnZXllX2N1dGluJyB8ICd3aGl0ZV9wZXRhbHMnO1xuXG5leHBvcnQgdHlwZSBSYW5rTmFtZSA9ICdcdTc5NUVcdTkwMUYnIHwgJ1x1OTA1NFx1NEVCQScgfCAnXHU1MjYzXHU4QzZBJyB8ICdcdTY3MDlcdTZCQjVcdTgwMDUnIHwgJ1x1NEZFRVx1ODg0Q1x1MzA0Mlx1MzA4Qlx1MzA2RVx1MzA3Ric7XG5cbmV4cG9ydCBpbnRlcmZhY2UgUm91bmRSZXN1bHQge1xuICByb3VuZEluZGV4OiBudW1iZXI7IC8vIDAtYmFzZWRcbiAgb3Bwb25lbnRJZDogc3RyaW5nO1xuICBvcHBvbmVudE5hbWU6IHN0cmluZztcbiAgb3V0Y29tZTogUm91bmRPdXRjb21lVHlwZTtcbiAgd29uOiBib29sZWFuO1xuICByZWFjdGlvbk1zOiBudW1iZXIgfCBudWxsOyAvLyBudWxsIGZvciBlYXJseSBwcmVzcyBvciB0aW1lb3V0XG4gIHJhbms6IFJhbmtOYW1lIHwgbnVsbDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBGZWludEV2ZW50IHtcbiAgdHlwZTogRmVpbnRUeXBlO1xuICB0cmlnZ2VyT2Zmc2V0TXM6IG51bWJlcjsgLy8gZWxhcHNlZCB0aW1lIGluIHdhaXRpbmcgcGhhc2VcbiAgZHVyYXRpb25NczogbnVtYmVyO1xuICB0cmlnZ2VyZWQ6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQWN0aXZlRmVpbnRWaXN1YWwge1xuICB0eXBlOiBGZWludFR5cGU7XG4gIGVsYXBzZWRNczogbnVtYmVyO1xuICBkdXJhdGlvbk1zOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU2xhc2hFZmZlY3RTdGF0ZSB7XG4gIGFjdGl2ZTogYm9vbGVhbjtcbiAgZWxhcHNlZE1zOiBudW1iZXI7XG4gIGR1cmF0aW9uTXM6IG51bWJlcjtcbiAgaXNTdWNjZXNzOiBib29sZWFuO1xuICBzdGFtcENoYXI6IHN0cmluZztcbiAgc3RhbXBTdWJUZXh0OiBzdHJpbmc7XG4gIHJlYWN0aW9uVGV4dDogc3RyaW5nO1xuICBpc05ld0Jlc3Q6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZVB1YmxpY1N0YXRlIHtcbiAgc2NyZWVuOiBTY3JlZW5TdGF0ZTtcbiAgc2NvcmU6IG51bWJlcjtcbiAgbGl2ZXM6IG51bWJlcjtcbiAgbW9kZTogR2FtZU1vZGU7XG4gIHBoYXNlOiBNYXRjaFBoYXNlO1xuICByb3VuZDogbnVtYmVyO1xuICB0b3RhbFJvdW5kczogbnVtYmVyO1xuICB3aW5zOiBudW1iZXI7XG4gIG9wcG9uZW50SWQ6IHN0cmluZztcbiAgb3Bwb25lbnROYW1lOiBzdHJpbmc7XG4gIGJlc3RUaW1lTXM6IG51bWJlciB8IG51bGw7XG4gIGxhc3RSZWFjdGlvbk1zOiBudW1iZXIgfCBudWxsO1xuICBsYXN0T3V0Y29tZTogUm91bmRPdXRjb21lVHlwZSB8IG51bGw7XG4gIGZlaW50QWN0aXZlOiBGZWludFR5cGUgfCBudWxsO1xuICBwbGF5ZXI6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBHYW1lSGFuZGxlIHtcbiAgc3RhdGU6IEdhbWVQdWJsaWNTdGF0ZTtcbiAgc2ltKHNlY29uZHM6IG51bWJlcik6IHZvaWQ7XG4gIHBhdXNlKCk6IHZvaWQ7XG4gIHJlc3VtZSgpOiB2b2lkO1xufVxuXG5kZWNsYXJlIGdsb2JhbCB7XG4gIGludGVyZmFjZSBXaW5kb3cge1xuICAgIGdhbWU/OiBHYW1lSGFuZGxlO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZVJhbmsocmVhY3Rpb25NczogbnVtYmVyKTogUmFua05hbWUge1xuICBpZiAocmVhY3Rpb25NcyA8PSAxNTApIHJldHVybiAnXHU3OTVFXHU5MDFGJztcbiAgaWYgKHJlYWN0aW9uTXMgPD0gMjAwKSByZXR1cm4gJ1x1OTA1NFx1NEVCQSc7XG4gIGlmIChyZWFjdGlvbk1zIDw9IDI1MCkgcmV0dXJuICdcdTUyNjNcdThDNkEnO1xuICBpZiAocmVhY3Rpb25NcyA8PSAzMDApIHJldHVybiAnXHU2NzA5XHU2QkI1XHU4MDA1JztcbiAgcmV0dXJuICdcdTRGRUVcdTg4NENcdTMwNDJcdTMwOEJcdTMwNkVcdTMwN0YnO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0U2Vjb25kcyhtczogbnVtYmVyKTogc3RyaW5nIHtcbiAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWF4KDAsIG1zKTtcbiAgcmV0dXJuIGAkeyhjbGFtcGVkIC8gMTAwMCkudG9GaXhlZCgzKX1cdTc5RDJgO1xufVxuIiwgImltcG9ydCB7IEFUTEFTX0NPTFMsIEFUTEFTX1JPV1MsIENIQVJBQ1RFUlMsIHR5cGUgQ2hhcmFjdGVyU3BlYyB9IGZyb20gJy4vY2hhcmFjdGVycyc7XG5pbXBvcnQge1xuICBldmFsdWF0ZVJhbmssXG4gIGZvcm1hdFNlY29uZHMsXG4gIHR5cGUgR2FtZU1vZGUsXG4gIHR5cGUgUm91bmRSZXN1bHQsXG59IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFVJQ2FsbGJhY2tzIHtcbiAgb25TZWxlY3RTaW5nbGVPcHBvbmVudDogKGNoYXJhY3RlcklkOiBzdHJpbmcpID0+IHZvaWQ7XG4gIG9uU3RhcnRGaXZlOiAoKSA9PiB2b2lkO1xuICBvblN0YXJ0R2F1bnRsZXQzOiAoKSA9PiB2b2lkO1xuICBvblNlbGVjdEN1c3RvbU9wcG9uZW50OiAoY2hhcmFjdGVySWQ6IHN0cmluZykgPT4gdm9pZDtcbiAgb25BYm9ydDogKCkgPT4gdm9pZDtcbiAgb25SZXRyeTogKCkgPT4gdm9pZDtcbiAgb25DaGFuZ2VTaW5nbGVPcHBvbmVudDogKCkgPT4gdm9pZDtcbiAgb25SZXR1cm5UaXRsZTogKCkgPT4gdm9pZDtcbn1cblxuZXhwb3J0IHR5cGUgUm9zdGVyUHVycG9zZSA9ICdzaW5nbGUnIHwgJ2N1c3RvbSc7XG5cbmNvbnN0IEtBTkpJX1JPVU5EUyA9IFsnXHU3QjJDXHU0RTAwXHU3NTZBJywgJ1x1N0IyQ1x1NEU4Q1x1NzU2QScsICdcdTdCMkNcdTRFMDlcdTc1NkEnLCAnXHU3QjJDXHU1NkRCXHU3NTZBJywgJ1x1N0IyQ1x1NEU5NFx1NzU2QSddO1xuXG5leHBvcnQgY2xhc3MgR2FtZVVJIHtcbiAgcHJpdmF0ZSBhdGxhc0ltZzogSFRNTEltYWdlRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZVNjcmVlbjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgdGl0bGVCZXN0UmVjb3JkOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZUJlc3RWYWx1ZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWF0Y2hIdWQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGh1ZE1vZGVMYWJlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkT3Bwb25lbnRMYWJlbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkUm91bmRQaXBzOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRTY3JlZW46IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdFN0YW1wQmFkZ2U6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdEhlYWRpbmc6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdE5ld0Jlc3Q6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdE1ldHJpY0xhYmVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRUaW1lVmFsdWU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdFJhbmtWYWx1ZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0U3VtbWFyeUxlZnQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdEJlc3RSaWdodDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZml2ZVJvdW5kTGlzdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0Q29tbWVudDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0QWN0aW9uczogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuQ2hhbmdlT3Bwb25lbnQ6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGhvd3RvTW9kYWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJvc3Rlck1vZGFsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByb3N0ZXJUaXRsZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcm9zdGVyU3ViOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByb3N0ZXJHcmlkOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBidG5Sb3N0ZXJDbG9zZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmFuZG9tQ2FyZDogSFRNTEJ1dHRvbkVsZW1lbnQgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIHJvc3RlclB1cnBvc2U6IFJvc3RlclB1cnBvc2UgPSAnY3VzdG9tJztcbiAgcHJpdmF0ZSBjYWxsYmFja3M6IFVJQ2FsbGJhY2tzO1xuXG4gIGNvbnN0cnVjdG9yKGF0bGFzSW1nOiBIVE1MSW1hZ2VFbGVtZW50LCBjYWxsYmFja3M6IFVJQ2FsbGJhY2tzKSB7XG4gICAgdGhpcy5hdGxhc0ltZyA9IGF0bGFzSW1nO1xuICAgIHRoaXMuY2FsbGJhY2tzID0gY2FsbGJhY2tzO1xuXG4gICAgdGhpcy50aXRsZVNjcmVlbiA9IHRoaXMucmVxKCd0aXRsZS1zY3JlZW4nKTtcbiAgICB0aGlzLnRpdGxlQmVzdFJlY29yZCA9IHRoaXMucmVxKCd0aXRsZS1iZXN0LXJlY29yZCcpO1xuICAgIHRoaXMudGl0bGVCZXN0VmFsdWUgPSB0aGlzLnJlcSgndGl0bGUtYmVzdC12YWx1ZScpO1xuICAgIHRoaXMubWF0Y2hIdWQgPSB0aGlzLnJlcSgnbWF0Y2gtaHVkJyk7XG4gICAgdGhpcy5odWRNb2RlTGFiZWwgPSB0aGlzLnJlcSgnaHVkLW1vZGUtbGFiZWwnKTtcbiAgICB0aGlzLmh1ZE9wcG9uZW50TGFiZWwgPSB0aGlzLnJlcSgnaHVkLW9wcG9uZW50LWxhYmVsJyk7XG4gICAgdGhpcy5odWRSb3VuZFBpcHMgPSB0aGlzLnJlcSgnaHVkLXJvdW5kLXBpcHMnKTtcbiAgICB0aGlzLnJlc3VsdFNjcmVlbiA9IHRoaXMucmVxKCdyZXN1bHQtc2NyZWVuJyk7XG4gICAgdGhpcy5yZXN1bHRTdGFtcEJhZGdlID0gdGhpcy5yZXEoJ3Jlc3VsdC1zdGFtcC1iYWRnZScpO1xuICAgIHRoaXMucmVzdWx0SGVhZGluZyA9IHRoaXMucmVxKCdyZXN1bHQtaGVhZGluZycpO1xuICAgIHRoaXMucmVzdWx0TmV3QmVzdCA9IHRoaXMucmVxKCdyZXN1bHQtbmV3LWJlc3QnKTtcbiAgICB0aGlzLnJlc3VsdE1ldHJpY0xhYmVsID0gdGhpcy5yZXEoJ3Jlc3VsdC1tZXRyaWMtbGFiZWwnKTtcbiAgICB0aGlzLnJlc3VsdFRpbWVWYWx1ZSA9IHRoaXMucmVxKCdyZXN1bHQtdGltZS12YWx1ZScpO1xuICAgIHRoaXMucmVzdWx0UmFua1ZhbHVlID0gdGhpcy5yZXEoJ3Jlc3VsdC1yYW5rLXZhbHVlJyk7XG4gICAgdGhpcy5yZXN1bHRTdW1tYXJ5TGVmdCA9IHRoaXMucmVxKCdyZXN1bHQtc3VtbWFyeS1sZWZ0Jyk7XG4gICAgdGhpcy5yZXN1bHRCZXN0UmlnaHQgPSB0aGlzLnJlcSgncmVzdWx0LWJlc3QtcmlnaHQnKTtcbiAgICB0aGlzLmZpdmVSb3VuZExpc3QgPSB0aGlzLnJlcSgnZml2ZS1yb3VuZC1saXN0Jyk7XG4gICAgdGhpcy5yZXN1bHRDb21tZW50ID0gdGhpcy5yZXEoJ3Jlc3VsdC1jb21tZW50Jyk7XG4gICAgdGhpcy5yZXN1bHRBY3Rpb25zID0gdGhpcy5yZXEoJ3Jlc3VsdC1hY3Rpb25zJyk7XG4gICAgdGhpcy5idG5DaGFuZ2VPcHBvbmVudCA9IHRoaXMucmVxKCdidG4tY2hhbmdlLW9wcG9uZW50Jyk7XG4gICAgdGhpcy5ob3d0b01vZGFsID0gdGhpcy5yZXEoJ2hvd3RvLW1vZGFsJyk7XG4gICAgdGhpcy5yb3N0ZXJNb2RhbCA9IHRoaXMucmVxKCdyb3N0ZXItbW9kYWwnKTtcbiAgICB0aGlzLnJvc3RlclRpdGxlID0gdGhpcy5yZXEoJ3Jvc3Rlci10aXRsZScpO1xuICAgIHRoaXMucm9zdGVyU3ViID0gdGhpcy5yZXEoJ3Jvc3Rlci1zdWInKTtcbiAgICB0aGlzLnJvc3RlckdyaWQgPSB0aGlzLnJlcSgncm9zdGVyLWdyaWQnKTtcbiAgICB0aGlzLmJ0blJvc3RlckNsb3NlID0gdGhpcy5yZXEoJ2J0bi1yb3N0ZXItY2xvc2UnKTtcblxuICAgIHRoaXMuYmluZEJ1dHRvbnMoKTtcbiAgICB0aGlzLmJ1aWxkUm9zdGVyR3JpZCgpO1xuICB9XG5cbiAgcHJpdmF0ZSByZXEoaWQ6IHN0cmluZyk6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgICBpZiAoIWVsKSB0aHJvdyBuZXcgRXJyb3IoYE1pc3NpbmcgVUkgZWxlbWVudCAjJHtpZH1gKTtcbiAgICByZXR1cm4gZWw7XG4gIH1cblxuICBwcml2YXRlIGJpbmRBY3Rpb25FbChlbDogSFRNTEVsZW1lbnQsIGhhbmRsZXI6ICgpID0+IHZvaWQsIGFsbG93U2Nyb2xsRHJhZyA9IGZhbHNlKTogdm9pZCB7XG4gICAgbGV0IGhhbmRsZWRQb2ludGVyID0gZmFsc2U7XG4gICAgbGV0IGhhZFBvaW50ZXJEb3duID0gZmFsc2U7XG4gICAgbGV0IGRvd25YID0gMDtcbiAgICBsZXQgZG93blkgPSAwO1xuXG4gICAgaWYgKGFsbG93U2Nyb2xsRHJhZykge1xuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgICBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ21vdXNlJyAmJiBlLmJ1dHRvbiAhPT0gMCkgcmV0dXJuO1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBoYWRQb2ludGVyRG93biA9IHRydWU7XG4gICAgICAgIGRvd25YID0gZS5jbGllbnRYO1xuICAgICAgICBkb3duWSA9IGUuY2xpZW50WTtcbiAgICAgIH0pO1xuICAgICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIGNvbnN0IGRpc3QgPSBoYWRQb2ludGVyRG93biA/IE1hdGguaHlwb3QoZS5jbGllbnRYIC0gZG93blgsIGUuY2xpZW50WSAtIGRvd25ZKSA6IDA7XG4gICAgICAgIGhhZFBvaW50ZXJEb3duID0gZmFsc2U7XG4gICAgICAgIGlmIChkaXN0ID4gMTQpIHJldHVybjtcbiAgICAgICAgaWYgKGVsIGluc3RhbmNlb2YgSFRNTEJ1dHRvbkVsZW1lbnQpIHtcbiAgICAgICAgICBlbC5ibHVyKCk7XG4gICAgICAgIH1cbiAgICAgICAgaGFuZGxlcigpO1xuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKGUucG9pbnRlclR5cGUgPT09ICdtb3VzZScgJiYgZS5idXR0b24gIT09IDApIHJldHVybjtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICBoYW5kbGVkUG9pbnRlciA9IHRydWU7XG4gICAgICBoYW5kbGVyKCk7XG4gICAgICB3aW5kb3cuc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICAgIGhhbmRsZWRQb2ludGVyID0gZmFsc2U7XG4gICAgICB9LCAyNTApO1xuICAgIH0pO1xuXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIGlmIChoYW5kbGVkUG9pbnRlcikge1xuICAgICAgICBoYW5kbGVkUG9pbnRlciA9IGZhbHNlO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBoYW5kbGVyKCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRCdXR0b25zKCk6IHZvaWQge1xuICAgIHRoaXMuYmluZEFjdGlvbkVsKHRoaXMucmVxKCdidG4tc2luZ2xlJyksICgpID0+IHRoaXMub3BlblJvc3Rlcignc2luZ2xlJykpO1xuICAgIHRoaXMuYmluZEFjdGlvbkVsKHRoaXMucmVxKCdidG4tZml2ZScpLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblN0YXJ0Rml2ZSgpKTtcbiAgICB0aGlzLmJpbmRBY3Rpb25FbCh0aGlzLnJlcSgnYnRuLWdhdW50bGV0MycpLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblN0YXJ0R2F1bnRsZXQzKCkpO1xuICAgIHRoaXMuYmluZEFjdGlvbkVsKHRoaXMucmVxKCdidG4tcm9zdGVyJyksICgpID0+IHRoaXMub3BlblJvc3RlcignY3VzdG9tJykpO1xuICAgIHRoaXMuYmluZEFjdGlvbkVsKHRoaXMuYnRuUm9zdGVyQ2xvc2UsICgpID0+IHRoaXMuY2xvc2VSb3N0ZXIoKSk7XG4gICAgdGhpcy5iaW5kQWN0aW9uRWwodGhpcy5yZXEoJ2J0bi1ob3d0bycpLCAoKSA9PiB0aGlzLm9wZW5Ib3dUbygpKTtcbiAgICB0aGlzLmJpbmRBY3Rpb25FbCh0aGlzLnJlcSgnYnRuLWhvd3RvLWNsb3NlJyksICgpID0+IHRoaXMuY2xvc2VIb3dUbygpKTtcbiAgICB0aGlzLmJpbmRBY3Rpb25FbCh0aGlzLnJlcSgnYnRuLWFib3J0JyksICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uQWJvcnQoKSk7XG4gICAgdGhpcy5iaW5kQWN0aW9uRWwodGhpcy5yZXEoJ2J0bi1yZXRyeScpLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblJldHJ5KCkpO1xuICAgIHRoaXMuYmluZEFjdGlvbkVsKHRoaXMuYnRuQ2hhbmdlT3Bwb25lbnQsICgpID0+IHRoaXMuY2FsbGJhY2tzLm9uQ2hhbmdlU2luZ2xlT3Bwb25lbnQoKSk7XG4gICAgdGhpcy5iaW5kQWN0aW9uRWwodGhpcy5yZXEoJ2J0bi10by10aXRsZScpLCAoKSA9PiB0aGlzLmNhbGxiYWNrcy5vblJldHVyblRpdGxlKCkpO1xuXG4gICAgdGhpcy5ob3d0b01vZGFsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGUuc3RvcFByb3BhZ2F0aW9uKCk7XG4gICAgICBpZiAoZS50YXJnZXQgPT09IHRoaXMuaG93dG9Nb2RhbCkge1xuICAgICAgICB0aGlzLmNsb3NlSG93VG8oKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHRoaXMucm9zdGVyTW9kYWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgIGlmIChlLnRhcmdldCA9PT0gdGhpcy5yb3N0ZXJNb2RhbCkge1xuICAgICAgICB0aGlzLmNsb3NlUm9zdGVyKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUm9zdGVyR3JpZCgpOiB2b2lkIHtcbiAgICB0aGlzLnJvc3RlckdyaWQuaW5uZXJIVE1MID0gJyc7XG5cbiAgICAvLyBUb3AtbGVmdCBcIlx1MzBFOVx1MzBGM1x1MzBDMFx1MzBFMFwiIGNhcmQgKHNob3duIG9ubHkgaW4gXHU0RTAwXHU3NjdBXHU1MkREXHU4Q0EwKVxuICAgIGNvbnN0IHJhbmRvbUJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgIHJhbmRvbUJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgcmFuZG9tQnRuLmlkID0gJ3Jvc3Rlci1jYXJkLXJhbmRvbSc7XG4gICAgcmFuZG9tQnRuLmNsYXNzTmFtZSA9ICdyb3N0ZXItY2FyZCByb3N0ZXItY2FyZC1yYW5kb20gaGlkZGVuJztcbiAgICByYW5kb21CdG4uZGF0YXNldC5jaGFyYWN0ZXJJZCA9ICdyYW5kb20nO1xuICAgIHJhbmRvbUJ0bi5zZXRBdHRyaWJ1dGUoJ2FyaWEtbGFiZWwnLCAnXHUzMEU5XHUzMEYzXHUzMEMwXHUzMEUwXHVGRjA4MTRcdTRFQkFcdTMwNEJcdTMwODlcdTYyQkRcdTkwNzhcdUZGMDknKTtcblxuICAgIGNvbnN0IHJhbmRvbUljb24gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICByYW5kb21JY29uLmNsYXNzTmFtZSA9ICdyb3N0ZXItdGh1bWIgcm9zdGVyLXJhbmRvbS1pY29uJztcbiAgICByYW5kb21JY29uLnNldEF0dHJpYnV0ZSgnYXJpYS1oaWRkZW4nLCAndHJ1ZScpO1xuICAgIGNvbnN0IHFNYXJrID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIHFNYXJrLmNsYXNzTmFtZSA9ICdyb3N0ZXItcmFuZG9tLXEnO1xuICAgIHFNYXJrLnRleHRDb250ZW50ID0gJ1x1RkYxRic7XG4gICAgcmFuZG9tSWNvbi5hcHBlbmRDaGlsZChxTWFyayk7XG5cbiAgICBjb25zdCByYW5kb21OYW1lID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgcmFuZG9tTmFtZS5jbGFzc05hbWUgPSAncm9zdGVyLW5hbWUnO1xuICAgIHJhbmRvbU5hbWUudGV4dENvbnRlbnQgPSAnXHUzMEU5XHUzMEYzXHUzMEMwXHUzMEUwJztcblxuICAgIGNvbnN0IHJhbmRvbVRhZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIHJhbmRvbVRhZy5jbGFzc05hbWUgPSAncm9zdGVyLXRhZyc7XG4gICAgcmFuZG9tVGFnLnRleHRDb250ZW50ID0gJzE0XHU0RUJBXHUzMDRCXHUzMDg5XHU2MkJEXHU5MDc4JztcblxuICAgIHJhbmRvbUJ0bi5hcHBlbmQocmFuZG9tSWNvbiwgcmFuZG9tTmFtZSwgcmFuZG9tVGFnKTtcbiAgICB0aGlzLmJpbmRBY3Rpb25FbChcbiAgICAgIHJhbmRvbUJ0bixcbiAgICAgICgpID0+IHtcbiAgICAgICAgaWYgKCF0aGlzLmlzUm9zdGVyT3BlbigpIHx8IHRoaXMucm9zdGVyUHVycG9zZSAhPT0gJ3NpbmdsZScpIHJldHVybjtcbiAgICAgICAgY29uc3QgcGlja2VkID0gQ0hBUkFDVEVSU1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBDSEFSQUNURVJTLmxlbmd0aCldO1xuICAgICAgICBpZiAoIXBpY2tlZCkgcmV0dXJuO1xuICAgICAgICB0aGlzLmNsb3NlUm9zdGVyKCk7XG4gICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uU2VsZWN0U2luZ2xlT3Bwb25lbnQocGlja2VkLmlkKTtcbiAgICAgIH0sXG4gICAgICB0cnVlLFxuICAgICk7XG4gICAgdGhpcy5yYW5kb21DYXJkID0gcmFuZG9tQnRuO1xuICAgIHRoaXMucm9zdGVyR3JpZC5hcHBlbmRDaGlsZChyYW5kb21CdG4pO1xuXG4gICAgY29uc3QgaGFzQXRsYXMgPVxuICAgICAgdGhpcy5hdGxhc0ltZy5jb21wbGV0ZSAmJiB0aGlzLmF0bGFzSW1nLm5hdHVyYWxXaWR0aCA+IDAgJiYgdGhpcy5hdGxhc0ltZy5uYXR1cmFsSGVpZ2h0ID4gMDtcbiAgICBjb25zdCBjZWxsVyA9IGhhc0F0bGFzID8gdGhpcy5hdGxhc0ltZy5uYXR1cmFsV2lkdGggLyBBVExBU19DT0xTIDogNTQwO1xuICAgIGNvbnN0IGNlbGxIID0gaGFzQXRsYXMgPyB0aGlzLmF0bGFzSW1nLm5hdHVyYWxIZWlnaHQgLyBBVExBU19ST1dTIDogNTQwO1xuXG4gICAgZm9yIChjb25zdCBjaCBvZiBDSEFSQUNURVJTKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gJ3Jvc3Rlci1jYXJkJztcbiAgICAgIGJ0bi5kYXRhc2V0LmNoYXJhY3RlcklkID0gY2guaWQ7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYCR7Y2gubmFtZX1cdUZGMDgke2NoLnN0eWxlVGFnfVx1RkYwOWApO1xuXG4gICAgICAvLyBTbGljZSBleGFjdCBjZWxsIGZyb20gZG9qbzE0LWF0bGFzLnBuZyB1c2luZyBDYW52YXMgZHJhd0ltYWdlXG4gICAgICBjb25zdCB0aHVtYkNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICAgICAgdGh1bWJDYW52YXMud2lkdGggPSAxNjA7XG4gICAgICB0aHVtYkNhbnZhcy5oZWlnaHQgPSAxNjA7XG4gICAgICB0aHVtYkNhbnZhcy5jbGFzc05hbWUgPSAncm9zdGVyLXRodW1iJztcbiAgICAgIGNvbnN0IHRjdHggPSB0aHVtYkNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgICAgaWYgKHRjdHggJiYgaGFzQXRsYXMpIHtcbiAgICAgICAgdGN0eC5pbWFnZVNtb290aGluZ0VuYWJsZWQgPSB0cnVlO1xuICAgICAgICB0Y3R4LmltYWdlU21vb3RoaW5nUXVhbGl0eSA9ICdoaWdoJztcbiAgICAgICAgdGN0eC5kcmF3SW1hZ2UoXG4gICAgICAgICAgdGhpcy5hdGxhc0ltZyxcbiAgICAgICAgICBjaC5jb2wgKiBjZWxsVyxcbiAgICAgICAgICBjaC5yb3cgKiBjZWxsSCxcbiAgICAgICAgICBjZWxsVyxcbiAgICAgICAgICBjZWxsSCxcbiAgICAgICAgICAwLFxuICAgICAgICAgIDAsXG4gICAgICAgICAgdGh1bWJDYW52YXMud2lkdGgsXG4gICAgICAgICAgdGh1bWJDYW52YXMuaGVpZ2h0LFxuICAgICAgICApO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBuYW1lRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIG5hbWVFbC5jbGFzc05hbWUgPSAncm9zdGVyLW5hbWUnO1xuICAgICAgbmFtZUVsLnRleHRDb250ZW50ID0gY2gubmFtZTtcblxuICAgICAgY29uc3QgdGFnRWwgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHRhZ0VsLmNsYXNzTmFtZSA9ICdyb3N0ZXItdGFnJztcbiAgICAgIHRhZ0VsLnRleHRDb250ZW50ID0gY2guc3R5bGVUYWc7XG5cbiAgICAgIGJ0bi5hcHBlbmQodGh1bWJDYW52YXMsIG5hbWVFbCwgdGFnRWwpO1xuICAgICAgdGhpcy5iaW5kQWN0aW9uRWwoXG4gICAgICAgIGJ0bixcbiAgICAgICAgKCkgPT4ge1xuICAgICAgICAgIGlmICghdGhpcy5pc1Jvc3Rlck9wZW4oKSkgcmV0dXJuO1xuICAgICAgICAgIGNvbnN0IHB1cnBvc2UgPSB0aGlzLnJvc3RlclB1cnBvc2U7XG4gICAgICAgICAgdGhpcy5jbG9zZVJvc3RlcigpO1xuICAgICAgICAgIGlmIChwdXJwb3NlID09PSAnc2luZ2xlJykge1xuICAgICAgICAgICAgdGhpcy5jYWxsYmFja3Mub25TZWxlY3RTaW5nbGVPcHBvbmVudChjaC5pZCk7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIHRoaXMuY2FsbGJhY2tzLm9uU2VsZWN0Q3VzdG9tT3Bwb25lbnQoY2guaWQpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgdHJ1ZSxcbiAgICAgICk7XG5cbiAgICAgIHRoaXMucm9zdGVyR3JpZC5hcHBlbmRDaGlsZChidG4pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBpc0hvd1RvT3BlbigpOiBib29sZWFuIHtcbiAgICByZXR1cm4gIXRoaXMuaG93dG9Nb2RhbC5jbGFzc0xpc3QuY29udGFpbnMoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIG9wZW5Ib3dUbygpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlUm9zdGVyKCk7XG4gICAgdGhpcy5ob3d0b01vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIGNsb3NlSG93VG8oKTogdm9pZCB7XG4gICAgdGhpcy5ob3d0b01vZGFsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIGlzUm9zdGVyT3BlbigpOiBib29sZWFuIHtcbiAgICByZXR1cm4gIXRoaXMucm9zdGVyTW9kYWwuY2xhc3NMaXN0LmNvbnRhaW5zKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHB1YmxpYyBvcGVuUm9zdGVyKHB1cnBvc2U6IFJvc3RlclB1cnBvc2UgPSAnY3VzdG9tJyk6IHZvaWQge1xuICAgIHRoaXMucm9zdGVyUHVycG9zZSA9IHB1cnBvc2U7XG4gICAgaWYgKHRoaXMucmFuZG9tQ2FyZCkge1xuICAgICAgdGhpcy5yYW5kb21DYXJkLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHB1cnBvc2UgIT09ICdzaW5nbGUnKTtcbiAgICB9XG4gICAgaWYgKHB1cnBvc2UgPT09ICdzaW5nbGUnKSB7XG4gICAgICB0aGlzLnJvc3RlclRpdGxlLnRleHRDb250ZW50ID0gJ1x1NEUwMFx1NzY3QVx1NTJERFx1OENBMFx1MzAwMFx1NzZGOFx1NjI0Qlx1MzA5Mlx1OTA3OFx1NjI5RSc7XG4gICAgICB0aGlzLnJvc3RlclN1Yi50ZXh0Q29udGVudCA9ICdcdTMwRTlcdTMwRjNcdTMwQzBcdTMwRTBcdTMwN0VcdTMwNUZcdTMwNkZcdTUzNDFcdTU2REJcdTRFQkFcdTMwNEJcdTMwODlcdTc2RjhcdTYyNEJcdTMwOTJcdTkwNzhcdTMwOTNcdTMwNjdcdTMwNEZcdTMwNjBcdTMwNTVcdTMwNDQnO1xuICAgICAgdGhpcy5idG5Sb3N0ZXJDbG9zZS50ZXh0Q29udGVudCA9ICdcdTMwQkZcdTMwQTRcdTMwQzhcdTMwRUJcdTMwNzhcdTYyM0JcdTMwOEInO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJvc3RlclRpdGxlLnRleHRDb250ZW50ID0gJ1x1NjMwN1x1NTQwRFx1N0EzRFx1NTNFNCc7XG4gICAgICB0aGlzLnJvc3RlclN1Yi50ZXh0Q29udGVudCA9ICdcdTUzNDFcdTU2REJcdTRFQkFcdTMwNkVcdTkwNTNcdTU4MzRcdTc1MUZcdTMwNEJcdTMwODlcdTVCRkVcdTYyMjZcdTc2RjhcdTYyNEJcdTMwOTJcdTkwNzhcdTMwOTNcdTMwNjdcdTMwNEZcdTMwNjBcdTMwNTVcdTMwNDQnO1xuICAgICAgdGhpcy5idG5Sb3N0ZXJDbG9zZS50ZXh0Q29udGVudCA9ICdcdTYyM0JcdTMwOEInO1xuICAgIH1cbiAgICB0aGlzLmNsb3NlSG93VG8oKTtcbiAgICB0aGlzLnJvc3RlckdyaWQuc2Nyb2xsVG9wID0gMDtcbiAgICB0aGlzLnJvc3Rlck1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIGNsb3NlUm9zdGVyKCk6IHZvaWQge1xuICAgIHRoaXMucm9zdGVyTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIH1cblxuICBwdWJsaWMgc2hvd1RpdGxlKGJlc3RUaW1lTXM6IG51bWJlciB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlSG93VG8oKTtcbiAgICB0aGlzLmNsb3NlUm9zdGVyKCk7XG4gICAgdGhpcy50aXRsZVNjcmVlbi5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLm1hdGNoSHVkLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVzdWx0U2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMudXBkYXRlVGl0bGVCZXN0KGJlc3RUaW1lTXMpO1xuICB9XG5cbiAgcHVibGljIHVwZGF0ZVRpdGxlQmVzdChiZXN0VGltZU1zOiBudW1iZXIgfCBudWxsKTogdm9pZCB7XG4gICAgaWYgKGJlc3RUaW1lTXMgIT09IG51bGwgJiYgTnVtYmVyLmlzRmluaXRlKGJlc3RUaW1lTXMpICYmIGJlc3RUaW1lTXMgPiAwKSB7XG4gICAgICBjb25zdCByYW5rID0gZXZhbHVhdGVSYW5rKGJlc3RUaW1lTXMpO1xuICAgICAgdGhpcy50aXRsZUJlc3RWYWx1ZS50ZXh0Q29udGVudCA9IGAke2Zvcm1hdFNlY29uZHMoYmVzdFRpbWVNcyl9XHVGRjA4JHtyYW5rfVx1RkYwOWA7XG4gICAgICB0aGlzLnRpdGxlQmVzdFJlY29yZC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50aXRsZUJlc3RSZWNvcmQuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNob3dNYXRjaEh1ZChcbiAgICBtb2RlOiBHYW1lTW9kZSxcbiAgICByb3VuZEluZGV4OiBudW1iZXIsXG4gICAgdG90YWxSb3VuZHM6IG51bWJlcixcbiAgICBvcHBvbmVudDogQ2hhcmFjdGVyU3BlYyxcbiAgICByZXN1bHRzOiBSb3VuZFJlc3VsdFtdLFxuICApOiB2b2lkIHtcbiAgICB0aGlzLmNsb3NlSG93VG8oKTtcbiAgICB0aGlzLmNsb3NlUm9zdGVyKCk7XG4gICAgdGhpcy50aXRsZVNjcmVlbi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnJlc3VsdFNjcmVlbi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLm1hdGNoSHVkLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy5odWRPcHBvbmVudExhYmVsLnRleHRDb250ZW50ID0gYFx1NzZGOFx1NjI0Qlx1RkYxQSR7b3Bwb25lbnQubmFtZX1cdUZGMDgke29wcG9uZW50LnN0eWxlVGFnfVx1RkYwOWA7XG5cbiAgICBpZiAobW9kZSA9PT0gJ3NpbmdsZScpIHtcbiAgICAgIHRoaXMuaHVkTW9kZUxhYmVsLnRleHRDb250ZW50ID0gJ1x1NEUwMFx1NzY3QVx1NTJERFx1OENBMCc7XG4gICAgICB0aGlzLmh1ZFJvdW5kUGlwcy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9IGVsc2UgaWYgKG1vZGUgPT09ICdjdXN0b20nKSB7XG4gICAgICB0aGlzLmh1ZE1vZGVMYWJlbC50ZXh0Q29udGVudCA9ICdcdTYzMDdcdTU0MERcdTdBM0RcdTUzRTQnO1xuICAgICAgdGhpcy5odWRSb3VuZFBpcHMuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfSBlbHNlIGlmIChtb2RlID09PSAnZ2F1bnRsZXQzJykge1xuICAgICAgdGhpcy5odWRNb2RlTGFiZWwudGV4dENvbnRlbnQgPSBgXHUzMEU5XHUzMEYzXHUzMEMwXHUzMEUwM1x1NEVCQVx1NjI5Q1x1MzA0RFx1MzAwMCR7cm91bmRJbmRleCArIDF9XHU0RUJBXHU3NkVFIC8gM1x1NEVCQWA7XG4gICAgICB0aGlzLnJlbmRlclJvdW5kUGlwcyh0b3RhbFJvdW5kcywgcm91bmRJbmRleCwgcmVzdWx0cyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGxhYmVsID0gS0FOSklfUk9VTkRTW3JvdW5kSW5kZXhdID8/IGBcdTdCMkMke3JvdW5kSW5kZXggKyAxfVx1NzU2QWA7XG4gICAgICB0aGlzLmh1ZE1vZGVMYWJlbC50ZXh0Q29udGVudCA9IGBcdTRFOTRcdTc1NkFcdTdBM0RcdTUzRTRcdTMwMDAke2xhYmVsfSAvIFx1NEU5NFx1NzU2QWA7XG4gICAgICB0aGlzLnJlbmRlclJvdW5kUGlwcyh0b3RhbFJvdW5kcywgcm91bmRJbmRleCwgcmVzdWx0cyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJSb3VuZFBpcHModG90YWxSb3VuZHM6IG51bWJlciwgcm91bmRJbmRleDogbnVtYmVyLCByZXN1bHRzOiBSb3VuZFJlc3VsdFtdKTogdm9pZCB7XG4gICAgdGhpcy5odWRSb3VuZFBpcHMuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRSb3VuZFBpcHMuaW5uZXJIVE1MID0gJyc7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRvdGFsUm91bmRzOyBpKyspIHtcbiAgICAgIGNvbnN0IHBpcCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHBpcC5jbGFzc05hbWUgPSAncm91bmQtcGlwJztcbiAgICAgIGNvbnN0IHIgPSByZXN1bHRzW2ldO1xuICAgICAgaWYgKHIpIHtcbiAgICAgICAgcGlwLmNsYXNzTGlzdC5hZGQoci53b24gPyAnd2luJyA6ICdsb3NzJyk7XG4gICAgICAgIHBpcC50ZXh0Q29udGVudCA9IHIud29uID8gJ1x1NTJERCcgOiAnXHU4Q0EwJztcbiAgICAgIH0gZWxzZSBpZiAoaSA9PT0gcm91bmRJbmRleCkge1xuICAgICAgICBwaXAuY2xhc3NMaXN0LmFkZCgnY3VycmVudCcpO1xuICAgICAgICBwaXAudGV4dENvbnRlbnQgPSBTdHJpbmcoaSArIDEpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcGlwLnRleHRDb250ZW50ID0gU3RyaW5nKGkgKyAxKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuaHVkUm91bmRQaXBzLmFwcGVuZENoaWxkKHBpcCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHNob3dSZXN1bHQoXG4gICAgbW9kZTogR2FtZU1vZGUsXG4gICAgbGFzdE9wcG9uZW50OiBDaGFyYWN0ZXJTcGVjLFxuICAgIHJlc3VsdHM6IFJvdW5kUmVzdWx0W10sXG4gICAgYmVzdFRpbWVNczogbnVtYmVyIHwgbnVsbCxcbiAgICBhY2hpZXZlZE5ld0Jlc3Q6IGJvb2xlYW4sXG4gICk6IHZvaWQge1xuICAgIHRoaXMuY2xvc2VIb3dUbygpO1xuICAgIHRoaXMuY2xvc2VSb3N0ZXIoKTtcbiAgICB0aGlzLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMubWF0Y2hIdWQuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZXN1bHRTY3JlZW4uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG5cbiAgICBpZiAoYWNoaWV2ZWROZXdCZXN0KSB7XG4gICAgICB0aGlzLnJlc3VsdE5ld0Jlc3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmVzdWx0TmV3QmVzdC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG5cbiAgICB0aGlzLnJlc3VsdEJlc3RSaWdodC50ZXh0Q29udGVudCA9XG4gICAgICBiZXN0VGltZU1zICE9PSBudWxsID8gYFx1ODFFQVx1NURGMVx1NjcwMFx1OTAxRlx1RkYxQSR7Zm9ybWF0U2Vjb25kcyhiZXN0VGltZU1zKX1gIDogJ1x1ODFFQVx1NURGMVx1NjcwMFx1OTAxRlx1RkYxQVx1NjcyQVx1OEExOFx1OTMzMic7XG5cbiAgICBjb25zdCBzaG93Q2hhbmdlT3Bwb25lbnQgPSBtb2RlID09PSAnc2luZ2xlJztcbiAgICB0aGlzLmJ0bkNoYW5nZU9wcG9uZW50LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFzaG93Q2hhbmdlT3Bwb25lbnQpO1xuICAgIHRoaXMucmVzdWx0QWN0aW9ucy5jbGFzc0xpc3QudG9nZ2xlKCd0aHJlZS1hY3Rpb25zJywgc2hvd0NoYW5nZU9wcG9uZW50KTtcblxuICAgIGlmIChtb2RlID09PSAnc2luZ2xlJyB8fCBtb2RlID09PSAnY3VzdG9tJykge1xuICAgICAgdGhpcy5maXZlUm91bmRMaXN0LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgY29uc3QgciA9IHJlc3VsdHNbMF07XG4gICAgICBjb25zdCB3b24gPSByPy53b24gPz8gZmFsc2U7XG5cbiAgICAgIHRoaXMucmVzdWx0U3RhbXBCYWRnZS50ZXh0Q29udGVudCA9IHdvbiA/ICdcdTUyREQnIDogcj8ub3V0Y29tZSA9PT0gJ2Vhcmx5JyA/ICdcdTY1RTknIDogJ1x1OENBMCc7XG4gICAgICB0aGlzLnJlc3VsdFN0YW1wQmFkZ2UuY2xhc3NMaXN0LnRvZ2dsZSgnbG9zcycsICF3b24pO1xuXG4gICAgICBjb25zdCBvcHBQcmVmaXggPSBgXHU1QkZFICR7bGFzdE9wcG9uZW50Lm5hbWV9XHUzMEZCYDtcbiAgICAgIGlmICh3b24pIHtcbiAgICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLnRleHRDb250ZW50ID0gYCR7b3BwUHJlZml4fVx1ODk4Qlx1NTIwN1x1MzA4QVx1NjIxMFx1NTI5RmA7XG4gICAgICB9IGVsc2UgaWYgKHI/Lm91dGNvbWUgPT09ICdlYXJseScpIHtcbiAgICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLnRleHRDb250ZW50ID0gYCR7b3BwUHJlZml4fVx1MzA0QVx1NjI0Qlx1NEVEOFx1MzA0RGA7XG4gICAgICB9IGVsc2UgaWYgKHI/Lm91dGNvbWUgPT09ICd0aW1lb3V0Jykge1xuICAgICAgICB0aGlzLnJlc3VsdEhlYWRpbmcudGV4dENvbnRlbnQgPSBgJHtvcHBQcmVmaXh9XHU2NjQyXHU5NTkzXHU1MjA3XHUzMDhDYDtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMucmVzdWx0SGVhZGluZy50ZXh0Q29udGVudCA9IGAke29wcFByZWZpeH1cdTg5OEJcdTUyMDdcdTMwOEFcdTkwNDVcdTMwOENgO1xuICAgICAgfVxuXG4gICAgICB0aGlzLnJlc3VsdE1ldHJpY0xhYmVsLnRleHRDb250ZW50ID0gJ1x1NTNDRFx1NUZEQ1x1MzBCRlx1MzBBNFx1MzBFMCc7XG4gICAgICBpZiAociAmJiByLnJlYWN0aW9uTXMgIT09IG51bGwpIHtcbiAgICAgICAgdGhpcy5yZXN1bHRUaW1lVmFsdWUudGV4dENvbnRlbnQgPSBmb3JtYXRTZWNvbmRzKHIucmVhY3Rpb25Ncyk7XG4gICAgICAgIHRoaXMucmVzdWx0UmFua1ZhbHVlLnRleHRDb250ZW50ID0gci5yYW5rID8/IGV2YWx1YXRlUmFuayhyLnJlYWN0aW9uTXMpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5yZXN1bHRUaW1lVmFsdWUudGV4dENvbnRlbnQgPSByPy5vdXRjb21lID09PSAnZWFybHknID8gJ1x1MzA0QVx1NjI0Qlx1NEVEOFx1MzA0RCcgOiAnXHU2NjQyXHU5NTkzXHU1MjA3XHUzMDhDJztcbiAgICAgICAgdGhpcy5yZXN1bHRSYW5rVmFsdWUudGV4dENvbnRlbnQgPSAnXHU0RkVFXHU4ODRDXHUzMDQyXHUzMDhCXHUzMDZFXHUzMDdGJztcbiAgICAgIH1cblxuICAgICAgdGhpcy5yZXN1bHRTdW1tYXJ5TGVmdC50ZXh0Q29udGVudCA9IGBcdTc2RjhcdTYyNEJcdUZGMUEke2xhc3RPcHBvbmVudC5uYW1lfVx1RkYwODAuMzAwXHU3OUQyXHU0RUU1XHU1MTg1XHVGRjA5YDtcbiAgICAgIHRoaXMucmVzdWx0Q29tbWVudC50ZXh0Q29udGVudCA9IHRoaXMucGlja1NpbmdsZUNvbW1lbnQobGFzdE9wcG9uZW50LCByKTtcbiAgICB9IGVsc2UgaWYgKG1vZGUgPT09ICdnYXVudGxldDMnKSB7XG4gICAgICBjb25zdCB3aW5zID0gcmVzdWx0cy5maWx0ZXIoKHIpID0+IHIud29uKS5sZW5ndGg7XG4gICAgICBjb25zdCBjbGVhcmVkID0gd2lucyA+PSAzO1xuXG4gICAgICB0aGlzLnJlc3VsdFN0YW1wQmFkZ2UudGV4dENvbnRlbnQgPSBjbGVhcmVkID8gJ1x1NTIzNicgOiAnXHU2NTU3JztcbiAgICAgIHRoaXMucmVzdWx0U3RhbXBCYWRnZS5jbGFzc0xpc3QudG9nZ2xlKCdsb3NzJywgIWNsZWFyZWQpO1xuICAgICAgdGhpcy5yZXN1bHRIZWFkaW5nLnRleHRDb250ZW50ID0gY2xlYXJlZFxuICAgICAgICA/ICdcdTMwRTlcdTMwRjNcdTMwQzBcdTMwRTAzXHU0RUJBXHU2MjlDXHUzMDREXHU5MDU0XHU2MjEwXHVGRjAxJ1xuICAgICAgICA6IGAke3dpbnN9XHU0RUJBXHU2MjlDXHUzMDREXHUzMEZCXHU2NTU3XHU5MDAwYDtcblxuICAgICAgY29uc3QgdmFsaWRUaW1lcyA9IHJlc3VsdHNcbiAgICAgICAgLm1hcCgocikgPT4gci5yZWFjdGlvbk1zKVxuICAgICAgICAuZmlsdGVyKCh2KTogdiBpcyBudW1iZXIgPT4gdiAhPT0gbnVsbCAmJiBOdW1iZXIuaXNGaW5pdGUodikpO1xuICAgICAgY29uc3QgZmFzdGVzdE1zID0gdmFsaWRUaW1lcy5sZW5ndGggPiAwID8gTWF0aC5taW4oLi4udmFsaWRUaW1lcykgOiBudWxsO1xuXG4gICAgICB0aGlzLnJlc3VsdE1ldHJpY0xhYmVsLnRleHRDb250ZW50ID0gJ1x1NjcwMFx1OTAxRlx1MzBCRlx1MzBBNFx1MzBFMCc7XG4gICAgICBpZiAoZmFzdGVzdE1zICE9PSBudWxsKSB7XG4gICAgICAgIHRoaXMucmVzdWx0VGltZVZhbHVlLnRleHRDb250ZW50ID0gZm9ybWF0U2Vjb25kcyhmYXN0ZXN0TXMpO1xuICAgICAgICB0aGlzLnJlc3VsdFJhbmtWYWx1ZS50ZXh0Q29udGVudCA9IGV2YWx1YXRlUmFuayhmYXN0ZXN0TXMpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5yZXN1bHRUaW1lVmFsdWUudGV4dENvbnRlbnQgPSAnXHU4QTE4XHU5MzMyXHUzMDZBXHUzMDU3JztcbiAgICAgICAgdGhpcy5yZXN1bHRSYW5rVmFsdWUudGV4dENvbnRlbnQgPSAnXHU0RkVFXHU4ODRDXHUzMDQyXHUzMDhCXHUzMDZFXHUzMDdGJztcbiAgICAgIH1cblxuICAgICAgdGhpcy5yZXN1bHRTdW1tYXJ5TGVmdC50ZXh0Q29udGVudCA9IGBcdTY0ODNcdTc4MzRcdTY1NzBcdUZGMUEke3dpbnN9IC8gM1x1NEVCQVx1RkYwODNcdTkwMjNcdTUyRERcdTMwNjdcdTUyMzZcdTg5ODdcdUZGMDlgO1xuICAgICAgdGhpcy5yZW5kZXJSb3VuZEJyZWFrZG93bihyZXN1bHRzLCB0cnVlKTtcbiAgICAgIHRoaXMucmVzdWx0Q29tbWVudC50ZXh0Q29udGVudCA9IGNsZWFyZWRcbiAgICAgICAgPyAnXHUzMDBDXHU0RTA5XHU0RUJBXHUzMDZFXHU5NTkzXHU1NDA4XHUzMDQ0XHUzMDkyXHUzMDU5XHUzMDc5XHUzMDY2XHU4OThCXHU1MjA3XHUzMDhBXHUzMDdFXHUzMDU3XHUzMDVGXHUzMDZEXHVGRjAxXHU4OThCXHU0RThCXHUzMDZBXHU0RTA5XHU5MDIzXHU1MkREXHUzMDY3XHUzMDU5XHUzMDBEJ1xuICAgICAgICA6IGAke2xhc3RPcHBvbmVudC5uYW1lfVx1MzAwQ1x1NjBEQ1x1MzA1N1x1MzA0NFx1RkYwMSR7bGFzdE9wcG9uZW50LnN0eWxlVGFnfVx1MzA2RVx1OTU5M1x1NTQwOFx1MzA0NFx1MzAwMVx1MzA4Mlx1MzA0Nlx1NEUwMFx1NUVBNlx1NjMxMVx1MzA5M1x1MzA2N1x1MzA3Rlx1MzA2Nlx1MzA2RFx1MzAwRGA7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIEZpdmUtcm91bmQgcHJhY3RpY2Ugc3VtbWFyeVxuICAgICAgY29uc3Qgd2lucyA9IHJlc3VsdHMuZmlsdGVyKChyKSA9PiByLndvbikubGVuZ3RoO1xuICAgICAgY29uc3QgbG9zc2VzID0gcmVzdWx0cy5sZW5ndGggLSB3aW5zO1xuICAgICAgY29uc3Qgb3ZlcmFsbFdpbiA9IHdpbnMgPj0gMztcblxuICAgICAgdGhpcy5yZXN1bHRTdGFtcEJhZGdlLnRleHRDb250ZW50ID0gb3ZlcmFsbFdpbiA/ICdcdTUyREQnIDogJ1x1OENBMCc7XG4gICAgICB0aGlzLnJlc3VsdFN0YW1wQmFkZ2UuY2xhc3NMaXN0LnRvZ2dsZSgnbG9zcycsICFvdmVyYWxsV2luKTtcbiAgICAgIHRoaXMucmVzdWx0SGVhZGluZy50ZXh0Q29udGVudCA9IG92ZXJhbGxXaW5cbiAgICAgICAgPyBgJHt3aW5zfVx1NTJERCR7bG9zc2VzfVx1NjU1N1x1MzBGQlx1NTJERFx1MzA2MVx1OEQ4QVx1MzA1N1x1RkYwMWBcbiAgICAgICAgOiBgJHt3aW5zfVx1NTJERCR7bG9zc2VzfVx1NjU1N1x1MzBGQlx1OENBMFx1MzA1MVx1OEQ4QVx1MzA1N2A7XG5cbiAgICAgIGNvbnN0IHZhbGlkVGltZXMgPSByZXN1bHRzXG4gICAgICAgIC5tYXAoKHIpID0+IHIucmVhY3Rpb25NcylcbiAgICAgICAgLmZpbHRlcigodik6IHYgaXMgbnVtYmVyID0+IHYgIT09IG51bGwgJiYgTnVtYmVyLmlzRmluaXRlKHYpKTtcbiAgICAgIGNvbnN0IGZhc3Rlc3RNcyA9IHZhbGlkVGltZXMubGVuZ3RoID4gMCA/IE1hdGgubWluKC4uLnZhbGlkVGltZXMpIDogbnVsbDtcblxuICAgICAgdGhpcy5yZXN1bHRNZXRyaWNMYWJlbC50ZXh0Q29udGVudCA9ICdcdTRFOTRcdTc1NkFcdTY3MDBcdTkwMUZcdTMwQkZcdTMwQTRcdTMwRTAnO1xuICAgICAgaWYgKGZhc3Rlc3RNcyAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLnJlc3VsdFRpbWVWYWx1ZS50ZXh0Q29udGVudCA9IGZvcm1hdFNlY29uZHMoZmFzdGVzdE1zKTtcbiAgICAgICAgdGhpcy5yZXN1bHRSYW5rVmFsdWUudGV4dENvbnRlbnQgPSBldmFsdWF0ZVJhbmsoZmFzdGVzdE1zKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMucmVzdWx0VGltZVZhbHVlLnRleHRDb250ZW50ID0gJ1x1OEExOFx1OTMzMlx1MzA2QVx1MzA1Nyc7XG4gICAgICAgIHRoaXMucmVzdWx0UmFua1ZhbHVlLnRleHRDb250ZW50ID0gJ1x1NEZFRVx1ODg0Q1x1MzA0Mlx1MzA4Qlx1MzA2RVx1MzA3Ric7XG4gICAgICB9XG5cbiAgICAgIHRoaXMucmVzdWx0U3VtbWFyeUxlZnQudGV4dENvbnRlbnQgPSBgXHU1MkREXHU2NTcwXHVGRjFBJHt3aW5zfVx1NTJERCAvIDVcdTc1NkFcdUZGMDgzXHU1MkREXHUzMDY3XHU1MkREXHUzMDYxXHU4RDhBXHUzMDU3XHVGRjA5YDtcbiAgICAgIHRoaXMucmVuZGVyUm91bmRCcmVha2Rvd24ocmVzdWx0cywgZmFsc2UpO1xuICAgICAgdGhpcy5yZXN1bHRDb21tZW50LnRleHRDb250ZW50ID0gdGhpcy5waWNrRml2ZUNvbW1lbnQod2lucywgZmFzdGVzdE1zKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlbmRlclJvdW5kQnJlYWtkb3duKHJlc3VsdHM6IFJvdW5kUmVzdWx0W10sIHNob3dPcHBvbmVudE5hbWU6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLmZpdmVSb3VuZExpc3QuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5maXZlUm91bmRMaXN0LmlubmVySFRNTCA9ICcnO1xuICAgIHJlc3VsdHMuZm9yRWFjaCgociwgaWR4KSA9PiB7XG4gICAgICBjb25zdCByb3cgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdkaXYnKTtcbiAgICAgIHJvdy5jbGFzc05hbWUgPSAnZml2ZS1yb3VuZC1yb3cnO1xuXG4gICAgICBjb25zdCBpZHhTcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgaWR4U3Bhbi5jbGFzc05hbWUgPSAnci1pZHgnO1xuICAgICAgaWR4U3Bhbi50ZXh0Q29udGVudCA9IHNob3dPcHBvbmVudE5hbWVcbiAgICAgICAgPyBgJHtpZHggKyAxfVx1NEVCQVx1NzZFRSAke3Iub3Bwb25lbnROYW1lfWBcbiAgICAgICAgOiBLQU5KSV9ST1VORFNbaWR4XSA/PyBgXHU3QjJDJHtpZHggKyAxfVx1NzU2QWA7XG5cbiAgICAgIGNvbnN0IHRpbWVTcGFuID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgdGltZVNwYW4uY2xhc3NOYW1lID0gJ3ItdGltZSc7XG4gICAgICBpZiAoci5yZWFjdGlvbk1zICE9PSBudWxsKSB7XG4gICAgICAgIHRpbWVTcGFuLnRleHRDb250ZW50ID0gYCR7Zm9ybWF0U2Vjb25kcyhyLnJlYWN0aW9uTXMpfVx1RkYwOCR7ci5yYW5rID8/IGV2YWx1YXRlUmFuayhyLnJlYWN0aW9uTXMpfVx1RkYwOWA7XG4gICAgICB9IGVsc2UgaWYgKHIub3V0Y29tZSA9PT0gJ2Vhcmx5Jykge1xuICAgICAgICB0aW1lU3Bhbi50ZXh0Q29udGVudCA9ICdcdTMwNEFcdTYyNEJcdTRFRDhcdTMwNEQnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGltZVNwYW4udGV4dENvbnRlbnQgPSAnXHU2NjQyXHU5NTkzXHU1MjA3XHUzMDhDJztcbiAgICAgIH1cblxuICAgICAgY29uc3QgbWFya1NwYW4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICBtYXJrU3Bhbi5jbGFzc05hbWUgPSBgci1tYXJrICR7ci53b24gPyAnd2luJyA6ICdsb3NzJ31gO1xuICAgICAgbWFya1NwYW4udGV4dENvbnRlbnQgPSByLndvbiA/ICdcdTUyRERcdTMwNjEnIDogJ1x1OENBMFx1MzA1MSc7XG5cbiAgICAgIHJvdy5hcHBlbmQoaWR4U3BhbiwgdGltZVNwYW4sIG1hcmtTcGFuKTtcbiAgICAgIHRoaXMuZml2ZVJvdW5kTGlzdC5hcHBlbmRDaGlsZChyb3cpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBwaWNrU2luZ2xlQ29tbWVudChvcHBvbmVudDogQ2hhcmFjdGVyU3BlYywgcjogUm91bmRSZXN1bHQgfCB1bmRlZmluZWQpOiBzdHJpbmcge1xuICAgIGNvbnN0IG5hbWUgPSBvcHBvbmVudC5uYW1lO1xuICAgIGlmICghcikgcmV0dXJuIGAke25hbWV9JHtvcHBvbmVudC5xdW90ZX1gO1xuICAgIGlmIChyLm91dGNvbWUgPT09ICdlYXJseScpIHtcbiAgICAgIHJldHVybiBgJHtuYW1lfVx1MzAwQ1x1MzBENVx1MzBBN1x1MzBBNFx1MzBGM1x1MzBDOFx1MzA2Qlx1OEE5OFx1MzA4Rlx1MzA4Q1x1MzA3RVx1MzA1N1x1MzA1Rlx1MzA2RFx1MzAwMlx1NjcyQ1x1NTQ3RFx1MzA2RVx1OEUwRlx1MzA3Rlx1OEZCQ1x1MzA3Rlx1OTgwMlx1NzBCOVx1MzA2RVx1OEQ2NFx1MzA0NFx1MzAwRVx1RkYwMVx1MzAwRlx1MzA2MFx1MzA1MVx1MzA5Mlx1ODk4Qlx1MzA2Nlx1MzA0Rlx1MzA2MFx1MzA1NVx1MzA0NFx1MzAwRGA7XG4gICAgfVxuICAgIGlmIChyLm91dGNvbWUgPT09ICd0aW1lb3V0Jykge1xuICAgICAgcmV0dXJuIGAke25hbWV9XHUzMDBDXHU1NDA4XHU1NkYzXHUzMDkyXHU4OThCXHU5MDAzXHUzMDU3XHUzMDY2XHUzMDU3XHUzMDdFXHUzMDQ0XHUzMDdFXHUzMDU3XHUzMDVGXHUzMDZEXHUzMDAyXHU1NDdDXHU1NDM4XHUzMDkyXHU2NTc0XHUzMDQ4XHUzMDY2XHUzMDgyXHUzMDQ2XHU0RTAwXHU1RUE2XHUzMDQ0XHUzMDREXHUzMDdFXHUzMDU3XHUzMDg3XHUzMDQ2XHUzMDBEYDtcbiAgICB9XG4gICAgaWYgKHIucmVhY3Rpb25NcyAhPT0gbnVsbCkge1xuICAgICAgaWYgKHIucmVhY3Rpb25NcyA8PSAxNTApIHtcbiAgICAgICAgcmV0dXJuIGAke25hbWV9XHUzMDBDXHUyMDI2XHUyMDI2XHUzMDRBXHU4OThCXHU0RThCXHVGRjAxXHUzMDdFXHUzMDU1XHUzMDZCXHU3OTVFXHU5MDFGXHUzMDZFXHU0RTAwXHU1OTJBXHU1MjAwXHUzMDY3XHUzMDU3XHUzMDVGXHUzMDBEYDtcbiAgICAgIH1cbiAgICAgIGlmIChyLnJlYWN0aW9uTXMgPD0gMjAwKSB7XG4gICAgICAgIHJldHVybiBgJHtuYW1lfVx1MzAwQ1x1N0QyMFx1NjY3NFx1MzA4OVx1MzA1N1x1MzA0NFx1ODk4Qlx1NTIwN1x1MzA4QVx1MzA2N1x1MzA1OVx1MzAwMlx1OEZGN1x1MzA0NFx1MzA2RVx1MzA2QVx1MzA0NFx1NTkyQVx1NTIwMFx1N0I0Qlx1MzA2N1x1MzA1N1x1MzA1Rlx1MzA4OFx1MzAwRGA7XG4gICAgICB9XG4gICAgICBpZiAoci5yZWFjdGlvbk1zIDw9IDI1MCkge1xuICAgICAgICByZXR1cm4gYCR7bmFtZX1cdTMwMENcdTkyRURcdTMwNDRcdTUzQ0RcdTVGRENcdTMwNjdcdTMwNTlcdTMwNkRcdTMwMDJcdTMwNTNcdTMwNkVcdThBQkZcdTVCNTBcdTMwNjdcdTMwNTVcdTMwODlcdTMwNkJcdTc4MTRcdTMwNEVcdTZGODRcdTMwN0VcdTMwNUJcdTMwN0VcdTMwNTdcdTMwODdcdTMwNDZcdTMwMERgO1xuICAgICAgfVxuICAgICAgaWYgKHIucmVhY3Rpb25NcyA8PSAzMDApIHtcbiAgICAgICAgcmV0dXJuIGAke25hbWV9XHUzMDBDXHU4OThCXHU0RThCXHUzMDZBXHU0RTAwXHU2NzJDXHUzMDY3XHUzMDU5XHUzMDAyXHU4NDNEXHUzMDYxXHU3NzQwXHUzMDQ0XHUzMDY2XHU1NDA4XHU1NkYzXHUzMDkyXHU2MzQ5XHUzMDQ4XHUzMDg5XHUzMDhDXHUzMDdFXHUzMDU3XHUzMDVGXHUzMDZEXHUzMDBEYDtcbiAgICAgIH1cbiAgICAgIHJldHVybiBgJHtuYW1lfVx1MzAwQ1x1NTQwOFx1NTZGM1x1MzA2Rlx1ODk4Qlx1MzA0OFx1MzA2Nlx1MzA0NFx1MzA3RVx1MzA1N1x1MzA1Rlx1MzA4OFx1MzAwMlx1MzA0Mlx1MzA2OFx1NEUwMFx1NkI2OVx1MzAwMVx1NTNDRFx1NUZEQ1x1MzA5Mlx1NzgxNFx1MzA0RVx1NkY4NFx1MzA3RVx1MzA1Qlx1MzA3RVx1MzA1N1x1MzA4N1x1MzA0Nlx1MzAwRGA7XG4gICAgfVxuICAgIHJldHVybiBgJHtuYW1lfSR7b3Bwb25lbnQucXVvdGV9YDtcbiAgfVxuXG4gIHByaXZhdGUgcGlja0ZpdmVDb21tZW50KHdpbnM6IG51bWJlciwgZmFzdGVzdE1zOiBudW1iZXIgfCBudWxsKTogc3RyaW5nIHtcbiAgICBpZiAod2lucyA9PT0gNSkge1xuICAgICAgcmV0dXJuIGZhc3Rlc3RNcyAhPT0gbnVsbCAmJiBmYXN0ZXN0TXMgPD0gMTgwXG4gICAgICAgID8gJ1x1N0Y4RVx1N0E3QVx1MzAwQ1x1NEU5NFx1NjIyNlx1NTE2OFx1NTJERFx1MjAyNlx1MjAyNlx1NTcyN1x1NURGQlx1MzA2N1x1MzA1OVx1MzAwMlx1NjcxRFx1MzA2RVx1OTA1M1x1NTgzNFx1MzA2Qlx1NkUwNVx1MzAwNVx1MzA1N1x1MzA0NFx1NTkyQVx1NTIwMFx1N0I0Qlx1MzA0Q1x1OTdGRlx1MzA0RFx1MzA3RVx1MzA1N1x1MzA1Rlx1MzAwRCdcbiAgICAgICAgOiAnXHU3RjhFXHU3QTdBXHUzMDBDXHU0RTk0XHU2MjI2XHU1MTY4XHU1MkREXHUzMDAxXHUzMDRBXHU4OThCXHU0RThCXHUzMDY3XHUzMDU5XHVGRjAxXHU2NzAwXHU1RjhDXHUzMDdFXHUzMDY3XHU5NkM2XHU0RTJEXHUzMDRDXHU5MDE0XHU1MjA3XHUzMDhDXHUzMDdFXHUzMDVCXHUzMDkzXHUzMDY3XHUzMDU3XHUzMDVGXHUzMDZEXHUzMDBEJztcbiAgICB9XG4gICAgaWYgKHdpbnMgPj0gMykge1xuICAgICAgcmV0dXJuICdcdTdGOEVcdTdBN0FcdTMwMENcdTUyRERcdTMwNjFcdThEOEFcdTMwNTdcdTMwNEFcdTMwODFcdTMwNjdcdTMwNjhcdTMwNDZcdTMwNTRcdTMwNTZcdTMwNDRcdTMwN0VcdTMwNTlcdTMwMDJcdTg0M0RcdTMwNjFcdTc3NDBcdTMwNDRcdTMwNUZcdTg5OEJcdTUyMDdcdTMwOEFcdTMwNjdcdTMwNTdcdTMwNUZcdTMwODhcdTMwMEQnO1xuICAgIH1cbiAgICBpZiAod2lucyA+PSAxKSB7XG4gICAgICByZXR1cm4gJ1x1N0Y4RVx1N0E3QVx1MzAwQ1x1NjBEQ1x1MzA1N1x1MzA0NFx1NEUwMFx1NzU2QVx1MzA4Mlx1MzA0Mlx1MzA4QVx1MzA3RVx1MzA1N1x1MzA1Rlx1MzA2RFx1MzAwMlx1NzEyNlx1MzA4OVx1MzA1QVx1MzAwMVx1NTQwOFx1NTZGM1x1MzA5Mlx1MzA4OFx1MzA0Rlx1ODk4Qlx1MzA2Nlx1MzA0NFx1MzA0RFx1MzA3RVx1MzA1N1x1MzA4N1x1MzA0Nlx1MzAwRCc7XG4gICAgfVxuICAgIHJldHVybiAnXHU3RjhFXHU3QTdBXHUzMDBDXHU0RUNBXHU2NUU1XHUzMDZGXHU1QzExXHUzMDU3XHU1MjlCXHUzMDRDXHU1MTY1XHUzMDYzXHUzMDY2XHUzMDQ0XHUzMDVGXHUzMDg4XHUzMDQ2XHUzMDY3XHUzMDU5XHUzMDAyXHU2REYxXHU1NDdDXHU1NDM4XHUzMDU3XHUzMDY2XHUzMDAxXHUzMDdFXHUzMDVGXHU2MzExXHUzMDkzXHUzMDY3XHUzMDRGXHUzMDYwXHUzMDU1XHUzMDQ0XHUzMDZEXHUzMDBEJztcbiAgfVxufVxuIiwgImltcG9ydCB7XG4gIERFRkFVTFRfQ0hBUkFDVEVSLFxuICBnZXRDaGFyYWN0ZXJCeUlkLFxuICBwaWNrUmFuZG9tT3Bwb25lbnRzLFxuICB0eXBlIENoYXJhY3RlclNwZWMsXG59IGZyb20gJy4vY2hhcmFjdGVycyc7XG5pbXBvcnQgeyBEb2pvUmVuZGVyZXIsIExPR0lDQUxfSEVJR0hULCBMT0dJQ0FMX1dJRFRIIH0gZnJvbSAnLi9kb2pvUmVuZGVyZXInO1xuaW1wb3J0IHsgbG9hZEJlc3RUaW1lTXMsIHNhdmVCZXN0VGltZU1zIH0gZnJvbSAnLi9zdG9yYWdlJztcbmltcG9ydCB7XG4gIGV2YWx1YXRlUmFuayxcbiAgZm9ybWF0U2Vjb25kcyxcbiAgdHlwZSBBY3RpdmVGZWludFZpc3VhbCxcbiAgdHlwZSBGZWludEV2ZW50LFxuICB0eXBlIEZlaW50VHlwZSxcbiAgdHlwZSBHYW1lTW9kZSxcbiAgdHlwZSBHYW1lUHVibGljU3RhdGUsXG4gIHR5cGUgTWF0Y2hQaGFzZSxcbiAgdHlwZSBSb3VuZE91dGNvbWVUeXBlLFxuICB0eXBlIFJvdW5kUmVzdWx0LFxuICB0eXBlIFNjcmVlblN0YXRlLFxuICB0eXBlIFNsYXNoRWZmZWN0U3RhdGUsXG59IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHsgR2FtZVVJIH0gZnJvbSAnLi91aSc7XG5cbmNvbnN0IFdJTl9USFJFU0hPTERfTVMgPSAzMDA7XG5jb25zdCBUSU1FT1VUX01TID0gMjAwMDtcbmNvbnN0IFJFQURZX0JSSUVGX01TID0gNDIwO1xuY29uc3QgUkVBTF9MVU5HRV9NUyA9IDE2MDtcbmNvbnN0IFNJTkdMRV9SRVNPTFZFX01TID0gMTI1MDtcbmNvbnN0IE1VTFRJX1JPVU5EX1JFU09MVkVfQVVUT19NUyA9IDE3NTA7XG5jb25zdCBNVUxUSV9ST1VORF9NSU5fQURWQU5DRV9NUyA9IDQ4MDtcblxuZXhwb3J0IGNsYXNzIFNldHN1bmFHYW1lIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIHJlbmRlcmVyOiBEb2pvUmVuZGVyZXI7XG4gIHByaXZhdGUgdWk6IEdhbWVVSTtcblxuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJ3NpbmdsZSc7XG4gIHByaXZhdGUgcGhhc2U6IE1hdGNoUGhhc2UgPSAncmVhZHknO1xuXG4gIHByaXZhdGUgbWF0Y2hPcHBvbmVudHM6IENoYXJhY3RlclNwZWNbXSA9IFtERUZBVUxUX0NIQVJBQ1RFUl07XG4gIHByaXZhdGUgc2luZ2xlT3Bwb25lbnRJZDogc3RyaW5nID0gREVGQVVMVF9DSEFSQUNURVIuaWQ7XG4gIHByaXZhdGUgY3VzdG9tT3Bwb25lbnRJZDogc3RyaW5nID0gREVGQVVMVF9DSEFSQUNURVIuaWQ7XG4gIHByaXZhdGUgY3VycmVudE9wcG9uZW50OiBDaGFyYWN0ZXJTcGVjID0gREVGQVVMVF9DSEFSQUNURVI7XG5cbiAgcHJpdmF0ZSByb3VuZEluZGV4ID0gMDtcbiAgcHJpdmF0ZSByZXN1bHRzOiBSb3VuZFJlc3VsdFtdID0gW107XG4gIHByaXZhdGUgYmVzdFRpbWVNczogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYWNoaWV2ZWROZXdCZXN0SW5NYXRjaCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgdGltZVNlYyA9IDA7XG4gIHByaXZhdGUgcGhhc2VFbGFwc2VkTXMgPSAwO1xuICBwcml2YXRlIHdhaXRUYXJnZXRNcyA9IDI0MDA7XG4gIHByaXZhdGUgcmVhbEx1bmdlU3RhcnRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGZvb3R3b3JrU2VlZCA9IDA7XG5cbiAgLy8gRXhhY3QgdGltZXN0YW1wIGNhcHR1cmVkIGluc2lkZSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUgd2hlbiB0aGUgcmVkIFwiXHVGRjAxXCIgaXMgZmlyc3QgcmVuZGVyZWRcbiAgcHJpdmF0ZSBzaWduYWxWaXNpYmxlID0gZmFsc2U7XG4gIHByaXZhdGUgc2lnbmFsU2hvd25BdFBlcmZNczogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2lnbmFsRWxhcHNlZE1zID0gMDtcblxuICAvLyBGZWludCBzY2hlZHVsaW5nICYgYWN0aXZlIHZpc3VhbFxuICBwcml2YXRlIHNjaGVkdWxlZEZlaW50czogRmVpbnRFdmVudFtdID0gW107XG4gIHByaXZhdGUgZmVpbnRWaXN1YWw6IEFjdGl2ZUZlaW50VmlzdWFsIHwgbnVsbCA9IG51bGw7XG5cbiAgLy8gU2xhc2ggLyBTdGFtcCBmZWVkYmFjayBzdGF0ZVxuICBwcml2YXRlIHNsYXNoOiBTbGFzaEVmZmVjdFN0YXRlID0ge1xuICAgIGFjdGl2ZTogZmFsc2UsXG4gICAgZWxhcHNlZE1zOiAwLFxuICAgIGR1cmF0aW9uTXM6IFNJTkdMRV9SRVNPTFZFX01TLFxuICAgIGlzU3VjY2VzczogZmFsc2UsXG4gICAgc3RhbXBDaGFyOiAnXHU1MkREJyxcbiAgICBzdGFtcFN1YlRleHQ6ICcnLFxuICAgIHJlYWN0aW9uVGV4dDogJycsXG4gICAgaXNOZXdCZXN0OiBmYWxzZSxcbiAgfTtcblxuICAvLyBJbnB1dCBzYWZldHkgZ3VhcmRzXG4gIHByaXZhdGUgcm91bmRSZXNvbHZlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNwYWNlSGVsZCA9IGZhbHNlO1xuICBwcml2YXRlIGlnbm9yZVNwYWNlVW50aWxSZWxlYXNlID0gZmFsc2U7XG4gIHByaXZhdGUgaW5wdXRHdWFyZFVudGlsUGVyZk1zID0gMDtcbiAgcHJpdmF0ZSBpc0NvYXJzZVBvaW50ZXIgPSBmYWxzZTtcblxuICAvLyBMb29wIHN0YXRlXG4gIHByaXZhdGUgcmFmSWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RSYWZQZXJmTXM6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIGRpc3Bvc2VkID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBsYXN0UmVhY3Rpb25NczogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdE91dGNvbWU6IFJvdW5kT3V0Y29tZVR5cGUgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50LCBhdGxhc0ltZzogSFRNTEltYWdlRWxlbWVudCkge1xuICAgIHRoaXMuY2FudmFzID0gY2FudmFzO1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgRG9qb1JlbmRlcmVyKGNhbnZhcyk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRBdGxhc0ltYWdlKGF0bGFzSW1nKTtcblxuICAgIHRoaXMuaXNDb2Fyc2VQb2ludGVyID1cbiAgICAgIHR5cGVvZiB3aW5kb3cgIT09ICd1bmRlZmluZWQnICYmXG4gICAgICB0eXBlb2Ygd2luZG93Lm1hdGNoTWVkaWEgPT09ICdmdW5jdGlvbicgJiZcbiAgICAgIHdpbmRvdy5tYXRjaE1lZGlhKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXM7XG5cbiAgICB0aGlzLnVpID0gbmV3IEdhbWVVSShhdGxhc0ltZywge1xuICAgICAgb25TZWxlY3RTaW5nbGVPcHBvbmVudDogKGNoYXJhY3RlcklkOiBzdHJpbmcpID0+IHtcbiAgICAgICAgdGhpcy5zaW5nbGVPcHBvbmVudElkID0gY2hhcmFjdGVySWQ7XG4gICAgICAgIHRoaXMuc3RhcnRNYXRjaCgnc2luZ2xlJywgY2hhcmFjdGVySWQpO1xuICAgICAgfSxcbiAgICAgIG9uU3RhcnRGaXZlOiAoKSA9PiB0aGlzLnN0YXJ0TWF0Y2goJ2ZpdmUnKSxcbiAgICAgIG9uU3RhcnRHYXVudGxldDM6ICgpID0+IHRoaXMuc3RhcnRNYXRjaCgnZ2F1bnRsZXQzJyksXG4gICAgICBvblNlbGVjdEN1c3RvbU9wcG9uZW50OiAoY2hhcmFjdGVySWQ6IHN0cmluZykgPT4ge1xuICAgICAgICB0aGlzLmN1c3RvbU9wcG9uZW50SWQgPSBjaGFyYWN0ZXJJZDtcbiAgICAgICAgdGhpcy5zdGFydE1hdGNoKCdjdXN0b20nLCBjaGFyYWN0ZXJJZCk7XG4gICAgICB9LFxuICAgICAgb25BYm9ydDogKCkgPT4gdGhpcy5yZXR1cm5Ub1RpdGxlKCksXG4gICAgICBvblJldHJ5OiAoKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdzaW5nbGUnKSB7XG4gICAgICAgICAgdGhpcy5zdGFydE1hdGNoKCdzaW5nbGUnLCB0aGlzLnNpbmdsZU9wcG9uZW50SWQpO1xuICAgICAgICB9IGVsc2UgaWYgKHRoaXMubW9kZSA9PT0gJ2N1c3RvbScpIHtcbiAgICAgICAgICB0aGlzLnN0YXJ0TWF0Y2goJ2N1c3RvbScsIHRoaXMuY3VzdG9tT3Bwb25lbnRJZCk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zdGFydE1hdGNoKHRoaXMubW9kZSk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBvbkNoYW5nZVNpbmdsZU9wcG9uZW50OiAoKSA9PiB7XG4gICAgICAgIHRoaXMucmV0dXJuVG9UaXRsZSgpO1xuICAgICAgICB0aGlzLnVpLm9wZW5Sb3N0ZXIoJ3NpbmdsZScpO1xuICAgICAgfSxcbiAgICAgIG9uUmV0dXJuVGl0bGU6ICgpID0+IHRoaXMucmV0dXJuVG9UaXRsZSgpLFxuICAgIH0pO1xuXG4gICAgdGhpcy5iaW5kSW5wdXRzKCk7XG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuICAgIHRoaXMudWkuc2hvd1RpdGxlKHRoaXMuYmVzdFRpbWVNcyk7XG5cbiAgICAvLyBMb2FkIHNhdmVkIHBlcnNvbmFsIGJlc3QgYXN5bmNocm9ub3VzbHkgKG5ldmVyIGJsb2NrcyBib290KVxuICAgIHZvaWQgbG9hZEJlc3RUaW1lTXMoKS50aGVuKChsb2FkZWQpID0+IHtcbiAgICAgIGlmICh0aGlzLmRpc3Bvc2VkKSByZXR1cm47XG4gICAgICBpZiAobG9hZGVkICE9PSBudWxsICYmICh0aGlzLmJlc3RUaW1lTXMgPT09IG51bGwgfHwgbG9hZGVkIDwgdGhpcy5iZXN0VGltZU1zKSkge1xuICAgICAgICB0aGlzLmJlc3RUaW1lTXMgPSBsb2FkZWQ7XG4gICAgICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgICAgIHRoaXMudWkudXBkYXRlVGl0bGVCZXN0KHRoaXMuYmVzdFRpbWVNcyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnN0YXJ0TG9vcCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kSW5wdXRzKCk6IHZvaWQge1xuICAgIC8vIFN0cmlrZSBpbnB1dCB1c2VzIHBvaW50ZXJkb3duIE9OTFkgKHByZXZlbnRzIG1pc2ZpcmUgZnJvbSBzdGFydCBidXR0b24gcmVsZWFzZSAmIGRvdWJsZSBmaXJlKVxuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnBvaW50ZXJUeXBlID09PSAnbW91c2UnICYmIGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykge1xuICAgICAgICB0aGlzLmlzQ29hcnNlUG9pbnRlciA9IHRydWU7XG4gICAgICB9XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLmhhbmRsZVN0cmlrZUlucHV0KHBlcmZvcm1hbmNlLm5vdygpKTtcbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmIChlLmNvZGUgIT09ICdTcGFjZScgJiYgZS5rZXkgIT09ICcgJykgcmV0dXJuO1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuXG4gICAgICAvLyBJZ25vcmUga2V5IHJlcGVhdCBjb21wbGV0ZWx5XG4gICAgICBpZiAoZS5yZXBlYXQpIHJldHVybjtcblxuICAgICAgLy8gSWdub3JlIGlmIGFscmVhZHkgaGVsZCBkb3duXG4gICAgICBpZiAodGhpcy5zcGFjZUhlbGQpIHJldHVybjtcbiAgICAgIHRoaXMuc3BhY2VIZWxkID0gdHJ1ZTtcblxuICAgICAgaWYgKHRoaXMuaWdub3JlU3BhY2VVbnRpbFJlbGVhc2UpIHJldHVybjtcblxuICAgICAgaWYgKHRoaXMudWkuaXNIb3dUb09wZW4oKSkge1xuICAgICAgICB0aGlzLnVpLmNsb3NlSG93VG8oKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMudWkuaXNSb3N0ZXJPcGVuKCkpIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLmhhbmRsZVN0cmlrZUlucHV0KHBlcmZvcm1hbmNlLm5vdygpKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXl1cCcsIChlKSA9PiB7XG4gICAgICBpZiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUua2V5ID09PSAnICcpIHtcbiAgICAgICAgdGhpcy5zcGFjZUhlbGQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5pZ25vcmVTcGFjZVVudGlsUmVsZWFzZSA9IGZhbHNlO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2JsdXInLCAoKSA9PiB7XG4gICAgICB0aGlzLnNwYWNlSGVsZCA9IGZhbHNlO1xuICAgICAgdGhpcy5pZ25vcmVTcGFjZVVudGlsUmVsZWFzZSA9IGZhbHNlO1xuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHtcbiAgICAgIHRoaXMucmVuZGVyZXIucmVzaXplKCk7XG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3RhcnRNYXRjaChtb2RlOiBHYW1lTW9kZSwgb3Bwb25lbnRJZD86IHN0cmluZyk6IHZvaWQge1xuICAgIHRoaXMubW9kZSA9IG1vZGU7XG4gICAgdGhpcy5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgdGhpcy5yb3VuZEluZGV4ID0gMDtcbiAgICB0aGlzLnJlc3VsdHMgPSBbXTtcbiAgICB0aGlzLmFjaGlldmVkTmV3QmVzdEluTWF0Y2ggPSBmYWxzZTtcbiAgICB0aGlzLmxhc3RSZWFjdGlvbk1zID0gbnVsbDtcbiAgICB0aGlzLmxhc3RPdXRjb21lID0gbnVsbDtcbiAgICB0aGlzLmlucHV0R3VhcmRVbnRpbFBlcmZNcyA9IHBlcmZvcm1hbmNlLm5vdygpICsgMzIwO1xuXG4gICAgaWYgKG1vZGUgPT09ICdzaW5nbGUnKSB7XG4gICAgICBjb25zdCBjaG9zZW4gPSBnZXRDaGFyYWN0ZXJCeUlkKG9wcG9uZW50SWQgPz8gdGhpcy5zaW5nbGVPcHBvbmVudElkKTtcbiAgICAgIHRoaXMuc2luZ2xlT3Bwb25lbnRJZCA9IGNob3Nlbi5pZDtcbiAgICAgIHRoaXMubWF0Y2hPcHBvbmVudHMgPSBbY2hvc2VuXTtcbiAgICB9IGVsc2UgaWYgKG1vZGUgPT09ICdmaXZlJykge1xuICAgICAgdGhpcy5tYXRjaE9wcG9uZW50cyA9IEFycmF5LmZyb20oeyBsZW5ndGg6IDUgfSwgKCkgPT4gREVGQVVMVF9DSEFSQUNURVIpO1xuICAgIH0gZWxzZSBpZiAobW9kZSA9PT0gJ2dhdW50bGV0MycpIHtcbiAgICAgIHRoaXMubWF0Y2hPcHBvbmVudHMgPSBwaWNrUmFuZG9tT3Bwb25lbnRzKDMpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBjaG9zZW4gPSBnZXRDaGFyYWN0ZXJCeUlkKG9wcG9uZW50SWQgPz8gdGhpcy5jdXN0b21PcHBvbmVudElkKTtcbiAgICAgIHRoaXMuY3VzdG9tT3Bwb25lbnRJZCA9IGNob3Nlbi5pZDtcbiAgICAgIHRoaXMubWF0Y2hPcHBvbmVudHMgPSBbY2hvc2VuXTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zcGFjZUhlbGQpIHtcbiAgICAgIHRoaXMuaWdub3JlU3BhY2VVbnRpbFJlbGVhc2UgPSB0cnVlO1xuICAgIH1cblxuICAgIHRoaXMuYmVnaW5Sb3VuZCgwKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0VG90YWxSb3VuZHMoKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5tYXRjaE9wcG9uZW50cy5sZW5ndGg7XG4gIH1cblxuICBwcml2YXRlIGhhc05leHRSb3VuZEFmdGVyQ3VycmVudCgpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5tb2RlID09PSAnc2luZ2xlJyB8fCB0aGlzLm1vZGUgPT09ICdjdXN0b20nKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmICh0aGlzLm1vZGUgPT09ICdnYXVudGxldDMnKSB7XG4gICAgICBjb25zdCBsYXN0ID0gdGhpcy5yZXN1bHRzW3RoaXMucmVzdWx0cy5sZW5ndGggLSAxXTtcbiAgICAgIGlmIChsYXN0ICYmICFsYXN0LndvbikgcmV0dXJuIGZhbHNlOyAvLyBHYXVudGxldCBlbmRzIGltbWVkaWF0ZWx5IG9uIGRlZmVhdFxuICAgICAgcmV0dXJuIHRoaXMucm91bmRJbmRleCArIDEgPCB0aGlzLm1hdGNoT3Bwb25lbnRzLmxlbmd0aDtcbiAgICB9XG4gICAgLy8gZml2ZS1yb3VuZCBwcmFjdGljZSBhbHdheXMgcGxheXMgYWxsIDUgcm91bmRzXG4gICAgcmV0dXJuIHRoaXMucm91bmRJbmRleCArIDEgPCB0aGlzLm1hdGNoT3Bwb25lbnRzLmxlbmd0aDtcbiAgfVxuXG4gIHByaXZhdGUgYmVnaW5Sb3VuZChpbmRleDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yb3VuZEluZGV4ID0gaW5kZXg7XG4gICAgdGhpcy5jdXJyZW50T3Bwb25lbnQgPSB0aGlzLm1hdGNoT3Bwb25lbnRzW2luZGV4XSA/PyBERUZBVUxUX0NIQVJBQ1RFUjtcbiAgICB0aGlzLnBoYXNlID0gJ3JlYWR5JztcbiAgICB0aGlzLnBoYXNlRWxhcHNlZE1zID0gMDtcbiAgICB0aGlzLnJlYWxMdW5nZVN0YXJ0ZWQgPSBmYWxzZTtcbiAgICB0aGlzLmZvb3R3b3JrU2VlZCA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICB0aGlzLnNpZ25hbFZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnNpZ25hbFNob3duQXRQZXJmTXMgPSBudWxsO1xuICAgIHRoaXMuc2lnbmFsRWxhcHNlZE1zID0gMDtcbiAgICB0aGlzLnJvdW5kUmVzb2x2ZWQgPSBmYWxzZTtcbiAgICB0aGlzLmZlaW50VmlzdWFsID0gbnVsbDtcbiAgICB0aGlzLnNsYXNoLmFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMucmVuZGVyZXIuY2xlYXJQZXRhbHMoKTtcblxuICAgIGNvbnN0IHBsYW4gPSB0aGlzLmJ1aWxkUm91bmRUaW1pbmdQbGFuKHRoaXMuY3VycmVudE9wcG9uZW50KTtcbiAgICB0aGlzLndhaXRUYXJnZXRNcyA9IHBsYW4ud2FpdFRhcmdldE1zO1xuICAgIHRoaXMuc2NoZWR1bGVkRmVpbnRzID0gcGxhbi5mZWludHM7XG5cbiAgICB0aGlzLnVpLnNob3dNYXRjaEh1ZChcbiAgICAgIHRoaXMubW9kZSxcbiAgICAgIHRoaXMucm91bmRJbmRleCxcbiAgICAgIHRoaXMuZ2V0VG90YWxSb3VuZHMoKSxcbiAgICAgIHRoaXMuY3VycmVudE9wcG9uZW50LFxuICAgICAgdGhpcy5yZXN1bHRzLFxuICAgICk7XG4gICAgdGhpcy5zeW5jUHVibGljU3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRSb3VuZFRpbWluZ1BsYW4ob3Bwb25lbnQ6IENoYXJhY3RlclNwZWMpOiB7XG4gICAgd2FpdFRhcmdldE1zOiBudW1iZXI7XG4gICAgZmVpbnRzOiBGZWludEV2ZW50W107XG4gIH0ge1xuICAgIC8vIFNwZWNpYWwgY2FzZTogXHU3RjhFXHU3QTdBIG9jY2FzaW9uYWxseSBleGVjdXRlcyBhIDAuNTNzIFx1OTAxRlx1NjUzQiAobm8gZmVpbnRzKVxuICAgIGlmIChcbiAgICAgIG9wcG9uZW50Lm9jY2FzaW9uYWxGYXN0TXMgJiZcbiAgICAgIG9wcG9uZW50Lm9jY2FzaW9uYWxGYXN0Q2hhbmNlICYmXG4gICAgICBNYXRoLnJhbmRvbSgpIDwgb3Bwb25lbnQub2NjYXNpb25hbEZhc3RDaGFuY2VcbiAgICApIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIHdhaXRUYXJnZXRNczogb3Bwb25lbnQub2NjYXNpb25hbEZhc3RNcyxcbiAgICAgICAgZmVpbnRzOiBbXSxcbiAgICAgIH07XG4gICAgfVxuXG4gICAgY29uc3Qgd2FpdE1zID1cbiAgICAgIG9wcG9uZW50LndhaXRNaW5NcyArIE1hdGgucmFuZG9tKCkgKiBNYXRoLm1heCgwLCBvcHBvbmVudC53YWl0TWF4TXMgLSBvcHBvbmVudC53YWl0TWluTXMpO1xuXG4gICAgY29uc3QgZmVpbnRDb3VudCA9XG4gICAgICBvcHBvbmVudC5mZWludENvdW50c1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBvcHBvbmVudC5mZWludENvdW50cy5sZW5ndGgpXSA/PyAwO1xuXG4gICAgaWYgKGZlaW50Q291bnQgPD0gMCkge1xuICAgICAgcmV0dXJuIHsgd2FpdFRhcmdldE1zOiB3YWl0TXMsIGZlaW50czogW10gfTtcbiAgICB9XG5cbiAgICBjb25zdCBtaW5TdGFydE1zID0gMjAwO1xuICAgIGNvbnN0IGhhcmRFbmRNcyA9IHdhaXRNcyAtIFJFQUxfTFVOR0VfTVMgLSAyNDA7XG4gICAgY29uc3Qgd2luZG93RW5kTXMgPSBvcHBvbmVudC5sdXJlRWFybHlcbiAgICAgID8gTWF0aC5taW4od2FpdE1zICogMC41LCBoYXJkRW5kTXMpXG4gICAgICA6IGhhcmRFbmRNcztcblxuICAgIGlmICh3aW5kb3dFbmRNcyA8PSBtaW5TdGFydE1zICsgMTQwKSB7XG4gICAgICByZXR1cm4geyB3YWl0VGFyZ2V0TXM6IHdhaXRNcywgZmVpbnRzOiBbXSB9O1xuICAgIH1cblxuICAgIGNvbnN0IHNwYW4gPSB3aW5kb3dFbmRNcyAtIG1pblN0YXJ0TXM7XG4gICAgY29uc3Qgc2xvdExlbiA9IHNwYW4gLyBmZWludENvdW50O1xuICAgIGNvbnN0IGZlaW50RHVyYXRpb24gPSBNYXRoLm1pbigzNDAsIE1hdGgubWF4KDIxMCwgc2xvdExlbiAqIDAuNjgpKTtcbiAgICBjb25zdCBldmVudHM6IEZlaW50RXZlbnRbXSA9IFtdO1xuXG4gICAgbGV0IHByZXZUeXBlOiBGZWludFR5cGUgfCBudWxsID0gbnVsbDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGZlaW50Q291bnQ7IGkrKykge1xuICAgICAgY29uc3Qgc2xvdFN0YXJ0ID0gbWluU3RhcnRNcyArIGkgKiBzbG90TGVuO1xuICAgICAgY29uc3Qgaml0dGVyUm9vbSA9IE1hdGgubWF4KDEyLCBzbG90TGVuIC0gZmVpbnREdXJhdGlvbiAtIDI0KTtcbiAgICAgIGNvbnN0IHRyaWdnZXJPZmZzZXRNcyA9IHNsb3RTdGFydCArIE1hdGgucmFuZG9tKCkgKiBqaXR0ZXJSb29tO1xuXG4gICAgICBjb25zdCByb2xsID0gTWF0aC5yYW5kb20oKTtcbiAgICAgIGxldCB0eXBlOiBGZWludFR5cGU7XG4gICAgICBpZiAocm9sbCA8IDAuNTIpIHtcbiAgICAgICAgdHlwZSA9ICdzdGVwX2x1bmdlJztcbiAgICAgIH0gZWxzZSBpZiAocm9sbCA8IDAuNzgpIHtcbiAgICAgICAgdHlwZSA9ICdleWVfY3V0aW4nO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdHlwZSA9ICd3aGl0ZV9wZXRhbHMnO1xuICAgICAgfVxuICAgICAgaWYgKHByZXZUeXBlID09PSAnZXllX2N1dGluJyAmJiB0eXBlID09PSAnZXllX2N1dGluJykge1xuICAgICAgICB0eXBlID0gJ3N0ZXBfbHVuZ2UnO1xuICAgICAgfVxuICAgICAgcHJldlR5cGUgPSB0eXBlO1xuXG4gICAgICBldmVudHMucHVzaCh7XG4gICAgICAgIHR5cGUsXG4gICAgICAgIHRyaWdnZXJPZmZzZXRNcyxcbiAgICAgICAgZHVyYXRpb25NczogZmVpbnREdXJhdGlvbixcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIHJldHVybiB7IHdhaXRUYXJnZXRNczogd2FpdE1zLCBmZWludHM6IGV2ZW50cyB9O1xuICB9XG5cbiAgcHVibGljIHJldHVyblRvVGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAndGl0bGUnO1xuICAgIHRoaXMucGhhc2UgPSAncmVhZHknO1xuICAgIHRoaXMuY3VycmVudE9wcG9uZW50ID0gREVGQVVMVF9DSEFSQUNURVI7XG4gICAgdGhpcy5zaWduYWxWaXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy5zaWduYWxTaG93bkF0UGVyZk1zID0gbnVsbDtcbiAgICB0aGlzLmZlaW50VmlzdWFsID0gbnVsbDtcbiAgICB0aGlzLnNsYXNoLmFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMucmVuZGVyZXIuY2xlYXJQZXRhbHMoKTtcbiAgICB0aGlzLnVpLnNob3dUaXRsZSh0aGlzLmJlc3RUaW1lTXMpO1xuICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVN0cmlrZUlucHV0KGlucHV0UGVyZk1zOiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBhdXNlZCkgcmV0dXJuO1xuXG4gICAgLy8gQWxsb3cgc25hcHB5IHRhcC10by1hZHZhbmNlIGJldHdlZW4gcm91bmRzIGluIG11bHRpLXJvdW5kIG1vZGVzXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdyZXNvbHZlZCcpIHtcbiAgICAgIGlmIChcbiAgICAgICAgdGhpcy5oYXNOZXh0Um91bmRBZnRlckN1cnJlbnQoKSAmJlxuICAgICAgICB0aGlzLnNsYXNoLmVsYXBzZWRNcyA+PSBNVUxUSV9ST1VORF9NSU5fQURWQU5DRV9NU1xuICAgICAgKSB7XG4gICAgICAgIHRoaXMuYmVnaW5Sb3VuZCh0aGlzLnJvdW5kSW5kZXggKyAxKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBJZ25vcmUgZG91YmxlIGZpcmluZyBpbiB0aGUgc2FtZSByb3VuZFxuICAgIGlmICh0aGlzLnJvdW5kUmVzb2x2ZWQpIHJldHVybjtcblxuICAgIC8vIEJyaWVmIHN0YW5jZS1pbiBwaGFzZTogaWdub3JlIGNhcnJ5LW92ZXIgdGFwIGZyb20gb3Bwb25lbnQgc2VsZWN0aW9uIG9yIHN0YXJ0IGJ1dHRvbnNcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3JlYWR5Jykge1xuICAgICAgaWYgKHRoaXMucGhhc2VFbGFwc2VkTXMgPCAyNTAgfHwgaW5wdXRQZXJmTXMgPCB0aGlzLmlucHV0R3VhcmRVbnRpbFBlcmZNcykgcmV0dXJuO1xuICAgICAgdGhpcy5yZXNvbHZlUm91bmQoJ2Vhcmx5JywgbnVsbCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICd3YWl0aW5nJykge1xuICAgICAgLy8gUHJlc3NlZCBiZWZvcmUgdGhlIHJlYWwgcmVkIFwiXHVGRjAxXCIgYXQgdGhlIGx1bmdlIHBlYWsgKGluY2x1ZGluZyBkdXJpbmcgYW55IGZlaW50KSAtPiBpbnN0YW50IGxvc3NcbiAgICAgIHRoaXMucmVzb2x2ZVJvdW5kKCdlYXJseScsIG51bGwpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnc2lnbmFsJykge1xuICAgICAgLy8gTWVhc3VyZSByZWFsIHJlYWN0aW9uIHRpbWUgZnJvbSB0aGUgZXhhY3QgckFGIHRpbWVzdGFtcCB3aGVuIFwiXHVGRjAxXCIgd2FzIHJlbmRlcmVkXG4gICAgICBjb25zdCByZWFjdGlvbk1zID1cbiAgICAgICAgdGhpcy5zaWduYWxTaG93bkF0UGVyZk1zICE9PSBudWxsXG4gICAgICAgICAgPyBNYXRoLm1heCgxLCBpbnB1dFBlcmZNcyAtIHRoaXMuc2lnbmFsU2hvd25BdFBlcmZNcylcbiAgICAgICAgICA6IE1hdGgubWF4KDEsIHRoaXMuc2lnbmFsRWxhcHNlZE1zKTtcblxuICAgICAgY29uc3Qgb3V0Y29tZTogUm91bmRPdXRjb21lVHlwZSA9IHJlYWN0aW9uTXMgPD0gV0lOX1RIUkVTSE9MRF9NUyA/ICd3aW4nIDogJ3Nsb3cnO1xuICAgICAgdGhpcy5yZXNvbHZlUm91bmQob3V0Y29tZSwgcmVhY3Rpb25Ncyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZXNvbHZlUm91bmQob3V0Y29tZTogUm91bmRPdXRjb21lVHlwZSwgcmVhY3Rpb25NczogbnVtYmVyIHwgbnVsbCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnJvdW5kUmVzb2x2ZWQpIHJldHVybjtcbiAgICB0aGlzLnJvdW5kUmVzb2x2ZWQgPSB0cnVlO1xuICAgIHRoaXMucGhhc2UgPSAncmVzb2x2ZWQnO1xuICAgIHRoaXMucGhhc2VFbGFwc2VkTXMgPSAwO1xuICAgIHRoaXMuc2lnbmFsVmlzaWJsZSA9IGZhbHNlO1xuICAgIHRoaXMuZmVpbnRWaXN1YWwgPSBudWxsO1xuXG4gICAgY29uc3Qgd29uID0gb3V0Y29tZSA9PT0gJ3dpbic7XG4gICAgY29uc3QgcmFuayA9IHJlYWN0aW9uTXMgIT09IG51bGwgPyBldmFsdWF0ZVJhbmsocmVhY3Rpb25NcykgOiBudWxsO1xuXG4gICAgbGV0IGlzTmV3QmVzdCA9IGZhbHNlO1xuICAgIGlmIChyZWFjdGlvbk1zICE9PSBudWxsICYmIE51bWJlci5pc0Zpbml0ZShyZWFjdGlvbk1zKSAmJiByZWFjdGlvbk1zID4gMCkge1xuICAgICAgaWYgKHRoaXMuYmVzdFRpbWVNcyA9PT0gbnVsbCB8fCByZWFjdGlvbk1zIDwgdGhpcy5iZXN0VGltZU1zKSB7XG4gICAgICAgIHRoaXMuYmVzdFRpbWVNcyA9IE1hdGgucm91bmQocmVhY3Rpb25Ncyk7XG4gICAgICAgIGlzTmV3QmVzdCA9IHRydWU7XG4gICAgICAgIHRoaXMuYWNoaWV2ZWROZXdCZXN0SW5NYXRjaCA9IHRydWU7XG4gICAgICAgIHZvaWQgc2F2ZUJlc3RUaW1lTXModGhpcy5iZXN0VGltZU1zKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCByb3VuZFJlc3VsdDogUm91bmRSZXN1bHQgPSB7XG4gICAgICByb3VuZEluZGV4OiB0aGlzLnJvdW5kSW5kZXgsXG4gICAgICBvcHBvbmVudElkOiB0aGlzLmN1cnJlbnRPcHBvbmVudC5pZCxcbiAgICAgIG9wcG9uZW50TmFtZTogdGhpcy5jdXJyZW50T3Bwb25lbnQubmFtZSxcbiAgICAgIG91dGNvbWUsXG4gICAgICB3b24sXG4gICAgICByZWFjdGlvbk1zOiByZWFjdGlvbk1zICE9PSBudWxsID8gTWF0aC5yb3VuZChyZWFjdGlvbk1zKSA6IG51bGwsXG4gICAgICByYW5rLFxuICAgIH07XG4gICAgdGhpcy5yZXN1bHRzLnB1c2gocm91bmRSZXN1bHQpO1xuICAgIHRoaXMubGFzdFJlYWN0aW9uTXMgPSByb3VuZFJlc3VsdC5yZWFjdGlvbk1zO1xuICAgIHRoaXMubGFzdE91dGNvbWUgPSBvdXRjb21lO1xuXG4gICAgbGV0IHN0YW1wQ2hhciA9ICdcdTUyREQnO1xuICAgIGxldCBzdGFtcFN1YlRleHQgPSAnJztcbiAgICBsZXQgcmVhY3Rpb25UZXh0ID0gJyc7XG5cbiAgICBpZiAob3V0Y29tZSA9PT0gJ3dpbicgJiYgcmVhY3Rpb25NcyAhPT0gbnVsbCkge1xuICAgICAgc3RhbXBDaGFyID0gJ1x1NTJERCc7XG4gICAgICByZWFjdGlvblRleHQgPSBmb3JtYXRTZWNvbmRzKHJlYWN0aW9uTXMpO1xuICAgICAgc3RhbXBTdWJUZXh0ID0gYFx1ODk4Qlx1NTIwN1x1MzA4QVx1NjIxMFx1NTI5Rlx1MzBGQiR7cmFua31gO1xuICAgIH0gZWxzZSBpZiAob3V0Y29tZSA9PT0gJ3Nsb3cnICYmIHJlYWN0aW9uTXMgIT09IG51bGwpIHtcbiAgICAgIHN0YW1wQ2hhciA9ICdcdTkwNDUnO1xuICAgICAgcmVhY3Rpb25UZXh0ID0gZm9ybWF0U2Vjb25kcyhyZWFjdGlvbk1zKTtcbiAgICAgIHN0YW1wU3ViVGV4dCA9IGBcdTg5OEJcdTUyMDdcdTMwOEFcdTkwNDVcdTMwOENcdTMwRkIke3Jhbmt9YDtcbiAgICB9IGVsc2UgaWYgKG91dGNvbWUgPT09ICdlYXJseScpIHtcbiAgICAgIHN0YW1wQ2hhciA9ICdcdTY1RTknO1xuICAgICAgcmVhY3Rpb25UZXh0ID0gJ1x1MzA0QVx1NjI0Qlx1NEVEOFx1MzA0RCc7XG4gICAgICBzdGFtcFN1YlRleHQgPSAnXHU2NUU5XHU2MkJDXHUzMDU3XHU1MzczXHU4Q0EwXHUzMDUxJztcbiAgICB9IGVsc2Uge1xuICAgICAgc3RhbXBDaGFyID0gJ1x1OENBMCc7XG4gICAgICByZWFjdGlvblRleHQgPSAnXHU2NjQyXHU5NTkzXHU1MjA3XHUzMDhDJztcbiAgICAgIHN0YW1wU3ViVGV4dCA9ICcyLjAwMFx1NzlEMlx1N0Q0Q1x1OTA0RSc7XG4gICAgfVxuXG4gICAgY29uc3QgaXNNdWx0aSA9IHRoaXMubW9kZSA9PT0gJ2ZpdmUnIHx8IHRoaXMubW9kZSA9PT0gJ2dhdW50bGV0Myc7XG4gICAgdGhpcy5zbGFzaCA9IHtcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICAgIGVsYXBzZWRNczogMCxcbiAgICAgIGR1cmF0aW9uTXM6IGlzTXVsdGkgPyBNVUxUSV9ST1VORF9SRVNPTFZFX0FVVE9fTVMgOiBTSU5HTEVfUkVTT0xWRV9NUyxcbiAgICAgIGlzU3VjY2Vzczogd29uLFxuICAgICAgc3RhbXBDaGFyLFxuICAgICAgc3RhbXBTdWJUZXh0LFxuICAgICAgcmVhY3Rpb25UZXh0LFxuICAgICAgaXNOZXdCZXN0LFxuICAgIH07XG5cbiAgICBpZiAob3V0Y29tZSA9PT0gJ3dpbicgfHwgb3V0Y29tZSA9PT0gJ3Nsb3cnKSB7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNwYXduU2xhc2hQZXRhbHMod29uKTtcbiAgICB9XG5cbiAgICB0cnkge1xuICAgICAgaWYgKHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnICYmIHR5cGVvZiBuYXZpZ2F0b3IudmlicmF0ZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICBuYXZpZ2F0b3IudmlicmF0ZSh3b24gPyAxOCA6IDMwKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIElnbm9yZSBpZiB1bnN1cHBvcnRlZFxuICAgIH1cblxuICAgIHRoaXMudWkuc2hvd01hdGNoSHVkKFxuICAgICAgdGhpcy5tb2RlLFxuICAgICAgdGhpcy5yb3VuZEluZGV4LFxuICAgICAgdGhpcy5nZXRUb3RhbFJvdW5kcygpLFxuICAgICAgdGhpcy5jdXJyZW50T3Bwb25lbnQsXG4gICAgICB0aGlzLnJlc3VsdHMsXG4gICAgKTtcbiAgICB0aGlzLnN5bmNQdWJsaWNTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5pc2hNYXRjaFRvUmVzdWx0KCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnNsYXNoLmFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuc2lnbmFsVmlzaWJsZSA9IGZhbHNlO1xuICAgIHRoaXMuZmVpbnRWaXN1YWwgPSBudWxsO1xuICAgIHRoaXMudWkuc2hvd1Jlc3VsdChcbiAgICAgIHRoaXMubW9kZSxcbiAgICAgIHRoaXMuY3VycmVudE9wcG9uZW50LFxuICAgICAgdGhpcy5yZXN1bHRzLFxuICAgICAgdGhpcy5iZXN0VGltZU1zLFxuICAgICAgdGhpcy5hY2hpZXZlZE5ld0Jlc3RJbk1hdGNoLFxuICAgICk7XG4gICAgdGhpcy5zeW5jUHVibGljU3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb24oZHRNczogbnVtYmVyLCBmcmFtZVBlcmZNczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHRTZWMgPSBkdE1zIC8gMTAwMDtcbiAgICB0aGlzLnRpbWVTZWMgKz0gZHRTZWM7XG4gICAgdGhpcy5yZW5kZXJlci51cGRhdGVQYXJ0aWNsZXMoZHRTZWMpO1xuXG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnBoYXNlRWxhcHNlZE1zICs9IGR0TXM7XG5cbiAgICBpZiAodGhpcy5mZWludFZpc3VhbCkge1xuICAgICAgdGhpcy5mZWludFZpc3VhbC5lbGFwc2VkTXMgKz0gZHRNcztcbiAgICAgIGlmICh0aGlzLmZlaW50VmlzdWFsLmVsYXBzZWRNcyA+PSB0aGlzLmZlaW50VmlzdWFsLmR1cmF0aW9uTXMpIHtcbiAgICAgICAgdGhpcy5mZWludFZpc3VhbCA9IG51bGw7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdyZWFkeScpIHtcbiAgICAgIGlmICh0aGlzLnBoYXNlRWxhcHNlZE1zID49IFJFQURZX0JSSUVGX01TKSB7XG4gICAgICAgIHRoaXMucGhhc2UgPSAnd2FpdGluZyc7XG4gICAgICAgIHRoaXMucGhhc2VFbGFwc2VkTXMgPSAwO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ3dhaXRpbmcnKSB7XG4gICAgICAvLyBUcmlnZ2VyIHNjaGVkdWxlZCBmZWludHNcbiAgICAgIGZvciAoY29uc3QgZiBvZiB0aGlzLnNjaGVkdWxlZEZlaW50cykge1xuICAgICAgICBpZiAoIWYudHJpZ2dlcmVkICYmIHRoaXMucGhhc2VFbGFwc2VkTXMgPj0gZi50cmlnZ2VyT2Zmc2V0TXMpIHtcbiAgICAgICAgICBmLnRyaWdnZXJlZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy5mZWludFZpc3VhbCA9IHtcbiAgICAgICAgICAgIHR5cGU6IGYudHlwZSxcbiAgICAgICAgICAgIGVsYXBzZWRNczogMCxcbiAgICAgICAgICAgIGR1cmF0aW9uTXM6IGYuZHVyYXRpb25NcyxcbiAgICAgICAgICB9O1xuICAgICAgICAgIHRoaXMucmVuZGVyZXIuc3Bhd25Gb290RHVzdCgnZmVpbnQnKTtcbiAgICAgICAgICBpZiAoZi50eXBlID09PSAnd2hpdGVfcGV0YWxzJykge1xuICAgICAgICAgICAgdGhpcy5yZW5kZXJlci5zcGF3bkZlaW50UGV0YWxzKCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIEJlZ2luIGRlY2lzaXZlIGZvcndhcmQgbHVuZ2UgZHVyaW5nIHRoZSBmaW5hbCBSRUFMX0xVTkdFX01TIGJlZm9yZSBzaWduYWwgcGVha1xuICAgICAgY29uc3QgbHVuZ2VTdGFydE1zID0gTWF0aC5tYXgoMCwgdGhpcy53YWl0VGFyZ2V0TXMgLSBSRUFMX0xVTkdFX01TKTtcbiAgICAgIGlmICghdGhpcy5yZWFsTHVuZ2VTdGFydGVkICYmIHRoaXMucGhhc2VFbGFwc2VkTXMgPj0gbHVuZ2VTdGFydE1zKSB7XG4gICAgICAgIHRoaXMucmVhbEx1bmdlU3RhcnRlZCA9IHRydWU7XG4gICAgICAgIHRoaXMuZmVpbnRWaXN1YWwgPSBudWxsO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnNwYXduRm9vdER1c3QoJ2x1bmdlJyk7XG4gICAgICB9XG5cbiAgICAgIC8vIEF0IHRoZSBwZWFrIG9mIHRoZSByZWFsIGx1bmdlIC0+IGZsYXNoIHRoZSByZWQgXCJcdUZGMDFcIiBhbmQgcmVjb3JkIGV4YWN0IHJBRiBwZXJmb3JtYW5jZS5ub3coKVxuICAgICAgaWYgKHRoaXMucGhhc2VFbGFwc2VkTXMgPj0gdGhpcy53YWl0VGFyZ2V0TXMpIHtcbiAgICAgICAgdGhpcy5waGFzZSA9ICdzaWduYWwnO1xuICAgICAgICB0aGlzLnBoYXNlRWxhcHNlZE1zID0gMDtcbiAgICAgICAgdGhpcy5zaWduYWxWaXNpYmxlID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zaWduYWxFbGFwc2VkTXMgPSAwO1xuICAgICAgICB0aGlzLnNpZ25hbFNob3duQXRQZXJmTXMgPSBmcmFtZVBlcmZNcztcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdzaWduYWwnKSB7XG4gICAgICB0aGlzLnNpZ25hbEVsYXBzZWRNcyA9XG4gICAgICAgIHRoaXMuc2lnbmFsU2hvd25BdFBlcmZNcyAhPT0gbnVsbFxuICAgICAgICAgID8gTWF0aC5tYXgoMCwgZnJhbWVQZXJmTXMgLSB0aGlzLnNpZ25hbFNob3duQXRQZXJmTXMpXG4gICAgICAgICAgOiB0aGlzLnNpZ25hbEVsYXBzZWRNcyArIGR0TXM7XG5cbiAgICAgIGlmICh0aGlzLnNpZ25hbEVsYXBzZWRNcyA+PSBUSU1FT1VUX01TKSB7XG4gICAgICAgIHRoaXMucmVzb2x2ZVJvdW5kKCd0aW1lb3V0JywgbnVsbCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnBoYXNlID09PSAncmVzb2x2ZWQnKSB7XG4gICAgICB0aGlzLnNsYXNoLmVsYXBzZWRNcyArPSBkdE1zO1xuICAgICAgaWYgKHRoaXMuc2xhc2guZWxhcHNlZE1zID49IHRoaXMuc2xhc2guZHVyYXRpb25Ncykge1xuICAgICAgICBpZiAodGhpcy5oYXNOZXh0Um91bmRBZnRlckN1cnJlbnQoKSkge1xuICAgICAgICAgIHRoaXMuYmVnaW5Sb3VuZCh0aGlzLnJvdW5kSW5kZXggKyAxKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmZpbmlzaE1hdGNoVG9SZXN1bHQoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY29tcHV0ZU1vdGlvblNpZ25hbHMoKToge1xuICAgIGZvb3R3b3JrT2Zmc2V0OiBudW1iZXI7XG4gICAgZmVpbnRMdW5nZTogbnVtYmVyO1xuICAgIHJlYWxMdW5nZTogbnVtYmVyO1xuICB9IHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBoYXNlICE9PSAnd2FpdGluZycpIHtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGZvb3R3b3JrT2Zmc2V0OiAwLFxuICAgICAgICBmZWludEx1bmdlOiAwLFxuICAgICAgICByZWFsTHVuZ2U6IHRoaXMucGhhc2UgPT09ICdzaWduYWwnID8gMSA6IDAsXG4gICAgICB9O1xuICAgIH1cblxuICAgIC8vIFN1YnRsZSBvcmdhbmljIGZvcndhcmQvYmFja3dhcmQgZm9vdHdvcmsgKFx1NTI0RFx1NUY4Q1x1MzA2RVx1OERCM1x1OTA0Qlx1MzA3MylcbiAgICBjb25zdCB0ID0gdGhpcy5waGFzZUVsYXBzZWRNcyAvIDEwMDA7XG4gICAgY29uc3QgZm9vdHdvcmtPZmZzZXQgPVxuICAgICAgTWF0aC5zaW4odCAqIDIuNTUgKyB0aGlzLmZvb3R3b3JrU2VlZCkgKiAwLjcyICtcbiAgICAgIE1hdGguc2luKHQgKiA1LjIgKyB0aGlzLmZvb3R3b3JrU2VlZCAqIDEuNykgKiAwLjI4O1xuXG4gICAgLy8gUXVpY2sgc3RlcC1pbiBhbmQgcHVsbC1iYWNrIGN1cnZlIGR1cmluZyBhbiBhY3RpdmUgZmVpbnRcbiAgICBsZXQgZmVpbnRMdW5nZSA9IDA7XG4gICAgaWYgKHRoaXMuZmVpbnRWaXN1YWwpIHtcbiAgICAgIGNvbnN0IHAgPSBNYXRoLm1pbigxLCB0aGlzLmZlaW50VmlzdWFsLmVsYXBzZWRNcyAvIE1hdGgubWF4KDEsIHRoaXMuZmVpbnRWaXN1YWwuZHVyYXRpb25NcykpO1xuICAgICAgaWYgKHAgPCAwLjM4KSB7XG4gICAgICAgIGNvbnN0IHUgPSBwIC8gMC4zODtcbiAgICAgICAgZmVpbnRMdW5nZSA9IDEgLSBNYXRoLnBvdygxIC0gdSwgMik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCB1ID0gKHAgLSAwLjM4KSAvIDAuNjI7XG4gICAgICAgIGZlaW50THVuZ2UgPSBNYXRoLnBvdygxIC0gdSwgMS44KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBEZWNpc2l2ZSBmb3J3YXJkIGx1bmdlIGR1cmluZyB0aGUgZmluYWwgUkVBTF9MVU5HRV9NUywgcGVha2luZyBhdCAxLjAgcmlnaHQgYXMgcmVkIFwiXHVGRjAxXCIgYXBwZWFyc1xuICAgIGxldCByZWFsTHVuZ2UgPSAwO1xuICAgIGNvbnN0IGx1bmdlU3RhcnRNcyA9IE1hdGgubWF4KDAsIHRoaXMud2FpdFRhcmdldE1zIC0gUkVBTF9MVU5HRV9NUyk7XG4gICAgaWYgKHRoaXMucGhhc2VFbGFwc2VkTXMgPj0gbHVuZ2VTdGFydE1zKSB7XG4gICAgICBjb25zdCBkZW5vbSA9IE1hdGgubWF4KDEsIHRoaXMud2FpdFRhcmdldE1zIC0gbHVuZ2VTdGFydE1zKTtcbiAgICAgIGNvbnN0IHUgPSBNYXRoLm1pbigxLCAodGhpcy5waGFzZUVsYXBzZWRNcyAtIGx1bmdlU3RhcnRNcykgLyBkZW5vbSk7XG4gICAgICAvLyBBY2NlbGVyYXRpbmcgZWFzZS1vdXQtcXVhZCBsdW5nZSBpbnRvIHRoZSBwZWFrXG4gICAgICByZWFsTHVuZ2UgPSAxIC0gTWF0aC5wb3coMSAtIHUsIDIuMik7XG4gICAgfVxuXG4gICAgcmV0dXJuIHsgZm9vdHdvcmtPZmZzZXQsIGZlaW50THVuZ2UsIHJlYWxMdW5nZSB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJGcmFtZSgpOiB2b2lkIHtcbiAgICBjb25zdCBtb3Rpb24gPSB0aGlzLmNvbXB1dGVNb3Rpb25TaWduYWxzKCk7XG4gICAgY29uc3QgaXNNdWx0aSA9IHRoaXMubW9kZSA9PT0gJ2ZpdmUnIHx8IHRoaXMubW9kZSA9PT0gJ2dhdW50bGV0Myc7XG5cbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBvcHBvbmVudDogdGhpcy5jdXJyZW50T3Bwb25lbnQsXG4gICAgICB0aW1lU2VjOiB0aGlzLnRpbWVTZWMsXG4gICAgICBwaGFzZUVsYXBzZWRNczogdGhpcy5waGFzZUVsYXBzZWRNcyxcbiAgICAgIGZvb3R3b3JrT2Zmc2V0OiBtb3Rpb24uZm9vdHdvcmtPZmZzZXQsXG4gICAgICBmZWludEx1bmdlOiBtb3Rpb24uZmVpbnRMdW5nZSxcbiAgICAgIHJlYWxMdW5nZTogbW90aW9uLnJlYWxMdW5nZSxcbiAgICAgIHNpZ25hbFZpc2libGU6IHRoaXMuc2lnbmFsVmlzaWJsZSxcbiAgICAgIHNpZ25hbEVsYXBzZWRNczogdGhpcy5zaWduYWxFbGFwc2VkTXMsXG4gICAgICBmZWludFZpc3VhbDogdGhpcy5mZWludFZpc3VhbCxcbiAgICAgIHNsYXNoOiB0aGlzLnNsYXNoLFxuICAgICAgaXNDb2Fyc2VQb2ludGVyOiB0aGlzLmlzQ29hcnNlUG9pbnRlcixcbiAgICAgIGNhbkFkdmFuY2VNdWx0aVJvdW5kOlxuICAgICAgICB0aGlzLnBoYXNlID09PSAncmVzb2x2ZWQnICYmIHRoaXMuc2xhc2guZWxhcHNlZE1zID49IE1VTFRJX1JPVU5EX01JTl9BRFZBTkNFX01TLFxuICAgICAgaXNNdWx0aVJvdW5kOiBpc011bHRpLFxuICAgICAgaGFzTmV4dFJvdW5kOiB0aGlzLmhhc05leHRSb3VuZEFmdGVyQ3VycmVudCgpLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGFydExvb3AoKTogdm9pZCB7XG4gICAgY29uc3QgdGljayA9IChub3c6IG51bWJlcikgPT4ge1xuICAgICAgaWYgKHRoaXMuZGlzcG9zZWQpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLmxhc3RSYWZQZXJmTXMgPT09IG51bGwpIHtcbiAgICAgICAgdGhpcy5sYXN0UmFmUGVyZk1zID0gbm93O1xuICAgICAgfVxuICAgICAgY29uc3QgcmF3RHQgPSBub3cgLSB0aGlzLmxhc3RSYWZQZXJmTXM7XG4gICAgICB0aGlzLmxhc3RSYWZQZXJmTXMgPSBub3c7XG4gICAgICBjb25zdCBkdE1zID0gTWF0aC5taW4oTWF0aC5tYXgocmF3RHQsIDApLCAxMDApO1xuXG4gICAgICBpZiAoIXRoaXMucGF1c2VkKSB7XG4gICAgICAgIGNvbnN0IGZyYW1lUGVyZk1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHRNcywgZnJhbWVQZXJmTXMpO1xuICAgICAgICB0aGlzLnN5bmNQdWJsaWNTdGF0ZSgpO1xuICAgICAgfVxuXG4gICAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gICAgICB0aGlzLnJhZklkID0gd2luZG93LnJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuXG4gICAgdGhpcy5yYWZJZCA9IHdpbmRvdy5yZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUHVibGljU3RhdGUoKTogR2FtZVB1YmxpY1N0YXRlIHtcbiAgICBjb25zdCB3aW5zID0gdGhpcy5yZXN1bHRzLmZpbHRlcigocikgPT4gci53b24pLmxlbmd0aDtcbiAgICBjb25zdCB0b3RhbFJvdW5kcyA9IHRoaXMuZ2V0VG90YWxSb3VuZHMoKTtcbiAgICByZXR1cm4ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIHNjb3JlOiB3aW5zLFxuICAgICAgbGl2ZXM6XG4gICAgICAgIHRoaXMubW9kZSA9PT0gJ2ZpdmUnXG4gICAgICAgICAgPyBNYXRoLm1heCgwLCB0b3RhbFJvdW5kcyAtIHRoaXMucmVzdWx0cy5sZW5ndGgpXG4gICAgICAgICAgOiB0aGlzLnNjcmVlbiA9PT0gJ2dhbWVvdmVyJ1xuICAgICAgICAgICAgPyAwXG4gICAgICAgICAgICA6IDEsXG4gICAgICBtb2RlOiB0aGlzLm1vZGUsXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIHJvdW5kOiB0aGlzLnJvdW5kSW5kZXggKyAxLFxuICAgICAgdG90YWxSb3VuZHMsXG4gICAgICB3aW5zLFxuICAgICAgb3Bwb25lbnRJZDogdGhpcy5jdXJyZW50T3Bwb25lbnQuaWQsXG4gICAgICBvcHBvbmVudE5hbWU6IHRoaXMuY3VycmVudE9wcG9uZW50Lm5hbWUsXG4gICAgICBiZXN0VGltZU1zOiB0aGlzLmJlc3RUaW1lTXMsXG4gICAgICBsYXN0UmVhY3Rpb25NczogdGhpcy5sYXN0UmVhY3Rpb25NcyxcbiAgICAgIGxhc3RPdXRjb21lOiB0aGlzLmxhc3RPdXRjb21lLFxuICAgICAgZmVpbnRBY3RpdmU6IHRoaXMuZmVpbnRWaXN1YWwgPyB0aGlzLmZlaW50VmlzdWFsLnR5cGUgOiBudWxsLFxuICAgICAgcGxheWVyOiB7IHg6IExPR0lDQUxfV0lEVEggLyAyLCB5OiBMT0dJQ0FMX0hFSUdIVCAqIDAuNSB9LFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHN5bmNQdWJsaWNTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlID0gdGhpcy5idWlsZFB1YmxpY1N0YXRlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIHN0YXRlOiB0aGlzLmJ1aWxkUHVibGljU3RhdGUoKSxcbiAgICAgIHNpbTogKHNlY29uZHM6IG51bWJlcikgPT4ge1xuICAgICAgICBjb25zdCB0b3RhbE1zID0gTWF0aC5tYXgoMCwgc2Vjb25kcyAqIDEwMDApO1xuICAgICAgICBjb25zdCBzdGVwID0gMTYuNjY2NztcbiAgICAgICAgbGV0IHJlbWFpbmluZyA9IHRvdGFsTXM7XG4gICAgICAgIGxldCB2aXJ0dWFsTm93ID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICAgIHdoaWxlIChyZW1haW5pbmcgPiAwKSB7XG4gICAgICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbihzdGVwLCByZW1haW5pbmcpO1xuICAgICAgICAgIHZpcnR1YWxOb3cgKz0gZHQ7XG4gICAgICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbihkdCwgdmlydHVhbE5vdyk7XG4gICAgICAgICAgcmVtYWluaW5nIC09IGR0O1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgICAgIH0sXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgICAgIHRoaXMubGFzdFJhZlBlcmZNcyA9IG51bGw7XG4gICAgICB9LFxuICAgIH07XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBTZXRzdW5hR2FtZSB9IGZyb20gJy4vZ2FtZSc7XG5cbmZ1bmN0aW9uIGxvYWRJbWFnZShzcmM6IHN0cmluZyk6IFByb21pc2U8SFRNTEltYWdlRWxlbWVudD4ge1xuICByZXR1cm4gbmV3IFByb21pc2UoKHJlc29sdmUpID0+IHtcbiAgICBjb25zdCBpbWcgPSBuZXcgSW1hZ2UoKTtcbiAgICBpbWcuZGVjb2RpbmcgPSAnYXN5bmMnO1xuICAgIGltZy5vbmxvYWQgPSAoKSA9PiByZXNvbHZlKGltZyk7XG4gICAgaW1nLm9uZXJyb3IgPSAoKSA9PiByZXNvbHZlKGltZyk7XG4gICAgaW1nLnNyYyA9IHNyYztcbiAgfSk7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbiAgaWYgKCFjYW52YXMpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgI2dhbWUtY2FudmFzIGVsZW1lbnQnKTtcbiAgfVxuXG4gIGNvbnN0IGF0bGFzSW1nID0gYXdhaXQgbG9hZEltYWdlKCdhc3NldHMvZG9qbzE0LWF0bGFzLnBuZycpO1xuICBuZXcgU2V0c3VuYUdhbWUoY2FudmFzLCBhdGxhc0ltZyk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgICB2b2lkIGJvb3QoKTtcbiAgfSk7XG59IGVsc2Uge1xuICB2b2lkIGJvb3QoKTtcbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBa0JPLE1BQU0sYUFBYTtBQUNuQixNQUFNLGFBQWE7QUFFbkIsTUFBTSxhQUF1QztBQUFBO0FBQUEsSUFFbEQ7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxNQUNMLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxNQUNYLGFBQWEsQ0FBQyxHQUFHLEdBQUcsR0FBRyxDQUFDO0FBQUEsTUFDeEIsVUFBVTtBQUFBLE1BQ1YsT0FBTztBQUFBLElBQ1Q7QUFBQSxJQUNBO0FBQUEsTUFDRSxJQUFJO0FBQUEsTUFDSixNQUFNO0FBQUEsTUFDTixLQUFLO0FBQUEsTUFDTCxLQUFLO0FBQUEsTUFDTCxXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsTUFDWCxhQUFhLENBQUMsR0FBRyxHQUFHLENBQUM7QUFBQSxNQUNyQixVQUFVO0FBQUEsTUFDVixPQUFPO0FBQUEsSUFDVDtBQUFBLElBQ0E7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNKLE1BQU07QUFBQSxNQUNOLEtBQUs7QUFBQSxNQUNMLEtBQUs7QUFBQSxNQUNMLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxNQUNYLGFBQWEsQ0FBQyxHQUFHLENBQUM7QUFBQSxNQUNsQixVQUFVO0FBQUEsTUFDVixPQUFPO0FBQUEsSUFDVDtBQUFBLElBQ0E7QUFBQSxNQUNFLElBQUk7QUFBQSxNQUNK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
