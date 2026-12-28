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

  // ../tmp/pf-build-phaser-shim-Ju3J5O/phaser-global-shim.cjs
  var require_phaser_global_shim = __commonJS({
    "../tmp/pf-build-phaser-shim-Ju3J5O/phaser-global-shim.cjs"(exports, module) {
      module.exports = globalThis.Phaser;
    }
  });

  // src/main.ts
  var import_phaser5 = __toESM(require_phaser_global_shim());

  // src/scenes/BootScene.ts
  var import_phaser = __toESM(require_phaser_global_shim());

  // src/animHelper.ts
  var ANIM_KEYS = [
    "ayame_run",
    "ayame_slash",
    "ayame_vault",
    "ayame_slide",
    "ayame_spin",
    "ayame_trip",
    "maneki_chase"
  ];
  var FALLBACK_META = {
    origin: [0.5, 0.94],
    textureSize: [256, 256],
    cycleSeconds: 0.55,
    strideHeights: 1.8
  };
  function getAnimMeta(scene, key) {
    const raw = scene.cache.json.get(`${key}__anims`);
    if (!raw) return FALLBACK_META;
    const origin = Array.isArray(raw.origin) && raw.origin.length >= 2 ? [Number(raw.origin[0]) || 0.5, Number(raw.origin[1]) || 0.95] : [0.5, 0.95];
    const textureSize = Array.isArray(raw.textureSize) && raw.textureSize.length >= 2 ? [Number(raw.textureSize[0]) || 256, Number(raw.textureSize[1]) || 256] : [256, 256];
    const firstAnim = Array.isArray(raw.anims) ? raw.anims[0] : void 0;
    return {
      origin,
      textureSize,
      contentBox: Array.isArray(raw.contentBox) ? raw.contentBox : void 0,
      cycleSeconds: Number.isFinite(raw.cycleSeconds) ? Number(raw.cycleSeconds) : void 0,
      strideHeights: Number.isFinite(raw.strideHeights) ? Number(raw.strideHeights) : void 0,
      frameRate: Number.isFinite(firstAnim?.frameRate) ? Number(firstAnim.frameRate) : void 0,
      frameCount: Array.isArray(firstAnim?.frames) ? firstAnim.frames.length : void 0
    };
  }
  function playAlignedAnim(scene, sprite, key, ignoreIfPlaying = true, timeScale = 1) {
    if (!scene.anims.exists(key)) return;
    const meta = getAnimMeta(scene, key);
    sprite.setOrigin(meta.origin[0], meta.origin[1]);
    sprite.anims.timeScale = timeScale;
    sprite.play(key, ignoreIfPlaying);
  }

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
  var BEST_SCORE_KEY = "ayame_naginata_best_score";
  var cachedBestScore = 0;
  var hydrationStarted = false;
  var listeners = /* @__PURE__ */ new Set();
  function hydrateBestScoreInBackground() {
    if (hydrationStarted) return;
    hydrationStarted = true;
    loadState(BEST_SCORE_KEY, 0).then((val) => {
      const clean = Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
      if (clean > cachedBestScore) {
        cachedBestScore = clean;
        listeners.forEach((cb) => cb(cachedBestScore));
      }
    }).catch(() => {
    });
  }
  function getBestScore() {
    return cachedBestScore;
  }
  function onBestScoreChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }
  function recordRunScore(score) {
    const cleanScore = Math.max(0, Math.floor(score));
    const isNewRecord = cleanScore > 0 && cleanScore > cachedBestScore;
    if (isNewRecord) {
      cachedBestScore = cleanScore;
      listeners.forEach((cb) => cb(cachedBestScore));
      saveState(BEST_SCORE_KEY, cachedBestScore).catch(() => {
      });
    }
    return { isNewRecord, bestScore: cachedBestScore };
  }

  // src/scenes/BootScene.ts
  var BootScene = class extends import_phaser.default.Scene {
    constructor() {
      super("BootScene");
    }
    preload() {
      hydrateBestScoreInBackground();
      const { width, height } = this.scale;
      const cx = width / 2;
      const cy = height / 2;
      this.cameras.main.setBackgroundColor("#1e122b");
      const title = this.add.text(cx, cy - 42, "\u5F69\u611B\u306E\u8599\u5200\u7D75\u5DFB", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "28px",
        color: "#f9e6b3",
        fontStyle: "bold"
      }).setOrigin(0.5);
      const barW = Math.min(280, width * 0.7);
      const barH = 10;
      const barBg = this.add.rectangle(cx, cy + 10, barW, barH, 3875661).setStrokeStyle(1, 14198862);
      const barFill = this.add.rectangle(cx - barW / 2, cy + 10, 4, barH - 2, 16165318).setOrigin(0, 0.5);
      this.load.on("progress", (value) => {
        barFill.width = Math.max(4, (barW - 2) * value);
      });
      this.load.on("complete", () => {
        title.destroy();
        barBg.destroy();
        barFill.destroy();
      });
      this.load.image("bg_sky", "assets/backgrounds/sky_castle.png");
      this.load.image("bg_machiya", "assets/backgrounds/mid_machiya.png");
      this.load.image("ground_cobble", "assets/backgrounds/ground_cobble.png");
      this.load.image("ground_roof", "assets/backgrounds/ground_roof.png");
      this.load.image("art_title", "assets/art/ayame_title.png");
      this.load.image("art_cutin", "assets/art/ayame_cutin.png");
      this.load.image("art_newrecord", "assets/art/ayame_newrecord.png");
      this.load.image("ayame_idle", "assets/ayame_idle.png");
      this.load.image("maneki_idle", "assets/maneki_idle.png");
      this.load.image("obs_bamboo_fence", "assets/sprites/obs_bamboo_fence.png");
      this.load.image("obs_cargo", "assets/sprites/obs_cargo.png");
      this.load.image("obs_wall", "assets/sprites/obs_wall.png");
      this.load.image("obs_tall_bamboo", "assets/sprites/obs_tall_bamboo.png");
      this.load.image("obs_roof_tile", "assets/sprites/obs_roof_tile.png");
      this.load.image("obs_cart", "assets/sprites/obs_cart.png");
      this.load.image("castle_gate", "assets/sprites/castle_gate.png");
      for (const key of ANIM_KEYS) {
        this.load.pack(`${key}_pack`, `assets/${key}/pack.json`);
      }
    }
    create() {
      if (!this.textures.exists("sakura_petal")) {
        const g = this.add.graphics();
        g.fillStyle(16758741, 1);
        g.fillEllipse(10, 10, 18, 10);
        g.fillStyle(16770800, 0.9);
        g.fillEllipse(12, 9, 8, 5);
        g.generateTexture("sakura_petal", 20, 20);
        g.destroy();
      }
      if (!this.textures.exists("gold_spark")) {
        const g = this.add.graphics();
        g.fillStyle(16774338, 1);
        g.fillCircle(8, 8, 7);
        g.fillStyle(16763213, 0.85);
        g.fillCircle(8, 8, 4);
        g.generateTexture("gold_spark", 16, 16);
        g.destroy();
      }
      this.scene.start("TitleScene");
    }
  };

  // src/scenes/GameScene.ts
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
  var SfxEngine = class {
    audio;
    noiseBuffer = null;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0,
        sfxVolume: 0.85,
        muteStorageKey: "ayame_naginata_mute"
      });
    }
    unlock() {
      this.audio.unlock();
      const ctx = this.audio.context;
      if (ctx && !this.noiseBuffer) {
        const length = Math.floor(ctx.sampleRate * 0.5);
        const buf = ctx.createBuffer(1, length, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
    }
    isMuted() {
      return this.audio.isMuted();
    }
    toggleMute() {
      this.unlock();
      const next = !this.audio.isMuted();
      this.audio.setMuted(next);
      return next;
    }
    getBus() {
      if (this.audio.isMuted()) return null;
      this.unlock();
      const ctx = this.audio.context;
      const out = this.audio.sfxGain;
      if (!ctx || !out) return null;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {
        });
      }
      return { ctx, out };
    }
    /** Crisp naginata slash + golden blade ring */
    playSlash(combo = 1) {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1600, t);
        filter.frequency.exponentialRampToValueAtTime(420, t + 0.14);
        filter.Q.value = 1.8;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.45, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.16);
        src.connect(filter).connect(gain).connect(out);
        src.start(t);
        src.stop(t + 0.17);
      }
      const pitchMult = 1 + Math.min(combo, 10) * 0.035;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1180 * pitchMult, t);
      osc.frequency.exponentialRampToValueAtTime(520 * pitchMult, t + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.13);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.14);
    }
    /** Obstacle cleave impact (crisp bamboo/wood snap + pentatonic chime) */
    playCleave(combo = 1) {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const snap = ctx.createOscillator();
      snap.type = "square";
      snap.frequency.setValueAtTime(240, t);
      snap.frequency.exponentialRampToValueAtTime(75, t + 0.08);
      const snapG = ctx.createGain();
      snapG.gain.setValueAtTime(0.24, t);
      snapG.gain.exponentialRampToValueAtTime(1e-3, t + 0.09);
      snap.connect(snapG).connect(out);
      snap.start(t);
      snap.stop(t + 0.1);
      const scale = [587.33, 659.25, 783.99, 880, 987.77, 1174.66];
      const freq = scale[Math.min(Math.max(0, combo - 1), scale.length - 1)];
      const bell = ctx.createOscillator();
      bell.type = "sine";
      bell.frequency.setValueAtTime(freq, t);
      const bellG = ctx.createGain();
      bellG.gain.setValueAtTime(0.18, t);
      bellG.gain.exponentialRampToValueAtTime(1e-3, t + 0.22);
      bell.connect(bellG).connect(out);
      bell.start(t);
      bell.stop(t + 0.24);
    }
    /** Pole-vault: butt-end plant thud + agile upward vault swoosh */
    playVault() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const thud = ctx.createOscillator();
      thud.type = "sine";
      thud.frequency.setValueAtTime(160, t);
      thud.frequency.exponentialRampToValueAtTime(52, t + 0.09);
      const thudG = ctx.createGain();
      thudG.gain.setValueAtTime(0.35, t);
      thudG.gain.exponentialRampToValueAtTime(1e-3, t + 0.1);
      thud.connect(thudG).connect(out);
      thud.start(t);
      thud.stop(t + 0.11);
      const swoop = ctx.createOscillator();
      swoop.type = "triangle";
      swoop.frequency.setValueAtTime(320, t + 0.03);
      swoop.frequency.exponentialRampToValueAtTime(860, t + 0.22);
      const swoopG = ctx.createGain();
      swoopG.gain.setValueAtTime(1e-3, t + 0.03);
      swoopG.gain.linearRampToValueAtTime(0.2, t + 0.08);
      swoopG.gain.exponentialRampToValueAtTime(1e-3, t + 0.25);
      swoop.connect(swoopG).connect(out);
      swoop.start(t + 0.03);
      swoop.stop(t + 0.26);
    }
    /** Low slide swoosh */
    playSlide() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(1400, t);
        filter.frequency.exponentialRampToValueAtTime(320, t + 0.26);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(1e-3, t);
        gain.gain.linearRampToValueAtTime(0.32, t + 0.04);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.28);
        src.connect(filter).connect(gain).connect(out);
        src.start(t);
        src.stop(t + 0.3);
      }
    }
    /** Mid-air spin slash airtime extension */
    playAirSpin() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.exponentialRampToValueAtTime(1320, t + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.18);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.2);
      this.playSlash(3);
    }
    /** Metallic roof-tile deflection clash (kinn!) */
    playDeflect() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const freqs = [1480, 2240, 3120];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 0 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.94, t + 0.22);
        const g = ctx.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.12, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.24);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.25);
      });
    }
    /** Trip / stumble + naginata stab */
    playTrip() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(180, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.2);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.22);
      const stab = ctx.createOscillator();
      stab.type = "triangle";
      stab.frequency.setValueAtTime(620, t + 0.14);
      stab.frequency.exponentialRampToValueAtTime(220, t + 0.24);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(1e-3, t + 0.14);
      sg.gain.linearRampToValueAtTime(0.24, t + 0.15);
      sg.gain.exponentialRampToValueAtTime(1e-3, t + 0.26);
      stab.connect(sg).connect(out);
      stab.start(t + 0.14);
      stab.stop(t + 0.28);
    }
    /** Countdown hyoushigi wooden clapper (isGo = final taiko + bell) */
    playCountdown(isGo = false) {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      if (!isGo) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(1250, t);
        osc.frequency.exponentialRampToValueAtTime(780, t + 0.05);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.32, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.08);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.09);
      } else {
        const drum = ctx.createOscillator();
        drum.type = "sine";
        drum.frequency.setValueAtTime(140, t);
        drum.frequency.exponentialRampToValueAtTime(48, t + 0.28);
        const dg = ctx.createGain();
        dg.gain.setValueAtTime(0.45, t);
        dg.gain.exponentialRampToValueAtTime(1e-3, t + 0.32);
        drum.connect(dg).connect(out);
        drum.start(t);
        drum.stop(t + 0.34);
        [587.33, 880, 1174.66].forEach((f, i) => {
          const bell = ctx.createOscillator();
          bell.type = "sine";
          bell.frequency.setValueAtTime(f, t + i * 0.03);
          const bg = ctx.createGain();
          bg.gain.setValueAtTime(0.18, t + i * 0.03);
          bg.gain.exponentialRampToValueAtTime(1e-3, t + 0.45);
          bell.connect(bg).connect(out);
          bell.start(t + i * 0.03);
          bell.stop(t + 0.48);
        });
      }
    }
    /** Dramatic Cut-in koto arpeggio + tsuzumi */
    playCutIn() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const drum = ctx.createOscillator();
      drum.type = "sine";
      drum.frequency.setValueAtTime(220, t);
      drum.frequency.exponentialRampToValueAtTime(95, t + 0.16);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(0.38, t);
      dg.gain.exponentialRampToValueAtTime(1e-3, t + 0.2);
      drum.connect(dg).connect(out);
      drum.start(t);
      drum.stop(t + 0.22);
      const notes = [440, 493.88, 587.33, 659.25, 880, 987.77, 1174.66];
      notes.forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        const st = t + 0.04 + i * 0.045;
        osc.frequency.setValueAtTime(f, st);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.2, st);
        g.gain.exponentialRampToValueAtTime(1e-3, st + 0.35);
        osc.connect(g).connect(out);
        osc.start(st);
        osc.stop(st + 0.38);
      });
    }
    /** Goal celebratory fanfare */
    playGoal() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const melody = [
        { f: 587.33, d: 0 },
        { f: 783.99, d: 0.11 },
        { f: 880, d: 0.22 },
        { f: 1174.66, d: 0.34 },
        { f: 1567.98, d: 0.48 }
      ];
      melody.forEach(({ f, d }) => {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        const st = t + d;
        osc.frequency.setValueAtTime(f, st);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.22, st);
        g.gain.exponentialRampToValueAtTime(1e-3, st + 0.45);
        osc.connect(g).connect(out);
        osc.start(st);
        osc.stop(st + 0.48);
      });
    }
    /** Subtle UI tap chime */
    playUiTap() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.exponentialRampToValueAtTime(1174.66, t + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(1e-3, t + 0.1);
      osc.connect(g).connect(out);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  };
  var sfx = new SfxEngine();

  // src/levelData.ts
  var TOTAL_RUN_SECONDS = 60;
  var AREA_1_END = 20;
  var AREA_2_END = 40;
  function getAreaAtTime(t) {
    if (t < AREA_1_END) return "cobble";
    if (t < AREA_2_END) return "roof";
    return "gate";
  }
  function getAreaLabel(area) {
    switch (area) {
      case "cobble":
        return "\u58F1\u30CE\u6BB5\u30FB\u77F3\u7573";
      case "roof":
        return "\u5F10\u30CE\u6BB5\u30FB\u5C4B\u6839\u4F1D\u3044";
      case "gate":
        return "\u53C2\u30CE\u6BB5\u30FB\u57CE\u9580\u75BE\u8D70";
    }
  }
  function buildCourseTimeline() {
    const list = [];
    let id = 1;
    const add = (time, kind, action, cueText, extra = {}) => {
      list.push({
        id: id++,
        time,
        kind,
        area: getAreaAtTime(time),
        action,
        cueText,
        ...extra
      });
    };
    add(2.4, "bamboo_fence", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(4.4, "cargo", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(6.6, "wall", "up", "\u4E0A\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(8, "bamboo_fence", "tap", "\u7740\u5730\u30BF\u30C3\u30D7\uFF01");
    add(10.2, "tall_bamboo", "down", "\u4E0B\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(12.3, "cargo", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(14.3, "wall", "up", "\u4E0A\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(15.7, "bamboo_fence", "tap", "\u7740\u5730\u30BF\u30C3\u30D7\uFF01");
    add(17.8, "tall_bamboo", "down", "\u4E0B\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(21.6, "roof_gap", "up", "\u4E0A\u30D5\u30EA\u30C3\u30AF\uFF01", { gapWidth: 180, needsAirSlash: false });
    add(24.3, "roof_tile", "hold", "\u9577\u62BC\u3057\u9632\u5FA1\uFF01", { tileCount: 2 });
    add(27.2, "roof_gap", "gap_air", "\u4E0A\u2192\u7A7A\u4E2D\u30BF\u30C3\u30D7\uFF01", { gapWidth: 270, needsAirSlash: true });
    add(30.3, "bamboo_fence", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(32.5, "roof_tile", "hold", "\u9577\u62BC\u3057\u9632\u5FA1\uFF01", { tileCount: 3 });
    add(35.6, "roof_gap", "gap_air", "\u4E0A\u2192\u7A7A\u4E2D\u30BF\u30C3\u30D7\uFF01", { gapWidth: 280, needsAirSlash: true });
    add(38.4, "cargo", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(41.8, "cart", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(44, "wall", "up", "\u4E0A\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(45.5, "bamboo_fence", "tap", "\u7740\u5730\u30BF\u30C3\u30D7\uFF01");
    add(47.6, "tall_bamboo", "down", "\u4E0B\u30D5\u30EA\u30C3\u30AF\uFF01");
    add(49.8, "cart", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(52, "roof_tile", "hold", "\u9577\u62BC\u3057\u9632\u5FA1\uFF01", { tileCount: 2 });
    add(54.8, "cart", "tap", "\u30BF\u30C3\u30D7\uFF01");
    add(57, "bamboo_fence", "tap", "\u30E9\u30B9\u30C8\u65AC\u308A\uFF01");
    const level=Reflect.get(globalThis,'ayameLevel')||0;
  if(!level)return list.filter(x=>x.kind!=='roof_gap');
  if(level===2){
    for(const x of list) if(x.kind==='roof_gap') x.gapWidth=x.needsAirSlash?420:285;
    for(const t of [19.1,53.65]) add(t,'roof_gap','up','落下注意 ↑',{gapWidth:205,needsAirSlash:false});
  }
  return list.sort((a,b)=>a.time-b.time);
  }

  // src/scenes/GameScene.ts
  var BASE_SPEED = 430;
  var OUGI_SPEED_MULT = 3;
  var GRAVITY = 1580;
  var JUMP_VY = -724;
  var AIR_SLASH_VY = -255;
  var GameScene = class extends import_phaser2.default.Scene {
    // Visual layers
    bgSky;
    bgMachiya;
    groundCobble;
    groundRoof;
    gapMaskGraphics;
    vfxGraphics;
    // Entities
    player;
    maneki;
    castleGate;
    obstacles = [];
    petals = [];
    // HUD
    hudContainer;
    timerText;
    areaText;
    scoreText;
    comboText;
    gaugePetals = [];
    gaugeLabel;
    ougiBarBg;
    ougiBarFill;
    muteBtn;
    muteLabel;
    bannerText;
    // Cut-in & Goal overlays
    cutinGroup;
    goalBubble;
    // Layout metrics
    viewW = 1280;
    viewH = 720;
    worldScale = 1;
    playerBaseX = 240;
    groundY = 540;
    // Simulation state
    screenState = "countdown";
    countdownTimer = 2.1;
    lastCountdownBeat = 4;
    elapsed = 0;
    runDistance = 0;
    currentArea = "cobble";
    score = 0;
    combo = 0;
    maxCombo = 0;
    clearedCount = 0;
    ougiCount = 0;
    gauge = 0;
    // 0..5
    // Player kinematics & action state
    playerState = "run";
    playerOffsetY = 0;
    // <= 0 when airborne
    playerVy = 0;
    playerOffsetX = 0;
    // dips negative on trip
    actionTimer = 0;
    invulnTimer = 0;
    airSlashUsed = false;
    vaultPoleX = null;
    vaultPoleTimer = 0;
    // Ultimate (奥義『桜花乱舞』)
    cutinTimer = 0;
    ougiActive = false;
    ougiRemaining = 0;
    // Goal sequence
    goalTimer = 0;
    gateWorldX = 0;
    manekiOffsetX = -220;
    // Input & gesture tracking
    pointerDown = false;
    pointerStartX = 0;
    pointerStartY = 0;
    pointerDownTime = 0;
    gestureConsumed = false;
    holdingDeflect = false;
    keyHoldDeflect = false;
    bufferedAction = null;
    bufferedTimer = 0;
    gamepadPrevButtons = [];
    // Visual FX timers
    slashArcTimer = 0;
    slashArcAngle = 0;
    ougiStormTick = 0;
    hitstopTimer = 0;
    isPausedSim = false;
    constructor() {
      super("GameScene");
    }
    init() {
      this.screenState = "countdown";
      this.countdownTimer = 2.05;
      this.lastCountdownBeat = 4;
      this.registry.set('fell',false); this.elapsed = 0;
      this.runDistance = 0;
      this.currentArea = "cobble";
      this.score = 0;
      this.combo = 0;
      this.maxCombo = 0;
      this.clearedCount = 0;
      this.ougiCount = 0;
      this.gauge = 0;
      this.playerState = "run";
      this.playerOffsetY = 0;
      this.playerVy = 0;
      this.playerOffsetX = 0;
      this.actionTimer = 0;
      this.invulnTimer = 0;
      this.airSlashUsed = false;
      this.vaultPoleX = null;
      this.vaultPoleTimer = 0;
      this.cutinTimer = 0;
      this.ougiActive = false;
      this.ougiRemaining = 0;
      this.goalTimer = 0;
      this.manekiOffsetX = -260;
      this.pointerDown = false;
      this.gestureConsumed = false;
      this.holdingDeflect = false;
      this.keyHoldDeflect = false;
      this.bufferedAction = null;
      this.bufferedTimer = 0;
      this.slashArcTimer = 0;
      this.ougiStormTick = 0;
      this.hitstopTimer = 0;
      this.isPausedSim = false;
      this.obstacles = [];
      this.petals = [];
      this.castleGate = void 0;
    }
    create() {
      const { width, height } = this.scale;
      this.viewW = width;
      this.viewH = height;
      this.bgSky = this.add.tileSprite(0, 0, width, height, "bg_sky").setOrigin(0, 0).setDepth(0);
      this.bgMachiya = this.add.tileSprite(0, 0, width, height, "bg_machiya").setOrigin(0, 0).setDepth(2);
      this.groundCobble = this.add.tileSprite(0, 0, width, 200, "ground_cobble").setOrigin(0, 0).setDepth(6);
      this.groundRoof = this.add.tileSprite(0, 0, width, 200, "ground_roof").setOrigin(0, 0).setDepth(6).setVisible(false);
      this.gapMaskGraphics = this.add.graphics().setDepth(7);
      this.vfxGraphics = this.add.graphics().setDepth(22);
      const timeline = buildCourseTimeline();
      for (const item of timeline) {
        this.createObstacleEntity(item);
      }
      this.gateWorldX = TOTAL_RUN_SECONDS * BASE_SPEED + 160;
      this.castleGate = this.add.image(-9999, 0, "castle_gate").setOrigin(0.5, 1).setDepth(18);
      const manekiKey = this.anims.exists("maneki_chase") ? "maneki_chase__f000" : "maneki_idle";
      this.maneki = this.add.sprite(-9999, 0, manekiKey).setDepth(14).setVisible(false);
      if (this.anims.exists("maneki_chase")) {
        playAlignedAnim(this, this.maneki, "maneki_chase", false, 1);
      } else {
        this.maneki.setOrigin(0.5, 1);
      }
      const ayameKey = this.anims.exists("ayame_run") ? "ayame_run__f000" : "ayame_idle";
      this.player = this.add.sprite(0, 0, ayameKey).setDepth(16);
      this.playPlayerAnim("ayame_run", false);
      for (let i = 0; i < 18; i++) {
        const p = this.add.image(import_phaser2.default.Math.Between(0, width), import_phaser2.default.Math.Between(0, height), "sakura_petal").setDepth(24).setScale(import_phaser2.default.Math.FloatBetween(0.45, 0.95)).setAlpha(import_phaser2.default.Math.FloatBetween(0.55, 0.9));
        this.petals.push({
          sprite: p,
          vx: import_phaser2.default.Math.FloatBetween(-160, -70),
          vy: import_phaser2.default.Math.FloatBetween(25, 70),
          rotSpeed: import_phaser2.default.Math.FloatBetween(-3, 3)
        });
      }
      this.createHud();
      this.createCutInOverlay();
      this.createGoalBubble();
      this.setupInput();
      this.layout(width, height);
      this.scale.on("resize", this.handleResize, this);
      this.events.once("shutdown", () => {
        this.scale.off("resize", this.handleResize, this);
      });
      this.syncWindowGame();
      if (window.game) {
        window.game.triggerAction = (act) => this.handleDebugAction(act);
        window.game.pause = () => {
          this.isPausedSim = true;
        };
        window.game.resume = () => {
          this.isPausedSim = false;
        };
      }
    }
    createObstacleEntity(item) {
      const worldX = item.time * BASE_SPEED;
      const obs = {
        data: item,
        worldX,
        resolved: false,
        hit: false
      };
      if (item.kind === "roof_gap") {
        obs.gapGraphic = this.add.graphics().setDepth(8);
      } else if (item.kind === "roof_tile") {
        const count = item.tileCount ?? 2;
        obs.subTiles = [];
        for (let i = 0; i < count; i++) {
          const sp = this.add.image(-9999, 0, "obs_roof_tile").setOrigin(0.5, 0.5).setDepth(15);
          obs.subTiles.push({
            sprite: sp,
            offsetX: i * 115,
            deflected: false,
            vx: 0,
            vy: 0,
            rot: 0
          });
        }
      } else {
        const texMap = {
          bamboo_fence: "obs_bamboo_fence",
          cargo: "obs_cargo",
          wall: "obs_wall",
          tall_bamboo: "obs_tall_bamboo",
          cart: "obs_cart"
        };
        const key = texMap[item.kind] ?? "obs_bamboo_fence";
        obs.sprite = this.add.image(-9999, 0, key).setOrigin(0.5, 1).setDepth(15);
      }
      obs.cueContainer = this.createActionCueBadge(item.cueText, item.action);
      this.obstacles.push(obs);
    }
    createActionCueBadge(text, action) {
      const c = this.add.container(-9999, -9999).setDepth(26);
      const colorMap = {
        tap: { fill: 12069212, border: 16767354 },
        up: { fill: 2516382, border: 9168127 },
        gap_air: { fill: 2257039, border: 16770180 },
        down: { fill: 2783826, border: 10223556 },
        hold: { fill: 8073876, border: 16762604 }
      };
      const palette = colorMap[action];
      const label = this.add.text(0, 0, text, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "20px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#1b0d24",
        strokeThickness: 4
      }).setOrigin(0.5);
      const bw = Math.max(108, label.width + 26);
      const bh = 38;
      const bg = this.add.graphics();
      bg.fillStyle(palette.fill, 0.94);
      bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
      bg.lineStyle(2.5, palette.border, 1);
      bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 12);
      bg.fillStyle(palette.fill, 0.94);
      bg.fillTriangle(-7, bh / 2 - 1, 7, bh / 2 - 1, 0, bh / 2 + 9);
      c.add([bg, label]);
      return c;
    }
    createHud() {
      this.hudContainer = this.add.container(0, 0).setDepth(40);
      const centerPlate = this.add.graphics().setName("centerPlate");
      this.timerText = this.add.text(0, 0, "60.0", {
        fontFamily: "SpectralBold, Georgia, serif",
        fontSize: "28px",
        fontStyle: "bold",
        color: "#fff6d6",
        stroke: "#240f33",
        strokeThickness: 4
      }).setOrigin(0.5, 0);
      this.areaText = this.add.text(0, 0, getAreaLabel("cobble"), {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif',
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ffc6df",
        stroke: "#240f33",
        strokeThickness: 3
      }).setOrigin(0.5, 0);
      this.scoreText = this.add.text(0, 0, "0 \u70B9", {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "20px",
        fontStyle: "bold",
        color: "#ffe596",
        stroke: "#230d30",
        strokeThickness: 4
      }).setOrigin(0, 0);
      this.comboText = this.add.text(0, 0, "", {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ff9ec7",
        stroke: "#230d30",
        strokeThickness: 4
      }).setOrigin(0, 0);
      this.gaugeLabel = this.add.text(0, 0, "\u82B1\u5439\u96EA", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", serif',
        fontSize: "14px",
        fontStyle: "bold",
        color: "#ffd7e9",
        stroke: "#240f33",
        strokeThickness: 3
      }).setOrigin(0, 0.5);
      this.gaugePetals = [];
      for (let i = 0; i < 5; i++) {
        const dot = this.add.circle(0, 0, 8, 4532052, 0.9).setStrokeStyle(2, 15910258);
        this.gaugePetals.push(dot);
      }
      this.ougiBarBg = this.add.rectangle(0, 0, 160, 12, 2494518, 0.9).setStrokeStyle(2, 16766830).setOrigin(0.5).setVisible(false);
      this.ougiBarFill = this.add.rectangle(0, 0, 156, 8, 16749768, 1).setOrigin(0, 0.5).setVisible(false);
      this.muteBtn = this.add.container(0, 0);
      const mBg = this.add.graphics();
      mBg.fillStyle(2035760, 0.8);
      mBg.fillRoundedRect(-44, -22, 88, 44, 22);
      mBg.lineStyle(1.5, 15254644, 0.85);
      mBg.strokeRoundedRect(-44, -22, 88, 44, 22);
      this.muteLabel = this.add.text(0, 0, sfx.isMuted() ? "\u97F3\uFF1A\u6D88" : "\u97F3\uFF1A\u5165", {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "14px",
        fontStyle: "bold",
        color: "#fff4d6"
      }).setOrigin(0.5);
      const mZone = this.add.zone(0, 0, 88, 44).setInteractive({ useHandCursor: true });
      mZone.on("pointerdown", (pointer) => {
        pointer.event?.stopPropagation?.();
        this.gestureConsumed = true;
        const muted = sfx.toggleMute();
        this.muteLabel.setText(muted ? "\u97F3\uFF1A\u6D88" : "\u97F3\uFF1A\u5165");
        if (!muted) sfx.playUiTap();
      });
      this.muteBtn.add([mBg, this.muteLabel, mZone]);
      this.bannerText = this.add.text(0, 0, "", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "58px",
        fontStyle: "bold",
        color: "#fff8e1",
        stroke: "#3a1147",
        strokeThickness: 8,
        align: "center"
      }).setOrigin(0.5).setDepth(45);
      this.hudContainer.add([
        centerPlate,
        this.timerText,
        this.areaText,
        this.scoreText,
        this.comboText,
        this.gaugeLabel,
        ...this.gaugePetals,
        this.ougiBarBg,
        this.ougiBarFill,
        this.muteBtn
      ]);
      this.hudContainer.setScrollFactor(0, 0, true);
    }
    createCutInOverlay() {
      this.cutinGroup = this.add.container(0, 0).setDepth(60).setVisible(false);
      const backdrop = this.add.rectangle(0, 0, 2e3, 2e3, 1443620, 0.72).setName("cutinBg");
      const band = this.add.rectangle(0, 0, 2e3, 240, 4133977, 0.92).setStrokeStyle(4, 16766835).setName("cutinBand");
      const art = this.add.image(0, 0, "art_cutin").setName("cutinArt");
      const lineText = this.add.text(0, 0, "\u300C\u304A\u899A\u609F\u306F\u3001\u3088\u308D\u3057\u304F\u3066\uFF1F\u300D", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "34px",
        fontStyle: "bold",
        color: "#fff8de",
        stroke: "#330c42",
        strokeThickness: 7
      }).setOrigin(0.5).setName("cutinLine");
      const ougiTitle = this.add.text(0, 0, "\u5965\u7FA9\u300E\u685C\u82B1\u4E71\u821E\u300F", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "26px",
        fontStyle: "bold",
        color: "#ffb7db",
        stroke: "#2c0b38",
        strokeThickness: 5
      }).setOrigin(0.5).setName("cutinTitle");
      this.cutinGroup.add([backdrop, band, art, lineText, ougiTitle]);
    }
    createGoalBubble() {
      this.goalBubble = this.add.container(0, 0).setDepth(55).setVisible(false);
      const text = this.add.text(0, 0, "\u300C\u2026\u2026\u6700\u5F8C\u306E\u306F\u3001\u4F55\u306A\u3093\u3067\u3057\u3087\u3046\u306D\uFF1F\u300D", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "22px",
        fontStyle: "bold",
        color: "#2c1238",
        align: "center"
      }).setOrigin(0.5);
      const bw = text.width + 38;
      const bh = text.height + 26;
      const bg = this.add.graphics();
      bg.fillStyle(16775664, 0.96);
      bg.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      bg.lineStyle(3, 12069212, 1);
      bg.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      bg.fillStyle(16775664, 0.96);
      bg.fillTriangle(-10, bh / 2 - 2, 10, bh / 2 - 2, 0, bh / 2 + 14);
      this.goalBubble.add([bg, text]);
    }
    setupInput() {
      this.input.on("pointerdown", (pointer) => {
        sfx.unlock();
        if (this.screenState === "goal" && this.goalTimer > 0.7) {
          this.finishToResult();
          return;
        }
        if (this.screenState !== "playing") return;
        if (pointer.x > this.viewW - 115 && pointer.y < 70) return;
        this.pointerDown = true;
        this.pointerStartX = pointer.x;
        this.pointerStartY = pointer.y;
        this.pointerDownTime = this.time.now;
        this.gestureConsumed = false;
      });
      this.input.on("pointermove", (pointer) => {
        if (!this.pointerDown || this.gestureConsumed || this.screenState !== "playing") return;
        const dy = pointer.y - this.pointerStartY;
        if (dy <= -26) {
          this.gestureConsumed = true;
          this.holdingDeflect = false;
          this.queueAction("up");
        } else if (dy >= 26) {
          this.gestureConsumed = true;
          this.holdingDeflect = false;
          this.queueAction("down");
        }
      });
      const onPointerRelease = () => {
        if (!this.pointerDown) return;
        this.pointerDown = false;
        if (this.holdingDeflect) {
          this.holdingDeflect = false;
          this.endDeflectIfIdle();
          return;
        }
        if (!this.gestureConsumed && this.screenState === "playing") {
          this.queueAction("tap");
        }
      };
      this.input.on("pointerup", onPointerRelease);
      this.input.on("pointerupoutside", onPointerRelease);
      const kb = this.input.keyboard;
      if (kb) {
        kb.on("keydown-SPACE", () => this.onKeyAction("tap"));
        kb.on("keydown-ENTER", () => this.onKeyAction("tap"));
        kb.on("keydown-Z", () => this.onKeyAction("tap"));
        kb.on("keydown-J", () => this.onKeyAction("tap"));
        kb.on("keydown-UP", () => this.onKeyAction("up"));
        kb.on("keydown-W", () => this.onKeyAction("up"));
        kb.on("keydown-DOWN", () => this.onKeyAction("down"));
        kb.on("keydown-S", () => this.onKeyAction("down"));
        const startHold = () => {
          if (this.screenState !== "playing") return;
          sfx.unlock();
          this.keyHoldDeflect = true;
          this.startDeflect();
        };
        const endHold = () => {
          this.keyHoldDeflect = false;
          this.endDeflectIfIdle();
        };
        kb.on("keydown-SHIFT", startHold);
        kb.on("keyup-SHIFT", endHold);
        kb.on("keydown-X", startHold);
        kb.on("keyup-X", endHold);
        kb.on("keydown-K", startHold);
        kb.on("keyup-K", endHold);
        kb.on("keydown-RIGHT", startHold);
        kb.on("keyup-RIGHT", endHold);
        kb.on("keydown-D", startHold);
        kb.on("keyup-D", endHold);
      }
    }
    onKeyAction(act) {
      sfx.unlock();
      if (this.screenState === "goal" && this.goalTimer > 0.7) {
        this.finishToResult();
        return;
      }
      if (this.screenState !== "playing") return;
      this.queueAction(act);
    }
    handleDebugAction(act) {
      if (this.screenState !== "playing") return;
      if (act === "hold_start") {
        this.keyHoldDeflect = true;
        this.startDeflect();
      } else if (act === "hold_end") {
        this.keyHoldDeflect = false;
        this.endDeflectIfIdle();
      } else {
        this.queueAction(act);
      }
    }
    pollHardwareGamepad() {
      if (typeof navigator === "undefined" || !navigator.getGamepads) return;
      const pads = navigator.getGamepads();
      const pad = pads?.[0];
      if (!pad) return;
      const btn = (idx) => Boolean(pad.buttons[idx]?.pressed);
      const rising = (idx) => btn(idx) && !this.gamepadPrevButtons[idx];
      if (this.screenState === "playing") {
        if (rising(0) || rising(2)) this.queueAction("tap");
        if (rising(12) || rising(1)) this.queueAction("up");
        if (rising(13)) this.queueAction("down");
        const holdNow = btn(4) || btn(5) || btn(3);
        if (holdNow && !this.keyHoldDeflect) {
          this.keyHoldDeflect = true;
          this.startDeflect();
        } else if (!holdNow && this.keyHoldDeflect) {
          this.keyHoldDeflect = false;
          this.endDeflectIfIdle();
        }
      }
      this.gamepadPrevButtons = pad.buttons.map((b) => b.pressed);
    }
    queueAction(act) {
      this.bufferedAction = act;
      this.bufferedTimer = 0.28;
      this.tryConsumeBufferedAction();
    }
    tryConsumeBufferedAction() {
      if (!this.bufferedAction || this.playerState === "trip") return;
      const act = this.bufferedAction;
      const airborne = this.playerOffsetY < -6;
      if (act === "up") {
        if (!airborne) {
          this.bufferedAction = null;
          this.performVault();
        }
      } else if (act === "down") {
        if (!airborne) {
          this.bufferedAction = null;
          this.performSlide();
        }
      } else if (act === "tap") {
        if (airborne && !this.airSlashUsed) {
          this.bufferedAction = null;
          this.performAirSpinSlash();
        } else if (!airborne) {
          this.bufferedAction = null;
          this.performSlash();
        }
      }
    }
    performSlash() {
      this.playerState = "slash";
      this.actionTimer = 0.34;
      this.slashArcTimer = 0.24;
      this.slashArcAngle = import_phaser2.default.Math.FloatBetween(-0.22, 0.22);
      this.playPlayerAnim("ayame_slash", false, 1);
      sfx.playSlash(this.combo);
      this.spawnSakuraBurst(this.player.x + 58 * this.worldScale, this.player.y - 54 * this.worldScale, 7);
      this.checkImmediateSlashHits();
    }
    performVault() {
      this.playerState = "vault";
      this.playerVy = JUMP_VY;
      this.playerOffsetY = -4;
      this.actionTimer = 0.75;
      this.airSlashUsed = false;
      this.vaultPoleX = this.runDistance + 24;
      this.vaultPoleTimer = 0.45;
      this.playPlayerAnim("ayame_vault", false, 1);
      sfx.playVault();
      this.spawnSakuraBurst(this.player.x + 20 * this.worldScale, this.groundY - 8, 8);
    }
    performSlide() {
      this.playerState = "slide";
      this.actionTimer = 0.56;
      this.playPlayerAnim("ayame_slide", false, 1);
      sfx.playSlide();
      this.spawnSakuraBurst(this.player.x - 10 * this.worldScale, this.groundY - 8, 5);
    }
    performAirSpinSlash() {
      this.airSlashUsed = true;
      this.playerState = "air_spin";
      this.playerVy = Math.min(this.playerVy, AIR_SLASH_VY);
      this.actionTimer = 0.38;
      this.slashArcTimer = 0.32;
      this.playPlayerAnim("ayame_spin", false, 1.35);
      sfx.playAirSpin();
      this.spawnSakuraBurst(this.player.x + 15 * this.worldScale, this.player.y - 48 * this.worldScale, 10);
    }
    startDeflect() {
      if (this.playerState === "trip" || this.playerOffsetY < -6) return;
      if (this.playerState !== "deflect") {
        this.playerState = "deflect";
        this.playPlayerAnim("ayame_spin", false, 1.45);
      }
    }
    endDeflectIfIdle() {
      if (this.playerState === "deflect" && !this.holdingDeflect && !this.keyHoldDeflect) {
        this.playerState = "run";
        this.playPlayerAnim("ayame_run", false);
      }
    }
    playPlayerAnim(key, ignoreIfPlaying = true, timeScale = 1) {
      if (this.anims.exists(key)) {
        playAlignedAnim(this, this.player, key, ignoreIfPlaying, timeScale);
      } else {
        this.player.setTexture("ayame_idle").setOrigin(0.5, 1);
      }
    }
    handleResize(gameSize) {
      this.layout(gameSize.width, gameSize.height);
    }
    layout(w, h) {
      this.viewW = w;
      this.viewH = h;
      const isPortrait = h > w * 1.05;
      if (isPortrait) {
        this.worldScale = import_phaser2.default.Math.Clamp(w / 680, 0.52, 0.92);
        this.playerBaseX = Math.round(w * 0.2);
        this.groundY = Math.round(h * 0.69);
      } else {
        this.worldScale = import_phaser2.default.Math.Clamp(Math.min(w / 980, h / 560), 0.58, 1.15);
        this.playerBaseX = Math.round(w * 0.24);
        this.groundY = Math.round(h * 0.78);
      }
      this.bgSky.setSize(w, h);
      const skyScale = h / 1024;
      this.bgSky.setTileScale(skyScale, skyScale);
      const groundH = Math.max(80, h - this.groundY + 16);
      this.groundCobble.setPosition(0, this.groundY - 4).setSize(w, groundH);
      const gScale = Math.max(groundH / 512, this.worldScale * 0.65);
      this.groundCobble.setTileScale(gScale, gScale);
      this.groundRoof.setPosition(0, this.groundY - 4).setSize(w, groundH);
      this.groundRoof.setTileScale(gScale, gScale);
      const machiyaH = Math.round(this.groundY * 0.74);
      this.bgMachiya.setPosition(0, this.groundY - machiyaH + 22).setSize(w, machiyaH);
      const mScale = machiyaH / 1024;
      this.bgMachiya.setTileScale(mScale, mScale);
      this.player.setScale(this.worldScale);
      this.maneki.setScale(this.worldScale * 1.05);
      if (this.castleGate) {
        this.castleGate.setScale(this.worldScale * 0.86);
      }
      const topSafe = isPortrait ? 52 : 16;
      const cx = w / 2;
      const plate = this.hudContainer.getByName("centerPlate");
      if (plate) {
        plate.clear();
        plate.fillStyle(2035248, 0.78);
        plate.fillRoundedRect(cx - 88, topSafe - 4, 176, 62, 14);
        plate.lineStyle(2, 15254644, 0.9);
        plate.strokeRoundedRect(cx - 88, topSafe - 4, 176, 62, 14);
      }
      this.timerText.setPosition(cx, topSafe + 2);
      this.areaText.setPosition(cx, topSafe + 34);
      if (isPortrait) {
        this.scoreText.setPosition(16, topSafe + 68);
        this.comboText.setPosition(16, topSafe + 94);
        this.gaugeLabel.setPosition(w - 158, topSafe + 80);
        for (let i = 0; i < 5; i++) {
          this.gaugePetals[i].setPosition(w - 94 + i * 20, topSafe + 80);
        }
        this.ougiBarBg.setPosition(cx, topSafe + 76);
        this.ougiBarFill.setPosition(cx - 78, topSafe + 76);
      } else {
        this.scoreText.setPosition(18, topSafe + 52);
        this.comboText.setPosition(18, topSafe + 78);
        this.gaugeLabel.setPosition(w - 224, topSafe + 56);
        for (let i = 0; i < 5; i++) {
          this.gaugePetals[i].setPosition(w - 158 + i * 22, topSafe + 56);
        }
        this.ougiBarBg.setPosition(cx, topSafe + 72);
        this.ougiBarFill.setPosition(cx - 78, topSafe + 72);
      }
      this.muteBtn.setPosition(w - 58, topSafe + 22);
      this.bannerText.setPosition(cx, isPortrait ? h * 0.36 : h * 0.34);
      const cutinBg = this.cutinGroup.getByName("cutinBg");
      const cutinBand = this.cutinGroup.getByName("cutinBand");
      const cutinArt = this.cutinGroup.getByName("cutinArt");
      const cutinLine = this.cutinGroup.getByName("cutinLine");
      const cutinTitle = this.cutinGroup.getByName("cutinTitle");
      if (cutinBg) cutinBg.setPosition(cx, h / 2).setSize(w + 40, h + 40);
      if (cutinBand) cutinBand.setPosition(cx, h * 0.48).setSize(w + 40, isPortrait ? 260 : 240);
      if (cutinArt) {
        const artScale = Math.min(w * 0.92 / cutinArt.width, h * 0.42 / cutinArt.height);
        cutinArt.setScale(artScale).setPosition(cx, h * 0.45);
      }
      if (cutinTitle) {
        cutinTitle.setFontSize(isPortrait ? "22px" : "28px").setPosition(cx, h * 0.48 - (isPortrait ? 105 : 102));
      }
      if (cutinLine) {
        cutinLine.setFontSize(isPortrait ? "24px" : "36px").setPosition(cx, h * 0.48 + (isPortrait ? 105 : 102));
      }
      this.goalBubble.setPosition(cx, Math.max(150, this.groundY - 190 * this.worldScale));
      const bubbleScale = Math.min(1, (w - 32) / 420);
      this.goalBubble.setScale(bubbleScale);
    }
    stepSimulation(dt) {
      if (this.isPausedSim) return;
      if (this.screenState === "countdown") {
        this.countdownTimer -= dt;
        const beat = Math.ceil(this.countdownTimer / 0.65);
        if (beat !== this.lastCountdownBeat && beat >= 0) {
          this.lastCountdownBeat = beat;
          if (beat >= 1 && beat <= 3) {
            this.showBanner(`${beat}`, 520, "#fff5cc");
            sfx.playCountdown(false);
          } else if (beat <= 0) {
            this.showBanner("\u75BE\u8D70\uFF01", 620, "#ffb5d8");
            sfx.playCountdown(true);
            this.screenState = "playing";
          }
        }
        this.updateVisualTransforms(dt, 0);
        this.syncWindowGame();
        return;
      }
      if (this.screenState === "cutin") {
        this.cutinTimer -= dt;
        this.updatePetals(dt, 3.2);
        if (this.cutinTimer <= 0) {
          this.cutinGroup.setVisible(false);
          this.screenState = "playing";
          this.ougiActive = true;
          this.ougiRemaining = 4;
          this.ougiCount += 1;
          this.gauge = 0;
          this.updateGaugeHud();
          this.showBanner("\u5965\u7FA9\u300E\u685C\u82B1\u4E71\u821E\u300F\uFF01", 900, "#ffe37a");
          sfx.playSlash(8);
        }
        this.syncWindowGame();
        return;
      }
      if (this.screenState === "goal") {
        this.goalTimer += dt;
        this.updatePetals(dt, 1.4);
        this.updateVisualTransforms(dt, 0);
        if (this.goalTimer >= 2.7) {
          this.finishToResult();
        }
        this.syncWindowGame();
        return;
      }
      if (this.screenState !== "playing") return;
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
        this.updatePetals(dt, 0.5);
        return;
      }
      if (this.pointerDown && !this.gestureConsumed && !this.holdingDeflect && this.time.now - this.pointerDownTime >= 155) {
        this.holdingDeflect = true;
        this.startDeflect();
      }
      this.pollHardwareGamepad();
      if (this.ougiActive) {
        this.ougiRemaining -= dt;
        this.ougiStormTick += dt;
        if (this.ougiStormTick >= 0.08) {
          this.ougiStormTick = 0;
          this.spawnSakuraBurst(
            this.player.x + import_phaser2.default.Math.Between(-30, 90) * this.worldScale,
            this.player.y - import_phaser2.default.Math.Between(10, 110) * this.worldScale,
            3
          );
        }
        if (this.ougiRemaining <= 0) {
          this.ougiActive = false;
          this.ougiRemaining = 0;
          this.ougiBarBg.setVisible(false);
          this.ougiBarFill.setVisible(false);
        } else {
          this.ougiBarBg.setVisible(true);
          this.ougiBarFill.setVisible(true);
          this.ougiBarFill.width = 156 * import_phaser2.default.Math.Clamp(this.ougiRemaining / 4, 0, 1);
        }
      }
      if(this.registry.get('fell'))return; const speedMult = this.ougiActive ? OUGI_SPEED_MULT : this.playerState === "trip" ? 0.62 : 1;
      const speed = BASE_SPEED * speedMult;
      this.elapsed = Math.min(TOTAL_RUN_SECONDS, this.elapsed + dt * (this.ougiActive ? 1.08 : 1));
      this.runDistance += speed * dt;
      const nextArea = getAreaAtTime(this.elapsed);
      if (nextArea !== this.currentArea) {
        this.currentArea = nextArea;
        this.areaText.setText(getAreaLabel(nextArea));
        this.groundCobble.setVisible(nextArea !== "roof");
        this.groundRoof.setVisible(nextArea === "roof");
        if (nextArea === "roof") {
          this.showBanner("\u5F10\u30CE\u6BB5\u30FB\u5C4B\u6839\u4F1D\u3044\uFF01", 1100, "#b5e8ff");
        } else if (nextArea === "gate") {
          this.showBanner("\u53C2\u30CE\u6BB5\u30FB\u57CE\u9580\u75BE\u8D70\uFF01\n\u5DE8\u5927\u62DB\u304D\u732B \u63A5\u8FD1\uFF01", 1350, "#ffd480");
          this.maneki.setVisible(true);
          this.manekiOffsetX = -260;
        }
      }
      if (this.bufferedTimer > 0) {
        this.bufferedTimer -= dt;
        if (this.bufferedTimer <= 0) {
          this.bufferedAction = null;
        } else {
          this.tryConsumeBufferedAction();
        }
      }
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.slashArcTimer > 0) this.slashArcTimer -= dt;
      if (this.vaultPoleTimer > 0) this.vaultPoleTimer -= dt;
      if (this.playerOffsetY < 0 || this.playerVy < 0) {
        this.playerVy += GRAVITY * dt;
        this.playerOffsetY += this.playerVy * dt * (this.playerState==='air_spin' && this.playerVy>0 ? .5 : 1);
        if (this.playerOffsetY >= 0) {
          this.playerOffsetY = 0;
          this.playerVy = 0;
          this.airSlashUsed = false;
          if (this.playerState === "vault" || this.playerState === "air_spin") {
            this.playerState = "run";
            this.playPlayerAnim("ayame_run", false);
            this.tryConsumeBufferedAction();
          }
        }
      }
      if (this.actionTimer > 0) {
        this.actionTimer -= dt;
        if (this.actionTimer <= 0) {
          if (this.playerState === "slash" || this.playerState === "slide" || this.playerState === "trip") {
            this.playerState = this.holdingDeflect || this.keyHoldDeflect ? "deflect" : "run";
            this.playPlayerAnim(this.playerState === "deflect" ? "ayame_spin" : "ayame_run", false);
          }
        }
      }
      const targetOffsetX = this.playerState === "trip" ? -42 : 0;
      this.playerOffsetX = import_phaser2.default.Math.Linear(this.playerOffsetX, targetOffsetX, Math.min(1, dt * 8));
      if (this.playerState === "run" && this.anims.exists("ayame_run")) {
        const meta = getAnimMeta(this, "ayame_run");
        const cycle = meta.cycleSeconds ?? 0.52;
        const stride = meta.strideHeights ?? 1.8;
        const rate = import_phaser2.default.Math.Clamp(speed * cycle / (stride * 125), 0.75, 1.9);
        this.player.anims.timeScale = rate;
      }
      if (this.currentArea === "gate") {
        const targetCatOffset = this.playerState === "trip" ? -115 : this.ougiActive ? -250 : -168;
        this.manekiOffsetX = import_phaser2.default.Math.Linear(this.manekiOffsetX, targetCatOffset, Math.min(1, dt * 3.2));
      }
      this.updateObstacles(dt); if(this.registry.get('fell'))return;
      if (this.elapsed >= TOTAL_RUN_SECONDS || this.runDistance >= this.gateWorldX - 40) {
        this.enterGoalSequence();
      }
      this.updateVisualTransforms(dt, speed);
      this.updatePetals(dt, this.ougiActive ? 2.6 : 1);
      this.timerText.setText(Math.max(0, TOTAL_RUN_SECONDS - this.elapsed).toFixed(1));
      this.syncWindowGame();
    }
    checkImmediateSlashHits() {
      for (const obs of this.obstacles) {
        if (obs.resolved) continue;
        const dx = obs.worldX - this.runDistance;
        if ((obs.data.kind === "bamboo_fence" || obs.data.kind === "cargo" || obs.data.kind === "cart") && dx >= -55 && dx <= 175) {
          this.succeedObstacle(obs, "\u65AC\uFF01");
          this.shatterObstacleSprite(obs);
          break;
        }
      }
    }
    updateObstacles(dt) {
      for (const obs of this.obstacles) {
        const dx = obs.worldX - this.runDistance;
        if (obs.subTiles) {
          for (const t of obs.subTiles) {
            if (t.deflected) {
              t.sprite.x += t.vx * dt;
              t.sprite.y += t.vy * dt;
              t.vy += 900 * dt;
              t.sprite.rotation += t.rot * dt;
              t.sprite.alpha = Math.max(0, t.sprite.alpha - dt * 1.6);
            }
          }
        }
        if (obs.resolved) continue;
        if (this.ougiActive && dx <= 155 && dx >= -60) {
          this.slashArcTimer = 0.22;
          this.slashArcAngle = import_phaser2.default.Math.FloatBetween(-0.4, 0.4);
          this.succeedObstacle(obs, "\u685C\u82B1\u4E71\u821E\uFF01");
          if (obs.data.kind === "roof_tile" && obs.subTiles) {
            obs.subTiles.forEach((t) => {
              t.deflected = true;
              t.vx = 480;
              t.vy = -340;
              t.rot = 12;
            });
            sfx.playDeflect();
          } else {
            this.shatterObstacleSprite(obs);
          }
          continue;
        }
        const kind = obs.data.kind;
        if (kind === "bamboo_fence" || kind === "cargo" || kind === "cart") {
          if (this.playerState === "slash" && dx >= -55 && dx <= 175) {
            this.succeedObstacle(obs, "\u65AC\uFF01");
            this.shatterObstacleSprite(obs);
            continue;
          }
          if (dx < 34 && dx > -42 && this.playerOffsetY > -68) {
            this.triggerTrip(obs);
          } else if (dx < -45) {
            this.succeedObstacle(obs, "\u56DE\u907F\uFF01");
          }
        } else if (kind === "wall") {
          if (dx < 36 && dx > -44) {
            if (this.playerOffsetY < -52 || this.playerState === "vault") {
              if (dx < -10) {
                this.succeedObstacle(obs, "\u8DF3\u8E8D\uFF01");
              }
            } else {
              this.triggerTrip(obs);
            }
          } else if (dx <= -44) {
            this.succeedObstacle(obs, "\u898B\u4E8B\uFF01");
          }
        } else if (kind === "tall_bamboo") {
          if (dx < 38 && dx > -44) {
            if (this.playerState === "slide") {
              if (dx < -10) {
                this.succeedObstacle(obs, "\u6ED1\u308A\u8FBC\u307F\uFF01");
              }
            } else {
              this.triggerTrip(obs);
            }
          } else if (dx <= -44) {
            this.succeedObstacle(obs, "\u898B\u4E8B\uFF01");
          }
        } else if (kind === "roof_gap") {
          const gapW = obs.data.gapWidth ?? 180;
          if (obs.data.needsAirSlash && !obs.airCueShown && dx < 40 && this.playerOffsetY < -10) {
            obs.airCueShown = true;
            this.spawnFloatingText(this.player.x + 20, this.player.y - 130 * this.worldScale, "\u7A7A\u4E2D\u30BF\u30C3\u30D7\uFF01", "#ffe675");
          }
          if (dx < -15 && dx > -(gapW - 25)) {
            if (this.playerOffsetY >= -8) {
              this.registry.set('fell',true);
              this.showBanner('落下！',850,'#ffbddc');
              this.tweens.add({targets:this.player,y:this.viewH+160,angle:140,duration:450,ease:'Quad.easeIn'});
              this.time.delayedCall(720,()=>this.finishToResult());
              return;
            }
          } else if (dx <= -(gapW - 10)) {
            this.succeedObstacle(obs, obs.data.needsAirSlash ? "\u6EDE\u7A7A\u6210\u529F\uFF01" : "\u8DF3\u8E8D\uFF01");
          }
        } else if (kind === "roof_tile" && obs.subTiles) {
          let allDeflected = true;
          for (const t of obs.subTiles) {
            if (t.deflected) continue;
            const tileDx = dx + t.offsetX;
            if (tileDx <= 110 && tileDx >= -35) {
              if (this.playerState === "deflect" || this.playerState === "air_spin" || this.playerState === "slash") {
                t.deflected = true;
                t.vx = 520;
                t.vy = -320;
                t.rot = 14;
                sfx.playDeflect();
                this.spawnSakuraBurst(t.sprite.x, t.sprite.y, 6);
              } else if (tileDx <= 28 && tileDx >= -28) {
                this.triggerTrip(obs);
                break;
              } else {
                allDeflected = false;
              }
            } else if (tileDx > 110) {
              allDeflected = false;
            }
          }
          if (!obs.resolved && allDeflected) {
            this.succeedObstacle(obs, "\u9632\u5FA1\uFF01");
          }
        }
      }
    }
    succeedObstacle(obs, callout) {
      if (obs.resolved) return;
      obs.resolved = true;
      obs.cueContainer?.setVisible(false);
      this.combo += 1;
      this.clearedCount += 1;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      const gained = 100 + (this.combo - 1) * 20;
      this.score += gained;
      this.scoreText.setText(`${this.score.toLocaleString()} \u70B9`);
      this.comboText.setText(this.combo >= 2 ? `${this.combo} \u9023\u7D9A\uFF01` : "");
      sfx.playCleave(this.combo);
      this.hitstopTimer = 0.025;
      this.cameras.main.shake(90, 4e-3);
      const fxX = this.player.x + 56 * this.worldScale;
      const fxY = this.player.y - 96 * this.worldScale;
      this.spawnFloatingText(fxX, fxY, `${callout} +${gained}`, "#ffe785");
      if (!this.ougiActive) {
        this.gauge = Math.min(5, this.gauge + 1);
        this.updateGaugeHud();
        if (this.gauge >= 5) {
          this.triggerCutIn();
        }
      }
    }
    shatterObstacleSprite(obs) {
      const sp = obs.sprite;
      if (!sp) return;
      obs.shattering = true;
      this.spawnSakuraBurst(sp.x, sp.y - 45 * this.worldScale, 12);
      this.tweens.add({
        targets: sp,
        x: sp.x + 110 * this.worldScale,
        y: sp.y - 65 * this.worldScale,
        angle: 52,
        alpha: 0,
        duration: 280,
        ease: "Cubic.easeOut",
        onComplete: () => {
          obs.shatterDone = true;
          if (sp.active) sp.setVisible(false);
        }
      });
    }
    triggerTrip(obs) {
      if (obs.resolved) return;
      obs.resolved = true;
      obs.hit = true;
      obs.cueContainer?.setVisible(false);
      if (this.invulnTimer > 0 || this.ougiActive) return;
      this.combo = 0;
      this.gauge = 0;
      this.comboText.setText("");
      this.updateGaugeHud();
      this.playerState = "trip";
      this.actionTimer = 0.55;
      this.invulnTimer = 0.85;
      this.holdingDeflect = false;
      this.playPlayerAnim("ayame_trip", false, 1);
      sfx.playTrip();
      this.cameras.main.shake(170, 0.011);
      this.spawnFloatingText(this.player.x, this.player.y - 100 * this.worldScale, "\u3064\u307E\u305A\u304D\uFF01", "#ff8aa3");
      this.player.setTint(16751018).setTintMode(import_phaser2.default.TintModes.FILL);
      this.time.delayedCall(120, () => {
        if (this.player?.active) {
          this.player.clearTint().setTintMode(import_phaser2.default.TintModes.MULTIPLY);
        }
      });
    }
    triggerCutIn() {
      this.screenState = "cutin";
      this.cutinTimer = 1.25;
      this.cutinGroup.setVisible(true);
      sfx.playCutIn();
      const art = this.cutinGroup.getByName("cutinArt");
      if (art) {
        const targetX = this.viewW / 2;
        art.x = targetX - 90;
        art.alpha = 0;
        this.tweens.add({
          targets: art,
          x: targetX,
          alpha: 1,
          duration: 220,
          ease: "Back.easeOut"
        });
      }
    }
    enterGoalSequence() {
      this.screenState = "goal";
      this.goalTimer = 0;
      this.ougiActive = false;
      this.ougiBarBg.setVisible(false);
      this.ougiBarFill.setVisible(false);
      this.playerState = "goal";
      this.playerOffsetY = 0;
      this.playerVy = 0;
      this.player.setFlipX(true);
      this.playPlayerAnim("ayame_run", false, 0.25);
      this.player.anims.stop();
      this.goalBubble.setVisible(true);
      this.goalBubble.setScale(0.6);
      this.tweens.add({
        targets: this.goalBubble,
        scale: Math.min(1, (this.viewW - 32) / 420),
        duration: 280,
        ease: "Back.easeOut"
      });
      sfx.playGoal();
      this.spawnSakuraBurst(this.viewW / 2, this.groundY - 120 * this.worldScale, 26);
    }
    finishToResult() {
      const { isNewRecord, bestScore } = recordRunScore(this.score);
      const result = {
        score: this.score,
        bestScore,
        isNewRecord,
        maxCombo: this.maxCombo,
        clearedCount: this.clearedCount,
        ougiCount: this.ougiCount,
        finished: !this.registry.get('fell')
      };
      this.scene.start("ResultScene", result);
    }
    updateGaugeHud() {
      for (let i = 0; i < 5; i++) {
        const lit = i < this.gauge;
        this.gaugePetals[i].setFillStyle(lit ? 16748228 : 4532052, lit ? 1 : 0.85);
        this.gaugePetals[i].setScale(lit ? 1.15 : 1);
      }
    }
    updateVisualTransforms(dt, speed) {
      const distDelta = speed * dt;
      this.bgSky.tilePositionX += distDelta * 0.05;
      this.bgMachiya.tilePositionX += distDelta * 0.24;
      this.groundCobble.tilePositionX += distDelta * 0.92;
      this.groundRoof.tilePositionX += distDelta * 0.92;
      const px = this.playerBaseX + this.playerOffsetX * this.worldScale;
      const py = this.groundY + this.playerOffsetY * this.worldScale;
      this.player.setPosition(px, py);
    const low=this.playerState==='slide';
    this.player.setScale(this.worldScale*(low?1.23:1),this.worldScale*(low?.68:1));
    if(this.ougiActive && Math.floor(this.time.now/65)!==this.registry.get('ghostTick')){
      this.registry.set('ghostTick',Math.floor(this.time.now/65));
      const ghost=this.add.image(px,py,this.player.texture.key,this.player.frame.name).setScale(this.player.scaleX,this.player.scaleY).setOrigin(this.player.originX,this.player.originY).setDepth(this.player.depth-1).setTint(0xffb1de).setAlpha(.55);
      this.tweens.add({targets:ghost,x:px-230*this.worldScale,alpha:0,duration:215,onComplete:()=>ghost.destroy()});
    }
      if (this.maneki.visible) {
        const mx = this.playerBaseX + this.manekiOffsetX * this.worldScale;
        this.maneki.setPosition(mx, this.groundY + 6 * this.worldScale);
      }
      if (this.castleGate) {
        const gateScreenX = this.playerBaseX + (this.gateWorldX - this.runDistance) * this.worldScale;
        this.castleGate.setPosition(gateScreenX, this.groundY + 14 * this.worldScale);
        this.castleGate.setVisible(gateScreenX < this.viewW + 420 && gateScreenX > -420);
      }
      this.gapMaskGraphics.clear();
      const bob = Math.sin(this.time.now * 9e-3) * 5;
      for (const obs of this.obstacles) {
        const dx = obs.worldX - this.runDistance;
        const sx = this.playerBaseX + dx * this.worldScale;
        const onScreen = sx > -260 && sx < this.viewW + 320;
        if (obs.data.kind === "roof_gap") {
          const gapW = (obs.data.gapWidth ?? 180) * this.worldScale;
          if (sx+gapW>=0 && sx<this.viewW) {
            this.gapMaskGraphics.fillStyle(1773098, 1);
            this.gapMaskGraphics.fillRect(sx, this.groundY - 6, gapW, this.viewH - this.groundY + 20);
            this.gapMaskGraphics.lineStyle(3, 16762591, 0.6);
            this.gapMaskGraphics.lineBetween(sx, this.groundY - 4, sx, this.viewH);
            this.gapMaskGraphics.lineBetween(sx + gapW, this.groundY - 4, sx + gapW, this.viewH);
          }
          if (obs.cueContainer) {
            obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 30);
            obs.cueContainer.setPosition(sx + gapW * 0.35, this.groundY - 125 * this.worldScale + bob);
            obs.cueContainer.setScale(import_phaser2.default.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
          }
        } else if (obs.data.kind === "roof_tile" && obs.subTiles) {
          const flyY = this.groundY - 78 * this.worldScale;
          for (const t of obs.subTiles) {
            if (!t.deflected) {
              const tsx = this.playerBaseX + (dx + t.offsetX) * this.worldScale;
              t.sprite.setPosition(tsx, flyY);
              t.sprite.setScale(this.worldScale * 0.42);
              t.sprite.rotation -= dt * 11;
              t.sprite.setVisible(tsx > -120 && tsx < this.viewW + 180);
            }
          }
          if (obs.cueContainer) {
            obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 20);
            obs.cueContainer.setPosition(sx + 36 * this.worldScale, flyY - 72 * this.worldScale + bob);
            obs.cueContainer.setScale(import_phaser2.default.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
          }
        } else if (obs.sprite) {
          if (!obs.shattering) {
            obs.sprite.setPosition(sx, this.groundY + 6 * this.worldScale);
            const scaleByKind = {
              bamboo_fence: 0.56,
              cargo: 0.54,
              wall: 0.46,
              tall_bamboo: 0.56,
              cart: 0.52
            };
            obs.sprite.setScale(this.worldScale * (scaleByKind[obs.data.kind] ?? 0.54));
            obs.sprite.setVisible(onScreen);
          }
          if (obs.cueContainer) {
            const cueOffsetY = obs.data.kind === "wall" || obs.data.kind === "tall_bamboo" ? 210 : 152;
            obs.cueContainer.setVisible(!obs.resolved && onScreen && sx > this.playerBaseX - 25);
            obs.cueContainer.setPosition(sx, this.groundY - cueOffsetY * this.worldScale + bob);
            obs.cueContainer.setScale(import_phaser2.default.Math.Clamp(this.worldScale * 1.15, 0.78, 1.05));
          }
        }
      }
      this.cleanupOffscreenObstacles();
      this.vfxGraphics.clear();
    if(low||this.ougiActive){
      for(let i=0;i<(low?10:23);i++){
        const u=(this.time.now/310+i*.371)%1, z=this.worldScale;
        const x=px-(24+u*(low?145:340))*z,y=py-(low?5+i%4*6+u*10:8+i*5)*z;
        this.vfxGraphics.lineStyle((low?3:2)*z,i%2?0xffdf75:0xffeef1,1-u).lineBetween(x,y,x-(low?35:120)*z,y);
        if(low)this.vfxGraphics.fillStyle(0xffd3a0,.65*(1-u)).fillCircle(x,y,(3+10*u)*z);
      }
    }
      if (this.slashArcTimer > 0) {
        const alpha = import_phaser2.default.Math.Clamp(this.slashArcTimer / 0.24, 0, 1);
        const r = (this.ougiActive ? 132 : 98) * this.worldScale;
        const cx = this.player.x + 28 * this.worldScale;
        const cy = this.player.y - 54 * this.worldScale;
        this.vfxGraphics.lineStyle(18 * this.worldScale * alpha, 16762941, alpha * 0.45);
        this.vfxGraphics.beginPath();
        this.vfxGraphics.arc(cx, cy, r, -1.25 + this.slashArcAngle, 1.05 + this.slashArcAngle, false);
        this.vfxGraphics.strokePath();
        this.vfxGraphics.lineStyle(7 * this.worldScale * alpha, 16775377, alpha);
        this.vfxGraphics.beginPath();
        this.vfxGraphics.arc(cx, cy, r * 0.96, -1.15 + this.slashArcAngle, 0.95 + this.slashArcAngle, false);
        this.vfxGraphics.strokePath();
      }
      if (this.vaultPoleTimer > 0 && this.vaultPoleX !== null) {
        const poleScreenX = this.playerBaseX + (this.vaultPoleX - this.runDistance) * this.worldScale;
        const alpha = import_phaser2.default.Math.Clamp(this.vaultPoleTimer / 0.22, 0, 1);
        this.vfxGraphics.lineStyle(5 * this.worldScale, 6042391, alpha);
        this.vfxGraphics.lineBetween(poleScreenX, this.groundY, this.player.x, this.player.y - 40 * this.worldScale);
        this.vfxGraphics.fillStyle(16768888, alpha);
        this.vfxGraphics.fillCircle(poleScreenX, this.groundY, 8 * this.worldScale);
      }
      if (this.playerState === "deflect" || this.playerState === "air_spin") {
        const cx = this.player.x + 24 * this.worldScale;
        const cy = this.player.y - 54 * this.worldScale;
        const spin = this.time.now * 0.025;
        const r = 64 * this.worldScale;
        this.vfxGraphics.lineStyle(5 * this.worldScale, 16766835, 0.85);
        this.vfxGraphics.beginPath();
        this.vfxGraphics.arc(cx, cy, r, spin, spin + Math.PI * 1.45, false);
        this.vfxGraphics.strokePath();
        this.vfxGraphics.lineStyle(3 * this.worldScale, 16757724, 0.75);
        this.vfxGraphics.beginPath();
        this.vfxGraphics.arc(cx, cy, r * 0.78, -spin, -spin + Math.PI * 1.25, false);
        this.vfxGraphics.strokePath();
      }
      if (this.ougiActive) {
        const cx = this.player.x + 8 * this.worldScale;
        const cy = this.player.y - 54 * this.worldScale;
        const pulse = 74 + Math.sin(this.time.now * 0.02) * 10;
        this.vfxGraphics.lineStyle(6 * this.worldScale, 16766830, 0.72);
        this.vfxGraphics.strokeCircle(cx, cy, pulse * this.worldScale);
        this.vfxGraphics.lineStyle(3 * this.worldScale, 16749771, 0.65);
        this.vfxGraphics.strokeCircle(cx, cy, (pulse + 16) * this.worldScale);
      }
    }
    destroyObstacleEntity(obs) {
      if (obs.sprite) {
        this.tweens.killTweensOf(obs.sprite);
        obs.sprite.destroy();
        obs.sprite = void 0;
      }
      if (obs.cueContainer) {
        obs.cueContainer.destroy(true);
        obs.cueContainer = void 0;
      }
      if (obs.gapGraphic) {
        obs.gapGraphic.destroy();
        obs.gapGraphic = void 0;
      }
      if (obs.subTiles) {
        for (const t of obs.subTiles) {
          t.sprite.destroy();
        }
        obs.subTiles = void 0;
      }
    }
    cleanupOffscreenObstacles() {
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const obs = this.obstacles[i];
        const dx = obs.worldX - this.runDistance;
        const sx = this.playerBaseX + dx * this.worldScale;
        let shouldRemove = false;
        if (obs.shatterDone) {
          shouldRemove = true;
        } else if (obs.data.kind === "roof_gap") {
          const gapW = (obs.data.gapWidth ?? 180) * this.worldScale;
          shouldRemove = sx + gapW < -220;
        } else if (obs.data.kind === "roof_tile" && obs.subTiles) {
          shouldRemove = obs.subTiles.every((t) => {
            if (t.deflected) {
              return t.sprite.alpha <= 0.01 || t.sprite.x > this.viewW + 240 || t.sprite.y > this.viewH + 240;
            }
            const tsx = this.playerBaseX + (dx + t.offsetX) * this.worldScale;
            return tsx < -180;
          });
        } else if (!obs.shattering) {
          shouldRemove = sx < -220;
        }
        if (shouldRemove) {
          this.destroyObstacleEntity(obs);
          this.obstacles.splice(i, 1);
        }
      }
    }
    updatePetals(dt, mult) {
      for (const p of this.petals) {
        p.sprite.x += p.vx * mult * dt;
        p.sprite.y += p.vy * dt;
        p.sprite.rotation += p.rotSpeed * dt;
        if (p.sprite.x < -30 || p.sprite.y > this.viewH + 30) {
          p.sprite.x = import_phaser2.default.Math.Between(Math.floor(this.viewW * 0.35), this.viewW + 40);
          p.sprite.y = import_phaser2.default.Math.Between(-30, Math.floor(this.viewH * 0.55));
        }
      }
    }
    spawnSakuraBurst(x, y, count) {
      for (let i = 0; i < count; i++) {
        const tex = i % 3 === 0 ? "gold_spark" : "sakura_petal";
        const p = this.add.image(x, y, tex).setDepth(28).setScale(import_phaser2.default.Math.FloatBetween(0.45, 1.05));
        const angle = import_phaser2.default.Math.FloatBetween(0, Math.PI * 2);
        const dist = import_phaser2.default.Math.FloatBetween(36, 115) * this.worldScale;
        this.tweens.add({
          targets: p,
          x: x + Math.cos(angle) * dist,
          y: y + Math.sin(angle) * dist + 18,
          rotation: import_phaser2.default.Math.FloatBetween(-4, 4),
          alpha: 0,
          duration: import_phaser2.default.Math.Between(280, 480),
          ease: "Quad.easeOut",
          onComplete: () => p.destroy()
        });
      }
    }
    spawnFloatingText(x, y, msg, color) {
      const t = this.add.text(x, y, msg, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: `${Math.round(22 * Math.max(0.85, this.worldScale))}px`,
        fontStyle: "bold",
        color,
        stroke: "#250c33",
        strokeThickness: 5
      }).setOrigin(0.5).setDepth(35);
      this.tweens.add({
        targets: t,
        y: y - 48,
        alpha: 0,
        duration: 650,
        ease: "Cubic.easeOut",
        onComplete: () => t.destroy()
      });
    }
    showBanner(msg, durationMs, color) {
      this.tweens.killTweensOf(this.bannerText);
      const isPortrait = this.viewH > this.viewW * 1.05;
      this.bannerText.setText(msg).setColor(color).setFontSize(msg.length > 6 ? isPortrait ? "28px" : "38px" : "64px").setAlpha(1).setScale(0.75);
      this.tweens.add({
        targets: this.bannerText,
        scale: 1.05,
        duration: 180,
        ease: "Back.easeOut",
        onComplete: () => {
          this.tweens.add({
            targets: this.bannerText,
            alpha: 0,
            duration: 240,
            delay: Math.max(120, durationMs - 240)
          });
        }
      });
    }
    syncWindowGame() {
      if (!window.game) return;
      window.game.state = {
        screen: this.screenState,
        score: this.score,
        bestScore: Math.max(getBestScore(), this.score),
        combo: this.combo,
        maxCombo: this.maxCombo,
        gauge: this.gauge,
        ougiActive: this.ougiActive,
        ougiRemaining: Number(this.ougiRemaining.toFixed(2)),
        elapsed: Number(this.elapsed.toFixed(2)),
        area: this.currentArea,
        lives: 1,
        player: {
          x: Math.round(this.player?.x ?? 0),
          y: Math.round(this.player?.y ?? 0),
          state: this.playerState
        }
      };
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.stepSimulation(dt);
    }
  };

  // src/scenes/ResultScene.ts
  var import_phaser3 = __toESM(require_phaser_global_shim());
  var ResultScene = class extends import_phaser3.default.Scene {
    result;
    bgSky;
    bgMachiya;
    ayameArt;
    cardContainer;
    retryBtn;
    titleBtn;
    petals = [];
    navigating = false;
    constructor() {
      super("ResultScene");
    }
    init(data) {
      this.navigating = false;
      this.petals = [];
      this.result = {
        score: data?.score ?? 0,
        bestScore: data?.bestScore ?? getBestScore(),
        isNewRecord: Boolean(data?.isNewRecord),
        maxCombo: data?.maxCombo ?? 0,
        clearedCount: data?.clearedCount ?? 0,
        ougiCount: data?.ougiCount ?? 0,
        finished: data?.finished ?? true
      };
    }
    create() {
      const { width, height } = this.scale;
      this.bgSky = this.add.tileSprite(0, 0, width, height, "bg_sky").setOrigin(0, 0).setDepth(0);
      this.bgMachiya = this.add.tileSprite(0, 0, width, height, "bg_machiya").setOrigin(0, 0).setDepth(2);
      const veil = this.add.rectangle(0, 0, width, height, 1444388, 0.42).setOrigin(0, 0).setDepth(4).setName("veil");
      const artKey = this.result.isNewRecord ? "art_newrecord" : "art_title";
      this.ayameArt = this.add.image(0, 0, artKey).setDepth(6);
      const petalCount = this.result.isNewRecord ? 34 : 18;
      for (let i = 0; i < petalCount; i++) {
        const p = this.add.image(import_phaser3.default.Math.Between(0, width), import_phaser3.default.Math.Between(0, height), "sakura_petal").setDepth(8).setScale(import_phaser3.default.Math.FloatBetween(0.5, 1.15)).setAlpha(import_phaser3.default.Math.FloatBetween(0.65, 0.95));
        this.petals.push({
          sprite: p,
          vx: import_phaser3.default.Math.FloatBetween(-55, -18),
          vy: import_phaser3.default.Math.FloatBetween(22, 56),
          rot: import_phaser3.default.Math.FloatBetween(-2.5, 2.5)
        });
      }
      this.cardContainer = this.add.container(0, 0).setDepth(12);
      const cardW = 350;
      const cardH = 264;
      const cardBg = this.add.graphics();
      cardBg.fillStyle(2035250, 0.88);
      cardBg.fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
      cardBg.lineStyle(2.5, this.result.isNewRecord ? 16766830 : 14924031, 0.95);
      cardBg.strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 16);
      const headerStr = !this.result.finished?'落下・挑戦終了':this.result.isNewRecord ? "\u2605 \u65B0\u8A18\u9332\u9054\u6210\uFF01 \u2605" : "\u57CE\u9580\u7A81\u7834\u30FB\u5B8C\u8D70\uFF01";
      const header = this.add.text(0, -104, headerStr, {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "26px",
        fontStyle: "bold",
        color: this.result.isNewRecord ? "#ffe169" : "#ffbedd",
        stroke: "#2c0b3a",
        strokeThickness: 5
      }).setOrigin(0.5);
      const scoreLabel = this.add.text(0, -56, "\u7372\u5F97\u5F97\u70B9", {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "15px",
        color: "#d9c5e8"
      }).setOrigin(0.5);
      const scoreVal = this.add.text(0, -18, `${this.result.score.toLocaleString()} \u70B9`, {
        fontFamily: 'SpectralBold, "Hiragino Mincho ProN", Georgia, serif',
        fontSize: "40px",
        fontStyle: "bold",
        color: "#fff8de",
        stroke: "#331147",
        strokeThickness: 5
      }).setOrigin(0.5);
      const bestVal = this.add.text(0, 34, `\u81EA\u5DF1\u30D9\u30B9\u30C8\uFF1A${this.result.bestScore.toLocaleString()} \u70B9`, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ffe38c"
      }).setOrigin(0.5);
      const statsLine = this.add.text(0, 74, `\u6700\u5927\u9023\u7D9A\uFF1A${this.result.maxCombo}\u3000\u7A81\u7834\u6570\uFF1A${this.result.clearedCount}\u3000\u5965\u7FA9\uFF1A${this.result.ougiCount}\u56DE`, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "14px",
        color: "#f2e4fa"
      }).setOrigin(0.5);
      const flavor = this.add.text(
        0,
        106,
        !this.result.finished?'「次は空中で回転斬りですわ」':this.result.isNewRecord ? "\u300C\u3075\u3075\u2026\u2026\u65B0\u8A18\u9332\u3001\u6C17\u6301\u3061\u3088\u308D\u3057\u3044\u3067\u3059\u308F\u306D\u300D" : "\u300C\u2026\u2026\u6700\u5F8C\u306E\u306F\u3001\u4F55\u306A\u3093\u3067\u3057\u3087\u3046\u306D\uFF1F\u300D",
        {
          fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
          fontSize: "14px",
          color: "#ffd6e9"
        }
      ).setOrigin(0.5);
      this.cardContainer.add([cardBg, header, scoreLabel, scoreVal, bestVal, statsLine, flavor]);
      this.retryBtn = this.createButton("\u518D\u6311\u6226", 12069212, 16241276, () => this.goTo("GameScene"));
      this.titleBtn = this.createButton("\u30BF\u30A4\u30C8\u30EB", 3875412, 14201599, () => this.goTo("TitleScene"));
      this.input.keyboard?.on("keydown-SPACE", () => this.goTo("GameScene"));
      this.input.keyboard?.on("keydown-ENTER", () => this.goTo("GameScene"));
      this.layout(width, height);
      this.scale.on("resize", this.handleResize, this);
      this.events.once("shutdown", () => {
        this.scale.off("resize", this.handleResize, this);
      });
      if (window.game) {
        window.game.state.screen = "gameover";
        window.game.state.score = this.result.score;
        window.game.state.bestScore = this.result.bestScore;
      }
      void veil;
    }
    createButton(label, fill, border, onClick) {
      const c = this.add.container(0, 0).setDepth(14);
      const bg = this.add.graphics();
      bg.fillStyle(fill, 1);
      bg.fillRoundedRect(-86, -28, 172, 56, 28);
      bg.lineStyle(2.5, border, 1);
      bg.strokeRoundedRect(-86, -28, 172, 56, 28);
      const txt = this.add.text(0, 0, label, {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "22px",
        fontStyle: "bold",
        color: "#fff9ef",
        stroke: "#2c0b38",
        strokeThickness: 4
      }).setOrigin(0.5);
      const zone = this.add.zone(0, 0, 176, 60).setInteractive({ useHandCursor: true });
      zone.on("pointerdown", () => {
        c.setScale(0.95);
        onClick();
      });
      zone.on("pointerup", () => c.setScale(1));
      zone.on("pointerout", () => c.setScale(1));
      c.add([bg, txt, zone]);
      return c;
    }
    goTo(sceneKey) {
      if (this.navigating) return;
      this.navigating = true;
      sfx.unlock();
      sfx.playUiTap();
      this.scene.start(sceneKey);
    }
    handleResize(gameSize) {
      this.layout(gameSize.width, gameSize.height);
    }
    layout(w, h) {
      const isPortrait = h > w * 1.05;
      this.bgSky.setSize(w, h);
      const skyScale = h / 1024;
      this.bgSky.setTileScale(skyScale, skyScale);
      const machiyaH = Math.round(h * 0.72);
      this.bgMachiya.setPosition(0, h - machiyaH + 20).setSize(w, machiyaH);
      const mScale = machiyaH / 1024;
      this.bgMachiya.setTileScale(mScale, mScale);
      const veil = this.children.getByName("veil");
      if (veil) veil.setSize(w, h);
      if (isPortrait) {
        const artH = Math.min(h * 0.45, w * 0.96);
        const artScale = artH / this.ayameArt.height;
        this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(w * 0.5, h * 0.49);
        const cardScale = Math.min(1, (w - 28) / 360);
        this.cardContainer.setScale(cardScale).setPosition(w * 0.5, h * 0.65);
        const btnY = Math.min(h - 54, h * 0.875);
        const btnScale = Math.min(1, (w - 36) / 370);
        this.retryBtn.setScale(btnScale).setPosition(w * 0.5 - 94 * btnScale, btnY);
        this.titleBtn.setScale(btnScale).setPosition(w * 0.5 + 94 * btnScale, btnY);
      } else {
        const artH = Math.min(h * 0.94, 680);
        const artScale = artH / this.ayameArt.height;
        this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(w * 0.74, h - 4);
        const leftX = w * 0.34;
        const cardScale = Math.min(1, w * 0.52 / 360, h * 0.66 / 270);
        this.cardContainer.setScale(cardScale).setPosition(leftX, h * 0.42);
        const btnScale = Math.min(1, h / 460);
        const btnY = Math.min(h - 48, h * 0.81);
        this.retryBtn.setScale(btnScale).setPosition(leftX - 96 * btnScale, btnY);
        this.titleBtn.setScale(btnScale).setPosition(leftX + 96 * btnScale, btnY);
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      const { width, height } = this.scale;
      this.bgSky.tilePositionX += 10 * dt;
      this.bgMachiya.tilePositionX += 32 * dt;
      for (const p of this.petals) {
        p.sprite.x += p.vx * dt;
        p.sprite.y += p.vy * dt;
        p.sprite.rotation += p.rot * dt;
        if (p.sprite.x < -30 || p.sprite.y > height + 30) {
          p.sprite.x = import_phaser3.default.Math.Between(Math.floor(width * 0.1), width + 40);
          p.sprite.y = import_phaser3.default.Math.Between(-40, -10);
        }
      }
    }
  };

  // src/scenes/TitleScene.ts
  var import_phaser4 = __toESM(require_phaser_global_shim());
  var TitleScene = class extends import_phaser4.default.Scene {
    bgSky;
    bgMachiya;
    groundStrip;
    ayameArt;
    titleGroup;
    startBtn;
    guideBox;
    bestText;
    muteBtn;
    muteLabel;
    petals = [];
    starting = false;
    unsubBest;
    constructor() {
      super("TitleScene");
    }
    init() {
      this.starting = false;
      this.petals = [];
    }
    create() {
      const { width, height } = this.scale;
      this.bgSky = this.add.tileSprite(0, 0, width, height, "bg_sky").setOrigin(0, 0).setDepth(0);
      this.bgMachiya = this.add.tileSprite(0, 0, width, height, "bg_machiya").setOrigin(0, 0).setDepth(2);
      this.groundStrip = this.add.tileSprite(0, 0, width, 160, "ground_cobble").setOrigin(0, 0).setDepth(4);
      const veil = this.add.rectangle(0, 0, width, height, 1444388, 0.22).setOrigin(0, 0).setDepth(5);
      veil.setName("veil");
      const titleArtKey = this.ensureTitleWaistTexture();
      this.ayameArt = this.add.image(0, 0, titleArtKey).setDepth(6);
      for (let i = 0; i < 24; i++) {
        const p = this.add.image(import_phaser4.default.Math.Between(0, width), import_phaser4.default.Math.Between(0, height), "sakura_petal").setDepth(7).setScale(import_phaser4.default.Math.FloatBetween(0.45, 1.15)).setAlpha(import_phaser4.default.Math.FloatBetween(0.65, 0.95));
        this.petals.push({
          sprite: p,
          vx: import_phaser4.default.Math.FloatBetween(-55, -22),
          vy: import_phaser4.default.Math.FloatBetween(20, 52),
          rotSpeed: import_phaser4.default.Math.FloatBetween(-2.2, 2.2),
          swayPhase: import_phaser4.default.Math.FloatBetween(0, Math.PI * 2)
        });
      }
      this.titleGroup = this.add.container(0, 0).setDepth(10);
      const titleBacking = this.add.graphics();
      titleBacking.fillStyle(2035504, 0.78);
      titleBacking.fillRoundedRect(-215, -62, 430, 124, 14);
      titleBacking.lineStyle(2.5, 15122026, 0.95);
      titleBacking.strokeRoundedRect(-215, -62, 430, 124, 14);
      titleBacking.lineStyle(1, 16230600, 0.55);
      titleBacking.strokeRoundedRect(-209, -56, 418, 112, 10);
      const mainTitle = this.add.text(0, -16, "\u5F69\u611B\u306E\u8599\u5200\u7D75\u5DFB", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "42px",
        fontStyle: "bold",
        color: "#fff6e0",
        stroke: "#361347",
        strokeThickness: 6
      }).setOrigin(0.5);
      const subTitle = this.add.text(0, 32, "\u301C \u685C\u82B1\u75BE\u8D70 \u301C", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "24px",
        fontStyle: "bold",
        color: "#ffbdd9",
        stroke: "#2d0f3a",
        strokeThickness: 4
      }).setOrigin(0.5);
      this.titleGroup.add([titleBacking, mainTitle, subTitle]);
      const levels=this.add.container(0,0).setName('levels').setDepth(22);
    const options=['初級','中級','上級'].map((name,i)=>{
      const label=this.add.text((i-1)*99,0,name,{fontSize:'18px',fontStyle:'bold',align:'center',fixedWidth:93,fixedHeight:40,padding:{top:9}}).setOrigin(.5).setInteractive({useHandCursor:true});
      levels.add(label);
      label.on('pointerdown',()=>{Reflect.set(globalThis,'ayameLevel',i);paint()});
      return label;
    });
    const paint=()=>options.forEach((o,i)=>o.setBackgroundColor(i===(Reflect.get(globalThis,'ayameLevel')||0)?'#ae345a':'#291b39').setColor(i===(Reflect.get(globalThis,'ayameLevel')||0)?'#ffe29b':'#eee2f8'));
    paint();
    this.bestText = this.add.text(0, 0, this.formatBestText(getBestScore()), {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ffe394",
        backgroundColor: "rgba(30, 14, 46, 0.78)",
        padding: { x: 14, y: 6 }
      }).setOrigin(0.5).setDepth(11);
      this.unsubBest = onBestScoreChange((best) => {
        if (this.bestText && this.bestText.active) {
          this.bestText.setText(this.formatBestText(best));
        }
      });
      this.startBtn = this.add.container(0, 0).setDepth(12);
      const btnBg = this.add.graphics();
      btnBg.fillStyle(12069212, 1);
      btnBg.fillRoundedRect(-126, -32, 252, 64, 32);
      btnBg.lineStyle(3, 16109690, 1);
      btnBg.strokeRoundedRect(-126, -32, 252, 64, 32);
      const btnText = this.add.text(0, 0, "\u51FA\u9663\u3059\u308B", {
        fontFamily: '"Hiragino Mincho ProN", "Yu Mincho", "Noto Serif CJK JP", Georgia, serif',
        fontSize: "28px",
        fontStyle: "bold",
        color: "#fff9ec",
        stroke: "#4a0c23",
        strokeThickness: 4
      }).setOrigin(0.5);
      const btnZone = this.add.zone(0, 0, 260, 72).setInteractive({ useHandCursor: true });
      btnZone.on("pointerdown", () => {
        this.startBtn.setScale(0.95);
        this.beginGame();
      });
      btnZone.on("pointerup", () => this.startBtn.setScale(1));
      btnZone.on("pointerout", () => this.startBtn.setScale(1));
      this.startBtn.add([btnBg, btnText, btnZone]);
      this.tweens.add({
        targets: this.startBtn,
        scale: { from: 1, to: 1.04 },
        duration: 950,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });
      const isCoarse = window.matchMedia?.("(pointer: coarse)")?.matches ?? false;
      const guideLines = isCoarse ? "\u30BF\u30C3\u30D7\uFF1A\u8599\u304E\u6255\u3044 / \u7A7A\u4E2D\u56DE\u8EE2\u65AC\u308A\n\u4E0A\u30D5\u30EA\u30C3\u30AF\uFF1A\u68D2\u9AD8\u8DF3\u3073\u3000\u4E0B\u30D5\u30EA\u30C3\u30AF\uFF1A\u6ED1\u308A\u8FBC\u307F\n\u9577\u62BC\u3057\uFF1A\u8599\u5200\u56DE\u8EE2\uFF08\u98DB\u6765\u74E6\u9632\u5FA1\uFF09" : "\u30AF\u30EA\u30C3\u30AF / Space\uFF1A\u8599\u304E\u6255\u3044\u30FB\u7A7A\u4E2D\u56DE\u8EE2\u65AC\u308A\n\u4E0A\u30C9\u30E9\u30C3\u30B0 / W\u30FB\u2191\uFF1A\u68D2\u9AD8\u8DF3\u3073\u3000\u4E0B\u30C9\u30E9\u30C3\u30B0 / S\u30FB\u2193\uFF1A\u6ED1\u308A\u8FBC\u307F\n\u9577\u62BC\u3057 / Shift\uFF1A\u8599\u5200\u56DE\u8EE2\uFF08\u98DB\u6765\u74E6\u9632\u5FA1\uFF09";
      this.guideBox = this.add.container(0, 0).setDepth(11);
      const guideText = this.add.text(0, 0, guideLines, {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "14px",
        color: "#f5eaf9",
        align: "center",
        lineSpacing: 6
      }).setOrigin(0.5);
      const gw = Math.max(300, guideText.width + 28);
      const gh = guideText.height + 18;
      const guideBg = this.add.graphics();
      guideBg.fillStyle(1707304, 0.78);
      guideBg.fillRoundedRect(-gw / 2, -gh / 2, gw, gh, 10);
      guideBg.lineStyle(1.5, 13082080, 0.6);
      guideBg.strokeRoundedRect(-gw / 2, -gh / 2, gw, gh, 10);
      this.guideBox.add([guideBg, guideText]);
      this.muteBtn = this.add.container(0, 0).setDepth(15);
      const muteBg = this.add.graphics();
      muteBg.fillStyle(1970222, 0.82);
      muteBg.fillRoundedRect(-52, -22, 104, 44, 22);
      muteBg.lineStyle(1.5, 15254644, 0.85);
      muteBg.strokeRoundedRect(-52, -22, 104, 44, 22);
      this.muteLabel = this.add.text(0, 0, sfx.isMuted() ? "\u97F3\uFF1A\u6D88" : "\u97F3\uFF1A\u5165", {
        fontFamily: '"Hiragino Kaku Gothic ProN", "Yu Gothic", "Noto Sans CJK JP", sans-serif',
        fontSize: "15px",
        fontStyle: "bold",
        color: "#fff4d6"
      }).setOrigin(0.5);
      const muteZone = this.add.zone(0, 0, 104, 44).setInteractive({ useHandCursor: true });
      muteZone.on("pointerdown", (pointer) => {
        pointer.event?.stopPropagation?.();
        const muted = sfx.toggleMute();
        this.muteLabel.setText(muted ? "\u97F3\uFF1A\u6D88" : "\u97F3\uFF1A\u5165");
        if (!muted) sfx.playUiTap();
      });
      this.muteBtn.add([muteBg, this.muteLabel, muteZone]);
      this.input.keyboard?.on("keydown-SPACE", () => this.beginGame());
      this.input.keyboard?.on("keydown-ENTER", () => this.beginGame());
      this.layout(width, height);
      this.scale.on("resize", this.handleResize, this);
      this.events.once("shutdown", () => {
        this.scale.off("resize", this.handleResize, this);
        this.unsubBest?.();
      });
      if (window.game) {
        window.game.state.screen = "title";
        window.game.state.score = 0;
        window.game.state.bestScore = getBestScore();
        window.game.startRun = () => this.beginGame();
      }
    }
    ensureTitleWaistTexture() {
      const waistKey = "art_title_waist";
      if (this.textures.exists(waistKey)) {
        return waistKey;
      }
      const tex = this.textures.get("art_title");
      const source = tex?.getSourceImage();
      if (!source) {
        return "art_title";
      }
      const srcW = source.width || 864;
      const srcH = source.height || 1152;
      const cropY = Math.round(srcH * (20 / 1152));
      const cropBottom = Math.round(srcH * (660 / 1152));
      const cropH = Math.max(1, cropBottom - cropY);
      const canvasTex = this.textures.createCanvas(waistKey, srcW, cropH);
      if (!canvasTex) {
        return "art_title";
      }
      const ctx = canvasTex.getContext();
      ctx.clearRect(0, 0, srcW, cropH);
      ctx.drawImage(source, 0, cropY, srcW, cropH, 0, 0, srcW, cropH);
      const fadeH = Math.max(12, Math.round(cropH * 0.035));
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      const grad = ctx.createLinearGradient(0, cropH - fadeH, 0, cropH);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(1, "rgba(0, 0, 0, 1)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, cropH - fadeH, srcW, fadeH);
      ctx.restore();
      canvasTex.refresh();
      return waistKey;
    }
    formatBestText(best) {
      return `\u81EA\u5DF1\u30D9\u30B9\u30C8\uFF1A${best.toLocaleString()} \u70B9`;
    }
    handleResize(gameSize) {
      this.layout(gameSize.width, gameSize.height);
    }
    layout(w, h) {
      const isPortrait = h > w * 1.05;
      this.bgSky.setSize(w, h);
      const skyScale = h / 1024;
      this.bgSky.setTileScale(skyScale, skyScale);
      const groundH = Math.max(76, Math.round(h * 0.14));
      this.groundStrip.setPosition(0, h - groundH);
      this.groundStrip.setSize(w, groundH);
      const gScale = groundH / 220;
      this.groundStrip.setTileScale(gScale, gScale);
      const machiyaH = Math.round(h * 0.62);
      this.bgMachiya.setPosition(0, h - groundH - machiyaH + 24);
      this.bgMachiya.setSize(w, machiyaH);
      const mScale = machiyaH / 1024;
      this.bgMachiya.setTileScale(mScale, mScale);
      const veil = this.children.getByName("veil");
      if (veil) {
        veil.setSize(w, h);
      }
      this.muteBtn.setPosition(w - 64, 34);
      if (isPortrait) {
        const titleScale = Math.min(1, (w - 28) / 430);
        const titleHalfH = 62 * titleScale;
        const titleY = Math.max(66 + titleHalfH, h * 0.145);
        this.titleGroup.setScale(titleScale).setPosition(w * 0.5, titleY);
        const guideScale = Math.min(1, (w - 24) / 360);
        const guideY = Math.min(h - 44, h * 0.935);
        this.guideBox.setScale(guideScale).setPosition(w * 0.5, guideY);
        const startBtnScale = Math.min(1, (w - 40) / 280);
        const startBtnY = Math.min(guideY - 76, h * 0.835);
        this.startBtn.setScale(startBtnScale).setPosition(w * 0.5, startBtnY);
        const bestY = startBtnY - 108;
      this.children.getByName('levels')?.setPosition(w/2,startBtnY-66).setScale(Math.min(1,w/315));
        this.bestText.setPosition(w * 0.5, bestY);
        const artTopLimit = titleY + titleHalfH + 6;
        const artBottomLimit = bestY - 20;
        const availH = Math.max(160, artBottomLimit - artTopLimit);
        const maxScaleByHands = (w - 16) / 440;
        const artScale = Math.min(availH / this.ayameArt.height, maxScaleByHands);
        this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(w * 0.5, artBottomLimit);
      } else {
        const leftX = w * 0.3;
        const titleScale = Math.min(1, w * 0.48 / 430, h * 0.3 / 124);
        this.titleGroup.setScale(titleScale).setPosition(leftX, h * 0.24);
        this.bestText.setPosition(leftX,h*.415);
      this.children.getByName('levels')?.setPosition(leftX,h*.505).setScale(Math.min(1,h/520,w/560));
        const btnScale = Math.min(1, h / 460);
        this.startBtn.setScale(btnScale).setPosition(leftX, h * 0.635);
        const guideScale = Math.min(1, w * 0.5 / 420, h / 480);
        this.guideBox.setScale(guideScale).setPosition(leftX, Math.min(h - 42, h * 0.85));
        const leftUiRightEdge = leftX + Math.max(215 * titleScale, 130 * btnScale);
        const artX = Math.max(w * 0.75, leftUiRightEdge + (w - leftUiRightEdge) * 0.52);
        const availH = h * 0.96;
        const maxScaleByLeftClearance = Math.max(0.25, (artX - leftUiRightEdge - 8) / 275);
        const artScale = Math.min(availH / this.ayameArt.height, maxScaleByLeftClearance);
        this.ayameArt.setScale(artScale).setOrigin(0.5, 1).setPosition(artX, h);
      }
    }
    beginGame() {
      if (this.starting) return;
      this.starting = true;
      sfx.unlock();
      sfx.playUiTap();
      this.scene.start("GameScene");
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      const { width, height } = this.scale;
      this.bgSky.tilePositionX += 14 * dt;
      this.bgMachiya.tilePositionX += 48 * dt;
      this.groundStrip.tilePositionX += 110 * dt;
      for (const p of this.petals) {
        p.swayPhase += dt * 2.2;
        p.sprite.x += (p.vx + Math.sin(p.swayPhase) * 18) * dt;
        p.sprite.y += p.vy * dt;
        p.sprite.rotation += p.rotSpeed * dt;
        if (p.sprite.x < -30 || p.sprite.y > height + 30) {
          p.sprite.x = import_phaser4.default.Math.Between(Math.floor(width * 0.15), width + 40);
          p.sprite.y = import_phaser4.default.Math.Between(-40, -10);
        }
      }
    }
  };

  // src/main.ts
  function enableTileSpriteHardwareRepeat(game) {
    const nodes = game.renderer?.renderNodes;
    const submitter = nodes?.getNode?.("SubmitterTileSprite");
    const texturer = nodes?.getNode?.("TexturerTileSprite");
    if (!submitter || !texturer || texturer._hwRepeatPatched) return;
    texturer._hwRepeatPatched = true;
    const origRun = texturer.run;
    texturer.run = function(ctx, go, el) {
      origRun.call(this, ctx, go, el);
      const f = this.frame;
      const glTex = f?.source?.glTexture;
      const hwRepeat = !go.isCropped && glTex?.wrapS === import_phaser5.default.Textures.WrapMode.REPEAT && glTex?.wrapT === import_phaser5.default.Textures.WrapMode.REPEAT && f.u0 === 0 && f.v0 === 1 && f.u1 === 1 && f.v1 === 0;
      submitter._renderOptions.wrapFrame = !hwRepeat;
      if (hwRepeat) {
        const q = this.uvMatrix.quad;
        q[1] = 1 - q[1];
        q[3] = 1 - q[3];
        q[5] = 1 - q[5];
        q[7] = 1 - q[7];
      }
    };
  }
  var config = {
    type: import_phaser5.default.AUTO,
    parent: "game-container",
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#1e122b",
    scale: {
      mode: import_phaser5.default.Scale.RESIZE,
      autoCenter: import_phaser5.default.Scale.NO_CENTER
    },
    render: {
      antialias: true,
      mipmapFilter: "LINEAR_MIPMAP_LINEAR",
      roundPixels: false
    },
    callbacks: {
      postBoot: (game) => {
        enableTileSpriteHardwareRepeat(game);
        if (game.canvas) {
          game.canvas.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
          });
        }
      }
    },
    scene: [BootScene, TitleScene, GameScene, ResultScene]
  };
  var phaserGame = new import_phaser5.default.Game(config);
  window.game = {
    state: {
      screen: "title",
      score: 0,
      bestScore: getBestScore(),
      combo: 0,
      maxCombo: 0,
      gauge: 0,
      ougiActive: false,
      ougiRemaining: 0,
      elapsed: 0,
      area: "cobble",
      lives: 1,
      player: { x: 0, y: 0, state: "run" }
    },
    sim(seconds) {
      const active = phaserGame.scene.getScene("GameScene");
      if (!active || !active.scene.isActive()) return;
      const step = 1 / 60;
      let remaining = Math.max(0, seconds);
      while (remaining > 1e-4) {
        const dt = Math.min(step, remaining);
        active.stepSimulation(dt);
        remaining -= dt;
      }
    },
    pause() {
      const active = phaserGame.scene.getScene("GameScene");
      if (active?.scene.isActive()) active.scene.pause();
    },
    resume() {
      const active = phaserGame.scene.getScene("GameScene");
      if (active?.scene.isPaused()) active.scene.resume();
    }
  };
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vdG1wL3BmLWJ1aWxkLXBoYXNlci1zaGltLUp1M0o1Ty9waGFzZXItZ2xvYmFsLXNoaW0uY2pzIiwgIi4uL3NyYy9tYWluLnRzIiwgIi4uL3NyYy9zY2VuZXMvQm9vdFNjZW5lLnRzIiwgIi4uL3NyYy9hbmltSGVscGVyLnRzIiwgIi4uLy4uL29wdC9waWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0udHMiLCAiLi4vc3JjL3N0b3JhZ2UudHMiLCAiLi4vc3JjL3NjZW5lcy9HYW1lU2NlbmUudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpby50cyIsICIuLi9zcmMvYXVkaW8udHMiLCAiLi4vc3JjL2xldmVsRGF0YS50cyIsICIuLi9zcmMvc2NlbmVzL1Jlc3VsdFNjZW5lLnRzIiwgIi4uL3NyYy9zY2VuZXMvVGl0bGVTY2VuZS50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsibW9kdWxlLmV4cG9ydHMgPSBnbG9iYWxUaGlzLlBoYXNlcjtcbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBCb290U2NlbmUgfSBmcm9tICcuL3NjZW5lcy9Cb290U2NlbmUnO1xuaW1wb3J0IHsgR2FtZVNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvR2FtZVNjZW5lJztcbmltcG9ydCB7IFJlc3VsdFNjZW5lIH0gZnJvbSAnLi9zY2VuZXMvUmVzdWx0U2NlbmUnO1xuaW1wb3J0IHsgVGl0bGVTY2VuZSB9IGZyb20gJy4vc2NlbmVzL1RpdGxlU2NlbmUnO1xuaW1wb3J0IHsgZ2V0QmVzdFNjb3JlIH0gZnJvbSAnLi9zdG9yYWdlJztcblxuLyoqXG4gKiBQaGFzZXIgNCBUaWxlU3ByaXRlIGhhcmR3YXJlLXJlcGVhdCBVViBwYXRjaCBzbyB0cmlsaW5lYXIgbWlwbWFwcGluZ1xuICogcHJvZHVjZXMgemVybyAxLTJweCBzZWFtcyBhY3Jvc3Mgc2Nyb2xsaW5nIHRpbGUgYm9yZGVycy5cbiAqL1xuZnVuY3Rpb24gZW5hYmxlVGlsZVNwcml0ZUhhcmR3YXJlUmVwZWF0KGdhbWU6IFBoYXNlci5HYW1lKTogdm9pZCB7XG4gIGNvbnN0IG5vZGVzID0gKGdhbWUucmVuZGVyZXIgYXMgYW55KT8ucmVuZGVyTm9kZXM7XG4gIGNvbnN0IHN1Ym1pdHRlciA9IG5vZGVzPy5nZXROb2RlPy4oJ1N1Ym1pdHRlclRpbGVTcHJpdGUnKTtcbiAgY29uc3QgdGV4dHVyZXIgPSBub2Rlcz8uZ2V0Tm9kZT8uKCdUZXh0dXJlclRpbGVTcHJpdGUnKTtcbiAgaWYgKCFzdWJtaXR0ZXIgfHwgIXRleHR1cmVyIHx8IHRleHR1cmVyLl9od1JlcGVhdFBhdGNoZWQpIHJldHVybjtcbiAgdGV4dHVyZXIuX2h3UmVwZWF0UGF0Y2hlZCA9IHRydWU7XG4gIGNvbnN0IG9yaWdSdW4gPSB0ZXh0dXJlci5ydW47XG4gIHRleHR1cmVyLnJ1biA9IGZ1bmN0aW9uICh0aGlzOiBhbnksIGN0eDogYW55LCBnbzogYW55LCBlbDogYW55KSB7XG4gICAgb3JpZ1J1bi5jYWxsKHRoaXMsIGN0eCwgZ28sIGVsKTtcbiAgICBjb25zdCBmID0gdGhpcy5mcmFtZTtcbiAgICBjb25zdCBnbFRleCA9IGY/LnNvdXJjZT8uZ2xUZXh0dXJlO1xuICAgIGNvbnN0IGh3UmVwZWF0ID1cbiAgICAgICFnby5pc0Nyb3BwZWQgJiZcbiAgICAgIGdsVGV4Py53cmFwUyA9PT0gUGhhc2VyLlRleHR1cmVzLldyYXBNb2RlLlJFUEVBVCAmJlxuICAgICAgZ2xUZXg/LndyYXBUID09PSBQaGFzZXIuVGV4dHVyZXMuV3JhcE1vZGUuUkVQRUFUICYmXG4gICAgICBmLnUwID09PSAwICYmXG4gICAgICBmLnYwID09PSAxICYmXG4gICAgICBmLnUxID09PSAxICYmXG4gICAgICBmLnYxID09PSAwO1xuICAgIHN1Ym1pdHRlci5fcmVuZGVyT3B0aW9ucy53cmFwRnJhbWUgPSAhaHdSZXBlYXQ7XG4gICAgaWYgKGh3UmVwZWF0KSB7XG4gICAgICBjb25zdCBxID0gdGhpcy51dk1hdHJpeC5xdWFkO1xuICAgICAgcVsxXSA9IDEgLSBxWzFdO1xuICAgICAgcVszXSA9IDEgLSBxWzNdO1xuICAgICAgcVs1XSA9IDEgLSBxWzVdO1xuICAgICAgcVs3XSA9IDEgLSBxWzddO1xuICAgIH1cbiAgfTtcbn1cblxuY29uc3QgY29uZmlnOiBQaGFzZXIuVHlwZXMuQ29yZS5HYW1lQ29uZmlnID0ge1xuICB0eXBlOiBQaGFzZXIuQVVUTyxcbiAgcGFyZW50OiAnZ2FtZS1jb250YWluZXInLFxuICB3aWR0aDogd2luZG93LmlubmVyV2lkdGgsXG4gIGhlaWdodDogd2luZG93LmlubmVySGVpZ2h0LFxuICBiYWNrZ3JvdW5kQ29sb3I6ICcjMWUxMjJiJyxcbiAgc2NhbGU6IHtcbiAgICBtb2RlOiBQaGFzZXIuU2NhbGUuUkVTSVpFLFxuICAgIGF1dG9DZW50ZXI6IFBoYXNlci5TY2FsZS5OT19DRU5URVIsXG4gIH0sXG4gIHJlbmRlcjoge1xuICAgIGFudGlhbGlhczogdHJ1ZSxcbiAgICBtaXBtYXBGaWx0ZXI6ICdMSU5FQVJfTUlQTUFQX0xJTkVBUicsXG4gICAgcm91bmRQaXhlbHM6IGZhbHNlLFxuICB9LFxuICBjYWxsYmFja3M6IHtcbiAgICBwb3N0Qm9vdDogKGdhbWU6IFBoYXNlci5HYW1lKSA9PiB7XG4gICAgICBlbmFibGVUaWxlU3ByaXRlSGFyZHdhcmVSZXBlYXQoZ2FtZSk7XG4gICAgICBpZiAoZ2FtZS5jYW52YXMpIHtcbiAgICAgICAgZ2FtZS5jYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9LFxuICB9LFxuICBzY2VuZTogW0Jvb3RTY2VuZSwgVGl0bGVTY2VuZSwgR2FtZVNjZW5lLCBSZXN1bHRTY2VuZV0sXG59O1xuXG5jb25zdCBwaGFzZXJHYW1lID0gbmV3IFBoYXNlci5HYW1lKGNvbmZpZyk7XG5cbndpbmRvdy5nYW1lID0ge1xuICBzdGF0ZToge1xuICAgIHNjcmVlbjogJ3RpdGxlJyxcbiAgICBzY29yZTogMCxcbiAgICBiZXN0U2NvcmU6IGdldEJlc3RTY29yZSgpLFxuICAgIGNvbWJvOiAwLFxuICAgIG1heENvbWJvOiAwLFxuICAgIGdhdWdlOiAwLFxuICAgIG91Z2lBY3RpdmU6IGZhbHNlLFxuICAgIG91Z2lSZW1haW5pbmc6IDAsXG4gICAgZWxhcHNlZDogMCxcbiAgICBhcmVhOiAnY29iYmxlJyxcbiAgICBsaXZlczogMSxcbiAgICBwbGF5ZXI6IHsgeDogMCwgeTogMCwgc3RhdGU6ICdydW4nIH0sXG4gIH0sXG4gIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBhY3RpdmUgPSBwaGFzZXJHYW1lLnNjZW5lLmdldFNjZW5lKCdHYW1lU2NlbmUnKSBhcyBHYW1lU2NlbmUgfCB1bmRlZmluZWQ7XG4gICAgaWYgKCFhY3RpdmUgfHwgIWFjdGl2ZS5zY2VuZS5pc0FjdGl2ZSgpKSByZXR1cm47XG4gICAgY29uc3Qgc3RlcCA9IDEgLyA2MDtcbiAgICBsZXQgcmVtYWluaW5nID0gTWF0aC5tYXgoMCwgc2Vjb25kcyk7XG4gICAgd2hpbGUgKHJlbWFpbmluZyA+IDAuMDAwMSkge1xuICAgICAgY29uc3QgZHQgPSBNYXRoLm1pbihzdGVwLCByZW1haW5pbmcpO1xuICAgICAgYWN0aXZlLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgICAgIHJlbWFpbmluZyAtPSBkdDtcbiAgICB9XG4gIH0sXG4gIHBhdXNlKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHBoYXNlckdhbWUuc2NlbmUuZ2V0U2NlbmUoJ0dhbWVTY2VuZScpIGFzIEdhbWVTY2VuZSB8IHVuZGVmaW5lZDtcbiAgICBpZiAoYWN0aXZlPy5zY2VuZS5pc0FjdGl2ZSgpKSBhY3RpdmUuc2NlbmUucGF1c2UoKTtcbiAgfSxcbiAgcmVzdW1lKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHBoYXNlckdhbWUuc2NlbmUuZ2V0U2NlbmUoJ0dhbWVTY2VuZScpIGFzIEdhbWVTY2VuZSB8IHVuZGVmaW5lZDtcbiAgICBpZiAoYWN0aXZlPy5zY2VuZS5pc1BhdXNlZCgpKSBhY3RpdmUuc2NlbmUucmVzdW1lKCk7XG4gIH0sXG59O1xuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IEFOSU1fS0VZUyB9IGZyb20gJy4uL2FuaW1IZWxwZXInO1xuaW1wb3J0IHsgaHlkcmF0ZUJlc3RTY29yZUluQmFja2dyb3VuZCB9IGZyb20gJy4uL3N0b3JhZ2UnO1xuXG5leHBvcnQgY2xhc3MgQm9vdFNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ0Jvb3RTY2VuZScpO1xuICB9XG5cbiAgcHJlbG9hZCgpOiB2b2lkIHtcbiAgICAvLyBLaWNrIG9mZiBzdG9yYWdlIGh5ZHJhdGlvbiBpbW1lZGlhdGVseSBpbiBiYWNrZ3JvdW5kIChuZXZlciBibG9ja3Mgc3RhcnR1cClcbiAgICBoeWRyYXRlQmVzdFNjb3JlSW5CYWNrZ3JvdW5kKCk7XG5cbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQgfSA9IHRoaXMuc2NhbGU7XG4gICAgY29uc3QgY3ggPSB3aWR0aCAvIDI7XG4gICAgY29uc3QgY3kgPSBoZWlnaHQgLyAyO1xuXG4gICAgLy8gTWluaW1hbCBlbGVnYW50IEphcGFuZXNlIGxvYWRpbmcgc2NyZWVuXG4gICAgdGhpcy5jYW1lcmFzLm1haW4uc2V0QmFja2dyb3VuZENvbG9yKCcjMWUxMjJiJyk7XG5cbiAgICBjb25zdCB0aXRsZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dChjeCwgY3kgLSA0MiwgJ1x1NUY2OVx1NjExQlx1MzA2RVx1ODU5OVx1NTIwMFx1N0Q3NVx1NURGQicsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjhweCcsXG4gICAgICAgIGNvbG9yOiAnI2Y5ZTZiMycsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IGJhclcgPSBNYXRoLm1pbigyODAsIHdpZHRoICogMC43KTtcbiAgICBjb25zdCBiYXJIID0gMTA7XG4gICAgY29uc3QgYmFyQmcgPSB0aGlzLmFkZC5yZWN0YW5nbGUoY3gsIGN5ICsgMTAsIGJhclcsIGJhckgsIDB4M2IyMzRkKS5zZXRTdHJva2VTdHlsZSgxLCAweGQ4YTg0ZSk7XG4gICAgY29uc3QgYmFyRmlsbCA9IHRoaXMuYWRkLnJlY3RhbmdsZShjeCAtIGJhclcgLyAyLCBjeSArIDEwLCA0LCBiYXJIIC0gMiwgMHhmNmE5YzYpLnNldE9yaWdpbigwLCAwLjUpO1xuXG4gICAgdGhpcy5sb2FkLm9uKCdwcm9ncmVzcycsICh2YWx1ZTogbnVtYmVyKSA9PiB7XG4gICAgICBiYXJGaWxsLndpZHRoID0gTWF0aC5tYXgoNCwgKGJhclcgLSAyKSAqIHZhbHVlKTtcbiAgICB9KTtcblxuICAgIHRoaXMubG9hZC5vbignY29tcGxldGUnLCAoKSA9PiB7XG4gICAgICB0aXRsZS5kZXN0cm95KCk7XG4gICAgICBiYXJCZy5kZXN0cm95KCk7XG4gICAgICBiYXJGaWxsLmRlc3Ryb3koKTtcbiAgICB9KTtcblxuICAgIC8vIEJhY2tncm91bmRzXG4gICAgdGhpcy5sb2FkLmltYWdlKCdiZ19za3knLCAnYXNzZXRzL2JhY2tncm91bmRzL3NreV9jYXN0bGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdiZ19tYWNoaXlhJywgJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9taWRfbWFjaGl5YS5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2dyb3VuZF9jb2JibGUnLCAnYXNzZXRzL2JhY2tncm91bmRzL2dyb3VuZF9jb2JibGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdncm91bmRfcm9vZicsICdhc3NldHMvYmFja2dyb3VuZHMvZ3JvdW5kX3Jvb2YucG5nJyk7XG5cbiAgICAvLyBGdWxsLWJvZHkgLyBDdXQtaW4gSWxsdXN0cmF0aW9uc1xuICAgIHRoaXMubG9hZC5pbWFnZSgnYXJ0X3RpdGxlJywgJ2Fzc2V0cy9hcnQvYXlhbWVfdGl0bGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdhcnRfY3V0aW4nLCAnYXNzZXRzL2FydC9heWFtZV9jdXRpbi5wbmcnKTtcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2FydF9uZXdyZWNvcmQnLCAnYXNzZXRzL2FydC9heWFtZV9uZXdyZWNvcmQucG5nJyk7XG5cbiAgICAvLyBGYWxsYmFjayBpZGxlIHNwcml0ZXMgJiBPYnN0YWNsZXNcbiAgICB0aGlzLmxvYWQuaW1hZ2UoJ2F5YW1lX2lkbGUnLCAnYXNzZXRzL2F5YW1lX2lkbGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdtYW5la2lfaWRsZScsICdhc3NldHMvbWFuZWtpX2lkbGUucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdvYnNfYmFtYm9vX2ZlbmNlJywgJ2Fzc2V0cy9zcHJpdGVzL29ic19iYW1ib29fZmVuY2UucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdvYnNfY2FyZ28nLCAnYXNzZXRzL3Nwcml0ZXMvb2JzX2NhcmdvLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnb2JzX3dhbGwnLCAnYXNzZXRzL3Nwcml0ZXMvb2JzX3dhbGwucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdvYnNfdGFsbF9iYW1ib28nLCAnYXNzZXRzL3Nwcml0ZXMvb2JzX3RhbGxfYmFtYm9vLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnb2JzX3Jvb2ZfdGlsZScsICdhc3NldHMvc3ByaXRlcy9vYnNfcm9vZl90aWxlLnBuZycpO1xuICAgIHRoaXMubG9hZC5pbWFnZSgnb2JzX2NhcnQnLCAnYXNzZXRzL3Nwcml0ZXMvb2JzX2NhcnQucG5nJyk7XG4gICAgdGhpcy5sb2FkLmltYWdlKCdjYXN0bGVfZ2F0ZScsICdhc3NldHMvc3ByaXRlcy9jYXN0bGVfZ2F0ZS5wbmcnKTtcblxuICAgIC8vIEFuaW1hdGlvbiBQYWNrcyAoZWFjaCBnZW5lcmF0ZWQgaW4gYXNzZXRzLzxhbmltPi9wYWNrLmpzb24pXG4gICAgZm9yIChjb25zdCBrZXkgb2YgQU5JTV9LRVlTKSB7XG4gICAgICB0aGlzLmxvYWQucGFjayhgJHtrZXl9X3BhY2tgLCBgYXNzZXRzLyR7a2V5fS9wYWNrLmpzb25gKTtcbiAgICB9XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgLy8gR2VuZXJhdGUgY3Jpc3AgcmV1c2FibGUgc2FrdXJhIHBldGFsICYgc3BhcmsgdGV4dHVyZXMgb25jZVxuICAgIGlmICghdGhpcy50ZXh0dXJlcy5leGlzdHMoJ3Nha3VyYV9wZXRhbCcpKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZiN2Q1LCAxKTtcbiAgICAgIGcuZmlsbEVsbGlwc2UoMTAsIDEwLCAxOCwgMTApO1xuICAgICAgZy5maWxsU3R5bGUoMHhmZmU2ZjAsIDAuOSk7XG4gICAgICBnLmZpbGxFbGxpcHNlKDEyLCA5LCA4LCA1KTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdzYWt1cmFfcGV0YWwnLCAyMCwgMjApO1xuICAgICAgZy5kZXN0cm95KCk7XG4gICAgfVxuXG4gICAgaWYgKCF0aGlzLnRleHR1cmVzLmV4aXN0cygnZ29sZF9zcGFyaycpKSB7XG4gICAgICBjb25zdCBnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZmNGMyLCAxKTtcbiAgICAgIGcuZmlsbENpcmNsZSg4LCA4LCA3KTtcbiAgICAgIGcuZmlsbFN0eWxlKDB4ZmZjOTRkLCAwLjg1KTtcbiAgICAgIGcuZmlsbENpcmNsZSg4LCA4LCA0KTtcbiAgICAgIGcuZ2VuZXJhdGVUZXh0dXJlKCdnb2xkX3NwYXJrJywgMTYsIDE2KTtcbiAgICAgIGcuZGVzdHJveSgpO1xuICAgIH1cblxuICAgIHRoaXMuc2NlbmUuc3RhcnQoJ1RpdGxlU2NlbmUnKTtcbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB0eXBlIHsgQW5pbU1ldGEgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IEFOSU1fS0VZUyA9IFtcbiAgJ2F5YW1lX3J1bicsXG4gICdheWFtZV9zbGFzaCcsXG4gICdheWFtZV92YXVsdCcsXG4gICdheWFtZV9zbGlkZScsXG4gICdheWFtZV9zcGluJyxcbiAgJ2F5YW1lX3RyaXAnLFxuICAnbWFuZWtpX2NoYXNlJyxcbl0gYXMgY29uc3Q7XG5cbmV4cG9ydCB0eXBlIEFuaW1LZXkgPSAodHlwZW9mIEFOSU1fS0VZUylbbnVtYmVyXTtcblxuY29uc3QgRkFMTEJBQ0tfTUVUQTogQW5pbU1ldGEgPSB7XG4gIG9yaWdpbjogWzAuNSwgMC45NF0sXG4gIHRleHR1cmVTaXplOiBbMjU2LCAyNTZdLFxuICBjeWNsZVNlY29uZHM6IDAuNTUsXG4gIHN0cmlkZUhlaWdodHM6IDEuOCxcbn07XG5cbi8qKlxuICogUmVhZHMgYW5pbWF0aW9uIG1ldGFkYXRhIGVtaXR0ZWQgYnkgYWRkX2FuaW1hdGlvbiAoYGFzc2V0cy88YW5pbT4vYW5pbWF0aW9uLmpzb25gKSxcbiAqIGNhY2hlZCBieSBQaGFzZXIgdW5kZXIgYDxhbmltPl9fYW5pbXNgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZ2V0QW5pbU1ldGEoc2NlbmU6IFBoYXNlci5TY2VuZSwga2V5OiBBbmltS2V5KTogQW5pbU1ldGEge1xuICBjb25zdCByYXcgPSBzY2VuZS5jYWNoZS5qc29uLmdldChgJHtrZXl9X19hbmltc2ApIGFzIFJlY29yZDxzdHJpbmcsIGFueT4gfCB1bmRlZmluZWQ7XG4gIGlmICghcmF3KSByZXR1cm4gRkFMTEJBQ0tfTUVUQTtcblxuICBjb25zdCBvcmlnaW46IFtudW1iZXIsIG51bWJlcl0gPVxuICAgIEFycmF5LmlzQXJyYXkocmF3Lm9yaWdpbikgJiYgcmF3Lm9yaWdpbi5sZW5ndGggPj0gMlxuICAgICAgPyBbTnVtYmVyKHJhdy5vcmlnaW5bMF0pIHx8IDAuNSwgTnVtYmVyKHJhdy5vcmlnaW5bMV0pIHx8IDAuOTVdXG4gICAgICA6IFswLjUsIDAuOTVdO1xuXG4gIGNvbnN0IHRleHR1cmVTaXplOiBbbnVtYmVyLCBudW1iZXJdID1cbiAgICBBcnJheS5pc0FycmF5KHJhdy50ZXh0dXJlU2l6ZSkgJiYgcmF3LnRleHR1cmVTaXplLmxlbmd0aCA+PSAyXG4gICAgICA/IFtOdW1iZXIocmF3LnRleHR1cmVTaXplWzBdKSB8fCAyNTYsIE51bWJlcihyYXcudGV4dHVyZVNpemVbMV0pIHx8IDI1Nl1cbiAgICAgIDogWzI1NiwgMjU2XTtcblxuICBjb25zdCBmaXJzdEFuaW0gPSBBcnJheS5pc0FycmF5KHJhdy5hbmltcykgPyByYXcuYW5pbXNbMF0gOiB1bmRlZmluZWQ7XG5cbiAgcmV0dXJuIHtcbiAgICBvcmlnaW4sXG4gICAgdGV4dHVyZVNpemUsXG4gICAgY29udGVudEJveDogQXJyYXkuaXNBcnJheShyYXcuY29udGVudEJveCkgPyAocmF3LmNvbnRlbnRCb3ggYXMgW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0pIDogdW5kZWZpbmVkLFxuICAgIGN5Y2xlU2Vjb25kczogTnVtYmVyLmlzRmluaXRlKHJhdy5jeWNsZVNlY29uZHMpID8gTnVtYmVyKHJhdy5jeWNsZVNlY29uZHMpIDogdW5kZWZpbmVkLFxuICAgIHN0cmlkZUhlaWdodHM6IE51bWJlci5pc0Zpbml0ZShyYXcuc3RyaWRlSGVpZ2h0cykgPyBOdW1iZXIocmF3LnN0cmlkZUhlaWdodHMpIDogdW5kZWZpbmVkLFxuICAgIGZyYW1lUmF0ZTogTnVtYmVyLmlzRmluaXRlKGZpcnN0QW5pbT8uZnJhbWVSYXRlKSA/IE51bWJlcihmaXJzdEFuaW0uZnJhbWVSYXRlKSA6IHVuZGVmaW5lZCxcbiAgICBmcmFtZUNvdW50OiBBcnJheS5pc0FycmF5KGZpcnN0QW5pbT8uZnJhbWVzKSA/IGZpcnN0QW5pbS5mcmFtZXMubGVuZ3RoIDogdW5kZWZpbmVkLFxuICB9O1xufVxuXG4vKipcbiAqIFNhZmVseSBwbGF5cyBhbiBhbmltYXRpb24gb24gYSBzcHJpdGUgYW5kIGFsaWducyBpdHMgb3JpZ2luIGZyb20gYW5pbWF0aW9uLmpzb24uXG4gKiBLZWVwcyB1bmlmb3JtIHNjYWxlIGludGFjdCBzbyBjaGFyYWN0ZXJzIG5ldmVyIHBvcCBvciBzaGlmdCBhY3Jvc3MgY2xpcHMuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBwbGF5QWxpZ25lZEFuaW0oXG4gIHNjZW5lOiBQaGFzZXIuU2NlbmUsXG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLlNwcml0ZSxcbiAga2V5OiBBbmltS2V5LFxuICBpZ25vcmVJZlBsYXlpbmcgPSB0cnVlLFxuICB0aW1lU2NhbGUgPSAxLFxuKTogdm9pZCB7XG4gIGlmICghc2NlbmUuYW5pbXMuZXhpc3RzKGtleSkpIHJldHVybjtcbiAgY29uc3QgbWV0YSA9IGdldEFuaW1NZXRhKHNjZW5lLCBrZXkpO1xuICBzcHJpdGUuc2V0T3JpZ2luKG1ldGEub3JpZ2luWzBdLCBtZXRhLm9yaWdpblsxXSk7XG4gIHNwcml0ZS5hbmltcy50aW1lU2NhbGUgPSB0aW1lU2NhbGU7XG4gIHNwcml0ZS5wbGF5KGtleSwgaWdub3JlSWZQbGF5aW5nKTtcbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG5jb25zdCBCRVNUX1NDT1JFX0tFWSA9ICdheWFtZV9uYWdpbmF0YV9iZXN0X3Njb3JlJztcblxubGV0IGNhY2hlZEJlc3RTY29yZSA9IDA7XG5sZXQgaHlkcmF0aW9uU3RhcnRlZCA9IGZhbHNlO1xuY29uc3QgbGlzdGVuZXJzID0gbmV3IFNldDwoYmVzdDogbnVtYmVyKSA9PiB2b2lkPigpO1xuXG4vKipcbiAqIFN0YXJ0cyBub24tYmxvY2tpbmcgYmFja2dyb3VuZCBoeWRyYXRpb24gb2YgdGhlIHBlcnNvbmFsIGJlc3Qgc2NvcmUuXG4gKiBOZXZlciBibG9ja3MgZ2FtZSBzdGFydHVwIVxuICovXG5leHBvcnQgZnVuY3Rpb24gaHlkcmF0ZUJlc3RTY29yZUluQmFja2dyb3VuZCgpOiB2b2lkIHtcbiAgaWYgKGh5ZHJhdGlvblN0YXJ0ZWQpIHJldHVybjtcbiAgaHlkcmF0aW9uU3RhcnRlZCA9IHRydWU7XG5cbiAgbG9hZFN0YXRlPG51bWJlcj4oQkVTVF9TQ09SRV9LRVksIDApXG4gICAgLnRoZW4oKHZhbCkgPT4ge1xuICAgICAgY29uc3QgY2xlYW4gPSBOdW1iZXIuaXNGaW5pdGUodmFsKSAmJiB2YWwgPiAwID8gTWF0aC5mbG9vcih2YWwpIDogMDtcbiAgICAgIGlmIChjbGVhbiA+IGNhY2hlZEJlc3RTY29yZSkge1xuICAgICAgICBjYWNoZWRCZXN0U2NvcmUgPSBjbGVhbjtcbiAgICAgICAgbGlzdGVuZXJzLmZvckVhY2goKGNiKSA9PiBjYihjYWNoZWRCZXN0U2NvcmUpKTtcbiAgICAgIH1cbiAgICB9KVxuICAgIC5jYXRjaCgoKSA9PiB7XG4gICAgICAvLyBJZ25vcmUgc3RvcmFnZSBlcnJvcnMgZ3JhY2VmdWxseVxuICAgIH0pO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZ2V0QmVzdFNjb3JlKCk6IG51bWJlciB7XG4gIHJldHVybiBjYWNoZWRCZXN0U2NvcmU7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBvbkJlc3RTY29yZUNoYW5nZShjYjogKGJlc3Q6IG51bWJlcikgPT4gdm9pZCk6ICgpID0+IHZvaWQge1xuICBsaXN0ZW5lcnMuYWRkKGNiKTtcbiAgcmV0dXJuICgpID0+IGxpc3RlbmVycy5kZWxldGUoY2IpO1xufVxuXG4vKipcbiAqIFVwZGF0ZXMgY2FjaGVkIGJlc3Qgc2NvcmUgaW1tZWRpYXRlbHkgYW5kIHBlcnNpc3RzIGFzeW5jaHJvbm91c2x5IHdpdGhvdXQgYmxvY2tpbmcuXG4gKiBSZXR1cm5zIHRydWUgaWYgdGhpcyBzY29yZSBpcyBhIG5ldyBwZXJzb25hbCByZWNvcmQgKD4gcHJldmlvdXMgYmVzdCBhbmQgPiAwKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlY29yZFJ1blNjb3JlKHNjb3JlOiBudW1iZXIpOiB7IGlzTmV3UmVjb3JkOiBib29sZWFuOyBiZXN0U2NvcmU6IG51bWJlciB9IHtcbiAgY29uc3QgY2xlYW5TY29yZSA9IE1hdGgubWF4KDAsIE1hdGguZmxvb3Ioc2NvcmUpKTtcbiAgY29uc3QgaXNOZXdSZWNvcmQgPSBjbGVhblNjb3JlID4gMCAmJiBjbGVhblNjb3JlID4gY2FjaGVkQmVzdFNjb3JlO1xuICBpZiAoaXNOZXdSZWNvcmQpIHtcbiAgICBjYWNoZWRCZXN0U2NvcmUgPSBjbGVhblNjb3JlO1xuICAgIGxpc3RlbmVycy5mb3JFYWNoKChjYikgPT4gY2IoY2FjaGVkQmVzdFNjb3JlKSk7XG4gICAgc2F2ZVN0YXRlKEJFU1RfU0NPUkVfS0VZLCBjYWNoZWRCZXN0U2NvcmUpLmNhdGNoKCgpID0+IHt9KTtcbiAgfVxuICByZXR1cm4geyBpc05ld1JlY29yZCwgYmVzdFNjb3JlOiBjYWNoZWRCZXN0U2NvcmUgfTtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBnZXRBbmltTWV0YSwgcGxheUFsaWduZWRBbmltLCB0eXBlIEFuaW1LZXkgfSBmcm9tICcuLi9hbmltSGVscGVyJztcbmltcG9ydCB7IHNmeCB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7XG4gIEFSRUFfMV9FTkQsXG4gIEFSRUFfMl9FTkQsXG4gIGJ1aWxkQ291cnNlVGltZWxpbmUsXG4gIGdldEFyZWFBdFRpbWUsXG4gIGdldEFyZWFMYWJlbCxcbiAgVE9UQUxfUlVOX1NFQ09ORFMsXG59IGZyb20gJy4uL2xldmVsRGF0YSc7XG5pbXBvcnQgeyBnZXRCZXN0U2NvcmUsIHJlY29yZFJ1blNjb3JlIH0gZnJvbSAnLi4vc3RvcmFnZSc7XG5pbXBvcnQgdHlwZSB7IEFyZWFJZCwgR2FtZVNjcmVlbiwgUnVuUmVzdWx0LCBTY2hlZHVsZWRPYnN0YWNsZSB9IGZyb20gJy4uL3R5cGVzJztcblxudHlwZSBQbGF5ZXJBY3Rpb25TdGF0ZSA9ICdydW4nIHwgJ3NsYXNoJyB8ICd2YXVsdCcgfCAnc2xpZGUnIHwgJ2Fpcl9zcGluJyB8ICdkZWZsZWN0JyB8ICd0cmlwJyB8ICdnb2FsJztcblxuaW50ZXJmYWNlIEFjdGl2ZU9ic3RhY2xlIHtcbiAgZGF0YTogU2NoZWR1bGVkT2JzdGFjbGU7XG4gIHdvcmxkWDogbnVtYmVyO1xuICByZXNvbHZlZDogYm9vbGVhbjtcbiAgaGl0OiBib29sZWFuO1xuICBzcHJpdGU/OiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIGN1ZUNvbnRhaW5lcj86IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIGdhcEdyYXBoaWM/OiBQaGFzZXIuR2FtZU9iamVjdHMuR3JhcGhpY3M7XG4gIHN1YlRpbGVzPzogQXJyYXk8e1xuICAgIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICAgIG9mZnNldFg6IG51bWJlcjtcbiAgICBkZWZsZWN0ZWQ6IGJvb2xlYW47XG4gICAgdng6IG51bWJlcjtcbiAgICB2eTogbnVtYmVyO1xuICAgIHJvdDogbnVtYmVyO1xuICB9PjtcbiAgYWlyQ3VlU2hvd24/OiBib29sZWFuO1xuICBzaGF0dGVyaW5nPzogYm9vbGVhbjtcbiAgc2hhdHRlckRvbmU/OiBib29sZWFuO1xufVxuXG5pbnRlcmZhY2UgRmxvYXRpbmdQZXRhbCB7XG4gIHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICByb3RTcGVlZDogbnVtYmVyO1xufVxuXG5jb25zdCBCQVNFX1NQRUVEID0gNDMwOyAvLyBWaXJ0dWFsIHdvcmxkIHB4L3NlY1xuY29uc3QgT1VHSV9TUEVFRF9NVUxUID0gMS4zMjtcbmNvbnN0IEdSQVZJVFkgPSAxNTgwO1xuY29uc3QgSlVNUF9WWSA9IC03MjQ7XG5jb25zdCBBSVJfU0xBU0hfVlkgPSAtMjU1O1xuXG5leHBvcnQgY2xhc3MgR2FtZVNjZW5lIGV4dGVuZHMgUGhhc2VyLlNjZW5lIHtcbiAgLy8gVmlzdWFsIGxheWVyc1xuICBwcml2YXRlIGJnU2t5ITogUGhhc2VyLkdhbWVPYmplY3RzLlRpbGVTcHJpdGU7XG4gIHByaXZhdGUgYmdNYWNoaXlhITogUGhhc2VyLkdhbWVPYmplY3RzLlRpbGVTcHJpdGU7XG4gIHByaXZhdGUgZ3JvdW5kQ29iYmxlITogUGhhc2VyLkdhbWVPYmplY3RzLlRpbGVTcHJpdGU7XG4gIHByaXZhdGUgZ3JvdW5kUm9vZiE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIGdhcE1hc2tHcmFwaGljcyE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcbiAgcHJpdmF0ZSB2ZnhHcmFwaGljcyE6IFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcztcblxuICAvLyBFbnRpdGllc1xuICBwcml2YXRlIHBsYXllciE6IFBoYXNlci5HYW1lT2JqZWN0cy5TcHJpdGU7XG4gIHByaXZhdGUgbWFuZWtpITogUGhhc2VyLkdhbWVPYmplY3RzLlNwcml0ZTtcbiAgcHJpdmF0ZSBjYXN0bGVHYXRlPzogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIG9ic3RhY2xlczogQWN0aXZlT2JzdGFjbGVbXSA9IFtdO1xuICBwcml2YXRlIHBldGFsczogRmxvYXRpbmdQZXRhbFtdID0gW107XG5cbiAgLy8gSFVEXG4gIHByaXZhdGUgaHVkQ29udGFpbmVyITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSB0aW1lclRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBhcmVhVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIHNjb3JlVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGNvbWJvVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuICBwcml2YXRlIGdhdWdlUGV0YWxzOiBQaGFzZXIuR2FtZU9iamVjdHMuQXJjW10gPSBbXTtcbiAgcHJpdmF0ZSBnYXVnZUxhYmVsITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgb3VnaUJhckJnITogUGhhc2VyLkdhbWVPYmplY3RzLlJlY3RhbmdsZTtcbiAgcHJpdmF0ZSBvdWdpQmFyRmlsbCE6IFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGU7XG4gIHByaXZhdGUgbXV0ZUJ0biE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgbXV0ZUxhYmVsITogUGhhc2VyLkdhbWVPYmplY3RzLlRleHQ7XG4gIHByaXZhdGUgYmFubmVyVGV4dCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UZXh0O1xuXG4gIC8vIEN1dC1pbiAmIEdvYWwgb3ZlcmxheXNcbiAgcHJpdmF0ZSBjdXRpbkdyb3VwITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSBnb2FsQnViYmxlITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcblxuICAvLyBMYXlvdXQgbWV0cmljc1xuICBwcml2YXRlIHZpZXdXID0gMTI4MDtcbiAgcHJpdmF0ZSB2aWV3SCA9IDcyMDtcbiAgcHJpdmF0ZSB3b3JsZFNjYWxlID0gMTtcbiAgcHJpdmF0ZSBwbGF5ZXJCYXNlWCA9IDI0MDtcbiAgcHJpdmF0ZSBncm91bmRZID0gNTQwO1xuXG4gIC8vIFNpbXVsYXRpb24gc3RhdGVcbiAgcHJpdmF0ZSBzY3JlZW5TdGF0ZTogR2FtZVNjcmVlbiA9ICdjb3VudGRvd24nO1xuICBwcml2YXRlIGNvdW50ZG93blRpbWVyID0gMi4xO1xuICBwcml2YXRlIGxhc3RDb3VudGRvd25CZWF0ID0gNDtcbiAgcHJpdmF0ZSBlbGFwc2VkID0gMDtcbiAgcHJpdmF0ZSBydW5EaXN0YW5jZSA9IDA7XG4gIHByaXZhdGUgY3VycmVudEFyZWE6IEFyZWFJZCA9ICdjb2JibGUnO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBjb21ibyA9IDA7XG4gIHByaXZhdGUgbWF4Q29tYm8gPSAwO1xuICBwcml2YXRlIGNsZWFyZWRDb3VudCA9IDA7XG4gIHByaXZhdGUgb3VnaUNvdW50ID0gMDtcbiAgcHJpdmF0ZSBnYXVnZSA9IDA7IC8vIDAuLjVcblxuICAvLyBQbGF5ZXIga2luZW1hdGljcyAmIGFjdGlvbiBzdGF0ZVxuICBwcml2YXRlIHBsYXllclN0YXRlOiBQbGF5ZXJBY3Rpb25TdGF0ZSA9ICdydW4nO1xuICBwcml2YXRlIHBsYXllck9mZnNldFkgPSAwOyAvLyA8PSAwIHdoZW4gYWlyYm9ybmVcbiAgcHJpdmF0ZSBwbGF5ZXJWeSA9IDA7XG4gIHByaXZhdGUgcGxheWVyT2Zmc2V0WCA9IDA7IC8vIGRpcHMgbmVnYXRpdmUgb24gdHJpcFxuICBwcml2YXRlIGFjdGlvblRpbWVyID0gMDtcbiAgcHJpdmF0ZSBpbnZ1bG5UaW1lciA9IDA7XG4gIHByaXZhdGUgYWlyU2xhc2hVc2VkID0gZmFsc2U7XG4gIHByaXZhdGUgdmF1bHRQb2xlWDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgdmF1bHRQb2xlVGltZXIgPSAwO1xuXG4gIC8vIFVsdGltYXRlIChcdTU5NjVcdTdGQTlcdTMwMEVcdTY4NUNcdTgyQjFcdTRFNzFcdTgyMUVcdTMwMEYpXG4gIHByaXZhdGUgY3V0aW5UaW1lciA9IDA7XG4gIHByaXZhdGUgb3VnaUFjdGl2ZSA9IGZhbHNlO1xuICBwcml2YXRlIG91Z2lSZW1haW5pbmcgPSAwO1xuXG4gIC8vIEdvYWwgc2VxdWVuY2VcbiAgcHJpdmF0ZSBnb2FsVGltZXIgPSAwO1xuICBwcml2YXRlIGdhdGVXb3JsZFggPSAwO1xuICBwcml2YXRlIG1hbmVraU9mZnNldFggPSAtMjIwO1xuXG4gIC8vIElucHV0ICYgZ2VzdHVyZSB0cmFja2luZ1xuICBwcml2YXRlIHBvaW50ZXJEb3duID0gZmFsc2U7XG4gIHByaXZhdGUgcG9pbnRlclN0YXJ0WCA9IDA7XG4gIHByaXZhdGUgcG9pbnRlclN0YXJ0WSA9IDA7XG4gIHByaXZhdGUgcG9pbnRlckRvd25UaW1lID0gMDtcbiAgcHJpdmF0ZSBnZXN0dXJlQ29uc3VtZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBob2xkaW5nRGVmbGVjdCA9IGZhbHNlO1xuICBwcml2YXRlIGtleUhvbGREZWZsZWN0ID0gZmFsc2U7XG4gIHByaXZhdGUgYnVmZmVyZWRBY3Rpb246ICd0YXAnIHwgJ3VwJyB8ICdkb3duJyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGJ1ZmZlcmVkVGltZXIgPSAwO1xuICBwcml2YXRlIGdhbWVwYWRQcmV2QnV0dG9uczogYm9vbGVhbltdID0gW107XG5cbiAgLy8gVmlzdWFsIEZYIHRpbWVyc1xuICBwcml2YXRlIHNsYXNoQXJjVGltZXIgPSAwO1xuICBwcml2YXRlIHNsYXNoQXJjQW5nbGUgPSAwO1xuICBwcml2YXRlIG91Z2lTdG9ybVRpY2sgPSAwO1xuICBwcml2YXRlIGhpdHN0b3BUaW1lciA9IDA7XG4gIHByaXZhdGUgaXNQYXVzZWRTaW0gPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignR2FtZVNjZW5lJyk7XG4gIH1cblxuICBpbml0KCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuU3RhdGUgPSAnY291bnRkb3duJztcbiAgICB0aGlzLmNvdW50ZG93blRpbWVyID0gMi4wNTtcbiAgICB0aGlzLmxhc3RDb3VudGRvd25CZWF0ID0gNDtcbiAgICB0aGlzLmVsYXBzZWQgPSAwO1xuICAgIHRoaXMucnVuRGlzdGFuY2UgPSAwO1xuICAgIHRoaXMuY3VycmVudEFyZWEgPSAnY29iYmxlJztcbiAgICB0aGlzLnNjb3JlID0gMDtcbiAgICB0aGlzLmNvbWJvID0gMDtcbiAgICB0aGlzLm1heENvbWJvID0gMDtcbiAgICB0aGlzLmNsZWFyZWRDb3VudCA9IDA7XG4gICAgdGhpcy5vdWdpQ291bnQgPSAwO1xuICAgIHRoaXMuZ2F1Z2UgPSAwO1xuXG4gICAgdGhpcy5wbGF5ZXJTdGF0ZSA9ICdydW4nO1xuICAgIHRoaXMucGxheWVyT2Zmc2V0WSA9IDA7XG4gICAgdGhpcy5wbGF5ZXJWeSA9IDA7XG4gICAgdGhpcy5wbGF5ZXJPZmZzZXRYID0gMDtcbiAgICB0aGlzLmFjdGlvblRpbWVyID0gMDtcbiAgICB0aGlzLmludnVsblRpbWVyID0gMDtcbiAgICB0aGlzLmFpclNsYXNoVXNlZCA9IGZhbHNlO1xuICAgIHRoaXMudmF1bHRQb2xlWCA9IG51bGw7XG4gICAgdGhpcy52YXVsdFBvbGVUaW1lciA9IDA7XG5cbiAgICB0aGlzLmN1dGluVGltZXIgPSAwO1xuICAgIHRoaXMub3VnaUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMub3VnaVJlbWFpbmluZyA9IDA7XG4gICAgdGhpcy5nb2FsVGltZXIgPSAwO1xuICAgIHRoaXMubWFuZWtpT2Zmc2V0WCA9IC0yNjA7XG5cbiAgICB0aGlzLnBvaW50ZXJEb3duID0gZmFsc2U7XG4gICAgdGhpcy5nZXN0dXJlQ29uc3VtZWQgPSBmYWxzZTtcbiAgICB0aGlzLmhvbGRpbmdEZWZsZWN0ID0gZmFsc2U7XG4gICAgdGhpcy5rZXlIb2xkRGVmbGVjdCA9IGZhbHNlO1xuICAgIHRoaXMuYnVmZmVyZWRBY3Rpb24gPSBudWxsO1xuICAgIHRoaXMuYnVmZmVyZWRUaW1lciA9IDA7XG4gICAgdGhpcy5zbGFzaEFyY1RpbWVyID0gMDtcbiAgICB0aGlzLm91Z2lTdG9ybVRpY2sgPSAwO1xuICAgIHRoaXMuaGl0c3RvcFRpbWVyID0gMDtcbiAgICB0aGlzLmlzUGF1c2VkU2ltID0gZmFsc2U7XG4gICAgdGhpcy5vYnN0YWNsZXMgPSBbXTtcbiAgICB0aGlzLnBldGFscyA9IFtdO1xuICAgIHRoaXMuY2FzdGxlR2F0ZSA9IHVuZGVmaW5lZDtcbiAgfVxuXG4gIGNyZWF0ZSgpOiB2b2lkIHtcbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQgfSA9IHRoaXMuc2NhbGU7XG4gICAgdGhpcy52aWV3VyA9IHdpZHRoO1xuICAgIHRoaXMudmlld0ggPSBoZWlnaHQ7XG5cbiAgICAvLyAxLiBNdWx0aS1sYXllciBwYXJhbGxheCBiYWNrZ3JvdW5kc1xuICAgIHRoaXMuYmdTa3kgPSB0aGlzLmFkZC50aWxlU3ByaXRlKDAsIDAsIHdpZHRoLCBoZWlnaHQsICdiZ19za3knKS5zZXRPcmlnaW4oMCwgMCkuc2V0RGVwdGgoMCk7XG4gICAgdGhpcy5iZ01hY2hpeWEgPSB0aGlzLmFkZC50aWxlU3ByaXRlKDAsIDAsIHdpZHRoLCBoZWlnaHQsICdiZ19tYWNoaXlhJykuc2V0T3JpZ2luKDAsIDApLnNldERlcHRoKDIpO1xuICAgIHRoaXMuZ3JvdW5kQ29iYmxlID0gdGhpcy5hZGQudGlsZVNwcml0ZSgwLCAwLCB3aWR0aCwgMjAwLCAnZ3JvdW5kX2NvYmJsZScpLnNldE9yaWdpbigwLCAwKS5zZXREZXB0aCg2KTtcbiAgICB0aGlzLmdyb3VuZFJvb2YgPSB0aGlzLmFkZFxuICAgICAgLnRpbGVTcHJpdGUoMCwgMCwgd2lkdGgsIDIwMCwgJ2dyb3VuZF9yb29mJylcbiAgICAgIC5zZXRPcmlnaW4oMCwgMClcbiAgICAgIC5zZXREZXB0aCg2KVxuICAgICAgLnNldFZpc2libGUoZmFsc2UpO1xuXG4gICAgdGhpcy5nYXBNYXNrR3JhcGhpY3MgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDcpO1xuICAgIHRoaXMudmZ4R3JhcGhpY3MgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldERlcHRoKDIyKTtcblxuICAgIC8vIDIuIEJ1aWxkIGFsbCBzY2hlZHVsZWQgb2JzdGFjbGVzIGFsb25nIHRoZSA2MC1zZWNvbmQgY291cnNlXG4gICAgY29uc3QgdGltZWxpbmUgPSBidWlsZENvdXJzZVRpbWVsaW5lKCk7XG4gICAgZm9yIChjb25zdCBpdGVtIG9mIHRpbWVsaW5lKSB7XG4gICAgICB0aGlzLmNyZWF0ZU9ic3RhY2xlRW50aXR5KGl0ZW0pO1xuICAgIH1cblxuICAgIC8vIENhc3RsZSBnYXRlIGF0IDYwc1xuICAgIHRoaXMuZ2F0ZVdvcmxkWCA9IFRPVEFMX1JVTl9TRUNPTkRTICogQkFTRV9TUEVFRCArIDE2MDtcbiAgICB0aGlzLmNhc3RsZUdhdGUgPSB0aGlzLmFkZC5pbWFnZSgtOTk5OSwgMCwgJ2Nhc3RsZV9nYXRlJykuc2V0T3JpZ2luKDAuNSwgMSkuc2V0RGVwdGgoMTgpO1xuXG4gICAgLy8gMy4gR2lhbnQgTWFuZWtpLU5la28gKGFwcGVhcnMgaW4gQXJlYSAzIGJlaGluZCBBeWFtZSlcbiAgICBjb25zdCBtYW5la2lLZXkgPSB0aGlzLmFuaW1zLmV4aXN0cygnbWFuZWtpX2NoYXNlJykgPyAnbWFuZWtpX2NoYXNlX19mMDAwJyA6ICdtYW5la2lfaWRsZSc7XG4gICAgdGhpcy5tYW5la2kgPSB0aGlzLmFkZC5zcHJpdGUoLTk5OTksIDAsIG1hbmVraUtleSkuc2V0RGVwdGgoMTQpLnNldFZpc2libGUoZmFsc2UpO1xuICAgIGlmICh0aGlzLmFuaW1zLmV4aXN0cygnbWFuZWtpX2NoYXNlJykpIHtcbiAgICAgIHBsYXlBbGlnbmVkQW5pbSh0aGlzLCB0aGlzLm1hbmVraSwgJ21hbmVraV9jaGFzZScsIGZhbHNlLCAxLjApO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLm1hbmVraS5zZXRPcmlnaW4oMC41LCAxKTtcbiAgICB9XG5cbiAgICAvLyA0LiBDaGliaSBBeWFtZSBwbGF5ZXIgc3ByaXRlXG4gICAgY29uc3QgYXlhbWVLZXkgPSB0aGlzLmFuaW1zLmV4aXN0cygnYXlhbWVfcnVuJykgPyAnYXlhbWVfcnVuX19mMDAwJyA6ICdheWFtZV9pZGxlJztcbiAgICB0aGlzLnBsYXllciA9IHRoaXMuYWRkLnNwcml0ZSgwLCAwLCBheWFtZUtleSkuc2V0RGVwdGgoMTYpO1xuICAgIHRoaXMucGxheVBsYXllckFuaW0oJ2F5YW1lX3J1bicsIGZhbHNlKTtcblxuICAgIC8vIDUuIEFtYmllbnQgZHJpZnRpbmcgc2FrdXJhIHBldGFsc1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTg7IGkrKykge1xuICAgICAgY29uc3QgcCA9IHRoaXMuYWRkXG4gICAgICAgIC5pbWFnZShQaGFzZXIuTWF0aC5CZXR3ZWVuKDAsIHdpZHRoKSwgUGhhc2VyLk1hdGguQmV0d2VlbigwLCBoZWlnaHQpLCAnc2FrdXJhX3BldGFsJylcbiAgICAgICAgLnNldERlcHRoKDI0KVxuICAgICAgICAuc2V0U2NhbGUoUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAuNDUsIDAuOTUpKVxuICAgICAgICAuc2V0QWxwaGEoUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAuNTUsIDAuOSkpO1xuICAgICAgdGhpcy5wZXRhbHMucHVzaCh7XG4gICAgICAgIHNwcml0ZTogcCxcbiAgICAgICAgdng6IFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigtMTYwLCAtNzApLFxuICAgICAgICB2eTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDI1LCA3MCksXG4gICAgICAgIHJvdFNwZWVkOiBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oLTMsIDMpLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gNi4gSFVELCBCYW5uZXIsIEN1dC1pbiwgR29hbCBCdWJibGVcbiAgICB0aGlzLmNyZWF0ZUh1ZCgpO1xuICAgIHRoaXMuY3JlYXRlQ3V0SW5PdmVybGF5KCk7XG4gICAgdGhpcy5jcmVhdGVHb2FsQnViYmxlKCk7XG5cbiAgICAvLyA3LiBGdWxsLXNjcmVlbiBHZXN0dXJlICsgS2V5Ym9hcmQgQ29udHJvbHNcbiAgICB0aGlzLnNldHVwSW5wdXQoKTtcblxuICAgIC8vIDguIFJlc3BvbnNpdmUgbGF5b3V0XG4gICAgdGhpcy5sYXlvdXQod2lkdGgsIGhlaWdodCk7XG4gICAgdGhpcy5zY2FsZS5vbigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUsIHRoaXMpO1xuXG4gICAgdGhpcy5ldmVudHMub25jZSgnc2h1dGRvd24nLCAoKSA9PiB7XG4gICAgICB0aGlzLnNjYWxlLm9mZigncmVzaXplJywgdGhpcy5oYW5kbGVSZXNpemUsIHRoaXMpO1xuICAgIH0pO1xuXG4gICAgLy8gRXhwb3NlIGRldGVybWluaXN0aWMgaG9va3Mgb24gd2luZG93LmdhbWVcbiAgICB0aGlzLnN5bmNXaW5kb3dHYW1lKCk7XG4gICAgaWYgKHdpbmRvdy5nYW1lKSB7XG4gICAgICB3aW5kb3cuZ2FtZS50cmlnZ2VyQWN0aW9uID0gKGFjdCkgPT4gdGhpcy5oYW5kbGVEZWJ1Z0FjdGlvbihhY3QpO1xuICAgICAgd2luZG93LmdhbWUucGF1c2UgPSAoKSA9PiB7XG4gICAgICAgIHRoaXMuaXNQYXVzZWRTaW0gPSB0cnVlO1xuICAgICAgfTtcbiAgICAgIHdpbmRvdy5nYW1lLnJlc3VtZSA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5pc1BhdXNlZFNpbSA9IGZhbHNlO1xuICAgICAgfTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZU9ic3RhY2xlRW50aXR5KGl0ZW06IFNjaGVkdWxlZE9ic3RhY2xlKTogdm9pZCB7XG4gICAgY29uc3Qgd29ybGRYID0gaXRlbS50aW1lICogQkFTRV9TUEVFRDtcbiAgICBjb25zdCBvYnM6IEFjdGl2ZU9ic3RhY2xlID0ge1xuICAgICAgZGF0YTogaXRlbSxcbiAgICAgIHdvcmxkWCxcbiAgICAgIHJlc29sdmVkOiBmYWxzZSxcbiAgICAgIGhpdDogZmFsc2UsXG4gICAgfTtcblxuICAgIGlmIChpdGVtLmtpbmQgPT09ICdyb29mX2dhcCcpIHtcbiAgICAgIG9icy5nYXBHcmFwaGljID0gdGhpcy5hZGQuZ3JhcGhpY3MoKS5zZXREZXB0aCg4KTtcbiAgICB9IGVsc2UgaWYgKGl0ZW0ua2luZCA9PT0gJ3Jvb2ZfdGlsZScpIHtcbiAgICAgIGNvbnN0IGNvdW50ID0gaXRlbS50aWxlQ291bnQgPz8gMjtcbiAgICAgIG9icy5zdWJUaWxlcyA9IFtdO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICAgIGNvbnN0IHNwID0gdGhpcy5hZGQuaW1hZ2UoLTk5OTksIDAsICdvYnNfcm9vZl90aWxlJykuc2V0T3JpZ2luKDAuNSwgMC41KS5zZXREZXB0aCgxNSk7XG4gICAgICAgIG9icy5zdWJUaWxlcy5wdXNoKHtcbiAgICAgICAgICBzcHJpdGU6IHNwLFxuICAgICAgICAgIG9mZnNldFg6IGkgKiAxMTUsXG4gICAgICAgICAgZGVmbGVjdGVkOiBmYWxzZSxcbiAgICAgICAgICB2eDogMCxcbiAgICAgICAgICB2eTogMCxcbiAgICAgICAgICByb3Q6IDAsXG4gICAgICAgIH0pO1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCB0ZXhNYXA6IFJlY29yZDxzdHJpbmcsIHN0cmluZz4gPSB7XG4gICAgICAgIGJhbWJvb19mZW5jZTogJ29ic19iYW1ib29fZmVuY2UnLFxuICAgICAgICBjYXJnbzogJ29ic19jYXJnbycsXG4gICAgICAgIHdhbGw6ICdvYnNfd2FsbCcsXG4gICAgICAgIHRhbGxfYmFtYm9vOiAnb2JzX3RhbGxfYmFtYm9vJyxcbiAgICAgICAgY2FydDogJ29ic19jYXJ0JyxcbiAgICAgIH07XG4gICAgICBjb25zdCBrZXkgPSB0ZXhNYXBbaXRlbS5raW5kXSA/PyAnb2JzX2JhbWJvb19mZW5jZSc7XG4gICAgICBvYnMuc3ByaXRlID0gdGhpcy5hZGQuaW1hZ2UoLTk5OTksIDAsIGtleSkuc2V0T3JpZ2luKDAuNSwgMSkuc2V0RGVwdGgoMTUpO1xuICAgIH1cblxuICAgIC8vIExhcmdlLCByZWFkYWJsZSBKYXBhbmVzZSBhY3Rpb24gY3VlIGJhZGdlIGZsb2F0aW5nIGFib3ZlIHRoZSBvYnN0YWNsZVxuICAgIG9icy5jdWVDb250YWluZXIgPSB0aGlzLmNyZWF0ZUFjdGlvbkN1ZUJhZGdlKGl0ZW0uY3VlVGV4dCwgaXRlbS5hY3Rpb24pO1xuICAgIHRoaXMub2JzdGFjbGVzLnB1c2gob2JzKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlQWN0aW9uQ3VlQmFkZ2UodGV4dDogc3RyaW5nLCBhY3Rpb246IFNjaGVkdWxlZE9ic3RhY2xlWydhY3Rpb24nXSk6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXIge1xuICAgIGNvbnN0IGMgPSB0aGlzLmFkZC5jb250YWluZXIoLTk5OTksIC05OTk5KS5zZXREZXB0aCgyNik7XG4gICAgY29uc3QgY29sb3JNYXA6IFJlY29yZDxTY2hlZHVsZWRPYnN0YWNsZVsnYWN0aW9uJ10sIHsgZmlsbDogbnVtYmVyOyBib3JkZXI6IG51bWJlciB9PiA9IHtcbiAgICAgIHRhcDogeyBmaWxsOiAweGI4Mjk1YywgYm9yZGVyOiAweGZmZDk3YSB9LFxuICAgICAgdXA6IHsgZmlsbDogMHgyNjY1OWUsIGJvcmRlcjogMHg4YmU0ZmYgfSxcbiAgICAgIGdhcF9haXI6IHsgZmlsbDogMHgyMjcwOGYsIGJvcmRlcjogMHhmZmU0ODQgfSxcbiAgICAgIGRvd246IHsgZmlsbDogMHgyYTdhNTIsIGJvcmRlcjogMHg5YmZmYzQgfSxcbiAgICAgIGhvbGQ6IHsgZmlsbDogMHg3YjMyOTQsIGJvcmRlcjogMHhmZmM2ZWMgfSxcbiAgICB9O1xuICAgIGNvbnN0IHBhbGV0dGUgPSBjb2xvck1hcFthY3Rpb25dO1xuXG4gICAgY29uc3QgbGFiZWwgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgdGV4dCwge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBLYWt1IEdvdGhpYyBQcm9OXCIsIFwiWXUgR290aGljXCIsIFwiTm90byBTYW5zIENKSyBKUFwiLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcyMHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZmZmZicsXG4gICAgICAgIHN0cm9rZTogJyMxYjBkMjQnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3QgYncgPSBNYXRoLm1heCgxMDgsIGxhYmVsLndpZHRoICsgMjYpO1xuICAgIGNvbnN0IGJoID0gMzg7XG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGJnLmZpbGxTdHlsZShwYWxldHRlLmZpbGwsIDAuOTQpO1xuICAgIGJnLmZpbGxSb3VuZGVkUmVjdCgtYncgLyAyLCAtYmggLyAyLCBidywgYmgsIDEyKTtcbiAgICBiZy5saW5lU3R5bGUoMi41LCBwYWxldHRlLmJvcmRlciwgMSk7XG4gICAgYmcuc3Ryb2tlUm91bmRlZFJlY3QoLWJ3IC8gMiwgLWJoIC8gMiwgYncsIGJoLCAxMik7XG4gICAgLy8gU21hbGwgZG93bndhcmQgcG9pbnRlciB0cmlhbmdsZVxuICAgIGJnLmZpbGxTdHlsZShwYWxldHRlLmZpbGwsIDAuOTQpO1xuICAgIGJnLmZpbGxUcmlhbmdsZSgtNywgYmggLyAyIC0gMSwgNywgYmggLyAyIC0gMSwgMCwgYmggLyAyICsgOSk7XG5cbiAgICBjLmFkZChbYmcsIGxhYmVsXSk7XG4gICAgcmV0dXJuIGM7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUh1ZCgpOiB2b2lkIHtcbiAgICB0aGlzLmh1ZENvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCg0MCk7XG5cbiAgICAvLyBUb3AtY2VudGVyIFRpbWVyICYgQXJlYSBwbGF0ZSAoY2xlYXIgb2YgdG9wLWxlZnQgaG9zdCBtZW51ICYgdG9wLXJpZ2h0IG11dGUpXG4gICAgY29uc3QgY2VudGVyUGxhdGUgPSB0aGlzLmFkZC5ncmFwaGljcygpLnNldE5hbWUoJ2NlbnRlclBsYXRlJyk7XG4gICAgdGhpcy50aW1lclRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJzYwLjAnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdTcGVjdHJhbEJvbGQsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcyOHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjZkNicsXG4gICAgICAgIHN0cm9rZTogJyMyNDBmMzMnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUsIDApO1xuXG4gICAgdGhpcy5hcmVhVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCBnZXRBcmVhTGFiZWwoJ2NvYmJsZScpLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIE1pbmNobyBQcm9OXCIsIFwiWXUgTWluY2hvXCIsIFwiTm90byBTZXJpZiBDSksgSlBcIiwgc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZjNmRmJyxcbiAgICAgICAgc3Ryb2tlOiAnIzI0MGYzMycsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogMyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSwgMCk7XG5cbiAgICAvLyBTY29yZSAmIENvbWJvIHBsYXRlICh0b3AtbGVmdCBiZWxvdyBob3N0IHNhZmUgem9uZSBvciByaWdodCBzaWRlKVxuICAgIHRoaXMuc2NvcmVUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsICcwIFx1NzBCOScsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gS2FrdSBHb3RoaWMgUHJvTlwiLCBcIll1IEdvdGhpY1wiLCBcIk5vdG8gU2FucyBDSksgSlBcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjBweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmU1OTYnLFxuICAgICAgICBzdHJva2U6ICcjMjMwZDMwJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMCwgMCk7XG5cbiAgICB0aGlzLmNvbWJvVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBLYWt1IEdvdGhpYyBQcm9OXCIsIFwiWXUgR290aGljXCIsIFwiTm90byBTYW5zIENKSyBKUFwiLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxOHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmOWVjNycsXG4gICAgICAgIHN0cm9rZTogJyMyMzBkMzAnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDQsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwKTtcblxuICAgIC8vIFx1ODJCMVx1NTQzOVx1OTZFQVx1MzBCMlx1MzBGQ1x1MzBCOCAoNSBzYWt1cmEgcGV0YWxzKVxuICAgIHRoaXMuZ2F1Z2VMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnXHU4MkIxXHU1NDM5XHU5NkVBJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBNaW5jaG8gUHJvTlwiLCBcIll1IE1pbmNob1wiLCBcIk5vdG8gU2VyaWYgQ0pLIEpQXCIsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZDdlOScsXG4gICAgICAgIHN0cm9rZTogJyMyNDBmMzMnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDMsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLCAwLjUpO1xuXG4gICAgdGhpcy5nYXVnZVBldGFscyA9IFtdO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBkb3QgPSB0aGlzLmFkZC5jaXJjbGUoMCwgMCwgOCwgMHg0NTI3NTQsIDAuOSkuc2V0U3Ryb2tlU3R5bGUoMiwgMHhmMmM1NzIpO1xuICAgICAgdGhpcy5nYXVnZVBldGFscy5wdXNoKGRvdCk7XG4gICAgfVxuXG4gICAgLy8gT3VnaSBhY3RpdmUgZHVyYXRpb24gYmFyXG4gICAgdGhpcy5vdWdpQmFyQmcgPSB0aGlzLmFkZFxuICAgICAgLnJlY3RhbmdsZSgwLCAwLCAxNjAsIDEyLCAweDI2MTAzNiwgMC45KVxuICAgICAgLnNldFN0cm9rZVN0eWxlKDIsIDB4ZmZkNzZlKVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy5vdWdpQmFyRmlsbCA9IHRoaXMuYWRkXG4gICAgICAucmVjdGFuZ2xlKDAsIDAsIDE1NiwgOCwgMHhmZjk0YzgsIDEpXG4gICAgICAuc2V0T3JpZ2luKDAsIDAuNSlcbiAgICAgIC5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIC8vIE11dGUgdG9nZ2xlIHRvcC1yaWdodFxuICAgIHRoaXMubXV0ZUJ0biA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKTtcbiAgICBjb25zdCBtQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIG1CZy5maWxsU3R5bGUoMHgxZjEwMzAsIDAuOCk7XG4gICAgbUJnLmZpbGxSb3VuZGVkUmVjdCgtNDQsIC0yMiwgODgsIDQ0LCAyMik7XG4gICAgbUJnLmxpbmVTdHlsZSgxLjUsIDB4ZThjNDc0LCAwLjg1KTtcbiAgICBtQmcuc3Ryb2tlUm91bmRlZFJlY3QoLTQ0LCAtMjIsIDg4LCA0NCwgMjIpO1xuICAgIHRoaXMubXV0ZUxhYmVsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIHNmeC5pc011dGVkKCkgPyAnXHU5N0YzXHVGRjFBXHU2RDg4JyA6ICdcdTk3RjNcdUZGMUFcdTUxNjUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgXCJOb3RvIFNhbnMgQ0pLIEpQXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZmNGQ2JyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG4gICAgY29uc3QgbVpvbmUgPSB0aGlzLmFkZC56b25lKDAsIDAsIDg4LCA0NCkuc2V0SW50ZXJhY3RpdmUoeyB1c2VIYW5kQ3Vyc29yOiB0cnVlIH0pO1xuICAgIG1ab25lLm9uKCdwb2ludGVyZG93bicsIChwb2ludGVyOiBQaGFzZXIuSW5wdXQuUG9pbnRlcikgPT4ge1xuICAgICAgcG9pbnRlci5ldmVudD8uc3RvcFByb3BhZ2F0aW9uPy4oKTtcbiAgICAgIHRoaXMuZ2VzdHVyZUNvbnN1bWVkID0gdHJ1ZTtcbiAgICAgIGNvbnN0IG11dGVkID0gc2Z4LnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMubXV0ZUxhYmVsLnNldFRleHQobXV0ZWQgPyAnXHU5N0YzXHVGRjFBXHU2RDg4JyA6ICdcdTk3RjNcdUZGMUFcdTUxNjUnKTtcbiAgICAgIGlmICghbXV0ZWQpIHNmeC5wbGF5VWlUYXAoKTtcbiAgICB9KTtcbiAgICB0aGlzLm11dGVCdG4uYWRkKFttQmcsIHRoaXMubXV0ZUxhYmVsLCBtWm9uZV0pO1xuXG4gICAgLy8gQ2VudGVyIGRyYW1hdGljIGJhbm5lciAoQ291bnRkb3duIC8gQXJlYSB0cmFuc2l0aW9uIC8gT3VnaSBjYWxsb3V0KVxuICAgIHRoaXMuYmFubmVyVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBNaW5jaG8gUHJvTlwiLCBcIll1IE1pbmNob1wiLCBcIk5vdG8gU2VyaWYgQ0pLIEpQXCIsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICc1OHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjhlMScsXG4gICAgICAgIHN0cm9rZTogJyMzYTExNDcnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDgsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCg0NSk7XG5cbiAgICB0aGlzLmh1ZENvbnRhaW5lci5hZGQoW1xuICAgICAgY2VudGVyUGxhdGUsXG4gICAgICB0aGlzLnRpbWVyVGV4dCxcbiAgICAgIHRoaXMuYXJlYVRleHQsXG4gICAgICB0aGlzLnNjb3JlVGV4dCxcbiAgICAgIHRoaXMuY29tYm9UZXh0LFxuICAgICAgdGhpcy5nYXVnZUxhYmVsLFxuICAgICAgLi4udGhpcy5nYXVnZVBldGFscyxcbiAgICAgIHRoaXMub3VnaUJhckJnLFxuICAgICAgdGhpcy5vdWdpQmFyRmlsbCxcbiAgICAgIHRoaXMubXV0ZUJ0bixcbiAgICBdKTtcbiAgICB0aGlzLmh1ZENvbnRhaW5lci5zZXRTY3JvbGxGYWN0b3IoMCwgMCwgdHJ1ZSk7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUN1dEluT3ZlcmxheSgpOiB2b2lkIHtcbiAgICB0aGlzLmN1dGluR3JvdXAgPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoNjApLnNldFZpc2libGUoZmFsc2UpO1xuICAgIGNvbnN0IGJhY2tkcm9wID0gdGhpcy5hZGQucmVjdGFuZ2xlKDAsIDAsIDIwMDAsIDIwMDAsIDB4MTYwNzI0LCAwLjcyKS5zZXROYW1lKCdjdXRpbkJnJyk7XG4gICAgY29uc3QgYmFuZCA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCAyMDAwLCAyNDAsIDB4M2YxNDU5LCAwLjkyKS5zZXRTdHJva2VTdHlsZSg0LCAweGZmZDc3Mykuc2V0TmFtZSgnY3V0aW5CYW5kJyk7XG4gICAgY29uc3QgYXJ0ID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgJ2FydF9jdXRpbicpLnNldE5hbWUoJ2N1dGluQXJ0Jyk7XG4gICAgY29uc3QgbGluZVRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJ1x1MzAwQ1x1MzA0QVx1ODk5QVx1NjA5Rlx1MzA2Rlx1MzAwMVx1MzA4OFx1MzA4RFx1MzA1N1x1MzA0Rlx1MzA2Nlx1RkYxRlx1MzAwRCcsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMzRweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY4ZGUnLFxuICAgICAgICBzdHJva2U6ICcjMzMwYzQyJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA3LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KVxuICAgICAgLnNldE5hbWUoJ2N1dGluTGluZScpO1xuICAgIGNvbnN0IG91Z2lUaXRsZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnXHU1OTY1XHU3RkE5XHUzMDBFXHU2ODVDXHU4MkIxXHU0RTcxXHU4MjFFXHUzMDBGJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBNaW5jaG8gUHJvTlwiLCBcIll1IE1pbmNob1wiLCBcIk5vdG8gU2VyaWYgQ0pLIEpQXCIsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcyNnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmYjdkYicsXG4gICAgICAgIHN0cm9rZTogJyMyYzBiMzgnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0TmFtZSgnY3V0aW5UaXRsZScpO1xuXG4gICAgdGhpcy5jdXRpbkdyb3VwLmFkZChbYmFja2Ryb3AsIGJhbmQsIGFydCwgbGluZVRleHQsIG91Z2lUaXRsZV0pO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVHb2FsQnViYmxlKCk6IHZvaWQge1xuICAgIHRoaXMuZ29hbEJ1YmJsZSA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCg1NSkuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgY29uc3QgdGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCAnXHUzMDBDXHUyMDI2XHUyMDI2XHU2NzAwXHU1RjhDXHUzMDZFXHUzMDZGXHUzMDAxXHU0RjU1XHUzMDZBXHUzMDkzXHUzMDY3XHUzMDU3XHUzMDg3XHUzMDQ2XHUzMDZEXHVGRjFGXHUzMDBEJywge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBNaW5jaG8gUHJvTlwiLCBcIll1IE1pbmNob1wiLCBcIk5vdG8gU2VyaWYgQ0pLIEpQXCIsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcyMnB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnIzJjMTIzOCcsXG4gICAgICAgIGFsaWduOiAnY2VudGVyJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBidyA9IHRleHQud2lkdGggKyAzODtcbiAgICBjb25zdCBiaCA9IHRleHQuaGVpZ2h0ICsgMjY7XG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGJnLmZpbGxTdHlsZSgweGZmZjlmMCwgMC45Nik7XG4gICAgYmcuZmlsbFJvdW5kZWRSZWN0KC1idyAvIDIsIC1iaCAvIDIsIGJ3LCBiaCwgMTgpO1xuICAgIGJnLmxpbmVTdHlsZSgzLCAweGI4Mjk1YywgMSk7XG4gICAgYmcuc3Ryb2tlUm91bmRlZFJlY3QoLWJ3IC8gMiwgLWJoIC8gMiwgYncsIGJoLCAxOCk7XG4gICAgYmcuZmlsbFN0eWxlKDB4ZmZmOWYwLCAwLjk2KTtcbiAgICBiZy5maWxsVHJpYW5nbGUoLTEwLCBiaCAvIDIgLSAyLCAxMCwgYmggLyAyIC0gMiwgMCwgYmggLyAyICsgMTQpO1xuXG4gICAgdGhpcy5nb2FsQnViYmxlLmFkZChbYmcsIHRleHRdKTtcbiAgfVxuXG4gIHByaXZhdGUgc2V0dXBJbnB1dCgpOiB2b2lkIHtcbiAgICAvLyBGdWxsLXNjcmVlbiB0b3VjaCAvIG1vdXNlIGdlc3R1cmVzXG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcmRvd24nLCAocG9pbnRlcjogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIHNmeC51bmxvY2soKTtcbiAgICAgIGlmICh0aGlzLnNjcmVlblN0YXRlID09PSAnZ29hbCcgJiYgdGhpcy5nb2FsVGltZXIgPiAwLjcpIHtcbiAgICAgICAgdGhpcy5maW5pc2hUb1Jlc3VsdCgpO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG5cbiAgICAgIC8vIElnbm9yZSB0YXBzIG9uIHRvcC1yaWdodCBtdXRlIGJ1dHRvblxuICAgICAgaWYgKHBvaW50ZXIueCA+IHRoaXMudmlld1cgLSAxMTUgJiYgcG9pbnRlci55IDwgNzApIHJldHVybjtcblxuICAgICAgdGhpcy5wb2ludGVyRG93biA9IHRydWU7XG4gICAgICB0aGlzLnBvaW50ZXJTdGFydFggPSBwb2ludGVyLng7XG4gICAgICB0aGlzLnBvaW50ZXJTdGFydFkgPSBwb2ludGVyLnk7XG4gICAgICB0aGlzLnBvaW50ZXJEb3duVGltZSA9IHRoaXMudGltZS5ub3c7XG4gICAgICB0aGlzLmdlc3R1cmVDb25zdW1lZCA9IGZhbHNlO1xuICAgIH0pO1xuXG4gICAgdGhpcy5pbnB1dC5vbigncG9pbnRlcm1vdmUnLCAocG9pbnRlcjogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIGlmICghdGhpcy5wb2ludGVyRG93biB8fCB0aGlzLmdlc3R1cmVDb25zdW1lZCB8fCB0aGlzLnNjcmVlblN0YXRlICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGNvbnN0IGR5ID0gcG9pbnRlci55IC0gdGhpcy5wb2ludGVyU3RhcnRZO1xuICAgICAgaWYgKGR5IDw9IC0yNikge1xuICAgICAgICB0aGlzLmdlc3R1cmVDb25zdW1lZCA9IHRydWU7XG4gICAgICAgIHRoaXMuaG9sZGluZ0RlZmxlY3QgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5xdWV1ZUFjdGlvbigndXAnKTtcbiAgICAgIH0gZWxzZSBpZiAoZHkgPj0gMjYpIHtcbiAgICAgICAgdGhpcy5nZXN0dXJlQ29uc3VtZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLmhvbGRpbmdEZWZsZWN0ID0gZmFsc2U7XG4gICAgICAgIHRoaXMucXVldWVBY3Rpb24oJ2Rvd24nKTtcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGNvbnN0IG9uUG9pbnRlclJlbGVhc2UgPSAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMucG9pbnRlckRvd24pIHJldHVybjtcbiAgICAgIHRoaXMucG9pbnRlckRvd24gPSBmYWxzZTtcbiAgICAgIGlmICh0aGlzLmhvbGRpbmdEZWZsZWN0KSB7XG4gICAgICAgIHRoaXMuaG9sZGluZ0RlZmxlY3QgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5lbmREZWZsZWN0SWZJZGxlKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmICghdGhpcy5nZXN0dXJlQ29uc3VtZWQgJiYgdGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICAgIHRoaXMucXVldWVBY3Rpb24oJ3RhcCcpO1xuICAgICAgfVxuICAgIH07XG5cbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVydXAnLCBvblBvaW50ZXJSZWxlYXNlKTtcbiAgICB0aGlzLmlucHV0Lm9uKCdwb2ludGVydXBvdXRzaWRlJywgb25Qb2ludGVyUmVsZWFzZSk7XG5cbiAgICAvLyBLZXlib2FyZCBjb250cm9scyBmb3IgUEMgcGxheWVyc1xuICAgIGNvbnN0IGtiID0gdGhpcy5pbnB1dC5rZXlib2FyZDtcbiAgICBpZiAoa2IpIHtcbiAgICAgIGtiLm9uKCdrZXlkb3duLVNQQUNFJywgKCkgPT4gdGhpcy5vbktleUFjdGlvbigndGFwJykpO1xuICAgICAga2Iub24oJ2tleWRvd24tRU5URVInLCAoKSA9PiB0aGlzLm9uS2V5QWN0aW9uKCd0YXAnKSk7XG4gICAgICBrYi5vbigna2V5ZG93bi1aJywgKCkgPT4gdGhpcy5vbktleUFjdGlvbigndGFwJykpO1xuICAgICAga2Iub24oJ2tleWRvd24tSicsICgpID0+IHRoaXMub25LZXlBY3Rpb24oJ3RhcCcpKTtcblxuICAgICAga2Iub24oJ2tleWRvd24tVVAnLCAoKSA9PiB0aGlzLm9uS2V5QWN0aW9uKCd1cCcpKTtcbiAgICAgIGtiLm9uKCdrZXlkb3duLVcnLCAoKSA9PiB0aGlzLm9uS2V5QWN0aW9uKCd1cCcpKTtcblxuICAgICAga2Iub24oJ2tleWRvd24tRE9XTicsICgpID0+IHRoaXMub25LZXlBY3Rpb24oJ2Rvd24nKSk7XG4gICAgICBrYi5vbigna2V5ZG93bi1TJywgKCkgPT4gdGhpcy5vbktleUFjdGlvbignZG93bicpKTtcblxuICAgICAgY29uc3Qgc3RhcnRIb2xkID0gKCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICAgIHNmeC51bmxvY2soKTtcbiAgICAgICAgdGhpcy5rZXlIb2xkRGVmbGVjdCA9IHRydWU7XG4gICAgICAgIHRoaXMuc3RhcnREZWZsZWN0KCk7XG4gICAgICB9O1xuICAgICAgY29uc3QgZW5kSG9sZCA9ICgpID0+IHtcbiAgICAgICAgdGhpcy5rZXlIb2xkRGVmbGVjdCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmVuZERlZmxlY3RJZklkbGUoKTtcbiAgICAgIH07XG4gICAgICBrYi5vbigna2V5ZG93bi1TSElGVCcsIHN0YXJ0SG9sZCk7XG4gICAgICBrYi5vbigna2V5dXAtU0hJRlQnLCBlbmRIb2xkKTtcbiAgICAgIGtiLm9uKCdrZXlkb3duLVgnLCBzdGFydEhvbGQpO1xuICAgICAga2Iub24oJ2tleXVwLVgnLCBlbmRIb2xkKTtcbiAgICAgIGtiLm9uKCdrZXlkb3duLUsnLCBzdGFydEhvbGQpO1xuICAgICAga2Iub24oJ2tleXVwLUsnLCBlbmRIb2xkKTtcbiAgICAgIGtiLm9uKCdrZXlkb3duLVJJR0hUJywgc3RhcnRIb2xkKTtcbiAgICAgIGtiLm9uKCdrZXl1cC1SSUdIVCcsIGVuZEhvbGQpO1xuICAgICAga2Iub24oJ2tleWRvd24tRCcsIHN0YXJ0SG9sZCk7XG4gICAgICBrYi5vbigna2V5dXAtRCcsIGVuZEhvbGQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb25LZXlBY3Rpb24oYWN0OiAndGFwJyB8ICd1cCcgfCAnZG93bicpOiB2b2lkIHtcbiAgICBzZngudW5sb2NrKCk7XG4gICAgaWYgKHRoaXMuc2NyZWVuU3RhdGUgPT09ICdnb2FsJyAmJiB0aGlzLmdvYWxUaW1lciA+IDAuNykge1xuICAgICAgdGhpcy5maW5pc2hUb1Jlc3VsdCgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgdGhpcy5xdWV1ZUFjdGlvbihhY3QpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVEZWJ1Z0FjdGlvbihhY3Q6ICd0YXAnIHwgJ3VwJyB8ICdkb3duJyB8ICdob2xkX3N0YXJ0JyB8ICdob2xkX2VuZCcpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgaWYgKGFjdCA9PT0gJ2hvbGRfc3RhcnQnKSB7XG4gICAgICB0aGlzLmtleUhvbGREZWZsZWN0ID0gdHJ1ZTtcbiAgICAgIHRoaXMuc3RhcnREZWZsZWN0KCk7XG4gICAgfSBlbHNlIGlmIChhY3QgPT09ICdob2xkX2VuZCcpIHtcbiAgICAgIHRoaXMua2V5SG9sZERlZmxlY3QgPSBmYWxzZTtcbiAgICAgIHRoaXMuZW5kRGVmbGVjdElmSWRsZSgpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnF1ZXVlQWN0aW9uKGFjdCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwb2xsSGFyZHdhcmVHYW1lcGFkKCk6IHZvaWQge1xuICAgIGlmICh0eXBlb2YgbmF2aWdhdG9yID09PSAndW5kZWZpbmVkJyB8fCAhbmF2aWdhdG9yLmdldEdhbWVwYWRzKSByZXR1cm47XG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpO1xuICAgIGNvbnN0IHBhZCA9IHBhZHM/LlswXTtcbiAgICBpZiAoIXBhZCkgcmV0dXJuO1xuXG4gICAgY29uc3QgYnRuID0gKGlkeDogbnVtYmVyKSA9PiBCb29sZWFuKHBhZC5idXR0b25zW2lkeF0/LnByZXNzZWQpO1xuICAgIGNvbnN0IHJpc2luZyA9IChpZHg6IG51bWJlcikgPT4gYnRuKGlkeCkgJiYgIXRoaXMuZ2FtZXBhZFByZXZCdXR0b25zW2lkeF07XG5cbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBpZiAocmlzaW5nKDApIHx8IHJpc2luZygyKSkgdGhpcy5xdWV1ZUFjdGlvbigndGFwJyk7IC8vIEEgLyBYXG4gICAgICBpZiAocmlzaW5nKDEyKSB8fCByaXNpbmcoMSkpIHRoaXMucXVldWVBY3Rpb24oJ3VwJyk7IC8vIEQtcGFkIFVwIC8gQlxuICAgICAgaWYgKHJpc2luZygxMykpIHRoaXMucXVldWVBY3Rpb24oJ2Rvd24nKTsgLy8gRC1wYWQgRG93blxuICAgICAgY29uc3QgaG9sZE5vdyA9IGJ0big0KSB8fCBidG4oNSkgfHwgYnRuKDMpOyAvLyBMMSAvIFIxIC8gWVxuICAgICAgaWYgKGhvbGROb3cgJiYgIXRoaXMua2V5SG9sZERlZmxlY3QpIHtcbiAgICAgICAgdGhpcy5rZXlIb2xkRGVmbGVjdCA9IHRydWU7XG4gICAgICAgIHRoaXMuc3RhcnREZWZsZWN0KCk7XG4gICAgICB9IGVsc2UgaWYgKCFob2xkTm93ICYmIHRoaXMua2V5SG9sZERlZmxlY3QpIHtcbiAgICAgICAgdGhpcy5rZXlIb2xkRGVmbGVjdCA9IGZhbHNlO1xuICAgICAgICB0aGlzLmVuZERlZmxlY3RJZklkbGUoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLmdhbWVwYWRQcmV2QnV0dG9ucyA9IHBhZC5idXR0b25zLm1hcCgoYikgPT4gYi5wcmVzc2VkKTtcbiAgfVxuXG4gIHByaXZhdGUgcXVldWVBY3Rpb24oYWN0OiAndGFwJyB8ICd1cCcgfCAnZG93bicpOiB2b2lkIHtcbiAgICAvLyBHZW5lcm91cyBlYXJseSBpbnB1dCBidWZmZXIgKDAuMjhzKVxuICAgIHRoaXMuYnVmZmVyZWRBY3Rpb24gPSBhY3Q7XG4gICAgdGhpcy5idWZmZXJlZFRpbWVyID0gMC4yODtcbiAgICB0aGlzLnRyeUNvbnN1bWVCdWZmZXJlZEFjdGlvbigpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cnlDb25zdW1lQnVmZmVyZWRBY3Rpb24oKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmJ1ZmZlcmVkQWN0aW9uIHx8IHRoaXMucGxheWVyU3RhdGUgPT09ICd0cmlwJykgcmV0dXJuO1xuXG4gICAgY29uc3QgYWN0ID0gdGhpcy5idWZmZXJlZEFjdGlvbjtcbiAgICBjb25zdCBhaXJib3JuZSA9IHRoaXMucGxheWVyT2Zmc2V0WSA8IC02O1xuXG4gICAgaWYgKGFjdCA9PT0gJ3VwJykge1xuICAgICAgaWYgKCFhaXJib3JuZSkge1xuICAgICAgICB0aGlzLmJ1ZmZlcmVkQWN0aW9uID0gbnVsbDtcbiAgICAgICAgdGhpcy5wZXJmb3JtVmF1bHQoKTtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKGFjdCA9PT0gJ2Rvd24nKSB7XG4gICAgICBpZiAoIWFpcmJvcm5lKSB7XG4gICAgICAgIHRoaXMuYnVmZmVyZWRBY3Rpb24gPSBudWxsO1xuICAgICAgICB0aGlzLnBlcmZvcm1TbGlkZSgpO1xuICAgICAgfVxuICAgIH0gZWxzZSBpZiAoYWN0ID09PSAndGFwJykge1xuICAgICAgaWYgKGFpcmJvcm5lICYmICF0aGlzLmFpclNsYXNoVXNlZCkge1xuICAgICAgICB0aGlzLmJ1ZmZlcmVkQWN0aW9uID0gbnVsbDtcbiAgICAgICAgdGhpcy5wZXJmb3JtQWlyU3BpblNsYXNoKCk7XG4gICAgICB9IGVsc2UgaWYgKCFhaXJib3JuZSkge1xuICAgICAgICB0aGlzLmJ1ZmZlcmVkQWN0aW9uID0gbnVsbDtcbiAgICAgICAgdGhpcy5wZXJmb3JtU2xhc2goKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHBlcmZvcm1TbGFzaCgpOiB2b2lkIHtcbiAgICB0aGlzLnBsYXllclN0YXRlID0gJ3NsYXNoJztcbiAgICB0aGlzLmFjdGlvblRpbWVyID0gMC4zNDtcbiAgICB0aGlzLnNsYXNoQXJjVGltZXIgPSAwLjI0O1xuICAgIHRoaXMuc2xhc2hBcmNBbmdsZSA9IFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigtMC4yMiwgMC4yMik7XG4gICAgdGhpcy5wbGF5UGxheWVyQW5pbSgnYXlhbWVfc2xhc2gnLCBmYWxzZSwgMS4wKTtcbiAgICBzZngucGxheVNsYXNoKHRoaXMuY29tYm8pO1xuICAgIHRoaXMuc3Bhd25TYWt1cmFCdXJzdCh0aGlzLnBsYXllci54ICsgNTggKiB0aGlzLndvcmxkU2NhbGUsIHRoaXMucGxheWVyLnkgLSA1NCAqIHRoaXMud29ybGRTY2FsZSwgNyk7XG4gICAgdGhpcy5jaGVja0ltbWVkaWF0ZVNsYXNoSGl0cygpO1xuICB9XG5cbiAgcHJpdmF0ZSBwZXJmb3JtVmF1bHQoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5ZXJTdGF0ZSA9ICd2YXVsdCc7XG4gICAgdGhpcy5wbGF5ZXJWeSA9IEpVTVBfVlk7XG4gICAgdGhpcy5wbGF5ZXJPZmZzZXRZID0gLTQ7XG4gICAgdGhpcy5hY3Rpb25UaW1lciA9IDAuNzU7XG4gICAgdGhpcy5haXJTbGFzaFVzZWQgPSBmYWxzZTtcbiAgICB0aGlzLnZhdWx0UG9sZVggPSB0aGlzLnJ1bkRpc3RhbmNlICsgMjQ7XG4gICAgdGhpcy52YXVsdFBvbGVUaW1lciA9IDAuNDU7XG4gICAgdGhpcy5wbGF5UGxheWVyQW5pbSgnYXlhbWVfdmF1bHQnLCBmYWxzZSwgMS4wKTtcbiAgICBzZngucGxheVZhdWx0KCk7XG4gICAgdGhpcy5zcGF3blNha3VyYUJ1cnN0KHRoaXMucGxheWVyLnggKyAyMCAqIHRoaXMud29ybGRTY2FsZSwgdGhpcy5ncm91bmRZIC0gOCwgOCk7XG4gIH1cblxuICBwcml2YXRlIHBlcmZvcm1TbGlkZSgpOiB2b2lkIHtcbiAgICB0aGlzLnBsYXllclN0YXRlID0gJ3NsaWRlJztcbiAgICB0aGlzLmFjdGlvblRpbWVyID0gMC41NjtcbiAgICB0aGlzLnBsYXlQbGF5ZXJBbmltKCdheWFtZV9zbGlkZScsIGZhbHNlLCAxLjApO1xuICAgIHNmeC5wbGF5U2xpZGUoKTtcbiAgICB0aGlzLnNwYXduU2FrdXJhQnVyc3QodGhpcy5wbGF5ZXIueCAtIDEwICogdGhpcy53b3JsZFNjYWxlLCB0aGlzLmdyb3VuZFkgLSA4LCA1KTtcbiAgfVxuXG4gIHByaXZhdGUgcGVyZm9ybUFpclNwaW5TbGFzaCgpOiB2b2lkIHtcbiAgICB0aGlzLmFpclNsYXNoVXNlZCA9IHRydWU7XG4gICAgdGhpcy5wbGF5ZXJTdGF0ZSA9ICdhaXJfc3Bpbic7XG4gICAgdGhpcy5wbGF5ZXJWeSA9IE1hdGgubWluKHRoaXMucGxheWVyVnksIEFJUl9TTEFTSF9WWSk7XG4gICAgdGhpcy5hY3Rpb25UaW1lciA9IDAuMzg7XG4gICAgdGhpcy5zbGFzaEFyY1RpbWVyID0gMC4zMjtcbiAgICB0aGlzLnBsYXlQbGF5ZXJBbmltKCdheWFtZV9zcGluJywgZmFsc2UsIDEuMzUpO1xuICAgIHNmeC5wbGF5QWlyU3BpbigpO1xuICAgIHRoaXMuc3Bhd25TYWt1cmFCdXJzdCh0aGlzLnBsYXllci54ICsgMTUgKiB0aGlzLndvcmxkU2NhbGUsIHRoaXMucGxheWVyLnkgLSA0OCAqIHRoaXMud29ybGRTY2FsZSwgMTApO1xuICB9XG5cbiAgcHJpdmF0ZSBzdGFydERlZmxlY3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGxheWVyU3RhdGUgPT09ICd0cmlwJyB8fCB0aGlzLnBsYXllck9mZnNldFkgPCAtNikgcmV0dXJuO1xuICAgIGlmICh0aGlzLnBsYXllclN0YXRlICE9PSAnZGVmbGVjdCcpIHtcbiAgICAgIHRoaXMucGxheWVyU3RhdGUgPSAnZGVmbGVjdCc7XG4gICAgICB0aGlzLnBsYXlQbGF5ZXJBbmltKCdheWFtZV9zcGluJywgZmFsc2UsIDEuNDUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZW5kRGVmbGVjdElmSWRsZSgpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ2RlZmxlY3QnICYmICF0aGlzLmhvbGRpbmdEZWZsZWN0ICYmICF0aGlzLmtleUhvbGREZWZsZWN0KSB7XG4gICAgICB0aGlzLnBsYXllclN0YXRlID0gJ3J1bic7XG4gICAgICB0aGlzLnBsYXlQbGF5ZXJBbmltKCdheWFtZV9ydW4nLCBmYWxzZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBwbGF5UGxheWVyQW5pbShrZXk6IEFuaW1LZXksIGlnbm9yZUlmUGxheWluZyA9IHRydWUsIHRpbWVTY2FsZSA9IDEpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5hbmltcy5leGlzdHMoa2V5KSkge1xuICAgICAgcGxheUFsaWduZWRBbmltKHRoaXMsIHRoaXMucGxheWVyLCBrZXksIGlnbm9yZUlmUGxheWluZywgdGltZVNjYWxlKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5wbGF5ZXIuc2V0VGV4dHVyZSgnYXlhbWVfaWRsZScpLnNldE9yaWdpbigwLjUsIDEpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKTogdm9pZCB7XG4gICAgdGhpcy5sYXlvdXQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gIH1cblxuICBwcml2YXRlIGxheW91dCh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMudmlld1cgPSB3O1xuICAgIHRoaXMudmlld0ggPSBoO1xuICAgIGNvbnN0IGlzUG9ydHJhaXQgPSBoID4gdyAqIDEuMDU7XG5cbiAgICAvLyBHZW5lcm91cyBsb29rYWhlYWQgaW4gcG9ydHJhaXQgbW9kZSAoXCJcdTMwQjlcdTMwREVcdTMwREJcdTdFMjZcdTMwNjdcdTMwODJcdTUxNDhcdTMwNENcdTg5OEJcdTMwNDhcdTMwOEJcIikhXG4gICAgaWYgKGlzUG9ydHJhaXQpIHtcbiAgICAgIHRoaXMud29ybGRTY2FsZSA9IFBoYXNlci5NYXRoLkNsYW1wKHcgLyA2ODAsIDAuNTIsIDAuOTIpO1xuICAgICAgdGhpcy5wbGF5ZXJCYXNlWCA9IE1hdGgucm91bmQodyAqIDAuMjApO1xuICAgICAgdGhpcy5ncm91bmRZID0gTWF0aC5yb3VuZChoICogMC42OSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMud29ybGRTY2FsZSA9IFBoYXNlci5NYXRoLkNsYW1wKE1hdGgubWluKHcgLyA5ODAsIGggLyA1NjApLCAwLjU4LCAxLjE1KTtcbiAgICAgIHRoaXMucGxheWVyQmFzZVggPSBNYXRoLnJvdW5kKHcgKiAwLjI0KTtcbiAgICAgIHRoaXMuZ3JvdW5kWSA9IE1hdGgucm91bmQoaCAqIDAuNzgpO1xuICAgIH1cblxuICAgIC8vIEJhY2tncm91bmRzXG4gICAgdGhpcy5iZ1NreS5zZXRTaXplKHcsIGgpO1xuICAgIGNvbnN0IHNreVNjYWxlID0gaCAvIDEwMjQ7XG4gICAgdGhpcy5iZ1NreS5zZXRUaWxlU2NhbGUoc2t5U2NhbGUsIHNreVNjYWxlKTtcblxuICAgIGNvbnN0IGdyb3VuZEggPSBNYXRoLm1heCg4MCwgaCAtIHRoaXMuZ3JvdW5kWSArIDE2KTtcbiAgICB0aGlzLmdyb3VuZENvYmJsZS5zZXRQb3NpdGlvbigwLCB0aGlzLmdyb3VuZFkgLSA0KS5zZXRTaXplKHcsIGdyb3VuZEgpO1xuICAgIGNvbnN0IGdTY2FsZSA9IE1hdGgubWF4KGdyb3VuZEggLyA1MTIsIHRoaXMud29ybGRTY2FsZSAqIDAuNjUpO1xuICAgIHRoaXMuZ3JvdW5kQ29iYmxlLnNldFRpbGVTY2FsZShnU2NhbGUsIGdTY2FsZSk7XG5cbiAgICB0aGlzLmdyb3VuZFJvb2Yuc2V0UG9zaXRpb24oMCwgdGhpcy5ncm91bmRZIC0gNCkuc2V0U2l6ZSh3LCBncm91bmRIKTtcbiAgICB0aGlzLmdyb3VuZFJvb2Yuc2V0VGlsZVNjYWxlKGdTY2FsZSwgZ1NjYWxlKTtcblxuICAgIGNvbnN0IG1hY2hpeWFIID0gTWF0aC5yb3VuZCh0aGlzLmdyb3VuZFkgKiAwLjc0KTtcbiAgICB0aGlzLmJnTWFjaGl5YS5zZXRQb3NpdGlvbigwLCB0aGlzLmdyb3VuZFkgLSBtYWNoaXlhSCArIDIyKS5zZXRTaXplKHcsIG1hY2hpeWFIKTtcbiAgICBjb25zdCBtU2NhbGUgPSBtYWNoaXlhSCAvIDEwMjQ7XG4gICAgdGhpcy5iZ01hY2hpeWEuc2V0VGlsZVNjYWxlKG1TY2FsZSwgbVNjYWxlKTtcblxuICAgIC8vIFVuaWZvcm0gc2NhbGUgb24gYW5pbWF0ZWQgc3ByaXRlcyAocHJlc2VydmluZyBhbmltYXRpb24uanNvbiBvcmlnaW4gYWxpZ25tZW50KVxuICAgIHRoaXMucGxheWVyLnNldFNjYWxlKHRoaXMud29ybGRTY2FsZSk7XG4gICAgdGhpcy5tYW5la2kuc2V0U2NhbGUodGhpcy53b3JsZFNjYWxlICogMS4wNSk7XG4gICAgaWYgKHRoaXMuY2FzdGxlR2F0ZSkge1xuICAgICAgdGhpcy5jYXN0bGVHYXRlLnNldFNjYWxlKHRoaXMud29ybGRTY2FsZSAqIDAuODYpO1xuICAgIH1cblxuICAgIC8vIEhVRCBsYXlvdXQgd2l0aCBzYWZlIG1hcmdpbnNcbiAgICBjb25zdCB0b3BTYWZlID0gaXNQb3J0cmFpdCA/IDUyIDogMTY7XG4gICAgY29uc3QgY3ggPSB3IC8gMjtcblxuICAgIGNvbnN0IHBsYXRlID0gdGhpcy5odWRDb250YWluZXIuZ2V0QnlOYW1lKCdjZW50ZXJQbGF0ZScpIGFzIFBoYXNlci5HYW1lT2JqZWN0cy5HcmFwaGljcyB8IG51bGw7XG4gICAgaWYgKHBsYXRlKSB7XG4gICAgICBwbGF0ZS5jbGVhcigpO1xuICAgICAgcGxhdGUuZmlsbFN0eWxlKDB4MWYwZTMwLCAwLjc4KTtcbiAgICAgIHBsYXRlLmZpbGxSb3VuZGVkUmVjdChjeCAtIDg4LCB0b3BTYWZlIC0gNCwgMTc2LCA2MiwgMTQpO1xuICAgICAgcGxhdGUubGluZVN0eWxlKDIsIDB4ZThjNDc0LCAwLjkpO1xuICAgICAgcGxhdGUuc3Ryb2tlUm91bmRlZFJlY3QoY3ggLSA4OCwgdG9wU2FmZSAtIDQsIDE3NiwgNjIsIDE0KTtcbiAgICB9XG5cbiAgICB0aGlzLnRpbWVyVGV4dC5zZXRQb3NpdGlvbihjeCwgdG9wU2FmZSArIDIpO1xuICAgIHRoaXMuYXJlYVRleHQuc2V0UG9zaXRpb24oY3gsIHRvcFNhZmUgKyAzNCk7XG5cbiAgICAvLyBTY29yZSAmIGdhdWdlIHBsYWNlZCBjbGVhbmx5IHdpdGhvdXQgY29sbGlkaW5nIHdpdGggdG9wLWxlZnQgaG9zdCBtZW51XG4gICAgaWYgKGlzUG9ydHJhaXQpIHtcbiAgICAgIHRoaXMuc2NvcmVUZXh0LnNldFBvc2l0aW9uKDE2LCB0b3BTYWZlICsgNjgpO1xuICAgICAgdGhpcy5jb21ib1RleHQuc2V0UG9zaXRpb24oMTYsIHRvcFNhZmUgKyA5NCk7XG4gICAgICB0aGlzLmdhdWdlTGFiZWwuc2V0UG9zaXRpb24odyAtIDE1OCwgdG9wU2FmZSArIDgwKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICAgIHRoaXMuZ2F1Z2VQZXRhbHNbaV0uc2V0UG9zaXRpb24odyAtIDk0ICsgaSAqIDIwLCB0b3BTYWZlICsgODApO1xuICAgICAgfVxuICAgICAgdGhpcy5vdWdpQmFyQmcuc2V0UG9zaXRpb24oY3gsIHRvcFNhZmUgKyA3Nik7XG4gICAgICB0aGlzLm91Z2lCYXJGaWxsLnNldFBvc2l0aW9uKGN4IC0gNzgsIHRvcFNhZmUgKyA3Nik7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIExhbmRzY2FwZTogU2NvcmUgJiBHYXVnZSByaWdodCBvZiBjZW50ZXIgb3IgYm90dG9tLXNhZmUgbGVmdFxuICAgICAgdGhpcy5zY29yZVRleHQuc2V0UG9zaXRpb24oMTgsIHRvcFNhZmUgKyA1Mik7XG4gICAgICB0aGlzLmNvbWJvVGV4dC5zZXRQb3NpdGlvbigxOCwgdG9wU2FmZSArIDc4KTtcbiAgICAgIHRoaXMuZ2F1Z2VMYWJlbC5zZXRQb3NpdGlvbih3IC0gMjI0LCB0b3BTYWZlICsgNTYpO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCA1OyBpKyspIHtcbiAgICAgICAgdGhpcy5nYXVnZVBldGFsc1tpXS5zZXRQb3NpdGlvbih3IC0gMTU4ICsgaSAqIDIyLCB0b3BTYWZlICsgNTYpO1xuICAgICAgfVxuICAgICAgdGhpcy5vdWdpQmFyQmcuc2V0UG9zaXRpb24oY3gsIHRvcFNhZmUgKyA3Mik7XG4gICAgICB0aGlzLm91Z2lCYXJGaWxsLnNldFBvc2l0aW9uKGN4IC0gNzgsIHRvcFNhZmUgKyA3Mik7XG4gICAgfVxuXG4gICAgdGhpcy5tdXRlQnRuLnNldFBvc2l0aW9uKHcgLSA1OCwgdG9wU2FmZSArIDIyKTtcbiAgICB0aGlzLmJhbm5lclRleHQuc2V0UG9zaXRpb24oY3gsIGlzUG9ydHJhaXQgPyBoICogMC4zNiA6IGggKiAwLjM0KTtcblxuICAgIC8vIEN1dC1pbiBvdmVybGF5IHBvc2l0aW9uaW5nXG4gICAgY29uc3QgY3V0aW5CZyA9IHRoaXMuY3V0aW5Hcm91cC5nZXRCeU5hbWUoJ2N1dGluQmcnKSBhcyBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlIHwgbnVsbDtcbiAgICBjb25zdCBjdXRpbkJhbmQgPSB0aGlzLmN1dGluR3JvdXAuZ2V0QnlOYW1lKCdjdXRpbkJhbmQnKSBhcyBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlIHwgbnVsbDtcbiAgICBjb25zdCBjdXRpbkFydCA9IHRoaXMuY3V0aW5Hcm91cC5nZXRCeU5hbWUoJ2N1dGluQXJ0JykgYXMgUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlIHwgbnVsbDtcbiAgICBjb25zdCBjdXRpbkxpbmUgPSB0aGlzLmN1dGluR3JvdXAuZ2V0QnlOYW1lKCdjdXRpbkxpbmUnKSBhcyBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dCB8IG51bGw7XG4gICAgY29uc3QgY3V0aW5UaXRsZSA9IHRoaXMuY3V0aW5Hcm91cC5nZXRCeU5hbWUoJ2N1dGluVGl0bGUnKSBhcyBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dCB8IG51bGw7XG5cbiAgICBpZiAoY3V0aW5CZykgY3V0aW5CZy5zZXRQb3NpdGlvbihjeCwgaCAvIDIpLnNldFNpemUodyArIDQwLCBoICsgNDApO1xuICAgIGlmIChjdXRpbkJhbmQpIGN1dGluQmFuZC5zZXRQb3NpdGlvbihjeCwgaCAqIDAuNDgpLnNldFNpemUodyArIDQwLCBpc1BvcnRyYWl0ID8gMjYwIDogMjQwKTtcbiAgICBpZiAoY3V0aW5BcnQpIHtcbiAgICAgIGNvbnN0IGFydFNjYWxlID0gTWF0aC5taW4oKHcgKiAwLjkyKSAvIGN1dGluQXJ0LndpZHRoLCAoaCAqIDAuNDIpIC8gY3V0aW5BcnQuaGVpZ2h0KTtcbiAgICAgIGN1dGluQXJ0LnNldFNjYWxlKGFydFNjYWxlKS5zZXRQb3NpdGlvbihjeCwgaCAqIDAuNDUpO1xuICAgIH1cbiAgICBpZiAoY3V0aW5UaXRsZSkge1xuICAgICAgY3V0aW5UaXRsZVxuICAgICAgICAuc2V0Rm9udFNpemUoaXNQb3J0cmFpdCA/ICcyMnB4JyA6ICcyOHB4JylcbiAgICAgICAgLnNldFBvc2l0aW9uKGN4LCBoICogMC40OCAtIChpc1BvcnRyYWl0ID8gMTA1IDogMTAyKSk7XG4gICAgfVxuICAgIGlmIChjdXRpbkxpbmUpIHtcbiAgICAgIGN1dGluTGluZVxuICAgICAgICAuc2V0Rm9udFNpemUoaXNQb3J0cmFpdCA/ICcyNHB4JyA6ICczNnB4JylcbiAgICAgICAgLnNldFBvc2l0aW9uKGN4LCBoICogMC40OCArIChpc1BvcnRyYWl0ID8gMTA1IDogMTAyKSk7XG4gICAgfVxuXG4gICAgLy8gR29hbCBzcGVlY2ggYnViYmxlXG4gICAgdGhpcy5nb2FsQnViYmxlLnNldFBvc2l0aW9uKGN4LCBNYXRoLm1heCgxNTAsIHRoaXMuZ3JvdW5kWSAtIDE5MCAqIHRoaXMud29ybGRTY2FsZSkpO1xuICAgIGNvbnN0IGJ1YmJsZVNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAzMikgLyA0MjApO1xuICAgIHRoaXMuZ29hbEJ1YmJsZS5zZXRTY2FsZShidWJibGVTY2FsZSk7XG4gIH1cblxuICBwdWJsaWMgc3RlcFNpbXVsYXRpb24oZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICh0aGlzLmlzUGF1c2VkU2ltKSByZXR1cm47XG5cbiAgICAvLyAxLiBDb3VudGRvd24gcGhhc2UgKDMgLT4gMiAtPiAxIC0+IFx1NzVCRVx1OEQ3MFx1RkYwMSlcbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ2NvdW50ZG93bicpIHtcbiAgICAgIHRoaXMuY291bnRkb3duVGltZXIgLT0gZHQ7XG4gICAgICBjb25zdCBiZWF0ID0gTWF0aC5jZWlsKHRoaXMuY291bnRkb3duVGltZXIgLyAwLjY1KTtcbiAgICAgIGlmIChiZWF0ICE9PSB0aGlzLmxhc3RDb3VudGRvd25CZWF0ICYmIGJlYXQgPj0gMCkge1xuICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25CZWF0ID0gYmVhdDtcbiAgICAgICAgaWYgKGJlYXQgPj0gMSAmJiBiZWF0IDw9IDMpIHtcbiAgICAgICAgICB0aGlzLnNob3dCYW5uZXIoYCR7YmVhdH1gLCA1MjAsICcjZmZmNWNjJyk7XG4gICAgICAgICAgc2Z4LnBsYXlDb3VudGRvd24oZmFsc2UpO1xuICAgICAgICB9IGVsc2UgaWYgKGJlYXQgPD0gMCkge1xuICAgICAgICAgIHRoaXMuc2hvd0Jhbm5lcignXHU3NUJFXHU4RDcwXHVGRjAxJywgNjIwLCAnI2ZmYjVkOCcpO1xuICAgICAgICAgIHNmeC5wbGF5Q291bnRkb3duKHRydWUpO1xuICAgICAgICAgIHRoaXMuc2NyZWVuU3RhdGUgPSAncGxheWluZyc7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHRoaXMudXBkYXRlVmlzdWFsVHJhbnNmb3JtcyhkdCwgMCk7XG4gICAgICB0aGlzLnN5bmNXaW5kb3dHYW1lKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gMi4gVWx0aW1hdGUgQ3V0LWluIHBhdXNlICgxLjI1cylcbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ2N1dGluJykge1xuICAgICAgdGhpcy5jdXRpblRpbWVyIC09IGR0O1xuICAgICAgdGhpcy51cGRhdGVQZXRhbHMoZHQsIDMuMik7XG4gICAgICBpZiAodGhpcy5jdXRpblRpbWVyIDw9IDApIHtcbiAgICAgICAgdGhpcy5jdXRpbkdyb3VwLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgICB0aGlzLnNjcmVlblN0YXRlID0gJ3BsYXlpbmcnO1xuICAgICAgICB0aGlzLm91Z2lBY3RpdmUgPSB0cnVlO1xuICAgICAgICB0aGlzLm91Z2lSZW1haW5pbmcgPSA0LjA7XG4gICAgICAgIHRoaXMub3VnaUNvdW50ICs9IDE7XG4gICAgICAgIHRoaXMuZ2F1Z2UgPSAwO1xuICAgICAgICB0aGlzLnVwZGF0ZUdhdWdlSHVkKCk7XG4gICAgICAgIHRoaXMuc2hvd0Jhbm5lcignXHU1OTY1XHU3RkE5XHUzMDBFXHU2ODVDXHU4MkIxXHU0RTcxXHU4MjFFXHUzMDBGXHVGRjAxJywgOTAwLCAnI2ZmZTM3YScpO1xuICAgICAgICBzZngucGxheVNsYXNoKDgpO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jV2luZG93R2FtZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIC8vIDMuIEdvYWwgY2VsZWJyYXRpb24gc2VxdWVuY2VcbiAgICBpZiAodGhpcy5zY3JlZW5TdGF0ZSA9PT0gJ2dvYWwnKSB7XG4gICAgICB0aGlzLmdvYWxUaW1lciArPSBkdDtcbiAgICAgIHRoaXMudXBkYXRlUGV0YWxzKGR0LCAxLjQpO1xuICAgICAgdGhpcy51cGRhdGVWaXN1YWxUcmFuc2Zvcm1zKGR0LCAwKTtcbiAgICAgIGlmICh0aGlzLmdvYWxUaW1lciA+PSAyLjcpIHtcbiAgICAgICAgdGhpcy5maW5pc2hUb1Jlc3VsdCgpO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jV2luZG93R2FtZSgpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlblN0YXRlICE9PSAncGxheWluZycpIHJldHVybjtcblxuICAgIC8vIEJyaWVmIGltcGFjdCBoaXRzdG9wIGZvciBqdWljeSBjbGVhdmVzXG4gICAgaWYgKHRoaXMuaGl0c3RvcFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5oaXRzdG9wVGltZXIgLT0gZHQ7XG4gICAgICB0aGlzLnVwZGF0ZVBldGFscyhkdCwgMC41KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBDaGVjayBob2xkLWZvci1kZWZsZWN0IHRocmVzaG9sZCBvbiBwb2ludGVyXG4gICAgaWYgKFxuICAgICAgdGhpcy5wb2ludGVyRG93biAmJlxuICAgICAgIXRoaXMuZ2VzdHVyZUNvbnN1bWVkICYmXG4gICAgICAhdGhpcy5ob2xkaW5nRGVmbGVjdCAmJlxuICAgICAgdGhpcy50aW1lLm5vdyAtIHRoaXMucG9pbnRlckRvd25UaW1lID49IDE1NVxuICAgICkge1xuICAgICAgdGhpcy5ob2xkaW5nRGVmbGVjdCA9IHRydWU7XG4gICAgICB0aGlzLnN0YXJ0RGVmbGVjdCgpO1xuICAgIH1cblxuICAgIC8vIFBvbGwgaGFyZHdhcmUgZ2FtZXBhZFxuICAgIHRoaXMucG9sbEhhcmR3YXJlR2FtZXBhZCgpO1xuXG4gICAgLy8gVXBkYXRlIE91Z2kgdGltZXJcbiAgICBpZiAodGhpcy5vdWdpQWN0aXZlKSB7XG4gICAgICB0aGlzLm91Z2lSZW1haW5pbmcgLT0gZHQ7XG4gICAgICB0aGlzLm91Z2lTdG9ybVRpY2sgKz0gZHQ7XG4gICAgICBpZiAodGhpcy5vdWdpU3Rvcm1UaWNrID49IDAuMDgpIHtcbiAgICAgICAgdGhpcy5vdWdpU3Rvcm1UaWNrID0gMDtcbiAgICAgICAgdGhpcy5zcGF3blNha3VyYUJ1cnN0KFxuICAgICAgICAgIHRoaXMucGxheWVyLnggKyBQaGFzZXIuTWF0aC5CZXR3ZWVuKC0zMCwgOTApICogdGhpcy53b3JsZFNjYWxlLFxuICAgICAgICAgIHRoaXMucGxheWVyLnkgLSBQaGFzZXIuTWF0aC5CZXR3ZWVuKDEwLCAxMTApICogdGhpcy53b3JsZFNjYWxlLFxuICAgICAgICAgIDMsXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5vdWdpUmVtYWluaW5nIDw9IDApIHtcbiAgICAgICAgdGhpcy5vdWdpQWN0aXZlID0gZmFsc2U7XG4gICAgICAgIHRoaXMub3VnaVJlbWFpbmluZyA9IDA7XG4gICAgICAgIHRoaXMub3VnaUJhckJnLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgICB0aGlzLm91Z2lCYXJGaWxsLnNldFZpc2libGUoZmFsc2UpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5vdWdpQmFyQmcuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgICAgdGhpcy5vdWdpQmFyRmlsbC5zZXRWaXNpYmxlKHRydWUpO1xuICAgICAgICB0aGlzLm91Z2lCYXJGaWxsLndpZHRoID0gMTU2ICogUGhhc2VyLk1hdGguQ2xhbXAodGhpcy5vdWdpUmVtYWluaW5nIC8gNC4wLCAwLCAxKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBBZHZhbmNlIHJ1biB0aW1lICYgZGlzdGFuY2VcbiAgICBjb25zdCBzcGVlZE11bHQgPSB0aGlzLm91Z2lBY3RpdmUgPyBPVUdJX1NQRUVEX01VTFQgOiB0aGlzLnBsYXllclN0YXRlID09PSAndHJpcCcgPyAwLjYyIDogMS4wO1xuICAgIGNvbnN0IHNwZWVkID0gQkFTRV9TUEVFRCAqIHNwZWVkTXVsdDtcbiAgICB0aGlzLmVsYXBzZWQgPSBNYXRoLm1pbihUT1RBTF9SVU5fU0VDT05EUywgdGhpcy5lbGFwc2VkICsgZHQgKiAodGhpcy5vdWdpQWN0aXZlID8gMS4wOCA6IDEuMCkpO1xuICAgIHRoaXMucnVuRGlzdGFuY2UgKz0gc3BlZWQgKiBkdDtcblxuICAgIC8vIEFyZWEgdHJhbnNpdGlvbnMgKDIwcyAtPiBcdTVDNEJcdTY4MzksIDQwcyAtPiBcdTU3Q0VcdTk1ODAgKyBcdTVERThcdTU5MjdcdTYyREJcdTMwNERcdTczMkIpXG4gICAgY29uc3QgbmV4dEFyZWEgPSBnZXRBcmVhQXRUaW1lKHRoaXMuZWxhcHNlZCk7XG4gICAgaWYgKG5leHRBcmVhICE9PSB0aGlzLmN1cnJlbnRBcmVhKSB7XG4gICAgICB0aGlzLmN1cnJlbnRBcmVhID0gbmV4dEFyZWE7XG4gICAgICB0aGlzLmFyZWFUZXh0LnNldFRleHQoZ2V0QXJlYUxhYmVsKG5leHRBcmVhKSk7XG4gICAgICB0aGlzLmdyb3VuZENvYmJsZS5zZXRWaXNpYmxlKG5leHRBcmVhICE9PSAncm9vZicpO1xuICAgICAgdGhpcy5ncm91bmRSb29mLnNldFZpc2libGUobmV4dEFyZWEgPT09ICdyb29mJyk7XG4gICAgICBpZiAobmV4dEFyZWEgPT09ICdyb29mJykge1xuICAgICAgICB0aGlzLnNob3dCYW5uZXIoJ1x1NUYxMFx1MzBDRVx1NkJCNVx1MzBGQlx1NUM0Qlx1NjgzOVx1NEYxRFx1MzA0NFx1RkYwMScsIDExMDAsICcjYjVlOGZmJyk7XG4gICAgICB9IGVsc2UgaWYgKG5leHRBcmVhID09PSAnZ2F0ZScpIHtcbiAgICAgICAgdGhpcy5zaG93QmFubmVyKCdcdTUzQzJcdTMwQ0VcdTZCQjVcdTMwRkJcdTU3Q0VcdTk1ODBcdTc1QkVcdThENzBcdUZGMDFcXG5cdTVERThcdTU5MjdcdTYyREJcdTMwNERcdTczMkIgXHU2M0E1XHU4RkQxXHVGRjAxJywgMTM1MCwgJyNmZmQ0ODAnKTtcbiAgICAgICAgdGhpcy5tYW5la2kuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICAgICAgdGhpcy5tYW5la2lPZmZzZXRYID0gLTI2MDtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBJbnB1dCBidWZmZXIgZGVjYXlcbiAgICBpZiAodGhpcy5idWZmZXJlZFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5idWZmZXJlZFRpbWVyIC09IGR0O1xuICAgICAgaWYgKHRoaXMuYnVmZmVyZWRUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMuYnVmZmVyZWRBY3Rpb24gPSBudWxsO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy50cnlDb25zdW1lQnVmZmVyZWRBY3Rpb24oKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQbGF5ZXIgdmVydGljYWwgcGh5c2ljcyAmIGFjdGlvbiB0aW1lcnNcbiAgICBpZiAodGhpcy5pbnZ1bG5UaW1lciA+IDApIHRoaXMuaW52dWxuVGltZXIgLT0gZHQ7XG4gICAgaWYgKHRoaXMuc2xhc2hBcmNUaW1lciA+IDApIHRoaXMuc2xhc2hBcmNUaW1lciAtPSBkdDtcbiAgICBpZiAodGhpcy52YXVsdFBvbGVUaW1lciA+IDApIHRoaXMudmF1bHRQb2xlVGltZXIgLT0gZHQ7XG5cbiAgICBpZiAodGhpcy5wbGF5ZXJPZmZzZXRZIDwgMCB8fCB0aGlzLnBsYXllclZ5IDwgMCkge1xuICAgICAgdGhpcy5wbGF5ZXJWeSArPSBHUkFWSVRZICogZHQ7XG4gICAgICB0aGlzLnBsYXllck9mZnNldFkgKz0gdGhpcy5wbGF5ZXJWeSAqIGR0O1xuICAgICAgaWYgKHRoaXMucGxheWVyT2Zmc2V0WSA+PSAwKSB7XG4gICAgICAgIHRoaXMucGxheWVyT2Zmc2V0WSA9IDA7XG4gICAgICAgIHRoaXMucGxheWVyVnkgPSAwO1xuICAgICAgICB0aGlzLmFpclNsYXNoVXNlZCA9IGZhbHNlO1xuICAgICAgICBpZiAodGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ3ZhdWx0JyB8fCB0aGlzLnBsYXllclN0YXRlID09PSAnYWlyX3NwaW4nKSB7XG4gICAgICAgICAgdGhpcy5wbGF5ZXJTdGF0ZSA9ICdydW4nO1xuICAgICAgICAgIHRoaXMucGxheVBsYXllckFuaW0oJ2F5YW1lX3J1bicsIGZhbHNlKTtcbiAgICAgICAgICB0aGlzLnRyeUNvbnN1bWVCdWZmZXJlZEFjdGlvbigpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuYWN0aW9uVGltZXIgPiAwKSB7XG4gICAgICB0aGlzLmFjdGlvblRpbWVyIC09IGR0O1xuICAgICAgaWYgKHRoaXMuYWN0aW9uVGltZXIgPD0gMCkge1xuICAgICAgICBpZiAodGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ3NsYXNoJyB8fCB0aGlzLnBsYXllclN0YXRlID09PSAnc2xpZGUnIHx8IHRoaXMucGxheWVyU3RhdGUgPT09ICd0cmlwJykge1xuICAgICAgICAgIHRoaXMucGxheWVyU3RhdGUgPSB0aGlzLmhvbGRpbmdEZWZsZWN0IHx8IHRoaXMua2V5SG9sZERlZmxlY3QgPyAnZGVmbGVjdCcgOiAncnVuJztcbiAgICAgICAgICB0aGlzLnBsYXlQbGF5ZXJBbmltKHRoaXMucGxheWVyU3RhdGUgPT09ICdkZWZsZWN0JyA/ICdheWFtZV9zcGluJyA6ICdheWFtZV9ydW4nLCBmYWxzZSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTbW9vdGhseSByZWNvdmVyIHRyaXAgYmFja3dhcmQgb2Zmc2V0XG4gICAgY29uc3QgdGFyZ2V0T2Zmc2V0WCA9IHRoaXMucGxheWVyU3RhdGUgPT09ICd0cmlwJyA/IC00MiA6IDA7XG4gICAgdGhpcy5wbGF5ZXJPZmZzZXRYID0gUGhhc2VyLk1hdGguTGluZWFyKHRoaXMucGxheWVyT2Zmc2V0WCwgdGFyZ2V0T2Zmc2V0WCwgTWF0aC5taW4oMSwgZHQgKiA4KSk7XG5cbiAgICAvLyBTeW5jIHJ1biBnYWl0IHNwZWVkXG4gICAgaWYgKHRoaXMucGxheWVyU3RhdGUgPT09ICdydW4nICYmIHRoaXMuYW5pbXMuZXhpc3RzKCdheWFtZV9ydW4nKSkge1xuICAgICAgY29uc3QgbWV0YSA9IGdldEFuaW1NZXRhKHRoaXMsICdheWFtZV9ydW4nKTtcbiAgICAgIGNvbnN0IGN5Y2xlID0gbWV0YS5jeWNsZVNlY29uZHMgPz8gMC41MjtcbiAgICAgIGNvbnN0IHN0cmlkZSA9IG1ldGEuc3RyaWRlSGVpZ2h0cyA/PyAxLjg7XG4gICAgICBjb25zdCByYXRlID0gUGhhc2VyLk1hdGguQ2xhbXAoKHNwZWVkICogY3ljbGUpIC8gKHN0cmlkZSAqIDEyNSksIDAuNzUsIDEuOSk7XG4gICAgICB0aGlzLnBsYXllci5hbmltcy50aW1lU2NhbGUgPSByYXRlO1xuICAgIH1cblxuICAgIC8vIEFyZWEgMyBNYW5la2ktTmVrbyBjaGFzZSBvZmZzZXRcbiAgICBpZiAodGhpcy5jdXJyZW50QXJlYSA9PT0gJ2dhdGUnKSB7XG4gICAgICBjb25zdCB0YXJnZXRDYXRPZmZzZXQgPSB0aGlzLnBsYXllclN0YXRlID09PSAndHJpcCcgPyAtMTE1IDogdGhpcy5vdWdpQWN0aXZlID8gLTI1MCA6IC0xNjg7XG4gICAgICB0aGlzLm1hbmVraU9mZnNldFggPSBQaGFzZXIuTWF0aC5MaW5lYXIodGhpcy5tYW5la2lPZmZzZXRYLCB0YXJnZXRDYXRPZmZzZXQsIE1hdGgubWluKDEsIGR0ICogMy4yKSk7XG4gICAgfVxuXG4gICAgLy8gUmVzb2x2ZSBvYnN0YWNsZXNcbiAgICB0aGlzLnVwZGF0ZU9ic3RhY2xlcyhkdCk7XG5cbiAgICAvLyBDaGVjayBHb2FsICg2MHMgb3IgcGFzc2luZyBDYXN0bGUgR2F0ZSlcbiAgICBpZiAodGhpcy5lbGFwc2VkID49IFRPVEFMX1JVTl9TRUNPTkRTIHx8IHRoaXMucnVuRGlzdGFuY2UgPj0gdGhpcy5nYXRlV29ybGRYIC0gNDApIHtcbiAgICAgIHRoaXMuZW50ZXJHb2FsU2VxdWVuY2UoKTtcbiAgICB9XG5cbiAgICAvLyBVcGRhdGUgdmlzdWFscyAmIEhVRFxuICAgIHRoaXMudXBkYXRlVmlzdWFsVHJhbnNmb3JtcyhkdCwgc3BlZWQpO1xuICAgIHRoaXMudXBkYXRlUGV0YWxzKGR0LCB0aGlzLm91Z2lBY3RpdmUgPyAyLjYgOiAxLjApO1xuICAgIHRoaXMudGltZXJUZXh0LnNldFRleHQoTWF0aC5tYXgoMCwgVE9UQUxfUlVOX1NFQ09ORFMgLSB0aGlzLmVsYXBzZWQpLnRvRml4ZWQoMSkpO1xuICAgIHRoaXMuc3luY1dpbmRvd0dhbWUoKTtcbiAgfVxuXG4gIHByaXZhdGUgY2hlY2tJbW1lZGlhdGVTbGFzaEhpdHMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBvYnMgb2YgdGhpcy5vYnN0YWNsZXMpIHtcbiAgICAgIGlmIChvYnMucmVzb2x2ZWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZHggPSBvYnMud29ybGRYIC0gdGhpcy5ydW5EaXN0YW5jZTtcbiAgICAgIGlmIChcbiAgICAgICAgKG9icy5kYXRhLmtpbmQgPT09ICdiYW1ib29fZmVuY2UnIHx8IG9icy5kYXRhLmtpbmQgPT09ICdjYXJnbycgfHwgb2JzLmRhdGEua2luZCA9PT0gJ2NhcnQnKSAmJlxuICAgICAgICBkeCA+PSAtNTUgJiZcbiAgICAgICAgZHggPD0gMTc1XG4gICAgICApIHtcbiAgICAgICAgdGhpcy5zdWNjZWVkT2JzdGFjbGUob2JzLCAnXHU2NUFDXHVGRjAxJyk7XG4gICAgICAgIHRoaXMuc2hhdHRlck9ic3RhY2xlU3ByaXRlKG9icyk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlT2JzdGFjbGVzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IG9icyBvZiB0aGlzLm9ic3RhY2xlcykge1xuICAgICAgY29uc3QgZHggPSBvYnMud29ybGRYIC0gdGhpcy5ydW5EaXN0YW5jZTtcblxuICAgICAgLy8gQW5pbWF0ZSBhbHJlYWR5LWRlZmxlY3RlZCB0aWxlc1xuICAgICAgaWYgKG9icy5zdWJUaWxlcykge1xuICAgICAgICBmb3IgKGNvbnN0IHQgb2Ygb2JzLnN1YlRpbGVzKSB7XG4gICAgICAgICAgaWYgKHQuZGVmbGVjdGVkKSB7XG4gICAgICAgICAgICB0LnNwcml0ZS54ICs9IHQudnggKiBkdDtcbiAgICAgICAgICAgIHQuc3ByaXRlLnkgKz0gdC52eSAqIGR0O1xuICAgICAgICAgICAgdC52eSArPSA5MDAgKiBkdDtcbiAgICAgICAgICAgIHQuc3ByaXRlLnJvdGF0aW9uICs9IHQucm90ICogZHQ7XG4gICAgICAgICAgICB0LnNwcml0ZS5hbHBoYSA9IE1hdGgubWF4KDAsIHQuc3ByaXRlLmFscGhhIC0gZHQgKiAxLjYpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBpZiAob2JzLnJlc29sdmVkKSBjb250aW51ZTtcblxuICAgICAgLy8gT3VnaSBhdXRvLWJyZWFrdGhyb3VnaCFcbiAgICAgIGlmICh0aGlzLm91Z2lBY3RpdmUgJiYgZHggPD0gMTU1ICYmIGR4ID49IC02MCkge1xuICAgICAgICB0aGlzLnNsYXNoQXJjVGltZXIgPSAwLjIyO1xuICAgICAgICB0aGlzLnNsYXNoQXJjQW5nbGUgPSBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oLTAuNCwgMC40KTtcbiAgICAgICAgdGhpcy5zdWNjZWVkT2JzdGFjbGUob2JzLCAnXHU2ODVDXHU4MkIxXHU0RTcxXHU4MjFFXHVGRjAxJyk7XG4gICAgICAgIGlmIChvYnMuZGF0YS5raW5kID09PSAncm9vZl90aWxlJyAmJiBvYnMuc3ViVGlsZXMpIHtcbiAgICAgICAgICBvYnMuc3ViVGlsZXMuZm9yRWFjaCgodCkgPT4ge1xuICAgICAgICAgICAgdC5kZWZsZWN0ZWQgPSB0cnVlO1xuICAgICAgICAgICAgdC52eCA9IDQ4MDtcbiAgICAgICAgICAgIHQudnkgPSAtMzQwO1xuICAgICAgICAgICAgdC5yb3QgPSAxMjtcbiAgICAgICAgICB9KTtcbiAgICAgICAgICBzZngucGxheURlZmxlY3QoKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLnNoYXR0ZXJPYnN0YWNsZVNwcml0ZShvYnMpO1xuICAgICAgICB9XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuXG4gICAgICBjb25zdCBraW5kID0gb2JzLmRhdGEua2luZDtcblxuICAgICAgLy8gMS4gU2xhc2hhYmxlIG9ic3RhY2xlcyAoYmFtYm9vX2ZlbmNlLCBjYXJnbywgY2FydClcbiAgICAgIGlmIChraW5kID09PSAnYmFtYm9vX2ZlbmNlJyB8fCBraW5kID09PSAnY2FyZ28nIHx8IGtpbmQgPT09ICdjYXJ0Jykge1xuICAgICAgICBpZiAodGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ3NsYXNoJyAmJiBkeCA+PSAtNTUgJiYgZHggPD0gMTc1KSB7XG4gICAgICAgICAgdGhpcy5zdWNjZWVkT2JzdGFjbGUob2JzLCAnXHU2NUFDXHVGRjAxJyk7XG4gICAgICAgICAgdGhpcy5zaGF0dGVyT2JzdGFjbGVTcHJpdGUob2JzKTtcbiAgICAgICAgICBjb250aW51ZTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoZHggPCAzNCAmJiBkeCA+IC00MiAmJiB0aGlzLnBsYXllck9mZnNldFkgPiAtNjgpIHtcbiAgICAgICAgICB0aGlzLnRyaWdnZXJUcmlwKG9icyk7XG4gICAgICAgIH0gZWxzZSBpZiAoZHggPCAtNDUpIHtcbiAgICAgICAgICAvLyBDbGVhcmVkIGJ5IGp1bXBpbmcgb3ZlclxuICAgICAgICAgIHRoaXMuc3VjY2VlZE9ic3RhY2xlKG9icywgJ1x1NTZERVx1OTA3Rlx1RkYwMScpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIDIuIFdhbGwgKFx1NEUwQVx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRiBcdTY4RDJcdTlBRDhcdThERjNcdTMwNzMpXG4gICAgICBlbHNlIGlmIChraW5kID09PSAnd2FsbCcpIHtcbiAgICAgICAgaWYgKGR4IDwgMzYgJiYgZHggPiAtNDQpIHtcbiAgICAgICAgICBpZiAodGhpcy5wbGF5ZXJPZmZzZXRZIDwgLTUyIHx8IHRoaXMucGxheWVyU3RhdGUgPT09ICd2YXVsdCcpIHtcbiAgICAgICAgICAgIGlmIChkeCA8IC0xMCkge1xuICAgICAgICAgICAgICB0aGlzLnN1Y2NlZWRPYnN0YWNsZShvYnMsICdcdThERjNcdThFOERcdUZGMDEnKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdGhpcy50cmlnZ2VyVHJpcChvYnMpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIGlmIChkeCA8PSAtNDQpIHtcbiAgICAgICAgICB0aGlzLnN1Y2NlZWRPYnN0YWNsZShvYnMsICdcdTg5OEJcdTRFOEJcdUZGMDEnKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyAzLiBUYWxsIEJhbWJvbyAoXHU0RTBCXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGIFx1NkVEMVx1MzA4QVx1OEZCQ1x1MzA3RilcbiAgICAgIGVsc2UgaWYgKGtpbmQgPT09ICd0YWxsX2JhbWJvbycpIHtcbiAgICAgICAgaWYgKGR4IDwgMzggJiYgZHggPiAtNDQpIHtcbiAgICAgICAgICBpZiAodGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ3NsaWRlJykge1xuICAgICAgICAgICAgaWYgKGR4IDwgLTEwKSB7XG4gICAgICAgICAgICAgIHRoaXMuc3VjY2VlZE9ic3RhY2xlKG9icywgJ1x1NkVEMVx1MzA4QVx1OEZCQ1x1MzA3Rlx1RkYwMScpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICB0aGlzLnRyaWdnZXJUcmlwKG9icyk7XG4gICAgICAgICAgfVxuICAgICAgICB9IGVsc2UgaWYgKGR4IDw9IC00NCkge1xuICAgICAgICAgIHRoaXMuc3VjY2VlZE9ic3RhY2xlKG9icywgJ1x1ODk4Qlx1NEU4Qlx1RkYwMScpO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIC8vIDQuIFJvb2YgR2FwIChcdThERjNcdThFOEQgKyBcdTdBN0FcdTRFMkRcdTU2REVcdThFRTJcdTY1QUNcdTMwOEFcdTZFREVcdTdBN0FcdTVFRjZcdTk1NzcpXG4gICAgICBlbHNlIGlmIChraW5kID09PSAncm9vZl9nYXAnKSB7XG4gICAgICAgIGNvbnN0IGdhcFcgPSBvYnMuZGF0YS5nYXBXaWR0aCA/PyAxODA7XG4gICAgICAgIC8vIE1pZC1haXIgdGFwIHByb21wdCB3aGVuIGVudGVyaW5nIHdpZGUgZ2FwXG4gICAgICAgIGlmIChvYnMuZGF0YS5uZWVkc0FpclNsYXNoICYmICFvYnMuYWlyQ3VlU2hvd24gJiYgZHggPCA0MCAmJiB0aGlzLnBsYXllck9mZnNldFkgPCAtMTApIHtcbiAgICAgICAgICBvYnMuYWlyQ3VlU2hvd24gPSB0cnVlO1xuICAgICAgICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQodGhpcy5wbGF5ZXIueCArIDIwLCB0aGlzLnBsYXllci55IC0gMTMwICogdGhpcy53b3JsZFNjYWxlLCAnXHU3QTdBXHU0RTJEXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJywgJyNmZmU2NzUnKTtcbiAgICAgICAgfVxuICAgICAgICBpZiAoZHggPCAtMTUgJiYgZHggPiAtKGdhcFcgLSAyNSkpIHtcbiAgICAgICAgICBpZiAodGhpcy5wbGF5ZXJPZmZzZXRZID49IC04KSB7XG4gICAgICAgICAgICAvLyBDbGlwcGVkIGdhcCBlZGdlIC0+IHF1aWNrIGFjcm9iYXRpYyByZWNvdmVyeSB0cmlwXG4gICAgICAgICAgICB0aGlzLnBsYXllck9mZnNldFkgPSAtMTI7XG4gICAgICAgICAgICB0aGlzLnBsYXllclZ5ID0gLTM4MDtcbiAgICAgICAgICAgIHRoaXMudHJpZ2dlclRyaXAob2JzKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoZHggPD0gLShnYXBXIC0gMTApKSB7XG4gICAgICAgICAgdGhpcy5zdWNjZWVkT2JzdGFjbGUob2JzLCBvYnMuZGF0YS5uZWVkc0FpclNsYXNoID8gJ1x1NkVERVx1N0E3QVx1NjIxMFx1NTI5Rlx1RkYwMScgOiAnXHU4REYzXHU4RThEXHVGRjAxJyk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gNS4gRmx5aW5nIFJvb2YgVGlsZXMgKFx1OTU3N1x1NjJCQ1x1MzA1N1x1OTYzMlx1NUZBMSlcbiAgICAgIGVsc2UgaWYgKGtpbmQgPT09ICdyb29mX3RpbGUnICYmIG9icy5zdWJUaWxlcykge1xuICAgICAgICBsZXQgYWxsRGVmbGVjdGVkID0gdHJ1ZTtcbiAgICAgICAgZm9yIChjb25zdCB0IG9mIG9icy5zdWJUaWxlcykge1xuICAgICAgICAgIGlmICh0LmRlZmxlY3RlZCkgY29udGludWU7XG4gICAgICAgICAgY29uc3QgdGlsZUR4ID0gZHggKyB0Lm9mZnNldFg7XG4gICAgICAgICAgaWYgKHRpbGVEeCA8PSAxMTAgJiYgdGlsZUR4ID49IC0zNSkge1xuICAgICAgICAgICAgaWYgKHRoaXMucGxheWVyU3RhdGUgPT09ICdkZWZsZWN0JyB8fCB0aGlzLnBsYXllclN0YXRlID09PSAnYWlyX3NwaW4nIHx8IHRoaXMucGxheWVyU3RhdGUgPT09ICdzbGFzaCcpIHtcbiAgICAgICAgICAgICAgdC5kZWZsZWN0ZWQgPSB0cnVlO1xuICAgICAgICAgICAgICB0LnZ4ID0gNTIwO1xuICAgICAgICAgICAgICB0LnZ5ID0gLTMyMDtcbiAgICAgICAgICAgICAgdC5yb3QgPSAxNDtcbiAgICAgICAgICAgICAgc2Z4LnBsYXlEZWZsZWN0KCk7XG4gICAgICAgICAgICAgIHRoaXMuc3Bhd25TYWt1cmFCdXJzdCh0LnNwcml0ZS54LCB0LnNwcml0ZS55LCA2KTtcbiAgICAgICAgICAgIH0gZWxzZSBpZiAodGlsZUR4IDw9IDI4ICYmIHRpbGVEeCA+PSAtMjgpIHtcbiAgICAgICAgICAgICAgdGhpcy50cmlnZ2VyVHJpcChvYnMpO1xuICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICAgIGFsbERlZmxlY3RlZCA9IGZhbHNlO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSBpZiAodGlsZUR4ID4gMTEwKSB7XG4gICAgICAgICAgICBhbGxEZWZsZWN0ZWQgPSBmYWxzZTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgaWYgKCFvYnMucmVzb2x2ZWQgJiYgYWxsRGVmbGVjdGVkKSB7XG4gICAgICAgICAgdGhpcy5zdWNjZWVkT2JzdGFjbGUob2JzLCAnXHU5NjMyXHU1RkExXHVGRjAxJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHN1Y2NlZWRPYnN0YWNsZShvYnM6IEFjdGl2ZU9ic3RhY2xlLCBjYWxsb3V0OiBzdHJpbmcpOiB2b2lkIHtcbiAgICBpZiAob2JzLnJlc29sdmVkKSByZXR1cm47XG4gICAgb2JzLnJlc29sdmVkID0gdHJ1ZTtcbiAgICBvYnMuY3VlQ29udGFpbmVyPy5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIHRoaXMuY29tYm8gKz0gMTtcbiAgICB0aGlzLmNsZWFyZWRDb3VudCArPSAxO1xuICAgIGlmICh0aGlzLmNvbWJvID4gdGhpcy5tYXhDb21ibykgdGhpcy5tYXhDb21ibyA9IHRoaXMuY29tYm87XG5cbiAgICBjb25zdCBnYWluZWQgPSAxMDAgKyAodGhpcy5jb21ibyAtIDEpICogMjA7XG4gICAgdGhpcy5zY29yZSArPSBnYWluZWQ7XG4gICAgdGhpcy5zY29yZVRleHQuc2V0VGV4dChgJHt0aGlzLnNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9IFx1NzBCOWApO1xuICAgIHRoaXMuY29tYm9UZXh0LnNldFRleHQodGhpcy5jb21ibyA+PSAyID8gYCR7dGhpcy5jb21ib30gXHU5MDIzXHU3RDlBXHVGRjAxYCA6ICcnKTtcblxuICAgIHNmeC5wbGF5Q2xlYXZlKHRoaXMuY29tYm8pO1xuICAgIHRoaXMuaGl0c3RvcFRpbWVyID0gMC4wMjU7XG4gICAgdGhpcy5jYW1lcmFzLm1haW4uc2hha2UoOTAsIDAuMDA0KTtcblxuICAgIC8vIEZsb2F0aW5nIHNjb3JlICYgY2FsbG91dFxuICAgIGNvbnN0IGZ4WCA9IHRoaXMucGxheWVyLnggKyA1NiAqIHRoaXMud29ybGRTY2FsZTtcbiAgICBjb25zdCBmeFkgPSB0aGlzLnBsYXllci55IC0gOTYgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgdGhpcy5zcGF3bkZsb2F0aW5nVGV4dChmeFgsIGZ4WSwgYCR7Y2FsbG91dH0gKyR7Z2FpbmVkfWAsICcjZmZlNzg1Jyk7XG5cbiAgICAvLyBGaWxsIFx1ODJCMVx1NTQzOVx1OTZFQVx1MzBCMlx1MzBGQ1x1MzBCOCAoNSBjb25zZWN1dGl2ZSBzdWNjZXNzZXMgLT4gQ3V0LWluICYgT3VnaSEpXG4gICAgaWYgKCF0aGlzLm91Z2lBY3RpdmUpIHtcbiAgICAgIHRoaXMuZ2F1Z2UgPSBNYXRoLm1pbig1LCB0aGlzLmdhdWdlICsgMSk7XG4gICAgICB0aGlzLnVwZGF0ZUdhdWdlSHVkKCk7XG4gICAgICBpZiAodGhpcy5nYXVnZSA+PSA1KSB7XG4gICAgICAgIHRoaXMudHJpZ2dlckN1dEluKCk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBzaGF0dGVyT2JzdGFjbGVTcHJpdGUob2JzOiBBY3RpdmVPYnN0YWNsZSk6IHZvaWQge1xuICAgIGNvbnN0IHNwID0gb2JzLnNwcml0ZTtcbiAgICBpZiAoIXNwKSByZXR1cm47XG4gICAgb2JzLnNoYXR0ZXJpbmcgPSB0cnVlO1xuICAgIHRoaXMuc3Bhd25TYWt1cmFCdXJzdChzcC54LCBzcC55IC0gNDUgKiB0aGlzLndvcmxkU2NhbGUsIDEyKTtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogc3AsXG4gICAgICB4OiBzcC54ICsgMTEwICogdGhpcy53b3JsZFNjYWxlLFxuICAgICAgeTogc3AueSAtIDY1ICogdGhpcy53b3JsZFNjYWxlLFxuICAgICAgYW5nbGU6IDUyLFxuICAgICAgYWxwaGE6IDAsXG4gICAgICBkdXJhdGlvbjogMjgwLFxuICAgICAgZWFzZTogJ0N1YmljLmVhc2VPdXQnLFxuICAgICAgb25Db21wbGV0ZTogKCkgPT4ge1xuICAgICAgICBvYnMuc2hhdHRlckRvbmUgPSB0cnVlO1xuICAgICAgICBpZiAoc3AuYWN0aXZlKSBzcC5zZXRWaXNpYmxlKGZhbHNlKTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJUcmlwKG9iczogQWN0aXZlT2JzdGFjbGUpOiB2b2lkIHtcbiAgICBpZiAob2JzLnJlc29sdmVkKSByZXR1cm47XG4gICAgb2JzLnJlc29sdmVkID0gdHJ1ZTtcbiAgICBvYnMuaGl0ID0gdHJ1ZTtcbiAgICBvYnMuY3VlQ29udGFpbmVyPy5zZXRWaXNpYmxlKGZhbHNlKTtcblxuICAgIGlmICh0aGlzLmludnVsblRpbWVyID4gMCB8fCB0aGlzLm91Z2lBY3RpdmUpIHJldHVybjtcblxuICAgIHRoaXMuY29tYm8gPSAwO1xuICAgIHRoaXMuZ2F1Z2UgPSAwO1xuICAgIHRoaXMuY29tYm9UZXh0LnNldFRleHQoJycpO1xuICAgIHRoaXMudXBkYXRlR2F1Z2VIdWQoKTtcblxuICAgIHRoaXMucGxheWVyU3RhdGUgPSAndHJpcCc7XG4gICAgdGhpcy5hY3Rpb25UaW1lciA9IDAuNTU7XG4gICAgdGhpcy5pbnZ1bG5UaW1lciA9IDAuODU7XG4gICAgdGhpcy5ob2xkaW5nRGVmbGVjdCA9IGZhbHNlO1xuICAgIHRoaXMucGxheVBsYXllckFuaW0oJ2F5YW1lX3RyaXAnLCBmYWxzZSwgMS4wKTtcblxuICAgIHNmeC5wbGF5VHJpcCgpO1xuICAgIHRoaXMuY2FtZXJhcy5tYWluLnNoYWtlKDE3MCwgMC4wMTEpO1xuICAgIHRoaXMuc3Bhd25GbG9hdGluZ1RleHQodGhpcy5wbGF5ZXIueCwgdGhpcy5wbGF5ZXIueSAtIDEwMCAqIHRoaXMud29ybGRTY2FsZSwgJ1x1MzA2NFx1MzA3RVx1MzA1QVx1MzA0RFx1RkYwMScsICcjZmY4YWEzJyk7XG5cbiAgICAvLyBGbGFzaCByZWQtd2hpdGUgYnJpZWZseSB1c2luZyBQaGFzZXIgNCBUaW50TW9kZXMuRklMTCBzYWZlbHlcbiAgICB0aGlzLnBsYXllci5zZXRUaW50KDB4ZmY5OWFhKS5zZXRUaW50TW9kZShQaGFzZXIuVGludE1vZGVzLkZJTEwpO1xuICAgIHRoaXMudGltZS5kZWxheWVkQ2FsbCgxMjAsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnBsYXllcj8uYWN0aXZlKSB7XG4gICAgICAgIHRoaXMucGxheWVyLmNsZWFyVGludCgpLnNldFRpbnRNb2RlKFBoYXNlci5UaW50TW9kZXMuTVVMVElQTFkpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyQ3V0SW4oKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW5TdGF0ZSA9ICdjdXRpbic7XG4gICAgdGhpcy5jdXRpblRpbWVyID0gMS4yNTtcbiAgICB0aGlzLmN1dGluR3JvdXAuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICBzZngucGxheUN1dEluKCk7XG5cbiAgICBjb25zdCBhcnQgPSB0aGlzLmN1dGluR3JvdXAuZ2V0QnlOYW1lKCdjdXRpbkFydCcpIGFzIFBoYXNlci5HYW1lT2JqZWN0cy5JbWFnZSB8IG51bGw7XG4gICAgaWYgKGFydCkge1xuICAgICAgY29uc3QgdGFyZ2V0WCA9IHRoaXMudmlld1cgLyAyO1xuICAgICAgYXJ0LnggPSB0YXJnZXRYIC0gOTA7XG4gICAgICBhcnQuYWxwaGEgPSAwO1xuICAgICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgICAgdGFyZ2V0czogYXJ0LFxuICAgICAgICB4OiB0YXJnZXRYLFxuICAgICAgICBhbHBoYTogMSxcbiAgICAgICAgZHVyYXRpb246IDIyMCxcbiAgICAgICAgZWFzZTogJ0JhY2suZWFzZU91dCcsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGVudGVyR29hbFNlcXVlbmNlKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuU3RhdGUgPSAnZ29hbCc7XG4gICAgdGhpcy5nb2FsVGltZXIgPSAwO1xuICAgIHRoaXMub3VnaUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMub3VnaUJhckJnLnNldFZpc2libGUoZmFsc2UpO1xuICAgIHRoaXMub3VnaUJhckZpbGwuc2V0VmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy5wbGF5ZXJTdGF0ZSA9ICdnb2FsJztcbiAgICB0aGlzLnBsYXllck9mZnNldFkgPSAwO1xuICAgIHRoaXMucGxheWVyVnkgPSAwO1xuXG4gICAgLy8gQXlhbWUgdHVybnMgYmFjayB0b3dhcmQgdGhlIGdpYW50IE1hbmVraS1OZWtvIVxuICAgIHRoaXMucGxheWVyLnNldEZsaXBYKHRydWUpO1xuICAgIHRoaXMucGxheVBsYXllckFuaW0oJ2F5YW1lX3J1bicsIGZhbHNlLCAwLjI1KTtcbiAgICB0aGlzLnBsYXllci5hbmltcy5zdG9wKCk7XG5cbiAgICB0aGlzLmdvYWxCdWJibGUuc2V0VmlzaWJsZSh0cnVlKTtcbiAgICB0aGlzLmdvYWxCdWJibGUuc2V0U2NhbGUoMC42KTtcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdGhpcy5nb2FsQnViYmxlLFxuICAgICAgc2NhbGU6IE1hdGgubWluKDEsICh0aGlzLnZpZXdXIC0gMzIpIC8gNDIwKSxcbiAgICAgIGR1cmF0aW9uOiAyODAsXG4gICAgICBlYXNlOiAnQmFjay5lYXNlT3V0JyxcbiAgICB9KTtcblxuICAgIHNmeC5wbGF5R29hbCgpO1xuICAgIHRoaXMuc3Bhd25TYWt1cmFCdXJzdCh0aGlzLnZpZXdXIC8gMiwgdGhpcy5ncm91bmRZIC0gMTIwICogdGhpcy53b3JsZFNjYWxlLCAyNik7XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaFRvUmVzdWx0KCk6IHZvaWQge1xuICAgIGNvbnN0IHsgaXNOZXdSZWNvcmQsIGJlc3RTY29yZSB9ID0gcmVjb3JkUnVuU2NvcmUodGhpcy5zY29yZSk7XG4gICAgY29uc3QgcmVzdWx0OiBSdW5SZXN1bHQgPSB7XG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGJlc3RTY29yZSxcbiAgICAgIGlzTmV3UmVjb3JkLFxuICAgICAgbWF4Q29tYm86IHRoaXMubWF4Q29tYm8sXG4gICAgICBjbGVhcmVkQ291bnQ6IHRoaXMuY2xlYXJlZENvdW50LFxuICAgICAgb3VnaUNvdW50OiB0aGlzLm91Z2lDb3VudCxcbiAgICAgIGZpbmlzaGVkOiB0cnVlLFxuICAgIH07XG4gICAgdGhpcy5zY2VuZS5zdGFydCgnUmVzdWx0U2NlbmUnLCByZXN1bHQpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVHYXVnZUh1ZCgpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDU7IGkrKykge1xuICAgICAgY29uc3QgbGl0ID0gaSA8IHRoaXMuZ2F1Z2U7XG4gICAgICB0aGlzLmdhdWdlUGV0YWxzW2ldLnNldEZpbGxTdHlsZShsaXQgPyAweGZmOGVjNCA6IDB4NDUyNzU0LCBsaXQgPyAxIDogMC44NSk7XG4gICAgICB0aGlzLmdhdWdlUGV0YWxzW2ldLnNldFNjYWxlKGxpdCA/IDEuMTUgOiAxLjApO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlVmlzdWFsVHJhbnNmb3JtcyhkdDogbnVtYmVyLCBzcGVlZDogbnVtYmVyKTogdm9pZCB7XG4gICAgLy8gU2Nyb2xsIHBhcmFsbGF4IGxheWVyc1xuICAgIGNvbnN0IGRpc3REZWx0YSA9IHNwZWVkICogZHQ7XG4gICAgdGhpcy5iZ1NreS50aWxlUG9zaXRpb25YICs9IGRpc3REZWx0YSAqIDAuMDU7XG4gICAgdGhpcy5iZ01hY2hpeWEudGlsZVBvc2l0aW9uWCArPSBkaXN0RGVsdGEgKiAwLjI0O1xuICAgIHRoaXMuZ3JvdW5kQ29iYmxlLnRpbGVQb3NpdGlvblggKz0gZGlzdERlbHRhICogMC45MjtcbiAgICB0aGlzLmdyb3VuZFJvb2YudGlsZVBvc2l0aW9uWCArPSBkaXN0RGVsdGEgKiAwLjkyO1xuXG4gICAgLy8gUG9zaXRpb24gcGxheWVyXG4gICAgY29uc3QgcHggPSB0aGlzLnBsYXllckJhc2VYICsgdGhpcy5wbGF5ZXJPZmZzZXRYICogdGhpcy53b3JsZFNjYWxlO1xuICAgIGNvbnN0IHB5ID0gdGhpcy5ncm91bmRZICsgdGhpcy5wbGF5ZXJPZmZzZXRZICogdGhpcy53b3JsZFNjYWxlO1xuICAgIHRoaXMucGxheWVyLnNldFBvc2l0aW9uKHB4LCBweSk7XG5cbiAgICAvLyBQb3NpdGlvbiBHaWFudCBNYW5la2ktTmVrbyBpbiBBcmVhIDNcbiAgICBpZiAodGhpcy5tYW5la2kudmlzaWJsZSkge1xuICAgICAgY29uc3QgbXggPSB0aGlzLnBsYXllckJhc2VYICsgdGhpcy5tYW5la2lPZmZzZXRYICogdGhpcy53b3JsZFNjYWxlO1xuICAgICAgdGhpcy5tYW5la2kuc2V0UG9zaXRpb24obXgsIHRoaXMuZ3JvdW5kWSArIDYgKiB0aGlzLndvcmxkU2NhbGUpO1xuICAgIH1cblxuICAgIC8vIFBvc2l0aW9uIENhc3RsZSBHYXRlXG4gICAgaWYgKHRoaXMuY2FzdGxlR2F0ZSkge1xuICAgICAgY29uc3QgZ2F0ZVNjcmVlblggPSB0aGlzLnBsYXllckJhc2VYICsgKHRoaXMuZ2F0ZVdvcmxkWCAtIHRoaXMucnVuRGlzdGFuY2UpICogdGhpcy53b3JsZFNjYWxlO1xuICAgICAgdGhpcy5jYXN0bGVHYXRlLnNldFBvc2l0aW9uKGdhdGVTY3JlZW5YLCB0aGlzLmdyb3VuZFkgKyAxNCAqIHRoaXMud29ybGRTY2FsZSk7XG4gICAgICB0aGlzLmNhc3RsZUdhdGUuc2V0VmlzaWJsZShnYXRlU2NyZWVuWCA8IHRoaXMudmlld1cgKyA0MjAgJiYgZ2F0ZVNjcmVlblggPiAtNDIwKTtcbiAgICB9XG5cbiAgICAvLyBQb3NpdGlvbiBvYnN0YWNsZXMsIHJvb2YgZ2FwcywgYW5kIGFjdGlvbiBjdWUgYmFkZ2VzXG4gICAgdGhpcy5nYXBNYXNrR3JhcGhpY3MuY2xlYXIoKTtcbiAgICBjb25zdCBib2IgPSBNYXRoLnNpbih0aGlzLnRpbWUubm93ICogMC4wMDkpICogNTtcblxuICAgIGZvciAoY29uc3Qgb2JzIG9mIHRoaXMub2JzdGFjbGVzKSB7XG4gICAgICBjb25zdCBkeCA9IG9icy53b3JsZFggLSB0aGlzLnJ1bkRpc3RhbmNlO1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLnBsYXllckJhc2VYICsgZHggKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICBjb25zdCBvblNjcmVlbiA9IHN4ID4gLTI2MCAmJiBzeCA8IHRoaXMudmlld1cgKyAzMjA7XG5cbiAgICAgIGlmIChvYnMuZGF0YS5raW5kID09PSAncm9vZl9nYXAnKSB7XG4gICAgICAgIGNvbnN0IGdhcFcgPSAob2JzLmRhdGEuZ2FwV2lkdGggPz8gMTgwKSAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgICAgaWYgKG9uU2NyZWVuICYmIHRoaXMuY3VycmVudEFyZWEgPT09ICdyb29mJykge1xuICAgICAgICAgIC8vIERyYXcgZGVlcCB0d2lsaWdodCBkcm9wIGNoYXNtIG92ZXIgcm9vZiB0aWxlIHN0cmlwXG4gICAgICAgICAgdGhpcy5nYXBNYXNrR3JhcGhpY3MuZmlsbFN0eWxlKDB4MWIwZTJhLCAxKTtcbiAgICAgICAgICB0aGlzLmdhcE1hc2tHcmFwaGljcy5maWxsUmVjdChzeCwgdGhpcy5ncm91bmRZIC0gNiwgZ2FwVywgdGhpcy52aWV3SCAtIHRoaXMuZ3JvdW5kWSArIDIwKTtcbiAgICAgICAgICB0aGlzLmdhcE1hc2tHcmFwaGljcy5saW5lU3R5bGUoMywgMHhmZmM2ZGYsIDAuNik7XG4gICAgICAgICAgdGhpcy5nYXBNYXNrR3JhcGhpY3MubGluZUJldHdlZW4oc3gsIHRoaXMuZ3JvdW5kWSAtIDQsIHN4LCB0aGlzLnZpZXdIKTtcbiAgICAgICAgICB0aGlzLmdhcE1hc2tHcmFwaGljcy5saW5lQmV0d2VlbihzeCArIGdhcFcsIHRoaXMuZ3JvdW5kWSAtIDQsIHN4ICsgZ2FwVywgdGhpcy52aWV3SCk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG9icy5jdWVDb250YWluZXIpIHtcbiAgICAgICAgICBvYnMuY3VlQ29udGFpbmVyLnNldFZpc2libGUoIW9icy5yZXNvbHZlZCAmJiBvblNjcmVlbiAmJiBzeCA+IHRoaXMucGxheWVyQmFzZVggLSAzMCk7XG4gICAgICAgICAgb2JzLmN1ZUNvbnRhaW5lci5zZXRQb3NpdGlvbihzeCArIGdhcFcgKiAwLjM1LCB0aGlzLmdyb3VuZFkgLSAxMjUgKiB0aGlzLndvcmxkU2NhbGUgKyBib2IpO1xuICAgICAgICAgIG9icy5jdWVDb250YWluZXIuc2V0U2NhbGUoUGhhc2VyLk1hdGguQ2xhbXAodGhpcy53b3JsZFNjYWxlICogMS4xNSwgMC43OCwgMS4wNSkpO1xuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKG9icy5kYXRhLmtpbmQgPT09ICdyb29mX3RpbGUnICYmIG9icy5zdWJUaWxlcykge1xuICAgICAgICBjb25zdCBmbHlZID0gdGhpcy5ncm91bmRZIC0gNzggKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICAgIGZvciAoY29uc3QgdCBvZiBvYnMuc3ViVGlsZXMpIHtcbiAgICAgICAgICBpZiAoIXQuZGVmbGVjdGVkKSB7XG4gICAgICAgICAgICBjb25zdCB0c3ggPSB0aGlzLnBsYXllckJhc2VYICsgKGR4ICsgdC5vZmZzZXRYKSAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgICAgICAgIHQuc3ByaXRlLnNldFBvc2l0aW9uKHRzeCwgZmx5WSk7XG4gICAgICAgICAgICB0LnNwcml0ZS5zZXRTY2FsZSh0aGlzLndvcmxkU2NhbGUgKiAwLjQyKTtcbiAgICAgICAgICAgIHQuc3ByaXRlLnJvdGF0aW9uIC09IGR0ICogMTE7XG4gICAgICAgICAgICB0LnNwcml0ZS5zZXRWaXNpYmxlKHRzeCA+IC0xMjAgJiYgdHN4IDwgdGhpcy52aWV3VyArIDE4MCk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGlmIChvYnMuY3VlQ29udGFpbmVyKSB7XG4gICAgICAgICAgb2JzLmN1ZUNvbnRhaW5lci5zZXRWaXNpYmxlKCFvYnMucmVzb2x2ZWQgJiYgb25TY3JlZW4gJiYgc3ggPiB0aGlzLnBsYXllckJhc2VYIC0gMjApO1xuICAgICAgICAgIG9icy5jdWVDb250YWluZXIuc2V0UG9zaXRpb24oc3ggKyAzNiAqIHRoaXMud29ybGRTY2FsZSwgZmx5WSAtIDcyICogdGhpcy53b3JsZFNjYWxlICsgYm9iKTtcbiAgICAgICAgICBvYnMuY3VlQ29udGFpbmVyLnNldFNjYWxlKFBoYXNlci5NYXRoLkNsYW1wKHRoaXMud29ybGRTY2FsZSAqIDEuMTUsIDAuNzgsIDEuMDUpKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChvYnMuc3ByaXRlKSB7XG4gICAgICAgIGlmICghb2JzLnNoYXR0ZXJpbmcpIHtcbiAgICAgICAgICBvYnMuc3ByaXRlLnNldFBvc2l0aW9uKHN4LCB0aGlzLmdyb3VuZFkgKyA2ICogdGhpcy53b3JsZFNjYWxlKTtcbiAgICAgICAgICBjb25zdCBzY2FsZUJ5S2luZDogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHtcbiAgICAgICAgICAgIGJhbWJvb19mZW5jZTogMC41NixcbiAgICAgICAgICAgIGNhcmdvOiAwLjU0LFxuICAgICAgICAgICAgd2FsbDogMC40NixcbiAgICAgICAgICAgIHRhbGxfYmFtYm9vOiAwLjU2LFxuICAgICAgICAgICAgY2FydDogMC41MixcbiAgICAgICAgICB9O1xuICAgICAgICAgIG9icy5zcHJpdGUuc2V0U2NhbGUodGhpcy53b3JsZFNjYWxlICogKHNjYWxlQnlLaW5kW29icy5kYXRhLmtpbmRdID8/IDAuNTQpKTtcbiAgICAgICAgICBvYnMuc3ByaXRlLnNldFZpc2libGUob25TY3JlZW4pO1xuICAgICAgICB9XG4gICAgICAgIGlmIChvYnMuY3VlQ29udGFpbmVyKSB7XG4gICAgICAgICAgY29uc3QgY3VlT2Zmc2V0WSA9IG9icy5kYXRhLmtpbmQgPT09ICd3YWxsJyB8fCBvYnMuZGF0YS5raW5kID09PSAndGFsbF9iYW1ib28nID8gMjEwIDogMTUyO1xuICAgICAgICAgIG9icy5jdWVDb250YWluZXIuc2V0VmlzaWJsZSghb2JzLnJlc29sdmVkICYmIG9uU2NyZWVuICYmIHN4ID4gdGhpcy5wbGF5ZXJCYXNlWCAtIDI1KTtcbiAgICAgICAgICBvYnMuY3VlQ29udGFpbmVyLnNldFBvc2l0aW9uKHN4LCB0aGlzLmdyb3VuZFkgLSBjdWVPZmZzZXRZICogdGhpcy53b3JsZFNjYWxlICsgYm9iKTtcbiAgICAgICAgICBvYnMuY3VlQ29udGFpbmVyLnNldFNjYWxlKFBoYXNlci5NYXRoLkNsYW1wKHRoaXMud29ybGRTY2FsZSAqIDEuMTUsIDAuNzgsIDEuMDUpKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuY2xlYW51cE9mZnNjcmVlbk9ic3RhY2xlcygpO1xuXG4gICAgLy8gRHJhdyBjdXN0b20gVkZYOiBHb2xkZW4gU2xhc2ggQXJjLCBQb2xlLVZhdWx0IFBsYW50ZWQgTmFnaW5hdGEsIERlZmxlY3QgUmluZywgT3VnaSBBdXJhXG4gICAgdGhpcy52ZnhHcmFwaGljcy5jbGVhcigpO1xuXG4gICAgLy8gMS4gR29sZGVuIFNsYXNoIEFyYyAoXHU5MUQxXHUzMDZFXHU2NUFDXHU2NDgzXHU1RjI3KVxuICAgIGlmICh0aGlzLnNsYXNoQXJjVGltZXIgPiAwKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IFBoYXNlci5NYXRoLkNsYW1wKHRoaXMuc2xhc2hBcmNUaW1lciAvIDAuMjQsIDAsIDEpO1xuICAgICAgY29uc3QgciA9ICh0aGlzLm91Z2lBY3RpdmUgPyAxMzIgOiA5OCkgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICBjb25zdCBjeCA9IHRoaXMucGxheWVyLnggKyAyOCAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgIGNvbnN0IGN5ID0gdGhpcy5wbGF5ZXIueSAtIDU0ICogdGhpcy53b3JsZFNjYWxlO1xuXG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLmxpbmVTdHlsZSgxOCAqIHRoaXMud29ybGRTY2FsZSAqIGFscGhhLCAweGZmYzgzZCwgYWxwaGEgKiAwLjQ1KTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3MuYmVnaW5QYXRoKCk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLmFyYyhjeCwgY3ksIHIsIC0xLjI1ICsgdGhpcy5zbGFzaEFyY0FuZ2xlLCAxLjA1ICsgdGhpcy5zbGFzaEFyY0FuZ2xlLCBmYWxzZSk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLnN0cm9rZVBhdGgoKTtcblxuICAgICAgdGhpcy52ZnhHcmFwaGljcy5saW5lU3R5bGUoNyAqIHRoaXMud29ybGRTY2FsZSAqIGFscGhhLCAweGZmZjhkMSwgYWxwaGEpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3MuYXJjKGN4LCBjeSwgciAqIDAuOTYsIC0xLjE1ICsgdGhpcy5zbGFzaEFyY0FuZ2xlLCAwLjk1ICsgdGhpcy5zbGFzaEFyY0FuZ2xlLCBmYWxzZSk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLnN0cm9rZVBhdGgoKTtcbiAgICB9XG5cbiAgICAvLyAyLiBQb2xlLVZhdWx0IFBsYW50ZWQgTmFnaW5hdGEgQW5jaG9yIChcdTc3RjNcdTdBODFcdTMwNERcdTMwOTJcdTU3MzBcdTk3NjJcdTMwNkJcdTU2RkFcdTVCOUFcdTMwNTdcdTUyNERcdTY1QjlcdTU2REVcdThFRTIpXG4gICAgaWYgKHRoaXMudmF1bHRQb2xlVGltZXIgPiAwICYmIHRoaXMudmF1bHRQb2xlWCAhPT0gbnVsbCkge1xuICAgICAgY29uc3QgcG9sZVNjcmVlblggPSB0aGlzLnBsYXllckJhc2VYICsgKHRoaXMudmF1bHRQb2xlWCAtIHRoaXMucnVuRGlzdGFuY2UpICogdGhpcy53b3JsZFNjYWxlO1xuICAgICAgY29uc3QgYWxwaGEgPSBQaGFzZXIuTWF0aC5DbGFtcCh0aGlzLnZhdWx0UG9sZVRpbWVyIC8gMC4yMiwgMCwgMSk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLmxpbmVTdHlsZSg1ICogdGhpcy53b3JsZFNjYWxlLCAweDVjMzMxNywgYWxwaGEpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5saW5lQmV0d2Vlbihwb2xlU2NyZWVuWCwgdGhpcy5ncm91bmRZLCB0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55IC0gNDAgKiB0aGlzLndvcmxkU2NhbGUpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5maWxsU3R5bGUoMHhmZmRmNzgsIGFscGhhKTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3MuZmlsbENpcmNsZShwb2xlU2NyZWVuWCwgdGhpcy5ncm91bmRZLCA4ICogdGhpcy53b3JsZFNjYWxlKTtcbiAgICB9XG5cbiAgICAvLyAzLiBTcGluIERlZmxlY3QgUmluZyAoXHU4NTk5XHU1MjAwXHU1NkRFXHU4RUUyXHU5NjMyXHU1RkExKVxuICAgIGlmICh0aGlzLnBsYXllclN0YXRlID09PSAnZGVmbGVjdCcgfHwgdGhpcy5wbGF5ZXJTdGF0ZSA9PT0gJ2Fpcl9zcGluJykge1xuICAgICAgY29uc3QgY3ggPSB0aGlzLnBsYXllci54ICsgMjQgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICBjb25zdCBjeSA9IHRoaXMucGxheWVyLnkgLSA1NCAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgIGNvbnN0IHNwaW4gPSB0aGlzLnRpbWUubm93ICogMC4wMjU7XG4gICAgICBjb25zdCByID0gNjQgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLmxpbmVTdHlsZSg1ICogdGhpcy53b3JsZFNjYWxlLCAweGZmZDc3MywgMC44NSk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLmJlZ2luUGF0aCgpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5hcmMoY3gsIGN5LCByLCBzcGluLCBzcGluICsgTWF0aC5QSSAqIDEuNDUsIGZhbHNlKTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3Muc3Ryb2tlUGF0aCgpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5saW5lU3R5bGUoMyAqIHRoaXMud29ybGRTY2FsZSwgMHhmZmIzZGMsIDAuNzUpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5iZWdpblBhdGgoKTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3MuYXJjKGN4LCBjeSwgciAqIDAuNzgsIC1zcGluLCAtc3BpbiArIE1hdGguUEkgKiAxLjI1LCBmYWxzZSk7XG4gICAgICB0aGlzLnZmeEdyYXBoaWNzLnN0cm9rZVBhdGgoKTtcbiAgICB9XG5cbiAgICAvLyA0LiBPdWdpIEdvbGRlbi1TYWt1cmEgQXVyYSAoXHU1OTY1XHU3RkE5XHUzMDBFXHU2ODVDXHU4MkIxXHU0RTcxXHU4MjFFXHUzMDBGKVxuICAgIGlmICh0aGlzLm91Z2lBY3RpdmUpIHtcbiAgICAgIGNvbnN0IGN4ID0gdGhpcy5wbGF5ZXIueCArIDggKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICBjb25zdCBjeSA9IHRoaXMucGxheWVyLnkgLSA1NCAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgIGNvbnN0IHB1bHNlID0gNzQgKyBNYXRoLnNpbih0aGlzLnRpbWUubm93ICogMC4wMikgKiAxMDtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3MubGluZVN0eWxlKDYgKiB0aGlzLndvcmxkU2NhbGUsIDB4ZmZkNzZlLCAwLjcyKTtcbiAgICAgIHRoaXMudmZ4R3JhcGhpY3Muc3Ryb2tlQ2lyY2xlKGN4LCBjeSwgcHVsc2UgKiB0aGlzLndvcmxkU2NhbGUpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5saW5lU3R5bGUoMyAqIHRoaXMud29ybGRTY2FsZSwgMHhmZjk0Y2IsIDAuNjUpO1xuICAgICAgdGhpcy52ZnhHcmFwaGljcy5zdHJva2VDaXJjbGUoY3gsIGN5LCAocHVsc2UgKyAxNikgKiB0aGlzLndvcmxkU2NhbGUpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZGVzdHJveU9ic3RhY2xlRW50aXR5KG9iczogQWN0aXZlT2JzdGFjbGUpOiB2b2lkIHtcbiAgICBpZiAob2JzLnNwcml0ZSkge1xuICAgICAgdGhpcy50d2VlbnMua2lsbFR3ZWVuc09mKG9icy5zcHJpdGUpO1xuICAgICAgb2JzLnNwcml0ZS5kZXN0cm95KCk7XG4gICAgICBvYnMuc3ByaXRlID0gdW5kZWZpbmVkO1xuICAgIH1cbiAgICBpZiAob2JzLmN1ZUNvbnRhaW5lcikge1xuICAgICAgb2JzLmN1ZUNvbnRhaW5lci5kZXN0cm95KHRydWUpO1xuICAgICAgb2JzLmN1ZUNvbnRhaW5lciA9IHVuZGVmaW5lZDtcbiAgICB9XG4gICAgaWYgKG9icy5nYXBHcmFwaGljKSB7XG4gICAgICBvYnMuZ2FwR3JhcGhpYy5kZXN0cm95KCk7XG4gICAgICBvYnMuZ2FwR3JhcGhpYyA9IHVuZGVmaW5lZDtcbiAgICB9XG4gICAgaWYgKG9icy5zdWJUaWxlcykge1xuICAgICAgZm9yIChjb25zdCB0IG9mIG9icy5zdWJUaWxlcykge1xuICAgICAgICB0LnNwcml0ZS5kZXN0cm95KCk7XG4gICAgICB9XG4gICAgICBvYnMuc3ViVGlsZXMgPSB1bmRlZmluZWQ7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBjbGVhbnVwT2Zmc2NyZWVuT2JzdGFjbGVzKCk6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSB0aGlzLm9ic3RhY2xlcy5sZW5ndGggLSAxOyBpID49IDA7IGktLSkge1xuICAgICAgY29uc3Qgb2JzID0gdGhpcy5vYnN0YWNsZXNbaV07XG4gICAgICBjb25zdCBkeCA9IG9icy53b3JsZFggLSB0aGlzLnJ1bkRpc3RhbmNlO1xuICAgICAgY29uc3Qgc3ggPSB0aGlzLnBsYXllckJhc2VYICsgZHggKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICBsZXQgc2hvdWxkUmVtb3ZlID0gZmFsc2U7XG5cbiAgICAgIGlmIChvYnMuc2hhdHRlckRvbmUpIHtcbiAgICAgICAgc2hvdWxkUmVtb3ZlID0gdHJ1ZTtcbiAgICAgIH0gZWxzZSBpZiAob2JzLmRhdGEua2luZCA9PT0gJ3Jvb2ZfZ2FwJykge1xuICAgICAgICBjb25zdCBnYXBXID0gKG9icy5kYXRhLmdhcFdpZHRoID8/IDE4MCkgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICAgIHNob3VsZFJlbW92ZSA9IHN4ICsgZ2FwVyA8IC0yMjA7XG4gICAgICB9IGVsc2UgaWYgKG9icy5kYXRhLmtpbmQgPT09ICdyb29mX3RpbGUnICYmIG9icy5zdWJUaWxlcykge1xuICAgICAgICBzaG91bGRSZW1vdmUgPSBvYnMuc3ViVGlsZXMuZXZlcnkoKHQpID0+IHtcbiAgICAgICAgICBpZiAodC5kZWZsZWN0ZWQpIHtcbiAgICAgICAgICAgIHJldHVybiB0LnNwcml0ZS5hbHBoYSA8PSAwLjAxIHx8IHQuc3ByaXRlLnggPiB0aGlzLnZpZXdXICsgMjQwIHx8IHQuc3ByaXRlLnkgPiB0aGlzLnZpZXdIICsgMjQwO1xuICAgICAgICAgIH1cbiAgICAgICAgICBjb25zdCB0c3ggPSB0aGlzLnBsYXllckJhc2VYICsgKGR4ICsgdC5vZmZzZXRYKSAqIHRoaXMud29ybGRTY2FsZTtcbiAgICAgICAgICByZXR1cm4gdHN4IDwgLTE4MDtcbiAgICAgICAgfSk7XG4gICAgICB9IGVsc2UgaWYgKCFvYnMuc2hhdHRlcmluZykge1xuICAgICAgICBzaG91bGRSZW1vdmUgPSBzeCA8IC0yMjA7XG4gICAgICB9XG5cbiAgICAgIGlmIChzaG91bGRSZW1vdmUpIHtcbiAgICAgICAgdGhpcy5kZXN0cm95T2JzdGFjbGVFbnRpdHkob2JzKTtcbiAgICAgICAgdGhpcy5vYnN0YWNsZXMuc3BsaWNlKGksIDEpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUGV0YWxzKGR0OiBudW1iZXIsIG11bHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBldGFscykge1xuICAgICAgcC5zcHJpdGUueCArPSBwLnZ4ICogbXVsdCAqIGR0O1xuICAgICAgcC5zcHJpdGUueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnNwcml0ZS5yb3RhdGlvbiArPSBwLnJvdFNwZWVkICogZHQ7XG4gICAgICBpZiAocC5zcHJpdGUueCA8IC0zMCB8fCBwLnNwcml0ZS55ID4gdGhpcy52aWV3SCArIDMwKSB7XG4gICAgICAgIHAuc3ByaXRlLnggPSBQaGFzZXIuTWF0aC5CZXR3ZWVuKE1hdGguZmxvb3IodGhpcy52aWV3VyAqIDAuMzUpLCB0aGlzLnZpZXdXICsgNDApO1xuICAgICAgICBwLnNwcml0ZS55ID0gUGhhc2VyLk1hdGguQmV0d2VlbigtMzAsIE1hdGguZmxvb3IodGhpcy52aWV3SCAqIDAuNTUpKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNwYXduU2FrdXJhQnVyc3QoeDogbnVtYmVyLCB5OiBudW1iZXIsIGNvdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IGNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IHRleCA9IGkgJSAzID09PSAwID8gJ2dvbGRfc3BhcmsnIDogJ3Nha3VyYV9wZXRhbCc7XG4gICAgICBjb25zdCBwID0gdGhpcy5hZGRcbiAgICAgICAgLmltYWdlKHgsIHksIHRleClcbiAgICAgICAgLnNldERlcHRoKDI4KVxuICAgICAgICAuc2V0U2NhbGUoUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAuNDUsIDEuMDUpKTtcbiAgICAgIGNvbnN0IGFuZ2xlID0gUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGNvbnN0IGRpc3QgPSBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oMzYsIDExNSkgKiB0aGlzLndvcmxkU2NhbGU7XG4gICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICB0YXJnZXRzOiBwLFxuICAgICAgICB4OiB4ICsgTWF0aC5jb3MoYW5nbGUpICogZGlzdCxcbiAgICAgICAgeTogeSArIE1hdGguc2luKGFuZ2xlKSAqIGRpc3QgKyAxOCxcbiAgICAgICAgcm90YXRpb246IFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigtNCwgNCksXG4gICAgICAgIGFscGhhOiAwLFxuICAgICAgICBkdXJhdGlvbjogUGhhc2VyLk1hdGguQmV0d2VlbigyODAsIDQ4MCksXG4gICAgICAgIGVhc2U6ICdRdWFkLmVhc2VPdXQnLFxuICAgICAgICBvbkNvbXBsZXRlOiAoKSA9PiBwLmRlc3Ryb3koKSxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25GbG9hdGluZ1RleHQoeDogbnVtYmVyLCB5OiBudW1iZXIsIG1zZzogc3RyaW5nLCBjb2xvcjogc3RyaW5nKTogdm9pZCB7XG4gICAgY29uc3QgdCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCh4LCB5LCBtc2csIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gS2FrdSBHb3RoaWMgUHJvTlwiLCBcIll1IEdvdGhpY1wiLCBcIk5vdG8gU2FucyBDSksgSlBcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiBgJHtNYXRoLnJvdW5kKDIyICogTWF0aC5tYXgoMC44NSwgdGhpcy53b3JsZFNjYWxlKSl9cHhgLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3IsXG4gICAgICAgIHN0cm9rZTogJyMyNTBjMzMnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpXG4gICAgICAuc2V0RGVwdGgoMzUpO1xuXG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IHQsXG4gICAgICB5OiB5IC0gNDgsXG4gICAgICBhbHBoYTogMCxcbiAgICAgIGR1cmF0aW9uOiA2NTAsXG4gICAgICBlYXNlOiAnQ3ViaWMuZWFzZU91dCcsXG4gICAgICBvbkNvbXBsZXRlOiAoKSA9PiB0LmRlc3Ryb3koKSxcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd0Jhbm5lcihtc2c6IHN0cmluZywgZHVyYXRpb25NczogbnVtYmVyLCBjb2xvcjogc3RyaW5nKTogdm9pZCB7XG4gICAgdGhpcy50d2VlbnMua2lsbFR3ZWVuc09mKHRoaXMuYmFubmVyVGV4dCk7XG4gICAgY29uc3QgaXNQb3J0cmFpdCA9IHRoaXMudmlld0ggPiB0aGlzLnZpZXdXICogMS4wNTtcbiAgICB0aGlzLmJhbm5lclRleHRcbiAgICAgIC5zZXRUZXh0KG1zZylcbiAgICAgIC5zZXRDb2xvcihjb2xvcilcbiAgICAgIC5zZXRGb250U2l6ZShtc2cubGVuZ3RoID4gNiA/IChpc1BvcnRyYWl0ID8gJzI4cHgnIDogJzM4cHgnKSA6ICc2NHB4JylcbiAgICAgIC5zZXRBbHBoYSgxKVxuICAgICAgLnNldFNjYWxlKDAuNzUpO1xuXG4gICAgdGhpcy50d2VlbnMuYWRkKHtcbiAgICAgIHRhcmdldHM6IHRoaXMuYmFubmVyVGV4dCxcbiAgICAgIHNjYWxlOiAxLjA1LFxuICAgICAgZHVyYXRpb246IDE4MCxcbiAgICAgIGVhc2U6ICdCYWNrLmVhc2VPdXQnLFxuICAgICAgb25Db21wbGV0ZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgICAgIHRhcmdldHM6IHRoaXMuYmFubmVyVGV4dCxcbiAgICAgICAgICBhbHBoYTogMCxcbiAgICAgICAgICBkdXJhdGlvbjogMjQwLFxuICAgICAgICAgIGRlbGF5OiBNYXRoLm1heCgxMjAsIGR1cmF0aW9uTXMgLSAyNDApLFxuICAgICAgICB9KTtcbiAgICAgIH0sXG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dHYW1lKCk6IHZvaWQge1xuICAgIGlmICghd2luZG93LmdhbWUpIHJldHVybjtcbiAgICB3aW5kb3cuZ2FtZS5zdGF0ZSA9IHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW5TdGF0ZSxcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgYmVzdFNjb3JlOiBNYXRoLm1heChnZXRCZXN0U2NvcmUoKSwgdGhpcy5zY29yZSksXG4gICAgICBjb21ibzogdGhpcy5jb21ibyxcbiAgICAgIG1heENvbWJvOiB0aGlzLm1heENvbWJvLFxuICAgICAgZ2F1Z2U6IHRoaXMuZ2F1Z2UsXG4gICAgICBvdWdpQWN0aXZlOiB0aGlzLm91Z2lBY3RpdmUsXG4gICAgICBvdWdpUmVtYWluaW5nOiBOdW1iZXIodGhpcy5vdWdpUmVtYWluaW5nLnRvRml4ZWQoMikpLFxuICAgICAgZWxhcHNlZDogTnVtYmVyKHRoaXMuZWxhcHNlZC50b0ZpeGVkKDIpKSxcbiAgICAgIGFyZWE6IHRoaXMuY3VycmVudEFyZWEsXG4gICAgICBsaXZlczogMSxcbiAgICAgIHBsYXllcjoge1xuICAgICAgICB4OiBNYXRoLnJvdW5kKHRoaXMucGxheWVyPy54ID8/IDApLFxuICAgICAgICB5OiBNYXRoLnJvdW5kKHRoaXMucGxheWVyPy55ID8/IDApLFxuICAgICAgICBzdGF0ZTogdGhpcy5wbGF5ZXJTdGF0ZSxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbihkZWx0YSwgNTApIC8gMTAwMDtcbiAgICB0aGlzLnN0ZXBTaW11bGF0aW9uKGR0KTtcbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcblxuLyoqXG4gKiBTb3VuZC1lZmZlY3RzLW9ubHkgSmFwYW5lc2UtZmxhdm9yZWQgV2ViIEF1ZGlvIHN5bnRoZXNpemVyLlxuICogWmVybyBzdGFydHVwIGJsb2NraW5nLCB6ZXJvIEJHTSAocGVyIGV4cGxpY2l0IHVzZXIgcmVxdWVzdCksIGluc3RhbnQgdW5sb2NrIG9uIGZpcnN0IGdlc3R1cmUuXG4gKi9cbmNsYXNzIFNmeEVuZ2luZSB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBub2lzZUJ1ZmZlcjogQXVkaW9CdWZmZXIgfCBudWxsID0gbnVsbDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmF1ZGlvID0gY3JlYXRlQXVkaW8oe1xuICAgICAgYmdtVm9sdW1lOiAwLFxuICAgICAgc2Z4Vm9sdW1lOiAwLjg1LFxuICAgICAgbXV0ZVN0b3JhZ2VLZXk6ICdheWFtZV9uYWdpbmF0YV9tdXRlJyxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2soKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICBjb25zdCBjdHggPSB0aGlzLmF1ZGlvLmNvbnRleHQ7XG4gICAgaWYgKGN0eCAmJiAhdGhpcy5ub2lzZUJ1ZmZlcikge1xuICAgICAgY29uc3QgbGVuZ3RoID0gTWF0aC5mbG9vcihjdHguc2FtcGxlUmF0ZSAqIDAuNSk7XG4gICAgICBjb25zdCBidWYgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbmd0aCwgY3R4LnNhbXBsZVJhdGUpO1xuICAgICAgY29uc3QgZGF0YSA9IGJ1Zi5nZXRDaGFubmVsRGF0YSgwKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICAgIH1cbiAgICAgIHRoaXMubm9pc2VCdWZmZXIgPSBidWY7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy51bmxvY2soKTtcbiAgICBjb25zdCBuZXh0ID0gIXRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICAgIHRoaXMuYXVkaW8uc2V0TXV0ZWQobmV4dCk7XG4gICAgcmV0dXJuIG5leHQ7XG4gIH1cblxuICBwcml2YXRlIGdldEJ1cygpOiB7IGN0eDogQXVkaW9Db250ZXh0OyBvdXQ6IEdhaW5Ob2RlIH0gfCBudWxsIHtcbiAgICBpZiAodGhpcy5hdWRpby5pc011dGVkKCkpIHJldHVybiBudWxsO1xuICAgIHRoaXMudW5sb2NrKCk7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMuYXVkaW8uc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0KSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgY3R4LnJlc3VtZSgpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9XG4gICAgcmV0dXJuIHsgY3R4LCBvdXQgfTtcbiAgfVxuXG4gIC8qKiBDcmlzcCBuYWdpbmF0YSBzbGFzaCArIGdvbGRlbiBibGFkZSByaW5nICovXG4gIHB1YmxpYyBwbGF5U2xhc2goY29tYm8gPSAxKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgLy8gMS4gQWlyIHdob29zaCAoYmFuZHBhc3Mgbm9pc2Ugc3dlZXApXG4gICAgaWYgKHRoaXMubm9pc2VCdWZmZXIpIHtcbiAgICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIHNyYy5idWZmZXIgPSB0aGlzLm5vaXNlQnVmZmVyO1xuICAgICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgICAgZmlsdGVyLnR5cGUgPSAnYmFuZHBhc3MnO1xuICAgICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNjAwLCB0KTtcbiAgICAgIGZpbHRlci5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg0MjAsIHQgKyAwLjE0KTtcbiAgICAgIGZpbHRlci5RLnZhbHVlID0gMS44O1xuXG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgdCk7XG4gICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC40NSwgdCArIDAuMDIpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjE2KTtcblxuICAgICAgc3JjLmNvbm5lY3QoZmlsdGVyKS5jb25uZWN0KGdhaW4pLmNvbm5lY3Qob3V0KTtcbiAgICAgIHNyYy5zdGFydCh0KTtcbiAgICAgIHNyYy5zdG9wKHQgKyAwLjE3KTtcbiAgICB9XG5cbiAgICAvLyAyLiBNZXRhbGxpYyBibGFkZSBzaGltbWVyIChoaWdoZXIgcGl0Y2ggd2l0aCBjb21ibylcbiAgICBjb25zdCBwaXRjaE11bHQgPSAxICsgTWF0aC5taW4oY29tYm8sIDEwKSAqIDAuMDM1O1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTE4MCAqIHBpdGNoTXVsdCwgdCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDUyMCAqIHBpdGNoTXVsdCwgdCArIDAuMTIpO1xuXG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjIsIHQpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xMyk7XG5cbiAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjE0KTtcbiAgfVxuXG4gIC8qKiBPYnN0YWNsZSBjbGVhdmUgaW1wYWN0IChjcmlzcCBiYW1ib28vd29vZCBzbmFwICsgcGVudGF0b25pYyBjaGltZSkgKi9cbiAgcHVibGljIHBsYXlDbGVhdmUoY29tYm8gPSAxKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgLy8gQ3Jpc3Agd29vZC9iYW1ib28gc25hcFxuICAgIGNvbnN0IHNuYXAgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIHNuYXAudHlwZSA9ICdzcXVhcmUnO1xuICAgIHNuYXAuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDI0MCwgdCk7XG4gICAgc25hcC5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg3NSwgdCArIDAuMDgpO1xuICAgIGNvbnN0IHNuYXBHID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBzbmFwRy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjQsIHQpO1xuICAgIHNuYXBHLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMDkpO1xuICAgIHNuYXAuY29ubmVjdChzbmFwRykuY29ubmVjdChvdXQpO1xuICAgIHNuYXAuc3RhcnQodCk7XG4gICAgc25hcC5zdG9wKHQgKyAwLjEpO1xuXG4gICAgLy8gUGVudGF0b25pYyBrb3RvLWxpa2Ugc3VjY2VzcyBwaW5nIChENSwgRTUsIEc1LCBBNSwgQjUsIEQ2KVxuICAgIGNvbnN0IHNjYWxlID0gWzU4Ny4zMywgNjU5LjI1LCA3ODMuOTksIDg4MC4wLCA5ODcuNzcsIDExNzQuNjZdO1xuICAgIGNvbnN0IGZyZXEgPSBzY2FsZVtNYXRoLm1pbihNYXRoLm1heCgwLCBjb21ibyAtIDEpLCBzY2FsZS5sZW5ndGggLSAxKV07XG4gICAgY29uc3QgYmVsbCA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgYmVsbC50eXBlID0gJ3NpbmUnO1xuICAgIGJlbGwuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHQpO1xuICAgIGNvbnN0IGJlbGxHID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBiZWxsRy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTgsIHQpO1xuICAgIGJlbGxHLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMjIpO1xuICAgIGJlbGwuY29ubmVjdChiZWxsRykuY29ubmVjdChvdXQpO1xuICAgIGJlbGwuc3RhcnQodCk7XG4gICAgYmVsbC5zdG9wKHQgKyAwLjI0KTtcbiAgfVxuXG4gIC8qKiBQb2xlLXZhdWx0OiBidXR0LWVuZCBwbGFudCB0aHVkICsgYWdpbGUgdXB3YXJkIHZhdWx0IHN3b29zaCAqL1xuICBwdWJsaWMgcGxheVZhdWx0KCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIC8vIEdyb3VuZCBwbGFudCB0aHVkXG4gICAgY29uc3QgdGh1ZCA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgdGh1ZC50eXBlID0gJ3NpbmUnO1xuICAgIHRodWQuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE2MCwgdCk7XG4gICAgdGh1ZC5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg1MiwgdCArIDAuMDkpO1xuICAgIGNvbnN0IHRodWRHID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICB0aHVkRy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzUsIHQpO1xuICAgIHRodWRHLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMSk7XG4gICAgdGh1ZC5jb25uZWN0KHRodWRHKS5jb25uZWN0KG91dCk7XG4gICAgdGh1ZC5zdGFydCh0KTtcbiAgICB0aHVkLnN0b3AodCArIDAuMTEpO1xuXG4gICAgLy8gUmlzaW5nIGFpcnkgZmxpcCBzd29vc2hcbiAgICBjb25zdCBzd29vcCA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgc3dvb3AudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgc3dvb3AuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDMyMCwgdCArIDAuMDMpO1xuICAgIHN3b29wLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDg2MCwgdCArIDAuMjIpO1xuICAgIGNvbnN0IHN3b29wRyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgc3dvb3BHLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjAzKTtcbiAgICBzd29vcEcuZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjIsIHQgKyAwLjA4KTtcbiAgICBzd29vcEcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yNSk7XG4gICAgc3dvb3AuY29ubmVjdChzd29vcEcpLmNvbm5lY3Qob3V0KTtcbiAgICBzd29vcC5zdGFydCh0ICsgMC4wMyk7XG4gICAgc3dvb3Auc3RvcCh0ICsgMC4yNik7XG4gIH1cblxuICAvKiogTG93IHNsaWRlIHN3b29zaCAqL1xuICBwdWJsaWMgcGxheVNsaWRlKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGlmICh0aGlzLm5vaXNlQnVmZmVyKSB7XG4gICAgICBjb25zdCBzcmMgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBzcmMuYnVmZmVyID0gdGhpcy5ub2lzZUJ1ZmZlcjtcbiAgICAgIGNvbnN0IGZpbHRlciA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICAgIGZpbHRlci50eXBlID0gJ2xvd3Bhc3MnO1xuICAgICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNDAwLCB0KTtcbiAgICAgIGZpbHRlci5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgzMjAsIHQgKyAwLjI2KTtcblxuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIHQpO1xuICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMzIsIHQgKyAwLjA0KTtcbiAgICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yOCk7XG5cbiAgICAgIHNyYy5jb25uZWN0KGZpbHRlcikuY29ubmVjdChnYWluKS5jb25uZWN0KG91dCk7XG4gICAgICBzcmMuc3RhcnQodCk7XG4gICAgICBzcmMuc3RvcCh0ICsgMC4zKTtcbiAgICB9XG4gIH1cblxuICAvKiogTWlkLWFpciBzcGluIHNsYXNoIGFpcnRpbWUgZXh0ZW5zaW9uICovXG4gIHB1YmxpYyBwbGF5QWlyU3BpbigpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNjYwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTMyMCwgdCArIDAuMTQpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIyLCB0KTtcbiAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMTgpO1xuICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMik7XG5cbiAgICB0aGlzLnBsYXlTbGFzaCgzKTtcbiAgfVxuXG4gIC8qKiBNZXRhbGxpYyByb29mLXRpbGUgZGVmbGVjdGlvbiBjbGFzaCAoa2lubiEpICovXG4gIHB1YmxpYyBwbGF5RGVmbGVjdCgpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBmcmVxcyA9IFsxNDgwLCAyMjQwLCAzMTIwXTtcbiAgICBmcmVxcy5mb3JFYWNoKChmLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBvc2MudHlwZSA9IGlkeCA9PT0gMCA/ICd0cmlhbmdsZScgOiAnc2luZSc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYsIHQpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGYgKiAwLjk0LCB0ICsgMC4yMik7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZShpZHggPT09IDAgPyAwLjI0IDogMC4xMiwgdCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMjQpO1xuICAgICAgb3NjLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMjUpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIFRyaXAgLyBzdHVtYmxlICsgbmFnaW5hdGEgc3RhYiAqL1xuICBwdWJsaWMgcGxheVRyaXAoKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgLy8gTG93IHRodWRcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE4MCwgdCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDU1LCB0ICsgMC4xOCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjgsIHQpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yKTtcbiAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjIyKTtcblxuICAgIC8vIERlbGF5ZWQgbmFnaW5hdGEgc3RhYiBpbnRvIHN0b25lXG4gICAgY29uc3Qgc3RhYiA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgc3RhYi50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBzdGFiLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2MjAsIHQgKyAwLjE0KTtcbiAgICBzdGFiLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDIyMCwgdCArIDAuMjQpO1xuICAgIGNvbnN0IHNnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBzZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xNCk7XG4gICAgc2cuZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjI0LCB0ICsgMC4xNSk7XG4gICAgc2cuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yNik7XG4gICAgc3RhYi5jb25uZWN0KHNnKS5jb25uZWN0KG91dCk7XG4gICAgc3RhYi5zdGFydCh0ICsgMC4xNCk7XG4gICAgc3RhYi5zdG9wKHQgKyAwLjI4KTtcbiAgfVxuXG4gIC8qKiBDb3VudGRvd24gaHlvdXNoaWdpIHdvb2RlbiBjbGFwcGVyIChpc0dvID0gZmluYWwgdGFpa28gKyBiZWxsKSAqL1xuICBwdWJsaWMgcGxheUNvdW50ZG93bihpc0dvID0gZmFsc2UpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBpZiAoIWlzR28pIHtcbiAgICAgIC8vIEh5b3VzaGlnaSBjbGFja1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTI1MCwgdCk7XG4gICAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNzgwLCB0ICsgMC4wNSk7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjMyLCB0KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4wOCk7XG4gICAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4wOSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIFRhaWtvIGRydW0gKyBicmlnaHQgSmFwYW5lc2UgYmVsbFxuICAgICAgY29uc3QgZHJ1bSA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBkcnVtLnR5cGUgPSAnc2luZSc7XG4gICAgICBkcnVtLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNDAsIHQpO1xuICAgICAgZHJ1bS5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg0OCwgdCArIDAuMjgpO1xuICAgICAgY29uc3QgZGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgZGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjQ1LCB0KTtcbiAgICAgIGRnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMzIpO1xuICAgICAgZHJ1bS5jb25uZWN0KGRnKS5jb25uZWN0KG91dCk7XG4gICAgICBkcnVtLnN0YXJ0KHQpO1xuICAgICAgZHJ1bS5zdG9wKHQgKyAwLjM0KTtcblxuICAgICAgWzU4Ny4zMywgODgwLjAsIDExNzQuNjZdLmZvckVhY2goKGYsIGkpID0+IHtcbiAgICAgICAgY29uc3QgYmVsbCA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICAgIGJlbGwudHlwZSA9ICdzaW5lJztcbiAgICAgICAgYmVsbC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZiwgdCArIGkgKiAwLjAzKTtcbiAgICAgICAgY29uc3QgYmcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBiZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTgsIHQgKyBpICogMC4wMyk7XG4gICAgICAgIGJnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNDUpO1xuICAgICAgICBiZWxsLmNvbm5lY3QoYmcpLmNvbm5lY3Qob3V0KTtcbiAgICAgICAgYmVsbC5zdGFydCh0ICsgaSAqIDAuMDMpO1xuICAgICAgICBiZWxsLnN0b3AodCArIDAuNDgpO1xuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgLyoqIERyYW1hdGljIEN1dC1pbiBrb3RvIGFycGVnZ2lvICsgdHN1enVtaSAqL1xuICBwdWJsaWMgcGxheUN1dEluKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIC8vIFRzdXp1bWkgc3RyaWtlXG4gICAgY29uc3QgZHJ1bSA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgZHJ1bS50eXBlID0gJ3NpbmUnO1xuICAgIGRydW0uZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDIyMCwgdCk7XG4gICAgZHJ1bS5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg5NSwgdCArIDAuMTYpO1xuICAgIGNvbnN0IGRnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBkZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzgsIHQpO1xuICAgIGRnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMik7XG4gICAgZHJ1bS5jb25uZWN0KGRnKS5jb25uZWN0KG91dCk7XG4gICAgZHJ1bS5zdGFydCh0KTtcbiAgICBkcnVtLnN0b3AodCArIDAuMjIpO1xuXG4gICAgLy8gSmFwYW5lc2UgSGlyYWpvc2hpLWluc3BpcmVkIGtvdG8gc3dlZXBcbiAgICBjb25zdCBub3RlcyA9IFs0NDAsIDQ5My44OCwgNTg3LjMzLCA2NTkuMjUsIDg4MCwgOTg3Ljc3LCAxMTc0LjY2XTtcbiAgICBub3Rlcy5mb3JFYWNoKChmLCBpKSA9PiB7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgY29uc3Qgc3QgPSB0ICsgMC4wNCArIGkgKiAwLjA0NTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZiwgc3QpO1xuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yLCBzdCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgc3QgKyAwLjM1KTtcbiAgICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydChzdCk7XG4gICAgICBvc2Muc3RvcChzdCArIDAuMzgpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIEdvYWwgY2VsZWJyYXRvcnkgZmFuZmFyZSAqL1xuICBwdWJsaWMgcGxheUdvYWwoKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3QgbWVsb2R5ID0gW1xuICAgICAgeyBmOiA1ODcuMzMsIGQ6IDAuMCB9LFxuICAgICAgeyBmOiA3ODMuOTksIGQ6IDAuMTEgfSxcbiAgICAgIHsgZjogODgwLjAsIGQ6IDAuMjIgfSxcbiAgICAgIHsgZjogMTE3NC42NiwgZDogMC4zNCB9LFxuICAgICAgeyBmOiAxNTY3Ljk4LCBkOiAwLjQ4IH0sXG4gICAgXTtcbiAgICBtZWxvZHkuZm9yRWFjaCgoeyBmLCBkIH0pID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgICBjb25zdCBzdCA9IHQgKyBkO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCBzdCk7XG4gICAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIyLCBzdCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgc3QgKyAwLjQ1KTtcbiAgICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydChzdCk7XG4gICAgICBvc2Muc3RvcChzdCArIDAuNDgpO1xuICAgIH0pO1xuICB9XG5cbiAgLyoqIFN1YnRsZSBVSSB0YXAgY2hpbWUgKi9cbiAgcHVibGljIHBsYXlVaVRhcCgpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoODgwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTE3NC42NiwgdCArIDAuMDcpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIsIHQpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xKTtcbiAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjExKTtcbiAgfVxufVxuXG5leHBvcnQgY29uc3Qgc2Z4ID0gbmV3IFNmeEVuZ2luZSgpO1xuIiwgImltcG9ydCB0eXBlIHsgQXJlYUlkLCBPYnN0YWNsZUtpbmQsIFJlcXVpcmVkQWN0aW9uLCBTY2hlZHVsZWRPYnN0YWNsZSB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgVE9UQUxfUlVOX1NFQ09ORFMgPSA2MDtcbmV4cG9ydCBjb25zdCBBUkVBXzFfRU5EID0gMjA7IC8vIFx1NzdGM1x1NzU3M1xuZXhwb3J0IGNvbnN0IEFSRUFfMl9FTkQgPSA0MDsgLy8gXHU1QzRCXHU2ODM5XG5leHBvcnQgY29uc3QgQVJFQV8zX0VORCA9IDYwOyAvLyBcdTU3Q0VcdTk1ODBcblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFyZWFBdFRpbWUodDogbnVtYmVyKTogQXJlYUlkIHtcbiAgaWYgKHQgPCBBUkVBXzFfRU5EKSByZXR1cm4gJ2NvYmJsZSc7XG4gIGlmICh0IDwgQVJFQV8yX0VORCkgcmV0dXJuICdyb29mJztcbiAgcmV0dXJuICdnYXRlJztcbn1cblxuZXhwb3J0IGZ1bmN0aW9uIGdldEFyZWFMYWJlbChhcmVhOiBBcmVhSWQpOiBzdHJpbmcge1xuICBzd2l0Y2ggKGFyZWEpIHtcbiAgICBjYXNlICdjb2JibGUnOlxuICAgICAgcmV0dXJuICdcdTU4RjFcdTMwQ0VcdTZCQjVcdTMwRkJcdTc3RjNcdTc1NzMnO1xuICAgIGNhc2UgJ3Jvb2YnOlxuICAgICAgcmV0dXJuICdcdTVGMTBcdTMwQ0VcdTZCQjVcdTMwRkJcdTVDNEJcdTY4MzlcdTRGMURcdTMwNDQnO1xuICAgIGNhc2UgJ2dhdGUnOlxuICAgICAgcmV0dXJuICdcdTUzQzJcdTMwQ0VcdTZCQjVcdTMwRkJcdTU3Q0VcdTk1ODBcdTc1QkVcdThENzAnO1xuICB9XG59XG5cbi8qKlxuICogSGFuZC1jcmFmdGVkIDYwLXNlY29uZCBvYnN0YWNsZSB0aW1lbGluZSBkZXNpZ25lZCBmb3IgdGhyaWxsaW5nIHJoeXRobSxcbiAqIGNsZWFyIHZpc3VhbCBwYWNpbmcsIGFuZCBzaWduYXR1cmUgY29tYm9zIChpbmNsdWRpbmcgd2FsbCBwb2xlLXZhdWx0IC0+IGxhbmRpbmcgYmFtYm9vIHNsYXNoISkuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBidWlsZENvdXJzZVRpbWVsaW5lKCk6IFNjaGVkdWxlZE9ic3RhY2xlW10ge1xuICBjb25zdCBsaXN0OiBTY2hlZHVsZWRPYnN0YWNsZVtdID0gW107XG4gIGxldCBpZCA9IDE7XG5cbiAgY29uc3QgYWRkID0gKFxuICAgIHRpbWU6IG51bWJlcixcbiAgICBraW5kOiBPYnN0YWNsZUtpbmQsXG4gICAgYWN0aW9uOiBSZXF1aXJlZEFjdGlvbixcbiAgICBjdWVUZXh0OiBzdHJpbmcsXG4gICAgZXh0cmE6IFBhcnRpYWw8U2NoZWR1bGVkT2JzdGFjbGU+ID0ge30sXG4gICkgPT4ge1xuICAgIGxpc3QucHVzaCh7XG4gICAgICBpZDogaWQrKyxcbiAgICAgIHRpbWUsXG4gICAgICBraW5kLFxuICAgICAgYXJlYTogZ2V0QXJlYUF0VGltZSh0aW1lKSxcbiAgICAgIGFjdGlvbixcbiAgICAgIGN1ZVRleHQsXG4gICAgICAuLi5leHRyYSxcbiAgICB9KTtcbiAgfTtcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIEFSRUEgMTogXHU3N0YzXHU3NTczICgwXHUyMDEzMjBzKVxuICAvLyBUYXAgdG8gc2xhc2ggYmFtYm9vIGZlbmNlcyAmIGNhcmdvLCBGbGljayBVcCB0byBwb2xlLXZhdWx0IHdhbGxzXG4gIC8vIChmZWF0dXJpbmcgd2FsbCAtPiBiYW1ib29fZmVuY2UgbGFuZGluZyBzbGFzaCBjb21ibyEpLCBGbGljayBEb3duIHRvIHNsaWRlIHVuZGVyIHRhbGwgYmFtYm9vLlxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGFkZCgyLjQsICdiYW1ib29fZmVuY2UnLCAndGFwJywgJ1x1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICBhZGQoNC40LCAnY2FyZ28nLCAndGFwJywgJ1x1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICAvLyBTaWduYXR1cmUgUG9sZS1WYXVsdCArIExhbmRpbmcgU2xhc2ggY29tYm8gIzFcbiAgYWRkKDYuNiwgJ3dhbGwnLCAndXAnLCAnXHU0RTBBXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjAxJyk7XG4gIGFkZCg4LjAsICdiYW1ib29fZmVuY2UnLCAndGFwJywgJ1x1Nzc0MFx1NTczMFx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICBhZGQoMTAuMiwgJ3RhbGxfYmFtYm9vJywgJ2Rvd24nLCAnXHU0RTBCXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjAxJyk7XG4gIGFkZCgxMi4zLCAnY2FyZ28nLCAndGFwJywgJ1x1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICAvLyBTaWduYXR1cmUgUG9sZS1WYXVsdCArIExhbmRpbmcgU2xhc2ggY29tYm8gIzJcbiAgYWRkKDE0LjMsICd3YWxsJywgJ3VwJywgJ1x1NEUwQVx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1RkYwMScpO1xuICBhZGQoMTUuNywgJ2JhbWJvb19mZW5jZScsICd0YXAnLCAnXHU3NzQwXHU1NzMwXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJyk7XG4gIGFkZCgxNy44LCAndGFsbF9iYW1ib28nLCAnZG93bicsICdcdTRFMEJcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDEnKTtcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIEFSRUEgMjogXHU1QzRCXHU2ODM5ICgyMFx1MjAxMzQwcylcbiAgLy8gSnVtcCByb29mIGdhcHMgKyBtaWQtYWlyIHRhcCBzcGlubmluZyBzbGFzaCB0byBleHRlbmQgYWlydGltZTtcbiAgLy8gSG9sZCB0byBzcGluIG5hZ2luYXRhIGFuZCBkZWZsZWN0IGZseWluZyByb29mIHRpbGVzIVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGFkZCgyMS42LCAncm9vZl9nYXAnLCAndXAnLCAnXHU0RTBBXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjAxJywgeyBnYXBXaWR0aDogMTgwLCBuZWVkc0FpclNsYXNoOiBmYWxzZSB9KTtcbiAgYWRkKDI0LjMsICdyb29mX3RpbGUnLCAnaG9sZCcsICdcdTk1NzdcdTYyQkNcdTMwNTdcdTk2MzJcdTVGQTFcdUZGMDEnLCB7IHRpbGVDb3VudDogMiB9KTtcbiAgYWRkKDI3LjIsICdyb29mX2dhcCcsICdnYXBfYWlyJywgJ1x1NEUwQVx1MjE5Mlx1N0E3QVx1NEUyRFx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScsIHsgZ2FwV2lkdGg6IDI3MCwgbmVlZHNBaXJTbGFzaDogdHJ1ZSB9KTtcbiAgYWRkKDMwLjMsICdiYW1ib29fZmVuY2UnLCAndGFwJywgJ1x1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICBhZGQoMzIuNSwgJ3Jvb2ZfdGlsZScsICdob2xkJywgJ1x1OTU3N1x1NjJCQ1x1MzA1N1x1OTYzMlx1NUZBMVx1RkYwMScsIHsgdGlsZUNvdW50OiAzIH0pO1xuICBhZGQoMzUuNiwgJ3Jvb2ZfZ2FwJywgJ2dhcF9haXInLCAnXHU0RTBBXHUyMTkyXHU3QTdBXHU0RTJEXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJywgeyBnYXBXaWR0aDogMjgwLCBuZWVkc0FpclNsYXNoOiB0cnVlIH0pO1xuICBhZGQoMzguNCwgJ2NhcmdvJywgJ3RhcCcsICdcdTMwQkZcdTMwQzNcdTMwRDdcdUZGMDEnKTtcblxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIC8vIEFSRUEgMzogXHU1N0NFXHU5NTgwICg0MFx1MjAxMzYwcylcbiAgLy8gR2lhbnQgTWFuZWtpLU5la28gY2hhc2VzIGZyb20gYmVoaW5kISBTbGFzaCBjYXJ0cywgdmF1bHQgd2FsbHMsIHNsaWRlIGJhbWJvbyxcbiAgLy8gZGVmbGVjdCB0aWxlcywgYW5kIGRhc2ggdGhyb3VnaCB0aGUgQ2FzdGxlIEdhdGUgYXQgNjBzIVxuICAvLyA9PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09XG4gIGFkZCg0MS44LCAnY2FydCcsICd0YXAnLCAnXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJyk7XG4gIGFkZCg0NC4wLCAnd2FsbCcsICd1cCcsICdcdTRFMEFcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdUZGMDEnKTtcbiAgYWRkKDQ1LjUsICdiYW1ib29fZmVuY2UnLCAndGFwJywgJ1x1Nzc0MFx1NTczMFx1MzBCRlx1MzBDM1x1MzBEN1x1RkYwMScpO1xuICBhZGQoNDcuNiwgJ3RhbGxfYmFtYm9vJywgJ2Rvd24nLCAnXHU0RTBCXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjAxJyk7XG4gIGFkZCg0OS44LCAnY2FydCcsICd0YXAnLCAnXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJyk7XG4gIGFkZCg1Mi4wLCAncm9vZl90aWxlJywgJ2hvbGQnLCAnXHU5NTc3XHU2MkJDXHUzMDU3XHU5NjMyXHU1RkExXHVGRjAxJywgeyB0aWxlQ291bnQ6IDIgfSk7XG4gIGFkZCg1NC44LCAnY2FydCcsICd0YXAnLCAnXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjAxJyk7XG4gIGFkZCg1Ny4wLCAnYmFtYm9vX2ZlbmNlJywgJ3RhcCcsICdcdTMwRTlcdTMwQjlcdTMwQzhcdTY1QUNcdTMwOEFcdUZGMDEnKTtcblxuICByZXR1cm4gbGlzdDtcbn1cbiIsICJpbXBvcnQgUGhhc2VyIGZyb20gJ3BoYXNlcic7XG5pbXBvcnQgeyBzZnggfSBmcm9tICcuLi9hdWRpbyc7XG5pbXBvcnQgeyBnZXRCZXN0U2NvcmUgfSBmcm9tICcuLi9zdG9yYWdlJztcbmltcG9ydCB0eXBlIHsgUnVuUmVzdWx0IH0gZnJvbSAnLi4vdHlwZXMnO1xuXG5leHBvcnQgY2xhc3MgUmVzdWx0U2NlbmUgZXh0ZW5kcyBQaGFzZXIuU2NlbmUge1xuICBwcml2YXRlIHJlc3VsdCE6IFJ1blJlc3VsdDtcbiAgcHJpdmF0ZSBiZ1NreSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIGJnTWFjaGl5YSE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIGF5YW1lQXJ0ITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIGNhcmRDb250YWluZXIhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIHJldHJ5QnRuITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSB0aXRsZUJ0biE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgcGV0YWxzOiBBcnJheTx7IHNwcml0ZTogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlOyB2eDogbnVtYmVyOyB2eTogbnVtYmVyOyByb3Q6IG51bWJlciB9PiA9IFtdO1xuICBwcml2YXRlIG5hdmlnYXRpbmcgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBzdXBlcignUmVzdWx0U2NlbmUnKTtcbiAgfVxuXG4gIGluaXQoZGF0YT86IFBhcnRpYWw8UnVuUmVzdWx0Pik6IHZvaWQge1xuICAgIHRoaXMubmF2aWdhdGluZyA9IGZhbHNlO1xuICAgIHRoaXMucGV0YWxzID0gW107XG4gICAgdGhpcy5yZXN1bHQgPSB7XG4gICAgICBzY29yZTogZGF0YT8uc2NvcmUgPz8gMCxcbiAgICAgIGJlc3RTY29yZTogZGF0YT8uYmVzdFNjb3JlID8/IGdldEJlc3RTY29yZSgpLFxuICAgICAgaXNOZXdSZWNvcmQ6IEJvb2xlYW4oZGF0YT8uaXNOZXdSZWNvcmQpLFxuICAgICAgbWF4Q29tYm86IGRhdGE/Lm1heENvbWJvID8/IDAsXG4gICAgICBjbGVhcmVkQ291bnQ6IGRhdGE/LmNsZWFyZWRDb3VudCA/PyAwLFxuICAgICAgb3VnaUNvdW50OiBkYXRhPy5vdWdpQ291bnQgPz8gMCxcbiAgICAgIGZpbmlzaGVkOiBkYXRhPy5maW5pc2hlZCA/PyB0cnVlLFxuICAgIH07XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3QgeyB3aWR0aCwgaGVpZ2h0IH0gPSB0aGlzLnNjYWxlO1xuXG4gICAgLy8gQW5pbWF0ZWQgVWtpeW8tZSBiYWNrZHJvcFxuICAgIHRoaXMuYmdTa3kgPSB0aGlzLmFkZC50aWxlU3ByaXRlKDAsIDAsIHdpZHRoLCBoZWlnaHQsICdiZ19za3knKS5zZXRPcmlnaW4oMCwgMCkuc2V0RGVwdGgoMCk7XG4gICAgdGhpcy5iZ01hY2hpeWEgPSB0aGlzLmFkZC50aWxlU3ByaXRlKDAsIDAsIHdpZHRoLCBoZWlnaHQsICdiZ19tYWNoaXlhJykuc2V0T3JpZ2luKDAsIDApLnNldERlcHRoKDIpO1xuICAgIGNvbnN0IHZlaWwgPSB0aGlzLmFkZC5yZWN0YW5nbGUoMCwgMCwgd2lkdGgsIGhlaWdodCwgMHgxNjBhMjQsIDAuNDIpLnNldE9yaWdpbigwLCAwKS5zZXREZXB0aCg0KS5zZXROYW1lKCd2ZWlsJyk7XG5cbiAgICAvLyBTcGVjaWFsIE5ldyBSZWNvcmQgaWxsdXN0cmF0aW9uIChoYWlyIHVudGllZCwgc2xpZ2h0IHN3ZWF0LCBzbWlsaW5nIGxvb2tpbmcgYmFjaykgb3Igc3RhbmRhcmQgdGl0bGUgYXJ0XG4gICAgY29uc3QgYXJ0S2V5ID0gdGhpcy5yZXN1bHQuaXNOZXdSZWNvcmQgPyAnYXJ0X25ld3JlY29yZCcgOiAnYXJ0X3RpdGxlJztcbiAgICB0aGlzLmF5YW1lQXJ0ID0gdGhpcy5hZGQuaW1hZ2UoMCwgMCwgYXJ0S2V5KS5zZXREZXB0aCg2KTtcblxuICAgIC8vIENlbGVicmF0b3J5IHNha3VyYSBwZXRhbHNcbiAgICBjb25zdCBwZXRhbENvdW50ID0gdGhpcy5yZXN1bHQuaXNOZXdSZWNvcmQgPyAzNCA6IDE4O1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgcGV0YWxDb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5hZGRcbiAgICAgICAgLmltYWdlKFBoYXNlci5NYXRoLkJldHdlZW4oMCwgd2lkdGgpLCBQaGFzZXIuTWF0aC5CZXR3ZWVuKDAsIGhlaWdodCksICdzYWt1cmFfcGV0YWwnKVxuICAgICAgICAuc2V0RGVwdGgoOClcbiAgICAgICAgLnNldFNjYWxlKFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigwLjUsIDEuMTUpKVxuICAgICAgICAuc2V0QWxwaGEoUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAuNjUsIDAuOTUpKTtcbiAgICAgIHRoaXMucGV0YWxzLnB1c2goe1xuICAgICAgICBzcHJpdGU6IHAsXG4gICAgICAgIHZ4OiBQaGFzZXIuTWF0aC5GbG9hdEJldHdlZW4oLTU1LCAtMTgpLFxuICAgICAgICB2eTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDIyLCA1NiksXG4gICAgICAgIHJvdDogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKC0yLjUsIDIuNSksXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBSZXN1bHRzIHN1bW1hcnkgY2FyZFxuICAgIHRoaXMuY2FyZENvbnRhaW5lciA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgxMik7XG4gICAgY29uc3QgY2FyZFcgPSAzNTA7XG4gICAgY29uc3QgY2FyZEggPSAyNjQ7XG4gICAgY29uc3QgY2FyZEJnID0gdGhpcy5hZGQuZ3JhcGhpY3MoKTtcbiAgICBjYXJkQmcuZmlsbFN0eWxlKDB4MWYwZTMyLCAwLjg4KTtcbiAgICBjYXJkQmcuZmlsbFJvdW5kZWRSZWN0KC1jYXJkVyAvIDIsIC1jYXJkSCAvIDIsIGNhcmRXLCBjYXJkSCwgMTYpO1xuICAgIGNhcmRCZy5saW5lU3R5bGUoMi41LCB0aGlzLnJlc3VsdC5pc05ld1JlY29yZCA/IDB4ZmZkNzZlIDogMHhlM2I4ZmYsIDAuOTUpO1xuICAgIGNhcmRCZy5zdHJva2VSb3VuZGVkUmVjdCgtY2FyZFcgLyAyLCAtY2FyZEggLyAyLCBjYXJkVywgY2FyZEgsIDE2KTtcblxuICAgIGNvbnN0IGhlYWRlclN0ciA9IHRoaXMucmVzdWx0LmlzTmV3UmVjb3JkID8gJ1x1MjYwNSBcdTY1QjBcdThBMThcdTkzMzJcdTkwNTRcdTYyMTBcdUZGMDEgXHUyNjA1JyA6ICdcdTU3Q0VcdTk1ODBcdTdBODFcdTc4MzRcdTMwRkJcdTVCOENcdThENzBcdUZGMDEnO1xuICAgIGNvbnN0IGhlYWRlciA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAtMTA0LCBoZWFkZXJTdHIsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjZweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogdGhpcy5yZXN1bHQuaXNOZXdSZWNvcmQgPyAnI2ZmZTE2OScgOiAnI2ZmYmVkZCcsXG4gICAgICAgIHN0cm9rZTogJyMyYzBiM2EnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3Qgc2NvcmVMYWJlbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAtNTYsICdcdTczNzJcdTVGOTdcdTVGOTdcdTcwQjknLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgXCJOb3RvIFNhbnMgQ0pLIEpQXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE1cHgnLFxuICAgICAgICBjb2xvcjogJyNkOWM1ZTgnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHNjb3JlVmFsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIC0xOCwgYCR7dGhpcy5yZXN1bHQuc2NvcmUudG9Mb2NhbGVTdHJpbmcoKX0gXHU3MEI5YCwge1xuICAgICAgICBmb250RmFtaWx5OiAnU3BlY3RyYWxCb2xkLCBcIkhpcmFnaW5vIE1pbmNobyBQcm9OXCIsIEdlb3JnaWEsIHNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICc0MHB4JyxcbiAgICAgICAgZm9udFN0eWxlOiAnYm9sZCcsXG4gICAgICAgIGNvbG9yOiAnI2ZmZjhkZScsXG4gICAgICAgIHN0cm9rZTogJyMzMzExNDcnLFxuICAgICAgICBzdHJva2VUaGlja25lc3M6IDUsXG4gICAgICB9KVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgY29uc3QgYmVzdFZhbCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAzNCwgYFx1ODFFQVx1NURGMVx1MzBEOVx1MzBCOVx1MzBDOFx1RkYxQSR7dGhpcy5yZXN1bHQuYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9IFx1NzBCOWAsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gS2FrdSBHb3RoaWMgUHJvTlwiLCBcIll1IEdvdGhpY1wiLCBcIk5vdG8gU2FucyBDSksgSlBcIiwgc2Fucy1zZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMThweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmUzOGMnLFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHN0YXRzTGluZSA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCA3NCwgYFx1NjcwMFx1NTkyN1x1OTAyM1x1N0Q5QVx1RkYxQSR7dGhpcy5yZXN1bHQubWF4Q29tYm99XHUzMDAwXHU3QTgxXHU3ODM0XHU2NTcwXHVGRjFBJHt0aGlzLnJlc3VsdC5jbGVhcmVkQ291bnR9XHUzMDAwXHU1OTY1XHU3RkE5XHVGRjFBJHt0aGlzLnJlc3VsdC5vdWdpQ291bnR9XHU1NkRFYCwge1xuICAgICAgICBmb250RmFtaWx5OiAnXCJIaXJhZ2lubyBLYWt1IEdvdGhpYyBQcm9OXCIsIFwiWXUgR290aGljXCIsIFwiTm90byBTYW5zIENKSyBKUFwiLCBzYW5zLXNlcmlmJyxcbiAgICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgICAgY29sb3I6ICcjZjJlNGZhJyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICBjb25zdCBmbGF2b3IgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoXG4gICAgICAgIDAsXG4gICAgICAgIDEwNixcbiAgICAgICAgdGhpcy5yZXN1bHQuaXNOZXdSZWNvcmQgPyAnXHUzMDBDXHUzMDc1XHUzMDc1XHUyMDI2XHUyMDI2XHU2NUIwXHU4QTE4XHU5MzMyXHUzMDAxXHU2QzE3XHU2MzAxXHUzMDYxXHUzMDg4XHUzMDhEXHUzMDU3XHUzMDQ0XHUzMDY3XHUzMDU5XHUzMDhGXHUzMDZEXHUzMDBEJyA6ICdcdTMwMENcdTIwMjZcdTIwMjZcdTY3MDBcdTVGOENcdTMwNkVcdTMwNkZcdTMwMDFcdTRGNTVcdTMwNkFcdTMwOTNcdTMwNjdcdTMwNTdcdTMwODdcdTMwNDZcdTMwNkRcdUZGMUZcdTMwMEQnLFxuICAgICAgICB7XG4gICAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgICAgZm9udFNpemU6ICcxNHB4JyxcbiAgICAgICAgICBjb2xvcjogJyNmZmQ2ZTknLFxuICAgICAgICB9LFxuICAgICAgKVxuICAgICAgLnNldE9yaWdpbigwLjUpO1xuXG4gICAgdGhpcy5jYXJkQ29udGFpbmVyLmFkZChbY2FyZEJnLCBoZWFkZXIsIHNjb3JlTGFiZWwsIHNjb3JlVmFsLCBiZXN0VmFsLCBzdGF0c0xpbmUsIGZsYXZvcl0pO1xuXG4gICAgLy8gQnV0dG9uczogXHU1MThEXHU2MzExXHU2MjI2ICYgXHUzMEJGXHUzMEE0XHUzMEM4XHUzMEVCICh0aHVtYi1mcmllbmRseSA+PSA0OHB4IGhlaWdodClcbiAgICB0aGlzLnJldHJ5QnRuID0gdGhpcy5jcmVhdGVCdXR0b24oJ1x1NTE4RFx1NjMxMVx1NjIyNicsIDB4YjgyOTVjLCAweGY3ZDI3YywgKCkgPT4gdGhpcy5nb1RvKCdHYW1lU2NlbmUnKSk7XG4gICAgdGhpcy50aXRsZUJ0biA9IHRoaXMuY3JlYXRlQnV0dG9uKCdcdTMwQkZcdTMwQTRcdTMwQzhcdTMwRUInLCAweDNiMjI1NCwgMHhkOGIyZmYsICgpID0+IHRoaXMuZ29UbygnVGl0bGVTY2VuZScpKTtcblxuICAgIHRoaXMuaW5wdXQua2V5Ym9hcmQ/Lm9uKCdrZXlkb3duLVNQQUNFJywgKCkgPT4gdGhpcy5nb1RvKCdHYW1lU2NlbmUnKSk7XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tRU5URVInLCAoKSA9PiB0aGlzLmdvVG8oJ0dhbWVTY2VuZScpKTtcblxuICAgIHRoaXMubGF5b3V0KHdpZHRoLCBoZWlnaHQpO1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMuaGFuZGxlUmVzaXplLCB0aGlzKTtcblxuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMuaGFuZGxlUmVzaXplLCB0aGlzKTtcbiAgICB9KTtcblxuICAgIGlmICh3aW5kb3cuZ2FtZSkge1xuICAgICAgd2luZG93LmdhbWUuc3RhdGUuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjb3JlID0gdGhpcy5yZXN1bHQuc2NvcmU7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5iZXN0U2NvcmUgPSB0aGlzLnJlc3VsdC5iZXN0U2NvcmU7XG4gICAgfVxuXG4gICAgLy8gS2VlcCB2ZWlsIHJlZmVyZW5jZSB1c2VkXG4gICAgdm9pZCB2ZWlsO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVCdXR0b24oXG4gICAgbGFiZWw6IHN0cmluZyxcbiAgICBmaWxsOiBudW1iZXIsXG4gICAgYm9yZGVyOiBudW1iZXIsXG4gICAgb25DbGljazogKCkgPT4gdm9pZCxcbiAgKTogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lciB7XG4gICAgY29uc3QgYyA9IHRoaXMuYWRkLmNvbnRhaW5lcigwLCAwKS5zZXREZXB0aCgxNCk7XG4gICAgY29uc3QgYmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGJnLmZpbGxTdHlsZShmaWxsLCAxKTtcbiAgICBiZy5maWxsUm91bmRlZFJlY3QoLTg2LCAtMjgsIDE3MiwgNTYsIDI4KTtcbiAgICBiZy5saW5lU3R5bGUoMi41LCBib3JkZXIsIDEpO1xuICAgIGJnLnN0cm9rZVJvdW5kZWRSZWN0KC04NiwgLTI4LCAxNzIsIDU2LCAyOCk7XG5cbiAgICBjb25zdCB0eHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgbGFiZWwsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjJweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY5ZWYnLFxuICAgICAgICBzdHJva2U6ICcjMmMwYjM4JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHpvbmUgPSB0aGlzLmFkZC56b25lKDAsIDAsIDE3NiwgNjApLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICB6b25lLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIGMuc2V0U2NhbGUoMC45NSk7XG4gICAgICBvbkNsaWNrKCk7XG4gICAgfSk7XG4gICAgem9uZS5vbigncG9pbnRlcnVwJywgKCkgPT4gYy5zZXRTY2FsZSgxKSk7XG4gICAgem9uZS5vbigncG9pbnRlcm91dCcsICgpID0+IGMuc2V0U2NhbGUoMSkpO1xuXG4gICAgYy5hZGQoW2JnLCB0eHQsIHpvbmVdKTtcbiAgICByZXR1cm4gYztcbiAgfVxuXG4gIHByaXZhdGUgZ29UbyhzY2VuZUtleTogJ0dhbWVTY2VuZScgfCAnVGl0bGVTY2VuZScpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5uYXZpZ2F0aW5nKSByZXR1cm47XG4gICAgdGhpcy5uYXZpZ2F0aW5nID0gdHJ1ZTtcbiAgICBzZngudW5sb2NrKCk7XG4gICAgc2Z4LnBsYXlVaVRhcCgpO1xuICAgIHRoaXMuc2NlbmUuc3RhcnQoc2NlbmVLZXkpO1xuICB9XG5cbiAgcHJpdmF0ZSBoYW5kbGVSZXNpemUoZ2FtZVNpemU6IFBoYXNlci5TdHJ1Y3RzLlNpemUpOiB2b2lkIHtcbiAgICB0aGlzLmxheW91dChnYW1lU2l6ZS53aWR0aCwgZ2FtZVNpemUuaGVpZ2h0KTtcbiAgfVxuXG4gIHByaXZhdGUgbGF5b3V0KHc6IG51bWJlciwgaDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaXNQb3J0cmFpdCA9IGggPiB3ICogMS4wNTtcblxuICAgIHRoaXMuYmdTa3kuc2V0U2l6ZSh3LCBoKTtcbiAgICBjb25zdCBza3lTY2FsZSA9IGggLyAxMDI0O1xuICAgIHRoaXMuYmdTa3kuc2V0VGlsZVNjYWxlKHNreVNjYWxlLCBza3lTY2FsZSk7XG5cbiAgICBjb25zdCBtYWNoaXlhSCA9IE1hdGgucm91bmQoaCAqIDAuNzIpO1xuICAgIHRoaXMuYmdNYWNoaXlhLnNldFBvc2l0aW9uKDAsIGggLSBtYWNoaXlhSCArIDIwKS5zZXRTaXplKHcsIG1hY2hpeWFIKTtcbiAgICBjb25zdCBtU2NhbGUgPSBtYWNoaXlhSCAvIDEwMjQ7XG4gICAgdGhpcy5iZ01hY2hpeWEuc2V0VGlsZVNjYWxlKG1TY2FsZSwgbVNjYWxlKTtcblxuICAgIGNvbnN0IHZlaWwgPSB0aGlzLmNoaWxkcmVuLmdldEJ5TmFtZSgndmVpbCcpIGFzIFBoYXNlci5HYW1lT2JqZWN0cy5SZWN0YW5nbGUgfCBudWxsO1xuICAgIGlmICh2ZWlsKSB2ZWlsLnNldFNpemUodywgaCk7XG5cbiAgICBpZiAoaXNQb3J0cmFpdCkge1xuICAgICAgY29uc3QgYXJ0SCA9IE1hdGgubWluKGggKiAwLjQ1LCB3ICogMC45Nik7XG4gICAgICBjb25zdCBhcnRTY2FsZSA9IGFydEggLyB0aGlzLmF5YW1lQXJ0LmhlaWdodDtcbiAgICAgIHRoaXMuYXlhbWVBcnQuc2V0U2NhbGUoYXJ0U2NhbGUpLnNldE9yaWdpbigwLjUsIDEpLnNldFBvc2l0aW9uKHcgKiAwLjUsIGggKiAwLjQ5KTtcblxuICAgICAgY29uc3QgY2FyZFNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAyOCkgLyAzNjApO1xuICAgICAgdGhpcy5jYXJkQ29udGFpbmVyLnNldFNjYWxlKGNhcmRTY2FsZSkuc2V0UG9zaXRpb24odyAqIDAuNSwgaCAqIDAuNjUpO1xuXG4gICAgICBjb25zdCBidG5ZID0gTWF0aC5taW4oaCAtIDU0LCBoICogMC44NzUpO1xuICAgICAgY29uc3QgYnRuU2NhbGUgPSBNYXRoLm1pbigxLCAodyAtIDM2KSAvIDM3MCk7XG4gICAgICB0aGlzLnJldHJ5QnRuLnNldFNjYWxlKGJ0blNjYWxlKS5zZXRQb3NpdGlvbih3ICogMC41IC0gOTQgKiBidG5TY2FsZSwgYnRuWSk7XG4gICAgICB0aGlzLnRpdGxlQnRuLnNldFNjYWxlKGJ0blNjYWxlKS5zZXRQb3NpdGlvbih3ICogMC41ICsgOTQgKiBidG5TY2FsZSwgYnRuWSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGFydEggPSBNYXRoLm1pbihoICogMC45NCwgNjgwKTtcbiAgICAgIGNvbnN0IGFydFNjYWxlID0gYXJ0SCAvIHRoaXMuYXlhbWVBcnQuaGVpZ2h0O1xuICAgICAgdGhpcy5heWFtZUFydC5zZXRTY2FsZShhcnRTY2FsZSkuc2V0T3JpZ2luKDAuNSwgMSkuc2V0UG9zaXRpb24odyAqIDAuNzQsIGggLSA0KTtcblxuICAgICAgY29uc3QgbGVmdFggPSB3ICogMC4zNDtcbiAgICAgIGNvbnN0IGNhcmRTY2FsZSA9IE1hdGgubWluKDEsICh3ICogMC41MikgLyAzNjAsIChoICogMC42NikgLyAyNzApO1xuICAgICAgdGhpcy5jYXJkQ29udGFpbmVyLnNldFNjYWxlKGNhcmRTY2FsZSkuc2V0UG9zaXRpb24obGVmdFgsIGggKiAwLjQyKTtcblxuICAgICAgY29uc3QgYnRuU2NhbGUgPSBNYXRoLm1pbigxLCBoIC8gNDYwKTtcbiAgICAgIGNvbnN0IGJ0blkgPSBNYXRoLm1pbihoIC0gNDgsIGggKiAwLjgxKTtcbiAgICAgIHRoaXMucmV0cnlCdG4uc2V0U2NhbGUoYnRuU2NhbGUpLnNldFBvc2l0aW9uKGxlZnRYIC0gOTYgKiBidG5TY2FsZSwgYnRuWSk7XG4gICAgICB0aGlzLnRpdGxlQnRuLnNldFNjYWxlKGJ0blNjYWxlKS5zZXRQb3NpdGlvbihsZWZ0WCArIDk2ICogYnRuU2NhbGUsIGJ0blkpO1xuICAgIH1cbiAgfVxuXG4gIHVwZGF0ZShfdGltZTogbnVtYmVyLCBkZWx0YTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZHQgPSBNYXRoLm1pbihkZWx0YSwgNTApIC8gMTAwMDtcbiAgICBjb25zdCB7IHdpZHRoLCBoZWlnaHQgfSA9IHRoaXMuc2NhbGU7XG5cbiAgICB0aGlzLmJnU2t5LnRpbGVQb3NpdGlvblggKz0gMTAgKiBkdDtcbiAgICB0aGlzLmJnTWFjaGl5YS50aWxlUG9zaXRpb25YICs9IDMyICogZHQ7XG5cbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wZXRhbHMpIHtcbiAgICAgIHAuc3ByaXRlLnggKz0gcC52eCAqIGR0O1xuICAgICAgcC5zcHJpdGUueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnNwcml0ZS5yb3RhdGlvbiArPSBwLnJvdCAqIGR0O1xuICAgICAgaWYgKHAuc3ByaXRlLnggPCAtMzAgfHwgcC5zcHJpdGUueSA+IGhlaWdodCArIDMwKSB7XG4gICAgICAgIHAuc3ByaXRlLnggPSBQaGFzZXIuTWF0aC5CZXR3ZWVuKE1hdGguZmxvb3Iod2lkdGggKiAwLjEpLCB3aWR0aCArIDQwKTtcbiAgICAgICAgcC5zcHJpdGUueSA9IFBoYXNlci5NYXRoLkJldHdlZW4oLTQwLCAtMTApO1xuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIiwgImltcG9ydCBQaGFzZXIgZnJvbSAncGhhc2VyJztcbmltcG9ydCB7IHNmeCB9IGZyb20gJy4uL2F1ZGlvJztcbmltcG9ydCB7IGdldEJlc3RTY29yZSwgb25CZXN0U2NvcmVDaGFuZ2UgfSBmcm9tICcuLi9zdG9yYWdlJztcblxuaW50ZXJmYWNlIFBldGFsIHtcbiAgc3ByaXRlOiBQaGFzZXIuR2FtZU9iamVjdHMuSW1hZ2U7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHJvdFNwZWVkOiBudW1iZXI7XG4gIHN3YXlQaGFzZTogbnVtYmVyO1xufVxuXG5leHBvcnQgY2xhc3MgVGl0bGVTY2VuZSBleHRlbmRzIFBoYXNlci5TY2VuZSB7XG4gIHByaXZhdGUgYmdTa3khOiBQaGFzZXIuR2FtZU9iamVjdHMuVGlsZVNwcml0ZTtcbiAgcHJpdmF0ZSBiZ01hY2hpeWEhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGlsZVNwcml0ZTtcbiAgcHJpdmF0ZSBncm91bmRTdHJpcCE6IFBoYXNlci5HYW1lT2JqZWN0cy5UaWxlU3ByaXRlO1xuICBwcml2YXRlIGF5YW1lQXJ0ITogUGhhc2VyLkdhbWVPYmplY3RzLkltYWdlO1xuICBwcml2YXRlIHRpdGxlR3JvdXAhOiBQaGFzZXIuR2FtZU9iamVjdHMuQ29udGFpbmVyO1xuICBwcml2YXRlIHN0YXJ0QnRuITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSBndWlkZUJveCE6IFBoYXNlci5HYW1lT2JqZWN0cy5Db250YWluZXI7XG4gIHByaXZhdGUgYmVzdFRleHQhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBtdXRlQnRuITogUGhhc2VyLkdhbWVPYmplY3RzLkNvbnRhaW5lcjtcbiAgcHJpdmF0ZSBtdXRlTGFiZWwhOiBQaGFzZXIuR2FtZU9iamVjdHMuVGV4dDtcbiAgcHJpdmF0ZSBwZXRhbHM6IFBldGFsW10gPSBbXTtcbiAgcHJpdmF0ZSBzdGFydGluZyA9IGZhbHNlO1xuICBwcml2YXRlIHVuc3ViQmVzdD86ICgpID0+IHZvaWQ7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgc3VwZXIoJ1RpdGxlU2NlbmUnKTtcbiAgfVxuXG4gIGluaXQoKTogdm9pZCB7XG4gICAgdGhpcy5zdGFydGluZyA9IGZhbHNlO1xuICAgIHRoaXMucGV0YWxzID0gW107XG4gIH1cblxuICBjcmVhdGUoKTogdm9pZCB7XG4gICAgY29uc3QgeyB3aWR0aCwgaGVpZ2h0IH0gPSB0aGlzLnNjYWxlO1xuXG4gICAgLy8gMS4gTGl2ZSBhbmltYXRlZCBVa2l5by1lIG11bHRpLWxheWVyIHBhcmFsbGF4IHdvcmxkXG4gICAgdGhpcy5iZ1NreSA9IHRoaXMuYWRkLnRpbGVTcHJpdGUoMCwgMCwgd2lkdGgsIGhlaWdodCwgJ2JnX3NreScpLnNldE9yaWdpbigwLCAwKS5zZXREZXB0aCgwKTtcbiAgICB0aGlzLmJnTWFjaGl5YSA9IHRoaXMuYWRkLnRpbGVTcHJpdGUoMCwgMCwgd2lkdGgsIGhlaWdodCwgJ2JnX21hY2hpeWEnKS5zZXRPcmlnaW4oMCwgMCkuc2V0RGVwdGgoMik7XG4gICAgdGhpcy5ncm91bmRTdHJpcCA9IHRoaXMuYWRkLnRpbGVTcHJpdGUoMCwgMCwgd2lkdGgsIDE2MCwgJ2dyb3VuZF9jb2JibGUnKS5zZXRPcmlnaW4oMCwgMCkuc2V0RGVwdGgoNCk7XG5cbiAgICAvLyBTdWJ0bGUgYXRtb3NwaGVyaWMgZHVzayBncmFkaWVudCB2ZWlsIGZvciBjcmlzcCB0ZXh0IHJlYWRhYmlsaXR5XG4gICAgY29uc3QgdmVpbCA9IHRoaXMuYWRkLnJlY3RhbmdsZSgwLCAwLCB3aWR0aCwgaGVpZ2h0LCAweDE2MGEyNCwgMC4yMikuc2V0T3JpZ2luKDAsIDApLnNldERlcHRoKDUpO1xuICAgIHZlaWwuc2V0TmFtZSgndmVpbCcpO1xuXG4gICAgLy8gMi4gV2Fpc3Qtc2hvdCBBeWFtZSB0aXRsZSBpbGx1c3RyYXRpb24gKHRvcCBvZiBoZWFkIHRvIG9iaS93YWlzdCwgaGFuZHMgaG9sZGluZyBuYWdpbmF0YSB2aXNpYmxlKVxuICAgIGNvbnN0IHRpdGxlQXJ0S2V5ID0gdGhpcy5lbnN1cmVUaXRsZVdhaXN0VGV4dHVyZSgpO1xuICAgIHRoaXMuYXlhbWVBcnQgPSB0aGlzLmFkZC5pbWFnZSgwLCAwLCB0aXRsZUFydEtleSkuc2V0RGVwdGgoNik7XG5cbiAgICAvLyAzLiBEcmlmdGluZyBzYWt1cmEgcGV0YWxzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyNDsgaSsrKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5hZGRcbiAgICAgICAgLmltYWdlKFBoYXNlci5NYXRoLkJldHdlZW4oMCwgd2lkdGgpLCBQaGFzZXIuTWF0aC5CZXR3ZWVuKDAsIGhlaWdodCksICdzYWt1cmFfcGV0YWwnKVxuICAgICAgICAuc2V0RGVwdGgoNylcbiAgICAgICAgLnNldFNjYWxlKFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigwLjQ1LCAxLjE1KSlcbiAgICAgICAgLnNldEFscGhhKFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigwLjY1LCAwLjk1KSk7XG4gICAgICB0aGlzLnBldGFscy5wdXNoKHtcbiAgICAgICAgc3ByaXRlOiBwLFxuICAgICAgICB2eDogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKC01NSwgLTIyKSxcbiAgICAgICAgdnk6IFBoYXNlci5NYXRoLkZsb2F0QmV0d2VlbigyMCwgNTIpLFxuICAgICAgICByb3RTcGVlZDogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKC0yLjIsIDIuMiksXG4gICAgICAgIHN3YXlQaGFzZTogUGhhc2VyLk1hdGguRmxvYXRCZXR3ZWVuKDAsIE1hdGguUEkgKiAyKSxcbiAgICAgIH0pO1xuICAgIH1cblxuICAgIC8vIDQuIFRpdGxlIGNyZXN0ICYgY2FsbGlncmFwaHkgY29udGFpbmVyXG4gICAgdGhpcy50aXRsZUdyb3VwID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDEwKTtcbiAgICBjb25zdCB0aXRsZUJhY2tpbmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIHRpdGxlQmFja2luZy5maWxsU3R5bGUoMHgxZjBmMzAsIDAuNzgpO1xuICAgIHRpdGxlQmFja2luZy5maWxsUm91bmRlZFJlY3QoLTIxNSwgLTYyLCA0MzAsIDEyNCwgMTQpO1xuICAgIHRpdGxlQmFja2luZy5saW5lU3R5bGUoMi41LCAweGU2YmU2YSwgMC45NSk7XG4gICAgdGl0bGVCYWNraW5nLnN0cm9rZVJvdW5kZWRSZWN0KC0yMTUsIC02MiwgNDMwLCAxMjQsIDE0KTtcbiAgICB0aXRsZUJhY2tpbmcubGluZVN0eWxlKDEsIDB4ZjdhOGM4LCAwLjU1KTtcbiAgICB0aXRsZUJhY2tpbmcuc3Ryb2tlUm91bmRlZFJlY3QoLTIwOSwgLTU2LCA0MTgsIDExMiwgMTApO1xuXG4gICAgY29uc3QgbWFpblRpdGxlID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIC0xNiwgJ1x1NUY2OVx1NjExQlx1MzA2RVx1ODU5OVx1NTIwMFx1N0Q3NVx1NURGQicsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnNDJweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY2ZTAnLFxuICAgICAgICBzdHJva2U6ICcjMzYxMzQ3JyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IHN1YlRpdGxlID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDMyLCAnXHUzMDFDIFx1Njg1Q1x1ODJCMVx1NzVCRVx1OEQ3MCBcdTMwMUMnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIE1pbmNobyBQcm9OXCIsIFwiWXUgTWluY2hvXCIsIFwiTm90byBTZXJpZiBDSksgSlBcIiwgR2VvcmdpYSwgc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzI0cHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZiZGQ5JyxcbiAgICAgICAgc3Ryb2tlOiAnIzJkMGYzYScsXG4gICAgICAgIHN0cm9rZVRoaWNrbmVzczogNCxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG5cbiAgICB0aGlzLnRpdGxlR3JvdXAuYWRkKFt0aXRsZUJhY2tpbmcsIG1haW5UaXRsZSwgc3ViVGl0bGVdKTtcblxuICAgIC8vIDUuIFBlcnNvbmFsIEJlc3QgYmFkZ2VcbiAgICB0aGlzLmJlc3RUZXh0ID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIHRoaXMuZm9ybWF0QmVzdFRleHQoZ2V0QmVzdFNjb3JlKCkpLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgXCJOb3RvIFNhbnMgQ0pLIEpQXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE4cHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZlMzk0JyxcbiAgICAgICAgYmFja2dyb3VuZENvbG9yOiAncmdiYSgzMCwgMTQsIDQ2LCAwLjc4KScsXG4gICAgICAgIHBhZGRpbmc6IHsgeDogMTQsIHk6IDYgfSxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSlcbiAgICAgIC5zZXREZXB0aCgxMSk7XG5cbiAgICB0aGlzLnVuc3ViQmVzdCA9IG9uQmVzdFNjb3JlQ2hhbmdlKChiZXN0KSA9PiB7XG4gICAgICBpZiAodGhpcy5iZXN0VGV4dCAmJiB0aGlzLmJlc3RUZXh0LmFjdGl2ZSkge1xuICAgICAgICB0aGlzLmJlc3RUZXh0LnNldFRleHQodGhpcy5mb3JtYXRCZXN0VGV4dChiZXN0KSk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICAvLyA2LiBTdGFydCBDVEEgYnV0dG9uIChsYXJnZSwgdGFjdGlsZSwgPjQ0cHggdGFsbClcbiAgICB0aGlzLnN0YXJ0QnRuID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDEyKTtcbiAgICBjb25zdCBidG5CZyA9IHRoaXMuYWRkLmdyYXBoaWNzKCk7XG4gICAgYnRuQmcuZmlsbFN0eWxlKDB4YjgyOTVjLCAxKTtcbiAgICBidG5CZy5maWxsUm91bmRlZFJlY3QoLTEyNiwgLTMyLCAyNTIsIDY0LCAzMik7XG4gICAgYnRuQmcubGluZVN0eWxlKDMsIDB4ZjVkMDdhLCAxKTtcbiAgICBidG5CZy5zdHJva2VSb3VuZGVkUmVjdCgtMTI2LCAtMzIsIDI1MiwgNjQsIDMyKTtcblxuICAgIGNvbnN0IGJ0blRleHQgPSB0aGlzLmFkZFxuICAgICAgLnRleHQoMCwgMCwgJ1x1NTFGQVx1OTY2M1x1MzA1OVx1MzA4QicsIHtcbiAgICAgICAgZm9udEZhbWlseTogJ1wiSGlyYWdpbm8gTWluY2hvIFByb05cIiwgXCJZdSBNaW5jaG9cIiwgXCJOb3RvIFNlcmlmIENKSyBKUFwiLCBHZW9yZ2lhLCBzZXJpZicsXG4gICAgICAgIGZvbnRTaXplOiAnMjhweCcsXG4gICAgICAgIGZvbnRTdHlsZTogJ2JvbGQnLFxuICAgICAgICBjb2xvcjogJyNmZmY5ZWMnLFxuICAgICAgICBzdHJva2U6ICcjNGEwYzIzJyxcbiAgICAgICAgc3Ryb2tlVGhpY2tuZXNzOiA0LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcblxuICAgIGNvbnN0IGJ0blpvbmUgPSB0aGlzLmFkZFxuICAgICAgLnpvbmUoMCwgMCwgMjYwLCA3MilcbiAgICAgIC5zZXRJbnRlcmFjdGl2ZSh7IHVzZUhhbmRDdXJzb3I6IHRydWUgfSk7XG5cbiAgICBidG5ab25lLm9uKCdwb2ludGVyZG93bicsICgpID0+IHtcbiAgICAgIHRoaXMuc3RhcnRCdG4uc2V0U2NhbGUoMC45NSk7XG4gICAgICB0aGlzLmJlZ2luR2FtZSgpO1xuICAgIH0pO1xuICAgIGJ0blpvbmUub24oJ3BvaW50ZXJ1cCcsICgpID0+IHRoaXMuc3RhcnRCdG4uc2V0U2NhbGUoMSkpO1xuICAgIGJ0blpvbmUub24oJ3BvaW50ZXJvdXQnLCAoKSA9PiB0aGlzLnN0YXJ0QnRuLnNldFNjYWxlKDEpKTtcblxuICAgIHRoaXMuc3RhcnRCdG4uYWRkKFtidG5CZywgYnRuVGV4dCwgYnRuWm9uZV0pO1xuXG4gICAgLy8gR2VudGxlIHB1bHNlIGFuaW1hdGlvbiBvbiBDVEFcbiAgICB0aGlzLnR3ZWVucy5hZGQoe1xuICAgICAgdGFyZ2V0czogdGhpcy5zdGFydEJ0bixcbiAgICAgIHNjYWxlOiB7IGZyb206IDEsIHRvOiAxLjA0IH0sXG4gICAgICBkdXJhdGlvbjogOTUwLFxuICAgICAgeW95bzogdHJ1ZSxcbiAgICAgIHJlcGVhdDogLTEsXG4gICAgICBlYXNlOiAnU2luZS5lYXNlSW5PdXQnLFxuICAgIH0pO1xuXG4gICAgLy8gNy4gQ29tcGFjdCBjb250cm9sIGd1aWRlIHBsYXRlXG4gICAgY29uc3QgaXNDb2Fyc2UgPSB3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpPy5tYXRjaGVzID8/IGZhbHNlO1xuICAgIGNvbnN0IGd1aWRlTGluZXMgPSBpc0NvYXJzZVxuICAgICAgPyAnXHUzMEJGXHUzMEMzXHUzMEQ3XHVGRjFBXHU4NTk5XHUzMDRFXHU2MjU1XHUzMDQ0IC8gXHU3QTdBXHU0RTJEXHU1NkRFXHU4RUUyXHU2NUFDXHUzMDhBXFxuXHU0RTBBXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjFBXHU2OEQyXHU5QUQ4XHU4REYzXHUzMDczXHUzMDAwXHU0RTBCXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHVGRjFBXHU2RUQxXHUzMDhBXHU4RkJDXHUzMDdGXFxuXHU5NTc3XHU2MkJDXHUzMDU3XHVGRjFBXHU4NTk5XHU1MjAwXHU1NkRFXHU4RUUyXHVGRjA4XHU5OERCXHU2NzY1XHU3NEU2XHU5NjMyXHU1RkExXHVGRjA5J1xuICAgICAgOiAnXHUzMEFGXHUzMEVBXHUzMEMzXHUzMEFGIC8gU3BhY2VcdUZGMUFcdTg1OTlcdTMwNEVcdTYyNTVcdTMwNDRcdTMwRkJcdTdBN0FcdTRFMkRcdTU2REVcdThFRTJcdTY1QUNcdTMwOEFcXG5cdTRFMEFcdTMwQzlcdTMwRTlcdTMwQzNcdTMwQjAgLyBXXHUzMEZCXHUyMTkxXHVGRjFBXHU2OEQyXHU5QUQ4XHU4REYzXHUzMDczXHUzMDAwXHU0RTBCXHUzMEM5XHUzMEU5XHUzMEMzXHUzMEIwIC8gU1x1MzBGQlx1MjE5M1x1RkYxQVx1NkVEMVx1MzA4QVx1OEZCQ1x1MzA3Rlxcblx1OTU3N1x1NjJCQ1x1MzA1NyAvIFNoaWZ0XHVGRjFBXHU4NTk5XHU1MjAwXHU1NkRFXHU4RUUyXHVGRjA4XHU5OERCXHU2NzY1XHU3NEU2XHU5NjMyXHU1RkExXHVGRjA5JztcblxuICAgIHRoaXMuZ3VpZGVCb3ggPSB0aGlzLmFkZC5jb250YWluZXIoMCwgMCkuc2V0RGVwdGgoMTEpO1xuICAgIGNvbnN0IGd1aWRlVGV4dCA9IHRoaXMuYWRkXG4gICAgICAudGV4dCgwLCAwLCBndWlkZUxpbmVzLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgXCJOb3RvIFNhbnMgQ0pLIEpQXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE0cHgnLFxuICAgICAgICBjb2xvcjogJyNmNWVhZjknLFxuICAgICAgICBhbGlnbjogJ2NlbnRlcicsXG4gICAgICAgIGxpbmVTcGFjaW5nOiA2LFxuICAgICAgfSlcbiAgICAgIC5zZXRPcmlnaW4oMC41KTtcbiAgICBjb25zdCBndyA9IE1hdGgubWF4KDMwMCwgZ3VpZGVUZXh0LndpZHRoICsgMjgpO1xuICAgIGNvbnN0IGdoID0gZ3VpZGVUZXh0LmhlaWdodCArIDE4O1xuICAgIGNvbnN0IGd1aWRlQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIGd1aWRlQmcuZmlsbFN0eWxlKDB4MWEwZDI4LCAwLjc4KTtcbiAgICBndWlkZUJnLmZpbGxSb3VuZGVkUmVjdCgtZ3cgLyAyLCAtZ2ggLyAyLCBndywgZ2gsIDEwKTtcbiAgICBndWlkZUJnLmxpbmVTdHlsZSgxLjUsIDB4Yzc5ZGUwLCAwLjYpO1xuICAgIGd1aWRlQmcuc3Ryb2tlUm91bmRlZFJlY3QoLWd3IC8gMiwgLWdoIC8gMiwgZ3csIGdoLCAxMCk7XG4gICAgdGhpcy5ndWlkZUJveC5hZGQoW2d1aWRlQmcsIGd1aWRlVGV4dF0pO1xuXG4gICAgLy8gOC4gVG9wLXJpZ2h0IFNvdW5kIFRvZ2dsZSBidXR0b24gKGNsZWFyIG9mIHRvcC1sZWZ0IGhvc3QgbWVudSEpXG4gICAgdGhpcy5tdXRlQnRuID0gdGhpcy5hZGQuY29udGFpbmVyKDAsIDApLnNldERlcHRoKDE1KTtcbiAgICBjb25zdCBtdXRlQmcgPSB0aGlzLmFkZC5ncmFwaGljcygpO1xuICAgIG11dGVCZy5maWxsU3R5bGUoMHgxZTEwMmUsIDAuODIpO1xuICAgIG11dGVCZy5maWxsUm91bmRlZFJlY3QoLTUyLCAtMjIsIDEwNCwgNDQsIDIyKTtcbiAgICBtdXRlQmcubGluZVN0eWxlKDEuNSwgMHhlOGM0NzQsIDAuODUpO1xuICAgIG11dGVCZy5zdHJva2VSb3VuZGVkUmVjdCgtNTIsIC0yMiwgMTA0LCA0NCwgMjIpO1xuICAgIHRoaXMubXV0ZUxhYmVsID0gdGhpcy5hZGRcbiAgICAgIC50ZXh0KDAsIDAsIHNmeC5pc011dGVkKCkgPyAnXHU5N0YzXHVGRjFBXHU2RDg4JyA6ICdcdTk3RjNcdUZGMUFcdTUxNjUnLCB7XG4gICAgICAgIGZvbnRGYW1pbHk6ICdcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgXCJOb3RvIFNhbnMgQ0pLIEpQXCIsIHNhbnMtc2VyaWYnLFxuICAgICAgICBmb250U2l6ZTogJzE1cHgnLFxuICAgICAgICBmb250U3R5bGU6ICdib2xkJyxcbiAgICAgICAgY29sb3I6ICcjZmZmNGQ2JyxcbiAgICAgIH0pXG4gICAgICAuc2V0T3JpZ2luKDAuNSk7XG4gICAgY29uc3QgbXV0ZVpvbmUgPSB0aGlzLmFkZC56b25lKDAsIDAsIDEwNCwgNDQpLnNldEludGVyYWN0aXZlKHsgdXNlSGFuZEN1cnNvcjogdHJ1ZSB9KTtcbiAgICBtdXRlWm9uZS5vbigncG9pbnRlcmRvd24nLCAocG9pbnRlcjogUGhhc2VyLklucHV0LlBvaW50ZXIpID0+IHtcbiAgICAgIHBvaW50ZXIuZXZlbnQ/LnN0b3BQcm9wYWdhdGlvbj8uKCk7XG4gICAgICBjb25zdCBtdXRlZCA9IHNmeC50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLm11dGVMYWJlbC5zZXRUZXh0KG11dGVkID8gJ1x1OTdGM1x1RkYxQVx1NkQ4OCcgOiAnXHU5N0YzXHVGRjFBXHU1MTY1Jyk7XG4gICAgICBpZiAoIW11dGVkKSBzZngucGxheVVpVGFwKCk7XG4gICAgfSk7XG4gICAgdGhpcy5tdXRlQnRuLmFkZChbbXV0ZUJnLCB0aGlzLm11dGVMYWJlbCwgbXV0ZVpvbmVdKTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0IHRvIHN0YXJ0XG4gICAgdGhpcy5pbnB1dC5rZXlib2FyZD8ub24oJ2tleWRvd24tU1BBQ0UnLCAoKSA9PiB0aGlzLmJlZ2luR2FtZSgpKTtcbiAgICB0aGlzLmlucHV0LmtleWJvYXJkPy5vbigna2V5ZG93bi1FTlRFUicsICgpID0+IHRoaXMuYmVnaW5HYW1lKCkpO1xuXG4gICAgLy8gSW5pdGlhbCByZXNwb25zaXZlIGxheW91dCArIHJlc2l6ZSBsaXN0ZW5lclxuICAgIHRoaXMubGF5b3V0KHdpZHRoLCBoZWlnaHQpO1xuICAgIHRoaXMuc2NhbGUub24oJ3Jlc2l6ZScsIHRoaXMuaGFuZGxlUmVzaXplLCB0aGlzKTtcblxuICAgIHRoaXMuZXZlbnRzLm9uY2UoJ3NodXRkb3duJywgKCkgPT4ge1xuICAgICAgdGhpcy5zY2FsZS5vZmYoJ3Jlc2l6ZScsIHRoaXMuaGFuZGxlUmVzaXplLCB0aGlzKTtcbiAgICAgIHRoaXMudW5zdWJCZXN0Py4oKTtcbiAgICB9KTtcblxuICAgIC8vIFVwZGF0ZSB3aW5kb3cuZ2FtZSBzdGF0ZSBoYW5kbGVcbiAgICBpZiAod2luZG93LmdhbWUpIHtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXRlLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5zY29yZSA9IDA7XG4gICAgICB3aW5kb3cuZ2FtZS5zdGF0ZS5iZXN0U2NvcmUgPSBnZXRCZXN0U2NvcmUoKTtcbiAgICAgIHdpbmRvdy5nYW1lLnN0YXJ0UnVuID0gKCkgPT4gdGhpcy5iZWdpbkdhbWUoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZVRpdGxlV2Fpc3RUZXh0dXJlKCk6IHN0cmluZyB7XG4gICAgY29uc3Qgd2Fpc3RLZXkgPSAnYXJ0X3RpdGxlX3dhaXN0JztcbiAgICBpZiAodGhpcy50ZXh0dXJlcy5leGlzdHMod2Fpc3RLZXkpKSB7XG4gICAgICByZXR1cm4gd2Fpc3RLZXk7XG4gICAgfVxuICAgIGNvbnN0IHRleCA9IHRoaXMudGV4dHVyZXMuZ2V0KCdhcnRfdGl0bGUnKTtcbiAgICBjb25zdCBzb3VyY2UgPSB0ZXg/LmdldFNvdXJjZUltYWdlKCkgYXMgSFRNTEltYWdlRWxlbWVudCB8IEhUTUxDYW52YXNFbGVtZW50IHwgdW5kZWZpbmVkO1xuICAgIGlmICghc291cmNlKSB7XG4gICAgICByZXR1cm4gJ2FydF90aXRsZSc7XG4gICAgfVxuXG4gICAgY29uc3Qgc3JjVyA9IHNvdXJjZS53aWR0aCB8fCA4NjQ7XG4gICAgY29uc3Qgc3JjSCA9IHNvdXJjZS5oZWlnaHQgfHwgMTE1MjtcbiAgICAvLyBDcm9wIGZyb20ganVzdCBhYm92ZSBuYWdpbmF0YSB0aXAgLyBoYWlyIGJ1biAoeT0yMCkgZG93biB0byBiZWxvdyBvYmksIHdhaXN0LCBhbmQgbG93ZXIgaGFuZCAoeT02NjApXG4gICAgY29uc3QgY3JvcFkgPSBNYXRoLnJvdW5kKHNyY0ggKiAoMjAgLyAxMTUyKSk7XG4gICAgY29uc3QgY3JvcEJvdHRvbSA9IE1hdGgucm91bmQoc3JjSCAqICg2NjAgLyAxMTUyKSk7XG4gICAgY29uc3QgY3JvcEggPSBNYXRoLm1heCgxLCBjcm9wQm90dG9tIC0gY3JvcFkpO1xuXG4gICAgY29uc3QgY2FudmFzVGV4ID0gdGhpcy50ZXh0dXJlcy5jcmVhdGVDYW52YXMod2Fpc3RLZXksIHNyY1csIGNyb3BIKTtcbiAgICBpZiAoIWNhbnZhc1RleCkge1xuICAgICAgcmV0dXJuICdhcnRfdGl0bGUnO1xuICAgIH1cbiAgICBjb25zdCBjdHggPSBjYW52YXNUZXguZ2V0Q29udGV4dCgpO1xuICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgc3JjVywgY3JvcEgpO1xuICAgIGN0eC5kcmF3SW1hZ2Uoc291cmNlLCAwLCBjcm9wWSwgc3JjVywgY3JvcEgsIDAsIDAsIHNyY1csIGNyb3BIKTtcblxuICAgIC8vIFN1YnRsZSBzb2Z0IGZhZGUgb24gdGhlIGJvdHRvbSAyMnB4IHNvIHRoZSB3YWlzdCBlZGdlIGJsZW5kcyBjbGVhbmx5IGluIHBvcnRyYWl0IGFuZCBsYW5kc2NhcGVcbiAgICBjb25zdCBmYWRlSCA9IE1hdGgubWF4KDEyLCBNYXRoLnJvdW5kKGNyb3BIICogMC4wMzUpKTtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5nbG9iYWxDb21wb3NpdGVPcGVyYXRpb24gPSAnZGVzdGluYXRpb24tb3V0JztcbiAgICBjb25zdCBncmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KDAsIGNyb3BIIC0gZmFkZUgsIDAsIGNyb3BIKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSgwLCAwLCAwLCAwKScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDAsIDAsIDAsIDEpJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIGNyb3BIIC0gZmFkZUgsIHNyY1csIGZhZGVIKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgY2FudmFzVGV4LnJlZnJlc2goKTtcbiAgICByZXR1cm4gd2Fpc3RLZXk7XG4gIH1cblxuICBwcml2YXRlIGZvcm1hdEJlc3RUZXh0KGJlc3Q6IG51bWJlcik6IHN0cmluZyB7XG4gICAgcmV0dXJuIGBcdTgxRUFcdTVERjFcdTMwRDlcdTMwQjlcdTMwQzhcdUZGMUEke2Jlc3QudG9Mb2NhbGVTdHJpbmcoKX0gXHU3MEI5YDtcbiAgfVxuXG4gIHByaXZhdGUgaGFuZGxlUmVzaXplKGdhbWVTaXplOiBQaGFzZXIuU3RydWN0cy5TaXplKTogdm9pZCB7XG4gICAgdGhpcy5sYXlvdXQoZ2FtZVNpemUud2lkdGgsIGdhbWVTaXplLmhlaWdodCk7XG4gIH1cblxuICBwcml2YXRlIGxheW91dCh3OiBudW1iZXIsIGg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGlzUG9ydHJhaXQgPSBoID4gdyAqIDEuMDU7XG5cbiAgICAvLyBTa3kgJiBNYWNoaXlhIHBhcmFsbGF4IGZpdFxuICAgIHRoaXMuYmdTa3kuc2V0U2l6ZSh3LCBoKTtcbiAgICBjb25zdCBza3lTY2FsZSA9IGggLyAxMDI0O1xuICAgIHRoaXMuYmdTa3kuc2V0VGlsZVNjYWxlKHNreVNjYWxlLCBza3lTY2FsZSk7XG5cbiAgICBjb25zdCBncm91bmRIID0gTWF0aC5tYXgoNzYsIE1hdGgucm91bmQoaCAqIDAuMTQpKTtcbiAgICB0aGlzLmdyb3VuZFN0cmlwLnNldFBvc2l0aW9uKDAsIGggLSBncm91bmRIKTtcbiAgICB0aGlzLmdyb3VuZFN0cmlwLnNldFNpemUodywgZ3JvdW5kSCk7XG4gICAgY29uc3QgZ1NjYWxlID0gZ3JvdW5kSCAvIDIyMDtcbiAgICB0aGlzLmdyb3VuZFN0cmlwLnNldFRpbGVTY2FsZShnU2NhbGUsIGdTY2FsZSk7XG5cbiAgICBjb25zdCBtYWNoaXlhSCA9IE1hdGgucm91bmQoaCAqIDAuNjIpO1xuICAgIHRoaXMuYmdNYWNoaXlhLnNldFBvc2l0aW9uKDAsIGggLSBncm91bmRIIC0gbWFjaGl5YUggKyAyNCk7XG4gICAgdGhpcy5iZ01hY2hpeWEuc2V0U2l6ZSh3LCBtYWNoaXlhSCk7XG4gICAgY29uc3QgbVNjYWxlID0gbWFjaGl5YUggLyAxMDI0O1xuICAgIHRoaXMuYmdNYWNoaXlhLnNldFRpbGVTY2FsZShtU2NhbGUsIG1TY2FsZSk7XG5cbiAgICBjb25zdCB2ZWlsID0gdGhpcy5jaGlsZHJlbi5nZXRCeU5hbWUoJ3ZlaWwnKSBhcyBQaGFzZXIuR2FtZU9iamVjdHMuUmVjdGFuZ2xlIHwgbnVsbDtcbiAgICBpZiAodmVpbCkge1xuICAgICAgdmVpbC5zZXRTaXplKHcsIGgpO1xuICAgIH1cblxuICAgIC8vIE11dGUgYnV0dG9uIHRvcC1yaWdodCB3aXRoIHNhZmUgbWFyZ2luXG4gICAgdGhpcy5tdXRlQnRuLnNldFBvc2l0aW9uKHcgLSA2NCwgMzQpO1xuXG4gICAgaWYgKGlzUG9ydHJhaXQpIHtcbiAgICAgIC8vIFBvcnRyYWl0IGxheW91dDogVGl0bGUgYXQgdG9wLCBlbmxhcmdlZCB3YWlzdC1zaG90IEF5YW1lIGNsZWFubHkgYmV0d2VlbiBUaXRsZSBhbmQgQmVzdC9DVEEgKHplcm8gb3ZlcmxhcCEpXG4gICAgICBjb25zdCB0aXRsZVNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAyOCkgLyA0MzApO1xuICAgICAgY29uc3QgdGl0bGVIYWxmSCA9IDYyICogdGl0bGVTY2FsZTtcbiAgICAgIGNvbnN0IHRpdGxlWSA9IE1hdGgubWF4KDY2ICsgdGl0bGVIYWxmSCwgaCAqIDAuMTQ1KTtcbiAgICAgIHRoaXMudGl0bGVHcm91cC5zZXRTY2FsZSh0aXRsZVNjYWxlKS5zZXRQb3NpdGlvbih3ICogMC41LCB0aXRsZVkpO1xuXG4gICAgICBjb25zdCBndWlkZVNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSAyNCkgLyAzNjApO1xuICAgICAgY29uc3QgZ3VpZGVZID0gTWF0aC5taW4oaCAtIDQ0LCBoICogMC45MzUpO1xuICAgICAgdGhpcy5ndWlkZUJveC5zZXRTY2FsZShndWlkZVNjYWxlKS5zZXRQb3NpdGlvbih3ICogMC41LCBndWlkZVkpO1xuXG4gICAgICBjb25zdCBzdGFydEJ0blNjYWxlID0gTWF0aC5taW4oMSwgKHcgLSA0MCkgLyAyODApO1xuICAgICAgY29uc3Qgc3RhcnRCdG5ZID0gTWF0aC5taW4oZ3VpZGVZIC0gNzYsIGggKiAwLjgzNSk7XG4gICAgICB0aGlzLnN0YXJ0QnRuLnNldFNjYWxlKHN0YXJ0QnRuU2NhbGUpLnNldFBvc2l0aW9uKHcgKiAwLjUsIHN0YXJ0QnRuWSk7XG5cbiAgICAgIGNvbnN0IGJlc3RZID0gc3RhcnRCdG5ZIC0gNTI7XG4gICAgICB0aGlzLmJlc3RUZXh0LnNldFBvc2l0aW9uKHcgKiAwLjUsIGJlc3RZKTtcblxuICAgICAgY29uc3QgYXJ0VG9wTGltaXQgPSB0aXRsZVkgKyB0aXRsZUhhbGZIICsgNjtcbiAgICAgIGNvbnN0IGFydEJvdHRvbUxpbWl0ID0gYmVzdFkgLSAyMDtcbiAgICAgIGNvbnN0IGF2YWlsSCA9IE1hdGgubWF4KDE2MCwgYXJ0Qm90dG9tTGltaXQgLSBhcnRUb3BMaW1pdCk7XG4gICAgICAvLyBLZWVwIGJvdGggbmFnaW5hdGEtaG9sZGluZyBoYW5kcyAoc3Bhbm5pbmcgfjQzMHB4IGFyb3VuZCBjZW50ZXIgaW4gODY0cHggdGV4dHVyZSkgY29tZm9ydGFibHkgaW5zaWRlIHZpZXdwb3J0IHdpZHRoXG4gICAgICBjb25zdCBtYXhTY2FsZUJ5SGFuZHMgPSAodyAtIDE2KSAvIDQ0MDtcbiAgICAgIGNvbnN0IGFydFNjYWxlID0gTWF0aC5taW4oYXZhaWxIIC8gdGhpcy5heWFtZUFydC5oZWlnaHQsIG1heFNjYWxlQnlIYW5kcyk7XG4gICAgICB0aGlzLmF5YW1lQXJ0XG4gICAgICAgIC5zZXRTY2FsZShhcnRTY2FsZSlcbiAgICAgICAgLnNldE9yaWdpbigwLjUsIDEpXG4gICAgICAgIC5zZXRQb3NpdGlvbih3ICogMC41LCBhcnRCb3R0b21MaW1pdCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIExhbmRzY2FwZSBsYXlvdXQ6IFRpdGxlICYgQ1RBIG9uIGxlZnQsIGVubGFyZ2VkIHdhaXN0LXNob3QgQXlhbWUgcmlzaW5nIGZyb20gYm90dG9tLXJpZ2h0IHdpdGggemVybyBvdmVybGFwXG4gICAgICBjb25zdCBsZWZ0WCA9IHcgKiAwLjMwO1xuICAgICAgY29uc3QgdGl0bGVTY2FsZSA9IE1hdGgubWluKDEsICh3ICogMC40OCkgLyA0MzAsIChoICogMC4zMCkgLyAxMjQpO1xuICAgICAgdGhpcy50aXRsZUdyb3VwLnNldFNjYWxlKHRpdGxlU2NhbGUpLnNldFBvc2l0aW9uKGxlZnRYLCBoICogMC4yNCk7XG5cbiAgICAgIHRoaXMuYmVzdFRleHQuc2V0UG9zaXRpb24obGVmdFgsIGggKiAwLjQ1KTtcblxuICAgICAgY29uc3QgYnRuU2NhbGUgPSBNYXRoLm1pbigxLCBoIC8gNDYwKTtcbiAgICAgIHRoaXMuc3RhcnRCdG4uc2V0U2NhbGUoYnRuU2NhbGUpLnNldFBvc2l0aW9uKGxlZnRYLCBoICogMC42MSk7XG5cbiAgICAgIGNvbnN0IGd1aWRlU2NhbGUgPSBNYXRoLm1pbigxLCAodyAqIDAuNTApIC8gNDIwLCBoIC8gNDgwKTtcbiAgICAgIHRoaXMuZ3VpZGVCb3guc2V0U2NhbGUoZ3VpZGVTY2FsZSkuc2V0UG9zaXRpb24obGVmdFgsIE1hdGgubWluKGggLSA0MiwgaCAqIDAuODUpKTtcblxuICAgICAgY29uc3QgbGVmdFVpUmlnaHRFZGdlID0gbGVmdFggKyBNYXRoLm1heCgyMTUgKiB0aXRsZVNjYWxlLCAxMzAgKiBidG5TY2FsZSk7XG4gICAgICBjb25zdCBhcnRYID0gTWF0aC5tYXgodyAqIDAuNzUsIGxlZnRVaVJpZ2h0RWRnZSArICh3IC0gbGVmdFVpUmlnaHRFZGdlKSAqIDAuNTIpO1xuICAgICAgY29uc3QgYXZhaWxIID0gaCAqIDAuOTY7XG4gICAgICAvLyBMb3dlciBoYW5kICsgbmFnaW5hdGEgc2hhZnQgZXh0ZW5kIH4yNzBweCBsZWZ0IG9mIGNlbnRlciBpbiB0ZXh0dXJlOyBrZWVwIGNsZWFyIG9mIGxlZnQgVUkgY29sdW1uXG4gICAgICBjb25zdCBtYXhTY2FsZUJ5TGVmdENsZWFyYW5jZSA9IE1hdGgubWF4KDAuMjUsIChhcnRYIC0gbGVmdFVpUmlnaHRFZGdlIC0gOCkgLyAyNzUpO1xuICAgICAgY29uc3QgYXJ0U2NhbGUgPSBNYXRoLm1pbihhdmFpbEggLyB0aGlzLmF5YW1lQXJ0LmhlaWdodCwgbWF4U2NhbGVCeUxlZnRDbGVhcmFuY2UpO1xuICAgICAgdGhpcy5heWFtZUFydFxuICAgICAgICAuc2V0U2NhbGUoYXJ0U2NhbGUpXG4gICAgICAgIC5zZXRPcmlnaW4oMC41LCAxKVxuICAgICAgICAuc2V0UG9zaXRpb24oYXJ0WCwgaCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiZWdpbkdhbWUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc3RhcnRpbmcpIHJldHVybjtcbiAgICB0aGlzLnN0YXJ0aW5nID0gdHJ1ZTtcbiAgICBzZngudW5sb2NrKCk7XG4gICAgc2Z4LnBsYXlVaVRhcCgpO1xuICAgIHRoaXMuc2NlbmUuc3RhcnQoJ0dhbWVTY2VuZScpO1xuICB9XG5cbiAgdXBkYXRlKF90aW1lOiBudW1iZXIsIGRlbHRhOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkdCA9IE1hdGgubWluKGRlbHRhLCA1MCkgLyAxMDAwO1xuICAgIGNvbnN0IHsgd2lkdGgsIGhlaWdodCB9ID0gdGhpcy5zY2FsZTtcblxuICAgIC8vIEdlbnRsZSB1a2l5by1lIHBhcmFsbGF4IGRyaWZ0XG4gICAgdGhpcy5iZ1NreS50aWxlUG9zaXRpb25YICs9IDE0ICogZHQ7XG4gICAgdGhpcy5iZ01hY2hpeWEudGlsZVBvc2l0aW9uWCArPSA0OCAqIGR0O1xuICAgIHRoaXMuZ3JvdW5kU3RyaXAudGlsZVBvc2l0aW9uWCArPSAxMTAgKiBkdDtcblxuICAgIC8vIEZsb2F0aW5nIHNha3VyYSBwZXRhbHNcbiAgICBmb3IgKGNvbnN0IHAgb2YgdGhpcy5wZXRhbHMpIHtcbiAgICAgIHAuc3dheVBoYXNlICs9IGR0ICogMi4yO1xuICAgICAgcC5zcHJpdGUueCArPSAocC52eCArIE1hdGguc2luKHAuc3dheVBoYXNlKSAqIDE4KSAqIGR0O1xuICAgICAgcC5zcHJpdGUueSArPSBwLnZ5ICogZHQ7XG4gICAgICBwLnNwcml0ZS5yb3RhdGlvbiArPSBwLnJvdFNwZWVkICogZHQ7XG4gICAgICBpZiAocC5zcHJpdGUueCA8IC0zMCB8fCBwLnNwcml0ZS55ID4gaGVpZ2h0ICsgMzApIHtcbiAgICAgICAgcC5zcHJpdGUueCA9IFBoYXNlci5NYXRoLkJldHdlZW4oTWF0aC5mbG9vcih3aWR0aCAqIDAuMTUpLCB3aWR0aCArIDQwKTtcbiAgICAgICAgcC5zcHJpdGUueSA9IFBoYXNlci5NYXRoLkJldHdlZW4oLTQwLCAtMTApO1xuICAgICAgfVxuICAgIH1cbiAgfVxufVxuIl0sCiAgIm1hcHBpbmdzIjogIjs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7QUFBQTtBQUFBO0FBQUEsYUFBTyxVQUFVLFdBQVc7QUFBQTtBQUFBOzs7QUNBNUIsTUFBQUEsaUJBQW1COzs7QUNBbkIsc0JBQW1COzs7QUNHWixNQUFNLFlBQVk7QUFBQSxJQUN2QjtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLElBQ0E7QUFBQSxJQUNBO0FBQUEsSUFDQTtBQUFBLEVBQ0Y7QUFJQSxNQUFNLGdCQUEwQjtBQUFBLElBQzlCLFFBQVEsQ0FBQyxLQUFLLElBQUk7QUFBQSxJQUNsQixhQUFhLENBQUMsS0FBSyxHQUFHO0FBQUEsSUFDdEIsY0FBYztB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TTtBQUFBLE1BQ25CLFlBQVksZUFBQUEsUUFBTyxNQUFNO0FBQUEsSUFDM0I7QUFBQSxJQUNBLFFBQVE7QUFBQSxNQUNOLFdBQVc7QUFBQSxNQUNYLGNBQWM7QUFBQSxNQUNkLGFBQWE7QUFBQSxJQUNmO0FBQUEsSUFDQSxXQUFXO0FBQUEsTUFDVCxVQUFVLENBQUMsU0FBc0I7QUFDL0IsdUNBQStCLElBQUk7QUFDbkMsWUFBSSxLQUFLLFFBQVE7QUFDZixlQUFLLE9BQU8saUJBQWlCLG9CQUFvQixDQUFDLE1BQU07QUFDdEQsY0FBRSxlQUFlO0FBQUEsVUFDbkIsQ0FBQztBQUFBLFFBQ0g7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLElBQ0EsT0FBTyxDQUFDLFdBQVcsWUFBWSxXQUFXLFdBQVc7QUFBQSxFQUN2RDtBQUVBLE1BQU0sYUFBYSxJQUFJLGVBQUFBLFFBQU8sS0FBSyxNQUFNO0FBRXpDLFNBQU8sT0FBTztBQUFBLElBQ1osT0FBTztBQUFBLE1BQ0wsUUFBUTtBQUFBLE1BQ1IsT0FBTztBQUFBLE1BQ1AsV0FBVyxhQUFhO0FBQUEsTUFDeEIsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsT0FBTztBQUFBLE1BQ1AsWUFBWTtBQUFBLE1BQ1osZUFBZTtBQUFBLE1BQ2YsU0FBUztBQUFBLE1BQ1QsTUFBTTtBQUFBLE1BQ04sT0FBTztBQUFBLE1BQ1AsUUFBUSxFQUFFLEdBQUcsR0FBRyxHQUFHLEdBQUcsT0FBTyxNQUFNO0FBQUEsSUFDckM7QUFBQSxJQUNBLElBQUksU0FBdUI7QUFDekIsWUFBTSxTQUFTLFdBQVcsTUFBTSxTQUFTLFdBQVc7QUFDcEQsVUFBSSxDQUFDLFVBQVUsQ0FBQyxPQUFPLE1BQU0sU0FBUyxFQUFHO0FBQ3pDLFlBQU0sT0FBTyxJQUFJO0FBQ2pCLFVBQUksWUFBWSxLQUFLLElBQUksR0FBRyxPQUFPO0FBQ25DLGFBQU8sWUFBWSxNQUFRO0FBQ3pCLGNBQU0sS0FBSyxLQUFLLElBQUksTUFBTSxTQUFTO0FBQ25DLGVBQU8sZUFBZSxFQUFFO0FBQ3hCLHFCQUFhO0FBQUEsTUFDZjtBQUFBLElBQ0Y7QUFBQSxJQUNBLFFBQWM7QUFDWixZQUFNLFNBQVMsV0FBVyxNQUFNLFNBQVMsV0FBVztBQUNwRCxVQUFJLFFBQVEsTUFBTSxTQUFTLEVBQUcsUUFBTyxNQUFNLE1BQU07QUFBQSxJQUNuRDtBQUFBLElBQ0EsU0FBZTtBQUNiLFlBQU0sU0FBUyxXQUFXLE1BQU0sU0FBUyxXQUFXO0FBQ3BELFVBQUksUUFBUSxNQUFNLFNBQVMsRUFBRyxRQUFPLE1BQU0sT0FBTztBQUFBLElBQ3BEO0FBQUEsRUFDRjsiLAogICJuYW1lcyI6IFsiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiaW1wb3J0X3BoYXNlciIsICJQaGFzZXIiLCAiUGhhc2VyIl0KfQo=
