// src/main.ts
import * as THREE5 from "three";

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

// src/course.ts
function buildCourseData() {
  const startZ = 0;
  const goalZ = -480;
  const courseLength = startZ - goalZ;
  const floorHeights = [8, 14.5, 21, 27.5, 34];
  const [y1, y2, y3, y4, y5] = floorHeights;
  const platforms = [];
  const wallPanels = [];
  const spinningBars = [];
  const pendulums = [];
  const rotatingPlatforms = [];
  const slidingPlatforms = [];
  const rotatingDiscs = [];
  const bumpers = [];
  const lowGates = [];
  const jumpPads = [];
  const movingLifts = [];
  const boostRamps = [];
  const altitudeSigns = [];
  const checkpoints = [];
  const arrows = [];
  const waypoints = [];
  const addPlat = (p) => platforms.push(p);
  const addWall = (w) => wallPanels.push(w);
  const addBar = (b) => spinningBars.push({ ...b, angle: b.phase });
  const addPendulum = (p) => {
    const angle = Math.sin(p.phase) * p.maxAngle;
    pendulums.push({
      ...p,
      angle,
      bobX: p.pivotX + Math.sin(angle) * p.armLength,
      bobY: p.pivotY - Math.cos(angle) * p.armLength,
      bobZ: p.pivotZ
    });
  };
  const addRotPlat = (rp) => rotatingPlatforms.push({ ...rp, angle: rp.phase, prevAngle: rp.phase });
  const addSlide = (sp) => {
    const s = Math.sin(sp.phase);
    const sx = sp.baseCx + s * sp.amplitudeX;
    const sz = sp.baseCz + s * sp.amplitudeZ;
    slidingPlatforms.push({
      ...sp,
      currentX: sx,
      prevX: sx,
      currentZ: sz,
      prevZ: sz
    });
  };
  const addDisc = (d) => rotatingDiscs.push({ ...d, angle: d.phase, prevAngle: d.phase });
  const addBumper = (b) => bumpers.push({ ...b, hitPulse: 0 });
  const addPad = (pad) => jumpPads.push(pad);
  const addRamp = (ramp) => boostRamps.push(ramp);
  const addSign = (s) => altitudeSigns.push(s);
  const addArrow = (x, y, z, yaw = 0, pitch = 0.16) => arrows.push({ x, y, z, yaw, style: "white", pitch });
  const addLWallLedge = (idPrefix, section, orientation, wallX, baseY, cz, depth, wallH = 5.6, ledgeW = 3.8, isGolden = false) => {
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
      normalX: orientation === "L" ? 1 : -1,
      isFloating: true,
      shapeKind: orientation,
      isGolden
    });
    const shelfCx = orientation === "L" ? wallX + wallW * 0.5 + ledgeW * 0.5 - 0.1 : wallX - wallW * 0.5 - ledgeW * 0.5 + 0.1;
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
      facadeColor: isGolden ? "#ffd700" : section >= 4 ? "#20c997" : section >= 3 ? "#ffae38" : "#16c9c9",
      trimColor: isGolden ? "#fff6b8" : "#ffffff",
      isLedge: true,
      isGoldenLedge: isGolden
    });
  };
  const addCenterKickPanel = (id, section, x, baseY, cz, depth = 13, height = 6.2, isGolden = false) => {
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
      shapeKind: "panel",
      isGolden
    });
  };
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
      w: 36,
      d,
      deckThickness: 1.25,
      buildingHeight: 1.25,
      facadeColor: i === 11 ? "#ffae38" : i % 2 === 0 ? "#ff9a2e" : "#ff8f24",
      trimColor: i === 11 ? "#ffd13b" : i % 2 === 0 ? "#12c9c9" : "#18d4d4",
      isRescue: true
    });
  }
  addSign({ x: -15, y: y1 + 2.6, z: -8, altitude: y1, label: "1F \u30B9\u30BF\u30FC\u30C8 (\xD71)", yaw: 0.25 });
  addSign({ x: 15, y: y1 + 2.6, z: -8, altitude: y1, label: "\u9AD8\u901F480m \u81EA\u52D516m/s \u25B6", yaw: -0.25 });
  addSign({ x: -15.2, y: y1 + 2.6, z: -120, altitude: y1, label: "\u6B8B\u308A 360m\uFF01", yaw: 0.22 });
  addSign({ x: 15.2, y: y1 + 2.6, z: -240, altitude: y1, label: "\u4E2D\u9593 \u6B8B\u308A240m\uFF01", yaw: -0.22 });
  addSign({ x: -15.2, y: y1 + 2.6, z: -360, altitude: y1, label: "\u6B8B\u308A 120m\uFF01", yaw: 0.22 });
  addSign({ x: 15.2, y: y1 + 2.6, z: -440, altitude: y1, label: "\u30E9\u30B9\u30C8 40m\uFF01", yaw: -0.22 });
  for (let i = 0; i < 19; i++) {
    const cz = -16 - i * 24.5;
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
      shapeKind: "side"
    });
    const rBase = i % 3 === 0 ? y2 - 0.5 : i % 3 === 1 ? y1 + 0.5 : y3 - 0.5;
    const rH = i % 2 === 0 ? 13.5 : 11.5;
    addWall({
      id: `side_r_${i}`,
      section: i % 3 === 0 ? 2 : i % 3 === 1 ? 1 : 3,
      cx: 17.8,
      cy: rBase + rH * 0.5,
      cz: cz - 6,
      w: 0.85,
      h: rH,
      d: 18.5,
      normalX: -1,
      isFloating: rBase > y1 + 1,
      shapeKind: "side"
    });
  }
  for (let zIdx = 0; zIdx < 12; zIdx++) {
    const z0 = -zIdx * 40;
    const isEven = zIdx % 2 === 0;
    const isLast = zIdx === 11;
    addPad({
      id: `pad_1_l_${zIdx}`,
      section: 1,
      x: -12.8,
      y: y1,
      z: z0 - 11,
      radius: 2.35,
      launchVy: 21.8,
      boostFwd: 17.5
    });
    addPad({
      id: `pad_1_r_${zIdx}`,
      section: 1,
      x: 12.8,
      y: y1,
      z: z0 - 11,
      radius: 2.35,
      launchVy: 21.8,
      boostFwd: 17.5
    });
    if (zIdx === 0) {
      addArrow(-12.8, y1 + 3.4, -12.5, 0, 0.65);
      addArrow(12.8, y1 + 3.4, -12.5, 0, 0.65);
      addArrow(0, y1 + 3.2, -16, 0, 0.55);
    }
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
      boostSpeed: 20,
      launchVy: 4.8
    });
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
        isHighBar: false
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
        frameWidth: 15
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
        isHighBar: false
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
        isHighBar: true
      });
      addBumper({ id: `bmp_1c_${zIdx}`, section: 1, x: 0, baseY: y1, z: z0 - 34, radius: 1.2, height: 1.55, bounceSpeed: 11, bounceVy: 7 });
    }
    if (isEven) {
      addLWallLedge(`lw_lo_${zIdx}`, 2, "L", -6.4, y1 + 3.6, z0 - 15, 13, 5.8, 3.6);
      addCenterKickPanel(`vp_lo_${zIdx}`, 2, 0, y2 - 0.6, z0 - 26, 13, 6.8);
      addLWallLedge(`rw_lo_${zIdx}`, 3, "J", 6.4, y2 + 3.4, z0 - 36, 13, 5.8, 3.6);
    } else {
      addLWallLedge(`rw_lo_${zIdx}`, 2, "J", 6.4, y1 + 3.6, z0 - 15, 13, 5.8, 3.6);
      addCenterKickPanel(`vp_lo_${zIdx}`, 2, 0, y2 - 0.6, z0 - 26, 13, 6.8);
      addLWallLedge(`lw_lo_${zIdx}`, 3, "L", -6.4, y2 + 3.4, z0 - 36, 13, 5.8, 3.6);
    }
    if (zIdx >= 0) {
      const sideHi = isEven ? -1 : 1;
      addCenterKickPanel(`vp_hi1_${zIdx}`, 3, sideHi * 3.8, y3 + 0.2, z0 - 14, 13, 6.6);
      addLWallLedge(
        `lw_hi_${zIdx}`,
        4,
        sideHi < 0 ? "J" : "L",
        -sideHi * 4.8,
        y3 + 3.8,
        z0 - 25,
        13,
        5.8,
        3.6
      );
      addCenterKickPanel(`vp_hi2_${zIdx}`, 4, sideHi * 4.2, y4 + 0.4, z0 - 35, 13, 6.6);
    }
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
        facadeColor: "#16c9c9",
        trimColor: "#ff9a2e",
        isRescue: true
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
        facadeColor: "#16c9c9",
        trimColor: "#ff9a2e",
        isRescue: true
      });
    } else {
      addPlat({
        id: "f2_r_0_catch",
        section: 2,
        cx: 12.9,
        topY: y2,
        cz: -39,
        w: 10.8,
        d: 14,
        deckThickness: 0.9,
        buildingHeight: 0.9,
        facadeColor: "#16c9c9",
        trimColor: "#ff9a2e",
        isRescue: true
      });
    }
    addPad({
      id: `pad_2_l_${zIdx}`,
      section: 2,
      x: -12.9,
      y: y2,
      z: z0 - 25,
      radius: 2.25,
      launchVy: 21.8,
      boostFwd: 17.5
    });
    addPad({
      id: `pad_2_r_${zIdx}`,
      section: 2,
      x: 12.9,
      y: y2,
      z: z0 - 25,
      radius: 2.25,
      launchVy: 21.8,
      boostFwd: 17.5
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
        w: 5,
        boostSpeed: 20,
        launchVy: 4.8
      });
    }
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
        color: "#ff9f24",
        trimColor: "#ffffff"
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
        primaryColor: "#16c9c9",
        accentColor: "#ffaa2b"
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
        frameWidth: 10.2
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
        frameWidth: 10.2
      });
    } else {
      addRotPlat({
        id: `rot_2_${zIdx}`,
        section: 2,
        cx: 0,
        topY: y2 + 0.1,
        cz: z0 - 22,
        length: 20,
        width: 5.6,
        thickness: 0.68,
        angularSpeed: 0.55,
        phase: zIdx * 0.6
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
        isHighBar: false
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
        isHighBar: false
      });
    }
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
          facadeColor: "#ffae38",
          trimColor: "#16c9c9",
          isRescue: true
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
          facadeColor: "#ffae38",
          trimColor: "#16c9c9",
          isRescue: true
        });
      } else {
        addPlat({
          id: `f3_c_${zIdx}`,
          section: 3,
          cx: 0,
          topY: y3,
          cz: z0 - 22,
          w: 18,
          d: 28,
          deckThickness: 0.9,
          buildingHeight: 0.9,
          facadeColor: "#ffae38",
          trimColor: "#16c9c9",
          isRescue: true
        });
      }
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
            w: 5,
            boostSpeed: 20,
            launchVy: 4.8
          });
        }
      }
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
            primaryColor: "#ff961f",
            accentColor: "#1ad9d9"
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
            primaryColor: "#16c9c9",
            accentColor: "#ffaa2b"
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
            frameWidth: 14
          });
          addBumper({ id: `bmp_3l_${zIdx}`, section: 3, x: -4.8, baseY: y3, z: z0 - 32, radius: 1, height: 1.45, bounceSpeed: 10.2, bounceVy: 6.6 });
          addBumper({ id: `bmp_3r_${zIdx}`, section: 3, x: 4.8, baseY: y3, z: z0 - 32, radius: 1, height: 1.45, bounceSpeed: 10.2, bounceVy: 6.6 });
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
            isHighBar: false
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
            isHighBar: true
          });
        }
      }
    }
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
        facadeColor: "#20c997",
        trimColor: "#ffd13b",
        isRescue: true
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
        facadeColor: "#20c997",
        trimColor: "#ffd13b",
        isRescue: true
      });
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
          w: 5,
          boostSpeed: 20,
          launchVy: 4.8
        });
      }
      if (zIdx % 3 === 1) {
        addRotPlat({
          id: `rot_4_${zIdx}`,
          section: 4,
          cx: 0,
          topY: y4 + 0.1,
          cz: z0 - 32,
          length: 23,
          width: 6,
          thickness: 0.68,
          angularSpeed: zIdx % 2 === 0 ? 0.5 : -0.5,
          phase: zIdx * 0.4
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
          frameWidth: 10.2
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
          frameWidth: 10.2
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
          isHighBar: false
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
          isHighBar: true
        });
      }
    }
    if (zIdx >= 1) {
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
        facadeColor: "#ffbf2b",
        trimColor: "#ff6e14",
        isRescue: true
      });
      if (!isLast) {
        if (isEven) {
          addSlide({
            id: `slide_5_${zIdx}`,
            section: 5,
            baseCx: 0,
            topY: y5,
            baseCz: z0 - 39,
            w: 10.4,
            d: 8,
            thickness: 0.72,
            amplitudeX: 4.4,
            amplitudeZ: 0,
            speed: 1.2,
            phase: zIdx * 0.5,
            color: "#ffd13b",
            trimColor: "#ffffff"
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
            primaryColor: "#ffbf2b",
            accentColor: "#ff6e14"
          });
        }
      }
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
          isHighBar: false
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
          isHighBar: true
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
          frameWidth: 14
        });
        addBumper({ id: `bmp_5l_${zIdx}`, section: 5, x: -4.2, baseY: y5, z: z0 - 30, radius: 1, height: 1.45, bounceSpeed: 10.5, bounceVy: 6.8 });
        addBumper({ id: `bmp_5r_${zIdx}`, section: 5, x: 4.2, baseY: y5, z: z0 - 30, radius: 1, height: 1.45, bounceSpeed: 10.5, bounceVy: 6.8 });
      } else {
        addBumper({ id: `bmp_5c_${zIdx}`, section: 5, x: 0, baseY: y5, z: z0 - 18, radius: 1.1, height: 1.5, bounceSpeed: 10.8, bounceVy: 7 });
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
          isHighBar: false
        });
      }
      const gSide = isEven ? -1 : 1;
      addCenterKickPanel(
        `gold5_panel_${zIdx}`,
        5,
        gSide * 13,
        y5 - 0.5,
        z0 - 11,
        13.5,
        6.4,
        true
      );
      addLWallLedge(
        `gold5_ledge_${zIdx}`,
        5,
        gSide < 0 ? "L" : "J",
        gSide * 14.8,
        y5 + 0.35,
        z0 - 27,
        14,
        5.2,
        3.6,
        true
      );
      if (zIdx === 1 || zIdx === 4 || zIdx === 8) {
        addArrow(gSide * 11.4, y5 + 2.6, z0 - 11, gSide * -0.25, 0.2);
      }
    }
  }
  const skyGuideArcs = [];
  addPad({
    id: "sky_mid_entry",
    section: 5,
    x: 0,
    y: y5,
    z: -192,
    radius: 2.5,
    launchVy: 18,
    isSkyPad: true
  });
  addPad({
    id: "sky_mid_1",
    section: 5,
    x: 0,
    y: 37.5,
    z: -210,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true
  });
  addPad({
    id: "sky_mid_2",
    section: 5,
    x: 0,
    y: 40.5,
    z: -240,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true
  });
  addPad({
    id: "sky_mid_3",
    section: 5,
    x: 0,
    y: 43.5,
    z: -270,
    radius: 3.2,
    launchVy: 24.5,
    isSkyPad: true
  });
  skyGuideArcs.push(
    { fromX: 0, fromY: y5 + 0.2, fromZ: -192, launchVy: 18, duration: 1.125 },
    { fromX: 0, fromY: 37.7, fromZ: -210, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 40.7, fromZ: -240, launchVy: 26.2, duration: 1.875 }
  );
  addPad({
    id: "sky_final_entry",
    section: 5,
    x: 0,
    y: y5,
    z: -327,
    radius: 2.6,
    launchVy: 18,
    isSkyPad: true
  });
  addPad({
    id: "sky_pad_1",
    section: 5,
    x: 0,
    y: 37.5,
    z: -345,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true
  });
  addPad({
    id: "sky_pad_2",
    section: 5,
    x: 0,
    y: 40.5,
    z: -375,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true
  });
  addPad({
    id: "sky_pad_3",
    section: 5,
    x: 0,
    y: 43.5,
    z: -405,
    radius: 3.2,
    launchVy: 26.2,
    isSkyPad: true
  });
  addPad({
    id: "sky_pad_final",
    section: 5,
    x: 0,
    y: 46.5,
    z: -435,
    radius: 3.5,
    launchVy: 31.2,
    isSkyPad: true,
    isFinalSkyPad: true
  });
  const heartRing = {
    x: 0,
    y: 56,
    z: -465,
    radiusX: 6.2,
    radiusY: 6,
    bonusPoints: 1e6
  };
  skyGuideArcs.push(
    { fromX: 0, fromY: y5 + 0.2, fromZ: -327, launchVy: 18, duration: 1.125 },
    { fromX: 0, fromY: 37.7, fromZ: -345, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 40.7, fromZ: -375, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 43.7, fromZ: -405, launchVy: 26.2, duration: 1.875 },
    { fromX: 0, fromY: 46.7, fromZ: -435, launchVy: 31.2, duration: 2.25, isHeartArc: true }
  );
  addSign({ x: -12.9, y: y2 + 2.4, z: -26, altitude: y2, label: "2F \u30C8\u30EA\u30C3\u30AF \xD72", yaw: 0.15 });
  addSign({ x: 12.9, y: y2 + 2.4, z: -26, altitude: y2, label: "2F \u30C8\u30EA\u30C3\u30AF \xD72", yaw: -0.15 });
  addSign({ x: -8.4, y: y3 + 2.4, z: -36, altitude: y3, label: "3F \u30C8\u30EA\u30C3\u30AF \xD73", yaw: 0.1 });
  addSign({ x: 8.4, y: y3 + 2.4, z: -36, altitude: y3, label: "3F \u30C8\u30EA\u30C3\u30AF \xD73", yaw: -0.1 });
  addSign({ x: -11.4, y: y4 + 2.4, z: -50, altitude: y4, label: "4F \u30C8\u30EA\u30C3\u30AF \xD74", yaw: 0.14 });
  addSign({ x: 11.4, y: y4 + 2.4, z: -50, altitude: y4, label: "4F \u30C8\u30EA\u30C3\u30AF \xD74", yaw: -0.14 });
  addSign({ x: 0, y: y5 + 2.8, z: -52, altitude: y5, label: "5F \xD75\uFF01\u9EC4\u91D1\u8DB3\u5834 +5,000" });
  addSign({ x: 0, y: y5 + 3.2, z: -185, altitude: y5, label: "\u25B2 \u9AD8\u7A7A\u30B8\u30E3\u30F3\u30D7\u53F0\uFF01" });
  addSign({ x: 0, y: y5 + 3.2, z: -320, altitude: y5, label: "\u{1F496} 100\u4E07\u70B9\u30EB\u30FC\u30C8\u3078\uFF01" });
  addSign({ x: 0, y: heartRing.y + 8.6, z: heartRing.z, altitude: heartRing.y, label: "\u{1F496} +100\u4E07\u70B9 \u30CF\u30FC\u30C8\uFF01" });
  addPlat({
    id: "f2_goal_deck",
    section: 2,
    cx: 0,
    topY: y2,
    cz: -486,
    w: 33,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: "#16c9c9",
    trimColor: "#ff9a2e",
    isRescue: true
  });
  addPlat({
    id: "f3_goal_deck",
    section: 3,
    cx: 0,
    topY: y3,
    cz: -486,
    w: 30,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: "#ffae38",
    trimColor: "#16c9c9",
    isRescue: true
  });
  addPlat({
    id: "f4_goal_deck",
    section: 4,
    cx: 0,
    topY: y4,
    cz: -486,
    w: 27,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: "#20c997",
    trimColor: "#ffd13b",
    isRescue: true
  });
  addPlat({
    id: "f5_goal_deck",
    section: 5,
    cx: 0,
    topY: y5,
    cz: -486,
    w: 24,
    d: 28,
    deckThickness: 0.9,
    buildingHeight: 0.9,
    facadeColor: "#ffbf2b",
    trimColor: "#ff6e14",
    isRescue: true
  });
  addSign({ x: 0, y: y1 + 4.4, z: goalZ, altitude: y1, label: "1F \u30B4\u30FC\u30EB\uFF01" });
  addSign({ x: 0, y: y2 + 4.4, z: goalZ, altitude: y2, label: "2F \u30B4\u30FC\u30EB\uFF01" });
  addSign({ x: 0, y: y3 + 4.4, z: goalZ, altitude: y3, label: "3F \u30B4\u30FC\u30EB\uFF01" });
  addSign({ x: 0, y: y4 + 4.4, z: goalZ, altitude: y4, label: "4F \u30B4\u30FC\u30EB\uFF01" });
  addSign({ x: 0, y: y5 + 4.6, z: goalZ, altitude: y5, label: "5F \u30B4\u30FC\u30EB\uFF01" });
  for (let z = -14; z >= -466; z -= 48) {
    addArrow(0, y1 + 1.5, z, 0, 0.1);
  }
  for (let z = -60; z >= -460; z -= 80) {
    addArrow(0, y5 + 1.8, z, 0, 0.1);
  }
  addArrow(0, y5 + 2.6, -192, 0, 0.72);
  addArrow(0, y5 + 2.6, -327, 0, 0.72);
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
    fallResetOffset: 10
  };
}

// ../opt/pillowfort/web-kit/audio.ts
function clamp01(v) {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0;
}
async function readSavedMute(key) {
  const val = await loadState(key, null);
  return typeof val === "boolean" ? val : null;
}
function writeSavedMute(key, muted) {
  void saveState(key, muted);
}
function createAudio(options = {}) {
  let bgmVolume = clamp01(options.bgmVolume ?? 0.5);
  let sfxVolume = clamp01(options.sfxVolume ?? 0.8);
  let muted = Boolean(options.muted ?? false);
  const muteStorageKey = options.muteStorageKey;
  const defaultSfxMinGapMs = Math.max(0, options.defaultSfxMinGapMs ?? 40);
  const now = options.now ?? (() => performance.now());
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let disposed = false;
  let muteExplicitlySet = false;
  const rawBytes = /* @__PURE__ */ new Map();
  const decoded = /* @__PURE__ */ new Map();
  const pendingLoads = /* @__PURE__ */ new Map();
  const registeredKeys = /* @__PURE__ */ new Set();
  const pendingDecodes = /* @__PURE__ */ new Map();
  const lastSfxAt = /* @__PURE__ */ new Map();
  let currentBgm = null;
  let pendingBgm = null;
  let loadingBgmKey = null;
  let bgmGeneration = 0;
  if (muteStorageKey) {
    void readSavedMute(muteStorageKey).then((saved) => {
      if (!disposed && !muteExplicitlySet && saved !== null) {
        muted = saved;
        syncGains();
      }
    });
  }
  function syncGains() {
    if (masterGain) masterGain.gain.value = muted ? 0 : 1;
    if (bgmGain) bgmGain.gain.value = bgmVolume;
    if (sfxGain) sfxGain.gain.value = sfxVolume;
  }
  function ensureContext() {
    if (disposed) return null;
    if (ctx) return ctx;
    const ctor = options.createContext ?? (() => {
      const AudioCtx = globalThis.AudioContext ?? globalThis.webkitAudioContext;
      if (!AudioCtx) throw new Error("AudioContext unavailable");
      return new AudioCtx();
    });
    try {
      ctx = ctor();
      masterGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();
      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);
      syncGains();
      return ctx;
    } catch {
      ctx = null;
      return null;
    }
  }
  async function fetchBytes(url) {
    try {
      const res = await fetch(String(url));
      if (!res.ok) return null;
      return await res.arrayBuffer();
    } catch {
      return null;
    }
  }
  async function resolveBuffer(keyOrUrl) {
    if (disposed) return null;
    const cached = decoded.get(keyOrUrl);
    if (cached) return cached;
    const inflight = pendingDecodes.get(keyOrUrl);
    if (inflight) return inflight;
    const task = (async () => {
      try {
        const pendingLoad = pendingLoads.get(keyOrUrl);
        if (pendingLoad) {
          await pendingLoad;
          if (disposed) return null;
          const afterLoad = decoded.get(keyOrUrl);
          if (afterLoad) return afterLoad;
        }
        const audioCtx = ensureContext();
        if (!audioCtx) return null;
        let bytes = rawBytes.get(keyOrUrl);
        if (!bytes) {
          if (registeredKeys.has(keyOrUrl)) return null;
          const fetched = await fetchBytes(keyOrUrl);
          if (!fetched || disposed) return null;
          bytes = fetched;
        }
        const buf = await audioCtx.decodeAudioData(bytes.slice(0));
        if (disposed) return null;
        rawBytes.delete(keyOrUrl);
        decoded.set(keyOrUrl, buf);
        return buf;
      } catch {
        rawBytes.delete(keyOrUrl);
        return null;
      } finally {
        pendingDecodes.delete(keyOrUrl);
      }
    })();
    pendingDecodes.set(keyOrUrl, task);
    return task;
  }
  function stopBgm(fadeMs = 0) {
    bgmGeneration++;
    pendingBgm = null;
    loadingBgmKey = null;
    if (!currentBgm) return;
    const active = currentBgm;
    currentBgm = null;
    try {
      if (fadeMs > 0 && ctx && active.gain.gain.linearRampToValueAtTime) {
        const t = ctx.currentTime;
        active.gain.gain.cancelScheduledValues?.(t);
        active.gain.gain.setValueAtTime?.(active.gain.gain.value, t);
        active.gain.gain.linearRampToValueAtTime(0, t + fadeMs / 1e3);
        active.source.stop(t + fadeMs / 1e3);
      } else {
        active.source.stop();
      }
    } catch {
    }
  }
  function startBgmNow(key, opts, gen) {
    loadingBgmKey = key;
    void resolveBuffer(key).then((buffer) => {
      if (gen === bgmGeneration && loadingBgmKey === key) {
        loadingBgmKey = null;
      }
      if (disposed || gen !== bgmGeneration || !buffer || !ctx || !bgmGain) {
        return;
      }
      if (ctx.state === "suspended") {
        pendingBgm = { key, opts };
        return;
      }
      const source = ctx.createBufferSource();
      const gain = ctx.createGain();
      const targetVol = clamp01(opts.volume ?? 1);
      source.buffer = buffer;
      source.loop = opts.loop ?? true;
      source.connect(gain);
      gain.connect(bgmGain);
      const fadeMs = Math.max(0, opts.fadeMs ?? 0);
      if (fadeMs > 0 && gain.gain.linearRampToValueAtTime) {
        const t = ctx.currentTime;
        gain.gain.setValueAtTime?.(0, t);
        gain.gain.linearRampToValueAtTime(targetVol, t + fadeMs / 1e3);
      } else {
        gain.gain.value = targetVol;
      }
      source.onended = () => {
        if (currentBgm?.source === source) {
          currentBgm = null;
        }
      };
      source.start();
      currentBgm = { key, source, gain };
    });
  }
  function playBgm(keyOrUrl, opts = {}) {
    if (disposed) return;
    if (currentBgm?.key === keyOrUrl || loadingBgmKey === keyOrUrl) return;
    stopBgm(opts.fadeMs ?? 0);
    const gen = ++bgmGeneration;
    const audioCtx = ensureContext();
    if (!audioCtx || audioCtx.state === "suspended") {
      pendingBgm = { key: keyOrUrl, opts };
      return;
    }
    startBgmNow(keyOrUrl, opts, gen);
  }
  async function unlock() {
    if (disposed) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    if (audioCtx.state === "suspended") {
      try {
        await audioCtx.resume();
      } catch {
        return;
      }
    }
    if (audioCtx.state === "running") {
      abort.abort();
      if (pendingBgm && !disposed) {
        const { key, opts } = pendingBgm;
        pendingBgm = null;
        startBgmNow(key, opts, bgmGeneration);
      }
    }
  }
  const abort = new AbortController();
  const win = globalThis.window;
  if (win?.addEventListener) {
    const onGesture = () => {
      void unlock();
    };
    win.addEventListener("pointerdown", onGesture, { signal: abort.signal });
    win.addEventListener("keydown", onGesture, { signal: abort.signal });
  }
  return {
    get context() {
      return ctx;
    },
    get bgmGain() {
      return bgmGain;
    },
    get sfxGain() {
      return sfxGain;
    },
    unlock,
    async load(tracks) {
      if (disposed) return { loaded: [], failed: Object.keys(tracks) };
      const loaded = [];
      const failed = [];
      await Promise.all(
        Object.entries(tracks).map(([key, url]) => {
          registeredKeys.add(key);
          const task = (async () => {
            const bytes = await fetchBytes(url);
            if (!bytes || disposed) {
              failed.push(key);
              return;
            }
            if (ctx) {
              try {
                const buf = await ctx.decodeAudioData(bytes.slice(0));
                if (disposed) {
                  failed.push(key);
                  return;
                }
                decoded.set(key, buf);
                loaded.push(key);
                return;
              } catch {
                failed.push(key);
                return;
              }
            }
            rawBytes.set(key, bytes);
            loaded.push(key);
          })();
          const tracked = task.finally(() => {
            if (pendingLoads.get(key) === tracked) {
              pendingLoads.delete(key);
            }
          });
          pendingLoads.set(key, tracked);
          return tracked;
        })
      );
      return { loaded, failed };
    },
    playBgm,
    stopBgm,
    playSfx(keyOrUrl, opts = {}) {
      if (disposed || muted) return;
      const audioCtx = ensureContext();
      if (!audioCtx || audioCtx.state === "suspended" || !sfxGain) return;
      const minGap = opts.minGapMs ?? defaultSfxMinGapMs;
      const t = now();
      const prev = lastSfxAt.get(keyOrUrl);
      if (minGap > 0 && prev !== void 0 && t - prev < minGap) return;
      lastSfxAt.set(keyOrUrl, t);
      void resolveBuffer(keyOrUrl).then((buffer) => {
        if (disposed || muted || !buffer || !ctx || !sfxGain) return;
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        const baseRate = opts.rate ?? 1;
        const jitter = opts.jitter ?? 0;
        if (source.playbackRate) {
          source.playbackRate.value = jitter > 0 ? Math.max(0.25, baseRate + (Math.random() * 2 - 1) * jitter) : baseRate;
        }
        gain.gain.value = clamp01(opts.volume ?? 1);
        source.connect(gain);
        gain.connect(sfxGain);
        source.start();
      });
    },
    setMuted(next) {
      muteExplicitlySet = true;
      muted = Boolean(next);
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
    },
    toggleMute() {
      muteExplicitlySet = true;
      muted = !muted;
      syncGains();
      if (muteStorageKey) writeSavedMute(muteStorageKey, muted);
      return muted;
    },
    isMuted: () => muted,
    setBgmVolume(volume) {
      bgmVolume = clamp01(volume);
      syncGains();
    },
    setSfxVolume(volume) {
      sfxVolume = clamp01(volume);
      syncGains();
    },
    dispose() {
      disposed = true;
      stopBgm();
      abort.abort();
      const toClose = ctx;
      ctx = null;
      masterGain = null;
      bgmGain = null;
      sfxGain = null;
      void toClose?.close?.().catch(() => {
      });
    }
  };
}

// src/audio.ts
var ParkourAudio = class {
  mgr;
  loaded = false;
  bgmStarted = false;
  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.36,
      sfxVolume: 0.72,
      muteStorageKey: "kohaku_parkour_mute",
      defaultSfxMinGapMs: 45
    });
  }
  async init() {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: "assets/audio/bgm_parkour.mp3",
      jump: "assets/audio/sfx_jump.wav",
      doublejump: "assets/audio/sfx_doublejump.wav",
      trick: "assets/audio/sfx_trick.wav",
      trickLand: "assets/audio/sfx_trick_land.wav",
      jumppad: "assets/audio/sfx_jumppad.wav",
      boost: "assets/audio/sfx_boost.wav",
      wallkick: "assets/audio/sfx_wallkick.wav",
      wallrun: "assets/audio/sfx_wallrun.wav",
      slide: "assets/audio/sfx_slide.wav",
      land: "assets/audio/sfx_land.wav",
      step: "assets/audio/sfx_step.wav",
      countdown: "assets/audio/sfx_countdown.wav",
      go: "assets/audio/sfx_go.wav",
      checkpoint: "assets/audio/sfx_checkpoint.wav",
      fall: "assets/audio/sfx_fall.wav",
      goal: "assets/audio/sfx_goal.wav"
    });
  }
  unlockAndStartBgm() {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm("bgm", { loop: true, volume: 0.36, fadeMs: 400 });
    }
  }
  play(key, opts) {
    this.mgr.playSfx(key, opts);
  }
  playHeartCelebration() {
    this.mgr.playSfx("checkpoint", { volume: 0.92, rate: 1.15 });
    this.mgr.playSfx("trickLand", { volume: 0.95, rate: 1.35 });
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || this.mgr.isMuted()) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? "triangle" : "sine";
      const t0 = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(1e-4, t0);
      gain.gain.linearRampToValueAtTime(0.24, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(1e-4, t0 + 0.58);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.6);
    });
  }
  toggleMute() {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }
  isMuted() {
    return this.mgr.isMuted();
  }
  dispose() {
    this.mgr.dispose();
  }
};

// src/input.ts
var ParkourInput = class {
  keys = /* @__PURE__ */ new Set();
  jumpEdge = false;
  slideEdge = false;
  restartEdge = false;
  // Touch state (multi-touch independent pointer IDs)
  stickPointerId = null;
  stickCenterX = 0;
  stickCenterY = 0;
  stickX = 0;
  stickY = 0;
  stickMaxRadius = 42;
  jumpPointerId = null;
  slidePointerId = null;
  touchJumpHeld = false;
  touchSlideHeld = false;
  prevGamepadJump = false;
  prevGamepadSlide = false;
  usingTouch = false;
  touchContainer = null;
  stickZone = null;
  stickNub = null;
  btnJump = null;
  btnSlide = null;
  onKeyDownBound;
  onKeyUpBound;
  onBlurBound;
  constructor() {
    this.usingTouch = typeof window !== "undefined" && (window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window);
    this.onKeyDownBound = this.onKeyDown.bind(this);
    this.onKeyUpBound = this.onKeyUp.bind(this);
    this.onBlurBound = this.onBlur.bind(this);
    window.addEventListener("keydown", this.onKeyDownBound);
    window.addEventListener("keyup", this.onKeyUpBound);
    window.addEventListener("blur", this.onBlurBound);
    this.bindTouchDom();
  }
  bindTouchDom() {
    this.touchContainer = document.getElementById("touch-controls");
    this.stickZone = document.getElementById("stick-zone");
    this.stickNub = document.getElementById("stick-nub");
    this.btnJump = document.getElementById("btn-jump");
    this.btnSlide = document.getElementById("btn-slide");
    if (this.stickZone) {
      this.stickZone.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        if (this.stickPointerId !== null) return;
        this.usingTouch = true;
        this.stickPointerId = e.pointerId;
        this.stickZone?.setPointerCapture(e.pointerId);
        const rect = this.stickZone.getBoundingClientRect();
        this.stickCenterX = rect.left + rect.width * 0.5;
        this.stickCenterY = rect.top + rect.height * 0.5;
        this.updateStick(e.clientX, e.clientY);
      });
      this.stickZone.addEventListener("pointermove", (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        e.preventDefault();
        this.updateStick(e.clientX, e.clientY);
      });
      const endStick = (e) => {
        if (e.pointerId !== this.stickPointerId) return;
        this.stickPointerId = null;
        this.stickX = 0;
        this.stickY = 0;
        if (this.stickNub) this.stickNub.style.transform = "translate(0px, 0px)";
      };
      this.stickZone.addEventListener("pointerup", endStick);
      this.stickZone.addEventListener("pointercancel", endStick);
    }
    if (this.btnJump) {
      this.btnJump.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.usingTouch = true;
        this.jumpPointerId = e.pointerId;
        this.btnJump?.setPointerCapture(e.pointerId);
        this.touchJumpHeld = true;
        this.jumpEdge = true;
        this.btnJump?.classList.add("pressed");
      });
      const endJump = (e) => {
        if (e.pointerId !== this.jumpPointerId) return;
        this.jumpPointerId = null;
        this.touchJumpHeld = false;
        this.btnJump?.classList.remove("pressed");
      };
      this.btnJump.addEventListener("pointerup", endJump);
      this.btnJump.addEventListener("pointercancel", endJump);
    }
    if (this.btnSlide) {
      this.btnSlide.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.usingTouch = true;
        this.slidePointerId = e.pointerId;
        this.btnSlide?.setPointerCapture(e.pointerId);
        this.touchSlideHeld = true;
        this.slideEdge = true;
        this.btnSlide?.classList.add("pressed");
      });
      const endSlide = (e) => {
        if (e.pointerId !== this.slidePointerId) return;
        this.slidePointerId = null;
        this.touchSlideHeld = false;
        this.btnSlide?.classList.remove("pressed");
      };
      this.btnSlide.addEventListener("pointerup", endSlide);
      this.btnSlide.addEventListener("pointercancel", endSlide);
    }
  }
  updateStick(clientX, clientY) {
    const dx = clientX - this.stickCenterX;
    const dy = clientY - this.stickCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.stickMaxRadius);
    const ang = Math.atan2(dy, dx);
    const nx = dist > 4 ? Math.cos(ang) * clamped / this.stickMaxRadius : 0;
    const ny = dist > 4 ? Math.sin(ang) * clamped / this.stickMaxRadius : 0;
    this.stickX = nx;
    this.stickY = -ny;
    if (this.stickNub) {
      this.stickNub.style.transform = `translate(${(nx * this.stickMaxRadius).toFixed(1)}px, ${(ny * this.stickMaxRadius).toFixed(1)}px)`;
    }
  }
  setTouchControlsVisible(visible) {
    if (!this.touchContainer) return;
    if (visible && this.usingTouch) {
      this.touchContainer.classList.add("active");
    } else {
      this.touchContainer.classList.remove("active");
    }
  }
  onKeyDown(e) {
    const code = e.code;
    if (code === "Space" || code === "ArrowUp" || code === "ArrowDown" || code === "ArrowLeft" || code === "ArrowRight") {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      if (code === "Space") this.jumpEdge = true;
      if (code === "ShiftLeft" || code === "ShiftRight" || code === "KeyC" || code === "ControlLeft") {
        this.slideEdge = true;
      }
      if (code === "KeyR") this.restartEdge = true;
    }
    this.keys.add(code);
  }
  onKeyUp(e) {
    this.keys.delete(e.code);
  }
  onBlur() {
    this.keys.clear();
    this.stickPointerId = null;
    this.stickX = 0;
    this.stickY = 0;
    this.touchJumpHeld = false;
    this.touchSlideHeld = false;
    if (this.stickNub) this.stickNub.style.transform = "translate(0px, 0px)";
    this.btnJump?.classList.remove("pressed");
    this.btnSlide?.classList.remove("pressed");
  }
  poll() {
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) moveX -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) moveX += 1;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) moveY += 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) moveY -= 1;
    if (Math.hypot(this.stickX, this.stickY) > 0.05) {
      moveX = Math.max(-1, Math.min(1, this.stickX * 1.18));
      moveY = this.stickY;
    }
    let jumpHeld = this.keys.has("Space") || this.touchJumpHeld;
    let slideHeld = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") || this.keys.has("KeyC") || this.keys.has("ControlLeft") || this.touchSlideHeld;
    let jumpPressed = this.jumpEdge;
    let slidePressed = this.slideEdge;
    const restartPressed = this.restartEdge;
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
      usingTouch: this.usingTouch
    };
  }
  dispose() {
    window.removeEventListener("keydown", this.onKeyDownBound);
    window.removeEventListener("keyup", this.onKeyUpBound);
    window.removeEventListener("blur", this.onBlurBound);
  }
};

// src/player.ts
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
function makeToonGradient() {
  const data = new Uint8Array([
    155,
    155,
    155,
    255,
    225,
    225,
    225,
    255,
    255,
    255,
    255,
    255
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}
var KohakuCharacter = class {
  root = new THREE.Group();
  modelContainer = new THREE.Group();
  flipPivot = new THREE.Group();
  modelInner = new THREE.Group();
  dropShadow;
  landingRing;
  burstRing;
  burstRingMat;
  burstTimer = 0;
  rig = {};
  baseHipsY = 0.86;
  animPhase = 0;
  idleTime = 0;
  // Multi-segment spring physics for the vibrant orange high ponytail
  ptPitch = 0;
  ptPitchVel = 0;
  ptSway = 0;
  ptSwayVel = 0;
  ptMidPitch = 0;
  ptMidSway = 0;
  prevYaw = 0;
  landingRingMat;
  shadowMat;
  constructor(scene) {
    this.root.name = "KohakuPlayerRoot";
    this.modelContainer.rotation.y = Math.PI;
    this.flipPivot.position.set(0, 0.92, 0);
    this.modelInner.position.set(0, -0.92, 0);
    this.flipPivot.add(this.modelInner);
    this.modelContainer.add(this.flipPivot);
    this.root.add(this.modelContainer);
    scene.add(this.root);
    const shadowGeo = new THREE.PlaneGeometry(1.18, 1.18);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.52 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float d = length(vUv - 0.5) * 2.0;
          float alpha = (1.0 - smoothstep(0.12, 1.0, d)) * uOpacity;
          gl_FragColor = vec4(0.05, 0.08, 0.16, alpha);
        }
      `
    });
    this.dropShadow = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.dropShadow.renderOrder = 2;
    scene.add(this.dropShadow);
    const ringGeo = new THREE.RingGeometry(0.36, 0.54, 32);
    ringGeo.rotateX(-Math.PI / 2);
    this.landingRingMat = new THREE.MeshBasicMaterial({
      color: 61640,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.landingRing = new THREE.Mesh(ringGeo, this.landingRingMat);
    this.landingRing.renderOrder = 3;
    scene.add(this.landingRing);
    const burstGeo = new THREE.RingGeometry(0.28, 0.52, 28);
    burstGeo.rotateX(-Math.PI / 2);
    this.burstRingMat = new THREE.MeshBasicMaterial({
      color: 16769101,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.burstRing = new THREE.Mesh(burstGeo, this.burstRingMat);
    this.burstRing.visible = false;
    this.burstRing.renderOrder = 4;
    scene.add(this.burstRing);
  }
  triggerBurst(x, y, z, colorHex) {
    this.burstRing.position.set(x, y + 0.15, z);
    this.burstRing.scale.set(0.6, 1, 0.6);
    this.burstRingMat.color.setHex(colorHex);
    this.burstRingMat.opacity = 0.92;
    this.burstRing.visible = true;
    this.burstTimer = 0.34;
  }
  async load() {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync("assets/models/kohaku.glb");
    const model = gltf.scene;
    const gradientMap = makeToonGradient();
    model.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
        obj.receiveShadow = false;
        const oldMat = obj.material;
        if (oldMat && oldMat.isMeshStandardMaterial) {
          const baseColor = oldMat.color ? oldMat.color.clone() : new THREE.Color(16777215);
          if (oldMat.name === "Mat_Hair") baseColor.setHex(16736776);
          else if (oldMat.name === "Mat_HairBand") baseColor.setHex(16757791);
          else if (oldMat.name === "Mat_JacketOrange") baseColor.setHex(16738826);
          else if (oldMat.name === "Mat_JacketBlack") baseColor.setHex(1777708);
          else if (oldMat.name === "Mat_Shorts") baseColor.setHex(1580070);
          else if (oldMat.name === "Mat_Skin") baseColor.setHex(15906193);
          const toon = new THREE.MeshToonMaterial({
            color: baseColor,
            map: oldMat.map ?? null,
            gradientMap
          });
          if (toon.map) {
            toon.map.colorSpace = THREE.SRGBColorSpace;
          }
          obj.material = toon;
        }
      }
    });
    const box = new THREE.Box3().setFromObject(model);
    model.position.y -= box.min.y;
    this.modelInner.add(model);
    const find = (name) => model.getObjectByName(name);
    this.rig = {
      hips: find("Hips"),
      torso: find("Torso"),
      head: find("Head"),
      ptBase: find("PonytailBase"),
      ptMid: find("PonytailMid"),
      ptTip: find("PonytailTip"),
      shoulderL: find("ShoulderL"),
      elbowL: find("ElbowL"),
      shoulderR: find("ShoulderR"),
      elbowR: find("ElbowR"),
      hipL: find("HipL"),
      kneeL: find("KneeL"),
      footL: find("FootL"),
      hipR: find("HipR"),
      kneeR: find("KneeR"),
      footR: find("FootR")
    };
    if (this.rig.hips) {
      this.baseHipsY = this.rig.hips.position.y;
    }
  }
  update(p, dt) {
    this.root.position.set(p.x, p.y, p.z);
    this.root.rotation.y = p.facingYaw;
    const hSpeed = Math.hypot(p.vx, p.vz);
    const speedRatio = Math.max(0, Math.min(1.3, hSpeed / 13));
    let targetRoll = 0;
    if (p.wallRunning) {
      targetRoll = p.wallSide * 0.42;
    }
    this.modelContainer.rotation.z += (targetRoll - this.modelContainer.rotation.z) * Math.min(1, 14 * dt);
    if (p.airTrickActive) {
      const progress = Math.min(1, p.airTrickTimer / Math.max(0.01, p.airTrickDuration));
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      this.flipPivot.rotation.x = eased * Math.PI * 2;
    } else {
      this.flipPivot.rotation.x += (0 - this.flipPivot.rotation.x) * Math.min(1, 22 * dt);
      if (Math.abs(this.flipPivot.rotation.x) < 0.01) {
        this.flipPivot.rotation.x = 0;
      }
    }
    if (this.burstTimer > 0) {
      this.burstTimer = Math.max(0, this.burstTimer - dt);
      const t = 1 - this.burstTimer / 0.34;
      const sc = 0.6 + t * 2.1;
      this.burstRing.scale.set(sc, 1, sc);
      this.burstRingMat.opacity = Math.max(0, (1 - t) * 0.88);
      if (this.burstTimer <= 0) {
        this.burstRing.visible = false;
      }
    }
    const lerp = Math.min(1, 18 * dt);
    const setRot = (obj, x, y = 0, z = 0) => {
      if (!obj) return;
      obj.rotation.x += (x - obj.rotation.x) * lerp;
      obj.rotation.y += (y - obj.rotation.y) * lerp;
      obj.rotation.z += (z - obj.rotation.z) * lerp;
    };
    let hipsY = this.baseHipsY;
    let hipsPitch = 0;
    let hipsYaw = 0;
    let torsoPitch = 0;
    let torsoYaw = 0;
    let headPitch = 0;
    let hipLX = 0, kneeLX = 0.04, footLX = 0;
    let hipRX = 0, kneeRX = 0.04, footRX = 0;
    let shLX = 0, shLZ = 0.1, elLX = -0.14;
    let shRX = 0, shRZ = -0.1, elRX = -0.14;
    if (p.action === "run") {
      const strideFreq = 3.2 + Math.min(hSpeed, 17) * 0.94;
      this.animPhase += dt * strideFreq;
      const amp = Math.min(1.15, 0.28 + speedRatio * 0.82);
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      hipsY = this.baseHipsY + Math.abs(c) * 0.065 * amp - 0.03 * amp;
      torsoPitch = 0.19 * speedRatio;
      hipsYaw = s * 0.1 * amp;
      torsoYaw = -s * 0.16 * amp;
      headPitch = -torsoPitch * 0.72;
      hipLX = -s * 0.88 * amp;
      const leftRecovery = Math.max(0, -c);
      const leftFrontLift = Math.max(0, s);
      kneeLX = 0.18 + leftRecovery * 1.05 * amp + leftFrontLift * 0.42 * amp;
      footLX = -hipLX * 0.25 - kneeLX * 0.18;
      hipRX = s * 0.88 * amp;
      const rightRecovery = Math.max(0, c);
      const rightFrontLift = Math.max(0, -s);
      kneeRX = 0.18 + rightRecovery * 1.05 * amp + rightFrontLift * 0.42 * amp;
      footRX = -hipRX * 0.25 - kneeRX * 0.18;
      shLX = s * 0.82 * amp;
      elLX = -0.82 * amp - Math.max(0, -s) * 0.52 * amp;
      shLZ = 0.11;
      shRX = -s * 0.82 * amp;
      elRX = -0.82 * amp - Math.max(0, s) * 0.52 * amp;
      shRZ = -0.11;
    } else if (p.action === "trick") {
      hipsY = this.baseHipsY + 0.04;
      torsoPitch = 0.38;
      headPitch = 0.22;
      hipLX = -1.35;
      kneeLX = 1.75;
      footLX = 0.35;
      hipRX = -1.25;
      kneeRX = 1.7;
      footRX = 0.35;
      shLX = -0.95;
      shLZ = 0.28;
      elLX = -1.15;
      shRX = -0.95;
      shRZ = -0.28;
      elRX = -1.15;
    } else if (p.action === "doublejump") {
      hipsY = this.baseHipsY + 0.05;
      torsoPitch = 0.1;
      headPitch = -0.1;
      hipLX = -1.05;
      kneeLX = 1.35;
      footLX = 0.2;
      hipRX = 0.38;
      kneeRX = 0.72;
      footRX = 0.25;
      shLX = -1.45;
      shLZ = 0.26;
      elLX = -0.68;
      shRX = -1.15;
      shRZ = -0.26;
      elRX = -0.82;
    } else if (p.action === "jump" || p.action === "wallkick") {
      hipsY = this.baseHipsY + 0.04;
      torsoPitch = 0.14;
      headPitch = -0.08;
      hipLX = -0.92;
      kneeLX = 1.18;
      footLX = 0.18;
      hipRX = 0.48;
      kneeRX = 0.68;
      footRX = 0.22;
      shRX = -1.12;
      elRX = -0.78;
      shRZ = -0.22;
      shLX = 0.55;
      elLX = -0.85;
      shLZ = 0.26;
    } else if (p.action === "fall") {
      hipsY = this.baseHipsY;
      torsoPitch = 0.1;
      headPitch = 0.08;
      hipLX = -0.45;
      kneeLX = 0.72;
      footLX = 0.12;
      hipRX = 0.22;
      kneeRX = 0.48;
      footRX = 0.15;
      shLX = -0.52;
      shLZ = 0.58;
      elLX = -0.48;
      shRX = -0.42;
      shRZ = -0.58;
      elRX = -0.48;
    } else if (p.action === "wallrun") {
      this.animPhase += dt * 16;
      const s = Math.sin(this.animPhase);
      const c = Math.cos(this.animPhase);
      hipsY = this.baseHipsY;
      torsoPitch = 0.24;
      headPitch = -0.14;
      hipLX = -s * 0.8;
      kneeLX = 0.28 + Math.max(0, -c) * 0.92;
      hipRX = s * 0.8;
      kneeRX = 0.28 + Math.max(0, c) * 0.92;
      shLX = s * 0.72;
      shLZ = 0.36;
      elLX = -0.92;
      shRX = -s * 0.72;
      shRZ = -0.36;
      elRX = -0.92;
    } else if (p.action === "slide") {
      hipsY = 0.34;
      hipsPitch = -0.96;
      torsoPitch = 0.14;
      headPitch = 0.62;
      hipRX = -1.08;
      kneeRX = 0.16;
      footRX = 0.28;
      hipLX = -0.58;
      kneeLX = 1.48;
      footLX = 0.2;
      shLX = 0.42;
      shLZ = 0.68;
      elLX = -0.38;
      shRX = -0.52;
      shRZ = -0.48;
      elRX = -0.48;
    } else if (p.action === "land") {
      hipsY = this.baseHipsY - 0.16;
      torsoPitch = 0.28;
      headPitch = -0.18;
      hipLX = -0.54;
      kneeLX = 0.98;
      footLX = -0.22;
      hipRX = -0.46;
      kneeRX = 0.9;
      footRX = -0.2;
      shLX = 0.36;
      shLZ = 0.34;
      elLX = -0.62;
      shRX = 0.36;
      shRZ = -0.34;
      elRX = -0.62;
    } else if (p.action === "goal") {
      this.animPhase += dt * 7.5;
      const bounce = Math.abs(Math.sin(this.animPhase));
      hipsY = this.baseHipsY + bounce * 0.15;
      torsoPitch = -0.06;
      headPitch = -0.06;
      hipLX = -bounce * 0.16;
      kneeLX = bounce * 0.36;
      hipRX = bounce * 0.12;
      kneeRX = bounce * 0.32;
      shRX = -2.62 + Math.sin(this.animPhase * 2) * 0.16;
      shRZ = -0.22;
      elRX = -0.38;
      shLX = -0.45;
      shLZ = 0.35;
      elLX = -0.82;
    } else {
      this.idleTime += dt * 2.8;
      const b = Math.sin(this.idleTime);
      hipsY = this.baseHipsY + b * 0.01;
      torsoPitch = 0.015;
      headPitch = 0;
      hipLX = 0;
      kneeLX = 0.04;
      footLX = 0;
      hipRX = 0;
      kneeRX = 0.04;
      footRX = 0;
      shLX = b * 0.025;
      shLZ = 0.09;
      elLX = -0.15;
      shRX = -b * 0.025;
      shRZ = -0.09;
      elRX = -0.15;
    }
    if (this.rig.hips) {
      this.rig.hips.position.y += (hipsY - this.rig.hips.position.y) * lerp;
    }
    setRot(this.rig.hips, hipsPitch, hipsYaw, 0);
    setRot(this.rig.torso, torsoPitch, torsoYaw, 0);
    setRot(this.rig.head, headPitch, 0, 0);
    setRot(this.rig.hipL, hipLX, 0, 0);
    setRot(this.rig.kneeL, kneeLX, 0, 0);
    setRot(this.rig.footL, footLX, 0, 0);
    setRot(this.rig.hipR, hipRX, 0, 0);
    setRot(this.rig.kneeR, kneeRX, 0, 0);
    setRot(this.rig.footR, footRX, 0, 0);
    setRot(this.rig.shoulderL, shLX, 0, shLZ);
    setRot(this.rig.elbowL, elLX, 0, 0);
    setRot(this.rig.shoulderR, shRX, 0, shRZ);
    setRot(this.rig.elbowR, elRX, 0, 0);
    let yawDelta = p.facingYaw - this.prevYaw;
    while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
    while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
    this.prevYaw = p.facingYaw;
    const runBounce = p.action === "run" ? Math.sin(this.animPhase * 2 - 0.5) * 0.24 * speedRatio : Math.sin(this.idleTime * 1.4) * 0.04;
    const trickWhip = p.airTrickActive ? 0.65 : 0;
    const targetPitch = Math.min(0.95, hSpeed * 0.065) + Math.max(-0.45, Math.min(0.75, -p.vy * 0.05)) + runBounce + trickWhip;
    const targetSway = Math.max(
      -0.75,
      Math.min(
        0.75,
        -yawDelta * 9 + (p.action === "run" ? Math.sin(this.animPhase - 0.4) * 0.24 * speedRatio : Math.cos(this.idleTime) * 0.04)
      )
    );
    const stiffness = 92;
    const damping = 8.8;
    this.ptPitchVel += ((targetPitch - this.ptPitch) * stiffness - this.ptPitchVel * damping) * dt;
    this.ptPitch += this.ptPitchVel * dt;
    this.ptSwayVel += ((targetSway - this.ptSway) * stiffness - this.ptSwayVel * damping) * dt;
    this.ptSway += this.ptSwayVel * dt;
    const lagLerp = Math.min(1, 11 * dt);
    this.ptMidPitch += (this.ptPitch - this.ptMidPitch) * lagLerp;
    this.ptMidSway += (this.ptSway - this.ptMidSway) * lagLerp;
    if (this.rig.ptBase) {
      this.rig.ptBase.rotation.x = this.ptPitch * 0.58;
      this.rig.ptBase.rotation.z = this.ptSway * 0.6;
    }
    if (this.rig.ptMid) {
      this.rig.ptMid.rotation.x = this.ptMidPitch * 0.52;
      this.rig.ptMid.rotation.z = this.ptMidSway * 0.58;
    }
    if (this.rig.ptTip) {
      this.rig.ptTip.rotation.x = this.ptMidPitch * 0.46;
      this.rig.ptTip.rotation.z = this.ptMidSway * 0.52;
    }
    if (p.groundBelowY !== null) {
      const heightAbove = Math.max(0, p.y - p.groundBelowY);
      this.dropShadow.visible = true;
      this.dropShadow.position.set(p.x, p.groundBelowY + 0.03, p.z);
      const sScale = Math.max(0.42, 1 - heightAbove * 0.055);
      this.dropShadow.scale.set(sScale, 1, sScale);
      this.shadowMat.uniforms.uOpacity.value = Math.max(0.14, 0.54 - heightAbove * 0.035);
      if (!p.grounded && heightAbove > 0.15) {
        this.landingRing.visible = true;
        this.landingRing.position.set(p.x, p.groundBelowY + 0.045, p.z);
        const rScale = 0.85 + Math.min(1.15, heightAbove * 0.12);
        this.landingRing.scale.set(rScale, 1, rScale);
        this.landingRingMat.color.setHex(p.airTrickPendingLanding ? 16766720 : 61640);
        this.landingRingMat.opacity = Math.min(0.9, 0.35 + heightAbove * 0.08);
      } else {
        this.landingRing.visible = false;
      }
    } else {
      this.dropShadow.visible = false;
      this.landingRing.visible = false;
    }
  }
};

// src/camera.ts
import * as THREE2 from "three";
function segmentIntersectsAABB(p0x, p0y, p0z, p1x, p1y, p1z, minX, minY, minZ, maxX, maxY, maxZ) {
  const dx = p1x - p0x;
  const dy = p1y - p0y;
  const dz = p1z - p0z;
  let tMin = 0;
  let tMax = 1;
  if (Math.abs(dx) < 1e-6) {
    if (p0x < minX || p0x > maxX) return null;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - p0x) * invD;
    let t2 = (maxX - p0x) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  if (Math.abs(dy) < 1e-6) {
    if (p0y < minY || p0y > maxY) return null;
  } else {
    const invD = 1 / dy;
    let t1 = (minY - p0y) * invD;
    let t2 = (maxY - p0y) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  if (Math.abs(dz) < 1e-6) {
    if (p0z < minZ || p0z > maxZ) return null;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - p0z) * invD;
    let t2 = (maxZ - p0z) * invD;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }
  return tMin >= 0 && tMin <= 1 ? tMin : null;
}
var ParkourCamera = class {
  constructor(camera) {
    this.camera = camera;
  }
  camera;
  /** Always 0 (-Z forward) during straight-line 5-layer gameplay! */
  yaw = 0;
  currentPos = new THREE2.Vector3(0, 11.2, 8.6);
  currentLook = new THREE2.Vector3(0, 12.2, -14);
  roll = 0;
  goalOrbitAngle = 0;
  safeDistFactor = 1;
  snapToPlayer(p) {
    this.yaw = 0;
    this.roll = 0;
    this.goalOrbitAngle = 0;
    this.safeDistFactor = 1;
    const isPortrait = this.camera.aspect < 0.85;
    const dist = isPortrait ? 9.6 : 8.4;
    const height = isPortrait ? 3.8 : 3.2;
    this.currentPos.set(p.x * 0.92, p.y + height, p.z + dist);
    this.currentLook.set(
      p.x * 0.88,
      p.y + (p.currentSection <= 2 ? 4.2 : 2.6),
      p.z - 12
    );
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
  /**
   * Pull camera slightly forward only for solid tall walls; floor slabs between camera & player
   * are smoothly faded transparent by updateFloorOcclusion().
   */
  computeWallCollisionFactor(pivotX, pivotY, pivotZ, camX, camY, camZ, course) {
    let bestT = 1;
    const pad = 0.45;
    for (const wall of course.wallPanels) {
      const minX = wall.cx - wall.w * 0.5 - pad;
      const maxX = wall.cx + wall.w * 0.5 + pad;
      const minY = wall.cy - wall.h * 0.5 - pad;
      const maxY = wall.cy + wall.h * 0.5 + pad;
      const minZ = wall.cz - wall.d * 0.5 - pad;
      const maxZ = wall.cz + wall.d * 0.5 + pad;
      const hit = segmentIntersectsAABB(
        pivotX,
        pivotY,
        pivotZ,
        camX,
        camY,
        camZ,
        minX,
        minY,
        minZ,
        maxX,
        maxY,
        maxZ
      );
      if (hit !== null && hit > 0.04 && hit < bestT) {
        bestT = hit;
      }
    }
    return Math.max(0.42, bestT < 1 ? bestT - 0.1 : 1);
  }
  /**
   * Smoothly fade any floor deck, ramp, ledge, or wall panel that sits between the camera and Kohaku
   * so the player's sightline is never blocked across the 5 layers or floating ┗/┛/│ walls!
   */
  updateFloorOcclusion(p, occluders, dt) {
    const camX = this.camera.position.x;
    const camY = this.camera.position.y;
    const camZ = this.camera.position.z;
    const targetX = p.x;
    const targetY = p.y + 1.15;
    const targetZ = p.z;
    const fadeLerp = Math.min(1, 14 * dt);
    const pad = 0.58;
    for (const occ of occluders) {
      if (occ.slideRef) {
        occ.minX = occ.slideRef.currentX - occ.slideRef.w * 0.5;
        occ.maxX = occ.slideRef.currentX + occ.slideRef.w * 0.5;
        occ.minZ = occ.slideRef.currentZ - occ.slideRef.d * 0.5;
        occ.maxZ = occ.slideRef.currentZ + occ.slideRef.d * 0.5;
      }
      const standingOnThisFloor = !occ.isWall && p.grounded && Math.abs(p.y - occ.maxY) < 0.45 && camY >= occ.maxY - 0.15;
      let occluded = false;
      if (!standingOnThisFloor) {
        const hit = segmentIntersectsAABB(
          camX,
          camY,
          camZ,
          targetX,
          targetY,
          targetZ,
          occ.minX - pad,
          occ.minY - 0.3,
          occ.minZ - pad,
          occ.maxX + pad,
          occ.maxY + 0.25,
          occ.maxZ + pad
        );
        if (hit !== null && hit >= 0 && hit < 0.97) {
          occluded = true;
        }
      }
      const targetOpacity = occluded ? occ.isWall ? 0.18 : 0.2 : 1;
      if (Math.abs(occ.currentOpacity - targetOpacity) > 5e-3) {
        occ.currentOpacity += (targetOpacity - occ.currentOpacity) * fadeLerp;
        if (Math.abs(occ.currentOpacity - targetOpacity) < 0.01) {
          occ.currentOpacity = targetOpacity;
        }
        const writeDepth = occ.currentOpacity > 0.85;
        for (const mat of occ.materials) {
          mat.opacity = occ.currentOpacity;
          mat.depthWrite = writeDepth;
        }
      }
    }
  }
  update(p, course, dt) {
    if (p.goalTier !== null) {
      this.goalOrbitAngle += dt * 0.48;
      const angle = Math.PI + Math.sin(this.goalOrbitAngle) * 0.42;
      const dist = 4.4;
      const desiredPos2 = new THREE2.Vector3(
        p.x + Math.sin(angle) * dist,
        p.y + 2,
        p.z + Math.cos(angle) * dist
      );
      const desiredLook2 = new THREE2.Vector3(p.x, p.y + 1.25, p.z);
      const k = Math.min(1, 5.5 * dt);
      this.currentPos.lerp(desiredPos2, k);
      this.currentLook.lerp(desiredLook2, k);
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      this.camera.fov += (56 - this.camera.fov) * Math.min(1, 5 * dt);
      this.camera.updateProjectionMatrix();
      return;
    }
    this.yaw = 0;
    const isPortrait = this.camera.aspect < 0.85;
    const hr = course.heartRing;
    const distToHeart = p.z - hr.z;
    const isSkyHigh = p.y > 36.5;
    const approachingHeart = distToHeart > -6 && distToHeart < 135 && p.y >= 31;
    const skyBackBoost = isSkyHigh ? Math.min(3.2, (p.y - 36.5) * 0.14) : 0;
    const baseDist = (isPortrait ? 10.2 : 8.8) + (p.sliding ? 0.35 : 0) + skyBackBoost;
    const baseHeight = (isPortrait ? 4 : 3.35) - (p.sliding ? 0.3 : 0) + (isSkyHigh ? 0.65 : 0);
    this.safeDistFactor = 1;
    const desiredPos = new THREE2.Vector3(
      p.x * 0.92,
      p.y + baseHeight,
      p.z + baseDist
    );
    const lookUpBias = p.currentSection === 1 ? 4 : p.currentSection === 2 ? 3.3 : p.currentSection === 3 ? 2.7 : p.currentSection === 4 ? 2.2 : 2.3;
    const climbBoost = Math.max(-1.2, Math.min(2.2, p.vy * 0.08));
    let lookX = p.x * 0.88;
    let lookY = p.y + (p.sliding ? 1.5 : lookUpBias) + climbBoost;
    let lookZ = p.z - 14;
    if (approachingHeart) {
      const heartBlend = distToHeart > 0 && distToHeart < 65 && p.y > 41 ? 0.58 : distToHeart > 0 && distToHeart < 120 ? 0.28 : 0;
      if (heartBlend > 0) {
        lookX = THREE2.MathUtils.lerp(lookX, hr.x, heartBlend * 0.5);
        lookY = THREE2.MathUtils.lerp(lookY, hr.y - 1.5, heartBlend);
        lookZ = THREE2.MathUtils.lerp(lookZ, Math.min(p.z - 14, hr.z), heartBlend * 0.45);
      }
    }
    const desiredLook = new THREE2.Vector3(lookX, lookY, lookZ);
    const posLerp = Math.min(1, 14 * dt);
    const lookLerp = Math.min(1, 15 * dt);
    this.currentPos.lerp(desiredPos, posLerp);
    this.currentLook.lerp(desiredLook, lookLerp);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    const targetRoll = p.wallRunning ? -p.wallSide * 0.08 : 0;
    this.roll += (targetRoll - this.roll) * Math.min(1, 8 * dt);
    if (Math.abs(this.roll) > 1e-3) {
      this.camera.rotateZ(this.roll);
    }
    const hSpeed = Math.hypot(p.vx, p.vz);
    const baseFov = isPortrait ? 73 : 67;
    const skyFov = isSkyHigh ? Math.min(6, (p.y - 36.5) * 0.24) : 0;
    const targetFov = baseFov + skyFov + (p.boostTimer > 0 ? 7.5 : p.wallRunning ? 4.5 : p.sliding ? 4 : hSpeed > 14 ? 3.5 : 0);
    if (Math.abs(targetFov - this.camera.fov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, 6 * dt);
      this.camera.updateProjectionMatrix();
    }
  }
};

// src/world.ts
import * as THREE3 from "three";
function createRoundedSlabGeometry(w, h, d, cornerRadius = 1.2) {
  const r = Math.min(cornerRadius, w * 0.42, d * 0.42);
  const hw = w * 0.5;
  const hd = d * 0.5;
  const shape = new THREE3.Shape();
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const bevel = Math.min(0.14, h * 0.22);
  const geo = new THREE3.ExtrudeGeometry(shape, {
    depth: Math.max(0.08, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6
  });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, -bevel, 0);
  return geo;
}
function createAltitudeSignTexture(label, isGoal) {
  const canvas = document.createElement("canvas");
  canvas.width = 360;
  canvas.height = 104;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = isGoal ? "#2b1a00" : "rgba(10, 32, 56, 0.92)";
  ctx.beginPath();
  ctx.roundRect(6, 6, 348, 92, 24);
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = isGoal ? "#ffe04d" : "#18d8d8";
  ctx.stroke();
  ctx.fillStyle = isGoal ? "#fff078" : "#ffffff";
  ctx.font = '900 34px "ChakraPetch", "Hiragino Kaku Gothic ProN", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 180, 54);
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function createSpinBarTexture(primaryHex, stripeHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = stripeHex;
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 26, 0);
    ctx.lineTo(x + 54, 64);
    ctx.lineTo(x + 28, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(3.5, 1);
  tex.needsUpdate = true;
  return tex;
}
function createBoostRampTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0e7fa8";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#ffdf4d";
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(128, y + 6);
    ctx.lineTo(228, y + 48);
    ctx.lineTo(200, y + 62);
    ctx.lineTo(128, y + 28);
    ctx.lineTo(56, y + 62);
    ctx.lineTo(28, y + 48);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 14, 256);
  ctx.fillRect(242, 0, 14, 256);
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(1, 3.5);
  tex.needsUpdate = true;
  return tex;
}
function createCheckerTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const sq = 32;
  for (let y = 0; y < 2; y++) {
    for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#ffffff" : "#1a2438";
      ctx.fillRect(x * sq, y * sq, sq, sq);
    }
  }
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.wrapS = THREE3.RepeatWrapping;
  tex.wrapT = THREE3.RepeatWrapping;
  tex.repeat.set(4, 1);
  tex.needsUpdate = true;
  return tex;
}
function createDiscTexture(primaryHex, accentHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const cx = 128;
  const cy = 128;
  const r = 124;
  const slices = 8;
  for (let i = 0; i < slices; i++) {
    const a0 = i / slices * Math.PI * 2;
    const a1 = (i + 1) / slices * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 === 0 ? primaryHex : accentHex;
    ctx.fill();
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE3.CanvasTexture(canvas);
  tex.colorSpace = THREE3.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
function buildPortTownWorld(scene, course) {
  const textures = [];
  const texLoader = new THREE3.TextureLoader();
  const roofTex = texLoader.load("assets/textures/rooftop_tile.png");
  roofTex.colorSpace = THREE3.SRGBColorSpace;
  roofTex.wrapS = THREE3.RepeatWrapping;
  roofTex.wrapT = THREE3.RepeatWrapping;
  textures.push(roofTex);
  const wallTex = texLoader.load("assets/textures/wallrun_panel.png");
  wallTex.colorSpace = THREE3.SRGBColorSpace;
  wallTex.wrapS = THREE3.RepeatWrapping;
  wallTex.wrapT = THREE3.RepeatWrapping;
  textures.push(wallTex);
  const lowBarTex = createSpinBarTexture("#ff7b14", "#ffffff");
  const highBarTex = createSpinBarTexture("#00b8c4", "#ffffff");
  const rampTex = createBoostRampTexture();
  const checkerTex = createCheckerTexture();
  textures.push(lowBarTex, highBarTex, rampTex, checkerTex);
  const floorOccluders = [];
  const skyGeo = new THREE3.SphereGeometry(920, 28, 18);
  const skyMat = new THREE3.ShaderMaterial({
    side: THREE3.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE3.Color("#0c5ce6") },
      uMid: { value: new THREE3.Color("#47b2ff") },
      uHorizon: { value: new THREE3.Color("#ccf2ff") },
      uGround: { value: new THREE3.Color("#5cb8f5") }
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 col;
        if (h >= 0.0) {
          vec3 low = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
          col = mix(low, uZenith, smoothstep(0.22, 0.85, h));
        } else {
          col = mix(uHorizon, uGround, smoothstep(0.0, 0.35, -h));
        }
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const skyDome = new THREE3.Mesh(skyGeo, skyMat);
  skyDome.position.set(0, 28, -240);
  scene.add(skyDome);
  const cloudsGroup = new THREE3.Group();
  const cloudMat = new THREE3.MeshLambertMaterial({
    color: 16777215,
    emissive: 14676735,
    emissiveIntensity: 0.28
  });
  const cloudSphere = new THREE3.SphereGeometry(1, 10, 8);
  const cloudSpecs = [
    [-115, 72, -20, 15],
    [120, 76, -55, 16],
    [-130, 82, -110, 18],
    [132, 78, -145, 17],
    [-115, 86, -210, 19],
    [125, 88, -245, 20],
    [-120, 92, -310, 21],
    [125, 94, -355, 22],
    [-110, 96, -420, 22],
    [115, 98, -460, 23],
    [-75, 102, -540, 24],
    [80, 104, -565, 24],
    [0, 110, -610, 28],
    [-145, 68, 40, 15],
    [145, 72, 35, 16]
  ];
  for (const [cx, cy, cz, s] of cloudSpecs) {
    const cg = new THREE3.Group();
    cg.position.set(cx, cy, cz);
    const puffs = [
      [0, 0, 0, s],
      [-s * 0.78, -s * 0.16, 0.1 * s, s * 0.74],
      [s * 0.82, -s * 0.18, -0.1 * s, s * 0.72],
      [s * 0.25, s * 0.35, 0.2 * s, s * 0.65],
      [-s * 0.32, s * 0.26, -0.15 * s, s * 0.58]
    ];
    for (const [px, py, pz, r] of puffs) {
      const m = new THREE3.Mesh(cloudSphere, cloudMat);
      m.position.set(px, py, pz);
      m.scale.set(r * 1.15, r * 0.78, r * 0.9);
      cg.add(m);
    }
    cloudsGroup.add(cg);
  }
  scene.add(cloudsGroup);
  const oceanUniforms = { uTime: { value: 0 } };
  const oceanGeo = new THREE3.PlaneGeometry(2400, 2400, 1, 1);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE3.ShaderMaterial({
    uniforms: {
      uTime: oceanUniforms.uTime,
      uDeep: { value: new THREE3.Color("#0c6bd6") },
      uShallow: { value: new THREE3.Color("#19b8e8") },
      uFoam: { value: new THREE3.Color("#e8fbff") }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz * 0.045;
        float w1 = sin(p.x * 1.8 + uTime * 1.3 + sin(p.y * 1.2));
        float w2 = cos(p.y * 2.3 - uTime * 1.1 + cos(p.x * 1.5));
        float wave = (w1 + w2) * 0.5;
        float dist = clamp(length(vWorldPos.xz - vec2(0.0, -240.0)) / 780.0, 0.0, 1.0);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.08, 0.85, dist));
        float sparkle = smoothstep(0.74, 0.96, wave);
        col = mix(col, uFoam, sparkle * 0.42);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const ocean = new THREE3.Mesh(oceanGeo, oceanMat);
  ocean.position.set(0, -16, -240);
  scene.add(ocean);
  const goalBeacons = [];
  for (const plat of course.platforms) {
    const slabH = plat.deckThickness ?? 1;
    const group = new THREE3.Group();
    const occluderMats = [];
    const topTex = roofTex.clone();
    topTex.needsUpdate = true;
    topTex.repeat.set(Math.max(1, plat.w / 3.8), Math.max(1, plat.d / 3.8));
    let topTint = 16775403;
    if (plat.isGoldenLedge) topTint = 16771189;
    else if (plat.section === 2) topTint = 15269116;
    else if (plat.section === 3) topTint = 16774619;
    else if (plat.section === 4) topTint = 15007733;
    else if (plat.section === 5) topTint = 16773826;
    const topMat = new THREE3.MeshLambertMaterial({
      map: topTex,
      color: topTint,
      emissive: plat.isGoldenLedge ? 16757504 : 0,
      emissiveIntensity: plat.isGoldenLedge ? 0.48 : 0,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    occluderMats.push(topMat);
    const topDeckGeo = createRoundedSlabGeometry(plat.w, 0.34, plat.d, Math.min(1.6, plat.w * 0.2));
    const topDeck = new THREE3.Mesh(topDeckGeo, topMat);
    topDeck.position.set(plat.cx, plat.topY, plat.cz);
    topDeck.receiveShadow = true;
    topDeck.castShadow = false;
    group.add(topDeck);
    const bodyMat = new THREE3.MeshLambertMaterial({
      color: plat.facadeColor,
      emissive: plat.isGoldenLedge ? 16750592 : 0,
      emissiveIntensity: plat.isGoldenLedge ? 0.38 : 0,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    occluderMats.push(bodyMat);
    const bodyGeo = createRoundedSlabGeometry(
      plat.w - 0.14,
      Math.max(0.35, slabH - 0.25),
      plat.d - 0.14,
      Math.min(1.5, plat.w * 0.19)
    );
    const body = new THREE3.Mesh(bodyGeo, bodyMat);
    body.position.set(plat.cx, plat.topY - 0.28, plat.cz);
    body.receiveShadow = true;
    body.castShadow = plat.section > 1;
    group.add(body);
    if (plat.trimColor) {
      const trimMat = new THREE3.MeshLambertMaterial({
        color: plat.trimColor,
        emissive: plat.isGoldenLedge ? 16769126 : 0,
        emissiveIntensity: plat.isGoldenLedge ? 0.52 : 0,
        transparent: true,
        opacity: 1,
        depthWrite: true
      });
      occluderMats.push(trimMat);
      const trimGeo = createRoundedSlabGeometry(
        plat.w + 0.26,
        0.24,
        plat.d + 0.26,
        Math.min(1.7, plat.w * 0.21)
      );
      const trim = new THREE3.Mesh(trimGeo, trimMat);
      trim.position.set(plat.cx, plat.topY - 0.18, plat.cz);
      group.add(trim);
    }
    scene.add(group);
    floorOccluders.push({
      id: plat.id,
      section: plat.section,
      minX: plat.cx - plat.w * 0.5,
      maxX: plat.cx + plat.w * 0.5,
      minY: plat.topY - slabH - 0.15,
      maxY: plat.topY + 0.1,
      minZ: plat.cz - plat.d * 0.5,
      maxZ: plat.cz + plat.d * 0.5,
      materials: occluderMats,
      currentOpacity: 1
    });
  }
  const colMat = new THREE3.MeshLambertMaterial({ color: 16777215 });
  const ringColors = [16751150, 1496276, 16756280, 2148759, 16765243];
  const ringMats = ringColors.map(
    (c) => new THREE3.MeshLambertMaterial({
      color: c,
      emissive: c,
      emissiveIntensity: 0.3
    })
  );
  for (let z = -20; z >= -460; z -= 55) {
    for (const cx of [-23.7, 23.7]) {
      const col = new THREE3.Mesh(new THREE3.CylinderGeometry(0.36, 0.45, 32, 12), colMat);
      col.position.set(cx, 21, z);
      scene.add(col);
      course.floorHeights.forEach((fy, idx) => {
        const band = new THREE3.Mesh(
          new THREE3.TorusGeometry(0.56, 0.12, 8, 16),
          ringMats[idx % ringMats.length]
        );
        band.rotation.x = Math.PI / 2;
        band.position.set(cx, fy, z);
        scene.add(band);
      });
    }
  }
  const rampRailMat = new THREE3.MeshLambertMaterial({
    color: 16765243,
    emissive: 16746496,
    emissiveIntensity: 0.35,
    transparent: true,
    opacity: 1,
    depthWrite: true
  });
  for (const ramp of course.boostRamps) {
    const dz = ramp.zStart - ramp.zEnd;
    const dy = ramp.endY - ramp.startY;
    const slopeLen = Math.hypot(dz, dy);
    const slopeAngle = Math.atan2(dy, dz);
    const thickness = 0.56;
    const rMat = new THREE3.MeshLambertMaterial({
      map: rampTex,
      color: 16777215,
      emissive: 17510,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const sideMat = new THREE3.MeshLambertMaterial({
      color: 1231305,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const rg = new THREE3.Group();
    const midY = (ramp.startY + ramp.endY) * 0.5 - thickness * 0.5 * Math.cos(slopeAngle);
    const midZ = (ramp.zStart + ramp.zEnd) * 0.5;
    rg.position.set(ramp.cx, midY, midZ);
    rg.rotation.x = slopeAngle;
    const slab = new THREE3.Mesh(new THREE3.BoxGeometry(ramp.w, thickness, slopeLen), [
      sideMat,
      sideMat,
      rMat,
      sideMat,
      sideMat,
      sideMat
    ]);
    slab.receiveShadow = true;
    slab.castShadow = true;
    rg.add(slab);
    const railGeo = new THREE3.BoxGeometry(0.24, 0.32, slopeLen);
    for (const sgn of [-1, 1]) {
      const rail = new THREE3.Mesh(railGeo, rampRailMat);
      rail.position.set(sgn * (ramp.w * 0.5 + 0.04), thickness * 0.35, 0);
      rg.add(rail);
    }
    scene.add(rg);
    floorOccluders.push({
      id: ramp.id,
      section: ramp.section,
      minX: ramp.cx - ramp.w * 0.5,
      maxX: ramp.cx + ramp.w * 0.5,
      minY: ramp.startY - 0.4,
      maxY: ramp.endY + 0.2,
      minZ: ramp.zEnd,
      maxZ: ramp.zStart,
      materials: [rMat, sideMat],
      currentOpacity: 1
    });
  }
  const slidingPlatMeshes = /* @__PURE__ */ new Map();
  const railBarMat = new THREE3.MeshLambertMaterial({
    color: 16777215,
    emissive: 8450303,
    emissiveIntensity: 0.35
  });
  for (const sp of course.slidingPlatforms) {
    if (sp.amplitudeX > 0.1) {
      const railLen = sp.amplitudeX * 2 + sp.w * 0.5;
      const railGeo = new THREE3.CylinderGeometry(0.14, 0.14, railLen, 10);
      railGeo.rotateZ(Math.PI / 2);
      const rail = new THREE3.Mesh(railGeo, railBarMat);
      rail.position.set(sp.baseCx, sp.topY - sp.thickness - 0.22, sp.baseCz);
      scene.add(rail);
    }
    if (sp.amplitudeZ > 0.1) {
      const railLen = sp.amplitudeZ * 2 + sp.d * 0.5;
      const railGeo = new THREE3.CylinderGeometry(0.14, 0.14, railLen, 10);
      railGeo.rotateX(Math.PI / 2);
      const rail = new THREE3.Mesh(railGeo, railBarMat);
      rail.position.set(sp.baseCx, sp.topY - sp.thickness - 0.22, sp.baseCz);
      scene.add(rail);
    }
    const sg = new THREE3.Group();
    sg.position.set(sp.currentX, sp.topY, sp.currentZ);
    const deckMat = new THREE3.MeshLambertMaterial({
      color: sp.color,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const trimMat = new THREE3.MeshLambertMaterial({
      color: sp.trimColor,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const deck = new THREE3.Mesh(createRoundedSlabGeometry(sp.w, sp.thickness, sp.d, 1), deckMat);
    deck.receiveShadow = true;
    deck.castShadow = true;
    sg.add(deck);
    const rim = new THREE3.Mesh(
      createRoundedSlabGeometry(sp.w + 0.22, 0.22, sp.d + 0.22, 1.1),
      trimMat
    );
    rim.position.y = -0.14;
    sg.add(rim);
    scene.add(sg);
    slidingPlatMeshes.set(sp.id, sg);
    floorOccluders.push({
      id: sp.id,
      section: sp.section,
      minX: sp.currentX - sp.w * 0.5,
      maxX: sp.currentX + sp.w * 0.5,
      minY: sp.topY - sp.thickness - 0.1,
      maxY: sp.topY + 0.1,
      minZ: sp.currentZ - sp.d * 0.5,
      maxZ: sp.currentZ + sp.d * 0.5,
      materials: [deckMat, trimMat],
      currentOpacity: 1,
      slideRef: sp
    });
  }
  const rotDiscMeshes = /* @__PURE__ */ new Map();
  for (const disc of course.rotatingDiscs) {
    const dg = new THREE3.Group();
    dg.position.set(disc.cx, disc.topY, disc.cz);
    dg.rotation.y = disc.angle;
    const discTex = createDiscTexture(disc.primaryColor, disc.accentColor);
    textures.push(discTex);
    const topMat = new THREE3.MeshLambertMaterial({
      map: discTex,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const sideMat = new THREE3.MeshLambertMaterial({
      color: disc.primaryColor,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const rimMat = new THREE3.MeshLambertMaterial({
      color: 16777215,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const cyl = new THREE3.Mesh(
      new THREE3.CylinderGeometry(disc.radius, disc.radius * 0.94, disc.thickness, 28),
      [sideMat, topMat, sideMat]
    );
    cyl.position.y = -disc.thickness * 0.5;
    cyl.receiveShadow = true;
    cyl.castShadow = true;
    dg.add(cyl);
    const rim = new THREE3.Mesh(
      new THREE3.TorusGeometry(disc.radius + 0.04, 0.16, 10, 28),
      rimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.18;
    dg.add(rim);
    scene.add(dg);
    rotDiscMeshes.set(disc.id, dg);
    floorOccluders.push({
      id: disc.id,
      section: disc.section,
      minX: disc.cx - disc.radius,
      maxX: disc.cx + disc.radius,
      minY: disc.topY - disc.thickness - 0.1,
      maxY: disc.topY + 0.1,
      minZ: disc.cz - disc.radius,
      maxZ: disc.cz + disc.radius,
      materials: [topMat, sideMat, rimMat],
      currentOpacity: 1
    });
  }
  const bumperMeshes = /* @__PURE__ */ new Map();
  const bmpBodyAmber = new THREE3.MeshLambertMaterial({
    color: 16745496,
    emissive: 16733440,
    emissiveIntensity: 0.25
  });
  const bmpBodyTurq = new THREE3.MeshLambertMaterial({
    color: 1037524,
    emissive: 43192,
    emissiveIntensity: 0.25
  });
  const bmpRingMat = new THREE3.MeshLambertMaterial({
    color: 16777215,
    emissive: 16774604,
    emissiveIntensity: 0.45
  });
  const bmpCapMat = new THREE3.MeshLambertMaterial({
    color: 16765243,
    emissive: 16754176,
    emissiveIntensity: 0.35
  });
  course.bumpers.forEach((bmp, idx) => {
    const bg = new THREE3.Group();
    bg.position.set(bmp.x, bmp.baseY, bmp.z);
    const bodyMat = idx % 2 === 0 ? bmpBodyAmber : bmpBodyTurq;
    const drum = new THREE3.Mesh(
      new THREE3.CylinderGeometry(bmp.radius * 0.92, bmp.radius * 0.85, bmp.height * 0.72, 20),
      bodyMat
    );
    drum.position.y = bmp.height * 0.36;
    drum.castShadow = true;
    bg.add(drum);
    const belt = new THREE3.Mesh(
      new THREE3.TorusGeometry(bmp.radius * 0.92, 0.22, 10, 22),
      bmpRingMat
    );
    belt.rotation.x = Math.PI / 2;
    belt.position.y = bmp.height * 0.52;
    bg.add(belt);
    const dome = new THREE3.Mesh(
      new THREE3.SphereGeometry(bmp.radius * 0.94, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      bmpCapMat
    );
    dome.position.y = bmp.height * 0.68;
    dome.scale.y = 0.52;
    bg.add(dome);
    scene.add(bg);
    bumperMeshes.set(bmp.id, bg);
  });
  for (const wall of course.wallPanels) {
    const wt = wallTex.clone();
    wt.needsUpdate = true;
    wt.repeat.set(Math.max(1, wall.d / 3), Math.max(1, wall.h / 2.8));
    const isGold = Boolean(wall.isGolden);
    const panelColor = isGold ? 16771189 : wall.shapeKind === "panel" ? 14090239 : wall.section >= 3 ? 16770739 : 13170431;
    const panelEmissive = isGold ? 16754176 : wall.shapeKind === "panel" ? 42680 : wall.section >= 3 ? 13395456 : 34969;
    const panelMat = new THREE3.MeshLambertMaterial({
      map: wt,
      color: panelColor,
      emissive: panelEmissive,
      emissiveIntensity: isGold ? 0.56 : 0.32,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const panel = new THREE3.Mesh(new THREE3.BoxGeometry(wall.w, wall.h, wall.d), panelMat);
    panel.position.set(wall.cx, wall.cy, wall.cz);
    panel.castShadow = true;
    panel.receiveShadow = true;
    scene.add(panel);
    const trimColor = isGold ? 16774048 : wall.shapeKind === "panel" ? 5963760 : wall.section >= 3 ? 16755243 : 16777215;
    const trimEmissive = isGold ? 16758784 : wall.shapeKind === "panel" ? 55551 : wall.section >= 3 ? 16744448 : 13697023;
    const trimMat = new THREE3.MeshLambertMaterial({
      color: trimColor,
      emissive: trimEmissive,
      emissiveIntensity: isGold ? 0.65 : 0.48,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const stripGeo = new THREE3.BoxGeometry(wall.w + 0.18, 0.26, wall.d + 0.18);
    const topStrip = new THREE3.Mesh(stripGeo, trimMat);
    topStrip.position.set(wall.cx, wall.cy + wall.h * 0.5 + 0.12, wall.cz);
    scene.add(topStrip);
    const botStrip = new THREE3.Mesh(stripGeo, trimMat);
    botStrip.position.set(wall.cx, wall.cy - wall.h * 0.5 - 0.12, wall.cz);
    scene.add(botStrip);
    floorOccluders.push({
      id: wall.id,
      section: wall.section,
      minX: wall.cx - wall.w * 0.5,
      maxX: wall.cx + wall.w * 0.5,
      minY: wall.cy - wall.h * 0.5,
      maxY: wall.cy + wall.h * 0.5,
      minZ: wall.cz - wall.d * 0.5,
      maxZ: wall.cz + wall.d * 0.5,
      materials: [panelMat, trimMat],
      currentOpacity: 1,
      isWall: true
    });
  }
  const spinningBarMeshes = /* @__PURE__ */ new Map();
  const hubMat = new THREE3.MeshLambertMaterial({
    color: 16758820,
    emissive: 16742912,
    emissiveIntensity: 0.3
  });
  const hubCapMat = new THREE3.MeshLambertMaterial({ color: 47300 });
  const lowBarMat = new THREE3.MeshLambertMaterial({
    map: lowBarTex,
    emissive: 16735744,
    emissiveIntensity: 0.2
  });
  const highBarMat = new THREE3.MeshLambertMaterial({
    map: highBarTex,
    emissive: 43192,
    emissiveIntensity: 0.22
  });
  const barTipMat = new THREE3.MeshLambertMaterial({
    color: 16777215,
    emissive: 16770688,
    emissiveIntensity: 0.45
  });
  for (const bar of course.spinningBars) {
    const bg = new THREE3.Group();
    bg.position.set(bar.cx, bar.cy, bar.cz);
    bg.rotation.y = bar.angle;
    const pylonH = Math.max(1.1, bar.cy - (bar.baseY ?? bar.cy - 0.7) + 0.35);
    const hub = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.5, 0.68, pylonH, 16),
      hubMat
    );
    hub.position.y = -pylonH * 0.5 + 0.25;
    hub.castShadow = true;
    bg.add(hub);
    const cap = new THREE3.Mesh(new THREE3.SphereGeometry(0.52, 14, 10), hubCapMat);
    cap.position.y = 0.28;
    cap.scale.y = 0.6;
    bg.add(cap);
    const barGeo = new THREE3.CylinderGeometry(bar.radius, bar.radius, bar.length, 16);
    barGeo.rotateZ(Math.PI / 2);
    const barMesh = new THREE3.Mesh(barGeo, bar.isHighBar ? highBarMat : lowBarMat);
    barMesh.castShadow = true;
    bg.add(barMesh);
    const tipGeo = new THREE3.SphereGeometry(bar.radius * 1.18, 12, 10);
    for (const sgn of [-1, 1]) {
      const tip = new THREE3.Mesh(tipGeo, barTipMat);
      tip.position.set(sgn * (bar.length * 0.5), 0, 0);
      bg.add(tip);
    }
    scene.add(bg);
    spinningBarMeshes.set(bar.id, bg);
  }
  const pendulumMeshes = /* @__PURE__ */ new Map();
  const pendPostMat = new THREE3.MeshLambertMaterial({ color: 15135999 });
  const pendArmMat = new THREE3.MeshLambertMaterial({ color: 2767960 });
  const pendBobMat = new THREE3.MeshLambertMaterial({
    color: 16735787,
    emissive: 16727296,
    emissiveIntensity: 0.28
  });
  const pendBandMat = new THREE3.MeshLambertMaterial({
    color: 16769101,
    emissive: 16758784,
    emissiveIntensity: 0.4
  });
  for (const pend of course.pendulums) {
    const postH = pend.pivotY - pend.baseY;
    const halfSpan = pend.frameWidth * 0.5;
    for (const sgn of [-1, 1]) {
      const post = new THREE3.Mesh(
        new THREE3.CylinderGeometry(0.24, 0.3, postH, 10),
        pendPostMat
      );
      post.position.set(pend.pivotX + sgn * halfSpan, pend.baseY + postH * 0.5, pend.pivotZ);
      scene.add(post);
    }
    const crossBar = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.22, 0.22, pend.frameWidth + 0.5, 10),
      pendPostMat
    );
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(pend.pivotX, pend.pivotY, pend.pivotZ);
    scene.add(crossBar);
    const pivotGroup = new THREE3.Group();
    pivotGroup.position.set(pend.pivotX, pend.pivotY, pend.pivotZ);
    pivotGroup.rotation.z = pend.angle;
    const arm = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.12, 0.12, pend.armLength, 10),
      pendArmMat
    );
    arm.position.y = -pend.armLength * 0.5;
    pivotGroup.add(arm);
    const bob = new THREE3.Mesh(
      new THREE3.SphereGeometry(pend.bobRadius, 18, 14),
      pendBobMat
    );
    bob.position.y = -pend.armLength;
    bob.castShadow = true;
    pivotGroup.add(bob);
    const band = new THREE3.Mesh(
      new THREE3.TorusGeometry(pend.bobRadius * 0.96, 0.14, 8, 20),
      pendBandMat
    );
    band.position.y = -pend.armLength;
    pivotGroup.add(band);
    scene.add(pivotGroup);
    pendulumMeshes.set(pend.id, pivotGroup);
  }
  const rotPlatMeshes = /* @__PURE__ */ new Map();
  const rotHubMat = new THREE3.MeshLambertMaterial({
    color: 16751150,
    emissive: 16738816,
    emissiveIntensity: 0.25
  });
  for (const rp of course.rotatingPlatforms) {
    const rg = new THREE3.Group();
    rg.position.set(rp.cx, rp.topY, rp.cz);
    rg.rotation.y = rp.angle;
    const deckTex = roofTex.clone();
    deckTex.needsUpdate = true;
    deckTex.repeat.set(Math.max(1, rp.length / 3.2), Math.max(1, rp.width / 3.2));
    const deckMat = new THREE3.MeshLambertMaterial({
      map: deckTex,
      color: 15138815,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const railMat = new THREE3.MeshLambertMaterial({
      color: 16751150,
      emissive: 16738816,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 1,
      depthWrite: true
    });
    const tipGlowMat = new THREE3.MeshBasicMaterial({
      color: 16777215,
      transparent: true,
      opacity: 1
    });
    const deck = new THREE3.Mesh(
      createRoundedSlabGeometry(rp.length, rp.thickness, rp.width, 1.2),
      deckMat
    );
    deck.receiveShadow = true;
    deck.castShadow = true;
    rg.add(deck);
    const railGeo = new THREE3.BoxGeometry(rp.length - 1.4, 0.24, 0.24);
    for (const sgn of [-1, 1]) {
      const rail = new THREE3.Mesh(railGeo, railMat);
      rail.position.set(0, -0.16, sgn * (rp.width * 0.5 + 0.04));
      rg.add(rail);
    }
    const tipGeo = new THREE3.BoxGeometry(0.42, 0.22, rp.width - 0.6);
    for (const sgn of [-1, 1]) {
      const tip = new THREE3.Mesh(tipGeo, tipGlowMat);
      tip.position.set(sgn * (rp.length * 0.5 - 0.45), -0.06, 0);
      rg.add(tip);
    }
    const centerHub = new THREE3.Mesh(new THREE3.CylinderGeometry(1.4, 1.8, 1.2, 16), rotHubMat);
    centerHub.position.y = -rp.thickness - 0.6;
    rg.add(centerHub);
    scene.add(rg);
    rotPlatMeshes.set(rp.id, rg);
    const halfSpan = rp.length * 0.5;
    floorOccluders.push({
      id: rp.id,
      section: rp.section,
      minX: rp.cx - halfSpan,
      maxX: rp.cx + halfSpan,
      minY: rp.topY - rp.thickness - 0.2,
      maxY: rp.topY + 0.1,
      minZ: rp.cz - halfSpan,
      maxZ: rp.cz + halfSpan,
      materials: [deckMat, railMat, tipGlowMat],
      currentOpacity: 1
    });
  }
  const jumpPadRings = [];
  const padBaseMat = new THREE3.MeshLambertMaterial({ color: 16747546 });
  const padTopMat = new THREE3.MeshLambertMaterial({
    color: 1499360,
    emissive: 51416,
    emissiveIntensity: 0.55
  });
  const padRingMat = new THREE3.MeshBasicMaterial({
    color: 16777215,
    side: THREE3.DoubleSide
  });
  const skyPadBaseMat = new THREE3.MeshLambertMaterial({
    color: 16766720,
    emissive: 16750592,
    emissiveIntensity: 0.52
  });
  const skyPadTopMat = new THREE3.MeshLambertMaterial({
    color: 16736168,
    emissive: 16722568,
    emissiveIntensity: 0.72
  });
  const skyPadFinalTopMat = new THREE3.MeshLambertMaterial({
    color: 16770142,
    emissive: 16726938,
    emissiveIntensity: 0.88
  });
  const skyPadCrystalMat = new THREE3.MeshLambertMaterial({
    color: 16773280,
    emissive: 16758784,
    emissiveIntensity: 0.65
  });
  const skyPadHaloMat = new THREE3.MeshBasicMaterial({
    color: 16771184,
    side: THREE3.DoubleSide
  });
  for (const pad of course.jumpPads) {
    const g = new THREE3.Group();
    g.position.set(pad.x, pad.y, pad.z);
    const isSky = Boolean(pad.isSkyPad);
    const isFinal = Boolean(pad.isFinalSkyPad);
    const base = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pad.radius, pad.radius * 1.12, isSky ? 0.36 : 0.26, 24),
      isSky ? skyPadBaseMat : padBaseMat
    );
    base.position.y = isSky ? 0.08 : 0.13;
    g.add(base);
    const top = new THREE3.Mesh(
      new THREE3.CylinderGeometry(pad.radius * 0.84, pad.radius * 0.84, 0.18, 24),
      isFinal ? skyPadFinalTopMat : isSky ? skyPadTopMat : padTopMat
    );
    top.position.y = isSky ? 0.28 : 0.28;
    g.add(top);
    if (isSky && pad.y > course.floorHeights[4] + 0.5) {
      const crystal = new THREE3.Mesh(
        new THREE3.ConeGeometry(pad.radius * 0.78, 1.35, 16),
        skyPadCrystalMat
      );
      crystal.rotation.x = Math.PI;
      crystal.position.y = -0.78;
      g.add(crystal);
      const rim = new THREE3.Mesh(
        new THREE3.TorusGeometry(pad.radius * 1.05, isFinal ? 0.22 : 0.14, 10, 28),
        skyPadBaseMat
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.12;
      g.add(rim);
    }
    const halo = new THREE3.Mesh(
      new THREE3.RingGeometry(pad.radius * 0.62, pad.radius * (isFinal ? 1.08 : 0.92), 24),
      isSky ? skyPadHaloMat : padRingMat
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.38;
    halo.userData.baseY = 0.38;
    halo.userData.phase = (pad.x + pad.z) * 0.25;
    g.add(halo);
    jumpPadRings.push(halo);
    scene.add(g);
  }
  const hr = course.heartRing;
  const heartGroup = new THREE3.Group();
  heartGroup.position.set(hr.x, hr.y, hr.z);
  const heartPts = [];
  const heartSamples = 64;
  const heartScale = 0.48;
  for (let i = 0; i < heartSamples; i++) {
    const t = i / heartSamples * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3) * heartScale;
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * heartScale + 0.85;
    heartPts.push(new THREE3.Vector3(hx, hy, 0));
  }
  const heartCurve = new THREE3.CatmullRomCurve3(heartPts, true);
  const heartTubeGeo = new THREE3.TubeGeometry(heartCurve, 96, 0.72, 12, true);
  const heartMat = new THREE3.MeshLambertMaterial({
    color: 16736168,
    emissive: 16719498,
    emissiveIntensity: 0.95
  });
  const heartMesh = new THREE3.Mesh(heartTubeGeo, heartMat);
  heartGroup.add(heartMesh);
  const heartOuterPts = heartPts.map((v) => new THREE3.Vector3(v.x * 1.12, v.y * 1.12, 0));
  const heartOuterCurve = new THREE3.CatmullRomCurve3(heartOuterPts, true);
  const heartOuterGeo = new THREE3.TubeGeometry(heartOuterCurve, 84, 0.26, 10, true);
  const heartGoldMat = new THREE3.MeshLambertMaterial({
    color: 16771174,
    emissive: 16758784,
    emissiveIntensity: 0.9
  });
  const heartOuterMesh = new THREE3.Mesh(heartOuterGeo, heartGoldMat);
  heartGroup.add(heartOuterMesh);
  const heartShape = new THREE3.Shape();
  heartPts.forEach((v, idx) => {
    if (idx === 0) heartShape.moveTo(v.x * 0.92, v.y * 0.92);
    else heartShape.lineTo(v.x * 0.92, v.y * 0.92);
  });
  heartShape.closePath();
  const heartVeilMat = new THREE3.MeshBasicMaterial({
    color: 16745928,
    transparent: true,
    opacity: 0.16,
    side: THREE3.DoubleSide,
    depthWrite: false
  });
  const heartVeil = new THREE3.Mesh(new THREE3.ShapeGeometry(heartShape), heartVeilMat);
  heartGroup.add(heartVeil);
  scene.add(heartGroup);
  const guideOrbs = [];
  const guideGroup = new THREE3.Group();
  const guideOrbGeo = new THREE3.OctahedronGeometry(0.36, 0);
  const guideGoldMat = new THREE3.MeshBasicMaterial({ color: 16770125 });
  const guidePinkGoldMat = new THREE3.MeshBasicMaterial({ color: 16765562 });
  course.skyGuideArcs.forEach((arc, arcIdx) => {
    const count = arc.isHeartArc ? 16 : 10;
    for (let i = 0; i < count; i++) {
      const m = new THREE3.Mesh(guideOrbGeo, arc.isHeartArc ? guidePinkGoldMat : guideGoldMat);
      guideGroup.add(m);
      guideOrbs.push({
        mesh: m,
        arcIdx,
        baseFrac: i / count,
        isHeartArc: Boolean(arc.isHeartArc)
      });
    }
  });
  scene.add(guideGroup);
  const celebParticles = [];
  const celebGroup = new THREE3.Group();
  const celebGeo = new THREE3.OctahedronGeometry(0.45, 0);
  const celebColors = [16732067, 16769101, 61695, 16777215, 16747556];
  const celebMats = celebColors.map((c) => new THREE3.MeshBasicMaterial({ color: c }));
  for (let i = 0; i < 64; i++) {
    const mesh = new THREE3.Mesh(celebGeo, celebMats[i % celebMats.length]);
    mesh.visible = false;
    celebGroup.add(mesh);
    celebParticles.push({
      mesh,
      vx: 0,
      vy: 0,
      vz: 0,
      rotSpeed: 0,
      life: 0,
      maxLife: 1.6
    });
  }
  scene.add(celebGroup);
  const triggerHeartCelebration = (x, y, z) => {
    for (let i = 0; i < celebParticles.length; i++) {
      const cp = celebParticles[i];
      const angle = i / celebParticles.length * Math.PI * 2 + i % 5 * 0.23;
      const elev = (i % 9 - 4) * 0.24;
      const speed = 10 + i % 7 * 2.8;
      cp.mesh.position.set(x, y + 1, z);
      cp.mesh.visible = true;
      cp.mesh.scale.setScalar(1.1 + i % 4 * 0.32);
      cp.vx = Math.cos(angle) * Math.cos(elev) * speed;
      cp.vy = Math.sin(elev) * speed + 7.5;
      cp.vz = Math.sin(angle) * Math.cos(elev) * speed - 6;
      cp.rotSpeed = 5 + i % 6 * 1.4;
      cp.maxLife = 1.4 + i % 5 * 0.25;
      cp.life = cp.maxLife;
    }
  };
  const updateSkyEffects = (worldTime, dt, heartCleared) => {
    const pulse = 1 + Math.sin(worldTime * 3.4) * 0.032;
    heartGroup.scale.set(pulse, pulse, 1);
    if (heartCleared) {
      heartMat.color.setHex(16771184);
      heartMat.emissive.setHex(16758784);
      heartMat.emissiveIntensity = 1.15 + Math.sin(worldTime * 10) * 0.2;
      heartVeilMat.color.setHex(16773248);
      heartVeilMat.opacity = 0.28;
    } else {
      heartMat.color.setHex(16736168);
      heartMat.emissive.setHex(16719498);
      heartMat.emissiveIntensity = 0.92 + Math.sin(worldTime * 4.5) * 0.14;
      heartVeilMat.color.setHex(16745928);
      heartVeilMat.opacity = 0.15 + Math.sin(worldTime * 3.2) * 0.04;
    }
    for (const orb of guideOrbs) {
      const arc = course.skyGuideArcs[orb.arcIdx];
      const flowSpeed = orb.isHeartArc ? 0.34 : 0.42;
      const frac = (orb.baseFrac + worldTime * flowSpeed) % 1;
      const t = frac * arc.duration;
      const gx = arc.fromX;
      const gy = arc.fromY + arc.launchVy * t - 13 * t * t - 0.217 * t;
      const gz = arc.fromZ - 16 * t;
      orb.mesh.position.set(gx, gy + 0.5, gz);
      orb.mesh.rotation.y = worldTime * 3.2 + orb.baseFrac * 6.28;
      orb.mesh.rotation.x = worldTime * 2.1;
      const sc = (orb.isHeartArc ? 1.18 : 0.92) * (0.75 + 0.35 * Math.sin(frac * Math.PI));
      orb.mesh.scale.setScalar(sc);
    }
    for (const cp of celebParticles) {
      if (cp.life <= 0) continue;
      cp.life -= dt;
      if (cp.life <= 0) {
        cp.mesh.visible = false;
        continue;
      }
      cp.vy -= 14 * dt;
      cp.mesh.position.x += cp.vx * dt;
      cp.mesh.position.y += cp.vy * dt;
      cp.mesh.position.z += cp.vz * dt;
      cp.mesh.rotation.x += cp.rotSpeed * dt;
      cp.mesh.rotation.y += cp.rotSpeed * 0.8 * dt;
      const fade = Math.max(0.01, cp.life / cp.maxLife);
      cp.mesh.scale.setScalar(fade * 1.35);
    }
  };
  buildParallelGoalGate(scene, course, checkerTex, goalBeacons);
  const liftMeshes = /* @__PURE__ */ new Map();
  const checkpointRings = /* @__PURE__ */ new Map();
  const arrowsGroup = new THREE3.Group();
  const arrowShape = new THREE3.Shape();
  arrowShape.moveTo(0, 0.92);
  arrowShape.lineTo(0.78, -0.18);
  arrowShape.lineTo(0.32, -0.18);
  arrowShape.lineTo(0.32, -0.78);
  arrowShape.lineTo(-0.32, -0.78);
  arrowShape.lineTo(-0.32, -0.18);
  arrowShape.lineTo(-0.78, -0.18);
  arrowShape.closePath();
  const arrowGeo = new THREE3.ExtrudeGeometry(arrowShape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2
  });
  arrowGeo.rotateX(-Math.PI / 2);
  arrowGeo.center();
  const whiteArrowMat = new THREE3.MeshLambertMaterial({
    color: 16777215,
    emissive: 16777215,
    emissiveIntensity: 0.72
  });
  for (const a of course.arrows) {
    const mesh = new THREE3.Mesh(arrowGeo, whiteArrowMat);
    mesh.position.set(a.x, a.y, a.z);
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = a.yaw;
    mesh.rotation.x = a.pitch ?? 0.2;
    mesh.userData.baseY = a.y;
    mesh.userData.phase = (a.x + a.z) * 0.2;
    arrowsGroup.add(mesh);
  }
  scene.add(arrowsGroup);
  const signGeo = new THREE3.PlaneGeometry(4.8, 1.45);
  for (const s of course.altitudeSigns) {
    const text = s.label ?? `\u25B2 ${s.altitude.toFixed(0)}m`;
    const isGoalSign = text.includes("\u30B4\u30FC\u30EB") || text.includes("5F") || text.includes("\u30CF\u30FC\u30C8");
    const tex = createAltitudeSignTexture(text, isGoalSign);
    textures.push(tex);
    const mat = new THREE3.MeshBasicMaterial({
      map: tex,
      transparent: true,
      side: THREE3.DoubleSide
    });
    const board = new THREE3.Mesh(signGeo, mat);
    board.position.set(s.x, s.y + 0.9, s.z);
    board.rotation.y = s.yaw ?? 0;
    scene.add(board);
  }
  buildPortTownScenery(scene);
  return {
    oceanUniforms,
    cloudsGroup,
    arrowsGroup,
    checkpointRings,
    liftMeshes,
    spinningBarMeshes,
    pendulumMeshes,
    rotPlatMeshes,
    slidingPlatMeshes,
    rotDiscMeshes,
    bumperMeshes,
    floorOccluders,
    jumpPadRings,
    goalBeacons,
    textures,
    updateSkyEffects,
    triggerHeartCelebration
  };
}
function buildParallelGoalGate(scene, course, checkerTex, beacons) {
  const gz = course.goalZ;
  const towerMat = new THREE3.MeshLambertMaterial({
    color: 16766720,
    emissive: 16751104,
    emissiveIntensity: 0.42
  });
  const checkerMat = new THREE3.MeshBasicMaterial({
    map: checkerTex,
    side: THREE3.DoubleSide
  });
  const layerColors = [16751150, 1496276, 16756280, 2148759, 16766720];
  for (const tx of [-19.8, 19.8]) {
    const tower = new THREE3.Mesh(new THREE3.CylinderGeometry(0.65, 0.85, 38, 16), towerMat);
    tower.position.set(tx, 24, gz);
    scene.add(tower);
    const beaconMat = new THREE3.MeshBasicMaterial({
      color: 16769101,
      transparent: true,
      opacity: 0.24,
      depthWrite: false
    });
    const beacon = new THREE3.Mesh(
      new THREE3.CylinderGeometry(0.75, 1.6, 26, 14, 1, true),
      beaconMat
    );
    beacon.position.set(tx, 54, gz);
    scene.add(beacon);
    beacons.push(beacon);
  }
  const crown = new THREE3.Mesh(new THREE3.TorusGeometry(19.8, 0.56, 12, 36, Math.PI), towerMat);
  crown.position.set(0, 42, gz);
  scene.add(crown);
  const deckWidths = [35.4, 32.4, 29.4, 26.4, 23.4];
  course.floorHeights.forEach((fy, idx) => {
    const w = deckWidths[idx] ?? 27;
    const lineStrip = new THREE3.Mesh(new THREE3.PlaneGeometry(w, 2), checkerMat);
    lineStrip.rotation.x = -Math.PI / 2;
    lineStrip.position.set(0, fy + 0.04, gz);
    scene.add(lineStrip);
    const barMat = new THREE3.MeshLambertMaterial({
      color: layerColors[idx],
      emissive: layerColors[idx],
      emissiveIntensity: 0.45
    });
    const beam = new THREE3.Mesh(new THREE3.BoxGeometry(39.6, 0.46, 0.46), barMat);
    beam.position.set(0, fy + 3.7, gz);
    scene.add(beam);
  });
}
function buildPortTownScenery(scene) {
  const palette = [
    16758174,
    16769945,
    11069135,
    16765404,
    16774112,
    11917567,
    16108455
  ];
  const roofPalette = [14245686, 2981330, 15239978, 3906430];
  let seed = 2026;
  const rand = () => {
    seed = seed * 16807 % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 136; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const bx = side * (42 + rand() * 78);
    const bz = 32 - rand() * 580;
    const bw = 8 + rand() * 12;
    const bd = 8 + rand() * 12;
    const bh = 12 + rand() * 26;
    const col = palette[Math.floor(rand() * palette.length)];
    const rCol = roofPalette[Math.floor(rand() * roofPalette.length)];
    const b = new THREE3.Mesh(
      new THREE3.BoxGeometry(bw, bh, bd),
      new THREE3.MeshLambertMaterial({ color: col })
    );
    b.position.set(bx, -16 + bh * 0.5, bz);
    scene.add(b);
    const roof = new THREE3.Mesh(
      new THREE3.ConeGeometry(Math.max(bw, bd) * 0.72, 3.4, 4),
      new THREE3.MeshLambertMaterial({ color: rCol })
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.set(bx, -16 + bh + 1.7, bz);
    scene.add(roof);
  }
  const quayMat = new THREE3.MeshLambertMaterial({ color: 15130579 });
  const breakwater = new THREE3.Mesh(new THREE3.BoxGeometry(95, 3.5, 6), quayMat);
  breakwater.position.set(-84, -14.8, -516);
  scene.add(breakwater);
  const lhBase = new THREE3.Mesh(
    new THREE3.CylinderGeometry(2.2, 3.1, 19, 14),
    new THREE3.MeshLambertMaterial({ color: 16777215 })
  );
  lhBase.position.set(-46, -4.5, -516);
  scene.add(lhBase);
  const lhCap = new THREE3.Mesh(
    new THREE3.CylinderGeometry(2.3, 2.3, 4.2, 14),
    new THREE3.MeshLambertMaterial({ color: 15087942 })
  );
  lhCap.position.set(-46, 6.2, -516);
  scene.add(lhCap);
  const hullMat = new THREE3.MeshLambertMaterial({ color: 16777215 });
  const sailMat = new THREE3.MeshLambertMaterial({ color: 16775406, side: THREE3.DoubleSide });
  const boatCoords = [
    [-82, -45],
    [88, -85],
    [-94, -165],
    [98, -225],
    [-88, -310],
    [92, -370],
    [-80, -450],
    [62, -530],
    [-34, -555]
  ];
  for (const [bx, bz] of boatCoords) {
    const boat = new THREE3.Group();
    boat.position.set(bx, -15.4, bz);
    const hull = new THREE3.Mesh(new THREE3.BoxGeometry(2.8, 1.2, 6.6), hullMat);
    boat.add(hull);
    const sail = new THREE3.Mesh(new THREE3.ConeGeometry(2.5, 7.8, 3), sailMat);
    sail.position.set(0, 4.4, 0);
    boat.add(sail);
    scene.add(boat);
  }
}

// src/physics.ts
var PHYSICS = {
  GRAVITY: 26,
  WALL_SLIDE_MAX_FALL: -3.4,
  AUTO_DASH_SPEED: 16,
  RUN_SPEED: 16,
  BOOST_RUN_SPEED: 20.5,
  STEER_SPEED: 15.8,
  AIR_ACCEL: 44,
  AIR_FRICTION: 8.5,
  GROUND_ACCEL: 78,
  GROUND_FRICTION: 54,
  SLIDE_INITIAL_SPEED: 16,
  SLIDE_MIN_SPEED: 16,
  SLIDE_DURATION: 0.56,
  JUMP_VEL: 12.2,
  DOUBLE_JUMP_VEL: 11.8,
  AIR_TRICK_DURATION: 0.42,
  WALLKICK_UP: 13.8,
  WALLKICK_OUT: 10.6,
  WALLKICK_PROXIMITY: 1.32,
  WALL_SLIDE_PROXIMITY: 0.88,
  COYOTE_TIME: 0.14,
  JUMP_BUFFER: 0.18,
  PLAYER_RADIUS: 0.36,
  STAND_HEIGHT: 1.68,
  SLIDE_HEIGHT: 0.84,
  STEP_UP_TOLERANCE: 0.52
};
function computeAirTrickReward(p, landedFloor, isGoldenLedge) {
  const floorMult = Math.max(1, Math.min(5, landedFloor));
  const keptOrClimbed = floorMult >= p.lastTrickFloor;
  const nextChain = p.trickChain > 0 && keptOrClimbed ? p.trickChain + 1 : 1;
  const spinCount = Math.max(1, p.airSpinCount);
  const airTime = Math.max(0, p.airTime);
  const basePoints = 1e3 * floorMult;
  let multiSpinBonus = 0;
  if (spinCount >= 2) {
    multiSpinBonus = (spinCount - 1) * 1e3 * floorMult + (spinCount - 1) * spinCount * 350 * floorMult + Math.round(airTime * 600 * spinCount);
  } else if (airTime >= 1.2) {
    multiSpinBonus = Math.round(airTime * 500);
  }
  const chainBonus = nextChain > 1 ? (nextChain - 1) * 500 : 0;
  const goldenBonus = isGoldenLedge ? 5e3 : 0;
  const total = basePoints + multiSpinBonus + chainBonus + goldenBonus;
  return {
    total,
    basePoints,
    multiSpinBonus,
    chainBonus,
    goldenBonus,
    nextChain,
    spinCount,
    airTime
  };
}
function getFloorFromY(y, floorHeights) {
  let floor = 1;
  for (let i = 0; i < floorHeights.length; i++) {
    if (y >= floorHeights[i] - 2.4) {
      floor = i + 1;
    }
  }
  return Math.max(1, Math.min(floorHeights.length, floor));
}
function createInitialPlayerState(course) {
  const sp = course.spawn;
  return {
    x: sp.x,
    y: sp.y,
    z: sp.z,
    vx: 0,
    vy: 0,
    vz: 0,
    facingYaw: sp.headingY,
    grounded: true,
    coyoteTimer: PHYSICS.COYOTE_TIME,
    jumpBufferTimer: 0,
    doubleJumpAvailable: true,
    airTrickAvailable: true,
    airTrickActive: false,
    airTrickTimer: 0,
    airTrickDuration: PHYSICS.AIR_TRICK_DURATION,
    airTrickPendingLanding: false,
    airTrickBufferTimer: 0,
    airTime: 0,
    airSpinCount: 0,
    fromJumpPad: false,
    heartRingCleared: false,
    heartRingBonus: 0,
    trickOnlyScore: 0,
    trickScore: 0,
    trickChain: 0,
    maxTrickChain: 0,
    lastLandedY: sp.y,
    lastTrickLandY: sp.y,
    lastTrickFloor: 1,
    maxLandedAltitude: sp.y,
    boostTimer: 0,
    jumpPadCooldown: 0,
    barHitCooldown: 0,
    pendulumHitCooldown: 0,
    bumperHitCooldown: 0,
    sliding: false,
    slideTimer: 0,
    wallRunning: false,
    wallSide: 0,
    wallNormalX: 0,
    wallNormalZ: 0,
    wallRunTimer: 0,
    wallCooldown: 0,
    sameWallCooldown: 0,
    lastWallFaceKey: "",
    wallKickTimer: 0,
    wallIsShaft: false,
    landTimer: 0,
    action: "idle",
    currentSection: 1,
    highestCheckpoint: 1,
    altitude: sp.y,
    groundBelowY: sp.y,
    goalTier: null,
    goalFloor: null,
    stepTimer: 0,
    wallStepTimer: 0,
    ridingLiftId: null,
    ridingRotPlatId: null,
    ridingSlideId: null,
    ridingDiscId: null
  };
}
function resetPlayerToCheckpoint(p, course, floorNum) {
  const cp = course.checkpoints.find((c) => c.section === floorNum) ?? course.spawn;
  p.x = cp.x;
  p.y = cp.y + 0.05;
  p.z = cp.z;
  p.vx = 0;
  p.vy = 0;
  p.vz = 0;
  p.facingYaw = cp.headingY;
  p.grounded = true;
  p.coyoteTimer = PHYSICS.COYOTE_TIME;
  p.jumpBufferTimer = 0;
  p.doubleJumpAvailable = true;
  p.airTrickAvailable = true;
  p.airTrickActive = false;
  p.airTrickTimer = 0;
  p.airTrickPendingLanding = false;
  p.airTrickBufferTimer = 0;
  p.airTime = 0;
  p.airSpinCount = 0;
  p.fromJumpPad = false;
  p.trickChain = 0;
  p.lastLandedY = cp.y;
  p.boostTimer = 0;
  p.jumpPadCooldown = 0;
  p.barHitCooldown = 0;
  p.pendulumHitCooldown = 0;
  p.bumperHitCooldown = 0;
  p.sliding = false;
  p.slideTimer = 0;
  p.wallRunning = false;
  p.wallSide = 0;
  p.wallNormalX = 0;
  p.wallNormalZ = 0;
  p.wallRunTimer = 0;
  p.wallCooldown = 0;
  p.sameWallCooldown = 0;
  p.lastWallFaceKey = "";
  p.wallKickTimer = 0;
  p.wallIsShaft = false;
  p.landTimer = 0;
  p.action = "idle";
  p.currentSection = cp.section;
  p.altitude = cp.y;
  p.groundBelowY = cp.y;
  p.ridingLiftId = null;
  p.ridingRotPlatId = null;
  p.ridingSlideId = null;
  p.ridingDiscId = null;
}
function respawnNearCurrentZ(p, course) {
  const safeZ = Math.min(course.startZ, Math.max(course.goalZ + 8, p.z));
  const y1 = course.floorHeights[0];
  p.x = 0;
  p.y = y1 + 0.25;
  p.z = safeZ;
  p.vx = 0;
  p.vy = 0;
  p.vz = -PHYSICS.AUTO_DASH_SPEED;
  p.facingYaw = 0;
  p.grounded = false;
  p.coyoteTimer = 0;
  p.jumpBufferTimer = 0;
  p.doubleJumpAvailable = true;
  p.airTrickAvailable = true;
  p.airTrickActive = false;
  p.airTrickTimer = 0;
  p.airTrickPendingLanding = false;
  p.airTrickBufferTimer = 0;
  p.airTime = 0;
  p.airSpinCount = 0;
  p.fromJumpPad = false;
  p.trickChain = 0;
  p.lastLandedY = y1;
  p.boostTimer = 0;
  p.jumpPadCooldown = 0;
  p.barHitCooldown = 0;
  p.pendulumHitCooldown = 0;
  p.bumperHitCooldown = 0;
  p.sliding = false;
  p.slideTimer = 0;
  p.wallRunning = false;
  p.wallSide = 0;
  p.wallKickTimer = 0;
  p.currentSection = 1;
  p.altitude = y1;
  p.groundBelowY = y1;
  p.ridingLiftId = null;
  p.ridingRotPlatId = null;
  p.ridingSlideId = null;
  p.ridingDiscId = null;
}
function updateMovingLifts(course, worldTime, dt = 1 / 60) {
  for (const lift of course.movingLifts) {
    lift.prevY = lift.currentY;
    const t = 0.5 - 0.5 * Math.cos(worldTime * lift.speed + lift.phase);
    lift.currentY = lift.minY + (lift.maxY - lift.minY) * t;
  }
  for (const bar of course.spinningBars) {
    bar.angle = bar.phase + worldTime * bar.angularSpeed;
  }
  for (const pend of course.pendulums) {
    pend.angle = Math.sin(worldTime * pend.speed + pend.phase) * pend.maxAngle;
    pend.bobX = pend.pivotX + Math.sin(pend.angle) * pend.armLength;
    pend.bobY = pend.pivotY - Math.cos(pend.angle) * pend.armLength;
    pend.bobZ = pend.pivotZ;
  }
  for (const rp of course.rotatingPlatforms) {
    rp.prevAngle = rp.angle;
    rp.angle = rp.phase + worldTime * rp.angularSpeed;
  }
  for (const sp of course.slidingPlatforms) {
    sp.prevX = sp.currentX;
    sp.prevZ = sp.currentZ;
    const s = Math.sin(worldTime * sp.speed + sp.phase);
    sp.currentX = sp.baseCx + s * sp.amplitudeX;
    sp.currentZ = sp.baseCz + s * sp.amplitudeZ;
  }
  for (const disc of course.rotatingDiscs) {
    disc.prevAngle = disc.angle;
    disc.angle = disc.phase + worldTime * disc.angularSpeed;
  }
  for (const bmp of course.bumpers) {
    if (bmp.hitPulse > 0) {
      bmp.hitPulse = Math.max(0, bmp.hitPulse - dt * 4.5);
    }
  }
}
function findNearbyWall(course, p, maxDist = PHYSICS.WALLKICK_PROXIMITY, respectCooldown = true) {
  let best = null;
  const tangentPad = 0.72;
  const pBot = p.y + 0.05;
  const pTop = p.y + (p.sliding ? PHYSICS.SLIDE_HEIGHT : PHYSICS.STAND_HEIGHT);
  const checkBoxSides = (id, minX, maxX, minY, maxY, minZ, maxZ, isFloating) => {
    if (pTop < minY - 0.45 || pBot > maxY + 0.45) return;
    const faces = [
      {
        key: `${id}:+x`,
        nx: 1,
        nz: 0,
        signedDist: p.x - maxX,
        inTangent: p.z >= minZ - tangentPad && p.z <= maxZ + tangentPad,
        priorityBias: 0
      },
      {
        key: `${id}:-x`,
        nx: -1,
        nz: 0,
        signedDist: minX - p.x,
        inTangent: p.z >= minZ - tangentPad && p.z <= maxZ + tangentPad,
        priorityBias: 0
      },
      {
        key: `${id}:+z`,
        nx: 0,
        nz: 1,
        signedDist: p.z - maxZ,
        inTangent: p.x >= minX - tangentPad && p.x <= maxX + tangentPad,
        priorityBias: 0.35
      },
      {
        key: `${id}:-z`,
        nx: 0,
        nz: -1,
        signedDist: minZ - p.z,
        inTangent: p.x >= minX - tangentPad && p.x <= maxX + tangentPad,
        priorityBias: 0.35
      }
    ];
    for (const f of faces) {
      if (!f.inTangent) continue;
      if (f.signedDist < -0.28 || f.signedDist > maxDist) continue;
      if (respectCooldown && p.sameWallCooldown > 0 && p.lastWallFaceKey === f.key) {
        continue;
      }
      const effectiveDist = Math.abs(f.signedDist) + f.priorityBias;
      if (!best || effectiveDist < best.dist) {
        best = {
          faceKey: f.key,
          normalX: f.nx,
          normalZ: f.nz,
          dist: effectiveDist,
          isFloating
        };
      }
    }
  };
  for (const wall of course.wallPanels) {
    checkBoxSides(
      wall.id,
      wall.cx - wall.w * 0.5,
      wall.cx + wall.w * 0.5,
      wall.cy - wall.h * 0.5,
      wall.cy + wall.h * 0.5,
      wall.cz - wall.d * 0.5,
      wall.cz + wall.d * 0.5,
      Boolean(wall.isFloating)
    );
  }
  for (const plat of course.platforms) {
    if (p.y > plat.topY + 0.25) continue;
    const botY = plat.topY - (plat.buildingHeight ?? plat.topY + 20);
    checkBoxSides(
      plat.id,
      plat.cx - plat.w * 0.5,
      plat.cx + plat.w * 0.5,
      botY,
      plat.topY,
      plat.cz - plat.d * 0.5,
      plat.cz + plat.d * 0.5,
      false
    );
  }
  return best;
}
function queryGroundBelow(course, x, y, z, radius = PHYSICS.PLAYER_RADIUS) {
  let best = null;
  const r = radius * 0.88;
  for (const plat of course.platforms) {
    const halfW = plat.w * 0.5 + r;
    const halfD = plat.d * 0.5 + r;
    if (x >= plat.cx - halfW && x <= plat.cx + halfW && z >= plat.cz - halfD && z <= plat.cz + halfD) {
      if (plat.topY <= y + PHYSICS.STEP_UP_TOLERANCE && (!best || plat.topY > best.topY)) {
        best = {
          topY: plat.topY,
          section: plat.section,
          goalTier: plat.isGoal ?? null,
          isGoldenLedge: Boolean(plat.isGoldenLedge),
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: null
        };
      }
    }
  }
  for (const sp of course.slidingPlatforms) {
    const halfW = sp.w * 0.5 + r;
    const halfD = sp.d * 0.5 + r;
    if (x >= sp.currentX - halfW && x <= sp.currentX + halfW && z >= sp.currentZ - halfD && z <= sp.currentZ + halfD) {
      if (sp.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 && (!best || sp.topY > best.topY)) {
        best = {
          topY: sp.topY,
          section: sp.section,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: sp.id,
          discId: null,
          rampId: null
        };
      }
    }
  }
  for (const disc of course.rotatingDiscs) {
    const dist = Math.hypot(x - disc.cx, z - disc.cz);
    if (dist <= disc.radius + r) {
      if (disc.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 && (!best || disc.topY > best.topY)) {
        best = {
          topY: disc.topY,
          section: disc.section,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: disc.id,
          rampId: null
        };
      }
    }
  }
  for (const rp of course.rotatingPlatforms) {
    const dx = x - rp.cx;
    const dz = z - rp.cz;
    const cosA = Math.cos(rp.angle);
    const sinA = Math.sin(rp.angle);
    const lx = dx * cosA - dz * sinA;
    const lz = dx * sinA + dz * cosA;
    const halfLen = rp.length * 0.5 + r;
    const halfWid = rp.width * 0.5 + r;
    if (Math.abs(lx) <= halfLen && Math.abs(lz) <= halfWid) {
      if (rp.topY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.14 && (!best || rp.topY > best.topY)) {
        best = {
          topY: rp.topY,
          section: rp.section,
          goalTier: null,
          liftId: null,
          rotPlatId: rp.id,
          slideId: null,
          discId: null,
          rampId: null
        };
      }
    }
  }
  for (const lift of course.movingLifts) {
    const halfW = lift.w * 0.5 + r;
    const halfD = lift.d * 0.5 + r;
    if (x >= lift.cx - halfW && x <= lift.cx + halfW && z >= lift.cz - halfD && z <= lift.cz + halfD) {
      if (lift.currentY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.25 && (!best || lift.currentY > best.topY)) {
        best = {
          topY: lift.currentY,
          section: lift.section,
          goalTier: null,
          liftId: lift.id,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: null
        };
      }
    }
  }
  for (const ramp of course.boostRamps) {
    const halfW = ramp.w * 0.5 + r;
    if (x >= ramp.cx - halfW && x <= ramp.cx + halfW && z <= ramp.zStart + r + 0.3 && z >= ramp.zEnd - r - 0.3) {
      const span = Math.max(0.1, ramp.zStart - ramp.zEnd);
      const frac = Math.max(0, Math.min(1, (ramp.zStart - z) / span));
      const rampY = ramp.startY + (ramp.endY - ramp.startY) * frac;
      if (rampY <= y + PHYSICS.STEP_UP_TOLERANCE + 0.55 && (!best || rampY > best.topY)) {
        const rampSection = frac > 0.65 ? Math.min(course.totalFloors, ramp.section + 1) : ramp.section;
        best = {
          topY: rampY,
          section: rampSection,
          goalTier: null,
          liftId: null,
          rotPlatId: null,
          slideId: null,
          discId: null,
          rampId: ramp.id,
          rampBoostSpeed: ramp.boostSpeed,
          rampLaunchVy: ramp.launchVy,
          rampEndZ: ramp.zEnd
        };
      }
    }
  }
  return best;
}
function stepParkourPhysics(p, input, course, cameraYaw, dt, allowControl, events) {
  if (p.goalTier !== null) {
    p.vx *= Math.max(0, 1 - 10 * dt);
    p.vz *= Math.max(0, 1 - 10 * dt);
    p.action = "goal";
    return;
  }
  if (p.grounded && p.ridingLiftId) {
    const lift = course.movingLifts.find((l) => l.id === p.ridingLiftId);
    if (lift) {
      p.y += lift.currentY - lift.prevY;
    }
  }
  if (p.grounded && p.ridingSlideId) {
    const sp = course.slidingPlatforms.find((s) => s.id === p.ridingSlideId);
    if (sp) {
      p.x += sp.currentX - sp.prevX;
    }
  }
  if (p.grounded && p.ridingDiscId) {
    const disc = course.rotatingDiscs.find((d) => d.id === p.ridingDiscId);
    if (disc) {
      const dA = disc.angle - disc.prevAngle;
      if (Math.abs(dA) > 1e-7) {
        const dx = p.x - disc.cx;
        const dz = p.z - disc.cz;
        const cosD = Math.cos(dA);
        const sinD = Math.sin(dA);
        p.x = disc.cx + (dx * cosD + dz * sinD);
      }
    }
  }
  if (p.grounded && p.ridingRotPlatId) {
    const rp = course.rotatingPlatforms.find((r) => r.id === p.ridingRotPlatId);
    if (rp) {
      const dA = rp.angle - rp.prevAngle;
      if (Math.abs(dA) > 1e-7) {
        const dx = p.x - rp.cx;
        const dz = p.z - rp.cz;
        const cosD = Math.cos(dA);
        const sinD = Math.sin(dA);
        p.x = rp.cx + (dx * cosD + dz * sinD);
      }
    }
  }
  if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
  if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
  if (p.wallCooldown > 0) p.wallCooldown = Math.max(0, p.wallCooldown - dt);
  if (p.sameWallCooldown > 0) p.sameWallCooldown = Math.max(0, p.sameWallCooldown - dt);
  if (p.wallKickTimer > 0) p.wallKickTimer = Math.max(0, p.wallKickTimer - dt);
  if (p.landTimer > 0) p.landTimer = Math.max(0, p.landTimer - dt);
  if (p.boostTimer > 0) p.boostTimer = Math.max(0, p.boostTimer - dt);
  if (p.jumpPadCooldown > 0) p.jumpPadCooldown = Math.max(0, p.jumpPadCooldown - dt);
  if (p.barHitCooldown > 0) p.barHitCooldown = Math.max(0, p.barHitCooldown - dt);
  if (p.pendulumHitCooldown > 0) p.pendulumHitCooldown = Math.max(0, p.pendulumHitCooldown - dt);
  if (p.bumperHitCooldown > 0) p.bumperHitCooldown = Math.max(0, p.bumperHitCooldown - dt);
  if (p.airTrickBufferTimer > 0) p.airTrickBufferTimer = Math.max(0, p.airTrickBufferTimer - dt);
  if (!p.grounded) {
    p.airTime += dt;
  }
  if (p.airTrickActive) {
    p.airTrickTimer += dt;
    if (p.airTrickTimer >= p.airTrickDuration) {
      p.airTrickActive = false;
      p.airTrickAvailable = true;
    }
  }
  if (allowControl && input.jumpPressed) {
    p.jumpBufferTimer = PHYSICS.JUMP_BUFFER;
  }
  const steerX = allowControl ? Math.max(-1, Math.min(1, input.moveX)) : 0;
  const targetForwardSpeed = allowControl ? p.boostTimer > 0 ? PHYSICS.BOOST_RUN_SPEED : PHYSICS.AUTO_DASH_SPEED : 0;
  let underLowGate = false;
  for (const gate of course.lowGates) {
    const inX = Math.abs(p.x - gate.cx) < gate.width * 0.5 + PHYSICS.PLAYER_RADIUS;
    const inZ = Math.abs(p.z - gate.cz) < gate.depth * 0.5 + PHYSICS.PLAYER_RADIUS + 0.15;
    const inY = p.y >= gate.floorY - 0.3 && p.y < gate.floorY + gate.clearanceY + 0.5;
    if (inX && inZ && inY) {
      underLowGate = true;
      break;
    }
  }
  if (allowControl && !p.grounded) {
    if (input.slidePressed) {
      if (p.airTrickActive) {
        p.airTrickBufferTimer = 0.14;
      } else if (p.airTrickAvailable) {
        p.airTrickAvailable = false;
        p.airTrickActive = true;
        p.airTrickTimer = 0;
        p.airTrickDuration = PHYSICS.AIR_TRICK_DURATION;
        p.airTrickPendingLanding = true;
        p.airSpinCount += 1;
        p.airTrickBufferTimer = 0;
        events.onAirTrickStart(p.airSpinCount, p.airTime);
      }
    } else if (p.airTrickBufferTimer > 0 && !p.airTrickActive && p.airTrickAvailable) {
      p.airTrickAvailable = false;
      p.airTrickActive = true;
      p.airTrickTimer = 0;
      p.airTrickDuration = PHYSICS.AIR_TRICK_DURATION;
      p.airTrickPendingLanding = true;
      p.airSpinCount += 1;
      p.airTrickBufferTimer = 0;
      events.onAirTrickStart(p.airSpinCount, p.airTime);
    }
  }
  if (allowControl && p.grounded && !p.sliding && (input.slidePressed || input.slideHeld)) {
    p.sliding = true;
    p.slideTimer = PHYSICS.SLIDE_DURATION;
    events.onSlideStart();
  }
  if (p.sliding) {
    p.slideTimer -= dt;
    const targetVx = steerX * PHYSICS.STEER_SPEED * 0.85;
    const slideAccel = Math.abs(steerX) > 0.05 ? 42 : 24;
    p.vx += (targetVx - p.vx) * Math.min(1, slideAccel * dt);
    if (p.slideTimer <= 0 && !input.slideHeld && !underLowGate || !p.grounded) {
      if (!underLowGate) {
        p.sliding = false;
      } else {
        p.slideTimer = 0.08;
      }
    }
  }
  if (!allowControl) {
    p.vx = 0;
    p.vz = 0;
  } else {
    const desiredVz = -targetForwardSpeed;
    if (p.vz > desiredVz) {
      p.vz = desiredVz;
    } else {
      p.vz += (desiredVz - p.vz) * Math.min(1, 6 * dt);
    }
    if (!p.sliding) {
      const targetVx = steerX * PHYSICS.STEER_SPEED;
      const airAccel = p.wallKickTimer > 0.11 ? 11.5 : PHYSICS.AIR_ACCEL;
      const accel = p.grounded ? Math.abs(steerX) > 0.05 ? PHYSICS.GROUND_ACCEL : PHYSICS.GROUND_FRICTION : Math.abs(steerX) > 0.05 ? airAccel : PHYSICS.AIR_FRICTION;
      const factor = Math.min(1, accel * dt);
      p.vx += (targetVx - p.vx) * factor;
    }
  }
  p.wallRunning = false;
  p.wallSide = 0;
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !underLowGate) {
    p.jumpBufferTimer = 0;
    p.coyoteTimer = 0;
    p.grounded = false;
    p.fromJumpPad = false;
    p.ridingLiftId = null;
    p.ridingRotPlatId = null;
    p.ridingSlideId = null;
    p.ridingDiscId = null;
    p.sliding = false;
    p.vy = PHYSICS.JUMP_VEL;
    events.onJump();
  } else if (allowControl && !p.grounded && p.coyoteTimer <= 0 && p.jumpBufferTimer > 0 && p.wallCooldown <= 0) {
    const wallHit = findNearbyWall(course, p, PHYSICS.WALLKICK_PROXIMITY, true);
    if (wallHit) {
      p.jumpBufferTimer = 0;
      p.wallCooldown = 0.05;
      p.sameWallCooldown = 0.22;
      p.lastWallFaceKey = wallHit.faceKey;
      p.wallKickTimer = 0.21;
      p.wallNormalX = wallHit.normalX;
      p.wallNormalZ = wallHit.normalZ;
      p.sliding = false;
      p.fromJumpPad = false;
      p.vy = PHYSICS.WALLKICK_UP;
      const kickDirX = wallHit.normalX !== 0 ? wallHit.normalX : Math.abs(steerX) > 0.1 ? Math.sign(steerX) : p.x >= 0 ? -1 : 1;
      p.vx = kickDirX * PHYSICS.WALLKICK_OUT + steerX * 4.4;
      p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
      events.onWallKick();
    } else if (p.doubleJumpAvailable) {
      p.jumpBufferTimer = 0;
      p.doubleJumpAvailable = false;
      p.fromJumpPad = false;
      p.vy = PHYSICS.DOUBLE_JUMP_VEL;
      if (Math.abs(steerX) > 0.08) {
        p.vx = p.vx * 0.35 + steerX * PHYSICS.STEER_SPEED * 0.65;
      }
      p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
      events.onDoubleJump();
    }
  }
  if (!p.grounded && p.vy > 4 && !input.jumpHeld && p.wallKickTimer <= 0 && p.jumpPadCooldown <= 0 && !p.fromJumpPad) {
    p.vy -= PHYSICS.GRAVITY * 0.48 * dt;
  }
  if (!p.grounded) {
    p.vy -= PHYSICS.GRAVITY * dt;
    if (p.vy <= 0) {
      p.fromJumpPad = false;
    }
    if (p.vy < -34) p.vy = -34;
    if (allowControl && p.vy < -0.8 && p.wallKickTimer <= 0) {
      const slideWall = findNearbyWall(course, p, PHYSICS.WALL_SLIDE_PROXIMITY, false);
      if (slideWall) {
        if (p.vy < PHYSICS.WALL_SLIDE_MAX_FALL) {
          p.vy = PHYSICS.WALL_SLIDE_MAX_FALL;
        }
        p.wallRunning = true;
        const rightX = Math.cos(cameraYaw);
        const rightZ = -Math.sin(cameraYaw);
        const dotR = slideWall.normalX * rightX + slideWall.normalZ * rightZ;
        p.wallSide = dotR < 0 ? 1 : -1;
        p.wallStepTimer += dt;
        if (p.wallStepTimer >= 0.22) {
          p.wallStepTimer = 0;
          events.onWallRunStep();
        }
      }
    }
  }
  const prevX = p.x;
  const prevY = p.y;
  const prevZ = p.z;
  p.x += p.vx * dt;
  p.z += p.vz * dt;
  const playerHeight = p.sliding ? PHYSICS.SLIDE_HEIGHT : PHYSICS.STAND_HEIGHT;
  for (const gate of course.lowGates) {
    const beamBottom = gate.floorY + gate.clearanceY;
    const beamTop = beamBottom + gate.beamHeight;
    const playerBottom = p.y;
    const playerTop = p.y + playerHeight;
    const overlapsY = playerTop > beamBottom && playerBottom < beamTop;
    const overlapsX = Math.abs(p.x - gate.cx) < gate.width * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfD = gate.depth * 0.5 + PHYSICS.PLAYER_RADIUS;
    const overlapsZ = Math.abs(p.z - gate.cz) < halfD;
    if (overlapsY && overlapsX && overlapsZ) {
      if (prevZ >= gate.cz) {
        p.z = gate.cz + halfD + 0.01;
      } else {
        p.z = gate.cz - halfD - 0.01;
      }
      p.vz = 0;
    }
  }
  for (const wall of course.wallPanels) {
    const halfW = wall.w * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfH = wall.h * 0.5;
    const halfD = wall.d * 0.5 + PHYSICS.PLAYER_RADIUS;
    if (p.y + playerHeight > wall.cy - halfH + 0.05 && p.y < wall.cy + halfH - 0.05 && Math.abs(p.x - wall.cx) < halfW && Math.abs(p.z - wall.cz) < halfD) {
      const sgn = Math.sign(prevX - wall.cx || p.x - wall.cx || (p.x >= 0 ? -1 : 1));
      p.x = wall.cx + sgn * (halfW + 5e-3);
      if (sgn > 0 && p.vx < 0 || sgn < 0 && p.vx > 0) p.vx = 0;
    }
  }
  p.y += p.vy * dt;
  const hr = course.heartRing;
  if (!p.heartRingCleared && prevZ >= hr.z && p.z <= hr.z && p.vy < -0.5) {
    const frac = (prevZ - hr.z) / Math.max(1e-5, prevZ - p.z);
    const ix = prevX + (p.x - prevX) * frac;
    const iy = prevY + (p.y - prevY) * frac;
    const centerY = iy + 0.85;
    const nx = (ix - hr.x) / hr.radiusX;
    const ny = (centerY - hr.y) / hr.radiusY;
    if (nx * nx + ny * ny <= 1) {
      p.heartRingCleared = true;
      p.heartRingBonus = hr.bonusPoints;
      p.trickScore += hr.bonusPoints;
      events.onHeartRingPass(hr.bonusPoints);
    }
  }
  if (p.barHitCooldown <= 0) {
    for (const bar of course.spinningBars) {
      const barBot = bar.cy - bar.radius;
      const barTop = bar.cy + bar.radius;
      if (p.y + playerHeight < barBot || p.y > barTop) continue;
      const dirX = Math.cos(bar.angle);
      const dirZ = -Math.sin(bar.angle);
      const halfLen = bar.length * 0.5;
      const relX = p.x - bar.cx;
      const relZ = p.z - bar.cz;
      const proj = Math.max(-halfLen, Math.min(halfLen, relX * dirX + relZ * dirZ));
      const closestX = bar.cx + dirX * proj;
      const closestZ = bar.cz + dirZ * proj;
      const dx = p.x - closestX;
      const dz = p.z - closestZ;
      const dist = Math.hypot(dx, dz);
      if (dist < bar.radius + PHYSICS.PLAYER_RADIUS) {
        const sweepSgn = Math.sign(bar.angularSpeed * (proj >= 0 ? 1 : -1)) || 1;
        const sideSgn = Math.abs(dx) > 0.08 ? Math.sign(dx) : dirZ * sweepSgn !== 0 ? Math.sign(dirZ * sweepSgn) : p.x >= bar.cx ? 1 : -1;
        p.x += sideSgn * 0.42;
        p.vx = sideSgn * 10.8;
        p.vy = Math.max(p.vy, 6.4);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.barHitCooldown = 0.36;
        events.onBarBump();
        break;
      }
    }
  }
  if (p.pendulumHitCooldown <= 0) {
    const pCenterY = p.y + playerHeight * 0.5;
    for (const pend of course.pendulums) {
      const dx = p.x - pend.bobX;
      const dy = pCenterY - pend.bobY;
      const dz = p.z - pend.bobZ;
      const minDist = pend.bobRadius + PHYSICS.PLAYER_RADIUS + 0.12;
      if (Math.abs(dz) > minDist + 0.3) continue;
      const dist = Math.hypot(dx, dy * 0.7, dz);
      if (dist < minDist) {
        const pushX = Math.abs(dx) > 0.05 ? Math.sign(dx) : Math.cos(pend.angle) >= 0 ? 1 : -1;
        p.x += pushX * 0.45;
        p.vx = pushX * 11.4;
        p.vy = Math.max(p.vy, 6.8);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.airTrickAvailable = true;
        p.pendulumHitCooldown = 0.38;
        events.onPendulumBump();
        break;
      }
    }
  }
  if (p.bumperHitCooldown <= 0) {
    for (const bmp of course.bumpers) {
      if (p.y + playerHeight < bmp.baseY || p.y > bmp.baseY + bmp.height) continue;
      const dx = p.x - bmp.x;
      const dz = p.z - bmp.z;
      const dist = Math.hypot(dx, dz);
      const minDist = bmp.radius + PHYSICS.PLAYER_RADIUS;
      if (dist < minDist) {
        const sideSgn = Math.abs(dx) > 0.05 ? Math.sign(dx) : p.x >= 0 ? -1 : 1;
        p.x = bmp.x + sideSgn * (minDist + 0.16);
        p.vx = sideSgn * (bmp.bounceSpeed * 1.12);
        p.vy = Math.max(p.vy, bmp.bounceVy);
        if (allowControl) p.vz = Math.min(p.vz, -PHYSICS.AUTO_DASH_SPEED);
        p.grounded = false;
        p.fromJumpPad = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.doubleJumpAvailable = true;
        p.airTrickAvailable = true;
        p.bumperHitCooldown = 0.25;
        bmp.hitPulse = 1;
        events.onBumperBounce();
        break;
      }
    }
  }
  if (p.jumpPadCooldown <= 0) {
    for (const pad of course.jumpPads) {
      const distXZ = Math.hypot(p.x - pad.x, p.z - pad.z);
      const yTol = pad.isSkyPad ? 1.15 : 0.95;
      const inRangeY = Math.abs(p.y - pad.y) <= yTol || prevY >= pad.y - 0.5 && p.y <= pad.y + yTol;
      if (distXZ <= pad.radius + PHYSICS.PLAYER_RADIUS * 0.8 && inRangeY) {
        p.y = pad.y + 0.2;
        p.vy = pad.launchVy;
        if (allowControl) {
          if (pad.isSkyPad && pad.boostFwd === void 0) {
            p.boostTimer = 0;
            p.vz = -PHYSICS.AUTO_DASH_SPEED;
          } else {
            p.vz = Math.min(
              p.vz,
              -(pad.boostFwd ? Math.max(PHYSICS.AUTO_DASH_SPEED, pad.boostFwd) : PHYSICS.AUTO_DASH_SPEED)
            );
          }
        }
        p.grounded = false;
        p.fromJumpPad = true;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
        p.sliding = false;
        p.coyoteTimer = 0;
        p.doubleJumpAvailable = true;
        if (!p.airTrickActive) {
          p.airTrickAvailable = true;
        }
        p.jumpPadCooldown = 0.28;
        p.lastLandedY = pad.y;
        events.onJumpPad(Boolean(pad.isSkyPad), Boolean(pad.isFinalSkyPad));
        break;
      }
    }
  }
  const settlePendingAirTricks = (landedFloor, isGoldenLedge, settledInAir) => {
    if (!p.airTrickPendingLanding) return;
    p.airTrickPendingLanding = false;
    p.airTrickActive = false;
    const reward = computeAirTrickReward(p, landedFloor, isGoldenLedge);
    p.trickChain = reward.nextChain;
    p.trickScore += reward.total;
    p.trickOnlyScore += reward.total;
    if (p.trickChain > p.maxTrickChain) {
      p.maxTrickChain = p.trickChain;
    }
    p.lastTrickLandY = p.y;
    p.lastTrickFloor = landedFloor;
    events.onAirTrickLand(
      reward.total,
      p.trickChain,
      landedFloor,
      landedFloor,
      reward.chainBonus,
      reward.goldenBonus,
      reward.spinCount,
      reward.airTime,
      reward.multiSpinBonus,
      settledInAir
    );
  };
  const ground = queryGroundBelow(course, p.x, Math.max(prevY, p.y), p.z);
  p.groundBelowY = ground ? ground.topY : null;
  if (ground && p.vy <= 0.8 && p.y <= ground.topY + 0.24 && prevY >= ground.topY - PHYSICS.STEP_UP_TOLERANCE - 0.38) {
    const impactSpeed = -p.vy;
    const wasAirborne = !p.grounded;
    const prevFloor = p.currentSection;
    p.y = ground.topY;
    p.vy = 0;
    p.grounded = true;
    p.fromJumpPad = false;
    p.wallRunning = false;
    p.wallSide = 0;
    p.sameWallCooldown = 0;
    p.lastWallFaceKey = "";
    p.coyoteTimer = PHYSICS.COYOTE_TIME;
    p.doubleJumpAvailable = true;
    p.airTrickAvailable = true;
    p.airTrickBufferTimer = 0;
    p.ridingLiftId = ground.liftId;
    p.ridingRotPlatId = ground.rotPlatId;
    p.ridingSlideId = ground.slideId;
    p.ridingDiscId = ground.discId;
    if (ground.rampId && ground.rampBoostSpeed) {
      const wasBoosted = p.boostTimer > 0.4;
      p.boostTimer = 0.75;
      if (allowControl) {
        p.vz = Math.min(p.vz, -Math.max(PHYSICS.AUTO_DASH_SPEED, ground.rampBoostSpeed));
      }
      if (!wasBoosted) {
        events.onBoostRamp();
      }
      if (ground.rampEndZ !== void 0 && p.z <= ground.rampEndZ + 0.8 && ground.rampLaunchVy) {
        p.grounded = false;
        p.vy = ground.rampLaunchVy;
        if (allowControl) {
          p.vz = Math.min(p.vz, -Math.max(PHYSICS.AUTO_DASH_SPEED, ground.rampBoostSpeed));
        }
        p.coyoteTimer = 0;
        p.lastLandedY = ground.topY;
      }
    }
    if (ground.topY > p.maxLandedAltitude) {
      p.maxLandedAltitude = ground.topY;
    }
    const landedFloor = Math.max(1, Math.min(course.totalFloors, ground.section));
    if (wasAirborne) {
      if (p.airTrickPendingLanding) {
        settlePendingAirTricks(landedFloor, Boolean(ground.isGoldenLedge), false);
      } else if (landedFloor < prevFloor) {
        p.trickChain = 0;
      }
      p.airTime = 0;
      p.airSpinCount = 0;
      p.lastLandedY = ground.topY;
      if (impactSpeed > 3.5) {
        p.landTimer = 0.16;
        events.onLand(impactSpeed);
      }
    }
    p.currentSection = landedFloor;
  } else {
    if (p.grounded) {
      const under = queryGroundBelow(course, p.x, p.y, p.z);
      if (!under || Math.abs(under.topY - p.y) > 0.45) {
        p.grounded = false;
        p.ridingLiftId = null;
        p.ridingRotPlatId = null;
        p.ridingSlideId = null;
        p.ridingDiscId = null;
      }
    }
    if (!p.grounded) {
      p.currentSection = getFloorFromY(p.y, course.floorHeights);
    }
  }
  for (const plat of course.platforms) {
    if (p.y >= plat.topY - 0.18) continue;
    const botY = plat.topY - (plat.buildingHeight ?? plat.topY + 20);
    if (p.y + playerHeight <= botY) continue;
    const halfW = plat.w * 0.5 + PHYSICS.PLAYER_RADIUS;
    const halfD = plat.d * 0.5 + PHYSICS.PLAYER_RADIUS;
    if (Math.abs(p.x - plat.cx) < halfW && Math.abs(p.z - plat.cz) < halfD) {
      const sgn = Math.sign(prevX - plat.cx || p.x - plat.cx || 1);
      p.x = plat.cx + sgn * (halfW + 0.01);
      if (sgn > 0 && p.vx < 0 || sgn < 0 && p.vx > 0) p.vx = 0;
    }
  }
  const hSpeed = Math.hypot(p.vx, p.vz);
  if (hSpeed > 0.55) {
    const targetYaw = Math.atan2(-p.vx, -p.vz);
    let diff = targetYaw - p.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.facingYaw += diff * Math.min(1, 14 * dt);
  }
  if (p.grounded && !p.sliding && hSpeed > 2) {
    p.stepTimer += dt * (hSpeed / PHYSICS.RUN_SPEED);
    if (p.stepTimer >= 0.25) {
      p.stepTimer = 0;
      events.onFootstep();
    }
  } else {
    p.stepTimer = 0.12;
  }
  p.altitude = Math.max(0, p.y);
  if (p.z <= course.goalZ) {
    const goalFloor = p.grounded ? Math.max(1, Math.min(course.totalFloors, p.currentSection)) : getFloorFromY(p.y, course.floorHeights);
    if (p.airTrickPendingLanding) {
      settlePendingAirTricks(goalFloor, false, !p.grounded);
    }
    p.airTime = 0;
    p.airSpinCount = 0;
    const tier = goalFloor >= 5 ? "gold" : goalFloor >= 3 ? "silver" : "bronze";
    p.goalFloor = goalFloor;
    p.goalTier = tier;
    p.currentSection = goalFloor;
    p.action = "goal";
    events.onGoal(tier, goalFloor);
    return;
  }
  if (p.y < -5.5) {
    respawnNearCurrentZ(p, course);
    events.onRespawn(1);
    return;
  }
  if (p.airTrickActive) {
    p.action = "trick";
  } else if (p.wallRunning) {
    p.action = "wallrun";
  } else if (p.wallKickTimer > 0) {
    p.action = "wallkick";
  } else if (p.sliding) {
    p.action = "slide";
  } else if (!p.grounded) {
    if (p.vy > 1.2) {
      p.action = !p.doubleJumpAvailable ? "doublejump" : "jump";
    } else {
      p.action = "fall";
    }
  } else if (p.landTimer > 0 && hSpeed < 2.2) {
    p.action = "land";
  } else if (hSpeed > 0.7) {
    p.action = "run";
  } else {
    p.action = "idle";
  }
}

// src/shaderWarmup.ts
import * as THREE4 from "three";
async function warmupShaders(renderer, scene, camera, textures = []) {
  const saved = [];
  const liveLights = /* @__PURE__ */ new Set();
  scene.traverseVisible((obj) => {
    if (obj instanceof THREE4.Light) liveLights.add(obj);
  });
  try {
    scene.traverse((obj) => {
      if (obj instanceof THREE4.Light) {
        if (obj.visible && !liveLights.has(obj)) {
          saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
          obj.visible = false;
        }
        return;
      }
      if (obj instanceof THREE4.Camera) return;
      if (!obj.visible || obj.frustumCulled) {
        saved.push({ obj, visible: obj.visible, frustumCulled: obj.frustumCulled });
        obj.visible = true;
        obj.frustumCulled = false;
      }
    });
    for (const tex of textures) {
      renderer.initTexture(tex);
    }
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  } finally {
    for (const entry of saved) {
      entry.obj.visible = entry.visible;
      entry.obj.frustumCulled = entry.frustumCulled;
    }
  }
}

// src/main.ts
var BEST_STORAGE_KEY = "kohaku_parkour_straight5_480m_best_v1";
function isBetterRecord(next, prev) {
  if (!prev) return true;
  if (next.trickScore > prev.trickScore) return true;
  if (next.trickScore === prev.trickScore) {
    if (next.goalFloor > prev.goalFloor) return true;
    if (next.goalFloor === prev.goalFloor && next.time < prev.time) return true;
  }
  return false;
}
function goalFloorBadgeText(floor) {
  return `\u{1F3C6} ${floor}F \u30B4\u30FC\u30EB\u9054\u6210\uFF01`;
}
function formatBestText(rec) {
  return `480m\u81EA\u5DF1\u30D9\u30B9\u30C8\uFF1A${rec.goalFloor}F\u30B4\u30FC\u30EB / ${rec.trickScore.toLocaleString()}\u70B9 / ${rec.time.toFixed(2)}\u79D2`;
}
var KohakuParkourGame = class {
  canvas;
  renderer;
  scene;
  camera;
  dirLight;
  timer = new THREE5.Timer();
  course = buildCourseData();
  world;
  kohaku;
  camCtrl;
  input = new ParkourInput();
  audio = new ParkourAudio();
  player;
  screen = "title";
  paused = false;
  elapsed = 0;
  countdownTimer = 0;
  goBannerTimer = 0;
  lastCountdownStep = -1;
  bestRecord = null;
  accumulator = 0;
  fixedDt = 1 / 60;
  toastTimer = 0;
  trickPopupTimer = 0;
  heartBannerTimer = 0;
  worldTime = 0;
  // DOM elements
  titleScreen = document.getElementById("title-screen");
  startBtn = document.getElementById("start-btn");
  titleBestEl = document.getElementById("title-best");
  hudEl = document.getElementById("hud");
  hudDistEl = document.getElementById("hud-dist");
  hudSecEl = document.getElementById("hud-sec");
  hudMultEl = document.getElementById("hud-mult");
  hudTimeEl = document.getElementById("hud-time");
  hudTrickEl = document.getElementById("hud-trick");
  hudChainEl = document.getElementById("hud-chain");
  airTrickLiveEl = document.getElementById("air-trick-live");
  heartBannerEl = document.getElementById("heart-banner");
  countdownOverlayEl = document.getElementById("countdown-overlay");
  countdownTextEl = document.getElementById("countdown-text");
  statusToastEl = document.getElementById("status-toast");
  trickPopupEl = document.getElementById("trick-popup");
  controlHintEl = document.getElementById("control-hint");
  btnMute = document.getElementById("btn-mute");
  btnRestart = document.getElementById("btn-restart");
  goalScreen = document.getElementById("goal-screen");
  goalTierBadge = document.getElementById("goal-tier-badge");
  goalTitleEl = document.getElementById("goal-title");
  goalFloorEl = document.getElementById("goal-floor");
  goalTrickEl = document.getElementById("goal-trick");
  goalTimeEl = document.getElementById("goal-time");
  goalBreakdownTrickEl = document.getElementById("goal-breakdown-trick");
  goalBreakdownHeartEl = document.getElementById("goal-breakdown-heart");
  goalBestValEl = document.getElementById("goal-best-val");
  goalNewBestEl = document.getElementById("goal-new-best");
  retryBtn = document.getElementById("retry-btn");
  titleBackBtn = document.getElementById("title-back-btn");
  physicsEvents;
  constructor() {
    this.canvas = document.getElementById("game-canvas");
    this.renderer = new THREE5.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE5.SRGBColorSpace;
    this.renderer.toneMapping = THREE5.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE5.PCFShadowMap;
    this.scene = new THREE5.Scene();
    this.scene.background = new THREE5.Color("#80ccff");
    this.scene.fog = new THREE5.Fog("#9cdfff", 190, 720);
    this.camera = new THREE5.PerspectiveCamera(
      67,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.2,
      1650
    );
    this.camCtrl = new ParkourCamera(this.camera);
    const hemi = new THREE5.HemisphereLight(14414847, 15911325, 1.35);
    this.scene.add(hemi);
    this.dirLight = new THREE5.DirectionalLight(16774885, 2.2);
    this.dirLight.position.set(24, 52, 24);
    this.dirLight.castShadow = true;
    const isMobile = window.matchMedia?.("(pointer: coarse)").matches;
    this.dirLight.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 150;
    const frustum = 32;
    this.dirLight.shadow.camera.left = -frustum;
    this.dirLight.shadow.camera.right = frustum;
    this.dirLight.shadow.camera.top = frustum;
    this.dirLight.shadow.camera.bottom = -frustum;
    this.dirLight.shadow.bias = -5e-4;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);
    const rim = new THREE5.DirectionalLight(8377599, 0.55);
    rim.position.set(-28, 22, -32);
    this.scene.add(rim);
    this.player = createInitialPlayerState(this.course);
    this.physicsEvents = {
      onJump: () => this.audio.play("jump", { volume: 0.72, jitter: 0.05 }),
      onDoubleJump: () => {
        this.audio.play("doublejump", { volume: 0.8, jitter: 0.04 });
        this.kohaku.triggerBurst(this.player.x, this.player.y, this.player.z, 61695);
      },
      onAirTrickStart: (spinCount) => {
        this.audio.play("trick", {
          volume: 0.8,
          rate: Math.min(1.55, 0.96 + (spinCount - 1) * 0.08)
        });
        this.kohaku.triggerBurst(
          this.player.x,
          this.player.y + 0.5,
          this.player.z,
          spinCount >= 3 ? 16732067 : 16769101
        );
      },
      onAirTrickLand: (points, chain, floor, floorMult, chainBonus, goldenBonus, spinCount, airTime, multiSpinBonus, settledInAir) => {
        this.audio.play("trickLand", {
          volume: goldenBonus > 0 || spinCount >= 3 ? 0.94 : 0.85,
          rate: Math.min(
            1.55,
            (goldenBonus > 0 ? 1.12 : 0.96) + floorMult * 0.05 + (spinCount - 1) * 0.05
          )
        });
        const spinTag = `${spinCount}\u56DE\u8EE2\u30FB\u6EDE\u7A7A${airTime.toFixed(1)}\u79D2`;
        const chainTag = chain > 1 ? ` + ${chain}\u9023\u7D9A(+${chainBonus.toLocaleString()})` : "";
        const multiTag = multiSpinBonus > 0 ? ` + \u9023\u767A(+${multiSpinBonus.toLocaleString()})` : "";
        if (goldenBonus > 0) {
          this.kohaku.triggerBurst(this.player.x, this.player.y + 0.3, this.player.z, 16766720);
          this.showTrickPopup(
            `\u{1F451} \u9EC4\u91D1\u8DB3\u5834 ${spinTag}\uFF01 +${points.toLocaleString()}\u70B9 (\xD7${floorMult} + \u9EC4\u91D1+${goldenBonus.toLocaleString()}${multiTag}${chainTag})`,
            true
          );
        } else if (settledInAir) {
          this.showTrickPopup(
            `\u2728 \u7A7A\u4E2D\u30B4\u30FC\u30EB\u7CBE\u7B97 ${spinTag}\uFF01 +${points.toLocaleString()}\u70B9 (${floor}F\xD7${floorMult}${multiTag}${chainTag})`,
            true
          );
        } else {
          this.showTrickPopup(
            `\u{1F300} ${spinTag}\uFF01 +${points.toLocaleString()}\u70B9 (${floor}F\xD7${floorMult}${multiTag}${chainTag})`,
            spinCount >= 3
          );
        }
      },
      onJumpPad: (isSkyPad, isFinalSkyPad) => {
        this.audio.play("jumppad", {
          volume: isFinalSkyPad ? 0.95 : isSkyPad ? 0.88 : 0.82,
          rate: isFinalSkyPad ? 1.25 : isSkyPad ? 1.12 : 1
        });
        this.kohaku.triggerBurst(
          this.player.x,
          this.player.y,
          this.player.z,
          isFinalSkyPad ? 16732067 : isSkyPad ? 16766720 : 16769101
        );
        if (isFinalSkyPad) {
          this.showToast("\u{1F496} \u6700\u7D42\u5927\u30B8\u30E3\u30F3\u30D7\uFF01\u9AD8\u7A7A\u30CF\u30FC\u30C8\u30EA\u30F3\u30B0\u3092\u4E0A\u304B\u3089\u304F\u3050\u308C\uFF01", "pink");
        } else if (isSkyPad) {
          this.showToast("\u2B50 \u9AD8\u7A7A\u30B8\u30E3\u30F3\u30D7\u53F0\uFF01\u9023\u7D9A\u56DE\u8EE2\uFF06\u4E0A\u7A7A\u3078\uFF01", "gold");
        } else {
          this.showToast("\u3070\u306D\u5E8A\u30B8\u30E3\u30F3\u30D7\uFF01\u4E0A\u306E\u5C64\u3078\uFF01", "gold");
        }
      },
      onHeartRingPass: (bonusPoints) => {
        this.audio.playHeartCelebration();
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.6, this.player.z, 16732067);
        this.world.triggerHeartCelebration(this.player.x, this.player.y, this.player.z);
        this.heartBannerEl.textContent = `\u{1F496} \u30CF\u30FC\u30C8\u30EA\u30F3\u30B0\u7A81\u7834\uFF01 +${bonusPoints.toLocaleString()}\u70B9\uFF01\uFF01`;
        this.heartBannerEl.classList.add("show");
        this.heartBannerTimer = 3.2;
        this.showToast("\u{1F389} 100\u4E07\u70B9\u30DC\u30FC\u30CA\u30B9\u7372\u5F97\uFF01\u305D\u306E\u307E\u307E\u30B4\u30FC\u30EB\u3078\uFF01", "pink");
      },
      onBoostRamp: () => {
        this.audio.play("boost", { volume: 0.78 });
        this.showToast("\u659C\u9762\u30C0\u30C3\u30B7\u30E5\uFF01\u4E0A\u5C64\u3078\u4E57\u308A\u63DB\u3048\uFF01", "orange");
      },
      onWallRunStart: () => {
        this.audio.play("wallrun", { volume: 0.6 });
      },
      onWallRunStep: () => this.audio.play("wallrun", { volume: 0.42, jitter: 0.08 }),
      onWallKick: () => {
        this.audio.play("wallkick", { volume: 0.84, jitter: 0.05 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.4, this.player.z, 61695);
        this.showToast("\u58C1\u30AD\u30C3\u30AF\u4E0A\u6607\uFF01", "cyan");
      },
      onBarBump: () => {
        this.audio.play("jumppad", { volume: 0.68, rate: 1.35 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 16751150);
        this.showToast("\u30DC\u30E8\u30E8\u30F3\uFF01\u56DE\u8EE2\u68D2\u306B\u5F3E\u304B\u308C\u305F\uFF01", "orange");
      },
      onPendulumBump: () => {
        this.audio.play("jumppad", { volume: 0.72, rate: 1.25 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 16735787);
        this.showToast("\u30DD\u30E8\u30FC\u30F3\uFF01\u632F\u308A\u5B50\u306B\u5F3E\u304B\u308C\u305F\uFF01", "orange");
      },
      onBumperBounce: () => {
        this.audio.play("jumppad", { volume: 0.78, rate: 1.48 });
        this.kohaku.triggerBurst(this.player.x, this.player.y + 0.5, this.player.z, 1499360);
        this.showToast("\u30DD\u30E8\u30FC\u30F3\uFF01\u30D0\u30F3\u30D1\u30FC\u3067\u5F3E\u3093\u3060\uFF01", "cyan");
      },
      onSlideStart: () => this.audio.play("slide", { volume: 0.72 }),
      onLand: (spd) => this.audio.play("land", {
        volume: Math.min(0.85, 0.35 + spd * 0.03),
        jitter: 0.06
      }),
      onFootstep: () => this.audio.play("step", { volume: 0.36, jitter: 0.1 }),
      onCheckpoint: () => {
      },
      onRespawn: () => {
        this.audio.play("fall", { volume: 0.72 });
        this.showToast("\u30B3\u30FC\u30B9\u5FA9\u5E30\uFF01\u305D\u306E\u307E\u307E\u524D\u3078\u30C0\u30C3\u30B7\u30E5\uFF01", "orange");
        if (this.countdownTimer <= 0 && this.goBannerTimer <= 0) {
          this.hideCountdownOverlay();
        }
        this.camCtrl.snapToPlayer(this.player);
      },
      onGoal: (tier, goalFloor) => this.handleGoalReached(tier, goalFloor)
    };
    this.bindUi();
    this.onResize();
    window.addEventListener("resize", () => this.onResize());
    this.canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.paused = true;
    });
    this.canvas.addEventListener("webglcontextrestored", () => {
      this.paused = false;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.accumulator = 0;
      }
    });
  }
  async init() {
    this.world = buildPortTownWorld(this.scene, this.course);
    this.kohaku = new KohakuCharacter(this.scene);
    const [, , savedBest] = await Promise.all([
      this.kohaku.load(),
      this.audio.init(),
      loadState(BEST_STORAGE_KEY, null)
    ]);
    if (savedBest && typeof savedBest === "object" && Number.isFinite(savedBest.goalFloor) && Number.isFinite(savedBest.time)) {
      this.bestRecord = {
        goalFloor: Math.max(1, Math.min(5, Math.round(savedBest.goalFloor))),
        trickScore: Number.isFinite(savedBest.trickScore) ? savedBest.trickScore : 0,
        time: savedBest.time,
        tier: savedBest.tier ?? "bronze"
      };
      this.updateTitleBest();
    }
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    await warmupShaders(this.renderer, this.scene, this.camera, this.world.textures);
    this.startBtn.textContent = "\u30B9\u30BF\u30FC\u30C8";
    this.startBtn.disabled = false;
    this.startBtn.dataset.gate = "ready";
    this.btnMute.textContent = this.audio.isMuted() ? "\u{1F507}" : "\u{1F50A}";
    this.exposeWindowGame();
    this.loop();
  }
  bindUi() {
    this.startBtn.addEventListener("click", () => {
      if (this.startBtn.disabled) return;
      this.startRun();
    });
    this.retryBtn.addEventListener("click", () => {
      this.startRun();
    });
    this.titleBackBtn.addEventListener("click", () => {
      this.showTitle();
    });
    this.btnMute.addEventListener("click", () => {
      const muted = this.audio.toggleMute();
      this.btnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
    });
    this.btnRestart.addEventListener("click", () => {
      if (this.screen === "playing") {
        this.startRun();
      }
    });
  }
  updateTitleBest() {
    if (this.bestRecord) {
      this.titleBestEl.textContent = formatBestText(this.bestRecord);
      this.titleBestEl.classList.remove("hidden");
    } else {
      this.titleBestEl.classList.add("hidden");
    }
  }
  showTitle() {
    this.screen = "title";
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    this.titleScreen.classList.remove("hidden");
    this.hudEl.classList.remove("visible");
    this.goalScreen.classList.remove("visible");
    this.input.setTouchControlsVisible(false);
    this.updateTitleBest();
  }
  refreshControlHint() {
    if (this.input.usingTouch) {
      this.controlHintEl.textContent = "\u81EA\u52D516m/s \uFF5C \u5DE6\u30B9\u30C6\u30A3\u30C3\u30AF:\u64CD\u8235 \uFF5C \u30B8\u30E3\u30F3\u30D7:\u58C1\u8E74/2\u6BB5 \uFF5C \u7A7A\u4E2D\u30B9\u30E9\u30A4\u30C9\u9023\u6253:\u9023\u7D9A\u56DE\u8EE2";
      this.controlHintEl.classList.add("mobile-mode");
    } else {
      this.controlHintEl.textContent = "\u81EA\u52D516m/s \uFF5C A/D\u30FB\u2190/\u2192:\u5DE6\u53F3\u64CD\u8235 \uFF5C Space:\u30B8\u30E3\u30F3\u30D7(\u58C1\u8E74/2\u6BB5) \uFF5C Shift:\u30B9\u30E9\u30A4\u30C9/\u7A7A\u4E2D\u56DE\u8EE2\u9023\u767A \uFF5C R:\u518D\u6311\u6226";
      this.controlHintEl.classList.remove("mobile-mode");
    }
    this.controlHintEl.classList.remove("hidden");
  }
  startRun() {
    this.audio.unlockAndStartBgm();
    this.screen = "playing";
    this.paused = false;
    this.elapsed = 0;
    this.countdownTimer = 2.4;
    this.goBannerTimer = 0;
    this.lastCountdownStep = 4;
    this.trickPopupTimer = 0;
    this.trickPopupEl.className = "";
    this.heartBannerTimer = 0;
    this.heartBannerEl.className = "";
    this.airTrickLiveEl.className = "";
    this.countdownOverlayEl.style.display = "flex";
    this.countdownTextEl.textContent = "3";
    this.countdownTextEl.className = "show";
    this.player = createInitialPlayerState(this.course);
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    this.titleScreen.classList.add("hidden");
    this.goalScreen.classList.remove("visible");
    this.hudEl.classList.add("visible");
    this.input.setTouchControlsVisible(true);
    this.refreshControlHint();
    this.updateHud();
    this.syncWindowState();
  }
  hideCountdownOverlay() {
    this.countdownTextEl.className = "";
    this.countdownTextEl.textContent = "";
    this.countdownOverlayEl.style.display = "none";
  }
  handleGoalReached(tier, goalFloor) {
    this.screen = "gameover";
    this.audio.play("goal", { volume: 0.88 });
    this.input.setTouchControlsVisible(false);
    this.controlHintEl.classList.add("hidden");
    this.airTrickLiveEl.classList.remove("show");
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    const record = {
      goalFloor,
      trickScore: this.player.trickScore,
      time: Math.round(this.elapsed * 100) / 100,
      tier
    };
    const isNewBest = isBetterRecord(record, this.bestRecord);
    if (isNewBest) {
      this.bestRecord = record;
      void saveState(BEST_STORAGE_KEY, record);
    }
    this.goalTierBadge.textContent = this.player.heartRingCleared ? `\u{1F496} ${goalFloor}F \u30B4\u30FC\u30EB & \u30CF\u30FC\u30C8\u7A81\u7834\uFF01` : goalFloorBadgeText(goalFloor);
    this.goalTierBadge.className = `goal-tier-badge ${tier}`;
    this.goalTitleEl.textContent = this.player.heartRingCleared ? "\u{1F496} \u30CF\u30FC\u30C8\u7A81\u7834\u30B4\u30FC\u30EB\uFF01" : `${goalFloor}F \u30B4\u30FC\u30EB\uFF01`;
    this.goalFloorEl.textContent = `${goalFloor}F (\xD7${goalFloor})`;
    this.goalTrickEl.textContent = `${record.trickScore.toLocaleString()}\u70B9`;
    this.goalTimeEl.textContent = `${record.time.toFixed(2)}\u79D2`;
    this.goalBreakdownTrickEl.textContent = `${this.player.trickOnlyScore.toLocaleString()}\u70B9`;
    if (this.player.heartRingCleared) {
      this.goalBreakdownHeartEl.textContent = `+${this.player.heartRingBonus.toLocaleString()}\u70B9\uFF08\u9054\u6210\uFF01\uFF09`;
      this.goalBreakdownHeartEl.style.color = "#ffe04d";
    } else {
      this.goalBreakdownHeartEl.textContent = "\u672A\u9054\u6210 (0\u70B9)";
      this.goalBreakdownHeartEl.style.color = "#b8c8dc";
    }
    this.goalBestValEl.textContent = this.bestRecord ? `${this.bestRecord.goalFloor}F / ${this.bestRecord.trickScore.toLocaleString()}\u70B9 / ${this.bestRecord.time.toFixed(2)}\u79D2` : "--";
    this.goalNewBestEl.classList.toggle("hidden", !isNewBest);
    this.goalScreen.classList.add("visible");
    this.syncWindowState();
  }
  showToast(text, tone = "orange") {
    this.statusToastEl.textContent = text;
    this.statusToastEl.className = `show ${tone}`;
    this.toastTimer = 1.65;
  }
  showTrickPopup(text, isGolden = false) {
    this.trickPopupEl.textContent = text;
    this.trickPopupEl.className = isGolden ? "show golden" : "show";
    this.trickPopupTimer = isGolden ? 2.4 : 1.95;
  }
  updateCountdownDisplay() {
    if (this.countdownTimer > 1.6) {
      if (this.lastCountdownStep !== 3) {
        this.lastCountdownStep = 3;
        this.countdownOverlayEl.style.display = "flex";
        this.countdownTextEl.textContent = "3";
        this.countdownTextEl.className = "show";
        this.audio.play("countdown", { volume: 0.72 });
      }
    } else if (this.countdownTimer > 0.8) {
      if (this.lastCountdownStep !== 2) {
        this.lastCountdownStep = 2;
        this.countdownOverlayEl.style.display = "flex";
        this.countdownTextEl.textContent = "2";
        this.countdownTextEl.className = "show";
        this.audio.play("countdown", { volume: 0.75 });
      }
    } else if (this.countdownTimer > 0) {
      if (this.lastCountdownStep !== 1) {
        this.lastCountdownStep = 1;
        this.countdownOverlayEl.style.display = "flex";
        this.countdownTextEl.textContent = "1";
        this.countdownTextEl.className = "show";
        this.audio.play("countdown", { volume: 0.8 });
      }
    }
  }
  stepSimulation(dt) {
    this.worldTime += dt;
    this.world.oceanUniforms.uTime.value = this.worldTime;
    updateMovingLifts(this.course, this.worldTime, dt);
    for (const lift of this.course.movingLifts) {
      const mesh = this.world.liftMeshes.get(lift.id);
      if (mesh) mesh.position.y = lift.currentY;
    }
    for (const bar of this.course.spinningBars) {
      const mesh = this.world.spinningBarMeshes.get(bar.id);
      if (mesh) mesh.rotation.y = bar.angle;
    }
    for (const pend of this.course.pendulums) {
      const mesh = this.world.pendulumMeshes.get(pend.id);
      if (mesh) mesh.rotation.z = pend.angle;
    }
    for (const rp of this.course.rotatingPlatforms) {
      const mesh = this.world.rotPlatMeshes.get(rp.id);
      if (mesh) mesh.rotation.y = rp.angle;
    }
    for (const sp of this.course.slidingPlatforms) {
      const mesh = this.world.slidingPlatMeshes.get(sp.id);
      if (mesh) {
        mesh.position.x = sp.currentX;
        mesh.position.z = sp.currentZ;
      }
    }
    for (const disc of this.course.rotatingDiscs) {
      const mesh = this.world.rotDiscMeshes.get(disc.id);
      if (mesh) mesh.rotation.y = disc.angle;
    }
    for (const bmp of this.course.bumpers) {
      const mesh = this.world.bumperMeshes.get(bmp.id);
      if (mesh) {
        const s = bmp.hitPulse;
        if (s > 1e-3) {
          const bounce = Math.sin(s * Math.PI);
          mesh.scale.set(1 + bounce * 0.28, 1 - bounce * 0.2, 1 + bounce * 0.28);
        } else {
          mesh.scale.set(1, 1, 1);
        }
      }
    }
    for (const ring of this.world.jumpPadRings) {
      const baseY = ring.userData.baseY;
      const phase = ring.userData.phase;
      const pulse = 0.5 + 0.5 * Math.sin(this.worldTime * 5.2 + phase);
      ring.position.y = baseY + pulse * 0.24;
      const sc = 0.92 + pulse * 0.16;
      ring.scale.set(sc, sc, 1);
    }
    this.world.updateSkyEffects(this.worldTime, dt, this.player.heartRingCleared);
    this.world.cloudsGroup.children.forEach((c, idx) => {
      c.position.x += Math.sin(this.worldTime * 0.08 + idx) * 0.015;
    });
    for (const arrow of this.world.arrowsGroup.children) {
      const baseY = arrow.userData.baseY;
      const phase = arrow.userData.phase;
      arrow.position.y = baseY + Math.sin(this.worldTime * 3.6 + phase) * 0.16;
    }
    if (this.screen === "playing") {
      const input = this.input.poll();
      if (input.restartPressed) {
        this.startRun();
        return;
      }
      let allowControl = false;
      if (this.countdownTimer > 0) {
        this.countdownTimer = Math.max(0, this.countdownTimer - dt);
        if (this.countdownTimer > 0) {
          this.updateCountdownDisplay();
          allowControl = false;
        } else {
          this.lastCountdownStep = 0;
          this.goBannerTimer = 0.5;
          this.countdownOverlayEl.style.display = "flex";
          this.countdownTextEl.textContent = "GO!";
          this.countdownTextEl.className = "show go";
          this.audio.play("go", { volume: 0.88 });
          allowControl = true;
        }
      } else {
        allowControl = true;
        if (this.goBannerTimer > 0) {
          this.goBannerTimer = Math.max(0, this.goBannerTimer - dt);
          if (this.goBannerTimer <= 0) {
            this.lastCountdownStep = -1;
            this.hideCountdownOverlay();
          }
        }
      }
      if (allowControl) {
        this.elapsed += dt;
      }
      stepParkourPhysics(
        this.player,
        input,
        this.course,
        this.camCtrl.yaw,
        dt,
        allowControl,
        this.physicsEvents
      );
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.statusToastEl.className = "";
        }
      }
      if (this.trickPopupTimer > 0) {
        this.trickPopupTimer -= dt;
        if (this.trickPopupTimer <= 0) {
          this.trickPopupEl.className = "";
        }
      }
      if (this.heartBannerTimer > 0) {
        this.heartBannerTimer -= dt;
        if (this.heartBannerTimer <= 0) {
          this.heartBannerEl.className = "";
        }
      }
      this.updateHud();
    } else if (this.screen === "gameover") {
      if (this.heartBannerTimer > 0) {
        this.heartBannerTimer -= dt;
        if (this.heartBannerTimer <= 0) {
          this.heartBannerEl.className = "";
        }
      }
      const emptyInput = {
        moveX: 0,
        moveY: 0,
        jumpHeld: false,
        jumpPressed: false,
        slideHeld: false,
        slidePressed: false,
        restartPressed: false,
        usingTouch: this.input.usingTouch
      };
      stepParkourPhysics(
        this.player,
        emptyInput,
        this.course,
        this.camCtrl.yaw,
        dt,
        false,
        this.physicsEvents
      );
    }
    this.kohaku.update(this.player, dt);
    this.camCtrl.update(this.player, this.course, dt);
    this.camCtrl.updateFloorOcclusion(this.player, this.world.floorOccluders, dt);
    this.dirLight.position.set(this.player.x + 22, this.player.y + 42, this.player.z + 20);
    this.dirLight.target.position.set(this.player.x, this.player.y, this.player.z);
    this.dirLight.target.updateMatrixWorld();
    this.syncWindowState();
  }
  getRemainingDistance() {
    return Math.max(0, Math.round(this.player.z - this.course.goalZ));
  }
  updateHud() {
    const remDist = this.getRemainingDistance();
    const floor = Math.max(1, Math.min(this.course.totalFloors, this.player.currentSection));
    this.hudDistEl.textContent = `${remDist}`;
    this.hudSecEl.textContent = `${floor}F`;
    this.hudMultEl.textContent = `\xD7${floor}`;
    this.hudTimeEl.textContent = this.elapsed.toFixed(2);
    this.hudTrickEl.textContent = this.player.trickScore.toLocaleString();
    if (this.player.trickChain >= 2) {
      this.hudChainEl.textContent = `${this.player.trickChain}\u9023\u7D9A`;
      this.hudChainEl.classList.add("active");
    } else {
      this.hudChainEl.classList.remove("active");
    }
    if (!this.player.grounded && this.player.airSpinCount >= 1) {
      const preview = computeAirTrickReward(this.player, floor, false);
      this.airTrickLiveEl.textContent = `\u{1F300} ${this.player.airSpinCount}\u56DE\u8EE2 \uFF5C \u6EDE\u7A7A ${this.player.airTime.toFixed(1)}\u79D2 \uFF5C \u52A0\u70B9 +${preview.total.toLocaleString()}\u70B9`;
      this.airTrickLiveEl.classList.add("show");
    } else {
      this.airTrickLiveEl.classList.remove("show");
    }
  }
  onResize() {
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }
  loop = (now) => {
    requestAnimationFrame(this.loop);
    this.timer.update(now);
    if (this.paused) return;
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.accumulator += dt;
    while (this.accumulator >= this.fixedDt) {
      this.stepSimulation(this.fixedDt);
      this.accumulator -= this.fixedDt;
    }
    this.renderer.render(this.scene, this.camera);
  };
  syncWindowState() {
    if (!window.game) return;
    const floor = Math.max(1, Math.min(this.course.totalFloors, this.player.currentSection));
    window.game.state.screen = this.screen;
    window.game.state.score = this.player.trickScore;
    window.game.state.floor = floor;
    window.game.state.totalFloors = this.course.totalFloors;
    window.game.state.section = floor;
    window.game.state.multiplier = floor;
    window.game.state.remainingDistance = this.getRemainingDistance();
    window.game.state.altitude = Math.round(this.player.altitude * 10) / 10;
    window.game.state.maxAltitude = Math.round(this.player.maxLandedAltitude * 10) / 10;
    window.game.state.trickScore = this.player.trickScore;
    window.game.state.trickOnlyScore = this.player.trickOnlyScore;
    window.game.state.trickChain = this.player.trickChain;
    window.game.state.airTime = Math.round(this.player.airTime * 100) / 100;
    window.game.state.airSpinCount = this.player.airSpinCount;
    window.game.state.heartRingCleared = this.player.heartRingCleared;
    window.game.state.heartRingBonus = this.player.heartRingBonus;
    window.game.state.elapsed = Math.round(this.elapsed * 100) / 100;
    window.game.state.countdown = Math.max(0, Math.round(this.countdownTimer * 100) / 100);
    window.game.state.goalTier = this.player.goalTier;
    window.game.state.goalFloor = this.player.goalFloor;
    window.game.state.best = this.bestRecord;
    window.game.state.player = {
      x: Math.round(this.player.x * 100) / 100,
      y: Math.round(this.player.y * 100) / 100,
      z: Math.round(this.player.z * 100) / 100,
      vx: Math.round(this.player.vx * 100) / 100,
      vy: Math.round(this.player.vy * 100) / 100,
      vz: Math.round(this.player.vz * 100) / 100,
      grounded: this.player.grounded,
      doubleJumpAvailable: this.player.doubleJumpAvailable,
      airTrickActive: this.player.airTrickActive,
      action: this.player.action
    };
  }
  teleportFloor(floor) {
    if (this.screen !== "playing") this.startRun();
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    resetPlayerToCheckpoint(this.player, this.course, floor);
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    this.updateHud();
    this.syncWindowState();
  }
  teleportSkyRoute() {
    if (this.screen !== "playing") this.startRun();
    this.countdownTimer = 0;
    this.goBannerTimer = 0;
    this.lastCountdownStep = -1;
    this.hideCountdownOverlay();
    resetPlayerToCheckpoint(this.player, this.course, 5);
    this.player.x = 0;
    this.player.y = this.course.floorHeights[4];
    this.player.z = -321;
    this.player.vz = -16;
    this.player.grounded = true;
    this.player.currentSection = 5;
    this.kohaku.update(this.player, 1 / 60);
    this.camCtrl.snapToPlayer(this.player);
    this.updateHud();
    this.syncWindowState();
  }
  exposeWindowGame() {
    window.game = {
      state: {
        screen: this.screen,
        score: 0,
        lives: 1,
        floor: 1,
        totalFloors: this.course.totalFloors,
        section: 1,
        multiplier: 1,
        remainingDistance: this.course.courseLength,
        altitude: this.player.altitude,
        maxAltitude: this.player.maxLandedAltitude,
        trickScore: 0,
        trickOnlyScore: 0,
        trickChain: 0,
        airTime: 0,
        airSpinCount: 0,
        heartRingCleared: false,
        heartRingBonus: 0,
        elapsed: 0,
        countdown: 0,
        goalTier: null,
        goalFloor: null,
        best: this.bestRecord,
        player: {
          x: this.player.x,
          y: this.player.y,
          z: this.player.z,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          doubleJumpAvailable: true,
          airTrickActive: false,
          action: "idle"
        }
      },
      sim: (seconds) => {
        const steps = Math.max(1, Math.round(seconds / this.fixedDt));
        for (let i = 0; i < steps; i++) {
          this.stepSimulation(this.fixedDt);
        }
        this.renderer.render(this.scene, this.camera);
      },
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startGame: () => this.startRun(),
      restartRun: () => this.startRun(),
      teleportToFloor: (floor) => this.teleportFloor(floor),
      teleportToSection: (section) => this.teleportFloor(section),
      teleportToSkyRoute: () => this.teleportSkyRoute(),
      teleportToGoal: (tier = "gold") => {
        if (this.screen !== "playing") this.startRun();
        this.countdownTimer = 0;
        this.goBannerTimer = 0;
        this.lastCountdownStep = -1;
        this.hideCountdownOverlay();
        const targetFloor = tier === "gold" ? 5 : tier === "silver" ? 3 : 1;
        const y = this.course.floorHeights[targetFloor - 1];
        this.player.x = 0;
        this.player.y = y;
        this.player.z = this.course.goalZ - 0.5;
        this.player.vz = -6;
        this.player.grounded = true;
        this.player.currentSection = targetFloor;
        for (let i = 0; i < 10; i++) {
          this.stepSimulation(this.fixedDt);
        }
        this.renderer.render(this.scene, this.camera);
      }
    };
  }
};
var game = new KohakuParkourGame();
void game.init();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi9zcmMvY291cnNlLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vc3JjL2F1ZGlvLnRzIiwgIi4uL3NyYy9pbnB1dC50cyIsICIuLi9zcmMvcGxheWVyLnRzIiwgIi4uL3NyYy9jYW1lcmEudHMiLCAiLi4vc3JjL3dvcmxkLnRzIiwgIi4uL3NyYy9waHlzaWNzLnRzIiwgIi4uL3NyYy9zaGFkZXJXYXJtdXAudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB7IGxvYWRTdGF0ZSwgc2F2ZVN0YXRlIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5pbXBvcnQgeyBidWlsZENvdXJzZURhdGEgfSBmcm9tICcuL2NvdXJzZSc7XG5pbXBvcnQgeyBQYXJrb3VyQXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IFBhcmtvdXJJbnB1dCB9IGZyb20gJy4vaW5wdXQnO1xuaW1wb3J0IHsgS29oYWt1Q2hhcmFjdGVyIH0gZnJvbSAnLi9wbGF5ZXInO1xuaW1wb3J0IHsgUGFya291ckNhbWVyYSB9IGZyb20gJy4vY2FtZXJhJztcbmltcG9ydCB7IGJ1aWxkUG9ydFRvd25Xb3JsZCwgdHlwZSBXb3JsZFJlZnMgfSBmcm9tICcuL3dvcmxkJztcbmltcG9ydCB7XG4gIGNvbXB1dGVBaXJUcmlja1Jld2FyZCxcbiAgY3JlYXRlSW5pdGlhbFBsYXllclN0YXRlLFxuICByZXNldFBsYXllclRvQ2hlY2twb2ludCxcbiAgc3RlcFBhcmtvdXJQaHlzaWNzLFxuICB1cGRhdGVNb3ZpbmdMaWZ0cyxcbiAgdHlwZSBQaHlzaWNzRXZlbnRzLFxufSBmcm9tICcuL3BoeXNpY3MnO1xuaW1wb3J0IHsgd2FybXVwU2hhZGVycyB9IGZyb20gJy4vc2hhZGVyV2FybXVwJztcbmltcG9ydCB0eXBlIHsgQmVzdFJlY29yZCwgR2FtZVNjcmVlbiwgR29hbFRpZXIsIFBsYXllclN0YXRlIH0gZnJvbSAnLi90eXBlcyc7XG5cbi8vIEtlZXAgbGVnYWN5IDI0MG0ga2V5ICgna29oYWt1X3BhcmtvdXJfc3RyYWlnaHQ1X2Jlc3RfdjEnKSB1bnRvdWNoZWQ7IHNhdmUgNDgwbSBiZXN0IHNlcGFyYXRlbHkhXG5jb25zdCBCRVNUX1NUT1JBR0VfS0VZID0gJ2tvaGFrdV9wYXJrb3VyX3N0cmFpZ2h0NV80ODBtX2Jlc3RfdjEnO1xuXG5mdW5jdGlvbiBpc0JldHRlclJlY29yZChuZXh0OiBCZXN0UmVjb3JkLCBwcmV2OiBCZXN0UmVjb3JkIHwgbnVsbCk6IGJvb2xlYW4ge1xuICBpZiAoIXByZXYpIHJldHVybiB0cnVlO1xuICBpZiAobmV4dC50cmlja1Njb3JlID4gcHJldi50cmlja1Njb3JlKSByZXR1cm4gdHJ1ZTtcbiAgaWYgKG5leHQudHJpY2tTY29yZSA9PT0gcHJldi50cmlja1Njb3JlKSB7XG4gICAgaWYgKG5leHQuZ29hbEZsb29yID4gcHJldi5nb2FsRmxvb3IpIHJldHVybiB0cnVlO1xuICAgIGlmIChuZXh0LmdvYWxGbG9vciA9PT0gcHJldi5nb2FsRmxvb3IgJiYgbmV4dC50aW1lIDwgcHJldi50aW1lKSByZXR1cm4gdHJ1ZTtcbiAgfVxuICByZXR1cm4gZmFsc2U7XG59XG5cbmZ1bmN0aW9uIGdvYWxGbG9vckJhZGdlVGV4dChmbG9vcjogbnVtYmVyKTogc3RyaW5nIHtcbiAgcmV0dXJuIGBcdUQ4M0NcdURGQzYgJHtmbG9vcn1GIFx1MzBCNFx1MzBGQ1x1MzBFQlx1OTA1NFx1NjIxMFx1RkYwMWA7XG59XG5cbmZ1bmN0aW9uIGZvcm1hdEJlc3RUZXh0KHJlYzogQmVzdFJlY29yZCk6IHN0cmluZyB7XG4gIHJldHVybiBgNDgwbVx1ODFFQVx1NURGMVx1MzBEOVx1MzBCOVx1MzBDOFx1RkYxQSR7cmVjLmdvYWxGbG9vcn1GXHUzMEI0XHUzMEZDXHUzMEVCIC8gJHtyZWMudHJpY2tTY29yZS50b0xvY2FsZVN0cmluZygpfVx1NzBCOSAvICR7cmVjLnRpbWUudG9GaXhlZCgyKX1cdTc5RDJgO1xufVxuXG5jbGFzcyBLb2hha3VQYXJrb3VyR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogVEhSRUUuV2ViR0xSZW5kZXJlcjtcbiAgcHJpdmF0ZSBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIHByaXZhdGUgY2FtZXJhOiBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYTtcbiAgcHJpdmF0ZSBkaXJMaWdodDogVEhSRUUuRGlyZWN0aW9uYWxMaWdodDtcbiAgcHJpdmF0ZSB0aW1lciA9IG5ldyBUSFJFRS5UaW1lcigpO1xuXG4gIHByaXZhdGUgY291cnNlID0gYnVpbGRDb3Vyc2VEYXRhKCk7XG4gIHByaXZhdGUgd29ybGQhOiBXb3JsZFJlZnM7XG4gIHByaXZhdGUga29oYWt1ITogS29oYWt1Q2hhcmFjdGVyO1xuICBwcml2YXRlIGNhbUN0cmwhOiBQYXJrb3VyQ2FtZXJhO1xuICBwcml2YXRlIGlucHV0ID0gbmV3IFBhcmtvdXJJbnB1dCgpO1xuICBwcml2YXRlIGF1ZGlvID0gbmV3IFBhcmtvdXJBdWRpbygpO1xuXG4gIHByaXZhdGUgcGxheWVyOiBQbGF5ZXJTdGF0ZTtcbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIGVsYXBzZWQgPSAwO1xuICBwcml2YXRlIGNvdW50ZG93blRpbWVyID0gMDtcbiAgcHJpdmF0ZSBnb0Jhbm5lclRpbWVyID0gMDtcbiAgcHJpdmF0ZSBsYXN0Q291bnRkb3duU3RlcCA9IC0xO1xuICBwcml2YXRlIGJlc3RSZWNvcmQ6IEJlc3RSZWNvcmQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY2N1bXVsYXRvciA9IDA7XG4gIHByaXZhdGUgcmVhZG9ubHkgZml4ZWREdCA9IDEgLyA2MDtcbiAgcHJpdmF0ZSB0b2FzdFRpbWVyID0gMDtcbiAgcHJpdmF0ZSB0cmlja1BvcHVwVGltZXIgPSAwO1xuICBwcml2YXRlIGhlYXJ0QmFubmVyVGltZXIgPSAwO1xuICBwcml2YXRlIHdvcmxkVGltZSA9IDA7XG5cbiAgLy8gRE9NIGVsZW1lbnRzXG4gIHByaXZhdGUgdGl0bGVTY3JlZW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtc2NyZWVuJykhO1xuICBwcml2YXRlIHN0YXJ0QnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXJ0LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHRpdGxlQmVzdEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJlc3QnKSE7XG4gIHByaXZhdGUgaHVkRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkJykhO1xuICBwcml2YXRlIGh1ZERpc3RFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtZGlzdCcpITtcbiAgcHJpdmF0ZSBodWRTZWNFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2VjJykhO1xuICBwcml2YXRlIGh1ZE11bHRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtbXVsdCcpITtcbiAgcHJpdmF0ZSBodWRUaW1lRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRpbWUnKSE7XG4gIHByaXZhdGUgaHVkVHJpY2tFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdHJpY2snKSE7XG4gIHByaXZhdGUgaHVkQ2hhaW5FbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtY2hhaW4nKSE7XG4gIHByaXZhdGUgYWlyVHJpY2tMaXZlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYWlyLXRyaWNrLWxpdmUnKSE7XG4gIHByaXZhdGUgaGVhcnRCYW5uZXJFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdoZWFydC1iYW5uZXInKSE7XG4gIHByaXZhdGUgY291bnRkb3duT3ZlcmxheUVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvdW50ZG93bi1vdmVybGF5JykhO1xuICBwcml2YXRlIGNvdW50ZG93blRleHRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3VudGRvd24tdGV4dCcpITtcbiAgcHJpdmF0ZSBzdGF0dXNUb2FzdEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0YXR1cy10b2FzdCcpITtcbiAgcHJpdmF0ZSB0cmlja1BvcHVwRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndHJpY2stcG9wdXAnKSE7XG4gIHByaXZhdGUgY29udHJvbEhpbnRFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb250cm9sLWhpbnQnKSE7XG4gIHByaXZhdGUgYnRuTXV0ZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbXV0ZScpITtcbiAgcHJpdmF0ZSBidG5SZXN0YXJ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXN0YXJ0JykhO1xuICBwcml2YXRlIGdvYWxTY3JlZW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1zY3JlZW4nKSE7XG4gIHByaXZhdGUgZ29hbFRpZXJCYWRnZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXRpZXItYmFkZ2UnKSE7XG4gIHByaXZhdGUgZ29hbFRpdGxlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC10aXRsZScpITtcbiAgcHJpdmF0ZSBnb2FsRmxvb3JFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLWZsb29yJykhO1xuICBwcml2YXRlIGdvYWxUcmlja0VsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvYWwtdHJpY2snKSE7XG4gIHByaXZhdGUgZ29hbFRpbWVFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXRpbWUnKSE7XG4gIHByaXZhdGUgZ29hbEJyZWFrZG93blRyaWNrRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1icmVha2Rvd24tdHJpY2snKSE7XG4gIHByaXZhdGUgZ29hbEJyZWFrZG93bkhlYXJ0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1icmVha2Rvd24taGVhcnQnKSE7XG4gIHByaXZhdGUgZ29hbEJlc3RWYWxFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLWJlc3QtdmFsJykhO1xuICBwcml2YXRlIGdvYWxOZXdCZXN0RWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1uZXctYmVzdCcpITtcbiAgcHJpdmF0ZSByZXRyeUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXRyeS1idG4nKSE7XG4gIHByaXZhdGUgdGl0bGVCYWNrQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJhY2stYnRuJykhO1xuXG4gIHByaXZhdGUgcGh5c2ljc0V2ZW50czogUGh5c2ljc0V2ZW50cztcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgVEhSRUUuV2ViR0xSZW5kZXJlcih7XG4gICAgICBjYW52YXM6IHRoaXMuY2FudmFzLFxuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgcG93ZXJQcmVmZXJlbmNlOiAnaGlnaC1wZXJmb3JtYW5jZScsXG4gICAgfSk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpKTtcbiAgICB0aGlzLnJlbmRlcmVyLm91dHB1dENvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0aGlzLnJlbmRlcmVyLnRvbmVNYXBwaW5nID0gVEhSRUUuQUNFU0ZpbG1pY1RvbmVNYXBwaW5nO1xuICAgIHRoaXMucmVuZGVyZXIudG9uZU1hcHBpbmdFeHBvc3VyZSA9IDEuMDY7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAuZW5hYmxlZCA9IHRydWU7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAudHlwZSA9IFRIUkVFLlBDRlNoYWRvd01hcDtcblxuICAgIHRoaXMuc2NlbmUgPSBuZXcgVEhSRUUuU2NlbmUoKTtcbiAgICB0aGlzLnNjZW5lLmJhY2tncm91bmQgPSBuZXcgVEhSRUUuQ29sb3IoJyM4MGNjZmYnKTtcbiAgICB0aGlzLnNjZW5lLmZvZyA9IG5ldyBUSFJFRS5Gb2coJyM5Y2RmZmYnLCAxOTAsIDcyMCk7XG5cbiAgICB0aGlzLmNhbWVyYSA9IG5ldyBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYShcbiAgICAgIDY3LFxuICAgICAgd2luZG93LmlubmVyV2lkdGggLyBNYXRoLm1heCgxLCB3aW5kb3cuaW5uZXJIZWlnaHQpLFxuICAgICAgMC4yLFxuICAgICAgMTY1MFxuICAgICk7XG4gICAgdGhpcy5jYW1DdHJsID0gbmV3IFBhcmtvdXJDYW1lcmEodGhpcy5jYW1lcmEpO1xuXG4gICAgY29uc3QgaGVtaSA9IG5ldyBUSFJFRS5IZW1pc3BoZXJlTGlnaHQoMHhkYmYzZmYsIDB4ZjJjOTlkLCAxLjM1KTtcbiAgICB0aGlzLnNjZW5lLmFkZChoZW1pKTtcblxuICAgIHRoaXMuZGlyTGlnaHQgPSBuZXcgVEhSRUUuRGlyZWN0aW9uYWxMaWdodCgweGZmZjZlNSwgMi4yKTtcbiAgICB0aGlzLmRpckxpZ2h0LnBvc2l0aW9uLnNldCgyNCwgNTIsIDI0KTtcbiAgICB0aGlzLmRpckxpZ2h0LmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIGNvbnN0IGlzTW9iaWxlID0gd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93Lm1hcFNpemUuc2V0KGlzTW9iaWxlID8gMTAyNCA6IDIwNDgsIGlzTW9iaWxlID8gMTAyNCA6IDIwNDgpO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmNhbWVyYS5uZWFyID0gMjtcbiAgICB0aGlzLmRpckxpZ2h0LnNoYWRvdy5jYW1lcmEuZmFyID0gMTUwO1xuICAgIGNvbnN0IGZydXN0dW0gPSAzMjtcbiAgICB0aGlzLmRpckxpZ2h0LnNoYWRvdy5jYW1lcmEubGVmdCA9IC1mcnVzdHVtO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmNhbWVyYS5yaWdodCA9IGZydXN0dW07XG4gICAgdGhpcy5kaXJMaWdodC5zaGFkb3cuY2FtZXJhLnRvcCA9IGZydXN0dW07XG4gICAgdGhpcy5kaXJMaWdodC5zaGFkb3cuY2FtZXJhLmJvdHRvbSA9IC1mcnVzdHVtO1xuICAgIHRoaXMuZGlyTGlnaHQuc2hhZG93LmJpYXMgPSAtMC4wMDA1O1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuZGlyTGlnaHQpO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuZGlyTGlnaHQudGFyZ2V0KTtcblxuICAgIGNvbnN0IHJpbSA9IG5ldyBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0KDB4N2ZkNGZmLCAwLjU1KTtcbiAgICByaW0ucG9zaXRpb24uc2V0KC0yOCwgMjIsIC0zMik7XG4gICAgdGhpcy5zY2VuZS5hZGQocmltKTtcblxuICAgIHRoaXMucGxheWVyID0gY3JlYXRlSW5pdGlhbFBsYXllclN0YXRlKHRoaXMuY291cnNlKTtcblxuICAgIHRoaXMucGh5c2ljc0V2ZW50cyA9IHtcbiAgICAgIG9uSnVtcDogKCkgPT4gdGhpcy5hdWRpby5wbGF5KCdqdW1wJywgeyB2b2x1bWU6IDAuNzIsIGppdHRlcjogMC4wNSB9KSxcbiAgICAgIG9uRG91YmxlSnVtcDogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2RvdWJsZWp1bXAnLCB7IHZvbHVtZTogMC44LCBqaXR0ZXI6IDAuMDQgfSk7XG4gICAgICAgIHRoaXMua29oYWt1LnRyaWdnZXJCdXJzdCh0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55LCB0aGlzLnBsYXllci56LCAweDAwZjBmZik7XG4gICAgICB9LFxuICAgICAgb25BaXJUcmlja1N0YXJ0OiAoc3BpbkNvdW50KSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgndHJpY2snLCB7XG4gICAgICAgICAgdm9sdW1lOiAwLjgsXG4gICAgICAgICAgcmF0ZTogTWF0aC5taW4oMS41NSwgMC45NiArIChzcGluQ291bnQgLSAxKSAqIDAuMDgpLFxuICAgICAgICB9KTtcbiAgICAgICAgdGhpcy5rb2hha3UudHJpZ2dlckJ1cnN0KFxuICAgICAgICAgIHRoaXMucGxheWVyLngsXG4gICAgICAgICAgdGhpcy5wbGF5ZXIueSArIDAuNSxcbiAgICAgICAgICB0aGlzLnBsYXllci56LFxuICAgICAgICAgIHNwaW5Db3VudCA+PSAzID8gMHhmZjRmYTMgOiAweGZmZTA0ZFxuICAgICAgICApO1xuICAgICAgfSxcbiAgICAgIG9uQWlyVHJpY2tMYW5kOiAoXG4gICAgICAgIHBvaW50cyxcbiAgICAgICAgY2hhaW4sXG4gICAgICAgIGZsb29yLFxuICAgICAgICBmbG9vck11bHQsXG4gICAgICAgIGNoYWluQm9udXMsXG4gICAgICAgIGdvbGRlbkJvbnVzLFxuICAgICAgICBzcGluQ291bnQsXG4gICAgICAgIGFpclRpbWUsXG4gICAgICAgIG11bHRpU3BpbkJvbnVzLFxuICAgICAgICBzZXR0bGVkSW5BaXJcbiAgICAgICkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ3RyaWNrTGFuZCcsIHtcbiAgICAgICAgICB2b2x1bWU6IGdvbGRlbkJvbnVzID4gMCB8fCBzcGluQ291bnQgPj0gMyA/IDAuOTQgOiAwLjg1LFxuICAgICAgICAgIHJhdGU6IE1hdGgubWluKFxuICAgICAgICAgICAgMS41NSxcbiAgICAgICAgICAgIChnb2xkZW5Cb251cyA+IDAgPyAxLjEyIDogMC45NikgKyBmbG9vck11bHQgKiAwLjA1ICsgKHNwaW5Db3VudCAtIDEpICogMC4wNVxuICAgICAgICAgICksXG4gICAgICAgIH0pO1xuICAgICAgICBjb25zdCBzcGluVGFnID0gYCR7c3BpbkNvdW50fVx1NTZERVx1OEVFMlx1MzBGQlx1NkVERVx1N0E3QSR7YWlyVGltZS50b0ZpeGVkKDEpfVx1NzlEMmA7XG4gICAgICAgIGNvbnN0IGNoYWluVGFnID1cbiAgICAgICAgICBjaGFpbiA+IDEgPyBgICsgJHtjaGFpbn1cdTkwMjNcdTdEOUEoKyR7Y2hhaW5Cb251cy50b0xvY2FsZVN0cmluZygpfSlgIDogJyc7XG4gICAgICAgIGNvbnN0IG11bHRpVGFnID1cbiAgICAgICAgICBtdWx0aVNwaW5Cb251cyA+IDAgPyBgICsgXHU5MDIzXHU3NjdBKCske211bHRpU3BpbkJvbnVzLnRvTG9jYWxlU3RyaW5nKCl9KWAgOiAnJztcbiAgICAgICAgaWYgKGdvbGRlbkJvbnVzID4gMCkge1xuICAgICAgICAgIHRoaXMua29oYWt1LnRyaWdnZXJCdXJzdCh0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55ICsgMC4zLCB0aGlzLnBsYXllci56LCAweGZmZDcwMCk7XG4gICAgICAgICAgdGhpcy5zaG93VHJpY2tQb3B1cChcbiAgICAgICAgICAgIGBcdUQ4M0RcdURDNTEgXHU5RUM0XHU5MUQxXHU4REIzXHU1ODM0ICR7c3BpblRhZ31cdUZGMDEgKyR7cG9pbnRzLnRvTG9jYWxlU3RyaW5nKCl9XHU3MEI5IChcdTAwRDcke2Zsb29yTXVsdH0gKyBcdTlFQzRcdTkxRDErJHtnb2xkZW5Cb251cy50b0xvY2FsZVN0cmluZygpfSR7bXVsdGlUYWd9JHtjaGFpblRhZ30pYCxcbiAgICAgICAgICAgIHRydWVcbiAgICAgICAgICApO1xuICAgICAgICB9IGVsc2UgaWYgKHNldHRsZWRJbkFpcikge1xuICAgICAgICAgIHRoaXMuc2hvd1RyaWNrUG9wdXAoXG4gICAgICAgICAgICBgXHUyNzI4IFx1N0E3QVx1NEUyRFx1MzBCNFx1MzBGQ1x1MzBFQlx1N0NCRVx1N0I5NyAke3NwaW5UYWd9XHVGRjAxICske3BvaW50cy50b0xvY2FsZVN0cmluZygpfVx1NzBCOSAoJHtmbG9vcn1GXHUwMEQ3JHtmbG9vck11bHR9JHttdWx0aVRhZ30ke2NoYWluVGFnfSlgLFxuICAgICAgICAgICAgdHJ1ZVxuICAgICAgICAgICk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zaG93VHJpY2tQb3B1cChcbiAgICAgICAgICAgIGBcdUQ4M0NcdURGMDAgJHtzcGluVGFnfVx1RkYwMSArJHtwb2ludHMudG9Mb2NhbGVTdHJpbmcoKX1cdTcwQjkgKCR7Zmxvb3J9Rlx1MDBENyR7Zmxvb3JNdWx0fSR7bXVsdGlUYWd9JHtjaGFpblRhZ30pYCxcbiAgICAgICAgICAgIHNwaW5Db3VudCA+PSAzXG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIG9uSnVtcFBhZDogKGlzU2t5UGFkLCBpc0ZpbmFsU2t5UGFkKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnanVtcHBhZCcsIHtcbiAgICAgICAgICB2b2x1bWU6IGlzRmluYWxTa3lQYWQgPyAwLjk1IDogaXNTa3lQYWQgPyAwLjg4IDogMC44MixcbiAgICAgICAgICByYXRlOiBpc0ZpbmFsU2t5UGFkID8gMS4yNSA6IGlzU2t5UGFkID8gMS4xMiA6IDEuMCxcbiAgICAgICAgfSk7XG4gICAgICAgIHRoaXMua29oYWt1LnRyaWdnZXJCdXJzdChcbiAgICAgICAgICB0aGlzLnBsYXllci54LFxuICAgICAgICAgIHRoaXMucGxheWVyLnksXG4gICAgICAgICAgdGhpcy5wbGF5ZXIueixcbiAgICAgICAgICBpc0ZpbmFsU2t5UGFkID8gMHhmZjRmYTMgOiBpc1NreVBhZCA/IDB4ZmZkNzAwIDogMHhmZmUwNGRcbiAgICAgICAgKTtcbiAgICAgICAgaWYgKGlzRmluYWxTa3lQYWQpIHtcbiAgICAgICAgICB0aGlzLnNob3dUb2FzdCgnXHVEODNEXHVEQzk2IFx1NjcwMFx1N0Q0Mlx1NTkyN1x1MzBCOFx1MzBFM1x1MzBGM1x1MzBEN1x1RkYwMVx1OUFEOFx1N0E3QVx1MzBDRlx1MzBGQ1x1MzBDOFx1MzBFQVx1MzBGM1x1MzBCMFx1MzA5Mlx1NEUwQVx1MzA0Qlx1MzA4OVx1MzA0Rlx1MzA1MFx1MzA4Q1x1RkYwMScsICdwaW5rJyk7XG4gICAgICAgIH0gZWxzZSBpZiAoaXNTa3lQYWQpIHtcbiAgICAgICAgICB0aGlzLnNob3dUb2FzdCgnXHUyQjUwIFx1OUFEOFx1N0E3QVx1MzBCOFx1MzBFM1x1MzBGM1x1MzBEN1x1NTNGMFx1RkYwMVx1OTAyM1x1N0Q5QVx1NTZERVx1OEVFMlx1RkYwNlx1NEUwQVx1N0E3QVx1MzA3OFx1RkYwMScsICdnb2xkJyk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5zaG93VG9hc3QoJ1x1MzA3MFx1MzA2RFx1NUU4QVx1MzBCOFx1MzBFM1x1MzBGM1x1MzBEN1x1RkYwMVx1NEUwQVx1MzA2RVx1NUM2NFx1MzA3OFx1RkYwMScsICdnb2xkJyk7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgICBvbkhlYXJ0UmluZ1Bhc3M6IChib251c1BvaW50cykgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlIZWFydENlbGVicmF0aW9uKCk7XG4gICAgICAgIHRoaXMua29oYWt1LnRyaWdnZXJCdXJzdCh0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55ICsgMC42LCB0aGlzLnBsYXllci56LCAweGZmNGZhMyk7XG4gICAgICAgIHRoaXMud29ybGQudHJpZ2dlckhlYXJ0Q2VsZWJyYXRpb24odGhpcy5wbGF5ZXIueCwgdGhpcy5wbGF5ZXIueSwgdGhpcy5wbGF5ZXIueik7XG4gICAgICAgIHRoaXMuaGVhcnRCYW5uZXJFbC50ZXh0Q29udGVudCA9IGBcdUQ4M0RcdURDOTYgXHUzMENGXHUzMEZDXHUzMEM4XHUzMEVBXHUzMEYzXHUzMEIwXHU3QTgxXHU3ODM0XHVGRjAxICske2JvbnVzUG9pbnRzLnRvTG9jYWxlU3RyaW5nKCl9XHU3MEI5XHVGRjAxXHVGRjAxYDtcbiAgICAgICAgdGhpcy5oZWFydEJhbm5lckVsLmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICAgICAgdGhpcy5oZWFydEJhbm5lclRpbWVyID0gMy4yO1xuICAgICAgICB0aGlzLnNob3dUb2FzdCgnXHVEODNDXHVERjg5IDEwMFx1NEUwN1x1NzBCOVx1MzBEQ1x1MzBGQ1x1MzBDQVx1MzBCOVx1NzM3Mlx1NUY5N1x1RkYwMVx1MzA1RFx1MzA2RVx1MzA3RVx1MzA3RVx1MzBCNFx1MzBGQ1x1MzBFQlx1MzA3OFx1RkYwMScsICdwaW5rJyk7XG4gICAgICB9LFxuICAgICAgb25Cb29zdFJhbXA6ICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdib29zdCcsIHsgdm9sdW1lOiAwLjc4IH0pO1xuICAgICAgICB0aGlzLnNob3dUb2FzdCgnXHU2NTlDXHU5NzYyXHUzMEMwXHUzMEMzXHUzMEI3XHUzMEU1XHVGRjAxXHU0RTBBXHU1QzY0XHUzMDc4XHU0RTU3XHUzMDhBXHU2M0RCXHUzMDQ4XHVGRjAxJywgJ29yYW5nZScpO1xuICAgICAgfSxcbiAgICAgIG9uV2FsbFJ1blN0YXJ0OiAoKSA9PiB7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnd2FsbHJ1bicsIHsgdm9sdW1lOiAwLjYgfSk7XG4gICAgICB9LFxuICAgICAgb25XYWxsUnVuU3RlcDogKCkgPT4gdGhpcy5hdWRpby5wbGF5KCd3YWxscnVuJywgeyB2b2x1bWU6IDAuNDIsIGppdHRlcjogMC4wOCB9KSxcbiAgICAgIG9uV2FsbEtpY2s6ICgpID0+IHtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCd3YWxsa2ljaycsIHsgdm9sdW1lOiAwLjg0LCBqaXR0ZXI6IDAuMDUgfSk7XG4gICAgICAgIHRoaXMua29oYWt1LnRyaWdnZXJCdXJzdCh0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55ICsgMC40LCB0aGlzLnBsYXllci56LCAweDAwZjBmZik7XG4gICAgICAgIHRoaXMuc2hvd1RvYXN0KCdcdTU4QzFcdTMwQURcdTMwQzNcdTMwQUZcdTRFMEFcdTY2MDdcdUZGMDEnLCAnY3lhbicpO1xuICAgICAgfSxcbiAgICAgIG9uQmFyQnVtcDogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2p1bXBwYWQnLCB7IHZvbHVtZTogMC42OCwgcmF0ZTogMS4zNSB9KTtcbiAgICAgICAgdGhpcy5rb2hha3UudHJpZ2dlckJ1cnN0KHRoaXMucGxheWVyLngsIHRoaXMucGxheWVyLnkgKyAwLjUsIHRoaXMucGxheWVyLnosIDB4ZmY5YTJlKTtcbiAgICAgICAgdGhpcy5zaG93VG9hc3QoJ1x1MzBEQ1x1MzBFOFx1MzBFOFx1MzBGM1x1RkYwMVx1NTZERVx1OEVFMlx1NjhEMlx1MzA2Qlx1NUYzRVx1MzA0Qlx1MzA4Q1x1MzA1Rlx1RkYwMScsICdvcmFuZ2UnKTtcbiAgICAgIH0sXG4gICAgICBvblBlbmR1bHVtQnVtcDogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2p1bXBwYWQnLCB7IHZvbHVtZTogMC43MiwgcmF0ZTogMS4yNSB9KTtcbiAgICAgICAgdGhpcy5rb2hha3UudHJpZ2dlckJ1cnN0KHRoaXMucGxheWVyLngsIHRoaXMucGxheWVyLnkgKyAwLjUsIHRoaXMucGxheWVyLnosIDB4ZmY1ZTJiKTtcbiAgICAgICAgdGhpcy5zaG93VG9hc3QoJ1x1MzBERFx1MzBFOFx1MzBGQ1x1MzBGM1x1RkYwMVx1NjMyRlx1MzA4QVx1NUI1MFx1MzA2Qlx1NUYzRVx1MzA0Qlx1MzA4Q1x1MzA1Rlx1RkYwMScsICdvcmFuZ2UnKTtcbiAgICAgIH0sXG4gICAgICBvbkJ1bXBlckJvdW5jZTogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2p1bXBwYWQnLCB7IHZvbHVtZTogMC43OCwgcmF0ZTogMS40OCB9KTtcbiAgICAgICAgdGhpcy5rb2hha3UudHJpZ2dlckJ1cnN0KHRoaXMucGxheWVyLngsIHRoaXMucGxheWVyLnkgKyAwLjUsIHRoaXMucGxheWVyLnosIDB4MTZlMGUwKTtcbiAgICAgICAgdGhpcy5zaG93VG9hc3QoJ1x1MzBERFx1MzBFOFx1MzBGQ1x1MzBGM1x1RkYwMVx1MzBEMFx1MzBGM1x1MzBEMVx1MzBGQ1x1MzA2N1x1NUYzRVx1MzA5M1x1MzA2MFx1RkYwMScsICdjeWFuJyk7XG4gICAgICB9LFxuICAgICAgb25TbGlkZVN0YXJ0OiAoKSA9PiB0aGlzLmF1ZGlvLnBsYXkoJ3NsaWRlJywgeyB2b2x1bWU6IDAuNzIgfSksXG4gICAgICBvbkxhbmQ6IChzcGQpID0+XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnbGFuZCcsIHtcbiAgICAgICAgICB2b2x1bWU6IE1hdGgubWluKDAuODUsIDAuMzUgKyBzcGQgKiAwLjAzKSxcbiAgICAgICAgICBqaXR0ZXI6IDAuMDYsXG4gICAgICAgIH0pLFxuICAgICAgb25Gb290c3RlcDogKCkgPT4gdGhpcy5hdWRpby5wbGF5KCdzdGVwJywgeyB2b2x1bWU6IDAuMzYsIGppdHRlcjogMC4xIH0pLFxuICAgICAgb25DaGVja3BvaW50OiAoKSA9PiB7fSxcbiAgICAgIG9uUmVzcGF3bjogKCkgPT4ge1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2ZhbGwnLCB7IHZvbHVtZTogMC43MiB9KTtcbiAgICAgICAgdGhpcy5zaG93VG9hc3QoJ1x1MzBCM1x1MzBGQ1x1MzBCOVx1NUZBOVx1NUUzMFx1RkYwMVx1MzA1RFx1MzA2RVx1MzA3RVx1MzA3RVx1NTI0RFx1MzA3OFx1MzBDMFx1MzBDM1x1MzBCN1x1MzBFNVx1RkYwMScsICdvcmFuZ2UnKTtcbiAgICAgICAgaWYgKHRoaXMuY291bnRkb3duVGltZXIgPD0gMCAmJiB0aGlzLmdvQmFubmVyVGltZXIgPD0gMCkge1xuICAgICAgICAgIHRoaXMuaGlkZUNvdW50ZG93bk92ZXJsYXkoKTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLmNhbUN0cmwuc25hcFRvUGxheWVyKHRoaXMucGxheWVyKTtcbiAgICAgIH0sXG4gICAgICBvbkdvYWw6ICh0aWVyLCBnb2FsRmxvb3IpID0+IHRoaXMuaGFuZGxlR29hbFJlYWNoZWQodGllciwgZ29hbEZsb29yKSxcbiAgICB9O1xuXG4gICAgdGhpcy5iaW5kVWkoKTtcbiAgICB0aGlzLm9uUmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsICgpID0+IHRoaXMub25SZXNpemUoKSk7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgfSk7XG4gICAgdGhpcy5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0cmVzdG9yZWQnLCAoKSA9PiB7XG4gICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgIH0pO1xuICAgIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ3Zpc2liaWxpdHljaGFuZ2UnLCAoKSA9PiB7XG4gICAgICBpZiAoZG9jdW1lbnQuaGlkZGVuKSB7XG4gICAgICAgIHRoaXMuYWNjdW11bGF0b3IgPSAwO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgaW5pdCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICB0aGlzLndvcmxkID0gYnVpbGRQb3J0VG93bldvcmxkKHRoaXMuc2NlbmUsIHRoaXMuY291cnNlKTtcbiAgICB0aGlzLmtvaGFrdSA9IG5ldyBLb2hha3VDaGFyYWN0ZXIodGhpcy5zY2VuZSk7XG5cbiAgICBjb25zdCBbLCAsIHNhdmVkQmVzdF0gPSBhd2FpdCBQcm9taXNlLmFsbChbXG4gICAgICB0aGlzLmtvaGFrdS5sb2FkKCksXG4gICAgICB0aGlzLmF1ZGlvLmluaXQoKSxcbiAgICAgIGxvYWRTdGF0ZTxCZXN0UmVjb3JkIHwgbnVsbD4oQkVTVF9TVE9SQUdFX0tFWSwgbnVsbCksXG4gICAgXSk7XG5cbiAgICBpZiAoXG4gICAgICBzYXZlZEJlc3QgJiZcbiAgICAgIHR5cGVvZiBzYXZlZEJlc3QgPT09ICdvYmplY3QnICYmXG4gICAgICBOdW1iZXIuaXNGaW5pdGUoc2F2ZWRCZXN0LmdvYWxGbG9vcikgJiZcbiAgICAgIE51bWJlci5pc0Zpbml0ZShzYXZlZEJlc3QudGltZSlcbiAgICApIHtcbiAgICAgIHRoaXMuYmVzdFJlY29yZCA9IHtcbiAgICAgICAgZ29hbEZsb29yOiBNYXRoLm1heCgxLCBNYXRoLm1pbig1LCBNYXRoLnJvdW5kKHNhdmVkQmVzdC5nb2FsRmxvb3IpKSksXG4gICAgICAgIHRyaWNrU2NvcmU6IE51bWJlci5pc0Zpbml0ZShzYXZlZEJlc3QudHJpY2tTY29yZSkgPyBzYXZlZEJlc3QudHJpY2tTY29yZSA6IDAsXG4gICAgICAgIHRpbWU6IHNhdmVkQmVzdC50aW1lLFxuICAgICAgICB0aWVyOiBzYXZlZEJlc3QudGllciA/PyAnYnJvbnplJyxcbiAgICAgIH07XG4gICAgICB0aGlzLnVwZGF0ZVRpdGxlQmVzdCgpO1xuICAgIH1cblxuICAgIHRoaXMua29oYWt1LnVwZGF0ZSh0aGlzLnBsYXllciwgMSAvIDYwKTtcbiAgICB0aGlzLmNhbUN0cmwuc25hcFRvUGxheWVyKHRoaXMucGxheWVyKTtcblxuICAgIGF3YWl0IHdhcm11cFNoYWRlcnModGhpcy5yZW5kZXJlciwgdGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEsIHRoaXMud29ybGQudGV4dHVyZXMpO1xuXG4gICAgdGhpcy5zdGFydEJ0bi50ZXh0Q29udGVudCA9ICdcdTMwQjlcdTMwQkZcdTMwRkNcdTMwQzgnO1xuICAgIHRoaXMuc3RhcnRCdG4uZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB0aGlzLnN0YXJ0QnRuLmRhdGFzZXQuZ2F0ZSA9ICdyZWFkeSc7XG5cbiAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgdGhpcy5leHBvc2VXaW5kb3dHYW1lKCk7XG4gICAgdGhpcy5sb29wKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRVaSgpOiB2b2lkIHtcbiAgICB0aGlzLnN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuc3RhcnRCdG4uZGlzYWJsZWQpIHJldHVybjtcbiAgICAgIHRoaXMuc3RhcnRSdW4oKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmV0cnlCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnN0YXJ0UnVuKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnRpdGxlQmFja0J0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2hvd1RpdGxlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmJ0bk11dGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBjb25zdCBtdXRlZCA9IHRoaXMuYXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5idG5NdXRlLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnO1xuICAgIH0pO1xuXG4gICAgdGhpcy5idG5SZXN0YXJ0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgaWYgKHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgICAgdGhpcy5zdGFydFJ1bigpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVUaXRsZUJlc3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuYmVzdFJlY29yZCkge1xuICAgICAgdGhpcy50aXRsZUJlc3RFbC50ZXh0Q29udGVudCA9IGZvcm1hdEJlc3RUZXh0KHRoaXMuYmVzdFJlY29yZCk7XG4gICAgICB0aGlzLnRpdGxlQmVzdEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRpdGxlQmVzdEVsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzaG93VGl0bGUoKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAndGl0bGUnO1xuICAgIHRoaXMuY291bnRkb3duVGltZXIgPSAwO1xuICAgIHRoaXMuZ29CYW5uZXJUaW1lciA9IDA7XG4gICAgdGhpcy5sYXN0Q291bnRkb3duU3RlcCA9IC0xO1xuICAgIHRoaXMuaGlkZUNvdW50ZG93bk92ZXJsYXkoKTtcbiAgICB0aGlzLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuaHVkRWwuY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuICAgIHRoaXMuZ29hbFNjcmVlbi5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaENvbnRyb2xzVmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy51cGRhdGVUaXRsZUJlc3QoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVmcmVzaENvbnRyb2xIaW50KCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmlucHV0LnVzaW5nVG91Y2gpIHtcbiAgICAgIHRoaXMuY29udHJvbEhpbnRFbC50ZXh0Q29udGVudCA9XG4gICAgICAgICdcdTgxRUFcdTUyRDUxNm0vcyBcdUZGNUMgXHU1REU2XHUzMEI5XHUzMEM2XHUzMEEzXHUzMEMzXHUzMEFGOlx1NjRDRFx1ODIzNSBcdUZGNUMgXHUzMEI4XHUzMEUzXHUzMEYzXHUzMEQ3Olx1NThDMVx1OEU3NC8yXHU2QkI1IFx1RkY1QyBcdTdBN0FcdTRFMkRcdTMwQjlcdTMwRTlcdTMwQTRcdTMwQzlcdTkwMjNcdTYyNTM6XHU5MDIzXHU3RDlBXHU1NkRFXHU4RUUyJztcbiAgICAgIHRoaXMuY29udHJvbEhpbnRFbC5jbGFzc0xpc3QuYWRkKCdtb2JpbGUtbW9kZScpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNvbnRyb2xIaW50RWwudGV4dENvbnRlbnQgPVxuICAgICAgICAnXHU4MUVBXHU1MkQ1MTZtL3MgXHVGRjVDIEEvRFx1MzBGQlx1MjE5MC9cdTIxOTI6XHU1REU2XHU1M0YzXHU2NENEXHU4MjM1IFx1RkY1QyBTcGFjZTpcdTMwQjhcdTMwRTNcdTMwRjNcdTMwRDcoXHU1OEMxXHU4RTc0LzJcdTZCQjUpIFx1RkY1QyBTaGlmdDpcdTMwQjlcdTMwRTlcdTMwQTRcdTMwQzkvXHU3QTdBXHU0RTJEXHU1NkRFXHU4RUUyXHU5MDIzXHU3NjdBIFx1RkY1QyBSOlx1NTE4RFx1NjMxMVx1NjIyNic7XG4gICAgICB0aGlzLmNvbnRyb2xIaW50RWwuY2xhc3NMaXN0LnJlbW92ZSgnbW9iaWxlLW1vZGUnKTtcbiAgICB9XG4gICAgdGhpcy5jb250cm9sSGludEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHVibGljIHN0YXJ0UnVuKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrQW5kU3RhcnRCZ20oKTtcbiAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgIHRoaXMuZWxhcHNlZCA9IDA7XG4gICAgdGhpcy5jb3VudGRvd25UaW1lciA9IDIuNDtcbiAgICB0aGlzLmdvQmFubmVyVGltZXIgPSAwO1xuICAgIHRoaXMubGFzdENvdW50ZG93blN0ZXAgPSA0O1xuICAgIHRoaXMudHJpY2tQb3B1cFRpbWVyID0gMDtcbiAgICB0aGlzLnRyaWNrUG9wdXBFbC5jbGFzc05hbWUgPSAnJztcbiAgICB0aGlzLmhlYXJ0QmFubmVyVGltZXIgPSAwO1xuICAgIHRoaXMuaGVhcnRCYW5uZXJFbC5jbGFzc05hbWUgPSAnJztcbiAgICB0aGlzLmFpclRyaWNrTGl2ZUVsLmNsYXNzTmFtZSA9ICcnO1xuXG4gICAgdGhpcy5jb3VudGRvd25PdmVybGF5RWwuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICB0aGlzLmNvdW50ZG93blRleHRFbC50ZXh0Q29udGVudCA9ICczJztcbiAgICB0aGlzLmNvdW50ZG93blRleHRFbC5jbGFzc05hbWUgPSAnc2hvdyc7XG5cbiAgICB0aGlzLnBsYXllciA9IGNyZWF0ZUluaXRpYWxQbGF5ZXJTdGF0ZSh0aGlzLmNvdXJzZSk7XG5cbiAgICB0aGlzLmtvaGFrdS51cGRhdGUodGhpcy5wbGF5ZXIsIDEgLyA2MCk7XG4gICAgdGhpcy5jYW1DdHJsLnNuYXBUb1BsYXllcih0aGlzLnBsYXllcik7XG5cbiAgICB0aGlzLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZ29hbFNjcmVlbi5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5odWRFbC5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaENvbnRyb2xzVmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLnJlZnJlc2hDb250cm9sSGludCgpO1xuXG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlQ291bnRkb3duT3ZlcmxheSgpOiB2b2lkIHtcbiAgICB0aGlzLmNvdW50ZG93blRleHRFbC5jbGFzc05hbWUgPSAnJztcbiAgICB0aGlzLmNvdW50ZG93blRleHRFbC50ZXh0Q29udGVudCA9ICcnO1xuICAgIHRoaXMuY291bnRkb3duT3ZlcmxheUVsLnN0eWxlLmRpc3BsYXkgPSAnbm9uZSc7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZUdvYWxSZWFjaGVkKHRpZXI6IEdvYWxUaWVyLCBnb2FsRmxvb3I6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLmF1ZGlvLnBsYXkoJ2dvYWwnLCB7IHZvbHVtZTogMC44OCB9KTtcbiAgICB0aGlzLmlucHV0LnNldFRvdWNoQ29udHJvbHNWaXNpYmxlKGZhbHNlKTtcbiAgICB0aGlzLmNvbnRyb2xIaW50RWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5haXJUcmlja0xpdmVFbC5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7XG4gICAgdGhpcy5jb3VudGRvd25UaW1lciA9IDA7XG4gICAgdGhpcy5nb0Jhbm5lclRpbWVyID0gMDtcbiAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gLTE7XG4gICAgdGhpcy5oaWRlQ291bnRkb3duT3ZlcmxheSgpO1xuXG4gICAgY29uc3QgcmVjb3JkOiBCZXN0UmVjb3JkID0ge1xuICAgICAgZ29hbEZsb29yLFxuICAgICAgdHJpY2tTY29yZTogdGhpcy5wbGF5ZXIudHJpY2tTY29yZSxcbiAgICAgIHRpbWU6IE1hdGgucm91bmQodGhpcy5lbGFwc2VkICogMTAwKSAvIDEwMCxcbiAgICAgIHRpZXIsXG4gICAgfTtcblxuICAgIGNvbnN0IGlzTmV3QmVzdCA9IGlzQmV0dGVyUmVjb3JkKHJlY29yZCwgdGhpcy5iZXN0UmVjb3JkKTtcbiAgICBpZiAoaXNOZXdCZXN0KSB7XG4gICAgICB0aGlzLmJlc3RSZWNvcmQgPSByZWNvcmQ7XG4gICAgICB2b2lkIHNhdmVTdGF0ZShCRVNUX1NUT1JBR0VfS0VZLCByZWNvcmQpO1xuICAgIH1cblxuICAgIHRoaXMuZ29hbFRpZXJCYWRnZS50ZXh0Q29udGVudCA9IHRoaXMucGxheWVyLmhlYXJ0UmluZ0NsZWFyZWRcbiAgICAgID8gYFx1RDgzRFx1REM5NiAke2dvYWxGbG9vcn1GIFx1MzBCNFx1MzBGQ1x1MzBFQiAmIFx1MzBDRlx1MzBGQ1x1MzBDOFx1N0E4MVx1NzgzNFx1RkYwMWBcbiAgICAgIDogZ29hbEZsb29yQmFkZ2VUZXh0KGdvYWxGbG9vcik7XG4gICAgdGhpcy5nb2FsVGllckJhZGdlLmNsYXNzTmFtZSA9IGBnb2FsLXRpZXItYmFkZ2UgJHt0aWVyfWA7XG4gICAgdGhpcy5nb2FsVGl0bGVFbC50ZXh0Q29udGVudCA9IHRoaXMucGxheWVyLmhlYXJ0UmluZ0NsZWFyZWRcbiAgICAgID8gJ1x1RDgzRFx1REM5NiBcdTMwQ0ZcdTMwRkNcdTMwQzhcdTdBODFcdTc4MzRcdTMwQjRcdTMwRkNcdTMwRUJcdUZGMDEnXG4gICAgICA6IGAke2dvYWxGbG9vcn1GIFx1MzBCNFx1MzBGQ1x1MzBFQlx1RkYwMWA7XG4gICAgdGhpcy5nb2FsRmxvb3JFbC50ZXh0Q29udGVudCA9IGAke2dvYWxGbG9vcn1GIChcdTAwRDcke2dvYWxGbG9vcn0pYDtcbiAgICB0aGlzLmdvYWxUcmlja0VsLnRleHRDb250ZW50ID0gYCR7cmVjb3JkLnRyaWNrU2NvcmUudG9Mb2NhbGVTdHJpbmcoKX1cdTcwQjlgO1xuICAgIHRoaXMuZ29hbFRpbWVFbC50ZXh0Q29udGVudCA9IGAke3JlY29yZC50aW1lLnRvRml4ZWQoMil9XHU3OUQyYDtcbiAgICB0aGlzLmdvYWxCcmVha2Rvd25Ucmlja0VsLnRleHRDb250ZW50ID0gYCR7dGhpcy5wbGF5ZXIudHJpY2tPbmx5U2NvcmUudG9Mb2NhbGVTdHJpbmcoKX1cdTcwQjlgO1xuICAgIGlmICh0aGlzLnBsYXllci5oZWFydFJpbmdDbGVhcmVkKSB7XG4gICAgICB0aGlzLmdvYWxCcmVha2Rvd25IZWFydEVsLnRleHRDb250ZW50ID0gYCske3RoaXMucGxheWVyLmhlYXJ0UmluZ0JvbnVzLnRvTG9jYWxlU3RyaW5nKCl9XHU3MEI5XHVGRjA4XHU5MDU0XHU2MjEwXHVGRjAxXHVGRjA5YDtcbiAgICAgIHRoaXMuZ29hbEJyZWFrZG93bkhlYXJ0RWwuc3R5bGUuY29sb3IgPSAnI2ZmZTA0ZCc7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZ29hbEJyZWFrZG93bkhlYXJ0RWwudGV4dENvbnRlbnQgPSAnXHU2NzJBXHU5MDU0XHU2MjEwICgwXHU3MEI5KSc7XG4gICAgICB0aGlzLmdvYWxCcmVha2Rvd25IZWFydEVsLnN0eWxlLmNvbG9yID0gJyNiOGM4ZGMnO1xuICAgIH1cbiAgICB0aGlzLmdvYWxCZXN0VmFsRWwudGV4dENvbnRlbnQgPSB0aGlzLmJlc3RSZWNvcmRcbiAgICAgID8gYCR7dGhpcy5iZXN0UmVjb3JkLmdvYWxGbG9vcn1GIC8gJHt0aGlzLmJlc3RSZWNvcmQudHJpY2tTY29yZS50b0xvY2FsZVN0cmluZygpfVx1NzBCOSAvICR7dGhpcy5iZXN0UmVjb3JkLnRpbWUudG9GaXhlZCgyKX1cdTc5RDJgXG4gICAgICA6ICctLSc7XG4gICAgdGhpcy5nb2FsTmV3QmVzdEVsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc05ld0Jlc3QpO1xuXG4gICAgdGhpcy5nb2FsU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ3Zpc2libGUnKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93VG9hc3QodGV4dDogc3RyaW5nLCB0b25lOiAnb3JhbmdlJyB8ICdjeWFuJyB8ICdnb2xkJyB8ICdwaW5rJyA9ICdvcmFuZ2UnKTogdm9pZCB7XG4gICAgdGhpcy5zdGF0dXNUb2FzdEVsLnRleHRDb250ZW50ID0gdGV4dDtcbiAgICB0aGlzLnN0YXR1c1RvYXN0RWwuY2xhc3NOYW1lID0gYHNob3cgJHt0b25lfWA7XG4gICAgdGhpcy50b2FzdFRpbWVyID0gMS42NTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1RyaWNrUG9wdXAodGV4dDogc3RyaW5nLCBpc0dvbGRlbiA9IGZhbHNlKTogdm9pZCB7XG4gICAgdGhpcy50cmlja1BvcHVwRWwudGV4dENvbnRlbnQgPSB0ZXh0O1xuICAgIHRoaXMudHJpY2tQb3B1cEVsLmNsYXNzTmFtZSA9IGlzR29sZGVuID8gJ3Nob3cgZ29sZGVuJyA6ICdzaG93JztcbiAgICB0aGlzLnRyaWNrUG9wdXBUaW1lciA9IGlzR29sZGVuID8gMi40IDogMS45NTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlQ291bnRkb3duRGlzcGxheSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5jb3VudGRvd25UaW1lciA+IDEuNikge1xuICAgICAgaWYgKHRoaXMubGFzdENvdW50ZG93blN0ZXAgIT09IDMpIHtcbiAgICAgICAgdGhpcy5sYXN0Q291bnRkb3duU3RlcCA9IDM7XG4gICAgICAgIHRoaXMuY291bnRkb3duT3ZlcmxheUVsLnN0eWxlLmRpc3BsYXkgPSAnZmxleCc7XG4gICAgICAgIHRoaXMuY291bnRkb3duVGV4dEVsLnRleHRDb250ZW50ID0gJzMnO1xuICAgICAgICB0aGlzLmNvdW50ZG93blRleHRFbC5jbGFzc05hbWUgPSAnc2hvdyc7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheSgnY291bnRkb3duJywgeyB2b2x1bWU6IDAuNzIgfSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLmNvdW50ZG93blRpbWVyID4gMC44KSB7XG4gICAgICBpZiAodGhpcy5sYXN0Q291bnRkb3duU3RlcCAhPT0gMikge1xuICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gMjtcbiAgICAgICAgdGhpcy5jb3VudGRvd25PdmVybGF5RWwuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICAgICAgdGhpcy5jb3VudGRvd25UZXh0RWwudGV4dENvbnRlbnQgPSAnMic7XG4gICAgICAgIHRoaXMuY291bnRkb3duVGV4dEVsLmNsYXNzTmFtZSA9ICdzaG93JztcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjb3VudGRvd24nLCB7IHZvbHVtZTogMC43NSB9KTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMuY291bnRkb3duVGltZXIgPiAwKSB7XG4gICAgICBpZiAodGhpcy5sYXN0Q291bnRkb3duU3RlcCAhPT0gMSkge1xuICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gMTtcbiAgICAgICAgdGhpcy5jb3VudGRvd25PdmVybGF5RWwuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICAgICAgdGhpcy5jb3VudGRvd25UZXh0RWwudGV4dENvbnRlbnQgPSAnMSc7XG4gICAgICAgIHRoaXMuY291bnRkb3duVGV4dEVsLmNsYXNzTmFtZSA9ICdzaG93JztcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5KCdjb3VudGRvd24nLCB7IHZvbHVtZTogMC44IH0pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMud29ybGRUaW1lICs9IGR0O1xuICAgIHRoaXMud29ybGQub2NlYW5Vbmlmb3Jtcy51VGltZS52YWx1ZSA9IHRoaXMud29ybGRUaW1lO1xuXG4gICAgdXBkYXRlTW92aW5nTGlmdHModGhpcy5jb3Vyc2UsIHRoaXMud29ybGRUaW1lLCBkdCk7XG4gICAgZm9yIChjb25zdCBsaWZ0IG9mIHRoaXMuY291cnNlLm1vdmluZ0xpZnRzKSB7XG4gICAgICBjb25zdCBtZXNoID0gdGhpcy53b3JsZC5saWZ0TWVzaGVzLmdldChsaWZ0LmlkKTtcbiAgICAgIGlmIChtZXNoKSBtZXNoLnBvc2l0aW9uLnkgPSBsaWZ0LmN1cnJlbnRZO1xuICAgIH1cbiAgICBmb3IgKGNvbnN0IGJhciBvZiB0aGlzLmNvdXJzZS5zcGlubmluZ0JhcnMpIHtcbiAgICAgIGNvbnN0IG1lc2ggPSB0aGlzLndvcmxkLnNwaW5uaW5nQmFyTWVzaGVzLmdldChiYXIuaWQpO1xuICAgICAgaWYgKG1lc2gpIG1lc2gucm90YXRpb24ueSA9IGJhci5hbmdsZTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBwZW5kIG9mIHRoaXMuY291cnNlLnBlbmR1bHVtcykge1xuICAgICAgY29uc3QgbWVzaCA9IHRoaXMud29ybGQucGVuZHVsdW1NZXNoZXMuZ2V0KHBlbmQuaWQpO1xuICAgICAgaWYgKG1lc2gpIG1lc2gucm90YXRpb24ueiA9IHBlbmQuYW5nbGU7XG4gICAgfVxuICAgIGZvciAoY29uc3QgcnAgb2YgdGhpcy5jb3Vyc2Uucm90YXRpbmdQbGF0Zm9ybXMpIHtcbiAgICAgIGNvbnN0IG1lc2ggPSB0aGlzLndvcmxkLnJvdFBsYXRNZXNoZXMuZ2V0KHJwLmlkKTtcbiAgICAgIGlmIChtZXNoKSBtZXNoLnJvdGF0aW9uLnkgPSBycC5hbmdsZTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBzcCBvZiB0aGlzLmNvdXJzZS5zbGlkaW5nUGxhdGZvcm1zKSB7XG4gICAgICBjb25zdCBtZXNoID0gdGhpcy53b3JsZC5zbGlkaW5nUGxhdE1lc2hlcy5nZXQoc3AuaWQpO1xuICAgICAgaWYgKG1lc2gpIHtcbiAgICAgICAgbWVzaC5wb3NpdGlvbi54ID0gc3AuY3VycmVudFg7XG4gICAgICAgIG1lc2gucG9zaXRpb24ueiA9IHNwLmN1cnJlbnRaO1xuICAgICAgfVxuICAgIH1cbiAgICBmb3IgKGNvbnN0IGRpc2Mgb2YgdGhpcy5jb3Vyc2Uucm90YXRpbmdEaXNjcykge1xuICAgICAgY29uc3QgbWVzaCA9IHRoaXMud29ybGQucm90RGlzY01lc2hlcy5nZXQoZGlzYy5pZCk7XG4gICAgICBpZiAobWVzaCkgbWVzaC5yb3RhdGlvbi55ID0gZGlzYy5hbmdsZTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBibXAgb2YgdGhpcy5jb3Vyc2UuYnVtcGVycykge1xuICAgICAgY29uc3QgbWVzaCA9IHRoaXMud29ybGQuYnVtcGVyTWVzaGVzLmdldChibXAuaWQpO1xuICAgICAgaWYgKG1lc2gpIHtcbiAgICAgICAgY29uc3QgcyA9IGJtcC5oaXRQdWxzZTtcbiAgICAgICAgaWYgKHMgPiAwLjAwMSkge1xuICAgICAgICAgIGNvbnN0IGJvdW5jZSA9IE1hdGguc2luKHMgKiBNYXRoLlBJKTtcbiAgICAgICAgICBtZXNoLnNjYWxlLnNldCgxICsgYm91bmNlICogMC4yOCwgMSAtIGJvdW5jZSAqIDAuMiwgMSArIGJvdW5jZSAqIDAuMjgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIG1lc2guc2NhbGUuc2V0KDEsIDEsIDEpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChjb25zdCByaW5nIG9mIHRoaXMud29ybGQuanVtcFBhZFJpbmdzKSB7XG4gICAgICBjb25zdCBiYXNlWSA9IHJpbmcudXNlckRhdGEuYmFzZVkgYXMgbnVtYmVyO1xuICAgICAgY29uc3QgcGhhc2UgPSByaW5nLnVzZXJEYXRhLnBoYXNlIGFzIG51bWJlcjtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy53b3JsZFRpbWUgKiA1LjIgKyBwaGFzZSk7XG4gICAgICByaW5nLnBvc2l0aW9uLnkgPSBiYXNlWSArIHB1bHNlICogMC4yNDtcbiAgICAgIGNvbnN0IHNjID0gMC45MiArIHB1bHNlICogMC4xNjtcbiAgICAgIHJpbmcuc2NhbGUuc2V0KHNjLCBzYywgMSk7XG4gICAgfVxuXG4gICAgdGhpcy53b3JsZC51cGRhdGVTa3lFZmZlY3RzKHRoaXMud29ybGRUaW1lLCBkdCwgdGhpcy5wbGF5ZXIuaGVhcnRSaW5nQ2xlYXJlZCk7XG5cbiAgICB0aGlzLndvcmxkLmNsb3Vkc0dyb3VwLmNoaWxkcmVuLmZvckVhY2goKGMsIGlkeCkgPT4ge1xuICAgICAgYy5wb3NpdGlvbi54ICs9IE1hdGguc2luKHRoaXMud29ybGRUaW1lICogMC4wOCArIGlkeCkgKiAwLjAxNTtcbiAgICB9KTtcblxuICAgIGZvciAoY29uc3QgYXJyb3cgb2YgdGhpcy53b3JsZC5hcnJvd3NHcm91cC5jaGlsZHJlbikge1xuICAgICAgY29uc3QgYmFzZVkgPSBhcnJvdy51c2VyRGF0YS5iYXNlWSBhcyBudW1iZXI7XG4gICAgICBjb25zdCBwaGFzZSA9IGFycm93LnVzZXJEYXRhLnBoYXNlIGFzIG51bWJlcjtcbiAgICAgIGFycm93LnBvc2l0aW9uLnkgPSBiYXNlWSArIE1hdGguc2luKHRoaXMud29ybGRUaW1lICogMy42ICsgcGhhc2UpICogMC4xNjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgY29uc3QgaW5wdXQgPSB0aGlzLmlucHV0LnBvbGwoKTtcbiAgICAgIGlmIChpbnB1dC5yZXN0YXJ0UHJlc3NlZCkge1xuICAgICAgICB0aGlzLnN0YXJ0UnVuKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgbGV0IGFsbG93Q29udHJvbCA9IGZhbHNlO1xuICAgICAgaWYgKHRoaXMuY291bnRkb3duVGltZXIgPiAwKSB7XG4gICAgICAgIHRoaXMuY291bnRkb3duVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmNvdW50ZG93blRpbWVyIC0gZHQpO1xuICAgICAgICBpZiAodGhpcy5jb3VudGRvd25UaW1lciA+IDApIHtcbiAgICAgICAgICB0aGlzLnVwZGF0ZUNvdW50ZG93bkRpc3BsYXkoKTtcbiAgICAgICAgICBhbGxvd0NvbnRyb2wgPSBmYWxzZTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gMDtcbiAgICAgICAgICB0aGlzLmdvQmFubmVyVGltZXIgPSAwLjU7XG4gICAgICAgICAgdGhpcy5jb3VudGRvd25PdmVybGF5RWwuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICAgICAgICB0aGlzLmNvdW50ZG93blRleHRFbC50ZXh0Q29udGVudCA9ICdHTyEnO1xuICAgICAgICAgIHRoaXMuY291bnRkb3duVGV4dEVsLmNsYXNzTmFtZSA9ICdzaG93IGdvJztcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXkoJ2dvJywgeyB2b2x1bWU6IDAuODggfSk7XG4gICAgICAgICAgYWxsb3dDb250cm9sID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWxsb3dDb250cm9sID0gdHJ1ZTtcbiAgICAgICAgaWYgKHRoaXMuZ29CYW5uZXJUaW1lciA+IDApIHtcbiAgICAgICAgICB0aGlzLmdvQmFubmVyVGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmdvQmFubmVyVGltZXIgLSBkdCk7XG4gICAgICAgICAgaWYgKHRoaXMuZ29CYW5uZXJUaW1lciA8PSAwKSB7XG4gICAgICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gLTE7XG4gICAgICAgICAgICB0aGlzLmhpZGVDb3VudGRvd25PdmVybGF5KCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChhbGxvd0NvbnRyb2wpIHtcbiAgICAgICAgdGhpcy5lbGFwc2VkICs9IGR0O1xuICAgICAgfVxuICAgICAgc3RlcFBhcmtvdXJQaHlzaWNzKFxuICAgICAgICB0aGlzLnBsYXllcixcbiAgICAgICAgaW5wdXQsXG4gICAgICAgIHRoaXMuY291cnNlLFxuICAgICAgICB0aGlzLmNhbUN0cmwueWF3LFxuICAgICAgICBkdCxcbiAgICAgICAgYWxsb3dDb250cm9sLFxuICAgICAgICB0aGlzLnBoeXNpY3NFdmVudHNcbiAgICAgICk7XG5cbiAgICAgIGlmICh0aGlzLnRvYXN0VGltZXIgPiAwKSB7XG4gICAgICAgIHRoaXMudG9hc3RUaW1lciAtPSBkdDtcbiAgICAgICAgaWYgKHRoaXMudG9hc3RUaW1lciA8PSAwKSB7XG4gICAgICAgICAgdGhpcy5zdGF0dXNUb2FzdEVsLmNsYXNzTmFtZSA9ICcnO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLnRyaWNrUG9wdXBUaW1lciA+IDApIHtcbiAgICAgICAgdGhpcy50cmlja1BvcHVwVGltZXIgLT0gZHQ7XG4gICAgICAgIGlmICh0aGlzLnRyaWNrUG9wdXBUaW1lciA8PSAwKSB7XG4gICAgICAgICAgdGhpcy50cmlja1BvcHVwRWwuY2xhc3NOYW1lID0gJyc7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgaWYgKHRoaXMuaGVhcnRCYW5uZXJUaW1lciA+IDApIHtcbiAgICAgICAgdGhpcy5oZWFydEJhbm5lclRpbWVyIC09IGR0O1xuICAgICAgICBpZiAodGhpcy5oZWFydEJhbm5lclRpbWVyIDw9IDApIHtcbiAgICAgICAgICB0aGlzLmhlYXJ0QmFubmVyRWwuY2xhc3NOYW1lID0gJyc7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuc2NyZWVuID09PSAnZ2FtZW92ZXInKSB7XG4gICAgICBpZiAodGhpcy5oZWFydEJhbm5lclRpbWVyID4gMCkge1xuICAgICAgICB0aGlzLmhlYXJ0QmFubmVyVGltZXIgLT0gZHQ7XG4gICAgICAgIGlmICh0aGlzLmhlYXJ0QmFubmVyVGltZXIgPD0gMCkge1xuICAgICAgICAgIHRoaXMuaGVhcnRCYW5uZXJFbC5jbGFzc05hbWUgPSAnJztcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgY29uc3QgZW1wdHlJbnB1dCA9IHtcbiAgICAgICAgbW92ZVg6IDAsXG4gICAgICAgIG1vdmVZOiAwLFxuICAgICAgICBqdW1wSGVsZDogZmFsc2UsXG4gICAgICAgIGp1bXBQcmVzc2VkOiBmYWxzZSxcbiAgICAgICAgc2xpZGVIZWxkOiBmYWxzZSxcbiAgICAgICAgc2xpZGVQcmVzc2VkOiBmYWxzZSxcbiAgICAgICAgcmVzdGFydFByZXNzZWQ6IGZhbHNlLFxuICAgICAgICB1c2luZ1RvdWNoOiB0aGlzLmlucHV0LnVzaW5nVG91Y2gsXG4gICAgICB9O1xuICAgICAgc3RlcFBhcmtvdXJQaHlzaWNzKFxuICAgICAgICB0aGlzLnBsYXllcixcbiAgICAgICAgZW1wdHlJbnB1dCxcbiAgICAgICAgdGhpcy5jb3Vyc2UsXG4gICAgICAgIHRoaXMuY2FtQ3RybC55YXcsXG4gICAgICAgIGR0LFxuICAgICAgICBmYWxzZSxcbiAgICAgICAgdGhpcy5waHlzaWNzRXZlbnRzXG4gICAgICApO1xuICAgIH1cblxuICAgIHRoaXMua29oYWt1LnVwZGF0ZSh0aGlzLnBsYXllciwgZHQpO1xuICAgIHRoaXMuY2FtQ3RybC51cGRhdGUodGhpcy5wbGF5ZXIsIHRoaXMuY291cnNlLCBkdCk7XG4gICAgdGhpcy5jYW1DdHJsLnVwZGF0ZUZsb29yT2NjbHVzaW9uKHRoaXMucGxheWVyLCB0aGlzLndvcmxkLmZsb29yT2NjbHVkZXJzLCBkdCk7XG5cbiAgICB0aGlzLmRpckxpZ2h0LnBvc2l0aW9uLnNldCh0aGlzLnBsYXllci54ICsgMjIsIHRoaXMucGxheWVyLnkgKyA0MiwgdGhpcy5wbGF5ZXIueiArIDIwKTtcbiAgICB0aGlzLmRpckxpZ2h0LnRhcmdldC5wb3NpdGlvbi5zZXQodGhpcy5wbGF5ZXIueCwgdGhpcy5wbGF5ZXIueSwgdGhpcy5wbGF5ZXIueik7XG4gICAgdGhpcy5kaXJMaWdodC50YXJnZXQudXBkYXRlTWF0cml4V29ybGQoKTtcblxuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIGdldFJlbWFpbmluZ0Rpc3RhbmNlKCk6IG51bWJlciB7XG4gICAgcmV0dXJuIE1hdGgubWF4KDAsIE1hdGgucm91bmQodGhpcy5wbGF5ZXIueiAtIHRoaXMuY291cnNlLmdvYWxaKSk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUh1ZCgpOiB2b2lkIHtcbiAgICBjb25zdCByZW1EaXN0ID0gdGhpcy5nZXRSZW1haW5pbmdEaXN0YW5jZSgpO1xuICAgIGNvbnN0IGZsb29yID0gTWF0aC5tYXgoMSwgTWF0aC5taW4odGhpcy5jb3Vyc2UudG90YWxGbG9vcnMsIHRoaXMucGxheWVyLmN1cnJlbnRTZWN0aW9uKSk7XG4gICAgdGhpcy5odWREaXN0RWwudGV4dENvbnRlbnQgPSBgJHtyZW1EaXN0fWA7XG4gICAgdGhpcy5odWRTZWNFbC50ZXh0Q29udGVudCA9IGAke2Zsb29yfUZgO1xuICAgIHRoaXMuaHVkTXVsdEVsLnRleHRDb250ZW50ID0gYFx1MDBENyR7Zmxvb3J9YDtcbiAgICB0aGlzLmh1ZFRpbWVFbC50ZXh0Q29udGVudCA9IHRoaXMuZWxhcHNlZC50b0ZpeGVkKDIpO1xuICAgIHRoaXMuaHVkVHJpY2tFbC50ZXh0Q29udGVudCA9IHRoaXMucGxheWVyLnRyaWNrU2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICBpZiAodGhpcy5wbGF5ZXIudHJpY2tDaGFpbiA+PSAyKSB7XG4gICAgICB0aGlzLmh1ZENoYWluRWwudGV4dENvbnRlbnQgPSBgJHt0aGlzLnBsYXllci50cmlja0NoYWlufVx1OTAyM1x1N0Q5QWA7XG4gICAgICB0aGlzLmh1ZENoYWluRWwuY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuaHVkQ2hhaW5FbC5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUnKTtcbiAgICB9XG5cbiAgICAvLyBMaXZlIGFpcmJvcm5lIHNwaW4gY291bnQsIGhhbmctdGltZSBzZWNvbmRzLCBhbmQgcHJvamVjdGVkIHBvaW50cyFcbiAgICBpZiAoIXRoaXMucGxheWVyLmdyb3VuZGVkICYmIHRoaXMucGxheWVyLmFpclNwaW5Db3VudCA+PSAxKSB7XG4gICAgICBjb25zdCBwcmV2aWV3ID0gY29tcHV0ZUFpclRyaWNrUmV3YXJkKHRoaXMucGxheWVyLCBmbG9vciwgZmFsc2UpO1xuICAgICAgdGhpcy5haXJUcmlja0xpdmVFbC50ZXh0Q29udGVudCA9XG4gICAgICAgIGBcdUQ4M0NcdURGMDAgJHt0aGlzLnBsYXllci5haXJTcGluQ291bnR9XHU1NkRFXHU4RUUyIFx1RkY1QyBcdTZFREVcdTdBN0EgJHt0aGlzLnBsYXllci5haXJUaW1lLnRvRml4ZWQoMSl9XHU3OUQyIFx1RkY1QyBcdTUyQTBcdTcwQjkgKyR7cHJldmlldy50b3RhbC50b0xvY2FsZVN0cmluZygpfVx1NzBCOWA7XG4gICAgICB0aGlzLmFpclRyaWNrTGl2ZUVsLmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5haXJUcmlja0xpdmVFbC5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvblJlc2l6ZSgpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gd2luZG93LmlubmVyV2lkdGg7XG4gICAgY29uc3QgaCA9IE1hdGgubWF4KDEsIHdpbmRvdy5pbm5lckhlaWdodCk7XG4gICAgdGhpcy5jYW1lcmEuYXNwZWN0ID0gdyAvIGg7XG4gICAgdGhpcy5jYW1lcmEudXBkYXRlUHJvamVjdGlvbk1hdHJpeCgpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0U2l6ZSh3LCBoLCBmYWxzZSk7XG4gIH1cblxuICBwcml2YXRlIGxvb3AgPSAobm93PzogbnVtYmVyKTogdm9pZCA9PiB7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRoaXMubG9vcCk7XG4gICAgdGhpcy50aW1lci51cGRhdGUobm93KTtcbiAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcblxuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4odGhpcy50aW1lci5nZXREZWx0YSgpLCAwLjA1KTtcbiAgICB0aGlzLmFjY3VtdWxhdG9yICs9IGR0O1xuICAgIHdoaWxlICh0aGlzLmFjY3VtdWxhdG9yID49IHRoaXMuZml4ZWREdCkge1xuICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbih0aGlzLmZpeGVkRHQpO1xuICAgICAgdGhpcy5hY2N1bXVsYXRvciAtPSB0aGlzLmZpeGVkRHQ7XG4gICAgfVxuXG4gICAgdGhpcy5yZW5kZXJlci5yZW5kZXIodGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpO1xuICB9O1xuXG4gIHByaXZhdGUgc3luY1dpbmRvd1N0YXRlKCk6IHZvaWQge1xuICAgIGlmICghd2luZG93LmdhbWUpIHJldHVybjtcbiAgICBjb25zdCBmbG9vciA9IE1hdGgubWF4KDEsIE1hdGgubWluKHRoaXMuY291cnNlLnRvdGFsRmxvb3JzLCB0aGlzLnBsYXllci5jdXJyZW50U2VjdGlvbikpO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjcmVlbiA9IHRoaXMuc2NyZWVuO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gdGhpcy5wbGF5ZXIudHJpY2tTY29yZTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5mbG9vciA9IGZsb29yO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnRvdGFsRmxvb3JzID0gdGhpcy5jb3Vyc2UudG90YWxGbG9vcnM7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuc2VjdGlvbiA9IGZsb29yO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLm11bHRpcGxpZXIgPSBmbG9vcjtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5yZW1haW5pbmdEaXN0YW5jZSA9IHRoaXMuZ2V0UmVtYWluaW5nRGlzdGFuY2UoKTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5hbHRpdHVkZSA9IE1hdGgucm91bmQodGhpcy5wbGF5ZXIuYWx0aXR1ZGUgKiAxMCkgLyAxMDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5tYXhBbHRpdHVkZSA9IE1hdGgucm91bmQodGhpcy5wbGF5ZXIubWF4TGFuZGVkQWx0aXR1ZGUgKiAxMCkgLyAxMDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS50cmlja1Njb3JlID0gdGhpcy5wbGF5ZXIudHJpY2tTY29yZTtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS50cmlja09ubHlTY29yZSA9IHRoaXMucGxheWVyLnRyaWNrT25seVNjb3JlO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLnRyaWNrQ2hhaW4gPSB0aGlzLnBsYXllci50cmlja0NoYWluO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmFpclRpbWUgPSBNYXRoLnJvdW5kKHRoaXMucGxheWVyLmFpclRpbWUgKiAxMDApIC8gMTAwO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmFpclNwaW5Db3VudCA9IHRoaXMucGxheWVyLmFpclNwaW5Db3VudDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5oZWFydFJpbmdDbGVhcmVkID0gdGhpcy5wbGF5ZXIuaGVhcnRSaW5nQ2xlYXJlZDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5oZWFydFJpbmdCb251cyA9IHRoaXMucGxheWVyLmhlYXJ0UmluZ0JvbnVzO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlLmVsYXBzZWQgPSBNYXRoLnJvdW5kKHRoaXMuZWxhcHNlZCAqIDEwMCkgLyAxMDA7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuY291bnRkb3duID0gTWF0aC5tYXgoMCwgTWF0aC5yb3VuZCh0aGlzLmNvdW50ZG93blRpbWVyICogMTAwKSAvIDEwMCk7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuZ29hbFRpZXIgPSB0aGlzLnBsYXllci5nb2FsVGllcjtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5nb2FsRmxvb3IgPSB0aGlzLnBsYXllci5nb2FsRmxvb3I7XG4gICAgd2luZG93LmdhbWUuc3RhdGUuYmVzdCA9IHRoaXMuYmVzdFJlY29yZDtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5wbGF5ZXIgPSB7XG4gICAgICB4OiBNYXRoLnJvdW5kKHRoaXMucGxheWVyLnggKiAxMDApIC8gMTAwLFxuICAgICAgeTogTWF0aC5yb3VuZCh0aGlzLnBsYXllci55ICogMTAwKSAvIDEwMCxcbiAgICAgIHo6IE1hdGgucm91bmQodGhpcy5wbGF5ZXIueiAqIDEwMCkgLyAxMDAsXG4gICAgICB2eDogTWF0aC5yb3VuZCh0aGlzLnBsYXllci52eCAqIDEwMCkgLyAxMDAsXG4gICAgICB2eTogTWF0aC5yb3VuZCh0aGlzLnBsYXllci52eSAqIDEwMCkgLyAxMDAsXG4gICAgICB2ejogTWF0aC5yb3VuZCh0aGlzLnBsYXllci52eiAqIDEwMCkgLyAxMDAsXG4gICAgICBncm91bmRlZDogdGhpcy5wbGF5ZXIuZ3JvdW5kZWQsXG4gICAgICBkb3VibGVKdW1wQXZhaWxhYmxlOiB0aGlzLnBsYXllci5kb3VibGVKdW1wQXZhaWxhYmxlLFxuICAgICAgYWlyVHJpY2tBY3RpdmU6IHRoaXMucGxheWVyLmFpclRyaWNrQWN0aXZlLFxuICAgICAgYWN0aW9uOiB0aGlzLnBsYXllci5hY3Rpb24sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgdGVsZXBvcnRGbG9vcihmbG9vcjogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycpIHRoaXMuc3RhcnRSdW4oKTtcbiAgICB0aGlzLmNvdW50ZG93blRpbWVyID0gMDtcbiAgICB0aGlzLmdvQmFubmVyVGltZXIgPSAwO1xuICAgIHRoaXMubGFzdENvdW50ZG93blN0ZXAgPSAtMTtcbiAgICB0aGlzLmhpZGVDb3VudGRvd25PdmVybGF5KCk7XG4gICAgcmVzZXRQbGF5ZXJUb0NoZWNrcG9pbnQodGhpcy5wbGF5ZXIsIHRoaXMuY291cnNlLCBmbG9vcik7XG4gICAgdGhpcy5rb2hha3UudXBkYXRlKHRoaXMucGxheWVyLCAxIC8gNjApO1xuICAgIHRoaXMuY2FtQ3RybC5zbmFwVG9QbGF5ZXIodGhpcy5wbGF5ZXIpO1xuICAgIHRoaXMudXBkYXRlSHVkKCk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdGVsZXBvcnRTa3lSb3V0ZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgdGhpcy5zdGFydFJ1bigpO1xuICAgIHRoaXMuY291bnRkb3duVGltZXIgPSAwO1xuICAgIHRoaXMuZ29CYW5uZXJUaW1lciA9IDA7XG4gICAgdGhpcy5sYXN0Q291bnRkb3duU3RlcCA9IC0xO1xuICAgIHRoaXMuaGlkZUNvdW50ZG93bk92ZXJsYXkoKTtcbiAgICByZXNldFBsYXllclRvQ2hlY2twb2ludCh0aGlzLnBsYXllciwgdGhpcy5jb3Vyc2UsIDUpO1xuICAgIHRoaXMucGxheWVyLnggPSAwO1xuICAgIHRoaXMucGxheWVyLnkgPSB0aGlzLmNvdXJzZS5mbG9vckhlaWdodHNbNF07XG4gICAgdGhpcy5wbGF5ZXIueiA9IC0zMjE7XG4gICAgdGhpcy5wbGF5ZXIudnogPSAtMTY7XG4gICAgdGhpcy5wbGF5ZXIuZ3JvdW5kZWQgPSB0cnVlO1xuICAgIHRoaXMucGxheWVyLmN1cnJlbnRTZWN0aW9uID0gNTtcbiAgICB0aGlzLmtvaGFrdS51cGRhdGUodGhpcy5wbGF5ZXIsIDEgLyA2MCk7XG4gICAgdGhpcy5jYW1DdHJsLnNuYXBUb1BsYXllcih0aGlzLnBsYXllcik7XG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBleHBvc2VXaW5kb3dHYW1lKCk6IHZvaWQge1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgc3RhdGU6IHtcbiAgICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgICAgc2NvcmU6IDAsXG4gICAgICAgIGxpdmVzOiAxLFxuICAgICAgICBmbG9vcjogMSxcbiAgICAgICAgdG90YWxGbG9vcnM6IHRoaXMuY291cnNlLnRvdGFsRmxvb3JzLFxuICAgICAgICBzZWN0aW9uOiAxLFxuICAgICAgICBtdWx0aXBsaWVyOiAxLFxuICAgICAgICByZW1haW5pbmdEaXN0YW5jZTogdGhpcy5jb3Vyc2UuY291cnNlTGVuZ3RoLFxuICAgICAgICBhbHRpdHVkZTogdGhpcy5wbGF5ZXIuYWx0aXR1ZGUsXG4gICAgICAgIG1heEFsdGl0dWRlOiB0aGlzLnBsYXllci5tYXhMYW5kZWRBbHRpdHVkZSxcbiAgICAgICAgdHJpY2tTY29yZTogMCxcbiAgICAgICAgdHJpY2tPbmx5U2NvcmU6IDAsXG4gICAgICAgIHRyaWNrQ2hhaW46IDAsXG4gICAgICAgIGFpclRpbWU6IDAsXG4gICAgICAgIGFpclNwaW5Db3VudDogMCxcbiAgICAgICAgaGVhcnRSaW5nQ2xlYXJlZDogZmFsc2UsXG4gICAgICAgIGhlYXJ0UmluZ0JvbnVzOiAwLFxuICAgICAgICBlbGFwc2VkOiAwLFxuICAgICAgICBjb3VudGRvd246IDAsXG4gICAgICAgIGdvYWxUaWVyOiBudWxsLFxuICAgICAgICBnb2FsRmxvb3I6IG51bGwsXG4gICAgICAgIGJlc3Q6IHRoaXMuYmVzdFJlY29yZCxcbiAgICAgICAgcGxheWVyOiB7XG4gICAgICAgICAgeDogdGhpcy5wbGF5ZXIueCxcbiAgICAgICAgICB5OiB0aGlzLnBsYXllci55LFxuICAgICAgICAgIHo6IHRoaXMucGxheWVyLnosXG4gICAgICAgICAgdng6IDAsXG4gICAgICAgICAgdnk6IDAsXG4gICAgICAgICAgdno6IDAsXG4gICAgICAgICAgZ3JvdW5kZWQ6IHRydWUsXG4gICAgICAgICAgZG91YmxlSnVtcEF2YWlsYWJsZTogdHJ1ZSxcbiAgICAgICAgICBhaXJUcmlja0FjdGl2ZTogZmFsc2UsXG4gICAgICAgICAgYWN0aW9uOiAnaWRsZScsXG4gICAgICAgIH0sXG4gICAgICB9LFxuICAgICAgc2ltOiAoc2Vjb25kczogbnVtYmVyKSA9PiB7XG4gICAgICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzIC8gdGhpcy5maXhlZER0KSk7XG4gICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24odGhpcy5maXhlZER0KTtcbiAgICAgICAgfVxuICAgICAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLnNjZW5lLCB0aGlzLmNhbWVyYSk7XG4gICAgICB9LFxuICAgICAgcGF1c2U6ICgpID0+IHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSB0cnVlO1xuICAgICAgfSxcbiAgICAgIHJlc3VtZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZTogKCkgPT4gdGhpcy5zdGFydFJ1bigpLFxuICAgICAgcmVzdGFydFJ1bjogKCkgPT4gdGhpcy5zdGFydFJ1bigpLFxuICAgICAgdGVsZXBvcnRUb0Zsb29yOiAoZmxvb3I6IG51bWJlcikgPT4gdGhpcy50ZWxlcG9ydEZsb29yKGZsb29yKSxcbiAgICAgIHRlbGVwb3J0VG9TZWN0aW9uOiAoc2VjdGlvbjogbnVtYmVyKSA9PiB0aGlzLnRlbGVwb3J0Rmxvb3Ioc2VjdGlvbiksXG4gICAgICB0ZWxlcG9ydFRvU2t5Um91dGU6ICgpID0+IHRoaXMudGVsZXBvcnRTa3lSb3V0ZSgpLFxuICAgICAgdGVsZXBvcnRUb0dvYWw6ICh0aWVyOiBHb2FsVGllciA9ICdnb2xkJykgPT4ge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgdGhpcy5zdGFydFJ1bigpO1xuICAgICAgICB0aGlzLmNvdW50ZG93blRpbWVyID0gMDtcbiAgICAgICAgdGhpcy5nb0Jhbm5lclRpbWVyID0gMDtcbiAgICAgICAgdGhpcy5sYXN0Q291bnRkb3duU3RlcCA9IC0xO1xuICAgICAgICB0aGlzLmhpZGVDb3VudGRvd25PdmVybGF5KCk7XG4gICAgICAgIGNvbnN0IHRhcmdldEZsb29yID0gdGllciA9PT0gJ2dvbGQnID8gNSA6IHRpZXIgPT09ICdzaWx2ZXInID8gMyA6IDE7XG4gICAgICAgIGNvbnN0IHkgPSB0aGlzLmNvdXJzZS5mbG9vckhlaWdodHNbdGFyZ2V0Rmxvb3IgLSAxXTtcbiAgICAgICAgdGhpcy5wbGF5ZXIueCA9IDA7XG4gICAgICAgIHRoaXMucGxheWVyLnkgPSB5O1xuICAgICAgICB0aGlzLnBsYXllci56ID0gdGhpcy5jb3Vyc2UuZ29hbFogLSAwLjU7XG4gICAgICAgIHRoaXMucGxheWVyLnZ6ID0gLTY7XG4gICAgICAgIHRoaXMucGxheWVyLmdyb3VuZGVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5wbGF5ZXIuY3VycmVudFNlY3Rpb24gPSB0YXJnZXRGbG9vcjtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMDsgaSsrKSB7XG4gICAgICAgICAgdGhpcy5zdGVwU2ltdWxhdGlvbih0aGlzLmZpeGVkRHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucmVuZGVyZXIucmVuZGVyKHRoaXMuc2NlbmUsIHRoaXMuY2FtZXJhKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5jb25zdCBnYW1lID0gbmV3IEtvaGFrdVBhcmtvdXJHYW1lKCk7XG52b2lkIGdhbWUuaW5pdCgpO1xuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQWx0aXR1ZGVTaWduLFxuICBCb29zdFJhbXAsXG4gIEJ1bXBlcixcbiAgQ2hlY2twb2ludERhdGEsXG4gIENvdXJzZURhdGEsXG4gIEd1aWRlQXJyb3dEYXRhLFxuICBKdW1wUGFkLFxuICBMb3dHYXRlLFxuICBNb3ZpbmdMaWZ0LFxuICBQZW5kdWx1bSxcbiAgUGxhdGZvcm1Cb3gsXG4gIFJvdGF0aW5nRGlzYyxcbiAgUm90YXRpbmdQbGF0Zm9ybSxcbiAgU2xpZGluZ1BsYXRmb3JtLFxuICBTcGlubmluZ0JhcixcbiAgV2FsbFJ1blBhbmVsLFxuICBXYXlwb2ludERhdGEsXG59IGZyb20gJy4vdHlwZXMnO1xuXG4vKipcbiAqIDUtTGF5ZXIgSGlnaC1TcGVlZCBTdHJhaWdodC1MaW5lIFBhcmFsbGVsIFNreSBQYXJrb3VyIENvdXJzZSAoeiA9IDAgLT4geiA9IC00ODBtKSFcbiAqXG4gKiBDb3JlIERlc2lnbjpcbiAqICAtIENvbnN0YW50IGF1dG9tYXRpYyAxNiBtL3MgZm9yd2FyZCBkYXNoICgtWikgZnJvbSBzdGFydCAoeiA9IDApIHRvIHBhcmFsbGVsIGZpbmlzaCBsaW5lICh6ID0gLTQ4MG0pLlxuICogIC0gMS41eCB3aWRlciBsYW5lcyBhY3Jvc3MgYWxsIDUgcGFyYWxsZWwgbGF5ZXJzICg2LjVtIHZlcnRpY2FsIHNwYWNpbmcpOlxuICogICAgICAxRjogeSA9ICA4LjBtICAoV2lkZSAzNi4wbSBjb250aW51b3VzIGhpZ2h3YXkgXHUyMDE0IHBsYXlhYmxlICYgY29tcGxldGFibGUgb24gMUYgYWxvbmUhKVxuICogICAgICAyRjogeSA9IDE0LjVtICAoVHdpbiB3aWRlIG91dGVyIGxhbmVzIHggPSBcdTAwQjExMi45bSwgdyA9IDEwLjhtLCBvcGVuIGNlbnRyYWwgYXRyaXVtKVxuICogICAgICAzRjogeSA9IDIxLjBtICAoU3RhZ2dlcmVkIGlubmVyLWxlZnQvcmlnaHQgeCA9IFx1MDBCMTguMW0gJiB3aWRlIGNlbnRlciBpc2xhbmRzKVxuICogICAgICA0RjogeSA9IDI3LjVtICAoRWxldmF0ZWQgb3V0ZXIgbGFuZXMgeCA9IFx1MDBCMTExLjRtICsgd2lkZSByb3RhdGluZyBza3ktYnJpZGdlcylcbiAqICAgICAgNUY6IHkgPSAzNC4wbSAgKFJveWFsIGdvbGQgY2VudHJhbCBza3ktZXhwcmVzc3dheSB3ID0gMTUuNm0gXHUyMDE0IHg1IHRyaWNrIG11bHRpcGxpZXIhXG4gKiAgICAgICAgICAgICAgICAgICAgICBGbGFua2VkIGJ5IGhpZ2gtcmlzayBnb2xkZW4gZmxvYXRpbmcgXHUyNTAyIHdhbGxzIGFuZCBcdTI1MTcvXHUyNTFCIGxlZGdlcyBmb3IgKzUsMDAwIGJvbnVzISlcbiAqICAtIEFidW5kYW50IGxvbmdpdHVkaW5hbCBzaWRlIHdhbGxzIGFuZCBhbHRlcm5hdGluZyBmbG9hdGluZyBcdTI1MTcsIFx1MjUxQiAod2FsbCArIGxhbmRhYmxlIHNoZWxmKSBhbmQgXHUyNTAyXG4gKiAgICAoZG91YmxlLXNpZGVkIGtpY2sgcGFuZWwpIHN0cnVjdHVyZXMgYXQgdmFyeWluZyBoZWlnaHRzIGFjcm9zcyBhbGwgMTIgem9uZXMgKDAuLjQ4MG0pLlxuICogIC0gTXVsdGlwbGUgYXNjZW5kaW5nIHJvdXRlIGNob2ljZXMgcmlnaHQgZnJvbSB0aGUgc3RhcnQ7IGZ1bGwgZGVuc2l0eSBtYWludGFpbmVkIHRvIDQ4MG0hXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBidWlsZENvdXJzZURhdGEoKTogQ291cnNlRGF0YSB7XG4gIGNvbnN0IHN0YXJ0WiA9IDA7XG4gIGNvbnN0IGdvYWxaID0gLTQ4MDtcbiAgY29uc3QgY291cnNlTGVuZ3RoID0gc3RhcnRaIC0gZ29hbFo7IC8vIDQ4MG1cbiAgY29uc3QgZmxvb3JIZWlnaHRzID0gWzguMCwgMTQuNSwgMjEuMCwgMjcuNSwgMzQuMF07XG4gIGNvbnN0IFt5MSwgeTIsIHkzLCB5NCwgeTVdID0gZmxvb3JIZWlnaHRzO1xuXG4gIGNvbnN0IHBsYXRmb3JtczogUGxhdGZvcm1Cb3hbXSA9IFtdO1xuICBjb25zdCB3YWxsUGFuZWxzOiBXYWxsUnVuUGFuZWxbXSA9IFtdO1xuICBjb25zdCBzcGlubmluZ0JhcnM6IFNwaW5uaW5nQmFyW10gPSBbXTtcbiAgY29uc3QgcGVuZHVsdW1zOiBQZW5kdWx1bVtdID0gW107XG4gIGNvbnN0IHJvdGF0aW5nUGxhdGZvcm1zOiBSb3RhdGluZ1BsYXRmb3JtW10gPSBbXTtcbiAgY29uc3Qgc2xpZGluZ1BsYXRmb3JtczogU2xpZGluZ1BsYXRmb3JtW10gPSBbXTtcbiAgY29uc3Qgcm90YXRpbmdEaXNjczogUm90YXRpbmdEaXNjW10gPSBbXTtcbiAgY29uc3QgYnVtcGVyczogQnVtcGVyW10gPSBbXTtcbiAgY29uc3QgbG93R2F0ZXM6IExvd0dhdGVbXSA9IFtdO1xuICBjb25zdCBqdW1wUGFkczogSnVtcFBhZFtdID0gW107XG4gIGNvbnN0IG1vdmluZ0xpZnRzOiBNb3ZpbmdMaWZ0W10gPSBbXTtcbiAgY29uc3QgYm9vc3RSYW1wczogQm9vc3RSYW1wW10gPSBbXTtcbiAgY29uc3QgYWx0aXR1ZGVTaWduczogQWx0aXR1ZGVTaWduW10gPSBbXTtcbiAgY29uc3QgY2hlY2twb2ludHM6IENoZWNrcG9pbnREYXRhW10gPSBbXTtcbiAgY29uc3QgYXJyb3dzOiBHdWlkZUFycm93RGF0YVtdID0gW107XG4gIGNvbnN0IHdheXBvaW50czogV2F5cG9pbnREYXRhW10gPSBbXTtcblxuICBjb25zdCBhZGRQbGF0ID0gKHA6IFBsYXRmb3JtQm94KSA9PiBwbGF0Zm9ybXMucHVzaChwKTtcbiAgY29uc3QgYWRkV2FsbCA9ICh3OiBXYWxsUnVuUGFuZWwpID0+IHdhbGxQYW5lbHMucHVzaCh3KTtcbiAgY29uc3QgYWRkQmFyID0gKGI6IE9taXQ8U3Bpbm5pbmdCYXIsICdhbmdsZSc+KSA9PlxuICAgIHNwaW5uaW5nQmFycy5wdXNoKHsgLi4uYiwgYW5nbGU6IGIucGhhc2UgfSk7XG4gIGNvbnN0IGFkZFBlbmR1bHVtID0gKHA6IE9taXQ8UGVuZHVsdW0sICdhbmdsZScgfCAnYm9iWCcgfCAnYm9iWScgfCAnYm9iWic+KSA9PiB7XG4gICAgY29uc3QgYW5nbGUgPSBNYXRoLnNpbihwLnBoYXNlKSAqIHAubWF4QW5nbGU7XG4gICAgcGVuZHVsdW1zLnB1c2goe1xuICAgICAgLi4ucCxcbiAgICAgIGFuZ2xlLFxuICAgICAgYm9iWDogcC5waXZvdFggKyBNYXRoLnNpbihhbmdsZSkgKiBwLmFybUxlbmd0aCxcbiAgICAgIGJvYlk6IHAucGl2b3RZIC0gTWF0aC5jb3MoYW5nbGUpICogcC5hcm1MZW5ndGgsXG4gICAgICBib2JaOiBwLnBpdm90WixcbiAgICB9KTtcbiAgfTtcbiAgY29uc3QgYWRkUm90UGxhdCA9IChycDogT21pdDxSb3RhdGluZ1BsYXRmb3JtLCAnYW5nbGUnIHwgJ3ByZXZBbmdsZSc+KSA9PlxuICAgIHJvdGF0aW5nUGxhdGZvcm1zLnB1c2goeyAuLi5ycCwgYW5nbGU6IHJwLnBoYXNlLCBwcmV2QW5nbGU6IHJwLnBoYXNlIH0pO1xuICBjb25zdCBhZGRTbGlkZSA9IChcbiAgICBzcDogT21pdDxTbGlkaW5nUGxhdGZvcm0sICdjdXJyZW50WCcgfCAncHJldlgnIHwgJ2N1cnJlbnRaJyB8ICdwcmV2Wic+XG4gICkgPT4ge1xuICAgIGNvbnN0IHMgPSBNYXRoLnNpbihzcC5waGFzZSk7XG4gICAgY29uc3Qgc3ggPSBzcC5iYXNlQ3ggKyBzICogc3AuYW1wbGl0dWRlWDtcbiAgICBjb25zdCBzeiA9IHNwLmJhc2VDeiArIHMgKiBzcC5hbXBsaXR1ZGVaO1xuICAgIHNsaWRpbmdQbGF0Zm9ybXMucHVzaCh7XG4gICAgICAuLi5zcCxcbiAgICAgIGN1cnJlbnRYOiBzeCxcbiAgICAgIHByZXZYOiBzeCxcbiAgICAgIGN1cnJlbnRaOiBzeixcbiAgICAgIHByZXZaOiBzeixcbiAgICB9KTtcbiAgfTtcbiAgY29uc3QgYWRkRGlzYyA9IChkOiBPbWl0PFJvdGF0aW5nRGlzYywgJ2FuZ2xlJyB8ICdwcmV2QW5nbGUnPikgPT5cbiAgICByb3RhdGluZ0Rpc2NzLnB1c2goeyAuLi5kLCBhbmdsZTogZC5waGFzZSwgcHJldkFuZ2xlOiBkLnBoYXNlIH0pO1xuICBjb25zdCBhZGRCdW1wZXIgPSAoYjogT21pdDxCdW1wZXIsICdoaXRQdWxzZSc+KSA9PlxuICAgIGJ1bXBlcnMucHVzaCh7IC4uLmIsIGhpdFB1bHNlOiAwIH0pO1xuICBjb25zdCBhZGRQYWQgPSAocGFkOiBKdW1wUGFkKSA9PiBqdW1wUGFkcy5wdXNoKHBhZCk7XG4gIGNvbnN0IGFkZFJhbXAgPSAocmFtcDogQm9vc3RSYW1wKSA9PiBib29zdFJhbXBzLnB1c2gocmFtcCk7XG4gIGNvbnN0IGFkZFNpZ24gPSAoczogQWx0aXR1ZGVTaWduKSA9PiBhbHRpdHVkZVNpZ25zLnB1c2gocyk7XG4gIGNvbnN0IGFkZEFycm93ID0gKHg6IG51bWJlciwgeTogbnVtYmVyLCB6OiBudW1iZXIsIHlhdyA9IDAsIHBpdGNoID0gMC4xNikgPT5cbiAgICBhcnJvd3MucHVzaCh7IHgsIHksIHosIHlhdywgc3R5bGU6ICd3aGl0ZScsIHBpdGNoIH0pO1xuXG4gIC8qKlxuICAgKiBGbG9hdGluZyBcdTI1MTcgKHdhbGwgb24gbGVmdCwgbGFuZGFibGUgaG9yaXpvbnRhbCBzaGVsZiBleHRlbmRpbmcgcmlnaHQpXG4gICAqIG9yIFx1MjUxQiAod2FsbCBvbiByaWdodCwgbGFuZGFibGUgaG9yaXpvbnRhbCBzaGVsZiBleHRlbmRpbmcgbGVmdCkgYXMgc2VlbiBmcm9tIHRoZSBmcm9udCAoLVopIVxuICAgKi9cbiAgY29uc3QgYWRkTFdhbGxMZWRnZSA9IChcbiAgICBpZFByZWZpeDogc3RyaW5nLFxuICAgIHNlY3Rpb246IG51bWJlcixcbiAgICBvcmllbnRhdGlvbjogJ0wnIHwgJ0onLFxuICAgIHdhbGxYOiBudW1iZXIsXG4gICAgYmFzZVk6IG51bWJlcixcbiAgICBjejogbnVtYmVyLFxuICAgIGRlcHRoOiBudW1iZXIsXG4gICAgd2FsbEggPSA1LjYsXG4gICAgbGVkZ2VXID0gMy44LFxuICAgIGlzR29sZGVuID0gZmFsc2VcbiAgKSA9PiB7XG4gICAgY29uc3Qgd2FsbFcgPSAwLjc4O1xuICAgIGFkZFdhbGwoe1xuICAgICAgaWQ6IGAke2lkUHJlZml4fV93YCxcbiAgICAgIHNlY3Rpb24sXG4gICAgICBjeDogd2FsbFgsXG4gICAgICBjeTogYmFzZVkgKyB3YWxsSCAqIDAuNSxcbiAgICAgIGN6LFxuICAgICAgdzogd2FsbFcsXG4gICAgICBoOiB3YWxsSCxcbiAgICAgIGQ6IGRlcHRoLFxuICAgICAgbm9ybWFsWDogb3JpZW50YXRpb24gPT09ICdMJyA/IDEgOiAtMSxcbiAgICAgIGlzRmxvYXRpbmc6IHRydWUsXG4gICAgICBzaGFwZUtpbmQ6IG9yaWVudGF0aW9uLFxuICAgICAgaXNHb2xkZW4sXG4gICAgfSk7XG4gICAgY29uc3Qgc2hlbGZDeCA9XG4gICAgICBvcmllbnRhdGlvbiA9PT0gJ0wnXG4gICAgICAgID8gd2FsbFggKyB3YWxsVyAqIDAuNSArIGxlZGdlVyAqIDAuNSAtIDAuMVxuICAgICAgICA6IHdhbGxYIC0gd2FsbFcgKiAwLjUgLSBsZWRnZVcgKiAwLjUgKyAwLjE7XG4gICAgYWRkUGxhdCh7XG4gICAgICBpZDogYCR7aWRQcmVmaXh9X3NgLFxuICAgICAgc2VjdGlvbixcbiAgICAgIGN4OiBzaGVsZkN4LFxuICAgICAgdG9wWTogYmFzZVksXG4gICAgICBjeixcbiAgICAgIHc6IGxlZGdlVyxcbiAgICAgIGQ6IGRlcHRoLFxuICAgICAgZGVja1RoaWNrbmVzczogMC42NSxcbiAgICAgIGJ1aWxkaW5nSGVpZ2h0OiAwLjY1LFxuICAgICAgZmFjYWRlQ29sb3I6IGlzR29sZGVuID8gJyNmZmQ3MDAnIDogc2VjdGlvbiA+PSA0ID8gJyMyMGM5OTcnIDogc2VjdGlvbiA+PSAzID8gJyNmZmFlMzgnIDogJyMxNmM5YzknLFxuICAgICAgdHJpbUNvbG9yOiBpc0dvbGRlbiA/ICcjZmZmNmI4JyA6ICcjZmZmZmZmJyxcbiAgICAgIGlzTGVkZ2U6IHRydWUsXG4gICAgICBpc0dvbGRlbkxlZGdlOiBpc0dvbGRlbixcbiAgICB9KTtcbiAgfTtcblxuICAvKipcbiAgICogRmxvYXRpbmcgXHUyNTAyIHZlcnRpY2FsIHBhbmVsIGtpY2thYmxlIG9uIEJPVEggbGVmdCAoLVgpIGFuZCByaWdodCAoK1gpIHNpZGVzIVxuICAgKi9cbiAgY29uc3QgYWRkQ2VudGVyS2lja1BhbmVsID0gKFxuICAgIGlkOiBzdHJpbmcsXG4gICAgc2VjdGlvbjogbnVtYmVyLFxuICAgIHg6IG51bWJlcixcbiAgICBiYXNlWTogbnVtYmVyLFxuICAgIGN6OiBudW1iZXIsXG4gICAgZGVwdGggPSAxMy4wLFxuICAgIGhlaWdodCA9IDYuMixcbiAgICBpc0dvbGRlbiA9IGZhbHNlXG4gICkgPT4ge1xuICAgIGFkZFdhbGwoe1xuICAgICAgaWQsXG4gICAgICBzZWN0aW9uLFxuICAgICAgY3g6IHgsXG4gICAgICBjeTogYmFzZVkgKyBoZWlnaHQgKiAwLjUsXG4gICAgICBjeixcbiAgICAgIHc6IDAuNzYsXG4gICAgICBoOiBoZWlnaHQsXG4gICAgICBkOiBkZXB0aCxcbiAgICAgIG5vcm1hbFg6IDEsXG4gICAgICBpc0Zsb2F0aW5nOiB0cnVlLFxuICAgICAgc2hhcGVLaW5kOiAncGFuZWwnLFxuICAgICAgaXNHb2xkZW4sXG4gICAgfSk7XG4gIH07XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAxLiAxRiAoeSA9IDguMG0pOiBXSURFIDM2LjBtIENPTlRJTlVPVVMgSElHSFdBWSAoeiA9ICsxMCAtPiB6ID0gLTUwMClcbiAgLy8gICAgMS41eCB3aWR0aCAoMjRtIC0+IDM2bSkuIFBsYXlhYmxlICYgY29tcGxldGFibGUgb24gMUYgYWxvbmUhXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgZm9yIChsZXQgaSA9IDA7IGkgPCAxMjsgaSsrKSB7XG4gICAgY29uc3QgelN0YXJ0ID0gaSA9PT0gMCA/IDEwIDogLWkgKiA0MjtcbiAgICBjb25zdCB6RW5kID0gaSA9PT0gMTEgPyAtNTAwIDogLShpICsgMSkgKiA0MjtcbiAgICBjb25zdCBkID0gelN0YXJ0IC0gekVuZDtcbiAgICBjb25zdCBjeiA9ICh6U3RhcnQgKyB6RW5kKSAqIDAuNTtcbiAgICBhZGRQbGF0KHtcbiAgICAgIGlkOiBgZjFfc2VnXyR7aX1gLFxuICAgICAgc2VjdGlvbjogMSxcbiAgICAgIGN4OiAwLFxuICAgICAgdG9wWTogeTEsXG4gICAgICBjeixcbiAgICAgIHc6IDM2LjAsXG4gICAgICBkLFxuICAgICAgZGVja1RoaWNrbmVzczogMS4yNSxcbiAgICAgIGJ1aWxkaW5nSGVpZ2h0OiAxLjI1LFxuICAgICAgZmFjYWRlQ29sb3I6IGkgPT09IDExID8gJyNmZmFlMzgnIDogaSAlIDIgPT09IDAgPyAnI2ZmOWEyZScgOiAnI2ZmOGYyNCcsXG4gICAgICB0cmltQ29sb3I6IGkgPT09IDExID8gJyNmZmQxM2InIDogaSAlIDIgPT09IDAgPyAnIzEyYzljOScgOiAnIzE4ZDRkNCcsXG4gICAgICBpc1Jlc2N1ZTogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuXG4gIC8vIERpc3RhbmNlICYgbWlsZXN0b25lIHNpZ25zIGFsb25nIDFGXG4gIGFkZFNpZ24oeyB4OiAtMTUuMCwgeTogeTEgKyAyLjYsIHo6IC04LCBhbHRpdHVkZTogeTEsIGxhYmVsOiAnMUYgXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4IChcdTAwRDcxKScsIHlhdzogMC4yNSB9KTtcbiAgYWRkU2lnbih7IHg6IDE1LjAsIHk6IHkxICsgMi42LCB6OiAtOCwgYWx0aXR1ZGU6IHkxLCBsYWJlbDogJ1x1OUFEOFx1OTAxRjQ4MG0gXHU4MUVBXHU1MkQ1MTZtL3MgXHUyNUI2JywgeWF3OiAtMC4yNSB9KTtcbiAgYWRkU2lnbih7IHg6IC0xNS4yLCB5OiB5MSArIDIuNiwgejogLTEyMCwgYWx0aXR1ZGU6IHkxLCBsYWJlbDogJ1x1NkI4Qlx1MzA4QSAzNjBtXHVGRjAxJywgeWF3OiAwLjIyIH0pO1xuICBhZGRTaWduKHsgeDogMTUuMiwgeTogeTEgKyAyLjYsIHo6IC0yNDAsIGFsdGl0dWRlOiB5MSwgbGFiZWw6ICdcdTRFMkRcdTk1OTMgXHU2QjhCXHUzMDhBMjQwbVx1RkYwMScsIHlhdzogLTAuMjIgfSk7XG4gIGFkZFNpZ24oeyB4OiAtMTUuMiwgeTogeTEgKyAyLjYsIHo6IC0zNjAsIGFsdGl0dWRlOiB5MSwgbGFiZWw6ICdcdTZCOEJcdTMwOEEgMTIwbVx1RkYwMScsIHlhdzogMC4yMiB9KTtcbiAgYWRkU2lnbih7IHg6IDE1LjIsIHk6IHkxICsgMi42LCB6OiAtNDQwLCBhbHRpdHVkZTogeTEsIGxhYmVsOiAnXHUzMEU5XHUzMEI5XHUzMEM4IDQwbVx1RkYwMScsIHlhdzogLTAuMjIgfSk7XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAyLiBMT05HSVRVRElOQUwgT1VURVIgU0lERSBXQUxMUyBBTE9ORyBSVU5OSU5HIERJUkVDVElPTiAoXHU1OTI3XHU1RTQ1XHUzMDZCXHU1ODk3XHU1MkEwISlcbiAgLy8gICAgU3Bhbm5pbmcgbGVmdCAoLTE3LjgpIGFuZCByaWdodCAoKzE3LjgpIGFsb25nIHRoZSBlbnRpcmUgNDgwbSBjb3JyaWRvciFcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDE5OyBpKyspIHtcbiAgICBjb25zdCBjeiA9IC0xNiAtIGkgKiAyNC41O1xuICAgIC8vIExlZnQgb3V0ZXIgbG9uZ2l0dWRpbmFsIHdhbGwgKGFsdGVybmF0aW5nIGxvdy9taWQvaGlnaCBoZWlnaHRzIGZvciBtdWx0aS1sYXllciB3YWxsLWtpY2tzKVxuICAgIGNvbnN0IGxCYXNlID0gaSAlIDMgPT09IDAgPyB5MSArIDAuNSA6IGkgJSAzID09PSAxID8geTIgLSAwLjUgOiB5MyAtIDAuNTtcbiAgICBjb25zdCBsSCA9IGkgJSAyID09PSAwID8gMTEuNSA6IDEzLjU7XG4gICAgYWRkV2FsbCh7XG4gICAgICBpZDogYHNpZGVfbF8ke2l9YCxcbiAgICAgIHNlY3Rpb246IGkgJSAzID09PSAwID8gMSA6IGkgJSAzID09PSAxID8gMiA6IDMsXG4gICAgICBjeDogLTE3LjgsXG4gICAgICBjeTogbEJhc2UgKyBsSCAqIDAuNSxcbiAgICAgIGN6LFxuICAgICAgdzogMC44NSxcbiAgICAgIGg6IGxILFxuICAgICAgZDogMTguNSxcbiAgICAgIG5vcm1hbFg6IDEsXG4gICAgICBpc0Zsb2F0aW5nOiBsQmFzZSA+IHkxICsgMSxcbiAgICAgIHNoYXBlS2luZDogJ3NpZGUnLFxuICAgIH0pO1xuXG4gICAgLy8gUmlnaHQgb3V0ZXIgbG9uZ2l0dWRpbmFsIHdhbGwgKHN0YWdnZXJlZCBpbiBaIGFuZCBoZWlnaHQgZm9yIGNyaXNwIGFsdGVybmF0aW5nIHJoeXRobSEpXG4gICAgY29uc3QgckJhc2UgPSBpICUgMyA9PT0gMCA/IHkyIC0gMC41IDogaSAlIDMgPT09IDEgPyB5MSArIDAuNSA6IHkzIC0gMC41O1xuICAgIGNvbnN0IHJIID0gaSAlIDIgPT09IDAgPyAxMy41IDogMTEuNTtcbiAgICBhZGRXYWxsKHtcbiAgICAgIGlkOiBgc2lkZV9yXyR7aX1gLFxuICAgICAgc2VjdGlvbjogaSAlIDMgPT09IDAgPyAyIDogaSAlIDMgPT09IDEgPyAxIDogMyxcbiAgICAgIGN4OiAxNy44LFxuICAgICAgY3k6IHJCYXNlICsgckggKiAwLjUsXG4gICAgICBjejogY3ogLSA2LjAsXG4gICAgICB3OiAwLjg1LFxuICAgICAgaDogckgsXG4gICAgICBkOiAxOC41LFxuICAgICAgbm9ybWFsWDogLTEsXG4gICAgICBpc0Zsb2F0aW5nOiByQmFzZSA+IHkxICsgMSxcbiAgICAgIHNoYXBlS2luZDogJ3NpZGUnLFxuICAgIH0pO1xuICB9XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAzLiAxMiBISUdILURFTlNJVFkgNDBtIFpPTkVTICh6ID0gMCAtPiAtNDgwbSkgQUNST1NTIEFMTCA1IExBWUVSU1xuICAvLyAgICBNdWx0aXBsZSBhc2NlbmRpbmcgcm91dGVzIHJpZ2h0IGZyb20geiA9IC0xMiwgZnVsbCBvYnN0YWNsZSArIHdhbGwta2ljayBkZW5zaXR5IVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGZvciAobGV0IHpJZHggPSAwOyB6SWR4IDwgMTI7IHpJZHgrKykge1xuICAgIGNvbnN0IHowID0gLXpJZHggKiA0MDsgLy8gWm9uZSBzdGFydDogMCwgLTQwLCAtODAsIC4uLiwgLTQ0MFxuICAgIGNvbnN0IGlzRXZlbiA9IHpJZHggJSAyID09PSAwO1xuICAgIGNvbnN0IGlzTGFzdCA9IHpJZHggPT09IDExO1xuXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBBLiAxRiBPQlNUQUNMRVMgJiBNVUxUSVBMRSBBU0NFTkRJTkcgUk9VVEVTIChMZWZ0IC8gQ2VudGVyIC8gUmlnaHQpXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBFYXJseS16b25lIGp1bXAgcGFkcyBvbiBib3RoIG91dGVyIHNpZGVzIHNvIHBsYXllcnMgY2FuIGNsaW1iIGltbWVkaWF0ZWx5IGZyb20gc3RhcnQhXG4gICAgYWRkUGFkKHtcbiAgICAgIGlkOiBgcGFkXzFfbF8ke3pJZHh9YCxcbiAgICAgIHNlY3Rpb246IDEsXG4gICAgICB4OiAtMTIuOCxcbiAgICAgIHk6IHkxLFxuICAgICAgejogejAgLSAxMSxcbiAgICAgIHJhZGl1czogMi4zNSxcbiAgICAgIGxhdW5jaFZ5OiAyMS44LFxuICAgICAgYm9vc3RGd2Q6IDE3LjUsXG4gICAgfSk7XG4gICAgYWRkUGFkKHtcbiAgICAgIGlkOiBgcGFkXzFfcl8ke3pJZHh9YCxcbiAgICAgIHNlY3Rpb246IDEsXG4gICAgICB4OiAxMi44LFxuICAgICAgeTogeTEsXG4gICAgICB6OiB6MCAtIDExLFxuICAgICAgcmFkaXVzOiAyLjM1LFxuICAgICAgbGF1bmNoVnk6IDIxLjgsXG4gICAgICBib29zdEZ3ZDogMTcuNSxcbiAgICB9KTtcbiAgICBpZiAoeklkeCA9PT0gMCkge1xuICAgICAgYWRkQXJyb3coLTEyLjgsIHkxICsgMy40LCAtMTIuNSwgMCwgMC42NSk7XG4gICAgICBhZGRBcnJvdygxMi44LCB5MSArIDMuNCwgLTEyLjUsIDAsIDAuNjUpO1xuICAgICAgYWRkQXJyb3coMCwgeTEgKyAzLjIsIC0xNiwgMCwgMC41NSk7XG4gICAgfVxuXG4gICAgLy8gQ2xpbWJhYmxlIGJvb3N0IHJhbXAgb24gYWx0ZXJuYXRpbmcgc2lkZSBlYWNoIHpvbmUgKHNtb290aCAyMG0gc2xvcGUgdXAgdG8gMkYhKVxuICAgIGNvbnN0IHJhbXAxU2lkZSA9IGlzRXZlbiA/IDEgOiAtMTtcbiAgICBhZGRSYW1wKHtcbiAgICAgIGlkOiBgcmFtcF8xXyR7eklkeH1gLFxuICAgICAgc2VjdGlvbjogMSxcbiAgICAgIGN4OiByYW1wMVNpZGUgKiAxMi42LFxuICAgICAgelN0YXJ0OiB6MCAtIDIwLFxuICAgICAgekVuZDogejAgLSAzOCxcbiAgICAgIHN0YXJ0WTogeTEsXG4gICAgICBlbmRZOiB5MixcbiAgICAgIHc6IDUuNCxcbiAgICAgIGJvb3N0U3BlZWQ6IDIwLjAsXG4gICAgICBsYXVuY2hWeTogNC44LFxuICAgIH0pO1xuXG4gICAgLy8gMUYgQ2VudHJhbCBPYnN0YWNsZXMgKGluc2lkZSB4IFx1MjIwOCBbLTgsICs4XSwgbGVhdmluZyB3aWRlIGRvZGdlICYgY2xpbWIgbGFuZXMhKVxuICAgIGlmICh6SWR4ICUgMyA9PT0gMCkge1xuICAgICAgYWRkQmFyKHtcbiAgICAgICAgaWQ6IGBiYXJfMV8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMSxcbiAgICAgICAgY3g6IDAsXG4gICAgICAgIGN5OiB5MSArIDAuNjIsXG4gICAgICAgIGN6OiB6MCAtIDI2LFxuICAgICAgICBiYXNlWTogeTEsXG4gICAgICAgIGxlbmd0aDogMTMuNixcbiAgICAgICAgcmFkaXVzOiAwLjQyLFxuICAgICAgICBhbmd1bGFyU3BlZWQ6IGlzRXZlbiA/IDEuMjUgOiAtMS4yNSxcbiAgICAgICAgcGhhc2U6IHpJZHggKiAwLjcsXG4gICAgICAgIGlzSGlnaEJhcjogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9IGVsc2UgaWYgKHpJZHggJSAzID09PSAxKSB7XG4gICAgICBhZGRQZW5kdWx1bSh7XG4gICAgICAgIGlkOiBgcGVuZF8xXyR7eklkeH1gLFxuICAgICAgICBzZWN0aW9uOiAxLFxuICAgICAgICBwaXZvdFg6IDAsXG4gICAgICAgIHBpdm90WTogeTEgKyA1LjksXG4gICAgICAgIHBpdm90WjogejAgLSAyNCxcbiAgICAgICAgYXJtTGVuZ3RoOiA0LjYsXG4gICAgICAgIGJvYlJhZGl1czogMC45NSxcbiAgICAgICAgbWF4QW5nbGU6IDAuODUsXG4gICAgICAgIHNwZWVkOiAxLjg1LFxuICAgICAgICBwaGFzZTogeklkeCAqIDAuOSxcbiAgICAgICAgYmFzZVk6IHkxLFxuICAgICAgICBmcmFtZVdpZHRoOiAxNS4wLFxuICAgICAgfSk7XG4gICAgICBhZGRCdW1wZXIoeyBpZDogYGJtcF8xYV8ke3pJZHh9YCwgc2VjdGlvbjogMSwgeDogLTUuNCwgYmFzZVk6IHkxLCB6OiB6MCAtIDM0LCByYWRpdXM6IDEuMSwgaGVpZ2h0OiAxLjUsIGJvdW5jZVNwZWVkOiAxMC41LCBib3VuY2VWeTogNi44IH0pO1xuICAgICAgYWRkQnVtcGVyKHsgaWQ6IGBibXBfMWJfJHt6SWR4fWAsIHNlY3Rpb246IDEsIHg6IDUuNCwgYmFzZVk6IHkxLCB6OiB6MCAtIDM0LCByYWRpdXM6IDEuMSwgaGVpZ2h0OiAxLjUsIGJvdW5jZVNwZWVkOiAxMC41LCBib3VuY2VWeTogNi44IH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICBhZGRCYXIoe1xuICAgICAgICBpZDogYGJhcl8xbF8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMSxcbiAgICAgICAgY3g6IC01LjIsXG4gICAgICAgIGN5OiB5MSArIDAuNTgsXG4gICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICBiYXNlWTogeTEsXG4gICAgICAgIGxlbmd0aDogOS4yLFxuICAgICAgICByYWRpdXM6IDAuMzgsXG4gICAgICAgIGFuZ3VsYXJTcGVlZDogMS4zMixcbiAgICAgICAgcGhhc2U6IDAuMyxcbiAgICAgICAgaXNIaWdoQmFyOiBmYWxzZSxcbiAgICAgIH0pO1xuICAgICAgYWRkQmFyKHtcbiAgICAgICAgaWQ6IGBiYXJfMWhfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDEsXG4gICAgICAgIGN4OiA1LjIsXG4gICAgICAgIGN5OiB5MSArIDEuNDgsXG4gICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICBiYXNlWTogeTEsXG4gICAgICAgIGxlbmd0aDogOS4yLFxuICAgICAgICByYWRpdXM6IDAuMzgsXG4gICAgICAgIGFuZ3VsYXJTcGVlZDogLTEuMTgsXG4gICAgICAgIHBoYXNlOiAxLjUsXG4gICAgICAgIGlzSGlnaEJhcjogdHJ1ZSxcbiAgICAgIH0pO1xuICAgICAgYWRkQnVtcGVyKHsgaWQ6IGBibXBfMWNfJHt6SWR4fWAsIHNlY3Rpb246IDEsIHg6IDAsIGJhc2VZOiB5MSwgejogejAgLSAzNCwgcmFkaXVzOiAxLjIsIGhlaWdodDogMS41NSwgYm91bmNlU3BlZWQ6IDExLjAsIGJvdW5jZVZ5OiA3LjAgfSk7XG4gICAgfVxuXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBCLiBGTE9BVElORyBcdTI1MTcsIFx1MjUxQiwgQU5EIFx1MjUwMiBXQUxMLUtJQ0sgQ0hBSU5TIChBbHRlcm5hdGluZyBoZWlnaHRzIGFsbCA0ODBtISlcbiAgICAvLyAgICBTcGFjZWQgZXZlcnkgfjEzLTE2bSBpbiBaIGFuZCA1LjUtOC41bSBpbiBYIGZvciBmbHVpZCAxNiBtL3MgY2hhaW5pbmchXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBDaGFpbiAxIChMb3dlci1NaWQgMUYtPjJGLT4zRik6IENlbnRlciBhdHJpdW0gYWx0ZXJuYXRpbmcgXHUyNTE3IC0+IFx1MjUwMiAtPiBcdTI1MUJcbiAgICBpZiAoaXNFdmVuKSB7XG4gICAgICBhZGRMV2FsbExlZGdlKGBsd19sb18ke3pJZHh9YCwgMiwgJ0wnLCAtNi40LCB5MSArIDMuNiwgejAgLSAxNSwgMTMuMCwgNS44LCAzLjYpO1xuICAgICAgYWRkQ2VudGVyS2lja1BhbmVsKGB2cF9sb18ke3pJZHh9YCwgMiwgMC4wLCB5MiAtIDAuNiwgejAgLSAyNiwgMTMuMCwgNi44KTtcbiAgICAgIGFkZExXYWxsTGVkZ2UoYHJ3X2xvXyR7eklkeH1gLCAzLCAnSicsIDYuNCwgeTIgKyAzLjQsIHowIC0gMzYsIDEzLjAsIDUuOCwgMy42KTtcbiAgICB9IGVsc2Uge1xuICAgICAgYWRkTFdhbGxMZWRnZShgcndfbG9fJHt6SWR4fWAsIDIsICdKJywgNi40LCB5MSArIDMuNiwgejAgLSAxNSwgMTMuMCwgNS44LCAzLjYpO1xuICAgICAgYWRkQ2VudGVyS2lja1BhbmVsKGB2cF9sb18ke3pJZHh9YCwgMiwgMC4wLCB5MiAtIDAuNiwgejAgLSAyNiwgMTMuMCwgNi44KTtcbiAgICAgIGFkZExXYWxsTGVkZ2UoYGx3X2xvXyR7eklkeH1gLCAzLCAnTCcsIC02LjQsIHkyICsgMy40LCB6MCAtIDM2LCAxMy4wLCA1LjgsIDMuNik7XG4gICAgfVxuXG4gICAgLy8gQ2hhaW4gMiAoVXBwZXIgM0YtPjRGLT41Rik6IFN0YWdnZXJlZCBmbG9hdGluZyBcdTI1MDIgYW5kIFx1MjUxNy9cdTI1MUIgYWNyb3NzIG1pZC11cHBlciBsYW5lcyFcbiAgICBpZiAoeklkeCA+PSAwKSB7XG4gICAgICBjb25zdCBzaWRlSGkgPSBpc0V2ZW4gPyAtMSA6IDE7XG4gICAgICBhZGRDZW50ZXJLaWNrUGFuZWwoYHZwX2hpMV8ke3pJZHh9YCwgMywgc2lkZUhpICogMy44LCB5MyArIDAuMiwgejAgLSAxNCwgMTMuMCwgNi42KTtcbiAgICAgIGFkZExXYWxsTGVkZ2UoXG4gICAgICAgIGBsd19oaV8ke3pJZHh9YCxcbiAgICAgICAgNCxcbiAgICAgICAgc2lkZUhpIDwgMCA/ICdKJyA6ICdMJyxcbiAgICAgICAgLXNpZGVIaSAqIDQuOCxcbiAgICAgICAgeTMgKyAzLjgsXG4gICAgICAgIHowIC0gMjUsXG4gICAgICAgIDEzLjAsXG4gICAgICAgIDUuOCxcbiAgICAgICAgMy42XG4gICAgICApO1xuICAgICAgYWRkQ2VudGVyS2lja1BhbmVsKGB2cF9oaTJfJHt6SWR4fWAsIDQsIHNpZGVIaSAqIDQuMiwgeTQgKyAwLjQsIHowIC0gMzUsIDEzLjAsIDYuNik7XG4gICAgfVxuXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBDLiAyRiAoeSA9IDE0LjVtKTogVFdJTiBXSURFIE9VVEVSIExBTkVTICh4ID0gXHUwMEIxMTIuOSwgdyA9IDEwLjgpXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBMZWF2ZSBjbGVhbiBvcGVuaW5nIGFyb3VuZCByYW1wXzEgb24gaXRzIGNsaW1iaW5nIHNpZGVcbiAgICBjb25zdCBmMkxlZnREID0gcmFtcDFTaWRlID09PSAtMSA/IDIwIDogMzI7XG4gICAgY29uc3QgZjJMZWZ0Q3ogPSByYW1wMVNpZGUgPT09IC0xID8gejAgLSAxMSA6IHowIC0gMjI7XG4gICAgY29uc3QgZjJSaWdodEQgPSByYW1wMVNpZGUgPT09IDEgPyAyMCA6IDMyO1xuICAgIGNvbnN0IGYyUmlnaHRDeiA9IHJhbXAxU2lkZSA9PT0gMSA/IHowIC0gMTEgOiB6MCAtIDIyO1xuXG4gICAgaWYgKHpJZHggPiAwIHx8IHJhbXAxU2lkZSAhPT0gLTEpIHtcbiAgICAgIGFkZFBsYXQoe1xuICAgICAgICBpZDogYGYyX2xfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDIsXG4gICAgICAgIGN4OiAtMTIuOSxcbiAgICAgICAgdG9wWTogeTIsXG4gICAgICAgIGN6OiB6SWR4ID09PSAwID8gLTI3IDogZjJMZWZ0Q3osXG4gICAgICAgIHc6IDEwLjgsXG4gICAgICAgIGQ6IHpJZHggPT09IDAgPyAyMiA6IGYyTGVmdEQsXG4gICAgICAgIGRlY2tUaGlja25lc3M6IDAuOSxcbiAgICAgICAgYnVpbGRpbmdIZWlnaHQ6IDAuOSxcbiAgICAgICAgZmFjYWRlQ29sb3I6ICcjMTZjOWM5JyxcbiAgICAgICAgdHJpbUNvbG9yOiAnI2ZmOWEyZScsXG4gICAgICAgIGlzUmVzY3VlOiB0cnVlLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGlmICh6SWR4ID4gMCB8fCByYW1wMVNpZGUgIT09IDEpIHtcbiAgICAgIGFkZFBsYXQoe1xuICAgICAgICBpZDogYGYyX3JfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDIsXG4gICAgICAgIGN4OiAxMi45LFxuICAgICAgICB0b3BZOiB5MixcbiAgICAgICAgY3o6IHpJZHggPT09IDAgPyAtMjcgOiBmMlJpZ2h0Q3osXG4gICAgICAgIHc6IDEwLjgsXG4gICAgICAgIGQ6IHpJZHggPT09IDAgPyAyMiA6IGYyUmlnaHRELFxuICAgICAgICBkZWNrVGhpY2tuZXNzOiAwLjksXG4gICAgICAgIGJ1aWxkaW5nSGVpZ2h0OiAwLjksXG4gICAgICAgIGZhY2FkZUNvbG9yOiAnIzE2YzljOScsXG4gICAgICAgIHRyaW1Db2xvcjogJyNmZjlhMmUnLFxuICAgICAgICBpc1Jlc2N1ZTogdHJ1ZSxcbiAgICAgIH0pO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBab25lIDAgcmlnaHQgY2F0Y2hlcyBwYWRfMV9yXzAgYmVmb3JlIHJhbXBfMV8wIHN0YXJ0c1xuICAgICAgYWRkUGxhdCh7XG4gICAgICAgIGlkOiAnZjJfcl8wX2NhdGNoJyxcbiAgICAgICAgc2VjdGlvbjogMixcbiAgICAgICAgY3g6IDEyLjksXG4gICAgICAgIHRvcFk6IHkyLFxuICAgICAgICBjejogLTM5LFxuICAgICAgICB3OiAxMC44LFxuICAgICAgICBkOiAxNCxcbiAgICAgICAgZGVja1RoaWNrbmVzczogMC45LFxuICAgICAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgICAgICBmYWNhZGVDb2xvcjogJyMxNmM5YzknLFxuICAgICAgICB0cmltQ29sb3I6ICcjZmY5YTJlJyxcbiAgICAgICAgaXNSZXNjdWU6IHRydWUsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyAyRiAtPiAzRiBDbGltYi11cCBwYWRzICYgcmFtcHNcbiAgICBhZGRQYWQoe1xuICAgICAgaWQ6IGBwYWRfMl9sXyR7eklkeH1gLFxuICAgICAgc2VjdGlvbjogMixcbiAgICAgIHg6IC0xMi45LFxuICAgICAgeTogeTIsXG4gICAgICB6OiB6MCAtIDI1LFxuICAgICAgcmFkaXVzOiAyLjI1LFxuICAgICAgbGF1bmNoVnk6IDIxLjgsXG4gICAgICBib29zdEZ3ZDogMTcuNSxcbiAgICB9KTtcbiAgICBhZGRQYWQoe1xuICAgICAgaWQ6IGBwYWRfMl9yXyR7eklkeH1gLFxuICAgICAgc2VjdGlvbjogMixcbiAgICAgIHg6IDEyLjksXG4gICAgICB5OiB5MixcbiAgICAgIHo6IHowIC0gMjUsXG4gICAgICByYWRpdXM6IDIuMjUsXG4gICAgICBsYXVuY2hWeTogMjEuOCxcbiAgICAgIGJvb3N0RndkOiAxNy41LFxuICAgIH0pO1xuICAgIGlmICh6SWR4ICUgMiA9PT0gMSAmJiAhaXNMYXN0KSB7XG4gICAgICBjb25zdCByMlNpZGUgPSB6SWR4ICUgNCA9PT0gMSA/IDEgOiAtMTtcbiAgICAgIGFkZFJhbXAoe1xuICAgICAgICBpZDogYHJhbXBfMl8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMixcbiAgICAgICAgY3g6IHIyU2lkZSAqIDEwLjYsXG4gICAgICAgIHpTdGFydDogejAgLSAxNixcbiAgICAgICAgekVuZDogejAgLSAzNCxcbiAgICAgICAgc3RhcnRZOiB5MixcbiAgICAgICAgZW5kWTogeTMsXG4gICAgICAgIHc6IDUuMCxcbiAgICAgICAgYm9vc3RTcGVlZDogMjAuMCxcbiAgICAgICAgbGF1bmNoVnk6IDQuOCxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIDJGIE1vdmluZyBmbG9vcnMsIGRpc2NzLCBwZW5kdWx1bXMsIGJhcnMsIGJ1bXBlcnMgKHNjYWxlZCAxLjV4ISlcbiAgICBpZiAoeklkeCAlIDMgPT09IDApIHtcbiAgICAgIGFkZFNsaWRlKHtcbiAgICAgICAgaWQ6IGBzbGlkZV8yeF8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMixcbiAgICAgICAgYmFzZUN4OiAwLFxuICAgICAgICB0b3BZOiB5MixcbiAgICAgICAgYmFzZUN6OiB6MCAtIDMwLFxuICAgICAgICB3OiA5LjIsXG4gICAgICAgIGQ6IDcuNCxcbiAgICAgICAgdGhpY2tuZXNzOiAwLjcsXG4gICAgICAgIGFtcGxpdHVkZVg6IDUuMixcbiAgICAgICAgYW1wbGl0dWRlWjogMCxcbiAgICAgICAgc3BlZWQ6IDEuMixcbiAgICAgICAgcGhhc2U6IHpJZHggKiAwLjUsXG4gICAgICAgIGNvbG9yOiAnI2ZmOWYyNCcsXG4gICAgICAgIHRyaW1Db2xvcjogJyNmZmZmZmYnLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIGlmICh6SWR4ICUgMyA9PT0gMSkge1xuICAgICAgYWRkRGlzYyh7XG4gICAgICAgIGlkOiBgZGlzY18yXyR7eklkeH1gLFxuICAgICAgICBzZWN0aW9uOiAyLFxuICAgICAgICBjeDogMCxcbiAgICAgICAgdG9wWTogeTIsXG4gICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICByYWRpdXM6IDYuMixcbiAgICAgICAgdGhpY2tuZXNzOiAwLjcyLFxuICAgICAgICBhbmd1bGFyU3BlZWQ6IGlzRXZlbiA/IDAuODUgOiAtMC44NSxcbiAgICAgICAgcGhhc2U6IHpJZHggKiAwLjQsXG4gICAgICAgIHByaW1hcnlDb2xvcjogJyMxNmM5YzknLFxuICAgICAgICBhY2NlbnRDb2xvcjogJyNmZmFhMmInLFxuICAgICAgfSk7XG4gICAgICBhZGRQZW5kdWx1bSh7XG4gICAgICAgIGlkOiBgcGVuZF8ybF8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMixcbiAgICAgICAgcGl2b3RYOiAtMTIuOSxcbiAgICAgICAgcGl2b3RZOiB5MiArIDUuNyxcbiAgICAgICAgcGl2b3RaOiB6MCAtIDE4LFxuICAgICAgICBhcm1MZW5ndGg6IDQuNCxcbiAgICAgICAgYm9iUmFkaXVzOiAwLjg4LFxuICAgICAgICBtYXhBbmdsZTogMC43NixcbiAgICAgICAgc3BlZWQ6IDEuODUsXG4gICAgICAgIHBoYXNlOiAwLFxuICAgICAgICBiYXNlWTogeTIsXG4gICAgICAgIGZyYW1lV2lkdGg6IDEwLjIsXG4gICAgICB9KTtcbiAgICAgIGFkZFBlbmR1bHVtKHtcbiAgICAgICAgaWQ6IGBwZW5kXzJyXyR7eklkeH1gLFxuICAgICAgICBzZWN0aW9uOiAyLFxuICAgICAgICBwaXZvdFg6IDEyLjksXG4gICAgICAgIHBpdm90WTogeTIgKyA1LjcsXG4gICAgICAgIHBpdm90WjogejAgLSAxOCxcbiAgICAgICAgYXJtTGVuZ3RoOiA0LjQsXG4gICAgICAgIGJvYlJhZGl1czogMC44OCxcbiAgICAgICAgbWF4QW5nbGU6IDAuNzYsXG4gICAgICAgIHNwZWVkOiAxLjg1LFxuICAgICAgICBwaGFzZTogTWF0aC5QSSxcbiAgICAgICAgYmFzZVk6IHkyLFxuICAgICAgICBmcmFtZVdpZHRoOiAxMC4yLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGFkZFJvdFBsYXQoe1xuICAgICAgICBpZDogYHJvdF8yXyR7eklkeH1gLFxuICAgICAgICBzZWN0aW9uOiAyLFxuICAgICAgICBjeDogMCxcbiAgICAgICAgdG9wWTogeTIgKyAwLjEsXG4gICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICBsZW5ndGg6IDIwLjAsXG4gICAgICAgIHdpZHRoOiA1LjYsXG4gICAgICAgIHRoaWNrbmVzczogMC42OCxcbiAgICAgICAgYW5ndWxhclNwZWVkOiAwLjU1LFxuICAgICAgICBwaGFzZTogeklkeCAqIDAuNixcbiAgICAgIH0pO1xuICAgICAgYWRkQmFyKHtcbiAgICAgICAgaWQ6IGBiYXJfMmxfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDIsXG4gICAgICAgIGN4OiAtMTIuOSxcbiAgICAgICAgY3k6IHkyICsgMC41OCxcbiAgICAgICAgY3o6IHowIC0gMzAsXG4gICAgICAgIGJhc2VZOiB5MixcbiAgICAgICAgbGVuZ3RoOiA4LjIsXG4gICAgICAgIHJhZGl1czogMC4zNixcbiAgICAgICAgYW5ndWxhclNwZWVkOiAxLjI4LFxuICAgICAgICBwaGFzZTogMC4zLFxuICAgICAgICBpc0hpZ2hCYXI6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgICBhZGRCYXIoe1xuICAgICAgICBpZDogYGJhcl8ycl8ke3pJZHh9YCxcbiAgICAgICAgc2VjdGlvbjogMixcbiAgICAgICAgY3g6IDEyLjksXG4gICAgICAgIGN5OiB5MiArIDAuNTgsXG4gICAgICAgIGN6OiB6MCAtIDMwLFxuICAgICAgICBiYXNlWTogeTIsXG4gICAgICAgIGxlbmd0aDogOC4yLFxuICAgICAgICByYWRpdXM6IDAuMzYsXG4gICAgICAgIGFuZ3VsYXJTcGVlZDogLTEuMjgsXG4gICAgICAgIHBoYXNlOiAxLjQsXG4gICAgICAgIGlzSGlnaEJhcjogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxuICAgIC8vIEQuIDNGICh5ID0gMjEuMG0pOiBTVEFHR0VSRUQgSU5ORVIgTEFORVMgJiBXSURFIENFTlRFUiBJU0xBTkRTICgxLjV4IHdpZHRoKVxuICAgIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXG4gICAgaWYgKHpJZHggPj0gMCkge1xuICAgICAgaWYgKGlzRXZlbikge1xuICAgICAgICBhZGRQbGF0KHtcbiAgICAgICAgICBpZDogYGYzX2xfJHt6SWR4fWAsXG4gICAgICAgICAgc2VjdGlvbjogMyxcbiAgICAgICAgICBjeDogLTguNCxcbiAgICAgICAgICB0b3BZOiB5MyxcbiAgICAgICAgICBjejogeklkeCA9PT0gMCA/IC0zNiA6IHowIC0gMjIsXG4gICAgICAgICAgdzogMTEuMixcbiAgICAgICAgICBkOiB6SWR4ID09PSAwID8gMTggOiAyOCxcbiAgICAgICAgICBkZWNrVGhpY2tuZXNzOiAwLjksXG4gICAgICAgICAgYnVpbGRpbmdIZWlnaHQ6IDAuOSxcbiAgICAgICAgICBmYWNhZGVDb2xvcjogJyNmZmFlMzgnLFxuICAgICAgICAgIHRyaW1Db2xvcjogJyMxNmM5YzknLFxuICAgICAgICAgIGlzUmVzY3VlOiB0cnVlLFxuICAgICAgICB9KTtcbiAgICAgICAgYWRkUGxhdCh7XG4gICAgICAgICAgaWQ6IGBmM19yXyR7eklkeH1gLFxuICAgICAgICAgIHNlY3Rpb246IDMsXG4gICAgICAgICAgY3g6IDguNCxcbiAgICAgICAgICB0b3BZOiB5MyxcbiAgICAgICAgICBjejogeklkeCA9PT0gMCA/IC0zNiA6IHowIC0gMjIsXG4gICAgICAgICAgdzogMTEuMixcbiAgICAgICAgICBkOiB6SWR4ID09PSAwID8gMTggOiAyOCxcbiAgICAgICAgICBkZWNrVGhpY2tuZXNzOiAwLjksXG4gICAgICAgICAgYnVpbGRpbmdIZWlnaHQ6IDAuOSxcbiAgICAgICAgICBmYWNhZGVDb2xvcjogJyNmZmFlMzgnLFxuICAgICAgICAgIHRyaW1Db2xvcjogJyMxNmM5YzknLFxuICAgICAgICAgIGlzUmVzY3VlOiB0cnVlLFxuICAgICAgICB9KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFkZFBsYXQoe1xuICAgICAgICAgIGlkOiBgZjNfY18ke3pJZHh9YCxcbiAgICAgICAgICBzZWN0aW9uOiAzLFxuICAgICAgICAgIGN4OiAwLFxuICAgICAgICAgIHRvcFk6IHkzLFxuICAgICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICAgIHc6IDE4LjAsXG4gICAgICAgICAgZDogMjgsXG4gICAgICAgICAgZGVja1RoaWNrbmVzczogMC45LFxuICAgICAgICAgIGJ1aWxkaW5nSGVpZ2h0OiAwLjksXG4gICAgICAgICAgZmFjYWRlQ29sb3I6ICcjZmZhZTM4JyxcbiAgICAgICAgICB0cmltQ29sb3I6ICcjMTZjOWM5JyxcbiAgICAgICAgICBpc1Jlc2N1ZTogdHJ1ZSxcbiAgICAgICAgfSk7XG4gICAgICB9XG5cbiAgICAgIC8vIDNGIC0+IDRGIGNsaW1iIHBhZHMgJiByYW1wc1xuICAgICAgaWYgKGlzRXZlbikge1xuICAgICAgICBhZGRQYWQoeyBpZDogYHBhZF8zX2xfJHt6SWR4fWAsIHNlY3Rpb246IDMsIHg6IC05LjYsIHk6IHkzLCB6OiB6SWR4ID09PSAwID8gLTM4IDogejAgLSAxOCwgcmFkaXVzOiAyLjIsIGxhdW5jaFZ5OiAyMS44LCBib29zdEZ3ZDogMTcuNSB9KTtcbiAgICAgICAgYWRkUGFkKHsgaWQ6IGBwYWRfM19yXyR7eklkeH1gLCBzZWN0aW9uOiAzLCB4OiA5LjYsIHk6IHkzLCB6OiB6SWR4ID09PSAwID8gLTM4IDogejAgLSAxOCwgcmFkaXVzOiAyLjIsIGxhdW5jaFZ5OiAyMS44LCBib29zdEZ3ZDogMTcuNSB9KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFkZFBhZCh7IGlkOiBgcGFkXzNfY18ke3pJZHh9YCwgc2VjdGlvbjogMywgeDogMCwgeTogeTMsIHo6IHowIC0gMTgsIHJhZGl1czogMi4zLCBsYXVuY2hWeTogMjEuOCwgYm9vc3RGd2Q6IDE3LjUgfSk7XG4gICAgICAgIGlmICghaXNMYXN0KSB7XG4gICAgICAgICAgYWRkUmFtcCh7XG4gICAgICAgICAgICBpZDogYHJhbXBfM18ke3pJZHh9YCxcbiAgICAgICAgICAgIHNlY3Rpb246IDMsXG4gICAgICAgICAgICBjeDogeklkeCAlIDQgPT09IDEgPyAtNy4yIDogNy4yLFxuICAgICAgICAgICAgelN0YXJ0OiB6MCAtIDIwLFxuICAgICAgICAgICAgekVuZDogejAgLSAzOCxcbiAgICAgICAgICAgIHN0YXJ0WTogeTMsXG4gICAgICAgICAgICBlbmRZOiB5NCxcbiAgICAgICAgICAgIHc6IDUuMCxcbiAgICAgICAgICAgIGJvb3N0U3BlZWQ6IDIwLjAsXG4gICAgICAgICAgICBsYXVuY2hWeTogNC44LFxuICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIDNGIE9ic3RhY2xlc1xuICAgICAgaWYgKHpJZHggPiAwKSB7XG4gICAgICAgIGlmICh6SWR4ICUgMyA9PT0gMCkge1xuICAgICAgICAgIGFkZERpc2Moe1xuICAgICAgICAgICAgaWQ6IGBkaXNjXzNsXyR7eklkeH1gLFxuICAgICAgICAgICAgc2VjdGlvbjogMyxcbiAgICAgICAgICAgIGN4OiAtNi40LFxuICAgICAgICAgICAgdG9wWTogeTMsXG4gICAgICAgICAgICBjejogejAgLSAzNixcbiAgICAgICAgICAgIHJhZGl1czogNS42LFxuICAgICAgICAgICAgdGhpY2tuZXNzOiAwLjcsXG4gICAgICAgICAgICBhbmd1bGFyU3BlZWQ6IDAuODUsXG4gICAgICAgICAgICBwaGFzZTogMCxcbiAgICAgICAgICAgIHByaW1hcnlDb2xvcjogJyNmZjk2MWYnLFxuICAgICAgICAgICAgYWNjZW50Q29sb3I6ICcjMWFkOWQ5JyxcbiAgICAgICAgICB9KTtcbiAgICAgICAgICBhZGREaXNjKHtcbiAgICAgICAgICAgIGlkOiBgZGlzY18zcl8ke3pJZHh9YCxcbiAgICAgICAgICAgIHNlY3Rpb246IDMsXG4gICAgICAgICAgICBjeDogNi40LFxuICAgICAgICAgICAgdG9wWTogeTMsXG4gICAgICAgICAgICBjejogejAgLSAzNixcbiAgICAgICAgICAgIHJhZGl1czogNS42LFxuICAgICAgICAgICAgdGhpY2tuZXNzOiAwLjcsXG4gICAgICAgICAgICBhbmd1bGFyU3BlZWQ6IC0wLjg1LFxuICAgICAgICAgICAgcGhhc2U6IDAuOSxcbiAgICAgICAgICAgIHByaW1hcnlDb2xvcjogJyMxNmM5YzknLFxuICAgICAgICAgICAgYWNjZW50Q29sb3I6ICcjZmZhYTJiJyxcbiAgICAgICAgICB9KTtcbiAgICAgICAgfSBlbHNlIGlmICh6SWR4ICUgMyA9PT0gMSkge1xuICAgICAgICAgIGFkZFBlbmR1bHVtKHtcbiAgICAgICAgICAgIGlkOiBgcGVuZF8zXyR7eklkeH1gLFxuICAgICAgICAgICAgc2VjdGlvbjogMyxcbiAgICAgICAgICAgIHBpdm90WDogMCxcbiAgICAgICAgICAgIHBpdm90WTogeTMgKyA1LjcsXG4gICAgICAgICAgICBwaXZvdFo6IHowIC0gMjQsXG4gICAgICAgICAgICBhcm1MZW5ndGg6IDQuNCxcbiAgICAgICAgICAgIGJvYlJhZGl1czogMC45MixcbiAgICAgICAgICAgIG1heEFuZ2xlOiAwLjgyLFxuICAgICAgICAgICAgc3BlZWQ6IDEuOSxcbiAgICAgICAgICAgIHBoYXNlOiB6SWR4ICogMC41LFxuICAgICAgICAgICAgYmFzZVk6IHkzLFxuICAgICAgICAgICAgZnJhbWVXaWR0aDogMTQuMCxcbiAgICAgICAgICB9KTtcbiAgICAgICAgICBhZGRCdW1wZXIoeyBpZDogYGJtcF8zbF8ke3pJZHh9YCwgc2VjdGlvbjogMywgeDogLTQuOCwgYmFzZVk6IHkzLCB6OiB6MCAtIDMyLCByYWRpdXM6IDEuMCwgaGVpZ2h0OiAxLjQ1LCBib3VuY2VTcGVlZDogMTAuMiwgYm91bmNlVnk6IDYuNiB9KTtcbiAgICAgICAgICBhZGRCdW1wZXIoeyBpZDogYGJtcF8zcl8ke3pJZHh9YCwgc2VjdGlvbjogMywgeDogNC44LCBiYXNlWTogeTMsIHo6IHowIC0gMzIsIHJhZGl1czogMS4wLCBoZWlnaHQ6IDEuNDUsIGJvdW5jZVNwZWVkOiAxMC4yLCBib3VuY2VWeTogNi42IH0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGFkZEJhcih7XG4gICAgICAgICAgICBpZDogYGJhcl8zbF8ke3pJZHh9YCxcbiAgICAgICAgICAgIHNlY3Rpb246IDMsXG4gICAgICAgICAgICBjeDogLTguNCxcbiAgICAgICAgICAgIGN5OiB5MyArIDAuNTgsXG4gICAgICAgICAgICBjejogejAgLSAyNCxcbiAgICAgICAgICAgIGJhc2VZOiB5MyxcbiAgICAgICAgICAgIGxlbmd0aDogOC40LFxuICAgICAgICAgICAgcmFkaXVzOiAwLjM2LFxuICAgICAgICAgICAgYW5ndWxhclNwZWVkOiAxLjMyLFxuICAgICAgICAgICAgcGhhc2U6IDAuMixcbiAgICAgICAgICAgIGlzSGlnaEJhcjogZmFsc2UsXG4gICAgICAgICAgfSk7XG4gICAgICAgICAgYWRkQmFyKHtcbiAgICAgICAgICAgIGlkOiBgYmFyXzNyXyR7eklkeH1gLFxuICAgICAgICAgICAgc2VjdGlvbjogMyxcbiAgICAgICAgICAgIGN4OiA4LjQsXG4gICAgICAgICAgICBjeTogeTMgKyAxLjQ0LFxuICAgICAgICAgICAgY3o6IHowIC0gMjQsXG4gICAgICAgICAgICBiYXNlWTogeTMsXG4gICAgICAgICAgICBsZW5ndGg6IDguNCxcbiAgICAgICAgICAgIHJhZGl1czogMC4zNixcbiAgICAgICAgICAgIGFuZ3VsYXJTcGVlZDogLTEuMTYsXG4gICAgICAgICAgICBwaGFzZTogMS4yLFxuICAgICAgICAgICAgaXNIaWdoQmFyOiB0cnVlLFxuICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICAvLyBFLiA0RiAoeSA9IDI3LjVtKTogRUxFVkFURUQgT1VURVIgTEFORVMgJiBST1RBVElORyBTS1ktQlJJREdFUyAoMS41eCB3aWR0aClcbiAgICAvLyAtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLVxuICAgIGlmICh6SWR4ID49IDEpIHtcbiAgICAgIGFkZFBsYXQoe1xuICAgICAgICBpZDogYGY0X2xfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDQsXG4gICAgICAgIGN4OiAtMTEuNCxcbiAgICAgICAgdG9wWTogeTQsXG4gICAgICAgIGN6OiB6MCAtIDE4LFxuICAgICAgICB3OiAxMC44LFxuICAgICAgICBkOiAyNixcbiAgICAgICAgZGVja1RoaWNrbmVzczogMC45LFxuICAgICAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgICAgICBmYWNhZGVDb2xvcjogJyMyMGM5OTcnLFxuICAgICAgICB0cmltQ29sb3I6ICcjZmZkMTNiJyxcbiAgICAgICAgaXNSZXNjdWU6IHRydWUsXG4gICAgICB9KTtcbiAgICAgIGFkZFBsYXQoe1xuICAgICAgICBpZDogYGY0X3JfJHt6SWR4fWAsXG4gICAgICAgIHNlY3Rpb246IDQsXG4gICAgICAgIGN4OiAxMS40LFxuICAgICAgICB0b3BZOiB5NCxcbiAgICAgICAgY3o6IHowIC0gMTgsXG4gICAgICAgIHc6IDEwLjgsXG4gICAgICAgIGQ6IDI2LFxuICAgICAgICBkZWNrVGhpY2tuZXNzOiAwLjksXG4gICAgICAgIGJ1aWxkaW5nSGVpZ2h0OiAwLjksXG4gICAgICAgIGZhY2FkZUNvbG9yOiAnIzIwYzk5NycsXG4gICAgICAgIHRyaW1Db2xvcjogJyNmZmQxM2InLFxuICAgICAgICBpc1Jlc2N1ZTogdHJ1ZSxcbiAgICAgIH0pO1xuXG4gICAgICAvLyA0RiAtPiA1RiBjbGltYiBwYWRzICYgcmFtcHNcbiAgICAgIGFkZFBhZCh7IGlkOiBgcGFkXzRfbF8ke3pJZHh9YCwgc2VjdGlvbjogNCwgeDogLTExLjQsIHk6IHk0LCB6OiB6MCAtIDEyLCByYWRpdXM6IDIuMiwgbGF1bmNoVnk6IDIxLjgsIGJvb3N0RndkOiAxNy41IH0pO1xuICAgICAgYWRkUGFkKHsgaWQ6IGBwYWRfNF9yXyR7eklkeH1gLCBzZWN0aW9uOiA0LCB4OiAxMS40LCB5OiB5NCwgejogejAgLSAxMiwgcmFkaXVzOiAyLjIsIGxhdW5jaFZ5OiAyMS44LCBib29zdEZ3ZDogMTcuNSB9KTtcbiAgICAgIGlmIChpc0V2ZW4gJiYgIWlzTGFzdCkge1xuICAgICAgICBhZGRSYW1wKHtcbiAgICAgICAgICBpZDogYHJhbXBfNF8ke3pJZHh9YCxcbiAgICAgICAgICBzZWN0aW9uOiA0LFxuICAgICAgICAgIGN4OiB6SWR4ICUgNCA9PT0gMCA/IC03LjggOiA3LjgsXG4gICAgICAgICAgelN0YXJ0OiB6MCAtIDIwLFxuICAgICAgICAgIHpFbmQ6IHowIC0gMzgsXG4gICAgICAgICAgc3RhcnRZOiB5NCxcbiAgICAgICAgICBlbmRZOiB5NSxcbiAgICAgICAgICB3OiA1LjAsXG4gICAgICAgICAgYm9vc3RTcGVlZDogMjAuMCxcbiAgICAgICAgICBsYXVuY2hWeTogNC44LFxuICAgICAgICB9KTtcbiAgICAgIH1cblxuICAgICAgLy8gNEYgT2JzdGFjbGVzXG4gICAgICBpZiAoeklkeCAlIDMgPT09IDEpIHtcbiAgICAgICAgYWRkUm90UGxhdCh7XG4gICAgICAgICAgaWQ6IGByb3RfNF8ke3pJZHh9YCxcbiAgICAgICAgICBzZWN0aW9uOiA0LFxuICAgICAgICAgIGN4OiAwLFxuICAgICAgICAgIHRvcFk6IHk0ICsgMC4xLFxuICAgICAgICAgIGN6OiB6MCAtIDMyLFxuICAgICAgICAgIGxlbmd0aDogMjMuMCxcbiAgICAgICAgICB3aWR0aDogNi4wLFxuICAgICAgICAgIHRoaWNrbmVzczogMC42OCxcbiAgICAgICAgICBhbmd1bGFyU3BlZWQ6IHpJZHggJSAyID09PSAwID8gMC41IDogLTAuNSxcbiAgICAgICAgICBwaGFzZTogeklkeCAqIDAuNCxcbiAgICAgICAgfSk7XG4gICAgICB9IGVsc2UgaWYgKHpJZHggJSAzID09PSAyKSB7XG4gICAgICAgIGFkZFBlbmR1bHVtKHtcbiAgICAgICAgICBpZDogYHBlbmRfNGxfJHt6SWR4fWAsXG4gICAgICAgICAgc2VjdGlvbjogNCxcbiAgICAgICAgICBwaXZvdFg6IC0xMS40LFxuICAgICAgICAgIHBpdm90WTogeTQgKyA1LjcsXG4gICAgICAgICAgcGl2b3RaOiB6MCAtIDIyLFxuICAgICAgICAgIGFybUxlbmd0aDogNC40LFxuICAgICAgICAgIGJvYlJhZGl1czogMC44NixcbiAgICAgICAgICBtYXhBbmdsZTogMC43OCxcbiAgICAgICAgICBzcGVlZDogMS45MixcbiAgICAgICAgICBwaGFzZTogMC4yLFxuICAgICAgICAgIGJhc2VZOiB5NCxcbiAgICAgICAgICBmcmFtZVdpZHRoOiAxMC4yLFxuICAgICAgICB9KTtcbiAgICAgICAgYWRkUGVuZHVsdW0oe1xuICAgICAgICAgIGlkOiBgcGVuZF80cl8ke3pJZHh9YCxcbiAgICAgICAgICBzZWN0aW9uOiA0LFxuICAgICAgICAgIHBpdm90WDogMTEuNCxcbiAgICAgICAgICBwaXZvdFk6IHk0ICsgNS43LFxuICAgICAgICAgIHBpdm90WjogejAgLSAyMixcbiAgICAgICAgICBhcm1MZW5ndGg6IDQuNCxcbiAgICAgICAgICBib2JSYWRpdXM6IDAuODYsXG4gICAgICAgICAgbWF4QW5nbGU6IDAuNzgsXG4gICAgICAgICAgc3BlZWQ6IDEuOTIsXG4gICAgICAgICAgcGhhc2U6IE1hdGguUEkgKyAwLjIsXG4gICAgICAgICAgYmFzZVk6IHk0LFxuICAgICAgICAgIGZyYW1lV2lkdGg6IDEwLjIsXG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWRkQmFyKHtcbiAgICAgICAgICBpZDogYGJhcl80bF8ke3pJZHh9YCxcbiAgICAgICAgICBzZWN0aW9uOiA0LFxuICAgICAgICAgIGN4OiAtMTEuNCxcbiAgICAgICAgICBjeTogeTQgKyAwLjU4LFxuICAgICAgICAgIGN6OiB6MCAtIDIyLFxuICAgICAgICAgIGJhc2VZOiB5NCxcbiAgICAgICAgICBsZW5ndGg6IDguNCxcbiAgICAgICAgICByYWRpdXM6IDAuMzYsXG4gICAgICAgICAgYW5ndWxhclNwZWVkOiAxLjMyLFxuICAgICAgICAgIHBoYXNlOiAwLFxuICAgICAgICAgIGlzSGlnaEJhcjogZmFsc2UsXG4gICAgICAgIH0pO1xuICAgICAgICBhZGRCYXIoe1xuICAgICAgICAgIGlkOiBgYmFyXzRyXyR7eklkeH1gLFxuICAgICAgICAgIHNlY3Rpb246IDQsXG4gICAgICAgICAgY3g6IDExLjQsXG4gICAgICAgICAgY3k6IHk0ICsgMS40NCxcbiAgICAgICAgICBjejogejAgLSAyMixcbiAgICAgICAgICBiYXNlWTogeTQsXG4gICAgICAgICAgbGVuZ3RoOiA4LjQsXG4gICAgICAgICAgcmFkaXVzOiAwLjM2LFxuICAgICAgICAgIGFuZ3VsYXJTcGVlZDogLTEuMTgsXG4gICAgICAgICAgcGhhc2U6IDEuNCxcbiAgICAgICAgICBpc0hpZ2hCYXI6IHRydWUsXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIC0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tXG4gICAgLy8gRi4gNUYgKHkgPSAzNC4wbSk6IFJPWUFMIEdPTEQgQ0VOVFJBTCBTS1ktRVhQUkVTU1dBWSAodyA9IDE1LjZtLCB4IFx1MjIwOCBbLTcuOCwgKzcuOF0pXG4gICAgLy8gICAgKyBISUdILVJJU0sgR09MREVOIEZMT0FUSU5HIFx1MjUwMiBXQUxMUyAmIFx1MjUxNyAvIFx1MjUxQiBMRURHRVMgT04gT1BFTiBMRUZUL1JJR0hUIFNJREVTIVxuICAgIC8vICAgICAgKExhbmRpbmcgYSB0cmljayBvbiBhIGdvbGRlbiA1RiBsZWRnZSBhd2FyZHMgKzUsMDAwIGV4dHJhIGJvbnVzIHBvaW50cyEpXG4gICAgLy8gLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS1cbiAgICBpZiAoeklkeCA+PSAxKSB7XG4gICAgICAvLyBTYWZlIGNvbnRpbnVvdXMvc2VnbWVudGVkIG1haW4gNUYgbGFuZSBpbnRhY3QhXG4gICAgICBhZGRQbGF0KHtcbiAgICAgICAgaWQ6IGBmNV9tYWluXyR7eklkeH1gLFxuICAgICAgICBzZWN0aW9uOiA1LFxuICAgICAgICBjeDogMCxcbiAgICAgICAgdG9wWTogeTUsXG4gICAgICAgIGN6OiB6MCAtIDIwLFxuICAgICAgICB3OiAxNS42LFxuICAgICAgICBkOiAzMixcbiAgICAgICAgZGVja1RoaWNrbmVzczogMC45LFxuICAgICAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgICAgICBmYWNhZGVDb2xvcjogJyNmZmJmMmInLFxuICAgICAgICB0cmltQ29sb3I6ICcjZmY2ZTE0JyxcbiAgICAgICAgaXNSZXNjdWU6IHRydWUsXG4gICAgICB9KTtcblxuICAgICAgLy8gQ29ubmVjdGluZyBtb3ZpbmcgZmxvb3IgLyByb3RhdGluZyBkaXNjIGJldHdlZW4gNUYgc2VnbWVudHMgc28gbWFpbiA1RiBzdGF5cyBzdXBlciBwbGF5YWJsZVxuICAgICAgaWYgKCFpc0xhc3QpIHtcbiAgICAgICAgaWYgKGlzRXZlbikge1xuICAgICAgICAgIGFkZFNsaWRlKHtcbiAgICAgICAgICAgIGlkOiBgc2xpZGVfNV8ke3pJZHh9YCxcbiAgICAgICAgICAgIHNlY3Rpb246IDUsXG4gICAgICAgICAgICBiYXNlQ3g6IDAsXG4gICAgICAgICAgICB0b3BZOiB5NSxcbiAgICAgICAgICAgIGJhc2VDejogejAgLSAzOSxcbiAgICAgICAgICAgIHc6IDEwLjQsXG4gICAgICAgICAgICBkOiA4LjAsXG4gICAgICAgICAgICB0aGlja25lc3M6IDAuNzIsXG4gICAgICAgICAgICBhbXBsaXR1ZGVYOiA0LjQsXG4gICAgICAgICAgICBhbXBsaXR1ZGVaOiAwLFxuICAgICAgICAgICAgc3BlZWQ6IDEuMixcbiAgICAgICAgICAgIHBoYXNlOiB6SWR4ICogMC41LFxuICAgICAgICAgICAgY29sb3I6ICcjZmZkMTNiJyxcbiAgICAgICAgICAgIHRyaW1Db2xvcjogJyNmZmZmZmYnLFxuICAgICAgICAgIH0pO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGFkZERpc2Moe1xuICAgICAgICAgICAgaWQ6IGBkaXNjXzVfJHt6SWR4fWAsXG4gICAgICAgICAgICBzZWN0aW9uOiA1LFxuICAgICAgICAgICAgY3g6IDAsXG4gICAgICAgICAgICB0b3BZOiB5NSxcbiAgICAgICAgICAgIGN6OiB6MCAtIDM5LFxuICAgICAgICAgICAgcmFkaXVzOiA2LjQsXG4gICAgICAgICAgICB0aGlja25lc3M6IDAuNzIsXG4gICAgICAgICAgICBhbmd1bGFyU3BlZWQ6IHpJZHggJSA0ID09PSAxID8gLTAuOSA6IDAuOSxcbiAgICAgICAgICAgIHBoYXNlOiB6SWR4ICogMC40LFxuICAgICAgICAgICAgcHJpbWFyeUNvbG9yOiAnI2ZmYmYyYicsXG4gICAgICAgICAgICBhY2NlbnRDb2xvcjogJyNmZjZlMTQnLFxuICAgICAgICAgIH0pO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIDVGIE1haW4gTGFuZSBPYnN0YWNsZXNcbiAgICAgIGlmICh6SWR4ICUgMyA9PT0gMSkge1xuICAgICAgICBhZGRCYXIoe1xuICAgICAgICAgIGlkOiBgYmFyXzVsXyR7eklkeH1gLFxuICAgICAgICAgIHNlY3Rpb246IDUsXG4gICAgICAgICAgY3g6IDAsXG4gICAgICAgICAgY3k6IHk1ICsgMC41OCxcbiAgICAgICAgICBjejogejAgLSAxNixcbiAgICAgICAgICBiYXNlWTogeTUsXG4gICAgICAgICAgbGVuZ3RoOiAxMC42LFxuICAgICAgICAgIHJhZGl1czogMC4zNixcbiAgICAgICAgICBhbmd1bGFyU3BlZWQ6IDEuMzIsXG4gICAgICAgICAgcGhhc2U6IHpJZHggKiAwLjUsXG4gICAgICAgICAgaXNIaWdoQmFyOiBmYWxzZSxcbiAgICAgICAgfSk7XG4gICAgICAgIGFkZEJhcih7XG4gICAgICAgICAgaWQ6IGBiYXJfNWhfJHt6SWR4fWAsXG4gICAgICAgICAgc2VjdGlvbjogNSxcbiAgICAgICAgICBjeDogMCxcbiAgICAgICAgICBjeTogeTUgKyAxLjQ2LFxuICAgICAgICAgIGN6OiB6MCAtIDI4LFxuICAgICAgICAgIGJhc2VZOiB5NSxcbiAgICAgICAgICBsZW5ndGg6IDEwLjYsXG4gICAgICAgICAgcmFkaXVzOiAwLjM2LFxuICAgICAgICAgIGFuZ3VsYXJTcGVlZDogLTEuMTYsXG4gICAgICAgICAgcGhhc2U6IDEuNSxcbiAgICAgICAgICBpc0hpZ2hCYXI6IHRydWUsXG4gICAgICAgIH0pO1xuICAgICAgfSBlbHNlIGlmICh6SWR4ICUgMyA9PT0gMikge1xuICAgICAgICBhZGRQZW5kdWx1bSh7XG4gICAgICAgICAgaWQ6IGBwZW5kXzVfJHt6SWR4fWAsXG4gICAgICAgICAgc2VjdGlvbjogNSxcbiAgICAgICAgICBwaXZvdFg6IDAsXG4gICAgICAgICAgcGl2b3RZOiB5NSArIDUuNyxcbiAgICAgICAgICBwaXZvdFo6IHowIC0gMjAsXG4gICAgICAgICAgYXJtTGVuZ3RoOiA0LjQsXG4gICAgICAgICAgYm9iUmFkaXVzOiAwLjksXG4gICAgICAgICAgbWF4QW5nbGU6IDAuODIsXG4gICAgICAgICAgc3BlZWQ6IDEuOTUsXG4gICAgICAgICAgcGhhc2U6IHpJZHggKiAwLjYsXG4gICAgICAgICAgYmFzZVk6IHk1LFxuICAgICAgICAgIGZyYW1lV2lkdGg6IDE0LjAsXG4gICAgICAgIH0pO1xuICAgICAgICBhZGRCdW1wZXIoeyBpZDogYGJtcF81bF8ke3pJZHh9YCwgc2VjdGlvbjogNSwgeDogLTQuMiwgYmFzZVk6IHk1LCB6OiB6MCAtIDMwLCByYWRpdXM6IDEuMCwgaGVpZ2h0OiAxLjQ1LCBib3VuY2VTcGVlZDogMTAuNSwgYm91bmNlVnk6IDYuOCB9KTtcbiAgICAgICAgYWRkQnVtcGVyKHsgaWQ6IGBibXBfNXJfJHt6SWR4fWAsIHNlY3Rpb246IDUsIHg6IDQuMiwgYmFzZVk6IHk1LCB6OiB6MCAtIDMwLCByYWRpdXM6IDEuMCwgaGVpZ2h0OiAxLjQ1LCBib3VuY2VTcGVlZDogMTAuNSwgYm91bmNlVnk6IDYuOCB9KTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFkZEJ1bXBlcih7IGlkOiBgYm1wXzVjXyR7eklkeH1gLCBzZWN0aW9uOiA1LCB4OiAwLCBiYXNlWTogeTUsIHo6IHowIC0gMTgsIHJhZGl1czogMS4xLCBoZWlnaHQ6IDEuNSwgYm91bmNlU3BlZWQ6IDEwLjgsIGJvdW5jZVZ5OiA3LjAgfSk7XG4gICAgICAgIGFkZEJhcih7XG4gICAgICAgICAgaWQ6IGBiYXJfNW1fJHt6SWR4fWAsXG4gICAgICAgICAgc2VjdGlvbjogNSxcbiAgICAgICAgICBjeDogMCxcbiAgICAgICAgICBjeTogeTUgKyAwLjYsXG4gICAgICAgICAgY3o6IHowIC0gMzAsXG4gICAgICAgICAgYmFzZVk6IHk1LFxuICAgICAgICAgIGxlbmd0aDogMTEuMixcbiAgICAgICAgICByYWRpdXM6IDAuMzYsXG4gICAgICAgICAgYW5ndWxhclNwZWVkOiAtMS4zNixcbiAgICAgICAgICBwaGFzZTogMC43LFxuICAgICAgICAgIGlzSGlnaEJhcjogZmFsc2UsXG4gICAgICAgIH0pO1xuICAgICAgfVxuXG4gICAgICAvLyA9PT09PSA1RiBHT0xERU4gSElHSC1SSVNLIFNJREUgU1RSVUNUVVJFUyAoU2luZ2xlIHNpZGUgcGVyIHpvbmUsIHN0cmljdGx5IGFsdGVybmF0aW5nIExlZnQvUmlnaHQhKSA9PT09PVxuICAgICAgLy8gU2VxdWVuY2UgYXQgMTYgbS9zOlxuICAgICAgLy8gICBKdW1wIG91dCBmcm9tIG1haW4gNUYgbGFuZSAoXHUwMEIxNy44KSAtPiBHb2xkZW4gXHUyNTAyIGZsb2F0aW5nIHdhbGwgKFx1MDBCMTEzLjApIC0+XG4gICAgICAvLyAgIFdhbGwta2ljayArIEFlcmlhbCBGbGlwIFRyaWNrIC0+IExhbmQgb24gbmFycm93IEdvbGRlbiBcdTI1MTcvXHUyNTFCIGxlZGdlIChcdTAwQjExNC44LCB3PTMuNiwgKzUsMDAwIGJvbnVzISkgLT5cbiAgICAgIC8vICAgSnVtcCBiYWNrIG9udG8gbWFpbiA1RiBsYW5lIVxuICAgICAgY29uc3QgZ1NpZGUgPSBpc0V2ZW4gPyAtMSA6IDE7XG4gICAgICAvLyAxKSBHb2xkZW4gXHUyNTAyIGZsb2F0aW5nIHdhbGwgKGtpY2thYmxlIGJvdGggc2lkZXMpXG4gICAgICBhZGRDZW50ZXJLaWNrUGFuZWwoXG4gICAgICAgIGBnb2xkNV9wYW5lbF8ke3pJZHh9YCxcbiAgICAgICAgNSxcbiAgICAgICAgZ1NpZGUgKiAxMy4wLFxuICAgICAgICB5NSAtIDAuNSxcbiAgICAgICAgejAgLSAxMSxcbiAgICAgICAgMTMuNSxcbiAgICAgICAgNi40LFxuICAgICAgICB0cnVlXG4gICAgICApO1xuICAgICAgLy8gMikgTmFycm93IGdvbGRlbiBcdTI1MTcgKG9uIGxlZnQpIG9yIFx1MjUxQiAob24gcmlnaHQpIGxlZGdlIDE2bSBhaGVhZCAoZXhhY3Qgb3JpZ2luYWwgc2l6ZSB3PTMuNiwgZD0xNC4wKVxuICAgICAgYWRkTFdhbGxMZWRnZShcbiAgICAgICAgYGdvbGQ1X2xlZGdlXyR7eklkeH1gLFxuICAgICAgICA1LFxuICAgICAgICBnU2lkZSA8IDAgPyAnTCcgOiAnSicsXG4gICAgICAgIGdTaWRlICogMTQuOCxcbiAgICAgICAgeTUgKyAwLjM1LFxuICAgICAgICB6MCAtIDI3LFxuICAgICAgICAxNC4wLFxuICAgICAgICA1LjIsXG4gICAgICAgIDMuNixcbiAgICAgICAgdHJ1ZVxuICAgICAgKTtcbiAgICAgIC8vIFN1YnRsZSBnb2xkZW4gZ3VpZGUgYXJyb3cgcG9pbnRpbmcgb3V0IHRvIHRoZSBnb2xkZW4gc2lkZSByb3V0ZSBvbiBzZWxlY3Qgem9uZXNcbiAgICAgIGlmICh6SWR4ID09PSAxIHx8IHpJZHggPT09IDQgfHwgeklkeCA9PT0gOCkge1xuICAgICAgICBhZGRBcnJvdyhnU2lkZSAqIDExLjQsIHk1ICsgMi42LCB6MCAtIDExLCBnU2lkZSAqIC0wLjI1LCAwLjIpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMy41IEhJR0gtQUxUSVRVREUgU0tZIEJPTlVTIEpVTVAtUEFEIFJPVVRFIEFCT1ZFIDVGICYgR0lBTlQgSEVBUlQgUklORyFcbiAgLy8gICAgIFBoeXNpY3MtZXhhY3QgcmV2ZXJzZS1jYWxjdWxhdGVkIHRyYWplY3RvcmllcyBhdCB2X2Z3ZCA9IDE2IG0vcywgZyA9IDI2IG0vc1x1MDBCMjpcbiAgLy8gICAgIC0gRmxvb3IgZGlzcGxheSBzdGF5cyBtYXggNUYgKG5vIDZGKS5cbiAgLy8gICAgIC0gTWlkLWNvdXJzZSBza3kgY2hhaW4gKHogPSAtMTkyIC0+IC0yMTAgLT4gLTI0MCAtPiAtMjcwKSBmb3IgZWFybHkgbXVsdGktc3BpbiBmYXJtaW5nIVxuICAvLyAgICAgLSBGaW5hbCBhc2NlbmRpbmcgc2t5IHN0YWlyY2FzZSAoeiA9IC0zMjcgLT4gLTM0NSAtPiAtMzc1IC0+IC00MDUgLT4gLTQzNSlcbiAgLy8gICAgICAgbGF1bmNoaW5nIGludG8gdGhlIEdpYW50IEdsb3dpbmcgSGVhcnQgUmluZyBhdCAoMCwgNTYuMCwgLTQ2NS4wKSB3aGlsZSBkZXNjZW5kaW5nIVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGNvbnN0IHNreUd1aWRlQXJjczogaW1wb3J0KCcuL3R5cGVzJykuU2t5R3VpZGVBcmNbXSA9IFtdO1xuXG4gIC8vIC0tLSBNaWQtY291cnNlIFNreSBCb251cyBDaGFpbiAoWm9uZXMgNS03KSAtLS1cbiAgLy8gNUYgZW50cnkgcGFkIChhbHNvIHJlYWNoYWJsZSBkaXJlY3RseSBmcm9tIDVGIHZpYSBkb3VibGUganVtcCEpXG4gIGFkZFBhZCh7XG4gICAgaWQ6ICdza3lfbWlkX2VudHJ5JyxcbiAgICBzZWN0aW9uOiA1LFxuICAgIHg6IDAsXG4gICAgeTogeTUsXG4gICAgejogLTE5MixcbiAgICByYWRpdXM6IDIuNSxcbiAgICBsYXVuY2hWeTogMTguMCxcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIGFkZFBhZCh7XG4gICAgaWQ6ICdza3lfbWlkXzEnLFxuICAgIHNlY3Rpb246IDUsXG4gICAgeDogMCxcbiAgICB5OiAzNy41LFxuICAgIHo6IC0yMTAsXG4gICAgcmFkaXVzOiAzLjIsXG4gICAgbGF1bmNoVnk6IDI2LjIsXG4gICAgaXNTa3lQYWQ6IHRydWUsXG4gIH0pO1xuICBhZGRQYWQoe1xuICAgIGlkOiAnc2t5X21pZF8yJyxcbiAgICBzZWN0aW9uOiA1LFxuICAgIHg6IDAsXG4gICAgeTogNDAuNSxcbiAgICB6OiAtMjQwLFxuICAgIHJhZGl1czogMy4yLFxuICAgIGxhdW5jaFZ5OiAyNi4yLFxuICAgIGlzU2t5UGFkOiB0cnVlLFxuICB9KTtcbiAgYWRkUGFkKHtcbiAgICBpZDogJ3NreV9taWRfMycsXG4gICAgc2VjdGlvbjogNSxcbiAgICB4OiAwLFxuICAgIHk6IDQzLjUsXG4gICAgejogLTI3MCxcbiAgICByYWRpdXM6IDMuMixcbiAgICBsYXVuY2hWeTogMjQuNSxcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIHNreUd1aWRlQXJjcy5wdXNoKFxuICAgIHsgZnJvbVg6IDAsIGZyb21ZOiB5NSArIDAuMiwgZnJvbVo6IC0xOTIsIGxhdW5jaFZ5OiAxOC4wLCBkdXJhdGlvbjogMS4xMjUgfSxcbiAgICB7IGZyb21YOiAwLCBmcm9tWTogMzcuNywgZnJvbVo6IC0yMTAsIGxhdW5jaFZ5OiAyNi4yLCBkdXJhdGlvbjogMS44NzUgfSxcbiAgICB7IGZyb21YOiAwLCBmcm9tWTogNDAuNywgZnJvbVo6IC0yNDAsIGxhdW5jaFZ5OiAyNi4yLCBkdXJhdGlvbjogMS44NzUgfVxuICApO1xuXG4gIC8vIC0tLSBGaW5hbCBBc2NlbmRpbmcgU2t5IFN0YWlyY2FzZSAtPiBHaWFudCBHbG93aW5nIEhlYXJ0IFJpbmcgKHogPSAtNDY1bSkgLS0tXG4gIC8vIFN0ZXAgMDogNUYgZW50cnkganVtcCBwYWQgYXQgej0tMzI3IC0+IGFyY3MgY2xlYW5seSBvdmVyIHBlbmRfNV84ICh6PS0zNDApIG9udG8gc2t5X3BhZF8xICh6PS0zNDUsIHk9MzcuNSkhXG4gIC8vICAgICAgICAgKHNreV9wYWRfMSBhdCB5PTM3LjUgaXMgYWxzbyByZWFjaGFibGUgZGlyZWN0bHkgZnJvbSA1RiB3aXRoIGEgZG91YmxlIGp1bXAhKVxuICBhZGRQYWQoe1xuICAgIGlkOiAnc2t5X2ZpbmFsX2VudHJ5JyxcbiAgICBzZWN0aW9uOiA1LFxuICAgIHg6IDAsXG4gICAgeTogeTUsXG4gICAgejogLTMyNyxcbiAgICByYWRpdXM6IDIuNixcbiAgICBsYXVuY2hWeTogMTguMCxcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIC8vIFN0ZXAgMTogeSA9IDM3LjUgLT4gbGF1bmNoZXMgdG8geSA9IDQwLjUgYXQgeiA9IC0zNzUgKFx1MDM5NHo9MzBtLCB0PTEuODc1cylcbiAgYWRkUGFkKHtcbiAgICBpZDogJ3NreV9wYWRfMScsXG4gICAgc2VjdGlvbjogNSxcbiAgICB4OiAwLFxuICAgIHk6IDM3LjUsXG4gICAgejogLTM0NSxcbiAgICByYWRpdXM6IDMuMixcbiAgICBsYXVuY2hWeTogMjYuMixcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIC8vIFN0ZXAgMjogeSA9IDQwLjUgLT4gbGF1bmNoZXMgdG8geSA9IDQzLjUgYXQgeiA9IC00MDUgKFx1MDM5NHo9MzBtLCB0PTEuODc1cylcbiAgYWRkUGFkKHtcbiAgICBpZDogJ3NreV9wYWRfMicsXG4gICAgc2VjdGlvbjogNSxcbiAgICB4OiAwLFxuICAgIHk6IDQwLjUsXG4gICAgejogLTM3NSxcbiAgICByYWRpdXM6IDMuMixcbiAgICBsYXVuY2hWeTogMjYuMixcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIC8vIFN0ZXAgMzogeSA9IDQzLjUgLT4gbGF1bmNoZXMgdG8geSA9IDQ2LjUgYXQgeiA9IC00MzUgKFx1MDM5NHo9MzBtLCB0PTEuODc1cylcbiAgYWRkUGFkKHtcbiAgICBpZDogJ3NreV9wYWRfMycsXG4gICAgc2VjdGlvbjogNSxcbiAgICB4OiAwLFxuICAgIHk6IDQzLjUsXG4gICAgejogLTQwNSxcbiAgICByYWRpdXM6IDMuMixcbiAgICBsYXVuY2hWeTogMjYuMixcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgfSk7XG4gIC8vIFN0ZXAgNCAoRmluYWwgTWVnYSBKdW1wIFBhZCk6IHogPSAtNDM1LCB5ID0gNDYuNSwgbGF1bmNoVnkgPSAzMS4yXG4gIC8vICAgLSBBY2NvdW50cyBmb3IgZnJvbnQtZWRnZSBwYWQgdHJpZ2dlciAofnogPSAtNDMyLjUpIGF0IHZfZndkID0gMTYgbS9zLCBnID0gMjYgbS9zXHUwMEIyXG4gIC8vICAgLSBQYXNzZXMgZGVhZCBjZW50ZXIgdGhyb3VnaCB0aGUgSGVhcnQgUmluZyBhdCAoMCwgNTYuMCwgLTQ2NS4wKSB3aGlsZSBkZXNjZW5kaW5nICh2eSBcdTIyNDggLTIwIG0vcykhXG4gIC8vICAgLSBMYW5kcyBvbiA1RiBnb2FsIGRlY2sgKHk9MzQuMG0pIGJlZm9yZSB6ID0gLTQ4MG0sIG9yIGZpbmlzaGVzIGFpcmJvcm5lIG9uIDVGIVxuICBhZGRQYWQoe1xuICAgIGlkOiAnc2t5X3BhZF9maW5hbCcsXG4gICAgc2VjdGlvbjogNSxcbiAgICB4OiAwLFxuICAgIHk6IDQ2LjUsXG4gICAgejogLTQzNSxcbiAgICByYWRpdXM6IDMuNSxcbiAgICBsYXVuY2hWeTogMzEuMixcbiAgICBpc1NreVBhZDogdHJ1ZSxcbiAgICBpc0ZpbmFsU2t5UGFkOiB0cnVlLFxuICB9KTtcblxuICBjb25zdCBoZWFydFJpbmc6IGltcG9ydCgnLi90eXBlcycpLkhlYXJ0UmluZyA9IHtcbiAgICB4OiAwLFxuICAgIHk6IDU2LjAsXG4gICAgejogLTQ2NS4wLFxuICAgIHJhZGl1c1g6IDYuMixcbiAgICByYWRpdXNZOiA2LjAsXG4gICAgYm9udXNQb2ludHM6IDFfMDAwXzAwMCxcbiAgfTtcblxuICBza3lHdWlkZUFyY3MucHVzaChcbiAgICB7IGZyb21YOiAwLCBmcm9tWTogeTUgKyAwLjIsIGZyb21aOiAtMzI3LCBsYXVuY2hWeTogMTguMCwgZHVyYXRpb246IDEuMTI1IH0sXG4gICAgeyBmcm9tWDogMCwgZnJvbVk6IDM3LjcsIGZyb21aOiAtMzQ1LCBsYXVuY2hWeTogMjYuMiwgZHVyYXRpb246IDEuODc1IH0sXG4gICAgeyBmcm9tWDogMCwgZnJvbVk6IDQwLjcsIGZyb21aOiAtMzc1LCBsYXVuY2hWeTogMjYuMiwgZHVyYXRpb246IDEuODc1IH0sXG4gICAgeyBmcm9tWDogMCwgZnJvbVk6IDQzLjcsIGZyb21aOiAtNDA1LCBsYXVuY2hWeTogMjYuMiwgZHVyYXRpb246IDEuODc1IH0sXG4gICAgeyBmcm9tWDogMCwgZnJvbVk6IDQ2LjcsIGZyb21aOiAtNDM1LCBsYXVuY2hWeTogMzEuMiwgZHVyYXRpb246IDIuMjUsIGlzSGVhcnRBcmM6IHRydWUgfVxuICApO1xuXG4gIC8vIExheWVyIGludHJvIHNpZ25zICYgU2t5IFJvdXRlIHNpZ25zXG4gIGFkZFNpZ24oeyB4OiAtMTIuOSwgeTogeTIgKyAyLjQsIHo6IC0yNiwgYWx0aXR1ZGU6IHkyLCBsYWJlbDogJzJGIFx1MzBDOFx1MzBFQVx1MzBDM1x1MzBBRiBcdTAwRDcyJywgeWF3OiAwLjE1IH0pO1xuICBhZGRTaWduKHsgeDogMTIuOSwgeTogeTIgKyAyLjQsIHo6IC0yNiwgYWx0aXR1ZGU6IHkyLCBsYWJlbDogJzJGIFx1MzBDOFx1MzBFQVx1MzBDM1x1MzBBRiBcdTAwRDcyJywgeWF3OiAtMC4xNSB9KTtcbiAgYWRkU2lnbih7IHg6IC04LjQsIHk6IHkzICsgMi40LCB6OiAtMzYsIGFsdGl0dWRlOiB5MywgbGFiZWw6ICczRiBcdTMwQzhcdTMwRUFcdTMwQzNcdTMwQUYgXHUwMEQ3MycsIHlhdzogMC4xIH0pO1xuICBhZGRTaWduKHsgeDogOC40LCB5OiB5MyArIDIuNCwgejogLTM2LCBhbHRpdHVkZTogeTMsIGxhYmVsOiAnM0YgXHUzMEM4XHUzMEVBXHUzMEMzXHUzMEFGIFx1MDBENzMnLCB5YXc6IC0wLjEgfSk7XG4gIGFkZFNpZ24oeyB4OiAtMTEuNCwgeTogeTQgKyAyLjQsIHo6IC01MCwgYWx0aXR1ZGU6IHk0LCBsYWJlbDogJzRGIFx1MzBDOFx1MzBFQVx1MzBDM1x1MzBBRiBcdTAwRDc0JywgeWF3OiAwLjE0IH0pO1xuICBhZGRTaWduKHsgeDogMTEuNCwgeTogeTQgKyAyLjQsIHo6IC01MCwgYWx0aXR1ZGU6IHk0LCBsYWJlbDogJzRGIFx1MzBDOFx1MzBFQVx1MzBDM1x1MzBBRiBcdTAwRDc0JywgeWF3OiAtMC4xNCB9KTtcbiAgYWRkU2lnbih7IHg6IDAsIHk6IHk1ICsgMi44LCB6OiAtNTIsIGFsdGl0dWRlOiB5NSwgbGFiZWw6ICc1RiBcdTAwRDc1XHVGRjAxXHU5RUM0XHU5MUQxXHU4REIzXHU1ODM0ICs1LDAwMCcgfSk7XG4gIGFkZFNpZ24oeyB4OiAwLCB5OiB5NSArIDMuMiwgejogLTE4NSwgYWx0aXR1ZGU6IHk1LCBsYWJlbDogJ1x1MjVCMiBcdTlBRDhcdTdBN0FcdTMwQjhcdTMwRTNcdTMwRjNcdTMwRDdcdTUzRjBcdUZGMDEnIH0pO1xuICBhZGRTaWduKHsgeDogMCwgeTogeTUgKyAzLjIsIHo6IC0zMjAsIGFsdGl0dWRlOiB5NSwgbGFiZWw6ICdcdUQ4M0RcdURDOTYgMTAwXHU0RTA3XHU3MEI5XHUzMEVCXHUzMEZDXHUzMEM4XHUzMDc4XHVGRjAxJyB9KTtcbiAgYWRkU2lnbih7IHg6IDAsIHk6IGhlYXJ0UmluZy55ICsgOC42LCB6OiBoZWFydFJpbmcueiwgYWx0aXR1ZGU6IGhlYXJ0UmluZy55LCBsYWJlbDogJ1x1RDgzRFx1REM5NiArMTAwXHU0RTA3XHU3MEI5IFx1MzBDRlx1MzBGQ1x1MzBDOFx1RkYwMScgfSk7XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyA0LiAxLjV4IFdJREVSIEdPQUwgRklOSVNIIERFQ0tTIE9OIEFMTCA1IExBWUVSUyAoeiA9IC00NzIgLi4gLTUwMClcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBhZGRQbGF0KHtcbiAgICBpZDogJ2YyX2dvYWxfZGVjaycsXG4gICAgc2VjdGlvbjogMixcbiAgICBjeDogMCxcbiAgICB0b3BZOiB5MixcbiAgICBjejogLTQ4NixcbiAgICB3OiAzMy4wLFxuICAgIGQ6IDI4LFxuICAgIGRlY2tUaGlja25lc3M6IDAuOSxcbiAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgIGZhY2FkZUNvbG9yOiAnIzE2YzljOScsXG4gICAgdHJpbUNvbG9yOiAnI2ZmOWEyZScsXG4gICAgaXNSZXNjdWU6IHRydWUsXG4gIH0pO1xuICBhZGRQbGF0KHtcbiAgICBpZDogJ2YzX2dvYWxfZGVjaycsXG4gICAgc2VjdGlvbjogMyxcbiAgICBjeDogMCxcbiAgICB0b3BZOiB5MyxcbiAgICBjejogLTQ4NixcbiAgICB3OiAzMC4wLFxuICAgIGQ6IDI4LFxuICAgIGRlY2tUaGlja25lc3M6IDAuOSxcbiAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgIGZhY2FkZUNvbG9yOiAnI2ZmYWUzOCcsXG4gICAgdHJpbUNvbG9yOiAnIzE2YzljOScsXG4gICAgaXNSZXNjdWU6IHRydWUsXG4gIH0pO1xuICBhZGRQbGF0KHtcbiAgICBpZDogJ2Y0X2dvYWxfZGVjaycsXG4gICAgc2VjdGlvbjogNCxcbiAgICBjeDogMCxcbiAgICB0b3BZOiB5NCxcbiAgICBjejogLTQ4NixcbiAgICB3OiAyNy4wLFxuICAgIGQ6IDI4LFxuICAgIGRlY2tUaGlja25lc3M6IDAuOSxcbiAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgIGZhY2FkZUNvbG9yOiAnIzIwYzk5NycsXG4gICAgdHJpbUNvbG9yOiAnI2ZmZDEzYicsXG4gICAgaXNSZXNjdWU6IHRydWUsXG4gIH0pO1xuICBhZGRQbGF0KHtcbiAgICBpZDogJ2Y1X2dvYWxfZGVjaycsXG4gICAgc2VjdGlvbjogNSxcbiAgICBjeDogMCxcbiAgICB0b3BZOiB5NSxcbiAgICBjejogLTQ4NixcbiAgICB3OiAyNC4wLFxuICAgIGQ6IDI4LFxuICAgIGRlY2tUaGlja25lc3M6IDAuOSxcbiAgICBidWlsZGluZ0hlaWdodDogMC45LFxuICAgIGZhY2FkZUNvbG9yOiAnI2ZmYmYyYicsXG4gICAgdHJpbUNvbG9yOiAnI2ZmNmUxNCcsXG4gICAgaXNSZXNjdWU6IHRydWUsXG4gIH0pO1xuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gNS4gUEFSQUxMRUwgR09BTCBMSU5FIFNJR05TICYgR1VJREUgQVJST1dTXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgYWRkU2lnbih7IHg6IDAsIHk6IHkxICsgNC40LCB6OiBnb2FsWiwgYWx0aXR1ZGU6IHkxLCBsYWJlbDogJzFGIFx1MzBCNFx1MzBGQ1x1MzBFQlx1RkYwMScgfSk7XG4gIGFkZFNpZ24oeyB4OiAwLCB5OiB5MiArIDQuNCwgejogZ29hbFosIGFsdGl0dWRlOiB5MiwgbGFiZWw6ICcyRiBcdTMwQjRcdTMwRkNcdTMwRUJcdUZGMDEnIH0pO1xuICBhZGRTaWduKHsgeDogMCwgeTogeTMgKyA0LjQsIHo6IGdvYWxaLCBhbHRpdHVkZTogeTMsIGxhYmVsOiAnM0YgXHUzMEI0XHUzMEZDXHUzMEVCXHVGRjAxJyB9KTtcbiAgYWRkU2lnbih7IHg6IDAsIHk6IHk0ICsgNC40LCB6OiBnb2FsWiwgYWx0aXR1ZGU6IHk0LCBsYWJlbDogJzRGIFx1MzBCNFx1MzBGQ1x1MzBFQlx1RkYwMScgfSk7XG4gIGFkZFNpZ24oeyB4OiAwLCB5OiB5NSArIDQuNiwgejogZ29hbFosIGFsdGl0dWRlOiB5NSwgbGFiZWw6ICc1RiBcdTMwQjRcdTMwRkNcdTMwRUJcdUZGMDEnIH0pO1xuXG4gIGZvciAobGV0IHogPSAtMTQ7IHogPj0gLTQ2NjsgeiAtPSA0OCkge1xuICAgIGFkZEFycm93KDAsIHkxICsgMS41LCB6LCAwLCAwLjEpO1xuICB9XG4gIGZvciAobGV0IHogPSAtNjA7IHogPj0gLTQ2MDsgeiAtPSA4MCkge1xuICAgIGFkZEFycm93KDAsIHk1ICsgMS44LCB6LCAwLCAwLjEpO1xuICB9XG4gIC8vIFVwd2FyZCBndWlkZSBhcnJvd3MgYXQgc2t5IHJvdXRlIGVudHJpZXNcbiAgYWRkQXJyb3coMCwgeTUgKyAyLjYsIC0xOTIsIDAsIDAuNzIpO1xuICBhZGRBcnJvdygwLCB5NSArIDIuNiwgLTMyNywgMCwgMC43Mik7XG5cbiAgLy8gRmxvb3IgdGVsZXBvcnRzIC8gZGVidWcgY2hlY2twb2ludHMgKDFGLi41RilcbiAgY2hlY2twb2ludHMucHVzaChcbiAgICB7IHNlY3Rpb246IDEsIHg6IDAsIHk6IHkxLCB6OiAwLCBoZWFkaW5nWTogMCB9LFxuICAgIHsgc2VjdGlvbjogMiwgeDogLTEyLjksIHk6IHkyLCB6OiAtMjYsIGhlYWRpbmdZOiAwIH0sXG4gICAgeyBzZWN0aW9uOiAzLCB4OiAtOC40LCB5OiB5MywgejogLTM2LCBoZWFkaW5nWTogMCB9LFxuICAgIHsgc2VjdGlvbjogNCwgeDogLTExLjQsIHk6IHk0LCB6OiAtNTAsIGhlYWRpbmdZOiAwIH0sXG4gICAgeyBzZWN0aW9uOiA1LCB4OiAwLCB5OiB5NSwgejogLTU2LCBoZWFkaW5nWTogMCB9XG4gICk7XG5cbiAgcmV0dXJuIHtcbiAgICB0b3RhbEZsb29yczogNSxcbiAgICBzdGFydFosXG4gICAgZ29hbFosXG4gICAgY291cnNlTGVuZ3RoLFxuICAgIGZsb29ySGVpZ2h0cyxcbiAgICBwbGF0Zm9ybXMsXG4gICAgd2FsbFBhbmVscyxcbiAgICBzcGlubmluZ0JhcnMsXG4gICAgcGVuZHVsdW1zLFxuICAgIHJvdGF0aW5nUGxhdGZvcm1zLFxuICAgIHNsaWRpbmdQbGF0Zm9ybXMsXG4gICAgcm90YXRpbmdEaXNjcyxcbiAgICBidW1wZXJzLFxuICAgIGxvd0dhdGVzLFxuICAgIGp1bXBQYWRzLFxuICAgIG1vdmluZ0xpZnRzLFxuICAgIGJvb3N0UmFtcHMsXG4gICAgYWx0aXR1ZGVTaWducyxcbiAgICBjaGVja3BvaW50cyxcbiAgICBhcnJvd3MsXG4gICAgd2F5cG9pbnRzLFxuICAgIGhlYXJ0UmluZyxcbiAgICBza3lHdWlkZUFyY3MsXG4gICAgc3Bhd246IHsgc2VjdGlvbjogMSwgeDogMCwgeTogeTEsIHo6IHN0YXJ0WiwgaGVhZGluZ1k6IDAgfSxcbiAgICBmYWxsUmVzZXRPZmZzZXQ6IDEwLjAsXG4gIH07XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgdHlwZSBTZnhLZXkgPVxuICB8ICdqdW1wJ1xuICB8ICdkb3VibGVqdW1wJ1xuICB8ICd0cmljaydcbiAgfCAndHJpY2tMYW5kJ1xuICB8ICdqdW1wcGFkJ1xuICB8ICdib29zdCdcbiAgfCAnd2FsbGtpY2snXG4gIHwgJ3dhbGxydW4nXG4gIHwgJ3NsaWRlJ1xuICB8ICdsYW5kJ1xuICB8ICdzdGVwJ1xuICB8ICdjb3VudGRvd24nXG4gIHwgJ2dvJ1xuICB8ICdjaGVja3BvaW50J1xuICB8ICdmYWxsJ1xuICB8ICdnb2FsJztcblxuZXhwb3J0IGNsYXNzIFBhcmtvdXJBdWRpbyB7XG4gIHByaXZhdGUgbWdyOiBBdWRpb01hbmFnZXI7XG4gIHByaXZhdGUgbG9hZGVkID0gZmFsc2U7XG4gIHByaXZhdGUgYmdtU3RhcnRlZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMubWdyID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLjM2LFxuICAgICAgc2Z4Vm9sdW1lOiAwLjcyLFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdrb2hha3VfcGFya291cl9tdXRlJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDUsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBpbml0KCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmICh0aGlzLmxvYWRlZCkgcmV0dXJuO1xuICAgIHRoaXMubG9hZGVkID0gdHJ1ZTtcbiAgICBhd2FpdCB0aGlzLm1nci5sb2FkKHtcbiAgICAgIGJnbTogJ2Fzc2V0cy9hdWRpby9iZ21fcGFya291ci5tcDMnLFxuICAgICAganVtcDogJ2Fzc2V0cy9hdWRpby9zZnhfanVtcC53YXYnLFxuICAgICAgZG91YmxlanVtcDogJ2Fzc2V0cy9hdWRpby9zZnhfZG91YmxlanVtcC53YXYnLFxuICAgICAgdHJpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3RyaWNrLndhdicsXG4gICAgICB0cmlja0xhbmQ6ICdhc3NldHMvYXVkaW8vc2Z4X3RyaWNrX2xhbmQud2F2JyxcbiAgICAgIGp1bXBwYWQ6ICdhc3NldHMvYXVkaW8vc2Z4X2p1bXBwYWQud2F2JyxcbiAgICAgIGJvb3N0OiAnYXNzZXRzL2F1ZGlvL3NmeF9ib29zdC53YXYnLFxuICAgICAgd2FsbGtpY2s6ICdhc3NldHMvYXVkaW8vc2Z4X3dhbGxraWNrLndhdicsXG4gICAgICB3YWxscnVuOiAnYXNzZXRzL2F1ZGlvL3NmeF93YWxscnVuLndhdicsXG4gICAgICBzbGlkZTogJ2Fzc2V0cy9hdWRpby9zZnhfc2xpZGUud2F2JyxcbiAgICAgIGxhbmQ6ICdhc3NldHMvYXVkaW8vc2Z4X2xhbmQud2F2JyxcbiAgICAgIHN0ZXA6ICdhc3NldHMvYXVkaW8vc2Z4X3N0ZXAud2F2JyxcbiAgICAgIGNvdW50ZG93bjogJ2Fzc2V0cy9hdWRpby9zZnhfY291bnRkb3duLndhdicsXG4gICAgICBnbzogJ2Fzc2V0cy9hdWRpby9zZnhfZ28ud2F2JyxcbiAgICAgIGNoZWNrcG9pbnQ6ICdhc3NldHMvYXVkaW8vc2Z4X2NoZWNrcG9pbnQud2F2JyxcbiAgICAgIGZhbGw6ICdhc3NldHMvYXVkaW8vc2Z4X2ZhbGwud2F2JyxcbiAgICAgIGdvYWw6ICdhc3NldHMvYXVkaW8vc2Z4X2dvYWwud2F2JyxcbiAgICB9KTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzYsIGZhZGVNczogNDAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXkoa2V5OiBTZnhLZXksIG9wdHM/OiB7IHZvbHVtZT86IG51bWJlcjsgcmF0ZT86IG51bWJlcjsgaml0dGVyPzogbnVtYmVyOyBtaW5HYXBNcz86IG51bWJlciB9KTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeChrZXksIG9wdHMpO1xuICB9XG5cbiAgcGxheUhlYXJ0Q2VsZWJyYXRpb24oKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnY2hlY2twb2ludCcsIHsgdm9sdW1lOiAwLjkyLCByYXRlOiAxLjE1IH0pO1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3RyaWNrTGFuZCcsIHsgdm9sdW1lOiAwLjk1LCByYXRlOiAxLjM1IH0pO1xuICAgIGNvbnN0IGN0eCA9IHRoaXMubWdyLmNvbnRleHQ7XG4gICAgY29uc3Qgb3V0ID0gdGhpcy5tZ3Iuc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IHRoaXMubWdyLmlzTXV0ZWQoKSkgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG5vdGVzID0gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNSwgMTMxOC41MSwgMTU2Ny45OF07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaSkgPT4ge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSBpICUgMiA9PT0gMCA/ICd0cmlhbmdsZScgOiAnc2luZSc7XG4gICAgICBjb25zdCB0MCA9IG5vdyArIGkgKiAwLjA2NTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdDApO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAwMSwgdDApO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMjQsIHQwICsgMC4wMik7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMDEsIHQwICsgMC41OCk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQwKTtcbiAgICAgIG9zYy5zdG9wKHQwICsgMC42KTtcbiAgICB9KTtcbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5tZ3IudG9nZ2xlTXV0ZSgpO1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLm1nci5pc011dGVkKCk7XG4gIH1cblxuICBkaXNwb3NlKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLmRpc3Bvc2UoKTtcbiAgfVxufVxuIiwgImltcG9ydCB0eXBlIHsgSW5wdXRTdGF0ZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgUGFya291cklucHV0IHtcbiAgcHJpdmF0ZSBrZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUganVtcEVkZ2UgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzbGlkZUVkZ2UgPSBmYWxzZTtcbiAgcHJpdmF0ZSByZXN0YXJ0RWRnZSA9IGZhbHNlO1xuXG4gIC8vIFRvdWNoIHN0YXRlIChtdWx0aS10b3VjaCBpbmRlcGVuZGVudCBwb2ludGVyIElEcylcbiAgcHJpdmF0ZSBzdGlja1BvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc3RpY2tDZW50ZXJYID0gMDtcbiAgcHJpdmF0ZSBzdGlja0NlbnRlclkgPSAwO1xuICBwcml2YXRlIHN0aWNrWCA9IDA7XG4gIHByaXZhdGUgc3RpY2tZID0gMDtcbiAgcHJpdmF0ZSByZWFkb25seSBzdGlja01heFJhZGl1cyA9IDQyO1xuXG4gIHByaXZhdGUganVtcFBvaW50ZXJJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc2xpZGVQb2ludGVySWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHRvdWNoSnVtcEhlbGQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB0b3VjaFNsaWRlSGVsZCA9IGZhbHNlO1xuXG4gIHByaXZhdGUgcHJldkdhbWVwYWRKdW1wID0gZmFsc2U7XG4gIHByaXZhdGUgcHJldkdhbWVwYWRTbGlkZSA9IGZhbHNlO1xuXG4gIHB1YmxpYyB1c2luZ1RvdWNoID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSB0b3VjaENvbnRhaW5lcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBzdGlja1pvbmU6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgc3RpY2tOdWI6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYnRuSnVtcDogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBidG5TbGlkZTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIG9uS2V5RG93bkJvdW5kOiAoZTogS2V5Ym9hcmRFdmVudCkgPT4gdm9pZDtcbiAgcHJpdmF0ZSBvbktleVVwQm91bmQ6IChlOiBLZXlib2FyZEV2ZW50KSA9PiB2b2lkO1xuICBwcml2YXRlIG9uQmx1ckJvdW5kOiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMudXNpbmdUb3VjaCA9XG4gICAgICB0eXBlb2Ygd2luZG93ICE9PSAndW5kZWZpbmVkJyAmJlxuICAgICAgKHdpbmRvdy5tYXRjaE1lZGlhPy4oJyhwb2ludGVyOiBjb2Fyc2UpJykubWF0Y2hlcyB8fCAnb250b3VjaHN0YXJ0JyBpbiB3aW5kb3cpO1xuXG4gICAgdGhpcy5vbktleURvd25Cb3VuZCA9IHRoaXMub25LZXlEb3duLmJpbmQodGhpcyk7XG4gICAgdGhpcy5vbktleVVwQm91bmQgPSB0aGlzLm9uS2V5VXAuYmluZCh0aGlzKTtcbiAgICB0aGlzLm9uQmx1ckJvdW5kID0gdGhpcy5vbkJsdXIuYmluZCh0aGlzKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgdGhpcy5vbktleURvd25Cb3VuZCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgdGhpcy5vbktleVVwQm91bmQpO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgdGhpcy5vbkJsdXJCb3VuZCk7XG5cbiAgICB0aGlzLmJpbmRUb3VjaERvbSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kVG91Y2hEb20oKTogdm9pZCB7XG4gICAgdGhpcy50b3VjaENvbnRhaW5lciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b3VjaC1jb250cm9scycpO1xuICAgIHRoaXMuc3RpY2tab25lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0aWNrLXpvbmUnKTtcbiAgICB0aGlzLnN0aWNrTnViID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0aWNrLW51YicpO1xuICAgIHRoaXMuYnRuSnVtcCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tanVtcCcpO1xuICAgIHRoaXMuYnRuU2xpZGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXNsaWRlJyk7XG5cbiAgICBpZiAodGhpcy5zdGlja1pvbmUpIHtcbiAgICAgIHRoaXMuc3RpY2tab25lLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICBpZiAodGhpcy5zdGlja1BvaW50ZXJJZCAhPT0gbnVsbCkgcmV0dXJuO1xuICAgICAgICB0aGlzLnVzaW5nVG91Y2ggPSB0cnVlO1xuICAgICAgICB0aGlzLnN0aWNrUG9pbnRlcklkID0gZS5wb2ludGVySWQ7XG4gICAgICAgIHRoaXMuc3RpY2tab25lPy5zZXRQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCk7XG4gICAgICAgIGNvbnN0IHJlY3QgPSB0aGlzLnN0aWNrWm9uZSEuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgIHRoaXMuc3RpY2tDZW50ZXJYID0gcmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAqIDAuNTtcbiAgICAgICAgdGhpcy5zdGlja0NlbnRlclkgPSByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC41O1xuICAgICAgICB0aGlzLnVwZGF0ZVN0aWNrKGUuY2xpZW50WCwgZS5jbGllbnRZKTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLnN0aWNrWm9uZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gdGhpcy5zdGlja1BvaW50ZXJJZCkgcmV0dXJuO1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudXBkYXRlU3RpY2soZS5jbGllbnRYLCBlLmNsaWVudFkpO1xuICAgICAgfSk7XG5cbiAgICAgIGNvbnN0IGVuZFN0aWNrID0gKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgICBpZiAoZS5wb2ludGVySWQgIT09IHRoaXMuc3RpY2tQb2ludGVySWQpIHJldHVybjtcbiAgICAgICAgdGhpcy5zdGlja1BvaW50ZXJJZCA9IG51bGw7XG4gICAgICAgIHRoaXMuc3RpY2tYID0gMDtcbiAgICAgICAgdGhpcy5zdGlja1kgPSAwO1xuICAgICAgICBpZiAodGhpcy5zdGlja051YikgdGhpcy5zdGlja051Yi5zdHlsZS50cmFuc2Zvcm0gPSAndHJhbnNsYXRlKDBweCwgMHB4KSc7XG4gICAgICB9O1xuICAgICAgdGhpcy5zdGlja1pvbmUuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgZW5kU3RpY2spO1xuICAgICAgdGhpcy5zdGlja1pvbmUuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIGVuZFN0aWNrKTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5idG5KdW1wKSB7XG4gICAgICB0aGlzLmJ0bkp1bXAuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMudXNpbmdUb3VjaCA9IHRydWU7XG4gICAgICAgIHRoaXMuanVtcFBvaW50ZXJJZCA9IGUucG9pbnRlcklkO1xuICAgICAgICB0aGlzLmJ0bkp1bXA/LnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgICAgdGhpcy50b3VjaEp1bXBIZWxkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5qdW1wRWRnZSA9IHRydWU7XG4gICAgICAgIHRoaXMuYnRuSnVtcD8uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgfSk7XG4gICAgICBjb25zdCBlbmRKdW1wID0gKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgICBpZiAoZS5wb2ludGVySWQgIT09IHRoaXMuanVtcFBvaW50ZXJJZCkgcmV0dXJuO1xuICAgICAgICB0aGlzLmp1bXBQb2ludGVySWQgPSBudWxsO1xuICAgICAgICB0aGlzLnRvdWNoSnVtcEhlbGQgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5idG5KdW1wPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgICB9O1xuICAgICAgdGhpcy5idG5KdW1wLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGVuZEp1bXApO1xuICAgICAgdGhpcy5idG5KdW1wLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmRKdW1wKTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5idG5TbGlkZSkge1xuICAgICAgdGhpcy5idG5TbGlkZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgdGhpcy51c2luZ1RvdWNoID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5zbGlkZVBvaW50ZXJJZCA9IGUucG9pbnRlcklkO1xuICAgICAgICB0aGlzLmJ0blNsaWRlPy5zZXRQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCk7XG4gICAgICAgIHRoaXMudG91Y2hTbGlkZUhlbGQgPSB0cnVlO1xuICAgICAgICB0aGlzLnNsaWRlRWRnZSA9IHRydWU7XG4gICAgICAgIHRoaXMuYnRuU2xpZGU/LmNsYXNzTGlzdC5hZGQoJ3ByZXNzZWQnKTtcbiAgICAgIH0pO1xuICAgICAgY29uc3QgZW5kU2xpZGUgPSAoZTogUG9pbnRlckV2ZW50KSA9PiB7XG4gICAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gdGhpcy5zbGlkZVBvaW50ZXJJZCkgcmV0dXJuO1xuICAgICAgICB0aGlzLnNsaWRlUG9pbnRlcklkID0gbnVsbDtcbiAgICAgICAgdGhpcy50b3VjaFNsaWRlSGVsZCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmJ0blNsaWRlPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgICB9O1xuICAgICAgdGhpcy5idG5TbGlkZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCBlbmRTbGlkZSk7XG4gICAgICB0aGlzLmJ0blNsaWRlLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBlbmRTbGlkZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVTdGljayhjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR4ID0gY2xpZW50WCAtIHRoaXMuc3RpY2tDZW50ZXJYO1xuICAgIGNvbnN0IGR5ID0gY2xpZW50WSAtIHRoaXMuc3RpY2tDZW50ZXJZO1xuICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgY29uc3QgY2xhbXBlZCA9IE1hdGgubWluKGRpc3QsIHRoaXMuc3RpY2tNYXhSYWRpdXMpO1xuICAgIGNvbnN0IGFuZyA9IE1hdGguYXRhbjIoZHksIGR4KTtcbiAgICBjb25zdCBueCA9IGRpc3QgPiA0ID8gKE1hdGguY29zKGFuZykgKiBjbGFtcGVkKSAvIHRoaXMuc3RpY2tNYXhSYWRpdXMgOiAwO1xuICAgIGNvbnN0IG55ID0gZGlzdCA+IDQgPyAoTWF0aC5zaW4oYW5nKSAqIGNsYW1wZWQpIC8gdGhpcy5zdGlja01heFJhZGl1cyA6IDA7XG4gICAgdGhpcy5zdGlja1ggPSBueDtcbiAgICB0aGlzLnN0aWNrWSA9IC1ueTsgLy8gc2NyZWVuIHVwIC0+IHBvc2l0aXZlIGZvcndhcmRcbiAgICBpZiAodGhpcy5zdGlja051Yikge1xuICAgICAgdGhpcy5zdGlja051Yi5zdHlsZS50cmFuc2Zvcm0gPSBgdHJhbnNsYXRlKCR7KG54ICogdGhpcy5zdGlja01heFJhZGl1cykudG9GaXhlZCgxKX1weCwgJHsobnkgKiB0aGlzLnN0aWNrTWF4UmFkaXVzKS50b0ZpeGVkKDEpfXB4KWA7XG4gICAgfVxuICB9XG5cbiAgc2V0VG91Y2hDb250cm9sc1Zpc2libGUodmlzaWJsZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICghdGhpcy50b3VjaENvbnRhaW5lcikgcmV0dXJuO1xuICAgIGlmICh2aXNpYmxlICYmIHRoaXMudXNpbmdUb3VjaCkge1xuICAgICAgdGhpcy50b3VjaENvbnRhaW5lci5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50b3VjaENvbnRhaW5lci5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIG9uS2V5RG93bihlOiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XG4gICAgY29uc3QgY29kZSA9IGUuY29kZTtcbiAgICBpZiAoXG4gICAgICBjb2RlID09PSAnU3BhY2UnIHx8XG4gICAgICBjb2RlID09PSAnQXJyb3dVcCcgfHxcbiAgICAgIGNvZGUgPT09ICdBcnJvd0Rvd24nIHx8XG4gICAgICBjb2RlID09PSAnQXJyb3dMZWZ0JyB8fFxuICAgICAgY29kZSA9PT0gJ0Fycm93UmlnaHQnXG4gICAgKSB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgfVxuICAgIGlmICghdGhpcy5rZXlzLmhhcyhjb2RlKSkge1xuICAgICAgaWYgKGNvZGUgPT09ICdTcGFjZScpIHRoaXMuanVtcEVkZ2UgPSB0cnVlO1xuICAgICAgaWYgKGNvZGUgPT09ICdTaGlmdExlZnQnIHx8IGNvZGUgPT09ICdTaGlmdFJpZ2h0JyB8fCBjb2RlID09PSAnS2V5QycgfHwgY29kZSA9PT0gJ0NvbnRyb2xMZWZ0Jykge1xuICAgICAgICB0aGlzLnNsaWRlRWRnZSA9IHRydWU7XG4gICAgICB9XG4gICAgICBpZiAoY29kZSA9PT0gJ0tleVInKSB0aGlzLnJlc3RhcnRFZGdlID0gdHJ1ZTtcbiAgICB9XG4gICAgdGhpcy5rZXlzLmFkZChjb2RlKTtcbiAgfVxuXG4gIHByaXZhdGUgb25LZXlVcChlOiBLZXlib2FyZEV2ZW50KTogdm9pZCB7XG4gICAgdGhpcy5rZXlzLmRlbGV0ZShlLmNvZGUpO1xuICB9XG5cbiAgcHJpdmF0ZSBvbkJsdXIoKTogdm9pZCB7XG4gICAgdGhpcy5rZXlzLmNsZWFyKCk7XG4gICAgdGhpcy5zdGlja1BvaW50ZXJJZCA9IG51bGw7XG4gICAgdGhpcy5zdGlja1ggPSAwO1xuICAgIHRoaXMuc3RpY2tZID0gMDtcbiAgICB0aGlzLnRvdWNoSnVtcEhlbGQgPSBmYWxzZTtcbiAgICB0aGlzLnRvdWNoU2xpZGVIZWxkID0gZmFsc2U7XG4gICAgaWYgKHRoaXMuc3RpY2tOdWIpIHRoaXMuc3RpY2tOdWIuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwcHgsIDBweCknO1xuICAgIHRoaXMuYnRuSnVtcD8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgIHRoaXMuYnRuU2xpZGU/LmNsYXNzTGlzdC5yZW1vdmUoJ3ByZXNzZWQnKTtcbiAgfVxuXG4gIHBvbGwoKTogSW5wdXRTdGF0ZSB7XG4gICAgbGV0IG1vdmVYID0gMDtcbiAgICBsZXQgbW92ZVkgPSAwO1xuXG4gICAgaWYgKHRoaXMua2V5cy5oYXMoJ0tleUEnKSB8fCB0aGlzLmtleXMuaGFzKCdBcnJvd0xlZnQnKSkgbW92ZVggLT0gMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5RCcpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93UmlnaHQnKSkgbW92ZVggKz0gMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5VycpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93VXAnKSkgbW92ZVkgKz0gMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5UycpIHx8IHRoaXMua2V5cy5oYXMoJ0Fycm93RG93bicpKSBtb3ZlWSAtPSAxO1xuXG4gICAgLy8gQmxlbmQgdmlydHVhbCBzdGljayAocHJpb3JpdGl6ZSBmdWxsIHJlc3BvbnNpdmUgaG9yaXpvbnRhbCBzdGVlcmluZylcbiAgICBpZiAoTWF0aC5oeXBvdCh0aGlzLnN0aWNrWCwgdGhpcy5zdGlja1kpID4gMC4wNSkge1xuICAgICAgbW92ZVggPSBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgdGhpcy5zdGlja1ggKiAxLjE4KSk7XG4gICAgICBtb3ZlWSA9IHRoaXMuc3RpY2tZO1xuICAgIH1cblxuICAgIGxldCBqdW1wSGVsZCA9IHRoaXMua2V5cy5oYXMoJ1NwYWNlJykgfHwgdGhpcy50b3VjaEp1bXBIZWxkO1xuICAgIGxldCBzbGlkZUhlbGQgPVxuICAgICAgdGhpcy5rZXlzLmhhcygnU2hpZnRMZWZ0JykgfHxcbiAgICAgIHRoaXMua2V5cy5oYXMoJ1NoaWZ0UmlnaHQnKSB8fFxuICAgICAgdGhpcy5rZXlzLmhhcygnS2V5QycpIHx8XG4gICAgICB0aGlzLmtleXMuaGFzKCdDb250cm9sTGVmdCcpIHx8XG4gICAgICB0aGlzLnRvdWNoU2xpZGVIZWxkO1xuXG4gICAgbGV0IGp1bXBQcmVzc2VkID0gdGhpcy5qdW1wRWRnZTtcbiAgICBsZXQgc2xpZGVQcmVzc2VkID0gdGhpcy5zbGlkZUVkZ2U7XG4gICAgY29uc3QgcmVzdGFydFByZXNzZWQgPSB0aGlzLnJlc3RhcnRFZGdlO1xuXG4gICAgLy8gSGFyZHdhcmUgZ2FtZXBhZCBzdXBwb3J0XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcyA/IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpIDogW107XG4gICAgZm9yIChjb25zdCBwYWQgb2YgcGFkcykge1xuICAgICAgaWYgKCFwYWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgYXggPSBNYXRoLmFicyhwYWQuYXhlc1swXSA/PyAwKSA+IDAuMTQgPyBwYWQuYXhlc1swXSA6IDA7XG4gICAgICBjb25zdCBheSA9IE1hdGguYWJzKHBhZC5heGVzWzFdID8/IDApID4gMC4xOCA/IC0ocGFkLmF4ZXNbMV0gPz8gMCkgOiAwO1xuICAgICAgaWYgKE1hdGguYWJzKGF4KSA+IDAuMTQpIHtcbiAgICAgICAgbW92ZVggPSBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgYXggKiAxLjE1KSk7XG4gICAgICB9XG4gICAgICBpZiAoTWF0aC5hYnMoYXkpID4gMC4xOCkge1xuICAgICAgICBtb3ZlWSA9IGF5O1xuICAgICAgfVxuICAgICAgY29uc3QgZ3BKdW1wID0gQm9vbGVhbihwYWQuYnV0dG9uc1swXT8ucHJlc3NlZCk7XG4gICAgICBjb25zdCBncFNsaWRlID0gQm9vbGVhbihwYWQuYnV0dG9uc1sxXT8ucHJlc3NlZCB8fCBwYWQuYnV0dG9uc1syXT8ucHJlc3NlZCB8fCBwYWQuYnV0dG9uc1s0XT8ucHJlc3NlZCk7XG4gICAgICBpZiAoZ3BKdW1wICYmICF0aGlzLnByZXZHYW1lcGFkSnVtcCkganVtcFByZXNzZWQgPSB0cnVlO1xuICAgICAgaWYgKGdwU2xpZGUgJiYgIXRoaXMucHJldkdhbWVwYWRTbGlkZSkgc2xpZGVQcmVzc2VkID0gdHJ1ZTtcbiAgICAgIGp1bXBIZWxkID0ganVtcEhlbGQgfHwgZ3BKdW1wO1xuICAgICAgc2xpZGVIZWxkID0gc2xpZGVIZWxkIHx8IGdwU2xpZGU7XG4gICAgICB0aGlzLnByZXZHYW1lcGFkSnVtcCA9IGdwSnVtcDtcbiAgICAgIHRoaXMucHJldkdhbWVwYWRTbGlkZSA9IGdwU2xpZGU7XG4gICAgICBicmVhaztcbiAgICB9XG5cbiAgICAvLyBDb25zdW1lIGVkZ2VzXG4gICAgdGhpcy5qdW1wRWRnZSA9IGZhbHNlO1xuICAgIHRoaXMuc2xpZGVFZGdlID0gZmFsc2U7XG4gICAgdGhpcy5yZXN0YXJ0RWRnZSA9IGZhbHNlO1xuXG4gICAgcmV0dXJuIHtcbiAgICAgIG1vdmVYLFxuICAgICAgbW92ZVksXG4gICAgICBqdW1wSGVsZCxcbiAgICAgIGp1bXBQcmVzc2VkLFxuICAgICAgc2xpZGVIZWxkLFxuICAgICAgc2xpZGVQcmVzc2VkLFxuICAgICAgcmVzdGFydFByZXNzZWQsXG4gICAgICB1c2luZ1RvdWNoOiB0aGlzLnVzaW5nVG91Y2gsXG4gICAgfTtcbiAgfVxuXG4gIGRpc3Bvc2UoKTogdm9pZCB7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB0aGlzLm9uS2V5RG93bkJvdW5kKTtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigna2V5dXAnLCB0aGlzLm9uS2V5VXBCb3VuZCk7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ2JsdXInLCB0aGlzLm9uQmx1ckJvdW5kKTtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB7IEdMVEZMb2FkZXIgfSBmcm9tICd0aHJlZS9hZGRvbnMvbG9hZGVycy9HTFRGTG9hZGVyLmpzJztcbmltcG9ydCB0eXBlIHsgUGxheWVyU3RhdGUgfSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIEtvaGFrdVJpZyB7XG4gIGhpcHM/OiBUSFJFRS5PYmplY3QzRDtcbiAgdG9yc28/OiBUSFJFRS5PYmplY3QzRDtcbiAgaGVhZD86IFRIUkVFLk9iamVjdDNEO1xuICBwdEJhc2U/OiBUSFJFRS5PYmplY3QzRDtcbiAgcHRNaWQ/OiBUSFJFRS5PYmplY3QzRDtcbiAgcHRUaXA/OiBUSFJFRS5PYmplY3QzRDtcbiAgc2hvdWxkZXJMPzogVEhSRUUuT2JqZWN0M0Q7XG4gIGVsYm93TD86IFRIUkVFLk9iamVjdDNEO1xuICBzaG91bGRlclI/OiBUSFJFRS5PYmplY3QzRDtcbiAgZWxib3dSPzogVEhSRUUuT2JqZWN0M0Q7XG4gIGhpcEw/OiBUSFJFRS5PYmplY3QzRDtcbiAga25lZUw/OiBUSFJFRS5PYmplY3QzRDtcbiAgZm9vdEw/OiBUSFJFRS5PYmplY3QzRDtcbiAgaGlwUj86IFRIUkVFLk9iamVjdDNEO1xuICBrbmVlUj86IFRIUkVFLk9iamVjdDNEO1xuICBmb290Uj86IFRIUkVFLk9iamVjdDNEO1xufVxuXG5mdW5jdGlvbiBtYWtlVG9vbkdyYWRpZW50KCk6IFRIUkVFLkRhdGFUZXh0dXJlIHtcbiAgY29uc3QgZGF0YSA9IG5ldyBVaW50OEFycmF5KFtcbiAgICAxNTUsIDE1NSwgMTU1LCAyNTUsXG4gICAgMjI1LCAyMjUsIDIyNSwgMjU1LFxuICAgIDI1NSwgMjU1LCAyNTUsIDI1NSxcbiAgXSk7XG4gIGNvbnN0IHRleCA9IG5ldyBUSFJFRS5EYXRhVGV4dHVyZShkYXRhLCAzLCAxLCBUSFJFRS5SR0JBRm9ybWF0KTtcbiAgdGV4Lm1pbkZpbHRlciA9IFRIUkVFLk5lYXJlc3RGaWx0ZXI7XG4gIHRleC5tYWdGaWx0ZXIgPSBUSFJFRS5OZWFyZXN0RmlsdGVyO1xuICB0ZXguZ2VuZXJhdGVNaXBtYXBzID0gZmFsc2U7XG4gIHRleC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIHJldHVybiB0ZXg7XG59XG5cbi8qKlxuICogQXJ0aWN1bGF0ZWQgS29oYWt1IDNEIENoYXJhY3RlciBDb250cm9sbGVyLlxuICpcbiAqIENvb3JkaW5hdGUgY29udmVudGlvbiBpbiBrb2hha3UuZ2xiIChsb2NhbCBtb2RlbCBzcGFjZSk6XG4gKiAgLSBDaGFyYWN0ZXIgZmFjZXMgK1ogKG1vZGVsQ29udGFpbmVyLnJvdGF0aW9uLnkgPSBNYXRoLlBJIG1hcHMgK1ogdG8gd29ybGQgLVogZm9yd2FyZCkuXG4gKiAgLSBEb3dud2FyZCBsaW1icyAoSGlwLCBLbmVlLCBTaG91bGRlciwgRWxib3cpIGV4dGVuZCBhbG9uZyAtWS5cbiAqICAtIEJ5IHJpZ2h0LWhhbmQgcnVsZSBhcm91bmQgK1g6XG4gKiAgICAgICogcm90YXRpb24ueCA8IDAgc3dpbmdzIGEgZG93bndhcmQgbGltYiBGT1JXQVJEICgrWilcbiAqICAgICAgKiByb3RhdGlvbi54ID4gMCBzd2luZ3MgYSBkb3dud2FyZCBsaW1iIEJBQ0tXQVJEICgtWilcbiAqICAgIFRoZXJlZm9yZTpcbiAqICAgICAgKiBSYWlzaW5nIHRoaWdoIC8ga25lZSBmb3J3YXJkOiBoaXBYIDwgMFxuICogICAgICAqIEV4dGVuZGluZyBsZWcgYmFja3dhcmQ6ICAgICAgIGhpcFggPiAwXG4gKiAgICAgICogTmF0dXJhbCBrbmVlIGJlbmQgKGJhY2t3YXJkKToga25lZVggPj0gMCAoTkVWRVIgbmVnYXRpdmUhKVxuICogICAgICAqIFN3aW5naW5nIGFybSBmb3J3YXJkOiAgICAgICAgIHNob3VsZGVyWCA8IDBcbiAqICAgICAgKiBOYXR1cmFsIGVsYm93IGJlbmQgKGZvcndhcmQpOiBlbGJvd1ggPD0gMCAoTkVWRVIgcG9zaXRpdmUhKVxuICogIC0gVXB3YXJkIHRvcnNvIGV4dGVuZHMgYWxvbmcgK1k6XG4gKiAgICAgICogcm90YXRpb24ueCA+IDAgbGVhbnMgdG9yc28gRk9SV0FSRCAoK1opXG4gKiAgICAgICogcm90YXRpb24ueCA8IDAgbGVhbnMgdG9yc28gQkFDS1dBUkQgKC1aKVxuICogIC0gRmxpcCBjb250YWluZXIgcGl2b3RzIGFyb3VuZCBoaXBzIGNlbnRlciAoeSA9IDAuODYpIGZvciBjcmlzcCAzNjBcdTAwQjAgZm9yd2FyZCB2ZXJ0aWNhbCBmbGlwIVxuICovXG5leHBvcnQgY2xhc3MgS29oYWt1Q2hhcmFjdGVyIHtcbiAgcHVibGljIHJlYWRvbmx5IHJvb3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IG1vZGVsQ29udGFpbmVyID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIHB1YmxpYyByZWFkb25seSBmbGlwUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IG1vZGVsSW5uZXIgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgcHVibGljIHJlYWRvbmx5IGRyb3BTaGFkb3c6IFRIUkVFLk1lc2g7XG4gIHB1YmxpYyByZWFkb25seSBsYW5kaW5nUmluZzogVEhSRUUuTWVzaDtcblxuICBwcml2YXRlIGJ1cnN0UmluZzogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBidXJzdFJpbmdNYXQ6IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsO1xuICBwcml2YXRlIGJ1cnN0VGltZXIgPSAwO1xuXG4gIHByaXZhdGUgcmlnOiBLb2hha3VSaWcgPSB7fTtcbiAgcHJpdmF0ZSBiYXNlSGlwc1kgPSAwLjg2O1xuICBwcml2YXRlIGFuaW1QaGFzZSA9IDA7XG4gIHByaXZhdGUgaWRsZVRpbWUgPSAwO1xuXG4gIC8vIE11bHRpLXNlZ21lbnQgc3ByaW5nIHBoeXNpY3MgZm9yIHRoZSB2aWJyYW50IG9yYW5nZSBoaWdoIHBvbnl0YWlsXG4gIHByaXZhdGUgcHRQaXRjaCA9IDA7XG4gIHByaXZhdGUgcHRQaXRjaFZlbCA9IDA7XG4gIHByaXZhdGUgcHRTd2F5ID0gMDtcbiAgcHJpdmF0ZSBwdFN3YXlWZWwgPSAwO1xuICBwcml2YXRlIHB0TWlkUGl0Y2ggPSAwO1xuICBwcml2YXRlIHB0TWlkU3dheSA9IDA7XG4gIHByaXZhdGUgcHJldllhdyA9IDA7XG5cbiAgcHJpdmF0ZSBsYW5kaW5nUmluZ01hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gIHByaXZhdGUgc2hhZG93TWF0OiBUSFJFRS5TaGFkZXJNYXRlcmlhbDtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogVEhSRUUuU2NlbmUpIHtcbiAgICB0aGlzLnJvb3QubmFtZSA9ICdLb2hha3VQbGF5ZXJSb290JztcbiAgICAvLyBNb2RlbCBmYWNlcyArWiBpbiBnbFRGLCB3b3JsZCBmb3J3YXJkIGlzIC1aIC0+IHJvdGF0ZSBjb250YWluZXIgYnkgUElcbiAgICB0aGlzLm1vZGVsQ29udGFpbmVyLnJvdGF0aW9uLnkgPSBNYXRoLlBJO1xuICAgIC8vIEZsaXAgcGl2b3QgY2VudGVyZWQgYXQgS29oYWt1J3MgY2VudGVyIG9mIG1hc3MgKGhpcHMgaGVpZ2h0IH4wLjkybSlcbiAgICB0aGlzLmZsaXBQaXZvdC5wb3NpdGlvbi5zZXQoMCwgMC45MiwgMCk7XG4gICAgdGhpcy5tb2RlbElubmVyLnBvc2l0aW9uLnNldCgwLCAtMC45MiwgMCk7XG4gICAgdGhpcy5mbGlwUGl2b3QuYWRkKHRoaXMubW9kZWxJbm5lcik7XG4gICAgdGhpcy5tb2RlbENvbnRhaW5lci5hZGQodGhpcy5mbGlwUGl2b3QpO1xuICAgIHRoaXMucm9vdC5hZGQodGhpcy5tb2RlbENvbnRhaW5lcik7XG4gICAgc2NlbmUuYWRkKHRoaXMucm9vdCk7XG5cbiAgICAvLyBHcm91bmRlZCBzb2Z0IGNvbnRhY3QgZHJvcCBzaGFkb3cgZGlyZWN0bHkgYmVuZWF0aCBLb2hha3VcbiAgICBjb25zdCBzaGFkb3dHZW8gPSBuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeSgxLjE4LCAxLjE4KTtcbiAgICBzaGFkb3dHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICAgIHRoaXMuc2hhZG93TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBwb2x5Z29uT2Zmc2V0OiB0cnVlLFxuICAgICAgcG9seWdvbk9mZnNldEZhY3RvcjogLTEsXG4gICAgICB1bmlmb3JtczogeyB1T3BhY2l0eTogeyB2YWx1ZTogMC41MiB9IH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICAgIHZVdiA9IHV2O1xuICAgICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIG1vZGVsVmlld01hdHJpeCAqIHZlYzQocG9zaXRpb24sIDEuMCk7XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgICB1bmlmb3JtIGZsb2F0IHVPcGFjaXR5O1xuICAgICAgICB2YXJ5aW5nIHZlYzIgdlV2O1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgZmxvYXQgZCA9IGxlbmd0aCh2VXYgLSAwLjUpICogMi4wO1xuICAgICAgICAgIGZsb2F0IGFscGhhID0gKDEuMCAtIHNtb290aHN0ZXAoMC4xMiwgMS4wLCBkKSkgKiB1T3BhY2l0eTtcbiAgICAgICAgICBnbF9GcmFnQ29sb3IgPSB2ZWM0KDAuMDUsIDAuMDgsIDAuMTYsIGFscGhhKTtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICB9KTtcbiAgICB0aGlzLmRyb3BTaGFkb3cgPSBuZXcgVEhSRUUuTWVzaChzaGFkb3dHZW8sIHRoaXMuc2hhZG93TWF0KTtcbiAgICB0aGlzLmRyb3BTaGFkb3cucmVuZGVyT3JkZXIgPSAyO1xuICAgIHNjZW5lLmFkZCh0aGlzLmRyb3BTaGFkb3cpO1xuXG4gICAgLy8gQ3Jpc3AgZ2xvd2luZyBsYW5kaW5nIHByZWRpY3Rpb24gcmluZyAodmlzaWJsZSB3aGVuIGFpcmJvcm5lKVxuICAgIGNvbnN0IHJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDAuMzYsIDAuNTQsIDMyKTtcbiAgICByaW5nR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICB0aGlzLmxhbmRpbmdSaW5nTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDAwZjBjOCxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC4wLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIH0pO1xuICAgIHRoaXMubGFuZGluZ1JpbmcgPSBuZXcgVEhSRUUuTWVzaChyaW5nR2VvLCB0aGlzLmxhbmRpbmdSaW5nTWF0KTtcbiAgICB0aGlzLmxhbmRpbmdSaW5nLnJlbmRlck9yZGVyID0gMztcbiAgICBzY2VuZS5hZGQodGhpcy5sYW5kaW5nUmluZyk7XG5cbiAgICAvLyBFeHBhbmRpbmcgYWlyLXJpbmcgYnVyc3QgZm9yIGRvdWJsZSBqdW1wIC8gYWVyaWFsIHRyaWNrIVxuICAgIGNvbnN0IGJ1cnN0R2VvID0gbmV3IFRIUkVFLlJpbmdHZW9tZXRyeSgwLjI4LCAwLjUyLCAyOCk7XG4gICAgYnVyc3RHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICAgIHRoaXMuYnVyc3RSaW5nTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGZmZTA0ZCxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC4wLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIH0pO1xuICAgIHRoaXMuYnVyc3RSaW5nID0gbmV3IFRIUkVFLk1lc2goYnVyc3RHZW8sIHRoaXMuYnVyc3RSaW5nTWF0KTtcbiAgICB0aGlzLmJ1cnN0UmluZy52aXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy5idXJzdFJpbmcucmVuZGVyT3JkZXIgPSA0O1xuICAgIHNjZW5lLmFkZCh0aGlzLmJ1cnN0UmluZyk7XG4gIH1cblxuICBwdWJsaWMgdHJpZ2dlckJ1cnN0KHg6IG51bWJlciwgeTogbnVtYmVyLCB6OiBudW1iZXIsIGNvbG9ySGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmJ1cnN0UmluZy5wb3NpdGlvbi5zZXQoeCwgeSArIDAuMTUsIHopO1xuICAgIHRoaXMuYnVyc3RSaW5nLnNjYWxlLnNldCgwLjYsIDEsIDAuNik7XG4gICAgdGhpcy5idXJzdFJpbmdNYXQuY29sb3Iuc2V0SGV4KGNvbG9ySGV4KTtcbiAgICB0aGlzLmJ1cnN0UmluZ01hdC5vcGFjaXR5ID0gMC45MjtcbiAgICB0aGlzLmJ1cnN0UmluZy52aXNpYmxlID0gdHJ1ZTtcbiAgICB0aGlzLmJ1cnN0VGltZXIgPSAwLjM0O1xuICB9XG5cbiAgYXN5bmMgbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBsb2FkZXIgPSBuZXcgR0xURkxvYWRlcigpO1xuICAgIGNvbnN0IGdsdGYgPSBhd2FpdCBsb2FkZXIubG9hZEFzeW5jKCdhc3NldHMvbW9kZWxzL2tvaGFrdS5nbGInKTtcbiAgICBjb25zdCBtb2RlbCA9IGdsdGYuc2NlbmU7XG4gICAgY29uc3QgZ3JhZGllbnRNYXAgPSBtYWtlVG9vbkdyYWRpZW50KCk7XG5cbiAgICBtb2RlbC50cmF2ZXJzZSgob2JqKSA9PiB7XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuTWVzaCkge1xuICAgICAgICBvYmouY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICAgIG9iai5yZWNlaXZlU2hhZG93ID0gZmFsc2U7XG4gICAgICAgIGNvbnN0IG9sZE1hdCA9IG9iai5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgICAgICAgaWYgKG9sZE1hdCAmJiBvbGRNYXQuaXNNZXNoU3RhbmRhcmRNYXRlcmlhbCkge1xuICAgICAgICAgIGNvbnN0IGJhc2VDb2xvciA9IG9sZE1hdC5jb2xvciA/IG9sZE1hdC5jb2xvci5jbG9uZSgpIDogbmV3IFRIUkVFLkNvbG9yKDB4ZmZmZmZmKTtcbiAgICAgICAgICBpZiAob2xkTWF0Lm5hbWUgPT09ICdNYXRfSGFpcicpIGJhc2VDb2xvci5zZXRIZXgoMHhmZjYyMDgpO1xuICAgICAgICAgIGVsc2UgaWYgKG9sZE1hdC5uYW1lID09PSAnTWF0X0hhaXJCYW5kJykgYmFzZUNvbG9yLnNldEhleCgweGZmYjQxZik7XG4gICAgICAgICAgZWxzZSBpZiAob2xkTWF0Lm5hbWUgPT09ICdNYXRfSmFja2V0T3JhbmdlJykgYmFzZUNvbG9yLnNldEhleCgweGZmNmEwYSk7XG4gICAgICAgICAgZWxzZSBpZiAob2xkTWF0Lm5hbWUgPT09ICdNYXRfSmFja2V0QmxhY2snKSBiYXNlQ29sb3Iuc2V0SGV4KDB4MWIyMDJjKTtcbiAgICAgICAgICBlbHNlIGlmIChvbGRNYXQubmFtZSA9PT0gJ01hdF9TaG9ydHMnKSBiYXNlQ29sb3Iuc2V0SGV4KDB4MTgxYzI2KTtcbiAgICAgICAgICBlbHNlIGlmIChvbGRNYXQubmFtZSA9PT0gJ01hdF9Ta2luJykgYmFzZUNvbG9yLnNldEhleCgweGYyYjU5MSk7XG4gICAgICAgICAgY29uc3QgdG9vbiA9IG5ldyBUSFJFRS5NZXNoVG9vbk1hdGVyaWFsKHtcbiAgICAgICAgICAgIGNvbG9yOiBiYXNlQ29sb3IsXG4gICAgICAgICAgICBtYXA6IG9sZE1hdC5tYXAgPz8gbnVsbCxcbiAgICAgICAgICAgIGdyYWRpZW50TWFwLFxuICAgICAgICAgIH0pO1xuICAgICAgICAgIGlmICh0b29uLm1hcCkge1xuICAgICAgICAgICAgdG9vbi5tYXAuY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICAgICAgICAgIH1cbiAgICAgICAgICBvYmoubWF0ZXJpYWwgPSB0b29uO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICBjb25zdCBib3ggPSBuZXcgVEhSRUUuQm94MygpLnNldEZyb21PYmplY3QobW9kZWwpO1xuICAgIG1vZGVsLnBvc2l0aW9uLnkgLT0gYm94Lm1pbi55O1xuICAgIHRoaXMubW9kZWxJbm5lci5hZGQobW9kZWwpO1xuXG4gICAgY29uc3QgZmluZCA9IChuYW1lOiBzdHJpbmcpID0+IG1vZGVsLmdldE9iamVjdEJ5TmFtZShuYW1lKTtcbiAgICB0aGlzLnJpZyA9IHtcbiAgICAgIGhpcHM6IGZpbmQoJ0hpcHMnKSxcbiAgICAgIHRvcnNvOiBmaW5kKCdUb3JzbycpLFxuICAgICAgaGVhZDogZmluZCgnSGVhZCcpLFxuICAgICAgcHRCYXNlOiBmaW5kKCdQb255dGFpbEJhc2UnKSxcbiAgICAgIHB0TWlkOiBmaW5kKCdQb255dGFpbE1pZCcpLFxuICAgICAgcHRUaXA6IGZpbmQoJ1Bvbnl0YWlsVGlwJyksXG4gICAgICBzaG91bGRlckw6IGZpbmQoJ1Nob3VsZGVyTCcpLFxuICAgICAgZWxib3dMOiBmaW5kKCdFbGJvd0wnKSxcbiAgICAgIHNob3VsZGVyUjogZmluZCgnU2hvdWxkZXJSJyksXG4gICAgICBlbGJvd1I6IGZpbmQoJ0VsYm93UicpLFxuICAgICAgaGlwTDogZmluZCgnSGlwTCcpLFxuICAgICAga25lZUw6IGZpbmQoJ0tuZWVMJyksXG4gICAgICBmb290TDogZmluZCgnRm9vdEwnKSxcbiAgICAgIGhpcFI6IGZpbmQoJ0hpcFInKSxcbiAgICAgIGtuZWVSOiBmaW5kKCdLbmVlUicpLFxuICAgICAgZm9vdFI6IGZpbmQoJ0Zvb3RSJyksXG4gICAgfTtcbiAgICBpZiAodGhpcy5yaWcuaGlwcykge1xuICAgICAgdGhpcy5iYXNlSGlwc1kgPSB0aGlzLnJpZy5oaXBzLnBvc2l0aW9uLnk7XG4gICAgfVxuICB9XG5cbiAgdXBkYXRlKHA6IFBsYXllclN0YXRlLCBkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5yb290LnBvc2l0aW9uLnNldChwLngsIHAueSwgcC56KTtcbiAgICB0aGlzLnJvb3Qucm90YXRpb24ueSA9IHAuZmFjaW5nWWF3O1xuXG4gICAgY29uc3QgaFNwZWVkID0gTWF0aC5oeXBvdChwLnZ4LCBwLnZ6KTtcbiAgICBjb25zdCBzcGVlZFJhdGlvID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMS4zLCBoU3BlZWQgLyAxMy4wKSk7XG5cbiAgICAvLyBXYWxsLXJ1biBsZWFuIGF3YXkgZnJvbSB0aGUgd2FsbFxuICAgIGxldCB0YXJnZXRSb2xsID0gMDtcbiAgICBpZiAocC53YWxsUnVubmluZykge1xuICAgICAgdGFyZ2V0Um9sbCA9IHAud2FsbFNpZGUgKiAwLjQyO1xuICAgIH1cbiAgICB0aGlzLm1vZGVsQ29udGFpbmVyLnJvdGF0aW9uLnogKz1cbiAgICAgICh0YXJnZXRSb2xsIC0gdGhpcy5tb2RlbENvbnRhaW5lci5yb3RhdGlvbi56KSAqIE1hdGgubWluKDEsIDE0ICogZHQpO1xuXG4gICAgLy8gMzYwXHUwMEIwIGdyYWNlZnVsIHZlcnRpY2FsIGZvcndhcmQgc29tZXJzYXVsdCBkdXJpbmcgYWVyaWFsIHRyaWNrIVxuICAgIGlmIChwLmFpclRyaWNrQWN0aXZlKSB7XG4gICAgICBjb25zdCBwcm9ncmVzcyA9IE1hdGgubWluKDEsIHAuYWlyVHJpY2tUaW1lciAvIE1hdGgubWF4KDAuMDEsIHAuYWlyVHJpY2tEdXJhdGlvbikpO1xuICAgICAgLy8gU21vb3RoIGVhc2UtaW4tb3V0IGFjY2VsZXJhdGlvbiB0aHJvdWdoIHRoZSAzNjBcdTAwQjAgZnJvbnRmbGlwXG4gICAgICBjb25zdCBlYXNlZCA9XG4gICAgICAgIHByb2dyZXNzIDwgMC41XG4gICAgICAgICAgPyAyICogcHJvZ3Jlc3MgKiBwcm9ncmVzc1xuICAgICAgICAgIDogMSAtIE1hdGgucG93KC0yICogcHJvZ3Jlc3MgKyAyLCAyKSAvIDI7XG4gICAgICB0aGlzLmZsaXBQaXZvdC5yb3RhdGlvbi54ID0gZWFzZWQgKiBNYXRoLlBJICogMjtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gU25hcCBjbGVhbmx5IGJhY2sgdG8gMCB3aGVuIG5vdCBmbGlwcGluZ1xuICAgICAgdGhpcy5mbGlwUGl2b3Qucm90YXRpb24ueCArPSAoMCAtIHRoaXMuZmxpcFBpdm90LnJvdGF0aW9uLngpICogTWF0aC5taW4oMSwgMjIgKiBkdCk7XG4gICAgICBpZiAoTWF0aC5hYnModGhpcy5mbGlwUGl2b3Qucm90YXRpb24ueCkgPCAwLjAxKSB7XG4gICAgICAgIHRoaXMuZmxpcFBpdm90LnJvdGF0aW9uLnggPSAwO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFVwZGF0ZSBidXJzdCByaW5nIFZGWFxuICAgIGlmICh0aGlzLmJ1cnN0VGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmJ1cnN0VGltZXIgPSBNYXRoLm1heCgwLCB0aGlzLmJ1cnN0VGltZXIgLSBkdCk7XG4gICAgICBjb25zdCB0ID0gMSAtIHRoaXMuYnVyc3RUaW1lciAvIDAuMzQ7XG4gICAgICBjb25zdCBzYyA9IDAuNiArIHQgKiAyLjE7XG4gICAgICB0aGlzLmJ1cnN0UmluZy5zY2FsZS5zZXQoc2MsIDEsIHNjKTtcbiAgICAgIHRoaXMuYnVyc3RSaW5nTWF0Lm9wYWNpdHkgPSBNYXRoLm1heCgwLCAoMSAtIHQpICogMC44OCk7XG4gICAgICBpZiAodGhpcy5idXJzdFRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5idXJzdFJpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IGxlcnAgPSBNYXRoLm1pbigxLCAxOCAqIGR0KTtcbiAgICBjb25zdCBzZXRSb3QgPSAob2JqOiBUSFJFRS5PYmplY3QzRCB8IHVuZGVmaW5lZCwgeDogbnVtYmVyLCB5ID0gMCwgeiA9IDApID0+IHtcbiAgICAgIGlmICghb2JqKSByZXR1cm47XG4gICAgICBvYmoucm90YXRpb24ueCArPSAoeCAtIG9iai5yb3RhdGlvbi54KSAqIGxlcnA7XG4gICAgICBvYmoucm90YXRpb24ueSArPSAoeSAtIG9iai5yb3RhdGlvbi55KSAqIGxlcnA7XG4gICAgICBvYmoucm90YXRpb24ueiArPSAoeiAtIG9iai5yb3RhdGlvbi56KSAqIGxlcnA7XG4gICAgfTtcblxuICAgIGxldCBoaXBzWSA9IHRoaXMuYmFzZUhpcHNZO1xuICAgIGxldCBoaXBzUGl0Y2ggPSAwO1xuICAgIGxldCBoaXBzWWF3ID0gMDtcbiAgICBsZXQgdG9yc29QaXRjaCA9IDA7XG4gICAgbGV0IHRvcnNvWWF3ID0gMDtcbiAgICBsZXQgaGVhZFBpdGNoID0gMDtcblxuICAgIC8vIERlZmF1bHQgdXByaWdodCByZWxheGVkIHN0YW5kaW5nIHBvc2UgKGFsbCBqb2ludHMgYW5hdG9taWNhbGx5IG5ldXRyYWwsIHplcm8gdHdpc3QpXG4gICAgbGV0IGhpcExYID0gMCwga25lZUxYID0gMC4wNCwgZm9vdExYID0gMDtcbiAgICBsZXQgaGlwUlggPSAwLCBrbmVlUlggPSAwLjA0LCBmb290UlggPSAwO1xuICAgIGxldCBzaExYID0gMCwgc2hMWiA9IDAuMTAsIGVsTFggPSAtMC4xNDtcbiAgICBsZXQgc2hSWCA9IDAsIHNoUlogPSAtMC4xMCwgZWxSWCA9IC0wLjE0O1xuXG4gICAgaWYgKHAuYWN0aW9uID09PSAncnVuJykge1xuICAgICAgLy8gU3BlZWQtc3luY2hyb25pemVkIHJ1bm5pbmcgZ2FpdCFcbiAgICAgIC8vIFN0cmlkZSBjYWRlbmNlIHNjYWxlcyBuYXR1cmFsbHkgd2l0aCBncm91bmQgc3BlZWQgdXAgdG8gMTYgbS9zIHNwcmludFxuICAgICAgY29uc3Qgc3RyaWRlRnJlcSA9IDMuMiArIE1hdGgubWluKGhTcGVlZCwgMTcuMCkgKiAwLjk0O1xuICAgICAgdGhpcy5hbmltUGhhc2UgKz0gZHQgKiBzdHJpZGVGcmVxO1xuXG4gICAgICBjb25zdCBhbXAgPSBNYXRoLm1pbigxLjE1LCAwLjI4ICsgc3BlZWRSYXRpbyAqIDAuODIpO1xuICAgICAgY29uc3QgcyA9IE1hdGguc2luKHRoaXMuYW5pbVBoYXNlKTtcbiAgICAgIGNvbnN0IGMgPSBNYXRoLmNvcyh0aGlzLmFuaW1QaGFzZSk7XG5cbiAgICAgIC8vIFZlcnRpY2FsIGJvdW5jZSBwZWFrcyB0d2ljZSBwZXIgZnVsbCBzdHJpZGUgY3ljbGUgKGR1cmluZyBmbGlnaHQgcGhhc2VzKVxuICAgICAgaGlwc1kgPSB0aGlzLmJhc2VIaXBzWSArIE1hdGguYWJzKGMpICogMC4wNjUgKiBhbXAgLSAwLjAzICogYW1wO1xuICAgICAgLy8gQXRobGV0aWMgZm9yd2FyZCBsZWFuIHByb3BvcnRpb25hbCB0byBzcGVlZFxuICAgICAgdG9yc29QaXRjaCA9IDAuMTkgKiBzcGVlZFJhdGlvO1xuICAgICAgLy8gTmF0dXJhbCBjb3VudGVyLXJvdGF0aW9uIG9mIGhpcHMgYW5kIHNob3VsZGVyc1xuICAgICAgaGlwc1lhdyA9IHMgKiAwLjEwICogYW1wO1xuICAgICAgdG9yc29ZYXcgPSAtcyAqIDAuMTYgKiBhbXA7XG4gICAgICAvLyBIZWFkIGNvdW50ZXItcGl0Y2hlcyBzbyBleWVzIHN0YXkgbGV2ZWwgbG9va2luZyBmb3J3YXJkXG4gICAgICBoZWFkUGl0Y2ggPSAtdG9yc29QaXRjaCAqIDAuNzI7XG5cbiAgICAgIC8vIC0tLS0gTEVHUyAoSGlwIHBpdm90OiA8IDAgbGlmdHMga25lZSBGT1JXQVJELCA+IDAgZXh0ZW5kcyBsZWcgQkFDS1dBUkQpIC0tLS1cbiAgICAgIC8vIC0tLS0gS05FRVMgKEtuZWUgcGl2b3Q6IEFMV0FZUyA+PSAwLCBiZW5kcyBjYWxmIEJBQ0tXQVJEKSAtLS0tXG4gICAgICAvLyBMZWZ0IGxlZzogZm9yd2FyZCBkcml2ZSB3aGVuIHMgPiAwIC0+IGhpcExYIDwgMFxuICAgICAgaGlwTFggPSAtcyAqIDAuODggKiBhbXA7XG4gICAgICAvLyBLbmVlIGJlbmRzIHNsaWdodGx5IG9uIGZvcndhcmQgc3dpbmcvY29udGFjdCwgYW5kIGZvbGRzIGNyaXNwbHkgYmVoaW5kIGR1cmluZyByZWNvdmVyeSBzd2luZyFcbiAgICAgIGNvbnN0IGxlZnRSZWNvdmVyeSA9IE1hdGgubWF4KDAsIC1jKTsgLy8gcGVha3MgYXMgbGVnIHN3aW5ncyBmcm9tIGJhY2sgdG8gZnJvbnRcbiAgICAgIGNvbnN0IGxlZnRGcm9udExpZnQgPSBNYXRoLm1heCgwLCBzKTtcbiAgICAgIGtuZWVMWCA9IDAuMTggKyBsZWZ0UmVjb3ZlcnkgKiAxLjA1ICogYW1wICsgbGVmdEZyb250TGlmdCAqIDAuNDIgKiBhbXA7XG4gICAgICBmb290TFggPSAtaGlwTFggKiAwLjI1IC0ga25lZUxYICogMC4xODtcblxuICAgICAgLy8gUmlnaHQgbGVnOiBleGFjdCAxODBcdTAwQjAgb3Bwb3NpdGUgcGhhc2UgKC1zLCAtYylcbiAgICAgIGhpcFJYID0gcyAqIDAuODggKiBhbXA7XG4gICAgICBjb25zdCByaWdodFJlY292ZXJ5ID0gTWF0aC5tYXgoMCwgYyk7XG4gICAgICBjb25zdCByaWdodEZyb250TGlmdCA9IE1hdGgubWF4KDAsIC1zKTtcbiAgICAgIGtuZWVSWCA9IDAuMTggKyByaWdodFJlY292ZXJ5ICogMS4wNSAqIGFtcCArIHJpZ2h0RnJvbnRMaWZ0ICogMC40MiAqIGFtcDtcbiAgICAgIGZvb3RSWCA9IC1oaXBSWCAqIDAuMjUgLSBrbmVlUlggKiAwLjE4O1xuXG4gICAgICAvLyAtLS0tIEFSTVMgKERpYWdvbmFsIGNvb3JkaW5hdGlvbjogb3Bwb3NpdGUgdG8gc2FtZS1zaWRlIGxlZyEpIC0tLS1cbiAgICAgIC8vIFdoZW4gTGVmdCBMZWcgaXMgZm9yd2FyZCAocyA+IDAsIGhpcExYIDwgMCksIExlZnQgQXJtIHN3aW5ncyBCQUNLIChzaExYID4gMCkgJiBSaWdodCBBcm0gc3dpbmdzIEZPUldBUkQgKHNoUlggPCAwKVxuICAgICAgc2hMWCA9IHMgKiAwLjgyICogYW1wO1xuICAgICAgLy8gRWxib3dzIEFMV0FZUyBiZW5kIGZvcndhcmQgKG5lZ2F0aXZlIFgpLCBkZWVwZXIgd2hlbiBhcm0gc3dpbmdzIGZvcndhcmQhXG4gICAgICBlbExYID0gLTAuODIgKiBhbXAgLSBNYXRoLm1heCgwLCAtcykgKiAwLjUyICogYW1wO1xuICAgICAgc2hMWiA9IDAuMTE7XG5cbiAgICAgIHNoUlggPSAtcyAqIDAuODIgKiBhbXA7XG4gICAgICBlbFJYID0gLTAuODIgKiBhbXAgLSBNYXRoLm1heCgwLCBzKSAqIDAuNTIgKiBhbXA7XG4gICAgICBzaFJaID0gLTAuMTE7XG4gICAgfSBlbHNlIGlmIChwLmFjdGlvbiA9PT0gJ3RyaWNrJykge1xuICAgICAgLy8gQ29tcGFjdCBncmFjZWZ1bCBmcm9udC10dWNrIHNvbWVyc2F1bHQgcG9zZSFcbiAgICAgIGhpcHNZID0gdGhpcy5iYXNlSGlwc1kgKyAwLjA0O1xuICAgICAgdG9yc29QaXRjaCA9IDAuMzg7XG4gICAgICBoZWFkUGl0Y2ggPSAwLjIyO1xuXG4gICAgICBoaXBMWCA9IC0xLjM1O1xuICAgICAga25lZUxYID0gMS43NTtcbiAgICAgIGZvb3RMWCA9IDAuMzU7XG5cbiAgICAgIGhpcFJYID0gLTEuMjU7XG4gICAgICBrbmVlUlggPSAxLjcwO1xuICAgICAgZm9vdFJYID0gMC4zNTtcblxuICAgICAgLy8gQXJtcyBzd2VwdCBncmFjZWZ1bGx5IGFyb3VuZCB0dWNrZWQga25lZXNcbiAgICAgIHNoTFggPSAtMC45NTtcbiAgICAgIHNoTFogPSAwLjI4O1xuICAgICAgZWxMWCA9IC0xLjE1O1xuXG4gICAgICBzaFJYID0gLTAuOTU7XG4gICAgICBzaFJaID0gLTAuMjg7XG4gICAgICBlbFJYID0gLTEuMTU7XG4gICAgfSBlbHNlIGlmIChwLmFjdGlvbiA9PT0gJ2RvdWJsZWp1bXAnKSB7XG4gICAgICAvLyBFbmVyZ2V0aWMgc3ByaW5nLXVwIGRvdWJsZS1qdW1wIHBvc2Ugd2l0aCBoaWdoIGZyb250IGtuZWUgJiByYWlzZWQgYXJtcyFcbiAgICAgIGhpcHNZID0gdGhpcy5iYXNlSGlwc1kgKyAwLjA1O1xuICAgICAgdG9yc29QaXRjaCA9IDAuMTA7XG4gICAgICBoZWFkUGl0Y2ggPSAtMC4xMDtcblxuICAgICAgaGlwTFggPSAtMS4wNTtcbiAgICAgIGtuZWVMWCA9IDEuMzU7XG4gICAgICBmb290TFggPSAwLjIwO1xuXG4gICAgICBoaXBSWCA9IDAuMzg7XG4gICAgICBrbmVlUlggPSAwLjcyO1xuICAgICAgZm9vdFJYID0gMC4yNTtcblxuICAgICAgc2hMWCA9IC0xLjQ1O1xuICAgICAgc2hMWiA9IDAuMjY7XG4gICAgICBlbExYID0gLTAuNjg7XG5cbiAgICAgIHNoUlggPSAtMS4xNTtcbiAgICAgIHNoUlogPSAtMC4yNjtcbiAgICAgIGVsUlggPSAtMC44MjtcbiAgICB9IGVsc2UgaWYgKHAuYWN0aW9uID09PSAnanVtcCcgfHwgcC5hY3Rpb24gPT09ICd3YWxsa2ljaycpIHtcbiAgICAgIGhpcHNZID0gdGhpcy5iYXNlSGlwc1kgKyAwLjA0O1xuICAgICAgdG9yc29QaXRjaCA9IDAuMTQ7XG4gICAgICBoZWFkUGl0Y2ggPSAtMC4wODtcblxuICAgICAgLy8gQXRobGV0aWMgcGFya291ciBqdW1wOiBmcm9udCBrbmVlIHJhaXNlZCBoaWdoLCB0cmFpbCBsZWcgc3dlcHQgYmFja1xuICAgICAgaGlwTFggPSAtMC45MjtcbiAgICAgIGtuZWVMWCA9IDEuMTg7XG4gICAgICBmb290TFggPSAwLjE4O1xuXG4gICAgICBoaXBSWCA9IDAuNDg7XG4gICAgICBrbmVlUlggPSAwLjY4O1xuICAgICAgZm9vdFJYID0gMC4yMjtcblxuICAgICAgLy8gRGlhZ29uYWwgYXJtczogcmlnaHQgYXJtIHVwLWZvcndhcmQsIGxlZnQgYXJtIGJhY2stb3V0IGZvciBiYWxhbmNlXG4gICAgICBzaFJYID0gLTEuMTI7XG4gICAgICBlbFJYID0gLTAuNzg7XG4gICAgICBzaFJaID0gLTAuMjI7XG5cbiAgICAgIHNoTFggPSAwLjU1O1xuICAgICAgZWxMWCA9IC0wLjg1O1xuICAgICAgc2hMWiA9IDAuMjY7XG4gICAgfSBlbHNlIGlmIChwLmFjdGlvbiA9PT0gJ2ZhbGwnKSB7XG4gICAgICBoaXBzWSA9IHRoaXMuYmFzZUhpcHNZO1xuICAgICAgdG9yc29QaXRjaCA9IDAuMTA7XG4gICAgICBoZWFkUGl0Y2ggPSAwLjA4O1xuXG4gICAgICBoaXBMWCA9IC0wLjQ1O1xuICAgICAga25lZUxYID0gMC43MjtcbiAgICAgIGZvb3RMWCA9IDAuMTI7XG5cbiAgICAgIGhpcFJYID0gMC4yMjtcbiAgICAgIGtuZWVSWCA9IDAuNDg7XG4gICAgICBmb290UlggPSAwLjE1O1xuXG4gICAgICAvLyBBcm1zIGxpZnRlZCBvdXQgdG8gYmFsYW5jZSBpbiBtaWQtYWlyXG4gICAgICBzaExYID0gLTAuNTI7XG4gICAgICBzaExaID0gMC41ODtcbiAgICAgIGVsTFggPSAtMC40ODtcblxuICAgICAgc2hSWCA9IC0wLjQyO1xuICAgICAgc2hSWiA9IC0wLjU4O1xuICAgICAgZWxSWCA9IC0wLjQ4O1xuICAgIH0gZWxzZSBpZiAocC5hY3Rpb24gPT09ICd3YWxscnVuJykge1xuICAgICAgdGhpcy5hbmltUGhhc2UgKz0gZHQgKiAxNi4wO1xuICAgICAgY29uc3QgcyA9IE1hdGguc2luKHRoaXMuYW5pbVBoYXNlKTtcbiAgICAgIGNvbnN0IGMgPSBNYXRoLmNvcyh0aGlzLmFuaW1QaGFzZSk7XG4gICAgICBoaXBzWSA9IHRoaXMuYmFzZUhpcHNZO1xuICAgICAgdG9yc29QaXRjaCA9IDAuMjQ7XG4gICAgICBoZWFkUGl0Y2ggPSAtMC4xNDtcblxuICAgICAgaGlwTFggPSAtcyAqIDAuODA7XG4gICAgICBrbmVlTFggPSAwLjI4ICsgTWF0aC5tYXgoMCwgLWMpICogMC45MjtcbiAgICAgIGhpcFJYID0gcyAqIDAuODA7XG4gICAgICBrbmVlUlggPSAwLjI4ICsgTWF0aC5tYXgoMCwgYykgKiAwLjkyO1xuXG4gICAgICBzaExYID0gcyAqIDAuNzI7XG4gICAgICBzaExaID0gMC4zNjtcbiAgICAgIGVsTFggPSAtMC45MjtcbiAgICAgIHNoUlggPSAtcyAqIDAuNzI7XG4gICAgICBzaFJaID0gLTAuMzY7XG4gICAgICBlbFJYID0gLTAuOTI7XG4gICAgfSBlbHNlIGlmIChwLmFjdGlvbiA9PT0gJ3NsaWRlJykge1xuICAgICAgLy8gU2xlZWsgbG93IHBhcmtvdXIgYmFzZWJhbGwgc2xpZGUhXG4gICAgICBoaXBzWSA9IDAuMzQ7XG4gICAgICBoaXBzUGl0Y2ggPSAtMC45NjsgLy8gbGVhbiBiYWNrXG4gICAgICB0b3Jzb1BpdGNoID0gMC4xNDtcbiAgICAgIGhlYWRQaXRjaCA9IDAuNjI7IC8vIGxvb2sgZm9yd2FyZFxuXG4gICAgICAvLyBSaWdodCBsZWcgZXh0ZW5kZWQgZm9yd2FyZCAoLVgpLCBsZWZ0IGxlZyB0dWNrZWQgYmVuZWF0aFxuICAgICAgaGlwUlggPSAtMS4wODtcbiAgICAgIGtuZWVSWCA9IDAuMTY7XG4gICAgICBmb290UlggPSAwLjI4O1xuXG4gICAgICBoaXBMWCA9IC0wLjU4O1xuICAgICAga25lZUxYID0gMS40ODtcbiAgICAgIGZvb3RMWCA9IDAuMjA7XG5cbiAgICAgIC8vIEFybXMgb3V0IGZvciBiYWxhbmNlXG4gICAgICBzaExYID0gMC40MjtcbiAgICAgIHNoTFogPSAwLjY4O1xuICAgICAgZWxMWCA9IC0wLjM4O1xuXG4gICAgICBzaFJYID0gLTAuNTI7XG4gICAgICBzaFJaID0gLTAuNDg7XG4gICAgICBlbFJYID0gLTAuNDg7XG4gICAgfSBlbHNlIGlmIChwLmFjdGlvbiA9PT0gJ2xhbmQnKSB7XG4gICAgICAvLyBTcHJpbmd5IGtuZWUgY29tcHJlc3Npb24gYWJzb3JiaW5nIGxhbmRpbmcgaW1wYWN0XG4gICAgICBoaXBzWSA9IHRoaXMuYmFzZUhpcHNZIC0gMC4xNjtcbiAgICAgIHRvcnNvUGl0Y2ggPSAwLjI4O1xuICAgICAgaGVhZFBpdGNoID0gLTAuMTg7XG5cbiAgICAgIGhpcExYID0gLTAuNTQ7XG4gICAgICBrbmVlTFggPSAwLjk4O1xuICAgICAgZm9vdExYID0gLTAuMjI7XG5cbiAgICAgIGhpcFJYID0gLTAuNDY7XG4gICAgICBrbmVlUlggPSAwLjkwO1xuICAgICAgZm9vdFJYID0gLTAuMjA7XG5cbiAgICAgIHNoTFggPSAwLjM2O1xuICAgICAgc2hMWiA9IDAuMzQ7XG4gICAgICBlbExYID0gLTAuNjI7XG5cbiAgICAgIHNoUlggPSAwLjM2O1xuICAgICAgc2hSWiA9IC0wLjM0O1xuICAgICAgZWxSWCA9IC0wLjYyO1xuICAgIH0gZWxzZSBpZiAocC5hY3Rpb24gPT09ICdnb2FsJykge1xuICAgICAgLy8gSm95ZnVsIGNlbGVicmF0aW9uIGhvcCAmIGZpc3QgcHVtcCFcbiAgICAgIHRoaXMuYW5pbVBoYXNlICs9IGR0ICogNy41O1xuICAgICAgY29uc3QgYm91bmNlID0gTWF0aC5hYnMoTWF0aC5zaW4odGhpcy5hbmltUGhhc2UpKTtcbiAgICAgIGhpcHNZID0gdGhpcy5iYXNlSGlwc1kgKyBib3VuY2UgKiAwLjE1O1xuICAgICAgdG9yc29QaXRjaCA9IC0wLjA2O1xuICAgICAgaGVhZFBpdGNoID0gLTAuMDY7XG5cbiAgICAgIGhpcExYID0gLWJvdW5jZSAqIDAuMTY7XG4gICAgICBrbmVlTFggPSBib3VuY2UgKiAwLjM2O1xuICAgICAgaGlwUlggPSBib3VuY2UgKiAwLjEyO1xuICAgICAga25lZVJYID0gYm91bmNlICogMC4zMjtcblxuICAgICAgLy8gUmlnaHQgZmlzdCByYWlzZWQgaGlnaCBpbiB2aWN0b3J5ISAoLVggc3dpbmdzIGFybSB1cC1mb3J3YXJkL292ZXJoZWFkKVxuICAgICAgc2hSWCA9IC0yLjYyICsgTWF0aC5zaW4odGhpcy5hbmltUGhhc2UgKiAyKSAqIDAuMTY7XG4gICAgICBzaFJaID0gLTAuMjI7XG4gICAgICBlbFJYID0gLTAuMzg7XG5cbiAgICAgIHNoTFggPSAtMC40NTtcbiAgICAgIHNoTFogPSAwLjM1O1xuICAgICAgZWxMWCA9IC0wLjgyO1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBOYXR1cmFsIHVwcmlnaHQgc3RhbmRpbmcgaWRsZSB3aXRoIHN1YnRsZSBhdGhsZXRpYyBicmVhdGhpbmdcbiAgICAgIHRoaXMuaWRsZVRpbWUgKz0gZHQgKiAyLjg7XG4gICAgICBjb25zdCBiID0gTWF0aC5zaW4odGhpcy5pZGxlVGltZSk7XG4gICAgICBoaXBzWSA9IHRoaXMuYmFzZUhpcHNZICsgYiAqIDAuMDEwO1xuICAgICAgdG9yc29QaXRjaCA9IDAuMDE1O1xuICAgICAgaGVhZFBpdGNoID0gMDtcblxuICAgICAgLy8gVXByaWdodCBzdHJhaWdodCBsZWdzIHdpdGggdGlueSBuYXR1cmFsIHNvZnRuZXNzIGF0IGtuZWVzXG4gICAgICBoaXBMWCA9IDAuMDtcbiAgICAgIGtuZWVMWCA9IDAuMDQ7XG4gICAgICBmb290TFggPSAwLjA7XG4gICAgICBoaXBSWCA9IDAuMDtcbiAgICAgIGtuZWVSWCA9IDAuMDQ7XG4gICAgICBmb290UlggPSAwLjA7XG5cbiAgICAgIC8vIFJlbGF4ZWQgYXJtcyBhdCBzaWRlcyB3aXRoIG5hdHVyYWwgc2xpZ2h0IGVsYm93IGJlbmRcbiAgICAgIHNoTFggPSBiICogMC4wMjU7XG4gICAgICBzaExaID0gMC4wOTtcbiAgICAgIGVsTFggPSAtMC4xNTtcbiAgICAgIHNoUlggPSAtYiAqIDAuMDI1O1xuICAgICAgc2hSWiA9IC0wLjA5O1xuICAgICAgZWxSWCA9IC0wLjE1O1xuICAgIH1cblxuICAgIGlmICh0aGlzLnJpZy5oaXBzKSB7XG4gICAgICB0aGlzLnJpZy5oaXBzLnBvc2l0aW9uLnkgKz0gKGhpcHNZIC0gdGhpcy5yaWcuaGlwcy5wb3NpdGlvbi55KSAqIGxlcnA7XG4gICAgfVxuICAgIHNldFJvdCh0aGlzLnJpZy5oaXBzLCBoaXBzUGl0Y2gsIGhpcHNZYXcsIDApO1xuICAgIHNldFJvdCh0aGlzLnJpZy50b3JzbywgdG9yc29QaXRjaCwgdG9yc29ZYXcsIDApO1xuICAgIHNldFJvdCh0aGlzLnJpZy5oZWFkLCBoZWFkUGl0Y2gsIDAsIDApO1xuXG4gICAgc2V0Um90KHRoaXMucmlnLmhpcEwsIGhpcExYLCAwLCAwKTtcbiAgICBzZXRSb3QodGhpcy5yaWcua25lZUwsIGtuZWVMWCwgMCwgMCk7XG4gICAgc2V0Um90KHRoaXMucmlnLmZvb3RMLCBmb290TFgsIDAsIDApO1xuXG4gICAgc2V0Um90KHRoaXMucmlnLmhpcFIsIGhpcFJYLCAwLCAwKTtcbiAgICBzZXRSb3QodGhpcy5yaWcua25lZVIsIGtuZWVSWCwgMCwgMCk7XG4gICAgc2V0Um90KHRoaXMucmlnLmZvb3RSLCBmb290UlgsIDAsIDApO1xuXG4gICAgc2V0Um90KHRoaXMucmlnLnNob3VsZGVyTCwgc2hMWCwgMCwgc2hMWik7XG4gICAgc2V0Um90KHRoaXMucmlnLmVsYm93TCwgZWxMWCwgMCwgMCk7XG4gICAgc2V0Um90KHRoaXMucmlnLnNob3VsZGVyUiwgc2hSWCwgMCwgc2hSWik7XG4gICAgc2V0Um90KHRoaXMucmlnLmVsYm93UiwgZWxSWCwgMCwgMCk7XG5cbiAgICAvLyA9PT09PSBMaXZlbHkgQ2FzY2FkaW5nIFNwcmluZyBQaHlzaWNzIGZvciBWaWJyYW50IE9yYW5nZSBIaWdoIFBvbnl0YWlsID09PT09XG4gICAgbGV0IHlhd0RlbHRhID0gcC5mYWNpbmdZYXcgLSB0aGlzLnByZXZZYXc7XG4gICAgd2hpbGUgKHlhd0RlbHRhID4gTWF0aC5QSSkgeWF3RGVsdGEgLT0gTWF0aC5QSSAqIDI7XG4gICAgd2hpbGUgKHlhd0RlbHRhIDwgLU1hdGguUEkpIHlhd0RlbHRhICs9IE1hdGguUEkgKiAyO1xuICAgIHRoaXMucHJldllhdyA9IHAuZmFjaW5nWWF3O1xuXG4gICAgY29uc3QgcnVuQm91bmNlID1cbiAgICAgIHAuYWN0aW9uID09PSAncnVuJ1xuICAgICAgICA/IE1hdGguc2luKHRoaXMuYW5pbVBoYXNlICogMiAtIDAuNSkgKiAwLjI0ICogc3BlZWRSYXRpb1xuICAgICAgICA6IE1hdGguc2luKHRoaXMuaWRsZVRpbWUgKiAxLjQpICogMC4wNDtcbiAgICBjb25zdCB0cmlja1doaXAgPSBwLmFpclRyaWNrQWN0aXZlID8gMC42NSA6IDA7XG4gICAgY29uc3QgdGFyZ2V0UGl0Y2ggPVxuICAgICAgTWF0aC5taW4oMC45NSwgaFNwZWVkICogMC4wNjUpICtcbiAgICAgIE1hdGgubWF4KC0wLjQ1LCBNYXRoLm1pbigwLjc1LCAtcC52eSAqIDAuMDUpKSArXG4gICAgICBydW5Cb3VuY2UgK1xuICAgICAgdHJpY2tXaGlwO1xuXG4gICAgY29uc3QgdGFyZ2V0U3dheSA9IE1hdGgubWF4KFxuICAgICAgLTAuNzUsXG4gICAgICBNYXRoLm1pbihcbiAgICAgICAgMC43NSxcbiAgICAgICAgLXlhd0RlbHRhICogOS4wICtcbiAgICAgICAgICAocC5hY3Rpb24gPT09ICdydW4nID8gTWF0aC5zaW4odGhpcy5hbmltUGhhc2UgLSAwLjQpICogMC4yNCAqIHNwZWVkUmF0aW8gOiBNYXRoLmNvcyh0aGlzLmlkbGVUaW1lKSAqIDAuMDQpXG4gICAgICApXG4gICAgKTtcblxuICAgIGNvbnN0IHN0aWZmbmVzcyA9IDkyO1xuICAgIGNvbnN0IGRhbXBpbmcgPSA4Ljg7XG4gICAgdGhpcy5wdFBpdGNoVmVsICs9ICgodGFyZ2V0UGl0Y2ggLSB0aGlzLnB0UGl0Y2gpICogc3RpZmZuZXNzIC0gdGhpcy5wdFBpdGNoVmVsICogZGFtcGluZykgKiBkdDtcbiAgICB0aGlzLnB0UGl0Y2ggKz0gdGhpcy5wdFBpdGNoVmVsICogZHQ7XG5cbiAgICB0aGlzLnB0U3dheVZlbCArPSAoKHRhcmdldFN3YXkgLSB0aGlzLnB0U3dheSkgKiBzdGlmZm5lc3MgLSB0aGlzLnB0U3dheVZlbCAqIGRhbXBpbmcpICogZHQ7XG4gICAgdGhpcy5wdFN3YXkgKz0gdGhpcy5wdFN3YXlWZWwgKiBkdDtcblxuICAgIC8vIFNsaWdodCBwaGFzZSBsYWcgZm9yIG1pZCAmIHRpcCBzZWdtZW50cyBzbyBwb255dGFpbCB3YXZlcyBmbHVpZGx5XG4gICAgY29uc3QgbGFnTGVycCA9IE1hdGgubWluKDEsIDExICogZHQpO1xuICAgIHRoaXMucHRNaWRQaXRjaCArPSAodGhpcy5wdFBpdGNoIC0gdGhpcy5wdE1pZFBpdGNoKSAqIGxhZ0xlcnA7XG4gICAgdGhpcy5wdE1pZFN3YXkgKz0gKHRoaXMucHRTd2F5IC0gdGhpcy5wdE1pZFN3YXkpICogbGFnTGVycDtcblxuICAgIGlmICh0aGlzLnJpZy5wdEJhc2UpIHtcbiAgICAgIHRoaXMucmlnLnB0QmFzZS5yb3RhdGlvbi54ID0gdGhpcy5wdFBpdGNoICogMC41ODtcbiAgICAgIHRoaXMucmlnLnB0QmFzZS5yb3RhdGlvbi56ID0gdGhpcy5wdFN3YXkgKiAwLjYwO1xuICAgIH1cbiAgICBpZiAodGhpcy5yaWcucHRNaWQpIHtcbiAgICAgIHRoaXMucmlnLnB0TWlkLnJvdGF0aW9uLnggPSB0aGlzLnB0TWlkUGl0Y2ggKiAwLjUyO1xuICAgICAgdGhpcy5yaWcucHRNaWQucm90YXRpb24ueiA9IHRoaXMucHRNaWRTd2F5ICogMC41ODtcbiAgICB9XG4gICAgaWYgKHRoaXMucmlnLnB0VGlwKSB7XG4gICAgICB0aGlzLnJpZy5wdFRpcC5yb3RhdGlvbi54ID0gdGhpcy5wdE1pZFBpdGNoICogMC40NjtcbiAgICAgIHRoaXMucmlnLnB0VGlwLnJvdGF0aW9uLnogPSB0aGlzLnB0TWlkU3dheSAqIDAuNTI7XG4gICAgfVxuXG4gICAgLy8gPT09PT0gRHJvcCBTaGFkb3cgJiBMYW5kaW5nIFByZWRpY3Rpb24gUmluZyA9PT09PVxuICAgIGlmIChwLmdyb3VuZEJlbG93WSAhPT0gbnVsbCkge1xuICAgICAgY29uc3QgaGVpZ2h0QWJvdmUgPSBNYXRoLm1heCgwLCBwLnkgLSBwLmdyb3VuZEJlbG93WSk7XG4gICAgICB0aGlzLmRyb3BTaGFkb3cudmlzaWJsZSA9IHRydWU7XG4gICAgICB0aGlzLmRyb3BTaGFkb3cucG9zaXRpb24uc2V0KHAueCwgcC5ncm91bmRCZWxvd1kgKyAwLjAzLCBwLnopO1xuICAgICAgY29uc3Qgc1NjYWxlID0gTWF0aC5tYXgoMC40MiwgMS4wIC0gaGVpZ2h0QWJvdmUgKiAwLjA1NSk7XG4gICAgICB0aGlzLmRyb3BTaGFkb3cuc2NhbGUuc2V0KHNTY2FsZSwgMSwgc1NjYWxlKTtcbiAgICAgIHRoaXMuc2hhZG93TWF0LnVuaWZvcm1zLnVPcGFjaXR5LnZhbHVlID0gTWF0aC5tYXgoMC4xNCwgMC41NCAtIGhlaWdodEFib3ZlICogMC4wMzUpO1xuXG4gICAgICBpZiAoIXAuZ3JvdW5kZWQgJiYgaGVpZ2h0QWJvdmUgPiAwLjE1KSB7XG4gICAgICAgIHRoaXMubGFuZGluZ1JpbmcudmlzaWJsZSA9IHRydWU7XG4gICAgICAgIHRoaXMubGFuZGluZ1JpbmcucG9zaXRpb24uc2V0KHAueCwgcC5ncm91bmRCZWxvd1kgKyAwLjA0NSwgcC56KTtcbiAgICAgICAgY29uc3QgclNjYWxlID0gMC44NSArIE1hdGgubWluKDEuMTUsIGhlaWdodEFib3ZlICogMC4xMik7XG4gICAgICAgIHRoaXMubGFuZGluZ1Jpbmcuc2NhbGUuc2V0KHJTY2FsZSwgMSwgclNjYWxlKTtcbiAgICAgICAgdGhpcy5sYW5kaW5nUmluZ01hdC5jb2xvci5zZXRIZXgocC5haXJUcmlja1BlbmRpbmdMYW5kaW5nID8gMHhmZmQ3MDAgOiAweDAwZjBjOCk7XG4gICAgICAgIHRoaXMubGFuZGluZ1JpbmdNYXQub3BhY2l0eSA9IE1hdGgubWluKDAuOSwgMC4zNSArIGhlaWdodEFib3ZlICogMC4wOCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmxhbmRpbmdSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5kcm9wU2hhZG93LnZpc2libGUgPSBmYWxzZTtcbiAgICAgIHRoaXMubGFuZGluZ1JpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHsgQ291cnNlRGF0YSwgUGxheWVyU3RhdGUgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgRmxvb3JPY2NsdWRlciB9IGZyb20gJy4vd29ybGQnO1xuXG4vKipcbiAqIFJheS9zZWdtZW50IHZzIEFBQkIgaW50ZXJzZWN0aW9uIHRlc3QuXG4gKiBSZXR1cm5zIHNtYWxsZXN0IHQgaW4gWzAsIDFdIHdoZXJlIHNlZ21lbnQgUDAgLT4gUDEgZW50ZXJzIHRoZSBib3gsIG9yIG51bGwgaWYgbm8gaGl0LlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2VnbWVudEludGVyc2VjdHNBQUJCKFxuICBwMHg6IG51bWJlcixcbiAgcDB5OiBudW1iZXIsXG4gIHAwejogbnVtYmVyLFxuICBwMXg6IG51bWJlcixcbiAgcDF5OiBudW1iZXIsXG4gIHAxejogbnVtYmVyLFxuICBtaW5YOiBudW1iZXIsXG4gIG1pblk6IG51bWJlcixcbiAgbWluWjogbnVtYmVyLFxuICBtYXhYOiBudW1iZXIsXG4gIG1heFk6IG51bWJlcixcbiAgbWF4WjogbnVtYmVyXG4pOiBudW1iZXIgfCBudWxsIHtcbiAgY29uc3QgZHggPSBwMXggLSBwMHg7XG4gIGNvbnN0IGR5ID0gcDF5IC0gcDB5O1xuICBjb25zdCBkeiA9IHAxeiAtIHAwejtcblxuICBsZXQgdE1pbiA9IDA7XG4gIGxldCB0TWF4ID0gMTtcblxuICBpZiAoTWF0aC5hYnMoZHgpIDwgMWUtNikge1xuICAgIGlmIChwMHggPCBtaW5YIHx8IHAweCA+IG1heFgpIHJldHVybiBudWxsO1xuICB9IGVsc2Uge1xuICAgIGNvbnN0IGludkQgPSAxIC8gZHg7XG4gICAgbGV0IHQxID0gKG1pblggLSBwMHgpICogaW52RDtcbiAgICBsZXQgdDIgPSAobWF4WCAtIHAweCkgKiBpbnZEO1xuICAgIGlmICh0MSA+IHQyKSBbdDEsIHQyXSA9IFt0MiwgdDFdO1xuICAgIHRNaW4gPSBNYXRoLm1heCh0TWluLCB0MSk7XG4gICAgdE1heCA9IE1hdGgubWluKHRNYXgsIHQyKTtcbiAgICBpZiAodE1pbiA+IHRNYXgpIHJldHVybiBudWxsO1xuICB9XG5cbiAgaWYgKE1hdGguYWJzKGR5KSA8IDFlLTYpIHtcbiAgICBpZiAocDB5IDwgbWluWSB8fCBwMHkgPiBtYXhZKSByZXR1cm4gbnVsbDtcbiAgfSBlbHNlIHtcbiAgICBjb25zdCBpbnZEID0gMSAvIGR5O1xuICAgIGxldCB0MSA9IChtaW5ZIC0gcDB5KSAqIGludkQ7XG4gICAgbGV0IHQyID0gKG1heFkgLSBwMHkpICogaW52RDtcbiAgICBpZiAodDEgPiB0MikgW3QxLCB0Ml0gPSBbdDIsIHQxXTtcbiAgICB0TWluID0gTWF0aC5tYXgodE1pbiwgdDEpO1xuICAgIHRNYXggPSBNYXRoLm1pbih0TWF4LCB0Mik7XG4gICAgaWYgKHRNaW4gPiB0TWF4KSByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIGlmIChNYXRoLmFicyhkeikgPCAxZS02KSB7XG4gICAgaWYgKHAweiA8IG1pblogfHwgcDB6ID4gbWF4WikgcmV0dXJuIG51bGw7XG4gIH0gZWxzZSB7XG4gICAgY29uc3QgaW52RCA9IDEgLyBkejtcbiAgICBsZXQgdDEgPSAobWluWiAtIHAweikgKiBpbnZEO1xuICAgIGxldCB0MiA9IChtYXhaIC0gcDB6KSAqIGludkQ7XG4gICAgaWYgKHQxID4gdDIpIFt0MSwgdDJdID0gW3QyLCB0MV07XG4gICAgdE1pbiA9IE1hdGgubWF4KHRNaW4sIHQxKTtcbiAgICB0TWF4ID0gTWF0aC5taW4odE1heCwgdDIpO1xuICAgIGlmICh0TWluID4gdE1heCkgcmV0dXJuIG51bGw7XG4gIH1cblxuICByZXR1cm4gdE1pbiA+PSAwICYmIHRNaW4gPD0gMSA/IHRNaW4gOiBudWxsO1xufVxuXG5leHBvcnQgY2xhc3MgUGFya291ckNhbWVyYSB7XG4gIC8qKiBBbHdheXMgMCAoLVogZm9yd2FyZCkgZHVyaW5nIHN0cmFpZ2h0LWxpbmUgNS1sYXllciBnYW1lcGxheSEgKi9cbiAgcHVibGljIHlhdyA9IDA7XG4gIHByaXZhdGUgY3VycmVudFBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDExLjIsIDguNik7XG4gIHByaXZhdGUgY3VycmVudExvb2sgPSBuZXcgVEhSRUUuVmVjdG9yMygwLCAxMi4yLCAtMTQuMCk7XG4gIHByaXZhdGUgcm9sbCA9IDA7XG4gIHByaXZhdGUgZ29hbE9yYml0QW5nbGUgPSAwO1xuICBwcml2YXRlIHNhZmVEaXN0RmFjdG9yID0gMS4wO1xuXG4gIGNvbnN0cnVjdG9yKHByaXZhdGUgY2FtZXJhOiBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYSkge31cblxuICBzbmFwVG9QbGF5ZXIocDogUGxheWVyU3RhdGUpOiB2b2lkIHtcbiAgICB0aGlzLnlhdyA9IDA7XG4gICAgdGhpcy5yb2xsID0gMDtcbiAgICB0aGlzLmdvYWxPcmJpdEFuZ2xlID0gMDtcbiAgICB0aGlzLnNhZmVEaXN0RmFjdG9yID0gMS4wO1xuICAgIGNvbnN0IGlzUG9ydHJhaXQgPSB0aGlzLmNhbWVyYS5hc3BlY3QgPCAwLjg1O1xuICAgIGNvbnN0IGRpc3QgPSBpc1BvcnRyYWl0ID8gOS42IDogOC40O1xuICAgIGNvbnN0IGhlaWdodCA9IGlzUG9ydHJhaXQgPyAzLjggOiAzLjI7XG4gICAgdGhpcy5jdXJyZW50UG9zLnNldChwLnggKiAwLjkyLCBwLnkgKyBoZWlnaHQsIHAueiArIGRpc3QpO1xuICAgIHRoaXMuY3VycmVudExvb2suc2V0KFxuICAgICAgcC54ICogMC44OCxcbiAgICAgIHAueSArIChwLmN1cnJlbnRTZWN0aW9uIDw9IDIgPyA0LjIgOiAyLjYpLFxuICAgICAgcC56IC0gMTIuMFxuICAgICk7XG4gICAgdGhpcy5jYW1lcmEucG9zaXRpb24uY29weSh0aGlzLmN1cnJlbnRQb3MpO1xuICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLmN1cnJlbnRMb29rKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBQdWxsIGNhbWVyYSBzbGlnaHRseSBmb3J3YXJkIG9ubHkgZm9yIHNvbGlkIHRhbGwgd2FsbHM7IGZsb29yIHNsYWJzIGJldHdlZW4gY2FtZXJhICYgcGxheWVyXG4gICAqIGFyZSBzbW9vdGhseSBmYWRlZCB0cmFuc3BhcmVudCBieSB1cGRhdGVGbG9vck9jY2x1c2lvbigpLlxuICAgKi9cbiAgcHJpdmF0ZSBjb21wdXRlV2FsbENvbGxpc2lvbkZhY3RvcihcbiAgICBwaXZvdFg6IG51bWJlcixcbiAgICBwaXZvdFk6IG51bWJlcixcbiAgICBwaXZvdFo6IG51bWJlcixcbiAgICBjYW1YOiBudW1iZXIsXG4gICAgY2FtWTogbnVtYmVyLFxuICAgIGNhbVo6IG51bWJlcixcbiAgICBjb3Vyc2U6IENvdXJzZURhdGFcbiAgKTogbnVtYmVyIHtcbiAgICBsZXQgYmVzdFQgPSAxLjA7XG4gICAgY29uc3QgcGFkID0gMC40NTtcblxuICAgIGZvciAoY29uc3Qgd2FsbCBvZiBjb3Vyc2Uud2FsbFBhbmVscykge1xuICAgICAgY29uc3QgbWluWCA9IHdhbGwuY3ggLSB3YWxsLncgKiAwLjUgLSBwYWQ7XG4gICAgICBjb25zdCBtYXhYID0gd2FsbC5jeCArIHdhbGwudyAqIDAuNSArIHBhZDtcbiAgICAgIGNvbnN0IG1pblkgPSB3YWxsLmN5IC0gd2FsbC5oICogMC41IC0gcGFkO1xuICAgICAgY29uc3QgbWF4WSA9IHdhbGwuY3kgKyB3YWxsLmggKiAwLjUgKyBwYWQ7XG4gICAgICBjb25zdCBtaW5aID0gd2FsbC5jeiAtIHdhbGwuZCAqIDAuNSAtIHBhZDtcbiAgICAgIGNvbnN0IG1heFogPSB3YWxsLmN6ICsgd2FsbC5kICogMC41ICsgcGFkO1xuXG4gICAgICBjb25zdCBoaXQgPSBzZWdtZW50SW50ZXJzZWN0c0FBQkIoXG4gICAgICAgIHBpdm90WCxcbiAgICAgICAgcGl2b3RZLFxuICAgICAgICBwaXZvdFosXG4gICAgICAgIGNhbVgsXG4gICAgICAgIGNhbVksXG4gICAgICAgIGNhbVosXG4gICAgICAgIG1pblgsXG4gICAgICAgIG1pblksXG4gICAgICAgIG1pblosXG4gICAgICAgIG1heFgsXG4gICAgICAgIG1heFksXG4gICAgICAgIG1heFpcbiAgICAgICk7XG4gICAgICBpZiAoaGl0ICE9PSBudWxsICYmIGhpdCA+IDAuMDQgJiYgaGl0IDwgYmVzdFQpIHtcbiAgICAgICAgYmVzdFQgPSBoaXQ7XG4gICAgICB9XG4gICAgfVxuXG4gICAgcmV0dXJuIE1hdGgubWF4KDAuNDIsIGJlc3RUIDwgMS4wID8gYmVzdFQgLSAwLjEgOiAxLjApO1xuICB9XG5cbiAgLyoqXG4gICAqIFNtb290aGx5IGZhZGUgYW55IGZsb29yIGRlY2ssIHJhbXAsIGxlZGdlLCBvciB3YWxsIHBhbmVsIHRoYXQgc2l0cyBiZXR3ZWVuIHRoZSBjYW1lcmEgYW5kIEtvaGFrdVxuICAgKiBzbyB0aGUgcGxheWVyJ3Mgc2lnaHRsaW5lIGlzIG5ldmVyIGJsb2NrZWQgYWNyb3NzIHRoZSA1IGxheWVycyBvciBmbG9hdGluZyBcdTI1MTcvXHUyNTFCL1x1MjUwMiB3YWxscyFcbiAgICovXG4gIHVwZGF0ZUZsb29yT2NjbHVzaW9uKFxuICAgIHA6IFBsYXllclN0YXRlLFxuICAgIG9jY2x1ZGVyczogRmxvb3JPY2NsdWRlcltdLFxuICAgIGR0OiBudW1iZXJcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgY2FtWCA9IHRoaXMuY2FtZXJhLnBvc2l0aW9uLng7XG4gICAgY29uc3QgY2FtWSA9IHRoaXMuY2FtZXJhLnBvc2l0aW9uLnk7XG4gICAgY29uc3QgY2FtWiA9IHRoaXMuY2FtZXJhLnBvc2l0aW9uLno7XG4gICAgY29uc3QgdGFyZ2V0WCA9IHAueDtcbiAgICBjb25zdCB0YXJnZXRZID0gcC55ICsgMS4xNTtcbiAgICBjb25zdCB0YXJnZXRaID0gcC56O1xuXG4gICAgY29uc3QgZmFkZUxlcnAgPSBNYXRoLm1pbigxLCAxNC4wICogZHQpO1xuICAgIGNvbnN0IHBhZCA9IDAuNTg7XG5cbiAgICBmb3IgKGNvbnN0IG9jYyBvZiBvY2NsdWRlcnMpIHtcbiAgICAgIGlmIChvY2Muc2xpZGVSZWYpIHtcbiAgICAgICAgb2NjLm1pblggPSBvY2Muc2xpZGVSZWYuY3VycmVudFggLSBvY2Muc2xpZGVSZWYudyAqIDAuNTtcbiAgICAgICAgb2NjLm1heFggPSBvY2Muc2xpZGVSZWYuY3VycmVudFggKyBvY2Muc2xpZGVSZWYudyAqIDAuNTtcbiAgICAgICAgb2NjLm1pblogPSBvY2Muc2xpZGVSZWYuY3VycmVudFogLSBvY2Muc2xpZGVSZWYuZCAqIDAuNTtcbiAgICAgICAgb2NjLm1heFogPSBvY2Muc2xpZGVSZWYuY3VycmVudFogKyBvY2Muc2xpZGVSZWYuZCAqIDAuNTtcbiAgICAgIH1cblxuICAgICAgLy8gTmV2ZXIgZmFkZSB0aGUgZmxvb3IgS29oYWt1IGlzIHN0YW5kaW5nIGRpcmVjdGx5IG9uIHdoZW4gY2FtZXJhIGlzIGFib3ZlIGl0ICh3YWxscyBhbHdheXMgZmFkZSB3aGVuIGJsb2NraW5nISlcbiAgICAgIGNvbnN0IHN0YW5kaW5nT25UaGlzRmxvb3IgPVxuICAgICAgICAhb2NjLmlzV2FsbCAmJlxuICAgICAgICBwLmdyb3VuZGVkICYmXG4gICAgICAgIE1hdGguYWJzKHAueSAtIG9jYy5tYXhZKSA8IDAuNDUgJiZcbiAgICAgICAgY2FtWSA+PSBvY2MubWF4WSAtIDAuMTU7XG5cbiAgICAgIGxldCBvY2NsdWRlZCA9IGZhbHNlO1xuICAgICAgaWYgKCFzdGFuZGluZ09uVGhpc0Zsb29yKSB7XG4gICAgICAgIGNvbnN0IGhpdCA9IHNlZ21lbnRJbnRlcnNlY3RzQUFCQihcbiAgICAgICAgICBjYW1YLFxuICAgICAgICAgIGNhbVksXG4gICAgICAgICAgY2FtWixcbiAgICAgICAgICB0YXJnZXRYLFxuICAgICAgICAgIHRhcmdldFksXG4gICAgICAgICAgdGFyZ2V0WixcbiAgICAgICAgICBvY2MubWluWCAtIHBhZCxcbiAgICAgICAgICBvY2MubWluWSAtIDAuMyxcbiAgICAgICAgICBvY2MubWluWiAtIHBhZCxcbiAgICAgICAgICBvY2MubWF4WCArIHBhZCxcbiAgICAgICAgICBvY2MubWF4WSArIDAuMjUsXG4gICAgICAgICAgb2NjLm1heFogKyBwYWRcbiAgICAgICAgKTtcbiAgICAgICAgaWYgKGhpdCAhPT0gbnVsbCAmJiBoaXQgPj0gMC4wICYmIGhpdCA8IDAuOTcpIHtcbiAgICAgICAgICBvY2NsdWRlZCA9IHRydWU7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgY29uc3QgdGFyZ2V0T3BhY2l0eSA9IG9jY2x1ZGVkID8gKG9jYy5pc1dhbGwgPyAwLjE4IDogMC4yKSA6IDEuMDtcbiAgICAgIGlmIChNYXRoLmFicyhvY2MuY3VycmVudE9wYWNpdHkgLSB0YXJnZXRPcGFjaXR5KSA+IDAuMDA1KSB7XG4gICAgICAgIG9jYy5jdXJyZW50T3BhY2l0eSArPSAodGFyZ2V0T3BhY2l0eSAtIG9jYy5jdXJyZW50T3BhY2l0eSkgKiBmYWRlTGVycDtcbiAgICAgICAgaWYgKE1hdGguYWJzKG9jYy5jdXJyZW50T3BhY2l0eSAtIHRhcmdldE9wYWNpdHkpIDwgMC4wMSkge1xuICAgICAgICAgIG9jYy5jdXJyZW50T3BhY2l0eSA9IHRhcmdldE9wYWNpdHk7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3Qgd3JpdGVEZXB0aCA9IG9jYy5jdXJyZW50T3BhY2l0eSA+IDAuODU7XG4gICAgICAgIGZvciAoY29uc3QgbWF0IG9mIG9jYy5tYXRlcmlhbHMpIHtcbiAgICAgICAgICBtYXQub3BhY2l0eSA9IG9jYy5jdXJyZW50T3BhY2l0eTtcbiAgICAgICAgICBtYXQuZGVwdGhXcml0ZSA9IHdyaXRlRGVwdGg7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICB1cGRhdGUocDogUGxheWVyU3RhdGUsIGNvdXJzZTogQ291cnNlRGF0YSwgZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmIChwLmdvYWxUaWVyICE9PSBudWxsKSB7XG4gICAgICB0aGlzLmdvYWxPcmJpdEFuZ2xlICs9IGR0ICogMC40ODtcbiAgICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5QSSArIE1hdGguc2luKHRoaXMuZ29hbE9yYml0QW5nbGUpICogMC40MjtcbiAgICAgIGNvbnN0IGRpc3QgPSA0LjQ7XG4gICAgICBjb25zdCBkZXNpcmVkUG9zID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgIHAueCArIE1hdGguc2luKGFuZ2xlKSAqIGRpc3QsXG4gICAgICAgIHAueSArIDIuMCxcbiAgICAgICAgcC56ICsgTWF0aC5jb3MoYW5nbGUpICogZGlzdFxuICAgICAgKTtcbiAgICAgIGNvbnN0IGRlc2lyZWRMb29rID0gbmV3IFRIUkVFLlZlY3RvcjMocC54LCBwLnkgKyAxLjI1LCBwLnopO1xuICAgICAgY29uc3QgayA9IE1hdGgubWluKDEsIDUuNSAqIGR0KTtcbiAgICAgIHRoaXMuY3VycmVudFBvcy5sZXJwKGRlc2lyZWRQb3MsIGspO1xuICAgICAgdGhpcy5jdXJyZW50TG9vay5sZXJwKGRlc2lyZWRMb29rLCBrKTtcbiAgICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLmNvcHkodGhpcy5jdXJyZW50UG9zKTtcbiAgICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLmN1cnJlbnRMb29rKTtcbiAgICAgIHRoaXMuY2FtZXJhLmZvdiArPSAoNTYgLSB0aGlzLmNhbWVyYS5mb3YpICogTWF0aC5taW4oMSwgNSAqIGR0KTtcbiAgICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBTdHJhaWdodC1saW5lIGNvdXJzZTogY2FtZXJhIEFMV0FZUyBmYWNlcyBmb3J3YXJkICgtWiwgeWF3ID0gMCkhXG4gICAgdGhpcy55YXcgPSAwO1xuXG4gICAgY29uc3QgaXNQb3J0cmFpdCA9IHRoaXMuY2FtZXJhLmFzcGVjdCA8IDAuODU7XG4gICAgY29uc3QgaHIgPSBjb3Vyc2UuaGVhcnRSaW5nO1xuICAgIGNvbnN0IGRpc3RUb0hlYXJ0ID0gcC56IC0gaHIuejsgLy8gcG9zaXRpdmUgd2hpbGUgYXBwcm9hY2hpbmcgaGVhcnQgcmluZ1xuICAgIGNvbnN0IGlzU2t5SGlnaCA9IHAueSA+IDM2LjU7XG4gICAgY29uc3QgYXBwcm9hY2hpbmdIZWFydCA9IGRpc3RUb0hlYXJ0ID4gLTYgJiYgZGlzdFRvSGVhcnQgPCAxMzUgJiYgcC55ID49IDMxLjA7XG5cbiAgICAvLyBQdWxsIGJhY2sgc2xpZ2h0bHkgZHVyaW5nIGhpZ2ggc2t5LXJvdXRlIGxlYXBzIHNvIHVwY29taW5nIHNreSBwYWRzICYgSGVhcnQgUmluZyBzdGF5IGNsZWFybHkgZnJhbWVkIVxuICAgIGNvbnN0IHNreUJhY2tCb29zdCA9IGlzU2t5SGlnaCA/IE1hdGgubWluKDMuMiwgKHAueSAtIDM2LjUpICogMC4xNCkgOiAwO1xuICAgIGNvbnN0IGJhc2VEaXN0ID0gKGlzUG9ydHJhaXQgPyAxMC4yIDogOC44KSArIChwLnNsaWRpbmcgPyAwLjM1IDogMCkgKyBza3lCYWNrQm9vc3Q7XG4gICAgY29uc3QgYmFzZUhlaWdodCA9IChpc1BvcnRyYWl0ID8gNC4wIDogMy4zNSkgLSAocC5zbGlkaW5nID8gMC4zIDogMCkgKyAoaXNTa3lIaWdoID8gMC42NSA6IDApO1xuXG4gICAgLy8gQmxvY2tpbmcgd2FsbHMgc21vb3RobHkgdHVybiBzZW1pLXRyYW5zcGFyZW50IGluIHVwZGF0ZUZsb29yT2NjbHVzaW9uKCksIGtlZXBpbmcgY2FtZXJhIHJvY2stc3RlYWR5IVxuICAgIHRoaXMuc2FmZURpc3RGYWN0b3IgPSAxLjA7XG4gICAgY29uc3QgZGVzaXJlZFBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKFxuICAgICAgcC54ICogMC45MixcbiAgICAgIHAueSArIGJhc2VIZWlnaHQsXG4gICAgICBwLnogKyBiYXNlRGlzdFxuICAgICk7XG5cbiAgICAvLyBTbGlnaHQgdXB3YXJkIGxvb2sgYmlhcyBvbiBsb3dlciBmbG9vcnMgc28gYWxsIDUgbGF5ZXJzICYgZmxvYXRpbmcgd2FsbHMgYWhlYWQgcmVtYWluIGNsZWFybHkgdmlzaWJsZSFcbiAgICBjb25zdCBsb29rVXBCaWFzID1cbiAgICAgIHAuY3VycmVudFNlY3Rpb24gPT09IDFcbiAgICAgICAgPyA0LjBcbiAgICAgICAgOiBwLmN1cnJlbnRTZWN0aW9uID09PSAyXG4gICAgICAgICAgPyAzLjNcbiAgICAgICAgICA6IHAuY3VycmVudFNlY3Rpb24gPT09IDNcbiAgICAgICAgICAgID8gMi43XG4gICAgICAgICAgICA6IHAuY3VycmVudFNlY3Rpb24gPT09IDRcbiAgICAgICAgICAgICAgPyAyLjJcbiAgICAgICAgICAgICAgOiAyLjM7XG4gICAgY29uc3QgY2xpbWJCb29zdCA9IE1hdGgubWF4KC0xLjIsIE1hdGgubWluKDIuMiwgcC52eSAqIDAuMDgpKTtcbiAgICBsZXQgbG9va1ggPSBwLnggKiAwLjg4O1xuICAgIGxldCBsb29rWSA9IHAueSArIChwLnNsaWRpbmcgPyAxLjUgOiBsb29rVXBCaWFzKSArIGNsaW1iQm9vc3Q7XG4gICAgbGV0IGxvb2taID0gcC56IC0gMTQuMDtcblxuICAgIC8vIEZyYW1lIHRoZSBHaWFudCBHbG93aW5nIEhlYXJ0IFJpbmcgYWhlYWQgd2hlbiBydW5uaW5nIG9uIDVGIG9yIGZseWluZyBhbG9uZyB0aGUgZmluYWwgc2t5IHN0YWlyY2FzZSFcbiAgICBpZiAoYXBwcm9hY2hpbmdIZWFydCkge1xuICAgICAgY29uc3QgaGVhcnRCbGVuZCA9XG4gICAgICAgIGRpc3RUb0hlYXJ0ID4gMCAmJiBkaXN0VG9IZWFydCA8IDY1ICYmIHAueSA+IDQxLjBcbiAgICAgICAgICA/IDAuNTggLy8gU3Ryb25nIGZyYW1pbmcgZHVyaW5nIHRoZSBmaW5hbCBza3ktcGFkIGxhdW5jaCAmIGRpdmUgaW50byB0aGUgSGVhcnQgUmluZ1xuICAgICAgICAgIDogZGlzdFRvSGVhcnQgPiAwICYmIGRpc3RUb0hlYXJ0IDwgMTIwXG4gICAgICAgICAgICA/IDAuMjggLy8gQ2xlYXIgcHJldmlldyBvZiB0aGUgZ2xvd2luZyBIZWFydCBSaW5nIGZyb20gNUYgJiBlYXJsaWVyIHNreSBwYWRzXG4gICAgICAgICAgICA6IDAuMDtcbiAgICAgIGlmIChoZWFydEJsZW5kID4gMCkge1xuICAgICAgICBsb29rWCA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKGxvb2tYLCBoci54LCBoZWFydEJsZW5kICogMC41KTtcbiAgICAgICAgbG9va1kgPSBUSFJFRS5NYXRoVXRpbHMubGVycChsb29rWSwgaHIueSAtIDEuNSwgaGVhcnRCbGVuZCk7XG4gICAgICAgIGxvb2taID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAobG9va1osIE1hdGgubWluKHAueiAtIDE0LjAsIGhyLnopLCBoZWFydEJsZW5kICogMC40NSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgZGVzaXJlZExvb2sgPSBuZXcgVEhSRUUuVmVjdG9yMyhsb29rWCwgbG9va1ksIGxvb2taKTtcblxuICAgIGNvbnN0IHBvc0xlcnAgPSBNYXRoLm1pbigxLCAxNC4wICogZHQpO1xuICAgIGNvbnN0IGxvb2tMZXJwID0gTWF0aC5taW4oMSwgMTUuMCAqIGR0KTtcbiAgICB0aGlzLmN1cnJlbnRQb3MubGVycChkZXNpcmVkUG9zLCBwb3NMZXJwKTtcbiAgICB0aGlzLmN1cnJlbnRMb29rLmxlcnAoZGVzaXJlZExvb2ssIGxvb2tMZXJwKTtcblxuICAgIHRoaXMuY2FtZXJhLnBvc2l0aW9uLmNvcHkodGhpcy5jdXJyZW50UG9zKTtcbiAgICB0aGlzLmNhbWVyYS5sb29rQXQodGhpcy5jdXJyZW50TG9vayk7XG5cbiAgICBjb25zdCB0YXJnZXRSb2xsID0gcC53YWxsUnVubmluZyA/IC1wLndhbGxTaWRlICogMC4wOCA6IDA7XG4gICAgdGhpcy5yb2xsICs9ICh0YXJnZXRSb2xsIC0gdGhpcy5yb2xsKSAqIE1hdGgubWluKDEsIDggKiBkdCk7XG4gICAgaWYgKE1hdGguYWJzKHRoaXMucm9sbCkgPiAwLjAwMSkge1xuICAgICAgdGhpcy5jYW1lcmEucm90YXRlWih0aGlzLnJvbGwpO1xuICAgIH1cblxuICAgIGNvbnN0IGhTcGVlZCA9IE1hdGguaHlwb3QocC52eCwgcC52eik7XG4gICAgY29uc3QgYmFzZUZvdiA9IGlzUG9ydHJhaXQgPyA3MyA6IDY3O1xuICAgIGNvbnN0IHNreUZvdiA9IGlzU2t5SGlnaCA/IE1hdGgubWluKDYuMCwgKHAueSAtIDM2LjUpICogMC4yNCkgOiAwO1xuICAgIGNvbnN0IHRhcmdldEZvdiA9XG4gICAgICBiYXNlRm92ICtcbiAgICAgIHNreUZvdiArXG4gICAgICAocC5ib29zdFRpbWVyID4gMCA/IDcuNSA6IHAud2FsbFJ1bm5pbmcgPyA0LjUgOiBwLnNsaWRpbmcgPyA0LjAgOiBoU3BlZWQgPiAxNCA/IDMuNSA6IDApO1xuICAgIGlmIChNYXRoLmFicyh0YXJnZXRGb3YgLSB0aGlzLmNhbWVyYS5mb3YpID4gMC4wNSkge1xuICAgICAgdGhpcy5jYW1lcmEuZm92ICs9ICh0YXJnZXRGb3YgLSB0aGlzLmNhbWVyYS5mb3YpICogTWF0aC5taW4oMSwgNiAqIGR0KTtcbiAgICAgIHRoaXMuY2FtZXJhLnVwZGF0ZVByb2plY3Rpb25NYXRyaXgoKTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSB7IENvdXJzZURhdGEgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBGbG9vck9jY2x1ZGVyIHtcbiAgaWQ6IHN0cmluZztcbiAgc2VjdGlvbjogbnVtYmVyO1xuICBtaW5YOiBudW1iZXI7XG4gIG1heFg6IG51bWJlcjtcbiAgbWluWTogbnVtYmVyO1xuICBtYXhZOiBudW1iZXI7XG4gIG1pblo6IG51bWJlcjtcbiAgbWF4WjogbnVtYmVyO1xuICBtYXRlcmlhbHM6IFRIUkVFLk1hdGVyaWFsW107XG4gIGN1cnJlbnRPcGFjaXR5OiBudW1iZXI7XG4gIC8qKiBUcnVlIGZvciB2ZXJ0aWNhbCB3YWxsIHBhbmVscyBzbyBjYW1lcmEgb2NjbHVzaW9uIGFsd2F5cyBmYWRlcyB0aGVtIHdoZW4gYmxvY2tpbmcgS29oYWt1ICovXG4gIGlzV2FsbD86IGJvb2xlYW47XG4gIC8qKiBPcHRpb25hbCBkeW5hbWljIHVwZGF0ZSBmb3IgWC9aIHNsaWRpbmcgcGxhdGZvcm1zICovXG4gIHNsaWRlUmVmPzogeyBjdXJyZW50WDogbnVtYmVyOyBjdXJyZW50WjogbnVtYmVyOyB3OiBudW1iZXI7IGQ6IG51bWJlciB9O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIFdvcmxkUmVmcyB7XG4gIG9jZWFuVW5pZm9ybXM6IHsgdVRpbWU6IHsgdmFsdWU6IG51bWJlciB9IH07XG4gIGNsb3Vkc0dyb3VwOiBUSFJFRS5Hcm91cDtcbiAgYXJyb3dzR3JvdXA6IFRIUkVFLkdyb3VwO1xuICBjaGVja3BvaW50UmluZ3M6IE1hcDxudW1iZXIsIFRIUkVFLk1lc2g+O1xuICBsaWZ0TWVzaGVzOiBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD47XG4gIHNwaW5uaW5nQmFyTWVzaGVzOiBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD47XG4gIHBlbmR1bHVtTWVzaGVzOiBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD47XG4gIHJvdFBsYXRNZXNoZXM6IE1hcDxzdHJpbmcsIFRIUkVFLkdyb3VwPjtcbiAgc2xpZGluZ1BsYXRNZXNoZXM6IE1hcDxzdHJpbmcsIFRIUkVFLkdyb3VwPjtcbiAgcm90RGlzY01lc2hlczogTWFwPHN0cmluZywgVEhSRUUuR3JvdXA+O1xuICBidW1wZXJNZXNoZXM6IE1hcDxzdHJpbmcsIFRIUkVFLkdyb3VwPjtcbiAgZmxvb3JPY2NsdWRlcnM6IEZsb29yT2NjbHVkZXJbXTtcbiAganVtcFBhZFJpbmdzOiBUSFJFRS5NZXNoW107XG4gIGdvYWxCZWFjb25zOiBUSFJFRS5NZXNoW107XG4gIHRleHR1cmVzOiBUSFJFRS5UZXh0dXJlW107XG4gIHVwZGF0ZVNreUVmZmVjdHM6ICh3b3JsZFRpbWU6IG51bWJlciwgZHQ6IG51bWJlciwgaGVhcnRDbGVhcmVkOiBib29sZWFuKSA9PiB2b2lkO1xuICB0cmlnZ2VySGVhcnRDZWxlYnJhdGlvbjogKHg6IG51bWJlciwgeTogbnVtYmVyLCB6OiBudW1iZXIpID0+IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZVJvdW5kZWRTbGFiR2VvbWV0cnkoXG4gIHc6IG51bWJlcixcbiAgaDogbnVtYmVyLFxuICBkOiBudW1iZXIsXG4gIGNvcm5lclJhZGl1cyA9IDEuMlxuKTogVEhSRUUuQnVmZmVyR2VvbWV0cnkge1xuICBjb25zdCByID0gTWF0aC5taW4oY29ybmVyUmFkaXVzLCB3ICogMC40MiwgZCAqIDAuNDIpO1xuICBjb25zdCBodyA9IHcgKiAwLjU7XG4gIGNvbnN0IGhkID0gZCAqIDAuNTtcbiAgY29uc3Qgc2hhcGUgPSBuZXcgVEhSRUUuU2hhcGUoKTtcbiAgc2hhcGUubW92ZVRvKC1odyArIHIsIC1oZCk7XG4gIHNoYXBlLmxpbmVUbyhodyAtIHIsIC1oZCk7XG4gIHNoYXBlLnF1YWRyYXRpY0N1cnZlVG8oaHcsIC1oZCwgaHcsIC1oZCArIHIpO1xuICBzaGFwZS5saW5lVG8oaHcsIGhkIC0gcik7XG4gIHNoYXBlLnF1YWRyYXRpY0N1cnZlVG8oaHcsIGhkLCBodyAtIHIsIGhkKTtcbiAgc2hhcGUubGluZVRvKC1odyArIHIsIGhkKTtcbiAgc2hhcGUucXVhZHJhdGljQ3VydmVUbygtaHcsIGhkLCAtaHcsIGhkIC0gcik7XG4gIHNoYXBlLmxpbmVUbygtaHcsIC1oZCArIHIpO1xuICBzaGFwZS5xdWFkcmF0aWNDdXJ2ZVRvKC1odywgLWhkLCAtaHcgKyByLCAtaGQpO1xuXG4gIGNvbnN0IGJldmVsID0gTWF0aC5taW4oMC4xNCwgaCAqIDAuMjIpO1xuICBjb25zdCBnZW8gPSBuZXcgVEhSRUUuRXh0cnVkZUdlb21ldHJ5KHNoYXBlLCB7XG4gICAgZGVwdGg6IE1hdGgubWF4KDAuMDgsIGggLSBiZXZlbCAqIDIpLFxuICAgIGJldmVsRW5hYmxlZDogdHJ1ZSxcbiAgICBiZXZlbFRoaWNrbmVzczogYmV2ZWwsXG4gICAgYmV2ZWxTaXplOiBiZXZlbCxcbiAgICBiZXZlbFNlZ21lbnRzOiAyLFxuICAgIGN1cnZlU2VnbWVudHM6IDYsXG4gIH0pO1xuICBnZW8ucm90YXRlWChNYXRoLlBJIC8gMik7XG4gIGdlby50cmFuc2xhdGUoMCwgLWJldmVsLCAwKTtcbiAgcmV0dXJuIGdlbztcbn1cblxuZnVuY3Rpb24gY3JlYXRlQWx0aXR1ZGVTaWduVGV4dHVyZShsYWJlbDogc3RyaW5nLCBpc0dvYWw6IGJvb2xlYW4pOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gIGNhbnZhcy53aWR0aCA9IDM2MDtcbiAgY2FudmFzLmhlaWdodCA9IDEwNDtcbiAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuXG4gIGN0eC5maWxsU3R5bGUgPSBpc0dvYWwgPyAnIzJiMWEwMCcgOiAncmdiYSgxMCwgMzIsIDU2LCAwLjkyKSc7XG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LnJvdW5kUmVjdCg2LCA2LCAzNDgsIDkyLCAyNCk7XG4gIGN0eC5maWxsKCk7XG5cbiAgY3R4LmxpbmVXaWR0aCA9IDY7XG4gIGN0eC5zdHJva2VTdHlsZSA9IGlzR29hbCA/ICcjZmZlMDRkJyA6ICcjMThkOGQ4JztcbiAgY3R4LnN0cm9rZSgpO1xuXG4gIGN0eC5maWxsU3R5bGUgPSBpc0dvYWwgPyAnI2ZmZjA3OCcgOiAnI2ZmZmZmZic7XG4gIGN0eC5mb250ID0gJzkwMCAzNHB4IFwiQ2hha3JhUGV0Y2hcIiwgXCJIaXJhZ2lubyBLYWt1IEdvdGhpYyBQcm9OXCIsIHNhbnMtc2VyaWYnO1xuICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgY3R4LmZpbGxUZXh0KGxhYmVsLCAxODAsIDU0KTtcblxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjYW52YXMpO1xuICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICB0ZXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICByZXR1cm4gdGV4O1xufVxuXG5mdW5jdGlvbiBjcmVhdGVTcGluQmFyVGV4dHVyZShwcmltYXJ5SGV4OiBzdHJpbmcsIHN0cmlwZUhleDogc3RyaW5nKTogVEhSRUUuQ2FudmFzVGV4dHVyZSB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICBjYW52YXMud2lkdGggPSAyNTY7XG4gIGNhbnZhcy5oZWlnaHQgPSA2NDtcbiAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJykhO1xuXG4gIGN0eC5maWxsU3R5bGUgPSBwcmltYXJ5SGV4O1xuICBjdHguZmlsbFJlY3QoMCwgMCwgMjU2LCA2NCk7XG5cbiAgY3R4LmZpbGxTdHlsZSA9IHN0cmlwZUhleDtcbiAgZm9yIChsZXQgeCA9IC02NDsgeCA8IDMyMDsgeCArPSA2NCkge1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgsIDApO1xuICAgIGN0eC5saW5lVG8oeCArIDI2LCAwKTtcbiAgICBjdHgubGluZVRvKHggKyA1NCwgNjQpO1xuICAgIGN0eC5saW5lVG8oeCArIDI4LCA2NCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cblxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjYW52YXMpO1xuICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICB0ZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgdGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC5yZXBlYXQuc2V0KDMuNSwgMSk7XG4gIHRleC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIHJldHVybiB0ZXg7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZUJvb3N0UmFtcFRleHR1cmUoKTogVEhSRUUuQ2FudmFzVGV4dHVyZSB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICBjYW52YXMud2lkdGggPSAyNTY7XG4gIGNhbnZhcy5oZWlnaHQgPSAyNTY7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpITtcblxuICBjdHguZmlsbFN0eWxlID0gJyMwZTdmYTgnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgMjU2LCAyNTYpO1xuXG4gIC8vIEdsb3dpbmcgdXB3YXJkL2ZvcndhcmQgY2hldnJvbnNcbiAgY3R4LmZpbGxTdHlsZSA9ICcjZmZkZjRkJztcbiAgZm9yIChsZXQgeSA9IDA7IHkgPCAyNTY7IHkgKz0gNjQpIHtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbygxMjgsIHkgKyA2KTtcbiAgICBjdHgubGluZVRvKDIyOCwgeSArIDQ4KTtcbiAgICBjdHgubGluZVRvKDIwMCwgeSArIDYyKTtcbiAgICBjdHgubGluZVRvKDEyOCwgeSArIDI4KTtcbiAgICBjdHgubGluZVRvKDU2LCB5ICsgNjIpO1xuICAgIGN0eC5saW5lVG8oMjgsIHkgKyA0OCk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cblxuICAvLyBDcmlzcCB3aGl0ZSBib3JkZXIgZWRnZXNcbiAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmZmZmJztcbiAgY3R4LmZpbGxSZWN0KDAsIDAsIDE0LCAyNTYpO1xuICBjdHguZmlsbFJlY3QoMjQyLCAwLCAxNCwgMjU2KTtcblxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjYW52YXMpO1xuICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICB0ZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgdGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC5yZXBlYXQuc2V0KDEsIDMuNSk7XG4gIHRleC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIHJldHVybiB0ZXg7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZUNoZWNrZXJUZXh0dXJlKCk6IFRIUkVFLkNhbnZhc1RleHR1cmUge1xuICBjb25zdCBjYW52YXMgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdjYW52YXMnKTtcbiAgY2FudmFzLndpZHRoID0gMjU2O1xuICBjYW52YXMuaGVpZ2h0ID0gNjQ7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpITtcbiAgY29uc3Qgc3EgPSAzMjtcbiAgZm9yIChsZXQgeSA9IDA7IHkgPCAyOyB5KyspIHtcbiAgICBmb3IgKGxldCB4ID0gMDsgeCA8IDg7IHgrKykge1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICh4ICsgeSkgJSAyID09PSAwID8gJyNmZmZmZmYnIDogJyMxYTI0MzgnO1xuICAgICAgY3R4LmZpbGxSZWN0KHggKiBzcSwgeSAqIHNxLCBzcSwgc3EpO1xuICAgIH1cbiAgfVxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjYW52YXMpO1xuICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICB0ZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgdGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC5yZXBlYXQuc2V0KDQsIDEpO1xuICB0ZXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICByZXR1cm4gdGV4O1xufVxuXG5mdW5jdGlvbiBjcmVhdGVEaXNjVGV4dHVyZShwcmltYXJ5SGV4OiBzdHJpbmcsIGFjY2VudEhleDogc3RyaW5nKTogVEhSRUUuQ2FudmFzVGV4dHVyZSB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICBjYW52YXMud2lkdGggPSAyNTY7XG4gIGNhbnZhcy5oZWlnaHQgPSAyNTY7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpITtcbiAgY29uc3QgY3ggPSAxMjg7XG4gIGNvbnN0IGN5ID0gMTI4O1xuICBjb25zdCByID0gMTI0O1xuXG4gIGNvbnN0IHNsaWNlcyA9IDg7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgc2xpY2VzOyBpKyspIHtcbiAgICBjb25zdCBhMCA9IChpIC8gc2xpY2VzKSAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IGExID0gKChpICsgMSkgLyBzbGljZXMpICogTWF0aC5QSSAqIDI7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oY3gsIGN5KTtcbiAgICBjdHguYXJjKGN4LCBjeSwgciwgYTAsIGExKTtcbiAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGkgJSAyID09PSAwID8gcHJpbWFyeUhleCA6IGFjY2VudEhleDtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmZmZmYnO1xuICBjdHgubGluZVdpZHRoID0gODtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHguYXJjKGN4LCBjeSwgciAtIDEwLCAwLCBNYXRoLlBJICogMik7XG4gIGN0eC5zdHJva2UoKTtcblxuICBjdHgubGluZVdpZHRoID0gNDtcbiAgY3R4LmJlZ2luUGF0aCgpO1xuICBjdHguYXJjKGN4LCBjeSwgciAqIDAuNTIsIDAsIE1hdGguUEkgKiAyKTtcbiAgY3R4LnN0cm9rZSgpO1xuXG4gIGNvbnN0IHRleCA9IG5ldyBUSFJFRS5DYW52YXNUZXh0dXJlKGNhbnZhcyk7XG4gIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIHRleC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIHJldHVybiB0ZXg7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBidWlsZFBvcnRUb3duV29ybGQoXG4gIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgY291cnNlOiBDb3Vyc2VEYXRhXG4pOiBXb3JsZFJlZnMge1xuICBjb25zdCB0ZXh0dXJlczogVEhSRUUuVGV4dHVyZVtdID0gW107XG4gIGNvbnN0IHRleExvYWRlciA9IG5ldyBUSFJFRS5UZXh0dXJlTG9hZGVyKCk7XG5cbiAgY29uc3Qgcm9vZlRleCA9IHRleExvYWRlci5sb2FkKCdhc3NldHMvdGV4dHVyZXMvcm9vZnRvcF90aWxlLnBuZycpO1xuICByb29mVGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgcm9vZlRleC53cmFwUyA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICByb29mVGV4LndyYXBUID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleHR1cmVzLnB1c2gocm9vZlRleCk7XG5cbiAgY29uc3Qgd2FsbFRleCA9IHRleExvYWRlci5sb2FkKCdhc3NldHMvdGV4dHVyZXMvd2FsbHJ1bl9wYW5lbC5wbmcnKTtcbiAgd2FsbFRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIHdhbGxUZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgd2FsbFRleC53cmFwVCA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICB0ZXh0dXJlcy5wdXNoKHdhbGxUZXgpO1xuXG4gIGNvbnN0IGxvd0JhclRleCA9IGNyZWF0ZVNwaW5CYXJUZXh0dXJlKCcjZmY3YjE0JywgJyNmZmZmZmYnKTtcbiAgY29uc3QgaGlnaEJhclRleCA9IGNyZWF0ZVNwaW5CYXJUZXh0dXJlKCcjMDBiOGM0JywgJyNmZmZmZmYnKTtcbiAgY29uc3QgcmFtcFRleCA9IGNyZWF0ZUJvb3N0UmFtcFRleHR1cmUoKTtcbiAgY29uc3QgY2hlY2tlclRleCA9IGNyZWF0ZUNoZWNrZXJUZXh0dXJlKCk7XG4gIHRleHR1cmVzLnB1c2gobG93QmFyVGV4LCBoaWdoQmFyVGV4LCByYW1wVGV4LCBjaGVja2VyVGV4KTtcblxuICBjb25zdCBmbG9vck9jY2x1ZGVyczogRmxvb3JPY2NsdWRlcltdID0gW107XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAxLiBWSUJSQU5UIEFOSU1FIFNLWSBET01FIChFeHRlbmRlZCB0byBjb3ZlciB0aGUgNDgwbSBzdHJhaWdodCBjb3Vyc2UpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3Qgc2t5R2VvID0gbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDkyMCwgMjgsIDE4KTtcbiAgY29uc3Qgc2t5TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICBzaWRlOiBUSFJFRS5CYWNrU2lkZSxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB1bmlmb3Jtczoge1xuICAgICAgdVplbml0aDogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjMGM1Y2U2JykgfSxcbiAgICAgIHVNaWQ6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzQ3YjJmZicpIH0sXG4gICAgICB1SG9yaXpvbjogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjY2NmMmZmJykgfSxcbiAgICAgIHVHcm91bmQ6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzVjYjhmNScpIH0sXG4gICAgfSxcbiAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgIHZhcnlpbmcgdmVjMyB2RGlyO1xuICAgICAgdm9pZCBtYWluKCkge1xuICAgICAgICB2RGlyID0gbm9ybWFsaXplKHBvc2l0aW9uKTtcbiAgICAgICAgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogbW9kZWxWaWV3TWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTtcbiAgICAgIH1cbiAgICBgLFxuICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICB1bmlmb3JtIHZlYzMgdVplbml0aDtcbiAgICAgIHVuaWZvcm0gdmVjMyB1TWlkO1xuICAgICAgdW5pZm9ybSB2ZWMzIHVIb3Jpem9uO1xuICAgICAgdW5pZm9ybSB2ZWMzIHVHcm91bmQ7XG4gICAgICB2YXJ5aW5nIHZlYzMgdkRpcjtcbiAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgZmxvYXQgaCA9IGNsYW1wKHZEaXIueSwgLTEuMCwgMS4wKTtcbiAgICAgICAgdmVjMyBjb2w7XG4gICAgICAgIGlmIChoID49IDAuMCkge1xuICAgICAgICAgIHZlYzMgbG93ID0gbWl4KHVIb3Jpem9uLCB1TWlkLCBzbW9vdGhzdGVwKDAuMCwgMC4yOCwgaCkpO1xuICAgICAgICAgIGNvbCA9IG1peChsb3csIHVaZW5pdGgsIHNtb290aHN0ZXAoMC4yMiwgMC44NSwgaCkpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGNvbCA9IG1peCh1SG9yaXpvbiwgdUdyb3VuZCwgc21vb3Roc3RlcCgwLjAsIDAuMzUsIC1oKSk7XG4gICAgICAgIH1cbiAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIDEuMCk7XG4gICAgICAgICNpbmNsdWRlIDx0b25lbWFwcGluZ19mcmFnbWVudD5cbiAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICB9XG4gICAgYCxcbiAgfSk7XG4gIGNvbnN0IHNreURvbWUgPSBuZXcgVEhSRUUuTWVzaChza3lHZW8sIHNreU1hdCk7XG4gIHNreURvbWUucG9zaXRpb24uc2V0KDAsIDI4LCAtMjQwKTtcbiAgc2NlbmUuYWRkKHNreURvbWUpO1xuXG4gIC8vIEZsdWZmeSB3aGl0ZSBhbmltZSBjdW11bHVzIGNsb3VkcyBmbGFua2luZyB0aGUgNDgwbSBza3kgY291cnNlXG4gIGNvbnN0IGNsb3Vkc0dyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIGNvbnN0IGNsb3VkTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZmZmZixcbiAgICBlbWlzc2l2ZTogMHhkZmYyZmYsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMjgsXG4gIH0pO1xuICBjb25zdCBjbG91ZFNwaGVyZSA9IG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgxLCAxMCwgOCk7XG4gIGNvbnN0IGNsb3VkU3BlY3M6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdPiA9IFtcbiAgICBbLTExNSwgNzIsIC0yMCwgMTVdLFxuICAgIFsxMjAsIDc2LCAtNTUsIDE2XSxcbiAgICBbLTEzMCwgODIsIC0xMTAsIDE4XSxcbiAgICBbMTMyLCA3OCwgLTE0NSwgMTddLFxuICAgIFstMTE1LCA4NiwgLTIxMCwgMTldLFxuICAgIFsxMjUsIDg4LCAtMjQ1LCAyMF0sXG4gICAgWy0xMjAsIDkyLCAtMzEwLCAyMV0sXG4gICAgWzEyNSwgOTQsIC0zNTUsIDIyXSxcbiAgICBbLTExMCwgOTYsIC00MjAsIDIyXSxcbiAgICBbMTE1LCA5OCwgLTQ2MCwgMjNdLFxuICAgIFstNzUsIDEwMiwgLTU0MCwgMjRdLFxuICAgIFs4MCwgMTA0LCAtNTY1LCAyNF0sXG4gICAgWzAsIDExMCwgLTYxMCwgMjhdLFxuICAgIFstMTQ1LCA2OCwgNDAsIDE1XSxcbiAgICBbMTQ1LCA3MiwgMzUsIDE2XSxcbiAgXTtcbiAgZm9yIChjb25zdCBbY3gsIGN5LCBjeiwgc10gb2YgY2xvdWRTcGVjcykge1xuICAgIGNvbnN0IGNnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY2cucG9zaXRpb24uc2V0KGN4LCBjeSwgY3opO1xuICAgIGNvbnN0IHB1ZmZzOiBBcnJheTxbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXT4gPSBbXG4gICAgICBbMCwgMCwgMCwgc10sXG4gICAgICBbLXMgKiAwLjc4LCAtcyAqIDAuMTYsIDAuMSAqIHMsIHMgKiAwLjc0XSxcbiAgICAgIFtzICogMC44MiwgLXMgKiAwLjE4LCAtMC4xICogcywgcyAqIDAuNzJdLFxuICAgICAgW3MgKiAwLjI1LCBzICogMC4zNSwgMC4yICogcywgcyAqIDAuNjVdLFxuICAgICAgWy1zICogMC4zMiwgcyAqIDAuMjYsIC0wLjE1ICogcywgcyAqIDAuNThdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbcHgsIHB5LCBweiwgcl0gb2YgcHVmZnMpIHtcbiAgICAgIGNvbnN0IG0gPSBuZXcgVEhSRUUuTWVzaChjbG91ZFNwaGVyZSwgY2xvdWRNYXQpO1xuICAgICAgbS5wb3NpdGlvbi5zZXQocHgsIHB5LCBweik7XG4gICAgICBtLnNjYWxlLnNldChyICogMS4xNSwgciAqIDAuNzgsIHIgKiAwLjkpO1xuICAgICAgY2cuYWRkKG0pO1xuICAgIH1cbiAgICBjbG91ZHNHcm91cC5hZGQoY2cpO1xuICB9XG4gIHNjZW5lLmFkZChjbG91ZHNHcm91cCk7XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAyLiBTUEFSS0xJTkcgT1BFTiBPQ0VBTiBTSEFERVIgKEV4dGVuZGVkIGZvciA0ODBtIGNvdXJzZSlcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCBvY2VhblVuaWZvcm1zID0geyB1VGltZTogeyB2YWx1ZTogMCB9IH07XG4gIGNvbnN0IG9jZWFuR2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoMjQwMCwgMjQwMCwgMSwgMSk7XG4gIG9jZWFuR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgY29uc3Qgb2NlYW5NYXQgPSBuZXcgVEhSRUUuU2hhZGVyTWF0ZXJpYWwoe1xuICAgIHVuaWZvcm1zOiB7XG4gICAgICB1VGltZTogb2NlYW5Vbmlmb3Jtcy51VGltZSxcbiAgICAgIHVEZWVwOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMwYzZiZDYnKSB9LFxuICAgICAgdVNoYWxsb3c6IHsgdmFsdWU6IG5ldyBUSFJFRS5Db2xvcignIzE5YjhlOCcpIH0sXG4gICAgICB1Rm9hbTogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjZThmYmZmJykgfSxcbiAgICB9LFxuICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgdmFyeWluZyB2ZWMzIHZXb3JsZFBvcztcbiAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgdmVjNCB3cCA9IG1vZGVsTWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTtcbiAgICAgICAgdldvcmxkUG9zID0gd3AueHl6O1xuICAgICAgICBnbF9Qb3NpdGlvbiA9IHByb2plY3Rpb25NYXRyaXggKiB2aWV3TWF0cml4ICogd3A7XG4gICAgICB9XG4gICAgYCxcbiAgICBmcmFnbWVudFNoYWRlcjogYFxuICAgICAgdW5pZm9ybSBmbG9hdCB1VGltZTtcbiAgICAgIHVuaWZvcm0gdmVjMyB1RGVlcDtcbiAgICAgIHVuaWZvcm0gdmVjMyB1U2hhbGxvdztcbiAgICAgIHVuaWZvcm0gdmVjMyB1Rm9hbTtcbiAgICAgIHZhcnlpbmcgdmVjMyB2V29ybGRQb3M7XG4gICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgIHZlYzIgcCA9IHZXb3JsZFBvcy54eiAqIDAuMDQ1O1xuICAgICAgICBmbG9hdCB3MSA9IHNpbihwLnggKiAxLjggKyB1VGltZSAqIDEuMyArIHNpbihwLnkgKiAxLjIpKTtcbiAgICAgICAgZmxvYXQgdzIgPSBjb3MocC55ICogMi4zIC0gdVRpbWUgKiAxLjEgKyBjb3MocC54ICogMS41KSk7XG4gICAgICAgIGZsb2F0IHdhdmUgPSAodzEgKyB3MikgKiAwLjU7XG4gICAgICAgIGZsb2F0IGRpc3QgPSBjbGFtcChsZW5ndGgodldvcmxkUG9zLnh6IC0gdmVjMigwLjAsIC0yNDAuMCkpIC8gNzgwLjAsIDAuMCwgMS4wKTtcbiAgICAgICAgdmVjMyBjb2wgPSBtaXgodVNoYWxsb3csIHVEZWVwLCBzbW9vdGhzdGVwKDAuMDgsIDAuODUsIGRpc3QpKTtcbiAgICAgICAgZmxvYXQgc3BhcmtsZSA9IHNtb290aHN0ZXAoMC43NCwgMC45Niwgd2F2ZSk7XG4gICAgICAgIGNvbCA9IG1peChjb2wsIHVGb2FtLCBzcGFya2xlICogMC40Mik7XG4gICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoY29sLCAxLjApO1xuICAgICAgICAjaW5jbHVkZSA8dG9uZW1hcHBpbmdfZnJhZ21lbnQ+XG4gICAgICAgICNpbmNsdWRlIDxjb2xvcnNwYWNlX2ZyYWdtZW50PlxuICAgICAgfVxuICAgIGAsXG4gIH0pO1xuICBjb25zdCBvY2VhbiA9IG5ldyBUSFJFRS5NZXNoKG9jZWFuR2VvLCBvY2Vhbk1hdCk7XG4gIG9jZWFuLnBvc2l0aW9uLnNldCgwLCAtMTYsIC0yNDApO1xuICBzY2VuZS5hZGQob2NlYW4pO1xuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMy4gNS1MQVlFUiBTVFJBSUdIVC1MSU5FIERFQ0tTICYgRkxPQVRJTkcgTEVER0VTIChUcmFuc3BhcmVudC1yZWFkeSEpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3QgZ29hbEJlYWNvbnM6IFRIUkVFLk1lc2hbXSA9IFtdO1xuXG4gIGZvciAoY29uc3QgcGxhdCBvZiBjb3Vyc2UucGxhdGZvcm1zKSB7XG4gICAgY29uc3Qgc2xhYkggPSBwbGF0LmRlY2tUaGlja25lc3MgPz8gMS4wO1xuICAgIGNvbnN0IGdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3Qgb2NjbHVkZXJNYXRzOiBUSFJFRS5NYXRlcmlhbFtdID0gW107XG5cbiAgICBjb25zdCB0b3BUZXggPSByb29mVGV4LmNsb25lKCk7XG4gICAgdG9wVGV4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICB0b3BUZXgucmVwZWF0LnNldChNYXRoLm1heCgxLCBwbGF0LncgLyAzLjgpLCBNYXRoLm1heCgxLCBwbGF0LmQgLyAzLjgpKTtcblxuICAgIGxldCB0b3BUaW50ID0gMHhmZmY4ZWI7XG4gICAgaWYgKHBsYXQuaXNHb2xkZW5MZWRnZSkgdG9wVGludCA9IDB4ZmZlODc1O1xuICAgIGVsc2UgaWYgKHBsYXQuc2VjdGlvbiA9PT0gMikgdG9wVGludCA9IDB4ZThmY2ZjO1xuICAgIGVsc2UgaWYgKHBsYXQuc2VjdGlvbiA9PT0gMykgdG9wVGludCA9IDB4ZmZmNWRiO1xuICAgIGVsc2UgaWYgKHBsYXQuc2VjdGlvbiA9PT0gNCkgdG9wVGludCA9IDB4ZTRmZmY1O1xuICAgIGVsc2UgaWYgKHBsYXQuc2VjdGlvbiA9PT0gNSkgdG9wVGludCA9IDB4ZmZmMmMyO1xuXG4gICAgY29uc3QgdG9wTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0b3BUZXgsXG4gICAgICBjb2xvcjogdG9wVGludCxcbiAgICAgIGVtaXNzaXZlOiBwbGF0LmlzR29sZGVuTGVkZ2UgPyAweGZmYjMwMCA6IDB4MDAwMDAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IHBsYXQuaXNHb2xkZW5MZWRnZSA/IDAuNDggOiAwLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuICAgIG9jY2x1ZGVyTWF0cy5wdXNoKHRvcE1hdCk7XG5cbiAgICBjb25zdCB0b3BEZWNrR2VvID0gY3JlYXRlUm91bmRlZFNsYWJHZW9tZXRyeShwbGF0LncsIDAuMzQsIHBsYXQuZCwgTWF0aC5taW4oMS42LCBwbGF0LncgKiAwLjIpKTtcbiAgICBjb25zdCB0b3BEZWNrID0gbmV3IFRIUkVFLk1lc2godG9wRGVja0dlbywgdG9wTWF0KTtcbiAgICB0b3BEZWNrLnBvc2l0aW9uLnNldChwbGF0LmN4LCBwbGF0LnRvcFksIHBsYXQuY3opO1xuICAgIHRvcERlY2sucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgdG9wRGVjay5jYXN0U2hhZG93ID0gZmFsc2U7XG4gICAgZ3JvdXAuYWRkKHRvcERlY2spO1xuXG4gICAgY29uc3QgYm9keU1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBwbGF0LmZhY2FkZUNvbG9yLFxuICAgICAgZW1pc3NpdmU6IHBsYXQuaXNHb2xkZW5MZWRnZSA/IDB4ZmY5ODAwIDogMHgwMDAwMDAsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogcGxhdC5pc0dvbGRlbkxlZGdlID8gMC4zOCA6IDAsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDEuMCxcbiAgICAgIGRlcHRoV3JpdGU6IHRydWUsXG4gICAgfSk7XG4gICAgb2NjbHVkZXJNYXRzLnB1c2goYm9keU1hdCk7XG5cbiAgICBjb25zdCBib2R5R2VvID0gY3JlYXRlUm91bmRlZFNsYWJHZW9tZXRyeShcbiAgICAgIHBsYXQudyAtIDAuMTQsXG4gICAgICBNYXRoLm1heCgwLjM1LCBzbGFiSCAtIDAuMjUpLFxuICAgICAgcGxhdC5kIC0gMC4xNCxcbiAgICAgIE1hdGgubWluKDEuNSwgcGxhdC53ICogMC4xOSlcbiAgICApO1xuICAgIGNvbnN0IGJvZHkgPSBuZXcgVEhSRUUuTWVzaChib2R5R2VvLCBib2R5TWF0KTtcbiAgICBib2R5LnBvc2l0aW9uLnNldChwbGF0LmN4LCBwbGF0LnRvcFkgLSAwLjI4LCBwbGF0LmN6KTtcbiAgICBib2R5LnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIGJvZHkuY2FzdFNoYWRvdyA9IHBsYXQuc2VjdGlvbiA+IDE7XG4gICAgZ3JvdXAuYWRkKGJvZHkpO1xuXG4gICAgaWYgKHBsYXQudHJpbUNvbG9yKSB7XG4gICAgICBjb25zdCB0cmltTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogcGxhdC50cmltQ29sb3IsXG4gICAgICAgIGVtaXNzaXZlOiBwbGF0LmlzR29sZGVuTGVkZ2UgPyAweGZmZTA2NiA6IDB4MDAwMDAwLFxuICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogcGxhdC5pc0dvbGRlbkxlZGdlID8gMC41MiA6IDAsXG4gICAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICAgIGRlcHRoV3JpdGU6IHRydWUsXG4gICAgICB9KTtcbiAgICAgIG9jY2x1ZGVyTWF0cy5wdXNoKHRyaW1NYXQpO1xuICAgICAgY29uc3QgdHJpbUdlbyA9IGNyZWF0ZVJvdW5kZWRTbGFiR2VvbWV0cnkoXG4gICAgICAgIHBsYXQudyArIDAuMjYsXG4gICAgICAgIDAuMjQsXG4gICAgICAgIHBsYXQuZCArIDAuMjYsXG4gICAgICAgIE1hdGgubWluKDEuNywgcGxhdC53ICogMC4yMSlcbiAgICAgICk7XG4gICAgICBjb25zdCB0cmltID0gbmV3IFRIUkVFLk1lc2godHJpbUdlbywgdHJpbU1hdCk7XG4gICAgICB0cmltLnBvc2l0aW9uLnNldChwbGF0LmN4LCBwbGF0LnRvcFkgLSAwLjE4LCBwbGF0LmN6KTtcbiAgICAgIGdyb3VwLmFkZCh0cmltKTtcbiAgICB9XG5cbiAgICBzY2VuZS5hZGQoZ3JvdXApO1xuXG4gICAgZmxvb3JPY2NsdWRlcnMucHVzaCh7XG4gICAgICBpZDogcGxhdC5pZCxcbiAgICAgIHNlY3Rpb246IHBsYXQuc2VjdGlvbixcbiAgICAgIG1pblg6IHBsYXQuY3ggLSBwbGF0LncgKiAwLjUsXG4gICAgICBtYXhYOiBwbGF0LmN4ICsgcGxhdC53ICogMC41LFxuICAgICAgbWluWTogcGxhdC50b3BZIC0gc2xhYkggLSAwLjE1LFxuICAgICAgbWF4WTogcGxhdC50b3BZICsgMC4xLFxuICAgICAgbWluWjogcGxhdC5jeiAtIHBsYXQuZCAqIDAuNSxcbiAgICAgIG1heFo6IHBsYXQuY3ogKyBwbGF0LmQgKiAwLjUsXG4gICAgICBtYXRlcmlhbHM6IG9jY2x1ZGVyTWF0cyxcbiAgICAgIGN1cnJlbnRPcGFjaXR5OiAxLjAsXG4gICAgfSk7XG4gIH1cblxuICAvLyBTbGVlayBzcGFjZWQgY29ycmlkb3Igc2t5LXBpbGxhcnMgb3V0c2lkZSAxLjV4IHdpZGVyIHBsYXlhYmxlIGxhbmVzIHdpdGggZmxvb3ItaGVpZ2h0IHJpbmdzXG4gIGNvbnN0IGNvbE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4ZmZmZmZmIH0pO1xuICBjb25zdCByaW5nQ29sb3JzID0gWzB4ZmY5YTJlLCAweDE2ZDRkNCwgMHhmZmFlMzgsIDB4MjBjOTk3LCAweGZmZDEzYl07XG4gIGNvbnN0IHJpbmdNYXRzID0gcmluZ0NvbG9ycy5tYXAoXG4gICAgKGMpID0+XG4gICAgICBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiBjLFxuICAgICAgICBlbWlzc2l2ZTogYyxcbiAgICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMyxcbiAgICAgIH0pXG4gICk7XG4gIGZvciAobGV0IHogPSAtMjA7IHogPj0gLTQ2MDsgeiAtPSA1NSkge1xuICAgIGZvciAoY29uc3QgY3ggb2YgWy0yMy43LCAyMy43XSkge1xuICAgICAgY29uc3QgY29sID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4zNiwgMC40NSwgMzIsIDEyKSwgY29sTWF0KTtcbiAgICAgIGNvbC5wb3NpdGlvbi5zZXQoY3gsIDIxLjAsIHopO1xuICAgICAgc2NlbmUuYWRkKGNvbCk7XG5cbiAgICAgIGNvdXJzZS5mbG9vckhlaWdodHMuZm9yRWFjaCgoZnksIGlkeCkgPT4ge1xuICAgICAgICBjb25zdCBiYW5kID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoMC41NiwgMC4xMiwgOCwgMTYpLFxuICAgICAgICAgIHJpbmdNYXRzW2lkeCAlIHJpbmdNYXRzLmxlbmd0aF1cbiAgICAgICAgKTtcbiAgICAgICAgYmFuZC5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgICAgIGJhbmQucG9zaXRpb24uc2V0KGN4LCBmeSwgeik7XG4gICAgICAgIHNjZW5lLmFkZChiYW5kKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gNC4gQ0xJTUJBQkxFIElOQ0xJTkVEIEJPT1NUIFJBTVBTIChcdTY1OUNcdTk3NjIpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3QgcmFtcFJhaWxNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmZkMTNiLFxuICAgIGVtaXNzaXZlOiAweGZmODgwMCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4zNSxcbiAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICBvcGFjaXR5OiAxLjAsXG4gICAgZGVwdGhXcml0ZTogdHJ1ZSxcbiAgfSk7XG5cbiAgZm9yIChjb25zdCByYW1wIG9mIGNvdXJzZS5ib29zdFJhbXBzKSB7XG4gICAgY29uc3QgZHogPSByYW1wLnpTdGFydCAtIHJhbXAuekVuZDtcbiAgICBjb25zdCBkeSA9IHJhbXAuZW5kWSAtIHJhbXAuc3RhcnRZO1xuICAgIGNvbnN0IHNsb3BlTGVuID0gTWF0aC5oeXBvdChkeiwgZHkpO1xuICAgIGNvbnN0IHNsb3BlQW5nbGUgPSBNYXRoLmF0YW4yKGR5LCBkeik7XG4gICAgY29uc3QgdGhpY2tuZXNzID0gMC41NjtcblxuICAgIGNvbnN0IHJNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHJhbXBUZXgsXG4gICAgICBjb2xvcjogMHhmZmZmZmYsXG4gICAgICBlbWlzc2l2ZTogMHgwMDQ0NjYsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4yMixcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMS4wLFxuICAgICAgZGVwdGhXcml0ZTogdHJ1ZSxcbiAgICB9KTtcbiAgICBjb25zdCBzaWRlTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4MTJjOWM5LFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuXG4gICAgY29uc3QgcmcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBtaWRZID0gKHJhbXAuc3RhcnRZICsgcmFtcC5lbmRZKSAqIDAuNSAtIHRoaWNrbmVzcyAqIDAuNSAqIE1hdGguY29zKHNsb3BlQW5nbGUpO1xuICAgIGNvbnN0IG1pZFogPSAocmFtcC56U3RhcnQgKyByYW1wLnpFbmQpICogMC41O1xuICAgIHJnLnBvc2l0aW9uLnNldChyYW1wLmN4LCBtaWRZLCBtaWRaKTtcbiAgICByZy5yb3RhdGlvbi54ID0gc2xvcGVBbmdsZTtcblxuICAgIGNvbnN0IHNsYWIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkocmFtcC53LCB0aGlja25lc3MsIHNsb3BlTGVuKSwgW1xuICAgICAgc2lkZU1hdCxcbiAgICAgIHNpZGVNYXQsXG4gICAgICByTWF0LFxuICAgICAgc2lkZU1hdCxcbiAgICAgIHNpZGVNYXQsXG4gICAgICBzaWRlTWF0LFxuICAgIF0pO1xuICAgIHNsYWIucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgc2xhYi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICByZy5hZGQoc2xhYik7XG5cbiAgICBjb25zdCByYWlsR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjQsIDAuMzIsIHNsb3BlTGVuKTtcbiAgICBmb3IgKGNvbnN0IHNnbiBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCByYWlsID0gbmV3IFRIUkVFLk1lc2gocmFpbEdlbywgcmFtcFJhaWxNYXQpO1xuICAgICAgcmFpbC5wb3NpdGlvbi5zZXQoc2duICogKHJhbXAudyAqIDAuNSArIDAuMDQpLCB0aGlja25lc3MgKiAwLjM1LCAwKTtcbiAgICAgIHJnLmFkZChyYWlsKTtcbiAgICB9XG5cbiAgICBzY2VuZS5hZGQocmcpO1xuXG4gICAgZmxvb3JPY2NsdWRlcnMucHVzaCh7XG4gICAgICBpZDogcmFtcC5pZCxcbiAgICAgIHNlY3Rpb246IHJhbXAuc2VjdGlvbixcbiAgICAgIG1pblg6IHJhbXAuY3ggLSByYW1wLncgKiAwLjUsXG4gICAgICBtYXhYOiByYW1wLmN4ICsgcmFtcC53ICogMC41LFxuICAgICAgbWluWTogcmFtcC5zdGFydFkgLSAwLjQsXG4gICAgICBtYXhZOiByYW1wLmVuZFkgKyAwLjIsXG4gICAgICBtaW5aOiByYW1wLnpFbmQsXG4gICAgICBtYXhaOiByYW1wLnpTdGFydCxcbiAgICAgIG1hdGVyaWFsczogW3JNYXQsIHNpZGVNYXRdLFxuICAgICAgY3VycmVudE9wYWNpdHk6IDEuMCxcbiAgICB9KTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gNS4gWCAmIFogU0xJRElORyBGTE9PUlMgKFx1NURFNlx1NTNGM1x1MzBGQlx1NTI0RFx1NUY4Q1x1NzlGQlx1NTJENVx1NUU4QSlcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCBzbGlkaW5nUGxhdE1lc2hlcyA9IG5ldyBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD4oKTtcbiAgY29uc3QgcmFpbEJhck1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmZmZmYsXG4gICAgZW1pc3NpdmU6IDB4ODBmMGZmLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjM1LFxuICB9KTtcblxuICBmb3IgKGNvbnN0IHNwIG9mIGNvdXJzZS5zbGlkaW5nUGxhdGZvcm1zKSB7XG4gICAgaWYgKHNwLmFtcGxpdHVkZVggPiAwLjEpIHtcbiAgICAgIGNvbnN0IHJhaWxMZW4gPSBzcC5hbXBsaXR1ZGVYICogMiArIHNwLncgKiAwLjU7XG4gICAgICBjb25zdCByYWlsR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xNCwgMC4xNCwgcmFpbExlbiwgMTApO1xuICAgICAgcmFpbEdlby5yb3RhdGVaKE1hdGguUEkgLyAyKTtcbiAgICAgIGNvbnN0IHJhaWwgPSBuZXcgVEhSRUUuTWVzaChyYWlsR2VvLCByYWlsQmFyTWF0KTtcbiAgICAgIHJhaWwucG9zaXRpb24uc2V0KHNwLmJhc2VDeCwgc3AudG9wWSAtIHNwLnRoaWNrbmVzcyAtIDAuMjIsIHNwLmJhc2VDeik7XG4gICAgICBzY2VuZS5hZGQocmFpbCk7XG4gICAgfVxuICAgIGlmIChzcC5hbXBsaXR1ZGVaID4gMC4xKSB7XG4gICAgICBjb25zdCByYWlsTGVuID0gc3AuYW1wbGl0dWRlWiAqIDIgKyBzcC5kICogMC41O1xuICAgICAgY29uc3QgcmFpbEdlbyA9IG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMTQsIDAuMTQsIHJhaWxMZW4sIDEwKTtcbiAgICAgIHJhaWxHZW8ucm90YXRlWChNYXRoLlBJIC8gMik7XG4gICAgICBjb25zdCByYWlsID0gbmV3IFRIUkVFLk1lc2gocmFpbEdlbywgcmFpbEJhck1hdCk7XG4gICAgICByYWlsLnBvc2l0aW9uLnNldChzcC5iYXNlQ3gsIHNwLnRvcFkgLSBzcC50aGlja25lc3MgLSAwLjIyLCBzcC5iYXNlQ3opO1xuICAgICAgc2NlbmUuYWRkKHJhaWwpO1xuICAgIH1cblxuICAgIGNvbnN0IHNnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgc2cucG9zaXRpb24uc2V0KHNwLmN1cnJlbnRYLCBzcC50b3BZLCBzcC5jdXJyZW50Wik7XG5cbiAgICBjb25zdCBkZWNrTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IHNwLmNvbG9yLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuICAgIGNvbnN0IHRyaW1NYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogc3AudHJpbUNvbG9yLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuXG4gICAgY29uc3QgZGVjayA9IG5ldyBUSFJFRS5NZXNoKGNyZWF0ZVJvdW5kZWRTbGFiR2VvbWV0cnkoc3Audywgc3AudGhpY2tuZXNzLCBzcC5kLCAxLjApLCBkZWNrTWF0KTtcbiAgICBkZWNrLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIGRlY2suY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgc2cuYWRkKGRlY2spO1xuXG4gICAgY29uc3QgcmltID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBjcmVhdGVSb3VuZGVkU2xhYkdlb21ldHJ5KHNwLncgKyAwLjIyLCAwLjIyLCBzcC5kICsgMC4yMiwgMS4xKSxcbiAgICAgIHRyaW1NYXRcbiAgICApO1xuICAgIHJpbS5wb3NpdGlvbi55ID0gLTAuMTQ7XG4gICAgc2cuYWRkKHJpbSk7XG5cbiAgICBzY2VuZS5hZGQoc2cpO1xuICAgIHNsaWRpbmdQbGF0TWVzaGVzLnNldChzcC5pZCwgc2cpO1xuXG4gICAgZmxvb3JPY2NsdWRlcnMucHVzaCh7XG4gICAgICBpZDogc3AuaWQsXG4gICAgICBzZWN0aW9uOiBzcC5zZWN0aW9uLFxuICAgICAgbWluWDogc3AuY3VycmVudFggLSBzcC53ICogMC41LFxuICAgICAgbWF4WDogc3AuY3VycmVudFggKyBzcC53ICogMC41LFxuICAgICAgbWluWTogc3AudG9wWSAtIHNwLnRoaWNrbmVzcyAtIDAuMSxcbiAgICAgIG1heFk6IHNwLnRvcFkgKyAwLjEsXG4gICAgICBtaW5aOiBzcC5jdXJyZW50WiAtIHNwLmQgKiAwLjUsXG4gICAgICBtYXhaOiBzcC5jdXJyZW50WiArIHNwLmQgKiAwLjUsXG4gICAgICBtYXRlcmlhbHM6IFtkZWNrTWF0LCB0cmltTWF0XSxcbiAgICAgIGN1cnJlbnRPcGFjaXR5OiAxLjAsXG4gICAgICBzbGlkZVJlZjogc3AsXG4gICAgfSk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIDYuIENPVU5URVItUk9UQVRJTkcgQ0lSQ1VMQVIgRElTQ1MgKFx1NTZERVx1OEVFMlx1NUU4QSlcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCByb3REaXNjTWVzaGVzID0gbmV3IE1hcDxzdHJpbmcsIFRIUkVFLkdyb3VwPigpO1xuXG4gIGZvciAoY29uc3QgZGlzYyBvZiBjb3Vyc2Uucm90YXRpbmdEaXNjcykge1xuICAgIGNvbnN0IGRnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgZGcucG9zaXRpb24uc2V0KGRpc2MuY3gsIGRpc2MudG9wWSwgZGlzYy5jeik7XG4gICAgZGcucm90YXRpb24ueSA9IGRpc2MuYW5nbGU7XG5cbiAgICBjb25zdCBkaXNjVGV4ID0gY3JlYXRlRGlzY1RleHR1cmUoZGlzYy5wcmltYXJ5Q29sb3IsIGRpc2MuYWNjZW50Q29sb3IpO1xuICAgIHRleHR1cmVzLnB1c2goZGlzY1RleCk7XG5cbiAgICBjb25zdCB0b3BNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBtYXA6IGRpc2NUZXgsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDEuMCxcbiAgICAgIGRlcHRoV3JpdGU6IHRydWUsXG4gICAgfSk7XG4gICAgY29uc3Qgc2lkZU1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBkaXNjLnByaW1hcnlDb2xvcixcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMS4wLFxuICAgICAgZGVwdGhXcml0ZTogdHJ1ZSxcbiAgICB9KTtcbiAgICBjb25zdCByaW1NYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZmZmZmYsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDEuMCxcbiAgICAgIGRlcHRoV3JpdGU6IHRydWUsXG4gICAgfSk7XG5cbiAgICBjb25zdCBjeWwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KGRpc2MucmFkaXVzLCBkaXNjLnJhZGl1cyAqIDAuOTQsIGRpc2MudGhpY2tuZXNzLCAyOCksXG4gICAgICBbc2lkZU1hdCwgdG9wTWF0LCBzaWRlTWF0XVxuICAgICk7XG4gICAgY3lsLnBvc2l0aW9uLnkgPSAtZGlzYy50aGlja25lc3MgKiAwLjU7XG4gICAgY3lsLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIGN5bC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBkZy5hZGQoY3lsKTtcblxuICAgIGNvbnN0IHJpbSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoZGlzYy5yYWRpdXMgKyAwLjA0LCAwLjE2LCAxMCwgMjgpLFxuICAgICAgcmltTWF0XG4gICAgKTtcbiAgICByaW0ucm90YXRpb24ueCA9IE1hdGguUEkgLyAyO1xuICAgIHJpbS5wb3NpdGlvbi55ID0gLTAuMTg7XG4gICAgZGcuYWRkKHJpbSk7XG5cbiAgICBzY2VuZS5hZGQoZGcpO1xuICAgIHJvdERpc2NNZXNoZXMuc2V0KGRpc2MuaWQsIGRnKTtcblxuICAgIGZsb29yT2NjbHVkZXJzLnB1c2goe1xuICAgICAgaWQ6IGRpc2MuaWQsXG4gICAgICBzZWN0aW9uOiBkaXNjLnNlY3Rpb24sXG4gICAgICBtaW5YOiBkaXNjLmN4IC0gZGlzYy5yYWRpdXMsXG4gICAgICBtYXhYOiBkaXNjLmN4ICsgZGlzYy5yYWRpdXMsXG4gICAgICBtaW5ZOiBkaXNjLnRvcFkgLSBkaXNjLnRoaWNrbmVzcyAtIDAuMSxcbiAgICAgIG1heFk6IGRpc2MudG9wWSArIDAuMSxcbiAgICAgIG1pblo6IGRpc2MuY3ogLSBkaXNjLnJhZGl1cyxcbiAgICAgIG1heFo6IGRpc2MuY3ogKyBkaXNjLnJhZGl1cyxcbiAgICAgIG1hdGVyaWFsczogW3RvcE1hdCwgc2lkZU1hdCwgcmltTWF0XSxcbiAgICAgIGN1cnJlbnRPcGFjaXR5OiAxLjAsXG4gICAgfSk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIDcuIEJPVU5DWSBCVU1QRVJTIChcdTMwRDBcdTMwRjNcdTMwRDFcdTMwRkMpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3QgYnVtcGVyTWVzaGVzID0gbmV3IE1hcDxzdHJpbmcsIFRIUkVFLkdyb3VwPigpO1xuICBjb25zdCBibXBCb2R5QW1iZXIgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmY4NDE4LFxuICAgIGVtaXNzaXZlOiAweGZmNTUwMCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4yNSxcbiAgfSk7XG4gIGNvbnN0IGJtcEJvZHlUdXJxID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweDBmZDRkNCxcbiAgICBlbWlzc2l2ZTogMHgwMGE4YjgsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMjUsXG4gIH0pO1xuICBjb25zdCBibXBSaW5nTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZmZmZixcbiAgICBlbWlzc2l2ZTogMHhmZmY1Y2MsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNDUsXG4gIH0pO1xuICBjb25zdCBibXBDYXBNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmZkMTNiLFxuICAgIGVtaXNzaXZlOiAweGZmYTYwMCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4zNSxcbiAgfSk7XG5cbiAgY291cnNlLmJ1bXBlcnMuZm9yRWFjaCgoYm1wLCBpZHgpID0+IHtcbiAgICBjb25zdCBiZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGJnLnBvc2l0aW9uLnNldChibXAueCwgYm1wLmJhc2VZLCBibXAueik7XG5cbiAgICBjb25zdCBib2R5TWF0ID0gaWR4ICUgMiA9PT0gMCA/IGJtcEJvZHlBbWJlciA6IGJtcEJvZHlUdXJxO1xuICAgIGNvbnN0IGRydW0gPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KGJtcC5yYWRpdXMgKiAwLjkyLCBibXAucmFkaXVzICogMC44NSwgYm1wLmhlaWdodCAqIDAuNzIsIDIwKSxcbiAgICAgIGJvZHlNYXRcbiAgICApO1xuICAgIGRydW0ucG9zaXRpb24ueSA9IGJtcC5oZWlnaHQgKiAwLjM2O1xuICAgIGRydW0uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgYmcuYWRkKGRydW0pO1xuXG4gICAgY29uc3QgYmVsdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoYm1wLnJhZGl1cyAqIDAuOTIsIDAuMjIsIDEwLCAyMiksXG4gICAgICBibXBSaW5nTWF0XG4gICAgKTtcbiAgICBiZWx0LnJvdGF0aW9uLnggPSBNYXRoLlBJIC8gMjtcbiAgICBiZWx0LnBvc2l0aW9uLnkgPSBibXAuaGVpZ2h0ICogMC41MjtcbiAgICBiZy5hZGQoYmVsdCk7XG5cbiAgICBjb25zdCBkb21lID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoYm1wLnJhZGl1cyAqIDAuOTQsIDE4LCAxMCwgMCwgTWF0aC5QSSAqIDIsIDAsIE1hdGguUEkgKiAwLjUyKSxcbiAgICAgIGJtcENhcE1hdFxuICAgICk7XG4gICAgZG9tZS5wb3NpdGlvbi55ID0gYm1wLmhlaWdodCAqIDAuNjg7XG4gICAgZG9tZS5zY2FsZS55ID0gMC41MjtcbiAgICBiZy5hZGQoZG9tZSk7XG5cbiAgICBzY2VuZS5hZGQoYmcpO1xuICAgIGJ1bXBlck1lc2hlcy5zZXQoYm1wLmlkLCBiZyk7XG4gIH0pO1xuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gOC4gV0FMTC1LSUNLIFBBTkVMUyAoXHU2QTJBXHU1OEMxIC8gXHUyNTE3IC8gXHUyNTFCIC8gXHUyNTAyIC8gNUZcdTlFQzRcdTkxRDFcdTU4QzEgLSBcdTRFMjFcdTk3NjJcdTMwQURcdTMwQzNcdTMwQUYgJiBcdTMwQUJcdTMwRTFcdTMwRTlcdTkwMEZcdTkwNEVcdTVCRkVcdTVGREMhKVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGZvciAoY29uc3Qgd2FsbCBvZiBjb3Vyc2Uud2FsbFBhbmVscykge1xuICAgIGNvbnN0IHd0ID0gd2FsbFRleC5jbG9uZSgpO1xuICAgIHd0Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICB3dC5yZXBlYXQuc2V0KE1hdGgubWF4KDEsIHdhbGwuZCAvIDMuMCksIE1hdGgubWF4KDEsIHdhbGwuaCAvIDIuOCkpO1xuXG4gICAgY29uc3QgaXNHb2xkID0gQm9vbGVhbih3YWxsLmlzR29sZGVuKTtcbiAgICBjb25zdCBwYW5lbENvbG9yID0gaXNHb2xkXG4gICAgICA/IDB4ZmZlODc1XG4gICAgICA6IHdhbGwuc2hhcGVLaW5kID09PSAncGFuZWwnXG4gICAgICAgID8gMHhkNmZmZmZcbiAgICAgICAgOiB3YWxsLnNlY3Rpb24gPj0gM1xuICAgICAgICAgID8gMHhmZmU2YjNcbiAgICAgICAgICA6IDB4YzhmNmZmO1xuICAgIGNvbnN0IHBhbmVsRW1pc3NpdmUgPSBpc0dvbGRcbiAgICAgID8gMHhmZmE2MDBcbiAgICAgIDogd2FsbC5zaGFwZUtpbmQgPT09ICdwYW5lbCdcbiAgICAgICAgPyAweDAwYTZiOFxuICAgICAgICA6IHdhbGwuc2VjdGlvbiA+PSAzXG4gICAgICAgICAgPyAweGNjNjYwMFxuICAgICAgICAgIDogMHgwMDg4OTk7XG5cbiAgICBjb25zdCBwYW5lbE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIG1hcDogd3QsXG4gICAgICBjb2xvcjogcGFuZWxDb2xvcixcbiAgICAgIGVtaXNzaXZlOiBwYW5lbEVtaXNzaXZlLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IGlzR29sZCA/IDAuNTYgOiAwLjMyLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuICAgIGNvbnN0IHBhbmVsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KHdhbGwudywgd2FsbC5oLCB3YWxsLmQpLCBwYW5lbE1hdCk7XG4gICAgcGFuZWwucG9zaXRpb24uc2V0KHdhbGwuY3gsIHdhbGwuY3ksIHdhbGwuY3opO1xuICAgIHBhbmVsLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHBhbmVsLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIHNjZW5lLmFkZChwYW5lbCk7XG5cbiAgICBjb25zdCB0cmltQ29sb3IgPSBpc0dvbGRcbiAgICAgID8gMHhmZmYzYTBcbiAgICAgIDogd2FsbC5zaGFwZUtpbmQgPT09ICdwYW5lbCdcbiAgICAgICAgPyAweDVhZmZmMFxuICAgICAgICA6IHdhbGwuc2VjdGlvbiA+PSAzXG4gICAgICAgICAgPyAweGZmYWEyYlxuICAgICAgICAgIDogMHhmZmZmZmY7XG4gICAgY29uc3QgdHJpbUVtaXNzaXZlID0gaXNHb2xkXG4gICAgICA/IDB4ZmZiODAwXG4gICAgICA6IHdhbGwuc2hhcGVLaW5kID09PSAncGFuZWwnXG4gICAgICAgID8gMHgwMGQ4ZmZcbiAgICAgICAgOiB3YWxsLnNlY3Rpb24gPj0gM1xuICAgICAgICAgID8gMHhmZjgwMDBcbiAgICAgICAgICA6IDB4ZDBmZmZmO1xuICAgIGNvbnN0IHRyaW1NYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogdHJpbUNvbG9yLFxuICAgICAgZW1pc3NpdmU6IHRyaW1FbWlzc2l2ZSxcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiBpc0dvbGQgPyAwLjY1IDogMC40OCxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMS4wLFxuICAgICAgZGVwdGhXcml0ZTogdHJ1ZSxcbiAgICB9KTtcblxuICAgIGNvbnN0IHN0cmlwR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KHdhbGwudyArIDAuMTgsIDAuMjYsIHdhbGwuZCArIDAuMTgpO1xuICAgIGNvbnN0IHRvcFN0cmlwID0gbmV3IFRIUkVFLk1lc2goc3RyaXBHZW8sIHRyaW1NYXQpO1xuICAgIHRvcFN0cmlwLnBvc2l0aW9uLnNldCh3YWxsLmN4LCB3YWxsLmN5ICsgd2FsbC5oICogMC41ICsgMC4xMiwgd2FsbC5jeik7XG4gICAgc2NlbmUuYWRkKHRvcFN0cmlwKTtcblxuICAgIGNvbnN0IGJvdFN0cmlwID0gbmV3IFRIUkVFLk1lc2goc3RyaXBHZW8sIHRyaW1NYXQpO1xuICAgIGJvdFN0cmlwLnBvc2l0aW9uLnNldCh3YWxsLmN4LCB3YWxsLmN5IC0gd2FsbC5oICogMC41IC0gMC4xMiwgd2FsbC5jeik7XG4gICAgc2NlbmUuYWRkKGJvdFN0cmlwKTtcblxuICAgIC8vIFJlZ2lzdGVyIGV2ZXJ5IHdhbGwgcGFuZWwgYXMgYSBjYW1lcmEgb2NjbHVkZXIgc28gd2FsbHMgYmxvY2tpbmcgS29oYWt1IHNtb290aGx5IGZhZGUgc2VtaS10cmFuc3BhcmVudCFcbiAgICBmbG9vck9jY2x1ZGVycy5wdXNoKHtcbiAgICAgIGlkOiB3YWxsLmlkLFxuICAgICAgc2VjdGlvbjogd2FsbC5zZWN0aW9uLFxuICAgICAgbWluWDogd2FsbC5jeCAtIHdhbGwudyAqIDAuNSxcbiAgICAgIG1heFg6IHdhbGwuY3ggKyB3YWxsLncgKiAwLjUsXG4gICAgICBtaW5ZOiB3YWxsLmN5IC0gd2FsbC5oICogMC41LFxuICAgICAgbWF4WTogd2FsbC5jeSArIHdhbGwuaCAqIDAuNSxcbiAgICAgIG1pblo6IHdhbGwuY3ogLSB3YWxsLmQgKiAwLjUsXG4gICAgICBtYXhaOiB3YWxsLmN6ICsgd2FsbC5kICogMC41LFxuICAgICAgbWF0ZXJpYWxzOiBbcGFuZWxNYXQsIHRyaW1NYXRdLFxuICAgICAgY3VycmVudE9wYWNpdHk6IDEuMCxcbiAgICAgIGlzV2FsbDogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gOS4gVEhJQ0sgU09GVCBTUElOTklORyBCQVJTIChcdTU2REVcdThFRTJcdTY4RDIpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3Qgc3Bpbm5pbmdCYXJNZXNoZXMgPSBuZXcgTWFwPHN0cmluZywgVEhSRUUuR3JvdXA+KCk7XG4gIGNvbnN0IGh1Yk1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmI4MjQsXG4gICAgZW1pc3NpdmU6IDB4ZmY3YTAwLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjMsXG4gIH0pO1xuICBjb25zdCBodWJDYXBNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweDAwYjhjNCB9KTtcbiAgY29uc3QgbG93QmFyTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIG1hcDogbG93QmFyVGV4LFxuICAgIGVtaXNzaXZlOiAweGZmNWUwMCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4yLFxuICB9KTtcbiAgY29uc3QgaGlnaEJhck1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBtYXA6IGhpZ2hCYXJUZXgsXG4gICAgZW1pc3NpdmU6IDB4MDBhOGI4LFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjIyLFxuICB9KTtcbiAgY29uc3QgYmFyVGlwTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZmZmZixcbiAgICBlbWlzc2l2ZTogMHhmZmU2ODAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNDUsXG4gIH0pO1xuXG4gIGZvciAoY29uc3QgYmFyIG9mIGNvdXJzZS5zcGlubmluZ0JhcnMpIHtcbiAgICBjb25zdCBiZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGJnLnBvc2l0aW9uLnNldChiYXIuY3gsIGJhci5jeSwgYmFyLmN6KTtcbiAgICBiZy5yb3RhdGlvbi55ID0gYmFyLmFuZ2xlO1xuXG4gICAgY29uc3QgcHlsb25IID0gTWF0aC5tYXgoMS4xLCBiYXIuY3kgLSAoYmFyLmJhc2VZID8/IGJhci5jeSAtIDAuNykgKyAwLjM1KTtcbiAgICBjb25zdCBodWIgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuNSwgMC42OCwgcHlsb25ILCAxNiksXG4gICAgICBodWJNYXRcbiAgICApO1xuICAgIGh1Yi5wb3NpdGlvbi55ID0gLXB5bG9uSCAqIDAuNSArIDAuMjU7XG4gICAgaHViLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIGJnLmFkZChodWIpO1xuXG4gICAgY29uc3QgY2FwID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuNTIsIDE0LCAxMCksIGh1YkNhcE1hdCk7XG4gICAgY2FwLnBvc2l0aW9uLnkgPSAwLjI4O1xuICAgIGNhcC5zY2FsZS55ID0gMC42O1xuICAgIGJnLmFkZChjYXApO1xuXG4gICAgY29uc3QgYmFyR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoYmFyLnJhZGl1cywgYmFyLnJhZGl1cywgYmFyLmxlbmd0aCwgMTYpO1xuICAgIGJhckdlby5yb3RhdGVaKE1hdGguUEkgLyAyKTtcbiAgICBjb25zdCBiYXJNZXNoID0gbmV3IFRIUkVFLk1lc2goYmFyR2VvLCBiYXIuaXNIaWdoQmFyID8gaGlnaEJhck1hdCA6IGxvd0Jhck1hdCk7XG4gICAgYmFyTWVzaC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBiZy5hZGQoYmFyTWVzaCk7XG5cbiAgICBjb25zdCB0aXBHZW8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoYmFyLnJhZGl1cyAqIDEuMTgsIDEyLCAxMCk7XG4gICAgZm9yIChjb25zdCBzZ24gb2YgWy0xLCAxXSkge1xuICAgICAgY29uc3QgdGlwID0gbmV3IFRIUkVFLk1lc2godGlwR2VvLCBiYXJUaXBNYXQpO1xuICAgICAgdGlwLnBvc2l0aW9uLnNldChzZ24gKiAoYmFyLmxlbmd0aCAqIDAuNSksIDAsIDApO1xuICAgICAgYmcuYWRkKHRpcCk7XG4gICAgfVxuXG4gICAgc2NlbmUuYWRkKGJnKTtcbiAgICBzcGlubmluZ0Jhck1lc2hlcy5zZXQoYmFyLmlkLCBiZyk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIDEwLiBTV0lOR0lORyBQRU5EVUxVTVMgKFx1NjMyRlx1MzA4QVx1NUI1MClcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCBwZW5kdWx1bU1lc2hlcyA9IG5ldyBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD4oKTtcbiAgY29uc3QgcGVuZFBvc3RNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweGU2ZjRmZiB9KTtcbiAgY29uc3QgcGVuZEFybU1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4MmEzYzU4IH0pO1xuICBjb25zdCBwZW5kQm9iTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmNWUyYixcbiAgICBlbWlzc2l2ZTogMHhmZjNkMDAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMjgsXG4gIH0pO1xuICBjb25zdCBwZW5kQmFuZE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmUwNGQsXG4gICAgZW1pc3NpdmU6IDB4ZmZiODAwLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjQsXG4gIH0pO1xuXG4gIGZvciAoY29uc3QgcGVuZCBvZiBjb3Vyc2UucGVuZHVsdW1zKSB7XG4gICAgY29uc3QgcG9zdEggPSBwZW5kLnBpdm90WSAtIHBlbmQuYmFzZVk7XG4gICAgY29uc3QgaGFsZlNwYW4gPSBwZW5kLmZyYW1lV2lkdGggKiAwLjU7XG4gICAgZm9yIChjb25zdCBzZ24gb2YgWy0xLCAxXSkge1xuICAgICAgY29uc3QgcG9zdCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjI0LCAwLjMsIHBvc3RILCAxMCksXG4gICAgICAgIHBlbmRQb3N0TWF0XG4gICAgICApO1xuICAgICAgcG9zdC5wb3NpdGlvbi5zZXQocGVuZC5waXZvdFggKyBzZ24gKiBoYWxmU3BhbiwgcGVuZC5iYXNlWSArIHBvc3RIICogMC41LCBwZW5kLnBpdm90Wik7XG4gICAgICBzY2VuZS5hZGQocG9zdCk7XG4gICAgfVxuICAgIGNvbnN0IGNyb3NzQmFyID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjIyLCAwLjIyLCBwZW5kLmZyYW1lV2lkdGggKyAwLjUsIDEwKSxcbiAgICAgIHBlbmRQb3N0TWF0XG4gICAgKTtcbiAgICBjcm9zc0Jhci5yb3RhdGlvbi56ID0gTWF0aC5QSSAvIDI7XG4gICAgY3Jvc3NCYXIucG9zaXRpb24uc2V0KHBlbmQucGl2b3RYLCBwZW5kLnBpdm90WSwgcGVuZC5waXZvdFopO1xuICAgIHNjZW5lLmFkZChjcm9zc0Jhcik7XG5cbiAgICBjb25zdCBwaXZvdEdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgcGl2b3RHcm91cC5wb3NpdGlvbi5zZXQocGVuZC5waXZvdFgsIHBlbmQucGl2b3RZLCBwZW5kLnBpdm90Wik7XG4gICAgcGl2b3RHcm91cC5yb3RhdGlvbi56ID0gcGVuZC5hbmdsZTtcblxuICAgIGNvbnN0IGFybSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xMiwgMC4xMiwgcGVuZC5hcm1MZW5ndGgsIDEwKSxcbiAgICAgIHBlbmRBcm1NYXRcbiAgICApO1xuICAgIGFybS5wb3NpdGlvbi55ID0gLXBlbmQuYXJtTGVuZ3RoICogMC41O1xuICAgIHBpdm90R3JvdXAuYWRkKGFybSk7XG5cbiAgICBjb25zdCBib2IgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeShwZW5kLmJvYlJhZGl1cywgMTgsIDE0KSxcbiAgICAgIHBlbmRCb2JNYXRcbiAgICApO1xuICAgIGJvYi5wb3NpdGlvbi55ID0gLXBlbmQuYXJtTGVuZ3RoO1xuICAgIGJvYi5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICBwaXZvdEdyb3VwLmFkZChib2IpO1xuXG4gICAgY29uc3QgYmFuZCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkocGVuZC5ib2JSYWRpdXMgKiAwLjk2LCAwLjE0LCA4LCAyMCksXG4gICAgICBwZW5kQmFuZE1hdFxuICAgICk7XG4gICAgYmFuZC5wb3NpdGlvbi55ID0gLXBlbmQuYXJtTGVuZ3RoO1xuICAgIHBpdm90R3JvdXAuYWRkKGJhbmQpO1xuXG4gICAgc2NlbmUuYWRkKHBpdm90R3JvdXApO1xuICAgIHBlbmR1bHVtTWVzaGVzLnNldChwZW5kLmlkLCBwaXZvdEdyb3VwKTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMTEuIFJPVEFUSU5HIFNLWS1CUklER0UgUExBVEZPUk1TIChcdTU2REVcdThFRTJcdTZBNEIpXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3Qgcm90UGxhdE1lc2hlcyA9IG5ldyBNYXA8c3RyaW5nLCBUSFJFRS5Hcm91cD4oKTtcbiAgY29uc3Qgcm90SHViTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmOWEyZSxcbiAgICBlbWlzc2l2ZTogMHhmZjZhMDAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuMjUsXG4gIH0pO1xuXG4gIGZvciAoY29uc3QgcnAgb2YgY291cnNlLnJvdGF0aW5nUGxhdGZvcm1zKSB7XG4gICAgY29uc3QgcmcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICByZy5wb3NpdGlvbi5zZXQocnAuY3gsIHJwLnRvcFksIHJwLmN6KTtcbiAgICByZy5yb3RhdGlvbi55ID0gcnAuYW5nbGU7XG5cbiAgICBjb25zdCBkZWNrVGV4ID0gcm9vZlRleC5jbG9uZSgpO1xuICAgIGRlY2tUZXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIGRlY2tUZXgucmVwZWF0LnNldChNYXRoLm1heCgxLCBycC5sZW5ndGggLyAzLjIpLCBNYXRoLm1heCgxLCBycC53aWR0aCAvIDMuMikpO1xuICAgIGNvbnN0IGRlY2tNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgICBtYXA6IGRlY2tUZXgsXG4gICAgICBjb2xvcjogMHhlNmZmZmYsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDEuMCxcbiAgICAgIGRlcHRoV3JpdGU6IHRydWUsXG4gICAgfSk7XG4gICAgY29uc3QgcmFpbE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGZmOWEyZSxcbiAgICAgIGVtaXNzaXZlOiAweGZmNmEwMCxcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjM1LFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgICBkZXB0aFdyaXRlOiB0cnVlLFxuICAgIH0pO1xuICAgIGNvbnN0IHRpcEdsb3dNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAxLjAsXG4gICAgfSk7XG5cbiAgICBjb25zdCBkZWNrID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBjcmVhdGVSb3VuZGVkU2xhYkdlb21ldHJ5KHJwLmxlbmd0aCwgcnAudGhpY2tuZXNzLCBycC53aWR0aCwgMS4yKSxcbiAgICAgIGRlY2tNYXRcbiAgICApO1xuICAgIGRlY2sucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgZGVjay5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICByZy5hZGQoZGVjayk7XG5cbiAgICBjb25zdCByYWlsR2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KHJwLmxlbmd0aCAtIDEuNCwgMC4yNCwgMC4yNCk7XG4gICAgZm9yIChjb25zdCBzZ24gb2YgWy0xLCAxXSkge1xuICAgICAgY29uc3QgcmFpbCA9IG5ldyBUSFJFRS5NZXNoKHJhaWxHZW8sIHJhaWxNYXQpO1xuICAgICAgcmFpbC5wb3NpdGlvbi5zZXQoMCwgLTAuMTYsIHNnbiAqIChycC53aWR0aCAqIDAuNSArIDAuMDQpKTtcbiAgICAgIHJnLmFkZChyYWlsKTtcbiAgICB9XG5cbiAgICBjb25zdCB0aXBHZW8gPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC40MiwgMC4yMiwgcnAud2lkdGggLSAwLjYpO1xuICAgIGZvciAoY29uc3Qgc2duIG9mIFstMSwgMV0pIHtcbiAgICAgIGNvbnN0IHRpcCA9IG5ldyBUSFJFRS5NZXNoKHRpcEdlbywgdGlwR2xvd01hdCk7XG4gICAgICB0aXAucG9zaXRpb24uc2V0KHNnbiAqIChycC5sZW5ndGggKiAwLjUgLSAwLjQ1KSwgLTAuMDYsIDApO1xuICAgICAgcmcuYWRkKHRpcCk7XG4gICAgfVxuXG4gICAgY29uc3QgY2VudGVySHViID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMS40LCAxLjgsIDEuMiwgMTYpLCByb3RIdWJNYXQpO1xuICAgIGNlbnRlckh1Yi5wb3NpdGlvbi55ID0gLXJwLnRoaWNrbmVzcyAtIDAuNjtcbiAgICByZy5hZGQoY2VudGVySHViKTtcblxuICAgIHNjZW5lLmFkZChyZyk7XG4gICAgcm90UGxhdE1lc2hlcy5zZXQocnAuaWQsIHJnKTtcblxuICAgIGNvbnN0IGhhbGZTcGFuID0gcnAubGVuZ3RoICogMC41O1xuICAgIGZsb29yT2NjbHVkZXJzLnB1c2goe1xuICAgICAgaWQ6IHJwLmlkLFxuICAgICAgc2VjdGlvbjogcnAuc2VjdGlvbixcbiAgICAgIG1pblg6IHJwLmN4IC0gaGFsZlNwYW4sXG4gICAgICBtYXhYOiBycC5jeCArIGhhbGZTcGFuLFxuICAgICAgbWluWTogcnAudG9wWSAtIHJwLnRoaWNrbmVzcyAtIDAuMixcbiAgICAgIG1heFk6IHJwLnRvcFkgKyAwLjEsXG4gICAgICBtaW5aOiBycC5jeiAtIGhhbGZTcGFuLFxuICAgICAgbWF4WjogcnAuY3ogKyBoYWxmU3BhbixcbiAgICAgIG1hdGVyaWFsczogW2RlY2tNYXQsIHJhaWxNYXQsIHRpcEdsb3dNYXRdLFxuICAgICAgY3VycmVudE9wYWNpdHk6IDEuMCxcbiAgICB9KTtcbiAgfVxuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMTIuIFNQUklORyBKVU1QIFBBRFMgKFx1MzA3MFx1MzA2RFx1NUU4QSArIFx1OUFEOFx1N0E3QVx1MzBCOFx1MzBFM1x1MzBGM1x1MzBEN1x1NTNGMClcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCBqdW1wUGFkUmluZ3M6IFRIUkVFLk1lc2hbXSA9IFtdO1xuICBjb25zdCBwYWRCYXNlTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHhmZjhjMWEgfSk7XG4gIGNvbnN0IHBhZFRvcE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHgxNmUwZTAsXG4gICAgZW1pc3NpdmU6IDB4MDBjOGQ4LFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjU1LFxuICB9KTtcbiAgY29uc3QgcGFkUmluZ01hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gIH0pO1xuICBjb25zdCBza3lQYWRCYXNlTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZDcwMCxcbiAgICBlbWlzc2l2ZTogMHhmZjk4MDAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNTIsXG4gIH0pO1xuICBjb25zdCBza3lQYWRUb3BNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmY1ZmE4LFxuICAgIGVtaXNzaXZlOiAweGZmMmE4OCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC43MixcbiAgfSk7XG4gIGNvbnN0IHNreVBhZEZpbmFsVG9wTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZTQ1ZSxcbiAgICBlbWlzc2l2ZTogMHhmZjNiOWEsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuODgsXG4gIH0pO1xuICBjb25zdCBza3lQYWRDcnlzdGFsTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgIGNvbG9yOiAweGZmZjBhMCxcbiAgICBlbWlzc2l2ZTogMHhmZmI4MDAsXG4gICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNjUsXG4gIH0pO1xuICBjb25zdCBza3lQYWRIYWxvTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmU4NzAsXG4gICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgfSk7XG5cbiAgZm9yIChjb25zdCBwYWQgb2YgY291cnNlLmp1bXBQYWRzKSB7XG4gICAgY29uc3QgZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGcucG9zaXRpb24uc2V0KHBhZC54LCBwYWQueSwgcGFkLnopO1xuXG4gICAgY29uc3QgaXNTa3kgPSBCb29sZWFuKHBhZC5pc1NreVBhZCk7XG4gICAgY29uc3QgaXNGaW5hbCA9IEJvb2xlYW4ocGFkLmlzRmluYWxTa3lQYWQpO1xuXG4gICAgY29uc3QgYmFzZSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkocGFkLnJhZGl1cywgcGFkLnJhZGl1cyAqIDEuMTIsIGlzU2t5ID8gMC4zNiA6IDAuMjYsIDI0KSxcbiAgICAgIGlzU2t5ID8gc2t5UGFkQmFzZU1hdCA6IHBhZEJhc2VNYXRcbiAgICApO1xuICAgIGJhc2UucG9zaXRpb24ueSA9IGlzU2t5ID8gMC4wOCA6IDAuMTM7XG4gICAgZy5hZGQoYmFzZSk7XG5cbiAgICBjb25zdCB0b3AgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KHBhZC5yYWRpdXMgKiAwLjg0LCBwYWQucmFkaXVzICogMC44NCwgMC4xOCwgMjQpLFxuICAgICAgaXNGaW5hbCA/IHNreVBhZEZpbmFsVG9wTWF0IDogaXNTa3kgPyBza3lQYWRUb3BNYXQgOiBwYWRUb3BNYXRcbiAgICApO1xuICAgIHRvcC5wb3NpdGlvbi55ID0gaXNTa3kgPyAwLjI4IDogMC4yODtcbiAgICBnLmFkZCh0b3ApO1xuXG4gICAgaWYgKGlzU2t5ICYmIHBhZC55ID4gY291cnNlLmZsb29ySGVpZ2h0c1s0XSArIDAuNSkge1xuICAgICAgLy8gR2xvd2luZyBjcnlzdGFsIHRocnVzdGVyIHVuZGVyc2lkZSBzbyBmbG9hdGluZyBza3kganVtcCBwYWRzIGxvb2sgaWNvbmljIGZyb20gYmVsb3chXG4gICAgICBjb25zdCBjcnlzdGFsID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICAgIG5ldyBUSFJFRS5Db25lR2VvbWV0cnkocGFkLnJhZGl1cyAqIDAuNzgsIDEuMzUsIDE2KSxcbiAgICAgICAgc2t5UGFkQ3J5c3RhbE1hdFxuICAgICAgKTtcbiAgICAgIGNyeXN0YWwucm90YXRpb24ueCA9IE1hdGguUEk7XG4gICAgICBjcnlzdGFsLnBvc2l0aW9uLnkgPSAtMC43ODtcbiAgICAgIGcuYWRkKGNyeXN0YWwpO1xuXG4gICAgICAvLyBPdXRlciBnb2xkZW4gcmluZyB0cmltXG4gICAgICBjb25zdCByaW0gPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgICAgbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkocGFkLnJhZGl1cyAqIDEuMDUsIGlzRmluYWwgPyAwLjIyIDogMC4xNCwgMTAsIDI4KSxcbiAgICAgICAgc2t5UGFkQmFzZU1hdFxuICAgICAgKTtcbiAgICAgIHJpbS5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgICByaW0ucG9zaXRpb24ueSA9IDAuMTI7XG4gICAgICBnLmFkZChyaW0pO1xuICAgIH1cblxuICAgIGNvbnN0IGhhbG8gPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5SaW5nR2VvbWV0cnkocGFkLnJhZGl1cyAqIDAuNjIsIHBhZC5yYWRpdXMgKiAoaXNGaW5hbCA/IDEuMDggOiAwLjkyKSwgMjQpLFxuICAgICAgaXNTa3kgPyBza3lQYWRIYWxvTWF0IDogcGFkUmluZ01hdFxuICAgICk7XG4gICAgaGFsby5yb3RhdGlvbi54ID0gLU1hdGguUEkgLyAyO1xuICAgIGhhbG8ucG9zaXRpb24ueSA9IDAuMzg7XG4gICAgaGFsby51c2VyRGF0YS5iYXNlWSA9IDAuMzg7XG4gICAgaGFsby51c2VyRGF0YS5waGFzZSA9IChwYWQueCArIHBhZC56KSAqIDAuMjU7XG4gICAgZy5hZGQoaGFsbyk7XG4gICAganVtcFBhZFJpbmdzLnB1c2goaGFsbyk7XG5cbiAgICBzY2VuZS5hZGQoZyk7XG4gIH1cblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIDEyLjUgR0lBTlQgR0xPV0lORyBIRUFSVCBSSU5HICh6ID0gLTQ2NW0pLCBHT0xERU4gR1VJREUgUEFSVElDTEVTICYgQ0VMRUJSQVRJT04gVkZYXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgY29uc3QgaHIgPSBjb3Vyc2UuaGVhcnRSaW5nO1xuICBjb25zdCBoZWFydEdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIGhlYXJ0R3JvdXAucG9zaXRpb24uc2V0KGhyLngsIGhyLnksIGhyLnopO1xuXG4gIC8vIEJ1aWxkIHNtb290aCBwYXJhbWV0cmljIGhlYXJ0IGN1cnZlIGluIFhZIHBsYW5lXG4gIGNvbnN0IGhlYXJ0UHRzOiBUSFJFRS5WZWN0b3IzW10gPSBbXTtcbiAgY29uc3QgaGVhcnRTYW1wbGVzID0gNjQ7XG4gIGNvbnN0IGhlYXJ0U2NhbGUgPSAwLjQ4O1xuICBmb3IgKGxldCBpID0gMDsgaSA8IGhlYXJ0U2FtcGxlczsgaSsrKSB7XG4gICAgY29uc3QgdCA9IChpIC8gaGVhcnRTYW1wbGVzKSAqIE1hdGguUEkgKiAyO1xuICAgIGNvbnN0IGh4ID0gMTYgKiBNYXRoLnBvdyhNYXRoLnNpbih0KSwgMykgKiBoZWFydFNjYWxlO1xuICAgIGNvbnN0IGh5ID1cbiAgICAgICgxMyAqIE1hdGguY29zKHQpIC0gNSAqIE1hdGguY29zKDIgKiB0KSAtIDIgKiBNYXRoLmNvcygzICogdCkgLSBNYXRoLmNvcyg0ICogdCkpICpcbiAgICAgIGhlYXJ0U2NhbGUgK1xuICAgICAgMC44NTtcbiAgICBoZWFydFB0cy5wdXNoKG5ldyBUSFJFRS5WZWN0b3IzKGh4LCBoeSwgMCkpO1xuICB9XG4gIGNvbnN0IGhlYXJ0Q3VydmUgPSBuZXcgVEhSRUUuQ2F0bXVsbFJvbUN1cnZlMyhoZWFydFB0cywgdHJ1ZSk7XG4gIGNvbnN0IGhlYXJ0VHViZUdlbyA9IG5ldyBUSFJFRS5UdWJlR2VvbWV0cnkoaGVhcnRDdXJ2ZSwgOTYsIDAuNzIsIDEyLCB0cnVlKTtcbiAgY29uc3QgaGVhcnRNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmY1ZmE4LFxuICAgIGVtaXNzaXZlOiAweGZmMWU4YSxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC45NSxcbiAgfSk7XG4gIGNvbnN0IGhlYXJ0TWVzaCA9IG5ldyBUSFJFRS5NZXNoKGhlYXJ0VHViZUdlbywgaGVhcnRNYXQpO1xuICBoZWFydEdyb3VwLmFkZChoZWFydE1lc2gpO1xuXG4gIC8vIE91dGVyIGdvbGRlbiBhY2NlbnQgaGVhcnQgaGFsb1xuICBjb25zdCBoZWFydE91dGVyUHRzID0gaGVhcnRQdHMubWFwKCh2KSA9PiBuZXcgVEhSRUUuVmVjdG9yMyh2LnggKiAxLjEyLCB2LnkgKiAxLjEyLCAwKSk7XG4gIGNvbnN0IGhlYXJ0T3V0ZXJDdXJ2ZSA9IG5ldyBUSFJFRS5DYXRtdWxsUm9tQ3VydmUzKGhlYXJ0T3V0ZXJQdHMsIHRydWUpO1xuICBjb25zdCBoZWFydE91dGVyR2VvID0gbmV3IFRIUkVFLlR1YmVHZW9tZXRyeShoZWFydE91dGVyQ3VydmUsIDg0LCAwLjI2LCAxMCwgdHJ1ZSk7XG4gIGNvbnN0IGhlYXJ0R29sZE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZmU4NjYsXG4gICAgZW1pc3NpdmU6IDB4ZmZiODAwLFxuICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjksXG4gIH0pO1xuICBjb25zdCBoZWFydE91dGVyTWVzaCA9IG5ldyBUSFJFRS5NZXNoKGhlYXJ0T3V0ZXJHZW8sIGhlYXJ0R29sZE1hdCk7XG4gIGhlYXJ0R3JvdXAuYWRkKGhlYXJ0T3V0ZXJNZXNoKTtcblxuICAvLyBTaGltbWVyaW5nIHRyYW5zbHVjZW50IGlubmVyIGhlYXJ0IHBvcnRhbCB2ZWlsIHNvIHRoZSBoZWFydCBzaWxob3VldHRlIHJlYWRzIGNsZWFybHkgZnJvbSBmYXIgYXdheSFcbiAgY29uc3QgaGVhcnRTaGFwZSA9IG5ldyBUSFJFRS5TaGFwZSgpO1xuICBoZWFydFB0cy5mb3JFYWNoKCh2LCBpZHgpID0+IHtcbiAgICBpZiAoaWR4ID09PSAwKSBoZWFydFNoYXBlLm1vdmVUbyh2LnggKiAwLjkyLCB2LnkgKiAwLjkyKTtcbiAgICBlbHNlIGhlYXJ0U2hhcGUubGluZVRvKHYueCAqIDAuOTIsIHYueSAqIDAuOTIpO1xuICB9KTtcbiAgaGVhcnRTaGFwZS5jbG9zZVBhdGgoKTtcbiAgY29uc3QgaGVhcnRWZWlsTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHhmZjg1YzgsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC4xNixcbiAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICB9KTtcbiAgY29uc3QgaGVhcnRWZWlsID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNoYXBlR2VvbWV0cnkoaGVhcnRTaGFwZSksIGhlYXJ0VmVpbE1hdCk7XG4gIGhlYXJ0R3JvdXAuYWRkKGhlYXJ0VmVpbCk7XG4gIHNjZW5lLmFkZChoZWFydEdyb3VwKTtcblxuICAvLyBHb2xkZW4gcGFyYWJvbGljIGd1aWRlIHBhcnRpY2xlcyBsZWFkaW5nIGFsb25nIGV2ZXJ5IHNreS1wYWQgYXJjIHJpZ2h0IHRocm91Z2ggdGhlIEhlYXJ0IFJpbmchXG4gIGludGVyZmFjZSBHdWlkZU9yYiB7XG4gICAgbWVzaDogVEhSRUUuTWVzaDtcbiAgICBhcmNJZHg6IG51bWJlcjtcbiAgICBiYXNlRnJhYzogbnVtYmVyO1xuICAgIGlzSGVhcnRBcmM6IGJvb2xlYW47XG4gIH1cbiAgY29uc3QgZ3VpZGVPcmJzOiBHdWlkZU9yYltdID0gW107XG4gIGNvbnN0IGd1aWRlR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgY29uc3QgZ3VpZGVPcmJHZW8gPSBuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuMzYsIDApO1xuICBjb25zdCBndWlkZUdvbGRNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmU0NGQgfSk7XG4gIGNvbnN0IGd1aWRlUGlua0dvbGRNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmQyN2EgfSk7XG5cbiAgY291cnNlLnNreUd1aWRlQXJjcy5mb3JFYWNoKChhcmMsIGFyY0lkeCkgPT4ge1xuICAgIGNvbnN0IGNvdW50ID0gYXJjLmlzSGVhcnRBcmMgPyAxNiA6IDEwO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgbSA9IG5ldyBUSFJFRS5NZXNoKGd1aWRlT3JiR2VvLCBhcmMuaXNIZWFydEFyYyA/IGd1aWRlUGlua0dvbGRNYXQgOiBndWlkZUdvbGRNYXQpO1xuICAgICAgZ3VpZGVHcm91cC5hZGQobSk7XG4gICAgICBndWlkZU9yYnMucHVzaCh7XG4gICAgICAgIG1lc2g6IG0sXG4gICAgICAgIGFyY0lkeCxcbiAgICAgICAgYmFzZUZyYWM6IGkgLyBjb3VudCxcbiAgICAgICAgaXNIZWFydEFyYzogQm9vbGVhbihhcmMuaXNIZWFydEFyYyksXG4gICAgICB9KTtcbiAgICB9XG4gIH0pO1xuICBzY2VuZS5hZGQoZ3VpZGVHcm91cCk7XG5cbiAgLy8gUHJlLXdhcm1lZCAzRCBIZWFydCBDZWxlYnJhdGlvbiBQYXJ0aWNsZSBCdXJzdCAoemVybyBydW50aW1lIGFsbG9jYXRpb25zIC8gc2hhZGVyIHJlY29tcGlsZXMhKVxuICBpbnRlcmZhY2UgQ2VsZWJQYXJ0aWNsZSB7XG4gICAgbWVzaDogVEhSRUUuTWVzaDtcbiAgICB2eDogbnVtYmVyO1xuICAgIHZ5OiBudW1iZXI7XG4gICAgdno6IG51bWJlcjtcbiAgICByb3RTcGVlZDogbnVtYmVyO1xuICAgIGxpZmU6IG51bWJlcjtcbiAgICBtYXhMaWZlOiBudW1iZXI7XG4gIH1cbiAgY29uc3QgY2VsZWJQYXJ0aWNsZXM6IENlbGViUGFydGljbGVbXSA9IFtdO1xuICBjb25zdCBjZWxlYkdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gIGNvbnN0IGNlbGViR2VvID0gbmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjQ1LCAwKTtcbiAgY29uc3QgY2VsZWJDb2xvcnMgPSBbMHhmZjRmYTMsIDB4ZmZlMDRkLCAweDAwZjBmZiwgMHhmZmZmZmYsIDB4ZmY4YzI0XTtcbiAgY29uc3QgY2VsZWJNYXRzID0gY2VsZWJDb2xvcnMubWFwKChjKSA9PiBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogYyB9KSk7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNjQ7IGkrKykge1xuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChjZWxlYkdlbywgY2VsZWJNYXRzW2kgJSBjZWxlYk1hdHMubGVuZ3RoXSk7XG4gICAgbWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgY2VsZWJHcm91cC5hZGQobWVzaCk7XG4gICAgY2VsZWJQYXJ0aWNsZXMucHVzaCh7XG4gICAgICBtZXNoLFxuICAgICAgdng6IDAsXG4gICAgICB2eTogMCxcbiAgICAgIHZ6OiAwLFxuICAgICAgcm90U3BlZWQ6IDAsXG4gICAgICBsaWZlOiAwLFxuICAgICAgbWF4TGlmZTogMS42LFxuICAgIH0pO1xuICB9XG4gIHNjZW5lLmFkZChjZWxlYkdyb3VwKTtcblxuICBjb25zdCB0cmlnZ2VySGVhcnRDZWxlYnJhdGlvbiA9ICh4OiBudW1iZXIsIHk6IG51bWJlciwgejogbnVtYmVyKSA9PiB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjZWxlYlBhcnRpY2xlcy5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgY3AgPSBjZWxlYlBhcnRpY2xlc1tpXTtcbiAgICAgIGNvbnN0IGFuZ2xlID0gKGkgLyBjZWxlYlBhcnRpY2xlcy5sZW5ndGgpICogTWF0aC5QSSAqIDIgKyAoaSAlIDUpICogMC4yMztcbiAgICAgIGNvbnN0IGVsZXYgPSAoKGkgJSA5KSAtIDQpICogMC4yNDtcbiAgICAgIGNvbnN0IHNwZWVkID0gMTAgKyAoaSAlIDcpICogMi44O1xuICAgICAgY3AubWVzaC5wb3NpdGlvbi5zZXQoeCwgeSArIDEuMCwgeik7XG4gICAgICBjcC5tZXNoLnZpc2libGUgPSB0cnVlO1xuICAgICAgY3AubWVzaC5zY2FsZS5zZXRTY2FsYXIoMS4xICsgKGkgJSA0KSAqIDAuMzIpO1xuICAgICAgY3AudnggPSBNYXRoLmNvcyhhbmdsZSkgKiBNYXRoLmNvcyhlbGV2KSAqIHNwZWVkO1xuICAgICAgY3AudnkgPSBNYXRoLnNpbihlbGV2KSAqIHNwZWVkICsgNy41O1xuICAgICAgY3AudnogPSBNYXRoLnNpbihhbmdsZSkgKiBNYXRoLmNvcyhlbGV2KSAqIHNwZWVkIC0gNi4wO1xuICAgICAgY3Aucm90U3BlZWQgPSA1LjAgKyAoaSAlIDYpICogMS40O1xuICAgICAgY3AubWF4TGlmZSA9IDEuNCArIChpICUgNSkgKiAwLjI1O1xuICAgICAgY3AubGlmZSA9IGNwLm1heExpZmU7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IHVwZGF0ZVNreUVmZmVjdHMgPSAod29ybGRUaW1lOiBudW1iZXIsIGR0OiBudW1iZXIsIGhlYXJ0Q2xlYXJlZDogYm9vbGVhbikgPT4ge1xuICAgIC8vIEdlbnRsZSBwdWxzZSBvbiB0aGUgZ2lhbnQgZ2xvd2luZyBIZWFydCBSaW5nXG4gICAgY29uc3QgcHVsc2UgPSAxLjAgKyBNYXRoLnNpbih3b3JsZFRpbWUgKiAzLjQpICogMC4wMzI7XG4gICAgaGVhcnRHcm91cC5zY2FsZS5zZXQocHVsc2UsIHB1bHNlLCAxLjApO1xuICAgIGlmIChoZWFydENsZWFyZWQpIHtcbiAgICAgIGhlYXJ0TWF0LmNvbG9yLnNldEhleCgweGZmZTg3MCk7XG4gICAgICBoZWFydE1hdC5lbWlzc2l2ZS5zZXRIZXgoMHhmZmI4MDApO1xuICAgICAgaGVhcnRNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSAxLjE1ICsgTWF0aC5zaW4od29ybGRUaW1lICogMTAuMCkgKiAwLjI7XG4gICAgICBoZWFydFZlaWxNYXQuY29sb3Iuc2V0SGV4KDB4ZmZmMDgwKTtcbiAgICAgIGhlYXJ0VmVpbE1hdC5vcGFjaXR5ID0gMC4yODtcbiAgICB9IGVsc2Uge1xuICAgICAgaGVhcnRNYXQuY29sb3Iuc2V0SGV4KDB4ZmY1ZmE4KTtcbiAgICAgIGhlYXJ0TWF0LmVtaXNzaXZlLnNldEhleCgweGZmMWU4YSk7XG4gICAgICBoZWFydE1hdC5lbWlzc2l2ZUludGVuc2l0eSA9IDAuOTIgKyBNYXRoLnNpbih3b3JsZFRpbWUgKiA0LjUpICogMC4xNDtcbiAgICAgIGhlYXJ0VmVpbE1hdC5jb2xvci5zZXRIZXgoMHhmZjg1YzgpO1xuICAgICAgaGVhcnRWZWlsTWF0Lm9wYWNpdHkgPSAwLjE1ICsgTWF0aC5zaW4od29ybGRUaW1lICogMy4yKSAqIDAuMDQ7XG4gICAgfVxuXG4gICAgLy8gRmxvdyBnb2xkZW4gZ3VpZGUgcGFydGljbGVzIGFsb25nIHRoZSBleGFjdCBwaHlzaWNzIHBhcmFib2xhcyAodl9md2QgPSAxNiBtL3MsIGcgPSAyNiBtL3NcdTAwQjIpXG4gICAgZm9yIChjb25zdCBvcmIgb2YgZ3VpZGVPcmJzKSB7XG4gICAgICBjb25zdCBhcmMgPSBjb3Vyc2Uuc2t5R3VpZGVBcmNzW29yYi5hcmNJZHhdO1xuICAgICAgY29uc3QgZmxvd1NwZWVkID0gb3JiLmlzSGVhcnRBcmMgPyAwLjM0IDogMC40MjtcbiAgICAgIGNvbnN0IGZyYWMgPSAob3JiLmJhc2VGcmFjICsgd29ybGRUaW1lICogZmxvd1NwZWVkKSAlIDEuMDtcbiAgICAgIGNvbnN0IHQgPSBmcmFjICogYXJjLmR1cmF0aW9uO1xuICAgICAgY29uc3QgZ3ggPSBhcmMuZnJvbVg7XG4gICAgICBjb25zdCBneSA9IGFyYy5mcm9tWSArIGFyYy5sYXVuY2hWeSAqIHQgLSAxMy4wICogdCAqIHQgLSAwLjIxNyAqIHQ7XG4gICAgICBjb25zdCBneiA9IGFyYy5mcm9tWiAtIDE2LjAgKiB0O1xuICAgICAgb3JiLm1lc2gucG9zaXRpb24uc2V0KGd4LCBneSArIDAuNSwgZ3opO1xuICAgICAgb3JiLm1lc2gucm90YXRpb24ueSA9IHdvcmxkVGltZSAqIDMuMiArIG9yYi5iYXNlRnJhYyAqIDYuMjg7XG4gICAgICBvcmIubWVzaC5yb3RhdGlvbi54ID0gd29ybGRUaW1lICogMi4xO1xuICAgICAgY29uc3Qgc2MgPSAob3JiLmlzSGVhcnRBcmMgPyAxLjE4IDogMC45MikgKiAoMC43NSArIDAuMzUgKiBNYXRoLnNpbihmcmFjICogTWF0aC5QSSkpO1xuICAgICAgb3JiLm1lc2guc2NhbGUuc2V0U2NhbGFyKHNjKTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgY2VsZWJyYXRpb24gYnVyc3QgcGFydGljbGVzXG4gICAgZm9yIChjb25zdCBjcCBvZiBjZWxlYlBhcnRpY2xlcykge1xuICAgICAgaWYgKGNwLmxpZmUgPD0gMCkgY29udGludWU7XG4gICAgICBjcC5saWZlIC09IGR0O1xuICAgICAgaWYgKGNwLmxpZmUgPD0gMCkge1xuICAgICAgICBjcC5tZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG4gICAgICBjcC52eSAtPSAxNC4wICogZHQ7XG4gICAgICBjcC5tZXNoLnBvc2l0aW9uLnggKz0gY3AudnggKiBkdDtcbiAgICAgIGNwLm1lc2gucG9zaXRpb24ueSArPSBjcC52eSAqIGR0O1xuICAgICAgY3AubWVzaC5wb3NpdGlvbi56ICs9IGNwLnZ6ICogZHQ7XG4gICAgICBjcC5tZXNoLnJvdGF0aW9uLnggKz0gY3Aucm90U3BlZWQgKiBkdDtcbiAgICAgIGNwLm1lc2gucm90YXRpb24ueSArPSBjcC5yb3RTcGVlZCAqIDAuOCAqIGR0O1xuICAgICAgY29uc3QgZmFkZSA9IE1hdGgubWF4KDAuMDEsIGNwLmxpZmUgLyBjcC5tYXhMaWZlKTtcbiAgICAgIGNwLm1lc2guc2NhbGUuc2V0U2NhbGFyKGZhZGUgKiAxLjM1KTtcbiAgICB9XG4gIH07XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAxMy4gR1JBTkQgNS1MQVlFUiBQQVJBTExFTCBHT0FMIExJTkUgR0FURSAoeiA9IGNvdXJzZS5nb2FsWilcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBidWlsZFBhcmFsbGVsR29hbEdhdGUoc2NlbmUsIGNvdXJzZSwgY2hlY2tlclRleCwgZ29hbEJlYWNvbnMpO1xuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMTQuIE1PVklORyBMSUZUUyAmIENIRUNLUE9JTlQgUklOR1MgKGtlcHQgZm9yIGludGVyZmFjZSBjb21wYXRpYmlsaXR5KVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGNvbnN0IGxpZnRNZXNoZXMgPSBuZXcgTWFwPHN0cmluZywgVEhSRUUuR3JvdXA+KCk7XG4gIGNvbnN0IGNoZWNrcG9pbnRSaW5ncyA9IG5ldyBNYXA8bnVtYmVyLCBUSFJFRS5NZXNoPigpO1xuXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgLy8gMTUuIFdISVRFIEdVSURFIEFSUk9XUyAmIDNEIFNJR05CT0FSRFNcbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICBjb25zdCBhcnJvd3NHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICBjb25zdCBhcnJvd1NoYXBlID0gbmV3IFRIUkVFLlNoYXBlKCk7XG4gIGFycm93U2hhcGUubW92ZVRvKDAsIDAuOTIpO1xuICBhcnJvd1NoYXBlLmxpbmVUbygwLjc4LCAtMC4xOCk7XG4gIGFycm93U2hhcGUubGluZVRvKDAuMzIsIC0wLjE4KTtcbiAgYXJyb3dTaGFwZS5saW5lVG8oMC4zMiwgLTAuNzgpO1xuICBhcnJvd1NoYXBlLmxpbmVUbygtMC4zMiwgLTAuNzgpO1xuICBhcnJvd1NoYXBlLmxpbmVUbygtMC4zMiwgLTAuMTgpO1xuICBhcnJvd1NoYXBlLmxpbmVUbygtMC43OCwgLTAuMTgpO1xuICBhcnJvd1NoYXBlLmNsb3NlUGF0aCgpO1xuXG4gIGNvbnN0IGFycm93R2VvID0gbmV3IFRIUkVFLkV4dHJ1ZGVHZW9tZXRyeShhcnJvd1NoYXBlLCB7XG4gICAgZGVwdGg6IDAuMixcbiAgICBiZXZlbEVuYWJsZWQ6IHRydWUsXG4gICAgYmV2ZWxUaGlja25lc3M6IDAuMDQsXG4gICAgYmV2ZWxTaXplOiAwLjA0LFxuICAgIGJldmVsU2VnbWVudHM6IDIsXG4gIH0pO1xuICBhcnJvd0dlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gIGFycm93R2VvLmNlbnRlcigpO1xuXG4gIGNvbnN0IHdoaXRlQXJyb3dNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgIGVtaXNzaXZlOiAweGZmZmZmZixcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC43MixcbiAgfSk7XG5cbiAgZm9yIChjb25zdCBhIG9mIGNvdXJzZS5hcnJvd3MpIHtcbiAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2goYXJyb3dHZW8sIHdoaXRlQXJyb3dNYXQpO1xuICAgIG1lc2gucG9zaXRpb24uc2V0KGEueCwgYS55LCBhLnopO1xuICAgIG1lc2gucm90YXRpb24ub3JkZXIgPSAnWVhaJztcbiAgICBtZXNoLnJvdGF0aW9uLnkgPSBhLnlhdztcbiAgICBtZXNoLnJvdGF0aW9uLnggPSBhLnBpdGNoID8/IDAuMjtcbiAgICBtZXNoLnVzZXJEYXRhLmJhc2VZID0gYS55O1xuICAgIG1lc2gudXNlckRhdGEucGhhc2UgPSAoYS54ICsgYS56KSAqIDAuMjtcbiAgICBhcnJvd3NHcm91cC5hZGQobWVzaCk7XG4gIH1cbiAgc2NlbmUuYWRkKGFycm93c0dyb3VwKTtcblxuICBjb25zdCBzaWduR2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoNC44LCAxLjQ1KTtcbiAgZm9yIChjb25zdCBzIG9mIGNvdXJzZS5hbHRpdHVkZVNpZ25zKSB7XG4gICAgY29uc3QgdGV4dCA9IHMubGFiZWwgPz8gYFx1MjVCMiAke3MuYWx0aXR1ZGUudG9GaXhlZCgwKX1tYDtcbiAgICBjb25zdCBpc0dvYWxTaWduID0gdGV4dC5pbmNsdWRlcygnXHUzMEI0XHUzMEZDXHUzMEVCJykgfHwgdGV4dC5pbmNsdWRlcygnNUYnKSB8fCB0ZXh0LmluY2x1ZGVzKCdcdTMwQ0ZcdTMwRkNcdTMwQzgnKTtcbiAgICBjb25zdCB0ZXggPSBjcmVhdGVBbHRpdHVkZVNpZ25UZXh0dXJlKHRleHQsIGlzR29hbFNpZ24pO1xuICAgIHRleHR1cmVzLnB1c2godGV4KTtcbiAgICBjb25zdCBtYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0ZXgsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgfSk7XG4gICAgY29uc3QgYm9hcmQgPSBuZXcgVEhSRUUuTWVzaChzaWduR2VvLCBtYXQpO1xuICAgIGJvYXJkLnBvc2l0aW9uLnNldChzLngsIHMueSArIDAuOSwgcy56KTtcbiAgICBib2FyZC5yb3RhdGlvbi55ID0gcy55YXcgPz8gMDtcbiAgICBzY2VuZS5hZGQoYm9hcmQpO1xuICB9XG5cbiAgLy8gPT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PVxuICAvLyAxNi4gQ09MT1JGVUwgUE9SVCBUT1dOIFNDRU5FUlkgQUxPTkcgVEhFIFNUUkFJR0hULUxJTkUgQ09VUlNFXG4gIC8vID09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT1cbiAgYnVpbGRQb3J0VG93blNjZW5lcnkoc2NlbmUpO1xuXG4gIHJldHVybiB7XG4gICAgb2NlYW5Vbmlmb3JtcyxcbiAgICBjbG91ZHNHcm91cCxcbiAgICBhcnJvd3NHcm91cCxcbiAgICBjaGVja3BvaW50UmluZ3MsXG4gICAgbGlmdE1lc2hlcyxcbiAgICBzcGlubmluZ0Jhck1lc2hlcyxcbiAgICBwZW5kdWx1bU1lc2hlcyxcbiAgICByb3RQbGF0TWVzaGVzLFxuICAgIHNsaWRpbmdQbGF0TWVzaGVzLFxuICAgIHJvdERpc2NNZXNoZXMsXG4gICAgYnVtcGVyTWVzaGVzLFxuICAgIGZsb29yT2NjbHVkZXJzLFxuICAgIGp1bXBQYWRSaW5ncyxcbiAgICBnb2FsQmVhY29ucyxcbiAgICB0ZXh0dXJlcyxcbiAgICB1cGRhdGVTa3lFZmZlY3RzLFxuICAgIHRyaWdnZXJIZWFydENlbGVicmF0aW9uLFxuICB9O1xufVxuXG5mdW5jdGlvbiBidWlsZFBhcmFsbGVsR29hbEdhdGUoXG4gIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgY291cnNlOiBDb3Vyc2VEYXRhLFxuICBjaGVja2VyVGV4OiBUSFJFRS5DYW52YXNUZXh0dXJlLFxuICBiZWFjb25zOiBUSFJFRS5NZXNoW11cbik6IHZvaWQge1xuICBjb25zdCBneiA9IGNvdXJzZS5nb2FsWjtcbiAgY29uc3QgdG93ZXJNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmZkNzAwLFxuICAgIGVtaXNzaXZlOiAweGZmOWEwMCxcbiAgICBlbWlzc2l2ZUludGVuc2l0eTogMC40MixcbiAgfSk7XG4gIGNvbnN0IGNoZWNrZXJNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgIG1hcDogY2hlY2tlclRleCxcbiAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICB9KTtcbiAgY29uc3QgbGF5ZXJDb2xvcnMgPSBbMHhmZjlhMmUsIDB4MTZkNGQ0LCAweGZmYWUzOCwgMHgyMGM5OTcsIDB4ZmZkNzAwXTtcblxuICAvLyBUd2luIHRvd2VyaW5nIGZpbmlzaCBweWxvbnMgZnJhbWluZyBhbGwgNSBsYXllcnMgKDEuNXggd2lkZXI6IFx1MDBCMTE5LjhtKSFcbiAgZm9yIChjb25zdCB0eCBvZiBbLTE5LjgsIDE5LjhdKSB7XG4gICAgY29uc3QgdG93ZXIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjY1LCAwLjg1LCAzOCwgMTYpLCB0b3dlck1hdCk7XG4gICAgdG93ZXIucG9zaXRpb24uc2V0KHR4LCAyNC4wLCBneik7XG4gICAgc2NlbmUuYWRkKHRvd2VyKTtcblxuICAgIGNvbnN0IGJlYWNvbk1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZmUwNGQsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuMjQsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICBjb25zdCBiZWFjb24gPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuNzUsIDEuNiwgMjYsIDE0LCAxLCB0cnVlKSxcbiAgICAgIGJlYWNvbk1hdFxuICAgICk7XG4gICAgYmVhY29uLnBvc2l0aW9uLnNldCh0eCwgNTQuMCwgZ3opO1xuICAgIHNjZW5lLmFkZChiZWFjb24pO1xuICAgIGJlYWNvbnMucHVzaChiZWFjb24pO1xuICB9XG5cbiAgLy8gVG9wIGNyb3duIGFyY2ggY29ubmVjdGluZyB0aGUgdHdpbiB0b3dlcnMgYWJvdmUgNUYgKDEuNXggd2lkZXIhKVxuICBjb25zdCBjcm93biA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Ub3J1c0dlb21ldHJ5KDE5LjgsIDAuNTYsIDEyLCAzNiwgTWF0aC5QSSksIHRvd2VyTWF0KTtcbiAgY3Jvd24ucG9zaXRpb24uc2V0KDAsIDQyLjAsIGd6KTtcbiAgc2NlbmUuYWRkKGNyb3duKTtcblxuICAvLyBQZXItZmxvb3IgZmluaXNoIGxpbmUgc3RyaXBlICsgb3ZlcmhlYWQgYmFubmVyIG9uIGFsbCA1IGxheWVycyAoMS41eCB3aWRlciEpXG4gIGNvbnN0IGRlY2tXaWR0aHMgPSBbMzUuNCwgMzIuNCwgMjkuNCwgMjYuNCwgMjMuNF07XG4gIGNvdXJzZS5mbG9vckhlaWdodHMuZm9yRWFjaCgoZnksIGlkeCkgPT4ge1xuICAgIGNvbnN0IHcgPSBkZWNrV2lkdGhzW2lkeF0gPz8gMjc7XG4gICAgY29uc3QgbGluZVN0cmlwID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkodywgMi4wKSwgY2hlY2tlck1hdCk7XG4gICAgbGluZVN0cmlwLnJvdGF0aW9uLnggPSAtTWF0aC5QSSAvIDI7XG4gICAgbGluZVN0cmlwLnBvc2l0aW9uLnNldCgwLCBmeSArIDAuMDQsIGd6KTtcbiAgICBzY2VuZS5hZGQobGluZVN0cmlwKTtcblxuICAgIGNvbnN0IGJhck1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiBsYXllckNvbG9yc1tpZHhdLFxuICAgICAgZW1pc3NpdmU6IGxheWVyQ29sb3JzW2lkeF0sXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC40NSxcbiAgICB9KTtcbiAgICBjb25zdCBiZWFtID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDM5LjYsIDAuNDYsIDAuNDYpLCBiYXJNYXQpO1xuICAgIGJlYW0ucG9zaXRpb24uc2V0KDAsIGZ5ICsgMy43LCBneik7XG4gICAgc2NlbmUuYWRkKGJlYW0pO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gYnVpbGRQb3J0VG93blNjZW5lcnkoc2NlbmU6IFRIUkVFLlNjZW5lKTogdm9pZCB7XG4gIGNvbnN0IHBhbGV0dGUgPSBbXG4gICAgMHhmZmI1OWUsXG4gICAgMHhmZmUzOTksXG4gICAgMHhhOGU2Y2YsXG4gICAgMHhmZmQxZGMsXG4gICAgMHhmZmYzZTAsXG4gICAgMHhiNWQ4ZmYsXG4gICAgMHhmNWNiYTcsXG4gIF07XG4gIGNvbnN0IHJvb2ZQYWxldHRlID0gWzB4ZDk1ZjM2LCAweDJkN2RkMiwgMHhlODhiMmEsIDB4M2I5YjdlXTtcblxuICBsZXQgc2VlZCA9IDIwMjY7XG4gIGNvbnN0IHJhbmQgPSAoKSA9PiB7XG4gICAgc2VlZCA9IChzZWVkICogMTY4MDcpICUgMjE0NzQ4MzY0NztcbiAgICByZXR1cm4gKHNlZWQgLSAxKSAvIDIxNDc0ODM2NDY7XG4gIH07XG5cbiAgLy8gQ29sb3JmdWwgcG9ydCB0b3duIGJ1aWxkaW5ncyBsaW5pbmcgQk9USCBzaWRlcyBvZiB0aGUgNDgwbSBzdHJhaWdodCBjb3Vyc2UgKHB1c2hlZCBvdXQgZm9yIDEuNXggd2lkdGgpIVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDEzNjsgaSsrKSB7XG4gICAgY29uc3Qgc2lkZSA9IGkgJSAyID09PSAwID8gLTEgOiAxO1xuICAgIGNvbnN0IGJ4ID0gc2lkZSAqICg0MiArIHJhbmQoKSAqIDc4KTtcbiAgICBjb25zdCBieiA9IDMyIC0gcmFuZCgpICogNTgwO1xuICAgIGNvbnN0IGJ3ID0gOCArIHJhbmQoKSAqIDEyO1xuICAgIGNvbnN0IGJkID0gOCArIHJhbmQoKSAqIDEyO1xuICAgIGNvbnN0IGJoID0gMTIgKyByYW5kKCkgKiAyNjtcblxuICAgIGNvbnN0IGNvbCA9IHBhbGV0dGVbTWF0aC5mbG9vcihyYW5kKCkgKiBwYWxldHRlLmxlbmd0aCldO1xuICAgIGNvbnN0IHJDb2wgPSByb29mUGFsZXR0ZVtNYXRoLmZsb29yKHJhbmQoKSAqIHJvb2ZQYWxldHRlLmxlbmd0aCldO1xuICAgIGNvbnN0IGIgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShidywgYmgsIGJkKSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IGNvbCB9KVxuICAgICk7XG4gICAgYi5wb3NpdGlvbi5zZXQoYngsIC0xNiArIGJoICogMC41LCBieik7XG4gICAgc2NlbmUuYWRkKGIpO1xuXG4gICAgY29uc3Qgcm9vZiA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkNvbmVHZW9tZXRyeShNYXRoLm1heChidywgYmQpICogMC43MiwgMy40LCA0KSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IHJDb2wgfSlcbiAgICApO1xuICAgIHJvb2Yucm90YXRpb24ueSA9IE1hdGguUEkgLyA0O1xuICAgIHJvb2YucG9zaXRpb24uc2V0KGJ4LCAtMTYgKyBiaCArIDEuNywgYnopO1xuICAgIHNjZW5lLmFkZChyb29mKTtcbiAgfVxuXG4gIC8vIEhhcmJvciBicmVha3dhdGVyICYgcmVkLWFuZC13aGl0ZSBsaWdodGhvdXNlIG5lYXIgdGhlIDQ4MG0gZ29hbCBob3Jpem9uXG4gIGNvbnN0IHF1YXlNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweGU2ZGZkMyB9KTtcbiAgY29uc3QgYnJlYWt3YXRlciA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg5NSwgMy41LCA2KSwgcXVheU1hdCk7XG4gIGJyZWFrd2F0ZXIucG9zaXRpb24uc2V0KC04NCwgLTE0LjgsIC01MTYpO1xuICBzY2VuZS5hZGQoYnJlYWt3YXRlcik7XG5cbiAgY29uc3QgbGhCYXNlID0gbmV3IFRIUkVFLk1lc2goXG4gICAgbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMi4yLCAzLjEsIDE5LCAxNCksXG4gICAgbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHhmZmZmZmYgfSlcbiAgKTtcbiAgbGhCYXNlLnBvc2l0aW9uLnNldCgtNDYsIC00LjUsIC01MTYpO1xuICBzY2VuZS5hZGQobGhCYXNlKTtcbiAgY29uc3QgbGhDYXAgPSBuZXcgVEhSRUUuTWVzaChcbiAgICBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgyLjMsIDIuMywgNC4yLCAxNCksXG4gICAgbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHhlNjM5NDYgfSlcbiAgKTtcbiAgbGhDYXAucG9zaXRpb24uc2V0KC00NiwgNi4yLCAtNTE2KTtcbiAgc2NlbmUuYWRkKGxoQ2FwKTtcblxuICAvLyBTYWlsYm9hdHMgb24gdGhlIHNwYXJrbGluZyBibHVlIG9jZWFuIGFsb25nIHRoZSA0ODBtIGNvcnJpZG9yXG4gIGNvbnN0IGh1bGxNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweGZmZmZmZiB9KTtcbiAgY29uc3Qgc2FpbE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4ZmZmOGVlLCBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlIH0pO1xuICBjb25zdCBib2F0Q29vcmRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXJdPiA9IFtcbiAgICBbLTgyLCAtNDVdLFxuICAgIFs4OCwgLTg1XSxcbiAgICBbLTk0LCAtMTY1XSxcbiAgICBbOTgsIC0yMjVdLFxuICAgIFstODgsIC0zMTBdLFxuICAgIFs5MiwgLTM3MF0sXG4gICAgWy04MCwgLTQ1MF0sXG4gICAgWzYyLCAtNTMwXSxcbiAgICBbLTM0LCAtNTU1XSxcbiAgXTtcbiAgZm9yIChjb25zdCBbYngsIGJ6XSBvZiBib2F0Q29vcmRzKSB7XG4gICAgY29uc3QgYm9hdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGJvYXQucG9zaXRpb24uc2V0KGJ4LCAtMTUuNCwgYnopO1xuICAgIGNvbnN0IGh1bGwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi44LCAxLjIsIDYuNiksIGh1bGxNYXQpO1xuICAgIGJvYXQuYWRkKGh1bGwpO1xuICAgIGNvbnN0IHNhaWwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDIuNSwgNy44LCAzKSwgc2FpbE1hdCk7XG4gICAgc2FpbC5wb3NpdGlvbi5zZXQoMCwgNC40LCAwKTtcbiAgICBib2F0LmFkZChzYWlsKTtcbiAgICBzY2VuZS5hZGQoYm9hdCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IENvdXJzZURhdGEsIEdvYWxUaWVyLCBJbnB1dFN0YXRlLCBQbGF5ZXJTdGF0ZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgaW50ZXJmYWNlIFBoeXNpY3NFdmVudHMge1xuICBvbkp1bXA6ICgpID0+IHZvaWQ7XG4gIG9uRG91YmxlSnVtcDogKCkgPT4gdm9pZDtcbiAgb25BaXJUcmlja1N0YXJ0OiAoc3BpbkNvdW50OiBudW1iZXIsIGFpclRpbWU6IG51bWJlcikgPT4gdm9pZDtcbiAgb25BaXJUcmlja0xhbmQ6IChcbiAgICBwb2ludHM6IG51bWJlcixcbiAgICBjaGFpbjogbnVtYmVyLFxuICAgIGZsb29yOiBudW1iZXIsXG4gICAgZmxvb3JNdWx0OiBudW1iZXIsXG4gICAgY2hhaW5Cb251czogbnVtYmVyLFxuICAgIGdvbGRlbkJvbnVzOiBudW1iZXIsXG4gICAgc3BpbkNvdW50OiBudW1iZXIsXG4gICAgYWlyVGltZTogbnVtYmVyLFxuICAgIG11bHRpU3BpbkJvbnVzOiBudW1iZXIsXG4gICAgc2V0dGxlZEluQWlyOiBib29sZWFuXG4gICkgPT4gdm9pZDtcbiAgb25KdW1wUGFkOiAoaXNTa3lQYWQ6IGJvb2xlYW4sIGlzRmluYWxTa3lQYWQ6IGJvb2xlYW4pID0+IHZvaWQ7XG4gIG9uSGVhcnRSaW5nUGFzczogKGJvbnVzUG9pbnRzOiBudW1iZXIpID0+IHZvaWQ7XG4gIG9uQm9vc3RSYW1wOiAoKSA9PiB2b2lkO1xuICBvbldhbGxSdW5TdGFydDogKCkgPT4gdm9pZDtcbiAgb25XYWxsUnVuU3RlcDogKCkgPT4gdm9pZDtcbiAgb25XYWxsS2ljazogKCkgPT4gdm9pZDtcbiAgb25CYXJCdW1wOiAoKSA9PiB2b2lkO1xuICBvblBlbmR1bHVtQnVtcDogKCkgPT4gdm9pZDtcbiAgb25CdW1wZXJCb3VuY2U6ICgpID0+IHZvaWQ7XG4gIG9uU2xpZGVTdGFydDogKCkgPT4gdm9pZDtcbiAgb25MYW5kOiAoaW1wYWN0U3BlZWQ6IG51bWJlcikgPT4gdm9pZDtcbiAgb25Gb290c3RlcDogKCkgPT4gdm9pZDtcbiAgb25DaGVja3BvaW50OiAoZmxvb3I6IG51bWJlcikgPT4gdm9pZDtcbiAgb25SZXNwYXduOiAoZmxvb3I6IG51bWJlcikgPT4gdm9pZDtcbiAgb25Hb2FsOiAodGllcjogR29hbFRpZXIsIGdvYWxGbG9vcjogbnVtYmVyKSA9PiB2b2lkO1xufVxuXG5leHBvcnQgY29uc3QgUEhZU0lDUyA9IHtcbiAgR1JBVklUWTogMjYuMCxcbiAgV0FMTF9TTElERV9NQVhfRkFMTDogLTMuNCxcbiAgQVVUT19EQVNIX1NQRUVEOiAxNi4wLFxuICBSVU5fU1BFRUQ6IDE2LjAsXG4gIEJPT1NUX1JVTl9TUEVFRDogMjAuNSxcbiAgU1RFRVJfU1BFRUQ6IDE1LjgsXG4gIEFJUl9BQ0NFTDogNDQuMCxcbiAgQUlSX0ZSSUNUSU9OOiA4LjUsXG4gIEdST1VORF9BQ0NFTDogNzguMCxcbiAgR1JPVU5EX0ZSSUNUSU9OOiA1NC4wLFxuICBTTElERV9JTklUSUFMX1NQRUVEOiAxNi4wLFxuICBTTElERV9NSU5fU1BFRUQ6IDE2LjAsXG4gIFNMSURFX0RVUkFUSU9OOiAwLjU2LFxuICBKVU1QX1ZFTDogMTIuMixcbiAgRE9VQkxFX0pVTVBfVkVMOiAxMS44LFxuICBBSVJfVFJJQ0tfRFVSQVRJT046IDAuNDIsXG4gIFdBTExLSUNLX1VQOiAxMy44LFxuICBXQUxMS0lDS19PVVQ6IDEwLjYsXG4gIFdBTExLSUNLX1BST1hJTUlUWTogMS4zMixcbiAgV0FMTF9TTElERV9QUk9YSU1JVFk6IDAuODgsXG4gIENPWU9URV9USU1FOiAwLjE0LFxuICBKVU1QX0JVRkZFUjogMC4xOCxcbiAgUExBWUVSX1JBRElVUzogMC4zNixcbiAgU1RBTkRfSEVJR0hUOiAxLjY4LFxuICBTTElERV9IRUlHSFQ6IDAuODQsXG4gIFNURVBfVVBfVE9MRVJBTkNFOiAwLjUyLFxufTtcblxuLyoqXG4gKiBDb21wdXRlIGFpcmJvcm5lIHNwaW4gdHJpY2sgcmV3YXJkIGZvciBib3RoIGxpdmUgSFVEIHByZXZpZXcgYW5kIGxhbmRpbmcvZ29hbCBzZXR0bGVtZW50LlxuICogUHJlc2VydmVzIGV4aXN0aW5nIDEuLjVGIGZsb29yIG11bHRpcGxpZXIsIGNvbnNlY3V0aXZlIGNoYWluIGJvbnVzLCBhbmQgKzUsMDAwIGdvbGRlbiBsZWRnZSBib251cyxcbiAqIHdoaWxlIGVzY2FsYXRpbmcgbXVsdGktc3BpbiArIGhhbmctdGltZSBib251cyB3aGVuIHNwaW5uaW5nIHJlcGVhdGVkbHkgb3Igc3RheWluZyBhbG9mdCBsb25nZXIhXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21wdXRlQWlyVHJpY2tSZXdhcmQoXG4gIHA6IFBsYXllclN0YXRlLFxuICBsYW5kZWRGbG9vcjogbnVtYmVyLFxuICBpc0dvbGRlbkxlZGdlOiBib29sZWFuXG4pOiB7XG4gIHRvdGFsOiBudW1iZXI7XG4gIGJhc2VQb2ludHM6IG51bWJlcjtcbiAgbXVsdGlTcGluQm9udXM6IG51bWJlcjtcbiAgY2hhaW5Cb251czogbnVtYmVyO1xuICBnb2xkZW5Cb251czogbnVtYmVyO1xuICBuZXh0Q2hhaW46IG51bWJlcjtcbiAgc3BpbkNvdW50OiBudW1iZXI7XG4gIGFpclRpbWU6IG51bWJlcjtcbn0ge1xuICBjb25zdCBmbG9vck11bHQgPSBNYXRoLm1heCgxLCBNYXRoLm1pbig1LCBsYW5kZWRGbG9vcikpO1xuICBjb25zdCBrZXB0T3JDbGltYmVkID0gZmxvb3JNdWx0ID49IHAubGFzdFRyaWNrRmxvb3I7XG4gIGNvbnN0IG5leHRDaGFpbiA9IHAudHJpY2tDaGFpbiA+IDAgJiYga2VwdE9yQ2xpbWJlZCA/IHAudHJpY2tDaGFpbiArIDEgOiAxO1xuICBjb25zdCBzcGluQ291bnQgPSBNYXRoLm1heCgxLCBwLmFpclNwaW5Db3VudCk7XG4gIGNvbnN0IGFpclRpbWUgPSBNYXRoLm1heCgwLCBwLmFpclRpbWUpO1xuXG4gIGNvbnN0IGJhc2VQb2ludHMgPSAxMDAwICogZmxvb3JNdWx0O1xuICBsZXQgbXVsdGlTcGluQm9udXMgPSAwO1xuICBpZiAoc3BpbkNvdW50ID49IDIpIHtcbiAgICBtdWx0aVNwaW5Cb251cyA9XG4gICAgICAoc3BpbkNvdW50IC0gMSkgKiAxMDAwICogZmxvb3JNdWx0ICtcbiAgICAgIChzcGluQ291bnQgLSAxKSAqIHNwaW5Db3VudCAqIDM1MCAqIGZsb29yTXVsdCArXG4gICAgICBNYXRoLnJvdW5kKGFpclRpbWUgKiA2MDAgKiBzcGluQ291bnQpO1xuICB9IGVsc2UgaWYgKGFpclRpbWUgPj0gMS4yKSB7XG4gICAgbXVsdGlTcGluQm9udXMgPSBNYXRoLnJvdW5kKGFpclRpbWUgKiA1MDApO1xuICB9XG4gIGNvbnN0IGNoYWluQm9udXMgPSBuZXh0Q2hhaW4gPiAxID8gKG5leHRDaGFpbiAtIDEpICogNTAwIDogMDtcbiAgY29uc3QgZ29sZGVuQm9udXMgPSBpc0dvbGRlbkxlZGdlID8gNTAwMCA6IDA7XG4gIGNvbnN0IHRvdGFsID0gYmFzZVBvaW50cyArIG11bHRpU3BpbkJvbnVzICsgY2hhaW5Cb251cyArIGdvbGRlbkJvbnVzO1xuXG4gIHJldHVybiB7XG4gICAgdG90YWwsXG4gICAgYmFzZVBvaW50cyxcbiAgICBtdWx0aVNwaW5Cb251cyxcbiAgICBjaGFpbkJvbnVzLFxuICAgIGdvbGRlbkJvbnVzLFxuICAgIG5leHRDaGFpbixcbiAgICBzcGluQ291bnQsXG4gICAgYWlyVGltZSxcbiAgfTtcbn1cblxuLyoqIERldGVybWluZSB3aGljaCBsYXllciAoMS4uNSkgY29ycmVzcG9uZHMgdG8gYSB3b3JsZCBZIGhlaWdodC4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZXRGbG9vckZyb21ZKHk6IG51bWJlciwgZmxvb3JIZWlnaHRzOiBudW1iZXJbXSk6IG51bWJlciB7XG4gIGxldCBmbG9vciA9IDE7XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgZmxvb3JIZWlnaHRzLmxlbmd0aDsgaSsrKSB7XG4gICAgaWYgKHkgPj0gZmxvb3JIZWlnaHRzW2ldIC0gMi40KSB7XG4gICAgICBmbG9vciA9IGkgKyAxO1xuICAgIH1cbiAgfVxuICByZXR1cm4gTWF0aC5tYXgoMSwgTWF0aC5taW4oZmxvb3JIZWlnaHRzLmxlbmd0aCwgZmxvb3IpKTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUluaXRpYWxQbGF5ZXJTdGF0ZShjb3Vyc2U6IENvdXJzZURhdGEpOiBQbGF5ZXJTdGF0ZSB7XG4gIGNvbnN0IHNwID0gY291cnNlLnNwYXduO1xuICByZXR1cm4ge1xuICAgIHg6IHNwLngsXG4gICAgeTogc3AueSxcbiAgICB6OiBzcC56LFxuICAgIHZ4OiAwLFxuICAgIHZ5OiAwLFxuICAgIHZ6OiAwLFxuICAgIGZhY2luZ1lhdzogc3AuaGVhZGluZ1ksXG4gICAgZ3JvdW5kZWQ6IHRydWUsXG4gICAgY295b3RlVGltZXI6IFBIWVNJQ1MuQ09ZT1RFX1RJTUUsXG4gICAganVtcEJ1ZmZlclRpbWVyOiAwLFxuICAgIGRvdWJsZUp1bXBBdmFpbGFibGU6IHRydWUsXG4gICAgYWlyVHJpY2tBdmFpbGFibGU6IHRydWUsXG4gICAgYWlyVHJpY2tBY3RpdmU6IGZhbHNlLFxuICAgIGFpclRyaWNrVGltZXI6IDAsXG4gICAgYWlyVHJpY2tEdXJhdGlvbjogUEhZU0lDUy5BSVJfVFJJQ0tfRFVSQVRJT04sXG4gICAgYWlyVHJpY2tQZW5kaW5nTGFuZGluZzogZmFsc2UsXG4gICAgYWlyVHJpY2tCdWZmZXJUaW1lcjogMCxcbiAgICBhaXJUaW1lOiAwLFxuICAgIGFpclNwaW5Db3VudDogMCxcbiAgICBmcm9tSnVtcFBhZDogZmFsc2UsXG4gICAgaGVhcnRSaW5nQ2xlYXJlZDogZmFsc2UsXG4gICAgaGVhcnRSaW5nQm9udXM6IDAsXG4gICAgdHJpY2tPbmx5U2NvcmU6IDAsXG4gICAgdHJpY2tTY29yZTogMCxcbiAgICB0cmlja0NoYWluOiAwLFxuICAgIG1heFRyaWNrQ2hhaW46IDAsXG4gICAgbGFzdExhbmRlZFk6IHNwLnksXG4gICAgbGFzdFRyaWNrTGFuZFk6IHNwLnksXG4gICAgbGFzdFRyaWNrRmxvb3I6IDEsXG4gICAgbWF4TGFuZGVkQWx0aXR1ZGU6IHNwLnksXG4gICAgYm9vc3RUaW1lcjogMCxcbiAgICBqdW1wUGFkQ29vbGRvd246IDAsXG4gICAgYmFySGl0Q29vbGRvd246IDAsXG4gICAgcGVuZHVsdW1IaXRDb29sZG93bjogMCxcbiAgICBidW1wZXJIaXRDb29sZG93bjogMCxcbiAgICBzbGlkaW5nOiBmYWxzZSxcbiAgICBzbGlkZVRpbWVyOiAwLFxuICAgIHdhbGxSdW5uaW5nOiBmYWxzZSxcbiAgICB3YWxsU2lkZTogMCxcbiAgICB3YWxsTm9ybWFsWDogMCxcbiAgICB3YWxsTm9ybWFsWjogMCxcbiAgICB3YWxsUnVuVGltZXI6IDAsXG4gICAgd2FsbENvb2xkb3duOiAwLFxuICAgIHNhbWVXYWxsQ29vbGRvd246IDAsXG4gICAgbGFzdFdhbGxGYWNlS2V5OiAnJyxcbiAgICB3YWxsS2lja1RpbWVyOiAwLFxuICAgIHdhbGxJc1NoYWZ0OiBmYWxzZSxcbiAgICBsYW5kVGltZXI6IDAsXG4gICAgYWN0aW9uOiAnaWRsZScsXG4gICAgY3VycmVudFNlY3Rpb246IDEsXG4gICAgaGlnaGVzdENoZWNrcG9pbnQ6IDEsXG4gICAgYWx0aXR1ZGU6IHNwLnksXG4gICAgZ3JvdW5kQmVsb3dZOiBzcC55LFxuICAgIGdvYWxUaWVyOiBudWxsLFxuICAgIGdvYWxGbG9vcjogbnVsbCxcbiAgICBzdGVwVGltZXI6IDAsXG4gICAgd2FsbFN0ZXBUaW1lcjogMCxcbiAgICByaWRpbmdMaWZ0SWQ6IG51bGwsXG4gICAgcmlkaW5nUm90UGxhdElkOiBudWxsLFxuICAgIHJpZGluZ1NsaWRlSWQ6IG51bGwsXG4gICAgcmlkaW5nRGlzY0lkOiBudWxsLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVzZXRQbGF5ZXJUb0NoZWNrcG9pbnQoXG4gIHA6IFBsYXllclN0YXRlLFxuICBjb3Vyc2U6IENvdXJzZURhdGEsXG4gIGZsb29yTnVtOiBudW1iZXJcbik6IHZvaWQge1xuICBjb25zdCBjcCA9XG4gICAgY291cnNlLmNoZWNrcG9pbnRzLmZpbmQoKGMpID0+IGMuc2VjdGlvbiA9PT0gZmxvb3JOdW0pID8/IGNvdXJzZS5zcGF3bjtcbiAgcC54ID0gY3AueDtcbiAgcC55ID0gY3AueSArIDAuMDU7XG4gIHAueiA9IGNwLno7XG4gIHAudnggPSAwO1xuICBwLnZ5ID0gMDtcbiAgcC52eiA9IDA7XG4gIHAuZmFjaW5nWWF3ID0gY3AuaGVhZGluZ1k7XG4gIHAuZ3JvdW5kZWQgPSB0cnVlO1xuICBwLmNveW90ZVRpbWVyID0gUEhZU0lDUy5DT1lPVEVfVElNRTtcbiAgcC5qdW1wQnVmZmVyVGltZXIgPSAwO1xuICBwLmRvdWJsZUp1bXBBdmFpbGFibGUgPSB0cnVlO1xuICBwLmFpclRyaWNrQXZhaWxhYmxlID0gdHJ1ZTtcbiAgcC5haXJUcmlja0FjdGl2ZSA9IGZhbHNlO1xuICBwLmFpclRyaWNrVGltZXIgPSAwO1xuICBwLmFpclRyaWNrUGVuZGluZ0xhbmRpbmcgPSBmYWxzZTtcbiAgcC5haXJUcmlja0J1ZmZlclRpbWVyID0gMDtcbiAgcC5haXJUaW1lID0gMDtcbiAgcC5haXJTcGluQ291bnQgPSAwO1xuICBwLmZyb21KdW1wUGFkID0gZmFsc2U7XG4gIHAudHJpY2tDaGFpbiA9IDA7XG4gIHAubGFzdExhbmRlZFkgPSBjcC55O1xuICBwLmJvb3N0VGltZXIgPSAwO1xuICBwLmp1bXBQYWRDb29sZG93biA9IDA7XG4gIHAuYmFySGl0Q29vbGRvd24gPSAwO1xuICBwLnBlbmR1bHVtSGl0Q29vbGRvd24gPSAwO1xuICBwLmJ1bXBlckhpdENvb2xkb3duID0gMDtcbiAgcC5zbGlkaW5nID0gZmFsc2U7XG4gIHAuc2xpZGVUaW1lciA9IDA7XG4gIHAud2FsbFJ1bm5pbmcgPSBmYWxzZTtcbiAgcC53YWxsU2lkZSA9IDA7XG4gIHAud2FsbE5vcm1hbFggPSAwO1xuICBwLndhbGxOb3JtYWxaID0gMDtcbiAgcC53YWxsUnVuVGltZXIgPSAwO1xuICBwLndhbGxDb29sZG93biA9IDA7XG4gIHAuc2FtZVdhbGxDb29sZG93biA9IDA7XG4gIHAubGFzdFdhbGxGYWNlS2V5ID0gJyc7XG4gIHAud2FsbEtpY2tUaW1lciA9IDA7XG4gIHAud2FsbElzU2hhZnQgPSBmYWxzZTtcbiAgcC5sYW5kVGltZXIgPSAwO1xuICBwLmFjdGlvbiA9ICdpZGxlJztcbiAgcC5jdXJyZW50U2VjdGlvbiA9IGNwLnNlY3Rpb247XG4gIHAuYWx0aXR1ZGUgPSBjcC55O1xuICBwLmdyb3VuZEJlbG93WSA9IGNwLnk7XG4gIHAucmlkaW5nTGlmdElkID0gbnVsbDtcbiAgcC5yaWRpbmdSb3RQbGF0SWQgPSBudWxsO1xuICBwLnJpZGluZ1NsaWRlSWQgPSBudWxsO1xuICBwLnJpZGluZ0Rpc2NJZCA9IG51bGw7XG59XG5cbi8qKlxuICogUmVzcGF3biBvbiAxRiBuZWFyIHRoZSBwbGF5ZXIncyBjdXJyZW50IFogcG9zaXRpb24gd2l0aG91dCByZXdpbmRpbmcgZm9yd2FyZCBwcm9ncmVzcyFcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlc3Bhd25OZWFyQ3VycmVudFoocDogUGxheWVyU3RhdGUsIGNvdXJzZTogQ291cnNlRGF0YSk6IHZvaWQge1xuICBjb25zdCBzYWZlWiA9IE1hdGgubWluKGNvdXJzZS5zdGFydFosIE1hdGgubWF4KGNvdXJzZS5nb2FsWiArIDgsIHAueikpO1xuICBjb25zdCB5MSA9IGNvdXJzZS5mbG9vckhlaWdodHNbMF07XG4gIHAueCA9IDA7XG4gIHAueSA9IHkxICsgMC4yNTtcbiAgcC56ID0gc2FmZVo7XG4gIHAudnggPSAwO1xuICBwLnZ5ID0gMDtcbiAgcC52eiA9IC1QSFlTSUNTLkFVVE9fREFTSF9TUEVFRDtcbiAgcC5mYWNpbmdZYXcgPSAwO1xuICBwLmdyb3VuZGVkID0gZmFsc2U7XG4gIHAuY295b3RlVGltZXIgPSAwO1xuICBwLmp1bXBCdWZmZXJUaW1lciA9IDA7XG4gIHAuZG91YmxlSnVtcEF2YWlsYWJsZSA9IHRydWU7XG4gIHAuYWlyVHJpY2tBdmFpbGFibGUgPSB0cnVlO1xuICBwLmFpclRyaWNrQWN0aXZlID0gZmFsc2U7XG4gIHAuYWlyVHJpY2tUaW1lciA9IDA7XG4gIHAuYWlyVHJpY2tQZW5kaW5nTGFuZGluZyA9IGZhbHNlO1xuICBwLmFpclRyaWNrQnVmZmVyVGltZXIgPSAwO1xuICBwLmFpclRpbWUgPSAwO1xuICBwLmFpclNwaW5Db3VudCA9IDA7XG4gIHAuZnJvbUp1bXBQYWQgPSBmYWxzZTtcbiAgcC50cmlja0NoYWluID0gMDtcbiAgcC5sYXN0TGFuZGVkWSA9IHkxO1xuICBwLmJvb3N0VGltZXIgPSAwO1xuICBwLmp1bXBQYWRDb29sZG93biA9IDA7XG4gIHAuYmFySGl0Q29vbGRvd24gPSAwO1xuICBwLnBlbmR1bHVtSGl0Q29vbGRvd24gPSAwO1xuICBwLmJ1bXBlckhpdENvb2xkb3duID0gMDtcbiAgcC5zbGlkaW5nID0gZmFsc2U7XG4gIHAuc2xpZGVUaW1lciA9IDA7XG4gIHAud2FsbFJ1bm5pbmcgPSBmYWxzZTtcbiAgcC53YWxsU2lkZSA9IDA7XG4gIHAud2FsbEtpY2tUaW1lciA9IDA7XG4gIHAuY3VycmVudFNlY3Rpb24gPSAxO1xuICBwLmFsdGl0dWRlID0geTE7XG4gIHAuZ3JvdW5kQmVsb3dZID0geTE7XG4gIHAucmlkaW5nTGlmdElkID0gbnVsbDtcbiAgcC5yaWRpbmdSb3RQbGF0SWQgPSBudWxsO1xuICBwLnJpZGluZ1NsaWRlSWQgPSBudWxsO1xuICBwLnJpZGluZ0Rpc2NJZCA9IG51bGw7XG59XG5cbi8qKlxuICogQWR2YW5jZSBtb3ZpbmcgbGlmdHMsIHNwaW5uaW5nIGJhcnMsIHBlbmR1bHVtcywgcm90YXRpbmcgcGxhdGZvcm1zLCBYL1ogc2xpZGluZyBmbG9vcnMsIHJvdGF0aW5nIGRpc2NzLCBhbmQgYnVtcGVyIHB1bHNlcy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHVwZGF0ZU1vdmluZ0xpZnRzKGNvdXJzZTogQ291cnNlRGF0YSwgd29ybGRUaW1lOiBudW1iZXIsIGR0ID0gMSAvIDYwKTogdm9pZCB7XG4gIGZvciAoY29uc3QgbGlmdCBvZiBjb3Vyc2UubW92aW5nTGlmdHMpIHtcbiAgICBsaWZ0LnByZXZZID0gbGlmdC5jdXJyZW50WTtcbiAgICBjb25zdCB0ID0gMC41IC0gMC41ICogTWF0aC5jb3Mod29ybGRUaW1lICogbGlmdC5zcGVlZCArIGxpZnQucGhhc2UpO1xuICAgIGxpZnQuY3VycmVudFkgPSBsaWZ0Lm1pblkgKyAobGlmdC5tYXhZIC0gbGlmdC5taW5ZKSAqIHQ7XG4gIH1cbiAgZm9yIChjb25zdCBiYXIgb2YgY291cnNlLnNwaW5uaW5nQmFycykge1xuICAgIGJhci5hbmdsZSA9IGJhci5waGFzZSArIHdvcmxkVGltZSAqIGJhci5hbmd1bGFyU3BlZWQ7XG4gIH1cbiAgZm9yIChjb25zdCBwZW5kIG9mIGNvdXJzZS5wZW5kdWx1bXMpIHtcbiAgICBwZW5kLmFuZ2xlID0gTWF0aC5zaW4od29ybGRUaW1lICogcGVuZC5zcGVlZCArIHBlbmQucGhhc2UpICogcGVuZC5tYXhBbmdsZTtcbiAgICBwZW5kLmJvYlggPSBwZW5kLnBpdm90WCArIE1hdGguc2luKHBlbmQuYW5nbGUpICogcGVuZC5hcm1MZW5ndGg7XG4gICAgcGVuZC5ib2JZID0gcGVuZC5waXZvdFkgLSBNYXRoLmNvcyhwZW5kLmFuZ2xlKSAqIHBlbmQuYXJtTGVuZ3RoO1xuICAgIHBlbmQuYm9iWiA9IHBlbmQucGl2b3RaO1xuICB9XG4gIGZvciAoY29uc3QgcnAgb2YgY291cnNlLnJvdGF0aW5nUGxhdGZvcm1zKSB7XG4gICAgcnAucHJldkFuZ2xlID0gcnAuYW5nbGU7XG4gICAgcnAuYW5nbGUgPSBycC5waGFzZSArIHdvcmxkVGltZSAqIHJwLmFuZ3VsYXJTcGVlZDtcbiAgfVxuICBmb3IgKGNvbnN0IHNwIG9mIGNvdXJzZS5zbGlkaW5nUGxhdGZvcm1zKSB7XG4gICAgc3AucHJldlggPSBzcC5jdXJyZW50WDtcbiAgICBzcC5wcmV2WiA9IHNwLmN1cnJlbnRaO1xuICAgIGNvbnN0IHMgPSBNYXRoLnNpbih3b3JsZFRpbWUgKiBzcC5zcGVlZCArIHNwLnBoYXNlKTtcbiAgICBzcC5jdXJyZW50WCA9IHNwLmJhc2VDeCArIHMgKiBzcC5hbXBsaXR1ZGVYO1xuICAgIHNwLmN1cnJlbnRaID0gc3AuYmFzZUN6ICsgcyAqIHNwLmFtcGxpdHVkZVo7XG4gIH1cbiAgZm9yIChjb25zdCBkaXNjIG9mIGNvdXJzZS5yb3RhdGluZ0Rpc2NzKSB7XG4gICAgZGlzYy5wcmV2QW5nbGUgPSBkaXNjLmFuZ2xlO1xuICAgIGRpc2MuYW5nbGUgPSBkaXNjLnBoYXNlICsgd29ybGRUaW1lICogZGlzYy5hbmd1bGFyU3BlZWQ7XG4gIH1cbiAgZm9yIChjb25zdCBibXAgb2YgY291cnNlLmJ1bXBlcnMpIHtcbiAgICBpZiAoYm1wLmhpdFB1bHNlID4gMCkge1xuICAgICAgYm1wLmhpdFB1bHNlID0gTWF0aC5tYXgoMCwgYm1wLmhpdFB1bHNlIC0gZHQgKiA0LjUpO1xuICAgIH1cbiAgfVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIFdhbGxQcm94aW1pdHlIaXQge1xuICBmYWNlS2V5OiBzdHJpbmc7XG4gIG5vcm1hbFg6IG51bWJlcjtcbiAgbm9ybWFsWjogbnVtYmVyO1xuICBkaXN0OiBudW1iZXI7XG4gIGlzRmxvYXRpbmc6IGJvb2xlYW47XG59XG5cbi8qKlxuICogVW5pdmVyc2FsIFdhbGwtS2ljayBQcm94aW1pdHkgUXVlcnk6XG4gKiBEZXRlY3RzIEFMTCB2ZXJ0aWNhbCB3YWxsIGZhY2VzIGluIHRoZSBjb3Vyc2U6XG4gKiAgLSBCb3RoIHNpZGVzIChsZWZ0IC14IGFuZCByaWdodCAreCkgb2YgZXZlcnkgbG9uZ2l0dWRpbmFsICYgZmxvYXRpbmcgd2FsbCBwYW5lbCAoXHUyNTE3LCBcdTI1MUIsIFx1MjUwMiwgc2lkZSB3YWxscylcbiAqICAtIEFsbCB2ZXJ0aWNhbCBzaWRlcyBvZiBldmVyeSBwbGF0Zm9ybSBib3hcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGZpbmROZWFyYnlXYWxsKFxuICBjb3Vyc2U6IENvdXJzZURhdGEsXG4gIHA6IFBsYXllclN0YXRlLFxuICBtYXhEaXN0ID0gUEhZU0lDUy5XQUxMS0lDS19QUk9YSU1JVFksXG4gIHJlc3BlY3RDb29sZG93biA9IHRydWVcbik6IFdhbGxQcm94aW1pdHlIaXQgfCBudWxsIHtcbiAgbGV0IGJlc3Q6IFdhbGxQcm94aW1pdHlIaXQgfCBudWxsID0gbnVsbDtcbiAgY29uc3QgdGFuZ2VudFBhZCA9IDAuNzI7XG4gIGNvbnN0IHBCb3QgPSBwLnkgKyAwLjA1O1xuICBjb25zdCBwVG9wID0gcC55ICsgKHAuc2xpZGluZyA/IFBIWVNJQ1MuU0xJREVfSEVJR0hUIDogUEhZU0lDUy5TVEFORF9IRUlHSFQpO1xuXG4gIGNvbnN0IGNoZWNrQm94U2lkZXMgPSAoXG4gICAgaWQ6IHN0cmluZyxcbiAgICBtaW5YOiBudW1iZXIsXG4gICAgbWF4WDogbnVtYmVyLFxuICAgIG1pblk6IG51bWJlcixcbiAgICBtYXhZOiBudW1iZXIsXG4gICAgbWluWjogbnVtYmVyLFxuICAgIG1heFo6IG51bWJlcixcbiAgICBpc0Zsb2F0aW5nOiBib29sZWFuXG4gICkgPT4ge1xuICAgIGlmIChwVG9wIDwgbWluWSAtIDAuNDUgfHwgcEJvdCA+IG1heFkgKyAwLjQ1KSByZXR1cm47XG5cbiAgICBjb25zdCBmYWNlczogQXJyYXk8e1xuICAgICAga2V5OiBzdHJpbmc7XG4gICAgICBueDogbnVtYmVyO1xuICAgICAgbno6IG51bWJlcjtcbiAgICAgIHNpZ25lZERpc3Q6IG51bWJlcjtcbiAgICAgIGluVGFuZ2VudDogYm9vbGVhbjtcbiAgICAgIHByaW9yaXR5QmlhczogbnVtYmVyO1xuICAgIH0+ID0gW1xuICAgICAge1xuICAgICAgICBrZXk6IGAke2lkfToreGAsXG4gICAgICAgIG54OiAxLFxuICAgICAgICBuejogMCxcbiAgICAgICAgc2lnbmVkRGlzdDogcC54IC0gbWF4WCxcbiAgICAgICAgaW5UYW5nZW50OiBwLnogPj0gbWluWiAtIHRhbmdlbnRQYWQgJiYgcC56IDw9IG1heFogKyB0YW5nZW50UGFkLFxuICAgICAgICBwcmlvcml0eUJpYXM6IDAsXG4gICAgICB9LFxuICAgICAge1xuICAgICAgICBrZXk6IGAke2lkfToteGAsXG4gICAgICAgIG54OiAtMSxcbiAgICAgICAgbno6IDAsXG4gICAgICAgIHNpZ25lZERpc3Q6IG1pblggLSBwLngsXG4gICAgICAgIGluVGFuZ2VudDogcC56ID49IG1pblogLSB0YW5nZW50UGFkICYmIHAueiA8PSBtYXhaICsgdGFuZ2VudFBhZCxcbiAgICAgICAgcHJpb3JpdHlCaWFzOiAwLFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiBgJHtpZH06K3pgLFxuICAgICAgICBueDogMCxcbiAgICAgICAgbno6IDEsXG4gICAgICAgIHNpZ25lZERpc3Q6IHAueiAtIG1heFosXG4gICAgICAgIGluVGFuZ2VudDogcC54ID49IG1pblggLSB0YW5nZW50UGFkICYmIHAueCA8PSBtYXhYICsgdGFuZ2VudFBhZCxcbiAgICAgICAgcHJpb3JpdHlCaWFzOiAwLjM1LFxuICAgICAgfSxcbiAgICAgIHtcbiAgICAgICAga2V5OiBgJHtpZH06LXpgLFxuICAgICAgICBueDogMCxcbiAgICAgICAgbno6IC0xLFxuICAgICAgICBzaWduZWREaXN0OiBtaW5aIC0gcC56LFxuICAgICAgICBpblRhbmdlbnQ6IHAueCA+PSBtaW5YIC0gdGFuZ2VudFBhZCAmJiBwLnggPD0gbWF4WCArIHRhbmdlbnRQYWQsXG4gICAgICAgIHByaW9yaXR5QmlhczogMC4zNSxcbiAgICAgIH0sXG4gICAgXTtcblxuICAgIGZvciAoY29uc3QgZiBvZiBmYWNlcykge1xuICAgICAgaWYgKCFmLmluVGFuZ2VudCkgY29udGludWU7XG4gICAgICBpZiAoZi5zaWduZWREaXN0IDwgLTAuMjggfHwgZi5zaWduZWREaXN0ID4gbWF4RGlzdCkgY29udGludWU7XG4gICAgICBpZiAoXG4gICAgICAgIHJlc3BlY3RDb29sZG93biAmJlxuICAgICAgICBwLnNhbWVXYWxsQ29vbGRvd24gPiAwICYmXG4gICAgICAgIHAubGFzdFdhbGxGYWNlS2V5ID09PSBmLmtleVxuICAgICAgKSB7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgZWZmZWN0aXZlRGlzdCA9IE1hdGguYWJzKGYuc2lnbmVkRGlzdCkgKyBmLnByaW9yaXR5QmlhcztcbiAgICAgIGlmICghYmVzdCB8fCBlZmZlY3RpdmVEaXN0IDwgYmVzdC5kaXN0KSB7XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgZmFjZUtleTogZi5rZXksXG4gICAgICAgICAgbm9ybWFsWDogZi5ueCxcbiAgICAgICAgICBub3JtYWxaOiBmLm56LFxuICAgICAgICAgIGRpc3Q6IGVmZmVjdGl2ZURpc3QsXG4gICAgICAgICAgaXNGbG9hdGluZyxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH07XG5cbiAgZm9yIChjb25zdCB3YWxsIG9mIGNvdXJzZS53YWxsUGFuZWxzKSB7XG4gICAgY2hlY2tCb3hTaWRlcyhcbiAgICAgIHdhbGwuaWQsXG4gICAgICB3YWxsLmN4IC0gd2FsbC53ICogMC41LFxuICAgICAgd2FsbC5jeCArIHdhbGwudyAqIDAuNSxcbiAgICAgIHdhbGwuY3kgLSB3YWxsLmggKiAwLjUsXG4gICAgICB3YWxsLmN5ICsgd2FsbC5oICogMC41LFxuICAgICAgd2FsbC5jeiAtIHdhbGwuZCAqIDAuNSxcbiAgICAgIHdhbGwuY3ogKyB3YWxsLmQgKiAwLjUsXG4gICAgICBCb29sZWFuKHdhbGwuaXNGbG9hdGluZylcbiAgICApO1xuICB9XG5cbiAgZm9yIChjb25zdCBwbGF0IG9mIGNvdXJzZS5wbGF0Zm9ybXMpIHtcbiAgICBpZiAocC55ID4gcGxhdC50b3BZICsgMC4yNSkgY29udGludWU7XG4gICAgY29uc3QgYm90WSA9IHBsYXQudG9wWSAtIChwbGF0LmJ1aWxkaW5nSGVpZ2h0ID8/IHBsYXQudG9wWSArIDIwKTtcbiAgICBjaGVja0JveFNpZGVzKFxuICAgICAgcGxhdC5pZCxcbiAgICAgIHBsYXQuY3ggLSBwbGF0LncgKiAwLjUsXG4gICAgICBwbGF0LmN4ICsgcGxhdC53ICogMC41LFxuICAgICAgYm90WSxcbiAgICAgIHBsYXQudG9wWSxcbiAgICAgIHBsYXQuY3ogLSBwbGF0LmQgKiAwLjUsXG4gICAgICBwbGF0LmN6ICsgcGxhdC5kICogMC41LFxuICAgICAgZmFsc2VcbiAgICApO1xuICB9XG5cbiAgcmV0dXJuIGJlc3Q7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgR3JvdW5kSGl0IHtcbiAgdG9wWTogbnVtYmVyO1xuICBzZWN0aW9uOiBudW1iZXI7XG4gIGdvYWxUaWVyOiBHb2FsVGllciB8IG51bGw7XG4gIGlzR29sZGVuTGVkZ2U/OiBib29sZWFuO1xuICBsaWZ0SWQ6IHN0cmluZyB8IG51bGw7XG4gIHJvdFBsYXRJZDogc3RyaW5nIHwgbnVsbDtcbiAgc2xpZGVJZDogc3RyaW5nIHwgbnVsbDtcbiAgZGlzY0lkOiBzdHJpbmcgfCBudWxsO1xuICByYW1wSWQ6IHN0cmluZyB8IG51bGw7XG4gIHJhbXBCb29zdFNwZWVkPzogbnVtYmVyO1xuICByYW1wTGF1bmNoVnk/OiBudW1iZXI7XG4gIHJhbXBFbmRaPzogbnVtYmVyO1xufVxuXG4vKipcbiAqIEZpbmQgdGhlIGhpZ2hlc3Qgd2Fsa2FibGUgc3VyZmFjZSBiZW5lYXRoICh4LCB5LCB6KS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHF1ZXJ5R3JvdW5kQmVsb3coXG4gIGNvdXJzZTogQ291cnNlRGF0YSxcbiAgeDogbnVtYmVyLFxuICB5OiBudW1iZXIsXG4gIHo6IG51bWJlcixcbiAgcmFkaXVzID0gUEhZU0lDUy5QTEFZRVJfUkFESVVTXG4pOiBHcm91bmRIaXQgfCBudWxsIHtcbiAgbGV0IGJlc3Q6IEdyb3VuZEhpdCB8IG51bGwgPSBudWxsO1xuICBjb25zdCByID0gcmFkaXVzICogMC44ODtcblxuICAvLyAxLiBTdGF0aWMgRGVja3MgJiBGbG9hdGluZyBMZWRnZXNcbiAgZm9yIChjb25zdCBwbGF0IG9mIGNvdXJzZS5wbGF0Zm9ybXMpIHtcbiAgICBjb25zdCBoYWxmVyA9IHBsYXQudyAqIDAuNSArIHI7XG4gICAgY29uc3QgaGFsZkQgPSBwbGF0LmQgKiAwLjUgKyByO1xuICAgIGlmIChcbiAgICAgIHggPj0gcGxhdC5jeCAtIGhhbGZXICYmXG4gICAgICB4IDw9IHBsYXQuY3ggKyBoYWxmVyAmJlxuICAgICAgeiA+PSBwbGF0LmN6IC0gaGFsZkQgJiZcbiAgICAgIHogPD0gcGxhdC5jeiArIGhhbGZEXG4gICAgKSB7XG4gICAgICBpZiAocGxhdC50b3BZIDw9IHkgKyBQSFlTSUNTLlNURVBfVVBfVE9MRVJBTkNFICYmICghYmVzdCB8fCBwbGF0LnRvcFkgPiBiZXN0LnRvcFkpKSB7XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgdG9wWTogcGxhdC50b3BZLFxuICAgICAgICAgIHNlY3Rpb246IHBsYXQuc2VjdGlvbixcbiAgICAgICAgICBnb2FsVGllcjogcGxhdC5pc0dvYWwgPz8gbnVsbCxcbiAgICAgICAgICBpc0dvbGRlbkxlZGdlOiBCb29sZWFuKHBsYXQuaXNHb2xkZW5MZWRnZSksXG4gICAgICAgICAgbGlmdElkOiBudWxsLFxuICAgICAgICAgIHJvdFBsYXRJZDogbnVsbCxcbiAgICAgICAgICBzbGlkZUlkOiBudWxsLFxuICAgICAgICAgIGRpc2NJZDogbnVsbCxcbiAgICAgICAgICByYW1wSWQ6IG51bGwsXG4gICAgICAgIH07XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLy8gMi4gWCAvIFogU2xpZGluZyBGbG9vcnNcbiAgZm9yIChjb25zdCBzcCBvZiBjb3Vyc2Uuc2xpZGluZ1BsYXRmb3Jtcykge1xuICAgIGNvbnN0IGhhbGZXID0gc3AudyAqIDAuNSArIHI7XG4gICAgY29uc3QgaGFsZkQgPSBzcC5kICogMC41ICsgcjtcbiAgICBpZiAoXG4gICAgICB4ID49IHNwLmN1cnJlbnRYIC0gaGFsZlcgJiZcbiAgICAgIHggPD0gc3AuY3VycmVudFggKyBoYWxmVyAmJlxuICAgICAgeiA+PSBzcC5jdXJyZW50WiAtIGhhbGZEICYmXG4gICAgICB6IDw9IHNwLmN1cnJlbnRaICsgaGFsZkRcbiAgICApIHtcbiAgICAgIGlmIChcbiAgICAgICAgc3AudG9wWSA8PSB5ICsgUEhZU0lDUy5TVEVQX1VQX1RPTEVSQU5DRSArIDAuMTQgJiZcbiAgICAgICAgKCFiZXN0IHx8IHNwLnRvcFkgPiBiZXN0LnRvcFkpXG4gICAgICApIHtcbiAgICAgICAgYmVzdCA9IHtcbiAgICAgICAgICB0b3BZOiBzcC50b3BZLFxuICAgICAgICAgIHNlY3Rpb246IHNwLnNlY3Rpb24sXG4gICAgICAgICAgZ29hbFRpZXI6IG51bGwsXG4gICAgICAgICAgbGlmdElkOiBudWxsLFxuICAgICAgICAgIHJvdFBsYXRJZDogbnVsbCxcbiAgICAgICAgICBzbGlkZUlkOiBzcC5pZCxcbiAgICAgICAgICBkaXNjSWQ6IG51bGwsXG4gICAgICAgICAgcmFtcElkOiBudWxsLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vIDMuIENvdW50ZXItUm90YXRpbmcgQ2lyY3VsYXIgRGlzY3NcbiAgZm9yIChjb25zdCBkaXNjIG9mIGNvdXJzZS5yb3RhdGluZ0Rpc2NzKSB7XG4gICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoeCAtIGRpc2MuY3gsIHogLSBkaXNjLmN6KTtcbiAgICBpZiAoZGlzdCA8PSBkaXNjLnJhZGl1cyArIHIpIHtcbiAgICAgIGlmIChcbiAgICAgICAgZGlzYy50b3BZIDw9IHkgKyBQSFlTSUNTLlNURVBfVVBfVE9MRVJBTkNFICsgMC4xNCAmJlxuICAgICAgICAoIWJlc3QgfHwgZGlzYy50b3BZID4gYmVzdC50b3BZKVxuICAgICAgKSB7XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgdG9wWTogZGlzYy50b3BZLFxuICAgICAgICAgIHNlY3Rpb246IGRpc2Muc2VjdGlvbixcbiAgICAgICAgICBnb2FsVGllcjogbnVsbCxcbiAgICAgICAgICBsaWZ0SWQ6IG51bGwsXG4gICAgICAgICAgcm90UGxhdElkOiBudWxsLFxuICAgICAgICAgIHNsaWRlSWQ6IG51bGwsXG4gICAgICAgICAgZGlzY0lkOiBkaXNjLmlkLFxuICAgICAgICAgIHJhbXBJZDogbnVsbCxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyA0LiBSb3RhdGluZyBTa3ktQnJpZGdlIFBsYXRmb3JtcyAoT0JCIHRlc3QgbWF0Y2hpbmcgVGhyZWUuanMgcm90YXRpb24ueSlcbiAgZm9yIChjb25zdCBycCBvZiBjb3Vyc2Uucm90YXRpbmdQbGF0Zm9ybXMpIHtcbiAgICBjb25zdCBkeCA9IHggLSBycC5jeDtcbiAgICBjb25zdCBkeiA9IHogLSBycC5jejtcbiAgICBjb25zdCBjb3NBID0gTWF0aC5jb3MocnAuYW5nbGUpO1xuICAgIGNvbnN0IHNpbkEgPSBNYXRoLnNpbihycC5hbmdsZSk7XG4gICAgY29uc3QgbHggPSBkeCAqIGNvc0EgLSBkeiAqIHNpbkE7XG4gICAgY29uc3QgbHogPSBkeCAqIHNpbkEgKyBkeiAqIGNvc0E7XG4gICAgY29uc3QgaGFsZkxlbiA9IHJwLmxlbmd0aCAqIDAuNSArIHI7XG4gICAgY29uc3QgaGFsZldpZCA9IHJwLndpZHRoICogMC41ICsgcjtcbiAgICBpZiAoTWF0aC5hYnMobHgpIDw9IGhhbGZMZW4gJiYgTWF0aC5hYnMobHopIDw9IGhhbGZXaWQpIHtcbiAgICAgIGlmIChcbiAgICAgICAgcnAudG9wWSA8PSB5ICsgUEhZU0lDUy5TVEVQX1VQX1RPTEVSQU5DRSArIDAuMTQgJiZcbiAgICAgICAgKCFiZXN0IHx8IHJwLnRvcFkgPiBiZXN0LnRvcFkpXG4gICAgICApIHtcbiAgICAgICAgYmVzdCA9IHtcbiAgICAgICAgICB0b3BZOiBycC50b3BZLFxuICAgICAgICAgIHNlY3Rpb246IHJwLnNlY3Rpb24sXG4gICAgICAgICAgZ29hbFRpZXI6IG51bGwsXG4gICAgICAgICAgbGlmdElkOiBudWxsLFxuICAgICAgICAgIHJvdFBsYXRJZDogcnAuaWQsXG4gICAgICAgICAgc2xpZGVJZDogbnVsbCxcbiAgICAgICAgICBkaXNjSWQ6IG51bGwsXG4gICAgICAgICAgcmFtcElkOiBudWxsLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vIDUuIFZlcnRpY2FsIE1vdmluZyBMaWZ0c1xuICBmb3IgKGNvbnN0IGxpZnQgb2YgY291cnNlLm1vdmluZ0xpZnRzKSB7XG4gICAgY29uc3QgaGFsZlcgPSBsaWZ0LncgKiAwLjUgKyByO1xuICAgIGNvbnN0IGhhbGZEID0gbGlmdC5kICogMC41ICsgcjtcbiAgICBpZiAoXG4gICAgICB4ID49IGxpZnQuY3ggLSBoYWxmVyAmJlxuICAgICAgeCA8PSBsaWZ0LmN4ICsgaGFsZlcgJiZcbiAgICAgIHogPj0gbGlmdC5jeiAtIGhhbGZEICYmXG4gICAgICB6IDw9IGxpZnQuY3ogKyBoYWxmRFxuICAgICkge1xuICAgICAgaWYgKFxuICAgICAgICBsaWZ0LmN1cnJlbnRZIDw9IHkgKyBQSFlTSUNTLlNURVBfVVBfVE9MRVJBTkNFICsgMC4yNSAmJlxuICAgICAgICAoIWJlc3QgfHwgbGlmdC5jdXJyZW50WSA+IGJlc3QudG9wWSlcbiAgICAgICkge1xuICAgICAgICBiZXN0ID0ge1xuICAgICAgICAgIHRvcFk6IGxpZnQuY3VycmVudFksXG4gICAgICAgICAgc2VjdGlvbjogbGlmdC5zZWN0aW9uLFxuICAgICAgICAgIGdvYWxUaWVyOiBudWxsLFxuICAgICAgICAgIGxpZnRJZDogbGlmdC5pZCxcbiAgICAgICAgICByb3RQbGF0SWQ6IG51bGwsXG4gICAgICAgICAgc2xpZGVJZDogbnVsbCxcbiAgICAgICAgICBkaXNjSWQ6IG51bGwsXG4gICAgICAgICAgcmFtcElkOiBudWxsLFxuICAgICAgICB9O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vIDYuIENsaW1iYWJsZSBJbmNsaW5lZCBCb29zdCBSYW1wcyAoXHU2NTlDXHU5NzYyKVxuICBmb3IgKGNvbnN0IHJhbXAgb2YgY291cnNlLmJvb3N0UmFtcHMpIHtcbiAgICBjb25zdCBoYWxmVyA9IHJhbXAudyAqIDAuNSArIHI7XG4gICAgaWYgKFxuICAgICAgeCA+PSByYW1wLmN4IC0gaGFsZlcgJiZcbiAgICAgIHggPD0gcmFtcC5jeCArIGhhbGZXICYmXG4gICAgICB6IDw9IHJhbXAuelN0YXJ0ICsgciArIDAuMyAmJlxuICAgICAgeiA+PSByYW1wLnpFbmQgLSByIC0gMC4zXG4gICAgKSB7XG4gICAgICBjb25zdCBzcGFuID0gTWF0aC5tYXgoMC4xLCByYW1wLnpTdGFydCAtIHJhbXAuekVuZCk7XG4gICAgICBjb25zdCBmcmFjID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKHJhbXAuelN0YXJ0IC0geikgLyBzcGFuKSk7XG4gICAgICBjb25zdCByYW1wWSA9IHJhbXAuc3RhcnRZICsgKHJhbXAuZW5kWSAtIHJhbXAuc3RhcnRZKSAqIGZyYWM7XG4gICAgICBpZiAocmFtcFkgPD0geSArIFBIWVNJQ1MuU1RFUF9VUF9UT0xFUkFOQ0UgKyAwLjU1ICYmICghYmVzdCB8fCByYW1wWSA+IGJlc3QudG9wWSkpIHtcbiAgICAgICAgY29uc3QgcmFtcFNlY3Rpb24gPSBmcmFjID4gMC42NSA/IE1hdGgubWluKGNvdXJzZS50b3RhbEZsb29ycywgcmFtcC5zZWN0aW9uICsgMSkgOiByYW1wLnNlY3Rpb247XG4gICAgICAgIGJlc3QgPSB7XG4gICAgICAgICAgdG9wWTogcmFtcFksXG4gICAgICAgICAgc2VjdGlvbjogcmFtcFNlY3Rpb24sXG4gICAgICAgICAgZ29hbFRpZXI6IG51bGwsXG4gICAgICAgICAgbGlmdElkOiBudWxsLFxuICAgICAgICAgIHJvdFBsYXRJZDogbnVsbCxcbiAgICAgICAgICBzbGlkZUlkOiBudWxsLFxuICAgICAgICAgIGRpc2NJZDogbnVsbCxcbiAgICAgICAgICByYW1wSWQ6IHJhbXAuaWQsXG4gICAgICAgICAgcmFtcEJvb3N0U3BlZWQ6IHJhbXAuYm9vc3RTcGVlZCxcbiAgICAgICAgICByYW1wTGF1bmNoVnk6IHJhbXAubGF1bmNoVnksXG4gICAgICAgICAgcmFtcEVuZFo6IHJhbXAuekVuZCxcbiAgICAgICAgfTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gYmVzdDtcbn1cblxuLyoqXG4gKiBTdGVwIHBsYXllciBwaHlzaWNzIGJ5IGZpeGVkIGR0ICgxLzYwIHMpLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc3RlcFBhcmtvdXJQaHlzaWNzKFxuICBwOiBQbGF5ZXJTdGF0ZSxcbiAgaW5wdXQ6IElucHV0U3RhdGUsXG4gIGNvdXJzZTogQ291cnNlRGF0YSxcbiAgY2FtZXJhWWF3OiBudW1iZXIsXG4gIGR0OiBudW1iZXIsXG4gIGFsbG93Q29udHJvbDogYm9vbGVhbixcbiAgZXZlbnRzOiBQaHlzaWNzRXZlbnRzXG4pOiB2b2lkIHtcbiAgaWYgKHAuZ29hbFRpZXIgIT09IG51bGwpIHtcbiAgICBwLnZ4ICo9IE1hdGgubWF4KDAsIDEgLSAxMCAqIGR0KTtcbiAgICBwLnZ6ICo9IE1hdGgubWF4KDAsIDEgLSAxMCAqIGR0KTtcbiAgICBwLmFjdGlvbiA9ICdnb2FsJztcbiAgICByZXR1cm47XG4gIH1cblxuICAvLyBDYXJyeSBwbGF5ZXIgdmVydGljYWxseSBvbiBtb3ZpbmcgbGlmdFxuICBpZiAocC5ncm91bmRlZCAmJiBwLnJpZGluZ0xpZnRJZCkge1xuICAgIGNvbnN0IGxpZnQgPSBjb3Vyc2UubW92aW5nTGlmdHMuZmluZCgobCkgPT4gbC5pZCA9PT0gcC5yaWRpbmdMaWZ0SWQpO1xuICAgIGlmIChsaWZ0KSB7XG4gICAgICBwLnkgKz0gbGlmdC5jdXJyZW50WSAtIGxpZnQucHJldlk7XG4gICAgfVxuICB9XG5cbiAgLy8gQ2FycnkgcGxheWVyIGhvcml6b250YWxseSAoWCBvbmx5IHNvIDE2IG0vcyBmb3J3YXJkIGRhc2ggaXMgbmV2ZXIgc2xvd2VkISkgb24gc2xpZGluZyBmbG9vclxuICBpZiAocC5ncm91bmRlZCAmJiBwLnJpZGluZ1NsaWRlSWQpIHtcbiAgICBjb25zdCBzcCA9IGNvdXJzZS5zbGlkaW5nUGxhdGZvcm1zLmZpbmQoKHMpID0+IHMuaWQgPT09IHAucmlkaW5nU2xpZGVJZCk7XG4gICAgaWYgKHNwKSB7XG4gICAgICBwLnggKz0gc3AuY3VycmVudFggLSBzcC5wcmV2WDtcbiAgICB9XG4gIH1cblxuICAvLyBDYXJyeSBwbGF5ZXIgbGF0ZXJhbGx5IG9uIHJvdGF0aW5nIGRpc2MgKHdpdGhvdXQgc2xvd2luZyBmb3J3YXJkIC1aIGRhc2gpXG4gIGlmIChwLmdyb3VuZGVkICYmIHAucmlkaW5nRGlzY0lkKSB7XG4gICAgY29uc3QgZGlzYyA9IGNvdXJzZS5yb3RhdGluZ0Rpc2NzLmZpbmQoKGQpID0+IGQuaWQgPT09IHAucmlkaW5nRGlzY0lkKTtcbiAgICBpZiAoZGlzYykge1xuICAgICAgY29uc3QgZEEgPSBkaXNjLmFuZ2xlIC0gZGlzYy5wcmV2QW5nbGU7XG4gICAgICBpZiAoTWF0aC5hYnMoZEEpID4gMWUtNykge1xuICAgICAgICBjb25zdCBkeCA9IHAueCAtIGRpc2MuY3g7XG4gICAgICAgIGNvbnN0IGR6ID0gcC56IC0gZGlzYy5jejtcbiAgICAgICAgY29uc3QgY29zRCA9IE1hdGguY29zKGRBKTtcbiAgICAgICAgY29uc3Qgc2luRCA9IE1hdGguc2luKGRBKTtcbiAgICAgICAgcC54ID0gZGlzYy5jeCArIChkeCAqIGNvc0QgKyBkeiAqIHNpbkQpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vIENhcnJ5IHBsYXllciBsYXRlcmFsbHkgb24gcm90YXRpbmcgcGxhdGZvcm0gKHdpdGhvdXQgc2xvd2luZyBmb3J3YXJkIC1aIGRhc2gpXG4gIGlmIChwLmdyb3VuZGVkICYmIHAucmlkaW5nUm90UGxhdElkKSB7XG4gICAgY29uc3QgcnAgPSBjb3Vyc2Uucm90YXRpbmdQbGF0Zm9ybXMuZmluZCgocikgPT4gci5pZCA9PT0gcC5yaWRpbmdSb3RQbGF0SWQpO1xuICAgIGlmIChycCkge1xuICAgICAgY29uc3QgZEEgPSBycC5hbmdsZSAtIHJwLnByZXZBbmdsZTtcbiAgICAgIGlmIChNYXRoLmFicyhkQSkgPiAxZS03KSB7XG4gICAgICAgIGNvbnN0IGR4ID0gcC54IC0gcnAuY3g7XG4gICAgICAgIGNvbnN0IGR6ID0gcC56IC0gcnAuY3o7XG4gICAgICAgIGNvbnN0IGNvc0QgPSBNYXRoLmNvcyhkQSk7XG4gICAgICAgIGNvbnN0IHNpbkQgPSBNYXRoLnNpbihkQSk7XG4gICAgICAgIHAueCA9IHJwLmN4ICsgKGR4ICogY29zRCArIGR6ICogc2luRCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLy8gRGVjcmVtZW50IHRpbWVyc1xuICBpZiAocC5jb3lvdGVUaW1lciA+IDApIHAuY295b3RlVGltZXIgPSBNYXRoLm1heCgwLCBwLmNveW90ZVRpbWVyIC0gZHQpO1xuICBpZiAocC5qdW1wQnVmZmVyVGltZXIgPiAwKSBwLmp1bXBCdWZmZXJUaW1lciA9IE1hdGgubWF4KDAsIHAuanVtcEJ1ZmZlclRpbWVyIC0gZHQpO1xuICBpZiAocC53YWxsQ29vbGRvd24gPiAwKSBwLndhbGxDb29sZG93biA9IE1hdGgubWF4KDAsIHAud2FsbENvb2xkb3duIC0gZHQpO1xuICBpZiAocC5zYW1lV2FsbENvb2xkb3duID4gMCkgcC5zYW1lV2FsbENvb2xkb3duID0gTWF0aC5tYXgoMCwgcC5zYW1lV2FsbENvb2xkb3duIC0gZHQpO1xuICBpZiAocC53YWxsS2lja1RpbWVyID4gMCkgcC53YWxsS2lja1RpbWVyID0gTWF0aC5tYXgoMCwgcC53YWxsS2lja1RpbWVyIC0gZHQpO1xuICBpZiAocC5sYW5kVGltZXIgPiAwKSBwLmxhbmRUaW1lciA9IE1hdGgubWF4KDAsIHAubGFuZFRpbWVyIC0gZHQpO1xuICBpZiAocC5ib29zdFRpbWVyID4gMCkgcC5ib29zdFRpbWVyID0gTWF0aC5tYXgoMCwgcC5ib29zdFRpbWVyIC0gZHQpO1xuICBpZiAocC5qdW1wUGFkQ29vbGRvd24gPiAwKSBwLmp1bXBQYWRDb29sZG93biA9IE1hdGgubWF4KDAsIHAuanVtcFBhZENvb2xkb3duIC0gZHQpO1xuICBpZiAocC5iYXJIaXRDb29sZG93biA+IDApIHAuYmFySGl0Q29vbGRvd24gPSBNYXRoLm1heCgwLCBwLmJhckhpdENvb2xkb3duIC0gZHQpO1xuICBpZiAocC5wZW5kdWx1bUhpdENvb2xkb3duID4gMCkgcC5wZW5kdWx1bUhpdENvb2xkb3duID0gTWF0aC5tYXgoMCwgcC5wZW5kdWx1bUhpdENvb2xkb3duIC0gZHQpO1xuICBpZiAocC5idW1wZXJIaXRDb29sZG93biA+IDApIHAuYnVtcGVySGl0Q29vbGRvd24gPSBNYXRoLm1heCgwLCBwLmJ1bXBlckhpdENvb2xkb3duIC0gZHQpO1xuICBpZiAocC5haXJUcmlja0J1ZmZlclRpbWVyID4gMCkgcC5haXJUcmlja0J1ZmZlclRpbWVyID0gTWF0aC5tYXgoMCwgcC5haXJUcmlja0J1ZmZlclRpbWVyIC0gZHQpO1xuXG4gIGlmICghcC5ncm91bmRlZCkge1xuICAgIHAuYWlyVGltZSArPSBkdDtcbiAgfVxuXG4gIGlmIChwLmFpclRyaWNrQWN0aXZlKSB7XG4gICAgcC5haXJUcmlja1RpbWVyICs9IGR0O1xuICAgIGlmIChwLmFpclRyaWNrVGltZXIgPj0gcC5haXJUcmlja0R1cmF0aW9uKSB7XG4gICAgICBwLmFpclRyaWNrQWN0aXZlID0gZmFsc2U7XG4gICAgICBwLmFpclRyaWNrQXZhaWxhYmxlID0gdHJ1ZTtcbiAgICB9XG4gIH1cblxuICBpZiAoYWxsb3dDb250cm9sICYmIGlucHV0Lmp1bXBQcmVzc2VkKSB7XG4gICAgcC5qdW1wQnVmZmVyVGltZXIgPSBQSFlTSUNTLkpVTVBfQlVGRkVSO1xuICB9XG5cbiAgLy8gSG9yaXpvbnRhbCBzdGVlcmluZyBvbmx5IChBL0QsIExlZnQvUmlnaHQsIGxlZnQgc3RpY2sgWCkuXG4gIC8vIEZvcndhcmQgdmVsb2NpdHkgaXMgbG9ja2VkIHRvIGF1dG9tYXRpYyAxNiBtL3MgZGFzaCBpbW1lZGlhdGVseSB1cG9uIEdPIVxuICBjb25zdCBzdGVlclggPSBhbGxvd0NvbnRyb2wgPyBNYXRoLm1heCgtMSwgTWF0aC5taW4oMSwgaW5wdXQubW92ZVgpKSA6IDA7XG4gIGNvbnN0IHRhcmdldEZvcndhcmRTcGVlZCA9IGFsbG93Q29udHJvbFxuICAgID8gcC5ib29zdFRpbWVyID4gMFxuICAgICAgPyBQSFlTSUNTLkJPT1NUX1JVTl9TUEVFRFxuICAgICAgOiBQSFlTSUNTLkFVVE9fREFTSF9TUEVFRFxuICAgIDogMDtcblxuICAvLyBDaGVjayBpZiBwbGF5ZXIgaXMgY3VycmVudGx5IHVuZGVyIGEgbG93IGdhdGVcbiAgbGV0IHVuZGVyTG93R2F0ZSA9IGZhbHNlO1xuICBmb3IgKGNvbnN0IGdhdGUgb2YgY291cnNlLmxvd0dhdGVzKSB7XG4gICAgY29uc3QgaW5YID0gTWF0aC5hYnMocC54IC0gZ2F0ZS5jeCkgPCBnYXRlLndpZHRoICogMC41ICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTO1xuICAgIGNvbnN0IGluWiA9IE1hdGguYWJzKHAueiAtIGdhdGUuY3opIDwgZ2F0ZS5kZXB0aCAqIDAuNSArIFBIWVNJQ1MuUExBWUVSX1JBRElVUyArIDAuMTU7XG4gICAgY29uc3QgaW5ZID0gcC55ID49IGdhdGUuZmxvb3JZIC0gMC4zICYmIHAueSA8IGdhdGUuZmxvb3JZICsgZ2F0ZS5jbGVhcmFuY2VZICsgMC41O1xuICAgIGlmIChpblggJiYgaW5aICYmIGluWSkge1xuICAgICAgdW5kZXJMb3dHYXRlID0gdHJ1ZTtcbiAgICAgIGJyZWFrO1xuICAgIH1cbiAgfVxuXG4gIC8vID09PT09IENPTlRJTlVPVVMgQUVSSUFMIFZFUlRJQ0FMIEZMSVAgVFJJQ0sgKFNoaWZ0IC8gU2xpZGUgaW4gbWlkLWFpcjsgcmUtaW5wdXQgYWZ0ZXIgZWFjaCBzcGluISkgPT09PT1cbiAgaWYgKGFsbG93Q29udHJvbCAmJiAhcC5ncm91bmRlZCkge1xuICAgIGlmIChpbnB1dC5zbGlkZVByZXNzZWQpIHtcbiAgICAgIGlmIChwLmFpclRyaWNrQWN0aXZlKSB7XG4gICAgICAgIC8vIEJ1ZmZlciBuZXh0IHNwaW4gaWYgdGFwcGVkIGp1c3QgYmVmb3JlIGN1cnJlbnQgMzYwXHUwMEIwIGZsaXAgY29tcGxldGVzXG4gICAgICAgIHAuYWlyVHJpY2tCdWZmZXJUaW1lciA9IDAuMTQ7XG4gICAgICB9IGVsc2UgaWYgKHAuYWlyVHJpY2tBdmFpbGFibGUpIHtcbiAgICAgICAgcC5haXJUcmlja0F2YWlsYWJsZSA9IGZhbHNlO1xuICAgICAgICBwLmFpclRyaWNrQWN0aXZlID0gdHJ1ZTtcbiAgICAgICAgcC5haXJUcmlja1RpbWVyID0gMDtcbiAgICAgICAgcC5haXJUcmlja0R1cmF0aW9uID0gUEhZU0lDUy5BSVJfVFJJQ0tfRFVSQVRJT047XG4gICAgICAgIHAuYWlyVHJpY2tQZW5kaW5nTGFuZGluZyA9IHRydWU7XG4gICAgICAgIHAuYWlyU3BpbkNvdW50ICs9IDE7XG4gICAgICAgIHAuYWlyVHJpY2tCdWZmZXJUaW1lciA9IDA7XG4gICAgICAgIGV2ZW50cy5vbkFpclRyaWNrU3RhcnQocC5haXJTcGluQ291bnQsIHAuYWlyVGltZSk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChwLmFpclRyaWNrQnVmZmVyVGltZXIgPiAwICYmICFwLmFpclRyaWNrQWN0aXZlICYmIHAuYWlyVHJpY2tBdmFpbGFibGUpIHtcbiAgICAgIHAuYWlyVHJpY2tBdmFpbGFibGUgPSBmYWxzZTtcbiAgICAgIHAuYWlyVHJpY2tBY3RpdmUgPSB0cnVlO1xuICAgICAgcC5haXJUcmlja1RpbWVyID0gMDtcbiAgICAgIHAuYWlyVHJpY2tEdXJhdGlvbiA9IFBIWVNJQ1MuQUlSX1RSSUNLX0RVUkFUSU9OO1xuICAgICAgcC5haXJUcmlja1BlbmRpbmdMYW5kaW5nID0gdHJ1ZTtcbiAgICAgIHAuYWlyU3BpbkNvdW50ICs9IDE7XG4gICAgICBwLmFpclRyaWNrQnVmZmVyVGltZXIgPSAwO1xuICAgICAgZXZlbnRzLm9uQWlyVHJpY2tTdGFydChwLmFpclNwaW5Db3VudCwgcC5haXJUaW1lKTtcbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBHUk9VTkQgU0xJREUgKFNoaWZ0IC8gU2xpZGUgd2hpbGUgZ3JvdW5kZWQ7IHByZXNlcnZlcyAxNiBtL3MgZm9yd2FyZCBkYXNoISkgPT09PT1cbiAgaWYgKGFsbG93Q29udHJvbCAmJiBwLmdyb3VuZGVkICYmICFwLnNsaWRpbmcgJiYgKGlucHV0LnNsaWRlUHJlc3NlZCB8fCBpbnB1dC5zbGlkZUhlbGQpKSB7XG4gICAgcC5zbGlkaW5nID0gdHJ1ZTtcbiAgICBwLnNsaWRlVGltZXIgPSBQSFlTSUNTLlNMSURFX0RVUkFUSU9OO1xuICAgIGV2ZW50cy5vblNsaWRlU3RhcnQoKTtcbiAgfVxuXG4gIGlmIChwLnNsaWRpbmcpIHtcbiAgICBwLnNsaWRlVGltZXIgLT0gZHQ7XG4gICAgY29uc3QgdGFyZ2V0VnggPSBzdGVlclggKiBQSFlTSUNTLlNURUVSX1NQRUVEICogMC44NTtcbiAgICBjb25zdCBzbGlkZUFjY2VsID0gTWF0aC5hYnMoc3RlZXJYKSA+IDAuMDUgPyA0Mi4wIDogMjQuMDtcbiAgICBwLnZ4ICs9ICh0YXJnZXRWeCAtIHAudngpICogTWF0aC5taW4oMSwgc2xpZGVBY2NlbCAqIGR0KTtcbiAgICBpZiAoKHAuc2xpZGVUaW1lciA8PSAwICYmICFpbnB1dC5zbGlkZUhlbGQgJiYgIXVuZGVyTG93R2F0ZSkgfHwgIXAuZ3JvdW5kZWQpIHtcbiAgICAgIGlmICghdW5kZXJMb3dHYXRlKSB7XG4gICAgICAgIHAuc2xpZGluZyA9IGZhbHNlO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcC5zbGlkZVRpbWVyID0gMC4wODtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBBVVRPTUFUSUMgMTYgbS9zIEZPUldBUkQgREFTSCArIFJFU1BPTlNJVkUgSE9SSVpPTlRBTCBTVEVFUklORyA9PT09PVxuICBpZiAoIWFsbG93Q29udHJvbCkge1xuICAgIHAudnggPSAwO1xuICAgIHAudnogPSAwO1xuICB9IGVsc2Uge1xuICAgIC8vIExvY2sgZm9yd2FyZCB2ZWxvY2l0eSB0byBhdCBsZWFzdCAxNiBtL3MgKHNtb290aGx5IGVhc2luZyBkb3duIGZyb20gYm9vc3QgcGFkcy9yYW1wcylcbiAgICBjb25zdCBkZXNpcmVkVnogPSAtdGFyZ2V0Rm9yd2FyZFNwZWVkO1xuICAgIGlmIChwLnZ6ID4gZGVzaXJlZFZ6KSB7XG4gICAgICBwLnZ6ID0gZGVzaXJlZFZ6O1xuICAgIH0gZWxzZSB7XG4gICAgICBwLnZ6ICs9IChkZXNpcmVkVnogLSBwLnZ6KSAqIE1hdGgubWluKDEsIDYuMCAqIGR0KTtcbiAgICB9XG5cbiAgICBpZiAoIXAuc2xpZGluZykge1xuICAgICAgY29uc3QgdGFyZ2V0VnggPSBzdGVlclggKiBQSFlTSUNTLlNURUVSX1NQRUVEO1xuICAgICAgY29uc3QgYWlyQWNjZWwgPSBwLndhbGxLaWNrVGltZXIgPiAwLjExID8gMTEuNSA6IFBIWVNJQ1MuQUlSX0FDQ0VMO1xuICAgICAgY29uc3QgYWNjZWwgPSBwLmdyb3VuZGVkXG4gICAgICAgID8gTWF0aC5hYnMoc3RlZXJYKSA+IDAuMDVcbiAgICAgICAgICA/IFBIWVNJQ1MuR1JPVU5EX0FDQ0VMXG4gICAgICAgICAgOiBQSFlTSUNTLkdST1VORF9GUklDVElPTlxuICAgICAgICA6IE1hdGguYWJzKHN0ZWVyWCkgPiAwLjA1XG4gICAgICAgICAgPyBhaXJBY2NlbFxuICAgICAgICAgIDogUEhZU0lDUy5BSVJfRlJJQ1RJT047XG5cbiAgICAgIGNvbnN0IGZhY3RvciA9IE1hdGgubWluKDEsIGFjY2VsICogZHQpO1xuICAgICAgcC52eCArPSAodGFyZ2V0VnggLSBwLnZ4KSAqIGZhY3RvcjtcbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBKVU1QIC8gVU5JVkVSU0FMIFdBTEwtS0lDSyAvIERPVUJMRSBKVU1QID09PT09XG4gIHAud2FsbFJ1bm5pbmcgPSBmYWxzZTtcbiAgcC53YWxsU2lkZSA9IDA7XG5cbiAgLy8gMSkgTm9ybWFsIEdyb3VuZCAvIENveW90ZSBKdW1wXG4gIGlmIChwLmp1bXBCdWZmZXJUaW1lciA+IDAgJiYgcC5jb3lvdGVUaW1lciA+IDAgJiYgIXVuZGVyTG93R2F0ZSkge1xuICAgIHAuanVtcEJ1ZmZlclRpbWVyID0gMDtcbiAgICBwLmNveW90ZVRpbWVyID0gMDtcbiAgICBwLmdyb3VuZGVkID0gZmFsc2U7XG4gICAgcC5mcm9tSnVtcFBhZCA9IGZhbHNlO1xuICAgIHAucmlkaW5nTGlmdElkID0gbnVsbDtcbiAgICBwLnJpZGluZ1JvdFBsYXRJZCA9IG51bGw7XG4gICAgcC5yaWRpbmdTbGlkZUlkID0gbnVsbDtcbiAgICBwLnJpZGluZ0Rpc2NJZCA9IG51bGw7XG4gICAgcC5zbGlkaW5nID0gZmFsc2U7XG4gICAgcC52eSA9IFBIWVNJQ1MuSlVNUF9WRUw7XG4gICAgZXZlbnRzLm9uSnVtcCgpO1xuICB9XG4gIC8vIDIpIFVuaXZlcnNhbCBXYWxsLUtpY2sgKEFMTCB3YWxsczogbG9uZ2l0dWRpbmFsIHNpZGUgd2FsbHMsIFx1MjUxNy9cdTI1MUIsIFx1MjUwMiBwYW5lbHMsIHBsYXRmb3JtcyBcdTIwMTQgbWFpbnRhaW5zIDE2IG0vcyBmb3J3YXJkISlcbiAgZWxzZSBpZiAoXG4gICAgYWxsb3dDb250cm9sICYmXG4gICAgIXAuZ3JvdW5kZWQgJiZcbiAgICBwLmNveW90ZVRpbWVyIDw9IDAgJiZcbiAgICBwLmp1bXBCdWZmZXJUaW1lciA+IDAgJiZcbiAgICBwLndhbGxDb29sZG93biA8PSAwXG4gICkge1xuICAgIGNvbnN0IHdhbGxIaXQgPSBmaW5kTmVhcmJ5V2FsbChjb3Vyc2UsIHAsIFBIWVNJQ1MuV0FMTEtJQ0tfUFJPWElNSVRZLCB0cnVlKTtcbiAgICBpZiAod2FsbEhpdCkge1xuICAgICAgcC5qdW1wQnVmZmVyVGltZXIgPSAwO1xuICAgICAgcC53YWxsQ29vbGRvd24gPSAwLjA1O1xuICAgICAgcC5zYW1lV2FsbENvb2xkb3duID0gMC4yMjtcbiAgICAgIHAubGFzdFdhbGxGYWNlS2V5ID0gd2FsbEhpdC5mYWNlS2V5O1xuICAgICAgcC53YWxsS2lja1RpbWVyID0gMC4yMTtcbiAgICAgIHAud2FsbE5vcm1hbFggPSB3YWxsSGl0Lm5vcm1hbFg7XG4gICAgICBwLndhbGxOb3JtYWxaID0gd2FsbEhpdC5ub3JtYWxaO1xuICAgICAgcC5zbGlkaW5nID0gZmFsc2U7XG4gICAgICBwLmZyb21KdW1wUGFkID0gZmFsc2U7XG5cbiAgICAgIHAudnkgPSBQSFlTSUNTLldBTExLSUNLX1VQO1xuICAgICAgLy8gTGF0ZXJhbCBraWNrIGF3YXkgZnJvbSB3YWxsICsgc3RlZXJpbmcgaW5mbHVlbmNlOyBORVZFUiBzbG93IGZvcndhcmQgc3BlZWQhXG4gICAgICBjb25zdCBraWNrRGlyWCA9XG4gICAgICAgIHdhbGxIaXQubm9ybWFsWCAhPT0gMFxuICAgICAgICAgID8gd2FsbEhpdC5ub3JtYWxYXG4gICAgICAgICAgOiBNYXRoLmFicyhzdGVlclgpID4gMC4xXG4gICAgICAgICAgICA/IE1hdGguc2lnbihzdGVlclgpXG4gICAgICAgICAgICA6IHAueCA+PSAwXG4gICAgICAgICAgICAgID8gLTFcbiAgICAgICAgICAgICAgOiAxO1xuICAgICAgcC52eCA9IGtpY2tEaXJYICogUEhZU0lDUy5XQUxMS0lDS19PVVQgKyBzdGVlclggKiA0LjQ7XG4gICAgICBwLnZ6ID0gTWF0aC5taW4ocC52eiwgLVBIWVNJQ1MuQVVUT19EQVNIX1NQRUVEKTtcbiAgICAgIGV2ZW50cy5vbldhbGxLaWNrKCk7XG4gICAgfVxuICAgIC8vIDMpIERvdWJsZSBKdW1wIGluIG1pZC1haXIgKHdoZW4gbm90IG5lYXIgYSB3YWxsOyByZXNldHMgb24gbGFuZGluZyEpXG4gICAgZWxzZSBpZiAocC5kb3VibGVKdW1wQXZhaWxhYmxlKSB7XG4gICAgICBwLmp1bXBCdWZmZXJUaW1lciA9IDA7XG4gICAgICBwLmRvdWJsZUp1bXBBdmFpbGFibGUgPSBmYWxzZTtcbiAgICAgIHAuZnJvbUp1bXBQYWQgPSBmYWxzZTtcbiAgICAgIHAudnkgPSBQSFlTSUNTLkRPVUJMRV9KVU1QX1ZFTDtcbiAgICAgIGlmIChNYXRoLmFicyhzdGVlclgpID4gMC4wOCkge1xuICAgICAgICBwLnZ4ID0gcC52eCAqIDAuMzUgKyBzdGVlclggKiBQSFlTSUNTLlNURUVSX1NQRUVEICogMC42NTtcbiAgICAgIH1cbiAgICAgIHAudnogPSBNYXRoLm1pbihwLnZ6LCAtUEhZU0lDUy5BVVRPX0RBU0hfU1BFRUQpO1xuICAgICAgZXZlbnRzLm9uRG91YmxlSnVtcCgpO1xuICAgIH1cbiAgfVxuXG4gIC8vIFZhcmlhYmxlIGp1bXAgaGVpZ2h0IChzaG9ydCB0YXApIFx1MjAxNCBORVZFUiBjdXQganVtcC1wYWQgYXJjcyBzaG9ydCFcbiAgaWYgKFxuICAgICFwLmdyb3VuZGVkICYmXG4gICAgcC52eSA+IDQuMCAmJlxuICAgICFpbnB1dC5qdW1wSGVsZCAmJlxuICAgIHAud2FsbEtpY2tUaW1lciA8PSAwICYmXG4gICAgcC5qdW1wUGFkQ29vbGRvd24gPD0gMCAmJlxuICAgICFwLmZyb21KdW1wUGFkXG4gICkge1xuICAgIHAudnkgLT0gUEhZU0lDUy5HUkFWSVRZICogMC40OCAqIGR0O1xuICB9XG5cbiAgLy8gR3Jhdml0eSArIGdlbnRsZSB3YWxsLXNsaWRlIGFzc2lzdCB3aGVuIGZhbGxpbmcgcmlnaHQgbmV4dCB0byBhbnkgd2FsbFxuICBpZiAoIXAuZ3JvdW5kZWQpIHtcbiAgICBwLnZ5IC09IFBIWVNJQ1MuR1JBVklUWSAqIGR0O1xuICAgIGlmIChwLnZ5IDw9IDApIHtcbiAgICAgIHAuZnJvbUp1bXBQYWQgPSBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHAudnkgPCAtMzQpIHAudnkgPSAtMzQ7XG5cbiAgICBpZiAoYWxsb3dDb250cm9sICYmIHAudnkgPCAtMC44ICYmIHAud2FsbEtpY2tUaW1lciA8PSAwKSB7XG4gICAgICBjb25zdCBzbGlkZVdhbGwgPSBmaW5kTmVhcmJ5V2FsbChjb3Vyc2UsIHAsIFBIWVNJQ1MuV0FMTF9TTElERV9QUk9YSU1JVFksIGZhbHNlKTtcbiAgICAgIGlmIChzbGlkZVdhbGwpIHtcbiAgICAgICAgaWYgKHAudnkgPCBQSFlTSUNTLldBTExfU0xJREVfTUFYX0ZBTEwpIHtcbiAgICAgICAgICBwLnZ5ID0gUEhZU0lDUy5XQUxMX1NMSURFX01BWF9GQUxMO1xuICAgICAgICB9XG4gICAgICAgIHAud2FsbFJ1bm5pbmcgPSB0cnVlO1xuICAgICAgICBjb25zdCByaWdodFggPSBNYXRoLmNvcyhjYW1lcmFZYXcpO1xuICAgICAgICBjb25zdCByaWdodFogPSAtTWF0aC5zaW4oY2FtZXJhWWF3KTtcbiAgICAgICAgY29uc3QgZG90UiA9IHNsaWRlV2FsbC5ub3JtYWxYICogcmlnaHRYICsgc2xpZGVXYWxsLm5vcm1hbFogKiByaWdodFo7XG4gICAgICAgIHAud2FsbFNpZGUgPSBkb3RSIDwgMCA/IDEgOiAtMTtcbiAgICAgICAgcC53YWxsU3RlcFRpbWVyICs9IGR0O1xuICAgICAgICBpZiAocC53YWxsU3RlcFRpbWVyID49IDAuMjIpIHtcbiAgICAgICAgICBwLndhbGxTdGVwVGltZXIgPSAwO1xuICAgICAgICAgIGV2ZW50cy5vbldhbGxSdW5TdGVwKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyBJbnRlZ3JhdGUgaG9yaXpvbnRhbCBtb3Rpb25cbiAgY29uc3QgcHJldlggPSBwLng7XG4gIGNvbnN0IHByZXZZID0gcC55O1xuICBjb25zdCBwcmV2WiA9IHAuejtcblxuICBwLnggKz0gcC52eCAqIGR0O1xuICBwLnogKz0gcC52eiAqIGR0O1xuXG4gIC8vIExvdy1nYXRlIGJlYW0gY29sbGlzaW9uXG4gIGNvbnN0IHBsYXllckhlaWdodCA9IHAuc2xpZGluZyA/IFBIWVNJQ1MuU0xJREVfSEVJR0hUIDogUEhZU0lDUy5TVEFORF9IRUlHSFQ7XG4gIGZvciAoY29uc3QgZ2F0ZSBvZiBjb3Vyc2UubG93R2F0ZXMpIHtcbiAgICBjb25zdCBiZWFtQm90dG9tID0gZ2F0ZS5mbG9vclkgKyBnYXRlLmNsZWFyYW5jZVk7XG4gICAgY29uc3QgYmVhbVRvcCA9IGJlYW1Cb3R0b20gKyBnYXRlLmJlYW1IZWlnaHQ7XG4gICAgY29uc3QgcGxheWVyQm90dG9tID0gcC55O1xuICAgIGNvbnN0IHBsYXllclRvcCA9IHAueSArIHBsYXllckhlaWdodDtcblxuICAgIGNvbnN0IG92ZXJsYXBzWSA9IHBsYXllclRvcCA+IGJlYW1Cb3R0b20gJiYgcGxheWVyQm90dG9tIDwgYmVhbVRvcDtcbiAgICBjb25zdCBvdmVybGFwc1ggPSBNYXRoLmFicyhwLnggLSBnYXRlLmN4KSA8IGdhdGUud2lkdGggKiAwLjUgKyBQSFlTSUNTLlBMQVlFUl9SQURJVVM7XG4gICAgY29uc3QgaGFsZkQgPSBnYXRlLmRlcHRoICogMC41ICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTO1xuICAgIGNvbnN0IG92ZXJsYXBzWiA9IE1hdGguYWJzKHAueiAtIGdhdGUuY3opIDwgaGFsZkQ7XG5cbiAgICBpZiAob3ZlcmxhcHNZICYmIG92ZXJsYXBzWCAmJiBvdmVybGFwc1opIHtcbiAgICAgIGlmIChwcmV2WiA+PSBnYXRlLmN6KSB7XG4gICAgICAgIHAueiA9IGdhdGUuY3ogKyBoYWxmRCArIDAuMDE7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBwLnogPSBnYXRlLmN6IC0gaGFsZkQgLSAwLjAxO1xuICAgICAgfVxuICAgICAgcC52eiA9IDA7XG4gICAgfVxuICB9XG5cbiAgLy8gU29saWQgc2lkZSBBQUJCIGNvbGxpc2lvbiBmb3IgYWxsIHdhbGwgcGFuZWxzIChkZWZsZWN0cyBsYXRlcmFsbHkgc28gMTYgbS9zIGZvcndhcmQgZGFzaCBpcyBORVZFUiBzdG9wcGVkISlcbiAgZm9yIChjb25zdCB3YWxsIG9mIGNvdXJzZS53YWxsUGFuZWxzKSB7XG4gICAgY29uc3QgaGFsZlcgPSB3YWxsLncgKiAwLjUgKyBQSFlTSUNTLlBMQVlFUl9SQURJVVM7XG4gICAgY29uc3QgaGFsZkggPSB3YWxsLmggKiAwLjU7XG4gICAgY29uc3QgaGFsZkQgPSB3YWxsLmQgKiAwLjUgKyBQSFlTSUNTLlBMQVlFUl9SQURJVVM7XG4gICAgaWYgKFxuICAgICAgcC55ICsgcGxheWVySGVpZ2h0ID4gd2FsbC5jeSAtIGhhbGZIICsgMC4wNSAmJlxuICAgICAgcC55IDwgd2FsbC5jeSArIGhhbGZIIC0gMC4wNSAmJlxuICAgICAgTWF0aC5hYnMocC54IC0gd2FsbC5jeCkgPCBoYWxmVyAmJlxuICAgICAgTWF0aC5hYnMocC56IC0gd2FsbC5jeikgPCBoYWxmRFxuICAgICkge1xuICAgICAgY29uc3Qgc2duID0gTWF0aC5zaWduKHByZXZYIC0gd2FsbC5jeCB8fCBwLnggLSB3YWxsLmN4IHx8IChwLnggPj0gMCA/IC0xIDogMSkpO1xuICAgICAgcC54ID0gd2FsbC5jeCArIHNnbiAqIChoYWxmVyArIDAuMDA1KTtcbiAgICAgIGlmICgoc2duID4gMCAmJiBwLnZ4IDwgMCkgfHwgKHNnbiA8IDAgJiYgcC52eCA+IDApKSBwLnZ4ID0gMDtcbiAgICB9XG4gIH1cblxuICAvLyBJbnRlZ3JhdGUgdmVydGljYWwgbW90aW9uXG4gIHAueSArPSBwLnZ5ICogZHQ7XG5cbiAgLy8gPT09PT0gSElHSC1BTFRJVFVERSBIRUFSVCBSSU5HIFBBU1MtVEhST1VHSCBDSEVDSyAoKzEsMDAwLDAwMCBwdHMsIG9uY2UgcGVyIHJ1biwgZGVzY2VuZGluZyBvbmx5ISkgPT09PT1cbiAgY29uc3QgaHIgPSBjb3Vyc2UuaGVhcnRSaW5nO1xuICBpZiAoIXAuaGVhcnRSaW5nQ2xlYXJlZCAmJiBwcmV2WiA+PSBoci56ICYmIHAueiA8PSBoci56ICYmIHAudnkgPCAtMC41KSB7XG4gICAgY29uc3QgZnJhYyA9IChwcmV2WiAtIGhyLnopIC8gTWF0aC5tYXgoMWUtNSwgcHJldlogLSBwLnopO1xuICAgIGNvbnN0IGl4ID0gcHJldlggKyAocC54IC0gcHJldlgpICogZnJhYztcbiAgICBjb25zdCBpeSA9IHByZXZZICsgKHAueSAtIHByZXZZKSAqIGZyYWM7XG4gICAgY29uc3QgY2VudGVyWSA9IGl5ICsgMC44NTtcbiAgICBjb25zdCBueCA9IChpeCAtIGhyLngpIC8gaHIucmFkaXVzWDtcbiAgICBjb25zdCBueSA9IChjZW50ZXJZIC0gaHIueSkgLyBoci5yYWRpdXNZO1xuICAgIGlmIChueCAqIG54ICsgbnkgKiBueSA8PSAxLjApIHtcbiAgICAgIHAuaGVhcnRSaW5nQ2xlYXJlZCA9IHRydWU7XG4gICAgICBwLmhlYXJ0UmluZ0JvbnVzID0gaHIuYm9udXNQb2ludHM7XG4gICAgICBwLnRyaWNrU2NvcmUgKz0gaHIuYm9udXNQb2ludHM7XG4gICAgICBldmVudHMub25IZWFydFJpbmdQYXNzKGhyLmJvbnVzUG9pbnRzKTtcbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBTUElOTklORyBCQVJTIENPTExJU0lPTiAoc2lkZXdheXMgKyB1cHdhcmQgYm91bmNlIE9OTFk7IG1haW50YWlucyAxNiBtL3MgZm9yd2FyZCEpID09PT09XG4gIGlmIChwLmJhckhpdENvb2xkb3duIDw9IDApIHtcbiAgICBmb3IgKGNvbnN0IGJhciBvZiBjb3Vyc2Uuc3Bpbm5pbmdCYXJzKSB7XG4gICAgICBjb25zdCBiYXJCb3QgPSBiYXIuY3kgLSBiYXIucmFkaXVzO1xuICAgICAgY29uc3QgYmFyVG9wID0gYmFyLmN5ICsgYmFyLnJhZGl1cztcbiAgICAgIGlmIChwLnkgKyBwbGF5ZXJIZWlnaHQgPCBiYXJCb3QgfHwgcC55ID4gYmFyVG9wKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgZGlyWCA9IE1hdGguY29zKGJhci5hbmdsZSk7XG4gICAgICBjb25zdCBkaXJaID0gLU1hdGguc2luKGJhci5hbmdsZSk7XG4gICAgICBjb25zdCBoYWxmTGVuID0gYmFyLmxlbmd0aCAqIDAuNTtcbiAgICAgIGNvbnN0IHJlbFggPSBwLnggLSBiYXIuY3g7XG4gICAgICBjb25zdCByZWxaID0gcC56IC0gYmFyLmN6O1xuICAgICAgY29uc3QgcHJvaiA9IE1hdGgubWF4KC1oYWxmTGVuLCBNYXRoLm1pbihoYWxmTGVuLCByZWxYICogZGlyWCArIHJlbFogKiBkaXJaKSk7XG4gICAgICBjb25zdCBjbG9zZXN0WCA9IGJhci5jeCArIGRpclggKiBwcm9qO1xuICAgICAgY29uc3QgY2xvc2VzdFogPSBiYXIuY3ogKyBkaXJaICogcHJvajtcbiAgICAgIGNvbnN0IGR4ID0gcC54IC0gY2xvc2VzdFg7XG4gICAgICBjb25zdCBkeiA9IHAueiAtIGNsb3Nlc3RaO1xuICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR6KTtcblxuICAgICAgaWYgKGRpc3QgPCBiYXIucmFkaXVzICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTKSB7XG4gICAgICAgIGNvbnN0IHN3ZWVwU2duID0gTWF0aC5zaWduKGJhci5hbmd1bGFyU3BlZWQgKiAocHJvaiA+PSAwID8gMSA6IC0xKSkgfHwgMTtcbiAgICAgICAgY29uc3Qgc2lkZVNnbiA9XG4gICAgICAgICAgTWF0aC5hYnMoZHgpID4gMC4wOFxuICAgICAgICAgICAgPyBNYXRoLnNpZ24oZHgpXG4gICAgICAgICAgICA6IGRpclogKiBzd2VlcFNnbiAhPT0gMFxuICAgICAgICAgICAgICA/IE1hdGguc2lnbihkaXJaICogc3dlZXBTZ24pXG4gICAgICAgICAgICAgIDogcC54ID49IGJhci5jeFxuICAgICAgICAgICAgICAgID8gMVxuICAgICAgICAgICAgICAgIDogLTE7XG5cbiAgICAgICAgcC54ICs9IHNpZGVTZ24gKiAwLjQyO1xuICAgICAgICBwLnZ4ID0gc2lkZVNnbiAqIDEwLjg7XG4gICAgICAgIHAudnkgPSBNYXRoLm1heChwLnZ5LCA2LjQpO1xuICAgICAgICBpZiAoYWxsb3dDb250cm9sKSBwLnZ6ID0gTWF0aC5taW4ocC52eiwgLVBIWVNJQ1MuQVVUT19EQVNIX1NQRUVEKTtcbiAgICAgICAgcC5ncm91bmRlZCA9IGZhbHNlO1xuICAgICAgICBwLmZyb21KdW1wUGFkID0gZmFsc2U7XG4gICAgICAgIHAucmlkaW5nTGlmdElkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdSb3RQbGF0SWQgPSBudWxsO1xuICAgICAgICBwLnJpZGluZ1NsaWRlSWQgPSBudWxsO1xuICAgICAgICBwLnJpZGluZ0Rpc2NJZCA9IG51bGw7XG4gICAgICAgIHAuc2xpZGluZyA9IGZhbHNlO1xuICAgICAgICBwLmRvdWJsZUp1bXBBdmFpbGFibGUgPSB0cnVlO1xuICAgICAgICBwLmJhckhpdENvb2xkb3duID0gMC4zNjtcbiAgICAgICAgZXZlbnRzLm9uQmFyQnVtcCgpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBTV0lOR0lORyBQRU5EVUxVTVMgQ09MTElTSU9OIChzaWRld2F5cyArIHVwd2FyZCBib3VuY2UgT05MWTsgbWFpbnRhaW5zIDE2IG0vcyBmb3J3YXJkISkgPT09PT1cbiAgaWYgKHAucGVuZHVsdW1IaXRDb29sZG93biA8PSAwKSB7XG4gICAgY29uc3QgcENlbnRlclkgPSBwLnkgKyBwbGF5ZXJIZWlnaHQgKiAwLjU7XG4gICAgZm9yIChjb25zdCBwZW5kIG9mIGNvdXJzZS5wZW5kdWx1bXMpIHtcbiAgICAgIGNvbnN0IGR4ID0gcC54IC0gcGVuZC5ib2JYO1xuICAgICAgY29uc3QgZHkgPSBwQ2VudGVyWSAtIHBlbmQuYm9iWTtcbiAgICAgIGNvbnN0IGR6ID0gcC56IC0gcGVuZC5ib2JaO1xuICAgICAgY29uc3QgbWluRGlzdCA9IHBlbmQuYm9iUmFkaXVzICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTICsgMC4xMjtcbiAgICAgIGlmIChNYXRoLmFicyhkeikgPiBtaW5EaXN0ICsgMC4zKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeSAqIDAuNywgZHopO1xuICAgICAgaWYgKGRpc3QgPCBtaW5EaXN0KSB7XG4gICAgICAgIGNvbnN0IHB1c2hYID0gTWF0aC5hYnMoZHgpID4gMC4wNSA/IE1hdGguc2lnbihkeCkgOiBNYXRoLmNvcyhwZW5kLmFuZ2xlKSA+PSAwID8gMSA6IC0xO1xuICAgICAgICBwLnggKz0gcHVzaFggKiAwLjQ1O1xuICAgICAgICBwLnZ4ID0gcHVzaFggKiAxMS40O1xuICAgICAgICBwLnZ5ID0gTWF0aC5tYXgocC52eSwgNi44KTtcbiAgICAgICAgaWYgKGFsbG93Q29udHJvbCkgcC52eiA9IE1hdGgubWluKHAudnosIC1QSFlTSUNTLkFVVE9fREFTSF9TUEVFRCk7XG4gICAgICAgIHAuZ3JvdW5kZWQgPSBmYWxzZTtcbiAgICAgICAgcC5mcm9tSnVtcFBhZCA9IGZhbHNlO1xuICAgICAgICBwLnJpZGluZ0xpZnRJZCA9IG51bGw7XG4gICAgICAgIHAucmlkaW5nUm90UGxhdElkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdTbGlkZUlkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdEaXNjSWQgPSBudWxsO1xuICAgICAgICBwLnNsaWRpbmcgPSBmYWxzZTtcbiAgICAgICAgcC5kb3VibGVKdW1wQXZhaWxhYmxlID0gdHJ1ZTtcbiAgICAgICAgcC5haXJUcmlja0F2YWlsYWJsZSA9IHRydWU7XG4gICAgICAgIHAucGVuZHVsdW1IaXRDb29sZG93biA9IDAuMzg7XG4gICAgICAgIGV2ZW50cy5vblBlbmR1bHVtQnVtcCgpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyA9PT09PSBCT1VOQ1kgQlVNUEVSUyBDT0xMSVNJT04gKHNpZGV3YXlzICsgdXB3YXJkIGJvdW5jZSBPTkxZOyBtYWludGFpbnMgMTYgbS9zIGZvcndhcmQhKSA9PT09PVxuICBpZiAocC5idW1wZXJIaXRDb29sZG93biA8PSAwKSB7XG4gICAgZm9yIChjb25zdCBibXAgb2YgY291cnNlLmJ1bXBlcnMpIHtcbiAgICAgIGlmIChwLnkgKyBwbGF5ZXJIZWlnaHQgPCBibXAuYmFzZVkgfHwgcC55ID4gYm1wLmJhc2VZICsgYm1wLmhlaWdodCkgY29udGludWU7XG4gICAgICBjb25zdCBkeCA9IHAueCAtIGJtcC54O1xuICAgICAgY29uc3QgZHogPSBwLnogLSBibXAuejtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeik7XG4gICAgICBjb25zdCBtaW5EaXN0ID0gYm1wLnJhZGl1cyArIFBIWVNJQ1MuUExBWUVSX1JBRElVUztcbiAgICAgIGlmIChkaXN0IDwgbWluRGlzdCkge1xuICAgICAgICBjb25zdCBzaWRlU2duID0gTWF0aC5hYnMoZHgpID4gMC4wNSA/IE1hdGguc2lnbihkeCkgOiBwLnggPj0gMCA/IC0xIDogMTtcbiAgICAgICAgcC54ID0gYm1wLnggKyBzaWRlU2duICogKG1pbkRpc3QgKyAwLjE2KTtcbiAgICAgICAgcC52eCA9IHNpZGVTZ24gKiAoYm1wLmJvdW5jZVNwZWVkICogMS4xMik7XG4gICAgICAgIHAudnkgPSBNYXRoLm1heChwLnZ5LCBibXAuYm91bmNlVnkpO1xuICAgICAgICBpZiAoYWxsb3dDb250cm9sKSBwLnZ6ID0gTWF0aC5taW4ocC52eiwgLVBIWVNJQ1MuQVVUT19EQVNIX1NQRUVEKTtcbiAgICAgICAgcC5ncm91bmRlZCA9IGZhbHNlO1xuICAgICAgICBwLmZyb21KdW1wUGFkID0gZmFsc2U7XG4gICAgICAgIHAucmlkaW5nTGlmdElkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdSb3RQbGF0SWQgPSBudWxsO1xuICAgICAgICBwLnJpZGluZ1NsaWRlSWQgPSBudWxsO1xuICAgICAgICBwLnJpZGluZ0Rpc2NJZCA9IG51bGw7XG4gICAgICAgIHAuc2xpZGluZyA9IGZhbHNlO1xuICAgICAgICBwLmRvdWJsZUp1bXBBdmFpbGFibGUgPSB0cnVlO1xuICAgICAgICBwLmFpclRyaWNrQXZhaWxhYmxlID0gdHJ1ZTtcbiAgICAgICAgcC5idW1wZXJIaXRDb29sZG93biA9IDAuMjU7XG4gICAgICAgIGJtcC5oaXRQdWxzZSA9IDEuMDtcbiAgICAgICAgZXZlbnRzLm9uQnVtcGVyQm91bmNlKCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIC8vID09PT09IEpVTVAgUEFEIFRSSUdHRVIgQ0hFQ0sgKEluY2x1ZGluZyBoaWdoLWFsdGl0dWRlIFNreSBCb251cyBKdW1wIFBhZHMhKSA9PT09PVxuICBpZiAocC5qdW1wUGFkQ29vbGRvd24gPD0gMCkge1xuICAgIGZvciAoY29uc3QgcGFkIG9mIGNvdXJzZS5qdW1wUGFkcykge1xuICAgICAgY29uc3QgZGlzdFhaID0gTWF0aC5oeXBvdChwLnggLSBwYWQueCwgcC56IC0gcGFkLnopO1xuICAgICAgY29uc3QgeVRvbCA9IHBhZC5pc1NreVBhZCA/IDEuMTUgOiAwLjk1O1xuICAgICAgY29uc3QgaW5SYW5nZVkgPVxuICAgICAgICBNYXRoLmFicyhwLnkgLSBwYWQueSkgPD0geVRvbCB8fFxuICAgICAgICAocHJldlkgPj0gcGFkLnkgLSAwLjUgJiYgcC55IDw9IHBhZC55ICsgeVRvbCk7XG4gICAgICBpZiAoZGlzdFhaIDw9IHBhZC5yYWRpdXMgKyBQSFlTSUNTLlBMQVlFUl9SQURJVVMgKiAwLjggJiYgaW5SYW5nZVkpIHtcbiAgICAgICAgcC55ID0gcGFkLnkgKyAwLjI7XG4gICAgICAgIHAudnkgPSBwYWQubGF1bmNoVnk7XG4gICAgICAgIGlmIChhbGxvd0NvbnRyb2wpIHtcbiAgICAgICAgICBpZiAocGFkLmlzU2t5UGFkICYmIHBhZC5ib29zdEZ3ZCA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICAgICAgICAvLyBFeGFjdCAxNiBtL3MgZm9yd2FyZCBkYXNoIGZvciByZXZlcnNlLWNhbGN1bGF0ZWQgc2t5LXBhZCAmIEhlYXJ0IFJpbmcgcGFyYWJvbGEhXG4gICAgICAgICAgICBwLmJvb3N0VGltZXIgPSAwO1xuICAgICAgICAgICAgcC52eiA9IC1QSFlTSUNTLkFVVE9fREFTSF9TUEVFRDtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgcC52eiA9IE1hdGgubWluKFxuICAgICAgICAgICAgICBwLnZ6LFxuICAgICAgICAgICAgICAtKHBhZC5ib29zdEZ3ZCA/IE1hdGgubWF4KFBIWVNJQ1MuQVVUT19EQVNIX1NQRUVELCBwYWQuYm9vc3RGd2QpIDogUEhZU0lDUy5BVVRPX0RBU0hfU1BFRUQpXG4gICAgICAgICAgICApO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBwLmdyb3VuZGVkID0gZmFsc2U7XG4gICAgICAgIHAuZnJvbUp1bXBQYWQgPSB0cnVlO1xuICAgICAgICBwLnJpZGluZ0xpZnRJZCA9IG51bGw7XG4gICAgICAgIHAucmlkaW5nUm90UGxhdElkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdTbGlkZUlkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdEaXNjSWQgPSBudWxsO1xuICAgICAgICBwLnNsaWRpbmcgPSBmYWxzZTtcbiAgICAgICAgcC5jb3lvdGVUaW1lciA9IDA7XG4gICAgICAgIHAuZG91YmxlSnVtcEF2YWlsYWJsZSA9IHRydWU7XG4gICAgICAgIGlmICghcC5haXJUcmlja0FjdGl2ZSkge1xuICAgICAgICAgIHAuYWlyVHJpY2tBdmFpbGFibGUgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIHAuanVtcFBhZENvb2xkb3duID0gMC4yODtcbiAgICAgICAgcC5sYXN0TGFuZGVkWSA9IHBhZC55O1xuICAgICAgICBldmVudHMub25KdW1wUGFkKEJvb2xlYW4ocGFkLmlzU2t5UGFkKSwgQm9vbGVhbihwYWQuaXNGaW5hbFNreVBhZCkpO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICAvLyBIZWxwZXIgdG8gc2V0dGxlIHBlbmRpbmcgbXVsdGktc3BpbiB0cmlja3MgKHVzZWQgb24gYm90aCBsYW5kaW5nIGFuZCBtaWQtYWlyIGdvYWwgY3Jvc3NpbmchKVxuICBjb25zdCBzZXR0bGVQZW5kaW5nQWlyVHJpY2tzID0gKFxuICAgIGxhbmRlZEZsb29yOiBudW1iZXIsXG4gICAgaXNHb2xkZW5MZWRnZTogYm9vbGVhbixcbiAgICBzZXR0bGVkSW5BaXI6IGJvb2xlYW5cbiAgKSA9PiB7XG4gICAgaWYgKCFwLmFpclRyaWNrUGVuZGluZ0xhbmRpbmcpIHJldHVybjtcbiAgICBwLmFpclRyaWNrUGVuZGluZ0xhbmRpbmcgPSBmYWxzZTtcbiAgICBwLmFpclRyaWNrQWN0aXZlID0gZmFsc2U7XG5cbiAgICBjb25zdCByZXdhcmQgPSBjb21wdXRlQWlyVHJpY2tSZXdhcmQocCwgbGFuZGVkRmxvb3IsIGlzR29sZGVuTGVkZ2UpO1xuICAgIHAudHJpY2tDaGFpbiA9IHJld2FyZC5uZXh0Q2hhaW47XG4gICAgcC50cmlja1Njb3JlICs9IHJld2FyZC50b3RhbDtcbiAgICBwLnRyaWNrT25seVNjb3JlICs9IHJld2FyZC50b3RhbDtcbiAgICBpZiAocC50cmlja0NoYWluID4gcC5tYXhUcmlja0NoYWluKSB7XG4gICAgICBwLm1heFRyaWNrQ2hhaW4gPSBwLnRyaWNrQ2hhaW47XG4gICAgfVxuICAgIHAubGFzdFRyaWNrTGFuZFkgPSBwLnk7XG4gICAgcC5sYXN0VHJpY2tGbG9vciA9IGxhbmRlZEZsb29yO1xuICAgIGV2ZW50cy5vbkFpclRyaWNrTGFuZChcbiAgICAgIHJld2FyZC50b3RhbCxcbiAgICAgIHAudHJpY2tDaGFpbixcbiAgICAgIGxhbmRlZEZsb29yLFxuICAgICAgbGFuZGVkRmxvb3IsXG4gICAgICByZXdhcmQuY2hhaW5Cb251cyxcbiAgICAgIHJld2FyZC5nb2xkZW5Cb251cyxcbiAgICAgIHJld2FyZC5zcGluQ291bnQsXG4gICAgICByZXdhcmQuYWlyVGltZSxcbiAgICAgIHJld2FyZC5tdWx0aVNwaW5Cb251cyxcbiAgICAgIHNldHRsZWRJbkFpclxuICAgICk7XG4gIH07XG5cbiAgLy8gUmVzb2x2ZSBsYW5kaW5nIG9uIGRlY2tzLCBsZWRnZXMsIG1vdmluZyBwbGF0Zm9ybXMsIGRpc2NzLCBicmlkZ2VzLCBsaWZ0cywgb3IgcmFtcHNcbiAgY29uc3QgZ3JvdW5kID0gcXVlcnlHcm91bmRCZWxvdyhjb3Vyc2UsIHAueCwgTWF0aC5tYXgocHJldlksIHAueSksIHAueik7XG4gIHAuZ3JvdW5kQmVsb3dZID0gZ3JvdW5kID8gZ3JvdW5kLnRvcFkgOiBudWxsO1xuXG4gIGlmIChcbiAgICBncm91bmQgJiZcbiAgICBwLnZ5IDw9IDAuOCAmJlxuICAgIHAueSA8PSBncm91bmQudG9wWSArIDAuMjQgJiZcbiAgICBwcmV2WSA+PSBncm91bmQudG9wWSAtIFBIWVNJQ1MuU1RFUF9VUF9UT0xFUkFOQ0UgLSAwLjM4XG4gICkge1xuICAgIGNvbnN0IGltcGFjdFNwZWVkID0gLXAudnk7XG4gICAgY29uc3Qgd2FzQWlyYm9ybmUgPSAhcC5ncm91bmRlZDtcbiAgICBjb25zdCBwcmV2Rmxvb3IgPSBwLmN1cnJlbnRTZWN0aW9uO1xuICAgIHAueSA9IGdyb3VuZC50b3BZO1xuICAgIHAudnkgPSAwO1xuICAgIHAuZ3JvdW5kZWQgPSB0cnVlO1xuICAgIHAuZnJvbUp1bXBQYWQgPSBmYWxzZTtcbiAgICBwLndhbGxSdW5uaW5nID0gZmFsc2U7XG4gICAgcC53YWxsU2lkZSA9IDA7XG4gICAgcC5zYW1lV2FsbENvb2xkb3duID0gMDtcbiAgICBwLmxhc3RXYWxsRmFjZUtleSA9ICcnO1xuICAgIHAuY295b3RlVGltZXIgPSBQSFlTSUNTLkNPWU9URV9USU1FO1xuICAgIHAuZG91YmxlSnVtcEF2YWlsYWJsZSA9IHRydWU7XG4gICAgcC5haXJUcmlja0F2YWlsYWJsZSA9IHRydWU7XG4gICAgcC5haXJUcmlja0J1ZmZlclRpbWVyID0gMDtcbiAgICBwLnJpZGluZ0xpZnRJZCA9IGdyb3VuZC5saWZ0SWQ7XG4gICAgcC5yaWRpbmdSb3RQbGF0SWQgPSBncm91bmQucm90UGxhdElkO1xuICAgIHAucmlkaW5nU2xpZGVJZCA9IGdyb3VuZC5zbGlkZUlkO1xuICAgIHAucmlkaW5nRGlzY0lkID0gZ3JvdW5kLmRpc2NJZDtcblxuICAgIC8vIEJvb3N0IFJhbXAgYWNjZWxlcmF0aW9uICYgc21vb3RoIHVwcGVyLWxheWVyIHRyYW5zaXRpb25cbiAgICBpZiAoZ3JvdW5kLnJhbXBJZCAmJiBncm91bmQucmFtcEJvb3N0U3BlZWQpIHtcbiAgICAgIGNvbnN0IHdhc0Jvb3N0ZWQgPSBwLmJvb3N0VGltZXIgPiAwLjQ7XG4gICAgICBwLmJvb3N0VGltZXIgPSAwLjc1O1xuICAgICAgaWYgKGFsbG93Q29udHJvbCkge1xuICAgICAgICBwLnZ6ID0gTWF0aC5taW4ocC52eiwgLU1hdGgubWF4KFBIWVNJQ1MuQVVUT19EQVNIX1NQRUVELCBncm91bmQucmFtcEJvb3N0U3BlZWQpKTtcbiAgICAgIH1cbiAgICAgIGlmICghd2FzQm9vc3RlZCkge1xuICAgICAgICBldmVudHMub25Cb29zdFJhbXAoKTtcbiAgICAgIH1cbiAgICAgIGlmIChncm91bmQucmFtcEVuZFogIT09IHVuZGVmaW5lZCAmJiBwLnogPD0gZ3JvdW5kLnJhbXBFbmRaICsgMC44ICYmIGdyb3VuZC5yYW1wTGF1bmNoVnkpIHtcbiAgICAgICAgcC5ncm91bmRlZCA9IGZhbHNlO1xuICAgICAgICBwLnZ5ID0gZ3JvdW5kLnJhbXBMYXVuY2hWeTtcbiAgICAgICAgaWYgKGFsbG93Q29udHJvbCkge1xuICAgICAgICAgIHAudnogPSBNYXRoLm1pbihwLnZ6LCAtTWF0aC5tYXgoUEhZU0lDUy5BVVRPX0RBU0hfU1BFRUQsIGdyb3VuZC5yYW1wQm9vc3RTcGVlZCkpO1xuICAgICAgICB9XG4gICAgICAgIHAuY295b3RlVGltZXIgPSAwO1xuICAgICAgICBwLmxhc3RMYW5kZWRZID0gZ3JvdW5kLnRvcFk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKGdyb3VuZC50b3BZID4gcC5tYXhMYW5kZWRBbHRpdHVkZSkge1xuICAgICAgcC5tYXhMYW5kZWRBbHRpdHVkZSA9IGdyb3VuZC50b3BZO1xuICAgIH1cblxuICAgIGNvbnN0IGxhbmRlZEZsb29yID0gTWF0aC5tYXgoMSwgTWF0aC5taW4oY291cnNlLnRvdGFsRmxvb3JzLCBncm91bmQuc2VjdGlvbikpO1xuXG4gICAgaWYgKHdhc0FpcmJvcm5lKSB7XG4gICAgICBpZiAocC5haXJUcmlja1BlbmRpbmdMYW5kaW5nKSB7XG4gICAgICAgIHNldHRsZVBlbmRpbmdBaXJUcmlja3MobGFuZGVkRmxvb3IsIEJvb2xlYW4oZ3JvdW5kLmlzR29sZGVuTGVkZ2UpLCBmYWxzZSk7XG4gICAgICB9IGVsc2UgaWYgKGxhbmRlZEZsb29yIDwgcHJldkZsb29yKSB7XG4gICAgICAgIC8vIERyb3BwZWQgdG8gYSBsb3dlciBsYXllciAtPiByZXNldCBjb25zZWN1dGl2ZSB0cmljayBib251c1xuICAgICAgICBwLnRyaWNrQ2hhaW4gPSAwO1xuICAgICAgfVxuXG4gICAgICBwLmFpclRpbWUgPSAwO1xuICAgICAgcC5haXJTcGluQ291bnQgPSAwO1xuICAgICAgcC5sYXN0TGFuZGVkWSA9IGdyb3VuZC50b3BZO1xuXG4gICAgICBpZiAoaW1wYWN0U3BlZWQgPiAzLjUpIHtcbiAgICAgICAgcC5sYW5kVGltZXIgPSAwLjE2O1xuICAgICAgICBldmVudHMub25MYW5kKGltcGFjdFNwZWVkKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBwLmN1cnJlbnRTZWN0aW9uID0gbGFuZGVkRmxvb3I7XG4gIH0gZWxzZSB7XG4gICAgaWYgKHAuZ3JvdW5kZWQpIHtcbiAgICAgIGNvbnN0IHVuZGVyID0gcXVlcnlHcm91bmRCZWxvdyhjb3Vyc2UsIHAueCwgcC55LCBwLnopO1xuICAgICAgaWYgKCF1bmRlciB8fCBNYXRoLmFicyh1bmRlci50b3BZIC0gcC55KSA+IDAuNDUpIHtcbiAgICAgICAgcC5ncm91bmRlZCA9IGZhbHNlO1xuICAgICAgICBwLnJpZGluZ0xpZnRJZCA9IG51bGw7XG4gICAgICAgIHAucmlkaW5nUm90UGxhdElkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdTbGlkZUlkID0gbnVsbDtcbiAgICAgICAgcC5yaWRpbmdEaXNjSWQgPSBudWxsO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoIXAuZ3JvdW5kZWQpIHtcbiAgICAgIHAuY3VycmVudFNlY3Rpb24gPSBnZXRGbG9vckZyb21ZKHAueSwgY291cnNlLmZsb29ySGVpZ2h0cyk7XG4gICAgfVxuICB9XG5cbiAgLy8gUHJldmVudCBjbGlwcGluZyBob3Jpem9udGFsbHkgaW50byBwbGF0Zm9ybSBzaWRlcyBiZWxvdyB0aGVpciB0b3BZIChkZWZsZWN0IGxhdGVyYWxseSwgbmV2ZXIgc3RvcCBmb3J3YXJkIGRhc2ghKVxuICBmb3IgKGNvbnN0IHBsYXQgb2YgY291cnNlLnBsYXRmb3Jtcykge1xuICAgIGlmIChwLnkgPj0gcGxhdC50b3BZIC0gMC4xOCkgY29udGludWU7XG4gICAgY29uc3QgYm90WSA9IHBsYXQudG9wWSAtIChwbGF0LmJ1aWxkaW5nSGVpZ2h0ID8/IHBsYXQudG9wWSArIDIwKTtcbiAgICBpZiAocC55ICsgcGxheWVySGVpZ2h0IDw9IGJvdFkpIGNvbnRpbnVlO1xuICAgIGNvbnN0IGhhbGZXID0gcGxhdC53ICogMC41ICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTO1xuICAgIGNvbnN0IGhhbGZEID0gcGxhdC5kICogMC41ICsgUEhZU0lDUy5QTEFZRVJfUkFESVVTO1xuICAgIGlmIChNYXRoLmFicyhwLnggLSBwbGF0LmN4KSA8IGhhbGZXICYmIE1hdGguYWJzKHAueiAtIHBsYXQuY3opIDwgaGFsZkQpIHtcbiAgICAgIGNvbnN0IHNnbiA9IE1hdGguc2lnbihwcmV2WCAtIHBsYXQuY3ggfHwgcC54IC0gcGxhdC5jeCB8fCAxKTtcbiAgICAgIHAueCA9IHBsYXQuY3ggKyBzZ24gKiAoaGFsZlcgKyAwLjAxKTtcbiAgICAgIGlmICgoc2duID4gMCAmJiBwLnZ4IDwgMCkgfHwgKHNnbiA8IDAgJiYgcC52eCA+IDApKSBwLnZ4ID0gMDtcbiAgICB9XG4gIH1cblxuICAvLyBVcGRhdGUgZmFjaW5nIHlhdyBzbW9vdGhseSB0b3dhcmQgaG9yaXpvbnRhbCBtb3ZlbWVudFxuICBjb25zdCBoU3BlZWQgPSBNYXRoLmh5cG90KHAudngsIHAudnopO1xuICBpZiAoaFNwZWVkID4gMC41NSkge1xuICAgIGNvbnN0IHRhcmdldFlhdyA9IE1hdGguYXRhbjIoLXAudngsIC1wLnZ6KTtcbiAgICBsZXQgZGlmZiA9IHRhcmdldFlhdyAtIHAuZmFjaW5nWWF3O1xuICAgIHdoaWxlIChkaWZmID4gTWF0aC5QSSkgZGlmZiAtPSBNYXRoLlBJICogMjtcbiAgICB3aGlsZSAoZGlmZiA8IC1NYXRoLlBJKSBkaWZmICs9IE1hdGguUEkgKiAyO1xuICAgIHAuZmFjaW5nWWF3ICs9IGRpZmYgKiBNYXRoLm1pbigxLCAxNCAqIGR0KTtcbiAgfVxuXG4gIC8vIEZvb3RzdGVwIHNvdW5kIGNhZGVuY2Ugd2hpbGUgcnVubmluZ1xuICBpZiAocC5ncm91bmRlZCAmJiAhcC5zbGlkaW5nICYmIGhTcGVlZCA+IDIuMCkge1xuICAgIHAuc3RlcFRpbWVyICs9IGR0ICogKGhTcGVlZCAvIFBIWVNJQ1MuUlVOX1NQRUVEKTtcbiAgICBpZiAocC5zdGVwVGltZXIgPj0gMC4yNSkge1xuICAgICAgcC5zdGVwVGltZXIgPSAwO1xuICAgICAgZXZlbnRzLm9uRm9vdHN0ZXAoKTtcbiAgICB9XG4gIH0gZWxzZSB7XG4gICAgcC5zdGVwVGltZXIgPSAwLjEyO1xuICB9XG5cbiAgcC5hbHRpdHVkZSA9IE1hdGgubWF4KDAsIHAueSk7XG5cbiAgLy8gPT09PT0gUEFSQUxMRUwgR09BTCBMSU5FIENIRUNLIChBbnkgTGF5ZXIgMUYuLjVGIGNyb3NzaW5nIHogPD0gZ29hbFogZmluaXNoZXMhKSA9PT09PVxuICBpZiAocC56IDw9IGNvdXJzZS5nb2FsWikge1xuICAgIGNvbnN0IGdvYWxGbG9vciA9IHAuZ3JvdW5kZWRcbiAgICAgID8gTWF0aC5tYXgoMSwgTWF0aC5taW4oY291cnNlLnRvdGFsRmxvb3JzLCBwLmN1cnJlbnRTZWN0aW9uKSlcbiAgICAgIDogZ2V0Rmxvb3JGcm9tWShwLnksIGNvdXJzZS5mbG9vckhlaWdodHMpO1xuICAgIC8vIFNldHRsZSBhbnkgcGVuZGluZyBtaWQtYWlyIHNwaW4gdHJpY2tzIGV2ZW4gd2hlbiBjcm9zc2luZyB0aGUgZmluaXNoIGxpbmUgaW4gbWlkLWFpciFcbiAgICBpZiAocC5haXJUcmlja1BlbmRpbmdMYW5kaW5nKSB7XG4gICAgICBzZXR0bGVQZW5kaW5nQWlyVHJpY2tzKGdvYWxGbG9vciwgZmFsc2UsICFwLmdyb3VuZGVkKTtcbiAgICB9XG4gICAgcC5haXJUaW1lID0gMDtcbiAgICBwLmFpclNwaW5Db3VudCA9IDA7XG4gICAgY29uc3QgdGllcjogR29hbFRpZXIgPVxuICAgICAgZ29hbEZsb29yID49IDUgPyAnZ29sZCcgOiBnb2FsRmxvb3IgPj0gMyA/ICdzaWx2ZXInIDogJ2Jyb256ZSc7XG4gICAgcC5nb2FsRmxvb3IgPSBnb2FsRmxvb3I7XG4gICAgcC5nb2FsVGllciA9IHRpZXI7XG4gICAgcC5jdXJyZW50U2VjdGlvbiA9IGdvYWxGbG9vcjtcbiAgICBwLmFjdGlvbiA9ICdnb2FsJztcbiAgICBldmVudHMub25Hb2FsKHRpZXIsIGdvYWxGbG9vcik7XG4gICAgcmV0dXJuO1xuICB9XG5cbiAgLy8gRmFsbCBvZmYgdGhlIG91dGVyIGNvdXJzZSBlZGdlIGludG8gdGhlIG9jZWFuIC0+IHJlc3Bhd24gbmVhcmJ5IG9uIDFGIFdJVEhPVVQgcmV3aW5kaW5nIFohXG4gIGlmIChwLnkgPCAtNS41KSB7XG4gICAgcmVzcGF3bk5lYXJDdXJyZW50WihwLCBjb3Vyc2UpO1xuICAgIGV2ZW50cy5vblJlc3Bhd24oMSk7XG4gICAgcmV0dXJuO1xuICB9XG5cbiAgLy8gRGV0ZXJtaW5lIGFuaW1hdGlvbiBhY3Rpb24gc3RhdGVcbiAgaWYgKHAuYWlyVHJpY2tBY3RpdmUpIHtcbiAgICBwLmFjdGlvbiA9ICd0cmljayc7XG4gIH0gZWxzZSBpZiAocC53YWxsUnVubmluZykge1xuICAgIHAuYWN0aW9uID0gJ3dhbGxydW4nO1xuICB9IGVsc2UgaWYgKHAud2FsbEtpY2tUaW1lciA+IDApIHtcbiAgICBwLmFjdGlvbiA9ICd3YWxsa2ljayc7XG4gIH0gZWxzZSBpZiAocC5zbGlkaW5nKSB7XG4gICAgcC5hY3Rpb24gPSAnc2xpZGUnO1xuICB9IGVsc2UgaWYgKCFwLmdyb3VuZGVkKSB7XG4gICAgaWYgKHAudnkgPiAxLjIpIHtcbiAgICAgIHAuYWN0aW9uID0gIXAuZG91YmxlSnVtcEF2YWlsYWJsZSA/ICdkb3VibGVqdW1wJyA6ICdqdW1wJztcbiAgICB9IGVsc2Uge1xuICAgICAgcC5hY3Rpb24gPSAnZmFsbCc7XG4gICAgfVxuICB9IGVsc2UgaWYgKHAubGFuZFRpbWVyID4gMCAmJiBoU3BlZWQgPCAyLjIpIHtcbiAgICBwLmFjdGlvbiA9ICdsYW5kJztcbiAgfSBlbHNlIGlmIChoU3BlZWQgPiAwLjcpIHtcbiAgICBwLmFjdGlvbiA9ICdydW4nO1xuICB9IGVsc2Uge1xuICAgIHAuYWN0aW9uID0gJ2lkbGUnO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gd2FybXVwU2hhZGVycyhcbiAgcmVuZGVyZXI6IFRIUkVFLldlYkdMUmVuZGVyZXIsXG4gIHNjZW5lOiBUSFJFRS5TY2VuZSxcbiAgY2FtZXJhOiBUSFJFRS5DYW1lcmEsXG4gIHRleHR1cmVzOiBUSFJFRS5UZXh0dXJlW10gPSBbXVxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHNhdmVkOiBBcnJheTx7IG9iajogVEhSRUUuT2JqZWN0M0Q7IHZpc2libGU6IGJvb2xlYW47IGZydXN0dW1DdWxsZWQ6IGJvb2xlYW4gfT4gPSBbXTtcbiAgY29uc3QgbGl2ZUxpZ2h0cyA9IG5ldyBTZXQ8VEhSRUUuTGlnaHQ+KCk7XG4gIHNjZW5lLnRyYXZlcnNlVmlzaWJsZSgob2JqKSA9PiB7XG4gICAgaWYgKG9iaiBpbnN0YW5jZW9mIFRIUkVFLkxpZ2h0KSBsaXZlTGlnaHRzLmFkZChvYmopO1xuICB9KTtcblxuICB0cnkge1xuICAgIHNjZW5lLnRyYXZlcnNlKChvYmopID0+IHtcbiAgICAgIGlmIChvYmogaW5zdGFuY2VvZiBUSFJFRS5MaWdodCkge1xuICAgICAgICBpZiAob2JqLnZpc2libGUgJiYgIWxpdmVMaWdodHMuaGFzKG9iaikpIHtcbiAgICAgICAgICBzYXZlZC5wdXNoKHsgb2JqLCB2aXNpYmxlOiBvYmoudmlzaWJsZSwgZnJ1c3R1bUN1bGxlZDogb2JqLmZydXN0dW1DdWxsZWQgfSk7XG4gICAgICAgICAgb2JqLnZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAob2JqIGluc3RhbmNlb2YgVEhSRUUuQ2FtZXJhKSByZXR1cm47XG4gICAgICBpZiAoIW9iai52aXNpYmxlIHx8IG9iai5mcnVzdHVtQ3VsbGVkKSB7XG4gICAgICAgIHNhdmVkLnB1c2goeyBvYmosIHZpc2libGU6IG9iai52aXNpYmxlLCBmcnVzdHVtQ3VsbGVkOiBvYmouZnJ1c3R1bUN1bGxlZCB9KTtcbiAgICAgICAgb2JqLnZpc2libGUgPSB0cnVlO1xuICAgICAgICBvYmouZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuICAgICAgfVxuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCB0ZXggb2YgdGV4dHVyZXMpIHtcbiAgICAgIHJlbmRlcmVyLmluaXRUZXh0dXJlKHRleCk7XG4gICAgfVxuXG4gICAgYXdhaXQgcmVuZGVyZXIuY29tcGlsZUFzeW5jKHNjZW5lLCBjYW1lcmEpO1xuICAgIHJlbmRlcmVyLnJlbmRlcihzY2VuZSwgY2FtZXJhKTtcbiAgICBhd2FpdCBuZXcgUHJvbWlzZTx2b2lkPigocmVzb2x2ZSkgPT4gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKCgpID0+IHJlc29sdmUoKSkpO1xuICB9IGZpbmFsbHkge1xuICAgIGZvciAoY29uc3QgZW50cnkgb2Ygc2F2ZWQpIHtcbiAgICAgIGVudHJ5Lm9iai52aXNpYmxlID0gZW50cnkudmlzaWJsZTtcbiAgICAgIGVudHJ5Lm9iai5mcnVzdHVtQ3VsbGVkID0gZW50cnkuZnJ1c3R1bUN1bGxlZDtcbiAgICB9XG4gIH1cbn1cbiJdLAogICJtYXBwaW5ncyI6ICI7QUFBQSxZQUFZQSxZQUFXOzs7QUM0RHZCLElBQU0sMEJBQTBCO0FBR2hDLElBQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFNBQVMsZ0JBQThDO0FBQ3JELFNBQVEsV0FBK0M7QUFDekQ7QUFFQSxTQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLE1BQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLFdBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLEVBQzNEO0FBQ0EsU0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsUUFBSSxVQUFVO0FBQ2QsVUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixVQUFJLFFBQVM7QUFDYixnQkFBVTtBQUNWLHVCQUFpQixJQUFJLE9BQU87QUFDNUIsY0FBUTtBQUFBLFFBQ047QUFBQSxNQUNGO0FBQ0EsYUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxJQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixZQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLE1BQ0MsQ0FBQyxVQUFVO0FBQ1QscUJBQWEsS0FBSztBQUNsQixZQUFJLENBQUMsU0FBUztBQUNaLG9CQUFVO0FBQ1Ysa0JBQVEsS0FBSztBQUFBLFFBQ2Y7QUFBQSxNQUNGO0FBQUEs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QjtBQUMxQixjQUFNLGNBQWMsU0FBUyxTQUFTLElBQUksU0FBUyxXQUFXLElBQUk7QUFDbEUsY0FBTSxJQUFJLEtBQUssT0FBTyxhQUFhLGNBQWMsQ0FBQztBQUNsRCxhQUFLLE9BQU8sSUFBSTtBQUNoQixhQUFLLE9BQU8sSUFBSTtBQUNoQixhQUFLLE9BQU8sSUFBSSxLQUFLLE9BQU8sUUFBUTtBQUNwQyxhQUFLLE9BQU8sS0FBSztBQUNqQixhQUFLLE9BQU8sV0FBVztBQUN2QixhQUFLLE9BQU8saUJBQWlCO0FBQzdCLGlCQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSztBQUMzQixlQUFLLGVBQWUsS0FBSyxPQUFPO0FBQUEsUUFDbEM7QUFDQSxhQUFLLFNBQVMsT0FBTyxLQUFLLE9BQU8sS0FBSyxNQUFNO0FBQUEsTUFDOUM7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUNGO0FBRUEsSUFBTSxPQUFPLElBQUksa0JBQWtCO0FBQ25DLEtBQUssS0FBSyxLQUFLOyIsCiAgIm5hbWVzIjogWyJUSFJFRSIsICJUSFJFRSIsICJkZXNpcmVkUG9zIiwgImRlc2lyZWRMb29rIiwgIlRIUkVFIiwgIlRIUkVFIl0KfQo=
