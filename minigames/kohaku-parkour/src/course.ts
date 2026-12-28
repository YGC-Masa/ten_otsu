import type {
  AltitudeSign,
  BoostRamp,
  Bumper,
  CheckpointData,
  CourseData,
  GuideArrowData,
  JumpPad,
  LowGate,
  MovingLift,
  Pendulum,
  PlatformBox,
  RotatingDisc,
  RotatingPlatform,
  SlidingPlatform,
  SpinningBar,
  WallRunPanel,
  WaypointData,
} from './types';

/**
 * 5-Layer High-Speed Straight-Line Parallel Sky Parkour Course (z = 0 -> z = -480m)!
 *
 * Core Design:
 *  - Constant automatic 16 m/s forward dash (-Z) from start (z = 0) to parallel finish line (z = -480m).
 *  - 1.5x wider lanes across all 5 parallel layers (6.5m vertical spacing):
 *      1F: y =  8.0m  (Wide 36.0m continuous highway — playable & completable on 1F alone!)
 *      2F: y = 14.5m  (Twin wide outer lanes x = ±12.9m, w = 10.8m, open central atrium)
 *      3F: y = 21.0m  (Staggered inner-left/right x = ±8.1m & wide center islands)
 *      4F: y = 27.5m  (Elevated outer lanes x = ±11.4m + wide rotating sky-bridges)
 *      5F: y = 34.0m  (Royal gold central sky-expressway w = 15.6m — x5 trick multiplier!
 *                      Flanked by high-risk golden floating │ walls and ┗/┛ ledges for +5,000 bonus!)
 *  - Abundant longitudinal side walls and alternating floating ┗, ┛ (wall + landable shelf) and │
 *    (double-sided kick panel) structures at varying heights across all 12 zones (0..480m).
 *  - Multiple ascending route choices right from the start; full density maintained to 480m!
 */
export function buildCourseData(): CourseData {
  const startZ = 0;
  const goalZ = -480;
  const courseLength = startZ - goalZ; // 480m
  const floorHeights = [8.0, 14.5, 21.0, 27.5, 34.0];
  const [y1, y2, y3, y4, y5] = floorHeights;

  const platforms: PlatformBox[] = [];
  const wallPanels: WallRunPanel[] = [];
  const spinningBars: SpinningBar[] = [];
  const pendulums: Pendulum[] = [];
  const rotatingPlatforms: RotatingPlatform[] = [];
  const slidingPlatforms: SlidingPlatform[] = [];
  const rotatingDiscs: RotatingDisc[] = [];
  const bumpers: Bumper[] = [];
  const lowGates: LowGate[] = [];
  const jumpPads: JumpPad[] = [];
  const movingLifts: MovingLift[] = [];
  const boostRamps: BoostRamp[] = [];
  const altitudeSigns: AltitudeSign[] = [];
  const checkpoints: CheckpointData[] = [];
  const arrows: GuideArrowData[] = [];
  const waypoints: WaypointData[] = [];

  const addPlat = (p: PlatformBox) => platforms.push(p);
  const addWall = (w: WallRunPanel) => wallPanels.push(w);
  const addBar = (b: Omit<SpinningBar, 'angle'>) =>
    spinningBars.push({ ...b, angle: b.phase });
  const addPendulum = (p: Omit<Pendulum, 'angle' | 'bobX' | 'bobY' | 'bobZ'>) => {
    const angle = Math.sin(p.phase) * p.maxAngle;
    pendulums.push({
      ...p,
      angle,
      bobX: p.pivotX + Math.sin(angle) * p.armLength,
      bobY: p.pivotY - Math.cos(angle) * p.armLength,
      bobZ: p.pivotZ,
    });
  };
  const addRotPlat = (rp: Omit<RotatingPlatform, 'angle' | 'prevAngle'>) =>
    rotatingPlatforms.push({ ...rp, angle: rp.phase, prevAngle: rp.phase });
  const addSlide = (
    sp: Omit<SlidingPlatform, 'currentX' | 'prevX' | 'currentZ' | 'prevZ'>
  ) => {
    const s = Math.sin(sp.phase);
    const sx = sp.baseCx + s * sp.amplitudeX;
    const sz = sp.baseCz + s * sp.amplitudeZ;
    slidingPlatforms.push({
      ...sp,
      currentX: sx,
      prevX: sx,
      currentZ: sz,
      prevZ: sz,
    });
  };
  const addDisc = (d: Omit<RotatingDisc, 'angle' | 'prevAngle'>) =>
    rotatingDiscs.push({ ...d, angle: d.phase, prevAngle: d.phase });
  const addBumper = (b: Omit<Bumper, 'hitPulse'>) =>
    bumpers.push({ ...b, hitPulse: 0 });
  const addPad = (pad: JumpPad) => jumpPads.push(pad);
  const addRamp = (ramp: BoostRamp) => boostRamps.push(ramp);
  const addSign = (s: AltitudeSign) => altitudeSigns.push(s);
  const addArrow = (x: number, y: number, z: number, yaw = 0, pitch = 0.16) =>
    arrows.push({ x, y, z, yaw, style: 'white', pitch });

  /**
   * Floating ┗ (wall on left, landable horizontal shelf extending right)
   * or ┛ (wall on right, landable horizontal shelf extending left) as seen from the front (-Z)!
   */
  const addLWallLedge = (
    idPrefix: string,
    section: number,
    orientation: 'L' | 'J',
    wallX: number,
    baseY: number,
    cz: number,
    depth: number,
    wallH = 5.6,
    ledgeW = 3.8,
    isGolden = false
  ) => {
    const wallW = 0.78;
    addWall({
      id: `${idPrefix}_w`,
      section,
      cx: wallX,
      cy: baseY + wallH * 0.5,
      cz,
      w: wallW,
      h: wallH,
      d: depth,
      normalX: orientation === 'L' ? 1 : -1,
      isFloating: true,
      shapeKind: orientation,
      isGolden,
    });
    const shelfCx =
      orientation === 'L'
        ? wallX + wallW * 0.5 + ledgeW * 0.5 - 0.1
        : wallX - wallW * 0.5 - ledgeW * 0.5 + 0.1;
    addPlat({
      id: `${idPrefix}_s`,
      section,
      cx: shelfCx,
      topY: baseY,
      cz,
      w: ledgeW,
      d: depth,
      deckThickness: 0.65,
      buildingHeight: 0.65,
      facadeColor: isGolden ? '#ffd700' : section >= 4 ? '#20c997' : section >= 3 ? '#ffae38' : '#16c9c9',
      trimColor: isGolden ? '#fff6b8' : '#ffffff',
      isLedge: true,
      isGoldenLedge: isGolden,
    });
  };

  /**
   * Floating │ vertical panel kickable on BOTH left (-X) and right (+X) sides!
   */
  const addCenterKickPanel = (
    id: string,
    section: number,
    x: number,
    baseY: number,
    cz: number,
    depth = 13.0,
    height = 6.2,
    isGolden = false
  ) => {
    addWall({
      id,
      section,
      cx: x,
      cy: baseY + height * 0.5,
      cz,
      w: 0.76,
      h: height,
      d: depth,
      normalX: 1,
      isFloating: true,
      shapeKind: 'panel',
      isGolden,
    });
  };

  // =========================================================================
  // 1. 1F (y = 8.0m): WIDE 36.0m CONTINUOUS HIGHWAY (z = +10 -> z = -500)
  //    1.5x width (24m -> 36m). Playable & completable on 1F alone!
  // =========================================================================
  for (let i = 0; i < 12; i++) {
    const zStart = i === 0 ? 10 : -i * 42;
    const zEnd = i === 11 ? -500 : -(i + 1) * 42;
    const d = zStart - zEnd;
    const cz = (zStart + zEnd) * 0.5;
    addPlat({
      id: `f1_seg_${i}`,
      section: 1,
      cx: 0,
      topY: y1,
      cz,
      w: 36.0,
      d,
      deckThickness: 1.25,
      buildingHeight: 1.25,
      facadeColor: i === 11 ? '#ffae38' : i % 2 === 0 ? '#ff9a2e' : '#ff8f24',
      trimColor: i === 11 ? '#ffd13b' : i % 2 === 0 ? '#12c9c9' : '#18d4d4',
      isRescue: true,
    });
  }

  // Distance & milestone signs along 1F
  addSign({ x: -15.0, y: y1 + 2.6, z: -8, altitude: y1, label: '1F スタート (×1)', yaw: 0.25 });
  addSign({ x: 15.0, y: y1 + 2.6, z: -8, altitude: y1, label: '高速480m 自動16m/s ▶', yaw: -0.25 });
  addSign({ x: -15.2, y: y1 + 2.6, z: -120, altitude: y1, label: '残り 360m！', yaw: 0.22 });
  addSign({ x: 15.2, y: y1 + 2.6, z: -240, altitude: y1, label: '中間 残り240m！', yaw: -0.22 });
  addSign({ x: -15.2, y: y1 + 2.6, z: -360, altitude: y1, label: '残り 120m！', yaw: 0.22 });
  addSign({ x: 15.2, y: y1 + 2.6, z: -440, altitude: y1, label: 'ラスト 40m！', yaw: -0.22 });

  // =========================================================================
  // 2. LONGITUDINAL OUTER SIDE WALLS ALONG RUNNING DIRECTION (大幅に増加!)
  //    Spanning left (-17.8) and right (+17.8) along the entire 480m corridor!
  // =========================================================================
  for (let i = 0; i < 19; i++) {
    const cz = -16 - i * 24.5;
    // Left outer longitudinal wall (alternating low/mid/high heights for multi-layer wall-kicks)
    const lBase = i % 3 === 0 ? y1 + 0.5 : i % 3 === 1 ? y2 - 0.5 : y3 - 0.5;
    const lH = i % 2 === 0 ? 11.5 : 13.5;
    addWall({
      id: `side_l_${i}`,
      section: i % 3 === 0 ? 1 : i % 3 === 1 ? 2 : 3,
      cx: -17.8,
      cy: lBase + lH * 0.5,
      cz,
      w: 0.85,
      h: lH,
      d: 18.5,
      normalX: 1,
      isFloating: lBase > y1 + 1,
      shapeKind: 'side',
    });

    // Right outer longitudinal wall (staggered in Z and height for crisp alternating rhythm!)
    const rBase = i % 3 === 0 ? y2 - 0.5 : i % 3 === 1 ? y1 + 0.5 : y3 - 0.5;
    const rH = i % 2 === 0 ? 13.5 : 11.5;
    addWall({
      id: `side_r_${i}`,
      section: i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 3,
      cx: 17.8,
      cy: rBase + rH * 0.5,
      cz: cz - 6.0,
      w: 0.85,
      h: rH,
      d: 18.5,
      normalX: -1,
      isFloating: rBase > y1 + 1,
      shapeKind: 'side',
    });
  }

  // =========================================================================
  // 3. 12 HIGH-DENSITY 40m ZONES (z = 0 -> -480m) ACROSS ALL 5 LAYERS
  //    Multiple ascending routes right from z = -12, full obstacle + wall-kick density!
  // =========================================================================
  for (let zIdx = 0; zIdx < 12; zIdx++) {
    const z0 = -zIdx * 40; // Zone start: 0, -40, -80, ..., -440
    const isEven = zIdx % 2 === 0;
    const isLast = zIdx === 11;

    // -----------------------------------------------------------------------
    // A. 1F OBSTACLES & MULTIPLE ASCENDING ROUTES (Left / Center / Right)
    // -----------------------------------------------------------------------
    // Early-zone jump pads on both outer sides so players can climb immediately from start!
    addPad({
      id: `pad_1_l_${zIdx}`,
      section: 1,
      x: -12.8,
      y: y1,
      z: z0 - 11,
      radius: 2.35,
      launchVy: 21.8,
      boostFwd: 17.5,
    });
    addPad({
      id: `pad_1_r_${zIdx}`,
      section: 1,
      x: 12.8,
      y: y1,
      z: z0 - 11,
      radius: 2.35,
      launchVy: 21.8,
      boostFwd: 17.5,
    });
    if (zIdx === 0) {
      addArrow(-12.8, y1 + 3.4, -12.5, 0, 0.65);
      addArrow(12.8, y1 + 3.4, -12.5, 0, 0.65);
      addArrow(0, y1 + 3.2, -16, 0, 0.55);
    }

    // Climbable boost ramp on alternating side each zone (smooth 20m slope up to 2F!)
    const ramp1Side = isEven ? 1 : -1;
    addRamp({
      id: `ramp_1_${zIdx}`,
      section: 1,
      cx: ramp1Side * 12.6,
      zStart: z0 - 20,
      zEnd: z0 - 38,
      startY: y1,
      endY: y2,
      w: 5.4,
      boostSpeed: 20.0,
      launchVy: 4.8,
    });

    // 1F Central Obstacles (inside x ∈ [-8, +8], leaving wide dodge & climb lanes!)
    if (zIdx % 3 === 0) {
      addBar({
        id: `bar_1_${zIdx}`,
        section: 1,
        cx: 0,
        cy: y1 + 0.62,
        cz: z0 - 26,
        baseY: y1,
        length: 13.6,
        radius: 0.42,
        angularSpeed: isEven ? 1.25 : -1.25,
        phase: zIdx * 0.7,
        isHighBar: false,
      });
    } else if (zIdx % 3 === 1) {
      addPendulum({
        id: `pend_1_${zIdx}`,
        section: 1,
        pivotX: 0,
        pivotY: y1 + 5.9,
        pivotZ: z0 - 24,
        armLength: 4.6,
        bobRadius: 0.95,
        maxAngle: 0.85,
        speed: 1.85,
        phase: zIdx * 0.9,
        baseY: y1,
        frameWidth: 15.0,
      });
      addBumper({ id: `bmp_1a_${zIdx}`, section: 1, x: -5.4, baseY: y1, z: z0 - 34, radius: 1.1, height: 1.5, bounceSpeed: 10.5, bounceVy: 6.8 });
      addBumper({ id: `bmp_1b_${zIdx}`, section: 1, x: 5.4, baseY: y1, z: z0 - 34, radius: 1.1, height: 1.5, bounceSpeed: 10.5, bounceVy: 6.8 });
    } else {
      addBar({
        id: `bar_1l_${zIdx}`,
        section: 1,
        cx: -5.2,
        cy: y1 + 0.58,
        cz: z0 - 22,
        baseY: y1,
        length: 9.2,
        radius: 0.38,
        angularSpeed: 1.32,
        phase: 0.3,
        isHighBar: false,
      });
      addBar({
        id: `bar_1h_${zIdx}`,
        section: 1,
        cx: 5.2,
        cy: y1 + 1.48,
        cz: z0 - 22,
        baseY: y1,
        length: 9.2,
        radius: 0.38,
        angularSpeed: -1.18,
        phase: 1.5,
        isHighBar: true,
      });
      addBumper({ id: `bmp_1c_${zIdx}`, section: 1, x: 0, baseY: y1, z: z0 - 34, radius: 1.2, height: 1.55, bounceSpeed: 11.0, bounceVy: 7.0 });
    }

    // -----------------------------------------------------------------------
    // B. FLOATING ┗, ┛, AND │ WALL-KICK CHAINS (Alternating heights all 480m!)
    //    Spaced every ~13-16m in Z and 5.5-8.5m in X for fluid 16 m/s chaining!
    // -----------------------------------------------------------------------
    // Chain 1 (Lower-Mid 1F->2F->3F): Center atrium alternating ┗ -> │ -> ┛
    if (isEven) {
      addLWallLedge(`lw_lo_${zIdx}`, 2, 'L', -6.4, y1 + 3.6, z0 - 15, 13.0, 5.8, 3.6);
      addCenterKickPanel(`vp_lo_${zIdx}`, 2, 0.0, y2 - 0.6, z0 - 26, 13.0, 6.8);
      addLWallLedge(`rw_lo_${zIdx}`, 3, 'J', 6.4, y2 + 3.4, z0 - 36, 13.0, 5.8, 3.6);
    } else {
      addLWallLedge(`rw_lo_${zIdx}`, 2, 'J', 6.4, y1 + 3.6, z0 - 15, 13.0, 5.8, 3.6);
      addCenterKickPanel(`vp_lo_${zIdx}`, 2, 0.0, y2 - 0.6, z0 - 26, 13.0, 6.8);
      addLWallLedge(`lw_lo_${zIdx}`, 3, 'L', -6.4, y2 + 3.4, z0 - 36, 13.0, 5.8, 3.6);
    }

    // Chain 2 (Upper 3F->4F->5F): Staggered floating │ and ┗/┛ across mid-upper lanes!
    if (zIdx >= 0) {
      const sideHi = isEven ? -1 : 1;
      addCenterKickPanel(`vp_hi1_${zIdx}`, 3, sideHi * 3.8, y3 + 0.2, z0 - 14, 13.0, 6.6);
      addLWallLedge(
        `lw_hi_${zIdx}`,
        4,
        sideHi < 0 ? 'J' : 'L',
        -sideHi * 4.8,
        y3 + 3.8,
        z0 - 25,
        13.0,
        5.8,
        3.6
      );
      addCenterKickPanel(`vp_hi2_${zIdx}`, 4, sideHi * 4.2, y4 + 0.4, z0 - 35, 13.0, 6.6);
    }

    // -----------------------------------------------------------------------
    // C. 2F (y = 14.5m): TWIN WIDE OUTER LANES (x = ±12.9, w = 10.8)
    // -----------------------------------------------------------------------
    // Leave clean opening around ramp_1 on its climbing side
    const f2LeftD = ramp1Side === -1 ? 20 : 32;
    const f2LeftCz = ramp1Side === -1 ? z0 - 11 : z0 - 22;
    const f2RightD = ramp1Side === 1 ? 20 : 32;
    const f2RightCz = ramp1Side === 1 ? z0 - 11 : z0 - 22;

    if (zIdx > 0 || ramp1Side !== -1) {
      addPlat({
        id: `f2_l_${zIdx}`,
        section: 2,
        cx: -12.9,
        topY: y2,
        cz: zIdx === 0 ? -27 : f2LeftCz,
        w: 10.8,
        d: zIdx === 0 ? 22 : f2LeftD,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#16c9c9',
        trimColor: '#ff9a2e',
        isRescue: true,
      });
    }
    if (zIdx > 0 || ramp1Side !== 1) {
      addPlat({
        id: `f2_r_${zIdx}`,
        section: 2,
        cx: 12.9,
        topY: y2,
        cz: zIdx === 0 ? -27 : f2RightCz,
        w: 10.8,
        d: zIdx === 0 ? 22 : f2RightD,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#16c9c9',
        trimColor: '#ff9a2e',
        isRescue: true,
      });
    } else {
      // Zone 0 right catches pad_1_r_0 before ramp_1_0 starts
      addPlat({
        id: 'f2_r_0_catch',
        section: 2,
        cx: 12.9,
        topY: y2,
        cz: -39,
        w: 10.8,
        d: 14,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#16c9c9',
        trimColor: '#ff9a2e',
        isRescue: true,
      });
    }

    // 2F -> 3F Climb-up pads & ramps
    addPad({
      id: `pad_2_l_${zIdx}`,
      section: 2,
      x: -12.9,
      y: y2,
      z: z0 - 25,
      radius: 2.25,
      launchVy: 21.8,
      boostFwd: 17.5,
    });
    addPad({
      id: `pad_2_r_${zIdx}`,
      section: 2,
      x: 12.9,
      y: y2,
      z: z0 - 25,
      radius: 2.25,
      launchVy: 21.8,
      boostFwd: 17.5,
    });
    if (zIdx % 2 === 1 && !isLast) {
      const r2Side = zIdx % 4 === 1 ? 1 : -1;
      addRamp({
        id: `ramp_2_${zIdx}`,
        section: 2,
        cx: r2Side * 10.6,
        zStart: z0 - 16,
        zEnd: z0 - 34,
        startY: y2,
        endY: y3,
        w: 5.0,
        boostSpeed: 20.0,
        launchVy: 4.8,
      });
    }

    // 2F Moving floors, discs, pendulums, bars, bumpers (scaled 1.5x!)
    if (zIdx % 3 === 0) {
      addSlide({
        id: `slide_2x_${zIdx}`,
        section: 2,
        baseCx: 0,
        topY: y2,
        baseCz: z0 - 30,
        w: 9.2,
        d: 7.4,
        thickness: 0.7,
        amplitudeX: 5.2,
        amplitudeZ: 0,
        speed: 1.2,
        phase: zIdx * 0.5,
        color: '#ff9f24',
        trimColor: '#ffffff',
      });
    } else if (zIdx % 3 === 1) {
      addDisc({
        id: `disc_2_${zIdx}`,
        section: 2,
        cx: 0,
        topY: y2,
        cz: z0 - 22,
        radius: 6.2,
        thickness: 0.72,
        angularSpeed: isEven ? 0.85 : -0.85,
        phase: zIdx * 0.4,
        primaryColor: '#16c9c9',
        accentColor: '#ffaa2b',
      });
      addPendulum({
        id: `pend_2l_${zIdx}`,
        section: 2,
        pivotX: -12.9,
        pivotY: y2 + 5.7,
        pivotZ: z0 - 18,
        armLength: 4.4,
        bobRadius: 0.88,
        maxAngle: 0.76,
        speed: 1.85,
        phase: 0,
        baseY: y2,
        frameWidth: 10.2,
      });
      addPendulum({
        id: `pend_2r_${zIdx}`,
        section: 2,
        pivotX: 12.9,
        pivotY: y2 + 5.7,
        pivotZ: z0 - 18,
        armLength: 4.4,
        bobRadius: 0.88,
        maxAngle: 0.76,
        speed: 1.85,
        phase: Math.PI,
        baseY: y2,
        frameWidth: 10.2,
      });
    } else {
      addRotPlat({
        id: `rot_2_${zIdx}`,
        section: 2,
        cx: 0,
        topY: y2 + 0.1,
        cz: z0 - 22,
        length: 20.0,
        width: 5.6,
        thickness: 0.68,
        angularSpeed: 0.55,
        phase: zIdx * 0.6,
      });
      addBar({
        id: `bar_2l_${zIdx}`,
        section: 2,
        cx: -12.9,
        cy: y2 + 0.58,
        cz: z0 - 30,
        baseY: y2,
        length: 8.2,
        radius: 0.36,
        angularSpeed: 1.28,
        phase: 0.3,
        isHighBar: false,
      });
      addBar({
        id: `bar_2r_${zIdx}`,
        section: 2,
        cx: 12.9,
        cy: y2 + 0.58,
        cz: z0 - 30,
        baseY: y2,
        length: 8.2,
        radius: 0.36,
        angularSpeed: -1.28,
        phase: 1.4,
        isHighBar: false,
      });
    }

    // -----------------------------------------------------------------------
    // D. 3F (y = 21.0m): STAGGERED INNER LANES & WIDE CENTER ISLANDS (1.5x width)
    // -----------------------------------------------------------------------
    if (zIdx >= 0) {
      if (isEven) {
        addPlat({
          id: `f3_l_${zIdx}`,
          section: 3,
          cx: -8.4,
          topY: y3,
          cz: zIdx === 0 ? -36 : z0 - 22,
          w: 11.2,
          d: zIdx === 0 ? 18 : 28,
          deckThickness: 0.9,
          buildingHeight: 0.9,
          facadeColor: '#ffae38',
          trimColor: '#16c9c9',
          isRescue: true,
        });
        addPlat({
          id: `f3_r_${zIdx}`,
          section: 3,
          cx: 8.4,
          topY: y3,
          cz: zIdx === 0 ? -36 : z0 - 22,
          w: 11.2,
          d: zIdx === 0 ? 18 : 28,
          deckThickness: 0.9,
          buildingHeight: 0.9,
          facadeColor: '#ffae38',
          trimColor: '#16c9c9',
          isRescue: true,
        });
      } else {
        addPlat({
          id: `f3_c_${zIdx}`,
          section: 3,
          cx: 0,
          topY: y3,
          cz: z0 - 22,
          w: 18.0,
          d: 28,
          deckThickness: 0.9,
          buildingHeight: 0.9,
          facadeColor: '#ffae38',
          trimColor: '#16c9c9',
          isRescue: true,
        });
      }

      // 3F -> 4F climb pads & ramps
      if (isEven) {
        addPad({ id: `pad_3_l_${zIdx}`, section: 3, x: -9.6, y: y3, z: zIdx === 0 ? -38 : z0 - 18, radius: 2.2, launchVy: 21.8, boostFwd: 17.5 });
        addPad({ id: `pad_3_r_${zIdx}`, section: 3, x: 9.6, y: y3, z: zIdx === 0 ? -38 : z0 - 18, radius: 2.2, launchVy: 21.8, boostFwd: 17.5 });
      } else {
        addPad({ id: `pad_3_c_${zIdx}`, section: 3, x: 0, y: y3, z: z0 - 18, radius: 2.3, launchVy: 21.8, boostFwd: 17.5 });
        if (!isLast) {
          addRamp({
            id: `ramp_3_${zIdx}`,
            section: 3,
            cx: zIdx % 4 === 1 ? -7.2 : 7.2,
            zStart: z0 - 20,
            zEnd: z0 - 38,
            startY: y3,
            endY: y4,
            w: 5.0,
            boostSpeed: 20.0,
            launchVy: 4.8,
          });
        }
      }

      // 3F Obstacles
      if (zIdx > 0) {
        if (zIdx % 3 === 0) {
          addDisc({
            id: `disc_3l_${zIdx}`,
            section: 3,
            cx: -6.4,
            topY: y3,
            cz: z0 - 36,
            radius: 5.6,
            thickness: 0.7,
            angularSpeed: 0.85,
            phase: 0,
            primaryColor: '#ff961f',
            accentColor: '#1ad9d9',
          });
          addDisc({
            id: `disc_3r_${zIdx}`,
            section: 3,
            cx: 6.4,
            topY: y3,
            cz: z0 - 36,
            radius: 5.6,
            thickness: 0.7,
            angularSpeed: -0.85,
            phase: 0.9,
            primaryColor: '#16c9c9',
            accentColor: '#ffaa2b',
          });
        } else if (zIdx % 3 === 1) {
          addPendulum({
            id: `pend_3_${zIdx}`,
            section: 3,
            pivotX: 0,
            pivotY: y3 + 5.7,
            pivotZ: z0 - 24,
            armLength: 4.4,
            bobRadius: 0.92,
            maxAngle: 0.82,
            speed: 1.9,
            phase: zIdx * 0.5,
            baseY: y3,
            frameWidth: 14.0,
          });
          addBumper({ id: `bmp_3l_${zIdx}`, section: 3, x: -4.8, baseY: y3, z: z0 - 32, radius: 1.0, height: 1.45, bounceSpeed: 10.2, bounceVy: 6.6 });
          addBumper({ id: `bmp_3r_${zIdx}`, section: 3, x: 4.8, baseY: y3, z: z0 - 32, radius: 1.0, height: 1.45, bounceSpeed: 10.2, bounceVy: 6.6 });
        } else {
          addBar({
            id: `bar_3l_${zIdx}`,
            section: 3,
            cx: -8.4,
            cy: y3 + 0.58,
            cz: z0 - 24,
            baseY: y3,
            length: 8.4,
            radius: 0.36,
            angularSpeed: 1.32,
            phase: 0.2,
            isHighBar: false,
          });
          addBar({
            id: `bar_3r_${zIdx}`,
            section: 3,
            cx: 8.4,
            cy: y3 + 1.44,
            cz: z0 - 24,
            baseY: y3,
            length: 8.4,
            radius: 0.36,
            angularSpeed: -1.16,
            phase: 1.2,
            isHighBar: true,
          });
        }
      }
    }

    // -----------------------------------------------------------------------
    // E. 4F (y = 27.5m): ELEVATED OUTER LANES & ROTATING SKY-BRIDGES (1.5x width)
    // -----------------------------------------------------------------------
    if (zIdx >= 1) {
      addPlat({
        id: `f4_l_${zIdx}`,
        section: 4,
        cx: -11.4,
        topY: y4,
        cz: z0 - 18,
        w: 10.8,
        d: 26,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#20c997',
        trimColor: '#ffd13b',
        isRescue: true,
      });
      addPlat({
        id: `f4_r_${zIdx}`,
        section: 4,
        cx: 11.4,
        topY: y4,
        cz: z0 - 18,
        w: 10.8,
        d: 26,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#20c997',
        trimColor: '#ffd13b',
        isRescue: true,
      });

      // 4F -> 5F climb pads & ramps
      addPad({ id: `pad_4_l_${zIdx}`, section: 4, x: -11.4, y: y4, z: z0 - 12, radius: 2.2, launchVy: 21.8, boostFwd: 17.5 });
      addPad({ id: `pad_4_r_${zIdx}`, section: 4, x: 11.4, y: y4, z: z0 - 12, radius: 2.2, launchVy: 21.8, boostFwd: 17.5 });
      if (isEven && !isLast) {
        addRamp({
          id: `ramp_4_${zIdx}`,
          section: 4,
          cx: zIdx % 4 === 0 ? -7.8 : 7.8,
          zStart: z0 - 20,
          zEnd: z0 - 38,
          startY: y4,
          endY: y5,
          w: 5.0,
          boostSpeed: 20.0,
          launchVy: 4.8,
        });
      }

      // 4F Obstacles
      if (zIdx % 3 === 1) {
        addRotPlat({
          id: `rot_4_${zIdx}`,
          section: 4,
          cx: 0,
          topY: y4 + 0.1,
          cz: z0 - 32,
          length: 23.0,
          width: 6.0,
          thickness: 0.68,
          angularSpeed: zIdx % 2 === 0 ? 0.5 : -0.5,
          phase: zIdx * 0.4,
        });
      } else if (zIdx % 3 === 2) {
        addPendulum({
          id: `pend_4l_${zIdx}`,
          section: 4,
          pivotX: -11.4,
          pivotY: y4 + 5.7,
          pivotZ: z0 - 22,
          armLength: 4.4,
          bobRadius: 0.86,
          maxAngle: 0.78,
          speed: 1.92,
          phase: 0.2,
          baseY: y4,
          frameWidth: 10.2,
        });
        addPendulum({
          id: `pend_4r_${zIdx}`,
          section: 4,
          pivotX: 11.4,
          pivotY: y4 + 5.7,
          pivotZ: z0 - 22,
          armLength: 4.4,
          bobRadius: 0.86,
          maxAngle: 0.78,
          speed: 1.92,
          phase: Math.PI + 0.2,
          baseY: y4,
          frameWidth: 10.2,
        });
      } else {
        addBar({
          id: `bar_4l_${zIdx}`,
          section: 4,
          cx: -11.4,
          cy: y4 + 0.58,
          cz: z0 - 22,
          baseY: y4,
          length: 8.4,
          radius: 0.36,
          angularSpeed: 1.32,
          phase: 0,
          isHighBar: false,
        });
        addBar({
          id: `bar_4r_${zIdx}`,
          section: 4,
          cx: 11.4,
          cy: y4 + 1.44,
          cz: z0 - 22,
          baseY: y4,
          length: 8.4,
          radius: 0.36,
          angularSpeed: -1.18,
          phase: 1.4,
          isHighBar: true,
        });
      }
    }

    // -----------------------------------------------------------------------
    // F. 5F (y = 34.0m): ROYAL GOLD CENTRAL SKY-EXPRESSWAY (w = 15.6m, x ∈ [-7.8, +7.8])
    //    + HIGH-RISK GOLDEN FLOATING │ WALLS & ┗ / ┛ LEDGES ON OPEN LEFT/RIGHT SIDES!
    //      (Landing a trick on a golden 5F ledge awards +5,000 extra bonus points!)
    // -----------------------------------------------------------------------
    if (zIdx >= 1) {
      // Safe continuous/segmented main 5F lane intact!
      addPlat({
        id: `f5_main_${zIdx}`,
        section: 5,
        cx: 0,
        topY: y5,
        cz: z0 - 20,
        w: 15.6,
        d: 32,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: '#ffbf2b',
        trimColor: '#ff6e14',
        isRescue: true,
      });

      // Connecting moving floor / rotating disc between 5F segments so main 5F stays super playable
      if (!isLast) {
        if (isEven) {
          addSlide({
            id: `slide_5_${zIdx}`,
            section: 5,
            baseCx: 0,
            topY: y5,
            baseCz: z0 - 39,
            w: 10.4,
            d: 8.0,
            thickness: 0.72,
            amplitudeX: 4.4,
            amplitudeZ: 0,
            speed: 1.2,
            phase: zIdx * 0.5,
            color: '#ffd13b',
            trimColor: '#ffffff',
          });
        } else {
          addDisc({
            id: `disc_5_${zIdx}`,
            section: 5,
            cx: 0,
            topY: y5,
            cz: z0 - 39,
            radius: 6.4,
            thickness: 0.72,
            angularSpeed: zIdx % 4 === 1 ? -0.9 : 0.9,
            phase: zIdx * 0.4,
            primaryColor: '#ffbf2b',
            accentColor: '#ff6e14',
          });
        }
      }

      // 5F Main Lane Obstacles
      if (zIdx % 3 === 1) {
        addBar({
          id: `bar_5l_${zIdx}`,
          section: 5,
          cx: 0,
          cy: y5 + 0.58,
          cz: z0 - 16,
          baseY: y5,
          length: 10.6,
          radius: 0.36,
          angularSpeed: 1.32,
          phase: zIdx * 0.5,
          isHighBar: false,
        });
        addBar({
          id: `bar_5h_${zIdx}`,
          section: 5,
          cx: 0,
          cy: y5 + 1.46,
          cz: z0 - 28,
          baseY: y5,
          length: 10.6,
          radius: 0.36,
          angularSpeed: -1.16,
          phase: 1.5,
          isHighBar: true,
        });
      } else if (zIdx % 3 === 2) {
        addPendulum({
          id: `pend_5_${zIdx}`,
          section: 5,
          pivotX: 0,
          pivotY: y5 + 5.7,
          pivotZ: z0 - 20,
          armLength: 4.4,
          bobRadius: 0.9,
          maxAngle: 0.82,
          speed: 1.95,
          phase: zIdx * 0.6,
          baseY: y5,
          frameWidth: 14.0,
        });
        addBumper({ id: `bmp_5l_${zIdx}`, section: 5, x: -4.2, baseY: y5, z: z0 - 30, radius: 1.0, height: 1.45, bounceSpeed: 10.5, bounceVy: 6.8 });
        addBumper({ id: `bmp_5r_${zIdx}`, section: 5, x: 4.2, baseY: y5, z: z0 - 30, radius: 1.0, height: 1.45, bounceSpeed: 10.5, bounceVy: 6.8 });
      } else {
        addBumper({ id: `bmp_5c_${zIdx}`, section: 5, x: 0, baseY: y5, z: z0 - 18, radius: 1.1, height: 1.5, bounceSpeed: 10.8, bounceVy: 7.0 });
        addBar({
          id: `bar_5m_${zIdx}`,
          section: 5,
          cx: 0,
          cy: y5 + 0.6,
          cz: z0 - 30,
          baseY: y5,
          length: 11.2,
          radius: 0.36,
          angularSpeed: -1.36,
          phase: 0.7,
          isHighBar: false,
        });
      }

      // ===== 5F GOLDEN HIGH-RISK SIDE STRUCTURES (Single side per zone, strictly alternating Left/Right!) =====
      // Sequence at 16 m/s:
      //   Jump out from main 5F lane (±7.8) -> Golden │ floating wall (±13.0) ->
      //   Wall-kick + Aerial Flip Trick -> Land on narrow Golden ┗/┛ ledge (±14.8, w=3.6, +5,000 bonus!) ->
      //   Jump back onto main 5F lane!
      const gSide = isEven ? -1 : 1;
      // 1) Golden │ floating wall (kickable both sides)
      addCenterKickPanel(
        `gold5_panel_${zIdx}`,
        5,
        gSide * 13.0,
        y5 - 0.5,
        z0 - 11,
        13.5,
        6.4,
        true
      );
      // 2) Narrow golden ┗ (on left) or ┛ (on right) ledge 16m ahead (exact original size w=3.6, d=14.0)
      addLWallLedge(
        `gold5_ledge_${zIdx}`,
        5,
        gSide < 0 ? 'L' : 'J',
        gSide * 14.8,
        y5 + 0.35,
        z0 - 27,
        14.0,
        5.2,
        3.6,
        true
      );
      // Subtle golden guide arrow pointing out to the golden side route on select zones
      if (zIdx === 1 || zIdx === 4 || zIdx === 8) {
        addArrow(gSide * 11.4, y5 + 2.6, z0 - 11, gSide * -0.25, 0.2);
      }
    }
  }

  // =========================================================================
  // 3.5 HIGH-ALTITUDE SKY BONUS JUMP-PAD ROUTE ABOVE 5F & GIANT HEART RING!
  //     Physics-exact reverse-calculated trajectories at v_fwd = 16 m/s, g = 26 m/s²:
  //     - Floor display stays max 5F (no 6F).
  //     - Mid-course sky chain (z = -192 -> -210 -> -240 -> -270) for early multi-spin farming!
  //     - Final ascending sky staircase (z = -327 -> -345 -> -375 -> -405 -> -435)
  //       launching into the Giant Glowing Heart Ring at (0, 56.0, -465.0) while descending!
  // =========================================================================
  const skyGuideArcs: import('./types').SkyGuideArc[] = [];

  // --- Mid-course Sky Bonus Chain (Zones 5-7) ---
  // 5F entry pad (also reachable directly from 5F via double jump!)
  addPad({
    id: 'sky_mid_entry',
    section: 5,
    x: 0,
    y: y5,
    z: -192,
    radius: 2.5,
    launchVy: 18.0,
    isSkyPad: true,
  });
  addPad({
    id: 'sky_mid_1',
    section: 5,
    x: 0,
    y: 37.5,
    z: -210,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true,
  });
  addPad({
    id: 'sky_mid_2',
    section: 5,
    x: 0,
    y: 40.5,
    z: -240,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true,
  });
  addPad({
    id: 'sky_mid_3',
    section: 5,
    x: 0,
    y: 43.5,
    z: -270,
    radius: 3.2,
    launchVy: 24.5,
    isSkyPad: true,
  });
  skyGuideArcs.push(
    { fromX: 0, fromY: y5 + 0.2, fromZ: -192, launchVy: 18.0, duration: 1.125 },
    { fromX: 0, fromY: 37.7, fromZ: -210, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 40.7, fromZ: -240, launchVy: 26.2, duration: 1.875 }
  );

  // --- Final Ascending Sky Staircase -> Giant Glowing Heart Ring (z = -465m) ---
  // Step 0: 5F entry jump pad at z=-327 -> arcs cleanly over pend_5_8 (z=-340) onto sky_pad_1 (z=-345, y=37.5)!
  //         (sky_pad_1 at y=37.5 is also reachable directly from 5F with a double jump!)
  addPad({
    id: 'sky_final_entry',
    section: 5,
    x: 0,
    y: y5,
    z: -327,
    radius: 2.6,
    launchVy: 18.0,
    isSkyPad: true,
  });
  // Step 1: y = 37.5 -> launches to y = 40.5 at z = -375 (Δz=30m, t=1.875s)
  addPad({
    id: 'sky_pad_1',
    section: 5,
    x: 0,
    y: 37.5,
    z: -345,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true,
  });
  // Step 2: y = 40.5 -> launches to y = 43.5 at z = -405 (Δz=30m, t=1.875s)
  addPad({
    id: 'sky_pad_2',
    section: 5,
    x: 0,
    y: 40.5,
    z: -375,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true,
  });
  // Step 3: y = 43.5 -> launches to y = 46.5 at z = -435 (Δz=30m, t=1.875s)
  addPad({
    id: 'sky_pad_3',
    section: 5,
    x: 0,
    y: 43.5,
    z: -405,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true,
  });
  // Step 4 (Final Mega Jump Pad): z = -435, y = 46.5, launchVy = 31.2
  //   - Accounts for front-edge pad trigger (~z = -432.5) at v_fwd = 16 m/s, g = 26 m/s²
  //   - Passes dead center through the Heart Ring at (0, 56.0, -465.0) while descending (vy ≈ -20 m/s)!
  //   - Lands on 5F goal deck (y=34.0m) before z = -480m, or finishes airborne on 5F!
  addPad({
    id: 'sky_pad_final',
    section: 5,
    x: 0,
    y: 46.5,
    z: -435,
    radius: 3.5,
    launchVy: 31.2,
    isSkyPad: true,
    isFinalSkyPad: true,
  });

  const heartRing: import('./types').HeartRing = {
    x: 0,
    y: 56.0,
    z: -465.0,
    radiusX: 6.2,
    radiusY: 6.0,
    bonusPoints: 1_000_000,
  };

  skyGuideArcs.push(
    { fromX: 0, fromY: y5 + 0.2, fromZ: -327, launchVy: 18.0, duration: 1.125 },
    { fromX: 0, fromY: 37.7, fromZ: -345, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 40.7, fromZ: -375, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 43.7, fromZ: -405, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 46.7, fromZ: -435, launchVy: 31.2, duration: 2.25, isHeartArc: true }
  );

  // Layer intro signs & Sky Route signs
  addSign({ x: -12.9, y: y2 + 2.4, z: -26, altitude: y2, label: '2F トリック ×2', yaw: 0.15 });
  addSign({ x: 12.9, y: y2 + 2.4, z: -26, altitude: y2, label: '2F トリック ×2', yaw: -0.15 });
  addSign({ x: -8.4, y: y3 + 2.4, z: -36, altitude: y3, label: '3F トリック ×3', yaw: 0.1 });
  addSign({ x: 8.4, y: y3 + 2.4, z: -36, altitude: y3, label: '3F トリック ×3', yaw: -0.1 });
  addSign({ x: -11.4, y: y4 + 2.4, z: -50, altitude: y4, label: '4F トリック ×4', yaw: 0.14 });
  addSign({ x: 11.4, y: y4 + 2.4, z: -50, altitude: y4, label: '4F トリック ×4', yaw: -0.14 });
  addSign({ x: 0, y: y5 + 2.8, z: -52, altitude: y5, label: '5F ×5！黄金足場 +5,000' });
  addSign({ x: 0, y: y5 + 3.2, z: -185, altitude: y5, label: '▲ 高空ジャンプ台！' });
  addSign({ x: 0, y: y5 + 3.2, z: -320, altitude: y5, label: '💖 100万点ルートへ！' });
  addSign({ x: 0, y: heartRing.y + 8.6, z: heartRing.z, altitude: heartRing.y, label: '💖 +100万点 ハート！' });

  // =========================================================================
  // 4. 1.5x WIDER GOAL FINISH DECKS ON ALL 5 LAYERS (z = -472 .. -500)
  // =========================================================================
  addPlat({
    id: 'f2_goal_deck',
    section: 2,
    cx: 0,
    topY: y2,
    cz: -486,
    w: 33.0,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: '#16c9c9',
    trimColor: '#ff9a2e',
    isRescue: true,
  });
  addPlat({
    id: 'f3_goal_deck',
    section: 3,
    cx: 0,
    topY: y3,
    cz: -486,
    w: 30.0,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: '#ffae38',
    trimColor: '#16c9c9',
    isRescue: true,
  });
  addPlat({
    id: 'f4_goal_deck',
    section: 4,
    cx: 0,
    topY: y4,
    cz: -486,
    w: 27.0,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: '#20c997',
    trimColor: '#ffd13b',
    isRescue: true,
  });
  addPlat({
    id: 'f5_goal_deck',
    section: 5,
    cx: 0,
    topY: y5,
    cz: -486,
    w: 24.0,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: '#ffbf2b',
    trimColor: '#ff6e14',
    isRescue: true,
  });

  // =========================================================================
  // 5. PARALLEL GOAL LINE SIGNS & GUIDE ARROWS
  // =========================================================================
  addSign({ x: 0, y: y1 + 4.4, z: goalZ, altitude: y1, label: '1F ゴール！' });
  addSign({ x: 0, y: y2 + 4.4, z: goalZ, altitude: y2, label: '2F ゴール！' });
  addSign({ x: 0, y: y3 + 4.4, z: goalZ, altitude: y3, label: '3F ゴール！' });
  addSign({ x: 0, y: y4 + 4.4, z: goalZ, altitude: y4, label: '4F ゴール！' });
  addSign({ x: 0, y: y5 + 4.6, z: goalZ, altitude: y5, label: '5F ゴール！' });

  for (let z = -14; z >= -466; z -= 48) {
    addArrow(0, y1 + 1.5, z, 0, 0.1);
  }
  for (let z = -60; z >= -460; z -= 80) {
    addArrow(0, y5 + 1.8, z, 0, 0.1);
  }
  // Upward guide arrows at sky route entries
  addArrow(0, y5 + 2.6, -192, 0, 0.72);
  addArrow(0, y5 + 2.6, -327, 0, 0.72);

  // Floor teleports / debug checkpoints (1F..5F)
  checkpoints.push(
    { section: 1, x: 0, y: y1, z: 0, headingY: 0 },
    { section: 2, x: -12.9, y: y2, z: -26, headingY: 0 },
    { section: 3, x: -8.4, y: y3, z: -36, headingY: 0 },
    { section: 4, x: -11.4, y: y4, z: -50, headingY: 0 },
    { section: 5, x: 0, y: y5, z: -56, headingY: 0 }
  );

  return {
    totalFloors: 5,
    startZ,
    goalZ,
    courseLength,
    floorHeights,
    platforms,
    wallPanels,
    spinningBars,
    pendulums,
    rotatingPlatforms,
    slidingPlatforms,
    rotatingDiscs,
    bumpers,
    lowGates,
    jumpPads,
    movingLifts,
    boostRamps,
    altitudeSigns,
    checkpoints,
    arrows,
    waypoints,
    heartRing,
    skyGuideArcs,
    spawn: { section: 1, x: 0, y: y1, z: startZ, headingY: 0 },
    fallResetOffset: 10.0,
  };
}
