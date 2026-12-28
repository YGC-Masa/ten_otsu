(() => {
  // src/constants.ts
  var LOGICAL_WIDTH = 540;
  var LOGICAL_HEIGHT = 960;
  var TOTAL_DISTANCE = 300;
  var TIME_LIMIT = 60;
  var BASE_SPEED = 6;
  var BOOST_SPEED = 11.2;
  var STUN_DURATION = 1.6;
  var INVINCIBLE_DURATION = 1.5;
  var BOOST_DURATIONS_BY_STAGE = [0, 3, 7.5, 12];
  var CUTIN_DURATION = 0.85;
  var COUNTDOWN_STEP_SECONDS = 0.72;
  var VISIBLE_DISTANCE = 28;
  var SPAWN_START_DISTANCE = 18;
  var GOAL_CLEAR_ZONE = 15;
  var JUMP_VELOCITY = 6.8;
  var JUMP_GRAVITY = 20.5;
  var LOW_OBSTACLE_CLEAR_HEIGHT = 0.38;
  var HIT_Z_MIN = -0.55;
  var HIT_Z_MAX = 0.75;
  var SPECIAL_STAGE_UNIT = 100;
  var SPECIAL_MAX_STAGES = 3;
  var SPECIAL_GAUGE_INITIAL = 100;
  var SPECIAL_GAUGE_MAX = SPECIAL_STAGE_UNIT * SPECIAL_MAX_STAGES;
  var SPECIAL_GAIN_STEP = 25;
  var RECOVERY_MARK_START = 25;
  var RECOVERY_MARK_INTERVAL = 25;
  function getBoostDurationForStages(stages) {
    const clamped = Math.max(0, Math.min(SPECIAL_MAX_STAGES, Math.floor(stages)));
    return BOOST_DURATIONS_BY_STAGE[clamped];
  }
  var LANE_LOCK_Z = 5.5;
  var SOBA_BIKE_APPROACH_SPEED = 9;
  var SOBA_BIKE_SPAWN_Z = 38;
  var INPUT_COOLDOWN_MS = 65;
  var ASSETS = {
    expectation: "assets/images/al_satomi_expression_11_expectation.webp",
    cutin: "assets/images/cutin_satomi_test.webp",
    cutinDetermined: "assets/images/cutin_satomi_determined.webp",
    cutinShy: "assets/images/cutin_satomi_shy.webp",
    cutinSmile: "assets/images/cutin_satomi_smile.webp",
    smile: "assets/images/satomi-chocolat.png",
    sadness: "assets/images/al_satomi_expression_06_sadness.webp"
  };
  var CUTIN_EXPRESSION_LIST = [
    "expectation",
    "determined",
    "shy",
    "smile"
  ];
  var CUTIN_EXPRESSION_META = {
    expectation: {
      src: ASSETS.cutin,
      alt: "\u671F\u5F85\u3059\u308B\u76EE\u5143\u306E\u91CC\u7F8E"
    },
    determined: {
      src: ASSETS.cutinDetermined,
      alt: "\u771F\u5263\u306A\u76EE\u5143\u306E\u91CC\u7F8E"
    },
    shy: {
      src: ASSETS.cutinShy,
      alt: "\u7167\u308C\u305F\u76EE\u5143\u306E\u91CC\u7F8E"
    },
    smile: {
      src: ASSETS.cutinSmile,
      alt: "\u306B\u3063\u3053\u308A\u3057\u305F\u76EE\u5143\u306E\u91CC\u7F8E"
    }
  };
  var STORAGE_KEY_BEST_TIME = "satomi_sweets_60s_best_time_v1";
  var PALETTE = {
    strawberry: "#E6485C",
    strawberryDark: "#C83247",
    strawberryLight: "#FF8596",
    vanilla: "#FFF8EC",
    vanillaWarm: "#FFEED2",
    choco: "#4A2B1D",
    chocoMid: "#6E4532",
    mint: "#7BD3B6",
    mintDark: "#47A88A",
    gold: "#D4AF37",
    goldLight: "#F8DC78"
  };

  // src/renderer.ts
  var HORIZON_Y = 258;
  var PLAYER_Y = 720;
  var CAMERA_DIST = 4.2;
  var ROAD_HALF_WIDTH_AT_PLAYER = 204;
  var LANE_WIDTH_AT_PLAYER = 132;
  function projectPoint(z, laneOffset) {
    const clampedZ = Math.max(-CAMERA_DIST + 0.5, z);
    const scale = CAMERA_DIST / (CAMERA_DIST + clampedZ);
    const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * scale;
    const x = LOGICAL_WIDTH * 0.5 + laneOffset * LANE_WIDTH_AT_PLAYER * scale;
    return { x, y, scale };
  }
  function projectRoadEdge(z, side, extraUnits = 0) {
    const clampedZ = Math.max(-CAMERA_DIST + 0.5, z);
    const scale = CAMERA_DIST / (CAMERA_DIST + clampedZ);
    const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * scale;
    const x = LOGICAL_WIDTH * 0.5 + side * (ROAD_HALF_WIDTH_AT_PLAYER + extraUnits) * scale;
    return { x, y, scale };
  }
  var SHOP_TYPES = [
    {
      name: "\u30D1\u30F3",
      awningA: "#E89B4C",
      awningB: "#FFF5E1",
      wall: "#F9E6CC",
      trim: "#B86A2E",
      accent: "#D97C2B"
    },
    {
      name: "\u304A\u82B1",
      awningA: "#6CC6A7",
      awningB: "#FFF7F2",
      wall: "#F3FAF6",
      trim: "#43967A",
      accent: "#F07592"
    },
    {
      name: "\u9752\u679C",
      awningA: "#E65A5A",
      awningB: "#FFF7E6",
      wall: "#FFF2DC",
      trim: "#B63E3E",
      accent: "#6CB859"
    }
  ];
  var StreetRenderer = class {
    ctx;
    constructor(ctx) {
      this.ctx = ctx;
    }
    render(state) {
      const ctx = this.ctx;
      ctx.save();
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      this.drawSkyAndHorizon(ctx, state.distance);
      this.drawArcadeRoofAndWalls(ctx, state.distance);
      this.drawTiledRoad(ctx, state.distance);
      this.drawSobaBikeLaneHighlight(ctx, state.obstacles, state.time);
      this.drawStorefronts(ctx, state.distance, state.time);
      this.drawBuntingFlags(ctx, state.distance, state.time);
      const goalZ = TOTAL_DISTANCE - state.distance;
      if (goalZ <= 55 && goalZ >= -2) {
        this.drawPatisserieGoal(ctx, goalZ, state.time);
      }
      const drawList = [];
      for (const mark of state.recoveryMarks) {
        if (mark.collected || mark.z < -2 || mark.z > VISIBLE_DISTANCE + 2) continue;
        drawList.push({
          z: mark.z,
          draw: () => this.drawRecoveryMark(ctx, mark, state.time)
        });
      }
      for (const obs of state.obstacles) {
        const maxZ = obs.kind === "soba_bike" ? SOBA_BIKE_SPAWN_Z + 2 : VISIBLE_DISTANCE + 2;
        if (obs.z < -2.2 || obs.z > maxZ) continue;
        drawList.push({
          z: obs.z,
          draw: () => this.drawObstacle(ctx, obs, state.time)
        });
      }
      drawList.push({
        z: 0,
        draw: () => this.drawChibiSatomi(ctx, state.player, state.time)
      });
      if (state.handball.active) {
        drawList.push({
          z: state.handball.z,
          draw: () => this.drawHandball(ctx, state.handball)
        });
      }
      drawList.sort((a, b) => b.z - a.z);
      for (const item of drawList) {
        item.draw();
      }
      for (const fly of state.flyingObstacles) {
        this.drawFlyingObstacle(ctx, fly);
      }
      this.drawSobaBikeWarnings(ctx, state.obstacles, state.time);
      this.drawParticles(ctx, state.particles);
      this.drawFloatingTexts(ctx, state.floatingTexts);
      if (state.player.boostTimer > 0) {
        this.drawBoostSpeedLines(ctx, state.time, state.player.boostTimer);
      }
      if (state.player.hitFlashTimer > 0) {
        const a = Math.min(0.32, state.player.hitFlashTimer * 0.9);
        ctx.fillStyle = `rgba(230, 72, 92, ${a.toFixed(3)})`;
        ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
      }
      ctx.restore();
    }
    drawSkyAndHorizon(ctx, distance) {
      const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
      skyGrad.addColorStop(0, "#74C7F0");
      skyGrad.addColorStop(0.55, "#BCE7FA");
      skyGrad.addColorStop(1, "#FFF4DD");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, HORIZON_Y + 40);
      ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
      const drift = distance * 0.6 % 180;
      this.drawCloud(ctx, 110 + drift % 60, 125, 42);
      this.drawCloud(ctx, 395 - drift % 50, 108, 36);
      this.drawCloud(ctx, 265, 165, 28);
      ctx.fillStyle = "#F0DEC5";
      ctx.fillRect(0, HORIZON_Y, LOGICAL_WIDTH, LOGICAL_HEIGHT - HORIZON_Y);
    }
    drawCloud(ctx, x, y, r) {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
      ctx.arc(x + r * 0.55, y - r * 0.15, r * 0.55, 0, Math.PI * 2);
      ctx.arc(x + r * 1.05, y + r * 0.05, r * 0.45, 0, Math.PI * 2);
      ctx.arc(x - r * 0.5, y + r * 0.08, r * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    drawArcadeRoofAndWalls(ctx, distance) {
      const ribSpacing = 6;
      const offset = distance % ribSpacing;
      const canopyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
      canopyGrad.addColorStop(0, "rgba(255, 250, 240, 0.38)");
      canopyGrad.addColorStop(1, "rgba(255, 244, 224, 0.12)");
      ctx.fillStyle = canopyGrad;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, HORIZON_Y);
      for (let z = 36 - offset; z >= 0.5; z -= ribSpacing) {
        const left = projectRoadEdge(z, -1, 56);
        const right = projectRoadEdge(z, 1, 56);
        const span = right.x - left.x;
        const wallTopY = left.y - 255 * left.scale;
        const archPeakY = wallTopY - 120 * left.scale;
        ctx.strokeStyle = "rgba(255, 248, 236, 0.85)";
        ctx.lineWidth = Math.max(1.5, 6 * left.scale);
        ctx.beginPath();
        ctx.moveTo(left.x, wallTopY);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, archPeakY, right.x, wallTopY);
        ctx.stroke();
        ctx.strokeStyle = "rgba(130, 102, 85, 0.35)";
        ctx.lineWidth = Math.max(1, 2.2 * left.scale);
        ctx.beginPath();
        ctx.moveTo(left.x, wallTopY + 3 * left.scale);
        ctx.quadraticCurveTo(
          LOGICAL_WIDTH * 0.5,
          archPeakY + 3 * left.scale,
          right.x,
          wallTopY + 3 * left.scale
        );
        ctx.stroke();
        if (span > 60) {
          ctx.strokeStyle = "rgba(145, 114, 94, 0.25)";
          ctx.lineWidth = Math.max(1, 4 * left.scale);
          ctx.beginPath();
          ctx.moveTo(left.x, left.y);
          ctx.lineTo(left.x, wallTopY);
          ctx.moveTo(right.x, right.y);
          ctx.lineTo(right.x, wallTopY);
          ctx.stroke();
        }
      }
    }
    drawTiledRoad(ctx, distance) {
      const farLeft = projectRoadEdge(40, -1, 0);
      const farRight = projectRoadEdge(40, 1, 0);
      const nearLeft = projectRoadEdge(-2.5, -1, 0);
      const nearRight = projectRoadEdge(-2.5, 1, 0);
      const farSideL = projectRoadEdge(40, -1, 80);
      const nearSideL = projectRoadEdge(-2.5, -1, 80);
      const farSideR = projectRoadEdge(40, 1, 80);
      const nearSideR = projectRoadEdge(-2.5, 1, 80);
      ctx.fillStyle = "#E7D1B5";
      ctx.beginPath();
      ctx.moveTo(farSideL.x, farSideL.y);
      ctx.lineTo(farLeft.x, farLeft.y);
      ctx.lineTo(nearLeft.x, nearLeft.y);
      ctx.lineTo(nearSideL.x, nearSideL.y);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(farRight.x, farRight.y);
      ctx.lineTo(farSideR.x, farSideR.y);
      ctx.lineTo(nearSideR.x, nearSideR.y);
      ctx.lineTo(nearRight.x, nearRight.y);
      ctx.closePath();
      ctx.fill();
      const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, LOGICAL_HEIGHT);
      roadGrad.addColorStop(0, "#F7E7D0");
      roadGrad.addColorStop(0.5, "#F3DFC3");
      roadGrad.addColorStop(1, "#E8CEAE");
      ctx.fillStyle = roadGrad;
      ctx.beginPath();
      ctx.moveTo(farLeft.x, farLeft.y);
      ctx.lineTo(farRight.x, farRight.y);
      ctx.lineTo(nearRight.x, nearRight.y);
      ctx.lineTo(nearLeft.x, nearLeft.y);
      ctx.closePath();
      ctx.fill();
      const tileLen = 2;
      const baseIdx = Math.floor(distance / tileLen);
      const frac = distance - baseIdx * tileLen;
      for (let i = 19; i >= -2; i--) {
        const zFar = (i + 1) * tileLen - frac;
        const zNear = i * tileLen - frac;
        if (zFar < -2.2) continue;
        const idx = baseIdx + i;
        const isAlt = idx % 2 === 0;
        const fl = projectRoadEdge(zFar, -1, 0);
        const fr = projectRoadEdge(zFar, 1, 0);
        const nl = projectRoadEdge(Math.max(-2.4, zNear), -1, 0);
        const nr = projectRoadEdge(Math.max(-2.4, zNear), 1, 0);
        if (isAlt) {
          ctx.fillStyle = "rgba(255, 250, 240, 0.42)";
          ctx.beginPath();
          ctx.moveTo(fl.x, fl.y);
          ctx.lineTo(fr.x, fr.y);
          ctx.lineTo(nr.x, nr.y);
          ctx.lineTo(nl.x, nl.y);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = "rgba(176, 138, 102, 0.25)";
        ctx.lineWidth = Math.max(1, 1.8 * fl.scale);
        ctx.beginPath();
        ctx.moveTo(fl.x, fl.y);
        ctx.lineTo(fr.x, fr.y);
        ctx.stroke();
        if (!isAlt) {
          const cfl = projectPoint(zFar, -0.5);
          const cfr = projectPoint(zFar, 0.5);
          const cnl = projectPoint(Math.max(-2.4, zNear), -0.5);
          const cnr = projectPoint(Math.max(-2.4, zNear), 0.5);
          ctx.fillStyle = "rgba(255, 244, 224, 0.28)";
          ctx.beginPath();
          ctx.moveTo(cfl.x, cfl.y);
          ctx.lineTo(cfr.x, cfr.y);
          ctx.lineTo(cnr.x, cnr.y);
          ctx.lineTo(cnl.x, cnl.y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.strokeStyle = "#C99A73";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(farLeft.x, farLeft.y);
      ctx.lineTo(nearLeft.x, nearLeft.y);
      ctx.moveTo(farRight.x, farRight.y);
      ctx.lineTo(nearRight.x, nearRight.y);
      ctx.stroke();
      ctx.save();
      ctx.strokeStyle = "rgba(230, 72, 92, 0.36)";
      ctx.lineWidth = 3;
      ctx.setLineDash([16, 14]);
      ctx.lineDashOffset = -(distance * 44) % 30;
      for (const sep of [-0.5, 0.5]) {
        const top = projectPoint(36, sep);
        const bot = projectPoint(-2.3, sep);
        ctx.beginPath();
        ctx.moveTo(top.x, top.y);
        ctx.lineTo(bot.x, bot.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawStorefronts(ctx, distance, time) {
      const shopSpacing = 8;
      const startIdx = Math.floor(distance / shopSpacing);
      const frac = distance - startIdx * shopSpacing;
      for (let i = 5; i >= 0; i--) {
        const zFar = (i + 1) * shopSpacing - frac;
        const zNear = i * shopSpacing - frac;
        if (zNear < -1.5) continue;
        const idx = startIdx + i;
        const worldPos = idx * shopSpacing;
        if (worldPos > TOTAL_DISTANCE - 6) continue;
        const leftShop = SHOP_TYPES[idx % SHOP_TYPES.length];
        const rightShop = SHOP_TYPES[(idx + 1) % SHOP_TYPES.length];
        this.drawSingleShop(ctx, zFar, Math.max(-1.2, zNear), -1, leftShop, idx, time);
        this.drawSingleShop(ctx, zFar, Math.max(-1.2, zNear), 1, rightShop, idx + 7, time);
      }
    }
    drawSingleShop(ctx, zFar, zNear, side, shop, seed, time) {
      const baseFar = projectRoadEdge(zFar, side, 26);
      const baseNear = projectRoadEdge(zNear, side, 26);
      const outerFar = projectRoadEdge(zFar, side, 165);
      const outerNear = projectRoadEdge(zNear, side, 165);
      const hFar = 310 * baseFar.scale;
      const hNear = 310 * baseNear.scale;
      ctx.fillStyle = shop.wall;
      ctx.beginPath();
      ctx.moveTo(baseFar.x, baseFar.y);
      ctx.lineTo(baseNear.x, baseNear.y);
      ctx.lineTo(baseNear.x, baseNear.y - hNear);
      ctx.lineTo(baseFar.x, baseFar.y - hFar);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shop.trim;
      ctx.beginPath();
      ctx.moveTo(baseFar.x, baseFar.y - hFar);
      ctx.lineTo(baseNear.x, baseNear.y - hNear);
      ctx.lineTo(baseNear.x, baseNear.y - hNear * 0.91);
      ctx.lineTo(baseFar.x, baseFar.y - hFar * 0.91);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = shop.wall;
      ctx.beginPath();
      ctx.moveTo(baseNear.x, baseNear.y);
      ctx.lineTo(outerNear.x, outerNear.y);
      ctx.lineTo(outerNear.x, outerNear.y - hNear);
      ctx.lineTo(baseNear.x, baseNear.y - hNear);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(74, 43, 29, 0.28)";
      ctx.lineWidth = Math.max(1, 2 * baseNear.scale);
      ctx.beginPath();
      ctx.moveTo(baseFar.x, baseFar.y);
      ctx.lineTo(baseNear.x, baseNear.y);
      ctx.lineTo(baseNear.x, baseNear.y - hNear);
      ctx.lineTo(baseFar.x, baseFar.y - hFar);
      ctx.closePath();
      ctx.stroke();
      const winBotFar = baseFar.y - hFar * 0.14;
      const winBotNear = baseNear.y - hNear * 0.14;
      const winTopFar = baseFar.y - hFar * 0.56;
      const winTopNear = baseNear.y - hNear * 0.56;
      ctx.fillStyle = "#FFF9E8";
      ctx.beginPath();
      ctx.moveTo(baseFar.x + side * 4 * baseFar.scale, winBotFar);
      ctx.lineTo(baseNear.x + side * 4 * baseNear.scale, winBotNear);
      ctx.lineTo(baseNear.x + side * 4 * baseNear.scale, winTopNear);
      ctx.lineTo(baseFar.x + side * 4 * baseFar.scale, winTopFar);
      ctx.closePath();
      ctx.fill();
      const awnTopFarY = baseFar.y - hFar * 0.72;
      const awnTopNearY = baseNear.y - hNear * 0.72;
      const awnBotFar = projectRoadEdge(zFar, side, -4);
      const awnBotNear = projectRoadEdge(zNear, side, -4);
      const awnBotFarY = awnBotFar.y - hFar * 0.56;
      const awnBotNearY = awnBotNear.y - hNear * 0.56;
      const stripes = 4;
      for (let s = 0; s < stripes; s++) {
        const t0 = s / stripes;
        const t1 = (s + 1) / stripes;
        const xTop0 = baseFar.x + (baseNear.x - baseFar.x) * t0;
        const yTop0 = awnTopFarY + (awnTopNearY - awnTopFarY) * t0;
        const xTop1 = baseFar.x + (baseNear.x - baseFar.x) * t1;
        const yTop1 = awnTopFarY + (awnTopNearY - awnTopFarY) * t1;
        const xBot0 = awnBotFar.x + (awnBotNear.x - awnBotFar.x) * t0;
        const yBot0 = awnBotFarY + (awnBotNearY - awnBotFarY) * t0;
        const xBot1 = awnBotFar.x + (awnBotNear.x - awnBotFar.x) * t1;
        const yBot1 = awnBotFarY + (awnBotNearY - awnBotFarY) * t1;
        ctx.fillStyle = s % 2 === 0 ? shop.awningA : shop.awningB;
        ctx.beginPath();
        ctx.moveTo(xTop0, yTop0);
        ctx.lineTo(xTop1, yTop1);
        ctx.lineTo(xBot1, yBot1);
        ctx.lineTo(xBot0, yBot0);
        ctx.closePath();
        ctx.fill();
      }
      const zMid = (zFar + zNear) * 0.5;
      if (zMid > 1 && zMid < 26) {
        const signPt = projectRoadEdge(zMid, side, 12);
        const s = signPt.scale;
        const signW = 54 * s;
        const signH = 30 * s;
        const signX = signPt.x - (side === 1 ? signW * 0.25 : signW * 0.75);
        const signY = signPt.y - 190 * s;
        ctx.fillStyle = PALETTE.vanilla;
        ctx.strokeStyle = shop.trim;
        ctx.lineWidth = Math.max(1.2, 3 * s);
        this.roundRect(ctx, signX, signY, signW, signH, 6 * s);
        ctx.fill();
        ctx.stroke();
        if (s > 0.22) {
          ctx.fillStyle = PALETTE.choco;
          ctx.font = `900 ${Math.max(8, Math.round(14 * s))}px 'Varela Round', 'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', sans-serif`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(shop.name, signX + signW * 0.5, signY + signH * 0.52);
        }
        if (seed % 3 === 0 && zMid > 1.5 && zMid < 22) {
          const pedPt = projectRoadEdge(zMid, side, 14);
          const ps = pedPt.scale;
          const bob = Math.sin(time * 4 + seed) * 2 * ps;
          ctx.save();
          ctx.translate(pedPt.x, pedPt.y + bob);
          ctx.fillStyle = shop.accent;
          ctx.beginPath();
          ctx.ellipse(0, -24 * ps, 11 * ps, 16 * ps, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(-6 * ps, -25 * ps, 12 * ps, 14 * ps);
          ctx.fillStyle = "#FFE0C8";
          ctx.beginPath();
          ctx.arc(0, -45 * ps, 10 * ps, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#5D4037";
          ctx.beginPath();
          ctx.arc(0, -48 * ps, 10 * ps, Math.PI, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }
    drawBuntingFlags(ctx, distance, time) {
      const flagSpacing = 9;
      const offset = distance % flagSpacing;
      const colors = [PALETTE.strawberry, PALETTE.vanilla, PALETTE.mint, PALETTE.goldLight];
      for (let z = 34 - offset; z >= 2; z -= flagSpacing) {
        const left = projectRoadEdge(z, -1, 18);
        const right = projectRoadEdge(z, 1, 18);
        const s = left.scale;
        const yAnchor = left.y - 215 * s;
        const sag = 30 * s + Math.sin(time * 3 + z) * 3 * s;
        ctx.strokeStyle = "rgba(130, 90, 68, 0.55)";
        ctx.lineWidth = Math.max(1, 2 * s);
        ctx.beginPath();
        ctx.moveTo(left.x, yAnchor);
        ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, yAnchor + sag, right.x, yAnchor);
        ctx.stroke();
        const count = 7;
        for (let i = 1; i <= count; i++) {
          const t = i / (count + 1);
          const px = left.x + (right.x - left.x) * t;
          const py = yAnchor + 4 * t * (1 - t) * sag;
          const w = 16 * s;
          const h = 22 * s;
          const flutter = Math.sin(time * 5 + i + z) * 3 * s;
          ctx.fillStyle = colors[i % colors.length];
          ctx.beginPath();
          ctx.moveTo(px - w * 0.5, py);
          ctx.lineTo(px + w * 0.5, py);
          ctx.lineTo(px + flutter, py + h);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
    drawPatisserieGoal(ctx, goalZ, time) {
      const left = projectRoadEdge(goalZ, -1, 14);
      const right = projectRoadEdge(goalZ, 1, 14);
      const s = left.scale;
      const width = right.x - left.x;
      const archH = 260 * s;
      ctx.save();
      const roadL = projectRoadEdge(goalZ, -1, 0);
      const roadR = projectRoadEdge(goalZ, 1, 0);
      ctx.fillStyle = PALETTE.strawberry;
      ctx.fillRect(roadL.x, roadL.y - 6 * s, roadR.x - roadL.x, 12 * s);
      ctx.fillStyle = PALETTE.vanilla;
      const checks = 10;
      const cw = (roadR.x - roadL.x) / checks;
      for (let i = 0; i < checks; i += 2) {
        ctx.fillRect(roadL.x + i * cw, roadL.y - 6 * s, cw, 6 * s);
        ctx.fillRect(roadL.x + (i + 1) * cw, roadL.y, cw, 6 * s);
      }
      const pillarW = 28 * s;
      ctx.fillStyle = PALETTE.vanilla;
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(1.5, 4 * s);
      ctx.fillRect(left.x - pillarW * 0.5, left.y - archH, pillarW, archH);
      ctx.strokeRect(left.x - pillarW * 0.5, left.y - archH, pillarW, archH);
      ctx.fillRect(right.x - pillarW * 0.5, right.y - archH, pillarW, archH);
      ctx.strokeRect(right.x - pillarW * 0.5, right.y - archH, pillarW, archH);
      const bannerH = 74 * s;
      const bannerY = left.y - archH - bannerH * 0.5;
      ctx.fillStyle = PALETTE.strawberry;
      this.roundRect(ctx, left.x - 10 * s, bannerY, width + 20 * s, bannerH, 16 * s);
      ctx.fill();
      ctx.strokeStyle = PALETTE.goldLight;
      ctx.lineWidth = Math.max(2, 5 * s);
      ctx.stroke();
      ctx.fillStyle = PALETTE.vanilla;
      this.roundRect(
        ctx,
        left.x + 4 * s,
        bannerY + 10 * s,
        width - 8 * s,
        bannerH - 20 * s,
        10 * s
      );
      ctx.fill();
      if (s > 0.16) {
        ctx.fillStyle = PALETTE.strawberryDark;
        ctx.font = `900 ${Math.max(10, Math.round(21 * s))}px 'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u9650\u5B9A\u30C1\u30E7\u30B3\u30B1\u30FC\u30AD \u30B4\u30FC\u30EB\uFF01", LOGICAL_WIDTH * 0.5, bannerY + bannerH * 0.52);
      }
      if (s > 0.14) {
        this.drawChocolateWholeCakeEmblem(ctx, LOGICAL_WIDTH * 0.5, bannerY - 4 * s, s * 0.85);
      }
      const sparkleY = bannerY - 12 * s + Math.sin(time * 6) * 5 * s;
      ctx.fillStyle = PALETTE.goldLight;
      this.drawStar(ctx, left.x + 20 * s, sparkleY, 10 * s);
      this.drawStar(ctx, right.x - 20 * s, sparkleY, 10 * s);
      ctx.restore();
    }
    drawChocolateWholeCakeEmblem(ctx, cx, baseY, s) {
      ctx.save();
      ctx.translate(cx, baseY);
      ctx.fillStyle = "#FFF8EC";
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = Math.max(1.2, 2.6 * s);
      ctx.beginPath();
      ctx.ellipse(0, 0, 48 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const bodyGrad = ctx.createLinearGradient(-34 * s, -32 * s, 34 * s, -4 * s);
      bodyGrad.addColorStop(0, "#5A2C16");
      bodyGrad.addColorStop(0.45, "#38170A");
      bodyGrad.addColorStop(1, "#220C04");
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = "#1E0B04";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(-34 * s, -32 * s);
      ctx.lineTo(-34 * s, -6 * s);
      ctx.ellipse(0, -6 * s, 34 * s, 10 * s, 0, Math.PI, 0, true);
      ctx.lineTo(34 * s, -32 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#B87B44";
      for (let i = -4; i <= 4; i++) {
        const a = i / 4.5 * (Math.PI * 0.42);
        const nx = Math.sin(a) * 31 * s;
        const ny = -6 * s + Math.cos(a) * 8.5 * s;
        ctx.beginPath();
        ctx.arc(nx, ny, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
      }
      const topGrad = ctx.createRadialGradient(-10 * s, -36 * s, 3 * s, 0, -32 * s, 36 * s);
      topGrad.addColorStop(0, "#784125");
      topGrad.addColorStop(0.55, "#431D0D");
      topGrad.addColorStop(1, "#260E05");
      ctx.fillStyle = topGrad;
      ctx.beginPath();
      ctx.ellipse(0, -32 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 232, 206, 0.34)";
      ctx.beginPath();
      ctx.ellipse(-18 * s, -22 * s, 4.5 * s, 11 * s, -0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-13 * s, -35 * s, 10 * s, 3 * s, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6D391F";
      ctx.strokeStyle = "#2B1106";
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.ellipse(-11 * s, -41 * s, 11 * s, 6.5 * s, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(11 * s, -41 * s, 11 * s, 6.5 * s, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(220, 165, 122, 0.65)";
      ctx.lineWidth = Math.max(0.8, 1.6 * s);
      ctx.beginPath();
      ctx.arc(-11 * s, -42 * s, 6 * s, Math.PI * 1.1, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(11 * s, -42 * s, 6 * s, Math.PI * 1.15, Math.PI * 1.9);
      ctx.stroke();
      const pearlGrad = ctx.createRadialGradient(-1.5 * s, -41.5 * s, 1 * s, 0, -40 * s, 5.5 * s);
      pearlGrad.addColorStop(0, "#F6CE95");
      pearlGrad.addColorStop(0.55, "#B06E3B");
      pearlGrad.addColorStop(1, "#582C13");
      ctx.fillStyle = pearlGrad;
      ctx.beginPath();
      ctx.arc(0, -40 * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F9DF7B";
      ctx.fillRect(10 * s, -32 * s, 4.5 * s, 3 * s);
      ctx.fillRect(15 * s, -29 * s, 3 * s, 2.5 * s);
      ctx.fillStyle = "#FFEFA8";
      ctx.fillRect(-20 * s, -30 * s, 3.5 * s, 2.5 * s);
      ctx.restore();
    }
    drawObstacle(ctx, obs, time) {
      const pt = projectPoint(obs.z, obs.lanePos);
      const s = pt.scale;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      if (obs.hit) {
        ctx.globalAlpha = 0.45;
      }
      switch (obs.kind) {
        case "puddle":
          this.drawPuddleShape(ctx, s, time + obs.id);
          break;
        case "crate":
          this.drawCrateShape(ctx, s);
          break;
        case "sign":
          this.drawTallSignShape(ctx, s);
          break;
        case "cat":
          this.drawCatShape(ctx, s, obs.animPhase, obs.yielding);
          break;
        case "dog":
          this.drawDogShape(ctx, s, obs.animPhase, obs.yielding);
          break;
        case "pigeon": {
          const dir = Math.sign(obs.pigeonEndLane - obs.pigeonStartLane) || 1;
          this.drawPigeonShape(ctx, s, obs.animPhase, dir, obs.yielding);
          break;
        }
        case "crow": {
          const isWandering = !obs.yielding && !obs.hit && obs.z > LANE_LOCK_Z + 2;
          const dir = isWandering ? Math.sign(
            (obs.targetLane - obs.homeLane) * Math.sin(obs.animPhase * 0.34)
          ) : obs.yielding ? obs.yieldDir : 0;
          this.drawCrowShape(ctx, s, obs.animPhase, dir, obs.z, obs.yielding, obs.hit);
          break;
        }
        case "ojisan": {
          const lean = obs.yielding ? obs.yieldDir * 0.16 : (obs.lanePos - obs.homeLane) * 0.25;
          this.drawOjisanShape(ctx, s, obs.animPhase, lean, obs.yielding);
          break;
        }
        case "soba_bike":
          this.drawSobaBikeShape(ctx, s, obs.animPhase, obs.yielding);
          break;
      }
      if (obs.yielding && s > 0.24) {
        const badgeY = obs.kind === "ojisan" || obs.kind === "soba_bike" ? -172 * s : obs.kind === "crow" ? -154 * s : -92 * s;
        this.drawYieldBadge(ctx, 0, badgeY, s);
      }
      ctx.restore();
    }
    drawYieldBadge(ctx, x, y, s) {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#FFFDF5";
      ctx.strokeStyle = PALETTE.strawberry;
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      this.roundRect(ctx, -28 * s, -15 * s, 56 * s, 26 * s, 10 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.strawberryDark;
      ctx.font = `900 ${Math.max(8, Math.round(13 * s))}px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("\u304A\u3063\u3068\uFF01", 0, -1 * s);
      ctx.restore();
    }
    drawRecoveryMark(ctx, mark, time) {
      const pt = projectPoint(mark.z, mark.lane);
      const s = pt.scale;
      const pulse = 1 + Math.sin(time * 6 + mark.pulsePhase) * 0.08;
      const hover = Math.sin(time * 4.5 + mark.id) * 6 * s;
      const r = 34 * s * pulse;
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.fillStyle = "rgba(123, 211, 182, 0.36)";
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 40 * s * pulse, 12 * s * pulse, 0, 0, Math.PI * 2);
      ctx.fill();
      const cy = -42 * s + hover;
      ctx.translate(0, cy);
      const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.7);
      aura.addColorStop(0, "rgba(162, 255, 224, 0.92)");
      aura.addColorStop(0.55, "rgba(123, 211, 182, 0.45)");
      aura.addColorStop(1, "rgba(123, 211, 182, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6DE0B9";
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = Math.max(1.5, 4 * s);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#2F8F71";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
      ctx.stroke();
      if (s > 0.16) {
        ctx.fillStyle = "#FFFFFF";
        ctx.strokeStyle = "#1D6B53";
        ctx.lineWidth = Math.max(1, 3 * s);
        ctx.font = `900 ${Math.max(10, Math.round(24 * s))}px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeText("\u26A1\uFF0B", 0, 1 * s);
        ctx.fillText("\u26A1\uFF0B", 0, 1 * s);
      }
      ctx.fillStyle = "#FFF9C4";
      for (let i = 0; i < 3; i++) {
        const ang = time * 3.2 + i * Math.PI * 2 / 3;
        const sx = Math.cos(ang) * r * 1.15;
        const sy = Math.sin(ang) * r * 0.85;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(1.2, 3.2 * s), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawCatShape(ctx, s, anim, yielding) {
      const outline = "#4A2B1D";
      const bob = Math.abs(Math.sin(anim)) * 5 * s;
      const pawL = Math.sin(anim) * 7 * s;
      const pawR = -pawL;
      const tailWag = Math.sin(anim * 1.3) * 10 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.24)";
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 40 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -bob);
      ctx.strokeStyle = "#F29F4B";
      ctx.lineWidth = Math.max(2, 9 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(22 * s, -22 * s);
      ctx.quadraticCurveTo(42 * s + tailWag, -38 * s, 32 * s + tailWag, -56 * s);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.stroke();
      ctx.fillStyle = "#FFF7EC";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.ellipse(-16 * s, -6 * s + Math.min(0, pawL), 9 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(16 * s, -6 * s + Math.min(0, pawR), 9 * s, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F6AE5B";
      ctx.beginPath();
      ctx.ellipse(0, -24 * s, 30 * s, 21 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFF6E8";
      ctx.beginPath();
      ctx.ellipse(0, -20 * s, 16 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.strawberry;
      ctx.lineWidth = Math.max(1.5, 4.5 * s);
      ctx.beginPath();
      ctx.moveTo(-18 * s, -36 * s);
      ctx.quadraticCurveTo(0, -30 * s, 18 * s, -36 * s);
      ctx.stroke();
      ctx.fillStyle = PALETTE.goldLight;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.arc(0, -32 * s, 5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const drawEar = (side) => {
        ctx.fillStyle = "#F6AE5B";
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, 2.4 * s);
        ctx.beginPath();
        ctx.moveTo(side * 10 * s, -68 * s);
        ctx.lineTo(side * 28 * s, -84 * s);
        ctx.lineTo(side * 27 * s, -54 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFB5C2";
        ctx.beginPath();
        ctx.moveTo(side * 14 * s, -66 * s);
        ctx.lineTo(side * 24 * s, -77 * s);
        ctx.lineTo(side * 23 * s, -58 * s);
        ctx.closePath();
        ctx.fill();
      };
      drawEar(-1);
      drawEar(1);
      ctx.fillStyle = "#F6AE5B";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.6 * s);
      ctx.beginPath();
      ctx.ellipse(0, -54 * s, 28 * s, 23 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#C9752B";
      ctx.lineWidth = Math.max(1, 3 * s);
      ctx.lineCap = "round";
      for (const sx of [-7, 0, 7]) {
        ctx.beginPath();
        ctx.moveTo(sx * s, -74 * s);
        ctx.lineTo(sx * s, -66 * s);
        ctx.stroke();
      }
      ctx.fillStyle = outline;
      const eyeR = (yielding ? 5.2 : 4.2) * s;
      ctx.beginPath();
      ctx.arc(-11 * s, -55 * s, eyeR, 0, Math.PI * 2);
      ctx.arc(11 * s, -55 * s, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-12.5 * s, -56.5 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.arc(9.5 * s, -56.5 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FF7E96";
      ctx.beginPath();
      ctx.arc(0, -49 * s, 2.8 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.arc(-4 * s, -46 * s, 4 * s, 0, Math.PI);
      ctx.arc(4 * s, -46 * s, 4 * s, 0, Math.PI);
      ctx.stroke();
      ctx.lineWidth = Math.max(1, 1.8 * s);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(side * 19 * s, -51 * s);
        ctx.lineTo(side * 35 * s, -54 * s);
        ctx.moveTo(side * 19 * s, -47 * s);
        ctx.lineTo(side * 35 * s, -46 * s);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawDogShape(ctx, s, anim, yielding) {
      const outline = "#4A2B1D";
      const bounce = Math.abs(Math.sin(anim * 1.15)) * 7 * s;
      const pawL = Math.sin(anim * 1.15) * 9 * s;
      const pawR = -pawL;
      const tailWag = Math.sin(anim * 2.2) * 8 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.25)";
      ctx.beginPath();
      ctx.ellipse(0, 3 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -bounce);
      ctx.fillStyle = "#E6A75B";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.arc(28 * s + tailWag * 0.4, -36 * s, 12 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFF9F0";
      ctx.beginPath();
      ctx.ellipse(-18 * s, -7 * s + Math.min(0, pawL), 10 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(18 * s, -7 * s + Math.min(0, pawR), 10 * s, 8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#E6A75B";
      ctx.beginPath();
      ctx.ellipse(0, -28 * s, 32 * s, 23 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFF9F0";
      ctx.beginPath();
      ctx.ellipse(0, -24 * s, 19 * s, 16 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.mint;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(-22 * s, -40 * s);
      ctx.lineTo(22 * s, -40 * s);
      ctx.lineTo(0, -25 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#E6A75B";
        ctx.beginPath();
        ctx.moveTo(side * 12 * s, -72 * s);
        ctx.lineTo(side * 31 * s, -88 * s);
        ctx.lineTo(side * 30 * s, -58 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#FFF4E4";
        ctx.beginPath();
        ctx.moveTo(side * 16 * s, -70 * s);
        ctx.lineTo(side * 26 * s, -81 * s);
        ctx.lineTo(side * 25 * s, -62 * s);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = "#E6A75B";
      ctx.beginPath();
      ctx.ellipse(0, -58 * s, 31 * s, 25 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFF9F0";
      ctx.beginPath();
      ctx.ellipse(0, -50 * s, 24 * s, 15 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFF9F0";
      ctx.beginPath();
      ctx.ellipse(-11 * s, -68 * s, 5 * s, 3 * s, 0.2, 0, Math.PI * 2);
      ctx.ellipse(11 * s, -68 * s, 5 * s, 3 * s, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = outline;
      const eyeR = (yielding ? 5.2 : 4.2) * s;
      ctx.beginPath();
      ctx.arc(-12 * s, -59 * s, eyeR, 0, Math.PI * 2);
      ctx.arc(12 * s, -59 * s, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-13.5 * s, -60.5 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.arc(10.5 * s, -60.5 * s, 1.6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = outline;
      ctx.beginPath();
      ctx.ellipse(0, -52 * s, 5.5 * s, 4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FF7E96";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.ellipse(0, -43 * s, 5.5 * s, 6.5 * s, 0, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawPigeonShape(ctx, s, anim, flightDir, yielding) {
      const outline = "#4A2B1D";
      const flap = Math.sin(anim * 1.45);
      const hoverY = -36 * s + Math.sin(anim * 1.45 - 0.5) * 8 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 32 * s, 8.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, hoverY);
      ctx.rotate(flightDir * 0.14);
      const wingTipY = -12 * s - flap * 25 * s;
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#E4E9F0";
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, 2.4 * s);
        ctx.beginPath();
        ctx.moveTo(side * 14 * s, -4 * s);
        ctx.quadraticCurveTo(side * 37 * s, wingTipY - 12 * s, side * 54 * s, wingTipY);
        ctx.quadraticCurveTo(side * 40 * s, wingTipY + 19 * s, side * 14 * s, 8 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#7C8798";
        ctx.lineWidth = Math.max(1, 2.6 * s);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(side * 24 * s, wingTipY * 0.45 + 1 * s);
        ctx.lineTo(side * 42 * s, wingTipY * 0.78 + 4 * s);
        ctx.stroke();
      }
      const bodyGrad = ctx.createRadialGradient(-4 * s, -6 * s, 4 * s, 0, 2 * s, 28 * s);
      bodyGrad.addColorStop(0, "#FFFFFF");
      bodyGrad.addColorStop(0.65, "#ECEFF4");
      bodyGrad.addColorStop(1, "#CFD6E0");
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      ctx.beginPath();
      ctx.ellipse(0, 1 * s, 26 * s, 21 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(0, 8 * s, 17 * s, 11 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      const neckGrad = ctx.createLinearGradient(-16 * s, -4 * s, 16 * s, -4 * s);
      neckGrad.addColorStop(0, "#3BB89B");
      neckGrad.addColorStop(0.5, "#5AC7D4");
      neckGrad.addColorStop(1, "#9E6DD1");
      ctx.fillStyle = neckGrad;
      ctx.beginPath();
      ctx.ellipse(0, -4 * s, 17 * s, 7.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, -4 * s, 12 * s, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.fillStyle = "#F7F9FC";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.ellipse(0, -14 * s, 15.5 * s, 13 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#F09A3E";
      const outerEyeR = (yielding ? 5.2 : 4.2) * s;
      ctx.beginPath();
      ctx.arc(-8 * s, -15 * s, outerEyeR, 0, Math.PI * 2);
      ctx.arc(8 * s, -15 * s, outerEyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = outline;
      const eyeR = (yielding ? 3.5 : 2.7) * s;
      ctx.beginPath();
      ctx.arc(-8 * s, -15 * s, eyeR, 0, Math.PI * 2);
      ctx.arc(8 * s, -15 * s, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(-9 * s, -16.2 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.arc(7 * s, -16.2 * s, 1.2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.ellipse(0, -12 * s, 4.5 * s, 2.4 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8C847E";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 1.8 * s);
      ctx.beginPath();
      ctx.moveTo(-4.5 * s, -11.5 * s);
      ctx.lineTo(4.5 * s, -11.5 * s);
      ctx.lineTo(0, -4.5 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#E06D7A";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(-6 * s, 19 * s);
      ctx.lineTo(-8 * s, 23 * s);
      ctx.moveTo(6 * s, 19 * s);
      ctx.lineTo(8 * s, 23 * s);
      ctx.stroke();
      ctx.restore();
    }
    drawCrowShape(ctx, s, anim, moveDir, z, yielding, hit) {
      const outline = "#0D121F";
      const flap = Math.sin(anim * 1.35);
      const hoverY = -102 * s + Math.sin(anim * 1.35 - 0.4) * 7 * s;
      ctx.fillStyle = "rgba(28, 30, 46, 0.34)";
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 38 * s, 10.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 248, 236, 0.45)";
      ctx.lineWidth = Math.max(1, 1.6 * s);
      ctx.stroke();
      const lockZ = LANE_LOCK_Z + 2;
      if (!yielding && !hit && s > 0.16 && z > lockZ - 1.2) {
        const fade = z >= lockZ ? 1 : Math.max(0, (z - (lockZ - 1.2)) / 1.2);
        const swayX = Math.sin(anim * 0.9) * Math.max(2, 4 * s);
        const pillW = Math.max(28, 42 * s);
        const pillH = Math.max(16, 22 * s);
        const badgeY = hoverY - Math.max(24, 42 * s);
        ctx.save();
        ctx.globalAlpha *= fade;
        ctx.translate(swayX, badgeY);
        ctx.fillStyle = "#FFF8EC";
        ctx.strokeStyle = "#1E2A47";
        ctx.lineWidth = Math.max(1.6, 2.2 * s);
        this.roundRect(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, pillH * 0.48);
        ctx.fill();
        ctx.stroke();
        const aw = pillW * 0.33;
        const ah = pillH * 0.25;
        ctx.strokeStyle = "#C83247";
        ctx.fillStyle = "#C83247";
        ctx.lineWidth = Math.max(1.8, 2.6 * s);
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(-aw + ah * 0.6, 0);
        ctx.lineTo(aw - ah * 0.6, 0);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-aw, 0);
        ctx.lineTo(-aw + ah * 1.15, -ah);
        ctx.lineTo(-aw + ah * 1.15, ah);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(aw, 0);
        ctx.lineTo(aw - ah * 1.15, -ah);
        ctx.lineTo(aw - ah * 1.15, ah);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.save();
      ctx.translate(0, hoverY);
      ctx.rotate(moveDir * 0.12);
      const wingTipY = -16 * s - flap * 28 * s;
      for (const side of [-1, 1]) {
        const wingGrad = ctx.createLinearGradient(0, -10 * s, side * 62 * s, wingTipY);
        wingGrad.addColorStop(0, "#141926");
        wingGrad.addColorStop(0.55, "#1F2B47");
        wingGrad.addColorStop(1, "#111624");
        ctx.fillStyle = wingGrad;
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.3, 2.6 * s);
        ctx.beginPath();
        ctx.moveTo(side * 12 * s, -6 * s);
        ctx.quadraticCurveTo(side * 40 * s, wingTipY - 14 * s, side * 64 * s, wingTipY - 2 * s);
        ctx.lineTo(side * 54 * s, wingTipY + 10 * s);
        ctx.lineTo(side * 58 * s, wingTipY + 16 * s);
        ctx.quadraticCurveTo(side * 38 * s, wingTipY + 24 * s, side * 12 * s, 10 * s);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#3B5080";
        ctx.lineWidth = Math.max(1, 2.2 * s);
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(side * 18 * s, -2 * s);
        ctx.quadraticCurveTo(side * 36 * s, wingTipY * 0.65 - 2 * s, side * 52 * s, wingTipY + 2 * s);
        ctx.stroke();
      }
      ctx.fillStyle = "#151B2A";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(-10 * s, 14 * s);
      ctx.lineTo(-15 * s, 27 * s);
      ctx.lineTo(0, 24 * s);
      ctx.lineTo(15 * s, 27 * s);
      ctx.lineTo(10 * s, 14 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const bodyGrad = ctx.createLinearGradient(0, -24 * s, 0, 22 * s);
      bodyGrad.addColorStop(0, "#283657");
      bodyGrad.addColorStop(0.5, "#192033");
      bodyGrad.addColorStop(1, "#101522");
      ctx.fillStyle = bodyGrad;
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.3, 2.6 * s);
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, 22 * s, 20 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1B2338";
      ctx.beginPath();
      ctx.ellipse(0, -14 * s, 16.5 * s, 14.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#40568A";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.arc(0, -16 * s, 11 * s, Math.PI * 1.2, Math.PI * 1.8);
      ctx.stroke();
      ctx.fillStyle = "#FFF3C4";
      const scleraR = (yielding ? 5.2 : 4.2) * s;
      ctx.beginPath();
      ctx.arc(-8 * s, -15 * s, scleraR, 0, Math.PI * 2);
      ctx.arc(8 * s, -15 * s, scleraR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = outline;
      const pupilR = (yielding ? 2.6 : 2.3) * s;
      ctx.beginPath();
      ctx.arc(-8 * s, -15 * s, pupilR, 0, Math.PI * 2);
      ctx.arc(8 * s, -15 * s, pupilR, 0, Math.PI * 2);
      ctx.fill();
      if (!yielding) {
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, 2.4 * s);
        ctx.beginPath();
        ctx.moveTo(-13 * s, -20 * s);
        ctx.lineTo(-4 * s, -18 * s);
        ctx.moveTo(13 * s, -20 * s);
        ctx.lineTo(4 * s, -18 * s);
        ctx.stroke();
      }
      ctx.fillStyle = "#4B5568";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(-8.5 * s, -11.5 * s);
      ctx.quadraticCurveTo(0, -14.5 * s, 8.5 * s, -11.5 * s);
      ctx.lineTo(5 * s, -1 * s);
      ctx.quadraticCurveTo(0, 4.5 * s, -5 * s, -1 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#8491AB";
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.moveTo(0, -11.5 * s);
      ctx.lineTo(0, 1 * s);
      ctx.stroke();
      ctx.restore();
    }
    drawOjisanShape(ctx, s, anim, lean, yielding) {
      const outline = "#4A2B1D";
      const stride = Math.sin(anim);
      const bob = Math.abs(stride) * 4 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 3 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, -bob);
      ctx.rotate(lean);
      const drawLeg = (x, swing) => {
        const lift = Math.max(0, swing) * 10 * s;
        ctx.fillStyle = "#5B5550";
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1.2, 2.5 * s);
        this.roundRect(ctx, x - 9 * s, -44 * s - lift, 18 * s, 38 * s, 6 * s);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#6E4532";
        ctx.beginPath();
        ctx.ellipse(x, -4 * s - lift, 11 * s, 6.5 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };
      drawLeg(-14 * s, stride);
      drawLeg(14 * s, -stride);
      ctx.fillStyle = "#FFF6E3";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      ctx.save();
      ctx.translate(-30 * s, -94 * s);
      ctx.rotate(0.2 + stride * 0.25);
      this.roundRect(ctx, -7 * s, 0, 14 * s, 36 * s, 6 * s);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.save();
      ctx.translate(30 * s, -94 * s);
      ctx.rotate(-0.18 - stride * 0.15);
      this.roundRect(ctx, -7 * s, 0, 14 * s, 34 * s, 6 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#79BD65";
      ctx.fillRect(1 * s, 16 * s, 6 * s, 20 * s);
      ctx.fillStyle = "#D4A373";
      this.roundRect(ctx, -10 * s, 28 * s, 24 * s, 28 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = "#FFF6E3";
      this.roundRect(ctx, -29 * s, -102 * s, 58 * s, 60 * s, 16 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#8A624A";
      ctx.beginPath();
      ctx.moveTo(-28 * s, -98 * s);
      ctx.lineTo(-8 * s, -98 * s);
      ctx.lineTo(0, -76 * s);
      ctx.lineTo(8 * s, -98 * s);
      ctx.lineTo(28 * s, -98 * s);
      ctx.lineTo(28 * s, -46 * s);
      ctx.lineTo(-28 * s, -46 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFDCC2";
      ctx.beginPath();
      ctx.arc(0, -124 * s, 25 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6E6660";
      ctx.beginPath();
      ctx.arc(-22 * s, -128 * s, 8 * s, 0, Math.PI * 2);
      ctx.arc(22 * s, -128 * s, 8 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.2 * s);
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.beginPath();
      ctx.arc(-9 * s, -124 * s, 7.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9 * s, -124 * s, 7.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-1.5 * s, -124 * s);
      ctx.lineTo(1.5 * s, -124 * s);
      ctx.stroke();
      ctx.fillStyle = outline;
      const eyeR = (yielding ? 3.2 : 2.5) * s;
      ctx.beginPath();
      ctx.arc(-9 * s, -124 * s, eyeR, 0, Math.PI * 2);
      ctx.arc(9 * s, -124 * s, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#6E6660";
      ctx.beginPath();
      ctx.ellipse(-6 * s, -112 * s, 7 * s, 3.2 * s, -0.15, 0, Math.PI * 2);
      ctx.ellipse(6 * s, -112 * s, 7 * s, 3.2 * s, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(230, 72, 92, 0.35)";
      ctx.beginPath();
      ctx.arc(-16 * s, -116 * s, 4 * s, 0, Math.PI * 2);
      ctx.arc(16 * s, -116 * s, 4 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawSobaBikeShape(ctx, s, anim, yielding) {
      const outline = "#4A2B1D";
      const pedal = Math.sin(anim);
      const rattle = Math.sin(anim * 2) * 1.5 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.3)";
      ctx.beginPath();
      ctx.ellipse(0, 4 * s, 44 * s, 14 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.save();
      ctx.translate(0, rattle);
      ctx.fillStyle = "#2B3A55";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      this.roundRect(ctx, -24 * s, -54 * s + pedal * 7 * s, 14 * s, 28 * s, 5 * s);
      ctx.fill();
      ctx.stroke();
      this.roundRect(ctx, 10 * s, -54 * s - pedal * 7 * s, 14 * s, 28 * s, 5 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#333840";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.5, 3 * s);
      this.roundRect(ctx, -9 * s, -58 * s, 18 * s, 58 * s, 9 * s);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#DCE6F0";
      ctx.lineWidth = Math.max(1, 2.2 * s);
      for (let i = 0; i < 4; i++) {
        const yOff = (anim * 18 + i * 14) % 52 - 26;
        ctx.beginPath();
        ctx.moveTo(-6 * s, -29 * s + yOff * s);
        ctx.lineTo(6 * s, -29 * s + yOff * s);
        ctx.stroke();
      }
      ctx.strokeStyle = "#4B7299";
      ctx.lineWidth = Math.max(1.5, 4.5 * s);
      ctx.beginPath();
      ctx.moveTo(-11 * s, -30 * s);
      ctx.lineTo(-6 * s, -74 * s);
      ctx.moveTo(11 * s, -30 * s);
      ctx.lineTo(6 * s, -74 * s);
      ctx.stroke();
      ctx.fillStyle = "#FFF5B8";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.2 * s);
      ctx.beginPath();
      ctx.arc(0, -68 * s, 8.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#C8D4DE";
      ctx.lineWidth = Math.max(2, 5.5 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-34 * s, -82 * s);
      ctx.quadraticCurveTo(0, -76 * s, 34 * s, -82 * s);
      ctx.stroke();
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.stroke();
      ctx.fillStyle = "#2A4365";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.6 * s);
      this.roundRect(ctx, -24 * s, -120 * s, 48 * s, 48 * s, 12 * s);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#FFF8EC";
      ctx.lineWidth = Math.max(1.5, 4.5 * s);
      ctx.beginPath();
      ctx.moveTo(-11 * s, -118 * s);
      ctx.lineTo(0, -96 * s);
      ctx.lineTo(11 * s, -118 * s);
      ctx.stroke();
      ctx.fillStyle = "#FFDCC2";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.moveTo(-20 * s, -108 * s);
      ctx.lineTo(-29 * s, -82 * s);
      ctx.lineWidth = Math.max(2, 9 * s);
      ctx.strokeStyle = "#2A4365";
      ctx.stroke();
      ctx.fillStyle = "#FFDCC2";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.arc(-30 * s, -82 * s, 6.5 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFDCC2";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      ctx.beginPath();
      ctx.arc(0, -138 * s, 20 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#3B2820";
      ctx.beginPath();
      ctx.arc(0, -142 * s, 20 * s, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = PALETTE.strawberry;
      ctx.lineWidth = Math.max(1, 2 * s);
      this.roundRect(ctx, -20 * s, -150 * s, 40 * s, 8 * s, 4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = outline;
      const eyeR = (yielding ? 3.8 : 2.8) * s;
      ctx.beginPath();
      ctx.arc(-7 * s, -136 * s, eyeR, 0, Math.PI * 2);
      ctx.arc(7 * s, -136 * s, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.arc(0, -129 * s, 5 * s, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = "#2A4365";
      ctx.lineWidth = Math.max(2, 9 * s);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(20 * s, -110 * s);
      ctx.lineTo(36 * s, -132 * s);
      ctx.stroke();
      ctx.fillStyle = "#FFDCC2";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.arc(36 * s, -134 * s, 6 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const trayX = 36 * s;
      const trayY = -140 * s + Math.sin(anim * 1.6) * 2 * s;
      ctx.fillStyle = "#B87333";
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      this.roundRect(ctx, trayX - 28 * s, trayY - 5 * s, 56 * s, 8 * s, 3 * s);
      ctx.fill();
      ctx.stroke();
      const drawBowl = (bx, by) => {
        ctx.fillStyle = "#2E2A2B";
        ctx.strokeStyle = outline;
        ctx.lineWidth = Math.max(1, 2 * s);
        ctx.beginPath();
        ctx.moveTo(bx - 12 * s, by - 12 * s);
        ctx.lineTo(bx + 12 * s, by - 12 * s);
        ctx.lineTo(bx + 8 * s, by);
        ctx.lineTo(bx - 8 * s, by);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PALETTE.strawberry;
        ctx.fillRect(bx - 12 * s, by - 13 * s, 24 * s, 3.5 * s);
        ctx.fillStyle = "#E8D5B5";
        ctx.beginPath();
        ctx.ellipse(bx, by - 13 * s, 9 * s, 3 * s, 0, Math.PI, Math.PI * 2);
        ctx.fill();
      };
      drawBowl(trayX - 11 * s, trayY - 5 * s);
      drawBowl(trayX + 11 * s, trayY - 5 * s);
      drawBowl(trayX, trayY - 19 * s);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = Math.max(1, 2 * s);
      for (const wx of [-6, 6]) {
        const wave = Math.sin(anim * 2 + wx) * 3 * s;
        ctx.beginPath();
        ctx.moveTo(trayX + wx * s, trayY - 34 * s);
        ctx.quadraticCurveTo(
          trayX + wx * s + wave,
          trayY - 42 * s,
          trayX + wx * s - wave,
          trayY - 48 * s
        );
        ctx.stroke();
      }
      ctx.restore();
    }
    drawSobaBikeLaneHighlight(ctx, obstacles, time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 16);
      for (const obs of obstacles) {
        if (obs.kind !== "soba_bike" || obs.yielding || obs.hit || obs.z < 1.5) continue;
        const laneL = obs.lane - 0.46;
        const laneR = obs.lane + 0.46;
        const farL = projectPoint(36, laneL);
        const farR = projectPoint(36, laneR);
        const nearL = projectPoint(-1.5, laneL);
        const nearR = projectPoint(-1.5, laneR);
        ctx.save();
        ctx.fillStyle = `rgba(230, 72, 92, ${(0.12 + pulse * 0.14).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(farL.x, farL.y);
        ctx.lineTo(farR.x, farR.y);
        ctx.lineTo(nearR.x, nearR.y);
        ctx.lineTo(nearL.x, nearL.y);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    drawSobaBikeWarnings(ctx, obstacles, time) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 18);
      for (const obs of obstacles) {
        if (obs.kind !== "soba_bike" || obs.yielding || obs.hit || obs.z < 3.5) continue;
        const lanePt = projectPoint(5.2, obs.lane);
        const wx = lanePt.x;
        const wy = 236 + Math.sin(time * 16) * 5;
        const ringTilt = Math.sin(time * 28) * 0.18;
        ctx.save();
        ctx.translate(wx, wy);
        ctx.fillStyle = pulse > 0.45 ? "#E6485C" : "#FFF8EC";
        ctx.strokeStyle = "#4A2B1D";
        ctx.lineWidth = 3.5;
        this.roundRect(ctx, -56, -34, 112, 64, 16);
        ctx.fill();
        ctx.stroke();
        ctx.save();
        ctx.translate(-26, -3);
        ctx.rotate(ringTilt);
        ctx.fillStyle = "#FFD24C";
        ctx.strokeStyle = "#4A2B1D";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 3, 13, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#B87333";
        ctx.fillRect(-15, 3, 30, 5);
        ctx.strokeRect(-15, 3, 30, 5);
        ctx.fillStyle = "#FFF8EC";
        ctx.beginPath();
        ctx.arc(0, -11, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = pulse > 0.45 ? "#FFF8EC" : "#E6485C";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 18, Math.PI * 1.15, Math.PI * 1.38);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 18, Math.PI * 1.62, Math.PI * 1.85);
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = pulse > 0.45 ? "#FFFFFF" : "#C83247";
        ctx.font = `900 16px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u30C1\u30EA\u30F3!", 20, -11);
        ctx.font = `900 13px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
        ctx.fillText("\u51FA\u524D\u6CE8\u610F", 20, 10);
        const arrowY = 38 + pulse * 8;
        ctx.fillStyle = "#FFD24C";
        ctx.strokeStyle = "#4A2B1D";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, arrowY + 26);
        ctx.lineTo(-22, arrowY);
        ctx.lineTo(-9, arrowY);
        ctx.lineTo(-9, arrowY - 10);
        ctx.lineTo(9, arrowY - 10);
        ctx.lineTo(9, arrowY);
        ctx.lineTo(22, arrowY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }
    drawFloatingTexts(ctx, texts) {
      for (const ft of texts) {
        const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `900 24px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.strokeStyle = ft.stroke;
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }
    drawPuddleShape(ctx, s, t) {
      const rx = 50 * s;
      const ry = 17 * s;
      ctx.fillStyle = "#4AAEE8";
      ctx.beginPath();
      ctx.ellipse(0, -2 * s, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#8AD8FF";
      ctx.beginPath();
      ctx.ellipse(-4 * s, -3 * s, rx * 0.82, ry * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      const rip = t * 0.9 % 1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip) * 0.8})`;
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.beginPath();
      ctx.ellipse(4 * s, -2 * s, rx * (0.25 + rip * 0.55), ry * (0.25 + rip * 0.55), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
      ctx.beginPath();
      ctx.ellipse(-rx * 0.32, -ry * 0.25, rx * 0.16, ry * 0.16, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    drawCrateShape(ctx, s) {
      const w = 78 * s;
      const h = 48 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.24)";
      ctx.beginPath();
      ctx.ellipse(0, 2 * s, w * 0.58, 10 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#DDA15E";
      ctx.beginPath();
      ctx.moveTo(-w * 0.5, -h);
      ctx.lineTo(-w * 0.42, -h - 14 * s);
      ctx.lineTo(w * 0.42, -h - 14 * s);
      ctx.lineTo(w * 0.5, -h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#C88446";
      ctx.strokeStyle = "#6E4222";
      ctx.lineWidth = Math.max(1.2, 2.6 * s);
      this.roundRect(ctx, -w * 0.5, -h, w, h, 4 * s);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#8F582D";
      ctx.lineWidth = Math.max(1, 2 * s);
      for (const frac of [0.33, 0.66]) {
        ctx.beginPath();
        ctx.moveTo(-w * 0.46, -h * frac);
        ctx.lineTo(w * 0.46, -h * frac);
        ctx.stroke();
      }
      ctx.strokeStyle = "#A86B36";
      ctx.lineWidth = Math.max(1.2, 3 * s);
      ctx.beginPath();
      ctx.moveTo(-w * 0.4, -h * 0.85);
      ctx.lineTo(w * 0.4, -h * 0.15);
      ctx.stroke();
      ctx.fillStyle = "#4A2B1D";
      for (const nx of [-w * 0.4, w * 0.4]) {
        for (const ny of [-h * 0.84, -h * 0.16]) {
          ctx.beginPath();
          ctx.arc(nx, ny, Math.max(1, 2.2 * s), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawTallSignShape(ctx, s) {
      const w = 82 * s;
      const h = 132 * s;
      ctx.fillStyle = "rgba(74, 43, 29, 0.28)";
      ctx.beginPath();
      ctx.ellipse(0, 3 * s, w * 0.6, 12 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#6E4532";
      ctx.lineWidth = Math.max(2, 6 * s);
      ctx.beginPath();
      ctx.moveTo(-w * 0.42, 0);
      ctx.lineTo(-w * 0.36, -h);
      ctx.moveTo(w * 0.42, 0);
      ctx.lineTo(w * 0.36, -h);
      ctx.stroke();
      ctx.fillStyle = "#8C583A";
      ctx.strokeStyle = "#4A2B1D";
      ctx.lineWidth = Math.max(1.5, 3 * s);
      this.roundRect(ctx, -w * 0.45, -h, w * 0.9, h * 0.86, 8 * s);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#31443D";
      this.roundRect(ctx, -w * 0.37, -h * 0.92, w * 0.74, h * 0.7, 5 * s);
      ctx.fill();
      ctx.fillStyle = PALETTE.strawberry;
      this.roundRect(ctx, -w * 0.48, -h - 10 * s, w * 0.96, 22 * s, 6 * s);
      ctx.fill();
      ctx.strokeStyle = PALETTE.vanilla;
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.stroke();
      if (s > 0.26) {
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `900 ${Math.max(8, Math.round(13 * s))}px 'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("\u770B\u677F", 0, -h + 1 * s);
        ctx.fillStyle = "#FFEED2";
        ctx.font = `700 ${Math.max(7, Math.round(12 * s))}px 'M PLUS Rounded 1c', sans-serif`;
        ctx.fillText("\u304A\u3059\u3059\u3081", 0, -h * 0.65);
        ctx.fillStyle = "#FF9AA8";
        ctx.beginPath();
        ctx.arc(0, -h * 0.4, 10 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#FFF8EC";
        ctx.fillRect(-14 * s, -h * 0.38, 28 * s, 14 * s);
      }
    }
    drawFlyingObstacle(ctx, fly) {
      const pt = projectPoint(fly.z, fly.lane);
      const s = Math.max(0.18, pt.scale);
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, fly.alpha));
      ctx.translate(pt.x, pt.y - fly.y * 120 * s);
      ctx.rotate(fly.rot);
      if (fly.kind === "puddle") {
        this.drawPuddleShape(ctx, s, 0);
      } else if (fly.kind === "crate") {
        this.drawCrateShape(ctx, s);
      } else {
        this.drawTallSignShape(ctx, s);
      }
      ctx.restore();
    }
    drawHandball(ctx, hb) {
      for (const ring of hb.rings) {
        const pt2 = projectPoint(ring.z, 0);
        const s2 = pt2.scale;
        ctx.save();
        ctx.globalAlpha = ring.alpha;
        ctx.strokeStyle = "#7BD3B6";
        ctx.lineWidth = Math.max(2, 7 * s2);
        ctx.beginPath();
        ctx.ellipse(pt2.x, pt2.y - 48 * s2, ring.radius * s2, ring.radius * 0.42 * s2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "#FFF8EC";
        ctx.lineWidth = Math.max(1.5, 4 * s2);
        ctx.beginPath();
        ctx.ellipse(
          pt2.x,
          pt2.y - 48 * s2,
          ring.radius * 0.78 * s2,
          ring.radius * 0.3 * s2,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
      const pt = projectPoint(hb.z, 0);
      const s = pt.scale;
      const r = 34 * s;
      const ballY = pt.y - 54 * s;
      ctx.save();
      ctx.translate(pt.x, ballY);
      const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
      grad.addColorStop(0, "rgba(255, 232, 130, 0.95)");
      grad.addColorStop(0.5, "rgba(230, 72, 92, 0.55)");
      grad.addColorStop(1, "rgba(230, 72, 92, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.rotate(hb.spin);
      ctx.fillStyle = "#FFF8EC";
      ctx.strokeStyle = PALETTE.strawberryDark;
      ctx.lineWidth = Math.max(1.5, 3 * s);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.strawberry;
      for (let i = 0; i < 5; i++) {
        const ang = i * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * r * 0.52, Math.sin(ang) * r * 0.52, r * 0.24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    drawChibiSatomi(ctx, player, time) {
      const pt = projectPoint(0, player.visualLane);
      const jumpPx = player.jumpHeight * 125;
      const shadowScale = Math.max(0.45, 1 - player.jumpHeight * 0.38);
      ctx.save();
      ctx.fillStyle = "rgba(74, 43, 29, 0.28)";
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y + 4, 34 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fill();
      if (player.invincibleTimer > 0 && player.stunTimer <= 0) {
        const blink = Math.sin(time * 26) > 0 ? 0.95 : 0.35;
        ctx.globalAlpha = blink;
      }
      if (player.boostTimer > 0) {
        const auraR = 64 + Math.sin(time * 18) * 6;
        const aura = ctx.createRadialGradient(
          pt.x,
          pt.y - 52 - jumpPx,
          10,
          pt.x,
          pt.y - 52 - jumpPx,
          auraR
        );
        aura.addColorStop(0, "rgba(248, 220, 120, 0.65)");
        aura.addColorStop(0.55, "rgba(230, 72, 92, 0.28)");
        aura.addColorStop(1, "rgba(230, 72, 92, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y - 52 - jumpPx, auraR, 0, Math.PI * 2);
        ctx.fill();
      }
      const stride = player.runCycle;
      const isStunned = player.stunTimer > 0;
      const isJumping = player.isJumping;
      const bob = isStunned ? 0 : isJumping ? 0 : Math.abs(Math.sin(stride)) * 7;
      const tilt = isStunned ? Math.sin(time * 18) * 0.14 : (player.lane - player.visualLane) * 0.22;
      const legSwing = isStunned ? 0 : isJumping ? 0.65 : Math.sin(stride);
      const armSwing = isStunned ? 0 : isJumping ? -0.9 : -Math.sin(stride);
      ctx.translate(pt.x, pt.y - jumpPx - bob);
      ctx.rotate(tilt);
      const outline = "#4A2B1D";
      this.drawChibiLeg(ctx, -12, -26, legSwing, outline);
      this.drawChibiLeg(ctx, 12, -26, -legSwing, outline);
      ctx.fillStyle = "#CBB093";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      const skirtSway = isStunned ? 0 : Math.sin(stride) * 3;
      ctx.beginPath();
      ctx.moveTo(-18, -50);
      ctx.lineTo(18, -50);
      ctx.lineTo(27 + skirtSway, -22);
      ctx.quadraticCurveTo(0, -17, -27 + skirtSway, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#9C7E61";
      ctx.lineWidth = 1.6;
      for (const px of [-10, 0, 10]) {
        ctx.beginPath();
        ctx.moveTo(px * 0.8, -48);
        ctx.lineTo(px * 1.3 + skirtSway * 0.6, -21);
        ctx.stroke();
      }
      this.drawChibiArm(ctx, -22, -69, armSwing, -1, outline);
      this.drawChibiArm(ctx, 22, -69, -armSwing, 1, outline);
      ctx.fillStyle = "#443A37";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-18, -77);
      ctx.lineTo(18, -77);
      ctx.lineTo(20, -49);
      ctx.lineTo(0, -46);
      ctx.lineTo(-20, -49);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "#60524E";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -75);
      ctx.lineTo(0, -48);
      ctx.moveTo(-14, -56);
      ctx.lineTo(14, -56);
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -77);
      ctx.lineTo(0, -70);
      ctx.lineTo(14, -77);
      ctx.lineTo(11, -83);
      ctx.lineTo(-11, -83);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const hairBounce = isStunned ? 0 : Math.sin(stride * 2) * 2.5;
      const headY = -104;
      ctx.fillStyle = "#9C7B63";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-24, headY + 4);
      ctx.quadraticCurveTo(-28, headY + 26 + hairBounce, -18, headY + 34 + hairBounce);
      ctx.quadraticCurveTo(0, headY + 38 + hairBounce, 18, headY + 34 + hairBounce);
      ctx.quadraticCurveTo(28, headY + 26 + hairBounce, 24, headY + 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      this.drawSideTail(ctx, -26, headY - 8, -1, hairBounce, isJumping, outline);
      this.drawSideTail(ctx, 26, headY - 8, 1, hairBounce, isJumping, outline);
      ctx.fillStyle = "#A9876E";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, headY, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = "rgba(242, 224, 206, 0.8)";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, headY - 1, 18, Math.PI * 1.18, Math.PI * 1.82);
      ctx.stroke();
      this.drawRibbon(ctx, -23, headY - 14, -0.35, outline);
      this.drawRibbon(ctx, 23, headY - 14, 0.35, outline);
      if (isStunned) {
        for (let i = 0; i < 3; i++) {
          const ang = time * 6 + i * Math.PI * 2 / 3;
          const sx = Math.cos(ang) * 28;
          const sy = headY - 34 + Math.sin(ang) * 7;
          ctx.fillStyle = PALETTE.goldLight;
          ctx.strokeStyle = PALETTE.choco;
          ctx.lineWidth = 1.4;
          this.drawStar(ctx, sx, sy, 7);
        }
      }
      ctx.restore();
    }
    drawChibiLeg(ctx, x, y, swing, outline) {
      ctx.save();
      ctx.translate(x, y);
      const lift = Math.max(0, swing) * 14;
      const scaleY = 1 - Math.max(0, swing) * 0.25;
      ctx.fillStyle = "#FFFDF9";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.2;
      this.roundRect(ctx, -6, -lift, 12, 18 * scaleY, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#5C3A28";
      ctx.beginPath();
      ctx.ellipse(0, 18 * scaleY - lift, 7.5, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawChibiArm(ctx, x, y, swing, side, outline) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(side * 0.22 + swing * 0.55);
      ctx.fillStyle = "#FFFFFF";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.3;
      this.roundRect(ctx, -6.5, -3, 13, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.beginPath();
      ctx.arc(side * 2, 16, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFE0C8";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 23, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawSideTail(ctx, x, y, side, bounce, isJumping, outline) {
      ctx.save();
      ctx.translate(x, y);
      const flare = isJumping ? 0.25 : 0;
      ctx.rotate(side * (0.28 + flare) + bounce * 0.03 * side);
      ctx.fillStyle = "#9A785F";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(side * 16, 10, side * 12, 32);
      ctx.quadraticCurveTo(side * 4, 36, -side * 3, 24);
      ctx.quadraticCurveTo(-side * 6, 10, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawRibbon(ctx, x, y, rot, outline) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.fillStyle = "#7A5137";
      ctx.strokeStyle = outline;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-7, 0, 7.5, 5, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(7, 0, 7.5, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#5D3B26";
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawParticles(ctx, particles) {
      for (const p of particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    drawBoostSpeedLines(ctx, time, boostTimer) {
      const intensity = Math.min(1, boostTimer * 1.2);
      ctx.save();
      ctx.globalAlpha = 0.55 * intensity;
      ctx.strokeStyle = "#FFF8EC";
      ctx.lineWidth = 3;
      for (let i = 0; i < 12; i++) {
        const side = i % 2 === 0 ? 0 : LOGICAL_WIDTH;
        const y = (i * 83 + time * 900) % (LOGICAL_HEIGHT - 160) + 80;
        const len = 45 + i % 3 * 28;
        ctx.beginPath();
        ctx.moveTo(side, y);
        ctx.lineTo(side === 0 ? len : LOGICAL_WIDTH - len, y + 35);
        ctx.stroke();
      }
      ctx.restore();
    }
    drawStar(ctx, cx, cy, r) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const ang = i * Math.PI / 5 - Math.PI / 2;
        const x = cx + Math.cos(ang) * rad;
        const y = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      if (ctx.lineWidth > 0) ctx.stroke();
    }
    roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w * 0.5, h * 0.5);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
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
  function readBestTimeSync() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY_BEST_TIME);
      if (!raw) return null;
      const val = Number(raw);
      if (Number.isFinite(val) && val > 0 && val <= 60) {
        return val;
      }
    } catch {
    }
    return null;
  }
  async function loadBestTime() {
    const localVal = readBestTimeSync();
    try {
      const remote = await loadState(STORAGE_KEY_BEST_TIME, {
        bestTime: localVal
      });
      const remoteVal = remote && typeof remote.bestTime === "number" && Number.isFinite(remote.bestTime) ? remote.bestTime : null;
      if (localVal !== null && remoteVal !== null) {
        return Math.min(localVal, remoteVal);
      }
      return remoteVal ?? localVal;
    } catch {
      return localVal;
    }
  }
  function saveBestTime(seconds) {
    const rounded = Math.round(seconds * 100) / 100;
    try {
      window.localStorage.setItem(STORAGE_KEY_BEST_TIME, rounded.toFixed(2));
    } catch {
    }
    void saveState(STORAGE_KEY_BEST_TIME, { bestTime: rounded }).catch(() => {
    });
  }

  // src/game.ts
  function formatBoostSeconds(sec) {
    return Number.isInteger(sec) ? `${sec}\u79D2` : `${sec.toFixed(1)}\u79D2`;
  }
  function isJumpableObstacle(kind) {
    return kind === "crate" || kind === "puddle" || kind === "cat" || kind === "dog" || kind === "pigeon";
  }
  function isLivingObstacle(kind) {
    return kind === "cat" || kind === "dog" || kind === "pigeon" || kind === "crow" || kind === "ojisan" || kind === "soba_bike";
  }
  var RunnerGame = class {
    dom;
    renderer;
    rafId = null;
    lastTimestamp = 0;
    phase = "title";
    simTime = 0;
    distance = 0;
    timeRemaining = TIME_LIMIT;
    bestTime = readBestTimeSync();
    isNewRecord = false;
    specialGauge = SPECIAL_GAUGE_INITIAL;
    activeBoostStage = 0;
    specialActivations = 0;
    countdownTimer = 0;
    cutinTimer = 0;
    cutinQueue = [];
    lastCutinExpression = null;
    currentCutinExpression = "expectation";
    cutinHistory = [];
    howtoOpen = false;
    player = this.createInitialPlayer();
    obstacles = [];
    recoveryMarks = [];
    flyingObstacles = [];
    particles = [];
    floatingTexts = [];
    handball = { active: false, z: 0, spin: 0, rings: [] };
    nextObstacleId = 1;
    nextRecoveryMarkId = 1;
    nextSpawnWorldDist = SPAWN_START_DISTANCE;
    nextRecoveryWorldDist = RECOVERY_MARK_START;
    lastOpenLane = 0;
    waveCount = 0;
    obstacleBag = [];
    seenObstacleKinds = /* @__PURE__ */ new Set();
    // Input conflict guards
    lastLaneInputAt = -1e3;
    lastJumpInputAt = -1e3;
    activePointerId = null;
    pointerStartX = 0;
    pointerStartY = 0;
    pointerStartTime = 0;
    pointerGestureConsumed = false;
    loadedAssets = {
      expectation: false,
      cutin: false,
      cutinDetermined: false,
      cutinShy: false,
      cutinSmile: false,
      smile: false,
      sadness: false
    };
    constructor(dom) {
      this.dom = dom;
      this.dom.canvas.width = LOGICAL_WIDTH;
      this.dom.canvas.height = LOGICAL_HEIGHT;
      const ctx = this.dom.canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Failed to initialize 2D canvas context");
      }
      this.renderer = new StreetRenderer(ctx);
      this.preloadAssets();
      this.bindEvents();
      this.syncBestTimeAsync();
      this.syncUI();
      this.renderFrame();
    }
    createInitialPlayer() {
      return {
        lane: 0,
        visualLane: 0,
        jumpHeight: 0,
        jumpVel: 0,
        isJumping: false,
        stunTimer: 0,
        invincibleTimer: 0,
        boostTimer: 0,
        runCycle: 0,
        hitFlashTimer: 0
      };
    }
    preloadAssets() {
      const entries = Object.entries(ASSETS);
      for (const [key, src] of entries) {
        const img = new Image();
        img.onload = () => {
          this.loadedAssets[key] = img.naturalWidth > 0;
        };
        img.onerror = () => {
          this.loadedAssets[key] = false;
        };
        img.src = src;
      }
    }
    async syncBestTimeAsync() {
      const loaded = await loadBestTime();
      if (loaded !== null && (this.bestTime === null || loaded < this.bestTime)) {
        this.bestTime = loaded;
        this.syncUI();
      }
    }
    startLoop() {
      if (this.rafId !== null) return;
      this.lastTimestamp = performance.now();
      const tick = (now) => {
        const rawDt = (now - this.lastTimestamp) / 1e3;
        this.lastTimestamp = now;
        const dt = Math.min(Math.max(rawDt, 0), 0.1);
        this.update(dt);
        this.renderFrame();
        this.rafId = window.requestAnimationFrame(tick);
      };
      this.rafId = window.requestAnimationFrame(tick);
    }
    destroy() {
      if (this.rafId !== null) {
        window.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }
    getHandle() {
      const gameRef = this;
      return {
        get state() {
          return gameRef.getStateSnapshot();
        },
        sim: (seconds) => this.sim(seconds),
        pause: () => this.pause(),
        resume: () => this.resume(),
        startRun: () => this.startRun(),
        triggerSpecial: () => this.triggerSpecial(),
        moveLane: (delta) => this.moveLane(delta, true),
        jump: () => this.jump(true),
        goToTitle: () => this.goToTitle(),
        debugForceGoal: (elapsed) => this.debugForceGoal(elapsed),
        debugForceTimeUp: () => this.debugForceTimeUp(),
        debugTriggerCutin: (expr) => this.debugTriggerCutin(expr),
        debugSetSpecialGauge: (value) => this.debugSetSpecialGauge(value),
        debugAddSpecialGauge: (amount, source) => this.debugAddSpecialGauge(amount, source)
      };
    }
    getStockStages() {
      const stages = Math.floor(this.specialGauge / SPECIAL_STAGE_UNIT);
      return Math.max(0, Math.min(SPECIAL_MAX_STAGES, stages));
    }
    getStateSnapshot() {
      const screen = this.phase === "title" ? "title" : this.phase === "goal" || this.phase === "timeup" ? "gameover" : "playing";
      const pt = projectPoint(0, this.player.visualLane);
      const stockStages = this.getStockStages();
      return {
        screen,
        phase: this.phase,
        score: Math.floor(this.distance),
        lives: this.phase === "timeup" ? 0 : 1,
        distance: Number(this.distance.toFixed(2)),
        remainingDistance: Number(Math.max(0, TOTAL_DISTANCE - this.distance).toFixed(2)),
        timeRemaining: Number(Math.max(0, this.timeRemaining).toFixed(2)),
        elapsedTime: Number((TIME_LIMIT - this.timeRemaining).toFixed(2)),
        bestTime: this.bestTime,
        specialUsed: stockStages === 0 || this.player.boostTimer > 0,
        specialGauge: this.specialGauge,
        specialGaugeMax: SPECIAL_GAUGE_MAX,
        specialStockStages: stockStages,
        specialActivatableDuration: getBoostDurationForStages(stockStages),
        activeBoostStage: this.player.boostTimer > 0 ? this.activeBoostStage : 0,
        specialActivations: this.specialActivations,
        cutinActive: this.phase === "playing" && this.cutinTimer > 0,
        cutinTimer: Number(this.cutinTimer.toFixed(3)),
        cutinExpression: this.currentCutinExpression,
        cutinHistory: [...this.cutinHistory],
        cutinQueueRemaining: [...this.cutinQueue],
        handballActive: this.handball.active,
        isPaused: this.phase === "paused",
        loadedAssets: { ...this.loadedAssets },
        player: {
          x: Math.round(pt.x),
          y: Math.round(pt.y - this.player.jumpHeight * 125),
          lane: this.player.lane,
          isJumping: this.player.isJumping,
          stunTimer: Number(this.player.stunTimer.toFixed(2)),
          invincibleTimer: Number(this.player.invincibleTimer.toFixed(2)),
          boostTimer: Number(this.player.boostTimer.toFixed(2))
        },
        obstacleCount: this.obstacles.length,
        recoveryMarkCount: this.recoveryMarks.length,
        seenObstacleKinds: Array.from(this.seenObstacleKinds)
      };
    }
    sim(seconds) {
      const step = 1 / 60;
      let remaining = Math.max(0, seconds);
      while (remaining > 1e-6) {
        const dt = Math.min(step, remaining);
        this.update(dt);
        remaining -= dt;
      }
      this.renderFrame();
    }
    startRun() {
      this.howtoOpen = false;
      this.phase = "countdown";
      this.countdownTimer = COUNTDOWN_STEP_SECONDS * 3;
      this.cutinTimer = 0;
      this.distance = 0;
      this.timeRemaining = TIME_LIMIT;
      this.isNewRecord = false;
      this.specialGauge = SPECIAL_GAUGE_INITIAL;
      this.activeBoostStage = 0;
      this.specialActivations = 0;
      this.player = this.createInitialPlayer();
      this.obstacles = [];
      this.recoveryMarks = [];
      this.flyingObstacles = [];
      this.particles = [];
      this.floatingTexts = [];
      this.handball = { active: false, z: 0, spin: 0, rings: [] };
      this.nextSpawnWorldDist = SPAWN_START_DISTANCE;
      this.nextRecoveryWorldDist = RECOVERY_MARK_START;
      this.lastOpenLane = 0;
      this.waveCount = 0;
      this.obstacleBag = [];
      this.seenObstacleKinds.clear();
      this.refillObstacleBag();
      this.activePointerId = null;
      this.pointerGestureConsumed = false;
      this.dom.specialGainPop.classList.remove("pop");
      this.syncUI();
      this.renderFrame();
    }
    goToTitle() {
      this.howtoOpen = false;
      this.phase = "title";
      this.cutinTimer = 0;
      this.distance = 0;
      this.timeRemaining = TIME_LIMIT;
      this.specialGauge = SPECIAL_GAUGE_INITIAL;
      this.activeBoostStage = 0;
      this.specialActivations = 0;
      this.player = this.createInitialPlayer();
      this.obstacles = [];
      this.recoveryMarks = [];
      this.flyingObstacles = [];
      this.particles = [];
      this.floatingTexts = [];
      this.handball = { active: false, z: 0, spin: 0, rings: [] };
      this.obstacleBag = [];
      this.seenObstacleKinds.clear();
      this.activePointerId = null;
      this.dom.specialGainPop.classList.remove("pop");
      this.syncUI();
      this.renderFrame();
    }
    pause() {
      if (this.phase === "playing") {
        this.phase = "paused";
        this.activePointerId = null;
        this.syncUI();
      }
    }
    resume() {
      if (this.phase === "paused") {
        this.phase = "playing";
        this.lastTimestamp = performance.now();
        this.syncUI();
      }
    }
    moveLane(delta, bypassCooldown = false) {
      if (this.phase !== "playing" || this.player.stunTimer > 0) {
        return false;
      }
      const now = performance.now();
      if (!bypassCooldown && now - this.lastLaneInputAt < INPUT_COOLDOWN_MS) {
        return false;
      }
      const nextLane = Math.max(-1, Math.min(1, this.player.lane + delta));
      if (nextLane === this.player.lane) {
        return false;
      }
      this.lastLaneInputAt = now;
      this.player.lane = nextLane;
      return true;
    }
    jump(bypassCooldown = false) {
      if (this.phase !== "playing" || this.player.stunTimer > 0) {
        return false;
      }
      if (this.player.isJumping) {
        return false;
      }
      const now = performance.now();
      if (!bypassCooldown && now - this.lastJumpInputAt < INPUT_COOLDOWN_MS) {
        return false;
      }
      this.lastJumpInputAt = now;
      this.player.isJumping = true;
      this.player.jumpVel = JUMP_VELOCITY;
      this.spawnDustBurst(0, 6);
      return true;
    }
    refillCutinQueue() {
      const bag = [...CUTIN_EXPRESSION_LIST];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      if (this.lastCutinExpression !== null && bag[0] === this.lastCutinExpression) {
        const swapIdx = 1 + Math.floor(Math.random() * (bag.length - 1));
        const tmp = bag[0];
        bag[0] = bag[swapIdx];
        bag[swapIdx] = tmp;
      }
      this.cutinQueue = bag;
    }
    drawNextCutinExpression() {
      if (this.cutinQueue.length === 0) {
        this.refillCutinQueue();
      }
      const next = this.cutinQueue.shift();
      this.lastCutinExpression = next;
      this.currentCutinExpression = next;
      this.cutinHistory.push(next);
      this.applyCutinExpression(next);
      return next;
    }
    applyCutinExpression(expr) {
      this.dom.cutinBand.dataset.expr = expr;
    }
    triggerSpecial() {
      if (this.phase !== "playing" || this.player.boostTimer > 0 || this.player.stunTimer > 0) {
        return false;
      }
      const stages = this.getStockStages();
      if (stages <= 0) {
        return false;
      }
      this.specialGauge = Math.max(0, this.specialGauge - stages * SPECIAL_STAGE_UNIT);
      const duration = getBoostDurationForStages(stages);
      this.activeBoostStage = stages;
      this.specialActivations++;
      for (const obs of this.obstacles) {
        obs.clearedInAir = false;
      }
      this.drawNextCutinExpression();
      this.cutinTimer = CUTIN_DURATION;
      this.launchHandballBoost(duration);
      this.syncUI();
      return true;
    }
    debugSetSpecialGauge(value) {
      this.specialGauge = Math.max(0, Math.min(SPECIAL_GAUGE_MAX, Math.round(value)));
      this.syncUI();
    }
    debugAddSpecialGauge(amount = SPECIAL_GAIN_STEP, source = "mark") {
      this.addSpecialGauge(amount, source);
      this.syncUI();
    }
    debugTriggerCutin(expr) {
      if (this.phase !== "playing") {
        return false;
      }
      if (this.specialGauge < SPECIAL_STAGE_UNIT) {
        this.specialGauge = SPECIAL_STAGE_UNIT;
      }
      this.player.boostTimer = 0;
      this.activeBoostStage = 0;
      this.player.stunTimer = 0;
      if (expr) {
        const stages = this.getStockStages();
        this.specialGauge = Math.max(0, this.specialGauge - stages * SPECIAL_STAGE_UNIT);
        const duration = getBoostDurationForStages(stages);
        this.activeBoostStage = stages;
        this.specialActivations++;
        for (const obs of this.obstacles) {
          obs.clearedInAir = false;
        }
        this.currentCutinExpression = expr;
        this.applyCutinExpression(expr);
        this.cutinTimer = CUTIN_DURATION;
        this.launchHandballBoost(duration);
        this.syncUI();
        return true;
      }
      return this.triggerSpecial();
    }
    debugForceGoal(elapsed = 48.25) {
      this.distance = TOTAL_DISTANCE;
      this.timeRemaining = Math.max(0.01, TIME_LIMIT - elapsed);
      this.completeGoal();
    }
    debugForceTimeUp() {
      this.distance = Math.min(242.5, this.distance || 242.5);
      this.timeRemaining = 0;
      this.cutinTimer = 0;
      this.phase = "timeup";
      this.syncUI();
      this.renderFrame();
    }
    update(dt) {
      this.simTime += dt;
      if (this.phase === "title") {
        this.distance = (this.distance + dt * 2.2) % 60;
        this.player.runCycle += dt * 7;
        return;
      }
      if (this.phase === "paused" || this.phase === "goal" || this.phase === "timeup") {
        return;
      }
      if (this.phase === "countdown") {
        this.countdownTimer -= dt;
        this.player.runCycle += dt * 4;
        if (this.countdownTimer <= 0) {
          this.countdownTimer = 0;
          this.phase = "playing";
        }
        this.syncUI();
        return;
      }
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.cutinTimer = 0;
        this.phase = "timeup";
        this.syncUI();
        return;
      }
      if (this.cutinTimer > 0) {
        this.cutinTimer = Math.max(0, this.cutinTimer - dt);
      }
      if (this.player.hitFlashTimer > 0) {
        this.player.hitFlashTimer = Math.max(0, this.player.hitFlashTimer - dt);
      }
      let currentSpeed = 0;
      if (this.player.stunTimer > 0) {
        this.player.stunTimer -= dt;
        if (this.player.stunTimer <= 0) {
          this.player.stunTimer = 0;
          this.player.invincibleTimer = INVINCIBLE_DURATION;
        }
      } else {
        if (this.player.invincibleTimer > 0) {
          this.player.invincibleTimer = Math.max(0, this.player.invincibleTimer - dt);
        }
        if (this.player.boostTimer > 0) {
          this.player.boostTimer = Math.max(0, this.player.boostTimer - dt);
          if (this.player.boostTimer <= 0) {
            this.activeBoostStage = 0;
          }
        }
        currentSpeed = this.player.boostTimer > 0 ? BOOST_SPEED : BASE_SPEED;
        this.distance += currentSpeed * dt;
        this.player.runCycle += dt * (this.player.boostTimer > 0 ? 19 : 12.5);
        if (this.distance >= TOTAL_DISTANCE) {
          this.distance = TOTAL_DISTANCE;
          this.completeGoal();
          return;
        }
      }
      const laneDiff = this.player.lane - this.player.visualLane;
      this.player.visualLane += laneDiff * Math.min(1, dt * 18);
      if (Math.abs(this.player.lane - this.player.visualLane) < 5e-3) {
        this.player.visualLane = this.player.lane;
      }
      if (this.player.isJumping) {
        this.player.jumpHeight += this.player.jumpVel * dt;
        this.player.jumpVel -= JUMP_GRAVITY * dt;
        if (this.player.jumpHeight <= 0) {
          this.player.jumpHeight = 0;
          this.player.jumpVel = 0;
          this.player.isJumping = false;
          this.spawnDustBurst(0, 5);
        }
      }
      while (this.nextSpawnWorldDist <= TOTAL_DISTANCE - GOAL_CLEAR_ZONE && this.nextSpawnWorldDist - this.distance <= VISIBLE_DISTANCE) {
        const spawnZ = this.nextSpawnWorldDist - this.distance;
        this.spawnFairWave(spawnZ);
        const spacing = 9 + this.waveCount * 37 % 24 * 0.1;
        this.nextSpawnWorldDist += spacing;
      }
      while (this.nextRecoveryWorldDist <= TOTAL_DISTANCE - GOAL_CLEAR_ZONE && this.nextRecoveryWorldDist - this.distance <= VISIBLE_DISTANCE) {
        const spawnZ = this.nextRecoveryWorldDist - this.distance;
        if (this.trySpawnRecoveryMark(spawnZ)) {
          this.nextRecoveryWorldDist += RECOVERY_MARK_INTERVAL;
        } else {
          this.nextRecoveryWorldDist += 3.5;
        }
      }
      const moveDist = currentSpeed * dt;
      this.updateObstacles(dt, moveDist);
      this.updateRecoveryMarks(dt, moveDist);
      this.updateHandball(dt);
      for (let i = this.flyingObstacles.length - 1; i >= 0; i--) {
        const f = this.flyingObstacles[i];
        f.lane += f.vx * dt;
        f.y += f.vy * dt;
        f.vy -= 14 * dt;
        f.z += f.vz * dt;
        f.rot += f.vrot * dt;
        f.alpha -= dt * 1.15;
        if (f.alpha <= 0 || f.z > 42) {
          this.flyingObstacles.splice(i, 1);
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = Math.max(0, p.life / p.maxLife);
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
      for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
        const ft = this.floatingTexts[i];
        ft.life -= dt;
        ft.y += ft.vy * dt;
        if (ft.life <= 0) {
          this.floatingTexts.splice(i, 1);
        }
      }
      if (this.player.boostTimer > 0 && Math.random() < 0.65) {
        const pt = projectPoint(0, this.player.visualLane);
        this.particles.push({
          x: pt.x + (Math.random() - 0.5) * 44,
          y: pt.y - 20 - Math.random() * 50,
          vx: (Math.random() - 0.5) * 40,
          vy: 140 + Math.random() * 90,
          size: 3 + Math.random() * 4,
          color: Math.random() < 0.5 ? PALETTE.goldLight : PALETTE.strawberryLight,
          alpha: 0.9,
          life: 0.32,
          maxLife: 0.32
        });
      }
      if (this.player.stunTimer <= 0 && this.player.invincibleTimer <= 0 && this.player.boostTimer <= 0) {
        this.checkCollisions();
      } else {
        for (const obs of this.obstacles) {
          obs.clearedInAir = false;
        }
      }
      this.syncUI();
    }
    refillObstacleBag() {
      const bag = [
        "cat",
        "dog",
        "pigeon",
        "crow",
        "ojisan",
        "soba_bike",
        "crate",
        "puddle",
        "sign"
      ];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = bag[i];
        bag[i] = bag[j];
        bag[j] = tmp;
      }
      this.obstacleBag.push(...bag);
    }
    drawNextObstacleKind() {
      if (this.obstacleBag.length === 0) {
        this.refillObstacleBag();
      }
      const kind = this.obstacleBag.shift();
      if (kind === "soba_bike" && this.obstacles.some((o) => o.kind === "soba_bike")) {
        this.obstacleBag.push("soba_bike");
        return this.obstacleBag.shift() ?? "crate";
      }
      return kind;
    }
    createObstacle(kind, lane, z, opts) {
      let approachSpeed = 0;
      if (kind === "cat") approachSpeed = 1.6;
      else if (kind === "dog") approachSpeed = 2.2;
      else if (kind === "pigeon") approachSpeed = 2.8;
      else if (kind === "crow") approachSpeed = 2.4;
      else if (kind === "ojisan") approachSpeed = 1.4;
      else if (kind === "soba_bike") approachSpeed = SOBA_BIKE_APPROACH_SPEED;
      const startLane = opts?.pigeonStartLane ?? lane;
      const endLane = opts?.pigeonEndLane ?? lane;
      this.seenObstacleKinds.add(kind);
      return {
        id: this.nextObstacleId++,
        lane,
        lanePos: startLane,
        homeLane: lane,
        targetLane: opts?.targetLane ?? lane,
        z,
        spawnZ: z,
        kind,
        approachSpeed,
        animPhase: Math.random() * Math.PI * 2,
        hit: false,
        clearedInAir: false,
        jumpCleared: false,
        yielding: false,
        yieldDir: lane < 0 ? -1 : lane > 0 ? 1 : Math.random() < 0.5 ? -1 : 1,
        dogSwitched: false,
        dogSwitchProgress: 0,
        ojisanFeintDir: opts?.ojisanFeintDir ?? (lane <= 0 ? 1 : -1),
        pigeonStartLane: startLane,
        pigeonEndLane: endLane
      };
    }
    hasRecoveryMarkNear(z, lane) {
      return this.recoveryMarks.some(
        (m) => !m.collected && Math.abs(m.z - z) < 3.4 && (lane === void 0 || m.lane === lane)
      );
    }
    trySpawnRecoveryMark(z) {
      const allLanes = [-1, 0, 1];
      const busyGlobal = this.obstacles.some((o) => Math.abs(o.z - z) < 3.2);
      if (busyGlobal) {
        return false;
      }
      const freeLanes = allLanes.filter(
        (lane) => !this.obstacles.some(
          (o) => Math.abs(o.z - z) < 6 && (o.lane === lane || o.targetLane === lane)
        )
      );
      const chosenLane = freeLanes.length > 0 ? freeLanes[Math.floor(Math.random() * freeLanes.length)] : this.lastOpenLane;
      this.recoveryMarks.push({
        id: this.nextRecoveryMarkId++,
        lane: chosenLane,
        z,
        collected: false,
        pulsePhase: Math.random() * Math.PI * 2
      });
      return true;
    }
    spawnFairWave(z) {
      if (this.hasRecoveryMarkNear(z)) {
        return;
      }
      this.waveCount++;
      const allLanes = [-1, 0, 1];
      const primaryKind = this.drawNextObstacleKind();
      const reachable = allLanes.filter((l) => Math.abs(l - this.lastOpenLane) <= 1);
      let openLane = reachable[Math.floor(Math.random() * reachable.length)];
      if (primaryKind === "cat" || primaryKind === "dog" || primaryKind === "crow") {
        const edgeReachable = reachable.filter((l) => l !== 0);
        openLane = edgeReachable[Math.floor(Math.random() * edgeReachable.length)];
      }
      this.lastOpenLane = openLane;
      const candidateLanes = allLanes.filter((l) => l !== openLane);
      if (primaryKind === "soba_bike") {
        const bikeLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
        this.obstacles.push(this.createObstacle("soba_bike", bikeLane, SOBA_BIKE_SPAWN_Z));
        return;
      }
      if (primaryKind === "pigeon") {
        const endLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
        const startLane = endLane <= 0 ? 1 : -1;
        this.obstacles.push(
          this.createObstacle("pigeon", endLane, z + 2, {
            pigeonStartLane: startLane,
            pigeonEndLane: endLane
          })
        );
        return;
      }
      if (primaryKind === "cat" || primaryKind === "dog" || primaryKind === "crow") {
        const swap = Math.random() < 0.5;
        const home = swap ? candidateLanes[1] : candidateLanes[0];
        const target = swap ? candidateLanes[0] : candidateLanes[1];
        this.obstacles.push(
          this.createObstacle(primaryKind, home, z, {
            targetLane: target
          })
        );
        return;
      }
      if (primaryKind === "ojisan") {
        const ojisanLane = candidateLanes[Math.floor(Math.random() * candidateLanes.length)];
        const otherCand = candidateLanes.find((l) => l !== ojisanLane) ?? openLane;
        const feintDir = otherCand > ojisanLane ? 1 : -1;
        this.obstacles.push(
          this.createObstacle("ojisan", ojisanLane, z, {
            ojisanFeintDir: feintDir
          })
        );
        if (Math.random() < 0.35 && otherCand !== openLane) {
          const staticKind = Math.random() < 0.5 ? "crate" : "puddle";
          this.obstacles.push(this.createObstacle(staticKind, otherCand, z));
        }
        return;
      }
      const twoObstacleChance = this.distance < 40 ? 0.35 : 0.6;
      const count = Math.random() < twoObstacleChance ? 2 : 1;
      if (Math.random() < 0.5) {
        candidateLanes.reverse();
      }
      const chosenLanes = candidateLanes.slice(0, count);
      const staticKinds = ["crate", "puddle", "sign"];
      chosenLanes.forEach((lane, idx) => {
        const kind = idx === 0 ? primaryKind : staticKinds[Math.floor(Math.random() * staticKinds.length)];
        this.obstacles.push(this.createObstacle(kind, lane, z));
      });
    }
    updateObstacles(dt, moveDist) {
      const isBoostActive = this.player.boostTimer > 0 || this.handball.active;
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        obs.z -= moveDist + obs.approachSpeed * dt;
        obs.animPhase += dt * (obs.kind === "soba_bike" ? 16 : obs.kind === "pigeon" ? 13 : obs.kind === "crow" ? 12 : 9.5);
        if (isLivingObstacle(obs.kind) && isBoostActive && !obs.yielding && obs.z <= 19 && obs.z >= -1) {
          obs.yielding = true;
          obs.clearedInAir = false;
          obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
        }
        if (obs.yielding) {
          const safeEdge = obs.yieldDir * 1.85;
          obs.lanePos += (safeEdge - obs.lanePos) * Math.min(1, dt * 6.5);
        } else if (obs.kind === "cat") {
          if (obs.z > LANE_LOCK_Z + 1.5) {
            const t = 0.5 - 0.5 * Math.cos(obs.animPhase * 0.38);
            obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * t;
            obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos)));
          } else {
            obs.lanePos += (obs.lane - obs.lanePos) * Math.min(1, dt * 10);
          }
        } else if (obs.kind === "dog") {
          if (!obs.dogSwitched && obs.z <= 16.5) {
            obs.dogSwitched = true;
          }
          if (obs.dogSwitched && obs.dogSwitchProgress < 1) {
            obs.dogSwitchProgress = Math.min(1, obs.dogSwitchProgress + dt * 1.65);
            const p = obs.dogSwitchProgress;
            const u = p * p * (3 - 2 * p);
            obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * u;
            obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos)));
          }
        } else if (obs.kind === "pigeon") {
          const lockZ = LANE_LOCK_Z + 1.5;
          const progress = Math.max(
            0,
            Math.min(1, (obs.spawnZ - obs.z) / Math.max(1, obs.spawnZ - lockZ))
          );
          obs.lanePos = obs.pigeonStartLane + (obs.pigeonEndLane - obs.pigeonStartLane) * progress;
          obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos)));
        } else if (obs.kind === "crow") {
          if (obs.z > LANE_LOCK_Z + 2) {
            const t = 0.5 - 0.5 * Math.cos(obs.animPhase * 0.34);
            obs.lanePos = obs.homeLane + (obs.targetLane - obs.homeLane) * t;
            obs.lane = Math.max(-1, Math.min(1, Math.round(obs.lanePos)));
          } else {
            obs.lanePos += (obs.lane - obs.lanePos) * Math.min(1, dt * 12);
          }
        } else if (obs.kind === "ojisan") {
          if (obs.z <= 16.5 && obs.z >= 9) {
            const u = (16.5 - obs.z) / 7.5;
            obs.lanePos = obs.homeLane + Math.sin(u * Math.PI) * 0.56 * obs.ojisanFeintDir;
          } else {
            obs.lanePos += (obs.homeLane - obs.lanePos) * Math.min(1, dt * 12);
          }
          obs.lane = obs.homeLane;
        }
        if (obs.z < -3) {
          this.obstacles.splice(i, 1);
        }
      }
    }
    updateRecoveryMarks(dt, moveDist) {
      for (let i = this.recoveryMarks.length - 1; i >= 0; i--) {
        const mark = this.recoveryMarks[i];
        mark.z -= moveDist;
        mark.pulsePhase += dt * 4.5;
        if (!mark.collected && this.player.stunTimer <= 0 && mark.z >= -0.75 && mark.z <= 0.95 && Math.abs(mark.lane - this.player.visualLane) < 0.55) {
          mark.collected = true;
          this.addSpecialGauge(SPECIAL_GAIN_STEP, "mark");
        }
        if (mark.collected || mark.z < -2.5) {
          this.recoveryMarks.splice(i, 1);
        }
      }
    }
    addSpecialGauge(amount, source) {
      const prev = this.specialGauge;
      const prevStages = Math.floor(prev / SPECIAL_STAGE_UNIT);
      this.specialGauge = Math.min(SPECIAL_GAUGE_MAX, this.specialGauge + amount);
      const nextStages = Math.floor(this.specialGauge / SPECIAL_STAGE_UNIT);
      const crossedStage = nextStages > prevStages;
      const pt = projectPoint(0, this.player.visualLane);
      const baseY = pt.y - 68 - this.player.jumpHeight * 125;
      for (let i = 0; i < 14; i++) {
        const ang = i * Math.PI * 2 / 14;
        const spd = 65 + Math.random() * 85;
        this.particles.push({
          x: pt.x,
          y: baseY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 3.5 + Math.random() * 3.5,
          color: i % 2 === 0 ? PALETTE.mint : PALETTE.goldLight,
          alpha: 1,
          life: 0.48,
          maxLife: 0.48
        });
      }
      let label;
      if (prev >= SPECIAL_GAUGE_MAX) {
        label = "\u2728 MAX 300%! \u2728";
      } else if (crossedStage) {
        const dur = formatBoostSeconds(getBoostDurationForStages(nextStages));
        label = `\u2728 ${nextStages}\u6BB5OK (${dur}) \u2728`;
      } else {
        label = source === "jump" ? "\u2728 +25% \u2728" : "\u26A1 +25% \u2728";
      }
      this.floatingTexts.push({
        x: pt.x,
        y: baseY - 26,
        vy: -78,
        text: label,
        color: prev >= SPECIAL_GAUGE_MAX || crossedStage ? "#FFE875" : "#98F5D8",
        stroke: "#1F5C49",
        life: 0.85,
        maxLife: 0.85
      });
      const pop = this.dom.specialGainPop;
      if (prev >= SPECIAL_GAUGE_MAX) {
        pop.textContent = "\u2728 3\u6BB5MAX 300%\uFF01 \u2728";
      } else if (crossedStage) {
        const dur = formatBoostSeconds(getBoostDurationForStages(nextStages));
        pop.textContent = `\u2728 ${nextStages}\u6BB5\u30B9\u30C8\u30C3\u30AF (${dur}) \u2728`;
      } else {
        pop.textContent = "\u2728 +25% \u2728";
      }
      pop.classList.remove("pop");
      void pop.offsetWidth;
      pop.classList.add("pop");
    }
    checkCollisions() {
      for (const obs of this.obstacles) {
        if (obs.hit || obs.yielding) continue;
        const sameLane = Math.abs(obs.lanePos - this.player.lane) < 0.45;
        if (obs.z >= HIT_Z_MIN && obs.z <= HIT_Z_MAX) {
          if (!sameLane) continue;
          if (isJumpableObstacle(obs.kind) && this.player.jumpHeight >= LOW_OBSTACLE_CLEAR_HEIGHT) {
            obs.clearedInAir = true;
            continue;
          }
          obs.hit = true;
          obs.clearedInAir = false;
          this.player.stunTimer = STUN_DURATION;
          this.player.hitFlashTimer = 0.36;
          this.player.jumpHeight = 0;
          this.player.jumpVel = 0;
          this.player.isJumping = false;
          this.spawnHitStars();
          break;
        }
        if (obs.z < HIT_Z_MIN && obs.clearedInAir && !obs.jumpCleared) {
          obs.jumpCleared = true;
          obs.clearedInAir = false;
          this.addSpecialGauge(SPECIAL_GAIN_STEP, "jump");
        }
      }
    }
    launchHandballBoost(duration) {
      this.player.boostTimer = duration;
      this.player.invincibleTimer = Math.max(this.player.invincibleTimer, duration);
      this.handball = {
        active: true,
        z: 0.4,
        spin: 0,
        rings: [{ z: 0.8, radius: 130, alpha: 0.95 }]
      };
      for (const obs of this.obstacles) {
        if (isLivingObstacle(obs.kind) && !obs.yielding && obs.z <= 22 && obs.z >= -1) {
          obs.yielding = true;
          obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
        }
      }
      for (let i = 0; i < 24; i++) {
        this.particles.push({
          x: LOGICAL_WIDTH * 0.5 + (Math.random() - 0.5) * 320,
          y: 660 - Math.random() * 240,
          vx: (Math.random() - 0.5) * 260,
          vy: -220 - Math.random() * 260,
          size: 4 + Math.random() * 5,
          color: i % 2 === 0 ? PALETTE.mint : PALETTE.vanilla,
          alpha: 0.95,
          life: 0.55,
          maxLife: 0.55
        });
      }
    }
    updateHandball(dt) {
      if (!this.handball.active) return;
      this.handball.z += 44 * dt;
      this.handball.spin += 24 * dt;
      if (this.handball.rings.length === 0 || this.handball.z - this.handball.rings[this.handball.rings.length - 1].z > 2.4) {
        this.handball.rings.push({
          z: this.handball.z,
          radius: 170,
          alpha: 0.92
        });
      }
      for (let i = this.handball.rings.length - 1; i >= 0; i--) {
        const ring = this.handball.rings[i];
        ring.radius += 180 * dt;
        ring.alpha -= 1.8 * dt;
        if (ring.alpha <= 0) {
          this.handball.rings.splice(i, 1);
        }
      }
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        if (obs.z <= this.handball.z + 3.2 && obs.z >= -1) {
          if (isLivingObstacle(obs.kind)) {
            if (!obs.yielding) {
              obs.yielding = true;
              obs.yieldDir = obs.lanePos < 0 ? -1 : obs.lanePos > 0 ? 1 : obs.id % 2 === 0 ? -1 : 1;
            }
            continue;
          }
          const dir = obs.lane === 0 ? obs.id % 2 === 0 ? 1 : -1 : Math.sign(obs.lane);
          this.flyingObstacles.push({
            lane: obs.lane,
            z: obs.z,
            kind: obs.kind,
            vx: dir * (3.8 + Math.random() * 2.2),
            vy: 5.5 + Math.random() * 3,
            vz: 12 + Math.random() * 6,
            y: 0.1,
            rot: 0,
            vrot: dir * (9 + Math.random() * 6),
            alpha: 1
          });
          this.obstacles.splice(i, 1);
        }
      }
      if (this.handball.z > VISIBLE_DISTANCE + 8) {
        this.handball.active = false;
      }
    }
    completeGoal() {
      this.cutinTimer = 0;
      this.phase = "goal";
      const arrivalTime = Math.max(0.01, Math.round((TIME_LIMIT - this.timeRemaining) * 100) / 100);
      if (this.bestTime === null || arrivalTime < this.bestTime) {
        this.bestTime = arrivalTime;
        this.isNewRecord = true;
        saveBestTime(arrivalTime);
      } else {
        this.isNewRecord = false;
      }
      this.syncUI();
      this.renderFrame();
    }
    spawnDustBurst(z, count) {
      const pt = projectPoint(z, this.player.visualLane);
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: pt.x + (Math.random() - 0.5) * 28,
          y: pt.y - 4,
          vx: (Math.random() - 0.5) * 90,
          vy: -20 - Math.random() * 55,
          size: 4 + Math.random() * 4,
          color: "#FFF8EC",
          alpha: 0.85,
          life: 0.35,
          maxLife: 0.35
        });
      }
    }
    spawnHitStars() {
      const pt = projectPoint(0, this.player.visualLane);
      for (let i = 0; i < 12; i++) {
        const ang = i * Math.PI * 2 / 12;
        this.particles.push({
          x: pt.x,
          y: pt.y - 68,
          vx: Math.cos(ang) * (80 + Math.random() * 70),
          vy: Math.sin(ang) * (80 + Math.random() * 70),
          size: 5 + Math.random() * 3,
          color: i % 2 === 0 ? PALETTE.goldLight : PALETTE.strawberry,
          alpha: 1,
          life: 0.48,
          maxLife: 0.48
        });
      }
    }
    renderFrame() {
      this.renderer.render({
        phase: this.phase,
        distance: this.distance,
        time: this.simTime,
        player: this.player,
        obstacles: this.obstacles,
        recoveryMarks: this.recoveryMarks,
        flyingObstacles: this.flyingObstacles,
        handball: this.handball,
        particles: this.particles,
        floatingTexts: this.floatingTexts
      });
    }
    syncUI() {
      const d = this.dom;
      const isInRun = this.phase === "countdown" || this.phase === "playing" || this.phase === "paused";
      const showCutin = this.phase === "playing" && this.cutinTimer > 0;
      d.titleScreen.classList.toggle("hidden", this.phase !== "title");
      d.howtoModal.classList.toggle("hidden", !this.howtoOpen);
      d.hud.classList.toggle("hidden", !isInRun);
      d.controls.classList.toggle("hidden", !isInRun);
      d.countdownOverlay.classList.toggle("hidden", this.phase !== "countdown");
      d.cutinOverlay.classList.toggle("hidden", !showCutin);
      d.pauseModal.classList.toggle("hidden", this.phase !== "paused");
      d.goalScreen.classList.toggle("hidden", this.phase !== "goal");
      d.timeupScreen.classList.toggle("hidden", this.phase !== "timeup");
      if (this.bestTime !== null) {
        d.titleBestWrap.classList.remove("hidden");
        d.titleBestValue.textContent = `${this.bestTime.toFixed(2)}\u79D2`;
      } else {
        d.titleBestWrap.classList.add("hidden");
      }
      if (this.phase === "countdown") {
        const num = Math.max(1, Math.min(3, Math.ceil(this.countdownTimer / COUNTDOWN_STEP_SECONDS)));
        d.countdownNumber.textContent = String(num);
      }
      if (showCutin) {
        const progress = Math.max(0, Math.min(1, (CUTIN_DURATION - this.cutinTimer) / CUTIN_DURATION));
        let txPct = 0;
        let opacity = 1;
        if (progress < 0.18) {
          const u = progress / 0.18;
          const ease = 1 - Math.pow(1 - u, 3);
          txPct = (1 - ease) * 105;
          opacity = 0.25 + 0.75 * ease;
        } else if (progress <= 0.8) {
          const u = (progress - 0.18) / 0.62;
          txPct = -u * 3.5;
          opacity = 1;
        } else {
          const u = (progress - 0.8) / 0.2;
          const ease = u * u * u;
          txPct = -3.5 - ease * 108;
          opacity = 1 - ease;
        }
        d.cutinBand.style.transform = `translate3d(${txPct.toFixed(2)}%, 0, 0)`;
        d.cutinBand.style.opacity = opacity.toFixed(3);
        const streakShift = -progress * 38;
        d.cutinStreaks.style.transform = `translate3d(${streakShift.toFixed(2)}%, 0, 0)`;
      } else {
        d.cutinBand.style.transform = "";
        d.cutinBand.style.opacity = "";
        d.cutinStreaks.style.transform = "";
      }
      if (isInRun) {
        d.hudTime.textContent = `${this.timeRemaining.toFixed(2)}`;
        d.hudTime.classList.toggle("urgent", this.timeRemaining <= 10);
        const remDist = Math.max(0, Math.ceil(TOTAL_DISTANCE - this.distance));
        d.hudDist.textContent = `${remDist}`;
        const pct = Math.max(0, Math.min(100, this.distance / TOTAL_DISTANCE * 100));
        d.hudProgressFill.style.width = `${pct.toFixed(1)}%`;
        d.hudProgressRunner.style.left = `${pct.toFixed(1)}%`;
        if (showCutin) {
          d.hudStatusBadge.textContent = "";
          d.hudStatusBadge.className = "status-badge hidden";
        } else if (this.player.boostTimer > 0) {
          const stg = this.activeBoostStage || 1;
          d.hudStatusBadge.textContent = `\u672C\u6C17${stg}\u6BB5\u30FB\u7121\u6575\u52A0\u901F\uFF01 ${this.player.boostTimer.toFixed(1)}\u79D2`;
          d.hudStatusBadge.className = "status-badge boost";
        } else if (this.player.stunTimer > 0) {
          d.hudStatusBadge.textContent = `\u8EE2\u3093\u3058\u3083\u3063\u305F\u2026 ${this.player.stunTimer.toFixed(1)}\u79D2`;
          d.hudStatusBadge.className = "status-badge stun";
        } else if (this.player.invincibleTimer > 0) {
          d.hudStatusBadge.textContent = "\u5FA9\u5E30\u7121\u6575\uFF01";
          d.hudStatusBadge.className = "status-badge inv";
        } else {
          d.hudStatusBadge.textContent = "";
          d.hudStatusBadge.className = "status-badge hidden";
        }
        const isDashing = this.player.boostTimer > 0;
        const stockStages = this.getStockStages();
        const canActivateStock = stockStages >= 1;
        const canSpecial = this.phase === "playing" && canActivateStock && !isDashing && this.player.stunTimer <= 0;
        d.btnSpecial.disabled = !canSpecial;
        d.btnSpecial.classList.toggle("ready", canActivateStock && !isDashing);
        d.btnSpecial.classList.toggle("stage-1", !isDashing && stockStages === 1);
        d.btnSpecial.classList.toggle("stage-2", !isDashing && stockStages === 2);
        d.btnSpecial.classList.toggle("stage-3", !isDashing && stockStages === 3);
        d.btnSpecial.classList.toggle("dashing", isDashing);
        d.btnSpecial.classList.toggle("charging", !canActivateStock && !isDashing);
        const roundedGauge = Math.round(this.specialGauge);
        if (isDashing) {
          const stg = this.activeBoostStage || 1;
          d.specialTitle.textContent = `\u672C\u6C17${stg}\u6BB5\u30C0\u30C3\u30B7\u30E5\uFF01`;
          d.specialDuration.textContent = `\u6B8B\u308A ${this.player.boostTimer.toFixed(1)}\u79D2`;
          d.specialPct.textContent = `\u6B8B ${roundedGauge}%`;
        } else if (canActivateStock) {
          const dur = formatBoostSeconds(getBoostDurationForStages(stockStages));
          d.specialTitle.textContent = "\u91CC\u7F8E\u306E\u672C\u6C17\uFF01";
          d.specialDuration.textContent = `${stockStages}\u6BB5 ${dur}`;
          d.specialPct.textContent = `${roundedGauge}%`;
        } else {
          const need = Math.max(0, SPECIAL_STAGE_UNIT - roundedGauge);
          d.specialTitle.textContent = "\u672C\u6C17\u30C1\u30E3\u30FC\u30B8";
          d.specialDuration.textContent = `\u3042\u3068${need}%`;
          d.specialPct.textContent = `${roundedGauge}%`;
        }
        const stageEls = d.btnSpecial.querySelectorAll(".gauge-stage");
        stageEls.forEach((stageEl, stageIdx) => {
          const stageVal = Math.max(
            0,
            Math.min(SPECIAL_STAGE_UNIT, this.specialGauge - stageIdx * SPECIAL_STAGE_UNIT)
          );
          const stageTicks = Math.floor(stageVal / SPECIAL_GAIN_STEP);
          const stageFull = stageVal >= SPECIAL_STAGE_UNIT;
          stageEl.classList.toggle("stage-full", stageFull);
          const segs = stageEl.querySelectorAll(".gauge-seg");
          segs.forEach((seg, segIdx) => {
            seg.classList.toggle("filled", segIdx < stageTicks);
          });
        });
      }
      if (this.phase === "goal") {
        const arrival = Math.max(0.01, TIME_LIMIT - this.timeRemaining);
        d.goalTimeValue.textContent = `${arrival.toFixed(2)}\u79D2`;
        d.goalBestValue.textContent = this.bestTime !== null ? `${this.bestTime.toFixed(2)}\u79D2` : `${arrival.toFixed(2)}\u79D2`;
        d.goalNewRecord.classList.toggle("hidden", !this.isNewRecord);
      }
      if (this.phase === "timeup") {
        const rem = Math.max(0.1, TOTAL_DISTANCE - this.distance);
        d.timeupRemainValue.textContent = `\u3042\u3068 ${rem.toFixed(1)}m \u3067\u3057\u305F\u2026`;
      }
    }
    bindEvents() {
      const d = this.dom;
      d.btnStart.addEventListener("click", () => this.startRun());
      d.btnHowto.addEventListener("click", () => {
        this.howtoOpen = true;
        this.syncUI();
      });
      d.btnHowtoClose.addEventListener("click", () => {
        this.howtoOpen = false;
        this.syncUI();
      });
      d.howtoModal.addEventListener("click", (e) => {
        if (e.target === d.howtoModal) {
          this.howtoOpen = false;
          this.syncUI();
        }
      });
      d.btnPause.addEventListener("click", (e) => {
        e.stopPropagation();
        if (this.phase === "playing") this.pause();
        else if (this.phase === "paused") this.resume();
      });
      d.btnResume.addEventListener("click", () => this.resume());
      d.btnPauseRetry.addEventListener("click", () => this.startRun());
      d.btnPauseTitle.addEventListener("click", () => this.goToTitle());
      d.btnGoalRetry.addEventListener("click", () => this.startRun());
      d.btnGoalTitle.addEventListener("click", () => this.goToTitle());
      d.btnTimeupRetry.addEventListener("click", () => this.startRun());
      d.btnTimeupTitle.addEventListener("click", () => this.goToTitle());
      const bindActionBtn = (btn, fn) => {
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          e.stopPropagation();
          fn();
        });
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.blur();
        });
      };
      bindActionBtn(d.btnLeft, () => this.moveLane(-1));
      bindActionBtn(d.btnRight, () => this.moveLane(1));
      bindActionBtn(d.btnJump, () => this.jump());
      bindActionBtn(d.btnSpecial, () => this.triggerSpecial());
      d.canvas.addEventListener("pointerdown", (e) => {
        if (this.phase !== "playing" || this.player.stunTimer > 0) return;
        if (this.activePointerId !== null) return;
        e.preventDefault();
        this.activePointerId = e.pointerId;
        this.pointerStartX = e.clientX;
        this.pointerStartY = e.clientY;
        this.pointerStartTime = performance.now();
        this.pointerGestureConsumed = false;
      });
      d.canvas.addEventListener("pointermove", (e) => {
        if (e.pointerId !== this.activePointerId || this.pointerGestureConsumed) return;
        const dx = e.clientX - this.pointerStartX;
        const dy = e.clientY - this.pointerStartY;
        const threshold = 26;
        if (Math.abs(dx) >= threshold && Math.abs(dx) > Math.abs(dy) * 1.15) {
          this.pointerGestureConsumed = true;
          this.moveLane(dx < 0 ? -1 : 1);
        } else if (dy <= -threshold && Math.abs(dy) > Math.abs(dx) * 1.15) {
          this.pointerGestureConsumed = true;
          this.jump();
        }
      });
      const finishPointer = (e, allowTap) => {
        if (e.pointerId !== this.activePointerId) return;
        const dx = e.clientX - this.pointerStartX;
        const dy = e.clientY - this.pointerStartY;
        const elapsed = performance.now() - this.pointerStartTime;
        const wasConsumed = this.pointerGestureConsumed;
        this.activePointerId = null;
        this.pointerGestureConsumed = false;
        if (allowTap && !wasConsumed && Math.hypot(dx, dy) < 22 && elapsed < 280) {
          this.jump();
        }
      };
      d.canvas.addEventListener("pointerup", (e) => finishPointer(e, true));
      d.canvas.addEventListener("pointercancel", (e) => finishPointer(e, false));
      window.addEventListener("keydown", (e) => {
        if (this.howtoOpen) {
          if (e.code === "Escape") {
            this.howtoOpen = false;
            this.syncUI();
          }
          return;
        }
        if (e.code === "ArrowLeft" || e.code === "ArrowRight" || e.code === "ArrowUp" || e.code === "Space") {
          e.preventDefault();
        }
        if (e.repeat) return;
        if (e.code === "Escape" || e.code === "KeyP") {
          if (this.phase === "playing") this.pause();
          else if (this.phase === "paused") this.resume();
          return;
        }
        if (this.phase === "title") {
          if (e.code === "Enter" || e.code === "Space") {
            this.startRun();
          }
          return;
        }
        if (this.phase !== "playing") return;
        if (e.code === "ArrowLeft" || e.code === "KeyA") {
          this.moveLane(-1);
        } else if (e.code === "ArrowRight" || e.code === "KeyD") {
          this.moveLane(1);
        } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
          this.jump();
        } else if (e.code === "KeyB") {
          this.triggerSpecial();
        }
      });
      document.addEventListener("visibilitychange", () => {
        if (document.hidden && this.phase === "playing") {
          this.pause();
        }
      });
    }
  };

  // src/main.ts
  function getEl(id) {
    const el = document.getElementById(id);
    if (!el) {
      throw new Error(`Missing required DOM element: #${id}`);
    }
    return el;
  }
  function boot() {
    const game = new RunnerGame({
      stage: getEl("game-stage"),
      canvas: getEl("game-canvas"),
      titleScreen: getEl("screen-title"),
      howtoModal: getEl("modal-howto"),
      hud: getEl("game-hud"),
      controls: getEl("game-controls"),
      countdownOverlay: getEl("overlay-countdown"),
      countdownNumber: getEl("countdown-number"),
      cutinOverlay: getEl("overlay-cutin"),
      cutinBand: getEl("cutin-band"),
      cutinStreaks: getEl("cutin-streaks"),
      pauseModal: getEl("modal-pause"),
      goalScreen: getEl("screen-goal"),
      timeupScreen: getEl("screen-timeup"),
      titleBestWrap: getEl("title-best-wrap"),
      titleBestValue: getEl("title-best-value"),
      hudTime: getEl("hud-time"),
      hudDist: getEl("hud-dist"),
      hudProgressFill: getEl("hud-progress-fill"),
      hudProgressRunner: getEl("hud-progress-runner"),
      hudStatusBadge: getEl("hud-status-badge"),
      btnStart: getEl("btn-start"),
      btnHowto: getEl("btn-howto"),
      btnHowtoClose: getEl("btn-howto-close"),
      btnPause: getEl("btn-pause"),
      btnResume: getEl("btn-resume"),
      btnPauseRetry: getEl("btn-pause-retry"),
      btnPauseTitle: getEl("btn-pause-title"),
      btnLeft: getEl("btn-left"),
      btnJump: getEl("btn-jump"),
      btnRight: getEl("btn-right"),
      btnSpecial: getEl("btn-special"),
      specialTitle: getEl("special-title"),
      specialDuration: getEl("special-duration"),
      specialPct: getEl("special-pct"),
      specialGainPop: getEl("special-gain-pop"),
      btnGoalRetry: getEl("btn-goal-retry"),
      btnGoalTitle: getEl("btn-goal-title"),
      btnTimeupRetry: getEl("btn-timeup-retry"),
      btnTimeupTitle: getEl("btn-timeup-title"),
      goalTimeValue: getEl("goal-time-value"),
      goalBestValue: getEl("goal-best-value"),
      goalNewRecord: getEl("goal-new-record"),
      timeupRemainValue: getEl("timeup-remain-value")
    });
    window.game = game.getHandle();
    game.startLoop();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2NvbnN0YW50cy50cyIsICIuLi9zcmMvcmVuZGVyZXIudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvc3RvcmFnZS50cyIsICIuLi9zcmMvZ2FtZS50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiZXhwb3J0IGNvbnN0IExPR0lDQUxfV0lEVEggPSA1NDA7XG5leHBvcnQgY29uc3QgTE9HSUNBTF9IRUlHSFQgPSA5NjA7XG5cbmV4cG9ydCBjb25zdCBUT1RBTF9ESVNUQU5DRSA9IDMwMDsgLy8gbWV0ZXJzXG5leHBvcnQgY29uc3QgVElNRV9MSU1JVCA9IDYwLjA7IC8vIHNlY29uZHNcbmV4cG9ydCBjb25zdCBCQVNFX1NQRUVEID0gNi4wOyAvLyBtL3NcbmV4cG9ydCBjb25zdCBCT09TVF9TUEVFRCA9IDExLjI7IC8vIG0vcyBkdXJpbmcgM3MgaW52aW5jaWJsZSBib29zdFxuXG5leHBvcnQgY29uc3QgU1RVTl9EVVJBVElPTiA9IDEuNjsgLy8gc2Vjb25kc1xuZXhwb3J0IGNvbnN0IElOVklOQ0lCTEVfRFVSQVRJT04gPSAxLjU7IC8vIHNlY29uZHMgYWZ0ZXIgc3R1biBlbmRzXG5leHBvcnQgY29uc3QgQk9PU1RfRFVSQVRJT04gPSAzLjA7IC8vIHNlY29uZHMgZm9yIDEtc3RhZ2UgYm9vc3RcbmV4cG9ydCBjb25zdCBCT09TVF9EVVJBVElPTlNfQllfU1RBR0UgPSBbMCwgMy4wLCA3LjUsIDEyLjBdIGFzIGNvbnN0O1xuZXhwb3J0IGNvbnN0IENVVElOX0RVUkFUSU9OID0gMC44NTsgLy8gc2Vjb25kcyBmb3Igbm9uLWJsb2NraW5nIGV5ZS1zdHJpcCBjdXQtaW5cbmV4cG9ydCBjb25zdCBDT1VOVERPV05fU1RFUF9TRUNPTkRTID0gMC43MjsgLy8gMywgMiwgMVxuXG5leHBvcnQgY29uc3QgVklTSUJMRV9ESVNUQU5DRSA9IDI4LjA7IC8vIG1ldGVycyBhaGVhZCAoPiAxLjhzIGV2ZW4gYXQgYm9vc3Qgc3BlZWQpXG5leHBvcnQgY29uc3QgU1BBV05fU1RBUlRfRElTVEFOQ0UgPSAxOC4wOyAvLyBmaXJzdCBvYnN0YWNsZSBzcGF3bnMgYXQgMThtIGZyb20gc3RhcnRcbmV4cG9ydCBjb25zdCBHT0FMX0NMRUFSX1pPTkUgPSAxNS4wOyAvLyBubyBvYnN0YWNsZXMgaW4gZmluYWwgMTVtIGJlZm9yZSBwYXRpc3NlcmllXG5cbmV4cG9ydCBjb25zdCBKVU1QX1ZFTE9DSVRZID0gNi44OyAvLyBtL3MgdXB3YXJkXG5leHBvcnQgY29uc3QgSlVNUF9HUkFWSVRZID0gMjAuNTsgLy8gbS9zXjJcbmV4cG9ydCBjb25zdCBMT1dfT0JTVEFDTEVfQ0xFQVJfSEVJR0hUID0gMC4zODsgLy8ganVtcEhlaWdodCA+PSAwLjM4bSBjbGVhcnMgY3JhdGUvcHVkZGxlXG5cbmV4cG9ydCBjb25zdCBISVRfWl9NSU4gPSAtMC41NTtcbmV4cG9ydCBjb25zdCBISVRfWl9NQVggPSAwLjc1O1xuXG5leHBvcnQgY29uc3QgU1BFQ0lBTF9TVEFHRV9VTklUID0gMTAwO1xuZXhwb3J0IGNvbnN0IFNQRUNJQUxfTUFYX1NUQUdFUyA9IDM7XG5leHBvcnQgY29uc3QgU1BFQ0lBTF9HQVVHRV9JTklUSUFMID0gMTAwO1xuZXhwb3J0IGNvbnN0IFNQRUNJQUxfR0FVR0VfTUFYID0gU1BFQ0lBTF9TVEFHRV9VTklUICogU1BFQ0lBTF9NQVhfU1RBR0VTO1xuZXhwb3J0IGNvbnN0IFNQRUNJQUxfR0FJTl9TVEVQID0gMjU7XG5leHBvcnQgY29uc3QgUkVDT1ZFUllfTUFSS19TVEFSVCA9IDI1LjA7IC8vIG1ldGVyc1xuZXhwb3J0IGNvbnN0IFJFQ09WRVJZX01BUktfSU5URVJWQUwgPSAyNS4wOyAvLyBtZXRlcnNcblxuZXhwb3J0IGZ1bmN0aW9uIGdldEJvb3N0RHVyYXRpb25Gb3JTdGFnZXMoc3RhZ2VzOiBudW1iZXIpOiBudW1iZXIge1xuICBjb25zdCBjbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oU1BFQ0lBTF9NQVhfU1RBR0VTLCBNYXRoLmZsb29yKHN0YWdlcykpKTtcbiAgcmV0dXJuIEJPT1NUX0RVUkFUSU9OU19CWV9TVEFHRVtjbGFtcGVkXTtcbn1cblxuZXhwb3J0IGNvbnN0IExBTkVfTE9DS19aID0gNS41OyAvLyBtb3Zpbmcgb2JzdGFjbGVzIGxvY2sgdGhlaXIgbGFuZSB3ZWxsIGJlZm9yZSByZWFjaGluZyBwbGF5ZXJcbmV4cG9ydCBjb25zdCBTT0JBX0JJS0VfQVBQUk9BQ0hfU1BFRUQgPSA5LjA7IC8vICsgNi4wIGJhc2UgPSAxNS4wIG0vcyAofjIuNXggbm9ybWFsIHNwZWVkKVxuZXhwb3J0IGNvbnN0IFNPQkFfQklLRV9TUEFXTl9aID0gMzguMDsgLy8gc3Bhd25zIGZhcnRoZXIgYWhlYWQgd2l0aCBlYXJseSBiZWxsK2Fycm93IHdhcm5pbmdcblxuZXhwb3J0IGNvbnN0IElOUFVUX0NPT0xET1dOX01TID0gNjU7XG5cbmV4cG9ydCBjb25zdCBBU1NFVFMgPSB7XG4gIGV4cGVjdGF0aW9uOiAnYXNzZXRzL2ltYWdlcy9hbF9zYXRvbWlfZXhwcmVzc2lvbl8xMV9leHBlY3RhdGlvbi53ZWJwJyxcbiAgY3V0aW46ICdhc3NldHMvaW1hZ2VzL2N1dGluX3NhdG9taV90ZXN0LndlYnAnLFxuICBjdXRpbkRldGVybWluZWQ6ICdhc3NldHMvaW1hZ2VzL2N1dGluX3NhdG9taV9kZXRlcm1pbmVkLndlYnAnLFxuICBjdXRpblNoeTogJ2Fzc2V0cy9pbWFnZXMvY3V0aW5fc2F0b21pX3NoeS53ZWJwJyxcbiAgY3V0aW5TbWlsZTogJ2Fzc2V0cy9pbWFnZXMvY3V0aW5fc2F0b21pX3NtaWxlLndlYnAnLFxuICBzbWlsZTogJ2Fzc2V0cy9pbWFnZXMvc2F0b21pLWNob2NvbGF0LnBuZycsXG4gIHNhZG5lc3M6ICdhc3NldHMvaW1hZ2VzL2FsX3NhdG9taV9leHByZXNzaW9uXzA2X3NhZG5lc3Mud2VicCcsXG59IGFzIGNvbnN0O1xuXG5leHBvcnQgY29uc3QgQ1VUSU5fRVhQUkVTU0lPTl9MSVNUID0gW1xuICAnZXhwZWN0YXRpb24nLFxuICAnZGV0ZXJtaW5lZCcsXG4gICdzaHknLFxuICAnc21pbGUnLFxuXSBhcyBjb25zdDtcblxuZXhwb3J0IGNvbnN0IENVVElOX0VYUFJFU1NJT05fTUVUQSA9IHtcbiAgZXhwZWN0YXRpb246IHtcbiAgICBzcmM6IEFTU0VUUy5jdXRpbixcbiAgICBhbHQ6ICdcdTY3MUZcdTVGODVcdTMwNTlcdTMwOEJcdTc2RUVcdTUxNDNcdTMwNkVcdTkxQ0NcdTdGOEUnLFxuICB9LFxuICBkZXRlcm1pbmVkOiB7XG4gICAgc3JjOiBBU1NFVFMuY3V0aW5EZXRlcm1pbmVkLFxuICAgIGFsdDogJ1x1NzcxRlx1NTI2M1x1MzA2QVx1NzZFRVx1NTE0M1x1MzA2RVx1OTFDQ1x1N0Y4RScsXG4gIH0sXG4gIHNoeToge1xuICAgIHNyYzogQVNTRVRTLmN1dGluU2h5LFxuICAgIGFsdDogJ1x1NzE2N1x1MzA4Q1x1MzA1Rlx1NzZFRVx1NTE0M1x1MzA2RVx1OTFDQ1x1N0Y4RScsXG4gIH0sXG4gIHNtaWxlOiB7XG4gICAgc3JjOiBBU1NFVFMuY3V0aW5TbWlsZSxcbiAgICBhbHQ6ICdcdTMwNkJcdTMwNjNcdTMwNTNcdTMwOEFcdTMwNTdcdTMwNUZcdTc2RUVcdTUxNDNcdTMwNkVcdTkxQ0NcdTdGOEUnLFxuICB9LFxufSBhcyBjb25zdDtcblxuZXhwb3J0IGNvbnN0IFNUT1JBR0VfS0VZX0JFU1RfVElNRSA9ICdzYXRvbWlfc3dlZXRzXzYwc19iZXN0X3RpbWVfdjEnO1xuXG5leHBvcnQgY29uc3QgUEFMRVRURSA9IHtcbiAgc3RyYXdiZXJyeTogJyNFNjQ4NUMnLFxuICBzdHJhd2JlcnJ5RGFyazogJyNDODMyNDcnLFxuICBzdHJhd2JlcnJ5TGlnaHQ6ICcjRkY4NTk2JyxcbiAgdmFuaWxsYTogJyNGRkY4RUMnLFxuICB2YW5pbGxhV2FybTogJyNGRkVFRDInLFxuICBjaG9jbzogJyM0QTJCMUQnLFxuICBjaG9jb01pZDogJyM2RTQ1MzInLFxuICBtaW50OiAnIzdCRDNCNicsXG4gIG1pbnREYXJrOiAnIzQ3QTg4QScsXG4gIGdvbGQ6ICcjRDRBRjM3JyxcbiAgZ29sZExpZ2h0OiAnI0Y4REM3OCcsXG59IGFzIGNvbnN0O1xuIiwgImltcG9ydCB7XG4gIExBTkVfTE9DS19aLFxuICBMT0dJQ0FMX0hFSUdIVCxcbiAgTE9HSUNBTF9XSURUSCxcbiAgUEFMRVRURSxcbiAgU09CQV9CSUtFX1NQQVdOX1osXG4gIFRPVEFMX0RJU1RBTkNFLFxuICBWSVNJQkxFX0RJU1RBTkNFLFxufSBmcm9tICcuL2NvbnN0YW50cyc7XG5pbXBvcnQge1xuICBGbG9hdGluZ1RleHQsXG4gIEZseWluZ09ic3RhY2xlLFxuICBHYW1lUGhhc2UsXG4gIEhhbmRiYWxsRWZmZWN0LFxuICBPYnN0YWNsZSxcbiAgUGFydGljbGUsXG4gIFBsYXllclN0YXRlLFxuICBSZWNvdmVyeU1hcmssXG59IGZyb20gJy4vdHlwZXMnO1xuXG5jb25zdCBIT1JJWk9OX1kgPSAyNTg7XG5jb25zdCBQTEFZRVJfWSA9IDcyMDtcbmNvbnN0IENBTUVSQV9ESVNUID0gNC4yO1xuY29uc3QgUk9BRF9IQUxGX1dJRFRIX0FUX1BMQVlFUiA9IDIwNDtcbmNvbnN0IExBTkVfV0lEVEhfQVRfUExBWUVSID0gMTMyO1xuXG5leHBvcnQgaW50ZXJmYWNlIFJlbmRlckNvbnRleHRTdGF0ZSB7XG4gIHBoYXNlOiBHYW1lUGhhc2U7XG4gIGRpc3RhbmNlOiBudW1iZXI7XG4gIHRpbWU6IG51bWJlcjtcbiAgcGxheWVyOiBQbGF5ZXJTdGF0ZTtcbiAgb2JzdGFjbGVzOiBPYnN0YWNsZVtdO1xuICByZWNvdmVyeU1hcmtzOiBSZWNvdmVyeU1hcmtbXTtcbiAgZmx5aW5nT2JzdGFjbGVzOiBGbHlpbmdPYnN0YWNsZVtdO1xuICBoYW5kYmFsbDogSGFuZGJhbGxFZmZlY3Q7XG4gIHBhcnRpY2xlczogUGFydGljbGVbXTtcbiAgZmxvYXRpbmdUZXh0czogRmxvYXRpbmdUZXh0W107XG59XG5cbmludGVyZmFjZSBQcm9qZWN0ZWRQb2ludCB7XG4gIHg6IG51bWJlcjtcbiAgeTogbnVtYmVyO1xuICBzY2FsZTogbnVtYmVyO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcHJvamVjdFBvaW50KHo6IG51bWJlciwgbGFuZU9mZnNldDogbnVtYmVyKTogUHJvamVjdGVkUG9pbnQge1xuICBjb25zdCBjbGFtcGVkWiA9IE1hdGgubWF4KC1DQU1FUkFfRElTVCArIDAuNSwgeik7XG4gIGNvbnN0IHNjYWxlID0gQ0FNRVJBX0RJU1QgLyAoQ0FNRVJBX0RJU1QgKyBjbGFtcGVkWik7XG4gIGNvbnN0IHkgPSBIT1JJWk9OX1kgKyAoUExBWUVSX1kgLSBIT1JJWk9OX1kpICogc2NhbGU7XG4gIGNvbnN0IHggPSBMT0dJQ0FMX1dJRFRIICogMC41ICsgbGFuZU9mZnNldCAqIExBTkVfV0lEVEhfQVRfUExBWUVSICogc2NhbGU7XG4gIHJldHVybiB7IHgsIHksIHNjYWxlIH07XG59XG5cbmZ1bmN0aW9uIHByb2plY3RSb2FkRWRnZSh6OiBudW1iZXIsIHNpZGU6IC0xIHwgMSwgZXh0cmFVbml0cyA9IDApOiBQcm9qZWN0ZWRQb2ludCB7XG4gIGNvbnN0IGNsYW1wZWRaID0gTWF0aC5tYXgoLUNBTUVSQV9ESVNUICsgMC41LCB6KTtcbiAgY29uc3Qgc2NhbGUgPSBDQU1FUkFfRElTVCAvIChDQU1FUkFfRElTVCArIGNsYW1wZWRaKTtcbiAgY29uc3QgeSA9IEhPUklaT05fWSArIChQTEFZRVJfWSAtIEhPUklaT05fWSkgKiBzY2FsZTtcbiAgY29uc3QgeCA9XG4gICAgTE9HSUNBTF9XSURUSCAqIDAuNSArXG4gICAgc2lkZSAqIChST0FEX0hBTEZfV0lEVEhfQVRfUExBWUVSICsgZXh0cmFVbml0cykgKiBzY2FsZTtcbiAgcmV0dXJuIHsgeCwgeSwgc2NhbGUgfTtcbn1cblxuY29uc3QgU0hPUF9UWVBFUyA9IFtcbiAge1xuICAgIG5hbWU6ICdcdTMwRDFcdTMwRjMnLFxuICAgIGF3bmluZ0E6ICcjRTg5QjRDJyxcbiAgICBhd25pbmdCOiAnI0ZGRjVFMScsXG4gICAgd2FsbDogJyNGOUU2Q0MnLFxuICAgIHRyaW06ICcjQjg2QTJFJyxcbiAgICBhY2NlbnQ6ICcjRDk3QzJCJyxcbiAgfSxcbiAge1xuICAgIG5hbWU6ICdcdTMwNEFcdTgyQjEnLFxuICAgIGF3bmluZ0E6ICcjNkNDNkE3JyxcbiAgICBhd25pbmdCOiAnI0ZGRjdGMicsXG4gICAgd2FsbDogJyNGM0ZBRjYnLFxuICAgIHRyaW06ICcjNDM5NjdBJyxcbiAgICBhY2NlbnQ6ICcjRjA3NTkyJyxcbiAgfSxcbiAge1xuICAgIG5hbWU6ICdcdTk3NTJcdTY3OUMnLFxuICAgIGF3bmluZ0E6ICcjRTY1QTVBJyxcbiAgICBhd25pbmdCOiAnI0ZGRjdFNicsXG4gICAgd2FsbDogJyNGRkYyREMnLFxuICAgIHRyaW06ICcjQjYzRTNFJyxcbiAgICBhY2NlbnQ6ICcjNkNCODU5JyxcbiAgfSxcbl0gYXMgY29uc3Q7XG5cbmV4cG9ydCBjbGFzcyBTdHJlZXRSZW5kZXJlciB7XG4gIHByaXZhdGUgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQ7XG5cbiAgY29uc3RydWN0b3IoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQpIHtcbiAgICB0aGlzLmN0eCA9IGN0eDtcbiAgfVxuXG4gIHB1YmxpYyByZW5kZXIoc3RhdGU6IFJlbmRlckNvbnRleHRTdGF0ZSk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuY3R4O1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmNsZWFyUmVjdCgwLCAwLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCk7XG5cbiAgICB0aGlzLmRyYXdTa3lBbmRIb3Jpem9uKGN0eCwgc3RhdGUuZGlzdGFuY2UpO1xuICAgIHRoaXMuZHJhd0FyY2FkZVJvb2ZBbmRXYWxscyhjdHgsIHN0YXRlLmRpc3RhbmNlKTtcbiAgICB0aGlzLmRyYXdUaWxlZFJvYWQoY3R4LCBzdGF0ZS5kaXN0YW5jZSk7XG4gICAgdGhpcy5kcmF3U29iYUJpa2VMYW5lSGlnaGxpZ2h0KGN0eCwgc3RhdGUub2JzdGFjbGVzLCBzdGF0ZS50aW1lKTtcbiAgICB0aGlzLmRyYXdTdG9yZWZyb250cyhjdHgsIHN0YXRlLmRpc3RhbmNlLCBzdGF0ZS50aW1lKTtcbiAgICB0aGlzLmRyYXdCdW50aW5nRmxhZ3MoY3R4LCBzdGF0ZS5kaXN0YW5jZSwgc3RhdGUudGltZSk7XG5cbiAgICAvLyBEcmF3IHBhdGlzc2VyaWUgZ29hbCBhcmNoIHdoZW4gYXBwcm9hY2hpbmcgKHdpdGhpbiA1NW0pXG4gICAgY29uc3QgZ29hbFogPSBUT1RBTF9ESVNUQU5DRSAtIHN0YXRlLmRpc3RhbmNlO1xuICAgIGlmIChnb2FsWiA8PSA1NSAmJiBnb2FsWiA+PSAtMikge1xuICAgICAgdGhpcy5kcmF3UGF0aXNzZXJpZUdvYWwoY3R4LCBnb2FsWiwgc3RhdGUudGltZSk7XG4gICAgfVxuXG4gICAgLy8gQ29sbGVjdCBkZXB0aC1zb3J0ZWQgb2JzdGFjbGVzLCByZWNvdmVyeSBtYXJrcyAmIHBsYXllclxuICAgIGNvbnN0IGRyYXdMaXN0OiBBcnJheTx7IHo6IG51bWJlcjsgZHJhdzogKCkgPT4gdm9pZCB9PiA9IFtdO1xuXG4gICAgZm9yIChjb25zdCBtYXJrIG9mIHN0YXRlLnJlY292ZXJ5TWFya3MpIHtcbiAgICAgIGlmIChtYXJrLmNvbGxlY3RlZCB8fCBtYXJrLnogPCAtMi4wIHx8IG1hcmsueiA+IFZJU0lCTEVfRElTVEFOQ0UgKyAyKSBjb250aW51ZTtcbiAgICAgIGRyYXdMaXN0LnB1c2goe1xuICAgICAgICB6OiBtYXJrLnosXG4gICAgICAgIGRyYXc6ICgpID0+IHRoaXMuZHJhd1JlY292ZXJ5TWFyayhjdHgsIG1hcmssIHN0YXRlLnRpbWUpLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCBvYnMgb2Ygc3RhdGUub2JzdGFjbGVzKSB7XG4gICAgICBjb25zdCBtYXhaID0gb2JzLmtpbmQgPT09ICdzb2JhX2Jpa2UnID8gU09CQV9CSUtFX1NQQVdOX1ogKyAyIDogVklTSUJMRV9ESVNUQU5DRSArIDI7XG4gICAgICBpZiAob2JzLnogPCAtMi4yIHx8IG9icy56ID4gbWF4WikgY29udGludWU7XG4gICAgICBkcmF3TGlzdC5wdXNoKHtcbiAgICAgICAgejogb2JzLnosXG4gICAgICAgIGRyYXc6ICgpID0+IHRoaXMuZHJhd09ic3RhY2xlKGN0eCwgb2JzLCBzdGF0ZS50aW1lKSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFBsYXllciBzaXRzIGF0IHogPSAwXG4gICAgZHJhd0xpc3QucHVzaCh7XG4gICAgICB6OiAwLFxuICAgICAgZHJhdzogKCkgPT4gdGhpcy5kcmF3Q2hpYmlTYXRvbWkoY3R4LCBzdGF0ZS5wbGF5ZXIsIHN0YXRlLnRpbWUpLFxuICAgIH0pO1xuXG4gICAgLy8gSGFuZGJhbGwgcHJvamVjdGlsZVxuICAgIGlmIChzdGF0ZS5oYW5kYmFsbC5hY3RpdmUpIHtcbiAgICAgIGRyYXdMaXN0LnB1c2goe1xuICAgICAgICB6OiBzdGF0ZS5oYW5kYmFsbC56LFxuICAgICAgICBkcmF3OiAoKSA9PiB0aGlzLmRyYXdIYW5kYmFsbChjdHgsIHN0YXRlLmhhbmRiYWxsKSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIFNvcnQgZmFyLXRvLW5lYXIgKGxhcmdlciB6IGZpcnN0KVxuICAgIGRyYXdMaXN0LnNvcnQoKGEsIGIpID0+IGIueiAtIGEueik7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIGRyYXdMaXN0KSB7XG4gICAgICBpdGVtLmRyYXcoKTtcbiAgICB9XG5cbiAgICAvLyBCbG93bi1hd2F5IG9ic3RhY2xlcyAoYWx3YXlzIHJlbmRlcmVkIG9uIHRvcCBmb3IgY29tZWRpYyBpbXBhY3QpXG4gICAgZm9yIChjb25zdCBmbHkgb2Ygc3RhdGUuZmx5aW5nT2JzdGFjbGVzKSB7XG4gICAgICB0aGlzLmRyYXdGbHlpbmdPYnN0YWNsZShjdHgsIGZseSk7XG4gICAgfVxuXG4gICAgLy8gRWFybHkgd2FybmluZyBiZWxsICsgYXJyb3cgb3ZlcmxheSBmb3IgYXBwcm9hY2hpbmcgc29iYSBkZWxpdmVyeSBiaWN5Y2xlc1xuICAgIHRoaXMuZHJhd1NvYmFCaWtlV2FybmluZ3MoY3R4LCBzdGF0ZS5vYnN0YWNsZXMsIHN0YXRlLnRpbWUpO1xuXG4gICAgLy8gV2luZCAvIGR1c3QgLyBzcGFya2xlIHBhcnRpY2xlc1xuICAgIHRoaXMuZHJhd1BhcnRpY2xlcyhjdHgsIHN0YXRlLnBhcnRpY2xlcyk7XG5cbiAgICAvLyBGbG9hdGluZyArMjUlIHNwYXJrbGUgcG9wdXBzXG4gICAgdGhpcy5kcmF3RmxvYXRpbmdUZXh0cyhjdHgsIHN0YXRlLmZsb2F0aW5nVGV4dHMpO1xuXG4gICAgLy8gQm9vc3Qgc3BlZWQgbGluZXMgYXQgc2NyZWVuIGVkZ2VzXG4gICAgaWYgKHN0YXRlLnBsYXllci5ib29zdFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5kcmF3Qm9vc3RTcGVlZExpbmVzKGN0eCwgc3RhdGUudGltZSwgc3RhdGUucGxheWVyLmJvb3N0VGltZXIpO1xuICAgIH1cblxuICAgIC8vIFN1YnRsZSBoaXQgcmVkIHZpZ25ldHRlIGZsYXNoXG4gICAgaWYgKHN0YXRlLnBsYXllci5oaXRGbGFzaFRpbWVyID4gMCkge1xuICAgICAgY29uc3QgYSA9IE1hdGgubWluKDAuMzIsIHN0YXRlLnBsYXllci5oaXRGbGFzaFRpbWVyICogMC45KTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSgyMzAsIDcyLCA5MiwgJHthLnRvRml4ZWQoMyl9KWA7XG4gICAgICBjdHguZmlsbFJlY3QoMCwgMCwgTE9HSUNBTF9XSURUSCwgTE9HSUNBTF9IRUlHSFQpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTa3lBbmRIb3Jpem9uKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBkaXN0YW5jZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc2t5R3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCAwLCBIT1JJWk9OX1kgKyA0MCk7XG4gICAgc2t5R3JhZC5hZGRDb2xvclN0b3AoMCwgJyM3NEM3RjAnKTtcbiAgICBza3lHcmFkLmFkZENvbG9yU3RvcCgwLjU1LCAnI0JDRTdGQScpO1xuICAgIHNreUdyYWQuYWRkQ29sb3JTdG9wKDEsICcjRkZGNEREJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHNreUdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIExPR0lDQUxfV0lEVEgsIEhPUklaT05fWSArIDQwKTtcblxuICAgIC8vIFNvZnQgc3VubGl0IGNsb3Vkc1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjcyKSc7XG4gICAgY29uc3QgZHJpZnQgPSAoZGlzdGFuY2UgKiAwLjYpICUgMTgwO1xuICAgIHRoaXMuZHJhd0Nsb3VkKGN0eCwgMTEwICsgKGRyaWZ0ICUgNjApLCAxMjUsIDQyKTtcbiAgICB0aGlzLmRyYXdDbG91ZChjdHgsIDM5NSAtIChkcmlmdCAlIDUwKSwgMTA4LCAzNik7XG4gICAgdGhpcy5kcmF3Q2xvdWQoY3R4LCAyNjUsIDE2NSwgMjgpO1xuXG4gICAgLy8gV2FybSBncm91bmQgYmFzZSBiZWxvdyBob3Jpem9uXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRjBERUM1JztcbiAgICBjdHguZmlsbFJlY3QoMCwgSE9SSVpPTl9ZLCBMT0dJQ0FMX1dJRFRILCBMT0dJQ0FMX0hFSUdIVCAtIEhPUklaT05fWSk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDbG91ZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgeDogbnVtYmVyLCB5OiBudW1iZXIsIHI6IG51bWJlcik6IHZvaWQge1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHksIHIgKiAwLjY1LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYyh4ICsgciAqIDAuNTUsIHkgLSByICogMC4xNSwgciAqIDAuNTUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKHggKyByICogMS4wNSwgeSArIHIgKiAwLjA1LCByICogMC40NSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoeCAtIHIgKiAwLjUsIHkgKyByICogMC4wOCwgciAqIDAuNDUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QXJjYWRlUm9vZkFuZFdhbGxzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBkaXN0YW5jZTogbnVtYmVyKTogdm9pZCB7XG4gICAgLy8gR2xhc3Mgc2t5bGlnaHQgYXJjaCByaWJzIHNjcm9sbGluZyBmcm9tIGhvcml6b25cbiAgICBjb25zdCByaWJTcGFjaW5nID0gNi4wO1xuICAgIGNvbnN0IG9mZnNldCA9IGRpc3RhbmNlICUgcmliU3BhY2luZztcblxuICAgIC8vIFRyYW5zbHVjZW50IGdsYXNzIGFyY2FkZSBjYW5vcHkgdGludFxuICAgIGNvbnN0IGNhbm9weUdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgSE9SSVpPTl9ZKTtcbiAgICBjYW5vcHlHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsIDI1MCwgMjQwLCAwLjM4KScpO1xuICAgIGNhbm9weUdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgMjQ0LCAyMjQsIDAuMTIpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGNhbm9weUdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIExPR0lDQUxfV0lEVEgsIEhPUklaT05fWSk7XG5cbiAgICBmb3IgKGxldCB6ID0gMzYgLSBvZmZzZXQ7IHogPj0gMC41OyB6IC09IHJpYlNwYWNpbmcpIHtcbiAgICAgIGNvbnN0IGxlZnQgPSBwcm9qZWN0Um9hZEVkZ2UoeiwgLTEsIDU2KTtcbiAgICAgIGNvbnN0IHJpZ2h0ID0gcHJvamVjdFJvYWRFZGdlKHosIDEsIDU2KTtcbiAgICAgIGNvbnN0IHNwYW4gPSByaWdodC54IC0gbGVmdC54O1xuICAgICAgY29uc3Qgd2FsbFRvcFkgPSBsZWZ0LnkgLSAyNTUgKiBsZWZ0LnNjYWxlO1xuICAgICAgY29uc3QgYXJjaFBlYWtZID0gd2FsbFRvcFkgLSAxMjAgKiBsZWZ0LnNjYWxlO1xuXG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDI0OCwgMjM2LCAwLjg1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS41LCA2ICogbGVmdC5zY2FsZSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGxlZnQueCwgd2FsbFRvcFkpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oTE9HSUNBTF9XSURUSCAqIDAuNSwgYXJjaFBlYWtZLCByaWdodC54LCB3YWxsVG9wWSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDEzMCwgMTAyLCA4NSwgMC4zNSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIuMiAqIGxlZnQuc2NhbGUpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhsZWZ0LngsIHdhbGxUb3BZICsgMyAqIGxlZnQuc2NhbGUpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oXG4gICAgICAgIExPR0lDQUxfV0lEVEggKiAwLjUsXG4gICAgICAgIGFyY2hQZWFrWSArIDMgKiBsZWZ0LnNjYWxlLFxuICAgICAgICByaWdodC54LFxuICAgICAgICB3YWxsVG9wWSArIDMgKiBsZWZ0LnNjYWxlXG4gICAgICApO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBTdWJ0bGUgdmVydGljYWwgcGlsbGFyIGhpbnRcbiAgICAgIGlmIChzcGFuID4gNjApIHtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTQ1LCAxMTQsIDk0LCAwLjI1KSc7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCA0ICogbGVmdC5zY2FsZSk7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhsZWZ0LngsIGxlZnQueSk7XG4gICAgICAgIGN0eC5saW5lVG8obGVmdC54LCB3YWxsVG9wWSk7XG4gICAgICAgIGN0eC5tb3ZlVG8ocmlnaHQueCwgcmlnaHQueSk7XG4gICAgICAgIGN0eC5saW5lVG8ocmlnaHQueCwgd2FsbFRvcFkpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGlsZWRSb2FkKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBkaXN0YW5jZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZmFyTGVmdCA9IHByb2plY3RSb2FkRWRnZSg0MCwgLTEsIDApO1xuICAgIGNvbnN0IGZhclJpZ2h0ID0gcHJvamVjdFJvYWRFZGdlKDQwLCAxLCAwKTtcbiAgICBjb25zdCBuZWFyTGVmdCA9IHByb2plY3RSb2FkRWRnZSgtMi41LCAtMSwgMCk7XG4gICAgY29uc3QgbmVhclJpZ2h0ID0gcHJvamVjdFJvYWRFZGdlKC0yLjUsIDEsIDApO1xuXG4gICAgLy8gU2lkZXdhbGtzXG4gICAgY29uc3QgZmFyU2lkZUwgPSBwcm9qZWN0Um9hZEVkZ2UoNDAsIC0xLCA4MCk7XG4gICAgY29uc3QgbmVhclNpZGVMID0gcHJvamVjdFJvYWRFZGdlKC0yLjUsIC0xLCA4MCk7XG4gICAgY29uc3QgZmFyU2lkZVIgPSBwcm9qZWN0Um9hZEVkZ2UoNDAsIDEsIDgwKTtcbiAgICBjb25zdCBuZWFyU2lkZVIgPSBwcm9qZWN0Um9hZEVkZ2UoLTIuNSwgMSwgODApO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRTdEMUI1JztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhmYXJTaWRlTC54LCBmYXJTaWRlTC55KTtcbiAgICBjdHgubGluZVRvKGZhckxlZnQueCwgZmFyTGVmdC55KTtcbiAgICBjdHgubGluZVRvKG5lYXJMZWZ0LngsIG5lYXJMZWZ0LnkpO1xuICAgIGN0eC5saW5lVG8obmVhclNpZGVMLngsIG5lYXJTaWRlTC55KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGZhclJpZ2h0LngsIGZhclJpZ2h0LnkpO1xuICAgIGN0eC5saW5lVG8oZmFyU2lkZVIueCwgZmFyU2lkZVIueSk7XG4gICAgY3R4LmxpbmVUbyhuZWFyU2lkZVIueCwgbmVhclNpZGVSLnkpO1xuICAgIGN0eC5saW5lVG8obmVhclJpZ2h0LngsIG5lYXJSaWdodC55KTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFJvYWQgYmFzZSBncmFkaWVudFxuICAgIGNvbnN0IHJvYWRHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIEhPUklaT05fWSwgMCwgTE9HSUNBTF9IRUlHSFQpO1xuICAgIHJvYWRHcmFkLmFkZENvbG9yU3RvcCgwLCAnI0Y3RTdEMCcpO1xuICAgIHJvYWRHcmFkLmFkZENvbG9yU3RvcCgwLjUsICcjRjNERkMzJyk7XG4gICAgcm9hZEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjRThDRUFFJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHJvYWRHcmFkO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGZhckxlZnQueCwgZmFyTGVmdC55KTtcbiAgICBjdHgubGluZVRvKGZhclJpZ2h0LngsIGZhclJpZ2h0LnkpO1xuICAgIGN0eC5saW5lVG8obmVhclJpZ2h0LngsIG5lYXJSaWdodC55KTtcbiAgICBjdHgubGluZVRvKG5lYXJMZWZ0LngsIG5lYXJMZWZ0LnkpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gQWx0ZXJuYXRpbmcgcGVyc3BlY3RpdmUgc3RvbmUvdGVycmF6em8gdGlsZSBiYW5kc1xuICAgIGNvbnN0IHRpbGVMZW4gPSAyLjA7XG4gICAgY29uc3QgYmFzZUlkeCA9IE1hdGguZmxvb3IoZGlzdGFuY2UgLyB0aWxlTGVuKTtcbiAgICBjb25zdCBmcmFjID0gZGlzdGFuY2UgLSBiYXNlSWR4ICogdGlsZUxlbjtcblxuICAgIGZvciAobGV0IGkgPSAxOTsgaSA+PSAtMjsgaS0tKSB7XG4gICAgICBjb25zdCB6RmFyID0gKGkgKyAxKSAqIHRpbGVMZW4gLSBmcmFjO1xuICAgICAgY29uc3Qgek5lYXIgPSBpICogdGlsZUxlbiAtIGZyYWM7XG4gICAgICBpZiAoekZhciA8IC0yLjIpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBpZHggPSBiYXNlSWR4ICsgaTtcbiAgICAgIGNvbnN0IGlzQWx0ID0gaWR4ICUgMiA9PT0gMDtcblxuICAgICAgY29uc3QgZmwgPSBwcm9qZWN0Um9hZEVkZ2UoekZhciwgLTEsIDApO1xuICAgICAgY29uc3QgZnIgPSBwcm9qZWN0Um9hZEVkZ2UoekZhciwgMSwgMCk7XG4gICAgICBjb25zdCBubCA9IHByb2plY3RSb2FkRWRnZShNYXRoLm1heCgtMi40LCB6TmVhciksIC0xLCAwKTtcbiAgICAgIGNvbnN0IG5yID0gcHJvamVjdFJvYWRFZGdlKE1hdGgubWF4KC0yLjQsIHpOZWFyKSwgMSwgMCk7XG5cbiAgICAgIGlmIChpc0FsdCkge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTAsIDI0MCwgMC40MiknO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oZmwueCwgZmwueSk7XG4gICAgICAgIGN0eC5saW5lVG8oZnIueCwgZnIueSk7XG4gICAgICAgIGN0eC5saW5lVG8obnIueCwgbnIueSk7XG4gICAgICAgIGN0eC5saW5lVG8obmwueCwgbmwueSk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cblxuICAgICAgLy8gSG9yaXpvbnRhbCB0aWxlIHNlYW1cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDE3NiwgMTM4LCAxMDIsIDAuMjUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAxLjggKiBmbC5zY2FsZSk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGZsLngsIGZsLnkpO1xuICAgICAgY3R4LmxpbmVUbyhmci54LCBmci55KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gU3VidGxlIGNoZWNrZXJib2FyZCBoaWdobGlnaHQgaW4gY2VudGVyIGxhbmVcbiAgICAgIGlmICghaXNBbHQpIHtcbiAgICAgICAgY29uc3QgY2ZsID0gcHJvamVjdFBvaW50KHpGYXIsIC0wLjUpO1xuICAgICAgICBjb25zdCBjZnIgPSBwcm9qZWN0UG9pbnQoekZhciwgMC41KTtcbiAgICAgICAgY29uc3QgY25sID0gcHJvamVjdFBvaW50KE1hdGgubWF4KC0yLjQsIHpOZWFyKSwgLTAuNSk7XG4gICAgICAgIGNvbnN0IGNuciA9IHByb2plY3RQb2ludChNYXRoLm1heCgtMi40LCB6TmVhciksIDAuNSk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI0NCwgMjI0LCAwLjI4KSc7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhjZmwueCwgY2ZsLnkpO1xuICAgICAgICBjdHgubGluZVRvKGNmci54LCBjZnIueSk7XG4gICAgICAgIGN0eC5saW5lVG8oY25yLngsIGNuci55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhjbmwueCwgY25sLnkpO1xuICAgICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gQ3VyYiBlZGdlcyAoc3RyYXdiZXJyeSAmIGNyZWFtIGFjY2VudCB0cmltKVxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjQzk5QTczJztcbiAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhmYXJMZWZ0LngsIGZhckxlZnQueSk7XG4gICAgY3R4LmxpbmVUbyhuZWFyTGVmdC54LCBuZWFyTGVmdC55KTtcbiAgICBjdHgubW92ZVRvKGZhclJpZ2h0LngsIGZhclJpZ2h0LnkpO1xuICAgIGN0eC5saW5lVG8obmVhclJpZ2h0LngsIG5lYXJSaWdodC55KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyAzLWxhbmUgZGl2aWRlcnMgKGJldHdlZW4gbGFuZSAtMS8wIGFuZCBsYW5lIDAvMSlcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIzMCwgNzIsIDkyLCAwLjM2KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LnNldExpbmVEYXNoKFsxNiwgMTRdKTtcbiAgICBjdHgubGluZURhc2hPZmZzZXQgPSAtKGRpc3RhbmNlICogNDQpICUgMzA7XG4gICAgZm9yIChjb25zdCBzZXAgb2YgWy0wLjUsIDAuNV0pIHtcbiAgICAgIGNvbnN0IHRvcCA9IHByb2plY3RQb2ludCgzNiwgc2VwKTtcbiAgICAgIGNvbnN0IGJvdCA9IHByb2plY3RQb2ludCgtMi4zLCBzZXApO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh0b3AueCwgdG9wLnkpO1xuICAgICAgY3R4LmxpbmVUbyhib3QueCwgYm90LnkpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RvcmVmcm9udHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGRpc3RhbmNlOiBudW1iZXIsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHNob3BTcGFjaW5nID0gOC4wO1xuICAgIGNvbnN0IHN0YXJ0SWR4ID0gTWF0aC5mbG9vcihkaXN0YW5jZSAvIHNob3BTcGFjaW5nKTtcbiAgICBjb25zdCBmcmFjID0gZGlzdGFuY2UgLSBzdGFydElkeCAqIHNob3BTcGFjaW5nO1xuXG4gICAgZm9yIChsZXQgaSA9IDU7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCB6RmFyID0gKGkgKyAxKSAqIHNob3BTcGFjaW5nIC0gZnJhYztcbiAgICAgIGNvbnN0IHpOZWFyID0gaSAqIHNob3BTcGFjaW5nIC0gZnJhYztcbiAgICAgIGlmICh6TmVhciA8IC0xLjUpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBpZHggPSBzdGFydElkeCArIGk7XG4gICAgICAvLyBEbyBub3QgZHJhdyByZWd1bGFyIHNob3BzIHBhc3QgdGhlIHBhdGlzc2VyaWUgZ29hbFxuICAgICAgY29uc3Qgd29ybGRQb3MgPSBpZHggKiBzaG9wU3BhY2luZztcbiAgICAgIGlmICh3b3JsZFBvcyA+IFRPVEFMX0RJU1RBTkNFIC0gNikgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGxlZnRTaG9wID0gU0hPUF9UWVBFU1tpZHggJSBTSE9QX1RZUEVTLmxlbmd0aF07XG4gICAgICBjb25zdCByaWdodFNob3AgPSBTSE9QX1RZUEVTWyhpZHggKyAxKSAlIFNIT1BfVFlQRVMubGVuZ3RoXTtcblxuICAgICAgdGhpcy5kcmF3U2luZ2xlU2hvcChjdHgsIHpGYXIsIE1hdGgubWF4KC0xLjIsIHpOZWFyKSwgLTEsIGxlZnRTaG9wLCBpZHgsIHRpbWUpO1xuICAgICAgdGhpcy5kcmF3U2luZ2xlU2hvcChjdHgsIHpGYXIsIE1hdGgubWF4KC0xLjIsIHpOZWFyKSwgMSwgcmlnaHRTaG9wLCBpZHggKyA3LCB0aW1lKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTaW5nbGVTaG9wKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHpGYXI6IG51bWJlcixcbiAgICB6TmVhcjogbnVtYmVyLFxuICAgIHNpZGU6IC0xIHwgMSxcbiAgICBzaG9wOiAodHlwZW9mIFNIT1BfVFlQRVMpW251bWJlcl0sXG4gICAgc2VlZDogbnVtYmVyLFxuICAgIHRpbWU6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBiYXNlRmFyID0gcHJvamVjdFJvYWRFZGdlKHpGYXIsIHNpZGUsIDI2KTtcbiAgICBjb25zdCBiYXNlTmVhciA9IHByb2plY3RSb2FkRWRnZSh6TmVhciwgc2lkZSwgMjYpO1xuICAgIGNvbnN0IG91dGVyRmFyID0gcHJvamVjdFJvYWRFZGdlKHpGYXIsIHNpZGUsIDE2NSk7XG4gICAgY29uc3Qgb3V0ZXJOZWFyID0gcHJvamVjdFJvYWRFZGdlKHpOZWFyLCBzaWRlLCAxNjUpO1xuXG4gICAgY29uc3QgaEZhciA9IDMxMCAqIGJhc2VGYXIuc2NhbGU7XG4gICAgY29uc3QgaE5lYXIgPSAzMTAgKiBiYXNlTmVhci5zY2FsZTtcblxuICAgIC8vIEJ1aWxkaW5nIGZhY2FkZSB3YWxsXG4gICAgY3R4LmZpbGxTdHlsZSA9IHNob3Aud2FsbDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyhiYXNlRmFyLngsIGJhc2VGYXIueSk7XG4gICAgY3R4LmxpbmVUbyhiYXNlTmVhci54LCBiYXNlTmVhci55KTtcbiAgICBjdHgubGluZVRvKGJhc2VOZWFyLngsIGJhc2VOZWFyLnkgLSBoTmVhcik7XG4gICAgY3R4LmxpbmVUbyhiYXNlRmFyLngsIGJhc2VGYXIueSAtIGhGYXIpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gQ29sb3JlZCB0b3Agcm9vZiBjb3JuaWNlIHRyaW1cbiAgICBjdHguZmlsbFN0eWxlID0gc2hvcC50cmltO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGJhc2VGYXIueCwgYmFzZUZhci55IC0gaEZhcik7XG4gICAgY3R4LmxpbmVUbyhiYXNlTmVhci54LCBiYXNlTmVhci55IC0gaE5lYXIpO1xuICAgIGN0eC5saW5lVG8oYmFzZU5lYXIueCwgYmFzZU5lYXIueSAtIGhOZWFyICogMC45MSk7XG4gICAgY3R4LmxpbmVUbyhiYXNlRmFyLngsIGJhc2VGYXIueSAtIGhGYXIgKiAwLjkxKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFNpZGUgZXh0ZW5zaW9uIHNvIG5vIGdhcHMgYXBwZWFyIGF0IHNjcmVlbiBlZGdlc1xuICAgIGN0eC5maWxsU3R5bGUgPSBzaG9wLndhbGw7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oYmFzZU5lYXIueCwgYmFzZU5lYXIueSk7XG4gICAgY3R4LmxpbmVUbyhvdXRlck5lYXIueCwgb3V0ZXJOZWFyLnkpO1xuICAgIGN0eC5saW5lVG8ob3V0ZXJOZWFyLngsIG91dGVyTmVhci55IC0gaE5lYXIpO1xuICAgIGN0eC5saW5lVG8oYmFzZU5lYXIueCwgYmFzZU5lYXIueSAtIGhOZWFyKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEZhY2FkZSBvdXRsaW5lXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoNzQsIDQzLCAyOSwgMC4yOCknO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogYmFzZU5lYXIuc2NhbGUpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKGJhc2VGYXIueCwgYmFzZUZhci55KTtcbiAgICBjdHgubGluZVRvKGJhc2VOZWFyLngsIGJhc2VOZWFyLnkpO1xuICAgIGN0eC5saW5lVG8oYmFzZU5lYXIueCwgYmFzZU5lYXIueSAtIGhOZWFyKTtcbiAgICBjdHgubGluZVRvKGJhc2VGYXIueCwgYmFzZUZhci55IC0gaEZhcik7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFdhcm0gc2hvcCB3aW5kb3dcbiAgICBjb25zdCB3aW5Cb3RGYXIgPSBiYXNlRmFyLnkgLSBoRmFyICogMC4xNDtcbiAgICBjb25zdCB3aW5Cb3ROZWFyID0gYmFzZU5lYXIueSAtIGhOZWFyICogMC4xNDtcbiAgICBjb25zdCB3aW5Ub3BGYXIgPSBiYXNlRmFyLnkgLSBoRmFyICogMC41NjtcbiAgICBjb25zdCB3aW5Ub3BOZWFyID0gYmFzZU5lYXIueSAtIGhOZWFyICogMC41NjtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjlFOCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oYmFzZUZhci54ICsgc2lkZSAqIDQgKiBiYXNlRmFyLnNjYWxlLCB3aW5Cb3RGYXIpO1xuICAgIGN0eC5saW5lVG8oYmFzZU5lYXIueCArIHNpZGUgKiA0ICogYmFzZU5lYXIuc2NhbGUsIHdpbkJvdE5lYXIpO1xuICAgIGN0eC5saW5lVG8oYmFzZU5lYXIueCArIHNpZGUgKiA0ICogYmFzZU5lYXIuc2NhbGUsIHdpblRvcE5lYXIpO1xuICAgIGN0eC5saW5lVG8oYmFzZUZhci54ICsgc2lkZSAqIDQgKiBiYXNlRmFyLnNjYWxlLCB3aW5Ub3BGYXIpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gU3RyaXBlZCBhd25pbmcganV0dGluZyBvdXQgc2xpZ2h0bHkgdG93YXJkIHRoZSBzaWRld2Fsa1xuICAgIGNvbnN0IGF3blRvcEZhclkgPSBiYXNlRmFyLnkgLSBoRmFyICogMC43MjtcbiAgICBjb25zdCBhd25Ub3BOZWFyWSA9IGJhc2VOZWFyLnkgLSBoTmVhciAqIDAuNzI7XG4gICAgY29uc3QgYXduQm90RmFyID0gcHJvamVjdFJvYWRFZGdlKHpGYXIsIHNpZGUsIC00KTtcbiAgICBjb25zdCBhd25Cb3ROZWFyID0gcHJvamVjdFJvYWRFZGdlKHpOZWFyLCBzaWRlLCAtNCk7XG4gICAgY29uc3QgYXduQm90RmFyWSA9IGF3bkJvdEZhci55IC0gaEZhciAqIDAuNTY7XG4gICAgY29uc3QgYXduQm90TmVhclkgPSBhd25Cb3ROZWFyLnkgLSBoTmVhciAqIDAuNTY7XG5cbiAgICBjb25zdCBzdHJpcGVzID0gNDtcbiAgICBmb3IgKGxldCBzID0gMDsgcyA8IHN0cmlwZXM7IHMrKykge1xuICAgICAgY29uc3QgdDAgPSBzIC8gc3RyaXBlcztcbiAgICAgIGNvbnN0IHQxID0gKHMgKyAxKSAvIHN0cmlwZXM7XG4gICAgICBjb25zdCB4VG9wMCA9IGJhc2VGYXIueCArIChiYXNlTmVhci54IC0gYmFzZUZhci54KSAqIHQwO1xuICAgICAgY29uc3QgeVRvcDAgPSBhd25Ub3BGYXJZICsgKGF3blRvcE5lYXJZIC0gYXduVG9wRmFyWSkgKiB0MDtcbiAgICAgIGNvbnN0IHhUb3AxID0gYmFzZUZhci54ICsgKGJhc2VOZWFyLnggLSBiYXNlRmFyLngpICogdDE7XG4gICAgICBjb25zdCB5VG9wMSA9IGF3blRvcEZhclkgKyAoYXduVG9wTmVhclkgLSBhd25Ub3BGYXJZKSAqIHQxO1xuICAgICAgY29uc3QgeEJvdDAgPSBhd25Cb3RGYXIueCArIChhd25Cb3ROZWFyLnggLSBhd25Cb3RGYXIueCkgKiB0MDtcbiAgICAgIGNvbnN0IHlCb3QwID0gYXduQm90RmFyWSArIChhd25Cb3ROZWFyWSAtIGF3bkJvdEZhclkpICogdDA7XG4gICAgICBjb25zdCB4Qm90MSA9IGF3bkJvdEZhci54ICsgKGF3bkJvdE5lYXIueCAtIGF3bkJvdEZhci54KSAqIHQxO1xuICAgICAgY29uc3QgeUJvdDEgPSBhd25Cb3RGYXJZICsgKGF3bkJvdE5lYXJZIC0gYXduQm90RmFyWSkgKiB0MTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IHMgJSAyID09PSAwID8gc2hvcC5hd25pbmdBIDogc2hvcC5hd25pbmdCO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyh4VG9wMCwgeVRvcDApO1xuICAgICAgY3R4LmxpbmVUbyh4VG9wMSwgeVRvcDEpO1xuICAgICAgY3R4LmxpbmVUbyh4Qm90MSwgeUJvdDEpO1xuICAgICAgY3R4LmxpbmVUbyh4Qm90MCwgeUJvdDApO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICAvLyBIYW5naW5nIHNob3Agc2lnbmJvYXJkXG4gICAgY29uc3Qgek1pZCA9ICh6RmFyICsgek5lYXIpICogMC41O1xuICAgIGlmICh6TWlkID4gMS4wICYmIHpNaWQgPCAyNikge1xuICAgICAgY29uc3Qgc2lnblB0ID0gcHJvamVjdFJvYWRFZGdlKHpNaWQsIHNpZGUsIDEyKTtcbiAgICAgIGNvbnN0IHMgPSBzaWduUHQuc2NhbGU7XG4gICAgICBjb25zdCBzaWduVyA9IDU0ICogcztcbiAgICAgIGNvbnN0IHNpZ25IID0gMzAgKiBzO1xuICAgICAgY29uc3Qgc2lnblggPSBzaWduUHQueCAtIChzaWRlID09PSAxID8gc2lnblcgKiAwLjI1IDogc2lnblcgKiAwLjc1KTtcbiAgICAgIGNvbnN0IHNpZ25ZID0gc2lnblB0LnkgLSAxOTAgKiBzO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gUEFMRVRURS52YW5pbGxhO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc2hvcC50cmltO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMyAqIHMpO1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBzaWduWCwgc2lnblksIHNpZ25XLCBzaWduSCwgNiAqIHMpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgaWYgKHMgPiAwLjIyKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLmNob2NvO1xuICAgICAgICBjdHguZm9udCA9IGA5MDAgJHtNYXRoLm1heCg4LCBNYXRoLnJvdW5kKDE0ICogcykpfXB4ICdWYXJlbGEgUm91bmQnLCAnTSBQTFVTIFJvdW5kZWQgMWMnLCAnSGlyYWdpbm8gTWFydSBHb3RoaWMgUHJvTicsIHNhbnMtc2VyaWZgO1xuICAgICAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgICAgY3R4LmZpbGxUZXh0KHNob3AubmFtZSwgc2lnblggKyBzaWduVyAqIDAuNSwgc2lnblkgKyBzaWduSCAqIDAuNTIpO1xuICAgICAgfVxuXG4gICAgICAvLyBGcmllbmRseSBzaWRld2FsayBzaG9wcGVyIC8gc2hvcGtlZXBlciBzYWZlbHkgb24gdGhlIHNpZGV3YWxrIChuZXZlciBvbiByb2FkISlcbiAgICAgIGlmIChzZWVkICUgMyA9PT0gMCAmJiB6TWlkID4gMS41ICYmIHpNaWQgPCAyMikge1xuICAgICAgICBjb25zdCBwZWRQdCA9IHByb2plY3RSb2FkRWRnZSh6TWlkLCBzaWRlLCAxNCk7XG4gICAgICAgIGNvbnN0IHBzID0gcGVkUHQuc2NhbGU7XG4gICAgICAgIGNvbnN0IGJvYiA9IE1hdGguc2luKHRpbWUgKiA0ICsgc2VlZCkgKiAyICogcHM7XG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC50cmFuc2xhdGUocGVkUHQueCwgcGVkUHQueSArIGJvYik7XG4gICAgICAgIC8vIEJvZHlcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHNob3AuYWNjZW50O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5lbGxpcHNlKDAsIC0yNCAqIHBzLCAxMSAqIHBzLCAxNiAqIHBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIC8vIEFwcm9uXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgICAgIGN0eC5maWxsUmVjdCgtNiAqIHBzLCAtMjUgKiBwcywgMTIgKiBwcywgMTQgKiBwcyk7XG4gICAgICAgIC8vIEhlYWRcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZFMEM4JztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKDAsIC00NSAqIHBzLCAxMCAqIHBzLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIC8vIEhhaXIgY2FwXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzVENDAzNyc7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYygwLCAtNDggKiBwcywgMTAgKiBwcywgTWF0aC5QSSwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0J1bnRpbmdGbGFncyhjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgZGlzdGFuY2U6IG51bWJlciwgdGltZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZmxhZ1NwYWNpbmcgPSA5LjA7XG4gICAgY29uc3Qgb2Zmc2V0ID0gZGlzdGFuY2UgJSBmbGFnU3BhY2luZztcbiAgICBjb25zdCBjb2xvcnMgPSBbUEFMRVRURS5zdHJhd2JlcnJ5LCBQQUxFVFRFLnZhbmlsbGEsIFBBTEVUVEUubWludCwgUEFMRVRURS5nb2xkTGlnaHRdO1xuXG4gICAgZm9yIChsZXQgeiA9IDM0IC0gb2Zmc2V0OyB6ID49IDIuMDsgeiAtPSBmbGFnU3BhY2luZykge1xuICAgICAgY29uc3QgbGVmdCA9IHByb2plY3RSb2FkRWRnZSh6LCAtMSwgMTgpO1xuICAgICAgY29uc3QgcmlnaHQgPSBwcm9qZWN0Um9hZEVkZ2UoeiwgMSwgMTgpO1xuICAgICAgY29uc3QgcyA9IGxlZnQuc2NhbGU7XG4gICAgICBjb25zdCB5QW5jaG9yID0gbGVmdC55IC0gMjE1ICogcztcbiAgICAgIGNvbnN0IHNhZyA9IDMwICogcyArIE1hdGguc2luKHRpbWUgKiAzICsgeikgKiAzICogcztcblxuICAgICAgLy8gUm9wZVxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTMwLCA5MCwgNjgsIDAuNTUpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGxlZnQueCwgeUFuY2hvcik7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhMT0dJQ0FMX1dJRFRIICogMC41LCB5QW5jaG9yICsgc2FnLCByaWdodC54LCB5QW5jaG9yKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gUGVubmFudCB0cmlhbmdsZXNcbiAgICAgIGNvbnN0IGNvdW50ID0gNztcbiAgICAgIGZvciAobGV0IGkgPSAxOyBpIDw9IGNvdW50OyBpKyspIHtcbiAgICAgICAgY29uc3QgdCA9IGkgLyAoY291bnQgKyAxKTtcbiAgICAgICAgY29uc3QgcHggPSBsZWZ0LnggKyAocmlnaHQueCAtIGxlZnQueCkgKiB0O1xuICAgICAgICBjb25zdCBweSA9IHlBbmNob3IgKyA0ICogdCAqICgxIC0gdCkgKiBzYWc7XG4gICAgICAgIGNvbnN0IHcgPSAxNiAqIHM7XG4gICAgICAgIGNvbnN0IGggPSAyMiAqIHM7XG4gICAgICAgIGNvbnN0IGZsdXR0ZXIgPSBNYXRoLnNpbih0aW1lICogNSArIGkgKyB6KSAqIDMgKiBzO1xuXG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBjb2xvcnNbaSAlIGNvbG9ycy5sZW5ndGhdO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8ocHggLSB3ICogMC41LCBweSk7XG4gICAgICAgIGN0eC5saW5lVG8ocHggKyB3ICogMC41LCBweSk7XG4gICAgICAgIGN0eC5saW5lVG8ocHggKyBmbHV0dGVyLCBweSArIGgpO1xuICAgICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGF0aXNzZXJpZUdvYWwoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGdvYWxaOiBudW1iZXIsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGxlZnQgPSBwcm9qZWN0Um9hZEVkZ2UoZ29hbFosIC0xLCAxNCk7XG4gICAgY29uc3QgcmlnaHQgPSBwcm9qZWN0Um9hZEVkZ2UoZ29hbFosIDEsIDE0KTtcbiAgICBjb25zdCBzID0gbGVmdC5zY2FsZTtcbiAgICBjb25zdCB3aWR0aCA9IHJpZ2h0LnggLSBsZWZ0Lng7XG4gICAgY29uc3QgYXJjaEggPSAyNjAgKiBzO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICAvLyBGaW5pc2ggcmliYm9uIGxpbmUgb24gcm9hZFxuICAgIGNvbnN0IHJvYWRMID0gcHJvamVjdFJvYWRFZGdlKGdvYWxaLCAtMSwgMCk7XG4gICAgY29uc3Qgcm9hZFIgPSBwcm9qZWN0Um9hZEVkZ2UoZ29hbFosIDEsIDApO1xuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLnN0cmF3YmVycnk7XG4gICAgY3R4LmZpbGxSZWN0KHJvYWRMLngsIHJvYWRMLnkgLSA2ICogcywgcm9hZFIueCAtIHJvYWRMLngsIDEyICogcyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IFBBTEVUVEUudmFuaWxsYTtcbiAgICBjb25zdCBjaGVja3MgPSAxMDtcbiAgICBjb25zdCBjdyA9IChyb2FkUi54IC0gcm9hZEwueCkgLyBjaGVja3M7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjaGVja3M7IGkgKz0gMikge1xuICAgICAgY3R4LmZpbGxSZWN0KHJvYWRMLnggKyBpICogY3csIHJvYWRMLnkgLSA2ICogcywgY3csIDYgKiBzKTtcbiAgICAgIGN0eC5maWxsUmVjdChyb2FkTC54ICsgKGkgKyAxKSAqIGN3LCByb2FkTC55LCBjdywgNiAqIHMpO1xuICAgIH1cblxuICAgIC8vIFBpbGxhcnNcbiAgICBjb25zdCBwaWxsYXJXID0gMjggKiBzO1xuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLnZhbmlsbGE7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5nb2xkO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjUsIDQgKiBzKTtcbiAgICBjdHguZmlsbFJlY3QobGVmdC54IC0gcGlsbGFyVyAqIDAuNSwgbGVmdC55IC0gYXJjaEgsIHBpbGxhclcsIGFyY2hIKTtcbiAgICBjdHguc3Ryb2tlUmVjdChsZWZ0LnggLSBwaWxsYXJXICogMC41LCBsZWZ0LnkgLSBhcmNoSCwgcGlsbGFyVywgYXJjaEgpO1xuICAgIGN0eC5maWxsUmVjdChyaWdodC54IC0gcGlsbGFyVyAqIDAuNSwgcmlnaHQueSAtIGFyY2hILCBwaWxsYXJXLCBhcmNoSCk7XG4gICAgY3R4LnN0cm9rZVJlY3QocmlnaHQueCAtIHBpbGxhclcgKiAwLjUsIHJpZ2h0LnkgLSBhcmNoSCwgcGlsbGFyVywgYXJjaEgpO1xuXG4gICAgLy8gVG9wIHBhdGlzc2VyaWUgc2lnbmJvYXJkXG4gICAgY29uc3QgYmFubmVySCA9IDc0ICogcztcbiAgICBjb25zdCBiYW5uZXJZID0gbGVmdC55IC0gYXJjaEggLSBiYW5uZXJIICogMC41O1xuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLnN0cmF3YmVycnk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBsZWZ0LnggLSAxMCAqIHMsIGJhbm5lclksIHdpZHRoICsgMjAgKiBzLCBiYW5uZXJILCAxNiAqIHMpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5nb2xkTGlnaHQ7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDIsIDUgKiBzKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBJbm5lciBjcmVhbSBwbGF0ZVxuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLnZhbmlsbGE7XG4gICAgdGhpcy5yb3VuZFJlY3QoXG4gICAgICBjdHgsXG4gICAgICBsZWZ0LnggKyA0ICogcyxcbiAgICAgIGJhbm5lclkgKyAxMCAqIHMsXG4gICAgICB3aWR0aCAtIDggKiBzLFxuICAgICAgYmFubmVySCAtIDIwICogcyxcbiAgICAgIDEwICogc1xuICAgICk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGlmIChzID4gMC4xNikge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IFBBTEVUVEUuc3RyYXdiZXJyeURhcms7XG4gICAgICBjdHguZm9udCA9IGA5MDAgJHtNYXRoLm1heCgxMCwgTWF0aC5yb3VuZCgyMSAqIHMpKX1weCAnTSBQTFVTIFJvdW5kZWQgMWMnLCAnSGlyYWdpbm8gTWFydSBHb3RoaWMgUHJvTicsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdcdTk2NTBcdTVCOUFcdTMwQzFcdTMwRTdcdTMwQjNcdTMwQjFcdTMwRkNcdTMwQUQgXHUzMEI0XHUzMEZDXHUzMEVCXHVGRjAxJywgTE9HSUNBTF9XSURUSCAqIDAuNSwgYmFubmVyWSArIGJhbm5lckggKiAwLjUyKTtcbiAgICB9XG5cbiAgICAvLyBHbG9zc3kgZGFyayBjaG9jb2xhdGUgd2hvbGUgY2FrZSBlbWJsZW0gY3Jvd25pbmcgdGhlIGdvYWwgYXJjaFxuICAgIGlmIChzID4gMC4xNCkge1xuICAgICAgdGhpcy5kcmF3Q2hvY29sYXRlV2hvbGVDYWtlRW1ibGVtKGN0eCwgTE9HSUNBTF9XSURUSCAqIDAuNSwgYmFubmVyWSAtIDQgKiBzLCBzICogMC44NSk7XG4gICAgfVxuXG4gICAgLy8gRmxvYXRpbmcgc3BhcmtsZSBzdGFyc1xuICAgIGNvbnN0IHNwYXJrbGVZID0gYmFubmVyWSAtIDEyICogcyArIE1hdGguc2luKHRpbWUgKiA2KSAqIDUgKiBzO1xuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLmdvbGRMaWdodDtcbiAgICB0aGlzLmRyYXdTdGFyKGN0eCwgbGVmdC54ICsgMjAgKiBzLCBzcGFya2xlWSwgMTAgKiBzKTtcbiAgICB0aGlzLmRyYXdTdGFyKGN0eCwgcmlnaHQueCAtIDIwICogcywgc3BhcmtsZVksIDEwICogcyk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0Nob2NvbGF0ZVdob2xlQ2FrZUVtYmxlbShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBjeDogbnVtYmVyLFxuICAgIGJhc2VZOiBudW1iZXIsXG4gICAgczogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShjeCwgYmFzZVkpO1xuXG4gICAgLy8gQ3JlYW0gJiBnb2xkIHBsYXRlXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGOEVDJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBQQUxFVFRFLmdvbGQ7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi42ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIDAsIDQ4ICogcywgMTIgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBEYXJrIGdsb3NzeSBjaG9jb2xhdGUgY2FrZSBjeWxpbmRlciBib2R5XG4gICAgY29uc3QgYm9keUdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoLTM0ICogcywgLTMyICogcywgMzQgKiBzLCAtNCAqIHMpO1xuICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzVBMkMxNicpO1xuICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLjQ1LCAnIzM4MTcwQScpO1xuICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzIyMEMwNCcpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBib2R5R3JhZDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzFFMEIwNCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIuMiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC0zNCAqIHMsIC0zMiAqIHMpO1xuICAgIGN0eC5saW5lVG8oLTM0ICogcywgLTYgKiBzKTtcbiAgICBjdHguZWxsaXBzZSgwLCAtNiAqIHMsIDM0ICogcywgMTAgKiBzLCAwLCBNYXRoLlBJLCAwLCB0cnVlKTtcbiAgICBjdHgubGluZVRvKDM0ICogcywgLTMyICogcyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQmFzZSBudXQgY3J1bmNoIHRyaW1cbiAgICBjdHguZmlsbFN0eWxlID0gJyNCODdCNDQnO1xuICAgIGZvciAobGV0IGkgPSAtNDsgaSA8PSA0OyBpKyspIHtcbiAgICAgIGNvbnN0IGEgPSAoaSAvIDQuNSkgKiAoTWF0aC5QSSAqIDAuNDIpO1xuICAgICAgY29uc3QgbnggPSBNYXRoLnNpbihhKSAqIDMxICogcztcbiAgICAgIGNvbnN0IG55ID0gLTYgKiBzICsgTWF0aC5jb3MoYSkgKiA4LjUgKiBzO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhueCwgbnksIDIuMiAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuXG4gICAgLy8gR2xvc3N5IHRvcCBjaG9jb2xhdGUgZ2xhemUgZWxsaXBzZVxuICAgIGNvbnN0IHRvcEdyYWQgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoLTEwICogcywgLTM2ICogcywgMyAqIHMsIDAsIC0zMiAqIHMsIDM2ICogcyk7XG4gICAgdG9wR3JhZC5hZGRDb2xvclN0b3AoMCwgJyM3ODQxMjUnKTtcbiAgICB0b3BHcmFkLmFkZENvbG9yU3RvcCgwLjU1LCAnIzQzMUQwRCcpO1xuICAgIHRvcEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMjYwRTA1Jyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHRvcEdyYWQ7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC0zMiAqIHMsIDM0ICogcywgMTEgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTcGVjdWxhciBnbGF6ZSBzaGluZSBvbiBzaWRlICYgdG9wXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI1NSwgMjMyLCAyMDYsIDAuMzQpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoLTE4ICogcywgLTIyICogcywgNC41ICogcywgMTEgKiBzLCAtMC4xLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoLTEzICogcywgLTM1ICogcywgMTAgKiBzLCAzICogcywgLTAuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBDaG9jb2xhdGUgcmliYm9uIGxvb3BzIG9uIHRvcFxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzZEMzkxRic7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMyQjExMDYnO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAxLjggKiBzKTtcbiAgICAvLyBMZWZ0IGxvb3BcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoLTExICogcywgLTQxICogcywgMTEgKiBzLCA2LjUgKiBzLCAtMC4zNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIC8vIFJpZ2h0IGxvb3BcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMTEgKiBzLCAtNDEgKiBzLCAxMSAqIHMsIDYuNSAqIHMsIDAuMzUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICAvLyBSaWJib24gaGlnaGxpZ2h0XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjIwLCAxNjUsIDEyMiwgMC42NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgwLjgsIDEuNiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKC0xMSAqIHMsIC00MiAqIHMsIDYgKiBzLCBNYXRoLlBJICogMS4xLCBNYXRoLlBJICogMS44NSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDExICogcywgLTQyICogcywgNiAqIHMsIE1hdGguUEkgKiAxLjE1LCBNYXRoLlBJICogMS45KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDZW50ZXIgYnJvbnplLWNob2NvbGF0ZSBwZWFybFxuICAgIGNvbnN0IHBlYXJsR3JhZCA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCgtMS41ICogcywgLTQxLjUgKiBzLCAxICogcywgMCwgLTQwICogcywgNS41ICogcyk7XG4gICAgcGVhcmxHcmFkLmFkZENvbG9yU3RvcCgwLCAnI0Y2Q0U5NScpO1xuICAgIHBlYXJsR3JhZC5hZGRDb2xvclN0b3AoMC41NSwgJyNCMDZFM0InKTtcbiAgICBwZWFybEdyYWQuYWRkQ29sb3JTdG9wKDEsICcjNTgyQzEzJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IHBlYXJsR3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAtNDAgKiBzLCA1ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBHb2xkIGxlYWYgZmxha2VzIG9uIHRvcCBnbGF6ZVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0Y5REY3Qic7XG4gICAgY3R4LmZpbGxSZWN0KDEwICogcywgLTMyICogcywgNC41ICogcywgMyAqIHMpO1xuICAgIGN0eC5maWxsUmVjdCgxNSAqIHMsIC0yOSAqIHMsIDMgKiBzLCAyLjUgKiBzKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkVGQTgnO1xuICAgIGN0eC5maWxsUmVjdCgtMjAgKiBzLCAtMzAgKiBzLCAzLjUgKiBzLCAyLjUgKiBzKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdPYnN0YWNsZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgb2JzOiBPYnN0YWNsZSwgdGltZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgcHQgPSBwcm9qZWN0UG9pbnQob2JzLnosIG9icy5sYW5lUG9zKTtcbiAgICBjb25zdCBzID0gcHQuc2NhbGU7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHB0LngsIHB0LnkpO1xuICAgIGlmIChvYnMuaGl0KSB7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjQ1O1xuICAgIH1cblxuICAgIHN3aXRjaCAob2JzLmtpbmQpIHtcbiAgICAgIGNhc2UgJ3B1ZGRsZSc6XG4gICAgICAgIHRoaXMuZHJhd1B1ZGRsZVNoYXBlKGN0eCwgcywgdGltZSArIG9icy5pZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnY3JhdGUnOlxuICAgICAgICB0aGlzLmRyYXdDcmF0ZVNoYXBlKGN0eCwgcyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnc2lnbic6XG4gICAgICAgIHRoaXMuZHJhd1RhbGxTaWduU2hhcGUoY3R4LCBzKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICBjYXNlICdjYXQnOlxuICAgICAgICB0aGlzLmRyYXdDYXRTaGFwZShjdHgsIHMsIG9icy5hbmltUGhhc2UsIG9icy55aWVsZGluZyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgY2FzZSAnZG9nJzpcbiAgICAgICAgdGhpcy5kcmF3RG9nU2hhcGUoY3R4LCBzLCBvYnMuYW5pbVBoYXNlLCBvYnMueWllbGRpbmcpO1xuICAgICAgICBicmVhaztcbiAgICAgIGNhc2UgJ3BpZ2Vvbic6IHtcbiAgICAgICAgY29uc3QgZGlyID0gTWF0aC5zaWduKG9icy5waWdlb25FbmRMYW5lIC0gb2JzLnBpZ2VvblN0YXJ0TGFuZSkgfHwgMTtcbiAgICAgICAgdGhpcy5kcmF3UGlnZW9uU2hhcGUoY3R4LCBzLCBvYnMuYW5pbVBoYXNlLCBkaXIsIG9icy55aWVsZGluZyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgICAgY2FzZSAnY3Jvdyc6IHtcbiAgICAgICAgY29uc3QgaXNXYW5kZXJpbmcgPSAhb2JzLnlpZWxkaW5nICYmICFvYnMuaGl0ICYmIG9icy56ID4gTEFORV9MT0NLX1ogKyAyLjA7XG4gICAgICAgIGNvbnN0IGRpciA9IGlzV2FuZGVyaW5nXG4gICAgICAgICAgPyBNYXRoLnNpZ24oXG4gICAgICAgICAgICAgIChvYnMudGFyZ2V0TGFuZSAtIG9icy5ob21lTGFuZSkgKiBNYXRoLnNpbihvYnMuYW5pbVBoYXNlICogMC4zNClcbiAgICAgICAgICAgIClcbiAgICAgICAgICA6IG9icy55aWVsZGluZ1xuICAgICAgICAgICAgPyBvYnMueWllbGREaXJcbiAgICAgICAgICAgIDogMDtcbiAgICAgICAgdGhpcy5kcmF3Q3Jvd1NoYXBlKGN0eCwgcywgb2JzLmFuaW1QaGFzZSwgZGlyLCBvYnMueiwgb2JzLnlpZWxkaW5nLCBvYnMuaGl0KTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBjYXNlICdvamlzYW4nOiB7XG4gICAgICAgIGNvbnN0IGxlYW4gPSBvYnMueWllbGRpbmcgPyBvYnMueWllbGREaXIgKiAwLjE2IDogKG9icy5sYW5lUG9zIC0gb2JzLmhvbWVMYW5lKSAqIDAuMjU7XG4gICAgICAgIHRoaXMuZHJhd09qaXNhblNoYXBlKGN0eCwgcywgb2JzLmFuaW1QaGFzZSwgbGVhbiwgb2JzLnlpZWxkaW5nKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG4gICAgICBjYXNlICdzb2JhX2Jpa2UnOlxuICAgICAgICB0aGlzLmRyYXdTb2JhQmlrZVNoYXBlKGN0eCwgcywgb2JzLmFuaW1QaGFzZSwgb2JzLnlpZWxkaW5nKTtcbiAgICAgICAgYnJlYWs7XG4gICAgfVxuXG4gICAgaWYgKG9icy55aWVsZGluZyAmJiBzID4gMC4yNCkge1xuICAgICAgY29uc3QgYmFkZ2VZID1cbiAgICAgICAgb2JzLmtpbmQgPT09ICdvamlzYW4nIHx8IG9icy5raW5kID09PSAnc29iYV9iaWtlJ1xuICAgICAgICAgID8gLTE3MiAqIHNcbiAgICAgICAgICA6IG9icy5raW5kID09PSAnY3JvdydcbiAgICAgICAgICAgID8gLTE1NCAqIHNcbiAgICAgICAgICAgIDogLTkyICogcztcbiAgICAgIHRoaXMuZHJhd1lpZWxkQmFkZ2UoY3R4LCAwLCBiYWRnZVksIHMpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdZaWVsZEJhZGdlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCB4OiBudW1iZXIsIHk6IG51bWJlciwgczogbnVtYmVyKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHgsIHkpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkRGNSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5O1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjIsIDIuNSAqIHMpO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgLTI4ICogcywgLTE1ICogcywgNTYgKiBzLCAyNiAqIHMsIDEwICogcyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5RGFyaztcbiAgICBjdHguZm9udCA9IGA5MDAgJHtNYXRoLm1heCg4LCBNYXRoLnJvdW5kKDEzICogcykpfXB4ICdWYXJlbGEgUm91bmQnLCAnTSBQTFVTIFJvdW5kZWQgMWMnLCBzYW5zLXNlcmlmYDtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCgnXHUzMDRBXHUzMDYzXHUzMDY4XHVGRjAxJywgMCwgLTEgKiBzKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UmVjb3ZlcnlNYXJrKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBtYXJrOiBSZWNvdmVyeU1hcmssIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHB0ID0gcHJvamVjdFBvaW50KG1hcmsueiwgbWFyay5sYW5lKTtcbiAgICBjb25zdCBzID0gcHQuc2NhbGU7XG4gICAgY29uc3QgcHVsc2UgPSAxICsgTWF0aC5zaW4odGltZSAqIDYgKyBtYXJrLnB1bHNlUGhhc2UpICogMC4wODtcbiAgICBjb25zdCBob3ZlciA9IE1hdGguc2luKHRpbWUgKiA0LjUgKyBtYXJrLmlkKSAqIDYgKiBzO1xuICAgIGNvbnN0IHIgPSAzNCAqIHMgKiBwdWxzZTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShwdC54LCBwdC55KTtcblxuICAgIC8vIEdyb3VuZCBnbG93IGVsbGlwc2VcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTIzLCAyMTEsIDE4MiwgMC4zNiknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAyICogcywgNDAgKiBzICogcHVsc2UsIDEyICogcyAqIHB1bHNlLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEZsb2F0aW5nIGNlbnRlclxuICAgIGNvbnN0IGN5ID0gLTQyICogcyArIGhvdmVyO1xuICAgIGN0eC50cmFuc2xhdGUoMCwgY3kpO1xuXG4gICAgLy8gT3V0ZXIgcmFkaWFudCBtaW50IGhhbG9cbiAgICBjb25zdCBhdXJhID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KDAsIDAsIHIgKiAwLjM1LCAwLCAwLCByICogMS43KTtcbiAgICBhdXJhLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxNjIsIDI1NSwgMjI0LCAwLjkyKScpO1xuICAgIGF1cmEuYWRkQ29sb3JTdG9wKDAuNTUsICdyZ2JhKDEyMywgMjExLCAxODIsIDAuNDUpJyk7XG4gICAgYXVyYS5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTIzLCAyMTEsIDE4MiwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gYXVyYTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCByICogMS43LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIE1haW4gbWludCBjaXJjbGUgYmFkZ2VcbiAgICBjdHguZmlsbFN0eWxlID0gJyM2REUwQjknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjRkZGRkZGJztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS41LCA0ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgMCwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gSW5uZXIgYnJpZ2h0IHJpbmdcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzJGOEY3MSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIuMiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIDAsIHIgKiAwLjg0LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3Jpc3AgXCJcdTI2QTFcdUZGMEJcIiBzeW1ib2xcbiAgICBpZiAocyA+IDAuMTYpIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzFENkI1Myc7XG4gICAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMyAqIHMpO1xuICAgICAgY3R4LmZvbnQgPSBgOTAwICR7TWF0aC5tYXgoMTAsIE1hdGgucm91bmQoMjQgKiBzKSl9cHggJ1ZhcmVsYSBSb3VuZCcsICdNIFBMVVMgUm91bmRlZCAxYycsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LnN0cm9rZVRleHQoJ1x1MjZBMVx1RkYwQicsIDAsIDEgKiBzKTtcbiAgICAgIGN0eC5maWxsVGV4dCgnXHUyNkExXHVGRjBCJywgMCwgMSAqIHMpO1xuICAgIH1cblxuICAgIC8vIE9yYml0aW5nIG1pbmkgc3BhcmtsZXNcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY5QzQnO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSB0aW1lICogMy4yICsgKGkgKiBNYXRoLlBJICogMikgLyAzO1xuICAgICAgY29uc3Qgc3ggPSBNYXRoLmNvcyhhbmcpICogciAqIDEuMTU7XG4gICAgICBjb25zdCBzeSA9IE1hdGguc2luKGFuZykgKiByICogMC44NTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoc3gsIHN5LCBNYXRoLm1heCgxLjIsIDMuMiAqIHMpLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDYXRTaGFwZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzOiBudW1iZXIsXG4gICAgYW5pbTogbnVtYmVyLFxuICAgIHlpZWxkaW5nOiBib29sZWFuXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG91dGxpbmUgPSAnIzRBMkIxRCc7XG4gICAgY29uc3QgYm9iID0gTWF0aC5hYnMoTWF0aC5zaW4oYW5pbSkpICogNSAqIHM7XG4gICAgY29uc3QgcGF3TCA9IE1hdGguc2luKGFuaW0pICogNyAqIHM7XG4gICAgY29uc3QgcGF3UiA9IC1wYXdMO1xuICAgIGNvbnN0IHRhaWxXYWcgPSBNYXRoLnNpbihhbmltICogMS4zKSAqIDEwICogcztcblxuICAgIC8vIEdyb3VuZCBzaGFkb3dcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNzQsIDQzLCAyOSwgMC4yNCknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAyICogcywgNDAgKiBzLCAxMSAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKDAsIC1ib2IpO1xuXG4gICAgLy8gQ3VybHkgdGFpbCBiZWhpbmRcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0YyOUY0Qic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDIsIDkgKiBzKTtcbiAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMjIgKiBzLCAtMjIgKiBzKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyg0MiAqIHMgKyB0YWlsV2FnLCAtMzggKiBzLCAzMiAqIHMgKyB0YWlsV2FnLCAtNTYgKiBzKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMi4yICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQW5pbWF0ZWQgd2Fsa2luZyBwYXdzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGN0VDJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjIsIDIuNCAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgtMTYgKiBzLCAtNiAqIHMgKyBNYXRoLm1pbigwLCBwYXdMKSwgOSAqIHMsIDcgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDE2ICogcywgLTYgKiBzICsgTWF0aC5taW4oMCwgcGF3UiksIDkgKiBzLCA3ICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUGx1bXAgdGFiYnkgYm9keVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0Y2QUU1Qic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC0yNCAqIHMsIDMwICogcywgMjEgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDcmVhbSBiZWxseSBwYXRjaFxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjZFOCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC0yMCAqIHMsIDE2ICogcywgMTMgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEN1dGUgcmVkIGJlbGwgY29sbGFyXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5O1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjUsIDQuNSAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC0xOCAqIHMsIC0zNiAqIHMpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKDAsIC0zMCAqIHMsIDE4ICogcywgLTM2ICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLmdvbGRMaWdodDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAxLjggKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAtMzIgKiBzLCA1ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUG9pbnR5IGNhdCBlYXJzXG4gICAgY29uc3QgZHJhd0VhciA9IChzaWRlOiAtMSB8IDEpID0+IHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0Y2QUU1Qic7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi40ICogcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHNpZGUgKiAxMCAqIHMsIC02OCAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhzaWRlICogMjggKiBzLCAtODQgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc2lkZSAqIDI3ICogcywgLTU0ICogcyk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZCNUMyJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc2lkZSAqIDE0ICogcywgLTY2ICogcyk7XG4gICAgICBjdHgubGluZVRvKHNpZGUgKiAyNCAqIHMsIC03NyAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhzaWRlICogMjMgKiBzLCAtNTggKiBzKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfTtcbiAgICBkcmF3RWFyKC0xKTtcbiAgICBkcmF3RWFyKDEpO1xuXG4gICAgLy8gQmlnIHJvdW5kIGNhdCBoZWFkXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRjZBRTVCJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjIsIDIuNiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAtNTQgKiBzLCAyOCAqIHMsIDIzICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gRm9yZWhlYWQgdGFiYnkgc3RyaXBlc1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjQzk3NTJCJztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMyAqIHMpO1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBmb3IgKGNvbnN0IHN4IG9mIFstNywgMCwgN10pIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc3ggKiBzLCAtNzQgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc3ggKiBzLCAtNjYgKiBzKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBCaWcgc2hpbnkgZXllc1xuICAgIGN0eC5maWxsU3R5bGUgPSBvdXRsaW5lO1xuICAgIGNvbnN0IGV5ZVIgPSAoeWllbGRpbmcgPyA1LjIgOiA0LjIpICogcztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtMTEgKiBzLCAtNTUgKiBzLCBleWVSLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYygxMSAqIHMsIC01NSAqIHMsIGV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTEyLjUgKiBzLCAtNTYuNSAqIHMsIDEuNiAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKDkuNSAqIHMsIC01Ni41ICogcywgMS42ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBQaW5rIG5vc2UgJiBcdTAzQzkgbW91dGhcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRjdFOTYnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIC00OSAqIHMsIDIuOCAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtNCAqIHMsIC00NiAqIHMsIDQgKiBzLCAwLCBNYXRoLlBJKTtcbiAgICBjdHguYXJjKDQgKiBzLCAtNDYgKiBzLCA0ICogcywgMCwgTWF0aC5QSSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gV2hpc2tlcnNcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMS44ICogcyk7XG4gICAgZm9yIChjb25zdCBzaWRlIG9mIFstMSwgMV0pIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc2lkZSAqIDE5ICogcywgLTUxICogcyk7XG4gICAgICBjdHgubGluZVRvKHNpZGUgKiAzNSAqIHMsIC01NCAqIHMpO1xuICAgICAgY3R4Lm1vdmVUbyhzaWRlICogMTkgKiBzLCAtNDcgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc2lkZSAqIDM1ICogcywgLTQ2ICogcyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0RvZ1NoYXBlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHM6IG51bWJlcixcbiAgICBhbmltOiBudW1iZXIsXG4gICAgeWllbGRpbmc6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgb3V0bGluZSA9ICcjNEEyQjFEJztcbiAgICBjb25zdCBib3VuY2UgPSBNYXRoLmFicyhNYXRoLnNpbihhbmltICogMS4xNSkpICogNyAqIHM7XG4gICAgY29uc3QgcGF3TCA9IE1hdGguc2luKGFuaW0gKiAxLjE1KSAqIDkgKiBzO1xuICAgIGNvbnN0IHBhd1IgPSAtcGF3TDtcbiAgICBjb25zdCB0YWlsV2FnID0gTWF0aC5zaW4oYW5pbSAqIDIuMikgKiA4ICogcztcblxuICAgIC8vIEdyb3VuZCBzaGFkb3dcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNzQsIDQzLCAyOSwgMC4yNSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAzICogcywgNDQgKiBzLCAxMiAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKDAsIC1ib3VuY2UpO1xuXG4gICAgLy8gQ3VybHkgU2hpYmEgdGFpbFxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0U2QTc1Qic7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjQgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygyOCAqIHMgKyB0YWlsV2FnICogMC40LCAtMzYgKiBzLCAxMiAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFRyb3R0aW5nIHBhd3NcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY5RjAnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgtMTggKiBzLCAtNyAqIHMgKyBNYXRoLm1pbigwLCBwYXdMKSwgMTAgKiBzLCA4ICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgxOCAqIHMsIC03ICogcyArIE1hdGgubWluKDAsIHBhd1IpLCAxMCAqIHMsIDggKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBGbHVmZnkgU2hpYmEgYm9keVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0U2QTc1Qic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC0yOCAqIHMsIDMyICogcywgMjMgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBGbHVmZnkgd2hpdGUgY2hlc3RcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY5RjAnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAtMjQgKiBzLCAxOSAqIHMsIDE2ICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBNaW50IGJhbmRhbmEgY29sbGFyXG4gICAgY3R4LmZpbGxTdHlsZSA9IFBBTEVUVEUubWludDtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjIsIDIuMiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC0yMiAqIHMsIC00MCAqIHMpO1xuICAgIGN0eC5saW5lVG8oMjIgKiBzLCAtNDAgKiBzKTtcbiAgICBjdHgubGluZVRvKDAsIC0yNSAqIHMpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFBlcmt5IHRyaWFuZ3VsYXIgZWFyc1xuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNFNkE3NUInO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhzaWRlICogMTIgKiBzLCAtNzIgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc2lkZSAqIDMxICogcywgLTg4ICogcyk7XG4gICAgICBjdHgubGluZVRvKHNpZGUgKiAzMCAqIHMsIC01OCAqIHMpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjRFNCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHNpZGUgKiAxNiAqIHMsIC03MCAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhzaWRlICogMjYgKiBzLCAtODEgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc2lkZSAqIDI1ICogcywgLTYyICogcyk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIC8vIFJvdW5kIGZsdWZmeSBTaGliYSBoZWFkXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRTZBNzVCJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgLTU4ICogcywgMzEgKiBzLCAyNSAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFdoaXRlIFNoaWJhIGNoZWVrICYgbXV6emxlIG1hc2tcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY5RjAnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAtNTAgKiBzLCAyNCAqIHMsIDE1ICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBDdXRlIGV5ZWJyb3dzIChtYXJvKVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjlGMCc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKC0xMSAqIHMsIC02OCAqIHMsIDUgKiBzLCAzICogcywgMC4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmVsbGlwc2UoMTEgKiBzLCAtNjggKiBzLCA1ICogcywgMyAqIHMsIC0wLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gRXllc1xuICAgIGN0eC5maWxsU3R5bGUgPSBvdXRsaW5lO1xuICAgIGNvbnN0IGV5ZVIgPSAoeWllbGRpbmcgPyA1LjIgOiA0LjIpICogcztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtMTIgKiBzLCAtNTkgKiBzLCBleWVSLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYygxMiAqIHMsIC01OSAqIHMsIGV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTEzLjUgKiBzLCAtNjAuNSAqIHMsIDEuNiAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKDEwLjUgKiBzLCAtNjAuNSAqIHMsIDEuNiAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gTm9zZSAmIGhhcHB5IHBpbmsgdG9uZ3VlXG4gICAgY3R4LmZpbGxTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC01MiAqIHMsIDUuNSAqIHMsIDQgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGN0U5Nic7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMS44ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC00MyAqIHMsIDUuNSAqIHMsIDYuNSAqIHMsIDAsIDAsIE1hdGguUEkpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BpZ2VvblNoYXBlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHM6IG51bWJlcixcbiAgICBhbmltOiBudW1iZXIsXG4gICAgZmxpZ2h0RGlyOiBudW1iZXIsXG4gICAgeWllbGRpbmc6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgb3V0bGluZSA9ICcjNEEyQjFEJztcbiAgICBjb25zdCBmbGFwID0gTWF0aC5zaW4oYW5pbSAqIDEuNDUpO1xuICAgIGNvbnN0IGhvdmVyWSA9IC0zNiAqIHMgKyBNYXRoLnNpbihhbmltICogMS40NSAtIDAuNSkgKiA4ICogcztcblxuICAgIC8vIEdyb3VuZCBzaGFkb3cgZGlyZWN0bHkgYmVuZWF0aCBsb3ctZmx5aW5nIHBpZ2VvblxuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3NCwgNDMsIDI5LCAwLjIyKSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIDIgKiBzLCAzMiAqIHMsIDguNSAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKDAsIGhvdmVyWSk7XG4gICAgY3R4LnJvdGF0ZShmbGlnaHREaXIgKiAwLjE0KTtcblxuICAgIC8vIEZsYXBwaW5nIHdoaXRlL2xpZ2h0LWdyYXkgd2luZ3Mgd2l0aCBjbGFzc2ljIHNsYXRlLWdyYXkgcGlnZW9uIHdpbmcgYmFyc1xuICAgIGNvbnN0IHdpbmdUaXBZID0gLTEyICogcyAtIGZsYXAgKiAyNSAqIHM7XG4gICAgZm9yIChjb25zdCBzaWRlIG9mIFstMSwgMV0pIHtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0U0RTlGMCc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi40ICogcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHNpZGUgKiAxNCAqIHMsIC00ICogcyk7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhzaWRlICogMzcgKiBzLCB3aW5nVGlwWSAtIDEyICogcywgc2lkZSAqIDU0ICogcywgd2luZ1RpcFkpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oc2lkZSAqIDQwICogcywgd2luZ1RpcFkgKyAxOSAqIHMsIHNpZGUgKiAxNCAqIHMsIDggKiBzKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIERvdWJsZSBwaWdlb24gd2luZ2JhciBhY2NlbnRcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjN0M4Nzk4JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyLjYgKiBzKTtcbiAgICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc2lkZSAqIDI0ICogcywgd2luZ1RpcFkgKiAwLjQ1ICsgMSAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhzaWRlICogNDIgKiBzLCB3aW5nVGlwWSAqIDAuNzggKyA0ICogcyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gUGx1bXAgd2hpdGUgdG8gbGlnaHQtZ3JheSByb3VuZCBwaWdlb24gYm9keVxuICAgIGNvbnN0IGJvZHlHcmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KC00ICogcywgLTYgKiBzLCA0ICogcywgMCwgMiAqIHMsIDI4ICogcyk7XG4gICAgYm9keUdyYWQuYWRkQ29sb3JTdG9wKDAsICcjRkZGRkZGJyk7XG4gICAgYm9keUdyYWQuYWRkQ29sb3JTdG9wKDAuNjUsICcjRUNFRkY0Jyk7XG4gICAgYm9keUdyYWQuYWRkQ29sb3JTdG9wKDEsICcjQ0ZENkUwJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJvZHlHcmFkO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi41ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIDEgKiBzLCAyNiAqIHMsIDIxICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU29mdCB3aGl0ZSBsb3dlciBjaGVzdC9iZWxseVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIDggKiBzLCAxNyAqIHMsIDExICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBHbG9zc3kgaXJpZGVzY2VudCBwaWdlb24gbmVjayBzaGVlbiAodGVhbC1lbWVyYWxkIHRvIHZpb2xldC1wdXJwbGUgc2hpbW1lcilcbiAgICBjb25zdCBuZWNrR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgtMTYgKiBzLCAtNCAqIHMsIDE2ICogcywgLTQgKiBzKTtcbiAgICBuZWNrR3JhZC5hZGRDb2xvclN0b3AoMCwgJyMzQkI4OUInKTtcbiAgICBuZWNrR3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzVBQzdENCcpO1xuICAgIG5lY2tHcmFkLmFkZENvbG9yU3RvcCgxLCAnIzlFNkREMScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBuZWNrR3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgLTQgKiBzLCAxNyAqIHMsIDcuNSAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gU3VidGxlIHdoaXRlIGdsb3NzIGhpZ2hsaWdodCBvbiBpcmlkZXNjZW50IG5lY2tcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjc4KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIuMiAqIHMpO1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAtNCAqIHMsIDEyICogcywgTWF0aC5QSSAqIDEuMTUsIE1hdGguUEkgKiAxLjg1KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBSb3VuZCB3aGl0ZS9wYWxlLWdyYXkgaGVhZFxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0Y3RjlGQyc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjQgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgLTE0ICogcywgMTUuNSAqIHMsIDEzICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gRXllcyAod2FybSBhbWJlci1yaW5nZWQgZGFyayBleWVzKVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0YwOUEzRSc7XG4gICAgY29uc3Qgb3V0ZXJFeWVSID0gKHlpZWxkaW5nID8gNS4yIDogNC4yKSAqIHM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTggKiBzLCAtMTUgKiBzLCBvdXRlckV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKDggKiBzLCAtMTUgKiBzLCBvdXRlckV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9IG91dGxpbmU7XG4gICAgY29uc3QgZXllUiA9ICh5aWVsZGluZyA/IDMuNSA6IDIuNykgKiBzO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKC04ICogcywgLTE1ICogcywgZXllUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoOCAqIHMsIC0xNSAqIHMsIGV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGRkZGJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtOSAqIHMsIC0xNi4yICogcywgMS4yICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoNyAqIHMsIC0xNi4yICogcywgMS4yICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBTbWFsbCBwaWdlb24gYmVhayB3aXRoIHdoaXRlIGNlcmUgYXQgYmFzZVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIC0xMiAqIHMsIDQuNSAqIHMsIDIuNCAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOEM4NDdFJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAxLjggKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtNC41ICogcywgLTExLjUgKiBzKTtcbiAgICBjdHgubGluZVRvKDQuNSAqIHMsIC0xMS41ICogcyk7XG4gICAgY3R4LmxpbmVUbygwLCAtNC41ICogcyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gVHVja2VkIHBpbmtpc2ggZmVldFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjRTA2RDdBJztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMi4yICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oLTYgKiBzLCAxOSAqIHMpO1xuICAgIGN0eC5saW5lVG8oLTggKiBzLCAyMyAqIHMpO1xuICAgIGN0eC5tb3ZlVG8oNiAqIHMsIDE5ICogcyk7XG4gICAgY3R4LmxpbmVUbyg4ICogcywgMjMgKiBzKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q3Jvd1NoYXBlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHM6IG51bWJlcixcbiAgICBhbmltOiBudW1iZXIsXG4gICAgbW92ZURpcjogbnVtYmVyLFxuICAgIHo6IG51bWJlcixcbiAgICB5aWVsZGluZzogYm9vbGVhbixcbiAgICBoaXQ6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgb3V0bGluZSA9ICcjMEQxMjFGJztcbiAgICBjb25zdCBmbGFwID0gTWF0aC5zaW4oYW5pbSAqIDEuMzUpO1xuICAgIC8vIEZsaWVzIGF0IFNhdG9taSdzIGhlYWQgaGVpZ2h0ICh+IC0xMDIqcykgc28gaXQgY2Fubm90IGJlIGp1bXBlZCBvdmVyIVxuICAgIGNvbnN0IGhvdmVyWSA9IC0xMDIgKiBzICsgTWF0aC5zaW4oYW5pbSAqIDEuMzUgLSAwLjQpICogNyAqIHM7XG5cbiAgICAvLyBEaXN0aW5jdCBncm91bmQgc2hhZG93IGRpcmVjdGx5IGJlbmVhdGggdGhlIGNyb3cgc28gaXRzIGxhbmUgcG9zaXRpb24gaXMgYWx3YXlzIGNsZWFyXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI4LCAzMCwgNDYsIDAuMzQpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgMiAqIHMsIDM4ICogcywgMTAuNSAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI1NSwgMjQ4LCAyMzYsIDAuNDUpJztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMS42ICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3Jvdy1zcGVjaWZpYyBzbWFsbCBcIlx1MjE5NFwiIGluZGljYXRvciB3aGlsZSB3YW5kZXJpbmcgYmV0d2VlbiBsYW5lcyAoZmFkZXMgY2xlYW5seSBvbmNlIGxhbmUgbG9ja3MpXG4gICAgY29uc3QgbG9ja1ogPSBMQU5FX0xPQ0tfWiArIDIuMDtcbiAgICBpZiAoIXlpZWxkaW5nICYmICFoaXQgJiYgcyA+IDAuMTYgJiYgeiA+IGxvY2taIC0gMS4yKSB7XG4gICAgICBjb25zdCBmYWRlID0geiA+PSBsb2NrWiA/IDEgOiBNYXRoLm1heCgwLCAoeiAtIChsb2NrWiAtIDEuMikpIC8gMS4yKTtcbiAgICAgIGNvbnN0IHN3YXlYID0gTWF0aC5zaW4oYW5pbSAqIDAuOSkgKiBNYXRoLm1heCgyLCA0ICogcyk7XG4gICAgICBjb25zdCBwaWxsVyA9IE1hdGgubWF4KDI4LCA0MiAqIHMpO1xuICAgICAgY29uc3QgcGlsbEggPSBNYXRoLm1heCgxNiwgMjIgKiBzKTtcbiAgICAgIGNvbnN0IGJhZGdlWSA9IGhvdmVyWSAtIE1hdGgubWF4KDI0LCA0MiAqIHMpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSAqPSBmYWRlO1xuICAgICAgY3R4LnRyYW5zbGF0ZShzd2F5WCwgYmFkZ2VZKTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGOEVDJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMUUyQTQ3JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjYsIDIuMiAqIHMpO1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtcGlsbFcgKiAwLjUsIC1waWxsSCAqIDAuNSwgcGlsbFcsIHBpbGxILCBwaWxsSCAqIDAuNDgpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gQ3Jpc3AgZHJhd24gXCJcdTIxOTRcIiBkb3VibGUtYXJyb3cgc28gaXQgc3RheXMgc2hhcnAgYXQgZXZlcnkgcGVyc3BlY3RpdmUgZGlzdGFuY2VcbiAgICAgIGNvbnN0IGF3ID0gcGlsbFcgKiAwLjMzO1xuICAgICAgY29uc3QgYWggPSBwaWxsSCAqIDAuMjU7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0M4MzI0Nyc7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNDODMyNDcnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuOCwgMi42ICogcyk7XG4gICAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgICBjdHgubGluZUpvaW4gPSAncm91bmQnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygtYXcgKyBhaCAqIDAuNiwgMCk7XG4gICAgICBjdHgubGluZVRvKGF3IC0gYWggKiAwLjYsIDApO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBMZWZ0IGFycm93aGVhZFxuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygtYXcsIDApO1xuICAgICAgY3R4LmxpbmVUbygtYXcgKyBhaCAqIDEuMTUsIC1haCk7XG4gICAgICBjdHgubGluZVRvKC1hdyArIGFoICogMS4xNSwgYWgpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gUmlnaHQgYXJyb3doZWFkXG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGF3LCAwKTtcbiAgICAgIGN0eC5saW5lVG8oYXcgLSBhaCAqIDEuMTUsIC1haCk7XG4gICAgICBjdHgubGluZVRvKGF3IC0gYWggKiAxLjE1LCBhaCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoMCwgaG92ZXJZKTtcbiAgICBjdHgucm90YXRlKG1vdmVEaXIgKiAwLjEyKTtcblxuICAgIC8vIFdpZGUgYmxhY2sgdG8gZGFyay1uYXZ5IGZsYXBwaW5nIGNyb3cgd2luZ3Mgd2l0aCBzaGFycCBmZWF0aGVyIHRpcHNcbiAgICBjb25zdCB3aW5nVGlwWSA9IC0xNiAqIHMgLSBmbGFwICogMjggKiBzO1xuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCB3aW5nR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAtMTAgKiBzLCBzaWRlICogNjIgKiBzLCB3aW5nVGlwWSk7XG4gICAgICB3aW5nR3JhZC5hZGRDb2xvclN0b3AoMCwgJyMxNDE5MjYnKTtcbiAgICAgIHdpbmdHcmFkLmFkZENvbG9yU3RvcCgwLjU1LCAnIzFGMkI0NycpO1xuICAgICAgd2luZ0dyYWQuYWRkQ29sb3JTdG9wKDEsICcjMTExNjI0Jyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gd2luZ0dyYWQ7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMywgMi42ICogcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHNpZGUgKiAxMiAqIHMsIC02ICogcyk7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhzaWRlICogNDAgKiBzLCB3aW5nVGlwWSAtIDE0ICogcywgc2lkZSAqIDY0ICogcywgd2luZ1RpcFkgLSAyICogcyk7XG4gICAgICBjdHgubGluZVRvKHNpZGUgKiA1NCAqIHMsIHdpbmdUaXBZICsgMTAgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oc2lkZSAqIDU4ICogcywgd2luZ1RpcFkgKyAxNiAqIHMpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oc2lkZSAqIDM4ICogcywgd2luZ1RpcFkgKyAyNCAqIHMsIHNpZGUgKiAxMiAqIHMsIDEwICogcyk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBEYXJrLW5hdnkgZ2xvc3N5IHdpbmcgaGlnaGxpZ2h0XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzNCNTA4MCc7XG4gICAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMi4yICogcyk7XG4gICAgICBjdHgubGluZUNhcCA9ICdyb3VuZCc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHNpZGUgKiAxOCAqIHMsIC0yICogcyk7XG4gICAgICBjdHgucXVhZHJhdGljQ3VydmVUbyhzaWRlICogMzYgKiBzLCB3aW5nVGlwWSAqIDAuNjUgLSAyICogcywgc2lkZSAqIDUyICogcywgd2luZ1RpcFkgKyAyICogcyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gRGFyayBmYW4gdGFpbCBiZWhpbmQgYm9keVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzE1MUIyQSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjIgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMTAgKiBzLCAxNCAqIHMpO1xuICAgIGN0eC5saW5lVG8oLTE1ICogcywgMjcgKiBzKTtcbiAgICBjdHgubGluZVRvKDAsIDI0ICogcyk7XG4gICAgY3R4LmxpbmVUbygxNSAqIHMsIDI3ICogcyk7XG4gICAgY3R4LmxpbmVUbygxMCAqIHMsIDE0ICogcyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU2xlZWsgYmxhY2stbmF2eSBjcm93IGJvZHlcbiAgICBjb25zdCBib2R5R3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAtMjQgKiBzLCAwLCAyMiAqIHMpO1xuICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzI4MzY1NycpO1xuICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLjUsICcjMTkyMDMzJyk7XG4gICAgYm9keUdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMTAxNTIyJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGJvZHlHcmFkO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMywgMi42ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDAsIDIgKiBzLCAyMiAqIHMsIDIwICogcywgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQ3JvdyBoZWFkXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMUIyMzM4JztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgLTE0ICogcywgMTYuNSAqIHMsIDE0LjUgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTdWJ0bGUgbmF2eSBjcm93biBzaGVlblxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNDA1NjhBJztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMi4yICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgLTE2ICogcywgMTEgKiBzLCBNYXRoLlBJICogMS4yLCBNYXRoLlBJICogMS44KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTaGFycCBicmlnaHQgZXllcyBzbyBleHByZXNzaW9uIHJlYWRzIGNyaXNwbHkgYWdhaW5zdCBibGFjayBwbHVtYWdlXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGM0M0JztcbiAgICBjb25zdCBzY2xlcmFSID0gKHlpZWxkaW5nID8gNS4yIDogNC4yKSAqIHM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTggKiBzLCAtMTUgKiBzLCBzY2xlcmFSLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYyg4ICogcywgLTE1ICogcywgc2NsZXJhUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gb3V0bGluZTtcbiAgICBjb25zdCBwdXBpbFIgPSAoeWllbGRpbmcgPyAyLjYgOiAyLjMpICogcztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtOCAqIHMsIC0xNSAqIHMsIHB1cGlsUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoOCAqIHMsIC0xNSAqIHMsIHB1cGlsUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBNaXNjaGlldm91cyBhbmdsZWQgYnJvdyBsaW5lcyAoZXhjZXB0IHdoZW4gc3RhcnRsZWQveWllbGRpbmcpXG4gICAgaWYgKCF5aWVsZGluZykge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjIsIDIuNCAqIHMpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygtMTMgKiBzLCAtMjAgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oLTQgKiBzLCAtMTggKiBzKTtcbiAgICAgIGN0eC5tb3ZlVG8oMTMgKiBzLCAtMjAgKiBzKTtcbiAgICAgIGN0eC5saW5lVG8oNCAqIHMsIC0xOCAqIHMpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIFRoaWNrLCBwcm9taW5lbnQgY3JvdyBiZWFrIVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzRCNTU2OCc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjQgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtOC41ICogcywgLTExLjUgKiBzKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbygwLCAtMTQuNSAqIHMsIDguNSAqIHMsIC0xMS41ICogcyk7XG4gICAgY3R4LmxpbmVUbyg1ICogcywgLTEgKiBzKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbygwLCA0LjUgKiBzLCAtNSAqIHMsIC0xICogcyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gQmVhayB0b3AgcmlkZ2UgaGlnaGxpZ2h0XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyM4NDkxQUInO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMCwgLTExLjUgKiBzKTtcbiAgICBjdHgubGluZVRvKDAsIDEgKiBzKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3T2ppc2FuU2hhcGUoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgczogbnVtYmVyLFxuICAgIGFuaW06IG51bWJlcixcbiAgICBsZWFuOiBudW1iZXIsXG4gICAgeWllbGRpbmc6IGJvb2xlYW5cbiAgKTogdm9pZCB7XG4gICAgY29uc3Qgb3V0bGluZSA9ICcjNEEyQjFEJztcbiAgICBjb25zdCBzdHJpZGUgPSBNYXRoLnNpbihhbmltKTtcbiAgICBjb25zdCBib2IgPSBNYXRoLmFicyhzdHJpZGUpICogNCAqIHM7XG5cbiAgICAvLyBHcm91bmQgc2hhZG93XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDc0LCA0MywgMjksIDAuMjgpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgMyAqIHMsIDQ0ICogcywgMTIgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSgwLCAtYm9iKTtcbiAgICBjdHgucm90YXRlKGxlYW4pO1xuXG4gICAgLy8gV2Fsa2luZyBsZWdzIChzbGFja3MgKyBicm93biBzaG9lcylcbiAgICBjb25zdCBkcmF3TGVnID0gKHg6IG51bWJlciwgc3dpbmc6IG51bWJlcikgPT4ge1xuICAgICAgY29uc3QgbGlmdCA9IE1hdGgubWF4KDAsIHN3aW5nKSAqIDEwICogcztcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzVCNTU1MCc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi41ICogcyk7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHggLSA5ICogcywgLTQ0ICogcyAtIGxpZnQsIDE4ICogcywgMzggKiBzLCA2ICogcyk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM2RTQ1MzInO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoeCwgLTQgKiBzIC0gbGlmdCwgMTEgKiBzLCA2LjUgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH07XG4gICAgZHJhd0xlZygtMTQgKiBzLCBzdHJpZGUpO1xuICAgIGRyYXdMZWcoMTQgKiBzLCAtc3RyaWRlKTtcblxuICAgIC8vIExlZnQgYXJtIHN3aW5naW5nICsgcmlnaHQgYXJtIGhvbGRpbmcgcGFwZXIgZ3JvY2VyeSBiYWcgd2l0aCBncmVlbiBvbmlvbiFcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY2RTMnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi41ICogcyk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKC0zMCAqIHMsIC05NCAqIHMpO1xuICAgIGN0eC5yb3RhdGUoMC4yICsgc3RyaWRlICogMC4yNSk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtNyAqIHMsIDAsIDE0ICogcywgMzYgKiBzLCA2ICogcyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LnJlc3RvcmUoKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSgzMCAqIHMsIC05NCAqIHMpO1xuICAgIGN0eC5yb3RhdGUoLTAuMTggLSBzdHJpZGUgKiAwLjE1KTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC03ICogcywgMCwgMTQgKiBzLCAzNCAqIHMsIDYgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICAvLyBHcm9jZXJ5IGJhZyB3aXRoIGxlZWsgKG5lZ2kpXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNzlCRDY1JztcbiAgICBjdHguZmlsbFJlY3QoMSAqIHMsIDE2ICogcywgNiAqIHMsIDIwICogcyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRDRBMzczJztcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC0xMCAqIHMsIDI4ICogcywgMjQgKiBzLCAyOCAqIHMsIDQgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gVG9yc28gKGNyZWFtIHNoaXJ0ICsgY296eSBicm93biBjYXJkaWdhbiB2ZXN0KVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjZFMyc7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtMjkgKiBzLCAtMTAyICogcywgNTggKiBzLCA2MCAqIHMsIDE2ICogcyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHguZmlsbFN0eWxlID0gJyM4QTYyNEEnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC0yOCAqIHMsIC05OCAqIHMpO1xuICAgIGN0eC5saW5lVG8oLTggKiBzLCAtOTggKiBzKTtcbiAgICBjdHgubGluZVRvKDAsIC03NiAqIHMpO1xuICAgIGN0eC5saW5lVG8oOCAqIHMsIC05OCAqIHMpO1xuICAgIGN0eC5saW5lVG8oMjggKiBzLCAtOTggKiBzKTtcbiAgICBjdHgubGluZVRvKDI4ICogcywgLTQ2ICogcyk7XG4gICAgY3R4LmxpbmVUbygtMjggKiBzLCAtNDYgKiBzKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBXYXJtIGNoZWVyZnVsIGhlYWRcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkRDQzInO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIC0xMjQgKiBzLCAyNSAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEN1dGUgc2lkZSBoYWlyIHR1ZnRzIChmcmllbmRseSBvamlzYW4pXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNkU2NjYwJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygtMjIgKiBzLCAtMTI4ICogcywgOCAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKDIyICogcywgLTEyOCAqIHMsIDggKiBzLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBSb3VuZCBnbGFzc2VzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjIgKiBzKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC41NSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKC05ICogcywgLTEyNCAqIHMsIDcuNSAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyg5ICogcywgLTEyNCAqIHMsIDcuNSAqIHMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMS41ICogcywgLTEyNCAqIHMpO1xuICAgIGN0eC5saW5lVG8oMS41ICogcywgLTEyNCAqIHMpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEV5ZXMgaW5zaWRlIGdsYXNzZXNcbiAgICBjdHguZmlsbFN0eWxlID0gb3V0bGluZTtcbiAgICBjb25zdCBleWVSID0gKHlpZWxkaW5nID8gMy4yIDogMi41KSAqIHM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTkgKiBzLCAtMTI0ICogcywgZXllUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoOSAqIHMsIC0xMjQgKiBzLCBleWVSLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEZyaWVuZGx5IG11c3RhY2hlICYgc21pbGVcbiAgICBjdHguZmlsbFN0eWxlID0gJyM2RTY2NjAnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgtNiAqIHMsIC0xMTIgKiBzLCA3ICogcywgMy4yICogcywgLTAuMTUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZWxsaXBzZSg2ICogcywgLTExMiAqIHMsIDcgKiBzLCAzLjIgKiBzLCAwLjE1LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFJvc3kgY2hlZWtzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDIzMCwgNzIsIDkyLCAwLjM1KSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTE2ICogcywgLTExNiAqIHMsIDQgKiBzLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYygxNiAqIHMsIC0xMTYgKiBzLCA0ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U29iYUJpa2VTaGFwZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzOiBudW1iZXIsXG4gICAgYW5pbTogbnVtYmVyLFxuICAgIHlpZWxkaW5nOiBib29sZWFuXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IG91dGxpbmUgPSAnIzRBMkIxRCc7XG4gICAgY29uc3QgcGVkYWwgPSBNYXRoLnNpbihhbmltKTtcbiAgICBjb25zdCByYXR0bGUgPSBNYXRoLnNpbihhbmltICogMikgKiAxLjUgKiBzO1xuXG4gICAgLy8gR3JvdW5kIHNoYWRvd1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSg3NCwgNDMsIDI5LCAwLjMpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgNCAqIHMsIDQ0ICogcywgMTQgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZSgwLCByYXR0bGUpO1xuXG4gICAgLy8gUGVkYWxpbmcgbGVncyBiZWhpbmQgZnJvbnQgZm9ya1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzJCM0E1NSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjQgKiBzKTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC0yNCAqIHMsIC01NCAqIHMgKyBwZWRhbCAqIDcgKiBzLCAxNCAqIHMsIDI4ICogcywgNSAqIHMpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgMTAgKiBzLCAtNTQgKiBzIC0gcGVkYWwgKiA3ICogcywgMTQgKiBzLCAyOCAqIHMsIDUgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEJpY3ljbGUgZnJvbnQgd2hlZWwgKHNwaW5uaW5nIHNwb2tlcyEpXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMzMzODQwJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjUsIDMgKiBzKTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC05ICogcywgLTU4ICogcywgMTggKiBzLCA1OCAqIHMsIDkgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFNwaW5uaW5nIHNpbHZlciB3aGVlbCBodWIgJiBzcG9rZSBzdHJpcGVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyNEQ0U2RjAnO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyLjIgKiBzKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDQ7IGkrKykge1xuICAgICAgY29uc3QgeU9mZiA9ICgoYW5pbSAqIDE4ICsgaSAqIDE0KSAlIDUyKSAtIDI2O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygtNiAqIHMsIC0yOSAqIHMgKyB5T2ZmICogcyk7XG4gICAgICBjdHgubGluZVRvKDYgKiBzLCAtMjkgKiBzICsgeU9mZiAqIHMpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIEZyb250IGZvcmsgJiBtdWRndWFyZFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNEI3Mjk5JztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS41LCA0LjUgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMTEgKiBzLCAtMzAgKiBzKTtcbiAgICBjdHgubGluZVRvKC02ICogcywgLTc0ICogcyk7XG4gICAgY3R4Lm1vdmVUbygxMSAqIHMsIC0zMCAqIHMpO1xuICAgIGN0eC5saW5lVG8oNiAqIHMsIC03NCAqIHMpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEJyaWdodCByb3VuZCBoZWFkbGlnaHRcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkY1QjgnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi4yICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgLTY4ICogcywgOC41ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU2lsdmVyIGhhbmRsZWJhcnNcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0M4RDRERSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDIsIDUuNSAqIHMpO1xuICAgIGN0eC5saW5lQ2FwID0gJ3JvdW5kJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMzQgKiBzLCAtODIgKiBzKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbygwLCAtNzYgKiBzLCAzNCAqIHMsIC04MiAqIHMpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUmlkZXIgdG9yc28gKHRyYWRpdGlvbmFsIG5hdnkgc29iYSBzaG9wIGhhcHBpIGNvYXQgd2l0aCB3aGl0ZSBjb2xsYXIhKVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzJBNDM2NSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjYgKiBzKTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC0yNCAqIHMsIC0xMjAgKiBzLCA0OCAqIHMsIDQ4ICogcywgMTIgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFdoaXRlIGhhcHBpIGxhcGVsIFZcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0ZGRjhFQyc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuNSwgNC41ICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oLTExICogcywgLTExOCAqIHMpO1xuICAgIGN0eC5saW5lVG8oMCwgLTk2ICogcyk7XG4gICAgY3R4LmxpbmVUbygxMSAqIHMsIC0xMTggKiBzKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBMZWZ0IGhhbmQgZ3JpcHBpbmcgaGFuZGxlYmFyXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZEQ0MyJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyLjIgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMjAgKiBzLCAtMTA4ICogcyk7XG4gICAgY3R4LmxpbmVUbygtMjkgKiBzLCAtODIgKiBzKTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMiwgOSAqIHMpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMkE0MzY1JztcbiAgICBjdHguc3Ryb2tlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZEQ0MyJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoLTMwICogcywgLTgyICogcywgNi41ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUmlkZXIgaGVhZCB3aXRoIHdoaXRlIHR3aXN0ZWQgaGFjaGltYWtpIGhlYWRiYW5kIVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRENDMic7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS4yLCAyLjUgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAtMTM4ICogcywgMjAgKiBzLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBTaG9ydCBkYXJrIGhhaXJcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzQjI4MjAnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIC0xNDIgKiBzLCAyMCAqIHMsIE1hdGguUEksIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gVHdpc3RlZCB3aGl0ZSBoYWNoaW1ha2kgaGVhZGJhbmRcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkZGRkYnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IFBBTEVUVEUuc3RyYXdiZXJyeTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMiAqIHMpO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgLTIwICogcywgLTE1MCAqIHMsIDQwICogcywgOCAqIHMsIDQgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIERldGVybWluZWQgZXllcyAmIGVuZXJnZXRpYyBncmluXG4gICAgY3R4LmZpbGxTdHlsZSA9IG91dGxpbmU7XG4gICAgY29uc3QgZXllUiA9ICh5aWVsZGluZyA/IDMuOCA6IDIuOCkgKiBzO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKC03ICogcywgLTEzNiAqIHMsIGV5ZVIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguYXJjKDcgKiBzLCAtMTM2ICogcywgZXllUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMiAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIC0xMjkgKiBzLCA1ICogcywgMCwgTWF0aC5QSSk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gPT09IFJJR0hUIEFSTSBSQUlTRUQgSElHSCBIT0xESU5HIFdPT0RFTiBUUkFZIFdJVEggU09CQSBCT1dMUyEgPT09XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyMyQTQzNjUnO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgyLCA5ICogcyk7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDIwICogcywgLTExMCAqIHMpO1xuICAgIGN0eC5saW5lVG8oMzYgKiBzLCAtMTMyICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gSGFuZCBzdXBwb3J0aW5nIHRyYXlcbiAgICBjdHguZmlsbFN0eWxlID0gJyNGRkRDQzInO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygzNiAqIHMsIC0xMzQgKiBzLCA2ICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gV29vZGVuIHRyYXkgKFx1MzA0QVx1NzZDNilcbiAgICBjb25zdCB0cmF5WCA9IDM2ICogcztcbiAgICBjb25zdCB0cmF5WSA9IC0xNDAgKiBzICsgTWF0aC5zaW4oYW5pbSAqIDEuNikgKiAyICogcztcbiAgICBjdHguZmlsbFN0eWxlID0gJyNCODczMzMnO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi40ICogcyk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCB0cmF5WCAtIDI4ICogcywgdHJheVkgLSA1ICogcywgNTYgKiBzLCA4ICogcywgMyAqIHMpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU3RhY2tlZCBzb2JhIGJvd2xzIChcdTMwNURcdTMwNzBcdTMwNkVcdTU2NjgpIG9uIHRyYXkhXG4gICAgY29uc3QgZHJhd0Jvd2wgPSAoYng6IG51bWJlciwgYnk6IG51bWJlcikgPT4ge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMkUyQTJCJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IG91dGxpbmU7XG4gICAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMiAqIHMpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhieCAtIDEyICogcywgYnkgLSAxMiAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhieCArIDEyICogcywgYnkgLSAxMiAqIHMpO1xuICAgICAgY3R4LmxpbmVUbyhieCArIDggKiBzLCBieSk7XG4gICAgICBjdHgubGluZVRvKGJ4IC0gOCAqIHMsIGJ5KTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAvLyBSZWQgbGFjcXVlciByaW0gJiBzb2JhIG5vb2RsZXMgcGVla1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IFBBTEVUVEUuc3RyYXdiZXJyeTtcbiAgICAgIGN0eC5maWxsUmVjdChieCAtIDEyICogcywgYnkgLSAxMyAqIHMsIDI0ICogcywgMy41ICogcyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNFOEQ1QjUnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoYngsIGJ5IC0gMTMgKiBzLCA5ICogcywgMyAqIHMsIDAsIE1hdGguUEksIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfTtcbiAgICBkcmF3Qm93bCh0cmF5WCAtIDExICogcywgdHJheVkgLSA1ICogcyk7XG4gICAgZHJhd0Jvd2wodHJheVggKyAxMSAqIHMsIHRyYXlZIC0gNSAqIHMpO1xuICAgIGRyYXdCb3dsKHRyYXlYLCB0cmF5WSAtIDE5ICogcyk7XG5cbiAgICAvLyBMaXR0bGUgaG90IHN0ZWFtIHdpc3BzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC44NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgZm9yIChjb25zdCB3eCBvZiBbLTYsIDZdKSB7XG4gICAgICBjb25zdCB3YXZlID0gTWF0aC5zaW4oYW5pbSAqIDIgKyB3eCkgKiAzICogcztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8odHJheVggKyB3eCAqIHMsIHRyYXlZIC0gMzQgKiBzKTtcbiAgICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKFxuICAgICAgICB0cmF5WCArIHd4ICogcyArIHdhdmUsXG4gICAgICAgIHRyYXlZIC0gNDIgKiBzLFxuICAgICAgICB0cmF5WCArIHd4ICogcyAtIHdhdmUsXG4gICAgICAgIHRyYXlZIC0gNDggKiBzXG4gICAgICApO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTb2JhQmlrZUxhbmVIaWdobGlnaHQoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgb2JzdGFjbGVzOiBPYnN0YWNsZVtdLFxuICAgIHRpbWU6IG51bWJlclxuICApOiB2b2lkIHtcbiAgICBjb25zdCBwdWxzZSA9IDAuNSArIDAuNSAqIE1hdGguc2luKHRpbWUgKiAxNik7XG4gICAgZm9yIChjb25zdCBvYnMgb2Ygb2JzdGFjbGVzKSB7XG4gICAgICBpZiAob2JzLmtpbmQgIT09ICdzb2JhX2Jpa2UnIHx8IG9icy55aWVsZGluZyB8fCBvYnMuaGl0IHx8IG9icy56IDwgMS41KSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGxhbmVMID0gb2JzLmxhbmUgLSAwLjQ2O1xuICAgICAgY29uc3QgbGFuZVIgPSBvYnMubGFuZSArIDAuNDY7XG4gICAgICBjb25zdCBmYXJMID0gcHJvamVjdFBvaW50KDM2LCBsYW5lTCk7XG4gICAgICBjb25zdCBmYXJSID0gcHJvamVjdFBvaW50KDM2LCBsYW5lUik7XG4gICAgICBjb25zdCBuZWFyTCA9IHByb2plY3RQb2ludCgtMS41LCBsYW5lTCk7XG4gICAgICBjb25zdCBuZWFyUiA9IHByb2plY3RQb2ludCgtMS41LCBsYW5lUik7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoMjMwLCA3MiwgOTIsICR7KDAuMTIgKyBwdWxzZSAqIDAuMTQpLnRvRml4ZWQoMyl9KWA7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGZhckwueCwgZmFyTC55KTtcbiAgICAgIGN0eC5saW5lVG8oZmFyUi54LCBmYXJSLnkpO1xuICAgICAgY3R4LmxpbmVUbyhuZWFyUi54LCBuZWFyUi55KTtcbiAgICAgIGN0eC5saW5lVG8obmVhckwueCwgbmVhckwueSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdTb2JhQmlrZVdhcm5pbmdzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIG9ic3RhY2xlczogT2JzdGFjbGVbXSxcbiAgICB0aW1lOiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgcHVsc2UgPSAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aW1lICogMTgpO1xuICAgIGZvciAoY29uc3Qgb2JzIG9mIG9ic3RhY2xlcykge1xuICAgICAgaWYgKG9icy5raW5kICE9PSAnc29iYV9iaWtlJyB8fCBvYnMueWllbGRpbmcgfHwgb2JzLmhpdCB8fCBvYnMueiA8IDMuNSkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGxhbmVQdCA9IHByb2plY3RQb2ludCg1LjIsIG9icy5sYW5lKTtcbiAgICAgIGNvbnN0IHd4ID0gbGFuZVB0Lng7XG4gICAgICBjb25zdCB3eSA9IDIzNiArIE1hdGguc2luKHRpbWUgKiAxNikgKiA1O1xuICAgICAgY29uc3QgcmluZ1RpbHQgPSBNYXRoLnNpbih0aW1lICogMjgpICogMC4xODtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUod3gsIHd5KTtcblxuICAgICAgLy8gUGlsbCB3YXJuaW5nIGJhZGdlXG4gICAgICBjdHguZmlsbFN0eWxlID0gcHVsc2UgPiAwLjQ1ID8gJyNFNjQ4NUMnIDogJyNGRkY4RUMnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyM0QTJCMUQnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDMuNTtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgLTU2LCAtMzQsIDExMiwgNjQsIDE2KTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIERyYXduIGJpY3ljbGUgYmVsbCBpY29uIG9uIGxlZnQgc2lkZSBvZiBiYWRnZVxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUoLTI2LCAtMyk7XG4gICAgICBjdHgucm90YXRlKHJpbmdUaWx0KTtcbiAgICAgIC8vIEJlbGwgZG9tZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZEMjRDJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNEEyQjFEJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIDMsIDEzLCBNYXRoLlBJLCAwKTtcbiAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICAvLyBCZWxsIGJhc2UgcmltXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNCODczMzMnO1xuICAgICAgY3R4LmZpbGxSZWN0KC0xNSwgMywgMzAsIDUpO1xuICAgICAgY3R4LnN0cm9rZVJlY3QoLTE1LCAzLCAzMCwgNSk7XG4gICAgICAvLyBCZWxsIGJ1dHRvbiBvbiB0b3BcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjhFQyc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIC0xMSwgMy4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgLy8gUmluZ2luZyBzb3VuZCBsaW5lcyBhcm91bmQgYmVsbFxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcHVsc2UgPiAwLjQ1ID8gJyNGRkY4RUMnIDogJyNFNjQ4NUMnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgMCwgMTgsIE1hdGguUEkgKiAxLjE1LCBNYXRoLlBJICogMS4zOCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIDAsIDE4LCBNYXRoLlBJICogMS42MiwgTWF0aC5QSSAqIDEuODUpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgLy8gXCJcdTMwQzFcdTMwRUFcdTMwRjMhXCIgdGV4dCBvbiByaWdodCBzaWRlIG9mIGJhZGdlXG4gICAgICBjdHguZmlsbFN0eWxlID0gcHVsc2UgPiAwLjQ1ID8gJyNGRkZGRkYnIDogJyNDODMyNDcnO1xuICAgICAgY3R4LmZvbnQgPSBgOTAwIDE2cHggJ1ZhcmVsYSBSb3VuZCcsICdNIFBMVVMgUm91bmRlZCAxYycsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdcdTMwQzFcdTMwRUFcdTMwRjMhJywgMjAsIC0xMSk7XG4gICAgICBjdHguZm9udCA9IGA5MDAgMTNweCAnVmFyZWxhIFJvdW5kJywgJ00gUExVUyBSb3VuZGVkIDFjJywgc2Fucy1zZXJpZmA7XG4gICAgICBjdHguZmlsbFRleHQoJ1x1NTFGQVx1NTI0RFx1NkNFOFx1NjEwRicsIDIwLCAxMCk7XG5cbiAgICAgIC8vIEJvbGQgcHVsc2luZyBkb3dud2FyZCBhcnJvdyBwb2ludGluZyBzdHJhaWdodCBhdCB0aGUgbGFuZSFcbiAgICAgIGNvbnN0IGFycm93WSA9IDM4ICsgcHVsc2UgKiA4O1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZEMjRDJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjNEEyQjFEJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAzO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbygwLCBhcnJvd1kgKyAyNik7XG4gICAgICBjdHgubGluZVRvKC0yMiwgYXJyb3dZKTtcbiAgICAgIGN0eC5saW5lVG8oLTksIGFycm93WSk7XG4gICAgICBjdHgubGluZVRvKC05LCBhcnJvd1kgLSAxMCk7XG4gICAgICBjdHgubGluZVRvKDksIGFycm93WSAtIDEwKTtcbiAgICAgIGN0eC5saW5lVG8oOSwgYXJyb3dZKTtcbiAgICAgIGN0eC5saW5lVG8oMjIsIGFycm93WSk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd0Zsb2F0aW5nVGV4dHMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHRleHRzOiBGbG9hdGluZ1RleHRbXSk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgZnQgb2YgdGV4dHMpIHtcbiAgICAgIGNvbnN0IGFscGhhID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgZnQubGlmZSAvIGZ0Lm1heExpZmUpKTtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBhbHBoYTtcbiAgICAgIGN0eC5mb250ID0gYDkwMCAyNHB4ICdWYXJlbGEgUm91bmQnLCAnTSBQTFVTIFJvdW5kZWQgMWMnLCBzYW5zLXNlcmlmYDtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGZ0LnN0cm9rZTtcbiAgICAgIGN0eC5saW5lV2lkdGggPSA1O1xuICAgICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICAgIGN0eC5zdHJva2VUZXh0KGZ0LnRleHQsIGZ0LngsIGZ0LnkpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGZ0LmNvbG9yO1xuICAgICAgY3R4LmZpbGxUZXh0KGZ0LnRleHQsIGZ0LngsIGZ0LnkpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdQdWRkbGVTaGFwZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgczogbnVtYmVyLCB0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCByeCA9IDUwICogcztcbiAgICBjb25zdCByeSA9IDE3ICogcztcblxuICAgIC8vIE91dGVyIHdhdGVyIGVkZ2VcbiAgICBjdHguZmlsbFN0eWxlID0gJyM0QUFFRTgnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAtMiAqIHMsIHJ4LCByeSwgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICAvLyBJbm5lciBicmlnaHQgc2t5IHJlZmxlY3Rpb25cbiAgICBjdHguZmlsbFN0eWxlID0gJyM4QUQ4RkYnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgtNCAqIHMsIC0zICogcywgcnggKiAwLjgyLCByeSAqIDAuNzIsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gQW5pbWF0ZWQgcmlwcGxlXG4gICAgY29uc3QgcmlwID0gKHQgKiAwLjkpICUgMTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgyNTUsIDI1NSwgMjU1LCAkeygxIC0gcmlwKSAqIDAuOH0pYDtcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMSwgMi4yICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5lbGxpcHNlKDQgKiBzLCAtMiAqIHMsIHJ4ICogKDAuMjUgKyByaXAgKiAwLjU1KSwgcnkgKiAoMC4yNSArIHJpcCAqIDAuNTUpLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU3BlY3VsYXIgZ2xlYW1cbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC44NSknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgtcnggKiAwLjMyLCAtcnkgKiAwLjI1LCByeCAqIDAuMTYsIHJ5ICogMC4xNiwgLTAuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDcmF0ZVNoYXBlKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gNzggKiBzO1xuICAgIGNvbnN0IGggPSA0OCAqIHM7XG5cbiAgICAvLyBHcm91bmQgc2hhZG93XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDc0LCA0MywgMjksIDAuMjQpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgMiAqIHMsIHcgKiAwLjU4LCAxMCAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gVG9wIGZhY2UgKDNEIGRlcHRoKVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0REQTE1RSc7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oLXcgKiAwLjUsIC1oKTtcbiAgICBjdHgubGluZVRvKC13ICogMC40MiwgLWggLSAxNCAqIHMpO1xuICAgIGN0eC5saW5lVG8odyAqIDAuNDIsIC1oIC0gMTQgKiBzKTtcbiAgICBjdHgubGluZVRvKHcgKiAwLjUsIC1oKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEZyb250IHdvb2RlbiBjcmF0ZSBib2R5XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjQzg4NDQ2JztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzZFNDIyMic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMi42ICogcyk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtdyAqIDAuNSwgLWgsIHcsIGgsIDQgKiBzKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEhvcml6b250YWwgd29vZCBwbGFua3NcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzhGNTgyRCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEsIDIgKiBzKTtcbiAgICBmb3IgKGNvbnN0IGZyYWMgb2YgWzAuMzMsIDAuNjZdKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC13ICogMC40NiwgLWggKiBmcmFjKTtcbiAgICAgIGN0eC5saW5lVG8odyAqIDAuNDYsIC1oICogZnJhYyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gRGlhZ29uYWwgYnJhY2VcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI0E4NkIzNic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuMiwgMyAqIHMpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC13ICogMC40LCAtaCAqIDAuODUpO1xuICAgIGN0eC5saW5lVG8odyAqIDAuNCwgLWggKiAwLjE1KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDb3JuZXIgbmFpbHNcbiAgICBjdHguZmlsbFN0eWxlID0gJyM0QTJCMUQnO1xuICAgIGZvciAoY29uc3Qgbnggb2YgWy13ICogMC40LCB3ICogMC40XSkge1xuICAgICAgZm9yIChjb25zdCBueSBvZiBbLWggKiAwLjg0LCAtaCAqIDAuMTZdKSB7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhueCwgbnksIE1hdGgubWF4KDEsIDIuMiAqIHMpLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3VGFsbFNpZ25TaGFwZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgdyA9IDgyICogcztcbiAgICBjb25zdCBoID0gMTMyICogcztcblxuICAgIC8vIEdyb3VuZCBzaGFkb3dcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNzQsIDQzLCAyOSwgMC4yOCknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgwLCAzICogcywgdyAqIDAuNiwgMTIgKiBzLCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFdvb2RlbiBBLWZyYW1lIGxlZ3NcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzZFNDUzMic7XG4gICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDIsIDYgKiBzKTtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtdyAqIDAuNDIsIDApO1xuICAgIGN0eC5saW5lVG8oLXcgKiAwLjM2LCAtaCk7XG4gICAgY3R4Lm1vdmVUbyh3ICogMC40MiwgMCk7XG4gICAgY3R4LmxpbmVUbyh3ICogMC4zNiwgLWgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIE1haW4gdGFsbCBib2FyZCBmcmFtZVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzhDNTgzQSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyM0QTJCMUQnO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLjUsIDMgKiBzKTtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIC13ICogMC40NSwgLWgsIHcgKiAwLjksIGggKiAwLjg2LCA4ICogcyk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDaGFsa2JvYXJkIGRhcmsgZ3JlZW4tYnJvd24gaW50ZXJpb3JcbiAgICBjdHguZmlsbFN0eWxlID0gJyMzMTQ0M0QnO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgLXcgKiAwLjM3LCAtaCAqIDAuOTIsIHcgKiAwLjc0LCBoICogMC43LCA1ICogcyk7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFRvcCByZWQvd2hpdGUgd2FybmluZyByaWJib24gc28gcGxheWVyIGltbWVkaWF0ZWx5IHJlYWRzIFwiVEFMTCAtIERPIE5PVCBKVU1QXCJcbiAgICBjdHguZmlsbFN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5O1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgLXcgKiAwLjQ4LCAtaCAtIDEwICogcywgdyAqIDAuOTYsIDIyICogcywgNiAqIHMpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS52YW5pbGxhO1xuICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgxLCAyICogcyk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgaWYgKHMgPiAwLjI2KSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNGRkZGRkYnO1xuICAgICAgY3R4LmZvbnQgPSBgOTAwICR7TWF0aC5tYXgoOCwgTWF0aC5yb3VuZCgxMyAqIHMpKX1weCAnTSBQTFVTIFJvdW5kZWQgMWMnLCAnSGlyYWdpbm8gTWFydSBHb3RoaWMgUHJvTicsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KCdcdTc3MEJcdTY3N0YnLCAwLCAtaCArIDEgKiBzKTtcblxuICAgICAgLy8gQ2hhbGsgbWVudSBzY3JpYmJsZXNcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRUVEMic7XG4gICAgICBjdHguZm9udCA9IGA3MDAgJHtNYXRoLm1heCg3LCBNYXRoLnJvdW5kKDEyICogcykpfXB4ICdNIFBMVVMgUm91bmRlZCAxYycsIHNhbnMtc2VyaWZgO1xuICAgICAgY3R4LmZpbGxUZXh0KCdcdTMwNEFcdTMwNTlcdTMwNTlcdTMwODEnLCAwLCAtaCAqIDAuNjUpO1xuXG4gICAgICAvLyBDdXRlIGNoYWxrIGN1cC9jYWtlIGRvb2RsZVxuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjRkY5QUE4JztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgLWggKiAwLjQsIDEwICogcywgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjhFQyc7XG4gICAgICBjdHguZmlsbFJlY3QoLTE0ICogcywgLWggKiAwLjM4LCAyOCAqIHMsIDE0ICogcyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Rmx5aW5nT2JzdGFjbGUoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIGZseTogRmx5aW5nT2JzdGFjbGUpOiB2b2lkIHtcbiAgICBjb25zdCBwdCA9IHByb2plY3RQb2ludChmbHkueiwgZmx5LmxhbmUpO1xuICAgIGNvbnN0IHMgPSBNYXRoLm1heCgwLjE4LCBwdC5zY2FsZSk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCBmbHkuYWxwaGEpKTtcbiAgICBjdHgudHJhbnNsYXRlKHB0LngsIHB0LnkgLSBmbHkueSAqIDEyMCAqIHMpO1xuICAgIGN0eC5yb3RhdGUoZmx5LnJvdCk7XG4gICAgaWYgKGZseS5raW5kID09PSAncHVkZGxlJykge1xuICAgICAgdGhpcy5kcmF3UHVkZGxlU2hhcGUoY3R4LCBzLCAwKTtcbiAgICB9IGVsc2UgaWYgKGZseS5raW5kID09PSAnY3JhdGUnKSB7XG4gICAgICB0aGlzLmRyYXdDcmF0ZVNoYXBlKGN0eCwgcyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZHJhd1RhbGxTaWduU2hhcGUoY3R4LCBzKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0hhbmRiYWxsKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBoYjogSGFuZGJhbGxFZmZlY3QpOiB2b2lkIHtcbiAgICAvLyBXaW5kIHZvcnRleCByaW5ncyBhY3Jvc3MgYWxsIDMgbGFuZXNcbiAgICBmb3IgKGNvbnN0IHJpbmcgb2YgaGIucmluZ3MpIHtcbiAgICAgIGNvbnN0IHB0ID0gcHJvamVjdFBvaW50KHJpbmcueiwgMCk7XG4gICAgICBjb25zdCBzID0gcHQuc2NhbGU7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gcmluZy5hbHBoYTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjN0JEM0I2JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSBNYXRoLm1heCgyLCA3ICogcyk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguZWxsaXBzZShwdC54LCBwdC55IC0gNDggKiBzLCByaW5nLnJhZGl1cyAqIHMsIHJpbmcucmFkaXVzICogMC40MiAqIHMsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNGRkY4RUMnO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IE1hdGgubWF4KDEuNSwgNCAqIHMpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoXG4gICAgICAgIHB0LngsXG4gICAgICAgIHB0LnkgLSA0OCAqIHMsXG4gICAgICAgIHJpbmcucmFkaXVzICogMC43OCAqIHMsXG4gICAgICAgIHJpbmcucmFkaXVzICogMC4zICogcyxcbiAgICAgICAgMCxcbiAgICAgICAgMCxcbiAgICAgICAgTWF0aC5QSSAqIDJcbiAgICAgICk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIEdsb3dpbmcgaGFuZGJhbGwgcHJvamVjdGlsZVxuICAgIGNvbnN0IHB0ID0gcHJvamVjdFBvaW50KGhiLnosIDApO1xuICAgIGNvbnN0IHMgPSBwdC5zY2FsZTtcbiAgICBjb25zdCByID0gMzQgKiBzO1xuICAgIGNvbnN0IGJhbGxZID0gcHQueSAtIDU0ICogcztcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LnRyYW5zbGF0ZShwdC54LCBiYWxsWSk7XG5cbiAgICAvLyBBdXJhIGdsb3dcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KDAsIDAsIHIgKiAwLjIsIDAsIDAsIHIgKiAxLjkpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjMyLCAxMzAsIDAuOTUpJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41LCAncmdiYSgyMzAsIDcyLCA5MiwgMC41NSknKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyMzAsIDcyLCA5MiwgMCknKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCByICogMS45LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIEhhbmRiYWxsIHNwaGVyZSAocGVudGFnb24tcGFuZWwgbG9vaylcbiAgICBjdHgucm90YXRlKGhiLnNwaW4pO1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRjhFQyc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5RGFyaztcbiAgICBjdHgubGluZVdpZHRoID0gTWF0aC5tYXgoMS41LCAzICogcyk7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgMCwgciwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gU3RyYXdiZXJyeS1yZWQgaGFuZGJhbGwgc2VhbXNcbiAgICBjdHguZmlsbFN0eWxlID0gUEFMRVRURS5zdHJhd2JlcnJ5O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoaSAqIE1hdGguUEkgKiAyKSAvIDU7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKE1hdGguY29zKGFuZykgKiByICogMC41MiwgTWF0aC5zaW4oYW5nKSAqIHIgKiAwLjUyLCByICogMC4yNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2hpYmlTYXRvbWkoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHBsYXllcjogUGxheWVyU3RhdGUsIHRpbWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHB0ID0gcHJvamVjdFBvaW50KDAsIHBsYXllci52aXN1YWxMYW5lKTtcbiAgICBjb25zdCBqdW1wUHggPSBwbGF5ZXIuanVtcEhlaWdodCAqIDEyNTtcblxuICAgIC8vIEdyb3VuZCBzaGFkb3dcbiAgICBjb25zdCBzaGFkb3dTY2FsZSA9IE1hdGgubWF4KDAuNDUsIDEgLSBwbGF5ZXIuanVtcEhlaWdodCAqIDAuMzgpO1xuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDc0LCA0MywgMjksIDAuMjgpJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UocHQueCwgcHQueSArIDQsIDM0ICogc2hhZG93U2NhbGUsIDExICogc2hhZG93U2NhbGUsIDAsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gSW52aW5jaWJpbGl0eSBzZW1pLXRyYW5zcGFyZW50IGJsaW5rXG4gICAgaWYgKHBsYXllci5pbnZpbmNpYmxlVGltZXIgPiAwICYmIHBsYXllci5zdHVuVGltZXIgPD0gMCkge1xuICAgICAgY29uc3QgYmxpbmsgPSBNYXRoLnNpbih0aW1lICogMjYpID4gMCA/IDAuOTUgOiAwLjM1O1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gYmxpbms7XG4gICAgfVxuXG4gICAgLy8gQm9vc3QgZ29sZGVuLXN0cmF3YmVycnkgYXVyYVxuICAgIGlmIChwbGF5ZXIuYm9vc3RUaW1lciA+IDApIHtcbiAgICAgIGNvbnN0IGF1cmFSID0gNjQgKyBNYXRoLnNpbih0aW1lICogMTgpICogNjtcbiAgICAgIGNvbnN0IGF1cmEgPSBjdHguY3JlYXRlUmFkaWFsR3JhZGllbnQoXG4gICAgICAgIHB0LngsXG4gICAgICAgIHB0LnkgLSA1MiAtIGp1bXBQeCxcbiAgICAgICAgMTAsXG4gICAgICAgIHB0LngsXG4gICAgICAgIHB0LnkgLSA1MiAtIGp1bXBQeCxcbiAgICAgICAgYXVyYVJcbiAgICAgICk7XG4gICAgICBhdXJhLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNDgsIDIyMCwgMTIwLCAwLjY1KScpO1xuICAgICAgYXVyYS5hZGRDb2xvclN0b3AoMC41NSwgJ3JnYmEoMjMwLCA3MiwgOTIsIDAuMjgpJyk7XG4gICAgICBhdXJhLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyMzAsIDcyLCA5MiwgMCknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBhdXJhO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwdC54LCBwdC55IC0gNTIgLSBqdW1wUHgsIGF1cmFSLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIGNvbnN0IHN0cmlkZSA9IHBsYXllci5ydW5DeWNsZTtcbiAgICBjb25zdCBpc1N0dW5uZWQgPSBwbGF5ZXIuc3R1blRpbWVyID4gMDtcbiAgICBjb25zdCBpc0p1bXBpbmcgPSBwbGF5ZXIuaXNKdW1waW5nO1xuXG4gICAgY29uc3QgYm9iID0gaXNTdHVubmVkXG4gICAgICA/IDBcbiAgICAgIDogaXNKdW1waW5nXG4gICAgICAgID8gMFxuICAgICAgICA6IE1hdGguYWJzKE1hdGguc2luKHN0cmlkZSkpICogNztcbiAgICBjb25zdCB0aWx0ID0gaXNTdHVubmVkXG4gICAgICA/IE1hdGguc2luKHRpbWUgKiAxOCkgKiAwLjE0XG4gICAgICA6IChwbGF5ZXIubGFuZSAtIHBsYXllci52aXN1YWxMYW5lKSAqIDAuMjI7XG5cbiAgICBjb25zdCBsZWdTd2luZyA9IGlzU3R1bm5lZCA/IDAgOiBpc0p1bXBpbmcgPyAwLjY1IDogTWF0aC5zaW4oc3RyaWRlKTtcbiAgICBjb25zdCBhcm1Td2luZyA9IGlzU3R1bm5lZCA/IDAgOiBpc0p1bXBpbmcgPyAtMC45IDogLU1hdGguc2luKHN0cmlkZSk7XG5cbiAgICBjdHgudHJhbnNsYXRlKHB0LngsIHB0LnkgLSBqdW1wUHggLSBib2IpO1xuICAgIGN0eC5yb3RhdGUodGlsdCk7XG5cbiAgICBjb25zdCBvdXRsaW5lID0gJyM0QTJCMUQnO1xuXG4gICAgLy8gPT09IExFR1MgKGFsdGVybmF0aW5nIHJ1bm5pbmcga2ljaywgd2hpdGUgc29ja3MgKyBkYXJrIGJyb3duIGxvYWZlcnMpID09PVxuICAgIHRoaXMuZHJhd0NoaWJpTGVnKGN0eCwgLTEyLCAtMjYsIGxlZ1N3aW5nLCBvdXRsaW5lKTtcbiAgICB0aGlzLmRyYXdDaGliaUxlZyhjdHgsIDEyLCAtMjYsIC1sZWdTd2luZywgb3V0bGluZSk7XG5cbiAgICAvLyA9PT0gQkVJR0UgU0tJUlQgKHdhcm0gY2FtZWwgcGxlYXRlZCBza2lydCBtYXRjaGluZyBvZmZpY2lhbCBhcnQpID09PVxuICAgIGN0eC5maWxsU3R5bGUgPSAnI0NCQjA5Myc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMi42O1xuICAgIGNvbnN0IHNraXJ0U3dheSA9IGlzU3R1bm5lZCA/IDAgOiBNYXRoLnNpbihzdHJpZGUpICogMztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMTgsIC01MCk7XG4gICAgY3R4LmxpbmVUbygxOCwgLTUwKTtcbiAgICBjdHgubGluZVRvKDI3ICsgc2tpcnRTd2F5LCAtMjIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKDAsIC0xNywgLTI3ICsgc2tpcnRTd2F5LCAtMjIpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFNraXJ0IHBsZWF0IGxpbmVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyM5QzdFNjEnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgZm9yIChjb25zdCBweCBvZiBbLTEwLCAwLCAxMF0pIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocHggKiAwLjgsIC00OCk7XG4gICAgICBjdHgubGluZVRvKHB4ICogMS4zICsgc2tpcnRTd2F5ICogMC42LCAtMjEpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vID09PSBXSElURSBCTE9VU0UgQVJNUyAoYWx0ZXJuYXRpbmcgb3Bwb3NpdGUgdG8gbGVncykgPT09XG4gICAgdGhpcy5kcmF3Q2hpYmlBcm0oY3R4LCAtMjIsIC02OSwgYXJtU3dpbmcsIC0xLCBvdXRsaW5lKTtcbiAgICB0aGlzLmRyYXdDaGliaUFybShjdHgsIDIyLCAtNjksIC1hcm1Td2luZywgMSwgb3V0bGluZSk7XG5cbiAgICAvLyA9PT0gREFSSyBCUk9XTiBWRVNUICsgV0hJVEUgQ09MTEFSIChtYXRjaGluZyBvZmZpY2lhbCBhcnQpID09PVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzQ0M0EzNyc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMi42O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKC0xOCwgLTc3KTtcbiAgICBjdHgubGluZVRvKDE4LCAtNzcpO1xuICAgIGN0eC5saW5lVG8oMjAsIC00OSk7XG4gICAgY3R4LmxpbmVUbygwLCAtNDYpO1xuICAgIGN0eC5saW5lVG8oLTIwLCAtNDkpO1xuICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFN1YnRsZSB2ZXN0IGJhY2sgc2VhbSAmIHdhaXN0IGNpbmNoXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJyM2MDUyNEUnO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oMCwgLTc1KTtcbiAgICBjdHgubGluZVRvKDAsIC00OCk7XG4gICAgY3R4Lm1vdmVUbygtMTQsIC01Nik7XG4gICAgY3R4LmxpbmVUbygxNCwgLTU2KTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDcmlzcCB3aGl0ZSBibG91c2UgY29sbGFyIGF0IGJhY2sgb2YgbmVja1xuICAgIGN0eC5maWxsU3R5bGUgPSAnI0ZGRkZGRic7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygtMTQsIC03Nyk7XG4gICAgY3R4LmxpbmVUbygwLCAtNzApO1xuICAgIGN0eC5saW5lVG8oMTQsIC03Nyk7XG4gICAgY3R4LmxpbmVUbygxMSwgLTgzKTtcbiAgICBjdHgubGluZVRvKC0xMSwgLTgzKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyA9PT0gSEVBRCAmIFdBUk0gQlJPV04gSEFJUiAoYmFjayB2aWV3IHdpdGggdHdpbiBzaWRlLXRhaWxzICsgZGFyayBicm93biByaWJib25zKSA9PT1cbiAgICBjb25zdCBoYWlyQm91bmNlID0gaXNTdHVubmVkID8gMCA6IE1hdGguc2luKHN0cmlkZSAqIDIpICogMi41O1xuICAgIGNvbnN0IGhlYWRZID0gLTEwNDtcblxuICAgIC8vIExvd2VyIGZsb3dpbmcgYmFjayBoYWlyXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjOUM3QjYzJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oLTI0LCBoZWFkWSArIDQpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKC0yOCwgaGVhZFkgKyAyNiArIGhhaXJCb3VuY2UsIC0xOCwgaGVhZFkgKyAzNCArIGhhaXJCb3VuY2UpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKDAsIGhlYWRZICsgMzggKyBoYWlyQm91bmNlLCAxOCwgaGVhZFkgKyAzNCArIGhhaXJCb3VuY2UpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKDI4LCBoZWFkWSArIDI2ICsgaGFpckJvdW5jZSwgMjQsIGhlYWRZICsgNCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gVHdpbiBzaWRlLXRhaWxzIChsZWZ0ICYgcmlnaHQpIGJvdW5jaW5nIGR5bmFtaWNhbGx5XG4gICAgdGhpcy5kcmF3U2lkZVRhaWwoY3R4LCAtMjYsIGhlYWRZIC0gOCwgLTEsIGhhaXJCb3VuY2UsIGlzSnVtcGluZywgb3V0bGluZSk7XG4gICAgdGhpcy5kcmF3U2lkZVRhaWwoY3R4LCAyNiwgaGVhZFkgLSA4LCAxLCBoYWlyQm91bmNlLCBpc0p1bXBpbmcsIG91dGxpbmUpO1xuXG4gICAgLy8gTWFpbiByb3VuZCBjaGliaSBoZWFkIChiYWNrIG9mIGhhaXIpXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjQTk4NzZFJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoMCwgaGVhZFksIDI3LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBIYWlyIGdsb3NzeSBoYWxvIGhpZ2hsaWdodFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI0MiwgMjI0LCAyMDYsIDAuOCknO1xuICAgIGN0eC5saW5lV2lkdGggPSA0LjU7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIGhlYWRZIC0gMSwgMTgsIE1hdGguUEkgKiAxLjE4LCBNYXRoLlBJICogMS44Mik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gVHdpbiBkYXJrIGJyb3duIHJpYmJvbnMgb24gYm90aCBzaWRlcyAoaWNvbmljIFNhdG9taSBkZXRhaWwhKVxuICAgIHRoaXMuZHJhd1JpYmJvbihjdHgsIC0yMywgaGVhZFkgLSAxNCwgLTAuMzUsIG91dGxpbmUpO1xuICAgIHRoaXMuZHJhd1JpYmJvbihjdHgsIDIzLCBoZWFkWSAtIDE0LCAwLjM1LCBvdXRsaW5lKTtcblxuICAgIC8vIERpenp5IHN0YXJzIHdoZW4gc3R1bm5lZFxuICAgIGlmIChpc1N0dW5uZWQpIHtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMzsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGFuZyA9IHRpbWUgKiA2ICsgKGkgKiBNYXRoLlBJICogMikgLyAzO1xuICAgICAgICBjb25zdCBzeCA9IE1hdGguY29zKGFuZykgKiAyODtcbiAgICAgICAgY29uc3Qgc3kgPSBoZWFkWSAtIDM0ICsgTWF0aC5zaW4oYW5nKSAqIDc7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBQQUxFVFRFLmdvbGRMaWdodDtcbiAgICAgICAgY3R4LnN0cm9rZVN0eWxlID0gUEFMRVRURS5jaG9jbztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICAgICAgdGhpcy5kcmF3U3RhcihjdHgsIHN4LCBzeSwgNyk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd0NoaWJpTGVnKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgc3dpbmc6IG51bWJlcixcbiAgICBvdXRsaW5lOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHgsIHkpO1xuICAgIGNvbnN0IGxpZnQgPSBNYXRoLm1heCgwLCBzd2luZykgKiAxNDtcbiAgICBjb25zdCBzY2FsZVkgPSAxIC0gTWF0aC5tYXgoMCwgc3dpbmcpICogMC4yNTtcblxuICAgIC8vIFdoaXRlIHNvY2sgLyBjYWxmXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGREY5JztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtNiwgLWxpZnQsIDEyLCAxOCAqIHNjYWxlWSwgNSk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBEYXJrIGJyb3duIGxvYWZlciBzaG9lXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNUMzQTI4JztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoMCwgMTggKiBzY2FsZVkgLSBsaWZ0LCA3LjUsIDUuNSwgMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDaGliaUFybShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHN3aW5nOiBudW1iZXIsXG4gICAgc2lkZTogLTEgfCAxLFxuICAgIG91dGxpbmU6IHN0cmluZ1xuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoeCwgeSk7XG4gICAgY3R4LnJvdGF0ZShzaWRlICogMC4yMiArIHN3aW5nICogMC41NSk7XG5cbiAgICAvLyBQdWZmeSB3aGl0ZSBibG91c2Ugc2xlZXZlXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZGRkZGJztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSAyLjM7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAtNi41LCAtMywgMTMsIDI0LCA2KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEN1ZmYgZ29sZCBidXR0b25cbiAgICBjdHguZmlsbFN0eWxlID0gUEFMRVRURS5nb2xkO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHNpZGUgKiAyLCAxNiwgMS44LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIExpdHRsZSBoYW5kXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjRkZFMEM4JztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBvdXRsaW5lO1xuICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKDAsIDIzLCA1LCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U2lkZVRhaWwoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICBzaWRlOiAtMSB8IDEsXG4gICAgYm91bmNlOiBudW1iZXIsXG4gICAgaXNKdW1waW5nOiBib29sZWFuLFxuICAgIG91dGxpbmU6IHN0cmluZ1xuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoeCwgeSk7XG4gICAgY29uc3QgZmxhcmUgPSBpc0p1bXBpbmcgPyAwLjI1IDogMDtcbiAgICBjdHgucm90YXRlKHNpZGUgKiAoMC4yOCArIGZsYXJlKSArIGJvdW5jZSAqIDAuMDMgKiBzaWRlKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzlBNzg1Ric7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMi40O1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKDAsIDApO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHNpZGUgKiAxNiwgMTAsIHNpZGUgKiAxMiwgMzIpO1xuICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKHNpZGUgKiA0LCAzNiwgLXNpZGUgKiAzLCAyNCk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oLXNpZGUgKiA2LCAxMCwgMCwgMCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdSaWJib24oXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICByb3Q6IG51bWJlcixcbiAgICBvdXRsaW5lOiBzdHJpbmdcbiAgKTogdm9pZCB7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHgudHJhbnNsYXRlKHgsIHkpO1xuICAgIGN0eC5yb3RhdGUocm90KTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzdBNTEzNyc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gb3V0bGluZTtcbiAgICBjdHgubGluZVdpZHRoID0gMjtcblxuICAgIC8vIExlZnQgYm93IHdpbmdcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoLTcsIDAsIDcuNSwgNSwgLTAuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gUmlnaHQgYm93IHdpbmdcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmVsbGlwc2UoNywgMCwgNy41LCA1LCAwLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIENlbnRlciBrbm90XG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNUQzQjI2JztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygwLCAwLCAzLjYsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdQYXJ0aWNsZXMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHBhcnRpY2xlczogUGFydGljbGVbXSk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcCBvZiBwYXJ0aWNsZXMpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBNYXRoLm1heCgwLCBwLmFscGhhKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBwLmNvbG9yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhwLngsIHAueSwgcC5zaXplLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdCb29zdFNwZWVkTGluZXMoY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsIHRpbWU6IG51bWJlciwgYm9vc3RUaW1lcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaW50ZW5zaXR5ID0gTWF0aC5taW4oMSwgYm9vc3RUaW1lciAqIDEuMik7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZ2xvYmFsQWxwaGEgPSAwLjU1ICogaW50ZW5zaXR5O1xuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjRkZGOEVDJztcbiAgICBjdHgubGluZVdpZHRoID0gMztcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykge1xuICAgICAgY29uc3Qgc2lkZSA9IGkgJSAyID09PSAwID8gMCA6IExPR0lDQUxfV0lEVEg7XG4gICAgICBjb25zdCB5ID0gKChpICogODMgKyB0aW1lICogOTAwKSAlIChMT0dJQ0FMX0hFSUdIVCAtIDE2MCkpICsgODA7XG4gICAgICBjb25zdCBsZW4gPSA0NSArIChpICUgMykgKiAyODtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oc2lkZSwgeSk7XG4gICAgICBjdHgubGluZVRvKHNpZGUgPT09IDAgPyBsZW4gOiBMT0dJQ0FMX1dJRFRIIC0gbGVuLCB5ICsgMzUpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RhcihjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCwgY3g6IG51bWJlciwgY3k6IG51bWJlciwgcjogbnVtYmVyKTogdm9pZCB7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTA7IGkrKykge1xuICAgICAgY29uc3QgcmFkID0gaSAlIDIgPT09IDAgPyByIDogciAqIDAuNDU7XG4gICAgICBjb25zdCBhbmcgPSAoaSAqIE1hdGguUEkpIC8gNSAtIE1hdGguUEkgLyAyO1xuICAgICAgY29uc3QgeCA9IGN4ICsgTWF0aC5jb3MoYW5nKSAqIHJhZDtcbiAgICAgIGNvbnN0IHkgPSBjeSArIE1hdGguc2luKGFuZykgKiByYWQ7XG4gICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyh4LCB5KTtcbiAgICAgIGVsc2UgY3R4LmxpbmVUbyh4LCB5KTtcbiAgICB9XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgaWYgKGN0eC5saW5lV2lkdGggPiAwKSBjdHguc3Ryb2tlKCk7XG4gIH1cblxuICBwcml2YXRlIHJvdW5kUmVjdChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHc6IG51bWJlcixcbiAgICBoOiBudW1iZXIsXG4gICAgcjogbnVtYmVyXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHJhZGl1cyA9IE1hdGgubWluKHIsIHcgKiAwLjUsIGggKiAwLjUpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHggKyByYWRpdXMsIHkpO1xuICAgIGN0eC5hcmNUbyh4ICsgdywgeSwgeCArIHcsIHkgKyBoLCByYWRpdXMpO1xuICAgIGN0eC5hcmNUbyh4ICsgdywgeSArIGgsIHgsIHkgKyBoLCByYWRpdXMpO1xuICAgIGN0eC5hcmNUbyh4LCB5ICsgaCwgeCwgeSwgcmFkaXVzKTtcbiAgICBjdHguYXJjVG8oeCwgeSwgeCArIHcsIHksIHJhZGl1cyk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFNUT1JBR0VfS0VZX0JFU1RfVElNRSB9IGZyb20gJy4vY29uc3RhbnRzJztcblxuaW50ZXJmYWNlIEJlc3RUaW1lUmVjb3JkIHtcbiAgYmVzdFRpbWU6IG51bWJlciB8IG51bGw7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiByZWFkQmVzdFRpbWVTeW5jKCk6IG51bWJlciB8IG51bGwge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IHdpbmRvdy5sb2NhbFN0b3JhZ2UuZ2V0SXRlbShTVE9SQUdFX0tFWV9CRVNUX1RJTUUpO1xuICAgIGlmICghcmF3KSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCB2YWwgPSBOdW1iZXIocmF3KTtcbiAgICBpZiAoTnVtYmVyLmlzRmluaXRlKHZhbCkgJiYgdmFsID4gMCAmJiB2YWwgPD0gNjApIHtcbiAgICAgIHJldHVybiB2YWw7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgc3RvcmFnZSBhY2Nlc3MgZXJyb3JzIGluIHJlc3RyaWN0ZWQgZW52aXJvbm1lbnRzXG4gIH1cbiAgcmV0dXJuIG51bGw7XG59XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkQmVzdFRpbWUoKTogUHJvbWlzZTxudW1iZXIgfCBudWxsPiB7XG4gIGNvbnN0IGxvY2FsVmFsID0gcmVhZEJlc3RUaW1lU3luYygpO1xuICB0cnkge1xuICAgIGNvbnN0IHJlbW90ZSA9IGF3YWl0IGxvYWRTdGF0ZTxCZXN0VGltZVJlY29yZD4oU1RPUkFHRV9LRVlfQkVTVF9USU1FLCB7XG4gICAgICBiZXN0VGltZTogbG9jYWxWYWwsXG4gICAgfSk7XG4gICAgY29uc3QgcmVtb3RlVmFsID1cbiAgICAgIHJlbW90ZSAmJiB0eXBlb2YgcmVtb3RlLmJlc3RUaW1lID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUocmVtb3RlLmJlc3RUaW1lKVxuICAgICAgICA/IHJlbW90ZS5iZXN0VGltZVxuICAgICAgICA6IG51bGw7XG4gICAgaWYgKGxvY2FsVmFsICE9PSBudWxsICYmIHJlbW90ZVZhbCAhPT0gbnVsbCkge1xuICAgICAgcmV0dXJuIE1hdGgubWluKGxvY2FsVmFsLCByZW1vdGVWYWwpO1xuICAgIH1cbiAgICByZXR1cm4gcmVtb3RlVmFsID8/IGxvY2FsVmFsO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbG9jYWxWYWw7XG4gIH1cbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHNhdmVCZXN0VGltZShzZWNvbmRzOiBudW1iZXIpOiB2b2lkIHtcbiAgY29uc3Qgcm91bmRlZCA9IE1hdGgucm91bmQoc2Vjb25kcyAqIDEwMCkgLyAxMDA7XG4gIHRyeSB7XG4gICAgd2luZG93LmxvY2FsU3RvcmFnZS5zZXRJdGVtKFNUT1JBR0VfS0VZX0JFU1RfVElNRSwgcm91bmRlZC50b0ZpeGVkKDIpKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIHN0b3JhZ2UgZXJyb3JzXG4gIH1cbiAgdm9pZCBzYXZlU3RhdGU8QmVzdFRpbWVSZWNvcmQ+KFNUT1JBR0VfS0VZX0JFU1RfVElNRSwgeyBiZXN0VGltZTogcm91bmRlZCB9KS5jYXRjaCgoKSA9PiB7XG4gICAgLy8gSWdub3JlIHJlbW90ZSBzYXZlIGZhaWx1cmVzXG4gIH0pO1xufVxuIiwgImltcG9ydCB7XG4gIEFTU0VUUyxcbiAgQkFTRV9TUEVFRCxcbiAgQk9PU1RfU1BFRUQsXG4gIENPVU5URE9XTl9TVEVQX1NFQ09ORFMsXG4gIENVVElOX0RVUkFUSU9OLFxuICBDVVRJTl9FWFBSRVNTSU9OX0xJU1QsXG4gIEdPQUxfQ0xFQVJfWk9ORSxcbiAgSElUX1pfTUFYLFxuICBISVRfWl9NSU4sXG4gIElOUFVUX0NPT0xET1dOX01TLFxuICBJTlZJTkNJQkxFX0RVUkFUSU9OLFxuICBKVU1QX0dSQVZJVFksXG4gIEpVTVBfVkVMT0NJVFksXG4gIExBTkVfTE9DS19aLFxuICBMT0dJQ0FMX0hFSUdIVCxcbiAgTE9HSUNBTF9XSURUSCxcbiAgTE9XX09CU1RBQ0xFX0NMRUFSX0hFSUdIVCxcbiAgUEFMRVRURSxcbiAgUkVDT1ZFUllfTUFSS19JTlRFUlZBTCxcbiAgUkVDT1ZFUllfTUFSS19TVEFSVCxcbiAgU09CQV9CSUtFX0FQUFJPQUNIX1NQRUVELFxuICBTT0JBX0JJS0VfU1BBV05fWixcbiAgU1BBV05fU1RBUlRfRElTVEFOQ0UsXG4gIFNQRUNJQUxfR0FJTl9TVEVQLFxuICBTUEVDSUFMX0dBVUdFX0lOSVRJQUwsXG4gIFNQRUNJQUxfR0FVR0VfTUFYLFxuICBTUEVDSUFMX01BWF9TVEFHRVMsXG4gIFNQRUNJQUxfU1RBR0VfVU5JVCxcbiAgU1RVTl9EVVJBVElPTixcbiAgVElNRV9MSU1JVCxcbiAgVE9UQUxfRElTVEFOQ0UsXG4gIFZJU0lCTEVfRElTVEFOQ0UsXG4gIGdldEJvb3N0RHVyYXRpb25Gb3JTdGFnZXMsXG59IGZyb20gJy4vY29uc3RhbnRzJztcbmltcG9ydCB7IFN0cmVldFJlbmRlcmVyLCBwcm9qZWN0UG9pbnQgfSBmcm9tICcuL3JlbmRlcmVyJztcbmltcG9ydCB7IGxvYWRCZXN0VGltZSwgcmVhZEJlc3RUaW1lU3luYywgc2F2ZUJlc3RUaW1lIH0gZnJvbSAnLi9zdG9yYWdlJztcbmltcG9ydCB7XG4gIEN1dGluRXhwcmVzc2lvbixcbiAgRmxvYXRpbmdUZXh0LFxuICBGbHlpbmdPYnN0YWNsZSxcbiAgR2FtZUhhbmRsZSxcbiAgR2FtZVBoYXNlLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgSGFuZGJhbGxFZmZlY3QsXG4gIExhbmVJbmRleCxcbiAgT2JzdGFjbGUsXG4gIE9ic3RhY2xlS2luZCxcbiAgUGFydGljbGUsXG4gIFBsYXllclN0YXRlLFxuICBSZWNvdmVyeU1hcmssXG4gIFNwZWNpYWxTdG9ja1N0YWdlLFxufSBmcm9tICcuL3R5cGVzJztcblxuZnVuY3Rpb24gZm9ybWF0Qm9vc3RTZWNvbmRzKHNlYzogbnVtYmVyKTogc3RyaW5nIHtcbiAgcmV0dXJuIE51bWJlci5pc0ludGVnZXIoc2VjKSA/IGAke3NlY31cdTc5RDJgIDogYCR7c2VjLnRvRml4ZWQoMSl9XHU3OUQyYDtcbn1cblxuZnVuY3Rpb24gaXNKdW1wYWJsZU9ic3RhY2xlKGtpbmQ6IE9ic3RhY2xlS2luZCk6IGJvb2xlYW4ge1xuICByZXR1cm4gKFxuICAgIGtpbmQgPT09ICdjcmF0ZScgfHxcbiAgICBraW5kID09PSAncHVkZGxlJyB8fFxuICAgIGtpbmQgPT09ICdjYXQnIHx8XG4gICAga2luZCA9PT0gJ2RvZycgfHxcbiAgICBraW5kID09PSAncGlnZW9uJ1xuICApO1xufVxuXG5mdW5jdGlvbiBpc0xpdmluZ09ic3RhY2xlKGtpbmQ6IE9ic3RhY2xlS2luZCk6IGJvb2xlYW4ge1xuICByZXR1cm4gKFxuICAgIGtpbmQgPT09ICdjYXQnIHx8XG4gICAga2luZCA9PT0gJ2RvZycgfHxcbiAgICBraW5kID09PSAncGlnZW9uJyB8fFxuICAgIGtpbmQgPT09ICdjcm93JyB8fFxuICAgIGtpbmQgPT09ICdvamlzYW4nIHx8XG4gICAga2luZCA9PT0gJ3NvYmFfYmlrZSdcbiAgKTtcbn1cblxuaW50ZXJmYWNlIERvbVJlZnMge1xuICBzdGFnZTogSFRNTEVsZW1lbnQ7XG4gIGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQ7XG4gIHRpdGxlU2NyZWVuOiBIVE1MRWxlbWVudDtcbiAgaG93dG9Nb2RhbDogSFRNTEVsZW1lbnQ7XG4gIGh1ZDogSFRNTEVsZW1lbnQ7XG4gIGNvbnRyb2xzOiBIVE1MRWxlbWVudDtcbiAgY291bnRkb3duT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIGNvdW50ZG93bk51bWJlcjogSFRNTEVsZW1lbnQ7XG4gIGN1dGluT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIGN1dGluQmFuZDogSFRNTEVsZW1lbnQ7XG4gIGN1dGluU3RyZWFrczogSFRNTEVsZW1lbnQ7XG4gIHBhdXNlTW9kYWw6IEhUTUxFbGVtZW50O1xuICBnb2FsU2NyZWVuOiBIVE1MRWxlbWVudDtcbiAgdGltZXVwU2NyZWVuOiBIVE1MRWxlbWVudDtcbiAgdGl0bGVCZXN0V3JhcDogSFRNTEVsZW1lbnQ7XG4gIHRpdGxlQmVzdFZhbHVlOiBIVE1MRWxlbWVudDtcbiAgaHVkVGltZTogSFRNTEVsZW1lbnQ7XG4gIGh1ZERpc3Q6IEhUTUxFbGVtZW50O1xuICBodWRQcm9ncmVzc0ZpbGw6IEhUTUxFbGVtZW50O1xuICBodWRQcm9ncmVzc1J1bm5lcjogSFRNTEVsZW1lbnQ7XG4gIGh1ZFN0YXR1c0JhZGdlOiBIVE1MRWxlbWVudDtcbiAgYnRuU3RhcnQ6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5Ib3d0bzogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0bkhvd3RvQ2xvc2U6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5QYXVzZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0blJlc3VtZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0blBhdXNlUmV0cnk6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5QYXVzZVRpdGxlOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgYnRuTGVmdDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0bkp1bXA6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5SaWdodDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0blNwZWNpYWw6IEhUTUxCdXR0b25FbGVtZW50O1xuICBzcGVjaWFsVGl0bGU6IEhUTUxFbGVtZW50O1xuICBzcGVjaWFsRHVyYXRpb246IEhUTUxFbGVtZW50O1xuICBzcGVjaWFsUGN0OiBIVE1MRWxlbWVudDtcbiAgc3BlY2lhbEdhaW5Qb3A6IEhUTUxFbGVtZW50O1xuICBidG5Hb2FsUmV0cnk6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5Hb2FsVGl0bGU6IEhUTUxCdXR0b25FbGVtZW50O1xuICBidG5UaW1ldXBSZXRyeTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIGJ0blRpbWV1cFRpdGxlOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgZ29hbFRpbWVWYWx1ZTogSFRNTEVsZW1lbnQ7XG4gIGdvYWxCZXN0VmFsdWU6IEhUTUxFbGVtZW50O1xuICBnb2FsTmV3UmVjb3JkOiBIVE1MRWxlbWVudDtcbiAgdGltZXVwUmVtYWluVmFsdWU6IEhUTUxFbGVtZW50O1xufVxuXG5leHBvcnQgY2xhc3MgUnVubmVyR2FtZSB7XG4gIHByaXZhdGUgZG9tOiBEb21SZWZzO1xuICBwcml2YXRlIHJlbmRlcmVyOiBTdHJlZXRSZW5kZXJlcjtcbiAgcHJpdmF0ZSByYWZJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFRpbWVzdGFtcCA9IDA7XG5cbiAgcHJpdmF0ZSBwaGFzZTogR2FtZVBoYXNlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBzaW1UaW1lID0gMDtcbiAgcHJpdmF0ZSBkaXN0YW5jZSA9IDA7XG4gIHByaXZhdGUgdGltZVJlbWFpbmluZyA9IFRJTUVfTElNSVQ7XG4gIHByaXZhdGUgYmVzdFRpbWU6IG51bWJlciB8IG51bGwgPSByZWFkQmVzdFRpbWVTeW5jKCk7XG4gIHByaXZhdGUgaXNOZXdSZWNvcmQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzcGVjaWFsR2F1Z2UgPSBTUEVDSUFMX0dBVUdFX0lOSVRJQUw7XG4gIHByaXZhdGUgYWN0aXZlQm9vc3RTdGFnZTogU3BlY2lhbFN0b2NrU3RhZ2UgPSAwO1xuICBwcml2YXRlIHNwZWNpYWxBY3RpdmF0aW9ucyA9IDA7XG4gIHByaXZhdGUgY291bnRkb3duVGltZXIgPSAwO1xuICBwcml2YXRlIGN1dGluVGltZXIgPSAwO1xuICBwcml2YXRlIGN1dGluUXVldWU6IEN1dGluRXhwcmVzc2lvbltdID0gW107XG4gIHByaXZhdGUgbGFzdEN1dGluRXhwcmVzc2lvbjogQ3V0aW5FeHByZXNzaW9uIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgY3VycmVudEN1dGluRXhwcmVzc2lvbjogQ3V0aW5FeHByZXNzaW9uID0gJ2V4cGVjdGF0aW9uJztcbiAgcHJpdmF0ZSBjdXRpbkhpc3Rvcnk6IEN1dGluRXhwcmVzc2lvbltdID0gW107XG4gIHByaXZhdGUgaG93dG9PcGVuID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBwbGF5ZXI6IFBsYXllclN0YXRlID0gdGhpcy5jcmVhdGVJbml0aWFsUGxheWVyKCk7XG4gIHByaXZhdGUgb2JzdGFjbGVzOiBPYnN0YWNsZVtdID0gW107XG4gIHByaXZhdGUgcmVjb3ZlcnlNYXJrczogUmVjb3ZlcnlNYXJrW10gPSBbXTtcbiAgcHJpdmF0ZSBmbHlpbmdPYnN0YWNsZXM6IEZseWluZ09ic3RhY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSBwYXJ0aWNsZXM6IFBhcnRpY2xlW10gPSBbXTtcbiAgcHJpdmF0ZSBmbG9hdGluZ1RleHRzOiBGbG9hdGluZ1RleHRbXSA9IFtdO1xuICBwcml2YXRlIGhhbmRiYWxsOiBIYW5kYmFsbEVmZmVjdCA9IHsgYWN0aXZlOiBmYWxzZSwgejogMCwgc3BpbjogMCwgcmluZ3M6IFtdIH07XG5cbiAgcHJpdmF0ZSBuZXh0T2JzdGFjbGVJZCA9IDE7XG4gIHByaXZhdGUgbmV4dFJlY292ZXJ5TWFya0lkID0gMTtcbiAgcHJpdmF0ZSBuZXh0U3Bhd25Xb3JsZERpc3QgPSBTUEFXTl9TVEFSVF9ESVNUQU5DRTtcbiAgcHJpdmF0ZSBuZXh0UmVjb3ZlcnlXb3JsZERpc3QgPSBSRUNPVkVSWV9NQVJLX1NUQVJUO1xuICBwcml2YXRlIGxhc3RPcGVuTGFuZTogTGFuZUluZGV4ID0gMDtcbiAgcHJpdmF0ZSB3YXZlQ291bnQgPSAwO1xuICBwcml2YXRlIG9ic3RhY2xlQmFnOiBPYnN0YWNsZUtpbmRbXSA9IFtdO1xuICBwcml2YXRlIHNlZW5PYnN0YWNsZUtpbmRzID0gbmV3IFNldDxPYnN0YWNsZUtpbmQ+KCk7XG5cbiAgLy8gSW5wdXQgY29uZmxpY3QgZ3VhcmRzXG4gIHByaXZhdGUgbGFzdExhbmVJbnB1dEF0ID0gLTEwMDA7XG4gIHByaXZhdGUgbGFzdEp1bXBJbnB1dEF0ID0gLTEwMDA7XG4gIHByaXZhdGUgYWN0aXZlUG9pbnRlcklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwb2ludGVyU3RhcnRYID0gMDtcbiAgcHJpdmF0ZSBwb2ludGVyU3RhcnRZID0gMDtcbiAgcHJpdmF0ZSBwb2ludGVyU3RhcnRUaW1lID0gMDtcbiAgcHJpdmF0ZSBwb2ludGVyR2VzdHVyZUNvbnN1bWVkID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBsb2FkZWRBc3NldHM6IFJlY29yZDxzdHJpbmcsIGJvb2xlYW4+ID0ge1xuICAgIGV4cGVjdGF0aW9uOiBmYWxzZSxcbiAgICBjdXRpbjogZmFsc2UsXG4gICAgY3V0aW5EZXRlcm1pbmVkOiBmYWxzZSxcbiAgICBjdXRpblNoeTogZmFsc2UsXG4gICAgY3V0aW5TbWlsZTogZmFsc2UsXG4gICAgc21pbGU6IGZhbHNlLFxuICAgIHNhZG5lc3M6IGZhbHNlLFxuICB9O1xuXG4gIGNvbnN0cnVjdG9yKGRvbTogRG9tUmVmcykge1xuICAgIHRoaXMuZG9tID0gZG9tO1xuICAgIHRoaXMuZG9tLmNhbnZhcy53aWR0aCA9IExPR0lDQUxfV0lEVEg7XG4gICAgdGhpcy5kb20uY2FudmFzLmhlaWdodCA9IExPR0lDQUxfSEVJR0hUO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuZG9tLmNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICAgIGlmICghY3R4KSB7XG4gICAgICB0aHJvdyBuZXcgRXJyb3IoJ0ZhaWxlZCB0byBpbml0aWFsaXplIDJEIGNhbnZhcyBjb250ZXh0Jyk7XG4gICAgfVxuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgU3RyZWV0UmVuZGVyZXIoY3R4KTtcblxuICAgIHRoaXMucHJlbG9hZEFzc2V0cygpO1xuICAgIHRoaXMuYmluZEV2ZW50cygpO1xuICAgIHRoaXMuc3luY0Jlc3RUaW1lQXN5bmMoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlSW5pdGlhbFBsYXllcigpOiBQbGF5ZXJTdGF0ZSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIGxhbmU6IDAsXG4gICAgICB2aXN1YWxMYW5lOiAwLFxuICAgICAganVtcEhlaWdodDogMCxcbiAgICAgIGp1bXBWZWw6IDAsXG4gICAgICBpc0p1bXBpbmc6IGZhbHNlLFxuICAgICAgc3R1blRpbWVyOiAwLFxuICAgICAgaW52aW5jaWJsZVRpbWVyOiAwLFxuICAgICAgYm9vc3RUaW1lcjogMCxcbiAgICAgIHJ1bkN5Y2xlOiAwLFxuICAgICAgaGl0Rmxhc2hUaW1lcjogMCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBwcmVsb2FkQXNzZXRzKCk6IHZvaWQge1xuICAgIGNvbnN0IGVudHJpZXMgPSBPYmplY3QuZW50cmllcyhBU1NFVFMpIGFzIEFycmF5PFtrZXlvZiB0eXBlb2YgQVNTRVRTLCBzdHJpbmddPjtcbiAgICBmb3IgKGNvbnN0IFtrZXksIHNyY10gb2YgZW50cmllcykge1xuICAgICAgY29uc3QgaW1nID0gbmV3IEltYWdlKCk7XG4gICAgICBpbWcub25sb2FkID0gKCkgPT4ge1xuICAgICAgICB0aGlzLmxvYWRlZEFzc2V0c1trZXldID0gaW1nLm5hdHVyYWxXaWR0aCA+IDA7XG4gICAgICB9O1xuICAgICAgaW1nLm9uZXJyb3IgPSAoKSA9PiB7XG4gICAgICAgIHRoaXMubG9hZGVkQXNzZXRzW2tleV0gPSBmYWxzZTtcbiAgICAgIH07XG4gICAgICBpbWcuc3JjID0gc3JjO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgc3luY0Jlc3RUaW1lQXN5bmMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgY29uc3QgbG9hZGVkID0gYXdhaXQgbG9hZEJlc3RUaW1lKCk7XG4gICAgaWYgKGxvYWRlZCAhPT0gbnVsbCAmJiAodGhpcy5iZXN0VGltZSA9PT0gbnVsbCB8fCBsb2FkZWQgPCB0aGlzLmJlc3RUaW1lKSkge1xuICAgICAgdGhpcy5iZXN0VGltZSA9IGxvYWRlZDtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHN0YXJ0TG9vcCgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5yYWZJZCAhPT0gbnVsbCkgcmV0dXJuO1xuICAgIHRoaXMubGFzdFRpbWVzdGFtcCA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgIGNvbnN0IHRpY2sgPSAobm93OiBudW1iZXIpID0+IHtcbiAgICAgIGNvbnN0IHJhd0R0ID0gKG5vdyAtIHRoaXMubGFzdFRpbWVzdGFtcCkgLyAxMDAwO1xuICAgICAgdGhpcy5sYXN0VGltZXN0YW1wID0gbm93O1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbihNYXRoLm1heChyYXdEdCwgMCksIDAuMSk7XG4gICAgICB0aGlzLnVwZGF0ZShkdCk7XG4gICAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gICAgICB0aGlzLnJhZklkID0gd2luZG93LnJlcXVlc3RBbmltYXRpb25GcmFtZSh0aWNrKTtcbiAgICB9O1xuICAgIHRoaXMucmFmSWQgPSB3aW5kb3cucmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgcHVibGljIGRlc3Ryb3koKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucmFmSWQgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnJhZklkKTtcbiAgICAgIHRoaXMucmFmSWQgPSBudWxsO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBnZXRIYW5kbGUoKTogR2FtZUhhbmRsZSB7XG4gICAgLy8gZXNsaW50LWRpc2FibGUtbmV4dC1saW5lIEB0eXBlc2NyaXB0LWVzbGludC9uby10aGlzLWFsaWFzXG4gICAgY29uc3QgZ2FtZVJlZiA9IHRoaXM7XG4gICAgcmV0dXJuIHtcbiAgICAgIGdldCBzdGF0ZSgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgICAgIHJldHVybiBnYW1lUmVmLmdldFN0YXRlU25hcHNob3QoKTtcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHRoaXMuc2ltKHNlY29uZHMpLFxuICAgICAgcGF1c2U6ICgpID0+IHRoaXMucGF1c2UoKSxcbiAgICAgIHJlc3VtZTogKCkgPT4gdGhpcy5yZXN1bWUoKSxcbiAgICAgIHN0YXJ0UnVuOiAoKSA9PiB0aGlzLnN0YXJ0UnVuKCksXG4gICAgICB0cmlnZ2VyU3BlY2lhbDogKCkgPT4gdGhpcy50cmlnZ2VyU3BlY2lhbCgpLFxuICAgICAgbW92ZUxhbmU6IChkZWx0YTogLTEgfCAxKSA9PiB0aGlzLm1vdmVMYW5lKGRlbHRhLCB0cnVlKSxcbiAgICAgIGp1bXA6ICgpID0+IHRoaXMuanVtcCh0cnVlKSxcbiAgICAgIGdvVG9UaXRsZTogKCkgPT4gdGhpcy5nb1RvVGl0bGUoKSxcbiAgICAgIGRlYnVnRm9yY2VHb2FsOiAoZWxhcHNlZD86IG51bWJlcikgPT4gdGhpcy5kZWJ1Z0ZvcmNlR29hbChlbGFwc2VkKSxcbiAgICAgIGRlYnVnRm9yY2VUaW1lVXA6ICgpID0+IHRoaXMuZGVidWdGb3JjZVRpbWVVcCgpLFxuICAgICAgZGVidWdUcmlnZ2VyQ3V0aW46IChleHByPzogQ3V0aW5FeHByZXNzaW9uKSA9PiB0aGlzLmRlYnVnVHJpZ2dlckN1dGluKGV4cHIpLFxuICAgICAgZGVidWdTZXRTcGVjaWFsR2F1Z2U6ICh2YWx1ZTogbnVtYmVyKSA9PiB0aGlzLmRlYnVnU2V0U3BlY2lhbEdhdWdlKHZhbHVlKSxcbiAgICAgIGRlYnVnQWRkU3BlY2lhbEdhdWdlOiAoYW1vdW50PzogbnVtYmVyLCBzb3VyY2U/OiAnanVtcCcgfCAnbWFyaycpID0+XG4gICAgICAgIHRoaXMuZGVidWdBZGRTcGVjaWFsR2F1Z2UoYW1vdW50LCBzb3VyY2UpLFxuICAgIH07XG4gIH1cblxuICBwcml2YXRlIGdldFN0b2NrU3RhZ2VzKCk6IFNwZWNpYWxTdG9ja1N0YWdlIHtcbiAgICBjb25zdCBzdGFnZXMgPSBNYXRoLmZsb29yKHRoaXMuc3BlY2lhbEdhdWdlIC8gU1BFQ0lBTF9TVEFHRV9VTklUKTtcbiAgICByZXR1cm4gTWF0aC5tYXgoMCwgTWF0aC5taW4oU1BFQ0lBTF9NQVhfU1RBR0VTLCBzdGFnZXMpKSBhcyBTcGVjaWFsU3RvY2tTdGFnZTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRTdGF0ZVNuYXBzaG90KCk6IEdhbWVTdGF0ZVNuYXBzaG90IHtcbiAgICBjb25zdCBzY3JlZW46ICd0aXRsZScgfCAncGxheWluZycgfCAnZ2FtZW92ZXInID1cbiAgICAgIHRoaXMucGhhc2UgPT09ICd0aXRsZSdcbiAgICAgICAgPyAndGl0bGUnXG4gICAgICAgIDogdGhpcy5waGFzZSA9PT0gJ2dvYWwnIHx8IHRoaXMucGhhc2UgPT09ICd0aW1ldXAnXG4gICAgICAgICAgPyAnZ2FtZW92ZXInXG4gICAgICAgICAgOiAncGxheWluZyc7XG4gICAgY29uc3QgcHQgPSBwcm9qZWN0UG9pbnQoMCwgdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSk7XG4gICAgY29uc3Qgc3RvY2tTdGFnZXMgPSB0aGlzLmdldFN0b2NrU3RhZ2VzKCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbixcbiAgICAgIHBoYXNlOiB0aGlzLnBoYXNlLFxuICAgICAgc2NvcmU6IE1hdGguZmxvb3IodGhpcy5kaXN0YW5jZSksXG4gICAgICBsaXZlczogdGhpcy5waGFzZSA9PT0gJ3RpbWV1cCcgPyAwIDogMSxcbiAgICAgIGRpc3RhbmNlOiBOdW1iZXIodGhpcy5kaXN0YW5jZS50b0ZpeGVkKDIpKSxcbiAgICAgIHJlbWFpbmluZ0Rpc3RhbmNlOiBOdW1iZXIoTWF0aC5tYXgoMCwgVE9UQUxfRElTVEFOQ0UgLSB0aGlzLmRpc3RhbmNlKS50b0ZpeGVkKDIpKSxcbiAgICAgIHRpbWVSZW1haW5pbmc6IE51bWJlcihNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcpLnRvRml4ZWQoMikpLFxuICAgICAgZWxhcHNlZFRpbWU6IE51bWJlcigoVElNRV9MSU1JVCAtIHRoaXMudGltZVJlbWFpbmluZykudG9GaXhlZCgyKSksXG4gICAgICBiZXN0VGltZTogdGhpcy5iZXN0VGltZSxcbiAgICAgIHNwZWNpYWxVc2VkOiBzdG9ja1N0YWdlcyA9PT0gMCB8fCB0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMCxcbiAgICAgIHNwZWNpYWxHYXVnZTogdGhpcy5zcGVjaWFsR2F1Z2UsXG4gICAgICBzcGVjaWFsR2F1Z2VNYXg6IFNQRUNJQUxfR0FVR0VfTUFYLFxuICAgICAgc3BlY2lhbFN0b2NrU3RhZ2VzOiBzdG9ja1N0YWdlcyxcbiAgICAgIHNwZWNpYWxBY3RpdmF0YWJsZUR1cmF0aW9uOiBnZXRCb29zdER1cmF0aW9uRm9yU3RhZ2VzKHN0b2NrU3RhZ2VzKSxcbiAgICAgIGFjdGl2ZUJvb3N0U3RhZ2U6IHRoaXMucGxheWVyLmJvb3N0VGltZXIgPiAwID8gdGhpcy5hY3RpdmVCb29zdFN0YWdlIDogMCxcbiAgICAgIHNwZWNpYWxBY3RpdmF0aW9uczogdGhpcy5zcGVjaWFsQWN0aXZhdGlvbnMsXG4gICAgICBjdXRpbkFjdGl2ZTogdGhpcy5waGFzZSA9PT0gJ3BsYXlpbmcnICYmIHRoaXMuY3V0aW5UaW1lciA+IDAsXG4gICAgICBjdXRpblRpbWVyOiBOdW1iZXIodGhpcy5jdXRpblRpbWVyLnRvRml4ZWQoMykpLFxuICAgICAgY3V0aW5FeHByZXNzaW9uOiB0aGlzLmN1cnJlbnRDdXRpbkV4cHJlc3Npb24sXG4gICAgICBjdXRpbkhpc3Rvcnk6IFsuLi50aGlzLmN1dGluSGlzdG9yeV0sXG4gICAgICBjdXRpblF1ZXVlUmVtYWluaW5nOiBbLi4udGhpcy5jdXRpblF1ZXVlXSxcbiAgICAgIGhhbmRiYWxsQWN0aXZlOiB0aGlzLmhhbmRiYWxsLmFjdGl2ZSxcbiAgICAgIGlzUGF1c2VkOiB0aGlzLnBoYXNlID09PSAncGF1c2VkJyxcbiAgICAgIGxvYWRlZEFzc2V0czogeyAuLi50aGlzLmxvYWRlZEFzc2V0cyB9LFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IE1hdGgucm91bmQocHQueCksXG4gICAgICAgIHk6IE1hdGgucm91bmQocHQueSAtIHRoaXMucGxheWVyLmp1bXBIZWlnaHQgKiAxMjUpLFxuICAgICAgICBsYW5lOiB0aGlzLnBsYXllci5sYW5lLFxuICAgICAgICBpc0p1bXBpbmc6IHRoaXMucGxheWVyLmlzSnVtcGluZyxcbiAgICAgICAgc3R1blRpbWVyOiBOdW1iZXIodGhpcy5wbGF5ZXIuc3R1blRpbWVyLnRvRml4ZWQoMikpLFxuICAgICAgICBpbnZpbmNpYmxlVGltZXI6IE51bWJlcih0aGlzLnBsYXllci5pbnZpbmNpYmxlVGltZXIudG9GaXhlZCgyKSksXG4gICAgICAgIGJvb3N0VGltZXI6IE51bWJlcih0aGlzLnBsYXllci5ib29zdFRpbWVyLnRvRml4ZWQoMikpLFxuICAgICAgfSxcbiAgICAgIG9ic3RhY2xlQ291bnQ6IHRoaXMub2JzdGFjbGVzLmxlbmd0aCxcbiAgICAgIHJlY292ZXJ5TWFya0NvdW50OiB0aGlzLnJlY292ZXJ5TWFya3MubGVuZ3RoLFxuICAgICAgc2Vlbk9ic3RhY2xlS2luZHM6IEFycmF5LmZyb20odGhpcy5zZWVuT2JzdGFjbGVLaW5kcyksXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlcCA9IDEgLyA2MDtcbiAgICBsZXQgcmVtYWluaW5nID0gTWF0aC5tYXgoMCwgc2Vjb25kcyk7XG4gICAgd2hpbGUgKHJlbWFpbmluZyA+IDFlLTYpIHtcbiAgICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oc3RlcCwgcmVtYWluaW5nKTtcbiAgICAgIHRoaXMudXBkYXRlKGR0KTtcbiAgICAgIHJlbWFpbmluZyAtPSBkdDtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0UnVuKCk6IHZvaWQge1xuICAgIHRoaXMuaG93dG9PcGVuID0gZmFsc2U7XG4gICAgdGhpcy5waGFzZSA9ICdjb3VudGRvd24nO1xuICAgIHRoaXMuY291bnRkb3duVGltZXIgPSBDT1VOVERPV05fU1RFUF9TRUNPTkRTICogMztcbiAgICB0aGlzLmN1dGluVGltZXIgPSAwO1xuICAgIHRoaXMuZGlzdGFuY2UgPSAwO1xuICAgIHRoaXMudGltZVJlbWFpbmluZyA9IFRJTUVfTElNSVQ7XG4gICAgdGhpcy5pc05ld1JlY29yZCA9IGZhbHNlO1xuICAgIHRoaXMuc3BlY2lhbEdhdWdlID0gU1BFQ0lBTF9HQVVHRV9JTklUSUFMO1xuICAgIHRoaXMuYWN0aXZlQm9vc3RTdGFnZSA9IDA7XG4gICAgdGhpcy5zcGVjaWFsQWN0aXZhdGlvbnMgPSAwO1xuICAgIHRoaXMucGxheWVyID0gdGhpcy5jcmVhdGVJbml0aWFsUGxheWVyKCk7XG4gICAgdGhpcy5vYnN0YWNsZXMgPSBbXTtcbiAgICB0aGlzLnJlY292ZXJ5TWFya3MgPSBbXTtcbiAgICB0aGlzLmZseWluZ09ic3RhY2xlcyA9IFtdO1xuICAgIHRoaXMucGFydGljbGVzID0gW107XG4gICAgdGhpcy5mbG9hdGluZ1RleHRzID0gW107XG4gICAgdGhpcy5oYW5kYmFsbCA9IHsgYWN0aXZlOiBmYWxzZSwgejogMCwgc3BpbjogMCwgcmluZ3M6IFtdIH07XG4gICAgdGhpcy5uZXh0U3Bhd25Xb3JsZERpc3QgPSBTUEFXTl9TVEFSVF9ESVNUQU5DRTtcbiAgICB0aGlzLm5leHRSZWNvdmVyeVdvcmxkRGlzdCA9IFJFQ09WRVJZX01BUktfU1RBUlQ7XG4gICAgdGhpcy5sYXN0T3BlbkxhbmUgPSAwO1xuICAgIHRoaXMud2F2ZUNvdW50ID0gMDtcbiAgICB0aGlzLm9ic3RhY2xlQmFnID0gW107XG4gICAgdGhpcy5zZWVuT2JzdGFjbGVLaW5kcy5jbGVhcigpO1xuICAgIHRoaXMucmVmaWxsT2JzdGFjbGVCYWcoKTtcbiAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgdGhpcy5wb2ludGVyR2VzdHVyZUNvbnN1bWVkID0gZmFsc2U7XG4gICAgdGhpcy5kb20uc3BlY2lhbEdhaW5Qb3AuY2xhc3NMaXN0LnJlbW92ZSgncG9wJyk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gIH1cblxuICBwdWJsaWMgZ29Ub1RpdGxlKCk6IHZvaWQge1xuICAgIHRoaXMuaG93dG9PcGVuID0gZmFsc2U7XG4gICAgdGhpcy5waGFzZSA9ICd0aXRsZSc7XG4gICAgdGhpcy5jdXRpblRpbWVyID0gMDtcbiAgICB0aGlzLmRpc3RhbmNlID0gMDtcbiAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSBUSU1FX0xJTUlUO1xuICAgIHRoaXMuc3BlY2lhbEdhdWdlID0gU1BFQ0lBTF9HQVVHRV9JTklUSUFMO1xuICAgIHRoaXMuYWN0aXZlQm9vc3RTdGFnZSA9IDA7XG4gICAgdGhpcy5zcGVjaWFsQWN0aXZhdGlvbnMgPSAwO1xuICAgIHRoaXMucGxheWVyID0gdGhpcy5jcmVhdGVJbml0aWFsUGxheWVyKCk7XG4gICAgdGhpcy5vYnN0YWNsZXMgPSBbXTtcbiAgICB0aGlzLnJlY292ZXJ5TWFya3MgPSBbXTtcbiAgICB0aGlzLmZseWluZ09ic3RhY2xlcyA9IFtdO1xuICAgIHRoaXMucGFydGljbGVzID0gW107XG4gICAgdGhpcy5mbG9hdGluZ1RleHRzID0gW107XG4gICAgdGhpcy5oYW5kYmFsbCA9IHsgYWN0aXZlOiBmYWxzZSwgejogMCwgc3BpbjogMCwgcmluZ3M6IFtdIH07XG4gICAgdGhpcy5vYnN0YWNsZUJhZyA9IFtdO1xuICAgIHRoaXMuc2Vlbk9ic3RhY2xlS2luZHMuY2xlYXIoKTtcbiAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgdGhpcy5kb20uc3BlY2lhbEdhaW5Qb3AuY2xhc3NMaXN0LnJlbW92ZSgncG9wJyk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgICB0aGlzLnJlbmRlckZyYW1lKCk7XG4gIH1cblxuICBwdWJsaWMgcGF1c2UoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5waGFzZSA9ICdwYXVzZWQnO1xuICAgICAgdGhpcy5hY3RpdmVQb2ludGVySWQgPSBudWxsO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVzdW1lKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLnBoYXNlID09PSAncGF1c2VkJykge1xuICAgICAgdGhpcy5waGFzZSA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMubGFzdFRpbWVzdGFtcCA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgbW92ZUxhbmUoZGVsdGE6IC0xIHwgMSwgYnlwYXNzQ29vbGRvd24gPSBmYWxzZSk6IGJvb2xlYW4ge1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxheWluZycgfHwgdGhpcy5wbGF5ZXIuc3R1blRpbWVyID4gMCkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAoIWJ5cGFzc0Nvb2xkb3duICYmIG5vdyAtIHRoaXMubGFzdExhbmVJbnB1dEF0IDwgSU5QVVRfQ09PTERPV05fTVMpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3QgbmV4dExhbmUgPSBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgdGhpcy5wbGF5ZXIubGFuZSArIGRlbHRhKSkgYXMgTGFuZUluZGV4O1xuICAgIGlmIChuZXh0TGFuZSA9PT0gdGhpcy5wbGF5ZXIubGFuZSkge1xuICAgICAgcmV0dXJuIGZhbHNlO1xuICAgIH1cbiAgICB0aGlzLmxhc3RMYW5lSW5wdXRBdCA9IG5vdztcbiAgICB0aGlzLnBsYXllci5sYW5lID0gbmV4dExhbmU7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBwdWJsaWMganVtcChieXBhc3NDb29sZG93biA9IGZhbHNlKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGF5aW5nJyB8fCB0aGlzLnBsYXllci5zdHVuVGltZXIgPiAwKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmICh0aGlzLnBsYXllci5pc0p1bXBpbmcpIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgY29uc3Qgbm93ID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgaWYgKCFieXBhc3NDb29sZG93biAmJiBub3cgLSB0aGlzLmxhc3RKdW1wSW5wdXRBdCA8IElOUFVUX0NPT0xET1dOX01TKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHRoaXMubGFzdEp1bXBJbnB1dEF0ID0gbm93O1xuICAgIHRoaXMucGxheWVyLmlzSnVtcGluZyA9IHRydWU7XG4gICAgdGhpcy5wbGF5ZXIuanVtcFZlbCA9IEpVTVBfVkVMT0NJVFk7XG4gICAgdGhpcy5zcGF3bkR1c3RCdXJzdCgwLCA2KTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmaWxsQ3V0aW5RdWV1ZSgpOiB2b2lkIHtcbiAgICBjb25zdCBiYWc6IEN1dGluRXhwcmVzc2lvbltdID0gWy4uLkNVVElOX0VYUFJFU1NJT05fTElTVF07XG4gICAgZm9yIChsZXQgaSA9IGJhZy5sZW5ndGggLSAxOyBpID4gMDsgaS0tKSB7XG4gICAgICBjb25zdCBqID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogKGkgKyAxKSk7XG4gICAgICBjb25zdCB0bXAgPSBiYWdbaV07XG4gICAgICBiYWdbaV0gPSBiYWdbal07XG4gICAgICBiYWdbal0gPSB0bXA7XG4gICAgfVxuICAgIC8vIEd1YXJhbnRlZSBubyBiYWNrLXRvLWJhY2sgcmVwZWF0IGFjcm9zcyBjeWNsZSBib3VuZGFyaWVzXG4gICAgaWYgKHRoaXMubGFzdEN1dGluRXhwcmVzc2lvbiAhPT0gbnVsbCAmJiBiYWdbMF0gPT09IHRoaXMubGFzdEN1dGluRXhwcmVzc2lvbikge1xuICAgICAgY29uc3Qgc3dhcElkeCA9IDEgKyBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoYmFnLmxlbmd0aCAtIDEpKTtcbiAgICAgIGNvbnN0IHRtcCA9IGJhZ1swXTtcbiAgICAgIGJhZ1swXSA9IGJhZ1tzd2FwSWR4XTtcbiAgICAgIGJhZ1tzd2FwSWR4XSA9IHRtcDtcbiAgICB9XG4gICAgdGhpcy5jdXRpblF1ZXVlID0gYmFnO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TmV4dEN1dGluRXhwcmVzc2lvbigpOiBDdXRpbkV4cHJlc3Npb24ge1xuICAgIGlmICh0aGlzLmN1dGluUXVldWUubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLnJlZmlsbEN1dGluUXVldWUoKTtcbiAgICB9XG4gICAgY29uc3QgbmV4dCA9IHRoaXMuY3V0aW5RdWV1ZS5zaGlmdCgpITtcbiAgICB0aGlzLmxhc3RDdXRpbkV4cHJlc3Npb24gPSBuZXh0O1xuICAgIHRoaXMuY3VycmVudEN1dGluRXhwcmVzc2lvbiA9IG5leHQ7XG4gICAgdGhpcy5jdXRpbkhpc3RvcnkucHVzaChuZXh0KTtcbiAgICB0aGlzLmFwcGx5Q3V0aW5FeHByZXNzaW9uKG5leHQpO1xuICAgIHJldHVybiBuZXh0O1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseUN1dGluRXhwcmVzc2lvbihleHByOiBDdXRpbkV4cHJlc3Npb24pOiB2b2lkIHtcbiAgICB0aGlzLmRvbS5jdXRpbkJhbmQuZGF0YXNldC5leHByID0gZXhwcjtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VyU3BlY2lhbCgpOiBib29sZWFuIHtcbiAgICBpZiAoXG4gICAgICB0aGlzLnBoYXNlICE9PSAncGxheWluZycgfHxcbiAgICAgIHRoaXMucGxheWVyLmJvb3N0VGltZXIgPiAwIHx8XG4gICAgICB0aGlzLnBsYXllci5zdHVuVGltZXIgPiAwXG4gICAgKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGNvbnN0IHN0YWdlcyA9IHRoaXMuZ2V0U3RvY2tTdGFnZXMoKTtcbiAgICBpZiAoc3RhZ2VzIDw9IDApIHtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgLy8gQ29uc3VtZSBvbmx5IGZ1bGwgMTAwJSBzdGFnZXM7IGNhcnJ5IG92ZXIgcmVtYWluZGVyICg8IDEwMCUpXG4gICAgdGhpcy5zcGVjaWFsR2F1Z2UgPSBNYXRoLm1heCgwLCB0aGlzLnNwZWNpYWxHYXVnZSAtIHN0YWdlcyAqIFNQRUNJQUxfU1RBR0VfVU5JVCk7XG4gICAgY29uc3QgZHVyYXRpb24gPSBnZXRCb29zdER1cmF0aW9uRm9yU3RhZ2VzKHN0YWdlcyk7XG4gICAgdGhpcy5hY3RpdmVCb29zdFN0YWdlID0gc3RhZ2VzO1xuICAgIHRoaXMuc3BlY2lhbEFjdGl2YXRpb25zKys7XG4gICAgLy8gQ2xlYXIgYW55IGluLXByb2dyZXNzIGp1bXAtb3ZlciBmbGFncyBzaW5jZSB3ZSBhcmUgZW50ZXJpbmcgaW52aW5jaWJsZSBkYXNoXG4gICAgZm9yIChjb25zdCBvYnMgb2YgdGhpcy5vYnN0YWNsZXMpIHtcbiAgICAgIG9icy5jbGVhcmVkSW5BaXIgPSBmYWxzZTtcbiAgICB9XG4gICAgLy8gRHJhdyBuZXh0IHNodWZmbGVkIGV4cHJlc3Npb24gJiBsYXVuY2ggbm9uLWJsb2NraW5nIHNreS1zdHJpcCBjdXQtaW4gKyBpbW1lZGlhdGUgc3RhZ2Utc2NhbGVkIGJvb3N0XG4gICAgdGhpcy5kcmF3TmV4dEN1dGluRXhwcmVzc2lvbigpO1xuICAgIHRoaXMuY3V0aW5UaW1lciA9IENVVElOX0RVUkFUSU9OO1xuICAgIHRoaXMubGF1bmNoSGFuZGJhbGxCb29zdChkdXJhdGlvbik7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgZGVidWdTZXRTcGVjaWFsR2F1Z2UodmFsdWU6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc3BlY2lhbEdhdWdlID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oU1BFQ0lBTF9HQVVHRV9NQVgsIE1hdGgucm91bmQodmFsdWUpKSk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGVidWdBZGRTcGVjaWFsR2F1Z2UoYW1vdW50ID0gU1BFQ0lBTF9HQUlOX1NURVAsIHNvdXJjZTogJ2p1bXAnIHwgJ21hcmsnID0gJ21hcmsnKTogdm9pZCB7XG4gICAgdGhpcy5hZGRTcGVjaWFsR2F1Z2UoYW1vdW50LCBzb3VyY2UpO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBwcml2YXRlIGRlYnVnVHJpZ2dlckN1dGluKGV4cHI/OiBDdXRpbkV4cHJlc3Npb24pOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYXlpbmcnKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIGlmICh0aGlzLnNwZWNpYWxHYXVnZSA8IFNQRUNJQUxfU1RBR0VfVU5JVCkge1xuICAgICAgdGhpcy5zcGVjaWFsR2F1Z2UgPSBTUEVDSUFMX1NUQUdFX1VOSVQ7XG4gICAgfVxuICAgIHRoaXMucGxheWVyLmJvb3N0VGltZXIgPSAwO1xuICAgIHRoaXMuYWN0aXZlQm9vc3RTdGFnZSA9IDA7XG4gICAgdGhpcy5wbGF5ZXIuc3R1blRpbWVyID0gMDtcbiAgICBpZiAoZXhwcikge1xuICAgICAgY29uc3Qgc3RhZ2VzID0gdGhpcy5nZXRTdG9ja1N0YWdlcygpO1xuICAgICAgdGhpcy5zcGVjaWFsR2F1Z2UgPSBNYXRoLm1heCgwLCB0aGlzLnNwZWNpYWxHYXVnZSAtIHN0YWdlcyAqIFNQRUNJQUxfU1RBR0VfVU5JVCk7XG4gICAgICBjb25zdCBkdXJhdGlvbiA9IGdldEJvb3N0RHVyYXRpb25Gb3JTdGFnZXMoc3RhZ2VzKTtcbiAgICAgIHRoaXMuYWN0aXZlQm9vc3RTdGFnZSA9IHN0YWdlcztcbiAgICAgIHRoaXMuc3BlY2lhbEFjdGl2YXRpb25zKys7XG4gICAgICBmb3IgKGNvbnN0IG9icyBvZiB0aGlzLm9ic3RhY2xlcykge1xuICAgICAgICBvYnMuY2xlYXJlZEluQWlyID0gZmFsc2U7XG4gICAgICB9XG4gICAgICB0aGlzLmN1cnJlbnRDdXRpbkV4cHJlc3Npb24gPSBleHByO1xuICAgICAgdGhpcy5hcHBseUN1dGluRXhwcmVzc2lvbihleHByKTtcbiAgICAgIHRoaXMuY3V0aW5UaW1lciA9IENVVElOX0RVUkFUSU9OO1xuICAgICAgdGhpcy5sYXVuY2hIYW5kYmFsbEJvb3N0KGR1cmF0aW9uKTtcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMudHJpZ2dlclNwZWNpYWwoKTtcbiAgfVxuXG4gIHByaXZhdGUgZGVidWdGb3JjZUdvYWwoZWxhcHNlZCA9IDQ4LjI1KTogdm9pZCB7XG4gICAgdGhpcy5kaXN0YW5jZSA9IFRPVEFMX0RJU1RBTkNFO1xuICAgIHRoaXMudGltZVJlbWFpbmluZyA9IE1hdGgubWF4KDAuMDEsIFRJTUVfTElNSVQgLSBlbGFwc2VkKTtcbiAgICB0aGlzLmNvbXBsZXRlR29hbCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkZWJ1Z0ZvcmNlVGltZVVwKCk6IHZvaWQge1xuICAgIHRoaXMuZGlzdGFuY2UgPSBNYXRoLm1pbigyNDIuNSwgdGhpcy5kaXN0YW5jZSB8fCAyNDIuNSk7XG4gICAgdGhpcy50aW1lUmVtYWluaW5nID0gMDtcbiAgICB0aGlzLmN1dGluVGltZXIgPSAwO1xuICAgIHRoaXMucGhhc2UgPSAndGltZXVwJztcbiAgICB0aGlzLnN5bmNVSSgpO1xuICAgIHRoaXMucmVuZGVyRnJhbWUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNpbVRpbWUgKz0gZHQ7XG5cbiAgICAvLyBHZW50bGUgaWRsZSBhbmltYXRpb24gb24gdGl0bGUgc2NyZWVuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICd0aXRsZScpIHtcbiAgICAgIHRoaXMuZGlzdGFuY2UgPSAodGhpcy5kaXN0YW5jZSArIGR0ICogMi4yKSAlIDYwO1xuICAgICAgdGhpcy5wbGF5ZXIucnVuQ3ljbGUgKz0gZHQgKiA3O1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncGF1c2VkJyB8fCB0aGlzLnBoYXNlID09PSAnZ29hbCcgfHwgdGhpcy5waGFzZSA9PT0gJ3RpbWV1cCcpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgIHRoaXMuY291bnRkb3duVGltZXIgLT0gZHQ7XG4gICAgICB0aGlzLnBsYXllci5ydW5DeWNsZSArPSBkdCAqIDQ7XG4gICAgICBpZiAodGhpcy5jb3VudGRvd25UaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuY291bnRkb3duVGltZXIgPSAwO1xuICAgICAgICB0aGlzLnBoYXNlID0gJ3BsYXlpbmcnO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyA9PT0gUExBWUlORyBQSEFTRSA9PT1cbiAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSBNYXRoLm1heCgwLCB0aGlzLnRpbWVSZW1haW5pbmcgLSBkdCk7XG4gICAgaWYgKHRoaXMudGltZVJlbWFpbmluZyA8PSAwKSB7XG4gICAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSAwO1xuICAgICAgdGhpcy5jdXRpblRpbWVyID0gMDtcbiAgICAgIHRoaXMucGhhc2UgPSAndGltZXVwJztcbiAgICAgIHRoaXMuc3luY1VJKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gQWR2YW5jZSBub24tYmxvY2tpbmcgZXllLXN0cmlwIGN1dC1pbiB0aW1lciBjb25jdXJyZW50bHkgd2l0aCBnYW1lcGxheVxuICAgIGlmICh0aGlzLmN1dGluVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmN1dGluVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmN1dGluVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gRGVjYXkgdmlzdWFsIGhpdCBmbGFzaFxuICAgIGlmICh0aGlzLnBsYXllci5oaXRGbGFzaFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5wbGF5ZXIuaGl0Rmxhc2hUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMucGxheWVyLmhpdEZsYXNoVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gSGFuZGxlIHN0dW4gdnMgcnVubmluZ1xuICAgIGxldCBjdXJyZW50U3BlZWQgPSAwO1xuICAgIGlmICh0aGlzLnBsYXllci5zdHVuVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLnBsYXllci5zdHVuVGltZXIgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5wbGF5ZXIuc3R1blRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5wbGF5ZXIuc3R1blRpbWVyID0gMDtcbiAgICAgICAgdGhpcy5wbGF5ZXIuaW52aW5jaWJsZVRpbWVyID0gSU5WSU5DSUJMRV9EVVJBVElPTjtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgaWYgKHRoaXMucGxheWVyLmludmluY2libGVUaW1lciA+IDApIHtcbiAgICAgICAgdGhpcy5wbGF5ZXIuaW52aW5jaWJsZVRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5wbGF5ZXIuaW52aW5jaWJsZVRpbWVyIC0gZHQpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMucGxheWVyLmJvb3N0VGltZXIgPiAwKSB7XG4gICAgICAgIHRoaXMucGxheWVyLmJvb3N0VGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLnBsYXllci5ib29zdFRpbWVyIC0gZHQpO1xuICAgICAgICBpZiAodGhpcy5wbGF5ZXIuYm9vc3RUaW1lciA8PSAwKSB7XG4gICAgICAgICAgdGhpcy5hY3RpdmVCb29zdFN0YWdlID0gMDtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBjdXJyZW50U3BlZWQgPSB0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMCA/IEJPT1NUX1NQRUVEIDogQkFTRV9TUEVFRDtcbiAgICAgIHRoaXMuZGlzdGFuY2UgKz0gY3VycmVudFNwZWVkICogZHQ7XG4gICAgICB0aGlzLnBsYXllci5ydW5DeWNsZSArPSBkdCAqICh0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMCA/IDE5IDogMTIuNSk7XG5cbiAgICAgIC8vIEdvYWwgY2hlY2sgaW1tZWRpYXRlbHkgc3RvcHMgdGhlIGNsb2NrIVxuICAgICAgaWYgKHRoaXMuZGlzdGFuY2UgPj0gVE9UQUxfRElTVEFOQ0UpIHtcbiAgICAgICAgdGhpcy5kaXN0YW5jZSA9IFRPVEFMX0RJU1RBTkNFO1xuICAgICAgICB0aGlzLmNvbXBsZXRlR29hbCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU21vb3RoIGxhbmUgaW50ZXJwb2xhdGlvblxuICAgIGNvbnN0IGxhbmVEaWZmID0gdGhpcy5wbGF5ZXIubGFuZSAtIHRoaXMucGxheWVyLnZpc3VhbExhbmU7XG4gICAgdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSArPSBsYW5lRGlmZiAqIE1hdGgubWluKDEsIGR0ICogMTgpO1xuICAgIGlmIChNYXRoLmFicyh0aGlzLnBsYXllci5sYW5lIC0gdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSkgPCAwLjAwNSkge1xuICAgICAgdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSA9IHRoaXMucGxheWVyLmxhbmU7XG4gICAgfVxuXG4gICAgLy8gSnVtcCBwaHlzaWNzXG4gICAgaWYgKHRoaXMucGxheWVyLmlzSnVtcGluZykge1xuICAgICAgdGhpcy5wbGF5ZXIuanVtcEhlaWdodCArPSB0aGlzLnBsYXllci5qdW1wVmVsICogZHQ7XG4gICAgICB0aGlzLnBsYXllci5qdW1wVmVsIC09IEpVTVBfR1JBVklUWSAqIGR0O1xuICAgICAgaWYgKHRoaXMucGxheWVyLmp1bXBIZWlnaHQgPD0gMCkge1xuICAgICAgICB0aGlzLnBsYXllci5qdW1wSGVpZ2h0ID0gMDtcbiAgICAgICAgdGhpcy5wbGF5ZXIuanVtcFZlbCA9IDA7XG4gICAgICAgIHRoaXMucGxheWVyLmlzSnVtcGluZyA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNwYXduRHVzdEJ1cnN0KDAsIDUpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFNwYXduIGZhaXIgdXBjb21pbmcgb2JzdGFjbGUgd2F2ZXMgKHZpc2libGUgPj0gMS44cyBhaGVhZClcbiAgICB3aGlsZSAoXG4gICAgICB0aGlzLm5leHRTcGF3bldvcmxkRGlzdCA8PSBUT1RBTF9ESVNUQU5DRSAtIEdPQUxfQ0xFQVJfWk9ORSAmJlxuICAgICAgdGhpcy5uZXh0U3Bhd25Xb3JsZERpc3QgLSB0aGlzLmRpc3RhbmNlIDw9IFZJU0lCTEVfRElTVEFOQ0VcbiAgICApIHtcbiAgICAgIGNvbnN0IHNwYXduWiA9IHRoaXMubmV4dFNwYXduV29ybGREaXN0IC0gdGhpcy5kaXN0YW5jZTtcbiAgICAgIHRoaXMuc3Bhd25GYWlyV2F2ZShzcGF3blopO1xuICAgICAgY29uc3Qgc3BhY2luZyA9IDkuMCArICgodGhpcy53YXZlQ291bnQgKiAzNykgJSAyNCkgKiAwLjE7IC8vIDkuMG0gLSAxMS4zbVxuICAgICAgdGhpcy5uZXh0U3Bhd25Xb3JsZERpc3QgKz0gc3BhY2luZztcbiAgICB9XG5cbiAgICAvLyBTcGF3biBnbG93aW5nIG1pbnQgXCJcdTI2QTFcdUZGMEJcIiByZWNvdmVyeSBtYXJrcyByb3VnaGx5IGV2ZXJ5IDI1bSAobmV2ZXIgb3ZlcmxhcHBpbmcgb2JzdGFjbGVzKVxuICAgIHdoaWxlIChcbiAgICAgIHRoaXMubmV4dFJlY292ZXJ5V29ybGREaXN0IDw9IFRPVEFMX0RJU1RBTkNFIC0gR09BTF9DTEVBUl9aT05FICYmXG4gICAgICB0aGlzLm5leHRSZWNvdmVyeVdvcmxkRGlzdCAtIHRoaXMuZGlzdGFuY2UgPD0gVklTSUJMRV9ESVNUQU5DRVxuICAgICkge1xuICAgICAgY29uc3Qgc3Bhd25aID0gdGhpcy5uZXh0UmVjb3ZlcnlXb3JsZERpc3QgLSB0aGlzLmRpc3RhbmNlO1xuICAgICAgaWYgKHRoaXMudHJ5U3Bhd25SZWNvdmVyeU1hcmsoc3Bhd25aKSkge1xuICAgICAgICB0aGlzLm5leHRSZWNvdmVyeVdvcmxkRGlzdCArPSBSRUNPVkVSWV9NQVJLX0lOVEVSVkFMO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5uZXh0UmVjb3ZlcnlXb3JsZERpc3QgKz0gMy41O1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEFkdmFuY2Ugb2JzdGFjbGVzICYgdXBkYXRlIGFwcHJvYWNoaW5nL2xhbmUtY2hhbmdpbmcgYmVoYXZpb3JzXG4gICAgY29uc3QgbW92ZURpc3QgPSBjdXJyZW50U3BlZWQgKiBkdDtcbiAgICB0aGlzLnVwZGF0ZU9ic3RhY2xlcyhkdCwgbW92ZURpc3QpO1xuXG4gICAgLy8gQWR2YW5jZSByZWNvdmVyeSBtYXJrcyAmIGNoZWNrIHBpY2t1cFxuICAgIHRoaXMudXBkYXRlUmVjb3ZlcnlNYXJrcyhkdCwgbW92ZURpc3QpO1xuXG4gICAgLy8gVXBkYXRlIGhhbmRiYWxsIHByb2plY3RpbGUgJiBibG93IGF3YXkgaW5hbmltYXRlIG9ic3RhY2xlcyAvIHlpZWxkIGxpdmluZyBvbmVzXG4gICAgdGhpcy51cGRhdGVIYW5kYmFsbChkdCk7XG5cbiAgICAvLyBVcGRhdGUgZmx5aW5nIG9ic3RhY2xlc1xuICAgIGZvciAobGV0IGkgPSB0aGlzLmZseWluZ09ic3RhY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgZiA9IHRoaXMuZmx5aW5nT2JzdGFjbGVzW2ldO1xuICAgICAgZi5sYW5lICs9IGYudnggKiBkdDtcbiAgICAgIGYueSArPSBmLnZ5ICogZHQ7XG4gICAgICBmLnZ5IC09IDE0ICogZHQ7XG4gICAgICBmLnogKz0gZi52eiAqIGR0O1xuICAgICAgZi5yb3QgKz0gZi52cm90ICogZHQ7XG4gICAgICBmLmFscGhhIC09IGR0ICogMS4xNTtcbiAgICAgIGlmIChmLmFscGhhIDw9IDAgfHwgZi56ID4gNDIpIHtcbiAgICAgICAgdGhpcy5mbHlpbmdPYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBwYXJ0aWNsZXNcbiAgICBmb3IgKGxldCBpID0gdGhpcy5wYXJ0aWNsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHAgPSB0aGlzLnBhcnRpY2xlc1tpXTtcbiAgICAgIHAubGlmZSAtPSBkdDtcbiAgICAgIHAueCArPSBwLnZ4ICogZHQ7XG4gICAgICBwLnkgKz0gcC52eSAqIGR0O1xuICAgICAgcC5hbHBoYSA9IE1hdGgubWF4KDAsIHAubGlmZSAvIHAubWF4TGlmZSk7XG4gICAgICBpZiAocC5saWZlIDw9IDApIHtcbiAgICAgICAgdGhpcy5wYXJ0aWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBmbG9hdGluZyArMjUlIHRleHRzXG4gICAgZm9yIChsZXQgaSA9IHRoaXMuZmxvYXRpbmdUZXh0cy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgZnQgPSB0aGlzLmZsb2F0aW5nVGV4dHNbaV07XG4gICAgICBmdC5saWZlIC09IGR0O1xuICAgICAgZnQueSArPSBmdC52eSAqIGR0O1xuICAgICAgaWYgKGZ0LmxpZmUgPD0gMCkge1xuICAgICAgICB0aGlzLmZsb2F0aW5nVGV4dHMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEJvb3N0IHRyYWlsIHBhcnRpY2xlc1xuICAgIGlmICh0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMCAmJiBNYXRoLnJhbmRvbSgpIDwgMC42NSkge1xuICAgICAgY29uc3QgcHQgPSBwcm9qZWN0UG9pbnQoMCwgdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSk7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogcHQueCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDQ0LFxuICAgICAgICB5OiBwdC55IC0gMjAgLSBNYXRoLnJhbmRvbSgpICogNTAsXG4gICAgICAgIHZ4OiAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiA0MCxcbiAgICAgICAgdnk6IDE0MCArIE1hdGgucmFuZG9tKCkgKiA5MCxcbiAgICAgICAgc2l6ZTogMyArIE1hdGgucmFuZG9tKCkgKiA0LFxuICAgICAgICBjb2xvcjogTWF0aC5yYW5kb20oKSA8IDAuNSA/IFBBTEVUVEUuZ29sZExpZ2h0IDogUEFMRVRURS5zdHJhd2JlcnJ5TGlnaHQsXG4gICAgICAgIGFscGhhOiAwLjksXG4gICAgICAgIGxpZmU6IDAuMzIsXG4gICAgICAgIG1heExpZmU6IDAuMzIsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBDb2xsaXNpb24gJiBqdW1wLW92ZXIgYm9udXMgY2hlY2sgKHN0cmljdGx5IGJsb2NrZWQgZHVyaW5nIHN0dW4sIGludmluY2liaWxpdHksIG9yIGJvb3N0KVxuICAgIGlmIChcbiAgICAgIHRoaXMucGxheWVyLnN0dW5UaW1lciA8PSAwICYmXG4gICAgICB0aGlzLnBsYXllci5pbnZpbmNpYmxlVGltZXIgPD0gMCAmJlxuICAgICAgdGhpcy5wbGF5ZXIuYm9vc3RUaW1lciA8PSAwXG4gICAgKSB7XG4gICAgICB0aGlzLmNoZWNrQ29sbGlzaW9ucygpO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBFbnN1cmUgbm8ganVtcC1vdmVyIGJvbnVzIGlzIGV2ZXIgZ3JhbnRlZCBkdXJpbmcgaW52aW5jaWJpbGl0eS9ib29zdC9zdHVuXG4gICAgICBmb3IgKGNvbnN0IG9icyBvZiB0aGlzLm9ic3RhY2xlcykge1xuICAgICAgICBvYnMuY2xlYXJlZEluQWlyID0gZmFsc2U7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmaWxsT2JzdGFjbGVCYWcoKTogdm9pZCB7XG4gICAgY29uc3QgYmFnOiBPYnN0YWNsZUtpbmRbXSA9IFtcbiAgICAgICdjYXQnLFxuICAgICAgJ2RvZycsXG4gICAgICAncGlnZW9uJyxcbiAgICAgICdjcm93JyxcbiAgICAgICdvamlzYW4nLFxuICAgICAgJ3NvYmFfYmlrZScsXG4gICAgICAnY3JhdGUnLFxuICAgICAgJ3B1ZGRsZScsXG4gICAgICAnc2lnbicsXG4gICAgXTtcbiAgICBmb3IgKGxldCBpID0gYmFnLmxlbmd0aCAtIDE7IGkgPiAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoaSArIDEpKTtcbiAgICAgIGNvbnN0IHRtcCA9IGJhZ1tpXTtcbiAgICAgIGJhZ1tpXSA9IGJhZ1tqXTtcbiAgICAgIGJhZ1tqXSA9IHRtcDtcbiAgICB9XG4gICAgdGhpcy5vYnN0YWNsZUJhZy5wdXNoKC4uLmJhZyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdOZXh0T2JzdGFjbGVLaW5kKCk6IE9ic3RhY2xlS2luZCB7XG4gICAgaWYgKHRoaXMub2JzdGFjbGVCYWcubGVuZ3RoID09PSAwKSB7XG4gICAgICB0aGlzLnJlZmlsbE9ic3RhY2xlQmFnKCk7XG4gICAgfVxuICAgIGNvbnN0IGtpbmQgPSB0aGlzLm9ic3RhY2xlQmFnLnNoaWZ0KCkhO1xuICAgIC8vIEF2b2lkIG92ZXJsYXBwaW5nIHR3byBzb2JhIGJpa2VzIHNpbXVsdGFuZW91c2x5XG4gICAgaWYgKGtpbmQgPT09ICdzb2JhX2Jpa2UnICYmIHRoaXMub2JzdGFjbGVzLnNvbWUoKG8pID0+IG8ua2luZCA9PT0gJ3NvYmFfYmlrZScpKSB7XG4gICAgICB0aGlzLm9ic3RhY2xlQmFnLnB1c2goJ3NvYmFfYmlrZScpO1xuICAgICAgcmV0dXJuIHRoaXMub2JzdGFjbGVCYWcuc2hpZnQoKSA/PyAnY3JhdGUnO1xuICAgIH1cbiAgICByZXR1cm4ga2luZDtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlT2JzdGFjbGUoXG4gICAga2luZDogT2JzdGFjbGVLaW5kLFxuICAgIGxhbmU6IExhbmVJbmRleCxcbiAgICB6OiBudW1iZXIsXG4gICAgb3B0cz86IHtcbiAgICAgIHRhcmdldExhbmU/OiBMYW5lSW5kZXg7XG4gICAgICBvamlzYW5GZWludERpcj86IC0xIHwgMTtcbiAgICAgIHBpZ2VvblN0YXJ0TGFuZT86IG51bWJlcjtcbiAgICAgIHBpZ2VvbkVuZExhbmU/OiBudW1iZXI7XG4gICAgfVxuICApOiBPYnN0YWNsZSB7XG4gICAgbGV0IGFwcHJvYWNoU3BlZWQgPSAwO1xuICAgIGlmIChraW5kID09PSAnY2F0JykgYXBwcm9hY2hTcGVlZCA9IDEuNjtcbiAgICBlbHNlIGlmIChraW5kID09PSAnZG9nJykgYXBwcm9hY2hTcGVlZCA9IDIuMjtcbiAgICBlbHNlIGlmIChraW5kID09PSAncGlnZW9uJykgYXBwcm9hY2hTcGVlZCA9IDIuODtcbiAgICBlbHNlIGlmIChraW5kID09PSAnY3JvdycpIGFwcHJvYWNoU3BlZWQgPSAyLjQ7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ29qaXNhbicpIGFwcHJvYWNoU3BlZWQgPSAxLjQ7XG4gICAgZWxzZSBpZiAoa2luZCA9PT0gJ3NvYmFfYmlrZScpIGFwcHJvYWNoU3BlZWQgPSBTT0JBX0JJS0VfQVBQUk9BQ0hfU1BFRUQ7XG5cbiAgICBjb25zdCBzdGFydExhbmUgPSBvcHRzPy5waWdlb25TdGFydExhbmUgPz8gbGFuZTtcbiAgICBjb25zdCBlbmRMYW5lID0gb3B0cz8ucGlnZW9uRW5kTGFuZSA/PyBsYW5lO1xuXG4gICAgdGhpcy5zZWVuT2JzdGFjbGVLaW5kcy5hZGQoa2luZCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIGlkOiB0aGlzLm5leHRPYnN0YWNsZUlkKyssXG4gICAgICBsYW5lLFxuICAgICAgbGFuZVBvczogc3RhcnRMYW5lLFxuICAgICAgaG9tZUxhbmU6IGxhbmUsXG4gICAgICB0YXJnZXRMYW5lOiBvcHRzPy50YXJnZXRMYW5lID8/IGxhbmUsXG4gICAgICB6LFxuICAgICAgc3Bhd25aOiB6LFxuICAgICAga2luZCxcbiAgICAgIGFwcHJvYWNoU3BlZWQsXG4gICAgICBhbmltUGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICAgIGhpdDogZmFsc2UsXG4gICAgICBjbGVhcmVkSW5BaXI6IGZhbHNlLFxuICAgICAganVtcENsZWFyZWQ6IGZhbHNlLFxuICAgICAgeWllbGRpbmc6IGZhbHNlLFxuICAgICAgeWllbGREaXI6IGxhbmUgPCAwID8gLTEgOiBsYW5lID4gMCA/IDEgOiBNYXRoLnJhbmRvbSgpIDwgMC41ID8gLTEgOiAxLFxuICAgICAgZG9nU3dpdGNoZWQ6IGZhbHNlLFxuICAgICAgZG9nU3dpdGNoUHJvZ3Jlc3M6IDAsXG4gICAgICBvamlzYW5GZWludERpcjogb3B0cz8ub2ppc2FuRmVpbnREaXIgPz8gKGxhbmUgPD0gMCA/IDEgOiAtMSksXG4gICAgICBwaWdlb25TdGFydExhbmU6IHN0YXJ0TGFuZSxcbiAgICAgIHBpZ2VvbkVuZExhbmU6IGVuZExhbmUsXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgaGFzUmVjb3ZlcnlNYXJrTmVhcih6OiBudW1iZXIsIGxhbmU/OiBMYW5lSW5kZXgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5yZWNvdmVyeU1hcmtzLnNvbWUoXG4gICAgICAobSkgPT5cbiAgICAgICAgIW0uY29sbGVjdGVkICYmXG4gICAgICAgIE1hdGguYWJzKG0ueiAtIHopIDwgMy40ICYmXG4gICAgICAgIChsYW5lID09PSB1bmRlZmluZWQgfHwgbS5sYW5lID09PSBsYW5lKVxuICAgICk7XG4gIH1cblxuICBwcml2YXRlIHRyeVNwYXduUmVjb3ZlcnlNYXJrKHo6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgIGNvbnN0IGFsbExhbmVzOiBMYW5lSW5kZXhbXSA9IFstMSwgMCwgMV07XG4gICAgLy8gTmV2ZXIgb3ZlcmxhcCBhbnkgb2JzdGFjbGUgKGNoZWNrIGdlbmVyb3VzIHogYmFuZClcbiAgICBjb25zdCBidXN5R2xvYmFsID0gdGhpcy5vYnN0YWNsZXMuc29tZSgobykgPT4gTWF0aC5hYnMoby56IC0geikgPCAzLjIpO1xuICAgIGlmIChidXN5R2xvYmFsKSB7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgLy8gUGljayBhIGNsZWFuIGxhbmUgKHByZWZlcnJpbmcgbGFzdE9wZW5MYW5lIG9yIGEgbGFuZSBjbGVhciBvZiBuZWFyYnkgb2JzdGFjbGVzKVxuICAgIGNvbnN0IGZyZWVMYW5lcyA9IGFsbExhbmVzLmZpbHRlcihcbiAgICAgIChsYW5lKSA9PlxuICAgICAgICAhdGhpcy5vYnN0YWNsZXMuc29tZShcbiAgICAgICAgICAobykgPT4gTWF0aC5hYnMoby56IC0geikgPCA2LjAgJiYgKG8ubGFuZSA9PT0gbGFuZSB8fCBvLnRhcmdldExhbmUgPT09IGxhbmUpXG4gICAgICAgIClcbiAgICApO1xuICAgIGNvbnN0IGNob3NlbkxhbmUgPVxuICAgICAgZnJlZUxhbmVzLmxlbmd0aCA+IDBcbiAgICAgICAgPyBmcmVlTGFuZXNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogZnJlZUxhbmVzLmxlbmd0aCldXG4gICAgICAgIDogdGhpcy5sYXN0T3BlbkxhbmU7XG5cbiAgICB0aGlzLnJlY292ZXJ5TWFya3MucHVzaCh7XG4gICAgICBpZDogdGhpcy5uZXh0UmVjb3ZlcnlNYXJrSWQrKyxcbiAgICAgIGxhbmU6IGNob3NlbkxhbmUsXG4gICAgICB6LFxuICAgICAgY29sbGVjdGVkOiBmYWxzZSxcbiAgICAgIHB1bHNlUGhhc2U6IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMixcbiAgICB9KTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25GYWlyV2F2ZSh6OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBBdm9pZCBvdmVybGFwcGluZyBhIHJlY292ZXJ5IG1hcmsgYXQgdGhlIHNhbWUgelxuICAgIGlmICh0aGlzLmhhc1JlY292ZXJ5TWFya05lYXIoeikpIHtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLndhdmVDb3VudCsrO1xuICAgIGNvbnN0IGFsbExhbmVzOiBMYW5lSW5kZXhbXSA9IFstMSwgMCwgMV07XG4gICAgY29uc3QgcHJpbWFyeUtpbmQgPSB0aGlzLmRyYXdOZXh0T2JzdGFjbGVLaW5kKCk7XG5cbiAgICAvLyBQaWNrIGEgZ3VhcmFudGVlZCBvcGVuIGxhbmUgcmVhY2hhYmxlIHdpdGhpbiAxIHNoaWZ0IGZyb20gcHJldmlvdXMgb3BlbiBsYW5lXG4gICAgY29uc3QgcmVhY2hhYmxlID0gYWxsTGFuZXMuZmlsdGVyKChsKSA9PiBNYXRoLmFicyhsIC0gdGhpcy5sYXN0T3BlbkxhbmUpIDw9IDEpO1xuICAgIGxldCBvcGVuTGFuZSA9IHJlYWNoYWJsZVtNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiByZWFjaGFibGUubGVuZ3RoKV07XG5cbiAgICAvLyBGb3IgY2F0L2RvZy9jcm93ICh3aGljaCB1c2UgMiBhZGphY2VudCBsYW5lcyksIGVuc3VyZSBvcGVuTGFuZSBpcyAtMSBvciAxIHNvIHRoZSBvdGhlciAyIGxhbmVzIGFyZSBhZGphY2VudCFcbiAgICBpZiAocHJpbWFyeUtpbmQgPT09ICdjYXQnIHx8IHByaW1hcnlLaW5kID09PSAnZG9nJyB8fCBwcmltYXJ5S2luZCA9PT0gJ2Nyb3cnKSB7XG4gICAgICBjb25zdCBlZGdlUmVhY2hhYmxlID0gcmVhY2hhYmxlLmZpbHRlcigobCkgPT4gbCAhPT0gMCk7XG4gICAgICBvcGVuTGFuZSA9IGVkZ2VSZWFjaGFibGVbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogZWRnZVJlYWNoYWJsZS5sZW5ndGgpXTtcbiAgICB9XG5cbiAgICB0aGlzLmxhc3RPcGVuTGFuZSA9IG9wZW5MYW5lO1xuICAgIGNvbnN0IGNhbmRpZGF0ZUxhbmVzID0gYWxsTGFuZXMuZmlsdGVyKChsKSA9PiBsICE9PSBvcGVuTGFuZSk7XG5cbiAgICBpZiAocHJpbWFyeUtpbmQgPT09ICdzb2JhX2Jpa2UnKSB7XG4gICAgICAvLyBTcGF3biBmYXN0IHNvYmEgZGVsaXZlcnkgYmlrZSBhbG9uZSBhdCBTT0JBX0JJS0VfU1BBV05fWiB3aXRoIDIgb3BlbiBsYW5lcyBmb3IgZmFpciBkb2RnaW5nXG4gICAgICBjb25zdCBiaWtlTGFuZSA9IGNhbmRpZGF0ZUxhbmVzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGNhbmRpZGF0ZUxhbmVzLmxlbmd0aCldO1xuICAgICAgdGhpcy5vYnN0YWNsZXMucHVzaCh0aGlzLmNyZWF0ZU9ic3RhY2xlKCdzb2JhX2Jpa2UnLCBiaWtlTGFuZSwgU09CQV9CSUtFX1NQQVdOX1opKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAocHJpbWFyeUtpbmQgPT09ICdwaWdlb24nKSB7XG4gICAgICAvLyBMb3ctYWx0aXR1ZGUgcGlnZW9uIGNyb3NzZXMgZGlhZ29uYWxseSBhY3Jvc3MgbGFuZXMgYW5kIHNldHRsZXMgYXdheSBmcm9tIG9wZW5MYW5lXG4gICAgICBjb25zdCBlbmRMYW5lID0gY2FuZGlkYXRlTGFuZXNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogY2FuZGlkYXRlTGFuZXMubGVuZ3RoKV07XG4gICAgICBjb25zdCBzdGFydExhbmU6IExhbmVJbmRleCA9IGVuZExhbmUgPD0gMCA/IDEgOiAtMTtcbiAgICAgIHRoaXMub2JzdGFjbGVzLnB1c2goXG4gICAgICAgIHRoaXMuY3JlYXRlT2JzdGFjbGUoJ3BpZ2VvbicsIGVuZExhbmUsIHogKyAyLjAsIHtcbiAgICAgICAgICBwaWdlb25TdGFydExhbmU6IHN0YXJ0TGFuZSxcbiAgICAgICAgICBwaWdlb25FbmRMYW5lOiBlbmRMYW5lLFxuICAgICAgICB9KVxuICAgICAgKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAocHJpbWFyeUtpbmQgPT09ICdjYXQnIHx8IHByaW1hcnlLaW5kID09PSAnZG9nJyB8fCBwcmltYXJ5S2luZCA9PT0gJ2Nyb3cnKSB7XG4gICAgICAvLyBjYW5kaWRhdGVMYW5lcyBhcmUgZ3VhcmFudGVlZCBhZGphY2VudCAoZWl0aGVyIFstMSwwXSBvciBbMCwxXSk7IG9wZW5MYW5lIHN0YXlzIDEwMCUgY2xlYXIhXG4gICAgICBjb25zdCBzd2FwID0gTWF0aC5yYW5kb20oKSA8IDAuNTtcbiAgICAgIGNvbnN0IGhvbWUgPSBzd2FwID8gY2FuZGlkYXRlTGFuZXNbMV0gOiBjYW5kaWRhdGVMYW5lc1swXTtcbiAgICAgIGNvbnN0IHRhcmdldCA9IHN3YXAgPyBjYW5kaWRhdGVMYW5lc1swXSA6IGNhbmRpZGF0ZUxhbmVzWzFdO1xuICAgICAgdGhpcy5vYnN0YWNsZXMucHVzaChcbiAgICAgICAgdGhpcy5jcmVhdGVPYnN0YWNsZShwcmltYXJ5S2luZCwgaG9tZSwgeiwge1xuICAgICAgICAgIHRhcmdldExhbmU6IHRhcmdldCxcbiAgICAgICAgfSlcbiAgICAgICk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHByaW1hcnlLaW5kID09PSAnb2ppc2FuJykge1xuICAgICAgY29uc3Qgb2ppc2FuTGFuZSA9IGNhbmRpZGF0ZUxhbmVzW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIGNhbmRpZGF0ZUxhbmVzLmxlbmd0aCldO1xuICAgICAgLy8gRmVpbnQgc2lkZXdheXMgc2xpZ2h0bHkgKHByZWZlcnJpbmcgdG93YXJkIGNlbnRlciBvciBub24tb3BlbiBsYW5lKSBhbmQgcmV0dXJuIHRvIG9qaXNhbkxhbmVcbiAgICAgIGNvbnN0IG90aGVyQ2FuZCA9IGNhbmRpZGF0ZUxhbmVzLmZpbmQoKGwpID0+IGwgIT09IG9qaXNhbkxhbmUpID8/IG9wZW5MYW5lO1xuICAgICAgY29uc3QgZmVpbnREaXI6IC0xIHwgMSA9IG90aGVyQ2FuZCA+IG9qaXNhbkxhbmUgPyAxIDogLTE7XG4gICAgICB0aGlzLm9ic3RhY2xlcy5wdXNoKFxuICAgICAgICB0aGlzLmNyZWF0ZU9ic3RhY2xlKCdvamlzYW4nLCBvamlzYW5MYW5lLCB6LCB7XG4gICAgICAgICAgb2ppc2FuRmVpbnREaXI6IGZlaW50RGlyLFxuICAgICAgICB9KVxuICAgICAgKTtcbiAgICAgIC8vIE9wdGlvbmFsbHkgYWRkIGEgbG93IHN0YXRpYyBvYnN0YWNsZSBpbiB0aGUgb3RoZXIgbm9uLW9wZW4gbGFuZSBpZiBvamlzYW4gZmVpbnRzIG91dHdhcmRcbiAgICAgIGlmIChNYXRoLnJhbmRvbSgpIDwgMC4zNSAmJiBvdGhlckNhbmQgIT09IG9wZW5MYW5lKSB7XG4gICAgICAgIGNvbnN0IHN0YXRpY0tpbmQ6IE9ic3RhY2xlS2luZCA9IE1hdGgucmFuZG9tKCkgPCAwLjUgPyAnY3JhdGUnIDogJ3B1ZGRsZSc7XG4gICAgICAgIHRoaXMub2JzdGFjbGVzLnB1c2godGhpcy5jcmVhdGVPYnN0YWNsZShzdGF0aWNLaW5kLCBvdGhlckNhbmQsIHopKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDbGFzc2ljIHN0YXRpYyB3YXZlIChjcmF0ZSAvIHB1ZGRsZSAvIHNpZ24pXG4gICAgY29uc3QgdHdvT2JzdGFjbGVDaGFuY2UgPSB0aGlzLmRpc3RhbmNlIDwgNDAgPyAwLjM1IDogMC42O1xuICAgIGNvbnN0IGNvdW50ID0gTWF0aC5yYW5kb20oKSA8IHR3b09ic3RhY2xlQ2hhbmNlID8gMiA6IDE7XG4gICAgaWYgKE1hdGgucmFuZG9tKCkgPCAwLjUpIHtcbiAgICAgIGNhbmRpZGF0ZUxhbmVzLnJldmVyc2UoKTtcbiAgICB9XG4gICAgY29uc3QgY2hvc2VuTGFuZXMgPSBjYW5kaWRhdGVMYW5lcy5zbGljZSgwLCBjb3VudCk7XG4gICAgY29uc3Qgc3RhdGljS2luZHM6IE9ic3RhY2xlS2luZFtdID0gWydjcmF0ZScsICdwdWRkbGUnLCAnc2lnbiddO1xuXG4gICAgY2hvc2VuTGFuZXMuZm9yRWFjaCgobGFuZSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBraW5kID0gaWR4ID09PSAwID8gcHJpbWFyeUtpbmQgOiBzdGF0aWNLaW5kc1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBzdGF0aWNLaW5kcy5sZW5ndGgpXTtcbiAgICAgIHRoaXMub2JzdGFjbGVzLnB1c2godGhpcy5jcmVhdGVPYnN0YWNsZShraW5kLCBsYW5lLCB6KSk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZU9ic3RhY2xlcyhkdDogbnVtYmVyLCBtb3ZlRGlzdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaXNCb29zdEFjdGl2ZSA9IHRoaXMucGxheWVyLmJvb3N0VGltZXIgPiAwIHx8IHRoaXMuaGFuZGJhbGwuYWN0aXZlO1xuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMub2JzdGFjbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBvYnMgPSB0aGlzLm9ic3RhY2xlc1tpXTtcbiAgICAgIG9icy56IC09IG1vdmVEaXN0ICsgb2JzLmFwcHJvYWNoU3BlZWQgKiBkdDtcbiAgICAgIG9icy5hbmltUGhhc2UgKz1cbiAgICAgICAgZHQgKlxuICAgICAgICAob2JzLmtpbmQgPT09ICdzb2JhX2Jpa2UnXG4gICAgICAgICAgPyAxNlxuICAgICAgICAgIDogb2JzLmtpbmQgPT09ICdwaWdlb24nXG4gICAgICAgICAgICA/IDEzXG4gICAgICAgICAgICA6IG9icy5raW5kID09PSAnY3JvdydcbiAgICAgICAgICAgICAgPyAxMlxuICAgICAgICAgICAgICA6IDkuNSk7XG5cbiAgICAgIC8vIER1cmluZyBcIlx1OTFDQ1x1N0Y4RVx1MzA2RVx1NjcyQ1x1NkMxN1wiLCBsaXZpbmcgY3JlYXR1cmVzIGFuZCBwZW9wbGUgc2FmZWx5IHN0ZXAvbW92ZSBvdXQgb2YgdGhlIHdheSFcbiAgICAgIGlmIChpc0xpdmluZ09ic3RhY2xlKG9icy5raW5kKSAmJiBpc0Jvb3N0QWN0aXZlICYmICFvYnMueWllbGRpbmcgJiYgb2JzLnogPD0gMTkgJiYgb2JzLnogPj0gLTEuMCkge1xuICAgICAgICBvYnMueWllbGRpbmcgPSB0cnVlO1xuICAgICAgICBvYnMuY2xlYXJlZEluQWlyID0gZmFsc2U7XG4gICAgICAgIG9icy55aWVsZERpciA9IG9icy5sYW5lUG9zIDwgMCA/IC0xIDogb2JzLmxhbmVQb3MgPiAwID8gMSA6IG9icy5pZCAlIDIgPT09IDAgPyAtMSA6IDE7XG4gICAgICB9XG5cbiAgICAgIGlmIChvYnMueWllbGRpbmcpIHtcbiAgICAgICAgY29uc3Qgc2FmZUVkZ2UgPSBvYnMueWllbGREaXIgKiAxLjg1O1xuICAgICAgICBvYnMubGFuZVBvcyArPSAoc2FmZUVkZ2UgLSBvYnMubGFuZVBvcykgKiBNYXRoLm1pbigxLCBkdCAqIDYuNSk7XG4gICAgICB9IGVsc2UgaWYgKG9icy5raW5kID09PSAnY2F0Jykge1xuICAgICAgICAvLyBDYXQgd2FuZGVycyBiYWNrIGFuZCBmb3J0aCBiZXR3ZWVuIGhvbWVMYW5lIGFuZCB0YXJnZXRMYW5lLCBsb2NraW5nIHdlbGwgYmVmb3JlIHBsYXllclxuICAgICAgICBpZiAob2JzLnogPiBMQU5FX0xPQ0tfWiArIDEuNSkge1xuICAgICAgICAgIGNvbnN0IHQgPSAwLjUgLSAwLjUgKiBNYXRoLmNvcyhvYnMuYW5pbVBoYXNlICogMC4zOCk7XG4gICAgICAgICAgb2JzLmxhbmVQb3MgPSBvYnMuaG9tZUxhbmUgKyAob2JzLnRhcmdldExhbmUgLSBvYnMuaG9tZUxhbmUpICogdDtcbiAgICAgICAgICBvYnMubGFuZSA9IE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCBNYXRoLnJvdW5kKG9icy5sYW5lUG9zKSkpIGFzIExhbmVJbmRleDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBvYnMubGFuZVBvcyArPSAob2JzLmxhbmUgLSBvYnMubGFuZVBvcykgKiBNYXRoLm1pbigxLCBkdCAqIDEwKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChvYnMua2luZCA9PT0gJ2RvZycpIHtcbiAgICAgICAgLy8gRG9nIGNoYW5nZXMgbGFuZSBvbmNlIHRvIGFuIGFkamFjZW50IGxhbmUgd2VsbCBhaGVhZCBvZiB0aGUgcGxheWVyXG4gICAgICAgIGlmICghb2JzLmRvZ1N3aXRjaGVkICYmIG9icy56IDw9IDE2LjUpIHtcbiAgICAgICAgICBvYnMuZG9nU3dpdGNoZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvYnMuZG9nU3dpdGNoZWQgJiYgb2JzLmRvZ1N3aXRjaFByb2dyZXNzIDwgMSkge1xuICAgICAgICAgIG9icy5kb2dTd2l0Y2hQcm9ncmVzcyA9IE1hdGgubWluKDEsIG9icy5kb2dTd2l0Y2hQcm9ncmVzcyArIGR0ICogMS42NSk7XG4gICAgICAgICAgY29uc3QgcCA9IG9icy5kb2dTd2l0Y2hQcm9ncmVzcztcbiAgICAgICAgICBjb25zdCB1ID0gcCAqIHAgKiAoMyAtIDIgKiBwKTtcbiAgICAgICAgICBvYnMubGFuZVBvcyA9IG9icy5ob21lTGFuZSArIChvYnMudGFyZ2V0TGFuZSAtIG9icy5ob21lTGFuZSkgKiB1O1xuICAgICAgICAgIG9icy5sYW5lID0gTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIE1hdGgucm91bmQob2JzLmxhbmVQb3MpKSkgYXMgTGFuZUluZGV4O1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKG9icy5raW5kID09PSAncGlnZW9uJykge1xuICAgICAgICAvLyBMb3ctZmx5aW5nIHBpZ2VvbiBmbGFwcyBkaWFnb25hbGx5IGFjcm9zcyBsYW5lcyBhbmQgc2V0dGxlcyBjbGVhbmx5IGJlZm9yZSBMQU5FX0xPQ0tfWlxuICAgICAgICBjb25zdCBsb2NrWiA9IExBTkVfTE9DS19aICsgMS41O1xuICAgICAgICBjb25zdCBwcm9ncmVzcyA9IE1hdGgubWF4KFxuICAgICAgICAgIDAsXG4gICAgICAgICAgTWF0aC5taW4oMSwgKG9icy5zcGF3blogLSBvYnMueikgLyBNYXRoLm1heCgxLCBvYnMuc3Bhd25aIC0gbG9ja1opKVxuICAgICAgICApO1xuICAgICAgICBvYnMubGFuZVBvcyA9IG9icy5waWdlb25TdGFydExhbmUgKyAob2JzLnBpZ2VvbkVuZExhbmUgLSBvYnMucGlnZW9uU3RhcnRMYW5lKSAqIHByb2dyZXNzO1xuICAgICAgICBvYnMubGFuZSA9IE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCBNYXRoLnJvdW5kKG9icy5sYW5lUG9zKSkpIGFzIExhbmVJbmRleDtcbiAgICAgIH0gZWxzZSBpZiAob2JzLmtpbmQgPT09ICdjcm93Jykge1xuICAgICAgICAvLyBIZWFkLWhlaWdodCBjcm93IHdhbmRlcnMgYmV0d2VlbiBhZGphY2VudCBsYW5lcywgdGhlbiBsb2NrcyBpdHMgbGFuZSBlYXJseSBzbyBhbiBlc2NhcGUgcGF0aCByZW1haW5zXG4gICAgICAgIGlmIChvYnMueiA+IExBTkVfTE9DS19aICsgMi4wKSB7XG4gICAgICAgICAgY29uc3QgdCA9IDAuNSAtIDAuNSAqIE1hdGguY29zKG9icy5hbmltUGhhc2UgKiAwLjM0KTtcbiAgICAgICAgICBvYnMubGFuZVBvcyA9IG9icy5ob21lTGFuZSArIChvYnMudGFyZ2V0TGFuZSAtIG9icy5ob21lTGFuZSkgKiB0O1xuICAgICAgICAgIG9icy5sYW5lID0gTWF0aC5tYXgoLTEsIE1hdGgubWluKDEsIE1hdGgucm91bmQob2JzLmxhbmVQb3MpKSkgYXMgTGFuZUluZGV4O1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIG9icy5sYW5lUG9zICs9IChvYnMubGFuZSAtIG9icy5sYW5lUG9zKSAqIE1hdGgubWluKDEsIGR0ICogMTIpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKG9icy5raW5kID09PSAnb2ppc2FuJykge1xuICAgICAgICAvLyBPamlzYW4gZG9lcyBhIGJyaWVmIHNpZGV3YXlzIGZlaW50IGJldHdlZW4gej0xNi41IGFuZCB6PTkuMCwgdGhlbiByZXR1cm5zIHRvIGhvbWVMYW5lXG4gICAgICAgIGlmIChvYnMueiA8PSAxNi41ICYmIG9icy56ID49IDkuMCkge1xuICAgICAgICAgIGNvbnN0IHUgPSAoMTYuNSAtIG9icy56KSAvIDcuNTtcbiAgICAgICAgICBvYnMubGFuZVBvcyA9IG9icy5ob21lTGFuZSArIE1hdGguc2luKHUgKiBNYXRoLlBJKSAqIDAuNTYgKiBvYnMub2ppc2FuRmVpbnREaXI7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgb2JzLmxhbmVQb3MgKz0gKG9icy5ob21lTGFuZSAtIG9icy5sYW5lUG9zKSAqIE1hdGgubWluKDEsIGR0ICogMTIpO1xuICAgICAgICB9XG4gICAgICAgIG9icy5sYW5lID0gb2JzLmhvbWVMYW5lO1xuICAgICAgfVxuXG4gICAgICBpZiAob2JzLnogPCAtMy4wKSB7XG4gICAgICAgIHRoaXMub2JzdGFjbGVzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVJlY292ZXJ5TWFya3MoZHQ6IG51bWJlciwgbW92ZURpc3Q6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLnJlY292ZXJ5TWFya3MubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IG1hcmsgPSB0aGlzLnJlY292ZXJ5TWFya3NbaV07XG4gICAgICBtYXJrLnogLT0gbW92ZURpc3Q7XG4gICAgICBtYXJrLnB1bHNlUGhhc2UgKz0gZHQgKiA0LjU7XG5cbiAgICAgIC8vIFRvdWNoaW5nIGEgcmVjb3ZlcnkgbWFyayBncmFudHMgKzI1JSAoY2FwcGVkIGF0IDMwMCUsIGV2ZW4gZHVyaW5nIGJvb3N0ISlcbiAgICAgIGlmIChcbiAgICAgICAgIW1hcmsuY29sbGVjdGVkICYmXG4gICAgICAgIHRoaXMucGxheWVyLnN0dW5UaW1lciA8PSAwICYmXG4gICAgICAgIG1hcmsueiA+PSAtMC43NSAmJlxuICAgICAgICBtYXJrLnogPD0gMC45NSAmJlxuICAgICAgICBNYXRoLmFicyhtYXJrLmxhbmUgLSB0aGlzLnBsYXllci52aXN1YWxMYW5lKSA8IDAuNTVcbiAgICAgICkge1xuICAgICAgICBtYXJrLmNvbGxlY3RlZCA9IHRydWU7XG4gICAgICAgIHRoaXMuYWRkU3BlY2lhbEdhdWdlKFNQRUNJQUxfR0FJTl9TVEVQLCAnbWFyaycpO1xuICAgICAgfVxuXG4gICAgICBpZiAobWFyay5jb2xsZWN0ZWQgfHwgbWFyay56IDwgLTIuNSkge1xuICAgICAgICB0aGlzLnJlY292ZXJ5TWFya3Muc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYWRkU3BlY2lhbEdhdWdlKGFtb3VudDogbnVtYmVyLCBzb3VyY2U6ICdqdW1wJyB8ICdtYXJrJyk6IHZvaWQge1xuICAgIGNvbnN0IHByZXYgPSB0aGlzLnNwZWNpYWxHYXVnZTtcbiAgICBjb25zdCBwcmV2U3RhZ2VzID0gTWF0aC5mbG9vcihwcmV2IC8gU1BFQ0lBTF9TVEFHRV9VTklUKTtcbiAgICB0aGlzLnNwZWNpYWxHYXVnZSA9IE1hdGgubWluKFNQRUNJQUxfR0FVR0VfTUFYLCB0aGlzLnNwZWNpYWxHYXVnZSArIGFtb3VudCk7XG4gICAgY29uc3QgbmV4dFN0YWdlcyA9IE1hdGguZmxvb3IodGhpcy5zcGVjaWFsR2F1Z2UgLyBTUEVDSUFMX1NUQUdFX1VOSVQpO1xuICAgIGNvbnN0IGNyb3NzZWRTdGFnZSA9IG5leHRTdGFnZXMgPiBwcmV2U3RhZ2VzO1xuXG4gICAgLy8gU3BhcmtsZSBwYXJ0aWNsZXMgYXJvdW5kIFNhdG9taVxuICAgIGNvbnN0IHB0ID0gcHJvamVjdFBvaW50KDAsIHRoaXMucGxheWVyLnZpc3VhbExhbmUpO1xuICAgIGNvbnN0IGJhc2VZID0gcHQueSAtIDY4IC0gdGhpcy5wbGF5ZXIuanVtcEhlaWdodCAqIDEyNTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDE0OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChpICogTWF0aC5QSSAqIDIpIC8gMTQ7XG4gICAgICBjb25zdCBzcGQgPSA2NSArIE1hdGgucmFuZG9tKCkgKiA4NTtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBwdC54LFxuICAgICAgICB5OiBiYXNlWSxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiBzcGQsXG4gICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3BkIC0gMzUsXG4gICAgICAgIHNpemU6IDMuNSArIE1hdGgucmFuZG9tKCkgKiAzLjUsXG4gICAgICAgIGNvbG9yOiBpICUgMiA9PT0gMCA/IFBBTEVUVEUubWludCA6IFBBTEVUVEUuZ29sZExpZ2h0LFxuICAgICAgICBhbHBoYTogMSxcbiAgICAgICAgbGlmZTogMC40OCxcbiAgICAgICAgbWF4TGlmZTogMC40OCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIEZsb2F0aW5nIFwiKzI1JVwiIHNwYXJrbGUgdGV4dCBvbiBjYW52YXNcbiAgICBsZXQgbGFiZWw6IHN0cmluZztcbiAgICBpZiAocHJldiA+PSBTUEVDSUFMX0dBVUdFX01BWCkge1xuICAgICAgbGFiZWwgPSAnXHUyNzI4IE1BWCAzMDAlISBcdTI3MjgnO1xuICAgIH0gZWxzZSBpZiAoY3Jvc3NlZFN0YWdlKSB7XG4gICAgICBjb25zdCBkdXIgPSBmb3JtYXRCb29zdFNlY29uZHMoZ2V0Qm9vc3REdXJhdGlvbkZvclN0YWdlcyhuZXh0U3RhZ2VzKSk7XG4gICAgICBsYWJlbCA9IGBcdTI3MjggJHtuZXh0U3RhZ2VzfVx1NkJCNU9LICgke2R1cn0pIFx1MjcyOGA7XG4gICAgfSBlbHNlIHtcbiAgICAgIGxhYmVsID0gc291cmNlID09PSAnanVtcCcgPyAnXHUyNzI4ICsyNSUgXHUyNzI4JyA6ICdcdTI2QTEgKzI1JSBcdTI3MjgnO1xuICAgIH1cbiAgICB0aGlzLmZsb2F0aW5nVGV4dHMucHVzaCh7XG4gICAgICB4OiBwdC54LFxuICAgICAgeTogYmFzZVkgLSAyNixcbiAgICAgIHZ5OiAtNzgsXG4gICAgICB0ZXh0OiBsYWJlbCxcbiAgICAgIGNvbG9yOiBwcmV2ID49IFNQRUNJQUxfR0FVR0VfTUFYIHx8IGNyb3NzZWRTdGFnZSA/ICcjRkZFODc1JyA6ICcjOThGNUQ4JyxcbiAgICAgIHN0cm9rZTogJyMxRjVDNDknLFxuICAgICAgbGlmZTogMC44NSxcbiAgICAgIG1heExpZmU6IDAuODUsXG4gICAgfSk7XG5cbiAgICAvLyBUcmlnZ2VyIFwiKzI1JVwiIC8gc3RhZ2UtdXAgc3BhcmtsZSBwb3AgYmFkZ2UgYWJvdmUgdGhlIHNwZWNpYWwgYnV0dG9uXG4gICAgY29uc3QgcG9wID0gdGhpcy5kb20uc3BlY2lhbEdhaW5Qb3A7XG4gICAgaWYgKHByZXYgPj0gU1BFQ0lBTF9HQVVHRV9NQVgpIHtcbiAgICAgIHBvcC50ZXh0Q29udGVudCA9ICdcdTI3MjggM1x1NkJCNU1BWCAzMDAlXHVGRjAxIFx1MjcyOCc7XG4gICAgfSBlbHNlIGlmIChjcm9zc2VkU3RhZ2UpIHtcbiAgICAgIGNvbnN0IGR1ciA9IGZvcm1hdEJvb3N0U2Vjb25kcyhnZXRCb29zdER1cmF0aW9uRm9yU3RhZ2VzKG5leHRTdGFnZXMpKTtcbiAgICAgIHBvcC50ZXh0Q29udGVudCA9IGBcdTI3MjggJHtuZXh0U3RhZ2VzfVx1NkJCNVx1MzBCOVx1MzBDOFx1MzBDM1x1MzBBRiAoJHtkdXJ9KSBcdTI3MjhgO1xuICAgIH0gZWxzZSB7XG4gICAgICBwb3AudGV4dENvbnRlbnQgPSAnXHUyNzI4ICsyNSUgXHUyNzI4JztcbiAgICB9XG4gICAgcG9wLmNsYXNzTGlzdC5yZW1vdmUoJ3BvcCcpO1xuICAgIHZvaWQgcG9wLm9mZnNldFdpZHRoOyAvLyByZXN0YXJ0IENTUyBhbmltYXRpb24gY2xlYW5seVxuICAgIHBvcC5jbGFzc0xpc3QuYWRkKCdwb3AnKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tDb2xsaXNpb25zKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3Qgb2JzIG9mIHRoaXMub2JzdGFjbGVzKSB7XG4gICAgICBpZiAob2JzLmhpdCB8fCBvYnMueWllbGRpbmcpIGNvbnRpbnVlO1xuXG4gICAgICBjb25zdCBzYW1lTGFuZSA9IE1hdGguYWJzKG9icy5sYW5lUG9zIC0gdGhpcy5wbGF5ZXIubGFuZSkgPCAwLjQ1O1xuXG4gICAgICAvLyBJbnNpZGUgY29sbGlzaW9uIFogd2luZG93XG4gICAgICBpZiAob2JzLnogPj0gSElUX1pfTUlOICYmIG9icy56IDw9IEhJVF9aX01BWCkge1xuICAgICAgICBpZiAoIXNhbWVMYW5lKSBjb250aW51ZTtcblxuICAgICAgICAvLyBKdW1wYWJsZSBvYnN0YWNsZXMgKGNyYXRlLCBwdWRkbGUsIGNhdCwgZG9nLCBiaXJkKSBjYW4gYmUgY2xlYXJlZCBieSBqdW1waW5nIVxuICAgICAgICBpZiAoaXNKdW1wYWJsZU9ic3RhY2xlKG9icy5raW5kKSAmJiB0aGlzLnBsYXllci5qdW1wSGVpZ2h0ID49IExPV19PQlNUQUNMRV9DTEVBUl9IRUlHSFQpIHtcbiAgICAgICAgICBvYnMuY2xlYXJlZEluQWlyID0gdHJ1ZTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuXG4gICAgICAgIC8vIENvbGxpc2lvbiEgMS42cyBzdHVuLCB0aGVuIDEuNXMgaW52aW5jaWJpbGl0eSwgbm8gbXVsdGktY29sbGlzaW9uXG4gICAgICAgIG9icy5oaXQgPSB0cnVlO1xuICAgICAgICBvYnMuY2xlYXJlZEluQWlyID0gZmFsc2U7XG4gICAgICAgIHRoaXMucGxheWVyLnN0dW5UaW1lciA9IFNUVU5fRFVSQVRJT047XG4gICAgICAgIHRoaXMucGxheWVyLmhpdEZsYXNoVGltZXIgPSAwLjM2O1xuICAgICAgICB0aGlzLnBsYXllci5qdW1wSGVpZ2h0ID0gMDtcbiAgICAgICAgdGhpcy5wbGF5ZXIuanVtcFZlbCA9IDA7XG4gICAgICAgIHRoaXMucGxheWVyLmlzSnVtcGluZyA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNwYXduSGl0U3RhcnMoKTtcbiAgICAgICAgYnJlYWs7XG4gICAgICB9XG5cbiAgICAgIC8vIE1vbWVudCBTYXRvbWkgY2xlYW5seSBjbGVhcnMgdGhlIG9ic3RhY2xlIHNoZSBqdW1wZWQgb3ZlciBpbiB0aGUgc2FtZSBsYW5lIC0+ICsyNSUgb25jZSFcbiAgICAgIGlmIChvYnMueiA8IEhJVF9aX01JTiAmJiBvYnMuY2xlYXJlZEluQWlyICYmICFvYnMuanVtcENsZWFyZWQpIHtcbiAgICAgICAgb2JzLmp1bXBDbGVhcmVkID0gdHJ1ZTtcbiAgICAgICAgb2JzLmNsZWFyZWRJbkFpciA9IGZhbHNlO1xuICAgICAgICB0aGlzLmFkZFNwZWNpYWxHYXVnZShTUEVDSUFMX0dBSU5fU1RFUCwgJ2p1bXAnKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxhdW5jaEhhbmRiYWxsQm9vc3QoZHVyYXRpb246IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMucGxheWVyLmJvb3N0VGltZXIgPSBkdXJhdGlvbjtcbiAgICB0aGlzLnBsYXllci5pbnZpbmNpYmxlVGltZXIgPSBNYXRoLm1heCh0aGlzLnBsYXllci5pbnZpbmNpYmxlVGltZXIsIGR1cmF0aW9uKTtcbiAgICB0aGlzLmhhbmRiYWxsID0ge1xuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgICAgejogMC40LFxuICAgICAgc3BpbjogMCxcbiAgICAgIHJpbmdzOiBbeyB6OiAwLjgsIHJhZGl1czogMTMwLCBhbHBoYTogMC45NSB9XSxcbiAgICB9O1xuXG4gICAgLy8gSW1tZWRpYXRlbHkgY3VlIG5lYXJieSBsaXZpbmcgb2JzdGFjbGVzIHRvIHN0ZXAgYXNpZGUgc2FmZWx5XG4gICAgZm9yIChjb25zdCBvYnMgb2YgdGhpcy5vYnN0YWNsZXMpIHtcbiAgICAgIGlmIChpc0xpdmluZ09ic3RhY2xlKG9icy5raW5kKSAmJiAhb2JzLnlpZWxkaW5nICYmIG9icy56IDw9IDIyICYmIG9icy56ID49IC0xLjApIHtcbiAgICAgICAgb2JzLnlpZWxkaW5nID0gdHJ1ZTtcbiAgICAgICAgb2JzLnlpZWxkRGlyID0gb2JzLmxhbmVQb3MgPCAwID8gLTEgOiBvYnMubGFuZVBvcyA+IDAgPyAxIDogb2JzLmlkICUgMiA9PT0gMCA/IC0xIDogMTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTcGF3biB3aW5kIHBhcnRpY2xlcyBhY3Jvc3MgdGhlIHJvYWRcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI0OyBpKyspIHtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBMT0dJQ0FMX1dJRFRIICogMC41ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMzIwLFxuICAgICAgICB5OiA2NjAgLSBNYXRoLnJhbmRvbSgpICogMjQwLFxuICAgICAgICB2eDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMjYwLFxuICAgICAgICB2eTogLTIyMCAtIE1hdGgucmFuZG9tKCkgKiAyNjAsXG4gICAgICAgIHNpemU6IDQgKyBNYXRoLnJhbmRvbSgpICogNSxcbiAgICAgICAgY29sb3I6IGkgJSAyID09PSAwID8gUEFMRVRURS5taW50IDogUEFMRVRURS52YW5pbGxhLFxuICAgICAgICBhbHBoYTogMC45NSxcbiAgICAgICAgbGlmZTogMC41NSxcbiAgICAgICAgbWF4TGlmZTogMC41NSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlSGFuZGJhbGwoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5oYW5kYmFsbC5hY3RpdmUpIHJldHVybjtcblxuICAgIHRoaXMuaGFuZGJhbGwueiArPSA0NCAqIGR0O1xuICAgIHRoaXMuaGFuZGJhbGwuc3BpbiArPSAyNCAqIGR0O1xuXG4gICAgLy8gRW1pdCB3aW5kIHZvcnRleCByaW5nc1xuICAgIGlmIChcbiAgICAgIHRoaXMuaGFuZGJhbGwucmluZ3MubGVuZ3RoID09PSAwIHx8XG4gICAgICB0aGlzLmhhbmRiYWxsLnogLSB0aGlzLmhhbmRiYWxsLnJpbmdzW3RoaXMuaGFuZGJhbGwucmluZ3MubGVuZ3RoIC0gMV0ueiA+IDIuNFxuICAgICkge1xuICAgICAgdGhpcy5oYW5kYmFsbC5yaW5ncy5wdXNoKHtcbiAgICAgICAgejogdGhpcy5oYW5kYmFsbC56LFxuICAgICAgICByYWRpdXM6IDE3MCxcbiAgICAgICAgYWxwaGE6IDAuOTIsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy5oYW5kYmFsbC5yaW5ncy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3QgcmluZyA9IHRoaXMuaGFuZGJhbGwucmluZ3NbaV07XG4gICAgICByaW5nLnJhZGl1cyArPSAxODAgKiBkdDtcbiAgICAgIHJpbmcuYWxwaGEgLT0gMS44ICogZHQ7XG4gICAgICBpZiAocmluZy5hbHBoYSA8PSAwKSB7XG4gICAgICAgIHRoaXMuaGFuZGJhbGwucmluZ3Muc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIEJsb3cgYXdheSBpbmFuaW1hdGUgb2JzdGFjbGVzIChjcmF0ZSwgcHVkZGxlLCBzaWduKTsgbGl2aW5nIGNyZWF0dXJlcy9wZW9wbGUgc2FmZWx5IHlpZWxkIVxuICAgIGZvciAobGV0IGkgPSB0aGlzLm9ic3RhY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3Qgb2JzID0gdGhpcy5vYnN0YWNsZXNbaV07XG4gICAgICBpZiAob2JzLnogPD0gdGhpcy5oYW5kYmFsbC56ICsgMy4yICYmIG9icy56ID49IC0xLjApIHtcbiAgICAgICAgaWYgKGlzTGl2aW5nT2JzdGFjbGUob2JzLmtpbmQpKSB7XG4gICAgICAgICAgaWYgKCFvYnMueWllbGRpbmcpIHtcbiAgICAgICAgICAgIG9icy55aWVsZGluZyA9IHRydWU7XG4gICAgICAgICAgICBvYnMueWllbGREaXIgPSBvYnMubGFuZVBvcyA8IDAgPyAtMSA6IG9icy5sYW5lUG9zID4gMCA/IDEgOiBvYnMuaWQgJSAyID09PSAwID8gLTEgOiAxO1xuICAgICAgICAgIH1cbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBkaXIgPSBvYnMubGFuZSA9PT0gMCA/IChvYnMuaWQgJSAyID09PSAwID8gMSA6IC0xKSA6IE1hdGguc2lnbihvYnMubGFuZSk7XG4gICAgICAgIHRoaXMuZmx5aW5nT2JzdGFjbGVzLnB1c2goe1xuICAgICAgICAgIGxhbmU6IG9icy5sYW5lLFxuICAgICAgICAgIHo6IG9icy56LFxuICAgICAgICAgIGtpbmQ6IG9icy5raW5kLFxuICAgICAgICAgIHZ4OiBkaXIgKiAoMy44ICsgTWF0aC5yYW5kb20oKSAqIDIuMiksXG4gICAgICAgICAgdnk6IDUuNSArIE1hdGgucmFuZG9tKCkgKiAzLjAsXG4gICAgICAgICAgdno6IDEyICsgTWF0aC5yYW5kb20oKSAqIDYsXG4gICAgICAgICAgeTogMC4xLFxuICAgICAgICAgIHJvdDogMCxcbiAgICAgICAgICB2cm90OiBkaXIgKiAoOSArIE1hdGgucmFuZG9tKCkgKiA2KSxcbiAgICAgICAgICBhbHBoYTogMS4wLFxuICAgICAgICB9KTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cblxuICAgIGlmICh0aGlzLmhhbmRiYWxsLnogPiBWSVNJQkxFX0RJU1RBTkNFICsgOCkge1xuICAgICAgdGhpcy5oYW5kYmFsbC5hY3RpdmUgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNvbXBsZXRlR29hbCgpOiB2b2lkIHtcbiAgICB0aGlzLmN1dGluVGltZXIgPSAwO1xuICAgIHRoaXMucGhhc2UgPSAnZ29hbCc7XG4gICAgY29uc3QgYXJyaXZhbFRpbWUgPSBNYXRoLm1heCgwLjAxLCBNYXRoLnJvdW5kKChUSU1FX0xJTUlUIC0gdGhpcy50aW1lUmVtYWluaW5nKSAqIDEwMCkgLyAxMDApO1xuICAgIGlmICh0aGlzLmJlc3RUaW1lID09PSBudWxsIHx8IGFycml2YWxUaW1lIDwgdGhpcy5iZXN0VGltZSkge1xuICAgICAgdGhpcy5iZXN0VGltZSA9IGFycml2YWxUaW1lO1xuICAgICAgdGhpcy5pc05ld1JlY29yZCA9IHRydWU7XG4gICAgICBzYXZlQmVzdFRpbWUoYXJyaXZhbFRpbWUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmlzTmV3UmVjb3JkID0gZmFsc2U7XG4gICAgfVxuICAgIHRoaXMuc3luY1VJKCk7XG4gICAgdGhpcy5yZW5kZXJGcmFtZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkR1c3RCdXJzdCh6OiBudW1iZXIsIGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBwdCA9IHByb2plY3RQb2ludCh6LCB0aGlzLnBsYXllci52aXN1YWxMYW5lKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICB4OiBwdC54ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMjgsXG4gICAgICAgIHk6IHB0LnkgLSA0LFxuICAgICAgICB2eDogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogOTAsXG4gICAgICAgIHZ5OiAtMjAgLSBNYXRoLnJhbmRvbSgpICogNTUsXG4gICAgICAgIHNpemU6IDQgKyBNYXRoLnJhbmRvbSgpICogNCxcbiAgICAgICAgY29sb3I6ICcjRkZGOEVDJyxcbiAgICAgICAgYWxwaGE6IDAuODUsXG4gICAgICAgIGxpZmU6IDAuMzUsXG4gICAgICAgIG1heExpZmU6IDAuMzUsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduSGl0U3RhcnMoKTogdm9pZCB7XG4gICAgY29uc3QgcHQgPSBwcm9qZWN0UG9pbnQoMCwgdGhpcy5wbGF5ZXIudmlzdWFsTGFuZSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoaSAqIE1hdGguUEkgKiAyKSAvIDEyO1xuICAgICAgdGhpcy5wYXJ0aWNsZXMucHVzaCh7XG4gICAgICAgIHg6IHB0LngsXG4gICAgICAgIHk6IHB0LnkgLSA2OCxcbiAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiAoODAgKyBNYXRoLnJhbmRvbSgpICogNzApLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqICg4MCArIE1hdGgucmFuZG9tKCkgKiA3MCksXG4gICAgICAgIHNpemU6IDUgKyBNYXRoLnJhbmRvbSgpICogMyxcbiAgICAgICAgY29sb3I6IGkgJSAyID09PSAwID8gUEFMRVRURS5nb2xkTGlnaHQgOiBQQUxFVFRFLnN0cmF3YmVycnksXG4gICAgICAgIGFscGhhOiAxLFxuICAgICAgICBsaWZlOiAwLjQ4LFxuICAgICAgICBtYXhMaWZlOiAwLjQ4LFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJGcmFtZSgpOiB2b2lkIHtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih7XG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIGRpc3RhbmNlOiB0aGlzLmRpc3RhbmNlLFxuICAgICAgdGltZTogdGhpcy5zaW1UaW1lLFxuICAgICAgcGxheWVyOiB0aGlzLnBsYXllcixcbiAgICAgIG9ic3RhY2xlczogdGhpcy5vYnN0YWNsZXMsXG4gICAgICByZWNvdmVyeU1hcmtzOiB0aGlzLnJlY292ZXJ5TWFya3MsXG4gICAgICBmbHlpbmdPYnN0YWNsZXM6IHRoaXMuZmx5aW5nT2JzdGFjbGVzLFxuICAgICAgaGFuZGJhbGw6IHRoaXMuaGFuZGJhbGwsXG4gICAgICBwYXJ0aWNsZXM6IHRoaXMucGFydGljbGVzLFxuICAgICAgZmxvYXRpbmdUZXh0czogdGhpcy5mbG9hdGluZ1RleHRzLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jVUkoKTogdm9pZCB7XG4gICAgY29uc3QgZCA9IHRoaXMuZG9tO1xuICAgIGNvbnN0IGlzSW5SdW4gPVxuICAgICAgdGhpcy5waGFzZSA9PT0gJ2NvdW50ZG93bicgfHxcbiAgICAgIHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJyB8fFxuICAgICAgdGhpcy5waGFzZSA9PT0gJ3BhdXNlZCc7XG4gICAgY29uc3Qgc2hvd0N1dGluID0gdGhpcy5waGFzZSA9PT0gJ3BsYXlpbmcnICYmIHRoaXMuY3V0aW5UaW1lciA+IDA7XG5cbiAgICBkLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMucGhhc2UgIT09ICd0aXRsZScpO1xuICAgIGQuaG93dG9Nb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhdGhpcy5ob3d0b09wZW4pO1xuICAgIGQuaHVkLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc0luUnVuKTtcbiAgICBkLmNvbnRyb2xzLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc0luUnVuKTtcbiAgICBkLmNvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgdGhpcy5waGFzZSAhPT0gJ2NvdW50ZG93bicpO1xuICAgIGQuY3V0aW5PdmVybGF5LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFzaG93Q3V0aW4pO1xuICAgIGQucGF1c2VNb2RhbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLnBoYXNlICE9PSAncGF1c2VkJyk7XG4gICAgZC5nb2FsU2NyZWVuLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMucGhhc2UgIT09ICdnb2FsJyk7XG4gICAgZC50aW1ldXBTY3JlZW4uY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgdGhpcy5waGFzZSAhPT0gJ3RpbWV1cCcpO1xuXG4gICAgLy8gVGl0bGUgYmVzdCB0aW1lXG4gICAgaWYgKHRoaXMuYmVzdFRpbWUgIT09IG51bGwpIHtcbiAgICAgIGQudGl0bGVCZXN0V3JhcC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIGQudGl0bGVCZXN0VmFsdWUudGV4dENvbnRlbnQgPSBgJHt0aGlzLmJlc3RUaW1lLnRvRml4ZWQoMil9XHU3OUQyYDtcbiAgICB9IGVsc2Uge1xuICAgICAgZC50aXRsZUJlc3RXcmFwLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIC8vIENvdW50ZG93biBudW1iZXIgKDMsIDIsIDEpXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdjb3VudGRvd24nKSB7XG4gICAgICBjb25zdCBudW0gPSBNYXRoLm1heCgxLCBNYXRoLm1pbigzLCBNYXRoLmNlaWwodGhpcy5jb3VudGRvd25UaW1lciAvIENPVU5URE9XTl9TVEVQX1NFQ09ORFMpKSk7XG4gICAgICBkLmNvdW50ZG93bk51bWJlci50ZXh0Q29udGVudCA9IFN0cmluZyhudW0pO1xuICAgIH1cblxuICAgIC8vIE5vbi1ibG9ja2luZyBza3ktc3RyaXAgZXllIGN1dC1pbiAocXVpY2sgc2xpZGUtaW4gZnJvbSByaWdodCwgY3Jpc3AgaG9sZCwgcXVpY2sgZXhpdCBsZWZ0KVxuICAgIGlmIChzaG93Q3V0aW4pIHtcbiAgICAgIGNvbnN0IHByb2dyZXNzID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKENVVElOX0RVUkFUSU9OIC0gdGhpcy5jdXRpblRpbWVyKSAvIENVVElOX0RVUkFUSU9OKSk7XG4gICAgICBsZXQgdHhQY3QgPSAwO1xuICAgICAgbGV0IG9wYWNpdHkgPSAxO1xuICAgICAgaWYgKHByb2dyZXNzIDwgMC4xOCkge1xuICAgICAgICBjb25zdCB1ID0gcHJvZ3Jlc3MgLyAwLjE4O1xuICAgICAgICBjb25zdCBlYXNlID0gMSAtIE1hdGgucG93KDEgLSB1LCAzKTtcbiAgICAgICAgdHhQY3QgPSAoMSAtIGVhc2UpICogMTA1O1xuICAgICAgICBvcGFjaXR5ID0gMC4yNSArIDAuNzUgKiBlYXNlO1xuICAgICAgfSBlbHNlIGlmIChwcm9ncmVzcyA8PSAwLjgpIHtcbiAgICAgICAgY29uc3QgdSA9IChwcm9ncmVzcyAtIDAuMTgpIC8gMC42MjtcbiAgICAgICAgdHhQY3QgPSAtdSAqIDMuNTtcbiAgICAgICAgb3BhY2l0eSA9IDE7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCB1ID0gKHByb2dyZXNzIC0gMC44KSAvIDAuMjtcbiAgICAgICAgY29uc3QgZWFzZSA9IHUgKiB1ICogdTtcbiAgICAgICAgdHhQY3QgPSAtMy41IC0gZWFzZSAqIDEwODtcbiAgICAgICAgb3BhY2l0eSA9IDEgLSBlYXNlO1xuICAgICAgfVxuICAgICAgZC5jdXRpbkJhbmQuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZTNkKCR7dHhQY3QudG9GaXhlZCgyKX0lLCAwLCAwKWA7XG4gICAgICBkLmN1dGluQmFuZC5zdHlsZS5vcGFjaXR5ID0gb3BhY2l0eS50b0ZpeGVkKDMpO1xuICAgICAgY29uc3Qgc3RyZWFrU2hpZnQgPSAtcHJvZ3Jlc3MgKiAzODtcbiAgICAgIGQuY3V0aW5TdHJlYWtzLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUzZCgke3N0cmVha1NoaWZ0LnRvRml4ZWQoMil9JSwgMCwgMClgO1xuICAgIH0gZWxzZSB7XG4gICAgICBkLmN1dGluQmFuZC5zdHlsZS50cmFuc2Zvcm0gPSAnJztcbiAgICAgIGQuY3V0aW5CYW5kLnN0eWxlLm9wYWNpdHkgPSAnJztcbiAgICAgIGQuY3V0aW5TdHJlYWtzLnN0eWxlLnRyYW5zZm9ybSA9ICcnO1xuICAgIH1cblxuICAgIC8vIEhVRCB2YWx1ZXNcbiAgICBpZiAoaXNJblJ1bikge1xuICAgICAgZC5odWRUaW1lLnRleHRDb250ZW50ID0gYCR7dGhpcy50aW1lUmVtYWluaW5nLnRvRml4ZWQoMil9YDtcbiAgICAgIGQuaHVkVGltZS5jbGFzc0xpc3QudG9nZ2xlKCd1cmdlbnQnLCB0aGlzLnRpbWVSZW1haW5pbmcgPD0gMTApO1xuICAgICAgY29uc3QgcmVtRGlzdCA9IE1hdGgubWF4KDAsIE1hdGguY2VpbChUT1RBTF9ESVNUQU5DRSAtIHRoaXMuZGlzdGFuY2UpKTtcbiAgICAgIGQuaHVkRGlzdC50ZXh0Q29udGVudCA9IGAke3JlbURpc3R9YDtcblxuICAgICAgY29uc3QgcGN0ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMTAwLCAodGhpcy5kaXN0YW5jZSAvIFRPVEFMX0RJU1RBTkNFKSAqIDEwMCkpO1xuICAgICAgZC5odWRQcm9ncmVzc0ZpbGwuc3R5bGUud2lkdGggPSBgJHtwY3QudG9GaXhlZCgxKX0lYDtcbiAgICAgIGQuaHVkUHJvZ3Jlc3NSdW5uZXIuc3R5bGUubGVmdCA9IGAke3BjdC50b0ZpeGVkKDEpfSVgO1xuXG4gICAgICAvLyBTdGF0dXMgYmFkZ2UgKGJvb3N0IC8gc3R1biAvIGludmluY2libGUpOyBoaWRkZW4gZHVyaW5nIDAuODVzIGV5ZSBjdXQtaW4gc28gbm8gdGV4dCBjb3ZlcnMgU2F0b21pJ3MgZXllc1xuICAgICAgaWYgKHNob3dDdXRpbikge1xuICAgICAgICBkLmh1ZFN0YXR1c0JhZGdlLnRleHRDb250ZW50ID0gJyc7XG4gICAgICAgIGQuaHVkU3RhdHVzQmFkZ2UuY2xhc3NOYW1lID0gJ3N0YXR1cy1iYWRnZSBoaWRkZW4nO1xuICAgICAgfSBlbHNlIGlmICh0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMCkge1xuICAgICAgICBjb25zdCBzdGcgPSB0aGlzLmFjdGl2ZUJvb3N0U3RhZ2UgfHwgMTtcbiAgICAgICAgZC5odWRTdGF0dXNCYWRnZS50ZXh0Q29udGVudCA9IGBcdTY3MkNcdTZDMTcke3N0Z31cdTZCQjVcdTMwRkJcdTcxMjFcdTY1NzVcdTUyQTBcdTkwMUZcdUZGMDEgJHt0aGlzLnBsYXllci5ib29zdFRpbWVyLnRvRml4ZWQoMSl9XHU3OUQyYDtcbiAgICAgICAgZC5odWRTdGF0dXNCYWRnZS5jbGFzc05hbWUgPSAnc3RhdHVzLWJhZGdlIGJvb3N0JztcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5wbGF5ZXIuc3R1blRpbWVyID4gMCkge1xuICAgICAgICBkLmh1ZFN0YXR1c0JhZGdlLnRleHRDb250ZW50ID0gYFx1OEVFMlx1MzA5M1x1MzA1OFx1MzA4M1x1MzA2M1x1MzA1Rlx1MjAyNiAke3RoaXMucGxheWVyLnN0dW5UaW1lci50b0ZpeGVkKDEpfVx1NzlEMmA7XG4gICAgICAgIGQuaHVkU3RhdHVzQmFkZ2UuY2xhc3NOYW1lID0gJ3N0YXR1cy1iYWRnZSBzdHVuJztcbiAgICAgIH0gZWxzZSBpZiAodGhpcy5wbGF5ZXIuaW52aW5jaWJsZVRpbWVyID4gMCkge1xuICAgICAgICBkLmh1ZFN0YXR1c0JhZGdlLnRleHRDb250ZW50ID0gJ1x1NUZBOVx1NUUzMFx1NzEyMVx1NjU3NVx1RkYwMSc7XG4gICAgICAgIGQuaHVkU3RhdHVzQmFkZ2UuY2xhc3NOYW1lID0gJ3N0YXR1cy1iYWRnZSBpbnYnO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZC5odWRTdGF0dXNCYWRnZS50ZXh0Q29udGVudCA9ICcnO1xuICAgICAgICBkLmh1ZFN0YXR1c0JhZGdlLmNsYXNzTmFtZSA9ICdzdGF0dXMtYmFkZ2UgaGlkZGVuJztcbiAgICAgIH1cblxuICAgICAgLy8gMy1TdGFnZSBTdG9jayBTcGVjaWFsIEdhdWdlIGJ1dHRvbiBzdGF0ZSAoZWFjaCBzdGFnZSA9IDEwMCUsIDQgdGlja3MgeCAyNSUpXG4gICAgICBjb25zdCBpc0Rhc2hpbmcgPSB0aGlzLnBsYXllci5ib29zdFRpbWVyID4gMDtcbiAgICAgIGNvbnN0IHN0b2NrU3RhZ2VzID0gdGhpcy5nZXRTdG9ja1N0YWdlcygpO1xuICAgICAgY29uc3QgY2FuQWN0aXZhdGVTdG9jayA9IHN0b2NrU3RhZ2VzID49IDE7XG4gICAgICBjb25zdCBjYW5TcGVjaWFsID1cbiAgICAgICAgdGhpcy5waGFzZSA9PT0gJ3BsYXlpbmcnICYmIGNhbkFjdGl2YXRlU3RvY2sgJiYgIWlzRGFzaGluZyAmJiB0aGlzLnBsYXllci5zdHVuVGltZXIgPD0gMDtcblxuICAgICAgZC5idG5TcGVjaWFsLmRpc2FibGVkID0gIWNhblNwZWNpYWw7XG4gICAgICBkLmJ0blNwZWNpYWwuY2xhc3NMaXN0LnRvZ2dsZSgncmVhZHknLCBjYW5BY3RpdmF0ZVN0b2NrICYmICFpc0Rhc2hpbmcpO1xuICAgICAgZC5idG5TcGVjaWFsLmNsYXNzTGlzdC50b2dnbGUoJ3N0YWdlLTEnLCAhaXNEYXNoaW5nICYmIHN0b2NrU3RhZ2VzID09PSAxKTtcbiAgICAgIGQuYnRuU3BlY2lhbC5jbGFzc0xpc3QudG9nZ2xlKCdzdGFnZS0yJywgIWlzRGFzaGluZyAmJiBzdG9ja1N0YWdlcyA9PT0gMik7XG4gICAgICBkLmJ0blNwZWNpYWwuY2xhc3NMaXN0LnRvZ2dsZSgnc3RhZ2UtMycsICFpc0Rhc2hpbmcgJiYgc3RvY2tTdGFnZXMgPT09IDMpO1xuICAgICAgZC5idG5TcGVjaWFsLmNsYXNzTGlzdC50b2dnbGUoJ2Rhc2hpbmcnLCBpc0Rhc2hpbmcpO1xuICAgICAgZC5idG5TcGVjaWFsLmNsYXNzTGlzdC50b2dnbGUoJ2NoYXJnaW5nJywgIWNhbkFjdGl2YXRlU3RvY2sgJiYgIWlzRGFzaGluZyk7XG5cbiAgICAgIGNvbnN0IHJvdW5kZWRHYXVnZSA9IE1hdGgucm91bmQodGhpcy5zcGVjaWFsR2F1Z2UpO1xuICAgICAgaWYgKGlzRGFzaGluZykge1xuICAgICAgICBjb25zdCBzdGcgPSB0aGlzLmFjdGl2ZUJvb3N0U3RhZ2UgfHwgMTtcbiAgICAgICAgZC5zcGVjaWFsVGl0bGUudGV4dENvbnRlbnQgPSBgXHU2NzJDXHU2QzE3JHtzdGd9XHU2QkI1XHUzMEMwXHUzMEMzXHUzMEI3XHUzMEU1XHVGRjAxYDtcbiAgICAgICAgZC5zcGVjaWFsRHVyYXRpb24udGV4dENvbnRlbnQgPSBgXHU2QjhCXHUzMDhBICR7dGhpcy5wbGF5ZXIuYm9vc3RUaW1lci50b0ZpeGVkKDEpfVx1NzlEMmA7XG4gICAgICAgIGQuc3BlY2lhbFBjdC50ZXh0Q29udGVudCA9IGBcdTZCOEIgJHtyb3VuZGVkR2F1Z2V9JWA7XG4gICAgICB9IGVsc2UgaWYgKGNhbkFjdGl2YXRlU3RvY2spIHtcbiAgICAgICAgY29uc3QgZHVyID0gZm9ybWF0Qm9vc3RTZWNvbmRzKGdldEJvb3N0RHVyYXRpb25Gb3JTdGFnZXMoc3RvY2tTdGFnZXMpKTtcbiAgICAgICAgZC5zcGVjaWFsVGl0bGUudGV4dENvbnRlbnQgPSAnXHU5MUNDXHU3RjhFXHUzMDZFXHU2NzJDXHU2QzE3XHVGRjAxJztcbiAgICAgICAgZC5zcGVjaWFsRHVyYXRpb24udGV4dENvbnRlbnQgPSBgJHtzdG9ja1N0YWdlc31cdTZCQjUgJHtkdXJ9YDtcbiAgICAgICAgZC5zcGVjaWFsUGN0LnRleHRDb250ZW50ID0gYCR7cm91bmRlZEdhdWdlfSVgO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY29uc3QgbmVlZCA9IE1hdGgubWF4KDAsIFNQRUNJQUxfU1RBR0VfVU5JVCAtIHJvdW5kZWRHYXVnZSk7XG4gICAgICAgIGQuc3BlY2lhbFRpdGxlLnRleHRDb250ZW50ID0gJ1x1NjcyQ1x1NkMxN1x1MzBDMVx1MzBFM1x1MzBGQ1x1MzBCOCc7XG4gICAgICAgIGQuc3BlY2lhbER1cmF0aW9uLnRleHRDb250ZW50ID0gYFx1MzA0Mlx1MzA2OCR7bmVlZH0lYDtcbiAgICAgICAgZC5zcGVjaWFsUGN0LnRleHRDb250ZW50ID0gYCR7cm91bmRlZEdhdWdlfSVgO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBzdGFnZUVscyA9IGQuYnRuU3BlY2lhbC5xdWVyeVNlbGVjdG9yQWxsKCcuZ2F1Z2Utc3RhZ2UnKTtcbiAgICAgIHN0YWdlRWxzLmZvckVhY2goKHN0YWdlRWwsIHN0YWdlSWR4KSA9PiB7XG4gICAgICAgIGNvbnN0IHN0YWdlVmFsID0gTWF0aC5tYXgoXG4gICAgICAgICAgMCxcbiAgICAgICAgICBNYXRoLm1pbihTUEVDSUFMX1NUQUdFX1VOSVQsIHRoaXMuc3BlY2lhbEdhdWdlIC0gc3RhZ2VJZHggKiBTUEVDSUFMX1NUQUdFX1VOSVQpXG4gICAgICAgICk7XG4gICAgICAgIGNvbnN0IHN0YWdlVGlja3MgPSBNYXRoLmZsb29yKHN0YWdlVmFsIC8gU1BFQ0lBTF9HQUlOX1NURVApO1xuICAgICAgICBjb25zdCBzdGFnZUZ1bGwgPSBzdGFnZVZhbCA+PSBTUEVDSUFMX1NUQUdFX1VOSVQ7XG4gICAgICAgIHN0YWdlRWwuY2xhc3NMaXN0LnRvZ2dsZSgnc3RhZ2UtZnVsbCcsIHN0YWdlRnVsbCk7XG4gICAgICAgIGNvbnN0IHNlZ3MgPSBzdGFnZUVsLnF1ZXJ5U2VsZWN0b3JBbGwoJy5nYXVnZS1zZWcnKTtcbiAgICAgICAgc2Vncy5mb3JFYWNoKChzZWcsIHNlZ0lkeCkgPT4ge1xuICAgICAgICAgIHNlZy5jbGFzc0xpc3QudG9nZ2xlKCdmaWxsZWQnLCBzZWdJZHggPCBzdGFnZVRpY2tzKTtcbiAgICAgICAgfSk7XG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBHb2FsIHNjcmVlbiB2YWx1ZXNcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ2dvYWwnKSB7XG4gICAgICBjb25zdCBhcnJpdmFsID0gTWF0aC5tYXgoMC4wMSwgVElNRV9MSU1JVCAtIHRoaXMudGltZVJlbWFpbmluZyk7XG4gICAgICBkLmdvYWxUaW1lVmFsdWUudGV4dENvbnRlbnQgPSBgJHthcnJpdmFsLnRvRml4ZWQoMil9XHU3OUQyYDtcbiAgICAgIGQuZ29hbEJlc3RWYWx1ZS50ZXh0Q29udGVudCA9XG4gICAgICAgIHRoaXMuYmVzdFRpbWUgIT09IG51bGwgPyBgJHt0aGlzLmJlc3RUaW1lLnRvRml4ZWQoMil9XHU3OUQyYCA6IGAke2Fycml2YWwudG9GaXhlZCgyKX1cdTc5RDJgO1xuICAgICAgZC5nb2FsTmV3UmVjb3JkLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICF0aGlzLmlzTmV3UmVjb3JkKTtcbiAgICB9XG5cbiAgICAvLyBUaW1lIHVwIHNjcmVlbiB2YWx1ZXNcbiAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3RpbWV1cCcpIHtcbiAgICAgIGNvbnN0IHJlbSA9IE1hdGgubWF4KDAuMSwgVE9UQUxfRElTVEFOQ0UgLSB0aGlzLmRpc3RhbmNlKTtcbiAgICAgIGQudGltZXVwUmVtYWluVmFsdWUudGV4dENvbnRlbnQgPSBgXHUzMDQyXHUzMDY4ICR7cmVtLnRvRml4ZWQoMSl9bSBcdTMwNjdcdTMwNTdcdTMwNUZcdTIwMjZgO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICBjb25zdCBkID0gdGhpcy5kb207XG5cbiAgICAvLyBUaXRsZSAmIG1vZGFsIGJ1dHRvbnNcbiAgICBkLmJ0blN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydFJ1bigpKTtcbiAgICBkLmJ0bkhvd3RvLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5ob3d0b09wZW4gPSB0cnVlO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcbiAgICBkLmJ0bkhvd3RvQ2xvc2UuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLmhvd3RvT3BlbiA9IGZhbHNlO1xuICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICB9KTtcbiAgICBkLmhvd3RvTW9kYWwuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoZSkgPT4ge1xuICAgICAgaWYgKGUudGFyZ2V0ID09PSBkLmhvd3RvTW9kYWwpIHtcbiAgICAgICAgdGhpcy5ob3d0b09wZW4gPSBmYWxzZTtcbiAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIC8vIFBhdXNlIGNvbnRyb2xzXG4gICAgZC5idG5QYXVzZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsIChlKSA9PiB7XG4gICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJykgdGhpcy5wYXVzZSgpO1xuICAgICAgZWxzZSBpZiAodGhpcy5waGFzZSA9PT0gJ3BhdXNlZCcpIHRoaXMucmVzdW1lKCk7XG4gICAgfSk7XG4gICAgZC5idG5SZXN1bWUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnJlc3VtZSgpKTtcbiAgICBkLmJ0blBhdXNlUmV0cnkuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLnN0YXJ0UnVuKCkpO1xuICAgIGQuYnRuUGF1c2VUaXRsZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuZ29Ub1RpdGxlKCkpO1xuXG4gICAgLy8gUmVzdWx0IGJ1dHRvbnNcbiAgICBkLmJ0bkdvYWxSZXRyeS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHRoaXMuc3RhcnRSdW4oKSk7XG4gICAgZC5idG5Hb2FsVGl0bGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB0aGlzLmdvVG9UaXRsZSgpKTtcbiAgICBkLmJ0blRpbWV1cFJldHJ5LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5zdGFydFJ1bigpKTtcbiAgICBkLmJ0blRpbWV1cFRpdGxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4gdGhpcy5nb1RvVGl0bGUoKSk7XG5cbiAgICAvLyBPbi1zY3JlZW4gYWN0aW9uIGJ1dHRvbnMgKHBvaW50ZXJkb3duIHByZXZlbnRzIGNsaWNrL2NhbnZhcyBkb3VibGUtZmlyZSEpXG4gICAgY29uc3QgYmluZEFjdGlvbkJ0biA9IChidG46IEhUTUxCdXR0b25FbGVtZW50LCBmbjogKCkgPT4gdm9pZCkgPT4ge1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBmbigpO1xuICAgICAgfSk7XG4gICAgICAvLyBQcmV2ZW50IGFjY2lkZW50YWwga2V5Ym9hcmQgU3BhY2UgdHJpZ2dlcmluZyBmb2N1c2VkIGJ1dHRvbiBhZnRlciBjbGlja1xuICAgICAgYnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBlLnN0b3BQcm9wYWdhdGlvbigpO1xuICAgICAgICBidG4uYmx1cigpO1xuICAgICAgfSk7XG4gICAgfTtcblxuICAgIGJpbmRBY3Rpb25CdG4oZC5idG5MZWZ0LCAoKSA9PiB0aGlzLm1vdmVMYW5lKC0xKSk7XG4gICAgYmluZEFjdGlvbkJ0bihkLmJ0blJpZ2h0LCAoKSA9PiB0aGlzLm1vdmVMYW5lKDEpKTtcbiAgICBiaW5kQWN0aW9uQnRuKGQuYnRuSnVtcCwgKCkgPT4gdGhpcy5qdW1wKCkpO1xuICAgIGJpbmRBY3Rpb25CdG4oZC5idG5TcGVjaWFsLCAoKSA9PiB0aGlzLnRyaWdnZXJTcGVjaWFsKCkpO1xuXG4gICAgLy8gQ2FudmFzIHN3aXBlICYgdGFwIGdlc3R1cmVzIChzaW5nbGUgYWN0aXZlIHBvaW50ZXIsIHplcm8gY29uZmxpY3Qgd2l0aCBidXR0b25zKVxuICAgIGQuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxheWluZycgfHwgdGhpcy5wbGF5ZXIuc3R1blRpbWVyID4gMCkgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuYWN0aXZlUG9pbnRlcklkICE9PSBudWxsKSByZXR1cm47XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJJZCA9IGUucG9pbnRlcklkO1xuICAgICAgdGhpcy5wb2ludGVyU3RhcnRYID0gZS5jbGllbnRYO1xuICAgICAgdGhpcy5wb2ludGVyU3RhcnRZID0gZS5jbGllbnRZO1xuICAgICAgdGhpcy5wb2ludGVyU3RhcnRUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgICB0aGlzLnBvaW50ZXJHZXN0dXJlQ29uc3VtZWQgPSBmYWxzZTtcbiAgICB9KTtcblxuICAgIGQuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJtb3ZlJywgKGUpID0+IHtcbiAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gdGhpcy5hY3RpdmVQb2ludGVySWQgfHwgdGhpcy5wb2ludGVyR2VzdHVyZUNvbnN1bWVkKSByZXR1cm47XG4gICAgICBjb25zdCBkeCA9IGUuY2xpZW50WCAtIHRoaXMucG9pbnRlclN0YXJ0WDtcbiAgICAgIGNvbnN0IGR5ID0gZS5jbGllbnRZIC0gdGhpcy5wb2ludGVyU3RhcnRZO1xuICAgICAgY29uc3QgdGhyZXNob2xkID0gMjY7XG5cbiAgICAgIGlmIChNYXRoLmFicyhkeCkgPj0gdGhyZXNob2xkICYmIE1hdGguYWJzKGR4KSA+IE1hdGguYWJzKGR5KSAqIDEuMTUpIHtcbiAgICAgICAgdGhpcy5wb2ludGVyR2VzdHVyZUNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5tb3ZlTGFuZShkeCA8IDAgPyAtMSA6IDEpO1xuICAgICAgfSBlbHNlIGlmIChkeSA8PSAtdGhyZXNob2xkICYmIE1hdGguYWJzKGR5KSA+IE1hdGguYWJzKGR4KSAqIDEuMTUpIHtcbiAgICAgICAgdGhpcy5wb2ludGVyR2VzdHVyZUNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5qdW1wKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBjb25zdCBmaW5pc2hQb2ludGVyID0gKGU6IFBvaW50ZXJFdmVudCwgYWxsb3dUYXA6IGJvb2xlYW4pID0+IHtcbiAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gdGhpcy5hY3RpdmVQb2ludGVySWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGR4ID0gZS5jbGllbnRYIC0gdGhpcy5wb2ludGVyU3RhcnRYO1xuICAgICAgY29uc3QgZHkgPSBlLmNsaWVudFkgLSB0aGlzLnBvaW50ZXJTdGFydFk7XG4gICAgICBjb25zdCBlbGFwc2VkID0gcGVyZm9ybWFuY2Uubm93KCkgLSB0aGlzLnBvaW50ZXJTdGFydFRpbWU7XG4gICAgICBjb25zdCB3YXNDb25zdW1lZCA9IHRoaXMucG9pbnRlckdlc3R1cmVDb25zdW1lZDtcblxuICAgICAgdGhpcy5hY3RpdmVQb2ludGVySWQgPSBudWxsO1xuICAgICAgdGhpcy5wb2ludGVyR2VzdHVyZUNvbnN1bWVkID0gZmFsc2U7XG5cbiAgICAgIGlmIChhbGxvd1RhcCAmJiAhd2FzQ29uc3VtZWQgJiYgTWF0aC5oeXBvdChkeCwgZHkpIDwgMjIgJiYgZWxhcHNlZCA8IDI4MCkge1xuICAgICAgICB0aGlzLmp1bXAoKTtcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgZC5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgKGUpID0+IGZpbmlzaFBvaW50ZXIoZSwgdHJ1ZSkpO1xuICAgIGQuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCAoZSkgPT4gZmluaXNoUG9pbnRlcihlLCBmYWxzZSkpO1xuXG4gICAgLy8gS2V5Ym9hcmQgY29udHJvbHMgKFBDKVxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLmhvd3RvT3Blbikge1xuICAgICAgICBpZiAoZS5jb2RlID09PSAnRXNjYXBlJykge1xuICAgICAgICAgIHRoaXMuaG93dG9PcGVuID0gZmFsc2U7XG4gICAgICAgICAgdGhpcy5zeW5jVUkoKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmIChcbiAgICAgICAgZS5jb2RlID09PSAnQXJyb3dMZWZ0JyB8fFxuICAgICAgICBlLmNvZGUgPT09ICdBcnJvd1JpZ2h0JyB8fFxuICAgICAgICBlLmNvZGUgPT09ICdBcnJvd1VwJyB8fFxuICAgICAgICBlLmNvZGUgPT09ICdTcGFjZSdcbiAgICAgICkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB9XG5cbiAgICAgIGlmIChlLnJlcGVhdCkgcmV0dXJuO1xuXG4gICAgICBpZiAoZS5jb2RlID09PSAnRXNjYXBlJyB8fCBlLmNvZGUgPT09ICdLZXlQJykge1xuICAgICAgICBpZiAodGhpcy5waGFzZSA9PT0gJ3BsYXlpbmcnKSB0aGlzLnBhdXNlKCk7XG4gICAgICAgIGVsc2UgaWYgKHRoaXMucGhhc2UgPT09ICdwYXVzZWQnKSB0aGlzLnJlc3VtZSgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLnBoYXNlID09PSAndGl0bGUnKSB7XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdFbnRlcicgfHwgZS5jb2RlID09PSAnU3BhY2UnKSB7XG4gICAgICAgICAgdGhpcy5zdGFydFJ1bigpO1xuICAgICAgICB9XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuXG4gICAgICBpZiAoZS5jb2RlID09PSAnQXJyb3dMZWZ0JyB8fCBlLmNvZGUgPT09ICdLZXlBJykge1xuICAgICAgICB0aGlzLm1vdmVMYW5lKC0xKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dSaWdodCcgfHwgZS5jb2RlID09PSAnS2V5RCcpIHtcbiAgICAgICAgdGhpcy5tb3ZlTGFuZSgxKTtcbiAgICAgIH0gZWxzZSBpZiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUuY29kZSA9PT0gJ0Fycm93VXAnIHx8IGUuY29kZSA9PT0gJ0tleVcnKSB7XG4gICAgICAgIHRoaXMuanVtcCgpO1xuICAgICAgfSBlbHNlIGlmIChlLmNvZGUgPT09ICdLZXlCJykge1xuICAgICAgICB0aGlzLnRyaWdnZXJTcGVjaWFsKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyBBdXRvLXBhdXNlIG9uIHRhYiBoaWRkZW5cbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgKCkgPT4ge1xuICAgICAgaWYgKGRvY3VtZW50LmhpZGRlbiAmJiB0aGlzLnBoYXNlID09PSAncGxheWluZycpIHtcbiAgICAgICAgdGhpcy5wYXVzZSgpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgUnVubmVyR2FtZSB9IGZyb20gJy4vZ2FtZSc7XG5cbmZ1bmN0aW9uIGdldEVsPFQgZXh0ZW5kcyBIVE1MRWxlbWVudD4oaWQ6IHN0cmluZyk6IFQge1xuICBjb25zdCBlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTtcbiAgaWYgKCFlbCkge1xuICAgIHRocm93IG5ldyBFcnJvcihgTWlzc2luZyByZXF1aXJlZCBET00gZWxlbWVudDogIyR7aWR9YCk7XG4gIH1cbiAgcmV0dXJuIGVsIGFzIFQ7XG59XG5cbmZ1bmN0aW9uIGJvb3QoKTogdm9pZCB7XG4gIGNvbnN0IGdhbWUgPSBuZXcgUnVubmVyR2FtZSh7XG4gICAgc3RhZ2U6IGdldEVsPEhUTUxFbGVtZW50PignZ2FtZS1zdGFnZScpLFxuICAgIGNhbnZhczogZ2V0RWw8SFRNTENhbnZhc0VsZW1lbnQ+KCdnYW1lLWNhbnZhcycpLFxuICAgIHRpdGxlU2NyZWVuOiBnZXRFbDxIVE1MRWxlbWVudD4oJ3NjcmVlbi10aXRsZScpLFxuICAgIGhvd3RvTW9kYWw6IGdldEVsPEhUTUxFbGVtZW50PignbW9kYWwtaG93dG8nKSxcbiAgICBodWQ6IGdldEVsPEhUTUxFbGVtZW50PignZ2FtZS1odWQnKSxcbiAgICBjb250cm9sczogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdnYW1lLWNvbnRyb2xzJyksXG4gICAgY291bnRkb3duT3ZlcmxheTogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdvdmVybGF5LWNvdW50ZG93bicpLFxuICAgIGNvdW50ZG93bk51bWJlcjogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdjb3VudGRvd24tbnVtYmVyJyksXG4gICAgY3V0aW5PdmVybGF5OiBnZXRFbDxIVE1MRWxlbWVudD4oJ292ZXJsYXktY3V0aW4nKSxcbiAgICBjdXRpbkJhbmQ6IGdldEVsPEhUTUxFbGVtZW50PignY3V0aW4tYmFuZCcpLFxuICAgIGN1dGluU3RyZWFrczogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdjdXRpbi1zdHJlYWtzJyksXG4gICAgcGF1c2VNb2RhbDogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdtb2RhbC1wYXVzZScpLFxuICAgIGdvYWxTY3JlZW46IGdldEVsPEhUTUxFbGVtZW50Pignc2NyZWVuLWdvYWwnKSxcbiAgICB0aW1ldXBTY3JlZW46IGdldEVsPEhUTUxFbGVtZW50Pignc2NyZWVuLXRpbWV1cCcpLFxuICAgIHRpdGxlQmVzdFdyYXA6IGdldEVsPEhUTUxFbGVtZW50PigndGl0bGUtYmVzdC13cmFwJyksXG4gICAgdGl0bGVCZXN0VmFsdWU6IGdldEVsPEhUTUxFbGVtZW50PigndGl0bGUtYmVzdC12YWx1ZScpLFxuICAgIGh1ZFRpbWU6IGdldEVsPEhUTUxFbGVtZW50PignaHVkLXRpbWUnKSxcbiAgICBodWREaXN0OiBnZXRFbDxIVE1MRWxlbWVudD4oJ2h1ZC1kaXN0JyksXG4gICAgaHVkUHJvZ3Jlc3NGaWxsOiBnZXRFbDxIVE1MRWxlbWVudD4oJ2h1ZC1wcm9ncmVzcy1maWxsJyksXG4gICAgaHVkUHJvZ3Jlc3NSdW5uZXI6IGdldEVsPEhUTUxFbGVtZW50PignaHVkLXByb2dyZXNzLXJ1bm5lcicpLFxuICAgIGh1ZFN0YXR1c0JhZGdlOiBnZXRFbDxIVE1MRWxlbWVudD4oJ2h1ZC1zdGF0dXMtYmFkZ2UnKSxcbiAgICBidG5TdGFydDogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tc3RhcnQnKSxcbiAgICBidG5Ib3d0bzogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4taG93dG8nKSxcbiAgICBidG5Ib3d0b0Nsb3NlOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1ob3d0by1jbG9zZScpLFxuICAgIGJ0blBhdXNlOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1wYXVzZScpLFxuICAgIGJ0blJlc3VtZTogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tcmVzdW1lJyksXG4gICAgYnRuUGF1c2VSZXRyeTogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tcGF1c2UtcmV0cnknKSxcbiAgICBidG5QYXVzZVRpdGxlOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1wYXVzZS10aXRsZScpLFxuICAgIGJ0bkxlZnQ6IGdldEVsPEhUTUxCdXR0b25FbGVtZW50PignYnRuLWxlZnQnKSxcbiAgICBidG5KdW1wOiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi1qdW1wJyksXG4gICAgYnRuUmlnaHQ6IGdldEVsPEhUTUxCdXR0b25FbGVtZW50PignYnRuLXJpZ2h0JyksXG4gICAgYnRuU3BlY2lhbDogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tc3BlY2lhbCcpLFxuICAgIHNwZWNpYWxUaXRsZTogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdzcGVjaWFsLXRpdGxlJyksXG4gICAgc3BlY2lhbER1cmF0aW9uOiBnZXRFbDxIVE1MRWxlbWVudD4oJ3NwZWNpYWwtZHVyYXRpb24nKSxcbiAgICBzcGVjaWFsUGN0OiBnZXRFbDxIVE1MRWxlbWVudD4oJ3NwZWNpYWwtcGN0JyksXG4gICAgc3BlY2lhbEdhaW5Qb3A6IGdldEVsPEhUTUxFbGVtZW50Pignc3BlY2lhbC1nYWluLXBvcCcpLFxuICAgIGJ0bkdvYWxSZXRyeTogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tZ29hbC1yZXRyeScpLFxuICAgIGJ0bkdvYWxUaXRsZTogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tZ29hbC10aXRsZScpLFxuICAgIGJ0blRpbWV1cFJldHJ5OiBnZXRFbDxIVE1MQnV0dG9uRWxlbWVudD4oJ2J0bi10aW1ldXAtcmV0cnknKSxcbiAgICBidG5UaW1ldXBUaXRsZTogZ2V0RWw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCdidG4tdGltZXVwLXRpdGxlJyksXG4gICAgZ29hbFRpbWVWYWx1ZTogZ2V0RWw8SFRNTEVsZW1lbnQ+KCdnb2FsLXRpbWUtdmFsdWUnKSxcbiAgICBnb2FsQmVzdFZhbHVlOiBnZXRFbDxIVE1MRWxlbWVudD4oJ2dvYWwtYmVzdC12YWx1ZScpLFxuICAgIGdvYWxOZXdSZWNvcmQ6IGdldEVsPEhUTUxFbGVtZW50PignZ29hbC1uZXctcmVjb3JkJyksXG4gICAgdGltZXVwUmVtYWluVmFsdWU6IGdldEVsPEhUTUxFbGVtZW50PigndGltZXVwLXJlbWFpbi12YWx1ZScpLFxuICB9KTtcblxuICB3aW5kb3cuZ2FtZSA9IGdhbWUuZ2V0SGFuZGxlKCk7XG4gIGdhbWUuc3RhcnRMb29wKCk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsIGJvb3QpO1xufSBlbHNlIHtcbiAgYm9vdCgpO1xufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7QUFBTyxNQUFNLGdCQUFnQjtBQUN0QixNQUFNLGlCQUFpQjtBQUV2QixNQUFNLGlCQUFpQjtBQUN2QixNQUFNLGFBQWE7QUFDbkIsTUFBTSxhQUFhO0FBQ25CLE1BQU0sY0FBYztBQUVwQixNQUFNLGdCQUFnQjtBQUN0QixNQUFNLHNCQUFzQjtBQUU1QixNQUFNLDJCQUEyQixDQUFDLEdBQUcsR0FBSyxLQUFLLEVBQUk7QUFDbkQsTUFBTSxpQkFBaUI7QUFDdkIsTUFBTSx5QkFBeUI7QUFFL0IsTUFBTSxtQkFBbUI7QUFDekIsTUFBTSx1QkFBdUI7QUFDN0IsTUFBTSxrQkFBa0I7QUFFeEIsTUFBTSxnQkFBZ0I7QUFDdEIsTUFBTSxlQUFlO0FBQ3JCLE1BQU0sNEJBQTRCO0FBRWxDLE1BQU0sWUFBWTtBQUNsQixNQUFNLFlBQVk7QUFFbEIsTUFBTSxxQkFBcUI7QUFDM0IsTUFBTSxxQkFBcUI7QUFDM0IsTUFBTSx3QkFBd0I7QUFDOUIsTUFBTSxvQkFBb0IscUJBQXFCO0FBQy9DLE1BQU0sb0JBQW9CO0FBQzFCLE1BQU0sc0JBQXNCO0FBQzVCLE1BQU0seUJBQXlCO0FBRS9CLFdBQVMsMEJBQTBCLFFBQXdCO0FBQ2hFLFVBQU0sVUFBVSxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksb0JBQW9CLEtBQUssTUFBTSxNQUFNLENBQUMsQ0FBQztBQUM1RSxXQUFPLHlCQUF5QixPQUFPO0FBQUEsRUFDekM7QUFFTyxNQUFNLGNBQWM7QUFDcEIsTUFBTSwyQkFBMkI7QUFDakMsTUFBTSxvQkFBb0I7QUFFMUIsTUFBTSxvQkFBb0I7QUFFMUIsTUFBTSxTQUFTO0FBQUEsSUFDcEIsYUFBYTtBQUFBLElBQ2IsT0FBTztBQUFBLElBQ1AsaUJBQWlCO0FBQUEsSUFDakIsVUFBVTtBQUFBLElBQ1Ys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
