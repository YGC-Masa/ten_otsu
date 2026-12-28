import {
  LANE_LOCK_Z,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PALETTE,
  SOBA_BIKE_SPAWN_Z,
  TOTAL_DISTANCE,
  VISIBLE_DISTANCE,
} from './constants';
import {
  FloatingText,
  FlyingObstacle,
  GamePhase,
  HandballEffect,
  Obstacle,
  Particle,
  PlayerState,
  RecoveryMark,
} from './types';

const HORIZON_Y = 258;
const PLAYER_Y = 720;
const CAMERA_DIST = 4.2;
const ROAD_HALF_WIDTH_AT_PLAYER = 204;
const LANE_WIDTH_AT_PLAYER = 132;

export interface RenderContextState {
  phase: GamePhase;
  distance: number;
  time: number;
  player: PlayerState;
  obstacles: Obstacle[];
  recoveryMarks: RecoveryMark[];
  flyingObstacles: FlyingObstacle[];
  handball: HandballEffect;
  particles: Particle[];
  floatingTexts: FloatingText[];
}

interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
}

export function projectPoint(z: number, laneOffset: number): ProjectedPoint {
  const clampedZ = Math.max(-CAMERA_DIST + 0.5, z);
  const scale = CAMERA_DIST / (CAMERA_DIST + clampedZ);
  const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * scale;
  const x = LOGICAL_WIDTH * 0.5 + laneOffset * LANE_WIDTH_AT_PLAYER * scale;
  return { x, y, scale };
}

function projectRoadEdge(z: number, side: -1 | 1, extraUnits = 0): ProjectedPoint {
  const clampedZ = Math.max(-CAMERA_DIST + 0.5, z);
  const scale = CAMERA_DIST / (CAMERA_DIST + clampedZ);
  const y = HORIZON_Y + (PLAYER_Y - HORIZON_Y) * scale;
  const x =
    LOGICAL_WIDTH * 0.5 +
    side * (ROAD_HALF_WIDTH_AT_PLAYER + extraUnits) * scale;
  return { x, y, scale };
}

const SHOP_TYPES = [
  {
    name: 'パン',
    awningA: '#E89B4C',
    awningB: '#FFF5E1',
    wall: '#F9E6CC',
    trim: '#B86A2E',
    accent: '#D97C2B',
  },
  {
    name: 'お花',
    awningA: '#6CC6A7',
    awningB: '#FFF7F2',
    wall: '#F3FAF6',
    trim: '#43967A',
    accent: '#F07592',
  },
  {
    name: '青果',
    awningA: '#E65A5A',
    awningB: '#FFF7E6',
    wall: '#FFF2DC',
    trim: '#B63E3E',
    accent: '#6CB859',
  },
] as const;

export class StreetRenderer {
  private ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  public render(state: RenderContextState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    this.drawSkyAndHorizon(ctx, state.distance);
    this.drawArcadeRoofAndWalls(ctx, state.distance);
    this.drawTiledRoad(ctx, state.distance);
    this.drawSobaBikeLaneHighlight(ctx, state.obstacles, state.time);
    this.drawStorefronts(ctx, state.distance, state.time);
    this.drawBuntingFlags(ctx, state.distance, state.time);

    // Draw patisserie goal arch when approaching (within 55m)
    const goalZ = TOTAL_DISTANCE - state.distance;
    if (goalZ <= 55 && goalZ >= -2) {
      this.drawPatisserieGoal(ctx, goalZ, state.time);
    }

    // Collect depth-sorted obstacles, recovery marks & player
    const drawList: Array<{ z: number; draw: () => void }> = [];

    for (const mark of state.recoveryMarks) {
      if (mark.collected || mark.z < -2.0 || mark.z > VISIBLE_DISTANCE + 2) continue;
      drawList.push({
        z: mark.z,
        draw: () => this.drawRecoveryMark(ctx, mark, state.time),
      });
    }

    for (const obs of state.obstacles) {
      const maxZ = obs.kind === 'soba_bike' ? SOBA_BIKE_SPAWN_Z + 2 : VISIBLE_DISTANCE + 2;
      if (obs.z < -2.2 || obs.z > maxZ) continue;
      drawList.push({
        z: obs.z,
        draw: () => this.drawObstacle(ctx, obs, state.time),
      });
    }

    // Player sits at z = 0
    drawList.push({
      z: 0,
      draw: () => this.drawChibiSatomi(ctx, state.player, state.time),
    });

    // Handball projectile
    if (state.handball.active) {
      drawList.push({
        z: state.handball.z,
        draw: () => this.drawHandball(ctx, state.handball),
      });
    }

    // Sort far-to-near (larger z first)
    drawList.sort((a, b) => b.z - a.z);
    for (const item of drawList) {
      item.draw();
    }

    // Blown-away obstacles (always rendered on top for comedic impact)
    for (const fly of state.flyingObstacles) {
      this.drawFlyingObstacle(ctx, fly);
    }

    // Early warning bell + arrow overlay for approaching soba delivery bicycles
    this.drawSobaBikeWarnings(ctx, state.obstacles, state.time);

    // Wind / dust / sparkle particles
    this.drawParticles(ctx, state.particles);

    // Floating +25% sparkle popups
    this.drawFloatingTexts(ctx, state.floatingTexts);

    // Boost speed lines at screen edges
    if (state.player.boostTimer > 0) {
      this.drawBoostSpeedLines(ctx, state.time, state.player.boostTimer);
    }

    // Subtle hit red vignette flash
    if (state.player.hitFlashTimer > 0) {
      const a = Math.min(0.32, state.player.hitFlashTimer * 0.9);
      ctx.fillStyle = `rgba(230, 72, 92, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    ctx.restore();
  }

  private drawSkyAndHorizon(ctx: CanvasRenderingContext2D, distance: number): void {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 40);
    skyGrad.addColorStop(0, '#74C7F0');
    skyGrad.addColorStop(0.55, '#BCE7FA');
    skyGrad.addColorStop(1, '#FFF4DD');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, HORIZON_Y + 40);

    // Soft sunlit clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    const drift = (distance * 0.6) % 180;
    this.drawCloud(ctx, 110 + (drift % 60), 125, 42);
    this.drawCloud(ctx, 395 - (drift % 50), 108, 36);
    this.drawCloud(ctx, 265, 165, 28);

    // Warm ground base below horizon
    ctx.fillStyle = '#F0DEC5';
    ctx.fillRect(0, HORIZON_Y, LOGICAL_WIDTH, LOGICAL_HEIGHT - HORIZON_Y);
  }

  private drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.beginPath();
    ctx.arc(x, y, r * 0.65, 0, Math.PI * 2);
    ctx.arc(x + r * 0.55, y - r * 0.15, r * 0.55, 0, Math.PI * 2);
    ctx.arc(x + r * 1.05, y + r * 0.05, r * 0.45, 0, Math.PI * 2);
    ctx.arc(x - r * 0.5, y + r * 0.08, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawArcadeRoofAndWalls(ctx: CanvasRenderingContext2D, distance: number): void {
    // Glass skylight arch ribs scrolling from horizon
    const ribSpacing = 6.0;
    const offset = distance % ribSpacing;

    // Translucent glass arcade canopy tint
    const canopyGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
    canopyGrad.addColorStop(0, 'rgba(255, 250, 240, 0.38)');
    canopyGrad.addColorStop(1, 'rgba(255, 244, 224, 0.12)');
    ctx.fillStyle = canopyGrad;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, HORIZON_Y);

    for (let z = 36 - offset; z >= 0.5; z -= ribSpacing) {
      const left = projectRoadEdge(z, -1, 56);
      const right = projectRoadEdge(z, 1, 56);
      const span = right.x - left.x;
      const wallTopY = left.y - 255 * left.scale;
      const archPeakY = wallTopY - 120 * left.scale;

      ctx.strokeStyle = 'rgba(255, 248, 236, 0.85)';
      ctx.lineWidth = Math.max(1.5, 6 * left.scale);
      ctx.beginPath();
      ctx.moveTo(left.x, wallTopY);
      ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, archPeakY, right.x, wallTopY);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(130, 102, 85, 0.35)';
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

      // Subtle vertical pillar hint
      if (span > 60) {
        ctx.strokeStyle = 'rgba(145, 114, 94, 0.25)';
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

  private drawTiledRoad(ctx: CanvasRenderingContext2D, distance: number): void {
    const farLeft = projectRoadEdge(40, -1, 0);
    const farRight = projectRoadEdge(40, 1, 0);
    const nearLeft = projectRoadEdge(-2.5, -1, 0);
    const nearRight = projectRoadEdge(-2.5, 1, 0);

    // Sidewalks
    const farSideL = projectRoadEdge(40, -1, 80);
    const nearSideL = projectRoadEdge(-2.5, -1, 80);
    const farSideR = projectRoadEdge(40, 1, 80);
    const nearSideR = projectRoadEdge(-2.5, 1, 80);

    ctx.fillStyle = '#E7D1B5';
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

    // Road base gradient
    const roadGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, LOGICAL_HEIGHT);
    roadGrad.addColorStop(0, '#F7E7D0');
    roadGrad.addColorStop(0.5, '#F3DFC3');
    roadGrad.addColorStop(1, '#E8CEAE');
    ctx.fillStyle = roadGrad;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.closePath();
    ctx.fill();

    // Alternating perspective stone/terrazzo tile bands
    const tileLen = 2.0;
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
        ctx.fillStyle = 'rgba(255, 250, 240, 0.42)';
        ctx.beginPath();
        ctx.moveTo(fl.x, fl.y);
        ctx.lineTo(fr.x, fr.y);
        ctx.lineTo(nr.x, nr.y);
        ctx.lineTo(nl.x, nl.y);
        ctx.closePath();
        ctx.fill();
      }

      // Horizontal tile seam
      ctx.strokeStyle = 'rgba(176, 138, 102, 0.25)';
      ctx.lineWidth = Math.max(1, 1.8 * fl.scale);
      ctx.beginPath();
      ctx.moveTo(fl.x, fl.y);
      ctx.lineTo(fr.x, fr.y);
      ctx.stroke();

      // Subtle checkerboard highlight in center lane
      if (!isAlt) {
        const cfl = projectPoint(zFar, -0.5);
        const cfr = projectPoint(zFar, 0.5);
        const cnl = projectPoint(Math.max(-2.4, zNear), -0.5);
        const cnr = projectPoint(Math.max(-2.4, zNear), 0.5);
        ctx.fillStyle = 'rgba(255, 244, 224, 0.28)';
        ctx.beginPath();
        ctx.moveTo(cfl.x, cfl.y);
        ctx.lineTo(cfr.x, cfr.y);
        ctx.lineTo(cnr.x, cnr.y);
        ctx.lineTo(cnl.x, cnl.y);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Curb edges (strawberry & cream accent trim)
    ctx.strokeStyle = '#C99A73';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(farLeft.x, farLeft.y);
    ctx.lineTo(nearLeft.x, nearLeft.y);
    ctx.moveTo(farRight.x, farRight.y);
    ctx.lineTo(nearRight.x, nearRight.y);
    ctx.stroke();

    // 3-lane dividers (between lane -1/0 and lane 0/1)
    ctx.save();
    ctx.strokeStyle = 'rgba(230, 72, 92, 0.36)';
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

  private drawStorefronts(ctx: CanvasRenderingContext2D, distance: number, time: number): void {
    const shopSpacing = 8.0;
    const startIdx = Math.floor(distance / shopSpacing);
    const frac = distance - startIdx * shopSpacing;

    for (let i = 5; i >= 0; i--) {
      const zFar = (i + 1) * shopSpacing - frac;
      const zNear = i * shopSpacing - frac;
      if (zNear < -1.5) continue;

      const idx = startIdx + i;
      // Do not draw regular shops past the patisserie goal
      const worldPos = idx * shopSpacing;
      if (worldPos > TOTAL_DISTANCE - 6) continue;

      const leftShop = SHOP_TYPES[idx % SHOP_TYPES.length];
      const rightShop = SHOP_TYPES[(idx + 1) % SHOP_TYPES.length];

      this.drawSingleShop(ctx, zFar, Math.max(-1.2, zNear), -1, leftShop, idx, time);
      this.drawSingleShop(ctx, zFar, Math.max(-1.2, zNear), 1, rightShop, idx + 7, time);
    }
  }

  private drawSingleShop(
    ctx: CanvasRenderingContext2D,
    zFar: number,
    zNear: number,
    side: -1 | 1,
    shop: (typeof SHOP_TYPES)[number],
    seed: number,
    time: number
  ): void {
    const baseFar = projectRoadEdge(zFar, side, 26);
    const baseNear = projectRoadEdge(zNear, side, 26);
    const outerFar = projectRoadEdge(zFar, side, 165);
    const outerNear = projectRoadEdge(zNear, side, 165);

    const hFar = 310 * baseFar.scale;
    const hNear = 310 * baseNear.scale;

    // Building facade wall
    ctx.fillStyle = shop.wall;
    ctx.beginPath();
    ctx.moveTo(baseFar.x, baseFar.y);
    ctx.lineTo(baseNear.x, baseNear.y);
    ctx.lineTo(baseNear.x, baseNear.y - hNear);
    ctx.lineTo(baseFar.x, baseFar.y - hFar);
    ctx.closePath();
    ctx.fill();

    // Colored top roof cornice trim
    ctx.fillStyle = shop.trim;
    ctx.beginPath();
    ctx.moveTo(baseFar.x, baseFar.y - hFar);
    ctx.lineTo(baseNear.x, baseNear.y - hNear);
    ctx.lineTo(baseNear.x, baseNear.y - hNear * 0.91);
    ctx.lineTo(baseFar.x, baseFar.y - hFar * 0.91);
    ctx.closePath();
    ctx.fill();

    // Side extension so no gaps appear at screen edges
    ctx.fillStyle = shop.wall;
    ctx.beginPath();
    ctx.moveTo(baseNear.x, baseNear.y);
    ctx.lineTo(outerNear.x, outerNear.y);
    ctx.lineTo(outerNear.x, outerNear.y - hNear);
    ctx.lineTo(baseNear.x, baseNear.y - hNear);
    ctx.closePath();
    ctx.fill();

    // Facade outline
    ctx.strokeStyle = 'rgba(74, 43, 29, 0.28)';
    ctx.lineWidth = Math.max(1, 2 * baseNear.scale);
    ctx.beginPath();
    ctx.moveTo(baseFar.x, baseFar.y);
    ctx.lineTo(baseNear.x, baseNear.y);
    ctx.lineTo(baseNear.x, baseNear.y - hNear);
    ctx.lineTo(baseFar.x, baseFar.y - hFar);
    ctx.closePath();
    ctx.stroke();

    // Warm shop window
    const winBotFar = baseFar.y - hFar * 0.14;
    const winBotNear = baseNear.y - hNear * 0.14;
    const winTopFar = baseFar.y - hFar * 0.56;
    const winTopNear = baseNear.y - hNear * 0.56;

    ctx.fillStyle = '#FFF9E8';
    ctx.beginPath();
    ctx.moveTo(baseFar.x + side * 4 * baseFar.scale, winBotFar);
    ctx.lineTo(baseNear.x + side * 4 * baseNear.scale, winBotNear);
    ctx.lineTo(baseNear.x + side * 4 * baseNear.scale, winTopNear);
    ctx.lineTo(baseFar.x + side * 4 * baseFar.scale, winTopFar);
    ctx.closePath();
    ctx.fill();

    // Striped awning jutting out slightly toward the sidewalk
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

    // Hanging shop signboard
    const zMid = (zFar + zNear) * 0.5;
    if (zMid > 1.0 && zMid < 26) {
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
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shop.name, signX + signW * 0.5, signY + signH * 0.52);
      }

      // Friendly sidewalk shopper / shopkeeper safely on the sidewalk (never on road!)
      if (seed % 3 === 0 && zMid > 1.5 && zMid < 22) {
        const pedPt = projectRoadEdge(zMid, side, 14);
        const ps = pedPt.scale;
        const bob = Math.sin(time * 4 + seed) * 2 * ps;
        ctx.save();
        ctx.translate(pedPt.x, pedPt.y + bob);
        // Body
        ctx.fillStyle = shop.accent;
        ctx.beginPath();
        ctx.ellipse(0, -24 * ps, 11 * ps, 16 * ps, 0, 0, Math.PI * 2);
        ctx.fill();
        // Apron
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(-6 * ps, -25 * ps, 12 * ps, 14 * ps);
        // Head
        ctx.fillStyle = '#FFE0C8';
        ctx.beginPath();
        ctx.arc(0, -45 * ps, 10 * ps, 0, Math.PI * 2);
        ctx.fill();
        // Hair cap
        ctx.fillStyle = '#5D4037';
        ctx.beginPath();
        ctx.arc(0, -48 * ps, 10 * ps, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  private drawBuntingFlags(ctx: CanvasRenderingContext2D, distance: number, time: number): void {
    const flagSpacing = 9.0;
    const offset = distance % flagSpacing;
    const colors = [PALETTE.strawberry, PALETTE.vanilla, PALETTE.mint, PALETTE.goldLight];

    for (let z = 34 - offset; z >= 2.0; z -= flagSpacing) {
      const left = projectRoadEdge(z, -1, 18);
      const right = projectRoadEdge(z, 1, 18);
      const s = left.scale;
      const yAnchor = left.y - 215 * s;
      const sag = 30 * s + Math.sin(time * 3 + z) * 3 * s;

      // Rope
      ctx.strokeStyle = 'rgba(130, 90, 68, 0.55)';
      ctx.lineWidth = Math.max(1, 2 * s);
      ctx.beginPath();
      ctx.moveTo(left.x, yAnchor);
      ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, yAnchor + sag, right.x, yAnchor);
      ctx.stroke();

      // Pennant triangles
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

  private drawPatisserieGoal(ctx: CanvasRenderingContext2D, goalZ: number, time: number): void {
    const left = projectRoadEdge(goalZ, -1, 14);
    const right = projectRoadEdge(goalZ, 1, 14);
    const s = left.scale;
    const width = right.x - left.x;
    const archH = 260 * s;

    ctx.save();
    // Finish ribbon line on road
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

    // Pillars
    const pillarW = 28 * s;
    ctx.fillStyle = PALETTE.vanilla;
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(1.5, 4 * s);
    ctx.fillRect(left.x - pillarW * 0.5, left.y - archH, pillarW, archH);
    ctx.strokeRect(left.x - pillarW * 0.5, left.y - archH, pillarW, archH);
    ctx.fillRect(right.x - pillarW * 0.5, right.y - archH, pillarW, archH);
    ctx.strokeRect(right.x - pillarW * 0.5, right.y - archH, pillarW, archH);

    // Top patisserie signboard
    const bannerH = 74 * s;
    const bannerY = left.y - archH - bannerH * 0.5;
    ctx.fillStyle = PALETTE.strawberry;
    this.roundRect(ctx, left.x - 10 * s, bannerY, width + 20 * s, bannerH, 16 * s);
    ctx.fill();
    ctx.strokeStyle = PALETTE.goldLight;
    ctx.lineWidth = Math.max(2, 5 * s);
    ctx.stroke();

    // Inner cream plate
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
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('限定チョコケーキ ゴール！', LOGICAL_WIDTH * 0.5, bannerY + bannerH * 0.52);
    }

    // Glossy dark chocolate whole cake emblem crowning the goal arch
    if (s > 0.14) {
      this.drawChocolateWholeCakeEmblem(ctx, LOGICAL_WIDTH * 0.5, bannerY - 4 * s, s * 0.85);
    }

    // Floating sparkle stars
    const sparkleY = bannerY - 12 * s + Math.sin(time * 6) * 5 * s;
    ctx.fillStyle = PALETTE.goldLight;
    this.drawStar(ctx, left.x + 20 * s, sparkleY, 10 * s);
    this.drawStar(ctx, right.x - 20 * s, sparkleY, 10 * s);
    ctx.restore();
  }

  private drawChocolateWholeCakeEmblem(
    ctx: CanvasRenderingContext2D,
    cx: number,
    baseY: number,
    s: number
  ): void {
    ctx.save();
    ctx.translate(cx, baseY);

    // Cream & gold plate
    ctx.fillStyle = '#FFF8EC';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    ctx.beginPath();
    ctx.ellipse(0, 0, 48 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark glossy chocolate cake cylinder body
    const bodyGrad = ctx.createLinearGradient(-34 * s, -32 * s, 34 * s, -4 * s);
    bodyGrad.addColorStop(0, '#5A2C16');
    bodyGrad.addColorStop(0.45, '#38170A');
    bodyGrad.addColorStop(1, '#220C04');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#1E0B04';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(-34 * s, -32 * s);
    ctx.lineTo(-34 * s, -6 * s);
    ctx.ellipse(0, -6 * s, 34 * s, 10 * s, 0, Math.PI, 0, true);
    ctx.lineTo(34 * s, -32 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base nut crunch trim
    ctx.fillStyle = '#B87B44';
    for (let i = -4; i <= 4; i++) {
      const a = (i / 4.5) * (Math.PI * 0.42);
      const nx = Math.sin(a) * 31 * s;
      const ny = -6 * s + Math.cos(a) * 8.5 * s;
      ctx.beginPath();
      ctx.arc(nx, ny, 2.2 * s, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy top chocolate glaze ellipse
    const topGrad = ctx.createRadialGradient(-10 * s, -36 * s, 3 * s, 0, -32 * s, 36 * s);
    topGrad.addColorStop(0, '#784125');
    topGrad.addColorStop(0.55, '#431D0D');
    topGrad.addColorStop(1, '#260E05');
    ctx.fillStyle = topGrad;
    ctx.beginPath();
    ctx.ellipse(0, -32 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Specular glaze shine on side & top
    ctx.fillStyle = 'rgba(255, 232, 206, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-18 * s, -22 * s, 4.5 * s, 11 * s, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-13 * s, -35 * s, 10 * s, 3 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Chocolate ribbon loops on top
    ctx.fillStyle = '#6D391F';
    ctx.strokeStyle = '#2B1106';
    ctx.lineWidth = Math.max(1, 1.8 * s);
    // Left loop
    ctx.beginPath();
    ctx.ellipse(-11 * s, -41 * s, 11 * s, 6.5 * s, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right loop
    ctx.beginPath();
    ctx.ellipse(11 * s, -41 * s, 11 * s, 6.5 * s, 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Ribbon highlight
    ctx.strokeStyle = 'rgba(220, 165, 122, 0.65)';
    ctx.lineWidth = Math.max(0.8, 1.6 * s);
    ctx.beginPath();
    ctx.arc(-11 * s, -42 * s, 6 * s, Math.PI * 1.1, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(11 * s, -42 * s, 6 * s, Math.PI * 1.15, Math.PI * 1.9);
    ctx.stroke();

    // Center bronze-chocolate pearl
    const pearlGrad = ctx.createRadialGradient(-1.5 * s, -41.5 * s, 1 * s, 0, -40 * s, 5.5 * s);
    pearlGrad.addColorStop(0, '#F6CE95');
    pearlGrad.addColorStop(0.55, '#B06E3B');
    pearlGrad.addColorStop(1, '#582C13');
    ctx.fillStyle = pearlGrad;
    ctx.beginPath();
    ctx.arc(0, -40 * s, 5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Gold leaf flakes on top glaze
    ctx.fillStyle = '#F9DF7B';
    ctx.fillRect(10 * s, -32 * s, 4.5 * s, 3 * s);
    ctx.fillRect(15 * s, -29 * s, 3 * s, 2.5 * s);
    ctx.fillStyle = '#FFEFA8';
    ctx.fillRect(-20 * s, -30 * s, 3.5 * s, 2.5 * s);

    ctx.restore();
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, obs: Obstacle, time: number): void {
    const pt = projectPoint(obs.z, obs.lanePos);
    const s = pt.scale;
    ctx.save();
    ctx.translate(pt.x, pt.y);
    if (obs.hit) {
      ctx.globalAlpha = 0.45;
    }

    switch (obs.kind) {
      case 'puddle':
        this.drawPuddleShape(ctx, s, time + obs.id);
        break;
      case 'crate':
        this.drawCrateShape(ctx, s);
        break;
      case 'sign':
        this.drawTallSignShape(ctx, s);
        break;
      case 'cat':
        this.drawCatShape(ctx, s, obs.animPhase, obs.yielding);
        break;
      case 'dog':
        this.drawDogShape(ctx, s, obs.animPhase, obs.yielding);
        break;
      case 'pigeon': {
        const dir = Math.sign(obs.pigeonEndLane - obs.pigeonStartLane) || 1;
        this.drawPigeonShape(ctx, s, obs.animPhase, dir, obs.yielding);
        break;
      }
      case 'crow': {
        const isWandering = !obs.yielding && !obs.hit && obs.z > LANE_LOCK_Z + 2.0;
        const dir = isWandering
          ? Math.sign(
              (obs.targetLane - obs.homeLane) * Math.sin(obs.animPhase * 0.34)
            )
          : obs.yielding
            ? obs.yieldDir
            : 0;
        this.drawCrowShape(ctx, s, obs.animPhase, dir, obs.z, obs.yielding, obs.hit);
        break;
      }
      case 'ojisan': {
        const lean = obs.yielding ? obs.yieldDir * 0.16 : (obs.lanePos - obs.homeLane) * 0.25;
        this.drawOjisanShape(ctx, s, obs.animPhase, lean, obs.yielding);
        break;
      }
      case 'soba_bike':
        this.drawSobaBikeShape(ctx, s, obs.animPhase, obs.yielding);
        break;
    }

    if (obs.yielding && s > 0.24) {
      const badgeY =
        obs.kind === 'ojisan' || obs.kind === 'soba_bike'
          ? -172 * s
          : obs.kind === 'crow'
            ? -154 * s
            : -92 * s;
      this.drawYieldBadge(ctx, 0, badgeY, s);
    }

    ctx.restore();
  }

  private drawYieldBadge(ctx: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#FFFDF5';
    ctx.strokeStyle = PALETTE.strawberry;
    ctx.lineWidth = Math.max(1.2, 2.5 * s);
    this.roundRect(ctx, -28 * s, -15 * s, 56 * s, 26 * s, 10 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.strawberryDark;
    ctx.font = `900 ${Math.max(8, Math.round(13 * s))}px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('おっと！', 0, -1 * s);
    ctx.restore();
  }

  private drawRecoveryMark(ctx: CanvasRenderingContext2D, mark: RecoveryMark, time: number): void {
    const pt = projectPoint(mark.z, mark.lane);
    const s = pt.scale;
    const pulse = 1 + Math.sin(time * 6 + mark.pulsePhase) * 0.08;
    const hover = Math.sin(time * 4.5 + mark.id) * 6 * s;
    const r = 34 * s * pulse;

    ctx.save();
    ctx.translate(pt.x, pt.y);

    // Ground glow ellipse
    ctx.fillStyle = 'rgba(123, 211, 182, 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 40 * s * pulse, 12 * s * pulse, 0, 0, Math.PI * 2);
    ctx.fill();

    // Floating center
    const cy = -42 * s + hover;
    ctx.translate(0, cy);

    // Outer radiant mint halo
    const aura = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r * 1.7);
    aura.addColorStop(0, 'rgba(162, 255, 224, 0.92)');
    aura.addColorStop(0.55, 'rgba(123, 211, 182, 0.45)');
    aura.addColorStop(1, 'rgba(123, 211, 182, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Main mint circle badge
    ctx.fillStyle = '#6DE0B9';
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(1.5, 4 * s);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner bright ring
    ctx.strokeStyle = '#2F8F71';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Crisp "⚡＋" symbol
    if (s > 0.16) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#1D6B53';
      ctx.lineWidth = Math.max(1, 3 * s);
      ctx.font = `900 ${Math.max(10, Math.round(24 * s))}px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('⚡＋', 0, 1 * s);
      ctx.fillText('⚡＋', 0, 1 * s);
    }

    // Orbiting mini sparkles
    ctx.fillStyle = '#FFF9C4';
    for (let i = 0; i < 3; i++) {
      const ang = time * 3.2 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(ang) * r * 1.15;
      const sy = Math.sin(ang) * r * 0.85;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.2, 3.2 * s), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCatShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    yielding: boolean
  ): void {
    const outline = '#4A2B1D';
    const bob = Math.abs(Math.sin(anim)) * 5 * s;
    const pawL = Math.sin(anim) * 7 * s;
    const pawR = -pawL;
    const tailWag = Math.sin(anim * 1.3) * 10 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 40 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -bob);

    // Curly tail behind
    ctx.strokeStyle = '#F29F4B';
    ctx.lineWidth = Math.max(2, 9 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(22 * s, -22 * s);
    ctx.quadraticCurveTo(42 * s + tailWag, -38 * s, 32 * s + tailWag, -56 * s);
    ctx.stroke();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.stroke();

    // Animated walking paws
    ctx.fillStyle = '#FFF7EC';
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

    // Plump tabby body
    ctx.fillStyle = '#F6AE5B';
    ctx.beginPath();
    ctx.ellipse(0, -24 * s, 30 * s, 21 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cream belly patch
    ctx.fillStyle = '#FFF6E8';
    ctx.beginPath();
    ctx.ellipse(0, -20 * s, 16 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute red bell collar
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

    // Pointy cat ears
    const drawEar = (side: -1 | 1) => {
      ctx.fillStyle = '#F6AE5B';
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(side * 10 * s, -68 * s);
      ctx.lineTo(side * 28 * s, -84 * s);
      ctx.lineTo(side * 27 * s, -54 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFB5C2';
      ctx.beginPath();
      ctx.moveTo(side * 14 * s, -66 * s);
      ctx.lineTo(side * 24 * s, -77 * s);
      ctx.lineTo(side * 23 * s, -58 * s);
      ctx.closePath();
      ctx.fill();
    };
    drawEar(-1);
    drawEar(1);

    // Big round cat head
    ctx.fillStyle = '#F6AE5B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    ctx.beginPath();
    ctx.ellipse(0, -54 * s, 28 * s, 23 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Forehead tabby stripes
    ctx.strokeStyle = '#C9752B';
    ctx.lineWidth = Math.max(1, 3 * s);
    ctx.lineCap = 'round';
    for (const sx of [-7, 0, 7]) {
      ctx.beginPath();
      ctx.moveTo(sx * s, -74 * s);
      ctx.lineTo(sx * s, -66 * s);
      ctx.stroke();
    }

    // Big shiny eyes
    ctx.fillStyle = outline;
    const eyeR = (yielding ? 5.2 : 4.2) * s;
    ctx.beginPath();
    ctx.arc(-11 * s, -55 * s, eyeR, 0, Math.PI * 2);
    ctx.arc(11 * s, -55 * s, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-12.5 * s, -56.5 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.arc(9.5 * s, -56.5 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Pink nose & ω mouth
    ctx.fillStyle = '#FF7E96';
    ctx.beginPath();
    ctx.arc(0, -49 * s, 2.8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.arc(-4 * s, -46 * s, 4 * s, 0, Math.PI);
    ctx.arc(4 * s, -46 * s, 4 * s, 0, Math.PI);
    ctx.stroke();

    // Whiskers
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

  private drawDogShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    yielding: boolean
  ): void {
    const outline = '#4A2B1D';
    const bounce = Math.abs(Math.sin(anim * 1.15)) * 7 * s;
    const pawL = Math.sin(anim * 1.15) * 9 * s;
    const pawR = -pawL;
    const tailWag = Math.sin(anim * 2.2) * 8 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -bounce);

    // Curly Shiba tail
    ctx.fillStyle = '#E6A75B';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.4 * s);
    ctx.beginPath();
    ctx.arc(28 * s + tailWag * 0.4, -36 * s, 12 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Trotting paws
    ctx.fillStyle = '#FFF9F0';
    ctx.beginPath();
    ctx.ellipse(-18 * s, -7 * s + Math.min(0, pawL), 10 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(18 * s, -7 * s + Math.min(0, pawR), 10 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy Shiba body
    ctx.fillStyle = '#E6A75B';
    ctx.beginPath();
    ctx.ellipse(0, -28 * s, 32 * s, 23 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Fluffy white chest
    ctx.fillStyle = '#FFF9F0';
    ctx.beginPath();
    ctx.ellipse(0, -24 * s, 19 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mint bandana collar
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

    // Perky triangular ears
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#E6A75B';
      ctx.beginPath();
      ctx.moveTo(side * 12 * s, -72 * s);
      ctx.lineTo(side * 31 * s, -88 * s);
      ctx.lineTo(side * 30 * s, -58 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#FFF4E4';
      ctx.beginPath();
      ctx.moveTo(side * 16 * s, -70 * s);
      ctx.lineTo(side * 26 * s, -81 * s);
      ctx.lineTo(side * 25 * s, -62 * s);
      ctx.closePath();
      ctx.fill();
    }

    // Round fluffy Shiba head
    ctx.fillStyle = '#E6A75B';
    ctx.beginPath();
    ctx.ellipse(0, -58 * s, 31 * s, 25 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // White Shiba cheek & muzzle mask
    ctx.fillStyle = '#FFF9F0';
    ctx.beginPath();
    ctx.ellipse(0, -50 * s, 24 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cute eyebrows (maro)
    ctx.fillStyle = '#FFF9F0';
    ctx.beginPath();
    ctx.ellipse(-11 * s, -68 * s, 5 * s, 3 * s, 0.2, 0, Math.PI * 2);
    ctx.ellipse(11 * s, -68 * s, 5 * s, 3 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = outline;
    const eyeR = (yielding ? 5.2 : 4.2) * s;
    ctx.beginPath();
    ctx.arc(-12 * s, -59 * s, eyeR, 0, Math.PI * 2);
    ctx.arc(12 * s, -59 * s, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-13.5 * s, -60.5 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.arc(10.5 * s, -60.5 * s, 1.6 * s, 0, Math.PI * 2);
    ctx.fill();

    // Nose & happy pink tongue
    ctx.fillStyle = outline;
    ctx.beginPath();
    ctx.ellipse(0, -52 * s, 5.5 * s, 4 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FF7E96';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.ellipse(0, -43 * s, 5.5 * s, 6.5 * s, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawPigeonShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    flightDir: number,
    yielding: boolean
  ): void {
    const outline = '#4A2B1D';
    const flap = Math.sin(anim * 1.45);
    const hoverY = -36 * s + Math.sin(anim * 1.45 - 0.5) * 8 * s;

    // Ground shadow directly beneath low-flying pigeon
    ctx.fillStyle = 'rgba(74, 43, 29, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 32 * s, 8.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, hoverY);
    ctx.rotate(flightDir * 0.14);

    // Flapping white/light-gray wings with classic slate-gray pigeon wing bars
    const wingTipY = -12 * s - flap * 25 * s;
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#E4E9F0';
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.4 * s);
      ctx.beginPath();
      ctx.moveTo(side * 14 * s, -4 * s);
      ctx.quadraticCurveTo(side * 37 * s, wingTipY - 12 * s, side * 54 * s, wingTipY);
      ctx.quadraticCurveTo(side * 40 * s, wingTipY + 19 * s, side * 14 * s, 8 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Double pigeon wingbar accent
      ctx.strokeStyle = '#7C8798';
      ctx.lineWidth = Math.max(1, 2.6 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 24 * s, wingTipY * 0.45 + 1 * s);
      ctx.lineTo(side * 42 * s, wingTipY * 0.78 + 4 * s);
      ctx.stroke();
    }

    // Plump white to light-gray round pigeon body
    const bodyGrad = ctx.createRadialGradient(-4 * s, -6 * s, 4 * s, 0, 2 * s, 28 * s);
    bodyGrad.addColorStop(0, '#FFFFFF');
    bodyGrad.addColorStop(0.65, '#ECEFF4');
    bodyGrad.addColorStop(1, '#CFD6E0');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.5 * s);
    ctx.beginPath();
    ctx.ellipse(0, 1 * s, 26 * s, 21 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Soft white lower chest/belly
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, 8 * s, 17 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glossy iridescent pigeon neck sheen (teal-emerald to violet-purple shimmer)
    const neckGrad = ctx.createLinearGradient(-16 * s, -4 * s, 16 * s, -4 * s);
    neckGrad.addColorStop(0, '#3BB89B');
    neckGrad.addColorStop(0.5, '#5AC7D4');
    neckGrad.addColorStop(1, '#9E6DD1');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.ellipse(0, -4 * s, 17 * s, 7.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle white gloss highlight on iridescent neck
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, -4 * s, 12 * s, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Round white/pale-gray head
    ctx.fillStyle = '#F7F9FC';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.4 * s);
    ctx.beginPath();
    ctx.ellipse(0, -14 * s, 15.5 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Eyes (warm amber-ringed dark eyes)
    ctx.fillStyle = '#F09A3E';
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

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-9 * s, -16.2 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.arc(7 * s, -16.2 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();

    // Small pigeon beak with white cere at base
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(0, -12 * s, 4.5 * s, 2.4 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#8C847E';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 1.8 * s);
    ctx.beginPath();
    ctx.moveTo(-4.5 * s, -11.5 * s);
    ctx.lineTo(4.5 * s, -11.5 * s);
    ctx.lineTo(0, -4.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Tucked pinkish feet
    ctx.strokeStyle = '#E06D7A';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(-6 * s, 19 * s);
    ctx.lineTo(-8 * s, 23 * s);
    ctx.moveTo(6 * s, 19 * s);
    ctx.lineTo(8 * s, 23 * s);
    ctx.stroke();

    ctx.restore();
  }

  private drawCrowShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    moveDir: number,
    z: number,
    yielding: boolean,
    hit: boolean
  ): void {
    const outline = '#0D121F';
    const flap = Math.sin(anim * 1.35);
    // Flies at Satomi's head height (~ -102*s) so it cannot be jumped over!
    const hoverY = -102 * s + Math.sin(anim * 1.35 - 0.4) * 7 * s;

    // Distinct ground shadow directly beneath the crow so its lane position is always clear
    ctx.fillStyle = 'rgba(28, 30, 46, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 38 * s, 10.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 248, 236, 0.45)';
    ctx.lineWidth = Math.max(1, 1.6 * s);
    ctx.stroke();

    // Crow-specific small "↔" indicator while wandering between lanes (fades cleanly once lane locks)
    const lockZ = LANE_LOCK_Z + 2.0;
    if (!yielding && !hit && s > 0.16 && z > lockZ - 1.2) {
      const fade = z >= lockZ ? 1 : Math.max(0, (z - (lockZ - 1.2)) / 1.2);
      const swayX = Math.sin(anim * 0.9) * Math.max(2, 4 * s);
      const pillW = Math.max(28, 42 * s);
      const pillH = Math.max(16, 22 * s);
      const badgeY = hoverY - Math.max(24, 42 * s);
      ctx.save();
      ctx.globalAlpha *= fade;
      ctx.translate(swayX, badgeY);

      ctx.fillStyle = '#FFF8EC';
      ctx.strokeStyle = '#1E2A47';
      ctx.lineWidth = Math.max(1.6, 2.2 * s);
      this.roundRect(ctx, -pillW * 0.5, -pillH * 0.5, pillW, pillH, pillH * 0.48);
      ctx.fill();
      ctx.stroke();

      // Crisp drawn "↔" double-arrow so it stays sharp at every perspective distance
      const aw = pillW * 0.33;
      const ah = pillH * 0.25;
      ctx.strokeStyle = '#C83247';
      ctx.fillStyle = '#C83247';
      ctx.lineWidth = Math.max(1.8, 2.6 * s);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-aw + ah * 0.6, 0);
      ctx.lineTo(aw - ah * 0.6, 0);
      ctx.stroke();

      // Left arrowhead
      ctx.beginPath();
      ctx.moveTo(-aw, 0);
      ctx.lineTo(-aw + ah * 1.15, -ah);
      ctx.lineTo(-aw + ah * 1.15, ah);
      ctx.closePath();
      ctx.fill();

      // Right arrowhead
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

    // Wide black to dark-navy flapping crow wings with sharp feather tips
    const wingTipY = -16 * s - flap * 28 * s;
    for (const side of [-1, 1]) {
      const wingGrad = ctx.createLinearGradient(0, -10 * s, side * 62 * s, wingTipY);
      wingGrad.addColorStop(0, '#141926');
      wingGrad.addColorStop(0.55, '#1F2B47');
      wingGrad.addColorStop(1, '#111624');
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

      // Dark-navy glossy wing highlight
      ctx.strokeStyle = '#3B5080';
      ctx.lineWidth = Math.max(1, 2.2 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 18 * s, -2 * s);
      ctx.quadraticCurveTo(side * 36 * s, wingTipY * 0.65 - 2 * s, side * 52 * s, wingTipY + 2 * s);
      ctx.stroke();
    }

    // Dark fan tail behind body
    ctx.fillStyle = '#151B2A';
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

    // Sleek black-navy crow body
    const bodyGrad = ctx.createLinearGradient(0, -24 * s, 0, 22 * s);
    bodyGrad.addColorStop(0, '#283657');
    bodyGrad.addColorStop(0.5, '#192033');
    bodyGrad.addColorStop(1, '#101522');
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.3, 2.6 * s);
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, 22 * s, 20 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crow head
    ctx.fillStyle = '#1B2338';
    ctx.beginPath();
    ctx.ellipse(0, -14 * s, 16.5 * s, 14.5 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle navy crown sheen
    ctx.strokeStyle = '#40568A';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.arc(0, -16 * s, 11 * s, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();

    // Sharp bright eyes so expression reads crisply against black plumage
    ctx.fillStyle = '#FFF3C4';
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

    // Mischievous angled brow lines (except when startled/yielding)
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

    // Thick, prominent crow beak!
    ctx.fillStyle = '#4B5568';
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

    // Beak top ridge highlight
    ctx.strokeStyle = '#8491AB';
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.moveTo(0, -11.5 * s);
    ctx.lineTo(0, 1 * s);
    ctx.stroke();

    ctx.restore();
  }

  private drawOjisanShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    lean: number,
    yielding: boolean
  ): void {
    const outline = '#4A2B1D';
    const stride = Math.sin(anim);
    const bob = Math.abs(stride) * 4 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, -bob);
    ctx.rotate(lean);

    // Walking legs (slacks + brown shoes)
    const drawLeg = (x: number, swing: number) => {
      const lift = Math.max(0, swing) * 10 * s;
      ctx.fillStyle = '#5B5550';
      ctx.strokeStyle = outline;
      ctx.lineWidth = Math.max(1.2, 2.5 * s);
      this.roundRect(ctx, x - 9 * s, -44 * s - lift, 18 * s, 38 * s, 6 * s);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#6E4532';
      ctx.beginPath();
      ctx.ellipse(x, -4 * s - lift, 11 * s, 6.5 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawLeg(-14 * s, stride);
    drawLeg(14 * s, -stride);

    // Left arm swinging + right arm holding paper grocery bag with green onion!
    ctx.fillStyle = '#FFF6E3';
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
    // Grocery bag with leek (negi)
    ctx.fillStyle = '#79BD65';
    ctx.fillRect(1 * s, 16 * s, 6 * s, 20 * s);
    ctx.fillStyle = '#D4A373';
    this.roundRect(ctx, -10 * s, 28 * s, 24 * s, 28 * s, 4 * s);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Torso (cream shirt + cozy brown cardigan vest)
    ctx.fillStyle = '#FFF6E3';
    this.roundRect(ctx, -29 * s, -102 * s, 58 * s, 60 * s, 16 * s);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#8A624A';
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

    // Warm cheerful head
    ctx.fillStyle = '#FFDCC2';
    ctx.beginPath();
    ctx.arc(0, -124 * s, 25 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cute side hair tufts (friendly ojisan)
    ctx.fillStyle = '#6E6660';
    ctx.beginPath();
    ctx.arc(-22 * s, -128 * s, 8 * s, 0, Math.PI * 2);
    ctx.arc(22 * s, -128 * s, 8 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Round glasses
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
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

    // Eyes inside glasses
    ctx.fillStyle = outline;
    const eyeR = (yielding ? 3.2 : 2.5) * s;
    ctx.beginPath();
    ctx.arc(-9 * s, -124 * s, eyeR, 0, Math.PI * 2);
    ctx.arc(9 * s, -124 * s, eyeR, 0, Math.PI * 2);
    ctx.fill();

    // Friendly mustache & smile
    ctx.fillStyle = '#6E6660';
    ctx.beginPath();
    ctx.ellipse(-6 * s, -112 * s, 7 * s, 3.2 * s, -0.15, 0, Math.PI * 2);
    ctx.ellipse(6 * s, -112 * s, 7 * s, 3.2 * s, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Rosy cheeks
    ctx.fillStyle = 'rgba(230, 72, 92, 0.35)';
    ctx.beginPath();
    ctx.arc(-16 * s, -116 * s, 4 * s, 0, Math.PI * 2);
    ctx.arc(16 * s, -116 * s, 4 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSobaBikeShape(
    ctx: CanvasRenderingContext2D,
    s: number,
    anim: number,
    yielding: boolean
  ): void {
    const outline = '#4A2B1D';
    const pedal = Math.sin(anim);
    const rattle = Math.sin(anim * 2) * 1.5 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4 * s, 44 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(0, rattle);

    // Pedaling legs behind front fork
    ctx.fillStyle = '#2B3A55';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.4 * s);
    this.roundRect(ctx, -24 * s, -54 * s + pedal * 7 * s, 14 * s, 28 * s, 5 * s);
    ctx.fill();
    ctx.stroke();
    this.roundRect(ctx, 10 * s, -54 * s - pedal * 7 * s, 14 * s, 28 * s, 5 * s);
    ctx.fill();
    ctx.stroke();

    // Bicycle front wheel (spinning spokes!)
    ctx.fillStyle = '#333840';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.5, 3 * s);
    this.roundRect(ctx, -9 * s, -58 * s, 18 * s, 58 * s, 9 * s);
    ctx.fill();
    ctx.stroke();

    // Spinning silver wheel hub & spoke stripes
    ctx.strokeStyle = '#DCE6F0';
    ctx.lineWidth = Math.max(1, 2.2 * s);
    for (let i = 0; i < 4; i++) {
      const yOff = ((anim * 18 + i * 14) % 52) - 26;
      ctx.beginPath();
      ctx.moveTo(-6 * s, -29 * s + yOff * s);
      ctx.lineTo(6 * s, -29 * s + yOff * s);
      ctx.stroke();
    }

    // Front fork & mudguard
    ctx.strokeStyle = '#4B7299';
    ctx.lineWidth = Math.max(1.5, 4.5 * s);
    ctx.beginPath();
    ctx.moveTo(-11 * s, -30 * s);
    ctx.lineTo(-6 * s, -74 * s);
    ctx.moveTo(11 * s, -30 * s);
    ctx.lineTo(6 * s, -74 * s);
    ctx.stroke();

    // Bright round headlight
    ctx.fillStyle = '#FFF5B8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.2 * s);
    ctx.beginPath();
    ctx.arc(0, -68 * s, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Silver handlebars
    ctx.strokeStyle = '#C8D4DE';
    ctx.lineWidth = Math.max(2, 5.5 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-34 * s, -82 * s);
    ctx.quadraticCurveTo(0, -76 * s, 34 * s, -82 * s);
    ctx.stroke();
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.stroke();

    // Rider torso (traditional navy soba shop happi coat with white collar!)
    ctx.fillStyle = '#2A4365';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    this.roundRect(ctx, -24 * s, -120 * s, 48 * s, 48 * s, 12 * s);
    ctx.fill();
    ctx.stroke();

    // White happi lapel V
    ctx.strokeStyle = '#FFF8EC';
    ctx.lineWidth = Math.max(1.5, 4.5 * s);
    ctx.beginPath();
    ctx.moveTo(-11 * s, -118 * s);
    ctx.lineTo(0, -96 * s);
    ctx.lineTo(11 * s, -118 * s);
    ctx.stroke();

    // Left hand gripping handlebar
    ctx.fillStyle = '#FFDCC2';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.moveTo(-20 * s, -108 * s);
    ctx.lineTo(-29 * s, -82 * s);
    ctx.lineWidth = Math.max(2, 9 * s);
    ctx.strokeStyle = '#2A4365';
    ctx.stroke();
    ctx.fillStyle = '#FFDCC2';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.arc(-30 * s, -82 * s, 6.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rider head with white twisted hachimaki headband!
    ctx.fillStyle = '#FFDCC2';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.5 * s);
    ctx.beginPath();
    ctx.arc(0, -138 * s, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Short dark hair
    ctx.fillStyle = '#3B2820';
    ctx.beginPath();
    ctx.arc(0, -142 * s, 20 * s, Math.PI, Math.PI * 2);
    ctx.fill();

    // Twisted white hachimaki headband
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = PALETTE.strawberry;
    ctx.lineWidth = Math.max(1, 2 * s);
    this.roundRect(ctx, -20 * s, -150 * s, 40 * s, 8 * s, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Determined eyes & energetic grin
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

    // === RIGHT ARM RAISED HIGH HOLDING WOODEN TRAY WITH SOBA BOWLS! ===
    ctx.strokeStyle = '#2A4365';
    ctx.lineWidth = Math.max(2, 9 * s);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20 * s, -110 * s);
    ctx.lineTo(36 * s, -132 * s);
    ctx.stroke();

    // Hand supporting tray
    ctx.fillStyle = '#FFDCC2';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.beginPath();
    ctx.arc(36 * s, -134 * s, 6 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Wooden tray (お盆)
    const trayX = 36 * s;
    const trayY = -140 * s + Math.sin(anim * 1.6) * 2 * s;
    ctx.fillStyle = '#B87333';
    ctx.strokeStyle = outline;
    ctx.lineWidth = Math.max(1.2, 2.4 * s);
    this.roundRect(ctx, trayX - 28 * s, trayY - 5 * s, 56 * s, 8 * s, 3 * s);
    ctx.fill();
    ctx.stroke();

    // Stacked soba bowls (そばの器) on tray!
    const drawBowl = (bx: number, by: number) => {
      ctx.fillStyle = '#2E2A2B';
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
      // Red lacquer rim & soba noodles peek
      ctx.fillStyle = PALETTE.strawberry;
      ctx.fillRect(bx - 12 * s, by - 13 * s, 24 * s, 3.5 * s);
      ctx.fillStyle = '#E8D5B5';
      ctx.beginPath();
      ctx.ellipse(bx, by - 13 * s, 9 * s, 3 * s, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    };
    drawBowl(trayX - 11 * s, trayY - 5 * s);
    drawBowl(trayX + 11 * s, trayY - 5 * s);
    drawBowl(trayX, trayY - 19 * s);

    // Little hot steam wisps
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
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

  private drawSobaBikeLaneHighlight(
    ctx: CanvasRenderingContext2D,
    obstacles: Obstacle[],
    time: number
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 16);
    for (const obs of obstacles) {
      if (obs.kind !== 'soba_bike' || obs.yielding || obs.hit || obs.z < 1.5) continue;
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

  private drawSobaBikeWarnings(
    ctx: CanvasRenderingContext2D,
    obstacles: Obstacle[],
    time: number
  ): void {
    const pulse = 0.5 + 0.5 * Math.sin(time * 18);
    for (const obs of obstacles) {
      if (obs.kind !== 'soba_bike' || obs.yielding || obs.hit || obs.z < 3.5) continue;

      const lanePt = projectPoint(5.2, obs.lane);
      const wx = lanePt.x;
      const wy = 236 + Math.sin(time * 16) * 5;
      const ringTilt = Math.sin(time * 28) * 0.18;

      ctx.save();
      ctx.translate(wx, wy);

      // Pill warning badge
      ctx.fillStyle = pulse > 0.45 ? '#E6485C' : '#FFF8EC';
      ctx.strokeStyle = '#4A2B1D';
      ctx.lineWidth = 3.5;
      this.roundRect(ctx, -56, -34, 112, 64, 16);
      ctx.fill();
      ctx.stroke();

      // Drawn bicycle bell icon on left side of badge
      ctx.save();
      ctx.translate(-26, -3);
      ctx.rotate(ringTilt);
      // Bell dome
      ctx.fillStyle = '#FFD24C';
      ctx.strokeStyle = '#4A2B1D';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 3, 13, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Bell base rim
      ctx.fillStyle = '#B87333';
      ctx.fillRect(-15, 3, 30, 5);
      ctx.strokeRect(-15, 3, 30, 5);
      // Bell button on top
      ctx.fillStyle = '#FFF8EC';
      ctx.beginPath();
      ctx.arc(0, -11, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Ringing sound lines around bell
      ctx.strokeStyle = pulse > 0.45 ? '#FFF8EC' : '#E6485C';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, Math.PI * 1.15, Math.PI * 1.38);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 18, Math.PI * 1.62, Math.PI * 1.85);
      ctx.stroke();
      ctx.restore();

      // "チリン!" text on right side of badge
      ctx.fillStyle = pulse > 0.45 ? '#FFFFFF' : '#C83247';
      ctx.font = `900 16px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('チリン!', 20, -11);
      ctx.font = `900 13px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
      ctx.fillText('出前注意', 20, 10);

      // Bold pulsing downward arrow pointing straight at the lane!
      const arrowY = 38 + pulse * 8;
      ctx.fillStyle = '#FFD24C';
      ctx.strokeStyle = '#4A2B1D';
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

  private drawFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    for (const ft of texts) {
      const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = `900 24px 'Varela Round', 'M PLUS Rounded 1c', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeStyle = ft.stroke;
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }

  private drawPuddleShape(ctx: CanvasRenderingContext2D, s: number, t: number): void {
    const rx = 50 * s;
    const ry = 17 * s;

    // Outer water edge
    ctx.fillStyle = '#4AAEE8';
    ctx.beginPath();
    ctx.ellipse(0, -2 * s, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Inner bright sky reflection
    ctx.fillStyle = '#8AD8FF';
    ctx.beginPath();
    ctx.ellipse(-4 * s, -3 * s, rx * 0.82, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();

    // Animated ripple
    const rip = (t * 0.9) % 1;
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - rip) * 0.8})`;
    ctx.lineWidth = Math.max(1, 2.2 * s);
    ctx.beginPath();
    ctx.ellipse(4 * s, -2 * s, rx * (0.25 + rip * 0.55), ry * (0.25 + rip * 0.55), 0, 0, Math.PI * 2);
    ctx.stroke();

    // Specular gleam
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.32, -ry * 0.25, rx * 0.16, ry * 0.16, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCrateShape(ctx: CanvasRenderingContext2D, s: number): void {
    const w = 78 * s;
    const h = 48 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.24)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * s, w * 0.58, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top face (3D depth)
    ctx.fillStyle = '#DDA15E';
    ctx.beginPath();
    ctx.moveTo(-w * 0.5, -h);
    ctx.lineTo(-w * 0.42, -h - 14 * s);
    ctx.lineTo(w * 0.42, -h - 14 * s);
    ctx.lineTo(w * 0.5, -h);
    ctx.closePath();
    ctx.fill();

    // Front wooden crate body
    ctx.fillStyle = '#C88446';
    ctx.strokeStyle = '#6E4222';
    ctx.lineWidth = Math.max(1.2, 2.6 * s);
    this.roundRect(ctx, -w * 0.5, -h, w, h, 4 * s);
    ctx.fill();
    ctx.stroke();

    // Horizontal wood planks
    ctx.strokeStyle = '#8F582D';
    ctx.lineWidth = Math.max(1, 2 * s);
    for (const frac of [0.33, 0.66]) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.46, -h * frac);
      ctx.lineTo(w * 0.46, -h * frac);
      ctx.stroke();
    }

    // Diagonal brace
    ctx.strokeStyle = '#A86B36';
    ctx.lineWidth = Math.max(1.2, 3 * s);
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -h * 0.85);
    ctx.lineTo(w * 0.4, -h * 0.15);
    ctx.stroke();

    // Corner nails
    ctx.fillStyle = '#4A2B1D';
    for (const nx of [-w * 0.4, w * 0.4]) {
      for (const ny of [-h * 0.84, -h * 0.16]) {
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(1, 2.2 * s), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawTallSignShape(ctx: CanvasRenderingContext2D, s: number): void {
    const w = 82 * s;
    const h = 132 * s;

    // Ground shadow
    ctx.fillStyle = 'rgba(74, 43, 29, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 3 * s, w * 0.6, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wooden A-frame legs
    ctx.strokeStyle = '#6E4532';
    ctx.lineWidth = Math.max(2, 6 * s);
    ctx.beginPath();
    ctx.moveTo(-w * 0.42, 0);
    ctx.lineTo(-w * 0.36, -h);
    ctx.moveTo(w * 0.42, 0);
    ctx.lineTo(w * 0.36, -h);
    ctx.stroke();

    // Main tall board frame
    ctx.fillStyle = '#8C583A';
    ctx.strokeStyle = '#4A2B1D';
    ctx.lineWidth = Math.max(1.5, 3 * s);
    this.roundRect(ctx, -w * 0.45, -h, w * 0.9, h * 0.86, 8 * s);
    ctx.fill();
    ctx.stroke();

    // Chalkboard dark green-brown interior
    ctx.fillStyle = '#31443D';
    this.roundRect(ctx, -w * 0.37, -h * 0.92, w * 0.74, h * 0.7, 5 * s);
    ctx.fill();

    // Top red/white warning ribbon so player immediately reads "TALL - DO NOT JUMP"
    ctx.fillStyle = PALETTE.strawberry;
    this.roundRect(ctx, -w * 0.48, -h - 10 * s, w * 0.96, 22 * s, 6 * s);
    ctx.fill();
    ctx.strokeStyle = PALETTE.vanilla;
    ctx.lineWidth = Math.max(1, 2 * s);
    ctx.stroke();

    if (s > 0.26) {
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `900 ${Math.max(8, Math.round(13 * s))}px 'M PLUS Rounded 1c', 'Hiragino Maru Gothic ProN', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('看板', 0, -h + 1 * s);

      // Chalk menu scribbles
      ctx.fillStyle = '#FFEED2';
      ctx.font = `700 ${Math.max(7, Math.round(12 * s))}px 'M PLUS Rounded 1c', sans-serif`;
      ctx.fillText('おすすめ', 0, -h * 0.65);

      // Cute chalk cup/cake doodle
      ctx.fillStyle = '#FF9AA8';
      ctx.beginPath();
      ctx.arc(0, -h * 0.4, 10 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF8EC';
      ctx.fillRect(-14 * s, -h * 0.38, 28 * s, 14 * s);
    }
  }

  private drawFlyingObstacle(ctx: CanvasRenderingContext2D, fly: FlyingObstacle): void {
    const pt = projectPoint(fly.z, fly.lane);
    const s = Math.max(0.18, pt.scale);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, fly.alpha));
    ctx.translate(pt.x, pt.y - fly.y * 120 * s);
    ctx.rotate(fly.rot);
    if (fly.kind === 'puddle') {
      this.drawPuddleShape(ctx, s, 0);
    } else if (fly.kind === 'crate') {
      this.drawCrateShape(ctx, s);
    } else {
      this.drawTallSignShape(ctx, s);
    }
    ctx.restore();
  }

  private drawHandball(ctx: CanvasRenderingContext2D, hb: HandballEffect): void {
    // Wind vortex rings across all 3 lanes
    for (const ring of hb.rings) {
      const pt = projectPoint(ring.z, 0);
      const s = pt.scale;
      ctx.save();
      ctx.globalAlpha = ring.alpha;
      ctx.strokeStyle = '#7BD3B6';
      ctx.lineWidth = Math.max(2, 7 * s);
      ctx.beginPath();
      ctx.ellipse(pt.x, pt.y - 48 * s, ring.radius * s, ring.radius * 0.42 * s, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFF8EC';
      ctx.lineWidth = Math.max(1.5, 4 * s);
      ctx.beginPath();
      ctx.ellipse(
        pt.x,
        pt.y - 48 * s,
        ring.radius * 0.78 * s,
        ring.radius * 0.3 * s,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Glowing handball projectile
    const pt = projectPoint(hb.z, 0);
    const s = pt.scale;
    const r = 34 * s;
    const ballY = pt.y - 54 * s;

    ctx.save();
    ctx.translate(pt.x, ballY);

    // Aura glow
    const grad = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.9);
    grad.addColorStop(0, 'rgba(255, 232, 130, 0.95)');
    grad.addColorStop(0.5, 'rgba(230, 72, 92, 0.55)');
    grad.addColorStop(1, 'rgba(230, 72, 92, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Handball sphere (pentagon-panel look)
    ctx.rotate(hb.spin);
    ctx.fillStyle = '#FFF8EC';
    ctx.strokeStyle = PALETTE.strawberryDark;
    ctx.lineWidth = Math.max(1.5, 3 * s);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Strawberry-red handball seams
    ctx.fillStyle = PALETTE.strawberry;
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * r * 0.52, Math.sin(ang) * r * 0.52, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawChibiSatomi(ctx: CanvasRenderingContext2D, player: PlayerState, time: number): void {
    const pt = projectPoint(0, player.visualLane);
    const jumpPx = player.jumpHeight * 125;

    // Ground shadow
    const shadowScale = Math.max(0.45, 1 - player.jumpHeight * 0.38);
    ctx.save();
    ctx.fillStyle = 'rgba(74, 43, 29, 0.28)';
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y + 4, 34 * shadowScale, 11 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Invincibility semi-transparent blink
    if (player.invincibleTimer > 0 && player.stunTimer <= 0) {
      const blink = Math.sin(time * 26) > 0 ? 0.95 : 0.35;
      ctx.globalAlpha = blink;
    }

    // Boost golden-strawberry aura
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
      aura.addColorStop(0, 'rgba(248, 220, 120, 0.65)');
      aura.addColorStop(0.55, 'rgba(230, 72, 92, 0.28)');
      aura.addColorStop(1, 'rgba(230, 72, 92, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y - 52 - jumpPx, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    const stride = player.runCycle;
    const isStunned = player.stunTimer > 0;
    const isJumping = player.isJumping;

    const bob = isStunned
      ? 0
      : isJumping
        ? 0
        : Math.abs(Math.sin(stride)) * 7;
    const tilt = isStunned
      ? Math.sin(time * 18) * 0.14
      : (player.lane - player.visualLane) * 0.22;

    const legSwing = isStunned ? 0 : isJumping ? 0.65 : Math.sin(stride);
    const armSwing = isStunned ? 0 : isJumping ? -0.9 : -Math.sin(stride);

    ctx.translate(pt.x, pt.y - jumpPx - bob);
    ctx.rotate(tilt);

    const outline = '#4A2B1D';

    // === LEGS (alternating running kick, white socks + dark brown loafers) ===
    this.drawChibiLeg(ctx, -12, -26, legSwing, outline);
    this.drawChibiLeg(ctx, 12, -26, -legSwing, outline);

    // === BEIGE SKIRT (warm camel pleated skirt matching official art) ===
    ctx.fillStyle = '#CBB093';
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

    // Skirt pleat lines
    ctx.strokeStyle = '#9C7E61';
    ctx.lineWidth = 1.6;
    for (const px of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(px * 0.8, -48);
      ctx.lineTo(px * 1.3 + skirtSway * 0.6, -21);
      ctx.stroke();
    }

    // === WHITE BLOUSE ARMS (alternating opposite to legs) ===
    this.drawChibiArm(ctx, -22, -69, armSwing, -1, outline);
    this.drawChibiArm(ctx, 22, -69, -armSwing, 1, outline);

    // === DARK BROWN VEST + WHITE COLLAR (matching official art) ===
    ctx.fillStyle = '#443A37';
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

    // Subtle vest back seam & waist cinch
    ctx.strokeStyle = '#60524E';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -75);
    ctx.lineTo(0, -48);
    ctx.moveTo(-14, -56);
    ctx.lineTo(14, -56);
    ctx.stroke();

    // Crisp white blouse collar at back of neck
    ctx.fillStyle = '#FFFFFF';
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

    // === HEAD & WARM BROWN HAIR (back view with twin side-tails + dark brown ribbons) ===
    const hairBounce = isStunned ? 0 : Math.sin(stride * 2) * 2.5;
    const headY = -104;

    // Lower flowing back hair
    ctx.fillStyle = '#9C7B63';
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

    // Twin side-tails (left & right) bouncing dynamically
    this.drawSideTail(ctx, -26, headY - 8, -1, hairBounce, isJumping, outline);
    this.drawSideTail(ctx, 26, headY - 8, 1, hairBounce, isJumping, outline);

    // Main round chibi head (back of hair)
    ctx.fillStyle = '#A9876E';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, headY, 27, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Hair glossy halo highlight
    ctx.strokeStyle = 'rgba(242, 224, 206, 0.8)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, headY - 1, 18, Math.PI * 1.18, Math.PI * 1.82);
    ctx.stroke();

    // Twin dark brown ribbons on both sides (iconic Satomi detail!)
    this.drawRibbon(ctx, -23, headY - 14, -0.35, outline);
    this.drawRibbon(ctx, 23, headY - 14, 0.35, outline);

    // Dizzy stars when stunned
    if (isStunned) {
      for (let i = 0; i < 3; i++) {
        const ang = time * 6 + (i * Math.PI * 2) / 3;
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

  private drawChibiLeg(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    swing: number,
    outline: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    const lift = Math.max(0, swing) * 14;
    const scaleY = 1 - Math.max(0, swing) * 0.25;

    // White sock / calf
    ctx.fillStyle = '#FFFDF9';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.2;
    this.roundRect(ctx, -6, -lift, 12, 18 * scaleY, 5);
    ctx.fill();
    ctx.stroke();

    // Dark brown loafer shoe
    ctx.fillStyle = '#5C3A28';
    ctx.beginPath();
    ctx.ellipse(0, 18 * scaleY - lift, 7.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawChibiArm(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    swing: number,
    side: -1 | 1,
    outline: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(side * 0.22 + swing * 0.55);

    // Puffy white blouse sleeve
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.3;
    this.roundRect(ctx, -6.5, -3, 13, 24, 6);
    ctx.fill();
    ctx.stroke();

    // Cuff gold button
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(side * 2, 16, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Little hand
    ctx.fillStyle = '#FFE0C8';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 23, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawSideTail(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    side: -1 | 1,
    bounce: number,
    isJumping: boolean,
    outline: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    const flare = isJumping ? 0.25 : 0;
    ctx.rotate(side * (0.28 + flare) + bounce * 0.03 * side);

    ctx.fillStyle = '#9A785F';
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

  private drawRibbon(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    rot: number,
    outline: string
  ): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    ctx.fillStyle = '#7A5137';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;

    // Left bow wing
    ctx.beginPath();
    ctx.ellipse(-7, 0, 7.5, 5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Right bow wing
    ctx.beginPath();
    ctx.ellipse(7, 0, 7.5, 5, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Center knot
    ctx.fillStyle = '#5D3B26';
    ctx.beginPath();
    ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D, particles: Particle[]): void {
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

  private drawBoostSpeedLines(ctx: CanvasRenderingContext2D, time: number, boostTimer: number): void {
    const intensity = Math.min(1, boostTimer * 1.2);
    ctx.save();
    ctx.globalAlpha = 0.55 * intensity;
    ctx.strokeStyle = '#FFF8EC';
    ctx.lineWidth = 3;

    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? 0 : LOGICAL_WIDTH;
      const y = ((i * 83 + time * 900) % (LOGICAL_HEIGHT - 160)) + 80;
      const len = 45 + (i % 3) * 28;
      ctx.beginPath();
      ctx.moveTo(side, y);
      ctx.lineTo(side === 0 ? len : LOGICAL_WIDTH - len, y + 35);
      ctx.stroke();
    }
    ctx.restore();
  }

  private drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number): void {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    if (ctx.lineWidth > 0) ctx.stroke();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }
}
