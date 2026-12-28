// src/main.ts
import * as THREE2 from "three";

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
var GameAudio = class {
  mgr;
  loaded = false;
  bgmStarted = false;
  constructor() {
    this.mgr = createAudio({
      bgmVolume: 0.42,
      sfxVolume: 0.72,
      muteStorageKey: "kogane_signal_muted",
      defaultSfxMinGapMs: 40
    });
  }
  async preload() {
    if (this.loaded) return;
    this.loaded = true;
    await this.mgr.load({
      bgm: "assets/audio/bgm_climb.mp3",
      jump: "assets/audio/sfx_jump.wav",
      land: "assets/audio/sfx_land.wav",
      wire: "assets/audio/sfx_wire.wav",
      checkpoint: "assets/audio/sfx_checkpoint.wav",
      respawn: "assets/audio/sfx_respawn.wav",
      goal: "assets/audio/sfx_goal.wav",
      click: "assets/audio/sfx_click.wav"
    });
  }
  unlockAndStartBgm() {
    this.mgr.unlock();
    if (!this.bgmStarted) {
      this.bgmStarted = true;
      this.mgr.playBgm("bgm", { loop: true, volume: 0.42, fadeMs: 350 });
    }
  }
  playJump() {
    this.mgr.playSfx("jump", { volume: 0.65, jitter: 0.06, minGapMs: 70 });
  }
  playLand() {
    this.mgr.playSfx("land", { volume: 0.52, jitter: 0.08, minGapMs: 80 });
  }
  playWire() {
    this.mgr.playSfx("wire", { volume: 0.75, jitter: 0.04, minGapMs: 80 });
  }
  playCheckpoint() {
    this.mgr.playSfx("checkpoint", { volume: 0.78, minGapMs: 250 });
  }
  playRespawn() {
    this.mgr.playSfx("respawn", { volume: 0.62, minGapMs: 200 });
  }
  playGoal() {
    this.mgr.playSfx("goal", { volume: 0.85, minGapMs: 500 });
  }
  playClick() {
    this.mgr.playSfx("click", { volume: 0.6, minGapMs: 60 });
  }
  playCountdownTone(isGo) {
    const ctx = this.mgr.context;
    const out = this.mgr.sfxGain;
    if (!ctx || !out || ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (!isGo) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(587.33, now);
      osc.frequency.exponentialRampToValueAtTime(523.25, now + 0.11);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.14);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      const freqs = [880, 1174.66];
      for (const f of freqs) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, now);
        osc.frequency.exponentialRampToValueAtTime(f * 1.03, now + 0.24);
        gain.gain.setValueAtTime(1e-3, now);
        gain.gain.linearRampToValueAtTime(0.2, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.28);
        osc.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }
  }
  toggleMute() {
    this.mgr.toggleMute();
    return this.mgr.isMuted();
  }
  isMuted() {
    return this.mgr.isMuted();
  }
  setPaused(paused) {
    const ctx = this.mgr.context;
    if (!ctx) return;
    if (paused && ctx.state === "running") {
      void ctx.suspend();
    } else if (!paused && ctx.state === "suspended") {
      void ctx.resume();
    }
  }
};

// src/course.ts
var TOTAL_STEPS = 30;
var CHALLENGE_100_STEPS = 100;
var CHECKPOINT_STEPS = [5, 10, 15, 20, 25];
var STAGE_HALF_WIDTH = 12.2;
function getTotalStepsForMode(mode) {
  return mode === "challenge100" ? CHALLENGE_100_STEPS : TOTAL_STEPS;
}
function getZoneForStep(step, mode = "normal30") {
  if (step <= 8) return "sunset";
  if (step <= 16) return "neon";
  if (step <= 23) return "starry";
  if (mode === "normal30") return "clouds";
  if (step <= 44) return "clouds";
  if (step <= 62) return "stratosphere";
  if (step <= 80) return "deep_starry";
  return "space";
}
function getZoneLabel(zone) {
  switch (zone) {
    case "sunset":
      return "\u5915\u713C\u3051\u306E\u5546\u5E97\u8857";
    case "neon":
      return "\u30D3\u30EB\u306E\u30CD\u30AA\u30F3\u8857";
    case "starry":
      return "\u661F\u7A7A\u306E\u6469\u5929\u697C";
    case "clouds":
      return "\u96F2\u4E0A\u306E\u96FB\u6CE2\u5854";
    case "stratosphere":
      return "\u6210\u5C64\u570F";
    case "deep_starry":
      return "\u661F\u7A7A\u306E\u5F7C\u65B9";
    case "space":
      return "\u5B87\u5B99\u7A7A\u9593";
  }
}
function getSignalBarsForStep(step, mode = "normal30") {
  if (mode === "challenge100") {
    if (step >= CHALLENGE_100_STEPS) return 4;
    if (step >= 75) return 3;
    if (step >= 50) return 2;
    if (step >= 25) return 1;
    return 0;
  }
  if (step >= TOTAL_STEPS) return 4;
  if (step >= 20) return 3;
  if (step >= 12) return 2;
  if (step >= 6) return 1;
  return 0;
}
function getSectionNoticeForStep(step, mode = "normal30") {
  if (mode === "normal30") {
    if (step >= 6 && step <= 9) {
      return { id: "sec_6_9", text: "6\u301C9\u6BB5\uFF1A\u3086\u3063\u304F\u308A\u52D5\u304F\u8DB3\u5834\u533A\u9593 \u2194" };
    }
    if (step >= 16 && step <= 19) {
      return { id: "sec_16_19", text: "16\u301C19\u6BB5\uFF1A\u9006\u5411\u304D\u30FB\u5225\u5468\u671F\u306E\u5F80\u5FA9\u533A\u9593 \u21C4" };
    }
    if (step >= 26 && step <= 29) {
      return { id: "sec_26_29", text: "26\u301C29\u6BB5\uFF1A\u6A2A\uFF0B\u4E0A\u4E0B\u79FB\u52D5\u306E\u6700\u7D42\u533A\u9593 \u2195\u2194" };
    }
    return null;
  }
  if (step === 30) {
    return { id: "c100_30", text: "30\u968E\u901A\u904E\uFF01\u3055\u3089\u306B\u96F2\u306E\u4E0A\u3078\uFF01" };
  }
  if (step === 45) {
    return { id: "c100_45", text: "45\u968E\uFF1A\u6210\u5C64\u570F\u30A8\u30EA\u30A2\u7A81\u5165\uFF01" };
  }
  if (step === 63) {
    return { id: "c100_63", text: "63\u968E\uFF1A\u661F\u7A7A\u30A8\u30EA\u30A2 \u2014 \u6708\u306F\u307E\u3060\u5148\uFF01" };
  }
  if (step === 81) {
    return { id: "c100_81", text: "81\u968E\uFF1A\u5B87\u5B99\u7A7A\u9593 \u2014 \u9752\u3044\u5730\u7403\u304C\u898B\u3048\u308B\uFF01" };
  }
  if (step === 95) {
    return { id: "c100_95", text: "95\u968E\uFF1A\u3082\u3046\u3059\u3050\u6708\u9762\uFF01\u3042\u30685\u968E\uFF01" };
  }
  return null;
}
var BLUEPRINTS_30 = [
  // Step 0: Starting rooftop (夕焼けの商店街)
  { x: 0, dy: 0, width: 7.4, hookOffset: null },
  // --- PRACTICE SECTION (Steps 1–5) ---
  // Step 1: Gentle step right + early wire hook shortcut toward Step 2/3
  { x: 3.6, dy: 2.15, width: 4.2, hookOffset: { dx: 2.6, dy: 3.1 } },
  // Step 2: Sweep further right to introduce the wider stage
  { x: 7.2, dy: 2.25, width: 4, hookOffset: { dx: -2.4, dy: 3.2 } },
  // Step 3: Early gentle moving platform near the start!
  {
    x: 3.4,
    dy: 2.25,
    width: 3.8,
    moveAmpX: 2,
    moveSpeedX: 0.95,
    movePhaseX: 0,
    hookOffset: { dx: -4.2, dy: 3.2 }
  },
  // Step 4: Traverse back toward the left
  { x: -2.2, dy: 2.25, width: 4, hookOffset: null },
  // Step 5: CHECKPOINT 1 (fixed, left side) + wire shortcut toward Step 7
  { x: -6.4, dy: 2.25, width: 5.2, hookOffset: { dx: 4.2, dy: 3.3 } },
  // --- MOVING SECTION 1 (Steps 6–9): ALL slowly moving left/right, NO fixed platforms ---
  // Step 6 (Signal 1 bar!)
  {
    x: -4.2,
    dy: 2.25,
    width: 3.8,
    moveAmpX: 2.3,
    moveSpeedX: 0.9,
    movePhaseX: 0,
    hookOffset: null
  },
  // Step 7 + wide wire shortcut toward Step 8/9
  {
    x: -0.6,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.4,
    moveSpeedX: 0.95,
    movePhaseX: 1.2,
    hookOffset: { dx: 4.2, dy: 3.3 }
  },
  // Step 8
  {
    x: 3.2,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.4,
    moveSpeedX: 0.9,
    movePhaseX: 2.4,
    hookOffset: null
  },
  // Step 9 (ビルのネオン街)
  {
    x: 6.4,
    dy: 2.3,
    width: 3.8,
    moveAmpX: 2.2,
    moveSpeedX: 1,
    movePhaseX: 3.6,
    hookOffset: { dx: -3.2, dy: 3.1 }
  },
  // Step 10: CHECKPOINT 2 (fixed, right side)
  { x: 6.8, dy: 2.25, width: 5.2, hookOffset: { dx: -4.6, dy: 3.4 } },
  // --- WIDE TRAVERSE & SHORTCUTS (Steps 11–14, ビルのネオン街) ---
  // Step 11 + wire shortcut to leap across center toward Step 13
  { x: 2.8, dy: 2.35, width: 3.8, hookOffset: { dx: -5.2, dy: 3.4 } },
  // Step 12 (Signal 2 bars!)
  { x: -1.8, dy: 2.35, width: 3.8, hookOffset: null },
  // Step 13 + wire shortcut swinging back right toward CP3
  { x: -6.4, dy: 2.35, width: 3.8, hookOffset: { dx: 4, dy: 3.3 } },
  // Step 14: Far-left neon rooftop
  { x: -8.6, dy: 2.35, width: 3.6, hookOffset: { dx: 4.2, dy: 3.1 } },
  // Step 15: CHECKPOINT 3 (fixed, left side)
  { x: -5.4, dy: 2.3, width: 5.2, hookOffset: { dx: 4, dy: 3.3 } },
  // --- MOVING SECTION 2 (Steps 16–19): ALL opposite directions & different periods, NO fixed platforms ---
  // Step 16: moves right first (+), period ~5.24s
  {
    x: -3.2,
    dy: 2.3,
    width: 3.6,
    moveAmpX: 2.6,
    moveSpeedX: 1.2,
    movePhaseX: 0,
    hookOffset: null
  },
  // Step 17 (星空の摩天楼): moves left first (-), period ~4.19s + wire shortcut right
  {
    x: 0.4,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.8,
    moveSpeedX: 1.5,
    movePhaseX: Math.PI,
    hookOffset: { dx: 4.4, dy: 3.3 }
  },
  // Step 18: moves right first (+), period ~4.76s
  {
    x: 3.8,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.7,
    moveSpeedX: 1.32,
    movePhaseX: 0.35,
    hookOffset: null
  },
  // Step 19: moves left first (-), period ~3.74s
  {
    x: 6.4,
    dy: 2.35,
    width: 3.6,
    moveAmpX: 2.5,
    moveSpeedX: 1.68,
    movePhaseX: Math.PI + 0.4,
    hookOffset: { dx: -3.4, dy: 3.1 }
  },
  // Step 20: CHECKPOINT 4 (fixed, right side, Signal 3 bars!)
  { x: 5.8, dy: 2.3, width: 5.2, hookOffset: { dx: -4.4, dy: 3.4 } },
  // --- WIDE STARRY TRAVERSE & SHORTCUTS (Steps 21–24) ---
  // Step 21 + wire shortcut leaping far left toward Step 23
  { x: 1.6, dy: 2.35, width: 3.6, hookOffset: { dx: -5.2, dy: 3.4 } },
  // Step 22
  { x: -3, dy: 2.35, width: 3.6, hookOffset: null },
  // Step 23: Far-left starry rooftop + wire shortcut right to CP5
  { x: -7.4, dy: 2.35, width: 3.6, hookOffset: { dx: 4.6, dy: 3.3 } },
  // Step 24 (雲上の電波塔)
  { x: -3.4, dy: 2.35, width: 3.6, hookOffset: { dx: -3.2, dy: 3.1 } },
  // Step 25: CHECKPOINT 5 (fixed, left side)
  { x: -5.8, dy: 2.3, width: 5.2, hookOffset: { dx: 4.4, dy: 3.3 } },
  // --- MOVING SECTION 3 (Steps 26–29): ALL horizontal + short vertical oscillation, NO fixed platforms ---
  // Step 26
  {
    x: -3.6,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.5,
    moveSpeedX: 1.15,
    movePhaseX: 0,
    moveAmpY: 0.45,
    moveSpeedY: 1.85,
    movePhaseY: 0,
    hookOffset: null
  },
  // Step 27 + wire shortcut across clouds
  {
    x: 0.6,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.7,
    moveSpeedX: 1.38,
    movePhaseX: Math.PI,
    moveAmpY: 0.48,
    moveSpeedY: 2.1,
    movePhaseY: 1.5,
    hookOffset: { dx: 4.4, dy: 3.3 }
  },
  // Step 28
  {
    x: 4.4,
    dy: 2.25,
    width: 3.5,
    moveAmpX: 2.6,
    moveSpeedX: 1.25,
    movePhaseX: 0.7,
    moveAmpY: 0.5,
    moveSpeedY: 1.95,
    movePhaseY: 3.1,
    hookOffset: null
  },
  // Step 29: Final 2D moving springboard + dramatic wire shortcut to summit
  {
    x: 1.8,
    dy: 2.25,
    width: 3.6,
    moveAmpX: 2.6,
    moveSpeedX: 1.48,
    movePhaseX: Math.PI + 0.5,
    moveAmpY: 0.46,
    moveSpeedY: 2.2,
    movePhaseY: 0.8,
    hookOffset: { dx: -3.4, dy: 3.1 }
  },
  // Step 30: GOAL SUMMIT in normal30 (pass-through milestone in challenge100)
  { x: 0, dy: 2.3, width: 7.6, hookOffset: null }
];
function buildChallenge100Blueprints() {
  const bps = BLUEPRINTS_30.map((bp, idx) => {
    if (idx === 30) {
      return {
        ...bp,
        width: 6.2,
        hookOffset: { dx: 3.6, dy: 3.25 }
      };
    }
    return { ...bp };
  });
  let prevX = 0;
  let dir = 1;
  for (let step = 31; step <= 99; step++) {
    const isMilestone = step % 10 === 0;
    const progress = (step - 30) / 70;
    let stepSpan;
    if (step === 99) {
      stepSpan = 0;
    } else if (isMilestone) {
      stepSpan = 3.2;
    } else {
      stepSpan = 3.4 + step * 7 % 5 * 0.22;
    }
    let targetX;
    if (step === 99) {
      targetX = Math.max(-3, Math.min(3, prevX * 0.45));
    } else {
      targetX = prevX + dir * stepSpan;
      const safeLimit = 7.4;
      if (targetX > safeLimit) {
        dir = -1;
        targetX = prevX - stepSpan;
      } else if (targetX < -safeLimit) {
        dir = 1;
        targetX = prevX + stepSpan;
      }
    }
    const width = isMilestone ? 4.8 : Math.max(3.15, Number((3.75 - progress * 0.55).toFixed(2)));
    const dy = isMilestone ? 2.25 : step >= 81 ? 2.3 : 2.25 + step % 3 * 0.04;
    let moveAmpX = 0;
    let moveSpeedX = 0;
    let movePhaseX = 0;
    let moveAmpY = 0;
    let moveSpeedY = 0;
    let movePhaseY = 0;
    if (!isMilestone) {
      const mod5 = step % 5;
      if (step <= 44) {
        if (mod5 === 1 || mod5 === 2 || mod5 === 4) {
          moveAmpX = 2 + step % 3 * 0.25;
          moveSpeedX = 0.95 + step % 4 * 0.1;
          movePhaseX = step * 1.15 % (Math.PI * 2);
        }
      } else if (step <= 62) {
        if (mod5 !== 0) {
          moveAmpX = 2.2 + step % 3 * 0.28;
          moveSpeedX = 1.12 + step % 4 * 0.12;
          movePhaseX = step % 2 === 0 ? 0.3 : Math.PI + 0.3;
        }
        if (mod5 === 3) {
          moveAmpY = 0.34;
          moveSpeedY = 1.65;
          movePhaseY = step * 0.9 % (Math.PI * 2);
        }
      } else if (step <= 80) {
        if (mod5 !== 0) {
          moveAmpX = 2.3 + step % 3 * 0.28;
          moveSpeedX = 1.22 + step % 4 * 0.14;
          movePhaseX = step % 2 === 0 ? 0 : Math.PI;
        }
        if (mod5 === 2 || mod5 === 4) {
          moveAmpY = 0.38;
          moveSpeedY = 1.85 + step % 2 * 0.2;
          movePhaseY = step * 1.3 % (Math.PI * 2);
        }
      } else {
        moveAmpX = step === 99 ? 1.8 : 2.3 + step % 3 * 0.3;
        moveSpeedX = 1.25 + step % 4 * 0.14;
        movePhaseX = step % 2 === 0 ? 0.4 : Math.PI + 0.4;
        if (step !== 99 && (mod5 === 1 || mod5 === 3 || mod5 === 4)) {
          moveAmpY = 0.4;
          moveSpeedY = 1.9 + step % 3 * 0.15;
          movePhaseY = step * 1.1 % (Math.PI * 2);
        }
      }
    }
    const maxBaseX = STAGE_HALF_WIDTH - width * 0.5 - moveAmpX - 0.5;
    targetX = Math.max(-maxBaseX, Math.min(maxBaseX, targetX));
    let hookOffset = null;
    if (step === 98) {
      hookOffset = { dx: -targetX * 0.55, dy: 3.25 };
    } else if (step < 98 && (isMilestone || step % 3 === 1)) {
      const hookDx = dir * (3.6 + step % 2 * 0.6);
      hookOffset = { dx: hookDx, dy: 3.25 };
    }
    bps.push({
      x: Number(targetX.toFixed(2)),
      dy: Number(dy.toFixed(2)),
      width,
      moveAmpX: moveAmpX > 0 ? Number(moveAmpX.toFixed(2)) : void 0,
      moveSpeedX: moveSpeedX > 0 ? Number(moveSpeedX.toFixed(2)) : void 0,
      movePhaseX: moveAmpX > 0 ? Number(movePhaseX.toFixed(2)) : void 0,
      moveAmpY: moveAmpY > 0 ? Number(moveAmpY.toFixed(2)) : void 0,
      moveSpeedY: moveSpeedY > 0 ? Number(moveSpeedY.toFixed(2)) : void 0,
      movePhaseY: moveAmpY > 0 ? Number(movePhaseY.toFixed(2)) : void 0,
      hookOffset
    });
    prevX = targetX;
  }
  bps.push({
    x: 0,
    dy: 2.25,
    width: 17.6,
    hookOffset: null
  });
  return bps;
}
function buildCourse(mode = "normal30") {
  const blueprints = mode === "challenge100" ? buildChallenge100Blueprints() : BLUEPRINTS_30;
  const goalStep = getTotalStepsForMode(mode);
  const platforms = [];
  const hooks = [];
  let currentY = 0;
  let hookId = 1;
  for (let step = 0; step < blueprints.length; step++) {
    const bp = blueprints[step];
    currentY += bp.dy;
    const zone = getZoneForStep(step, mode);
    const isCheckpoint = mode === "normal30" && CHECKPOINT_STEPS.includes(step);
    const isGoal = step === goalStep;
    const isMoonGoal = mode === "challenge100" && isGoal;
    const moveAmpX = bp.moveAmpX ?? 0;
    const moveSpeedX = bp.moveSpeedX ?? 0;
    const movePhaseX = bp.movePhaseX ?? 0;
    const moveAmpY = bp.moveAmpY ?? 0;
    const moveSpeedY = bp.moveSpeedY ?? 0;
    const movePhaseY = bp.movePhaseY ?? 0;
    const initX = moveAmpX > 0 ? bp.x + Math.sin(movePhaseX) * moveAmpX : bp.x;
    const initY = moveAmpY > 0 ? currentY + Math.sin(movePhaseY) * moveAmpY : currentY;
    platforms.push({
      step,
      x: initX,
      baseX: bp.x,
      prevX: initX,
      y: initY,
      baseY: currentY,
      prevY: initY,
      deltaX: 0,
      deltaY: 0,
      width: bp.width,
      height: isMoonGoal ? 1.05 : step === 0 || isGoal ? 1.1 : 0.82,
      depth: isMoonGoal ? 3 : step === 0 || isGoal ? 3.8 : 2.9,
      zone,
      isCheckpoint,
      isGoal,
      isMoonGoal,
      moveAmpX,
      moveSpeedX,
      movePhaseX,
      moveAmpY,
      moveSpeedY,
      movePhaseY,
      vx: 0,
      vy: 0
    });
    if (bp.hookOffset) {
      const hx = Math.max(
        -STAGE_HALF_WIDTH + 1.2,
        Math.min(STAGE_HALF_WIDTH - 1.2, bp.x + bp.hookOffset.dx)
      );
      hooks.push({
        id: hookId++,
        step,
        x: hx,
        y: currentY + bp.hookOffset.dy,
        zone
      });
    }
  }
  return { platforms, hooks };
}

// src/input.ts
var STICK_DEADZONE = 0.12;
var InputManager = class {
  keys = /* @__PURE__ */ new Set();
  stickPointerId = null;
  stickX = 0;
  touchJumpIds = /* @__PURE__ */ new Set();
  touchWireIds = /* @__PURE__ */ new Set();
  jumpQueued = false;
  wireQueued = false;
  prevGamepadJump = false;
  prevGamepadWire = false;
  synthetic = {
    left: false,
    right: false,
    moveX: void 0,
    jump: false,
    wire: false
  };
  prevSyntheticJump = false;
  prevSyntheticWire = false;
  stickEl;
  knobEl;
  btnJump;
  btnWire;
  onFirstGestureCallback;
  touchEnabled = true;
  constructor(onFirstGesture) {
    this.onFirstGestureCallback = onFirstGesture;
    this.stickEl = document.getElementById("analog-stick");
    this.knobEl = document.getElementById("analog-knob");
    this.btnJump = document.getElementById("btn-jump");
    this.btnWire = document.getElementById("btn-wire");
    this.bindKeyboard();
    this.bindAnalogStick();
    this.bindTouchButtons();
    this.bindFocusReset();
  }
  notifyGesture() {
    if (this.onFirstGestureCallback) {
      this.onFirstGestureCallback();
    }
  }
  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      this.notifyGesture();
      const wasDown = this.keys.has(e.code);
      this.keys.add(e.code);
      if (!wasDown) {
        if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
          this.jumpQueued = true;
        }
        if (e.code === "KeyX" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
          this.wireQueued = true;
        }
      }
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
  }
  bindFocusReset() {
    window.addEventListener("blur", () => {
      this.clearAll();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.clearAll();
      }
    });
  }
  updateStickFromClientX(clientX) {
    if (!this.stickEl) return;
    const rect = this.stickEl.getBoundingClientRect();
    if (rect.width <= 0) return;
    const centerX = rect.left + rect.width * 0.5;
    const knobWidth = this.knobEl ? this.knobEl.getBoundingClientRect().width : rect.width * 0.42;
    const maxRadius = Math.max(1, (rect.width - knobWidth) * 0.5);
    const dx = clientX - centerX;
    const clampedDx = Math.max(-maxRadius, Math.min(maxRadius, dx));
    const rawNorm = clampedDx / maxRadius;
    const absNorm = Math.abs(rawNorm);
    if (absNorm <= STICK_DEADZONE) {
      this.stickX = 0;
    } else {
      const remapped = Math.min(1, (absNorm - STICK_DEADZONE) / (1 - STICK_DEADZONE));
      this.stickX = Math.sign(rawNorm) * remapped;
    }
    if (this.knobEl) {
      this.knobEl.style.transform = `translate3d(${clampedDx.toFixed(1)}px, 0px, 0px)`;
    }
    this.stickEl.setAttribute("aria-valuenow", String(Math.round(this.stickX * 100)));
  }
  resetStick() {
    if (this.stickPointerId !== null && this.stickEl) {
      try {
        if (this.stickEl.hasPointerCapture(this.stickPointerId)) {
          this.stickEl.releasePointerCapture(this.stickPointerId);
        }
      } catch {
      }
    }
    this.stickPointerId = null;
    this.stickX = 0;
    this.stickEl?.classList.remove("dragging");
    this.stickEl?.setAttribute("aria-valuenow", "0");
    if (this.knobEl) {
      this.knobEl.style.transform = "translate3d(0px, 0px, 0px)";
    }
  }
  bindAnalogStick() {
    const el = this.stickEl;
    if (!el) return;
    const handleDown = (e) => {
      if (!this.touchEnabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (this.stickPointerId !== null) return;
      e.preventDefault();
      this.notifyGesture();
      this.stickPointerId = e.pointerId;
      el.classList.add("dragging");
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
      this.updateStickFromClientX(e.clientX);
    };
    const handleMove = (e) => {
      if (this.stickPointerId === null || e.pointerId !== this.stickPointerId) return;
      this.updateStickFromClientX(e.clientX);
    };
    const handleUpOrCancel = (e) => {
      if (this.stickPointerId === null || e.pointerId !== this.stickPointerId) return;
      this.resetStick();
    };
    el.addEventListener("pointerdown", handleDown);
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUpOrCancel);
    window.addEventListener("pointercancel", handleUpOrCancel);
  }
  bindTouchButton(el, activeSet, onPress) {
    if (!el) return;
    const handleDown = (e) => {
      if (!this.touchEnabled) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      this.notifyGesture();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
      }
      const wasEmpty = activeSet.size === 0;
      activeSet.add(e.pointerId);
      el.classList.add("pressed");
      if (wasEmpty && onPress) {
        onPress();
      }
    };
    const handleUp = (e) => {
      if (!activeSet.has(e.pointerId)) return;
      activeSet.delete(e.pointerId);
      if (activeSet.size === 0) {
        el.classList.remove("pressed");
      }
    };
    el.addEventListener("pointerdown", handleDown);
    el.addEventListener("pointerup", handleUp);
    el.addEventListener("pointercancel", handleUp);
    el.addEventListener("lostpointercapture", handleUp);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
  }
  bindTouchButtons() {
    this.bindTouchButton(this.btnJump, this.touchJumpIds, () => {
      this.jumpQueued = true;
    });
    this.bindTouchButton(this.btnWire, this.touchWireIds, () => {
      this.wireQueued = true;
    });
    window.addEventListener(
      "touchstart",
      () => {
        this.notifyGesture();
      },
      { passive: true }
    );
  }
  setTouchEnabled(enabled) {
    this.touchEnabled = enabled;
    if (!enabled) {
      this.resetStick();
      this.touchJumpIds.clear();
      this.touchWireIds.clear();
      this.jumpQueued = false;
      this.wireQueued = false;
      this.btnJump?.classList.remove("pressed");
      this.btnWire?.classList.remove("pressed");
    }
  }
  setSyntheticInput(opts) {
    if (opts.left !== void 0) this.synthetic.left = opts.left;
    if (opts.right !== void 0) this.synthetic.right = opts.right;
    if (opts.moveX !== void 0) this.synthetic.moveX = opts.moveX;
    if (opts.jump !== void 0) this.synthetic.jump = opts.jump;
    if (opts.wire !== void 0) this.synthetic.wire = opts.wire;
  }
  clearAll() {
    this.keys.clear();
    this.resetStick();
    this.touchJumpIds.clear();
    this.touchWireIds.clear();
    this.jumpQueued = false;
    this.wireQueued = false;
    this.btnJump?.classList.remove("pressed");
    this.btnWire?.classList.remove("pressed");
  }
  poll() {
    let gpMoveX = 0;
    let gpJump = false;
    let gpWire = false;
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const pad of pads) {
      if (!pad) continue;
      const dpadLeft = Boolean(pad.buttons[14]?.pressed);
      const dpadRight = Boolean(pad.buttons[15]?.pressed);
      if (dpadLeft && !dpadRight) {
        gpMoveX = -1;
      } else if (dpadRight && !dpadLeft) {
        gpMoveX = 1;
      } else {
        const ax = pad.axes[0] ?? 0;
        const absAx = Math.abs(ax);
        if (absAx > STICK_DEADZONE) {
          gpMoveX = Math.sign(ax) * Math.min(1, (absAx - STICK_DEADZONE) / (1 - STICK_DEADZONE));
        }
      }
      if (pad.buttons[0]?.pressed) gpJump = true;
      if (pad.buttons[1]?.pressed || pad.buttons[2]?.pressed || pad.buttons[5]?.pressed) {
        gpWire = true;
      }
    }
    if (gpJump && !this.prevGamepadJump) this.jumpQueued = true;
    if (gpWire && !this.prevGamepadWire) this.wireQueued = true;
    this.prevGamepadJump = gpJump;
    this.prevGamepadWire = gpWire;
    if (this.synthetic.jump && !this.prevSyntheticJump) this.jumpQueued = true;
    if (this.synthetic.wire && !this.prevSyntheticWire) this.wireQueued = true;
    this.prevSyntheticJump = this.synthetic.jump;
    this.prevSyntheticWire = this.synthetic.wire;
    const keyLeft = this.keys.has("ArrowLeft") || this.keys.has("KeyA");
    const keyRight = this.keys.has("ArrowRight") || this.keys.has("KeyD");
    const keyDir = keyLeft && !keyRight ? -1 : keyRight && !keyLeft ? 1 : 0;
    let synMoveX = 0;
    if (this.synthetic.moveX !== void 0 && this.synthetic.moveX !== 0) {
      synMoveX = Math.max(-1, Math.min(1, this.synthetic.moveX));
    } else if (this.synthetic.left && !this.synthetic.right) {
      synMoveX = -1;
    } else if (this.synthetic.right && !this.synthetic.left) {
      synMoveX = 1;
    }
    let moveX = 0;
    if (keyDir !== 0) {
      moveX = keyDir;
    } else if (synMoveX !== 0) {
      moveX = synMoveX;
    } else if (this.stickX !== 0) {
      moveX = this.stickX;
    } else if (gpMoveX !== 0) {
      moveX = gpMoveX;
    }
    const moveDir = moveX > 0 ? 1 : moveX < 0 ? -1 : 0;
    const jumpHeld = this.keys.has("Space") || this.keys.has("ArrowUp") || this.keys.has("KeyW") || this.touchJumpIds.size > 0 || gpJump || this.synthetic.jump;
    const jumpPressed = this.jumpQueued;
    const wirePressed = this.wireQueued;
    this.jumpQueued = false;
    this.wireQueued = false;
    return {
      moveX,
      moveDir,
      jumpHeld,
      jumpPressed,
      wirePressed
    };
  }
};

// src/world.ts
import * as THREE from "three";
var ZONE_PALETTES_30 = [
  // 0: Sunset shopping street (夕焼けの商店街)
  {
    zenith: new THREE.Color("#3d3285"),
    horizon: new THREE.Color("#ff9252"),
    ground: new THREE.Color("#ff6959"),
    hemiSky: new THREE.Color("#ffe0ba"),
    hemiGround: new THREE.Color("#6b456e"),
    sunColor: new THREE.Color("#ffc980"),
    sunIntensity: 2.5,
    hemiIntensity: 1.55
  },
  // 1: Neon city buildings (ビルのネオン)
  {
    zenith: new THREE.Color("#141f57"),
    horizon: new THREE.Color("#c94494"),
    ground: new THREE.Color("#271c4d"),
    hemiSky: new THREE.Color("#c7caff"),
    hemiGround: new THREE.Color("#3b2b66"),
    sunColor: new THREE.Color("#d6dcff"),
    sunIntensity: 2,
    hemiIntensity: 1.65
  },
  // 2: Starry night sky (星空)
  {
    zenith: new THREE.Color("#07102e"),
    horizon: new THREE.Color("#294d94"),
    ground: new THREE.Color("#0f1b3d"),
    hemiSky: new THREE.Color("#a8ceff"),
    hemiGround: new THREE.Color("#2e3e6b"),
    sunColor: new THREE.Color("#dcebff"),
    sunIntensity: 1.9,
    hemiIntensity: 1.75
  },
  // 3: Cloud-top radio tower (雲上の電波塔)
  {
    zenith: new THREE.Color("#1973eb"),
    horizon: new THREE.Color("#9ef0ff"),
    ground: new THREE.Color("#e0f7ff"),
    hemiSky: new THREE.Color("#ffffff"),
    hemiGround: new THREE.Color("#8ec8f5"),
    sunColor: new THREE.Color("#fff7db"),
    sunIntensity: 2.5,
    hemiIntensity: 1.7
  }
];
var CHALLENGE_100_PALETTES = [
  { t: 0, ...ZONE_PALETTES_30[0] },
  // Sunset (0-8)
  { t: 0.12, ...ZONE_PALETTES_30[1] },
  // Neon (9-16)
  { t: 0.21, ...ZONE_PALETTES_30[2] },
  // Starry city (17-23)
  { t: 0.34, ...ZONE_PALETTES_30[3] },
  // Clouds (24-44)
  // Stratosphere (45-62): deep royal cobalt zenith -> crisp cyan-violet limb
  {
    t: 0.54,
    zenith: new THREE.Color("#0c216e"),
    horizon: new THREE.Color("#3b8ef5"),
    ground: new THREE.Color("#7cd4ff"),
    hemiSky: new THREE.Color("#d8eeff"),
    hemiGround: new THREE.Color("#3d5a99"),
    sunColor: new THREE.Color("#f0f8ff"),
    sunIntensity: 2.35,
    hemiIntensity: 1.68
  },
  // Deep Starry Sky (63-80): rich midnight indigo with crisp starlight
  {
    t: 0.72,
    zenith: new THREE.Color("#04081c"),
    horizon: new THREE.Color("#162c6b"),
    ground: new THREE.Color("#0b163b"),
    hemiSky: new THREE.Color("#b8d6ff"),
    hemiGround: new THREE.Color("#2a3a66"),
    sunColor: new THREE.Color("#e0ecff"),
    sunIntensity: 2.1,
    hemiIntensity: 1.72
  },
  // Outer Space & Moon (81-100): deep cosmic navy-black with bright lunar lighting
  {
    t: 0.9,
    zenith: new THREE.Color("#02040f"),
    horizon: new THREE.Color("#091330"),
    ground: new THREE.Color("#050a1c"),
    hemiSky: new THREE.Color("#d6e6ff"),
    hemiGround: new THREE.Color("#3d4868"),
    sunColor: new THREE.Color("#fff9e6"),
    sunIntensity: 2.35,
    hemiIntensity: 1.65
  },
  {
    t: 1,
    zenith: new THREE.Color("#02030c"),
    horizon: new THREE.Color("#0a1533"),
    ground: new THREE.Color("#070d21"),
    hemiSky: new THREE.Color("#e2eeff"),
    hemiGround: new THREE.Color("#4d5670"),
    sunColor: new THREE.Color("#fffbe8"),
    sunIntensity: 2.45,
    hemiIntensity: 1.7
  }
];
var PLATFORM_THEME = {
  sunset: {
    topTint: 16772049,
    bodyColor: 9395032,
    edgeColor: 16774046,
    edgeEmissive: 16754219
  },
  neon: {
    topTint: 14279935,
    bodyColor: 3292014,
    edgeColor: 8255999,
    edgeEmissive: 2085119
  },
  starry: {
    topTint: 14281983,
    bodyColor: 2900085,
    edgeColor: 11925759,
    edgeEmissive: 5223679
  },
  clouds: {
    topTint: 16777215,
    bodyColor: 14477562,
    edgeColor: 16774553,
    edgeEmissive: 16762926
  },
  stratosphere: {
    topTint: 14939391,
    bodyColor: 4680885,
    edgeColor: 8583167,
    edgeEmissive: 2546175
  },
  deep_starry: {
    topTint: 14542591,
    bodyColor: 3488634,
    edgeColor: 13808639,
    edgeEmissive: 9264383
  },
  space: {
    topTint: 15397119,
    bodyColor: 4871544,
    edgeColor: 10420187,
    edgeEmissive: 3729584
  }
};
function createEarthTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#4bb8ff");
    grad.addColorStop(0.2, "#1474e8");
    grad.addColorStop(0.5, "#0d5bd6");
    grad.addColorStop(0.8, "#1474e8");
    grad.addColorStop(1, "#5ec2ff");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#3dc975";
    const blobs = [
      [110, 95, 52, 34, 0.2],
      [150, 125, 38, 28, -0.3],
      [135, 165, 26, 36, 0.1],
      [270, 88, 66, 36, -0.1],
      [310, 125, 48, 34, 0.25],
      [260, 145, 34, 42, -0.15],
      [415, 108, 44, 28, 0.2],
      [430, 168, 32, 20, -0.2]
    ];
    for (const [cx, cy, rx, ry, rot] of blobs) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = "#d4c96a";
    ctx.beginPath();
    ctx.ellipse(275, 118, 24, 12, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(115, 100, 18, 10, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(240, 250, 255, 0.85)";
    ctx.fillRect(0, 0, 512, 18);
    ctx.fillRect(0, 238, 512, 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    for (let i = 0; i < 18; i++) {
      const cx = (i * 73 + 25) % 512;
      const cy = 36 + i * 41 % 184;
      const rx = 24 + i % 4 * 14;
      const ry = 5 + i % 3 * 3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, (i % 3 - 1) * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
function createMoonSurfaceTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#cfd4e0";
    ctx.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 45; i++) {
      const x = (i * 97 + 19) % 512;
      const y = (i * 53 + 11) % 256;
      const r = 14 + i % 5 * 11;
      ctx.fillStyle = i % 2 === 0 ? "rgba(145, 152, 172, 0.25)" : "rgba(245, 248, 255, 0.28)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const craters = [
      [68, 74, 28],
      [152, 148, 36],
      [246, 62, 22],
      [315, 134, 42],
      [422, 84, 30],
      [464, 186, 24],
      [96, 198, 20],
      [212, 194, 26],
      [388, 178, 18]
    ];
    for (const [cx, cy, r] of craters) {
      ctx.fillStyle = "#eef2fa";
      ctx.beginPath();
      ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9aa2b8";
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#b4bccf";
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, r * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
var WorldScene = class {
  scene;
  camera;
  skyMat;
  skyMesh;
  sunDisc;
  moonDisc;
  earthGroup;
  earthMesh;
  earthAtmoMat;
  earthMat;
  fog;
  hemiLight;
  sunLight;
  rimLight;
  starField;
  starMat;
  cloudGroup;
  parallaxMidGroup;
  parallaxFarGroup;
  courseGroup;
  platformVisuals = [];
  hookVisuals = /* @__PURE__ */ new Map();
  summitRings = [];
  playerGroup;
  playerMesh;
  contactShadow;
  contactShadowMat;
  wireRopeMesh;
  aimGuideLine;
  aimGuideGeo;
  particles = [];
  particleIdx = 0;
  tmpColorA = new THREE.Color();
  tmpColorB = new THREE.Color();
  tmpColorC = new THREE.Color();
  camX = 0;
  camY = 3.2;
  camZ = 22.6;
  camYOffset = 2;
  isPortrait = false;
  viewAspect = 1.6;
  rooftopTex;
  moonTex;
  texturesToInit = [];
  maxCourseY = 72;
  mode = "normal30";
  constructor(platforms, hooks, mode = "normal30") {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 320);
    this.mode = mode;
    this.fog = new THREE.FogExp2("#ff9252", 55e-4);
    this.scene.fog = this.fog;
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: ZONE_PALETTES_30[0].zenith.clone() },
        uHorizon: { value: ZONE_PALETTES_30[0].horizon.clone() },
        uGround: { value: ZONE_PALETTES_30[0].ground.clone() }
      },
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vWorldDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y + 0.14, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 0.0001), 0.58))
            : mix(uHorizon, uGround, pow(max(-h, 0.0001), 0.55));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    this.skyMesh = new THREE.Mesh(new THREE.SphereGeometry(195, 24, 16), this.skyMat);
    this.scene.add(this.skyMesh);
    this.sunDisc = new THREE.Mesh(
      new THREE.CircleGeometry(10.5, 32),
      new THREE.MeshBasicMaterial({ color: 16769162, fog: false, transparent: true, opacity: 0.92 })
    );
    this.sunDisc.position.set(16, 12, -95);
    this.scene.add(this.sunDisc);
    this.moonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(5.2, 28),
      new THREE.MeshBasicMaterial({ color: 16775367, fog: false, transparent: true, opacity: 0 })
    );
    this.moonDisc.position.set(-14, 58, -90);
    this.scene.add(this.moonDisc);
    const earthTex = createEarthTexture();
    this.texturesToInit.push(earthTex);
    this.earthGroup = new THREE.Group();
    this.earthMat = new THREE.MeshStandardMaterial({
      map: earthTex,
      emissive: new THREE.Color("#13469e"),
      emissiveIntensity: 0.55,
      roughness: 0.55,
      metalness: 0.05,
      fog: false,
      transparent: true,
      opacity: 0
    });
    this.earthMesh = new THREE.Mesh(new THREE.SphereGeometry(13.5, 32, 24), this.earthMat);
    this.earthGroup.add(this.earthMesh);
    this.earthAtmoMat = new THREE.MeshBasicMaterial({
      color: 6084863,
      transparent: true,
      opacity: 0,
      fog: false,
      side: THREE.BackSide,
      depthWrite: false
    });
    const earthAtmo = new THREE.Mesh(new THREE.SphereGeometry(15.1, 28, 20), this.earthAtmoMat);
    this.earthGroup.add(earthAtmo);
    this.earthGroup.position.set(-16, 232, -88);
    this.earthGroup.visible = false;
    this.scene.add(this.earthGroup);
    this.hemiLight = new THREE.HemisphereLight(16769210, 7030126, 1.55);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(16763264, 2.5);
    this.sunLight.position.set(14, 24, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 18;
    this.sunLight.shadow.camera.bottom = -16;
    this.sunLight.shadow.bias = -12e-4;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.rimLight = new THREE.DirectionalLight(9229567, 0.78);
    this.rimLight.position.set(-14, 10, -10);
    this.scene.add(this.rimLight);
    const { points, mat } = this.createStarField();
    this.starField = points;
    this.starMat = mat;
    this.scene.add(this.starField);
    const texLoader = new THREE.TextureLoader();
    this.rooftopTex = texLoader.load("assets/textures/rooftop_tile.png");
    this.rooftopTex.colorSpace = THREE.SRGBColorSpace;
    this.rooftopTex.wrapS = THREE.RepeatWrapping;
    this.rooftopTex.wrapT = THREE.RepeatWrapping;
    this.texturesToInit.push(this.rooftopTex);
    this.moonTex = createMoonSurfaceTexture();
    this.texturesToInit.push(this.moonTex);
    this.parallaxMidGroup = new THREE.Group();
    this.parallaxFarGroup = new THREE.Group();
    this.cloudGroup = new THREE.Group();
    this.buildParallaxScenery(this.rooftopTex);
    this.scene.add(this.parallaxFarGroup);
    this.scene.add(this.parallaxMidGroup);
    this.scene.add(this.cloudGroup);
    this.courseGroup = new THREE.Group();
    this.scene.add(this.courseGroup);
    this.loadCourse(platforms, hooks, mode);
    const koganeTex = texLoader.load("assets/sprites/kogane_jump.png");
    koganeTex.colorSpace = THREE.SRGBColorSpace;
    koganeTex.minFilter = THREE.LinearMipmapLinearFilter;
    koganeTex.magFilter = THREE.LinearFilter;
    this.texturesToInit.push(koganeTex);
    this.playerGroup = new THREE.Group();
    const spriteGeo = new THREE.PlaneGeometry(2.85, 2.85);
    const spriteMat = new THREE.MeshBasicMaterial({
      map: koganeTex,
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide,
      toneMapped: false
    });
    this.playerMesh = new THREE.Mesh(spriteGeo, spriteMat);
    this.playerMesh.position.set(0, 1.36, 1.62);
    this.playerMesh.renderOrder = 4;
    this.playerGroup.add(this.playerMesh);
    this.scene.add(this.playerGroup);
    const shadowGeo = new THREE.PlaneGeometry(1.9, 1.25);
    shadowGeo.rotateX(-Math.PI / 2);
    this.contactShadowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { uOpacity: { value: 0.58 } },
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
          gl_FragColor = vec4(0.03, 0.04, 0.1, alpha);
        }
      `
    });
    this.contactShadow = new THREE.Mesh(shadowGeo, this.contactShadowMat);
    this.contactShadow.renderOrder = 3;
    this.scene.add(this.contactShadow);
    const ropeGeo = new THREE.CylinderGeometry(0.085, 0.085, 1, 8, 1);
    const ropeMat = new THREE.MeshStandardMaterial({
      color: 16775344,
      emissive: 4584191,
      emissiveIntensity: 1.8,
      roughness: 0.25
    });
    this.wireRopeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    this.wireRopeMesh.visible = false;
    this.scene.add(this.wireRopeMesh);
    this.aimGuideGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(),
      new THREE.Vector3()
    ]);
    const aimGuideMat = new THREE.LineBasicMaterial({
      color: 8255999,
      transparent: true,
      opacity: 0.65
    });
    this.aimGuideLine = new THREE.Line(this.aimGuideGeo, aimGuideMat);
    this.aimGuideLine.visible = false;
    this.scene.add(this.aimGuideLine);
    this.initParticles();
    this.updateViewportFraming(window.innerWidth, window.innerHeight);
  }
  loadCourse(platforms, hooks, mode) {
    this.mode = mode;
    this.maxCourseY = platforms[platforms.length - 1]?.y ?? 72;
    while (this.courseGroup.children.length > 0) {
      const child = this.courseGroup.children[this.courseGroup.children.length - 1];
      this.courseGroup.remove(child);
    }
    this.platformVisuals = [];
    this.hookVisuals.clear();
    this.summitRings = [];
    this.buildPlatforms(platforms, this.rooftopTex);
    this.buildHooks(hooks);
  }
  resetCamera(startY = 0) {
    this.camX = 0;
    this.camY = Math.max(2.6, startY + this.camYOffset);
  }
  getVisibleBottomY() {
    const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const halfH = Math.tan(vFovRad * 0.5) * this.camZ;
    return this.camY + 0.4 - halfH;
  }
  getTexturesToWarm() {
    return this.texturesToInit;
  }
  createStarField() {
    const count = 900;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const angle = i * 137.508 * Math.PI / 180;
      const radius = 58 + i % 23 * 2.4;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = 22 + i * 37 % 260;
      positions[i * 3 + 2] = -32 - Math.abs(Math.sin(angle)) * 68;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 16775388,
      size: 0.78,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false
    });
    return { points: new THREE.Points(geo, mat), mat };
  }
  buildParallaxScenery(rooftopTex) {
    const winColors = [16764784, 7401727, 16740552, 16774328];
    const buildingGeo = new THREE.BoxGeometry(1, 1, 1);
    const midMatSunset = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 7031662,
      roughness: 0.85,
      metalness: 0.1
    });
    const midMatNeon = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 2898037,
      roughness: 0.7,
      metalness: 0.25
    });
    const farMat = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 4012651,
      roughness: 0.9,
      metalness: 0.05
    });
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (16.5 + i * 3.9 % 16);
      const w = 3.4 + i % 3 * 1.1;
      const h = 11 + i % 5 * 4.5;
      const d = 3.4 + i % 3 * 1.1;
      const yBase = -8 + Math.floor(i / 3) * 8.5;
      const z = -14 - i % 4 * 2.5;
      const mesh = new THREE.Mesh(buildingGeo, yBase > 18 ? midMatNeon : midMatSunset);
      mesh.scale.set(w, h, d);
      mesh.position.set(x, yBase + h * 0.5, z);
      this.parallaxMidGroup.add(mesh);
      const stripMat = new THREE.MeshStandardMaterial({
        color: winColors[i % winColors.length],
        emissive: winColors[i % winColors.length],
        emissiveIntensity: 1.25,
        roughness: 0.4
      });
      const strip = new THREE.Mesh(buildingGeo, stripMat);
      strip.scale.set(w * 0.68, 0.38, 0.16);
      strip.position.set(x, yBase + h - 0.9, z + d * 0.5 + 0.08);
      this.parallaxMidGroup.add(strip);
    }
    for (let i = 0; i < 22; i++) {
      const x = -52 + i * 5 + (i % 3 - 1) * 0.9;
      const w = 3 + i % 3 * 1.1;
      const h = 14 + i % 5 * 6.5;
      const z = -32 - i % 3 * 5;
      const mesh = new THREE.Mesh(buildingGeo, farMat);
      mesh.scale.set(w, h, 4);
      mesh.position.set(x, -10 + h * 0.5, z);
      this.parallaxFarGroup.add(mesh);
    }
    const cloudGeo = new THREE.SphereGeometry(1, 10, 8);
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      emissive: 14087167,
      emissiveIntensity: 0.35,
      roughness: 0.95,
      metalness: 0
    });
    for (let i = 0; i < 34; i++) {
      const cluster = new THREE.Group();
      const x = -30 + i * 8.3 % 60;
      const y = 50 + i % 14 * 4.2;
      const z = -8.5 - i % 5 * 3.6;
      cluster.position.set(x, y, z);
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(cloudGeo, cloudMat);
        const rx = 1.8 + (i + p) % 3 * 0.65;
        const ry = 0.85 + (p === 1 ? 0.42 : 0);
        puff.scale.set(rx, ry, rx * 0.75);
        puff.position.set((p - 1) * 1.4, p === 1 ? 0.35 : 0, 0);
        cluster.add(puff);
      }
      this.cloudGroup.add(cluster);
    }
  }
  createArrowGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0.28, 0);
    shape.lineTo(-0.18, 0.22);
    shape.lineTo(-0.08, 0.08);
    shape.lineTo(-0.26, 0.08);
    shape.lineTo(-0.26, -0.08);
    shape.lineTo(-0.08, -0.08);
    shape.lineTo(-0.18, -0.22);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.1,
      bevelEnabled: false
    });
    geo.center();
    return geo;
  }
  buildPlatforms(platforms, rooftopTex) {
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    const arrowGeo = this.createArrowGeometry();
    const topMats = /* @__PURE__ */ new Map();
    const corniceMats = /* @__PURE__ */ new Map();
    const zoneEdgeMats = /* @__PURE__ */ new Map();
    const getTopMat = (z) => {
      let m = topMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          map: rooftopTex,
          color: PLATFORM_THEME[z].topTint,
          roughness: 0.68,
          metalness: 0.08
        });
        topMats.set(z, m);
      }
      return m;
    };
    const getCorniceMat = (z) => {
      let m = corniceMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          map: rooftopTex,
          color: PLATFORM_THEME[z].bodyColor,
          roughness: 0.78,
          metalness: z === "neon" || z === "clouds" || z === "space" ? 0.25 : 0.08
        });
        corniceMats.set(z, m);
      }
      return m;
    };
    const getZoneEdgeMat = (z) => {
      let m = zoneEdgeMats.get(z);
      if (!m) {
        m = new THREE.MeshStandardMaterial({
          color: PLATFORM_THEME[z].edgeColor,
          emissive: PLATFORM_THEME[z].edgeEmissive,
          emissiveIntensity: 0.88,
          roughness: 0.25
        });
        zoneEdgeMats.set(z, m);
      }
      return m;
    };
    const cpEdgeMat = new THREE.MeshStandardMaterial({
      color: 10223544,
      emissive: 2418309,
      emissiveIntensity: 1.25,
      roughness: 0.25
    });
    const goalEdgeMat = new THREE.MeshStandardMaterial({
      color: 16774528,
      emissive: 16758528,
      emissiveIntensity: 1.25,
      roughness: 0.25
    });
    const movingEdgeMat = new THREE.MeshStandardMaterial({
      color: 16770168,
      emissive: 16749594,
      emissiveIntensity: 1.05,
      roughness: 0.25
    });
    const moveBarHorizMat = new THREE.MeshStandardMaterial({
      color: 16765517,
      emissive: 16747546,
      emissiveIntensity: 1.15,
      roughness: 0.3
    });
    const moveBarVertMat = new THREE.MeshStandardMaterial({
      color: 7077844,
      emissive: 1497506,
      emissiveIntensity: 1.15,
      roughness: 0.3
    });
    const badgeBackMat = new THREE.MeshStandardMaterial({
      color: 1185840,
      roughness: 0.8,
      metalness: 0.1
    });
    const poleMat = new THREE.MeshStandardMaterial({
      color: 15266047,
      metalness: 0.5,
      roughness: 0.3
    });
    const acMat = new THREE.MeshStandardMaterial({
      map: rooftopTex,
      color: 14936303,
      roughness: 0.6
    });
    const signPinkMat = new THREE.MeshStandardMaterial({
      color: 16735940,
      emissive: 16723880,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    const signCyanMat = new THREE.MeshStandardMaterial({
      color: 5109247,
      emissive: 1892607,
      emissiveIntensity: 1.4,
      roughness: 0.25
    });
    for (const p of platforms) {
      const group = new THREE.Group();
      group.position.set(p.x, p.y, 0);
      if (p.isMoonGoal) {
        this.buildMoonSurface(group, p);
        this.courseGroup.add(group);
        this.platformVisuals.push({ group, data: p });
        continue;
      }
      const isMoving = p.moveAmpX > 0 || p.moveAmpY > 0;
      const slab = new THREE.Mesh(boxGeo, getTopMat(p.zone));
      slab.scale.set(p.width, p.height, p.depth);
      slab.position.set(0, -p.height * 0.5, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
      const edgeMat = p.isCheckpoint ? cpEdgeMat : p.isGoal ? goalEdgeMat : isMoving ? movingEdgeMat : getZoneEdgeMat(p.zone);
      const frontEdge = new THREE.Mesh(boxGeo, edgeMat);
      frontEdge.scale.set(p.width + 0.1, 0.16, 0.22);
      frontEdge.position.set(0, -0.06, p.depth * 0.5 + 0.02);
      group.add(frontEdge);
      const topStrip = new THREE.Mesh(boxGeo, edgeMat);
      topStrip.scale.set(p.width - 0.14, 0.04, 0.2);
      topStrip.position.set(0, 8e-3, p.depth * 0.5 - 0.18);
      group.add(topStrip);
      let leftArrow;
      let leftArrowMat;
      let rightArrow;
      let rightArrowMat;
      let upArrow;
      let upArrowMat;
      let downArrow;
      let downArrowMat;
      if (p.step === 0) {
        const base = new THREE.Mesh(boxGeo, getCorniceMat(p.zone));
        base.scale.set(p.width * 0.94, 8, p.depth * 0.9);
        base.position.set(0, -p.height - 4, 0);
        base.receiveShadow = true;
        group.add(base);
      } else if (!isMoving) {
        const cornice = new THREE.Mesh(boxGeo, getCorniceMat(p.zone));
        cornice.scale.set(p.width * 0.88, 0.34, p.depth * 0.84);
        cornice.position.set(0, -p.height - 0.17, -0.04);
        cornice.castShadow = true;
        group.add(cornice);
      } else {
        const underBar = new THREE.Mesh(boxGeo, p.moveAmpY > 0 ? moveBarVertMat : moveBarHorizMat);
        underBar.scale.set(p.width * 0.76, 0.2, p.depth * 0.45);
        underBar.position.set(0, -p.height - 0.11, 0);
        group.add(underBar);
        const badgeBack = new THREE.Mesh(boxGeo, badgeBackMat);
        badgeBack.scale.set(p.width * 0.86, p.height * 0.58, 0.08);
        badgeBack.position.set(0, -p.height * 0.56, p.depth * 0.5 + 0.04);
        group.add(badgeBack);
        const arrowZ = p.depth * 0.5 + 0.15;
        if (p.moveAmpX > 0) {
          leftArrowMat = new THREE.MeshStandardMaterial({
            color: 16774048,
            emissive: 16758528,
            emissiveIntensity: 1.4,
            roughness: 0.2
          });
          leftArrow = new THREE.Mesh(arrowGeo, leftArrowMat);
          leftArrow.rotation.z = Math.PI;
          leftArrow.position.set(-p.width * 0.3, -p.height * 0.56, arrowZ);
          group.add(leftArrow);
          rightArrowMat = new THREE.MeshStandardMaterial({
            color: 16774048,
            emissive: 16758528,
            emissiveIntensity: 1.4,
            roughness: 0.2
          });
          rightArrow = new THREE.Mesh(arrowGeo, rightArrowMat);
          rightArrow.position.set(p.width * 0.3, -p.height * 0.56, arrowZ);
          group.add(rightArrow);
        }
        if (p.moveAmpY > 0) {
          upArrowMat = new THREE.MeshStandardMaterial({
            color: 10420191,
            emissive: 2028200,
            emissiveIntensity: 1.5,
            roughness: 0.2
          });
          upArrow = new THREE.Mesh(arrowGeo, upArrowMat);
          upArrow.rotation.z = Math.PI * 0.5;
          upArrow.scale.setScalar(0.82);
          upArrow.position.set(-0.22, -p.height * 0.56, arrowZ);
          group.add(upArrow);
          downArrowMat = new THREE.MeshStandardMaterial({
            color: 10420191,
            emissive: 2028200,
            emissiveIntensity: 1.5,
            roughness: 0.2
          });
          downArrow = new THREE.Mesh(arrowGeo, downArrowMat);
          downArrow.rotation.z = -Math.PI * 0.5;
          downArrow.scale.setScalar(0.82);
          downArrow.position.set(0.22, -p.height * 0.56, arrowZ);
          group.add(downArrow);
        }
      }
      if (!p.isGoal && !p.isCheckpoint && !isMoving) {
        if (p.zone === "sunset" && p.step % 2 === 1) {
          const ac = new THREE.Mesh(boxGeo, acMat);
          ac.scale.set(0.75, 0.52, 0.44);
          ac.position.set(p.width * 0.28, 0.26, -p.depth * 0.34);
          group.add(ac);
        } else if (p.zone === "neon" && p.step % 2 === 0) {
          const sign = new THREE.Mesh(boxGeo, p.step % 4 === 0 ? signPinkMat : signCyanMat);
          sign.scale.set(1.2, 0.62, 0.14);
          sign.position.set(-p.width * 0.22, 0.5, -p.depth * 0.38);
          group.add(sign);
        }
      }
      let cpLightMesh;
      let cpFlagMat;
      if (p.isCheckpoint) {
        const pole = new THREE.Mesh(cylGeo, poleMat);
        pole.scale.set(0.08, 2.2, 0.08);
        pole.position.set(p.width * 0.38, 1.1, -0.85);
        group.add(pole);
        cpFlagMat = new THREE.MeshStandardMaterial({
          color: 16765286,
          emissive: 16750848,
          emissiveIntensity: 0.9,
          roughness: 0.3
        });
        cpLightMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), cpFlagMat);
        cpLightMesh.position.set(p.width * 0.38, 2.35, -0.85);
        group.add(cpLightMesh);
      }
      if (p.isGoal) {
        this.buildSummitRadioTower(group);
      }
      this.courseGroup.add(group);
      this.platformVisuals.push({
        group,
        data: p,
        cpLightMesh,
        cpFlagMat,
        leftArrow,
        leftArrowMat,
        rightArrow,
        rightArrowMat,
        upArrow,
        upArrowMat,
        downArrow,
        downArrowMat
      });
    }
  }
  buildMoonSurface(parent, p) {
    const regolithMat = new THREE.MeshStandardMaterial({
      map: this.moonTex,
      color: 15265271,
      roughness: 0.88,
      metalness: 0.04
    });
    const underCrustMat = new THREE.MeshStandardMaterial({
      map: this.moonTex,
      color: 10134717,
      roughness: 0.92,
      metalness: 0.05
    });
    const rimGlowMat = new THREE.MeshStandardMaterial({
      color: 16775096,
      emissive: 16769126,
      emissiveIntensity: 0.95,
      roughness: 0.35
    });
    const topSlab = new THREE.Mesh(new THREE.BoxGeometry(p.width, p.height, p.depth), regolithMat);
    topSlab.position.set(0, -p.height * 0.5, 0);
    topSlab.receiveShadow = true;
    parent.add(topSlab);
    const bezel = new THREE.Mesh(
      new THREE.BoxGeometry(p.width * 0.92, 0.36, p.depth * 0.86),
      underCrustMat
    );
    bezel.position.set(0, -p.height - 0.18, -0.05);
    parent.add(bezel);
    const frontRim = new THREE.Mesh(
      new THREE.BoxGeometry(p.width + 0.14, 0.16, 0.18),
      rimGlowMat
    );
    frontRim.position.set(0, -0.06, p.depth * 0.5 + 0.01);
    parent.add(frontRim);
    const craterRimMat = new THREE.MeshStandardMaterial({
      color: 14936565,
      roughness: 0.85
    });
    const craterFloorMat = new THREE.MeshStandardMaterial({
      color: 8029084,
      roughness: 0.95
    });
    const craters = [
      { x: -6.4, z: -0.35, r: 1.05 },
      { x: -3.1, z: -0.55, r: 0.82 },
      { x: 1.1, z: -0.45, r: 1.12 },
      { x: 5.8, z: -0.3, r: 0.95 },
      { x: -4.6, z: 0.55, r: 0.58 },
      { x: 3.3, z: 0.58, r: 0.62 }
    ];
    for (const c of craters) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(c.r, c.r * 0.16, 8, 22), craterRimMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.set(c.x, 0.07, c.z);
      parent.add(rim);
      const floor = new THREE.Mesh(new THREE.CircleGeometry(c.r * 0.86, 20), craterFloorMat);
      floor.rotation.x = -Math.PI * 0.5;
      floor.position.set(c.x, 0.025, c.z);
      parent.add(floor);
    }
    const antennaGroup = new THREE.Group();
    antennaGroup.position.set(5.2, 0, -1.05);
    const mastMat = new THREE.MeshStandardMaterial({
      color: 16054527,
      metalness: 0.55,
      roughness: 0.25
    });
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 5.4, 10), mastMat);
    mast.position.y = 2.7;
    antennaGroup.add(mast);
    const dish = new THREE.Mesh(
      new THREE.SphereGeometry(1.05, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      mastMat
    );
    dish.position.set(0, 4.9, 0);
    dish.rotation.x = Math.PI * 0.75;
    antennaGroup.add(dish);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 10420187,
      emissive: 3932072,
      emissiveIntensity: 2.2,
      roughness: 0.15
    });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), orbMat);
    orb.position.y = 5.65;
    antennaGroup.add(orb);
    const ringGeo = new THREE.TorusGeometry(1, 0.075, 8, 28);
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 6222591 : 6750138,
        transparent: true,
        opacity: 0.85
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 5.65, 0);
      ring.userData.phase = i / 3;
      antennaGroup.add(ring);
      this.summitRings.push(ring);
    }
    parent.add(antennaGroup);
  }
  buildSummitRadioTower(parent) {
    const towerGroup = new THREE.Group();
    towerGroup.position.set(0, 0, -1);
    const redMat = new THREE.MeshStandardMaterial({
      color: 16728661,
      emissive: 6687509,
      emissiveIntensity: 0.4,
      roughness: 0.35,
      metalness: 0.45
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 16251903,
      roughness: 0.3,
      metalness: 0.4
    });
    const tiers = [
      { y: 1.1, rBot: 1.35, rTop: 0.95, h: 2.2, mat: redMat },
      { y: 3.2, rBot: 0.95, rTop: 0.62, h: 2, mat: whiteMat },
      { y: 5.1, rBot: 0.62, rTop: 0.32, h: 1.8, mat: redMat },
      { y: 6.8, rBot: 0.25, rTop: 0.1, h: 1.6, mat: whiteMat }
    ];
    for (const t of tiers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(t.rTop, t.rBot, t.h, 8), t.mat);
      m.position.y = t.y;
      towerGroup.add(m);
    }
    const tipMat = new THREE.MeshStandardMaterial({
      color: 10420187,
      emissive: 3932072,
      emissiveIntensity: 2,
      roughness: 0.15
    });
    const tipOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), tipMat);
    tipOrb.position.y = 7.85;
    towerGroup.add(tipOrb);
    const ringGeo = new THREE.TorusGeometry(1, 0.07, 8, 28);
    for (let i = 0; i < 3; i++) {
      const ringMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 6222591 : 6750138,
        transparent: true,
        opacity: 0.85
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 7.85, 0);
      ring.userData.phase = i / 3;
      towerGroup.add(ring);
      this.summitRings.push(ring);
    }
    parent.add(towerGroup);
  }
  buildHooks(hooks) {
    const ringGeo = new THREE.TorusGeometry(0.42, 0.1, 10, 20);
    const coreGeo = new THREE.OctahedronGeometry(0.24, 0);
    const reticleGeo = new THREE.TorusGeometry(0.78, 0.07, 8, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 16777215,
      emissive: 4714239,
      emissiveIntensity: 1.6,
      roughness: 0.2
    });
    for (const h of hooks) {
      const group = new THREE.Group();
      group.position.set(h.x, h.y, 0.4);
      const ringMat = new THREE.MeshStandardMaterial({
        color: 16771189,
        emissive: 16755200,
        emissiveIntensity: 1.2,
        roughness: 0.25,
        metalness: 0.3
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      group.add(ring);
      const core = new THREE.Mesh(coreGeo, coreMat);
      group.add(core);
      const reticleMat = new THREE.MeshBasicMaterial({
        color: 7077844,
        transparent: true,
        opacity: 0
      });
      const reticle = new THREE.Mesh(reticleGeo, reticleMat);
      group.add(reticle);
      this.courseGroup.add(group);
      this.hookVisuals.set(h.id, { group, ring, core, reticle, ringMat, reticleMat, data: h });
    }
  }
  initParticles() {
    const geo = new THREE.SphereGeometry(0.14, 6, 6);
    for (let i = 0; i < 64; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 16774568,
        transparent: true,
        opacity: 0.9
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        baseScale: 1
      });
    }
  }
  spawnBurst(x, y, colorHex, count = 10, speed = 4.2) {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleIdx];
      this.particleIdx = (this.particleIdx + 1) % this.particles.length;
      const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd + 1.4;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.maxLife = 0.28 + Math.random() * 0.25;
      p.life = p.maxLife;
      p.baseScale = 0.7 + Math.random() * 0.75;
      const mat = p.mesh.material;
      mat.color.setHex(colorHex);
      mat.opacity = 1;
      p.mesh.position.set(x, y, 0.7);
      p.mesh.scale.setScalar(p.baseScale);
      p.mesh.visible = true;
    }
  }
  markCheckpointActivated(step) {
    for (const pv of this.platformVisuals) {
      if (pv.data.step === step && pv.cpFlagMat) {
        pv.cpFlagMat.color.setHex(6750138);
        pv.cpFlagMat.emissive.setHex(1370248);
        pv.cpFlagMat.emissiveIntensity = 1.8;
      }
    }
  }
  resetCheckpoints() {
    for (const pv of this.platformVisuals) {
      if (pv.data.isCheckpoint && pv.cpFlagMat) {
        pv.cpFlagMat.color.setHex(16765286);
        pv.cpFlagMat.emissive.setHex(16750848);
        pv.cpFlagMat.emissiveIntensity = 0.9;
      }
    }
  }
  updateViewportFraming(width, height) {
    const aspect = Math.max(0.4, width / Math.max(1, height));
    this.viewAspect = aspect;
    this.isPortrait = aspect < 0.85;
    this.camera.aspect = aspect;
    if (this.isPortrait) {
      this.camera.fov = 50;
      this.camZ = Math.min(23, Math.max(19.5, 10.2 / Math.max(0.45, aspect)));
      this.camYOffset = 0.7;
    } else if (aspect < 1.25) {
      this.camera.fov = 48;
      this.camZ = 22;
      this.camYOffset = 1.5;
    } else {
      this.camera.fov = 48;
      this.camZ = 22.6;
      this.camYOffset = 2;
    }
    this.camera.updateProjectionMatrix();
  }
  sampleAltitudePalette(altitudeT) {
    if (this.mode === "normal30") {
      const scaled = altitudeT * (ZONE_PALETTES_30.length - 1);
      const idxA = Math.min(ZONE_PALETTES_30.length - 2, Math.floor(scaled));
      return {
        palA: ZONE_PALETTES_30[idxA],
        palB: ZONE_PALETTES_30[idxA + 1],
        blend: scaled - idxA
      };
    }
    const stops = CHALLENGE_100_PALETTES;
    for (let i = 0; i < stops.length - 1; i++) {
      if (altitudeT <= stops[i + 1].t) {
        const span = Math.max(1e-4, stops[i + 1].t - stops[i].t);
        const blend = THREE.MathUtils.clamp((altitudeT - stops[i].t) / span, 0, 1);
        return { palA: stops[i], palB: stops[i + 1], blend };
      }
    }
    return {
      palA: stops[stops.length - 2],
      palB: stops[stops.length - 1],
      blend: 1
    };
  }
  sync(dt, time, player, platforms, targetHook, activeHook, isTitle, isFrozen = false, minFloorY = 0) {
    const pulseWave = 0.1 * Math.sin(time * 8);
    for (const pv of this.platformVisuals) {
      pv.group.position.x = pv.data.x;
      pv.group.position.y = pv.data.y;
      if (pv.leftArrow && pv.leftArrowMat && pv.rightArrow && pv.rightArrowMat) {
        const movingRight = pv.data.vx > 0.08;
        const movingLeft = pv.data.vx < -0.08;
        pv.rightArrowMat.emissiveIntensity = movingRight ? 2.1 : 0.25;
        pv.rightArrowMat.color.setHex(movingRight ? 16775344 : 7366741);
        pv.rightArrow.scale.setScalar(movingRight ? 1.16 + pulseWave : 0.78);
        pv.leftArrowMat.emissiveIntensity = movingLeft ? 2.1 : 0.25;
        pv.leftArrowMat.color.setHex(movingLeft ? 16775344 : 7366741);
        pv.leftArrow.scale.setScalar(movingLeft ? 1.16 + pulseWave : 0.78);
      }
      if (pv.upArrow && pv.upArrowMat && pv.downArrow && pv.downArrowMat) {
        const movingUp = pv.data.vy > 0.04;
        const movingDown = pv.data.vy < -0.04;
        pv.upArrowMat.emissiveIntensity = movingUp ? 2.2 : 0.25;
        pv.upArrowMat.color.setHex(movingUp ? 9240538 : 4549472);
        pv.upArrow.scale.setScalar(movingUp ? 0.96 + pulseWave * 0.8 : 0.66);
        pv.downArrowMat.emissiveIntensity = movingDown ? 2.2 : 0.25;
        pv.downArrowMat.color.setHex(movingDown ? 16762478 : 7035461);
        pv.downArrowMat.emissive.setHex(movingDown ? 16747546 : 2028200);
        pv.downArrow.scale.setScalar(movingDown ? 0.96 + pulseWave * 0.8 : 0.66);
      }
      if (pv.cpLightMesh) {
        pv.cpLightMesh.rotation.y = time * 2.2;
        pv.cpLightMesh.position.y = 2.35 + Math.sin(time * 3.5) * 0.14;
      }
    }
    this.playerGroup.position.set(player.x, player.y, 0);
    const sx = player.facing * player.squashX;
    const sy = player.squashY;
    this.playerMesh.scale.set(sx, sy, 1);
    this.playerMesh.position.y = 1.36 * sy;
    const targetTilt = isFrozen ? 0 : player.onGround ? Math.sin(time * 10) * (Math.abs(player.vx) > 0.5 ? 0.05 : 0.012) : THREE.MathUtils.clamp(-player.vx * 0.022, -0.18, 0.18);
    this.playerMesh.rotation.z = isFrozen ? 0 : THREE.MathUtils.lerp(this.playerMesh.rotation.z, targetTilt, Math.min(1, dt * 14));
    let shadowY = -999;
    for (const p of platforms) {
      if (player.x >= p.x - p.width * 0.52 && player.x <= p.x + p.width * 0.52 && p.y <= player.y + 0.15 && p.y > shadowY) {
        shadowY = p.y;
      }
    }
    if (shadowY > -900 && player.y - shadowY < 8.5) {
      const hAbove = Math.max(0, player.y - shadowY);
      const scale = Math.max(0.35, 1 - hAbove * 0.09);
      this.contactShadow.visible = true;
      this.contactShadow.position.set(player.x, shadowY + 0.03, 0.45);
      this.contactShadow.scale.set(scale, 1, scale);
      this.contactShadowMat.uniforms.uOpacity.value = Math.max(0.14, 0.58 - hAbove * 0.055);
    } else {
      this.contactShadow.visible = false;
    }
    for (const [id, hv] of this.hookVisuals) {
      const isTargeted = targetHook !== null && targetHook.id === id;
      const isActive = activeHook !== null && activeHook.id === id;
      hv.core.rotation.y = time * 2.8 + id;
      hv.core.rotation.x = time * 1.6;
      hv.ring.rotation.z = time * (isTargeted || isActive ? 3.8 : 1.1);
      if (isTargeted || isActive) {
        const pulse = 1.3 + Math.sin(time * 12) * 0.14;
        hv.group.scale.setScalar(pulse);
        hv.ringMat.emissive.setHex(4587467);
        hv.ringMat.emissiveIntensity = 2;
        hv.reticleMat.opacity = 0.95;
        hv.reticle.rotation.z = -time * 4.5;
        hv.reticle.scale.setScalar(1 + Math.sin(time * 10) * 0.1);
      } else {
        hv.group.scale.setScalar(1);
        hv.ringMat.emissive.setHex(16755200);
        hv.ringMat.emissiveIntensity = 1.1;
        hv.reticleMat.opacity = 0;
      }
    }
    const handX = player.x + player.facing * 0.6;
    const handY = player.y + 1.65;
    if (player.wireActive && activeHook) {
      const dx = activeHook.x - handX;
      const dy = activeHook.y - handY;
      const len = Math.hypot(dx, dy);
      if (len > 0.05) {
        this.wireRopeMesh.visible = true;
        this.wireRopeMesh.position.set(
          (handX + activeHook.x) * 0.5,
          (handY + activeHook.y) * 0.5,
          0.5
        );
        this.wireRopeMesh.scale.set(1, len, 1);
        this.wireRopeMesh.rotation.z = Math.atan2(dy, dx) - Math.PI * 0.5;
      }
      this.aimGuideLine.visible = false;
    } else {
      this.wireRopeMesh.visible = false;
      if (!isTitle && targetHook && player.wireReady && !player.onGround) {
        const posAttr = this.aimGuideGeo.getAttribute("position");
        posAttr.setXYZ(0, handX, handY, 0.5);
        posAttr.setXYZ(1, targetHook.x, targetHook.y, 0.5);
        posAttr.needsUpdate = true;
        this.aimGuideLine.visible = true;
      } else {
        this.aimGuideLine.visible = false;
      }
    }
    for (const ring of this.summitRings) {
      const p = (time * 0.65 + ring.userData.phase) % 1;
      const s = 0.5 + p * 3.8;
      ring.scale.setScalar(s);
      const mat = ring.material;
      mat.opacity = (1 - p) * 0.85;
    }
    let nextPlat = null;
    for (const p of platforms) {
      if (p.baseY > player.y + 0.45) {
        nextPlat = p;
        break;
      }
    }
    const nextRefX = nextPlat ? nextPlat.baseX * 0.65 + nextPlat.x * 0.35 : player.x;
    let targetCamX;
    let targetCamY;
    if (isTitle) {
      targetCamX = Math.sin(time * 0.35) * 2.2;
      targetCamY = 3.5 + Math.sin(time * 0.45) * 0.5;
    } else {
      if (this.isPortrait) {
        const lookAhead = THREE.MathUtils.clamp((nextRefX - player.x) * 0.28, -2.2, 2.2);
        const portraitBound = STAGE_HALF_WIDTH - 2.6;
        targetCamX = THREE.MathUtils.clamp(player.x + lookAhead, -portraitBound, portraitBound);
      } else {
        const lookAhead = THREE.MathUtils.clamp((nextRefX - player.x) * 0.14, -1.8, 1.8);
        const maxPan = this.viewAspect >= 1.55 ? 4.4 : 6.8;
        targetCamX = THREE.MathUtils.clamp(player.x * 0.48 + lookAhead, -maxPan, maxPan);
      }
      if (this.mode === "challenge100") {
        const anchorY = Math.max(2.6, minFloorY + this.camYOffset);
        const airBoost = Math.max(0, player.y - (minFloorY + 3));
        targetCamY = Math.max(anchorY, anchorY + airBoost);
      } else {
        targetCamY = Math.max(2.6, player.y + this.camYOffset);
      }
    }
    const smoothX = Math.min(1, dt * (this.isPortrait ? 5.2 : 4.5));
    const smoothY = Math.min(1, dt * 6.5);
    this.camX = THREE.MathUtils.lerp(this.camX, targetCamX, smoothX);
    if (!isTitle && this.mode === "challenge100") {
      const nextCamY = THREE.MathUtils.lerp(this.camY, targetCamY, smoothY);
      this.camY = Math.max(this.camY, nextCamY);
    } else {
      this.camY = THREE.MathUtils.lerp(this.camY, targetCamY, smoothY);
    }
    this.camera.position.set(this.camX, this.camY + 2.8, this.camZ);
    this.camera.lookAt(this.camX, this.camY + 0.4, 0);
    this.skyMesh.position.set(this.camX, this.camY, 0);
    this.sunLight.position.set(this.camX + 14, this.camY + 22, 18);
    this.sunLight.target.position.set(this.camX, this.camY, 0);
    this.sunLight.target.updateMatrixWorld();
    this.parallaxMidGroup.position.y = this.camY * 0.24;
    this.parallaxFarGroup.position.y = this.camY * 0.46;
    this.cloudGroup.position.x = Math.sin(time * 0.14) * 1.8;
    const altitudeT = THREE.MathUtils.clamp(this.camY / Math.max(1, this.maxCourseY), 0, 1);
    const { palA, palB, blend } = this.sampleAltitudePalette(altitudeT);
    this.tmpColorA.copy(palA.zenith).lerp(palB.zenith, blend);
    this.tmpColorB.copy(palA.horizon).lerp(palB.horizon, blend);
    this.tmpColorC.copy(palA.ground).lerp(palB.ground, blend);
    this.skyMat.uniforms.uZenith.value.copy(this.tmpColorA);
    this.skyMat.uniforms.uHorizon.value.copy(this.tmpColorB);
    this.skyMat.uniforms.uGround.value.copy(this.tmpColorC);
    this.fog.color.copy(this.tmpColorB);
    this.fog.density = this.mode === "challenge100" && altitudeT > 0.65 ? 22e-4 : 55e-4;
    this.hemiLight.color.copy(palA.hemiSky).lerp(palB.hemiSky, blend);
    this.hemiLight.groundColor.copy(palA.hemiGround).lerp(palB.hemiGround, blend);
    this.hemiLight.intensity = THREE.MathUtils.lerp(palA.hemiIntensity, palB.hemiIntensity, blend);
    this.sunLight.color.copy(palA.sunColor).lerp(palB.sunColor, blend);
    this.sunLight.intensity = THREE.MathUtils.lerp(palA.sunIntensity, palB.sunIntensity, blend);
    if (this.mode === "normal30") {
      this.sunDisc.material.opacity = Math.max(0, 1 - altitudeT * 3.2) * 0.92;
      this.sunDisc.position.y = this.camY + 6 - altitudeT * 10;
      const moonVis = altitudeT > 0.35 && altitudeT < 0.85 ? Math.sin((altitudeT - 0.35) / 0.5 * Math.PI) : 0;
      this.moonDisc.material.opacity = moonVis * 0.95;
      this.moonDisc.position.y = this.camY + 10;
      const starVis = altitudeT > 0.22 && altitudeT < 0.88 ? Math.sin((altitudeT - 0.22) / 0.66 * Math.PI) : 0;
      this.starMat.opacity = starVis * (0.78 + Math.sin(time * 3) * 0.15);
      this.earthGroup.visible = false;
    } else {
      const sunAlpha = THREE.MathUtils.clamp(1 - this.camY / 24, 0, 1);
      this.sunDisc.material.opacity = sunAlpha * 0.92;
      this.sunDisc.position.y = this.camY + 6 - (1 - sunAlpha) * 10;
      const cityMoonVis = this.camY > 25 && this.camY < 62 ? Math.sin((this.camY - 25) / 37 * Math.PI) : 0;
      this.moonDisc.material.opacity = cityMoonVis * 0.9;
      this.moonDisc.position.y = this.camY + 10;
      const cityStarVis = this.camY > 18 && this.camY < 64 ? Math.sin((this.camY - 18) / 46 * Math.PI) * 0.78 : 0;
      const spaceStarVis = THREE.MathUtils.clamp((this.camY - 105) / 45, 0, 1) * 0.95;
      const twinkle = 0.84 + Math.sin(time * 3) * 0.14;
      this.starMat.opacity = Math.max(cityStarVis, spaceStarVis) * twinkle;
      const earthVis = THREE.MathUtils.clamp((this.camY - 165) / 36, 0, 1);
      this.earthGroup.visible = earthVis > 0.01;
      if (this.earthGroup.visible) {
        this.earthMat.opacity = earthVis;
        this.earthAtmoMat.opacity = earthVis * 0.34;
        this.earthGroup.position.set(this.camX - 15.5, this.camY + 11.5, -82);
        this.earthMesh.rotation.y = time * 0.06;
      }
    }
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      const ratio = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.baseScale * ratio);
      p.mesh.material.opacity = ratio;
    }
  }
};

// src/game.ts
var FIXED_DT = 1 / 60;
var GRAVITY = 34;
var JUMP_SPEED = 15.8;
var MOVE_SPEED = 8.1;
var AIR_ACCEL = 44;
var GROUND_ACCEL = 66;
var MAX_FALL_SPEED = -23;
var PLAYER_HALF_W = 0.42;
var COYOTE_TIME = 0.11;
var JUMP_BUFFER_TIME = 0.12;
var WIRE_RANGE = 10.8;
var WIRE_DURATION = 0.22;
var WIRE_RELEASE_VY = 12.6;
var WIRE_RELEASE_VX_BOOST = 5;
var COUNTDOWN_DURATION = 3;
var GO_DISPLAY_DURATION = 0.6;
var TIME_EPSILON = 1e-6;
var BEST_TIME_KEY = "kogane_signal_best_time_v1";
var CHALLENGE_100_KEY = "kogane_challenge100_best_v1";
var DEFAULT_CHALLENGE_100_RECORD = {
  bestFloor: 0,
  bestClearTime: null
};
var SignalClimbGame = class {
  world;
  audio;
  input;
  mode = "normal30";
  loadedCourseMode = "normal30";
  outcome = "none";
  platforms;
  hooks;
  screen = "title";
  paused = false;
  simTime = 0;
  platformTime = 0;
  runElapsed = 0;
  countdownRemaining = 0;
  goBannerRemaining = 0;
  displayedCountdownPhase = null;
  bestTime = null;
  best100 = { ...DEFAULT_CHALLENGE_100_RECORD };
  currentZone = "sunset";
  toastTimer = 0;
  shownSectionNotices = /* @__PURE__ */ new Set();
  player;
  targetHook = null;
  activeHook = null;
  wireStartX = 0;
  wireStartY = 0;
  // DOM Elements
  elHud = document.getElementById("hud");
  elHudTime = document.getElementById("hud-time");
  elHudStepLabel = document.getElementById("hud-step-label");
  elHudStep = document.getElementById("hud-step");
  elHudBestPill = document.getElementById("hud-best-pill");
  elHudBest = document.getElementById("hud-best");
  elSignalBars = document.getElementById("hud-signal-bars");
  elSignalText = document.getElementById("hud-signal-text");
  elToast = document.getElementById("toast-banner");
  elCountdownOverlay = document.getElementById("countdown-overlay");
  elCountdownText = document.getElementById("countdown-text");
  elPcHint = document.getElementById("pc-controls-hint");
  elPcWireChip = document.getElementById("pc-wire-chip");
  elTouchControls = document.getElementById("touch-controls");
  elBtnWire = document.getElementById("btn-wire");
  elBtnMute = document.getElementById("btn-mute");
  elTitleScreen = document.getElementById("title-screen");
  elTitleBest30 = document.getElementById("title-best-30");
  elTitleBest100 = document.getElementById("title-best-100");
  elBtnStart = document.getElementById("btn-start");
  elBtnStart100 = document.getElementById("btn-start-100");
  elGoalScreen = document.getElementById("goal-screen");
  elGoalCard = document.getElementById("goal-card");
  elGoalHeadline = document.getElementById("goal-headline");
  elGoalSignalRow = document.getElementById("goal-signal-row");
  elGoalArt = document.getElementById("goal-art");
  elGoalLabel1 = document.getElementById("goal-label-1");
  elGoalTime = document.getElementById("goal-time");
  elGoalSub1 = document.getElementById("goal-sub-1");
  elGoalNewRecord = document.getElementById("goal-new-record");
  elGoalLabel2 = document.getElementById("goal-label-2");
  elGoalBest = document.getElementById("goal-best");
  elGoalSub2 = document.getElementById("goal-sub-2");
  elBtnRetry = document.getElementById("btn-retry");
  elBtnTitle = document.getElementById("btn-title");
  handle;
  constructor() {
    const course = buildCourse("normal30");
    this.platforms = course.platforms;
    this.hooks = course.hooks;
    this.audio = new GameAudio();
    this.world = new WorldScene(this.platforms, this.hooks, "normal30");
    this.input = new InputManager(() => {
      this.audio.unlockAndStartBgm();
    });
    this.player = this.createInitialPlayerState();
    this.bindUI();
    void this.hydrateRecords();
    void this.audio.preload();
    this.handle = {
      state: this.buildPublicState(),
      sim: (seconds) => this.stepSimulation(seconds),
      pause: () => {
        this.paused = true;
      },
      resume: () => {
        this.paused = false;
      },
      startGame: (mode) => this.startGame(mode),
      restartGame: () => this.startGame(this.mode),
      returnToTitle: () => this.returnToTitle(),
      teleportToStep: (step) => this.teleportToStep(step),
      setSyntheticInput: (opts) => this.input.setSyntheticInput(opts),
      getCourseInfo: () => ({
        mode: this.mode,
        totalSteps: getTotalStepsForMode(this.mode),
        stageHalfWidth: STAGE_HALF_WIDTH,
        platforms: this.platforms,
        hooks: this.hooks
      })
    };
    window.game = this.handle;
    this.syncUI();
  }
  createInitialPlayerState() {
    const startPlat = this.platforms[0];
    return {
      x: startPlat.x,
      y: startPlat.y,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      standingStep: 0,
      maxStep: 0,
      checkpointStep: 0,
      wireReady: true,
      wireActive: false,
      wireHookId: null,
      wireTimer: 0,
      coyoteTimer: COYOTE_TIME,
      jumpBufferTimer: 0,
      squashX: 1,
      squashY: 1
    };
  }
  async hydrateRecords() {
    const [saved30, saved100] = await Promise.all([
      loadState(BEST_TIME_KEY, null),
      loadState(CHALLENGE_100_KEY, null)
    ]);
    if (typeof saved30 === "number" && Number.isFinite(saved30) && saved30 > 0) {
      this.bestTime = saved30;
    }
    if (saved100 && typeof saved100 === "object") {
      const bf = typeof saved100.bestFloor === "number" && Number.isFinite(saved100.bestFloor) ? Math.max(0, Math.min(CHALLENGE_100_STEPS, Math.floor(saved100.bestFloor))) : 0;
      const bt = typeof saved100.bestClearTime === "number" && Number.isFinite(saved100.bestClearTime) && saved100.bestClearTime > 0 ? saved100.bestClearTime : null;
      this.best100 = { bestFloor: bf, bestClearTime: bt };
    }
    this.updateTitleBestBadges();
    this.syncPublicState();
  }
  updateTitleBestBadges() {
    if (this.elTitleBest30) {
      if (this.bestTime !== null) {
        this.elTitleBest30.textContent = `\u30D9\u30B9\u30C8: ${this.bestTime.toFixed(2)} \u79D2`;
        this.elTitleBest30.classList.remove("empty");
      } else {
        this.elTitleBest30.textContent = "\u30D9\u30B9\u30C8: --.-- \u79D2";
        this.elTitleBest30.classList.add("empty");
      }
    }
    if (this.elTitleBest100) {
      if (this.best100.bestClearTime !== null) {
        this.elTitleBest100.textContent = `\u5236\u8987! ${this.best100.bestClearTime.toFixed(2)} \u79D2`;
        this.elTitleBest100.classList.remove("empty");
      } else if (this.best100.bestFloor > 0) {
        this.elTitleBest100.textContent = `\u6700\u9AD8\u5230\u9054: ${this.best100.bestFloor} / 100 \u968E`;
        this.elTitleBest100.classList.remove("empty");
      } else {
        this.elTitleBest100.textContent = "\u6700\u9AD8\u5230\u9054: 0 / 100 \u968E";
        this.elTitleBest100.classList.add("empty");
      }
    }
  }
  setStartButtonsDisabled(disabled) {
    if (this.elBtnStart instanceof HTMLButtonElement) {
      this.elBtnStart.disabled = disabled;
    }
    if (this.elBtnStart100 instanceof HTMLButtonElement) {
      this.elBtnStart100.disabled = disabled;
    }
  }
  bindUI() {
    const launchMode = (mode, btn) => {
      if (btn?.getAttribute("data-gate") === "loading") return;
      if (this.screen !== "title") return;
      this.setStartButtonsDisabled(true);
      if (btn instanceof HTMLButtonElement) btn.blur();
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.startGame(mode);
    };
    this.elBtnStart?.addEventListener("click", () => launchMode("normal30", this.elBtnStart));
    this.elBtnStart100?.addEventListener(
      "click",
      () => launchMode("challenge100", this.elBtnStart100)
    );
    this.elBtnRetry?.addEventListener("click", () => {
      if (this.screen !== "gameover") return;
      if (this.elBtnRetry instanceof HTMLButtonElement) {
        this.elBtnRetry.disabled = true;
        this.elBtnRetry.blur();
      }
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.startGame(this.mode);
    });
    this.elBtnTitle?.addEventListener("click", () => {
      if (this.screen !== "gameover") return;
      if (this.elBtnTitle instanceof HTMLButtonElement) {
        this.elBtnTitle.blur();
      }
      this.audio.unlockAndStartBgm();
      this.audio.playClick();
      this.returnToTitle();
    });
    this.elBtnMute?.addEventListener("click", () => {
      this.audio.unlockAndStartBgm();
      const muted = this.audio.toggleMute();
      if (this.elBtnMute) {
        this.elBtnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      }
    });
    if (this.elBtnMute) {
      this.elBtnMute.textContent = this.audio.isMuted() ? "\u{1F507}" : "\u{1F50A}";
    }
  }
  markReady() {
    this.elBtnStart?.setAttribute("data-gate", "ready");
    this.elBtnStart100?.setAttribute("data-gate", "ready");
  }
  getCountdownPhase() {
    if (this.screen !== "playing") return null;
    if (this.countdownRemaining > 2 + TIME_EPSILON) return "3";
    if (this.countdownRemaining > 1 + TIME_EPSILON) return "2";
    if (this.countdownRemaining > TIME_EPSILON) return "1";
    if (this.goBannerRemaining > TIME_EPSILON) return "go";
    return null;
  }
  syncCountdownUI() {
    const phase = this.getCountdownPhase();
    if (phase === this.displayedCountdownPhase) return;
    this.displayedCountdownPhase = phase;
    if (!this.elCountdownOverlay || !this.elCountdownText) return;
    if (phase === null) {
      this.elCountdownOverlay.classList.remove("active");
      this.elCountdownText.classList.remove("pop", "is-go");
      return;
    }
    const isGo = phase === "go";
    this.elCountdownText.textContent = isGo ? "GO!" : phase;
    this.elCountdownText.classList.toggle("is-go", isGo);
    this.elCountdownText.classList.remove("pop");
    void this.elCountdownText.offsetWidth;
    this.elCountdownText.classList.add("pop");
    this.elCountdownOverlay.classList.add("active");
    this.audio.playCountdownTone(isGo);
  }
  resetPlatformsToStart() {
    this.platformTime = 0;
    this.updatePlatforms(0);
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      p.deltaX = 0;
      p.deltaY = 0;
      p.vx = 0;
      p.vy = 0;
    }
  }
  ensureCourseLoaded(mode) {
    if (this.loadedCourseMode === mode) return;
    const course = buildCourse(mode);
    this.platforms = course.platforms;
    this.hooks = course.hooks;
    this.loadedCourseMode = mode;
    this.world.loadCourse(this.platforms, this.hooks, mode);
  }
  startGame(mode) {
    if (mode) {
      this.mode = mode;
    }
    this.ensureCourseLoaded(this.mode);
    this.screen = "playing";
    this.outcome = "none";
    this.paused = false;
    this.runElapsed = 0;
    this.countdownRemaining = COUNTDOWN_DURATION;
    this.goBannerRemaining = 0;
    this.displayedCountdownPhase = null;
    this.currentZone = "sunset";
    this.shownSectionNotices.clear();
    this.resetPlatformsToStart();
    this.player = this.createInitialPlayerState();
    this.targetHook = null;
    this.activeHook = null;
    this.input.clearAll();
    this.input.setTouchEnabled(false);
    this.world.resetCheckpoints();
    this.world.resetCamera(this.platforms[0]?.y ?? 0);
    this.elTitleScreen?.classList.add("hidden");
    this.elGoalScreen?.classList.add("hidden");
    this.elHud?.classList.add("visible");
    this.elPcHint?.classList.add("visible");
    this.elTouchControls?.classList.add("active");
    if (this.mode === "challenge100") {
      this.showToast("100\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01\u843D\u4E0B\u3067\u5373\u7D42\u4E86\u30FB100\u968E\u306E\u6708\u9762\u3078\uFF01", 2.8);
    } else {
      this.showToast("1\u301C5\u6BB5 \u7DF4\u7FD2\u533A\u9593 \u2014 \u9802\u4E0A30\u6BB5\u3092\u3081\u3056\u305D\u3046\uFF01", 2.8);
    }
    this.syncCountdownUI();
    this.syncPublicState();
    this.syncUI();
  }
  returnToTitle() {
    this.screen = "title";
    this.outcome = "none";
    this.paused = false;
    this.countdownRemaining = 0;
    this.goBannerRemaining = 0;
    this.syncCountdownUI();
    this.input.clearAll();
    this.input.setTouchEnabled(false);
    this.targetHook = null;
    this.activeHook = null;
    this.resetPlatformsToStart();
    this.player = this.createInitialPlayerState();
    this.world.resetCamera(0);
    this.elGoalScreen?.classList.add("hidden");
    this.elHud?.classList.remove("visible");
    this.elPcHint?.classList.remove("visible");
    this.elTouchControls?.classList.remove("active");
    this.elToast?.classList.remove("show");
    this.toastTimer = 0;
    this.updateTitleBestBadges();
    this.setStartButtonsDisabled(false);
    this.elTitleScreen?.classList.remove("hidden");
    this.syncPublicState();
    this.syncUI();
  }
  getHighestFloorY() {
    const plat = this.platforms[this.player.maxStep] ?? this.platforms[0];
    return plat ? plat.baseY : 0;
  }
  saveChallenge100Record() {
    void saveState(CHALLENGE_100_KEY, { ...this.best100 });
    this.updateTitleBestBadges();
  }
  finishRunOverlayCleanup() {
    this.countdownRemaining = 0;
    this.goBannerRemaining = 0;
    this.syncCountdownUI();
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.wireActive = false;
    this.activeHook = null;
    this.targetHook = null;
    this.input.clearAll();
    this.input.setTouchEnabled(false);
    if (this.elBtnRetry instanceof HTMLButtonElement) {
      this.elBtnRetry.disabled = false;
    }
    this.elTouchControls?.classList.remove("active");
    this.elPcHint?.classList.remove("visible");
    this.elToast?.classList.remove("show");
    this.toastTimer = 0;
    this.elGoalScreen?.classList.remove("hidden");
  }
  triggerGoal() {
    this.screen = "gameover";
    this.outcome = "cleared";
    this.finishRunOverlayCleanup();
    this.audio.playGoal();
    this.world.spawnBurst(this.player.x, this.player.y + 1.4, 6750138, 24, 6.2);
    const clearTime = Math.max(0.01, this.runElapsed);
    this.elGoalCard?.classList.remove("is-gameover");
    if (this.elGoalArt) {
      this.elGoalArt.src = "assets/sprites/kogane_goal.png";
      this.elGoalArt.alt = "\u559C\u3076\u5C0F\u9EA6\u6CA2\u3053\u304C\u306D";
    }
    if (this.mode === "challenge100") {
      const prevBestTime = this.best100.bestClearTime;
      const isNewRecord = prevBestTime === null || clearTime < prevBestTime;
      this.best100.bestFloor = CHALLENGE_100_STEPS;
      if (isNewRecord) {
        this.best100.bestClearTime = clearTime;
      }
      this.saveChallenge100Record();
      if (this.elGoalHeadline) {
        this.elGoalHeadline.innerHTML = "\u6708\u9762\u5230\u7740\uFF01<br>\u96FB\u6CE2\u304C\u3064\u306A\u304C\u3063\u305F\uFF01";
      }
      if (this.elGoalSignalRow) {
        this.elGoalSignalRow.textContent = "\u{1F319} 100 / 100 \u968E \u5236\u8987\uFF01\u30A2\u30F3\u30C6\u30CA 4\u672C \u30D0\u30EA4\uFF01";
      }
      if (this.elGoalLabel1) this.elGoalLabel1.textContent = "\u5230\u9054\u968E / \u30BF\u30A4\u30E0";
      if (this.elGoalTime) this.elGoalTime.textContent = `${clearTime.toFixed(2)} \u79D2`;
      if (this.elGoalSub1) {
        this.elGoalSub1.textContent = "100 / 100 \u968E\uFF08\u6708\u9762\u7740\u5730\uFF09";
        this.elGoalSub1.classList.remove("hidden");
      }
      if (this.elGoalLabel2) this.elGoalLabel2.textContent = "100\u30C1\u30E3\u30EC\u30F3\u30B8 \u30D9\u30B9\u30C8";
      if (this.elGoalBest) {
        this.elGoalBest.textContent = `${(this.best100.bestClearTime ?? clearTime).toFixed(2)} \u79D2`;
      }
      if (this.elGoalSub2) {
        this.elGoalSub2.textContent = "\u6700\u9AD8\u5230\u9054: 100 / 100 \u968E";
        this.elGoalSub2.classList.remove("hidden");
      }
      this.elGoalNewRecord?.classList.toggle("hidden", !isNewRecord);
    } else {
      const isNewRecord = this.bestTime === null || clearTime < this.bestTime;
      if (isNewRecord) {
        this.bestTime = clearTime;
        void saveState(BEST_TIME_KEY, clearTime);
        this.updateTitleBestBadges();
      }
      if (this.elGoalHeadline) this.elGoalHeadline.textContent = "\u3064\u306A\u304C\u3063\u305F\uFF01";
      if (this.elGoalSignalRow) this.elGoalSignalRow.textContent = "\u{1F4F6} \u30A2\u30F3\u30C6\u30CA 4\u672C \u30D0\u30EA4\uFF01";
      if (this.elGoalLabel1) this.elGoalLabel1.textContent = "\u4ECA\u56DE\u306E\u8A18\u9332";
      if (this.elGoalTime) this.elGoalTime.textContent = `${clearTime.toFixed(2)} \u79D2`;
      this.elGoalSub1?.classList.add("hidden");
      if (this.elGoalLabel2) this.elGoalLabel2.textContent = "\u30D9\u30B9\u30C8\u8A18\u9332";
      if (this.elGoalBest) {
        this.elGoalBest.textContent = `${(this.bestTime ?? clearTime).toFixed(2)} \u79D2`;
      }
      this.elGoalSub2?.classList.add("hidden");
      this.elGoalNewRecord?.classList.toggle("hidden", !isNewRecord);
    }
    this.syncPublicState();
    this.syncUI();
  }
  triggerFallGameOver() {
    this.screen = "gameover";
    this.outcome = "fell";
    this.finishRunOverlayCleanup();
    this.audio.playRespawn();
    const reached = this.player.maxStep;
    const isNewBestFloor = reached > this.best100.bestFloor;
    if (isNewBestFloor) {
      this.best100.bestFloor = reached;
      this.saveChallenge100Record();
    }
    this.elGoalCard?.classList.add("is-gameover");
    if (this.elGoalArt) {
      this.elGoalArt.src = "assets/sprites/kogane_title.png";
      this.elGoalArt.alt = "\u30B9\u30DE\u30DB\u3092\u63B2\u3052\u308B\u5C0F\u9EA6\u6CA2\u3053\u304C\u306D";
    }
    if (this.elGoalHeadline) this.elGoalHeadline.textContent = "\u843D\u4E0B\u7D42\u4E86\uFF01";
    if (this.elGoalSignalRow) {
      this.elGoalSignalRow.textContent = `\u5230\u9054\u968E\uFF1A${reached} / ${CHALLENGE_100_STEPS} \u968E`;
    }
    if (this.elGoalLabel1) this.elGoalLabel1.textContent = "\u4ECA\u56DE\u306E\u5230\u9054\u968E";
    if (this.elGoalTime) this.elGoalTime.textContent = `${reached} / 100 \u968E`;
    if (this.elGoalSub1) {
      this.elGoalSub1.textContent = `\u30BF\u30A4\u30E0 ${this.runElapsed.toFixed(2)} \u79D2`;
      this.elGoalSub1.classList.remove("hidden");
    }
    if (this.elGoalLabel2) this.elGoalLabel2.textContent = "100\u30C1\u30E3\u30EC\u30F3\u30B8 \u81EA\u5DF1\u30D9\u30B9\u30C8";
    if (this.elGoalBest) {
      this.elGoalBest.textContent = `${this.best100.bestFloor} / 100 \u968E`;
    }
    if (this.elGoalSub2) {
      if (this.best100.bestClearTime !== null) {
        this.elGoalSub2.textContent = `\u6700\u901F\u30AF\u30EA\u30A2 ${this.best100.bestClearTime.toFixed(2)} \u79D2`;
        this.elGoalSub2.classList.remove("hidden");
      } else {
        this.elGoalSub2.classList.add("hidden");
      }
    }
    this.elGoalNewRecord?.classList.toggle("hidden", !isNewBestFloor);
    this.syncPublicState();
    this.syncUI();
  }
  teleportToStep(step) {
    const totalSteps = getTotalStepsForMode(this.mode);
    const clamped = Math.max(0, Math.min(totalSteps, Math.floor(step)));
    const p = this.platforms[clamped];
    if (!p) return;
    this.player.x = p.x;
    this.player.y = p.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.standingStep = clamped;
    this.player.maxStep = Math.max(this.player.maxStep, clamped);
    this.player.wireReady = true;
    this.player.wireActive = false;
    this.activeHook = null;
    this.world.resetCamera(this.getHighestFloorY());
    this.checkStepProgress(clamped);
    this.syncPublicState();
    this.syncUI();
  }
  showToast(msg, duration = 2.4) {
    if (!this.elToast) return;
    this.elToast.textContent = msg;
    this.elToast.classList.add("show");
    this.toastTimer = duration;
  }
  updatePlatforms(dt) {
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      if (p.moveAmpX > 0) {
        p.x = p.baseX + Math.sin(this.platformTime * p.moveSpeedX + p.movePhaseX) * p.moveAmpX;
      } else {
        p.x = p.baseX;
      }
      if (p.moveAmpY > 0) {
        p.y = p.baseY + Math.sin(this.platformTime * p.moveSpeedY + p.movePhaseY) * p.moveAmpY;
      } else {
        p.y = p.baseY;
      }
      p.deltaX = p.x - p.prevX;
      p.deltaY = p.y - p.prevY;
      p.vx = dt > 0 ? p.deltaX / dt : 0;
      p.vy = dt > 0 ? p.deltaY / dt : 0;
    }
  }
  findBestWireHook(moveDir) {
    if (this.player.onGround || !this.player.wireReady || this.player.wireActive) {
      return null;
    }
    const px = this.player.x;
    const py = this.player.y + 1.1;
    let bestDirHook = null;
    let bestDirScore = Infinity;
    let bestAnyHook = null;
    let bestAnyScore = Infinity;
    for (const h of this.hooks) {
      const dx = h.x - px;
      const dy = h.y - py;
      if (dy < 0.45 || dy > 8.8) continue;
      if (Math.abs(dx) > 9.4) continue;
      const dist = Math.hypot(dx, dy);
      if (dist > WIRE_RANGE || dist < 1.1) continue;
      const score = dist - dy * 0.22;
      if (score < bestAnyScore) {
        bestAnyScore = score;
        bestAnyHook = h;
      }
      if (moveDir !== 0 && dx * moveDir > -0.6) {
        const dirScore = dist - dy * 0.25 - (dx * moveDir > 0.4 ? 1.5 : 0);
        if (dirScore < bestDirScore) {
          bestDirScore = dirScore;
          bestDirHook = h;
        }
      }
    }
    if (moveDir !== 0 && bestDirHook) {
      return bestDirHook;
    }
    return bestAnyHook;
  }
  checkStepProgress(step) {
    const goalStep = getTotalStepsForMode(this.mode);
    const prevMax = this.player.maxStep;
    if (step > this.player.maxStep) {
      this.player.maxStep = step;
    }
    let showedPriorityToast = false;
    if (this.mode === "normal30") {
      for (const cp of CHECKPOINT_STEPS) {
        if (step >= cp && this.player.checkpointStep < cp) {
          this.player.checkpointStep = cp;
          this.world.markCheckpointActivated(cp);
          this.audio.playCheckpoint();
          const cpPlat = this.platforms[cp];
          if (cpPlat) {
            this.world.spawnBurst(cpPlat.x, cpPlat.y + 1.2, 6750138, 16, 5);
          }
          this.showToast(`\u30C1\u30A7\u30C3\u30AF\u30DD\u30A4\u30F3\u30C8 ${cp}\u6BB5 \u5230\u9054\uFF01`, 2.4);
          showedPriorityToast = true;
        }
      }
    } else if (this.player.maxStep > prevMax && this.player.maxStep > this.best100.bestFloor) {
      if (this.player.maxStep % 10 === 0) {
        this.best100.bestFloor = this.player.maxStep;
        this.saveChallenge100Record();
      }
    }
    const sectionNotice = getSectionNoticeForStep(step, this.mode);
    if (sectionNotice && !this.shownSectionNotices.has(sectionNotice.id)) {
      this.shownSectionNotices.add(sectionNotice.id);
      this.showToast(sectionNotice.text, 3);
      showedPriorityToast = true;
    }
    const newZone = getZoneForStep(step, this.mode);
    if (newZone !== this.currentZone && step > 0 && step < goalStep) {
      this.currentZone = newZone;
      if (!showedPriorityToast && this.toastTimer <= 0.1) {
        this.showToast(`\u30A8\u30EA\u30A2\u5230\u9054\uFF1A${getZoneLabel(newZone)}`, 2.2);
      }
    }
    if (step >= goalStep && this.screen === "playing") {
      this.triggerGoal();
    }
  }
  respawnAtCheckpoint() {
    const cpPlat = this.platforms[this.player.checkpointStep] ?? this.platforms[0];
    this.player.x = cpPlat.x;
    this.player.y = cpPlat.y;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.onGround = true;
    this.player.standingStep = cpPlat.step;
    this.player.wireReady = true;
    this.player.wireActive = false;
    this.activeHook = null;
    this.player.squashX = 1.24;
    this.player.squashY = 0.78;
    this.audio.playRespawn();
    this.world.spawnBurst(cpPlat.x, cpPlat.y + 0.8, 16769126, 12, 4.2);
    if (cpPlat.step > 0) {
      this.showToast(`${cpPlat.step}\u6BB5\u306E\u30C1\u30A7\u30C3\u30AF\u30DD\u30A4\u30F3\u30C8\u304B\u3089\u5FA9\u5E30\uFF01`, 2);
    }
  }
  fixedUpdate(dt) {
    this.simTime += dt;
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) {
        this.elToast?.classList.remove("show");
      }
    }
    this.player.squashX += (1 - this.player.squashX) * Math.min(1, dt * 15);
    this.player.squashY += (1 - this.player.squashY) * Math.min(1, dt * 15);
    if (this.paused) {
      return;
    }
    if (this.screen !== "playing") {
      this.platformTime += dt;
      this.updatePlatforms(dt);
      return;
    }
    if (this.countdownRemaining > 0) {
      this.countdownRemaining -= dt;
      if (this.countdownRemaining <= TIME_EPSILON) {
        this.countdownRemaining = 0;
        this.goBannerRemaining = GO_DISPLAY_DURATION;
        this.input.setTouchEnabled(true);
        this.syncCountdownUI();
      } else {
        this.input.poll();
        this.syncCountdownUI();
        this.syncPublicState();
        return;
      }
    } else if (this.goBannerRemaining > 0) {
      this.goBannerRemaining -= dt;
      if (this.goBannerRemaining <= TIME_EPSILON) {
        this.goBannerRemaining = 0;
      }
      this.syncCountdownUI();
    }
    this.platformTime += dt;
    this.updatePlatforms(dt);
    this.runElapsed += dt;
    const inp = this.input.poll();
    if (inp.moveDir !== 0) {
      this.player.facing = inp.moveDir;
    }
    if (inp.jumpPressed) {
      this.player.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else if (this.player.jumpBufferTimer > 0) {
      this.player.jumpBufferTimer = Math.max(0, this.player.jumpBufferTimer - dt);
    }
    if (this.player.onGround) {
      this.player.coyoteTimer = COYOTE_TIME;
    } else if (this.player.coyoteTimer > 0) {
      this.player.coyoteTimer = Math.max(0, this.player.coyoteTimer - dt);
    }
    const standingPlatBefore = this.player.onGround ? this.platforms[this.player.standingStep] : null;
    if (this.player.onGround && standingPlatBefore) {
      this.player.x += standingPlatBefore.deltaX;
      this.player.y = standingPlatBefore.y;
    }
    this.targetHook = this.findBestWireHook(inp.moveDir);
    if (inp.wirePressed && !this.player.onGround && this.player.wireReady && this.targetHook) {
      this.player.wireReady = false;
      this.player.wireActive = true;
      this.player.wireHookId = this.targetHook.id;
      this.player.wireTimer = WIRE_DURATION;
      this.activeHook = this.targetHook;
      this.wireStartX = this.player.x;
      this.wireStartY = this.player.y;
      if (this.activeHook.x > this.player.x + 0.1) this.player.facing = 1;
      else if (this.activeHook.x < this.player.x - 0.1) this.player.facing = -1;
      this.player.squashX = 0.8;
      this.player.squashY = 1.28;
      this.audio.playWire();
      this.world.spawnBurst(this.activeHook.x, this.activeHook.y, 6222591, 12, 4.6);
    }
    if (this.player.wireActive && this.activeHook) {
      this.player.wireTimer -= dt;
      const t = Math.min(1, 1 - this.player.wireTimer / WIRE_DURATION);
      const eased = 1 - Math.pow(1 - t, 2.2);
      const destX = this.activeHook.x;
      const destY = this.activeHook.y - 0.55;
      const nextX = this.wireStartX + (destX - this.wireStartX) * eased;
      const nextY = this.wireStartY + (destY - this.wireStartY) * eased;
      this.player.vx = (nextX - this.player.x) / dt;
      this.player.vy = (nextY - this.player.y) / dt;
      this.player.x = nextX;
      this.player.y = nextY;
      if (this.player.wireTimer <= 0) {
        const dx = this.activeHook.x - this.wireStartX;
        const dirSign = inp.moveDir !== 0 ? inp.moveDir : dx >= 0 ? 1 : -1;
        this.player.wireActive = false;
        this.player.wireHookId = null;
        this.activeHook = null;
        this.player.vx = dirSign * WIRE_RELEASE_VX_BOOST;
        this.player.vy = WIRE_RELEASE_VY;
        this.player.squashX = 0.85;
        this.player.squashY = 1.2;
      }
      this.syncPublicState();
      return;
    }
    const targetVx = inp.moveX * MOVE_SPEED;
    const accel = this.player.onGround ? GROUND_ACCEL : AIR_ACCEL;
    if (this.player.vx < targetVx) {
      this.player.vx = Math.min(targetVx, this.player.vx + accel * dt);
    } else if (this.player.vx > targetVx) {
      this.player.vx = Math.max(targetVx, this.player.vx - accel * dt);
    }
    if (this.player.jumpBufferTimer > 0 && this.player.coyoteTimer > 0) {
      const liftBonus = standingPlatBefore && standingPlatBefore.vy > 0 ? standingPlatBefore.vy * 0.25 : 0;
      this.player.vy = JUMP_SPEED + liftBonus;
      this.player.onGround = false;
      this.player.coyoteTimer = 0;
      this.player.jumpBufferTimer = 0;
      this.player.squashX = 0.78;
      this.player.squashY = 1.28;
      this.audio.playJump();
      this.world.spawnBurst(this.player.x, this.player.y + 0.1, 16773299, 7, 2.8);
    }
    if (!inp.jumpHeld && this.player.vy > 7.5) {
      this.player.vy -= GRAVITY * 0.9 * dt;
    }
    if (!this.player.onGround) {
      this.player.vy = Math.max(MAX_FALL_SPEED, this.player.vy - GRAVITY * dt);
    }
    const prevX = this.player.x;
    const prevY = this.player.y;
    this.player.x += this.player.vx * dt;
    this.player.y += this.player.vy * dt;
    this.player.x = Math.max(-STAGE_HALF_WIDTH, Math.min(STAGE_HALF_WIDTH, this.player.x));
    if (this.player.onGround) {
      const curPlat = this.platforms[this.player.standingStep];
      if (!curPlat || Math.abs(this.player.x - curPlat.x) > curPlat.width * 0.5 + PLAYER_HALF_W) {
        this.player.onGround = false;
      } else {
        this.player.y = curPlat.y;
      }
    }
    if (!this.player.onGround) {
      for (const p of this.platforms) {
        const relVy = this.player.vy - p.vy;
        if (relVy > 0.05) continue;
        const relPrevY = prevY - p.prevY;
        const relCurrY = this.player.y - p.y;
        if (relPrevY < -0.16 || relCurrY > 0.1) continue;
        const denom = relPrevY - relCurrY;
        const tCross = denom > 1e-5 ? Math.max(0, Math.min(1, relPrevY / denom)) : 1;
        const relPrevX = prevX - p.prevX;
        const relCurrX = this.player.x - p.x;
        const relCrossX = relPrevX + (relCurrX - relPrevX) * tCross;
        const halfReach = p.width * 0.5 + PLAYER_HALF_W;
        if (Math.abs(relCurrX) <= halfReach || Math.abs(relCrossX) <= halfReach) {
          this.player.y = p.y;
          this.player.vy = 0;
          this.player.onGround = true;
          this.player.standingStep = p.step;
          this.player.wireReady = true;
          this.player.squashX = 1.24;
          this.player.squashY = 0.76;
          this.audio.playLand();
          this.world.spawnBurst(this.player.x, this.player.y + 0.05, 16777215, 5, 2.1);
          this.checkStepProgress(p.step);
          break;
        }
      }
    }
    if (this.screen === "playing") {
      if (this.mode === "challenge100") {
        const bottomY = this.world.getVisibleBottomY();
        if (this.player.y < bottomY - 0.35) {
          this.triggerFallGameOver();
          return;
        }
      } else {
        const cpPlat = this.platforms[this.player.checkpointStep] ?? this.platforms[0];
        const fallFloorY = cpPlat.y - 6.8;
        if (this.player.y < fallFloorY) {
          this.respawnAtCheckpoint();
        }
      }
    }
    this.syncPublicState();
  }
  stepSimulation(seconds) {
    const steps = Math.max(1, Math.round(seconds / FIXED_DT));
    for (let i = 0; i < steps; i++) {
      this.fixedUpdate(FIXED_DT);
      const isFrozen = this.screen === "playing" && this.countdownRemaining > TIME_EPSILON;
      this.world.sync(
        FIXED_DT,
        this.simTime,
        this.player,
        this.platforms,
        this.targetHook,
        this.activeHook,
        this.screen === "title",
        isFrozen,
        this.getHighestFloorY()
      );
    }
    this.syncPublicState();
    this.syncUI();
  }
  accumulator = 0;
  updateFrame(dt) {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;
    while (this.accumulator >= FIXED_DT) {
      this.fixedUpdate(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }
    const isFrozen = this.screen === "playing" && this.countdownRemaining > TIME_EPSILON;
    this.world.sync(
      clampedDt,
      this.simTime,
      this.player,
      this.platforms,
      this.targetHook,
      this.activeHook,
      this.screen === "title",
      isFrozen,
      this.getHighestFloorY()
    );
    this.syncUI();
  }
  buildPublicState() {
    const step = this.player.onGround ? this.player.standingStep : this.player.maxStep;
    const totalSteps = getTotalStepsForMode(this.mode);
    return {
      screen: this.screen,
      mode: this.mode,
      outcome: this.outcome,
      totalSteps,
      score: this.player.maxStep,
      lives: 1,
      elapsed: Number(this.runElapsed.toFixed(2)),
      countdownPhase: this.getCountdownPhase(),
      countdownActive: this.screen === "playing" && this.countdownRemaining > TIME_EPSILON,
      step,
      maxStep: this.player.maxStep,
      checkpointStep: this.player.checkpointStep,
      signalBars: getSignalBarsForStep(this.player.maxStep, this.mode),
      bestTime: this.bestTime,
      bestFloor100: this.best100.bestFloor,
      bestTime100: this.best100.bestClearTime,
      cameraBottomY: Number(this.world.getVisibleBottomY().toFixed(2)),
      wireReady: this.player.wireReady,
      targetHookId: this.targetHook?.id ?? null,
      player: {
        x: Number(this.player.x.toFixed(2)),
        y: Number(this.player.y.toFixed(2)),
        vx: Number(this.player.vx.toFixed(2)),
        vy: Number(this.player.vy.toFixed(2)),
        onGround: this.player.onGround,
        facing: this.player.facing
      }
    };
  }
  syncPublicState() {
    this.handle.state = this.buildPublicState();
  }
  syncUI() {
    if (this.elHudTime) {
      this.elHudTime.textContent = `${this.runElapsed.toFixed(2)} \u79D2`;
    }
    if (this.mode === "challenge100") {
      if (this.elHudStepLabel) this.elHudStepLabel.textContent = "\u6700\u9AD8";
      if (this.elHudStep) {
        this.elHudStep.textContent = `${this.player.maxStep} / ${CHALLENGE_100_STEPS} \u968E`;
      }
      if (this.elHudBestPill && this.elHudBest) {
        this.elHudBestPill.classList.remove("hidden");
        const liveBest = Math.max(this.best100.bestFloor, this.player.maxStep);
        this.elHudBest.textContent = this.best100.bestClearTime !== null ? `${this.best100.bestClearTime.toFixed(1)}\u79D2` : `${liveBest}\u968E`;
      }
    } else {
      const displayStep = this.player.onGround ? this.player.standingStep : Math.max(this.player.standingStep, this.player.maxStep);
      if (this.elHudStepLabel) this.elHudStepLabel.textContent = "\u9AD8\u3055";
      if (this.elHudStep) {
        this.elHudStep.textContent = `${displayStep} / ${TOTAL_STEPS} \u6BB5`;
      }
      this.elHudBestPill?.classList.add("hidden");
    }
    const bars = getSignalBarsForStep(this.player.maxStep, this.mode);
    if (this.elSignalBars) {
      const spans = this.elSignalBars.querySelectorAll(".sig-bar");
      spans.forEach((span) => {
        const idx = Number(span.dataset.bar ?? "0");
        const active = idx <= bars;
        span.classList.toggle("active", active);
        span.classList.toggle("low", active && bars <= 2);
      });
    }
    if (this.elSignalText) {
      if (bars === 0) {
        this.elSignalText.textContent = "\u570F\u5916";
        this.elSignalText.className = "signal-text out";
      } else if (bars < 4) {
        this.elSignalText.textContent = `\u5F31 ${bars}\u672C`;
        this.elSignalText.className = "signal-text weak";
      } else {
        this.elSignalText.textContent = "\u30D0\u30EA4!";
        this.elSignalText.className = "signal-text good";
      }
    }
    const wireUsed = !this.player.wireReady;
    const wireLocked = !this.player.onGround && this.player.wireReady && this.targetHook !== null;
    if (this.elBtnWire) {
      this.elBtnWire.classList.toggle("disabled", wireUsed);
      this.elBtnWire.classList.toggle("locked", wireLocked);
    }
    if (this.elPcWireChip) {
      this.elPcWireChip.classList.toggle("used", wireUsed);
      this.elPcWireChip.classList.toggle("locked", wireLocked);
      if (wireUsed) {
        this.elPcWireChip.textContent = "\u7740\u5730\u3067\u56DE\u5FA9";
      } else if (wireLocked) {
        this.elPcWireChip.textContent = "\u2605 \u30EF\u30A4\u30E4\u30FCOK!";
      } else {
        this.elPcWireChip.textContent = "\u7A7A\u4E2D\u30EF\u30A4\u30E4\u30FC\u5F85\u6A5F";
      }
    }
  }
};

// src/main.ts
async function boot() {
  const canvas = document.getElementById("game-canvas");
  if (!canvas) {
    throw new Error("Missing #game-canvas element");
  }
  const renderer = new THREE2.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE2.SRGBColorSpace;
  renderer.toneMapping = THREE2.AgXToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE2.PCFShadowMap;
  const game = new SignalClimbGame();
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    game.world.updateViewportFraming(w, h);
  };
  handleResize();
  window.addEventListener("resize", handleResize);
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    game.handle.pause();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    game.handle.resume();
  });
  document.addEventListener("visibilitychange", () => {
    const hidden = document.hidden;
    game.audio.setPaused(hidden);
  });
  try {
    for (const tex of game.world.getTexturesToWarm()) {
      renderer.initTexture(tex);
    }
    await renderer.compileAsync(game.world.scene, game.world.camera);
    renderer.render(game.world.scene, game.world.camera);
  } catch {
    renderer.render(game.world.scene, game.world.camera);
  } finally {
    game.markReady();
  }
  const timer = new THREE2.Timer();
  const loop = (now) => {
    requestAnimationFrame(loop);
    timer.update(now);
    const dt = timer.getDelta();
    game.updateFrame(dt);
    renderer.render(game.world.scene, game.world.camera);
  };
  requestAnimationFrame(loop);
}
void boot();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL21haW4udHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvY291cnNlLnRzIiwgIi4uL3NyYy9pbnB1dC50cyIsICIuLi9zcmMvd29ybGQudHMiLCAiLi4vc3JjL2dhbWUudHMiXSwKICAic291cmNlc0NvbnRlbnQiOiBbImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB7IFNpZ25hbENsaW1iR2FtZSB9IGZyb20gJy4vZ2FtZSc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3QoKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbiAgaWYgKCFjYW52YXMpIHtcbiAgICB0aHJvdyBuZXcgRXJyb3IoJ01pc3NpbmcgI2dhbWUtY2FudmFzIGVsZW1lbnQnKTtcbiAgfVxuXG4gIGNvbnN0IHJlbmRlcmVyID0gbmV3IFRIUkVFLldlYkdMUmVuZGVyZXIoe1xuICAgIGNhbnZhcyxcbiAgICBhbnRpYWxpYXM6IHRydWUsXG4gICAgcG93ZXJQcmVmZXJlbmNlOiAnaGlnaC1wZXJmb3JtYW5jZScsXG4gIH0pO1xuICByZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpKTtcbiAgcmVuZGVyZXIub3V0cHV0Q29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICByZW5kZXJlci50b25lTWFwcGluZyA9IFRIUkVFLkFnWFRvbmVNYXBwaW5nO1xuICByZW5kZXJlci50b25lTWFwcGluZ0V4cG9zdXJlID0gMS4wNjtcbiAgcmVuZGVyZXIuc2hhZG93TWFwLmVuYWJsZWQgPSB0cnVlO1xuICByZW5kZXJlci5zaGFkb3dNYXAudHlwZSA9IFRIUkVFLlBDRlNoYWRvd01hcDtcblxuICBjb25zdCBnYW1lID0gbmV3IFNpZ25hbENsaW1iR2FtZSgpO1xuXG4gIGNvbnN0IGhhbmRsZVJlc2l6ZSA9ICgpOiB2b2lkID0+IHtcbiAgICBjb25zdCB3ID0gd2luZG93LmlubmVyV2lkdGg7XG4gICAgY29uc3QgaCA9IHdpbmRvdy5pbm5lckhlaWdodDtcbiAgICByZW5kZXJlci5zZXRTaXplKHcsIGgsIGZhbHNlKTtcbiAgICBnYW1lLndvcmxkLnVwZGF0ZVZpZXdwb3J0RnJhbWluZyh3LCBoKTtcbiAgfTtcbiAgaGFuZGxlUmVzaXplKCk7XG4gIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCBoYW5kbGVSZXNpemUpO1xuXG4gIC8vIEhhbmRsZSBXZWJHTCBjb250ZXh0IGxvc3MgZ3JhY2VmdWxseVxuICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgIGdhbWUuaGFuZGxlLnBhdXNlKCk7XG4gIH0pO1xuICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0cmVzdG9yZWQnLCAoKSA9PiB7XG4gICAgZ2FtZS5oYW5kbGUucmVzdW1lKCk7XG4gIH0pO1xuXG4gIC8vIFBhdXNlIGF1ZGlvL2xvb3AgY2xlYW5seSBvbiBiYWNrZ3JvdW5kIHRhYlxuICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgKCkgPT4ge1xuICAgIGNvbnN0IGhpZGRlbiA9IGRvY3VtZW50LmhpZGRlbjtcbiAgICBnYW1lLmF1ZGlvLnNldFBhdXNlZChoaWRkZW4pO1xuICB9KTtcblxuICAvLyBBc3luYyBXZWJHTDIgc2hhZGVyIHdhcm0tdXAgYmVoaW5kIHRoZSBTdGFydCBidXR0b24gZ2F0ZVxuICB0cnkge1xuICAgIGZvciAoY29uc3QgdGV4IG9mIGdhbWUud29ybGQuZ2V0VGV4dHVyZXNUb1dhcm0oKSkge1xuICAgICAgcmVuZGVyZXIuaW5pdFRleHR1cmUodGV4KTtcbiAgICB9XG4gICAgYXdhaXQgcmVuZGVyZXIuY29tcGlsZUFzeW5jKGdhbWUud29ybGQuc2NlbmUsIGdhbWUud29ybGQuY2FtZXJhKTtcbiAgICByZW5kZXJlci5yZW5kZXIoZ2FtZS53b3JsZC5zY2VuZSwgZ2FtZS53b3JsZC5jYW1lcmEpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBGYWxsYmFjayByZW5kZXIgaWYgY29tcGlsZUFzeW5jIGlzIHVuYXZhaWxhYmxlIG9uIGEgZHJpdmVyXG4gICAgcmVuZGVyZXIucmVuZGVyKGdhbWUud29ybGQuc2NlbmUsIGdhbWUud29ybGQuY2FtZXJhKTtcbiAgfSBmaW5hbGx5IHtcbiAgICBnYW1lLm1hcmtSZWFkeSgpO1xuICB9XG5cbiAgY29uc3QgdGltZXIgPSBuZXcgVEhSRUUuVGltZXIoKTtcbiAgY29uc3QgbG9vcCA9IChub3c6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIHJlcXVlc3RBbmltYXRpb25GcmFtZShsb29wKTtcbiAgICB0aW1lci51cGRhdGUobm93KTtcbiAgICBjb25zdCBkdCA9IHRpbWVyLmdldERlbHRhKCk7XG4gICAgZ2FtZS51cGRhdGVGcmFtZShkdCk7XG4gICAgcmVuZGVyZXIucmVuZGVyKGdhbWUud29ybGQuc2NlbmUsIGdhbWUud29ybGQuY2FtZXJhKTtcbiAgfTtcbiAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKGxvb3ApO1xufVxuXG52b2lkIGJvb3QoKTtcbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIHR5cGUgQXVkaW9NYW5hZ2VyIH0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9hdWRpbyc7XG5cbmV4cG9ydCBjbGFzcyBHYW1lQXVkaW8ge1xuICBwcml2YXRlIG1ncjogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIGxvYWRlZCA9IGZhbHNlO1xuICBwcml2YXRlIGJnbVN0YXJ0ZWQgPSBmYWxzZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLm1nciA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC40MixcbiAgICAgIHNmeFZvbHVtZTogMC43MixcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAna29nYW5lX3NpZ25hbF9tdXRlZCcsXG4gICAgICBkZWZhdWx0U2Z4TWluR2FwTXM6IDQwLFxuICAgIH0pO1xuICB9XG5cbiAgYXN5bmMgcHJlbG9hZCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5sb2FkZWQpIHJldHVybjtcbiAgICB0aGlzLmxvYWRlZCA9IHRydWU7XG4gICAgYXdhaXQgdGhpcy5tZ3IubG9hZCh7XG4gICAgICBiZ206ICdhc3NldHMvYXVkaW8vYmdtX2NsaW1iLm1wMycsXG4gICAgICBqdW1wOiAnYXNzZXRzL2F1ZGlvL3NmeF9qdW1wLndhdicsXG4gICAgICBsYW5kOiAnYXNzZXRzL2F1ZGlvL3NmeF9sYW5kLndhdicsXG4gICAgICB3aXJlOiAnYXNzZXRzL2F1ZGlvL3NmeF93aXJlLndhdicsXG4gICAgICBjaGVja3BvaW50OiAnYXNzZXRzL2F1ZGlvL3NmeF9jaGVja3BvaW50LndhdicsXG4gICAgICByZXNwYXduOiAnYXNzZXRzL2F1ZGlvL3NmeF9yZXNwYXduLndhdicsXG4gICAgICBnb2FsOiAnYXNzZXRzL2F1ZGlvL3NmeF9nb2FsLndhdicsXG4gICAgICBjbGljazogJ2Fzc2V0cy9hdWRpby9zZnhfY2xpY2sud2F2JyxcbiAgICB9KTtcbiAgfVxuXG4gIHVubG9ja0FuZFN0YXJ0QmdtKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnVubG9jaygpO1xuICAgIGlmICghdGhpcy5iZ21TdGFydGVkKSB7XG4gICAgICB0aGlzLmJnbVN0YXJ0ZWQgPSB0cnVlO1xuICAgICAgdGhpcy5tZ3IucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuNDIsIGZhZGVNczogMzUwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHBsYXlKdW1wKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ2p1bXAnLCB7IHZvbHVtZTogMC42NSwgaml0dGVyOiAwLjA2LCBtaW5HYXBNczogNzAgfSk7XG4gIH1cblxuICBwbGF5TGFuZCgpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdsYW5kJywgeyB2b2x1bWU6IDAuNTIsIGppdHRlcjogMC4wOCwgbWluR2FwTXM6IDgwIH0pO1xuICB9XG5cbiAgcGxheVdpcmUoKTogdm9pZCB7XG4gICAgdGhpcy5tZ3IucGxheVNmeCgnd2lyZScsIHsgdm9sdW1lOiAwLjc1LCBqaXR0ZXI6IDAuMDQsIG1pbkdhcE1zOiA4MCB9KTtcbiAgfVxuXG4gIHBsYXlDaGVja3BvaW50KCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ2NoZWNrcG9pbnQnLCB7IHZvbHVtZTogMC43OCwgbWluR2FwTXM6IDI1MCB9KTtcbiAgfVxuXG4gIHBsYXlSZXNwYXduKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ3Jlc3Bhd24nLCB7IHZvbHVtZTogMC42MiwgbWluR2FwTXM6IDIwMCB9KTtcbiAgfVxuXG4gIHBsYXlHb2FsKCk6IHZvaWQge1xuICAgIHRoaXMubWdyLnBsYXlTZngoJ2dvYWwnLCB7IHZvbHVtZTogMC44NSwgbWluR2FwTXM6IDUwMCB9KTtcbiAgfVxuXG4gIHBsYXlDbGljaygpOiB2b2lkIHtcbiAgICB0aGlzLm1nci5wbGF5U2Z4KCdjbGljaycsIHsgdm9sdW1lOiAwLjYsIG1pbkdhcE1zOiA2MCB9KTtcbiAgfVxuXG4gIHBsYXlDb3VudGRvd25Ub25lKGlzR286IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMubWdyLnNmeEdhaW47XG4gICAgaWYgKCFjdHggfHwgIW91dCB8fCBjdHguc3RhdGUgIT09ICdydW5uaW5nJykgcmV0dXJuO1xuXG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGlmICghaXNHbykge1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg1ODcuMzMsIG5vdyk7XG4gICAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoNTIzLjI1LCBub3cgKyAwLjExKTtcbiAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjI2LCBub3cgKyAwLjAxMik7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4xNCk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgICBvc2Muc3RvcChub3cgKyAwLjE1KTtcbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZnJlcXMgPSBbODgwLCAxMTc0LjY2XTtcbiAgICAgIGZvciAoY29uc3QgZiBvZiBmcmVxcykge1xuICAgICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGYsIG5vdyk7XG4gICAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZShmICogMS4wMywgbm93ICsgMC4yNCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMiwgbm93ICsgMC4wMTUpO1xuICAgICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4yOCk7XG4gICAgICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICAgICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgICAgIG9zYy5zdG9wKG5vdyArIDAuMyk7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLm1nci50b2dnbGVNdXRlKCk7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMubWdyLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHNldFBhdXNlZChwYXVzZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLm1nci5jb250ZXh0O1xuICAgIGlmICghY3R4KSByZXR1cm47XG4gICAgaWYgKHBhdXNlZCAmJiBjdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgdm9pZCBjdHguc3VzcGVuZCgpO1xuICAgIH0gZWxzZSBpZiAoIXBhdXNlZCAmJiBjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB2b2lkIGN0eC5yZXN1bWUoKTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgdHlwZSB7IEdhbWVNb2RlLCBIb29rRGF0YSwgUGxhdGZvcm1EYXRhLCBab25lSWQgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IFRPVEFMX1NURVBTID0gMzA7XG5leHBvcnQgY29uc3QgQ0hBTExFTkdFXzEwMF9TVEVQUyA9IDEwMDtcbmV4cG9ydCBjb25zdCBDSEVDS1BPSU5UX1NURVBTID0gWzUsIDEwLCAxNSwgMjAsIDI1XTtcbi8qKiBQbGF5YWJsZSBob3Jpem9udGFsIGhhbGYtd2lkdGggKH4xLjh4IHdpZGVyIHRoYW4gdGhlIG9yaWdpbmFsIDYuOHUgLT4gMTIuMnUpLiAqL1xuZXhwb3J0IGNvbnN0IFNUQUdFX0hBTEZfV0lEVEggPSAxMi4yO1xuXG5leHBvcnQgZnVuY3Rpb24gZ2V0VG90YWxTdGVwc0Zvck1vZGUobW9kZTogR2FtZU1vZGUpOiBudW1iZXIge1xuICByZXR1cm4gbW9kZSA9PT0gJ2NoYWxsZW5nZTEwMCcgPyBDSEFMTEVOR0VfMTAwX1NURVBTIDogVE9UQUxfU1RFUFM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRab25lRm9yU3RlcChzdGVwOiBudW1iZXIsIG1vZGU6IEdhbWVNb2RlID0gJ25vcm1hbDMwJyk6IFpvbmVJZCB7XG4gIGlmIChzdGVwIDw9IDgpIHJldHVybiAnc3Vuc2V0JztcbiAgaWYgKHN0ZXAgPD0gMTYpIHJldHVybiAnbmVvbic7XG4gIGlmIChzdGVwIDw9IDIzKSByZXR1cm4gJ3N0YXJyeSc7XG4gIGlmIChtb2RlID09PSAnbm9ybWFsMzAnKSByZXR1cm4gJ2Nsb3Vkcyc7XG5cbiAgLy8gMTAwIENoYWxsZW5nZTogXHU5NkYyXHU0RTBBIC0+IFx1NjIxMFx1NUM2NFx1NTcwRiAtPiBcdTY2MUZcdTdBN0EgLT4gXHU1Qjg3XHU1Qjk5XG4gIGlmIChzdGVwIDw9IDQ0KSByZXR1cm4gJ2Nsb3Vkcyc7XG4gIGlmIChzdGVwIDw9IDYyKSByZXR1cm4gJ3N0cmF0b3NwaGVyZSc7XG4gIGlmIChzdGVwIDw9IDgwKSByZXR1cm4gJ2RlZXBfc3RhcnJ5JztcbiAgcmV0dXJuICdzcGFjZSc7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRab25lTGFiZWwoem9uZTogWm9uZUlkKTogc3RyaW5nIHtcbiAgc3dpdGNoICh6b25lKSB7XG4gICAgY2FzZSAnc3Vuc2V0JzpcbiAgICAgIHJldHVybiAnXHU1OTE1XHU3MTNDXHUzMDUxXHUzMDZFXHU1NTQ2XHU1RTk3XHU4ODU3JztcbiAgICBjYXNlICduZW9uJzpcbiAgICAgIHJldHVybiAnXHUzMEQzXHUzMEVCXHUzMDZFXHUzMENEXHUzMEFBXHUzMEYzXHU4ODU3JztcbiAgICBjYXNlICdzdGFycnknOlxuICAgICAgcmV0dXJuICdcdTY2MUZcdTdBN0FcdTMwNkVcdTY0NjlcdTU5MjlcdTY5N0MnO1xuICAgIGNhc2UgJ2Nsb3Vkcyc6XG4gICAgICByZXR1cm4gJ1x1OTZGMlx1NEUwQVx1MzA2RVx1OTZGQlx1NkNFMlx1NTg1NCc7XG4gICAgY2FzZSAnc3RyYXRvc3BoZXJlJzpcbiAgICAgIHJldHVybiAnXHU2MjEwXHU1QzY0XHU1NzBGJztcbiAgICBjYXNlICdkZWVwX3N0YXJyeSc6XG4gICAgICByZXR1cm4gJ1x1NjYxRlx1N0E3QVx1MzA2RVx1NUY3Q1x1NjVCOSc7XG4gICAgY2FzZSAnc3BhY2UnOlxuICAgICAgcmV0dXJuICdcdTVCODdcdTVCOTlcdTdBN0FcdTk1OTMnO1xuICB9XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRTaWduYWxCYXJzRm9yU3RlcChzdGVwOiBudW1iZXIsIG1vZGU6IEdhbWVNb2RlID0gJ25vcm1hbDMwJyk6IG51bWJlciB7XG4gIGlmIChtb2RlID09PSAnY2hhbGxlbmdlMTAwJykge1xuICAgIGlmIChzdGVwID49IENIQUxMRU5HRV8xMDBfU1RFUFMpIHJldHVybiA0O1xuICAgIGlmIChzdGVwID49IDc1KSByZXR1cm4gMztcbiAgICBpZiAoc3RlcCA+PSA1MCkgcmV0dXJuIDI7XG4gICAgaWYgKHN0ZXAgPj0gMjUpIHJldHVybiAxO1xuICAgIHJldHVybiAwO1xuICB9XG4gIGlmIChzdGVwID49IFRPVEFMX1NURVBTKSByZXR1cm4gNDtcbiAgaWYgKHN0ZXAgPj0gMjApIHJldHVybiAzO1xuICBpZiAoc3RlcCA+PSAxMikgcmV0dXJuIDI7XG4gIGlmIChzdGVwID49IDYpIHJldHVybiAxO1xuICByZXR1cm4gMDtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTZWN0aW9uTm90aWNlIHtcbiAgaWQ6IHN0cmluZztcbiAgdGV4dDogc3RyaW5nO1xufVxuXG4vKiogU2hvcnQgSmFwYW5lc2Ugc2VjdGlvbiBiYW5uZXIgc2hvd24gd2hlbiBlbnRlcmluZyBrZXkgc2VjdGlvbnMuICovXG5leHBvcnQgZnVuY3Rpb24gZ2V0U2VjdGlvbk5vdGljZUZvclN0ZXAoc3RlcDogbnVtYmVyLCBtb2RlOiBHYW1lTW9kZSA9ICdub3JtYWwzMCcpOiBTZWN0aW9uTm90aWNlIHwgbnVsbCB7XG4gIGlmIChtb2RlID09PSAnbm9ybWFsMzAnKSB7XG4gICAgaWYgKHN0ZXAgPj0gNiAmJiBzdGVwIDw9IDkpIHtcbiAgICAgIHJldHVybiB7IGlkOiAnc2VjXzZfOScsIHRleHQ6ICc2XHUzMDFDOVx1NkJCNVx1RkYxQVx1MzA4Nlx1MzA2M1x1MzA0Rlx1MzA4QVx1NTJENVx1MzA0Rlx1OERCM1x1NTgzNFx1NTMzQVx1OTU5MyBcdTIxOTQnIH07XG4gICAgfVxuICAgIGlmIChzdGVwID49IDE2ICYmIHN0ZXAgPD0gMTkpIHtcbiAgICAgIHJldHVybiB7IGlkOiAnc2VjXzE2XzE5JywgdGV4dDogJzE2XHUzMDFDMTlcdTZCQjVcdUZGMUFcdTkwMDZcdTU0MTFcdTMwNERcdTMwRkJcdTUyMjVcdTU0NjhcdTY3MUZcdTMwNkVcdTVGODBcdTVGQTlcdTUzM0FcdTk1OTMgXHUyMUM0JyB9O1xuICAgIH1cbiAgICBpZiAoc3RlcCA+PSAyNiAmJiBzdGVwIDw9IDI5KSB7XG4gICAgICByZXR1cm4geyBpZDogJ3NlY18yNl8yOScsIHRleHQ6ICcyNlx1MzAxQzI5XHU2QkI1XHVGRjFBXHU2QTJBXHVGRjBCXHU0RTBBXHU0RTBCXHU3OUZCXHU1MkQ1XHUzMDZFXHU2NzAwXHU3RDQyXHU1MzNBXHU5NTkzIFx1MjE5NVx1MjE5NCcgfTtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cblxuICAvLyAxMDAgQ2hhbGxlbmdlIG1pbGVzdG9uZSBub3RpY2VzXG4gIGlmIChzdGVwID09PSAzMCkge1xuICAgIHJldHVybiB7IGlkOiAnYzEwMF8zMCcsIHRleHQ6ICczMFx1OTY4RVx1OTAxQVx1OTA0RVx1RkYwMVx1MzA1NVx1MzA4OVx1MzA2Qlx1OTZGMlx1MzA2RVx1NEUwQVx1MzA3OFx1RkYwMScgfTtcbiAgfVxuICBpZiAoc3RlcCA9PT0gNDUpIHtcbiAgICByZXR1cm4geyBpZDogJ2MxMDBfNDUnLCB0ZXh0OiAnNDVcdTk2OEVcdUZGMUFcdTYyMTBcdTVDNjRcdTU3MEZcdTMwQThcdTMwRUFcdTMwQTJcdTdBODFcdTUxNjVcdUZGMDEnIH07XG4gIH1cbiAgaWYgKHN0ZXAgPT09IDYzKSB7XG4gICAgcmV0dXJuIHsgaWQ6ICdjMTAwXzYzJywgdGV4dDogJzYzXHU5NjhFXHVGRjFBXHU2NjFGXHU3QTdBXHUzMEE4XHUzMEVBXHUzMEEyIFx1MjAxNCBcdTY3MDhcdTMwNkZcdTMwN0VcdTMwNjBcdTUxNDhcdUZGMDEnIH07XG4gIH1cbiAgaWYgKHN0ZXAgPT09IDgxKSB7XG4gICAgcmV0dXJuIHsgaWQ6ICdjMTAwXzgxJywgdGV4dDogJzgxXHU5NjhFXHVGRjFBXHU1Qjg3XHU1Qjk5XHU3QTdBXHU5NTkzIFx1MjAxNCBcdTk3NTJcdTMwNDRcdTU3MzBcdTc0MDNcdTMwNENcdTg5OEJcdTMwNDhcdTMwOEJcdUZGMDEnIH07XG4gIH1cbiAgaWYgKHN0ZXAgPT09IDk1KSB7XG4gICAgcmV0dXJuIHsgaWQ6ICdjMTAwXzk1JywgdGV4dDogJzk1XHU5NjhFXHVGRjFBXHUzMDgyXHUzMDQ2XHUzMDU5XHUzMDUwXHU2NzA4XHU5NzYyXHVGRjAxXHUzMDQyXHUzMDY4NVx1OTY4RVx1RkYwMScgfTtcbiAgfVxuICByZXR1cm4gbnVsbDtcbn1cblxuaW50ZXJmYWNlIFN0ZXBCbHVlcHJpbnQge1xuICB4OiBudW1iZXI7XG4gIGR5OiBudW1iZXI7XG4gIHdpZHRoOiBudW1iZXI7XG4gIG1vdmVBbXBYPzogbnVtYmVyO1xuICBtb3ZlU3BlZWRYPzogbnVtYmVyO1xuICBtb3ZlUGhhc2VYPzogbnVtYmVyO1xuICBtb3ZlQW1wWT86IG51bWJlcjtcbiAgbW92ZVNwZWVkWT86IG51bWJlcjtcbiAgbW92ZVBoYXNlWT86IG51bWJlcjtcbiAgaG9va09mZnNldD86IHsgZHg6IG51bWJlcjsgZHk6IG51bWJlciB9IHwgbnVsbDtcbn1cblxuLyoqXG4gKiBIYW5kLXR1bmVkIDMwLXN0ZXAgd2lkZSB2ZXJ0aWNhbCBjb3Vyc2UgKH4xLjh4IGhvcml6b250YWwgd2lkdGg6IHggaW4gWy0xMi4yLCArMTIuMl0pLlxuICpcbiAqIFBoeXNpY3MgZ3VhcmFudGVlczpcbiAqICAtIEp1bXAgbWF4IGhlaWdodCB+PSAzLjY3IHVuaXRzIChKVU1QX1NQRUVEID0gMTUuOCwgR1JBVklUWSA9IDM0LjApXG4gKiAgLSBOb3JtYWwgaG9yaXpvbnRhbCBqdW1wIHJlYWNoIH49IDUuNyB1bml0cyBhdCBkeSA9IDIuMzVcbiAqICAtIEV2ZXJ5IGNvbnNlY3V0aXZlIHN0ZXAgaGFzIGEgZ3VhcmFudGVlZCBhcHByb2FjaCB3aW5kb3cgcGVyIGN5Y2xlIHdlbGwgd2l0aGluIGp1bXAgcmVhY2hcbiAqL1xuY29uc3QgQkxVRVBSSU5UU18zMDogU3RlcEJsdWVwcmludFtdID0gW1xuICAvLyBTdGVwIDA6IFN0YXJ0aW5nIHJvb2Z0b3AgKFx1NTkxNVx1NzEzQ1x1MzA1MVx1MzA2RVx1NTU0Nlx1NUU5N1x1ODg1NylcbiAgeyB4OiAwLCBkeTogMCwgd2lkdGg6IDcuNCwgaG9va09mZnNldDogbnVsbCB9LFxuXG4gIC8vIC0tLSBQUkFDVElDRSBTRUNUSU9OIChTdGVwcyAxXHUyMDEzNSkgLS0tXG4gIC8vIFN0ZXAgMTogR2VudGxlIHN0ZXAgcmlnaHQgKyBlYXJseSB3aXJlIGhvb2sgc2hvcnRjdXQgdG93YXJkIFN0ZXAgMi8zXG4gIHsgeDogMy42LCBkeTogMi4xNSwgd2lkdGg6IDQuMiwgaG9va09mZnNldDogeyBkeDogMi42LCBkeTogMy4xIH0gfSxcbiAgLy8gU3RlcCAyOiBTd2VlcCBmdXJ0aGVyIHJpZ2h0IHRvIGludHJvZHVjZSB0aGUgd2lkZXIgc3RhZ2VcbiAgeyB4OiA3LjIsIGR5OiAyLjI1LCB3aWR0aDogNC4wLCBob29rT2Zmc2V0OiB7IGR4OiAtMi40LCBkeTogMy4yIH0gfSxcbiAgLy8gU3RlcCAzOiBFYXJseSBnZW50bGUgbW92aW5nIHBsYXRmb3JtIG5lYXIgdGhlIHN0YXJ0IVxuICB7XG4gICAgeDogMy40LFxuICAgIGR5OiAyLjI1LFxuICAgIHdpZHRoOiAzLjgsXG4gICAgbW92ZUFtcFg6IDIuMCxcbiAgICBtb3ZlU3BlZWRYOiAwLjk1LFxuICAgIG1vdmVQaGFzZVg6IDAuMCxcbiAgICBob29rT2Zmc2V0OiB7IGR4OiAtNC4yLCBkeTogMy4yIH0sXG4gIH0sXG4gIC8vIFN0ZXAgNDogVHJhdmVyc2UgYmFjayB0b3dhcmQgdGhlIGxlZnRcbiAgeyB4OiAtMi4yLCBkeTogMi4yNSwgd2lkdGg6IDQuMCwgaG9va09mZnNldDogbnVsbCB9LFxuICAvLyBTdGVwIDU6IENIRUNLUE9JTlQgMSAoZml4ZWQsIGxlZnQgc2lkZSkgKyB3aXJlIHNob3J0Y3V0IHRvd2FyZCBTdGVwIDdcbiAgeyB4OiAtNi40LCBkeTogMi4yNSwgd2lkdGg6IDUuMiwgaG9va09mZnNldDogeyBkeDogNC4yLCBkeTogMy4zIH0gfSxcblxuICAvLyAtLS0gTU9WSU5HIFNFQ1RJT04gMSAoU3RlcHMgNlx1MjAxMzkpOiBBTEwgc2xvd2x5IG1vdmluZyBsZWZ0L3JpZ2h0LCBOTyBmaXhlZCBwbGF0Zm9ybXMgLS0tXG4gIC8vIFN0ZXAgNiAoU2lnbmFsIDEgYmFyISlcbiAge1xuICAgIHg6IC00LjIsXG4gICAgZHk6IDIuMjUsXG4gICAgd2lkdGg6IDMuOCxcbiAgICBtb3ZlQW1wWDogMi4zLFxuICAgIG1vdmVTcGVlZFg6IDAuOSxcbiAgICBtb3ZlUGhhc2VYOiAwLjAsXG4gICAgaG9va09mZnNldDogbnVsbCxcbiAgfSxcbiAgLy8gU3RlcCA3ICsgd2lkZSB3aXJlIHNob3J0Y3V0IHRvd2FyZCBTdGVwIDgvOVxuICB7XG4gICAgeDogLTAuNixcbiAgICBkeTogMi4zLFxuICAgIHdpZHRoOiAzLjgsXG4gICAgbW92ZUFtcFg6IDIuNCxcbiAgICBtb3ZlU3BlZWRYOiAwLjk1LFxuICAgIG1vdmVQaGFzZVg6IDEuMixcbiAgICBob29rT2Zmc2V0OiB7IGR4OiA0LjIsIGR5OiAzLjMgfSxcbiAgfSxcbiAgLy8gU3RlcCA4XG4gIHtcbiAgICB4OiAzLjIsXG4gICAgZHk6IDIuMyxcbiAgICB3aWR0aDogMy44LFxuICAgIG1vdmVBbXBYOiAyLjQsXG4gICAgbW92ZVNwZWVkWDogMC45LFxuICAgIG1vdmVQaGFzZVg6IDIuNCxcbiAgICBob29rT2Zmc2V0OiBudWxsLFxuICB9LFxuICAvLyBTdGVwIDkgKFx1MzBEM1x1MzBFQlx1MzA2RVx1MzBDRFx1MzBBQVx1MzBGM1x1ODg1NylcbiAge1xuICAgIHg6IDYuNCxcbiAgICBkeTogMi4zLFxuICAgIHdpZHRoOiAzLjgsXG4gICAgbW92ZUFtcFg6IDIuMixcbiAgICBtb3ZlU3BlZWRYOiAxLjAsXG4gICAgbW92ZVBoYXNlWDogMy42LFxuICAgIGhvb2tPZmZzZXQ6IHsgZHg6IC0zLjIsIGR5OiAzLjEgfSxcbiAgfSxcblxuICAvLyBTdGVwIDEwOiBDSEVDS1BPSU5UIDIgKGZpeGVkLCByaWdodCBzaWRlKVxuICB7IHg6IDYuOCwgZHk6IDIuMjUsIHdpZHRoOiA1LjIsIGhvb2tPZmZzZXQ6IHsgZHg6IC00LjYsIGR5OiAzLjQgfSB9LFxuXG4gIC8vIC0tLSBXSURFIFRSQVZFUlNFICYgU0hPUlRDVVRTIChTdGVwcyAxMVx1MjAxMzE0LCBcdTMwRDNcdTMwRUJcdTMwNkVcdTMwQ0RcdTMwQUFcdTMwRjNcdTg4NTcpIC0tLVxuICAvLyBTdGVwIDExICsgd2lyZSBzaG9ydGN1dCB0byBsZWFwIGFjcm9zcyBjZW50ZXIgdG93YXJkIFN0ZXAgMTNcbiAgeyB4OiAyLjgsIGR5OiAyLjM1LCB3aWR0aDogMy44LCBob29rT2Zmc2V0OiB7IGR4OiAtNS4yLCBkeTogMy40IH0gfSxcbiAgLy8gU3RlcCAxMiAoU2lnbmFsIDIgYmFycyEpXG4gIHsgeDogLTEuOCwgZHk6IDIuMzUsIHdpZHRoOiAzLjgsIGhvb2tPZmZzZXQ6IG51bGwgfSxcbiAgLy8gU3RlcCAxMyArIHdpcmUgc2hvcnRjdXQgc3dpbmdpbmcgYmFjayByaWdodCB0b3dhcmQgQ1AzXG4gIHsgeDogLTYuNCwgZHk6IDIuMzUsIHdpZHRoOiAzLjgsIGhvb2tPZmZzZXQ6IHsgZHg6IDQuMCwgZHk6IDMuMyB9IH0sXG4gIC8vIFN0ZXAgMTQ6IEZhci1sZWZ0IG5lb24gcm9vZnRvcFxuICB7IHg6IC04LjYsIGR5OiAyLjM1LCB3aWR0aDogMy42LCBob29rT2Zmc2V0OiB7IGR4OiA0LjIsIGR5OiAzLjEgfSB9LFxuXG4gIC8vIFN0ZXAgMTU6IENIRUNLUE9JTlQgMyAoZml4ZWQsIGxlZnQgc2lkZSlcbiAgeyB4OiAtNS40LCBkeTogMi4zLCB3aWR0aDogNS4yLCBob29rT2Zmc2V0OiB7IGR4OiA0LjAsIGR5OiAzLjMgfSB9LFxuXG4gIC8vIC0tLSBNT1ZJTkcgU0VDVElPTiAyIChTdGVwcyAxNlx1MjAxMzE5KTogQUxMIG9wcG9zaXRlIGRpcmVjdGlvbnMgJiBkaWZmZXJlbnQgcGVyaW9kcywgTk8gZml4ZWQgcGxhdGZvcm1zIC0tLVxuICAvLyBTdGVwIDE2OiBtb3ZlcyByaWdodCBmaXJzdCAoKyksIHBlcmlvZCB+NS4yNHNcbiAge1xuICAgIHg6IC0zLjIsXG4gICAgZHk6IDIuMyxcbiAgICB3aWR0aDogMy42LFxuICAgIG1vdmVBbXBYOiAyLjYsXG4gICAgbW92ZVNwZWVkWDogMS4yLFxuICAgIG1vdmVQaGFzZVg6IDAuMCxcbiAgICBob29rT2Zmc2V0OiBudWxsLFxuICB9LFxuICAvLyBTdGVwIDE3IChcdTY2MUZcdTdBN0FcdTMwNkVcdTY0NjlcdTU5MjlcdTY5N0MpOiBtb3ZlcyBsZWZ0IGZpcnN0ICgtKSwgcGVyaW9kIH40LjE5cyArIHdpcmUgc2hvcnRjdXQgcmlnaHRcbiAge1xuICAgIHg6IDAuNCxcbiAgICBkeTogMi4zNSxcbiAgICB3aWR0aDogMy42LFxuICAgIG1vdmVBbXBYOiAyLjgsXG4gICAgbW92ZVNwZWVkWDogMS41LFxuICAgIG1vdmVQaGFzZVg6IE1hdGguUEksXG4gICAgaG9va09mZnNldDogeyBkeDogNC40LCBkeTogMy4zIH0sXG4gIH0sXG4gIC8vIFN0ZXAgMTg6IG1vdmVzIHJpZ2h0IGZpcnN0ICgrKSwgcGVyaW9kIH40Ljc2c1xuICB7XG4gICAgeDogMy44LFxuICAgIGR5OiAyLjM1LFxuICAgIHdpZHRoOiAzLjYsXG4gICAgbW92ZUFtcFg6IDIuNyxcbiAgICBtb3ZlU3BlZWRYOiAxLjMyLFxuICAgIG1vdmVQaGFzZVg6IDAuMzUsXG4gICAgaG9va09mZnNldDogbnVsbCxcbiAgfSxcbiAgLy8gU3RlcCAxOTogbW92ZXMgbGVmdCBmaXJzdCAoLSksIHBlcmlvZCB+My43NHNcbiAge1xuICAgIHg6IDYuNCxcbiAgICBkeTogMi4zNSxcbiAgICB3aWR0aDogMy42LFxuICAgIG1vdmVBbXBYOiAyLjUsXG4gICAgbW92ZVNwZWVkWDogMS42OCxcbiAgICBtb3ZlUGhhc2VYOiBNYXRoLlBJICsgMC40LFxuICAgIGhvb2tPZmZzZXQ6IHsgZHg6IC0zLjQsIGR5OiAzLjEgfSxcbiAgfSxcblxuICAvLyBTdGVwIDIwOiBDSEVDS1BPSU5UIDQgKGZpeGVkLCByaWdodCBzaWRlLCBTaWduYWwgMyBiYXJzISlcbiAgeyB4OiA1LjgsIGR5OiAyLjMsIHdpZHRoOiA1LjIsIGhvb2tPZmZzZXQ6IHsgZHg6IC00LjQsIGR5OiAzLjQgfSB9LFxuXG4gIC8vIC0tLSBXSURFIFNUQVJSWSBUUkFWRVJTRSAmIFNIT1JUQ1VUUyAoU3RlcHMgMjFcdTIwMTMyNCkgLS0tXG4gIC8vIFN0ZXAgMjEgKyB3aXJlIHNob3J0Y3V0IGxlYXBpbmcgZmFyIGxlZnQgdG93YXJkIFN0ZXAgMjNcbiAgeyB4OiAxLjYsIGR5OiAyLjM1LCB3aWR0aDogMy42LCBob29rT2Zmc2V0OiB7IGR4OiAtNS4yLCBkeTogMy40IH0gfSxcbiAgLy8gU3RlcCAyMlxuICB7IHg6IC0zLjAsIGR5OiAyLjM1LCB3aWR0aDogMy42LCBob29rT2Zmc2V0OiBudWxsIH0sXG4gIC8vIFN0ZXAgMjM6IEZhci1sZWZ0IHN0YXJyeSByb29mdG9wICsgd2lyZSBzaG9ydGN1dCByaWdodCB0byBDUDVcbiAgeyB4OiAtNy40LCBkeTogMi4zNSwgd2lkdGg6IDMuNiwgaG9va09mZnNldDogeyBkeDogNC42LCBkeTogMy4zIH0gfSxcbiAgLy8gU3RlcCAyNCAoXHU5NkYyXHU0RTBBXHUzMDZFXHU5NkZCXHU2Q0UyXHU1ODU0KVxuICB7IHg6IC0zLjQsIGR5OiAyLjM1LCB3aWR0aDogMy42LCBob29rT2Zmc2V0OiB7IGR4OiAtMy4yLCBkeTogMy4xIH0gfSxcblxuICAvLyBTdGVwIDI1OiBDSEVDS1BPSU5UIDUgKGZpeGVkLCBsZWZ0IHNpZGUpXG4gIHsgeDogLTUuOCwgZHk6IDIuMywgd2lkdGg6IDUuMiwgaG9va09mZnNldDogeyBkeDogNC40LCBkeTogMy4zIH0gfSxcblxuICAvLyAtLS0gTU9WSU5HIFNFQ1RJT04gMyAoU3RlcHMgMjZcdTIwMTMyOSk6IEFMTCBob3Jpem9udGFsICsgc2hvcnQgdmVydGljYWwgb3NjaWxsYXRpb24sIE5PIGZpeGVkIHBsYXRmb3JtcyAtLS1cbiAgLy8gU3RlcCAyNlxuICB7XG4gICAgeDogLTMuNixcbiAgICBkeTogMi4yNSxcbiAgICB3aWR0aDogMy42LFxuICAgIG1vdmVBbXBYOiAyLjUsXG4gICAgbW92ZVNwZWVkWDogMS4xNSxcbiAgICBtb3ZlUGhhc2VYOiAwLjAsXG4gICAgbW92ZUFtcFk6IDAuNDUsXG4gICAgbW92ZVNwZWVkWTogMS44NSxcbiAgICBtb3ZlUGhhc2VZOiAwLjAsXG4gICAgaG9va09mZnNldDogbnVsbCxcbiAgfSxcbiAgLy8gU3RlcCAyNyArIHdpcmUgc2hvcnRjdXQgYWNyb3NzIGNsb3Vkc1xuICB7XG4gICAgeDogMC42LFxuICAgIGR5OiAyLjI1LFxuICAgIHdpZHRoOiAzLjYsXG4gICAgbW92ZUFtcFg6IDIuNyxcbiAgICBtb3ZlU3BlZWRYOiAxLjM4LFxuICAgIG1vdmVQaGFzZVg6IE1hdGguUEksXG4gICAgbW92ZUFtcFk6IDAuNDgsXG4gICAgbW92ZVNwZWVkWTogMi4xLFxuICAgIG1vdmVQaGFzZVk6IDEuNSxcbiAgICBob29rT2Zmc2V0OiB7IGR4OiA0LjQsIGR5OiAzLjMgfSxcbiAgfSxcbiAgLy8gU3RlcCAyOFxuICB7XG4gICAgeDogNC40LFxuICAgIGR5OiAyLjI1LFxuICAgIHdpZHRoOiAzLjUsXG4gICAgbW92ZUFtcFg6IDIuNixcbiAgICBtb3ZlU3BlZWRYOiAxLjI1LFxuICAgIG1vdmVQaGFzZVg6IDAuNyxcbiAgICBtb3ZlQW1wWTogMC41LFxuICAgIG1vdmVTcGVlZFk6IDEuOTUsXG4gICAgbW92ZVBoYXNlWTogMy4xLFxuICAgIGhvb2tPZmZzZXQ6IG51bGwsXG4gIH0sXG4gIC8vIFN0ZXAgMjk6IEZpbmFsIDJEIG1vdmluZyBzcHJpbmdib2FyZCArIGRyYW1hdGljIHdpcmUgc2hvcnRjdXQgdG8gc3VtbWl0XG4gIHtcbiAgICB4OiAxLjgsXG4gICAgZHk6IDIuMjUsXG4gICAgd2lkdGg6IDMuNixcbiAgICBtb3ZlQW1wWDogMi42LFxuICAgIG1vdmVTcGVlZFg6IDEuNDgsXG4gICAgbW92ZVBoYXNlWDogTWF0aC5QSSArIDAuNSxcbiAgICBtb3ZlQW1wWTogMC40NixcbiAgICBtb3ZlU3BlZWRZOiAyLjIsXG4gICAgbW92ZVBoYXNlWTogMC44LFxuICAgIGhvb2tPZmZzZXQ6IHsgZHg6IC0zLjQsIGR5OiAzLjEgfSxcbiAgfSxcblxuICAvLyBTdGVwIDMwOiBHT0FMIFNVTU1JVCBpbiBub3JtYWwzMCAocGFzcy10aHJvdWdoIG1pbGVzdG9uZSBpbiBjaGFsbGVuZ2UxMDApXG4gIHsgeDogMCwgZHk6IDIuMywgd2lkdGg6IDcuNiwgaG9va09mZnNldDogbnVsbCB9LFxuXTtcblxuLyoqXG4gKiBHZW5lcmF0ZXMgU3RlcHMgMzEuLjEwMCBmb3IgMTAwIENoYWxsZW5nZSBvbiB0b3Agb2YgdGhlIGV4YWN0IFN0ZXBzIDAuLjMwIGZvdW5kYXRpb24uXG4gKiBFdmVyeSBjb25zZWN1dGl2ZSBzdGVwIChrIC0+IGsrMSkgaXMgZ3VhcmFudGVlZCByZWFjaGFibGUgdmlhIG5vcm1hbCBqdW1wIHdpdGhcbiAqIGdlbmVyb3VzIGhvcml6b250YWwgbWFyZ2luLCB3aGlsZSB3aXJlIGhvb2tzIG9mZmVyIHRocmlsbGluZyBkaWFnb25hbCBzaG9ydGN1dHMuXG4gKi9cbmZ1bmN0aW9uIGJ1aWxkQ2hhbGxlbmdlMTAwQmx1ZXByaW50cygpOiBTdGVwQmx1ZXByaW50W10ge1xuICBjb25zdCBicHM6IFN0ZXBCbHVlcHJpbnRbXSA9IEJMVUVQUklOVFNfMzAubWFwKChicCwgaWR4KSA9PiB7XG4gICAgaWYgKGlkeCA9PT0gMzApIHtcbiAgICAgIC8vIFN0ZXAgMzAgaXMgYSBwYXNzLXRocm91Z2ggbWlsZXN0b25lIHBsYXRmb3JtIHdpdGggYSB3aXJlIGhvb2sgdXAgaW50byAzMS8zMlxuICAgICAgcmV0dXJuIHtcbiAgICAgICAgLi4uYnAsXG4gICAgICAgIHdpZHRoOiA2LjIsXG4gICAgICAgIGhvb2tPZmZzZXQ6IHsgZHg6IDMuNiwgZHk6IDMuMjUgfSxcbiAgICAgIH07XG4gICAgfVxuICAgIHJldHVybiB7IC4uLmJwIH07XG4gIH0pO1xuXG4gIC8vIERldGVybWluaXN0aWMsIHJoeXRobWljIHppZ3phZyBhc2NlbnQgYWNyb3NzIHRoZSB3aWRlIHN0YWdlIGZyb20gU3RlcCAzMSB0byBTdGVwIDk5XG4gIGxldCBwcmV2WCA9IDA7XG4gIGxldCBkaXIgPSAxOyAvLyArMSBzd2VlcHMgcmlnaHQsIC0xIHN3ZWVwcyBsZWZ0XG5cbiAgZm9yIChsZXQgc3RlcCA9IDMxOyBzdGVwIDw9IDk5OyBzdGVwKyspIHtcbiAgICAvLyBNaWxlc3RvbmUgYnJlYXRoZXIgcGFkcyBldmVyeSAxMCBmbG9vcnMgKDQwLCA1MCwgNjAsIDcwLCA4MCwgOTApXG4gICAgY29uc3QgaXNNaWxlc3RvbmUgPSBzdGVwICUgMTAgPT09IDA7XG4gICAgY29uc3QgcHJvZ3Jlc3MgPSAoc3RlcCAtIDMwKSAvIDcwOyAvLyAwLi4xIGZyb20gZmxvb3IgMzAgdG8gMTAwXG5cbiAgICAvLyBEZXRlcm1pbmUgaG9yaXpvbnRhbCBzdGVwIG9mZnNldCAoYWx3YXlzIHdlbGwgd2l0aGluIG5vcm1hbCBqdW1wIHJlYWNoIDw9IDQuM3UgY2VudGVyLXRvLWNlbnRlcilcbiAgICBsZXQgc3RlcFNwYW46IG51bWJlcjtcbiAgICBpZiAoc3RlcCA9PT0gOTkpIHtcbiAgICAgIC8vIEZpbmFsIHNwcmluZ2JvYXJkIG5lYXIgY2VudGVyIGZvciBhIGdyYW5kIGxlYXAgb250byB0aGUgTW9vbiBhdCBTdGVwIDEwMCFcbiAgICAgIHN0ZXBTcGFuID0gMDtcbiAgICB9IGVsc2UgaWYgKGlzTWlsZXN0b25lKSB7XG4gICAgICBzdGVwU3BhbiA9IDMuMjtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gVmFyeSBzcGFuIGJldHdlZW4gMy4zIGFuZCA0LjMgdW5pdHMgZm9yIGxpdmVseSB3aWRlLXN0YWdlIG1vdmVtZW50XG4gICAgICBzdGVwU3BhbiA9IDMuNCArICgoc3RlcCAqIDcpICUgNSkgKiAwLjIyO1xuICAgIH1cblxuICAgIGxldCB0YXJnZXRYOiBudW1iZXI7XG4gICAgaWYgKHN0ZXAgPT09IDk5KSB7XG4gICAgICB0YXJnZXRYID0gTWF0aC5tYXgoLTMuMCwgTWF0aC5taW4oMy4wLCBwcmV2WCAqIDAuNDUpKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGFyZ2V0WCA9IHByZXZYICsgZGlyICogc3RlcFNwYW47XG4gICAgICAvLyBCb3VuY2UgY2xlYW5seSBpbnNpZGUgc3RhZ2UgbWFyZ2lucyAobGVhdmluZyByb29tIGZvciBtb3ZpbmcgYW1wbGl0dWRlICsgaGFsZiB3aWR0aClcbiAgICAgIGNvbnN0IHNhZmVMaW1pdCA9IDcuNDtcbiAgICAgIGlmICh0YXJnZXRYID4gc2FmZUxpbWl0KSB7XG4gICAgICAgIGRpciA9IC0xO1xuICAgICAgICB0YXJnZXRYID0gcHJldlggLSBzdGVwU3BhbjtcbiAgICAgIH0gZWxzZSBpZiAodGFyZ2V0WCA8IC1zYWZlTGltaXQpIHtcbiAgICAgICAgZGlyID0gMTtcbiAgICAgICAgdGFyZ2V0WCA9IHByZXZYICsgc3RlcFNwYW47XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gV2lkdGggdGFwZXJzIGdlbnRseSB3aXRoIGFsdGl0dWRlIHdoaWxlIHN0YXlpbmcgZmFpciBhbmQgcmVhZGFibGVcbiAgICBjb25zdCB3aWR0aCA9IGlzTWlsZXN0b25lXG4gICAgICA/IDQuOFxuICAgICAgOiBNYXRoLm1heCgzLjE1LCBOdW1iZXIoKDMuNzUgLSBwcm9ncmVzcyAqIDAuNTUpLnRvRml4ZWQoMikpKTtcblxuICAgIC8vIFZlcnRpY2FsIHNwYWNpbmcgc3RyaWN0bHkgd2l0aGluIGNvbWZvcnRhYmxlIGp1bXAgYXBleCAoMy42N3UgbWF4KVxuICAgIGNvbnN0IGR5ID0gaXNNaWxlc3RvbmUgPyAyLjI1IDogc3RlcCA+PSA4MSA/IDIuMyA6IDIuMjUgKyAoKHN0ZXAgJSAzKSAqIDAuMDQpO1xuXG4gICAgLy8gTW92aW5nIHBsYXRmb3JtIHZhcmlldHkgYnkgem9uZSAmIHBhdHRlcm5cbiAgICBsZXQgbW92ZUFtcFggPSAwO1xuICAgIGxldCBtb3ZlU3BlZWRYID0gMDtcbiAgICBsZXQgbW92ZVBoYXNlWCA9IDA7XG4gICAgbGV0IG1vdmVBbXBZID0gMDtcbiAgICBsZXQgbW92ZVNwZWVkWSA9IDA7XG4gICAgbGV0IG1vdmVQaGFzZVkgPSAwO1xuXG4gICAgaWYgKCFpc01pbGVzdG9uZSkge1xuICAgICAgY29uc3QgbW9kNSA9IHN0ZXAgJSA1O1xuICAgICAgaWYgKHN0ZXAgPD0gNDQpIHtcbiAgICAgICAgLy8gQ2xvdWRzICgzMS00NCk6IGdlbnRsZSBob3Jpem9udGFsIG1vdmVycyBvbiB+NjAlIG9mIHN0ZXBzXG4gICAgICAgIGlmIChtb2Q1ID09PSAxIHx8IG1vZDUgPT09IDIgfHwgbW9kNSA9PT0gNCkge1xuICAgICAgICAgIG1vdmVBbXBYID0gMi4wICsgKHN0ZXAgJSAzKSAqIDAuMjU7XG4gICAgICAgICAgbW92ZVNwZWVkWCA9IDAuOTUgKyAoc3RlcCAlIDQpICogMC4xO1xuICAgICAgICAgIG1vdmVQaGFzZVggPSAoc3RlcCAqIDEuMTUpICUgKE1hdGguUEkgKiAyKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChzdGVwIDw9IDYyKSB7XG4gICAgICAgIC8vIFN0cmF0b3NwaGVyZSAoNDUtNjIpOiBvcHBvc2luZy1waGFzZSBob3Jpem9udGFsIG1vdmVycyArIG9jY2FzaW9uYWwgdmVydGljYWwgZHJpZnRcbiAgICAgICAgaWYgKG1vZDUgIT09IDApIHtcbiAgICAgICAgICBtb3ZlQW1wWCA9IDIuMiArIChzdGVwICUgMykgKiAwLjI4O1xuICAgICAgICAgIG1vdmVTcGVlZFggPSAxLjEyICsgKHN0ZXAgJSA0KSAqIDAuMTI7XG4gICAgICAgICAgbW92ZVBoYXNlWCA9IHN0ZXAgJSAyID09PSAwID8gMC4zIDogTWF0aC5QSSArIDAuMztcbiAgICAgICAgfVxuICAgICAgICBpZiAobW9kNSA9PT0gMykge1xuICAgICAgICAgIG1vdmVBbXBZID0gMC4zNDtcbiAgICAgICAgICBtb3ZlU3BlZWRZID0gMS42NTtcbiAgICAgICAgICBtb3ZlUGhhc2VZID0gKHN0ZXAgKiAwLjkpICUgKE1hdGguUEkgKiAyKTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChzdGVwIDw9IDgwKSB7XG4gICAgICAgIC8vIERlZXAgU3RhcnJ5ICg2My04MCk6IGxpdmVseSBob3Jpem9udGFsICsgdmVydGljYWwgY29tYm9zXG4gICAgICAgIGlmIChtb2Q1ICE9PSAwKSB7XG4gICAgICAgICAgbW92ZUFtcFggPSAyLjMgKyAoc3RlcCAlIDMpICogMC4yODtcbiAgICAgICAgICBtb3ZlU3BlZWRYID0gMS4yMiArIChzdGVwICUgNCkgKiAwLjE0O1xuICAgICAgICAgIG1vdmVQaGFzZVggPSBzdGVwICUgMiA9PT0gMCA/IDAuMCA6IE1hdGguUEk7XG4gICAgICAgIH1cbiAgICAgICAgaWYgKG1vZDUgPT09IDIgfHwgbW9kNSA9PT0gNCkge1xuICAgICAgICAgIG1vdmVBbXBZID0gMC4zODtcbiAgICAgICAgICBtb3ZlU3BlZWRZID0gMS44NSArIChzdGVwICUgMikgKiAwLjI7XG4gICAgICAgICAgbW92ZVBoYXNlWSA9IChzdGVwICogMS4zKSAlIChNYXRoLlBJICogMik7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIFNwYWNlICg4MS05OSk6IGR5bmFtaWMgY29zbWljIHBsYXRmb3JtcyB3aXRoIGNsZWFyIHJoeXRobVxuICAgICAgICBtb3ZlQW1wWCA9IHN0ZXAgPT09IDk5ID8gMS44IDogMi4zICsgKHN0ZXAgJSAzKSAqIDAuMztcbiAgICAgICAgbW92ZVNwZWVkWCA9IDEuMjUgKyAoc3RlcCAlIDQpICogMC4xNDtcbiAgICAgICAgbW92ZVBoYXNlWCA9IHN0ZXAgJSAyID09PSAwID8gMC40IDogTWF0aC5QSSArIDAuNDtcbiAgICAgICAgaWYgKHN0ZXAgIT09IDk5ICYmIChtb2Q1ID09PSAxIHx8IG1vZDUgPT09IDMgfHwgbW9kNSA9PT0gNCkpIHtcbiAgICAgICAgICBtb3ZlQW1wWSA9IDAuNDtcbiAgICAgICAgICBtb3ZlU3BlZWRZID0gMS45ICsgKHN0ZXAgJSAzKSAqIDAuMTU7XG4gICAgICAgICAgbW92ZVBoYXNlWSA9IChzdGVwICogMS4xKSAlIChNYXRoLlBJICogMik7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBDbGFtcCBiYXNlWCBzbyBmdWxsIGhvcml6b250YWwgZXhjdXJzaW9uIG5ldmVyIGNsaXBzIHRoZSBzdGFnZSB3YWxsc1xuICAgIGNvbnN0IG1heEJhc2VYID0gU1RBR0VfSEFMRl9XSURUSCAtIHdpZHRoICogMC41IC0gbW92ZUFtcFggLSAwLjU7XG4gICAgdGFyZ2V0WCA9IE1hdGgubWF4KC1tYXhCYXNlWCwgTWF0aC5taW4obWF4QmFzZVgsIHRhcmdldFgpKTtcblxuICAgIC8vIFBsYWNlIHdpcmUtaG9vayBzaG9ydGN1dHMgcm91Z2hseSBldmVyeSAyXHUyMDEzMyBzdGVwcyAoYWltZWQgZGlhZ29uYWxseSB1cHdhcmQgYWxvbmcgdHJhdmVsIGRpcmVjdGlvbilcbiAgICBsZXQgaG9va09mZnNldDogeyBkeDogbnVtYmVyOyBkeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgICBpZiAoc3RlcCA9PT0gOTgpIHtcbiAgICAgIC8vIERyYW1hdGljIGZpbmFsIHdpcmUgaG9vayB0b3dhcmQgdGhlIE1vb24hXG4gICAgICBob29rT2Zmc2V0ID0geyBkeDogLXRhcmdldFggKiAwLjU1LCBkeTogMy4yNSB9O1xuICAgIH0gZWxzZSBpZiAoc3RlcCA8IDk4ICYmIChpc01pbGVzdG9uZSB8fCBzdGVwICUgMyA9PT0gMSkpIHtcbiAgICAgIGNvbnN0IGhvb2tEeCA9IGRpciAqICgzLjYgKyAoc3RlcCAlIDIpICogMC42KTtcbiAgICAgIGhvb2tPZmZzZXQgPSB7IGR4OiBob29rRHgsIGR5OiAzLjI1IH07XG4gICAgfVxuXG4gICAgYnBzLnB1c2goe1xuICAgICAgeDogTnVtYmVyKHRhcmdldFgudG9GaXhlZCgyKSksXG4gICAgICBkeTogTnVtYmVyKGR5LnRvRml4ZWQoMikpLFxuICAgICAgd2lkdGgsXG4gICAgICBtb3ZlQW1wWDogbW92ZUFtcFggPiAwID8gTnVtYmVyKG1vdmVBbXBYLnRvRml4ZWQoMikpIDogdW5kZWZpbmVkLFxuICAgICAgbW92ZVNwZWVkWDogbW92ZVNwZWVkWCA+IDAgPyBOdW1iZXIobW92ZVNwZWVkWC50b0ZpeGVkKDIpKSA6IHVuZGVmaW5lZCxcbiAgICAgIG1vdmVQaGFzZVg6IG1vdmVBbXBYID4gMCA/IE51bWJlcihtb3ZlUGhhc2VYLnRvRml4ZWQoMikpIDogdW5kZWZpbmVkLFxuICAgICAgbW92ZUFtcFk6IG1vdmVBbXBZID4gMCA/IE51bWJlcihtb3ZlQW1wWS50b0ZpeGVkKDIpKSA6IHVuZGVmaW5lZCxcbiAgICAgIG1vdmVTcGVlZFk6IG1vdmVTcGVlZFkgPiAwID8gTnVtYmVyKG1vdmVTcGVlZFkudG9GaXhlZCgyKSkgOiB1bmRlZmluZWQsXG4gICAgICBtb3ZlUGhhc2VZOiBtb3ZlQW1wWSA+IDAgPyBOdW1iZXIobW92ZVBoYXNlWS50b0ZpeGVkKDIpKSA6IHVuZGVmaW5lZCxcbiAgICAgIGhvb2tPZmZzZXQsXG4gICAgfSk7XG5cbiAgICBwcmV2WCA9IHRhcmdldFg7XG4gIH1cblxuICAvLyBTdGVwIDEwMDogVEhFIE1PT04gU1VSRkFDRSAoMTAwXHU5NjhFIFx1NjcwOFx1OTc2Mlx1MzBCNFx1MzBGQ1x1MzBFQiEpXG4gIGJwcy5wdXNoKHtcbiAgICB4OiAwLFxuICAgIGR5OiAyLjI1LFxuICAgIHdpZHRoOiAxNy42LFxuICAgIGhvb2tPZmZzZXQ6IG51bGwsXG4gIH0pO1xuXG4gIHJldHVybiBicHM7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBidWlsZENvdXJzZShtb2RlOiBHYW1lTW9kZSA9ICdub3JtYWwzMCcpOiB7XG4gIHBsYXRmb3JtczogUGxhdGZvcm1EYXRhW107XG4gIGhvb2tzOiBIb29rRGF0YVtdO1xufSB7XG4gIGNvbnN0IGJsdWVwcmludHMgPSBtb2RlID09PSAnY2hhbGxlbmdlMTAwJyA/IGJ1aWxkQ2hhbGxlbmdlMTAwQmx1ZXByaW50cygpIDogQkxVRVBSSU5UU18zMDtcbiAgY29uc3QgZ29hbFN0ZXAgPSBnZXRUb3RhbFN0ZXBzRm9yTW9kZShtb2RlKTtcblxuICBjb25zdCBwbGF0Zm9ybXM6IFBsYXRmb3JtRGF0YVtdID0gW107XG4gIGNvbnN0IGhvb2tzOiBIb29rRGF0YVtdID0gW107XG5cbiAgbGV0IGN1cnJlbnRZID0gMDtcbiAgbGV0IGhvb2tJZCA9IDE7XG5cbiAgZm9yIChsZXQgc3RlcCA9IDA7IHN0ZXAgPCBibHVlcHJpbnRzLmxlbmd0aDsgc3RlcCsrKSB7XG4gICAgY29uc3QgYnAgPSBibHVlcHJpbnRzW3N0ZXBdO1xuICAgIGN1cnJlbnRZICs9IGJwLmR5O1xuICAgIGNvbnN0IHpvbmUgPSBnZXRab25lRm9yU3RlcChzdGVwLCBtb2RlKTtcbiAgICBjb25zdCBpc0NoZWNrcG9pbnQgPSBtb2RlID09PSAnbm9ybWFsMzAnICYmIENIRUNLUE9JTlRfU1RFUFMuaW5jbHVkZXMoc3RlcCk7XG4gICAgY29uc3QgaXNHb2FsID0gc3RlcCA9PT0gZ29hbFN0ZXA7XG4gICAgY29uc3QgaXNNb29uR29hbCA9IG1vZGUgPT09ICdjaGFsbGVuZ2UxMDAnICYmIGlzR29hbDtcblxuICAgIGNvbnN0IG1vdmVBbXBYID0gYnAubW92ZUFtcFggPz8gMDtcbiAgICBjb25zdCBtb3ZlU3BlZWRYID0gYnAubW92ZVNwZWVkWCA/PyAwO1xuICAgIGNvbnN0IG1vdmVQaGFzZVggPSBicC5tb3ZlUGhhc2VYID8/IDA7XG4gICAgY29uc3QgbW92ZUFtcFkgPSBicC5tb3ZlQW1wWSA/PyAwO1xuICAgIGNvbnN0IG1vdmVTcGVlZFkgPSBicC5tb3ZlU3BlZWRZID8/IDA7XG4gICAgY29uc3QgbW92ZVBoYXNlWSA9IGJwLm1vdmVQaGFzZVkgPz8gMDtcblxuICAgIGNvbnN0IGluaXRYID0gbW92ZUFtcFggPiAwID8gYnAueCArIE1hdGguc2luKG1vdmVQaGFzZVgpICogbW92ZUFtcFggOiBicC54O1xuICAgIGNvbnN0IGluaXRZID0gbW92ZUFtcFkgPiAwID8gY3VycmVudFkgKyBNYXRoLnNpbihtb3ZlUGhhc2VZKSAqIG1vdmVBbXBZIDogY3VycmVudFk7XG5cbiAgICBwbGF0Zm9ybXMucHVzaCh7XG4gICAgICBzdGVwLFxuICAgICAgeDogaW5pdFgsXG4gICAgICBiYXNlWDogYnAueCxcbiAgICAgIHByZXZYOiBpbml0WCxcbiAgICAgIHk6IGluaXRZLFxuICAgICAgYmFzZVk6IGN1cnJlbnRZLFxuICAgICAgcHJldlk6IGluaXRZLFxuICAgICAgZGVsdGFYOiAwLFxuICAgICAgZGVsdGFZOiAwLFxuICAgICAgd2lkdGg6IGJwLndpZHRoLFxuICAgICAgaGVpZ2h0OiBpc01vb25Hb2FsID8gMS4wNSA6IHN0ZXAgPT09IDAgfHwgaXNHb2FsID8gMS4xIDogMC44MixcbiAgICAgIGRlcHRoOiBpc01vb25Hb2FsID8gMy4wIDogc3RlcCA9PT0gMCB8fCBpc0dvYWwgPyAzLjggOiAyLjksXG4gICAgICB6b25lLFxuICAgICAgaXNDaGVja3BvaW50LFxuICAgICAgaXNHb2FsLFxuICAgICAgaXNNb29uR29hbCxcbiAgICAgIG1vdmVBbXBYLFxuICAgICAgbW92ZVNwZWVkWCxcbiAgICAgIG1vdmVQaGFzZVgsXG4gICAgICBtb3ZlQW1wWSxcbiAgICAgIG1vdmVTcGVlZFksXG4gICAgICBtb3ZlUGhhc2VZLFxuICAgICAgdng6IDAsXG4gICAgICB2eTogMCxcbiAgICB9KTtcblxuICAgIGlmIChicC5ob29rT2Zmc2V0KSB7XG4gICAgICBjb25zdCBoeCA9IE1hdGgubWF4KFxuICAgICAgICAtU1RBR0VfSEFMRl9XSURUSCArIDEuMixcbiAgICAgICAgTWF0aC5taW4oU1RBR0VfSEFMRl9XSURUSCAtIDEuMiwgYnAueCArIGJwLmhvb2tPZmZzZXQuZHgpLFxuICAgICAgKTtcbiAgICAgIGhvb2tzLnB1c2goe1xuICAgICAgICBpZDogaG9va0lkKyssXG4gICAgICAgIHN0ZXAsXG4gICAgICAgIHg6IGh4LFxuICAgICAgICB5OiBjdXJyZW50WSArIGJwLmhvb2tPZmZzZXQuZHksXG4gICAgICAgIHpvbmUsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICByZXR1cm4geyBwbGF0Zm9ybXMsIGhvb2tzIH07XG59XG4iLCAiZXhwb3J0IGludGVyZmFjZSBJbnB1dFNuYXBzaG90IHtcbiAgbW92ZVg6IG51bWJlcjtcbiAgbW92ZURpcjogLTEgfCAwIHwgMTtcbiAganVtcEhlbGQ6IGJvb2xlYW47XG4gIGp1bXBQcmVzc2VkOiBib29sZWFuO1xuICB3aXJlUHJlc3NlZDogYm9vbGVhbjtcbn1cblxuY29uc3QgU1RJQ0tfREVBRFpPTkUgPSAwLjEyO1xuXG5leHBvcnQgY2xhc3MgSW5wdXRNYW5hZ2VyIHtcbiAgcHJpdmF0ZSBrZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIHByaXZhdGUgc3RpY2tQb2ludGVySWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHN0aWNrWCA9IDA7XG5cbiAgcHJpdmF0ZSB0b3VjaEp1bXBJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcbiAgcHJpdmF0ZSB0b3VjaFdpcmVJZHMgPSBuZXcgU2V0PG51bWJlcj4oKTtcblxuICBwcml2YXRlIGp1bXBRdWV1ZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSB3aXJlUXVldWVkID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZEp1bXAgPSBmYWxzZTtcbiAgcHJpdmF0ZSBwcmV2R2FtZXBhZFdpcmUgPSBmYWxzZTtcblxuICBwcml2YXRlIHN5bnRoZXRpYzoge1xuICAgIGxlZnQ6IGJvb2xlYW47XG4gICAgcmlnaHQ6IGJvb2xlYW47XG4gICAgbW92ZVg/OiBudW1iZXI7XG4gICAganVtcDogYm9vbGVhbjtcbiAgICB3aXJlOiBib29sZWFuO1xuICB9ID0ge1xuICAgIGxlZnQ6IGZhbHNlLFxuICAgIHJpZ2h0OiBmYWxzZSxcbiAgICBtb3ZlWDogdW5kZWZpbmVkLFxuICAgIGp1bXA6IGZhbHNlLFxuICAgIHdpcmU6IGZhbHNlLFxuICB9O1xuICBwcml2YXRlIHByZXZTeW50aGV0aWNKdW1wID0gZmFsc2U7XG4gIHByaXZhdGUgcHJldlN5bnRoZXRpY1dpcmUgPSBmYWxzZTtcblxuICBwcml2YXRlIHN0aWNrRWw6IEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgcHJpdmF0ZSBrbm9iRWw6IEhUTUxFbGVtZW50IHwgbnVsbDtcbiAgcHJpdmF0ZSBidG5KdW1wOiBIVE1MRWxlbWVudCB8IG51bGw7XG4gIHByaXZhdGUgYnRuV2lyZTogSFRNTEVsZW1lbnQgfCBudWxsO1xuXG4gIHByaXZhdGUgb25GaXJzdEdlc3R1cmVDYWxsYmFjaz86ICgpID0+IHZvaWQ7XG4gIHByaXZhdGUgdG91Y2hFbmFibGVkID0gdHJ1ZTtcblxuICBjb25zdHJ1Y3RvcihvbkZpcnN0R2VzdHVyZT86ICgpID0+IHZvaWQpIHtcbiAgICB0aGlzLm9uRmlyc3RHZXN0dXJlQ2FsbGJhY2sgPSBvbkZpcnN0R2VzdHVyZTtcbiAgICB0aGlzLnN0aWNrRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYW5hbG9nLXN0aWNrJyk7XG4gICAgdGhpcy5rbm9iRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYW5hbG9nLWtub2InKTtcbiAgICB0aGlzLmJ0bkp1bXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWp1bXAnKTtcbiAgICB0aGlzLmJ0bldpcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXdpcmUnKTtcblxuICAgIHRoaXMuYmluZEtleWJvYXJkKCk7XG4gICAgdGhpcy5iaW5kQW5hbG9nU3RpY2soKTtcbiAgICB0aGlzLmJpbmRUb3VjaEJ1dHRvbnMoKTtcbiAgICB0aGlzLmJpbmRGb2N1c1Jlc2V0KCk7XG4gIH1cblxuICBwcml2YXRlIG5vdGlmeUdlc3R1cmUoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMub25GaXJzdEdlc3R1cmVDYWxsYmFjaykge1xuICAgICAgdGhpcy5vbkZpcnN0R2VzdHVyZUNhbGxiYWNrKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiaW5kS2V5Ym9hcmQoKTogdm9pZCB7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCAoZSkgPT4ge1xuICAgICAgaWYgKFsnQXJyb3dMZWZ0JywgJ0Fycm93UmlnaHQnLCAnQXJyb3dVcCcsICdBcnJvd0Rvd24nLCAnU3BhY2UnXS5pbmNsdWRlcyhlLmNvZGUpKSB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgIH1cbiAgICAgIHRoaXMubm90aWZ5R2VzdHVyZSgpO1xuICAgICAgY29uc3Qgd2FzRG93biA9IHRoaXMua2V5cy5oYXMoZS5jb2RlKTtcbiAgICAgIHRoaXMua2V5cy5hZGQoZS5jb2RlKTtcblxuICAgICAgaWYgKCF3YXNEb3duKSB7XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdTcGFjZScgfHwgZS5jb2RlID09PSAnQXJyb3dVcCcgfHwgZS5jb2RlID09PSAnS2V5VycpIHtcbiAgICAgICAgICB0aGlzLmp1bXBRdWV1ZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICAgIGlmIChlLmNvZGUgPT09ICdLZXlYJyB8fCBlLmNvZGUgPT09ICdTaGlmdExlZnQnIHx8IGUuY29kZSA9PT0gJ1NoaWZ0UmlnaHQnKSB7XG4gICAgICAgICAgdGhpcy53aXJlUXVldWVkID0gdHJ1ZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgKGUpID0+IHtcbiAgICAgIHRoaXMua2V5cy5kZWxldGUoZS5jb2RlKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEZvY3VzUmVzZXQoKTogdm9pZCB7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2JsdXInLCAoKSA9PiB7XG4gICAgICB0aGlzLmNsZWFyQWxsKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCd2aXNpYmlsaXR5Y2hhbmdlJywgKCkgPT4ge1xuICAgICAgaWYgKGRvY3VtZW50LmhpZGRlbikge1xuICAgICAgICB0aGlzLmNsZWFyQWxsKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVN0aWNrRnJvbUNsaWVudFgoY2xpZW50WDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnN0aWNrRWwpIHJldHVybjtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5zdGlja0VsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGlmIChyZWN0LndpZHRoIDw9IDApIHJldHVybjtcblxuICAgIGNvbnN0IGNlbnRlclggPSByZWN0LmxlZnQgKyByZWN0LndpZHRoICogMC41O1xuICAgIGNvbnN0IGtub2JXaWR0aCA9IHRoaXMua25vYkVsID8gdGhpcy5rbm9iRWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkud2lkdGggOiByZWN0LndpZHRoICogMC40MjtcbiAgICBjb25zdCBtYXhSYWRpdXMgPSBNYXRoLm1heCgxLCAocmVjdC53aWR0aCAtIGtub2JXaWR0aCkgKiAwLjUpO1xuXG4gICAgY29uc3QgZHggPSBjbGllbnRYIC0gY2VudGVyWDtcbiAgICBjb25zdCBjbGFtcGVkRHggPSBNYXRoLm1heCgtbWF4UmFkaXVzLCBNYXRoLm1pbihtYXhSYWRpdXMsIGR4KSk7XG4gICAgY29uc3QgcmF3Tm9ybSA9IGNsYW1wZWREeCAvIG1heFJhZGl1cztcbiAgICBjb25zdCBhYnNOb3JtID0gTWF0aC5hYnMocmF3Tm9ybSk7XG5cbiAgICBpZiAoYWJzTm9ybSA8PSBTVElDS19ERUFEWk9ORSkge1xuICAgICAgdGhpcy5zdGlja1ggPSAwO1xuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCByZW1hcHBlZCA9IE1hdGgubWluKDEsIChhYnNOb3JtIC0gU1RJQ0tfREVBRFpPTkUpIC8gKDEgLSBTVElDS19ERUFEWk9ORSkpO1xuICAgICAgdGhpcy5zdGlja1ggPSBNYXRoLnNpZ24ocmF3Tm9ybSkgKiByZW1hcHBlZDtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5rbm9iRWwpIHtcbiAgICAgIHRoaXMua25vYkVsLnN0eWxlLnRyYW5zZm9ybSA9IGB0cmFuc2xhdGUzZCgke2NsYW1wZWREeC50b0ZpeGVkKDEpfXB4LCAwcHgsIDBweClgO1xuICAgIH1cbiAgICB0aGlzLnN0aWNrRWwuc2V0QXR0cmlidXRlKCdhcmlhLXZhbHVlbm93JywgU3RyaW5nKE1hdGgucm91bmQodGhpcy5zdGlja1ggKiAxMDApKSk7XG4gIH1cblxuICBwcml2YXRlIHJlc2V0U3RpY2soKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc3RpY2tQb2ludGVySWQgIT09IG51bGwgJiYgdGhpcy5zdGlja0VsKSB7XG4gICAgICB0cnkge1xuICAgICAgICBpZiAodGhpcy5zdGlja0VsLmhhc1BvaW50ZXJDYXB0dXJlKHRoaXMuc3RpY2tQb2ludGVySWQpKSB7XG4gICAgICAgICAgdGhpcy5zdGlja0VsLnJlbGVhc2VQb2ludGVyQ2FwdHVyZSh0aGlzLnN0aWNrUG9pbnRlcklkKTtcbiAgICAgICAgfVxuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIElnbm9yZSBpZiBwb2ludGVyIGNhcHR1cmUgaXMgYWxyZWFkeSByZWxlYXNlZCBvciB1bnN1cHBvcnRlZFxuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLnN0aWNrUG9pbnRlcklkID0gbnVsbDtcbiAgICB0aGlzLnN0aWNrWCA9IDA7XG4gICAgdGhpcy5zdGlja0VsPy5jbGFzc0xpc3QucmVtb3ZlKCdkcmFnZ2luZycpO1xuICAgIHRoaXMuc3RpY2tFbD8uc2V0QXR0cmlidXRlKCdhcmlhLXZhbHVlbm93JywgJzAnKTtcbiAgICBpZiAodGhpcy5rbm9iRWwpIHtcbiAgICAgIHRoaXMua25vYkVsLnN0eWxlLnRyYW5zZm9ybSA9ICd0cmFuc2xhdGUzZCgwcHgsIDBweCwgMHB4KSc7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBiaW5kQW5hbG9nU3RpY2soKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLnN0aWNrRWw7XG4gICAgaWYgKCFlbCkgcmV0dXJuO1xuXG4gICAgY29uc3QgaGFuZGxlRG93biA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICghdGhpcy50b3VjaEVuYWJsZWQpIHJldHVybjtcbiAgICAgIGlmIChlLnBvaW50ZXJUeXBlID09PSAnbW91c2UnICYmIGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBpZiAodGhpcy5zdGlja1BvaW50ZXJJZCAhPT0gbnVsbCkgcmV0dXJuO1xuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5ub3RpZnlHZXN0dXJlKCk7XG5cbiAgICAgIHRoaXMuc3RpY2tQb2ludGVySWQgPSBlLnBvaW50ZXJJZDtcbiAgICAgIGVsLmNsYXNzTGlzdC5hZGQoJ2RyYWdnaW5nJyk7XG4gICAgICB0cnkge1xuICAgICAgICBlbC5zZXRQb2ludGVyQ2FwdHVyZShlLnBvaW50ZXJJZCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgLy8gV2luZG93LWxldmVsIGxpc3RlbmVycyBzdGlsbCB0cmFjayBwb2ludGVybW92ZS91cC9jYW5jZWwgYnkgcG9pbnRlcklkXG4gICAgICB9XG4gICAgICB0aGlzLnVwZGF0ZVN0aWNrRnJvbUNsaWVudFgoZS5jbGllbnRYKTtcbiAgICB9O1xuXG4gICAgY29uc3QgaGFuZGxlTW92ZSA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICh0aGlzLnN0aWNrUG9pbnRlcklkID09PSBudWxsIHx8IGUucG9pbnRlcklkICE9PSB0aGlzLnN0aWNrUG9pbnRlcklkKSByZXR1cm47XG4gICAgICB0aGlzLnVwZGF0ZVN0aWNrRnJvbUNsaWVudFgoZS5jbGllbnRYKTtcbiAgICB9O1xuXG4gICAgY29uc3QgaGFuZGxlVXBPckNhbmNlbCA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICh0aGlzLnN0aWNrUG9pbnRlcklkID09PSBudWxsIHx8IGUucG9pbnRlcklkICE9PSB0aGlzLnN0aWNrUG9pbnRlcklkKSByZXR1cm47XG4gICAgICB0aGlzLnJlc2V0U3RpY2soKTtcbiAgICB9O1xuXG4gICAgZWwuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBoYW5kbGVEb3duKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCBoYW5kbGVNb3ZlKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgaGFuZGxlVXBPckNhbmNlbCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCBoYW5kbGVVcE9yQ2FuY2VsKTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFRvdWNoQnV0dG9uKFxuICAgIGVsOiBIVE1MRWxlbWVudCB8IG51bGwsXG4gICAgYWN0aXZlU2V0OiBTZXQ8bnVtYmVyPixcbiAgICBvblByZXNzPzogKCkgPT4gdm9pZCxcbiAgKTogdm9pZCB7XG4gICAgaWYgKCFlbCkgcmV0dXJuO1xuXG4gICAgY29uc3QgaGFuZGxlRG93biA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICghdGhpcy50b3VjaEVuYWJsZWQpIHJldHVybjtcbiAgICAgIGlmIChlLnBvaW50ZXJUeXBlID09PSAnbW91c2UnICYmIGUuYnV0dG9uICE9PSAwKSByZXR1cm47XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLm5vdGlmeUdlc3R1cmUoKTtcbiAgICAgIHRyeSB7XG4gICAgICAgIGVsLnNldFBvaW50ZXJDYXB0dXJlKGUucG9pbnRlcklkKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICAvLyBJZ25vcmUgaWYgc3ludGhldGljIGV2ZW50IGxhY2tzIGFjdGl2ZSBwb2ludGVyXG4gICAgICB9XG4gICAgICBjb25zdCB3YXNFbXB0eSA9IGFjdGl2ZVNldC5zaXplID09PSAwO1xuICAgICAgYWN0aXZlU2V0LmFkZChlLnBvaW50ZXJJZCk7XG4gICAgICBlbC5jbGFzc0xpc3QuYWRkKCdwcmVzc2VkJyk7XG4gICAgICBpZiAod2FzRW1wdHkgJiYgb25QcmVzcykge1xuICAgICAgICBvblByZXNzKCk7XG4gICAgICB9XG4gICAgfTtcblxuICAgIGNvbnN0IGhhbmRsZVVwID0gKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgaWYgKCFhY3RpdmVTZXQuaGFzKGUucG9pbnRlcklkKSkgcmV0dXJuO1xuICAgICAgYWN0aXZlU2V0LmRlbGV0ZShlLnBvaW50ZXJJZCk7XG4gICAgICBpZiAoYWN0aXZlU2V0LnNpemUgPT09IDApIHtcbiAgICAgICAgZWwuY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgfVxuICAgIH07XG5cbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIGhhbmRsZURvd24pO1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIGhhbmRsZVVwKTtcbiAgICBlbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgaGFuZGxlVXApO1xuICAgIGVsLmFkZEV2ZW50TGlzdGVuZXIoJ2xvc3Rwb2ludGVyY2FwdHVyZScsIGhhbmRsZVVwKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgaGFuZGxlVXApO1xuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgaGFuZGxlVXApO1xuICB9XG5cbiAgcHJpdmF0ZSBiaW5kVG91Y2hCdXR0b25zKCk6IHZvaWQge1xuICAgIHRoaXMuYmluZFRvdWNoQnV0dG9uKHRoaXMuYnRuSnVtcCwgdGhpcy50b3VjaEp1bXBJZHMsICgpID0+IHtcbiAgICAgIHRoaXMuanVtcFF1ZXVlZCA9IHRydWU7XG4gICAgfSk7XG4gICAgdGhpcy5iaW5kVG91Y2hCdXR0b24odGhpcy5idG5XaXJlLCB0aGlzLnRvdWNoV2lyZUlkcywgKCkgPT4ge1xuICAgICAgdGhpcy53aXJlUXVldWVkID0gdHJ1ZTtcbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKFxuICAgICAgJ3RvdWNoc3RhcnQnLFxuICAgICAgKCkgPT4ge1xuICAgICAgICB0aGlzLm5vdGlmeUdlc3R1cmUoKTtcbiAgICAgIH0sXG4gICAgICB7IHBhc3NpdmU6IHRydWUgfSxcbiAgICApO1xuICB9XG5cbiAgc2V0VG91Y2hFbmFibGVkKGVuYWJsZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICB0aGlzLnRvdWNoRW5hYmxlZCA9IGVuYWJsZWQ7XG4gICAgaWYgKCFlbmFibGVkKSB7XG4gICAgICB0aGlzLnJlc2V0U3RpY2soKTtcbiAgICAgIHRoaXMudG91Y2hKdW1wSWRzLmNsZWFyKCk7XG4gICAgICB0aGlzLnRvdWNoV2lyZUlkcy5jbGVhcigpO1xuICAgICAgdGhpcy5qdW1wUXVldWVkID0gZmFsc2U7XG4gICAgICB0aGlzLndpcmVRdWV1ZWQgPSBmYWxzZTtcbiAgICAgIHRoaXMuYnRuSnVtcD8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgdGhpcy5idG5XaXJlPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgfVxuICB9XG5cbiAgc2V0U3ludGhldGljSW5wdXQob3B0czoge1xuICAgIGxlZnQ/OiBib29sZWFuO1xuICAgIHJpZ2h0PzogYm9vbGVhbjtcbiAgICBtb3ZlWD86IG51bWJlcjtcbiAgICBqdW1wPzogYm9vbGVhbjtcbiAgICB3aXJlPzogYm9vbGVhbjtcbiAgfSk6IHZvaWQge1xuICAgIGlmIChvcHRzLmxlZnQgIT09IHVuZGVmaW5lZCkgdGhpcy5zeW50aGV0aWMubGVmdCA9IG9wdHMubGVmdDtcbiAgICBpZiAob3B0cy5yaWdodCAhPT0gdW5kZWZpbmVkKSB0aGlzLnN5bnRoZXRpYy5yaWdodCA9IG9wdHMucmlnaHQ7XG4gICAgaWYgKG9wdHMubW92ZVggIT09IHVuZGVmaW5lZCkgdGhpcy5zeW50aGV0aWMubW92ZVggPSBvcHRzLm1vdmVYO1xuICAgIGlmIChvcHRzLmp1bXAgIT09IHVuZGVmaW5lZCkgdGhpcy5zeW50aGV0aWMuanVtcCA9IG9wdHMuanVtcDtcbiAgICBpZiAob3B0cy53aXJlICE9PSB1bmRlZmluZWQpIHRoaXMuc3ludGhldGljLndpcmUgPSBvcHRzLndpcmU7XG4gIH1cblxuICBjbGVhckFsbCgpOiB2b2lkIHtcbiAgICB0aGlzLmtleXMuY2xlYXIoKTtcbiAgICB0aGlzLnJlc2V0U3RpY2soKTtcbiAgICB0aGlzLnRvdWNoSnVtcElkcy5jbGVhcigpO1xuICAgIHRoaXMudG91Y2hXaXJlSWRzLmNsZWFyKCk7XG4gICAgdGhpcy5qdW1wUXVldWVkID0gZmFsc2U7XG4gICAgdGhpcy53aXJlUXVldWVkID0gZmFsc2U7XG4gICAgdGhpcy5idG5KdW1wPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gICAgdGhpcy5idG5XaXJlPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyk7XG4gIH1cblxuICBwb2xsKCk6IElucHV0U25hcHNob3Qge1xuICAgIGxldCBncE1vdmVYID0gMDtcbiAgICBsZXQgZ3BKdW1wID0gZmFsc2U7XG4gICAgbGV0IGdwV2lyZSA9IGZhbHNlO1xuXG4gICAgY29uc3QgcGFkcyA9IG5hdmlnYXRvci5nZXRHYW1lcGFkcyA/IG5hdmlnYXRvci5nZXRHYW1lcGFkcygpIDogW107XG4gICAgZm9yIChjb25zdCBwYWQgb2YgcGFkcykge1xuICAgICAgaWYgKCFwYWQpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZHBhZExlZnQgPSBCb29sZWFuKHBhZC5idXR0b25zWzE0XT8ucHJlc3NlZCk7XG4gICAgICBjb25zdCBkcGFkUmlnaHQgPSBCb29sZWFuKHBhZC5idXR0b25zWzE1XT8ucHJlc3NlZCk7XG4gICAgICBpZiAoZHBhZExlZnQgJiYgIWRwYWRSaWdodCkge1xuICAgICAgICBncE1vdmVYID0gLTE7XG4gICAgICB9IGVsc2UgaWYgKGRwYWRSaWdodCAmJiAhZHBhZExlZnQpIHtcbiAgICAgICAgZ3BNb3ZlWCA9IDE7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBheCA9IHBhZC5heGVzWzBdID8/IDA7XG4gICAgICAgIGNvbnN0IGFic0F4ID0gTWF0aC5hYnMoYXgpO1xuICAgICAgICBpZiAoYWJzQXggPiBTVElDS19ERUFEWk9ORSkge1xuICAgICAgICAgIGdwTW92ZVggPSBNYXRoLnNpZ24oYXgpICogTWF0aC5taW4oMSwgKGFic0F4IC0gU1RJQ0tfREVBRFpPTkUpIC8gKDEgLSBTVElDS19ERUFEWk9ORSkpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgICBpZiAocGFkLmJ1dHRvbnNbMF0/LnByZXNzZWQpIGdwSnVtcCA9IHRydWU7XG4gICAgICBpZiAocGFkLmJ1dHRvbnNbMV0/LnByZXNzZWQgfHwgcGFkLmJ1dHRvbnNbMl0/LnByZXNzZWQgfHwgcGFkLmJ1dHRvbnNbNV0/LnByZXNzZWQpIHtcbiAgICAgICAgZ3BXaXJlID0gdHJ1ZTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAoZ3BKdW1wICYmICF0aGlzLnByZXZHYW1lcGFkSnVtcCkgdGhpcy5qdW1wUXVldWVkID0gdHJ1ZTtcbiAgICBpZiAoZ3BXaXJlICYmICF0aGlzLnByZXZHYW1lcGFkV2lyZSkgdGhpcy53aXJlUXVldWVkID0gdHJ1ZTtcbiAgICB0aGlzLnByZXZHYW1lcGFkSnVtcCA9IGdwSnVtcDtcbiAgICB0aGlzLnByZXZHYW1lcGFkV2lyZSA9IGdwV2lyZTtcblxuICAgIGlmICh0aGlzLnN5bnRoZXRpYy5qdW1wICYmICF0aGlzLnByZXZTeW50aGV0aWNKdW1wKSB0aGlzLmp1bXBRdWV1ZWQgPSB0cnVlO1xuICAgIGlmICh0aGlzLnN5bnRoZXRpYy53aXJlICYmICF0aGlzLnByZXZTeW50aGV0aWNXaXJlKSB0aGlzLndpcmVRdWV1ZWQgPSB0cnVlO1xuICAgIHRoaXMucHJldlN5bnRoZXRpY0p1bXAgPSB0aGlzLnN5bnRoZXRpYy5qdW1wO1xuICAgIHRoaXMucHJldlN5bnRoZXRpY1dpcmUgPSB0aGlzLnN5bnRoZXRpYy53aXJlO1xuXG4gICAgY29uc3Qga2V5TGVmdCA9IHRoaXMua2V5cy5oYXMoJ0Fycm93TGVmdCcpIHx8IHRoaXMua2V5cy5oYXMoJ0tleUEnKTtcbiAgICBjb25zdCBrZXlSaWdodCA9IHRoaXMua2V5cy5oYXMoJ0Fycm93UmlnaHQnKSB8fCB0aGlzLmtleXMuaGFzKCdLZXlEJyk7XG4gICAgY29uc3Qga2V5RGlyID0ga2V5TGVmdCAmJiAha2V5UmlnaHQgPyAtMSA6IGtleVJpZ2h0ICYmICFrZXlMZWZ0ID8gMSA6IDA7XG5cbiAgICBsZXQgc3luTW92ZVggPSAwO1xuICAgIGlmICh0aGlzLnN5bnRoZXRpYy5tb3ZlWCAhPT0gdW5kZWZpbmVkICYmIHRoaXMuc3ludGhldGljLm1vdmVYICE9PSAwKSB7XG4gICAgICBzeW5Nb3ZlWCA9IE1hdGgubWF4KC0xLCBNYXRoLm1pbigxLCB0aGlzLnN5bnRoZXRpYy5tb3ZlWCkpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zeW50aGV0aWMubGVmdCAmJiAhdGhpcy5zeW50aGV0aWMucmlnaHQpIHtcbiAgICAgIHN5bk1vdmVYID0gLTE7XG4gICAgfSBlbHNlIGlmICh0aGlzLnN5bnRoZXRpYy5yaWdodCAmJiAhdGhpcy5zeW50aGV0aWMubGVmdCkge1xuICAgICAgc3luTW92ZVggPSAxO1xuICAgIH1cblxuICAgIGxldCBtb3ZlWCA9IDA7XG4gICAgaWYgKGtleURpciAhPT0gMCkge1xuICAgICAgbW92ZVggPSBrZXlEaXI7XG4gICAgfSBlbHNlIGlmIChzeW5Nb3ZlWCAhPT0gMCkge1xuICAgICAgbW92ZVggPSBzeW5Nb3ZlWDtcbiAgICB9IGVsc2UgaWYgKHRoaXMuc3RpY2tYICE9PSAwKSB7XG4gICAgICBtb3ZlWCA9IHRoaXMuc3RpY2tYO1xuICAgIH0gZWxzZSBpZiAoZ3BNb3ZlWCAhPT0gMCkge1xuICAgICAgbW92ZVggPSBncE1vdmVYO1xuICAgIH1cblxuICAgIGNvbnN0IG1vdmVEaXI6IC0xIHwgMCB8IDEgPSBtb3ZlWCA+IDAgPyAxIDogbW92ZVggPCAwID8gLTEgOiAwO1xuXG4gICAgY29uc3QganVtcEhlbGQgPVxuICAgICAgdGhpcy5rZXlzLmhhcygnU3BhY2UnKSB8fFxuICAgICAgdGhpcy5rZXlzLmhhcygnQXJyb3dVcCcpIHx8XG4gICAgICB0aGlzLmtleXMuaGFzKCdLZXlXJykgfHxcbiAgICAgIHRoaXMudG91Y2hKdW1wSWRzLnNpemUgPiAwIHx8XG4gICAgICBncEp1bXAgfHxcbiAgICAgIHRoaXMuc3ludGhldGljLmp1bXA7XG5cbiAgICBjb25zdCBqdW1wUHJlc3NlZCA9IHRoaXMuanVtcFF1ZXVlZDtcbiAgICBjb25zdCB3aXJlUHJlc3NlZCA9IHRoaXMud2lyZVF1ZXVlZDtcbiAgICB0aGlzLmp1bXBRdWV1ZWQgPSBmYWxzZTtcbiAgICB0aGlzLndpcmVRdWV1ZWQgPSBmYWxzZTtcblxuICAgIHJldHVybiB7XG4gICAgICBtb3ZlWCxcbiAgICAgIG1vdmVEaXIsXG4gICAgICBqdW1wSGVsZCxcbiAgICAgIGp1bXBQcmVzc2VkLFxuICAgICAgd2lyZVByZXNzZWQsXG4gICAgfTtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB7IFNUQUdFX0hBTEZfV0lEVEggfSBmcm9tICcuL2NvdXJzZSc7XG5pbXBvcnQgdHlwZSB7IEdhbWVNb2RlLCBIb29rRGF0YSwgUGxhdGZvcm1EYXRhLCBQbGF5ZXJTdGF0ZSwgWm9uZUlkIH0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBQbGF0Zm9ybVZpc3VhbCB7XG4gIGdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgZGF0YTogUGxhdGZvcm1EYXRhO1xuICBjcExpZ2h0TWVzaD86IFRIUkVFLk1lc2g7XG4gIGNwRmxhZ01hdD86IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBsZWZ0QXJyb3c/OiBUSFJFRS5NZXNoO1xuICBsZWZ0QXJyb3dNYXQ/OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcmlnaHRBcnJvdz86IFRIUkVFLk1lc2g7XG4gIHJpZ2h0QXJyb3dNYXQ/OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgdXBBcnJvdz86IFRIUkVFLk1lc2g7XG4gIHVwQXJyb3dNYXQ/OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgZG93bkFycm93PzogVEhSRUUuTWVzaDtcbiAgZG93bkFycm93TWF0PzogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG59XG5cbmludGVyZmFjZSBIb29rVmlzdWFsIHtcbiAgZ3JvdXA6IFRIUkVFLkdyb3VwO1xuICByaW5nOiBUSFJFRS5NZXNoO1xuICBjb3JlOiBUSFJFRS5NZXNoO1xuICByZXRpY2xlOiBUSFJFRS5NZXNoO1xuICByaW5nTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcmV0aWNsZU1hdDogVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gIGRhdGE6IEhvb2tEYXRhO1xufVxuXG5pbnRlcmZhY2UgUGFydGljbGUge1xuICBtZXNoOiBUSFJFRS5NZXNoO1xuICB2eDogbnVtYmVyO1xuICB2eTogbnVtYmVyO1xuICB2ejogbnVtYmVyO1xuICBsaWZlOiBudW1iZXI7XG4gIG1heExpZmU6IG51bWJlcjtcbiAgYmFzZVNjYWxlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBab25lUGFsZXR0ZSB7XG4gIHplbml0aDogVEhSRUUuQ29sb3I7XG4gIGhvcml6b246IFRIUkVFLkNvbG9yO1xuICBncm91bmQ6IFRIUkVFLkNvbG9yO1xuICBoZW1pU2t5OiBUSFJFRS5Db2xvcjtcbiAgaGVtaUdyb3VuZDogVEhSRUUuQ29sb3I7XG4gIHN1bkNvbG9yOiBUSFJFRS5Db2xvcjtcbiAgc3VuSW50ZW5zaXR5OiBudW1iZXI7XG4gIGhlbWlJbnRlbnNpdHk6IG51bWJlcjtcbn1cblxuY29uc3QgWk9ORV9QQUxFVFRFU18zMDogWm9uZVBhbGV0dGVbXSA9IFtcbiAgLy8gMDogU3Vuc2V0IHNob3BwaW5nIHN0cmVldCAoXHU1OTE1XHU3MTNDXHUzMDUxXHUzMDZFXHU1NTQ2XHU1RTk3XHU4ODU3KVxuICB7XG4gICAgemVuaXRoOiBuZXcgVEhSRUUuQ29sb3IoJyMzZDMyODUnKSxcbiAgICBob3Jpem9uOiBuZXcgVEhSRUUuQ29sb3IoJyNmZjkyNTInKSxcbiAgICBncm91bmQ6IG5ldyBUSFJFRS5Db2xvcignI2ZmNjk1OScpLFxuICAgIGhlbWlTa3k6IG5ldyBUSFJFRS5Db2xvcignI2ZmZTBiYScpLFxuICAgIGhlbWlHcm91bmQ6IG5ldyBUSFJFRS5Db2xvcignIzZiNDU2ZScpLFxuICAgIHN1bkNvbG9yOiBuZXcgVEhSRUUuQ29sb3IoJyNmZmM5ODAnKSxcbiAgICBzdW5JbnRlbnNpdHk6IDIuNSxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjU1LFxuICB9LFxuICAvLyAxOiBOZW9uIGNpdHkgYnVpbGRpbmdzIChcdTMwRDNcdTMwRUJcdTMwNkVcdTMwQ0RcdTMwQUFcdTMwRjMpXG4gIHtcbiAgICB6ZW5pdGg6IG5ldyBUSFJFRS5Db2xvcignIzE0MWY1NycpLFxuICAgIGhvcml6b246IG5ldyBUSFJFRS5Db2xvcignI2M5NDQ5NCcpLFxuICAgIGdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjMjcxYzRkJyksXG4gICAgaGVtaVNreTogbmV3IFRIUkVFLkNvbG9yKCcjYzdjYWZmJyksXG4gICAgaGVtaUdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjM2IyYjY2JyksXG4gICAgc3VuQ29sb3I6IG5ldyBUSFJFRS5Db2xvcignI2Q2ZGNmZicpLFxuICAgIHN1bkludGVuc2l0eTogMi4wLFxuICAgIGhlbWlJbnRlbnNpdHk6IDEuNjUsXG4gIH0sXG4gIC8vIDI6IFN0YXJyeSBuaWdodCBza3kgKFx1NjYxRlx1N0E3QSlcbiAge1xuICAgIHplbml0aDogbmV3IFRIUkVFLkNvbG9yKCcjMDcxMDJlJyksXG4gICAgaG9yaXpvbjogbmV3IFRIUkVFLkNvbG9yKCcjMjk0ZDk0JyksXG4gICAgZ3JvdW5kOiBuZXcgVEhSRUUuQ29sb3IoJyMwZjFiM2QnKSxcbiAgICBoZW1pU2t5OiBuZXcgVEhSRUUuQ29sb3IoJyNhOGNlZmYnKSxcbiAgICBoZW1pR3JvdW5kOiBuZXcgVEhSRUUuQ29sb3IoJyMyZTNlNmInKSxcbiAgICBzdW5Db2xvcjogbmV3IFRIUkVFLkNvbG9yKCcjZGNlYmZmJyksXG4gICAgc3VuSW50ZW5zaXR5OiAxLjksXG4gICAgaGVtaUludGVuc2l0eTogMS43NSxcbiAgfSxcbiAgLy8gMzogQ2xvdWQtdG9wIHJhZGlvIHRvd2VyIChcdTk2RjJcdTRFMEFcdTMwNkVcdTk2RkJcdTZDRTJcdTU4NTQpXG4gIHtcbiAgICB6ZW5pdGg6IG5ldyBUSFJFRS5Db2xvcignIzE5NzNlYicpLFxuICAgIGhvcml6b246IG5ldyBUSFJFRS5Db2xvcignIzllZjBmZicpLFxuICAgIGdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjZTBmN2ZmJyksXG4gICAgaGVtaVNreTogbmV3IFRIUkVFLkNvbG9yKCcjZmZmZmZmJyksXG4gICAgaGVtaUdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjOGVjOGY1JyksXG4gICAgc3VuQ29sb3I6IG5ldyBUSFJFRS5Db2xvcignI2ZmZjdkYicpLFxuICAgIHN1bkludGVuc2l0eTogMi41LFxuICAgIGhlbWlJbnRlbnNpdHk6IDEuNyxcbiAgfSxcbl07XG5cbi8vIDEwMCBDaGFsbGVuZ2UgcGFsZXR0ZSBzdG9wcyBpbmRleGVkIGJ5IGFsdGl0dWRlIGZyYWN0aW9uICgwLi4xKVxuaW50ZXJmYWNlIEFsdGl0dWRlUGFsZXR0ZVN0b3AgZXh0ZW5kcyBab25lUGFsZXR0ZSB7XG4gIHQ6IG51bWJlcjtcbn1cblxuY29uc3QgQ0hBTExFTkdFXzEwMF9QQUxFVFRFUzogQWx0aXR1ZGVQYWxldHRlU3RvcFtdID0gW1xuICB7IHQ6IDAuMCwgLi4uWk9ORV9QQUxFVFRFU18zMFswXSB9LCAvLyBTdW5zZXQgKDAtOClcbiAgeyB0OiAwLjEyLCAuLi5aT05FX1BBTEVUVEVTXzMwWzFdIH0sIC8vIE5lb24gKDktMTYpXG4gIHsgdDogMC4yMSwgLi4uWk9ORV9QQUxFVFRFU18zMFsyXSB9LCAvLyBTdGFycnkgY2l0eSAoMTctMjMpXG4gIHsgdDogMC4zNCwgLi4uWk9ORV9QQUxFVFRFU18zMFszXSB9LCAvLyBDbG91ZHMgKDI0LTQ0KVxuICAvLyBTdHJhdG9zcGhlcmUgKDQ1LTYyKTogZGVlcCByb3lhbCBjb2JhbHQgemVuaXRoIC0+IGNyaXNwIGN5YW4tdmlvbGV0IGxpbWJcbiAge1xuICAgIHQ6IDAuNTQsXG4gICAgemVuaXRoOiBuZXcgVEhSRUUuQ29sb3IoJyMwYzIxNmUnKSxcbiAgICBob3Jpem9uOiBuZXcgVEhSRUUuQ29sb3IoJyMzYjhlZjUnKSxcbiAgICBncm91bmQ6IG5ldyBUSFJFRS5Db2xvcignIzdjZDRmZicpLFxuICAgIGhlbWlTa3k6IG5ldyBUSFJFRS5Db2xvcignI2Q4ZWVmZicpLFxuICAgIGhlbWlHcm91bmQ6IG5ldyBUSFJFRS5Db2xvcignIzNkNWE5OScpLFxuICAgIHN1bkNvbG9yOiBuZXcgVEhSRUUuQ29sb3IoJyNmMGY4ZmYnKSxcbiAgICBzdW5JbnRlbnNpdHk6IDIuMzUsXG4gICAgaGVtaUludGVuc2l0eTogMS42OCxcbiAgfSxcbiAgLy8gRGVlcCBTdGFycnkgU2t5ICg2My04MCk6IHJpY2ggbWlkbmlnaHQgaW5kaWdvIHdpdGggY3Jpc3Agc3RhcmxpZ2h0XG4gIHtcbiAgICB0OiAwLjcyLFxuICAgIHplbml0aDogbmV3IFRIUkVFLkNvbG9yKCcjMDQwODFjJyksXG4gICAgaG9yaXpvbjogbmV3IFRIUkVFLkNvbG9yKCcjMTYyYzZiJyksXG4gICAgZ3JvdW5kOiBuZXcgVEhSRUUuQ29sb3IoJyMwYjE2M2InKSxcbiAgICBoZW1pU2t5OiBuZXcgVEhSRUUuQ29sb3IoJyNiOGQ2ZmYnKSxcbiAgICBoZW1pR3JvdW5kOiBuZXcgVEhSRUUuQ29sb3IoJyMyYTNhNjYnKSxcbiAgICBzdW5Db2xvcjogbmV3IFRIUkVFLkNvbG9yKCcjZTBlY2ZmJyksXG4gICAgc3VuSW50ZW5zaXR5OiAyLjEsXG4gICAgaGVtaUludGVuc2l0eTogMS43MixcbiAgfSxcbiAgLy8gT3V0ZXIgU3BhY2UgJiBNb29uICg4MS0xMDApOiBkZWVwIGNvc21pYyBuYXZ5LWJsYWNrIHdpdGggYnJpZ2h0IGx1bmFyIGxpZ2h0aW5nXG4gIHtcbiAgICB0OiAwLjksXG4gICAgemVuaXRoOiBuZXcgVEhSRUUuQ29sb3IoJyMwMjA0MGYnKSxcbiAgICBob3Jpem9uOiBuZXcgVEhSRUUuQ29sb3IoJyMwOTEzMzAnKSxcbiAgICBncm91bmQ6IG5ldyBUSFJFRS5Db2xvcignIzA1MGExYycpLFxuICAgIGhlbWlTa3k6IG5ldyBUSFJFRS5Db2xvcignI2Q2ZTZmZicpLFxuICAgIGhlbWlHcm91bmQ6IG5ldyBUSFJFRS5Db2xvcignIzNkNDg2OCcpLFxuICAgIHN1bkNvbG9yOiBuZXcgVEhSRUUuQ29sb3IoJyNmZmY5ZTYnKSxcbiAgICBzdW5JbnRlbnNpdHk6IDIuMzUsXG4gICAgaGVtaUludGVuc2l0eTogMS42NSxcbiAgfSxcbiAge1xuICAgIHQ6IDEuMCxcbiAgICB6ZW5pdGg6IG5ldyBUSFJFRS5Db2xvcignIzAyMDMwYycpLFxuICAgIGhvcml6b246IG5ldyBUSFJFRS5Db2xvcignIzBhMTUzMycpLFxuICAgIGdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjMDcwZDIxJyksXG4gICAgaGVtaVNreTogbmV3IFRIUkVFLkNvbG9yKCcjZTJlZWZmJyksXG4gICAgaGVtaUdyb3VuZDogbmV3IFRIUkVFLkNvbG9yKCcjNGQ1NjcwJyksXG4gICAgc3VuQ29sb3I6IG5ldyBUSFJFRS5Db2xvcignI2ZmZmJlOCcpLFxuICAgIHN1bkludGVuc2l0eTogMi40NSxcbiAgICBoZW1pSW50ZW5zaXR5OiAxLjcsXG4gIH0sXG5dO1xuXG5jb25zdCBQTEFURk9STV9USEVNRTogUmVjb3JkPFxuICBab25lSWQsXG4gIHsgdG9wVGludDogbnVtYmVyOyBib2R5Q29sb3I6IG51bWJlcjsgZWRnZUNvbG9yOiBudW1iZXI7IGVkZ2VFbWlzc2l2ZTogbnVtYmVyIH1cbj4gPSB7XG4gIHN1bnNldDoge1xuICAgIHRvcFRpbnQ6IDB4ZmZlYmQxLFxuICAgIGJvZHlDb2xvcjogMHg4ZjViNTgsXG4gICAgZWRnZUNvbG9yOiAweGZmZjM5ZSxcbiAgICBlZGdlRW1pc3NpdmU6IDB4ZmZhNjJiLFxuICB9LFxuICBuZW9uOiB7XG4gICAgdG9wVGludDogMHhkOWU0ZmYsXG4gICAgYm9keUNvbG9yOiAweDMyM2I2ZSxcbiAgICBlZGdlQ29sb3I6IDB4N2RmOWZmLFxuICAgIGVkZ2VFbWlzc2l2ZTogMHgxZmQwZmYsXG4gIH0sXG4gIHN0YXJyeToge1xuICAgIHRvcFRpbnQ6IDB4ZDllY2ZmLFxuICAgIGJvZHlDb2xvcjogMHgyYzQwNzUsXG4gICAgZWRnZUNvbG9yOiAweGI1ZjhmZixcbiAgICBlZGdlRW1pc3NpdmU6IDB4NGZiNGZmLFxuICB9LFxuICBjbG91ZHM6IHtcbiAgICB0b3BUaW50OiAweGZmZmZmZixcbiAgICBib2R5Q29sb3I6IDB4ZGNlOGZhLFxuICAgIGVkZ2VDb2xvcjogMHhmZmY1OTksXG4gICAgZWRnZUVtaXNzaXZlOiAweGZmYzgyZSxcbiAgfSxcbiAgc3RyYXRvc3BoZXJlOiB7XG4gICAgdG9wVGludDogMHhlM2Y0ZmYsXG4gICAgYm9keUNvbG9yOiAweDQ3NmNiNSxcbiAgICBlZGdlQ29sb3I6IDB4ODJmN2ZmLFxuICAgIGVkZ2VFbWlzc2l2ZTogMHgyNmQ5ZmYsXG4gIH0sXG4gIGRlZXBfc3RhcnJ5OiB7XG4gICAgdG9wVGludDogMHhkZGU2ZmYsXG4gICAgYm9keUNvbG9yOiAweDM1M2I3YSxcbiAgICBlZGdlQ29sb3I6IDB4ZDJiM2ZmLFxuICAgIGVkZ2VFbWlzc2l2ZTogMHg4ZDVjZmYsXG4gIH0sXG4gIHNwYWNlOiB7XG4gICAgdG9wVGludDogMHhlYWYwZmYsXG4gICAgYm9keUNvbG9yOiAweDRhNTU3OCxcbiAgICBlZGdlQ29sb3I6IDB4OWVmZmRiLFxuICAgIGVkZ2VFbWlzc2l2ZTogMHgzOGU4YjAsXG4gIH0sXG59O1xuXG5mdW5jdGlvbiBjcmVhdGVFYXJ0aFRleHR1cmUoKTogVEhSRUUuQ2FudmFzVGV4dHVyZSB7XG4gIGNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICBjYW52YXMud2lkdGggPSA1MTI7XG4gIGNhbnZhcy5oZWlnaHQgPSAyNTY7XG4gIGNvbnN0IGN0eCA9IGNhbnZhcy5nZXRDb250ZXh0KCcyZCcpO1xuICBpZiAoY3R4KSB7XG4gICAgLy8gUmljaCB2aWJyYW50IG9jZWFuIGdyYWRpZW50XG4gICAgY29uc3QgZ3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCAwLCAwLCAyNTYpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjNGJiOGZmJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC4yLCAnIzE0NzRlOCcpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuNSwgJyMwZDViZDYnKTtcbiAgICBncmFkLmFkZENvbG9yU3RvcCgwLjgsICcjMTQ3NGU4Jyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMSwgJyM1ZWMyZmYnKTtcbiAgICBjdHguZmlsbFN0eWxlID0gZ3JhZDtcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgNTEyLCAyNTYpO1xuXG4gICAgLy8gU3R5bGl6ZWQgY29udGluZW50c1xuICAgIGN0eC5maWxsU3R5bGUgPSAnIzNkYzk3NSc7XG4gICAgY29uc3QgYmxvYnMgPSBbXG4gICAgICBbMTEwLCA5NSwgNTIsIDM0LCAwLjJdLFxuICAgICAgWzE1MCwgMTI1LCAzOCwgMjgsIC0wLjNdLFxuICAgICAgWzEzNSwgMTY1LCAyNiwgMzYsIDAuMV0sXG4gICAgICBbMjcwLCA4OCwgNjYsIDM2LCAtMC4xXSxcbiAgICAgIFszMTAsIDEyNSwgNDgsIDM0LCAwLjI1XSxcbiAgICAgIFsyNjAsIDE0NSwgMzQsIDQyLCAtMC4xNV0sXG4gICAgICBbNDE1LCAxMDgsIDQ0LCAyOCwgMC4yXSxcbiAgICAgIFs0MzAsIDE2OCwgMzIsIDIwLCAtMC4yXSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW2N4LCBjeSwgcngsIHJ5LCByb3RdIG9mIGJsb2JzKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShjeCwgY3kpO1xuICAgICAgY3R4LnJvdGF0ZShyb3QpO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmVsbGlwc2UoMCwgMCwgcngsIHJ5LCAwLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyBXYXJtIGRlc2VydCAvIGhpZ2hsYW5kIGFjY2VudHNcbiAgICBjdHguZmlsbFN0eWxlID0gJyNkNGM5NmEnO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgyNzUsIDExOCwgMjQsIDEyLCAwLjEsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguZWxsaXBzZSgxMTUsIDEwMCwgMTgsIDEwLCAtMC4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFBvbGFyIGljZSBjYXBzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDI0MCwgMjUwLCAyNTUsIDAuODUpJztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgNTEyLCAxOCk7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDIzOCwgNTEyLCAxOCk7XG5cbiAgICAvLyBTd2lybGluZyB3aGl0ZSBjbG91ZCBiYW5kc1xuICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjU4KSc7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAxODsgaSsrKSB7XG4gICAgICBjb25zdCBjeCA9IChpICogNzMgKyAyNSkgJSA1MTI7XG4gICAgICBjb25zdCBjeSA9IDM2ICsgKChpICogNDEpICUgMTg0KTtcbiAgICAgIGNvbnN0IHJ4ID0gMjQgKyAoaSAlIDQpICogMTQ7XG4gICAgICBjb25zdCByeSA9IDUgKyAoaSAlIDMpICogMztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5lbGxpcHNlKGN4LCBjeSwgcngsIHJ5LCAoKGkgJSAzKSAtIDEpICogMC4xNCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gIH1cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoY2FudmFzKTtcbiAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgdGV4LndyYXBTID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC53cmFwVCA9IFRIUkVFLkNsYW1wVG9FZGdlV3JhcHBpbmc7XG4gIHJldHVybiB0ZXg7XG59XG5cbmZ1bmN0aW9uIGNyZWF0ZU1vb25TdXJmYWNlVGV4dHVyZSgpOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgY29uc3QgY2FudmFzID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnY2FudmFzJyk7XG4gIGNhbnZhcy53aWR0aCA9IDUxMjtcbiAgY2FudmFzLmhlaWdodCA9IDI1NjtcbiAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gIGlmIChjdHgpIHtcbiAgICBjdHguZmlsbFN0eWxlID0gJyNjZmQ0ZTAnO1xuICAgIGN0eC5maWxsUmVjdCgwLCAwLCA1MTIsIDI1Nik7XG5cbiAgICAvLyBTdWJ0bGUgcmVnb2xpdGggZ3JhaW4gJiBtYXJpYSBwYXRjaGVzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA0NTsgaSsrKSB7XG4gICAgICBjb25zdCB4ID0gKGkgKiA5NyArIDE5KSAlIDUxMjtcbiAgICAgIGNvbnN0IHkgPSAoaSAqIDUzICsgMTEpICUgMjU2O1xuICAgICAgY29uc3QgciA9IDE0ICsgKGkgJSA1KSAqIDExO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGkgJSAyID09PSAwID8gJ3JnYmEoMTQ1LCAxNTIsIDE3MiwgMC4yNSknIDogJ3JnYmEoMjQ1LCAyNDgsIDI1NSwgMC4yOCknO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh4LCB5LCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgIH1cblxuICAgIC8vIENyaXNwIGNyYXRlciBjaXJjbGVzIHdpdGggYnJpZ2h0IHJpbSArIHNoYWRlZCBpbnRlcmlvclxuICAgIGNvbnN0IGNyYXRlcnMgPSBbXG4gICAgICBbNjgsIDc0LCAyOF0sXG4gICAgICBbMTUyLCAxNDgsIDM2XSxcbiAgICAgIFsyNDYsIDYyLCAyMl0sXG4gICAgICBbMzE1LCAxMzQsIDQyXSxcbiAgICAgIFs0MjIsIDg0LCAzMF0sXG4gICAgICBbNDY0LCAxODYsIDI0XSxcbiAgICAgIFs5NiwgMTk4LCAyMF0sXG4gICAgICBbMjEyLCAxOTQsIDI2XSxcbiAgICAgIFszODgsIDE3OCwgMThdLFxuICAgIF07XG4gICAgZm9yIChjb25zdCBbY3gsIGN5LCByXSBvZiBjcmF0ZXJzKSB7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJyNlZWYyZmEnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3ksIHIgKyAzLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyM5YWEyYjgnO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCArIDIsIGN5ICsgMiwgciAqIDAuODUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2I0YmNjZic7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKGN4IC0gMiwgY3kgLSAyLCByICogMC42NSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICB9XG4gIH1cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoY2FudmFzKTtcbiAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgdGV4LndyYXBTID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC53cmFwVCA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICByZXR1cm4gdGV4O1xufVxuXG5leHBvcnQgY2xhc3MgV29ybGRTY2VuZSB7XG4gIHJlYWRvbmx5IHNjZW5lOiBUSFJFRS5TY2VuZTtcbiAgcmVhZG9ubHkgY2FtZXJhOiBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYTtcblxuICBwcml2YXRlIHNreU1hdDogVEhSRUUuU2hhZGVyTWF0ZXJpYWw7XG4gIHByaXZhdGUgc2t5TWVzaDogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBzdW5EaXNjOiBUSFJFRS5NZXNoO1xuICBwcml2YXRlIG1vb25EaXNjOiBUSFJFRS5NZXNoO1xuICBwcml2YXRlIGVhcnRoR3JvdXA6IFRIUkVFLkdyb3VwO1xuICBwcml2YXRlIGVhcnRoTWVzaDogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBlYXJ0aEF0bW9NYXQ6IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsO1xuICBwcml2YXRlIGVhcnRoTWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbDtcbiAgcHJpdmF0ZSBmb2c6IFRIUkVFLkZvZ0V4cDI7XG4gIHByaXZhdGUgaGVtaUxpZ2h0OiBUSFJFRS5IZW1pc3BoZXJlTGlnaHQ7XG4gIHByaXZhdGUgc3VuTGlnaHQ6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG4gIHByaXZhdGUgcmltTGlnaHQ6IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQ7XG5cbiAgcHJpdmF0ZSBzdGFyRmllbGQ6IFRIUkVFLlBvaW50cztcbiAgcHJpdmF0ZSBzdGFyTWF0OiBUSFJFRS5Qb2ludHNNYXRlcmlhbDtcbiAgcHJpdmF0ZSBjbG91ZEdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHJpdmF0ZSBwYXJhbGxheE1pZEdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHJpdmF0ZSBwYXJhbGxheEZhckdyb3VwOiBUSFJFRS5Hcm91cDtcblxuICBwcml2YXRlIGNvdXJzZUdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHJpdmF0ZSBwbGF0Zm9ybVZpc3VhbHM6IFBsYXRmb3JtVmlzdWFsW10gPSBbXTtcbiAgcHJpdmF0ZSBob29rVmlzdWFsczogTWFwPG51bWJlciwgSG9va1Zpc3VhbD4gPSBuZXcgTWFwKCk7XG4gIHByaXZhdGUgc3VtbWl0UmluZ3M6IFRIUkVFLk1lc2hbXSA9IFtdO1xuXG4gIHByaXZhdGUgcGxheWVyR3JvdXA6IFRIUkVFLkdyb3VwO1xuICBwcml2YXRlIHBsYXllck1lc2g6IFRIUkVFLk1lc2g7XG4gIHByaXZhdGUgY29udGFjdFNoYWRvdzogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBjb250YWN0U2hhZG93TWF0OiBUSFJFRS5TaGFkZXJNYXRlcmlhbDtcblxuICBwcml2YXRlIHdpcmVSb3BlTWVzaDogVEhSRUUuTWVzaDtcbiAgcHJpdmF0ZSBhaW1HdWlkZUxpbmU6IFRIUkVFLkxpbmU7XG4gIHByaXZhdGUgYWltR3VpZGVHZW86IFRIUkVFLkJ1ZmZlckdlb21ldHJ5O1xuXG4gIHByaXZhdGUgcGFydGljbGVzOiBQYXJ0aWNsZVtdID0gW107XG4gIHByaXZhdGUgcGFydGljbGVJZHggPSAwO1xuXG4gIHByaXZhdGUgdG1wQ29sb3JBID0gbmV3IFRIUkVFLkNvbG9yKCk7XG4gIHByaXZhdGUgdG1wQ29sb3JCID0gbmV3IFRIUkVFLkNvbG9yKCk7XG4gIHByaXZhdGUgdG1wQ29sb3JDID0gbmV3IFRIUkVFLkNvbG9yKCk7XG5cbiAgcHJpdmF0ZSBjYW1YID0gMDtcbiAgcHJpdmF0ZSBjYW1ZID0gMy4yO1xuICBwcml2YXRlIGNhbVogPSAyMi42O1xuICBwcml2YXRlIGNhbVlPZmZzZXQgPSAyLjA7XG4gIHByaXZhdGUgaXNQb3J0cmFpdCA9IGZhbHNlO1xuICBwcml2YXRlIHZpZXdBc3BlY3QgPSAxLjY7XG5cbiAgcHJpdmF0ZSByb29mdG9wVGV4OiBUSFJFRS5UZXh0dXJlO1xuICBwcml2YXRlIG1vb25UZXg6IFRIUkVFLkNhbnZhc1RleHR1cmU7XG4gIHByaXZhdGUgdGV4dHVyZXNUb0luaXQ6IFRIUkVFLlRleHR1cmVbXSA9IFtdO1xuICBwcml2YXRlIG1heENvdXJzZVkgPSA3MjtcbiAgcHJpdmF0ZSBtb2RlOiBHYW1lTW9kZSA9ICdub3JtYWwzMCc7XG5cbiAgY29uc3RydWN0b3IocGxhdGZvcm1zOiBQbGF0Zm9ybURhdGFbXSwgaG9va3M6IEhvb2tEYXRhW10sIG1vZGU6IEdhbWVNb2RlID0gJ25vcm1hbDMwJykge1xuICAgIHRoaXMuc2NlbmUgPSBuZXcgVEhSRUUuU2NlbmUoKTtcbiAgICB0aGlzLmNhbWVyYSA9IG5ldyBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYSg0OCwgd2luZG93LmlubmVyV2lkdGggLyB3aW5kb3cuaW5uZXJIZWlnaHQsIDAuNSwgMzIwKTtcbiAgICB0aGlzLm1vZGUgPSBtb2RlO1xuXG4gICAgLy8gQ29uc3RhbnQgZm9nIChhbmltYXRlZCB2aWEgY29sb3IsIG5ldmVyIHRvZ2dsZWQpXG4gICAgdGhpcy5mb2cgPSBuZXcgVEhSRUUuRm9nRXhwMignI2ZmOTI1MicsIDAuMDA1NSk7XG4gICAgdGhpcy5zY2VuZS5mb2cgPSB0aGlzLmZvZztcblxuICAgIC8vIFNreSBEb21lIFNoYWRlclxuICAgIHRoaXMuc2t5TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHNpZGU6IFRIUkVFLkJhY2tTaWRlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBmb2c6IGZhbHNlLFxuICAgICAgdW5pZm9ybXM6IHtcbiAgICAgICAgdVplbml0aDogeyB2YWx1ZTogWk9ORV9QQUxFVFRFU18zMFswXS56ZW5pdGguY2xvbmUoKSB9LFxuICAgICAgICB1SG9yaXpvbjogeyB2YWx1ZTogWk9ORV9QQUxFVFRFU18zMFswXS5ob3Jpem9uLmNsb25lKCkgfSxcbiAgICAgICAgdUdyb3VuZDogeyB2YWx1ZTogWk9ORV9QQUxFVFRFU18zMFswXS5ncm91bmQuY2xvbmUoKSB9LFxuICAgICAgfSxcbiAgICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgICB2YXJ5aW5nIHZlYzMgdldvcmxkRGlyO1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgdldvcmxkRGlyID0gbm9ybWFsaXplKHBvc2l0aW9uKTtcbiAgICAgICAgICB2ZWM0IHdwID0gbW9kZWxNYXRyaXggKiB2ZWM0KHBvc2l0aW9uLCAxLjApO1xuICAgICAgICAgIGdsX1Bvc2l0aW9uID0gcHJvamVjdGlvbk1hdHJpeCAqIHZpZXdNYXRyaXggKiB3cDtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICAgIHVuaWZvcm0gdmVjMyB1WmVuaXRoO1xuICAgICAgICB1bmlmb3JtIHZlYzMgdUhvcml6b247XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1R3JvdW5kO1xuICAgICAgICB2YXJ5aW5nIHZlYzMgdldvcmxkRGlyO1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgZmxvYXQgaCA9IGNsYW1wKHZXb3JsZERpci55ICsgMC4xNCwgLTEuMCwgMS4wKTtcbiAgICAgICAgICB2ZWMzIGNvbCA9IGggPj0gMC4wXG4gICAgICAgICAgICA/IG1peCh1SG9yaXpvbiwgdVplbml0aCwgcG93KG1heChoLCAwLjAwMDEpLCAwLjU4KSlcbiAgICAgICAgICAgIDogbWl4KHVIb3Jpem9uLCB1R3JvdW5kLCBwb3cobWF4KC1oLCAwLjAwMDEpLCAwLjU1KSk7XG4gICAgICAgICAgZ2xfRnJhZ0NvbG9yID0gdmVjNChjb2wsIDEuMCk7XG4gICAgICAgICAgI2luY2x1ZGUgPHRvbmVtYXBwaW5nX2ZyYWdtZW50PlxuICAgICAgICAgICNpbmNsdWRlIDxjb2xvcnNwYWNlX2ZyYWdtZW50PlxuICAgICAgICB9XG4gICAgICBgLFxuICAgIH0pO1xuICAgIHRoaXMuc2t5TWVzaCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgxOTUsIDI0LCAxNiksIHRoaXMuc2t5TWF0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnNreU1lc2gpO1xuXG4gICAgLy8gR2xvd2luZyBTdW5zZXQgU3VuIERpc2MgJiBTdGFycnkgTmlnaHQgTW9vbiBEaXNjXG4gICAgdGhpcy5zdW5EaXNjID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkoMTAuNSwgMzIpLFxuICAgICAgbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6IDB4ZmZlMDhhLCBmb2c6IGZhbHNlLCB0cmFuc3BhcmVudDogdHJ1ZSwgb3BhY2l0eTogMC45MiB9KSxcbiAgICApO1xuICAgIHRoaXMuc3VuRGlzYy5wb3NpdGlvbi5zZXQoMTYsIDEyLCAtOTUpO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuc3VuRGlzYyk7XG5cbiAgICB0aGlzLm1vb25EaXNjID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkoNS4yLCAyOCksXG4gICAgICBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmY4YzcsIGZvZzogZmFsc2UsIHRyYW5zcGFyZW50OiB0cnVlLCBvcGFjaXR5OiAwLjAgfSksXG4gICAgKTtcbiAgICB0aGlzLm1vb25EaXNjLnBvc2l0aW9uLnNldCgtMTQsIDU4LCAtOTApO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMubW9vbkRpc2MpO1xuXG4gICAgLy8gQmx1ZSBFYXJ0aCBpbiBkZWVwIHNwYWNlIGJhY2tncm91bmQgKHZpc2libGUgaW4gMTAwIENoYWxsZW5nZSBzcGFjZS9Nb29uIHpvbmUpXG4gICAgY29uc3QgZWFydGhUZXggPSBjcmVhdGVFYXJ0aFRleHR1cmUoKTtcbiAgICB0aGlzLnRleHR1cmVzVG9Jbml0LnB1c2goZWFydGhUZXgpO1xuICAgIHRoaXMuZWFydGhHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIHRoaXMuZWFydGhNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiBlYXJ0aFRleCxcbiAgICAgIGVtaXNzaXZlOiBuZXcgVEhSRUUuQ29sb3IoJyMxMzQ2OWUnKSxcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjU1LFxuICAgICAgcm91Z2huZXNzOiAwLjU1LFxuICAgICAgbWV0YWxuZXNzOiAwLjA1LFxuICAgICAgZm9nOiBmYWxzZSxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC4wLFxuICAgIH0pO1xuICAgIHRoaXMuZWFydGhNZXNoID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDEzLjUsIDMyLCAyNCksIHRoaXMuZWFydGhNYXQpO1xuICAgIHRoaXMuZWFydGhHcm91cC5hZGQodGhpcy5lYXJ0aE1lc2gpO1xuXG4gICAgdGhpcy5lYXJ0aEF0bW9NYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4NWNkOGZmLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjAsXG4gICAgICBmb2c6IGZhbHNlLFxuICAgICAgc2lkZTogVEhSRUUuQmFja1NpZGUsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICBjb25zdCBlYXJ0aEF0bW8gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMTUuMSwgMjgsIDIwKSwgdGhpcy5lYXJ0aEF0bW9NYXQpO1xuICAgIHRoaXMuZWFydGhHcm91cC5hZGQoZWFydGhBdG1vKTtcbiAgICB0aGlzLmVhcnRoR3JvdXAucG9zaXRpb24uc2V0KC0xNiwgMjMyLCAtODgpO1xuICAgIHRoaXMuZWFydGhHcm91cC52aXNpYmxlID0gZmFsc2U7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5lYXJ0aEdyb3VwKTtcblxuICAgIC8vIDMtUG9pbnQgV29ybGQgTGlnaHRpbmcgKGNvbnN0YW50IGNvdW50IGFjcm9zcyBhbGwgbW9kZXMpXG4gICAgdGhpcy5oZW1pTGlnaHQgPSBuZXcgVEhSRUUuSGVtaXNwaGVyZUxpZ2h0KDB4ZmZlMGJhLCAweDZiNDU2ZSwgMS41NSk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5oZW1pTGlnaHQpO1xuXG4gICAgdGhpcy5zdW5MaWdodCA9IG5ldyBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0KDB4ZmZjOTgwLCAyLjUpO1xuICAgIHRoaXMuc3VuTGlnaHQucG9zaXRpb24uc2V0KDE0LCAyNCwgMTgpO1xuICAgIHRoaXMuc3VuTGlnaHQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cubWFwU2l6ZS5zZXQoMTAyNCwgMTAyNCk7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLm5lYXIgPSAyO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5mYXIgPSA3NTtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEubGVmdCA9IC0yMjtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEucmlnaHQgPSAyMjtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEudG9wID0gMTg7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLmJvdHRvbSA9IC0xNjtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5iaWFzID0gLTAuMDAxMjtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnN1bkxpZ2h0KTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnN1bkxpZ2h0LnRhcmdldCk7XG5cbiAgICB0aGlzLnJpbUxpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoMHg4Y2Q0ZmYsIDAuNzgpO1xuICAgIHRoaXMucmltTGlnaHQucG9zaXRpb24uc2V0KC0xNCwgMTAsIC0xMCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5yaW1MaWdodCk7XG5cbiAgICAvLyBTdGFyZmllbGQgKHNwYW5zIGZyb20gc3RhcnJ5IHNreXNjcmFwZXJzIGFsbCB0aGUgd2F5IHRocm91Z2ggc3BhY2UgJiBNb29uKVxuICAgIGNvbnN0IHsgcG9pbnRzLCBtYXQgfSA9IHRoaXMuY3JlYXRlU3RhckZpZWxkKCk7XG4gICAgdGhpcy5zdGFyRmllbGQgPSBwb2ludHM7XG4gICAgdGhpcy5zdGFyTWF0ID0gbWF0O1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuc3RhckZpZWxkKTtcblxuICAgIC8vIExvYWQgUm9vZnRvcCBUZXh0dXJlICsgUHJvY2VkdXJhbCBNb29uIFN1cmZhY2UgVGV4dHVyZVxuICAgIGNvbnN0IHRleExvYWRlciA9IG5ldyBUSFJFRS5UZXh0dXJlTG9hZGVyKCk7XG4gICAgdGhpcy5yb29mdG9wVGV4ID0gdGV4TG9hZGVyLmxvYWQoJ2Fzc2V0cy90ZXh0dXJlcy9yb29mdG9wX3RpbGUucG5nJyk7XG4gICAgdGhpcy5yb29mdG9wVGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0aGlzLnJvb2Z0b3BUZXgud3JhcFMgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICB0aGlzLnJvb2Z0b3BUZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgICB0aGlzLnRleHR1cmVzVG9Jbml0LnB1c2godGhpcy5yb29mdG9wVGV4KTtcblxuICAgIHRoaXMubW9vblRleCA9IGNyZWF0ZU1vb25TdXJmYWNlVGV4dHVyZSgpO1xuICAgIHRoaXMudGV4dHVyZXNUb0luaXQucHVzaCh0aGlzLm1vb25UZXgpO1xuXG4gICAgLy8gRGlzdGFudCBQYXJhbGxheCBDaXR5c2NhcGUgJiBDbG91ZHNcbiAgICB0aGlzLnBhcmFsbGF4TWlkR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLnBhcmFsbGF4RmFyR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLmNsb3VkR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLmJ1aWxkUGFyYWxsYXhTY2VuZXJ5KHRoaXMucm9vZnRvcFRleCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5wYXJhbGxheEZhckdyb3VwKTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLnBhcmFsbGF4TWlkR3JvdXApO1xuICAgIHRoaXMuc2NlbmUuYWRkKHRoaXMuY2xvdWRHcm91cCk7XG5cbiAgICAvLyBEeW5hbWljIENvdXJzZSBDb250YWluZXIgKHJlYnVpbHQgY2xlYW5seSBvbiBtb2RlIHN3aXRjaClcbiAgICB0aGlzLmNvdXJzZUdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5jb3Vyc2VHcm91cCk7XG4gICAgdGhpcy5sb2FkQ291cnNlKHBsYXRmb3JtcywgaG9va3MsIG1vZGUpO1xuXG4gICAgLy8gQnVpbGQgS29nYW5lIENoYXJhY3RlciBTcHJpdGUgKyBDb250YWN0IFNoYWRvd1xuICAgIGNvbnN0IGtvZ2FuZVRleCA9IHRleExvYWRlci5sb2FkKCdhc3NldHMvc3ByaXRlcy9rb2dhbmVfanVtcC5wbmcnKTtcbiAgICBrb2dhbmVUZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICAgIGtvZ2FuZVRleC5taW5GaWx0ZXIgPSBUSFJFRS5MaW5lYXJNaXBtYXBMaW5lYXJGaWx0ZXI7XG4gICAga29nYW5lVGV4Lm1hZ0ZpbHRlciA9IFRIUkVFLkxpbmVhckZpbHRlcjtcbiAgICB0aGlzLnRleHR1cmVzVG9Jbml0LnB1c2goa29nYW5lVGV4KTtcblxuICAgIHRoaXMucGxheWVyR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBjb25zdCBzcHJpdGVHZW8gPSBuZXcgVEhSRUUuUGxhbmVHZW9tZXRyeSgyLjg1LCAyLjg1KTtcbiAgICBjb25zdCBzcHJpdGVNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgbWFwOiBrb2dhbmVUZXgsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIGFscGhhVGVzdDogMC4wOCxcbiAgICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgICB0b25lTWFwcGVkOiBmYWxzZSxcbiAgICB9KTtcbiAgICB0aGlzLnBsYXllck1lc2ggPSBuZXcgVEhSRUUuTWVzaChzcHJpdGVHZW8sIHNwcml0ZU1hdCk7XG4gICAgdGhpcy5wbGF5ZXJNZXNoLnBvc2l0aW9uLnNldCgwLCAxLjM2LCAxLjYyKTtcbiAgICB0aGlzLnBsYXllck1lc2gucmVuZGVyT3JkZXIgPSA0O1xuICAgIHRoaXMucGxheWVyR3JvdXAuYWRkKHRoaXMucGxheWVyTWVzaCk7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5wbGF5ZXJHcm91cCk7XG5cbiAgICAvLyBHcm91bmRlZCBDb250YWN0LVNoYWRvdyBEZWNhbFxuICAgIGNvbnN0IHNoYWRvd0dlbyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDEuOSwgMS4yNSk7XG4gICAgc2hhZG93R2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICB0aGlzLmNvbnRhY3RTaGFkb3dNYXQgPSBuZXcgVEhSRUUuU2hhZGVyTWF0ZXJpYWwoe1xuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICAgIHBvbHlnb25PZmZzZXQ6IHRydWUsXG4gICAgICBwb2x5Z29uT2Zmc2V0RmFjdG9yOiAtMixcbiAgICAgIHVuaWZvcm1zOiB7IHVPcGFjaXR5OiB7IHZhbHVlOiAwLjU4IH0gfSxcbiAgICAgIHZlcnRleFNoYWRlcjogYFxuICAgICAgICB2YXJ5aW5nIHZlYzIgdlV2O1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgdlV2ID0gdXY7XG4gICAgICAgICAgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogbW9kZWxWaWV3TWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTtcbiAgICAgICAgfVxuICAgICAgYCxcbiAgICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICAgIHVuaWZvcm0gZmxvYXQgdU9wYWNpdHk7XG4gICAgICAgIHZhcnlpbmcgdmVjMiB2VXY7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICBmbG9hdCBkID0gbGVuZ3RoKHZVdiAtIDAuNSkgKiAyLjA7XG4gICAgICAgICAgZmxvYXQgYWxwaGEgPSAoMS4wIC0gc21vb3Roc3RlcCgwLjEyLCAxLjAsIGQpKSAqIHVPcGFjaXR5O1xuICAgICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoMC4wMywgMC4wNCwgMC4xLCBhbHBoYSk7XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgfSk7XG4gICAgdGhpcy5jb250YWN0U2hhZG93ID0gbmV3IFRIUkVFLk1lc2goc2hhZG93R2VvLCB0aGlzLmNvbnRhY3RTaGFkb3dNYXQpO1xuICAgIHRoaXMuY29udGFjdFNoYWRvdy5yZW5kZXJPcmRlciA9IDM7XG4gICAgdGhpcy5zY2VuZS5hZGQodGhpcy5jb250YWN0U2hhZG93KTtcblxuICAgIC8vIEFjdGl2ZSBXaXJlIFJvcGUgTWVzaFxuICAgIGNvbnN0IHJvcGVHZW8gPSBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjA4NSwgMC4wODUsIDEsIDgsIDEpO1xuICAgIGNvbnN0IHJvcGVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZmOGIwLFxuICAgICAgZW1pc3NpdmU6IDB4NDVmMmZmLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuOCxcbiAgICAgIHJvdWdobmVzczogMC4yNSxcbiAgICB9KTtcbiAgICB0aGlzLndpcmVSb3BlTWVzaCA9IG5ldyBUSFJFRS5NZXNoKHJvcGVHZW8sIHJvcGVNYXQpO1xuICAgIHRoaXMud2lyZVJvcGVNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLndpcmVSb3BlTWVzaCk7XG5cbiAgICAvLyBTdWJ0bGUgQWltIFByZXZpZXcgTGluZSB0byBIaWdobGlnaHRlZCBIb29rXG4gICAgdGhpcy5haW1HdWlkZUdlbyA9IG5ldyBUSFJFRS5CdWZmZXJHZW9tZXRyeSgpLnNldEZyb21Qb2ludHMoW1xuICAgICAgbmV3IFRIUkVFLlZlY3RvcjMoKSxcbiAgICAgIG5ldyBUSFJFRS5WZWN0b3IzKCksXG4gICAgXSk7XG4gICAgY29uc3QgYWltR3VpZGVNYXQgPSBuZXcgVEhSRUUuTGluZUJhc2ljTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4N2RmOWZmLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjY1LFxuICAgIH0pO1xuICAgIHRoaXMuYWltR3VpZGVMaW5lID0gbmV3IFRIUkVFLkxpbmUodGhpcy5haW1HdWlkZUdlbywgYWltR3VpZGVNYXQpO1xuICAgIHRoaXMuYWltR3VpZGVMaW5lLnZpc2libGUgPSBmYWxzZTtcbiAgICB0aGlzLnNjZW5lLmFkZCh0aGlzLmFpbUd1aWRlTGluZSk7XG5cbiAgICAvLyBQb29sZWQgM0QgUGFydGljbGVzXG4gICAgdGhpcy5pbml0UGFydGljbGVzKCk7XG5cbiAgICB0aGlzLnVwZGF0ZVZpZXdwb3J0RnJhbWluZyh3aW5kb3cuaW5uZXJXaWR0aCwgd2luZG93LmlubmVySGVpZ2h0KTtcbiAgfVxuXG4gIGxvYWRDb3Vyc2UocGxhdGZvcm1zOiBQbGF0Zm9ybURhdGFbXSwgaG9va3M6IEhvb2tEYXRhW10sIG1vZGU6IEdhbWVNb2RlKTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICB0aGlzLm1heENvdXJzZVkgPSBwbGF0Zm9ybXNbcGxhdGZvcm1zLmxlbmd0aCAtIDFdPy55ID8/IDcyO1xuXG4gICAgLy8gQ2xlYXIgcHJldmlvdXMgY291cnNlIG1lc2hlc1xuICAgIHdoaWxlICh0aGlzLmNvdXJzZUdyb3VwLmNoaWxkcmVuLmxlbmd0aCA+IDApIHtcbiAgICAgIGNvbnN0IGNoaWxkID0gdGhpcy5jb3Vyc2VHcm91cC5jaGlsZHJlblt0aGlzLmNvdXJzZUdyb3VwLmNoaWxkcmVuLmxlbmd0aCAtIDFdO1xuICAgICAgdGhpcy5jb3Vyc2VHcm91cC5yZW1vdmUoY2hpbGQpO1xuICAgIH1cbiAgICB0aGlzLnBsYXRmb3JtVmlzdWFscyA9IFtdO1xuICAgIHRoaXMuaG9va1Zpc3VhbHMuY2xlYXIoKTtcbiAgICB0aGlzLnN1bW1pdFJpbmdzID0gW107XG5cbiAgICB0aGlzLmJ1aWxkUGxhdGZvcm1zKHBsYXRmb3JtcywgdGhpcy5yb29mdG9wVGV4KTtcbiAgICB0aGlzLmJ1aWxkSG9va3MoaG9va3MpO1xuICB9XG5cbiAgcmVzZXRDYW1lcmEoc3RhcnRZID0gMCk6IHZvaWQge1xuICAgIHRoaXMuY2FtWCA9IDA7XG4gICAgdGhpcy5jYW1ZID0gTWF0aC5tYXgoMi42LCBzdGFydFkgKyB0aGlzLmNhbVlPZmZzZXQpO1xuICB9XG5cbiAgZ2V0VmlzaWJsZUJvdHRvbVkoKTogbnVtYmVyIHtcbiAgICBjb25zdCB2Rm92UmFkID0gVEhSRUUuTWF0aFV0aWxzLmRlZ1RvUmFkKHRoaXMuY2FtZXJhLmZvdik7XG4gICAgY29uc3QgaGFsZkggPSBNYXRoLnRhbih2Rm92UmFkICogMC41KSAqIHRoaXMuY2FtWjtcbiAgICByZXR1cm4gdGhpcy5jYW1ZICsgMC40IC0gaGFsZkg7XG4gIH1cblxuICBnZXRUZXh0dXJlc1RvV2FybSgpOiBUSFJFRS5UZXh0dXJlW10ge1xuICAgIHJldHVybiB0aGlzLnRleHR1cmVzVG9Jbml0O1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVTdGFyRmllbGQoKTogeyBwb2ludHM6IFRIUkVFLlBvaW50czsgbWF0OiBUSFJFRS5Qb2ludHNNYXRlcmlhbCB9IHtcbiAgICBjb25zdCBjb3VudCA9IDkwMDtcbiAgICBjb25zdCBwb3NpdGlvbnMgPSBuZXcgRmxvYXQzMkFycmF5KGNvdW50ICogMyk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBhbmdsZSA9IChpICogMTM3LjUwOCAqIE1hdGguUEkpIC8gMTgwO1xuICAgICAgY29uc3QgcmFkaXVzID0gNTggKyAoaSAlIDIzKSAqIDIuNDtcbiAgICAgIHBvc2l0aW9uc1tpICogM10gPSBNYXRoLmNvcyhhbmdsZSkgKiByYWRpdXM7XG4gICAgICAvLyBDb3ZlciBib3RoIDMwLXN0ZXAgc3RhcnJ5IHpvbmUgKHkgfiAyMi4uMTAwKSBhbmQgMTAwLWNoYWxsZW5nZSBzcGFjZS9Nb29uICh5IH4gMTAwLi4yODApXG4gICAgICBwb3NpdGlvbnNbaSAqIDMgKyAxXSA9IDIyICsgKChpICogMzcpICUgMjYwKTtcbiAgICAgIHBvc2l0aW9uc1tpICogMyArIDJdID0gLTMyIC0gTWF0aC5hYnMoTWF0aC5zaW4oYW5nbGUpKSAqIDY4O1xuICAgIH1cbiAgICBjb25zdCBnZW8gPSBuZXcgVEhSRUUuQnVmZmVyR2VvbWV0cnkoKTtcbiAgICBnZW8uc2V0QXR0cmlidXRlKCdwb3NpdGlvbicsIG5ldyBUSFJFRS5CdWZmZXJBdHRyaWJ1dGUocG9zaXRpb25zLCAzKSk7XG4gICAgY29uc3QgbWF0ID0gbmV3IFRIUkVFLlBvaW50c01hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGZmZjhkYyxcbiAgICAgIHNpemU6IDAuNzgsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIG9wYWNpdHk6IDAuMCxcbiAgICAgIGZvZzogZmFsc2UsXG4gICAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgICB9KTtcbiAgICByZXR1cm4geyBwb2ludHM6IG5ldyBUSFJFRS5Qb2ludHMoZ2VvLCBtYXQpLCBtYXQgfTtcbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRQYXJhbGxheFNjZW5lcnkocm9vZnRvcFRleDogVEhSRUUuVGV4dHVyZSk6IHZvaWQge1xuICAgIGNvbnN0IHdpbkNvbG9ycyA9IFsweGZmY2Y3MCwgMHg3MGYwZmYsIDB4ZmY3MGM4LCAweGZmZjRiOF07XG4gICAgY29uc3QgYnVpbGRpbmdHZW8gPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMSwgMSwgMSk7XG5cbiAgICBjb25zdCBtaWRNYXRTdW5zZXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiByb29mdG9wVGV4LFxuICAgICAgY29sb3I6IDB4NmI0YjZlLFxuICAgICAgcm91Z2huZXNzOiAwLjg1LFxuICAgICAgbWV0YWxuZXNzOiAwLjEsXG4gICAgfSk7XG4gICAgY29uc3QgbWlkTWF0TmVvbiA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHJvb2Z0b3BUZXgsXG4gICAgICBjb2xvcjogMHgyYzM4NzUsXG4gICAgICByb3VnaG5lc3M6IDAuNyxcbiAgICAgIG1ldGFsbmVzczogMC4yNSxcbiAgICB9KTtcbiAgICBjb25zdCBmYXJNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiByb29mdG9wVGV4LFxuICAgICAgY29sb3I6IDB4M2QzYTZiLFxuICAgICAgcm91Z2huZXNzOiAwLjksXG4gICAgICBtZXRhbG5lc3M6IDAuMDUsXG4gICAgfSk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDIwOyBpKyspIHtcbiAgICAgIGNvbnN0IHNpZGUgPSBpICUgMiA9PT0gMCA/IC0xIDogMTtcbiAgICAgIGNvbnN0IHggPSBzaWRlICogKDE2LjUgKyAoKGkgKiAzLjkpICUgMTYpKTtcbiAgICAgIGNvbnN0IHcgPSAzLjQgKyAoaSAlIDMpICogMS4xO1xuICAgICAgY29uc3QgaCA9IDExICsgKGkgJSA1KSAqIDQuNTtcbiAgICAgIGNvbnN0IGQgPSAzLjQgKyAoaSAlIDMpICogMS4xO1xuICAgICAgY29uc3QgeUJhc2UgPSAtOCArIE1hdGguZmxvb3IoaSAvIDMpICogOC41O1xuICAgICAgY29uc3QgeiA9IC0xNCAtIChpICUgNCkgKiAyLjU7XG5cbiAgICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChidWlsZGluZ0dlbywgeUJhc2UgPiAxOCA/IG1pZE1hdE5lb24gOiBtaWRNYXRTdW5zZXQpO1xuICAgICAgbWVzaC5zY2FsZS5zZXQodywgaCwgZCk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldCh4LCB5QmFzZSArIGggKiAwLjUsIHopO1xuICAgICAgdGhpcy5wYXJhbGxheE1pZEdyb3VwLmFkZChtZXNoKTtcblxuICAgICAgY29uc3Qgc3RyaXBNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogd2luQ29sb3JzW2kgJSB3aW5Db2xvcnMubGVuZ3RoXSxcbiAgICAgICAgZW1pc3NpdmU6IHdpbkNvbG9yc1tpICUgd2luQ29sb3JzLmxlbmd0aF0sXG4gICAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjI1LFxuICAgICAgICByb3VnaG5lc3M6IDAuNCxcbiAgICAgIH0pO1xuICAgICAgY29uc3Qgc3RyaXAgPSBuZXcgVEhSRUUuTWVzaChidWlsZGluZ0dlbywgc3RyaXBNYXQpO1xuICAgICAgc3RyaXAuc2NhbGUuc2V0KHcgKiAwLjY4LCAwLjM4LCAwLjE2KTtcbiAgICAgIHN0cmlwLnBvc2l0aW9uLnNldCh4LCB5QmFzZSArIGggLSAwLjksIHogKyBkICogMC41ICsgMC4wOCk7XG4gICAgICB0aGlzLnBhcmFsbGF4TWlkR3JvdXAuYWRkKHN0cmlwKTtcbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDIyOyBpKyspIHtcbiAgICAgIGNvbnN0IHggPSAtNTIgKyBpICogNS4wICsgKChpICUgMykgLSAxKSAqIDAuOTtcbiAgICAgIGNvbnN0IHcgPSAzLjAgKyAoaSAlIDMpICogMS4xO1xuICAgICAgY29uc3QgaCA9IDE0ICsgKGkgJSA1KSAqIDYuNTtcbiAgICAgIGNvbnN0IHogPSAtMzIgLSAoaSAlIDMpICogNTtcbiAgICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChidWlsZGluZ0dlbywgZmFyTWF0KTtcbiAgICAgIG1lc2guc2NhbGUuc2V0KHcsIGgsIDQuMCk7XG4gICAgICBtZXNoLnBvc2l0aW9uLnNldCh4LCAtMTAgKyBoICogMC41LCB6KTtcbiAgICAgIHRoaXMucGFyYWxsYXhGYXJHcm91cC5hZGQobWVzaCk7XG4gICAgfVxuXG4gICAgLy8gRmx1ZmZ5IDNEIGNsb3VkcyBzcGFubmluZyBab25lIDQgKFx1OTZGMlx1NEUwQVx1MzA2RVx1OTZGQlx1NkNFMlx1NTg1NCwgeSB+IDUwLi4xMDgpXG4gICAgY29uc3QgY2xvdWRHZW8gPSBuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMSwgMTAsIDgpO1xuICAgIGNvbnN0IGNsb3VkTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGZmZmZmZixcbiAgICAgIGVtaXNzaXZlOiAweGQ2ZjNmZixcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjM1LFxuICAgICAgcm91Z2huZXNzOiAwLjk1LFxuICAgICAgbWV0YWxuZXNzOiAwLjAsXG4gICAgfSk7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM0OyBpKyspIHtcbiAgICAgIGNvbnN0IGNsdXN0ZXIgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICAgIGNvbnN0IHggPSAtMzAgKyAoKGkgKiA4LjMpICUgNjApO1xuICAgICAgY29uc3QgeSA9IDUwICsgKGkgJSAxNCkgKiA0LjI7XG4gICAgICBjb25zdCB6ID0gLTguNSAtIChpICUgNSkgKiAzLjY7XG4gICAgICBjbHVzdGVyLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcblxuICAgICAgZm9yIChsZXQgcCA9IDA7IHAgPCAzOyBwKyspIHtcbiAgICAgICAgY29uc3QgcHVmZiA9IG5ldyBUSFJFRS5NZXNoKGNsb3VkR2VvLCBjbG91ZE1hdCk7XG4gICAgICAgIGNvbnN0IHJ4ID0gMS44ICsgKChpICsgcCkgJSAzKSAqIDAuNjU7XG4gICAgICAgIGNvbnN0IHJ5ID0gMC44NSArIChwID09PSAxID8gMC40MiA6IDApO1xuICAgICAgICBwdWZmLnNjYWxlLnNldChyeCwgcnksIHJ4ICogMC43NSk7XG4gICAgICAgIHB1ZmYucG9zaXRpb24uc2V0KChwIC0gMSkgKiAxLjQsIHAgPT09IDEgPyAwLjM1IDogMCwgMCk7XG4gICAgICAgIGNsdXN0ZXIuYWRkKHB1ZmYpO1xuICAgICAgfVxuICAgICAgdGhpcy5jbG91ZEdyb3VwLmFkZChjbHVzdGVyKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUFycm93R2VvbWV0cnkoKTogVEhSRUUuRXh0cnVkZUdlb21ldHJ5IHtcbiAgICBjb25zdCBzaGFwZSA9IG5ldyBUSFJFRS5TaGFwZSgpO1xuICAgIHNoYXBlLm1vdmVUbygwLjI4LCAwKTtcbiAgICBzaGFwZS5saW5lVG8oLTAuMTgsIDAuMjIpO1xuICAgIHNoYXBlLmxpbmVUbygtMC4wOCwgMC4wOCk7XG4gICAgc2hhcGUubGluZVRvKC0wLjI2LCAwLjA4KTtcbiAgICBzaGFwZS5saW5lVG8oLTAuMjYsIC0wLjA4KTtcbiAgICBzaGFwZS5saW5lVG8oLTAuMDgsIC0wLjA4KTtcbiAgICBzaGFwZS5saW5lVG8oLTAuMTgsIC0wLjIyKTtcbiAgICBzaGFwZS5jbG9zZVBhdGgoKTtcblxuICAgIGNvbnN0IGdlbyA9IG5ldyBUSFJFRS5FeHRydWRlR2VvbWV0cnkoc2hhcGUsIHtcbiAgICAgIGRlcHRoOiAwLjEsXG4gICAgICBiZXZlbEVuYWJsZWQ6IGZhbHNlLFxuICAgIH0pO1xuICAgIGdlby5jZW50ZXIoKTtcbiAgICByZXR1cm4gZ2VvO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFBsYXRmb3JtcyhwbGF0Zm9ybXM6IFBsYXRmb3JtRGF0YVtdLCByb29mdG9wVGV4OiBUSFJFRS5UZXh0dXJlKTogdm9pZCB7XG4gICAgY29uc3QgYm94R2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDEsIDEsIDEpO1xuICAgIGNvbnN0IGN5bEdlbyA9IG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDEsIDEsIDEsIDEyKTtcbiAgICBjb25zdCBhcnJvd0dlbyA9IHRoaXMuY3JlYXRlQXJyb3dHZW9tZXRyeSgpO1xuXG4gICAgLy8gU2hhcmVkIG1hdGVyaWFscyBwZXIgem9uZSBzbyAxMDEgcGxhdGZvcm1zIGJ1aWxkIGluc3RhbnRseSBhbmQgc3RheSBHUFUtbGlnaHRcbiAgICBjb25zdCB0b3BNYXRzID0gbmV3IE1hcDxab25lSWQsIFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsPigpO1xuICAgIGNvbnN0IGNvcm5pY2VNYXRzID0gbmV3IE1hcDxab25lSWQsIFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsPigpO1xuICAgIGNvbnN0IHpvbmVFZGdlTWF0cyA9IG5ldyBNYXA8Wm9uZUlkLCBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbD4oKTtcblxuICAgIGNvbnN0IGdldFRvcE1hdCA9ICh6OiBab25lSWQpID0+IHtcbiAgICAgIGxldCBtID0gdG9wTWF0cy5nZXQoeik7XG4gICAgICBpZiAoIW0pIHtcbiAgICAgICAgbSA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgbWFwOiByb29mdG9wVGV4LFxuICAgICAgICAgIGNvbG9yOiBQTEFURk9STV9USEVNRVt6XS50b3BUaW50LFxuICAgICAgICAgIHJvdWdobmVzczogMC42OCxcbiAgICAgICAgICBtZXRhbG5lc3M6IDAuMDgsXG4gICAgICAgIH0pO1xuICAgICAgICB0b3BNYXRzLnNldCh6LCBtKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBtO1xuICAgIH07XG5cbiAgICBjb25zdCBnZXRDb3JuaWNlTWF0ID0gKHo6IFpvbmVJZCkgPT4ge1xuICAgICAgbGV0IG0gPSBjb3JuaWNlTWF0cy5nZXQoeik7XG4gICAgICBpZiAoIW0pIHtcbiAgICAgICAgbSA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgbWFwOiByb29mdG9wVGV4LFxuICAgICAgICAgIGNvbG9yOiBQTEFURk9STV9USEVNRVt6XS5ib2R5Q29sb3IsXG4gICAgICAgICAgcm91Z2huZXNzOiAwLjc4LFxuICAgICAgICAgIG1ldGFsbmVzczogeiA9PT0gJ25lb24nIHx8IHogPT09ICdjbG91ZHMnIHx8IHogPT09ICdzcGFjZScgPyAwLjI1IDogMC4wOCxcbiAgICAgICAgfSk7XG4gICAgICAgIGNvcm5pY2VNYXRzLnNldCh6LCBtKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBtO1xuICAgIH07XG5cbiAgICBjb25zdCBnZXRab25lRWRnZU1hdCA9ICh6OiBab25lSWQpID0+IHtcbiAgICAgIGxldCBtID0gem9uZUVkZ2VNYXRzLmdldCh6KTtcbiAgICAgIGlmICghbSkge1xuICAgICAgICBtID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgICBjb2xvcjogUExBVEZPUk1fVEhFTUVbel0uZWRnZUNvbG9yLFxuICAgICAgICAgIGVtaXNzaXZlOiBQTEFURk9STV9USEVNRVt6XS5lZGdlRW1pc3NpdmUsXG4gICAgICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAuODgsXG4gICAgICAgICAgcm91Z2huZXNzOiAwLjI1LFxuICAgICAgICB9KTtcbiAgICAgICAgem9uZUVkZ2VNYXRzLnNldCh6LCBtKTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBtO1xuICAgIH07XG5cbiAgICBjb25zdCBjcEVkZ2VNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4OWJmZmI4LFxuICAgICAgZW1pc3NpdmU6IDB4MjRlNjg1LFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuMjUsXG4gICAgICByb3VnaG5lc3M6IDAuMjUsXG4gICAgfSk7XG4gICAgY29uc3QgZ29hbEVkZ2VNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZmNTgwLFxuICAgICAgZW1pc3NpdmU6IDB4ZmZiNzAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuMjUsXG4gICAgICByb3VnaG5lc3M6IDAuMjUsXG4gICAgfSk7XG4gICAgY29uc3QgbW92aW5nRWRnZU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZmU0NzgsXG4gICAgICBlbWlzc2l2ZTogMHhmZjk0MWEsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS4wNSxcbiAgICAgIHJvdWdobmVzczogMC4yNSxcbiAgICB9KTtcbiAgICBjb25zdCBtb3ZlQmFySG9yaXpNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZkMjRkLFxuICAgICAgZW1pc3NpdmU6IDB4ZmY4YzFhLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuMTUsXG4gICAgICByb3VnaG5lc3M6IDAuMyxcbiAgICB9KTtcbiAgICBjb25zdCBtb3ZlQmFyVmVydE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHg2YmZmZDQsXG4gICAgICBlbWlzc2l2ZTogMHgxNmQ5YTIsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS4xNSxcbiAgICAgIHJvdWdobmVzczogMC4zLFxuICAgIH0pO1xuICAgIGNvbnN0IGJhZGdlQmFja01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHgxMjE4MzAsXG4gICAgICByb3VnaG5lc3M6IDAuOCxcbiAgICAgIG1ldGFsbmVzczogMC4xLFxuICAgIH0pO1xuICAgIGNvbnN0IHBvbGVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZThmMGZmLFxuICAgICAgbWV0YWxuZXNzOiAwLjUsXG4gICAgICByb3VnaG5lc3M6IDAuMyxcbiAgICB9KTtcbiAgICBjb25zdCBhY01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHJvb2Z0b3BUZXgsXG4gICAgICBjb2xvcjogMHhlM2U4ZWYsXG4gICAgICByb3VnaG5lc3M6IDAuNixcbiAgICB9KTtcbiAgICBjb25zdCBzaWduUGlua01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZjVlYzQsXG4gICAgICBlbWlzc2l2ZTogMHhmZjJmYTgsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS40LFxuICAgICAgcm91Z2huZXNzOiAwLjI1LFxuICAgIH0pO1xuICAgIGNvbnN0IHNpZ25DeWFuTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDRkZjVmZixcbiAgICAgIGVtaXNzaXZlOiAweDFjZTBmZixcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjQsXG4gICAgICByb3VnaG5lc3M6IDAuMjUsXG4gICAgfSk7XG5cbiAgICBmb3IgKGNvbnN0IHAgb2YgcGxhdGZvcm1zKSB7XG4gICAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgICAgZ3JvdXAucG9zaXRpb24uc2V0KHAueCwgcC55LCAwKTtcblxuICAgICAgLy8gU3BlY2lhbCBGbG9vciAxMDAgTW9vbiBTdXJmYWNlIVxuICAgICAgaWYgKHAuaXNNb29uR29hbCkge1xuICAgICAgICB0aGlzLmJ1aWxkTW9vblN1cmZhY2UoZ3JvdXAsIHApO1xuICAgICAgICB0aGlzLmNvdXJzZUdyb3VwLmFkZChncm91cCk7XG4gICAgICAgIHRoaXMucGxhdGZvcm1WaXN1YWxzLnB1c2goeyBncm91cCwgZGF0YTogcCB9KTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGlzTW92aW5nID0gcC5tb3ZlQW1wWCA+IDAgfHwgcC5tb3ZlQW1wWSA+IDA7XG5cbiAgICAgIC8vIDEuIFRoaWNrIHRleHR1cmVkIHJvb2Z0b3AgdG9wIHNsYWIgKHRvcCBzdXJmYWNlIHN0cmljdGx5IGF0IGxvY2FsIHkgPSAwKVxuICAgICAgY29uc3Qgc2xhYiA9IG5ldyBUSFJFRS5NZXNoKGJveEdlbywgZ2V0VG9wTWF0KHAuem9uZSkpO1xuICAgICAgc2xhYi5zY2FsZS5zZXQocC53aWR0aCwgcC5oZWlnaHQsIHAuZGVwdGgpO1xuICAgICAgc2xhYi5wb3NpdGlvbi5zZXQoMCwgLXAuaGVpZ2h0ICogMC41LCAwKTtcbiAgICAgIHNsYWIuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICBzbGFiLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgZ3JvdXAuYWRkKHNsYWIpO1xuXG4gICAgICAvLyAyLiBCcmlnaHQgdW5taXN0YWthYmxlIGZyb250LXRvcCBsYW5kaW5nIHJpbSBlZGdlXG4gICAgICBjb25zdCBlZGdlTWF0ID0gcC5pc0NoZWNrcG9pbnRcbiAgICAgICAgPyBjcEVkZ2VNYXRcbiAgICAgICAgOiBwLmlzR29hbFxuICAgICAgICAgID8gZ29hbEVkZ2VNYXRcbiAgICAgICAgICA6IGlzTW92aW5nXG4gICAgICAgICAgICA/IG1vdmluZ0VkZ2VNYXRcbiAgICAgICAgICAgIDogZ2V0Wm9uZUVkZ2VNYXQocC56b25lKTtcblxuICAgICAgY29uc3QgZnJvbnRFZGdlID0gbmV3IFRIUkVFLk1lc2goYm94R2VvLCBlZGdlTWF0KTtcbiAgICAgIGZyb250RWRnZS5zY2FsZS5zZXQocC53aWR0aCArIDAuMSwgMC4xNiwgMC4yMik7XG4gICAgICBmcm9udEVkZ2UucG9zaXRpb24uc2V0KDAsIC0wLjA2LCBwLmRlcHRoICogMC41ICsgMC4wMik7XG4gICAgICBncm91cC5hZGQoZnJvbnRFZGdlKTtcblxuICAgICAgY29uc3QgdG9wU3RyaXAgPSBuZXcgVEhSRUUuTWVzaChib3hHZW8sIGVkZ2VNYXQpO1xuICAgICAgdG9wU3RyaXAuc2NhbGUuc2V0KHAud2lkdGggLSAwLjE0LCAwLjA0LCAwLjIpO1xuICAgICAgdG9wU3RyaXAucG9zaXRpb24uc2V0KDAsIDAuMDA4LCBwLmRlcHRoICogMC41IC0gMC4xOCk7XG4gICAgICBncm91cC5hZGQodG9wU3RyaXApO1xuXG4gICAgICAvLyAzLiBVbmRlcnNpZGUgY29ybmljZSBvciBtb3ZpbmctcGxhdGZvcm0gYXJyb3dzXG4gICAgICBsZXQgbGVmdEFycm93OiBUSFJFRS5NZXNoIHwgdW5kZWZpbmVkO1xuICAgICAgbGV0IGxlZnRBcnJvd01hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwgfCB1bmRlZmluZWQ7XG4gICAgICBsZXQgcmlnaHRBcnJvdzogVEhSRUUuTWVzaCB8IHVuZGVmaW5lZDtcbiAgICAgIGxldCByaWdodEFycm93TWF0OiBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCB8IHVuZGVmaW5lZDtcbiAgICAgIGxldCB1cEFycm93OiBUSFJFRS5NZXNoIHwgdW5kZWZpbmVkO1xuICAgICAgbGV0IHVwQXJyb3dNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsIHwgdW5kZWZpbmVkO1xuICAgICAgbGV0IGRvd25BcnJvdzogVEhSRUUuTWVzaCB8IHVuZGVmaW5lZDtcbiAgICAgIGxldCBkb3duQXJyb3dNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsIHwgdW5kZWZpbmVkO1xuXG4gICAgICBpZiAocC5zdGVwID09PSAwKSB7XG4gICAgICAgIGNvbnN0IGJhc2UgPSBuZXcgVEhSRUUuTWVzaChib3hHZW8sIGdldENvcm5pY2VNYXQocC56b25lKSk7XG4gICAgICAgIGJhc2Uuc2NhbGUuc2V0KHAud2lkdGggKiAwLjk0LCA4LjAsIHAuZGVwdGggKiAwLjkpO1xuICAgICAgICBiYXNlLnBvc2l0aW9uLnNldCgwLCAtcC5oZWlnaHQgLSA0LjAsIDApO1xuICAgICAgICBiYXNlLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgICAgICBncm91cC5hZGQoYmFzZSk7XG4gICAgICB9IGVsc2UgaWYgKCFpc01vdmluZykge1xuICAgICAgICBjb25zdCBjb3JuaWNlID0gbmV3IFRIUkVFLk1lc2goYm94R2VvLCBnZXRDb3JuaWNlTWF0KHAuem9uZSkpO1xuICAgICAgICBjb3JuaWNlLnNjYWxlLnNldChwLndpZHRoICogMC44OCwgMC4zNCwgcC5kZXB0aCAqIDAuODQpO1xuICAgICAgICBjb3JuaWNlLnBvc2l0aW9uLnNldCgwLCAtcC5oZWlnaHQgLSAwLjE3LCAtMC4wNCk7XG4gICAgICAgIGNvcm5pY2UuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICAgIGdyb3VwLmFkZChjb3JuaWNlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGNvbnN0IHVuZGVyQmFyID0gbmV3IFRIUkVFLk1lc2goYm94R2VvLCBwLm1vdmVBbXBZID4gMCA/IG1vdmVCYXJWZXJ0TWF0IDogbW92ZUJhckhvcml6TWF0KTtcbiAgICAgICAgdW5kZXJCYXIuc2NhbGUuc2V0KHAud2lkdGggKiAwLjc2LCAwLjIsIHAuZGVwdGggKiAwLjQ1KTtcbiAgICAgICAgdW5kZXJCYXIucG9zaXRpb24uc2V0KDAsIC1wLmhlaWdodCAtIDAuMTEsIDApO1xuICAgICAgICBncm91cC5hZGQodW5kZXJCYXIpO1xuXG4gICAgICAgIGNvbnN0IGJhZGdlQmFjayA9IG5ldyBUSFJFRS5NZXNoKGJveEdlbywgYmFkZ2VCYWNrTWF0KTtcbiAgICAgICAgYmFkZ2VCYWNrLnNjYWxlLnNldChwLndpZHRoICogMC44NiwgcC5oZWlnaHQgKiAwLjU4LCAwLjA4KTtcbiAgICAgICAgYmFkZ2VCYWNrLnBvc2l0aW9uLnNldCgwLCAtcC5oZWlnaHQgKiAwLjU2LCBwLmRlcHRoICogMC41ICsgMC4wNCk7XG4gICAgICAgIGdyb3VwLmFkZChiYWRnZUJhY2spO1xuXG4gICAgICAgIGNvbnN0IGFycm93WiA9IHAuZGVwdGggKiAwLjUgKyAwLjE1O1xuXG4gICAgICAgIGlmIChwLm1vdmVBbXBYID4gMCkge1xuICAgICAgICAgIGxlZnRBcnJvd01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgICBjb2xvcjogMHhmZmYzYTAsXG4gICAgICAgICAgICBlbWlzc2l2ZTogMHhmZmI3MDAsXG4gICAgICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS40LFxuICAgICAgICAgICAgcm91Z2huZXNzOiAwLjIsXG4gICAgICAgICAgfSk7XG4gICAgICAgICAgbGVmdEFycm93ID0gbmV3IFRIUkVFLk1lc2goYXJyb3dHZW8sIGxlZnRBcnJvd01hdCk7XG4gICAgICAgICAgbGVmdEFycm93LnJvdGF0aW9uLnogPSBNYXRoLlBJO1xuICAgICAgICAgIGxlZnRBcnJvdy5wb3NpdGlvbi5zZXQoLXAud2lkdGggKiAwLjMsIC1wLmhlaWdodCAqIDAuNTYsIGFycm93Wik7XG4gICAgICAgICAgZ3JvdXAuYWRkKGxlZnRBcnJvdyk7XG5cbiAgICAgICAgICByaWdodEFycm93TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgICAgIGNvbG9yOiAweGZmZjNhMCxcbiAgICAgICAgICAgIGVtaXNzaXZlOiAweGZmYjcwMCxcbiAgICAgICAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjQsXG4gICAgICAgICAgICByb3VnaG5lc3M6IDAuMixcbiAgICAgICAgICB9KTtcbiAgICAgICAgICByaWdodEFycm93ID0gbmV3IFRIUkVFLk1lc2goYXJyb3dHZW8sIHJpZ2h0QXJyb3dNYXQpO1xuICAgICAgICAgIHJpZ2h0QXJyb3cucG9zaXRpb24uc2V0KHAud2lkdGggKiAwLjMsIC1wLmhlaWdodCAqIDAuNTYsIGFycm93Wik7XG4gICAgICAgICAgZ3JvdXAuYWRkKHJpZ2h0QXJyb3cpO1xuICAgICAgICB9XG5cbiAgICAgICAgaWYgKHAubW92ZUFtcFkgPiAwKSB7XG4gICAgICAgICAgdXBBcnJvd01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgICBjb2xvcjogMHg5ZWZmZGYsXG4gICAgICAgICAgICBlbWlzc2l2ZTogMHgxZWYyYTgsXG4gICAgICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS41LFxuICAgICAgICAgICAgcm91Z2huZXNzOiAwLjIsXG4gICAgICAgICAgfSk7XG4gICAgICAgICAgdXBBcnJvdyA9IG5ldyBUSFJFRS5NZXNoKGFycm93R2VvLCB1cEFycm93TWF0KTtcbiAgICAgICAgICB1cEFycm93LnJvdGF0aW9uLnogPSBNYXRoLlBJICogMC41O1xuICAgICAgICAgIHVwQXJyb3cuc2NhbGUuc2V0U2NhbGFyKDAuODIpO1xuICAgICAgICAgIHVwQXJyb3cucG9zaXRpb24uc2V0KC0wLjIyLCAtcC5oZWlnaHQgKiAwLjU2LCBhcnJvd1opO1xuICAgICAgICAgIGdyb3VwLmFkZCh1cEFycm93KTtcblxuICAgICAgICAgIGRvd25BcnJvd01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgICBjb2xvcjogMHg5ZWZmZGYsXG4gICAgICAgICAgICBlbWlzc2l2ZTogMHgxZWYyYTgsXG4gICAgICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMS41LFxuICAgICAgICAgICAgcm91Z2huZXNzOiAwLjIsXG4gICAgICAgICAgfSk7XG4gICAgICAgICAgZG93bkFycm93ID0gbmV3IFRIUkVFLk1lc2goYXJyb3dHZW8sIGRvd25BcnJvd01hdCk7XG4gICAgICAgICAgZG93bkFycm93LnJvdGF0aW9uLnogPSAtTWF0aC5QSSAqIDAuNTtcbiAgICAgICAgICBkb3duQXJyb3cuc2NhbGUuc2V0U2NhbGFyKDAuODIpO1xuICAgICAgICAgIGRvd25BcnJvdy5wb3NpdGlvbi5zZXQoMC4yMiwgLXAuaGVpZ2h0ICogMC41NiwgYXJyb3daKTtcbiAgICAgICAgICBncm91cC5hZGQoZG93bkFycm93KTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyA0LiBab25lLXRoZW1lZCByb29mdG9wIHByb3BzIGF0IHRoZSBiYWNrIGVkZ2VcbiAgICAgIGlmICghcC5pc0dvYWwgJiYgIXAuaXNDaGVja3BvaW50ICYmICFpc01vdmluZykge1xuICAgICAgICBpZiAocC56b25lID09PSAnc3Vuc2V0JyAmJiBwLnN0ZXAgJSAyID09PSAxKSB7XG4gICAgICAgICAgY29uc3QgYWMgPSBuZXcgVEhSRUUuTWVzaChib3hHZW8sIGFjTWF0KTtcbiAgICAgICAgICBhYy5zY2FsZS5zZXQoMC43NSwgMC41MiwgMC40NCk7XG4gICAgICAgICAgYWMucG9zaXRpb24uc2V0KHAud2lkdGggKiAwLjI4LCAwLjI2LCAtcC5kZXB0aCAqIDAuMzQpO1xuICAgICAgICAgIGdyb3VwLmFkZChhYyk7XG4gICAgICAgIH0gZWxzZSBpZiAocC56b25lID09PSAnbmVvbicgJiYgcC5zdGVwICUgMiA9PT0gMCkge1xuICAgICAgICAgIGNvbnN0IHNpZ24gPSBuZXcgVEhSRUUuTWVzaChib3hHZW8sIHAuc3RlcCAlIDQgPT09IDAgPyBzaWduUGlua01hdCA6IHNpZ25DeWFuTWF0KTtcbiAgICAgICAgICBzaWduLnNjYWxlLnNldCgxLjIsIDAuNjIsIDAuMTQpO1xuICAgICAgICAgIHNpZ24ucG9zaXRpb24uc2V0KC1wLndpZHRoICogMC4yMiwgMC41LCAtcC5kZXB0aCAqIDAuMzgpO1xuICAgICAgICAgIGdyb3VwLmFkZChzaWduKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyA1LiBDaGVja3BvaW50IEJlYWNvbiBQb2xlIChub3JtYWwzMCBvbmx5KVxuICAgICAgbGV0IGNwTGlnaHRNZXNoOiBUSFJFRS5NZXNoIHwgdW5kZWZpbmVkO1xuICAgICAgbGV0IGNwRmxhZ01hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwgfCB1bmRlZmluZWQ7XG4gICAgICBpZiAocC5pc0NoZWNrcG9pbnQpIHtcbiAgICAgICAgY29uc3QgcG9sZSA9IG5ldyBUSFJFRS5NZXNoKGN5bEdlbywgcG9sZU1hdCk7XG4gICAgICAgIHBvbGUuc2NhbGUuc2V0KDAuMDgsIDIuMiwgMC4wOCk7XG4gICAgICAgIHBvbGUucG9zaXRpb24uc2V0KHAud2lkdGggKiAwLjM4LCAxLjEsIC0wLjg1KTtcbiAgICAgICAgZ3JvdXAuYWRkKHBvbGUpO1xuXG4gICAgICAgIGNwRmxhZ01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICAgICAgY29sb3I6IDB4ZmZkMTY2LFxuICAgICAgICAgIGVtaXNzaXZlOiAweGZmOTkwMCxcbiAgICAgICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC45LFxuICAgICAgICAgIHJvdWdobmVzczogMC4zLFxuICAgICAgICB9KTtcbiAgICAgICAgY3BMaWdodE1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuMzIsIDApLCBjcEZsYWdNYXQpO1xuICAgICAgICBjcExpZ2h0TWVzaC5wb3NpdGlvbi5zZXQocC53aWR0aCAqIDAuMzgsIDIuMzUsIC0wLjg1KTtcbiAgICAgICAgZ3JvdXAuYWRkKGNwTGlnaHRNZXNoKTtcbiAgICAgIH1cblxuICAgICAgLy8gNi4gR29hbCBTdW1taXQgUmFkaW8gVG93ZXIgKFN0ZXAgMzAgaW4gbm9ybWFsMzApXG4gICAgICBpZiAocC5pc0dvYWwpIHtcbiAgICAgICAgdGhpcy5idWlsZFN1bW1pdFJhZGlvVG93ZXIoZ3JvdXApO1xuICAgICAgfVxuXG4gICAgICB0aGlzLmNvdXJzZUdyb3VwLmFkZChncm91cCk7XG4gICAgICB0aGlzLnBsYXRmb3JtVmlzdWFscy5wdXNoKHtcbiAgICAgICAgZ3JvdXAsXG4gICAgICAgIGRhdGE6IHAsXG4gICAgICAgIGNwTGlnaHRNZXNoLFxuICAgICAgICBjcEZsYWdNYXQsXG4gICAgICAgIGxlZnRBcnJvdyxcbiAgICAgICAgbGVmdEFycm93TWF0LFxuICAgICAgICByaWdodEFycm93LFxuICAgICAgICByaWdodEFycm93TWF0LFxuICAgICAgICB1cEFycm93LFxuICAgICAgICB1cEFycm93TWF0LFxuICAgICAgICBkb3duQXJyb3csXG4gICAgICAgIGRvd25BcnJvd01hdCxcbiAgICAgIH0pO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYnVpbGRNb29uU3VyZmFjZShwYXJlbnQ6IFRIUkVFLkdyb3VwLCBwOiBQbGF0Zm9ybURhdGEpOiB2b2lkIHtcbiAgICAvLyBCcm9hZCBjdXJ2ZWQvdGVycmFjZWQgbHVuYXIgY3J1c3Qgd2l0aCB0b3AgbGFuZGluZyBzdXJmYWNlIHN0cmljdGx5IGF0IGxvY2FsIHkgPSAwXG4gICAgY29uc3QgcmVnb2xpdGhNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0aGlzLm1vb25UZXgsXG4gICAgICBjb2xvcjogMHhlOGVkZjcsXG4gICAgICByb3VnaG5lc3M6IDAuODgsXG4gICAgICBtZXRhbG5lc3M6IDAuMDQsXG4gICAgfSk7XG4gICAgY29uc3QgdW5kZXJDcnVzdE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHRoaXMubW9vblRleCxcbiAgICAgIGNvbG9yOiAweDlhYTRiZCxcbiAgICAgIHJvdWdobmVzczogMC45MixcbiAgICAgIG1ldGFsbmVzczogMC4wNSxcbiAgICB9KTtcbiAgICBjb25zdCByaW1HbG93TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGZmZjdiOCxcbiAgICAgIGVtaXNzaXZlOiAweGZmZTA2NixcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjk1LFxuICAgICAgcm91Z2huZXNzOiAwLjM1LFxuICAgIH0pO1xuXG4gICAgLy8gTWFpbiBsdW5hciBzbGFiICh0b3Agc3RyaWN0bHkgYXQgeSA9IDAsIGNvbXBhY3QgdGhpY2tuZXNzIHNvIFN0ZXAgOTkgYmVsb3cgc3RheXMgMTAwJSB2aXNpYmxlKVxuICAgIGNvbnN0IHRvcFNsYWIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkocC53aWR0aCwgcC5oZWlnaHQsIHAuZGVwdGgpLCByZWdvbGl0aE1hdCk7XG4gICAgdG9wU2xhYi5wb3NpdGlvbi5zZXQoMCwgLXAuaGVpZ2h0ICogMC41LCAwKTtcbiAgICB0b3BTbGFiLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIHBhcmVudC5hZGQodG9wU2xhYik7XG5cbiAgICAvLyBTdWJ0bGUgdGFwZXJlZCBsdW5hciB1bmRlcnNpZGUgYmV6ZWwgKG5ldmVyIG9jY2x1ZGVzIFN0ZXAgOTkgYmVsb3cpXG4gICAgY29uc3QgYmV6ZWwgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShwLndpZHRoICogMC45MiwgMC4zNiwgcC5kZXB0aCAqIDAuODYpLFxuICAgICAgdW5kZXJDcnVzdE1hdCxcbiAgICApO1xuICAgIGJlemVsLnBvc2l0aW9uLnNldCgwLCAtcC5oZWlnaHQgLSAwLjE4LCAtMC4wNSk7XG4gICAgcGFyZW50LmFkZChiZXplbCk7XG5cbiAgICAvLyBCcmlnaHQgbW9vbmJlYW0gZnJvbnQgbGFuZGluZyByaW0gc28gbGFuZGluZyBwbGFuZSB5ID0gMCBpcyB1bm1pc3Rha2FibGVcbiAgICBjb25zdCBmcm9udFJpbSA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KHAud2lkdGggKyAwLjE0LCAwLjE2LCAwLjE4KSxcbiAgICAgIHJpbUdsb3dNYXQsXG4gICAgKTtcbiAgICBmcm9udFJpbS5wb3NpdGlvbi5zZXQoMCwgLTAuMDYsIHAuZGVwdGggKiAwLjUgKyAwLjAxKTtcbiAgICBwYXJlbnQuYWRkKGZyb250UmltKTtcblxuICAgIC8vIDNEIEx1bmFyIENyYXRlcnMgKHJhaXNlZCByaW5nIHJpbXMgKyByZWNlc3NlZCBkYXJrIGNyYXRlciBiYXNpbnMpXG4gICAgY29uc3QgY3JhdGVyUmltTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGUzZTlmNSxcbiAgICAgIHJvdWdobmVzczogMC44NSxcbiAgICB9KTtcbiAgICBjb25zdCBjcmF0ZXJGbG9vck1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHg3YTgzOWMsXG4gICAgICByb3VnaG5lc3M6IDAuOTUsXG4gICAgfSk7XG5cbiAgICBjb25zdCBjcmF0ZXJzOiBBcnJheTx7IHg6IG51bWJlcjsgejogbnVtYmVyOyByOiBudW1iZXIgfT4gPSBbXG4gICAgICB7IHg6IC02LjQsIHo6IC0wLjM1LCByOiAxLjA1IH0sXG4gICAgICB7IHg6IC0zLjEsIHo6IC0wLjU1LCByOiAwLjgyIH0sXG4gICAgICB7IHg6IDEuMSwgejogLTAuNDUsIHI6IDEuMTIgfSxcbiAgICAgIHsgeDogNS44LCB6OiAtMC4zLCByOiAwLjk1IH0sXG4gICAgICB7IHg6IC00LjYsIHo6IDAuNTUsIHI6IDAuNTggfSxcbiAgICAgIHsgeDogMy4zLCB6OiAwLjU4LCByOiAwLjYyIH0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IGMgb2YgY3JhdGVycykge1xuICAgICAgY29uc3QgcmltID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoYy5yLCBjLnIgKiAwLjE2LCA4LCAyMiksIGNyYXRlclJpbU1hdCk7XG4gICAgICByaW0ucm90YXRpb24ueCA9IE1hdGguUEkgKiAwLjU7XG4gICAgICByaW0ucG9zaXRpb24uc2V0KGMueCwgMC4wNywgYy56KTtcbiAgICAgIHBhcmVudC5hZGQocmltKTtcblxuICAgICAgY29uc3QgZmxvb3IgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ2lyY2xlR2VvbWV0cnkoYy5yICogMC44NiwgMjApLCBjcmF0ZXJGbG9vck1hdCk7XG4gICAgICBmbG9vci5yb3RhdGlvbi54ID0gLU1hdGguUEkgKiAwLjU7XG4gICAgICBmbG9vci5wb3NpdGlvbi5zZXQoYy54LCAwLjAyNSwgYy56KTtcbiAgICAgIHBhcmVudC5hZGQoZmxvb3IpO1xuICAgIH1cblxuICAgIC8vIEx1bmFyIFNpZ25hbCBBbnRlbm5hICYgUHVsc2luZyBTaWduYWwgUmluZ3MgKHJpZ2h0LWJhY2sgc28gS29nYW5lIHN0YW5kcyBjbGVhbmx5IGluIGZyb250KVxuICAgIGNvbnN0IGFudGVubmFHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGFudGVubmFHcm91cC5wb3NpdGlvbi5zZXQoNS4yLCAwLCAtMS4wNSk7XG5cbiAgICBjb25zdCBtYXN0TWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGY0ZjhmZixcbiAgICAgIG1ldGFsbmVzczogMC41NSxcbiAgICAgIHJvdWdobmVzczogMC4yNSxcbiAgICB9KTtcbiAgICBjb25zdCBtYXN0ID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4xMSwgMC4yMiwgNS40LCAxMCksIG1hc3RNYXQpO1xuICAgIG1hc3QucG9zaXRpb24ueSA9IDIuNztcbiAgICBhbnRlbm5hR3JvdXAuYWRkKG1hc3QpO1xuXG4gICAgY29uc3QgZGlzaCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDEuMDUsIDE2LCAxMCwgMCwgTWF0aC5QSSAqIDIsIDAsIE1hdGguUEkgKiAwLjQ4KSxcbiAgICAgIG1hc3RNYXQsXG4gICAgKTtcbiAgICBkaXNoLnBvc2l0aW9uLnNldCgwLCA0LjksIDApO1xuICAgIGRpc2gucm90YXRpb24ueCA9IE1hdGguUEkgKiAwLjc1O1xuICAgIGFudGVubmFHcm91cC5hZGQoZGlzaCk7XG5cbiAgICBjb25zdCBvcmJNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4OWVmZmRiLFxuICAgICAgZW1pc3NpdmU6IDB4M2JmZmE4LFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDIuMixcbiAgICAgIHJvdWdobmVzczogMC4xNSxcbiAgICB9KTtcbiAgICBjb25zdCBvcmIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuU3BoZXJlR2VvbWV0cnkoMC40MiwgMTYsIDEyKSwgb3JiTWF0KTtcbiAgICBvcmIucG9zaXRpb24ueSA9IDUuNjU7XG4gICAgYW50ZW5uYUdyb3VwLmFkZChvcmIpO1xuXG4gICAgY29uc3QgcmluZ0dlbyA9IG5ldyBUSFJFRS5Ub3J1c0dlb21ldHJ5KDEuMCwgMC4wNzUsIDgsIDI4KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDM7IGkrKykge1xuICAgICAgY29uc3QgcmluZ01hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiBpICUgMiA9PT0gMCA/IDB4NWVmMmZmIDogMHg2NmZmYmEsXG4gICAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgICBvcGFjaXR5OiAwLjg1LFxuICAgICAgfSk7XG4gICAgICBjb25zdCByaW5nID0gbmV3IFRIUkVFLk1lc2gocmluZ0dlbywgcmluZ01hdCk7XG4gICAgICByaW5nLnBvc2l0aW9uLnNldCgwLCA1LjY1LCAwKTtcbiAgICAgIHJpbmcudXNlckRhdGEucGhhc2UgPSBpIC8gMztcbiAgICAgIGFudGVubmFHcm91cC5hZGQocmluZyk7XG4gICAgICB0aGlzLnN1bW1pdFJpbmdzLnB1c2gocmluZyk7XG4gICAgfVxuXG4gICAgcGFyZW50LmFkZChhbnRlbm5hR3JvdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZFN1bW1pdFJhZGlvVG93ZXIocGFyZW50OiBUSFJFRS5Hcm91cCk6IHZvaWQge1xuICAgIGNvbnN0IHRvd2VyR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0b3dlckdyb3VwLnBvc2l0aW9uLnNldCgwLCAwLCAtMS4wKTtcblxuICAgIGNvbnN0IHJlZE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZjQyNTUsXG4gICAgICBlbWlzc2l2ZTogMHg2NjBiMTUsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC40LFxuICAgICAgcm91Z2huZXNzOiAwLjM1LFxuICAgICAgbWV0YWxuZXNzOiAwLjQ1LFxuICAgIH0pO1xuICAgIGNvbnN0IHdoaXRlTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGY3ZmJmZixcbiAgICAgIHJvdWdobmVzczogMC4zLFxuICAgICAgbWV0YWxuZXNzOiAwLjQsXG4gICAgfSk7XG5cbiAgICBjb25zdCB0aWVycyA9IFtcbiAgICAgIHsgeTogMS4xLCByQm90OiAxLjM1LCByVG9wOiAwLjk1LCBoOiAyLjIsIG1hdDogcmVkTWF0IH0sXG4gICAgICB7IHk6IDMuMiwgckJvdDogMC45NSwgclRvcDogMC42MiwgaDogMi4wLCBtYXQ6IHdoaXRlTWF0IH0sXG4gICAgICB7IHk6IDUuMSwgckJvdDogMC42MiwgclRvcDogMC4zMiwgaDogMS44LCBtYXQ6IHJlZE1hdCB9LFxuICAgICAgeyB5OiA2LjgsIHJCb3Q6IDAuMjUsIHJUb3A6IDAuMSwgaDogMS42LCBtYXQ6IHdoaXRlTWF0IH0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IHQgb2YgdGllcnMpIHtcbiAgICAgIGNvbnN0IG0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSh0LnJUb3AsIHQuckJvdCwgdC5oLCA4KSwgdC5tYXQpO1xuICAgICAgbS5wb3NpdGlvbi55ID0gdC55O1xuICAgICAgdG93ZXJHcm91cC5hZGQobSk7XG4gICAgfVxuXG4gICAgY29uc3QgdGlwTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDllZmZkYixcbiAgICAgIGVtaXNzaXZlOiAweDNiZmZhOCxcbiAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAyLjAsXG4gICAgICByb3VnaG5lc3M6IDAuMTUsXG4gICAgfSk7XG4gICAgY29uc3QgdGlwT3JiID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLlNwaGVyZUdlb21ldHJ5KDAuNDIsIDE2LCAxMiksIHRpcE1hdCk7XG4gICAgdGlwT3JiLnBvc2l0aW9uLnkgPSA3Ljg1O1xuICAgIHRvd2VyR3JvdXAuYWRkKHRpcE9yYik7XG5cbiAgICBjb25zdCByaW5nR2VvID0gbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoMS4wLCAwLjA3LCA4LCAyOCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzOyBpKyspIHtcbiAgICAgIGNvbnN0IHJpbmdNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoe1xuICAgICAgICBjb2xvcjogaSAlIDIgPT09IDAgPyAweDVlZjJmZiA6IDB4NjZmZmJhLFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC44NSxcbiAgICAgIH0pO1xuICAgICAgY29uc3QgcmluZyA9IG5ldyBUSFJFRS5NZXNoKHJpbmdHZW8sIHJpbmdNYXQpO1xuICAgICAgcmluZy5wb3NpdGlvbi5zZXQoMCwgNy44NSwgMCk7XG4gICAgICByaW5nLnVzZXJEYXRhLnBoYXNlID0gaSAvIDM7XG4gICAgICB0b3dlckdyb3VwLmFkZChyaW5nKTtcbiAgICAgIHRoaXMuc3VtbWl0UmluZ3MucHVzaChyaW5nKTtcbiAgICB9XG5cbiAgICBwYXJlbnQuYWRkKHRvd2VyR3JvdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZEhvb2tzKGhvb2tzOiBIb29rRGF0YVtdKTogdm9pZCB7XG4gICAgY29uc3QgcmluZ0dlbyA9IG5ldyBUSFJFRS5Ub3J1c0dlb21ldHJ5KDAuNDIsIDAuMSwgMTAsIDIwKTtcbiAgICBjb25zdCBjb3JlR2VvID0gbmV3IFRIUkVFLk9jdGFoZWRyb25HZW9tZXRyeSgwLjI0LCAwKTtcbiAgICBjb25zdCByZXRpY2xlR2VvID0gbmV3IFRIUkVFLlRvcnVzR2VvbWV0cnkoMC43OCwgMC4wNywgOCwgMjQpO1xuICAgIGNvbnN0IGNvcmVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgICAgZW1pc3NpdmU6IDB4NDdlZWZmLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDEuNixcbiAgICAgIHJvdWdobmVzczogMC4yLFxuICAgIH0pO1xuXG4gICAgZm9yIChjb25zdCBoIG9mIGhvb2tzKSB7XG4gICAgICBjb25zdCBncm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgICAgZ3JvdXAucG9zaXRpb24uc2V0KGgueCwgaC55LCAwLjQpO1xuXG4gICAgICBjb25zdCByaW5nTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4ZmZlODc1LFxuICAgICAgICBlbWlzc2l2ZTogMHhmZmFhMDAsXG4gICAgICAgIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjIsXG4gICAgICAgIHJvdWdobmVzczogMC4yNSxcbiAgICAgICAgbWV0YWxuZXNzOiAwLjMsXG4gICAgICB9KTtcbiAgICAgIGNvbnN0IHJpbmcgPSBuZXcgVEhSRUUuTWVzaChyaW5nR2VvLCByaW5nTWF0KTtcbiAgICAgIGdyb3VwLmFkZChyaW5nKTtcblxuICAgICAgY29uc3QgY29yZSA9IG5ldyBUSFJFRS5NZXNoKGNvcmVHZW8sIGNvcmVNYXQpO1xuICAgICAgZ3JvdXAuYWRkKGNvcmUpO1xuXG4gICAgICBjb25zdCByZXRpY2xlTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICAgICAgY29sb3I6IDB4NmJmZmQ0LFxuICAgICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgICAgb3BhY2l0eTogMC4wLFxuICAgICAgfSk7XG4gICAgICBjb25zdCByZXRpY2xlID0gbmV3IFRIUkVFLk1lc2gocmV0aWNsZUdlbywgcmV0aWNsZU1hdCk7XG4gICAgICBncm91cC5hZGQocmV0aWNsZSk7XG5cbiAgICAgIHRoaXMuY291cnNlR3JvdXAuYWRkKGdyb3VwKTtcbiAgICAgIHRoaXMuaG9va1Zpc3VhbHMuc2V0KGguaWQsIHsgZ3JvdXAsIHJpbmcsIGNvcmUsIHJldGljbGUsIHJpbmdNYXQsIHJldGljbGVNYXQsIGRhdGE6IGggfSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBpbml0UGFydGljbGVzKCk6IHZvaWQge1xuICAgIGNvbnN0IGdlbyA9IG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjE0LCA2LCA2KTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDY0OyBpKyspIHtcbiAgICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweGZmZjVhOCxcbiAgICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICAgIG9wYWNpdHk6IDAuOSxcbiAgICAgIH0pO1xuICAgICAgY29uc3QgbWVzaCA9IG5ldyBUSFJFRS5NZXNoKGdlbywgbWF0KTtcbiAgICAgIG1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgdGhpcy5zY2VuZS5hZGQobWVzaCk7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgbWVzaCxcbiAgICAgICAgdng6IDAsXG4gICAgICAgIHZ5OiAwLFxuICAgICAgICB2ejogMCxcbiAgICAgICAgbGlmZTogMCxcbiAgICAgICAgbWF4TGlmZTogMC40LFxuICAgICAgICBiYXNlU2NhbGU6IDEsXG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBzcGF3bkJ1cnN0KHg6IG51bWJlciwgeTogbnVtYmVyLCBjb2xvckhleDogbnVtYmVyLCBjb3VudCA9IDEwLCBzcGVlZCA9IDQuMik6IHZvaWQge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgY291bnQ7IGkrKykge1xuICAgICAgY29uc3QgcCA9IHRoaXMucGFydGljbGVzW3RoaXMucGFydGljbGVJZHhdO1xuICAgICAgdGhpcy5wYXJ0aWNsZUlkeCA9ICh0aGlzLnBhcnRpY2xlSWR4ICsgMSkgJSB0aGlzLnBhcnRpY2xlcy5sZW5ndGg7XG5cbiAgICAgIGNvbnN0IGFuZ2xlID0gKE1hdGguUEkgKiAyICogaSkgLyBjb3VudCArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDAuNDtcbiAgICAgIGNvbnN0IHNwZCA9IHNwZWVkICogKDAuNDUgKyBNYXRoLnJhbmRvbSgpICogMC43NSk7XG4gICAgICBwLnZ4ID0gTWF0aC5jb3MoYW5nbGUpICogc3BkO1xuICAgICAgcC52eSA9IE1hdGguc2luKGFuZ2xlKSAqIHNwZCArIDEuNDtcbiAgICAgIHAudnogPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjQ7XG4gICAgICBwLm1heExpZmUgPSAwLjI4ICsgTWF0aC5yYW5kb20oKSAqIDAuMjU7XG4gICAgICBwLmxpZmUgPSBwLm1heExpZmU7XG4gICAgICBwLmJhc2VTY2FsZSA9IDAuNyArIE1hdGgucmFuZG9tKCkgKiAwLjc1O1xuXG4gICAgICBjb25zdCBtYXQgPSBwLm1lc2gubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gICAgICBtYXQuY29sb3Iuc2V0SGV4KGNvbG9ySGV4KTtcbiAgICAgIG1hdC5vcGFjaXR5ID0gMTtcbiAgICAgIHAubWVzaC5wb3NpdGlvbi5zZXQoeCwgeSwgMC43KTtcbiAgICAgIHAubWVzaC5zY2FsZS5zZXRTY2FsYXIocC5iYXNlU2NhbGUpO1xuICAgICAgcC5tZXNoLnZpc2libGUgPSB0cnVlO1xuICAgIH1cbiAgfVxuXG4gIG1hcmtDaGVja3BvaW50QWN0aXZhdGVkKHN0ZXA6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcHYgb2YgdGhpcy5wbGF0Zm9ybVZpc3VhbHMpIHtcbiAgICAgIGlmIChwdi5kYXRhLnN0ZXAgPT09IHN0ZXAgJiYgcHYuY3BGbGFnTWF0KSB7XG4gICAgICAgIHB2LmNwRmxhZ01hdC5jb2xvci5zZXRIZXgoMHg2NmZmYmEpO1xuICAgICAgICBwdi5jcEZsYWdNYXQuZW1pc3NpdmUuc2V0SGV4KDB4MTRlODg4KTtcbiAgICAgICAgcHYuY3BGbGFnTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gMS44O1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJlc2V0Q2hlY2twb2ludHMoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwdiBvZiB0aGlzLnBsYXRmb3JtVmlzdWFscykge1xuICAgICAgaWYgKHB2LmRhdGEuaXNDaGVja3BvaW50ICYmIHB2LmNwRmxhZ01hdCkge1xuICAgICAgICBwdi5jcEZsYWdNYXQuY29sb3Iuc2V0SGV4KDB4ZmZkMTY2KTtcbiAgICAgICAgcHYuY3BGbGFnTWF0LmVtaXNzaXZlLnNldEhleCgweGZmOTkwMCk7XG4gICAgICAgIHB2LmNwRmxhZ01hdC5lbWlzc2l2ZUludGVuc2l0eSA9IDAuOTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICB1cGRhdGVWaWV3cG9ydEZyYW1pbmcod2lkdGg6IG51bWJlciwgaGVpZ2h0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBhc3BlY3QgPSBNYXRoLm1heCgwLjQsIHdpZHRoIC8gTWF0aC5tYXgoMSwgaGVpZ2h0KSk7XG4gICAgdGhpcy52aWV3QXNwZWN0ID0gYXNwZWN0O1xuICAgIHRoaXMuaXNQb3J0cmFpdCA9IGFzcGVjdCA8IDAuODU7XG4gICAgdGhpcy5jYW1lcmEuYXNwZWN0ID0gYXNwZWN0O1xuXG4gICAgaWYgKHRoaXMuaXNQb3J0cmFpdCkge1xuICAgICAgdGhpcy5jYW1lcmEuZm92ID0gNTA7XG4gICAgICB0aGlzLmNhbVogPSBNYXRoLm1pbigyMy4wLCBNYXRoLm1heCgxOS41LCAxMC4yIC8gTWF0aC5tYXgoMC40NSwgYXNwZWN0KSkpO1xuICAgICAgdGhpcy5jYW1ZT2Zmc2V0ID0gMC43O1xuICAgIH0gZWxzZSBpZiAoYXNwZWN0IDwgMS4yNSkge1xuICAgICAgdGhpcy5jYW1lcmEuZm92ID0gNDg7XG4gICAgICB0aGlzLmNhbVogPSAyMi4wO1xuICAgICAgdGhpcy5jYW1ZT2Zmc2V0ID0gMS41O1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNhbWVyYS5mb3YgPSA0ODtcbiAgICAgIHRoaXMuY2FtWiA9IDIyLjY7XG4gICAgICB0aGlzLmNhbVlPZmZzZXQgPSAyLjA7XG4gICAgfVxuXG4gICAgdGhpcy5jYW1lcmEudXBkYXRlUHJvamVjdGlvbk1hdHJpeCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBzYW1wbGVBbHRpdHVkZVBhbGV0dGUoYWx0aXR1ZGVUOiBudW1iZXIpOiB7IHBhbEE6IFpvbmVQYWxldHRlOyBwYWxCOiBab25lUGFsZXR0ZTsgYmxlbmQ6IG51bWJlciB9IHtcbiAgICBpZiAodGhpcy5tb2RlID09PSAnbm9ybWFsMzAnKSB7XG4gICAgICBjb25zdCBzY2FsZWQgPSBhbHRpdHVkZVQgKiAoWk9ORV9QQUxFVFRFU18zMC5sZW5ndGggLSAxKTtcbiAgICAgIGNvbnN0IGlkeEEgPSBNYXRoLm1pbihaT05FX1BBTEVUVEVTXzMwLmxlbmd0aCAtIDIsIE1hdGguZmxvb3Ioc2NhbGVkKSk7XG4gICAgICByZXR1cm4ge1xuICAgICAgICBwYWxBOiBaT05FX1BBTEVUVEVTXzMwW2lkeEFdLFxuICAgICAgICBwYWxCOiBaT05FX1BBTEVUVEVTXzMwW2lkeEEgKyAxXSxcbiAgICAgICAgYmxlbmQ6IHNjYWxlZCAtIGlkeEEsXG4gICAgICB9O1xuICAgIH1cblxuICAgIGNvbnN0IHN0b3BzID0gQ0hBTExFTkdFXzEwMF9QQUxFVFRFUztcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0b3BzLmxlbmd0aCAtIDE7IGkrKykge1xuICAgICAgaWYgKGFsdGl0dWRlVCA8PSBzdG9wc1tpICsgMV0udCkge1xuICAgICAgICBjb25zdCBzcGFuID0gTWF0aC5tYXgoMWUtNCwgc3RvcHNbaSArIDFdLnQgLSBzdG9wc1tpXS50KTtcbiAgICAgICAgY29uc3QgYmxlbmQgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKGFsdGl0dWRlVCAtIHN0b3BzW2ldLnQpIC8gc3BhbiwgMCwgMSk7XG4gICAgICAgIHJldHVybiB7IHBhbEE6IHN0b3BzW2ldLCBwYWxCOiBzdG9wc1tpICsgMV0sIGJsZW5kIH07XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiB7XG4gICAgICBwYWxBOiBzdG9wc1tzdG9wcy5sZW5ndGggLSAyXSxcbiAgICAgIHBhbEI6IHN0b3BzW3N0b3BzLmxlbmd0aCAtIDFdLFxuICAgICAgYmxlbmQ6IDEsXG4gICAgfTtcbiAgfVxuXG4gIHN5bmMoXG4gICAgZHQ6IG51bWJlcixcbiAgICB0aW1lOiBudW1iZXIsXG4gICAgcGxheWVyOiBQbGF5ZXJTdGF0ZSxcbiAgICBwbGF0Zm9ybXM6IFBsYXRmb3JtRGF0YVtdLFxuICAgIHRhcmdldEhvb2s6IEhvb2tEYXRhIHwgbnVsbCxcbiAgICBhY3RpdmVIb29rOiBIb29rRGF0YSB8IG51bGwsXG4gICAgaXNUaXRsZTogYm9vbGVhbixcbiAgICBpc0Zyb3plbiA9IGZhbHNlLFxuICAgIG1pbkZsb29yWSA9IDAsXG4gICk6IHZvaWQge1xuICAgIC8vIDEuIFVwZGF0ZSBwbGF0Zm9ybSBtZXNoZXMsIGRpcmVjdGlvbmFsIGFycm93cyAmIGNoZWNrcG9pbnQgY3J5c3RhbHNcbiAgICBjb25zdCBwdWxzZVdhdmUgPSAwLjEgKiBNYXRoLnNpbih0aW1lICogOC4wKTtcbiAgICBmb3IgKGNvbnN0IHB2IG9mIHRoaXMucGxhdGZvcm1WaXN1YWxzKSB7XG4gICAgICBwdi5ncm91cC5wb3NpdGlvbi54ID0gcHYuZGF0YS54O1xuICAgICAgcHYuZ3JvdXAucG9zaXRpb24ueSA9IHB2LmRhdGEueTtcblxuICAgICAgaWYgKHB2LmxlZnRBcnJvdyAmJiBwdi5sZWZ0QXJyb3dNYXQgJiYgcHYucmlnaHRBcnJvdyAmJiBwdi5yaWdodEFycm93TWF0KSB7XG4gICAgICAgIGNvbnN0IG1vdmluZ1JpZ2h0ID0gcHYuZGF0YS52eCA+IDAuMDg7XG4gICAgICAgIGNvbnN0IG1vdmluZ0xlZnQgPSBwdi5kYXRhLnZ4IDwgLTAuMDg7XG4gICAgICAgIHB2LnJpZ2h0QXJyb3dNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSBtb3ZpbmdSaWdodCA/IDIuMSA6IDAuMjU7XG4gICAgICAgIHB2LnJpZ2h0QXJyb3dNYXQuY29sb3Iuc2V0SGV4KG1vdmluZ1JpZ2h0ID8gMHhmZmY4YjAgOiAweDcwNjg1NSk7XG4gICAgICAgIHB2LnJpZ2h0QXJyb3cuc2NhbGUuc2V0U2NhbGFyKG1vdmluZ1JpZ2h0ID8gMS4xNiArIHB1bHNlV2F2ZSA6IDAuNzgpO1xuXG4gICAgICAgIHB2LmxlZnRBcnJvd01hdC5lbWlzc2l2ZUludGVuc2l0eSA9IG1vdmluZ0xlZnQgPyAyLjEgOiAwLjI1O1xuICAgICAgICBwdi5sZWZ0QXJyb3dNYXQuY29sb3Iuc2V0SGV4KG1vdmluZ0xlZnQgPyAweGZmZjhiMCA6IDB4NzA2ODU1KTtcbiAgICAgICAgcHYubGVmdEFycm93LnNjYWxlLnNldFNjYWxhcihtb3ZpbmdMZWZ0ID8gMS4xNiArIHB1bHNlV2F2ZSA6IDAuNzgpO1xuICAgICAgfVxuXG4gICAgICBpZiAocHYudXBBcnJvdyAmJiBwdi51cEFycm93TWF0ICYmIHB2LmRvd25BcnJvdyAmJiBwdi5kb3duQXJyb3dNYXQpIHtcbiAgICAgICAgY29uc3QgbW92aW5nVXAgPSBwdi5kYXRhLnZ5ID4gMC4wNDtcbiAgICAgICAgY29uc3QgbW92aW5nRG93biA9IHB2LmRhdGEudnkgPCAtMC4wNDtcbiAgICAgICAgcHYudXBBcnJvd01hdC5lbWlzc2l2ZUludGVuc2l0eSA9IG1vdmluZ1VwID8gMi4yIDogMC4yNTtcbiAgICAgICAgcHYudXBBcnJvd01hdC5jb2xvci5zZXRIZXgobW92aW5nVXAgPyAweDhjZmZkYSA6IDB4NDU2YjYwKTtcbiAgICAgICAgcHYudXBBcnJvdy5zY2FsZS5zZXRTY2FsYXIobW92aW5nVXAgPyAwLjk2ICsgcHVsc2VXYXZlICogMC44IDogMC42Nik7XG5cbiAgICAgICAgcHYuZG93bkFycm93TWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gbW92aW5nRG93biA/IDIuMiA6IDAuMjU7XG4gICAgICAgIHB2LmRvd25BcnJvd01hdC5jb2xvci5zZXRIZXgobW92aW5nRG93biA/IDB4ZmZjNjZlIDogMHg2YjVhNDUpO1xuICAgICAgICBwdi5kb3duQXJyb3dNYXQuZW1pc3NpdmUuc2V0SGV4KG1vdmluZ0Rvd24gPyAweGZmOGMxYSA6IDB4MWVmMmE4KTtcbiAgICAgICAgcHYuZG93bkFycm93LnNjYWxlLnNldFNjYWxhcihtb3ZpbmdEb3duID8gMC45NiArIHB1bHNlV2F2ZSAqIDAuOCA6IDAuNjYpO1xuICAgICAgfVxuXG4gICAgICBpZiAocHYuY3BMaWdodE1lc2gpIHtcbiAgICAgICAgcHYuY3BMaWdodE1lc2gucm90YXRpb24ueSA9IHRpbWUgKiAyLjI7XG4gICAgICAgIHB2LmNwTGlnaHRNZXNoLnBvc2l0aW9uLnkgPSAyLjM1ICsgTWF0aC5zaW4odGltZSAqIDMuNSkgKiAwLjE0O1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDIuIFVwZGF0ZSBLb2dhbmUgc3ByaXRlIHRyYW5zZm9ybVxuICAgIHRoaXMucGxheWVyR3JvdXAucG9zaXRpb24uc2V0KHBsYXllci54LCBwbGF5ZXIueSwgMCk7XG4gICAgY29uc3Qgc3ggPSBwbGF5ZXIuZmFjaW5nICogcGxheWVyLnNxdWFzaFg7XG4gICAgY29uc3Qgc3kgPSBwbGF5ZXIuc3F1YXNoWTtcbiAgICB0aGlzLnBsYXllck1lc2guc2NhbGUuc2V0KHN4LCBzeSwgMSk7XG4gICAgdGhpcy5wbGF5ZXJNZXNoLnBvc2l0aW9uLnkgPSAxLjM2ICogc3k7XG5cbiAgICBjb25zdCB0YXJnZXRUaWx0ID0gaXNGcm96ZW5cbiAgICAgID8gMFxuICAgICAgOiBwbGF5ZXIub25Hcm91bmRcbiAgICAgICAgPyBNYXRoLnNpbih0aW1lICogMTApICogKE1hdGguYWJzKHBsYXllci52eCkgPiAwLjUgPyAwLjA1IDogMC4wMTIpXG4gICAgICAgIDogVEhSRUUuTWF0aFV0aWxzLmNsYW1wKC1wbGF5ZXIudnggKiAwLjAyMiwgLTAuMTgsIDAuMTgpO1xuICAgIHRoaXMucGxheWVyTWVzaC5yb3RhdGlvbi56ID0gaXNGcm96ZW5cbiAgICAgID8gMFxuICAgICAgOiBUSFJFRS5NYXRoVXRpbHMubGVycCh0aGlzLnBsYXllck1lc2gucm90YXRpb24ueiwgdGFyZ2V0VGlsdCwgTWF0aC5taW4oMSwgZHQgKiAxNCkpO1xuXG4gICAgLy8gMy4gUHJvamVjdCBncm91bmRlZCBjb250YWN0IHNoYWRvdyBvbnRvIG5lYXJlc3QgcGxhdGZvcm0gZGlyZWN0bHkgYmVsb3cgS29nYW5lXG4gICAgbGV0IHNoYWRvd1kgPSAtOTk5O1xuICAgIGZvciAoY29uc3QgcCBvZiBwbGF0Zm9ybXMpIHtcbiAgICAgIGlmIChcbiAgICAgICAgcGxheWVyLnggPj0gcC54IC0gcC53aWR0aCAqIDAuNTIgJiZcbiAgICAgICAgcGxheWVyLnggPD0gcC54ICsgcC53aWR0aCAqIDAuNTIgJiZcbiAgICAgICAgcC55IDw9IHBsYXllci55ICsgMC4xNSAmJlxuICAgICAgICBwLnkgPiBzaGFkb3dZXG4gICAgICApIHtcbiAgICAgICAgc2hhZG93WSA9IHAueTtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKHNoYWRvd1kgPiAtOTAwICYmIHBsYXllci55IC0gc2hhZG93WSA8IDguNSkge1xuICAgICAgY29uc3QgaEFib3ZlID0gTWF0aC5tYXgoMCwgcGxheWVyLnkgLSBzaGFkb3dZKTtcbiAgICAgIGNvbnN0IHNjYWxlID0gTWF0aC5tYXgoMC4zNSwgMS4wIC0gaEFib3ZlICogMC4wOSk7XG4gICAgICB0aGlzLmNvbnRhY3RTaGFkb3cudmlzaWJsZSA9IHRydWU7XG4gICAgICB0aGlzLmNvbnRhY3RTaGFkb3cucG9zaXRpb24uc2V0KHBsYXllci54LCBzaGFkb3dZICsgMC4wMywgMC40NSk7XG4gICAgICB0aGlzLmNvbnRhY3RTaGFkb3cuc2NhbGUuc2V0KHNjYWxlLCAxLCBzY2FsZSk7XG4gICAgICB0aGlzLmNvbnRhY3RTaGFkb3dNYXQudW5pZm9ybXMudU9wYWNpdHkudmFsdWUgPSBNYXRoLm1heCgwLjE0LCAwLjU4IC0gaEFib3ZlICogMC4wNTUpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmNvbnRhY3RTaGFkb3cudmlzaWJsZSA9IGZhbHNlO1xuICAgIH1cblxuICAgIC8vIDQuIFVwZGF0ZSBIb29rcyAmIFByZS1IaWdobGlnaHQgVGFyZ2V0IFJldGljbGVcbiAgICBmb3IgKGNvbnN0IFtpZCwgaHZdIG9mIHRoaXMuaG9va1Zpc3VhbHMpIHtcbiAgICAgIGNvbnN0IGlzVGFyZ2V0ZWQgPSB0YXJnZXRIb29rICE9PSBudWxsICYmIHRhcmdldEhvb2suaWQgPT09IGlkO1xuICAgICAgY29uc3QgaXNBY3RpdmUgPSBhY3RpdmVIb29rICE9PSBudWxsICYmIGFjdGl2ZUhvb2suaWQgPT09IGlkO1xuXG4gICAgICBodi5jb3JlLnJvdGF0aW9uLnkgPSB0aW1lICogMi44ICsgaWQ7XG4gICAgICBodi5jb3JlLnJvdGF0aW9uLnggPSB0aW1lICogMS42O1xuICAgICAgaHYucmluZy5yb3RhdGlvbi56ID0gdGltZSAqIChpc1RhcmdldGVkIHx8IGlzQWN0aXZlID8gMy44IDogMS4xKTtcblxuICAgICAgaWYgKGlzVGFyZ2V0ZWQgfHwgaXNBY3RpdmUpIHtcbiAgICAgICAgY29uc3QgcHVsc2UgPSAxLjMgKyBNYXRoLnNpbih0aW1lICogMTIpICogMC4xNDtcbiAgICAgICAgaHYuZ3JvdXAuc2NhbGUuc2V0U2NhbGFyKHB1bHNlKTtcbiAgICAgICAgaHYucmluZ01hdC5lbWlzc2l2ZS5zZXRIZXgoMHg0NWZmY2IpO1xuICAgICAgICBodi5yaW5nTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gMi4wO1xuICAgICAgICBodi5yZXRpY2xlTWF0Lm9wYWNpdHkgPSAwLjk1O1xuICAgICAgICBodi5yZXRpY2xlLnJvdGF0aW9uLnogPSAtdGltZSAqIDQuNTtcbiAgICAgICAgaHYucmV0aWNsZS5zY2FsZS5zZXRTY2FsYXIoMS4wICsgTWF0aC5zaW4odGltZSAqIDEwKSAqIDAuMSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBodi5ncm91cC5zY2FsZS5zZXRTY2FsYXIoMS4wKTtcbiAgICAgICAgaHYucmluZ01hdC5lbWlzc2l2ZS5zZXRIZXgoMHhmZmFhMDApO1xuICAgICAgICBodi5yaW5nTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gMS4xO1xuICAgICAgICBodi5yZXRpY2xlTWF0Lm9wYWNpdHkgPSAwLjA7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNS4gVXBkYXRlIEFjdGl2ZSBXaXJlIFJvcGUgJiBBaW0gR3VpZGUgTGluZVxuICAgIGNvbnN0IGhhbmRYID0gcGxheWVyLnggKyBwbGF5ZXIuZmFjaW5nICogMC42O1xuICAgIGNvbnN0IGhhbmRZID0gcGxheWVyLnkgKyAxLjY1O1xuXG4gICAgaWYgKHBsYXllci53aXJlQWN0aXZlICYmIGFjdGl2ZUhvb2spIHtcbiAgICAgIGNvbnN0IGR4ID0gYWN0aXZlSG9vay54IC0gaGFuZFg7XG4gICAgICBjb25zdCBkeSA9IGFjdGl2ZUhvb2sueSAtIGhhbmRZO1xuICAgICAgY29uc3QgbGVuID0gTWF0aC5oeXBvdChkeCwgZHkpO1xuICAgICAgaWYgKGxlbiA+IDAuMDUpIHtcbiAgICAgICAgdGhpcy53aXJlUm9wZU1lc2gudmlzaWJsZSA9IHRydWU7XG4gICAgICAgIHRoaXMud2lyZVJvcGVNZXNoLnBvc2l0aW9uLnNldChcbiAgICAgICAgICAoaGFuZFggKyBhY3RpdmVIb29rLngpICogMC41LFxuICAgICAgICAgIChoYW5kWSArIGFjdGl2ZUhvb2sueSkgKiAwLjUsXG4gICAgICAgICAgMC41LFxuICAgICAgICApO1xuICAgICAgICB0aGlzLndpcmVSb3BlTWVzaC5zY2FsZS5zZXQoMSwgbGVuLCAxKTtcbiAgICAgICAgdGhpcy53aXJlUm9wZU1lc2gucm90YXRpb24ueiA9IE1hdGguYXRhbjIoZHksIGR4KSAtIE1hdGguUEkgKiAwLjU7XG4gICAgICB9XG4gICAgICB0aGlzLmFpbUd1aWRlTGluZS52aXNpYmxlID0gZmFsc2U7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMud2lyZVJvcGVNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICAgIGlmICghaXNUaXRsZSAmJiB0YXJnZXRIb29rICYmIHBsYXllci53aXJlUmVhZHkgJiYgIXBsYXllci5vbkdyb3VuZCkge1xuICAgICAgICBjb25zdCBwb3NBdHRyID0gdGhpcy5haW1HdWlkZUdlby5nZXRBdHRyaWJ1dGUoJ3Bvc2l0aW9uJykgYXMgVEhSRUUuQnVmZmVyQXR0cmlidXRlO1xuICAgICAgICBwb3NBdHRyLnNldFhZWigwLCBoYW5kWCwgaGFuZFksIDAuNSk7XG4gICAgICAgIHBvc0F0dHIuc2V0WFlaKDEsIHRhcmdldEhvb2sueCwgdGFyZ2V0SG9vay55LCAwLjUpO1xuICAgICAgICBwb3NBdHRyLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICAgICAgdGhpcy5haW1HdWlkZUxpbmUudmlzaWJsZSA9IHRydWU7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLmFpbUd1aWRlTGluZS52aXNpYmxlID0gZmFsc2U7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gNi4gQW5pbWF0ZSBTdW1taXQgUmFkaW8gLyBMdW5hciBTaWduYWwgUmluZ3NcbiAgICBmb3IgKGNvbnN0IHJpbmcgb2YgdGhpcy5zdW1taXRSaW5ncykge1xuICAgICAgY29uc3QgcCA9ICh0aW1lICogMC42NSArIChyaW5nLnVzZXJEYXRhLnBoYXNlIGFzIG51bWJlcikpICUgMS4wO1xuICAgICAgY29uc3QgcyA9IDAuNSArIHAgKiAzLjg7XG4gICAgICByaW5nLnNjYWxlLnNldFNjYWxhcihzKTtcbiAgICAgIGNvbnN0IG1hdCA9IHJpbmcubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWw7XG4gICAgICBtYXQub3BhY2l0eSA9ICgxLjAgLSBwKSAqIDAuODU7XG4gICAgfVxuXG4gICAgLy8gNy4gU21vb3RoIENhbWVyYSBUcmFja2luZ1xuICAgIGxldCBuZXh0UGxhdDogUGxhdGZvcm1EYXRhIHwgbnVsbCA9IG51bGw7XG4gICAgZm9yIChjb25zdCBwIG9mIHBsYXRmb3Jtcykge1xuICAgICAgaWYgKHAuYmFzZVkgPiBwbGF5ZXIueSArIDAuNDUpIHtcbiAgICAgICAgbmV4dFBsYXQgPSBwO1xuICAgICAgICBicmVhaztcbiAgICAgIH1cbiAgICB9XG4gICAgY29uc3QgbmV4dFJlZlggPSBuZXh0UGxhdCA/IG5leHRQbGF0LmJhc2VYICogMC42NSArIG5leHRQbGF0LnggKiAwLjM1IDogcGxheWVyLng7XG5cbiAgICBsZXQgdGFyZ2V0Q2FtWDogbnVtYmVyO1xuICAgIGxldCB0YXJnZXRDYW1ZOiBudW1iZXI7XG5cbiAgICBpZiAoaXNUaXRsZSkge1xuICAgICAgdGFyZ2V0Q2FtWCA9IE1hdGguc2luKHRpbWUgKiAwLjM1KSAqIDIuMjtcbiAgICAgIHRhcmdldENhbVkgPSAzLjUgKyBNYXRoLnNpbih0aW1lICogMC40NSkgKiAwLjU7XG4gICAgfSBlbHNlIHtcbiAgICAgIGlmICh0aGlzLmlzUG9ydHJhaXQpIHtcbiAgICAgICAgY29uc3QgbG9va0FoZWFkID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKChuZXh0UmVmWCAtIHBsYXllci54KSAqIDAuMjgsIC0yLjIsIDIuMik7XG4gICAgICAgIGNvbnN0IHBvcnRyYWl0Qm91bmQgPSBTVEFHRV9IQUxGX1dJRFRIIC0gMi42O1xuICAgICAgICB0YXJnZXRDYW1YID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHBsYXllci54ICsgbG9va0FoZWFkLCAtcG9ydHJhaXRCb3VuZCwgcG9ydHJhaXRCb3VuZCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBsb29rQWhlYWQgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKG5leHRSZWZYIC0gcGxheWVyLngpICogMC4xNCwgLTEuOCwgMS44KTtcbiAgICAgICAgY29uc3QgbWF4UGFuID0gdGhpcy52aWV3QXNwZWN0ID49IDEuNTUgPyA0LjQgOiA2Ljg7XG4gICAgICAgIHRhcmdldENhbVggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAocGxheWVyLnggKiAwLjQ4ICsgbG9va0FoZWFkLCAtbWF4UGFuLCBtYXhQYW4pO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5tb2RlID09PSAnY2hhbGxlbmdlMTAwJykge1xuICAgICAgICAvLyBBbmNob3IgY2FtZXJhIHRvIGhpZ2hlc3QgbGFuZGVkIGZsb29yICh3aXRoIHVwd2FyZCBmb2xsb3cgb24gYmlnIHdpcmUgbGVhcHMpIGFuZCBORVZFUiBtb3ZlIGRvd25cbiAgICAgICAgY29uc3QgYW5jaG9yWSA9IE1hdGgubWF4KDIuNiwgbWluRmxvb3JZICsgdGhpcy5jYW1ZT2Zmc2V0KTtcbiAgICAgICAgY29uc3QgYWlyQm9vc3QgPSBNYXRoLm1heCgwLCBwbGF5ZXIueSAtIChtaW5GbG9vclkgKyAzLjApKTtcbiAgICAgICAgdGFyZ2V0Q2FtWSA9IE1hdGgubWF4KGFuY2hvclksIGFuY2hvclkgKyBhaXJCb29zdCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0YXJnZXRDYW1ZID0gTWF0aC5tYXgoMi42LCBwbGF5ZXIueSArIHRoaXMuY2FtWU9mZnNldCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3Qgc21vb3RoWCA9IE1hdGgubWluKDEsIGR0ICogKHRoaXMuaXNQb3J0cmFpdCA/IDUuMiA6IDQuNSkpO1xuICAgIGNvbnN0IHNtb290aFkgPSBNYXRoLm1pbigxLCBkdCAqIDYuNSk7XG4gICAgdGhpcy5jYW1YID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAodGhpcy5jYW1YLCB0YXJnZXRDYW1YLCBzbW9vdGhYKTtcblxuICAgIGlmICghaXNUaXRsZSAmJiB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UxMDAnKSB7XG4gICAgICBjb25zdCBuZXh0Q2FtWSA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKHRoaXMuY2FtWSwgdGFyZ2V0Q2FtWSwgc21vb3RoWSk7XG4gICAgICB0aGlzLmNhbVkgPSBNYXRoLm1heCh0aGlzLmNhbVksIG5leHRDYW1ZKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jYW1ZID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAodGhpcy5jYW1ZLCB0YXJnZXRDYW1ZLCBzbW9vdGhZKTtcbiAgICB9XG5cbiAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5zZXQodGhpcy5jYW1YLCB0aGlzLmNhbVkgKyAyLjgsIHRoaXMuY2FtWik7XG4gICAgdGhpcy5jYW1lcmEubG9va0F0KHRoaXMuY2FtWCwgdGhpcy5jYW1ZICsgMC40LCAwKTtcblxuICAgIC8vIEtlZXAgc2t5IGRvbWUgJiBzaGFkb3cgZnJ1c3R1bSBjZW50ZXJlZCBvbiBjYW1lcmFcbiAgICB0aGlzLnNreU1lc2gucG9zaXRpb24uc2V0KHRoaXMuY2FtWCwgdGhpcy5jYW1ZLCAwKTtcbiAgICB0aGlzLnN1bkxpZ2h0LnBvc2l0aW9uLnNldCh0aGlzLmNhbVggKyAxNCwgdGhpcy5jYW1ZICsgMjIsIDE4KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnRhcmdldC5wb3NpdGlvbi5zZXQodGhpcy5jYW1YLCB0aGlzLmNhbVksIDApO1xuICAgIHRoaXMuc3VuTGlnaHQudGFyZ2V0LnVwZGF0ZU1hdHJpeFdvcmxkKCk7XG5cbiAgICAvLyBWZXJ0aWNhbCBwYXJhbGxheCBzaGlmdCBmb3IgZGlzdGFudCBjaXR5ICYgZ2VudGxlIGNsb3VkIGRyaWZ0XG4gICAgdGhpcy5wYXJhbGxheE1pZEdyb3VwLnBvc2l0aW9uLnkgPSB0aGlzLmNhbVkgKiAwLjI0O1xuICAgIHRoaXMucGFyYWxsYXhGYXJHcm91cC5wb3NpdGlvbi55ID0gdGhpcy5jYW1ZICogMC40NjtcbiAgICB0aGlzLmNsb3VkR3JvdXAucG9zaXRpb24ueCA9IE1hdGguc2luKHRpbWUgKiAwLjE0KSAqIDEuODtcblxuICAgIC8vIDguIEFsdGl0dWRlLURyaXZlbiBTa3ksIExpZ2h0aW5nLCBTdGFycywgU3VuLCBNb29uICYgQmx1ZSBFYXJ0aFxuICAgIGNvbnN0IGFsdGl0dWRlVCA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh0aGlzLmNhbVkgLyBNYXRoLm1heCgxLCB0aGlzLm1heENvdXJzZVkpLCAwLCAxKTtcbiAgICBjb25zdCB7IHBhbEEsIHBhbEIsIGJsZW5kIH0gPSB0aGlzLnNhbXBsZUFsdGl0dWRlUGFsZXR0ZShhbHRpdHVkZVQpO1xuXG4gICAgdGhpcy50bXBDb2xvckEuY29weShwYWxBLnplbml0aCkubGVycChwYWxCLnplbml0aCwgYmxlbmQpO1xuICAgIHRoaXMudG1wQ29sb3JCLmNvcHkocGFsQS5ob3Jpem9uKS5sZXJwKHBhbEIuaG9yaXpvbiwgYmxlbmQpO1xuICAgIHRoaXMudG1wQ29sb3JDLmNvcHkocGFsQS5ncm91bmQpLmxlcnAocGFsQi5ncm91bmQsIGJsZW5kKTtcblxuICAgIHRoaXMuc2t5TWF0LnVuaWZvcm1zLnVaZW5pdGgudmFsdWUuY29weSh0aGlzLnRtcENvbG9yQSk7XG4gICAgdGhpcy5za3lNYXQudW5pZm9ybXMudUhvcml6b24udmFsdWUuY29weSh0aGlzLnRtcENvbG9yQik7XG4gICAgdGhpcy5za3lNYXQudW5pZm9ybXMudUdyb3VuZC52YWx1ZS5jb3B5KHRoaXMudG1wQ29sb3JDKTtcbiAgICB0aGlzLmZvZy5jb2xvci5jb3B5KHRoaXMudG1wQ29sb3JCKTtcbiAgICB0aGlzLmZvZy5kZW5zaXR5ID0gdGhpcy5tb2RlID09PSAnY2hhbGxlbmdlMTAwJyAmJiBhbHRpdHVkZVQgPiAwLjY1ID8gMC4wMDIyIDogMC4wMDU1O1xuXG4gICAgdGhpcy5oZW1pTGlnaHQuY29sb3IuY29weShwYWxBLmhlbWlTa3kpLmxlcnAocGFsQi5oZW1pU2t5LCBibGVuZCk7XG4gICAgdGhpcy5oZW1pTGlnaHQuZ3JvdW5kQ29sb3IuY29weShwYWxBLmhlbWlHcm91bmQpLmxlcnAocGFsQi5oZW1pR3JvdW5kLCBibGVuZCk7XG4gICAgdGhpcy5oZW1pTGlnaHQuaW50ZW5zaXR5ID0gVEhSRUUuTWF0aFV0aWxzLmxlcnAocGFsQS5oZW1pSW50ZW5zaXR5LCBwYWxCLmhlbWlJbnRlbnNpdHksIGJsZW5kKTtcblxuICAgIHRoaXMuc3VuTGlnaHQuY29sb3IuY29weShwYWxBLnN1bkNvbG9yKS5sZXJwKHBhbEIuc3VuQ29sb3IsIGJsZW5kKTtcbiAgICB0aGlzLnN1bkxpZ2h0LmludGVuc2l0eSA9IFRIUkVFLk1hdGhVdGlscy5sZXJwKHBhbEEuc3VuSW50ZW5zaXR5LCBwYWxCLnN1bkludGVuc2l0eSwgYmxlbmQpO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ25vcm1hbDMwJykge1xuICAgICAgKHRoaXMuc3VuRGlzYy5tYXRlcmlhbCBhcyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCkub3BhY2l0eSA9XG4gICAgICAgIE1hdGgubWF4KDAsIDEgLSBhbHRpdHVkZVQgKiAzLjIpICogMC45MjtcbiAgICAgIHRoaXMuc3VuRGlzYy5wb3NpdGlvbi55ID0gdGhpcy5jYW1ZICsgNiAtIGFsdGl0dWRlVCAqIDEwO1xuXG4gICAgICBjb25zdCBtb29uVmlzID1cbiAgICAgICAgYWx0aXR1ZGVUID4gMC4zNSAmJiBhbHRpdHVkZVQgPCAwLjg1XG4gICAgICAgICAgPyBNYXRoLnNpbigoKGFsdGl0dWRlVCAtIDAuMzUpIC8gMC41KSAqIE1hdGguUEkpXG4gICAgICAgICAgOiAwO1xuICAgICAgKHRoaXMubW9vbkRpc2MubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwpLm9wYWNpdHkgPSBtb29uVmlzICogMC45NTtcbiAgICAgIHRoaXMubW9vbkRpc2MucG9zaXRpb24ueSA9IHRoaXMuY2FtWSArIDEwO1xuXG4gICAgICBjb25zdCBzdGFyVmlzID1cbiAgICAgICAgYWx0aXR1ZGVUID4gMC4yMiAmJiBhbHRpdHVkZVQgPCAwLjg4XG4gICAgICAgICAgPyBNYXRoLnNpbigoKGFsdGl0dWRlVCAtIDAuMjIpIC8gMC42NikgKiBNYXRoLlBJKVxuICAgICAgICAgIDogMDtcbiAgICAgIHRoaXMuc3Rhck1hdC5vcGFjaXR5ID0gc3RhclZpcyAqICgwLjc4ICsgTWF0aC5zaW4odGltZSAqIDMuMCkgKiAwLjE1KTtcblxuICAgICAgdGhpcy5lYXJ0aEdyb3VwLnZpc2libGUgPSBmYWxzZTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gMTAwIENoYWxsZW5nZSBjZWxlc3RpYWwgY2hvcmVvZ3JhcGh5OlxuICAgICAgLy8gU3Vuc2V0IHN1biBuZWFyIGdyb3VuZCAoY2FtWSAwLi4yMilcbiAgICAgIGNvbnN0IHN1bkFscGhhID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKDEgLSB0aGlzLmNhbVkgLyAyNCwgMCwgMSk7XG4gICAgICAodGhpcy5zdW5EaXNjLm1hdGVyaWFsIGFzIFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKS5vcGFjaXR5ID0gc3VuQWxwaGEgKiAwLjkyO1xuICAgICAgdGhpcy5zdW5EaXNjLnBvc2l0aW9uLnkgPSB0aGlzLmNhbVkgKyA2IC0gKDEgLSBzdW5BbHBoYSkgKiAxMDtcblxuICAgICAgLy8gRGlzdGFudCBjcmVzY2VudC9mdWxsIG1vb24gZGlzYyBkdXJpbmcgY2l0eS1uaWdodCAoY2FtWSAyNS4uNjIpLCBoaWRkZW4gb25jZSBhcHByb2FjaGluZyBzcGFjZVxuICAgICAgY29uc3QgY2l0eU1vb25WaXMgPVxuICAgICAgICB0aGlzLmNhbVkgPiAyNSAmJiB0aGlzLmNhbVkgPCA2MiA/IE1hdGguc2luKCgodGhpcy5jYW1ZIC0gMjUpIC8gMzcpICogTWF0aC5QSSkgOiAwO1xuICAgICAgKHRoaXMubW9vbkRpc2MubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwpLm9wYWNpdHkgPSBjaXR5TW9vblZpcyAqIDAuOTtcbiAgICAgIHRoaXMubW9vbkRpc2MucG9zaXRpb24ueSA9IHRoaXMuY2FtWSArIDEwO1xuXG4gICAgICAvLyBTdGFycyBzaGluZSBpbiBjaXR5IHN0YXJyeSB6b25lIChjYW1ZIDE4Li42MikgQU5EIHJldHVybiBicmlsbGlhbnRseSBmcm9tIHN0cmF0b3NwaGVyZSBpbnRvIHNwYWNlIChjYW1ZIDEwNS4ubWF4KVxuICAgICAgY29uc3QgY2l0eVN0YXJWaXMgPVxuICAgICAgICB0aGlzLmNhbVkgPiAxOCAmJiB0aGlzLmNhbVkgPCA2NCA/IE1hdGguc2luKCgodGhpcy5jYW1ZIC0gMTgpIC8gNDYpICogTWF0aC5QSSkgKiAwLjc4IDogMDtcbiAgICAgIGNvbnN0IHNwYWNlU3RhclZpcyA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCgodGhpcy5jYW1ZIC0gMTA1KSAvIDQ1LCAwLCAxKSAqIDAuOTU7XG4gICAgICBjb25zdCB0d2lua2xlID0gMC44NCArIE1hdGguc2luKHRpbWUgKiAzLjApICogMC4xNDtcbiAgICAgIHRoaXMuc3Rhck1hdC5vcGFjaXR5ID0gTWF0aC5tYXgoY2l0eVN0YXJWaXMsIHNwYWNlU3RhclZpcykgKiB0d2lua2xlO1xuXG4gICAgICAvLyBCbHVlIEVhcnRoIHJpc2VzIGludG8gdmlldyBpbiB0aGUgc3RhcnJ5IHNreSBhcyBLb2dhbmUgY2xpbWJzIGludG8gU3BhY2UgKGNhbVkgPiAxNjUpXG4gICAgICBjb25zdCBlYXJ0aFZpcyA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCgodGhpcy5jYW1ZIC0gMTY1KSAvIDM2LCAwLCAxKTtcbiAgICAgIHRoaXMuZWFydGhHcm91cC52aXNpYmxlID0gZWFydGhWaXMgPiAwLjAxO1xuICAgICAgaWYgKHRoaXMuZWFydGhHcm91cC52aXNpYmxlKSB7XG4gICAgICAgIHRoaXMuZWFydGhNYXQub3BhY2l0eSA9IGVhcnRoVmlzO1xuICAgICAgICB0aGlzLmVhcnRoQXRtb01hdC5vcGFjaXR5ID0gZWFydGhWaXMgKiAwLjM0O1xuICAgICAgICB0aGlzLmVhcnRoR3JvdXAucG9zaXRpb24uc2V0KHRoaXMuY2FtWCAtIDE1LjUsIHRoaXMuY2FtWSArIDExLjUsIC04Mik7XG4gICAgICAgIHRoaXMuZWFydGhNZXNoLnJvdGF0aW9uLnkgPSB0aW1lICogMC4wNjtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyA5LiBVcGRhdGUgUG9vbGVkIFBhcnRpY2xlc1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBhcnRpY2xlcykge1xuICAgICAgaWYgKHAubGlmZSA8PSAwKSBjb250aW51ZTtcbiAgICAgIHAubGlmZSAtPSBkdDtcbiAgICAgIGlmIChwLmxpZmUgPD0gMCkge1xuICAgICAgICBwLm1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAudnkgLT0gMTIgKiBkdDtcbiAgICAgIHAubWVzaC5wb3NpdGlvbi54ICs9IHAudnggKiBkdDtcbiAgICAgIHAubWVzaC5wb3NpdGlvbi55ICs9IHAudnkgKiBkdDtcbiAgICAgIHAubWVzaC5wb3NpdGlvbi56ICs9IHAudnogKiBkdDtcbiAgICAgIGNvbnN0IHJhdGlvID0gcC5saWZlIC8gcC5tYXhMaWZlO1xuICAgICAgcC5tZXNoLnNjYWxlLnNldFNjYWxhcihwLmJhc2VTY2FsZSAqIHJhdGlvKTtcbiAgICAgIChwLm1lc2gubWF0ZXJpYWwgYXMgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwpLm9wYWNpdHkgPSByYXRpbztcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgR2FtZUF1ZGlvIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQge1xuICBidWlsZENvdXJzZSxcbiAgQ0hBTExFTkdFXzEwMF9TVEVQUyxcbiAgQ0hFQ0tQT0lOVF9TVEVQUyxcbiAgZ2V0U2VjdGlvbk5vdGljZUZvclN0ZXAsXG4gIGdldFNpZ25hbEJhcnNGb3JTdGVwLFxuICBnZXRUb3RhbFN0ZXBzRm9yTW9kZSxcbiAgZ2V0Wm9uZUZvclN0ZXAsXG4gIGdldFpvbmVMYWJlbCxcbiAgU1RBR0VfSEFMRl9XSURUSCxcbiAgVE9UQUxfU1RFUFMsXG59IGZyb20gJy4vY291cnNlJztcbmltcG9ydCB7IElucHV0TWFuYWdlciB9IGZyb20gJy4vaW5wdXQnO1xuaW1wb3J0IHR5cGUge1xuICBDaGFsbGVuZ2UxMDBSZWNvcmQsXG4gIENvdW50ZG93blBoYXNlLFxuICBHYW1lSGFuZGxlLFxuICBHYW1lTW9kZSxcbiAgR2FtZVNjcmVlbixcbiAgSG9va0RhdGEsXG4gIFBsYXRmb3JtRGF0YSxcbiAgUGxheWVyU3RhdGUsXG4gIFB1YmxpY0dhbWVTdGF0ZSxcbiAgUnVuT3V0Y29tZSxcbiAgWm9uZUlkLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IFdvcmxkU2NlbmUgfSBmcm9tICcuL3dvcmxkJztcblxuY29uc3QgRklYRURfRFQgPSAxIC8gNjA7XG5jb25zdCBHUkFWSVRZID0gMzQuMDtcbmNvbnN0IEpVTVBfU1BFRUQgPSAxNS44O1xuY29uc3QgTU9WRV9TUEVFRCA9IDguMTtcbmNvbnN0IEFJUl9BQ0NFTCA9IDQ0LjA7XG5jb25zdCBHUk9VTkRfQUNDRUwgPSA2Ni4wO1xuY29uc3QgTUFYX0ZBTExfU1BFRUQgPSAtMjMuMDtcbmNvbnN0IFBMQVlFUl9IQUxGX1cgPSAwLjQyO1xuY29uc3QgQ09ZT1RFX1RJTUUgPSAwLjExO1xuY29uc3QgSlVNUF9CVUZGRVJfVElNRSA9IDAuMTI7XG5cbmNvbnN0IFdJUkVfUkFOR0UgPSAxMC44O1xuY29uc3QgV0lSRV9EVVJBVElPTiA9IDAuMjI7XG5jb25zdCBXSVJFX1JFTEVBU0VfVlkgPSAxMi42O1xuY29uc3QgV0lSRV9SRUxFQVNFX1ZYX0JPT1NUID0gNS4wO1xuXG5jb25zdCBDT1VOVERPV05fRFVSQVRJT04gPSAzLjA7XG5jb25zdCBHT19ESVNQTEFZX0RVUkFUSU9OID0gMC42O1xuY29uc3QgVElNRV9FUFNJTE9OID0gMWUtNjtcblxuY29uc3QgQkVTVF9USU1FX0tFWSA9ICdrb2dhbmVfc2lnbmFsX2Jlc3RfdGltZV92MSc7XG5jb25zdCBDSEFMTEVOR0VfMTAwX0tFWSA9ICdrb2dhbmVfY2hhbGxlbmdlMTAwX2Jlc3RfdjEnO1xuXG5jb25zdCBERUZBVUxUX0NIQUxMRU5HRV8xMDBfUkVDT1JEOiBDaGFsbGVuZ2UxMDBSZWNvcmQgPSB7XG4gIGJlc3RGbG9vcjogMCxcbiAgYmVzdENsZWFyVGltZTogbnVsbCxcbn07XG5cbmV4cG9ydCBjbGFzcyBTaWduYWxDbGltYkdhbWUge1xuICByZWFkb25seSB3b3JsZDogV29ybGRTY2VuZTtcbiAgcmVhZG9ubHkgYXVkaW86IEdhbWVBdWRpbztcbiAgcmVhZG9ubHkgaW5wdXQ6IElucHV0TWFuYWdlcjtcblxuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJ25vcm1hbDMwJztcbiAgcHJpdmF0ZSBsb2FkZWRDb3Vyc2VNb2RlOiBHYW1lTW9kZSA9ICdub3JtYWwzMCc7XG4gIHByaXZhdGUgb3V0Y29tZTogUnVuT3V0Y29tZSA9ICdub25lJztcblxuICBwcml2YXRlIHBsYXRmb3JtczogUGxhdGZvcm1EYXRhW107XG4gIHByaXZhdGUgaG9va3M6IEhvb2tEYXRhW107XG5cbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHNpbVRpbWUgPSAwO1xuICBwcml2YXRlIHBsYXRmb3JtVGltZSA9IDA7XG4gIHByaXZhdGUgcnVuRWxhcHNlZCA9IDA7XG4gIHByaXZhdGUgY291bnRkb3duUmVtYWluaW5nID0gMDtcbiAgcHJpdmF0ZSBnb0Jhbm5lclJlbWFpbmluZyA9IDA7XG4gIHByaXZhdGUgZGlzcGxheWVkQ291bnRkb3duUGhhc2U6IENvdW50ZG93blBoYXNlID0gbnVsbDtcbiAgcHJpdmF0ZSBiZXN0VGltZTogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYmVzdDEwMDogQ2hhbGxlbmdlMTAwUmVjb3JkID0geyAuLi5ERUZBVUxUX0NIQUxMRU5HRV8xMDBfUkVDT1JEIH07XG4gIHByaXZhdGUgY3VycmVudFpvbmU6IFpvbmVJZCA9ICdzdW5zZXQnO1xuICBwcml2YXRlIHRvYXN0VGltZXIgPSAwO1xuICBwcml2YXRlIHNob3duU2VjdGlvbk5vdGljZXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcblxuICBwcml2YXRlIHBsYXllcjogUGxheWVyU3RhdGU7XG4gIHByaXZhdGUgdGFyZ2V0SG9vazogSG9va0RhdGEgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBhY3RpdmVIb29rOiBIb29rRGF0YSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHdpcmVTdGFydFggPSAwO1xuICBwcml2YXRlIHdpcmVTdGFydFkgPSAwO1xuXG4gIC8vIERPTSBFbGVtZW50c1xuICBwcml2YXRlIGVsSHVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZCcpO1xuICBwcml2YXRlIGVsSHVkVGltZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtdGltZScpO1xuICBwcml2YXRlIGVsSHVkU3RlcExhYmVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdGVwLWxhYmVsJyk7XG4gIHByaXZhdGUgZWxIdWRTdGVwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zdGVwJyk7XG4gIHByaXZhdGUgZWxIdWRCZXN0UGlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtYmVzdC1waWxsJyk7XG4gIHByaXZhdGUgZWxIdWRCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1iZXN0Jyk7XG4gIHByaXZhdGUgZWxTaWduYWxCYXJzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1zaWduYWwtYmFycycpO1xuICBwcml2YXRlIGVsU2lnbmFsVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2lnbmFsLXRleHQnKTtcbiAgcHJpdmF0ZSBlbFRvYXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvYXN0LWJhbm5lcicpO1xuICBwcml2YXRlIGVsQ291bnRkb3duT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3VudGRvd24tb3ZlcmxheScpO1xuICBwcml2YXRlIGVsQ291bnRkb3duVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb3VudGRvd24tdGV4dCcpO1xuICBwcml2YXRlIGVsUGNIaW50ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3BjLWNvbnRyb2xzLWhpbnQnKTtcbiAgcHJpdmF0ZSBlbFBjV2lyZUNoaXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncGMtd2lyZS1jaGlwJyk7XG4gIHByaXZhdGUgZWxUb3VjaENvbnRyb2xzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RvdWNoLWNvbnRyb2xzJyk7XG4gIHByaXZhdGUgZWxCdG5XaXJlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi13aXJlJyk7XG4gIHByaXZhdGUgZWxCdG5NdXRlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1tdXRlJyk7XG5cbiAgcHJpdmF0ZSBlbFRpdGxlU2NyZWVuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLXNjcmVlbicpO1xuICBwcml2YXRlIGVsVGl0bGVCZXN0MzAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtYmVzdC0zMCcpO1xuICBwcml2YXRlIGVsVGl0bGVCZXN0MTAwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJlc3QtMTAwJyk7XG4gIHByaXZhdGUgZWxCdG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKTtcbiAgcHJpdmF0ZSBlbEJ0blN0YXJ0MTAwID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1zdGFydC0xMDAnKTtcblxuICBwcml2YXRlIGVsR29hbFNjcmVlbiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXNjcmVlbicpO1xuICBwcml2YXRlIGVsR29hbENhcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1jYXJkJyk7XG4gIHByaXZhdGUgZWxHb2FsSGVhZGxpbmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1oZWFkbGluZScpO1xuICBwcml2YXRlIGVsR29hbFNpZ25hbFJvdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXNpZ25hbC1yb3cnKTtcbiAgcHJpdmF0ZSBlbEdvYWxBcnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1hcnQnKSBhcyBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbDtcbiAgcHJpdmF0ZSBlbEdvYWxMYWJlbDEgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1sYWJlbC0xJyk7XG4gIHByaXZhdGUgZWxHb2FsVGltZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXRpbWUnKTtcbiAgcHJpdmF0ZSBlbEdvYWxTdWIxID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvYWwtc3ViLTEnKTtcbiAgcHJpdmF0ZSBlbEdvYWxOZXdSZWNvcmQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1uZXctcmVjb3JkJyk7XG4gIHByaXZhdGUgZWxHb2FsTGFiZWwyID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2dvYWwtbGFiZWwtMicpO1xuICBwcml2YXRlIGVsR29hbEJlc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZ29hbC1iZXN0Jyk7XG4gIHByaXZhdGUgZWxHb2FsU3ViMiA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnb2FsLXN1Yi0yJyk7XG4gIHByaXZhdGUgZWxCdG5SZXRyeSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tcmV0cnknKTtcbiAgcHJpdmF0ZSBlbEJ0blRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi10aXRsZScpO1xuXG4gIHJlYWRvbmx5IGhhbmRsZTogR2FtZUhhbmRsZTtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICBjb25zdCBjb3Vyc2UgPSBidWlsZENvdXJzZSgnbm9ybWFsMzAnKTtcbiAgICB0aGlzLnBsYXRmb3JtcyA9IGNvdXJzZS5wbGF0Zm9ybXM7XG4gICAgdGhpcy5ob29rcyA9IGNvdXJzZS5ob29rcztcblxuICAgIHRoaXMuYXVkaW8gPSBuZXcgR2FtZUF1ZGlvKCk7XG4gICAgdGhpcy53b3JsZCA9IG5ldyBXb3JsZFNjZW5lKHRoaXMucGxhdGZvcm1zLCB0aGlzLmhvb2tzLCAnbm9ybWFsMzAnKTtcbiAgICB0aGlzLmlucHV0ID0gbmV3IElucHV0TWFuYWdlcigoKSA9PiB7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnBsYXllciA9IHRoaXMuY3JlYXRlSW5pdGlhbFBsYXllclN0YXRlKCk7XG4gICAgdGhpcy5iaW5kVUkoKTtcbiAgICB2b2lkIHRoaXMuaHlkcmF0ZVJlY29yZHMoKTtcbiAgICB2b2lkIHRoaXMuYXVkaW8ucHJlbG9hZCgpO1xuXG4gICAgdGhpcy5oYW5kbGUgPSB7XG4gICAgICBzdGF0ZTogdGhpcy5idWlsZFB1YmxpY1N0YXRlKCksXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHRoaXMuc3RlcFNpbXVsYXRpb24oc2Vjb25kcyksXG4gICAgICBwYXVzZTogKCkgPT4ge1xuICAgICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgICB9LFxuICAgICAgc3RhcnRHYW1lOiAobW9kZT86IEdhbWVNb2RlKSA9PiB0aGlzLnN0YXJ0R2FtZShtb2RlKSxcbiAgICAgIHJlc3RhcnRHYW1lOiAoKSA9PiB0aGlzLnN0YXJ0R2FtZSh0aGlzLm1vZGUpLFxuICAgICAgcmV0dXJuVG9UaXRsZTogKCkgPT4gdGhpcy5yZXR1cm5Ub1RpdGxlKCksXG4gICAgICB0ZWxlcG9ydFRvU3RlcDogKHN0ZXA6IG51bWJlcikgPT4gdGhpcy50ZWxlcG9ydFRvU3RlcChzdGVwKSxcbiAgICAgIHNldFN5bnRoZXRpY0lucHV0OiAob3B0cykgPT4gdGhpcy5pbnB1dC5zZXRTeW50aGV0aWNJbnB1dChvcHRzKSxcbiAgICAgIGdldENvdXJzZUluZm86ICgpID0+ICh7XG4gICAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgICAgdG90YWxTdGVwczogZ2V0VG90YWxTdGVwc0Zvck1vZGUodGhpcy5tb2RlKSxcbiAgICAgICAgc3RhZ2VIYWxmV2lkdGg6IFNUQUdFX0hBTEZfV0lEVEgsXG4gICAgICAgIHBsYXRmb3JtczogdGhpcy5wbGF0Zm9ybXMsXG4gICAgICAgIGhvb2tzOiB0aGlzLmhvb2tzLFxuICAgICAgfSksXG4gICAgfTtcbiAgICB3aW5kb3cuZ2FtZSA9IHRoaXMuaGFuZGxlO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBwcml2YXRlIGNyZWF0ZUluaXRpYWxQbGF5ZXJTdGF0ZSgpOiBQbGF5ZXJTdGF0ZSB7XG4gICAgY29uc3Qgc3RhcnRQbGF0ID0gdGhpcy5wbGF0Zm9ybXNbMF07XG4gICAgcmV0dXJuIHtcbiAgICAgIHg6IHN0YXJ0UGxhdC54LFxuICAgICAgeTogc3RhcnRQbGF0LnksXG4gICAgICB2eDogMCxcbiAgICAgIHZ5OiAwLFxuICAgICAgZmFjaW5nOiAxLFxuICAgICAgb25Hcm91bmQ6IHRydWUsXG4gICAgICBzdGFuZGluZ1N0ZXA6IDAsXG4gICAgICBtYXhTdGVwOiAwLFxuICAgICAgY2hlY2twb2ludFN0ZXA6IDAsXG4gICAgICB3aXJlUmVhZHk6IHRydWUsXG4gICAgICB3aXJlQWN0aXZlOiBmYWxzZSxcbiAgICAgIHdpcmVIb29rSWQ6IG51bGwsXG4gICAgICB3aXJlVGltZXI6IDAsXG4gICAgICBjb3lvdGVUaW1lcjogQ09ZT1RFX1RJTUUsXG4gICAgICBqdW1wQnVmZmVyVGltZXI6IDAsXG4gICAgICBzcXVhc2hYOiAxLFxuICAgICAgc3F1YXNoWTogMSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBoeWRyYXRlUmVjb3JkcygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBjb25zdCBbc2F2ZWQzMCwgc2F2ZWQxMDBdID0gYXdhaXQgUHJvbWlzZS5hbGwoW1xuICAgICAgbG9hZFN0YXRlPG51bWJlciB8IG51bGw+KEJFU1RfVElNRV9LRVksIG51bGwpLFxuICAgICAgbG9hZFN0YXRlPFBhcnRpYWw8Q2hhbGxlbmdlMTAwUmVjb3JkPiB8IG51bGw+KENIQUxMRU5HRV8xMDBfS0VZLCBudWxsKSxcbiAgICBdKTtcblxuICAgIGlmICh0eXBlb2Ygc2F2ZWQzMCA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHNhdmVkMzApICYmIHNhdmVkMzAgPiAwKSB7XG4gICAgICB0aGlzLmJlc3RUaW1lID0gc2F2ZWQzMDtcbiAgICB9XG5cbiAgICBpZiAoc2F2ZWQxMDAgJiYgdHlwZW9mIHNhdmVkMTAwID09PSAnb2JqZWN0Jykge1xuICAgICAgY29uc3QgYmYgPVxuICAgICAgICB0eXBlb2Ygc2F2ZWQxMDAuYmVzdEZsb29yID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQxMDAuYmVzdEZsb29yKVxuICAgICAgICAgID8gTWF0aC5tYXgoMCwgTWF0aC5taW4oQ0hBTExFTkdFXzEwMF9TVEVQUywgTWF0aC5mbG9vcihzYXZlZDEwMC5iZXN0Rmxvb3IpKSlcbiAgICAgICAgICA6IDA7XG4gICAgICBjb25zdCBidCA9XG4gICAgICAgIHR5cGVvZiBzYXZlZDEwMC5iZXN0Q2xlYXJUaW1lID09PSAnbnVtYmVyJyAmJlxuICAgICAgICBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQxMDAuYmVzdENsZWFyVGltZSkgJiZcbiAgICAgICAgc2F2ZWQxMDAuYmVzdENsZWFyVGltZSA+IDBcbiAgICAgICAgICA/IHNhdmVkMTAwLmJlc3RDbGVhclRpbWVcbiAgICAgICAgICA6IG51bGw7XG4gICAgICB0aGlzLmJlc3QxMDAgPSB7IGJlc3RGbG9vcjogYmYsIGJlc3RDbGVhclRpbWU6IGJ0IH07XG4gICAgfVxuXG4gICAgdGhpcy51cGRhdGVUaXRsZUJlc3RCYWRnZXMoKTtcbiAgICB0aGlzLnN5bmNQdWJsaWNTdGF0ZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVUaXRsZUJlc3RCYWRnZXMoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZWxUaXRsZUJlc3QzMCkge1xuICAgICAgaWYgKHRoaXMuYmVzdFRpbWUgIT09IG51bGwpIHtcbiAgICAgICAgdGhpcy5lbFRpdGxlQmVzdDMwLnRleHRDb250ZW50ID0gYFx1MzBEOVx1MzBCOVx1MzBDODogJHt0aGlzLmJlc3RUaW1lLnRvRml4ZWQoMil9IFx1NzlEMmA7XG4gICAgICAgIHRoaXMuZWxUaXRsZUJlc3QzMC5jbGFzc0xpc3QucmVtb3ZlKCdlbXB0eScpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5lbFRpdGxlQmVzdDMwLnRleHRDb250ZW50ID0gJ1x1MzBEOVx1MzBCOVx1MzBDODogLS0uLS0gXHU3OUQyJztcbiAgICAgICAgdGhpcy5lbFRpdGxlQmVzdDMwLmNsYXNzTGlzdC5hZGQoJ2VtcHR5Jyk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuZWxUaXRsZUJlc3QxMDApIHtcbiAgICAgIGlmICh0aGlzLmJlc3QxMDAuYmVzdENsZWFyVGltZSAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLmVsVGl0bGVCZXN0MTAwLnRleHRDb250ZW50ID0gYFx1NTIzNlx1ODk4NyEgJHt0aGlzLmJlc3QxMDAuYmVzdENsZWFyVGltZS50b0ZpeGVkKDIpfSBcdTc5RDJgO1xuICAgICAgICB0aGlzLmVsVGl0bGVCZXN0MTAwLmNsYXNzTGlzdC5yZW1vdmUoJ2VtcHR5Jyk7XG4gICAgICB9IGVsc2UgaWYgKHRoaXMuYmVzdDEwMC5iZXN0Rmxvb3IgPiAwKSB7XG4gICAgICAgIHRoaXMuZWxUaXRsZUJlc3QxMDAudGV4dENvbnRlbnQgPSBgXHU2NzAwXHU5QUQ4XHU1MjMwXHU5MDU0OiAke3RoaXMuYmVzdDEwMC5iZXN0Rmxvb3J9IC8gMTAwIFx1OTY4RWA7XG4gICAgICAgIHRoaXMuZWxUaXRsZUJlc3QxMDAuY2xhc3NMaXN0LnJlbW92ZSgnZW1wdHknKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZWxUaXRsZUJlc3QxMDAudGV4dENvbnRlbnQgPSAnXHU2NzAwXHU5QUQ4XHU1MjMwXHU5MDU0OiAwIC8gMTAwIFx1OTY4RSc7XG4gICAgICAgIHRoaXMuZWxUaXRsZUJlc3QxMDAuY2xhc3NMaXN0LmFkZCgnZW1wdHknKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNldFN0YXJ0QnV0dG9uc0Rpc2FibGVkKGRpc2FibGVkOiBib29sZWFuKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuZWxCdG5TdGFydCBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KSB7XG4gICAgICB0aGlzLmVsQnRuU3RhcnQuZGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICB9XG4gICAgaWYgKHRoaXMuZWxCdG5TdGFydDEwMCBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KSB7XG4gICAgICB0aGlzLmVsQnRuU3RhcnQxMDAuZGlzYWJsZWQgPSBkaXNhYmxlZDtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJpbmRVSSgpOiB2b2lkIHtcbiAgICBjb25zdCBsYXVuY2hNb2RlID0gKG1vZGU6IEdhbWVNb2RlLCBidG46IEhUTUxFbGVtZW50IHwgbnVsbCkgPT4ge1xuICAgICAgaWYgKGJ0bj8uZ2V0QXR0cmlidXRlKCdkYXRhLWdhdGUnKSA9PT0gJ2xvYWRpbmcnKSByZXR1cm47XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICd0aXRsZScpIHJldHVybjtcbiAgICAgIHRoaXMuc2V0U3RhcnRCdXR0b25zRGlzYWJsZWQodHJ1ZSk7XG4gICAgICBpZiAoYnRuIGluc3RhbmNlb2YgSFRNTEJ1dHRvbkVsZW1lbnQpIGJ0bi5ibHVyKCk7XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zdGFydEdhbWUobW9kZSk7XG4gICAgfTtcblxuICAgIHRoaXMuZWxCdG5TdGFydD8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiBsYXVuY2hNb2RlKCdub3JtYWwzMCcsIHRoaXMuZWxCdG5TdGFydCkpO1xuICAgIHRoaXMuZWxCdG5TdGFydDEwMD8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PlxuICAgICAgbGF1bmNoTW9kZSgnY2hhbGxlbmdlMTAwJywgdGhpcy5lbEJ0blN0YXJ0MTAwKSxcbiAgICApO1xuXG4gICAgdGhpcy5lbEJ0blJldHJ5Py5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ2dhbWVvdmVyJykgcmV0dXJuO1xuICAgICAgaWYgKHRoaXMuZWxCdG5SZXRyeSBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KSB7XG4gICAgICAgIHRoaXMuZWxCdG5SZXRyeS5kaXNhYmxlZCA9IHRydWU7XG4gICAgICAgIHRoaXMuZWxCdG5SZXRyeS5ibHVyKCk7XG4gICAgICB9XG4gICAgICB0aGlzLmF1ZGlvLnVubG9ja0FuZFN0YXJ0QmdtKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGljaygpO1xuICAgICAgdGhpcy5zdGFydEdhbWUodGhpcy5tb2RlKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5UaXRsZT8uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdnYW1lb3ZlcicpIHJldHVybjtcbiAgICAgIGlmICh0aGlzLmVsQnRuVGl0bGUgaW5zdGFuY2VvZiBIVE1MQnV0dG9uRWxlbWVudCkge1xuICAgICAgICB0aGlzLmVsQnRuVGl0bGUuYmx1cigpO1xuICAgICAgfVxuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5Q2xpY2soKTtcbiAgICAgIHRoaXMucmV0dXJuVG9UaXRsZSgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5lbEJ0bk11dGU/LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5hdWRpby51bmxvY2tBbmRTdGFydEJnbSgpO1xuICAgICAgY29uc3QgbXV0ZWQgPSB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgICAgIGlmICh0aGlzLmVsQnRuTXV0ZSkge1xuICAgICAgICB0aGlzLmVsQnRuTXV0ZS50ZXh0Q29udGVudCA9IG11dGVkID8gJ1x1RDgzRFx1REQwNycgOiAnXHVEODNEXHVERDBBJztcbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGlmICh0aGlzLmVsQnRuTXV0ZSkge1xuICAgICAgdGhpcy5lbEJ0bk11dGUudGV4dENvbnRlbnQgPSB0aGlzLmF1ZGlvLmlzTXV0ZWQoKSA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgfVxuICB9XG5cbiAgbWFya1JlYWR5KCk6IHZvaWQge1xuICAgIHRoaXMuZWxCdG5TdGFydD8uc2V0QXR0cmlidXRlKCdkYXRhLWdhdGUnLCAncmVhZHknKTtcbiAgICB0aGlzLmVsQnRuU3RhcnQxMDA/LnNldEF0dHJpYnV0ZSgnZGF0YS1nYXRlJywgJ3JlYWR5Jyk7XG4gIH1cblxuICBwcml2YXRlIGdldENvdW50ZG93blBoYXNlKCk6IENvdW50ZG93blBoYXNlIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuIG51bGw7XG4gICAgaWYgKHRoaXMuY291bnRkb3duUmVtYWluaW5nID4gMi4wICsgVElNRV9FUFNJTE9OKSByZXR1cm4gJzMnO1xuICAgIGlmICh0aGlzLmNvdW50ZG93blJlbWFpbmluZyA+IDEuMCArIFRJTUVfRVBTSUxPTikgcmV0dXJuICcyJztcbiAgICBpZiAodGhpcy5jb3VudGRvd25SZW1haW5pbmcgPiBUSU1FX0VQU0lMT04pIHJldHVybiAnMSc7XG4gICAgaWYgKHRoaXMuZ29CYW5uZXJSZW1haW5pbmcgPiBUSU1FX0VQU0lMT04pIHJldHVybiAnZ28nO1xuICAgIHJldHVybiBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jQ291bnRkb3duVUkoKTogdm9pZCB7XG4gICAgY29uc3QgcGhhc2UgPSB0aGlzLmdldENvdW50ZG93blBoYXNlKCk7XG4gICAgaWYgKHBoYXNlID09PSB0aGlzLmRpc3BsYXllZENvdW50ZG93blBoYXNlKSByZXR1cm47XG4gICAgdGhpcy5kaXNwbGF5ZWRDb3VudGRvd25QaGFzZSA9IHBoYXNlO1xuXG4gICAgaWYgKCF0aGlzLmVsQ291bnRkb3duT3ZlcmxheSB8fCAhdGhpcy5lbENvdW50ZG93blRleHQpIHJldHVybjtcblxuICAgIGlmIChwaGFzZSA9PT0gbnVsbCkge1xuICAgICAgdGhpcy5lbENvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgICB0aGlzLmVsQ291bnRkb3duVGV4dC5jbGFzc0xpc3QucmVtb3ZlKCdwb3AnLCAnaXMtZ28nKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBpc0dvID0gcGhhc2UgPT09ICdnbyc7XG4gICAgdGhpcy5lbENvdW50ZG93blRleHQudGV4dENvbnRlbnQgPSBpc0dvID8gJ0dPIScgOiBwaGFzZTtcbiAgICB0aGlzLmVsQ291bnRkb3duVGV4dC5jbGFzc0xpc3QudG9nZ2xlKCdpcy1nbycsIGlzR28pO1xuICAgIHRoaXMuZWxDb3VudGRvd25UZXh0LmNsYXNzTGlzdC5yZW1vdmUoJ3BvcCcpO1xuICAgIHZvaWQgdGhpcy5lbENvdW50ZG93blRleHQub2Zmc2V0V2lkdGg7XG4gICAgdGhpcy5lbENvdW50ZG93blRleHQuY2xhc3NMaXN0LmFkZCgncG9wJyk7XG4gICAgdGhpcy5lbENvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG5cbiAgICB0aGlzLmF1ZGlvLnBsYXlDb3VudGRvd25Ub25lKGlzR28pO1xuICB9XG5cbiAgcHJpdmF0ZSByZXNldFBsYXRmb3Jtc1RvU3RhcnQoKTogdm9pZCB7XG4gICAgdGhpcy5wbGF0Zm9ybVRpbWUgPSAwO1xuICAgIHRoaXMudXBkYXRlUGxhdGZvcm1zKDApO1xuICAgIGZvciAoY29uc3QgcCBvZiB0aGlzLnBsYXRmb3Jtcykge1xuICAgICAgcC5wcmV2WCA9IHAueDtcbiAgICAgIHAucHJldlkgPSBwLnk7XG4gICAgICBwLmRlbHRhWCA9IDA7XG4gICAgICBwLmRlbHRhWSA9IDA7XG4gICAgICBwLnZ4ID0gMDtcbiAgICAgIHAudnkgPSAwO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlQ291cnNlTG9hZGVkKG1vZGU6IEdhbWVNb2RlKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubG9hZGVkQ291cnNlTW9kZSA9PT0gbW9kZSkgcmV0dXJuO1xuICAgIGNvbnN0IGNvdXJzZSA9IGJ1aWxkQ291cnNlKG1vZGUpO1xuICAgIHRoaXMucGxhdGZvcm1zID0gY291cnNlLnBsYXRmb3JtcztcbiAgICB0aGlzLmhvb2tzID0gY291cnNlLmhvb2tzO1xuICAgIHRoaXMubG9hZGVkQ291cnNlTW9kZSA9IG1vZGU7XG4gICAgdGhpcy53b3JsZC5sb2FkQ291cnNlKHRoaXMucGxhdGZvcm1zLCB0aGlzLmhvb2tzLCBtb2RlKTtcbiAgfVxuXG4gIHN0YXJ0R2FtZShtb2RlPzogR2FtZU1vZGUpOiB2b2lkIHtcbiAgICBpZiAobW9kZSkge1xuICAgICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICB9XG4gICAgdGhpcy5lbnN1cmVDb3Vyc2VMb2FkZWQodGhpcy5tb2RlKTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMub3V0Y29tZSA9ICdub25lJztcbiAgICB0aGlzLnBhdXNlZCA9IGZhbHNlO1xuICAgIHRoaXMucnVuRWxhcHNlZCA9IDA7XG4gICAgdGhpcy5jb3VudGRvd25SZW1haW5pbmcgPSBDT1VOVERPV05fRFVSQVRJT047XG4gICAgdGhpcy5nb0Jhbm5lclJlbWFpbmluZyA9IDA7XG4gICAgdGhpcy5kaXNwbGF5ZWRDb3VudGRvd25QaGFzZSA9IG51bGw7XG4gICAgdGhpcy5jdXJyZW50Wm9uZSA9ICdzdW5zZXQnO1xuICAgIHRoaXMuc2hvd25TZWN0aW9uTm90aWNlcy5jbGVhcigpO1xuICAgIHRoaXMucmVzZXRQbGF0Zm9ybXNUb1N0YXJ0KCk7XG4gICAgdGhpcy5wbGF5ZXIgPSB0aGlzLmNyZWF0ZUluaXRpYWxQbGF5ZXJTdGF0ZSgpO1xuICAgIHRoaXMudGFyZ2V0SG9vayA9IG51bGw7XG4gICAgdGhpcy5hY3RpdmVIb29rID0gbnVsbDtcbiAgICB0aGlzLmlucHV0LmNsZWFyQWxsKCk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaEVuYWJsZWQoZmFsc2UpO1xuICAgIHRoaXMud29ybGQucmVzZXRDaGVja3BvaW50cygpO1xuICAgIHRoaXMud29ybGQucmVzZXRDYW1lcmEodGhpcy5wbGF0Zm9ybXNbMF0/LnkgPz8gMCk7XG5cbiAgICB0aGlzLmVsVGl0bGVTY3JlZW4/LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxHb2FsU2NyZWVuPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSHVkPy5jbGFzc0xpc3QuYWRkKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5lbFBjSGludD8uY2xhc3NMaXN0LmFkZCgndmlzaWJsZScpO1xuICAgIHRoaXMuZWxUb3VjaENvbnRyb2xzPy5jbGFzc0xpc3QuYWRkKCdhY3RpdmUnKTtcblxuICAgIGlmICh0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2UxMDAnKSB7XG4gICAgICB0aGlzLnNob3dUb2FzdCgnMTAwXHUzMEMxXHUzMEUzXHUzMEVDXHUzMEYzXHUzMEI4XHVGRjAxXHU4NDNEXHU0RTBCXHUzMDY3XHU1MzczXHU3RDQyXHU0RTg2XHUzMEZCMTAwXHU5NjhFXHUzMDZFXHU2NzA4XHU5NzYyXHUzMDc4XHVGRjAxJywgMi44KTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zaG93VG9hc3QoJzFcdTMwMUM1XHU2QkI1IFx1N0RGNFx1N0ZEMlx1NTMzQVx1OTU5MyBcdTIwMTQgXHU5ODAyXHU0RTBBMzBcdTZCQjVcdTMwOTJcdTMwODFcdTMwNTZcdTMwNURcdTMwNDZcdUZGMDEnLCAyLjgpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY0NvdW50ZG93blVJKCk7XG4gICAgdGhpcy5zeW5jUHVibGljU3RhdGUoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcmV0dXJuVG9UaXRsZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgdGhpcy5vdXRjb21lID0gJ25vbmUnO1xuICAgIHRoaXMucGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5jb3VudGRvd25SZW1haW5pbmcgPSAwO1xuICAgIHRoaXMuZ29CYW5uZXJSZW1haW5pbmcgPSAwO1xuICAgIHRoaXMuc3luY0NvdW50ZG93blVJKCk7XG4gICAgdGhpcy5pbnB1dC5jbGVhckFsbCgpO1xuICAgIHRoaXMuaW5wdXQuc2V0VG91Y2hFbmFibGVkKGZhbHNlKTtcbiAgICB0aGlzLnRhcmdldEhvb2sgPSBudWxsO1xuICAgIHRoaXMuYWN0aXZlSG9vayA9IG51bGw7XG4gICAgdGhpcy5yZXNldFBsYXRmb3Jtc1RvU3RhcnQoKTtcbiAgICB0aGlzLnBsYXllciA9IHRoaXMuY3JlYXRlSW5pdGlhbFBsYXllclN0YXRlKCk7XG4gICAgdGhpcy53b3JsZC5yZXNldENhbWVyYSgwKTtcblxuICAgIHRoaXMuZWxHb2FsU2NyZWVuPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSHVkPy5jbGFzc0xpc3QucmVtb3ZlKCd2aXNpYmxlJyk7XG4gICAgdGhpcy5lbFBjSGludD8uY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuICAgIHRoaXMuZWxUb3VjaENvbnRyb2xzPy5jbGFzc0xpc3QucmVtb3ZlKCdhY3RpdmUnKTtcbiAgICB0aGlzLmVsVG9hc3Q/LmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICB0aGlzLnRvYXN0VGltZXIgPSAwO1xuXG4gICAgdGhpcy51cGRhdGVUaXRsZUJlc3RCYWRnZXMoKTtcbiAgICB0aGlzLnNldFN0YXJ0QnV0dG9uc0Rpc2FibGVkKGZhbHNlKTtcbiAgICB0aGlzLmVsVGl0bGVTY3JlZW4/LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy5zeW5jUHVibGljU3RhdGUoKTtcbiAgICB0aGlzLnN5bmNVSSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRIaWdoZXN0Rmxvb3JZKCk6IG51bWJlciB7XG4gICAgY29uc3QgcGxhdCA9IHRoaXMucGxhdGZvcm1zW3RoaXMucGxheWVyLm1heFN0ZXBdID8/IHRoaXMucGxhdGZvcm1zWzBdO1xuICAgIHJldHVybiBwbGF0ID8gcGxhdC5iYXNlWSA6IDA7XG4gIH1cblxuICBwcml2YXRlIHNhdmVDaGFsbGVuZ2UxMDBSZWNvcmQoKTogdm9pZCB7XG4gICAgdm9pZCBzYXZlU3RhdGUoQ0hBTExFTkdFXzEwMF9LRVksIHsgLi4udGhpcy5iZXN0MTAwIH0pO1xuICAgIHRoaXMudXBkYXRlVGl0bGVCZXN0QmFkZ2VzKCk7XG4gIH1cblxuICBwcml2YXRlIGZpbmlzaFJ1bk92ZXJsYXlDbGVhbnVwKCk6IHZvaWQge1xuICAgIHRoaXMuY291bnRkb3duUmVtYWluaW5nID0gMDtcbiAgICB0aGlzLmdvQmFubmVyUmVtYWluaW5nID0gMDtcbiAgICB0aGlzLnN5bmNDb3VudGRvd25VSSgpO1xuICAgIHRoaXMucGxheWVyLnZ4ID0gMDtcbiAgICB0aGlzLnBsYXllci52eSA9IDA7XG4gICAgdGhpcy5wbGF5ZXIud2lyZUFjdGl2ZSA9IGZhbHNlO1xuICAgIHRoaXMuYWN0aXZlSG9vayA9IG51bGw7XG4gICAgdGhpcy50YXJnZXRIb29rID0gbnVsbDtcbiAgICB0aGlzLmlucHV0LmNsZWFyQWxsKCk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaEVuYWJsZWQoZmFsc2UpO1xuXG4gICAgaWYgKHRoaXMuZWxCdG5SZXRyeSBpbnN0YW5jZW9mIEhUTUxCdXR0b25FbGVtZW50KSB7XG4gICAgICB0aGlzLmVsQnRuUmV0cnkuZGlzYWJsZWQgPSBmYWxzZTtcbiAgICB9XG5cbiAgICB0aGlzLmVsVG91Y2hDb250cm9scz8uY2xhc3NMaXN0LnJlbW92ZSgnYWN0aXZlJyk7XG4gICAgdGhpcy5lbFBjSGludD8uY2xhc3NMaXN0LnJlbW92ZSgndmlzaWJsZScpO1xuICAgIHRoaXMuZWxUb2FzdD8uY2xhc3NMaXN0LnJlbW92ZSgnc2hvdycpO1xuICAgIHRoaXMudG9hc3RUaW1lciA9IDA7XG4gICAgdGhpcy5lbEdvYWxTY3JlZW4/LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmlnZ2VyR29hbCgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgdGhpcy5vdXRjb21lID0gJ2NsZWFyZWQnO1xuICAgIHRoaXMuZmluaXNoUnVuT3ZlcmxheUNsZWFudXAoKTtcblxuICAgIHRoaXMuYXVkaW8ucGxheUdvYWwoKTtcbiAgICB0aGlzLndvcmxkLnNwYXduQnVyc3QodGhpcy5wbGF5ZXIueCwgdGhpcy5wbGF5ZXIueSArIDEuNCwgMHg2NmZmYmEsIDI0LCA2LjIpO1xuXG4gICAgY29uc3QgY2xlYXJUaW1lID0gTWF0aC5tYXgoMC4wMSwgdGhpcy5ydW5FbGFwc2VkKTtcblxuICAgIHRoaXMuZWxHb2FsQ2FyZD8uY2xhc3NMaXN0LnJlbW92ZSgnaXMtZ2FtZW92ZXInKTtcbiAgICBpZiAodGhpcy5lbEdvYWxBcnQpIHtcbiAgICAgIHRoaXMuZWxHb2FsQXJ0LnNyYyA9ICdhc3NldHMvc3ByaXRlcy9rb2dhbmVfZ29hbC5wbmcnO1xuICAgICAgdGhpcy5lbEdvYWxBcnQuYWx0ID0gJ1x1NTU5Q1x1MzA3Nlx1NUMwRlx1OUVBNlx1NkNBMlx1MzA1M1x1MzA0Q1x1MzA2RCc7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZTEwMCcpIHtcbiAgICAgIGNvbnN0IHByZXZCZXN0VGltZSA9IHRoaXMuYmVzdDEwMC5iZXN0Q2xlYXJUaW1lO1xuICAgICAgY29uc3QgaXNOZXdSZWNvcmQgPSBwcmV2QmVzdFRpbWUgPT09IG51bGwgfHwgY2xlYXJUaW1lIDwgcHJldkJlc3RUaW1lO1xuICAgICAgdGhpcy5iZXN0MTAwLmJlc3RGbG9vciA9IENIQUxMRU5HRV8xMDBfU1RFUFM7XG4gICAgICBpZiAoaXNOZXdSZWNvcmQpIHtcbiAgICAgICAgdGhpcy5iZXN0MTAwLmJlc3RDbGVhclRpbWUgPSBjbGVhclRpbWU7XG4gICAgICB9XG4gICAgICB0aGlzLnNhdmVDaGFsbGVuZ2UxMDBSZWNvcmQoKTtcblxuICAgICAgaWYgKHRoaXMuZWxHb2FsSGVhZGxpbmUpIHtcbiAgICAgICAgdGhpcy5lbEdvYWxIZWFkbGluZS5pbm5lckhUTUwgPSAnXHU2NzA4XHU5NzYyXHU1MjMwXHU3NzQwXHVGRjAxPGJyPlx1OTZGQlx1NkNFMlx1MzA0Q1x1MzA2NFx1MzA2QVx1MzA0Q1x1MzA2M1x1MzA1Rlx1RkYwMSc7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5lbEdvYWxTaWduYWxSb3cpIHtcbiAgICAgICAgdGhpcy5lbEdvYWxTaWduYWxSb3cudGV4dENvbnRlbnQgPSAnXHVEODNDXHVERjE5IDEwMCAvIDEwMCBcdTk2OEUgXHU1MjM2XHU4OTg3XHVGRjAxXHUzMEEyXHUzMEYzXHUzMEM2XHUzMENBIDRcdTY3MkMgXHUzMEQwXHUzMEVBNFx1RkYwMSc7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5lbEdvYWxMYWJlbDEpIHRoaXMuZWxHb2FsTGFiZWwxLnRleHRDb250ZW50ID0gJ1x1NTIzMFx1OTA1NFx1OTY4RSAvIFx1MzBCRlx1MzBBNFx1MzBFMCc7XG4gICAgICBpZiAodGhpcy5lbEdvYWxUaW1lKSB0aGlzLmVsR29hbFRpbWUudGV4dENvbnRlbnQgPSBgJHtjbGVhclRpbWUudG9GaXhlZCgyKX0gXHU3OUQyYDtcbiAgICAgIGlmICh0aGlzLmVsR29hbFN1YjEpIHtcbiAgICAgICAgdGhpcy5lbEdvYWxTdWIxLnRleHRDb250ZW50ID0gJzEwMCAvIDEwMCBcdTk2OEVcdUZGMDhcdTY3MDhcdTk3NjJcdTc3NDBcdTU3MzBcdUZGMDknO1xuICAgICAgICB0aGlzLmVsR29hbFN1YjEuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5lbEdvYWxMYWJlbDIpIHRoaXMuZWxHb2FsTGFiZWwyLnRleHRDb250ZW50ID0gJzEwMFx1MzBDMVx1MzBFM1x1MzBFQ1x1MzBGM1x1MzBCOCBcdTMwRDlcdTMwQjlcdTMwQzgnO1xuICAgICAgaWYgKHRoaXMuZWxHb2FsQmVzdCkge1xuICAgICAgICB0aGlzLmVsR29hbEJlc3QudGV4dENvbnRlbnQgPSBgJHsodGhpcy5iZXN0MTAwLmJlc3RDbGVhclRpbWUgPz8gY2xlYXJUaW1lKS50b0ZpeGVkKDIpfSBcdTc5RDJgO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuZWxHb2FsU3ViMikge1xuICAgICAgICB0aGlzLmVsR29hbFN1YjIudGV4dENvbnRlbnQgPSAnXHU2NzAwXHU5QUQ4XHU1MjMwXHU5MDU0OiAxMDAgLyAxMDAgXHU5NjhFJztcbiAgICAgICAgdGhpcy5lbEdvYWxTdWIyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgICAgdGhpcy5lbEdvYWxOZXdSZWNvcmQ/LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc05ld1JlY29yZCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIGNvbnN0IGlzTmV3UmVjb3JkID0gdGhpcy5iZXN0VGltZSA9PT0gbnVsbCB8fCBjbGVhclRpbWUgPCB0aGlzLmJlc3RUaW1lO1xuICAgICAgaWYgKGlzTmV3UmVjb3JkKSB7XG4gICAgICAgIHRoaXMuYmVzdFRpbWUgPSBjbGVhclRpbWU7XG4gICAgICAgIHZvaWQgc2F2ZVN0YXRlKEJFU1RfVElNRV9LRVksIGNsZWFyVGltZSk7XG4gICAgICAgIHRoaXMudXBkYXRlVGl0bGVCZXN0QmFkZ2VzKCk7XG4gICAgICB9XG5cbiAgICAgIGlmICh0aGlzLmVsR29hbEhlYWRsaW5lKSB0aGlzLmVsR29hbEhlYWRsaW5lLnRleHRDb250ZW50ID0gJ1x1MzA2NFx1MzA2QVx1MzA0Q1x1MzA2M1x1MzA1Rlx1RkYwMSc7XG4gICAgICBpZiAodGhpcy5lbEdvYWxTaWduYWxSb3cpIHRoaXMuZWxHb2FsU2lnbmFsUm93LnRleHRDb250ZW50ID0gJ1x1RDgzRFx1RENGNiBcdTMwQTJcdTMwRjNcdTMwQzZcdTMwQ0EgNFx1NjcyQyBcdTMwRDBcdTMwRUE0XHVGRjAxJztcbiAgICAgIGlmICh0aGlzLmVsR29hbExhYmVsMSkgdGhpcy5lbEdvYWxMYWJlbDEudGV4dENvbnRlbnQgPSAnXHU0RUNBXHU1NkRFXHUzMDZFXHU4QTE4XHU5MzMyJztcbiAgICAgIGlmICh0aGlzLmVsR29hbFRpbWUpIHRoaXMuZWxHb2FsVGltZS50ZXh0Q29udGVudCA9IGAke2NsZWFyVGltZS50b0ZpeGVkKDIpfSBcdTc5RDJgO1xuICAgICAgdGhpcy5lbEdvYWxTdWIxPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIGlmICh0aGlzLmVsR29hbExhYmVsMikgdGhpcy5lbEdvYWxMYWJlbDIudGV4dENvbnRlbnQgPSAnXHUzMEQ5XHUzMEI5XHUzMEM4XHU4QTE4XHU5MzMyJztcbiAgICAgIGlmICh0aGlzLmVsR29hbEJlc3QpIHtcbiAgICAgICAgdGhpcy5lbEdvYWxCZXN0LnRleHRDb250ZW50ID0gYCR7KHRoaXMuYmVzdFRpbWUgPz8gY2xlYXJUaW1lKS50b0ZpeGVkKDIpfSBcdTc5RDJgO1xuICAgICAgfVxuICAgICAgdGhpcy5lbEdvYWxTdWIyPy5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuZWxHb2FsTmV3UmVjb3JkPy5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCAhaXNOZXdSZWNvcmQpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlckZhbGxHYW1lT3ZlcigpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICdnYW1lb3Zlcic7XG4gICAgdGhpcy5vdXRjb21lID0gJ2ZlbGwnO1xuICAgIHRoaXMuZmluaXNoUnVuT3ZlcmxheUNsZWFudXAoKTtcblxuICAgIHRoaXMuYXVkaW8ucGxheVJlc3Bhd24oKTtcblxuICAgIGNvbnN0IHJlYWNoZWQgPSB0aGlzLnBsYXllci5tYXhTdGVwO1xuICAgIGNvbnN0IGlzTmV3QmVzdEZsb29yID0gcmVhY2hlZCA+IHRoaXMuYmVzdDEwMC5iZXN0Rmxvb3I7XG4gICAgaWYgKGlzTmV3QmVzdEZsb29yKSB7XG4gICAgICB0aGlzLmJlc3QxMDAuYmVzdEZsb29yID0gcmVhY2hlZDtcbiAgICAgIHRoaXMuc2F2ZUNoYWxsZW5nZTEwMFJlY29yZCgpO1xuICAgIH1cblxuICAgIHRoaXMuZWxHb2FsQ2FyZD8uY2xhc3NMaXN0LmFkZCgnaXMtZ2FtZW92ZXInKTtcbiAgICBpZiAodGhpcy5lbEdvYWxBcnQpIHtcbiAgICAgIHRoaXMuZWxHb2FsQXJ0LnNyYyA9ICdhc3NldHMvc3ByaXRlcy9rb2dhbmVfdGl0bGUucG5nJztcbiAgICAgIHRoaXMuZWxHb2FsQXJ0LmFsdCA9ICdcdTMwQjlcdTMwREVcdTMwREJcdTMwOTJcdTYzQjJcdTMwNTJcdTMwOEJcdTVDMEZcdTlFQTZcdTZDQTJcdTMwNTNcdTMwNENcdTMwNkQnO1xuICAgIH1cbiAgICBpZiAodGhpcy5lbEdvYWxIZWFkbGluZSkgdGhpcy5lbEdvYWxIZWFkbGluZS50ZXh0Q29udGVudCA9ICdcdTg0M0RcdTRFMEJcdTdENDJcdTRFODZcdUZGMDEnO1xuICAgIGlmICh0aGlzLmVsR29hbFNpZ25hbFJvdykge1xuICAgICAgdGhpcy5lbEdvYWxTaWduYWxSb3cudGV4dENvbnRlbnQgPSBgXHU1MjMwXHU5MDU0XHU5NjhFXHVGRjFBJHtyZWFjaGVkfSAvICR7Q0hBTExFTkdFXzEwMF9TVEVQU30gXHU5NjhFYDtcbiAgICB9XG4gICAgaWYgKHRoaXMuZWxHb2FsTGFiZWwxKSB0aGlzLmVsR29hbExhYmVsMS50ZXh0Q29udGVudCA9ICdcdTRFQ0FcdTU2REVcdTMwNkVcdTUyMzBcdTkwNTRcdTk2OEUnO1xuICAgIGlmICh0aGlzLmVsR29hbFRpbWUpIHRoaXMuZWxHb2FsVGltZS50ZXh0Q29udGVudCA9IGAke3JlYWNoZWR9IC8gMTAwIFx1OTY4RWA7XG4gICAgaWYgKHRoaXMuZWxHb2FsU3ViMSkge1xuICAgICAgdGhpcy5lbEdvYWxTdWIxLnRleHRDb250ZW50ID0gYFx1MzBCRlx1MzBBNFx1MzBFMCAke3RoaXMucnVuRWxhcHNlZC50b0ZpeGVkKDIpfSBcdTc5RDJgO1xuICAgICAgdGhpcy5lbEdvYWxTdWIxLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIH1cbiAgICBpZiAodGhpcy5lbEdvYWxMYWJlbDIpIHRoaXMuZWxHb2FsTGFiZWwyLnRleHRDb250ZW50ID0gJzEwMFx1MzBDMVx1MzBFM1x1MzBFQ1x1MzBGM1x1MzBCOCBcdTgxRUFcdTVERjFcdTMwRDlcdTMwQjlcdTMwQzgnO1xuICAgIGlmICh0aGlzLmVsR29hbEJlc3QpIHtcbiAgICAgIHRoaXMuZWxHb2FsQmVzdC50ZXh0Q29udGVudCA9IGAke3RoaXMuYmVzdDEwMC5iZXN0Rmxvb3J9IC8gMTAwIFx1OTY4RWA7XG4gICAgfVxuICAgIGlmICh0aGlzLmVsR29hbFN1YjIpIHtcbiAgICAgIGlmICh0aGlzLmJlc3QxMDAuYmVzdENsZWFyVGltZSAhPT0gbnVsbCkge1xuICAgICAgICB0aGlzLmVsR29hbFN1YjIudGV4dENvbnRlbnQgPSBgXHU2NzAwXHU5MDFGXHUzMEFGXHUzMEVBXHUzMEEyICR7dGhpcy5iZXN0MTAwLmJlc3RDbGVhclRpbWUudG9GaXhlZCgyKX0gXHU3OUQyYDtcbiAgICAgICAgdGhpcy5lbEdvYWxTdWIyLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5lbEdvYWxTdWIyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgfVxuICAgIH1cbiAgICB0aGlzLmVsR29hbE5ld1JlY29yZD8uY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIWlzTmV3QmVzdEZsb29yKTtcblxuICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHRlbGVwb3J0VG9TdGVwKHN0ZXA6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHRvdGFsU3RlcHMgPSBnZXRUb3RhbFN0ZXBzRm9yTW9kZSh0aGlzLm1vZGUpO1xuICAgIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBNYXRoLm1pbih0b3RhbFN0ZXBzLCBNYXRoLmZsb29yKHN0ZXApKSk7XG4gICAgY29uc3QgcCA9IHRoaXMucGxhdGZvcm1zW2NsYW1wZWRdO1xuICAgIGlmICghcCkgcmV0dXJuO1xuICAgIHRoaXMucGxheWVyLnggPSBwLng7XG4gICAgdGhpcy5wbGF5ZXIueSA9IHAueTtcbiAgICB0aGlzLnBsYXllci52eCA9IDA7XG4gICAgdGhpcy5wbGF5ZXIudnkgPSAwO1xuICAgIHRoaXMucGxheWVyLm9uR3JvdW5kID0gdHJ1ZTtcbiAgICB0aGlzLnBsYXllci5zdGFuZGluZ1N0ZXAgPSBjbGFtcGVkO1xuICAgIHRoaXMucGxheWVyLm1heFN0ZXAgPSBNYXRoLm1heCh0aGlzLnBsYXllci5tYXhTdGVwLCBjbGFtcGVkKTtcbiAgICB0aGlzLnBsYXllci53aXJlUmVhZHkgPSB0cnVlO1xuICAgIHRoaXMucGxheWVyLndpcmVBY3RpdmUgPSBmYWxzZTtcbiAgICB0aGlzLmFjdGl2ZUhvb2sgPSBudWxsO1xuXG4gICAgLy8gU25hcCBjYW1lcmEgdXAgdG8gdGhlIHRlbGVwb3J0ZWQgZmxvb3Igc28gdmlzaWJsZSBib3R0b20gJiBza3kgbWF0Y2ggaW1tZWRpYXRlbHlcbiAgICB0aGlzLndvcmxkLnJlc2V0Q2FtZXJhKHRoaXMuZ2V0SGlnaGVzdEZsb29yWSgpKTtcbiAgICB0aGlzLmNoZWNrU3RlcFByb2dyZXNzKGNsYW1wZWQpO1xuICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgdGhpcy5zeW5jVUkoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1RvYXN0KG1zZzogc3RyaW5nLCBkdXJhdGlvbiA9IDIuNCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5lbFRvYXN0KSByZXR1cm47XG4gICAgdGhpcy5lbFRvYXN0LnRleHRDb250ZW50ID0gbXNnO1xuICAgIHRoaXMuZWxUb2FzdC5jbGFzc0xpc3QuYWRkKCdzaG93Jyk7XG4gICAgdGhpcy50b2FzdFRpbWVyID0gZHVyYXRpb247XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZVBsYXRmb3JtcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxhdGZvcm1zKSB7XG4gICAgICBwLnByZXZYID0gcC54O1xuICAgICAgcC5wcmV2WSA9IHAueTtcblxuICAgICAgaWYgKHAubW92ZUFtcFggPiAwKSB7XG4gICAgICAgIHAueCA9IHAuYmFzZVggKyBNYXRoLnNpbih0aGlzLnBsYXRmb3JtVGltZSAqIHAubW92ZVNwZWVkWCArIHAubW92ZVBoYXNlWCkgKiBwLm1vdmVBbXBYO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcC54ID0gcC5iYXNlWDtcbiAgICAgIH1cblxuICAgICAgaWYgKHAubW92ZUFtcFkgPiAwKSB7XG4gICAgICAgIHAueSA9IHAuYmFzZVkgKyBNYXRoLnNpbih0aGlzLnBsYXRmb3JtVGltZSAqIHAubW92ZVNwZWVkWSArIHAubW92ZVBoYXNlWSkgKiBwLm1vdmVBbXBZO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgcC55ID0gcC5iYXNlWTtcbiAgICAgIH1cblxuICAgICAgcC5kZWx0YVggPSBwLnggLSBwLnByZXZYO1xuICAgICAgcC5kZWx0YVkgPSBwLnkgLSBwLnByZXZZO1xuICAgICAgcC52eCA9IGR0ID4gMCA/IHAuZGVsdGFYIC8gZHQgOiAwO1xuICAgICAgcC52eSA9IGR0ID4gMCA/IHAuZGVsdGFZIC8gZHQgOiAwO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluZEJlc3RXaXJlSG9vayhtb3ZlRGlyOiAtMSB8IDAgfCAxKTogSG9va0RhdGEgfCBudWxsIHtcbiAgICBpZiAodGhpcy5wbGF5ZXIub25Hcm91bmQgfHwgIXRoaXMucGxheWVyLndpcmVSZWFkeSB8fCB0aGlzLnBsYXllci53aXJlQWN0aXZlKSB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG5cbiAgICBjb25zdCBweCA9IHRoaXMucGxheWVyLng7XG4gICAgY29uc3QgcHkgPSB0aGlzLnBsYXllci55ICsgMS4xO1xuXG4gICAgbGV0IGJlc3REaXJIb29rOiBIb29rRGF0YSB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0RGlyU2NvcmUgPSBJbmZpbml0eTtcbiAgICBsZXQgYmVzdEFueUhvb2s6IEhvb2tEYXRhIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3RBbnlTY29yZSA9IEluZmluaXR5O1xuXG4gICAgZm9yIChjb25zdCBoIG9mIHRoaXMuaG9va3MpIHtcbiAgICAgIGNvbnN0IGR4ID0gaC54IC0gcHg7XG4gICAgICBjb25zdCBkeSA9IGgueSAtIHB5O1xuICAgICAgaWYgKGR5IDwgMC40NSB8fCBkeSA+IDguOCkgY29udGludWU7XG4gICAgICBpZiAoTWF0aC5hYnMoZHgpID4gOS40KSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGRpc3QgPSBNYXRoLmh5cG90KGR4LCBkeSk7XG4gICAgICBpZiAoZGlzdCA+IFdJUkVfUkFOR0UgfHwgZGlzdCA8IDEuMSkgY29udGludWU7XG5cbiAgICAgIGNvbnN0IHNjb3JlID0gZGlzdCAtIGR5ICogMC4yMjtcblxuICAgICAgaWYgKHNjb3JlIDwgYmVzdEFueVNjb3JlKSB7XG4gICAgICAgIGJlc3RBbnlTY29yZSA9IHNjb3JlO1xuICAgICAgICBiZXN0QW55SG9vayA9IGg7XG4gICAgICB9XG5cbiAgICAgIGlmIChtb3ZlRGlyICE9PSAwICYmIGR4ICogbW92ZURpciA+IC0wLjYpIHtcbiAgICAgICAgY29uc3QgZGlyU2NvcmUgPSBkaXN0IC0gZHkgKiAwLjI1IC0gKGR4ICogbW92ZURpciA+IDAuNCA/IDEuNSA6IDApO1xuICAgICAgICBpZiAoZGlyU2NvcmUgPCBiZXN0RGlyU2NvcmUpIHtcbiAgICAgICAgICBiZXN0RGlyU2NvcmUgPSBkaXJTY29yZTtcbiAgICAgICAgICBiZXN0RGlySG9vayA9IGg7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAobW92ZURpciAhPT0gMCAmJiBiZXN0RGlySG9vaykge1xuICAgICAgcmV0dXJuIGJlc3REaXJIb29rO1xuICAgIH1cbiAgICByZXR1cm4gYmVzdEFueUhvb2s7XG4gIH1cblxuICBwcml2YXRlIGNoZWNrU3RlcFByb2dyZXNzKHN0ZXA6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGdvYWxTdGVwID0gZ2V0VG90YWxTdGVwc0Zvck1vZGUodGhpcy5tb2RlKTtcbiAgICBjb25zdCBwcmV2TWF4ID0gdGhpcy5wbGF5ZXIubWF4U3RlcDtcbiAgICBpZiAoc3RlcCA+IHRoaXMucGxheWVyLm1heFN0ZXApIHtcbiAgICAgIHRoaXMucGxheWVyLm1heFN0ZXAgPSBzdGVwO1xuICAgIH1cblxuICAgIGxldCBzaG93ZWRQcmlvcml0eVRvYXN0ID0gZmFsc2U7XG5cbiAgICBpZiAodGhpcy5tb2RlID09PSAnbm9ybWFsMzAnKSB7XG4gICAgICAvLyBVcGRhdGUgY2hlY2twb2ludCBldmVyeSA1IHN0ZXBzICg1LCAxMCwgMTUsIDIwLCAyNSlcbiAgICAgIGZvciAoY29uc3QgY3Agb2YgQ0hFQ0tQT0lOVF9TVEVQUykge1xuICAgICAgICBpZiAoc3RlcCA+PSBjcCAmJiB0aGlzLnBsYXllci5jaGVja3BvaW50U3RlcCA8IGNwKSB7XG4gICAgICAgICAgdGhpcy5wbGF5ZXIuY2hlY2twb2ludFN0ZXAgPSBjcDtcbiAgICAgICAgICB0aGlzLndvcmxkLm1hcmtDaGVja3BvaW50QWN0aXZhdGVkKGNwKTtcbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlDaGVja3BvaW50KCk7XG4gICAgICAgICAgY29uc3QgY3BQbGF0ID0gdGhpcy5wbGF0Zm9ybXNbY3BdO1xuICAgICAgICAgIGlmIChjcFBsYXQpIHtcbiAgICAgICAgICAgIHRoaXMud29ybGQuc3Bhd25CdXJzdChjcFBsYXQueCwgY3BQbGF0LnkgKyAxLjIsIDB4NjZmZmJhLCAxNiwgNS4wKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgdGhpcy5zaG93VG9hc3QoYFx1MzBDMVx1MzBBN1x1MzBDM1x1MzBBRlx1MzBERFx1MzBBNFx1MzBGM1x1MzBDOCAke2NwfVx1NkJCNSBcdTUyMzBcdTkwNTRcdUZGMDFgLCAyLjQpO1xuICAgICAgICAgIHNob3dlZFByaW9yaXR5VG9hc3QgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfSBlbHNlIGlmICh0aGlzLnBsYXllci5tYXhTdGVwID4gcHJldk1heCAmJiB0aGlzLnBsYXllci5tYXhTdGVwID4gdGhpcy5iZXN0MTAwLmJlc3RGbG9vcikge1xuICAgICAgLy8gUGVyc2lzdCBiZXN0IGZsb29yIGV2ZXJ5IDEwIGZsb29ycyBkdXJpbmcgbG9uZyBydW5zIChhbmQgYWx3YXlzIG9uIGZpbmlzaClcbiAgICAgIGlmICh0aGlzLnBsYXllci5tYXhTdGVwICUgMTAgPT09IDApIHtcbiAgICAgICAgdGhpcy5iZXN0MTAwLmJlc3RGbG9vciA9IHRoaXMucGxheWVyLm1heFN0ZXA7XG4gICAgICAgIHRoaXMuc2F2ZUNoYWxsZW5nZTEwMFJlY29yZCgpO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFNlY3Rpb24gLyBtaWxlc3RvbmUgbm90aWNlc1xuICAgIGNvbnN0IHNlY3Rpb25Ob3RpY2UgPSBnZXRTZWN0aW9uTm90aWNlRm9yU3RlcChzdGVwLCB0aGlzLm1vZGUpO1xuICAgIGlmIChzZWN0aW9uTm90aWNlICYmICF0aGlzLnNob3duU2VjdGlvbk5vdGljZXMuaGFzKHNlY3Rpb25Ob3RpY2UuaWQpKSB7XG4gICAgICB0aGlzLnNob3duU2VjdGlvbk5vdGljZXMuYWRkKHNlY3Rpb25Ob3RpY2UuaWQpO1xuICAgICAgdGhpcy5zaG93VG9hc3Qoc2VjdGlvbk5vdGljZS50ZXh0LCAzLjApO1xuICAgICAgc2hvd2VkUHJpb3JpdHlUb2FzdCA9IHRydWU7XG4gICAgfVxuXG4gICAgLy8gQW5ub3VuY2Ugem9uZSB0cmFuc2l0aW9uc1xuICAgIGNvbnN0IG5ld1pvbmUgPSBnZXRab25lRm9yU3RlcChzdGVwLCB0aGlzLm1vZGUpO1xuICAgIGlmIChuZXdab25lICE9PSB0aGlzLmN1cnJlbnRab25lICYmIHN0ZXAgPiAwICYmIHN0ZXAgPCBnb2FsU3RlcCkge1xuICAgICAgdGhpcy5jdXJyZW50Wm9uZSA9IG5ld1pvbmU7XG4gICAgICBpZiAoIXNob3dlZFByaW9yaXR5VG9hc3QgJiYgdGhpcy50b2FzdFRpbWVyIDw9IDAuMSkge1xuICAgICAgICB0aGlzLnNob3dUb2FzdChgXHUzMEE4XHUzMEVBXHUzMEEyXHU1MjMwXHU5MDU0XHVGRjFBJHtnZXRab25lTGFiZWwobmV3Wm9uZSl9YCwgMi4yKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBHb2FsIGNoZWNrIChTdGVwIDMwIGluIG5vcm1hbDMwOyBTdGVwIDEwMCBNb29uIGxhbmRpbmcgaW4gY2hhbGxlbmdlMTAwKVxuICAgIGlmIChzdGVwID49IGdvYWxTdGVwICYmIHRoaXMuc2NyZWVuID09PSAncGxheWluZycpIHtcbiAgICAgIHRoaXMudHJpZ2dlckdvYWwoKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlc3Bhd25BdENoZWNrcG9pbnQoKTogdm9pZCB7XG4gICAgY29uc3QgY3BQbGF0ID0gdGhpcy5wbGF0Zm9ybXNbdGhpcy5wbGF5ZXIuY2hlY2twb2ludFN0ZXBdID8/IHRoaXMucGxhdGZvcm1zWzBdO1xuICAgIHRoaXMucGxheWVyLnggPSBjcFBsYXQueDtcbiAgICB0aGlzLnBsYXllci55ID0gY3BQbGF0Lnk7XG4gICAgdGhpcy5wbGF5ZXIudnggPSAwO1xuICAgIHRoaXMucGxheWVyLnZ5ID0gMDtcbiAgICB0aGlzLnBsYXllci5vbkdyb3VuZCA9IHRydWU7XG4gICAgdGhpcy5wbGF5ZXIuc3RhbmRpbmdTdGVwID0gY3BQbGF0LnN0ZXA7XG4gICAgdGhpcy5wbGF5ZXIud2lyZVJlYWR5ID0gdHJ1ZTtcbiAgICB0aGlzLnBsYXllci53aXJlQWN0aXZlID0gZmFsc2U7XG4gICAgdGhpcy5hY3RpdmVIb29rID0gbnVsbDtcbiAgICB0aGlzLnBsYXllci5zcXVhc2hYID0gMS4yNDtcbiAgICB0aGlzLnBsYXllci5zcXVhc2hZID0gMC43ODtcblxuICAgIHRoaXMuYXVkaW8ucGxheVJlc3Bhd24oKTtcbiAgICB0aGlzLndvcmxkLnNwYXduQnVyc3QoY3BQbGF0LngsIGNwUGxhdC55ICsgMC44LCAweGZmZTA2NiwgMTIsIDQuMik7XG4gICAgaWYgKGNwUGxhdC5zdGVwID4gMCkge1xuICAgICAgdGhpcy5zaG93VG9hc3QoYCR7Y3BQbGF0LnN0ZXB9XHU2QkI1XHUzMDZFXHUzMEMxXHUzMEE3XHUzMEMzXHUzMEFGXHUzMEREXHUzMEE0XHUzMEYzXHUzMEM4XHUzMDRCXHUzMDg5XHU1RkE5XHU1RTMwXHVGRjAxYCwgMi4wKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGZpeGVkVXBkYXRlKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnNpbVRpbWUgKz0gZHQ7XG5cbiAgICBpZiAodGhpcy50b2FzdFRpbWVyID4gMCkge1xuICAgICAgdGhpcy50b2FzdFRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy50b2FzdFRpbWVyIC0gZHQpO1xuICAgICAgaWYgKHRoaXMudG9hc3RUaW1lciA9PT0gMCkge1xuICAgICAgICB0aGlzLmVsVG9hc3Q/LmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnBsYXllci5zcXVhc2hYICs9ICgxIC0gdGhpcy5wbGF5ZXIuc3F1YXNoWCkgKiBNYXRoLm1pbigxLCBkdCAqIDE1KTtcbiAgICB0aGlzLnBsYXllci5zcXVhc2hZICs9ICgxIC0gdGhpcy5wbGF5ZXIuc3F1YXNoWSkgKiBNYXRoLm1pbigxLCBkdCAqIDE1KTtcblxuICAgIGlmICh0aGlzLnBhdXNlZCkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLnBsYXRmb3JtVGltZSArPSBkdDtcbiAgICAgIHRoaXMudXBkYXRlUGxhdGZvcm1zKGR0KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyAzLXNlY29uZCBzdGFydCBjb3VudGRvd24gKFwiM1wiLCBcIjJcIiwgXCIxXCIpXG4gICAgaWYgKHRoaXMuY291bnRkb3duUmVtYWluaW5nID4gMCkge1xuICAgICAgdGhpcy5jb3VudGRvd25SZW1haW5pbmcgLT0gZHQ7XG4gICAgICBpZiAodGhpcy5jb3VudGRvd25SZW1haW5pbmcgPD0gVElNRV9FUFNJTE9OKSB7XG4gICAgICAgIHRoaXMuY291bnRkb3duUmVtYWluaW5nID0gMDtcbiAgICAgICAgdGhpcy5nb0Jhbm5lclJlbWFpbmluZyA9IEdPX0RJU1BMQVlfRFVSQVRJT047XG4gICAgICAgIHRoaXMuaW5wdXQuc2V0VG91Y2hFbmFibGVkKHRydWUpO1xuICAgICAgICB0aGlzLnN5bmNDb3VudGRvd25VSSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5pbnB1dC5wb2xsKCk7XG4gICAgICAgIHRoaXMuc3luY0NvdW50ZG93blVJKCk7XG4gICAgICAgIHRoaXMuc3luY1B1YmxpY1N0YXRlKCk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9IGVsc2UgaWYgKHRoaXMuZ29CYW5uZXJSZW1haW5pbmcgPiAwKSB7XG4gICAgICB0aGlzLmdvQmFubmVyUmVtYWluaW5nIC09IGR0O1xuICAgICAgaWYgKHRoaXMuZ29CYW5uZXJSZW1haW5pbmcgPD0gVElNRV9FUFNJTE9OKSB7XG4gICAgICAgIHRoaXMuZ29CYW5uZXJSZW1haW5pbmcgPSAwO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jQ291bnRkb3duVUkoKTtcbiAgICB9XG5cbiAgICB0aGlzLnBsYXRmb3JtVGltZSArPSBkdDtcbiAgICB0aGlzLnVwZGF0ZVBsYXRmb3JtcyhkdCk7XG4gICAgdGhpcy5ydW5FbGFwc2VkICs9IGR0O1xuICAgIGNvbnN0IGlucCA9IHRoaXMuaW5wdXQucG9sbCgpO1xuXG4gICAgaWYgKGlucC5tb3ZlRGlyICE9PSAwKSB7XG4gICAgICB0aGlzLnBsYXllci5mYWNpbmcgPSBpbnAubW92ZURpcjtcbiAgICB9XG5cbiAgICAvLyBKdW1wIGJ1ZmZlciAmIGNveW90ZSB0aW1lXG4gICAgaWYgKGlucC5qdW1wUHJlc3NlZCkge1xuICAgICAgdGhpcy5wbGF5ZXIuanVtcEJ1ZmZlclRpbWVyID0gSlVNUF9CVUZGRVJfVElNRTtcbiAgICB9IGVsc2UgaWYgKHRoaXMucGxheWVyLmp1bXBCdWZmZXJUaW1lciA+IDApIHtcbiAgICAgIHRoaXMucGxheWVyLmp1bXBCdWZmZXJUaW1lciA9IE1hdGgubWF4KDAsIHRoaXMucGxheWVyLmp1bXBCdWZmZXJUaW1lciAtIGR0KTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5wbGF5ZXIub25Hcm91bmQpIHtcbiAgICAgIHRoaXMucGxheWVyLmNveW90ZVRpbWVyID0gQ09ZT1RFX1RJTUU7XG4gICAgfSBlbHNlIGlmICh0aGlzLnBsYXllci5jb3lvdGVUaW1lciA+IDApIHtcbiAgICAgIHRoaXMucGxheWVyLmNveW90ZVRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5wbGF5ZXIuY295b3RlVGltZXIgLSBkdCk7XG4gICAgfVxuXG4gICAgLy8gQ2FycnkgcGxheWVyIGFsb25nIHdpdGggbW92aW5nIHBsYXRmb3JtJ3MgZXhhY3QgZGVsdGEgbW92ZW1lbnRcbiAgICBjb25zdCBzdGFuZGluZ1BsYXRCZWZvcmUgPSB0aGlzLnBsYXllci5vbkdyb3VuZCA/IHRoaXMucGxhdGZvcm1zW3RoaXMucGxheWVyLnN0YW5kaW5nU3RlcF0gOiBudWxsO1xuICAgIGlmICh0aGlzLnBsYXllci5vbkdyb3VuZCAmJiBzdGFuZGluZ1BsYXRCZWZvcmUpIHtcbiAgICAgIHRoaXMucGxheWVyLnggKz0gc3RhbmRpbmdQbGF0QmVmb3JlLmRlbHRhWDtcbiAgICAgIHRoaXMucGxheWVyLnkgPSBzdGFuZGluZ1BsYXRCZWZvcmUueTtcbiAgICB9XG5cbiAgICAvLyBQcmUtaGlnaGxpZ2h0IGJlc3QgQWlyIFdpcmUgaG9vayB3aGlsZSBhaXJib3JuZSBhbmQgd2lyZVJlYWR5XG4gICAgdGhpcy50YXJnZXRIb29rID0gdGhpcy5maW5kQmVzdFdpcmVIb29rKGlucC5tb3ZlRGlyKTtcblxuICAgIC8vIFRyaWdnZXIgQWlyIFdpcmUgKDEgY2hhcmdlIHBlciBqdW1wLCBuZXZlciBjb25zdW1lZCBvbiBtaXNzKVxuICAgIGlmIChpbnAud2lyZVByZXNzZWQgJiYgIXRoaXMucGxheWVyLm9uR3JvdW5kICYmIHRoaXMucGxheWVyLndpcmVSZWFkeSAmJiB0aGlzLnRhcmdldEhvb2spIHtcbiAgICAgIHRoaXMucGxheWVyLndpcmVSZWFkeSA9IGZhbHNlO1xuICAgICAgdGhpcy5wbGF5ZXIud2lyZUFjdGl2ZSA9IHRydWU7XG4gICAgICB0aGlzLnBsYXllci53aXJlSG9va0lkID0gdGhpcy50YXJnZXRIb29rLmlkO1xuICAgICAgdGhpcy5wbGF5ZXIud2lyZVRpbWVyID0gV0lSRV9EVVJBVElPTjtcbiAgICAgIHRoaXMuYWN0aXZlSG9vayA9IHRoaXMudGFyZ2V0SG9vaztcbiAgICAgIHRoaXMud2lyZVN0YXJ0WCA9IHRoaXMucGxheWVyLng7XG4gICAgICB0aGlzLndpcmVTdGFydFkgPSB0aGlzLnBsYXllci55O1xuXG4gICAgICBpZiAodGhpcy5hY3RpdmVIb29rLnggPiB0aGlzLnBsYXllci54ICsgMC4xKSB0aGlzLnBsYXllci5mYWNpbmcgPSAxO1xuICAgICAgZWxzZSBpZiAodGhpcy5hY3RpdmVIb29rLnggPCB0aGlzLnBsYXllci54IC0gMC4xKSB0aGlzLnBsYXllci5mYWNpbmcgPSAtMTtcblxuICAgICAgdGhpcy5wbGF5ZXIuc3F1YXNoWCA9IDAuODtcbiAgICAgIHRoaXMucGxheWVyLnNxdWFzaFkgPSAxLjI4O1xuICAgICAgdGhpcy5hdWRpby5wbGF5V2lyZSgpO1xuICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KHRoaXMuYWN0aXZlSG9vay54LCB0aGlzLmFjdGl2ZUhvb2sueSwgMHg1ZWYyZmYsIDEyLCA0LjYpO1xuICAgIH1cblxuICAgIC8vIEFjdGl2ZSBXaXJlIFB1bGwgTW90aW9uXG4gICAgaWYgKHRoaXMucGxheWVyLndpcmVBY3RpdmUgJiYgdGhpcy5hY3RpdmVIb29rKSB7XG4gICAgICB0aGlzLnBsYXllci53aXJlVGltZXIgLT0gZHQ7XG4gICAgICBjb25zdCB0ID0gTWF0aC5taW4oMSwgMSAtIHRoaXMucGxheWVyLndpcmVUaW1lciAvIFdJUkVfRFVSQVRJT04pO1xuICAgICAgY29uc3QgZWFzZWQgPSAxIC0gTWF0aC5wb3coMSAtIHQsIDIuMik7XG4gICAgICBjb25zdCBkZXN0WCA9IHRoaXMuYWN0aXZlSG9vay54O1xuICAgICAgY29uc3QgZGVzdFkgPSB0aGlzLmFjdGl2ZUhvb2sueSAtIDAuNTU7XG5cbiAgICAgIGNvbnN0IG5leHRYID0gdGhpcy53aXJlU3RhcnRYICsgKGRlc3RYIC0gdGhpcy53aXJlU3RhcnRYKSAqIGVhc2VkO1xuICAgICAgY29uc3QgbmV4dFkgPSB0aGlzLndpcmVTdGFydFkgKyAoZGVzdFkgLSB0aGlzLndpcmVTdGFydFkpICogZWFzZWQ7XG4gICAgICB0aGlzLnBsYXllci52eCA9IChuZXh0WCAtIHRoaXMucGxheWVyLngpIC8gZHQ7XG4gICAgICB0aGlzLnBsYXllci52eSA9IChuZXh0WSAtIHRoaXMucGxheWVyLnkpIC8gZHQ7XG4gICAgICB0aGlzLnBsYXllci54ID0gbmV4dFg7XG4gICAgICB0aGlzLnBsYXllci55ID0gbmV4dFk7XG5cbiAgICAgIGlmICh0aGlzLnBsYXllci53aXJlVGltZXIgPD0gMCkge1xuICAgICAgICBjb25zdCBkeCA9IHRoaXMuYWN0aXZlSG9vay54IC0gdGhpcy53aXJlU3RhcnRYO1xuICAgICAgICBjb25zdCBkaXJTaWduID0gaW5wLm1vdmVEaXIgIT09IDAgPyBpbnAubW92ZURpciA6IGR4ID49IDAgPyAxIDogLTE7XG4gICAgICAgIHRoaXMucGxheWVyLndpcmVBY3RpdmUgPSBmYWxzZTtcbiAgICAgICAgdGhpcy5wbGF5ZXIud2lyZUhvb2tJZCA9IG51bGw7XG4gICAgICAgIHRoaXMuYWN0aXZlSG9vayA9IG51bGw7XG4gICAgICAgIHRoaXMucGxheWVyLnZ4ID0gZGlyU2lnbiAqIFdJUkVfUkVMRUFTRV9WWF9CT09TVDtcbiAgICAgICAgdGhpcy5wbGF5ZXIudnkgPSBXSVJFX1JFTEVBU0VfVlk7XG4gICAgICAgIHRoaXMucGxheWVyLnNxdWFzaFggPSAwLjg1O1xuICAgICAgICB0aGlzLnBsYXllci5zcXVhc2hZID0gMS4yO1xuICAgICAgfVxuICAgICAgdGhpcy5zeW5jUHVibGljU3RhdGUoKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICAvLyBIb3Jpem9udGFsIG1vdmVtZW50XG4gICAgY29uc3QgdGFyZ2V0VnggPSBpbnAubW92ZVggKiBNT1ZFX1NQRUVEO1xuICAgIGNvbnN0IGFjY2VsID0gdGhpcy5wbGF5ZXIub25Hcm91bmQgPyBHUk9VTkRfQUNDRUwgOiBBSVJfQUNDRUw7XG4gICAgaWYgKHRoaXMucGxheWVyLnZ4IDwgdGFyZ2V0VngpIHtcbiAgICAgIHRoaXMucGxheWVyLnZ4ID0gTWF0aC5taW4odGFyZ2V0VngsIHRoaXMucGxheWVyLnZ4ICsgYWNjZWwgKiBkdCk7XG4gICAgfSBlbHNlIGlmICh0aGlzLnBsYXllci52eCA+IHRhcmdldFZ4KSB7XG4gICAgICB0aGlzLnBsYXllci52eCA9IE1hdGgubWF4KHRhcmdldFZ4LCB0aGlzLnBsYXllci52eCAtIGFjY2VsICogZHQpO1xuICAgIH1cblxuICAgIC8vIEV4ZWN1dGUgSnVtcFxuICAgIGlmICh0aGlzLnBsYXllci5qdW1wQnVmZmVyVGltZXIgPiAwICYmIHRoaXMucGxheWVyLmNveW90ZVRpbWVyID4gMCkge1xuICAgICAgY29uc3QgbGlmdEJvbnVzID1cbiAgICAgICAgc3RhbmRpbmdQbGF0QmVmb3JlICYmIHN0YW5kaW5nUGxhdEJlZm9yZS52eSA+IDAgPyBzdGFuZGluZ1BsYXRCZWZvcmUudnkgKiAwLjI1IDogMDtcbiAgICAgIHRoaXMucGxheWVyLnZ5ID0gSlVNUF9TUEVFRCArIGxpZnRCb251cztcbiAgICAgIHRoaXMucGxheWVyLm9uR3JvdW5kID0gZmFsc2U7XG4gICAgICB0aGlzLnBsYXllci5jb3lvdGVUaW1lciA9IDA7XG4gICAgICB0aGlzLnBsYXllci5qdW1wQnVmZmVyVGltZXIgPSAwO1xuICAgICAgdGhpcy5wbGF5ZXIuc3F1YXNoWCA9IDAuNzg7XG4gICAgICB0aGlzLnBsYXllci5zcXVhc2hZID0gMS4yODtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUp1bXAoKTtcbiAgICAgIHRoaXMud29ybGQuc3Bhd25CdXJzdCh0aGlzLnBsYXllci54LCB0aGlzLnBsYXllci55ICsgMC4xLCAweGZmZjBiMywgNywgMi44KTtcbiAgICB9XG5cbiAgICAvLyBWYXJpYWJsZSBqdW1wIGhlaWdodFxuICAgIGlmICghaW5wLmp1bXBIZWxkICYmIHRoaXMucGxheWVyLnZ5ID4gNy41KSB7XG4gICAgICB0aGlzLnBsYXllci52eSAtPSBHUkFWSVRZICogMC45ICogZHQ7XG4gICAgfVxuXG4gICAgLy8gQXBwbHkgR3Jhdml0eVxuICAgIGlmICghdGhpcy5wbGF5ZXIub25Hcm91bmQpIHtcbiAgICAgIHRoaXMucGxheWVyLnZ5ID0gTWF0aC5tYXgoTUFYX0ZBTExfU1BFRUQsIHRoaXMucGxheWVyLnZ5IC0gR1JBVklUWSAqIGR0KTtcbiAgICB9XG5cbiAgICBjb25zdCBwcmV2WCA9IHRoaXMucGxheWVyLng7XG4gICAgY29uc3QgcHJldlkgPSB0aGlzLnBsYXllci55O1xuICAgIHRoaXMucGxheWVyLnggKz0gdGhpcy5wbGF5ZXIudnggKiBkdDtcbiAgICB0aGlzLnBsYXllci55ICs9IHRoaXMucGxheWVyLnZ5ICogZHQ7XG5cbiAgICAvLyBLZWVwIHdpdGhpbiBob3Jpem9udGFsIHBsYXlmaWVsZCBib3VuZHNcbiAgICB0aGlzLnBsYXllci54ID0gTWF0aC5tYXgoLVNUQUdFX0hBTEZfV0lEVEgsIE1hdGgubWluKFNUQUdFX0hBTEZfV0lEVEgsIHRoaXMucGxheWVyLngpKTtcblxuICAgIC8vIENoZWNrIGlmIHdhbGtlZCBvZmYgY3VycmVudCBwbGF0Zm9ybVxuICAgIGlmICh0aGlzLnBsYXllci5vbkdyb3VuZCkge1xuICAgICAgY29uc3QgY3VyUGxhdCA9IHRoaXMucGxhdGZvcm1zW3RoaXMucGxheWVyLnN0YW5kaW5nU3RlcF07XG4gICAgICBpZiAoIWN1clBsYXQgfHwgTWF0aC5hYnModGhpcy5wbGF5ZXIueCAtIGN1clBsYXQueCkgPiBjdXJQbGF0LndpZHRoICogMC41ICsgUExBWUVSX0hBTEZfVykge1xuICAgICAgICB0aGlzLnBsYXllci5vbkdyb3VuZCA9IGZhbHNlO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5wbGF5ZXIueSA9IGN1clBsYXQueTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBPbmUtV2F5IFBsYXRmb3JtIExhbmRpbmcgZXZhbHVhdGVkIGluIHJlbGF0aXZlIGNvb3JkaW5hdGVzXG4gICAgaWYgKCF0aGlzLnBsYXllci5vbkdyb3VuZCkge1xuICAgICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxhdGZvcm1zKSB7XG4gICAgICAgIGNvbnN0IHJlbFZ5ID0gdGhpcy5wbGF5ZXIudnkgLSBwLnZ5O1xuICAgICAgICBpZiAocmVsVnkgPiAwLjA1KSBjb250aW51ZTtcblxuICAgICAgICBjb25zdCByZWxQcmV2WSA9IHByZXZZIC0gcC5wcmV2WTtcbiAgICAgICAgY29uc3QgcmVsQ3VyclkgPSB0aGlzLnBsYXllci55IC0gcC55O1xuICAgICAgICBpZiAocmVsUHJldlkgPCAtMC4xNiB8fCByZWxDdXJyWSA+IDAuMSkgY29udGludWU7XG5cbiAgICAgICAgY29uc3QgZGVub20gPSByZWxQcmV2WSAtIHJlbEN1cnJZO1xuICAgICAgICBjb25zdCB0Q3Jvc3MgPSBkZW5vbSA+IDFlLTUgPyBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCByZWxQcmV2WSAvIGRlbm9tKSkgOiAxO1xuICAgICAgICBjb25zdCByZWxQcmV2WCA9IHByZXZYIC0gcC5wcmV2WDtcbiAgICAgICAgY29uc3QgcmVsQ3VyclggPSB0aGlzLnBsYXllci54IC0gcC54O1xuICAgICAgICBjb25zdCByZWxDcm9zc1ggPSByZWxQcmV2WCArIChyZWxDdXJyWCAtIHJlbFByZXZYKSAqIHRDcm9zcztcbiAgICAgICAgY29uc3QgaGFsZlJlYWNoID0gcC53aWR0aCAqIDAuNSArIFBMQVlFUl9IQUxGX1c7XG5cbiAgICAgICAgaWYgKE1hdGguYWJzKHJlbEN1cnJYKSA8PSBoYWxmUmVhY2ggfHwgTWF0aC5hYnMocmVsQ3Jvc3NYKSA8PSBoYWxmUmVhY2gpIHtcbiAgICAgICAgICB0aGlzLnBsYXllci55ID0gcC55O1xuICAgICAgICAgIHRoaXMucGxheWVyLnZ5ID0gMDtcbiAgICAgICAgICB0aGlzLnBsYXllci5vbkdyb3VuZCA9IHRydWU7XG4gICAgICAgICAgdGhpcy5wbGF5ZXIuc3RhbmRpbmdTdGVwID0gcC5zdGVwO1xuICAgICAgICAgIHRoaXMucGxheWVyLndpcmVSZWFkeSA9IHRydWU7XG4gICAgICAgICAgdGhpcy5wbGF5ZXIuc3F1YXNoWCA9IDEuMjQ7XG4gICAgICAgICAgdGhpcy5wbGF5ZXIuc3F1YXNoWSA9IDAuNzY7XG5cbiAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlMYW5kKCk7XG4gICAgICAgICAgdGhpcy53b3JsZC5zcGF3bkJ1cnN0KHRoaXMucGxheWVyLngsIHRoaXMucGxheWVyLnkgKyAwLjA1LCAweGZmZmZmZiwgNSwgMi4xKTtcbiAgICAgICAgICB0aGlzLmNoZWNrU3RlcFByb2dyZXNzKHAuc3RlcCk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBGYWxsIGNoZWNrOlxuICAgIC8vIC0gbm9ybWFsMzA6IGluc3RhbnQgY2hlY2twb2ludCByZXNwYXduXG4gICAgLy8gLSBjaGFsbGVuZ2UxMDA6IGluc3RhbnQgR2FtZSBPdmVyIHRoZSBtb21lbnQgS29nYW5lIGRyb3BzIGJlbG93IHRoZSBib3R0b20gZWRnZSBvZiB0aGUgc2NyZWVuIVxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICBpZiAodGhpcy5tb2RlID09PSAnY2hhbGxlbmdlMTAwJykge1xuICAgICAgICBjb25zdCBib3R0b21ZID0gdGhpcy53b3JsZC5nZXRWaXNpYmxlQm90dG9tWSgpO1xuICAgICAgICBpZiAodGhpcy5wbGF5ZXIueSA8IGJvdHRvbVkgLSAwLjM1KSB7XG4gICAgICAgICAgdGhpcy50cmlnZ2VyRmFsbEdhbWVPdmVyKCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjb25zdCBjcFBsYXQgPSB0aGlzLnBsYXRmb3Jtc1t0aGlzLnBsYXllci5jaGVja3BvaW50U3RlcF0gPz8gdGhpcy5wbGF0Zm9ybXNbMF07XG4gICAgICAgIGNvbnN0IGZhbGxGbG9vclkgPSBjcFBsYXQueSAtIDYuODtcbiAgICAgICAgaWYgKHRoaXMucGxheWVyLnkgPCBmYWxsRmxvb3JZKSB7XG4gICAgICAgICAgdGhpcy5yZXNwYXduQXRDaGVja3BvaW50KCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnN5bmNQdWJsaWNTdGF0ZSgpO1xuICB9XG5cbiAgc3RlcFNpbXVsYXRpb24oc2Vjb25kczogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgLyBGSVhFRF9EVCkpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgc3RlcHM7IGkrKykge1xuICAgICAgdGhpcy5maXhlZFVwZGF0ZShGSVhFRF9EVCk7XG4gICAgICBjb25zdCBpc0Zyb3plbiA9IHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5jb3VudGRvd25SZW1haW5pbmcgPiBUSU1FX0VQU0lMT047XG4gICAgICB0aGlzLndvcmxkLnN5bmMoXG4gICAgICAgIEZJWEVEX0RULFxuICAgICAgICB0aGlzLnNpbVRpbWUsXG4gICAgICAgIHRoaXMucGxheWVyLFxuICAgICAgICB0aGlzLnBsYXRmb3JtcyxcbiAgICAgICAgdGhpcy50YXJnZXRIb29rLFxuICAgICAgICB0aGlzLmFjdGl2ZUhvb2ssXG4gICAgICAgIHRoaXMuc2NyZWVuID09PSAndGl0bGUnLFxuICAgICAgICBpc0Zyb3plbixcbiAgICAgICAgdGhpcy5nZXRIaWdoZXN0Rmxvb3JZKCksXG4gICAgICApO1xuICAgIH1cbiAgICB0aGlzLnN5bmNQdWJsaWNTdGF0ZSgpO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBwcml2YXRlIGFjY3VtdWxhdG9yID0gMDtcblxuICB1cGRhdGVGcmFtZShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY2xhbXBlZER0ID0gTWF0aC5taW4oZHQsIDAuMDUpO1xuICAgIHRoaXMuYWNjdW11bGF0b3IgKz0gY2xhbXBlZER0O1xuXG4gICAgd2hpbGUgKHRoaXMuYWNjdW11bGF0b3IgPj0gRklYRURfRFQpIHtcbiAgICAgIHRoaXMuZml4ZWRVcGRhdGUoRklYRURfRFQpO1xuICAgICAgdGhpcy5hY2N1bXVsYXRvciAtPSBGSVhFRF9EVDtcbiAgICB9XG5cbiAgICBjb25zdCBpc0Zyb3plbiA9IHRoaXMuc2NyZWVuID09PSAncGxheWluZycgJiYgdGhpcy5jb3VudGRvd25SZW1haW5pbmcgPiBUSU1FX0VQU0lMT047XG4gICAgdGhpcy53b3JsZC5zeW5jKFxuICAgICAgY2xhbXBlZER0LFxuICAgICAgdGhpcy5zaW1UaW1lLFxuICAgICAgdGhpcy5wbGF5ZXIsXG4gICAgICB0aGlzLnBsYXRmb3JtcyxcbiAgICAgIHRoaXMudGFyZ2V0SG9vayxcbiAgICAgIHRoaXMuYWN0aXZlSG9vayxcbiAgICAgIHRoaXMuc2NyZWVuID09PSAndGl0bGUnLFxuICAgICAgaXNGcm96ZW4sXG4gICAgICB0aGlzLmdldEhpZ2hlc3RGbG9vclkoKSxcbiAgICApO1xuICAgIHRoaXMuc3luY1VJKCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkUHVibGljU3RhdGUoKTogUHVibGljR2FtZVN0YXRlIHtcbiAgICBjb25zdCBzdGVwID0gdGhpcy5wbGF5ZXIub25Hcm91bmQgPyB0aGlzLnBsYXllci5zdGFuZGluZ1N0ZXAgOiB0aGlzLnBsYXllci5tYXhTdGVwO1xuICAgIGNvbnN0IHRvdGFsU3RlcHMgPSBnZXRUb3RhbFN0ZXBzRm9yTW9kZSh0aGlzLm1vZGUpO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW46IHRoaXMuc2NyZWVuLFxuICAgICAgbW9kZTogdGhpcy5tb2RlLFxuICAgICAgb3V0Y29tZTogdGhpcy5vdXRjb21lLFxuICAgICAgdG90YWxTdGVwcyxcbiAgICAgIHNjb3JlOiB0aGlzLnBsYXllci5tYXhTdGVwLFxuICAgICAgbGl2ZXM6IDEsXG4gICAgICBlbGFwc2VkOiBOdW1iZXIodGhpcy5ydW5FbGFwc2VkLnRvRml4ZWQoMikpLFxuICAgICAgY291bnRkb3duUGhhc2U6IHRoaXMuZ2V0Q291bnRkb3duUGhhc2UoKSxcbiAgICAgIGNvdW50ZG93bkFjdGl2ZTogdGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJyAmJiB0aGlzLmNvdW50ZG93blJlbWFpbmluZyA+IFRJTUVfRVBTSUxPTixcbiAgICAgIHN0ZXAsXG4gICAgICBtYXhTdGVwOiB0aGlzLnBsYXllci5tYXhTdGVwLFxuICAgICAgY2hlY2twb2ludFN0ZXA6IHRoaXMucGxheWVyLmNoZWNrcG9pbnRTdGVwLFxuICAgICAgc2lnbmFsQmFyczogZ2V0U2lnbmFsQmFyc0ZvclN0ZXAodGhpcy5wbGF5ZXIubWF4U3RlcCwgdGhpcy5tb2RlKSxcbiAgICAgIGJlc3RUaW1lOiB0aGlzLmJlc3RUaW1lLFxuICAgICAgYmVzdEZsb29yMTAwOiB0aGlzLmJlc3QxMDAuYmVzdEZsb29yLFxuICAgICAgYmVzdFRpbWUxMDA6IHRoaXMuYmVzdDEwMC5iZXN0Q2xlYXJUaW1lLFxuICAgICAgY2FtZXJhQm90dG9tWTogTnVtYmVyKHRoaXMud29ybGQuZ2V0VmlzaWJsZUJvdHRvbVkoKS50b0ZpeGVkKDIpKSxcbiAgICAgIHdpcmVSZWFkeTogdGhpcy5wbGF5ZXIud2lyZVJlYWR5LFxuICAgICAgdGFyZ2V0SG9va0lkOiB0aGlzLnRhcmdldEhvb2s/LmlkID8/IG51bGwsXG4gICAgICBwbGF5ZXI6IHtcbiAgICAgICAgeDogTnVtYmVyKHRoaXMucGxheWVyLngudG9GaXhlZCgyKSksXG4gICAgICAgIHk6IE51bWJlcih0aGlzLnBsYXllci55LnRvRml4ZWQoMikpLFxuICAgICAgICB2eDogTnVtYmVyKHRoaXMucGxheWVyLnZ4LnRvRml4ZWQoMikpLFxuICAgICAgICB2eTogTnVtYmVyKHRoaXMucGxheWVyLnZ5LnRvRml4ZWQoMikpLFxuICAgICAgICBvbkdyb3VuZDogdGhpcy5wbGF5ZXIub25Hcm91bmQsXG4gICAgICAgIGZhY2luZzogdGhpcy5wbGF5ZXIuZmFjaW5nLFxuICAgICAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jUHVibGljU3RhdGUoKTogdm9pZCB7XG4gICAgdGhpcy5oYW5kbGUuc3RhdGUgPSB0aGlzLmJ1aWxkUHVibGljU3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3luY1VJKCk6IHZvaWQge1xuICAgIGlmICh0aGlzLmVsSHVkVGltZSkge1xuICAgICAgdGhpcy5lbEh1ZFRpbWUudGV4dENvbnRlbnQgPSBgJHt0aGlzLnJ1bkVsYXBzZWQudG9GaXhlZCgyKX0gXHU3OUQyYDtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5tb2RlID09PSAnY2hhbGxlbmdlMTAwJykge1xuICAgICAgaWYgKHRoaXMuZWxIdWRTdGVwTGFiZWwpIHRoaXMuZWxIdWRTdGVwTGFiZWwudGV4dENvbnRlbnQgPSAnXHU2NzAwXHU5QUQ4JztcbiAgICAgIGlmICh0aGlzLmVsSHVkU3RlcCkge1xuICAgICAgICB0aGlzLmVsSHVkU3RlcC50ZXh0Q29udGVudCA9IGAke3RoaXMucGxheWVyLm1heFN0ZXB9IC8gJHtDSEFMTEVOR0VfMTAwX1NURVBTfSBcdTk2OEVgO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMuZWxIdWRCZXN0UGlsbCAmJiB0aGlzLmVsSHVkQmVzdCkge1xuICAgICAgICB0aGlzLmVsSHVkQmVzdFBpbGwuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICAgIGNvbnN0IGxpdmVCZXN0ID0gTWF0aC5tYXgodGhpcy5iZXN0MTAwLmJlc3RGbG9vciwgdGhpcy5wbGF5ZXIubWF4U3RlcCk7XG4gICAgICAgIHRoaXMuZWxIdWRCZXN0LnRleHRDb250ZW50ID1cbiAgICAgICAgICB0aGlzLmJlc3QxMDAuYmVzdENsZWFyVGltZSAhPT0gbnVsbFxuICAgICAgICAgICAgPyBgJHt0aGlzLmJlc3QxMDAuYmVzdENsZWFyVGltZS50b0ZpeGVkKDEpfVx1NzlEMmBcbiAgICAgICAgICAgIDogYCR7bGl2ZUJlc3R9XHU5NjhFYDtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgY29uc3QgZGlzcGxheVN0ZXAgPSB0aGlzLnBsYXllci5vbkdyb3VuZFxuICAgICAgICA/IHRoaXMucGxheWVyLnN0YW5kaW5nU3RlcFxuICAgICAgICA6IE1hdGgubWF4KHRoaXMucGxheWVyLnN0YW5kaW5nU3RlcCwgdGhpcy5wbGF5ZXIubWF4U3RlcCk7XG4gICAgICBpZiAodGhpcy5lbEh1ZFN0ZXBMYWJlbCkgdGhpcy5lbEh1ZFN0ZXBMYWJlbC50ZXh0Q29udGVudCA9ICdcdTlBRDhcdTMwNTUnO1xuICAgICAgaWYgKHRoaXMuZWxIdWRTdGVwKSB7XG4gICAgICAgIHRoaXMuZWxIdWRTdGVwLnRleHRDb250ZW50ID0gYCR7ZGlzcGxheVN0ZXB9IC8gJHtUT1RBTF9TVEVQU30gXHU2QkI1YDtcbiAgICAgIH1cbiAgICAgIHRoaXMuZWxIdWRCZXN0UGlsbD8uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgfVxuXG4gICAgLy8gU21hcnRwaG9uZSBzaWduYWwgYmFyc1xuICAgIGNvbnN0IGJhcnMgPSBnZXRTaWduYWxCYXJzRm9yU3RlcCh0aGlzLnBsYXllci5tYXhTdGVwLCB0aGlzLm1vZGUpO1xuICAgIGlmICh0aGlzLmVsU2lnbmFsQmFycykge1xuICAgICAgY29uc3Qgc3BhbnMgPSB0aGlzLmVsU2lnbmFsQmFycy5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PignLnNpZy1iYXInKTtcbiAgICAgIHNwYW5zLmZvckVhY2goKHNwYW4pID0+IHtcbiAgICAgICAgY29uc3QgaWR4ID0gTnVtYmVyKHNwYW4uZGF0YXNldC5iYXIgPz8gJzAnKTtcbiAgICAgICAgY29uc3QgYWN0aXZlID0gaWR4IDw9IGJhcnM7XG4gICAgICAgIHNwYW4uY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYWN0aXZlKTtcbiAgICAgICAgc3Bhbi5jbGFzc0xpc3QudG9nZ2xlKCdsb3cnLCBhY3RpdmUgJiYgYmFycyA8PSAyKTtcbiAgICAgIH0pO1xuICAgIH1cbiAgICBpZiAodGhpcy5lbFNpZ25hbFRleHQpIHtcbiAgICAgIGlmIChiYXJzID09PSAwKSB7XG4gICAgICAgIHRoaXMuZWxTaWduYWxUZXh0LnRleHRDb250ZW50ID0gJ1x1NTcwRlx1NTkxNic7XG4gICAgICAgIHRoaXMuZWxTaWduYWxUZXh0LmNsYXNzTmFtZSA9ICdzaWduYWwtdGV4dCBvdXQnO1xuICAgICAgfSBlbHNlIGlmIChiYXJzIDwgNCkge1xuICAgICAgICB0aGlzLmVsU2lnbmFsVGV4dC50ZXh0Q29udGVudCA9IGBcdTVGMzEgJHtiYXJzfVx1NjcyQ2A7XG4gICAgICAgIHRoaXMuZWxTaWduYWxUZXh0LmNsYXNzTmFtZSA9ICdzaWduYWwtdGV4dCB3ZWFrJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZWxTaWduYWxUZXh0LnRleHRDb250ZW50ID0gJ1x1MzBEMFx1MzBFQTQhJztcbiAgICAgICAgdGhpcy5lbFNpZ25hbFRleHQuY2xhc3NOYW1lID0gJ3NpZ25hbC10ZXh0IGdvb2QnO1xuICAgICAgfVxuICAgIH1cblxuICAgIGNvbnN0IHdpcmVVc2VkID0gIXRoaXMucGxheWVyLndpcmVSZWFkeTtcbiAgICBjb25zdCB3aXJlTG9ja2VkID0gIXRoaXMucGxheWVyLm9uR3JvdW5kICYmIHRoaXMucGxheWVyLndpcmVSZWFkeSAmJiB0aGlzLnRhcmdldEhvb2sgIT09IG51bGw7XG5cbiAgICBpZiAodGhpcy5lbEJ0bldpcmUpIHtcbiAgICAgIHRoaXMuZWxCdG5XaXJlLmNsYXNzTGlzdC50b2dnbGUoJ2Rpc2FibGVkJywgd2lyZVVzZWQpO1xuICAgICAgdGhpcy5lbEJ0bldpcmUuY2xhc3NMaXN0LnRvZ2dsZSgnbG9ja2VkJywgd2lyZUxvY2tlZCk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuZWxQY1dpcmVDaGlwKSB7XG4gICAgICB0aGlzLmVsUGNXaXJlQ2hpcC5jbGFzc0xpc3QudG9nZ2xlKCd1c2VkJywgd2lyZVVzZWQpO1xuICAgICAgdGhpcy5lbFBjV2lyZUNoaXAuY2xhc3NMaXN0LnRvZ2dsZSgnbG9ja2VkJywgd2lyZUxvY2tlZCk7XG4gICAgICBpZiAod2lyZVVzZWQpIHtcbiAgICAgICAgdGhpcy5lbFBjV2lyZUNoaXAudGV4dENvbnRlbnQgPSAnXHU3NzQwXHU1NzMwXHUzMDY3XHU1NkRFXHU1RkE5JztcbiAgICAgIH0gZWxzZSBpZiAod2lyZUxvY2tlZCkge1xuICAgICAgICB0aGlzLmVsUGNXaXJlQ2hpcC50ZXh0Q29udGVudCA9ICdcdTI2MDUgXHUzMEVGXHUzMEE0XHUzMEU0XHUzMEZDT0shJztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZWxQY1dpcmVDaGlwLnRleHRDb250ZW50ID0gJ1x1N0E3QVx1NEUyRFx1MzBFRlx1MzBBNFx1MzBFNFx1MzBGQ1x1NUY4NVx1NkE1Ric7XG4gICAgICB9XG4gICAgfVxuICB9XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQUEsWUFBWUEsWUFBVzs7O0FDNER2QixJQUFNLDBCQUEwQjtBQUdoQyxJQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxTQUFTLGdCQUE4QztBQUNyRCxTQUFRLFdBQStDO0FBQ3pEO0FBRUEsU0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixNQUFJLGlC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QUFBLEVBRUE7QUFBQSxJQUNFLEdBQUc7QUFBQSxJQUNILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxJQUNQLFVBQVU7QUFBQSxJQUNWLFlBQVk7QUFBQSxJQUNaLFlBQVk7QUFBQSxJQUNaLFlBQVksRUFBRSxJQUFJLE1BQU0sSUFBSSxJQUFJO0FBQUEsRUFDbEM7QUFBQTtBQUFBLEVBR0EsRUFBRSxHQUFHLEtBQUssSUFBSSxNQUFNLE9BQU8sS0FBSyxZQUFZLEVBQUUsSUFBSSxNQUFNLElBQUksSUFBSSxFQUFFO0FBQUE7QUFBQTtBQUFBLEVBSWxFLEVBQUUsR0FBRyxLQUFLLElBQUksTUFBTSxPQUFPLEtBQUssWUFBWSxFQUFFLElBQUksTUFBTSxJQUFJLElBQUksRUFBRTtBQUFBO0FBQUEsRUFFbEUsRUFBRSxHQUFHLE1BQU0sSUFBSSxNQUFNLE9BQU8sS0FBSyxZQUFZLEtBQUs7QUFBQTtBQUFBLEVBRWxELEVBQUUsR0FBRyxNQUFNLElBQUksTUFBTSxPQUFPLEtBQUssWUFBWSxFQUFFLElBQUksR0FBSyxJQUFJLElBQUksRUFBRTtBQUFBO0FBQUEsRUFFbEUsRUFBRSxHQUFHLE1BQU0sSUFBSSxNQUFNLE9BQU8sS0FBSyxZQUFZLEVBQUUsSUFBSSxLQUFLLElBQUksSUFBSSxFQUFFO0FBQUE7QUFBQSxFQUdsRSxFQUFFLEdBQUcsTUFBTSxJQUFJLEtBQUssT0FBTyxLQUFLLFlBQVksRUFBRSxJQUFJLEdBQUssSUFBSSxJQUFJLEVBQUU7QUFBQTtBQUFBO0FBQUEsRUFJakU7QUFBQSxJQUNFLEdBQUc7QUFBQSxJQUNILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxJQUNQLFVBQVU7QUFBQSxJQUNWLFlBQVk7QUFBQSxJQUNaLFlBQVk7QUFBQSxJQUNaLFlBQVk7QUFBQSxFQUNkO0FBQUE7QUFBQSxFQUVBO0FBQUEsSUFDRSxHQUFHO0FBQUEsSUFDSCxJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxVQUFVO0FBQUEsSUFDVixZQUFZO0FBQUEsSUFDWixZQUFZLEtBQUs7QUFBQSxJQUNqQixZQUFZLEVBQUUsSUFBSSxLQUFLLElBQUksSUFBSTtBQUFBLEVBQ2pDO0FBQUE7QUFBQSxFQUVBO0FBQUEsSUFDRSxHQUFHO0FBQUEsSUFDSCxJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxVQUFVO0FBQUEsSUFDVixZQUFZO0FBQUEsSUFDWixZQUFZO0FBQUEsSUFDWixZQUFZO0FBQUEsRUFDZDtBQUFBO0FBQUEsRUFFQTtBQUFBLElBQ0UsR0FBRztBQUFBLElBQ0gsSUFBSTtBQUFBLElBQ0osT0FBTztBQUFBLElBQ1AsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWSxLQUFLLEtBQUs7QUFBQSxJQUN0QixZQUFZLEVBQUUsSUFBSSxNQUFNLElBQUksSUFBSTtBQUFBLEVBQ2xDO0FBQUE7QUFBQSxFQUdBLEVBQUUsR0FBRyxLQUFLLElBQUksS0FBSyxPQUFPLEtBQUssWUFBWSxFQUFFLElBQUksTUFBTSxJQUFJLElBQUksRUFBRTtBQUFBO0FBQUE7QUFBQSxFQUlqRSxFQUFFLEdBQUcsS0FBSyxJQUFJLE1BQU0sT0FBTyxLQUFLLFlBQVksRUFBRSxJQUFJLE1BQU0sSUFBSSxJQUFJLEVBQUU7QUFBQTtBQUFBLEVBRWxFLEVBQUUsR0FBRyxJQUFNLElBQUksTUFBTSxPQUFPLEtBQUssWUFBWSxLQUFLO0FBQUE7QUFBQSxFQUVsRCxFQUFFLEdBQUcsTUFBTSxJQUFJLE1BQU0sT0FBTyxLQUFLLFlBQVksRUFBRSxJQUFJLEtBQUssSUFBSSxJQUFJLEVBQUU7QUFBQTtBQUFBLEVBRWxFLEVBQUUsR0FBRyxNQUFNLElBQUksTUFBTSxPQUFPLEtBQUssWUFBWSxFQUFFLElBQUksTUFBTSxJQUFJLElBQUksRUFBRTtBQUFBO0FBQUEsRUFHbkUsRUFBRSxHQUFHLE1BQU0sSUFBSSxLQUFLLE9BQU8sS0FBSyxZQUFZLEVBQUUsSUFBSSxLQUFLLElBQUksSUFBSSxFQUFFO0FBQUE7QUFBQTtBQUFBLEVBSWpFO0FBQUEsSUFDRSxHQUFHO0FBQUEsSUFDSCxJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxVQUFVO0FBQUEsSUFDVixZQUFZO0FBQUEsSUFDWixZQUFZO0FBQUEsSUFDWixVQUFVO0FBQUEsSUFDVixZQUFZO0FBQUEsSUFDWixZQUFZO0FBQUEsSUFDWixZQUFZO0FBQUEsRUFDZDtBQUFBO0FBQUEsRUFFQTtBQUFBLElBQ0UsR0FBRztBQUFBLElBQ0gsSUFBSTtBQUFBLElBQ0osT0FBTztBQUFBLElBQ1AsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWSxLQUFLO0FBQUEsSUFDakIsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osWUFBWSxFQUFFLElBQUksS0FBSyxJQUFJLElBQUk7QUFBQSxFQUNqQztBQUFBO0FBQUEsRUFFQTtBQUFBLElBQ0UsR0FBRztBQUFBLElBQ0gsSUFBSTtBQUFBLElBQ0osT0FBTztBQUFBLElBQ1AsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLEVBQ2Q7QUFBQTtBQUFBLEVBRUE7QUFBQSxJQUNFLEdBQUc7QUFBQSxJQUNILElBQUk7QUFBQSxJQUNKLE9BQU87QUFBQSxJQUNQLFVBQVU7QUFBQSxJQUNWLFlBQVk7QUFBQSxJQUNaLFlBQVksS0FBSyxLQUFLO0FBQUEsSUFDdEIsVUFBVTtBQUFBLElBQ1YsWUFBWTtBQUFBLElBQ1osWUFBWTtBQUFBLElBQ1osWUFBWSxFQUFFLElBQUksTUFBTSxJQUFJLElBQUk7QUFBQSxFQUNsQztBQUFBO0FBQUEsRUFHQSxFQUFFLEdBQUcsR0FBRyxJQUFJLEtBQUssT0FBTyxLQUFLLFlBQVksS0FBSztBQUNoRDtBQU9BLFNBQVMsOEJBQStDO0FBQ3RELFFBQU0sTUFBdUIsY0FBYyxJQUFJLENBQUMsSUFBSSxRQUFRO0FBQzFELFFBQUksUUFBUSxJQUFJO0FBRWQsYUFBTztBQUFBLFFBQ0wsR0FBRztBQUFBLFFBQ0gsT0FBTztBQUFBLFFBQ1AsWUFBWSxFQUFFLElBQUksS0FBSyxJQUFJLEtBQUs7QUFBQSxNQUNsQztBQUFBLElBQ0Y7QUFDQSxXQUFPLEVBQUUsR0FBRyxHQUFHO0FBQUEsRUFDakIsQ0FBQztBQUdELE1BQUksUUFBUTtBQUNaLE1BQUksTUFBTTtBQUVWLFdBQVMsT0FBTyxJQUFJLFFBQVEsSUFBSSxRQUFRO0FBRXRDLFVBQU0sY0FBYyxPQUFPLE9BQU87QUFDbEMsVUFBTSxZQUFZLE9BQU8sTUFBTTtBQUcvQixRQUFJO0FBQ0osUUFBSSxTQUFTLElBQUk7QUFFZixpQkFBVztBQUFBLElBQ2IsV0FBVyxhQUFhO0FBQ3RCLGlCQUFXO0FBQUEsSUFDYixPQUFPO0FBRUwsaUJBQVcsTUFBUSxPQUFPLElBQUssSUFBSztBQUFBLElBQ3RDO0FBRUEsUUFBSTtBQUNKLFFBQUksU0FBUyxJQUFJO0FBQ2YsZ0JBQVUsS0FBSyxJQUFJLElBQU0sS0FBSyxJQUFJLEdBQUssUUFBUSxJQUFJLENBQUM7QUFBQSxJQUN0RCxPQUFPO0FBQ0wsZ0JBQVUsUUFBUSxNQUFNO0FBRXhCLFlBQU0sWUFBWTtBQUNsQixVQUFJLFVBQVUsV0FBVztBQUN2QixjQUFNO0FBQ04sa0JBQVUsUUFBUTtBQUFBLE1BQ3BCLFdBQVcsVUFBVSxDQUFDLFdBQVc7QUFDL0IsY0FBTTtBQUNOLGtCQUFVLFFBQVE7QUFBQSxNQUNwQjtBQUFBLElBQ0Y7QUFHQSxVQUFNLFFBQVEsY0FDVixNQUNBLEtBQUssSUFBSSxNQUFNLFFBQVEsT0FBTyxXQUFXLE1BQU0sUUFBUSxDQUFDLENBQUMsQ0FBQztBQUc5RCxVQUFNLEtBQUssY0FBYyxPQUFPLFFBQVEsS0FBSyxNQUFNLE9BQVMsT0FBTyxJQUFLO0FBR3hFLFFBQUksV0FBVztBQUNmLFFBQUksYUFBYTtBQUNqQixRQUFJLGFBQWE7QUFDakIsUUFBSSxXQUFXO0FBQ2YsUUFBSSxhQUFhO0FBQ2pCLFFBQUksYUFBYTtBQUVqQixRQUFJLENBQUMsYUFBYTtBQUNoQixZQUFNLE9BQU8sT0FBTztBQUNwQixVQUFJLFFBQVEsSUFBSTtBQUVkLFlBQUksU0FBUyxLQUFLLFNBQVMsS0FBSyxTQUFTLEdBQUc7QUFDMUMscUJBQVcsSUFBTyxPQUFPLElBQUs7QUFDOUIsdUJBQWEsT0FBUSxPQUFPLElBQUs7QUFDakMsdUJBQWMsT0FBTyxRQUFTLEtBQUssS0FBSztBQUFBLFFBQzFDO0FBQUEsTUFDRixXQUFXLFFBQVEsSUFBSTtBQUVyQixZQUFJLFNBQVMsR0FBRztBQUNkLHFCQUFXLE1BQU8sT0FBTyxJQUFLO0FBQzlCLHVCQUFhLE9BQVEsT0FBTyxJQUFLO0FBQ2pDLHVCQUFhLE9BQU8sTUFBTSxJQUFJLE1BQU0sS0FBSyxLQUFLO0FBQUEsUUFDaEQ7QUFDQSxZQUFJLFNBQVMsR0FBRztBQUNkLHFCQUFXO0FBQ1gsdUJBQWE7QUFDYix1QkFBYyxPQUFPLE9BQVEsS0FBSyxLQUFLO0FBQUEsUUFDekM7QUFBQSxNQUNGLFdBQVcsUUFBUSxJQUFJO0FBRXJCLFlBQUksU0FBUyxHQUFHO0FBQ2QscUJBQVcsTUFBTyxPQUFPLElBQUs7QUFDOUIsdUJBQWEsT0FBUSxPQUFPLElBQUs7QUFDakMsdUJBQWEsT0FBTyxNQUFNLElBQUksSUFBTSxLQUFLO0FBQUEsUUFDM0M7QUFDQSxZQUFJLFNBQVMsS0FBSyxTQUFTLEdBQUc7QUFDNUIscUJBQVc7QUFDWCx1QkFBYSxPQUFRLE9BQU8sSUFBSztBQUNqQyx1QkFBYyxPQUFPLE9BQVEsS0FBSyxLQUFLO0FBQUEsUUFDekM7QUFBQSxNQUNGLE9BQU87QUFFTCxtQkFBVyxTQUFTLEtBQUssTUFBTSxNQUFPLE9BQU8sSUFBSztBQUNsRCxxQkFBYSxPQUFRLE9BQU8sSUFBSztBQUNqQyxxQkFBYSxPQUFPLE1BQU0sSUFBSSxNQUFNLEtBQUssS0FBSztBQUM5QyxZQUFJLFNBQVMsT0FBTyxTQUFTLEtBQUssU0FBUyxLQUFLLFNBQVMsSUFBSTtBQUMzRCxxQkFBVztBQUNYLHVCQUFhLE1BQU8sT0FBTyxJQUFLO0FBQ2hDLHVCQUFjLE9BQU8sT0FBUSxLQUFLLEtBQUs7QUFBQSxRQUN6QztBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBR0EsVUFBTSxXQUFXLG1CQUFtQixRQUFRLE1BQU0sV0FBVztBQUM3RCxjQUFVLEtBQUssSUFBSSxDQUFDLFVBQVUsS0FBSyxJQUFJLFVBQVUsT0FBTyxDQUFDO0FBR3pELFFBQUksYUFBZ0Q7QUFDcEQsUUFBSSxTQUFTLElBQUk7QUFFZixtQkFBYSxFQUFFLElBQUksQ0FBQyxVQUFVLE1BQU0sSUFBSSxLQUFLO0FBQUEsSUFDL0MsV0FBVyxPQUFPLE9BQU8sZUFBZSxPQUFPLE1BQU0sSUFBSTtBQUN2RCxZQUFNLFNBQVMsT0FBTyxNQUFPLE9BQU8sSUFBSztBQUN6QyxtQkFBYSxFQUFFLElBQUksUUFBUSxJQUFJLEtBQUs7QUFBQSxJQUN0QztBQUVBLFFBQUksS0FBSztBQUFBLE1BQ1AsR0FBRyxPQUFPLFFBQVEsUUFBUSxDQUFDLENBQUM7QUFBQSxNQUM1QixJQUFJLE9BQU8sR0FBRyxRQUFRLENBQUMsQ0FBQztBQUFBLE1BQ3hCO0FBQUEsTUFDQSxVQUFVLFdBQVcsSUFBSSxPQUFPLFNBQVMsUUFBUSxDQUFDLENBQUMsSUFBSTtBQUFBLE1BQ3ZELFlBQVksYUFBYSxJQUFJLE9BQU8sV0FBVyxRQUFRLENBQUMsQ0FBQyxJQUFJO0FBQUEsTUFDN0QsWUFBWSxXQUFXLElBQUksT0FBTyxXQUFXLFFBQVEsQ0FBQyxDQUFDLElBQUk7QUFBQSxNQUMzRCxVQUFVLFdBQVcsSUFBSSxPQUFPLFNBQVMsUUFBUSxDQUFDLENBQUMsSUFBSTtBQUFBLE1BQ3ZELFlBQVksYUFBYSxJQUFJLE9BQU8sV0FBVyxRQUFRLENBQUMsQ0FBQyxJQUFJO0FBQUEsTUFDN0QsWUFBWSxXQUFXLElBQUksT0FBTyxXQUFXLFFBQVEsQ0FBQyxDQUFDLElBQUk7QUFBQSxNQUMzRDtBQUFBLElBQ0YsQ0FBQztBQUVELFlBQVE7QUFBQSxFQUNWO0FBR0EsTUFBSSxLQUFLO0FBQUEsSUFDUCxHQUFHO0FBQUEsSUFDSCxJQUFJO0FBQUEsSUFDSixPQUFPO0FBQUEsSUFDUCxZQUFZO0FBQUEsRUFDZCxDQUFDO0FBRUQsU0FBTztBQUNUO0FBRU8sU0FBUyxZQUFZLE9BQWlCLFlBRzNDO0FBQ0EsUUFBTSxhQUFhLFNBQVMsaUJBQWlCLDRCQUE0QixJQUFJO0FBQzdFLFFBQU0sV0FBVyxxQkFBcUIsSUFBSTtBQUUxQyxRQUFNLFlBQTRCLENBQUM7QUFDbkMsUUFBTSxRQUFvQixDQUFDO0FBRTNCLE1BQUksV0FBVztBQUNmLE1BQUksU0FBUztBQUViLFdBQVMsT0FBTyxHQUFHLE9BQU8sV0FBVyxRQUFRLFFBQVE7QUFDbkQsVUFBTSxLQUFLLFdBQVcsSUFBSTtBQUMxQixnQkFBWSxHQUFHO0FBQ2YsVUFBTSxPQUFPLGVBQWUsTUFBTSxJQUFJO0FBQ3RDLFVBQU0sZUFBZSxTQUFTLGNBQWMsaUJBQWlCLFNBQVMsSUFBSTtBQUMxRSxVQUFNLFNBQVMsU0FBUztBQUN4QixVQUFNLGFBQWEsU0FBUyxrQkFBa0I7QUFFOUMsVUFBTSxXQUFXLEdBQUcsWUFBWTtBQUNoQyxVQUFNLGFBQWEsR0FBRyxjQUFjO0FBQ3BDLFVBQU0sYUFBYSxHQUFHLGNBQWM7QUFDcEMsVUFBTSxXQUFXLEdBQUcsWUFBWTtBQUNoQyxVQUFNLGFBQWEsR0FBRyxjQUFjO0FBQ3BDLFVBQU0sYUFBYSxHQUFHLGNBQWM7QUFFcEMsVUFBTSxRQUFRLFdBQVcsSUFBSSxHQUFHLElBQUksS0FBSyxJQUFJLFVBQVUsSUFBSSxXQUFXLEdBQUc7QUFDekUsVUFBTSxRQUFRLFdBQVcsSUFBSSxXQUFXLEtBQUssSUFBSSxVQUFVLElBQUksV0FBVztBQUUxRSxjQUFVLEtBQUs7QUFBQSxNQUNiO0FBQUEsTUFDQSxHQUFHO0FBQUEsTUFDSCxPQUFPLEdBQUc7QUFBQSxNQUNWLE9BQU87QUFBQSxNQUNQLEdBQUc7QUFBQSxNQUNILE9BQU87QUFBQSxNQUNQLE9BQU87QUFBQSxNQUNQLFFBQVE7QUFBQSxNQUNSLFFBQVE7QUFBQSxNQUNSLE9BQU8sR0FBRztBQUFBLE1BQ1YsUUFBUSxhQUFhLE9BQU8sU0FBUyxLQUFLLFNBQVMsTUFBTTtBQUFBLE1BQ3pELE9BQU8sYUFBYSxJQUFNLFNBQVMsS0FBSyxTQUFTLE1BQU07QUFBQSxNQUN2RDtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0EsSUFBSTtBQUFBLE1BQ0osSUFBSTtBQUFBLElBQ04sQ0FBQztBQUVELFFBQUksR0FBRyxZQUFZO0FBQ2pCLFlBQU0sS0FBSyxLQUFLO0FBQUEsUUFDZCxDQUFDLG1CQUFtQjtBQUFBLFFBQ3BCLEtBQUssSUFBSSxtQkFBbUIsS0FBSyxHQUFHLElBQUksR0FBRyxXQUFXLEVBQUU7QUFBQSxNQUMxRDtBQUNBLFlBQU0sS0FBSztBQUFBLFFBQ1QsSUFBSTtBQUFBLFFBQ0o7QUFBQSxRQUNBLEdBQUc7QUFBQSxRQUNILEdBQUcsV0FBVyxHQUFHLFdBQVc7QUFBQSxRQUM1QjtBQUFBLE1BQ0YsQ0FBQztBQUFBLElBQ0g7QUFBQSxFQUNGO0FBRUEsU0FBTyxFQUFFLFdBQVcsTUFBTTtBQUM1Qjs7O0FDN2hCQSxJQUFNLGlCQUFpQjtBQUVoQixJQUFNLGVBQU4sTUFBbUI7QUFBQSxFQUNoQixPQUFPLG9CQUFJLElBQVk7QUFBQSxFQUN2QixpQkFBZ0M7QUFBQSxFQUNoQyxTQUFTO0FBQUEsRUFFVCxlQUFlLG9CQUFJLElBQVk7QUFBQSxFQUMvQixlQUFlLG9CQUFJLElBQVk7QUFBQSxFQUUvQixhQUFhO0FBQUEsRUFDYixhQUFhO0FBQUEsRUFFYixrQkFBa0I7QUFBQSxFQUNsQixrQkFBa0I7QUFBQSxFQUVsQixZQU1KO0FBQUEsSUFDRixNQUFNO0FBQUEsSUFDTixPQUFPO0FBQUEsSUFDUCxPQUFPO0FBQUEsSUFDUCxNQUFNO0FBQUEsSUFDTixNQUFNO0FBQUEsRUFDUjtBQUFBLEVBQ1Esb0JBQW9CO0FBQUEsRUFDcEIsb0JBQW9CO0FBQUEsRUFFcEI7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUVBO0FBQUEsRUFDQSxlQUFlO0FBQUEsRUFFdkIsWUFBWSxnQkFBNkI7QUFDdkMsU0FBSyx5QkFBeUI7QUFDOUIsU0FBSyxVQUFVLFNBQVMsZUFBZSxjQUFjO0FBQ3JELFNBQUssU0FBUyxTQUFTLGVBQWUsYUFBYTtBQUNuRCxTQUFLLFVBQVUsU0FBUyxlQUFlLFVBQVU7QUFDakQsU0FBSyxVQUFVLFNBQVMsZUFBZSxVQUFVO0FBRWpELFNBQUssYUFBYTtBQUNsQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGlCQUFpQjtBQUN0QixTQUFLLGVBQWU7QUFBQSxFQUN0QjtBQUFBLEVBRVEsZ0JBQXNCO0FBQzVCLFFBQUksS0FBSyx3QkFBd0I7QUFDL0IsV0FBSyx1QkFBdUI7QUFBQSxJQUM5QjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLGVBQXFCO0FBQzNCLFdBQU8saUJBQWlCLFdBQVcsQ0FBQyxNQUFNO0FBQ3hDLFVBQUksQ0FBQyxhQUFhLGNBQWMsV0FBVyxhQUFhLE9BQU8sRUFBRSxTQUFTLEVBQUUsSUFBSSxHQUFHO0FBQ2pGLFVBQUUsZUFBZTtBQUFBLE1BQ25CO0FBQ0EsV0FBSyxjQUFjO0FBQ25CLFlBQU0sVUFBVSxLQUFLLEtBQUssSUFBSSxFQUFFLElBQUk7QUFDcEMsV0FBSyxLQUFLLElBQUksRUFBRSxJQUFJO0FBRXBCLFVBQUksQ0FBQyxTQUFTO0FBQ1osWUFBSSxFQUFFLFNBQVMsV0FBVyxFQUFFLFNBQVMsYUFBYSxFQUFFLFNBQVMsUUFBUTtBQUNuRSxlQUFLLGFBQWE7QUFBQSxRQUNwQjtBQUNBLFlBQUksRUFBRSxTQUFTLFVBQVUsRUFBRSxTQUFTLGVBQWUsRUFBRSxTQUFTLGNBQWM7QUFDMUUsZUFBSyxhQUFhO0FBQUEsUUFDcEI7QUFBQSxNQUNGO0FBQUEsSUFDRixDQUFDO0FBRUQsV0FBTyxpQkFBaUIsU0FBUyxDQUFDLE1BQU07QUFDdEMsV0FBSyxLQUFLLE9BQU8sRUFBRSxJQUFJO0FBQUEsSUFDekIsQ0FBQztBQUFBLEVBQ0g7QUFBQSxFQUVRLGlCQUF1QjtBQUM3QixXQUFPLGlCQUFpQixRQUFRLE1BQU07QUFDcEMsV0FBSyxTQUFTO0FBQUEsSUFDaEIsQ0FBQztBQUVELGFBQVMsaUJBQWlCLG9CQUFvQixNQUFNO0FBQ2xELFVBQUksU0FBUyxRQUFRO0FBQ25CLGFBQUssU0FBUztBQUFBLE1BQ2hCO0FBQUEsSUFDRixDQUFDO0FBQUEsRUFDSDtBQUFBLEVBRVEsdUJBQXVCLFNBQXVCO0FBQ3BELFFBQUksQ0FBQyxLQUFLLFFBQVM7QUFDbkIsVUFBTSxPQUFPLEtBQUssUUFBUSxzQkFBc0I7QUFDaEQsUUFBSSxLQUFLLFNBQVMsRUFBRztBQUVyQixVQUFNLFVBQVUsS0FBSyxPQUFPLEtBQUssUUFBUTtBQUN6QyxVQUFNLFlBQVksS0FBSyxTQUFTLEtBQUssT0FBTyxzQkFBc0IsRUFBRSxRQUFRLEtBQUssUUFBUTtBQUN6RixVQUFNLFlBQVksS0FBSyxJQUFJLElBQUksS0FBSyxRQUFRLGFBQWEsR0FBRztBQUU1RCxVQUFNLEtBQUssVUFBVTtBQUNyQixVQUFNLFlBQVksS0FBSyxJQUFJLENBQUMsV0FBVyxLQUFLLElBQUksV0FBVyxFQUFFLENBQUM7QUFDOUQsVUFBTSxVQUFVLFlBQVk7QUFDNUIsVUFBTSxVQUFVLEtBQUssSUFBSSxPQUFPO0FBRWhDLFFBQUksV0FBVyxnQkFBZ0I7QUFDN0IsV0FBSyxTQUFTO0FBQUEsSUFDaEIsT0FBTztBQUNMLFlBQU0sV0FBVyxLQUFLLElBQUksSUFBSSxVQUFVLG1CQUFtQixJQUFJLGVBQWU7QUFDOUUsV0FBSyxTQUFTLEtBQUssS0FBSyxPQUFPLElBQUk7QUFBQSxJQUNyQztBQUVBLFFBQUksS0FBSyxRQUFRO0FBQ2YsV0FBSyxPQUFPLE1BQU0sWUFBWSxlQUFlLFVBQVUsUUFBUSxDQUFDLENBQUM7QUFBQSxJQUNuRTtBQUNBLFNBQUssUUFBUSxhQUFhLGlCQUFpQixPQUFPLEtBQUssTUFBTSxLQUFLLFNBQVMsR0FBRyxDQUFDLENBQUM7QUFBQSxFQUNsRjtBQUFBLEVBRVEsYUFBbUI7QUFDekIsUUFBSSxLQUFLLG1CQUFtQixRQUFRLEtBQUssU0FBUztBQUNoRCxVQUFJO0FBQ0YsWUFBSSxLQUFLLFFBQVEsa0JBQWtCLEtBQUssY0FBYyxHQUFHO0FBQ3ZELGVBQUssUUFBUSxzQkFBc0IsS0FBSyxjQUFjO0FBQUEsUUFDeEQ7QUFBQSxNQUNGLFFBQVE7QUFBQSxNQUVSO0FBQUEsSUFDRjtBQUNBLFNBQUssaUJBQWlCO0FBQ3RCLFNBQUssU0FBUztBQUNkLFNBQUssU0FBUyxVQUFVLE9BQU8sVUFBVTtBQUN6QyxTQUFLLFNBQVMsYUFBYSxpQkFBaUIsR0FBRztBQUMvQyxRQUFJLEtBQUssUUFBUTtBQUNmLFdBQUssT0FBTyxNQUFNLFlBQVk7QUFBQSxJQUNoQztBQUFBLEVBQ0Y7QUFBQSxFQUVRLGtCQUF3QjtBQUM5QixVQUFNLEtBQUssS0FBSztBQUNoQixRQUFJLENBQUMsR0FBSTtBQUVULFVBQU0sYUFBYSxDQUFDLE1BQW9CO0FBQ3RDLFVBQUksQ0FBQyxLQUFLLGFBQWM7QUFDeEIsVUFBSSxFQUFFLGdCQUFnQixXQUFXLEVBQUUsV0FBVyxFQUFHO0FBQ2pELFVBQUksS0FBSyxtQkFBbUIsS0FBTTtBQUNsQyxRQUFFLGVBQWU7QUFDakIsV0FBSyxjQUFjO0FBRW5CLFdBQUssaUJBQWlCLEVBQUU7QUFDeEIsU0FBRyxVQUFVLElBQUksVUFBVTtBQUMzQixVQUFJO0FBQ0YsV0FBRyxrQkFBa0IsRUFBRSxTQUFTO0FBQUEsTUFDbEMsUUFBUTtBQUFBLE1BRVI7QUFDQSxXQUFLLHVCQUF1QixFQUFFLE9BQU87QUFBQSxJQUN2QztBQUVBLFVBQU0sYUFBYSxDQUFDLE1BQW9CO0FBQ3RDLFVBQUksS0FBSyxtQkFBbUIsUUFBUSxFQUFFLGNBQWMsS0FBSyxlQUFnQjtBQUN6RSxXQUFLLHVCQUF1QixFQUFFLE9BQU87QUFBQSxJQUN2QztBQUVBLFVBQU0sbUJBQW1CLENBQUMsTUFBb0I7QUFDNUMsVUFBSSxLQUFLLG1CQUFtQixRQUFRLEVBQUUsY0FBYyxLQUFLLGVBQWdCO0FBQ3pFLFdBQUssV0FBVztBQUFBLElBQ2xCO0FBRUEsT0FBRyxpQkFBaUIsZUFBZSxVQUFVO0FBQzdDLFdBQU8saUJBQWlCLGVBQWUsVUFBVTtBQUNqRCxXQUFPLGlCQUFpQixhQUFhLGdCQUFnQjtBQUNyRCxXQUFPLGlCQUFpQixpQkFBaUIsZ0JBQWdCO0FBQUEsRUFDM0Q7QUFBQSxFQUVRLGdCQUNOLElBQ0EsV0FDQSxTQUNNO0FBQ04sUUFBSSxDQUFDLEdBQUk7QUFFVCxVQUFNLGFBQWEsQ0FBQyxNQUFvQjtBQUN0QyxVQUFJLENBQUMsS0FBSyxhQUFjO0FBQ3hCLFVBQUksRUFBRSxnQkFBZ0IsV0FBVyxFQUFFLFdBQVcsRUFBRztBQUNqRCxRQUFFLGVBQWU7QUFDakIsV0FBSyxjQUFjO0FBQ25CLFVBQUk7QUFDRixXQUFHLGtCQUFrQixFQUFFLFNBQVM7QUFBQSxNQUNsQyxRQUFRO0FBQUEsTUFFUjtBQUNBLFlBQU0sV0FBVyxVQUFVLFNBQVM7QUFDcEMsZ0JBQVUsSUFBSSxFQUFFLFNBQVM7QUFDekIsU0FBRyxVQUFVLElBQUksU0FBUztBQUMxQixVQUFJLFlBQVksU0FBUztBQUN2QixnQkFBUTtBQUFBLE1BQ1Y7QUFBQSxJQUNGO0FBRUEsVUFBTSxXQUFXLENBQUMsTUFBb0I7QUFDcEMsVUFBSSxDQUFDLFVBQVUsSUFBSSxFQUFFLFNBQVMsRUFBRztBQUNqQyxnQkFBVSxPQUFPLEVBQUUsU0FBUztBQUM1QixVQUFJLFVBQVUsU0FBUyxHQUFHO0FBQ3hCLFdBQUcsVUFBVSxPQUFPLFNBQVM7QUFBQSxNQUMvQjtBQUFBLElBQ0Y7QUFFQSxPQUFHLGlCQUFpQixlQUFlLFVBQVU7QUFDN0MsT0FBRyxpQkFBaUIsYUFBYSxRQUFRO0FBQ3pDLE9BQUcsaUJBQWlCLGlCQUFpQixRQUFRO0FBQzdDLE9BQUcsaUJBQWlCLHNCQUFzQixRQUFRO0FBQ2xELFdBQU8saUJBQWlCLGFBQWEsUUFBUTtBQUM3QyxXQUFPLGlCQUFpQixpQkFBaUIsUUFBUTtBQUFBLEVBQ25EO0FBQUEsRUFFUSxtQkFBeUI7QUFDL0IsU0FBSyxnQkFBZ0IsS0FBSyxTQUFTLEtBQUssY0FBYyxNQUFNO0FBQzFELFdBQUssYUFBYTtBQUFBLElBQ3BCLENBQUM7QUFDRCxTQUFLLGdCQUFnQixLQUFLLFNBQVMsS0FBSyxjQUFjLE1BQU07QUFDMUQsV0FBSyxhQUFhO0FBQUEsSUFDcEIsQ0FBQztBQUVELFdBQU87QUFBQSxNQUNMO0FBQUEsTUFDQSxNQUFNO0FBQ0osYUFBSyxjQUFjO0FBQUEsTUFDckI7QUFBQSxNQUNBLEVBQUUsU0FBUyxLQUFLO0FBQUEsSUFDbEI7QUFBQSxFQUNGO0FBQUEsRUFFQSxnQkFBZ0IsU0FBd0I7QUFDdEMsU0FBSyxlQUFlO0FBQ3BCLFFBQUksQ0FBQyxTQUFTO0FBQ1osV0FBSyxXQUFXO0FBQ2hCLFdBQUssYUFBYSxNQUFNO0FBQ3hCLFdBQUssYUFBYSxNQUFNO0FBQ3hCLFdBQUssYUFBYTtBQUNsQixXQUFLLGFBQWE7QUFDbEIsV0FBSyxTQUFTLFVBQVUsT0FBTyxTQUFTO0FBQ3hDLFdBQUssU0FBUyxVQUFVLE9BQU8sU0FBUztBQUFBLElBQzFDO0FBQUEsRUFDRjtBQUFBLEVBRUEsa0JBQWtCLE1BTVQ7QUFDUCxRQUFJLEtBQUssU0FBUyxPQUFXLE1BQUssVUFBVSxPQUFPLEtBQUs7QUFDeEQsUUFBSSxLQUFLLFVBQVUsT0FBVyxNQUFLLFVBQVUsUUFBUSxLQUFLO0FBQzFELFFBQUksS0FBSyxVQUFVLE9BQVcsTUFBSyxVQUFVLFFBQVEsS0FBSztBQUMxRCxRQUFJLEtBQUssU0FBUyxPQUFXLE1BQUssVUFBVSxPQUFPLEtBQUs7QUFDeEQsUUFBSSxLQUFLLFNBQVMsT0FBVyxNQUFLLFVBQVUsT0FBTyxLQUFLO0FBQUEsRUFDMUQ7QUFBQSxFQUVBLFdBQWlCO0FBQ2YsU0FBSyxLQUFLLE1BQU07QUFDaEIsU0FBSyxXQUFXO0FBQ2hCLFNBQUssYUFBYSxNQUFNO0FBQ3hCLFNBQUssYUFBYSxNQUFNO0FBQ3hCLFNBQUssYUFBYTtBQUNsQixTQUFLLGFBQWE7QUFDbEIsU0FBSyxTQUFTLFVBQVUsT0FBTyxTQUFTO0FBQ3hDLFNBQUssU0FBUyxVQUFVLE9BQU8sU0FBUztBQUFBLEVBQzFDO0FBQUEsRUFFQSxPQUFzQjtBQUNwQixRQUFJLFVBQVU7QUFDZCxRQUFJLFNBQVM7QUFDYixRQUFJLFNBQVM7QUFFYixVQUFNLE9BQU8sVUFBVSxjQUFjLFVBQVUsWUFBWSxJQUFJLENBQUM7QUFDaEUsZUFBVyxPQUFPLE1BQU07QUFDdEIsVUFBSSxDQUFDLElBQUs7QUFDVixZQUFNLFdBQVcsUUFBUSxJQUFJLFFBQVEsRUFBRSxHQUFHLE9BQU87QUFDakQsWUFBTSxZQUFZLFFBQVEsSUFBSSxRQUFRLEVBQUUsR0FBRyxPQUFPO0FBQ2xELFVBQUksWUFBWSxDQUFDLFdBQVc7QUFDMUIsa0JBQVU7QUFBQSxNQUNaLFdBQVcsYUFBYSxDQUFDLFVBQVU7QUFDakMsa0JBQVU7QUFBQSxNQUNaLE9BQU87QUFDTCxjQUFNLEtBQUssSUFBSSxLQUFLLENBQUMsS0FBSztBQUMxQixjQUFNLFFBQVEsS0FBSyxJQUFJLEVBQUU7QUFDekIsWUFBSSxRQUFRLGdCQUFnQjtBQUMxQixvQkFBVSxLQUFLLEtBQUssRUFBRSxJQUFJLEtBQUssSUFBSSxJQUFJLFFBQVEsbUJBQW1CLElBQUksZUFBZTtBQUFBLFFBQ3ZGO0FBQUEsTUFDRjtBQUNBLFVBQUksSUFBSSxRQUFRLENBQUMsR0FBRyxRQUFTLFVBQVM7QUFDdEMsVUFBSSxJQUFJLFFBQVEsQ0FBQyxHQUFHLFdBQVcsSUFBSSxRQUFRLENBQUMsR0FBRyxXQUFXLElBQUksUUFBUSxDQUFDLEdBQUcsU0FBUztBQUNqRixpQkFBUztBQUFBLE1BQ1g7QUFBQSxJQUNGO0FBRUEsUUFBSSxVQUFVLENBQUMsS0FBSyxnQkFBaUIsTUFBSyxhQUFhO0FBQ3ZELFFBQUksVUFBVSxDQUFDLEtBQUssZ0JBQWlCLE1BQUssYUFBYTtBQUN2RCxTQUFLLGtCQUFrQjtBQUN2QixTQUFLLGtCQUFrQjtBQUV2QixRQUFJLEtBQUssVUFBVSxRQUFRLENBQUMsS0FBSyxrQkFBbUIsTUFBSyxhQUFhO0FBQ3RFLFFBQUksS0FBSyxVQUFVLFFBQVEsQ0FBQyxLQUFLLGtCQUFtQixNQUFLLGFBQWE7QUFDdEUsU0FBSyxvQkFBb0IsS0FBSyxVQUFVO0FBQ3hDLFNBQUssb0JBQW9CLEtBQUssVUFBVTtBQUV4QyxVQUFNLFVBQVUsS0FBSyxLQUFLLElBQUksV0FBVyxLQUFLLEtBQUssS0FBSyxJQUFJLE1BQU07QUFDbEUsVUFBTSxXQUFXLEtBQUssS0FBSyxJQUFJLFlBQVksS0FBSyxLQUFLLEtBQUssSUFBSSxNQUFNO0FBQ3BFLFVBQU0sU0FBUyxXQUFXLENBQUMsV0FBVyxLQUFLLFlBQVksQ0FBQyxVQUFVLElBQUk7QUFFdEUsUUFBSSxXQUFXO0FBQ2YsUUFBSSxLQUFLLFVBQVUsVUFBVSxVQUFhLEtBQUssVUFBVSxVQUFVLEdBQUc7QUFDcEUsaUJBQVcsS0FBSyxJQUFJLElBQUksS0FBSyxJQUFJLEdBQUcsS0FBSyxVQUFVLEtBQUssQ0FBQztBQUFBLElBQzNELFdBQVcsS0FBSyxVQUFVLFFBQVEsQ0FBQyxLQUFLLFVBQVUsT0FBTztBQUN2RCxpQkFBVztBQUFBLElBQ2IsV0FBVyxLQUFLLFVBQVUsU0FBUyxDQUFDLEtBQUssVUFBVSxNQUFNO0FBQ3ZELGlCQUFXO0FBQUEsSUFDYjtBQUVBLFFBQUksUUFBUTtBQUNaLFFBQUksV0FBVyxHQUFHO0FBQ2hCLGNBQVE7QUFBQSxJQUNWLFdBQVcsYUFBYSxHQUFHO0FBQ3pCLGNBQVE7QUFBQSxJQUNWLFdBQVcsS0FBSyxXQUFXLEdBQUc7QUFDNUIsY0FBUSxLQUFLO0FBQUEsSUFDZixXQUFXLFlBQVksR0FBRztBQUN4QixjQUFRO0FBQUEsSUFDVjtBQUVBLFVBQU0sVUFBc0IsUUFBUSxJQUFJLElBQUksUUFBUSxJQUFJLEtBQUs7QUFFN0QsVUFBTSxXQUNKLEtBQUssS0FBSyxJQUFJLE9BQU8sS0FDckIsS0FBSyxLQUFLLElBQUksU0FBUyxLQUN2QixLQUFLLEtBQUssSUFBSSxNQUFNLEtBQ3BCLEtBQUssYUFBYSxPQUFPLEtBQ3pCLFVBQ0EsS0FBSyxVQUFVO0FBRWpCLFVBQU0sY0FBYyxLQUFLO0FBQ3pCLFVBQU0sY0FBYyxLQUFLO0FBQ3pCLFNBQUssYUFBYTtBQUNsQixTQUFLLGFBQWE7QUFFbEIsV0FBTztBQUFBLE1BQ0w7QUFBQSxNQUNBO0FBQUEsTUFDQTtBQUFBLE1BQ0E7QUFBQSxNQUNBO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFDRjs7O0FDOVdBLFlBQVksV0FBVztBQWtEdkIsSUFBTSxtQkFBa0M7QUFBQTtBQUFBLEVBRXRDO0FBQUEsSUFDRSxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFFBQVEsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNqQyxTQUFTLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbEMsWUFBWSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ3JDLFVBQVUsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNuQyxjQUFjO0FBQUEsSUFDZCxlQUFlO0FBQUEsRUFDakI7QUFBQTtBQUFBLEVBRUE7QUFBQSxJQUNFLFFBQVEsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNqQyxTQUFTLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbEMsUUFBUSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2pDLFNBQVMsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNsQyxZQUFZLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDckMsVUFBVSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ25DLGNBQWM7QUFBQSxJQUNkLGVBQWU7QUFBQSxFQUNqQjtBQUFBO0FBQUEsRUFFQTtBQUFBLElBQ0UsUUFBUSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2pDLFNBQVMsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNsQyxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFlBQVksSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNyQyxVQUFVLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbkMsY0FBYztBQUFBLElBQ2QsZUFBZTtBQUFBLEVBQ2pCO0FBQUE7QUFBQSxFQUVBO0FBQUEsSUFDRSxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFFBQVEsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNqQyxTQUFTLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbEMsWUFBWSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ3JDLFVBQVUsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNuQyxjQUFjO0FBQUEsSUFDZCxlQUFlO0FBQUEsRUFDakI7QUFDRjtBQU9BLElBQU0seUJBQWdEO0FBQUEsRUFDcEQsRUFBRSxHQUFHLEdBQUssR0FBRyxpQkFBaUIsQ0FBQyxFQUFFO0FBQUE7QUFBQSxFQUNqQyxFQUFFLEdBQUcsTUFBTSxHQUFHLGlCQUFpQixDQUFDLEVBQUU7QUFBQTtBQUFBLEVBQ2xDLEVBQUUsR0FBRyxNQUFNLEdBQUcsaUJBQWlCLENBQUMsRUFBRTtBQUFBO0FBQUEsRUFDbEMsRUFBRSxHQUFHLE1BQU0sR0FBRyxpQkFBaUIsQ0FBQyxFQUFFO0FBQUE7QUFBQTtBQUFBLEVBRWxDO0FBQUEsSUFDRSxHQUFHO0FBQUEsSUFDSCxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFFBQVEsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNqQyxTQUFTLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbEMsWUFBWSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ3JDLFVBQVUsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNuQyxjQUFjO0FBQUEsSUFDZCxlQUFlO0FBQUEsRUFDakI7QUFBQTtBQUFBLEVBRUE7QUFBQSxJQUNFLEdBQUc7QUFBQSxJQUNILFFBQVEsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNqQyxTQUFTLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbEMsUUFBUSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2pDLFNBQVMsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNsQyxZQUFZLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDckMsVUFBVSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ25DLGNBQWM7QUFBQSxJQUNkLGVBQWU7QUFBQSxFQUNqQjtBQUFBO0FBQUEsRUFFQTtBQUFBLElBQ0UsR0FBRztBQUFBLElBQ0gsUUFBUSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2pDLFNBQVMsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNsQyxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFlBQVksSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNyQyxVQUFVLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbkMsY0FBYztBQUFBLElBQ2QsZUFBZTtBQUFBLEVBQ2pCO0FBQUEsRUFDQTtBQUFBLElBQ0UsR0FBRztBQUFBLElBQ0gsUUFBUSxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2pDLFNBQVMsSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNsQyxRQUFRLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDakMsU0FBUyxJQUFVLFlBQU0sU0FBUztBQUFBLElBQ2xDLFlBQVksSUFBVSxZQUFNLFNBQVM7QUFBQSxJQUNyQyxVQUFVLElBQVUsWUFBTSxTQUFTO0FBQUEsSUFDbkMsY0FBYztBQUFBLElBQ2QsZUFBZTtBQUFBLEVBQ2pCO0FBQ0Y7QUFFQSxJQUFNLGlCQUdGO0FBQUEsRUFDRixRQUFRO0FBQUEsSUFDTixTQUFTO0FBQUEsSUFDVCxXQUFXO0FBQUEsSUFDWCxXQUFXO0FBQUEsSUFDWCxjQUFjO0FBQUEsRUFDaEI7QUFBQSxFQUNBLE1BQU07QUFBQSxJQUNKLFNBQVM7QUFBQSxJQUNULFdBQVc7QUFBQSxJQUNYLFdBQVc7QUFBQSxJQUNYLGNBQWM7QUFBQSxFQUNoQjtBQUFBLEVBQ0EsUUFBUTtBQUFBLElBQ04sU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsV0FBVztBQUFBLElBQ1gsY0FBYztBQUFBLEVBQ2hCO0FBQUEsRUFDQSxRQUFRO0FBQUEsSUFDTixTQUFTO0FBQUEsSUFDVCxXQUFXO0FBQUEsSUFDWCxXQUFXO0FBQUEsSUFDWCxjQUFjO0FBQUEsRUFDaEI7QUFBQSxFQUNBLGNBQWM7QUFBQSxJQUNaLFNBQVM7QUFBQSxJQUNULFdBQVc7QUFBQSxJQUNYLFdBQVc7QUFBQSxJQUNYLGNBQWM7QUFBQSxFQUNoQjtBQUFBLEVBQ0EsYUFBYTtBQUFBLElBQ1gsU0FBUztBQUFBLElBQ1QsV0FBVztBQUFBLElBQ1gsV0FBVztBQUFBLElBQ1gsY0FBYztBQUFBLEVBQ2hCO0FBQUEsRUFDQSxPQUFPO0FBQUEsSUFDTCxTQUFTO0FBQUEsSUFDVCxXQUFXO0FBQUEsSUFDWCxXQUFXO0FBQUEsSUFDWCxjQUFjO0FBQUEsRUFDaEI7QUFDRjtBQUVBLFNBQVMscUJBQTBDO0FBQ2pELFFBQU0sU0FBUyxTQUFTLGNBQWMsUUFBUTtBQUM5QyxTQUFPLFFBQVE7QUFDZixTQUFPLFNBQVM7QUFDaEIsUUFBTSxNQUFNLE9BQU8sV0FBVyxJQUFJO0FBQ2xDLE1BQUksS0FBSztBQUVQLFVBQU0sT0FBTyxJQUFJLHFCQUFxQixHQUFHLEdBQUcsR0FBRyxHQUFHO0FBQ2xELFNBQUssYUFBYSxHQUFHLFNBQVM7QUFDOUIsU0FBSyxhQUFhLEtBQUssU0FBUztBQUNoQyxTQUFLLGFBQWEsS0FBSyxTQUFTO0FBQ2hDLFNBQUssYUFBYSxLQUFLLFNBQVM7QUFDaEMsU0FBSyxhQUFhLEdBQUcsU0FBUztBQUM5QixRQUFJLFlBQVk7QUFDaEIsUUFBSSxTQUFTLEdBQUcsR0FBRyxLQUFLLEdBQUc7QUFHM0IsUUFBSSxZQUFZO0FBQ2hCLFVBQU0sUUFBUTtBQUFBLE1BQ1osQ0FBQyxLQUFLLElBQUksSUFBSSxJQUFJLEdBQUc7QUFBQSxNQUNyQixDQUFDLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSTtBQUFBLE1BQ3ZCLENBQUMsS0FBSyxLQUFLLElBQUksSUFBSSxHQUFHO0FBQUEsTUFDdEIsQ0FBQyxLQUFLLElBQUksSUFBSSxJQUFJLElBQUk7QUFBQSxNQUN0QixDQUFDLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSTtBQUFBLE1BQ3ZCLENBQUMsS0FBSyxLQUFLLElBQUksSUFBSSxLQUFLO0FBQUEsTUFDeEIsQ0FBQyxLQUFLLEtBQUssSUFBSSxJQUFJLEdBQUc7QUFBQSxNQUN0QixDQUFDLEtBQUssS0FBSyxJQUFJLElBQUksSUFBSTtBQUFBLElBQ3pCO0FBQ0EsZUFBVyxDQUFDLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxLQUFLLE9BQU87QUFDekMsVUFBSSxLQUFLO0FBQ1QsVUFBSSxVQUFVLElBQUksRUFBRTtBQUNwQixVQUFJLE9BQU8sR0FBRztBQUNkLFVBQUksVUFBVTtBQUNkLFVBQUksUUFBUSxHQUFHLEdBQUcsSUFBSSxJQUFJLEdBQUcsR0FBRyxLQUFLLEtBQUssQ0FBQztBQUMzQyxVQUFJLEtBQUs7QUFDVCxVQUFJLFFBQVE7QUFBQSxJQUNkO0FBR0EsUUFBSSxZQUFZO0FBQ2hCLFFBQUksVUFBVTtBQUNkLFFBQUksUUFBUSxLQUFLLEtBQUssSUFBSSxJQUFJLEtBQUssR0FBRyxLQUFLLEtBQUssQ0FBQztBQUNqRCxRQUFJLEtBQUs7QUFDVCxRQUFJLFVBQVU7QUFDZCxRQUFJLFFBQVEsS0FBSyxLQUFLLElBQUksSUFBSSxNQUFNLEdBQUcsS0FBSyxLQUFLLENBQUM7QUFDbEQsUUFBSSxLQUFLO0FBR1QsUUFBSSxZQUFZO0FBQ2hCLFFBQUksU0FBUyxHQUFHLEdBQUcsS0FBSyxFQUFFO0FBQzFCLFFBQUksU0FBUyxHQUFHLEtBQUssS0FBSyxFQUFFO0FBRzVCLFFBQUksWUFBWTtBQUNoQixhQUFTLElBQUksR0FBRyxJQUFJLElBQUksS0FBSztBQUMzQixZQUFNLE1BQU0sSUFBSSxLQUFLLE1BQU07QUFDM0IsWUFBTSxLQUFLLEtBQU8sSUFBSSxLQUFNO0FBQzVCLFlBQU0sS0FBSyxLQUFNLElBQUksSUFBSztBQUMxQixZQUFNLEtBQUssSUFBSyxJQUFJLElBQUs7QUFDekIsVUFBSSxVQUFVO0FBQ2QsVUFBSSxRQUFRLElBQUksSUFBSSxJQUFJLEtBQU0sSUFBSSxJQUFLLEtBQUssTUFBTSxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQ2hFLFVBQUksS0FBSztBQUFBLElBQ1g7QUFBQSxFQUNGO0FBQ0EsUUFBTSxNQUFNLElBQVUsb0JBQWMsTUFBTTtBQUMxQyxNQUFJLGFBQW1CO0FBQ3ZCLE1BQUksUUFBYztBQUNsQixNQUFJLFFBQWM7QUFDbEIsU0FBTztBQUNUO0FBRUEsU0FBUywyQkFBZ0Q7QUFDdkQsUUFBTSxTQUFTLFNBQVMsY0FBYyxRQUFRO0FBQzlDLFNBQU8sUUFBUTtBQUNmLFNBQU8sU0FBUztBQUNoQixRQUFNLE1BQU0sT0FBTyxXQUFXLElBQUk7QUFDbEMsTUFBSSxLQUFLO0FBQ1AsUUFBSSxZQUFZO0FBQ2hCLFFBQUksU0FBUyxHQUFHLEdBQUcsS0FBSyxHQUFHO0FBRzNCLGFBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLO0FBQzNCLFlBQU0sS0FBSyxJQUFJLEtBQUssTUFBTTtBQUMxQixZQUFNLEtBQUssSUFBSSxLQUFLLE1BQU07QUFDMUIsWUFBTSxJQUFJLEtBQU0sSUFBSSxJQUFLO0FBQ3pCLFVBQUksWUFBWSxJQUFJLE1BQU0sSUFBSSw4QkFBOEI7QUFDNUQsVUFBSSxVQUFVO0FBQ2QsVUFBSSxJQUFJLEdBQUcsR0FBRyxHQUFHLEdBQUcsS0FBSyxLQUFLLENBQUM7QUFDL0IsVUFBSSxLQUFLO0FBQUEsSUFDWDtBQUdBLFVBQU0sVUFBVTtBQUFBLE1BQ2QsQ0FBQyxJQUFJLElBQUksRUFBRTtBQUFBLE1BQ1gsQ0FBQyxLQUFLLEtBQUssRUFBRTtBQUFBLE1BQ2IsQ0FBQyxLQUFLLElBQUksRUFBRTtBQUFBLE1BQ1osQ0FBQyxLQUFLLEtBQUssRUFBRTtBQUFBLE1BQ2IsQ0FBQyxLQUFLLElBQUksRUFBRTtBQUFBLE1BQ1osQ0FBQyxLQUFLLEtBQUssRUFBRTtBQUFBLE1BQ2IsQ0FBQyxJQUFJLEtBQUssRUFBRTtBQUFBLE1BQ1osQ0FBQyxLQUFLLEtBQUssRUFBRTtBQUFBLE1BQ2IsQ0FBQyxLQUFLLEtBQUssRUFBRTtBQUFBLElBQ2Y7QUFDQSxlQUFXLENBQUMsSUFBSSxJQUFJLENBQUMsS0FBSyxTQUFTO0FBQ2pDLFVBQUksWUFBWTtBQUNoQixVQUFJLFVBQVU7QUFDZCxVQUFJLElBQUksSUFBSSxJQUFJLElBQUksR0FBRyxHQUFHLEtBQUssS0FBSyxDQUFDO0FBQ3JDLFVBQUksS0FBSztBQUVULFVBQUksWUFBWTtBQUNoQixVQUFJLFVBQVU7QUFDZCxVQUFJLElBQUksS0FBSyxHQUFHLEtBQUssR0FBRyxJQUFJLE1BQU0sR0FBRyxLQUFLLEtBQUssQ0FBQztBQUNoRCxVQUFJLEtBQUs7QUFFVCxVQUFJLFlBQVk7QUFDaEIsVUFBSSxVQUFVO0FBQ2QsVUFBSSxJQUFJLEtBQUssR0FBRyxLQUFLLEdBQUcsSUFBSSxNQUFNLEdBQUcsS0FBSyxLQUFLLENBQUM7QUFDaEQsVUFBSSxLQUFLO0FBQUEsSUFDWDtBQUFBLEVBQ0Y7QUFDQSxRQUFNLE1BQU0sSUFBVSxvQkFBYyxNQUFNO0FBQzFDLE1BQUksYUFBbUI7QUFDdkIsTUFBSSxRQUFjO0FBQ2xCLE1BQUksUUFBYztBQUNsQixTQUFPO0FBQ1Q7QUFFTyxJQUFNLGFBQU4sTUFBaUI7QUFBQSxFQUNiO0FBQUEsRUFDQTtBQUFBLEVBRUQ7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBRUE7QUFBQSxFQUNBO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFFQTtBQUFBLEVBQ0Esa0JBQW9DLENBQUM7QUFBQSxFQUNyQyxjQUF1QyxvQkFBSSxJQUFJO0FBQUEsRUFDL0MsY0FBNEIsQ0FBQztBQUFBLEVBRTdCO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFFQTtBQUFBLEVBQ0E7QUFBQSxFQUNBO0FBQUEsRUFFQSxZQUF3QixDQUFDO0FBQUEsRUFDekIsY0FBYztBQUFBLEVBRWQsWUFBWSxJQUFVLFlBQU07QUFBQSxFQUM1QixZQUFZLElBQVUsWUFBTTtBQUFBLEVBQzVCLFlBQVksSUFBVSxZQUFNO0FBQUEsRUFFNUIsT0FBTztBQUFBLEVBQ1AsT0FBTztBQUFBLEVBQ1AsT0FBTztBQUFBLEVBQ1AsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBLEVBRWI7QUFBQSxFQUNBO0FBQUEsRUFDQSxpQkFBa0MsQ0FBQztBQUFBLEVBQ25DLGFBQWE7QUFBQSxFQUNiLE9BQWlCO0FBQUEsRUFFekIsWUFBWSxXQUEyQixPQUFtQixPQUFpQixZQUFZO0FBQ3JGLFNBQUssUUFBUSxJQUFVLFlBQU07QUFDN0IsU0FBSyxTQUFTLElBQVUsd0JBQWtCLElBQUksT0FBTyxhQUFhLE9BQU8sYUFBYSxLQUFLLEdBQUc7QUFDOUYsU0FBSyxPQUFPO0FBR1osU0FBSyxNQUFNLElBQVUsY0FBUSxXQUFXLEtBQU07QUFDOUMsU0FBSyxNQUFNLE1BQU0sS0FBSztBQUd0QixTQUFLLFNBQVMsSUFBVSxxQkFBZTtBQUFBLE1BQ3JDLE1BQVk7QUFBQSxNQUNaLFlBQVk7QUFBQSxNQUNaLEtBQUs7QUFBQSxNQUNMLFVBQVU7QUFBQSxRQUNSLFNBQVMsRUFBRSxPQUFPLGlCQUFpQixDQUFDLEVBQUUsT0FBTyxNQUFNLEVBQUU7QUFBQSxRQUNyRCxVQUFVLEVBQUUsT0FBTyxpQkFBaUIsQ0FBQyxFQUFFLFFBQVEsTUFBTSxFQUFFO0FBQUEsUUFDdkQsU0FBUyxFQUFFLE9BQU8saUJBQWlCLENBQUMsRUFBRSxPQUFPLE1BQU0sRUFBRTtBQUFBLE1BQ3ZEO0FBQUEsTUFDQSxjQUFjO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxNQVFkLGdCQUFnQjtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQSxJQWVsQixDQUFDO0FBQ0QsU0FBSyxVQUFVLElBQVUsV0FBSyxJQUFVLHFCQUFlLEtBQUssSUFBSSxFQUFFLEdBQUcsS0FBSyxNQUFNO0FBQ2hGLFNBQUssTUFBTSxJQUFJLEtBQUssT0FBTztBQUczQixTQUFLLFVBQVUsSUFBVTtBQUFBLE1BQ3ZCLElBQVUscUJBQWUsTUFBTSxFQUFFO0FBQUEsTUFDakMsSUFBVSx3QkFBa0IsRUFBRSxPQUFPLFVBQVUsS0FBSyxPQUFPLGFBQWEsTUFBTSxTQUFTLEtBQUssQ0FBQztBQUFBLElBQy9GO0FBQ0EsU0FBSyxRQUFRLFNBQVMsSUFBSSxJQUFJLElBQUksR0FBRztBQUNyQyxTQUFLLE1BQU0sSUFBSSxLQUFLLE9BQU87QUFFM0IsU0FBSyxXQUFXLElBQVU7QUFBQSxNQUN4QixJQUFVLHFCQUFlLEtBQUssRUFBRTtBQUFBLE1BQ2hDLElBQVUsd0JBQWtCLEVBQUUsT0FBTyxVQUFVLEtBQUssT0FBTyxhQUFhLE1BQU0sU0FBUyxFQUFJLENBQUM7QUFBQSxJQUM5RjtBQUNBLFNBQUssU0FBUyxTQUFTLElBQUksS0FBSyxJQUFJLEdBQUc7QUFDdkMsU0FBSyxNQUFNLElBQUksS0FBSyxRQUFRO0FBRzVCLFVBQU0sV0FBVyxtQkFBbUI7QUFDcEMsU0FBSyxlQUFlLEtBQUssUUFBUTtBQUNqQyxTQUFLLGFBQWEsSUFBVSxZQUFNO0FBQ2xDLFNBQUssV0FBVyxJQUFVLDJCQUFxQjtBQUFBLE1BQzdDLEtBQUs7QUFBQSxNQUNMLFVBQVUsSUFBVSxZQUFNLFNBQVM7QUFBQSxNQUNuQyxtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsTUFDWCxLQUFLO0FBQUEsTUFDTCxhQUFhO0FBQUEsTUFDYixTQUFTO0FBQUEsSUFDWCxDQUFDO0FBQ0QsU0FBSyxZQUFZLElBQVUsV0FBSyxJQUFVLHFCQUFlLE1BQU0sSUFBSSxFQUFFLEdBQUcsS0FBSyxRQUFRO0FBQ3JGLFNBQUssV0FBVyxJQUFJLEtBQUssU0FBUztBQUVsQyxTQUFLLGVBQWUsSUFBVSx3QkFBa0I7QUFBQSxNQUM5QyxPQUFPO0FBQUEsTUFDUCxhQUFhO0FBQUEsTUFDYixTQUFTO0FBQUEsTUFDVCxLQUFLO0FBQUEsTUFDTCxNQUFZO0FBQUEsTUFDWixZQUFZO0FBQUEsSUFDZCxDQUFDO0FBQ0QsVUFBTSxZQUFZLElBQVUsV0FBSyxJQUFVLHFCQUFlLE1BQU0sSUFBSSxFQUFFLEdBQUcsS0FBSyxZQUFZO0FBQzFGLFNBQUssV0FBVyxJQUFJLFNBQVM7QUFDN0IsU0FBSyxXQUFXLFNBQVMsSUFBSSxLQUFLLEtBQUssR0FBRztBQUMxQyxTQUFLLFdBQVcsVUFBVTtBQUMxQixTQUFLLE1BQU0sSUFBSSxLQUFLLFVBQVU7QUFHOUIsU0FBSyxZQUFZLElBQVUsc0JBQWdCLFVBQVUsU0FBVSxJQUFJO0FBQ25FLFNBQUssTUFBTSxJQUFJLEtBQUssU0FBUztBQUU3QixTQUFLLFdBQVcsSUFBVSx1QkFBaUIsVUFBVSxHQUFHO0FBQ3hELFNBQUssU0FBUyxTQUFTLElBQUksSUFBSSxJQUFJLEVBQUU7QUFDckMsU0FBSyxTQUFTLGFBQWE7QUFDM0IsU0FBSyxTQUFTLE9BQU8sUUFBUSxJQUFJLE1BQU0sSUFBSTtBQUMzQyxTQUFLLFNBQVMsT0FBTyxPQUFPLE9BQU87QUFDbkMsU0FBSyxTQUFTLE9BQU8sT0FBTyxNQUFNO0FBQ2xDLFNBQUssU0FBUyxPQUFPLE9BQU8sT0FBTztBQUNuQyxTQUFLLFNBQVMsT0FBTyxPQUFPLFFBQVE7QUFDcEMsU0FBSyxTQUFTLE9BQU8sT0FBTyxNQUFNO0FBQ2xDLFNBQUssU0FBUyxPQUFPLE9BQU8sU0FBUztBQUNyQyxTQUFLLFNBQVMsT0FBTyxPQUFPO0FBQzVCLFNBQUssTUFBTSxJQUFJLEtBQUssUUFBUTtBQUM1QixTQUFLLE1BQU0sSUFBSSxLQUFLLFNBQVMsTUFBTTtBQUVuQyxTQUFLLFdBQVcsSUFBVSx1QkFBaUIsU0FBVSxJQUFJO0FBQ3pELFNBQUssU0FBUyxTQUFTLElBQUksS0FBSyxJQUFJLEdBQUc7QUFDdkMsU0FBSyxNQUFNLElBQUksS0FBSyxRQUFRO0FBRzVCLFVBQU0sRUFBRSxRQUFRLElBQUksSUFBSSxLQUFLLGdCQUFnQjtBQUM3QyxTQUFLLFlBQVk7QUFDakIsU0FBSyxVQUFVO0FBQ2YsU0FBSyxNQUFNLElBQUksS0FBSyxTQUFTO0FBRzdCLFVBQU0sWUFBWSxJQUFVLG9CQUFjO0FBQzFDLFNBQUssYUFBYSxVQUFVLEtBQUssa0NBQWtDO0FBQ25FLFNBQUssV0FBVyxhQUFtQjtBQUNuQyxTQUFLLFdBQVcsUUFBYztBQUM5QixTQUFLLFdBQVcsUUFBYztBQUM5QixTQUFLLGVBQWUsS0FBSyxLQUFLLFVBQVU7QUFFeEMsU0FBSyxVQUFVLHlCQUF5QjtBQUN4QyxTQUFLLGVBQWUsS0FBSyxLQUFLLE9BQU87QUFHckMsU0FBSyxtQkFBbUIsSUFBVSxZQUFNO0FBQ3hDLFNBQUssbUJBQW1CLElBQVUsWUFBTTtBQUN4QyxTQUFLLGFBQWEsSUFBVSxZQUFNO0FBQ2xDLFNBQUsscUJBQXFCLEtBQUssVUFBVTtBQUN6QyxTQUFLLE1BQU0sSUFBSSxLQUFLLGdCQUFnQjtBQUNwQyxTQUFLLE1BQU0sSUFBSSxLQUFLLGdCQUFnQjtBQUNwQyxTQUFLLE1BQU0sSUFBSSxLQUFLLFVBQVU7QUFHOUIsU0FBSyxjQUFjLElBQVUsWUFBTTtBQUNuQyxTQUFLLE1BQU0sSUFBSSxLQUFLLFdBQVc7QUFDL0IsU0FBSyxXQUFXLFdBQVcsT0FBTyxJQUFJO0FBR3RDLFVBQU0sWUFBWSxVQUFVLEtBQUssZ0NBQWdDO0FBQ2pFLGNBQVUsYUFBbUI7QUFDN0IsY0FBVSxZQUFrQjtBQUM1QixjQUFVLFlBQWtCO0FBQzVCLFNBQUssZUFBZSxLQUFLLFNBQVM7QUFFbEMsU0FBSyxjQUFjLElBQVUsWUFBTTtBQUNuQyxVQUFNLFlBQVksSUFBVSxvQkFBYyxNQUFNLElBQUk7QUFDcEQsVUFBTSxZQUFZLElBQVUsd0JBQWtCO0FBQUEsTUFDNUMsS0FBSztBQUFBLE1BQ0wsYUFBYTtBQUFBLE1BQ2IsV0FBVztBQUFBLE1BQ1gsTUFBWTtBQUFBLE1BQ1osWUFBWTtBQUFBLElBQ2QsQ0FBQztBQUNELFNBQUssYUFBYSxJQUFVLFdBQUssV0FBVyxTQUFTO0FBQ3JELFNBQUssV0FBVyxTQUFTLElBQUksR0FBRyxNQUFNLElBQUk7QUFDMUMsU0FBSyxXQUFXLGNBQWM7QUFDOUIsU0FBSyxZQUFZLElBQUksS0FBSyxVQUFVO0FBQ3BDLFNBQUssTUFBTSxJQUFJLEtBQUssV0FBVztBQUcvQixVQUFNLFlBQVksSUFBVSxvQkFBYyxLQUFLLElBQUk7QUFDbkQsY0FBVSxRQUFRLENBQUMsS0FBSyxLQUFLLENBQUM7QUFDOUIsU0FBSyxtQkFBbUIsSUFBVSxxQkFBZTtBQUFBLE1BQy9DLGFBQWE7QUFBQSxNQUNiLFlBQVk7QUFBQSxNQUNaLGVBQWU7QUFBQSxNQUNmLHFCQUFxQjtBQUFBLE1BQ3JCLFVBQVUsRUFBRSxVQUFVLEVBQUUsT0FBTyxLQUFLLEVBQUU7QUFBQSxNQUN0QyxjQUFjO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsTUFPZCxnQkFBZ0I7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUE7QUFBQTtBQUFBO0FBQUEsSUFTbEIsQ0FBQztBQUNELFNBQUssZ0JBQWdCLElBQVUsV0FBSyxXQUFXLEtBQUssZ0JBQWdCO0FBQ3BFLFNBQUssY0FBYyxjQUFjO0FBQ2pDLFNBQUssTUFBTSxJQUFJLEtBQUssYUFBYTtBQUdqQyxVQUFNLFVBQVUsSUFBVSx1QkFBaUIsT0FBTyxPQUFPLEdBQUcsR0FBRyxDQUFDO0FBQ2hFLFVBQU0sVUFBVSxJQUFVLDJCQUFxQjtBQUFBLE1BQzdDLE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLG1CQUFtQjtBQUFBLE1BQ25CLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxTQUFLLGVBQWUsSUFBVSxXQUFLLFNBQVMsT0FBTztBQUNuRCxTQUFLLGFBQWEsVUFBVTtBQUM1QixTQUFLLE1BQU0sSUFBSSxLQUFLLFlBQVk7QUFHaEMsU0FBSyxjQUFjLElBQVUscUJBQWUsRUFBRSxjQUFjO0FBQUEsTUFDMUQsSUFBVSxjQUFRO0FBQUEsTUFDbEIsSUFBVSxjQUFRO0FBQUEsSUFDcEIsQ0FBQztBQUNELFVBQU0sY0FBYyxJQUFVLHdCQUFrQjtBQUFBLE1BQzlDLE9BQU87QUFBQSxNQUNQLGFBQWE7QUFBQSxNQUNiLFNBQVM7QUFBQSxJQUNYLENBQUM7QUFDRCxTQUFLLGVBQWUsSUFBVSxXQUFLLEtBQUssYUFBYSxXQUFXO0FBQ2hFLFNBQUssYUFBYSxVQUFVO0FBQzVCLFNBQUssTUFBTSxJQUFJLEtBQUssWUFBWTtBQUdoQyxTQUFLLGNBQWM7QUFFbkIsU0FBSyxzQkFBc0IsT0FBTyxZQUFZLE9BQU8sV0FBVztBQUFBLEVBQ2xFO0FBQUEsRUFFQSxXQUFXLFdBQTJCLE9BQW1CLE1BQXNCO0FBQzdFLFNBQUssT0FBTztBQUNaLFNBQUssYUFBYSxVQUFVLFVBQVUsU0FBUyxDQUFDLEdBQUcsS0FBSztBQUd4RCxXQUFPLEtBQUssWUFBWSxTQUFTLFNBQVMsR0FBRztBQUMzQyxZQUFNLFFBQVEsS0FBSyxZQUFZLFNBQVMsS0FBSyxZQUFZLFNBQVMsU0FBUyxDQUFDO0FBQzVFLFdBQUssWUFBWSxPQUFPLEtBQUs7QUFBQSxJQUMvQjtBQUNBLFNBQUssa0JBQWtCLENBQUM7QUFDeEIsU0FBSyxZQUFZLE1BQU07QUFDdkIsU0FBSyxjQUFjLENBQUM7QUFFcEIsU0FBSyxlQUFlLFdBQVcsS0FBSyxVQUFVO0FBQzlDLFNBQUssV0FBVyxLQUFLO0FBQUEsRUFDdkI7QUFBQSxFQUVBLFlBQVksU0FBUyxHQUFTO0FBQzVCLFNBQUssT0FBTztBQUNaLFNBQUssT0FBTyxLQUFLLElBQUksS0FBSyxTQUFTLEtBQUssVUFBVTtBQUFBLEVBQ3BEO0FBQUEsRUFFQSxvQkFBNEI7QUFDMUIsVUFBTSxVQUFnQixnQkFBVSxTQUFTLEtBQUssT0FBTyxHQUFHO0FBQ3hELFVBQU0sUUFBUSxLQUFLLElBQUksVUFBVSxHQUFHLElBQUksS0FBSztBQUM3QyxXQUFPLEtBQUssT0FBTyxNQUFNO0FBQUEsRUFDM0I7QUFBQSxFQUVBLG9CQUFxQztBQUNuQyxXQUFPLEtBQUs7QUFBQSxFQUNkO0FBQUEsRUFFUSxrQkFBdUU7QUFDN0UsVUFBTSxRQUFRO0FBQ2QsVUFBTSxZQUFZLElBQUksYUFBYSxRQUFRLENBQUM7QUFDNUMsYUFBUyxJQUFJLEdBQUcsSUFBSSxPQUFPLEtBQUs7QUFDOUIsWUFBTSxRQUFTLElBQUksVUFBVSxLQUFLLEtBQU07QUFDeEMsWUFBTSxTQUFTLEtBQU0sSUFBSSxLQUFNO0FBQy9CLGdCQUFVLElBQUksQ0FBQyxJQUFJLEtBQUssSUFBSSxLQUFLLElBQUk7QUFFckMsZ0JBQVUsSUFBSSxJQUFJLENBQUMsSUFBSSxLQUFPLElBQUksS0FBTTtBQUN4QyxnQkFBVSxJQUFJLElBQUksQ0FBQyxJQUFJLE1BQU0sS0FBSyxJQUFJLEtBQUssSUFBSSxLQUFLLENBQUMsSUFBSTtBQUFBLElBQzNEO0FBQ0EsVUFBTSxNQUFNLElBQVUscUJBQWU7QUFDckMsUUFBSSxhQUFhLFlBQVksSUFBVSxzQkFBZ0IsV0FBVyxDQUFDLENBQUM7QUFDcEUsVUFBTSxNQUFNLElBQVUscUJBQWU7QUFBQSxNQUNuQyxPQUFPO0FBQUEsTUFDUCxNQUFNO0FBQUEsTUFDTixhQUFhO0FBQUEsTUFDYixTQUFTO0FBQUEsTUFDVCxLQUFLO0FBQUEsTUFDTCxZQUFZO0FBQUEsSUFDZCxDQUFDO0FBQ0QsV0FBTyxFQUFFLFFBQVEsSUFBVSxhQUFPLEtBQUssR0FBRyxHQUFHLElBQUk7QUFBQSxFQUNuRDtBQUFBLEVBRVEscUJBQXFCLFlBQWlDO0FBQzVELFVBQU0sWUFBWSxDQUFDLFVBQVUsU0FBVSxVQUFVLFFBQVE7QUFDekQsVUFBTSxjQUFjLElBQVUsa0JBQVksR0FBRyxHQUFHLENBQUM7QUFFakQsVUFBTSxlQUFlLElBQVUsMkJBQXFCO0FBQUEsTUFDbEQsS0FBSztBQUFBLE1BQ0wsT0FBTztBQUFBLE1BQ1AsV0FBVztBQUFBLE1BQ1gsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sYUFBYSxJQUFVLDJCQUFxQjtBQUFBLE1BQ2hELEtBQUs7QUFBQSxNQUNMLE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLFNBQVMsSUFBVSwyQkFBcUI7QUFBQSxNQUM1QyxLQUFLO0FBQUEsTUFDTCxPQUFPO0FBQUEsTUFDUCxXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsSUFDYixDQUFDO0FBRUQsYUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFDM0IsWUFBTSxPQUFPLElBQUksTUFBTSxJQUFJLEtBQUs7QUFDaEMsWUFBTSxJQUFJLFFBQVEsT0FBUyxJQUFJLE1BQU87QUFDdEMsWUFBTSxJQUFJLE1BQU8sSUFBSSxJQUFLO0FBQzFCLFlBQU0sSUFBSSxLQUFNLElBQUksSUFBSztBQUN6QixZQUFNLElBQUksTUFBTyxJQUFJLElBQUs7QUFDMUIsWUFBTSxRQUFRLEtBQUssS0FBSyxNQUFNLElBQUksQ0FBQyxJQUFJO0FBQ3ZDLFlBQU0sSUFBSSxNQUFPLElBQUksSUFBSztBQUUxQixZQUFNLE9BQU8sSUFBVSxXQUFLLGFBQWEsUUFBUSxLQUFLLGFBQWEsWUFBWTtBQUMvRSxXQUFLLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBQztBQUN0QixXQUFLLFNBQVMsSUFBSSxHQUFHLFFBQVEsSUFBSSxLQUFLLENBQUM7QUFDdkMsV0FBSyxpQkFBaUIsSUFBSSxJQUFJO0FBRTlCLFlBQU0sV0FBVyxJQUFVLDJCQUFxQjtBQUFBLFFBQzlDLE9BQU8sVUFBVSxJQUFJLFVBQVUsTUFBTTtBQUFBLFFBQ3JDLFVBQVUsVUFBVSxJQUFJLFVBQVUsTUFBTTtBQUFBLFFBQ3hDLG1CQUFtQjtBQUFBLFFBQ25CLFdBQVc7QUFBQSxNQUNiLENBQUM7QUFDRCxZQUFNLFFBQVEsSUFBVSxXQUFLLGFBQWEsUUFBUTtBQUNsRCxZQUFNLE1BQU0sSUFBSSxJQUFJLE1BQU0sTUFBTSxJQUFJO0FBQ3BDLFlBQU0sU0FBUyxJQUFJLEdBQUcsUUFBUSxJQUFJLEtBQUssSUFBSSxJQUFJLE1BQU0sSUFBSTtBQUN6RCxXQUFLLGlCQUFpQixJQUFJLEtBQUs7QUFBQSxJQUNqQztBQUVBLGFBQVMsSUFBSSxHQUFHLElBQUksSUFBSSxLQUFLO0FBQzNCLFlBQU0sSUFBSSxNQUFNLElBQUksS0FBUSxJQUFJLElBQUssS0FBSztBQUMxQyxZQUFNLElBQUksSUFBTyxJQUFJLElBQUs7QUFDMUIsWUFBTSxJQUFJLEtBQU0sSUFBSSxJQUFLO0FBQ3pCLFlBQU0sSUFBSSxNQUFPLElBQUksSUFBSztBQUMxQixZQUFNLE9BQU8sSUFBVSxXQUFLLGFBQWEsTUFBTTtBQUMvQyxXQUFLLE1BQU0sSUFBSSxHQUFHLEdBQUcsQ0FBRztBQUN4QixXQUFLLFNBQVMsSUFBSSxHQUFHLE1BQU0sSUFBSSxLQUFLLENBQUM7QUFDckMsV0FBSyxpQkFBaUIsSUFBSSxJQUFJO0FBQUEsSUFDaEM7QUFHQSxVQUFNLFdBQVcsSUFBVSxxQkFBZSxHQUFHLElBQUksQ0FBQztBQUNsRCxVQUFNLFdBQVcsSUFBVSwyQkFBcUI7QUFBQSxNQUM5QyxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsSUFDYixDQUFDO0FBRUQsYUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFDM0IsWUFBTSxVQUFVLElBQVUsWUFBTTtBQUNoQyxZQUFNLElBQUksTUFBUSxJQUFJLE1BQU87QUFDN0IsWUFBTSxJQUFJLEtBQU0sSUFBSSxLQUFNO0FBQzFCLFlBQU0sSUFBSSxPQUFRLElBQUksSUFBSztBQUMzQixjQUFRLFNBQVMsSUFBSSxHQUFHLEdBQUcsQ0FBQztBQUU1QixlQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixjQUFNLE9BQU8sSUFBVSxXQUFLLFVBQVUsUUFBUTtBQUM5QyxjQUFNLEtBQUssT0FBUSxJQUFJLEtBQUssSUFBSztBQUNqQyxjQUFNLEtBQUssUUFBUSxNQUFNLElBQUksT0FBTztBQUNwQyxhQUFLLE1BQU0sSUFBSSxJQUFJLElBQUksS0FBSyxJQUFJO0FBQ2hDLGFBQUssU0FBUyxLQUFLLElBQUksS0FBSyxLQUFLLE1BQU0sSUFBSSxPQUFPLEdBQUcsQ0FBQztBQUN0RCxnQkFBUSxJQUFJLElBQUk7QUFBQSxNQUNsQjtBQUNBLFdBQUssV0FBVyxJQUFJLE9BQU87QUFBQSxJQUM3QjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLHNCQUE2QztBQUNuRCxVQUFNLFFBQVEsSUFBVSxZQUFNO0FBQzlCLFVBQU0sT0FBTyxNQUFNLENBQUM7QUFDcEIsVUFBTSxPQUFPLE9BQU8sSUFBSTtBQUN4QixVQUFNLE9BQU8sT0FBTyxJQUFJO0FBQ3hCLFVBQU0sT0FBTyxPQUFPLElBQUk7QUFDeEIsVUFBTSxPQUFPLE9BQU8sS0FBSztBQUN6QixVQUFNLE9BQU8sT0FBTyxLQUFLO0FBQ3pCLFVBQU0sT0FBTyxPQUFPLEtBQUs7QUFDekIsVUFBTSxVQUFVO0FBRWhCLFVBQU0sTUFBTSxJQUFVLHNCQUFnQixPQUFPO0FBQUEsTUFDM0MsT0FBTztBQUFBLE1BQ1AsY0FBYztBQUFBLElBQ2hCLENBQUM7QUFDRCxRQUFJLE9BQU87QUFDWCxXQUFPO0FBQUEsRUFDVDtBQUFBLEVBRVEsZUFBZSxXQUEyQixZQUFpQztBQUNqRixVQUFNLFNBQVMsSUFBVSxrQkFBWSxHQUFHLEdBQUcsQ0FBQztBQUM1QyxVQUFNLFNBQVMsSUFBVSx1QkFBaUIsR0FBRyxHQUFHLEdBQUcsRUFBRTtBQUNyRCxVQUFNLFdBQVcsS0FBSyxvQkFBb0I7QUFHMUMsVUFBTSxVQUFVLG9CQUFJLElBQXdDO0FBQzVELFVBQU0sY0FBYyxvQkFBSSxJQUF3QztBQUNoRSxVQUFNLGVBQWUsb0JBQUksSUFBd0M7QUFFakUsVUFBTSxZQUFZLENBQUMsTUFBYztBQUMvQixVQUFJLElBQUksUUFBUSxJQUFJLENBQUM7QUFDckIsVUFBSSxDQUFDLEdBQUc7QUFDTixZQUFJLElBQVUsMkJBQXFCO0FBQUEsVUFDakMsS0FBSztBQUFBLFVBQ0wsT0FBTyxlQUFlLENBQUMsRUFBRTtBQUFBLFVBQ3pCLFdBQVc7QUFBQSxVQUNYLFdBQVc7QUFBQSxRQUNiLENBQUM7QUFDRCxnQkFBUSxJQUFJLEdBQUcsQ0FBQztBQUFBLE1BQ2xCO0FBQ0EsYUFBTztBQUFBLElBQ1Q7QUFFQSxVQUFNLGdCQUFnQixDQUFDLE1BQWM7QUFDbkMsVUFBSSxJQUFJLFlBQVksSUFBSSxDQUFDO0FBQ3pCLFVBQUksQ0FBQyxHQUFHO0FBQ04sWUFBSSxJQUFVLDJCQUFxQjtBQUFBLFVBQ2pDLEtBQUs7QUFBQSxVQUNMLE9BQU8sZUFBZSxDQUFDLEVBQUU7QUFBQSxVQUN6QixXQUFXO0FBQUEsVUFDWCxXQUFXLE1BQU0sVUFBVSxNQUFNLFlBQVksTUFBTSxVQUFVLE9BQU87QUFBQSxRQUN0RSxDQUFDO0FBQ0Qsb0JBQVksSUFBSSxHQUFHLENBQUM7QUFBQSxNQUN0QjtBQUNBLGFBQU87QUFBQSxJQUNUO0FBRUEsVUFBTSxpQkFBaUIsQ0FBQyxNQUFjO0FBQ3BDLFVBQUksSUFBSSxhQUFhLElBQUksQ0FBQztBQUMxQixVQUFJLENBQUMsR0FBRztBQUNOLFlBQUksSUFBVSwyQkFBcUI7QUFBQSxVQUNqQyxPQUFPLGVBQWUsQ0FBQyxFQUFFO0FBQUEsVUFDekIsVUFBVSxlQUFlLENBQUMsRUFBRTtBQUFBLFVBQzVCLG1CQUFtQjtBQUFBLFVBQ25CLFdBQVc7QUFBQSxRQUNiLENBQUM7QUFDRCxxQkFBYSxJQUFJLEdBQUcsQ0FBQztBQUFBLE1BQ3ZCO0FBQ0EsYUFBTztBQUFBLElBQ1Q7QUFFQSxVQUFNLFlBQVksSUFBVSwyQkFBcUI7QUFBQSxNQUMvQyxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsSUFDYixDQUFDO0FBQ0QsVUFBTSxjQUFjLElBQVUsMkJBQXFCO0FBQUEsTUFDakQsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsbUJBQW1CO0FBQUEsTUFDbkIsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sZ0JBQWdCLElBQVUsMkJBQXFCO0FBQUEsTUFDbkQsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsbUJBQW1CO0FBQUEsTUFDbkIsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sa0JBQWtCLElBQVUsMkJBQXFCO0FBQUEsTUFDckQsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsbUJBQW1CO0FBQUEsTUFDbkIsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0saUJBQWlCLElBQVUsMkJBQXFCO0FBQUEsTUFDcEQsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsbUJBQW1CO0FBQUEsTUFDbkIsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sZUFBZSxJQUFVLDJCQUFxQjtBQUFBLE1BQ2xELE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLFVBQVUsSUFBVSwyQkFBcUI7QUFBQSxNQUM3QyxPQUFPO0FBQUEsTUFDUCxXQUFXO0FBQUEsTUFDWCxXQUFXO0FBQUEsSUFDYixDQUFDO0FBQ0QsVUFBTSxRQUFRLElBQVUsMkJBQXFCO0FBQUEsTUFDM0MsS0FBSztBQUFBLE1BQ0wsT0FBTztBQUFBLE1BQ1AsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sY0FBYyxJQUFVLDJCQUFxQjtBQUFBLE1BQ2pELE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLG1CQUFtQjtBQUFBLE1BQ25CLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLGNBQWMsSUFBVSwyQkFBcUI7QUFBQSxNQUNqRCxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsSUFDYixDQUFDO0FBRUQsZUFBVyxLQUFLLFdBQVc7QUFDekIsWUFBTSxRQUFRLElBQVUsWUFBTTtBQUM5QixZQUFNLFNBQVMsSUFBSSxFQUFFLEdBQUcsRUFBRSxHQUFHLENBQUM7QUFHOUIsVUFBSSxFQUFFLFlBQVk7QUFDaEIsYUFBSyxpQkFBaUIsT0FBTyxDQUFDO0FBQzlCLGFBQUssWUFBWSxJQUFJLEtBQUs7QUFDMUIsYUFBSyxnQkFBZ0IsS0FBSyxFQUFFLE9BQU8sTUFBTSxFQUFFLENBQUM7QUFDNUM7QUFBQSxNQUNGO0FBRUEsWUFBTSxXQUFXLEVBQUUsV0FBVyxLQUFLLEVBQUUsV0FBVztBQUdoRCxZQUFNLE9BQU8sSUFBVSxXQUFLLFFBQVEsVUFBVSxFQUFFLElBQUksQ0FBQztBQUNyRCxXQUFLLE1BQU0sSUFBSSxFQUFFLE9BQU8sRUFBRSxRQUFRLEVBQUUsS0FBSztBQUN6QyxXQUFLLFNBQVMsSUFBSSxHQUFHLENBQUMsRUFBRSxTQUFTLEtBQUssQ0FBQztBQUN2QyxXQUFLLGFBQWE7QUFDbEIsV0FBSyxnQkFBZ0I7QUFDckIsWUFBTSxJQUFJLElBQUk7QUFHZCxZQUFNLFVBQVUsRUFBRSxlQUNkLFlBQ0EsRUFBRSxTQUNBLGNBQ0EsV0FDRSxnQkFDQSxlQUFlLEVBQUUsSUFBSTtBQUU3QixZQUFNLFlBQVksSUFBVSxXQUFLLFFBQVEsT0FBTztBQUNoRCxnQkFBVSxNQUFNLElBQUksRUFBRSxRQUFRLEtBQUssTUFBTSxJQUFJO0FBQzdDLGdCQUFVLFNBQVMsSUFBSSxHQUFHLE9BQU8sRUFBRSxRQUFRLE1BQU0sSUFBSTtBQUNyRCxZQUFNLElBQUksU0FBUztBQUVuQixZQUFNLFdBQVcsSUFBVSxXQUFLLFFBQVEsT0FBTztBQUMvQyxlQUFTLE1BQU0sSUFBSSxFQUFFLFFBQVEsTUFBTSxNQUFNLEdBQUc7QUFDNUMsZUFBUyxTQUFTLElBQUksR0FBRyxNQUFPLEVBQUUsUUFBUSxNQUFNLElBQUk7QUFDcEQsWUFBTSxJQUFJLFFBQVE7QUFHbEIsVUFBSTtBQUNKLFVBQUk7QUFDSixVQUFJO0FBQ0osVUFBSTtBQUNKLFVBQUk7QUFDSixVQUFJO0FBQ0osVUFBSTtBQUNKLFVBQUk7QUFFSixVQUFJLEVBQUUsU0FBUyxHQUFHO0FBQ2hCLGNBQU0sT0FBTyxJQUFVLFdBQUssUUFBUSxjQUFjLEVBQUUsSUFBSSxDQUFDO0FBQ3pELGFBQUssTUFBTSxJQUFJLEVBQUUsUUFBUSxNQUFNLEdBQUssRUFBRSxRQUFRLEdBQUc7QUFDakQsYUFBSyxTQUFTLElBQUksR0FBRyxDQUFDLEVBQUUsU0FBUyxHQUFLLENBQUM7QUFDdkMsYUFBSyxnQkFBZ0I7QUFDckIsY0FBTSxJQUFJLElBQUk7QUFBQSxNQUNoQixXQUFXLENBQUMsVUFBVTtBQUNwQixjQUFNLFVBQVUsSUFBVSxXQUFLLFFBQVEsY0FBYyxFQUFFLElBQUksQ0FBQztBQUM1RCxnQkFBUSxNQUFNLElBQUksRUFBRSxRQUFRLE1BQU0sTUFBTSxFQUFFLFFBQVEsSUFBSTtBQUN0RCxnQkFBUSxTQUFTLElBQUksR0FBRyxDQUFDLEVBQUUsU0FBUyxNQUFNLEtBQUs7QUFDL0MsZ0JBQVEsYUFBYTtBQUNyQixjQUFNLElBQUksT0FBTztBQUFBLE1BQ25CLE9BQU87QUFDTCxjQUFNLFdBQVcsSUFBVSxXQUFLLFFBQVEsRUFBRSxXQUFXLElBQUksaUJBQWlCLGVBQWU7QUFDekYsaUJBQVMsTUFBTSxJQUFJLEVBQUUsUUFBUSxNQUFNLEtBQUssRUFBRSxRQUFRLElBQUk7QUFDdEQsaUJBQVMsU0FBUyxJQUFJLEdBQUcsQ0FBQyxFQUFFLFNBQVMsTUFBTSxDQUFDO0FBQzVDLGNBQU0sSUFBSSxRQUFRO0FBRWxCLGNBQU0sWUFBWSxJQUFVLFdBQUssUUFBUSxZQUFZO0FBQ3JELGtCQUFVLE1BQU0sSUFBSSxFQUFFLFFBQVEsTUFBTSxFQUFFLFNBQVMsTUFBTSxJQUFJO0FBQ3pELGtCQUFVLFNBQVMsSUFBSSxHQUFHLENBQUMsRUFBRSxTQUFTLE1BQU0sRUFBRSxRQUFRLE1BQU0sSUFBSTtBQUNoRSxjQUFNLElBQUksU0FBUztBQUVuQixjQUFNLFNBQVMsRUFBRSxRQUFRLE1BQU07QUFFL0IsWUFBSSxFQUFFLFdBQVcsR0FBRztBQUNsQix5QkFBZSxJQUFVLDJCQUFxQjtBQUFBLFlBQzVDLE9BQU87QUFBQSxZQUNQLFVBQVU7QUFBQSxZQUNWLG1CQUFtQjtBQUFBLFlBQ25CLFdBQVc7QUFBQSxVQUNiLENBQUM7QUFDRCxzQkFBWSxJQUFVLFdBQUssVUFBVSxZQUFZO0FBQ2pELG9CQUFVLFNBQVMsSUFBSSxLQUFLO0FBQzVCLG9CQUFVLFNBQVMsSUFBSSxDQUFDLEVBQUUsUUFBUSxLQUFLLENBQUMsRUFBRSxTQUFTLE1BQU0sTUFBTTtBQUMvRCxnQkFBTSxJQUFJLFNBQVM7QUFFbkIsMEJBQWdCLElBQVUsMkJBQXFCO0FBQUEsWUFDN0MsT0FBTztBQUFBLFlBQ1AsVUFBVTtBQUFBLFlBQ1YsbUJBQW1CO0FBQUEsWUFDbkIsV0FBVztBQUFBLFVBQ2IsQ0FBQztBQUNELHVCQUFhLElBQVUsV0FBSyxVQUFVLGFBQWE7QUFDbkQscUJBQVcsU0FBUyxJQUFJLEVBQUUsUUFBUSxLQUFLLENBQUMsRUFBRSxTQUFTLE1BQU0sTUFBTTtBQUMvRCxnQkFBTSxJQUFJLFVBQVU7QUFBQSxRQUN0QjtBQUVBLFlBQUksRUFBRSxXQUFXLEdBQUc7QUFDbEIsdUJBQWEsSUFBVSwyQkFBcUI7QUFBQSxZQUMxQyxPQUFPO0FBQUEsWUFDUCxVQUFVO0FBQUEsWUFDVixtQkFBbUI7QUFBQSxZQUNuQixXQUFXO0FBQUEsVUFDYixDQUFDO0FBQ0Qsb0JBQVUsSUFBVSxXQUFLLFVBQVUsVUFBVTtBQUM3QyxrQkFBUSxTQUFTLElBQUksS0FBSyxLQUFLO0FBQy9CLGtCQUFRLE1BQU0sVUFBVSxJQUFJO0FBQzVCLGtCQUFRLFNBQVMsSUFBSSxPQUFPLENBQUMsRUFBRSxTQUFTLE1BQU0sTUFBTTtBQUNwRCxnQkFBTSxJQUFJLE9BQU87QUFFakIseUJBQWUsSUFBVSwyQkFBcUI7QUFBQSxZQUM1QyxPQUFPO0FBQUEsWUFDUCxVQUFVO0FBQUEsWUFDVixtQkFBbUI7QUFBQSxZQUNuQixXQUFXO0FBQUEsVUFDYixDQUFDO0FBQ0Qsc0JBQVksSUFBVSxXQUFLLFVBQVUsWUFBWTtBQUNqRCxvQkFBVSxTQUFTLElBQUksQ0FBQyxLQUFLLEtBQUs7QUFDbEMsb0JBQVUsTUFBTSxVQUFVLElBQUk7QUFDOUIsb0JBQVUsU0FBUyxJQUFJLE1BQU0sQ0FBQyxFQUFFLFNBQVMsTUFBTSxNQUFNO0FBQ3JELGdCQUFNLElBQUksU0FBUztBQUFBLFFBQ3JCO0FBQUEsTUFDRjtBQUdBLFVBQUksQ0FBQyxFQUFFLFVBQVUsQ0FBQyxFQUFFLGdCQUFnQixDQUFDLFVBQVU7QUFDN0MsWUFBSSxFQUFFLFNBQVMsWUFBWSxFQUFFLE9BQU8sTUFBTSxHQUFHO0FBQzNDLGdCQUFNLEtBQUssSUFBVSxXQUFLLFFBQVEsS0FBSztBQUN2QyxhQUFHLE1BQU0sSUFBSSxNQUFNLE1BQU0sSUFBSTtBQUM3QixhQUFHLFNBQVMsSUFBSSxFQUFFLFFBQVEsTUFBTSxNQUFNLENBQUMsRUFBRSxRQUFRLElBQUk7QUFDckQsZ0JBQU0sSUFBSSxFQUFFO0FBQUEsUUFDZCxXQUFXLEVBQUUsU0FBUyxVQUFVLEVBQUUsT0FBTyxNQUFNLEdBQUc7QUFDaEQsZ0JBQU0sT0FBTyxJQUFVLFdBQUssUUFBUSxFQUFFLE9BQU8sTUFBTSxJQUFJLGNBQWMsV0FBVztBQUNoRixlQUFLLE1BQU0sSUFBSSxLQUFLLE1BQU0sSUFBSTtBQUM5QixlQUFLLFNBQVMsSUFBSSxDQUFDLEVBQUUsUUFBUSxNQUFNLEtBQUssQ0FBQyxFQUFFLFFBQVEsSUFBSTtBQUN2RCxnQkFBTSxJQUFJLElBQUk7QUFBQSxRQUNoQjtBQUFBLE1BQ0Y7QUFHQSxVQUFJO0FBQ0osVUFBSTtBQUNKLFVBQUksRUFBRSxjQUFjO0FBQ2xCLGNBQU0sT0FBTyxJQUFVLFdBQUssUUFBUSxPQUFPO0FBQzNDLGFBQUssTUFBTSxJQUFJLE1BQU0sS0FBSyxJQUFJO0FBQzlCLGFBQUssU0FBUyxJQUFJLEVBQUUsUUFBUSxNQUFNLEtBQUssS0FBSztBQUM1QyxjQUFNLElBQUksSUFBSTtBQUVkLG9CQUFZLElBQVUsMkJBQXFCO0FBQUEsVUFDekMsT0FBTztBQUFBLFVBQ1AsVUFBVTtBQUFBLFVBQ1YsbUJBQW1CO0FBQUEsVUFDbkIsV0FBVztBQUFBLFFBQ2IsQ0FBQztBQUNELHNCQUFjLElBQVUsV0FBSyxJQUFVLHlCQUFtQixNQUFNLENBQUMsR0FBRyxTQUFTO0FBQzdFLG9CQUFZLFNBQVMsSUFBSSxFQUFFLFFBQVEsTUFBTSxNQUFNLEtBQUs7QUFDcEQsY0FBTSxJQUFJLFdBQVc7QUFBQSxNQUN2QjtBQUdBLFVBQUksRUFBRSxRQUFRO0FBQ1osYUFBSyxzQkFBc0IsS0FBSztBQUFBLE1BQ2xDO0FBRUEsV0FBSyxZQUFZLElBQUksS0FBSztBQUMxQixXQUFLLGdCQUFnQixLQUFLO0FBQUEsUUFDeEI7QUFBQSxRQUNBLE1BQU07QUFBQSxRQUNOO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsUUFDQTtBQUFBLFFBQ0E7QUFBQSxRQUNBO0FBQUEsTUFDRixDQUFDO0FBQUEsSUFDSDtBQUFBLEVBQ0Y7QUFBQSxFQUVRLGlCQUFpQixRQUFxQixHQUF1QjtBQUVuRSxVQUFNLGNBQWMsSUFBVSwyQkFBcUI7QUFBQSxNQUNqRCxLQUFLLEtBQUs7QUFBQSxNQUNWLE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLGdCQUFnQixJQUFVLDJCQUFxQjtBQUFBLE1BQ25ELEtBQUssS0FBSztBQUFBLE1BQ1YsT0FBTztBQUFBLE1BQ1AsV0FBVztBQUFBLE1BQ1gsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sYUFBYSxJQUFVLDJCQUFxQjtBQUFBLE1BQ2hELE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLG1CQUFtQjtBQUFBLE1BQ25CLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFHRCxVQUFNLFVBQVUsSUFBVSxXQUFLLElBQVUsa0JBQVksRUFBRSxPQUFPLEVBQUUsUUFBUSxFQUFFLEtBQUssR0FBRyxXQUFXO0FBQzdGLFlBQVEsU0FBUyxJQUFJLEdBQUcsQ0FBQyxFQUFFLFNBQVMsS0FBSyxDQUFDO0FBQzFDLFlBQVEsZ0JBQWdCO0FBQ3hCLFdBQU8sSUFBSSxPQUFPO0FBR2xCLFVBQU0sUUFBUSxJQUFVO0FBQUEsTUFDdEIsSUFBVSxrQkFBWSxFQUFFLFFBQVEsTUFBTSxNQUFNLEVBQUUsUUFBUSxJQUFJO0FBQUEsTUFDMUQ7QUFBQSxJQUNGO0FBQ0EsVUFBTSxTQUFTLElBQUksR0FBRyxDQUFDLEVBQUUsU0FBUyxNQUFNLEtBQUs7QUFDN0MsV0FBTyxJQUFJLEtBQUs7QUFHaEIsVUFBTSxXQUFXLElBQVU7QUFBQSxNQUN6QixJQUFVLGtCQUFZLEVBQUUsUUFBUSxNQUFNLE1BQU0sSUFBSTtBQUFBLE1BQ2hEO0FBQUEsSUFDRjtBQUNBLGFBQVMsU0FBUyxJQUFJLEdBQUcsT0FBTyxFQUFFLFFBQVEsTUFBTSxJQUFJO0FBQ3BELFdBQU8sSUFBSSxRQUFRO0FBR25CLFVBQU0sZUFBZSxJQUFVLDJCQUFxQjtBQUFBLE1BQ2xELE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLGlCQUFpQixJQUFVLDJCQUFxQjtBQUFBLE1BQ3BELE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFFRCxVQUFNLFVBQXNEO0FBQUEsTUFDMUQsRUFBRSxHQUFHLE1BQU0sR0FBRyxPQUFPLEdBQUcsS0FBSztBQUFBLE1BQzdCLEVBQUUsR0FBRyxNQUFNLEdBQUcsT0FBTyxHQUFHLEtBQUs7QUFBQSxNQUM3QixFQUFFLEdBQUcsS0FBSyxHQUFHLE9BQU8sR0FBRyxLQUFLO0FBQUEsTUFDNUIsRUFBRSxHQUFHLEtBQUssR0FBRyxNQUFNLEdBQUcsS0FBSztBQUFBLE1BQzNCLEVBQUUsR0FBRyxNQUFNLEdBQUcsTUFBTSxHQUFHLEtBQUs7QUFBQSxNQUM1QixFQUFFLEdBQUcsS0FBSyxHQUFHLE1BQU0sR0FBRyxLQUFLO0FBQUEsSUFDN0I7QUFDQSxlQUFXLEtBQUssU0FBUztBQUN2QixZQUFNLE1BQU0sSUFBVSxXQUFLLElBQVUsb0JBQWMsRUFBRSxHQUFHLEVBQUUsSUFBSSxNQUFNLEdBQUcsRUFBRSxHQUFHLFlBQVk7QUFDeEYsVUFBSSxTQUFTLElBQUksS0FBSyxLQUFLO0FBQzNCLFVBQUksU0FBUyxJQUFJLEVBQUUsR0FBRyxNQUFNLEVBQUUsQ0FBQztBQUMvQixhQUFPLElBQUksR0FBRztBQUVkLFlBQU0sUUFBUSxJQUFVLFdBQUssSUFBVSxxQkFBZSxFQUFFLElBQUksTUFBTSxFQUFFLEdBQUcsY0FBYztBQUNyRixZQUFNLFNBQVMsSUFBSSxDQUFDLEtBQUssS0FBSztBQUM5QixZQUFNLFNBQVMsSUFBSSxFQUFFLEdBQUcsT0FBTyxFQUFFLENBQUM7QUFDbEMsYUFBTyxJQUFJLEtBQUs7QUFBQSxJQUNsQjtBQUdBLFVBQU0sZUFBZSxJQUFVLFlBQU07QUFDckMsaUJBQWEsU0FBUyxJQUFJLEtBQUssR0FBRyxLQUFLO0FBRXZDLFVBQU0sVUFBVSxJQUFVLDJCQUFxQjtBQUFBLE1BQzdDLE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFDRCxVQUFNLE9BQU8sSUFBVSxXQUFLLElBQVUsdUJBQWlCLE1BQU0sTUFBTSxLQUFLLEVBQUUsR0FBRyxPQUFPO0FBQ3BGLFNBQUssU0FBUyxJQUFJO0FBQ2xCLGlCQUFhLElBQUksSUFBSTtBQUVyQixVQUFNLE9BQU8sSUFBVTtBQUFBLE1BQ3JCLElBQVUscUJBQWUsTUFBTSxJQUFJLElBQUksR0FBRyxLQUFLLEtBQUssR0FBRyxHQUFHLEtBQUssS0FBSyxJQUFJO0FBQUEsTUFDeEU7QUFBQSxJQUNGO0FBQ0EsU0FBSyxTQUFTLElBQUksR0FBRyxLQUFLLENBQUM7QUFDM0IsU0FBSyxTQUFTLElBQUksS0FBSyxLQUFLO0FBQzVCLGlCQUFhLElBQUksSUFBSTtBQUVyQixVQUFNLFNBQVMsSUFBVSwyQkFBcUI7QUFBQSxNQUM1QyxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsSUFDYixDQUFDO0FBQ0QsVUFBTSxNQUFNLElBQVUsV0FBSyxJQUFVLHFCQUFlLE1BQU0sSUFBSSxFQUFFLEdBQUcsTUFBTTtBQUN6RSxRQUFJLFNBQVMsSUFBSTtBQUNqQixpQkFBYSxJQUFJLEdBQUc7QUFFcEIsVUFBTSxVQUFVLElBQVUsb0JBQWMsR0FBSyxPQUFPLEdBQUcsRUFBRTtBQUN6RCxhQUFTLElBQUksR0FBRyxJQUFJLEdBQUcsS0FBSztBQUMxQixZQUFNLFVBQVUsSUFBVSx3QkFBa0I7QUFBQSxRQUMxQyxPQUFPLElBQUksTUFBTSxJQUFJLFVBQVc7QUFBQSxRQUNoQyxhQUFhO0FBQUEsUUFDYixTQUFTO0FBQUEsTUFDWCxDQUFDO0FBQ0QsWUFBTSxPQUFPLElBQVUsV0FBSyxTQUFTLE9BQU87QUFDNUMsV0FBSyxTQUFTLElBQUksR0FBRyxNQUFNLENBQUM7QUFDNUIsV0FBSyxTQUFTLFFBQVEsSUFBSTtBQUMxQixtQkFBYSxJQUFJLElBQUk7QUFDckIsV0FBSyxZQUFZLEtBQUssSUFBSTtBQUFBLElBQzVCO0FBRUEsV0FBTyxJQUFJLFlBQVk7QUFBQSxFQUN6QjtBQUFBLEVBRVEsc0JBQXNCLFFBQTJCO0FBQ3ZELFVBQU0sYUFBYSxJQUFVLFlBQU07QUFDbkMsZUFBVyxTQUFTLElBQUksR0FBRyxHQUFHLEVBQUk7QUFFbEMsVUFBTSxTQUFTLElBQVUsMkJBQXFCO0FBQUEsTUFDNUMsT0FBTztBQUFBLE1BQ1AsVUFBVTtBQUFBLE1BQ1YsbUJBQW1CO0FBQUEsTUFDbkIsV0FBVztBQUFBLE1BQ1gsV0FBVztBQUFBLElBQ2IsQ0FBQztBQUNELFVBQU0sV0FBVyxJQUFVLDJCQUFxQjtBQUFBLE1BQzlDLE9BQU87QUFBQSxNQUNQLFdBQVc7QUFBQSxNQUNYLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFFRCxVQUFNLFFBQVE7QUFBQSxNQUNaLEVBQUUsR0FBRyxLQUFLLE1BQU0sTUFBTSxNQUFNLE1BQU0sR0FBRyxLQUFLLEtBQUssT0FBTztBQUFBLE1BQ3RELEVBQUUsR0FBRyxLQUFLLE1BQU0sTUFBTSxNQUFNLE1BQU0sR0FBRyxHQUFLLEtBQUssU0FBUztBQUFBLE1BQ3hELEVBQUUsR0FBRyxLQUFLLE1BQU0sTUFBTSxNQUFNLE1BQU0sR0FBRyxLQUFLLEtBQUssT0FBTztBQUFBLE1BQ3RELEVBQUUsR0FBRyxLQUFLLE1BQU0sTUFBTSxNQUFNLEtBQUssR0FBRyxLQUFLLEtBQUssU0FBUztBQUFBLElBQ3pEO0FBQ0EsZUFBVyxLQUFLLE9BQU87QUFDckIsWUFBTSxJQUFJLElBQVUsV0FBSyxJQUFVLHVCQUFpQixFQUFFLE1BQU0sRUFBRSxNQUFNLEVBQUUsR0FBRyxDQUFDLEdBQUcsRUFBRSxHQUFHO0FBQ2xGLFFBQUUsU0FBUyxJQUFJLEVBQUU7QUFDakIsaUJBQVcsSUFBSSxDQUFDO0FBQUEsSUFDbEI7QUFFQSxVQUFNLFNBQVMsSUFBVSwyQkFBcUI7QUFBQSxNQUM1QyxPQUFPO0FBQUEsTUFDUCxVQUFVO0FBQUEsTUFDVixtQkFBbUI7QUFBQSxNQUNuQixXQUFXO0FBQUEsSUFDYixDQUFDO0FBQ0QsVUFBTSxTQUFTLElBQVUsV0FBSyxJQUFVLHFCQUFlLE1BQU0sSUFBSSxFQUFFLEdBQUcsTUFBTTtBQUM1RSxXQUFPLFNBQVMsSUFBSTtBQUNwQixlQUFXLElBQUksTUFBTTtBQUVyQixVQUFNLFVBQVUsSUFBVSxvQkFBYyxHQUFLLE1BQU0sR0FBRyxFQUFFO0FBQ3hELGFBQVMsSUFBSSxHQUFHLElBQUksR0FBRyxLQUFLO0FBQzFCLFlBQU0sVUFBVSxJQUFVLHdCQUFrQjtBQUFBLFFBQzFDLE9BQU8sSUFBSSxNQUFNLElBQUksVUFBVztBQUFBLFFBQ2hDLGFBQWE7QUFBQSxRQUNiLFNBQVM7QUFBQSxNQUNYLENBQUM7QUFDRCxZQUFNLE9BQU8sSUFBVSxXQUFLLFNBQVMsT0FBTztBQUM1QyxXQUFLLFNBQVMsSUFBSSxHQUFHLE1BQU0sQ0FBQztBQUM1QixXQUFLLFNBQVMsUUFBUSxJQUFJO0FBQzFCLGlCQUFXLElBQUksSUFBSTtBQUNuQixXQUFLLFlBQVksS0FBSyxJQUFJO0FBQUEsSUFDNUI7QUFFQSxXQUFPLElBQUksVUFBVTtBQUFBLEVBQ3ZCO0FBQUEsRUFFUSxXQUFXLE9BQXlCO0FBQzFDLFVBQU0sVUFBVSxJQUFVLG9CQUFjLE1BQU0sS0FBSyxJQUFJLEVBQUU7QUFDekQsVUFBTSxVQUFVLElBQVUseUJBQW1CLE1BQU0sQ0FBQztBQUNwRCxVQUFNLGFBQWEsSUFBVSxvQkFBYyxNQUFNLE1BQU0sR0FBRyxFQUFFO0FBQzVELFVBQU0sVUFBVSxJQUFVLDJCQUFxQjtBQUFBLE1BQzdDLE9BQU87QUFBQSxNQUNQLFVBQVU7QUFBQSxNQUNWLG1CQUFtQjtBQUFBLE1BQ25CLFdBQVc7QUFBQSxJQUNiLENBQUM7QUFFRCxlQUFXLEtBQUssT0FBTztBQUNyQixZQUFNLFFBQVEsSUFBVSxZQUFNO0FBQzlCLFlBQU0sU0FBUyxJQUFJLEVBQUUsR0FBRyxFQUFFLEdBQUcsR0FBRztBQUVoQyxZQUFNLFVBQVUsSUFBVSwyQkFBcUI7QUFBQSxRQUM3QyxPQUFPO0FBQUEsUUFDUCxVQUFVO0FBQUEsUUFDVixtQkFBbUI7QUFBQSxRQUNuQixXQUFXO0FBQUEsUUFDWCxXQUFXO0FBQUEsTUFDYixDQUFDO0FBQ0QsWUFBTSxPQUFPLElBQVUsV0FBSyxTQUFTLE9BQU87QUFDNUMsWUFBTSxJQUFJLElBQUk7QUFFZCxZQUFNLE9BQU8sSUFBVSxXQUFLLFNBQVMsT0FBTztBQUM1QyxZQUFNLElBQUksSUFBSTtBQUVkLFlBQU0sYUFBYSxJQUFVLHdCQUFrQjtBQUFBLFFBQzdDLE9BQU87QUFBQSxRQUNQLGFBQWE7QUFBQSxRQUNiLFNBQVM7QUFBQSxNQUNYLENBQUM7QUFDRCxZQUFNLFVBQVUsSUFBVSxXQUFLLFlBQVksVUFBVTtBQUNyRCxZQUFNLElBQUksT0FBTztBQUVqQixXQUFLLFlBQVksSUFBSSxLQUFLO0FBQzFCLFdBQUssWUFBWSxJQUFJLEVBQUUsSUFBSSxFQUFFLE9BQU8sTUFBTSxNQUFNLFNBQVMsU0FBUyxZQUFZLE1BQU0sRUFBRSxDQUFDO0FBQUEsSUFDekY7QUFBQSxFQUNGO0FBQUEsRUFFUSxnQkFBc0I7QUFDNUIsVUFBTSxNQUFNLElBQVUscUJBQWUsTUFBTSxHQUFHLENBQUM7QUFDL0MsYUFBUyxJQUFJLEdBQUcsSUFBSSxJQUFJLEtBQUs7QUFDM0IsWUFBTSxNQUFNLElBQVUsd0JBQWtCO0FBQUEsUUFDdEMsT0FBTztBQUFBLFFBQ1AsYUFBYTtBQUFBLFFBQ2IsU0FBUztBQUFBLE1BQ1gsQ0FBQztBQUNELFlBQU0sT0FBTyxJQUFVLFdBQUssS0FBSyxHQUFHO0FBQ3BDLFdBQUssVUFBVTtBQUNmLFdBQUssTUFBTSxJQUFJLElBQUk7QUFDbkIsV0FBSyxVQUFVLEtBQUs7QUFBQSxRQUNsQjtBQUFBLFFBQ0EsSUFBSTtBQUFBLFFBQ0osSUFBSTtBQUFBLFFBQ0osSUFBSTtBQUFBLFFBQ0osTUFBTTtBQUFBLFFBQ04sU0FBUztBQUFBLFFBQ1QsV0FBVztBQUFBLE1BQ2IsQ0FBQztBQUFBLElBQ0g7QUFBQSxFQUNGO0FBQUEsRUFFQSxXQUFXLEdBQVcsR0FBVyxVQUFrQixRQUFRLElBQUksUUFBUSxLQUFXO0FBQ2hGLGFBQVMsSUFBSSxHQUFHLElBQUksT0FBTyxLQUFLO0FBQzlCLFlBQU0sSUFBSSxLQUFLLFVBQVUsS0FBSyxXQUFXO0FBQ3pDLFdBQUssZUFBZSxLQUFLLGNBQWMsS0FBSyxLQUFLLFVBQVU7QUFFM0QsWUFBTSxRQUFTLEtBQUssS0FBSyxJQUFJLElBQUssU0FBUyxLQUFLLE9BQU8sSUFBSSxPQUFPO0FBQ2xFLFlBQU0sTUFBTSxTQUFTLE9BQU8sS0FBSyxPQUFPLElBQUk7QUFDNUMsUUFBRSxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUk7QUFDekIsUUFBRSxLQUFLLEtBQUssSUFBSSxLQUFLLElBQUksTUFBTTtBQUMvQixRQUFFLE1BQU0sS0FBSyxPQUFPLElBQUksT0FBTztBQUMvQixRQUFFLFVBQVUsT0FBTyxLQUFLLE9BQU8sSUFBSTtBQUNuQyxRQUFFLE9BQU8sRUFBRTtBQUNYLFFBQUUsWUFBWSxNQUFNLEtBQUssT0FBTyxJQUFJO0FBRXBDLFlBQU0sTUFBTSxFQUFFLEtBQUs7QUFDbkIsVUFBSSxNQUFNLE9BQU8sUUFBUTtBQUN6QixVQUFJLFVBQVU7QUFDZCxRQUFFLEtBQUssU0FBUyxJQUFJLEdBQUcsR0FBRyxHQUFHO0FBQzdCLFFBQUUsS0FBSyxNQUFNLFVBQVUsRUFBRSxTQUFTO0FBQ2xDLFFBQUUsS0FBSyxVQUFVO0FBQUEsSUFDbkI7QUFBQSxFQUNGO0FBQUEsRUFFQSx3QkFBd0IsTUFBb0I7QUFDMUMsZUFBVyxNQUFNLEtBQUssaUJBQWlCO0FBQ3JDLFVBQUksR0FBRyxLQUFLLFNBQVMsUUFBUSxHQUFHLFdBQVc7QUFDekMsV0FBRyxVQUFVLE1BQU0sT0FBTyxPQUFRO0FBQ2xDLFdBQUcsVUFBVSxTQUFTLE9BQU8sT0FBUTtBQUNyQyxXQUFHLFVBQVUsb0JBQW9CO0FBQUEsTUFDbkM7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBRUEsbUJBQXlCO0FBQ3ZCLGVBQVcsTUFBTSxLQUFLLGlCQUFpQjtBQUNyQyxVQUFJLEdBQUcsS0FBSyxnQkFBZ0IsR0FBRyxXQUFXO0FBQ3hDLFdBQUcsVUFBVSxNQUFNLE9BQU8sUUFBUTtBQUNsQyxXQUFHLFVBQVUsU0FBUyxPQUFPLFFBQVE7QUFDckMsV0FBRyxVQUFVLG9CQUFvQjtBQUFBLE1BQ25DO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFBQSxFQUVBLHNCQUFzQixPQUFlLFFBQXNCO0FBQ3pELFVBQU0sU0FBUyxLQUFLLElBQUksS0FBSyxRQUFRLEtBQUssSUFBSSxHQUFHLE1BQU0sQ0FBQztBQUN4RCxTQUFLLGFBQWE7QUFDbEIsU0FBSyxhQUFhLFNBQVM7QUFDM0IsU0FBSyxPQUFPLFNBQVM7QUFFckIsUUFBSSxLQUFLLFlBQVk7QUFDbkIsV0FBSyxPQUFPLE1BQU07QUFDbEIsV0FBSyxPQUFPLEtBQUssSUFBSSxJQUFNLEtBQUssSUFBSSxNQUFNLE9BQU8sS0FBSyxJQUFJLE1BQU0sTUFBTSxDQUFDLENBQUM7QUFDeEUsV0FBSyxhQUFhO0FBQUEsSUFDcEIsV0FBVyxTQUFTLE1BQU07QUFDeEIsV0FBSyxPQUFPLE1BQU07QUFDbEIsV0FBSyxPQUFPO0FBQ1osV0FBSyxhQUFhO0FBQUEsSUFDcEIsT0FBTztBQUNMLFdBQUssT0FBTyxNQUFNO0FBQ2xCLFdBQUssT0FBTztBQUNaLFdBQUssYUFBYTtBQUFBLElBQ3BCO0FBRUEsU0FBSyxPQUFPLHVCQUF1QjtBQUFBLEVBQ3JDO0FBQUEsRUFFUSxzQkFBc0IsV0FBNEU7QUFDeEcsUUFBSSxLQUFLLFNBQVMsWUFBWTtBQUM1QixZQUFNLFNBQVMsYUFBYSxpQkFBaUIsU0FBUztBQUN0RCxZQUFNLE9BQU8sS0FBSyxJQUFJLGlCQUFpQixTQUFTLEdBQUcsS0FBSyxNQUFNLE1BQU0sQ0FBQztBQUNyRSxhQUFPO0FBQUEsUUFDTCxNQUFNLGlCQUFpQixJQUFJO0FBQUEsUUFDM0IsTUFBTSxpQkFBaUIsT0FBTyxDQUFDO0FBQUEsUUFDL0IsT0FBTyxTQUFTO0FBQUEsTUFDbEI7QUFBQSxJQUNGO0FBRUEsVUFBTSxRQUFRO0FBQ2QsYUFBUyxJQUFJLEdBQUcsSUFBSSxNQUFNLFNBQVMsR0FBRyxLQUFLO0FBQ3pDLFVBQUksYUFBYSxNQUFNLElBQUksQ0FBQyxFQUFFLEdBQUc7QUFDL0IsY0FBTSxPQUFPLEtBQUssSUFBSSxNQUFNLE1BQU0sSUFBSSxDQUFDLEVBQUUsSUFBSSxNQUFNLENBQUMsRUFBRSxDQUFDO0FBQ3ZELGNBQU0sUUFBYyxnQkFBVSxPQUFPLFlBQVksTUFBTSxDQUFDLEVBQUUsS0FBSyxNQUFNLEdBQUcsQ0FBQztBQUN6RSxlQUFPLEVBQUUsTUFBTSxNQUFNLENBQUMsR0FBRyxNQUFNLE1BQU0sSUFBSSxDQUFDLEdBQUcsTUFBTTtBQUFBLE1BQ3JEO0FBQUEsSUFDRjtBQUNBLFdBQU87QUFBQSxNQUNMLE1BQU0sTUFBTSxNQUFNLFNBQVMsQ0FBQztBQUFBLE1BQzVCLE1BQU0sTUFBTSxNQUFNLFNBQVMsQ0FBQztBQUFBLE1BQzVCLE9BQU87QUFBQSxJQUNUO0FBQUEsRUFDRjtBQUFBLEVBRUEsS0FDRSxJQUNBLE1BQ0EsUUFDQSxXQUNBLFlBQ0EsWUFDQSxTQUNBLFdBQVcsT0FDWCxZQUFZLEdBQ047QUFFTixVQUFNLFlBQVksTUFBTSxLQUFLLElBQUksT0FBTyxDQUFHO0FBQzNDLGVBQVcsTUFBTSxLQUFLLGlCQUFpQjtBQUNyQyxTQUFHLE1BQU0sU0FBUyxJQUFJLEdBQUcsS0FBSztBQUM5QixTQUFHLE1BQU0sU0FBUyxJQUFJLEdBQUcsS0FBSztBQUU5QixVQUFJLEdBQUcsYUFBYSxHQUFHLGdCQUFnQixHQUFHLGNBQWMsR0FBRyxlQUFlO0FBQ3hFLGNBQU0sY0FBYyxHQUFHLEtBQUssS0FBSztBQUNqQyxjQUFNLGFBQWEsR0FBRyxLQUFLLEtBQUs7QUFDaEMsV0FBRyxjQUFjLG9CQUFvQixjQUFjLE1BQU07QUFDekQsV0FBRyxjQUFjLE1BQU0sT0FBTyxjQUFjLFdBQVcsT0FBUTtBQUMvRCxXQUFHLFdBQVcsTUFBTSxVQUFVLGNBQWMsT0FBTyxZQUFZLElBQUk7QUFFbkUsV0FBRyxhQUFhLG9CQUFvQixhQUFhLE1BQU07QUFDdkQsV0FBRyxhQUFhLE1BQU0sT0FBTyxhQUFhLFdBQVcsT0FBUTtBQUM3RCxXQUFHLFVBQVUsTUFBTSxVQUFVLGFBQWEsT0FBTyxZQUFZLElBQUk7QUFBQSxNQUNuRTtBQUVBLFVBQUksR0FBRyxXQUFXLEdBQUcsY0FBYyxHQUFHLGFBQWEsR0FBRyxjQUFjO0FBQ2xFLGNBQU0sV0FBVyxHQUFHLEtBQUssS0FBSztBQUM5QixjQUFNLGFBQWEsR0FBRyxLQUFLLEtBQUs7QUFDaEMsV0FBRyxXQUFXLG9CQUFvQixXQUFXLE1BQU07QUFDbkQsV0FBRyxXQUFXLE1BQU0sT0FBTyxXQUFXLFVBQVcsT0FBUTtBQUN6RCxXQUFHLFFBQVEsTUFBTSxVQUFVLFdBQVcsT0FBTyxZQUFZLE1BQU0sSUFBSTtBQUVuRSxXQUFHLGFBQWEsb0JBQW9CLGFBQWEsTUFBTTtBQUN2RCxXQUFHLGFBQWEsTUFBTSxPQUFPLGFBQWEsV0FBVyxPQUFRO0FBQzdELFdBQUcsYUFBYSxTQUFTLE9BQU8sYUFBYSxXQUFXLE9BQVE7QUFDaEUsV0FBRyxVQUFVLE1BQU0sVUFBVSxhQUFhLE9BQU8sWUFBWSxNQUFNLElBQUk7QUFBQSxNQUN6RTtBQUVBLFVBQUksR0FBRyxhQUFhO0FBQ2xCLFdBQUcsWUFBWSxTQUFTLElBQUksT0FBTztBQUNuQyxXQUFHLFlBQVksU0FBUyxJQUFJLE9BQU8sS0FBSyxJQUFJLE9BQU8sR0FBRyxJQUFJO0FBQUEsTUFDNUQ7QUFBQSxJQUNGO0FBR0EsU0FBSyxZQUFZLFNBQVMsSUFBSSxPQUFPLEdBQUcsT0FBTyxHQUFHLENBQUM7QUFDbkQsVUFBTSxLQUFLLE9BQU8sU0FBUyxPQUFPO0FBQ2xDLFVBQU0sS0FBSyxPQUFPO0FBQ2xCLFNBQUssV0FBVyxNQUFNLElBQUksSUFBSSxJQUFJLENBQUM7QUFDbkMsU0FBSyxXQUFXLFNBQVMsSUFBSSxPQUFPO0FBRXBDLFVBQU0sYUFBYSxXQUNmLElBQ0EsT0FBTyxXQUNMLEtBQUssSUFBSSxPQUFPLEVBQUUsS0FBSyxLQUFLLElBQUksT0FBTyxFQUFFLElBQUksTUFBTSxPQUFPLFNBQ3BELGdCQUFVLE1BQU0sQ0FBQyxPQUFPLEtBQUssT0FBTyxPQUFPLElBQUk7QUFDM0QsU0FBSyxXQUFXLFNBQVMsSUFBSSxXQUN6QixJQUNNLGdCQUFVLEtBQUssS0FBSyxXQUFXLFNBQVMsR0FBRyxZQUFZLEtBQUssSUFBSSxHQUFHLEtBQUssRUFBRSxDQUFDO0FBR3JGLFFBQUksVUFBVTtBQUNkLGVBQVcsS0FBSyxXQUFXO0FBQ3pCLFVBQ0UsT0FBTyxLQUFLLEVBQUUsSUFBSSxFQUFFLFFBQVEsUUFDNUIsT0FBTyxLQUFLLEVBQUUsSUFBSSxFQUFFLFFBQVEsUUFDNUIsRUFBRSxLQUFLLE9BQU8sSUFBSSxRQUNsQixFQUFFLElBQUksU0FDTjtBQUNBLGtCQUFVLEVBQUU7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUNBLFFBQUksVUFBVSxRQUFRLE9BQU8sSUFBSSxVQUFVLEtBQUs7QUFDOUMsWUFBTSxTQUFTLEtBQUssSUFBSSxHQUFHLE9BQU8sSUFBSSxPQUFPO0FBQzdDLFlBQU0sUUFBUSxLQUFLLElBQUksTUFBTSxJQUFNLFNBQVMsSUFBSTtBQUNoRCxXQUFLLGNBQWMsVUFBVTtBQUM3QixXQUFLLGNBQWMsU0FBUyxJQUFJLE9BQU8sR0FBRyxVQUFVLE1BQU0sSUFBSTtBQUM5RCxXQUFLLGNBQWMsTUFBTSxJQUFJLE9BQU8sR0FBRyxLQUFLO0FBQzVDLFdBQUssaUJBQWlCLFNBQVMsU0FBUyxRQUFRLEtBQUssSUFBSSxNQUFNLE9BQU8sU0FBUyxLQUFLO0FBQUEsSUFDdEYsT0FBTztBQUNMLFdBQUssY0FBYyxVQUFVO0FBQUEsSUFDL0I7QUFHQSxlQUFXLENBQUMsSUFBSSxFQUFFLEtBQUssS0FBSyxhQUFhO0FBQ3ZDLFlBQU0sYUFBYSxlQUFlLFFBQVEsV0FBVyxPQUFPO0FBQzVELFlBQU0sV0FBVyxlQUFlLFFBQVEsV0FBVyxPQUFPO0FBRTFELFNBQUcsS0FBSyxTQUFTLElBQUksT0FBTyxNQUFNO0FBQ2xDLFNBQUcsS0FBSyxTQUFTLElBQUksT0FBTztBQUM1QixTQUFHLEtBQUssU0FBUyxJQUFJLFFBQVEsY0FBYyxXQUFXLE1BQU07QUFFNUQsVUFBSSxjQUFjLFVBQVU7QUFDMUIsY0FBTSxRQUFRLE1BQU0sS0FBSyxJQUFJLE9BQU8sRUFBRSxJQUFJO0FBQzFDLFdBQUcsTUFBTSxNQUFNLFVBQVUsS0FBSztBQUM5QixXQUFHLFFBQVEsU0FBUyxPQUFPLE9BQVE7QUFDbkMsV0FBRyxRQUFRLG9CQUFvQjtBQUMvQixXQUFHLFdBQVcsVUFBVTtBQUN4QixXQUFHLFFBQVEsU0FBUyxJQUFJLENBQUMsT0FBTztBQUNoQyxXQUFHLFFBQVEsTUFBTSxVQUFVLElBQU0sS0FBSyxJQUFJLE9BQU8sRUFBRSxJQUFJLEdBQUc7QUFBQSxNQUM1RCxPQUFPO0FBQ0wsV0FBRyxNQUFNLE1BQU0sVUFBVSxDQUFHO0FBQzVCLFdBQUcsUUFBUSxTQUFTLE9BQU8sUUFBUTtBQUNuQyxXQUFHLFFBQVEsb0JBQW9CO0FBQy9CLFdBQUcsV0FBVyxVQUFVO0FBQUEsTUFDMUI7QUFBQSxJQUNGO0FBR0EsVUFBTSxRQUFRLE9BQU8sSUFBSSxPQUFPLFNBQVM7QUFDekMsVUFBTSxRQUFRLE9BQU8sSUFBSTtBQUV6QixRQUFJLE9BQU8sY0FBYyxZQUFZO0FBQ25DLFlBQU0sS0FBSyxXQUFXLElBQUk7QUFDMUIsWUFBTSxLQUFLLFdBQVcsSUFBSTtBQUMxQixZQUFNLE1BQU0sS0FBSyxNQUFNLElBQUksRUFBRTtBQUM3QixVQUFJLE1BQU0sTUFBTTtBQUNkLGFBQUssYUFBYSxVQUFVO0FBQzVCLGFBQUssYUFBYSxTQUFTO0FBQUEsV0FDeEIsUUFBUSxXQUFXLEtBQUs7QUFBQSxXQUN4QixRQUFRLFdBQVcsS0FBSztBQUFBLFVBQ3pCO0FBQUEsUUFDRjtBQUNBLGFBQUssYUFBYSxNQUFNLElBQUksR0FBRyxLQUFLLENBQUM7QUFDckMsYUFBSyxhQUFhLFNBQVMsSUFBSSxLQUFLLE1BQU0sSUFBSSxFQUFFLElBQUksS0FBSyxLQUFLO0FBQUEsTUFDaEU7QUFDQSxXQUFLLGFBQWEsVUFBVTtBQUFBLElBQzlCLE9BQU87QUFDTCxXQUFLLGFBQWEsVUFBVTtBQUM1QixVQUFJLENBQUMsV0FBVyxjQUFjLE9BQU8sYUFBYSxDQUFDLE9BQU8sVUFBVTtBQUNsRSxjQUFNLFVBQVUsS0FBSyxZQUFZLGFBQWEsVUFBVTtBQUN4RCxnQkFBUSxPQUFPLEdBQUcsT0FBTyxPQUFPLEdBQUc7QUFDbkMsZ0JBQVEsT0FBTyxHQUFHLFdBQVcsR0FBRyxXQUFXLEdBQUcsR0FBRztBQUNqRCxnQkFBUSxjQUFjO0FBQ3RCLGFBQUssYUFBYSxVQUFVO0FBQUEsTUFDOUIsT0FBTztBQUNMLGFBQUssYUFBYSxVQUFVO0FBQUEsTUFDOUI7QUFBQSxJQUNGO0FBR0EsZUFBVyxRQUFRLEtBQUssYUFBYTtBQUNuQyxZQUFNLEtBQUssT0FBTyxPQUFRLEtBQUssU0FBUyxTQUFvQjtBQUM1RCxZQUFNLElBQUksTUFBTSxJQUFJO0FBQ3BCLFdBQUssTUFBTSxVQUFVLENBQUM7QUFDdEIsWUFBTSxNQUFNLEtBQUs7QUFDakIsVUFBSSxXQUFXLElBQU0sS0FBSztBQUFBLElBQzVCO0FBR0EsUUFBSSxXQUFnQztBQUNwQyxlQUFXLEtBQUssV0FBVztBQUN6QixVQUFJLEVBQUUsUUFBUSxPQUFPLElBQUksTUFBTTtBQUM3QixtQkFBVztBQUNYO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFDQSxVQUFNLFdBQVcsV0FBVyxTQUFTLFFBQVEsT0FBTyxTQUFTLElBQUksT0FBTyxPQUFPO0FBRS9FLFFBQUk7QUFDSixRQUFJO0FBRUosUUFBSSxTQUFTO0FBQ1gsbUJBQWEsS0FBSyxJQUFJLE9BQU8sSUFBSSxJQUFJO0FBQ3JDLG1CQUFhLE1BQU0sS0FBSyxJQUFJLE9BQU8sSUFBSSxJQUFJO0FBQUEsSUFDN0MsT0FBTztBQUNMLFVBQUksS0FBSyxZQUFZO0FBQ25CLGNBQU0sWUFBa0IsZ0JBQVUsT0FBTyxXQUFXLE9BQU8sS0FBSyxNQUFNLE1BQU0sR0FBRztBQUMvRSxjQUFNLGdCQUFnQixtQkFBbUI7QUFDekMscUJBQW1CLGdCQUFVLE1BQU0sT0FBTyxJQUFJLFdBQVcsQ0FBQyxlQUFlLGFBQWE7QUFBQSxNQUN4RixPQUFPO0FBQ0wsY0FBTSxZQUFrQixnQkFBVSxPQUFPLFdBQVcsT0FBTyxLQUFLLE1BQU0sTUFBTSxHQUFHO0FBQy9FLGNBQU0sU0FBUyxLQUFLLGNBQWMsT0FBTyxNQUFNO0FBQy9DLHFCQUFtQixnQkFBVSxNQUFNLE9BQU8sSUFBSSxPQUFPLFdBQVcsQ0FBQyxRQUFRLE1BQU07QUFBQSxNQUNqRjtBQUVBLFVBQUksS0FBSyxTQUFTLGdCQUFnQjtBQUVoQyxjQUFNLFVBQVUsS0FBSyxJQUFJLEtBQUssWUFBWSxLQUFLLFVBQVU7QUFDekQsY0FBTSxXQUFXLEtBQUssSUFBSSxHQUFHLE9BQU8sS0FBSyxZQUFZLEVBQUk7QUFDekQscUJBQWEsS0FBSyxJQUFJLFNBQVMsVUFBVSxRQUFRO0FBQUEsTUFDbkQsT0FBTztBQUNMLHFCQUFhLEtBQUssSUFBSSxLQUFLLE9BQU8sSUFBSSxLQUFLLFVBQVU7QUFBQSxNQUN2RDtBQUFBLElBQ0Y7QUFFQSxVQUFNLFVBQVUsS0FBSyxJQUFJLEdBQUcsTUFBTSxLQUFLLGFBQWEsTUFBTSxJQUFJO0FBQzlELFVBQU0sVUFBVSxLQUFLLElBQUksR0FBRyxLQUFLLEdBQUc7QUFDcEMsU0FBSyxPQUFhLGdCQUFVLEtBQUssS0FBSyxNQUFNLFlBQVksT0FBTztBQUUvRCxRQUFJLENBQUMsV0FBVyxLQUFLLFNBQVMsZ0JBQWdCO0FBQzVDLFlBQU0sV0FBaUIsZ0JBQVUsS0FBSyxLQUFLLE1BQU0sWUFBWSxPQUFPO0FBQ3BFLFdBQUssT0FBTyxLQUFLLElBQUksS0FBSyxNQUFNLFFBQVE7QUFBQSxJQUMxQyxPQUFPO0FBQ0wsV0FBSyxPQUFhLGdCQUFVLEtBQUssS0FBSyxNQUFNLFlBQVksT0FBTztBQUFBLElBQ2pFO0FBRUEsU0FBSyxPQUFPLFNBQVMsSUFBSSxLQUFLLE1BQU0sS0FBSyxPQUFPLEtBQUssS0FBSyxJQUFJO0FBQzlELFNBQUssT0FBTyxPQUFPLEtBQUssTUFBTSxLQUFLLE9BQU8sS0FBSyxDQUFDO0FBR2hELFNBQUssUUFBUSxTQUFTLElBQUksS0FBSyxNQUFNLEtBQUssTUFBTSxDQUFDO0FBQ2pELFNBQUssU0FBUyxTQUFTLElBQUksS0FBSyxPQUFPLElBQUksS0FBSyxPQUFPLElBQUksRUFBRTtBQUM3RCxTQUFLLFNBQVMsT0FBTyxTQUFTLElBQUksS0FBSyxNQUFNLEtBQUssTUFBTSxDQUFDO0FBQ3pELFNBQUssU0FBUyxPQUFPLGtCQUFrQjtBQUd2QyxTQUFLLGlCQUFpQixTQUFTLElBQUksS0FBSyxPQUFPO0FBQy9DLFNBQUssaUJBQWlCLFNBQVMsSUFBSSxLQUFLLE9BQU87QUFDL0MsU0FBSyxXQUFXLFNBQVMsSUFBSSxLQUFLLElBQUksT0FBTyxJQUFJLElBQUk7QUFHckQsVUFBTSxZQUFrQixnQkFBVSxNQUFNLEtBQUssT0FBTyxLQUFLLElBQUksR0FBRyxLQUFLLFVBQVUsR0FBRyxHQUFHLENBQUM7QUFDdEYsVUFBTSxFQUFFLE1BQU0sTUFBTSxNQUFNLElBQUksS0FBSyxzQkFBc0IsU0FBUztBQUVsRSxTQUFLLFVBQVUsS0FBSyxLQUFLLE1BQU0sRUFBRSxLQUFLLEtBQUssUUFBUSxLQUFLO0FBQ3hELFNBQUssVUFBVSxLQUFLLEtBQUssT0FBTyxFQUFFLEtBQUssS0FBSyxTQUFTLEtBQUs7QUFDMUQsU0FBSyxVQUFVLEtBQUssS0FBSyxNQUFNLEVBQUUsS0FBSyxLQUFLLFFBQVEsS0FBSztBQUV4RCxTQUFLLE9BQU8sU0FBUyxRQUFRLE1BQU0sS0FBSyxLQUFLLFNBQVM7QUFDdEQsU0FBSyxPQUFPLFNBQVMsU0FBUyxNQUFNLEtBQUssS0FBSyxTQUFTO0FBQ3ZELFNBQUssT0FBTyxTQUFTLFFBQVEsTUFBTSxLQUFLLEtBQUssU0FBUztBQUN0RCxTQUFLLElBQUksTUFBTSxLQUFLLEtBQUssU0FBUztBQUNsQyxTQUFLLElBQUksVUFBVSxLQUFLLFNBQVMsa0JBQWtCLFlBQVksT0FBTyxRQUFTO0FBRS9FLFNBQUssVUFBVSxNQUFNLEtBQUssS0FBSyxPQUFPLEVBQUUsS0FBSyxLQUFLLFNBQVMsS0FBSztBQUNoRSxTQUFLLFVBQVUsWUFBWSxLQUFLLEtBQUssVUFBVSxFQUFFLEtBQUssS0FBSyxZQUFZLEtBQUs7QUFDNUUsU0FBSyxVQUFVLFlBQWtCLGdCQUFVLEtBQUssS0FBSyxlQUFlLEtBQUssZUFBZSxLQUFLO0FBRTdGLFNBQUssU0FBUyxNQUFNLEtBQUssS0FBSyxRQUFRLEVBQUUsS0FBSyxLQUFLLFVBQVUsS0FBSztBQUNqRSxTQUFLLFNBQVMsWUFBa0IsZ0JBQVUsS0FBSyxLQUFLLGNBQWMsS0FBSyxjQUFjLEtBQUs7QUFFMUYsUUFBSSxLQUFLLFNBQVMsWUFBWTtBQUM1QixNQUFDLEtBQUssUUFBUSxTQUFxQyxVQUNqRCxLQUFLLElBQUksR0FBRyxJQUFJLFlBQVksR0FBRyxJQUFJO0FBQ3JDLFdBQUssUUFBUSxTQUFTLElBQUksS0FBSyxPQUFPLElBQUksWUFBWTtBQUV0RCxZQUFNLFVBQ0osWUFBWSxRQUFRLFlBQVksT0FDNUIsS0FBSyxLQUFNLFlBQVksUUFBUSxNQUFPLEtBQUssRUFBRSxJQUM3QztBQUNOLE1BQUMsS0FBSyxTQUFTLFNBQXFDLFVBQVUsVUFBVTtBQUN4RSxXQUFLLFNBQVMsU0FBUyxJQUFJLEtBQUssT0FBTztBQUV2QyxZQUFNLFVBQ0osWUFBWSxRQUFRLFlBQVksT0FDNUIsS0FBSyxLQUFNLFlBQVksUUFBUSxPQUFRLEtBQUssRUFBRSxJQUM5QztBQUNOLFdBQUssUUFBUSxVQUFVLFdBQVcsT0FBTyxLQUFLLElBQUksT0FBTyxDQUFHLElBQUk7QUFFaEUsV0FBSyxXQUFXLFVBQVU7QUFBQSxJQUM1QixPQUFPO0FBR0wsWUFBTSxXQUFpQixnQkFBVSxNQUFNLElBQUksS0FBSyxPQUFPLElBQUksR0FBRyxDQUFDO0FBQy9ELE1BQUMsS0FBSyxRQUFRLFNBQXFDLFVBQVUsV0FBVztBQUN4RSxXQUFLLFFBQVEsU0FBUyxJQUFJLEtBQUssT0FBTyxLQUFLLElBQUksWUFBWTtBQUczRCxZQUFNLGNBQ0osS0FBSyxPQUFPLE1BQU0sS0FBSyxPQUFPLEtBQUssS0FBSyxLQUFNLEtBQUssT0FBTyxNQUFNLEtBQU0sS0FBSyxFQUFFLElBQUk7QUFDbkYsTUFBQyxLQUFLLFNBQVMsU0FBcUMsVUFBVSxjQUFjO0FBQzVFLFdBQUssU0FBUyxTQUFTLElBQUksS0FBSyxPQUFPO0FBR3ZDLFlBQU0sY0FDSixLQUFLLE9BQU8sTUFBTSxLQUFLLE9BQU8sS0FBSyxLQUFLLEtBQU0sS0FBSyxPQUFPLE1BQU0sS0FBTSxLQUFLLEVBQUUsSUFBSSxPQUFPO0FBQzFGLFlBQU0sZUFBcUIsZ0JBQVUsT0FBTyxLQUFLLE9BQU8sT0FBTyxJQUFJLEdBQUcsQ0FBQyxJQUFJO0FBQzNFLFlBQU0sVUFBVSxPQUFPLEtBQUssSUFBSSxPQUFPLENBQUcsSUFBSTtBQUM5QyxXQUFLLFFBQVEsVUFBVSxLQUFLLElBQUksYUFBYSxZQUFZLElBQUk7QUFHN0QsWUFBTSxXQUFpQixnQkFBVSxPQUFPLEtBQUssT0FBTyxPQUFPLElBQUksR0FBRyxDQUFDO0FBQ25FLFdBQUssV0FBVyxVQUFVLFdBQVc7QUFDckMsVUFBSSxLQUFLLFdBQVcsU0FBUztBQUMzQixhQUFLLFNBQVMsVUFBVTtBQUN4QixhQUFLLGFBQWEsVUFBVSxXQUFXO0FBQ3ZDLGFBQUssV0FBVyxTQUFTLElBQUksS0FBSyxPQUFPLE1BQU0sS0FBSyxPQUFPLE1BQU0sR0FBRztBQUNwRSxhQUFLLFVBQVUsU0FBUyxJQUFJLE9BQU87QUFBQSxNQUNyQztBQUFBLElBQ0Y7QUFHQSxlQUFXLEtBQUssS0FBSyxXQUFXO0FBQzlCLFVBQUksRUFBRSxRQUFRLEVBQUc7QUFDakIsUUFBRSxRQUFRO0FBQ1YsVUFBSSxFQUFFLFFBQVEsR0FBRztBQUNmLFVBQUUsS0FBSyxVQUFVO0FBQ2pCO0FBQUEsTUFDRjtBQUNBLFFBQUUsTUFBTSxLQUFLO0FBQ2IsUUFBRSxLQUFLLFNBQVMsS0FBSyxFQUFFLEtBQUs7QUFDNUIsUUFBRSxLQUFLLFNBQVMsS0FBSyxFQUFFLEtBQUs7QUFDNUIsUUFBRSxLQUFLLFNBQVMsS0FBSyxFQUFFLEtBQUs7QUFDNUIsWUFBTSxRQUFRLEVBQUUsT0FBTyxFQUFFO0FBQ3pCLFFBQUUsS0FBSyxNQUFNLFVBQVUsRUFBRSxZQUFZLEtBQUs7QUFDMUMsTUFBQyxFQUFFLEtBQUssU0FBcUMsVUFBVTtBQUFBLElBQ3pEO0FBQUEsRUFDRjtBQUNGOzs7QUNqcERBLElBQU0sV0FBVyxJQUFJO0FBQ3JCLElBQU0sVUFBVTtBQUNoQixJQUFNLGFBQWE7QUFDbkIsSUFBTSxhQUFhO0FBQ25CLElBQU0sWUFBWTtBQUNsQixJQUFNLGVBQWU7QUFDckIsSUFBTSxpQkFBaUI7QUFDdkIsSUFBTSxnQkFBZ0I7QUFDdEIsSUFBTSxjQUFjO0FBQ3BCLElBQU0sbUJBQW1CO0FBRXpCLElBQU0sYUFBYTtBQUNuQixJQUFNLGdCQUFnQjtBQUN0QixJQUFNLGtCQUFrQjtBQUN4QixJQUFNLHdCQUF3QjtBQUU5QixJQUFNLHFCQUFxQjtBQUMzQixJQUFNLHNCQUFzQjtBQUM1QixJQUFNLGVBQWU7QUFFckIsSUFBTSxnQkFBZ0I7QUFDdEIsSUFBTSxvQkFBb0I7QUFFMUIsSUFBTSwrQkFBbUQ7QUFBQSxFQUN2RCxXQUFXO0FBQUEsRUFDWCxlQUFlO0FBQ2pCO0FBRU8sSUFBTSxrQkFBTixNQUFzQjtBQUFBLEVBQ2xCO0FBQUEsRUFDQTtBQUFBLEVBQ0E7QUFBQSxFQUVELE9BQWlCO0FBQUEsRUFDakIsbUJBQTZCO0FBQUEsRUFDN0IsVUFBc0I7QUFBQSxFQUV0QjtBQUFBLEVBQ0E7QUFBQSxFQUVBLFNBQXFCO0FBQUEsRUFDckIsU0FBUztBQUFBLEVBQ1QsVUFBVTtBQUFBLEVBQ1YsZUFBZTtBQUFBLEVBQ2YsYUFBYTtBQUFBLEVBQ2IscUJBQXFCO0FBQUEsRUFDckIsb0JBQW9CO0FBQUEsRUFDcEIsMEJBQTBDO0FBQUEsRUFDMUMsV0FBMEI7QUFBQSxFQUMxQixVQUE4QixFQUFFLEdBQUcsNkJBQTZCO0FBQUEsRUFDaEUsY0FBc0I7QUFBQSxFQUN0QixhQUFhO0FBQUEsRUFDYixzQkFBc0Isb0JBQUksSUFBWTtBQUFBLEVBRXRDO0FBQUEsRUFDQSxhQUE4QjtBQUFBLEVBQzlCLGFBQThCO0FBQUEsRUFDOUIsYUFBYTtBQUFBLEVBQ2IsYUFBYTtBQUFBO0FBQUEsRUFHYixRQUFRLFNBQVMsZUFBZSxLQUFLO0FBQUEsRUFDckMsWUFBWSxTQUFTLGVBQWUsVUFBVTtBQUFBLEVBQzlDLGlCQUFpQixTQUFTLGVBQWUsZ0JBQWdCO0FBQUEsRUFDekQsWUFBWSxTQUFTLGVBQWUsVUFBVTtBQUFBLEVBQzlDLGdCQUFnQixTQUFTLGVBQWUsZUFBZTtBQUFBLEVBQ3ZELFlBQVksU0FBUyxlQUFlLFVBQVU7QUFBQSxFQUM5QyxlQUFlLFNBQVMsZUFBZSxpQkFBaUI7QUFBQSxFQUN4RCxlQUFlLFNBQVMsZUFBZSxpQkFBaUI7QUFBQSxFQUN4RCxVQUFVLFNBQVMsZUFBZSxjQUFjO0FBQUEsRUFDaEQscUJBQXFCLFNBQVMsZUFBZSxtQkFBbUI7QUFBQSxFQUNoRSxrQkFBa0IsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLEVBQzFELFdBQVcsU0FBUyxlQUFlLGtCQUFrQjtBQUFBLEVBQ3JELGVBQWUsU0FBUyxlQUFlLGNBQWM7QUFBQSxFQUNyRCxrQkFBa0IsU0FBUyxlQUFlLGdCQUFnQjtBQUFBLEVBQzFELFlBQVksU0FBUyxlQUFlLFVBQVU7QUFBQSxFQUM5QyxZQUFZLFNBQVMsZUFBZSxVQUFVO0FBQUEsRUFFOUMsZ0JBQWdCLFNBQVMsZUFBZSxjQUFjO0FBQUEsRUFDdEQsZ0JBQWdCLFNBQVMsZUFBZSxlQUFlO0FBQUEsRUFDdkQsaUJBQWlCLFNBQVMsZUFBZSxnQkFBZ0I7QUFBQSxFQUN6RCxhQUFhLFNBQVMsZUFBZSxXQUFXO0FBQUEsRUFDaEQsZ0JBQWdCLFNBQVMsZUFBZSxlQUFlO0FBQUEsRUFFdkQsZUFBZSxTQUFTLGVBQWUsYUFBYTtBQUFBLEVBQ3BELGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFBQSxFQUNoRCxpQkFBaUIsU0FBUyxlQUFlLGVBQWU7QUFBQSxFQUN4RCxrQkFBa0IsU0FBUyxlQUFlLGlCQUFpQjtBQUFBLEVBQzNELFlBQVksU0FBUyxlQUFlLFVBQVU7QUFBQSxFQUM5QyxlQUFlLFNBQVMsZUFBZSxjQUFjO0FBQUEsRUFDckQsYUFBYSxTQUFTLGVBQWUsV0FBVztBQUFBLEVBQ2hELGFBQWEsU0FBUyxlQUFlLFlBQVk7QUFBQSxFQUNqRCxrQkFBa0IsU0FBUyxlQUFlLGlCQUFpQjtBQUFBLEVBQzNELGVBQWUsU0FBUyxlQUFlLGNBQWM7QUFBQSxFQUNyRCxhQUFhLFNBQVMsZUFBZSxXQUFXO0FBQUEsRUFDaEQsYUFBYSxTQUFTLGVBQWUsWUFBWTtBQUFBLEVBQ2pELGFBQWEsU0FBUyxlQUFlLFdBQVc7QUFBQSxFQUNoRCxhQUFhLFNBQVMsZUFBZSxXQUFXO0FBQUEsRUFFL0M7QUFBQSxFQUVULGNBQWM7QUFDWixVQUFNLFNBQVMsWUFBWSxVQUFVO0FBQ3JDLFNBQUssWUFBWSxPQUFPO0FBQ3hCLFNBQUssUUFBUSxPQUFPO0FBRXBCLFNBQUssUUFBUSxJQUFJLFVBQVU7QUFDM0IsU0FBSyxRQUFRLElBQUksV0FBVyxLQUFLLFdBQVcsS0FBSyxPQUFPLFVBQVU7QUFDbEUsU0FBSyxRQUFRLElBQUksYUFBYSxNQUFNO0FBQ2xDLFdBQUssTUFBTSxrQkFBa0I7QUFBQSxJQUMvQixDQUFDO0FBRUQsU0FBSyxTQUFTLEtBQUsseUJBQXlCO0FBQzVDLFNBQUssT0FBTztBQUNaLFNBQUssS0FBSyxlQUFlO0FBQ3pCLFNBQUssS0FBSyxNQUFNLFFBQVE7QUFFeEIsU0FBSyxTQUFTO0FBQUEsTUFDWixPQUFPLEtBQUssaUJBQWlCO0FBQUEsTUFDN0IsS0FBSyxDQUFDLFlBQW9CLEtBQUssZUFBZSxPQUFPO0FBQUEsTUFDckQsT0FBTyxNQUFNO0FBQ1gsYUFBSyxTQUFTO0FBQUEsTUFDaEI7QUFBQSxNQUNBLFFBQVEsTUFBTTtBQUNaLGFBQUssU0FBUztBQUFBLE1BQ2hCO0FBQUEsTUFDQSxXQUFXLENBQUMsU0FBb0IsS0FBSyxVQUFVLElBQUk7QUFBQSxNQUNuRCxhQUFhLE1BQU0sS0FBSyxVQUFVLEtBQUssSUFBSTtBQUFBLE1BQzNDLGVBQWUsTUFBTSxLQUFLLGNBQWM7QUFBQSxNQUN4QyxnQkFBZ0IsQ0FBQyxTQUFpQixLQUFLLGVBQWUsSUFBSTtBQUFBLE1BQzFELG1CQUFtQixDQUFDLFNBQVMsS0FBSyxNQUFNLGtCQUFrQixJQUFJO0FBQUEsTUFDOUQsZUFBZSxPQUFPO0FBQUEsUUFDcEIsTUFBTSxLQUFLO0FBQUEsUUFDWCxZQUFZLHFCQUFxQixLQUFLLElBQUk7QUFBQSxRQUMxQyxnQkFBZ0I7QUFBQSxRQUNoQixXQUFXLEtBQUs7QUFBQSxRQUNoQixPQUFPLEtBQUs7QUFBQSxNQUNkO0FBQUEsSUFDRjtBQUNBLFdBQU8sT0FBTyxLQUFLO0FBQ25CLFNBQUssT0FBTztBQUFBLEVBQ2Q7QUFBQSxFQUVRLDJCQUF3QztBQUM5QyxVQUFNLFlBQVksS0FBSyxVQUFVLENBQUM7QUFDbEMsV0FBTztBQUFBLE1BQ0wsR0FBRyxVQUFVO0FBQUEsTUFDYixHQUFHLFVBQVU7QUFBQSxNQUNiLElBQUk7QUFBQSxNQUNKLElBQUk7QUFBQSxNQUNKLFFBQVE7QUFBQSxNQUNSLFVBQVU7QUFBQSxNQUNWLGNBQWM7QUFBQSxNQUNkLFNBQVM7QUFBQSxNQUNULGdCQUFnQjtBQUFBLE1BQ2hCLFdBQVc7QUFBQSxNQUNYLFlBQVk7QUFBQSxNQUNaLFlBQVk7QUFBQSxNQUNaLFdBQVc7QUFBQSxNQUNYLGFBQWE7QUFBQSxNQUNiLGlCQUFpQjtBQUFBLE1BQ2pCLFNBQVM7QUFBQSxNQUNULFNBQVM7QUFBQSxJQUNYO0FBQUEsRUFDRjtBQUFBLEVBRUEsTUFBYyxpQkFBZ0M7QUFDNUMsVUFBTSxDQUFDLFNBQVMsUUFBUSxJQUFJLE1BQU0sUUFBUSxJQUFJO0FBQUEsTUFDNUMsVUFBeUIsZUFBZSxJQUFJO0FBQUEsTUFDNUMsVUFBOEMsbUJBQW1CLElBQUk7QUFBQSxJQUN2RSxDQUFDO0FBRUQsUUFBSSxPQUFPLFlBQVksWUFBWSxPQUFPLFNBQVMsT0FBTyxLQUFLLFVBQVUsR0FBRztBQUMxRSxXQUFLLFdBQVc7QUFBQSxJQUNsQjtBQUVBLFFBQUksWUFBWSxPQUFPLGFBQWEsVUFBVTtBQUM1QyxZQUFNLEtBQ0osT0FBTyxTQUFTLGNBQWMsWUFBWSxPQUFPLFNBQVMsU0FBUyxTQUFTLElBQ3hFLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxxQkFBcUIsS0FBSyxNQUFNLFNBQVMsU0FBUyxDQUFDLENBQUMsSUFDekU7QUFDTixZQUFNLEtBQ0osT0FBTyxTQUFTLGtCQUFrQixZQUNsQyxPQUFPLFNBQVMsU0FBUyxhQUFhLEtBQ3RDLFNBQVMsZ0JBQWdCLElBQ3JCLFNBQVMsZ0JBQ1Q7QUFDTixXQUFLLFVBQVUsRUFBRSxXQUFXLElBQUksZUFBZSxHQUFHO0FBQUEsSUFDcEQ7QUFFQSxTQUFLLHNCQUFzQjtBQUMzQixTQUFLLGdCQUFnQjtBQUFBLEVBQ3ZCO0FBQUEsRUFFUSx3QkFBOEI7QUFDcEMsUUFBSSxLQUFLLGVBQWU7QUFDdEIsVUFBSSxLQUFLLGFBQWEsTUFBTTtBQUMxQixhQUFLLGNBQWMsY0FBYyx1QkFBUSxLQUFLLFNBQVMsUUFBUSxDQUFDLENBQUM7QUFDakUsYUFBSyxjQUFjLFVBQVUsT0FBTyxPQUFPO0FBQUEsTUFDN0MsT0FBTztBQUNMLGFBQUssY0FBYyxjQUFjO0FBQ2pDLGFBQUssY0FBYyxVQUFVLElBQUksT0FBTztBQUFBLE1BQzFDO0FBQUEsSUFDRjtBQUVBLFFBQUksS0FBSyxnQkFBZ0I7QUFDdkIsVUFBSSxLQUFLLFFBQVEsa0JBQWtCLE1BQU07QUFDdkMsYUFBSyxlQUFlLGNBQWMsaUJBQU8sS0FBSyxRQUFRLGNBQWMsUUFBUSxDQUFDLENBQUM7QUFDOUUsYUFBSyxlQUFlLFVBQVUsT0FBTyxPQUFPO0FBQUEsTUFDOUMsV0FBVyxLQUFLLFFBQVEsWUFBWSxHQUFHO0FBQ3JDLGFBQUssZUFBZSxjQUFjLDZCQUFTLEtBQUssUUFBUSxTQUFTO0FBQ2pFLGFBQUssZUFBZSxVQUFVLE9BQU8sT0FBTztBQUFBLE1BQzlDLE9BQU87QUFDTCxhQUFLLGVBQWUsY0FBYztBQUNsQyxhQUFLLGVBQWUsVUFBVSxJQUFJLE9BQU87QUFBQSxNQUMzQztBQUFBLElBQ0Y7QUFBQSxFQUNGO0FBQUEsRUFFUSx3QkFBd0IsVUFBeUI7QUFDdkQsUUFBSSxLQUFLLHNCQUFzQixtQkFBbUI7QUFDaEQsV0FBSyxXQUFXLFdBQVc7QUFBQSxJQUM3QjtBQUNBLFFBQUksS0FBSyx5QkFBeUIsbUJBQW1CO0FBQ25ELFdBQUssY0FBYyxXQUFXO0FBQUEsSUFDaEM7QUFBQSxFQUNGO0FBQUEsRUFFUSxTQUFlO0FBQ3JCLFVBQU0sYUFBYSxDQUFDLE1BQWdCLFFBQTRCO0FBQzlELFVBQUksS0FBSyxhQUFhLFdBQVcsTUFBTSxVQUFXO0FBQ2xELFVBQUksS0FBSyxXQUFXLFFBQVM7QUFDN0IsV0FBSyx3QkFBd0IsSUFBSTtBQUNqQyxVQUFJLGVBQWUsa0JBQW1CLEtBQUksS0FBSztBQUMvQyxXQUFLLE1BQU0sa0JBQWtCO0FBQzdCLFdBQUssTUFBTSxVQUFVO0FBQ3JCLFdBQUssVUFBVSxJQUFJO0FBQUEsSUFDckI7QUFFQSxTQUFLLFlBQVksaUJBQWlCLFNBQVMsTUFBTSxXQUFXLFlBQVksS0FBSyxVQUFVLENBQUM7QUFDeEYsU0FBSyxlQUFlO0FBQUEsTUFBaUI7QUFBQSxNQUFTLE1BQzVDLFdBQVcsZ0JBQWdCLEtBQUssYUFBYTtBQUFBLElBQy9DO0FBRUEsU0FBSyxZQUFZLGlCQUFpQixTQUFTLE1BQU07QUFDL0MsVUFBSSxLQUFLLFdBQVcsV0FBWTtBQUNoQyxVQUFJLEtBQUssc0JBQXNCLG1CQUFtQjtBQUNoRCxhQUFLLFdBQVcsV0FBVztBQUMzQixhQUFLLFdBQVcsS0FBSztBQUFBLE1BQ3ZCO0FBQ0EsV0FBSyxNQUFNLGtCQUFrQjtBQUM3QixXQUFLLE1BQU0sVUFBVTtBQUNyQixXQUFLLFVBQVUsS0FBSyxJQUFJO0FBQUEsSUFDMUIsQ0FBQztBQUVELFNBQUssWUFBWSxpQkFBaUIsU0FBUyxNQUFNO0FBQy9DLFVBQUksS0FBSyxXQUFXLFdBQVk7QUFDaEMsVUFBSSxLQUFLLHNCQUFzQixtQkFBbUI7QUFDaEQsYUFBSyxXQUFXLEtBQUs7QUFBQSxNQUN2QjtBQUNBLFdBQUssTUFBTSxrQkFBa0I7QUFDN0IsV0FBSyxNQUFNLFVBQVU7QUFDckIsV0FBSyxjQUFjO0FBQUEsSUFDckIsQ0FBQztBQUVELFNBQUssV0FBVyxpQkFBaUIsU0FBUyxNQUFNO0FBQzlDLFdBQUssTUFBTSxrQkFBa0I7QUFDN0IsWUFBTSxRQUFRLEtBQUssTUFBTSxXQUFXO0FBQ3BDLFVBQUksS0FBSyxXQUFXO0FBQ2xCLGFBQUssVUFBVSxjQUFjLFFBQVEsY0FBTztBQUFBLE1BQzlDO0FBQUEsSUFDRixDQUFDO0FBRUQsUUFBSSxLQUFLLFdBQVc7QUFDbEIsV0FBSyxVQUFVLGNBQWMsS0FBSyxNQUFNLFFBQVEsSUFBSSxjQUFPO0FBQUEsSUFDN0Q7QUFBQSxFQUNGO0FBQUEsRUFFQSxZQUFrQjtBQUNoQixTQUFLLFlBQVksYUFBYSxhQUFhLE9BQU87QUFDbEQsU0FBSyxlQUFlLGFBQWEsYUFBYSxPQUFPO0FBQUEsRUFDdkQ7QUFBQSxFQUVRLG9CQUFvQztBQUMxQyxRQUFJLEtBQUssV0FBVyxVQUFXLFFBQU87QUFDdEMsUUFBSSxLQUFLLHFCQUFxQixJQUFNLGFBQWMsUUFBTztBQUN6RCxRQUFJLEtBQUsscUJBQXFCLElBQU0sYUFBYyxRQUFPO0FBQ3pELFFBQUksS0FBSyxxQkFBcUIsYUFBYyxRQUFPO0FBQ25ELFFBQUksS0FBSyxvQkFBb0IsYUFBYyxRQUFPO0FBQ2xELFdBQU87QUFBQSxFQUNUO0FBQUEsRUFFUSxrQkFBd0I7QUFDOUIsVUFBTSxRQUFRLEtBQUssa0JBQWtCO0FBQ3JDLFFBQUksVUFBVSxLQUFLLHdCQUF5QjtBQUM1QyxTQUFLLDBCQUEwQjtBQUUvQixRQUFJLENBQUMsS0FBSyxzQkFBc0IsQ0FBQyxLQUFLLGdCQUFpQjtBQUV2RCxRQUFJLFVBQVUsTUFBTTtBQUNsQixXQUFLLG1CQUFtQixVQUFVLE9BQU8sUUFBUTtBQUNqRCxXQUFLLGdCQUFnQixVQUFVLE9BQU8sT0FBTyxPQUFPO0FBQ3BEO0FBQUEsSUFDRjtBQUVBLFVBQU0sT0FBTyxVQUFVO0FBQ3ZCLFNBQUssZ0JBQWdCLGNBQWMsT0FBTyxRQUFRO0FBQ2xELFNBQUssZ0JBQWdCLFVBQVUsT0FBTyxTQUFTLElBQUk7QUFDbkQsU0FBSyxnQkFBZ0IsVUFBVSxPQUFPLEtBQUs7QUFDM0MsU0FBSyxLQUFLLGdCQUFnQjtBQUMxQixTQUFLLGdCQUFnQixVQUFVLElBQUksS0FBSztBQUN4QyxTQUFLLG1CQUFtQixVQUFVLElBQUksUUFBUTtBQUU5QyxTQUFLLE1BQU0sa0JBQWtCLElBQUk7QUFBQSxFQUNuQztBQUFBLEVBRVEsd0JBQThCO0FBQ3BDLFNBQUssZUFBZTtBQUNwQixTQUFLLGdCQUFnQixDQUFDO0FBQ3RCLGVBQVcsS0FBSyxLQUFLLFdBQVc7QUFDOUIsUUFBRSxRQUFRLEVBQUU7QUFDWixRQUFFLFFBQVEsRUFBRTtBQUNaLFFBQUUsU0FBUztBQUNYLFFBQUUsU0FBUztBQUNYLFFBQUUsS0FBSztBQUNQLFFBQUUsS0FBSztBQUFBLElBQ1Q7QUFBQSxFQUNGO0FBQUEsRUFFUSxtQkFBbUIsTUFBc0I7QUFDL0MsUUFBSSxLQUFLLHFCQUFxQixLQUFNO0FBQ3BDLFVBQU0sU0FBUyxZQUFZLElBQUk7QUFDL0IsU0FBSyxZQUFZLE9BQU87QUFDeEIsU0FBSyxRQUFRLE9BQU87QUFDcEIsU0FBSyxtQkFBbUI7QUFDeEIsU0FBSyxNQUFNLFdBQVcsS0FBSyxXQUFXLEtBQUssT0FBTyxJQUFJO0FBQUEsRUFDeEQ7QUFBQSxFQUVBLFVBQVUsTUFBdUI7QUFDL0IsUUFBSSxNQUFNO0FBQ1IsV0FBSyxPQUFPO0FBQUEsSUFDZDtBQUNBLFNBQUssbUJBQW1CLEtBQUssSUFBSTtBQUVqQyxTQUFLLFNBQVM7QUFDZCxTQUFLLFVBQVU7QUFDZixTQUFLLFNBQVM7QUFDZCxTQUFLLGFBQWE7QUFDbEIsU0FBSyxxQkFBcUI7QUFDMUIsU0FBSyxvQkFBb0I7QUFDekIsU0FBSywwQkFBMEI7QUFDL0IsU0FBSyxjQUFjO0FBQ25CLFNBQUssb0JBQW9CLE1BQU07QUFDL0IsU0FBSyxzQkFBc0I7QUFDM0IsU0FBSyxTQUFTLEtBQUsseUJBQXlCO0FBQzVDLFNBQUssYUFBYTtBQUNsQixTQUFLLGFBQWE7QUFDbEIsU0FBSyxNQUFNLFNBQVM7QUFDcEIsU0FBSyxNQUFNLGdCQUFnQixLQUFLO0FBQ2hDLFNBQUssTUFBTSxpQkFBaUI7QUFDNUIsU0FBSyxNQUFNLFlBQVksS0FBSyxVQUFVLENBQUMsR0FBRyxLQUFLLENBQUM7QUFFaEQsU0FBSyxlQUFlLFVBQVUsSUFBSSxRQUFRO0FBQzFDLFNBQUssY0FBYyxVQUFVLElBQUksUUFBUTtBQUN6QyxTQUFLLE9BQU8sVUFBVSxJQUFJLFNBQVM7QUFDbkMsU0FBSyxVQUFVLFVBQVUsSUFBSSxTQUFTO0FBQ3RDLFNBQUssaUJBQWlCLFVBQVUsSUFBSSxRQUFRO0FBRTVDLFFBQUksS0FBSyxTQUFTLGdCQUFnQjtBQUNoQyxXQUFLLFVBQVUsNEhBQTZCLEdBQUc7QUFBQSxJQUNqRCxPQUFPO0FBQ0wsV0FBSyxVQUFVLDJHQUEyQixHQUFHO0FBQUEsSUFDL0M7QUFFQSxTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLE9BQU87QUFBQSxFQUNkO0FBQUEsRUFFQSxnQkFBc0I7QUFDcEIsU0FBSyxTQUFTO0FBQ2QsU0FBSyxVQUFVO0FBQ2YsU0FBSyxTQUFTO0FBQ2QsU0FBSyxxQkFBcUI7QUFDMUIsU0FBSyxvQkFBb0I7QUFDekIsU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxNQUFNLFNBQVM7QUFDcEIsU0FBSyxNQUFNLGdCQUFnQixLQUFLO0FBQ2hDLFNBQUssYUFBYTtBQUNsQixTQUFLLGFBQWE7QUFDbEIsU0FBSyxzQkFBc0I7QUFDM0IsU0FBSyxTQUFTLEtBQUsseUJBQXlCO0FBQzVDLFNBQUssTUFBTSxZQUFZLENBQUM7QUFFeEIsU0FBSyxjQUFjLFVBQVUsSUFBSSxRQUFRO0FBQ3pDLFNBQUssT0FBTyxVQUFVLE9BQU8sU0FBUztBQUN0QyxTQUFLLFVBQVUsVUFBVSxPQUFPLFNBQVM7QUFDekMsU0FBSyxpQkFBaUIsVUFBVSxPQUFPLFFBQVE7QUFDL0MsU0FBSyxTQUFTLFVBQVUsT0FBTyxNQUFNO0FBQ3JDLFNBQUssYUFBYTtBQUVsQixTQUFLLHNCQUFzQjtBQUMzQixTQUFLLHdCQUF3QixLQUFLO0FBQ2xDLFNBQUssZUFBZSxVQUFVLE9BQU8sUUFBUTtBQUU3QyxTQUFLLGdCQUFnQjtBQUNyQixTQUFLLE9BQU87QUFBQSxFQUNkO0FBQUEsRUFFUSxtQkFBMkI7QUFDakMsVUFBTSxPQUFPLEtBQUssVUFBVSxLQUFLLE9BQU8sT0FBTyxLQUFLLEtBQUssVUFBVSxDQUFDO0FBQ3BFLFdBQU8sT0FBTyxLQUFLLFFBQVE7QUFBQSxFQUM3QjtBQUFBLEVBRVEseUJBQStCO0FBQ3JDLFNBQUssVUFBVSxtQkFBbUIsRUFBRSxHQUFHLEtBQUssUUFBUSxDQUFDO0FBQ3JELFNBQUssc0JBQXNCO0FBQUEsRUFDN0I7QUFBQSxFQUVRLDBCQUFnQztBQUN0QyxTQUFLLHFCQUFxQjtBQUMxQixTQUFLLG9CQUFvQjtBQUN6QixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLE9BQU8sS0FBSztBQUNqQixTQUFLLE9BQU8sS0FBSztBQUNqQixTQUFLLE9BQU8sYUFBYTtBQUN6QixTQUFLLGFBQWE7QUFDbEIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssTUFBTSxTQUFTO0FBQ3BCLFNBQUssTUFBTSxnQkFBZ0IsS0FBSztBQUVoQyxRQUFJLEtBQUssc0JBQXNCLG1CQUFtQjtBQUNoRCxXQUFLLFdBQVcsV0FBVztBQUFBLElBQzdCO0FBRUEsU0FBSyxpQkFBaUIsVUFBVSxPQUFPLFFBQVE7QUFDL0MsU0FBSyxVQUFVLFVBQVUsT0FBTyxTQUFTO0FBQ3pDLFNBQUssU0FBUyxVQUFVLE9BQU8sTUFBTTtBQUNyQyxTQUFLLGFBQWE7QUFDbEIsU0FBSyxjQUFjLFVBQVUsT0FBTyxRQUFRO0FBQUEsRUFDOUM7QUFBQSxFQUVRLGNBQW9CO0FBQzFCLFNBQUssU0FBUztBQUNkLFNBQUssVUFBVTtBQUNmLFNBQUssd0JBQXdCO0FBRTdCLFNBQUssTUFBTSxTQUFTO0FBQ3BCLFNBQUssTUFBTSxXQUFXLEtBQUssT0FBTyxHQUFHLEtBQUssT0FBTyxJQUFJLEtBQUssU0FBVSxJQUFJLEdBQUc7QUFFM0UsVUFBTSxZQUFZLEtBQUssSUFBSSxNQUFNLEtBQUssVUFBVTtBQUVoRCxTQUFLLFlBQVksVUFBVSxPQUFPLGFBQWE7QUFDL0MsUUFBSSxLQUFLLFdBQVc7QUFDbEIsV0FBSyxVQUFVLE1BQU07QUFDckIsV0FBSyxVQUFVLE1BQU07QUFBQSxJQUN2QjtBQUVBLFFBQUksS0FBSyxTQUFTLGdCQUFnQjtBQUNoQyxZQUFNLGVBQWUsS0FBSyxRQUFRO0FBQ2xDLFlBQU0sY0FBYyxpQkFBaUIsUUFBUSxZQUFZO0FBQ3pELFdBQUssUUFBUSxZQUFZO0FBQ3pCLFVBQUksYUFBYTtBQUNmLGFBQUssUUFBUSxnQkFBZ0I7QUFBQSxNQUMvQjtBQUNBLFdBQUssdUJBQXVCO0FBRTVCLFVBQUksS0FBSyxnQkFBZ0I7QUFDdkIsYUFBSyxlQUFlLFlBQVk7QUFBQSxNQUNsQztBQUNBLFVBQUksS0FBSyxpQkFBaUI7QUFDeEIsYUFBSyxnQkFBZ0IsY0FBYztBQUFBLE1BQ3JDO0FBQ0EsVUFBSSxLQUFLLGFBQWMsTUFBSyxhQUFhLGNBQWM7QUFDdkQsVUFBSSxLQUFLLFdBQVksTUFBSyxXQUFXLGNBQWMsR0FBRyxVQUFVLFFBQVEsQ0FBQyxDQUFDO0FBQzFFLFVBQUksS0FBSyxZQUFZO0FBQ25CLGFBQUssV0FBVyxjQUFjO0FBQzlCLGFBQUssV0FBVyxVQUFVLE9BQU8sUUFBUTtBQUFBLE1BQzNDO0FBQ0EsVUFBSSxLQUFLLGFBQWMsTUFBSyxhQUFhLGNBQWM7QUFDdkQsVUFBSSxLQUFLLFlBQVk7QUFDbkIsYUFBSyxXQUFXLGNBQWMsSUFBSSxLQUFLLFFBQVEsaUJBQWlCLFdBQVcsUUFBUSxDQUFDLENBQUM7QUFBQSxNQUN2RjtBQUNBLFVBQUksS0FBSyxZQUFZO0FBQ25CLGFBQUssV0FBVyxjQUFjO0FBQzlCLGFBQUssV0FBVyxVQUFVLE9BQU8sUUFBUTtBQUFBLE1BQzNDO0FBQ0EsV0FBSyxpQkFBaUIsVUFBVSxPQUFPLFVBQVUsQ0FBQyxXQUFXO0FBQUEsSUFDL0QsT0FBTztBQUNMLFlBQU0sY0FBYyxLQUFLLGFBQWEsUUFBUSxZQUFZLEtBQUs7QUFDL0QsVUFBSSxhQUFhO0FBQ2YsYUFBSyxXQUFXO0FBQ2hCLGFBQUssVUFBVSxlQUFlLFNBQVM7QUFDdkMsYUFBSyxzQkFBc0I7QUFBQSxNQUM3QjtBQUVBLFVBQUksS0FBSyxlQUFnQixNQUFLLGVBQWUsY0FBYztBQUMzRCxVQUFJLEtBQUssZ0JBQWlCLE1BQUssZ0JBQWdCLGNBQWM7QUFDN0QsVUFBSSxLQUFLLGFBQWMsTUFBSyxhQUFhLGNBQWM7QUFDdkQsVUFBSSxLQUFLLFdBQVksTUFBSyxXQUFXLGNBQWMsR0FBRyxVQUFVLFFBQVEsQ0FBQyxDQUFDO0FBQzFFLFdBQUssWUFBWSxVQUFVLElBQUksUUFBUTtBQUN2QyxVQUFJLEtBQUssYUFBYyxNQUFLLGFBQWEsY0FBYztBQUN2RCxVQUFJLEtBQUssWUFBWTtBQUNuQixhQUFLLFdBQVcsY0FBYyxJQUFJLEtBQUssWUFBWSxXQUFXLFFBQVEsQ0FBQyxDQUFDO0FBQUEsTUFDMUU7QUFDQSxXQUFLLFlBQVksVUFBVSxJQUFJLFFBQVE7QUFDdkMsV0FBSyxpQkFBaUIsVUFBVSxPQUFPLFVBQVUsQ0FBQyxXQUFXO0FBQUEsSUFDL0Q7QUFFQSxTQUFLLGdCQUFnQjtBQUNyQixTQUFLLE9BQU87QUFBQSxFQUNkO0FBQUEsRUFFUSxzQkFBNEI7QUFDbEMsU0FBSyxTQUFTO0FBQ2QsU0FBSyxVQUFVO0FBQ2YsU0FBSyx3QkFBd0I7QUFFN0IsU0FBSyxNQUFNLFlBQVk7QUFFdkIsVUFBTSxVQUFVLEtBQUssT0FBTztBQUM1QixVQUFNLGlCQUFpQixVQUFVLEtBQUssUUFBUTtBQUM5QyxRQUFJLGdCQUFnQjtBQUNsQixXQUFLLFFBQVEsWUFBWTtBQUN6QixXQUFLLHVCQUF1QjtBQUFBLElBQzlCO0FBRUEsU0FBSyxZQUFZLFVBQVUsSUFBSSxhQUFhO0FBQzVDLFFBQUksS0FBSyxXQUFXO0FBQ2xCLFdBQUssVUFBVSxNQUFNO0FBQ3JCLFdBQUssVUFBVSxNQUFNO0FBQUEsSUFDdkI7QUFDQSxRQUFJLEtBQUssZUFBZ0IsTUFBSyxlQUFlLGNBQWM7QUFDM0QsUUFBSSxLQUFLLGlCQUFpQjtBQUN4QixXQUFLLGdCQUFnQixjQUFjLDJCQUFPLE9BQU8sTUFBTSxtQkFBbUI7QUFBQSxJQUM1RTtBQUNBLFFBQUksS0FBSyxhQUFjLE1BQUssYUFBYSxjQUFjO0FBQ3ZELFFBQUksS0FBSyxXQUFZLE1BQUssV0FBVyxjQUFjLEdBQUcsT0FBTztBQUM3RCxRQUFJLEtBQUssWUFBWTtBQUNuQixXQUFLLFdBQVcsY0FBYyxzQkFBTyxLQUFLLFdBQVcsUUFBUSxDQUFDLENBQUM7QUFDL0QsV0FBSyxXQUFXLFVBQVUsT0FBTyxRQUFRO0FBQUEsSUFDM0M7QUFDQSxRQUFJLEtBQUssYUFBYyxNQUFLLGFBQWEsY0FBYztBQUN2RCxRQUFJLEtBQUssWUFBWTtBQUNuQixXQUFLLFdBQVcsY0FBYyxHQUFHLEtBQUssUUFBUSxTQUFTO0FBQUEsSUFDekQ7QUFDQSxRQUFJLEtBQUssWUFBWTtBQUNuQixVQUFJLEtBQUssUUFBUSxrQkFBa0IsTUFBTTtBQUN2QyxhQUFLLFdBQVcsY0FBYyxrQ0FBUyxLQUFLLFFBQVEsY0FBYyxRQUFRLENBQUMsQ0FBQztBQUM1RSxhQUFLLFdBQVcsVUFBVSxPQUFPLFFBQVE7QUFBQSxNQUMzQyxPQUFPO0FBQ0wsYUFBSyxXQUFXLFVBQVUsSUFBSSxRQUFRO0FBQUEsTUFDeEM7QUFBQSxJQUNGO0FBQ0EsU0FBSyxpQkFBaUIsVUFBVSxPQUFPLFVBQVUsQ0FBQyxjQUFjO0FBRWhFLFNBQUssZ0JBQWdCO0FBQ3JCLFNBQUssT0FBTztBQUFBLEVBQ2Q7QUFBQSxFQUVBLGVBQWUsTUFBb0I7QUFDakMsVUFBTSxhQUFhLHFCQUFxQixLQUFLLElBQUk7QUFDakQsVUFBTSxVQUFVLEtBQUssSUFBSSxHQUFHLEtBQUssSUFBSSxZQUFZLEtBQUssTUFBTSxJQUFJLENBQUMsQ0FBQztBQUNsRSxVQUFNLElBQUksS0FBSyxVQUFVLE9BQU87QUFDaEMsUUFBSSxDQUFDLEVBQUc7QUFDUixTQUFLLE9BQU8sSUFBSSxFQUFFO0FBQ2xCLFNBQUssT0FBTyxJQUFJLEVBQUU7QUFDbEIsU0FBSyxPQUFPLEtBQUs7QUFDakIsU0FBSyxPQUFPLEtBQUs7QUFDakIsU0FBSyxPQUFPLFdBQVc7QUFDdkIsU0FBSyxPQUFPLGVBQWU7QUFDM0IsU0FBSyxPQUFPLFVBQVUsS0FBSyxJQUFJLEtBQUssT0FBTyxTQUFTLE9BQU87QUFDM0QsU0FBSyxPQUFPLFlBQVk7QUFDeEIsU0FBSyxPQUFPLGFBQWE7QUFDekIsU0FBSyxhQUFhO0FBR2xCLFNBQUssTUFBTSxZQUFZLEtBQUssaUJBQWlCLENBQUM7QUFDOUMsU0FBSyxrQkFBa0IsT0FBTztBQUM5QixTQUFLLGdCQUFnQjtBQUNyQixTQUFLLE9BQU87QUFBQSxFQUNkO0FBQUEsRUFFUSxVQUFVLEtBQWEsV0FBVyxLQUFXO0FBQ25ELFFBQUksQ0FBQyxLQUFLLFFBQVM7QUFDbkIsU0FBSyxRQUFRLGNBQWM7QUFDM0IsU0FBSyxRQUFRLFVBQVUsSUFBSSxNQUFNO0FBQ2pDLFNBQUssYUFBYTtBQUFBLEVBQ3BCO0FBQUEsRUFFUSxnQkFBZ0IsSUFBa0I7QUFDeEMsZUFBVyxLQUFLLEtBQUssV0FBVztBQUM5QixRQUFFLFFBQVEsRUFBRTtBQUNaLFFBQUUsUUFBUSxFQUFFO0FBRVosVUFBSSxFQUFFLFdBQVcsR0FBRztBQUNsQixVQUFFLElBQUksRUFBRSxRQUFRLEtBQUssSUFBSSxLQUFLLGVBQWUsRUFBRSxhQUFhLEVBQUUsVUFBVSxJQUFJLEVBQUU7QUFBQSxNQUNoRixPQUFPO0FBQ0wsVUFBRSxJQUFJLEVBQUU7QUFBQSxNQUNWO0FBRUEsVUFBSSxFQUFFLFdBQVcsR0FBRztBQUNsQixVQUFFLElBQUksRUFBRSxRQUFRLEtBQUssSUFBSSxLQUFLLGVBQWUsRUFBRSxhQUFhLEVBQUUsVUFBVSxJQUFJLEVBQUU7QUFBQSxNQUNoRixPQUFPO0FBQ0wsVUFBRSxJQUFJLEVBQUU7QUFBQSxNQUNWO0FBRUEsUUFBRSxTQUFTLEVBQUUsSUFBSSxFQUFFO0FBQ25CLFFBQUUsU0FBUyxFQUFFLElBQUksRUFBRTtBQUNuQixRQUFFLEtBQUssS0FBSyxJQUFJLEVBQUUsU0FBUyxLQUFLO0FBQ2hDLFFBQUUsS0FBSyxLQUFLLElBQUksRUFBRSxTQUFTLEtBQUs7QUFBQSxJQUNsQztBQUFBLEVBQ0Y7QUFBQSxFQUVRLGlCQUFpQixTQUFzQztBQUM3RCxRQUFJLEtBQUssT0FBTyxZQUFZLENBQUMsS0FBSyxPQUFPLGFBQWEsS0FBSyxPQUFPLFlBQVk7QUFDNUUsYUFBTztBQUFBLElBQ1Q7QUFFQSxVQUFNLEtBQUssS0FBSyxPQUFPO0FBQ3ZCLFVBQU0sS0FBSyxLQUFLLE9BQU8sSUFBSTtBQUUzQixRQUFJLGNBQStCO0FBQ25DLFFBQUksZUFBZTtBQUNuQixRQUFJLGNBQStCO0FBQ25DLFFBQUksZUFBZTtBQUVuQixlQUFXLEtBQUssS0FBSyxPQUFPO0FBQzFCLFlBQU0sS0FBSyxFQUFFLElBQUk7QUFDakIsWUFBTSxLQUFLLEVBQUUsSUFBSTtBQUNqQixVQUFJLEtBQUssUUFBUSxLQUFLLElBQUs7QUFDM0IsVUFBSSxLQUFLLElBQUksRUFBRSxJQUFJLElBQUs7QUFDeEIsWUFBTSxPQUFPLEtBQUssTUFBTSxJQUFJLEVBQUU7QUFDOUIsVUFBSSxPQUFPLGNBQWMsT0FBTyxJQUFLO0FBRXJDLFlBQU0sUUFBUSxPQUFPLEtBQUs7QUFFMUIsVUFBSSxRQUFRLGNBQWM7QUFDeEIsdUJBQWU7QUFDZixzQkFBYztBQUFBLE1BQ2hCO0FBRUEsVUFBSSxZQUFZLEtBQUssS0FBSyxVQUFVLE1BQU07QUFDeEMsY0FBTSxXQUFXLE9BQU8sS0FBSyxRQUFRLEtBQUssVUFBVSxNQUFNLE1BQU07QUFDaEUsWUFBSSxXQUFXLGNBQWM7QUFDM0IseUJBQWU7QUFDZix3QkFBYztBQUFBLFFBQ2hCO0FBQUEsTUFDRjtBQUFBLElBQ0Y7QUFFQSxRQUFJLFlBQVksS0FBSyxhQUFhO0FBQ2hDLGFBQU87QUFBQSxJQUNUO0FBQ0EsV0FBTztBQUFBLEVBQ1Q7QUFBQSxFQUVRLGtCQUFrQixNQUFvQjtBQUM1QyxVQUFNLFdBQVcscUJBQXFCLEtBQUssSUFBSTtBQUMvQyxVQUFNLFVBQVUsS0FBSyxPQUFPO0FBQzVCLFFBQUksT0FBTyxLQUFLLE9BQU8sU0FBUztBQUM5QixXQUFLLE9BQU8sVUFBVTtBQUFBLElBQ3hCO0FBRUEsUUFBSSxzQkFBc0I7QUFFMUIsUUFBSSxLQUFLLFNBQVMsWUFBWTtBQUU1QixpQkFBVyxNQUFNLGtCQUFrQjtBQUNqQyxZQUFJLFFBQVEsTUFBTSxLQUFLLE9BQU8saUJBQWlCLElBQUk7QUFDakQsZUFBSyxPQUFPLGlCQUFpQjtBQUM3QixlQUFLLE1BQU0sd0JBQXdCLEVBQUU7QUFDckMsZUFBSyxNQUFNLGVBQWU7QUFDMUIsZ0JBQU0sU0FBUyxLQUFLLFVBQVUsRUFBRTtBQUNoQyxjQUFJLFFBQVE7QUFDVixpQkFBSyxNQUFNLFdBQVcsT0FBTyxHQUFHLE9BQU8sSUFBSSxLQUFLLFNBQVUsSUFBSSxDQUFHO0FBQUEsVUFDbkU7QUFDQSxlQUFLLFVBQVUsb0RBQVksRUFBRSw2QkFBUyxHQUFHO0FBQ3pDLGdDQUFzQjtBQUFBLFFBQ3hCO0FBQUEsTUFDRjtBQUFBLElBQ0YsV0FBVyxLQUFLLE9BQU8sVUFBVSxXQUFXLEtBQUssT0FBTyxVQUFVLEtBQUssUUFBUSxXQUFXO0FBRXhGLFVBQUksS0FBSyxPQUFPLFVBQVUsT0FBTyxHQUFHO0FBQ2xDLGFBQUssUUFBUSxZQUFZLEtBQUssT0FBTztBQUNyQyxhQUFLLHVCQUF1QjtBQUFBLE1BQzlCO0FBQUEsSUFDRjtBQUdBLFVBQU0sZ0JBQWdCLHdCQUF3QixNQUFNLEtBQUssSUFBSTtBQUM3RCxRQUFJLGlCQUFpQixDQUFDLEtBQUssb0JBQW9CLElBQUksY0FBYyxFQUFFLEdBQUc7QUFDcEUsV0FBSyxvQkFBb0IsSUFBSSxjQUFjLEVBQUU7QUFDN0MsV0FBSyxVQUFVLGNBQWMsTUFBTSxDQUFHO0FBQ3RDLDRCQUFzQjtBQUFBLElBQ3hCO0FBR0EsVUFBTSxVQUFVLGVBQWUsTUFBTSxLQUFLLElBQUk7QUFDOUMsUUFBSSxZQUFZLEtBQUssZUFBZSxPQUFPLEtBQUssT0FBTyxVQUFVO0FBQy9ELFdBQUssY0FBYztBQUNuQixVQUFJLENBQUMsdUJBQXVCLEtBQUssY0FBYyxLQUFLO0FBQ2xELGFBQUssVUFBVSx1Q0FBUyxhQUFhLE9BQU8sQ0FBQyxJQUFJLEdBQUc7QUFBQSxNQUN0RDtBQUFBLElBQ0Y7QUFHQSxRQUFJLFFBQVEsWUFBWSxLQUFLLFdBQVcsV0FBVztBQUNqRCxXQUFLLFlBQVk7QUFBQSxJQUNuQjtBQUFBLEVBQ0Y7QUFBQSxFQUVRLHNCQUE0QjtBQUNsQyxVQUFNLFNBQVMsS0FBSyxVQUFVLEtBQUssT0FBTyxjQUFjLEtBQUssS0FBSyxVQUFVLENBQUM7QUFDN0UsU0FBSyxPQUFPLElBQUksT0FBTztBQUN2QixTQUFLLE9BQU8sSUFBSSxPQUFPO0FBQ3ZCLFNBQUssT0FBTyxLQUFLO0FBQ2pCLFNBQUssT0FBTyxLQUFLO0FBQ2pCLFNBQUssT0FBTyxXQUFXO0FBQ3ZCLFNBQUssT0FBTyxlQUFlLE9BQU87QUFDbEMsU0FBSyxPQUFPLFlBQVk7QUFDeEIsU0FBSyxPQUFPLGFBQWE7QUFDekIsU0FBSyxhQUFhO0FBQ2xCLFNBQUssT0FBTyxVQUFVO0FBQ3RCLFNBQUssT0FBTyxVQUFVO0FBRXRCLFNBQUssTUFBTSxZQUFZO0FBQ3ZCLFNBQUssTUFBTSxXQUFXLE9BQU8sR0FBRyxPQUFPLElBQUksS0FBSyxVQUFVLElBQUksR0FBRztBQUNqRSxRQUFJLE9BQU8sT0FBTyxHQUFHO0FBQ25CLFdBQUssVUFBVSxHQUFHLE9BQU8sSUFBSSw4RkFBbUIsQ0FBRztBQUFBLElBQ3JEO0FBQUEsRUFDRjtBQUFBLEVBRVEsWUFBWSxJQUFrQjtBQUNwQyxTQUFLLFdBQVc7QUFFaEIsUUFBSSxLQUFLLGFBQWEsR0FBRztBQUN2QixXQUFLLGFBQWEsS0FBSyxJQUFJLEdBQUcsS0FBSyxhQUFhLEVBQUU7QUFDbEQsVUFBSSxLQUFLLGVBQWUsR0FBRztBQUN6QixhQUFLLFNBQVMsVUFBVSxPQUFPLE1BQU07QUFBQSxNQUN2QztBQUFBLElBQ0Y7QUFFQSxTQUFLLE9BQU8sWUFBWSxJQUFJLEtBQUssT0FBTyxXQUFXLEtBQUssSUFBSSxHQUFHLEtBQUssRUFBRTtBQUN0RSxTQUFLLE9BQU8sWUFBWSxJQUFJLEtBQUssT0FBTyxXQUFXLEtBQUssSUFBSSxHQUFHLEtBQUssRUFBRTtBQUV0RSxRQUFJLEtBQUssUUFBUTtBQUNmO0FBQUEsSUFDRjtBQUVBLFFBQUksS0FBSyxXQUFXLFdBQVc7QUFDN0IsV0FBSyxnQkFBZ0I7QUFDckIsV0FBSyxnQkFBZ0IsRUFBRTtBQUN2QjtBQUFBLElBQ0Y7QUFHQSxRQUFJLEtBQUsscUJBQXFCLEdBQUc7QUFDL0IsV0FBSyxzQkFBc0I7QUFDM0IsVUFBSSxLQUFLLHNCQUFzQixjQUFjO0FBQzNDLGFBQUsscUJBQXFCO0FBQzFCLGFBQUssb0JBQW9CO0FBQ3pCLGFBQUssTUFBTSxnQkFBZ0IsSUFBSTtBQUMvQixhQUFLLGdCQUFnQjtBQUFBLE1BQ3ZCLE9BQU87QUFDTCxhQUFLLE1BQU0sS0FBSztBQUNoQixhQUFLLGdCQUFnQjtBQUNyQixhQUFLLGdCQUFnQjtBQUNyQjtBQUFBLE1BQ0Y7QUFBQSxJQUNGLFdBQVcsS0FBSyxvQkFBb0IsR0FBRztBQUNyQyxXQUFLLHFCQUFxQjtBQUMxQixVQUFJLEtBQUsscUJBQXFCLGNBQWM7QUFDMUMsYUFBSyxvQkFBb0I7QUFBQSxNQUMzQjtBQUNBLFdBQUssZ0JBQWdCO0FBQUEsSUFDdkI7QUFFQSxTQUFLLGdCQUFnQjtBQUNyQixTQUFLLGdCQUFnQixFQUFFO0FBQ3ZCLFNBQUssY0FBYztBQUNuQixVQUFNLE1BQU0sS0FBSyxNQUFNLEtBQUs7QUFFNUIsUUFBSSxJQUFJLFlBQVksR0FBRztBQUNyQixXQUFLLE9BQU8sU0FBUyxJQUFJO0FBQUEsSUFDM0I7QUFHQSxRQUFJLElBQUksYUFBYTtBQUNuQixXQUFLLE9BQU8sa0JBQWtCO0FBQUEsSUFDaEMsV0FBVyxLQUFLLE9BQU8sa0JBQWtCLEdBQUc7QUFDMUMsV0FBSyxPQUFPLGtCQUFrQixLQUFLLElBQUksR0FBRyxLQUFLLE9BQU8sa0JBQWtCLEVBQUU7QUFBQSxJQUM1RTtBQUVBLFFBQUksS0FBSyxPQUFPLFVBQVU7QUFDeEIsV0FBSyxPQUFPLGNBQWM7QUFBQSxJQUM1QixXQUFXLEtBQUssT0FBTyxjQUFjLEdBQUc7QUFDdEMsV0FBSyxPQUFPLGNBQWMsS0FBSyxJQUFJLEdBQUcsS0FBSyxPQUFPLGNBQWMsRUFBRTtBQUFBLElBQ3BFO0FBR0EsVUFBTSxxQkFBcUIsS0FBSyxPQUFPLFdBQVcsS0FBSyxVQUFVLEtBQUssT0FBTyxZQUFZLElBQUk7QUFDN0YsUUFBSSxLQUFLLE9BQU8sWUFBWSxvQkFBb0I7QUFDOUMsV0FBSyxPQUFPLEtBQUssbUJBQW1CO0FBQ3BDLFdBQUssT0FBTyxJQUFJLG1CQUFtQjtBQUFBLElBQ3JDO0FBR0EsU0FBSyxhQUFhLEtBQUssaUJBQWlCLElBQUksT0FBTztBQUduRCxRQUFJLElBQUksZUFBZSxDQUFDLEtBQUssT0FBTyxZQUFZLEtBQUssT0FBTyxhQUFhLEtBQUssWUFBWTtBQUN4RixXQUFLLE9BQU8sWUFBWTtBQUN4QixXQUFLLE9BQU8sYUFBYTtBQUN6QixXQUFLLE9BQU8sYUFBYSxLQUFLLFdBQVc7QUFDekMsV0FBSyxPQUFPLFlBQVk7QUFDeEIsV0FBSyxhQUFhLEtBQUs7QUFDdkIsV0FBSyxhQUFhLEtBQUssT0FBTztBQUM5QixXQUFLLGFBQWEsS0FBSyxPQUFPO0FBRTlCLFVBQUksS0FBSyxXQUFXLElBQUksS0FBSyxPQUFPLElBQUksSUFBSyxNQUFLLE9BQU8sU0FBUztBQUFBLGVBQ3pELEtBQUssV0FBVyxJQUFJLEtBQUssT0FBTyxJQUFJLElBQUssTUFBSyxPQUFPLFNBQVM7QUFFdkUsV0FBSyxPQUFPLFVBQVU7QUFDdEIsV0FBSyxPQUFPLFVBQVU7QUFDdEIsV0FBSyxNQUFNLFNBQVM7QUFDcEIsV0FBSyxNQUFNLFdBQVcsS0FBSyxXQUFXLEdBQUcsS0FBSyxXQUFXLEdBQUcsU0FBVSxJQUFJLEdBQUc7QUFBQSxJQUMvRTtBQUdBLFFBQUksS0FBSyxPQUFPLGNBQWMsS0FBSyxZQUFZO0FBQzdDLFdBQUssT0FBTyxhQUFhO0FBQ3pCLFlBQU0sSUFBSSxLQUFLLElBQUksR0FBRyxJQUFJLEtBQUssT0FBTyxZQUFZLGFBQWE7QUFDL0QsWUFBTSxRQUFRLElBQUksS0FBSyxJQUFJLElBQUksR0FBRyxHQUFHO0FBQ3JDLFlBQU0sUUFBUSxLQUFLLFdBQVc7QUFDOUIsWUFBTSxRQUFRLEtBQUssV0FBVyxJQUFJO0FBRWxDLFlBQU0sUUFBUSxLQUFLLGNBQWMsUUFBUSxLQUFLLGNBQWM7QUFDNUQsWUFBTSxRQUFRLEtBQUssY0FBYyxRQUFRLEtBQUssY0FBYztBQUM1RCxXQUFLLE9BQU8sTUFBTSxRQUFRLEtBQUssT0FBTyxLQUFLO0FBQzNDLFdBQUssT0FBTyxNQUFNLFFBQVEsS0FBSyxPQUFPLEtBQUs7QUFDM0MsV0FBSyxPQUFPLElBQUk7QUFDaEIsV0FBSyxPQUFPLElBQUk7QUFFaEIsVUFBSSxLQUFLLE9BQU8sYUFBYSxHQUFHO0FBQzlCLGNBQU0sS0FBSyxLQUFLLFdBQVcsSUFBSSxLQUFLO0FBQ3BDLGNBQU0sVUFBVSxJQUFJLFlBQVksSUFBSSxJQUFJLFVBQVUsTUFBTSxJQUFJLElBQUk7QUFDaEUsYUFBSyxPQUFPLGFBQWE7QUFDekIsYUFBSyxPQUFPLGFBQWE7QUFDekIsYUFBSyxhQUFhO0FBQ2xCLGFBQUssT0FBTyxLQUFLLFVBQVU7QUFDM0IsYUFBSyxPQUFPLEtBQUs7QUFDakIsYUFBSyxPQUFPLFVBQVU7QUFDdEIsYUFBSyxPQUFPLFVBQVU7QUFBQSxNQUN4QjtBQUNBLFdBQUssZ0JBQWdCO0FBQ3JCO0FBQUEsSUFDRjtBQUdBLFVBQU0sV0FBVyxJQUFJLFFBQVE7QUFDN0IsVUFBTSxRQUFRLEtBQUssT0FBTyxXQUFXLGVBQWU7QUFDcEQsUUFBSSxLQUFLLE9BQU8sS0FBSyxVQUFVO0FBQzdCLFdBQUssT0FBTyxLQUFLLEtBQUssSUFBSSxVQUFVLEtBQUssT0FBTyxLQUFLLFFBQVEsRUFBRTtBQUFBLElBQ2pFLFdBQVcsS0FBSyxPQUFPLEtBQUssVUFBVTtBQUNwQyxXQUFLLE9BQU8sS0FBSyxLQUFLLElBQUksVUFBVSxLQUFLLE9BQU8sS0FBSyxRQUFRLEVBQUU7QUFBQSxJQUNqRTtBQUdBLFFBQUksS0FBSyxPQUFPLGtCQUFrQixLQUFLLEtBQUssT0FBTyxjQUFjLEdBQUc7QUFDbEUsWUFBTSxZQUNKLHNCQUFzQixtQkFBbUIsS0FBSyxJQUFJLG1CQUFtQixLQUFLLE9BQU87QUFDbkYsV0FBSyxPQUFPLEtBQUssYUFBYTtBQUM5QixXQUFLLE9BQU8sV0FBVztBQUN2QixXQUFLLE9BQU8sY0FBYztBQUMxQixXQUFLLE9BQU8sa0JBQWtCO0FBQzlCLFdBQUssT0FBTyxVQUFVO0FBQ3RCLFdBQUssT0FBTyxVQUFVO0FBQ3RCLFdBQUssTUFBTSxTQUFTO0FBQ3BCLFdBQUssTUFBTSxXQUFXLEtBQUssT0FBTyxHQUFHLEtBQUssT0FBTyxJQUFJLEtBQUssVUFBVSxHQUFHLEdBQUc7QUFBQSxJQUM1RTtBQUdBLFFBQUksQ0FBQyxJQUFJLFlBQVksS0FBSyxPQUFPLEtBQUssS0FBSztBQUN6QyxXQUFLLE9BQU8sTUFBTSxVQUFVLE1BQU07QUFBQSxJQUNwQztBQUdBLFFBQUksQ0FBQyxLQUFLLE9BQU8sVUFBVTtBQUN6QixXQUFLLE9BQU8sS0FBSyxLQUFLLElBQUksZ0JBQWdCLEtBQUssT0FBTyxLQUFLLFVBQVUsRUFBRTtBQUFBLElBQ3pFO0FBRUEsVUFBTSxRQUFRLEtBQUssT0FBTztBQUMxQixVQUFNLFFBQVEsS0FBSyxPQUFPO0FBQzFCLFNBQUssT0FBTyxLQUFLLEtBQUssT0FBTyxLQUFLO0FBQ2xDLFNBQUssT0FBTyxLQUFLLEtBQUssT0FBTyxLQUFLO0FBR2xDLFNBQUssT0FBTyxJQUFJLEtBQUssSUFBSSxDQUFDLGtCQUFrQixLQUFLLElBQUksa0JBQWtCLEtBQUssT0FBTyxDQUFDLENBQUM7QUFHckYsUUFBSSxLQUFLLE9BQU8sVUFBVTtBQUN4QixZQUFNLFVBQVUsS0FBSyxVQUFVLEtBQUssT0FBTyxZQUFZO0FBQ3ZELFVBQUksQ0FBQyxXQUFXLEtBQUssSUFBSSxLQUFLLE9BQU8sSUFBSSxRQUFRLENBQUMsSUFBSSxRQUFRLFFBQVEsTUFBTSxlQUFlO0FBQ3pGLGFBQUssT0FBTyxXQUFXO0FBQUEsTUFDekIsT0FBTztBQUNMLGFBQUssT0FBTyxJQUFJLFFBQVE7QUFBQSxNQUMxQjtBQUFBLElBQ0Y7QUFHQSxRQUFJLENBQUMsS0FBSyxPQUFPLFVBQVU7QUFDekIsaUJBQVcsS0FBSyxLQUFLLFdBQVc7QUFDOUIsY0FBTSxRQUFRLEtBQUssT0FBTyxLQUFLLEVBQUU7QUFDakMsWUFBSSxRQUFRLEtBQU07QUFFbEIsY0FBTSxXQUFXLFFBQVEsRUFBRTtBQUMzQixjQUFNLFdBQVcsS0FBSyxPQUFPLElBQUksRUFBRTtBQUNuQyxZQUFJLFdBQVcsU0FBUyxXQUFXLElBQUs7QUFFeEMsY0FBTSxRQUFRLFdBQVc7QUFDekIsY0FBTSxTQUFTLFFBQVEsT0FBTyxLQUFLLElBQUksR0FBRyxLQUFLLElBQUksR0FBRyxXQUFXLEtBQUssQ0FBQyxJQUFJO0FBQzNFLGNBQU0sV0FBVyxRQUFRLEVBQUU7QUFDM0IsY0FBTSxXQUFXLEtBQUssT0FBTyxJQUFJLEVBQUU7QUFDbkMsY0FBTSxZQUFZLFlBQVksV0FBVyxZQUFZO0FBQ3JELGNBQU0sWUFBWSxFQUFFLFFBQVEsTUFBTTtBQUVsQyxZQUFJLEtBQUssSUFBSSxRQUFRLEtBQUssYUFBYSxLQUFLLElBQUksU0FBUyxLQUFLLFdBQVc7QUFDdkUsZUFBSyxPQUFPLElBQUksRUFBRTtBQUNsQixlQUFLLE9BQU8sS0FBSztBQUNqQixlQUFLLE9BQU8sV0FBVztBQUN2QixlQUFLLE9BQU8sZUFBZSxFQUFFO0FBQzdCLGVBQUssT0FBTyxZQUFZO0FBQ3hCLGVBQUssT0FBTyxVQUFVO0FBQ3RCLGVBQUssT0FBTyxVQUFVO0FBRXRCLGVBQUssTUFBTSxTQUFTO0FBQ3BCLGVBQUssTUFBTSxXQUFXLEtBQUssT0FBTyxHQUFHLEtBQUssT0FBTyxJQUFJLE1BQU0sVUFBVSxHQUFHLEdBQUc7QUFDM0UsZUFBSyxrQkFBa0IsRUFBRSxJQUFJO0FBQzdCO0FBQUEsUUFDRjtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBS0EsUUFBSSxLQUFLLFdBQVcsV0FBVztBQUM3QixVQUFJLEtBQUssU0FBUyxnQkFBZ0I7QUFDaEMsY0FBTSxVQUFVLEtBQUssTUFBTSxrQkFBa0I7QUFDN0MsWUFBSSxLQUFLLE9BQU8sSUFBSSxVQUFVLE1BQU07QUFDbEMsZUFBSyxvQkFBb0I7QUFDekI7QUFBQSxRQUNGO0FBQUEsTUFDRixPQUFPO0FBQ0wsY0FBTSxTQUFTLEtBQUssVUFBVSxLQUFLLE9BQU8sY0FBYyxLQUFLLEtBQUssVUFBVSxDQUFDO0FBQzdFLGNBQU0sYUFBYSxPQUFPLElBQUk7QUFDOUIsWUFBSSxLQUFLLE9BQU8sSUFBSSxZQUFZO0FBQzlCLGVBQUssb0JBQW9CO0FBQUEsUUFDM0I7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUVBLFNBQUssZ0JBQWdCO0FBQUEsRUFDdkI7QUFBQSxFQUVBLGVBQWUsU0FBdUI7QUFDcEMsVUFBTSxRQUFRLEtBQUssSUFBSSxHQUFHLEtBQUssTUFBTSxVQUFVLFFBQVEsQ0FBQztBQUN4RCxhQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixXQUFLLFlBQVksUUFBUTtBQUN6QixZQUFNLFdBQVcsS0FBSyxXQUFXLGFBQWEsS0FBSyxxQkFBcUI7QUFDeEUsV0FBSyxNQUFNO0FBQUEsUUFDVDtBQUFBLFFBQ0EsS0FBSztBQUFBLFFBQ0wsS0FBSztBQUFBLFFBQ0wsS0FBSztBQUFBLFFBQ0wsS0FBSztBQUFBLFFBQ0wsS0FBSztBQUFBLFFBQ0wsS0FBSyxXQUFXO0FBQUEsUUFDaEI7QUFBQSxRQUNBLEtBQUssaUJBQWlCO0FBQUEsTUFDeEI7QUFBQSxJQUNGO0FBQ0EsU0FBSyxnQkFBZ0I7QUFDckIsU0FBSyxPQUFPO0FBQUEsRUFDZDtBQUFBLEVBRVEsY0FBYztBQUFBLEVBRXRCLFlBQVksSUFBa0I7QUFDNUIsVUFBTSxZQUFZLEtBQUssSUFBSSxJQUFJLElBQUk7QUFDbkMsU0FBSyxlQUFlO0FBRXBCLFdBQU8sS0FBSyxlQUFlLFVBQVU7QUFDbkMsV0FBSyxZQUFZLFFBQVE7QUFDekIsV0FBSyxlQUFlO0FBQUEsSUFDdEI7QUFFQSxVQUFNLFdBQVcsS0FBSyxXQUFXLGFBQWEsS0FBSyxxQkFBcUI7QUFDeEUsU0FBSyxNQUFNO0FBQUEsTUFDVDtBQUFBLE1BQ0EsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUFBLE1BQ0wsS0FBSztBQUFBLE1BQ0wsS0FBSyxXQUFXO0FBQUEsTUFDaEI7QUFBQSxNQUNBLEtBQUssaUJBQWlCO0FBQUEsSUFDeEI7QUFDQSxTQUFLLE9BQU87QUFBQSxFQUNkO0FBQUEsRUFFUSxtQkFBb0M7QUFDMUMsVUFBTSxPQUFPLEtBQUssT0FBTyxXQUFXLEtBQUssT0FBTyxlQUFlLEtBQUssT0FBTztBQUMzRSxVQUFNLGFBQWEscUJBQXFCLEtBQUssSUFBSTtBQUNqRCxXQUFPO0FBQUEsTUFDTCxRQUFRLEtBQUs7QUFBQSxNQUNiLE1BQU0sS0FBSztBQUFBLE1BQ1gsU0FBUyxLQUFLO0FBQUEsTUFDZDtBQUFBLE1BQ0EsT0FBTyxLQUFLLE9BQU87QUFBQSxNQUNuQixPQUFPO0FBQUEsTUFDUCxTQUFTLE9BQU8sS0FBSyxXQUFXLFFBQVEsQ0FBQyxDQUFDO0FBQUEsTUFDMUMsZ0JBQWdCLEtBQUssa0JBQWtCO0FBQUEsTUFDdkMsaUJBQWlCLEtBQUssV0FBVyxhQUFhLEtBQUsscUJBQXFCO0FBQUEsTUFDeEU7QUFBQSxNQUNBLFNBQVMsS0FBSyxPQUFPO0FBQUEsTUFDckIsZ0JBQWdCLEtBQUssT0FBTztBQUFBLE1BQzVCLFlBQVkscUJBQXFCLEtBQUssT0FBTyxTQUFTLEtBQUssSUFBSTtBQUFBLE1BQy9ELFVBQVUsS0FBSztBQUFBLE1BQ2YsY0FBYyxLQUFLLFFBQVE7QUFBQSxNQUMzQixhQUFhLEtBQUssUUFBUTtBQUFBLE1BQzFCLGVBQWUsT0FBTyxLQUFLLE1BQU0sa0JBQWtCLEVBQUUsUUFBUSxDQUFDLENBQUM7QUFBQSxNQUMvRCxXQUFXLEtBQUssT0FBTztBQUFBLE1BQ3ZCLGNBQWMsS0FBSyxZQUFZLE1BQU07QUFBQSxNQUNyQyxRQUFRO0FBQUEsUUFDTixHQUFHLE9BQU8sS0FBSyxPQUFPLEVBQUUsUUFBUSxDQUFDLENBQUM7QUFBQSxRQUNsQyxHQUFHLE9BQU8sS0FBSyxPQUFPLEVBQUUsUUFBUSxDQUFDLENBQUM7QUFBQSxRQUNsQyxJQUFJLE9BQU8sS0FBSyxPQUFPLEdBQUcsUUFBUSxDQUFDLENBQUM7QUFBQSxRQUNwQyxJQUFJLE9BQU8sS0FBSyxPQUFPLEdBQUcsUUFBUSxDQUFDLENBQUM7QUFBQSxRQUNwQyxVQUFVLEtBQUssT0FBTztBQUFBLFFBQ3RCLFFBQVEsS0FBSyxPQUFPO0FBQUEsTUFDdEI7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUFBLEVBRVEsa0JBQXdCO0FBQzlCLFNBQUssT0FBTyxRQUFRLEtBQUssaUJBQWlCO0FBQUEsRUFDNUM7QUFBQSxFQUVRLFNBQWU7QUFDckIsUUFBSSxLQUFLLFdBQVc7QUFDbEIsV0FBSyxVQUFVLGNBQWMsR0FBRyxLQUFLLFdBQVcsUUFBUSxDQUFDLENBQUM7QUFBQSxJQUM1RDtBQUVBLFFBQUksS0FBSyxTQUFTLGdCQUFnQjtBQUNoQyxVQUFJLEtBQUssZUFBZ0IsTUFBSyxlQUFlLGNBQWM7QUFDM0QsVUFBSSxLQUFLLFdBQVc7QUFDbEIsYUFBSyxVQUFVLGNBQWMsR0FBRyxLQUFLLE9BQU8sT0FBTyxNQUFNLG1CQUFtQjtBQUFBLE1BQzlFO0FBQ0EsVUFBSSxLQUFLLGlCQUFpQixLQUFLLFdBQVc7QUFDeEMsYUFBSyxjQUFjLFVBQVUsT0FBTyxRQUFRO0FBQzVDLGNBQU0sV0FBVyxLQUFLLElBQUksS0FBSyxRQUFRLFdBQVcsS0FBSyxPQUFPLE9BQU87QUFDckUsYUFBSyxVQUFVLGNBQ2IsS0FBSyxRQUFRLGtCQUFrQixPQUMzQixHQUFHLEtBQUssUUFBUSxjQUFjLFFBQVEsQ0FBQyxDQUFDLFdBQ3hDLEdBQUcsUUFBUTtBQUFBLE1BQ25CO0FBQUEsSUFDRixPQUFPO0FBQ0wsWUFBTSxjQUFjLEtBQUssT0FBTyxXQUM1QixLQUFLLE9BQU8sZUFDWixLQUFLLElBQUksS0FBSyxPQUFPLGNBQWMsS0FBSyxPQUFPLE9BQU87QUFDMUQsVUFBSSxLQUFLLGVBQWdCLE1BQUssZUFBZSxjQUFjO0FBQzNELFVBQUksS0FBSyxXQUFXO0FBQ2xCLGFBQUssVUFBVSxjQUFjLEdBQUcsV0FBVyxNQUFNLFdBQVc7QUFBQSxNQUM5RDtBQUNBLFdBQUssZUFBZSxVQUFVLElBQUksUUFBUTtBQUFBLElBQzVDO0FBR0EsVUFBTSxPQUFPLHFCQUFxQixLQUFLLE9BQU8sU0FBUyxLQUFLLElBQUk7QUFDaEUsUUFBSSxLQUFLLGNBQWM7QUFDckIsWUFBTSxRQUFRLEtBQUssYUFBYSxpQkFBOEIsVUFBVTtBQUN4RSxZQUFNLFFBQVEsQ0FBQyxTQUFTO0FBQ3RCLGNBQU0sTUFBTSxPQUFPLEtBQUssUUFBUSxPQUFPLEdBQUc7QUFDMUMsY0FBTSxTQUFTLE9BQU87QUFDdEIsYUFBSyxVQUFVLE9BQU8sVUFBVSxNQUFNO0FBQ3RDLGFBQUssVUFBVSxPQUFPLE9BQU8sVUFBVSxRQUFRLENBQUM7QUFBQSxNQUNsRCxDQUFDO0FBQUEsSUFDSDtBQUNBLFFBQUksS0FBSyxjQUFjO0FBQ3JCLFVBQUksU0FBUyxHQUFHO0FBQ2QsYUFBSyxhQUFhLGNBQWM7QUFDaEMsYUFBSyxhQUFhLFlBQVk7QUFBQSxNQUNoQyxXQUFXLE9BQU8sR0FBRztBQUNuQixhQUFLLGFBQWEsY0FBYyxVQUFLLElBQUk7QUFDekMsYUFBSyxhQUFhLFlBQVk7QUFBQSxNQUNoQyxPQUFPO0FBQ0wsYUFBSyxhQUFhLGNBQWM7QUFDaEMsYUFBSyxhQUFhLFlBQVk7QUFBQSxNQUNoQztBQUFBLElBQ0Y7QUFFQSxVQUFNLFdBQVcsQ0FBQyxLQUFLLE9BQU87QUFDOUIsVUFBTSxhQUFhLENBQUMsS0FBSyxPQUFPLFlBQVksS0FBSyxPQUFPLGFBQWEsS0FBSyxlQUFlO0FBRXpGLFFBQUksS0FBSyxXQUFXO0FBQ2xCLFdBQUssVUFBVSxVQUFVLE9BQU8sWUFBWSxRQUFRO0FBQ3BELFdBQUssVUFBVSxVQUFVLE9BQU8sVUFBVSxVQUFVO0FBQUEsSUFDdEQ7QUFFQSxRQUFJLEtBQUssY0FBYztBQUNyQixXQUFLLGFBQWEsVUFBVSxPQUFPLFFBQVEsUUFBUTtBQUNuRCxXQUFLLGFBQWEsVUFBVSxPQUFPLFVBQVUsVUFBVTtBQUN2RCxVQUFJLFVBQVU7QUFDWixhQUFLLGFBQWEsY0FBYztBQUFBLE1BQ2xDLFdBQVcsWUFBWTtBQUNyQixhQUFLLGFBQWEsY0FBYztBQUFBLE1BQ2xDLE9BQU87QUFDTCxhQUFLLGFBQWEsY0FBYztBQUFBLE1BQ2xDO0FBQUEsSUFDRjtBQUFBLEVBQ0Y7QUFDRjs7O0FQL25DQSxlQUFlLE9BQXNCO0FBQ25DLFFBQU0sU0FBUyxTQUFTLGVBQWUsYUFBYTtBQUNwRCxNQUFJLENBQUMsUUFBUTtBQUNYLFVBQU0sSUFBSSxNQUFNLDhCQUE4QjtBQUFBLEVBQ2hEO0FBRUEsUUFBTSxXQUFXLElBQVUscUJBQWM7QUFBQSxJQUN2QztBQUFBLElBQ0EsV0FBVztBQUFBLElBQ1gsaUJBQWlCO0FBQUEsRUFDbkIsQ0FBQztBQUNELFdBQVMsY0FBYyxLQUFLLElBQUksT0FBTyxvQkFBb0IsR0FBRyxDQUFDLENBQUM7QUFDaEUsV0FBUyxtQkFBeUI7QUFDbEMsV0FBUyxjQUFvQjtBQUM3QixXQUFTLHNCQUFzQjtBQUMvQixXQUFTLFVBQVUsVUFBVTtBQUM3QixXQUFTLFVBQVUsT0FBYTtBQUVoQyxRQUFNLE9BQU8sSUFBSSxnQkFBZ0I7QUFFakMsUUFBTSxlQUFlLE1BQVk7QUFDL0IsVUFBTSxJQUFJLE9BQU87QUFDakIsVUFBTSxJQUFJLE9BQU87QUFDakIsYUFBUyxRQUFRLEdBQUcsR0FBRyxLQUFLO0FBQzVCLFNBQUssTUFBTSxzQkFBc0IsR0FBRyxDQUFDO0FBQUEsRUFDdkM7QUFDQSxlQUFhO0FBQ2IsU0FBTyxpQkFBaUIsVUFBVSxZQUFZO0FBRzlDLFNBQU8saUJBQWlCLG9CQUFvQixDQUFDLE1BQU07QUFDakQsTUFBRSxlQUFlO0FBQ2pCLFNBQUssT0FBTyxNQUFNO0FBQUEsRUFDcEIsQ0FBQztBQUNELFNBQU8saUJBQWlCLHdCQUF3QixNQUFNO0FBQ3BELFNBQUssT0FBTyxPQUFPO0FBQUEsRUFDckIsQ0FBQztBQUdELFdBQVMsaUJBQWlCLG9CQUFvQixNQUFNO0FBQ2xELFVBQU0sU0FBUyxTQUFTO0FBQ3hCLFNBQUssTUFBTSxVQUFVLE1BQU07QUFBQSxFQUM3QixDQUFDO0FBR0QsTUFBSTtBQUNGLGVBQVcsT0FBTyxLQUFLLE1BQU0sa0JBQWtCLEdBQUc7QUFDaEQsZUFBUyxZQUFZLEdBQUc7QUFBQSxJQUMxQjtBQUNBLFVBQU0sU0FBUyxhQUFhLEtBQUssTUFBTSxPQUFPLEtBQUssTUFBTSxNQUFNO0FBQy9ELGFBQVMsT0FBTyxLQUFLLE1BQU0sT0FBTyxLQUFLLE1BQU0sTUFBTTtBQUFBLEVBQ3JELFFBQVE7QUFFTixhQUFTLE9BQU8sS0FBSyxNQUFNLE9BQU8sS0FBSyxNQUFNLE1BQU07QUFBQSxFQUNyRCxVQUFFO0FBQ0EsU0FBSyxVQUFVO0FBQUEsRUFDakI7QUFFQSxRQUFNLFFBQVEsSUFBVSxhQUFNO0FBQzlCLFFBQU0sT0FBTyxDQUFDLFFBQXNCO0FBQ2xDLDBCQUFzQixJQUFJO0FBQzFCLFVBQU0sT0FBTyxHQUFHO0FBQ2hCLFVBQU0sS0FBSyxNQUFNLFNBQVM7QUFDMUIsU0FBSyxZQUFZLEVBQUU7QUFDbkIsYUFBUyxPQUFPLEtBQUssTUFBTSxPQUFPLEtBQUssTUFBTSxNQUFNO0FBQUEsRUFDckQ7QUFDQSx3QkFBc0IsSUFBSTtBQUM1QjtBQUVBLEtBQUssS0FBSzsiLAogICJuYW1lcyI6IFsiVEhSRUUiXQp9Cg==
