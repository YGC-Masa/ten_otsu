(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // ../tmp/pf-build-phaser-shim-BnbAkp/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-BnbAkp/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser5 = __toESM(require_phaser_global_shim());

  // src/scenes/BootScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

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

  // src/types.ts
  var DIFFICULTIES = [
    "beginner",
    "intermediate",
    "advanced"
  ];
  var DIFFICULTY_INFO = {
    beginner: {
      id: "beginner",
      label: "\u521D\u7D1A",
      shortDesc: "\u30B7\u30F3\u30B0\u30EB 1\u301C8",
      ruleSummary: "3\u56DE\u52DD\u8CA0\uFF011\u21928\u3092\u7D20\u65E9\u304F\u3064\u306A\u3054\u3046\uFF08\u5168\u30BF\u30C3\u30D7\u2192\u77E2\u53702\u21923\u500B\uFF09",
      roundDescs: ["\u5168\u90E8\u30BF\u30C3\u30D7\uFF08\u25CF\xD78\uFF09", "\u77E2\u53702\u500B\u30DF\u30C3\u30AF\u30B9", "\u77E2\u53703\u500B\u30DF\u30C3\u30AF\u30B9"],
      accentColor: 16734635,
      accentHex: "#ff75be"
    },
    intermediate: {
      id: "intermediate",
      label: "\u4E2D\u7D1A",
      shortDesc: "\u8679\u30DA\u30A2 2/3/4\u7D44",
      ruleSummary: "3\u56DE\u52DD\u8CA0\uFF01\u8679\u30E9\u30A4\u30F3\u306E\u5DE6\u53F3\u30DA\u30A2\u30922\u672C\u6307\u3067\u540C\u6642\u5165\u529B\uFF08250ms\u4EE5\u5185\uFF09",
      roundDescs: ["\u8679\u30DA\u30A22\u7D44\u30DF\u30C3\u30AF\u30B9", "\u8679\u30DA\u30A23\u7D44\u30DF\u30C3\u30AF\u30B9", "\u8679\u30DA\u30A24\u7D44\u30DF\u30C3\u30AF\u30B9"],
      accentColor: 16758835,
      accentHex: "#ffd166"
    },
    advanced: {
      id: "advanced",
      label: "\u4E0A\u7D1A",
      shortDesc: "\u5DE6\u53F3\u72EC\u7ACB \u54041\u301C8",
      ruleSummary: "3\u56DE\u52DD\u8CA0\uFF01\u5DE6\u30D4\u30F3\u30AF\uFF06\u53F3\u6C34\u8272\u306E\u72EC\u7ACB1\u301C8\u3092\u4E21\u65B9\u30AF\u30EA\u30A2\u3067\u505C\u6B62\uFF01",
      roundDescs: ["\u5DE6\u53F3\u72EC\u7ACB\uFF08\u77E2\u53702\xD72\uFF09", "\u5DE6\u53F3\u72EC\u7ACB\uFF08\u77E2\u53703\xD72\uFF09", "\u5DE6\u53F3\u72EC\u7ACB\uFF08\u77E2\u53704\xD72\uFF09"],
      accentColor: 3725823,
      accentHex: "#5ce6ff"
    }
  };
  var STAGE_W = 540;
  var STAGE_H = 960;
  var TOTAL_ROUNDS = 3;
  var NOTES_PER_ROUND = 8;
  var DEFAULT_BEST_TIME_SEC = 99;
  var ROUND_FLICK_COUNTS = [0, 2, 3];
  var INTERMEDIATE_PAIR_COUNTS = [2, 3, 4];
  var ADVANCED_FLICK_COUNTS_PER_LANE = [2, 3, 4];
  var PAIR_SIMULTANEOUS_WINDOW_MS = 250;
  var FONT_JP = "'IdolBody', 'Hiragino Maru Gothic ProN', 'Yu Gothic', 'Meiryo', sans-serif";
  var FONT_DISPLAY = "'IdolDisplay', 'IdolBody', 'Hiragino Maru Gothic ProN', 'Yu Gothic', sans-serif";

  // src/storage.ts
  var STORAGE_KEY = "momo_stream_reaction_records_v1";
  var STORAGE_TIMEOUT_MS = 2500;
  function createEmptyDiffRecord() {
    return { bestTotalSec: null, playCount: 0 };
  }
  function createDefaultRecord() {
    return {
      beginner: createEmptyDiffRecord(),
      intermediate: createEmptyDiffRecord(),
      advanced: createEmptyDiffRecord()
    };
  }
  var DEFAULT_RECORD = createDefaultRecord();
  var cachedRecord = createDefaultRecord();
  var hydrateInFlight = null;
  var listeners = /* @__PURE__ */ new Set();
  function cloneRecord(rec) {
    return {
      beginner: { ...rec.beginner },
      intermediate: { ...rec.intermediate },
      advanced: { ...rec.advanced }
    };
  }
  function sanitizeCount(value) {
    return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
  }
  function roundTimeSec(value) {
    if (!Number.isFinite(value) || value <= 0) return 0.01;
    return Math.max(0.01, Math.round(value * 100) / 100);
  }
  function resolveBestTime(bestTotalSec) {
    if (typeof bestTotalSec !== "number" || !Number.isFinite(bestTotalSec) || bestTotalSec <= 0) {
      return DEFAULT_BEST_TIME_SEC;
    }
    return roundTimeSec(bestTotalSec);
  }
  function sanitizeBestTime(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
      return null;
    }
    return roundTimeSec(value);
  }
  function pickBestTime(a, b) {
    if (a === null) return b;
    if (b === null) return a;
    return Math.min(a, b);
  }
  function notifyListeners() {
    const snapshot = cloneRecord(cachedRecord);
    for (const listener of listeners) {
      try {
        listener(snapshot);
      } catch {
      }
    }
  }
  function mergeRecordBest(incoming) {
    if (!incoming || typeof incoming !== "object") return false;
    const next = cloneRecord(cachedRecord);
    let changed = false;
    const legacyBest = sanitizeBestTime(incoming.bestTotalSec);
    const legacyPlays = sanitizeCount(incoming.playCount);
    if (legacyBest !== null || legacyPlays > 0) {
      const mergedBegBest = pickBestTime(next.beginner.bestTotalSec, legacyBest);
      const mergedBegPlays = Math.max(next.beginner.playCount, legacyPlays);
      if (mergedBegBest !== next.beginner.bestTotalSec || mergedBegPlays !== next.beginner.playCount) {
        next.beginner = { bestTotalSec: mergedBegBest, playCount: mergedBegPlays };
        changed = true;
      }
    }
    for (const diff of DIFFICULTIES) {
      const sub = incoming[diff];
      if (!sub || typeof sub !== "object") continue;
      const mergedBest = pickBestTime(next[diff].bestTotalSec, sanitizeBestTime(sub.bestTotalSec));
      const mergedPlays = Math.max(next[diff].playCount, sanitizeCount(sub.playCount));
      if (mergedBest !== next[diff].bestTotalSec || mergedPlays !== next[diff].playCount) {
        next[diff] = { bestTotalSec: mergedBest, playCount: mergedPlays };
        changed = true;
      }
    }
    if (!changed) return false;
    cachedRecord = next;
    return true;
  }
  function withTimeout(promise, ms) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error("Storage operation timed out"));
      }, ms);
      Promise.resolve(promise).then(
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
  function getCachedRecord() {
    return cloneRecord(cachedRecord);
  }
  function getBestTimeFor(difficulty) {
    return resolveBestTime(cachedRecord[difficulty].bestTotalSec);
  }
  function getBestMap() {
    return {
      beginner: resolveBestTime(cachedRecord.beginner.bestTotalSec),
      intermediate: resolveBestTime(cachedRecord.intermediate.bestTotalSec),
      advanced: resolveBestTime(cachedRecord.advanced.bestTotalSec)
    };
  }
  function onRecordUpdated(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }
  function hydrateRecord() {
    if (hydrateInFlight) return hydrateInFlight;
    const task = (async () => {
      try {
        const raw = await withTimeout(
          loadState(STORAGE_KEY, createDefaultRecord()),
          STORAGE_TIMEOUT_MS
        );
        if (mergeRecordBest(raw)) {
          notifyListeners();
        }
      } catch {
      }
      return cloneRecord(cachedRecord);
    })();
    hydrateInFlight = task;
    void task.finally(() => {
      if (hydrateInFlight === task) {
        hydrateInFlight = null;
      }
    });
    return task;
  }
  function startBackgroundHydration() {
    void hydrateRecord().catch(() => void 0);
  }
  function commitRunRecord(difficulty, totalTimeSec) {
    const safeTime = roundTimeSec(totalTimeSec);
    const prevDiff = cachedRecord[difficulty];
    const currentBest = resolveBestTime(prevDiff.bestTotalSec);
    const isNewBest = safeTime < currentBest;
    const nextDiff = {
      bestTotalSec: isNewBest ? safeTime : prevDiff.bestTotalSec,
      playCount: prevDiff.playCount + 1
    };
    const next = cloneRecord(cachedRecord);
    next[difficulty] = nextDiff;
    cachedRecord = next;
    notifyListeners();
    void withTimeout(saveState(STORAGE_KEY, next), STORAGE_TIMEOUT_MS).catch(() => void 0);
    return {
      record: cloneRecord(next),
      diffRecord: { ...nextDiff },
      isNewBest
    };
  }

  // src/scenes/BootScene.ts
  var BootScene = class extends import_phaser.default.Scene {
    transitioned = false;
    constructor() {
      super("BootScene");
    }
    init() {
      this.transitioned = false;
    }
    preload() {
      const bg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2, STAGE_W, STAGE_H, 1772334);
      bg.setDepth(0);
      const loadText = this.add.text(STAGE_W / 2, STAGE_H / 2 - 20, "\u914D\u4FE1\u3058\u3085\u3093\u3073\u3061\u3085\u3046\u2026\u266A", {
        fontFamily: FONT_JP,
        fontSize: "24px",
        color: "#ffd6ec",
        fontStyle: "bold"
      }).setOrigin(0.5);
      const barBg = this.add.rectangle(STAGE_W / 2, STAGE_H / 2 + 28, 280, 14, 3874142).setOrigin(0.5);
      const barFill = this.add.rectangle(STAGE_W / 2 - 136, STAGE_H / 2 + 28, 0, 8, 16742331).setOrigin(0, 0.5);
      this.load.on("progress", (val) => {
        barFill.width = 272 * val;
      });
      this.load.once("complete", () => {
        loadText.setText("\u3082\u3046\u3059\u3050\u914D\u4FE1\u30B9\u30BF\u30FC\u30C8\u2606");
        barBg.setAlpha(0.7);
      });
      this.load.image("stage_bg", "assets/backgrounds/stage_bg.png");
      this.load.image("momo_title", "assets/sprites/momo_title.png");
      this.load.image("momo_sing", "assets/sprites/momo_sing.png");
      this.load.image("momo_kiss", "assets/sprites/momo_kiss.png");
      this.load.image("momo_smile", "assets/sprites/momo_smile.png");
      this.load.image("momo_cutin", "assets/sprites/momo_cutin.png");
      this.load.image("penlight", "assets/sprites/penlight.png");
    }
    create() {
      this.createParticleTextures();
      startBackgroundHydration();
      if (this.transitioned) return;
      this.transitioned = true;
      this.scene.start("TitleScene");
    }
    createParticleTextures() {
      if (!this.textures.exists("spark_pt")) {
        const g = this.add.graphics();
        g.fillStyle(16777215, 1);
        g.beginPath();
        g.moveTo(16, 0);
        g.lineTo(20, 12);
        g.lineTo(32, 16);
        g.lineTo(20, 20);
        g.lineTo(16, 32);
        g.lineTo(12, 20);
        g.lineTo(0, 16);
        g.lineTo(12, 12);
        g.closePath();
        g.fillPath();
        g.generateTexture("spark_pt", 32, 32);
        g.destroy();
      }
      if (!this.textures.exists("star_pt")) {
        const g = this.add.graphics();
        g.fillStyle(16777215, 1);
        g.beginPath();
        const cx = 16;
        const cy = 16;
        for (let i = 0; i < 10; i++) {
          const r = i % 2 === 0 ? 15 : 6.5;
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const px = cx + Math.cos(a) * r;
          const py = cy + Math.sin(a) * r;
          if (i === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.closePath();
        g.fillPath();
        g.generateTexture("star_pt", 32, 32);
        g.destroy();
      }
      if (!this.textures.exists("heart_pt")) {
        const g = this.add.graphics();
        g.fillStyle(16777215, 1);
        g.fillCircle(10, 11, 7.5);
        g.fillCircle(22, 11, 7.5);
        g.fillTriangle(3, 13, 29, 13, 16, 29);
        g.generateTexture("heart_pt", 32, 32);
        g.destroy();
      }
      if (!this.textures.exists("glow_pt")) {
        const g = this.add.graphics();
        g.fillStyle(16777215, 0.14);
        g.fillCircle(32, 32, 30);
        g.fillStyle(16777215, 0.3);
        g.fillCircle(32, 32, 20);
        g.fillStyle(16777215, 0.75);
        g.fillCircle(32, 32, 10);
        g.generateTexture("glow_pt", 64, 64);
        g.destroy();
      }
    }
  };

  // src/scenes/LiveScene.ts
  var import_phaser2 = __toESM(require_phaser_global_shim());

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
  var IdolAudioEngine = class {
    manager = null;
    fallbackMuted = false;
    noiseBuffer = null;
    constructor() {
      try {
        this.manager = createAudio({
          bgmVolume: 0,
          sfxVolume: 0.9,
          muteStorageKey: "momo_stream_reaction_mute"
        });
      } catch {
        this.manager = null;
      }
      if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
        const onTouchUnlock = () => {
          this.unlock();
        };
        window.addEventListener("touchstart", onTouchUnlock, { passive: true, capture: true });
        window.addEventListener("touchend", onTouchUnlock, { passive: true, capture: true });
      }
    }
    unlock() {
      if (!this.manager) return;
      try {
        void this.manager.unlock().catch(() => void 0);
        const ctx = this.manager.context;
        if (ctx && ctx.state !== "running" && typeof ctx.resume === "function") {
          void ctx.resume().catch(() => void 0);
        }
      } catch {
      }
    }
    isMuted() {
      if (!this.manager) return this.fallbackMuted;
      try {
        return this.manager.isMuted();
      } catch {
        return this.fallbackMuted;
      }
    }
    toggleMute() {
      this.unlock();
      if (!this.manager) {
        this.fallbackMuted = !this.fallbackMuted;
        return this.fallbackMuted;
      }
      try {
        const next = this.manager.toggleMute();
        this.fallbackMuted = next;
        if (!next) {
          this.playButton();
        }
        return next;
      } catch {
        this.fallbackMuted = !this.fallbackMuted;
        return this.fallbackMuted;
      }
    }
    getCtxAndOut() {
      if (!this.manager || this.isMuted()) return null;
      try {
        const ctx = this.manager.context;
        const out = this.manager.sfxGain;
        if (!ctx || !out || ctx.state !== "running") return null;
        return { ctx, out };
      } catch {
        return null;
      }
    }
    safePlay(fn) {
      const audio = this.getCtxAndOut();
      if (!audio) return;
      try {
        const now = audio.ctx.currentTime;
        if (!Number.isFinite(now)) return;
        fn(audio.ctx, audio.out, now);
      } catch {
      }
    }
    getNoiseBuffer(ctx) {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    }
    playCountdown(step) {
      this.safePlay((ctx, out, now) => {
        if (step > 0) {
          const freq = step === 3 ? 523.25 : step === 2 ? 587.33 : 659.25;
          this.tone(ctx, out, freq, "triangle", now, 0.14, 0.28);
          this.tone(ctx, out, freq * 2, "sine", now, 0.09, 0.12);
        } else {
          const notes = [523.25, 659.25, 783.99, 1046.5];
          notes.forEach((f, i) => {
            this.tone(ctx, out, f, "triangle", now + i * 0.03, 0.26, 0.24);
          });
        }
      });
    }
    /** Ascending idol sparkle chime for notes 1..8 (plus crisp whoosh for flicks). */
    playNoteHit(numberInGroup, isFlick) {
      this.safePlay((ctx, out, now) => {
        const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880, 987.77, 1046.5];
        const idx = Math.max(0, Math.min(scale.length - 1, numberInGroup - 1));
        const base = scale[idx];
        this.tone(ctx, out, base, "triangle", now, 0.13, 0.26);
        this.tone(ctx, out, base * 1.5, "sine", now + 0.015, 0.14, 0.2);
        if (isFlick) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(640, now);
          osc.frequency.exponentialRampToValueAtTime(2200, now + 0.1);
          gain.gain.setValueAtTime(0.15, now);
          gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.11);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.12);
        }
      });
    }
    /** Soft, non-punishing nudge sound for wrong number / wrong flick direction. */
    playWrongInput() {
      this.safePlay((ctx, out, now) => {
        this.tone(ctx, out, 280, "sine", now, 0.08, 0.12);
        this.tone(ctx, out, 230, "sine", now + 0.04, 0.09, 0.1);
      });
    }
    /** Synthesized idol concert crowd cheer SE. */
    playCheer(intensity = 1) {
      this.safePlay((ctx, out, now) => {
        const dur = intensity === 3 ? 1 : intensity === 2 ? 0.72 : 0.5;
        const vol = intensity === 3 ? 0.22 : intensity === 2 ? 0.16 : 0.12;
        const formants = [720, 1250, 2100];
        formants.forEach((freq, idx) => {
          const src = ctx.createBufferSource();
          src.buffer = this.getNoiseBuffer(ctx);
          src.loop = true;
          const bp = ctx.createBiquadFilter();
          bp.type = "bandpass";
          bp.frequency.setValueAtTime(freq, now);
          bp.frequency.linearRampToValueAtTime(freq * 1.18, now + dur * 0.45);
          bp.frequency.linearRampToValueAtTime(freq * 0.96, now + dur);
          bp.Q.setValueAtTime(2.6, now);
          const gain = ctx.createGain();
          const layerVol = vol * (idx === 1 ? 1 : 0.65);
          gain.gain.setValueAtTime(1e-3, now);
          gain.gain.linearRampToValueAtTime(layerVol, now + dur * 0.22);
          gain.gain.exponentialRampToValueAtTime(1e-3, now + dur);
          src.connect(bp);
          bp.connect(gain);
          gain.connect(out);
          src.start(now);
          src.stop(now + dur + 0.02);
        });
      });
    }
    playRoundClear(roundNumber) {
      this.safePlay((ctx, out, now) => {
        const notes = roundNumber === 3 ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98] : [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((f, i) => {
          this.tone(ctx, out, f, "triangle", now + i * 0.04, 0.3, 0.22);
        });
      });
      this.playCheer(roundNumber === 3 ? 2 : 1);
    }
    playResultFanfare(isNewBest) {
      this.safePlay((ctx, out, now) => {
        const chord = isNewBest ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98] : [523.25, 659.25, 783.99, 1046.5];
        chord.forEach((f, i) => {
          this.tone(ctx, out, f, "triangle", now + i * 0.06, 0.55, 0.22);
        });
      });
      this.playCheer(isNewBest ? 3 : 2);
    }
    playButton() {
      this.safePlay((ctx, out, now) => {
        this.tone(ctx, out, 880, "sine", now, 0.07, 0.18);
        this.tone(ctx, out, 1318.5, "sine", now + 0.03, 0.09, 0.16);
      });
    }
    tone(ctx, out, freq, type, startTime, duration, peakGain) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);
      gain.gain.setValueAtTime(1e-3, startTime);
      gain.gain.linearRampToValueAtTime(peakGain, startTime + 8e-3);
      gain.gain.exponentialRampToValueAtTime(1e-3, startTime + duration);
      osc.connect(gain);
      gain.connect(out);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.01);
    }
  };
  var idolAudio = new IdolAudioEngine();

  // src/chart.ts
  var FLICK_DIRS = ["up", "down", "left", "right"];
  var ZONE_MIN_X = 72;
  var ZONE_MAX_X = 468;
  var ZONE_MIN_Y = 236;
  var ZONE_MAX_Y = 724;
  var BEGINNER_MIN_DIST = 114;
  var INTERMEDIATE_MIN_DIST = 96;
  var INTER_LEFT_MIN_X = 62;
  var INTER_LEFT_MAX_X = 232;
  var INTER_RIGHT_MIN_X = 308;
  var INTER_RIGHT_MAX_X = 478;
  var INTER_MIN_Y = 232;
  var INTER_MAX_Y = 730;
  var ADVANCED_MIN_DIST = 78;
  var ADV_LEFT_MIN_X = 56;
  var ADV_LEFT_MAX_X = 224;
  var ADV_RIGHT_MIN_X = 316;
  var ADV_RIGHT_MAX_X = 484;
  var ADV_MIN_Y = 232;
  var ADV_MAX_Y = 732;
  var BEGINNER_FALLBACKS = [
    [
      [0.14, 0.14],
      [0.5, 0.08],
      [0.86, 0.16],
      [0.74, 0.46],
      [0.32, 0.44],
      [0.14, 0.78],
      [0.52, 0.88],
      [0.86, 0.76]
    ],
    [
      [0.84, 0.12],
      [0.48, 0.14],
      [0.14, 0.22],
      [0.28, 0.52],
      [0.68, 0.48],
      [0.86, 0.8],
      [0.48, 0.88],
      [0.14, 0.82]
    ],
    [
      [0.18, 0.84],
      [0.16, 0.48],
      [0.22, 0.12],
      [0.54, 0.24],
      [0.84, 0.14],
      [0.82, 0.5],
      [0.52, 0.62],
      [0.8, 0.86]
    ]
  ];
  function dist(ax, ay, bx, by) {
    return Math.hypot(ax - bx, ay - by);
  }
  function shuffle(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }
  function randomFlick(exclude) {
    const pool = exclude ? FLICK_DIRS.filter((d) => d !== exclude) : FLICK_DIRS;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  function collidesAny(x, y, pts, minDist) {
    for (let i = 0; i < pts.length; i++) {
      if (dist(x, y, pts[i].x, pts[i].y) < minDist) {
        return true;
      }
    }
    return false;
  }
  function generateBeginnerPoints() {
    const w = ZONE_MAX_X - ZONE_MIN_X;
    const h = ZONE_MAX_Y - ZONE_MIN_Y;
    for (let attempt = 0; attempt < 40; attempt++) {
      const pts = [];
      let ok = true;
      for (let i = 0; i < NOTES_PER_ROUND; i++) {
        let placed = false;
        for (let tries = 0; tries < 120; tries++) {
          const cx = ZONE_MIN_X + Math.random() * w;
          const cy = ZONE_MIN_Y + Math.random() * h;
          if (!collidesAny(cx, cy, pts, BEGINNER_MIN_DIST)) {
            pts.push({ x: Math.round(cx), y: Math.round(cy) });
            placed = true;
            break;
          }
        }
        if (!placed) {
          ok = false;
          break;
        }
      }
      if (ok && pts.length === NOTES_PER_ROUND) return pts;
    }
    const tpl = shuffle(BEGINNER_FALLBACKS[Math.floor(Math.random() * BEGINNER_FALLBACKS.length)]);
    return tpl.map(([nx, ny]) => ({
      x: Math.round(ZONE_MIN_X + nx * w),
      y: Math.round(ZONE_MIN_Y + ny * h)
    }));
  }
  function generateBeginnerNotes(roundIndex) {
    const pts = generateBeginnerPoints();
    const flickCount = ROUND_FLICK_COUNTS[roundIndex] ?? 0;
    const flickSlots = /* @__PURE__ */ new Set();
    while (flickSlots.size < Math.min(flickCount, NOTES_PER_ROUND)) {
      flickSlots.add(Math.floor(Math.random() * NOTES_PER_ROUND));
    }
    const notes = [];
    for (let i = 0; i < NOTES_PER_ROUND; i++) {
      const type = flickSlots.has(i) ? randomFlick() : "tap";
      notes.push({
        id: i,
        roundIndex,
        numberInGroup: i + 1,
        type,
        x: pts[i].x,
        y: pts[i].y,
        cleared: false,
        side: "center",
        isPair: false
      });
    }
    return notes;
  }
  function buildPairPatterns(pairCount, roundIndex) {
    if (pairCount <= 2) {
      const second = roundIndex === 0 ? Math.random() < 0.5 ? "tap_plus_flick" : "diff_double_flick" : "tap_plus_flick";
      return shuffle(["simultaneous_tap", second]);
    }
    const base = ["simultaneous_tap", "tap_plus_flick", "diff_double_flick"];
    const all = ["simultaneous_tap", "tap_plus_flick", "diff_double_flick"];
    while (base.length < pairCount) {
      base.push(all[Math.floor(Math.random() * all.length)]);
    }
    return shuffle(base);
  }
  function typesForPairPattern(pattern) {
    if (pattern === "simultaneous_tap") {
      return ["tap", "tap"];
    }
    if (pattern === "tap_plus_flick") {
      const f = randomFlick();
      return Math.random() < 0.5 ? ["tap", f] : [f, "tap"];
    }
    const first = randomFlick();
    const second = randomFlick(first);
    return [first, second];
  }
  function generateIntermediateNotes(roundIndex) {
    const pairCount = INTERMEDIATE_PAIR_COUNTS[roundIndex] ?? 2;
    const pairNumbers = new Set(
      shuffle([1, 2, 3, 4, 5, 6, 7, 8]).slice(0, pairCount)
    );
    const patterns = buildPairPatterns(pairCount, roundIndex);
    const singleNumbers = [1, 2, 3, 4, 5, 6, 7, 8].filter((n) => !pairNumbers.has(n));
    const singleFlickCount = Math.min(singleNumbers.length, roundIndex === 0 ? 1 : 2);
    const singleFlickSet = new Set(shuffle(singleNumbers).slice(0, singleFlickCount));
    const placedPositions = /* @__PURE__ */ new Map();
    let placementOk = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      placedPositions.clear();
      const allPts = [];
      let ok = true;
      for (const num of pairNumbers) {
        let pairPlaced = false;
        for (let tries = 0; tries < 140; tries++) {
          const lx = INTER_LEFT_MIN_X + Math.random() * (INTER_LEFT_MAX_X - INTER_LEFT_MIN_X);
          const ly = INTER_MIN_Y + Math.random() * (INTER_MAX_Y - INTER_MIN_Y);
          if (collidesAny(lx, ly, allPts, INTERMEDIATE_MIN_DIST)) continue;
          const rx = INTER_RIGHT_MIN_X + Math.random() * (INTER_RIGHT_MAX_X - INTER_RIGHT_MIN_X);
          const ryMin = Math.max(INTER_MIN_Y, ly - 170);
          const ryMax = Math.min(INTER_MAX_Y, ly + 170);
          const ry = ryMin + Math.random() * (ryMax - ryMin);
          if (dist(lx, ly, rx, ry) < INTERMEDIATE_MIN_DIST) continue;
          if (collidesAny(rx, ry, allPts, INTERMEDIATE_MIN_DIST)) continue;
          const pL = { x: Math.round(lx), y: Math.round(ly) };
          const pR = { x: Math.round(rx), y: Math.round(ry) };
          allPts.push(pL, pR);
          placedPositions.set(`${num}:L`, pL);
          placedPositions.set(`${num}:R`, pR);
          pairPlaced = true;
          break;
        }
        if (!pairPlaced) {
          ok = false;
          break;
        }
      }
      if (ok) {
        for (const num of singleNumbers) {
          let singlePlaced = false;
          for (let tries = 0; tries < 140; tries++) {
            const sx = INTER_LEFT_MIN_X + Math.random() * (INTER_RIGHT_MAX_X - INTER_LEFT_MIN_X);
            const sy = INTER_MIN_Y + Math.random() * (INTER_MAX_Y - INTER_MIN_Y);
            if (!collidesAny(sx, sy, allPts, INTERMEDIATE_MIN_DIST)) {
              const pS = { x: Math.round(sx), y: Math.round(sy) };
              allPts.push(pS);
              placedPositions.set(`${num}:C`, pS);
              singlePlaced = true;
              break;
            }
          }
          if (!singlePlaced) {
            ok = false;
            break;
          }
        }
      }
      if (ok) {
        placementOk = true;
        break;
      }
    }
    if (!placementOk) {
      placedPositions.clear();
      const leftSlots = shuffle([
        { x: 96, y: 268 },
        { x: 204, y: 310 },
        { x: 96, y: 410 },
        { x: 204, y: 460 },
        { x: 96, y: 555 },
        { x: 204, y: 610 },
        { x: 96, y: 700 }
      ]);
      const rightSlots = shuffle([
        { x: 444, y: 268 },
        { x: 336, y: 310 },
        { x: 444, y: 410 },
        { x: 336, y: 460 },
        { x: 444, y: 555 },
        { x: 336, y: 610 },
        { x: 444, y: 700 }
      ]);
      let li = 0;
      let ri = 0;
      for (const num of pairNumbers) {
        placedPositions.set(`${num}:L`, leftSlots[li++]);
        placedPositions.set(`${num}:R`, rightSlots[ri++]);
      }
      const remaining = shuffle([...leftSlots.slice(li), ...rightSlots.slice(ri)]);
      singleNumbers.forEach((num, idx) => {
        placedPositions.set(`${num}:C`, remaining[idx]);
      });
    }
    const notes = [];
    let nextId = 0;
    let patternIdx = 0;
    for (let num = 1; num <= NOTES_PER_ROUND; num++) {
      if (pairNumbers.has(num)) {
        const [typeL, typeR] = typesForPairPattern(patterns[patternIdx++]);
        const pL = placedPositions.get(`${num}:L`);
        const pR = placedPositions.get(`${num}:R`);
        notes.push({
          id: nextId++,
          roundIndex,
          numberInGroup: num,
          type: typeL,
          x: pL.x,
          y: pL.y,
          cleared: false,
          side: "left",
          isPair: true
        });
        notes.push({
          id: nextId++,
          roundIndex,
          numberInGroup: num,
          type: typeR,
          x: pR.x,
          y: pR.y,
          cleared: false,
          side: "right",
          isPair: true
        });
      } else {
        const pC = placedPositions.get(`${num}:C`);
        notes.push({
          id: nextId++,
          roundIndex,
          numberInGroup: num,
          type: singleFlickSet.has(num) ? randomFlick() : "tap",
          x: pC.x,
          y: pC.y,
          cleared: false,
          side: "center",
          isPair: false
        });
      }
    }
    return notes;
  }
  function generateLanePoints(minX, maxX, minY, maxY) {
    const w = maxX - minX;
    const h = maxY - minY;
    for (let attempt = 0; attempt < 50; attempt++) {
      const pts = [];
      let ok = true;
      for (let i = 0; i < NOTES_PER_ROUND; i++) {
        let placed = false;
        for (let tries = 0; tries < 140; tries++) {
          const cx = minX + Math.random() * w;
          const cy = minY + Math.random() * h;
          if (!collidesAny(cx, cy, pts, ADVANCED_MIN_DIST)) {
            pts.push({ x: Math.round(cx), y: Math.round(cy) });
            placed = true;
            break;
          }
        }
        if (!placed) {
          ok = false;
          break;
        }
      }
      if (ok && pts.length === NOTES_PER_ROUND) return pts;
    }
    const col0 = Math.round(minX + w * 0.22);
    const col1 = Math.round(minX + w * 0.78);
    const rows = [0.06, 0.34, 0.62, 0.9];
    const grid = [];
    for (let r = 0; r < 4; r++) {
      const baseY = minY + rows[r] * h;
      grid.push({ x: col0, y: Math.round(baseY) });
      grid.push({ x: col1, y: Math.round(Math.min(maxY, baseY + 24)) });
    }
    return shuffle(grid);
  }
  function generateAdvancedNotes(roundIndex) {
    const flickPerLane = ADVANCED_FLICK_COUNTS_PER_LANE[roundIndex] ?? 2;
    const leftPts = generateLanePoints(ADV_LEFT_MIN_X, ADV_LEFT_MAX_X, ADV_MIN_Y, ADV_MAX_Y);
    const rightPts = generateLanePoints(ADV_RIGHT_MIN_X, ADV_RIGHT_MAX_X, ADV_MIN_Y, ADV_MAX_Y);
    const leftFlicks = new Set(
      shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, flickPerLane)
    );
    const rightFlicks = new Set(
      shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, flickPerLane)
    );
    const notes = [];
    let nextId = 0;
    for (let i = 0; i < NOTES_PER_ROUND; i++) {
      notes.push({
        id: nextId++,
        roundIndex,
        numberInGroup: i + 1,
        type: leftFlicks.has(i) ? randomFlick() : "tap",
        x: leftPts[i].x,
        y: leftPts[i].y,
        cleared: false,
        side: "left",
        isPair: false,
        lane: "left"
      });
    }
    for (let i = 0; i < NOTES_PER_ROUND; i++) {
      notes.push({
        id: nextId++,
        roundIndex,
        numberInGroup: i + 1,
        type: rightFlicks.has(i) ? randomFlick() : "tap",
        x: rightPts[i].x,
        y: rightPts[i].y,
        cleared: false,
        side: "right",
        isPair: false,
        lane: "right"
      });
    }
    return notes;
  }
  function generateRoundNotes(roundIndex, difficulty = "beginner") {
    if (difficulty === "intermediate") {
      return generateIntermediateNotes(roundIndex);
    }
    if (difficulty === "advanced") {
      return generateAdvancedNotes(roundIndex);
    }
    return generateBeginnerNotes(roundIndex);
  }

  // src/scenes/LiveScene.ts
  var FLICK_MOVE_THRESHOLD = 14;
  var FLICK_RELEASE_THRESHOLD = 12;
  var COUNTDOWN_STEP_SEC = 0.55;
  var ROUND_CLEAR_HOLD_SEC = 1.35;
  var RAINBOW_COLORS = [
    16731528,
    16752435,
    16771149,
    5111705,
    3725823,
    11691775
  ];
  var ARROW_SYMBOL = {
    tap: "\u25CF",
    up: "\u2191",
    down: "\u2193",
    left: "\u2190",
    right: "\u2192"
  };
  var VIEWER_NAMES = [
    "\u3082\u3082\u63A8\u3057",
    "\u30D4\u30F3\u30AF\u30DA\u30F3\u30E9",
    "\u3055\u304F\u3089\u7D44",
    "\u661F\u304F\u305A\u30D5\u30A1\u30F3",
    "\u6700\u524D\u5217\u30EA\u30B9\u30CA\u30FC",
    "\u914D\u4FE1\u5F85\u6A5F\u52E2",
    "\u6843\u3061\u3083\u3093\u795E\u63A8\u3057"
  ];
  var START_COMMENTS = [
    "\u306F\u3058\u307E\u3063\u305F\u30FC\uFF01",
    "\u6843\u3061\u3083\u3093\u304B\u308F\u3044\u3044\uFF01",
    "\u5F85\u6A5F\u3057\u3066\u307E\u3057\u305F\u2606",
    "\u30BF\u30A4\u30E0\u30A2\u30BF\u30C3\u30AF\u304C\u3093\u3070\u308C\uFF01",
    "\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\u697D\u3057\u307F\u266A"
  ];
  var HIT_COMMENTS = [
    "\u306F\u3084\u3044\uFF01\uFF01",
    "\u30CA\u30A4\u30B9\u53CD\u5FDC\u2606",
    "\u3044\u3044\u306D\u30FC\uFF01",
    "\u304B\u308F\u3044\u3044\u301C\uFF01",
    "\u3046\u307E\u3063\uFF01",
    "\u30C6\u30F3\u30DD\u6700\u9AD8\u266A",
    "\u304A\u304A\u304A\uFF01",
    "\u795E\u30D7\u30EC\u30A4\uFF01"
  ];
  var FLICK_COMMENTS = [
    "\u30CA\u30A4\u30B9\u30D5\u30EA\u30C3\u30AF\u2606",
    "\u83EF\u9E97\u306A\u77E2\u5370\u3055\u3070\u304D\uFF01",
    "\u30AD\u30EC\u30AD\u30EC\uFF01\uFF01",
    "\u304A\u898B\u4E8B\u301C\u266A"
  ];
  var PAIR_COMMENTS = [
    "\u540C\u6642\u62BC\u3057\u30AD\u30EC\u30A4\uFF01\uFF01",
    "\u8679\u30DA\u30A2\u5B8C\u74A7\u2606",
    "2\u672C\u6307\u3055\u3070\u304D\u795E\uFF01",
    "\u30B7\u30F3\u30AF\u30ED\u6700\u9AD8\u301C\u266A"
  ];
  var CLEAR_COMMENTS = [
    "88888888",
    "\u306F\u3084\u3063www",
    "\u6700\u9AD8\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\uFF01",
    "\u6843\u3061\u3083\u3093\u5929\u624D\uFF01",
    "\u795E\u56DE\u304D\u305F\u30FC\uFF01\uFF01",
    "\u5C0A\u3044\u2026\uFF01"
  ];
  var LiveScene = class extends import_phaser2.default.Scene {
    difficulty = "beginner";
    phase = "countdown";
    roundIndex = 0;
    // 0, 1, 2
    roundNotes = [];
    // Progression pointers
    nextNumber = 1;
    // 1..8 (9 = done) for beginner & intermediate
    leftNextNumber = 1;
    // 1..8 (9 = done) for advanced left lane
    rightNextNumber = 1;
    // 1..8 (9 = done) for advanced right lane
    pairPending = null;
    pairFailCount = 0;
    lapTimes = [];
    mistakeCount = 0;
    totalClearedNotes = 0;
    // Clocks
    roundTimeSec = 0;
    // Pure play time for current round (starts at GO!, stops on completion)
    phaseTimer = 0;
    elapsed = 0;
    countdownStep = 3;
    commentAutoTimer = 0;
    viewerCount = 1240;
    // Visuals
    momo;
    momoHalo;
    constellationGfx;
    laneGuideGfx;
    laneLabels = [];
    noteVisuals = /* @__PURE__ */ new Map();
    penlights = [];
    // Livestream HUD elements
    liveDot;
    viewerCountText;
    roundText;
    timerText;
    lapTexts = [];
    muteBtnText;
    // Momo speech reaction strip (top, clear of playfield)
    momoSpeechText;
    momoSpeechContainer;
    // Viewer comments strip (bottom, clear of playfield)
    commentLines = [];
    commentTextObjs = [];
    // Center banner (Countdown / GO! / Round Clear Lap)
    centerBanner;
    centerSubBanner;
    // Multi-touch pointer tracking by pointerId
    pointers = /* @__PURE__ */ new Map();
    finished = false;
    lastTouchAt = 0;
    lastMuteToggleAt = 0;
    constructor() {
      super("LiveScene");
    }
    init(data) {
      this.difficulty = data?.difficulty && DIFFICULTIES.includes(data.difficulty) ? data.difficulty : "beginner";
      this.phase = "countdown";
      this.roundIndex = 0;
      this.roundNotes = [];
      this.nextNumber = 1;
      this.leftNextNumber = 1;
      this.rightNextNumber = 1;
      this.pairPending = null;
      this.pairFailCount = 0;
      this.lapTimes = [];
      this.mistakeCount = 0;
      this.totalClearedNotes = 0;
      this.roundTimeSec = 0;
      this.phaseTimer = 0;
      this.elapsed = 0;
      this.countdownStep = 3;
      this.commentAutoTimer = 0;
      this.viewerCount = 1240 + Math.floor(Math.random() * 80);
      this.noteVisuals.clear();
      this.penlights = [];
      this.lapTexts = [];
      this.laneLabels = [];
      this.commentLines = [];
      this.commentTextObjs = [];
      this.pointers.clear();
      this.finished = false;
      this.lastTouchAt = 0;
      this.lastMuteToggleAt = 0;
    }
    getNoteRadius() {
      if (this.difficulty === "advanced") return 32;
      if (this.difficulty === "intermediate") return 38;
      return 42;
    }
    getTapHitRadius() {
      return this.getNoteRadius() + 22;
    }
    isSyntheticMouse(p) {
      const pointerType = p.event?.pointerType;
      const isTouch = Boolean(p.wasTouch || pointerType === "touch");
      const now = performance.now();
      if (isTouch) {
        this.lastTouchAt = now;
        return false;
      }
      return this.lastTouchAt > 0 && now - this.lastTouchAt < 450;
    }
    create() {
      const currentPointers = this.input.manager?.pointersTotal ?? 2;
      if (currentPointers < 8) {
        this.input.addPointer(8 - currentPointers);
      }
      const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, "stage_bg");
      const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
      bg.setScale(bgScale).setDepth(0);
      this.add.rectangle(STAGE_W / 2, STAGE_H / 2, STAGE_W, STAGE_H, 1180964, 0.3).setDepth(1);
      this.momoHalo = this.add.image(STAGE_W / 2, 515, "glow_pt").setScale(6.2).setTint(16751062).setAlpha(0.28).setDepth(6);
      this.momo = this.add.image(STAGE_W / 2, 528, "momo_sing").setScale(0.52).setAlpha(0.84).setDepth(8);
      this.createPenlights();
      this.laneGuideGfx = this.add.graphics().setDepth(24);
      this.setupAdvancedLaneOverlay();
      this.constellationGfx = this.add.graphics().setDepth(30);
      this.createHud();
      this.createMomoReactionStrip();
      this.createViewerCommentsStrip();
      this.centerBanner = this.add.text(STAGE_W / 2, 430, "3", {
        fontFamily: FONT_DISPLAY,
        fontSize: "96px",
        color: "#ffe96b",
        stroke: "#b8146b",
        strokeThickness: 12,
        shadow: { offsetX: 0, offsetY: 6, color: "#3b0529", blur: 12, fill: true, stroke: true }
      }).setOrigin(0.5).setDepth(160);
      this.centerSubBanner = this.add.text(STAGE_W / 2, 512, "", {
        fontFamily: FONT_JP,
        fontSize: "20px",
        fontStyle: "bold",
        color: "#fff0f8",
        stroke: "#59083a",
        strokeThickness: 6
      }).setOrigin(0.5).setDepth(160);
      this.bindInputs();
      this.pushViewerComment(START_COMMENTS[0]);
      this.pushViewerComment(START_COMMENTS[1]);
      this.pushViewerComment(START_COMMENTS[3]);
      this.beginRoundCountdown(0);
    }
    setupAdvancedLaneOverlay() {
      this.laneGuideGfx.clear();
      if (this.difficulty !== "advanced") return;
      this.laneGuideGfx.lineStyle(2, 16777215, 0.22);
      for (let y = 200; y < 768; y += 22) {
        this.laneGuideGfx.lineBetween(STAGE_W / 2, y, STAGE_W / 2, y + 11);
      }
      const leftLbl = this.add.text(STAGE_W * 0.25, 196, "\u25C0 \u5DE6\u30D4\u30F3\u30AF 1\u301C8", {
        fontFamily: FONT_JP,
        fontSize: "13px",
        fontStyle: "bold",
        color: "#ff99d6",
        stroke: "#2c0726",
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(26);
      const rightLbl = this.add.text(STAGE_W * 0.75, 196, "\u53F3\u6C34\u8272 1\u301C8 \u25B6", {
        fontFamily: FONT_JP,
        fontSize: "13px",
        fontStyle: "bold",
        color: "#7ce8ff",
        stroke: "#072238",
        strokeThickness: 4
      }).setOrigin(0.5).setDepth(26);
      this.laneLabels = [leftLbl, rightLbl];
    }
    createPenlights() {
      const count = 9;
      const tints = [16777215, 16757734, 16771230, 16765424];
      for (let i = 0; i < count; i++) {
        const px = 42 + i * (STAGE_W - 84) / (count - 1);
        const py = STAGE_H - 8 + (i % 2 === 0 ? 0 : 8);
        const baseScale = 0.36;
        const sp = this.add.image(px, py, "penlight").setOrigin(0.5, 0.92).setScale(baseScale).setDepth(22).setAlpha(0.86).setTint(tints[i % tints.length]);
        this.penlights.push({
          sprite: sp,
          baseScale,
          phaseOffset: i * 0.42
        });
      }
    }
    createHud() {
      const diffInfo = DIFFICULTY_INFO[this.difficulty];
      const hudBg = this.add.graphics().setDepth(90);
      hudBg.fillStyle(1705776, 0.86);
      hudBg.fillRoundedRect(12, 12, STAGE_W - 24, 108, 18);
      hudBg.lineStyle(2, diffInfo.accentColor, 0.82);
      hudBg.strokeRoundedRect(12, 12, STAGE_W - 24, 108, 18);
      const livePill = this.add.graphics().setDepth(95);
      livePill.fillStyle(14226501, 1);
      livePill.fillRoundedRect(24, 22, 82, 26, 13);
      livePill.lineStyle(1.5, 16777215, 0.9);
      livePill.strokeRoundedRect(24, 22, 82, 26, 13);
      this.liveDot = this.add.circle(38, 35, 5, 16777215, 1).setDepth(96);
      this.add.text(49, 35, "LIVE", {
        fontFamily: FONT_DISPLAY,
        fontSize: "15px",
        color: "#ffffff"
      }).setOrigin(0, 0.5).setDepth(96);
      this.viewerCountText = this.add.text(114, 35, `\u{1F441} ${this.viewerCount.toLocaleString()}`, {
        fontFamily: FONT_JP,
        fontSize: "13px",
        fontStyle: "bold",
        color: "#ffd6ee"
      }).setOrigin(0, 0.5).setDepth(96);
      this.roundText = this.add.text(26, 62, `\u3010${diffInfo.label}\u3011\u7B2C1\u56DE / ${TOTAL_ROUNDS}`, {
        fontFamily: FONT_JP,
        fontSize: "16px",
        fontStyle: "bold",
        color: "#ffe885"
      }).setOrigin(0, 0.5).setDepth(96);
      this.timerText = this.add.text(STAGE_W - 82, 46, "0.00 \u79D2", {
        fontFamily: FONT_JP,
        fontSize: "34px",
        fontStyle: "bold",
        color: "#fff6a6",
        stroke: "#59083a",
        strokeThickness: 6
      }).setOrigin(1, 0.5).setDepth(96);
      const muteBg = this.add.circle(STAGE_W - 42, 44, 22, 3412308, 0.92).setStrokeStyle(2, 16754392).setDepth(96).setInteractive({ useHandCursor: true });
      this.muteBtnText = this.add.text(STAGE_W - 42, 44, idolAudio.isMuted() ? "\u{1F507}" : "\u{1F50A}", {
        fontFamily: FONT_DISPLAY,
        fontSize: "18px",
        color: "#ffffff"
      }).setOrigin(0.5).setDepth(97);
      muteBg.on("pointerdown", (p) => {
        if (this.isSyntheticMouse(p)) return;
        this.pointers.set(p.id, {
          pointerId: p.id,
          startX: p.x,
          startY: p.y,
          consumed: true,
          targetNoteId: null,
          targetLane: null
        });
        const now = performance.now();
        if (now - this.lastMuteToggleAt < 250) return;
        this.lastMuteToggleAt = now;
        const muted = idolAudio.toggleMute();
        this.muteBtnText.setText(muted ? "\u{1F507}" : "\u{1F50A}");
        this.syncHandle();
      });
      const pillW = 156;
      const startX = 26;
      const gap = 10;
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const px = startX + i * (pillW + gap);
        const pillGfx = this.add.graphics().setDepth(94);
        pillGfx.fillStyle(3019084, 0.92);
        pillGfx.fillRoundedRect(px, 84, pillW, 26, 13);
        pillGfx.lineStyle(1.5, 16751058, 0.65);
        pillGfx.strokeRoundedRect(px, 84, pillW, 26, 13);
        const lapTxt = this.add.text(px + pillW / 2, 97, `${i + 1}\u56DE\u76EE: --.--`, {
          fontFamily: FONT_JP,
          fontSize: "13px",
          fontStyle: "bold",
          color: "#e8d4ff"
        }).setOrigin(0.5).setDepth(95);
        this.lapTexts.push(lapTxt);
      }
    }
    createMomoReactionStrip() {
      this.momoSpeechContainer = this.add.container(STAGE_W / 2, 154).setDepth(92);
      const bg = this.add.graphics();
      bg.fillStyle(16777215, 0.93);
      bg.fillRoundedRect(-248, -24, 496, 48, 22);
      bg.lineStyle(3, 16734635, 0.95);
      bg.strokeRoundedRect(-248, -24, 496, 48, 22);
      this.momoSpeechContainer.add(bg);
      const tagBg = this.add.graphics();
      tagBg.fillStyle(16731558, 1);
      tagBg.fillRoundedRect(-236, -15, 52, 30, 14);
      this.momoSpeechContainer.add(tagBg);
      const tagTxt = this.add.text(-210, 0, "\u6843", {
        fontFamily: FONT_JP,
        fontSize: "16px",
        fontStyle: "bold",
        color: "#ffffff"
      }).setOrigin(0.5);
      this.momoSpeechContainer.add(tagTxt);
      this.momoSpeechText = this.add.text(-174, 0, "\u914D\u4FE1\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\u30B3\u30FC\u30CA\u30FC\u59CB\u307E\u308B\u3088\u301C\u266A", {
        fontFamily: FONT_JP,
        fontSize: "15px",
        fontStyle: "bold",
        color: "#a80e5c"
      }).setOrigin(0, 0.5);
      this.momoSpeechContainer.add(this.momoSpeechText);
    }
    setMomoReaction(text, textureKey) {
      if (this.momoSpeechText?.scene) {
        this.momoSpeechText.setText(text);
        this.tweens.killTweensOf(this.momoSpeechContainer);
        this.momoSpeechContainer.setScale(1.03);
        this.tweens.add({
          targets: this.momoSpeechContainer,
          scale: 1,
          duration: 180,
          ease: "Quad.easeOut"
        });
      }
      if (textureKey && this.momo?.scene) {
        this.momo.setTexture(textureKey);
      }
    }
    createViewerCommentsStrip() {
      const chatBg = this.add.graphics().setDepth(85);
      chatBg.fillStyle(1443369, 0.78);
      chatBg.fillRoundedRect(16, 792, STAGE_W - 32, 92, 16);
      chatBg.lineStyle(1.5, 16751058, 0.5);
      chatBg.strokeRoundedRect(16, 792, STAGE_W - 32, 92, 16);
      for (let i = 0; i < 3; i++) {
        const t = this.add.text(30, 810 + i * 26, "", {
          fontFamily: FONT_JP,
          fontSize: "14px",
          fontStyle: "bold",
          color: i === 2 ? "#fff4b8" : "#f2d9ff"
        }).setOrigin(0, 0.5).setDepth(86);
        this.commentTextObjs.push(t);
      }
    }
    pushViewerComment(message) {
      const name = VIEWER_NAMES[Math.floor(Math.random() * VIEWER_NAMES.length)];
      const line = `${name}: ${message}`;
      this.commentLines.push(line);
      if (this.commentLines.length > 3) {
        this.commentLines.shift();
      }
      for (let i = 0; i < this.commentTextObjs.length; i++) {
        const obj = this.commentTextObjs[i];
        if (!obj?.scene) continue;
        obj.setText(this.commentLines[i] ?? "");
        obj.setAlpha(i === this.commentLines.length - 1 ? 1 : 0.78);
      }
    }
    getRoundRuleHint(roundIdx) {
      const roundNum = roundIdx + 1;
      if (this.difficulty === "intermediate") {
        const pairs = INTERMEDIATE_PAIR_COUNTS[roundIdx] ?? 2;
        return `${roundNum}\u56DE\u76EE\uFF1A\u8679\u30E9\u30A4\u30F3\u5DE6\u53F3\u30DA\u30A2 ${pairs}\u7D44\u30DF\u30C3\u30AF\u30B9\uFF01`;
      }
      if (this.difficulty === "advanced") {
        const flicks = ADVANCED_FLICK_COUNTS_PER_LANE[roundIdx] ?? 2;
        return `${roundNum}\u56DE\u76EE\uFF1A\u5DE6\u30D4\u30F3\u30AF\uFF06\u53F3\u6C34\u8272 \u54041\u301C8\uFF08\u77E2\u5370${flicks}\xD72\uFF09`;
      }
      const flickCount = ROUND_FLICK_COUNTS[roundIdx] ?? 0;
      return flickCount === 0 ? "1\u56DE\u76EE\uFF1A\u5168\u90E8\u30BF\u30C3\u30D7\uFF08\u25CF\uFF09\uFF01" : `${roundNum}\u56DE\u76EE\uFF1A\u77E2\u5370\u30D5\u30EA\u30C3\u30AF ${flickCount}\u500B\u30DF\u30C3\u30AF\u30B9\uFF01`;
    }
    beginRoundCountdown(roundIdx) {
      this.roundIndex = roundIdx;
      this.phase = "countdown";
      this.phaseTimer = 0;
      this.countdownStep = 3;
      this.roundTimeSec = 0;
      this.nextNumber = 1;
      this.leftNextNumber = 1;
      this.rightNextNumber = 1;
      this.pairPending = null;
      this.roundNotes = [];
      this.clearAllNoteVisuals();
      this.constellationGfx.clear();
      const roundNum = roundIdx + 1;
      const diffInfo = DIFFICULTY_INFO[this.difficulty];
      const ruleText = this.getRoundRuleHint(roundIdx);
      this.roundText.setText(`\u3010${diffInfo.label}\u3011\u7B2C${roundNum}\u56DE / ${TOTAL_ROUNDS}`);
      this.timerText.setText("0.00 \u79D2");
      if (this.difficulty === "intermediate") {
        const pairs = INTERMEDIATE_PAIR_COUNTS[roundIdx] ?? 2;
        this.setMomoReaction(
          `\u4E2D\u7D1A${roundNum}\u56DE\u76EE\uFF01\u8679\u30DA\u30A2${pairs}\u7D44\u30922\u672C\u6307\u3067\u540C\u6642\u306B\u306D\u266A`,
          "momo_sing"
        );
      } else if (this.difficulty === "advanced") {
        this.setMomoReaction(
          `\u4E0A\u7D1A${roundNum}\u56DE\u76EE\uFF01\u5DE6\u30D4\u30F3\u30AF\uFF06\u53F3\u6C34\u8272\u3069\u3061\u3089\u30828\u307E\u3067\u2606`,
          "momo_sing"
        );
      } else {
        const flickCount = ROUND_FLICK_COUNTS[roundIdx] ?? 0;
        this.setMomoReaction(
          flickCount === 0 ? "1\u56DE\u76EE\u306F\u5168\u90E8\u30BF\u30C3\u30D7\uFF011\u21928\u3092\u7D20\u65E9\u304F\u62BC\u3057\u3066\u306D\u266A" : `${roundNum}\u56DE\u76EE\u306F\u77E2\u5370\u304C${flickCount}\u500B\u6DF7\u3056\u308B\u3088\uFF01\u6E96\u5099\u306F\u3044\u3044\uFF1F`,
          "momo_sing"
        );
      }
      idolAudio.playCountdown(3);
      this.centerBanner.setY(430);
      this.centerSubBanner.setY(512);
      this.popBanner("3", ruleText);
      this.syncHandle();
    }
    startActiveRound() {
      this.phase = "playing";
      this.phaseTimer = 0;
      this.roundTimeSec = 0;
      this.nextNumber = 1;
      this.leftNextNumber = 1;
      this.rightNextNumber = 1;
      this.pairPending = null;
      this.pointers.clear();
      this.roundNotes = generateRoundNotes(this.roundIndex, this.difficulty);
      for (const note of this.roundNotes) {
        this.createNoteVisual(note);
      }
      this.renderConstellationAndNotes();
      idolAudio.playCountdown(0);
      this.centerBanner.setY(430);
      this.centerSubBanner.setY(512);
      this.popBanner("GO!", "");
      this.tweens.add({
        targets: this.centerBanner,
        alpha: 0,
        scale: 1.22,
        delay: 90,
        duration: 210,
        onComplete: () => {
          if (this.centerBanner?.scene && this.phase === "playing") {
            this.centerBanner.setVisible(false);
          }
        }
      });
      this.centerSubBanner.setVisible(false);
      if (this.difficulty === "intermediate") {
        this.setMomoReaction("\u30B9\u30BF\u30FC\u30C8\uFF01\u8679\u30E9\u30A4\u30F3\u306E\u30DA\u30A2\u306F2\u672C\u6307\u3067\u540C\u6642\u3060\u3088\u2606", "momo_sing");
      } else if (this.difficulty === "advanced") {
        this.setMomoReaction("\u30B9\u30BF\u30FC\u30C8\uFF01\u5DE6\u3082\u53F3\u3082\u597D\u304D\u306A\u30DA\u30FC\u30B9\u30671\u21928\u3078\u2606", "momo_sing");
      } else {
        this.setMomoReaction("\u30B9\u30BF\u30FC\u30C8\uFF01\u5149\u3063\u3066\u308B\u756A\u53F7\u304B\u3089\u9806\u756A\u306B\u306D\u2606", "momo_sing");
      }
      this.pushViewerComment(START_COMMENTS[Math.floor(Math.random() * START_COMMENTS.length)]);
      this.syncHandle();
    }
    bindInputs() {
      this.input.on("pointerdown", (p) => {
        if (this.isSyntheticMouse(p)) return;
        idolAudio.unlock();
        if (this.pointers.has(p.id)) return;
        const track = {
          pointerId: p.id,
          startX: p.x,
          startY: p.y,
          consumed: false,
          targetNoteId: null,
          targetLane: null
        };
        this.pointers.set(p.id, track);
        if (this.phase === "playing") {
          this.handlePointerDownPlaying(p, track);
        }
      });
      this.input.on("pointermove", (p) => {
        if (!p.isDown || this.phase !== "playing") return;
        const track = this.pointers.get(p.id);
        if (!track || track.consumed) return;
        const dx = p.x - track.startX;
        const dy = p.y - track.startY;
        if (Math.hypot(dx, dy) >= FLICK_MOVE_THRESHOLD) {
          const dir = this.computeFlickDir(dx, dy);
          track.consumed = true;
          this.handlePointerFlick(dir, track);
        }
      });
      this.input.on("pointerup", (p) => {
        const track = this.pointers.get(p.id);
        if (track && !track.consumed && this.phase === "playing") {
          const dx = p.x - track.startX;
          const dy = p.y - track.startY;
          const dist2 = Math.hypot(dx, dy);
          if (dist2 >= FLICK_RELEASE_THRESHOLD) {
            const dir = this.computeFlickDir(dx, dy);
            track.consumed = true;
            this.handlePointerFlick(dir, track);
          } else {
            this.handleShortReleaseWithoutFlick(p, track);
          }
        }
        this.pointers.delete(p.id);
      });
      this.input.on("pointerupoutside", (p) => {
        this.pointers.delete(p.id);
      });
      this.input.on("pointercancel", (p) => {
        this.pointers.delete(p.id);
      });
      this.input.on("gameout", () => {
        this.pointers.clear();
      });
      this.input.keyboard?.on("keydown", (e) => {
        idolAudio.unlock();
        if (this.phase !== "playing") return;
        const active = this.getPrimaryActiveNote();
        if (!active) return;
        if (e.code === "Space" || e.code === "Enter" || e.code === "KeyZ") {
          if (this.difficulty === "beginner") {
            if (active.type === "tap") {
              this.completeSingleNote(active);
            } else {
              this.triggerWrongFeedback(active.id, "\u77E2\u5370\u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01");
            }
          }
        } else if (this.difficulty === "beginner") {
          if (e.code === "ArrowUp" || e.code === "KeyW") this.tryHandleBeginnerFlick("up");
          else if (e.code === "ArrowDown" || e.code === "KeyS") this.tryHandleBeginnerFlick("down");
          else if (e.code === "ArrowLeft" || e.code === "KeyA") this.tryHandleBeginnerFlick("left");
          else if (e.code === "ArrowRight" || e.code === "KeyD") this.tryHandleBeginnerFlick("right");
        }
      });
    }
    computeFlickDir(dx, dy) {
      return Math.abs(dx) >= Math.abs(dy) ? dx > 0 ? "right" : "left" : dy > 0 ? "down" : "up";
    }
    getActiveNotesForCurrentStep() {
      if (this.difficulty === "advanced") {
        const out = [];
        const l = this.getActiveLaneNote("left");
        const r = this.getActiveLaneNote("right");
        if (l) out.push(l);
        if (r) out.push(r);
        return out;
      }
      return this.roundNotes.filter(
        (n) => !n.cleared && n.numberInGroup === this.nextNumber
      );
    }
    getPrimaryActiveNote() {
      const list = this.getActiveNotesForCurrentStep();
      return list.length > 0 ? list[0] : null;
    }
    getActiveLaneNote(lane) {
      const targetNum = lane === "left" ? this.leftNextNumber : this.rightNextNumber;
      if (targetNum > NOTES_PER_ROUND) return null;
      return this.roundNotes.find(
        (n) => !n.cleared && n.lane === lane && n.numberInGroup === targetNum
      ) ?? null;
    }
    handlePointerDownPlaying(p, track) {
      if (this.difficulty === "advanced") {
        this.handlePointerDownAdvanced(p, track);
        return;
      }
      if (this.difficulty === "intermediate") {
        this.handlePointerDownIntermediate(p, track);
        return;
      }
      this.handlePointerDownBeginner(p, track);
    }
    handlePointerDownBeginner(p, track) {
      const active = this.getPrimaryActiveNote();
      if (!active) return;
      if (active.type === "tap") {
        const dTarget = Math.hypot(p.x - active.x, p.y - active.y);
        if (dTarget <= this.getTapHitRadius()) {
          track.consumed = true;
          track.targetNoteId = active.id;
          this.completeSingleNote(active);
          return;
        }
        for (const n of this.roundNotes) {
          if (n.cleared || n.id === active.id) continue;
          if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
            track.consumed = true;
            this.triggerWrongFeedback(n.id, `\u6B21\u306F ${active.numberInGroup} \u756A\u3060\u3088\uFF01`);
            return;
          }
        }
      } else {
        track.targetNoteId = active.id;
      }
    }
    handlePointerDownIntermediate(p, track) {
      const activeList = this.getActiveNotesForCurrentStep();
      if (activeList.length === 0) return;
      if (activeList.length === 1) {
        const active = activeList[0];
        if (active.type === "tap") {
          if (Math.hypot(p.x - active.x, p.y - active.y) <= this.getTapHitRadius()) {
            track.consumed = true;
            track.targetNoteId = active.id;
            this.completeSingleNote(active);
            return;
          }
          for (const n of this.roundNotes) {
            if (n.cleared || n.id === active.id) continue;
            if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
              track.consumed = true;
              this.triggerWrongFeedback(n.id, `\u6B21\u306F ${active.numberInGroup} \u756A\u3060\u3088\uFF01`);
              return;
            }
          }
        } else {
          track.targetNoteId = active.id;
        }
        return;
      }
      const unlocked = activeList.filter((n) => n.id !== this.pairPending?.firstNoteId);
      const tapRadius = this.getTapHitRadius();
      const hitTaps = unlocked.filter((n) => n.type === "tap").map((n) => ({ note: n, d: Math.hypot(p.x - n.x, p.y - n.y) })).filter((item) => item.d <= tapRadius).sort((a, b) => a.d - b.d);
      if (hitTaps.length > 0) {
        const chosen = hitTaps[0].note;
        track.consumed = true;
        track.targetNoteId = chosen.id;
        this.handlePairNoteHit(chosen, p.id);
        return;
      }
      const flickCandidates = unlocked.filter((n) => n.type !== "tap");
      if (flickCandidates.length > 0) {
        const claimedIds = /* @__PURE__ */ new Set();
        for (const [pid, other] of this.pointers) {
          if (pid !== p.id && !other.consumed && other.targetNoteId !== null) {
            claimedIds.add(other.targetNoteId);
          }
        }
        const unclaimed = flickCandidates.filter((n) => !claimedIds.has(n.id));
        const pool = unclaimed.length > 0 ? unclaimed : flickCandidates;
        pool.sort((a, b) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(p.x - b.x, p.y - b.y));
        track.targetNoteId = pool[0].id;
        return;
      }
      for (const n of this.roundNotes) {
        if (n.cleared || n.numberInGroup === this.nextNumber) continue;
        if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 14) {
          track.consumed = true;
          this.failAndResetActivePair(n.id, `\u6B21\u306F ${this.nextNumber} \u756A\u306E\u8679\u30DA\u30A2\u3092\u540C\u6642\u306B\uFF01`);
          return;
        }
      }
    }
    handlePointerDownAdvanced(p, track) {
      const leftActive = this.getActiveLaneNote("left");
      const rightActive = this.getActiveLaneNote("right");
      const tapRadius = this.getTapHitRadius();
      const tapHits = [];
      if (leftActive && leftActive.type === "tap") {
        const d = Math.hypot(p.x - leftActive.x, p.y - leftActive.y);
        if (d <= tapRadius) tapHits.push({ note: leftActive, d });
      }
      if (rightActive && rightActive.type === "tap") {
        const d = Math.hypot(p.x - rightActive.x, p.y - rightActive.y);
        if (d <= tapRadius) tapHits.push({ note: rightActive, d });
      }
      if (tapHits.length > 0) {
        tapHits.sort((a, b) => a.d - b.d);
        const chosen = tapHits[0].note;
        track.consumed = true;
        track.targetLane = chosen.lane ?? null;
        track.targetNoteId = chosen.id;
        this.completeAdvancedNote(chosen);
        return;
      }
      let lane = p.x < STAGE_W / 2 ? "left" : "right";
      if (leftActive && Math.hypot(p.x - leftActive.x, p.y - leftActive.y) <= tapRadius + 10) {
        lane = "left";
      } else if (rightActive && Math.hypot(p.x - rightActive.x, p.y - rightActive.y) <= tapRadius + 10) {
        lane = "right";
      }
      track.targetLane = lane;
      const activeInLane = lane === "left" ? leftActive : rightActive;
      track.targetNoteId = activeInLane ? activeInLane.id : null;
      if (activeInLane && activeInLane.type === "tap") {
        for (const n of this.roundNotes) {
          if (n.cleared || n.lane !== lane || n.id === activeInLane.id) continue;
          if (Math.hypot(p.x - n.x, p.y - n.y) <= this.getNoteRadius() + 10) {
            track.consumed = true;
            const laneName = lane === "left" ? "\u5DE6\u30D4\u30F3\u30AF" : "\u53F3\u6C34\u8272";
            this.triggerWrongFeedback(n.id, `${laneName}\u306E\u6B21\u306F ${activeInLane.numberInGroup} \u756A\u3060\u3088\uFF01`);
            return;
          }
        }
      }
    }
    handlePointerFlick(dir, track) {
      if (this.difficulty === "advanced") {
        this.tryHandleAdvancedFlick(dir, track);
        return;
      }
      if (this.difficulty === "intermediate") {
        this.tryHandleIntermediateFlick(dir, track);
        return;
      }
      this.tryHandleBeginnerFlick(dir);
    }
    handleShortReleaseWithoutFlick(p, track) {
      const tapRadius = this.getTapHitRadius();
      if (this.difficulty === "advanced") {
        const lane = track.targetLane ?? (p.x < STAGE_W / 2 ? "left" : "right");
        const active = this.getActiveLaneNote(lane);
        if (active && active.type !== "tap" && Math.hypot(p.x - active.x, p.y - active.y) <= tapRadius) {
          this.triggerWrongFeedback(active.id, "\u77E2\u5370\u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01");
        }
        return;
      }
      const activeList = this.getActiveNotesForCurrentStep();
      if (activeList.length === 1) {
        const active = activeList[0];
        if (active.type !== "tap" && Math.hypot(p.x - active.x, p.y - active.y) <= tapRadius) {
          this.triggerWrongFeedback(active.id, "\u77E2\u5370\u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01");
        }
        return;
      }
      if (activeList.length === 2 && track.targetNoteId !== null) {
        const target = activeList.find((n) => n.id === track.targetNoteId);
        if (target && target.type !== "tap" && Math.hypot(p.x - target.x, p.y - target.y) <= tapRadius) {
          this.failAndResetActivePair(target.id, "\u77E2\u5370\u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01\u30DA\u30A2\u3082\u3046\u4E00\u56DE\u540C\u6642\u306B\uFF01");
        }
      }
    }
    tryHandleBeginnerFlick(dir) {
      const active = this.getPrimaryActiveNote();
      if (!active) return;
      if (active.type === "tap") {
        this.triggerWrongFeedback(active.id, `${active.numberInGroup}\u756A\u3092\u30BF\u30C3\u30D7\uFF08\u25CF\uFF09\uFF01`);
        return;
      }
      if (active.type === dir) {
        this.completeSingleNote(active);
      } else {
        this.triggerWrongFeedback(active.id, `${ARROW_SYMBOL[active.type]} \u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01`);
      }
    }
    tryHandleIntermediateFlick(dir, track) {
      const activeList = this.getActiveNotesForCurrentStep();
      if (activeList.length === 0) return;
      if (activeList.length === 1) {
        const active = activeList[0];
        if (active.type === "tap") {
          this.triggerWrongFeedback(active.id, `${active.numberInGroup}\u756A\u3092\u30BF\u30C3\u30D7\uFF08\u25CF\uFF09\uFF01`);
          return;
        }
        if (active.type === dir) {
          this.completeSingleNote(active);
        } else {
          this.triggerWrongFeedback(active.id, `${ARROW_SYMBOL[active.type]} \u65B9\u5411\u3078\u30D5\u30EA\u30C3\u30AF\uFF01`);
        }
        return;
      }
      const unlocked = activeList.filter((n) => n.id !== this.pairPending?.firstNoteId);
      let target = unlocked.find((n) => n.id === track.targetNoteId && n.type !== "tap");
      if (!target) {
        const flicks = unlocked.filter((n) => n.type !== "tap");
        if (flicks.length === 1) {
          target = flicks[0];
        } else if (flicks.length > 1) {
          const preferSide = track.startX < STAGE_W / 2 ? "left" : "right";
          target = flicks.find((n) => n.side === preferSide) ?? flicks[0];
        }
      }
      if (!target) {
        this.failAndResetActivePair(activeList[0].id, "\u8679\u30DA\u30A2\u3092\u30BF\u30C3\u30D7\uFF08\u25CF\uFF09\u3067\u540C\u6642\u306B\uFF01");
        return;
      }
      if (target.type === dir) {
        this.handlePairNoteHit(target, track.pointerId);
      } else {
        this.failAndResetActivePair(
          target.id,
          `${ARROW_SYMBOL[target.type]} \u65B9\u5411\uFF01\u30DA\u30A2\u3082\u3046\u4E00\u56DE\u540C\u6642\u306B\uFF01`
        );
      }
    }
    tryHandleAdvancedFlick(dir, track) {
      const lane = track.targetLane ?? (track.startX < STAGE_W / 2 ? "left" : "right");
      const active = this.getActiveLaneNote(lane);
      if (!active) return;
      const laneName = lane === "left" ? "\u5DE6" : "\u53F3";
      if (active.type === "tap") {
        this.triggerWrongFeedback(active.id, `${laneName}${active.numberInGroup}\u756A\u3092\u30BF\u30C3\u30D7\uFF08\u25CF\uFF09\uFF01`);
        return;
      }
      if (active.type === dir) {
        this.completeAdvancedNote(active);
      } else {
        this.triggerWrongFeedback(active.id, `${laneName}\u306F ${ARROW_SYMBOL[active.type]} \u30D5\u30EA\u30C3\u30AF\uFF01`);
      }
    }
    handlePairNoteHit(note, pointerId) {
      if (note.cleared) return;
      if (this.pairPending === null) {
        this.pairPending = {
          numberInGroup: note.numberInGroup,
          firstNoteId: note.id,
          firstPointerId: pointerId,
          elapsedMs: 0
        };
        idolAudio.playNoteHit(note.numberInGroup, note.type !== "tap");
        this.spawnTapBurst(note.x, note.y, 5, [16771174, 16777215]);
        this.renderConstellationAndNotes();
        this.syncHandle();
        return;
      }
      if (this.pairPending.numberInGroup === note.numberInGroup && this.pairPending.firstNoteId !== note.id) {
        if (this.pairPending.elapsedMs <= PAIR_SIMULTANEOUS_WINDOW_MS) {
          const firstNote = this.roundNotes.find((n) => n.id === this.pairPending.firstNoteId);
          this.pairPending = null;
          if (firstNote && !firstNote.cleared) {
            this.completePairNotes(firstNote, note);
          }
        } else {
          this.failAndResetActivePair(note.id, "250ms\u8D85\u904E\uFF01\u3082\u3046\u4E00\u56DE\u30DA\u30A2\u540C\u6642\u306B\uFF01");
        }
      }
    }
    failAndResetActivePair(noteId, hintText) {
      this.pairPending = null;
      this.pairFailCount++;
      this.mistakeCount++;
      idolAudio.playWrongInput();
      const activePair = this.getActiveNotesForCurrentStep();
      const shakeIds = activePair.length > 0 ? activePair.map((n) => n.id) : [noteId];
      for (const id of shakeIds) {
        this.shakeNoteVisual(id);
      }
      this.setMomoReaction(hintText);
      this.renderConstellationAndNotes();
      this.syncHandle();
    }
    shakeNoteVisual(noteId) {
      const vis = this.noteVisuals.get(noteId);
      if (!vis?.container?.scene) return;
      this.tweens.killTweensOf(vis.container);
      vis.container.x = vis.baseX;
      this.tweens.add({
        targets: vis.container,
        x: vis.baseX + 8,
        duration: 45,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          if (vis.container?.scene) vis.container.x = vis.baseX;
        }
      });
    }
    triggerWrongFeedback(noteId, hintText) {
      this.mistakeCount++;
      idolAudio.playWrongInput();
      this.shakeNoteVisual(noteId);
      this.setMomoReaction(hintText);
    }
    spawnHitFeedback(note, label, colors) {
      this.spawnTapBurst(note.x, note.y, 9, colors);
      const okTxt = this.add.text(note.x, note.y - 10, label, {
        fontFamily: FONT_DISPLAY,
        fontSize: "23px",
        color: colors[0] === 6088447 ? "#80f0ff" : "#ffe966",
        stroke: "#33062b",
        strokeThickness: 6
      }).setOrigin(0.5).setDepth(140).setScale(0.7);
      this.tweens.add({
        targets: okTxt,
        y: note.y - 46,
        scale: 1.05,
        alpha: 0,
        duration: 360,
        ease: "Cubic.easeOut",
        onComplete: () => okTxt.destroy()
      });
    }
    bounceMomoAndViewers(commentPool, shouldPostComment) {
      this.tweens.add({
        targets: this.momo,
        scaleX: 0.55,
        scaleY: 0.54,
        duration: 75,
        yoyo: true,
        ease: "Quad.easeOut"
      });
      this.viewerCount += 2 + Math.floor(Math.random() * 5);
      this.viewerCountText.setText(`\u{1F441} ${this.viewerCount.toLocaleString()}`);
      if (shouldPostComment) {
        this.pushViewerComment(commentPool[Math.floor(Math.random() * commentPool.length)]);
      }
    }
    completeSingleNote(note) {
      if (note.cleared) return;
      note.cleared = true;
      this.totalClearedNotes++;
      const isFlick = note.type !== "tap";
      idolAudio.playNoteHit(note.numberInGroup, isFlick);
      const burstColors = isFlick ? [6088447, 16771174, 16777215] : [16741822, 16771174, 16777215];
      this.spawnHitFeedback(note, isFlick ? "NICE!" : "OK!", burstColors);
      this.bounceMomoAndViewers(
        isFlick ? FLICK_COMMENTS : HIT_COMMENTS,
        isFlick || note.numberInGroup === 4 || note.numberInGroup === 7
      );
      this.destroyNoteVisual(note.id);
      this.nextNumber++;
      if (this.nextNumber > NOTES_PER_ROUND) {
        this.finishCurrentRound();
        return;
      }
      this.renderConstellationAndNotes();
      this.syncHandle();
    }
    completePairNotes(noteA, noteB) {
      noteA.cleared = true;
      noteB.cleared = true;
      this.totalClearedNotes += 2;
      const anyFlick = noteA.type !== "tap" || noteB.type !== "tap";
      idolAudio.playNoteHit(noteA.numberInGroup, anyFlick);
      this.spawnHitFeedback(noteA, "PAIR!", [16771174, 16741822, 6088447]);
      this.spawnHitFeedback(noteB, "PAIR!", [6088447, 16771174, 16741822]);
      this.bounceMomoAndViewers(PAIR_COMMENTS, true);
      this.destroyNoteVisual(noteA.id);
      this.destroyNoteVisual(noteB.id);
      this.nextNumber++;
      if (this.nextNumber > NOTES_PER_ROUND) {
        this.finishCurrentRound();
        return;
      }
      this.renderConstellationAndNotes();
      this.syncHandle();
    }
    completeAdvancedNote(note) {
      if (note.cleared) return;
      note.cleared = true;
      this.totalClearedNotes++;
      const isLeft = note.lane === "left";
      const isFlick = note.type !== "tap";
      idolAudio.playNoteHit(note.numberInGroup, isFlick);
      const burstColors = isLeft ? [16741822, 16771174, 16777215] : [6088447, 16771174, 16777215];
      this.spawnHitFeedback(note, isFlick ? "NICE!" : "OK!", burstColors);
      this.bounceMomoAndViewers(
        isFlick ? FLICK_COMMENTS : HIT_COMMENTS,
        isFlick || note.numberInGroup === 4 || note.numberInGroup === 8
      );
      this.destroyNoteVisual(note.id);
      if (isLeft) {
        this.leftNextNumber++;
      } else {
        this.rightNextNumber++;
      }
      if (this.leftNextNumber > NOTES_PER_ROUND && this.rightNextNumber > NOTES_PER_ROUND) {
        this.finishCurrentRound();
        return;
      }
      if (isLeft && this.leftNextNumber > NOTES_PER_ROUND) {
        this.setMomoReaction("\u5DE6\u30D4\u30F3\u30AF\u5B8C\u4E86\uFF01\u53F3\u6C34\u8272\u3082\u30E9\u30B9\u30C8\u30B9\u30D1\u30FC\u30C8\u266A", "momo_smile");
        this.spawnLaneClearPop(STAGE_W * 0.25, 450, "\u5DE6 CLEAR!", "#ff99d6");
      } else if (!isLeft && this.rightNextNumber > NOTES_PER_ROUND) {
        this.setMomoReaction("\u53F3\u6C34\u8272\u5B8C\u4E86\uFF01\u5DE6\u30D4\u30F3\u30AF\u3082\u30E9\u30B9\u30C8\u30B9\u30D1\u30FC\u30C8\u266A", "momo_smile");
        this.spawnLaneClearPop(STAGE_W * 0.75, 450, "\u53F3 CLEAR!", "#7ce8ff");
      }
      this.renderConstellationAndNotes();
      this.syncHandle();
    }
    spawnLaneClearPop(x, y, text, color) {
      const t = this.add.text(x, y, text, {
        fontFamily: FONT_JP,
        fontSize: "26px",
        fontStyle: "bold",
        color,
        stroke: "#2c0726",
        strokeThickness: 6
      }).setOrigin(0.5).setDepth(145).setScale(0.6);
      this.tweens.add({
        targets: t,
        y: y - 40,
        scale: 1.05,
        alpha: 0,
        duration: 750,
        ease: "Cubic.easeOut",
        onComplete: () => t.destroy()
      });
    }
    finishCurrentRound() {
      const lap = roundTimeSec(this.roundTimeSec);
      this.lapTimes.push(lap);
      this.timerText.setText(`${lap.toFixed(2)} \u79D2`);
      this.pairPending = null;
      const lapTxt = this.lapTexts[this.roundIndex];
      if (lapTxt?.scene) {
        lapTxt.setText(`${this.roundIndex + 1}\u56DE\u76EE: ${lap.toFixed(2)}\u79D2`);
        lapTxt.setColor("#ffe875");
      }
      this.constellationGfx.clear();
      this.clearAllNoteVisuals();
      this.phase = "round_clear";
      this.phaseTimer = 0;
      const roundNum = this.roundIndex + 1;
      idolAudio.playRoundClear(roundNum);
      this.spawnCheerSparkles(22);
      const fastThreshold = this.difficulty === "advanced" ? 8.5 : this.difficulty === "intermediate" ? 6.5 : 4.5;
      const fast = lap <= fastThreshold;
      const pose = roundNum === TOTAL_ROUNDS || fast ? "momo_kiss" : "momo_smile";
      const reactions = roundNum === TOTAL_ROUNDS ? ["3\u56DE\u30D5\u30A3\u30CB\u30C3\u30B7\u30E5\uFF01\u6700\u9AD8\u3060\u3063\u305F\u3088\u301C\uFF01", "\u305C\u3093\u3076\u30AF\u30EA\u30A2\uFF01\u307F\u3093\u306A\u5927\u597D\u304D\u30FC\u266A"] : fast ? ["\u306F\u3084\u3044\u301C\uFF01\u795E\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\u2606", "\u3059\u3054\u30FC\u3044\u3063\uFF01\u3081\u3063\u3061\u3083\u901F\u3044\u3088\u266A"] : ["\u3084\u3063\u305F\u30FC\uFF01\u30CA\u30A4\u30B9\u53CD\u5FDC\u266A", "\u3044\u3044\u611F\u3058\u301C\uFF01\u6B21\u3082\u3044\u3063\u304F\u3088\u30FC\u2606"];
      const msg = reactions[Math.floor(Math.random() * reactions.length)];
      this.setMomoReaction(msg, pose);
      this.centerBanner.setY(282);
      this.centerSubBanner.setY(346);
      const subMsg = roundNum < TOTAL_ROUNDS ? `\u6B21\u306F\u7B2C${roundNum + 1}\u56DE\uFF01` : "3\u56DE\u7D42\u4E86\uFF01\u7D50\u679C\u767A\u8868\u3078\u266A";
      this.popBanner(`${lap.toFixed(2)}\u79D2\uFF01`, `${roundNum}\u56DE\u76EE\u30AF\u30EA\u30A2\u30FB${subMsg}`);
      this.pushViewerComment(CLEAR_COMMENTS[Math.floor(Math.random() * CLEAR_COMMENTS.length)]);
      this.viewerCount += 18 + Math.floor(Math.random() * 20);
      this.viewerCountText.setText(`\u{1F441} ${this.viewerCount.toLocaleString()}`);
      this.syncHandle();
    }
    goToResults() {
      if (this.finished) return;
      this.finished = true;
      const total = roundTimeSec(this.lapTimes.reduce((a, b) => a + b, 0));
      const stats = {
        difficulty: this.difficulty,
        lapTimes: [...this.lapTimes],
        totalTimeSec: total,
        mistakeCount: this.mistakeCount
      };
      this.scene.start("ResultScene", { stats });
    }
    popBanner(mainText, subText) {
      this.tweens.killTweensOf(this.centerBanner);
      this.centerBanner.setText(mainText).setVisible(true).setScale(0.48).setAlpha(1);
      this.centerSubBanner.setText(subText).setVisible(Boolean(subText)).setAlpha(1);
      this.tweens.add({
        targets: this.centerBanner,
        scale: 1,
        duration: 200,
        ease: "Back.easeOut"
      });
    }
    createNoteVisual(note) {
      const radius = this.getNoteRadius();
      const container = this.add.container(note.x, note.y).setDepth(50 + (NOTES_PER_ROUND - note.numberInGroup));
      const glowGfx = this.add.graphics();
      const bodyGfx = this.add.graphics();
      const isTap = note.type === "tap";
      let fillColor = isTap ? 16731558 : 1880808;
      let rimColor = isTap ? 16773286 : 16771174;
      let strokeHex = "#9e0b58";
      let badgeColor = isTap ? 16771174 : 16726938;
      let badgeTextColor = isTap ? "#c40e68" : "#ffffff";
      if (this.difficulty === "advanced") {
        if (note.lane === "left") {
          fillColor = isTap ? 16731558 : 14032510;
          rimColor = 16764136;
          strokeHex = "#8a0a4d";
          badgeColor = isTap ? 16771174 : 16741822;
          badgeTextColor = isTap ? "#a80c5c" : "#ffffff";
        } else {
          fillColor = isTap ? 1880808 : 951492;
          rimColor = 12121343;
          strokeHex = "#074d78";
          badgeColor = isTap ? 16771174 : 3725823;
          badgeTextColor = isTap ? "#0a527a" : "#08253a";
        }
      } else if (note.isPair) {
        rimColor = 16771174;
      }
      bodyGfx.fillStyle(fillColor, 0.96);
      bodyGfx.fillCircle(0, 0, radius);
      bodyGfx.lineStyle(note.isPair ? 4.5 : 3.8, rimColor, 1);
      bodyGfx.strokeCircle(0, 0, radius);
      bodyGfx.lineStyle(2, 16777215, 0.78);
      bodyGfx.strokeCircle(0, 0, radius - 5.5);
      if (isTap) {
        bodyGfx.fillStyle(16777215, 0.3);
        bodyGfx.fillEllipse(-radius * 0.26, -radius * 0.42, radius * 0.56, radius * 0.28);
      } else {
        this.drawBoldArrow(bodyGfx, note.type, radius / 42);
      }
      const numFontSize = Math.round(radius * 1.04);
      const centerText = this.add.text(0, 1, isTap ? `${note.numberInGroup}` : "", {
        fontFamily: FONT_DISPLAY,
        fontSize: `${numFontSize}px`,
        fontStyle: "bold",
        color: "#ffffff",
        stroke: strokeHex,
        strokeThickness: 6
      }).setOrigin(0.5);
      const badgeOffset = Math.round(radius * 0.67);
      const badgeR = Math.round(radius * (isTap ? 0.35 : 0.43));
      const badgeContainer = this.add.container(-badgeOffset, -badgeOffset);
      const badgeCircle = this.add.circle(0, 0, badgeR, badgeColor, 1).setStrokeStyle(2.2, 16777215);
      const badgeText = this.add.text(0, 0, isTap ? "\u25CF" : `${note.numberInGroup}`, {
        fontFamily: FONT_DISPLAY,
        fontSize: `${Math.round(badgeR * (isTap ? 0.92 : 1.15))}px`,
        color: badgeTextColor
      }).setOrigin(0.5);
      badgeContainer.add([badgeCircle, badgeText]);
      container.add([glowGfx, bodyGfx, centerText, badgeContainer]);
      const visual = {
        container,
        glowGfx,
        bodyGfx,
        centerText,
        badgeContainer,
        noteId: note.id,
        baseX: note.x,
        baseY: note.y,
        radius
      };
      this.noteVisuals.set(note.id, visual);
      return visual;
    }
    drawBoldArrow(g, dir, scale) {
      let angle = 0;
      if (dir === "down") angle = Math.PI / 2;
      else if (dir === "left") angle = Math.PI;
      else if (dir === "up") angle = -Math.PI / 2;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const rot = (x, y) => [
        (x * cos - y * sin) * scale,
        (x * sin + y * cos) * scale
      ];
      const poly = [
        [-19, -7],
        [2, -7],
        [2, -17],
        [21, 0],
        [2, 17],
        [2, 7],
        [-19, 7]
      ].map(([x, y]) => rot(x, y));
      g.fillStyle(16777215, 1);
      g.lineStyle(3.5, 607600, 1);
      g.beginPath();
      g.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i++) {
        g.lineTo(poly[i][0], poly[i][1]);
      }
      g.closePath();
      g.fillPath();
      g.strokePath();
    }
    destroyNoteVisual(noteId) {
      const v = this.noteVisuals.get(noteId);
      if (!v) return;
      v.container.destroy(true);
      this.noteVisuals.delete(noteId);
    }
    clearAllNoteVisuals() {
      for (const id of Array.from(this.noteVisuals.keys())) {
        this.destroyNoteVisual(id);
      }
    }
    drawRainbowLink(ax, ay, bx, by, isActive) {
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bandSpread = isActive ? 2.6 : 1.9;
      const alpha = isActive ? 0.92 : 0.62;
      const lineW = isActive ? 3.8 : 2.6;
      this.constellationGfx.lineStyle(isActive ? 18 : 12, 16777215, isActive ? 0.24 : 0.12);
      this.constellationGfx.lineBetween(ax, ay, bx, by);
      const half = (RAINBOW_COLORS.length - 1) / 2;
      for (let i = 0; i < RAINBOW_COLORS.length; i++) {
        const offset = (i - half) * bandSpread;
        this.constellationGfx.lineStyle(lineW, RAINBOW_COLORS[i], alpha);
        this.constellationGfx.lineBetween(
          ax + nx * offset,
          ay + ny * offset,
          bx + nx * offset,
          by + ny * offset
        );
      }
      if (isActive) {
        const t = this.elapsed * 2.6 % 1;
        const sx1 = import_phaser2.default.Math.Linear(ax, bx, t);
        const sy1 = import_phaser2.default.Math.Linear(ay, by, t);
        const sx2 = import_phaser2.default.Math.Linear(bx, ax, t);
        const sy2 = import_phaser2.default.Math.Linear(by, ay, t);
        this.constellationGfx.fillStyle(16777215, 0.96);
        this.constellationGfx.fillCircle(sx1, sy1, 5.5);
        this.constellationGfx.fillCircle(sx2, sy2, 5.5);
      }
    }
    drawStarLineChain(points, outerColor, activeOuterColor, dotColor) {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i];
        const b = points[i + 1];
        const isNextSegment = a.isActive;
        this.constellationGfx.lineStyle(
          isNextSegment ? 8.5 : 4.2,
          isNextSegment ? activeOuterColor : outerColor,
          isNextSegment ? 0.56 : 0.28
        );
        this.constellationGfx.lineBetween(a.x, a.y, b.x, b.y);
        this.constellationGfx.lineStyle(
          isNextSegment ? 3.2 : 1.8,
          16777215,
          isNextSegment ? 0.96 : 0.58
        );
        this.constellationGfx.lineBetween(a.x, a.y, b.x, b.y);
        if (isNextSegment) {
          const t = this.elapsed * 2.4 % 1;
          const sx = import_phaser2.default.Math.Linear(a.x, b.x, t);
          const sy = import_phaser2.default.Math.Linear(a.y, b.y, t);
          this.constellationGfx.fillStyle(dotColor, 0.98);
          this.constellationGfx.fillCircle(sx, sy, 5.5);
        }
      }
    }
    renderConstellationAndNotes() {
      this.constellationGfx.clear();
      if (this.phase !== "playing") return;
      const pulse = Math.sin(this.elapsed * 11);
      if (this.difficulty === "advanced") {
        const leftRem = this.roundNotes.filter((n) => !n.cleared && n.lane === "left");
        const rightRem = this.roundNotes.filter((n) => !n.cleared && n.lane === "right");
        this.drawStarLineChain(
          leftRem.map((n) => ({ x: n.x, y: n.y, isActive: n.numberInGroup === this.leftNextNumber })),
          16737976,
          16751062,
          16771189
        );
        this.drawStarLineChain(
          rightRem.map((n) => ({ x: n.x, y: n.y, isActive: n.numberInGroup === this.rightNextNumber })),
          3725823,
          8186111,
          16777215
        );
        for (const n of this.roundNotes) {
          if (n.cleared) continue;
          const vis = this.noteVisuals.get(n.id);
          if (!vis) continue;
          const isCurrent = n.lane === "left" && n.numberInGroup === this.leftNextNumber || n.lane === "right" && n.numberInGroup === this.rightNextNumber;
          vis.glowGfx.clear();
          if (isCurrent) {
            const ringColor = n.lane === "left" ? 16751062 : 8186111;
            const outerR = vis.radius + 11 + pulse * 3.5;
            vis.glowGfx.fillStyle(ringColor, 0.28 + pulse * 0.08);
            vis.glowGfx.fillCircle(0, 0, outerR + 5);
            vis.glowGfx.lineStyle(4.5, 16773760, 0.96);
            vis.glowGfx.strokeCircle(0, 0, outerR);
            vis.container.setScale(1.1 + pulse * 0.035);
            vis.container.setAlpha(1);
            vis.container.setDepth(75);
          } else {
            vis.container.setScale(0.93);
            vis.container.setAlpha(0.84);
            vis.container.setDepth(50 + (NOTES_PER_ROUND - n.numberInGroup));
          }
        }
        return;
      }
      const stepAnchors = [];
      for (let num = this.nextNumber; num <= NOTES_PER_ROUND; num++) {
        const group = this.roundNotes.filter((n) => !n.cleared && n.numberInGroup === num);
        if (group.length === 0) continue;
        if (group.length === 2) {
          stepAnchors.push({
            x: (group[0].x + group[1].x) / 2,
            y: (group[0].y + group[1].y) / 2,
            isActive: num === this.nextNumber
          });
        } else {
          stepAnchors.push({
            x: group[0].x,
            y: group[0].y,
            isActive: num === this.nextNumber
          });
        }
      }
      this.drawStarLineChain(stepAnchors, 16751062, 16771189, 16774822);
      if (this.difficulty === "intermediate") {
        for (let num = this.nextNumber; num <= NOTES_PER_ROUND; num++) {
          const pair = this.roundNotes.filter((n) => !n.cleared && n.isPair && n.numberInGroup === num);
          if (pair.length === 2) {
            this.drawRainbowLink(pair[0].x, pair[0].y, pair[1].x, pair[1].y, num === this.nextNumber);
          }
        }
      }
      for (const n of this.roundNotes) {
        if (n.cleared) continue;
        const vis = this.noteVisuals.get(n.id);
        if (!vis) continue;
        const isCurrent = n.numberInGroup === this.nextNumber;
        const isPendingLocked = this.pairPending?.firstNoteId === n.id;
        vis.glowGfx.clear();
        if (isPendingLocked) {
          const outerR = vis.radius + 14;
          vis.glowGfx.fillStyle(8186111, 0.45);
          vis.glowGfx.fillCircle(0, 0, outerR + 6);
          vis.glowGfx.lineStyle(5.5, 16777215, 1);
          vis.glowGfx.strokeCircle(0, 0, outerR);
          vis.container.setScale(1.14);
          vis.container.setAlpha(1);
          vis.container.setDepth(80);
        } else if (isCurrent) {
          const outerR = vis.radius + 13 + pulse * 3.8;
          vis.glowGfx.fillStyle(16771174, 0.26 + pulse * 0.08);
          vis.glowGfx.fillCircle(0, 0, outerR + 6);
          vis.glowGfx.lineStyle(5, 16773760, 0.96);
          vis.glowGfx.strokeCircle(0, 0, outerR);
          vis.container.setScale(1.09 + pulse * 0.035);
          vis.container.setAlpha(1);
          vis.container.setDepth(75);
        } else {
          vis.container.setScale(0.94);
          vis.container.setAlpha(0.84);
          vis.container.setDepth(50 + (NOTES_PER_ROUND - n.numberInGroup));
        }
      }
    }
    spawnTapBurst(x, y, count, tints) {
      for (let i = 0; i < count; i++) {
        const ang = i / count * Math.PI * 2 + Math.random() * 0.4;
        const dist2 = 36 + Math.random() * 56;
        const key = i % 2 === 0 ? "star_pt" : "heart_pt";
        const pt = this.add.image(x, y, key).setScale(0.32 + Math.random() * 0.34).setTint(tints[i % tints.length]).setDepth(135);
        this.tweens.add({
          targets: pt,
          x: x + Math.cos(ang) * dist2,
          y: y + Math.sin(ang) * dist2,
          alpha: 0,
          scale: 0.08,
          angle: (Math.random() - 0.5) * 240,
          duration: 360 + Math.random() * 160,
          ease: "Quad.easeOut",
          onComplete: () => pt.destroy()
        });
      }
    }
    spawnCheerSparkles(count) {
      for (let i = 0; i < count; i++) {
        const x = 35 + Math.random() * (STAGE_W - 70);
        const y = STAGE_H - 40 - Math.random() * 60;
        const pt = this.add.image(x, y, i % 3 === 0 ? "heart_pt" : "spark_pt").setScale(0.4 + Math.random() * 0.5).setTint(i % 2 === 0 ? 16745922 : 16771174).setDepth(130);
        this.tweens.add({
          targets: pt,
          y: y - 160 - Math.random() * 220,
          x: x + (Math.random() - 0.5) * 90,
          alpha: 0,
          duration: 800 + Math.random() * 450,
          ease: "Quad.easeOut",
          onComplete: () => pt.destroy()
        });
      }
    }
    stepSimulation(dt) {
      this.elapsed += dt;
      const swayAngle = this.elapsed * Math.PI * 2;
      this.momo.y = 528 + Math.abs(Math.sin(swayAngle)) * -8;
      this.momo.rotation = Math.sin(swayAngle * 0.5) * 0.032;
      if (this.liveDot?.scene) {
        this.liveDot.setAlpha(0.45 + Math.abs(Math.sin(this.elapsed * 3.5)) * 0.55);
      }
      const cheerBoost = this.phase === "round_clear" ? 1.45 : 1;
      for (const p of this.penlights) {
        p.sprite.rotation = Math.sin(swayAngle * cheerBoost + p.phaseOffset) * 0.24;
      }
      if (this.phase === "playing") {
        this.commentAutoTimer += dt;
        if (this.commentAutoTimer >= 2.8) {
          this.commentAutoTimer = 0;
          this.pushViewerComment(HIT_COMMENTS[Math.floor(Math.random() * HIT_COMMENTS.length)]);
        }
      }
      if (this.phase === "countdown") {
        this.phaseTimer += dt;
        const stepIdx = Math.floor(this.phaseTimer / COUNTDOWN_STEP_SEC);
        const ruleHint = this.getRoundRuleHint(this.roundIndex);
        if (stepIdx === 1 && this.countdownStep === 3) {
          this.countdownStep = 2;
          idolAudio.playCountdown(2);
          this.popBanner("2", ruleHint);
        } else if (stepIdx === 2 && this.countdownStep === 2) {
          this.countdownStep = 1;
          idolAudio.playCountdown(1);
          this.popBanner(
            "1",
            this.difficulty === "intermediate" ? "\u8679\u30DA\u30A2\u306F2\u672C\u6307\u540C\u6642\uFF08250ms\u4EE5\u5185\uFF09\uFF01" : this.difficulty === "advanced" ? "\u5DE6\u30D4\u30F3\u30AF\uFF06\u53F3\u6C34\u8272\u3069\u3061\u3089\u30828\u307E\u3067\uFF01" : "1\u21928\u3092\u7D20\u65E9\u304F\u3064\u306A\u3054\u3046\uFF01"
          );
        } else if (stepIdx >= 3 && this.countdownStep === 1) {
          this.countdownStep = 0;
          this.startActiveRound();
        }
        return;
      }
      if (this.phase === "playing") {
        this.roundTimeSec += dt;
        this.timerText.setText(`${this.roundTimeSec.toFixed(2)} \u79D2`);
        if (this.pairPending !== null) {
          this.pairPending.elapsedMs += dt * 1e3;
          if (this.pairPending.elapsedMs > PAIR_SIMULTANEOUS_WINDOW_MS) {
            this.failAndResetActivePair(
              this.pairPending.firstNoteId,
              "\u6642\u9593\u5207\u308C(250ms)\uFF01\u30DA\u30A2\u3082\u3046\u4E00\u56DE\u540C\u6642\u306B\uFF01"
            );
          }
        }
        this.renderConstellationAndNotes();
        return;
      }
      if (this.phase === "round_clear") {
        this.phaseTimer += dt;
        if (this.phaseTimer >= ROUND_CLEAR_HOLD_SEC) {
          if (this.roundIndex + 1 < TOTAL_ROUNDS) {
            this.beginRoundCountdown(this.roundIndex + 1);
          } else {
            this.goToResults();
          }
        }
      }
    }
    update(_time, delta) {
      const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1e3, 0.05)) : 0;
      this.stepSimulation(dt);
    }
    /** Deterministic simulation advance for window.game.sim(seconds). */
    simAdvance(seconds) {
      const steps = Math.max(1, Math.round(seconds * 60));
      const dt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        this.stepSimulation(dt);
        if (this.finished) break;
      }
      this.syncHandle();
    }
    syncHandle() {
      if (!window.game) return;
      const activeNotes = this.getActiveNotesForCurrentStep();
      const active = activeNotes[0] ?? null;
      const totalSoFar = this.lapTimes.reduce((a, b) => a + b, 0);
      const clearedInRound = this.roundNotes.filter((n) => n.cleared).length;
      const totalInRound = this.roundNotes.length || NOTES_PER_ROUND;
      window.game.state = {
        screen: "playing",
        phase: this.phase,
        difficulty: this.difficulty,
        score: this.totalClearedNotes,
        roundIndex: this.roundIndex,
        roundNumber: this.roundIndex + 1,
        totalRounds: TOTAL_ROUNDS,
        nextNumber: active ? active.numberInGroup : NOTES_PER_ROUND + 1,
        leftNextNumber: this.difficulty === "advanced" ? this.leftNextNumber : void 0,
        rightNextNumber: this.difficulty === "advanced" ? this.rightNextNumber : void 0,
        pairPending: this.pairPending ? {
          numberInGroup: this.pairPending.numberInGroup,
          firstNoteId: this.pairPending.firstNoteId,
          elapsedMs: Math.round(this.pairPending.elapsedMs)
        } : null,
        pairFailCount: this.pairFailCount,
        notesClearedInRound: clearedInRound,
        totalNotesInRound: totalInRound,
        roundTimeSec: Math.round(this.roundTimeSec * 100) / 100,
        lapTimes: [...this.lapTimes],
        totalTimeSec: Math.round(totalSoFar * 100) / 100,
        bestTotalSec: getBestTimeFor(this.difficulty),
        bestByDifficulty: getBestMap(),
        muted: idolAudio.isMuted()
      };
      window.game.getCurrentNotes = () => this.roundNotes.map((n) => ({
        id: n.id,
        numberInGroup: n.numberInGroup,
        type: n.type,
        x: n.x,
        y: n.y,
        cleared: n.cleared,
        side: n.side,
        isPair: n.isPair,
        lane: n.lane
      }));
      window.game.getActiveNotes = () => this.getActiveNotesForCurrentStep().map((n) => ({
        id: n.id,
        roundIndex: n.roundIndex,
        numberInGroup: n.numberInGroup,
        type: n.type,
        x: n.x,
        y: n.y,
        side: n.side,
        isPair: n.isPair,
        lane: n.lane
      }));
      window.game.getActiveNote = () => {
        const note = this.getPrimaryActiveNote();
        if (!note) return null;
        return {
          id: note.id,
          roundIndex: note.roundIndex,
          numberInGroup: note.numberInGroup,
          type: note.type,
          x: note.x,
          y: note.y,
          side: note.side,
          isPair: note.isPair,
          lane: note.lane
        };
      };
    }
  };

  // src/scenes/ResultScene.ts
  var import_phaser3 = __toESM(require_phaser_global_shim());
  var ResultScene = class extends import_phaser3.default.Scene {
    stats;
    isNewBest = false;
    bestTotalSec = DEFAULT_BEST_TIME_SEC;
    momo;
    penlights = [];
    elapsed = 0;
    transitioning = false;
    lastTouchAt = 0;
    unsubRecord;
    constructor() {
      super("ResultScene");
    }
    init(data) {
      this.elapsed = 0;
      this.transitioning = false;
      this.lastTouchAt = 0;
      this.penlights = [];
      this.unsubRecord?.();
      this.unsubRecord = void 0;
      const rawDiff = data?.stats?.difficulty;
      const difficulty = rawDiff && DIFFICULTIES.includes(rawDiff) ? rawDiff : "beginner";
      const rawLaps = data?.stats?.lapTimes;
      const laps = Array.isArray(rawLaps) && rawLaps.length === TOTAL_ROUNDS ? rawLaps.map((v) => roundTimeSec(v)) : [0.01, 0.01, 0.01];
      const sum = roundTimeSec(laps.reduce((a, b) => a + b, 0));
      this.stats = {
        difficulty,
        lapTimes: laps,
        totalTimeSec: data?.stats?.totalTimeSec ? roundTimeSec(data.stats.totalTimeSec) : sum,
        mistakeCount: data?.stats?.mistakeCount ?? 0
      };
    }
    isSyntheticMouse(p) {
      const pointerType = p.event?.pointerType;
      const isTouch = Boolean(p.wasTouch || pointerType === "touch");
      const now = performance.now();
      if (isTouch) {
        this.lastTouchAt = now;
        return false;
      }
      return this.lastTouchAt > 0 && now - this.lastTouchAt < 450;
    }
    create() {
      const diff = this.stats.difficulty;
      const diffInfo = DIFFICULTY_INFO[diff];
      const res = commitRunRecord(diff, this.stats.totalTimeSec);
      this.isNewBest = res.isNewBest;
      this.bestTotalSec = resolveBestTime(res.diffRecord.bestTotalSec);
      const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, "stage_bg");
      const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
      bg.setScale(bgScale).setDepth(0);
      this.add.image(STAGE_W / 2, 255, "glow_pt").setScale(7.5).setTint(16754392).setAlpha(0.36).setDepth(2);
      this.add.particles(0, 0, "star_pt", {
        x: { min: 20, max: STAGE_W - 20 },
        y: { min: -10, max: 30 },
        lifespan: 4500,
        speedY: { min: 35, max: 85 },
        speedX: { min: -25, max: 25 },
        scale: { start: 0.45, end: 0.1 },
        alpha: { start: 0.85, end: 0 },
        rotate: { min: 0, max: 360 },
        tint: [16745922, 16770680, 16777215, 10087423],
        frequency: 120
      }).setDepth(4);
      const momoKey = this.isNewBest ? "momo_kiss" : "momo_smile";
      this.momo = this.add.image(STAGE_W / 2 - 64, 252, momoKey).setScale(0.45).setDepth(10);
      const bubble = this.add.container(STAGE_W / 2 + 106, 148).setDepth(14);
      const bGfx = this.add.graphics();
      bGfx.fillStyle(16777215, 0.96);
      bGfx.fillRoundedRect(-126, -46, 252, 90, 24);
      bGfx.fillTriangle(-88, 40, -62, 40, -104, 66);
      bGfx.lineStyle(4, 16734635, 1);
      bGfx.strokeRoundedRect(-126, -46, 252, 90, 24);
      bubble.add(bGfx);
      const quoteStr = this.isNewBest ? `${diffInfo.label}\u65B0\u8A18\u9332\u304A\u3081\u3067\u3068\u3046\uFF01
\u307F\u3093\u306A\u5927\u597D\u304D\u30FC\uFF01` : `${diffInfo.label}\u304A\u3064\u304B\u308C\u3055\u307E\u30FC\uFF01
\u307E\u305F\u904A\u307C\u3046\u306D\u266A`;
      const quote = this.add.text(0, -1, quoteStr, {
        fontFamily: FONT_JP,
        fontSize: "20px",
        fontStyle: "bold",
        color: "#d91678",
        align: "center",
        lineSpacing: 5
      }).setOrigin(0.5);
      bubble.add(quote);
      this.tweens.add({
        targets: bubble,
        y: 142,
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this.add.text(STAGE_W / 2, 44, `\u2605 ${diffInfo.label} \u30D5\u30A3\u30CB\u30C3\u30B7\u30E5\uFF01 \u2605`, {
        fontFamily: FONT_JP,
        fontSize: "30px",
        fontStyle: "bold",
        color: "#ffe96b",
        stroke: "#8a0f52",
        strokeThickness: 8
      }).setOrigin(0.5).setDepth(20);
      const card = this.add.container(STAGE_W / 2, 608).setDepth(22);
      const panel = this.add.graphics();
      panel.fillStyle(2033718, 0.92);
      panel.fillRoundedRect(-236, -200, 472, 400, 24);
      panel.lineStyle(3, diffInfo.accentColor, 0.95);
      panel.strokeRoundedRect(-236, -200, 472, 400, 24);
      card.add(panel);
      const diffPillGfx = this.add.graphics();
      diffPillGfx.fillStyle(diffInfo.accentColor, 0.96);
      diffPillGfx.fillRoundedRect(-208, -182, 82, 30, 15);
      diffPillGfx.lineStyle(2, 16777215, 0.9);
      diffPillGfx.strokeRoundedRect(-208, -182, 82, 30, 15);
      card.add(diffPillGfx);
      card.add(
        this.add.text(-167, -167, diffInfo.label, {
          fontFamily: FONT_JP,
          fontSize: "17px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#3a082c",
          strokeThickness: 3
        }).setOrigin(0.5)
      );
      card.add(
        this.add.text(-114, -167, "\u5408\u8A08\u30BF\u30A4\u30E0", {
          fontFamily: FONT_JP,
          fontSize: "18px",
          fontStyle: "bold",
          color: "#ffcce8"
        }).setOrigin(0, 0.5)
      );
      card.add(
        this.add.text(208, -148, `${this.stats.totalTimeSec.toFixed(2)} \u79D2`, {
          fontFamily: FONT_JP,
          fontSize: "38px",
          fontStyle: "bold",
          color: "#ffe875",
          stroke: "#6b0a42",
          strokeThickness: 6
        }).setOrigin(1, 0.5)
      );
      const bestLabel = this.add.text(
        -208,
        -102,
        `${diffInfo.label}\u30D9\u30B9\u30C8: ${this.bestTotalSec.toFixed(2)} \u79D2`,
        {
          fontFamily: FONT_JP,
          fontSize: "17px",
          fontStyle: "bold",
          color: "#e8d4ff"
        }
      ).setOrigin(0, 0.5);
      card.add(bestLabel);
      const newRecordBadge = this.add.text(208, -102, "\u2605 NEW BEST! \u2605", {
        fontFamily: FONT_DISPLAY,
        fontSize: "19px",
        color: "#ffeb66",
        stroke: "#c91268",
        strokeThickness: 5
      }).setOrigin(1, 0.5).setVisible(this.isNewBest);
      card.add(newRecordBadge);
      if (this.isNewBest) {
        this.tweens.add({
          targets: newRecordBadge,
          scale: 1.12,
          duration: 450,
          yoyo: true,
          repeat: -1
        });
      }
      const div1 = this.add.graphics();
      div1.lineStyle(2, 16745922, 0.45);
      div1.lineBetween(-210, -74, 210, -74);
      card.add(div1);
      const roundDescs = diffInfo.roundDescs;
      for (let i = 0; i < TOTAL_ROUNDS; i++) {
        const rowY = -36 + i * 58;
        const rowBg = this.add.graphics();
        rowBg.fillStyle(3281492, 0.72);
        rowBg.fillRoundedRect(-208, rowY - 22, 416, 44, 14);
        rowBg.lineStyle(1.5, 16751062, 0.5);
        rowBg.strokeRoundedRect(-208, rowY - 22, 416, 44, 14);
        card.add(rowBg);
        card.add(
          this.add.text(-190, rowY, `${i + 1}\u56DE\u76EE`, {
            fontFamily: FONT_JP,
            fontSize: "20px",
            fontStyle: "bold",
            color: "#ff99d6"
          }).setOrigin(0, 0.5)
        );
        card.add(
          this.add.text(-110, rowY, roundDescs[i] ?? "", {
            fontFamily: FONT_JP,
            fontSize: "13px",
            fontStyle: "bold",
            color: "#d9c2f0"
          }).setOrigin(0, 0.5)
        );
        card.add(
          this.add.text(192, rowY, `${this.stats.lapTimes[i].toFixed(2)} \u79D2`, {
            fontFamily: FONT_JP,
            fontSize: "24px",
            fontStyle: "bold",
            color: "#ffffff"
          }).setOrigin(1, 0.5)
        );
      }
      card.add(
        this.add.text(0, 146, "\u203B\u30AB\u30A6\u30F3\u30C8\u30C0\u30A6\u30F3\u30FB\u6F14\u51FA\u306E\u5F85\u3061\u6642\u9593\u306F\u9664\u5916\uFF08\u77ED\u3044\u307B\u3069\u597D\u8A18\u9332\uFF09", {
          fontFamily: FONT_JP,
          fontSize: "12px",
          fontStyle: "bold",
          color: "#d2b8eb"
        }).setOrigin(0.5)
      );
      this.createActionButton(STAGE_W / 2 - 118, 858, `${diffInfo.label} \u518D\u6311\u6226`, 16734635, 13899637, () => {
        if (this.transitioning) return;
        this.transitioning = true;
        try {
          idolAudio.unlock();
          idolAudio.playButton();
        } catch {
        }
        this.scene.start("LiveScene", { difficulty: diff });
      });
      this.createActionButton(STAGE_W / 2 + 118, 858, "\u30BF\u30A4\u30C8\u30EB", 7291573, 4530816, () => {
        if (this.transitioning) return;
        this.transitioning = true;
        try {
          idolAudio.unlock();
          idolAudio.playButton();
        } catch {
        }
        this.scene.start("TitleScene", { difficulty: diff });
      });
      for (let i = 0; i < 9; i++) {
        const px = 42 + i * (STAGE_W - 84) / 8;
        const pl = this.add.image(px, STAGE_H - 6, "penlight").setOrigin(0.5, 0.92).setScale(0.36).setAlpha(0.85).setDepth(18);
        this.penlights.push(pl);
      }
      try {
        idolAudio.playResultFanfare(this.isNewBest);
      } catch {
      }
      this.unsubRecord = onRecordUpdated((updated) => {
        if (!this.scene.isActive() || !bestLabel.scene) return;
        const updatedBest = updated[diff].bestTotalSec;
        if (updatedBest !== null) {
          this.bestTotalSec = resolveBestTime(updatedBest);
          bestLabel.setText(`${diffInfo.label}\u30D9\u30B9\u30C8: ${this.bestTotalSec.toFixed(2)} \u79D2`);
          if (this.stats.totalTimeSec > this.bestTotalSec && newRecordBadge.scene) {
            this.isNewBest = false;
            newRecordBadge.setVisible(false);
          }
        }
        this.syncHandle();
      });
      const cleanup = () => {
        this.unsubRecord?.();
        this.unsubRecord = void 0;
      };
      this.events.once("shutdown", cleanup);
      this.events.once("destroy", cleanup);
      this.syncHandle();
    }
    createActionButton(x, y, label, topColor, botColor, onClick) {
      const container = this.add.container(x, y).setDepth(30);
      const g = this.add.graphics();
      g.fillGradientStyle(topColor, topColor, botColor, botColor, 1);
      g.fillRoundedRect(-104, -30, 208, 60, 30);
      g.lineStyle(3, 16773286, 0.95);
      g.strokeRoundedRect(-104, -30, 208, 60, 30);
      container.add(g);
      const text = this.add.text(0, 0, label, {
        fontFamily: FONT_JP,
        fontSize: "21px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#360a38",
        strokeThickness: 4
      }).setOrigin(0.5);
      container.add(text);
      const zone = this.add.zone(0, 0, 214, 66).setInteractive({ useHandCursor: true });
      container.add(zone);
      zone.on("pointerdown", (p) => {
        if (this.transitioning || this.isSyntheticMouse(p)) return;
        container.setScale(0.95);
        onClick();
      });
      zone.on("pointerup", () => {
        if (!this.transitioning && container.scene) container.setScale(1);
      });
    }
    update(_time, delta) {
      const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1e3, 0.05)) : 0;
      this.elapsed += dt;
      this.momo.y = 252 + Math.sin(this.elapsed * 3) * 5;
      const beat = this.elapsed * Math.PI * 2;
      this.penlights.forEach((pl, i) => {
        pl.rotation = Math.sin(beat + i * 0.4) * 0.22;
      });
    }
    syncHandle() {
      if (!window.game) return;
      const diff = this.stats.difficulty;
      window.game.state = {
        screen: "gameover",
        phase: "result",
        difficulty: diff,
        score: TOTAL_ROUNDS * NOTES_PER_ROUND,
        roundIndex: TOTAL_ROUNDS,
        roundNumber: TOTAL_ROUNDS,
        totalRounds: TOTAL_ROUNDS,
        nextNumber: NOTES_PER_ROUND + 1,
        notesClearedInRound: NOTES_PER_ROUND,
        totalNotesInRound: NOTES_PER_ROUND,
        roundTimeSec: this.stats.lapTimes[TOTAL_ROUNDS - 1] ?? 0,
        lapTimes: [...this.stats.lapTimes],
        totalTimeSec: this.stats.totalTimeSec,
        bestTotalSec: this.bestTotalSec,
        bestByDifficulty: getBestMap(),
        isNewBest: this.isNewBest,
        muted: idolAudio.isMuted()
      };
    }
  };

  // src/scenes/TitleScene.ts
  var import_phaser4 = __toESM(require_phaser_global_shim());
  var TitleScene = class extends import_phaser4.default.Scene {
    selectedDifficulty = "beginner";
    momo;
    penlights = [];
    sparks = [];
    liveDot;
    elapsed = 0;
    starting = false;
    lastTouchAt = 0;
    lastMuteToggleAt = 0;
    muteBtnText;
    diffCards = [];
    ruleSummaryText;
    startBtnText;
    unsubRecord;
    constructor() {
      super("TitleScene");
    }
    init(data) {
      this.elapsed = 0;
      this.starting = false;
      this.lastTouchAt = 0;
      this.lastMuteToggleAt = 0;
      this.penlights = [];
      this.sparks = [];
      this.diffCards = [];
      this.ruleSummaryText = void 0;
      this.startBtnText = void 0;
      if (data?.difficulty && DIFFICULTIES.includes(data.difficulty)) {
        this.selectedDifficulty = data.difficulty;
      }
      this.unsubRecord?.();
      this.unsubRecord = void 0;
    }
    isSyntheticMouse(p) {
      const pointerType = p.event?.pointerType;
      const isTouch = Boolean(p.wasTouch || pointerType === "touch");
      const now = performance.now();
      if (isTouch) {
        this.lastTouchAt = now;
        return false;
      }
      return this.lastTouchAt > 0 && now - this.lastTouchAt < 450;
    }
    formatShortBest(bestTotalSec) {
      return `\u30D9\u30B9\u30C8 ${resolveBestTime(bestTotalSec).toFixed(2)}\u79D2`;
    }
    applyRecordToUi(rec) {
      if (!this.scene.isActive()) return;
      for (const card of this.diffCards) {
        if (card.bestText?.scene) {
          card.bestText.setText(this.formatShortBest(rec[card.difficulty].bestTotalSec));
        }
      }
      this.syncHandle();
    }
    drawDifficultyCard(card) {
      if (!card.bgGfx?.scene) return;
      const isSelected = card.difficulty === this.selectedDifficulty;
      const info = DIFFICULTY_INFO[card.difficulty];
      const w = 158;
      const h = 104;
      card.bgGfx.clear();
      if (isSelected) {
        card.bgGfx.fillStyle(3805795, 0.96);
        card.bgGfx.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
        card.bgGfx.lineStyle(3.5, 16771189, 1);
        card.bgGfx.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
        card.bgGfx.lineStyle(2, info.accentColor, 0.95);
        card.bgGfx.strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 14);
        card.container.setScale(1.04);
        card.container.setDepth(29);
      } else {
        card.bgGfx.fillStyle(2034230, 0.86);
        card.bgGfx.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
        card.bgGfx.lineStyle(2, info.accentColor, 0.55);
        card.bgGfx.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
        card.container.setScale(0.97);
        card.container.setDepth(27);
      }
      card.selectedBadge.setVisible(isSelected);
    }
    selectDifficulty(diff, playSound = true) {
      if (!DIFFICULTIES.includes(diff)) return;
      this.selectedDifficulty = diff;
      if (playSound) {
        try {
          idolAudio.unlock();
          idolAudio.playButton();
        } catch {
        }
      }
      for (const card of this.diffCards) {
        this.drawDifficultyCard(card);
      }
      const info = DIFFICULTY_INFO[diff];
      if (this.ruleSummaryText?.scene) {
        this.ruleSummaryText.setText(info.ruleSummary);
      }
      if (this.startBtnText?.scene) {
        this.startBtnText.setText(`\u266A ${info.label} \u914D\u4FE1\u30B9\u30BF\u30FC\u30C8\uFF01 \u266A`);
      }
      this.syncHandle();
    }
    create() {
      const rec = getCachedRecord();
      const bg = this.add.image(STAGE_W / 2, STAGE_H / 2, "stage_bg");
      const bgScale = Math.max(STAGE_W / bg.width, STAGE_H / bg.height);
      bg.setScale(bgScale).setDepth(0);
      const topGrad = this.add.graphics().setDepth(2);
      topGrad.fillGradientStyle(2033464, 2033464, 2033464, 2033464, 0.78, 0.78, 0, 0);
      topGrad.fillRect(0, 0, STAGE_W, 255);
      for (let i = 0; i < 24; i++) {
        const key = i % 3 === 0 ? "heart_pt" : i % 2 === 0 ? "spark_pt" : "star_pt";
        const x = 30 + Math.random() * (STAGE_W - 60);
        const y = Math.random() * STAGE_H;
        const sp = this.add.image(x, y, key).setDepth(5).setScale(0.3 + Math.random() * 0.5).setAlpha(0.45 + Math.random() * 0.45).setTint(i % 2 === 0 ? 16754392 : 16770168);
        this.sparks.push({
          sprite: sp,
          speedY: 18 + Math.random() * 28,
          phase: Math.random() * Math.PI * 2,
          baseX: x
        });
      }
      const halo = this.add.image(STAGE_W / 2, 430, "glow_pt").setScale(6.2).setTint(16751052).setAlpha(0.32).setDepth(8);
      this.tweens.add({
        targets: halo,
        scale: 7,
        alpha: 0.44,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      this.momo = this.add.image(STAGE_W / 2, 444, "momo_title").setScale(0.48).setDepth(12);
      const penCount = 9;
      for (let i = 0; i < penCount; i++) {
        const px = 42 + i * (STAGE_W - 84) / (penCount - 1);
        const py = STAGE_H - 14 + (i % 2 === 0 ? 0 : 10);
        const pl = this.add.image(px, py, "penlight").setOrigin(0.5, 0.92).setScale(0.44).setAlpha(0.88).setDepth(15);
        this.penlights.push(pl);
      }
      const liveBadge = this.add.container(22, 34).setDepth(35);
      const liveBg = this.add.graphics();
      liveBg.fillStyle(14226501, 0.96);
      liveBg.fillRoundedRect(0, -16, 108, 32, 16);
      liveBg.lineStyle(2, 16777215, 0.9);
      liveBg.strokeRoundedRect(0, -16, 108, 32, 16);
      liveBadge.add(liveBg);
      this.liveDot = this.add.circle(20, 0, 6, 16777215, 1);
      const liveLabel = this.add.text(34, 0, "LIVE", {
        fontFamily: FONT_DISPLAY,
        fontSize: "18px",
        color: "#ffffff"
      }).setOrigin(0, 0.5);
      liveBadge.add([this.liveDot, liveLabel]);
      const titleGroup = this.add.container(STAGE_W / 2, 134).setDepth(25);
      const subRibbon = this.add.graphics();
      subRibbon.fillStyle(16731558, 0.94);
      subRibbon.fillRoundedRect(-142, -74, 284, 28, 14);
      subRibbon.lineStyle(2, 16770688, 1);
      subRibbon.strokeRoundedRect(-142, -74, 284, 28, 14);
      titleGroup.add(subRibbon);
      const subLabel = this.add.text(0, -60, "\u2605 \u829D\u685C \u6843\u306E\u751F\u914D\u4FE1\u30B9\u30DA\u30B7\u30E3\u30EB \u2605", {
        fontFamily: FONT_JP,
        fontSize: "14px",
        fontStyle: "bold",
        color: "#fff8d6"
      }).setOrigin(0.5);
      titleGroup.add(subLabel);
      const titleLine1 = this.add.text(0, -16, "\u6843\u306E\u914D\u4FE1", {
        fontFamily: FONT_JP,
        fontSize: "44px",
        fontStyle: "bold",
        color: "#ffebf6",
        stroke: "#c81d77",
        strokeThickness: 10,
        shadow: { offsetX: 0, offsetY: 5, color: "#59083a", blur: 10, fill: true, stroke: true }
      }).setOrigin(0.5);
      titleGroup.add(titleLine1);
      const titleLine2 = this.add.text(0, 34, "\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\u30B3\u30FC\u30CA\u30FC\uFF01", {
        fontFamily: FONT_JP,
        fontSize: "37px",
        fontStyle: "bold",
        color: "#ffe875",
        stroke: "#b52275",
        strokeThickness: 9,
        shadow: { offsetX: 0, offsetY: 5, color: "#59083a", blur: 10, fill: true, stroke: true }
      }).setOrigin(0.5);
      titleGroup.add(titleLine2);
      this.tweens.add({
        targets: titleGroup,
        y: 140,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      const cardSpacing = 170;
      const cardY = 668;
      DIFFICULTIES.forEach((diff, idx) => {
        const info = DIFFICULTY_INFO[diff];
        const cx = STAGE_W / 2 + (idx - 1) * cardSpacing;
        const container = this.add.container(cx, cardY).setDepth(27);
        const bgGfx = this.add.graphics();
        container.add(bgGfx);
        const selectedBadge = this.add.text(0, -41, "\u2605 \u9078\u629E\u4E2D \u2605", {
          fontFamily: FONT_JP,
          fontSize: "11px",
          fontStyle: "bold",
          color: "#ffe875",
          stroke: "#59083a",
          strokeThickness: 3
        }).setOrigin(0.5);
        container.add(selectedBadge);
        const labelTxt = this.add.text(0, -14, info.label, {
          fontFamily: FONT_JP,
          fontSize: "25px",
          fontStyle: "bold",
          color: "#ffffff",
          stroke: "#400a36",
          strokeThickness: 5
        }).setOrigin(0.5);
        container.add(labelTxt);
        const shortDescTxt = this.add.text(0, 12, info.shortDesc, {
          fontFamily: FONT_JP,
          fontSize: "12px",
          fontStyle: "bold",
          color: info.accentHex
        }).setOrigin(0.5);
        container.add(shortDescTxt);
        const bestText = this.add.text(0, 34, this.formatShortBest(rec[diff].bestTotalSec), {
          fontFamily: FONT_JP,
          fontSize: "13px",
          fontStyle: "bold",
          color: "#fff2a6"
        }).setOrigin(0.5);
        container.add(bestText);
        const hit = this.add.zone(0, 0, 162, 108).setInteractive({ useHandCursor: true });
        container.add(hit);
        hit.on("pointerdown", (p) => {
          if (this.starting || this.isSyntheticMouse(p)) return;
          this.selectDifficulty(diff, true);
        });
        const ui = {
          difficulty: diff,
          container,
          bgGfx,
          selectedBadge,
          bestText
        };
        this.diffCards.push(ui);
        this.drawDifficultyCard(ui);
      });
      const rulePill = this.add.graphics().setDepth(26);
      rulePill.fillStyle(2165304, 0.88);
      rulePill.fillRoundedRect(STAGE_W / 2 - 246, 730, 492, 32, 16);
      rulePill.lineStyle(1.5, 16754392, 0.78);
      rulePill.strokeRoundedRect(STAGE_W / 2 - 246, 730, 492, 32, 16);
      this.ruleSummaryText = this.add.text(STAGE_W / 2, 746, DIFFICULTY_INFO[this.selectedDifficulty].ruleSummary, {
        fontFamily: FONT_JP,
        fontSize: "13px",
        fontStyle: "bold",
        color: "#ffe6f4"
      }).setOrigin(0.5).setDepth(27);
      const startBtn = this.add.container(STAGE_W / 2, 814).setDepth(30);
      const btnBg = this.add.graphics();
      const drawBtn = (pressed) => {
        if (!btnBg.scene || !btnBg.active) return;
        btnBg.clear();
        btnBg.fillStyle(9178703, 0.9);
        btnBg.fillRoundedRect(-170, pressed ? -28 : -24, 340, 68, 34);
        btnBg.fillGradientStyle(
          pressed ? 16731558 : 16741822,
          pressed ? 16731558 : 16741822,
          pressed ? 14228602 : 15740556,
          pressed ? 14228602 : 15740556,
          1
        );
        btnBg.fillRoundedRect(-170, pressed ? -32 : -34, 340, 66, 33);
        btnBg.lineStyle(3, 16773798, 1);
        btnBg.strokeRoundedRect(-170, pressed ? -32 : -34, 340, 66, 33);
      };
      drawBtn(false);
      startBtn.add(btnBg);
      this.startBtnText = this.add.text(0, -1, `\u266A ${DIFFICULTY_INFO[this.selectedDifficulty].label} \u914D\u4FE1\u30B9\u30BF\u30FC\u30C8\uFF01 \u266A`, {
        fontFamily: FONT_JP,
        fontSize: "23px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#9e1158",
        strokeThickness: 5
      }).setOrigin(0.5);
      startBtn.add(this.startBtnText);
      const hitZone = this.add.zone(0, 0, 360, 88).setInteractive({ useHandCursor: true });
      startBtn.add(hitZone);
      hitZone.on("pointerdown", (p) => {
        if (this.starting || this.isSyntheticMouse(p)) return;
        drawBtn(true);
        this.startLive();
      });
      hitZone.on("pointerup", () => {
        if (!this.starting) drawBtn(false);
      });
      hitZone.on("pointerout", () => {
        if (!this.starting) drawBtn(false);
      });
      this.tweens.add({
        targets: startBtn,
        scale: 1.035,
        duration: 650,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      const hintPill = this.add.graphics().setDepth(26);
      hintPill.fillStyle(2033718, 0.84);
      hintPill.fillRoundedRect(STAGE_W / 2 - 236, 866, 472, 28, 14);
      hintPill.lineStyle(1.5, 16754392, 0.65);
      hintPill.strokeRoundedRect(STAGE_W / 2 - 236, 866, 472, 28, 14);
      this.add.text(STAGE_W / 2, 880, "\u25CF\u30BF\u30C3\u30D7 \uFF0F \u2191\u2193\u2190\u2192\u30D5\u30EA\u30C3\u30AF\uFF08\u30DE\u30EB\u30C1\u30BF\u30C3\u30C1\u540C\u6642\u64CD\u4F5C\u5BFE\u5FDC\u30FB\u30DA\u30CA\u30EB\u30C6\u30A3\u306A\u3057\uFF09", {
        fontFamily: FONT_JP,
        fontSize: "12px",
        fontStyle: "bold",
        color: "#ffeef8"
      }).setOrigin(0.5).setDepth(27);
      const muteContainer = this.add.container(STAGE_W - 40, 38).setDepth(40);
      const muteCircle = this.add.circle(0, 0, 23, 2493248, 0.82).setStrokeStyle(2, 16754392);
      this.muteBtnText = this.add.text(0, 0, idolAudio.isMuted() ? "\u{1F507}" : "\u{1F50A}", {
        fontFamily: FONT_DISPLAY,
        fontSize: "20px",
        color: "#ffffff"
      }).setOrigin(0.5);
      muteContainer.add([muteCircle, this.muteBtnText]);
      muteCircle.setInteractive({ useHandCursor: true }).on("pointerdown", (p) => {
        if (this.isSyntheticMouse(p)) return;
        const now = performance.now();
        if (now - this.lastMuteToggleAt < 250) return;
        this.lastMuteToggleAt = now;
        const muted = idolAudio.toggleMute();
        this.muteBtnText.setText(muted ? "\u{1F507}" : "\u{1F50A}");
        this.syncHandle();
      });
      this.input.keyboard?.on("keydown-LEFT", () => {
        const idx = DIFFICULTIES.indexOf(this.selectedDifficulty);
        this.selectDifficulty(DIFFICULTIES[(idx + DIFFICULTIES.length - 1) % DIFFICULTIES.length], true);
      });
      this.input.keyboard?.on("keydown-RIGHT", () => {
        const idx = DIFFICULTIES.indexOf(this.selectedDifficulty);
        this.selectDifficulty(DIFFICULTIES[(idx + 1) % DIFFICULTIES.length], true);
      });
      this.input.keyboard?.on("keydown-ENTER", () => this.startLive());
      this.input.keyboard?.on("keydown-SPACE", () => this.startLive());
      this.unsubRecord = onRecordUpdated((updated) => {
        this.applyRecordToUi(updated);
      });
      const cleanup = () => {
        this.unsubRecord?.();
        this.unsubRecord = void 0;
      };
      this.events.once("shutdown", cleanup);
      this.events.once("destroy", cleanup);
      startBackgroundHydration();
      this.syncHandle();
    }
    startLive(overrideDiff) {
      if (this.starting || !this.scene.isActive()) return;
      if (overrideDiff && DIFFICULTIES.includes(overrideDiff)) {
        this.selectedDifficulty = overrideDiff;
      }
      this.starting = true;
      try {
        idolAudio.unlock();
        idolAudio.playButton();
      } catch {
      }
      this.scene.start("LiveScene", { difficulty: this.selectedDifficulty });
    }
    update(_time, delta) {
      const dt = Number.isFinite(delta) ? Math.max(0, Math.min(delta / 1e3, 0.05)) : 0;
      this.elapsed += dt;
      this.momo.y = 444 + Math.sin(this.elapsed * 2.8) * 6;
      this.momo.rotation = Math.sin(this.elapsed * 1.4) * 0.025;
      if (this.liveDot?.scene) {
        this.liveDot.setAlpha(0.45 + Math.abs(Math.sin(this.elapsed * 3.2)) * 0.55);
      }
      const beatPhase = this.elapsed * Math.PI * 2;
      this.penlights.forEach((pl, i) => {
        pl.rotation = Math.sin(beatPhase + i * 0.45) * 0.24;
      });
      for (const sp of this.sparks) {
        sp.sprite.y -= sp.speedY * dt;
        sp.sprite.x = sp.baseX + Math.sin(this.elapsed * 1.6 + sp.phase) * 14;
        if (sp.sprite.y < -24) {
          sp.sprite.y = STAGE_H + 24;
        }
      }
    }
    syncHandle() {
      if (!window.game) return;
      window.game.state = {
        screen: "title",
        phase: "title",
        difficulty: this.selectedDifficulty,
        score: 0,
        roundIndex: 0,
        roundNumber: 1,
        totalRounds: TOTAL_ROUNDS,
        nextNumber: 1,
        notesClearedInRound: 0,
        totalNotesInRound: NOTES_PER_ROUND,
        roundTimeSec: 0,
        lapTimes: [],
        totalTimeSec: 0,
        bestTotalSec: getBestTimeFor(this.selectedDifficulty),
        bestByDifficulty: getBestMap(),
        muted: idolAudio.isMuted()
      };
      window.game.selectDifficulty = (diff) => this.selectDifficulty(diff, false);
      window.game.startLive = (diff) => this.startLive(diff);
    }
  };

  // src/main.ts
  function installMobileTouchGuards() {
    const prevent = (e) => {
      e.preventDefault();
    };
    document.addEventListener("gesturestart", prevent, { passive: false });
    document.addEventListener("gesturechange", prevent, { passive: false });
    document.addEventListener("gestureend", prevent, { passive: false });
    document.addEventListener("contextmenu", prevent, { passive: false });
    document.addEventListener(
      "touchmove",
      (e) => {
        e.preventDefault();
      },
      { passive: false }
    );
    let lastTouchEnd = 0;
    document.addEventListener(
      "touchend",
      (e) => {
        const now = Date.now();
        if (now - lastTouchEnd <= 300) {
          e.preventDefault();
        }
        lastTouchEnd = now;
      },
      { passive: false }
    );
  }
  installMobileTouchGuards();
  var config = {
    type: import_phaser5.default.AUTO,
    parent: "game-container",
    width: STAGE_W,
    height: STAGE_H,
    backgroundColor: "#190a2e",
    scale: {
      mode: import_phaser5.default.Scale.FIT,
      autoCenter: import_phaser5.default.Scale.CENTER_BOTH
    },
    input: {
      activePointers: 8
    },
    render: {
      antialias: true,
      mipmapFilter: "LINEAR_MIPMAP_LINEAR"
    },
    scene: [BootScene, TitleScene, LiveScene, ResultScene]
  };
  var game = new import_phaser5.default.Game(config);
  game.events.once("ready", () => {
    const canvas = game.canvas;
    if (canvas) {
      canvas.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
      });
    }
  });
  window.game = {
    state: {
      screen: "title",
      phase: "title",
      difficulty: "beginner",
      score: 0,
      roundIndex: 0,
      roundNumber: 1,
      totalRounds: TOTAL_ROUNDS,
      nextNumber: 1,
      notesClearedInRound: 0,
      totalNotesInRound: NOTES_PER_ROUND,
      roundTimeSec: 0,
      lapTimes: [],
      totalTimeSec: 0,
      bestTotalSec: DEFAULT_BEST_TIME_SEC,
      bestByDifficulty: {
        beginner: DEFAULT_BEST_TIME_SEC,
        intermediate: DEFAULT_BEST_TIME_SEC,
        advanced: DEFAULT_BEST_TIME_SEC
      },
      muted: false
    },
    sim(seconds) {
      const active = game.scene.getScenes(true);
      const live = active.find((s) => s.scene.key === "LiveScene");
      if (live) {
        live.simAdvance(seconds);
      } else {
        const steps = Math.max(1, Math.round(seconds * 60));
        for (let i = 0; i < steps; i++) {
          game.step(performance.now(), 1e3 / 60);
        }
      }
    },
    pause() {
      game.loop.sleep();
    },
    resume() {
      game.loop.wake();
    }
  };
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUJuYkFrcC9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9zY2VuZXMvQm9vdFNjZW5lLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vc3JjL3R5cGVzLnRzIiwgIi4uL3NyYy9zdG9yYWdlLnRzIiwgIi4uL3NyYy9zY2VuZXMvTGl2ZVNjZW5lLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvYXVkaW8udHMiLCAiLi4vc3JjL2F1ZGlvLnRzIiwgIi4uL3NyYy9jaGFydC50cyIsICIuLi9zcmMvc2NlbmVzL1Jlc3VsdFNjZW5lLnRzIiwgIi4uL3NyYy9zY2VuZXMvVGl0bGVTY2VuZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBCb290U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9Cb290U2NlbmUnO1xuaW1wb3J0IHsgTGl2ZVNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvTGl2ZVNjZW5lJztcbmltcG9ydCB7IFJlc3VsdFNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvUmVzdWx0U2NlbmUnO1xuaW1wb3J0IHsgVGl0bGVTY2VuZSB9IGZyb20gJy4vc2NlbmVzL1RpdGxlU2NlbmUnO1xuaW1wb3J0IHsgREVGQVVMVF9CRVNUX1RJTUVfU0VDLCBOT1RFU19QRVJfUk9VTkQsIFNUQUdFX0gsIFNUQUdFX1csIFRPVEFMX1JPVU5EUyB9IGZyb20gJy4vdHlwZXMnO1xuXG4vLyBQcmV2ZW50IGlPUyBTYWZhcmkgc2Nyb2xsLCBwaW5jaC16b29tLCBkb3VibGUtdGFwIHpvb20sIGFuZCBsb25nLXByZXNzIGNvbnRleHQgbWVudVxuZnVuY3Rpb24gaW5zdGFsbE1vYmlsZVRvdWNoR3VhcmRzKCk6IHZvaWQge1xuICBjb25zdCBwcmV2ZW50ID0gKGU6IEV2ZW50KTogdm9pZCA9PiB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICB9O1xuXG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2dlc3R1cmVzdGFydCcsIHByZXZlbnQsIHsgcGFzc2l2ZTogZmFsc2UgfSk7XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoJ2dlc3R1cmVjaGFuZ2UnLCBwcmV2ZW50LCB7IHBhc3NpdmU6IGZhbHNlIH0pO1xuICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdnZXN0dXJlZW5kJywgcHJldmVudCwgeyBwYXNzaXZlOiBmYWxzZSB9KTtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignY29udGV4dG1lbnUnLCBwcmV2ZW50LCB7IHBhc3NpdmU6IGZhbHNlIH0pO1xuXG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3RvdWNobW92ZScsXG4gICAgKGU6IFRvdWNoRXZlbnQpID0+IHtcbiAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICB9LFxuICAgIHsgcGFzc2l2ZTogZmFsc2UgfSxcbiAgKTtcblxuICAvLyBQcmV2ZW50IGlPUyBkb3VibGUtdGFwIHpvb21cbiAgbGV0IGxhc3RUb3VjaEVuZCA9IDA7XG4gIGRvY3VtZW50LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3RvdWNoZW5kJyxcbiAgICAoZTogVG91Y2hFdmVudCkgPT4ge1xuICAgICAgY29uc3Qgbm93ID0gRGF0ZS5ub3coKTtcbiAgICAgIGlmIChub3cgLSBsYXN0VG91Y2hFbmQgPD0gMzAwKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIH1cbiAgICAgIGxhc3RUb3VjaEVuZCA9IG5vdztcbiAgICB9LFxuICAgIHsgcGFzc2l2ZTogZmFsc2UgfSxcbiAgKTtcbn1cblxuaW5zdGFsbE1vYmlsZVRvdWNoR3VhcmRzKCk7XG5cbmNvbnN0IGNvbmZpZzogUGhhc2VyLlR5cGVzLkNvcmUuR2FtZUNvbmZpZyA9IHtcbiAgdHlwZTogUGhhc2VyLkFVVE8sXG4gIHBhcmVudDogJ2dhbWUtY29udGFpbmVyJyxcbiAgd2lkdGg6IFNUQUdFX1csXG4gIGhlaWdodDogU1RBR0VfSCxcbiAgYmFja2dyb3VuZENvbG9yOiAnIzE5MGEyZScsXG4gIHNjYWxlOiB7XG4gICAgbW9kZTogUGhhc2VyLlNjYWxlLkZJVCxcbiAgICBhdXRvQ2VudGVyOiBQaGFzZXIuU2NhbGUuQ0VOVEVSX0JPVEgsXG4gIH0sXG4gIGlucHV0OiB7XG4gICAgYWN0aXZlUG9pbnRlcnM6IDgsXG4gIH0sXG4gIHJlbmRlcjoge1xuICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gIH0sXG4gIHNjZW5lOiBbQm9vdFNjZW5lLCBUaXRsZVNjZW5lLCBMaXZlU2NlbmUsIFJlc3VsdFNjZW5lXSxcbn07XG5cbmNvbnN0IGdhbWUgPSBuZXcgUGhhc2VyLkdhbWUoY29uZmlnKTtcblxuLy8gSGFuZGxlIFdlYkdMIGNvbnRleHQgbG9zcyBncmFjZWZ1bGx5XG5nYW1lLmV2ZW50cy5vbmNlKCdyZWFkeScsICgpID0+IHtcbiAgY29uc3QgY2FudmFzID0gZ2FtZS5jYW52YXM7XG4gIGlmIChjYW52YXMpIHtcbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgfSk7XG4gIH1cbn0pO1xuXG4vLyBFeHBvc2UgdHlwZWQgZGV0ZXJtaW5pc3RpYyBkZWJ1Zy9wbGF5dGVzdCBoYW5kbGUgb24gd2luZG93LmdhbWVcbndpbmRvdy5nYW1lID0ge1xuICBzdGF0ZToge1xuICAgIHNjcmVlbjogJ3RpdGxlJyxcbiAgICBwaGFzZTogJ3RpdGxlJyxcbiAgICBkaWZmaWN1bHR5OiAnYmVnaW5uZXInLFxuICAgIHNjb3JlOiAwLFxuICAgIHJvdW5kSW5kZXg6IDAsXG4gICAgcm91bmROdW1iZXI6IDEsXG4gICAgdG90YWxSb3VuZHM6IFRPVEFMX1JPVU5EUyxcbiAgICBuZXh0TnVtYmVyOiAxLFxuICAgIG5vdGVzQ2xlYXJlZEluUm91bmQ6IDAsXG4gICAgdG90YWxOb3Rlc0luUm91bmQ6IE5PVEVTX1BFUl9ST1VORCxcbiAgICByb3VuZFRpbWVTZWM6IDAsXG4gICAgbGFwVGltZXM6IFtdLFxuICAgIHRvdGFsVGltZVNlYzogMCxcbiAgICBiZXN0VG90YWxTZWM6IERFRkFVTFRfQkVTVF9USU1FX1NFQyxcbiAgICBiZXN0QnlEaWZmaWN1bHR5OiB7XG4gICAgICBiZWdpbm5lcjogREVGQVVMVF9CRVNUX1RJTUVfU0VDLFxuICAgICAgaW50ZXJtZWRpYXRlOiBERUZBVUxUX0JFU1RfVElNRV9TRUMsXG4gICAgICBhZHZhbmNlZDogREVGQVVMVF9CRVNUX1RJTUVfU0VDLFxuICAgIH0sXG4gICAgbXV0ZWQ6IGZhbHNlLFxuICB9LFxuICBzaW0oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlID0gZ2FtZS5zY2VuZS5nZXRTY2VuZXModHJ1ZSk7XG4gICAgY29uc3QgbGl2ZSA9IGFjdGl2ZS5maW5kKChzKSA9PiBzLnNjZW5lLmtleSA9PT0gJ0xpdmVTY2VuZScpIGFzIExpdmVTY2VuZSB8IHVuZGVmaW5lZDtcbiAgICBpZiAobGl2ZSkge1xuICAgICAgbGl2ZS5zaW1BZHZhbmNlKHNlY29uZHMpO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBzdGVwcyA9IE1hdGgubWF4KDEsIE1hdGgucm91bmQoc2Vjb25kcyAqIDYwKSk7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgZ2FtZS5zdGVwKHBlcmZvcm1hbmNlLm5vdygpLCAxMDAwIC8gNjApO1xuICAgICAgfVxuICAgIH1cbiAgfSxcbiAgcGF1c2UoKTogdm9pZCB7XG4gICAgZ2FtZS5sb29wLnNsZWVwKCk7XG4gIH0sXG4gIHJlc3VtZSgpOiB2b2lkIHtcbiAgICBnYW1lLmxvb3Aud2FrZSgpO1xuICB9LFxufTtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBzdGFydEJhY2tncm91bmRIeWRyYXRpb24gfSBmcm9tICcuLi9zdG9yYWdlJztcbmltcG9ydCB7IEZPTlRfSlAsIFNUQUdFX0gsIFNUQUdFX1cgfSBmcm9tICcuLi90eXBlcyc7XG5cbmV4cG9ydCBjbGFzcyBCb290U2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIHRyYW5zaXRpb25lZCA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCdCb290U2NlbmUnKTtcbiAgfVxuXG4gIGluaXQoKTogdm9pZCB7XG4gICAgdGhpcy50cmFuc2l0aW9uZWQgPSBmYWxzZTtcbiAgfVxuXG4gIHByZWxvYWQoKTogdm9pZCB7XG4gICAgLy8gU2ltcGxlIHBhc3RlbCBsb2FkaW5nIGluZGljYXRvclxuICAgIGNvbnN0IGJnID0gdGhpcy5hZGQucmVjdGFuZ2xlKFNUQUdFX1cgLyAyLCBTVEFHRV9IIC8gMiwgU1RBR0VfVywgU1RBR0VfSCwgMHgxYjBiMmUpO1xuICAgIGJnLnNldERlcHRoKDApO1xuXG4gICAgY29uc3QgbG9hZFRleHQgPSB0aGlzLmFkZC50ZXh0KFNUQUdFX1cgLyAyLCBTVEFHRV9IIC8gMiAtIDIwLCAnXHU5MTREXHU0RkUxXHUzMDU4XHUzMDg1XHUzMDkzXHUzMDczXHUzMDYxXHUzMDg1XHUzMDQ2XHUyMDI2XHUyNjZBJywge1xuICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgIGZvbnRTaXplOiAnMjRweCcsXG4gICAgICBjb2xvcjogJyNmZmQ2ZWMnLFxuICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgfSkuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBiYXJCZyA9IHRoaXMuYWRkLnJlY3RhbmdsZShTVEFHRV9XIC8gMiwgU1RBR0VfSCAvIDIgKyAyOCwgMjgwLCAxNCwgMHgzYjFkNWUpLnNldE9yaWdpbigwLjUpO1xuICAgIGNvbnN0IGJhckZpbGwgPSB0aGlzLmFkZC5yZWN0YW5nbGUoU1RBR0VfVyAvIDIgLSAxMzYsIFNUQUdFX0ggLyAyICsgMjgsIDAsIDgsIDB4ZmY3N2JiKS5zZXRPcmlnaW4oMCwgMC41KTtcblxuICAgIHRoaXMubG9hZC5vbigncHJvZ3Jlc3MnLCAodmFsOiBudW1iZXIpID0+IHtcbiAgICAgIGJhckZpbGwud2lkdGggPSAyNzIgKiB2YWw7XG4gICAgfSk7XG4gICAgdGhpcy5sb2FkLm9uY2UoJ2NvbXBsZXRlJywgKCkgPT4ge1xuICAgICAgbG9hZFRleHQuc2V0VGV4dCgnXHUzMDgyXHUzMDQ2XHUzMDU5XHUzMDUwXHU5MTREXHU0RkUxXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4XHUyNjA2Jyk7XG4gICAgICBiYXJCZy5zZXRBbHBoYSgwLjcpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5sb2FkLmltYWdlKCdzdGFnZV9iZycsICdhc3NldHMvYmFja2dyb3VuZHMvc3RhZ2VfYmcucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdtb21vX3RpdGxlJywgJ2Fzc2V0cy9zcHJpdGVzL21vbW9fdGl0bGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdtb21vX3NpbmcnLCAnYXNzZXRzL3Nwcml0ZXMvbW9tb19zaW5nLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnbW9tb19raXNzJywgJ2Fzc2V0cy9zcHJpdGVzL21vbW9fa2lzcy5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ21vbW9fc21pbGUnLCAnYXNzZXRzL3Nwcml0ZXMvbW9tb19zbWlsZS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ21vbW9fY3V0aW4nLCAnYXNzZXRzL3Nwcml0ZXMvbW9tb19jdXRpbi5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ3BlbmxpZ2h0JywgJ2Fzc2V0cy9zcHJpdGVzL3BlbmxpZ2h0LnBuZycpO1xuICB9XG5cbiAgY3JlYXRlKCk6IHZvaWQge1xuICAgIHRoaXMuY3JlYXRlUGFydGljbGVUZXh0dXJlcygpO1xuXG4gICAgLy8gSHlkcmF0ZSBzYXZlZCByZWNvcmRzIGluIHRoZSBiYWNrZ3JvdW5kIHdpdGhvdXQgYmxvY2tpbmcgYm9vdFxuICAgIHN0YXJ0QmFja2dyb3VuZEh5ZHJhdGlvbigpO1xuXG4gICAgaWYgKHRoaXMudHJhbnNpdGlvbmVkKSByZXR1cm47XG4gICAgdGhpcy50cmFuc2l0aW9uZWQgPSB0cnVlO1xuICAgIHRoaXMuc2NlbmUuc3RhcnQoJ1RpdGxlU2NlbmUnKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlUGFydGljbGVUZXh0dXJlcygpOiB2b2lkIHtcbiAgICAvLyA0LXBvaW50IHNwYXJrbGUgc3RhciB0ZXh0dXJlXG4gICAgaWYgKCF0aGlzLnRleHR1cmVzLmV4aXN0cygnc3BhcmtfcHQnKSkge1xuICAgICAgY29uc3QgZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBnLmZpbGxTdHlsZSgweGZmZmZmZiwgMSk7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgZy5tb3ZlVG8oMTYsIDApO1xuICAgICAgZy5saW5lVG8oMjAsIDEyKTtcbiAgICAgIGcubGluZVRvKDMyLCAxNik7XG4gICAgICBnLmxpbmVUbygyMCwgMjApO1xuICAgICAgZy5saW5lVG8oMTYsIDMyKTtcbiAgICAgIGcubGluZVRvKDEyLCAyMCk7XG4gICAgICBnLmxpbmVUbygwLCAxNik7XG4gICAgICBnLmxpbmVUbygxMiwgMTIpO1xuICAgICAgZy5jbG9zZVBhdGgoKTtcbiAgICAgIGcuZmlsbFBhdGgoKTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdzcGFya19wdCcsIDMyLCAzMik7XG4gICAgICBnLmRlc3Ryb3koKTtcbiAgICB9XG5cbiAgICAvLyA1LXBvaW50IHNvbGlkIHN0YXIgdGV4dHVyZVxuICAgIGlmICghdGhpcy50ZXh0dXJlcy5leGlzdHMoJ3N0YXJfcHQnKSkge1xuICAgICAgY29uc3QgZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBnLmZpbGxTdHlsZSgweGZmZmZmZiwgMSk7XG4gICAgICBnLmJlZ2luUGF0aCgpO1xuICAgICAgY29uc3QgY3ggPSAxNjtcbiAgICAgIGNvbnN0IGN5ID0gMTY7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDEwOyBpKyspIHtcbiAgICAgICAgY29uc3QgciA9IGkgJSAyID09PSAwID8gMTUgOiA2LjU7XG4gICAgICAgIGNvbnN0IGEgPSAtTWF0aC5QSSAvIDIgKyAoaSAqIE1hdGguUEkpIC8gNTtcbiAgICAgICAgY29uc3QgcHggPSBjeCArIE1hdGguY29zKGEpICogcjtcbiAgICAgICAgY29uc3QgcHkgPSBjeSArIE1hdGguc2luKGEpICogcjtcbiAgICAgICAgaWYgKGkgPT09IDApIGcubW92ZVRvKHB4LCBweSk7XG4gICAgICAgIGVsc2UgZy5saW5lVG8ocHgsIHB5KTtcbiAgICAgIH1cbiAgICAgIGcuY2xvc2VQYXRoKCk7XG4gICAgICBnLmZpbGxQYXRoKCk7XG4gICAgICBnLmdlbmVyYXRlVGV4dHVyZSgnc3Rhcl9wdCcsIDMyLCAzMik7XG4gICAgICBnLmRlc3Ryb3koKTtcbiAgICB9XG5cbiAgICAvLyBDdXRlIGhlYXJ0IHBhcnRpY2xlIHRleHR1cmVcbiAgICBpZiAoIXRoaXMudGV4dHVyZXMuZXhpc3RzKCdoZWFydF9wdCcpKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAxKTtcbiAgICAgIGcuZmlsbENpcmNsZSgxMCwgMTEsIDcuNSk7XG4gICAgICBnLmZpbGxDaXJjbGUoMjIsIDExLCA3LjUpO1xuICAgICAgZy5maWxsVHJpYW5nbGUoMywgMTMsIDI5LCAxMywgMTYsIDI5KTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdoZWFydF9wdCcsIDMyLCAzMik7XG4gICAgICBnLmRlc3Ryb3koKTtcbiAgICB9XG5cbiAgICAvLyBTb2Z0IHJhZGlhbCBnbG93IGRvdFxuICAgIGlmICghdGhpcy50ZXh0dXJlcy5leGlzdHMoJ2dsb3dfcHQnKSkge1xuICAgICAgY29uc3QgZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBnLmZpbGxTdHlsZSgweGZmZmZmZiwgMC4xNCk7XG4gICAgICBnLmZpbGxDaXJjbGUoMzIsIDMyLCAzMCk7XG4gICAgICBnLmZpbGxTdHlsZSgweGZmZmZmZiwgMC4zKTtcbiAgICAgIGcuZmlsbENpcmNsZSgzMiwgMzIsIDIwKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmZmZmLCAwLjc1KTtcbiAgICAgIGcuZmlsbENpcmNsZSgzMiwgMzIsIDEwKTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdnbG93X3B0JywgNjQsIDY0KTtcbiAgICAgIGcuZGVzdHJveSgpO1xuICAgIH1cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgImV4cG9ydCB0eXBlIE5vdGVUeXBlID0gJ3RhcCcgfCAndXAnIHwgJ2Rvd24nIHwgJ2xlZnQnIHwgJ3JpZ2h0JztcblxuZXhwb3J0IHR5cGUgRGlmZmljdWx0eSA9ICdiZWdpbm5lcicgfCAnaW50ZXJtZWRpYXRlJyB8ICdhZHZhbmNlZCc7XG5cbmV4cG9ydCB0eXBlIE5vdGVTaWRlID0gJ2NlbnRlcicgfCAnbGVmdCcgfCAncmlnaHQnO1xuXG5leHBvcnQgdHlwZSBHYW1lUGhhc2UgPVxuICB8ICd0aXRsZSdcbiAgfCAnY291bnRkb3duJ1xuICB8ICdwbGF5aW5nJ1xuICB8ICdyb3VuZF9jbGVhcidcbiAgfCAncmVzdWx0JztcblxuZXhwb3J0IGludGVyZmFjZSBEaWZmaWN1bHR5SW5mbyB7XG4gIGlkOiBEaWZmaWN1bHR5O1xuICBsYWJlbDogc3RyaW5nO1xuICBzaG9ydERlc2M6IHN0cmluZztcbiAgcnVsZVN1bW1hcnk6IHN0cmluZztcbiAgcm91bmREZXNjczogcmVhZG9ubHkgW3N0cmluZywgc3RyaW5nLCBzdHJpbmddO1xuICBhY2NlbnRDb2xvcjogbnVtYmVyO1xuICBhY2NlbnRIZXg6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IERJRkZJQ1VMVElFUzogcmVhZG9ubHkgRGlmZmljdWx0eVtdID0gW1xuICAnYmVnaW5uZXInLFxuICAnaW50ZXJtZWRpYXRlJyxcbiAgJ2FkdmFuY2VkJyxcbl07XG5cbmV4cG9ydCBjb25zdCBESUZGSUNVTFRZX0lORk86IFJlY29yZDxEaWZmaWN1bHR5LCBEaWZmaWN1bHR5SW5mbz4gPSB7XG4gIGJlZ2lubmVyOiB7XG4gICAgaWQ6ICdiZWdpbm5lcicsXG4gICAgbGFiZWw6ICdcdTUyMURcdTdEMUEnLFxuICAgIHNob3J0RGVzYzogJ1x1MzBCN1x1MzBGM1x1MzBCMFx1MzBFQiAxXHUzMDFDOCcsXG4gICAgcnVsZVN1bW1hcnk6ICczXHU1NkRFXHU1MkREXHU4Q0EwXHVGRjAxMVx1MjE5MjhcdTMwOTJcdTdEMjBcdTY1RTlcdTMwNEZcdTMwNjRcdTMwNkFcdTMwNTRcdTMwNDZcdUZGMDhcdTUxNjhcdTMwQkZcdTMwQzNcdTMwRDdcdTIxOTJcdTc3RTJcdTUzNzAyXHUyMTkyM1x1NTAwQlx1RkYwOScsXG4gICAgcm91bmREZXNjczogWydcdTUxNjhcdTkwRThcdTMwQkZcdTMwQzNcdTMwRDdcdUZGMDhcdTI1Q0ZcdTAwRDc4XHVGRjA5JywgJ1x1NzdFMlx1NTM3MDJcdTUwMEJcdTMwREZcdTMwQzNcdTMwQUZcdTMwQjknLCAnXHU3N0UyXHU1MzcwM1x1NTAwQlx1MzBERlx1MzBDM1x1MzBBRlx1MzBCOSddLFxuICAgIGFjY2VudENvbG9yOiAweGZmNTlhYixcbiAgICBhY2NlbnRIZXg6ICcjZmY3NWJlJyxcbiAgfSxcbiAgaW50ZXJtZWRpYXRlOiB7XG4gICAgaWQ6ICdpbnRlcm1lZGlhdGUnLFxuICAgIGxhYmVsOiAnXHU0RTJEXHU3RDFBJyxcbiAgICBzaG9ydERlc2M6ICdcdTg2NzlcdTMwREFcdTMwQTIgMi8zLzRcdTdENDQnLFxuICAgIHJ1bGVTdW1tYXJ5OiAnM1x1NTZERVx1NTJERFx1OENBMFx1RkYwMVx1ODY3OVx1MzBFOVx1MzBBNFx1MzBGM1x1MzA2RVx1NURFNlx1NTNGM1x1MzBEQVx1MzBBMlx1MzA5MjJcdTY3MkNcdTYzMDdcdTMwNjdcdTU0MENcdTY2NDJcdTUxNjVcdTUyOUJcdUZGMDgyNTBtc1x1NEVFNVx1NTE4NVx1RkYwOScsXG4gICAgcm91bmREZXNjczogWydcdTg2NzlcdTMwREFcdTMwQTIyXHU3RDQ0XHUzMERGXHUzMEMzXHUzMEFGXHUzMEI5JywgJ1x1ODY3OVx1MzBEQVx1MzBBMjNcdTdENDRcdTMwREZcdTMwQzNcdTMwQUZcdTMwQjknLCAnXHU4Njc5XHUzMERBXHUzMEEyNFx1N0Q0NFx1MzBERlx1MzBDM1x1MzBBRlx1MzBCOSddLFxuICAgIGFjY2VudENvbG9yOiAweGZmYjgzMyxcbiAgICBhY2NlbnRIZXg6ICcjZmZkMTY2JyxcbiAgfSxcbiAgYWR2YW5jZWQ6IHtcbiAgICBpZDogJ2FkdmFuY2VkJyxcbiAgICBsYWJlbDogJ1x1NEUwQVx1N0QxQScsXG4gICAgc2hvcnREZXNjOiAnXHU1REU2XHU1M0YzXHU3MkVDXHU3QUNCIFx1NTQwNDFcdTMwMUM4JyxcbiAgICBydWxlU3VtbWFyeTogJzNcdTU2REVcdTUyRERcdThDQTBcdUZGMDFcdTVERTZcdTMwRDRcdTMwRjNcdTMwQUZcdUZGMDZcdTUzRjNcdTZDMzRcdTgyNzJcdTMwNkVcdTcyRUNcdTdBQ0IxXHUzMDFDOFx1MzA5Mlx1NEUyMVx1NjVCOVx1MzBBRlx1MzBFQVx1MzBBMlx1MzA2N1x1NTA1Q1x1NkI2Mlx1RkYwMScsXG4gICAgcm91bmREZXNjczogWydcdTVERTZcdTUzRjNcdTcyRUNcdTdBQ0JcdUZGMDhcdTc3RTJcdTUzNzAyXHUwMEQ3Mlx1RkYwOScsICdcdTVERTZcdTUzRjNcdTcyRUNcdTdBQ0JcdUZGMDhcdTc3RTJcdTUzNzAzXHUwMEQ3Mlx1RkYwOScsICdcdTVERTZcdTUzRjNcdTcyRUNcdTdBQ0JcdUZGMDhcdTc3RTJcdTUzNzA0XHUwMEQ3Mlx1RkYwOSddLFxuICAgIGFjY2VudENvbG9yOiAweDM4ZDlmZixcbiAgICBhY2NlbnRIZXg6ICcjNWNlNmZmJyxcbiAgfSxcbn07XG5cbmV4cG9ydCBpbnRlcmZhY2UgUm91bmROb3RlIHtcbiAgaWQ6IG51bWJlcjsgICAgICAgICAgICAvLyB1bmlxdWUgd2l0aGluIHJvdW5kXG4gIHJvdW5kSW5kZXg6IG51bWJlcjsgICAgLy8gMC4uMlxuICBudW1iZXJJbkdyb3VwOiBudW1iZXI7IC8vIDEuLjhcbiAgdHlwZTogTm90ZVR5cGU7XG4gIHg6IG51bWJlcjsgICAgICAgICAgICAgLy8gbG9naWNhbCA1NDB4OTYwIHN0YWdlIFhcbiAgeTogbnVtYmVyOyAgICAgICAgICAgICAvLyBsb2dpY2FsIDU0MHg5NjAgc3RhZ2UgWVxuICBjbGVhcmVkOiBib29sZWFuO1xuICBzaWRlOiBOb3RlU2lkZTsgICAgICAgIC8vICdjZW50ZXInIChiZWdpbm5lci9zaW5nbGUpLCAnbGVmdCcgfCAncmlnaHQnIChwYWlyIG9yIGFkdmFuY2VkIGxhbmUpXG4gIGlzUGFpcjogYm9vbGVhbjsgICAgICAgLy8gdHJ1ZSBmb3IgaW50ZXJtZWRpYXRlIHJhaW5ib3ctbGlua2VkIHBhaXJzXG4gIGxhbmU/OiAnbGVmdCcgfCAncmlnaHQnOyAvLyBwb3B1bGF0ZWQgaW4gYWR2YW5jZWQgbW9kZVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIFJ1blN0YXRzIHtcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eTtcbiAgbGFwVGltZXM6IG51bWJlcltdOyAgICAvLyAzIHB1cmUgcGxheSB0aW1lcyBpbiBzZWNvbmRzIChyb3VuZGVkIHRvIDIgZGVjaW1hbHMpXG4gIHRvdGFsVGltZVNlYzogbnVtYmVyOyAgLy8gc3VtIG9mIDMgbGFwIHRpbWVzIGluIHNlY29uZHMgKHJvdW5kZWQgdG8gMiBkZWNpbWFscylcbiAgbWlzdGFrZUNvdW50OiBudW1iZXI7ICAvLyBpbmZvcm1hdGlvbmFsIG9ubHkgKDAgdGltZSBwZW5hbHR5KVxufVxuXG5leHBvcnQgaW50ZXJmYWNlIERpZmZpY3VsdHlSZWNvcmQge1xuICBiZXN0VG90YWxTZWM6IG51bWJlciB8IG51bGw7IC8vIHNob3J0ZXN0IHRvdGFsIHRpbWUgaW4gc2Vjb25kcyAobnVsbCBpZiBubyByZWNvcmQgeWV0KVxuICBwbGF5Q291bnQ6IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTYXZlUmVjb3JkIHtcbiAgYmVnaW5uZXI6IERpZmZpY3VsdHlSZWNvcmQ7XG4gIGludGVybWVkaWF0ZTogRGlmZmljdWx0eVJlY29yZDtcbiAgYWR2YW5jZWQ6IERpZmZpY3VsdHlSZWNvcmQ7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZUhhbmRsZSB7XG4gIHN0YXRlOiB7XG4gICAgc2NyZWVuOiAndGl0bGUnIHwgJ3BsYXlpbmcnIHwgJ2dhbWVvdmVyJztcbiAgICBwaGFzZTogR2FtZVBoYXNlO1xuICAgIGRpZmZpY3VsdHk6IERpZmZpY3VsdHk7XG4gICAgc2NvcmU6IG51bWJlcjtcbiAgICByb3VuZEluZGV4OiBudW1iZXI7XG4gICAgcm91bmROdW1iZXI6IG51bWJlcjtcbiAgICB0b3RhbFJvdW5kczogbnVtYmVyO1xuICAgIG5leHROdW1iZXI6IG51bWJlcjtcbiAgICBsZWZ0TmV4dE51bWJlcj86IG51bWJlcjtcbiAgICByaWdodE5leHROdW1iZXI/OiBudW1iZXI7XG4gICAgcGFpclBlbmRpbmc/OiB7XG4gICAgICBudW1iZXJJbkdyb3VwOiBudW1iZXI7XG4gICAgICBmaXJzdE5vdGVJZDogbnVtYmVyO1xuICAgICAgZWxhcHNlZE1zOiBudW1iZXI7XG4gICAgfSB8IG51bGw7XG4gICAgcGFpckZhaWxDb3VudD86IG51bWJlcjtcbiAgICBub3Rlc0NsZWFyZWRJblJvdW5kOiBudW1iZXI7XG4gICAgdG90YWxOb3Rlc0luUm91bmQ6IG51bWJlcjtcbiAgICByb3VuZFRpbWVTZWM6IG51bWJlcjtcbiAgICBsYXBUaW1lczogbnVtYmVyW107XG4gICAgdG90YWxUaW1lU2VjOiBudW1iZXI7XG4gICAgYmVzdFRvdGFsU2VjOiBudW1iZXI7XG4gICAgYmVzdEJ5RGlmZmljdWx0eT86IFJlY29yZDxEaWZmaWN1bHR5LCBudW1iZXI+O1xuICAgIG11dGVkOiBib29sZWFuO1xuICAgIFtrZXk6IHN0cmluZ106IHVua25vd247XG4gIH07XG4gIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkO1xuICBwYXVzZSgpOiB2b2lkO1xuICByZXN1bWUoKTogdm9pZDtcbiAgc2VsZWN0RGlmZmljdWx0eT8oZGlmZmljdWx0eTogRGlmZmljdWx0eSk6IHZvaWQ7XG4gIHN0YXJ0TGl2ZT8oZGlmZmljdWx0eT86IERpZmZpY3VsdHkpOiB2b2lkO1xuICBnZXRDdXJyZW50Tm90ZXM/KCk6IEFycmF5PHtcbiAgICBpZDogbnVtYmVyO1xuICAgIG51bWJlckluR3JvdXA6IG51bWJlcjtcbiAgICB0eXBlOiBOb3RlVHlwZTtcbiAgICB4OiBudW1iZXI7XG4gICAgeTogbnVtYmVyO1xuICAgIGNsZWFyZWQ6IGJvb2xlYW47XG4gICAgc2lkZTogTm90ZVNpZGU7XG4gICAgaXNQYWlyOiBib29sZWFuO1xuICAgIGxhbmU/OiAnbGVmdCcgfCAncmlnaHQnO1xuICB9PjtcbiAgZ2V0QWN0aXZlTm90ZXM/KCk6IEFycmF5PHtcbiAgICBpZDogbnVtYmVyO1xuICAgIHJvdW5kSW5kZXg6IG51bWJlcjtcbiAgICBudW1iZXJJbkdyb3VwOiBudW1iZXI7XG4gICAgdHlwZTogTm90ZVR5cGU7XG4gICAgeDogbnVtYmVyO1xuICAgIHk6IG51bWJlcjtcbiAgICBzaWRlOiBOb3RlU2lkZTtcbiAgICBpc1BhaXI6IGJvb2xlYW47XG4gICAgbGFuZT86ICdsZWZ0JyB8ICdyaWdodCc7XG4gIH0+O1xuICBnZXRBY3RpdmVOb3RlPygpOiB7XG4gICAgaWQ6IG51bWJlcjtcbiAgICByb3VuZEluZGV4OiBudW1iZXI7XG4gICAgbnVtYmVySW5Hcm91cDogbnVtYmVyO1xuICAgIHR5cGU6IE5vdGVUeXBlO1xuICAgIHg6IG51bWJlcjtcbiAgICB5OiBudW1iZXI7XG4gICAgc2lkZTogTm90ZVNpZGU7XG4gICAgaXNQYWlyOiBib29sZWFuO1xuICAgIGxhbmU/OiAnbGVmdCcgfCAncmlnaHQnO1xuICB9IHwgbnVsbDtcbn1cblxuZGVjbGFyZSBnbG9iYWwge1xuICBpbnRlcmZhY2UgV2luZG93IHtcbiAgICBnYW1lPzogR2FtZUhhbmRsZTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3QgU1RBR0VfVyA9IDU0MDtcbmV4cG9ydCBjb25zdCBTVEFHRV9IID0gOTYwO1xuZXhwb3J0IGNvbnN0IFRPVEFMX1JPVU5EUyA9IDM7XG5leHBvcnQgY29uc3QgTk9URVNfUEVSX1JPVU5EID0gODtcbmV4cG9ydCBjb25zdCBERUZBVUxUX0JFU1RfVElNRV9TRUMgPSA5OS4wO1xuZXhwb3J0IGNvbnN0IFJPVU5EX0ZMSUNLX0NPVU5UUzogcmVhZG9ubHkgbnVtYmVyW10gPSBbMCwgMiwgM107XG5leHBvcnQgY29uc3QgSU5URVJNRURJQVRFX1BBSVJfQ09VTlRTOiByZWFkb25seSBudW1iZXJbXSA9IFsyLCAzLCA0XTtcbmV4cG9ydCBjb25zdCBBRFZBTkNFRF9GTElDS19DT1VOVFNfUEVSX0xBTkU6IHJlYWRvbmx5IG51bWJlcltdID0gWzIsIDMsIDRdO1xuZXhwb3J0IGNvbnN0IFBBSVJfU0lNVUxUQU5FT1VTX1dJTkRPV19NUyA9IDI1MDtcblxuZXhwb3J0IGNvbnN0IEZPTlRfSlAgPSBcIidJZG9sQm9keScsICdIaXJhZ2lubyBNYXJ1IEdvdGhpYyBQcm9OJywgJ1l1IEdvdGhpYycsICdNZWlyeW8nLCBzYW5zLXNlcmlmXCI7XG5leHBvcnQgY29uc3QgRk9OVF9ESVNQTEFZID0gXCInSWRvbERpc3BsYXknLCAnSWRvbEJvZHknLCAnSGlyYWdpbm8gTWFydSBHb3RoaWMgUHJvTicsICdZdSBHb3RoaWMnLCBzYW5zLXNlcmlmXCI7XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7XG4gIERFRkFVTFRfQkVTVF9USU1FX1NFQyxcbiAgRElGRklDVUxUSUVTLFxuICB0eXBlIERpZmZpY3VsdHksXG4gIHR5cGUgRGlmZmljdWx0eVJlY29yZCxcbiAgdHlwZSBTYXZlUmVjb3JkLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU1RPUkFHRV9LRVkgPSAnbW9tb19zdHJlYW1fcmVhY3Rpb25fcmVjb3Jkc192MSc7XG5jb25zdCBTVE9SQUdFX1RJTUVPVVRfTVMgPSAyNTAwO1xuXG5mdW5jdGlvbiBjcmVhdGVFbXB0eURpZmZSZWNvcmQoKTogRGlmZmljdWx0eVJlY29yZCB7XG4gIHJldHVybiB7IGJlc3RUb3RhbFNlYzogbnVsbCwgcGxheUNvdW50OiAwIH07XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVEZWZhdWx0UmVjb3JkKCk6IFNhdmVSZWNvcmQge1xuICByZXR1cm4ge1xuICAgIGJlZ2lubmVyOiBjcmVhdGVFbXB0eURpZmZSZWNvcmQoKSxcbiAgICBpbnRlcm1lZGlhdGU6IGNyZWF0ZUVtcHR5RGlmZlJlY29yZCgpLFxuICAgIGFkdmFuY2VkOiBjcmVhdGVFbXB0eURpZmZSZWNvcmQoKSxcbiAgfTtcbn1cblxuZXhwb3J0IGNvbnN0IERFRkFVTFRfUkVDT1JEOiBTYXZlUmVjb3JkID0gY3JlYXRlRGVmYXVsdFJlY29yZCgpO1xuXG50eXBlIFJlY29yZExpc3RlbmVyID0gKHJlY29yZDogU2F2ZVJlY29yZCkgPT4gdm9pZDtcblxuaW50ZXJmYWNlIExlZ2FjeU9yQ3VycmVudFJhdyB7XG4gIGJlc3RUb3RhbFNlYz86IHVua25vd247XG4gIHBsYXlDb3VudD86IHVua25vd247XG4gIGJlZ2lubmVyPzogUGFydGlhbDxEaWZmaWN1bHR5UmVjb3JkPjtcbiAgaW50ZXJtZWRpYXRlPzogUGFydGlhbDxEaWZmaWN1bHR5UmVjb3JkPjtcbiAgYWR2YW5jZWQ/OiBQYXJ0aWFsPERpZmZpY3VsdHlSZWNvcmQ+O1xufVxuXG5sZXQgY2FjaGVkUmVjb3JkOiBTYXZlUmVjb3JkID0gY3JlYXRlRGVmYXVsdFJlY29yZCgpO1xubGV0IGh5ZHJhdGVJbkZsaWdodDogUHJvbWlzZTxTYXZlUmVjb3JkPiB8IG51bGwgPSBudWxsO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDxSZWNvcmRMaXN0ZW5lcj4oKTtcblxuZnVuY3Rpb24gY2xvbmVSZWNvcmQocmVjOiBTYXZlUmVjb3JkKTogU2F2ZVJlY29yZCB7XG4gIHJldHVybiB7XG4gICAgYmVnaW5uZXI6IHsgLi4ucmVjLmJlZ2lubmVyIH0sXG4gICAgaW50ZXJtZWRpYXRlOiB7IC4uLnJlYy5pbnRlcm1lZGlhdGUgfSxcbiAgICBhZHZhbmNlZDogeyAuLi5yZWMuYWR2YW5jZWQgfSxcbiAgfTtcbn1cblxuZnVuY3Rpb24gc2FuaXRpemVDb3VudCh2YWx1ZTogdW5rbm93bik6IG51bWJlciB7XG4gIHJldHVybiB0eXBlb2YgdmFsdWUgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZSh2YWx1ZSlcbiAgICA/IE1hdGgubWF4KDAsIE1hdGguZmxvb3IodmFsdWUpKVxuICAgIDogMDtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIHJvdW5kVGltZVNlYyh2YWx1ZTogbnVtYmVyKTogbnVtYmVyIHtcbiAgaWYgKCFOdW1iZXIuaXNGaW5pdGUodmFsdWUpIHx8IHZhbHVlIDw9IDApIHJldHVybiAwLjAxO1xuICByZXR1cm4gTWF0aC5tYXgoMC4wMSwgTWF0aC5yb3VuZCh2YWx1ZSAqIDEwMCkgLyAxMDApO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gcmVzb2x2ZUJlc3RUaW1lKGJlc3RUb3RhbFNlYzogbnVtYmVyIHwgbnVsbCB8IHVuZGVmaW5lZCk6IG51bWJlciB7XG4gIGlmICh0eXBlb2YgYmVzdFRvdGFsU2VjICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzRmluaXRlKGJlc3RUb3RhbFNlYykgfHwgYmVzdFRvdGFsU2VjIDw9IDApIHtcbiAgICByZXR1cm4gREVGQVVMVF9CRVNUX1RJTUVfU0VDO1xuICB9XG4gIHJldHVybiByb3VuZFRpbWVTZWMoYmVzdFRvdGFsU2VjKTtcbn1cblxuZnVuY3Rpb24gc2FuaXRpemVCZXN0VGltZSh2YWx1ZTogdW5rbm93bik6IG51bWJlciB8IG51bGwge1xuICBpZiAodHlwZW9mIHZhbHVlICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzRmluaXRlKHZhbHVlKSB8fCB2YWx1ZSA8PSAwKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgcmV0dXJuIHJvdW5kVGltZVNlYyh2YWx1ZSk7XG59XG5cbmZ1bmN0aW9uIHBpY2tCZXN0VGltZShhOiBudW1iZXIgfCBudWxsLCBiOiBudW1iZXIgfCBudWxsKTogbnVtYmVyIHwgbnVsbCB7XG4gIGlmIChhID09PSBudWxsKSByZXR1cm4gYjtcbiAgaWYgKGIgPT09IG51bGwpIHJldHVybiBhO1xuICByZXR1cm4gTWF0aC5taW4oYSwgYik7XG59XG5cbmZ1bmN0aW9uIG5vdGlmeUxpc3RlbmVycygpOiB2b2lkIHtcbiAgY29uc3Qgc25hcHNob3QgPSBjbG9uZVJlY29yZChjYWNoZWRSZWNvcmQpO1xuICBmb3IgKGNvbnN0IGxpc3RlbmVyIG9mIGxpc3RlbmVycykge1xuICAgIHRyeSB7XG4gICAgICBsaXN0ZW5lcihzbmFwc2hvdCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBOZXZlciBsZXQgYSBVSSBzdWJzY3JpYmVyIGVycm9yIGJyZWFrIHN0b3JhZ2UgdXBkYXRlc1xuICAgIH1cbiAgfVxufVxuXG4vKipcbiAqIE1lcmdlcyBpbmNvbWluZyBzdG9yYWdlIHBheWxvYWQgaW50byBjYWNoZWRSZWNvcmQuXG4gKiBMZWdhY3kgZmxhdCByZWNvcmRzICh7IGJlc3RUb3RhbFNlYywgcGxheUNvdW50IH0pIGFyZSBhdXRvbWF0aWNhbGx5IGNhcnJpZWQgb3ZlclxuICogaW50byBgYmVnaW5uZXJgIHdoaWxlIGtlZXBpbmcgYGludGVybWVkaWF0ZWAgYW5kIGBhZHZhbmNlZGAgY29tcGxldGVseSBzZXBhcmF0ZS5cbiAqL1xuZnVuY3Rpb24gbWVyZ2VSZWNvcmRCZXN0KGluY29taW5nOiBMZWdhY3lPckN1cnJlbnRSYXcgfCBudWxsIHwgdW5kZWZpbmVkKTogYm9vbGVhbiB7XG4gIGlmICghaW5jb21pbmcgfHwgdHlwZW9mIGluY29taW5nICE9PSAnb2JqZWN0JykgcmV0dXJuIGZhbHNlO1xuXG4gIGNvbnN0IG5leHQgPSBjbG9uZVJlY29yZChjYWNoZWRSZWNvcmQpO1xuICBsZXQgY2hhbmdlZCA9IGZhbHNlO1xuXG4gIC8vIENhcnJ5IG92ZXIgbGVnYWN5IHRvcC1sZXZlbCByZWNvcmQgaW50byBiZWdpbm5lclxuICBjb25zdCBsZWdhY3lCZXN0ID0gc2FuaXRpemVCZXN0VGltZShpbmNvbWluZy5iZXN0VG90YWxTZWMpO1xuICBjb25zdCBsZWdhY3lQbGF5cyA9IHNhbml0aXplQ291bnQoaW5jb21pbmcucGxheUNvdW50KTtcbiAgaWYgKGxlZ2FjeUJlc3QgIT09IG51bGwgfHwgbGVnYWN5UGxheXMgPiAwKSB7XG4gICAgY29uc3QgbWVyZ2VkQmVnQmVzdCA9IHBpY2tCZXN0VGltZShuZXh0LmJlZ2lubmVyLmJlc3RUb3RhbFNlYywgbGVnYWN5QmVzdCk7XG4gICAgY29uc3QgbWVyZ2VkQmVnUGxheXMgPSBNYXRoLm1heChuZXh0LmJlZ2lubmVyLnBsYXlDb3VudCwgbGVnYWN5UGxheXMpO1xuICAgIGlmIChcbiAgICAgIG1lcmdlZEJlZ0Jlc3QgIT09IG5leHQuYmVnaW5uZXIuYmVzdFRvdGFsU2VjIHx8XG4gICAgICBtZXJnZWRCZWdQbGF5cyAhPT0gbmV4dC5iZWdpbm5lci5wbGF5Q291bnRcbiAgICApIHtcbiAgICAgIG5leHQuYmVnaW5uZXIgPSB7IGJlc3RUb3RhbFNlYzogbWVyZ2VkQmVnQmVzdCwgcGxheUNvdW50OiBtZXJnZWRCZWdQbGF5cyB9O1xuICAgICAgY2hhbmdlZCA9IHRydWU7XG4gICAgfVxuICB9XG5cbiAgZm9yIChjb25zdCBkaWZmIG9mIERJRkZJQ1VMVElFUykge1xuICAgIGNvbnN0IHN1YiA9IGluY29taW5nW2RpZmZdO1xuICAgIGlmICghc3ViIHx8IHR5cGVvZiBzdWIgIT09ICdvYmplY3QnKSBjb250aW51ZTtcbiAgICBjb25zdCBtZXJnZWRCZXN0ID0gcGlja0Jlc3RUaW1lKG5leHRbZGlmZl0uYmVzdFRvdGFsU2VjLCBzYW5pdGl6ZUJlc3RUaW1lKHN1Yi5iZXN0VG90YWxTZWMpKTtcbiAgICBjb25zdCBtZXJnZWRQbGF5cyA9IE1hdGgubWF4KG5leHRbZGlmZl0ucGxheUNvdW50LCBzYW5pdGl6ZUNvdW50KHN1Yi5wbGF5Q291bnQpKTtcbiAgICBpZiAoXG4gICAgICBtZXJnZWRCZXN0ICE9PSBuZXh0W2RpZmZdLmJlc3RUb3RhbFNlYyB8fFxuICAgICAgbWVyZ2VkUGxheXMgIT09IG5leHRbZGlmZl0ucGxheUNvdW50XG4gICAgKSB7XG4gICAgICBuZXh0W2RpZmZdID0geyBiZXN0VG90YWxTZWM6IG1lcmdlZEJlc3QsIHBsYXlDb3VudDogbWVyZ2VkUGxheXMgfTtcbiAgICAgIGNoYW5nZWQgPSB0cnVlO1xuICAgIH1cbiAgfVxuXG4gIGlmICghY2hhbmdlZCkgcmV0dXJuIGZhbHNlO1xuICBjYWNoZWRSZWNvcmQgPSBuZXh0O1xuICByZXR1cm4gdHJ1ZTtcbn1cblxuZnVuY3Rpb24gd2l0aFRpbWVvdXQ8VD4ocHJvbWlzZTogUHJvbWlzZTxUPiwgbXM6IG51bWJlcik6IFByb21pc2U8VD4ge1xuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ1N0b3JhZ2Ugb3BlcmF0aW9uIHRpbWVkIG91dCcpKTtcbiAgICB9LCBtcyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUocHJvbWlzZSkudGhlbihcbiAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIChlcnIpID0+IHtcbiAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgIH1cbiAgICAgIH0sXG4gICAgKTtcbiAgfSk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRDYWNoZWRSZWNvcmQoKTogU2F2ZVJlY29yZCB7XG4gIHJldHVybiBjbG9uZVJlY29yZChjYWNoZWRSZWNvcmQpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QmVzdFRpbWVGb3IoZGlmZmljdWx0eTogRGlmZmljdWx0eSk6IG51bWJlciB7XG4gIHJldHVybiByZXNvbHZlQmVzdFRpbWUoY2FjaGVkUmVjb3JkW2RpZmZpY3VsdHldLmJlc3RUb3RhbFNlYyk7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRCZXN0TWFwKCk6IFJlY29yZDxEaWZmaWN1bHR5LCBudW1iZXI+IHtcbiAgcmV0dXJuIHtcbiAgICBiZWdpbm5lcjogcmVzb2x2ZUJlc3RUaW1lKGNhY2hlZFJlY29yZC5iZWdpbm5lci5iZXN0VG90YWxTZWMpLFxuICAgIGludGVybWVkaWF0ZTogcmVzb2x2ZUJlc3RUaW1lKGNhY2hlZFJlY29yZC5pbnRlcm1lZGlhdGUuYmVzdFRvdGFsU2VjKSxcbiAgICBhZHZhbmNlZDogcmVzb2x2ZUJlc3RUaW1lKGNhY2hlZFJlY29yZC5hZHZhbmNlZC5iZXN0VG90YWxTZWMpLFxuICB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gb25SZWNvcmRVcGRhdGVkKGxpc3RlbmVyOiBSZWNvcmRMaXN0ZW5lcik6ICgpID0+IHZvaWQge1xuICBsaXN0ZW5lcnMuYWRkKGxpc3RlbmVyKTtcbiAgcmV0dXJuICgpID0+IHtcbiAgICBsaXN0ZW5lcnMuZGVsZXRlKGxpc3RlbmVyKTtcbiAgfTtcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGh5ZHJhdGVSZWNvcmQoKTogUHJvbWlzZTxTYXZlUmVjb3JkPiB7XG4gIGlmIChoeWRyYXRlSW5GbGlnaHQpIHJldHVybiBoeWRyYXRlSW5GbGlnaHQ7XG5cbiAgY29uc3QgdGFzayA9IChhc3luYyAoKTogUHJvbWlzZTxTYXZlUmVjb3JkPiA9PiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHJhdyA9IGF3YWl0IHdpdGhUaW1lb3V0KFxuICAgICAgICBsb2FkU3RhdGU8TGVnYWN5T3JDdXJyZW50UmF3PihTVE9SQUdFX0tFWSwgY3JlYXRlRGVmYXVsdFJlY29yZCgpKSxcbiAgICAgICAgU1RPUkFHRV9USU1FT1VUX01TLFxuICAgICAgKTtcbiAgICAgIGlmIChtZXJnZVJlY29yZEJlc3QocmF3KSkge1xuICAgICAgICBub3RpZnlMaXN0ZW5lcnMoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFByZXNlcnZlIGV4aXN0aW5nIGNhY2hlZFJlY29yZCBvbiBzdG9yYWdlIGVycm9yLCByZWplY3Rpb24sIG9yIHRpbWVvdXRcbiAgICB9XG4gICAgcmV0dXJuIGNsb25lUmVjb3JkKGNhY2hlZFJlY29yZCk7XG4gIH0pKCk7XG5cbiAgaHlkcmF0ZUluRmxpZ2h0ID0gdGFzaztcbiAgdm9pZCB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgIGlmIChoeWRyYXRlSW5GbGlnaHQgPT09IHRhc2spIHtcbiAgICAgIGh5ZHJhdGVJbkZsaWdodCA9IG51bGw7XG4gICAgfVxuICB9KTtcbiAgcmV0dXJuIHRhc2s7XG59XG5cbi8qKiBGaXJlLWFuZC1mb3JnZXQgYmFja2dyb3VuZCBoeWRyYXRpb24gdGhhdCBuZXZlciBibG9ja3Mgc2NlbmUgdHJhbnNpdGlvbnMuICovXG5leHBvcnQgZnVuY3Rpb24gc3RhcnRCYWNrZ3JvdW5kSHlkcmF0aW9uKCk6IHZvaWQge1xuICB2b2lkIGh5ZHJhdGVSZWNvcmQoKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xufVxuXG4vKipcbiAqIFVwZGF0ZXMgY2FjaGVkIHJlY29yZHMgc3luY2hyb25vdXNseSBmb3IgdGhlIGdpdmVuIGRpZmZpY3VsdHkgKHByZXNlcnZpbmcgc2hvcnRlc3QgdG90YWwgdGltZSlcbiAqIGFuZCBwZXJzaXN0cyB0byBzdG9yYWdlIGluIHRoZSBiYWNrZ3JvdW5kIHdpdGhvdXQgZXZlciBibG9ja2luZyBSZXN1bHRTY2VuZSBvciBnYW1lcGxheS5cbiAqIFVucmVjb3JkZWQgZGlmZmljdWx0aWVzIGNvbXBhcmUgYWdhaW5zdCBERUZBVUxUX0JFU1RfVElNRV9TRUMgKDk5LjAwcykgd2l0aG91dCBvdmVyd3JpdGluZ1xuICogYW55IHByZXZpb3VzbHkgc2F2ZWQgcmVhbCByZWNvcmQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjb21taXRSdW5SZWNvcmQoXG4gIGRpZmZpY3VsdHk6IERpZmZpY3VsdHksXG4gIHRvdGFsVGltZVNlYzogbnVtYmVyLFxuKTogeyByZWNvcmQ6IFNhdmVSZWNvcmQ7IGRpZmZSZWNvcmQ6IERpZmZpY3VsdHlSZWNvcmQ7IGlzTmV3QmVzdDogYm9vbGVhbiB9IHtcbiAgY29uc3Qgc2FmZVRpbWUgPSByb3VuZFRpbWVTZWModG90YWxUaW1lU2VjKTtcbiAgY29uc3QgcHJldkRpZmYgPSBjYWNoZWRSZWNvcmRbZGlmZmljdWx0eV07XG4gIGNvbnN0IGN1cnJlbnRCZXN0ID0gcmVzb2x2ZUJlc3RUaW1lKHByZXZEaWZmLmJlc3RUb3RhbFNlYyk7XG4gIGNvbnN0IGlzTmV3QmVzdCA9IHNhZmVUaW1lIDwgY3VycmVudEJlc3Q7XG4gIGNvbnN0IG5leHREaWZmOiBEaWZmaWN1bHR5UmVjb3JkID0ge1xuICAgIGJlc3RUb3RhbFNlYzogaXNOZXdCZXN0ID8gc2FmZVRpbWUgOiBwcmV2RGlmZi5iZXN0VG90YWxTZWMsXG4gICAgcGxheUNvdW50OiBwcmV2RGlmZi5wbGF5Q291bnQgKyAxLFxuICB9O1xuICBjb25zdCBuZXh0ID0gY2xvbmVSZWNvcmQoY2FjaGVkUmVjb3JkKTtcbiAgbmV4dFtkaWZmaWN1bHR5XSA9IG5leHREaWZmO1xuICBjYWNoZWRSZWNvcmQgPSBuZXh0O1xuICBub3RpZnlMaXN0ZW5lcnMoKTtcblxuICAvLyBQZXJzaXN0IGFzeW5jaHJvbm91c2x5IGluIGJhY2tncm91bmQ7IGVycm9ycy90aW1lb3V0cyBhcmUgaWdub3JlZCBzYWZlbHkuXG4gIHZvaWQgd2l0aFRpbWVvdXQoc2F2ZVN0YXRlKFNUT1JBR0VfS0VZLCBuZXh0KSwgU1RPUkFHRV9USU1FT1VUX01TKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuXG4gIHJldHVybiB7XG4gICAgcmVjb3JkOiBjbG9uZVJlY29yZChuZXh0KSxcbiAgICBkaWZmUmVjb3JkOiB7IC4uLm5leHREaWZmIH0sXG4gICAgaXNOZXdCZXN0LFxuICB9O1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGlkb2xBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IGdlbmVyYXRlUm91bmROb3RlcyB9IGZyb20gJy4uL2NoYXJ0JztcbmltcG9ydCB7IGdldEJlc3RNYXAsIGdldEJlc3RUaW1lRm9yLCByb3VuZFRpbWVTZWMgfSBmcm9tICcuLi9zdG9yYWdlJztcbmltcG9ydCB7XG4gIEFEVkFOQ0VEX0ZMSUNLX0NPVU5UU19QRVJfTEFORSxcbiAgRElGRklDVUxUSUVTLFxuICBESUZGSUNVTFRZX0lORk8sXG4gIEZPTlRfRElTUExBWSxcbiAgRk9OVF9KUCxcbiAgSU5URVJNRURJQVRFX1BBSVJfQ09VTlRTLFxuICBOT1RFU19QRVJfUk9VTkQsXG4gIFBBSVJfU0lNVUxUQU5FT1VTX1dJTkRPV19NUyxcbiAgUk9VTkRfRkxJQ0tfQ09VTlRTLFxuICBTVEFHRV9ILFxuICBTVEFHRV9XLFxuICBUT1RBTF9ST1VORFMsXG4gIHR5cGUgRGlmZmljdWx0eSxcbiAgdHlwZSBHYW1lUGhhc2UsXG4gIHR5cGUgTm90ZVR5cGUsXG4gIHR5cGUgUm91bmROb3RlLFxuICB0eXBlIFJ1blN0YXRzLFxufSBmcm9tICcuLi90eXBlcyc7XG5cbmludGVyZmFjZSBQb2ludGVyVHJhY2sge1xuICBwb2ludGVySWQ6IG51bWJlcjtcbiAgc3RhcnRYOiBudW1iZXI7XG4gIHN0YXJ0WTogbnVtYmVyO1xuICBjb25zdW1lZDogYm9vbGVhbjtcbiAgdGFyZ2V0Tm90ZUlkOiBudW1iZXIgfCBudWxsO1xuICB0YXJnZXRMYW5lOiAnbGVmdCcgfCAncmlnaHQnIHwgbnVsbDtcbn1cblxuaW50ZXJmYWNlIFBhaXJQZW5kaW5nU3RhdGUge1xuICBudW1iZXJJbkdyb3VwOiBudW1iZXI7XG4gIGZpcnN0Tm90ZUlkOiBudW1iZXI7XG4gIGZpcnN0UG9pbnRlcklkOiBudW1iZXI7XG4gIGVsYXBzZWRNczogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgTm90ZVZpc3VhbCB7XG4gIGNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgZ2xvd0dmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBib2R5R2Z4OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIGNlbnRlclRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBiYWRnZUNvbnRhaW5lcjogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgbm90ZUlkOiBudW1iZXI7XG4gIGJhc2VYOiBudW1iZXI7XG4gIGJhc2VZOiBudW1iZXI7XG4gIHJhZGl1czogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgUGVubGlnaHRJdGVtIHtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGJhc2VTY2FsZTogbnVtYmVyO1xuICBwaGFzZU9mZnNldDogbnVtYmVyO1xufVxuXG5jb25zdCBGTElDS19NT1ZFX1RIUkVTSE9MRCA9IDE0OyAgICAgICAgIC8vIFNob3J0IGZsaWNrIE9LIGR1cmluZyBkcmFnXG5jb25zdCBGTElDS19SRUxFQVNFX1RIUkVTSE9MRCA9IDEyOyAgICAgIC8vIFNob3J0IGZsaWNrIE9LIG9uIHJlbGVhc2VcbmNvbnN0IENPVU5URE9XTl9TVEVQX1NFQyA9IDAuNTU7ICAgICAgICAgLy8gQ3Jpc3AgMyAtPiAyIC0+IDEgLT4gR08hXG5jb25zdCBST1VORF9DTEVBUl9IT0xEX1NFQyA9IDEuMzU7ICAgICAgIC8vIFNob3J0IHJlYWN0aW9uIGRpc3BsYXkgYmVmb3JlIG5leHQgY291bnRkb3duXG5cbmNvbnN0IFJBSU5CT1dfQ09MT1JTID0gW1xuICAweGZmNGQ4OCxcbiAgMHhmZjlmMzMsXG4gIDB4ZmZlODRkLFxuICAweDRkZmY5OSxcbiAgMHgzOGQ5ZmYsXG4gIDB4YjI2NmZmLFxuXTtcblxuY29uc3QgQVJST1dfU1lNQk9MOiBSZWNvcmQ8Tm90ZVR5cGUsIHN0cmluZz4gPSB7XG4gIHRhcDogJ1x1MjVDRicsXG4gIHVwOiAnXHUyMTkxJyxcbiAgZG93bjogJ1x1MjE5MycsXG4gIGxlZnQ6ICdcdTIxOTAnLFxuICByaWdodDogJ1x1MjE5MicsXG59O1xuXG5jb25zdCBWSUVXRVJfTkFNRVMgPSBbXG4gICdcdTMwODJcdTMwODJcdTYzQThcdTMwNTcnLFxuICAnXHUzMEQ0XHUzMEYzXHUzMEFGXHUzMERBXHUzMEYzXHUzMEU5JyxcbiAgJ1x1MzA1NVx1MzA0Rlx1MzA4OVx1N0Q0NCcsXG4gICdcdTY2MUZcdTMwNEZcdTMwNUFcdTMwRDVcdTMwQTFcdTMwRjMnLFxuICAnXHU2NzAwXHU1MjREXHU1MjE3XHUzMEVBXHUzMEI5XHUzMENBXHUzMEZDJyxcbiAgJ1x1OTE0RFx1NEZFMVx1NUY4NVx1NkE1Rlx1NTJFMicsXG4gICdcdTY4NDNcdTMwNjFcdTMwODNcdTMwOTNcdTc5NUVcdTYzQThcdTMwNTcnLFxuXTtcblxuY29uc3QgU1RBUlRfQ09NTUVOVFMgPSBbXG4gICdcdTMwNkZcdTMwNThcdTMwN0VcdTMwNjNcdTMwNUZcdTMwRkNcdUZGMDEnLFxuICAnXHU2ODQzXHUzMDYxXHUzMDgzXHUzMDkzXHUzMDRCXHUzMDhGXHUzMDQ0XHUzMDQ0XHVGRjAxJyxcbiAgJ1x1NUY4NVx1NkE1Rlx1MzA1N1x1MzA2Nlx1MzA3RVx1MzA1N1x1MzA1Rlx1MjYwNicsXG4gICdcdTMwQkZcdTMwQTRcdTMwRTBcdTMwQTJcdTMwQkZcdTMwQzNcdTMwQUZcdTMwNENcdTMwOTNcdTMwNzBcdTMwOENcdUZGMDEnLFxuICAnXHUzMEVBXHUzMEEyXHUzMEFGXHUzMEI3XHUzMEU3XHUzMEYzXHU2OTdEXHUzMDU3XHUzMDdGXHUyNjZBJyxcbl07XG5cbmNvbnN0IEhJVF9DT01NRU5UUyA9IFtcbiAgJ1x1MzA2Rlx1MzA4NFx1MzA0NFx1RkYwMVx1RkYwMScsXG4gICdcdTMwQ0FcdTMwQTRcdTMwQjlcdTUzQ0RcdTVGRENcdTI2MDYnLFxuICAnXHUzMDQ0XHUzMDQ0XHUzMDZEXHUzMEZDXHVGRjAxJyxcbiAgJ1x1MzA0Qlx1MzA4Rlx1MzA0NFx1MzA0NFx1MzAxQ1x1RkYwMScsXG4gICdcdTMwNDZcdTMwN0VcdTMwNjNcdUZGMDEnLFxuICAnXHUzMEM2XHUzMEYzXHUzMEREXHU2NzAwXHU5QUQ4XHUyNjZBJyxcbiAgJ1x1MzA0QVx1MzA0QVx1MzA0QVx1RkYwMScsXG4gICdcdTc5NUVcdTMwRDdcdTMwRUNcdTMwQTRcdUZGMDEnLFxuXTtcblxuY29uc3QgRkxJQ0tfQ09NTUVOVFMgPSBbXG4gICdcdTMwQ0FcdTMwQTRcdTMwQjlcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdTI2MDYnLFxuICAnXHU4M0VGXHU5RTk3XHUzMDZBXHU3N0UyXHU1MzcwXHUzMDU1XHUzMDcwXHUzMDREXHVGRjAxJyxcbiAgJ1x1MzBBRFx1MzBFQ1x1MzBBRFx1MzBFQ1x1RkYwMVx1RkYwMScsXG4gICdcdTMwNEFcdTg5OEJcdTRFOEJcdTMwMUNcdTI2NkEnLFxuXTtcblxuY29uc3QgUEFJUl9DT01NRU5UUyA9IFtcbiAgJ1x1NTQwQ1x1NjY0Mlx1NjJCQ1x1MzA1N1x1MzBBRFx1MzBFQ1x1MzBBNFx1RkYwMVx1RkYwMScsXG4gICdcdTg2NzlcdTMwREFcdTMwQTJcdTVCOENcdTc0QTdcdTI2MDYnLFxuICAnMlx1NjcyQ1x1NjMwN1x1MzA1NVx1MzA3MFx1MzA0RFx1Nzk1RVx1RkYwMScsXG4gICdcdTMwQjdcdTMwRjNcdTMwQUZcdTMwRURcdTY3MDBcdTlBRDhcdTMwMUNcdTI2NkEnLFxuXTtcblxuY29uc3QgQ0xFQVJfQ09NTUVOVFMgPSBbXG4gICc4ODg4ODg4OCcsXG4gICdcdTMwNkZcdTMwODRcdTMwNjN3d3cnLFxuICAnXHU2NzAwXHU5QUQ4XHUzMEVBXHUzMEEyXHUzMEFGXHUzMEI3XHUzMEU3XHUzMEYzXHVGRjAxJyxcbiAgJ1x1Njg0M1x1MzA2MVx1MzA4M1x1MzA5M1x1NTkyOVx1NjI0RFx1RkYwMScsXG4gICdcdTc5NUVcdTU2REVcdTMwNERcdTMwNUZcdTMwRkNcdUZGMDFcdUZGMDEnLFxuICAnXHU1QzBBXHUzMDQ0XHUyMDI2XHVGRjAxJyxcbl07XG5cbmV4cG9ydCBjbGFzcyBMaXZlU2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIGRpZmZpY3VsdHk6IERpZmZpY3VsdHkgPSAnYmVnaW5uZXInO1xuICBwcml2YXRlIHBoYXNlOiBHYW1lUGhhc2UgPSAnY291bnRkb3duJztcbiAgcHJpdmF0ZSByb3VuZEluZGV4ID0gMDsgLy8gMCwgMSwgMlxuICBwcml2YXRlIHJvdW5kTm90ZXM6IFJvdW5kTm90ZVtdID0gW107XG5cbiAgLy8gUHJvZ3Jlc3Npb24gcG9pbnRlcnNcbiAgcHJpdmF0ZSBuZXh0TnVtYmVyID0gMTsgICAgICAgLy8gMS4uOCAoOSA9IGRvbmUpIGZvciBiZWdpbm5lciAmIGludGVybWVkaWF0ZVxuICBwcml2YXRlIGxlZnROZXh0TnVtYmVyID0gMTsgICAvLyAxLi44ICg5ID0gZG9uZSkgZm9yIGFkdmFuY2VkIGxlZnQgbGFuZVxuICBwcml2YXRlIHJpZ2h0TmV4dE51bWJlciA9IDE7ICAvLyAxLi44ICg5ID0gZG9uZSkgZm9yIGFkdmFuY2VkIHJpZ2h0IGxhbmVcbiAgcHJpdmF0ZSBwYWlyUGVuZGluZzogUGFpclBlbmRpbmdTdGF0ZSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHBhaXJGYWlsQ291bnQgPSAwO1xuXG4gIHByaXZhdGUgbGFwVGltZXM6IG51bWJlcltdID0gW107XG4gIHByaXZhdGUgbWlzdGFrZUNvdW50ID0gMDtcbiAgcHJpdmF0ZSB0b3RhbENsZWFyZWROb3RlcyA9IDA7XG5cbiAgLy8gQ2xvY2tzXG4gIHByaXZhdGUgcm91bmRUaW1lU2VjID0gMDsgLy8gUHVyZSBwbGF5IHRpbWUgZm9yIGN1cnJlbnQgcm91bmQgKHN0YXJ0cyBhdCBHTyEsIHN0b3BzIG9uIGNvbXBsZXRpb24pXG4gIHByaXZhdGUgcGhhc2VUaW1lciA9IDA7XG4gIHByaXZhdGUgZWxhcHNlZCA9IDA7XG4gIHByaXZhdGUgY291bnRkb3duU3RlcCA9IDM7XG4gIHByaXZhdGUgY29tbWVudEF1dG9UaW1lciA9IDA7XG4gIHByaXZhdGUgdmlld2VyQ291bnQgPSAxMjQwO1xuXG4gIC8vIFZpc3VhbHNcbiAgcHJpdmF0ZSBtb21vITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIG1vbW9IYWxvITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGNvbnN0ZWxsYXRpb25HZnghOiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHByaXZhdGUgbGFuZUd1aWRlR2Z4ITogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBwcml2YXRlIGxhbmVMYWJlbHM6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0W10gPSBbXTtcbiAgcHJpdmF0ZSBub3RlVmlzdWFscyA9IG5ldyBNYXA8bnVtYmVyLCBOb3RlVmlzdWFsPigpO1xuICBwcml2YXRlIHBlbmxpZ2h0czogUGVubGlnaHRJdGVtW10gPSBbXTtcblxuICAvLyBMaXZlc3RyZWFtIEhVRCBlbGVtZW50c1xuICBwcml2YXRlIGxpdmVEb3QhOiBQaGFzZXIuR2FtZU9iamVjdHMuQXJjO1xuICBwcml2YXRlIHZpZXdlckNvdW50VGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHJvdW5kVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHRpbWVyVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGxhcFRleHRzOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dFtdID0gW107XG4gIHByaXZhdGUgbXV0ZUJ0blRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcblxuICAvLyBNb21vIHNwZWVjaCByZWFjdGlvbiBzdHJpcCAodG9wLCBjbGVhciBvZiBwbGF5ZmllbGQpXG4gIHByaXZhdGUgbW9tb1NwZWVjaFRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBtb21vU3BlZWNoQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcblxuICAvLyBWaWV3ZXIgY29tbWVudHMgc3RyaXAgKGJvdHRvbSwgY2xlYXIgb2YgcGxheWZpZWxkKVxuICBwcml2YXRlIGNvbW1lbnRMaW5lczogc3RyaW5nW10gPSBbXTtcbiAgcHJpdmF0ZSBjb21tZW50VGV4dE9ianM6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0W10gPSBbXTtcblxuICAvLyBDZW50ZXIgYmFubmVyIChDb3VudGRvd24gLyBHTyEgLyBSb3VuZCBDbGVhciBMYXApXG4gIHByaXZhdGUgY2VudGVyQmFubmVyITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgY2VudGVyU3ViQmFubmVyITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG5cbiAgLy8gTXVsdGktdG91Y2ggcG9pbnRlciB0cmFja2luZyBieSBwb2ludGVySWRcbiAgcHJpdmF0ZSBwb2ludGVycyA9IG5ldyBNYXA8bnVtYmVyLCBQb2ludGVyVHJhY2s+KCk7XG4gIHByaXZhdGUgZmluaXNoZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsYXN0VG91Y2hBdCA9IDA7XG4gIHByaXZhdGUgbGFzdE11dGVUb2dnbGVBdCA9IDA7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ0xpdmVTY2VuZScpO1xuICB9XG5cbiAgaW5pdChkYXRhPzogeyBkaWZmaWN1bHR5PzogRGlmZmljdWx0eSB9KTogdm9pZCB7XG4gICAgdGhpcy5kaWZmaWN1bHR5ID1cbiAgICAgIGRhdGE/LmRpZmZpY3VsdHkgJiYgRElGRklDVUxUSUVTLmluY2x1ZGVzKGRhdGEuZGlmZmljdWx0eSlcbiAgICAgICAgPyBkYXRhLmRpZmZpY3VsdHlcbiAgICAgICAgOiAnYmVnaW5uZXInO1xuICAgIHRoaXMucGhhc2UgPSAnY291bnRkb3duJztcbiAgICB0aGlzLnJvdW5kSW5kZXggPSAwO1xuICAgIHRoaXMucm91bmROb3RlcyA9IFtdO1xuICAgIHRoaXMubmV4dE51bWJlciA9IDE7XG4gICAgdGhpcy5sZWZ0TmV4dE51bWJlciA9IDE7XG4gICAgdGhpcy5yaWdodE5leHROdW1iZXIgPSAxO1xuICAgIHRoaXMucGFpclBlbmRpbmcgPSBudWxsO1xuICAgIHRoaXMucGFpckZhaWxDb3VudCA9IDA7XG4gICAgdGhpcy5sYXBUaW1lcyA9IFtdO1xuICAgIHRoaXMubWlzdGFrZUNvdW50ID0gMDtcbiAgICB0aGlzLnRvdGFsQ2xlYXJlZE5vdGVzID0gMDtcblxuICAgIHRoaXMucm91bmRUaW1lU2VjID0gMDtcbiAgICB0aGlzLnBoYXNlVGltZXIgPSAwO1xuICAgIHRoaXMuZWxhcHNlZCA9IDA7XG4gICAgdGhpcy5jb3VudGRvd25TdGVwID0gMztcbiAgICB0aGlzLmNvbW1lbnRBdXRvVGltZXIgPSAwO1xuICAgIHRoaXMudmlld2VyQ291bnQgPSAxMjQwICsgTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogODApO1xuXG4gICAgdGhpcy5ub3RlVmlzdWFscy5jbGVhcigpO1xuICAgIHRoaXMucGVubGlnaHRzID0gW107XG4gICAgdGhpcy5sYXBUZXh0cyA9IFtdO1xuICAgIHRoaXMubGFuZUxhYmVscyA9IFtdO1xuICAgIHRoaXMuY29tbWVudExpbmVzID0gW107XG4gICAgdGhpcy5jb21tZW50VGV4dE9ianMgPSBbXTtcbiAgICB0aGlzLnBvaW50ZXJzLmNsZWFyKCk7XG4gICAgdGhpcy5maW5pc2hlZCA9IGZhbHNlO1xuICAgIHRoaXMubGFzdFRvdWNoQXQgPSAwO1xuICAgIHRoaXMubGFzdE11dGVUb2dnbGVBdCA9IDA7XG4gIH1cblxuICBwcml2YXRlIGdldE5vdGVSYWRpdXMoKTogbnVtYmVyIHtcbiAgICBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnYWR2YW5jZWQnKSByZXR1cm4gMzI7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2ludGVybWVkaWF0ZScpIHJldHVybiAzODtcbiAgICByZXR1cm4gNDI7XG4gIH1cblxuICBwcml2YXRlIGdldFRhcEhpdFJhZGl1cygpOiBudW1iZXIge1xuICAgIHJldHVybiB0aGlzLmdldE5vdGVSYWRpdXMoKSArIDIyO1xuICB9XG5cbiAgcHJpdmF0ZSBpc1N5bnRoZXRpY01vdXNlKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKTogYm9vbGVhbiB7XG4gICAgY29uc3QgcG9pbnRlclR5cGUgPSAocC5ldmVudCBhcyBQb2ludGVyRXZlbnQgfCB1bmRlZmluZWQpPy5wb2ludGVyVHlwZTtcbiAgICBjb25zdCBpc1RvdWNoID0gQm9vbGVhbihwLndhc1RvdWNoIHx8IHBvaW50ZXJUeXBlID09PSAndG91Y2gnKTtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAoaXNUb3VjaCkge1xuICAgICAgdGhpcy5sYXN0VG91Y2hBdCA9IG5vdztcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMubGFzdFRvdWNoQXQgPiAwICYmIG5vdyAtIHRoaXMubGFzdFRvdWNoQXQgPCA0NTA7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3QgY3VycmVudFBvaW50ZXJzID0gdGhpcy5pbnB1dC5tYW5hZ2VyPy5wb2ludGVyc1RvdGFsID8/IDI7XG4gICAgaWYgKGN1cnJlbnRQb2ludGVycyA8IDgpIHtcbiAgICAgIHRoaXMuaW5wdXQuYWRkUG9pbnRlcig4IC0gY3VycmVudFBvaW50ZXJzKTtcbiAgICB9XG5cbiAgICAvLyAxLiBCYWNrZ3JvdW5kIHN0YWdlIChleGlzdGluZylcbiAgICBjb25zdCBiZyA9IHRoaXMuYWRkLmltYWdlKFNUQUdFX1cgLyAyLCBTVEFHRV9IIC8gMiwgJ3N0YWdlX2JnJyk7XG4gICAgY29uc3QgYmdTY2FsZSA9IE1hdGgubWF4KFNUQUdFX1cgLyBiZy53aWR0aCwgU1RBR0VfSCAvIGJnLmhlaWdodCk7XG4gICAgYmcuc2V0U2NhbGUoYmdTY2FsZSkuc2V0RGVwdGgoMCk7XG5cbiAgICAvLyBTdWJ0bGUgZGFyayB2ZWlsIHNvIGJyaWdodCBudW1iZXJlZCBub3RlcyAmIHN0YXJyeSBsaW5lcyBwb3AgY2xlYW5seVxuICAgIHRoaXMuYWRkLnJlY3RhbmdsZShTVEFHRV9XIC8gMiwgU1RBR0VfSCAvIDIsIFNUQUdFX1csIFNUQUdFX0gsIDB4MTIwNTI0LCAwLjMpLnNldERlcHRoKDEpO1xuXG4gICAgLy8gMi4gTW9tbyBvbiBzdGFnZSAoZXhpc3Rpbmcgc3ByaXRlczogbW9tb19zaW5nIC8gbW9tb19zbWlsZSAvIG1vbW9fa2lzcylcbiAgICB0aGlzLm1vbW9IYWxvID0gdGhpcy5hZGRcbiAgICAgIC5pbWFnZShTVEFHRV9XIC8gMiwgNTE1LCAnZ2xvd19wdCcpXG4gICAgICAuc2V0U2NhbGUoNi4yKVxuICAgICAgLnNldFRpbnQoMHhmZjk5ZDYpXG4gICAgICAuc2V0QWxwaGEoMC4yOClcbiAgICAgIC5zZXREZXB0aCg2KTtcblxuICAgIHRoaXMubW9tbyA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoU1RBR0VfVyAvIDIsIDUyOCwgJ21vbW9fc2luZycpXG4gICAgICAuc2V0U2NhbGUoMC41MilcbiAgICAgIC5zZXRBbHBoYSgwLjg0KVxuICAgICAgLnNldERlcHRoKDgpO1xuXG4gICAgLy8gMy4gQXVkaWVuY2UgcGVubGlnaHRzIGFsb25nIGJvdHRvbSBlZGdlIChleGlzdGluZylcbiAgICB0aGlzLmNyZWF0ZVBlbmxpZ2h0cygpO1xuXG4gICAgLy8gNC4gQWR2YW5jZWQgbGFuZSBkaXZpZGVyICsgQ29uc3RlbGxhdGlvbiBndWlkZSBsaW5lcyBsYXllclxuICAgIHRoaXMubGFuZUd1aWRlR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgyNCk7XG4gICAgdGhpcy5zZXR1cEFkdmFuY2VkTGFuZU92ZXJsYXkoKTtcbiAgICB0aGlzLmNvbnN0ZWxsYXRpb25HZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDMwKTtcblxuICAgIC8vIDUuIExpdmVzdHJlYW0gVG9wIEhVRCArIE1vbW8gUmVhY3Rpb24gU3BlZWNoIFN0cmlwICsgQm90dG9tIFZpZXdlciBDb21tZW50c1xuICAgIHRoaXMuY3JlYXRlSHVkKCk7XG4gICAgdGhpcy5jcmVhdGVNb21vUmVhY3Rpb25TdHJpcCgpO1xuICAgIHRoaXMuY3JlYXRlVmlld2VyQ29tbWVudHNTdHJpcCgpO1xuXG4gICAgLy8gNi4gQ2VudGVyIGFubm91bmNlbWVudHMgKDMsIDIsIDEsIEdPISAvIFJvdW5kIENsZWFyIExhcClcbiAgICB0aGlzLmNlbnRlckJhbm5lciA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XIC8gMiwgNDMwLCAnMycsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9ESVNQTEFZLFxuICAgICAgICBmb250U2l6ZTogJzk2cHgnLFxuICAgICAgICBjb2xvcjogJyNmZmU5NmInLFxuICAgICAgICBzdHJva2U6ICcjYjgxNDZiJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAxMixcbiAgICAgICAgc2hhZG93OiB7IG9mZnNldFg6IDAsIG9mZnNldFk6IDYsIGNvbG9yOiAnIzNiMDUyOScsIGJsdXI6IDEyLCBmaWxsOiB0cnVlLCBzdHJva2U6IHRydWUgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgxNjApO1xuXG4gICAgdGhpcy5jZW50ZXJTdWJCYW5uZXIgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfVyAvIDIsIDUxMiwgJycsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcyMHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjBmOCcsXG4gICAgICAgIHN0cm9rZTogJyM1OTA4M2EnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDYsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMTYwKTtcblxuICAgIC8vIDcuIElucHV0IGhhbmRsZXJzIChtdWx0aS10b3VjaCBieSBwb2ludGVySWQgKyBtb3VzZSArIGtleWJvYXJkIGZhbGxiYWNrKVxuICAgIHRoaXMuYmluZElucHV0cygpO1xuXG4gICAgLy8gU2VlZCBpbml0aWFsIGxpdmVzdHJlYW0gY29tbWVudHNcbiAgICB0aGlzLnB1c2hWaWV3ZXJDb21tZW50KFNUQVJUX0NPTU1FTlRTWzBdKTtcbiAgICB0aGlzLnB1c2hWaWV3ZXJDb21tZW50KFNUQVJUX0NPTU1FTlRTWzFdKTtcbiAgICB0aGlzLnB1c2hWaWV3ZXJDb21tZW50KFNUQVJUX0NPTU1FTlRTWzNdKTtcblxuICAgIC8vIEJlZ2luIFJvdW5kIDEgY291bnRkb3duXG4gICAgdGhpcy5iZWdpblJvdW5kQ291bnRkb3duKDApO1xuICB9XG5cbiAgcHJpdmF0ZSBzZXR1cEFkdmFuY2VkTGFuZU92ZXJsYXkoKTogdm9pZCB7XG4gICAgdGhpcy5sYW5lR3VpZGVHZnguY2xlYXIoKTtcbiAgICBpZiAodGhpcy5kaWZmaWN1bHR5ICE9PSAnYWR2YW5jZWQnKSByZXR1cm47XG5cbiAgICAvLyBTdWJ0bGUgdmVydGljYWwgZGl2aWRlciBiZXR3ZWVuIExlZnQgKFBpbmspIGFuZCBSaWdodCAoQ3lhbikgcGxheSB6b25lc1xuICAgIHRoaXMubGFuZUd1aWRlR2Z4LmxpbmVTdHlsZSgyLCAweGZmZmZmZiwgMC4yMik7XG4gICAgZm9yIChsZXQgeSA9IDIwMDsgeSA8IDc2ODsgeSArPSAyMikge1xuICAgICAgdGhpcy5sYW5lR3VpZGVHZngubGluZUJldHdlZW4oU1RBR0VfVyAvIDIsIHksIFNUQUdFX1cgLyAyLCB5ICsgMTEpO1xuICAgIH1cblxuICAgIGNvbnN0IGxlZnRMYmwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfVyAqIDAuMjUsIDE5NiwgJ1x1MjVDMCBcdTVERTZcdTMwRDRcdTMwRjNcdTMwQUYgMVx1MzAxQzgnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZjk5ZDYnLFxuICAgICAgICBzdHJva2U6ICcjMmMwNzI2JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDI2KTtcblxuICAgIGNvbnN0IHJpZ2h0TGJsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KFNUQUdFX1cgKiAwLjc1LCAxOTYsICdcdTUzRjNcdTZDMzRcdTgyNzIgMVx1MzAxQzggXHUyNUI2Jywge1xuICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjN2NlOGZmJyxcbiAgICAgICAgc3Ryb2tlOiAnIzA3MjIzOCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgyNik7XG5cbiAgICB0aGlzLmxhbmVMYWJlbHMgPSBbbGVmdExibCwgcmlnaHRMYmxdO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVQZW5saWdodHMoKTogdm9pZCB7XG4gICAgY29uc3QgY291bnQgPSA5O1xuICAgIGNvbnN0IHRpbnRzID0gWzB4ZmZmZmZmLCAweGZmYjNlNiwgMHhmZmU4OWUsIDB4ZmZkMWYwXTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHB4ID0gNDIgKyAoaSAqIChTVEFHRV9XIC0gODQpKSAvIChjb3VudCAtIDEpO1xuICAgICAgY29uc3QgcHkgPSBTVEFHRV9IIC0gOCArIChpICUgMiA9PT0gMCA/IDAgOiA4KTtcbiAgICAgIGNvbnN0IGJhc2VTY2FsZSA9IDAuMzY7XG4gICAgICBjb25zdCBzcCA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZShweCwgcHksICdwZW5saWdodCcpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjkyKVxuICAgICAgICAuc2V0U2NhbGUoYmFzZVNjYWxlKVxuICAgICAgICAuc2V0RGVwdGgoMjIpXG4gICAgICAgIC5zZXRBbHBoYSgwLjg2KVxuICAgICAgICAuc2V0VGludCh0aW50c1tpICUgdGludHMubGVuZ3RoXSk7XG5cbiAgICAgIHRoaXMucGVubGlnaHRzLnB1c2goe1xuICAgICAgICBzcHJpdGU6IHNwLFxuICAgICAgICBiYXNlU2NhbGUsXG4gICAgICAgIHBoYXNlT2Zmc2V0OiBpICogMC40MixcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlSHVkKCk6IHZvaWQge1xuICAgIGNvbnN0IGRpZmZJbmZvID0gRElGRklDVUxUWV9JTkZPW3RoaXMuZGlmZmljdWx0eV07XG5cbiAgICAvLyBUb3AgdHJhbnNsdWNlbnQgc3RyZWFtIEhVRCBwbGF0ZSAoeTogMTIuLjEyMCwgd2VsbCBhYm92ZSBwbGF5ZmllbGQgeSA+PSAyMzIpXG4gICAgY29uc3QgaHVkQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDkwKTtcbiAgICBodWRCZy5maWxsU3R5bGUoMHgxYTA3MzAsIDAuODYpO1xuICAgIGh1ZEJnLmZpbGxSb3VuZGVkUmVjdCgxMiwgMTIsIFNUQUdFX1cgLSAyNCwgMTA4LCAxOCk7XG4gICAgaHVkQmcubGluZVN0eWxlKDIsIGRpZmZJbmZvLmFjY2VudENvbG9yLCAwLjgyKTtcbiAgICBodWRCZy5zdHJva2VSb3VuZGVkUmVjdCgxMiwgMTIsIFNUQUdFX1cgLSAyNCwgMTA4LCAxOCk7XG5cbiAgICAvLyBMSVZFIGJhZGdlICh0b3AtbGVmdClcbiAgICBjb25zdCBsaXZlUGlsbCA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoOTUpO1xuICAgIGxpdmVQaWxsLmZpbGxTdHlsZSgweGQ5MTQ0NSwgMSk7XG4gICAgbGl2ZVBpbGwuZmlsbFJvdW5kZWRSZWN0KDI0LCAyMiwgODIsIDI2LCAxMyk7XG4gICAgbGl2ZVBpbGwubGluZVN0eWxlKDEuNSwgMHhmZmZmZmYsIDAuOSk7XG4gICAgbGl2ZVBpbGwuc3Ryb2tlUm91bmRlZFJlY3QoMjQsIDIyLCA4MiwgMjYsIDEzKTtcblxuICAgIHRoaXMubGl2ZURvdCA9IHRoaXMuYWRkLmNpcmNsZSgzOCwgMzUsIDUsIDB4ZmZmZmZmLCAxKS5zZXREZXB0aCg5Nik7XG4gICAgdGhpcy5hZGRcbiAgICAgIC50ZXh0KDQ5LCAzNSwgJ0xJVkUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfRElTUExBWSxcbiAgICAgICAgZm9udFNpemU6ICcxNXB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAsIDAuNSlcbiAgICAgIC5zZXREZXB0aCg5Nik7XG5cbiAgICAvLyBWaWV3ZXIgY291bnQgbmV4dCB0byBMSVZFIGJhZGdlXG4gICAgdGhpcy52aWV3ZXJDb3VudFRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMTE0LCAzNSwgYFx1RDgzRFx1REM0MSAke3RoaXMudmlld2VyQ291bnQudG9Mb2NhbGVTdHJpbmcoKX1gLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmQ2ZWUnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMCwgMC41KVxuICAgICAgLnNldERlcHRoKDk2KTtcblxuICAgIC8vIERpZmZpY3VsdHkgKyBSb3VuZCBpbmRpY2F0b3IgYmVsb3cgTElWRSBiYWRnZVxuICAgIHRoaXMucm91bmRUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDI2LCA2MiwgYFx1MzAxMCR7ZGlmZkluZm8ubGFiZWx9XHUzMDExXHU3QjJDMVx1NTZERSAvICR7VE9UQUxfUk9VTkRTfWAsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcxNnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZTg4NScsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwLjUpXG4gICAgICAuc2V0RGVwdGgoOTYpO1xuXG4gICAgLy8gU3RvcHdhdGNoIHJlYWRvdXQgKHJpZ2h0IG9mIGNlbnRlciwgbGVmdCBvZiBtdXRlIGJ1dHRvbilcbiAgICB0aGlzLnRpbWVyVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XIC0gODIsIDQ2LCAnMC4wMCBcdTc5RDInLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMzRweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY2YTYnLFxuICAgICAgICBzdHJva2U6ICcjNTkwODNhJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMSwgMC41KVxuICAgICAgLnNldERlcHRoKDk2KTtcblxuICAgIC8vIE11dGUgdG9nZ2xlIGJ1dHRvbiAodG9wLXJpZ2h0LCA0NHg0NCB0YXAgdGFyZ2V0KVxuICAgIGNvbnN0IG11dGVCZyA9IHRoaXMuYWRkXG4gICAgICAuY2lyY2xlKFNUQUdFX1cgLSA0MiwgNDQsIDIyLCAweDM0MTE1NCwgMC45MilcbiAgICAgIC5zZXRTdHJva2VTdHlsZSgyLCAweGZmYTZkOClcbiAgICAgIC5zZXREZXB0aCg5NilcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG5cbiAgICB0aGlzLm11dGVCdG5UZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KFNUQUdFX1cgLSA0MiwgNDQsIGlkb2xBdWRpby5pc011dGVkKCkgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfRElTUExBWSxcbiAgICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCg5Nyk7XG5cbiAgICBtdXRlQmcub24oJ3BvaW50ZXJkb3duJywgKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICBpZiAodGhpcy5pc1N5bnRoZXRpY01vdXNlKHApKSByZXR1cm47XG4gICAgICB0aGlzLnBvaW50ZXJzLnNldChwLmlkLCB7XG4gICAgICAgIHBvaW50ZXJJZDogcC5pZCxcbiAgICAgICAgc3RhcnRYOiBwLngsXG4gICAgICAgIHN0YXJ0WTogcC55LFxuICAgICAgICBjb25zdW1lZDogdHJ1ZSxcbiAgICAgICAgdGFyZ2V0Tm90ZUlkOiBudWxsLFxuICAgICAgICB0YXJnZXRMYW5lOiBudWxsLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIGlmIChub3cgLSB0aGlzLmxhc3RNdXRlVG9nZ2xlQXQgPCAyNTApIHJldHVybjtcbiAgICAgIHRoaXMubGFzdE11dGVUb2dnbGVBdCA9IG5vdztcbiAgICAgIGNvbnN0IG11dGVkID0gaWRvbEF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMubXV0ZUJ0blRleHQuc2V0VGV4dChtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQScpO1xuICAgICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gICAgfSk7XG5cbiAgICAvLyAzIExhcCBUaW1lIFBpbGxzIGFsb25nIGJvdHRvbSBvZiBIVUQgcGxhdGUgKHk6IDg0Li4xMTApXG4gICAgY29uc3QgcGlsbFcgPSAxNTY7XG4gICAgY29uc3Qgc3RhcnRYID0gMjY7XG4gICAgY29uc3QgZ2FwID0gMTA7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBUT1RBTF9ST1VORFM7IGkrKykge1xuICAgICAgY29uc3QgcHggPSBzdGFydFggKyBpICogKHBpbGxXICsgZ2FwKTtcbiAgICAgIGNvbnN0IHBpbGxHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDk0KTtcbiAgICAgIHBpbGxHZnguZmlsbFN0eWxlKDB4MmUxMTRjLCAwLjkyKTtcbiAgICAgIHBpbGxHZnguZmlsbFJvdW5kZWRSZWN0KHB4LCA4NCwgcGlsbFcsIDI2LCAxMyk7XG4gICAgICBwaWxsR2Z4LmxpbmVTdHlsZSgxLjUsIDB4ZmY5OWQyLCAwLjY1KTtcbiAgICAgIHBpbGxHZnguc3Ryb2tlUm91bmRlZFJlY3QocHgsIDg0LCBwaWxsVywgMjYsIDEzKTtcblxuICAgICAgY29uc3QgbGFwVHh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQocHggKyBwaWxsVyAvIDIsIDk3LCBgJHtpICsgMX1cdTU2REVcdTc2RUU6IC0tLi0tYCwge1xuICAgICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNlOGQ0ZmYnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgICAgLnNldERlcHRoKDk1KTtcbiAgICAgIHRoaXMubGFwVGV4dHMucHVzaChsYXBUeHQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlTW9tb1JlYWN0aW9uU3RyaXAoKTogdm9pZCB7XG4gICAgLy8gQ29tcGFjdCBNb21vIGxpdmVzdHJlYW0gc3BlZWNoIGJ1YmJsZSByaWdodCBiZWxvdyBIVUQgKHk6IDEyOC4uMTc4KSwgbmV2ZXIgb3ZlcmxhcHMgcGxheWZpZWxkXG4gICAgdGhpcy5tb21vU3BlZWNoQ29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKFNUQUdFX1cgLyAyLCAxNTQpLnNldERlcHRoKDkyKTtcblxuICAgIGNvbnN0IGJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBiZy5maWxsU3R5bGUoMHhmZmZmZmYsIDAuOTMpO1xuICAgIGJnLmZpbGxSb3VuZGVkUmVjdCgtMjQ4LCAtMjQsIDQ5NiwgNDgsIDIyKTtcbiAgICBiZy5saW5lU3R5bGUoMywgMHhmZjU5YWIsIDAuOTUpO1xuICAgIGJnLnN0cm9rZVJvdW5kZWRSZWN0KC0yNDgsIC0yNCwgNDk2LCA0OCwgMjIpO1xuICAgIHRoaXMubW9tb1NwZWVjaENvbnRhaW5lci5hZGQoYmcpO1xuXG4gICAgY29uc3QgdGFnQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRhZ0JnLmZpbGxTdHlsZSgweGZmNGRhNiwgMSk7XG4gICAgdGFnQmcuZmlsbFJvdW5kZWRSZWN0KC0yMzYsIC0xNSwgNTIsIDMwLCAxNCk7XG4gICAgdGhpcy5tb21vU3BlZWNoQ29udGFpbmVyLmFkZCh0YWdCZyk7XG5cbiAgICBjb25zdCB0YWdUeHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoLTIxMCwgMCwgJ1x1Njg0MycsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcxNnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgIHRoaXMubW9tb1NwZWVjaENvbnRhaW5lci5hZGQodGFnVHh0KTtcblxuICAgIHRoaXMubW9tb1NwZWVjaFRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoLTE3NCwgMCwgJ1x1OTE0RFx1NEZFMVx1MzBFQVx1MzBBMlx1MzBBRlx1MzBCN1x1MzBFN1x1MzBGM1x1MzBCM1x1MzBGQ1x1MzBDQVx1MzBGQ1x1NTlDQlx1MzA3RVx1MzA4Qlx1MzA4OFx1MzAxQ1x1MjY2QScsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcxNXB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2E4MGU1YycsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwLjUpO1xuICAgIHRoaXMubW9tb1NwZWVjaENvbnRhaW5lci5hZGQodGhpcy5tb21vU3BlZWNoVGV4dCk7XG4gIH1cblxuICBwcml2YXRlIHNldE1vbW9SZWFjdGlvbih0ZXh0OiBzdHJpbmcsIHRleHR1cmVLZXk/OiAnbW9tb19zaW5nJyB8ICdtb21vX3NtaWxlJyB8ICdtb21vX2tpc3MnKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubW9tb1NwZWVjaFRleHQ/LnNjZW5lKSB7XG4gICAgICB0aGlzLm1vbW9TcGVlY2hUZXh0LnNldFRleHQodGV4dCk7XG4gICAgICB0aGlzLnR3ZWVucy5raWxsVHdlZW5zT2YodGhpcy5tb21vU3BlZWNoQ29udGFpbmVyKTtcbiAgICAgIHRoaXMubW9tb1NwZWVjaENvbnRhaW5lci5zZXRTY2FsZSgxLjAzKTtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IHRoaXMubW9tb1NwZWVjaENvbnRhaW5lcixcbiAgICAgICAgc2NhbGU6IDEsXG4gICAgICAgIGR1cmF0aW9uOiAxODAsXG4gICAgICAgIGVhc2U6ICdRdWFkLmVhc2VPdXQnLFxuICAgICAgfSk7XG4gICAgfVxuICAgIGlmICh0ZXh0dXJlS2V5ICYmIHRoaXMubW9tbz8uc2NlbmUpIHtcbiAgICAgIHRoaXMubW9tby5zZXRUZXh0dXJlKHRleHR1cmVLZXkpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlVmlld2VyQ29tbWVudHNTdHJpcCgpOiB2b2lkIHtcbiAgICAvLyBOb24taW50cnVzaXZlIGxpdmVzdHJlYW0gY2hhdCBzdHJpcCBhdCBib3R0b20gKHk6IDc5Mi4uODg0LCBjb21wbGV0ZWx5IGJlbG93IG5vdGVzKVxuICAgIGNvbnN0IGNoYXRCZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCkuc2V0RGVwdGgoODUpO1xuICAgIGNoYXRCZy5maWxsU3R5bGUoMHgxNjA2MjksIDAuNzgpO1xuICAgIGNoYXRCZy5maWxsUm91bmRlZFJlY3QoMTYsIDc5MiwgU1RBR0VfVyAtIDMyLCA5MiwgMTYpO1xuICAgIGNoYXRCZy5saW5lU3R5bGUoMS41LCAweGZmOTlkMiwgMC41KTtcbiAgICBjaGF0Qmcuc3Ryb2tlUm91bmRlZFJlY3QoMTYsIDc5MiwgU1RBR0VfVyAtIDMyLCA5MiwgMTYpO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgzMCwgODEwICsgaSAqIDI2LCAnJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogaSA9PT0gMiA/ICcjZmZmNGI4JyA6ICcjZjJkOWZmJyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLCAwLjUpXG4gICAgICAgIC5zZXREZXB0aCg4Nik7XG4gICAgICB0aGlzLmNvbW1lbnRUZXh0T2Jqcy5wdXNoKHQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcHVzaFZpZXdlckNvbW1lbnQobWVzc2FnZTogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgbmFtZSA9IFZJRVdFUl9OQU1FU1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBWSUVXRVJfTkFNRVMubGVuZ3RoKV07XG4gICAgY29uc3QgbGluZSA9IGAke25hbWV9OiAke21lc3NhZ2V9YDtcbiAgICB0aGlzLmNvbW1lbnRMaW5lcy5wdXNoKGxpbmUpO1xuICAgIGlmICh0aGlzLmNvbW1lbnRMaW5lcy5sZW5ndGggPiAzKSB7XG4gICAgICB0aGlzLmNvbW1lbnRMaW5lcy5zaGlmdCgpO1xuICAgIH1cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHRoaXMuY29tbWVudFRleHRPYmpzLmxlbmd0aDsgaSsrKSB7XG4gICAgICBjb25zdCBvYmogPSB0aGlzLmNvbW1lbnRUZXh0T2Jqc1tpXTtcbiAgICAgIGlmICghb2JqPy5zY2VuZSkgY29udGludWU7XG4gICAgICBvYmouc2V0VGV4dCh0aGlzLmNvbW1lbnRMaW5lc1tpXSA/PyAnJyk7XG4gICAgICBvYmouc2V0QWxwaGEoaSA9PT0gdGhpcy5jb21tZW50TGluZXMubGVuZ3RoIC0gMSA/IDEgOiAwLjc4KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldFJvdW5kUnVsZUhpbnQocm91bmRJZHg6IG51bWJlcik6IHN0cmluZyB7XG4gICAgY29uc3Qgcm91bmROdW0gPSByb3VuZElkeCArIDE7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2ludGVybWVkaWF0ZScpIHtcbiAgICAgIGNvbnN0IHBhaXJzID0gSU5URVJNRURJQVRFX1BBSVJfQ09VTlRTW3JvdW5kSWR4XSA/PyAyO1xuICAgICAgcmV0dXJuIGAke3JvdW5kTnVtfVx1NTZERVx1NzZFRVx1RkYxQVx1ODY3OVx1MzBFOVx1MzBBNFx1MzBGM1x1NURFNlx1NTNGM1x1MzBEQVx1MzBBMiAke3BhaXJzfVx1N0Q0NFx1MzBERlx1MzBDM1x1MzBBRlx1MzBCOVx1RkYwMWA7XG4gICAgfVxuICAgIGlmICh0aGlzLmRpZmZpY3VsdHkgPT09ICdhZHZhbmNlZCcpIHtcbiAgICAgIGNvbnN0IGZsaWNrcyA9IEFEVkFOQ0VEX0ZMSUNLX0NPVU5UU19QRVJfTEFORVtyb3VuZElkeF0gPz8gMjtcbiAgICAgIHJldHVybiBgJHtyb3VuZE51bX1cdTU2REVcdTc2RUVcdUZGMUFcdTVERTZcdTMwRDRcdTMwRjNcdTMwQUZcdUZGMDZcdTUzRjNcdTZDMzRcdTgyNzIgXHU1NDA0MVx1MzAxQzhcdUZGMDhcdTc3RTJcdTUzNzAke2ZsaWNrc31cdTAwRDcyXHVGRjA5YDtcbiAgICB9XG4gICAgY29uc3QgZmxpY2tDb3VudCA9IFJPVU5EX0ZMSUNLX0NPVU5UU1tyb3VuZElkeF0gPz8gMDtcbiAgICByZXR1cm4gZmxpY2tDb3VudCA9PT0gMFxuICAgICAgPyAnMVx1NTZERVx1NzZFRVx1RkYxQVx1NTE2OFx1OTBFOFx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwOFx1MjVDRlx1RkYwOVx1RkYwMSdcbiAgICAgIDogYCR7cm91bmROdW19XHU1NkRFXHU3NkVFXHVGRjFBXHU3N0UyXHU1MzcwXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGICR7ZmxpY2tDb3VudH1cdTUwMEJcdTMwREZcdTMwQzNcdTMwQUZcdTMwQjlcdUZGMDFgO1xuICB9XG5cbiAgcHJpdmF0ZSBiZWdpblJvdW5kQ291bnRkb3duKHJvdW5kSWR4OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnJvdW5kSW5kZXggPSByb3VuZElkeDtcbiAgICB0aGlzLnBoYXNlID0gJ2NvdW50ZG93bic7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gMDtcbiAgICB0aGlzLmNvdW50ZG93blN0ZXAgPSAzO1xuICAgIHRoaXMucm91bmRUaW1lU2VjID0gMDtcbiAgICB0aGlzLm5leHROdW1iZXIgPSAxO1xuICAgIHRoaXMubGVmdE5leHROdW1iZXIgPSAxO1xuICAgIHRoaXMucmlnaHROZXh0TnVtYmVyID0gMTtcbiAgICB0aGlzLnBhaXJQZW5kaW5nID0gbnVsbDtcbiAgICB0aGlzLnJvdW5kTm90ZXMgPSBbXTtcbiAgICB0aGlzLmNsZWFyQWxsTm90ZVZpc3VhbHMoKTtcbiAgICB0aGlzLmNvbnN0ZWxsYXRpb25HZnguY2xlYXIoKTtcblxuICAgIGNvbnN0IHJvdW5kTnVtID0gcm91bmRJZHggKyAxO1xuICAgIGNvbnN0IGRpZmZJbmZvID0gRElGRklDVUxUWV9JTkZPW3RoaXMuZGlmZmljdWx0eV07XG4gICAgY29uc3QgcnVsZVRleHQgPSB0aGlzLmdldFJvdW5kUnVsZUhpbnQocm91bmRJZHgpO1xuXG4gICAgdGhpcy5yb3VuZFRleHQuc2V0VGV4dChgXHUzMDEwJHtkaWZmSW5mby5sYWJlbH1cdTMwMTFcdTdCMkMke3JvdW5kTnVtfVx1NTZERSAvICR7VE9UQUxfUk9VTkRTfWApO1xuICAgIHRoaXMudGltZXJUZXh0LnNldFRleHQoJzAuMDAgXHU3OUQyJyk7XG5cbiAgICBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJykge1xuICAgICAgY29uc3QgcGFpcnMgPSBJTlRFUk1FRElBVEVfUEFJUl9DT1VOVFNbcm91bmRJZHhdID8/IDI7XG4gICAgICB0aGlzLnNldE1vbW9SZWFjdGlvbihcbiAgICAgICAgYFx1NEUyRFx1N0QxQSR7cm91bmROdW19XHU1NkRFXHU3NkVFXHVGRjAxXHU4Njc5XHUzMERBXHUzMEEyJHtwYWlyc31cdTdENDRcdTMwOTIyXHU2NzJDXHU2MzA3XHUzMDY3XHU1NDBDXHU2NjQyXHUzMDZCXHUzMDZEXHUyNjZBYCxcbiAgICAgICAgJ21vbW9fc2luZycsXG4gICAgICApO1xuICAgIH0gZWxzZSBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnYWR2YW5jZWQnKSB7XG4gICAgICB0aGlzLnNldE1vbW9SZWFjdGlvbihcbiAgICAgICAgYFx1NEUwQVx1N0QxQSR7cm91bmROdW19XHU1NkRFXHU3NkVFXHVGRjAxXHU1REU2XHUzMEQ0XHUzMEYzXHUzMEFGXHVGRjA2XHU1M0YzXHU2QzM0XHU4MjcyXHUzMDY5XHUzMDYxXHUzMDg5XHUzMDgyOFx1MzA3RVx1MzA2N1x1MjYwNmAsXG4gICAgICAgICdtb21vX3NpbmcnLFxuICAgICAgKTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZmxpY2tDb3VudCA9IFJPVU5EX0ZMSUNLX0NPVU5UU1tyb3VuZElkeF0gPz8gMDtcbiAgICAgIHRoaXMuc2V0TW9tb1JlYWN0aW9uKFxuICAgICAgICBmbGlja0NvdW50ID09PSAwXG4gICAgICAgICAgPyAnMVx1NTZERVx1NzZFRVx1MzA2Rlx1NTE2OFx1OTBFOFx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMTFcdTIxOTI4XHUzMDkyXHU3RDIwXHU2NUU5XHUzMDRGXHU2MkJDXHUzMDU3XHUzMDY2XHUzMDZEXHUyNjZBJ1xuICAgICAgICAgIDogYCR7cm91bmROdW19XHU1NkRFXHU3NkVFXHUzMDZGXHU3N0UyXHU1MzcwXHUzMDRDJHtmbGlja0NvdW50fVx1NTAwQlx1NkRGN1x1MzA1Nlx1MzA4Qlx1MzA4OFx1RkYwMVx1NkU5Nlx1NTA5OVx1MzA2Rlx1MzA0NFx1MzA0NFx1RkYxRmAsXG4gICAgICAgICdtb21vX3NpbmcnLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICBpZG9sQXVkaW8ucGxheUNvdW50ZG93bigzKTtcbiAgICB0aGlzLmNlbnRlckJhbm5lci5zZXRZKDQzMCk7XG4gICAgdGhpcy5jZW50ZXJTdWJCYW5uZXIuc2V0WSg1MTIpO1xuICAgIHRoaXMucG9wQmFubmVyKCczJywgcnVsZVRleHQpO1xuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGFydEFjdGl2ZVJvdW5kKCk6IHZvaWQge1xuICAgIHRoaXMucGhhc2UgPSAncGxheWluZyc7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gMDtcbiAgICB0aGlzLnJvdW5kVGltZVNlYyA9IDA7XG4gICAgdGhpcy5uZXh0TnVtYmVyID0gMTtcbiAgICB0aGlzLmxlZnROZXh0TnVtYmVyID0gMTtcbiAgICB0aGlzLnJpZ2h0TmV4dE51bWJlciA9IDE7XG4gICAgdGhpcy5wYWlyUGVuZGluZyA9IG51bGw7XG4gICAgdGhpcy5wb2ludGVycy5jbGVhcigpO1xuXG4gICAgLy8gR2VuZXJhdGUgYWxsIG5vbi1vdmVybGFwcGluZyBub3RlcyBzaW11bHRhbmVvdXNseSBvbiBHTyFcbiAgICB0aGlzLnJvdW5kTm90ZXMgPSBnZW5lcmF0ZVJvdW5kTm90ZXModGhpcy5yb3VuZEluZGV4LCB0aGlzLmRpZmZpY3VsdHkpO1xuICAgIGZvciAoY29uc3Qgbm90ZSBvZiB0aGlzLnJvdW5kTm90ZXMpIHtcbiAgICAgIHRoaXMuY3JlYXRlTm90ZVZpc3VhbChub3RlKTtcbiAgICB9XG4gICAgdGhpcy5yZW5kZXJDb25zdGVsbGF0aW9uQW5kTm90ZXMoKTtcblxuICAgIGlkb2xBdWRpby5wbGF5Q291bnRkb3duKDApO1xuICAgIHRoaXMuY2VudGVyQmFubmVyLnNldFkoNDMwKTtcbiAgICB0aGlzLmNlbnRlclN1YkJhbm5lci5zZXRZKDUxMik7XG4gICAgdGhpcy5wb3BCYW5uZXIoJ0dPIScsICcnKTtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdGhpcy5jZW50ZXJCYW5uZXIsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIHNjYWxlOiAxLjIyLFxuICAgICAgZGVsYXk6IDkwLFxuICAgICAgZHVyYXRpb246IDIxMCxcbiAgICAgIG9uQ29tcGxldGU6ICgpID0+IHtcbiAgICAgICAgaWYgKHRoaXMuY2VudGVyQmFubmVyPy5zY2VuZSAmJiB0aGlzLnBoYXNlID09PSAncGxheWluZycpIHtcbiAgICAgICAgICB0aGlzLmNlbnRlckJhbm5lci5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICB9KTtcbiAgICB0aGlzLmNlbnRlclN1YkJhbm5lci5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIGlmICh0aGlzLmRpZmZpY3VsdHkgPT09ICdpbnRlcm1lZGlhdGUnKSB7XG4gICAgICB0aGlzLnNldE1vbW9SZWFjdGlvbignXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4XHVGRjAxXHU4Njc5XHUzMEU5XHUzMEE0XHUzMEYzXHUzMDZFXHUzMERBXHUzMEEyXHUzMDZGMlx1NjcyQ1x1NjMwN1x1MzA2N1x1NTQwQ1x1NjY0Mlx1MzA2MFx1MzA4OFx1MjYwNicsICdtb21vX3NpbmcnKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgdGhpcy5zZXRNb21vUmVhY3Rpb24oJ1x1MzBCOVx1MzBCRlx1MzBGQ1x1MzBDOFx1RkYwMVx1NURFNlx1MzA4Mlx1NTNGM1x1MzA4Mlx1NTk3RFx1MzA0RFx1MzA2QVx1MzBEQVx1MzBGQ1x1MzBCOVx1MzA2NzFcdTIxOTI4XHUzMDc4XHUyNjA2JywgJ21vbW9fc2luZycpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnNldE1vbW9SZWFjdGlvbignXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4XHVGRjAxXHU1MTQ5XHUzMDYzXHUzMDY2XHUzMDhCXHU3NTZBXHU1M0Y3XHUzMDRCXHUzMDg5XHU5ODA2XHU3NTZBXHUzMDZCXHUzMDZEXHUyNjA2JywgJ21vbW9fc2luZycpO1xuICAgIH1cbiAgICB0aGlzLnB1c2hWaWV3ZXJDb21tZW50KFNUQVJUX0NPTU1FTlRTW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIFNUQVJUX0NPTU1FTlRTLmxlbmd0aCldKTtcbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZElucHV0cygpOiB2b2lkIHtcbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVyZG93bicsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgaWYgKHRoaXMuaXNTeW50aGV0aWNNb3VzZShwKSkgcmV0dXJuO1xuICAgICAgaWRvbEF1ZGlvLnVubG9jaygpO1xuXG4gICAgICBpZiAodGhpcy5wb2ludGVycy5oYXMocC5pZCkpIHJldHVybjtcblxuICAgICAgY29uc3QgdHJhY2s6IFBvaW50ZXJUcmFjayA9IHtcbiAgICAgICAgcG9pbnRlcklkOiBwLmlkLFxuICAgICAgICBzdGFydFg6IHAueCxcbiAgICAgICAgc3RhcnRZOiBwLnksXG4gICAgICAgIGNvbnN1bWVkOiBmYWxzZSxcbiAgICAgICAgdGFyZ2V0Tm90ZUlkOiBudWxsLFxuICAgICAgICB0YXJnZXRMYW5lOiBudWxsLFxuICAgICAgfTtcbiAgICAgIHRoaXMucG9pbnRlcnMuc2V0KHAuaWQsIHRyYWNrKTtcblxuICAgICAgaWYgKHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJykge1xuICAgICAgICB0aGlzLmhhbmRsZVBvaW50ZXJEb3duUGxheWluZyhwLCB0cmFjayk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVybW92ZScsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgaWYgKCFwLmlzRG93biB8fCB0aGlzLnBoYXNlICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGNvbnN0IHRyYWNrID0gdGhpcy5wb2ludGVycy5nZXQocC5pZCk7XG4gICAgICBpZiAoIXRyYWNrIHx8IHRyYWNrLmNvbnN1bWVkKSByZXR1cm47XG5cbiAgICAgIGNvbnN0IGR4ID0gcC54IC0gdHJhY2suc3RhcnRYO1xuICAgICAgY29uc3QgZHkgPSBwLnkgLSB0cmFjay5zdGFydFk7XG4gICAgICBpZiAoTWF0aC5oeXBvdChkeCwgZHkpID49IEZMSUNLX01PVkVfVEhSRVNIT0xEKSB7XG4gICAgICAgIGNvbnN0IGRpciA9IHRoaXMuY29tcHV0ZUZsaWNrRGlyKGR4LCBkeSk7XG4gICAgICAgIHRyYWNrLmNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5oYW5kbGVQb2ludGVyRmxpY2soZGlyLCB0cmFjayk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVydXAnLCAocDogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIGNvbnN0IHRyYWNrID0gdGhpcy5wb2ludGVycy5nZXQocC5pZCk7XG4gICAgICBpZiAodHJhY2sgJiYgIXRyYWNrLmNvbnN1bWVkICYmIHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJykge1xuICAgICAgICBjb25zdCBkeCA9IHAueCAtIHRyYWNrLnN0YXJ0WDtcbiAgICAgICAgY29uc3QgZHkgPSBwLnkgLSB0cmFjay5zdGFydFk7XG4gICAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgICAgIGlmIChkaXN0ID49IEZMSUNLX1JFTEVBU0VfVEhSRVNIT0xEKSB7XG4gICAgICAgICAgY29uc3QgZGlyID0gdGhpcy5jb21wdXRlRmxpY2tEaXIoZHgsIGR5KTtcbiAgICAgICAgICB0cmFjay5jb25zdW1lZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy5oYW5kbGVQb2ludGVyRmxpY2soZGlyLCB0cmFjayk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdGhpcy5oYW5kbGVTaG9ydFJlbGVhc2VXaXRob3V0RmxpY2socCwgdHJhY2spO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICB0aGlzLnBvaW50ZXJzLmRlbGV0ZShwLmlkKTtcbiAgICB9KTtcblxuICAgIHRoaXMuaW5wdXQub24oJ3BvaW50ZXJ1cG91dHNpZGUnLCAocDogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIHRoaXMucG9pbnRlcnMuZGVsZXRlKHAuaWQpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcmNhbmNlbCcsIChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgdGhpcy5wb2ludGVycy5kZWxldGUocC5pZCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdnYW1lb3V0JywgKCkgPT4ge1xuICAgICAgdGhpcy5wb2ludGVycy5jbGVhcigpO1xuICAgIH0pO1xuXG4gICAgLy8gT3B0aW9uYWwga2V5Ym9hcmQgY29udmVuaWVuY2UgZm9yIGRlc2t0b3AgcGxheWVycyBhbG9uZ3NpZGUgbW91c2UvdG91Y2hcbiAgICB0aGlzLmlucHV0LmtleWJvYXJkPy5vbigna2V5ZG93bicsIChlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICBpZG9sQXVkaW8udW5sb2NrKCk7XG4gICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmdldFByaW1hcnlBY3RpdmVOb3RlKCk7XG4gICAgICBpZiAoIWFjdGl2ZSkgcmV0dXJuO1xuXG4gICAgICBpZiAoZS5jb2RlID09PSAnU3BhY2UnIHx8IGUuY29kZSA9PT0gJ0VudGVyJyB8fCBlLmNvZGUgPT09ICdLZXlaJykge1xuICAgICAgICBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnYmVnaW5uZXInKSB7XG4gICAgICAgICAgaWYgKGFjdGl2ZS50eXBlID09PSAndGFwJykge1xuICAgICAgICAgICAgdGhpcy5jb21wbGV0ZVNpbmdsZU5vdGUoYWN0aXZlKTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsICdcdTc3RTJcdTUzNzBcdTY1QjlcdTU0MTFcdTMwNzhcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDEnKTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnYmVnaW5uZXInKSB7XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdBcnJvd1VwJyB8fCBlLmNvZGUgPT09ICdLZXlXJykgdGhpcy50cnlIYW5kbGVCZWdpbm5lckZsaWNrKCd1cCcpO1xuICAgICAgICBlbHNlIGlmIChlLmNvZGUgPT09ICdBcnJvd0Rvd24nIHx8IGUuY29kZSA9PT0gJ0tleVMnKSB0aGlzLnRyeUhhbmRsZUJlZ2lubmVyRmxpY2soJ2Rvd24nKTtcbiAgICAgICAgZWxzZSBpZiAoZS5jb2RlID09PSAnQXJyb3dMZWZ0JyB8fCBlLmNvZGUgPT09ICdLZXlBJykgdGhpcy50cnlIYW5kbGVCZWdpbm5lckZsaWNrKCdsZWZ0Jyk7XG4gICAgICAgIGVsc2UgaWYgKGUuY29kZSA9PT0gJ0Fycm93UmlnaHQnIHx8IGUuY29kZSA9PT0gJ0tleUQnKSB0aGlzLnRyeUhhbmRsZUJlZ2lubmVyRmxpY2soJ3JpZ2h0Jyk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGNvbXB1dGVGbGlja0RpcihkeDogbnVtYmVyLCBkeTogbnVtYmVyKTogTm90ZVR5cGUge1xuICAgIHJldHVybiBNYXRoLmFicyhkeCkgPj0gTWF0aC5hYnMoZHkpXG4gICAgICA/IGR4ID4gMFxuICAgICAgICA/ICdyaWdodCdcbiAgICAgICAgOiAnbGVmdCdcbiAgICAgIDogZHkgPiAwXG4gICAgICAgID8gJ2Rvd24nXG4gICAgICAgIDogJ3VwJztcbiAgfVxuXG4gIHByaXZhdGUgZ2V0QWN0aXZlTm90ZXNGb3JDdXJyZW50U3RlcCgpOiBSb3VuZE5vdGVbXSB7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgY29uc3Qgb3V0OiBSb3VuZE5vdGVbXSA9IFtdO1xuICAgICAgY29uc3QgbCA9IHRoaXMuZ2V0QWN0aXZlTGFuZU5vdGUoJ2xlZnQnKTtcbiAgICAgIGNvbnN0IHIgPSB0aGlzLmdldEFjdGl2ZUxhbmVOb3RlKCdyaWdodCcpO1xuICAgICAgaWYgKGwpIG91dC5wdXNoKGwpO1xuICAgICAgaWYgKHIpIG91dC5wdXNoKHIpO1xuICAgICAgcmV0dXJuIG91dDtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMucm91bmROb3Rlcy5maWx0ZXIoXG4gICAgICAobikgPT4gIW4uY2xlYXJlZCAmJiBuLm51bWJlckluR3JvdXAgPT09IHRoaXMubmV4dE51bWJlcixcbiAgICApO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRQcmltYXJ5QWN0aXZlTm90ZSgpOiBSb3VuZE5vdGUgfCBudWxsIHtcbiAgICBjb25zdCBsaXN0ID0gdGhpcy5nZXRBY3RpdmVOb3Rlc0ZvckN1cnJlbnRTdGVwKCk7XG4gICAgcmV0dXJuIGxpc3QubGVuZ3RoID4gMCA/IGxpc3RbMF0gOiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRBY3RpdmVMYW5lTm90ZShsYW5lOiAnbGVmdCcgfCAncmlnaHQnKTogUm91bmROb3RlIHwgbnVsbCB7XG4gICAgY29uc3QgdGFyZ2V0TnVtID0gbGFuZSA9PT0gJ2xlZnQnID8gdGhpcy5sZWZ0TmV4dE51bWJlciA6IHRoaXMucmlnaHROZXh0TnVtYmVyO1xuICAgIGlmICh0YXJnZXROdW0gPiBOT1RFU19QRVJfUk9VTkQpIHJldHVybiBudWxsO1xuICAgIHJldHVybiAoXG4gICAgICB0aGlzLnJvdW5kTm90ZXMuZmluZChcbiAgICAgICAgKG4pID0+ICFuLmNsZWFyZWQgJiYgbi5sYW5lID09PSBsYW5lICYmIG4ubnVtYmVySW5Hcm91cCA9PT0gdGFyZ2V0TnVtLFxuICAgICAgKSA/PyBudWxsXG4gICAgKTtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUG9pbnRlckRvd25QbGF5aW5nKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyLCB0cmFjazogUG9pbnRlclRyYWNrKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgdGhpcy5oYW5kbGVQb2ludGVyRG93bkFkdmFuY2VkKHAsIHRyYWNrKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2ludGVybWVkaWF0ZScpIHtcbiAgICAgIHRoaXMuaGFuZGxlUG9pbnRlckRvd25JbnRlcm1lZGlhdGUocCwgdHJhY2spO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICB0aGlzLmhhbmRsZVBvaW50ZXJEb3duQmVnaW5uZXIocCwgdHJhY2spO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVQb2ludGVyRG93bkJlZ2lubmVyKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyLCB0cmFjazogUG9pbnRlclRyYWNrKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlID0gdGhpcy5nZXRQcmltYXJ5QWN0aXZlTm90ZSgpO1xuICAgIGlmICghYWN0aXZlKSByZXR1cm47XG5cbiAgICBpZiAoYWN0aXZlLnR5cGUgPT09ICd0YXAnKSB7XG4gICAgICBjb25zdCBkVGFyZ2V0ID0gTWF0aC5oeXBvdChwLnggLSBhY3RpdmUueCwgcC55IC0gYWN0aXZlLnkpO1xuICAgICAgaWYgKGRUYXJnZXQgPD0gdGhpcy5nZXRUYXBIaXRSYWRpdXMoKSkge1xuICAgICAgICB0cmFjay5jb25zdW1lZCA9IHRydWU7XG4gICAgICAgIHRyYWNrLnRhcmdldE5vdGVJZCA9IGFjdGl2ZS5pZDtcbiAgICAgICAgdGhpcy5jb21wbGV0ZVNpbmdsZU5vdGUoYWN0aXZlKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICAvLyBDaGVjayBpZiBwbGF5ZXIgdGFwcGVkIGEgd3JvbmcgKGZ1dHVyZSkgbm90ZSAtPiBnZW50bGUgZmVlZGJhY2ssIE5PIHBlbmFsdHkhXG4gICAgICBmb3IgKGNvbnN0IG4gb2YgdGhpcy5yb3VuZE5vdGVzKSB7XG4gICAgICAgIGlmIChuLmNsZWFyZWQgfHwgbi5pZCA9PT0gYWN0aXZlLmlkKSBjb250aW51ZTtcbiAgICAgICAgaWYgKE1hdGguaHlwb3QocC54IC0gbi54LCBwLnkgLSBuLnkpIDw9IHRoaXMuZ2V0Tm90ZVJhZGl1cygpICsgMTQpIHtcbiAgICAgICAgICB0cmFjay5jb25zdW1lZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhuLmlkLCBgXHU2QjIxXHUzMDZGICR7YWN0aXZlLm51bWJlckluR3JvdXB9IFx1NzU2QVx1MzA2MFx1MzA4OFx1RkYwMWApO1xuICAgICAgICAgIHJldHVybjtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICB0cmFjay50YXJnZXROb3RlSWQgPSBhY3RpdmUuaWQ7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVQb2ludGVyRG93bkludGVybWVkaWF0ZShwOiBQaGFzZXIuSW5wdXQuUG9pbnRlciwgdHJhY2s6IFBvaW50ZXJUcmFjayk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZUxpc3QgPSB0aGlzLmdldEFjdGl2ZU5vdGVzRm9yQ3VycmVudFN0ZXAoKTtcbiAgICBpZiAoYWN0aXZlTGlzdC5sZW5ndGggPT09IDApIHJldHVybjtcblxuICAgIC8vIFNpbmdsZSBub3RlIHN0ZXAgaW4gaW50ZXJtZWRpYXRlIGJlaGF2ZXMganVzdCBsaWtlIGJlZ2lubmVyXG4gICAgaWYgKGFjdGl2ZUxpc3QubGVuZ3RoID09PSAxKSB7XG4gICAgICBjb25zdCBhY3RpdmUgPSBhY3RpdmVMaXN0WzBdO1xuICAgICAgaWYgKGFjdGl2ZS50eXBlID09PSAndGFwJykge1xuICAgICAgICBpZiAoTWF0aC5oeXBvdChwLnggLSBhY3RpdmUueCwgcC55IC0gYWN0aXZlLnkpIDw9IHRoaXMuZ2V0VGFwSGl0UmFkaXVzKCkpIHtcbiAgICAgICAgICB0cmFjay5jb25zdW1lZCA9IHRydWU7XG4gICAgICAgICAgdHJhY2sudGFyZ2V0Tm90ZUlkID0gYWN0aXZlLmlkO1xuICAgICAgICAgIHRoaXMuY29tcGxldGVTaW5nbGVOb3RlKGFjdGl2ZSk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIGZvciAoY29uc3QgbiBvZiB0aGlzLnJvdW5kTm90ZXMpIHtcbiAgICAgICAgICBpZiAobi5jbGVhcmVkIHx8IG4uaWQgPT09IGFjdGl2ZS5pZCkgY29udGludWU7XG4gICAgICAgICAgaWYgKE1hdGguaHlwb3QocC54IC0gbi54LCBwLnkgLSBuLnkpIDw9IHRoaXMuZ2V0Tm90ZVJhZGl1cygpICsgMTQpIHtcbiAgICAgICAgICAgIHRyYWNrLmNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHRoaXMudHJpZ2dlcldyb25nRmVlZGJhY2sobi5pZCwgYFx1NkIyMVx1MzA2RiAke2FjdGl2ZS5udW1iZXJJbkdyb3VwfSBcdTc1NkFcdTMwNjBcdTMwODhcdUZGMDFgKTtcbiAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRyYWNrLnRhcmdldE5vdGVJZCA9IGFjdGl2ZS5pZDtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBQYWlyIHN0ZXA6IDIgbm90ZXMgd2l0aCBzYW1lIG51bWJlckluR3JvdXBcbiAgICBjb25zdCB1bmxvY2tlZCA9IGFjdGl2ZUxpc3QuZmlsdGVyKChuKSA9PiBuLmlkICE9PSB0aGlzLnBhaXJQZW5kaW5nPy5maXJzdE5vdGVJZCk7XG4gICAgY29uc3QgdGFwUmFkaXVzID0gdGhpcy5nZXRUYXBIaXRSYWRpdXMoKTtcblxuICAgIC8vIDEuIENoZWNrIGRpcmVjdCB0YXAgaGl0IG9uIGFueSB1bmxvY2tlZCB0YXAgbm90ZSBpbiB0aGUgcGFpclxuICAgIGNvbnN0IGhpdFRhcHMgPSB1bmxvY2tlZFxuICAgICAgLmZpbHRlcigobikgPT4gbi50eXBlID09PSAndGFwJylcbiAgICAgIC5tYXAoKG4pID0+ICh7IG5vdGU6IG4sIGQ6IE1hdGguaHlwb3QocC54IC0gbi54LCBwLnkgLSBuLnkpIH0pKVxuICAgICAgLmZpbHRlcigoaXRlbSkgPT4gaXRlbS5kIDw9IHRhcFJhZGl1cylcbiAgICAgIC5zb3J0KChhLCBiKSA9PiBhLmQgLSBiLmQpO1xuXG4gICAgaWYgKGhpdFRhcHMubGVuZ3RoID4gMCkge1xuICAgICAgY29uc3QgY2hvc2VuID0gaGl0VGFwc1swXS5ub3RlO1xuICAgICAgdHJhY2suY29uc3VtZWQgPSB0cnVlO1xuICAgICAgdHJhY2sudGFyZ2V0Tm90ZUlkID0gY2hvc2VuLmlkO1xuICAgICAgdGhpcy5oYW5kbGVQYWlyTm90ZUhpdChjaG9zZW4sIHAuaWQpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIDIuIEJpbmQgdG8gYW4gdW5sb2NrZWQgZmxpY2sgbm90ZSBpbiB0aGUgcGFpciAoZm9yIHRhcCtmbGljayBvciBkb3VibGUtZmxpY2spXG4gICAgY29uc3QgZmxpY2tDYW5kaWRhdGVzID0gdW5sb2NrZWQuZmlsdGVyKChuKSA9PiBuLnR5cGUgIT09ICd0YXAnKTtcbiAgICBpZiAoZmxpY2tDYW5kaWRhdGVzLmxlbmd0aCA+IDApIHtcbiAgICAgIC8vIFByZWZlciBhIGZsaWNrIG5vdGUgbm90IGFscmVhZHkgY2xhaW1lZCBieSBhbm90aGVyIGFjdGl2ZSBmaW5nZXJcbiAgICAgIGNvbnN0IGNsYWltZWRJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgICAgIGZvciAoY29uc3QgW3BpZCwgb3RoZXJdIG9mIHRoaXMucG9pbnRlcnMpIHtcbiAgICAgICAgaWYgKHBpZCAhPT0gcC5pZCAmJiAhb3RoZXIuY29uc3VtZWQgJiYgb3RoZXIudGFyZ2V0Tm90ZUlkICE9PSBudWxsKSB7XG4gICAgICAgICAgY2xhaW1lZElkcy5hZGQob3RoZXIudGFyZ2V0Tm90ZUlkKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgICAgY29uc3QgdW5jbGFpbWVkID0gZmxpY2tDYW5kaWRhdGVzLmZpbHRlcigobikgPT4gIWNsYWltZWRJZHMuaGFzKG4uaWQpKTtcbiAgICAgIGNvbnN0IHBvb2wgPSB1bmNsYWltZWQubGVuZ3RoID4gMCA/IHVuY2xhaW1lZCA6IGZsaWNrQ2FuZGlkYXRlcztcbiAgICAgIHBvb2wuc29ydCgoYSwgYikgPT4gTWF0aC5oeXBvdChwLnggLSBhLngsIHAueSAtIGEueSkgLSBNYXRoLmh5cG90KHAueCAtIGIueCwgcC55IC0gYi55KSk7XG4gICAgICB0cmFjay50YXJnZXROb3RlSWQgPSBwb29sWzBdLmlkO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIDMuIEJvdGggbm90ZXMgYXJlIHRhcCBub3RlcyBhbmQgcGxheWVyIHRhcHBlZCBhIHdyb25nIGZ1dHVyZSBub3RlXG4gICAgZm9yIChjb25zdCBuIG9mIHRoaXMucm91bmROb3Rlcykge1xuICAgICAgaWYgKG4uY2xlYXJlZCB8fCBuLm51bWJlckluR3JvdXAgPT09IHRoaXMubmV4dE51bWJlcikgY29udGludWU7XG4gICAgICBpZiAoTWF0aC5oeXBvdChwLnggLSBuLngsIHAueSAtIG4ueSkgPD0gdGhpcy5nZXROb3RlUmFkaXVzKCkgKyAxNCkge1xuICAgICAgICB0cmFjay5jb25zdW1lZCA9IHRydWU7XG4gICAgICAgIHRoaXMuZmFpbEFuZFJlc2V0QWN0aXZlUGFpcihuLmlkLCBgXHU2QjIxXHUzMDZGICR7dGhpcy5uZXh0TnVtYmVyfSBcdTc1NkFcdTMwNkVcdTg2NzlcdTMwREFcdTMwQTJcdTMwOTJcdTU0MENcdTY2NDJcdTMwNkJcdUZGMDFgKTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUG9pbnRlckRvd25BZHZhbmNlZChwOiBQaGFzZXIuSW5wdXQuUG9pbnRlciwgdHJhY2s6IFBvaW50ZXJUcmFjayk6IHZvaWQge1xuICAgIGNvbnN0IGxlZnRBY3RpdmUgPSB0aGlzLmdldEFjdGl2ZUxhbmVOb3RlKCdsZWZ0Jyk7XG4gICAgY29uc3QgcmlnaHRBY3RpdmUgPSB0aGlzLmdldEFjdGl2ZUxhbmVOb3RlKCdyaWdodCcpO1xuICAgIGNvbnN0IHRhcFJhZGl1cyA9IHRoaXMuZ2V0VGFwSGl0UmFkaXVzKCk7XG5cbiAgICAvLyBDaGVjayBkaXJlY3QgdGFwIGhpdCBvbiBlaXRoZXIgYWN0aXZlIGxhbmUncyB0YXAgbm90ZVxuICAgIGNvbnN0IHRhcEhpdHM6IEFycmF5PHsgbm90ZTogUm91bmROb3RlOyBkOiBudW1iZXIgfT4gPSBbXTtcbiAgICBpZiAobGVmdEFjdGl2ZSAmJiBsZWZ0QWN0aXZlLnR5cGUgPT09ICd0YXAnKSB7XG4gICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChwLnggLSBsZWZ0QWN0aXZlLngsIHAueSAtIGxlZnRBY3RpdmUueSk7XG4gICAgICBpZiAoZCA8PSB0YXBSYWRpdXMpIHRhcEhpdHMucHVzaCh7IG5vdGU6IGxlZnRBY3RpdmUsIGQgfSk7XG4gICAgfVxuICAgIGlmIChyaWdodEFjdGl2ZSAmJiByaWdodEFjdGl2ZS50eXBlID09PSAndGFwJykge1xuICAgICAgY29uc3QgZCA9IE1hdGguaHlwb3QocC54IC0gcmlnaHRBY3RpdmUueCwgcC55IC0gcmlnaHRBY3RpdmUueSk7XG4gICAgICBpZiAoZCA8PSB0YXBSYWRpdXMpIHRhcEhpdHMucHVzaCh7IG5vdGU6IHJpZ2h0QWN0aXZlLCBkIH0pO1xuICAgIH1cblxuICAgIGlmICh0YXBIaXRzLmxlbmd0aCA+IDApIHtcbiAgICAgIHRhcEhpdHMuc29ydCgoYSwgYikgPT4gYS5kIC0gYi5kKTtcbiAgICAgIGNvbnN0IGNob3NlbiA9IHRhcEhpdHNbMF0ubm90ZTtcbiAgICAgIHRyYWNrLmNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgIHRyYWNrLnRhcmdldExhbmUgPSBjaG9zZW4ubGFuZSA/PyBudWxsO1xuICAgICAgdHJhY2sudGFyZ2V0Tm90ZUlkID0gY2hvc2VuLmlkO1xuICAgICAgdGhpcy5jb21wbGV0ZUFkdmFuY2VkTm90ZShjaG9zZW4pO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIEJpbmQgcG9pbnRlciB0byBsZWZ0IG9yIHJpZ2h0IGxhbmUgZm9yIGZsaWNrcyAocHJlZmVyIGRpcmVjdCBwcm94aW1pdHkgdG8gYWN0aXZlIG5vdGUsIGVsc2Ugc2NyZWVuIGhhbGYpXG4gICAgbGV0IGxhbmU6ICdsZWZ0JyB8ICdyaWdodCcgPSBwLnggPCBTVEFHRV9XIC8gMiA/ICdsZWZ0JyA6ICdyaWdodCc7XG4gICAgaWYgKGxlZnRBY3RpdmUgJiYgTWF0aC5oeXBvdChwLnggLSBsZWZ0QWN0aXZlLngsIHAueSAtIGxlZnRBY3RpdmUueSkgPD0gdGFwUmFkaXVzICsgMTApIHtcbiAgICAgIGxhbmUgPSAnbGVmdCc7XG4gICAgfSBlbHNlIGlmIChyaWdodEFjdGl2ZSAmJiBNYXRoLmh5cG90KHAueCAtIHJpZ2h0QWN0aXZlLngsIHAueSAtIHJpZ2h0QWN0aXZlLnkpIDw9IHRhcFJhZGl1cyArIDEwKSB7XG4gICAgICBsYW5lID0gJ3JpZ2h0JztcbiAgICB9XG5cbiAgICB0cmFjay50YXJnZXRMYW5lID0gbGFuZTtcbiAgICBjb25zdCBhY3RpdmVJbkxhbmUgPSBsYW5lID09PSAnbGVmdCcgPyBsZWZ0QWN0aXZlIDogcmlnaHRBY3RpdmU7XG4gICAgdHJhY2sudGFyZ2V0Tm90ZUlkID0gYWN0aXZlSW5MYW5lID8gYWN0aXZlSW5MYW5lLmlkIDogbnVsbDtcblxuICAgIC8vIElmIGFjdGl2ZSBub3RlIGluIHRoaXMgbGFuZSBpcyB0YXAgYW5kIHVzZXIgdGFwcGVkIGEgZnV0dXJlIG5vdGUgaW4gdGhpcyBsYW5lIC0+IGdlbnRsZSBudWRnZVxuICAgIGlmIChhY3RpdmVJbkxhbmUgJiYgYWN0aXZlSW5MYW5lLnR5cGUgPT09ICd0YXAnKSB7XG4gICAgICBmb3IgKGNvbnN0IG4gb2YgdGhpcy5yb3VuZE5vdGVzKSB7XG4gICAgICAgIGlmIChuLmNsZWFyZWQgfHwgbi5sYW5lICE9PSBsYW5lIHx8IG4uaWQgPT09IGFjdGl2ZUluTGFuZS5pZCkgY29udGludWU7XG4gICAgICAgIGlmIChNYXRoLmh5cG90KHAueCAtIG4ueCwgcC55IC0gbi55KSA8PSB0aGlzLmdldE5vdGVSYWRpdXMoKSArIDEwKSB7XG4gICAgICAgICAgdHJhY2suY29uc3VtZWQgPSB0cnVlO1xuICAgICAgICAgIGNvbnN0IGxhbmVOYW1lID0gbGFuZSA9PT0gJ2xlZnQnID8gJ1x1NURFNlx1MzBENFx1MzBGM1x1MzBBRicgOiAnXHU1M0YzXHU2QzM0XHU4MjcyJztcbiAgICAgICAgICB0aGlzLnRyaWdnZXJXcm9uZ0ZlZWRiYWNrKG4uaWQsIGAke2xhbmVOYW1lfVx1MzA2RVx1NkIyMVx1MzA2RiAke2FjdGl2ZUluTGFuZS5udW1iZXJJbkdyb3VwfSBcdTc1NkFcdTMwNjBcdTMwODhcdUZGMDFgKTtcbiAgICAgICAgICByZXR1cm47XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVBvaW50ZXJGbGljayhkaXI6IE5vdGVUeXBlLCB0cmFjazogUG9pbnRlclRyYWNrKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgdGhpcy50cnlIYW5kbGVBZHZhbmNlZEZsaWNrKGRpciwgdHJhY2spO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJykge1xuICAgICAgdGhpcy50cnlIYW5kbGVJbnRlcm1lZGlhdGVGbGljayhkaXIsIHRyYWNrKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgdGhpcy50cnlIYW5kbGVCZWdpbm5lckZsaWNrKGRpcik7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVNob3J0UmVsZWFzZVdpdGhvdXRGbGljayhwOiBQaGFzZXIuSW5wdXQuUG9pbnRlciwgdHJhY2s6IFBvaW50ZXJUcmFjayk6IHZvaWQge1xuICAgIGNvbnN0IHRhcFJhZGl1cyA9IHRoaXMuZ2V0VGFwSGl0UmFkaXVzKCk7XG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgY29uc3QgbGFuZSA9IHRyYWNrLnRhcmdldExhbmUgPz8gKHAueCA8IFNUQUdFX1cgLyAyID8gJ2xlZnQnIDogJ3JpZ2h0Jyk7XG4gICAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmdldEFjdGl2ZUxhbmVOb3RlKGxhbmUpO1xuICAgICAgaWYgKGFjdGl2ZSAmJiBhY3RpdmUudHlwZSAhPT0gJ3RhcCcgJiYgTWF0aC5oeXBvdChwLnggLSBhY3RpdmUueCwgcC55IC0gYWN0aXZlLnkpIDw9IHRhcFJhZGl1cykge1xuICAgICAgICB0aGlzLnRyaWdnZXJXcm9uZ0ZlZWRiYWNrKGFjdGl2ZS5pZCwgJ1x1NzdFMlx1NTM3MFx1NjVCOVx1NTQxMVx1MzA3OFx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1RkYwMScpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IGFjdGl2ZUxpc3QgPSB0aGlzLmdldEFjdGl2ZU5vdGVzRm9yQ3VycmVudFN0ZXAoKTtcbiAgICBpZiAoYWN0aXZlTGlzdC5sZW5ndGggPT09IDEpIHtcbiAgICAgIGNvbnN0IGFjdGl2ZSA9IGFjdGl2ZUxpc3RbMF07XG4gICAgICBpZiAoYWN0aXZlLnR5cGUgIT09ICd0YXAnICYmIE1hdGguaHlwb3QocC54IC0gYWN0aXZlLngsIHAueSAtIGFjdGl2ZS55KSA8PSB0YXBSYWRpdXMpIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsICdcdTc3RTJcdTUzNzBcdTY1QjlcdTU0MTFcdTMwNzhcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDEnKTtcbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAoYWN0aXZlTGlzdC5sZW5ndGggPT09IDIgJiYgdHJhY2sudGFyZ2V0Tm90ZUlkICE9PSBudWxsKSB7XG4gICAgICBjb25zdCB0YXJnZXQgPSBhY3RpdmVMaXN0LmZpbmQoKG4pID0+IG4uaWQgPT09IHRyYWNrLnRhcmdldE5vdGVJZCk7XG4gICAgICBpZiAodGFyZ2V0ICYmIHRhcmdldC50eXBlICE9PSAndGFwJyAmJiBNYXRoLmh5cG90KHAueCAtIHRhcmdldC54LCBwLnkgLSB0YXJnZXQueSkgPD0gdGFwUmFkaXVzKSB7XG4gICAgICAgIHRoaXMuZmFpbEFuZFJlc2V0QWN0aXZlUGFpcih0YXJnZXQuaWQsICdcdTc3RTJcdTUzNzBcdTY1QjlcdTU0MTFcdTMwNzhcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDFcdTMwREFcdTMwQTJcdTMwODJcdTMwNDZcdTRFMDBcdTU2REVcdTU0MENcdTY2NDJcdTMwNkJcdUZGMDEnKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHRyeUhhbmRsZUJlZ2lubmVyRmxpY2soZGlyOiBOb3RlVHlwZSk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMuZ2V0UHJpbWFyeUFjdGl2ZU5vdGUoKTtcbiAgICBpZiAoIWFjdGl2ZSkgcmV0dXJuO1xuXG4gICAgaWYgKGFjdGl2ZS50eXBlID09PSAndGFwJykge1xuICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsIGAke2FjdGl2ZS5udW1iZXJJbkdyb3VwfVx1NzU2QVx1MzA5Mlx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwOFx1MjVDRlx1RkYwOVx1RkYwMWApO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmIChhY3RpdmUudHlwZSA9PT0gZGlyKSB7XG4gICAgICB0aGlzLmNvbXBsZXRlU2luZ2xlTm90ZShhY3RpdmUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnRyaWdnZXJXcm9uZ0ZlZWRiYWNrKGFjdGl2ZS5pZCwgYCR7QVJST1dfU1lNQk9MW2FjdGl2ZS50eXBlXX0gXHU2NUI5XHU1NDExXHUzMDc4XHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjAxYCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cnlIYW5kbGVJbnRlcm1lZGlhdGVGbGljayhkaXI6IE5vdGVUeXBlLCB0cmFjazogUG9pbnRlclRyYWNrKTogdm9pZCB7XG4gICAgY29uc3QgYWN0aXZlTGlzdCA9IHRoaXMuZ2V0QWN0aXZlTm90ZXNGb3JDdXJyZW50U3RlcCgpO1xuICAgIGlmIChhY3RpdmVMaXN0Lmxlbmd0aCA9PT0gMCkgcmV0dXJuO1xuXG4gICAgLy8gU2luZ2xlIG5vdGUgc3RlcFxuICAgIGlmIChhY3RpdmVMaXN0Lmxlbmd0aCA9PT0gMSkge1xuICAgICAgY29uc3QgYWN0aXZlID0gYWN0aXZlTGlzdFswXTtcbiAgICAgIGlmIChhY3RpdmUudHlwZSA9PT0gJ3RhcCcpIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsIGAke2FjdGl2ZS5udW1iZXJJbkdyb3VwfVx1NzU2QVx1MzA5Mlx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwOFx1MjVDRlx1RkYwOVx1RkYwMWApO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoYWN0aXZlLnR5cGUgPT09IGRpcikge1xuICAgICAgICB0aGlzLmNvbXBsZXRlU2luZ2xlTm90ZShhY3RpdmUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsIGAke0FSUk9XX1NZTUJPTFthY3RpdmUudHlwZV19IFx1NjVCOVx1NTQxMVx1MzA3OFx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1RkYwMWApO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIFBhaXIgc3RlcFxuICAgIGNvbnN0IHVubG9ja2VkID0gYWN0aXZlTGlzdC5maWx0ZXIoKG4pID0+IG4uaWQgIT09IHRoaXMucGFpclBlbmRpbmc/LmZpcnN0Tm90ZUlkKTtcbiAgICBsZXQgdGFyZ2V0ID0gdW5sb2NrZWQuZmluZCgobikgPT4gbi5pZCA9PT0gdHJhY2sudGFyZ2V0Tm90ZUlkICYmIG4udHlwZSAhPT0gJ3RhcCcpO1xuICAgIGlmICghdGFyZ2V0KSB7XG4gICAgICBjb25zdCBmbGlja3MgPSB1bmxvY2tlZC5maWx0ZXIoKG4pID0+IG4udHlwZSAhPT0gJ3RhcCcpO1xuICAgICAgaWYgKGZsaWNrcy5sZW5ndGggPT09IDEpIHtcbiAgICAgICAgdGFyZ2V0ID0gZmxpY2tzWzBdO1xuICAgICAgfSBlbHNlIGlmIChmbGlja3MubGVuZ3RoID4gMSkge1xuICAgICAgICBjb25zdCBwcmVmZXJTaWRlID0gdHJhY2suc3RhcnRYIDwgU1RBR0VfVyAvIDIgPyAnbGVmdCcgOiAncmlnaHQnO1xuICAgICAgICB0YXJnZXQgPSBmbGlja3MuZmluZCgobikgPT4gbi5zaWRlID09PSBwcmVmZXJTaWRlKSA/PyBmbGlja3NbMF07XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKCF0YXJnZXQpIHtcbiAgICAgIHRoaXMuZmFpbEFuZFJlc2V0QWN0aXZlUGFpcihhY3RpdmVMaXN0WzBdLmlkLCAnXHU4Njc5XHUzMERBXHUzMEEyXHUzMDkyXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjA4XHUyNUNGXHVGRjA5XHUzMDY3XHU1NDBDXHU2NjQyXHUzMDZCXHVGRjAxJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRhcmdldC50eXBlID09PSBkaXIpIHtcbiAgICAgIHRoaXMuaGFuZGxlUGFpck5vdGVIaXQodGFyZ2V0LCB0cmFjay5wb2ludGVySWQpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmZhaWxBbmRSZXNldEFjdGl2ZVBhaXIoXG4gICAgICAgIHRhcmdldC5pZCxcbiAgICAgICAgYCR7QVJST1dfU1lNQk9MW3RhcmdldC50eXBlXX0gXHU2NUI5XHU1NDExXHVGRjAxXHUzMERBXHUzMEEyXHUzMDgyXHUzMDQ2XHU0RTAwXHU1NkRFXHU1NDBDXHU2NjQyXHUzMDZCXHVGRjAxYCxcbiAgICAgICk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB0cnlIYW5kbGVBZHZhbmNlZEZsaWNrKGRpcjogTm90ZVR5cGUsIHRyYWNrOiBQb2ludGVyVHJhY2spOiB2b2lkIHtcbiAgICBjb25zdCBsYW5lID0gdHJhY2sudGFyZ2V0TGFuZSA/PyAodHJhY2suc3RhcnRYIDwgU1RBR0VfVyAvIDIgPyAnbGVmdCcgOiAncmlnaHQnKTtcbiAgICBjb25zdCBhY3RpdmUgPSB0aGlzLmdldEFjdGl2ZUxhbmVOb3RlKGxhbmUpO1xuICAgIGlmICghYWN0aXZlKSByZXR1cm47XG5cbiAgICBjb25zdCBsYW5lTmFtZSA9IGxhbmUgPT09ICdsZWZ0JyA/ICdcdTVERTYnIDogJ1x1NTNGMyc7XG4gICAgaWYgKGFjdGl2ZS50eXBlID09PSAndGFwJykge1xuICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsIGAke2xhbmVOYW1lfSR7YWN0aXZlLm51bWJlckluR3JvdXB9XHU3NTZBXHUzMDkyXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjA4XHUyNUNGXHVGRjA5XHVGRjAxYCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKGFjdGl2ZS50eXBlID09PSBkaXIpIHtcbiAgICAgIHRoaXMuY29tcGxldGVBZHZhbmNlZE5vdGUoYWN0aXZlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy50cmlnZ2VyV3JvbmdGZWVkYmFjayhhY3RpdmUuaWQsIGAke2xhbmVOYW1lfVx1MzA2RiAke0FSUk9XX1NZTUJPTFthY3RpdmUudHlwZV19IFx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1RkYwMWApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUGFpck5vdGVIaXQobm90ZTogUm91bmROb3RlLCBwb2ludGVySWQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmIChub3RlLmNsZWFyZWQpIHJldHVybjtcblxuICAgIGlmICh0aGlzLnBhaXJQZW5kaW5nID09PSBudWxsKSB7XG4gICAgICB0aGlzLnBhaXJQZW5kaW5nID0ge1xuICAgICAgICBudW1iZXJJbkdyb3VwOiBub3RlLm51bWJlckluR3JvdXAsXG4gICAgICAgIGZpcnN0Tm90ZUlkOiBub3RlLmlkLFxuICAgICAgICBmaXJzdFBvaW50ZXJJZDogcG9pbnRlcklkLFxuICAgICAgICBlbGFwc2VkTXM6IDAsXG4gICAgICB9O1xuICAgICAgaWRvbEF1ZGlvLnBsYXlOb3RlSGl0KG5vdGUubnVtYmVySW5Hcm91cCwgbm90ZS50eXBlICE9PSAndGFwJyk7XG4gICAgICB0aGlzLnNwYXduVGFwQnVyc3Qobm90ZS54LCBub3RlLnksIDUsIFsweGZmZTg2NiwgMHhmZmZmZmZdKTtcbiAgICAgIHRoaXMucmVuZGVyQ29uc3RlbGxhdGlvbkFuZE5vdGVzKCk7XG4gICAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBTZWNvbmQgbm90ZSBvZiB0aGUgcGFpciFcbiAgICBpZiAoXG4gICAgICB0aGlzLnBhaXJQZW5kaW5nLm51bWJlckluR3JvdXAgPT09IG5vdGUubnVtYmVySW5Hcm91cCAmJlxuICAgICAgdGhpcy5wYWlyUGVuZGluZy5maXJzdE5vdGVJZCAhPT0gbm90ZS5pZFxuICAgICkge1xuICAgICAgaWYgKHRoaXMucGFpclBlbmRpbmcuZWxhcHNlZE1zIDw9IFBBSVJfU0lNVUxUQU5FT1VTX1dJTkRPV19NUykge1xuICAgICAgICBjb25zdCBmaXJzdE5vdGUgPSB0aGlzLnJvdW5kTm90ZXMuZmluZCgobikgPT4gbi5pZCA9PT0gdGhpcy5wYWlyUGVuZGluZyEuZmlyc3ROb3RlSWQpO1xuICAgICAgICB0aGlzLnBhaXJQZW5kaW5nID0gbnVsbDtcbiAgICAgICAgaWYgKGZpcnN0Tm90ZSAmJiAhZmlyc3ROb3RlLmNsZWFyZWQpIHtcbiAgICAgICAgICB0aGlzLmNvbXBsZXRlUGFpck5vdGVzKGZpcnN0Tm90ZSwgbm90ZSk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZmFpbEFuZFJlc2V0QWN0aXZlUGFpcihub3RlLmlkLCAnMjUwbXNcdThEODVcdTkwNEVcdUZGMDFcdTMwODJcdTMwNDZcdTRFMDBcdTU2REVcdTMwREFcdTMwQTJcdTU0MENcdTY2NDJcdTMwNkJcdUZGMDEnKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGZhaWxBbmRSZXNldEFjdGl2ZVBhaXIobm90ZUlkOiBudW1iZXIsIGhpbnRUZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnBhaXJQZW5kaW5nID0gbnVsbDtcbiAgICB0aGlzLnBhaXJGYWlsQ291bnQrKztcbiAgICB0aGlzLm1pc3Rha2VDb3VudCsrO1xuICAgIGlkb2xBdWRpby5wbGF5V3JvbmdJbnB1dCgpO1xuXG4gICAgLy8gR2VudGx5IHNoYWtlIGJvdGggbm90ZXMgb2YgdGhlIGFjdGl2ZSBwYWlyIGFuZCByZXNldCB0aGVtIGZvciBpbW1lZGlhdGUgcmUtaW5wdXRcbiAgICBjb25zdCBhY3RpdmVQYWlyID0gdGhpcy5nZXRBY3RpdmVOb3Rlc0ZvckN1cnJlbnRTdGVwKCk7XG4gICAgY29uc3Qgc2hha2VJZHMgPSBhY3RpdmVQYWlyLmxlbmd0aCA+IDAgPyBhY3RpdmVQYWlyLm1hcCgobikgPT4gbi5pZCkgOiBbbm90ZUlkXTtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIHNoYWtlSWRzKSB7XG4gICAgICB0aGlzLnNoYWtlTm90ZVZpc3VhbChpZCk7XG4gICAgfVxuXG4gICAgdGhpcy5zZXRNb21vUmVhY3Rpb24oaGludFRleHQpO1xuICAgIHRoaXMucmVuZGVyQ29uc3RlbGxhdGlvbkFuZE5vdGVzKCk7XG4gICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIHNoYWtlTm90ZVZpc3VhbChub3RlSWQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHZpcyA9IHRoaXMubm90ZVZpc3VhbHMuZ2V0KG5vdGVJZCk7XG4gICAgaWYgKCF2aXM/LmNvbnRhaW5lcj8uc2NlbmUpIHJldHVybjtcbiAgICB0aGlzLnR3ZWVucy5raWxsVHdlZW5zT2YodmlzLmNvbnRhaW5lcik7XG4gICAgdmlzLmNvbnRhaW5lci54ID0gdmlzLmJhc2VYO1xuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiB2aXMuY29udGFpbmVyLFxuICAgICAgeDogdmlzLmJhc2VYICsgOCxcbiAgICAgIGR1cmF0aW9uOiA0NSxcbiAgICAgIHlveW86IHRydWUsXG4gICAgICByZXBlYXQ6IDIsXG4gICAgICBvbkNvbXBsZXRlOiAoKSA9PiB7XG4gICAgICAgIGlmICh2aXMuY29udGFpbmVyPy5zY2VuZSkgdmlzLmNvbnRhaW5lci54ID0gdmlzLmJhc2VYO1xuICAgICAgfSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlcldyb25nRmVlZGJhY2sobm90ZUlkOiBudW1iZXIsIGhpbnRUZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLm1pc3Rha2VDb3VudCsrO1xuICAgIGlkb2xBdWRpby5wbGF5V3JvbmdJbnB1dCgpO1xuICAgIHRoaXMuc2hha2VOb3RlVmlzdWFsKG5vdGVJZCk7XG4gICAgdGhpcy5zZXRNb21vUmVhY3Rpb24oaGludFRleHQpO1xuICB9XG5cbiAgcHJpdmF0ZSBzcGF3bkhpdEZlZWRiYWNrKG5vdGU6IFJvdW5kTm90ZSwgbGFiZWw6IHN0cmluZywgY29sb3JzOiBudW1iZXJbXSk6IHZvaWQge1xuICAgIHRoaXMuc3Bhd25UYXBCdXJzdChub3RlLngsIG5vdGUueSwgOSwgY29sb3JzKTtcbiAgICBjb25zdCBva1R4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChub3RlLngsIG5vdGUueSAtIDEwLCBsYWJlbCwge1xuICAgICAgICBmb250RmFtaWx5OiBGT05UX0RJU1BMQVksXG4gICAgICAgIGZvbnRTaXplOiAnMjNweCcsXG4gICAgICAgIGNvbG9yOiBjb2xvcnNbMF0gPT09IDB4NWNlNmZmID8gJyM4MGYwZmYnIDogJyNmZmU5NjYnLFxuICAgICAgICBzdHJva2U6ICcjMzMwNjJiJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDE0MClcbiAgICAgIC5zZXRTY2FsZSgwLjcpO1xuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiBva1R4dCxcbiAgICAgIHk6IG5vdGUueSAtIDQ2LFxuICAgICAgc2NhbGU6IDEuMDUsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIGR1cmF0aW9uOiAzNjAsXG4gICAgICBlYXNlOiAnQ3ViaWMuZWFzZU91dCcsXG4gICAgICBvbkNvbXBsZXRlOiAoKSA9PiBva1R4dC5kZXN0cm95KCksXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIGJvdW5jZU1vbW9BbmRWaWV3ZXJzKGNvbW1lbnRQb29sOiBzdHJpbmdbXSwgc2hvdWxkUG9zdENvbW1lbnQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdGhpcy5tb21vLFxuICAgICAgc2NhbGVYOiAwLjU1LFxuICAgICAgc2NhbGVZOiAwLjU0LFxuICAgICAgZHVyYXRpb246IDc1LFxuICAgICAgeW95bzogdHJ1ZSxcbiAgICAgIGVhc2U6ICdRdWFkLmVhc2VPdXQnLFxuICAgIH0pO1xuICAgIHRoaXMudmlld2VyQ291bnQgKz0gMiArIE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDUpO1xuICAgIHRoaXMudmlld2VyQ291bnRUZXh0LnNldFRleHQoYFx1RDgzRFx1REM0MSAke3RoaXMudmlld2VyQ291bnQudG9Mb2NhbGVTdHJpbmcoKX1gKTtcbiAgICBpZiAoc2hvdWxkUG9zdENvbW1lbnQpIHtcbiAgICAgIHRoaXMucHVzaFZpZXdlckNvbW1lbnQoY29tbWVudFBvb2xbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogY29tbWVudFBvb2wubGVuZ3RoKV0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY29tcGxldGVTaW5nbGVOb3RlKG5vdGU6IFJvdW5kTm90ZSk6IHZvaWQge1xuICAgIGlmIChub3RlLmNsZWFyZWQpIHJldHVybjtcbiAgICBub3RlLmNsZWFyZWQgPSB0cnVlO1xuICAgIHRoaXMudG90YWxDbGVhcmVkTm90ZXMrKztcblxuICAgIGNvbnN0IGlzRmxpY2sgPSBub3RlLnR5cGUgIT09ICd0YXAnO1xuICAgIGlkb2xBdWRpby5wbGF5Tm90ZUhpdChub3RlLm51bWJlckluR3JvdXAsIGlzRmxpY2spO1xuXG4gICAgY29uc3QgYnVyc3RDb2xvcnMgPSBpc0ZsaWNrXG4gICAgICA/IFsweDVjZTZmZiwgMHhmZmU4NjYsIDB4ZmZmZmZmXVxuICAgICAgOiBbMHhmZjc1YmUsIDB4ZmZlODY2LCAweGZmZmZmZl07XG4gICAgdGhpcy5zcGF3bkhpdEZlZWRiYWNrKG5vdGUsIGlzRmxpY2sgPyAnTklDRSEnIDogJ09LIScsIGJ1cnN0Q29sb3JzKTtcbiAgICB0aGlzLmJvdW5jZU1vbW9BbmRWaWV3ZXJzKFxuICAgICAgaXNGbGljayA/IEZMSUNLX0NPTU1FTlRTIDogSElUX0NPTU1FTlRTLFxuICAgICAgaXNGbGljayB8fCBub3RlLm51bWJlckluR3JvdXAgPT09IDQgfHwgbm90ZS5udW1iZXJJbkdyb3VwID09PSA3LFxuICAgICk7XG5cbiAgICB0aGlzLmRlc3Ryb3lOb3RlVmlzdWFsKG5vdGUuaWQpO1xuICAgIHRoaXMubmV4dE51bWJlcisrO1xuXG4gICAgaWYgKHRoaXMubmV4dE51bWJlciA+IE5PVEVTX1BFUl9ST1VORCkge1xuICAgICAgdGhpcy5maW5pc2hDdXJyZW50Um91bmQoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICB0aGlzLnJlbmRlckNvbnN0ZWxsYXRpb25BbmROb3RlcygpO1xuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBjb21wbGV0ZVBhaXJOb3Rlcyhub3RlQTogUm91bmROb3RlLCBub3RlQjogUm91bmROb3RlKTogdm9pZCB7XG4gICAgbm90ZUEuY2xlYXJlZCA9IHRydWU7XG4gICAgbm90ZUIuY2xlYXJlZCA9IHRydWU7XG4gICAgdGhpcy50b3RhbENsZWFyZWROb3RlcyArPSAyO1xuXG4gICAgY29uc3QgYW55RmxpY2sgPSBub3RlQS50eXBlICE9PSAndGFwJyB8fCBub3RlQi50eXBlICE9PSAndGFwJztcbiAgICBpZG9sQXVkaW8ucGxheU5vdGVIaXQobm90ZUEubnVtYmVySW5Hcm91cCwgYW55RmxpY2spO1xuXG4gICAgdGhpcy5zcGF3bkhpdEZlZWRiYWNrKG5vdGVBLCAnUEFJUiEnLCBbMHhmZmU4NjYsIDB4ZmY3NWJlLCAweDVjZTZmZl0pO1xuICAgIHRoaXMuc3Bhd25IaXRGZWVkYmFjayhub3RlQiwgJ1BBSVIhJywgWzB4NWNlNmZmLCAweGZmZTg2NiwgMHhmZjc1YmVdKTtcbiAgICB0aGlzLmJvdW5jZU1vbW9BbmRWaWV3ZXJzKFBBSVJfQ09NTUVOVFMsIHRydWUpO1xuXG4gICAgdGhpcy5kZXN0cm95Tm90ZVZpc3VhbChub3RlQS5pZCk7XG4gICAgdGhpcy5kZXN0cm95Tm90ZVZpc3VhbChub3RlQi5pZCk7XG4gICAgdGhpcy5uZXh0TnVtYmVyKys7XG5cbiAgICBpZiAodGhpcy5uZXh0TnVtYmVyID4gTk9URVNfUEVSX1JPVU5EKSB7XG4gICAgICB0aGlzLmZpbmlzaEN1cnJlbnRSb3VuZCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyQ29uc3RlbGxhdGlvbkFuZE5vdGVzKCk7XG4gICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIGNvbXBsZXRlQWR2YW5jZWROb3RlKG5vdGU6IFJvdW5kTm90ZSk6IHZvaWQge1xuICAgIGlmIChub3RlLmNsZWFyZWQpIHJldHVybjtcbiAgICBub3RlLmNsZWFyZWQgPSB0cnVlO1xuICAgIHRoaXMudG90YWxDbGVhcmVkTm90ZXMrKztcblxuICAgIGNvbnN0IGlzTGVmdCA9IG5vdGUubGFuZSA9PT0gJ2xlZnQnO1xuICAgIGNvbnN0IGlzRmxpY2sgPSBub3RlLnR5cGUgIT09ICd0YXAnO1xuICAgIGlkb2xBdWRpby5wbGF5Tm90ZUhpdChub3RlLm51bWJlckluR3JvdXAsIGlzRmxpY2spO1xuXG4gICAgY29uc3QgYnVyc3RDb2xvcnMgPSBpc0xlZnRcbiAgICAgID8gWzB4ZmY3NWJlLCAweGZmZTg2NiwgMHhmZmZmZmZdXG4gICAgICA6IFsweDVjZTZmZiwgMHhmZmU4NjYsIDB4ZmZmZmZmXTtcbiAgICB0aGlzLnNwYXduSGl0RmVlZGJhY2sobm90ZSwgaXNGbGljayA/ICdOSUNFIScgOiAnT0shJywgYnVyc3RDb2xvcnMpO1xuICAgIHRoaXMuYm91bmNlTW9tb0FuZFZpZXdlcnMoXG4gICAgICBpc0ZsaWNrID8gRkxJQ0tfQ09NTUVOVFMgOiBISVRfQ09NTUVOVFMsXG4gICAgICBpc0ZsaWNrIHx8IG5vdGUubnVtYmVySW5Hcm91cCA9PT0gNCB8fCBub3RlLm51bWJlckluR3JvdXAgPT09IDgsXG4gICAgKTtcblxuICAgIHRoaXMuZGVzdHJveU5vdGVWaXN1YWwobm90ZS5pZCk7XG5cbiAgICBpZiAoaXNMZWZ0KSB7XG4gICAgICB0aGlzLmxlZnROZXh0TnVtYmVyKys7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmlnaHROZXh0TnVtYmVyKys7XG4gICAgfVxuXG4gICAgLy8gU3RvcCBPTkxZIHdoZW4gQk9USCBsZWZ0ICgxLi44KSBBTkQgcmlnaHQgKDEuLjgpIGFyZSBjb21wbGV0ZWx5IGZpbmlzaGVkIVxuICAgIGlmICh0aGlzLmxlZnROZXh0TnVtYmVyID4gTk9URVNfUEVSX1JPVU5EICYmIHRoaXMucmlnaHROZXh0TnVtYmVyID4gTk9URVNfUEVSX1JPVU5EKSB7XG4gICAgICB0aGlzLmZpbmlzaEN1cnJlbnRSb3VuZCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIElmIG9uZSBzaWRlIGp1c3QgZmluaXNoZWQgd2hpbGUgdGhlIG90aGVyIGlzIHN0aWxsIGdvaW5nLCBjZWxlYnJhdGUgd2l0aG91dCBzdG9wcGluZyFcbiAgICBpZiAoaXNMZWZ0ICYmIHRoaXMubGVmdE5leHROdW1iZXIgPiBOT1RFU19QRVJfUk9VTkQpIHtcbiAgICAgIHRoaXMuc2V0TW9tb1JlYWN0aW9uKCdcdTVERTZcdTMwRDRcdTMwRjNcdTMwQUZcdTVCOENcdTRFODZcdUZGMDFcdTUzRjNcdTZDMzRcdTgyNzJcdTMwODJcdTMwRTlcdTMwQjlcdTMwQzhcdTMwQjlcdTMwRDFcdTMwRkNcdTMwQzhcdTI2NkEnLCAnbW9tb19zbWlsZScpO1xuICAgICAgdGhpcy5zcGF3bkxhbmVDbGVhclBvcChTVEFHRV9XICogMC4yNSwgNDUwLCAnXHU1REU2IENMRUFSIScsICcjZmY5OWQ2Jyk7XG4gICAgfSBlbHNlIGlmICghaXNMZWZ0ICYmIHRoaXMucmlnaHROZXh0TnVtYmVyID4gTk9URVNfUEVSX1JPVU5EKSB7XG4gICAgICB0aGlzLnNldE1vbW9SZWFjdGlvbignXHU1M0YzXHU2QzM0XHU4MjcyXHU1QjhDXHU0RTg2XHVGRjAxXHU1REU2XHUzMEQ0XHUzMEYzXHUzMEFGXHUzMDgyXHUzMEU5XHUzMEI5XHUzMEM4XHUzMEI5XHUzMEQxXHUzMEZDXHUzMEM4XHUyNjZBJywgJ21vbW9fc21pbGUnKTtcbiAgICAgIHRoaXMuc3Bhd25MYW5lQ2xlYXJQb3AoU1RBR0VfVyAqIDAuNzUsIDQ1MCwgJ1x1NTNGMyBDTEVBUiEnLCAnIzdjZThmZicpO1xuICAgIH1cblxuICAgIHRoaXMucmVuZGVyQ29uc3RlbGxhdGlvbkFuZE5vdGVzKCk7XG4gICAgdGhpcy5zeW5jSGFuZGxlKCk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduTGFuZUNsZWFyUG9wKHg6IG51bWJlciwgeTogbnVtYmVyLCB0ZXh0OiBzdHJpbmcsIGNvbG9yOiBzdHJpbmcpOiB2b2lkIHtcbiAgICBjb25zdCB0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KHgsIHksIHRleHQsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcyNnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yLFxuICAgICAgICBzdHJva2U6ICcjMmMwNzI2JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDE0NSlcbiAgICAgIC5zZXRTY2FsZSgwLjYpO1xuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiB0LFxuICAgICAgeTogeSAtIDQwLFxuICAgICAgc2NhbGU6IDEuMDUsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIGR1cmF0aW9uOiA3NTAsXG4gICAgICBlYXNlOiAnQ3ViaWMuZWFzZU91dCcsXG4gICAgICBvbkNvbXBsZXRlOiAoKSA9PiB0LmRlc3Ryb3koKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoQ3VycmVudFJvdW5kKCk6IHZvaWQge1xuICAgIC8vIEZyZWV6ZSBwdXJlIHBsYXkgdGltZSBpbW1lZGlhdGVseVxuICAgIGNvbnN0IGxhcCA9IHJvdW5kVGltZVNlYyh0aGlzLnJvdW5kVGltZVNlYyk7XG4gICAgdGhpcy5sYXBUaW1lcy5wdXNoKGxhcCk7XG4gICAgdGhpcy50aW1lclRleHQuc2V0VGV4dChgJHtsYXAudG9GaXhlZCgyKX0gXHU3OUQyYCk7XG4gICAgdGhpcy5wYWlyUGVuZGluZyA9IG51bGw7XG5cbiAgICAvLyBVcGRhdGUgbGFwIHBpbGwgaW4gSFVEXG4gICAgY29uc3QgbGFwVHh0ID0gdGhpcy5sYXBUZXh0c1t0aGlzLnJvdW5kSW5kZXhdO1xuICAgIGlmIChsYXBUeHQ/LnNjZW5lKSB7XG4gICAgICBsYXBUeHQuc2V0VGV4dChgJHt0aGlzLnJvdW5kSW5kZXggKyAxfVx1NTZERVx1NzZFRTogJHtsYXAudG9GaXhlZCgyKX1cdTc5RDJgKTtcbiAgICAgIGxhcFR4dC5zZXRDb2xvcignI2ZmZTg3NScpO1xuICAgIH1cblxuICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5jbGVhcigpO1xuICAgIHRoaXMuY2xlYXJBbGxOb3RlVmlzdWFscygpO1xuXG4gICAgdGhpcy5waGFzZSA9ICdyb3VuZF9jbGVhcic7XG4gICAgdGhpcy5waGFzZVRpbWVyID0gMDtcblxuICAgIGNvbnN0IHJvdW5kTnVtID0gdGhpcy5yb3VuZEluZGV4ICsgMTtcbiAgICBpZG9sQXVkaW8ucGxheVJvdW5kQ2xlYXIocm91bmROdW0pO1xuICAgIHRoaXMuc3Bhd25DaGVlclNwYXJrbGVzKDIyKTtcblxuICAgIC8vIE1vbW8gc2hvcnQgY2VsZWJyYXRvcnkgcmVhY3Rpb24gKyBleHByZXNzaW9uIHN3YXAgKHNtaWxlIC8ga2lzcylcbiAgICBjb25zdCBmYXN0VGhyZXNob2xkID0gdGhpcy5kaWZmaWN1bHR5ID09PSAnYWR2YW5jZWQnID8gOC41IDogdGhpcy5kaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJyA/IDYuNSA6IDQuNTtcbiAgICBjb25zdCBmYXN0ID0gbGFwIDw9IGZhc3RUaHJlc2hvbGQ7XG4gICAgY29uc3QgcG9zZTogJ21vbW9fc21pbGUnIHwgJ21vbW9fa2lzcycgPSByb3VuZE51bSA9PT0gVE9UQUxfUk9VTkRTIHx8IGZhc3QgPyAnbW9tb19raXNzJyA6ICdtb21vX3NtaWxlJztcbiAgICBjb25zdCByZWFjdGlvbnMgPVxuICAgICAgcm91bmROdW0gPT09IFRPVEFMX1JPVU5EU1xuICAgICAgICA/IFsnM1x1NTZERVx1MzBENVx1MzBBM1x1MzBDQlx1MzBDM1x1MzBCN1x1MzBFNVx1RkYwMVx1NjcwMFx1OUFEOFx1MzA2MFx1MzA2M1x1MzA1Rlx1MzA4OFx1MzAxQ1x1RkYwMScsICdcdTMwNUNcdTMwOTNcdTMwNzZcdTMwQUZcdTMwRUFcdTMwQTJcdUZGMDFcdTMwN0ZcdTMwOTNcdTMwNkFcdTU5MjdcdTU5N0RcdTMwNERcdTMwRkNcdTI2NkEnXVxuICAgICAgICA6IGZhc3RcbiAgICAgICAgICA/IFsnXHUzMDZGXHUzMDg0XHUzMDQ0XHUzMDFDXHVGRjAxXHU3OTVFXHUzMEVBXHUzMEEyXHUzMEFGXHUzMEI3XHUzMEU3XHUzMEYzXHUyNjA2JywgJ1x1MzA1OVx1MzA1NFx1MzBGQ1x1MzA0NFx1MzA2M1x1RkYwMVx1MzA4MVx1MzA2M1x1MzA2MVx1MzA4M1x1OTAxRlx1MzA0NFx1MzA4OFx1MjY2QSddXG4gICAgICAgICAgOiBbJ1x1MzA4NFx1MzA2M1x1MzA1Rlx1MzBGQ1x1RkYwMVx1MzBDQVx1MzBBNFx1MzBCOVx1NTNDRFx1NUZEQ1x1MjY2QScsICdcdTMwNDRcdTMwNDRcdTYxMUZcdTMwNThcdTMwMUNcdUZGMDFcdTZCMjFcdTMwODJcdTMwNDRcdTMwNjNcdTMwNEZcdTMwODhcdTMwRkNcdTI2MDYnXTtcbiAgICBjb25zdCBtc2cgPSByZWFjdGlvbnNbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogcmVhY3Rpb25zLmxlbmd0aCldO1xuICAgIHRoaXMuc2V0TW9tb1JlYWN0aW9uKG1zZywgcG9zZSk7XG5cbiAgICAvLyBQb3AgbGFwIGJhbm5lciBhYm92ZSBNb21vJ3MgaGVhZCBzbyBoZXIgc21pbGUva2lzcyBleHByZXNzaW9uIHN0YXlzIGZ1bGx5IHZpc2libGVcbiAgICB0aGlzLmNlbnRlckJhbm5lci5zZXRZKDI4Mik7XG4gICAgdGhpcy5jZW50ZXJTdWJCYW5uZXIuc2V0WSgzNDYpO1xuICAgIGNvbnN0IHN1Yk1zZyA9XG4gICAgICByb3VuZE51bSA8IFRPVEFMX1JPVU5EU1xuICAgICAgICA/IGBcdTZCMjFcdTMwNkZcdTdCMkMke3JvdW5kTnVtICsgMX1cdTU2REVcdUZGMDFgXG4gICAgICAgIDogJzNcdTU2REVcdTdENDJcdTRFODZcdUZGMDFcdTdENTBcdTY3OUNcdTc2N0FcdTg4NjhcdTMwNzhcdTI2NkEnO1xuICAgIHRoaXMucG9wQmFubmVyKGAke2xhcC50b0ZpeGVkKDIpfVx1NzlEMlx1RkYwMWAsIGAke3JvdW5kTnVtfVx1NTZERVx1NzZFRVx1MzBBRlx1MzBFQVx1MzBBMlx1MzBGQiR7c3ViTXNnfWApO1xuXG4gICAgLy8gVmlld2VyIGNlbGVicmF0aW9uIGJ1cnN0XG4gICAgdGhpcy5wdXNoVmlld2VyQ29tbWVudChDTEVBUl9DT01NRU5UU1tNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBDTEVBUl9DT01NRU5UUy5sZW5ndGgpXSk7XG4gICAgdGhpcy52aWV3ZXJDb3VudCArPSAxOCArIE1hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIDIwKTtcbiAgICB0aGlzLnZpZXdlckNvdW50VGV4dC5zZXRUZXh0KGBcdUQ4M0RcdURDNDEgJHt0aGlzLnZpZXdlckNvdW50LnRvTG9jYWxlU3RyaW5nKCl9YCk7XG5cbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ29Ub1Jlc3VsdHMoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZmluaXNoZWQpIHJldHVybjtcbiAgICB0aGlzLmZpbmlzaGVkID0gdHJ1ZTtcbiAgICBjb25zdCB0b3RhbCA9IHJvdW5kVGltZVNlYyh0aGlzLmxhcFRpbWVzLnJlZHVjZSgoYSwgYikgPT4gYSArIGIsIDApKTtcbiAgICBjb25zdCBzdGF0czogUnVuU3RhdHMgPSB7XG4gICAgICBkaWZmaWN1bHR5OiB0aGlzLmRpZmZpY3VsdHksXG4gICAgICBsYXBUaW1lczogWy4uLnRoaXMubGFwVGltZXNdLFxuICAgICAgdG90YWxUaW1lU2VjOiB0b3RhbCxcbiAgICAgIG1pc3Rha2VDb3VudDogdGhpcy5taXN0YWtlQ291bnQsXG4gICAgfTtcbiAgICB0aGlzLnNjZW5lLnN0YXJ0KCdSZXN1bHRTY2VuZScsIHsgc3RhdHMgfSk7XG4gIH1cblxuICBwcml2YXRlIHBvcEJhbm5lcihtYWluVGV4dDogc3RyaW5nLCBzdWJUZXh0OiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnR3ZWVucy5raWxsVHdlZW5zT2YodGhpcy5jZW50ZXJCYW5uZXIpO1xuICAgIHRoaXMuY2VudGVyQmFubmVyLnNldFRleHQobWFpblRleHQpLnNldFZpc2libGUodHJ1ZSkuc2V0U2NhbGUoMC40OCkuc2V0QWxwaGEoMSk7XG4gICAgdGhpcy5jZW50ZXJTdWJCYW5uZXIuc2V0VGV4dChzdWJUZXh0KS5zZXRWaXNpYmxlKEJvb2xlYW4oc3ViVGV4dCkpLnNldEFscGhhKDEpO1xuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiB0aGlzLmNlbnRlckJhbm5lcixcbiAgICAgIHNjYWxlOiAxLFxuICAgICAgZHVyYXRpb246IDIwMCxcbiAgICAgIGVhc2U6ICdCYWNrLmVhc2VPdXQnLFxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVOb3RlVmlzdWFsKG5vdGU6IFJvdW5kTm90ZSk6IE5vdGVWaXN1YWwge1xuICAgIGNvbnN0IHJhZGl1cyA9IHRoaXMuZ2V0Tm90ZVJhZGl1cygpO1xuICAgIGNvbnN0IGNvbnRhaW5lciA9IHRoaXMuYWRkXG4gICAgICAuY29udGFpbmVyKG5vdGUueCwgbm90ZS55KVxuICAgICAgLnNldERlcHRoKDUwICsgKE5PVEVTX1BFUl9ST1VORCAtIG5vdGUubnVtYmVySW5Hcm91cCkpO1xuICAgIGNvbnN0IGdsb3dHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGNvbnN0IGJvZHlHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGNvbnN0IGlzVGFwID0gbm90ZS50eXBlID09PSAndGFwJztcblxuICAgIC8vIERldGVybWluZSBmaWxsL3JpbSBwYWxldHRlIGJhc2VkIG9uIG1vZGUgJiBsYW5lXG4gICAgbGV0IGZpbGxDb2xvciA9IGlzVGFwID8gMHhmZjRkYTYgOiAweDFjYjJlODtcbiAgICBsZXQgcmltQ29sb3IgPSBpc1RhcCA/IDB4ZmZmMGE2IDogMHhmZmU4NjY7XG4gICAgbGV0IHN0cm9rZUhleCA9ICcjOWUwYjU4JztcbiAgICBsZXQgYmFkZ2VDb2xvciA9IGlzVGFwID8gMHhmZmU4NjYgOiAweGZmM2I5YTtcbiAgICBsZXQgYmFkZ2VUZXh0Q29sb3IgPSBpc1RhcCA/ICcjYzQwZTY4JyA6ICcjZmZmZmZmJztcblxuICAgIGlmICh0aGlzLmRpZmZpY3VsdHkgPT09ICdhZHZhbmNlZCcpIHtcbiAgICAgIGlmIChub3RlLmxhbmUgPT09ICdsZWZ0Jykge1xuICAgICAgICAvLyBMZWZ0IGxhbmU6IGFsd2F5cyBQaW5rIGZhbWlseVxuICAgICAgICBmaWxsQ29sb3IgPSBpc1RhcCA/IDB4ZmY0ZGE2IDogMHhkNjFlN2U7XG4gICAgICAgIHJpbUNvbG9yID0gMHhmZmNjZTg7XG4gICAgICAgIHN0cm9rZUhleCA9ICcjOGEwYTRkJztcbiAgICAgICAgYmFkZ2VDb2xvciA9IGlzVGFwID8gMHhmZmU4NjYgOiAweGZmNzViZTtcbiAgICAgICAgYmFkZ2VUZXh0Q29sb3IgPSBpc1RhcCA/ICcjYTgwYzVjJyA6ICcjZmZmZmZmJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIFJpZ2h0IGxhbmU6IGFsd2F5cyBBcXVhL0N5YW4gZmFtaWx5XG4gICAgICAgIGZpbGxDb2xvciA9IGlzVGFwID8gMHgxY2IyZTggOiAweDBlODRjNDtcbiAgICAgICAgcmltQ29sb3IgPSAweGI4ZjRmZjtcbiAgICAgICAgc3Ryb2tlSGV4ID0gJyMwNzRkNzgnO1xuICAgICAgICBiYWRnZUNvbG9yID0gaXNUYXAgPyAweGZmZTg2NiA6IDB4MzhkOWZmO1xuICAgICAgICBiYWRnZVRleHRDb2xvciA9IGlzVGFwID8gJyMwYTUyN2EnIDogJyMwODI1M2EnO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAobm90ZS5pc1BhaXIpIHtcbiAgICAgIC8vIEludGVybWVkaWF0ZSByYWluYm93IHBhaXIgcmltIGFjY2VudFxuICAgICAgcmltQ29sb3IgPSAweGZmZTg2NjtcbiAgICB9XG5cbiAgICBib2R5R2Z4LmZpbGxTdHlsZShmaWxsQ29sb3IsIDAuOTYpO1xuICAgIGJvZHlHZnguZmlsbENpcmNsZSgwLCAwLCByYWRpdXMpO1xuICAgIGJvZHlHZngubGluZVN0eWxlKG5vdGUuaXNQYWlyID8gNC41IDogMy44LCByaW1Db2xvciwgMSk7XG4gICAgYm9keUdmeC5zdHJva2VDaXJjbGUoMCwgMCwgcmFkaXVzKTtcbiAgICBib2R5R2Z4LmxpbmVTdHlsZSgyLCAweGZmZmZmZiwgMC43OCk7XG4gICAgYm9keUdmeC5zdHJva2VDaXJjbGUoMCwgMCwgcmFkaXVzIC0gNS41KTtcblxuICAgIGlmIChpc1RhcCkge1xuICAgICAgYm9keUdmeC5maWxsU3R5bGUoMHhmZmZmZmYsIDAuMyk7XG4gICAgICBib2R5R2Z4LmZpbGxFbGxpcHNlKC1yYWRpdXMgKiAwLjI2LCAtcmFkaXVzICogMC40MiwgcmFkaXVzICogMC41NiwgcmFkaXVzICogMC4yOCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZHJhd0JvbGRBcnJvdyhib2R5R2Z4LCBub3RlLnR5cGUsIHJhZGl1cyAvIDQyKTtcbiAgICB9XG5cbiAgICBjb25zdCBudW1Gb250U2l6ZSA9IE1hdGgucm91bmQocmFkaXVzICogMS4wNCk7XG4gICAgY29uc3QgY2VudGVyVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAxLCBpc1RhcCA/IGAke25vdGUubnVtYmVySW5Hcm91cH1gIDogJycsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9ESVNQTEFZLFxuICAgICAgICBmb250U2l6ZTogYCR7bnVtRm9udFNpemV9cHhgLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgc3Ryb2tlOiBzdHJva2VIZXgsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNixcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICAvLyBUb3AtbGVmdCBiYWRnZTogXHUyNUNGIGZvciBUYXAsIGNsZWFyIG51bWJlciAoMS4uOCkgZm9yIEZsaWNrXG4gICAgY29uc3QgYmFkZ2VPZmZzZXQgPSBNYXRoLnJvdW5kKHJhZGl1cyAqIDAuNjcpO1xuICAgIGNvbnN0IGJhZGdlUiA9IE1hdGgucm91bmQocmFkaXVzICogKGlzVGFwID8gMC4zNSA6IDAuNDMpKTtcbiAgICBjb25zdCBiYWRnZUNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigtYmFkZ2VPZmZzZXQsIC1iYWRnZU9mZnNldCk7XG4gICAgY29uc3QgYmFkZ2VDaXJjbGUgPSB0aGlzLmFkZFxuICAgICAgLmNpcmNsZSgwLCAwLCBiYWRnZVIsIGJhZGdlQ29sb3IsIDEpXG4gICAgICAuc2V0U3Ryb2tlU3R5bGUoMi4yLCAweGZmZmZmZik7XG4gICAgY29uc3QgYmFkZ2VUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIGlzVGFwID8gJ1x1MjVDRicgOiBgJHtub3RlLm51bWJlckluR3JvdXB9YCwge1xuICAgICAgICBmb250RmFtaWx5OiBGT05UX0RJU1BMQVksXG4gICAgICAgIGZvbnRTaXplOiBgJHtNYXRoLnJvdW5kKGJhZGdlUiAqIChpc1RhcCA/IDAuOTIgOiAxLjE1KSl9cHhgLFxuICAgICAgICBjb2xvcjogYmFkZ2VUZXh0Q29sb3IsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgIGJhZGdlQ29udGFpbmVyLmFkZChbYmFkZ2VDaXJjbGUsIGJhZGdlVGV4dF0pO1xuXG4gICAgY29udGFpbmVyLmFkZChbZ2xvd0dmeCwgYm9keUdmeCwgY2VudGVyVGV4dCwgYmFkZ2VDb250YWluZXJdKTtcbiAgICBjb25zdCB2aXN1YWw6IE5vdGVWaXN1YWwgPSB7XG4gICAgICBjb250YWluZXIsXG4gICAgICBnbG93R2Z4LFxuICAgICAgYm9keUdmeCxcbiAgICAgIGNlbnRlclRleHQsXG4gICAgICBiYWRnZUNvbnRhaW5lcixcbiAgICAgIG5vdGVJZDogbm90ZS5pZCxcbiAgICAgIGJhc2VYOiBub3RlLngsXG4gICAgICBiYXNlWTogbm90ZS55LFxuICAgICAgcmFkaXVzLFxuICAgIH07XG4gICAgdGhpcy5ub3RlVmlzdWFscy5zZXQobm90ZS5pZCwgdmlzdWFsKTtcbiAgICByZXR1cm4gdmlzdWFsO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qm9sZEFycm93KGc6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcywgZGlyOiBOb3RlVHlwZSwgc2NhbGU6IG51bWJlcik6IHZvaWQge1xuICAgIGxldCBhbmdsZSA9IDA7XG4gICAgaWYgKGRpciA9PT0gJ2Rvd24nKSBhbmdsZSA9IE1hdGguUEkgLyAyO1xuICAgIGVsc2UgaWYgKGRpciA9PT0gJ2xlZnQnKSBhbmdsZSA9IE1hdGguUEk7XG4gICAgZWxzZSBpZiAoZGlyID09PSAndXAnKSBhbmdsZSA9IC1NYXRoLlBJIC8gMjtcblxuICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKGFuZ2xlKTtcbiAgICBjb25zdCBzaW4gPSBNYXRoLnNpbihhbmdsZSk7XG4gICAgY29uc3Qgcm90ID0gKHg6IG51bWJlciwgeTogbnVtYmVyKTogW251bWJlciwgbnVtYmVyXSA9PiBbXG4gICAgICAoeCAqIGNvcyAtIHkgKiBzaW4pICogc2NhbGUsXG4gICAgICAoeCAqIHNpbiArIHkgKiBjb3MpICogc2NhbGUsXG4gICAgXTtcblxuICAgIGNvbnN0IHBvbHk6IEFycmF5PFtudW1iZXIsIG51bWJlcl0+ID0gW1xuICAgICAgWy0xOSwgLTddLFxuICAgICAgWzIsIC03XSxcbiAgICAgIFsyLCAtMTddLFxuICAgICAgWzIxLCAwXSxcbiAgICAgIFsyLCAxN10sXG4gICAgICBbMiwgN10sXG4gICAgICBbLTE5LCA3XSxcbiAgICBdLm1hcCgoW3gsIHldKSA9PiByb3QoeCwgeSkpO1xuXG4gICAgZy5maWxsU3R5bGUoMHhmZmZmZmYsIDEpO1xuICAgIGcubGluZVN0eWxlKDMuNSwgMHgwOTQ1NzAsIDEpO1xuICAgIGcuYmVnaW5QYXRoKCk7XG4gICAgZy5tb3ZlVG8ocG9seVswXVswXSwgcG9seVswXVsxXSk7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPCBwb2x5Lmxlbmd0aDsgaSsrKSB7XG4gICAgICBnLmxpbmVUbyhwb2x5W2ldWzBdLCBwb2x5W2ldWzFdKTtcbiAgICB9XG4gICAgZy5jbG9zZVBhdGgoKTtcbiAgICBnLmZpbGxQYXRoKCk7XG4gICAgZy5zdHJva2VQYXRoKCk7XG4gIH1cblxuICBwcml2YXRlIGRlc3Ryb3lOb3RlVmlzdWFsKG5vdGVJZDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgdiA9IHRoaXMubm90ZVZpc3VhbHMuZ2V0KG5vdGVJZCk7XG4gICAgaWYgKCF2KSByZXR1cm47XG4gICAgdi5jb250YWluZXIuZGVzdHJveSh0cnVlKTtcbiAgICB0aGlzLm5vdGVWaXN1YWxzLmRlbGV0ZShub3RlSWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhckFsbE5vdGVWaXN1YWxzKCk6IHZvaWQge1xuICAgIGZvciAoY29uc3QgaWQgb2YgQXJyYXkuZnJvbSh0aGlzLm5vdGVWaXN1YWxzLmtleXMoKSkpIHtcbiAgICAgIHRoaXMuZGVzdHJveU5vdGVWaXN1YWwoaWQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1JhaW5ib3dMaW5rKGF4OiBudW1iZXIsIGF5OiBudW1iZXIsIGJ4OiBudW1iZXIsIGJ5OiBudW1iZXIsIGlzQWN0aXZlOiBib29sZWFuKTogdm9pZCB7XG4gICAgY29uc3QgZHggPSBieCAtIGF4O1xuICAgIGNvbnN0IGR5ID0gYnkgLSBheTtcbiAgICBjb25zdCBsZW4gPSBNYXRoLmh5cG90KGR4LCBkeSkgfHwgMTtcbiAgICAvLyBOb3JtYWwgdmVjdG9yIHBlcnBlbmRpY3VsYXIgdG8gcGFpciBsaW5lXG4gICAgY29uc3QgbnggPSAtZHkgLyBsZW47XG4gICAgY29uc3QgbnkgPSBkeCAvIGxlbjtcbiAgICBjb25zdCBiYW5kU3ByZWFkID0gaXNBY3RpdmUgPyAyLjYgOiAxLjk7XG4gICAgY29uc3QgYWxwaGEgPSBpc0FjdGl2ZSA/IDAuOTIgOiAwLjYyO1xuICAgIGNvbnN0IGxpbmVXID0gaXNBY3RpdmUgPyAzLjggOiAyLjY7XG5cbiAgICAvLyBPdXRlciBzb2Z0IGdsb3dcbiAgICB0aGlzLmNvbnN0ZWxsYXRpb25HZngubGluZVN0eWxlKGlzQWN0aXZlID8gMTggOiAxMiwgMHhmZmZmZmYsIGlzQWN0aXZlID8gMC4yNCA6IDAuMTIpO1xuICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5saW5lQmV0d2VlbihheCwgYXksIGJ4LCBieSk7XG5cbiAgICAvLyA2LWJhbmQgcmFpbmJvdyBzcGVjdHJ1bVxuICAgIGNvbnN0IGhhbGYgPSAoUkFJTkJPV19DT0xPUlMubGVuZ3RoIC0gMSkgLyAyO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgUkFJTkJPV19DT0xPUlMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGNvbnN0IG9mZnNldCA9IChpIC0gaGFsZikgKiBiYW5kU3ByZWFkO1xuICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmxpbmVTdHlsZShsaW5lVywgUkFJTkJPV19DT0xPUlNbaV0sIGFscGhhKTtcbiAgICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5saW5lQmV0d2VlbihcbiAgICAgICAgYXggKyBueCAqIG9mZnNldCxcbiAgICAgICAgYXkgKyBueSAqIG9mZnNldCxcbiAgICAgICAgYnggKyBueCAqIG9mZnNldCxcbiAgICAgICAgYnkgKyBueSAqIG9mZnNldCxcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gVHJhdmVsaW5nIHNoaW1tZXIgZG90cyBvbiBhY3RpdmUgcmFpbmJvdyBwYWlyXG4gICAgaWYgKGlzQWN0aXZlKSB7XG4gICAgICBjb25zdCB0ID0gKHRoaXMuZWxhcHNlZCAqIDIuNikgJSAxO1xuICAgICAgY29uc3Qgc3gxID0gUGhhc2VyLk1hdGguTGluZWFyKGF4LCBieCwgdCk7XG4gICAgICBjb25zdCBzeTEgPSBQaGFzZXIuTWF0aC5MaW5lYXIoYXksIGJ5LCB0KTtcbiAgICAgIGNvbnN0IHN4MiA9IFBoYXNlci5NYXRoLkxpbmVhcihieCwgYXgsIHQpO1xuICAgICAgY29uc3Qgc3kyID0gUGhhc2VyLk1hdGguTGluZWFyKGJ5LCBheSwgdCk7XG4gICAgICB0aGlzLmNvbnN0ZWxsYXRpb25HZnguZmlsbFN0eWxlKDB4ZmZmZmZmLCAwLjk2KTtcbiAgICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5maWxsQ2lyY2xlKHN4MSwgc3kxLCA1LjUpO1xuICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmZpbGxDaXJjbGUoc3gyLCBzeTIsIDUuNSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3U3RhckxpbmVDaGFpbihcbiAgICBwb2ludHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXI7IGlzQWN0aXZlOiBib29sZWFuIH0+LFxuICAgIG91dGVyQ29sb3I6IG51bWJlcixcbiAgICBhY3RpdmVPdXRlckNvbG9yOiBudW1iZXIsXG4gICAgZG90Q29sb3I6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwb2ludHMubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICBjb25zdCBhID0gcG9pbnRzW2ldO1xuICAgICAgY29uc3QgYiA9IHBvaW50c1tpICsgMV07XG4gICAgICBjb25zdCBpc05leHRTZWdtZW50ID0gYS5pc0FjdGl2ZTtcblxuICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmxpbmVTdHlsZShcbiAgICAgICAgaXNOZXh0U2VnbWVudCA/IDguNSA6IDQuMixcbiAgICAgICAgaXNOZXh0U2VnbWVudCA/IGFjdGl2ZU91dGVyQ29sb3IgOiBvdXRlckNvbG9yLFxuICAgICAgICBpc05leHRTZWdtZW50ID8gMC41NiA6IDAuMjgsXG4gICAgICApO1xuICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmxpbmVCZXR3ZWVuKGEueCwgYS55LCBiLngsIGIueSk7XG5cbiAgICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5saW5lU3R5bGUoXG4gICAgICAgIGlzTmV4dFNlZ21lbnQgPyAzLjIgOiAxLjgsXG4gICAgICAgIDB4ZmZmZmZmLFxuICAgICAgICBpc05leHRTZWdtZW50ID8gMC45NiA6IDAuNTgsXG4gICAgICApO1xuICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmxpbmVCZXR3ZWVuKGEueCwgYS55LCBiLngsIGIueSk7XG5cbiAgICAgIGlmIChpc05leHRTZWdtZW50KSB7XG4gICAgICAgIGNvbnN0IHQgPSAodGhpcy5lbGFwc2VkICogMi40KSAlIDE7XG4gICAgICAgIGNvbnN0IHN4ID0gUGhhc2VyLk1hdGguTGluZWFyKGEueCwgYi54LCB0KTtcbiAgICAgICAgY29uc3Qgc3kgPSBQaGFzZXIuTWF0aC5MaW5lYXIoYS55LCBiLnksIHQpO1xuICAgICAgICB0aGlzLmNvbnN0ZWxsYXRpb25HZnguZmlsbFN0eWxlKGRvdENvbG9yLCAwLjk4KTtcbiAgICAgICAgdGhpcy5jb25zdGVsbGF0aW9uR2Z4LmZpbGxDaXJjbGUoc3gsIHN5LCA1LjUpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyQ29uc3RlbGxhdGlvbkFuZE5vdGVzKCk6IHZvaWQge1xuICAgIHRoaXMuY29uc3RlbGxhdGlvbkdmeC5jbGVhcigpO1xuICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIGNvbnN0IHB1bHNlID0gTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMTEpO1xuXG4gICAgaWYgKHRoaXMuZGlmZmljdWx0eSA9PT0gJ2FkdmFuY2VkJykge1xuICAgICAgLy8gSW5kZXBlbmRlbnQgUGluayAoTGVmdCkgJiBDeWFuIChSaWdodCkgc3RhciBsaW5lc1xuICAgICAgY29uc3QgbGVmdFJlbSA9IHRoaXMucm91bmROb3Rlcy5maWx0ZXIoKG4pID0+ICFuLmNsZWFyZWQgJiYgbi5sYW5lID09PSAnbGVmdCcpO1xuICAgICAgY29uc3QgcmlnaHRSZW0gPSB0aGlzLnJvdW5kTm90ZXMuZmlsdGVyKChuKSA9PiAhbi5jbGVhcmVkICYmIG4ubGFuZSA9PT0gJ3JpZ2h0Jyk7XG5cbiAgICAgIHRoaXMuZHJhd1N0YXJMaW5lQ2hhaW4oXG4gICAgICAgIGxlZnRSZW0ubWFwKChuKSA9PiAoeyB4OiBuLngsIHk6IG4ueSwgaXNBY3RpdmU6IG4ubnVtYmVySW5Hcm91cCA9PT0gdGhpcy5sZWZ0TmV4dE51bWJlciB9KSksXG4gICAgICAgIDB4ZmY2NmI4LFxuICAgICAgICAweGZmOTlkNixcbiAgICAgICAgMHhmZmU4NzUsXG4gICAgICApO1xuICAgICAgdGhpcy5kcmF3U3RhckxpbmVDaGFpbihcbiAgICAgICAgcmlnaHRSZW0ubWFwKChuKSA9PiAoeyB4OiBuLngsIHk6IG4ueSwgaXNBY3RpdmU6IG4ubnVtYmVySW5Hcm91cCA9PT0gdGhpcy5yaWdodE5leHROdW1iZXIgfSkpLFxuICAgICAgICAweDM4ZDlmZixcbiAgICAgICAgMHg3Y2U4ZmYsXG4gICAgICAgIDB4ZmZmZmZmLFxuICAgICAgKTtcblxuICAgICAgZm9yIChjb25zdCBuIG9mIHRoaXMucm91bmROb3Rlcykge1xuICAgICAgICBpZiAobi5jbGVhcmVkKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgdmlzID0gdGhpcy5ub3RlVmlzdWFscy5nZXQobi5pZCk7XG4gICAgICAgIGlmICghdmlzKSBjb250aW51ZTtcbiAgICAgICAgY29uc3QgaXNDdXJyZW50ID1cbiAgICAgICAgICAobi5sYW5lID09PSAnbGVmdCcgJiYgbi5udW1iZXJJbkdyb3VwID09PSB0aGlzLmxlZnROZXh0TnVtYmVyKSB8fFxuICAgICAgICAgIChuLmxhbmUgPT09ICdyaWdodCcgJiYgbi5udW1iZXJJbkdyb3VwID09PSB0aGlzLnJpZ2h0TmV4dE51bWJlcik7XG5cbiAgICAgICAgdmlzLmdsb3dHZnguY2xlYXIoKTtcbiAgICAgICAgaWYgKGlzQ3VycmVudCkge1xuICAgICAgICAgIGNvbnN0IHJpbmdDb2xvciA9IG4ubGFuZSA9PT0gJ2xlZnQnID8gMHhmZjk5ZDYgOiAweDdjZThmZjtcbiAgICAgICAgICBjb25zdCBvdXRlclIgPSB2aXMucmFkaXVzICsgMTEgKyBwdWxzZSAqIDMuNTtcbiAgICAgICAgICB2aXMuZ2xvd0dmeC5maWxsU3R5bGUocmluZ0NvbG9yLCAwLjI4ICsgcHVsc2UgKiAwLjA4KTtcbiAgICAgICAgICB2aXMuZ2xvd0dmeC5maWxsQ2lyY2xlKDAsIDAsIG91dGVyUiArIDUpO1xuICAgICAgICAgIHZpcy5nbG93R2Z4LmxpbmVTdHlsZSg0LjUsIDB4ZmZmMjgwLCAwLjk2KTtcbiAgICAgICAgICB2aXMuZ2xvd0dmeC5zdHJva2VDaXJjbGUoMCwgMCwgb3V0ZXJSKTtcbiAgICAgICAgICB2aXMuY29udGFpbmVyLnNldFNjYWxlKDEuMSArIHB1bHNlICogMC4wMzUpO1xuICAgICAgICAgIHZpcy5jb250YWluZXIuc2V0QWxwaGEoMSk7XG4gICAgICAgICAgdmlzLmNvbnRhaW5lci5zZXREZXB0aCg3NSk7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgdmlzLmNvbnRhaW5lci5zZXRTY2FsZSgwLjkzKTtcbiAgICAgICAgICB2aXMuY29udGFpbmVyLnNldEFscGhhKDAuODQpO1xuICAgICAgICAgIHZpcy5jb250YWluZXIuc2V0RGVwdGgoNTAgKyAoTk9URVNfUEVSX1JPVU5EIC0gbi5udW1iZXJJbkdyb3VwKSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBCZWdpbm5lciAmIEludGVybWVkaWF0ZTogU3RhciBsaW5lIGNvbm5lY3Rpbmcgc3RlcCAxLi44ICh1c2luZyBwYWlyIG1pZHBvaW50IGZvciBwYWlycylcbiAgICBjb25zdCBzdGVwQW5jaG9yczogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlcjsgaXNBY3RpdmU6IGJvb2xlYW4gfT4gPSBbXTtcbiAgICBmb3IgKGxldCBudW0gPSB0aGlzLm5leHROdW1iZXI7IG51bSA8PSBOT1RFU19QRVJfUk9VTkQ7IG51bSsrKSB7XG4gICAgICBjb25zdCBncm91cCA9IHRoaXMucm91bmROb3Rlcy5maWx0ZXIoKG4pID0+ICFuLmNsZWFyZWQgJiYgbi5udW1iZXJJbkdyb3VwID09PSBudW0pO1xuICAgICAgaWYgKGdyb3VwLmxlbmd0aCA9PT0gMCkgY29udGludWU7XG4gICAgICBpZiAoZ3JvdXAubGVuZ3RoID09PSAyKSB7XG4gICAgICAgIHN0ZXBBbmNob3JzLnB1c2goe1xuICAgICAgICAgIHg6IChncm91cFswXS54ICsgZ3JvdXBbMV0ueCkgLyAyLFxuICAgICAgICAgIHk6IChncm91cFswXS55ICsgZ3JvdXBbMV0ueSkgLyAyLFxuICAgICAgICAgIGlzQWN0aXZlOiBudW0gPT09IHRoaXMubmV4dE51bWJlcixcbiAgICAgICAgfSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBzdGVwQW5jaG9ycy5wdXNoKHtcbiAgICAgICAgICB4OiBncm91cFswXS54LFxuICAgICAgICAgIHk6IGdyb3VwWzBdLnksXG4gICAgICAgICAgaXNBY3RpdmU6IG51bSA9PT0gdGhpcy5uZXh0TnVtYmVyLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmRyYXdTdGFyTGluZUNoYWluKHN0ZXBBbmNob3JzLCAweGZmOTlkNiwgMHhmZmU4NzUsIDB4ZmZmNmE2KTtcblxuICAgIC8vIEludGVybWVkaWF0ZTogZHJhdyByYWluYm93IGxpbmVzIGxpbmtpbmcgZXZlcnkgdW5jbGVhcmVkIHBhaXJcbiAgICBpZiAodGhpcy5kaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJykge1xuICAgICAgZm9yIChsZXQgbnVtID0gdGhpcy5uZXh0TnVtYmVyOyBudW0gPD0gTk9URVNfUEVSX1JPVU5EOyBudW0rKykge1xuICAgICAgICBjb25zdCBwYWlyID0gdGhpcy5yb3VuZE5vdGVzLmZpbHRlcigobikgPT4gIW4uY2xlYXJlZCAmJiBuLmlzUGFpciAmJiBuLm51bWJlckluR3JvdXAgPT09IG51bSk7XG4gICAgICAgIGlmIChwYWlyLmxlbmd0aCA9PT0gMikge1xuICAgICAgICAgIHRoaXMuZHJhd1JhaW5ib3dMaW5rKHBhaXJbMF0ueCwgcGFpclswXS55LCBwYWlyWzFdLngsIHBhaXJbMV0ueSwgbnVtID09PSB0aGlzLm5leHROdW1iZXIpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gSGlnaGxpZ2h0IGFjdGl2ZSB0YXJnZXQgbm90ZShzKVxuICAgIGZvciAoY29uc3QgbiBvZiB0aGlzLnJvdW5kTm90ZXMpIHtcbiAgICAgIGlmIChuLmNsZWFyZWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgdmlzID0gdGhpcy5ub3RlVmlzdWFscy5nZXQobi5pZCk7XG4gICAgICBpZiAoIXZpcykgY29udGludWU7XG5cbiAgICAgIGNvbnN0IGlzQ3VycmVudCA9IG4ubnVtYmVySW5Hcm91cCA9PT0gdGhpcy5uZXh0TnVtYmVyO1xuICAgICAgY29uc3QgaXNQZW5kaW5nTG9ja2VkID0gdGhpcy5wYWlyUGVuZGluZz8uZmlyc3ROb3RlSWQgPT09IG4uaWQ7XG5cbiAgICAgIHZpcy5nbG93R2Z4LmNsZWFyKCk7XG4gICAgICBpZiAoaXNQZW5kaW5nTG9ja2VkKSB7XG4gICAgICAgIC8vIEZpcnN0IGZpbmdlciBvZiBwYWlyIGhpdCAtPiBicmlnaHQgd2hpdGUtY3lhbiBsb2NrIGdsb3cgd2hpbGUgYXdhaXRpbmcgcGFydG5lciB3aXRoaW4gMjUwbXNcbiAgICAgICAgY29uc3Qgb3V0ZXJSID0gdmlzLnJhZGl1cyArIDE0O1xuICAgICAgICB2aXMuZ2xvd0dmeC5maWxsU3R5bGUoMHg3Y2U4ZmYsIDAuNDUpO1xuICAgICAgICB2aXMuZ2xvd0dmeC5maWxsQ2lyY2xlKDAsIDAsIG91dGVyUiArIDYpO1xuICAgICAgICB2aXMuZ2xvd0dmeC5saW5lU3R5bGUoNS41LCAweGZmZmZmZiwgMSk7XG4gICAgICAgIHZpcy5nbG93R2Z4LnN0cm9rZUNpcmNsZSgwLCAwLCBvdXRlclIpO1xuICAgICAgICB2aXMuY29udGFpbmVyLnNldFNjYWxlKDEuMTQpO1xuICAgICAgICB2aXMuY29udGFpbmVyLnNldEFscGhhKDEpO1xuICAgICAgICB2aXMuY29udGFpbmVyLnNldERlcHRoKDgwKTtcbiAgICAgIH0gZWxzZSBpZiAoaXNDdXJyZW50KSB7XG4gICAgICAgIGNvbnN0IG91dGVyUiA9IHZpcy5yYWRpdXMgKyAxMyArIHB1bHNlICogMy44O1xuICAgICAgICB2aXMuZ2xvd0dmeC5maWxsU3R5bGUoMHhmZmU4NjYsIDAuMjYgKyBwdWxzZSAqIDAuMDgpO1xuICAgICAgICB2aXMuZ2xvd0dmeC5maWxsQ2lyY2xlKDAsIDAsIG91dGVyUiArIDYpO1xuICAgICAgICB2aXMuZ2xvd0dmeC5saW5lU3R5bGUoNSwgMHhmZmYyODAsIDAuOTYpO1xuICAgICAgICB2aXMuZ2xvd0dmeC5zdHJva2VDaXJjbGUoMCwgMCwgb3V0ZXJSKTtcbiAgICAgICAgdmlzLmNvbnRhaW5lci5zZXRTY2FsZSgxLjA5ICsgcHVsc2UgKiAwLjAzNSk7XG4gICAgICAgIHZpcy5jb250YWluZXIuc2V0QWxwaGEoMSk7XG4gICAgICAgIHZpcy5jb250YWluZXIuc2V0RGVwdGgoNzUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdmlzLmNvbnRhaW5lci5zZXRTY2FsZSgwLjk0KTtcbiAgICAgICAgdmlzLmNvbnRhaW5lci5zZXRBbHBoYSgwLjg0KTtcbiAgICAgICAgdmlzLmNvbnRhaW5lci5zZXREZXB0aCg1MCArIChOT1RFU19QRVJfUk9VTkQgLSBuLm51bWJlckluR3JvdXApKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduVGFwQnVyc3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvdW50OiBudW1iZXIsIHRpbnRzOiBudW1iZXJbXSk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKGkgLyBjb3VudCkgKiBNYXRoLlBJICogMiArIE1hdGgucmFuZG9tKCkgKiAwLjQ7XG4gICAgICBjb25zdCBkaXN0ID0gMzYgKyBNYXRoLnJhbmRvbSgpICogNTY7XG4gICAgICBjb25zdCBrZXkgPSBpICUgMiA9PT0gMCA/ICdzdGFyX3B0JyA6ICdoZWFydF9wdCc7XG4gICAgICBjb25zdCBwdCA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZSh4LCB5LCBrZXkpXG4gICAgICAgIC5zZXRTY2FsZSgwLjMyICsgTWF0aC5yYW5kb20oKSAqIDAuMzQpXG4gICAgICAgIC5zZXRUaW50KHRpbnRzW2kgJSB0aW50cy5sZW5ndGhdKVxuICAgICAgICAuc2V0RGVwdGgoMTM1KTtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IHB0LFxuICAgICAgICB4OiB4ICsgTWF0aC5jb3MoYW5nKSAqIGRpc3QsXG4gICAgICAgIHk6IHkgKyBNYXRoLnNpbihhbmcpICogZGlzdCxcbiAgICAgICAgYWxwaGE6IDAsXG4gICAgICAgIHNjYWxlOiAwLjA4LFxuICAgICAgICBhbmdsZTogKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMjQwLFxuICAgICAgICBkdXJhdGlvbjogMzYwICsgTWF0aC5yYW5kb20oKSAqIDE2MCxcbiAgICAgICAgZWFzZTogJ1F1YWQuZWFzZU91dCcsXG4gICAgICAgIG9uQ29tcGxldGU6ICgpID0+IHB0LmRlc3Ryb3koKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25DaGVlclNwYXJrbGVzKGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSAzNSArIE1hdGgucmFuZG9tKCkgKiAoU1RBR0VfVyAtIDcwKTtcbiAgICAgIGNvbnN0IHkgPSBTVEFHRV9IIC0gNDAgLSBNYXRoLnJhbmRvbSgpICogNjA7XG4gICAgICBjb25zdCBwdCA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZSh4LCB5LCBpICUgMyA9PT0gMCA/ICdoZWFydF9wdCcgOiAnc3BhcmtfcHQnKVxuICAgICAgICAuc2V0U2NhbGUoMC40ICsgTWF0aC5yYW5kb20oKSAqIDAuNSlcbiAgICAgICAgLnNldFRpbnQoaSAlIDIgPT09IDAgPyAweGZmODVjMiA6IDB4ZmZlODY2KVxuICAgICAgICAuc2V0RGVwdGgoMTMwKTtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IHB0LFxuICAgICAgICB5OiB5IC0gMTYwIC0gTWF0aC5yYW5kb20oKSAqIDIyMCxcbiAgICAgICAgeDogeCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDkwLFxuICAgICAgICBhbHBoYTogMCxcbiAgICAgICAgZHVyYXRpb246IDgwMCArIE1hdGgucmFuZG9tKCkgKiA0NTAsXG4gICAgICAgIGVhc2U6ICdRdWFkLmVhc2VPdXQnLFxuICAgICAgICBvbkNvbXBsZXRlOiAoKSA9PiBwdC5kZXN0cm95KCksXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN0ZXBTaW11bGF0aW9uKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLmVsYXBzZWQgKz0gZHQ7XG5cbiAgICAvLyBBbmltYXRlIE1vbW8gJiBwZW5saWdodHMgc21vb3RobHlcbiAgICBjb25zdCBzd2F5QW5nbGUgPSB0aGlzLmVsYXBzZWQgKiBNYXRoLlBJICogMjtcbiAgICB0aGlzLm1vbW8ueSA9IDUyOCArIE1hdGguYWJzKE1hdGguc2luKHN3YXlBbmdsZSkpICogLTg7XG4gICAgdGhpcy5tb21vLnJvdGF0aW9uID0gTWF0aC5zaW4oc3dheUFuZ2xlICogMC41KSAqIDAuMDMyO1xuXG4gICAgaWYgKHRoaXMubGl2ZURvdD8uc2NlbmUpIHtcbiAgICAgIHRoaXMubGl2ZURvdC5zZXRBbHBoYSgwLjQ1ICsgTWF0aC5hYnMoTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMy41KSkgKiAwLjU1KTtcbiAgICB9XG5cbiAgICBjb25zdCBjaGVlckJvb3N0ID0gdGhpcy5waGFzZSA9PT0gJ3JvdW5kX2NsZWFyJyA/IDEuNDUgOiAxLjA7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGVubGlnaHRzKSB7XG4gICAgICBwLnNwcml0ZS5yb3RhdGlvbiA9IE1hdGguc2luKHN3YXlBbmdsZSAqIGNoZWVyQm9vc3QgKyBwLnBoYXNlT2Zmc2V0KSAqIDAuMjQ7XG4gICAgfVxuXG4gICAgLy8gR2VudGxlIGFtYmllbnQgdmlld2VyIGNvbW1lbnQgdHJpY2tsZSBkdXJpbmcgcGxheVxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMuY29tbWVudEF1dG9UaW1lciArPSBkdDtcbiAgICAgIGlmICh0aGlzLmNvbW1lbnRBdXRvVGltZXIgPj0gMi44KSB7XG4gICAgICAgIHRoaXMuY29tbWVudEF1dG9UaW1lciA9IDA7XG4gICAgICAgIHRoaXMucHVzaFZpZXdlckNvbW1lbnQoSElUX0NPTU1FTlRTW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIEhJVF9DT01NRU5UUy5sZW5ndGgpXSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUGhhc2Ugc3RhdGUgbWFjaGluZVxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnY291bnRkb3duJykge1xuICAgICAgdGhpcy5waGFzZVRpbWVyICs9IGR0O1xuICAgICAgY29uc3Qgc3RlcElkeCA9IE1hdGguZmxvb3IodGhpcy5waGFzZVRpbWVyIC8gQ09VTlRET1dOX1NURVBfU0VDKTtcbiAgICAgIGNvbnN0IHJ1bGVIaW50ID0gdGhpcy5nZXRSb3VuZFJ1bGVIaW50KHRoaXMucm91bmRJbmRleCk7XG5cbiAgICAgIGlmIChzdGVwSWR4ID09PSAxICYmIHRoaXMuY291bnRkb3duU3RlcCA9PT0gMykge1xuICAgICAgICB0aGlzLmNvdW50ZG93blN0ZXAgPSAyO1xuICAgICAgICBpZG9sQXVkaW8ucGxheUNvdW50ZG93bigyKTtcbiAgICAgICAgdGhpcy5wb3BCYW5uZXIoJzInLCBydWxlSGludCk7XG4gICAgICB9IGVsc2UgaWYgKHN0ZXBJZHggPT09IDIgJiYgdGhpcy5jb3VudGRvd25TdGVwID09PSAyKSB7XG4gICAgICAgIHRoaXMuY291bnRkb3duU3RlcCA9IDE7XG4gICAgICAgIGlkb2xBdWRpby5wbGF5Q291bnRkb3duKDEpO1xuICAgICAgICB0aGlzLnBvcEJhbm5lcihcbiAgICAgICAgICAnMScsXG4gICAgICAgICAgdGhpcy5kaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJ1xuICAgICAgICAgICAgPyAnXHU4Njc5XHUzMERBXHUzMEEyXHUzMDZGMlx1NjcyQ1x1NjMwN1x1NTQwQ1x1NjY0Mlx1RkYwODI1MG1zXHU0RUU1XHU1MTg1XHVGRjA5XHVGRjAxJ1xuICAgICAgICAgICAgOiB0aGlzLmRpZmZpY3VsdHkgPT09ICdhZHZhbmNlZCdcbiAgICAgICAgICAgICAgPyAnXHU1REU2XHUzMEQ0XHUzMEYzXHUzMEFGXHVGRjA2XHU1M0YzXHU2QzM0XHU4MjcyXHUzMDY5XHUzMDYxXHUzMDg5XHUzMDgyOFx1MzA3RVx1MzA2N1x1RkYwMSdcbiAgICAgICAgICAgICAgOiAnMVx1MjE5MjhcdTMwOTJcdTdEMjBcdTY1RTlcdTMwNEZcdTMwNjRcdTMwNkFcdTMwNTRcdTMwNDZcdUZGMDEnLFxuICAgICAgICApO1xuICAgICAgfSBlbHNlIGlmIChzdGVwSWR4ID49IDMgJiYgdGhpcy5jb3VudGRvd25TdGVwID09PSAxKSB7XG4gICAgICAgIHRoaXMuY291bnRkb3duU3RlcCA9IDA7XG4gICAgICAgIC8vIEV4YWN0IG1vbWVudCBvZiBHTyE6IHNwYXduIG5vdGVzICYgc3RhcnQgdGltZXIhXG4gICAgICAgIHRoaXMuc3RhcnRBY3RpdmVSb3VuZCgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMucm91bmRUaW1lU2VjICs9IGR0O1xuICAgICAgdGhpcy50aW1lclRleHQuc2V0VGV4dChgJHt0aGlzLnJvdW5kVGltZVNlYy50b0ZpeGVkKDIpfSBcdTc5RDJgKTtcblxuICAgICAgLy8gQ2hlY2sgSW50ZXJtZWRpYXRlIDI1MG1zIHNpbXVsdGFuZW91cyBwYWlyIHdpbmRvdyB0aW1lb3V0XG4gICAgICBpZiAodGhpcy5wYWlyUGVuZGluZyAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLnBhaXJQZW5kaW5nLmVsYXBzZWRNcyArPSBkdCAqIDEwMDA7XG4gICAgICAgIGlmICh0aGlzLnBhaXJQZW5kaW5nLmVsYXBzZWRNcyA+IFBBSVJfU0lNVUxUQU5FT1VTX1dJTkRPV19NUykge1xuICAgICAgICAgIHRoaXMuZmFpbEFuZFJlc2V0QWN0aXZlUGFpcihcbiAgICAgICAgICAgIHRoaXMucGFpclBlbmRpbmcuZmlyc3ROb3RlSWQsXG4gICAgICAgICAgICAnXHU2NjQyXHU5NTkzXHU1MjA3XHUzMDhDKDI1MG1zKVx1RkYwMVx1MzBEQVx1MzBBMlx1MzA4Mlx1MzA0Nlx1NEUwMFx1NTZERVx1NTQwQ1x1NjY0Mlx1MzA2Qlx1RkYwMScsXG4gICAgICAgICAgKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGlzLnJlbmRlckNvbnN0ZWxsYXRpb25BbmROb3RlcygpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAncm91bmRfY2xlYXInKSB7XG4gICAgICB0aGlzLnBoYXNlVGltZXIgKz0gZHQ7XG4gICAgICBpZiAodGhpcy5waGFzZVRpbWVyID49IFJPVU5EX0NMRUFSX0hPTERfU0VDKSB7XG4gICAgICAgIGlmICh0aGlzLnJvdW5kSW5kZXggKyAxIDwgVE9UQUxfUk9VTkRTKSB7XG4gICAgICAgICAgdGhpcy5iZWdpblJvdW5kQ291bnRkb3duKHRoaXMucm91bmRJbmRleCArIDEpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIHRoaXMuZ29Ub1Jlc3VsdHMoKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBOdW1iZXIuaXNGaW5pdGUoZGVsdGEpID8gTWF0aC5tYXgoMCwgTWF0aC5taW4oZGVsdGEgLyAxMDAwLCAwLjA1KSkgOiAwO1xuICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICB9XG5cbiAgLyoqIERldGVybWluaXN0aWMgc2ltdWxhdGlvbiBhZHZhbmNlIGZvciB3aW5kb3cuZ2FtZS5zaW0oc2Vjb25kcykuICovXG4gIHB1YmxpYyBzaW1BZHZhbmNlKHNlY29uZHM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHN0ZXBzID0gTWF0aC5tYXgoMSwgTWF0aC5yb3VuZChzZWNvbmRzICogNjApKTtcbiAgICBjb25zdCBkdCA9IHNlY29uZHMgLyBzdGVwcztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgIHRoaXMuc3RlcFNpbXVsYXRpb24oZHQpO1xuICAgICAgaWYgKHRoaXMuZmluaXNoZWQpIGJyZWFrO1xuICAgIH1cbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY0hhbmRsZSgpOiB2b2lkIHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlTm90ZXMgPSB0aGlzLmdldEFjdGl2ZU5vdGVzRm9yQ3VycmVudFN0ZXAoKTtcbiAgICBjb25zdCBhY3RpdmUgPSBhY3RpdmVOb3Rlc1swXSA/PyBudWxsO1xuICAgIGNvbnN0IHRvdGFsU29GYXIgPSB0aGlzLmxhcFRpbWVzLnJlZHVjZSgoYSwgYikgPT4gYSArIGIsIDApO1xuICAgIGNvbnN0IGNsZWFyZWRJblJvdW5kID0gdGhpcy5yb3VuZE5vdGVzLmZpbHRlcigobikgPT4gbi5jbGVhcmVkKS5sZW5ndGg7XG4gICAgY29uc3QgdG90YWxJblJvdW5kID0gdGhpcy5yb3VuZE5vdGVzLmxlbmd0aCB8fCBOT1RFU19QRVJfUk9VTkQ7XG5cbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZSA9IHtcbiAgICAgIHNjcmVlbjogJ3BsYXlpbmcnLFxuICAgICAgcGhhc2U6IHRoaXMucGhhc2UsXG4gICAgICBkaWZmaWN1bHR5OiB0aGlzLmRpZmZpY3VsdHksXG4gICAgICBzY29yZTogdGhpcy50b3RhbENsZWFyZWROb3RlcyxcbiAgICAgIHJvdW5kSW5kZXg6IHRoaXMucm91bmRJbmRleCxcbiAgICAgIHJvdW5kTnVtYmVyOiB0aGlzLnJvdW5kSW5kZXggKyAxLFxuICAgICAgdG90YWxSb3VuZHM6IFRPVEFMX1JPVU5EUyxcbiAgICAgIG5leHROdW1iZXI6IGFjdGl2ZSA/IGFjdGl2ZS5udW1iZXJJbkdyb3VwIDogTk9URVNfUEVSX1JPVU5EICsgMSxcbiAgICAgIGxlZnROZXh0TnVtYmVyOiB0aGlzLmRpZmZpY3VsdHkgPT09ICdhZHZhbmNlZCcgPyB0aGlzLmxlZnROZXh0TnVtYmVyIDogdW5kZWZpbmVkLFxuICAgICAgcmlnaHROZXh0TnVtYmVyOiB0aGlzLmRpZmZpY3VsdHkgPT09ICdhZHZhbmNlZCcgPyB0aGlzLnJpZ2h0TmV4dE51bWJlciA6IHVuZGVmaW5lZCxcbiAgICAgIHBhaXJQZW5kaW5nOiB0aGlzLnBhaXJQZW5kaW5nXG4gICAgICAgID8ge1xuICAgICAgICAgICAgbnVtYmVySW5Hcm91cDogdGhpcy5wYWlyUGVuZGluZy5udW1iZXJJbkdyb3VwLFxuICAgICAgICAgICAgZmlyc3ROb3RlSWQ6IHRoaXMucGFpclBlbmRpbmcuZmlyc3ROb3RlSWQsXG4gICAgICAgICAgICBlbGFwc2VkTXM6IE1hdGgucm91bmQodGhpcy5wYWlyUGVuZGluZy5lbGFwc2VkTXMpLFxuICAgICAgICAgIH1cbiAgICAgICAgOiBudWxsLFxuICAgICAgcGFpckZhaWxDb3VudDogdGhpcy5wYWlyRmFpbENvdW50LFxuICAgICAgbm90ZXNDbGVhcmVkSW5Sb3VuZDogY2xlYXJlZEluUm91bmQsXG4gICAgICB0b3RhbE5vdGVzSW5Sb3VuZDogdG90YWxJblJvdW5kLFxuICAgICAgcm91bmRUaW1lU2VjOiBNYXRoLnJvdW5kKHRoaXMucm91bmRUaW1lU2VjICogMTAwKSAvIDEwMCxcbiAgICAgIGxhcFRpbWVzOiBbLi4udGhpcy5sYXBUaW1lc10sXG4gICAgICB0b3RhbFRpbWVTZWM6IE1hdGgucm91bmQodG90YWxTb0ZhciAqIDEwMCkgLyAxMDAsXG4gICAgICBiZXN0VG90YWxTZWM6IGdldEJlc3RUaW1lRm9yKHRoaXMuZGlmZmljdWx0eSksXG4gICAgICBiZXN0QnlEaWZmaWN1bHR5OiBnZXRCZXN0TWFwKCksXG4gICAgICBtdXRlZDogaWRvbEF1ZGlvLmlzTXV0ZWQoKSxcbiAgICB9O1xuXG4gICAgd2luZG93LmdhbWUuZ2V0Q3VycmVudE5vdGVzID0gKCkgPT5cbiAgICAgIHRoaXMucm91bmROb3Rlcy5tYXAoKG4pID0+ICh7XG4gICAgICAgIGlkOiBuLmlkLFxuICAgICAgICBudW1iZXJJbkdyb3VwOiBuLm51bWJlckluR3JvdXAsXG4gICAgICAgIHR5cGU6IG4udHlwZSxcbiAgICAgICAgeDogbi54LFxuICAgICAgICB5OiBuLnksXG4gICAgICAgIGNsZWFyZWQ6IG4uY2xlYXJlZCxcbiAgICAgICAgc2lkZTogbi5zaWRlLFxuICAgICAgICBpc1BhaXI6IG4uaXNQYWlyLFxuICAgICAgICBsYW5lOiBuLmxhbmUsXG4gICAgICB9KSk7XG5cbiAgICB3aW5kb3cuZ2FtZS5nZXRBY3RpdmVOb3RlcyA9ICgpID0+XG4gICAgICB0aGlzLmdldEFjdGl2ZU5vdGVzRm9yQ3VycmVudFN0ZXAoKS5tYXAoKG4pID0+ICh7XG4gICAgICAgIGlkOiBuLmlkLFxuICAgICAgICByb3VuZEluZGV4OiBuLnJvdW5kSW5kZXgsXG4gICAgICAgIG51bWJlckluR3JvdXA6IG4ubnVtYmVySW5Hcm91cCxcbiAgICAgICAgdHlwZTogbi50eXBlLFxuICAgICAgICB4OiBuLngsXG4gICAgICAgIHk6IG4ueSxcbiAgICAgICAgc2lkZTogbi5zaWRlLFxuICAgICAgICBpc1BhaXI6IG4uaXNQYWlyLFxuICAgICAgICBsYW5lOiBuLmxhbmUsXG4gICAgICB9KSk7XG5cbiAgICB3aW5kb3cuZ2FtZS5nZXRBY3RpdmVOb3RlID0gKCkgPT4ge1xuICAgICAgY29uc3Qgbm90ZSA9IHRoaXMuZ2V0UHJpbWFyeUFjdGl2ZU5vdGUoKTtcbiAgICAgIGlmICghbm90ZSkgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBpZDogbm90ZS5pZCxcbiAgICAgICAgcm91bmRJbmRleDogbm90ZS5yb3VuZEluZGV4LFxuICAgICAgICBudW1iZXJJbkdyb3VwOiBub3RlLm51bWJlckluR3JvdXAsXG4gICAgICAgIHR5cGU6IG5vdGUudHlwZSxcbiAgICAgICAgeDogbm90ZS54LFxuICAgICAgICB5OiBub3RlLnksXG4gICAgICAgIHNpZGU6IG5vdGUuc2lkZSxcbiAgICAgICAgaXNQYWlyOiBub3RlLmlzUGFpcixcbiAgICAgICAgbGFuZTogbm90ZS5sYW5lLFxuICAgICAgfTtcbiAgICB9O1xuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG4vKipcbiAqIFB1cmUgU0UgYXVkaW8gZW5naW5lIGZvciBNb21vJ3MgbGl2ZXN0cmVhbSByZWFjdGlvbiB0aW1lIGF0dGFjayAoTk8gQkdNKS5cbiAqIFVzZXMgQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbydzIHNoYXJlZCBBdWRpb0NvbnRleHQgJiBzZnhHYWluIGZvciBnZXN0dXJlIHVubG9jayBhbmQgbXV0ZSBwZXJzaXN0ZW5jZS5cbiAqL1xuY2xhc3MgSWRvbEF1ZGlvRW5naW5lIHtcbiAgcHJpdmF0ZSBtYW5hZ2VyOiBBdWRpb01hbmFnZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmYWxsYmFja011dGVkID0gZmFsc2U7XG4gIHByaXZhdGUgbm9pc2VCdWZmZXI6IEF1ZGlvQnVmZmVyIHwgbnVsbCA9IG51bGw7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdHJ5IHtcbiAgICAgIHRoaXMubWFuYWdlciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgICAgYmdtVm9sdW1lOiAwLFxuICAgICAgICBzZnhWb2x1bWU6IDAuOSxcbiAgICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdtb21vX3N0cmVhbV9yZWFjdGlvbl9tdXRlJyxcbiAgICAgIH0pO1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5tYW5hZ2VyID0gbnVsbDtcbiAgICB9XG5cbiAgICAvLyBFbnN1cmUgaU9TIFNhZmFyaSB1bmxvY2tzIFdlYiBBdWRpbyBvbiB0aGUgdmVyeSBmaXJzdCB0b3VjaCBnZXN0dXJlIHdpdGhvdXQgYmxvY2tpbmdcbiAgICBpZiAodHlwZW9mIHdpbmRvdyAhPT0gJ3VuZGVmaW5lZCcgJiYgdHlwZW9mIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyID09PSAnZnVuY3Rpb24nKSB7XG4gICAgICBjb25zdCBvblRvdWNoVW5sb2NrID0gKCk6IHZvaWQgPT4ge1xuICAgICAgICB0aGlzLnVubG9jaygpO1xuICAgICAgfTtcbiAgICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCd0b3VjaHN0YXJ0Jywgb25Ub3VjaFVubG9jaywgeyBwYXNzaXZlOiB0cnVlLCBjYXB0dXJlOiB0cnVlIH0pO1xuICAgICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3RvdWNoZW5kJywgb25Ub3VjaFVubG9jaywgeyBwYXNzaXZlOiB0cnVlLCBjYXB0dXJlOiB0cnVlIH0pO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2soKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLm1hbmFnZXIpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgdm9pZCB0aGlzLm1hbmFnZXIudW5sb2NrKCkuY2F0Y2goKCkgPT4gdW5kZWZpbmVkKTtcbiAgICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgICAgaWYgKGN0eCAmJiBjdHguc3RhdGUgIT09ICdydW5uaW5nJyAmJiB0eXBlb2YgY3R4LnJlc3VtZSA9PT0gJ2Z1bmN0aW9uJykge1xuICAgICAgICB2b2lkIGN0eC5yZXN1bWUoKS5jYXRjaCgoKSA9PiB1bmRlZmluZWQpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIHVubG9jayBlcnJvcnMgb24gcmVzdHJpY3RlZCBhdWRpbyBlbnZpcm9ubWVudHNcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICBpZiAoIXRoaXMubWFuYWdlcikgcmV0dXJuIHRoaXMuZmFsbGJhY2tNdXRlZDtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIHRoaXMubWFuYWdlci5pc011dGVkKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gdGhpcy5mYWxsYmFja011dGVkO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB0b2dnbGVNdXRlKCk6IGJvb2xlYW4ge1xuICAgIHRoaXMudW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLm1hbmFnZXIpIHtcbiAgICAgIHRoaXMuZmFsbGJhY2tNdXRlZCA9ICF0aGlzLmZhbGxiYWNrTXV0ZWQ7XG4gICAgICByZXR1cm4gdGhpcy5mYWxsYmFja011dGVkO1xuICAgIH1cbiAgICB0cnkge1xuICAgICAgY29uc3QgbmV4dCA9IHRoaXMubWFuYWdlci50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmZhbGxiYWNrTXV0ZWQgPSBuZXh0O1xuICAgICAgaWYgKCFuZXh0KSB7XG4gICAgICAgIHRoaXMucGxheUJ1dHRvbigpO1xuICAgICAgfVxuICAgICAgcmV0dXJuIG5leHQ7XG4gICAgfSBjYXRjaCB7XG4gICAgICB0aGlzLmZhbGxiYWNrTXV0ZWQgPSAhdGhpcy5mYWxsYmFja011dGVkO1xuICAgICAgcmV0dXJuIHRoaXMuZmFsbGJhY2tNdXRlZDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldEN0eEFuZE91dCgpOiB7IGN0eDogQXVkaW9Db250ZXh0OyBvdXQ6IEdhaW5Ob2RlIH0gfCBudWxsIHtcbiAgICBpZiAoIXRoaXMubWFuYWdlciB8fCB0aGlzLmlzTXV0ZWQoKSkgcmV0dXJuIG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGN0eCA9IHRoaXMubWFuYWdlci5jb250ZXh0O1xuICAgICAgY29uc3Qgb3V0ID0gdGhpcy5tYW5hZ2VyLnNmeEdhaW47XG4gICAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IGN0eC5zdGF0ZSAhPT0gJ3J1bm5pbmcnKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiB7IGN0eCwgb3V0IH07XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNhZmVQbGF5KGZuOiAoY3R4OiBBdWRpb0NvbnRleHQsIG91dDogR2Fpbk5vZGUsIG5vdzogbnVtYmVyKSA9PiB2b2lkKTogdm9pZCB7XG4gICAgY29uc3QgYXVkaW8gPSB0aGlzLmdldEN0eEFuZE91dCgpO1xuICAgIGlmICghYXVkaW8pIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3Qgbm93ID0gYXVkaW8uY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgaWYgKCFOdW1iZXIuaXNGaW5pdGUobm93KSkgcmV0dXJuO1xuICAgICAgZm4oYXVkaW8uY3R4LCBhdWRpby5vdXQsIG5vdyk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBOZXZlciBsZXQgV2ViIEF1ZGlvIHN5bnRoZXNpcyBlcnJvcnMgY3Jhc2ggZ2FtZXBsYXkgb3Igc2NlbmUgdHJhbnNpdGlvbnNcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldE5vaXNlQnVmZmVyKGN0eDogQXVkaW9Db250ZXh0KTogQXVkaW9CdWZmZXIge1xuICAgIGlmICh0aGlzLm5vaXNlQnVmZmVyICYmIHRoaXMubm9pc2VCdWZmZXIuc2FtcGxlUmF0ZSA9PT0gY3R4LnNhbXBsZVJhdGUpIHtcbiAgICAgIHJldHVybiB0aGlzLm5vaXNlQnVmZmVyO1xuICAgIH1cbiAgICBjb25zdCBsZW4gPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMS4yKTtcbiAgICBjb25zdCBidWYgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbiwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBidWYuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW47IGkrKykge1xuICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICB9XG4gICAgdGhpcy5ub2lzZUJ1ZmZlciA9IGJ1ZjtcbiAgICByZXR1cm4gYnVmO1xuICB9XG5cbiAgcHVibGljIHBsYXlDb3VudGRvd24oc3RlcDogMyB8IDIgfCAxIHwgMCk6IHZvaWQge1xuICAgIHRoaXMuc2FmZVBsYXkoKGN0eCwgb3V0LCBub3cpID0+IHtcbiAgICAgIGlmIChzdGVwID4gMCkge1xuICAgICAgICBjb25zdCBmcmVxID0gc3RlcCA9PT0gMyA/IDUyMy4yNSA6IHN0ZXAgPT09IDIgPyA1ODcuMzMgOiA2NTkuMjU7XG4gICAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgZnJlcSwgJ3RyaWFuZ2xlJywgbm93LCAwLjE0LCAwLjI4KTtcbiAgICAgICAgdGhpcy50b25lKGN0eCwgb3V0LCBmcmVxICogMiwgJ3NpbmUnLCBub3csIDAuMDksIDAuMTIpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gR08hIGJyaWdodCBzcGFya2xpbmcgdHJpYWRcbiAgICAgICAgY29uc3Qgbm90ZXMgPSBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgMTA0Ni41XTtcbiAgICAgICAgbm90ZXMuZm9yRWFjaCgoZiwgaSkgPT4ge1xuICAgICAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgZiwgJ3RyaWFuZ2xlJywgbm93ICsgaSAqIDAuMDMsIDAuMjYsIDAuMjQpO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIC8qKiBBc2NlbmRpbmcgaWRvbCBzcGFya2xlIGNoaW1lIGZvciBub3RlcyAxLi44IChwbHVzIGNyaXNwIHdob29zaCBmb3IgZmxpY2tzKS4gKi9cbiAgcHVibGljIHBsYXlOb3RlSGl0KG51bWJlckluR3JvdXA6IG51bWJlciwgaXNGbGljazogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc2FmZVBsYXkoKGN0eCwgb3V0LCBub3cpID0+IHtcbiAgICAgIC8vIE1ham9yIHNjYWxlIDEuLjg6IEM1IEQ1IEU1IEY1IEc1IEE1IEI1IEM2XG4gICAgICBjb25zdCBzY2FsZSA9IFs1MjMuMjUsIDU4Ny4zMywgNjU5LjI1LCA2OTguNDYsIDc4My45OSwgODgwLjAsIDk4Ny43NywgMTA0Ni41XTtcbiAgICAgIGNvbnN0IGlkeCA9IE1hdGgubWF4KDAsIE1hdGgubWluKHNjYWxlLmxlbmd0aCAtIDEsIG51bWJlckluR3JvdXAgLSAxKSk7XG4gICAgICBjb25zdCBiYXNlID0gc2NhbGVbaWR4XTtcbiAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgYmFzZSwgJ3RyaWFuZ2xlJywgbm93LCAwLjEzLCAwLjI2KTtcbiAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgYmFzZSAqIDEuNSwgJ3NpbmUnLCBub3cgKyAwLjAxNSwgMC4xNCwgMC4yKTtcblxuICAgICAgaWYgKGlzRmxpY2spIHtcbiAgICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDY0MCwgbm93KTtcbiAgICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDIyMDAsIG5vdyArIDAuMSk7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE1LCBub3cpO1xuICAgICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4xMSk7XG4gICAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICAgICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgICAgIG9zYy5zdG9wKG5vdyArIDAuMTIpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgLyoqIFNvZnQsIG5vbi1wdW5pc2hpbmcgbnVkZ2Ugc291bmQgZm9yIHdyb25nIG51bWJlciAvIHdyb25nIGZsaWNrIGRpcmVjdGlvbi4gKi9cbiAgcHVibGljIHBsYXlXcm9uZ0lucHV0KCk6IHZvaWQge1xuICAgIHRoaXMuc2FmZVBsYXkoKGN0eCwgb3V0LCBub3cpID0+IHtcbiAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgMjgwLCAnc2luZScsIG5vdywgMC4wOCwgMC4xMik7XG4gICAgICB0aGlzLnRvbmUoY3R4LCBvdXQsIDIzMCwgJ3NpbmUnLCBub3cgKyAwLjA0LCAwLjA5LCAwLjEpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIFN5bnRoZXNpemVkIGlkb2wgY29uY2VydCBjcm93ZCBjaGVlciBTRS4gKi9cbiAgcHVibGljIHBsYXlDaGVlcihpbnRlbnNpdHk6IDEgfCAyIHwgMyA9IDEpOiB2b2lkIHtcbiAgICB0aGlzLnNhZmVQbGF5KChjdHgsIG91dCwgbm93KSA9PiB7XG4gICAgICBjb25zdCBkdXIgPSBpbnRlbnNpdHkgPT09IDMgPyAxLjAgOiBpbnRlbnNpdHkgPT09IDIgPyAwLjcyIDogMC41O1xuICAgICAgY29uc3Qgdm9sID0gaW50ZW5zaXR5ID09PSAzID8gMC4yMiA6IGludGVuc2l0eSA9PT0gMiA/IDAuMTYgOiAwLjEyO1xuXG4gICAgICBjb25zdCBmb3JtYW50cyA9IFs3MjAsIDEyNTAsIDIxMDBdO1xuICAgICAgZm9ybWFudHMuZm9yRWFjaCgoZnJlcSwgaWR4KSA9PiB7XG4gICAgICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgc3JjLmJ1ZmZlciA9IHRoaXMuZ2V0Tm9pc2VCdWZmZXIoY3R4KTtcbiAgICAgICAgc3JjLmxvb3AgPSB0cnVlO1xuICAgICAgICBjb25zdCBicCA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICAgICAgYnAudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgICAgIGJwLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBub3cpO1xuICAgICAgICBicC5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoZnJlcSAqIDEuMTgsIG5vdyArIGR1ciAqIDAuNDUpO1xuICAgICAgICBicC5mcmVxdWVuY3kubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoZnJlcSAqIDAuOTYsIG5vdyArIGR1cik7XG4gICAgICAgIGJwLlEuc2V0VmFsdWVBdFRpbWUoMi42LCBub3cpO1xuXG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBjb25zdCBsYXllclZvbCA9IHZvbCAqIChpZHggPT09IDEgPyAxLjAgOiAwLjY1KTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUobGF5ZXJWb2wsIG5vdyArIGR1ciAqIDAuMjIpO1xuICAgICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgZHVyKTtcblxuICAgICAgICBzcmMuY29ubmVjdChicCk7XG4gICAgICAgIGJwLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgICBzcmMuc3RhcnQobm93KTtcbiAgICAgICAgc3JjLnN0b3Aobm93ICsgZHVyICsgMC4wMik7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Um91bmRDbGVhcihyb3VuZE51bWJlcjogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5zYWZlUGxheSgoY3R4LCBvdXQsIG5vdykgPT4ge1xuICAgICAgY29uc3Qgbm90ZXMgPVxuICAgICAgICByb3VuZE51bWJlciA9PT0gM1xuICAgICAgICAgID8gWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNSwgMTMxOC41LCAxNTY3Ljk4XVxuICAgICAgICAgIDogWzUyMy4yNSwgNjU5LjI1LCA3ODMuOTksIDEwNDYuNV07XG4gICAgICBub3Rlcy5mb3JFYWNoKChmLCBpKSA9PiB7XG4gICAgICAgIHRoaXMudG9uZShjdHgsIG91dCwgZiwgJ3RyaWFuZ2xlJywgbm93ICsgaSAqIDAuMDQsIDAuMywgMC4yMik7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLnBsYXlDaGVlcihyb3VuZE51bWJlciA9PT0gMyA/IDIgOiAxKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UmVzdWx0RmFuZmFyZShpc05ld0Jlc3Q6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnNhZmVQbGF5KChjdHgsIG91dCwgbm93KSA9PiB7XG4gICAgICBjb25zdCBjaG9yZCA9IGlzTmV3QmVzdFxuICAgICAgICA/IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5LCAxMDQ2LjUsIDEzMTguNSwgMTU2Ny45OF1cbiAgICAgICAgOiBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgMTA0Ni41XTtcbiAgICAgIGNob3JkLmZvckVhY2goKGYsIGkpID0+IHtcbiAgICAgICAgdGhpcy50b25lKGN0eCwgb3V0LCBmLCAndHJpYW5nbGUnLCBub3cgKyBpICogMC4wNiwgMC41NSwgMC4yMik7XG4gICAgICB9KTtcbiAgICB9KTtcbiAgICB0aGlzLnBsYXlDaGVlcihpc05ld0Jlc3QgPyAzIDogMik7XG4gIH1cblxuICBwdWJsaWMgcGxheUJ1dHRvbigpOiB2b2lkIHtcbiAgICB0aGlzLnNhZmVQbGF5KChjdHgsIG91dCwgbm93KSA9PiB7XG4gICAgICB0aGlzLnRvbmUoY3R4LCBvdXQsIDg4MCwgJ3NpbmUnLCBub3csIDAuMDcsIDAuMTgpO1xuICAgICAgdGhpcy50b25lKGN0eCwgb3V0LCAxMzE4LjUsICdzaW5lJywgbm93ICsgMC4wMywgMC4wOSwgMC4xNik7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRvbmUoXG4gICAgY3R4OiBBdWRpb0NvbnRleHQsXG4gICAgb3V0OiBHYWluTm9kZSxcbiAgICBmcmVxOiBudW1iZXIsXG4gICAgdHlwZTogT3NjaWxsYXRvclR5cGUsXG4gICAgc3RhcnRUaW1lOiBudW1iZXIsXG4gICAgZHVyYXRpb246IG51bWJlcixcbiAgICBwZWFrR2FpbjogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gdHlwZTtcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHN0YXJ0VGltZSk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydFRpbWUpO1xuICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZShwZWFrR2Fpbiwgc3RhcnRUaW1lICsgMC4wMDgpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBzdGFydFRpbWUgKyBkdXJhdGlvbik7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHN0YXJ0VGltZSk7XG4gICAgb3NjLnN0b3Aoc3RhcnRUaW1lICsgZHVyYXRpb24gKyAwLjAxKTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3QgaWRvbEF1ZGlvID0gbmV3IElkb2xBdWRpb0VuZ2luZSgpO1xuIiwgImltcG9ydCB7XG4gIEFEVkFOQ0VEX0ZMSUNLX0NPVU5UU19QRVJfTEFORSxcbiAgSU5URVJNRURJQVRFX1BBSVJfQ09VTlRTLFxuICBOT1RFU19QRVJfUk9VTkQsXG4gIFJPVU5EX0ZMSUNLX0NPVU5UUyxcbiAgdHlwZSBEaWZmaWN1bHR5LFxuICB0eXBlIE5vdGVUeXBlLFxuICB0eXBlIFJvdW5kTm90ZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmNvbnN0IEZMSUNLX0RJUlM6IE5vdGVUeXBlW10gPSBbJ3VwJywgJ2Rvd24nLCAnbGVmdCcsICdyaWdodCddO1xuXG4vLyBTYWZlIHBsYXlmaWVsZCB6b25lIHdpdGhpbiA1NDB4OTYwIChiZWxvdyBMSVZFIEhVRCArIE1vbW8gc3BlZWNoIGJ1YmJsZSwgYWJvdmUgdmlld2VyIGNvbW1lbnRzICsgcGVubGlnaHRzKVxuY29uc3QgWk9ORV9NSU5fWCA9IDcyO1xuY29uc3QgWk9ORV9NQVhfWCA9IDQ2ODtcbmNvbnN0IFpPTkVfTUlOX1kgPSAyMzY7XG5jb25zdCBaT05FX01BWF9ZID0gNzI0O1xuXG4vLyBCZWdpbm5lcjogOCBub3RlcywgcmFkaXVzIDQycHggKGRpYW1ldGVyIDg0cHgpIC0+IDExNHB4IG1pbiBjZW50ZXIgZGlzdGFuY2VcbmNvbnN0IEJFR0lOTkVSX01JTl9ESVNUID0gMTE0O1xuXG4vLyBJbnRlcm1lZGlhdGU6IDEwLi4xMiBub3RlcywgcmFkaXVzIDM4cHggKGRpYW1ldGVyIDc2cHgpIC0+IDk2cHggbWluIGNlbnRlciBkaXN0YW5jZVxuY29uc3QgSU5URVJNRURJQVRFX01JTl9ESVNUID0gOTY7XG5jb25zdCBJTlRFUl9MRUZUX01JTl9YID0gNjI7XG5jb25zdCBJTlRFUl9MRUZUX01BWF9YID0gMjMyO1xuY29uc3QgSU5URVJfUklHSFRfTUlOX1ggPSAzMDg7XG5jb25zdCBJTlRFUl9SSUdIVF9NQVhfWCA9IDQ3ODtcbmNvbnN0IElOVEVSX01JTl9ZID0gMjMyO1xuY29uc3QgSU5URVJfTUFYX1kgPSA3MzA7XG5cbi8vIEFkdmFuY2VkOiA4IG5vdGVzIHBlciBsYW5lICgxNiB0b3RhbCksIHJhZGl1cyAzMnB4IChkaWFtZXRlciA2NHB4KSAtPiA3OHB4IG1pbiBjZW50ZXIgZGlzdGFuY2VcbmNvbnN0IEFEVkFOQ0VEX01JTl9ESVNUID0gNzg7XG5jb25zdCBBRFZfTEVGVF9NSU5fWCA9IDU2O1xuY29uc3QgQURWX0xFRlRfTUFYX1ggPSAyMjQ7XG5jb25zdCBBRFZfUklHSFRfTUlOX1ggPSAzMTY7XG5jb25zdCBBRFZfUklHSFRfTUFYX1ggPSA0ODQ7XG5jb25zdCBBRFZfTUlOX1kgPSAyMzI7XG5jb25zdCBBRFZfTUFYX1kgPSA3MzI7XG5cbi8vIEZhbGxiYWNrIG5vbi1vdmVybGFwcGluZyBsYXlvdXRzIGZvciBCZWdpbm5lciAobm9ybWFsaXplZCAwLi4xKVxuY29uc3QgQkVHSU5ORVJfRkFMTEJBQ0tTOiBBcnJheTxBcnJheTxbbnVtYmVyLCBudW1iZXJdPj4gPSBbXG4gIFtcbiAgICBbMC4xNCwgMC4xNF0sIFswLjUwLCAwLjA4XSwgWzAuODYsIDAuMTZdLCBbMC43NCwgMC40Nl0sXG4gICAgWzAuMzIsIDAuNDRdLCBbMC4xNCwgMC43OF0sIFswLjUyLCAwLjg4XSwgWzAuODYsIDAuNzZdLFxuICBdLFxuICBbXG4gICAgWzAuODQsIDAuMTJdLCBbMC40OCwgMC4xNF0sIFswLjE0LCAwLjIyXSwgWzAuMjgsIDAuNTJdLFxuICAgIFswLjY4LCAwLjQ4XSwgWzAuODYsIDAuODBdLCBbMC40OCwgMC44OF0sIFswLjE0LCAwLjgyXSxcbiAgXSxcbiAgW1xuICAgIFswLjE4LCAwLjg0XSwgWzAuMTYsIDAuNDhdLCBbMC4yMiwgMC4xMl0sIFswLjU0LCAwLjI0XSxcbiAgICBbMC44NCwgMC4xNF0sIFswLjgyLCAwLjUwXSwgWzAuNTIsIDAuNjJdLCBbMC44MCwgMC44Nl0sXG4gIF0sXG5dO1xuXG5mdW5jdGlvbiBkaXN0KGF4OiBudW1iZXIsIGF5OiBudW1iZXIsIGJ4OiBudW1iZXIsIGJ5OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTWF0aC5oeXBvdChheCAtIGJ4LCBheSAtIGJ5KTtcbn1cblxuZnVuY3Rpb24gc2h1ZmZsZTxUPihhcnI6IFRbXSk6IFRbXSB7XG4gIGNvbnN0IG91dCA9IGFyci5zbGljZSgpO1xuICBmb3IgKGxldCBpID0gb3V0Lmxlbmd0aCAtIDE7IGkgPiAwOyBpLS0pIHtcbiAgICBjb25zdCBqID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogKGkgKyAxKSk7XG4gICAgY29uc3QgdG1wID0gb3V0W2ldO1xuICAgIG91dFtpXSA9IG91dFtqXTtcbiAgICBvdXRbal0gPSB0bXA7XG4gIH1cbiAgcmV0dXJuIG91dDtcbn1cblxuZnVuY3Rpb24gcmFuZG9tRmxpY2soZXhjbHVkZT86IE5vdGVUeXBlKTogTm90ZVR5cGUge1xuICBjb25zdCBwb29sID0gZXhjbHVkZSA/IEZMSUNLX0RJUlMuZmlsdGVyKChkKSA9PiBkICE9PSBleGNsdWRlKSA6IEZMSUNLX0RJUlM7XG4gIHJldHVybiBwb29sW01hdGguZmxvb3IoTWF0aC5yYW5kb20oKSAqIHBvb2wubGVuZ3RoKV07XG59XG5cbmZ1bmN0aW9uIGNvbGxpZGVzQW55KFxuICB4OiBudW1iZXIsXG4gIHk6IG51bWJlcixcbiAgcHRzOiBSZWFkb25seUFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4sXG4gIG1pbkRpc3Q6IG51bWJlcixcbik6IGJvb2xlYW4ge1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHB0cy5sZW5ndGg7IGkrKykge1xuICAgIGlmIChkaXN0KHgsIHksIHB0c1tpXS54LCBwdHNbaV0ueSkgPCBtaW5EaXN0KSB7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG5mdW5jdGlvbiBnZW5lcmF0ZUJlZ2lubmVyUG9pbnRzKCk6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4ge1xuICBjb25zdCB3ID0gWk9ORV9NQVhfWCAtIFpPTkVfTUlOX1g7XG4gIGNvbnN0IGggPSBaT05FX01BWF9ZIC0gWk9ORV9NSU5fWTtcblxuICBmb3IgKGxldCBhdHRlbXB0ID0gMDsgYXR0ZW1wdCA8IDQwOyBhdHRlbXB0KyspIHtcbiAgICBjb25zdCBwdHM6IEFycmF5PHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfT4gPSBbXTtcbiAgICBsZXQgb2sgPSB0cnVlO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBOT1RFU19QRVJfUk9VTkQ7IGkrKykge1xuICAgICAgbGV0IHBsYWNlZCA9IGZhbHNlO1xuICAgICAgZm9yIChsZXQgdHJpZXMgPSAwOyB0cmllcyA8IDEyMDsgdHJpZXMrKykge1xuICAgICAgICBjb25zdCBjeCA9IFpPTkVfTUlOX1ggKyBNYXRoLnJhbmRvbSgpICogdztcbiAgICAgICAgY29uc3QgY3kgPSBaT05FX01JTl9ZICsgTWF0aC5yYW5kb20oKSAqIGg7XG4gICAgICAgIGlmICghY29sbGlkZXNBbnkoY3gsIGN5LCBwdHMsIEJFR0lOTkVSX01JTl9ESVNUKSkge1xuICAgICAgICAgIHB0cy5wdXNoKHsgeDogTWF0aC5yb3VuZChjeCksIHk6IE1hdGgucm91bmQoY3kpIH0pO1xuICAgICAgICAgIHBsYWNlZCA9IHRydWU7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICghcGxhY2VkKSB7XG4gICAgICAgIG9rID0gZmFsc2U7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAob2sgJiYgcHRzLmxlbmd0aCA9PT0gTk9URVNfUEVSX1JPVU5EKSByZXR1cm4gcHRzO1xuICB9XG5cbiAgY29uc3QgdHBsID0gc2h1ZmZsZShCRUdJTk5FUl9GQUxMQkFDS1NbTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogQkVHSU5ORVJfRkFMTEJBQ0tTLmxlbmd0aCldKTtcbiAgcmV0dXJuIHRwbC5tYXAoKFtueCwgbnldKSA9PiAoe1xuICAgIHg6IE1hdGgucm91bmQoWk9ORV9NSU5fWCArIG54ICogdyksXG4gICAgeTogTWF0aC5yb3VuZChaT05FX01JTl9ZICsgbnkgKiBoKSxcbiAgfSkpO1xufVxuXG5mdW5jdGlvbiBnZW5lcmF0ZUJlZ2lubmVyTm90ZXMocm91bmRJbmRleDogbnVtYmVyKTogUm91bmROb3RlW10ge1xuICBjb25zdCBwdHMgPSBnZW5lcmF0ZUJlZ2lubmVyUG9pbnRzKCk7XG4gIGNvbnN0IGZsaWNrQ291bnQgPSBST1VORF9GTElDS19DT1VOVFNbcm91bmRJbmRleF0gPz8gMDtcblxuICBjb25zdCBmbGlja1Nsb3RzID0gbmV3IFNldDxudW1iZXI+KCk7XG4gIHdoaWxlIChmbGlja1Nsb3RzLnNpemUgPCBNYXRoLm1pbihmbGlja0NvdW50LCBOT1RFU19QRVJfUk9VTkQpKSB7XG4gICAgZmxpY2tTbG90cy5hZGQoTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogTk9URVNfUEVSX1JPVU5EKSk7XG4gIH1cblxuICBjb25zdCBub3RlczogUm91bmROb3RlW10gPSBbXTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBOT1RFU19QRVJfUk9VTkQ7IGkrKykge1xuICAgIGNvbnN0IHR5cGU6IE5vdGVUeXBlID0gZmxpY2tTbG90cy5oYXMoaSkgPyByYW5kb21GbGljaygpIDogJ3RhcCc7XG4gICAgbm90ZXMucHVzaCh7XG4gICAgICBpZDogaSxcbiAgICAgIHJvdW5kSW5kZXgsXG4gICAgICBudW1iZXJJbkdyb3VwOiBpICsgMSxcbiAgICAgIHR5cGUsXG4gICAgICB4OiBwdHNbaV0ueCxcbiAgICAgIHk6IHB0c1tpXS55LFxuICAgICAgY2xlYXJlZDogZmFsc2UsXG4gICAgICBzaWRlOiAnY2VudGVyJyxcbiAgICAgIGlzUGFpcjogZmFsc2UsXG4gICAgfSk7XG4gIH1cbiAgcmV0dXJuIG5vdGVzO1xufVxuXG50eXBlIFBhaXJQYXR0ZXJuID0gJ3NpbXVsdGFuZW91c190YXAnIHwgJ3RhcF9wbHVzX2ZsaWNrJyB8ICdkaWZmX2RvdWJsZV9mbGljayc7XG5cbmZ1bmN0aW9uIGJ1aWxkUGFpclBhdHRlcm5zKHBhaXJDb3VudDogbnVtYmVyLCByb3VuZEluZGV4OiBudW1iZXIpOiBQYWlyUGF0dGVybltdIHtcbiAgLy8gQWx3YXlzIGVuc3VyZSBhbGwgdGhyZWUgcGFpciB0eXBlcyBhcHBlYXIgYWNyb3NzIHJvdW5kcyAoYW5kIGluIDMtcGFpciAvIDQtcGFpciByb3VuZHMpXG4gIGlmIChwYWlyQ291bnQgPD0gMikge1xuICAgIC8vIFJvdW5kIDEgKDIgcGFpcnMpOiBzaW11bHRhbmVvdXNfdGFwICsgZWl0aGVyIHRhcF9wbHVzX2ZsaWNrIG9yIGRpZmZfZG91YmxlX2ZsaWNrXG4gICAgY29uc3Qgc2Vjb25kOiBQYWlyUGF0dGVybiA9IHJvdW5kSW5kZXggPT09IDBcbiAgICAgID8gKE1hdGgucmFuZG9tKCkgPCAwLjUgPyAndGFwX3BsdXNfZmxpY2snIDogJ2RpZmZfZG91YmxlX2ZsaWNrJylcbiAgICAgIDogJ3RhcF9wbHVzX2ZsaWNrJztcbiAgICByZXR1cm4gc2h1ZmZsZTxQYWlyUGF0dGVybj4oWydzaW11bHRhbmVvdXNfdGFwJywgc2Vjb25kXSk7XG4gIH1cbiAgY29uc3QgYmFzZTogUGFpclBhdHRlcm5bXSA9IFsnc2ltdWx0YW5lb3VzX3RhcCcsICd0YXBfcGx1c19mbGljaycsICdkaWZmX2RvdWJsZV9mbGljayddO1xuICBjb25zdCBhbGw6IFBhaXJQYXR0ZXJuW10gPSBbJ3NpbXVsdGFuZW91c190YXAnLCAndGFwX3BsdXNfZmxpY2snLCAnZGlmZl9kb3VibGVfZmxpY2snXTtcbiAgd2hpbGUgKGJhc2UubGVuZ3RoIDwgcGFpckNvdW50KSB7XG4gICAgYmFzZS5wdXNoKGFsbFtNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiBhbGwubGVuZ3RoKV0pO1xuICB9XG4gIHJldHVybiBzaHVmZmxlKGJhc2UpO1xufVxuXG5mdW5jdGlvbiB0eXBlc0ZvclBhaXJQYXR0ZXJuKHBhdHRlcm46IFBhaXJQYXR0ZXJuKTogW05vdGVUeXBlLCBOb3RlVHlwZV0ge1xuICBpZiAocGF0dGVybiA9PT0gJ3NpbXVsdGFuZW91c190YXAnKSB7XG4gICAgcmV0dXJuIFsndGFwJywgJ3RhcCddO1xuICB9XG4gIGlmIChwYXR0ZXJuID09PSAndGFwX3BsdXNfZmxpY2snKSB7XG4gICAgY29uc3QgZiA9IHJhbmRvbUZsaWNrKCk7XG4gICAgcmV0dXJuIE1hdGgucmFuZG9tKCkgPCAwLjUgPyBbJ3RhcCcsIGZdIDogW2YsICd0YXAnXTtcbiAgfVxuICAvLyBkaWZmX2RvdWJsZV9mbGljazogdHdvIGRpZmZlcmVudCBkaXJlY3Rpb25zIChlLmcuIHVwICYgcmlnaHQpXG4gIGNvbnN0IGZpcnN0ID0gcmFuZG9tRmxpY2soKTtcbiAgY29uc3Qgc2Vjb25kID0gcmFuZG9tRmxpY2soZmlyc3QpO1xuICByZXR1cm4gW2ZpcnN0LCBzZWNvbmRdO1xufVxuXG5mdW5jdGlvbiBnZW5lcmF0ZUludGVybWVkaWF0ZU5vdGVzKHJvdW5kSW5kZXg6IG51bWJlcik6IFJvdW5kTm90ZVtdIHtcbiAgY29uc3QgcGFpckNvdW50ID0gSU5URVJNRURJQVRFX1BBSVJfQ09VTlRTW3JvdW5kSW5kZXhdID8/IDI7XG4gIGNvbnN0IHBhaXJOdW1iZXJzID0gbmV3IFNldDxudW1iZXI+KFxuICAgIHNodWZmbGUoWzEsIDIsIDMsIDQsIDUsIDYsIDcsIDhdKS5zbGljZSgwLCBwYWlyQ291bnQpLFxuICApO1xuICBjb25zdCBwYXR0ZXJucyA9IGJ1aWxkUGFpclBhdHRlcm5zKHBhaXJDb3VudCwgcm91bmRJbmRleCk7XG5cbiAgLy8gUGljayAxLi4yIGZsaWNrcyBhbW9uZyBzaW5nbGUgbm90ZXMgdG9vXG4gIGNvbnN0IHNpbmdsZU51bWJlcnMgPSBbMSwgMiwgMywgNCwgNSwgNiwgNywgOF0uZmlsdGVyKChuKSA9PiAhcGFpck51bWJlcnMuaGFzKG4pKTtcbiAgY29uc3Qgc2luZ2xlRmxpY2tDb3VudCA9IE1hdGgubWluKHNpbmdsZU51bWJlcnMubGVuZ3RoLCByb3VuZEluZGV4ID09PSAwID8gMSA6IDIpO1xuICBjb25zdCBzaW5nbGVGbGlja1NldCA9IG5ldyBTZXQ8bnVtYmVyPihzaHVmZmxlKHNpbmdsZU51bWJlcnMpLnNsaWNlKDAsIHNpbmdsZUZsaWNrQ291bnQpKTtcblxuICAvLyBQbGFjZSBwYWlycyBmaXJzdCAobGVmdCBoYWxmICsgcmlnaHQgaGFsZiksIHRoZW4gc2luZ2xlcyBhbnl3aGVyZSwgYWxsIHdpdGggemVybyBvdmVybGFwXG4gIGNvbnN0IHBsYWNlZFBvc2l0aW9ucyA9IG5ldyBNYXA8c3RyaW5nLCB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0+KCk7XG5cbiAgbGV0IHBsYWNlbWVudE9rID0gZmFsc2U7XG4gIGZvciAobGV0IGF0dGVtcHQgPSAwOyBhdHRlbXB0IDwgNjA7IGF0dGVtcHQrKykge1xuICAgIHBsYWNlZFBvc2l0aW9ucy5jbGVhcigpO1xuICAgIGNvbnN0IGFsbFB0czogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiA9IFtdO1xuICAgIGxldCBvayA9IHRydWU7XG5cbiAgICAvLyAxLiBQbGFjZSBhbGwgcGFpcnNcbiAgICBmb3IgKGNvbnN0IG51bSBvZiBwYWlyTnVtYmVycykge1xuICAgICAgbGV0IHBhaXJQbGFjZWQgPSBmYWxzZTtcbiAgICAgIGZvciAobGV0IHRyaWVzID0gMDsgdHJpZXMgPCAxNDA7IHRyaWVzKyspIHtcbiAgICAgICAgY29uc3QgbHggPSBJTlRFUl9MRUZUX01JTl9YICsgTWF0aC5yYW5kb20oKSAqIChJTlRFUl9MRUZUX01BWF9YIC0gSU5URVJfTEVGVF9NSU5fWCk7XG4gICAgICAgIGNvbnN0IGx5ID0gSU5URVJfTUlOX1kgKyBNYXRoLnJhbmRvbSgpICogKElOVEVSX01BWF9ZIC0gSU5URVJfTUlOX1kpO1xuICAgICAgICBpZiAoY29sbGlkZXNBbnkobHgsIGx5LCBhbGxQdHMsIElOVEVSTUVESUFURV9NSU5fRElTVCkpIGNvbnRpbnVlO1xuXG4gICAgICAgIGNvbnN0IHJ4ID0gSU5URVJfUklHSFRfTUlOX1ggKyBNYXRoLnJhbmRvbSgpICogKElOVEVSX1JJR0hUX01BWF9YIC0gSU5URVJfUklHSFRfTUlOX1gpO1xuICAgICAgICAvLyBLZWVwIHBhcnRuZXIgd2l0aGluIHJlYXNvbmFibGUgdmVydGljYWwgYmFuZCBmb3IgY2xlYXIgcmFpbmJvdyByZWFkYWJpbGl0eVxuICAgICAgICBjb25zdCByeU1pbiA9IE1hdGgubWF4KElOVEVSX01JTl9ZLCBseSAtIDE3MCk7XG4gICAgICAgIGNvbnN0IHJ5TWF4ID0gTWF0aC5taW4oSU5URVJfTUFYX1ksIGx5ICsgMTcwKTtcbiAgICAgICAgY29uc3QgcnkgPSByeU1pbiArIE1hdGgucmFuZG9tKCkgKiAocnlNYXggLSByeU1pbik7XG4gICAgICAgIGlmIChkaXN0KGx4LCBseSwgcngsIHJ5KSA8IElOVEVSTUVESUFURV9NSU5fRElTVCkgY29udGludWU7XG4gICAgICAgIGlmIChjb2xsaWRlc0FueShyeCwgcnksIGFsbFB0cywgSU5URVJNRURJQVRFX01JTl9ESVNUKSkgY29udGludWU7XG5cbiAgICAgICAgY29uc3QgcEwgPSB7IHg6IE1hdGgucm91bmQobHgpLCB5OiBNYXRoLnJvdW5kKGx5KSB9O1xuICAgICAgICBjb25zdCBwUiA9IHsgeDogTWF0aC5yb3VuZChyeCksIHk6IE1hdGgucm91bmQocnkpIH07XG4gICAgICAgIGFsbFB0cy5wdXNoKHBMLCBwUik7XG4gICAgICAgIHBsYWNlZFBvc2l0aW9ucy5zZXQoYCR7bnVtfTpMYCwgcEwpO1xuICAgICAgICBwbGFjZWRQb3NpdGlvbnMuc2V0KGAke251bX06UmAsIHBSKTtcbiAgICAgICAgcGFpclBsYWNlZCA9IHRydWU7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgICAgaWYgKCFwYWlyUGxhY2VkKSB7XG4gICAgICAgIG9rID0gZmFsc2U7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIFBsYWNlIHNpbmdsZXNcbiAgICBpZiAob2spIHtcbiAgICAgIGZvciAoY29uc3QgbnVtIG9mIHNpbmdsZU51bWJlcnMpIHtcbiAgICAgICAgbGV0IHNpbmdsZVBsYWNlZCA9IGZhbHNlO1xuICAgICAgICBmb3IgKGxldCB0cmllcyA9IDA7IHRyaWVzIDwgMTQwOyB0cmllcysrKSB7XG4gICAgICAgICAgY29uc3Qgc3ggPSBJTlRFUl9MRUZUX01JTl9YICsgTWF0aC5yYW5kb20oKSAqIChJTlRFUl9SSUdIVF9NQVhfWCAtIElOVEVSX0xFRlRfTUlOX1gpO1xuICAgICAgICAgIGNvbnN0IHN5ID0gSU5URVJfTUlOX1kgKyBNYXRoLnJhbmRvbSgpICogKElOVEVSX01BWF9ZIC0gSU5URVJfTUlOX1kpO1xuICAgICAgICAgIGlmICghY29sbGlkZXNBbnkoc3gsIHN5LCBhbGxQdHMsIElOVEVSTUVESUFURV9NSU5fRElTVCkpIHtcbiAgICAgICAgICAgIGNvbnN0IHBTID0geyB4OiBNYXRoLnJvdW5kKHN4KSwgeTogTWF0aC5yb3VuZChzeSkgfTtcbiAgICAgICAgICAgIGFsbFB0cy5wdXNoKHBTKTtcbiAgICAgICAgICAgIHBsYWNlZFBvc2l0aW9ucy5zZXQoYCR7bnVtfTpDYCwgcFMpO1xuICAgICAgICAgICAgc2luZ2xlUGxhY2VkID0gdHJ1ZTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBpZiAoIXNpbmdsZVBsYWNlZCkge1xuICAgICAgICAgIG9rID0gZmFsc2U7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAob2spIHtcbiAgICAgIHBsYWNlbWVudE9rID0gdHJ1ZTtcbiAgICAgIGJyZWFrO1xuICAgIH1cbiAgfVxuXG4gIC8vIERldGVybWluaXN0aWMgbm9uLW92ZXJsYXBwaW5nIDR4MyBncmlkIGZhbGxiYWNrIGlmIHJhbmRvbSBldmVyIHNhdHVyYXRlc1xuICBpZiAoIXBsYWNlbWVudE9rKSB7XG4gICAgcGxhY2VkUG9zaXRpb25zLmNsZWFyKCk7XG4gICAgY29uc3QgbGVmdFNsb3RzID0gc2h1ZmZsZShbXG4gICAgICB7IHg6IDk2LCB5OiAyNjggfSwgeyB4OiAyMDQsIHk6IDMxMCB9LFxuICAgICAgeyB4OiA5NiwgeTogNDEwIH0sIHsgeDogMjA0LCB5OiA0NjAgfSxcbiAgICAgIHsgeDogOTYsIHk6IDU1NSB9LCB7IHg6IDIwNCwgeTogNjEwIH0sXG4gICAgICB7IHg6IDk2LCB5OiA3MDAgfSxcbiAgICBdKTtcbiAgICBjb25zdCByaWdodFNsb3RzID0gc2h1ZmZsZShbXG4gICAgICB7IHg6IDQ0NCwgeTogMjY4IH0sIHsgeDogMzM2LCB5OiAzMTAgfSxcbiAgICAgIHsgeDogNDQ0LCB5OiA0MTAgfSwgeyB4OiAzMzYsIHk6IDQ2MCB9LFxuICAgICAgeyB4OiA0NDQsIHk6IDU1NSB9LCB7IHg6IDMzNiwgeTogNjEwIH0sXG4gICAgICB7IHg6IDQ0NCwgeTogNzAwIH0sXG4gICAgXSk7XG4gICAgbGV0IGxpID0gMDtcbiAgICBsZXQgcmkgPSAwO1xuICAgIGZvciAoY29uc3QgbnVtIG9mIHBhaXJOdW1iZXJzKSB7XG4gICAgICBwbGFjZWRQb3NpdGlvbnMuc2V0KGAke251bX06TGAsIGxlZnRTbG90c1tsaSsrXSk7XG4gICAgICBwbGFjZWRQb3NpdGlvbnMuc2V0KGAke251bX06UmAsIHJpZ2h0U2xvdHNbcmkrK10pO1xuICAgIH1cbiAgICBjb25zdCByZW1haW5pbmcgPSBzaHVmZmxlKFsuLi5sZWZ0U2xvdHMuc2xpY2UobGkpLCAuLi5yaWdodFNsb3RzLnNsaWNlKHJpKV0pO1xuICAgIHNpbmdsZU51bWJlcnMuZm9yRWFjaCgobnVtLCBpZHgpID0+IHtcbiAgICAgIHBsYWNlZFBvc2l0aW9ucy5zZXQoYCR7bnVtfTpDYCwgcmVtYWluaW5nW2lkeF0pO1xuICAgIH0pO1xuICB9XG5cbiAgY29uc3Qgbm90ZXM6IFJvdW5kTm90ZVtdID0gW107XG4gIGxldCBuZXh0SWQgPSAwO1xuICBsZXQgcGF0dGVybklkeCA9IDA7XG5cbiAgZm9yIChsZXQgbnVtID0gMTsgbnVtIDw9IE5PVEVTX1BFUl9ST1VORDsgbnVtKyspIHtcbiAgICBpZiAocGFpck51bWJlcnMuaGFzKG51bSkpIHtcbiAgICAgIGNvbnN0IFt0eXBlTCwgdHlwZVJdID0gdHlwZXNGb3JQYWlyUGF0dGVybihwYXR0ZXJuc1twYXR0ZXJuSWR4KytdKTtcbiAgICAgIGNvbnN0IHBMID0gcGxhY2VkUG9zaXRpb25zLmdldChgJHtudW19OkxgKSE7XG4gICAgICBjb25zdCBwUiA9IHBsYWNlZFBvc2l0aW9ucy5nZXQoYCR7bnVtfTpSYCkhO1xuICAgICAgbm90ZXMucHVzaCh7XG4gICAgICAgIGlkOiBuZXh0SWQrKyxcbiAgICAgICAgcm91bmRJbmRleCxcbiAgICAgICAgbnVtYmVySW5Hcm91cDogbnVtLFxuICAgICAgICB0eXBlOiB0eXBlTCxcbiAgICAgICAgeDogcEwueCxcbiAgICAgICAgeTogcEwueSxcbiAgICAgICAgY2xlYXJlZDogZmFsc2UsXG4gICAgICAgIHNpZGU6ICdsZWZ0JyxcbiAgICAgICAgaXNQYWlyOiB0cnVlLFxuICAgICAgfSk7XG4gICAgICBub3Rlcy5wdXNoKHtcbiAgICAgICAgaWQ6IG5leHRJZCsrLFxuICAgICAgICByb3VuZEluZGV4LFxuICAgICAgICBudW1iZXJJbkdyb3VwOiBudW0sXG4gICAgICAgIHR5cGU6IHR5cGVSLFxuICAgICAgICB4OiBwUi54LFxuICAgICAgICB5OiBwUi55LFxuICAgICAgICBjbGVhcmVkOiBmYWxzZSxcbiAgICAgICAgc2lkZTogJ3JpZ2h0JyxcbiAgICAgICAgaXNQYWlyOiB0cnVlLFxuICAgICAgfSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IHBDID0gcGxhY2VkUG9zaXRpb25zLmdldChgJHtudW19OkNgKSE7XG4gICAgICBub3Rlcy5wdXNoKHtcbiAgICAgICAgaWQ6IG5leHRJZCsrLFxuICAgICAgICByb3VuZEluZGV4LFxuICAgICAgICBudW1iZXJJbkdyb3VwOiBudW0sXG4gICAgICAgIHR5cGU6IHNpbmdsZUZsaWNrU2V0LmhhcyhudW0pID8gcmFuZG9tRmxpY2soKSA6ICd0YXAnLFxuICAgICAgICB4OiBwQy54LFxuICAgICAgICB5OiBwQy55LFxuICAgICAgICBjbGVhcmVkOiBmYWxzZSxcbiAgICAgICAgc2lkZTogJ2NlbnRlcicsXG4gICAgICAgIGlzUGFpcjogZmFsc2UsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICByZXR1cm4gbm90ZXM7XG59XG5cbmZ1bmN0aW9uIGdlbmVyYXRlTGFuZVBvaW50cyhcbiAgbWluWDogbnVtYmVyLFxuICBtYXhYOiBudW1iZXIsXG4gIG1pblk6IG51bWJlcixcbiAgbWF4WTogbnVtYmVyLFxuKTogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiB7XG4gIGNvbnN0IHcgPSBtYXhYIC0gbWluWDtcbiAgY29uc3QgaCA9IG1heFkgLSBtaW5ZO1xuXG4gIGZvciAobGV0IGF0dGVtcHQgPSAwOyBhdHRlbXB0IDwgNTA7IGF0dGVtcHQrKykge1xuICAgIGNvbnN0IHB0czogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiA9IFtdO1xuICAgIGxldCBvayA9IHRydWU7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBOT1RFU19QRVJfUk9VTkQ7IGkrKykge1xuICAgICAgbGV0IHBsYWNlZCA9IGZhbHNlO1xuICAgICAgZm9yIChsZXQgdHJpZXMgPSAwOyB0cmllcyA8IDE0MDsgdHJpZXMrKykge1xuICAgICAgICBjb25zdCBjeCA9IG1pblggKyBNYXRoLnJhbmRvbSgpICogdztcbiAgICAgICAgY29uc3QgY3kgPSBtaW5ZICsgTWF0aC5yYW5kb20oKSAqIGg7XG4gICAgICAgIGlmICghY29sbGlkZXNBbnkoY3gsIGN5LCBwdHMsIEFEVkFOQ0VEX01JTl9ESVNUKSkge1xuICAgICAgICAgIHB0cy5wdXNoKHsgeDogTWF0aC5yb3VuZChjeCksIHk6IE1hdGgucm91bmQoY3kpIH0pO1xuICAgICAgICAgIHBsYWNlZCA9IHRydWU7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIGlmICghcGxhY2VkKSB7XG4gICAgICAgIG9rID0gZmFsc2U7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAob2sgJiYgcHRzLmxlbmd0aCA9PT0gTk9URVNfUEVSX1JPVU5EKSByZXR1cm4gcHRzO1xuICB9XG5cbiAgLy8gRmFsbGJhY2s6IHNodWZmbGVkIDJ4NCBzdGFnZ2VyZWQgZ3JpZCBpbnNpZGUgdGhlIGxhbmUgKGd1YXJhbnRlZWQgPj0gODRweCBhcGFydClcbiAgY29uc3QgY29sMCA9IE1hdGgucm91bmQobWluWCArIHcgKiAwLjIyKTtcbiAgY29uc3QgY29sMSA9IE1hdGgucm91bmQobWluWCArIHcgKiAwLjc4KTtcbiAgY29uc3Qgcm93cyA9IFswLjA2LCAwLjM0LCAwLjYyLCAwLjkwXTtcbiAgY29uc3QgZ3JpZDogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlciB9PiA9IFtdO1xuICBmb3IgKGxldCByID0gMDsgciA8IDQ7IHIrKykge1xuICAgIGNvbnN0IGJhc2VZID0gbWluWSArIHJvd3Nbcl0gKiBoO1xuICAgIGdyaWQucHVzaCh7IHg6IGNvbDAsIHk6IE1hdGgucm91bmQoYmFzZVkpIH0pO1xuICAgIGdyaWQucHVzaCh7IHg6IGNvbDEsIHk6IE1hdGgucm91bmQoTWF0aC5taW4obWF4WSwgYmFzZVkgKyAyNCkpIH0pO1xuICB9XG4gIHJldHVybiBzaHVmZmxlKGdyaWQpO1xufVxuXG5mdW5jdGlvbiBnZW5lcmF0ZUFkdmFuY2VkTm90ZXMocm91bmRJbmRleDogbnVtYmVyKTogUm91bmROb3RlW10ge1xuICBjb25zdCBmbGlja1BlckxhbmUgPSBBRFZBTkNFRF9GTElDS19DT1VOVFNfUEVSX0xBTkVbcm91bmRJbmRleF0gPz8gMjtcbiAgY29uc3QgbGVmdFB0cyA9IGdlbmVyYXRlTGFuZVBvaW50cyhBRFZfTEVGVF9NSU5fWCwgQURWX0xFRlRfTUFYX1gsIEFEVl9NSU5fWSwgQURWX01BWF9ZKTtcbiAgY29uc3QgcmlnaHRQdHMgPSBnZW5lcmF0ZUxhbmVQb2ludHMoQURWX1JJR0hUX01JTl9YLCBBRFZfUklHSFRfTUFYX1gsIEFEVl9NSU5fWSwgQURWX01BWF9ZKTtcblxuICBjb25zdCBsZWZ0RmxpY2tzID0gbmV3IFNldDxudW1iZXI+KFxuICAgIHNodWZmbGUoWzAsIDEsIDIsIDMsIDQsIDUsIDYsIDddKS5zbGljZSgwLCBmbGlja1BlckxhbmUpLFxuICApO1xuICBjb25zdCByaWdodEZsaWNrcyA9IG5ldyBTZXQ8bnVtYmVyPihcbiAgICBzaHVmZmxlKFswLCAxLCAyLCAzLCA0LCA1LCA2LCA3XSkuc2xpY2UoMCwgZmxpY2tQZXJMYW5lKSxcbiAgKTtcblxuICBjb25zdCBub3RlczogUm91bmROb3RlW10gPSBbXTtcbiAgbGV0IG5leHRJZCA9IDA7XG5cbiAgZm9yIChsZXQgaSA9IDA7IGkgPCBOT1RFU19QRVJfUk9VTkQ7IGkrKykge1xuICAgIG5vdGVzLnB1c2goe1xuICAgICAgaWQ6IG5leHRJZCsrLFxuICAgICAgcm91bmRJbmRleCxcbiAgICAgIG51bWJlckluR3JvdXA6IGkgKyAxLFxuICAgICAgdHlwZTogbGVmdEZsaWNrcy5oYXMoaSkgPyByYW5kb21GbGljaygpIDogJ3RhcCcsXG4gICAgICB4OiBsZWZ0UHRzW2ldLngsXG4gICAgICB5OiBsZWZ0UHRzW2ldLnksXG4gICAgICBjbGVhcmVkOiBmYWxzZSxcbiAgICAgIHNpZGU6ICdsZWZ0JyxcbiAgICAgIGlzUGFpcjogZmFsc2UsXG4gICAgICBsYW5lOiAnbGVmdCcsXG4gICAgfSk7XG4gIH1cblxuICBmb3IgKGxldCBpID0gMDsgaSA8IE5PVEVTX1BFUl9ST1VORDsgaSsrKSB7XG4gICAgbm90ZXMucHVzaCh7XG4gICAgICBpZDogbmV4dElkKyssXG4gICAgICByb3VuZEluZGV4LFxuICAgICAgbnVtYmVySW5Hcm91cDogaSArIDEsXG4gICAgICB0eXBlOiByaWdodEZsaWNrcy5oYXMoaSkgPyByYW5kb21GbGljaygpIDogJ3RhcCcsXG4gICAgICB4OiByaWdodFB0c1tpXS54LFxuICAgICAgeTogcmlnaHRQdHNbaV0ueSxcbiAgICAgIGNsZWFyZWQ6IGZhbHNlLFxuICAgICAgc2lkZTogJ3JpZ2h0JyxcbiAgICAgIGlzUGFpcjogZmFsc2UsXG4gICAgICBsYW5lOiAncmlnaHQnLFxuICAgIH0pO1xuICB9XG5cbiAgcmV0dXJuIG5vdGVzO1xufVxuXG4vKipcbiAqIEdlbmVyYXRlcyBub24tb3ZlcmxhcHBpbmcgbm90ZXMgZm9yIHRoZSBnaXZlbiBkaWZmaWN1bHR5IGFuZCByb3VuZCBpbmRleCAoMC4uMikuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBnZW5lcmF0ZVJvdW5kTm90ZXMoXG4gIHJvdW5kSW5kZXg6IG51bWJlcixcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eSA9ICdiZWdpbm5lcicsXG4pOiBSb3VuZE5vdGVbXSB7XG4gIGlmIChkaWZmaWN1bHR5ID09PSAnaW50ZXJtZWRpYXRlJykge1xuICAgIHJldHVybiBnZW5lcmF0ZUludGVybWVkaWF0ZU5vdGVzKHJvdW5kSW5kZXgpO1xuICB9XG4gIGlmIChkaWZmaWN1bHR5ID09PSAnYWR2YW5jZWQnKSB7XG4gICAgcmV0dXJuIGdlbmVyYXRlQWR2YW5jZWROb3Rlcyhyb3VuZEluZGV4KTtcbiAgfVxuICByZXR1cm4gZ2VuZXJhdGVCZWdpbm5lck5vdGVzKHJvdW5kSW5kZXgpO1xufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IGlkb2xBdWRpbyB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7XG4gIGNvbW1pdFJ1blJlY29yZCxcbiAgZ2V0QmVzdE1hcCxcbiAgb25SZWNvcmRVcGRhdGVkLFxuICByZXNvbHZlQmVzdFRpbWUsXG4gIHJvdW5kVGltZVNlYyxcbn0gZnJvbSAnLi4vc3RvcmFnZSc7XG5pbXBvcnQge1xuICBERUZBVUxUX0JFU1RfVElNRV9TRUMsXG4gIERJRkZJQ1VMVElFUyxcbiAgRElGRklDVUxUWV9JTkZPLFxuICBGT05UX0RJU1BMQVksXG4gIEZPTlRfSlAsXG4gIE5PVEVTX1BFUl9ST1VORCxcbiAgU1RBR0VfSCxcbiAgU1RBR0VfVyxcbiAgVE9UQUxfUk9VTkRTLFxuICB0eXBlIERpZmZpY3VsdHksXG4gIHR5cGUgUnVuU3RhdHMsXG59IGZyb20gJy4uL3R5cGVzJztcblxuZXhwb3J0IGNsYXNzIFJlc3VsdFNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgcHJpdmF0ZSBzdGF0cyE6IFJ1blN0YXRzO1xuICBwcml2YXRlIGlzTmV3QmVzdCA9IGZhbHNlO1xuICBwcml2YXRlIGJlc3RUb3RhbFNlYzogbnVtYmVyID0gREVGQVVMVF9CRVNUX1RJTUVfU0VDO1xuICBwcml2YXRlIG1vbW8hOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHByaXZhdGUgcGVubGlnaHRzOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2VbXSA9IFtdO1xuICBwcml2YXRlIGVsYXBzZWQgPSAwO1xuICBwcml2YXRlIHRyYW5zaXRpb25pbmcgPSBmYWxzZTtcbiAgcHJpdmF0ZSBsYXN0VG91Y2hBdCA9IDA7XG4gIHByaXZhdGUgdW5zdWJSZWNvcmQ/OiAoKSA9PiB2b2lkO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHN1cGVyKCdSZXN1bHRTY2VuZScpO1xuICB9XG5cbiAgaW5pdChkYXRhPzogeyBzdGF0cz86IFJ1blN0YXRzIH0pOiB2b2lkIHtcbiAgICB0aGlzLmVsYXBzZWQgPSAwO1xuICAgIHRoaXMudHJhbnNpdGlvbmluZyA9IGZhbHNlO1xuICAgIHRoaXMubGFzdFRvdWNoQXQgPSAwO1xuICAgIHRoaXMucGVubGlnaHRzID0gW107XG4gICAgdGhpcy51bnN1YlJlY29yZD8uKCk7XG4gICAgdGhpcy51bnN1YlJlY29yZCA9IHVuZGVmaW5lZDtcblxuICAgIGNvbnN0IHJhd0RpZmYgPSBkYXRhPy5zdGF0cz8uZGlmZmljdWx0eTtcbiAgICBjb25zdCBkaWZmaWN1bHR5OiBEaWZmaWN1bHR5ID1cbiAgICAgIHJhd0RpZmYgJiYgRElGRklDVUxUSUVTLmluY2x1ZGVzKHJhd0RpZmYpID8gcmF3RGlmZiA6ICdiZWdpbm5lcic7XG5cbiAgICBjb25zdCByYXdMYXBzID0gZGF0YT8uc3RhdHM/LmxhcFRpbWVzO1xuICAgIGNvbnN0IGxhcHMgPVxuICAgICAgQXJyYXkuaXNBcnJheShyYXdMYXBzKSAmJiByYXdMYXBzLmxlbmd0aCA9PT0gVE9UQUxfUk9VTkRTXG4gICAgICAgID8gcmF3TGFwcy5tYXAoKHYpID0+IHJvdW5kVGltZVNlYyh2KSlcbiAgICAgICAgOiBbMC4wMSwgMC4wMSwgMC4wMV07XG4gICAgY29uc3Qgc3VtID0gcm91bmRUaW1lU2VjKGxhcHMucmVkdWNlKChhLCBiKSA9PiBhICsgYiwgMCkpO1xuXG4gICAgdGhpcy5zdGF0cyA9IHtcbiAgICAgIGRpZmZpY3VsdHksXG4gICAgICBsYXBUaW1lczogbGFwcyxcbiAgICAgIHRvdGFsVGltZVNlYzogZGF0YT8uc3RhdHM/LnRvdGFsVGltZVNlYyA/IHJvdW5kVGltZVNlYyhkYXRhLnN0YXRzLnRvdGFsVGltZVNlYykgOiBzdW0sXG4gICAgICBtaXN0YWtlQ291bnQ6IGRhdGE/LnN0YXRzPy5taXN0YWtlQ291bnQgPz8gMCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBpc1N5bnRoZXRpY01vdXNlKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKTogYm9vbGVhbiB7XG4gICAgY29uc3QgcG9pbnRlclR5cGUgPSAocC5ldmVudCBhcyBQb2ludGVyRXZlbnQgfCB1bmRlZmluZWQpPy5wb2ludGVyVHlwZTtcbiAgICBjb25zdCBpc1RvdWNoID0gQm9vbGVhbihwLndhc1RvdWNoIHx8IHBvaW50ZXJUeXBlID09PSAndG91Y2gnKTtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAoaXNUb3VjaCkge1xuICAgICAgdGhpcy5sYXN0VG91Y2hBdCA9IG5vdztcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMubGFzdFRvdWNoQXQgPiAwICYmIG5vdyAtIHRoaXMubGFzdFRvdWNoQXQgPCA0NTA7XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3QgZGlmZiA9IHRoaXMuc3RhdHMuZGlmZmljdWx0eTtcbiAgICBjb25zdCBkaWZmSW5mbyA9IERJRkZJQ1VMVFlfSU5GT1tkaWZmXTtcblxuICAgIC8vIENvbW1pdCByZWNvcmQgc3luY2hyb25vdXNseSBmb3IgdGhpcyBkaWZmaWN1bHR5IHNvIHdlIGtub3cgaWYgaXQncyBhIE5ldyBCZXN0XG4gICAgY29uc3QgcmVzID0gY29tbWl0UnVuUmVjb3JkKGRpZmYsIHRoaXMuc3RhdHMudG90YWxUaW1lU2VjKTtcbiAgICB0aGlzLmlzTmV3QmVzdCA9IHJlcy5pc05ld0Jlc3Q7XG4gICAgdGhpcy5iZXN0VG90YWxTZWMgPSByZXNvbHZlQmVzdFRpbWUocmVzLmRpZmZSZWNvcmQuYmVzdFRvdGFsU2VjKTtcblxuICAgIC8vIFN0YWdlIGJhY2tncm91bmRcbiAgICBjb25zdCBiZyA9IHRoaXMuYWRkLmltYWdlKFNUQUdFX1cgLyAyLCBTVEFHRV9IIC8gMiwgJ3N0YWdlX2JnJyk7XG4gICAgY29uc3QgYmdTY2FsZSA9IE1hdGgubWF4KFNUQUdFX1cgLyBiZy53aWR0aCwgU1RBR0VfSCAvIGJnLmhlaWdodCk7XG4gICAgYmcuc2V0U2NhbGUoYmdTY2FsZSkuc2V0RGVwdGgoMCk7XG5cbiAgICAvLyBXYXJtIGNlbGVicmF0b3J5IGdsb3dcbiAgICB0aGlzLmFkZFxuICAgICAgLmltYWdlKFNUQUdFX1cgLyAyLCAyNTUsICdnbG93X3B0JylcbiAgICAgIC5zZXRTY2FsZSg3LjUpXG4gICAgICAuc2V0VGludCgweGZmYTZkOClcbiAgICAgIC5zZXRBbHBoYSgwLjM2KVxuICAgICAgLnNldERlcHRoKDIpO1xuXG4gICAgLy8gU3dpcmxpbmcgY2VsZWJyYXRpb24gcGFydGljbGVzXG4gICAgdGhpcy5hZGRcbiAgICAgIC5wYXJ0aWNsZXMoMCwgMCwgJ3N0YXJfcHQnLCB7XG4gICAgICAgIHg6IHsgbWluOiAyMCwgbWF4OiBTVEFHRV9XIC0gMjAgfSxcbiAgICAgICAgeTogeyBtaW46IC0xMCwgbWF4OiAzMCB9LFxuICAgICAgICBsaWZlc3BhbjogNDUwMCxcbiAgICAgICAgc3BlZWRZOiB7IG1pbjogMzUsIG1heDogODUgfSxcbiAgICAgICAgc3BlZWRYOiB7IG1pbjogLTI1LCBtYXg6IDI1IH0sXG4gICAgICAgIHNjYWxlOiB7IHN0YXJ0OiAwLjQ1LCBlbmQ6IDAuMSB9LFxuICAgICAgICBhbHBoYTogeyBzdGFydDogMC44NSwgZW5kOiAwIH0sXG4gICAgICAgIHJvdGF0ZTogeyBtaW46IDAsIG1heDogMzYwIH0sXG4gICAgICAgIHRpbnQ6IFsweGZmODVjMiwgMHhmZmU2NzgsIDB4ZmZmZmZmLCAweDk5ZWJmZl0sXG4gICAgICAgIGZyZXF1ZW5jeTogMTIwLFxuICAgICAgfSlcbiAgICAgIC5zZXREZXB0aCg0KTtcblxuICAgIC8vIE1vbW8gcG9zZSAoa2lzcyBvbiBOZXcgQmVzdCwgYmVhbWluZyBzbWlsZSBvdGhlcndpc2UpXG4gICAgY29uc3QgbW9tb0tleSA9IHRoaXMuaXNOZXdCZXN0ID8gJ21vbW9fa2lzcycgOiAnbW9tb19zbWlsZSc7XG4gICAgdGhpcy5tb21vID0gdGhpcy5hZGQuaW1hZ2UoU1RBR0VfVyAvIDIgLSA2NCwgMjUyLCBtb21vS2V5KS5zZXRTY2FsZSgwLjQ1KS5zZXREZXB0aCgxMCk7XG5cbiAgICAvLyBTcGVlY2ggYnViYmxlXG4gICAgY29uc3QgYnViYmxlID0gdGhpcy5hZGQuY29udGFpbmVyKFNUQUdFX1cgLyAyICsgMTA2LCAxNDgpLnNldERlcHRoKDE0KTtcbiAgICBjb25zdCBiR2Z4ID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBiR2Z4LmZpbGxTdHlsZSgweGZmZmZmZiwgMC45Nik7XG4gICAgYkdmeC5maWxsUm91bmRlZFJlY3QoLTEyNiwgLTQ2LCAyNTIsIDkwLCAyNCk7XG4gICAgYkdmeC5maWxsVHJpYW5nbGUoLTg4LCA0MCwgLTYyLCA0MCwgLTEwNCwgNjYpO1xuICAgIGJHZngubGluZVN0eWxlKDQsIDB4ZmY1OWFiLCAxKTtcbiAgICBiR2Z4LnN0cm9rZVJvdW5kZWRSZWN0KC0xMjYsIC00NiwgMjUyLCA5MCwgMjQpO1xuICAgIGJ1YmJsZS5hZGQoYkdmeCk7XG5cbiAgICBjb25zdCBxdW90ZVN0ciA9IHRoaXMuaXNOZXdCZXN0XG4gICAgICA/IGAke2RpZmZJbmZvLmxhYmVsfVx1NjVCMFx1OEExOFx1OTMzMlx1MzA0QVx1MzA4MVx1MzA2N1x1MzA2OFx1MzA0Nlx1RkYwMVxcblx1MzA3Rlx1MzA5M1x1MzA2QVx1NTkyN1x1NTk3RFx1MzA0RFx1MzBGQ1x1RkYwMWBcbiAgICAgIDogYCR7ZGlmZkluZm8ubGFiZWx9XHUzMDRBXHUzMDY0XHUzMDRCXHUzMDhDXHUzMDU1XHUzMDdFXHUzMEZDXHVGRjAxXFxuXHUzMDdFXHUzMDVGXHU5MDRBXHUzMDdDXHUzMDQ2XHUzMDZEXHUyNjZBYDtcbiAgICBjb25zdCBxdW90ZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAtMSwgcXVvdGVTdHIsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcyMHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2Q5MTY3OCcsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgICAgbGluZVNwYWNpbmc6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgIGJ1YmJsZS5hZGQocXVvdGUpO1xuXG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IGJ1YmJsZSxcbiAgICAgIHk6IDE0MixcbiAgICAgIGR1cmF0aW9uOiA5NTAsXG4gICAgICB5b3lvOiB0cnVlLFxuICAgICAgcmVwZWF0OiAtMSxcbiAgICAgIGVhc2U6ICdTaW5lLmVhc2VJbk91dCcsXG4gICAgfSk7XG5cbiAgICAvLyBIZWFkZXIgYmFkZ2Ugd2l0aCBkaWZmaWN1bHR5IG5hbWVcbiAgICB0aGlzLmFkZFxuICAgICAgLnRleHQoU1RBR0VfVyAvIDIsIDQ0LCBgXHUyNjA1ICR7ZGlmZkluZm8ubGFiZWx9IFx1MzBENVx1MzBBM1x1MzBDQlx1MzBDM1x1MzBCN1x1MzBFNVx1RkYwMSBcdTI2MDVgLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMzBweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmU5NmInLFxuICAgICAgICBzdHJva2U6ICcjOGEwZjUyJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA4LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDIwKTtcblxuICAgIC8vIFJlc3VsdCBwYW5lbCBjYXJkXG4gICAgY29uc3QgY2FyZCA9IHRoaXMuYWRkLmNvbnRhaW5lcihTVEFHRV9XIC8gMiwgNjA4KS5zZXREZXB0aCgyMik7XG5cbiAgICBjb25zdCBwYW5lbCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgcGFuZWwuZmlsbFN0eWxlKDB4MWYwODM2LCAwLjkyKTtcbiAgICBwYW5lbC5maWxsUm91bmRlZFJlY3QoLTIzNiwgLTIwMCwgNDcyLCA0MDAsIDI0KTtcbiAgICBwYW5lbC5saW5lU3R5bGUoMywgZGlmZkluZm8uYWNjZW50Q29sb3IsIDAuOTUpO1xuICAgIHBhbmVsLnN0cm9rZVJvdW5kZWRSZWN0KC0yMzYsIC0yMDAsIDQ3MiwgNDAwLCAyNCk7XG4gICAgY2FyZC5hZGQocGFuZWwpO1xuXG4gICAgLy8gRGlmZmljdWx0eSBwaWxsIGJhZGdlIGluc2lkZSBjYXJkXG4gICAgY29uc3QgZGlmZlBpbGxHZnggPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGRpZmZQaWxsR2Z4LmZpbGxTdHlsZShkaWZmSW5mby5hY2NlbnRDb2xvciwgMC45Nik7XG4gICAgZGlmZlBpbGxHZnguZmlsbFJvdW5kZWRSZWN0KC0yMDgsIC0xODIsIDgyLCAzMCwgMTUpO1xuICAgIGRpZmZQaWxsR2Z4LmxpbmVTdHlsZSgyLCAweGZmZmZmZiwgMC45KTtcbiAgICBkaWZmUGlsbEdmeC5zdHJva2VSb3VuZGVkUmVjdCgtMjA4LCAtMTgyLCA4MiwgMzAsIDE1KTtcbiAgICBjYXJkLmFkZChkaWZmUGlsbEdmeCk7XG5cbiAgICBjYXJkLmFkZChcbiAgICAgIHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KC0xNjcsIC0xNjcsIGRpZmZJbmZvLmxhYmVsLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgICBmb250U2l6ZTogJzE3cHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICAgICAgc3Ryb2tlOiAnIzNhMDgyYycsXG4gICAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiAzLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSksXG4gICAgKTtcblxuICAgIC8vIFRvdGFsIFRpbWUgKHByaW1hcnkgbWV0cmljIFx1MjAxNCBzaG9ydGVyIGlzIGJldHRlciEpXG4gICAgY2FyZC5hZGQoXG4gICAgICB0aGlzLmFkZFxuICAgICAgICAudGV4dCgtMTE0LCAtMTY3LCAnXHU1NDA4XHU4QTA4XHUzMEJGXHUzMEE0XHUzMEUwJywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmZmNjZTgnLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAsIDAuNSksXG4gICAgKTtcblxuICAgIGNhcmQuYWRkKFxuICAgICAgdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMjA4LCAtMTQ4LCBgJHt0aGlzLnN0YXRzLnRvdGFsVGltZVNlYy50b0ZpeGVkKDIpfSBcdTc5RDJgLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgICBmb250U2l6ZTogJzM4cHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZmZTg3NScsXG4gICAgICAgICAgc3Ryb2tlOiAnIzZiMGE0MicsXG4gICAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDEsIDAuNSksXG4gICAgKTtcblxuICAgIGNvbnN0IGJlc3RMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChcbiAgICAgICAgLTIwOCxcbiAgICAgICAgLTEwMixcbiAgICAgICAgYCR7ZGlmZkluZm8ubGFiZWx9XHUzMEQ5XHUzMEI5XHUzMEM4OiAke3RoaXMuYmVzdFRvdGFsU2VjLnRvRml4ZWQoMil9IFx1NzlEMmAsXG4gICAgICAgIHtcbiAgICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTdweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6ICcjZThkNGZmJyxcbiAgICAgICAgfSxcbiAgICAgIClcbiAgICAgIC5zZXRPcmlnaW4oMCwgMC41KTtcbiAgICBjYXJkLmFkZChiZXN0TGFiZWwpO1xuXG4gICAgY29uc3QgbmV3UmVjb3JkQmFkZ2UgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMjA4LCAtMTAyLCAnXHUyNjA1IE5FVyBCRVNUISBcdTI2MDUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfRElTUExBWSxcbiAgICAgICAgZm9udFNpemU6ICcxOXB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZlYjY2JyxcbiAgICAgICAgc3Ryb2tlOiAnI2M5MTI2OCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDEsIDAuNSlcbiAgICAgIC5zZXRWaXNpYmxlKHRoaXMuaXNOZXdCZXN0KTtcbiAgICBjYXJkLmFkZChuZXdSZWNvcmRCYWRnZSk7XG5cbiAgICBpZiAodGhpcy5pc05ld0Jlc3QpIHtcbiAgICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICAgIHRhcmdldHM6IG5ld1JlY29yZEJhZGdlLFxuICAgICAgICBzY2FsZTogMS4xMixcbiAgICAgICAgZHVyYXRpb246IDQ1MCxcbiAgICAgICAgeW95bzogdHJ1ZSxcbiAgICAgICAgcmVwZWF0OiAtMSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIERpdmlkZXIgbGluZVxuICAgIGNvbnN0IGRpdjEgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGRpdjEubGluZVN0eWxlKDIsIDB4ZmY4NWMyLCAwLjQ1KTtcbiAgICBkaXYxLmxpbmVCZXR3ZWVuKC0yMTAsIC03NCwgMjEwLCAtNzQpO1xuICAgIGNhcmQuYWRkKGRpdjEpO1xuXG4gICAgLy8gSW5kaXZpZHVhbCAzLXJvdW5kIGxhcCB0aW1lc1xuICAgIGNvbnN0IHJvdW5kRGVzY3MgPSBkaWZmSW5mby5yb3VuZERlc2NzO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgVE9UQUxfUk9VTkRTOyBpKyspIHtcbiAgICAgIGNvbnN0IHJvd1kgPSAtMzYgKyBpICogNTg7XG4gICAgICBjb25zdCByb3dCZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICByb3dCZy5maWxsU3R5bGUoMHgzMjEyNTQsIDAuNzIpO1xuICAgICAgcm93QmcuZmlsbFJvdW5kZWRSZWN0KC0yMDgsIHJvd1kgLSAyMiwgNDE2LCA0NCwgMTQpO1xuICAgICAgcm93QmcubGluZVN0eWxlKDEuNSwgMHhmZjk5ZDYsIDAuNSk7XG4gICAgICByb3dCZy5zdHJva2VSb3VuZGVkUmVjdCgtMjA4LCByb3dZIC0gMjIsIDQxNiwgNDQsIDE0KTtcbiAgICAgIGNhcmQuYWRkKHJvd0JnKTtcblxuICAgICAgY2FyZC5hZGQoXG4gICAgICAgIHRoaXMuYWRkXG4gICAgICAgICAgLnRleHQoLTE5MCwgcm93WSwgYCR7aSArIDF9XHU1NkRFXHU3NkVFYCwge1xuICAgICAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgICAgIGZvbnRTaXplOiAnMjBweCcsXG4gICAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICAgIGNvbG9yOiAnI2ZmOTlkNicsXG4gICAgICAgICAgfSlcbiAgICAgICAgICAuc2V0T3JpZ2luKDAsIDAuNSksXG4gICAgICApO1xuXG4gICAgICBjYXJkLmFkZChcbiAgICAgICAgdGhpcy5hZGRcbiAgICAgICAgICAudGV4dCgtMTEwLCByb3dZLCByb3VuZERlc2NzW2ldID8/ICcnLCB7XG4gICAgICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICAgICAgZm9udFNpemU6ICcxM3B4JyxcbiAgICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgICAgY29sb3I6ICcjZDljMmYwJyxcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5zZXRPcmlnaW4oMCwgMC41KSxcbiAgICAgICk7XG5cbiAgICAgIGNhcmQuYWRkKFxuICAgICAgICB0aGlzLmFkZFxuICAgICAgICAgIC50ZXh0KDE5Miwgcm93WSwgYCR7dGhpcy5zdGF0cy5sYXBUaW1lc1tpXS50b0ZpeGVkKDIpfSBcdTc5RDJgLCB7XG4gICAgICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICAgICAgZm9udFNpemU6ICcyNHB4JyxcbiAgICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgICB9KVxuICAgICAgICAgIC5zZXRPcmlnaW4oMSwgMC41KSxcbiAgICAgICk7XG4gICAgfVxuXG4gICAgLy8gRm9vdGVyIGNhcHRpb24gZXhwbGFpbmluZyBwdXJlIHBsYXkgdGltZVxuICAgIGNhcmQuYWRkKFxuICAgICAgdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMTQ2LCAnXHUyMDNCXHUzMEFCXHUzMEE2XHUzMEYzXHUzMEM4XHUzMEMwXHUzMEE2XHUzMEYzXHUzMEZCXHU2RjE0XHU1MUZBXHUzMDZFXHU1Rjg1XHUzMDYxXHU2NjQyXHU5NTkzXHUzMDZGXHU5NjY0XHU1OTE2XHVGRjA4XHU3N0VEXHUzMDQ0XHUzMDdCXHUzMDY5XHU1OTdEXHU4QTE4XHU5MzMyXHVGRjA5Jywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgICAgZm9udFNpemU6ICcxMnB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNkMmI4ZWInLFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSksXG4gICAgKTtcblxuICAgIC8vIFR3byBiaWcgYWN0aW9uIGJ1dHRvbnM6IFx1NTE4RFx1NjMxMVx1NjIyNiAoc2FtZSBkaWZmaWN1bHR5KSAmIFx1MzBCRlx1MzBBNFx1MzBDOFx1MzBFQlxuICAgIHRoaXMuY3JlYXRlQWN0aW9uQnV0dG9uKFNUQUdFX1cgLyAyIC0gMTE4LCA4NTgsIGAke2RpZmZJbmZvLmxhYmVsfSBcdTUxOERcdTYzMTFcdTYyMjZgLCAweGZmNTlhYiwgMHhkNDE3NzUsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnRyYW5zaXRpb25pbmcpIHJldHVybjtcbiAgICAgIHRoaXMudHJhbnNpdGlvbmluZyA9IHRydWU7XG4gICAgICB0cnkge1xuICAgICAgICBpZG9sQXVkaW8udW5sb2NrKCk7XG4gICAgICAgIGlkb2xBdWRpby5wbGF5QnV0dG9uKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLy8gUHJvY2VlZCBldmVuIGlmIGF1ZGlvIGZhaWxzXG4gICAgICB9XG4gICAgICB0aGlzLnNjZW5lLnN0YXJ0KCdMaXZlU2NlbmUnLCB7IGRpZmZpY3VsdHk6IGRpZmYgfSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmNyZWF0ZUFjdGlvbkJ1dHRvbihTVEFHRV9XIC8gMiArIDExOCwgODU4LCAnXHUzMEJGXHUzMEE0XHUzMEM4XHUzMEVCJywgMHg2ZjQyYjUsIDB4NDUyMjgwLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy50cmFuc2l0aW9uaW5nKSByZXR1cm47XG4gICAgICB0aGlzLnRyYW5zaXRpb25pbmcgPSB0cnVlO1xuICAgICAgdHJ5IHtcbiAgICAgICAgaWRvbEF1ZGlvLnVubG9jaygpO1xuICAgICAgICBpZG9sQXVkaW8ucGxheUJ1dHRvbigpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIFByb2NlZWQgZXZlbiBpZiBhdWRpbyBmYWlsc1xuICAgICAgfVxuICAgICAgdGhpcy5zY2VuZS5zdGFydCgnVGl0bGVTY2VuZScsIHsgZGlmZmljdWx0eTogZGlmZiB9KTtcbiAgICB9KTtcblxuICAgIC8vIFBlbmxpZ2h0cyBjaGVlcmluZyBhdCB2ZXJ5IGJvdHRvbVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgOTsgaSsrKSB7XG4gICAgICBjb25zdCBweCA9IDQyICsgKGkgKiAoU1RBR0VfVyAtIDg0KSkgLyA4O1xuICAgICAgY29uc3QgcGwgPSB0aGlzLmFkZFxuICAgICAgICAuaW1hZ2UocHgsIFNUQUdFX0ggLSA2LCAncGVubGlnaHQnKVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSwgMC45MilcbiAgICAgICAgLnNldFNjYWxlKDAuMzYpXG4gICAgICAgIC5zZXRBbHBoYSgwLjg1KVxuICAgICAgICAuc2V0RGVwdGgoMTgpO1xuICAgICAgdGhpcy5wZW5saWdodHMucHVzaChwbCk7XG4gICAgfVxuXG4gICAgdHJ5IHtcbiAgICAgIGlkb2xBdWRpby5wbGF5UmVzdWx0RmFuZmFyZSh0aGlzLmlzTmV3QmVzdCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBOZXZlciBsZXQgYXVkaW8gZmFpbHVyZXMgYmxvY2sgUmVzdWx0U2NlbmVcbiAgICB9XG5cbiAgICAvLyBJZiBsYXRlIGh5ZHJhdGlvbiBhcnJpdmVzIHdpdGggYSBoaXN0b3JpY2FsIHRpbWUsIHVwZGF0ZSBkaXNwbGF5IHByZXNlcnZpbmcgc2F2ZWQgcmVjb3JkXG4gICAgdGhpcy51bnN1YlJlY29yZCA9IG9uUmVjb3JkVXBkYXRlZCgodXBkYXRlZCkgPT4ge1xuICAgICAgaWYgKCF0aGlzLnNjZW5lLmlzQWN0aXZlKCkgfHwgIWJlc3RMYWJlbC5zY2VuZSkgcmV0dXJuO1xuICAgICAgY29uc3QgdXBkYXRlZEJlc3QgPSB1cGRhdGVkW2RpZmZdLmJlc3RUb3RhbFNlYztcbiAgICAgIGlmICh1cGRhdGVkQmVzdCAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLmJlc3RUb3RhbFNlYyA9IHJlc29sdmVCZXN0VGltZSh1cGRhdGVkQmVzdCk7XG4gICAgICAgIGJlc3RMYWJlbC5zZXRUZXh0KGAke2RpZmZJbmZvLmxhYmVsfVx1MzBEOVx1MzBCOVx1MzBDODogJHt0aGlzLmJlc3RUb3RhbFNlYy50b0ZpeGVkKDIpfSBcdTc5RDJgKTtcbiAgICAgICAgaWYgKHRoaXMuc3RhdHMudG90YWxUaW1lU2VjID4gdGhpcy5iZXN0VG90YWxTZWMgJiYgbmV3UmVjb3JkQmFkZ2Uuc2NlbmUpIHtcbiAgICAgICAgICB0aGlzLmlzTmV3QmVzdCA9IGZhbHNlO1xuICAgICAgICAgIG5ld1JlY29yZEJhZGdlLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgICB9KTtcbiAgICBjb25zdCBjbGVhbnVwID0gKCk6IHZvaWQgPT4ge1xuICAgICAgdGhpcy51bnN1YlJlY29yZD8uKCk7XG4gICAgICB0aGlzLnVuc3ViUmVjb3JkID0gdW5kZWZpbmVkO1xuICAgIH07XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCBjbGVhbnVwKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdkZXN0cm95JywgY2xlYW51cCk7XG5cbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlQWN0aW9uQnV0dG9uKFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICB0b3BDb2xvcjogbnVtYmVyLFxuICAgIGJvdENvbG9yOiBudW1iZXIsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgY29udGFpbmVyID0gdGhpcy5hZGQuY29udGFpbmVyKHgsIHkpLnNldERlcHRoKDMwKTtcbiAgICBjb25zdCBnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBnLmZpbGxHcmFkaWVudFN0eWxlKHRvcENvbG9yLCB0b3BDb2xvciwgYm90Q29sb3IsIGJvdENvbG9yLCAxKTtcbiAgICBnLmZpbGxSb3VuZGVkUmVjdCgtMTA0LCAtMzAsIDIwOCwgNjAsIDMwKTtcbiAgICBnLmxpbmVTdHlsZSgzLCAweGZmZjBhNiwgMC45NSk7XG4gICAgZy5zdHJva2VSb3VuZGVkUmVjdCgtMTA0LCAtMzAsIDIwOCwgNjAsIDMwKTtcbiAgICBjb250YWluZXIuYWRkKGcpO1xuXG4gICAgY29uc3QgdGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCBsYWJlbCwge1xuICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICBmb250U2l6ZTogJzIxcHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgc3Ryb2tlOiAnIzM2MGEzOCcsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG4gICAgY29udGFpbmVyLmFkZCh0ZXh0KTtcblxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLmFkZC56b25lKDAsIDAsIDIxNCwgNjYpLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICBjb250YWluZXIuYWRkKHpvbmUpO1xuICAgIHpvbmUub24oJ3BvaW50ZXJkb3duJywgKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICBpZiAodGhpcy50cmFuc2l0aW9uaW5nIHx8IHRoaXMuaXNTeW50aGV0aWNNb3VzZShwKSkgcmV0dXJuO1xuICAgICAgY29udGFpbmVyLnNldFNjYWxlKDAuOTUpO1xuICAgICAgb25DbGljaygpO1xuICAgIH0pO1xuICAgIHpvbmUub24oJ3BvaW50ZXJ1cCcsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy50cmFuc2l0aW9uaW5nICYmIGNvbnRhaW5lci5zY2VuZSkgY29udGFpbmVyLnNldFNjYWxlKDEpO1xuICAgIH0pO1xuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE51bWJlci5pc0Zpbml0ZShkZWx0YSkgPyBNYXRoLm1heCgwLCBNYXRoLm1pbihkZWx0YSAvIDEwMDAsIDAuMDUpKSA6IDA7XG4gICAgdGhpcy5lbGFwc2VkICs9IGR0O1xuICAgIHRoaXMubW9tby55ID0gMjUyICsgTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMy4wKSAqIDU7XG4gICAgY29uc3QgYmVhdCA9IHRoaXMuZWxhcHNlZCAqIE1hdGguUEkgKiAyO1xuICAgIHRoaXMucGVubGlnaHRzLmZvckVhY2goKHBsLCBpKSA9PiB7XG4gICAgICBwbC5yb3RhdGlvbiA9IE1hdGguc2luKGJlYXQgKyBpICogMC40KSAqIDAuMjI7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNIYW5kbGUoKTogdm9pZCB7XG4gICAgaWYgKCF3aW5kb3cuZ2FtZSkgcmV0dXJuO1xuICAgIGNvbnN0IGRpZmYgPSB0aGlzLnN0YXRzLmRpZmZpY3VsdHk7XG4gICAgd2luZG93LmdhbWUuc3RhdGUgPSB7XG4gICAgICBzY3JlZW46ICdnYW1lb3ZlcicsXG4gICAgICBwaGFzZTogJ3Jlc3VsdCcsXG4gICAgICBkaWZmaWN1bHR5OiBkaWZmLFxuICAgICAgc2NvcmU6IFRPVEFMX1JPVU5EUyAqIE5PVEVTX1BFUl9ST1VORCxcbiAgICAgIHJvdW5kSW5kZXg6IFRPVEFMX1JPVU5EUyxcbiAgICAgIHJvdW5kTnVtYmVyOiBUT1RBTF9ST1VORFMsXG4gICAgICB0b3RhbFJvdW5kczogVE9UQUxfUk9VTkRTLFxuICAgICAgbmV4dE51bWJlcjogTk9URVNfUEVSX1JPVU5EICsgMSxcbiAgICAgIG5vdGVzQ2xlYXJlZEluUm91bmQ6IE5PVEVTX1BFUl9ST1VORCxcbiAgICAgIHRvdGFsTm90ZXNJblJvdW5kOiBOT1RFU19QRVJfUk9VTkQsXG4gICAgICByb3VuZFRpbWVTZWM6IHRoaXMuc3RhdHMubGFwVGltZXNbVE9UQUxfUk9VTkRTIC0gMV0gPz8gMCxcbiAgICAgIGxhcFRpbWVzOiBbLi4udGhpcy5zdGF0cy5sYXBUaW1lc10sXG4gICAgICB0b3RhbFRpbWVTZWM6IHRoaXMuc3RhdHMudG90YWxUaW1lU2VjLFxuICAgICAgYmVzdFRvdGFsU2VjOiB0aGlzLmJlc3RUb3RhbFNlYyxcbiAgICAgIGJlc3RCeURpZmZpY3VsdHk6IGdldEJlc3RNYXAoKSxcbiAgICAgIGlzTmV3QmVzdDogdGhpcy5pc05ld0Jlc3QsXG4gICAgICBtdXRlZDogaWRvbEF1ZGlvLmlzTXV0ZWQoKSxcbiAgICB9O1xuICB9XG59XG4iLCAiaW1wb3J0IFBoYXNlciBmcm9tICdwaGFzZXInO1xuaW1wb3J0IHsgaWRvbEF1ZGlvIH0gZnJvbSAnLi4vYXVkaW8nO1xuaW1wb3J0IHtcbiAgZ2V0QmVzdE1hcCxcbiAgZ2V0QmVzdFRpbWVGb3IsXG4gIGdldENhY2hlZFJlY29yZCxcbiAgb25SZWNvcmRVcGRhdGVkLFxuICByZXNvbHZlQmVzdFRpbWUsXG4gIHN0YXJ0QmFja2dyb3VuZEh5ZHJhdGlvbixcbn0gZnJvbSAnLi4vc3RvcmFnZSc7XG5pbXBvcnQge1xuICBESUZGSUNVTFRJRVMsXG4gIERJRkZJQ1VMVFlfSU5GTyxcbiAgRk9OVF9ESVNQTEFZLFxuICBGT05UX0pQLFxuICBOT1RFU19QRVJfUk9VTkQsXG4gIFNUQUdFX0gsXG4gIFNUQUdFX1csXG4gIFRPVEFMX1JPVU5EUyxcbiAgdHlwZSBEaWZmaWN1bHR5LFxuICB0eXBlIFNhdmVSZWNvcmQsXG59IGZyb20gJy4uL3R5cGVzJztcblxuaW50ZXJmYWNlIEZsb2F0aW5nU3Bhcmsge1xuICBzcHJpdGU6IFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZTtcbiAgc3BlZWRZOiBudW1iZXI7XG4gIHBoYXNlOiBudW1iZXI7XG4gIGJhc2VYOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBEaWZmQ2FyZFVpIHtcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eTtcbiAgY29udGFpbmVyOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBiZ0dmeDogUGhhc2VyLkdhbWVPYmplY3RzLkdyYXBoaWNzO1xuICBzZWxlY3RlZEJhZGdlOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgYmVzdFRleHQ6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xufVxuXG5leHBvcnQgY2xhc3MgVGl0bGVTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgc2VsZWN0ZWREaWZmaWN1bHR5OiBEaWZmaWN1bHR5ID0gJ2JlZ2lubmVyJztcbiAgcHJpdmF0ZSBtb21vITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHBlbmxpZ2h0czogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlW10gPSBbXTtcbiAgcHJpdmF0ZSBzcGFya3M6IEZsb2F0aW5nU3BhcmtbXSA9IFtdO1xuICBwcml2YXRlIGxpdmVEb3QhOiBQaGFzZXIuR2FtZU9iamVjdHMuQXJjO1xuICBwcml2YXRlIGVsYXBzZWQgPSAwO1xuICBwcml2YXRlIHN0YXJ0aW5nID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdFRvdWNoQXQgPSAwO1xuICBwcml2YXRlIGxhc3RNdXRlVG9nZ2xlQXQgPSAwO1xuICBwcml2YXRlIG11dGVCdG5UZXh0ITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgZGlmZkNhcmRzOiBEaWZmQ2FyZFVpW10gPSBbXTtcbiAgcHJpdmF0ZSBydWxlU3VtbWFyeVRleHQ/OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBzdGFydEJ0blRleHQ/OiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSB1bnN1YlJlY29yZD86ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ1RpdGxlU2NlbmUnKTtcbiAgfVxuXG4gIGluaXQoZGF0YT86IHsgZGlmZmljdWx0eT86IERpZmZpY3VsdHkgfSk6IHZvaWQge1xuICAgIHRoaXMuZWxhcHNlZCA9IDA7XG4gICAgdGhpcy5zdGFydGluZyA9IGZhbHNlO1xuICAgIHRoaXMubGFzdFRvdWNoQXQgPSAwO1xuICAgIHRoaXMubGFzdE11dGVUb2dnbGVBdCA9IDA7XG4gICAgdGhpcy5wZW5saWdodHMgPSBbXTtcbiAgICB0aGlzLnNwYXJrcyA9IFtdO1xuICAgIHRoaXMuZGlmZkNhcmRzID0gW107XG4gICAgdGhpcy5ydWxlU3VtbWFyeVRleHQgPSB1bmRlZmluZWQ7XG4gICAgdGhpcy5zdGFydEJ0blRleHQgPSB1bmRlZmluZWQ7XG4gICAgaWYgKGRhdGE/LmRpZmZpY3VsdHkgJiYgRElGRklDVUxUSUVTLmluY2x1ZGVzKGRhdGEuZGlmZmljdWx0eSkpIHtcbiAgICAgIHRoaXMuc2VsZWN0ZWREaWZmaWN1bHR5ID0gZGF0YS5kaWZmaWN1bHR5O1xuICAgIH1cbiAgICB0aGlzLnVuc3ViUmVjb3JkPy4oKTtcbiAgICB0aGlzLnVuc3ViUmVjb3JkID0gdW5kZWZpbmVkO1xuICB9XG5cbiAgcHJpdmF0ZSBpc1N5bnRoZXRpY01vdXNlKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKTogYm9vbGVhbiB7XG4gICAgY29uc3QgcG9pbnRlclR5cGUgPSAocC5ldmVudCBhcyBQb2ludGVyRXZlbnQgfCB1bmRlZmluZWQpPy5wb2ludGVyVHlwZTtcbiAgICBjb25zdCBpc1RvdWNoID0gQm9vbGVhbihwLndhc1RvdWNoIHx8IHBvaW50ZXJUeXBlID09PSAndG91Y2gnKTtcbiAgICBjb25zdCBub3cgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICBpZiAoaXNUb3VjaCkge1xuICAgICAgdGhpcy5sYXN0VG91Y2hBdCA9IG5vdztcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgcmV0dXJuIHRoaXMubGFzdFRvdWNoQXQgPiAwICYmIG5vdyAtIHRoaXMubGFzdFRvdWNoQXQgPCA0NTA7XG4gIH1cblxuICBwcml2YXRlIGZvcm1hdFNob3J0QmVzdChiZXN0VG90YWxTZWM6IG51bWJlciB8IG51bGwpOiBzdHJpbmcge1xuICAgIHJldHVybiBgXHUzMEQ5XHUzMEI5XHUzMEM4ICR7cmVzb2x2ZUJlc3RUaW1lKGJlc3RUb3RhbFNlYykudG9GaXhlZCgyKX1cdTc5RDJgO1xuICB9XG5cbiAgcHJpdmF0ZSBhcHBseVJlY29yZFRvVWkocmVjOiBTYXZlUmVjb3JkKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnNjZW5lLmlzQWN0aXZlKCkpIHJldHVybjtcbiAgICBmb3IgKGNvbnN0IGNhcmQgb2YgdGhpcy5kaWZmQ2FyZHMpIHtcbiAgICAgIGlmIChjYXJkLmJlc3RUZXh0Py5zY2VuZSkge1xuICAgICAgICBjYXJkLmJlc3RUZXh0LnNldFRleHQodGhpcy5mb3JtYXRTaG9ydEJlc3QocmVjW2NhcmQuZGlmZmljdWx0eV0uYmVzdFRvdGFsU2VjKSk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3RGlmZmljdWx0eUNhcmQoY2FyZDogRGlmZkNhcmRVaSk6IHZvaWQge1xuICAgIGlmICghY2FyZC5iZ0dmeD8uc2NlbmUpIHJldHVybjtcbiAgICBjb25zdCBpc1NlbGVjdGVkID0gY2FyZC5kaWZmaWN1bHR5ID09PSB0aGlzLnNlbGVjdGVkRGlmZmljdWx0eTtcbiAgICBjb25zdCBpbmZvID0gRElGRklDVUxUWV9JTkZPW2NhcmQuZGlmZmljdWx0eV07XG4gICAgY29uc3QgdyA9IDE1ODtcbiAgICBjb25zdCBoID0gMTA0O1xuXG4gICAgY2FyZC5iZ0dmeC5jbGVhcigpO1xuICAgIGlmIChpc1NlbGVjdGVkKSB7XG4gICAgICBjYXJkLmJnR2Z4LmZpbGxTdHlsZSgweDNhMTI2MywgMC45Nik7XG4gICAgICBjYXJkLmJnR2Z4LmZpbGxSb3VuZGVkUmVjdCgtdyAvIDIsIC1oIC8gMiwgdywgaCwgMTgpO1xuICAgICAgY2FyZC5iZ0dmeC5saW5lU3R5bGUoMy41LCAweGZmZTg3NSwgMSk7XG4gICAgICBjYXJkLmJnR2Z4LnN0cm9rZVJvdW5kZWRSZWN0KC13IC8gMiwgLWggLyAyLCB3LCBoLCAxOCk7XG4gICAgICBjYXJkLmJnR2Z4LmxpbmVTdHlsZSgyLCBpbmZvLmFjY2VudENvbG9yLCAwLjk1KTtcbiAgICAgIGNhcmQuYmdHZnguc3Ryb2tlUm91bmRlZFJlY3QoLXcgLyAyICsgNCwgLWggLyAyICsgNCwgdyAtIDgsIGggLSA4LCAxNCk7XG4gICAgICBjYXJkLmNvbnRhaW5lci5zZXRTY2FsZSgxLjA0KTtcbiAgICAgIGNhcmQuY29udGFpbmVyLnNldERlcHRoKDI5KTtcbiAgICB9IGVsc2Uge1xuICAgICAgY2FyZC5iZ0dmeC5maWxsU3R5bGUoMHgxZjBhMzYsIDAuODYpO1xuICAgICAgY2FyZC5iZ0dmeC5maWxsUm91bmRlZFJlY3QoLXcgLyAyLCAtaCAvIDIsIHcsIGgsIDE4KTtcbiAgICAgIGNhcmQuYmdHZngubGluZVN0eWxlKDIsIGluZm8uYWNjZW50Q29sb3IsIDAuNTUpO1xuICAgICAgY2FyZC5iZ0dmeC5zdHJva2VSb3VuZGVkUmVjdCgtdyAvIDIsIC1oIC8gMiwgdywgaCwgMTgpO1xuICAgICAgY2FyZC5jb250YWluZXIuc2V0U2NhbGUoMC45Nyk7XG4gICAgICBjYXJkLmNvbnRhaW5lci5zZXREZXB0aCgyNyk7XG4gICAgfVxuICAgIGNhcmQuc2VsZWN0ZWRCYWRnZS5zZXRWaXNpYmxlKGlzU2VsZWN0ZWQpO1xuICB9XG5cbiAgcHJpdmF0ZSBzZWxlY3REaWZmaWN1bHR5KGRpZmY6IERpZmZpY3VsdHksIHBsYXlTb3VuZCA9IHRydWUpOiB2b2lkIHtcbiAgICBpZiAoIURJRkZJQ1VMVElFUy5pbmNsdWRlcyhkaWZmKSkgcmV0dXJuO1xuICAgIHRoaXMuc2VsZWN0ZWREaWZmaWN1bHR5ID0gZGlmZjtcbiAgICBpZiAocGxheVNvdW5kKSB7XG4gICAgICB0cnkge1xuICAgICAgICBpZG9sQXVkaW8udW5sb2NrKCk7XG4gICAgICAgIGlkb2xBdWRpby5wbGF5QnV0dG9uKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLy8gSWdub3JlIGF1ZGlvIGVycm9yc1xuICAgICAgfVxuICAgIH1cblxuICAgIGZvciAoY29uc3QgY2FyZCBvZiB0aGlzLmRpZmZDYXJkcykge1xuICAgICAgdGhpcy5kcmF3RGlmZmljdWx0eUNhcmQoY2FyZCk7XG4gICAgfVxuICAgIGNvbnN0IGluZm8gPSBESUZGSUNVTFRZX0lORk9bZGlmZl07XG4gICAgaWYgKHRoaXMucnVsZVN1bW1hcnlUZXh0Py5zY2VuZSkge1xuICAgICAgdGhpcy5ydWxlU3VtbWFyeVRleHQuc2V0VGV4dChpbmZvLnJ1bGVTdW1tYXJ5KTtcbiAgICB9XG4gICAgaWYgKHRoaXMuc3RhcnRCdG5UZXh0Py5zY2VuZSkge1xuICAgICAgdGhpcy5zdGFydEJ0blRleHQuc2V0VGV4dChgXHUyNjZBICR7aW5mby5sYWJlbH0gXHU5MTREXHU0RkUxXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4XHVGRjAxIFx1MjY2QWApO1xuICAgIH1cbiAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCByZWMgPSBnZXRDYWNoZWRSZWNvcmQoKTtcblxuICAgIC8vIFN0YWdlIGJhY2tncm91bmQgKGV4aXN0aW5nKVxuICAgIGNvbnN0IGJnID0gdGhpcy5hZGQuaW1hZ2UoU1RBR0VfVyAvIDIsIFNUQUdFX0ggLyAyLCAnc3RhZ2VfYmcnKTtcbiAgICBjb25zdCBiZ1NjYWxlID0gTWF0aC5tYXgoU1RBR0VfVyAvIGJnLndpZHRoLCBTVEFHRV9IIC8gYmcuaGVpZ2h0KTtcbiAgICBiZy5zZXRTY2FsZShiZ1NjYWxlKS5zZXREZXB0aCgwKTtcblxuICAgIC8vIFN1YnRsZSBkcmVhbXkgdG9wIHZpZ25ldHRlIGZvciB0aXRsZSBjb250cmFzdFxuICAgIGNvbnN0IHRvcEdyYWQgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIpO1xuICAgIHRvcEdyYWQuZmlsbEdyYWRpZW50U3R5bGUoMHgxZjA3MzgsIDB4MWYwNzM4LCAweDFmMDczOCwgMHgxZjA3MzgsIDAuNzgsIDAuNzgsIDAsIDApO1xuICAgIHRvcEdyYWQuZmlsbFJlY3QoMCwgMCwgU1RBR0VfVywgMjU1KTtcblxuICAgIC8vIEFtYmllbnQgZmxvYXRpbmcgc3RhcnMgJiBoZWFydHNcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI0OyBpKyspIHtcbiAgICAgIGNvbnN0IGtleSA9IGkgJSAzID09PSAwID8gJ2hlYXJ0X3B0JyA6IGkgJSAyID09PSAwID8gJ3NwYXJrX3B0JyA6ICdzdGFyX3B0JztcbiAgICAgIGNvbnN0IHggPSAzMCArIE1hdGgucmFuZG9tKCkgKiAoU1RBR0VfVyAtIDYwKTtcbiAgICAgIGNvbnN0IHkgPSBNYXRoLnJhbmRvbSgpICogU1RBR0VfSDtcbiAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGRcbiAgICAgICAgLmltYWdlKHgsIHksIGtleSlcbiAgICAgICAgLnNldERlcHRoKDUpXG4gICAgICAgIC5zZXRTY2FsZSgwLjMgKyBNYXRoLnJhbmRvbSgpICogMC41KVxuICAgICAgICAuc2V0QWxwaGEoMC40NSArIE1hdGgucmFuZG9tKCkgKiAwLjQ1KVxuICAgICAgICAuc2V0VGludChpICUgMiA9PT0gMCA/IDB4ZmZhNmQ4IDogMHhmZmU0NzgpO1xuICAgICAgdGhpcy5zcGFya3MucHVzaCh7XG4gICAgICAgIHNwcml0ZTogc3AsXG4gICAgICAgIHNwZWVkWTogMTggKyBNYXRoLnJhbmRvbSgpICogMjgsXG4gICAgICAgIHBoYXNlOiBNYXRoLnJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICAgIGJhc2VYOiB4LFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gU29mdCBoYWxvIGJlaGluZCBNb21vXG4gICAgY29uc3QgaGFsbyA9IHRoaXMuYWRkXG4gICAgICAuaW1hZ2UoU1RBR0VfVyAvIDIsIDQzMCwgJ2dsb3dfcHQnKVxuICAgICAgLnNldFNjYWxlKDYuMilcbiAgICAgIC5zZXRUaW50KDB4ZmY5OWNjKVxuICAgICAgLnNldEFscGhhKDAuMzIpXG4gICAgICAuc2V0RGVwdGgoOCk7XG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IGhhbG8sXG4gICAgICBzY2FsZTogNy4wLFxuICAgICAgYWxwaGE6IDAuNDQsXG4gICAgICBkdXJhdGlvbjogMTIwMCxcbiAgICAgIHlveW86IHRydWUsXG4gICAgICByZXBlYXQ6IC0xLFxuICAgICAgZWFzZTogJ1NpbmUuZWFzZUluT3V0JyxcbiAgICB9KTtcblxuICAgIC8vIE1vbW8gdGl0bGUgcG9zZSAoZXhpc3RpbmcgaWxsdXN0cmF0aW9uIHByZXNlcnZlZCBwcm9taW5lbnRseSlcbiAgICB0aGlzLm1vbW8gPSB0aGlzLmFkZC5pbWFnZShTVEFHRV9XIC8gMiwgNDQ0LCAnbW9tb190aXRsZScpLnNldFNjYWxlKDAuNDgpLnNldERlcHRoKDEyKTtcblxuICAgIC8vIENoZWVyaW5nIGF1ZGllbmNlIHBlbmxpZ2h0cyBhbG9uZyBib3R0b20gZWRnZSAoZXhpc3RpbmcpXG4gICAgY29uc3QgcGVuQ291bnQgPSA5O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcGVuQ291bnQ7IGkrKykge1xuICAgICAgY29uc3QgcHggPSA0MiArIChpICogKFNUQUdFX1cgLSA4NCkpIC8gKHBlbkNvdW50IC0gMSk7XG4gICAgICBjb25zdCBweSA9IFNUQUdFX0ggLSAxNCArIChpICUgMiA9PT0gMCA/IDAgOiAxMCk7XG4gICAgICBjb25zdCBwbCA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZShweCwgcHksICdwZW5saWdodCcpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAwLjkyKVxuICAgICAgICAuc2V0U2NhbGUoMC40NClcbiAgICAgICAgLnNldEFscGhhKDAuODgpXG4gICAgICAgIC5zZXREZXB0aCgxNSk7XG4gICAgICB0aGlzLnBlbmxpZ2h0cy5wdXNoKHBsKTtcbiAgICB9XG5cbiAgICAvLyBUb3AtbGVmdCBMSVZFIHN0cmVhbSBiYWRnZSAoc2FmZSBhcmVhLCBjbGVhciBvZiB0aXRsZSlcbiAgICBjb25zdCBsaXZlQmFkZ2UgPSB0aGlzLmFkZC5jb250YWluZXIoMjIsIDM0KS5zZXREZXB0aCgzNSk7XG4gICAgY29uc3QgbGl2ZUJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBsaXZlQmcuZmlsbFN0eWxlKDB4ZDkxNDQ1LCAwLjk2KTtcbiAgICBsaXZlQmcuZmlsbFJvdW5kZWRSZWN0KDAsIC0xNiwgMTA4LCAzMiwgMTYpO1xuICAgIGxpdmVCZy5saW5lU3R5bGUoMiwgMHhmZmZmZmYsIDAuOSk7XG4gICAgbGl2ZUJnLnN0cm9rZVJvdW5kZWRSZWN0KDAsIC0xNiwgMTA4LCAzMiwgMTYpO1xuICAgIGxpdmVCYWRnZS5hZGQobGl2ZUJnKTtcblxuICAgIHRoaXMubGl2ZURvdCA9IHRoaXMuYWRkLmNpcmNsZSgyMCwgMCwgNiwgMHhmZmZmZmYsIDEpO1xuICAgIGNvbnN0IGxpdmVMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgzNCwgMCwgJ0xJVkUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfRElTUExBWSxcbiAgICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAsIDAuNSk7XG4gICAgbGl2ZUJhZGdlLmFkZChbdGhpcy5saXZlRG90LCBsaXZlTGFiZWxdKTtcblxuICAgIC8vIERlY29yYXRpdmUgdGl0bGUgZW1ibGVtXG4gICAgY29uc3QgdGl0bGVHcm91cCA9IHRoaXMuYWRkLmNvbnRhaW5lcihTVEFHRV9XIC8gMiwgMTM0KS5zZXREZXB0aCgyNSk7XG5cbiAgICBjb25zdCBzdWJSaWJib24gPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHN1YlJpYmJvbi5maWxsU3R5bGUoMHhmZjRkYTYsIDAuOTQpO1xuICAgIHN1YlJpYmJvbi5maWxsUm91bmRlZFJlY3QoLTE0MiwgLTc0LCAyODQsIDI4LCAxNCk7XG4gICAgc3ViUmliYm9uLmxpbmVTdHlsZSgyLCAweGZmZTY4MCwgMSk7XG4gICAgc3ViUmliYm9uLnN0cm9rZVJvdW5kZWRSZWN0KC0xNDIsIC03NCwgMjg0LCAyOCwgMTQpO1xuICAgIHRpdGxlR3JvdXAuYWRkKHN1YlJpYmJvbik7XG5cbiAgICBjb25zdCBzdWJMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAtNjAsICdcdTI2MDUgXHU4MjlEXHU2ODVDIFx1Njg0M1x1MzA2RVx1NzUxRlx1OTE0RFx1NEZFMVx1MzBCOVx1MzBEQVx1MzBCN1x1MzBFM1x1MzBFQiBcdTI2MDUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMTRweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY4ZDYnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICB0aXRsZUdyb3VwLmFkZChzdWJMYWJlbCk7XG5cbiAgICBjb25zdCB0aXRsZUxpbmUxID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIC0xNiwgJ1x1Njg0M1x1MzA2RVx1OTE0RFx1NEZFMScsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICc0NHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZWJmNicsXG4gICAgICAgIHN0cm9rZTogJyNjODFkNzcnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDEwLFxuICAgICAgICBzaGFkb3c6IHsgb2Zmc2V0WDogMCwgb2Zmc2V0WTogNSwgY29sb3I6ICcjNTkwODNhJywgYmx1cjogMTAsIGZpbGw6IHRydWUsIHN0cm9rZTogdHJ1ZSB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICB0aXRsZUdyb3VwLmFkZCh0aXRsZUxpbmUxKTtcblxuICAgIGNvbnN0IHRpdGxlTGluZTIgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMzQsICdcdTMwRUFcdTMwQTJcdTMwQUZcdTMwQjdcdTMwRTdcdTMwRjNcdTMwQjNcdTMwRkNcdTMwQ0FcdTMwRkNcdUZGMDEnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMzdweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmU4NzUnLFxuICAgICAgICBzdHJva2U6ICcjYjUyMjc1JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA5LFxuICAgICAgICBzaGFkb3c6IHsgb2Zmc2V0WDogMCwgb2Zmc2V0WTogNSwgY29sb3I6ICcjNTkwODNhJywgYmx1cjogMTAsIGZpbGw6IHRydWUsIHN0cm9rZTogdHJ1ZSB9LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICB0aXRsZUdyb3VwLmFkZCh0aXRsZUxpbmUyKTtcblxuICAgIHRoaXMudHdlZW5zLmFkZCh7XG4gICAgICB0YXJnZXRzOiB0aXRsZUdyb3VwLFxuICAgICAgeTogMTQwLFxuICAgICAgZHVyYXRpb246IDE0MDAsXG4gICAgICB5b3lvOiB0cnVlLFxuICAgICAgcmVwZWF0OiAtMSxcbiAgICAgIGVhc2U6ICdTaW5lLmVhc2VJbk91dCcsXG4gICAgfSk7XG5cbiAgICAvLyBEaWZmaWN1bHR5IFNlbGVjdGlvbiBDYXJkcyAoXHU1MjFEXHU3RDFBIC8gXHU0RTJEXHU3RDFBIC8gXHU0RTBBXHU3RDFBKSArIEVhY2ggUGVyc29uYWwgQmVzdFxuICAgIGNvbnN0IGNhcmRTcGFjaW5nID0gMTcwO1xuICAgIGNvbnN0IGNhcmRZID0gNjY4O1xuICAgIERJRkZJQ1VMVElFUy5mb3JFYWNoKChkaWZmLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IGluZm8gPSBESUZGSUNVTFRZX0lORk9bZGlmZl07XG4gICAgICBjb25zdCBjeCA9IFNUQUdFX1cgLyAyICsgKGlkeCAtIDEpICogY2FyZFNwYWNpbmc7XG4gICAgICBjb25zdCBjb250YWluZXIgPSB0aGlzLmFkZC5jb250YWluZXIoY3gsIGNhcmRZKS5zZXREZXB0aCgyNyk7XG4gICAgICBjb25zdCBiZ0dmeCA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgICBjb250YWluZXIuYWRkKGJnR2Z4KTtcblxuICAgICAgY29uc3Qgc2VsZWN0ZWRCYWRnZSA9IHRoaXMuYWRkXG4gICAgICAgIC50ZXh0KDAsIC00MSwgJ1x1MjYwNSBcdTkwNzhcdTYyOUVcdTRFMkQgXHUyNjA1Jywge1xuICAgICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgICAgZm9udFNpemU6ICcxMXB4JyxcbiAgICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgICBjb2xvcjogJyNmZmU4NzUnLFxuICAgICAgICAgIHN0cm9rZTogJyM1OTA4M2EnLFxuICAgICAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICAgICAgfSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgICAgY29udGFpbmVyLmFkZChzZWxlY3RlZEJhZGdlKTtcblxuICAgICAgY29uc3QgbGFiZWxUeHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAtMTQsIGluZm8ubGFiZWwsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICAgIGZvbnRTaXplOiAnMjVweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgICAgICBzdHJva2U6ICcjNDAwYTM2JyxcbiAgICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICAgIGNvbnRhaW5lci5hZGQobGFiZWxUeHQpO1xuXG4gICAgICBjb25zdCBzaG9ydERlc2NUeHQgPSB0aGlzLmFkZFxuICAgICAgICAudGV4dCgwLCAxMiwgaW5mby5zaG9ydERlc2MsIHtcbiAgICAgICAgICBmb250RmFtaWx5OiBGT05UX0pQLFxuICAgICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgICAgY29sb3I6IGluZm8uYWNjZW50SGV4LFxuICAgICAgICB9KVxuICAgICAgICAuc2V0T3JpZ2luKDAuNSk7XG4gICAgICBjb250YWluZXIuYWRkKHNob3J0RGVzY1R4dCk7XG5cbiAgICAgIGNvbnN0IGJlc3RUZXh0ID0gdGhpcy5hZGRcbiAgICAgICAgLnRleHQoMCwgMzQsIHRoaXMuZm9ybWF0U2hvcnRCZXN0KHJlY1tkaWZmXS5iZXN0VG90YWxTZWMpLCB7XG4gICAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgICBmb250U2l6ZTogJzEzcHgnLFxuICAgICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICAgIGNvbG9yOiAnI2ZmZjJhNicsXG4gICAgICAgIH0pXG4gICAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICAgIGNvbnRhaW5lci5hZGQoYmVzdFRleHQpO1xuXG4gICAgICBjb25zdCBoaXQgPSB0aGlzLmFkZC56b25lKDAsIDAsIDE2MiwgMTA4KS5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG4gICAgICBjb250YWluZXIuYWRkKGhpdCk7XG4gICAgICBoaXQub24oJ3BvaW50ZXJkb3duJywgKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICAgIGlmICh0aGlzLnN0YXJ0aW5nIHx8IHRoaXMuaXNTeW50aGV0aWNNb3VzZShwKSkgcmV0dXJuO1xuICAgICAgICB0aGlzLnNlbGVjdERpZmZpY3VsdHkoZGlmZiwgdHJ1ZSk7XG4gICAgICB9KTtcblxuICAgICAgY29uc3QgdWk6IERpZmZDYXJkVWkgPSB7XG4gICAgICAgIGRpZmZpY3VsdHk6IGRpZmYsXG4gICAgICAgIGNvbnRhaW5lcixcbiAgICAgICAgYmdHZngsXG4gICAgICAgIHNlbGVjdGVkQmFkZ2UsXG4gICAgICAgIGJlc3RUZXh0LFxuICAgICAgfTtcbiAgICAgIHRoaXMuZGlmZkNhcmRzLnB1c2godWkpO1xuICAgICAgdGhpcy5kcmF3RGlmZmljdWx0eUNhcmQodWkpO1xuICAgIH0pO1xuXG4gICAgLy8gRHluYW1pYyBydWxlIHN1bW1hcnkgcGlsbCBmb3Igc2VsZWN0ZWQgZGlmZmljdWx0eVxuICAgIGNvbnN0IHJ1bGVQaWxsID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCgyNik7XG4gICAgcnVsZVBpbGwuZmlsbFN0eWxlKDB4MjEwYTM4LCAwLjg4KTtcbiAgICBydWxlUGlsbC5maWxsUm91bmRlZFJlY3QoU1RBR0VfVyAvIDIgLSAyNDYsIDczMCwgNDkyLCAzMiwgMTYpO1xuICAgIHJ1bGVQaWxsLmxpbmVTdHlsZSgxLjUsIDB4ZmZhNmQ4LCAwLjc4KTtcbiAgICBydWxlUGlsbC5zdHJva2VSb3VuZGVkUmVjdChTVEFHRV9XIC8gMiAtIDI0NiwgNzMwLCA0OTIsIDMyLCAxNik7XG5cbiAgICB0aGlzLnJ1bGVTdW1tYXJ5VGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XIC8gMiwgNzQ2LCBESUZGSUNVTFRZX0lORk9bdGhpcy5zZWxlY3RlZERpZmZpY3VsdHldLnJ1bGVTdW1tYXJ5LCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMTNweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmU2ZjQnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDI3KTtcblxuICAgIC8vIEJpZyBwcmltYXJ5IFN0YXJ0IGJ1dHRvbiAodGh1bWItZnJpZW5kbHkgPj0gNjhweCB0YWxsKVxuICAgIGNvbnN0IHN0YXJ0QnRuID0gdGhpcy5hZGQuY29udGFpbmVyKFNUQUdFX1cgLyAyLCA4MTQpLnNldERlcHRoKDMwKTtcbiAgICBjb25zdCBidG5CZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgY29uc3QgZHJhd0J0biA9IChwcmVzc2VkOiBib29sZWFuKTogdm9pZCA9PiB7XG4gICAgICBpZiAoIWJ0bkJnLnNjZW5lIHx8ICFidG5CZy5hY3RpdmUpIHJldHVybjtcbiAgICAgIGJ0bkJnLmNsZWFyKCk7XG4gICAgICBidG5CZy5maWxsU3R5bGUoMHg4YzBlNGYsIDAuOSk7XG4gICAgICBidG5CZy5maWxsUm91bmRlZFJlY3QoLTE3MCwgcHJlc3NlZCA/IC0yOCA6IC0yNCwgMzQwLCA2OCwgMzQpO1xuICAgICAgYnRuQmcuZmlsbEdyYWRpZW50U3R5bGUoXG4gICAgICAgIHByZXNzZWQgPyAweGZmNGRhNiA6IDB4ZmY3NWJlLFxuICAgICAgICBwcmVzc2VkID8gMHhmZjRkYTYgOiAweGZmNzViZSxcbiAgICAgICAgcHJlc3NlZCA/IDB4ZDkxYzdhIDogMHhmMDJlOGMsXG4gICAgICAgIHByZXNzZWQgPyAweGQ5MWM3YSA6IDB4ZjAyZThjLFxuICAgICAgICAxLFxuICAgICAgKTtcbiAgICAgIGJ0bkJnLmZpbGxSb3VuZGVkUmVjdCgtMTcwLCBwcmVzc2VkID8gLTMyIDogLTM0LCAzNDAsIDY2LCAzMyk7XG4gICAgICBidG5CZy5saW5lU3R5bGUoMywgMHhmZmYyYTYsIDEpO1xuICAgICAgYnRuQmcuc3Ryb2tlUm91bmRlZFJlY3QoLTE3MCwgcHJlc3NlZCA/IC0zMiA6IC0zNCwgMzQwLCA2NiwgMzMpO1xuICAgIH07XG4gICAgZHJhd0J0bihmYWxzZSk7XG4gICAgc3RhcnRCdG4uYWRkKGJ0bkJnKTtcblxuICAgIHRoaXMuc3RhcnRCdG5UZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIC0xLCBgXHUyNjZBICR7RElGRklDVUxUWV9JTkZPW3RoaXMuc2VsZWN0ZWREaWZmaWN1bHR5XS5sYWJlbH0gXHU5MTREXHU0RkUxXHUzMEI5XHUzMEJGXHUzMEZDXHUzMEM4XHVGRjAxIFx1MjY2QWAsIHtcbiAgICAgICAgZm9udEZhbWlseTogRk9OVF9KUCxcbiAgICAgICAgZm9udFNpemU6ICcyM3B4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICAgIHN0cm9rZTogJyM5ZTExNTgnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuICAgIHN0YXJ0QnRuLmFkZCh0aGlzLnN0YXJ0QnRuVGV4dCk7XG5cbiAgICBjb25zdCBoaXRab25lID0gdGhpcy5hZGRcbiAgICAgIC56b25lKDAsIDAsIDM2MCwgODgpXG4gICAgICAuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIHN0YXJ0QnRuLmFkZChoaXRab25lKTtcblxuICAgIGhpdFpvbmUub24oJ3BvaW50ZXJkb3duJywgKHA6IFBoYXNlci5JbnB1dC5Qb2ludGVyKSA9PiB7XG4gICAgICBpZiAodGhpcy5zdGFydGluZyB8fCB0aGlzLmlzU3ludGhldGljTW91c2UocCkpIHJldHVybjtcbiAgICAgIGRyYXdCdG4odHJ1ZSk7XG4gICAgICB0aGlzLnN0YXJ0TGl2ZSgpO1xuICAgIH0pO1xuICAgIGhpdFpvbmUub24oJ3BvaW50ZXJ1cCcsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5zdGFydGluZykgZHJhd0J0bihmYWxzZSk7XG4gICAgfSk7XG4gICAgaGl0Wm9uZS5vbigncG9pbnRlcm91dCcsICgpID0+IHtcbiAgICAgIGlmICghdGhpcy5zdGFydGluZykgZHJhd0J0bihmYWxzZSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogc3RhcnRCdG4sXG4gICAgICBzY2FsZTogMS4wMzUsXG4gICAgICBkdXJhdGlvbjogNjUwLFxuICAgICAgeW95bzogdHJ1ZSxcbiAgICAgIHJlcGVhdDogLTEsXG4gICAgICBlYXNlOiAnU2luZS5lYXNlSW5PdXQnLFxuICAgIH0pO1xuXG4gICAgLy8gQ29udHJvbCBoaW50IG9uIGRhcmsgdHJhbnNsdWNlbnQgcGlsbCBmb3IgY3Jpc3AgbGVnaWJpbGl0eSBvdmVyIHN0YWdlIGZsb29yXG4gICAgY29uc3QgaGludFBpbGwgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDI2KTtcbiAgICBoaW50UGlsbC5maWxsU3R5bGUoMHgxZjA4MzYsIDAuODQpO1xuICAgIGhpbnRQaWxsLmZpbGxSb3VuZGVkUmVjdChTVEFHRV9XIC8gMiAtIDIzNiwgODY2LCA0NzIsIDI4LCAxNCk7XG4gICAgaGludFBpbGwubGluZVN0eWxlKDEuNSwgMHhmZmE2ZDgsIDAuNjUpO1xuICAgIGhpbnRQaWxsLnN0cm9rZVJvdW5kZWRSZWN0KFNUQUdFX1cgLyAyIC0gMjM2LCA4NjYsIDQ3MiwgMjgsIDE0KTtcblxuICAgIHRoaXMuYWRkXG4gICAgICAudGV4dChTVEFHRV9XIC8gMiwgODgwLCAnXHUyNUNGXHUzMEJGXHUzMEMzXHUzMEQ3IFx1RkYwRiBcdTIxOTFcdTIxOTNcdTIxOTBcdTIxOTJcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDhcdTMwREVcdTMwRUJcdTMwQzFcdTMwQkZcdTMwQzNcdTMwQzFcdTU0MENcdTY2NDJcdTY0Q0RcdTRGNUNcdTVCRkVcdTVGRENcdTMwRkJcdTMwREFcdTMwQ0FcdTMwRUJcdTMwQzZcdTMwQTNcdTMwNkFcdTMwNTdcdUZGMDknLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfSlAsXG4gICAgICAgIGZvbnRTaXplOiAnMTJweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmVlZjgnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldERlcHRoKDI3KTtcblxuICAgIC8vIE11dGUgdG9nZ2xlIGJ1dHRvbiAodG9wLXJpZ2h0IHNhZmUgYXJlYSwgNDZ4NDYpXG4gICAgY29uc3QgbXV0ZUNvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcihTVEFHRV9XIC0gNDAsIDM4KS5zZXREZXB0aCg0MCk7XG4gICAgY29uc3QgbXV0ZUNpcmNsZSA9IHRoaXMuYWRkLmNpcmNsZSgwLCAwLCAyMywgMHgyNjBiNDAsIDAuODIpLnNldFN0cm9rZVN0eWxlKDIsIDB4ZmZhNmQ4KTtcbiAgICB0aGlzLm11dGVCdG5UZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIGlkb2xBdWRpby5pc011dGVkKCkgPyAnXHVEODNEXHVERDA3JyA6ICdcdUQ4M0RcdUREMEEnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6IEZPTlRfRElTUExBWSxcbiAgICAgICAgZm9udFNpemU6ICcyMHB4JyxcbiAgICAgICAgY29sb3I6ICcjZmZmZmZmJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG4gICAgbXV0ZUNvbnRhaW5lci5hZGQoW211dGVDaXJjbGUsIHRoaXMubXV0ZUJ0blRleHRdKTtcbiAgICBtdXRlQ2lyY2xlLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KS5vbigncG9pbnRlcmRvd24nLCAocDogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIGlmICh0aGlzLmlzU3ludGhldGljTW91c2UocCkpIHJldHVybjtcbiAgICAgIGNvbnN0IG5vdyA9IHBlcmZvcm1hbmNlLm5vdygpO1xuICAgICAgaWYgKG5vdyAtIHRoaXMubGFzdE11dGVUb2dnbGVBdCA8IDI1MCkgcmV0dXJuO1xuICAgICAgdGhpcy5sYXN0TXV0ZVRvZ2dsZUF0ID0gbm93O1xuICAgICAgY29uc3QgbXV0ZWQgPSBpZG9sQXVkaW8udG9nZ2xlTXV0ZSgpO1xuICAgICAgdGhpcy5tdXRlQnRuVGV4dC5zZXRUZXh0KG11dGVkID8gJ1x1RDgzRFx1REQwNycgOiAnXHVEODNEXHVERDBBJyk7XG4gICAgICB0aGlzLnN5bmNIYW5kbGUoKTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0czogTGVmdC9SaWdodCB0byBzd2l0Y2ggZGlmZmljdWx0eSwgRW50ZXIvU3BhY2UgdG8gc3RhcnRcbiAgICB0aGlzLmlucHV0LmtleWJvYXJkPy5vbigna2V5ZG93bi1MRUZUJywgKCkgPT4ge1xuICAgICAgY29uc3QgaWR4ID0gRElGRklDVUxUSUVTLmluZGV4T2YodGhpcy5zZWxlY3RlZERpZmZpY3VsdHkpO1xuICAgICAgdGhpcy5zZWxlY3REaWZmaWN1bHR5KERJRkZJQ1VMVElFU1soaWR4ICsgRElGRklDVUxUSUVTLmxlbmd0aCAtIDEpICUgRElGRklDVUxUSUVTLmxlbmd0aF0sIHRydWUpO1xuICAgIH0pO1xuICAgIHRoaXMuaW5wdXQua2V5Ym9hcmQ/Lm9uKCdrZXlkb3duLVJJR0hUJywgKCkgPT4ge1xuICAgICAgY29uc3QgaWR4ID0gRElGRklDVUxUSUVTLmluZGV4T2YodGhpcy5zZWxlY3RlZERpZmZpY3VsdHkpO1xuICAgICAgdGhpcy5zZWxlY3REaWZmaWN1bHR5KERJRkZJQ1VMVElFU1soaWR4ICsgMSkgJSBESUZGSUNVTFRJRVMubGVuZ3RoXSwgdHJ1ZSk7XG4gICAgfSk7XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tRU5URVInLCAoKSA9PiB0aGlzLnN0YXJ0TGl2ZSgpKTtcbiAgICB0aGlzLmlucHV0LmtleWJvYXJkPy5vbigna2V5ZG93bi1TUEFDRScsICgpID0+IHRoaXMuc3RhcnRMaXZlKCkpO1xuXG4gICAgLy8gU3Vic2NyaWJlIHRvIGxhdGUgYmFja2dyb3VuZCBoeWRyYXRpb24gdXBkYXRlcyAmIGNsZWFuIHVwIG9uIHNodXRkb3duL2Rlc3Ryb3lcbiAgICB0aGlzLnVuc3ViUmVjb3JkID0gb25SZWNvcmRVcGRhdGVkKCh1cGRhdGVkKSA9PiB7XG4gICAgICB0aGlzLmFwcGx5UmVjb3JkVG9VaSh1cGRhdGVkKTtcbiAgICB9KTtcbiAgICBjb25zdCBjbGVhbnVwID0gKCk6IHZvaWQgPT4ge1xuICAgICAgdGhpcy51bnN1YlJlY29yZD8uKCk7XG4gICAgICB0aGlzLnVuc3ViUmVjb3JkID0gdW5kZWZpbmVkO1xuICAgIH07XG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCBjbGVhbnVwKTtcbiAgICB0aGlzLmV2ZW50cy5vbmNlKCdkZXN0cm95JywgY2xlYW51cCk7XG5cbiAgICAvLyBFbnN1cmUgYmFja2dyb3VuZCBoeWRyYXRpb24gaGFzIHN0YXJ0ZWQgKG5vLW9wIGlmIGFscmVhZHkgY29tcGxldGVkIG9yIGluIGZsaWdodClcbiAgICBzdGFydEJhY2tncm91bmRIeWRyYXRpb24oKTtcblxuICAgIHRoaXMuc3luY0hhbmRsZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGFydExpdmUob3ZlcnJpZGVEaWZmPzogRGlmZmljdWx0eSk6IHZvaWQge1xuICAgIGlmICh0aGlzLnN0YXJ0aW5nIHx8ICF0aGlzLnNjZW5lLmlzQWN0aXZlKCkpIHJldHVybjtcbiAgICBpZiAob3ZlcnJpZGVEaWZmICYmIERJRkZJQ1VMVElFUy5pbmNsdWRlcyhvdmVycmlkZURpZmYpKSB7XG4gICAgICB0aGlzLnNlbGVjdGVkRGlmZmljdWx0eSA9IG92ZXJyaWRlRGlmZjtcbiAgICB9XG4gICAgdGhpcy5zdGFydGluZyA9IHRydWU7XG4gICAgdHJ5IHtcbiAgICAgIGlkb2xBdWRpby51bmxvY2soKTtcbiAgICAgIGlkb2xBdWRpby5wbGF5QnV0dG9uKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBQcm9jZWVkIHRvIExpdmVTY2VuZSBldmVuIGlmIFdlYiBBdWRpbyBpbml0aWFsaXphdGlvbi91bmxvY2sgZmFpbHNcbiAgICB9XG4gICAgdGhpcy5zY2VuZS5zdGFydCgnTGl2ZVNjZW5lJywgeyBkaWZmaWN1bHR5OiB0aGlzLnNlbGVjdGVkRGlmZmljdWx0eSB9KTtcbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBOdW1iZXIuaXNGaW5pdGUoZGVsdGEpID8gTWF0aC5tYXgoMCwgTWF0aC5taW4oZGVsdGEgLyAxMDAwLCAwLjA1KSkgOiAwO1xuICAgIHRoaXMuZWxhcHNlZCArPSBkdDtcblxuICAgIC8vIEdlbnRsZSBicmVhdGhpbmcgLyBpZG9sIHN3YXlcbiAgICB0aGlzLm1vbW8ueSA9IDQ0NCArIE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDIuOCkgKiA2O1xuICAgIHRoaXMubW9tby5yb3RhdGlvbiA9IE1hdGguc2luKHRoaXMuZWxhcHNlZCAqIDEuNCkgKiAwLjAyNTtcblxuICAgIC8vIFB1bHNlIExJVkUgZG90XG4gICAgaWYgKHRoaXMubGl2ZURvdD8uc2NlbmUpIHtcbiAgICAgIHRoaXMubGl2ZURvdC5zZXRBbHBoYSgwLjQ1ICsgTWF0aC5hYnMoTWF0aC5zaW4odGhpcy5lbGFwc2VkICogMy4yKSkgKiAwLjU1KTtcbiAgICB9XG5cbiAgICAvLyBTd2F5IGF1ZGllbmNlIHBlbmxpZ2h0c1xuICAgIGNvbnN0IGJlYXRQaGFzZSA9IHRoaXMuZWxhcHNlZCAqIE1hdGguUEkgKiAyO1xuICAgIHRoaXMucGVubGlnaHRzLmZvckVhY2goKHBsLCBpKSA9PiB7XG4gICAgICBwbC5yb3RhdGlvbiA9IE1hdGguc2luKGJlYXRQaGFzZSArIGkgKiAwLjQ1KSAqIDAuMjQ7XG4gICAgfSk7XG5cbiAgICAvLyBGbG9hdCBzcGFya2xlcyB1cHdhcmRcbiAgICBmb3IgKGNvbnN0IHNwIG9mIHRoaXMuc3BhcmtzKSB7XG4gICAgICBzcC5zcHJpdGUueSAtPSBzcC5zcGVlZFkgKiBkdDtcbiAgICAgIHNwLnNwcml0ZS54ID0gc3AuYmFzZVggKyBNYXRoLnNpbih0aGlzLmVsYXBzZWQgKiAxLjYgKyBzcC5waGFzZSkgKiAxNDtcbiAgICAgIGlmIChzcC5zcHJpdGUueSA8IC0yNCkge1xuICAgICAgICBzcC5zcHJpdGUueSA9IFNUQUdFX0ggKyAyNDtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN5bmNIYW5kbGUoKTogdm9pZCB7XG4gICAgaWYgKCF3aW5kb3cuZ2FtZSkgcmV0dXJuO1xuICAgIHdpbmRvdy5nYW1lLnN0YXRlID0ge1xuICAgICAgc2NyZWVuOiAndGl0bGUnLFxuICAgICAgcGhhc2U6ICd0aXRsZScsXG4gICAgICBkaWZmaWN1bHR5OiB0aGlzLnNlbGVjdGVkRGlmZmljdWx0eSxcbiAgICAgIHNjb3JlOiAwLFxuICAgICAgcm91bmRJbmRleDogMCxcbiAgICAgIHJvdW5kTnVtYmVyOiAxLFxuICAgICAgdG90YWxSb3VuZHM6IFRPVEFMX1JPVU5EUyxcbiAgICAgIG5leHROdW1iZXI6IDEsXG4gICAgICBub3Rlc0NsZWFyZWRJblJvdW5kOiAwLFxuICAgICAgdG90YWxOb3Rlc0luUm91bmQ6IE5PVEVTX1BFUl9ST1VORCxcbiAgICAgIHJvdW5kVGltZVNlYzogMCxcbiAgICAgIGxhcFRpbWVzOiBbXSxcbiAgICAgIHRvdGFsVGltZVNlYzogMCxcbiAgICAgIGJlc3RUb3RhbFNlYzogZ2V0QmVzdFRpbWVGb3IodGhpcy5zZWxlY3RlZERpZmZpY3VsdHkpLFxuICAgICAgYmVzdEJ5RGlmZmljdWx0eTogZ2V0QmVzdE1hcCgpLFxuICAgICAgbXV0ZWQ6IGlkb2xBdWRpby5pc011dGVkKCksXG4gICAgfTtcbiAgICB3aW5kb3cuZ2FtZS5zZWxlY3REaWZmaWN1bHR5ID0gKGRpZmY6IERpZmZpY3VsdHkpID0+IHRoaXMuc2VsZWN0RGlmZmljdWx0eShkaWZmLCBmYWxzZSk7XG4gICAgd2luZG93LmdhbWUuc3RhcnRMaXZlID0gKGRpZmY/OiBEaWZmaWN1bHR5KSA9PiB0aGlzLnN0YXJ0TGl2ZShkaWZmKTtcbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUIsTUFBQUEsaUJBQW1COzs7QUNBbkIsc0JBQW1COzs7QUM0RG5CLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxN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QVcsV0FBVztBQUFBLEVBQ3ZEO0FBRUEsTUFBTSxPQUFPLElBQUksZUFBQUEsUUFBTyxLQUFLLE1BQU07QUFHbkMsT0FBSyxPQUFPLEtBQUssU0FBUyxNQUFNO0FBQzlCLFVBQU0sU0FBUyxLQUFLO0FBQ3BCLFFBQUksUUFBUTtBQUNWLGFBQU8saUJBQWlCLG9CQUFvQixDQUFDLE1BQU07QUFDakQsVUFBRSxlQUFlO0FBQUEsTUFDbkIsQ0FBQztBQUFBLElBQ0g7QUFBQSxFQUNGLENBQUM7QUFHRCxTQUFPLE9BQU87QUFBQSxJQUNaLE9BQU87QUFBQSxNQUNMLFFBQVE7QUFBQSxNQUNSLE9BQU87QUFBQSxNQUNQLFlBQVk7QUFBQSxNQUNaLE9BQU87QUFBQSxNQUNQLFlBQVk7QUFBQSxNQUNaLGFBQWE7QUFBQSxNQUNiLGFBQWE7QUFBQSxNQUNiLFlBQVk7QUFBQSxNQUNaLHFCQUFxQjtBQUFBLE1BQ3JCLG1CQUFtQjtBQUFBLE1BQ25CLGNBQWM7QUFBQSxNQUNkLFVBQVUsQ0FBQztBQUFBLE1BQ1gsY0FBYztBQUFBLE1BQ2QsY0FBYztBQUFBLE1BQ2Qsa0JBQWtCO0FBQUEsUUFDaEIsVUFBVTtBQUFBLFFBQ1YsY0FBYztBQUFBLFFBQ2QsVUFBVTtBQUFBLE1BQ1o7QUFBQSxNQUNBLE9BQU87QUFBQSxJQUNUO0FBQUEsSUFDQSxJQUFJLFNBQXVCO0FBQ3pCLFlBQU0sU0FBUyxLQUFLLE1BQU0sVUFBVSxJQUFJO0FBQ3hDLFlBQU0sT0FBTyxPQUFPLEtBQUssQ0FBQyxNQUFNLEVBQUUsTUFBTSxRQUFRLFdBQVc7QUFDM0QsVUFBSSxNQUFNO0FBQ1IsYUFBSyxXQUFXLE9BQU87QUFBQSxNQUN6QixPQUFPO0FBQ0wsY0FBTSxRQUFRLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxVQUFVLEVBQUUsQ0FBQztBQUNsRCxpQkFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsZUFBSyxLQUFLLFlBQVksSUFBSSxHQUFHLE1BQU8sRUFBRTtBQUFBLFFBQ3hDO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFBQSxJQUNBLFFBQWM7QUFDWixXQUFLLEtBQUssTUFBTTtBQUFBLElBQ2xCO0FBQUEsSUFDQSxTQUFlO0FBQ2IsV0FBSyxLQUFLLEtBQUs7QUFBQSxJQUNqQjtBQUFBLEVBQ0Y7IiwKICAibmFtZXMiOiBbImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgImltcG9ydF9waGFzZXIiLCAiUGhhc2VyIiwgImRpc3QiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiUGhhc2VyIl0KfQo=
