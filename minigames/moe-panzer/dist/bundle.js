// src/game.ts
import * as THREE7 from "three";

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
var SfxEngine = class {
  audio;
  noiseBuffer = null;
  lastVoxelSoundTime = 0;
  constructor() {
    this.audio = createAudio({
      bgmVolume: 0,
      sfxVolume: 0.72,
      muteStorageKey: "moe_panzer_mute_v1"
    });
  }
  unlock() {
    this.audio.unlock();
    this.ensureNoiseBuffer();
  }
  isMuted() {
    return this.audio.isMuted();
  }
  toggleMute() {
    this.audio.unlock();
    return this.audio.toggleMute();
  }
  suspend() {
    const ctx = this.audio.context;
    if (ctx && ctx.state === "running") {
      void ctx.suspend();
    }
  }
  resume() {
    const ctx = this.audio.context;
    if (ctx && ctx.state === "suspended" && !this.audio.isMuted()) {
      void ctx.resume();
    }
  }
  getCtxAndOut() {
    if (this.audio.isMuted()) return null;
    const ctx = this.audio.context;
    const out = this.audio.sfxGain;
    if (!ctx || !out || ctx.state !== "running") return null;
    this.ensureNoiseBuffer();
    return { ctx, out };
  }
  ensureNoiseBuffer() {
    const ctx = this.audio.context;
    if (!ctx || this.noiseBuffer) return;
    const length = Math.floor(ctx.sampleRate * 0.6);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }
  playCannon(tier) {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(out);
    if (tier === "shimeji") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(85, t + 0.11);
      gain.gain.setValueAtTime(0.32, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.12);
      osc.start(t);
      osc.stop(t + 0.13);
      this.playNoiseBurst(0.06, 900, 0.16);
    } else if (tier === "eringi") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      gain.gain.setValueAtTime(0.36, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.2);
      osc.start(t);
      osc.stop(t + 0.21);
      this.playNoiseBurst(0.11, 1400, 0.24);
    } else if (tier === "matsutake") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(210, t);
      osc.frequency.exponentialRampToValueAtTime(36, t + 0.28);
      gain.gain.setValueAtTime(0.5, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.3);
      osc.start(t);
      osc.stop(t + 0.31);
      this.playNoiseBurst(0.22, 620, 0.34);
    } else {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(28, t + 0.42);
      gain.gain.setValueAtTime(0.55, t);
      gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.45);
      osc.start(t);
      osc.stop(t + 0.46);
      this.playNoiseBurst(0.34, 480, 0.44);
    }
  }
  playEnokiShot() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(780 + Math.random() * 140, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.045);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.05);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.055);
  }
  playBombDeploy() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.14);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.15);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.16);
  }
  playBombExplode() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(26, t + 0.48);
    gain.gain.setValueAtTime(0.6, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.5);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.52);
    this.playNoiseBurst(0.42, 420, 0.48);
  }
  playVoxelShatter(scale = 1) {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    if (t - this.lastVoxelSoundTime < 0.045) return;
    this.lastVoxelSoundTime = t;
    this.playNoiseBurst(0.09 * scale, 1200 + Math.random() * 500, Math.min(0.28, 0.18 * scale));
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "square";
    const baseFreq = 260 + Math.random() * 190;
    osc.frequency.setValueAtTime(baseFreq, t);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, t + 0.06);
    gain.gain.setValueAtTime(0.11, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.07);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.075);
  }
  playTreeFall() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.24);
    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.26);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.27);
    this.playNoiseBurst(0.18, 700, 0.22);
  }
  playEnemyExplode(isBoss = false) {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const dur = isBoss ? 0.9 : 0.38;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(isBoss ? 120 : 180, t);
    osc.frequency.exponentialRampToValueAtTime(24, t + dur);
    gain.gain.setValueAtTime(isBoss ? 0.65 : 0.44, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    this.playNoiseBurst(dur * 0.9, isBoss ? 360 : 540, isBoss ? 0.55 : 0.36);
  }
  playSporePickup() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(1040, t + 0.09);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.1);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.11);
  }
  playEvolution(isMax) {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const notes = isMax ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isMax ? "sawtooth" : "triangle";
      const st = t + idx * 0.065;
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(isMax ? 0.2 : 0.18, st);
      gain.gain.exponentialRampToValueAtTime(1e-3, st + (isMax ? 0.32 : 0.2));
      osc.connect(gain);
      gain.connect(out);
      osc.start(st);
      osc.stop(st + (isMax ? 0.34 : 0.22));
    });
  }
  playCountdown(isGo) {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isGo ? "triangle" : "sine";
    osc.frequency.setValueAtTime(isGo ? 880 : 440, t);
    if (isGo) {
      osc.frequency.setValueAtTime(1174.66, t + 0.08);
    }
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + (isGo ? 0.35 : 0.18));
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + (isGo ? 0.37 : 0.2));
  }
  playPlayerHit() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.2);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.21);
    this.playNoiseBurst(0.14, 500, 0.25);
  }
  playUiClick() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.05);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.06);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.065);
  }
  playTitleBoom() {
    this.playCannon("matsutake");
    setTimeout(() => this.playTreeFall(), 90);
  }
  playUfoTelegraph() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(1480, t + 0.36);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.38);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.4);
  }
  playUfoLaser() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.34);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.36);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.38);
    this.playNoiseBurst(0.24, 1800, 0.2);
  }
  playPartBreak() {
    const io = this.getCtxAndOut();
    if (!io) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.52);
    gain.gain.setValueAtTime(0.56, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.55);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + 0.57);
    this.playNoiseBurst(0.42, 650, 0.44);
  }
  playNoiseBurst(duration, filterFreq, volume) {
    const io = this.getCtxAndOut();
    if (!io || !this.noiseBuffer) return;
    const { ctx, out } = io;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(filterFreq, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(1e-3, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(t);
    src.stop(t + duration + 0.01);
  }
};

// src/enemies.ts
import * as THREE2 from "three";

// src/world.ts
import * as THREE from "three";
var ARENA_RADIUS = 129;
var MAX_WORLD_VOXELS = 3600;
var ForestWorld = class {
  props = [];
  opaqueMesh;
  fadedMesh;
  sunLight;
  cloudsGroup;
  initialTreeCount = 0;
  remainingTreeCount = 0;
  voxelCursor = 0;
  dummy = new THREE.Object3D();
  zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
  tmpColor = new THREE.Color();
  constructor(scene, textures) {
    const skyGeo = new THREE.SphereGeometry(360, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: new THREE.Color("#2b8ff0") },
        uHorizon: { value: new THREE.Color("#c8ecff") },
        uGround: { value: new THREE.Color("#6db85a") }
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
        uniform vec3 uHorizon;
        uniform vec3 uGround;
        varying vec3 vDir;
        void main() {
          float h = clamp(vDir.y, -1.0, 1.0);
          vec3 col = h >= 0.0
            ? mix(uHorizon, uZenith, pow(max(h, 0.0001), 0.52))
            : mix(uHorizon, uGround, pow(max(-h, 0.0001), 0.4));
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `
    });
    scene.add(new THREE.Mesh(skyGeo, skyMat));
    scene.fog = new THREE.Fog("#c6ebff", 95, 285);
    const hemi = new THREE.HemisphereLight(14283519, 4946490, 1.35);
    scene.add(hemi);
    this.sunLight = new THREE.DirectionalLight(16774876, 2.35);
    this.sunLight.position.set(36, 58, 28);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 140;
    const d = 34;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -6e-4;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);
    const fillLight = new THREE.DirectionalLight(10410495, 0.55);
    fillLight.position.set(-40, 26, -32);
    scene.add(fillLight);
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS + 64, 56);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshLambertMaterial({ map: textures.forestGround });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.receiveShadow = true;
    scene.add(ground);
    const pathGeo = new THREE.RingGeometry(15, 19.5, 40);
    pathGeo.rotateX(-Math.PI / 2);
    const pathMat = new THREE.MeshLambertMaterial({
      color: 12754536,
      transparent: true,
      opacity: 0.42,
      depthWrite: false
    });
    const pathMesh = new THREE.Mesh(pathGeo, pathMat);
    pathMesh.position.y = 0.02;
    scene.add(pathMesh);
    this.buildDistantHorizon(scene);
    this.cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshLambertMaterial({ color: 16777215 });
    const cloudGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 20; i++) {
      const ang = i / 20 * Math.PI * 2 + i % 3 * 0.2;
      const dist = 96 + i % 4 * 34;
      const cg = new THREE.Group();
      cg.position.set(Math.cos(ang) * dist, 38 + i % 3 * 9, Math.sin(ang) * dist);
      const parts = [
        [0, 0, 0, 12, 3.2, 6.5],
        [-5, 1.2, 0.5, 7, 2.8, 5],
        [5.2, 0.8, -0.5, 6.5, 2.5, 4.8]
      ];
      for (const [x, y, z, w, h, dz] of parts) {
        const m = new THREE.Mesh(cloudGeo, cloudMat);
        m.position.set(x, y, z);
        m.scale.set(w, h, dz);
        cg.add(m);
      }
      cg.rotation.y = ang;
      this.cloudsGroup.add(cg);
    }
    scene.add(this.cloudsGroup);
    const voxGeo = new THREE.BoxGeometry(1, 1, 1);
    const opaqueMat = new THREE.MeshLambertMaterial({ color: 16777215 });
    const fadedMat = new THREE.MeshLambertMaterial({
      color: 16777215,
      transparent: true,
      opacity: 0.26,
      depthWrite: false
    });
    this.opaqueMesh = new THREE.InstancedMesh(voxGeo, opaqueMat, MAX_WORLD_VOXELS);
    this.opaqueMesh.castShadow = true;
    this.opaqueMesh.receiveShadow = true;
    this.opaqueMesh.frustumCulled = false;
    this.fadedMesh = new THREE.InstancedMesh(voxGeo, fadedMat, MAX_WORLD_VOXELS);
    this.fadedMesh.castShadow = false;
    this.fadedMesh.receiveShadow = false;
    this.fadedMesh.frustumCulled = false;
    for (let i = 0; i < MAX_WORLD_VOXELS; i++) {
      this.opaqueMesh.setMatrixAt(i, this.zeroMatrix);
      this.opaqueMesh.setColorAt(i, this.tmpColor.setHex(16777215));
      this.fadedMesh.setMatrixAt(i, this.zeroMatrix);
      this.fadedMesh.setColorAt(i, this.tmpColor.setHex(16777215));
    }
    this.opaqueMesh.instanceMatrix.needsUpdate = true;
    this.fadedMesh.instanceMatrix.needsUpdate = true;
    if (this.opaqueMesh.instanceColor) this.opaqueMesh.instanceColor.needsUpdate = true;
    if (this.fadedMesh.instanceColor) this.fadedMesh.instanceColor.needsUpdate = true;
    scene.add(this.opaqueMesh);
    scene.add(this.fadedMesh);
    this.populateForest();
  }
  buildDistantHorizon(scene) {
    const hillGeo = new THREE.ConeGeometry(1, 1, 5);
    const hillMat = new THREE.MeshLambertMaterial({ color: 16777215 });
    const hills = new THREE.InstancedMesh(hillGeo, hillMat, 64);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    for (let i = 0; i < 64; i++) {
      const ang = i / 64 * Math.PI * 2;
      const r = ARENA_RADIUS + 26 + i % 3 * 18;
      const h = 18 + i % 5 * 7.5;
      const w = 18 + i % 4 * 6;
      dummy.position.set(Math.cos(ang) * r, h * 0.45, Math.sin(ang) * r);
      dummy.rotation.y = i * 0.7;
      dummy.scale.set(w, h, w);
      dummy.updateMatrix();
      hills.setMatrixAt(i, dummy.matrix);
      col.setHex(i % 2 === 0 ? 6465654 : 5411949);
      hills.setColorAt(i, col);
    }
    hills.instanceMatrix.needsUpdate = true;
    if (hills.instanceColor) hills.instanceColor.needsUpdate = true;
    scene.add(hills);
    const postGeo = new THREE.BoxGeometry(0.95, 2.4, 0.95);
    const postMat = new THREE.MeshLambertMaterial({ color: 7293482 });
    const posts = new THREE.InstancedMesh(postGeo, postMat, 52);
    for (let i = 0; i < 52; i++) {
      const ang = i / 52 * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * ARENA_RADIUS, 1.2, Math.sin(ang) * ARENA_RADIUS);
      dummy.rotation.set(0, -ang, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    scene.add(posts);
  }
  populateForest() {
    this.props.length = 0;
    this.voxelCursor = 0;
    this.initialTreeCount = 0;
    this.remainingTreeCount = 0;
    for (let i = 0; i < MAX_WORLD_VOXELS; i++) {
      this.opaqueMesh.setMatrixAt(i, this.zeroMatrix);
      this.fadedMesh.setMatrixAt(i, this.zeroMatrix);
    }
    let seed = 4219;
    const rand = () => {
      seed = seed * 16807 % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const occupied = [
      { x: 0, z: 0, r: 12.5 }
      // Clear spawn meadow for tank + camera sightline
    ];
    const titleTreeCoords = [
      [-6.5, 13.5],
      [0.5, 15.5],
      [7.2, 13],
      [-3.5, 20.5],
      [4.8, 21],
      [-10.5, 18],
      [11, 18.5]
    ];
    for (const [tx, tz] of titleTreeCoords) {
      this.createTree(tx, tz, 0.95 + rand() * 0.25, true);
      occupied.push({ x: tx, z: tz, r: 4.5 });
    }
    for (let i = 0; i < 10; i++) {
      const ang = i / 10 * Math.PI * 2 + 0.35;
      const dist = 38 + rand() * 54;
      const cx = Math.cos(ang) * dist;
      const cz = Math.sin(ang) * dist;
      if (occupied.every((o) => Math.hypot(cx - o.x, cz - o.z) > o.r + 6.8)) {
        this.createCabin(cx, cz);
        occupied.push({ x: cx, z: cz, r: 6.8 });
      }
    }
    for (let i = 0; i < 30; i++) {
      for (let tries = 0; tries < 22; tries++) {
        const ang = rand() * Math.PI * 2;
        const dist = 17 + rand() * (ARENA_RADIUS - 24);
        const rx = Math.cos(ang) * dist;
        const rz = Math.sin(ang) * dist;
        if (occupied.every((o) => Math.hypot(rx - o.x, rz - o.z) > o.r + 4.2)) {
          this.createRock(rx, rz, 0.85 + rand() * 0.45);
          occupied.push({ x: rx, z: rz, r: 4.2 });
          break;
        }
      }
    }
    for (let i = 0; i < 94; i++) {
      for (let tries = 0; tries < 26; tries++) {
        const ang = rand() * Math.PI * 2;
        const t = Math.sqrt(rand());
        const dist = 16 + t * (ARENA_RADIUS - 22);
        const tx = Math.cos(ang) * dist;
        const tz = Math.sin(ang) * dist;
        if (occupied.every((o) => Math.hypot(tx - o.x, tz - o.z) > o.r + 5)) {
          this.createTree(tx, tz, 0.85 + rand() * 0.4, false);
          occupied.push({ x: tx, z: tz, r: 5 });
          break;
        }
      }
    }
    this.opaqueMesh.instanceMatrix.needsUpdate = true;
    this.fadedMesh.instanceMatrix.needsUpdate = true;
    if (this.opaqueMesh.instanceColor) this.opaqueMesh.instanceColor.needsUpdate = true;
    if (this.fadedMesh.instanceColor) this.fadedMesh.instanceColor.needsUpdate = true;
  }
  pushVoxel(prop, wx, wy, wz, sx, sy, sz, colorHex, isTrunk) {
    if (this.voxelCursor >= MAX_WORLD_VOXELS) return;
    const idx = this.voxelCursor++;
    const v = {
      instanceIndex: idx,
      wx,
      wy,
      wz,
      sx,
      sy,
      sz,
      colorHex,
      isTrunk,
      intact: true
    };
    prop.voxels.push(v);
    prop.intactCount++;
    prop.initialCount++;
    this.dummy.position.set(wx, wy, wz);
    this.dummy.rotation.set(0, 0, 0);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    this.opaqueMesh.setMatrixAt(idx, this.dummy.matrix);
    this.opaqueMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
    this.fadedMesh.setMatrixAt(idx, this.zeroMatrix);
    this.fadedMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
  }
  createTree(x, z, scale, isTitleProp) {
    const prop = {
      id: this.props.length,
      kind: "tree",
      x,
      z,
      radius: 1.5 * scale,
      height: 7.4 * scale,
      alive: true,
      isTitleProp,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0
    };
    const barkColors = [7227174, 6044189, 8015916];
    const leafPalettes = [
      [3972415, 5421128, 7655253, 3046708],
      [4958268, 6800459, 9099611, 3506736],
      [4430923, 6075740, 9556318, 3110201]
    ];
    const pal = leafPalettes[prop.id % leafPalettes.length];
    for (let ty = 0; ty < 4; ty++) {
      this.pushVoxel(
        prop,
        x,
        (0.55 + ty * 1.05) * scale,
        z,
        1.05 * scale,
        1.08 * scale,
        1.05 * scale,
        barkColors[ty % barkColors.length],
        true
      );
    }
    const canopyOffsets = [
      // Lower wide crown
      [-1.3, 4.4, 0, 1.45],
      [1.3, 4.4, 0, 1.45],
      [0, 4.4, -1.3, 1.45],
      [0, 4.4, 1.3, 1.45],
      [-1, 4.5, -1, 1.35],
      [1, 4.5, -1, 1.35],
      [-1, 4.5, 1, 1.35],
      [1, 4.5, 1, 1.35],
      // Mid crown
      [-0.85, 5.65, 0, 1.45],
      [0.85, 5.65, 0, 1.45],
      [0, 5.65, -0.85, 1.45],
      [0, 5.65, 0.85, 1.45],
      [0, 5.7, 0, 1.55],
      // Top tuft
      [0, 6.8, 0, 1.35]
    ];
    canopyOffsets.forEach(([ox, oy, oz, sz], idx) => {
      this.pushVoxel(
        prop,
        x + ox * scale,
        oy * scale,
        z + oz * scale,
        sz * scale,
        sz * 0.9 * scale,
        sz * scale,
        pal[idx % pal.length],
        false
      );
    });
    this.props.push(prop);
    this.initialTreeCount++;
    this.remainingTreeCount++;
  }
  createRock(x, z, scale) {
    const prop = {
      id: this.props.length,
      kind: "rock",
      x,
      z,
      radius: 2 * scale,
      height: 2.6 * scale,
      alive: true,
      isTitleProp: false,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0
    };
    const blocks = [
      [0, 0.7, 0, 2.2, 1.4, 2, 9147292],
      [-1, 0.55, 0.6, 1.3, 1.1, 1.3, 7765896],
      [1.05, 0.5, -0.5, 1.2, 1, 1.3, 10134187],
      [0.2, 1.65, -0.1, 1.4, 0.95, 1.3, 8818584],
      [-0.2, 2.15, 0.1, 1, 0.35, 0.9, 6203460]
      // mossy cap
    ];
    for (const [ox, oy, oz, sx, sy, sz, col] of blocks) {
      this.pushVoxel(
        prop,
        x + ox * scale,
        oy * scale,
        z + oz * scale,
        sx * scale,
        sy * scale,
        sz * scale,
        col,
        false
      );
    }
    this.props.push(prop);
  }
  createCabin(x, z) {
    const prop = {
      id: this.props.length,
      kind: "cabin",
      x,
      z,
      radius: 3.1,
      height: 5.2,
      alive: true,
      isTitleProp: false,
      faded: false,
      voxels: [],
      intactCount: 0,
      initialCount: 0
    };
    const wallCol = 12946771;
    const darkWood = 8080420;
    const roofCol = 13191995;
    const windowCol = 16773286;
    for (let y = 0; y < 2; y++) {
      const wy = 0.75 + y * 1.4;
      for (let gx = -1; gx <= 1; gx++) {
        this.pushVoxel(prop, x + gx * 1.4, wy, z - 1.5, 1.38, 1.38, 0.85, y === 1 && gx === 0 ? windowCol : wallCol, false);
        this.pushVoxel(prop, x + gx * 1.4, wy, z + 1.5, 1.38, 1.38, 0.85, y === 0 && gx === 0 ? darkWood : wallCol, false);
      }
      this.pushVoxel(prop, x - 1.9, wy, z, 0.85, 1.38, 2.2, wallCol, false);
      this.pushVoxel(prop, x + 1.9, wy, z, 0.85, 1.38, 2.2, wallCol, false);
    }
    for (let gx = -1; gx <= 1; gx++) {
      this.pushVoxel(prop, x + gx * 1.55, 3.3, z - 1.15, 1.58, 0.75, 1.75, roofCol, false);
      this.pushVoxel(prop, x + gx * 1.55, 3.3, z + 1.15, 1.58, 0.75, 1.75, roofCol, false);
      this.pushVoxel(prop, x + gx * 1.5, 4.05, z, 1.55, 0.85, 1.7, 11680814, false);
    }
    this.pushVoxel(prop, x + 1.3, 4.7, z - 0.6, 0.8, 1.2, 0.8, 8159882, false);
    this.props.push(prop);
  }
  getForestRate() {
    if (this.initialTreeCount <= 0) return 0;
    return Math.round(this.remainingTreeCount / this.initialTreeCount * 100);
  }
  /**
   * Damages props near impactPoint: peels off voxels nearest to impactPoint first,
   * launches bouncing voxels, and collapses trees with rolling logs!
   * Returns { hitProp, destroyedTree }.
   */
  damagePropsAt(impactPoint, radius, destruction) {
    let hitAny = false;
    let destroyedTree = false;
    let meshDirty = false;
    for (const prop of this.props) {
      if (!prop.alive) continue;
      const distXZ = Math.hypot(prop.x - impactPoint.x, prop.z - impactPoint.z);
      if (distXZ > prop.radius + radius + 1.1) continue;
      let peeledHere = 0;
      let trunkBroken = false;
      for (const v of prop.voxels) {
        if (!v.intact) continue;
        const d = Math.hypot(v.wx - impactPoint.x, v.wy - impactPoint.y, v.wz - impactPoint.z);
        if (d <= radius + Math.max(v.sx, v.sy) * 0.75) {
          v.intact = false;
          prop.intactCount--;
          peeledHere++;
          if (v.isTrunk) trunkBroken = true;
          this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          meshDirty = true;
          destruction.spawnVoxel(
            v.wx,
            v.wy,
            v.wz,
            v.colorHex,
            Math.min(0.85, (v.sx + v.sy) * 0.34),
            impactPoint,
            1.1
          );
        }
      }
      if (peeledHere > 0) {
        hitAny = true;
        const ratio = prop.intactCount / Math.max(1, prop.initialCount);
        const shouldCollapse = prop.kind === "tree" && (trunkBroken || ratio < 0.65) || prop.kind !== "tree" && ratio < 0.45;
        if (shouldCollapse) {
          prop.alive = false;
          for (const v of prop.voxels) {
            if (!v.intact) continue;
            v.intact = false;
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            meshDirty = true;
            destruction.spawnVoxel(
              v.wx,
              v.wy,
              v.wz,
              v.colorHex,
              Math.min(0.82, (v.sx + v.sy) * 0.32),
              impactPoint,
              1.15
            );
          }
          if (prop.kind === "tree") {
            this.remainingTreeCount = Math.max(0, this.remainingTreeCount - 1);
            destroyedTree = true;
            const pushX = prop.x - impactPoint.x + (Math.random() - 0.5) * 1.5;
            const pushZ = prop.z - impactPoint.z + (Math.random() - 0.5) * 1.5;
            destruction.spawnRollingLog(prop.x, 1.6, prop.z, pushX, pushZ, 1);
            destruction.spawnRollingLog(prop.x + 0.4, 3, prop.z - 0.3, -pushZ * 0.6 + pushX, pushX * 0.6 + pushZ, 0.85);
          }
        }
      }
    }
    if (meshDirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }
    return { hitAny, destroyedTree };
  }
  /**
   * Used by Title Screen comedy to blow up trees behind the tank and restore them cleanly.
   */
  explodeTitleTrees(destruction, batchIndex) {
    const titleTrees = this.props.filter((p) => p.isTitleProp && p.alive);
    if (titleTrees.length === 0) return;
    const count = batchIndex === 0 ? 3 : titleTrees.length;
    for (let i = 0; i < Math.min(count, titleTrees.length); i++) {
      const t = titleTrees[i];
      this.damagePropsAt(new THREE.Vector3(t.x, 2, t.z), 4.2, destruction);
    }
  }
  restoreTitleTrees() {
    let dirty = false;
    for (const prop of this.props) {
      if (!prop.isTitleProp || prop.alive) continue;
      prop.alive = true;
      prop.intactCount = prop.initialCount;
      this.remainingTreeCount = Math.min(this.initialTreeCount, this.remainingTreeCount + 1);
      for (const v of prop.voxels) {
        v.intact = true;
        this.dummy.position.set(v.wx, v.wy, v.wz);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.set(v.sx, v.sy, v.sz);
        this.dummy.updateMatrix();
        this.opaqueMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
        this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
        dirty = true;
      }
    }
    if (dirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }
  }
  /**
   * Automatically fades props between cameraPos and targetPos so the tank is never occluded.
   */
  updateCameraOcclusion(cameraPos, targetPos) {
    const segX = targetPos.x - cameraPos.x;
    const segZ = targetPos.z - cameraPos.z;
    const segLenSq = segX * segX + segZ * segZ;
    if (segLenSq < 0.01) return;
    let dirty = false;
    for (const prop of this.props) {
      if (!prop.alive) continue;
      const px = prop.x - cameraPos.x;
      const pz = prop.z - cameraPos.z;
      const t = (px * segX + pz * segZ) / segLenSq;
      let shouldFade = false;
      if (t > 0.05 && t < 0.96) {
        const closestX = cameraPos.x + segX * t;
        const closestZ = cameraPos.z + segZ * t;
        const dist = Math.hypot(prop.x - closestX, prop.z - closestZ);
        if (dist < prop.radius + 2.6) {
          shouldFade = true;
        }
      }
      if (shouldFade !== prop.faded) {
        prop.faded = shouldFade;
        dirty = true;
        for (const v of prop.voxels) {
          if (!v.intact) continue;
          this.dummy.position.set(v.wx, v.wy, v.wz);
          this.dummy.rotation.set(0, 0, 0);
          this.dummy.scale.set(v.sx, v.sy, v.sz);
          this.dummy.updateMatrix();
          if (shouldFade) {
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
          } else {
            this.opaqueMesh.setMatrixAt(v.instanceIndex, this.dummy.matrix);
            this.fadedMesh.setMatrixAt(v.instanceIndex, this.zeroMatrix);
          }
        }
      }
    }
    if (dirty) {
      this.opaqueMesh.instanceMatrix.needsUpdate = true;
      this.fadedMesh.instanceMatrix.needsUpdate = true;
    }
  }
  findNearestTree(x, z) {
    let best = null;
    let bestD = Infinity;
    for (const p of this.props) {
      if (!p.alive || p.kind !== "tree") continue;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }
  update(dt, focusPos) {
    this.sunLight.position.set(focusPos.x + 34, 56, focusPos.z + 26);
    this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
    this.sunLight.target.updateMatrixWorld();
    this.cloudsGroup.rotation.y += dt * 8e-3;
  }
};

// src/enemies.ts
var MAX_ENEMY_VOXELS = 2600;
var EnemyManager = class {
  enemies = [];
  voxelMesh;
  extrasRoot;
  fxRoot;
  nextId = 1;
  textures;
  dummy = new THREE2.Object3D();
  zeroMatrix = new THREE2.Matrix4().makeScale(0, 0, 0);
  tmpColor = new THREE2.Color();
  tmpVec = new THREE2.Vector3();
  tmpVec2 = new THREE2.Vector3();
  upVec = new THREE2.Vector3(0, 1, 0);
  tmpQuat = new THREE2.Quaternion();
  // Shared geometries/materials for UFO telegraph & laser
  unitCylGeo = new THREE2.CylinderGeometry(1, 1, 1, 10, 1, true);
  ringGeo = new THREE2.RingGeometry(0.68, 1, 24);
  telegraphMat = new THREE2.MeshBasicMaterial({
    color: 16722517,
    transparent: true,
    opacity: 0.72,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  laserBeamMat = new THREE2.MeshBasicMaterial({
    color: 3929599,
    transparent: true,
    opacity: 0.92,
    side: THREE2.DoubleSide,
    depthWrite: false
  });
  constructor(scene, textures) {
    this.textures = textures;
    this.ringGeo.rotateX(-Math.PI / 2);
    this.extrasRoot = new THREE2.Group();
    scene.add(this.extrasRoot);
    this.fxRoot = new THREE2.Group();
    scene.add(this.fxRoot);
    const boxGeo = new THREE2.BoxGeometry(1, 1, 1);
    const boxMat = new THREE2.MeshLambertMaterial({ color: 16777215 });
    this.voxelMesh = new THREE2.InstancedMesh(boxGeo, boxMat, MAX_ENEMY_VOXELS);
    this.voxelMesh.instanceMatrix.setUsage(THREE2.DynamicDrawUsage);
    this.voxelMesh.castShadow = true;
    this.voxelMesh.receiveShadow = true;
    this.voxelMesh.frustumCulled = false;
    for (let i = 0; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
      this.voxelMesh.setColorAt(i, this.tmpColor.setHex(16777215));
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;
    scene.add(this.voxelMesh);
  }
  clear() {
    for (const e of this.enemies) {
      this.cleanupEnemyVisuals(e);
    }
    this.enemies.length = 0;
    for (let i = 0; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
  }
  cleanupEnemyVisuals(e) {
    this.extrasRoot.remove(e.extraGroup);
    if (e.telegraphMesh) this.fxRoot.remove(e.telegraphMesh);
    if (e.telegraphRing) this.fxRoot.remove(e.telegraphRing);
    if (e.laserBeamMesh) this.fxRoot.remove(e.laserBeamMesh);
  }
  spawnEnemy(kind, x, z) {
    const extraGroup = new THREE2.Group();
    const spinParts = [];
    const voxels = [];
    let hp = 40;
    let radius = 2;
    let height = 2.6;
    let speed = 7.5;
    let isFlying = false;
    let scoreValue = 200;
    let sporeValue = 16;
    let bossParts;
    if (kind === "logging_tank") {
      hp = 68;
      radius = 2.4;
      height = 2.6;
      speed = 6.8;
      scoreValue = 300;
      sporeValue = 22;
      this.buildLoggingTankVoxels(voxels, extraGroup, spinParts);
    } else if (kind === "armored_car") {
      hp = 46;
      radius = 2;
      height = 2.3;
      speed = 11.2;
      scoreValue = 240;
      sporeValue = 18;
      this.buildArmoredCarVoxels(voxels, extraGroup, spinParts);
    } else if (kind === "helicopter") {
      hp = 38;
      radius = 2.2;
      height = 2.2;
      speed = 12.2;
      isFlying = true;
      scoreValue = 320;
      sporeValue = 22;
      this.buildHelicopterVoxels(voxels, extraGroup, spinParts);
    } else if (kind === "ufo") {
      hp = 52;
      radius = 2.55;
      height = 1.9;
      speed = 11;
      isFlying = true;
      scoreValue = 420;
      sporeValue = 26;
      this.buildUfoVoxels(voxels, extraGroup, spinParts);
    } else {
      hp = 360;
      radius = 5.4;
      height = 12.4;
      speed = 6;
      scoreValue = 4e3;
      sporeValue = 50;
      bossParts = this.buildBipedalBossVoxels(voxels, extraGroup, spinParts);
    }
    const startY = kind === "ufo" ? 11.5 + Math.random() * 3.5 : kind === "helicopter" ? 8.8 + Math.random() * 2.8 : 0;
    const pos = new THREE2.Vector3(x, startY, z);
    extraGroup.position.copy(pos);
    this.extrasRoot.add(extraGroup);
    const entity = {
      id: this.nextId++,
      kind,
      pos,
      yaw: Math.atan2(-x, -z),
      hp,
      maxHp: hp,
      radius,
      height,
      speed,
      baseSpeed: speed,
      alive: true,
      isFlying,
      fireCooldown: 1.5 + Math.random() * 1.4,
      secondaryCooldown: 2.2 + Math.random() * 1.2,
      chopCooldown: 0.4,
      aiTimer: Math.random() * 3,
      walkPhase: 0,
      targetTreeId: null,
      voxels,
      extraGroup,
      spinParts,
      scoreValue,
      sporeValue,
      hitFlash: 0,
      bossParts
    };
    if (kind === "ufo") {
      const telegraphMesh = new THREE2.Mesh(this.unitCylGeo, this.telegraphMat);
      telegraphMesh.visible = false;
      this.fxRoot.add(telegraphMesh);
      const telegraphRing = new THREE2.Mesh(this.ringGeo, this.telegraphMat);
      telegraphRing.visible = false;
      this.fxRoot.add(telegraphRing);
      const laserBeamMesh = new THREE2.Mesh(this.unitCylGeo, this.laserBeamMat);
      laserBeamMesh.visible = false;
      this.fxRoot.add(laserBeamMesh);
      entity.laserState = "cooldown";
      entity.laserTimer = 2 + Math.random() * 2;
      entity.laserTarget = new THREE2.Vector3();
      entity.laserDidHitPlayer = false;
      entity.telegraphMesh = telegraphMesh;
      entity.telegraphRing = telegraphRing;
      entity.laserBeamMesh = laserBeamMesh;
    }
    this.enemies.push(entity);
    return entity;
  }
  buildLoggingTankVoxels(voxels, extraGroup, spinParts) {
    const coreCol = 3882821;
    const yellowCol = 15906565;
    const darkCol = 2500651;
    const redCol = 14235689;
    voxels.push({ lx: 0, ly: 1, lz: 0, sx: 1.8, sy: 1, sz: 2.6, colorHex: coreCol, isArmor: false, intact: true });
    for (const sx of [-1.35, 1.35]) {
      for (let gz = -1.2; gz <= 1.2; gz += 0.8) {
        voxels.push({ lx: sx, ly: 0.45, lz: gz, sx: 0.55, sy: 0.85, sz: 0.72, colorHex: darkCol, isArmor: true, intact: true });
      }
    }
    for (let gx = -1; gx <= 1; gx++) {
      for (let gz = -1; gz <= 1; gz++) {
        voxels.push({
          lx: gx * 0.85,
          ly: 1.55,
          lz: gz * 1.05,
          sx: 0.82,
          sy: 0.62,
          sz: 0.98,
          colorHex: (gx + gz) % 2 === 0 ? yellowCol : 14260996,
          isArmor: true,
          intact: true
        });
      }
    }
    voxels.push({ lx: 0, ly: 2.25, lz: 0.25, sx: 1.4, sy: 0.85, sz: 1.35, colorHex: yellowCol, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 2.35, lz: -0.45, sx: 1.1, sy: 0.42, sz: 0.2, colorHex: redCol, isArmor: true, intact: true });
    voxels.push({ lx: 0.65, ly: 2.7, lz: 0.9, sx: 0.35, sy: 1.1, sz: 0.35, colorHex: darkCol, isArmor: true, intact: true });
    const sawMat = new THREE2.MeshStandardMaterial({ color: 13620958, metalness: 0.7, roughness: 0.3 });
    const saw = new THREE2.Mesh(new THREE2.CylinderGeometry(1.15, 1.15, 0.14, 12), sawMat);
    saw.position.set(0, 0.85, -2.15);
    extraGroup.add(saw);
    spinParts.push(saw);
  }
  buildArmoredCarVoxels(voxels, extraGroup, spinParts) {
    const slate = 6055536;
    const olive = 7043663;
    const dark = 2435632;
    const orange = 15891734;
    voxels.push({ lx: 0, ly: 0.95, lz: 0, sx: 1.5, sy: 0.85, sz: 2.8, colorHex: dark, isArmor: false, intact: true });
    for (const sx of [-1.1, 1.1]) {
      for (const gz of [-1.15, 0, 1.15]) {
        voxels.push({ lx: sx, ly: 0.48, lz: gz, sx: 0.42, sy: 0.86, sz: 0.82, colorHex: 1908772, isArmor: true, intact: true });
      }
    }
    for (let gz = -1; gz <= 1; gz++) {
      voxels.push({ lx: -0.65, ly: 1.38, lz: gz * 0.95, sx: 0.65, sy: 0.65, sz: 0.9, colorHex: olive, isArmor: true, intact: true });
      voxels.push({ lx: 0.65, ly: 1.38, lz: gz * 0.95, sx: 0.65, sy: 0.65, sz: 0.9, colorHex: slate, isArmor: true, intact: true });
    }
    voxels.push({ lx: 0, ly: 1.15, lz: -1.6, sx: 1.75, sy: 0.5, sz: 0.35, colorHex: orange, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 1.92, lz: 0.1, sx: 1.15, sy: 0.62, sz: 1.15, colorHex: slate, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 1.98, lz: -0.52, sx: 0.86, sy: 0.28, sz: 0.16, colorHex: 16726843, isArmor: true, intact: true });
    const gunMat = new THREE2.MeshStandardMaterial({ color: 3356992, metalness: 0.6, roughness: 0.35 });
    const gun = new THREE2.Mesh(new THREE2.CylinderGeometry(0.11, 0.13, 1.5, 8), gunMat);
    gun.rotation.x = Math.PI / 2;
    gun.position.set(0, 2.02, -1.25);
    extraGroup.add(gun);
    spinParts.push(gun);
  }
  buildHelicopterVoxels(voxels, extraGroup, spinParts) {
    const bodyCol = 3951449;
    const accent = 15906565;
    const glass = 5691647;
    const dark = 2238512;
    voxels.push({ lx: 0, ly: 0, lz: 0, sx: 1.35, sy: 1.05, sz: 2.1, colorHex: bodyCol, isArmor: false, intact: true });
    voxels.push({ lx: 0, ly: -0.05, lz: -1.35, sx: 1.15, sy: 0.82, sz: 0.9, colorHex: glass, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 0.58, lz: -0.1, sx: 1, sy: 0.42, sz: 1.4, colorHex: accent, isArmor: true, intact: true });
    voxels.push({ lx: -1.2, ly: -0.18, lz: -0.2, sx: 0.85, sy: 0.45, sz: 1.15, colorHex: dark, isArmor: true, intact: true });
    voxels.push({ lx: 1.2, ly: -0.18, lz: -0.2, sx: 0.85, sy: 0.45, sz: 1.15, colorHex: dark, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 0.12, lz: 1.75, sx: 0.48, sy: 0.46, sz: 1.7, colorHex: bodyCol, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: 0.58, lz: 2.55, sx: 0.25, sy: 1.15, sz: 0.62, colorHex: accent, isArmor: true, intact: true });
    const rotorMat = new THREE2.MeshBasicMaterial({ color: 15136767, transparent: true, opacity: 0.78 });
    const rotorGroup = new THREE2.Group();
    rotorGroup.position.set(0, 1.02, 0);
    const blade1 = new THREE2.Mesh(new THREE2.BoxGeometry(5.2, 0.08, 0.34), rotorMat);
    const blade2 = new THREE2.Mesh(new THREE2.BoxGeometry(0.34, 0.08, 5.2), rotorMat);
    rotorGroup.add(blade1, blade2);
    extraGroup.add(rotorGroup);
    spinParts.push(rotorGroup);
  }
  buildUfoVoxels(voxels, extraGroup, spinParts) {
    const silver = 13621734;
    const metal = 8294051;
    const domeCol = 6157055;
    const rimCol = 16728737;
    voxels.push({ lx: 0, ly: 0, lz: 0, sx: 2.2, sy: 0.75, sz: 2.2, colorHex: metal, isArmor: false, intact: true });
    voxels.push({ lx: 0, ly: 0.68, lz: 0, sx: 1.65, sy: 0.78, sz: 1.65, colorHex: domeCol, isArmor: true, intact: true });
    voxels.push({ lx: 0, ly: -0.58, lz: 0, sx: 1.05, sy: 0.45, sz: 1.05, colorHex: rimCol, isArmor: true, intact: true });
    for (let i = 0; i < 8; i++) {
      const ang = i / 8 * Math.PI * 2;
      const r = 1.95;
      voxels.push({
        lx: Math.cos(ang) * r,
        ly: 0,
        lz: Math.sin(ang) * r,
        sx: 1.15,
        sy: 0.55,
        sz: 1.15,
        colorHex: i % 2 === 0 ? silver : 10465476,
        isArmor: true,
        intact: true
      });
    }
    const ringGroup = new THREE2.Group();
    const lightMat = new THREE2.MeshBasicMaterial({ color: 16732856 });
    for (let i = 0; i < 6; i++) {
      const ang = i / 6 * Math.PI * 2;
      const bulb = new THREE2.Mesh(new THREE2.BoxGeometry(0.38, 0.38, 0.38), lightMat);
      bulb.position.set(Math.cos(ang) * 2.55, 0.05, Math.sin(ang) * 2.55);
      ringGroup.add(bulb);
    }
    extraGroup.add(ringGroup);
    spinParts.push(ringGroup);
  }
  /**
   * Builds Wave 5 Giant Bipedal Robot『森林開発株式会社』with 4 destructible parts:
   * - legs (walking bipedal legs)
   * - left_arm (rotary saw + heavy cannon)
   * - right_arm (triple missile/cannon pod)
   * - core (torso + glowing reactor + signboard; destroying core kills boss)
   */
  buildBipedalBossVoxels(voxels, extraGroup, spinParts) {
    const yellow = 16036864;
    const amber = 14256640;
    const dark = 2501168;
    const steel = 5199971;
    const red = 16722746;
    const coreGlow = 16742144;
    const leftArmExtras = [];
    const rightArmExtras = [];
    const legExtras = [];
    const coreExtras = [];
    for (const side of [-1, 1]) {
      const lxBase = side * 2.05;
      voxels.push({ lx: lxBase, ly: 0.55, lz: -0.35, sx: 1.9, sy: 1, sz: 2.7, colorHex: dark, isArmor: true, intact: true, part: "legs", legSide: side });
      voxels.push({ lx: lxBase, ly: 1.75, lz: 0.1, sx: 1.45, sy: 1.5, sz: 1.55, colorHex: yellow, isArmor: true, intact: true, part: "legs", legSide: side });
      voxels.push({ lx: lxBase, ly: 2.55, lz: -0.65, sx: 1.55, sy: 0.85, sz: 0.75, colorHex: amber, isArmor: true, intact: true, part: "legs", legSide: side });
      voxels.push({ lx: lxBase, ly: 3.45, lz: 0, sx: 1.55, sy: 1.55, sz: 1.65, colorHex: steel, isArmor: true, intact: true, part: "legs", legSide: side });
    }
    voxels.push({ lx: 0, ly: 4.35, lz: 0, sx: 4.4, sy: 1.05, sz: 2.4, colorHex: dark, isArmor: true, intact: true, part: "legs" });
    voxels.push({ lx: 0, ly: 6.9, lz: 0, sx: 3.8, sy: 3.4, sz: 2.8, colorHex: steel, isArmor: false, intact: true, part: "core" });
    voxels.push({ lx: 0, ly: 6.95, lz: -1.78, sx: 1.65, sy: 1.65, sz: 0.55, colorHex: red, isArmor: false, intact: true, part: "core" });
    voxels.push({ lx: 0, ly: 6.95, lz: -1.96, sx: 0.9, sy: 0.9, sz: 0.35, colorHex: coreGlow, isArmor: false, intact: true, part: "core" });
    for (let gx = -1; gx <= 1; gx++) {
      for (let gy = 0; gy < 3; gy++) {
        if (gx === 0 && gy === 1) continue;
        voxels.push({
          lx: gx * 1.55,
          ly: 5.55 + gy * 1.35,
          lz: -1.45,
          sx: 1.45,
          sy: 1.25,
          sz: 0.65,
          colorHex: (gx + gy) % 2 === 0 ? yellow : amber,
          isArmor: true,
          intact: true,
          part: "core"
        });
        voxels.push({
          lx: gx * 1.55,
          ly: 5.55 + gy * 1.35,
          lz: 1.45,
          sx: 1.45,
          sy: 1.25,
          sz: 0.65,
          colorHex: (gx + gy) % 2 === 0 ? amber : yellow,
          isArmor: true,
          intact: true,
          part: "core"
        });
      }
    }
    voxels.push({ lx: 0, ly: 9.45, lz: -0.2, sx: 2.6, sy: 1.4, sz: 2.2, colorHex: yellow, isArmor: true, intact: true, part: "core" });
    voxels.push({ lx: 0, ly: 9.55, lz: -1.35, sx: 2.1, sy: 0.52, sz: 0.25, colorHex: red, isArmor: true, intact: true, part: "core" });
    voxels.push({ lx: -1.9, ly: 9.8, lz: 1.35, sx: 0.72, sy: 2.2, sz: 0.72, colorHex: dark, isArmor: true, intact: true, part: "core" });
    voxels.push({ lx: 1.9, ly: 9.8, lz: 1.35, sx: 0.72, sy: 2.2, sz: 0.72, colorHex: dark, isArmor: true, intact: true, part: "core" });
    const signBoard = new THREE2.Mesh(
      new THREE2.BoxGeometry(6.8, 1.65, 0.36),
      [
        new THREE2.MeshLambertMaterial({ color: 2236962 }),
        new THREE2.MeshLambertMaterial({ color: 2236962 }),
        new THREE2.MeshLambertMaterial({ color: 2236962 }),
        new THREE2.MeshLambertMaterial({ color: 2236962 }),
        new THREE2.MeshLambertMaterial({ map: this.textures.bossSign }),
        new THREE2.MeshLambertMaterial({ map: this.textures.bossSign })
      ]
    );
    signBoard.position.set(0, 11.4, -0.2);
    extraGroup.add(signBoard);
    coreExtras.push(signBoard);
    voxels.push({ lx: -3.55, ly: 7.9, lz: 0, sx: 1.75, sy: 1.65, sz: 1.85, colorHex: yellow, isArmor: true, intact: true, part: "left_arm" });
    voxels.push({ lx: -4.1, ly: 6.45, lz: -0.4, sx: 1.35, sy: 1.6, sz: 1.45, colorHex: steel, isArmor: true, intact: true, part: "left_arm" });
    voxels.push({ lx: -4.25, ly: 5.4, lz: -1.5, sx: 1.45, sy: 1.35, sz: 2.1, colorHex: amber, isArmor: true, intact: true, part: "left_arm" });
    const sawMat = new THREE2.MeshStandardMaterial({ color: 14476008, metalness: 0.72, roughness: 0.28 });
    const leftSaw = new THREE2.Mesh(new THREE2.CylinderGeometry(1.85, 1.85, 0.22, 14), sawMat);
    leftSaw.position.set(-4.25, 5.4, -3.25);
    extraGroup.add(leftSaw);
    spinParts.push(leftSaw);
    leftArmExtras.push(leftSaw);
    voxels.push({ lx: 3.55, ly: 7.9, lz: 0, sx: 1.75, sy: 1.65, sz: 1.85, colorHex: yellow, isArmor: true, intact: true, part: "right_arm" });
    voxels.push({ lx: 4.1, ly: 6.45, lz: -0.4, sx: 1.35, sy: 1.6, sz: 1.45, colorHex: steel, isArmor: true, intact: true, part: "right_arm" });
    voxels.push({ lx: 4.25, ly: 5.5, lz: -1.45, sx: 1.65, sy: 1.55, sz: 2.3, colorHex: dark, isArmor: true, intact: true, part: "right_arm" });
    const cannonMat = new THREE2.MeshStandardMaterial({ map: this.textures.hazardMetal, roughness: 0.55 });
    const rightPod = new THREE2.Mesh(new THREE2.BoxGeometry(1.4, 1.35, 2.4), cannonMat);
    rightPod.position.set(4.25, 5.5, -2.95);
    extraGroup.add(rightPod);
    rightArmExtras.push(rightPod);
    return {
      left_arm: {
        name: "left_arm",
        label: "\u5DE6\u8155",
        hp: 140,
        maxHp: 140,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE2.Vector3(-4.15, 6.2, -1.2),
        hitRadius: 2.5,
        extraMeshes: leftArmExtras
      },
      right_arm: {
        name: "right_arm",
        label: "\u53F3\u8155",
        hp: 140,
        maxHp: 140,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE2.Vector3(4.15, 6.2, -1.2),
        hitRadius: 2.5,
        extraMeshes: rightArmExtras
      },
      legs: {
        name: "legs",
        label: "\u811A\u90E8",
        hp: 160,
        maxHp: 160,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE2.Vector3(0, 2.25, 0),
        hitRadius: 3.3,
        extraMeshes: legExtras
      },
      core: {
        name: "core",
        label: "\u80F4\u30B3\u30A2",
        hp: 360,
        maxHp: 360,
        destroyed: false,
        hitFlash: 0,
        localCenter: new THREE2.Vector3(0, 7.1, 0),
        hitRadius: 3.1,
        extraMeshes: coreExtras
      }
    };
  }
  getBossPartWorldCenter(boss, partName, out) {
    const part = boss.bossParts?.[partName];
    if (!part) return out.copy(boss.pos);
    const cos = Math.cos(boss.yaw);
    const sin = Math.sin(boss.yaw);
    const lc = part.localCenter;
    const dropY = boss.bossParts?.legs.destroyed ? -1.8 : 0;
    out.set(
      boss.pos.x + lc.x * cos - lc.z * sin,
      boss.pos.y + Math.max(0.8, lc.y + dropY),
      boss.pos.z + lc.x * sin + lc.z * cos
    );
    return out;
  }
  /**
   * Determines which specific intact part of the bipedal boss was struck by a projectile at `point`.
   */
  findHitBossPart(boss, point, extraRadius) {
    if (!boss.alive || !boss.bossParts) return null;
    const order = ["left_arm", "right_arm", "legs", "core"];
    let bestPart = null;
    let bestScore = Infinity;
    for (const partName of order) {
      const part = boss.bossParts[partName];
      if (part.destroyed) continue;
      this.getBossPartWorldCenter(boss, partName, this.tmpVec);
      const d = point.distanceTo(this.tmpVec);
      const threshold = part.hitRadius + extraRadius;
      if (d <= threshold) {
        const normalized = d / threshold;
        if (normalized < bestScore) {
          bestScore = normalized;
          bestPart = partName;
        }
      }
    }
    return bestPart;
  }
  getBossPartsSnapshot(boss) {
    if (!boss.bossParts) return null;
    const p = boss.bossParts;
    return {
      left_arm: { hp: Math.max(0, Math.ceil(p.left_arm.hp)), maxHp: p.left_arm.maxHp, destroyed: p.left_arm.destroyed },
      right_arm: { hp: Math.max(0, Math.ceil(p.right_arm.hp)), maxHp: p.right_arm.maxHp, destroyed: p.right_arm.destroyed },
      legs: { hp: Math.max(0, Math.ceil(p.legs.hp)), maxHp: p.legs.maxHp, destroyed: p.legs.destroyed },
      core: { hp: Math.max(0, Math.ceil(p.core.hp)), maxHp: p.core.maxHp, destroyed: p.core.destroyed }
    };
  }
  /**
   * Damages an enemy (or a specific part of the bipedal boss).
   * Peels voxels nearest to impactPoint and triggers dramatic bursts on part or enemy destruction.
   */
  damageEnemy(enemy, damage, impactPoint, destruction, targetPart) {
    if (!enemy.alive) return { killed: false };
    const wCos = Math.cos(enemy.yaw);
    const wSin = Math.sin(enemy.yaw);
    if (enemy.kind === "boss_corp" && enemy.bossParts) {
      const hitPartName = targetPart && !enemy.bossParts[targetPart].destroyed ? targetPart : this.findHitBossPart(enemy, impactPoint, 2.8) ?? "core";
      const part = enemy.bossParts[hitPartName];
      if (part.destroyed) return { killed: false };
      part.hp -= damage;
      part.hitFlash = 0.16;
      enemy.hitFlash = 0.08;
      if (hitPartName === "core") {
        enemy.hp = Math.max(0, part.hp);
      }
      const dropY = enemy.bossParts.legs.destroyed ? -1.8 : 0;
      const partVoxels = enemy.voxels.filter((v) => v.intact && v.part === hitPartName && v.isArmor);
      const peelCount2 = Math.max(1, Math.min(3, Math.ceil(damage / 28)));
      for (let i = 0; i < Math.min(peelCount2, partVoxels.length); i++) {
        const blk = partVoxels[i];
        blk.intact = false;
        const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
        const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
        const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
        destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(0.95, (blk.sx + blk.sy) * 0.36), impactPoint, 1.25);
      }
      if (part.hp <= 0) {
        part.hp = 0;
        part.destroyed = true;
        for (const m of part.extraMeshes) {
          enemy.extraGroup.remove(m);
        }
        const partCenter = this.getBossPartWorldCenter(enemy, hitPartName, new THREE2.Vector3());
        for (const blk of enemy.voxels) {
          if (!blk.intact || blk.part !== hitPartName) continue;
          blk.intact = false;
          const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
          const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
          const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
          destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.1, (blk.sx + blk.sy) * 0.42), partCenter, 1.45);
        }
        destruction.spawnBurst(partCenter, [16756224, 16729088, 16770125, 3355443], 24, [0.4, 0.9], 1.35);
        destruction.spawnShockwave(partCenter.x, Math.max(0.35, partCenter.y * 0.35), partCenter.z, 9.5, 16742144);
        if (hitPartName === "legs") {
          enemy.speed = enemy.baseSpeed * 0.3;
        }
        if (hitPartName === "core") {
          enemy.hp = 0;
          enemy.alive = false;
          this.cleanupEnemyVisuals(enemy);
          for (const blk of enemy.voxels) {
            if (!blk.intact) continue;
            blk.intact = false;
            const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
            const wy = enemy.pos.y + Math.max(0.5, blk.ly + dropY);
            const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
            destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.15, (blk.sx + blk.sy) * 0.44), enemy.pos, 1.6);
          }
          destruction.spawnBurst(
            enemy.pos.clone().add(new THREE2.Vector3(0, 5.5, 0)),
            [16756224, 16723456, 16770125, 2236962],
            56,
            [0.5, 1.05],
            1.65
          );
          destruction.spawnShockwave(enemy.pos.x, 0.3, enemy.pos.z, 19, 16733440);
          return { killed: true, destroyedPart: "core" };
        }
        return { killed: false, destroyedPart: hitPartName };
      }
      return { killed: false };
    }
    enemy.hp -= damage;
    enemy.hitFlash = 0.14;
    const dx = impactPoint.x - enemy.pos.x;
    const dy = impactPoint.y - enemy.pos.y;
    const dz = impactPoint.z - enemy.pos.z;
    const cos = Math.cos(-enemy.yaw);
    const sin = Math.sin(-enemy.yaw);
    const localX = dx * cos - dz * sin;
    const localZ = dx * sin + dz * cos;
    const peelCount = Math.max(1, Math.min(5, Math.ceil(damage / 16)));
    const candidates = enemy.voxels.filter((v) => v.intact && v.isArmor).map((v) => ({
      v,
      dist: Math.hypot(v.lx - localX, v.ly - dy, v.lz - localZ)
    })).sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(peelCount, candidates.length); i++) {
      const blk = candidates[i].v;
      blk.intact = false;
      const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
      const wy = enemy.pos.y + blk.ly;
      const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
      destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(0.85, (blk.sx + blk.sy) * 0.38), impactPoint, 1.15);
    }
    if (enemy.hp <= 0) {
      enemy.alive = false;
      this.cleanupEnemyVisuals(enemy);
      for (const blk of enemy.voxels) {
        if (!blk.intact) continue;
        blk.intact = false;
        const wx = enemy.pos.x + blk.lx * wCos - blk.lz * wSin;
        const wy = enemy.pos.y + blk.ly;
        const wz = enemy.pos.z + blk.lx * wSin + blk.lz * wCos;
        destruction.spawnVoxel(wx, wy, wz, blk.colorHex, Math.min(1.05, (blk.sx + blk.sy) * 0.42), enemy.pos, 1.25);
      }
      destruction.spawnBurst(
        enemy.pos.clone().add(new THREE2.Vector3(0, enemy.isFlying ? 0 : 1.5, 0)),
        enemy.kind === "ufo" ? [3929599, 16728737, 13621734, 16770125] : [16756224, 16731392, 16770125, 3355443],
        18,
        [0.3, 0.68],
        1.15
      );
      destruction.spawnShockwave(enemy.pos.x, Math.max(0.25, enemy.pos.y), enemy.pos.z, 6.8, enemy.kind === "ufo" ? 3929599 : 16763955);
      return { killed: true };
    }
    return { killed: false };
  }
  orientBeamMesh(mesh, start, end, radius) {
    const dir = this.tmpVec2.subVectors(end, start);
    const len = dir.length();
    if (len < 0.05) {
      mesh.visible = false;
      return;
    }
    mesh.position.copy(start).addScaledVector(dir, 0.5);
    dir.normalize();
    this.tmpQuat.setFromUnitVectors(this.upVec, dir);
    mesh.quaternion.copy(this.tmpQuat);
    mesh.scale.set(radius, len, radius);
    mesh.visible = true;
  }
  update(dt, playerPos, world, destruction, onEnemyShoot, onMeleePlayer, onTreeFelledByEnemy, onUfoTelegraph, onUfoLaserFire) {
    let instanceCursor = 0;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.aiTimer += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.bossParts) {
        for (const key of ["left_arm", "right_arm", "legs", "core"]) {
          if (e.bossParts[key].hitFlash > 0) {
            e.bossParts[key].hitFlash = Math.max(0, e.bossParts[key].hitFlash - dt);
          }
        }
      }
      for (const part of e.spinParts) {
        if (e.kind === "armored_car") continue;
        part.rotation.y += dt * (e.kind === "helicopter" ? 28 : e.kind === "ufo" ? 5.5 : 14);
      }
      const toPlayerX = playerPos.x - e.pos.x;
      const toPlayerZ = playerPos.z - e.pos.z;
      const distPlayer = Math.hypot(toPlayerX, toPlayerZ) || 1;
      if (e.kind === "helicopter") {
        const desiredDist = 26;
        const radial = distPlayer > desiredDist ? 1 : -0.45;
        const nx = toPlayerX / distPlayer;
        const nz = toPlayerZ / distPlayer;
        const strafeSign = e.id % 2 === 0 ? 1 : -1;
        e.pos.x += (nx * radial - nz * 0.78 * strafeSign) * e.speed * dt;
        e.pos.z += (nz * radial + nx * 0.78 * strafeSign) * e.speed * dt;
        e.pos.y = 9.8 + Math.sin(e.aiTimer * 2.8 + e.id) * 1.3;
        e.yaw = Math.atan2(-toPlayerX, -toPlayerZ);
        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - 6) {
          const s = (ARENA_RADIUS - 6) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }
        e.fireCooldown -= dt;
        if (e.fireCooldown <= 0 && distPlayer < 72) {
          e.fireCooldown = 2.1 + Math.random() * 1;
          const dir = new THREE2.Vector3(playerPos.x - e.pos.x, 1.1 - e.pos.y, playerPos.z - e.pos.z).normalize();
          onEnemyShoot(e.pos.clone(), dir, 9, 27);
        }
      } else if (e.kind === "ufo") {
        const desiredDist = 30;
        const radial = distPlayer > desiredDist ? 0.9 : distPlayer < 16 ? -0.6 : 0.1;
        const nx = toPlayerX / distPlayer;
        const nz = toPlayerZ / distPlayer;
        const strafeSign = e.id % 2 === 0 ? 1 : -1;
        const moveScale = e.laserState === "firing" ? 0.2 : e.laserState === "telegraph" ? 0.45 : 1;
        e.pos.x += (nx * radial - nz * 0.82 * strafeSign) * e.speed * moveScale * dt;
        e.pos.z += (nz * radial + nx * 0.82 * strafeSign) * e.speed * moveScale * dt;
        e.pos.y = 13 + Math.sin(e.aiTimer * 2.1 + e.id) * 1.6;
        e.yaw += dt * 1.4;
        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - 8) {
          const s = (ARENA_RADIUS - 8) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }
        e.laserTimer = (e.laserTimer ?? 2.5) - dt;
        const origin = this.tmpVec.set(e.pos.x, e.pos.y - 0.75, e.pos.z);
        if (e.laserState === "cooldown") {
          if (e.telegraphMesh) e.telegraphMesh.visible = false;
          if (e.telegraphRing) e.telegraphRing.visible = false;
          if (e.laserBeamMesh) e.laserBeamMesh.visible = false;
          if (e.laserTimer <= 0 && distPlayer < 78) {
            e.laserState = "telegraph";
            e.laserTimer = 1.25;
            e.laserTarget.set(playerPos.x, 0.2, playerPos.z);
            e.laserDidHitPlayer = false;
            onUfoTelegraph?.();
          }
        } else if (e.laserState === "telegraph") {
          if (e.laserTimer > 0.7) {
            e.laserTarget.lerp(new THREE2.Vector3(playerPos.x, 0.2, playerPos.z), Math.min(1, 5.5 * dt));
          }
          const pulse = 0.09 + Math.abs(Math.sin(e.aiTimer * 24)) * 0.08;
          if (e.telegraphMesh) {
            this.orientBeamMesh(e.telegraphMesh, origin, e.laserTarget, pulse);
          }
          if (e.telegraphRing) {
            e.telegraphRing.position.set(e.laserTarget.x, 0.16, e.laserTarget.z);
            const ringScale = 1.4 + Math.sin(e.aiTimer * 22) * 0.35;
            e.telegraphRing.scale.set(ringScale, 1, ringScale);
            e.telegraphRing.visible = true;
          }
          if (e.laserBeamMesh) e.laserBeamMesh.visible = false;
          if (e.laserTimer <= 0) {
            e.laserState = "firing";
            e.laserTimer = 0.55;
            onUfoLaserFire?.();
            const res = world.damagePropsAt(e.laserTarget, 2.8, destruction);
            if (res.destroyedTree) onTreeFelledByEnemy();
            destruction.spawnBurst(e.laserTarget, [3929599, 16728737, 16777215], 10, [0.25, 0.5], 0.9);
            destruction.spawnShockwave(e.laserTarget.x, 0.25, e.laserTarget.z, 4.2, 3929599);
          }
        } else if (e.laserState === "firing") {
          if (e.telegraphMesh) e.telegraphMesh.visible = false;
          if (e.telegraphRing) e.telegraphRing.visible = false;
          if (e.laserBeamMesh) {
            const beamRadius = 0.55 + Math.sin(e.aiTimer * 40) * 0.12;
            this.orientBeamMesh(e.laserBeamMesh, origin, e.laserTarget, beamRadius);
          }
          if (!e.laserDidHitPlayer) {
            const dHit = Math.hypot(playerPos.x - e.laserTarget.x, playerPos.z - e.laserTarget.z);
            if (dHit < 3.2) {
              e.laserDidHitPlayer = true;
              onMeleePlayer(15);
            }
          }
          if (e.laserTimer <= 0) {
            e.laserState = "cooldown";
            e.laserTimer = 2.8 + Math.random() * 1.4;
            if (e.laserBeamMesh) e.laserBeamMesh.visible = false;
          }
        }
      } else {
        const nearestTree = world.findNearestTree(e.pos.x, e.pos.z);
        const preferTree = nearestTree !== null && (e.kind === "armored_car" ? distPlayer > 24 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 24 : e.kind === "logging_tank" ? distPlayer > 22 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 30 : distPlayer > 32 && Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z) < 22);
        let goalX = playerPos.x;
        let goalZ = playerPos.z;
        if (preferTree && nearestTree) {
          goalX = nearestTree.x;
          goalZ = nearestTree.z;
        }
        const gx = goalX - e.pos.x;
        const gz = goalZ - e.pos.z;
        const gDist = Math.hypot(gx, gz) || 1;
        const desiredYaw = Math.atan2(-gx, -gz);
        let diff = desiredYaw - e.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = e.kind === "boss_corp" ? e.bossParts?.legs.destroyed ? 0.9 : 1.8 : 2.8;
        e.yaw += THREE2.MathUtils.clamp(diff, -turnRate * dt, turnRate * dt);
        const stopDist = preferTree ? e.radius + 1.8 : e.kind === "boss_corp" ? 18 : e.kind === "armored_car" ? 14 : 16;
        if (gDist > stopDist) {
          const fwdX = -Math.sin(e.yaw);
          const fwdZ = -Math.cos(e.yaw);
          e.pos.x += fwdX * e.speed * dt;
          e.pos.z += fwdZ * e.speed * dt;
          if (e.kind === "boss_corp" && !e.bossParts?.legs.destroyed) {
            e.walkPhase += dt * 4.2;
          }
        }
        const rArena = Math.hypot(e.pos.x, e.pos.z);
        if (rArena > ARENA_RADIUS - e.radius) {
          const s = (ARENA_RADIUS - e.radius) / rArena;
          e.pos.x *= s;
          e.pos.z *= s;
        }
        e.chopCooldown -= dt;
        if (e.chopCooldown <= 0 && nearestTree) {
          const td = Math.hypot(nearestTree.x - e.pos.x, nearestTree.z - e.pos.z);
          if (td < e.radius + nearestTree.radius + 2.4) {
            e.chopCooldown = e.kind === "boss_corp" ? 0.45 : 0.75;
            this.tmpVec.set(nearestTree.x, 1.5, nearestTree.z);
            const res = world.damagePropsAt(this.tmpVec, e.kind === "boss_corp" ? 3.8 : 2.2, destruction);
            if (res.destroyedTree) {
              onTreeFelledByEnemy();
            }
          }
        }
        e.fireCooldown -= dt;
        e.secondaryCooldown -= dt;
        if (e.kind === "logging_tank") {
          if (distPlayer < 56 && e.fireCooldown <= 0) {
            e.fireCooldown = 2.6 + Math.random() * 0.9;
            const origin = new THREE2.Vector3(e.pos.x, 2, e.pos.z);
            const dir = new THREE2.Vector3(playerPos.x - e.pos.x, 1.1 - 2, playerPos.z - e.pos.z).normalize();
            onEnemyShoot(origin, dir, 10, 26);
          }
        } else if (e.kind === "armored_car") {
          if (distPlayer < 54 && e.fireCooldown <= 0) {
            e.fireCooldown = 1.65 + Math.random() * 0.7;
            const origin = new THREE2.Vector3(e.pos.x, 2, e.pos.z);
            const dir = new THREE2.Vector3(playerPos.x - e.pos.x, 1.1 - 2, playerPos.z - e.pos.z).normalize();
            onEnemyShoot(origin, dir, 7, 30);
          }
        } else if (e.kind === "boss_corp" && e.bossParts) {
          const leftOk = !e.bossParts.left_arm.destroyed;
          const rightOk = !e.bossParts.right_arm.destroyed;
          if (distPlayer < e.radius + 3.6 && e.chopCooldown <= 0) {
            e.chopCooldown = 1;
            onMeleePlayer(leftOk ? 16 : 9);
          }
          if (rightOk && distPlayer < 82 && e.fireCooldown <= 0) {
            e.fireCooldown = 2.15;
            const rightOrigin = this.getBossPartWorldCenter(e, "right_arm", new THREE2.Vector3());
            const baseYaw = Math.atan2(-(playerPos.x - rightOrigin.x), -(playerPos.z - rightOrigin.z));
            for (const spread of [-0.2, 0, 0.2]) {
              const yaw = baseYaw + spread;
              const dir = new THREE2.Vector3(-Math.sin(yaw), -0.11, -Math.cos(yaw)).normalize();
              onEnemyShoot(rightOrigin.clone(), dir, 11, 30);
            }
          }
          if (leftOk && distPlayer < 76 && e.secondaryCooldown <= 0) {
            e.secondaryCooldown = 1.55;
            const leftOrigin = this.getBossPartWorldCenter(e, "left_arm", new THREE2.Vector3());
            const dir = new THREE2.Vector3(
              playerPos.x - leftOrigin.x,
              1.1 - leftOrigin.y,
              playerPos.z - leftOrigin.z
            ).normalize();
            onEnemyShoot(leftOrigin, dir, 10, 32);
          }
          if (!leftOk && !rightOk && distPlayer < 72 && e.fireCooldown <= 0) {
            e.fireCooldown = 3.1;
            const coreOrigin = this.getBossPartWorldCenter(e, "core", new THREE2.Vector3());
            const dir = new THREE2.Vector3(
              playerPos.x - coreOrigin.x,
              1.1 - coreOrigin.y,
              playerPos.z - coreOrigin.z
            ).normalize();
            onEnemyShoot(coreOrigin, dir, 8, 25);
          }
        }
      }
      const bossDropY = e.kind === "boss_corp" && e.bossParts?.legs.destroyed ? -1.8 : 0;
      e.extraGroup.position.set(e.pos.x, e.pos.y + bossDropY, e.pos.z);
      e.extraGroup.rotation.y = e.yaw;
      const cos = Math.cos(e.yaw);
      const sin = Math.sin(e.yaw);
      for (const blk of e.voxels) {
        if (!blk.intact || instanceCursor >= MAX_ENEMY_VOXELS) continue;
        let lx = blk.lx;
        let ly = blk.ly;
        let lz = blk.lz;
        if (e.kind === "boss_corp") {
          ly = Math.max(0.45, ly + bossDropY);
          if (blk.part === "legs" && blk.legSide) {
            const stride = Math.sin(e.walkPhase) * blk.legSide;
            lz += stride * 0.85;
            ly += Math.max(0, stride) * 0.45;
          }
        }
        const wx = e.pos.x + lx * cos - lz * sin;
        const wy = e.pos.y + ly;
        const wz = e.pos.z + lx * sin + lz * cos;
        this.dummy.position.set(wx, wy, wz);
        this.dummy.rotation.set(0, e.yaw, 0);
        this.dummy.scale.set(blk.sx, blk.sy, blk.sz);
        this.dummy.updateMatrix();
        this.voxelMesh.setMatrixAt(instanceCursor, this.dummy.matrix);
        const partFlash = e.bossParts && blk.part ? e.bossParts[blk.part].hitFlash > 0 : false;
        const flash = partFlash || e.hitFlash > 0;
        this.voxelMesh.setColorAt(instanceCursor, this.tmpColor.setHex(flash ? 16777215 : blk.colorHex));
        instanceCursor++;
      }
    }
    for (let i = instanceCursor; i < MAX_ENEMY_VOXELS; i++) {
      this.voxelMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.voxelMesh.instanceMatrix.needsUpdate = true;
    if (this.voxelMesh.instanceColor) this.voxelMesh.instanceColor.needsUpdate = true;
  }
  getAliveCount() {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }
  getBoss() {
    for (const e of this.enemies) {
      if (e.alive && e.kind === "boss_corp") return e;
    }
    return null;
  }
};

// src/input.ts
var InputManager = class {
  state = {
    moveX: 0,
    moveY: 0,
    isTouchMove: false,
    turretTurn: 0,
    barrelPitchInput: 0,
    fireHeld: false,
    bombPressed: false,
    lockOnTogglePressed: false
  };
  keys = /* @__PURE__ */ new Set();
  touchActive = false;
  // Multi-touch pointer tracking
  leftStickId = null;
  rightStickId = null;
  firePointerId = null;
  leftVec = { x: 0, y: 0 };
  rightVec = { x: 0, y: 0 };
  touchFireHeld = false;
  bombQueued = false;
  lockOnQueued = false;
  prevGamepadBomb = false;
  touchContainer = null;
  leftZone = null;
  rightZone = null;
  leftKnob = null;
  rightKnob = null;
  fireBtn = null;
  bombBtn = null;
  lockOnBtn = null;
  onFirstGesture;
  constructor(onFirstGesture) {
    this.onFirstGesture = onFirstGesture;
    this.bindKeyboard();
    this.bindTouchDom();
    this.detectCoarsePointer();
  }
  isTouchDevice() {
    return this.touchActive;
  }
  clearQueuedActions() {
    this.bombQueued = false;
    this.lockOnQueued = false;
  }
  setTouchVisible(visible) {
    if (!this.touchContainer) return;
    if (visible && this.touchActive) {
      this.touchContainer.classList.remove("hidden");
    } else {
      this.touchContainer.classList.add("hidden");
      this.resetTouch();
    }
  }
  setBombCooldownVisual(onCooldown) {
    if (!this.bombBtn) return;
    this.bombBtn.classList.toggle("cooldown", onCooldown);
  }
  enableTouchMode() {
    if (!this.touchActive) {
      this.touchActive = true;
    }
    document.body.classList.add("touch-device");
  }
  detectCoarsePointer() {
    const coarse = window.matchMedia?.("(pointer: coarse)").matches || "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (coarse) {
      this.enableTouchMode();
      const hint = document.getElementById("title-controls-hint");
      if (hint) {
        hint.textContent = "\u5DE6\u30B9\u30C6\u30A3\u30C3\u30AF: \u8D70\u884C / \u53F3\u30B9\u30C6\u30A3\u30C3\u30AF: \u7832\u5854\u30FB\u4EF0\u89D2 / \u4E3B\u7832\u9577\u62BC\u3057\u9023\u5C04 / \u5F8C\u65B9\u30DC\u30E0 / \u30ED\u30C3\u30AF\u30AA\u30F3";
      }
    }
  }
  bindKeyboard() {
    window.addEventListener("keydown", (e) => {
      this.onFirstGesture();
      const code = e.code;
      if (code === "Space" || code === "ArrowLeft" || code === "ArrowRight" || code === "ArrowUp" || code === "ArrowDown") {
        e.preventDefault();
      }
      if (code === "KeyB" && !this.keys.has("KeyB")) {
        this.bombQueued = true;
      }
      if (code === "KeyL" && !this.keys.has("KeyL")) {
        this.lockOnQueued = true;
      }
      this.keys.add(code);
    });
    window.addEventListener("keyup", (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
      this.resetTouch();
    });
  }
  bindTouchDom() {
    this.touchContainer = document.getElementById("touch-controls");
    this.leftZone = document.getElementById("stick-left");
    this.rightZone = document.getElementById("stick-right");
    this.leftKnob = document.getElementById("knob-left");
    this.rightKnob = document.getElementById("knob-right");
    this.fireBtn = document.getElementById("btn-touch-fire");
    this.bombBtn = document.getElementById("btn-touch-bomb");
    this.lockOnBtn = document.getElementById("btn-lockon");
    window.addEventListener(
      "pointerdown",
      (e) => {
        this.onFirstGesture();
        if (e.pointerType === "touch") {
          this.enableTouchMode();
        }
      },
      { passive: true }
    );
    const handleStick = (zone, knob, vec, getId, setId) => {
      if (!zone) return;
      const updateFromEvent = (e) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = rect.width * 0.36;
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = dx / dist * maxR;
          dy = dy / dist * maxR;
        }
        vec.x = dx / maxR;
        vec.y = -dy / maxR;
        if (knob) {
          knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        }
      };
      zone.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.touchActive = true;
        if (getId() !== null) return;
        setId(e.pointerId);
        zone.setPointerCapture(e.pointerId);
        updateFromEvent(e);
      });
      zone.addEventListener("pointermove", (e) => {
        if (e.pointerId !== getId()) return;
        e.preventDefault();
        updateFromEvent(e);
      });
      const endStick = (e) => {
        if (e.pointerId !== getId()) return;
        setId(null);
        vec.x = 0;
        vec.y = 0;
        if (knob) knob.style.transform = "translate(0px, 0px)";
      };
      zone.addEventListener("pointerup", endStick);
      zone.addEventListener("pointercancel", endStick);
    };
    handleStick(
      this.leftZone,
      this.leftKnob,
      this.leftVec,
      () => this.leftStickId,
      (id) => {
        this.leftStickId = id;
      }
    );
    handleStick(
      this.rightZone,
      this.rightKnob,
      this.rightVec,
      () => this.rightStickId,
      (id) => {
        this.rightStickId = id;
      }
    );
    if (this.fireBtn) {
      this.fireBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.firePointerId = e.pointerId;
        this.fireBtn?.setPointerCapture(e.pointerId);
        this.touchFireHeld = true;
        this.fireBtn?.classList.add("pressed");
      });
      const endFire = (e) => {
        if (e.pointerId !== this.firePointerId) return;
        this.firePointerId = null;
        this.touchFireHeld = false;
        this.fireBtn?.classList.remove("pressed");
      };
      this.fireBtn.addEventListener("pointerup", endFire);
      this.fireBtn.addEventListener("pointercancel", endFire);
    }
    if (this.bombBtn) {
      this.bombBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        this.onFirstGesture();
        this.bombQueued = true;
        this.bombBtn?.classList.add("pressed");
        setTimeout(() => this.bombBtn?.classList.remove("pressed"), 120);
      });
    }
    if (this.lockOnBtn) {
      this.lockOnBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onFirstGesture();
        if (e.pointerType === "touch") {
          this.enableTouchMode();
        }
        this.lockOnQueued = true;
        this.lockOnBtn?.classList.add("pressed");
        setTimeout(() => this.lockOnBtn?.classList.remove("pressed"), 120);
      });
    }
  }
  resetTouch() {
    this.leftStickId = null;
    this.rightStickId = null;
    this.firePointerId = null;
    this.leftVec.x = 0;
    this.leftVec.y = 0;
    this.rightVec.x = 0;
    this.rightVec.y = 0;
    this.touchFireHeld = false;
    if (this.leftKnob) this.leftKnob.style.transform = "translate(0px, 0px)";
    if (this.rightKnob) this.rightKnob.style.transform = "translate(0px, 0px)";
    this.fireBtn?.classList.remove("pressed");
  }
  poll() {
    let kbMoveY = 0;
    let kbMoveX = 0;
    if (this.keys.has("KeyW")) kbMoveY += 1;
    if (this.keys.has("KeyS")) kbMoveY -= 1;
    if (this.keys.has("KeyA")) kbMoveX -= 1;
    if (this.keys.has("KeyD")) kbMoveX += 1;
    let kbTurret = 0;
    if (this.keys.has("ArrowLeft") || this.keys.has("KeyQ")) kbTurret += 1;
    if (this.keys.has("ArrowRight") || this.keys.has("KeyE")) kbTurret -= 1;
    let kbPitch = 0;
    if (this.keys.has("ArrowUp")) kbPitch += 1;
    if (this.keys.has("ArrowDown")) kbPitch -= 1;
    const kbFire = this.keys.has("Space");
    let gpMoveX = 0;
    let gpMoveY = 0;
    let gpTurret = 0;
    let gpPitch = 0;
    let gpFire = false;
    let gpBomb = false;
    const pads = navigator.getGamepads?.();
    if (pads) {
      for (const pad of pads) {
        if (!pad) continue;
        const lx = Math.abs(pad.axes[0] ?? 0) > 0.18 ? pad.axes[0] : 0;
        const ly = Math.abs(pad.axes[1] ?? 0) > 0.18 ? -pad.axes[1] : 0;
        const rx = Math.abs(pad.axes[2] ?? 0) > 0.18 ? pad.axes[2] : 0;
        const ry = Math.abs(pad.axes[3] ?? 0) > 0.18 ? -pad.axes[3] : 0;
        gpMoveX = lx;
        gpMoveY = ly;
        gpTurret = -rx;
        gpPitch = ry;
        gpFire = Boolean(pad.buttons[0]?.pressed || pad.buttons[7]?.pressed);
        gpBomb = Boolean(pad.buttons[1]?.pressed || pad.buttons[6]?.pressed);
        break;
      }
    }
    if (gpBomb && !this.prevGamepadBomb) {
      this.bombQueued = true;
    }
    this.prevGamepadBomb = gpBomb;
    const hasTouchMove = Math.hypot(this.leftVec.x, this.leftVec.y) > 0.12;
    if (hasTouchMove) {
      this.state.moveX = this.leftVec.x;
      this.state.moveY = this.leftVec.y;
      this.state.isTouchMove = true;
    } else if (Math.hypot(gpMoveX, gpMoveY) > 0.15) {
      this.state.moveX = gpMoveX;
      this.state.moveY = gpMoveY;
      this.state.isTouchMove = true;
    } else {
      this.state.moveX = kbMoveX;
      this.state.moveY = kbMoveY;
      this.state.isTouchMove = false;
    }
    const touchTurret = Math.abs(this.rightVec.x) > 0.12 ? -this.rightVec.x : 0;
    const touchPitch = Math.abs(this.rightVec.y) > 0.16 ? this.rightVec.y : 0;
    this.state.turretTurn = Math.abs(touchTurret) > 0.01 ? touchTurret : kbTurret !== 0 ? kbTurret : gpTurret;
    this.state.barrelPitchInput = Math.abs(touchPitch) > 0.01 ? touchPitch : kbPitch !== 0 ? kbPitch : gpPitch;
    this.state.fireHeld = this.touchFireHeld || kbFire || gpFire;
    this.state.bombPressed = this.bombQueued;
    this.bombQueued = false;
    this.state.lockOnTogglePressed = this.lockOnQueued;
    this.lockOnQueued = false;
    return this.state;
  }
};

// src/playerTank.ts
import * as THREE3 from "three";
var MAX_BARREL_PITCH = THREE3.MathUtils.degToRad(60);
var PlayerTank = class {
  root;
  hullGroup;
  turretPivot;
  barrelGroup;
  barrelRecoilGroup;
  enokiPivot;
  enokiBarrels;
  position = new THREE3.Vector3(0, 0, 0);
  hullYaw = 0;
  turretYaw = 0;
  // world-space yaw of turret
  barrelPitch = 0;
  // radians: 0 (horizontal) to 60 deg (upward)
  speed = 0;
  hp = 100;
  maxHp = 100;
  leftTrackLogs = [];
  rightTrackLogs = [];
  barrelRecoil = 0;
  hitFlashTimer = 0;
  muzzleMat;
  woodMat;
  ironMat;
  mushroomGlowMat;
  constructor(scene, textures) {
    this.root = new THREE3.Group();
    this.hullGroup = new THREE3.Group();
    this.turretPivot = new THREE3.Group();
    this.barrelGroup = new THREE3.Group();
    this.barrelRecoilGroup = new THREE3.Group();
    this.enokiPivot = new THREE3.Group();
    this.enokiBarrels = new THREE3.Group();
    this.root.add(this.hullGroup);
    this.woodMat = new THREE3.MeshStandardMaterial({
      map: textures.woodPlank,
      roughness: 0.78,
      metalness: 0.05
    });
    this.ironMat = new THREE3.MeshStandardMaterial({
      color: 1918248,
      roughness: 0.55,
      metalness: 0.42
    });
    const barkMat = new THREE3.MeshStandardMaterial({
      map: textures.bark,
      roughness: 0.88,
      metalness: 0.02
    });
    const stumpTopMat = new THREE3.MeshStandardMaterial({
      map: textures.stumpTop,
      roughness: 0.82
    });
    const mossMat = new THREE3.MeshStandardMaterial({
      color: 5679170,
      roughness: 0.9
    });
    this.muzzleMat = new THREE3.MeshStandardMaterial({
      color: 14238518,
      roughness: 0.45,
      emissive: 0,
      emissiveIntensity: 0
    });
    this.mushroomGlowMat = new THREE3.MeshStandardMaterial({
      color: 16770229,
      roughness: 0.5,
      emissive: 3351040,
      emissiveIntensity: 0.15
    });
    const shadowGeo = new THREE3.PlaneGeometry(5.6, 6.4);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE3.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      uniforms: { uOpacity: { value: 0.44 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          float d = length((vUv - 0.5) * 2.0);
          float a = (1.0 - smoothstep(0.2, 1.0, d)) * uOpacity;
          gl_FragColor = vec4(0.03, 0.07, 0.04, a);
        }
      `
    });
    const shadowMesh = new THREE3.Mesh(shadowGeo, shadowMat);
    shadowMesh.position.y = 0.03;
    this.hullGroup.add(shadowMesh);
    const mainHull = new THREE3.Mesh(new THREE3.BoxGeometry(2.5, 1.15, 3.65), this.woodMat);
    mainHull.position.set(0, 1.08, 0);
    mainHull.castShadow = true;
    mainHull.receiveShadow = true;
    this.hullGroup.add(mainHull);
    const glacis = new THREE3.Mesh(new THREE3.BoxGeometry(2.36, 0.72, 0.9), this.woodMat);
    glacis.position.set(0, 1, -1.9);
    glacis.rotation.x = 0.45;
    glacis.castShadow = true;
    this.hullGroup.add(glacis);
    const frameRails = [
      [0, 1.68, -1.78, 2.66, 0.14, 0.18],
      [0, 1.68, 1.78, 2.66, 0.14, 0.18],
      [-1.28, 1.68, 0, 0.16, 0.14, 3.74],
      [1.28, 1.68, 0, 0.16, 0.14, 3.74],
      [0, 0.56, -1.85, 2.74, 0.2, 0.24],
      [0, 0.56, 1.85, 2.74, 0.2, 0.24]
    ];
    for (const [x, y, z, w, h, d] of frameRails) {
      const m = new THREE3.Mesh(new THREE3.BoxGeometry(w, h, d), this.ironMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      this.hullGroup.add(m);
    }
    for (const side of [-1, 1]) {
      const fender = new THREE3.Mesh(new THREE3.BoxGeometry(0.78, 0.14, 4.1), this.ironMat);
      fender.position.set(side * 1.56, 1.16, 0);
      fender.castShadow = true;
      this.hullGroup.add(fender);
      const skirt = new THREE3.Mesh(new THREE3.BoxGeometry(0.14, 0.46, 3.75), this.woodMat);
      skirt.position.set(side * 1.92, 0.92, 0);
      skirt.castShadow = true;
      this.hullGroup.add(skirt);
    }
    const lampMat = new THREE3.MeshStandardMaterial({
      color: 16774064,
      emissive: 16765286,
      emissiveIntensity: 0.9
    });
    for (const side of [-1, 1]) {
      const lamp = new THREE3.Mesh(new THREE3.BoxGeometry(0.28, 0.24, 0.22), lampMat);
      lamp.position.set(side * 0.9, 1.38, -2.02);
      this.hullGroup.add(lamp);
    }
    const chute = new THREE3.Mesh(new THREE3.CylinderGeometry(0.24, 0.3, 0.44, 8), this.ironMat);
    chute.rotation.x = Math.PI / 2 - 0.25;
    chute.position.set(0, 0.5, 1.98);
    this.hullGroup.add(chute);
    const logGeo = new THREE3.CylinderGeometry(0.32, 0.32, 0.68, 8);
    logGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const z = -1.72 + i * 0.688;
      const leftLog = new THREE3.Mesh(logGeo, barkMat);
      leftLog.position.set(-1.54, 0.36, z);
      leftLog.castShadow = true;
      this.hullGroup.add(leftLog);
      this.leftTrackLogs.push(leftLog);
      const rightLog = new THREE3.Mesh(logGeo, barkMat);
      rightLog.position.set(1.54, 0.36, z);
      rightLog.castShadow = true;
      this.hullGroup.add(rightLog);
      this.rightTrackLogs.push(rightLog);
    }
    const decalMat = new THREE3.MeshStandardMaterial({
      map: textures.moeDecal,
      transparent: true,
      alphaTest: 0.08,
      roughness: 0.42,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2
    });
    const sideDecalGeo = new THREE3.PlaneGeometry(0.96, 0.96);
    const leftDecal = new THREE3.Mesh(sideDecalGeo, decalMat);
    leftDecal.position.set(-1.27, 1.2, 0.05);
    leftDecal.rotation.y = -Math.PI / 2;
    this.hullGroup.add(leftDecal);
    const rightDecal = new THREE3.Mesh(sideDecalGeo, decalMat);
    rightDecal.position.set(1.27, 1.2, 0.05);
    rightDecal.rotation.y = Math.PI / 2;
    this.hullGroup.add(rightDecal);
    const rearDecalGeo = new THREE3.PlaneGeometry(1, 1);
    const rearDecal = new THREE3.Mesh(rearDecalGeo, decalMat);
    rearDecal.position.set(0, 1.14, 1.85);
    this.hullGroup.add(rearDecal);
    this.turretPivot.position.set(0, 1.72, -0.05);
    this.root.add(this.turretPivot);
    const stumpCore = new THREE3.Mesh(
      new THREE3.CylinderGeometry(1.08, 1.24, 1.02, 10),
      [barkMat, stumpTopMat, barkMat]
    );
    stumpCore.position.y = 0.51;
    stumpCore.castShadow = true;
    stumpCore.receiveShadow = true;
    this.turretPivot.add(stumpCore);
    const mossOffsets = [
      [-0.78, 1.02, 0.35, 0.42, 0.16, 0.42],
      [0.65, 1.02, -0.42, 0.38, 0.14, 0.36],
      [0.2, 1.03, 0.72, 0.46, 0.14, 0.32]
    ];
    for (const [x, y, z, w, h, d] of mossOffsets) {
      const m = new THREE3.Mesh(new THREE3.BoxGeometry(w, h, d), mossMat);
      m.position.set(x, y, z);
      this.turretPivot.add(m);
    }
    this.addCuteMushroom(this.turretPivot, -0.76, 1.08, 0.36, 0.28, 15219515);
    this.addCuteMushroom(this.turretPivot, -0.45, 1.04, 0.65, 0.2, 16743227);
    this.addCuteMushroom(this.hullGroup, -1.56, 1.24, -1.48, 0.22, 15219515);
    this.addCuteMushroom(this.hullGroup, 1.56, 1.24, 1.38, 0.22, 16739201);
    this.addCuteFlower(this.turretPivot, 0.62, 1.08, -0.4, 16770125);
    this.addCuteFlower(this.turretPivot, 0.24, 1.08, 0.72, 16752322);
    this.addCuteFlower(this.hullGroup, 1.56, 1.24, -1.45, 16777215);
    this.addCuteFlower(this.hullGroup, -1.56, 1.24, 1.45, 16770125);
    this.barrelGroup.position.set(0, 0.56, -0.92);
    this.turretPivot.add(this.barrelGroup);
    const mantlet = new THREE3.Mesh(new THREE3.BoxGeometry(0.76, 0.54, 0.54), this.ironMat);
    mantlet.castShadow = true;
    this.barrelGroup.add(mantlet);
    this.barrelGroup.add(this.barrelRecoilGroup);
    const barrelTube = new THREE3.Mesh(new THREE3.CylinderGeometry(0.19, 0.24, 2.35, 8), this.woodMat);
    barrelTube.rotation.x = Math.PI / 2;
    barrelTube.position.z = -1.2;
    barrelTube.castShadow = true;
    this.barrelRecoilGroup.add(barrelTube);
    for (const bz of [-0.65, -1.35, -2]) {
      const band = new THREE3.Mesh(new THREE3.CylinderGeometry(0.24, 0.24, 0.14, 8), this.ironMat);
      band.rotation.x = Math.PI / 2;
      band.position.z = bz;
      this.barrelRecoilGroup.add(band);
    }
    const muzzleCap = new THREE3.Mesh(new THREE3.CylinderGeometry(0.34, 0.26, 0.32, 8), this.muzzleMat);
    muzzleCap.rotation.x = Math.PI / 2;
    muzzleCap.position.z = -2.38;
    this.barrelRecoilGroup.add(muzzleCap);
    this.enokiPivot.position.set(0.84, 1.15, 0.12);
    this.turretPivot.add(this.enokiPivot);
    const enokiBase = new THREE3.Mesh(new THREE3.BoxGeometry(0.38, 0.32, 0.44), this.ironMat);
    this.enokiPivot.add(enokiBase);
    this.enokiBarrels.position.set(0, 0.08, -0.42);
    this.enokiPivot.add(this.enokiBarrels);
    const enokiStemMat = new THREE3.MeshStandardMaterial({ color: 16710896, roughness: 0.45 });
    for (let i = 0; i < 5; i++) {
      const ang = i / 5 * Math.PI * 2;
      const r = 0.11;
      const stem = new THREE3.Mesh(new THREE3.CylinderGeometry(0.035, 0.04, 0.85, 6), enokiStemMat);
      stem.rotation.x = Math.PI / 2;
      stem.position.set(Math.cos(ang) * r, Math.sin(ang) * r, -0.2);
      this.enokiBarrels.add(stem);
      const cap = new THREE3.Mesh(new THREE3.SphereGeometry(0.06, 6, 6), this.mushroomGlowMat);
      cap.position.set(Math.cos(ang) * r, Math.sin(ang) * r, -0.62);
      this.enokiBarrels.add(cap);
    }
    scene.add(this.root);
  }
  addCuteMushroom(parent, x, y, z, scale, capColor) {
    const g = new THREE3.Group();
    g.position.set(x, y, z);
    const stem = new THREE3.Mesh(
      new THREE3.BoxGeometry(scale * 0.55, scale * 0.8, scale * 0.55),
      this.mushroomGlowMat
    );
    stem.position.y = scale * 0.4;
    g.add(stem);
    const cap = new THREE3.Mesh(
      new THREE3.BoxGeometry(scale * 1.35, scale * 0.65, scale * 1.35),
      new THREE3.MeshStandardMaterial({ color: capColor, roughness: 0.55 })
    );
    cap.position.y = scale * 0.95;
    g.add(cap);
    const dot = new THREE3.Mesh(
      new THREE3.BoxGeometry(scale * 0.35, scale * 0.14, scale * 0.35),
      this.mushroomGlowMat
    );
    dot.position.set(scale * 0.25, scale * 1.28, scale * 0.15);
    g.add(dot);
    parent.add(g);
  }
  addCuteFlower(parent, x, y, z, petalColor) {
    const g = new THREE3.Group();
    g.position.set(x, y, z);
    const petalMat = new THREE3.MeshStandardMaterial({ color: petalColor, roughness: 0.6 });
    const centerMat = new THREE3.MeshStandardMaterial({ color: 16758531, roughness: 0.5 });
    const center = new THREE3.Mesh(new THREE3.BoxGeometry(0.14, 0.12, 0.14), centerMat);
    center.position.y = 0.08;
    g.add(center);
    const offsets = [
      [0.14, 0],
      [-0.14, 0],
      [0, 0.14],
      [0, -0.14]
    ];
    for (const [ox, oz] of offsets) {
      const p = new THREE3.Mesh(new THREE3.BoxGeometry(0.12, 0.08, 0.12), petalMat);
      p.position.set(ox, 0.08, oz);
      g.add(p);
    }
    parent.add(g);
  }
  setWeaponTierVisual(tier) {
    if (tier === "shimeji") {
      this.muzzleMat.color.setHex(13204290);
      this.muzzleMat.emissive.setHex(0);
      this.muzzleMat.emissiveIntensity = 0;
      this.barrelGroup.scale.set(1, 1, 1);
    } else if (tier === "eringi") {
      this.muzzleMat.color.setHex(15918276);
      this.muzzleMat.emissive.setHex(6706466);
      this.muzzleMat.emissiveIntensity = 0.35;
      this.barrelGroup.scale.set(1.06, 1.06, 1.12);
    } else if (tier === "matsutake") {
      this.muzzleMat.color.setHex(9194012);
      this.muzzleMat.emissive.setHex(16747520);
      this.muzzleMat.emissiveIntensity = 0.65;
      this.barrelGroup.scale.set(1.18, 1.18, 1.18);
    } else {
      this.muzzleMat.color.setHex(16761600);
      this.muzzleMat.emissive.setHex(16742144);
      this.muzzleMat.emissiveIntensity = 1.4;
      this.barrelGroup.scale.set(1.42, 1.42, 1.32);
    }
  }
  triggerRecoil(strength = 0.42) {
    this.barrelRecoil = Math.min(0.65, Math.max(this.barrelRecoil, strength));
  }
  triggerHitFlash() {
    this.hitFlashTimer = 0.2;
  }
  getMuzzleWorldPosition(out) {
    this.root.updateMatrixWorld(true);
    out.set(0, 0, -2.55);
    this.barrelRecoilGroup.localToWorld(out);
    return out;
  }
  getEnokiWorldPosition(out) {
    this.root.updateMatrixWorld(true);
    out.set(0, 0, -0.65);
    this.enokiBarrels.localToWorld(out);
    return out;
  }
  getRearBombWorldPosition(out) {
    this.root.updateMatrixWorld(true);
    out.set(0, 0.85, 2.35);
    this.hullGroup.localToWorld(out);
    return out;
  }
  getTurretForward(out) {
    out.set(-Math.sin(this.turretYaw), 0, -Math.cos(this.turretYaw));
    return out;
  }
  /**
   * Returns exact 3D unit vector along the elevated barrel direction.
   */
  getBarrelForward(out) {
    const cosP = Math.cos(this.barrelPitch);
    out.set(
      -Math.sin(this.turretYaw) * cosP,
      Math.sin(this.barrelPitch),
      -Math.cos(this.turretYaw) * cosP
    );
    return out.normalize();
  }
  aimEnokiAt(target, dt) {
    if (target) {
      const worldPos = new THREE3.Vector3();
      this.enokiPivot.getWorldPosition(worldPos);
      const dx = target.x - worldPos.x;
      const dy = target.y - worldPos.y;
      const dz = target.z - worldPos.z;
      const horiz = Math.hypot(dx, dz) || 1;
      const desiredWorldYaw = Math.atan2(-dx, -dz);
      const localYaw = desiredWorldYaw - this.turretYaw;
      this.enokiPivot.rotation.y = localYaw;
      this.enokiPivot.rotation.x = THREE3.MathUtils.clamp(Math.atan2(dy, horiz), -0.1, 1.25);
      this.enokiBarrels.rotation.z += dt * 26;
    } else {
      this.enokiPivot.rotation.y *= Math.max(0, 1 - 6 * dt);
      this.enokiPivot.rotation.x += (0.28 - this.enokiPivot.rotation.x) * Math.min(1, 6 * dt);
    }
  }
  syncVisuals(dt, leftTrackDelta, rightTrackDelta) {
    this.barrelPitch = THREE3.MathUtils.clamp(this.barrelPitch, 0, MAX_BARREL_PITCH);
    this.root.position.copy(this.position);
    this.hullGroup.rotation.y = this.hullYaw;
    this.turretPivot.rotation.y = this.turretYaw;
    this.barrelGroup.rotation.x = this.barrelPitch;
    for (const log of this.leftTrackLogs) {
      log.rotation.x -= leftTrackDelta * 3.1;
    }
    for (const log of this.rightTrackLogs) {
      log.rotation.x -= rightTrackDelta * 3.1;
    }
    if (this.barrelRecoil > 0) {
      this.barrelRecoil = Math.max(0, this.barrelRecoil - dt * 2.4);
    }
    this.barrelRecoilGroup.position.z = this.barrelRecoil;
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
      this.woodMat.emissive.setHex(16720418);
      this.woodMat.emissiveIntensity = this.hitFlashTimer * 3;
    } else if (this.woodMat.emissiveIntensity > 0) {
      this.woodMat.emissiveIntensity = 0;
    }
  }
  reset() {
    this.position.set(0, 0, 0);
    this.hullYaw = 0;
    this.turretYaw = 0;
    this.barrelPitch = 0;
    this.speed = 0;
    this.hp = this.maxHp;
    this.barrelRecoil = 0;
    this.hitFlashTimer = 0;
    this.woodMat.emissiveIntensity = 0;
    this.setWeaponTierVisual("shimeji");
    this.syncVisuals(0, 0, 0);
  }
};

// src/shaderWarmup.ts
async function warmupShaders(renderer, scene, camera) {
  try {
    await renderer.compileAsync(scene, camera);
    renderer.render(scene, camera);
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  } catch {
    renderer.render(scene, camera);
  }
}

// src/textures.ts
import * as THREE4 from "three";
function createCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  return [c, ctx];
}
function makeWoodPlankTexture() {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = "#b97e48";
  ctx.fillRect(0, 0, 256, 256);
  const plankH = 64;
  const tones = ["#c58b52", "#b3753f", "#be824a", "#ab6f3b"];
  for (let p = 0; p < 4; p++) {
    const y0 = p * plankH;
    ctx.fillStyle = tones[p];
    ctx.fillRect(0, y0, 256, plankH);
    for (let g = 0; g < 18; g++) {
      ctx.strokeStyle = g % 2 === 0 ? "rgba(84, 46, 18, 0.22)" : "rgba(245, 206, 152, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      const gy = y0 + 3 + g / 18 * (plankH - 6);
      ctx.moveTo(0, gy);
      for (let x = 0; x <= 256; x += 32) {
        ctx.lineTo(x, gy + Math.sin(x * 0.04 + p * 2.1 + g) * 2.2);
      }
      ctx.stroke();
    }
    ctx.fillStyle = "#5e371a";
    ctx.fillRect(0, y0 + plankH - 3, 256, 3);
    ctx.fillStyle = "#334d39";
    ctx.beginPath();
    ctx.arc(14, y0 + 14, 3.2, 0, Math.PI * 2);
    ctx.arc(14, y0 + plankH - 16, 3.2, 0, Math.PI * 2);
    ctx.arc(242, y0 + 14, 3.2, 0, Math.PI * 2);
    ctx.arc(242, y0 + plankH - 16, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  return tex;
}
function makeBarkTexture() {
  const [c, ctx] = createCanvas(128, 128);
  ctx.fillStyle = "#6c492b";
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? "#54361d" : "#7d5634";
    ctx.fillRect(x, 0, 4, 128);
  }
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = i % 3 === 0 ? "#422814" : "#8b633f";
    ctx.fillRect(i * 29 % 124, i * 47 % 118, 4, 14);
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  return tex;
}
function makeStumpTopTexture() {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = "#dfbd87";
  ctx.fillRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;
  for (let r = 120; r > 8; r -= 11) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 22 === 0 ? "#a87c4a" : "#c49b66";
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.strokeStyle = "#5c3c20";
  ctx.lineWidth = 14;
  ctx.stroke();
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  return tex;
}
function makeForestGroundTexture() {
  const [c, ctx] = createCanvas(512, 512);
  ctx.fillStyle = "#5ea844";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 95; i++) {
    const x = i * 73 % 512;
    const y = i * 137 % 512;
    const r = 18 + i % 5 * 11;
    ctx.fillStyle = i % 3 === 0 ? "rgba(164, 224, 96, 0.28)" : "rgba(52, 118, 44, 0.22)";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    const x = i * 97 % 508;
    const y = i * 193 % 508;
    ctx.fillStyle = i % 2 === 0 ? "#74bd4f" : "#4a8f38";
    ctx.fillRect(x, y, 6, 6);
  }
  const flowerColors = ["#fff8d6", "#ffe45e", "#ff9ec2", "#b8f2ff"];
  for (let i = 0; i < 48; i++) {
    const x = i * 151 % 504;
    const y = i * 239 % 504;
    ctx.fillStyle = flowerColors[i % flowerColors.length];
    ctx.fillRect(x, y, 5, 5);
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  tex.repeat.set(25, 25);
  return tex;
}
function makeHazardMetalTexture() {
  const [c, ctx] = createCanvas(256, 256);
  ctx.fillStyle = "#e5a910";
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = "#242424";
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i - 120, 256);
    ctx.lineTo(i - 144, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.wrapS = THREE4.RepeatWrapping;
  tex.wrapT = THREE4.RepeatWrapping;
  return tex;
}
function makeBossSignTexture() {
  const [c, ctx] = createCanvas(512, 128);
  ctx.fillStyle = "#fffdf0";
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = "#d93223";
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = "#f2b705";
  ctx.fillRect(14, 14, 484, 14);
  ctx.fillRect(14, 100, 484, 14);
  ctx.fillStyle = "#1b1b1b";
  ctx.font = '900 44px "Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("\u68EE\u6797\u958B\u767A\u682A\u5F0F\u4F1A\u793E", 256, 65);
  const tex = new THREE4.CanvasTexture(c);
  tex.colorSpace = THREE4.SRGBColorSpace;
  return tex;
}
function stripEdgeConnectedWhiteBackground(img) {
  const w = img.naturalWidth || img.width || 512;
  const h = img.naturalHeight || img.height || 512;
  const [canvas2, ctx] = createCanvas(w, h);
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const isNearWhiteOpaque = (idx) => {
    const a = data[idx + 3];
    if (a < 200) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 235 && g >= 235 && b >= 235 && Math.max(r, g, b) - Math.min(r, g, b) <= 18;
  };
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  const enqueueIfBg = (x, y) => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isNearWhiteOpaque(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let x = 0; x < w; x++) {
    enqueueIfBg(x, 0);
    enqueueIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueueIfBg(0, y);
    enqueueIfBg(w - 1, y);
  }
  if (tail > 0) {
    while (head < tail) {
      const p = queue[head++];
      const idx = p * 4;
      data[idx + 3] = 0;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) enqueueIfBg(x - 1, y);
      if (x + 1 < w) enqueueIfBg(x + 1, y);
      if (y > 0) enqueueIfBg(x, y - 1);
      if (y + 1 < h) enqueueIfBg(x, y + 1);
    }
    ctx.putImageData(imgData, 0, 0);
  }
  const tex = new THREE4.CanvasTexture(canvas2);
  tex.colorSpace = THREE4.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
async function createGameTextures() {
  const moeDecal = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve(stripEdgeConnectedWhiteBackground(img));
    };
    img.onerror = () => {
      const [c, ctx] = createCanvas(128, 128);
      ctx.clearRect(0, 0, 128, 128);
      const fallback = new THREE4.CanvasTexture(c);
      fallback.colorSpace = THREE4.SRGBColorSpace;
      resolve(fallback);
    };
    img.src = "assets/moe_decal.png";
  });
  return {
    woodPlank: makeWoodPlankTexture(),
    bark: makeBarkTexture(),
    stumpTop: makeStumpTopTexture(),
    forestGround: makeForestGroundTexture(),
    hazardMetal: makeHazardMetalTexture(),
    bossSign: makeBossSignTexture(),
    moeDecal
  };
}

// src/voxelDestruction.ts
import * as THREE5 from "three";
var MAX_DEBRIS = 960;
var MAX_LOGS = 64;
var MAX_RINGS = 16;
var VoxelDestructionSystem = class {
  debrisMesh;
  logMesh;
  ringGroup;
  debris = [];
  debrisCursor = 0;
  logs = [];
  logCursor = 0;
  rings = [];
  dummy = new THREE5.Object3D();
  zeroMatrix = new THREE5.Matrix4().makeScale(0, 0, 0);
  tmpColor = new THREE5.Color();
  constructor(scene, textures) {
    const boxGeo = new THREE5.BoxGeometry(1, 1, 1);
    const boxMat = new THREE5.MeshLambertMaterial({ color: 16777215 });
    this.debrisMesh = new THREE5.InstancedMesh(boxGeo, boxMat, MAX_DEBRIS);
    this.debrisMesh.instanceMatrix.setUsage(THREE5.DynamicDrawUsage);
    this.debrisMesh.frustumCulled = false;
    this.debrisMesh.castShadow = false;
    this.debrisMesh.receiveShadow = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris.push({
        active: false,
        pos: new THREE5.Vector3(),
        vel: new THREE5.Vector3(),
        rot: new THREE5.Euler(),
        angVel: new THREE5.Vector3(),
        size: 0.5,
        age: 0,
        maxAge: 2
      });
      this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
      this.debrisMesh.setColorAt(i, this.tmpColor.setHex(16777215));
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
    scene.add(this.debrisMesh);
    const logGeo = new THREE5.CylinderGeometry(0.45, 0.48, 2.6, 8);
    logGeo.rotateZ(Math.PI / 2);
    const logMat = new THREE5.MeshLambertMaterial({ map: textures.bark });
    this.logMesh = new THREE5.InstancedMesh(logGeo, logMat, MAX_LOGS);
    this.logMesh.instanceMatrix.setUsage(THREE5.DynamicDrawUsage);
    this.logMesh.frustumCulled = false;
    this.logMesh.castShadow = true;
    this.logMesh.receiveShadow = true;
    for (let i = 0; i < MAX_LOGS; i++) {
      this.logs.push({
        active: false,
        pos: new THREE5.Vector3(),
        vel: new THREE5.Vector3(),
        yaw: 0,
        rollAngle: 0,
        radius: 0.45,
        length: 2.6,
        age: 0,
        maxAge: 7
      });
      this.logMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.logMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.logMesh);
    this.ringGroup = new THREE5.Group();
    const ringGeo = new THREE5.RingGeometry(0.65, 1, 24);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_RINGS; i++) {
      const mat = new THREE5.MeshBasicMaterial({
        color: 16765276,
        transparent: true,
        opacity: 0,
        side: THREE5.DoubleSide,
        depthWrite: false
      });
      const mesh = new THREE5.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.ringGroup.add(mesh);
      this.rings.push({ mesh, mat, active: false, age: 0, maxAge: 0.4, maxScale: 6 });
    }
    scene.add(this.ringGroup);
  }
  spawnVoxel(x, y, z, colorHex, size, burstOrigin, speedScale = 1) {
    const idx = this.debrisCursor;
    this.debrisCursor = (this.debrisCursor + 1) % MAX_DEBRIS;
    const d = this.debris[idx];
    d.active = true;
    d.pos.set(x, Math.max(size * 0.5, y), z);
    d.size = size;
    d.age = 0;
    d.maxAge = 1.45 + Math.random() * 1.15;
    let dx = (Math.random() - 0.5) * 2;
    let dz = (Math.random() - 0.5) * 2;
    if (burstOrigin) {
      dx = x - burstOrigin.x + (Math.random() - 0.5) * 1.4;
      dz = z - burstOrigin.z + (Math.random() - 0.5) * 1.4;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
    }
    const horiz = (4.5 + Math.random() * 9.5) * speedScale;
    const up = (5.5 + Math.random() * 9.5) * speedScale;
    d.vel.set(dx * horiz, up, dz * horiz);
    d.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    d.angVel.set(
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14,
      (Math.random() - 0.5) * 14
    );
    this.debrisMesh.setColorAt(idx, this.tmpColor.setHex(colorHex));
    if (this.debrisMesh.instanceColor) this.debrisMesh.instanceColor.needsUpdate = true;
  }
  spawnBurst(origin, colors, count, sizeRange = [0.35, 0.72], speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const col = colors[i % colors.length];
      const sz = sizeRange[0] + Math.random() * (sizeRange[1] - sizeRange[0]);
      this.spawnVoxel(
        origin.x + (Math.random() - 0.5) * 1.4,
        origin.y + Math.random() * 1.2,
        origin.z + (Math.random() - 0.5) * 1.4,
        col,
        sz,
        origin,
        speedScale
      );
    }
  }
  spawnRollingLog(x, y, z, pushDirX, pushDirZ, scale = 1) {
    const idx = this.logCursor;
    this.logCursor = (this.logCursor + 1) % MAX_LOGS;
    const l = this.logs[idx];
    l.active = true;
    l.pos.set(x, Math.max(0.6, y), z);
    const len = Math.hypot(pushDirX, pushDirZ) || 1;
    const nx = pushDirX / len;
    const nz = pushDirZ / len;
    const spd = 5.5 + Math.random() * 5;
    l.vel.set(nx * spd, 4 + Math.random() * 3.5, nz * spd);
    l.yaw = Math.atan2(nx, nz);
    l.rollAngle = Math.random() * Math.PI * 2;
    l.radius = 0.45 * scale;
    l.length = 1 * scale;
    l.age = 0;
    l.maxAge = 5.5 + Math.random() * 2.5;
  }
  spawnShockwave(x, y, z, maxScale, colorHex = 16765276) {
    const slot = this.rings.find((r) => !r.active) ?? this.rings[0];
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 0.36;
    slot.maxScale = maxScale;
    slot.mat.color.setHex(colorHex);
    slot.mat.opacity = 0.92;
    slot.mesh.position.set(x, Math.max(0.18, y), z);
    slot.mesh.scale.set(0.5, 1, 0.5);
    slot.mesh.visible = true;
  }
  clearAll() {
    for (let i = 0; i < MAX_DEBRIS; i++) {
      this.debris[i].active = false;
      this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.debrisMesh.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < MAX_LOGS; i++) {
      this.logs[i].active = false;
      this.logMesh.setMatrixAt(i, this.zeroMatrix);
    }
    this.logMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
  }
  update(dt) {
    const gravity = 28;
    let debrisDirty = false;
    for (let i = 0; i < MAX_DEBRIS; i++) {
      const d = this.debris[i];
      if (!d.active) continue;
      debrisDirty = true;
      d.age += dt;
      if (d.age >= d.maxAge) {
        d.active = false;
        this.debrisMesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      d.vel.y -= gravity * dt;
      d.pos.addScaledVector(d.vel, dt);
      const floorY = d.size * 0.5;
      if (d.pos.y < floorY) {
        d.pos.y = floorY;
        if (Math.abs(d.vel.y) > 1.8) {
          d.vel.y = -d.vel.y * 0.48;
          d.vel.x *= 0.76;
          d.vel.z *= 0.76;
          d.angVel.multiplyScalar(0.8);
        } else {
          d.vel.y = 0;
          d.vel.x *= Math.max(0, 1 - 6 * dt);
          d.vel.z *= Math.max(0, 1 - 6 * dt);
          d.angVel.multiplyScalar(Math.max(0, 1 - 6 * dt));
        }
      }
      d.rot.x += d.angVel.x * dt;
      d.rot.y += d.angVel.y * dt;
      d.rot.z += d.angVel.z * dt;
      const fadeT = Math.max(0, (d.age - d.maxAge * 0.68) / (d.maxAge * 0.32));
      const scale = d.size * (1 - fadeT);
      this.dummy.position.copy(d.pos);
      this.dummy.rotation.copy(d.rot);
      this.dummy.scale.set(scale, scale, scale);
      this.dummy.updateMatrix();
      this.debrisMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (debrisDirty) this.debrisMesh.instanceMatrix.needsUpdate = true;
    let logsDirty = false;
    for (let i = 0; i < MAX_LOGS; i++) {
      const l = this.logs[i];
      if (!l.active) continue;
      logsDirty = true;
      l.age += dt;
      if (l.age >= l.maxAge) {
        l.active = false;
        this.logMesh.setMatrixAt(i, this.zeroMatrix);
        continue;
      }
      l.vel.y -= gravity * dt;
      l.pos.addScaledVector(l.vel, dt);
      if (l.pos.y < l.radius) {
        l.pos.y = l.radius;
        if (Math.abs(l.vel.y) > 1.2) {
          l.vel.y = -l.vel.y * 0.34;
        } else {
          l.vel.y = 0;
        }
        const drag = Math.max(0, 1 - 1.35 * dt);
        l.vel.x *= drag;
        l.vel.z *= drag;
      }
      const horizSpeed = Math.hypot(l.vel.x, l.vel.z);
      l.rollAngle += horizSpeed / Math.max(0.2, l.radius) * dt;
      const fadeT = Math.max(0, (l.age - l.maxAge * 0.78) / (l.maxAge * 0.22));
      const s = l.length * (1 - fadeT);
      this.dummy.position.copy(l.pos);
      this.dummy.rotation.set(0, l.yaw, 0);
      this.dummy.rotateX(l.rollAngle);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.logMesh.setMatrixAt(i, this.dummy.matrix);
    }
    if (logsDirty) this.logMesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      if (!r.active) continue;
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const p = r.age / r.maxAge;
      const sc = 0.5 + (r.maxScale - 0.5) * (1 - Math.pow(1 - p, 2));
      r.mesh.scale.set(sc, 1, sc);
      r.mat.opacity = (1 - p) * 0.85;
    }
  }
};

// src/weapons.ts
import * as THREE6 from "three";
var WeaponSystem = class {
  playerProjectiles = [];
  rearBombs = [];
  enemyBolts = [];
  sporeOrbs = [];
  root;
  stemMat = new THREE6.MeshStandardMaterial({ color: 16709087, roughness: 0.55 });
  shimejiCapMat = new THREE6.MeshStandardMaterial({ color: 10249528, roughness: 0.5 });
  eringiCapMat = new THREE6.MeshStandardMaterial({ color: 14268556, roughness: 0.45, emissive: 4469521, emissiveIntensity: 0.25 });
  matsutakeCapMat = new THREE6.MeshStandardMaterial({ color: 8142358, roughness: 0.4, emissive: 16737792, emissiveIntensity: 0.55 });
  giantCapMat = new THREE6.MeshStandardMaterial({ color: 16758531, roughness: 0.3, emissive: 16743168, emissiveIntensity: 1.25 });
  bombCapMat = new THREE6.MeshStandardMaterial({ color: 15085117, roughness: 0.4, emissive: 11145489, emissiveIntensity: 0.5 });
  enokiMat = new THREE6.MeshBasicMaterial({ color: 16776688 });
  enemyBoltMat = new THREE6.MeshBasicMaterial({ color: 16731451 });
  sporeMat = new THREE6.MeshStandardMaterial({ color: 10420070, emissive: 5627960, emissiveIntensity: 1.1 });
  constructor(scene) {
    this.root = new THREE6.Group();
    scene.add(this.root);
  }
  clear() {
    for (const p of this.playerProjectiles) this.root.remove(p.mesh);
    this.playerProjectiles.length = 0;
    for (const b of this.rearBombs) this.root.remove(b.mesh);
    this.rearBombs.length = 0;
    for (const eb of this.enemyBolts) this.root.remove(eb.mesh);
    this.enemyBolts.length = 0;
    for (const s of this.sporeOrbs) this.root.remove(s.mesh);
    this.sporeOrbs.length = 0;
  }
  buildMushroomMesh(tier) {
    const g = new THREE6.Group();
    if (tier === "enoki") {
      const s = new THREE6.Mesh(new THREE6.BoxGeometry(0.16, 0.16, 0.95), this.enokiMat);
      g.add(s);
      return g;
    }
    let scale = 1;
    let capMat = this.shimejiCapMat;
    let stemLen = 0.65;
    let capW = 0.58;
    if (tier === "shimeji") {
      scale = 0.95;
      capMat = this.shimejiCapMat;
      stemLen = 0.65;
      capW = 0.54;
    } else if (tier === "eringi") {
      scale = 1.18;
      capMat = this.eringiCapMat;
      stemLen = 1.15;
      capW = 0.68;
    } else if (tier === "matsutake") {
      scale = 1.45;
      capMat = this.matsutakeCapMat;
      stemLen = 0.85;
      capW = 0.9;
    } else {
      scale = 2.45;
      capMat = this.giantCapMat;
      stemLen = 0.95;
      capW = 1.12;
    }
    const stem = new THREE6.Mesh(new THREE6.BoxGeometry(0.32 * scale, 0.32 * scale, stemLen * scale), this.stemMat);
    stem.position.z = stemLen * 0.3 * scale;
    g.add(stem);
    const cap = new THREE6.Mesh(new THREE6.BoxGeometry(capW * scale, capW * scale, 0.44 * scale), capMat);
    cap.position.z = -stemLen * 0.32 * scale;
    g.add(cap);
    const tip = new THREE6.Mesh(new THREE6.BoxGeometry(capW * 0.65 * scale, capW * 0.65 * scale, 0.24 * scale), capMat);
    tip.position.z = -stemLen * 0.55 * scale;
    g.add(tip);
    return g;
  }
  spawnPlayerShot(origin, dir, tier) {
    const mesh = this.buildMushroomMesh(tier);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.root.add(mesh);
    let speed = 56;
    let damage = 18;
    let blastRadius = 2;
    let piercing = false;
    let maxAge = 1.65;
    if (tier === "enoki") {
      speed = 92;
      damage = 9;
      blastRadius = 0.8;
      maxAge = 0.9;
    } else if (tier === "shimeji") {
      speed = 60;
      damage = 18;
      blastRadius = 2;
    } else if (tier === "eringi") {
      speed = 68;
      damage = 30;
      blastRadius = 2.5;
      piercing = true;
    } else if (tier === "matsutake") {
      speed = 54;
      damage = 54;
      blastRadius = 6.2;
    } else {
      speed = 50;
      damage = 95;
      blastRadius = 10.5;
      piercing = false;
    }
    this.playerProjectiles.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      tier,
      damage,
      blastRadius,
      piercing,
      hitIds: /* @__PURE__ */ new Set(),
      age: 0,
      maxAge,
      active: true
    });
  }
  spawnRearBomb(origin, rearDir) {
    const g = new THREE6.Group();
    const stem = new THREE6.Mesh(new THREE6.BoxGeometry(0.62, 0.65, 0.62), this.stemMat);
    stem.position.y = 0.35;
    g.add(stem);
    const cap = new THREE6.Mesh(new THREE6.BoxGeometry(1.32, 0.65, 1.32), this.bombCapMat);
    cap.position.y = 0.88;
    g.add(cap);
    const dot = new THREE6.Mesh(new THREE6.BoxGeometry(0.32, 0.14, 0.32), this.stemMat);
    dot.position.set(0.28, 1.24, 0.18);
    g.add(dot);
    g.position.copy(origin);
    this.root.add(g);
    this.rearBombs.push({
      mesh: g,
      pos: origin.clone(),
      vel: rearDir.clone().multiplyScalar(11.5).add(new THREE6.Vector3(0, 6.2, 0)),
      age: 0,
      fuse: 0.48,
      active: true
    });
  }
  spawnEnemyBolt(origin, dir, damage, speed) {
    const mesh = new THREE6.Mesh(new THREE6.BoxGeometry(0.45, 0.45, 0.95), this.enemyBoltMat);
    mesh.position.copy(origin);
    mesh.lookAt(origin.clone().add(dir));
    this.root.add(mesh);
    this.enemyBolts.push({
      mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(speed),
      damage,
      age: 0,
      maxAge: 2.8,
      active: true
    });
  }
  spawnSporeOrb(origin, value) {
    const mesh = new THREE6.Mesh(new THREE6.OctahedronGeometry(0.55, 0), this.sporeMat);
    mesh.position.set(origin.x, Math.max(1.2, origin.y + 1), origin.z);
    this.root.add(mesh);
    this.sporeOrbs.push({
      mesh,
      pos: mesh.position.clone(),
      vel: new THREE6.Vector3((Math.random() - 0.5) * 6, 5.5, (Math.random() - 0.5) * 6),
      value,
      age: 0,
      active: true
    });
  }
  cleanupInactive() {
    for (let i = this.playerProjectiles.length - 1; i >= 0; i--) {
      if (!this.playerProjectiles[i].active) {
        this.root.remove(this.playerProjectiles[i].mesh);
        this.playerProjectiles.splice(i, 1);
      }
    }
    for (let i = this.rearBombs.length - 1; i >= 0; i--) {
      if (!this.rearBombs[i].active) {
        this.root.remove(this.rearBombs[i].mesh);
        this.rearBombs.splice(i, 1);
      }
    }
    for (let i = this.enemyBolts.length - 1; i >= 0; i--) {
      if (!this.enemyBolts[i].active) {
        this.root.remove(this.enemyBolts[i].mesh);
        this.enemyBolts.splice(i, 1);
      }
    }
    for (let i = this.sporeOrbs.length - 1; i >= 0; i--) {
      if (!this.sporeOrbs[i].active) {
        this.root.remove(this.sporeOrbs[i].mesh);
        this.sporeOrbs.splice(i, 1);
      }
    }
  }
};

// src/game.ts
var DEFAULT_SAVE = {
  schemaVersion: 1,
  bestScore: 0,
  unlockedLostForest: false
};
var TOTAL_WAVES = 5;
var WAVE_CONFIGS = {
  1: {
    groups: [
      { kind: "logging_tank", count: 3, minR: 52, maxR: 78 },
      { kind: "armored_car", count: 4, minR: 44, maxR: 68 }
    ],
    toast: "WAVE 1 \u958B\u59CB\uFF01\u6226\u8ECA\u3068\u88C5\u7532\u8ECA\u3092\u6483\u9000\u305B\u3088\uFF01",
    warn: false
  },
  2: {
    groups: [
      { kind: "logging_tank", count: 3, minR: 56, maxR: 84 },
      { kind: "helicopter", count: 4, minR: 46, maxR: 74 }
    ],
    toast: "WAVE 2 \u8972\u6765\uFF01\u6226\u8ECA\u3068\u653B\u6483\u30D8\u30EA\u51FA\u73FE\uFF01",
    warn: false
  },
  3: {
    groups: [{ kind: "ufo", count: 5, minR: 50, maxR: 82 }],
    toast: "WAVE 3 \u8972\u6765\uFF01\u5186\u76E4\u578BUFO\u306E\u4E88\u544A\u7DDA\u30EC\u30FC\u30B6\u30FC\u306B\u6CE8\u610F\uFF01",
    warn: true
  },
  4: {
    groups: [
      { kind: "logging_tank", count: 3, minR: 58, maxR: 88 },
      { kind: "armored_car", count: 3, minR: 48, maxR: 78 },
      { kind: "helicopter", count: 2, minR: 52, maxR: 80 },
      { kind: "ufo", count: 3, minR: 54, maxR: 86 }
    ],
    toast: "WAVE 4 \u8972\u6765\uFF01\u5730\u4E0A\u90E8\u968A\uFF06UFO\u6DF7\u6210\u8ECD\uFF01",
    warn: true
  },
  5: {
    groups: [
      { kind: "boss_corp", count: 1, minR: 68, maxR: 68 },
      { kind: "ufo", count: 4, minR: 52, maxR: 82 }
    ],
    toast: "FINAL WAVE\uFF01\u5DE8\u5927\u4E8C\u8DB3\u30ED\u30DC\u300E\u68EE\u6797\u958B\u767A\u682A\u5F0F\u4F1A\u793E\u300F\uFF0B\u8B77\u885BUFO\u51FA\u73FE\uFF01",
    warn: true
  }
};
var TOTAL_RUN_ENEMIES = Object.values(WAVE_CONFIGS).reduce(
  (sum, cfg) => sum + cfg.groups.reduce((gSum, g) => gSum + g.count, 0),
  0
);
var WEAPON_LABELS = {
  shimeji: { name: "\u3057\u3081\u3058\u901F\u5C04", tag: "Lv.1" },
  eringi: { name: "\u30A8\u30EA\u30F3\u30AE\u8CAB\u901A", tag: "Lv.2" },
  matsutake: { name: "\u677E\u8338\u5927\u7206\u767A", tag: "Lv.3" },
  giant_matsutake: { name: "\u5DE8\u5927\u677E\u8338\u7832", tag: "MAX!" }
};
var RESULT_MOE_QUOTE = "\u591A\u5C11\u306E\u72A0\u7272\u306F\u3002\u3002\u3002\u3084\u3080\u3092\u5F97\u307E\u305B\u3093\uFF01";
var ForestPanzerGame = class {
  canvas;
  renderer;
  scene;
  camera;
  timer = new THREE7.Timer();
  sfx;
  input;
  textures;
  world;
  destruction;
  tank;
  enemies;
  weapons;
  screen = "title";
  paused = false;
  ready = false;
  rafId = 0;
  // Run state
  score = 0;
  wave = 1;
  totalEnemiesInRun = TOTAL_RUN_ENEMIES;
  defeatedEnemies = 0;
  mushroomsConsumed = 0;
  spore = 0;
  weaponTier = "shimeji";
  maxModeTimer = 0;
  victory = false;
  lostForestAchievement = false;
  saveData = { ...DEFAULT_SAVE };
  // Timers & feedback
  countdownTimer = 0;
  lastCountdownStep = -1;
  fireCooldown = 0;
  enokiCooldown = 0;
  bombCooldown = 0;
  cameraShake = 0;
  toastTimer = 0;
  cutinTimer = 0;
  misfireToastCooldown = 0;
  // Title comedy loop
  titleTimer = 0;
  titlePhase = 0;
  // Camera smooth state
  camPos = new THREE7.Vector3(7.5, 4.4, -7.2);
  camLook = new THREE7.Vector3(0, 1.8, 0.5);
  // Aim assist & Manual Lock-On (ground + air!)
  lockedTarget = null;
  manualLockTarget = null;
  indicatorPool = [];
  // DOM refs
  elTitle = document.getElementById("title-screen");
  elTitleSpeech = document.getElementById("title-speech");
  elTitleBoom = document.getElementById("title-boom-sfx");
  elTitleMoeImg = document.getElementById("title-moe-img");
  elTitleBest = document.getElementById("title-best-score");
  elBtnStart = document.getElementById("btn-start");
  elCountdown = document.getElementById("countdown-overlay");
  elCountdownText = document.getElementById("countdown-text");
  elHud = document.getElementById("hud");
  elHpText = document.getElementById("hp-text");
  elHpFill = document.getElementById("hp-fill");
  elForestText = document.getElementById("forest-text");
  elForestFill = document.getElementById("forest-fill");
  elWaveLabel = document.getElementById("wave-label");
  elEnemyCount = document.getElementById("enemy-count-label");
  elScoreVal = document.getElementById("score-val");
  elBtnMute = document.getElementById("btn-mute");
  elWeaponLabel = document.getElementById("weapon-label");
  elWeaponTag = document.getElementById("weapon-tier-tag");
  elSporeFill = document.getElementById("spore-fill");
  elBombStatus = document.getElementById("bomb-status");
  elElevationLabel = document.getElementById("elevation-label");
  elBossBarWrap = document.getElementById("boss-bar-wrap");
  elBossHpFill = document.getElementById("boss-hp-fill");
  elBossPartLeft = document.getElementById("boss-part-left");
  elBossPartRight = document.getElementById("boss-part-right");
  elBossPartLegs = document.getElementById("boss-part-legs");
  elBossPartCore = document.getElementById("boss-part-core");
  elToast = document.getElementById("toast-banner");
  elReticle = document.getElementById("reticle");
  elReticleAngle = document.getElementById("reticle-angle");
  elLockOnMarker = document.getElementById("lockon-marker");
  elLockOnBtn = document.getElementById("btn-lockon");
  elLockOnLabel = document.getElementById("btn-lockon-label");
  elIndicators = document.getElementById("enemy-indicators");
  elCutin = document.getElementById("cutin-overlay");
  elResult = document.getElementById("result-screen");
  elResTitle = document.getElementById("result-title");
  elResMoeQuote = document.getElementById("result-moe-quote");
  elResDefeat = document.getElementById("res-defeat-rate");
  elResForest = document.getElementById("res-forest-rate");
  elResMushrooms = document.getElementById("res-mushrooms");
  elResBonus = document.getElementById("res-forest-bonus");
  elResScore = document.getElementById("res-score");
  elResBest = document.getElementById("res-best");
  elAchievementBox = document.getElementById("achievement-box");
  elBtnRetry = document.getElementById("btn-retry");
  elBtnToTitle = document.getElementById("btn-to-title");
  constructor(canvas2) {
    this.canvas = canvas2;
    this.sfx = new SfxEngine();
    this.input = new InputManager(() => this.sfx.unlock());
    this.renderer = new THREE7.WebGLRenderer({
      canvas: canvas2,
      antialias: true,
      powerPreference: "high-performance"
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE7.SRGBColorSpace;
    this.renderer.toneMapping = THREE7.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE7.PCFShadowMap;
    this.scene = new THREE7.Scene();
    this.camera = new THREE7.PerspectiveCamera(56, window.innerWidth / window.innerHeight, 0.4, 480);
    this.handleResize();
    window.addEventListener("resize", this.handleResize);
    canvas2.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.paused = true;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        this.sfx.suspend();
      } else {
        this.sfx.resume();
      }
    });
    this.bindUiEvents();
  }
  async init() {
    this.textures = await createGameTextures();
    this.destruction = new VoxelDestructionSystem(this.scene, this.textures);
    this.world = new ForestWorld(this.scene, this.textures);
    this.tank = new PlayerTank(this.scene, this.textures);
    this.enemies = new EnemyManager(this.scene, this.textures);
    this.weapons = new WeaponSystem(this.scene);
    try {
      const loaded = await loadState("moe_panzer_save", DEFAULT_SAVE);
      this.saveData = {
        ...DEFAULT_SAVE,
        ...loaded,
        bestScore: Number.isFinite(loaded?.bestScore) ? loaded.bestScore : 0
      };
    } catch {
      this.saveData = { ...DEFAULT_SAVE };
    }
    this.elTitleBest.textContent = `\u30D9\u30B9\u30C8\u30B9\u30B3\u30A2: ${this.saveData.bestScore.toLocaleString()}`;
    this.updateMuteLabel();
    this.setupTitleScene();
    await warmupShaders(this.renderer, this.scene, this.camera);
    this.ready = true;
    this.elBtnStart.setAttribute("data-gate", "ready");
    this.registerWindowHandle();
    this.startLoop();
  }
  bindUiEvents() {
    this.elBtnStart.addEventListener("click", () => {
      if (!this.ready) return;
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.startRun();
    });
    this.elBtnRetry.addEventListener("click", () => {
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.startRun();
    });
    this.elBtnToTitle.addEventListener("click", () => {
      this.sfx.unlock();
      this.sfx.playUiClick();
      this.returnToTitle();
    });
    this.elBtnMute.addEventListener("click", () => {
      this.sfx.toggleMute();
      this.updateMuteLabel();
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Enter" && this.screen === "title" && this.ready) {
        this.sfx.unlock();
        this.sfx.playUiClick();
        this.startRun();
      }
    });
  }
  updateMuteLabel() {
    this.elBtnMute.textContent = this.sfx.isMuted() ? "\u52B9\u679C\u97F3 OFF" : "\u52B9\u679C\u97F3 ON";
  }
  handleResize = () => {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 66 : 56;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  };
  setupTitleScene() {
    this.screen = "title";
    this.tank.reset();
    this.tank.hullYaw = 0.85;
    this.tank.turretYaw = 0.42;
    this.tank.barrelPitch = 0;
    this.tank.syncVisuals(0, 0, 0);
    this.world.restoreTitleTrees();
    this.enemies.clear();
    this.weapons.clear();
    this.destruction.clearAll();
    this.clearManualLock();
    this.input.clearQueuedActions();
    this.titleTimer = 0;
    this.titlePhase = 0;
    this.elTitleSpeech.textContent = "\u300E\u6211\u3005\u306F\u68EE\u3092\u5B88\u308A\u305F\u3044\u306E\u3067\u3059\uFF01\u300F";
    this.elTitleBoom.classList.remove("show");
    this.elTitle.classList.remove("hidden");
    this.elCountdown.classList.add("hidden");
    this.elHud.classList.add("hidden");
    this.elResult.classList.add("hidden");
    this.input.setTouchVisible(false);
    this.camPos.set(-6.4, 3.35, -5.6);
    this.camLook.set(0.3, 1.5, 1.1);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }
  returnToTitle() {
    this.world.populateForest();
    this.setupTitleScene();
  }
  startRun() {
    this.world.populateForest();
    this.destruction.clearAll();
    this.enemies.clear();
    this.weapons.clear();
    this.tank.reset();
    this.clearManualLock();
    this.input.clearQueuedActions();
    this.score = 0;
    this.wave = 1;
    this.totalEnemiesInRun = TOTAL_RUN_ENEMIES;
    this.defeatedEnemies = 0;
    this.mushroomsConsumed = 0;
    this.spore = 0;
    this.weaponTier = "shimeji";
    this.maxModeTimer = 0;
    this.victory = false;
    this.lostForestAchievement = false;
    this.fireCooldown = 0;
    this.enokiCooldown = 0;
    this.bombCooldown = 0;
    this.cutinTimer = 0;
    this.elCutin.classList.remove("active");
    this.elBossBarWrap.classList.add("hidden");
    this.screen = "countdown";
    this.countdownTimer = 3.2;
    this.lastCountdownStep = -1;
    this.elTitle.classList.add("hidden");
    this.elResult.classList.add("hidden");
    this.elHud.classList.remove("hidden");
    this.elCountdown.classList.remove("hidden");
    this.elReticle.classList.add("hidden");
    this.input.setTouchVisible(true);
    this.spawnWave(1, false);
    this.updateHud();
  }
  spawnWave(waveNum, showWaveToast = true) {
    this.wave = waveNum;
    const cfg = WAVE_CONFIGS[waveNum];
    if (!cfg) return;
    for (const grp of cfg.groups) {
      if (grp.kind === "boss_corp") {
        const ang = this.tank.turretYaw;
        const bx = THREE7.MathUtils.clamp(this.tank.position.x - Math.sin(ang) * grp.minR, -ARENA_RADIUS + 18, ARENA_RADIUS - 18);
        const bz = THREE7.MathUtils.clamp(this.tank.position.z - Math.cos(ang) * grp.minR, -ARENA_RADIUS + 18, ARENA_RADIUS - 18);
        this.enemies.spawnEnemy("boss_corp", bx, bz);
      } else {
        for (let i = 0; i < grp.count; i++) {
          const ang = i / grp.count * Math.PI * 2 + Math.random() * 0.65;
          const r = grp.minR + Math.random() * (grp.maxR - grp.minR);
          const ex = Math.cos(ang) * r;
          const ez = Math.sin(ang) * r;
          this.enemies.spawnEnemy(grp.kind, ex, ez);
        }
      }
    }
    if (showWaveToast) {
      this.showToast(cfg.toast, cfg.warn);
    }
  }
  showToast(msg, isWarn) {
    this.elToast.textContent = msg;
    this.elToast.classList.toggle("warn", isWarn);
    this.elToast.classList.add("show");
    this.toastTimer = 2.6;
  }
  triggerMaxCutin() {
    this.weaponTier = "giant_matsutake";
    this.maxModeTimer = 10.5;
    this.tank.setWeaponTierVisual("giant_matsutake");
    this.sfx.playEvolution(true);
    this.elCutin.classList.add("active");
    this.cutinTimer = 2.3;
    this.cameraShake = Math.max(this.cameraShake, 0.55);
  }
  addSpore(amount) {
    if (this.weaponTier === "giant_matsutake") return;
    const prevTier = this.weaponTier;
    this.spore = Math.min(100, this.spore + amount);
    if (this.spore >= 100) {
      this.triggerMaxCutin();
      return;
    }
    let nextTier = "shimeji";
    if (this.spore >= 66) nextTier = "matsutake";
    else if (this.spore >= 33) nextTier = "eringi";
    if (nextTier !== prevTier) {
      this.weaponTier = nextTier;
      this.tank.setWeaponTierVisual(nextTier);
      this.sfx.playEvolution(false);
      this.showToast(`\u4E3B\u7832\u9032\u5316\uFF01\u300E${WEAPON_LABELS[nextTier].name}\u300F\uFF01`, false);
    }
  }
  startLoop() {
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      if (this.paused) return;
      this.timer.update(now);
      const dt = Math.min(0.05, Math.max(1e-3, this.timer.getDelta()));
      this.step(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(tick);
  }
  step(dt) {
    if (!this.ready) return;
    this.destruction.update(dt);
    this.world.update(dt, this.tank.position);
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.elToast.classList.remove("show");
    }
    if (this.cutinTimer > 0) {
      this.cutinTimer -= dt;
      if (this.cutinTimer <= 0) this.elCutin.classList.remove("active");
    }
    if (this.misfireToastCooldown > 0) this.misfireToastCooldown -= dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 2.8);
    if (this.screen === "title") {
      this.updateTitleComedy(dt);
      return;
    }
    if (this.screen === "countdown") {
      this.input.clearQueuedActions();
      this.updateCountdown(dt);
      this.updateChaseCamera(dt);
      this.updateReticlePosition();
      return;
    }
    if (this.screen === "playing") {
      this.updateGameplay(dt);
      this.updateChaseCamera(dt);
      this.updateReticlePosition();
      this.updateHud();
      this.updateLockOnMarker();
      this.updateOffscreenIndicators();
    } else if (this.screen === "gameover") {
      this.updateChaseCamera(dt);
    }
  }
  updateTitleComedy(dt) {
    this.titleTimer += dt;
    const sway = Math.sin(this.titleTimer * 0.6) * 0.4;
    const shakeX = (Math.random() - 0.5) * this.cameraShake * 0.6;
    const shakeY = (Math.random() - 0.5) * this.cameraShake * 0.4;
    this.camera.position.set(-6.4 + sway + shakeX, 3.35 + shakeY, -5.6);
    this.camera.lookAt(0.3, 1.5, 1.1);
    if (this.titlePhase === 0 && this.titleTimer >= 2.2) {
      this.titlePhase = 1;
      this.tank.triggerRecoil(0.55);
      this.cameraShake = 0.7;
      this.elTitleBoom.classList.add("show");
      this.elTitleMoeImg.classList.add("bounce");
      this.sfx.playTitleBoom();
      this.world.explodeTitleTrees(this.destruction, 0);
      this.destruction.spawnShockwave(0, 0.3, 14, 9, 16765276);
    } else if (this.titlePhase === 1 && this.titleTimer >= 3.4) {
      this.titlePhase = 2;
      this.elTitleBoom.classList.remove("show");
      this.elTitleMoeImg.classList.remove("bounce");
      this.elTitleSpeech.textContent = "\u300E\u3042\u3048\u3066\uFF01\u4ED5\u65B9\u306A\u304F\uFF01\u300F";
    } else if (this.titlePhase === 2 && this.titleTimer >= 5.5) {
      this.titlePhase = 3;
      this.tank.triggerRecoil(0.6);
      this.cameraShake = 0.85;
      this.elTitleBoom.classList.add("show");
      this.elTitleMoeImg.classList.add("bounce");
      this.sfx.playTitleBoom();
      this.world.explodeTitleTrees(this.destruction, 1);
      this.destruction.spawnShockwave(1, 0.3, 19, 11, 16750899);
    } else if (this.titlePhase === 3 && this.titleTimer >= 6.8) {
      this.titlePhase = 4;
      this.elTitleBoom.classList.remove("show");
      this.elTitleMoeImg.classList.remove("bounce");
    } else if (this.titlePhase === 4 && this.titleTimer >= 9) {
      this.titlePhase = 0;
      this.titleTimer = 0;
      this.world.restoreTitleTrees();
      this.elTitleSpeech.textContent = "\u300E\u6211\u3005\u306F\u68EE\u3092\u5B88\u308A\u305F\u3044\u306E\u3067\u3059\uFF01\u300F";
    }
    this.tank.syncVisuals(dt, 0, 0);
  }
  updateCountdown(dt) {
    this.countdownTimer -= dt;
    let step = 3;
    if (this.countdownTimer <= 0.45) step = 0;
    else if (this.countdownTimer <= 1.35) step = 1;
    else if (this.countdownTimer <= 2.25) step = 2;
    if (step !== this.lastCountdownStep) {
      this.lastCountdownStep = step;
      const label = step === 0 ? "GO!" : String(step);
      this.elCountdownText.textContent = label;
      this.elCountdownText.style.animation = "none";
      void this.elCountdownText.offsetWidth;
      this.elCountdownText.style.animation = "popCount 0.45s cubic-bezier(0.2, 1.4, 0.4, 1)";
      this.sfx.playCountdown(step === 0);
    }
    if (this.countdownTimer <= 0) {
      this.screen = "playing";
      this.elCountdown.classList.add("hidden");
      this.elReticle.classList.remove("hidden");
      this.showToast(WAVE_CONFIGS[1].toast, false);
    }
    this.tank.syncVisuals(dt, 0, 0);
  }
  getEnemyAimPoint(e, out) {
    if (e.kind === "boss_corp" && e.bossParts) {
      return this.enemies.getBossPartWorldCenter(e, "core", out);
    }
    if (e.isFlying) {
      return out.copy(e.pos);
    }
    return out.set(e.pos.x, e.pos.y + e.height * 0.52, e.pos.z);
  }
  /**
   * Finds the nearest surviving enemy INCLUDING airborne enemies (helicopters & UFOs)!
   */
  findNearestEnemy(excludeId) {
    let nearest = null;
    let bestDistSq = Infinity;
    const px = this.tank.position.x;
    const py = 2.2;
    const pz = this.tank.position.z;
    const tmp = new THREE7.Vector3();
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      if (excludeId !== void 0 && e.id === excludeId) continue;
      this.getEnemyAimPoint(e, tmp);
      const dx = tmp.x - px;
      const dy = tmp.y - py;
      const dz = tmp.z - pz;
      const dSq = dx * dx + dy * dy + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearest = e;
      }
    }
    return nearest;
  }
  syncLockOnButton() {
    const active = this.manualLockTarget !== null && this.manualLockTarget.alive;
    this.elLockOnBtn.classList.toggle("active", active);
    this.elLockOnBtn.setAttribute("aria-pressed", active ? "true" : "false");
    this.elLockOnLabel.textContent = active ? "\u30ED\u30C3\u30AF\u89E3\u9664" : "\u30ED\u30C3\u30AF\u30AA\u30F3";
    if (!active) {
      this.elLockOnMarker.classList.add("hidden");
    }
  }
  clearManualLock() {
    this.manualLockTarget = null;
    this.syncLockOnButton();
  }
  toggleManualLock() {
    if (this.manualLockTarget !== null) {
      this.clearManualLock();
      this.sfx.playUiClick();
      return;
    }
    const target = this.findNearestEnemy();
    if (target) {
      this.manualLockTarget = target;
      this.syncLockOnButton();
      this.sfx.playUiClick();
    } else {
      this.clearManualLock();
    }
  }
  updateGameplay(dt) {
    const inp = this.input.poll();
    if (inp.lockOnTogglePressed) {
      this.toggleManualLock();
    }
    const turretTurnSpeed = 2.15;
    const pitchSpeed = 1.15;
    const hasManualAim = Math.abs(inp.turretTurn) > 0.01 || Math.abs(inp.barrelPitchInput) > 0.01;
    if (hasManualAim) {
      if (this.manualLockTarget !== null) {
        this.clearManualLock();
      }
      this.tank.turretYaw += inp.turretTurn * turretTurnSpeed * dt;
      this.tank.barrelPitch = THREE7.MathUtils.clamp(
        this.tank.barrelPitch + inp.barrelPitchInput * pitchSpeed * dt,
        0,
        MAX_BARREL_PITCH
      );
    } else if (this.manualLockTarget !== null) {
      if (!this.manualLockTarget.alive) {
        this.manualLockTarget = this.findNearestEnemy();
        this.syncLockOnButton();
      }
      if (this.manualLockTarget) {
        const aimPt = this.getEnemyAimPoint(this.manualLockTarget, new THREE7.Vector3());
        const turretOriginY = this.tank.position.y + 2.28;
        const dx = aimPt.x - this.tank.position.x;
        const dy = aimPt.y - turretOriginY;
        const dz = aimPt.z - this.tank.position.z;
        const horizDist = Math.hypot(dx, dz) || 0.01;
        const desiredYaw = Math.atan2(-dx, -dz);
        let diffYaw = desiredYaw - this.tank.turretYaw;
        while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
        while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
        const maxTurn = 6.2 * dt;
        const smoothYaw = diffYaw * (1 - Math.exp(-9 * dt));
        this.tank.turretYaw += THREE7.MathUtils.clamp(smoothYaw, -maxTurn, maxTurn);
        const desiredPitch = THREE7.MathUtils.clamp(Math.atan2(dy, horizDist), 0, MAX_BARREL_PITCH);
        const diffPitch = desiredPitch - this.tank.barrelPitch;
        const maxPitchStep = 3.2 * dt;
        const smoothPitch = diffPitch * (1 - Math.exp(-8.5 * dt));
        this.tank.barrelPitch = THREE7.MathUtils.clamp(
          this.tank.barrelPitch + THREE7.MathUtils.clamp(smoothPitch, -maxPitchStep, maxPitchStep),
          0,
          MAX_BARREL_PITCH
        );
      }
    }
    const maxSpeed = 15.2;
    let leftTrackDelta = 0;
    let rightTrackDelta = 0;
    if (inp.isTouchMove) {
      const mag = Math.min(1, Math.hypot(inp.moveX, inp.moveY));
      if (mag > 0.1) {
        const stickAngle = Math.atan2(-inp.moveX, inp.moveY);
        const targetHullYaw = this.tank.turretYaw + stickAngle;
        let diff = targetHullYaw - this.tank.hullYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.tank.hullYaw += THREE7.MathUtils.clamp(diff, -5.2 * dt, 5.2 * dt);
        const moveDist = mag * maxSpeed * dt;
        const fwdX = -Math.sin(this.tank.hullYaw);
        const fwdZ = -Math.cos(this.tank.hullYaw);
        this.tank.position.x += fwdX * moveDist;
        this.tank.position.z += fwdZ * moveDist;
        leftTrackDelta = moveDist;
        rightTrackDelta = moveDist;
      }
    } else {
      const hullTurn = -inp.moveX * 2.35 * dt;
      this.tank.hullYaw += hullTurn;
      const moveDist = inp.moveY * maxSpeed * dt;
      const fwdX = -Math.sin(this.tank.hullYaw);
      const fwdZ = -Math.cos(this.tank.hullYaw);
      this.tank.position.x += fwdX * moveDist;
      this.tank.position.z += fwdZ * moveDist;
      leftTrackDelta = moveDist - hullTurn * 1.4;
      rightTrackDelta = moveDist + hullTurn * 1.4;
    }
    const distCenter = Math.hypot(this.tank.position.x, this.tank.position.z);
    if (distCenter > ARENA_RADIUS - 2.6) {
      const s = (ARENA_RADIUS - 2.6) / distCenter;
      this.tank.position.x *= s;
      this.tank.position.z *= s;
    }
    for (const prop of this.world.props) {
      if (!prop.alive) continue;
      const dx = this.tank.position.x - prop.x;
      const dz = this.tank.position.z - prop.z;
      const d = Math.hypot(dx, dz) || 1e-3;
      const minD = prop.radius + 2;
      if (d < minD) {
        const push = minD - d;
        this.tank.position.x += dx / d * push;
        this.tank.position.z += dz / d * push;
      }
    }
    this.tank.syncVisuals(dt, leftTrackDelta, rightTrackDelta);
    if (this.weaponTier === "giant_matsutake") {
      this.maxModeTimer -= dt;
      this.spore = Math.max(0, this.maxModeTimer / 10.5 * 100);
      if (this.maxModeTimer <= 0) {
        this.weaponTier = "matsutake";
        this.spore = 70;
        this.tank.setWeaponTierVisual("matsutake");
      }
    }
    if (this.manualLockTarget && this.manualLockTarget.alive) {
      const muzzle = this.tank.getMuzzleWorldPosition(new THREE7.Vector3());
      const barrelFwd = this.tank.getBarrelForward(new THREE7.Vector3());
      const aimPt = this.getEnemyAimPoint(this.manualLockTarget, new THREE7.Vector3());
      const toTarget = aimPt.sub(muzzle).normalize();
      const dot = toTarget.dot(barrelFwd);
      this.lockedTarget = dot > 0.9 ? this.manualLockTarget : this.findAimAssistTarget();
    } else {
      this.lockedTarget = this.findAimAssistTarget();
    }
    this.elReticle.classList.toggle("locked", this.lockedTarget !== null);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (inp.fireHeld && this.fireCooldown <= 0) {
      this.fireMainCannon();
    }
    if (this.bombCooldown > 0) this.bombCooldown = Math.max(0, this.bombCooldown - dt);
    this.input.setBombCooldownVisual(this.bombCooldown > 0);
    if (inp.bombPressed && this.bombCooldown <= 0) {
      this.deployRearBomb();
    }
    if (this.enokiCooldown > 0) this.enokiCooldown -= dt;
    this.updateEnokiGatling(dt);
    this.updateProjectiles(dt);
    this.updateRearBombs(dt);
    this.updateSporeOrbs(dt);
    this.enemies.update(
      dt,
      this.tank.position,
      this.world,
      this.destruction,
      (origin, dir, dmg, spd) => this.weapons.spawnEnemyBolt(origin, dir, dmg, spd),
      (dmg) => this.damagePlayer(dmg),
      () => this.sfx.playTreeFall(),
      () => this.sfx.playUfoTelegraph(),
      () => this.sfx.playUfoLaser()
    );
    if (this.enemies.getAliveCount() === 0) {
      if (this.wave < TOTAL_WAVES) {
        this.spawnWave(this.wave + 1, true);
      } else {
        this.finishRun(true);
      }
    }
  }
  findAimAssistTarget() {
    const muzzle = this.tank.getMuzzleWorldPosition(new THREE7.Vector3());
    const barrelFwd = this.tank.getBarrelForward(new THREE7.Vector3());
    const aimPt = new THREE7.Vector3();
    const toE = new THREE7.Vector3();
    let best = null;
    let bestScore = Infinity;
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      this.getEnemyAimPoint(e, aimPt);
      toE.subVectors(aimPt, muzzle);
      const dist = toE.length();
      if (dist > 96 || dist < 1.2) continue;
      toE.divideScalar(dist);
      const dot = toE.dot(barrelFwd);
      const threshold = e.isFlying ? 0.945 : this.tank.barrelPitch < 0.14 ? 0.94 : 0.955;
      if (dot > threshold) {
        const metric = dist * (1.2 - dot);
        if (metric < bestScore) {
          bestScore = metric;
          best = e;
        }
      }
    }
    return best;
  }
  fireMainCannon() {
    const cooldowns = {
      shimeji: 0.17,
      eringi: 0.28,
      matsutake: 0.44,
      giant_matsutake: 0.36
    };
    this.fireCooldown = cooldowns[this.weaponTier];
    this.mushroomsConsumed++;
    const muzzle = this.tank.getMuzzleWorldPosition(new THREE7.Vector3());
    const dir = this.tank.getBarrelForward(new THREE7.Vector3());
    if (this.lockedTarget) {
      const isFreeAimBoss = this.lockedTarget.kind === "boss_corp" && this.manualLockTarget === null;
      if (!isFreeAimBoss) {
        const targetPos = this.getEnemyAimPoint(this.lockedTarget, new THREE7.Vector3());
        dir.copy(targetPos).sub(muzzle).normalize();
      }
    }
    this.weapons.spawnPlayerShot(muzzle, dir, this.weaponTier);
    this.tank.triggerRecoil(this.weaponTier === "giant_matsutake" ? 0.62 : 0.35);
    this.sfx.playCannon(this.weaponTier);
    if (this.weaponTier === "giant_matsutake") {
      this.cameraShake = Math.max(this.cameraShake, 0.35);
    }
  }
  deployRearBomb() {
    this.bombCooldown = 3.2;
    this.mushroomsConsumed++;
    const origin = this.tank.getRearBombWorldPosition(new THREE7.Vector3());
    const rearDir = new THREE7.Vector3(Math.sin(this.tank.hullYaw), 0, Math.cos(this.tank.hullYaw));
    this.weapons.spawnRearBomb(origin, rearDir);
    this.sfx.playBombDeploy();
  }
  updateEnokiGatling(dt) {
    let nearestFlyer = null;
    let bestD = 56;
    for (const e of this.enemies.enemies) {
      if (!e.alive || !e.isFlying) continue;
      const d = e.pos.distanceTo(this.tank.position);
      if (d < bestD) {
        bestD = d;
        nearestFlyer = e;
      }
    }
    this.tank.aimEnokiAt(nearestFlyer ? nearestFlyer.pos : null, dt);
    if (nearestFlyer && this.enokiCooldown <= 0) {
      this.enokiCooldown = 0.12;
      const origin = this.tank.getEnokiWorldPosition(new THREE7.Vector3());
      const dir = nearestFlyer.pos.clone().sub(origin).normalize();
      this.weapons.spawnPlayerShot(origin, dir, "enoki");
      this.sfx.playEnokiShot();
    }
  }
  onBossPartDestroyed(part) {
    this.sfx.playPartBreak();
    this.cameraShake = Math.max(this.cameraShake, 0.85);
    if (part === "left_arm") {
      this.score += 500;
      this.showToast("\u5DE6\u8155\u7834\u58CA\uFF01\u6B66\u88C5\u304C\u5F31\u4F53\u5316\uFF01", false);
    } else if (part === "right_arm") {
      this.score += 500;
      this.showToast("\u53F3\u8155\u7834\u58CA\uFF01\u6B66\u88C5\u304C\u5F31\u4F53\u5316\uFF01", false);
    } else if (part === "legs") {
      this.score += 600;
      this.showToast("\u811A\u90E8\u7834\u58CA\uFF01\u6B69\u884C\u901F\u5EA6\u304C\u5927\u5E45\u4F4E\u4E0B\uFF01", false);
    }
  }
  updateProjectiles(dt) {
    for (const p of this.weapons.playerProjectiles) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        continue;
      }
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.tier !== "enoki") {
        p.mesh.rotation.z += dt * 9;
      }
      let exploded = false;
      if (p.pos.y <= 0.2) {
        exploded = true;
      }
      if (!exploded) {
        const extraR = p.tier === "giant_matsutake" ? 2.1 : p.tier === "enoki" ? 0.8 : 1.05;
        for (const e of this.enemies.enemies) {
          if (!e.alive || p.hitIds.has(e.id)) continue;
          if (e.kind === "boss_corp" && e.bossParts) {
            const hitPart = this.enemies.findHitBossPart(e, p.pos, extraR);
            if (hitPart) {
              p.hitIds.add(e.id);
              const res = this.enemies.damageEnemy(e, p.damage, p.pos, this.destruction, hitPart);
              this.sfx.playVoxelShatter(p.tier === "giant_matsutake" ? 1.5 : 1.05);
              if (res.destroyedPart && res.destroyedPart !== "core") {
                this.onBossPartDestroyed(res.destroyedPart);
              }
              if (res.killed) this.onEnemyKilled(e);
              if (!p.piercing) {
                exploded = true;
                break;
              }
            }
          } else {
            const ey = e.isFlying ? e.pos.y : e.height * 0.5;
            const airBonus = e.isFlying && p.tier !== "enoki" ? 0.55 : 0;
            const d = Math.hypot(p.pos.x - e.pos.x, p.pos.y - ey, p.pos.z - e.pos.z);
            if (d <= e.radius + extraR + airBonus) {
              p.hitIds.add(e.id);
              const res = this.enemies.damageEnemy(e, p.damage, p.pos, this.destruction);
              this.sfx.playVoxelShatter(p.tier === "giant_matsutake" ? 1.5 : 1);
              if (res.killed) this.onEnemyKilled(e);
              if (!p.piercing) {
                exploded = true;
                break;
              }
            }
          }
        }
      }
      if (!exploded && p.tier !== "enoki") {
        const propRes = this.world.damagePropsAt(p.pos, p.piercing ? 1.4 : 1.15, this.destruction);
        if (propRes.hitAny) {
          this.sfx.playVoxelShatter(1);
          if (propRes.destroyedTree) this.onPlayerMisfireTree();
          if (!p.piercing) exploded = true;
        }
      }
      if (exploded) {
        p.active = false;
        if (p.blastRadius > 2.2) {
          this.applySplashDamage(p.pos, p.blastRadius, p.damage * 0.72, p.hitIds, true);
          this.destruction.spawnShockwave(
            p.pos.x,
            Math.max(0.28, p.pos.y),
            p.pos.z,
            p.blastRadius,
            p.tier === "giant_matsutake" ? 16755200 : 16765276
          );
          this.destruction.spawnBurst(
            p.pos,
            [16765276, 16743209, 16774064, 9194012],
            p.tier === "giant_matsutake" ? 28 : 14,
            [0.35, 0.75],
            1.25
          );
          if (p.tier === "giant_matsutake") {
            this.cameraShake = Math.max(this.cameraShake, 0.65);
          }
        }
      }
    }
    for (const eb of this.weapons.enemyBolts) {
      if (!eb.active) continue;
      eb.age += dt;
      if (eb.age >= eb.maxAge || eb.pos.y <= 0.15) {
        eb.active = false;
        continue;
      }
      eb.pos.addScaledVector(eb.vel, dt);
      eb.mesh.position.copy(eb.pos);
      const dp = Math.hypot(eb.pos.x - this.tank.position.x, eb.pos.z - this.tank.position.z);
      if (dp < 2.25 && eb.pos.y < 3) {
        eb.active = false;
        this.damagePlayer(eb.damage);
      }
    }
    this.weapons.cleanupInactive();
  }
  updateRearBombs(dt) {
    for (const b of this.weapons.rearBombs) {
      if (!b.active) continue;
      b.age += dt;
      b.vel.y -= 24 * dt;
      b.pos.addScaledVector(b.vel, dt);
      if (b.pos.y < 0.25) {
        b.pos.y = 0.25;
        b.vel.set(b.vel.x * 0.4, 0, b.vel.z * 0.4);
      }
      b.mesh.position.copy(b.pos);
      const pulse = 1 + Math.sin(b.age * 26) * 0.16;
      b.mesh.scale.set(pulse, pulse, pulse);
      let trigger = b.age >= b.fuse;
      if (!trigger) {
        for (const e of this.enemies.enemies) {
          if (!e.alive || e.isFlying) continue;
          if (Math.hypot(e.pos.x - b.pos.x, e.pos.z - b.pos.z) < e.radius + 2.4) {
            trigger = true;
            break;
          }
        }
      }
      if (trigger) {
        b.active = false;
        this.sfx.playBombExplode();
        this.cameraShake = Math.max(this.cameraShake, 0.72);
        this.destruction.spawnShockwave(b.pos.x, 0.3, b.pos.z, 11.5, 16731482);
        this.destruction.spawnBurst(
          b.pos,
          [16731482, 16765286, 16775388, 16746496],
          32,
          [0.35, 0.85],
          1.4
        );
        this.applySplashDamage(b.pos, 10.5, 85, /* @__PURE__ */ new Set(), true);
      }
    }
  }
  applySplashDamage(center, radius, damage, alreadyHit, isPlayerSource) {
    for (const e of this.enemies.enemies) {
      if (!e.alive || alreadyHit.has(e.id)) continue;
      const ey = e.isFlying ? e.pos.y : e.height * 0.45;
      const d = Math.hypot(e.pos.x - center.x, ey - center.y, e.pos.z - center.z);
      if (d <= radius + e.radius) {
        const res = this.enemies.damageEnemy(e, damage, center, this.destruction);
        if (res.destroyedPart && res.destroyedPart !== "core") {
          this.onBossPartDestroyed(res.destroyedPart);
        }
        if (res.killed) this.onEnemyKilled(e);
      }
    }
    const propRes = this.world.damagePropsAt(center, radius * 0.78, this.destruction);
    if (propRes.destroyedTree && isPlayerSource) {
      this.onPlayerMisfireTree();
    }
  }
  updateSporeOrbs(dt) {
    for (const s of this.weapons.sporeOrbs) {
      if (!s.active) continue;
      s.age += dt;
      s.vel.y -= 16 * dt;
      s.pos.addScaledVector(s.vel, dt);
      if (s.pos.y < 1.1) {
        s.pos.y = 1.1;
        s.vel.y = 0;
        s.vel.x *= 0.9;
        s.vel.z *= 0.9;
      }
      const dx = this.tank.position.x - s.pos.x;
      const dz = this.tank.position.z - s.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 20) {
        const pull = 30 * dt;
        s.pos.x += dx / (dist || 1) * pull;
        s.pos.z += dz / (dist || 1) * pull;
      }
      if (dist < 2.6 || s.age > 12) {
        s.active = false;
        if (dist < 2.6) {
          this.addSpore(s.value);
          this.sfx.playSporePickup();
        }
      }
      s.mesh.position.set(s.pos.x, s.pos.y + Math.sin(s.age * 6) * 0.25, s.pos.z);
      s.mesh.rotation.y += dt * 4.5;
    }
  }
  onEnemyKilled(enemy) {
    this.defeatedEnemies++;
    this.score += enemy.scoreValue;
    this.sfx.playEnemyExplode(enemy.kind === "boss_corp");
    if (enemy.kind === "boss_corp") {
      this.cameraShake = 1.15;
    }
    this.addSpore(Math.round(enemy.sporeValue * 0.55));
    this.weapons.spawnSporeOrb(enemy.pos, Math.round(enemy.sporeValue * 0.65));
    if (this.manualLockTarget === enemy) {
      this.manualLockTarget = this.findNearestEnemy(enemy.id);
      this.syncLockOnButton();
    }
  }
  onPlayerMisfireTree() {
    this.sfx.playTreeFall();
    if (this.misfireToastCooldown <= 0) {
      this.misfireToastCooldown = 2.8;
      this.showToast("\u3042\u3063\uFF01\u6728\u306B\u5F53\u305F\u308A\u307E\u3057\u305F\uFF01\u68EE\u6797\u4FDD\u8B77\u7387\u30C0\u30A6\u30F3\uFF01", true);
    }
  }
  damagePlayer(amount) {
    if (this.screen !== "playing") return;
    this.tank.hp = Math.max(0, this.tank.hp - amount);
    this.tank.triggerHitFlash();
    this.cameraShake = Math.max(this.cameraShake, 0.42);
    this.sfx.playPlayerHit();
    if (this.tank.hp <= 0) {
      this.destruction.spawnBurst(
        this.tank.position.clone().add(new THREE7.Vector3(0, 1.4, 0)),
        [12156488, 1918248, 15219515, 16770125],
        34,
        [0.35, 0.8],
        1.25
      );
      this.sfx.playEnemyExplode(false);
      this.finishRun(false);
    }
  }
  updateChaseCamera(dt) {
    const pitchRatio = this.tank.barrelPitch / MAX_BARREL_PITCH;
    const baseDist = this.camera.aspect < 1 ? 14.5 : 12.2;
    const baseHeight = this.camera.aspect < 1 ? 8.2 : 6.6;
    const distBack = baseDist - pitchRatio * 1.6;
    const height = Math.max(2.6, baseHeight - pitchRatio * 3.5);
    const backX = Math.sin(this.tank.turretYaw);
    const backZ = Math.cos(this.tank.turretYaw);
    const desiredPos = new THREE7.Vector3(
      this.tank.position.x + backX * distBack,
      height,
      this.tank.position.z + backZ * distBack
    );
    const barrelFwd = this.tank.getBarrelForward(new THREE7.Vector3());
    const lookDist = 18 + pitchRatio * 14;
    const desiredLook = new THREE7.Vector3(
      this.tank.position.x + barrelFwd.x * lookDist,
      2.15 + barrelFwd.y * lookDist,
      this.tank.position.z + barrelFwd.z * lookDist
    );
    const smooth = 1 - Math.exp(-8 * dt);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, smooth);
    const sx = (Math.random() - 0.5) * this.cameraShake * 0.7;
    const sy = (Math.random() - 0.5) * this.cameraShake * 0.5;
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
    this.world.updateCameraOcclusion(this.camera.position, this.tank.position);
  }
  /**
   * Projects the exact 3D barrel aim line onto the screen so the reticle is synchronized
   * with barrel muzzle, elevation pitch, and 3D projectile trajectory!
   */
  updateReticlePosition() {
    const muzzle = this.tank.getMuzzleWorldPosition(new THREE7.Vector3());
    const fwd = this.tank.getBarrelForward(new THREE7.Vector3());
    const aimWorld = muzzle.addScaledVector(fwd, 52);
    const proj = aimWorld.project(this.camera);
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (proj.z <= 1) {
      const px = THREE7.MathUtils.clamp((proj.x * 0.5 + 0.5) * w, w * 0.18, w * 0.82);
      const py = THREE7.MathUtils.clamp((-proj.y * 0.5 + 0.5) * h, h * 0.14, h * 0.76);
      this.elReticle.style.left = `${px.toFixed(1)}px`;
      this.elReticle.style.top = `${py.toFixed(1)}px`;
    } else {
      this.elReticle.style.left = "50%";
      this.elReticle.style.top = "46%";
    }
  }
  updateHud() {
    const hpPct = Math.max(0, Math.round(this.tank.hp / this.tank.maxHp * 100));
    this.elHpText.textContent = `${Math.ceil(this.tank.hp)} / ${this.tank.maxHp}`;
    this.elHpFill.style.width = `${hpPct}%`;
    this.elHpFill.classList.toggle("low", hpPct <= 30);
    const forestRate = this.world.getForestRate();
    this.elForestText.textContent = `${forestRate}%`;
    this.elForestFill.style.width = `${forestRate}%`;
    this.elForestFill.classList.toggle("warn", forestRate > 0 && forestRate <= 45);
    this.elForestFill.classList.toggle("zero", forestRate === 0);
    this.elWaveLabel.textContent = `WAVE ${this.wave} / ${TOTAL_WAVES}`;
    this.elEnemyCount.textContent = `\u6B8B\u6575 ${this.enemies.getAliveCount()}`;
    this.elScoreVal.textContent = this.score.toLocaleString();
    const wInfo = WEAPON_LABELS[this.weaponTier];
    this.elWeaponLabel.textContent = wInfo.name;
    this.elWeaponTag.textContent = wInfo.tag;
    this.elWeaponTag.classList.toggle("max", this.weaponTier === "giant_matsutake");
    this.elSporeFill.style.width = `${Math.round(this.spore)}%`;
    this.elBombStatus.textContent = this.bombCooldown > 0 ? `\u30DC\u30E0: ${this.bombCooldown.toFixed(1)}\u79D2` : "\u30DC\u30E0: \u6E96\u5099OK";
    const pitchDeg = Math.round(THREE7.MathUtils.radToDeg(this.tank.barrelPitch));
    this.elElevationLabel.textContent = `${pitchDeg}\xB0`;
    this.elReticleAngle.textContent = `${pitchDeg}\xB0`;
    const boss = this.enemies.getBoss();
    if (boss && boss.bossParts) {
      this.elBossBarWrap.classList.remove("hidden");
      const core = boss.bossParts.core;
      this.elBossHpFill.style.width = `${Math.max(0, core.hp / core.maxHp * 100)}%`;
      const setChip = (el, label, part) => {
        const pct = Math.max(0, Math.round(part.hp / part.maxHp * 100));
        el.textContent = part.destroyed ? `${label} \u7834\u58CA` : `${label} ${pct}%`;
        el.classList.toggle("destroyed", part.destroyed);
      };
      setChip(this.elBossPartLeft, "\u5DE6\u8155", boss.bossParts.left_arm);
      setChip(this.elBossPartRight, "\u53F3\u8155", boss.bossParts.right_arm);
      setChip(this.elBossPartLegs, "\u811A\u90E8", boss.bossParts.legs);
      setChip(this.elBossPartCore, "\u30B3\u30A2", boss.bossParts.core);
    } else {
      this.elBossBarWrap.classList.add("hidden");
    }
  }
  updateLockOnMarker() {
    const target = this.manualLockTarget;
    if (!target || !target.alive || this.screen !== "playing") {
      this.elLockOnMarker.classList.add("hidden");
      return;
    }
    const worldCenter = this.getEnemyAimPoint(target, new THREE7.Vector3());
    const proj = worldCenter.clone().project(this.camera);
    if (proj.z > 1 || Math.abs(proj.x) > 1.05 || Math.abs(proj.y) > 1.05) {
      this.elLockOnMarker.classList.add("hidden");
      return;
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    const px = (proj.x * 0.5 + 0.5) * w;
    const py = (-proj.y * 0.5 + 0.5) * h;
    const dist = Math.max(4, this.camera.position.distanceTo(worldCenter));
    const fovRad = THREE7.MathUtils.degToRad(this.camera.fov);
    const worldSize = Math.max(target.radius * 2.1, target.height * 0.9);
    const rawSize = worldSize / (2 * dist * Math.tan(fovRad * 0.5)) * h;
    const size = Math.round(THREE7.MathUtils.clamp(rawSize, 56, 168));
    this.elLockOnMarker.style.left = `${px.toFixed(1)}px`;
    this.elLockOnMarker.style.top = `${py.toFixed(1)}px`;
    this.elLockOnMarker.style.width = `${size}px`;
    this.elLockOnMarker.style.height = `${size}px`;
    this.elLockOnMarker.classList.remove("hidden");
  }
  updateOffscreenIndicators() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const pad = 34;
    const proj = new THREE7.Vector3();
    let used = 0;
    for (const e of this.enemies.enemies) {
      if (!e.alive) continue;
      proj.set(e.pos.x, e.pos.y + 1.5, e.pos.z).project(this.camera);
      const isBehind = proj.z > 1;
      const inView = !isBehind && Math.abs(proj.x) <= 0.94 && Math.abs(proj.y) <= 0.92;
      if (inView) continue;
      let sx = proj.x;
      let sy = proj.y;
      if (isBehind) {
        sx = -sx;
        sy = -sy;
      }
      const ang = Math.atan2(-sy, sx);
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const halfW = w * 0.5 - pad;
      const halfH = h * 0.5 - pad;
      const scale = Math.min(
        Math.abs(cos) > 1e-3 ? halfW / Math.abs(cos) : Infinity,
        Math.abs(sin) > 1e-3 ? halfH / Math.abs(sin) : Infinity
      );
      const px = w * 0.5 + cos * scale;
      const py = h * 0.5 + sin * scale;
      let el = this.indicatorPool[used];
      if (!el) {
        el = document.createElement("div");
        el.className = "enemy-arrow";
        const tri = document.createElement("div");
        tri.className = "enemy-arrow-tri";
        el.appendChild(tri);
        this.elIndicators.appendChild(el);
        this.indicatorPool.push(el);
      }
      el.style.display = "flex";
      el.style.left = `${px.toFixed(0)}px`;
      el.style.top = `${py.toFixed(0)}px`;
      el.style.transform = `rotate(${(ang + Math.PI / 2).toFixed(2)}rad)`;
      el.classList.toggle("flying", e.isFlying);
      el.classList.toggle("boss", e.kind === "boss_corp");
      el.classList.toggle("lockon-target", this.manualLockTarget === e);
      used++;
    }
    for (let i = used; i < this.indicatorPool.length; i++) {
      this.indicatorPool[i].style.display = "none";
    }
  }
  finishRun(isVictory) {
    this.screen = "gameover";
    this.victory = isVictory;
    this.clearManualLock();
    this.input.setTouchVisible(false);
    this.elCutin.classList.remove("active");
    const forestRate = this.world.getForestRate();
    const defeatRate = this.totalEnemiesInRun > 0 ? Math.min(100, Math.round(this.defeatedEnemies / this.totalEnemiesInRun * 100)) : 0;
    const forestBonus = isVictory ? Math.round(forestRate * 45) : Math.round(forestRate * 10);
    const totalScore = this.score + forestBonus;
    this.score = totalScore;
    this.lostForestAchievement = isVictory && forestRate === 0;
    const isNewBest = totalScore > this.saveData.bestScore;
    if (isNewBest) {
      this.saveData.bestScore = totalScore;
    }
    if (this.lostForestAchievement) {
      this.saveData.unlockedLostForest = true;
    }
    void saveState("moe_panzer_save", this.saveData);
    this.elTitleBest.textContent = `\u30D9\u30B9\u30C8\u30B9\u30B3\u30A2: ${this.saveData.bestScore.toLocaleString()}`;
    const stats = {
      victory: isVictory,
      score: totalScore,
      forestBonus,
      bestScore: this.saveData.bestScore,
      defeatedEnemies: this.defeatedEnemies,
      totalEnemies: this.totalEnemiesInRun,
      defeatRate,
      forestRate,
      mushroomsConsumed: this.mushroomsConsumed,
      lostForestAchievement: this.lostForestAchievement
    };
    this.elResTitle.textContent = stats.victory ? "\u68EE\u306E\u9632\u885B\u6210\u529F\uFF01" : "\u4F5C\u6226\u5931\u6557\u2026";
    this.elResTitle.classList.toggle("defeat", !stats.victory);
    this.elResMoeQuote.textContent = RESULT_MOE_QUOTE;
    this.elResDefeat.textContent = `${stats.defeatRate}%`;
    this.elResForest.textContent = `${stats.forestRate}%`;
    this.elResMushrooms.textContent = `${stats.mushroomsConsumed}\u672C`;
    this.elResBonus.textContent = `+${stats.forestBonus.toLocaleString()}`;
    this.elResScore.textContent = stats.score.toLocaleString();
    this.elResBest.textContent = isNewBest ? `NEW BEST! ${stats.bestScore.toLocaleString()}` : `\u30D9\u30B9\u30C8: ${stats.bestScore.toLocaleString()}`;
    this.elAchievementBox.classList.toggle("hidden", !stats.lostForestAchievement);
    this.elResult.classList.remove("hidden");
  }
  getStateSnapshot() {
    const lockActive = this.manualLockTarget !== null && this.manualLockTarget.alive;
    const boss = this.enemies.getBoss();
    return {
      screen: this.screen,
      score: this.score,
      lives: this.tank.hp > 0 ? 1 : 0,
      hp: Math.ceil(this.tank.hp),
      maxHp: this.tank.maxHp,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      forestRate: this.world.getForestRate(),
      spore: Math.round(this.spore),
      weaponTier: this.weaponTier,
      enemiesRemaining: this.enemies.getAliveCount(),
      defeatedEnemies: this.defeatedEnemies,
      totalEnemiesInRun: this.totalEnemiesInRun,
      mushroomsConsumed: this.mushroomsConsumed,
      barrelPitchDeg: Math.round(THREE7.MathUtils.radToDeg(this.tank.barrelPitch)),
      player: {
        x: Math.round(this.tank.position.x * 100) / 100,
        y: Math.round(this.tank.position.y * 100) / 100,
        z: Math.round(this.tank.position.z * 100) / 100,
        hullYaw: Math.round(this.tank.hullYaw * 100) / 100,
        turretYaw: Math.round(this.tank.turretYaw * 100) / 100,
        barrelPitch: Math.round(this.tank.barrelPitch * 1e3) / 1e3
      },
      victory: this.victory,
      lostForestAchievement: this.lostForestAchievement,
      lockOnActive: lockActive,
      lockOnTargetId: lockActive && this.manualLockTarget ? this.manualLockTarget.id : null,
      lockOnTargetKind: lockActive && this.manualLockTarget ? this.manualLockTarget.kind : null,
      bossParts: boss ? this.enemies.getBossPartsSnapshot(boss) : null
    };
  }
  registerWindowHandle() {
    const self = this;
    window.game = {
      get state() {
        return self.getStateSnapshot();
      },
      sim(seconds) {
        const steps = Math.max(1, Math.round(seconds * 60));
        const dt = 1 / 60;
        for (let i = 0; i < steps; i++) {
          self.step(dt);
        }
      },
      pause() {
        self.paused = true;
      },
      resume() {
        self.paused = false;
      },
      startGame() {
        self.startRun();
      },
      debugDestroyAllTrees() {
        for (const p of self.world.props) {
          if (p.alive && p.kind === "tree") {
            self.world.damagePropsAt(new THREE7.Vector3(p.x, 1.5, p.z), 5, self.destruction);
          }
        }
        self.updateHud();
      },
      debugTriggerMax() {
        self.addSpore(100);
        self.updateHud();
      },
      debugJumpToWave(wave) {
        const targetWave = THREE7.MathUtils.clamp(Math.round(wave), 1, TOTAL_WAVES);
        self.enemies.clear();
        self.weapons.clear();
        self.clearManualLock();
        self.screen = "playing";
        self.elTitle.classList.add("hidden");
        self.elCountdown.classList.add("hidden");
        self.elResult.classList.add("hidden");
        self.elHud.classList.remove("hidden");
        self.elReticle.classList.remove("hidden");
        self.spawnWave(targetWave, true);
        self.updateHud();
      },
      debugDamageBossPart(part, dmg) {
        const boss = self.enemies.getBoss();
        if (!boss) return;
        const pt = self.enemies.getBossPartWorldCenter(boss, part, new THREE7.Vector3());
        const res = self.enemies.damageEnemy(boss, dmg, pt, self.destruction, part);
        if (res.destroyedPart && res.destroyedPart !== "core") {
          self.onBossPartDestroyed(res.destroyedPart);
        }
        if (res.killed) {
          self.onEnemyKilled(boss);
        }
        self.updateHud();
      },
      debugSetElevation(deg) {
        self.tank.barrelPitch = THREE7.MathUtils.clamp(THREE7.MathUtils.degToRad(deg), 0, MAX_BARREL_PITCH);
        self.tank.syncVisuals(0, 0, 0);
        self.updateHud();
      },
      debugToggleLockOn() {
        self.toggleManualLock();
      },
      debugForceDefeat() {
        self.screen = "playing";
        self.damagePlayer(self.tank.maxHp + 100);
      },
      debugForceVictory() {
        self.defeatedEnemies = self.totalEnemiesInRun;
        self.finishRun(true);
      }
    };
  }
};

// src/main.ts
var canvas = document.getElementById("game-canvas");
if (canvas) {
  const game = new ForestPanzerGame(canvas);
  void game.init();
}
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vc3JjL2dhbWUudHMiLCAiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvZW5lbWllcy50cyIsICIuLi9zcmMvd29ybGQudHMiLCAiLi4vc3JjL2lucHV0LnRzIiwgIi4uL3NyYy9wbGF5ZXJUYW5rLnRzIiwgIi4uL3NyYy9zaGFkZXJXYXJtdXAudHMiLCAiLi4vc3JjL3RleHR1cmVzLnRzIiwgIi4uL3NyYy92b3hlbERlc3RydWN0aW9uLnRzIiwgIi4uL3NyYy93ZWFwb25zLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgU2Z4RW5naW5lIH0gZnJvbSAnLi9hdWRpbyc7XG5pbXBvcnQgeyBFbmVteU1hbmFnZXIsIHR5cGUgRW5lbXlFbnRpdHkgfSBmcm9tICcuL2VuZW1pZXMnO1xuaW1wb3J0IHsgSW5wdXRNYW5hZ2VyIH0gZnJvbSAnLi9pbnB1dCc7XG5pbXBvcnQgeyBNQVhfQkFSUkVMX1BJVENILCBQbGF5ZXJUYW5rIH0gZnJvbSAnLi9wbGF5ZXJUYW5rJztcbmltcG9ydCB7IHdhcm11cFNoYWRlcnMgfSBmcm9tICcuL3NoYWRlcldhcm11cCc7XG5pbXBvcnQgeyBjcmVhdGVHYW1lVGV4dHVyZXMsIHR5cGUgR2FtZVRleHR1cmVzIH0gZnJvbSAnLi90ZXh0dXJlcyc7XG5pbXBvcnQgdHlwZSB7XG4gIEJvc3NQYXJ0TmFtZSxcbiAgRW5lbXlLaW5kLFxuICBHYW1lU2NyZWVuLFxuICBHYW1lU3RhdGVTbmFwc2hvdCxcbiAgUnVuU3RhdHMsXG4gIFNhdmVEYXRhLFxuICBXZWFwb25UaWVyLFxufSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB7IFZveGVsRGVzdHJ1Y3Rpb25TeXN0ZW0gfSBmcm9tICcuL3ZveGVsRGVzdHJ1Y3Rpb24nO1xuaW1wb3J0IHsgV2VhcG9uU3lzdGVtIH0gZnJvbSAnLi93ZWFwb25zJztcbmltcG9ydCB7IEFSRU5BX1JBRElVUywgRm9yZXN0V29ybGQgfSBmcm9tICcuL3dvcmxkJztcblxuY29uc3QgREVGQVVMVF9TQVZFOiBTYXZlRGF0YSA9IHtcbiAgc2NoZW1hVmVyc2lvbjogMSxcbiAgYmVzdFNjb3JlOiAwLFxuICB1bmxvY2tlZExvc3RGb3Jlc3Q6IGZhbHNlLFxufTtcblxuY29uc3QgVE9UQUxfV0FWRVMgPSA1O1xuXG5pbnRlcmZhY2UgV2F2ZVNwYXduR3JvdXAge1xuICBraW5kOiBFbmVteUtpbmQ7XG4gIGNvdW50OiBudW1iZXI7XG4gIG1pblI6IG51bWJlcjtcbiAgbWF4UjogbnVtYmVyO1xufVxuXG5jb25zdCBXQVZFX0NPTkZJR1M6IFJlY29yZDxudW1iZXIsIHsgZ3JvdXBzOiBXYXZlU3Bhd25Hcm91cFtdOyB0b2FzdDogc3RyaW5nOyB3YXJuOiBib29sZWFuIH0+ID0ge1xuICAxOiB7XG4gICAgZ3JvdXBzOiBbXG4gICAgICB7IGtpbmQ6ICdsb2dnaW5nX3RhbmsnLCBjb3VudDogMywgbWluUjogNTIsIG1heFI6IDc4IH0sXG4gICAgICB7IGtpbmQ6ICdhcm1vcmVkX2NhcicsIGNvdW50OiA0LCBtaW5SOiA0NCwgbWF4UjogNjggfSxcbiAgICBdLFxuICAgIHRvYXN0OiAnV0FWRSAxIFx1OTU4Qlx1NTlDQlx1RkYwMVx1NjIyNlx1OEVDQVx1MzA2OFx1ODhDNVx1NzUzMlx1OEVDQVx1MzA5Mlx1NjQ4M1x1OTAwMFx1MzA1Qlx1MzA4OFx1RkYwMScsXG4gICAgd2FybjogZmFsc2UsXG4gIH0sXG4gIDI6IHtcbiAgICBncm91cHM6IFtcbiAgICAgIHsga2luZDogJ2xvZ2dpbmdfdGFuaycsIGNvdW50OiAzLCBtaW5SOiA1NiwgbWF4UjogODQgfSxcbiAgICAgIHsga2luZDogJ2hlbGljb3B0ZXInLCBjb3VudDogNCwgbWluUjogNDYsIG1heFI6IDc0IH0sXG4gICAgXSxcbiAgICB0b2FzdDogJ1dBVkUgMiBcdTg5NzJcdTY3NjVcdUZGMDFcdTYyMjZcdThFQ0FcdTMwNjhcdTY1M0JcdTY0ODNcdTMwRDhcdTMwRUFcdTUxRkFcdTczRkVcdUZGMDEnLFxuICAgIHdhcm46IGZhbHNlLFxuICB9LFxuICAzOiB7XG4gICAgZ3JvdXBzOiBbeyBraW5kOiAndWZvJywgY291bnQ6IDUsIG1pblI6IDUwLCBtYXhSOiA4MiB9XSxcbiAgICB0b2FzdDogJ1dBVkUgMyBcdTg5NzJcdTY3NjVcdUZGMDFcdTUxODZcdTc2RTRcdTU3OEJVRk9cdTMwNkVcdTRFODhcdTU0NEFcdTdEREFcdTMwRUNcdTMwRkNcdTMwQjZcdTMwRkNcdTMwNkJcdTZDRThcdTYxMEZcdUZGMDEnLFxuICAgIHdhcm46IHRydWUsXG4gIH0sXG4gIDQ6IHtcbiAgICBncm91cHM6IFtcbiAgICAgIHsga2luZDogJ2xvZ2dpbmdfdGFuaycsIGNvdW50OiAzLCBtaW5SOiA1OCwgbWF4UjogODggfSxcbiAgICAgIHsga2luZDogJ2FybW9yZWRfY2FyJywgY291bnQ6IDMsIG1pblI6IDQ4LCBtYXhSOiA3OCB9LFxuICAgICAgeyBraW5kOiAnaGVsaWNvcHRlcicsIGNvdW50OiAyLCBtaW5SOiA1MiwgbWF4UjogODAgfSxcbiAgICAgIHsga2luZDogJ3VmbycsIGNvdW50OiAzLCBtaW5SOiA1NCwgbWF4UjogODYgfSxcbiAgICBdLFxuICAgIHRvYXN0OiAnV0FWRSA0IFx1ODk3Mlx1Njc2NVx1RkYwMVx1NTczMFx1NEUwQVx1OTBFOFx1OTY4QVx1RkYwNlVGT1x1NkRGN1x1NjIxMFx1OEVDRFx1RkYwMScsXG4gICAgd2FybjogdHJ1ZSxcbiAgfSxcbiAgNToge1xuICAgIGdyb3VwczogW1xuICAgICAgeyBraW5kOiAnYm9zc19jb3JwJywgY291bnQ6IDEsIG1pblI6IDY4LCBtYXhSOiA2OCB9LFxuICAgICAgeyBraW5kOiAndWZvJywgY291bnQ6IDQsIG1pblI6IDUyLCBtYXhSOiA4MiB9LFxuICAgIF0sXG4gICAgdG9hc3Q6ICdGSU5BTCBXQVZFXHVGRjAxXHU1REU4XHU1OTI3XHU0RThDXHU4REIzXHUzMEVEXHUzMERDXHUzMDBFXHU2OEVFXHU2Nzk3XHU5NThCXHU3NjdBXHU2ODJBXHU1RjBGXHU0RjFBXHU3OTNFXHUzMDBGXHVGRjBCXHU4Qjc3XHU4ODVCVUZPXHU1MUZBXHU3M0ZFXHVGRjAxJyxcbiAgICB3YXJuOiB0cnVlLFxuICB9LFxufTtcblxuY29uc3QgVE9UQUxfUlVOX0VORU1JRVMgPSBPYmplY3QudmFsdWVzKFdBVkVfQ09ORklHUykucmVkdWNlKFxuICAoc3VtLCBjZmcpID0+IHN1bSArIGNmZy5ncm91cHMucmVkdWNlKChnU3VtLCBnKSA9PiBnU3VtICsgZy5jb3VudCwgMCksXG4gIDAsXG4pO1xuXG5jb25zdCBXRUFQT05fTEFCRUxTOiBSZWNvcmQ8V2VhcG9uVGllciwgeyBuYW1lOiBzdHJpbmc7IHRhZzogc3RyaW5nIH0+ID0ge1xuICBzaGltZWppOiB7IG5hbWU6ICdcdTMwNTdcdTMwODFcdTMwNThcdTkwMUZcdTVDMDQnLCB0YWc6ICdMdi4xJyB9LFxuICBlcmluZ2k6IHsgbmFtZTogJ1x1MzBBOFx1MzBFQVx1MzBGM1x1MzBBRVx1OENBQlx1OTAxQScsIHRhZzogJ0x2LjInIH0sXG4gIG1hdHN1dGFrZTogeyBuYW1lOiAnXHU2NzdFXHU4MzM4XHU1OTI3XHU3MjA2XHU3NjdBJywgdGFnOiAnTHYuMycgfSxcbiAgZ2lhbnRfbWF0c3V0YWtlOiB7IG5hbWU6ICdcdTVERThcdTU5MjdcdTY3N0VcdTgzMzhcdTc4MzInLCB0YWc6ICdNQVghJyB9LFxufTtcblxuY29uc3QgUkVTVUxUX01PRV9RVU9URSA9ICdcdTU5MUFcdTVDMTFcdTMwNkVcdTcyQTBcdTcyNzJcdTMwNkZcdTMwMDJcdTMwMDJcdTMwMDJcdTMwODRcdTMwODBcdTMwOTJcdTVGOTdcdTMwN0VcdTMwNUJcdTMwOTNcdUZGMDEnO1xuXG5leHBvcnQgY2xhc3MgRm9yZXN0UGFuemVyR2FtZSB7XG4gIHByaXZhdGUgY2FudmFzOiBIVE1MQ2FudmFzRWxlbWVudDtcbiAgcHJpdmF0ZSByZW5kZXJlcjogVEhSRUUuV2ViR0xSZW5kZXJlcjtcbiAgcHJpdmF0ZSBzY2VuZTogVEhSRUUuU2NlbmU7XG4gIHByaXZhdGUgY2FtZXJhOiBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYTtcbiAgcHJpdmF0ZSB0aW1lciA9IG5ldyBUSFJFRS5UaW1lcigpO1xuXG4gIHByaXZhdGUgc2Z4OiBTZnhFbmdpbmU7XG4gIHByaXZhdGUgaW5wdXQ6IElucHV0TWFuYWdlcjtcbiAgcHJpdmF0ZSB0ZXh0dXJlcyE6IEdhbWVUZXh0dXJlcztcbiAgcHJpdmF0ZSB3b3JsZCE6IEZvcmVzdFdvcmxkO1xuICBwcml2YXRlIGRlc3RydWN0aW9uITogVm94ZWxEZXN0cnVjdGlvblN5c3RlbTtcbiAgcHJpdmF0ZSB0YW5rITogUGxheWVyVGFuaztcbiAgcHJpdmF0ZSBlbmVtaWVzITogRW5lbXlNYW5hZ2VyO1xuICBwcml2YXRlIHdlYXBvbnMhOiBXZWFwb25TeXN0ZW07XG5cbiAgcHJpdmF0ZSBzY3JlZW46IEdhbWVTY3JlZW4gPSAndGl0bGUnO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIHJlYWR5ID0gZmFsc2U7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuXG4gIC8vIFJ1biBzdGF0ZVxuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSB3YXZlID0gMTtcbiAgcHJpdmF0ZSB0b3RhbEVuZW1pZXNJblJ1biA9IFRPVEFMX1JVTl9FTkVNSUVTO1xuICBwcml2YXRlIGRlZmVhdGVkRW5lbWllcyA9IDA7XG4gIHByaXZhdGUgbXVzaHJvb21zQ29uc3VtZWQgPSAwO1xuICBwcml2YXRlIHNwb3JlID0gMDtcbiAgcHJpdmF0ZSB3ZWFwb25UaWVyOiBXZWFwb25UaWVyID0gJ3NoaW1lamknO1xuICBwcml2YXRlIG1heE1vZGVUaW1lciA9IDA7XG4gIHByaXZhdGUgdmljdG9yeSA9IGZhbHNlO1xuICBwcml2YXRlIGxvc3RGb3Jlc3RBY2hpZXZlbWVudCA9IGZhbHNlO1xuICBwcml2YXRlIHNhdmVEYXRhOiBTYXZlRGF0YSA9IHsgLi4uREVGQVVMVF9TQVZFIH07XG5cbiAgLy8gVGltZXJzICYgZmVlZGJhY2tcbiAgcHJpdmF0ZSBjb3VudGRvd25UaW1lciA9IDA7XG4gIHByaXZhdGUgbGFzdENvdW50ZG93blN0ZXAgPSAtMTtcbiAgcHJpdmF0ZSBmaXJlQ29vbGRvd24gPSAwO1xuICBwcml2YXRlIGVub2tpQ29vbGRvd24gPSAwO1xuICBwcml2YXRlIGJvbWJDb29sZG93biA9IDA7XG4gIHByaXZhdGUgY2FtZXJhU2hha2UgPSAwO1xuICBwcml2YXRlIHRvYXN0VGltZXIgPSAwO1xuICBwcml2YXRlIGN1dGluVGltZXIgPSAwO1xuICBwcml2YXRlIG1pc2ZpcmVUb2FzdENvb2xkb3duID0gMDtcblxuICAvLyBUaXRsZSBjb21lZHkgbG9vcFxuICBwcml2YXRlIHRpdGxlVGltZXIgPSAwO1xuICBwcml2YXRlIHRpdGxlUGhhc2UgPSAwO1xuXG4gIC8vIENhbWVyYSBzbW9vdGggc3RhdGVcbiAgcHJpdmF0ZSBjYW1Qb3MgPSBuZXcgVEhSRUUuVmVjdG9yMyg3LjUsIDQuNCwgLTcuMik7XG4gIHByaXZhdGUgY2FtTG9vayA9IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEuOCwgMC41KTtcblxuICAvLyBBaW0gYXNzaXN0ICYgTWFudWFsIExvY2stT24gKGdyb3VuZCArIGFpciEpXG4gIHByaXZhdGUgbG9ja2VkVGFyZ2V0OiBFbmVteUVudGl0eSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIG1hbnVhbExvY2tUYXJnZXQ6IEVuZW15RW50aXR5IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaW5kaWNhdG9yUG9vbDogSFRNTERpdkVsZW1lbnRbXSA9IFtdO1xuXG4gIC8vIERPTSByZWZzXG4gIHByaXZhdGUgZWxUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zY3JlZW4nKSE7XG4gIHByaXZhdGUgZWxUaXRsZVNwZWVjaCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1zcGVlY2gnKSE7XG4gIHByaXZhdGUgZWxUaXRsZUJvb20gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtYm9vbS1zZngnKSE7XG4gIHByaXZhdGUgZWxUaXRsZU1vZUltZyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1tb2UtaW1nJykhO1xuICBwcml2YXRlIGVsVGl0bGVCZXN0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3RpdGxlLWJlc3Qtc2NvcmUnKSE7XG4gIHByaXZhdGUgZWxCdG5TdGFydCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSE7XG4gIHByaXZhdGUgZWxDb3VudGRvd24gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291bnRkb3duLW92ZXJsYXknKSE7XG4gIHByaXZhdGUgZWxDb3VudGRvd25UZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2NvdW50ZG93bi10ZXh0JykhO1xuICBwcml2YXRlIGVsSHVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZCcpITtcbiAgcHJpdmF0ZSBlbEhwVGV4dCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdocC10ZXh0JykhO1xuICBwcml2YXRlIGVsSHBGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2hwLWZpbGwnKSE7XG4gIHByaXZhdGUgZWxGb3Jlc3RUZXh0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2ZvcmVzdC10ZXh0JykhO1xuICBwcml2YXRlIGVsRm9yZXN0RmlsbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdmb3Jlc3QtZmlsbCcpITtcbiAgcHJpdmF0ZSBlbFdhdmVMYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3YXZlLWxhYmVsJykhO1xuICBwcml2YXRlIGVsRW5lbXlDb3VudCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmVteS1jb3VudC1sYWJlbCcpITtcbiAgcHJpdmF0ZSBlbFNjb3JlVmFsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Njb3JlLXZhbCcpITtcbiAgcHJpdmF0ZSBlbEJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSE7XG4gIHByaXZhdGUgZWxXZWFwb25MYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd3ZWFwb24tbGFiZWwnKSE7XG4gIHByaXZhdGUgZWxXZWFwb25UYWcgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnd2VhcG9uLXRpZXItdGFnJykhO1xuICBwcml2YXRlIGVsU3BvcmVGaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Nwb3JlLWZpbGwnKSE7XG4gIHByaXZhdGUgZWxCb21iU3RhdHVzID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2JvbWItc3RhdHVzJykhO1xuICBwcml2YXRlIGVsRWxldmF0aW9uTGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZWxldmF0aW9uLWxhYmVsJykhO1xuICBwcml2YXRlIGVsQm9zc0JhcldyYXAgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1iYXItd3JhcCcpITtcbiAgcHJpdmF0ZSBlbEJvc3NIcEZpbGwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1ocC1maWxsJykhO1xuICBwcml2YXRlIGVsQm9zc1BhcnRMZWZ0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2Jvc3MtcGFydC1sZWZ0JykhO1xuICBwcml2YXRlIGVsQm9zc1BhcnRSaWdodCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdib3NzLXBhcnQtcmlnaHQnKSE7XG4gIHByaXZhdGUgZWxCb3NzUGFydExlZ3MgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1wYXJ0LWxlZ3MnKSE7XG4gIHByaXZhdGUgZWxCb3NzUGFydENvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYm9zcy1wYXJ0LWNvcmUnKSE7XG4gIHByaXZhdGUgZWxUb2FzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0b2FzdC1iYW5uZXInKSE7XG4gIHByaXZhdGUgZWxSZXRpY2xlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3JldGljbGUnKSE7XG4gIHByaXZhdGUgZWxSZXRpY2xlQW5nbGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmV0aWNsZS1hbmdsZScpITtcbiAgcHJpdmF0ZSBlbExvY2tPbk1hcmtlciA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdsb2Nrb24tbWFya2VyJykhO1xuICBwcml2YXRlIGVsTG9ja09uQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1sb2Nrb24nKSE7XG4gIHByaXZhdGUgZWxMb2NrT25MYWJlbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tbG9ja29uLWxhYmVsJykhO1xuICBwcml2YXRlIGVsSW5kaWNhdG9ycyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmVteS1pbmRpY2F0b3JzJykhO1xuICBwcml2YXRlIGVsQ3V0aW4gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY3V0aW4tb3ZlcmxheScpITtcbiAgcHJpdmF0ZSBlbFJlc3VsdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bHQtc2NyZWVuJykhO1xuICBwcml2YXRlIGVsUmVzVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LXRpdGxlJykhO1xuICBwcml2YXRlIGVsUmVzTW9lUXVvdGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LW1vZS1xdW90ZScpITtcbiAgcHJpdmF0ZSBlbFJlc0RlZmVhdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtZGVmZWF0LXJhdGUnKSE7XG4gIHByaXZhdGUgZWxSZXNGb3Jlc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLWZvcmVzdC1yYXRlJykhO1xuICBwcml2YXRlIGVsUmVzTXVzaHJvb21zID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlcy1tdXNocm9vbXMnKSE7XG4gIHByaXZhdGUgZWxSZXNCb251cyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtZm9yZXN0LWJvbnVzJykhO1xuICBwcml2YXRlIGVsUmVzU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzLXNjb3JlJykhO1xuICBwcml2YXRlIGVsUmVzQmVzdCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXMtYmVzdCcpITtcbiAgcHJpdmF0ZSBlbEFjaGlldmVtZW50Qm94ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2FjaGlldmVtZW50LWJveCcpITtcbiAgcHJpdmF0ZSBlbEJ0blJldHJ5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXRyeScpITtcbiAgcHJpdmF0ZSBlbEJ0blRvVGl0bGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXRvLXRpdGxlJykhO1xuXG4gIGNvbnN0cnVjdG9yKGNhbnZhczogSFRNTENhbnZhc0VsZW1lbnQpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGNhbnZhcztcbiAgICB0aGlzLnNmeCA9IG5ldyBTZnhFbmdpbmUoKTtcbiAgICB0aGlzLmlucHV0ID0gbmV3IElucHV0TWFuYWdlcigoKSA9PiB0aGlzLnNmeC51bmxvY2soKSk7XG5cbiAgICB0aGlzLnJlbmRlcmVyID0gbmV3IFRIUkVFLldlYkdMUmVuZGVyZXIoe1xuICAgICAgY2FudmFzLFxuICAgICAgYW50aWFsaWFzOiB0cnVlLFxuICAgICAgcG93ZXJQcmVmZXJlbmNlOiAnaGlnaC1wZXJmb3JtYW5jZScsXG4gICAgfSk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRQaXhlbFJhdGlvKE1hdGgubWluKHdpbmRvdy5kZXZpY2VQaXhlbFJhdGlvIHx8IDEsIDIpKTtcbiAgICB0aGlzLnJlbmRlcmVyLm91dHB1dENvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICB0aGlzLnJlbmRlcmVyLnRvbmVNYXBwaW5nID0gVEhSRUUuQUNFU0ZpbG1pY1RvbmVNYXBwaW5nO1xuICAgIHRoaXMucmVuZGVyZXIudG9uZU1hcHBpbmdFeHBvc3VyZSA9IDEuMDU7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAuZW5hYmxlZCA9IHRydWU7XG4gICAgdGhpcy5yZW5kZXJlci5zaGFkb3dNYXAudHlwZSA9IFRIUkVFLlBDRlNoYWRvd01hcDtcblxuICAgIHRoaXMuc2NlbmUgPSBuZXcgVEhSRUUuU2NlbmUoKTtcbiAgICB0aGlzLmNhbWVyYSA9IG5ldyBUSFJFRS5QZXJzcGVjdGl2ZUNhbWVyYSg1Niwgd2luZG93LmlubmVyV2lkdGggLyB3aW5kb3cuaW5uZXJIZWlnaHQsIDAuNCwgNDgwKTtcblxuICAgIHRoaXMuaGFuZGxlUmVzaXplKCk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3Jlc2l6ZScsIHRoaXMuaGFuZGxlUmVzaXplKTtcbiAgICBjYW52YXMuYWRkRXZlbnRMaXN0ZW5lcignd2ViZ2xjb250ZXh0bG9zdCcsIChlKSA9PiB7XG4gICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB0aGlzLnBhdXNlZCA9IHRydWU7XG4gICAgfSk7XG4gICAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcigndmlzaWJpbGl0eWNoYW5nZScsICgpID0+IHtcbiAgICAgIGlmIChkb2N1bWVudC5oaWRkZW4pIHtcbiAgICAgICAgdGhpcy5zZnguc3VzcGVuZCgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5zZngucmVzdW1lKCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmJpbmRVaUV2ZW50cygpO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy50ZXh0dXJlcyA9IGF3YWl0IGNyZWF0ZUdhbWVUZXh0dXJlcygpO1xuICAgIHRoaXMuZGVzdHJ1Y3Rpb24gPSBuZXcgVm94ZWxEZXN0cnVjdGlvblN5c3RlbSh0aGlzLnNjZW5lLCB0aGlzLnRleHR1cmVzKTtcbiAgICB0aGlzLndvcmxkID0gbmV3IEZvcmVzdFdvcmxkKHRoaXMuc2NlbmUsIHRoaXMudGV4dHVyZXMpO1xuICAgIHRoaXMudGFuayA9IG5ldyBQbGF5ZXJUYW5rKHRoaXMuc2NlbmUsIHRoaXMudGV4dHVyZXMpO1xuICAgIHRoaXMuZW5lbWllcyA9IG5ldyBFbmVteU1hbmFnZXIodGhpcy5zY2VuZSwgdGhpcy50ZXh0dXJlcyk7XG4gICAgdGhpcy53ZWFwb25zID0gbmV3IFdlYXBvblN5c3RlbSh0aGlzLnNjZW5lKTtcblxuICAgIC8vIExvYWQgcGVyc2lzdGVudCBiZXN0IHNjb3JlXG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGxvYWRlZCA9IGF3YWl0IGxvYWRTdGF0ZTxTYXZlRGF0YT4oJ21vZV9wYW56ZXJfc2F2ZScsIERFRkFVTFRfU0FWRSk7XG4gICAgICB0aGlzLnNhdmVEYXRhID0ge1xuICAgICAgICAuLi5ERUZBVUxUX1NBVkUsXG4gICAgICAgIC4uLmxvYWRlZCxcbiAgICAgICAgYmVzdFNjb3JlOiBOdW1iZXIuaXNGaW5pdGUobG9hZGVkPy5iZXN0U2NvcmUpID8gbG9hZGVkLmJlc3RTY29yZSA6IDAsXG4gICAgICB9O1xuICAgIH0gY2F0Y2gge1xuICAgICAgdGhpcy5zYXZlRGF0YSA9IHsgLi4uREVGQVVMVF9TQVZFIH07XG4gICAgfVxuICAgIHRoaXMuZWxUaXRsZUJlc3QudGV4dENvbnRlbnQgPSBgXHUzMEQ5XHUzMEI5XHUzMEM4XHUzMEI5XHUzMEIzXHUzMEEyOiAke3RoaXMuc2F2ZURhdGEuYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9YDtcbiAgICB0aGlzLnVwZGF0ZU11dGVMYWJlbCgpO1xuXG4gICAgdGhpcy5zZXR1cFRpdGxlU2NlbmUoKTtcblxuICAgIGF3YWl0IHdhcm11cFNoYWRlcnModGhpcy5yZW5kZXJlciwgdGhpcy5zY2VuZSwgdGhpcy5jYW1lcmEpO1xuICAgIHRoaXMucmVhZHkgPSB0cnVlO1xuICAgIHRoaXMuZWxCdG5TdGFydC5zZXRBdHRyaWJ1dGUoJ2RhdGEtZ2F0ZScsICdyZWFkeScpO1xuXG4gICAgdGhpcy5yZWdpc3RlcldpbmRvd0hhbmRsZSgpO1xuICAgIHRoaXMuc3RhcnRMb29wKCk7XG4gIH1cblxuICBwcml2YXRlIGJpbmRVaUV2ZW50cygpOiB2b2lkIHtcbiAgICB0aGlzLmVsQnRuU3RhcnQuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICBpZiAoIXRoaXMucmVhZHkpIHJldHVybjtcbiAgICAgIHRoaXMuc2Z4LnVubG9jaygpO1xuICAgICAgdGhpcy5zZngucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRSdW4oKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5SZXRyeS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2Z4LnVubG9jaygpO1xuICAgICAgdGhpcy5zZngucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRSdW4oKTtcbiAgICB9KTtcblxuICAgIHRoaXMuZWxCdG5Ub1RpdGxlLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICB0aGlzLnNmeC5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5yZXR1cm5Ub1RpdGxlKCk7XG4gICAgfSk7XG5cbiAgICB0aGlzLmVsQnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2Z4LnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUxhYmVsKCk7XG4gICAgfSk7XG5cbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAoZS5jb2RlID09PSAnRW50ZXInICYmIHRoaXMuc2NyZWVuID09PSAndGl0bGUnICYmIHRoaXMucmVhZHkpIHtcbiAgICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICAgIHRoaXMuc2Z4LnBsYXlVaUNsaWNrKCk7XG4gICAgICAgIHRoaXMuc3RhcnRSdW4oKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlTXV0ZUxhYmVsKCk6IHZvaWQge1xuICAgIHRoaXMuZWxCdG5NdXRlLnRleHRDb250ZW50ID0gdGhpcy5zZnguaXNNdXRlZCgpID8gJ1x1NTJCOVx1Njc5Q1x1OTdGMyBPRkYnIDogJ1x1NTJCOVx1Njc5Q1x1OTdGMyBPTic7XG4gIH1cblxuICBwcml2YXRlIGhhbmRsZVJlc2l6ZSA9ICgpOiB2b2lkID0+IHtcbiAgICBjb25zdCB3ID0gTWF0aC5tYXgoMSwgd2luZG93LmlubmVyV2lkdGgpO1xuICAgIGNvbnN0IGggPSBNYXRoLm1heCgxLCB3aW5kb3cuaW5uZXJIZWlnaHQpO1xuICAgIHRoaXMuY2FtZXJhLmFzcGVjdCA9IHcgLyBoO1xuICAgIHRoaXMuY2FtZXJhLmZvdiA9IHcgPCBoID8gNjYgOiA1NjtcbiAgICB0aGlzLmNhbWVyYS51cGRhdGVQcm9qZWN0aW9uTWF0cml4KCk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRTaXplKHcsIGgsIGZhbHNlKTtcbiAgfTtcblxuICBwcml2YXRlIHNldHVwVGl0bGVTY2VuZSgpOiB2b2lkIHtcbiAgICB0aGlzLnNjcmVlbiA9ICd0aXRsZSc7XG4gICAgdGhpcy50YW5rLnJlc2V0KCk7XG4gICAgdGhpcy50YW5rLmh1bGxZYXcgPSAwLjg1O1xuICAgIHRoaXMudGFuay50dXJyZXRZYXcgPSAwLjQyO1xuICAgIHRoaXMudGFuay5iYXJyZWxQaXRjaCA9IDA7XG4gICAgdGhpcy50YW5rLnN5bmNWaXN1YWxzKDAsIDAsIDApO1xuXG4gICAgdGhpcy53b3JsZC5yZXN0b3JlVGl0bGVUcmVlcygpO1xuICAgIHRoaXMuZW5lbWllcy5jbGVhcigpO1xuICAgIHRoaXMud2VhcG9ucy5jbGVhcigpO1xuICAgIHRoaXMuZGVzdHJ1Y3Rpb24uY2xlYXJBbGwoKTtcbiAgICB0aGlzLmNsZWFyTWFudWFsTG9jaygpO1xuICAgIHRoaXMuaW5wdXQuY2xlYXJRdWV1ZWRBY3Rpb25zKCk7XG5cbiAgICB0aGlzLnRpdGxlVGltZXIgPSAwO1xuICAgIHRoaXMudGl0bGVQaGFzZSA9IDA7XG4gICAgdGhpcy5lbFRpdGxlU3BlZWNoLnRleHRDb250ZW50ID0gJ1x1MzAwRVx1NjIxMVx1MzAwNVx1MzA2Rlx1NjhFRVx1MzA5Mlx1NUI4OFx1MzA4QVx1MzA1Rlx1MzA0NFx1MzA2RVx1MzA2N1x1MzA1OVx1RkYwMVx1MzAwRic7XG4gICAgdGhpcy5lbFRpdGxlQm9vbS5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7XG5cbiAgICB0aGlzLmVsVGl0bGUuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbENvdW50ZG93bi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSHVkLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxSZXN1bHQuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaFZpc2libGUoZmFsc2UpO1xuXG4gICAgdGhpcy5jYW1Qb3Muc2V0KC02LjQsIDMuMzUsIC01LjYpO1xuICAgIHRoaXMuY2FtTG9vay5zZXQoMC4zLCAxLjUsIDEuMSk7XG4gICAgdGhpcy5jYW1lcmEucG9zaXRpb24uY29weSh0aGlzLmNhbVBvcyk7XG4gICAgdGhpcy5jYW1lcmEubG9va0F0KHRoaXMuY2FtTG9vayk7XG4gIH1cblxuICBwdWJsaWMgcmV0dXJuVG9UaXRsZSgpOiB2b2lkIHtcbiAgICB0aGlzLndvcmxkLnBvcHVsYXRlRm9yZXN0KCk7XG4gICAgdGhpcy5zZXR1cFRpdGxlU2NlbmUoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydFJ1bigpOiB2b2lkIHtcbiAgICB0aGlzLndvcmxkLnBvcHVsYXRlRm9yZXN0KCk7XG4gICAgdGhpcy5kZXN0cnVjdGlvbi5jbGVhckFsbCgpO1xuICAgIHRoaXMuZW5lbWllcy5jbGVhcigpO1xuICAgIHRoaXMud2VhcG9ucy5jbGVhcigpO1xuICAgIHRoaXMudGFuay5yZXNldCgpO1xuICAgIHRoaXMuY2xlYXJNYW51YWxMb2NrKCk7XG4gICAgdGhpcy5pbnB1dC5jbGVhclF1ZXVlZEFjdGlvbnMoKTtcblxuICAgIHRoaXMuc2NvcmUgPSAwO1xuICAgIHRoaXMud2F2ZSA9IDE7XG4gICAgdGhpcy50b3RhbEVuZW1pZXNJblJ1biA9IFRPVEFMX1JVTl9FTkVNSUVTO1xuICAgIHRoaXMuZGVmZWF0ZWRFbmVtaWVzID0gMDtcbiAgICB0aGlzLm11c2hyb29tc0NvbnN1bWVkID0gMDtcbiAgICB0aGlzLnNwb3JlID0gMDtcbiAgICB0aGlzLndlYXBvblRpZXIgPSAnc2hpbWVqaSc7XG4gICAgdGhpcy5tYXhNb2RlVGltZXIgPSAwO1xuICAgIHRoaXMudmljdG9yeSA9IGZhbHNlO1xuICAgIHRoaXMubG9zdEZvcmVzdEFjaGlldmVtZW50ID0gZmFsc2U7XG4gICAgdGhpcy5maXJlQ29vbGRvd24gPSAwO1xuICAgIHRoaXMuZW5va2lDb29sZG93biA9IDA7XG4gICAgdGhpcy5ib21iQ29vbGRvd24gPSAwO1xuICAgIHRoaXMuY3V0aW5UaW1lciA9IDA7XG4gICAgdGhpcy5lbEN1dGluLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuICAgIHRoaXMuZWxCb3NzQmFyV3JhcC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ2NvdW50ZG93bic7XG4gICAgdGhpcy5jb3VudGRvd25UaW1lciA9IDMuMjtcbiAgICB0aGlzLmxhc3RDb3VudGRvd25TdGVwID0gLTE7XG5cbiAgICB0aGlzLmVsVGl0bGUuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFJlc3VsdC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmVsSHVkLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuZWxDb3VudGRvd24uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5lbFJldGljbGUuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5pbnB1dC5zZXRUb3VjaFZpc2libGUodHJ1ZSk7XG5cbiAgICB0aGlzLnNwYXduV2F2ZSgxLCBmYWxzZSk7XG4gICAgdGhpcy51cGRhdGVIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25XYXZlKHdhdmVOdW06IG51bWJlciwgc2hvd1dhdmVUb2FzdCA9IHRydWUpOiB2b2lkIHtcbiAgICB0aGlzLndhdmUgPSB3YXZlTnVtO1xuICAgIGNvbnN0IGNmZyA9IFdBVkVfQ09ORklHU1t3YXZlTnVtXTtcbiAgICBpZiAoIWNmZykgcmV0dXJuO1xuXG4gICAgZm9yIChjb25zdCBncnAgb2YgY2ZnLmdyb3Vwcykge1xuICAgICAgaWYgKGdycC5raW5kID09PSAnYm9zc19jb3JwJykge1xuICAgICAgICAvLyBQbGFjZSBnaWFudCBiaXBlZGFsIGJvc3MgcHJvbWluZW50bHkgYWhlYWQgb2YgdGhlIHBsYXllclxuICAgICAgICBjb25zdCBhbmcgPSB0aGlzLnRhbmsudHVycmV0WWF3O1xuICAgICAgICBjb25zdCBieCA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcCh0aGlzLnRhbmsucG9zaXRpb24ueCAtIE1hdGguc2luKGFuZykgKiBncnAubWluUiwgLUFSRU5BX1JBRElVUyArIDE4LCBBUkVOQV9SQURJVVMgLSAxOCk7XG4gICAgICAgIGNvbnN0IGJ6ID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHRoaXMudGFuay5wb3NpdGlvbi56IC0gTWF0aC5jb3MoYW5nKSAqIGdycC5taW5SLCAtQVJFTkFfUkFESVVTICsgMTgsIEFSRU5BX1JBRElVUyAtIDE4KTtcbiAgICAgICAgdGhpcy5lbmVtaWVzLnNwYXduRW5lbXkoJ2Jvc3NfY29ycCcsIGJ4LCBieik7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGdycC5jb3VudDsgaSsrKSB7XG4gICAgICAgICAgY29uc3QgYW5nID0gKGkgLyBncnAuY291bnQpICogTWF0aC5QSSAqIDIgKyBNYXRoLnJhbmRvbSgpICogMC42NTtcbiAgICAgICAgICBjb25zdCByID0gZ3JwLm1pblIgKyBNYXRoLnJhbmRvbSgpICogKGdycC5tYXhSIC0gZ3JwLm1pblIpO1xuICAgICAgICAgIGNvbnN0IGV4ID0gTWF0aC5jb3MoYW5nKSAqIHI7XG4gICAgICAgICAgY29uc3QgZXogPSBNYXRoLnNpbihhbmcpICogcjtcbiAgICAgICAgICB0aGlzLmVuZW1pZXMuc3Bhd25FbmVteShncnAua2luZCwgZXgsIGV6KTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChzaG93V2F2ZVRvYXN0KSB7XG4gICAgICB0aGlzLnNob3dUb2FzdChjZmcudG9hc3QsIGNmZy53YXJuKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHNob3dUb2FzdChtc2c6IHN0cmluZywgaXNXYXJuOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5lbFRvYXN0LnRleHRDb250ZW50ID0gbXNnO1xuICAgIHRoaXMuZWxUb2FzdC5jbGFzc0xpc3QudG9nZ2xlKCd3YXJuJywgaXNXYXJuKTtcbiAgICB0aGlzLmVsVG9hc3QuY2xhc3NMaXN0LmFkZCgnc2hvdycpO1xuICAgIHRoaXMudG9hc3RUaW1lciA9IDIuNjtcbiAgfVxuXG4gIHByaXZhdGUgdHJpZ2dlck1heEN1dGluKCk6IHZvaWQge1xuICAgIHRoaXMud2VhcG9uVGllciA9ICdnaWFudF9tYXRzdXRha2UnO1xuICAgIHRoaXMubWF4TW9kZVRpbWVyID0gMTAuNTtcbiAgICB0aGlzLnRhbmsuc2V0V2VhcG9uVGllclZpc3VhbCgnZ2lhbnRfbWF0c3V0YWtlJyk7XG4gICAgdGhpcy5zZngucGxheUV2b2x1dGlvbih0cnVlKTtcbiAgICB0aGlzLmVsQ3V0aW4uY2xhc3NMaXN0LmFkZCgnYWN0aXZlJyk7XG4gICAgdGhpcy5jdXRpblRpbWVyID0gMi4zO1xuICAgIHRoaXMuY2FtZXJhU2hha2UgPSBNYXRoLm1heCh0aGlzLmNhbWVyYVNoYWtlLCAwLjU1KTtcbiAgfVxuXG4gIHByaXZhdGUgYWRkU3BvcmUoYW1vdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy53ZWFwb25UaWVyID09PSAnZ2lhbnRfbWF0c3V0YWtlJykgcmV0dXJuO1xuICAgIGNvbnN0IHByZXZUaWVyID0gdGhpcy53ZWFwb25UaWVyO1xuICAgIHRoaXMuc3BvcmUgPSBNYXRoLm1pbigxMDAsIHRoaXMuc3BvcmUgKyBhbW91bnQpO1xuXG4gICAgaWYgKHRoaXMuc3BvcmUgPj0gMTAwKSB7XG4gICAgICB0aGlzLnRyaWdnZXJNYXhDdXRpbigpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGxldCBuZXh0VGllcjogV2VhcG9uVGllciA9ICdzaGltZWppJztcbiAgICBpZiAodGhpcy5zcG9yZSA+PSA2NikgbmV4dFRpZXIgPSAnbWF0c3V0YWtlJztcbiAgICBlbHNlIGlmICh0aGlzLnNwb3JlID49IDMzKSBuZXh0VGllciA9ICdlcmluZ2knO1xuXG4gICAgaWYgKG5leHRUaWVyICE9PSBwcmV2VGllcikge1xuICAgICAgdGhpcy53ZWFwb25UaWVyID0gbmV4dFRpZXI7XG4gICAgICB0aGlzLnRhbmsuc2V0V2VhcG9uVGllclZpc3VhbChuZXh0VGllcik7XG4gICAgICB0aGlzLnNmeC5wbGF5RXZvbHV0aW9uKGZhbHNlKTtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KGBcdTRFM0JcdTc4MzJcdTkwMzJcdTUzMTZcdUZGMDFcdTMwMEUke1dFQVBPTl9MQUJFTFNbbmV4dFRpZXJdLm5hbWV9XHUzMDBGXHVGRjAxYCwgZmFsc2UpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgc3RhcnRMb29wKCk6IHZvaWQge1xuICAgIGNvbnN0IHRpY2sgPSAobm93OiBudW1iZXIpID0+IHtcbiAgICAgIHRoaXMucmFmSWQgPSByZXF1ZXN0QW5pbWF0aW9uRnJhbWUodGljayk7XG4gICAgICBpZiAodGhpcy5wYXVzZWQpIHJldHVybjtcbiAgICAgIHRoaXMudGltZXIudXBkYXRlKG5vdyk7XG4gICAgICBjb25zdCBkdCA9IE1hdGgubWluKDAuMDUsIE1hdGgubWF4KDAuMDAxLCB0aGlzLnRpbWVyLmdldERlbHRhKCkpKTtcbiAgICAgIHRoaXMuc3RlcChkdCk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLnNjZW5lLCB0aGlzLmNhbWVyYSk7XG4gICAgfTtcbiAgICB0aGlzLnJhZklkID0gcmVxdWVzdEFuaW1hdGlvbkZyYW1lKHRpY2spO1xuICB9XG5cbiAgcHVibGljIHN0ZXAoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGlmICghdGhpcy5yZWFkeSkgcmV0dXJuO1xuXG4gICAgdGhpcy5kZXN0cnVjdGlvbi51cGRhdGUoZHQpO1xuICAgIHRoaXMud29ybGQudXBkYXRlKGR0LCB0aGlzLnRhbmsucG9zaXRpb24pO1xuXG4gICAgaWYgKHRoaXMudG9hc3RUaW1lciA+IDApIHtcbiAgICAgIHRoaXMudG9hc3RUaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLnRvYXN0VGltZXIgPD0gMCkgdGhpcy5lbFRvYXN0LmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICB9XG4gICAgaWYgKHRoaXMuY3V0aW5UaW1lciA+IDApIHtcbiAgICAgIHRoaXMuY3V0aW5UaW1lciAtPSBkdDtcbiAgICAgIGlmICh0aGlzLmN1dGluVGltZXIgPD0gMCkgdGhpcy5lbEN1dGluLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuICAgIH1cbiAgICBpZiAodGhpcy5taXNmaXJlVG9hc3RDb29sZG93biA+IDApIHRoaXMubWlzZmlyZVRvYXN0Q29vbGRvd24gLT0gZHQ7XG4gICAgaWYgKHRoaXMuY2FtZXJhU2hha2UgPiAwKSB0aGlzLmNhbWVyYVNoYWtlID0gTWF0aC5tYXgoMCwgdGhpcy5jYW1lcmFTaGFrZSAtIGR0ICogMi44KTtcblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3RpdGxlJykge1xuICAgICAgdGhpcy51cGRhdGVUaXRsZUNvbWVkeShkdCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuc2NyZWVuID09PSAnY291bnRkb3duJykge1xuICAgICAgdGhpcy5pbnB1dC5jbGVhclF1ZXVlZEFjdGlvbnMoKTtcbiAgICAgIHRoaXMudXBkYXRlQ291bnRkb3duKGR0KTtcbiAgICAgIHRoaXMudXBkYXRlQ2hhc2VDYW1lcmEoZHQpO1xuICAgICAgdGhpcy51cGRhdGVSZXRpY2xlUG9zaXRpb24oKTtcbiAgICAgIHJldHVybjtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy51cGRhdGVHYW1lcGxheShkdCk7XG4gICAgICB0aGlzLnVwZGF0ZUNoYXNlQ2FtZXJhKGR0KTtcbiAgICAgIHRoaXMudXBkYXRlUmV0aWNsZVBvc2l0aW9uKCk7XG4gICAgICB0aGlzLnVwZGF0ZUh1ZCgpO1xuICAgICAgdGhpcy51cGRhdGVMb2NrT25NYXJrZXIoKTtcbiAgICAgIHRoaXMudXBkYXRlT2Zmc2NyZWVuSW5kaWNhdG9ycygpO1xuICAgIH0gZWxzZSBpZiAodGhpcy5zY3JlZW4gPT09ICdnYW1lb3ZlcicpIHtcbiAgICAgIHRoaXMudXBkYXRlQ2hhc2VDYW1lcmEoZHQpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlVGl0bGVDb21lZHkoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMudGl0bGVUaW1lciArPSBkdDtcbiAgICBjb25zdCBzd2F5ID0gTWF0aC5zaW4odGhpcy50aXRsZVRpbWVyICogMC42KSAqIDAuNDtcbiAgICBjb25zdCBzaGFrZVggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiB0aGlzLmNhbWVyYVNoYWtlICogMC42O1xuICAgIGNvbnN0IHNoYWtlWSA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIHRoaXMuY2FtZXJhU2hha2UgKiAwLjQ7XG4gICAgdGhpcy5jYW1lcmEucG9zaXRpb24uc2V0KC02LjQgKyBzd2F5ICsgc2hha2VYLCAzLjM1ICsgc2hha2VZLCAtNS42KTtcbiAgICB0aGlzLmNhbWVyYS5sb29rQXQoMC4zLCAxLjUsIDEuMSk7XG5cbiAgICBpZiAodGhpcy50aXRsZVBoYXNlID09PSAwICYmIHRoaXMudGl0bGVUaW1lciA+PSAyLjIpIHtcbiAgICAgIHRoaXMudGl0bGVQaGFzZSA9IDE7XG4gICAgICB0aGlzLnRhbmsudHJpZ2dlclJlY29pbCgwLjU1KTtcbiAgICAgIHRoaXMuY2FtZXJhU2hha2UgPSAwLjc7XG4gICAgICB0aGlzLmVsVGl0bGVCb29tLmNsYXNzTGlzdC5hZGQoJ3Nob3cnKTtcbiAgICAgIHRoaXMuZWxUaXRsZU1vZUltZy5jbGFzc0xpc3QuYWRkKCdib3VuY2UnKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlUaXRsZUJvb20oKTtcbiAgICAgIHRoaXMud29ybGQuZXhwbG9kZVRpdGxlVHJlZXModGhpcy5kZXN0cnVjdGlvbiwgMCk7XG4gICAgICB0aGlzLmRlc3RydWN0aW9uLnNwYXduU2hvY2t3YXZlKDAsIDAuMywgMTQsIDksIDB4ZmZkMTVjKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMudGl0bGVQaGFzZSA9PT0gMSAmJiB0aGlzLnRpdGxlVGltZXIgPj0gMy40KSB7XG4gICAgICB0aGlzLnRpdGxlUGhhc2UgPSAyO1xuICAgICAgdGhpcy5lbFRpdGxlQm9vbS5jbGFzc0xpc3QucmVtb3ZlKCdzaG93Jyk7XG4gICAgICB0aGlzLmVsVGl0bGVNb2VJbWcuY2xhc3NMaXN0LnJlbW92ZSgnYm91bmNlJyk7XG4gICAgICB0aGlzLmVsVGl0bGVTcGVlY2gudGV4dENvbnRlbnQgPSAnXHUzMDBFXHUzMDQyXHUzMDQ4XHUzMDY2XHVGRjAxXHU0RUQ1XHU2NUI5XHUzMDZBXHUzMDRGXHVGRjAxXHUzMDBGJztcbiAgICB9IGVsc2UgaWYgKHRoaXMudGl0bGVQaGFzZSA9PT0gMiAmJiB0aGlzLnRpdGxlVGltZXIgPj0gNS41KSB7XG4gICAgICB0aGlzLnRpdGxlUGhhc2UgPSAzO1xuICAgICAgdGhpcy50YW5rLnRyaWdnZXJSZWNvaWwoMC42KTtcbiAgICAgIHRoaXMuY2FtZXJhU2hha2UgPSAwLjg1O1xuICAgICAgdGhpcy5lbFRpdGxlQm9vbS5jbGFzc0xpc3QuYWRkKCdzaG93Jyk7XG4gICAgICB0aGlzLmVsVGl0bGVNb2VJbWcuY2xhc3NMaXN0LmFkZCgnYm91bmNlJyk7XG4gICAgICB0aGlzLnNmeC5wbGF5VGl0bGVCb29tKCk7XG4gICAgICB0aGlzLndvcmxkLmV4cGxvZGVUaXRsZVRyZWVzKHRoaXMuZGVzdHJ1Y3Rpb24sIDEpO1xuICAgICAgdGhpcy5kZXN0cnVjdGlvbi5zcGF3blNob2Nrd2F2ZSgxLCAwLjMsIDE5LCAxMSwgMHhmZjk5MzMpO1xuICAgIH0gZWxzZSBpZiAodGhpcy50aXRsZVBoYXNlID09PSAzICYmIHRoaXMudGl0bGVUaW1lciA+PSA2LjgpIHtcbiAgICAgIHRoaXMudGl0bGVQaGFzZSA9IDQ7XG4gICAgICB0aGlzLmVsVGl0bGVCb29tLmNsYXNzTGlzdC5yZW1vdmUoJ3Nob3cnKTtcbiAgICAgIHRoaXMuZWxUaXRsZU1vZUltZy5jbGFzc0xpc3QucmVtb3ZlKCdib3VuY2UnKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMudGl0bGVQaGFzZSA9PT0gNCAmJiB0aGlzLnRpdGxlVGltZXIgPj0gOS4wKSB7XG4gICAgICB0aGlzLnRpdGxlUGhhc2UgPSAwO1xuICAgICAgdGhpcy50aXRsZVRpbWVyID0gMDtcbiAgICAgIHRoaXMud29ybGQucmVzdG9yZVRpdGxlVHJlZXMoKTtcbiAgICAgIHRoaXMuZWxUaXRsZVNwZWVjaC50ZXh0Q29udGVudCA9ICdcdTMwMEVcdTYyMTFcdTMwMDVcdTMwNkZcdTY4RUVcdTMwOTJcdTVCODhcdTMwOEFcdTMwNUZcdTMwNDRcdTMwNkVcdTMwNjdcdTMwNTlcdUZGMDFcdTMwMEYnO1xuICAgIH1cblxuICAgIHRoaXMudGFuay5zeW5jVmlzdWFscyhkdCwgMCwgMCk7XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUNvdW50ZG93bihkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgdGhpcy5jb3VudGRvd25UaW1lciAtPSBkdDtcbiAgICBsZXQgc3RlcCA9IDM7XG4gICAgaWYgKHRoaXMuY291bnRkb3duVGltZXIgPD0gMC40NSkgc3RlcCA9IDA7XG4gICAgZWxzZSBpZiAodGhpcy5jb3VudGRvd25UaW1lciA8PSAxLjM1KSBzdGVwID0gMTtcbiAgICBlbHNlIGlmICh0aGlzLmNvdW50ZG93blRpbWVyIDw9IDIuMjUpIHN0ZXAgPSAyO1xuXG4gICAgaWYgKHN0ZXAgIT09IHRoaXMubGFzdENvdW50ZG93blN0ZXApIHtcbiAgICAgIHRoaXMubGFzdENvdW50ZG93blN0ZXAgPSBzdGVwO1xuICAgICAgY29uc3QgbGFiZWwgPSBzdGVwID09PSAwID8gJ0dPIScgOiBTdHJpbmcoc3RlcCk7XG4gICAgICB0aGlzLmVsQ291bnRkb3duVGV4dC50ZXh0Q29udGVudCA9IGxhYmVsO1xuICAgICAgdGhpcy5lbENvdW50ZG93blRleHQuc3R5bGUuYW5pbWF0aW9uID0gJ25vbmUnO1xuICAgICAgdm9pZCB0aGlzLmVsQ291bnRkb3duVGV4dC5vZmZzZXRXaWR0aDtcbiAgICAgIHRoaXMuZWxDb3VudGRvd25UZXh0LnN0eWxlLmFuaW1hdGlvbiA9ICdwb3BDb3VudCAwLjQ1cyBjdWJpYy1iZXppZXIoMC4yLCAxLjQsIDAuNCwgMSknO1xuICAgICAgdGhpcy5zZngucGxheUNvdW50ZG93bihzdGVwID09PSAwKTtcbiAgICB9XG5cbiAgICBpZiAodGhpcy5jb3VudGRvd25UaW1lciA8PSAwKSB7XG4gICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgIHRoaXMuZWxDb3VudGRvd24uY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLmVsUmV0aWNsZS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KFdBVkVfQ09ORklHU1sxXS50b2FzdCwgZmFsc2UpO1xuICAgIH1cbiAgICB0aGlzLnRhbmsuc3luY1Zpc3VhbHMoZHQsIDAsIDApO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRFbmVteUFpbVBvaW50KGU6IEVuZW15RW50aXR5LCBvdXQ6IFRIUkVFLlZlY3RvcjMpOiBUSFJFRS5WZWN0b3IzIHtcbiAgICBpZiAoZS5raW5kID09PSAnYm9zc19jb3JwJyAmJiBlLmJvc3NQYXJ0cykge1xuICAgICAgcmV0dXJuIHRoaXMuZW5lbWllcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGUsICdjb3JlJywgb3V0KTtcbiAgICB9XG4gICAgaWYgKGUuaXNGbHlpbmcpIHtcbiAgICAgIHJldHVybiBvdXQuY29weShlLnBvcyk7XG4gICAgfVxuICAgIHJldHVybiBvdXQuc2V0KGUucG9zLngsIGUucG9zLnkgKyBlLmhlaWdodCAqIDAuNTIsIGUucG9zLnopO1xuICB9XG5cbiAgLyoqXG4gICAqIEZpbmRzIHRoZSBuZWFyZXN0IHN1cnZpdmluZyBlbmVteSBJTkNMVURJTkcgYWlyYm9ybmUgZW5lbWllcyAoaGVsaWNvcHRlcnMgJiBVRk9zKSFcbiAgICovXG4gIHByaXZhdGUgZmluZE5lYXJlc3RFbmVteShleGNsdWRlSWQ/OiBudW1iZXIpOiBFbmVteUVudGl0eSB8IG51bGwge1xuICAgIGxldCBuZWFyZXN0OiBFbmVteUVudGl0eSB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0RGlzdFNxID0gSW5maW5pdHk7XG4gICAgY29uc3QgcHggPSB0aGlzLnRhbmsucG9zaXRpb24ueDtcbiAgICBjb25zdCBweSA9IDIuMjtcbiAgICBjb25zdCBweiA9IHRoaXMudGFuay5wb3NpdGlvbi56O1xuICAgIGNvbnN0IHRtcCA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG5cbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzLmVuZW1pZXMpIHtcbiAgICAgIGlmICghZS5hbGl2ZSkgY29udGludWU7XG4gICAgICBpZiAoZXhjbHVkZUlkICE9PSB1bmRlZmluZWQgJiYgZS5pZCA9PT0gZXhjbHVkZUlkKSBjb250aW51ZTtcbiAgICAgIHRoaXMuZ2V0RW5lbXlBaW1Qb2ludChlLCB0bXApO1xuICAgICAgY29uc3QgZHggPSB0bXAueCAtIHB4O1xuICAgICAgY29uc3QgZHkgPSB0bXAueSAtIHB5O1xuICAgICAgY29uc3QgZHogPSB0bXAueiAtIHB6O1xuICAgICAgY29uc3QgZFNxID0gZHggKiBkeCArIGR5ICogZHkgKyBkeiAqIGR6O1xuICAgICAgaWYgKGRTcSA8IGJlc3REaXN0U3EpIHtcbiAgICAgICAgYmVzdERpc3RTcSA9IGRTcTtcbiAgICAgICAgbmVhcmVzdCA9IGU7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBuZWFyZXN0O1xuICB9XG5cbiAgcHJpdmF0ZSBzeW5jTG9ja09uQnV0dG9uKCk6IHZvaWQge1xuICAgIGNvbnN0IGFjdGl2ZSA9IHRoaXMubWFudWFsTG9ja1RhcmdldCAhPT0gbnVsbCAmJiB0aGlzLm1hbnVhbExvY2tUYXJnZXQuYWxpdmU7XG4gICAgdGhpcy5lbExvY2tPbkJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBhY3RpdmUpO1xuICAgIHRoaXMuZWxMb2NrT25CdG4uc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBhY3RpdmUgPyAndHJ1ZScgOiAnZmFsc2UnKTtcbiAgICB0aGlzLmVsTG9ja09uTGFiZWwudGV4dENvbnRlbnQgPSBhY3RpdmUgPyAnXHUzMEVEXHUzMEMzXHUzMEFGXHU4OUUzXHU5NjY0JyA6ICdcdTMwRURcdTMwQzNcdTMwQUZcdTMwQUFcdTMwRjMnO1xuICAgIGlmICghYWN0aXZlKSB7XG4gICAgICB0aGlzLmVsTG9ja09uTWFya2VyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJNYW51YWxMb2NrKCk6IHZvaWQge1xuICAgIHRoaXMubWFudWFsTG9ja1RhcmdldCA9IG51bGw7XG4gICAgdGhpcy5zeW5jTG9ja09uQnV0dG9uKCk7XG4gIH1cblxuICBwcml2YXRlIHRvZ2dsZU1hbnVhbExvY2soKTogdm9pZCB7XG4gICAgaWYgKHRoaXMubWFudWFsTG9ja1RhcmdldCAhPT0gbnVsbCkge1xuICAgICAgdGhpcy5jbGVhck1hbnVhbExvY2soKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaUNsaWNrKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHRhcmdldCA9IHRoaXMuZmluZE5lYXJlc3RFbmVteSgpO1xuICAgIGlmICh0YXJnZXQpIHtcbiAgICAgIHRoaXMubWFudWFsTG9ja1RhcmdldCA9IHRhcmdldDtcbiAgICAgIHRoaXMuc3luY0xvY2tPbkJ1dHRvbigpO1xuICAgICAgdGhpcy5zZngucGxheVVpQ2xpY2soKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5jbGVhck1hbnVhbExvY2soKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUdhbWVwbGF5KGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBpbnAgPSB0aGlzLmlucHV0LnBvbGwoKTtcblxuICAgIC8vIDAuIExvY2stT24gVG9nZ2xlIChidXR0b24gY2xpY2svdGFwIG9yIEwga2V5KVxuICAgIGlmIChpbnAubG9ja09uVG9nZ2xlUHJlc3NlZCkge1xuICAgICAgdGhpcy50b2dnbGVNYW51YWxMb2NrKCk7XG4gICAgfVxuXG4gICAgLy8gMS4gVHVycmV0IFlhdyAmIEJhcnJlbCBFbGV2YXRpb24gKDAuLjYwXHUwMEIwLCBob2xkIG9uIHJlbGVhc2U7IG1hbnVhbCB5YXcgb3IgcGl0Y2ggY2FuY2VscyBsb2NrLW9uKVxuICAgIGNvbnN0IHR1cnJldFR1cm5TcGVlZCA9IDIuMTU7XG4gICAgY29uc3QgcGl0Y2hTcGVlZCA9IDEuMTU7IC8vIH42NiBkZWcvcyBzbW9vdGggY29udGludW91cyBlbGV2YXRpb25cbiAgICBjb25zdCBoYXNNYW51YWxBaW0gPSBNYXRoLmFicyhpbnAudHVycmV0VHVybikgPiAwLjAxIHx8IE1hdGguYWJzKGlucC5iYXJyZWxQaXRjaElucHV0KSA+IDAuMDE7XG5cbiAgICBpZiAoaGFzTWFudWFsQWltKSB7XG4gICAgICBpZiAodGhpcy5tYW51YWxMb2NrVGFyZ2V0ICE9PSBudWxsKSB7XG4gICAgICAgIHRoaXMuY2xlYXJNYW51YWxMb2NrKCk7XG4gICAgICB9XG4gICAgICB0aGlzLnRhbmsudHVycmV0WWF3ICs9IGlucC50dXJyZXRUdXJuICogdHVycmV0VHVyblNwZWVkICogZHQ7XG4gICAgICB0aGlzLnRhbmsuYmFycmVsUGl0Y2ggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoXG4gICAgICAgIHRoaXMudGFuay5iYXJyZWxQaXRjaCArIGlucC5iYXJyZWxQaXRjaElucHV0ICogcGl0Y2hTcGVlZCAqIGR0LFxuICAgICAgICAwLFxuICAgICAgICBNQVhfQkFSUkVMX1BJVENILFxuICAgICAgKTtcbiAgICB9IGVsc2UgaWYgKHRoaXMubWFudWFsTG9ja1RhcmdldCAhPT0gbnVsbCkge1xuICAgICAgaWYgKCF0aGlzLm1hbnVhbExvY2tUYXJnZXQuYWxpdmUpIHtcbiAgICAgICAgdGhpcy5tYW51YWxMb2NrVGFyZ2V0ID0gdGhpcy5maW5kTmVhcmVzdEVuZW15KCk7XG4gICAgICAgIHRoaXMuc3luY0xvY2tPbkJ1dHRvbigpO1xuICAgICAgfVxuICAgICAgaWYgKHRoaXMubWFudWFsTG9ja1RhcmdldCkge1xuICAgICAgICBjb25zdCBhaW1QdCA9IHRoaXMuZ2V0RW5lbXlBaW1Qb2ludCh0aGlzLm1hbnVhbExvY2tUYXJnZXQsIG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgICAgICBjb25zdCB0dXJyZXRPcmlnaW5ZID0gdGhpcy50YW5rLnBvc2l0aW9uLnkgKyAyLjI4O1xuICAgICAgICBjb25zdCBkeCA9IGFpbVB0LnggLSB0aGlzLnRhbmsucG9zaXRpb24ueDtcbiAgICAgICAgY29uc3QgZHkgPSBhaW1QdC55IC0gdHVycmV0T3JpZ2luWTtcbiAgICAgICAgY29uc3QgZHogPSBhaW1QdC56IC0gdGhpcy50YW5rLnBvc2l0aW9uLno7XG4gICAgICAgIGNvbnN0IGhvcml6RGlzdCA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAwLjAxO1xuXG4gICAgICAgIC8vIFNtb290aCBZYXcgdHJhY2tpbmdcbiAgICAgICAgY29uc3QgZGVzaXJlZFlhdyA9IE1hdGguYXRhbjIoLWR4LCAtZHopO1xuICAgICAgICBsZXQgZGlmZllhdyA9IGRlc2lyZWRZYXcgLSB0aGlzLnRhbmsudHVycmV0WWF3O1xuICAgICAgICB3aGlsZSAoZGlmZllhdyA+IE1hdGguUEkpIGRpZmZZYXcgLT0gTWF0aC5QSSAqIDI7XG4gICAgICAgIHdoaWxlIChkaWZmWWF3IDwgLU1hdGguUEkpIGRpZmZZYXcgKz0gTWF0aC5QSSAqIDI7XG4gICAgICAgIGNvbnN0IG1heFR1cm4gPSA2LjIgKiBkdDtcbiAgICAgICAgY29uc3Qgc21vb3RoWWF3ID0gZGlmZllhdyAqICgxIC0gTWF0aC5leHAoLTkuMCAqIGR0KSk7XG4gICAgICAgIHRoaXMudGFuay50dXJyZXRZYXcgKz0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHNtb290aFlhdywgLW1heFR1cm4sIG1heFR1cm4pO1xuXG4gICAgICAgIC8vIFNtb290aCBFbGV2YXRpb24gKFBpdGNoKSB0cmFja2luZyBmb3IgYm90aCBncm91bmQgJiBhaXJib3JuZSBlbmVtaWVzIVxuICAgICAgICBjb25zdCBkZXNpcmVkUGl0Y2ggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoTWF0aC5hdGFuMihkeSwgaG9yaXpEaXN0KSwgMCwgTUFYX0JBUlJFTF9QSVRDSCk7XG4gICAgICAgIGNvbnN0IGRpZmZQaXRjaCA9IGRlc2lyZWRQaXRjaCAtIHRoaXMudGFuay5iYXJyZWxQaXRjaDtcbiAgICAgICAgY29uc3QgbWF4UGl0Y2hTdGVwID0gMy4yICogZHQ7XG4gICAgICAgIGNvbnN0IHNtb290aFBpdGNoID0gZGlmZlBpdGNoICogKDEgLSBNYXRoLmV4cCgtOC41ICogZHQpKTtcbiAgICAgICAgdGhpcy50YW5rLmJhcnJlbFBpdGNoID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKFxuICAgICAgICAgIHRoaXMudGFuay5iYXJyZWxQaXRjaCArIFRIUkVFLk1hdGhVdGlscy5jbGFtcChzbW9vdGhQaXRjaCwgLW1heFBpdGNoU3RlcCwgbWF4UGl0Y2hTdGVwKSxcbiAgICAgICAgICAwLFxuICAgICAgICAgIE1BWF9CQVJSRUxfUElUQ0gsXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gMi4gSHVsbCBNb3ZlbWVudFxuICAgIGNvbnN0IG1heFNwZWVkID0gMTUuMjtcbiAgICBsZXQgbGVmdFRyYWNrRGVsdGEgPSAwO1xuICAgIGxldCByaWdodFRyYWNrRGVsdGEgPSAwO1xuXG4gICAgaWYgKGlucC5pc1RvdWNoTW92ZSkge1xuICAgICAgY29uc3QgbWFnID0gTWF0aC5taW4oMSwgTWF0aC5oeXBvdChpbnAubW92ZVgsIGlucC5tb3ZlWSkpO1xuICAgICAgaWYgKG1hZyA+IDAuMSkge1xuICAgICAgICBjb25zdCBzdGlja0FuZ2xlID0gTWF0aC5hdGFuMigtaW5wLm1vdmVYLCBpbnAubW92ZVkpO1xuICAgICAgICBjb25zdCB0YXJnZXRIdWxsWWF3ID0gdGhpcy50YW5rLnR1cnJldFlhdyArIHN0aWNrQW5nbGU7XG4gICAgICAgIGxldCBkaWZmID0gdGFyZ2V0SHVsbFlhdyAtIHRoaXMudGFuay5odWxsWWF3O1xuICAgICAgICB3aGlsZSAoZGlmZiA+IE1hdGguUEkpIGRpZmYgLT0gTWF0aC5QSSAqIDI7XG4gICAgICAgIHdoaWxlIChkaWZmIDwgLU1hdGguUEkpIGRpZmYgKz0gTWF0aC5QSSAqIDI7XG4gICAgICAgIHRoaXMudGFuay5odWxsWWF3ICs9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChkaWZmLCAtNS4yICogZHQsIDUuMiAqIGR0KTtcblxuICAgICAgICBjb25zdCBtb3ZlRGlzdCA9IG1hZyAqIG1heFNwZWVkICogZHQ7XG4gICAgICAgIGNvbnN0IGZ3ZFggPSAtTWF0aC5zaW4odGhpcy50YW5rLmh1bGxZYXcpO1xuICAgICAgICBjb25zdCBmd2RaID0gLU1hdGguY29zKHRoaXMudGFuay5odWxsWWF3KTtcbiAgICAgICAgdGhpcy50YW5rLnBvc2l0aW9uLnggKz0gZndkWCAqIG1vdmVEaXN0O1xuICAgICAgICB0aGlzLnRhbmsucG9zaXRpb24ueiArPSBmd2RaICogbW92ZURpc3Q7XG4gICAgICAgIGxlZnRUcmFja0RlbHRhID0gbW92ZURpc3Q7XG4gICAgICAgIHJpZ2h0VHJhY2tEZWx0YSA9IG1vdmVEaXN0O1xuICAgICAgfVxuICAgIH0gZWxzZSB7XG4gICAgICBjb25zdCBodWxsVHVybiA9IC1pbnAubW92ZVggKiAyLjM1ICogZHQ7XG4gICAgICB0aGlzLnRhbmsuaHVsbFlhdyArPSBodWxsVHVybjtcbiAgICAgIGNvbnN0IG1vdmVEaXN0ID0gaW5wLm1vdmVZICogbWF4U3BlZWQgKiBkdDtcbiAgICAgIGNvbnN0IGZ3ZFggPSAtTWF0aC5zaW4odGhpcy50YW5rLmh1bGxZYXcpO1xuICAgICAgY29uc3QgZndkWiA9IC1NYXRoLmNvcyh0aGlzLnRhbmsuaHVsbFlhdyk7XG4gICAgICB0aGlzLnRhbmsucG9zaXRpb24ueCArPSBmd2RYICogbW92ZURpc3Q7XG4gICAgICB0aGlzLnRhbmsucG9zaXRpb24ueiArPSBmd2RaICogbW92ZURpc3Q7XG4gICAgICBsZWZ0VHJhY2tEZWx0YSA9IG1vdmVEaXN0IC0gaHVsbFR1cm4gKiAxLjQ7XG4gICAgICByaWdodFRyYWNrRGVsdGEgPSBtb3ZlRGlzdCArIGh1bGxUdXJuICogMS40O1xuICAgIH1cblxuICAgIC8vIENsYW1wIHRhbmsgaW5zaWRlIDEuNHggZXhwYW5kZWQgMzYwLWRlZ3JlZSBmb3Jlc3QgYXJlbmEgJiBwdXNoIGF3YXkgZnJvbSBzb2xpZCBpbnRhY3QgcHJvcHNcbiAgICBjb25zdCBkaXN0Q2VudGVyID0gTWF0aC5oeXBvdCh0aGlzLnRhbmsucG9zaXRpb24ueCwgdGhpcy50YW5rLnBvc2l0aW9uLnopO1xuICAgIGlmIChkaXN0Q2VudGVyID4gQVJFTkFfUkFESVVTIC0gMi42KSB7XG4gICAgICBjb25zdCBzID0gKEFSRU5BX1JBRElVUyAtIDIuNikgLyBkaXN0Q2VudGVyO1xuICAgICAgdGhpcy50YW5rLnBvc2l0aW9uLnggKj0gcztcbiAgICAgIHRoaXMudGFuay5wb3NpdGlvbi56ICo9IHM7XG4gICAgfVxuICAgIGZvciAoY29uc3QgcHJvcCBvZiB0aGlzLndvcmxkLnByb3BzKSB7XG4gICAgICBpZiAoIXByb3AuYWxpdmUpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZHggPSB0aGlzLnRhbmsucG9zaXRpb24ueCAtIHByb3AueDtcbiAgICAgIGNvbnN0IGR6ID0gdGhpcy50YW5rLnBvc2l0aW9uLnogLSBwcm9wLno7XG4gICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChkeCwgZHopIHx8IDAuMDAxO1xuICAgICAgY29uc3QgbWluRCA9IHByb3AucmFkaXVzICsgMi4wO1xuICAgICAgaWYgKGQgPCBtaW5EKSB7XG4gICAgICAgIGNvbnN0IHB1c2ggPSBtaW5EIC0gZDtcbiAgICAgICAgdGhpcy50YW5rLnBvc2l0aW9uLnggKz0gKGR4IC8gZCkgKiBwdXNoO1xuICAgICAgICB0aGlzLnRhbmsucG9zaXRpb24ueiArPSAoZHogLyBkKSAqIHB1c2g7XG4gICAgICB9XG4gICAgfVxuXG4gICAgdGhpcy50YW5rLnN5bmNWaXN1YWxzKGR0LCBsZWZ0VHJhY2tEZWx0YSwgcmlnaHRUcmFja0RlbHRhKTtcblxuICAgIC8vIDMuIE1BWCBNb2RlIFRpbWVyXG4gICAgaWYgKHRoaXMud2VhcG9uVGllciA9PT0gJ2dpYW50X21hdHN1dGFrZScpIHtcbiAgICAgIHRoaXMubWF4TW9kZVRpbWVyIC09IGR0O1xuICAgICAgdGhpcy5zcG9yZSA9IE1hdGgubWF4KDAsICh0aGlzLm1heE1vZGVUaW1lciAvIDEwLjUpICogMTAwKTtcbiAgICAgIGlmICh0aGlzLm1heE1vZGVUaW1lciA8PSAwKSB7XG4gICAgICAgIHRoaXMud2VhcG9uVGllciA9ICdtYXRzdXRha2UnO1xuICAgICAgICB0aGlzLnNwb3JlID0gNzA7XG4gICAgICAgIHRoaXMudGFuay5zZXRXZWFwb25UaWVyVmlzdWFsKCdtYXRzdXRha2UnKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyA0LiAzRCBBaW0gQXNzaXN0IChzdXBwb3J0cyBib3RoIGdyb3VuZCB0YXJnZXRzICYgZWxldmF0ZWQgYWlyIHRhcmdldHMhKVxuICAgIGlmICh0aGlzLm1hbnVhbExvY2tUYXJnZXQgJiYgdGhpcy5tYW51YWxMb2NrVGFyZ2V0LmFsaXZlKSB7XG4gICAgICBjb25zdCBtdXp6bGUgPSB0aGlzLnRhbmsuZ2V0TXV6emxlV29ybGRQb3NpdGlvbihuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICAgIGNvbnN0IGJhcnJlbEZ3ZCA9IHRoaXMudGFuay5nZXRCYXJyZWxGb3J3YXJkKG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgICAgY29uc3QgYWltUHQgPSB0aGlzLmdldEVuZW15QWltUG9pbnQodGhpcy5tYW51YWxMb2NrVGFyZ2V0LCBuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICAgIGNvbnN0IHRvVGFyZ2V0ID0gYWltUHQuc3ViKG11enpsZSkubm9ybWFsaXplKCk7XG4gICAgICBjb25zdCBkb3QgPSB0b1RhcmdldC5kb3QoYmFycmVsRndkKTtcbiAgICAgIHRoaXMubG9ja2VkVGFyZ2V0ID0gZG90ID4gMC45ID8gdGhpcy5tYW51YWxMb2NrVGFyZ2V0IDogdGhpcy5maW5kQWltQXNzaXN0VGFyZ2V0KCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMubG9ja2VkVGFyZ2V0ID0gdGhpcy5maW5kQWltQXNzaXN0VGFyZ2V0KCk7XG4gICAgfVxuICAgIHRoaXMuZWxSZXRpY2xlLmNsYXNzTGlzdC50b2dnbGUoJ2xvY2tlZCcsIHRoaXMubG9ja2VkVGFyZ2V0ICE9PSBudWxsKTtcblxuICAgIC8vIDUuIE1haW4gQ2Fubm9uIEZpcmluZyAoaG9sZCBmb3IgcmFwaWQgZmlyZSEpXG4gICAgaWYgKHRoaXMuZmlyZUNvb2xkb3duID4gMCkgdGhpcy5maXJlQ29vbGRvd24gLT0gZHQ7XG4gICAgaWYgKGlucC5maXJlSGVsZCAmJiB0aGlzLmZpcmVDb29sZG93biA8PSAwKSB7XG4gICAgICB0aGlzLmZpcmVNYWluQ2Fubm9uKCk7XG4gICAgfVxuXG4gICAgLy8gNi4gUmVhciBNdXNocm9vbSBCb21iIChCIGtleSBvciBCb21iIGJ1dHRvbilcbiAgICBpZiAodGhpcy5ib21iQ29vbGRvd24gPiAwKSB0aGlzLmJvbWJDb29sZG93biA9IE1hdGgubWF4KDAsIHRoaXMuYm9tYkNvb2xkb3duIC0gZHQpO1xuICAgIHRoaXMuaW5wdXQuc2V0Qm9tYkNvb2xkb3duVmlzdWFsKHRoaXMuYm9tYkNvb2xkb3duID4gMCk7XG4gICAgaWYgKGlucC5ib21iUHJlc3NlZCAmJiB0aGlzLmJvbWJDb29sZG93biA8PSAwKSB7XG4gICAgICB0aGlzLmRlcGxveVJlYXJCb21iKCk7XG4gICAgfVxuXG4gICAgLy8gNy4gSW5kZXBlbmRlbnQgQW50aS1BaXIgRW5va2kgR2F0bGluZyAoYXV0byByYXBpZC1maXJlcyBhdCBoZWxpY29wdGVycyAmIFVGT3MhKVxuICAgIGlmICh0aGlzLmVub2tpQ29vbGRvd24gPiAwKSB0aGlzLmVub2tpQ29vbGRvd24gLT0gZHQ7XG4gICAgdGhpcy51cGRhdGVFbm9raUdhdGxpbmcoZHQpO1xuXG4gICAgLy8gOC4gVXBkYXRlIFByb2plY3RpbGVzLCBCb21icywgU3BvcmUgT3JicywgYW5kIEVuZW1pZXNcbiAgICB0aGlzLnVwZGF0ZVByb2plY3RpbGVzKGR0KTtcbiAgICB0aGlzLnVwZGF0ZVJlYXJCb21icyhkdCk7XG4gICAgdGhpcy51cGRhdGVTcG9yZU9yYnMoZHQpO1xuXG4gICAgdGhpcy5lbmVtaWVzLnVwZGF0ZShcbiAgICAgIGR0LFxuICAgICAgdGhpcy50YW5rLnBvc2l0aW9uLFxuICAgICAgdGhpcy53b3JsZCxcbiAgICAgIHRoaXMuZGVzdHJ1Y3Rpb24sXG4gICAgICAob3JpZ2luLCBkaXIsIGRtZywgc3BkKSA9PiB0aGlzLndlYXBvbnMuc3Bhd25FbmVteUJvbHQob3JpZ2luLCBkaXIsIGRtZywgc3BkKSxcbiAgICAgIChkbWcpID0+IHRoaXMuZGFtYWdlUGxheWVyKGRtZyksXG4gICAgICAoKSA9PiB0aGlzLnNmeC5wbGF5VHJlZUZhbGwoKSxcbiAgICAgICgpID0+IHRoaXMuc2Z4LnBsYXlVZm9UZWxlZ3JhcGgoKSxcbiAgICAgICgpID0+IHRoaXMuc2Z4LnBsYXlVZm9MYXNlcigpLFxuICAgICk7XG5cbiAgICAvLyA5LiBXYXZlIENsZWFyIC8gVmljdG9yeSBDaGVjayAoNSBXYXZlcyEpXG4gICAgaWYgKHRoaXMuZW5lbWllcy5nZXRBbGl2ZUNvdW50KCkgPT09IDApIHtcbiAgICAgIGlmICh0aGlzLndhdmUgPCBUT1RBTF9XQVZFUykge1xuICAgICAgICB0aGlzLnNwYXduV2F2ZSh0aGlzLndhdmUgKyAxLCB0cnVlKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHRoaXMuZmluaXNoUnVuKHRydWUpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluZEFpbUFzc2lzdFRhcmdldCgpOiBFbmVteUVudGl0eSB8IG51bGwge1xuICAgIGNvbnN0IG11enpsZSA9IHRoaXMudGFuay5nZXRNdXp6bGVXb3JsZFBvc2l0aW9uKG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgIGNvbnN0IGJhcnJlbEZ3ZCA9IHRoaXMudGFuay5nZXRCYXJyZWxGb3J3YXJkKG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgIGNvbnN0IGFpbVB0ID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcbiAgICBjb25zdCB0b0UgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICAgIGxldCBiZXN0OiBFbmVteUVudGl0eSB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0U2NvcmUgPSBJbmZpbml0eTtcblxuICAgIGZvciAoY29uc3QgZSBvZiB0aGlzLmVuZW1pZXMuZW5lbWllcykge1xuICAgICAgaWYgKCFlLmFsaXZlKSBjb250aW51ZTtcbiAgICAgIHRoaXMuZ2V0RW5lbXlBaW1Qb2ludChlLCBhaW1QdCk7XG4gICAgICB0b0Uuc3ViVmVjdG9ycyhhaW1QdCwgbXV6emxlKTtcbiAgICAgIGNvbnN0IGRpc3QgPSB0b0UubGVuZ3RoKCk7XG4gICAgICBpZiAoZGlzdCA+IDk2IHx8IGRpc3QgPCAxLjIpIGNvbnRpbnVlO1xuICAgICAgdG9FLmRpdmlkZVNjYWxhcihkaXN0KTtcbiAgICAgIGNvbnN0IGRvdCA9IHRvRS5kb3QoYmFycmVsRndkKTtcbiAgICAgIC8vIEdlbmVyb3VzIDNEIGFpbSBhc3Npc3QgY29uZSAofjE4XHUwMEIwKSwga2VlcGluZyBncm91bmQgc2hvdHMgZWZmb3J0bGVzcyB3aGlsZSBhbGxvd2luZyBhaXIgaGl0c1xuICAgICAgY29uc3QgdGhyZXNob2xkID0gZS5pc0ZseWluZyA/IDAuOTQ1IDogdGhpcy50YW5rLmJhcnJlbFBpdGNoIDwgMC4xNCA/IDAuOTQgOiAwLjk1NTtcbiAgICAgIGlmIChkb3QgPiB0aHJlc2hvbGQpIHtcbiAgICAgICAgY29uc3QgbWV0cmljID0gZGlzdCAqICgxLjIgLSBkb3QpO1xuICAgICAgICBpZiAobWV0cmljIDwgYmVzdFNjb3JlKSB7XG4gICAgICAgICAgYmVzdFNjb3JlID0gbWV0cmljO1xuICAgICAgICAgIGJlc3QgPSBlO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBiZXN0O1xuICB9XG5cbiAgcHJpdmF0ZSBmaXJlTWFpbkNhbm5vbigpOiB2b2lkIHtcbiAgICBjb25zdCBjb29sZG93bnM6IFJlY29yZDxXZWFwb25UaWVyLCBudW1iZXI+ID0ge1xuICAgICAgc2hpbWVqaTogMC4xNyxcbiAgICAgIGVyaW5naTogMC4yOCxcbiAgICAgIG1hdHN1dGFrZTogMC40NCxcbiAgICAgIGdpYW50X21hdHN1dGFrZTogMC4zNixcbiAgICB9O1xuICAgIHRoaXMuZmlyZUNvb2xkb3duID0gY29vbGRvd25zW3RoaXMud2VhcG9uVGllcl07XG4gICAgdGhpcy5tdXNocm9vbXNDb25zdW1lZCsrO1xuXG4gICAgY29uc3QgbXV6emxlID0gdGhpcy50YW5rLmdldE11enpsZVdvcmxkUG9zaXRpb24obmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgY29uc3QgZGlyID0gdGhpcy50YW5rLmdldEJhcnJlbEZvcndhcmQobmV3IFRIUkVFLlZlY3RvcjMoKSk7XG5cbiAgICAvLyBJZiBhaW1pbmcgZGlyZWN0bHkgYXQgYSBib3NzLCBsZXQgcGxheWVyIGFpbSBhdCBpbmRpdmlkdWFsIHBhcnRzIHdpdGhvdXQgc25hcHBpbmcgYXdheSB0byBjb3JlXG4gICAgLy8gdW5sZXNzIG1hbnVhbGx5IGxvY2tlZC1vbiFcbiAgICBpZiAodGhpcy5sb2NrZWRUYXJnZXQpIHtcbiAgICAgIGNvbnN0IGlzRnJlZUFpbUJvc3MgPSB0aGlzLmxvY2tlZFRhcmdldC5raW5kID09PSAnYm9zc19jb3JwJyAmJiB0aGlzLm1hbnVhbExvY2tUYXJnZXQgPT09IG51bGw7XG4gICAgICBpZiAoIWlzRnJlZUFpbUJvc3MpIHtcbiAgICAgICAgY29uc3QgdGFyZ2V0UG9zID0gdGhpcy5nZXRFbmVteUFpbVBvaW50KHRoaXMubG9ja2VkVGFyZ2V0LCBuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICAgICAgZGlyLmNvcHkodGFyZ2V0UG9zKS5zdWIobXV6emxlKS5ub3JtYWxpemUoKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLndlYXBvbnMuc3Bhd25QbGF5ZXJTaG90KG11enpsZSwgZGlyLCB0aGlzLndlYXBvblRpZXIpO1xuICAgIHRoaXMudGFuay50cmlnZ2VyUmVjb2lsKHRoaXMud2VhcG9uVGllciA9PT0gJ2dpYW50X21hdHN1dGFrZScgPyAwLjYyIDogMC4zNSk7XG4gICAgdGhpcy5zZngucGxheUNhbm5vbih0aGlzLndlYXBvblRpZXIpO1xuICAgIGlmICh0aGlzLndlYXBvblRpZXIgPT09ICdnaWFudF9tYXRzdXRha2UnKSB7XG4gICAgICB0aGlzLmNhbWVyYVNoYWtlID0gTWF0aC5tYXgodGhpcy5jYW1lcmFTaGFrZSwgMC4zNSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkZXBsb3lSZWFyQm9tYigpOiB2b2lkIHtcbiAgICB0aGlzLmJvbWJDb29sZG93biA9IDMuMjtcbiAgICB0aGlzLm11c2hyb29tc0NvbnN1bWVkKys7XG4gICAgY29uc3Qgb3JpZ2luID0gdGhpcy50YW5rLmdldFJlYXJCb21iV29ybGRQb3NpdGlvbihuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICBjb25zdCByZWFyRGlyID0gbmV3IFRIUkVFLlZlY3RvcjMoTWF0aC5zaW4odGhpcy50YW5rLmh1bGxZYXcpLCAwLCBNYXRoLmNvcyh0aGlzLnRhbmsuaHVsbFlhdykpO1xuICAgIHRoaXMud2VhcG9ucy5zcGF3blJlYXJCb21iKG9yaWdpbiwgcmVhckRpcik7XG4gICAgdGhpcy5zZngucGxheUJvbWJEZXBsb3koKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlRW5va2lHYXRsaW5nKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICAvLyBJbmRlcGVuZGVudCBhdXRvLXRhcmdldGluZyBhbnRpLWFpciBFbm9raSBHYXRsaW5nIGZvciBoZWxpY29wdGVycyAmIFVGT3Mgd2l0aGluIDU2bVxuICAgIGxldCBuZWFyZXN0Rmx5ZXI6IEVuZW15RW50aXR5IHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3REID0gNTY7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcy5lbmVtaWVzKSB7XG4gICAgICBpZiAoIWUuYWxpdmUgfHwgIWUuaXNGbHlpbmcpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZCA9IGUucG9zLmRpc3RhbmNlVG8odGhpcy50YW5rLnBvc2l0aW9uKTtcbiAgICAgIGlmIChkIDwgYmVzdEQpIHtcbiAgICAgICAgYmVzdEQgPSBkO1xuICAgICAgICBuZWFyZXN0Rmx5ZXIgPSBlO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMudGFuay5haW1Fbm9raUF0KG5lYXJlc3RGbHllciA/IG5lYXJlc3RGbHllci5wb3MgOiBudWxsLCBkdCk7XG5cbiAgICBpZiAobmVhcmVzdEZseWVyICYmIHRoaXMuZW5va2lDb29sZG93biA8PSAwKSB7XG4gICAgICB0aGlzLmVub2tpQ29vbGRvd24gPSAwLjEyO1xuICAgICAgY29uc3Qgb3JpZ2luID0gdGhpcy50YW5rLmdldEVub2tpV29ybGRQb3NpdGlvbihuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICAgIGNvbnN0IGRpciA9IG5lYXJlc3RGbHllci5wb3MuY2xvbmUoKS5zdWIob3JpZ2luKS5ub3JtYWxpemUoKTtcbiAgICAgIHRoaXMud2VhcG9ucy5zcGF3blBsYXllclNob3Qob3JpZ2luLCBkaXIsICdlbm9raScpO1xuICAgICAgdGhpcy5zZngucGxheUVub2tpU2hvdCgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb25Cb3NzUGFydERlc3Ryb3llZChwYXJ0OiBCb3NzUGFydE5hbWUpOiB2b2lkIHtcbiAgICB0aGlzLnNmeC5wbGF5UGFydEJyZWFrKCk7XG4gICAgdGhpcy5jYW1lcmFTaGFrZSA9IE1hdGgubWF4KHRoaXMuY2FtZXJhU2hha2UsIDAuODUpO1xuICAgIGlmIChwYXJ0ID09PSAnbGVmdF9hcm0nKSB7XG4gICAgICB0aGlzLnNjb3JlICs9IDUwMDtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KCdcdTVERTZcdTgxNTVcdTc4MzRcdTU4Q0FcdUZGMDFcdTZCNjZcdTg4QzVcdTMwNENcdTVGMzFcdTRGNTNcdTUzMTZcdUZGMDEnLCBmYWxzZSk7XG4gICAgfSBlbHNlIGlmIChwYXJ0ID09PSAncmlnaHRfYXJtJykge1xuICAgICAgdGhpcy5zY29yZSArPSA1MDA7XG4gICAgICB0aGlzLnNob3dUb2FzdCgnXHU1M0YzXHU4MTU1XHU3ODM0XHU1OENBXHVGRjAxXHU2QjY2XHU4OEM1XHUzMDRDXHU1RjMxXHU0RjUzXHU1MzE2XHVGRjAxJywgZmFsc2UpO1xuICAgIH0gZWxzZSBpZiAocGFydCA9PT0gJ2xlZ3MnKSB7XG4gICAgICB0aGlzLnNjb3JlICs9IDYwMDtcbiAgICAgIHRoaXMuc2hvd1RvYXN0KCdcdTgxMUFcdTkwRThcdTc4MzRcdTU4Q0FcdUZGMDFcdTZCNjlcdTg4NENcdTkwMUZcdTVFQTZcdTMwNENcdTU5MjdcdTVFNDVcdTRGNEVcdTRFMEJcdUZGMDEnLCBmYWxzZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVQcm9qZWN0aWxlcyhkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMud2VhcG9ucy5wbGF5ZXJQcm9qZWN0aWxlcykge1xuICAgICAgaWYgKCFwLmFjdGl2ZSkgY29udGludWU7XG4gICAgICBwLmFnZSArPSBkdDtcbiAgICAgIGlmIChwLmFnZSA+PSBwLm1heEFnZSkge1xuICAgICAgICBwLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cbiAgICAgIHAucG9zLmFkZFNjYWxlZFZlY3RvcihwLnZlbCwgZHQpO1xuICAgICAgcC5tZXNoLnBvc2l0aW9uLmNvcHkocC5wb3MpO1xuICAgICAgaWYgKHAudGllciAhPT0gJ2Vub2tpJykge1xuICAgICAgICBwLm1lc2gucm90YXRpb24ueiArPSBkdCAqIDk7XG4gICAgICB9XG5cbiAgICAgIGxldCBleHBsb2RlZCA9IGZhbHNlO1xuXG4gICAgICBpZiAocC5wb3MueSA8PSAwLjIpIHtcbiAgICAgICAgZXhwbG9kZWQgPSB0cnVlO1xuICAgICAgfVxuXG4gICAgICAvLyBFbmVteSBjb2xsaXNpb24gKHdpdGggcGVyLXBhcnQgM0QgaGl0Ym94ZXMgZm9yIFdhdmUgNSBCaXBlZGFsIEJvc3MhKVxuICAgICAgaWYgKCFleHBsb2RlZCkge1xuICAgICAgICBjb25zdCBleHRyYVIgPSBwLnRpZXIgPT09ICdnaWFudF9tYXRzdXRha2UnID8gMi4xIDogcC50aWVyID09PSAnZW5va2knID8gMC44IDogMS4wNTtcbiAgICAgICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcy5lbmVtaWVzKSB7XG4gICAgICAgICAgaWYgKCFlLmFsaXZlIHx8IHAuaGl0SWRzLmhhcyhlLmlkKSkgY29udGludWU7XG5cbiAgICAgICAgICBpZiAoZS5raW5kID09PSAnYm9zc19jb3JwJyAmJiBlLmJvc3NQYXJ0cykge1xuICAgICAgICAgICAgY29uc3QgaGl0UGFydCA9IHRoaXMuZW5lbWllcy5maW5kSGl0Qm9zc1BhcnQoZSwgcC5wb3MsIGV4dHJhUik7XG4gICAgICAgICAgICBpZiAoaGl0UGFydCkge1xuICAgICAgICAgICAgICBwLmhpdElkcy5hZGQoZS5pZCk7XG4gICAgICAgICAgICAgIGNvbnN0IHJlcyA9IHRoaXMuZW5lbWllcy5kYW1hZ2VFbmVteShlLCBwLmRhbWFnZSwgcC5wb3MsIHRoaXMuZGVzdHJ1Y3Rpb24sIGhpdFBhcnQpO1xuICAgICAgICAgICAgICB0aGlzLnNmeC5wbGF5Vm94ZWxTaGF0dGVyKHAudGllciA9PT0gJ2dpYW50X21hdHN1dGFrZScgPyAxLjUgOiAxLjA1KTtcbiAgICAgICAgICAgICAgaWYgKHJlcy5kZXN0cm95ZWRQYXJ0ICYmIHJlcy5kZXN0cm95ZWRQYXJ0ICE9PSAnY29yZScpIHtcbiAgICAgICAgICAgICAgICB0aGlzLm9uQm9zc1BhcnREZXN0cm95ZWQocmVzLmRlc3Ryb3llZFBhcnQpO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgIGlmIChyZXMua2lsbGVkKSB0aGlzLm9uRW5lbXlLaWxsZWQoZSk7XG4gICAgICAgICAgICAgIGlmICghcC5waWVyY2luZykge1xuICAgICAgICAgICAgICAgIGV4cGxvZGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgICBjb25zdCBleSA9IGUuaXNGbHlpbmcgPyBlLnBvcy55IDogZS5oZWlnaHQgKiAwLjU7XG4gICAgICAgICAgICBjb25zdCBhaXJCb251cyA9IGUuaXNGbHlpbmcgJiYgcC50aWVyICE9PSAnZW5va2knID8gMC41NSA6IDA7XG4gICAgICAgICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChwLnBvcy54IC0gZS5wb3MueCwgcC5wb3MueSAtIGV5LCBwLnBvcy56IC0gZS5wb3Mueik7XG4gICAgICAgICAgICBpZiAoZCA8PSBlLnJhZGl1cyArIGV4dHJhUiArIGFpckJvbnVzKSB7XG4gICAgICAgICAgICAgIHAuaGl0SWRzLmFkZChlLmlkKTtcbiAgICAgICAgICAgICAgY29uc3QgcmVzID0gdGhpcy5lbmVtaWVzLmRhbWFnZUVuZW15KGUsIHAuZGFtYWdlLCBwLnBvcywgdGhpcy5kZXN0cnVjdGlvbik7XG4gICAgICAgICAgICAgIHRoaXMuc2Z4LnBsYXlWb3hlbFNoYXR0ZXIocC50aWVyID09PSAnZ2lhbnRfbWF0c3V0YWtlJyA/IDEuNSA6IDEuMCk7XG4gICAgICAgICAgICAgIGlmIChyZXMua2lsbGVkKSB0aGlzLm9uRW5lbXlLaWxsZWQoZSk7XG4gICAgICAgICAgICAgIGlmICghcC5waWVyY2luZykge1xuICAgICAgICAgICAgICAgIGV4cGxvZGVkID0gdHJ1ZTtcbiAgICAgICAgICAgICAgICBicmVhaztcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBEZXN0cnVjdGlibGUgZW52aXJvbm1lbnQgY29sbGlzaW9uICh0cmVlcywgcm9ja3MsIGNhYmlucylcbiAgICAgIGlmICghZXhwbG9kZWQgJiYgcC50aWVyICE9PSAnZW5va2knKSB7XG4gICAgICAgIGNvbnN0IHByb3BSZXMgPSB0aGlzLndvcmxkLmRhbWFnZVByb3BzQXQocC5wb3MsIHAucGllcmNpbmcgPyAxLjQgOiAxLjE1LCB0aGlzLmRlc3RydWN0aW9uKTtcbiAgICAgICAgaWYgKHByb3BSZXMuaGl0QW55KSB7XG4gICAgICAgICAgdGhpcy5zZngucGxheVZveGVsU2hhdHRlcigxLjApO1xuICAgICAgICAgIGlmIChwcm9wUmVzLmRlc3Ryb3llZFRyZWUpIHRoaXMub25QbGF5ZXJNaXNmaXJlVHJlZSgpO1xuICAgICAgICAgIGlmICghcC5waWVyY2luZykgZXhwbG9kZWQgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChleHBsb2RlZCkge1xuICAgICAgICBwLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICBpZiAocC5ibGFzdFJhZGl1cyA+IDIuMikge1xuICAgICAgICAgIHRoaXMuYXBwbHlTcGxhc2hEYW1hZ2UocC5wb3MsIHAuYmxhc3RSYWRpdXMsIHAuZGFtYWdlICogMC43MiwgcC5oaXRJZHMsIHRydWUpO1xuICAgICAgICAgIHRoaXMuZGVzdHJ1Y3Rpb24uc3Bhd25TaG9ja3dhdmUoXG4gICAgICAgICAgICBwLnBvcy54LFxuICAgICAgICAgICAgTWF0aC5tYXgoMC4yOCwgcC5wb3MueSksXG4gICAgICAgICAgICBwLnBvcy56LFxuICAgICAgICAgICAgcC5ibGFzdFJhZGl1cyxcbiAgICAgICAgICAgIHAudGllciA9PT0gJ2dpYW50X21hdHN1dGFrZScgPyAweGZmYWEwMCA6IDB4ZmZkMTVjLFxuICAgICAgICAgICk7XG4gICAgICAgICAgdGhpcy5kZXN0cnVjdGlvbi5zcGF3bkJ1cnN0KFxuICAgICAgICAgICAgcC5wb3MsXG4gICAgICAgICAgICBbMHhmZmQxNWMsIDB4ZmY3YjI5LCAweGZmZjNiMCwgMHg4YzRhMWNdLFxuICAgICAgICAgICAgcC50aWVyID09PSAnZ2lhbnRfbWF0c3V0YWtlJyA/IDI4IDogMTQsXG4gICAgICAgICAgICBbMC4zNSwgMC43NV0sXG4gICAgICAgICAgICAxLjI1LFxuICAgICAgICAgICk7XG4gICAgICAgICAgaWYgKHAudGllciA9PT0gJ2dpYW50X21hdHN1dGFrZScpIHtcbiAgICAgICAgICAgIHRoaXMuY2FtZXJhU2hha2UgPSBNYXRoLm1heCh0aGlzLmNhbWVyYVNoYWtlLCAwLjY1KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBFbmVteSBib2x0cyBoaXR0aW5nIHBsYXllclxuICAgIGZvciAoY29uc3QgZWIgb2YgdGhpcy53ZWFwb25zLmVuZW15Qm9sdHMpIHtcbiAgICAgIGlmICghZWIuYWN0aXZlKSBjb250aW51ZTtcbiAgICAgIGViLmFnZSArPSBkdDtcbiAgICAgIGlmIChlYi5hZ2UgPj0gZWIubWF4QWdlIHx8IGViLnBvcy55IDw9IDAuMTUpIHtcbiAgICAgICAgZWIuYWN0aXZlID0gZmFsc2U7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgZWIucG9zLmFkZFNjYWxlZFZlY3RvcihlYi52ZWwsIGR0KTtcbiAgICAgIGViLm1lc2gucG9zaXRpb24uY29weShlYi5wb3MpO1xuXG4gICAgICBjb25zdCBkcCA9IE1hdGguaHlwb3QoZWIucG9zLnggLSB0aGlzLnRhbmsucG9zaXRpb24ueCwgZWIucG9zLnogLSB0aGlzLnRhbmsucG9zaXRpb24ueik7XG4gICAgICBpZiAoZHAgPCAyLjI1ICYmIGViLnBvcy55IDwgMy4wKSB7XG4gICAgICAgIGViLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLmRhbWFnZVBsYXllcihlYi5kYW1hZ2UpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMud2VhcG9ucy5jbGVhbnVwSW5hY3RpdmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUmVhckJvbWJzKGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy53ZWFwb25zLnJlYXJCb21icykge1xuICAgICAgaWYgKCFiLmFjdGl2ZSkgY29udGludWU7XG4gICAgICBiLmFnZSArPSBkdDtcbiAgICAgIGIudmVsLnkgLT0gMjQgKiBkdDtcbiAgICAgIGIucG9zLmFkZFNjYWxlZFZlY3RvcihiLnZlbCwgZHQpO1xuICAgICAgaWYgKGIucG9zLnkgPCAwLjI1KSB7XG4gICAgICAgIGIucG9zLnkgPSAwLjI1O1xuICAgICAgICBiLnZlbC5zZXQoYi52ZWwueCAqIDAuNCwgMCwgYi52ZWwueiAqIDAuNCk7XG4gICAgICB9XG4gICAgICBiLm1lc2gucG9zaXRpb24uY29weShiLnBvcyk7XG4gICAgICBjb25zdCBwdWxzZSA9IDEgKyBNYXRoLnNpbihiLmFnZSAqIDI2KSAqIDAuMTY7XG4gICAgICBiLm1lc2guc2NhbGUuc2V0KHB1bHNlLCBwdWxzZSwgcHVsc2UpO1xuXG4gICAgICBsZXQgdHJpZ2dlciA9IGIuYWdlID49IGIuZnVzZTtcbiAgICAgIGlmICghdHJpZ2dlcikge1xuICAgICAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzLmVuZW1pZXMpIHtcbiAgICAgICAgICBpZiAoIWUuYWxpdmUgfHwgZS5pc0ZseWluZykgY29udGludWU7XG4gICAgICAgICAgaWYgKE1hdGguaHlwb3QoZS5wb3MueCAtIGIucG9zLngsIGUucG9zLnogLSBiLnBvcy56KSA8IGUucmFkaXVzICsgMi40KSB7XG4gICAgICAgICAgICB0cmlnZ2VyID0gdHJ1ZTtcbiAgICAgICAgICAgIGJyZWFrO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICBpZiAodHJpZ2dlcikge1xuICAgICAgICBiLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLnNmeC5wbGF5Qm9tYkV4cGxvZGUoKTtcbiAgICAgICAgdGhpcy5jYW1lcmFTaGFrZSA9IE1hdGgubWF4KHRoaXMuY2FtZXJhU2hha2UsIDAuNzIpO1xuICAgICAgICB0aGlzLmRlc3RydWN0aW9uLnNwYXduU2hvY2t3YXZlKGIucG9zLngsIDAuMywgYi5wb3MueiwgMTEuNSwgMHhmZjRkNWEpO1xuICAgICAgICB0aGlzLmRlc3RydWN0aW9uLnNwYXduQnVyc3QoXG4gICAgICAgICAgYi5wb3MsXG4gICAgICAgICAgWzB4ZmY0ZDVhLCAweGZmZDE2NiwgMHhmZmY4ZGMsIDB4ZmY4ODAwXSxcbiAgICAgICAgICAzMixcbiAgICAgICAgICBbMC4zNSwgMC44NV0sXG4gICAgICAgICAgMS40LFxuICAgICAgICApO1xuICAgICAgICB0aGlzLmFwcGx5U3BsYXNoRGFtYWdlKGIucG9zLCAxMC41LCA4NSwgbmV3IFNldCgpLCB0cnVlKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFwcGx5U3BsYXNoRGFtYWdlKFxuICAgIGNlbnRlcjogVEhSRUUuVmVjdG9yMyxcbiAgICByYWRpdXM6IG51bWJlcixcbiAgICBkYW1hZ2U6IG51bWJlcixcbiAgICBhbHJlYWR5SGl0OiBTZXQ8bnVtYmVyPixcbiAgICBpc1BsYXllclNvdXJjZTogYm9vbGVhbixcbiAgKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcy5lbmVtaWVzKSB7XG4gICAgICBpZiAoIWUuYWxpdmUgfHwgYWxyZWFkeUhpdC5oYXMoZS5pZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZXkgPSBlLmlzRmx5aW5nID8gZS5wb3MueSA6IGUuaGVpZ2h0ICogMC40NTtcbiAgICAgIGNvbnN0IGQgPSBNYXRoLmh5cG90KGUucG9zLnggLSBjZW50ZXIueCwgZXkgLSBjZW50ZXIueSwgZS5wb3MueiAtIGNlbnRlci56KTtcbiAgICAgIGlmIChkIDw9IHJhZGl1cyArIGUucmFkaXVzKSB7XG4gICAgICAgIGNvbnN0IHJlcyA9IHRoaXMuZW5lbWllcy5kYW1hZ2VFbmVteShlLCBkYW1hZ2UsIGNlbnRlciwgdGhpcy5kZXN0cnVjdGlvbik7XG4gICAgICAgIGlmIChyZXMuZGVzdHJveWVkUGFydCAmJiByZXMuZGVzdHJveWVkUGFydCAhPT0gJ2NvcmUnKSB7XG4gICAgICAgICAgdGhpcy5vbkJvc3NQYXJ0RGVzdHJveWVkKHJlcy5kZXN0cm95ZWRQYXJ0KTtcbiAgICAgICAgfVxuICAgICAgICBpZiAocmVzLmtpbGxlZCkgdGhpcy5vbkVuZW15S2lsbGVkKGUpO1xuICAgICAgfVxuICAgIH1cbiAgICBjb25zdCBwcm9wUmVzID0gdGhpcy53b3JsZC5kYW1hZ2VQcm9wc0F0KGNlbnRlciwgcmFkaXVzICogMC43OCwgdGhpcy5kZXN0cnVjdGlvbik7XG4gICAgaWYgKHByb3BSZXMuZGVzdHJveWVkVHJlZSAmJiBpc1BsYXllclNvdXJjZSkge1xuICAgICAgdGhpcy5vblBsYXllck1pc2ZpcmVUcmVlKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVTcG9yZU9yYnMoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGZvciAoY29uc3QgcyBvZiB0aGlzLndlYXBvbnMuc3BvcmVPcmJzKSB7XG4gICAgICBpZiAoIXMuYWN0aXZlKSBjb250aW51ZTtcbiAgICAgIHMuYWdlICs9IGR0O1xuICAgICAgcy52ZWwueSAtPSAxNiAqIGR0O1xuICAgICAgcy5wb3MuYWRkU2NhbGVkVmVjdG9yKHMudmVsLCBkdCk7XG4gICAgICBpZiAocy5wb3MueSA8IDEuMSkge1xuICAgICAgICBzLnBvcy55ID0gMS4xO1xuICAgICAgICBzLnZlbC55ID0gMDtcbiAgICAgICAgcy52ZWwueCAqPSAwLjk7XG4gICAgICAgIHMudmVsLnogKj0gMC45O1xuICAgICAgfVxuXG4gICAgICBjb25zdCBkeCA9IHRoaXMudGFuay5wb3NpdGlvbi54IC0gcy5wb3MueDtcbiAgICAgIGNvbnN0IGR6ID0gdGhpcy50YW5rLnBvc2l0aW9uLnogLSBzLnBvcy56O1xuICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR6KTtcbiAgICAgIGlmIChkaXN0IDwgMjApIHtcbiAgICAgICAgY29uc3QgcHVsbCA9IDMwICogZHQ7XG4gICAgICAgIHMucG9zLnggKz0gKGR4IC8gKGRpc3QgfHwgMSkpICogcHVsbDtcbiAgICAgICAgcy5wb3MueiArPSAoZHogLyAoZGlzdCB8fCAxKSkgKiBwdWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3QgPCAyLjYgfHwgcy5hZ2UgPiAxMikge1xuICAgICAgICBzLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICBpZiAoZGlzdCA8IDIuNikge1xuICAgICAgICAgIHRoaXMuYWRkU3BvcmUocy52YWx1ZSk7XG4gICAgICAgICAgdGhpcy5zZngucGxheVNwb3JlUGlja3VwKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHMubWVzaC5wb3NpdGlvbi5zZXQocy5wb3MueCwgcy5wb3MueSArIE1hdGguc2luKHMuYWdlICogNikgKiAwLjI1LCBzLnBvcy56KTtcbiAgICAgIHMubWVzaC5yb3RhdGlvbi55ICs9IGR0ICogNC41O1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgb25FbmVteUtpbGxlZChlbmVteTogRW5lbXlFbnRpdHkpOiB2b2lkIHtcbiAgICB0aGlzLmRlZmVhdGVkRW5lbWllcysrO1xuICAgIHRoaXMuc2NvcmUgKz0gZW5lbXkuc2NvcmVWYWx1ZTtcbiAgICB0aGlzLnNmeC5wbGF5RW5lbXlFeHBsb2RlKGVuZW15LmtpbmQgPT09ICdib3NzX2NvcnAnKTtcbiAgICBpZiAoZW5lbXkua2luZCA9PT0gJ2Jvc3NfY29ycCcpIHtcbiAgICAgIHRoaXMuY2FtZXJhU2hha2UgPSAxLjE1O1xuICAgIH1cbiAgICB0aGlzLmFkZFNwb3JlKE1hdGgucm91bmQoZW5lbXkuc3BvcmVWYWx1ZSAqIDAuNTUpKTtcbiAgICB0aGlzLndlYXBvbnMuc3Bhd25TcG9yZU9yYihlbmVteS5wb3MsIE1hdGgucm91bmQoZW5lbXkuc3BvcmVWYWx1ZSAqIDAuNjUpKTtcblxuICAgIGlmICh0aGlzLm1hbnVhbExvY2tUYXJnZXQgPT09IGVuZW15KSB7XG4gICAgICB0aGlzLm1hbnVhbExvY2tUYXJnZXQgPSB0aGlzLmZpbmROZWFyZXN0RW5lbXkoZW5lbXkuaWQpO1xuICAgICAgdGhpcy5zeW5jTG9ja09uQnV0dG9uKCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBvblBsYXllck1pc2ZpcmVUcmVlKCk6IHZvaWQge1xuICAgIHRoaXMuc2Z4LnBsYXlUcmVlRmFsbCgpO1xuICAgIGlmICh0aGlzLm1pc2ZpcmVUb2FzdENvb2xkb3duIDw9IDApIHtcbiAgICAgIHRoaXMubWlzZmlyZVRvYXN0Q29vbGRvd24gPSAyLjg7XG4gICAgICB0aGlzLnNob3dUb2FzdCgnXHUzMDQyXHUzMDYzXHVGRjAxXHU2NzI4XHUzMDZCXHU1RjUzXHUzMDVGXHUzMDhBXHUzMDdFXHUzMDU3XHUzMDVGXHVGRjAxXHU2OEVFXHU2Nzk3XHU0RkREXHU4Qjc3XHU3Mzg3XHUzMEMwXHUzMEE2XHUzMEYzXHVGRjAxJywgdHJ1ZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkYW1hZ2VQbGF5ZXIoYW1vdW50OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMudGFuay5ocCA9IE1hdGgubWF4KDAsIHRoaXMudGFuay5ocCAtIGFtb3VudCk7XG4gICAgdGhpcy50YW5rLnRyaWdnZXJIaXRGbGFzaCgpO1xuICAgIHRoaXMuY2FtZXJhU2hha2UgPSBNYXRoLm1heCh0aGlzLmNhbWVyYVNoYWtlLCAwLjQyKTtcbiAgICB0aGlzLnNmeC5wbGF5UGxheWVySGl0KCk7XG5cbiAgICBpZiAodGhpcy50YW5rLmhwIDw9IDApIHtcbiAgICAgIHRoaXMuZGVzdHJ1Y3Rpb24uc3Bhd25CdXJzdChcbiAgICAgICAgdGhpcy50YW5rLnBvc2l0aW9uLmNsb25lKCkuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKDAsIDEuNCwgMCkpLFxuICAgICAgICBbMHhiOTdlNDgsIDB4MWQ0NTI4LCAweGU4M2IzYiwgMHhmZmU0NGRdLFxuICAgICAgICAzNCxcbiAgICAgICAgWzAuMzUsIDAuOF0sXG4gICAgICAgIDEuMjUsXG4gICAgICApO1xuICAgICAgdGhpcy5zZngucGxheUVuZW15RXhwbG9kZShmYWxzZSk7XG4gICAgICB0aGlzLmZpbmlzaFJ1bihmYWxzZSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDaGFzZUNhbWVyYShkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgLy8gU3luY2hyb25pemUgY2hhc2UgY2FtZXJhIHBpdGNoIHdpdGggYmFycmVsIGVsZXZhdGlvbiAoMFx1MDBCMC4uNjBcdTAwQjApIHNvIGFpcmJvcm5lIGVuZW1pZXMgc3RheSBjbGVhbmx5IGZyYW1lZCFcbiAgICBjb25zdCBwaXRjaFJhdGlvID0gdGhpcy50YW5rLmJhcnJlbFBpdGNoIC8gTUFYX0JBUlJFTF9QSVRDSDsgLy8gMC4uMVxuICAgIGNvbnN0IGJhc2VEaXN0ID0gdGhpcy5jYW1lcmEuYXNwZWN0IDwgMSA/IDE0LjUgOiAxMi4yO1xuICAgIGNvbnN0IGJhc2VIZWlnaHQgPSB0aGlzLmNhbWVyYS5hc3BlY3QgPCAxID8gOC4yIDogNi42O1xuXG4gICAgY29uc3QgZGlzdEJhY2sgPSBiYXNlRGlzdCAtIHBpdGNoUmF0aW8gKiAxLjY7XG4gICAgY29uc3QgaGVpZ2h0ID0gTWF0aC5tYXgoMi42LCBiYXNlSGVpZ2h0IC0gcGl0Y2hSYXRpbyAqIDMuNSk7XG5cbiAgICBjb25zdCBiYWNrWCA9IE1hdGguc2luKHRoaXMudGFuay50dXJyZXRZYXcpO1xuICAgIGNvbnN0IGJhY2taID0gTWF0aC5jb3ModGhpcy50YW5rLnR1cnJldFlhdyk7XG5cbiAgICBjb25zdCBkZXNpcmVkUG9zID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICB0aGlzLnRhbmsucG9zaXRpb24ueCArIGJhY2tYICogZGlzdEJhY2ssXG4gICAgICBoZWlnaHQsXG4gICAgICB0aGlzLnRhbmsucG9zaXRpb24ueiArIGJhY2taICogZGlzdEJhY2ssXG4gICAgKTtcblxuICAgIGNvbnN0IGJhcnJlbEZ3ZCA9IHRoaXMudGFuay5nZXRCYXJyZWxGb3J3YXJkKG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgIGNvbnN0IGxvb2tEaXN0ID0gMTguMCArIHBpdGNoUmF0aW8gKiAxNC4wO1xuICAgIGNvbnN0IGRlc2lyZWRMb29rID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICB0aGlzLnRhbmsucG9zaXRpb24ueCArIGJhcnJlbEZ3ZC54ICogbG9va0Rpc3QsXG4gICAgICAyLjE1ICsgYmFycmVsRndkLnkgKiBsb29rRGlzdCxcbiAgICAgIHRoaXMudGFuay5wb3NpdGlvbi56ICsgYmFycmVsRndkLnogKiBsb29rRGlzdCxcbiAgICApO1xuXG4gICAgY29uc3Qgc21vb3RoID0gMSAtIE1hdGguZXhwKC04LjAgKiBkdCk7XG4gICAgdGhpcy5jYW1Qb3MubGVycChkZXNpcmVkUG9zLCBzbW9vdGgpO1xuICAgIHRoaXMuY2FtTG9vay5sZXJwKGRlc2lyZWRMb29rLCBzbW9vdGgpO1xuXG4gICAgY29uc3Qgc3ggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiB0aGlzLmNhbWVyYVNoYWtlICogMC43O1xuICAgIGNvbnN0IHN5ID0gKE1hdGgucmFuZG9tKCkgLSAwLjUpICogdGhpcy5jYW1lcmFTaGFrZSAqIDAuNTtcbiAgICB0aGlzLmNhbWVyYS5wb3NpdGlvbi5zZXQodGhpcy5jYW1Qb3MueCArIHN4LCB0aGlzLmNhbVBvcy55ICsgc3ksIHRoaXMuY2FtUG9zLnopO1xuICAgIHRoaXMuY2FtZXJhLmxvb2tBdCh0aGlzLmNhbUxvb2spO1xuXG4gICAgdGhpcy53b3JsZC51cGRhdGVDYW1lcmFPY2NsdXNpb24odGhpcy5jYW1lcmEucG9zaXRpb24sIHRoaXMudGFuay5wb3NpdGlvbik7XG4gIH1cblxuICAvKipcbiAgICogUHJvamVjdHMgdGhlIGV4YWN0IDNEIGJhcnJlbCBhaW0gbGluZSBvbnRvIHRoZSBzY3JlZW4gc28gdGhlIHJldGljbGUgaXMgc3luY2hyb25pemVkXG4gICAqIHdpdGggYmFycmVsIG11enpsZSwgZWxldmF0aW9uIHBpdGNoLCBhbmQgM0QgcHJvamVjdGlsZSB0cmFqZWN0b3J5IVxuICAgKi9cbiAgcHJpdmF0ZSB1cGRhdGVSZXRpY2xlUG9zaXRpb24oKTogdm9pZCB7XG4gICAgY29uc3QgbXV6emxlID0gdGhpcy50YW5rLmdldE11enpsZVdvcmxkUG9zaXRpb24obmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgY29uc3QgZndkID0gdGhpcy50YW5rLmdldEJhcnJlbEZvcndhcmQobmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgY29uc3QgYWltV29ybGQgPSBtdXp6bGUuYWRkU2NhbGVkVmVjdG9yKGZ3ZCwgNTIpO1xuICAgIGNvbnN0IHByb2ogPSBhaW1Xb3JsZC5wcm9qZWN0KHRoaXMuY2FtZXJhKTtcblxuICAgIGNvbnN0IHcgPSB3aW5kb3cuaW5uZXJXaWR0aDtcbiAgICBjb25zdCBoID0gd2luZG93LmlubmVySGVpZ2h0O1xuICAgIGlmIChwcm9qLnogPD0gMSkge1xuICAgICAgY29uc3QgcHggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKHByb2oueCAqIDAuNSArIDAuNSkgKiB3LCB3ICogMC4xOCwgdyAqIDAuODIpO1xuICAgICAgY29uc3QgcHkgPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoKC1wcm9qLnkgKiAwLjUgKyAwLjUpICogaCwgaCAqIDAuMTQsIGggKiAwLjc2KTtcbiAgICAgIHRoaXMuZWxSZXRpY2xlLnN0eWxlLmxlZnQgPSBgJHtweC50b0ZpeGVkKDEpfXB4YDtcbiAgICAgIHRoaXMuZWxSZXRpY2xlLnN0eWxlLnRvcCA9IGAke3B5LnRvRml4ZWQoMSl9cHhgO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmVsUmV0aWNsZS5zdHlsZS5sZWZ0ID0gJzUwJSc7XG4gICAgICB0aGlzLmVsUmV0aWNsZS5zdHlsZS50b3AgPSAnNDYlJztcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUh1ZCgpOiB2b2lkIHtcbiAgICBjb25zdCBocFBjdCA9IE1hdGgubWF4KDAsIE1hdGgucm91bmQoKHRoaXMudGFuay5ocCAvIHRoaXMudGFuay5tYXhIcCkgKiAxMDApKTtcbiAgICB0aGlzLmVsSHBUZXh0LnRleHRDb250ZW50ID0gYCR7TWF0aC5jZWlsKHRoaXMudGFuay5ocCl9IC8gJHt0aGlzLnRhbmsubWF4SHB9YDtcbiAgICB0aGlzLmVsSHBGaWxsLnN0eWxlLndpZHRoID0gYCR7aHBQY3R9JWA7XG4gICAgdGhpcy5lbEhwRmlsbC5jbGFzc0xpc3QudG9nZ2xlKCdsb3cnLCBocFBjdCA8PSAzMCk7XG5cbiAgICBjb25zdCBmb3Jlc3RSYXRlID0gdGhpcy53b3JsZC5nZXRGb3Jlc3RSYXRlKCk7XG4gICAgdGhpcy5lbEZvcmVzdFRleHQudGV4dENvbnRlbnQgPSBgJHtmb3Jlc3RSYXRlfSVgO1xuICAgIHRoaXMuZWxGb3Jlc3RGaWxsLnN0eWxlLndpZHRoID0gYCR7Zm9yZXN0UmF0ZX0lYDtcbiAgICB0aGlzLmVsRm9yZXN0RmlsbC5jbGFzc0xpc3QudG9nZ2xlKCd3YXJuJywgZm9yZXN0UmF0ZSA+IDAgJiYgZm9yZXN0UmF0ZSA8PSA0NSk7XG4gICAgdGhpcy5lbEZvcmVzdEZpbGwuY2xhc3NMaXN0LnRvZ2dsZSgnemVybycsIGZvcmVzdFJhdGUgPT09IDApO1xuXG4gICAgdGhpcy5lbFdhdmVMYWJlbC50ZXh0Q29udGVudCA9IGBXQVZFICR7dGhpcy53YXZlfSAvICR7VE9UQUxfV0FWRVN9YDtcbiAgICB0aGlzLmVsRW5lbXlDb3VudC50ZXh0Q29udGVudCA9IGBcdTZCOEJcdTY1NzUgJHt0aGlzLmVuZW1pZXMuZ2V0QWxpdmVDb3VudCgpfWA7XG4gICAgdGhpcy5lbFNjb3JlVmFsLnRleHRDb250ZW50ID0gdGhpcy5zY29yZS50b0xvY2FsZVN0cmluZygpO1xuXG4gICAgY29uc3Qgd0luZm8gPSBXRUFQT05fTEFCRUxTW3RoaXMud2VhcG9uVGllcl07XG4gICAgdGhpcy5lbFdlYXBvbkxhYmVsLnRleHRDb250ZW50ID0gd0luZm8ubmFtZTtcbiAgICB0aGlzLmVsV2VhcG9uVGFnLnRleHRDb250ZW50ID0gd0luZm8udGFnO1xuICAgIHRoaXMuZWxXZWFwb25UYWcuY2xhc3NMaXN0LnRvZ2dsZSgnbWF4JywgdGhpcy53ZWFwb25UaWVyID09PSAnZ2lhbnRfbWF0c3V0YWtlJyk7XG4gICAgdGhpcy5lbFNwb3JlRmlsbC5zdHlsZS53aWR0aCA9IGAke01hdGgucm91bmQodGhpcy5zcG9yZSl9JWA7XG5cbiAgICB0aGlzLmVsQm9tYlN0YXR1cy50ZXh0Q29udGVudCA9XG4gICAgICB0aGlzLmJvbWJDb29sZG93biA+IDAgPyBgXHUzMERDXHUzMEUwOiAke3RoaXMuYm9tYkNvb2xkb3duLnRvRml4ZWQoMSl9XHU3OUQyYCA6ICdcdTMwRENcdTMwRTA6IFx1NkU5Nlx1NTA5OU9LJztcblxuICAgIGNvbnN0IHBpdGNoRGVnID0gTWF0aC5yb3VuZChUSFJFRS5NYXRoVXRpbHMucmFkVG9EZWcodGhpcy50YW5rLmJhcnJlbFBpdGNoKSk7XG4gICAgdGhpcy5lbEVsZXZhdGlvbkxhYmVsLnRleHRDb250ZW50ID0gYCR7cGl0Y2hEZWd9XHUwMEIwYDtcbiAgICB0aGlzLmVsUmV0aWNsZUFuZ2xlLnRleHRDb250ZW50ID0gYCR7cGl0Y2hEZWd9XHUwMEIwYDtcblxuICAgIGNvbnN0IGJvc3MgPSB0aGlzLmVuZW1pZXMuZ2V0Qm9zcygpO1xuICAgIGlmIChib3NzICYmIGJvc3MuYm9zc1BhcnRzKSB7XG4gICAgICB0aGlzLmVsQm9zc0JhcldyYXAuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICBjb25zdCBjb3JlID0gYm9zcy5ib3NzUGFydHMuY29yZTtcbiAgICAgIHRoaXMuZWxCb3NzSHBGaWxsLnN0eWxlLndpZHRoID0gYCR7TWF0aC5tYXgoMCwgKGNvcmUuaHAgLyBjb3JlLm1heEhwKSAqIDEwMCl9JWA7XG5cbiAgICAgIGNvbnN0IHNldENoaXAgPSAoZWw6IEhUTUxFbGVtZW50LCBsYWJlbDogc3RyaW5nLCBwYXJ0OiB7IGhwOiBudW1iZXI7IG1heEhwOiBudW1iZXI7IGRlc3Ryb3llZDogYm9vbGVhbiB9KSA9PiB7XG4gICAgICAgIGNvbnN0IHBjdCA9IE1hdGgubWF4KDAsIE1hdGgucm91bmQoKHBhcnQuaHAgLyBwYXJ0Lm1heEhwKSAqIDEwMCkpO1xuICAgICAgICBlbC50ZXh0Q29udGVudCA9IHBhcnQuZGVzdHJveWVkID8gYCR7bGFiZWx9IFx1NzgzNFx1NThDQWAgOiBgJHtsYWJlbH0gJHtwY3R9JWA7XG4gICAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ2Rlc3Ryb3llZCcsIHBhcnQuZGVzdHJveWVkKTtcbiAgICAgIH07XG4gICAgICBzZXRDaGlwKHRoaXMuZWxCb3NzUGFydExlZnQsICdcdTVERTZcdTgxNTUnLCBib3NzLmJvc3NQYXJ0cy5sZWZ0X2FybSk7XG4gICAgICBzZXRDaGlwKHRoaXMuZWxCb3NzUGFydFJpZ2h0LCAnXHU1M0YzXHU4MTU1JywgYm9zcy5ib3NzUGFydHMucmlnaHRfYXJtKTtcbiAgICAgIHNldENoaXAodGhpcy5lbEJvc3NQYXJ0TGVncywgJ1x1ODExQVx1OTBFOCcsIGJvc3MuYm9zc1BhcnRzLmxlZ3MpO1xuICAgICAgc2V0Q2hpcCh0aGlzLmVsQm9zc1BhcnRDb3JlLCAnXHUzMEIzXHUzMEEyJywgYm9zcy5ib3NzUGFydHMuY29yZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZWxCb3NzQmFyV3JhcC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZUxvY2tPbk1hcmtlcigpOiB2b2lkIHtcbiAgICBjb25zdCB0YXJnZXQgPSB0aGlzLm1hbnVhbExvY2tUYXJnZXQ7XG4gICAgaWYgKCF0YXJnZXQgfHwgIXRhcmdldC5hbGl2ZSB8fCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLmVsTG9ja09uTWFya2VyLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGNvbnN0IHdvcmxkQ2VudGVyID0gdGhpcy5nZXRFbmVteUFpbVBvaW50KHRhcmdldCwgbmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgY29uc3QgcHJvaiA9IHdvcmxkQ2VudGVyLmNsb25lKCkucHJvamVjdCh0aGlzLmNhbWVyYSk7XG4gICAgaWYgKHByb2oueiA+IDEgfHwgTWF0aC5hYnMocHJvai54KSA+IDEuMDUgfHwgTWF0aC5hYnMocHJvai55KSA+IDEuMDUpIHtcbiAgICAgIHRoaXMuZWxMb2NrT25NYXJrZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgY29uc3QgdyA9IHdpbmRvdy5pbm5lcldpZHRoO1xuICAgIGNvbnN0IGggPSB3aW5kb3cuaW5uZXJIZWlnaHQ7XG4gICAgY29uc3QgcHggPSAocHJvai54ICogMC41ICsgMC41KSAqIHc7XG4gICAgY29uc3QgcHkgPSAoLXByb2oueSAqIDAuNSArIDAuNSkgKiBoO1xuXG4gICAgY29uc3QgZGlzdCA9IE1hdGgubWF4KDQsIHRoaXMuY2FtZXJhLnBvc2l0aW9uLmRpc3RhbmNlVG8od29ybGRDZW50ZXIpKTtcbiAgICBjb25zdCBmb3ZSYWQgPSBUSFJFRS5NYXRoVXRpbHMuZGVnVG9SYWQodGhpcy5jYW1lcmEuZm92KTtcbiAgICBjb25zdCB3b3JsZFNpemUgPSBNYXRoLm1heCh0YXJnZXQucmFkaXVzICogMi4xLCB0YXJnZXQuaGVpZ2h0ICogMC45KTtcbiAgICBjb25zdCByYXdTaXplID0gKHdvcmxkU2l6ZSAvICgyICogZGlzdCAqIE1hdGgudGFuKGZvdlJhZCAqIDAuNSkpKSAqIGg7XG4gICAgY29uc3Qgc2l6ZSA9IE1hdGgucm91bmQoVEhSRUUuTWF0aFV0aWxzLmNsYW1wKHJhd1NpemUsIDU2LCAxNjgpKTtcblxuICAgIHRoaXMuZWxMb2NrT25NYXJrZXIuc3R5bGUubGVmdCA9IGAke3B4LnRvRml4ZWQoMSl9cHhgO1xuICAgIHRoaXMuZWxMb2NrT25NYXJrZXIuc3R5bGUudG9wID0gYCR7cHkudG9GaXhlZCgxKX1weGA7XG4gICAgdGhpcy5lbExvY2tPbk1hcmtlci5zdHlsZS53aWR0aCA9IGAke3NpemV9cHhgO1xuICAgIHRoaXMuZWxMb2NrT25NYXJrZXIuc3R5bGUuaGVpZ2h0ID0gYCR7c2l6ZX1weGA7XG4gICAgdGhpcy5lbExvY2tPbk1hcmtlci5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlT2Zmc2NyZWVuSW5kaWNhdG9ycygpOiB2b2lkIHtcbiAgICBjb25zdCB3ID0gd2luZG93LmlubmVyV2lkdGg7XG4gICAgY29uc3QgaCA9IHdpbmRvdy5pbm5lckhlaWdodDtcbiAgICBjb25zdCBwYWQgPSAzNDtcbiAgICBjb25zdCBwcm9qID0gbmV3IFRIUkVFLlZlY3RvcjMoKTtcblxuICAgIGxldCB1c2VkID0gMDtcbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzLmVuZW1pZXMpIHtcbiAgICAgIGlmICghZS5hbGl2ZSkgY29udGludWU7XG4gICAgICBwcm9qLnNldChlLnBvcy54LCBlLnBvcy55ICsgMS41LCBlLnBvcy56KS5wcm9qZWN0KHRoaXMuY2FtZXJhKTtcbiAgICAgIGNvbnN0IGlzQmVoaW5kID0gcHJvai56ID4gMTtcbiAgICAgIGNvbnN0IGluVmlldyA9ICFpc0JlaGluZCAmJiBNYXRoLmFicyhwcm9qLngpIDw9IDAuOTQgJiYgTWF0aC5hYnMocHJvai55KSA8PSAwLjkyO1xuICAgICAgaWYgKGluVmlldykgY29udGludWU7XG5cbiAgICAgIGxldCBzeCA9IHByb2oueDtcbiAgICAgIGxldCBzeSA9IHByb2oueTtcbiAgICAgIGlmIChpc0JlaGluZCkge1xuICAgICAgICBzeCA9IC1zeDtcbiAgICAgICAgc3kgPSAtc3k7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGFuZyA9IE1hdGguYXRhbjIoLXN5LCBzeCk7XG4gICAgICBjb25zdCBjb3MgPSBNYXRoLmNvcyhhbmcpO1xuICAgICAgY29uc3Qgc2luID0gTWF0aC5zaW4oYW5nKTtcbiAgICAgIGNvbnN0IGhhbGZXID0gdyAqIDAuNSAtIHBhZDtcbiAgICAgIGNvbnN0IGhhbGZIID0gaCAqIDAuNSAtIHBhZDtcbiAgICAgIGNvbnN0IHNjYWxlID0gTWF0aC5taW4oXG4gICAgICAgIE1hdGguYWJzKGNvcykgPiAwLjAwMSA/IGhhbGZXIC8gTWF0aC5hYnMoY29zKSA6IEluZmluaXR5LFxuICAgICAgICBNYXRoLmFicyhzaW4pID4gMC4wMDEgPyBoYWxmSCAvIE1hdGguYWJzKHNpbikgOiBJbmZpbml0eSxcbiAgICAgICk7XG4gICAgICBjb25zdCBweCA9IHcgKiAwLjUgKyBjb3MgKiBzY2FsZTtcbiAgICAgIGNvbnN0IHB5ID0gaCAqIDAuNSArIHNpbiAqIHNjYWxlO1xuXG4gICAgICBsZXQgZWwgPSB0aGlzLmluZGljYXRvclBvb2xbdXNlZF07XG4gICAgICBpZiAoIWVsKSB7XG4gICAgICAgIGVsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIGVsLmNsYXNzTmFtZSA9ICdlbmVteS1hcnJvdyc7XG4gICAgICAgIGNvbnN0IHRyaSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICB0cmkuY2xhc3NOYW1lID0gJ2VuZW15LWFycm93LXRyaSc7XG4gICAgICAgIGVsLmFwcGVuZENoaWxkKHRyaSk7XG4gICAgICAgIHRoaXMuZWxJbmRpY2F0b3JzLmFwcGVuZENoaWxkKGVsKTtcbiAgICAgICAgdGhpcy5pbmRpY2F0b3JQb29sLnB1c2goZWwpO1xuICAgICAgfVxuICAgICAgZWwuc3R5bGUuZGlzcGxheSA9ICdmbGV4JztcbiAgICAgIGVsLnN0eWxlLmxlZnQgPSBgJHtweC50b0ZpeGVkKDApfXB4YDtcbiAgICAgIGVsLnN0eWxlLnRvcCA9IGAke3B5LnRvRml4ZWQoMCl9cHhgO1xuICAgICAgZWwuc3R5bGUudHJhbnNmb3JtID0gYHJvdGF0ZSgkeyhhbmcgKyBNYXRoLlBJIC8gMikudG9GaXhlZCgyKX1yYWQpYDtcbiAgICAgIGVsLmNsYXNzTGlzdC50b2dnbGUoJ2ZseWluZycsIGUuaXNGbHlpbmcpO1xuICAgICAgZWwuY2xhc3NMaXN0LnRvZ2dsZSgnYm9zcycsIGUua2luZCA9PT0gJ2Jvc3NfY29ycCcpO1xuICAgICAgZWwuY2xhc3NMaXN0LnRvZ2dsZSgnbG9ja29uLXRhcmdldCcsIHRoaXMubWFudWFsTG9ja1RhcmdldCA9PT0gZSk7XG4gICAgICB1c2VkKys7XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHVzZWQ7IGkgPCB0aGlzLmluZGljYXRvclBvb2wubGVuZ3RoOyBpKyspIHtcbiAgICAgIHRoaXMuaW5kaWNhdG9yUG9vbFtpXS5zdHlsZS5kaXNwbGF5ID0gJ25vbmUnO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoUnVuKGlzVmljdG9yeTogYm9vbGVhbik6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnZpY3RvcnkgPSBpc1ZpY3Rvcnk7XG4gICAgdGhpcy5jbGVhck1hbnVhbExvY2soKTtcbiAgICB0aGlzLmlucHV0LnNldFRvdWNoVmlzaWJsZShmYWxzZSk7XG4gICAgdGhpcy5lbEN1dGluLmNsYXNzTGlzdC5yZW1vdmUoJ2FjdGl2ZScpO1xuXG4gICAgY29uc3QgZm9yZXN0UmF0ZSA9IHRoaXMud29ybGQuZ2V0Rm9yZXN0UmF0ZSgpO1xuICAgIGNvbnN0IGRlZmVhdFJhdGUgPVxuICAgICAgdGhpcy50b3RhbEVuZW1pZXNJblJ1biA+IDBcbiAgICAgICAgPyBNYXRoLm1pbigxMDAsIE1hdGgucm91bmQoKHRoaXMuZGVmZWF0ZWRFbmVtaWVzIC8gdGhpcy50b3RhbEVuZW1pZXNJblJ1bikgKiAxMDApKVxuICAgICAgICA6IDA7XG5cbiAgICBjb25zdCBmb3Jlc3RCb251cyA9IGlzVmljdG9yeSA/IE1hdGgucm91bmQoZm9yZXN0UmF0ZSAqIDQ1KSA6IE1hdGgucm91bmQoZm9yZXN0UmF0ZSAqIDEwKTtcbiAgICBjb25zdCB0b3RhbFNjb3JlID0gdGhpcy5zY29yZSArIGZvcmVzdEJvbnVzO1xuICAgIHRoaXMuc2NvcmUgPSB0b3RhbFNjb3JlO1xuXG4gICAgdGhpcy5sb3N0Rm9yZXN0QWNoaWV2ZW1lbnQgPSBpc1ZpY3RvcnkgJiYgZm9yZXN0UmF0ZSA9PT0gMDtcbiAgICBjb25zdCBpc05ld0Jlc3QgPSB0b3RhbFNjb3JlID4gdGhpcy5zYXZlRGF0YS5iZXN0U2NvcmU7XG4gICAgaWYgKGlzTmV3QmVzdCkge1xuICAgICAgdGhpcy5zYXZlRGF0YS5iZXN0U2NvcmUgPSB0b3RhbFNjb3JlO1xuICAgIH1cbiAgICBpZiAodGhpcy5sb3N0Rm9yZXN0QWNoaWV2ZW1lbnQpIHtcbiAgICAgIHRoaXMuc2F2ZURhdGEudW5sb2NrZWRMb3N0Rm9yZXN0ID0gdHJ1ZTtcbiAgICB9XG4gICAgdm9pZCBzYXZlU3RhdGUoJ21vZV9wYW56ZXJfc2F2ZScsIHRoaXMuc2F2ZURhdGEpO1xuICAgIHRoaXMuZWxUaXRsZUJlc3QudGV4dENvbnRlbnQgPSBgXHUzMEQ5XHUzMEI5XHUzMEM4XHUzMEI5XHUzMEIzXHUzMEEyOiAke3RoaXMuc2F2ZURhdGEuYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9YDtcblxuICAgIGNvbnN0IHN0YXRzOiBSdW5TdGF0cyA9IHtcbiAgICAgIHZpY3Rvcnk6IGlzVmljdG9yeSxcbiAgICAgIHNjb3JlOiB0b3RhbFNjb3JlLFxuICAgICAgZm9yZXN0Qm9udXMsXG4gICAgICBiZXN0U2NvcmU6IHRoaXMuc2F2ZURhdGEuYmVzdFNjb3JlLFxuICAgICAgZGVmZWF0ZWRFbmVtaWVzOiB0aGlzLmRlZmVhdGVkRW5lbWllcyxcbiAgICAgIHRvdGFsRW5lbWllczogdGhpcy50b3RhbEVuZW1pZXNJblJ1bixcbiAgICAgIGRlZmVhdFJhdGUsXG4gICAgICBmb3Jlc3RSYXRlLFxuICAgICAgbXVzaHJvb21zQ29uc3VtZWQ6IHRoaXMubXVzaHJvb21zQ29uc3VtZWQsXG4gICAgICBsb3N0Rm9yZXN0QWNoaWV2ZW1lbnQ6IHRoaXMubG9zdEZvcmVzdEFjaGlldmVtZW50LFxuICAgIH07XG5cbiAgICB0aGlzLmVsUmVzVGl0bGUudGV4dENvbnRlbnQgPSBzdGF0cy52aWN0b3J5ID8gJ1x1NjhFRVx1MzA2RVx1OTYzMlx1ODg1Qlx1NjIxMFx1NTI5Rlx1RkYwMScgOiAnXHU0RjVDXHU2MjI2XHU1OTMxXHU2NTU3XHUyMDI2JztcbiAgICB0aGlzLmVsUmVzVGl0bGUuY2xhc3NMaXN0LnRvZ2dsZSgnZGVmZWF0JywgIXN0YXRzLnZpY3RvcnkpO1xuICAgIC8vIEFsd2F5cyBkaXNwbGF5IGV4YWN0IHJlcXVpcmVkIGRpYWxvZ3VlIG9uIEFMTCByZXN1bHQgc2NyZWVucyAoVmljdG9yeSAmIERlZmVhdClcbiAgICB0aGlzLmVsUmVzTW9lUXVvdGUudGV4dENvbnRlbnQgPSBSRVNVTFRfTU9FX1FVT1RFO1xuICAgIHRoaXMuZWxSZXNEZWZlYXQudGV4dENvbnRlbnQgPSBgJHtzdGF0cy5kZWZlYXRSYXRlfSVgO1xuICAgIHRoaXMuZWxSZXNGb3Jlc3QudGV4dENvbnRlbnQgPSBgJHtzdGF0cy5mb3Jlc3RSYXRlfSVgO1xuICAgIHRoaXMuZWxSZXNNdXNocm9vbXMudGV4dENvbnRlbnQgPSBgJHtzdGF0cy5tdXNocm9vbXNDb25zdW1lZH1cdTY3MkNgO1xuICAgIHRoaXMuZWxSZXNCb251cy50ZXh0Q29udGVudCA9IGArJHtzdGF0cy5mb3Jlc3RCb251cy50b0xvY2FsZVN0cmluZygpfWA7XG4gICAgdGhpcy5lbFJlc1Njb3JlLnRleHRDb250ZW50ID0gc3RhdHMuc2NvcmUudG9Mb2NhbGVTdHJpbmcoKTtcbiAgICB0aGlzLmVsUmVzQmVzdC50ZXh0Q29udGVudCA9IGlzTmV3QmVzdFxuICAgICAgPyBgTkVXIEJFU1QhICR7c3RhdHMuYmVzdFNjb3JlLnRvTG9jYWxlU3RyaW5nKCl9YFxuICAgICAgOiBgXHUzMEQ5XHUzMEI5XHUzMEM4OiAke3N0YXRzLmJlc3RTY29yZS50b0xvY2FsZVN0cmluZygpfWA7XG5cbiAgICB0aGlzLmVsQWNoaWV2ZW1lbnRCb3guY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIXN0YXRzLmxvc3RGb3Jlc3RBY2hpZXZlbWVudCk7XG4gICAgdGhpcy5lbFJlc3VsdC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0U3RhdGVTbmFwc2hvdCgpOiBHYW1lU3RhdGVTbmFwc2hvdCB7XG4gICAgY29uc3QgbG9ja0FjdGl2ZSA9IHRoaXMubWFudWFsTG9ja1RhcmdldCAhPT0gbnVsbCAmJiB0aGlzLm1hbnVhbExvY2tUYXJnZXQuYWxpdmU7XG4gICAgY29uc3QgYm9zcyA9IHRoaXMuZW5lbWllcy5nZXRCb3NzKCk7XG4gICAgcmV0dXJuIHtcbiAgICAgIHNjcmVlbjogdGhpcy5zY3JlZW4sXG4gICAgICBzY29yZTogdGhpcy5zY29yZSxcbiAgICAgIGxpdmVzOiB0aGlzLnRhbmsuaHAgPiAwID8gMSA6IDAsXG4gICAgICBocDogTWF0aC5jZWlsKHRoaXMudGFuay5ocCksXG4gICAgICBtYXhIcDogdGhpcy50YW5rLm1heEhwLFxuICAgICAgd2F2ZTogdGhpcy53YXZlLFxuICAgICAgdG90YWxXYXZlczogVE9UQUxfV0FWRVMsXG4gICAgICBmb3Jlc3RSYXRlOiB0aGlzLndvcmxkLmdldEZvcmVzdFJhdGUoKSxcbiAgICAgIHNwb3JlOiBNYXRoLnJvdW5kKHRoaXMuc3BvcmUpLFxuICAgICAgd2VhcG9uVGllcjogdGhpcy53ZWFwb25UaWVyLFxuICAgICAgZW5lbWllc1JlbWFpbmluZzogdGhpcy5lbmVtaWVzLmdldEFsaXZlQ291bnQoKSxcbiAgICAgIGRlZmVhdGVkRW5lbWllczogdGhpcy5kZWZlYXRlZEVuZW1pZXMsXG4gICAgICB0b3RhbEVuZW1pZXNJblJ1bjogdGhpcy50b3RhbEVuZW1pZXNJblJ1bixcbiAgICAgIG11c2hyb29tc0NvbnN1bWVkOiB0aGlzLm11c2hyb29tc0NvbnN1bWVkLFxuICAgICAgYmFycmVsUGl0Y2hEZWc6IE1hdGgucm91bmQoVEhSRUUuTWF0aFV0aWxzLnJhZFRvRGVnKHRoaXMudGFuay5iYXJyZWxQaXRjaCkpLFxuICAgICAgcGxheWVyOiB7XG4gICAgICAgIHg6IE1hdGgucm91bmQodGhpcy50YW5rLnBvc2l0aW9uLnggKiAxMDApIC8gMTAwLFxuICAgICAgICB5OiBNYXRoLnJvdW5kKHRoaXMudGFuay5wb3NpdGlvbi55ICogMTAwKSAvIDEwMCxcbiAgICAgICAgejogTWF0aC5yb3VuZCh0aGlzLnRhbmsucG9zaXRpb24ueiAqIDEwMCkgLyAxMDAsXG4gICAgICAgIGh1bGxZYXc6IE1hdGgucm91bmQodGhpcy50YW5rLmh1bGxZYXcgKiAxMDApIC8gMTAwLFxuICAgICAgICB0dXJyZXRZYXc6IE1hdGgucm91bmQodGhpcy50YW5rLnR1cnJldFlhdyAqIDEwMCkgLyAxMDAsXG4gICAgICAgIGJhcnJlbFBpdGNoOiBNYXRoLnJvdW5kKHRoaXMudGFuay5iYXJyZWxQaXRjaCAqIDEwMDApIC8gMTAwMCxcbiAgICAgIH0sXG4gICAgICB2aWN0b3J5OiB0aGlzLnZpY3RvcnksXG4gICAgICBsb3N0Rm9yZXN0QWNoaWV2ZW1lbnQ6IHRoaXMubG9zdEZvcmVzdEFjaGlldmVtZW50LFxuICAgICAgbG9ja09uQWN0aXZlOiBsb2NrQWN0aXZlLFxuICAgICAgbG9ja09uVGFyZ2V0SWQ6IGxvY2tBY3RpdmUgJiYgdGhpcy5tYW51YWxMb2NrVGFyZ2V0ID8gdGhpcy5tYW51YWxMb2NrVGFyZ2V0LmlkIDogbnVsbCxcbiAgICAgIGxvY2tPblRhcmdldEtpbmQ6IGxvY2tBY3RpdmUgJiYgdGhpcy5tYW51YWxMb2NrVGFyZ2V0ID8gdGhpcy5tYW51YWxMb2NrVGFyZ2V0LmtpbmQgOiBudWxsLFxuICAgICAgYm9zc1BhcnRzOiBib3NzID8gdGhpcy5lbmVtaWVzLmdldEJvc3NQYXJ0c1NuYXBzaG90KGJvc3MpIDogbnVsbCxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSByZWdpc3RlcldpbmRvd0hhbmRsZSgpOiB2b2lkIHtcbiAgICBjb25zdCBzZWxmID0gdGhpcztcbiAgICB3aW5kb3cuZ2FtZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpIHtcbiAgICAgICAgcmV0dXJuIHNlbGYuZ2V0U3RhdGVTbmFwc2hvdCgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLnJvdW5kKHNlY29uZHMgKiA2MCkpO1xuICAgICAgICBjb25zdCBkdCA9IDEgLyA2MDtcbiAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCBzdGVwczsgaSsrKSB7XG4gICAgICAgICAgc2VsZi5zdGVwKGR0KTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIHBhdXNlKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCkge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgfSxcbiAgICAgIHN0YXJ0R2FtZSgpIHtcbiAgICAgICAgc2VsZi5zdGFydFJ1bigpO1xuICAgICAgfSxcbiAgICAgIGRlYnVnRGVzdHJveUFsbFRyZWVzKCkge1xuICAgICAgICBmb3IgKGNvbnN0IHAgb2Ygc2VsZi53b3JsZC5wcm9wcykge1xuICAgICAgICAgIGlmIChwLmFsaXZlICYmIHAua2luZCA9PT0gJ3RyZWUnKSB7XG4gICAgICAgICAgICBzZWxmLndvcmxkLmRhbWFnZVByb3BzQXQobmV3IFRIUkVFLlZlY3RvcjMocC54LCAxLjUsIHAueiksIDUsIHNlbGYuZGVzdHJ1Y3Rpb24pO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgICBzZWxmLnVwZGF0ZUh1ZCgpO1xuICAgICAgfSxcbiAgICAgIGRlYnVnVHJpZ2dlck1heCgpIHtcbiAgICAgICAgc2VsZi5hZGRTcG9yZSgxMDApO1xuICAgICAgICBzZWxmLnVwZGF0ZUh1ZCgpO1xuICAgICAgfSxcbiAgICAgIGRlYnVnSnVtcFRvV2F2ZSh3YXZlOiBudW1iZXIpIHtcbiAgICAgICAgY29uc3QgdGFyZ2V0V2F2ZSA9IFRIUkVFLk1hdGhVdGlscy5jbGFtcChNYXRoLnJvdW5kKHdhdmUpLCAxLCBUT1RBTF9XQVZFUyk7XG4gICAgICAgIHNlbGYuZW5lbWllcy5jbGVhcigpO1xuICAgICAgICBzZWxmLndlYXBvbnMuY2xlYXIoKTtcbiAgICAgICAgc2VsZi5jbGVhck1hbnVhbExvY2soKTtcbiAgICAgICAgc2VsZi5zY3JlZW4gPSAncGxheWluZyc7XG4gICAgICAgIHNlbGYuZWxUaXRsZS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgc2VsZi5lbENvdW50ZG93bi5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgc2VsZi5lbFJlc3VsdC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICAgICAgc2VsZi5lbEh1ZC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgICAgc2VsZi5lbFJldGljbGUuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgICAgIHNlbGYuc3Bhd25XYXZlKHRhcmdldFdhdmUsIHRydWUpO1xuICAgICAgICBzZWxmLnVwZGF0ZUh1ZCgpO1xuICAgICAgfSxcbiAgICAgIGRlYnVnRGFtYWdlQm9zc1BhcnQocGFydDogQm9zc1BhcnROYW1lLCBkbWc6IG51bWJlcikge1xuICAgICAgICBjb25zdCBib3NzID0gc2VsZi5lbmVtaWVzLmdldEJvc3MoKTtcbiAgICAgICAgaWYgKCFib3NzKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHB0ID0gc2VsZi5lbmVtaWVzLmdldEJvc3NQYXJ0V29ybGRDZW50ZXIoYm9zcywgcGFydCwgbmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgICAgIGNvbnN0IHJlcyA9IHNlbGYuZW5lbWllcy5kYW1hZ2VFbmVteShib3NzLCBkbWcsIHB0LCBzZWxmLmRlc3RydWN0aW9uLCBwYXJ0KTtcbiAgICAgICAgaWYgKHJlcy5kZXN0cm95ZWRQYXJ0ICYmIHJlcy5kZXN0cm95ZWRQYXJ0ICE9PSAnY29yZScpIHtcbiAgICAgICAgICBzZWxmLm9uQm9zc1BhcnREZXN0cm95ZWQocmVzLmRlc3Ryb3llZFBhcnQpO1xuICAgICAgICB9XG4gICAgICAgIGlmIChyZXMua2lsbGVkKSB7XG4gICAgICAgICAgc2VsZi5vbkVuZW15S2lsbGVkKGJvc3MpO1xuICAgICAgICB9XG4gICAgICAgIHNlbGYudXBkYXRlSHVkKCk7XG4gICAgICB9LFxuICAgICAgZGVidWdTZXRFbGV2YXRpb24oZGVnOiBudW1iZXIpIHtcbiAgICAgICAgc2VsZi50YW5rLmJhcnJlbFBpdGNoID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKFRIUkVFLk1hdGhVdGlscy5kZWdUb1JhZChkZWcpLCAwLCBNQVhfQkFSUkVMX1BJVENIKTtcbiAgICAgICAgc2VsZi50YW5rLnN5bmNWaXN1YWxzKDAsIDAsIDApO1xuICAgICAgICBzZWxmLnVwZGF0ZUh1ZCgpO1xuICAgICAgfSxcbiAgICAgIGRlYnVnVG9nZ2xlTG9ja09uKCkge1xuICAgICAgICBzZWxmLnRvZ2dsZU1hbnVhbExvY2soKTtcbiAgICAgIH0sXG4gICAgICBkZWJ1Z0ZvcmNlRGVmZWF0KCkge1xuICAgICAgICBzZWxmLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgICAgc2VsZi5kYW1hZ2VQbGF5ZXIoc2VsZi50YW5rLm1heEhwICsgMTAwKTtcbiAgICAgIH0sXG4gICAgICBkZWJ1Z0ZvcmNlVmljdG9yeSgpIHtcbiAgICAgICAgc2VsZi5kZWZlYXRlZEVuZW1pZXMgPSBzZWxmLnRvdGFsRW5lbWllc0luUnVuO1xuICAgICAgICBzZWxmLmZpbmlzaFJ1bih0cnVlKTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBQbGF0Zm9ybSBzdG9yYWdlLCBhdXRvLXNhdmUsIGFuZCB0b3VjaC1nYW1lcGFkIGhlbHBlcnMgZm9yXG4gKiBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBXcmFwcyBgd2luZG93LnBpbGxvd2ZvcnQ/LnN0b3JhZ2VgICh3aXRoIGEgc2FmZSBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjayBmb3JcbiAqIGxvY2FsIHBsYXl0ZXN0cyBhbmQgc3RhbmRhbG9uZSBwcmV2aWV3cykgYW5kIGB3aW5kb3cucGlsbG93Zm9ydD8uZ2FtZXBhZGBcbiAqIHNvIGdhbWVzIGRvIG5vdCBuZWVkIHRvIHJlLWltcGxlbWVudCBwZXJzaXN0ZW5jZSBwbHVtYmluZyBvciByZWFkIFNESyBgLmQudHNgXG4gKiBmaWxlcyBvbiBldmVyeSBidWlsZC5cbiAqL1xuXG4vKiogQSB0b3VjaC1nYW1lcGFkIGJ1dHRvbiBzcGVjIG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgdHlwZSBHYW1lcGFkQnV0dG9uID0gdHJ1ZSB8IHN0cmluZyB8IHtsYWJlbDogc3RyaW5nOyBrZXk6IHN0cmluZ307XG5cbi8qKiBUb3VjaC1nYW1lcGFkIGNvbnRyb2wgbGF5b3V0IG1hdGNoaW5nIGBwaWxsb3dmb3J0L2dhbWVwYWQuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVwYWRDb250cm9scyB7XG4gIGRwYWQ/OiB0cnVlIHwgJ2Fycm93cycgfCAnd2FzZCc7XG4gIGE/OiBHYW1lcGFkQnV0dG9uO1xuICBiPzogR2FtZXBhZEJ1dHRvbjtcbiAgeD86IEdhbWVwYWRCdXR0b247XG4gIHk/OiBHYW1lcGFkQnV0dG9uO1xuICBsb29rPzogKGR4OiBudW1iZXIsIGR5OiBudW1iZXIpID0+IHZvaWQ7XG4gIHpvb20/OiB0cnVlO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcmVnaXN0ZXJBdXRvU2F2ZSgpLCBtYXRjaGluZyBgcGlsbG93Zm9ydC9zdG9yYWdlLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdXRvU2F2ZU9wdGlvbnMge1xuICAvKiogUGVyaW9kaWMgc2F2ZSBpbnRlcnZhbCBpbiBtcyAoZGVmYXVsdCAxMDAwMCwgbWluIDEwMDA7IDAgZGlzYWJsZXMpLiAqL1xuICBpbnRlcnZhbE1zPzogbnVtYmVyO1xuICAvKiogV2hlbiBzZXQsIHBlcnNpc3RzIHRoZSBjYWxsYmFjaydzIHJldHVybiB2YWx1ZSB1bmRlciB0aGlzIHNpbmdsZSBrZXkuICovXG4gIGtleT86IHN0cmluZztcbn1cblxuLyoqIENhbGxiYWNrIHBhc3NlZCB0byByZWdpc3RlckF1dG9TYXZlKCkuICovXG5leHBvcnQgdHlwZSBBdXRvU2F2ZUNhbGxiYWNrID0gKFxuICByZWFzb246IHN0cmluZyxcbikgPT5cbiAgfCBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPlxuICB8IHVua25vd25cbiAgfCB2b2lkXG4gIHwgUHJvbWlzZTxSZWNvcmQ8c3RyaW5nLCB1bmtub3duPiB8IHVua25vd24gfCB2b2lkPjtcblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRTdG9yYWdlIHtcbiAgZ2V0PFQgPSB1bmtub3duPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlPzogVCk6IFByb21pc2U8VCB8IG51bGw+O1xuICBzZXQ8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPjtcbiAgZGVsZXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPjtcbiAgb25BdXRvU2F2ZShjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjaywgb3B0aW9ucz86IEF1dG9TYXZlT3B0aW9ucyk6ICgpID0+IHZvaWQ7XG59XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0R2xvYmFsIHtcbiAgc3RvcmFnZT86IFBpbGxvd2ZvcnRTdG9yYWdlO1xuICBnYW1lcGFkPzoge1xuICAgIHNldENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZDtcbiAgfTtcbn1cblxuLyoqXG4gKiBNYXggdGltZSAobXMpIHRvIHdhaXQgZm9yIHRoZSBwYXJlbnQtZnJhbWUgc3RvcmFnZSBicmlkZ2UgYmVmb3JlIGZhbGxpbmcgYmFja1xuICogdG8gYGxvY2FsU3RvcmFnZWAuIFByZXZlbnRzIDE1cyBmcmVlemVzIHdoZW4gYSBnYW1lIGlzIGVtYmVkZGVkIGluIGFuIGlmcmFtZVxuICogd2l0aG91dCBQaWxsb3dmb3J0J3Mgc3RvcmFnZSBob3N0IChlLmcuIFppcGxpbmUgU3hTIG9yIENyb3dkUGl4KS5cbiAqL1xuY29uc3QgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMgPSAyMDAwO1xuXG4vKiogU3RvcmFnZSBpbnN0YW5jZXMgdGhhdCB0aW1lZCBvdXQgd2l0aCBubyBob3N0IHJlc3BvbmRlciAoY2lyY3VpdCBicmVha2VyKS4gKi9cbmNvbnN0IHRpbWVkT3V0U3RvcmFnZXMgPSBuZXcgV2Vha1NldDxQaWxsb3dmb3J0U3RvcmFnZT4oKTtcblxuZnVuY3Rpb24gZ2V0UGlsbG93Zm9ydCgpOiBQaWxsb3dmb3J0R2xvYmFsIHwgdW5kZWZpbmVkIHtcbiAgcmV0dXJuIChnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH0pLnBpbGxvd2ZvcnQ7XG59XG5cbmZ1bmN0aW9uIGNhbGxIb3N0U3RvcmFnZTxUPihcbiAgc3RvcmFnZTogUGlsbG93Zm9ydFN0b3JhZ2UsXG4gIGZuOiAoKSA9PiBQcm9taXNlPFQ+LFxuKTogUHJvbWlzZTxUPiB7XG4gIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBQcm9taXNlLnJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gIH1cbiAgcmV0dXJuIG5ldyBQcm9taXNlPFQ+KChyZXNvbHZlLCByZWplY3QpID0+IHtcbiAgICBsZXQgc2V0dGxlZCA9IGZhbHNlO1xuICAgIGNvbnN0IHRpbWVyID0gc2V0VGltZW91dCgoKSA9PiB7XG4gICAgICBpZiAoc2V0dGxlZCkgcmV0dXJuO1xuICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICB0aW1lZE91dFN0b3JhZ2VzLmFkZChzdG9yYWdlKTtcbiAgICAgIGNvbnNvbGUud2FybihcbiAgICAgICAgJ1t3ZWIta2l0XSBob3N0IHN0b3JhZ2UgdGltZWQgb3V0OyBmYWxsaW5nIGJhY2sgdG8gbG9jYWxTdG9yYWdlIGZvciB0aGlzIHNlc3Npb24uJyxcbiAgICAgICk7XG4gICAgICByZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICAgIH0sIEhPU1RfU1RPUkFHRV9USU1FT1VUX01TKTtcblxuICAgIFByb21pc2UucmVzb2x2ZSgpXG4gICAgICAudGhlbihmbilcbiAgICAgIC50aGVuKFxuICAgICAgICAodmFsdWUpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZXNvbHZlKHZhbHVlKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICAgIChlcnIpID0+IHtcbiAgICAgICAgICBjbGVhclRpbWVvdXQodGltZXIpO1xuICAgICAgICAgIGlmICghc2V0dGxlZCkge1xuICAgICAgICAgICAgc2V0dGxlZCA9IHRydWU7XG4gICAgICAgICAgICByZWplY3QoZXJyKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0sXG4gICAgICApO1xuICB9KTtcbn1cblxuZnVuY3Rpb24gcmVhZExvY2FsU3RvcmFnZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogVCB7XG4gIHRyeSB7XG4gICAgY29uc3QgcmF3ID0gZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LmdldEl0ZW0oa2V5KTtcbiAgICBpZiAocmF3ID09PSBudWxsIHx8IHJhdyA9PT0gdW5kZWZpbmVkKSByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICAgIHJldHVybiBKU09OLnBhcnNlKHJhdykgYXMgVDtcbiAgfSBjYXRjaCB7XG4gICAgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgfVxufVxuXG5mdW5jdGlvbiB3cml0ZUxvY2FsU3RvcmFnZShrZXk6IHN0cmluZywgdmFsdWU6IHVua25vd24pOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICBpZiAodmFsdWUgPT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgY29uc3Qgc2VyaWFsaXplZCA9IEpTT04uc3RyaW5naWZ5KHZhbHVlKTtcbiAgICBpZiAoc2VyaWFsaXplZCAhPT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uc2V0SXRlbShrZXksIHNlcmlhbGl6ZWQpO1xuICAgIH1cbiAgfSBjYXRjaCB7XG4gICAgLy8gT3BhcXVlIGJsb2I6IGlmcmFtZXMgYW5kIHF1b3RhIGVycm9ycyB0aHJvdzsgaWdub3JlIHNhZmVseS5cbiAgfVxufVxuXG4vKipcbiAqIFJlYWRzIHBlcnNpc3RlZCBKU09OIGZvciBga2V5YCwgZmFsbGluZyBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgIGFuZCB0aGVuXG4gKiBgZGVmYXVsdFZhbHVlYCB3aGVuIG1pc3Npbmcgb3IgdW5yZWFkYWJsZS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGxvYWRTdGF0ZTxUPihrZXk6IHN0cmluZywgZGVmYXVsdFZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5nZXQpIHtcbiAgICB0cnkge1xuICAgICAgY29uc3QgdmFsdWUgPSBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT5cbiAgICAgICAgc3RvcmFnZS5nZXQ8VD4oa2V5LCBkZWZhdWx0VmFsdWUpLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB2YWx1ZSA9PT0gbnVsbCB8fCB2YWx1ZSA9PT0gdW5kZWZpbmVkID8gZGVmYXVsdFZhbHVlIDogdmFsdWU7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVhZExvY2FsU3RvcmFnZShrZXksIGRlZmF1bHRWYWx1ZSk7XG59XG5cbi8qKlxuICogUGVyc2lzdHMgSlNPTi1zZXJpYWxpemFibGUgYHZhbHVlYCB1bmRlciBga2V5YCB2aWEgcGxhdGZvcm0gc3RvcmFnZSwgZmFsbGluZ1xuICogYmFjayB0byBgbG9jYWxTdG9yYWdlYC4gTmV2ZXIgdGhyb3dzIG9uIHN0b3JhZ2UgdW5hdmFpbGFiaWxpdHkuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBzYXZlU3RhdGU8VD4oa2V5OiBzdHJpbmcsIHZhbHVlOiBUKTogUHJvbWlzZTxUPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5zZXQpIHtcbiAgICB0cnkge1xuICAgICAgcmV0dXJuIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLnNldChrZXksIHZhbHVlKSk7XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB3cml0ZUxvY2FsU3RvcmFnZShrZXksIHZhbHVlKTtcbiAgcmV0dXJuIHZhbHVlO1xufVxuXG4vKiogRGVsZXRlcyBga2V5YCBmcm9tIHBsYXRmb3JtIHN0b3JhZ2UgKG9yIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrKS4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBkZWxldGVTdGF0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZGVsZXRlKSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PiBzdG9yYWdlLmRlbGV0ZShrZXkpKTtcbiAgICAgIHJldHVybjtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHRyeSB7XG4gICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnJlbW92ZUl0ZW0oa2V5KTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGluIG9wYXF1ZSBpZnJhbWVzLlxuICB9XG59XG5cbmZ1bmN0aW9uIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IHZvaWQge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgd3JpdGVMb2NhbFN0b3JhZ2Uob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pKSB7XG4gICAgICBpZiAodiAhPT0gdW5kZWZpbmVkKSB3cml0ZUxvY2FsU3RvcmFnZShrLCB2KTtcbiAgICB9XG4gIH1cbn1cblxuYXN5bmMgZnVuY3Rpb24gcGVyc2lzdEF1dG9TYXZlUmVzdWx0KFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIGF3YWl0IHNhdmVTdGF0ZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KVxuICAgICAgICAuZmlsdGVyKChbLCB2XSkgPT4gdiAhPT0gdW5kZWZpbmVkKVxuICAgICAgICAubWFwKChbaywgdl0pID0+IHNhdmVTdGF0ZShrLCB2KSksXG4gICAgKTtcbiAgfVxufVxuXG4vKipcbiAqIFJlZ2lzdGVycyBhbiBhdXRvLXNhdmUgY2FsbGJhY2sgdXNpbmcgYHBpbGxvd2ZvcnQuc3RvcmFnZS5vbkF1dG9TYXZlYCB3aGVuXG4gKiBhdmFpbGFibGUsIG9yIGZhbGxzIGJhY2sgdG8gYHZpc2liaWxpdHljaGFuZ2VgLCBgcGFnZWhpZGVgLCBhbmQgYSBwZXJpb2RpY1xuICogdGltZXIgd3JpdGluZyB0aHJvdWdoIGBzYXZlU3RhdGVgLiBSZXR1cm5zIGB1bnN1YnNjcmliZSgpYC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHJlZ2lzdGVyQXV0b1NhdmUoXG4gIGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMgPSB7fSxcbik6ICgpID0+IHZvaWQge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8ub25BdXRvU2F2ZSAmJiAhdGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gc3RvcmFnZS5vbkF1dG9TYXZlKGFzeW5jIChyZWFzb24pID0+IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICAgICAgcmV0dXJuIHVuZGVmaW5lZDtcbiAgICAgIH1cbiAgICAgIC8vIE1pcnJvciB0byBsb2NhbFN0b3JhZ2UgKGNhdWdodCBuby1vcCBpbiByZWFsIFBpbGxvd2ZvcnQgZ2FtZSBpZnJhbWVzKVxuICAgICAgLy8gc28gaG9zdGxlc3MgaWZyYW1lcyBzdGlsbCBwZXJzaXN0IGlmIG5vIGVhcmxpZXIgcmVhZCB0aW1lZCBvdXQsIHdoaWxlXG4gICAgICAvLyByZXR1cm5pbmcgYGRhdGFgIHByZXNlcnZlcyBzdG9yYWdlLmpzJ3Mgc2V0QmF0Y2ggKyBmbHVzaEltbWVkaWF0ZS5cbiAgICAgIG1pcnJvckF1dG9TYXZlVG9Mb2NhbFN0b3JhZ2UoZGF0YSwgb3B0aW9ucyk7XG4gICAgICByZXR1cm4gZGF0YTtcbiAgICB9LCBvcHRpb25zKTtcbiAgfVxuXG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBjb25zdCBydW4gPSBhc3luYyAocmVhc29uOiBzdHJpbmcpID0+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgfSBjYXRjaCAoZXJyb3IpIHtcbiAgICAgIGNvbnNvbGUuZXJyb3IoJ1t3ZWIta2l0XSBhdXRvLXNhdmU6JywgZXJyb3IpO1xuICAgIH1cbiAgfTtcblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3QgbGlzdGVuZXJPcHRzID0ge3NpZ25hbDogYWJvcnQuc2lnbmFsfTtcbiAgY29uc3QgZG9jID0gKGdsb2JhbFRoaXMgYXMge2RvY3VtZW50PzogRG9jdW1lbnR9KS5kb2N1bWVudDtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgZG9jPy5hZGRFdmVudExpc3RlbmVyKFxuICAgICd2aXNpYmlsaXR5Y2hhbmdlJyxcbiAgICAoKSA9PiB7XG4gICAgICBpZiAoZG9jPy52aXNpYmlsaXR5U3RhdGUgPT09ICdoaWRkZW4nKSB2b2lkIHJ1bigndmlzaWJpbGl0eWNoYW5nZScpO1xuICAgIH0sXG4gICAgbGlzdGVuZXJPcHRzLFxuICApO1xuICB3aW4/LmFkZEV2ZW50TGlzdGVuZXIoJ3BhZ2VoaWRlJywgKCkgPT4gdm9pZCBydW4oJ3BhZ2VoaWRlJyksIGxpc3RlbmVyT3B0cyk7XG5cbiAgY29uc3QgcmF3SW50ZXJ2YWwgPSBvcHRpb25zLmludGVydmFsTXMgPz8gMTAwMDA7XG4gIGxldCB0aW1lcjogUmV0dXJuVHlwZTx0eXBlb2Ygc2V0SW50ZXJ2YWw+IHwgbnVsbCA9IG51bGw7XG4gIGlmIChOdW1iZXIuaXNGaW5pdGUocmF3SW50ZXJ2YWwpICYmIHJhd0ludGVydmFsID4gMCkge1xuICAgIGNvbnN0IGNsYW1wZWRNcyA9IE1hdGgubWF4KDEwMDAsIHJhd0ludGVydmFsKTtcbiAgICB0aW1lciA9IHNldEludGVydmFsKCgpID0+IHZvaWQgcnVuKCdpbnRlcnZhbCcpLCBjbGFtcGVkTXMpO1xuICB9XG5cbiAgcmV0dXJuICgpID0+IHtcbiAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgYWJvcnQuYWJvcnQoKTtcbiAgICBpZiAodGltZXIgIT09IG51bGwpIGNsZWFySW50ZXJ2YWwodGltZXIpO1xuICB9O1xufVxuXG4vKipcbiAqIFNob3dzIG9yIHVwZGF0ZXMgdG91Y2ggY29udHJvbHMgb24gcGhvbmVzLCBvciBoaWRlcyB0aGVtIHdoZW4gYG51bGxgLlxuICogU2FmZSBuby1vcCB3aGVuIHRoZSB0b3VjaC1nYW1lcGFkIHNjcmlwdCBpcyBub3QgbG9hZGVkLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2V0VG91Y2hDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQge1xuICB0cnkge1xuICAgIChcbiAgICAgIGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfVxuICAgICkucGlsbG93Zm9ydD8uZ2FtZXBhZD8uc2V0Q29udHJvbHMoY29udHJvbHMpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaWYgdG91Y2gtZ2FtZXBhZCBob3N0IHNjcmlwdCBpcyB1bmF2YWlsYWJsZS5cbiAgfVxufVxuIiwgIi8qKlxuICogQGZpbGVvdmVydmlldyBFbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIHBsdW1iaW5nIGZvciBQaWxsb3dmb3J0IFdlYiBnYW1lcy5cbiAqXG4gKiBIYW5kbGVzIGZpcnN0LWdlc3R1cmUgQXVkaW9Db250ZXh0IHVubG9jaywgaWZyYW1lLXNhZmUgYGZldGNoKHN0cmluZylgIGF1ZGlvXG4gKiBsb2FkaW5nLCBsb29waW5nIEJHTSB3aXRoIGNyb3NzZmFkZS9zdG9wLCByYXRlLWxpbWl0ZWQgb25lLXNob3QgU0ZYLCB2b2x1bWVcbiAqIGJ1c2VzLCBhbmQgb3B0aW9uYWwgbXV0ZSBwZXJzaXN0ZW5jZS4gQ29udGFpbnMgbm8gcHJlc2V0IHNvdW5kczsgZXhwb3Nlc1xuICogYGNvbnRleHRgIGFuZCBgc2Z4R2FpbmAvYGJnbUdhaW5gIHNvIGdhbWVzIHdpdGggY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMgY2FuXG4gKiBjb25uZWN0IGludG8gdGhlIHNhbWUgdW5sb2NrZWQsIG11dGUtYXdhcmUgYnVzLlxuICovXG5cbmltcG9ydCB7bG9hZFN0YXRlLCBzYXZlU3RhdGV9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuXG4vKiogT3B0aW9ucyBmb3IgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9PcHRpb25zIHtcbiAgLyoqIEluaXRpYWwgQkdNIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjUuICovXG4gIGJnbVZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgU0ZYIGJ1cyBnYWluIGluIFswLCAxXS4gRGVmYXVsdCAwLjguICovXG4gIHNmeFZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEluaXRpYWwgbXV0ZSBzdGF0ZSAob3ZlcnJpZGRlbiBpZiBgbXV0ZVN0b3JhZ2VLZXlgIGhhcyBhIHNhdmVkIHZhbHVlKS4gKi9cbiAgbXV0ZWQ/OiBib29sZWFuO1xuICAvKiogV2hlbiBzZXQsIGxvYWRzIGFuZCBwZXJzaXN0cyB0aGUgbXV0ZSBib29sZWFuIHVuZGVyIHRoaXMgc3RvcmFnZSBrZXkuICovXG4gIG11dGVTdG9yYWdlS2V5Pzogc3RyaW5nO1xuICAvKiogRGVmYXVsdCBtaW5pbXVtIG1zIGJldHdlZW4gaWRlbnRpY2FsIFNGWCBwbGF5cy4gRGVmYXVsdCA0MC4gKi9cbiAgZGVmYXVsdFNmeE1pbkdhcE1zPzogbnVtYmVyO1xuICAvKiogVGVzdCBob29rIGZvciBzdXBwbHlpbmcgYSBmYWtlIEF1ZGlvQ29udGV4dC4gKi9cbiAgY3JlYXRlQ29udGV4dD86ICgpID0+IEF1ZGlvQ29udGV4dDtcbiAgLyoqIFRlc3QgaG9vayBmb3IgdGhlIG1vbm90b25pYyBjbG9jayAobXMpLiBEZWZhdWx0cyB0byBgcGVyZm9ybWFuY2Uubm93YC4gKi9cbiAgbm93PzogKCkgPT4gbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheUJnbSgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBCZ21QbGF5T3B0aW9ucyB7XG4gIGxvb3A/OiBib29sZWFuO1xuICAvKiogUGVyLXRyYWNrIGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogT3B0aW9uYWwgZmFkZS1pbi9vdXQgZHVyYXRpb24gaW4gbXMuIERlZmF1bHQgMC4gKi9cbiAgZmFkZU1zPzogbnVtYmVyO1xufVxuXG4vKiogT3B0aW9ucyBmb3IgcGxheVNmeCgpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBTZnhQbGF5T3B0aW9ucyB7XG4gIC8qKiBQZXItcGxheSBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIEJhc2UgcGxheWJhY2sgcmF0ZS4gRGVmYXVsdCAxLiAqL1xuICByYXRlPzogbnVtYmVyO1xuICAvKiogUmFuZG9tIFx1MDBCMSBwbGF5YmFjayByYXRlIHNwcmVhZCAoZS5nLiAwLjA4IFx1MjE5MiBbcmF0ZS0wLjA4LCByYXRlKzAuMDhdKS4gKi9cbiAgaml0dGVyPzogbnVtYmVyO1xuICAvKiogTWluaW11bSBtcyBiZXR3ZWVuIHBsYXlzIG9mIHRoZSBzYW1lIGtleS4gRGVmYXVsdHMgdG8gYGRlZmF1bHRTZnhNaW5HYXBNc2AuICovXG4gIG1pbkdhcE1zPzogbnVtYmVyO1xufVxuXG4vKiogSGFuZGxlIHJldHVybmVkIGJ5IGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvTWFuYWdlciB7XG4gIC8qKiBVbmxvY2tlZCBBdWRpb0NvbnRleHQgKG51bGwgYmVmb3JlIGZpcnN0IHVubG9jayBvciB3aGVuIHVuc3VwcG9ydGVkKS4gKi9cbiAgcmVhZG9ubHkgY29udGV4dDogQXVkaW9Db250ZXh0IHwgbnVsbDtcbiAgLyoqIEJHTSBnYWluIGJ1cyBmb3IgY3VzdG9tIHJvdXRpbmcuICovXG4gIHJlYWRvbmx5IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIFNGWCBnYWluIGJ1cyBmb3IgY3VzdG9tIFdlYiBBdWRpbyBzeW50aHMuICovXG4gIHJlYWRvbmx5IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbDtcbiAgLyoqIExhemlseSBjcmVhdGVzIGFuZCByZXN1bWVzIHRoZSBBdWRpb0NvbnRleHQ7IHNhZmUgdG8gY2FsbCByZXBlYXRlZGx5LiAqL1xuICB1bmxvY2soKTogUHJvbWlzZTx2b2lkPjtcbiAgLyoqIFByZWxvYWRzIG5hbWVkIGF1ZGlvIFVSTHMgaW4gcGFyYWxsZWw7IG5ldmVyIHJlamVjdHMgb24gbWlzc2luZyBmaWxlcy4gKi9cbiAgbG9hZChcbiAgICB0cmFja3M6IFJlY29yZDxzdHJpbmcsIHN0cmluZyB8IFVSTD4sXG4gICk6IFByb21pc2U8e2xvYWRlZDogc3RyaW5nW107IGZhaWxlZDogc3RyaW5nW119PjtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgbG9vcGluZyBCR00uICovXG4gIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IEJnbVBsYXlPcHRpb25zKTogdm9pZDtcbiAgLyoqIFN0b3BzIGFjdGl2ZSBCR00gKHdpdGggb3B0aW9uYWwgZmFkZS1vdXQgaW4gbXMpLiAqL1xuICBzdG9wQmdtKGZhZGVNcz86IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGEgb25lLXNob3QgU0ZYLiAqL1xuICBwbGF5U2Z4KGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBTZnhQbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIHNldE11dGVkKG11dGVkOiBib29sZWFuKTogdm9pZDtcbiAgdG9nZ2xlTXV0ZSgpOiBib29sZWFuO1xuICBpc011dGVkKCk6IGJvb2xlYW47XG4gIHNldEJnbVZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIHNldFNmeFZvbHVtZSh2b2x1bWU6IG51bWJlcik6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhdWRpbywgcmVtb3ZlcyBnZXN0dXJlIGxpc3RlbmVycywgYW5kIGNsb3NlcyB0aGUgQXVkaW9Db250ZXh0LiAqL1xuICBkaXNwb3NlKCk6IHZvaWQ7XG59XG5cbmZ1bmN0aW9uIGNsYW1wMDEodjogbnVtYmVyKTogbnVtYmVyIHtcbiAgcmV0dXJuIE51bWJlci5pc0Zpbml0ZSh2KSA/IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHYpKSA6IDA7XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHJlYWRTYXZlZE11dGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPGJvb2xlYW4gfCBudWxsPiB7XG4gIGNvbnN0IHZhbCA9IGF3YWl0IGxvYWRTdGF0ZTxib29sZWFuIHwgbnVsbD4oa2V5LCBudWxsKTtcbiAgcmV0dXJuIHR5cGVvZiB2YWwgPT09ICdib29sZWFuJyA/IHZhbCA6IG51bGw7XG59XG5cbmZ1bmN0aW9uIHdyaXRlU2F2ZWRNdXRlKGtleTogc3RyaW5nLCBtdXRlZDogYm9vbGVhbik6IHZvaWQge1xuICB2b2lkIHNhdmVTdGF0ZShrZXksIG11dGVkKTtcbn1cblxuLyoqIENyZWF0ZXMgYW4gZW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBtYW5hZ2VyIHdpdGggYXV0b21hdGljIGdlc3R1cmUgdW5sb2NrLiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUF1ZGlvKG9wdGlvbnM6IEF1ZGlvT3B0aW9ucyA9IHt9KTogQXVkaW9NYW5hZ2VyIHtcbiAgbGV0IGJnbVZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5iZ21Wb2x1bWUgPz8gMC41KTtcbiAgbGV0IHNmeFZvbHVtZSA9IGNsYW1wMDEob3B0aW9ucy5zZnhWb2x1bWUgPz8gMC44KTtcbiAgbGV0IG11dGVkID0gQm9vbGVhbihvcHRpb25zLm11dGVkID8/IGZhbHNlKTtcbiAgY29uc3QgbXV0ZVN0b3JhZ2VLZXkgPSBvcHRpb25zLm11dGVTdG9yYWdlS2V5O1xuICBjb25zdCBkZWZhdWx0U2Z4TWluR2FwTXMgPSBNYXRoLm1heCgwLCBvcHRpb25zLmRlZmF1bHRTZnhNaW5HYXBNcyA/PyA0MCk7XG4gIGNvbnN0IG5vdyA9IG9wdGlvbnMubm93ID8/ICgoKSA9PiBwZXJmb3JtYW5jZS5ub3coKSk7XG5cbiAgbGV0IGN0eDogQXVkaW9Db250ZXh0IHwgbnVsbCA9IG51bGw7XG4gIGxldCBtYXN0ZXJHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IHNmeEdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBkaXNwb3NlZCA9IGZhbHNlO1xuICBsZXQgbXV0ZUV4cGxpY2l0bHlTZXQgPSBmYWxzZTtcblxuICBjb25zdCByYXdCeXRlcyA9IG5ldyBNYXA8c3RyaW5nLCBBcnJheUJ1ZmZlcj4oKTtcbiAgY29uc3QgZGVjb2RlZCA9IG5ldyBNYXA8c3RyaW5nLCBBdWRpb0J1ZmZlcj4oKTtcbiAgY29uc3QgcGVuZGluZ0xvYWRzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8dm9pZD4+KCk7XG4gIGNvbnN0IHJlZ2lzdGVyZWRLZXlzID0gbmV3IFNldDxzdHJpbmc+KCk7XG4gIGNvbnN0IHBlbmRpbmdEZWNvZGVzID0gbmV3IE1hcDxzdHJpbmcsIFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPj4oKTtcbiAgY29uc3QgbGFzdFNmeEF0ID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcblxuICBsZXQgY3VycmVudEJnbToge1xuICAgIGtleTogc3RyaW5nO1xuICAgIHNvdXJjZTogQXVkaW9CdWZmZXJTb3VyY2VOb2RlO1xuICAgIGdhaW46IEdhaW5Ob2RlO1xuICB9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBwZW5kaW5nQmdtOiB7a2V5OiBzdHJpbmc7IG9wdHM6IEJnbVBsYXlPcHRpb25zfSB8IG51bGwgPSBudWxsO1xuICBsZXQgbG9hZGluZ0JnbUtleTogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HZW5lcmF0aW9uID0gMDtcblxuICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHtcbiAgICB2b2lkIHJlYWRTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXkpLnRoZW4oKHNhdmVkKSA9PiB7XG4gICAgICBpZiAoIWRpc3Bvc2VkICYmICFtdXRlRXhwbGljaXRseVNldCAmJiBzYXZlZCAhPT0gbnVsbCkge1xuICAgICAgICBtdXRlZCA9IHNhdmVkO1xuICAgICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHN5bmNHYWlucygpOiB2b2lkIHtcbiAgICBpZiAobWFzdGVyR2FpbikgbWFzdGVyR2Fpbi5nYWluLnZhbHVlID0gbXV0ZWQgPyAwIDogMTtcbiAgICBpZiAoYmdtR2FpbikgYmdtR2Fpbi5nYWluLnZhbHVlID0gYmdtVm9sdW1lO1xuICAgIGlmIChzZnhHYWluKSBzZnhHYWluLmdhaW4udmFsdWUgPSBzZnhWb2x1bWU7XG4gIH1cblxuICBmdW5jdGlvbiBlbnN1cmVDb250ZXh0KCk6IEF1ZGlvQ29udGV4dCB8IG51bGwge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgaWYgKGN0eCkgcmV0dXJuIGN0eDtcbiAgICBjb25zdCBjdG9yID1cbiAgICAgIG9wdGlvbnMuY3JlYXRlQ29udGV4dCA/P1xuICAgICAgKCgpID0+IHtcbiAgICAgICAgY29uc3QgQXVkaW9DdHggPVxuICAgICAgICAgIGdsb2JhbFRoaXMuQXVkaW9Db250ZXh0ID8/XG4gICAgICAgICAgKGdsb2JhbFRoaXMgYXMge3dlYmtpdEF1ZGlvQ29udGV4dD86IHR5cGVvZiBBdWRpb0NvbnRleHR9KVxuICAgICAgICAgICAgLndlYmtpdEF1ZGlvQ29udGV4dDtcbiAgICAgICAgaWYgKCFBdWRpb0N0eCkgdGhyb3cgbmV3IEVycm9yKCdBdWRpb0NvbnRleHQgdW5hdmFpbGFibGUnKTtcbiAgICAgICAgcmV0dXJuIG5ldyBBdWRpb0N0eCgpO1xuICAgICAgfSk7XG4gICAgdHJ5IHtcbiAgICAgIGN0eCA9IGN0b3IoKTtcbiAgICAgIG1hc3RlckdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBzZnhHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIHNmeEdhaW4uY29ubmVjdChtYXN0ZXJHYWluKTtcbiAgICAgIG1hc3RlckdhaW4uY29ubmVjdChjdHguZGVzdGluYXRpb24pO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0gY2F0Y2gge1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIGZldGNoQnl0ZXModXJsOiBzdHJpbmcgfCBVUkwpOiBQcm9taXNlPEFycmF5QnVmZmVyIHwgbnVsbD4ge1xuICAgIHRyeSB7XG4gICAgICAvLyBQbGFpbiBzdHJpbmcgZmV0Y2goKSB3b3JrcyBpbnNpZGUgdGhlIGJsb2I6IHByZXZpZXcgaWZyYW1lIGJyaWRnZS5cbiAgICAgIGNvbnN0IHJlcyA9IGF3YWl0IGZldGNoKFN0cmluZyh1cmwpKTtcbiAgICAgIGlmICghcmVzLm9rKSByZXR1cm4gbnVsbDtcbiAgICAgIHJldHVybiBhd2FpdCByZXMuYXJyYXlCdWZmZXIoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHJlc29sdmVCdWZmZXIoa2V5T3JVcmw6IHN0cmluZyk6IFByb21pc2U8QXVkaW9CdWZmZXIgfCBudWxsPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBjYWNoZWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgaWYgKGNhY2hlZCkgcmV0dXJuIGNhY2hlZDtcbiAgICBjb25zdCBpbmZsaWdodCA9IHBlbmRpbmdEZWNvZGVzLmdldChrZXlPclVybCk7XG4gICAgaWYgKGluZmxpZ2h0KSByZXR1cm4gaW5mbGlnaHQ7XG5cbiAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGNvbnN0IHBlbmRpbmdMb2FkID0gcGVuZGluZ0xvYWRzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmIChwZW5kaW5nTG9hZCkge1xuICAgICAgICAgIGF3YWl0IHBlbmRpbmdMb2FkO1xuICAgICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgYWZ0ZXJMb2FkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmIChhZnRlckxvYWQpIHJldHVybiBhZnRlckxvYWQ7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICAgIGlmICghYXVkaW9DdHgpIHJldHVybiBudWxsO1xuICAgICAgICBsZXQgYnl0ZXMgPSByYXdCeXRlcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAoIWJ5dGVzKSB7XG4gICAgICAgICAgaWYgKHJlZ2lzdGVyZWRLZXlzLmhhcyhrZXlPclVybCkpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGZldGNoZWQgPSBhd2FpdCBmZXRjaEJ5dGVzKGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoIWZldGNoZWQgfHwgZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGJ5dGVzID0gZmV0Y2hlZDtcbiAgICAgICAgfVxuICAgICAgICAvLyBTbGljZSBzbyBkZWNvZGVBdWRpb0RhdGEgZGV0YWNoaW5nIHRoZSBidWZmZXIgZG9lcyBub3QgY29ycnVwdCBjYWNoZS5cbiAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgYXVkaW9DdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgZGVjb2RlZC5zZXQoa2V5T3JVcmwsIGJ1Zik7XG4gICAgICAgIHJldHVybiBidWY7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmF3Qnl0ZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgICAgcmV0dXJuIG51bGw7XG4gICAgICB9IGZpbmFsbHkge1xuICAgICAgICBwZW5kaW5nRGVjb2Rlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgfVxuICAgIH0pKCk7XG4gICAgcGVuZGluZ0RlY29kZXMuc2V0KGtleU9yVXJsLCB0YXNrKTtcbiAgICByZXR1cm4gdGFzaztcbiAgfVxuXG4gIGZ1bmN0aW9uIHN0b3BCZ20oZmFkZU1zID0gMCk6IHZvaWQge1xuICAgIGJnbUdlbmVyYXRpb24rKztcbiAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICBpZiAoIWN1cnJlbnRCZ20pIHJldHVybjtcbiAgICBjb25zdCBhY3RpdmUgPSBjdXJyZW50QmdtO1xuICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgIHRyeSB7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBjdHggJiYgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmNhbmNlbFNjaGVkdWxlZFZhbHVlcz8uKHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oYWN0aXZlLmdhaW4uZ2Fpbi52YWx1ZSwgdCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AodCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKCk7XG4gICAgICB9XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBTb3VyY2UgbWF5IGFscmVhZHkgaGF2ZSBlbmRlZC5cbiAgICB9XG4gIH1cblxuICBmdW5jdGlvbiBzdGFydEJnbU5vdyhrZXk6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMsIGdlbjogbnVtYmVyKTogdm9pZCB7XG4gICAgbG9hZGluZ0JnbUtleSA9IGtleTtcbiAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5KS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgIGlmIChnZW4gPT09IGJnbUdlbmVyYXRpb24gJiYgbG9hZGluZ0JnbUtleSA9PT0ga2V5KSB7XG4gICAgICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgICAgfVxuICAgICAgaWYgKGRpc3Bvc2VkIHx8IGdlbiAhPT0gYmdtR2VuZXJhdGlvbiB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIWJnbUdhaW4pIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGN0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgICAgcGVuZGluZ0JnbSA9IHtrZXksIG9wdHN9O1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGNvbnN0IHRhcmdldFZvbCA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgc291cmNlLmxvb3AgPSBvcHRzLmxvb3AgPz8gdHJ1ZTtcbiAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgZ2Fpbi5jb25uZWN0KGJnbUdhaW4pO1xuICAgICAgY29uc3QgZmFkZU1zID0gTWF0aC5tYXgoMCwgb3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgICBpZiAoZmFkZU1zID4gMCAmJiBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lPy4oMCwgdCk7XG4gICAgICAgIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSh0YXJnZXRWb2wsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IHRhcmdldFZvbDtcbiAgICAgIH1cbiAgICAgIHNvdXJjZS5vbmVuZGVkID0gKCkgPT4ge1xuICAgICAgICBpZiAoY3VycmVudEJnbT8uc291cmNlID09PSBzb3VyY2UpIHtcbiAgICAgICAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICAgICAgfVxuICAgICAgfTtcbiAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgY3VycmVudEJnbSA9IHtrZXksIHNvdXJjZSwgZ2Fpbn07XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zID0ge30pOiB2b2lkIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBpZiAoY3VycmVudEJnbT8ua2V5ID09PSBrZXlPclVybCB8fCBsb2FkaW5nQmdtS2V5ID09PSBrZXlPclVybCkgcmV0dXJuO1xuICAgIHN0b3BCZ20ob3B0cy5mYWRlTXMgPz8gMCk7XG4gICAgY29uc3QgZ2VuID0gKytiZ21HZW5lcmF0aW9uO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICBwZW5kaW5nQmdtID0ge2tleToga2V5T3JVcmwsIG9wdHN9O1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBzdGFydEJnbU5vdyhrZXlPclVybCwgb3B0cywgZ2VuKTtcbiAgfVxuXG4gIGFzeW5jIGZ1bmN0aW9uIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm47XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgdHJ5IHtcbiAgICAgICAgYXdhaXQgYXVkaW9DdHgucmVzdW1lKCk7XG4gICAgICB9IGNhdGNoIHtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGlmIChwZW5kaW5nQmdtICYmICFkaXNwb3NlZCkge1xuICAgICAgICBjb25zdCB7a2V5LCBvcHRzfSA9IHBlbmRpbmdCZ207XG4gICAgICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgICAgICBzdGFydEJnbU5vdyhrZXksIG9wdHMsIGJnbUdlbmVyYXRpb24pO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBpZiAod2luPy5hZGRFdmVudExpc3RlbmVyKSB7XG4gICAgY29uc3Qgb25HZXN0dXJlID0gKCkgPT4ge1xuICAgICAgdm9pZCB1bmxvY2soKTtcbiAgICB9O1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICB9XG5cbiAgcmV0dXJuIHtcbiAgICBnZXQgY29udGV4dCgpIHtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSxcbiAgICBnZXQgYmdtR2FpbigpIHtcbiAgICAgIHJldHVybiBiZ21HYWluO1xuICAgIH0sXG4gICAgZ2V0IHNmeEdhaW4oKSB7XG4gICAgICByZXR1cm4gc2Z4R2FpbjtcbiAgICB9LFxuICAgIHVubG9jayxcbiAgICBhc3luYyBsb2FkKHRyYWNrcykge1xuICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4ge2xvYWRlZDogW10sIGZhaWxlZDogT2JqZWN0LmtleXModHJhY2tzKX07XG4gICAgICBjb25zdCBsb2FkZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBjb25zdCBmYWlsZWQ6IHN0cmluZ1tdID0gW107XG4gICAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgICAgT2JqZWN0LmVudHJpZXModHJhY2tzKS5tYXAoKFtrZXksIHVybF0pID0+IHtcbiAgICAgICAgICByZWdpc3RlcmVkS2V5cy5hZGQoa2V5KTtcbiAgICAgICAgICBjb25zdCB0YXNrID0gKGFzeW5jICgpID0+IHtcbiAgICAgICAgICAgIGNvbnN0IGJ5dGVzID0gYXdhaXQgZmV0Y2hCeXRlcyh1cmwpO1xuICAgICAgICAgICAgaWYgKCFieXRlcyB8fCBkaXNwb3NlZCkge1xuICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICBpZiAoY3R4KSB7XG4gICAgICAgICAgICAgIHRyeSB7XG4gICAgICAgICAgICAgICAgY29uc3QgYnVmID0gYXdhaXQgY3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgICAgICAgICAgaWYgKGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgICBkZWNvZGVkLnNldChrZXksIGJ1Zik7XG4gICAgICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH0gY2F0Y2gge1xuICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICByYXdCeXRlcy5zZXQoa2V5LCBieXRlcyk7XG4gICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgIH0pKCk7XG4gICAgICAgICAgY29uc3QgdHJhY2tlZCA9IHRhc2suZmluYWxseSgoKSA9PiB7XG4gICAgICAgICAgICBpZiAocGVuZGluZ0xvYWRzLmdldChrZXkpID09PSB0cmFja2VkKSB7XG4gICAgICAgICAgICAgIHBlbmRpbmdMb2Fkcy5kZWxldGUoa2V5KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9KTtcbiAgICAgICAgICBwZW5kaW5nTG9hZHMuc2V0KGtleSwgdHJhY2tlZCk7XG4gICAgICAgICAgcmV0dXJuIHRyYWNrZWQ7XG4gICAgICAgIH0pLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7bG9hZGVkLCBmYWlsZWR9O1xuICAgIH0sXG4gICAgcGxheUJnbSxcbiAgICBzdG9wQmdtLFxuICAgIHBsYXlTZngoa2V5T3JVcmwsIG9wdHMgPSB7fSkge1xuICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkKSByZXR1cm47XG4gICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgIGlmICghYXVkaW9DdHggfHwgYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnIHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICBjb25zdCBtaW5HYXAgPSBvcHRzLm1pbkdhcE1zID8/IGRlZmF1bHRTZnhNaW5HYXBNcztcbiAgICAgIGNvbnN0IHQgPSBub3coKTtcbiAgICAgIGNvbnN0IHByZXYgPSBsYXN0U2Z4QXQuZ2V0KGtleU9yVXJsKTtcbiAgICAgIGlmIChtaW5HYXAgPiAwICYmIHByZXYgIT09IHVuZGVmaW5lZCAmJiB0IC0gcHJldiA8IG1pbkdhcCkgcmV0dXJuO1xuICAgICAgbGFzdFNmeEF0LnNldChrZXlPclVybCwgdCk7XG5cbiAgICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXlPclVybCkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCB8fCAhYnVmZmVyIHx8ICFjdHggfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgICAgY29uc3QgYmFzZVJhdGUgPSBvcHRzLnJhdGUgPz8gMTtcbiAgICAgICAgY29uc3Qgaml0dGVyID0gb3B0cy5qaXR0ZXIgPz8gMDtcbiAgICAgICAgaWYgKHNvdXJjZS5wbGF5YmFja1JhdGUpIHtcbiAgICAgICAgICBzb3VyY2UucGxheWJhY2tSYXRlLnZhbHVlID1cbiAgICAgICAgICAgIGppdHRlciA+IDBcbiAgICAgICAgICAgICAgPyBNYXRoLm1heCgwLjI1LCBiYXNlUmF0ZSArIChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogaml0dGVyKVxuICAgICAgICAgICAgICA6IGJhc2VSYXRlO1xuICAgICAgICB9XG4gICAgICAgIGdhaW4uZ2Fpbi52YWx1ZSA9IGNsYW1wMDEob3B0cy52b2x1bWUgPz8gMSk7XG4gICAgICAgIHNvdXJjZS5jb25uZWN0KGdhaW4pO1xuICAgICAgICBnYWluLmNvbm5lY3Qoc2Z4R2Fpbik7XG4gICAgICAgIHNvdXJjZS5zdGFydCgpO1xuICAgICAgfSk7XG4gICAgfSxcbiAgICBzZXRNdXRlZChuZXh0KSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9IEJvb2xlYW4obmV4dCk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICB9LFxuICAgIHRvZ2dsZU11dGUoKSB7XG4gICAgICBtdXRlRXhwbGljaXRseVNldCA9IHRydWU7XG4gICAgICBtdXRlZCA9ICFtdXRlZDtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgICAgcmV0dXJuIG11dGVkO1xuICAgIH0sXG4gICAgaXNNdXRlZDogKCkgPT4gbXV0ZWQsXG4gICAgc2V0QmdtVm9sdW1lKHZvbHVtZSkge1xuICAgICAgYmdtVm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBzZXRTZnhWb2x1bWUodm9sdW1lKSB7XG4gICAgICBzZnhWb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIGRpc3Bvc2UoKSB7XG4gICAgICBkaXNwb3NlZCA9IHRydWU7XG4gICAgICBzdG9wQmdtKCk7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgY29uc3QgdG9DbG9zZSA9IGN0eDtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICBtYXN0ZXJHYWluID0gbnVsbDtcbiAgICAgIGJnbUdhaW4gPSBudWxsO1xuICAgICAgc2Z4R2FpbiA9IG51bGw7XG4gICAgICB2b2lkIHRvQ2xvc2U/LmNsb3NlPy4oKS5jYXRjaCgoKSA9PiB7fSk7XG4gICAgfSxcbiAgfTtcbn1cbiIsICJpbXBvcnQgeyBjcmVhdGVBdWRpbywgdHlwZSBBdWRpb01hbmFnZXIgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvJztcbmltcG9ydCB0eXBlIHsgV2VhcG9uVGllciB9IGZyb20gJy4vdHlwZXMnO1xuXG4vKipcbiAqIFNvdW5kLUVmZmVjdHMtT25seSBwcm9jZWR1cmFsIFdlYkF1ZGlvIGVuZ2luZSAoXHU5N0YzXHU2OTdEXHUzMDZBXHUzMDU3XHUzMEZCXHU1MkI5XHU2NzlDXHU5N0YzXHUzMDZFXHUzMDdGKS5cbiAqIENvbm5lY3RzIGFsbCBzeW50aGVzaXplZCBTRlggbm9kZXMgaW50byBAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvIHNmeEdhaW5cbiAqIHNvIGdlc3R1cmUgdW5sb2NrIGFuZCBtdXRlIHBlcnNpc3RlbmNlIHdvcmsgYXV0b21hdGljYWxseS5cbiAqL1xuZXhwb3J0IGNsYXNzIFNmeEVuZ2luZSB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBub2lzZUJ1ZmZlcjogQXVkaW9CdWZmZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsYXN0Vm94ZWxTb3VuZFRpbWUgPSAwO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAsXG4gICAgICBzZnhWb2x1bWU6IDAuNzIsXG4gICAgICBtdXRlU3RvcmFnZUtleTogJ21vZV9wYW56ZXJfbXV0ZV92MScsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgdW5sb2NrKCk6IHZvaWQge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgdGhpcy5lbnN1cmVOb2lzZUJ1ZmZlcigpO1xuICB9XG5cbiAgcHVibGljIGlzTXV0ZWQoKTogYm9vbGVhbiB7XG4gICAgcmV0dXJuIHRoaXMuYXVkaW8uaXNNdXRlZCgpO1xuICB9XG5cbiAgcHVibGljIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICByZXR1cm4gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBwdWJsaWMgc3VzcGVuZCgpOiB2b2lkIHtcbiAgICBjb25zdCBjdHggPSB0aGlzLmF1ZGlvLmNvbnRleHQ7XG4gICAgaWYgKGN0eCAmJiBjdHguc3RhdGUgPT09ICdydW5uaW5nJykge1xuICAgICAgdm9pZCBjdHguc3VzcGVuZCgpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyByZXN1bWUoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGlmIChjdHggJiYgY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyAmJiAhdGhpcy5hdWRpby5pc011dGVkKCkpIHtcbiAgICAgIHZvaWQgY3R4LnJlc3VtZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZ2V0Q3R4QW5kT3V0KCk6IHsgY3R4OiBBdWRpb0NvbnRleHQ7IG91dDogR2Fpbk5vZGUgfSB8IG51bGwge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMuYXVkaW8uc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0IHx8IGN0eC5zdGF0ZSAhPT0gJ3J1bm5pbmcnKSByZXR1cm4gbnVsbDtcbiAgICB0aGlzLmVuc3VyZU5vaXNlQnVmZmVyKCk7XG4gICAgcmV0dXJuIHsgY3R4LCBvdXQgfTtcbiAgfVxuXG4gIHByaXZhdGUgZW5zdXJlTm9pc2VCdWZmZXIoKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGlmICghY3R4IHx8IHRoaXMubm9pc2VCdWZmZXIpIHJldHVybjtcbiAgICBjb25zdCBsZW5ndGggPSBNYXRoLmZsb29yKGN0eC5zYW1wbGVSYXRlICogMC42KTtcbiAgICBjb25zdCBidWZmZXIgPSBjdHguY3JlYXRlQnVmZmVyKDEsIGxlbmd0aCwgY3R4LnNhbXBsZVJhdGUpO1xuICAgIGNvbnN0IGRhdGEgPSBidWZmZXIuZ2V0Q2hhbm5lbERhdGEoMCk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBsZW5ndGg7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IE1hdGgucmFuZG9tKCkgKiAyIC0gMTtcbiAgICB9XG4gICAgdGhpcy5ub2lzZUJ1ZmZlciA9IGJ1ZmZlcjtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q2Fubm9uKHRpZXI6IFdlYXBvblRpZXIpOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuXG4gICAgaWYgKHRpZXIgPT09ICdzaGltZWppJykge1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgzNDAsIHQpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDg1LCB0ICsgMC4xMSk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4zMiwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMTIpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMTMpO1xuICAgICAgdGhpcy5wbGF5Tm9pc2VCdXJzdCgwLjA2LCA5MDAsIDAuMTYpO1xuICAgIH0gZWxzZSBpZiAodGllciA9PT0gJ2VyaW5naScpIHtcbiAgICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjgwLCB0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg1NSwgdCArIDAuMTgpO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzYsIHQpO1xuICAgICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjIpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMjEpO1xuICAgICAgdGhpcy5wbGF5Tm9pc2VCdXJzdCgwLjExLCAxNDAwLCAwLjI0KTtcbiAgICB9IGVsc2UgaWYgKHRpZXIgPT09ICdtYXRzdXRha2UnKSB7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjEwLCB0KTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgzNiwgdCArIDAuMjgpO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuNSwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMyk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4zMSk7XG4gICAgICB0aGlzLnBsYXlOb2lzZUJ1cnN0KDAuMjIsIDYyMCwgMC4zNCk7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIGdpYW50X21hdHN1dGFrZVxuICAgICAgb3NjLnR5cGUgPSAnc2F3dG9vdGgnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNzUsIHQpO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDI4LCB0ICsgMC40Mik7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC41NSwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNDUpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuNDYpO1xuICAgICAgdGhpcy5wbGF5Tm9pc2VCdXJzdCgwLjM0LCA0ODAsIDAuNDQpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBwbGF5RW5va2lTaG90KCk6IHZvaWQge1xuICAgIGNvbnN0IGlvID0gdGhpcy5nZXRDdHhBbmRPdXQoKTtcbiAgICBpZiAoIWlvKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaW87XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NxdWFyZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg3ODAgKyBNYXRoLnJhbmRvbSgpICogMTQwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjQwLCB0ICsgMC4wNDUpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjExLCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMDUpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydCh0KTtcbiAgICBvc2Muc3RvcCh0ICsgMC4wNTUpO1xuICB9XG5cbiAgcHVibGljIHBsYXlCb21iRGVwbG95KCk6IHZvaWQge1xuICAgIGNvbnN0IGlvID0gdGhpcy5nZXRDdHhBbmRPdXQoKTtcbiAgICBpZiAoIWlvKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaW87XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNDIwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTgwLCB0ICsgMC4xNCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjgsIHQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xNSk7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjE2KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Qm9tYkV4cGxvZGUoKTogdm9pZCB7XG4gICAgY29uc3QgaW8gPSB0aGlzLmdldEN0eEFuZE91dCgpO1xuICAgIGlmICghaW8pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBpbztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTQwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjYsIHQgKyAwLjQ4KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC42LCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNSk7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjUyKTtcbiAgICB0aGlzLnBsYXlOb2lzZUJ1cnN0KDAuNDIsIDQyMCwgMC40OCk7XG4gIH1cblxuICBwdWJsaWMgcGxheVZveGVsU2hhdHRlcihzY2FsZSA9IDEpOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgaWYgKHQgLSB0aGlzLmxhc3RWb3hlbFNvdW5kVGltZSA8IDAuMDQ1KSByZXR1cm47XG4gICAgdGhpcy5sYXN0Vm94ZWxTb3VuZFRpbWUgPSB0O1xuXG4gICAgLy8gQ3J1bmNoeSB3b29kZW4vc3RvbmUgY2xhdHRlciBwb3BcbiAgICB0aGlzLnBsYXlOb2lzZUJ1cnN0KDAuMDkgKiBzY2FsZSwgMTIwMCArIE1hdGgucmFuZG9tKCkgKiA1MDAsIE1hdGgubWluKDAuMjgsIDAuMTggKiBzY2FsZSkpO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc3F1YXJlJztcbiAgICBjb25zdCBiYXNlRnJlcSA9IDI2MCArIE1hdGgucmFuZG9tKCkgKiAxOTA7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShiYXNlRnJlcSwgdCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGJhc2VGcmVxICogMC40NSwgdCArIDAuMDYpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjExLCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMDcpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydCh0KTtcbiAgICBvc2Muc3RvcCh0ICsgMC4wNzUpO1xuICB9XG5cbiAgcHVibGljIHBsYXlUcmVlRmFsbCgpOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxOTAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg1MiwgdCArIDAuMjQpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjMsIHQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yNik7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjI3KTtcbiAgICB0aGlzLnBsYXlOb2lzZUJ1cnN0KDAuMTgsIDcwMCwgMC4yMik7XG4gIH1cblxuICBwdWJsaWMgcGxheUVuZW15RXhwbG9kZShpc0Jvc3MgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IGlvID0gdGhpcy5nZXRDdHhBbmRPdXQoKTtcbiAgICBpZiAoIWlvKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaW87XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBkdXIgPSBpc0Jvc3MgPyAwLjkgOiAwLjM4O1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShpc0Jvc3MgPyAxMjAgOiAxODAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgyNCwgdCArIGR1cik7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKGlzQm9zcyA/IDAuNjUgOiAwLjQ0LCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIGR1cik7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyBkdXIgKyAwLjAyKTtcblxuICAgIHRoaXMucGxheU5vaXNlQnVyc3QoZHVyICogMC45LCBpc0Jvc3MgPyAzNjAgOiA1NDAsIGlzQm9zcyA/IDAuNTUgOiAwLjM2KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5U3BvcmVQaWNrdXAoKTogdm9pZCB7XG4gICAgY29uc3QgaW8gPSB0aGlzLmdldEN0eEFuZE91dCgpO1xuICAgIGlmICghaW8pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBpbztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2MjAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxMDQwLCB0ICsgMC4wOSk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTYsIHQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4xKTtcbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMTEpO1xuICB9XG5cbiAgcHVibGljIHBsYXlFdm9sdXRpb24oaXNNYXg6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgbm90ZXMgPSBpc01heCA/IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5LCAxMDQ2LjUsIDEzMTguNV0gOiBbNDQwLCA1NTQuMzcsIDY1OS4yNSwgODgwXTtcbiAgICBub3Rlcy5mb3JFYWNoKChmcmVxLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gaXNNYXggPyAnc2F3dG9vdGgnIDogJ3RyaWFuZ2xlJztcbiAgICAgIGNvbnN0IHN0ID0gdCArIGlkeCAqIDAuMDY1O1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCBzdCk7XG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoaXNNYXggPyAwLjIgOiAwLjE4LCBzdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgc3QgKyAoaXNNYXggPyAwLjMyIDogMC4yKSk7XG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHN0KTtcbiAgICAgIG9zYy5zdG9wKHN0ICsgKGlzTWF4ID8gMC4zNCA6IDAuMjIpKTtcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5Q291bnRkb3duKGlzR286IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9IGlzR28gPyAndHJpYW5nbGUnIDogJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoaXNHbyA/IDg4MCA6IDQ0MCwgdCk7XG4gICAgaWYgKGlzR28pIHtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTE3NC42NiwgdCArIDAuMDgpO1xuICAgIH1cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yOCwgdCk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAoaXNHbyA/IDAuMzUgOiAwLjE4KSk7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAoaXNHbyA/IDAuMzcgOiAwLjIpKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5UGxheWVySGl0KCk6IHZvaWQge1xuICAgIGNvbnN0IGlvID0gdGhpcy5nZXRDdHhBbmRPdXQoKTtcbiAgICBpZiAoIWlvKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaW87XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3Nhd3Rvb3RoJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE1MCwgdCk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDQ4LCB0ICsgMC4xOCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzUsIHQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yKTtcbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQodCk7XG4gICAgb3NjLnN0b3AodCArIDAuMjEpO1xuICAgIHRoaXMucGxheU5vaXNlQnVyc3QoMC4xNCwgNTAwLCAwLjI1KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VWlDbGljaygpOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg2NDAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSg5MjAsIHQgKyAwLjA1KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yLCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMDYpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydCh0KTtcbiAgICBvc2Muc3RvcCh0ICsgMC4wNjUpO1xuICB9XG5cbiAgcHVibGljIHBsYXlUaXRsZUJvb20oKTogdm9pZCB7XG4gICAgdGhpcy5wbGF5Q2Fubm9uKCdtYXRzdXRha2UnKTtcbiAgICBzZXRUaW1lb3V0KCgpID0+IHRoaXMucGxheVRyZWVGYWxsKCksIDkwKTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VWZvVGVsZWdyYXBoKCk6IHZvaWQge1xuICAgIGNvbnN0IGlvID0gdGhpcy5nZXRDdHhBbmRPdXQoKTtcbiAgICBpZiAoIWlvKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaW87XG4gICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNTIwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTQ4MCwgdCArIDAuMzYpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE0LCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMzgpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydCh0KTtcbiAgICBvc2Muc3RvcCh0ICsgMC40KTtcbiAgfVxuXG4gIHB1YmxpYyBwbGF5VWZvTGFzZXIoKTogdm9pZCB7XG4gICAgY29uc3QgaW8gPSB0aGlzLmdldEN0eEFuZE91dCgpO1xuICAgIGlmICghaW8pIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBpbztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2F3dG9vdGgnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTgwLCB0KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTYwLCB0ICsgMC4zNCk7XG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMzIsIHQpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4zNik7XG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KHQpO1xuICAgIG9zYy5zdG9wKHQgKyAwLjM4KTtcbiAgICB0aGlzLnBsYXlOb2lzZUJ1cnN0KDAuMjQsIDE4MDAsIDAuMik7XG4gIH1cblxuICBwdWJsaWMgcGxheVBhcnRCcmVhaygpOiB2b2lkIHtcbiAgICBjb25zdCBpbyA9IHRoaXMuZ2V0Q3R4QW5kT3V0KCk7XG4gICAgaWYgKCFpbykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGlvO1xuICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgyMjAsIHQpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgzNCwgdCArIDAuNTIpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjU2LCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNTUpO1xuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydCh0KTtcbiAgICBvc2Muc3RvcCh0ICsgMC41Nyk7XG4gICAgdGhpcy5wbGF5Tm9pc2VCdXJzdCgwLjQyLCA2NTAsIDAuNDQpO1xuICB9XG5cbiAgcHJpdmF0ZSBwbGF5Tm9pc2VCdXJzdChkdXJhdGlvbjogbnVtYmVyLCBmaWx0ZXJGcmVxOiBudW1iZXIsIHZvbHVtZTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgaW8gPSB0aGlzLmdldEN0eEFuZE91dCgpO1xuICAgIGlmICghaW8gfHwgIXRoaXMubm9pc2VCdWZmZXIpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBpbztcbiAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBzcmMuYnVmZmVyID0gdGhpcy5ub2lzZUJ1ZmZlcjtcbiAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgZmlsdGVyLnR5cGUgPSAnbG93cGFzcyc7XG4gICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmaWx0ZXJGcmVxLCB0KTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUodm9sdW1lLCB0KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIGR1cmF0aW9uKTtcbiAgICBzcmMuY29ubmVjdChmaWx0ZXIpO1xuICAgIGZpbHRlci5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIHNyYy5zdGFydCh0KTtcbiAgICBzcmMuc3RvcCh0ICsgZHVyYXRpb24gKyAwLjAxKTtcbiAgfVxufVxuIiwgImltcG9ydCAqIGFzIFRIUkVFIGZyb20gJ3RocmVlJztcbmltcG9ydCB0eXBlIHsgQm9zc1BhcnROYW1lLCBCb3NzUGFydFNuYXBzaG90LCBFbmVteUtpbmQgfSBmcm9tICcuL3R5cGVzJztcbmltcG9ydCB0eXBlIHsgR2FtZVRleHR1cmVzIH0gZnJvbSAnLi90ZXh0dXJlcyc7XG5pbXBvcnQgdHlwZSB7IEZvcmVzdFdvcmxkIH0gZnJvbSAnLi93b3JsZCc7XG5pbXBvcnQgdHlwZSB7IFZveGVsRGVzdHJ1Y3Rpb25TeXN0ZW0gfSBmcm9tICcuL3ZveGVsRGVzdHJ1Y3Rpb24nO1xuaW1wb3J0IHsgQVJFTkFfUkFESVVTIH0gZnJvbSAnLi93b3JsZCc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgRW5lbXlWb3hlbEJsb2NrIHtcbiAgbHg6IG51bWJlcjtcbiAgbHk6IG51bWJlcjtcbiAgbHo6IG51bWJlcjtcbiAgc3g6IG51bWJlcjtcbiAgc3k6IG51bWJlcjtcbiAgc3o6IG51bWJlcjtcbiAgY29sb3JIZXg6IG51bWJlcjtcbiAgaXNBcm1vcjogYm9vbGVhbjtcbiAgaW50YWN0OiBib29sZWFuO1xuICBwYXJ0PzogQm9zc1BhcnROYW1lO1xuICBsZWdTaWRlPzogLTEgfCAxO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEJvc3NQYXJ0U3RhdGUge1xuICBuYW1lOiBCb3NzUGFydE5hbWU7XG4gIGxhYmVsOiBzdHJpbmc7XG4gIGhwOiBudW1iZXI7XG4gIG1heEhwOiBudW1iZXI7XG4gIGRlc3Ryb3llZDogYm9vbGVhbjtcbiAgaGl0Rmxhc2g6IG51bWJlcjtcbiAgbG9jYWxDZW50ZXI6IFRIUkVFLlZlY3RvcjM7XG4gIGhpdFJhZGl1czogbnVtYmVyO1xuICBleHRyYU1lc2hlczogVEhSRUUuT2JqZWN0M0RbXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBFbmVteUVudGl0eSB7XG4gIGlkOiBudW1iZXI7XG4gIGtpbmQ6IEVuZW15S2luZDtcbiAgcG9zOiBUSFJFRS5WZWN0b3IzO1xuICB5YXc6IG51bWJlcjtcbiAgaHA6IG51bWJlcjtcbiAgbWF4SHA6IG51bWJlcjtcbiAgcmFkaXVzOiBudW1iZXI7XG4gIGhlaWdodDogbnVtYmVyO1xuICBzcGVlZDogbnVtYmVyO1xuICBiYXNlU3BlZWQ6IG51bWJlcjtcbiAgYWxpdmU6IGJvb2xlYW47XG4gIGlzRmx5aW5nOiBib29sZWFuO1xuICBmaXJlQ29vbGRvd246IG51bWJlcjtcbiAgc2Vjb25kYXJ5Q29vbGRvd246IG51bWJlcjtcbiAgY2hvcENvb2xkb3duOiBudW1iZXI7XG4gIGFpVGltZXI6IG51bWJlcjtcbiAgd2Fsa1BoYXNlOiBudW1iZXI7XG4gIHRhcmdldFRyZWVJZDogbnVtYmVyIHwgbnVsbDtcbiAgdm94ZWxzOiBFbmVteVZveGVsQmxvY2tbXTtcbiAgZXh0cmFHcm91cDogVEhSRUUuR3JvdXA7XG4gIHNwaW5QYXJ0czogVEhSRUUuT2JqZWN0M0RbXTtcbiAgc2NvcmVWYWx1ZTogbnVtYmVyO1xuICBzcG9yZVZhbHVlOiBudW1iZXI7XG4gIGhpdEZsYXNoOiBudW1iZXI7XG4gIC8vIFVGTyB0ZWxlZ3JhcGggKyBsYXNlciBhdHRhY2sgc3RhdGVcbiAgbGFzZXJTdGF0ZT86ICdjb29sZG93bicgfCAndGVsZWdyYXBoJyB8ICdmaXJpbmcnO1xuICBsYXNlclRpbWVyPzogbnVtYmVyO1xuICBsYXNlclRhcmdldD86IFRIUkVFLlZlY3RvcjM7XG4gIGxhc2VyRGlkSGl0UGxheWVyPzogYm9vbGVhbjtcbiAgdGVsZWdyYXBoTWVzaD86IFRIUkVFLk1lc2g7XG4gIHRlbGVncmFwaFJpbmc/OiBUSFJFRS5NZXNoO1xuICBsYXNlckJlYW1NZXNoPzogVEhSRUUuTWVzaDtcbiAgLy8gQmlwZWRhbCBCb3NzIHBhcnRzXG4gIGJvc3NQYXJ0cz86IFJlY29yZDxCb3NzUGFydE5hbWUsIEJvc3NQYXJ0U3RhdGU+O1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIERhbWFnZUVuZW15UmVzdWx0IHtcbiAga2lsbGVkOiBib29sZWFuO1xuICBkZXN0cm95ZWRQYXJ0PzogQm9zc1BhcnROYW1lO1xufVxuXG5jb25zdCBNQVhfRU5FTVlfVk9YRUxTID0gMjYwMDtcblxuZXhwb3J0IGNsYXNzIEVuZW15TWFuYWdlciB7XG4gIHB1YmxpYyByZWFkb25seSBlbmVtaWVzOiBFbmVteUVudGl0eVtdID0gW107XG4gIHB1YmxpYyByZWFkb25seSB2b3hlbE1lc2g6IFRIUkVFLkluc3RhbmNlZE1lc2g7XG4gIHB1YmxpYyByZWFkb25seSBleHRyYXNSb290OiBUSFJFRS5Hcm91cDtcbiAgcHVibGljIHJlYWRvbmx5IGZ4Um9vdDogVEhSRUUuR3JvdXA7XG5cbiAgcHJpdmF0ZSBuZXh0SWQgPSAxO1xuICBwcml2YXRlIHRleHR1cmVzOiBHYW1lVGV4dHVyZXM7XG4gIHByaXZhdGUgZHVtbXkgPSBuZXcgVEhSRUUuT2JqZWN0M0QoKTtcbiAgcHJpdmF0ZSB6ZXJvTWF0cml4ID0gbmV3IFRIUkVFLk1hdHJpeDQoKS5tYWtlU2NhbGUoMCwgMCwgMCk7XG4gIHByaXZhdGUgdG1wQ29sb3IgPSBuZXcgVEhSRUUuQ29sb3IoKTtcbiAgcHJpdmF0ZSB0bXBWZWMgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIHRtcFZlYzIgPSBuZXcgVEhSRUUuVmVjdG9yMygpO1xuICBwcml2YXRlIHVwVmVjID0gbmV3IFRIUkVFLlZlY3RvcjMoMCwgMSwgMCk7XG4gIHByaXZhdGUgdG1wUXVhdCA9IG5ldyBUSFJFRS5RdWF0ZXJuaW9uKCk7XG5cbiAgLy8gU2hhcmVkIGdlb21ldHJpZXMvbWF0ZXJpYWxzIGZvciBVRk8gdGVsZWdyYXBoICYgbGFzZXJcbiAgcHJpdmF0ZSB1bml0Q3lsR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMSwgMSwgMSwgMTAsIDEsIHRydWUpO1xuICBwcml2YXRlIHJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDAuNjgsIDEuMCwgMjQpO1xuICBwcml2YXRlIHRlbGVncmFwaE1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgY29sb3I6IDB4ZmYyYTU1LFxuICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgIG9wYWNpdHk6IDAuNzIsXG4gICAgc2lkZTogVEhSRUUuRG91YmxlU2lkZSxcbiAgICBkZXB0aFdyaXRlOiBmYWxzZSxcbiAgfSk7XG4gIHByaXZhdGUgbGFzZXJCZWFtTWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHtcbiAgICBjb2xvcjogMHgzYmY1ZmYsXG4gICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgb3BhY2l0eTogMC45MixcbiAgICBzaWRlOiBUSFJFRS5Eb3VibGVTaWRlLFxuICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICB9KTtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogVEhSRUUuU2NlbmUsIHRleHR1cmVzOiBHYW1lVGV4dHVyZXMpIHtcbiAgICB0aGlzLnRleHR1cmVzID0gdGV4dHVyZXM7XG4gICAgdGhpcy5yaW5nR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcblxuICAgIHRoaXMuZXh0cmFzUm9vdCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIHNjZW5lLmFkZCh0aGlzLmV4dHJhc1Jvb3QpO1xuXG4gICAgdGhpcy5meFJvb3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBzY2VuZS5hZGQodGhpcy5meFJvb3QpO1xuXG4gICAgY29uc3QgYm94R2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDEsIDEsIDEpO1xuICAgIGNvbnN0IGJveE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4ZmZmZmZmIH0pO1xuICAgIHRoaXMudm94ZWxNZXNoID0gbmV3IFRIUkVFLkluc3RhbmNlZE1lc2goYm94R2VvLCBib3hNYXQsIE1BWF9FTkVNWV9WT1hFTFMpO1xuICAgIHRoaXMudm94ZWxNZXNoLmluc3RhbmNlTWF0cml4LnNldFVzYWdlKFRIUkVFLkR5bmFtaWNEcmF3VXNhZ2UpO1xuICAgIHRoaXMudm94ZWxNZXNoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMudm94ZWxNZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMudm94ZWxNZXNoLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTUFYX0VORU1ZX1ZPWEVMUzsgaSsrKSB7XG4gICAgICB0aGlzLnZveGVsTWVzaC5zZXRNYXRyaXhBdChpLCB0aGlzLnplcm9NYXRyaXgpO1xuICAgICAgdGhpcy52b3hlbE1lc2guc2V0Q29sb3JBdChpLCB0aGlzLnRtcENvbG9yLnNldEhleCgweGZmZmZmZikpO1xuICAgIH1cbiAgICB0aGlzLnZveGVsTWVzaC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgaWYgKHRoaXMudm94ZWxNZXNoLmluc3RhbmNlQ29sb3IpIHRoaXMudm94ZWxNZXNoLmluc3RhbmNlQ29sb3IubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHNjZW5lLmFkZCh0aGlzLnZveGVsTWVzaCk7XG4gIH1cblxuICBwdWJsaWMgY2xlYXIoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBlIG9mIHRoaXMuZW5lbWllcykge1xuICAgICAgdGhpcy5jbGVhbnVwRW5lbXlWaXN1YWxzKGUpO1xuICAgIH1cbiAgICB0aGlzLmVuZW1pZXMubGVuZ3RoID0gMDtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IE1BWF9FTkVNWV9WT1hFTFM7IGkrKykge1xuICAgICAgdGhpcy52b3hlbE1lc2guc2V0TWF0cml4QXQoaSwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICB9XG4gICAgdGhpcy52b3hlbE1lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBjbGVhbnVwRW5lbXlWaXN1YWxzKGU6IEVuZW15RW50aXR5KTogdm9pZCB7XG4gICAgdGhpcy5leHRyYXNSb290LnJlbW92ZShlLmV4dHJhR3JvdXApO1xuICAgIGlmIChlLnRlbGVncmFwaE1lc2gpIHRoaXMuZnhSb290LnJlbW92ZShlLnRlbGVncmFwaE1lc2gpO1xuICAgIGlmIChlLnRlbGVncmFwaFJpbmcpIHRoaXMuZnhSb290LnJlbW92ZShlLnRlbGVncmFwaFJpbmcpO1xuICAgIGlmIChlLmxhc2VyQmVhbU1lc2gpIHRoaXMuZnhSb290LnJlbW92ZShlLmxhc2VyQmVhbU1lc2gpO1xuICB9XG5cbiAgcHVibGljIHNwYXduRW5lbXkoa2luZDogRW5lbXlLaW5kLCB4OiBudW1iZXIsIHo6IG51bWJlcik6IEVuZW15RW50aXR5IHtcbiAgICBjb25zdCBleHRyYUdyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3Qgc3BpblBhcnRzOiBUSFJFRS5PYmplY3QzRFtdID0gW107XG4gICAgY29uc3Qgdm94ZWxzOiBFbmVteVZveGVsQmxvY2tbXSA9IFtdO1xuXG4gICAgbGV0IGhwID0gNDA7XG4gICAgbGV0IHJhZGl1cyA9IDIuMDtcbiAgICBsZXQgaGVpZ2h0ID0gMi42O1xuICAgIGxldCBzcGVlZCA9IDcuNTtcbiAgICBsZXQgaXNGbHlpbmcgPSBmYWxzZTtcbiAgICBsZXQgc2NvcmVWYWx1ZSA9IDIwMDtcbiAgICBsZXQgc3BvcmVWYWx1ZSA9IDE2O1xuICAgIGxldCBib3NzUGFydHM6IFJlY29yZDxCb3NzUGFydE5hbWUsIEJvc3NQYXJ0U3RhdGU+IHwgdW5kZWZpbmVkO1xuXG4gICAgaWYgKGtpbmQgPT09ICdsb2dnaW5nX3RhbmsnKSB7XG4gICAgICBocCA9IDY4O1xuICAgICAgcmFkaXVzID0gMi40O1xuICAgICAgaGVpZ2h0ID0gMi42O1xuICAgICAgc3BlZWQgPSA2Ljg7XG4gICAgICBzY29yZVZhbHVlID0gMzAwO1xuICAgICAgc3BvcmVWYWx1ZSA9IDIyO1xuICAgICAgdGhpcy5idWlsZExvZ2dpbmdUYW5rVm94ZWxzKHZveGVscywgZXh0cmFHcm91cCwgc3BpblBhcnRzKTtcbiAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICdhcm1vcmVkX2NhcicpIHtcbiAgICAgIGhwID0gNDY7XG4gICAgICByYWRpdXMgPSAyLjA7XG4gICAgICBoZWlnaHQgPSAyLjM7XG4gICAgICBzcGVlZCA9IDExLjI7XG4gICAgICBzY29yZVZhbHVlID0gMjQwO1xuICAgICAgc3BvcmVWYWx1ZSA9IDE4O1xuICAgICAgdGhpcy5idWlsZEFybW9yZWRDYXJWb3hlbHModm94ZWxzLCBleHRyYUdyb3VwLCBzcGluUGFydHMpO1xuICAgIH0gZWxzZSBpZiAoa2luZCA9PT0gJ2hlbGljb3B0ZXInKSB7XG4gICAgICBocCA9IDM4O1xuICAgICAgcmFkaXVzID0gMi4yO1xuICAgICAgaGVpZ2h0ID0gMi4yO1xuICAgICAgc3BlZWQgPSAxMi4yO1xuICAgICAgaXNGbHlpbmcgPSB0cnVlO1xuICAgICAgc2NvcmVWYWx1ZSA9IDMyMDtcbiAgICAgIHNwb3JlVmFsdWUgPSAyMjtcbiAgICAgIHRoaXMuYnVpbGRIZWxpY29wdGVyVm94ZWxzKHZveGVscywgZXh0cmFHcm91cCwgc3BpblBhcnRzKTtcbiAgICB9IGVsc2UgaWYgKGtpbmQgPT09ICd1Zm8nKSB7XG4gICAgICBocCA9IDUyO1xuICAgICAgcmFkaXVzID0gMi41NTtcbiAgICAgIGhlaWdodCA9IDEuOTtcbiAgICAgIHNwZWVkID0gMTEuMDtcbiAgICAgIGlzRmx5aW5nID0gdHJ1ZTtcbiAgICAgIHNjb3JlVmFsdWUgPSA0MjA7XG4gICAgICBzcG9yZVZhbHVlID0gMjY7XG4gICAgICB0aGlzLmJ1aWxkVWZvVm94ZWxzKHZveGVscywgZXh0cmFHcm91cCwgc3BpblBhcnRzKTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gV2F2ZSA1IEJvc3M6IEdpYW50IEJpcGVkYWwgUm9ib3RcdTMwMEVcdTY4RUVcdTY3OTdcdTk1OEJcdTc2N0FcdTY4MkFcdTVGMEZcdTRGMUFcdTc5M0VcdTMwMEZcbiAgICAgIGhwID0gMzYwOyAvLyBUb3JzbyBDb3JlIEhQIChtYWluIGtpbGwgY29uZGl0aW9uKVxuICAgICAgcmFkaXVzID0gNS40O1xuICAgICAgaGVpZ2h0ID0gMTIuNDtcbiAgICAgIHNwZWVkID0gNi4wO1xuICAgICAgc2NvcmVWYWx1ZSA9IDQwMDA7XG4gICAgICBzcG9yZVZhbHVlID0gNTA7XG4gICAgICBib3NzUGFydHMgPSB0aGlzLmJ1aWxkQmlwZWRhbEJvc3NWb3hlbHModm94ZWxzLCBleHRyYUdyb3VwLCBzcGluUGFydHMpO1xuICAgIH1cblxuICAgIGNvbnN0IHN0YXJ0WSA9XG4gICAgICBraW5kID09PSAndWZvJ1xuICAgICAgICA/IDExLjUgKyBNYXRoLnJhbmRvbSgpICogMy41XG4gICAgICAgIDoga2luZCA9PT0gJ2hlbGljb3B0ZXInXG4gICAgICAgICAgPyA4LjggKyBNYXRoLnJhbmRvbSgpICogMi44XG4gICAgICAgICAgOiAwO1xuICAgIGNvbnN0IHBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKHgsIHN0YXJ0WSwgeik7XG4gICAgZXh0cmFHcm91cC5wb3NpdGlvbi5jb3B5KHBvcyk7XG4gICAgdGhpcy5leHRyYXNSb290LmFkZChleHRyYUdyb3VwKTtcblxuICAgIGNvbnN0IGVudGl0eTogRW5lbXlFbnRpdHkgPSB7XG4gICAgICBpZDogdGhpcy5uZXh0SWQrKyxcbiAgICAgIGtpbmQsXG4gICAgICBwb3MsXG4gICAgICB5YXc6IE1hdGguYXRhbjIoLXgsIC16KSxcbiAgICAgIGhwLFxuICAgICAgbWF4SHA6IGhwLFxuICAgICAgcmFkaXVzLFxuICAgICAgaGVpZ2h0LFxuICAgICAgc3BlZWQsXG4gICAgICBiYXNlU3BlZWQ6IHNwZWVkLFxuICAgICAgYWxpdmU6IHRydWUsXG4gICAgICBpc0ZseWluZyxcbiAgICAgIGZpcmVDb29sZG93bjogMS41ICsgTWF0aC5yYW5kb20oKSAqIDEuNCxcbiAgICAgIHNlY29uZGFyeUNvb2xkb3duOiAyLjIgKyBNYXRoLnJhbmRvbSgpICogMS4yLFxuICAgICAgY2hvcENvb2xkb3duOiAwLjQsXG4gICAgICBhaVRpbWVyOiBNYXRoLnJhbmRvbSgpICogMyxcbiAgICAgIHdhbGtQaGFzZTogMCxcbiAgICAgIHRhcmdldFRyZWVJZDogbnVsbCxcbiAgICAgIHZveGVscyxcbiAgICAgIGV4dHJhR3JvdXAsXG4gICAgICBzcGluUGFydHMsXG4gICAgICBzY29yZVZhbHVlLFxuICAgICAgc3BvcmVWYWx1ZSxcbiAgICAgIGhpdEZsYXNoOiAwLFxuICAgICAgYm9zc1BhcnRzLFxuICAgIH07XG5cbiAgICBpZiAoa2luZCA9PT0gJ3VmbycpIHtcbiAgICAgIGNvbnN0IHRlbGVncmFwaE1lc2ggPSBuZXcgVEhSRUUuTWVzaCh0aGlzLnVuaXRDeWxHZW8sIHRoaXMudGVsZWdyYXBoTWF0KTtcbiAgICAgIHRlbGVncmFwaE1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgdGhpcy5meFJvb3QuYWRkKHRlbGVncmFwaE1lc2gpO1xuXG4gICAgICBjb25zdCB0ZWxlZ3JhcGhSaW5nID0gbmV3IFRIUkVFLk1lc2godGhpcy5yaW5nR2VvLCB0aGlzLnRlbGVncmFwaE1hdCk7XG4gICAgICB0ZWxlZ3JhcGhSaW5nLnZpc2libGUgPSBmYWxzZTtcbiAgICAgIHRoaXMuZnhSb290LmFkZCh0ZWxlZ3JhcGhSaW5nKTtcblxuICAgICAgY29uc3QgbGFzZXJCZWFtTWVzaCA9IG5ldyBUSFJFRS5NZXNoKHRoaXMudW5pdEN5bEdlbywgdGhpcy5sYXNlckJlYW1NYXQpO1xuICAgICAgbGFzZXJCZWFtTWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgICB0aGlzLmZ4Um9vdC5hZGQobGFzZXJCZWFtTWVzaCk7XG5cbiAgICAgIGVudGl0eS5sYXNlclN0YXRlID0gJ2Nvb2xkb3duJztcbiAgICAgIGVudGl0eS5sYXNlclRpbWVyID0gMi4wICsgTWF0aC5yYW5kb20oKSAqIDIuMDtcbiAgICAgIGVudGl0eS5sYXNlclRhcmdldCA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gICAgICBlbnRpdHkubGFzZXJEaWRIaXRQbGF5ZXIgPSBmYWxzZTtcbiAgICAgIGVudGl0eS50ZWxlZ3JhcGhNZXNoID0gdGVsZWdyYXBoTWVzaDtcbiAgICAgIGVudGl0eS50ZWxlZ3JhcGhSaW5nID0gdGVsZWdyYXBoUmluZztcbiAgICAgIGVudGl0eS5sYXNlckJlYW1NZXNoID0gbGFzZXJCZWFtTWVzaDtcbiAgICB9XG5cbiAgICB0aGlzLmVuZW1pZXMucHVzaChlbnRpdHkpO1xuICAgIHJldHVybiBlbnRpdHk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkTG9nZ2luZ1RhbmtWb3hlbHMoXG4gICAgdm94ZWxzOiBFbmVteVZveGVsQmxvY2tbXSxcbiAgICBleHRyYUdyb3VwOiBUSFJFRS5Hcm91cCxcbiAgICBzcGluUGFydHM6IFRIUkVFLk9iamVjdDNEW10sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGNvcmVDb2wgPSAweDNiM2Y0NTtcbiAgICBjb25zdCB5ZWxsb3dDb2wgPSAweGYyYjcwNTtcbiAgICBjb25zdCBkYXJrQ29sID0gMHgyNjI4MmI7XG4gICAgY29uc3QgcmVkQ29sID0gMHhkOTM4Mjk7XG5cbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogMS4wLCBsejogMCwgc3g6IDEuOCwgc3k6IDEuMCwgc3o6IDIuNiwgY29sb3JIZXg6IGNvcmVDb2wsIGlzQXJtb3I6IGZhbHNlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgZm9yIChjb25zdCBzeCBvZiBbLTEuMzUsIDEuMzVdKSB7XG4gICAgICBmb3IgKGxldCBneiA9IC0xLjI7IGd6IDw9IDEuMjsgZ3ogKz0gMC44KSB7XG4gICAgICAgIHZveGVscy5wdXNoKHsgbHg6IHN4LCBseTogMC40NSwgbHo6IGd6LCBzeDogMC41NSwgc3k6IDAuODUsIHN6OiAwLjcyLCBjb2xvckhleDogZGFya0NvbCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgICAgfVxuICAgIH1cbiAgICBmb3IgKGxldCBneCA9IC0xOyBneCA8PSAxOyBneCsrKSB7XG4gICAgICBmb3IgKGxldCBneiA9IC0xOyBneiA8PSAxOyBneisrKSB7XG4gICAgICAgIHZveGVscy5wdXNoKHtcbiAgICAgICAgICBseDogZ3ggKiAwLjg1LFxuICAgICAgICAgIGx5OiAxLjU1LFxuICAgICAgICAgIGx6OiBneiAqIDEuMDUsXG4gICAgICAgICAgc3g6IDAuODIsXG4gICAgICAgICAgc3k6IDAuNjIsXG4gICAgICAgICAgc3o6IDAuOTgsXG4gICAgICAgICAgY29sb3JIZXg6IChneCArIGd6KSAlIDIgPT09IDAgPyB5ZWxsb3dDb2wgOiAweGQ5OWIwNCxcbiAgICAgICAgICBpc0FybW9yOiB0cnVlLFxuICAgICAgICAgIGludGFjdDogdHJ1ZSxcbiAgICAgICAgfSk7XG4gICAgICB9XG4gICAgfVxuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiAyLjI1LCBsejogMC4yNSwgc3g6IDEuNCwgc3k6IDAuODUsIHN6OiAxLjM1LCBjb2xvckhleDogeWVsbG93Q29sLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDIuMzUsIGx6OiAtMC40NSwgc3g6IDEuMSwgc3k6IDAuNDIsIHN6OiAwLjIsIGNvbG9ySGV4OiByZWRDb2wsIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSB9KTtcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLjY1LCBseTogMi43LCBsejogMC45LCBzeDogMC4zNSwgc3k6IDEuMSwgc3o6IDAuMzUsIGNvbG9ySGV4OiBkYXJrQ29sLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG5cbiAgICBjb25zdCBzYXdNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHhjZmQ2ZGUsIG1ldGFsbmVzczogMC43LCByb3VnaG5lc3M6IDAuMyB9KTtcbiAgICBjb25zdCBzYXcgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgxLjE1LCAxLjE1LCAwLjE0LCAxMiksIHNhd01hdCk7XG4gICAgc2F3LnBvc2l0aW9uLnNldCgwLCAwLjg1LCAtMi4xNSk7XG4gICAgZXh0cmFHcm91cC5hZGQoc2F3KTtcbiAgICBzcGluUGFydHMucHVzaChzYXcpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZEFybW9yZWRDYXJWb3hlbHMoXG4gICAgdm94ZWxzOiBFbmVteVZveGVsQmxvY2tbXSxcbiAgICBleHRyYUdyb3VwOiBUSFJFRS5Hcm91cCxcbiAgICBzcGluUGFydHM6IFRIUkVFLk9iamVjdDNEW10sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHNsYXRlID0gMHg1YzY2NzA7XG4gICAgY29uc3Qgb2xpdmUgPSAweDZiN2E0ZjtcbiAgICBjb25zdCBkYXJrID0gMHgyNTJhMzA7XG4gICAgY29uc3Qgb3JhbmdlID0gMHhmMjdkMTY7XG5cbiAgICAvLyBDb3JlIGNoYXNzaXNcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogMC45NSwgbHo6IDAsIHN4OiAxLjUsIHN5OiAwLjg1LCBzejogMi44LCBjb2xvckhleDogZGFyaywgaXNBcm1vcjogZmFsc2UsIGludGFjdDogdHJ1ZSB9KTtcbiAgICAvLyA2IGhlYXZ5IHdoZWVsc1xuICAgIGZvciAoY29uc3Qgc3ggb2YgWy0xLjEsIDEuMV0pIHtcbiAgICAgIGZvciAoY29uc3QgZ3ogb2YgWy0xLjE1LCAwLCAxLjE1XSkge1xuICAgICAgICB2b3hlbHMucHVzaCh7IGx4OiBzeCwgbHk6IDAuNDgsIGx6OiBneiwgc3g6IDAuNDIsIHN5OiAwLjg2LCBzejogMC44MiwgY29sb3JIZXg6IDB4MWQyMDI0LCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgICB9XG4gICAgfVxuICAgIC8vIFNsb3BlZCBhcm1vcmVkIGJvZHkgcGFuZWxzXG4gICAgZm9yIChsZXQgZ3ogPSAtMTsgZ3ogPD0gMTsgZ3orKykge1xuICAgICAgdm94ZWxzLnB1c2goeyBseDogLTAuNjUsIGx5OiAxLjM4LCBsejogZ3ogKiAwLjk1LCBzeDogMC42NSwgc3k6IDAuNjUsIHN6OiAwLjksIGNvbG9ySGV4OiBvbGl2ZSwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgICAgdm94ZWxzLnB1c2goeyBseDogMC42NSwgbHk6IDEuMzgsIGx6OiBneiAqIDAuOTUsIHN4OiAwLjY1LCBzeTogMC42NSwgc3o6IDAuOSwgY29sb3JIZXg6IHNsYXRlLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgfVxuICAgIC8vIEZyb250IGJ1bGxiYXIgJiB2aXNvclxuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiAxLjE1LCBsejogLTEuNiwgc3g6IDEuNzUsIHN5OiAwLjUsIHN6OiAwLjM1LCBjb2xvckhleDogb3JhbmdlLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDEuOTIsIGx6OiAwLjEsIHN4OiAxLjE1LCBzeTogMC42Miwgc3o6IDEuMTUsIGNvbG9ySGV4OiBzbGF0ZSwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiAxLjk4LCBsejogLTAuNTIsIHN4OiAwLjg2LCBzeTogMC4yOCwgc3o6IDAuMTYsIGNvbG9ySGV4OiAweGZmM2IzYiwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuXG4gICAgLy8gUm9vZiBhdXRvY2Fubm9uIGJhcnJlbFxuICAgIGNvbnN0IGd1bk1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweDMzMzk0MCwgbWV0YWxuZXNzOiAwLjYsIHJvdWdobmVzczogMC4zNSB9KTtcbiAgICBjb25zdCBndW4gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjExLCAwLjEzLCAxLjUsIDgpLCBndW5NYXQpO1xuICAgIGd1bi5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgZ3VuLnBvc2l0aW9uLnNldCgwLCAyLjAyLCAtMS4yNSk7XG4gICAgZXh0cmFHcm91cC5hZGQoZ3VuKTtcbiAgICBzcGluUGFydHMucHVzaChndW4pO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZEhlbGljb3B0ZXJWb3hlbHMoXG4gICAgdm94ZWxzOiBFbmVteVZveGVsQmxvY2tbXSxcbiAgICBleHRyYUdyb3VwOiBUSFJFRS5Hcm91cCxcbiAgICBzcGluUGFydHM6IFRIUkVFLk9iamVjdDNEW10sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGJvZHlDb2wgPSAweDNjNGI1OTtcbiAgICBjb25zdCBhY2NlbnQgPSAweGYyYjcwNTtcbiAgICBjb25zdCBnbGFzcyA9IDB4NTZkOGZmO1xuICAgIGNvbnN0IGRhcmsgPSAweDIyMjgzMDtcblxuICAgIC8vIENvcmUgZnVzZWxhZ2VcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogMCwgbHo6IDAsIHN4OiAxLjM1LCBzeTogMS4wNSwgc3o6IDIuMSwgY29sb3JIZXg6IGJvZHlDb2wsIGlzQXJtb3I6IGZhbHNlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgLy8gQ29ja3BpdCBnbGFzcyBub3NlXG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IC0wLjA1LCBsejogLTEuMzUsIHN4OiAxLjE1LCBzeTogMC44Miwgc3o6IDAuOSwgY29sb3JIZXg6IGdsYXNzLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDAuNTgsIGx6OiAtMC4xLCBzeDogMS4wLCBzeTogMC40Miwgc3o6IDEuNCwgY29sb3JIZXg6IGFjY2VudCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgIC8vIFNpZGUgd2VhcG9uIHBvZHNcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAtMS4yLCBseTogLTAuMTgsIGx6OiAtMC4yLCBzeDogMC44NSwgc3k6IDAuNDUsIHN6OiAxLjE1LCBjb2xvckhleDogZGFyaywgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgIHZveGVscy5wdXNoKHsgbHg6IDEuMiwgbHk6IC0wLjE4LCBsejogLTAuMiwgc3g6IDAuODUsIHN5OiAwLjQ1LCBzejogMS4xNSwgY29sb3JIZXg6IGRhcmssIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSB9KTtcbiAgICAvLyBUYWlsIGJvb20gKyBmaW5cbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogMC4xMiwgbHo6IDEuNzUsIHN4OiAwLjQ4LCBzeTogMC40Niwgc3o6IDEuNywgY29sb3JIZXg6IGJvZHlDb2wsIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSB9KTtcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogMC41OCwgbHo6IDIuNTUsIHN4OiAwLjI1LCBzeTogMS4xNSwgc3o6IDAuNjIsIGNvbG9ySGV4OiBhY2NlbnQsIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSB9KTtcblxuICAgIC8vIE1haW4gb3ZlcmhlYWQgc3Bpbm5pbmcgcm90b3JcbiAgICBjb25zdCByb3Rvck1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7IGNvbG9yOiAweGU2ZjdmZiwgdHJhbnNwYXJlbnQ6IHRydWUsIG9wYWNpdHk6IDAuNzggfSk7XG4gICAgY29uc3Qgcm90b3JHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIHJvdG9yR3JvdXAucG9zaXRpb24uc2V0KDAsIDEuMDIsIDApO1xuICAgIGNvbnN0IGJsYWRlMSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSg1LjIsIDAuMDgsIDAuMzQpLCByb3Rvck1hdCk7XG4gICAgY29uc3QgYmxhZGUyID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMzQsIDAuMDgsIDUuMiksIHJvdG9yTWF0KTtcbiAgICByb3Rvckdyb3VwLmFkZChibGFkZTEsIGJsYWRlMik7XG4gICAgZXh0cmFHcm91cC5hZGQocm90b3JHcm91cCk7XG4gICAgc3BpblBhcnRzLnB1c2gocm90b3JHcm91cCk7XG4gIH1cblxuICBwcml2YXRlIGJ1aWxkVWZvVm94ZWxzKFxuICAgIHZveGVsczogRW5lbXlWb3hlbEJsb2NrW10sXG4gICAgZXh0cmFHcm91cDogVEhSRUUuR3JvdXAsXG4gICAgc3BpblBhcnRzOiBUSFJFRS5PYmplY3QzRFtdLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBzaWx2ZXIgPSAweGNmZDllNjtcbiAgICBjb25zdCBtZXRhbCA9IDB4N2U4ZWEzO1xuICAgIGNvbnN0IGRvbWVDb2wgPSAweDVkZjJmZjtcbiAgICBjb25zdCByaW1Db2wgPSAweGZmNDJhMTtcblxuICAgIC8vIENlbnRyYWwgY29yZVxuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiAwLCBsejogMCwgc3g6IDIuMiwgc3k6IDAuNzUsIHN6OiAyLjIsIGNvbG9ySGV4OiBtZXRhbCwgaXNBcm1vcjogZmFsc2UsIGludGFjdDogdHJ1ZSB9KTtcbiAgICAvLyBHbG93aW5nIGdsYXNzIGRvbWUgb24gdG9wXG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDAuNjgsIGx6OiAwLCBzeDogMS42NSwgc3k6IDAuNzgsIHN6OiAxLjY1LCBjb2xvckhleDogZG9tZUNvbCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuICAgIC8vIFVuZGVyc2lkZSBsYXNlciBlbWl0dGVyXG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IC0wLjU4LCBsejogMCwgc3g6IDEuMDUsIHN5OiAwLjQ1LCBzejogMS4wNSwgY29sb3JIZXg6IHJpbUNvbCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlIH0pO1xuXG4gICAgLy8gOC1zZWdtZW50IGNpcmN1bGFyIHNhdWNlciByaW0gdm94ZWxzXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA4OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChpIC8gOCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHIgPSAxLjk1O1xuICAgICAgdm94ZWxzLnB1c2goe1xuICAgICAgICBseDogTWF0aC5jb3MoYW5nKSAqIHIsXG4gICAgICAgIGx5OiAwLFxuICAgICAgICBsejogTWF0aC5zaW4oYW5nKSAqIHIsXG4gICAgICAgIHN4OiAxLjE1LFxuICAgICAgICBzeTogMC41NSxcbiAgICAgICAgc3o6IDEuMTUsXG4gICAgICAgIGNvbG9ySGV4OiBpICUgMiA9PT0gMCA/IHNpbHZlciA6IDB4OWZiMGM0LFxuICAgICAgICBpc0FybW9yOiB0cnVlLFxuICAgICAgICBpbnRhY3Q6IHRydWUsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBTcGlubmluZyBuZW9uIHJpbmcgbGlnaHRzXG4gICAgY29uc3QgcmluZ0dyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3QgbGlnaHRNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZjUyYjggfSk7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChpIC8gNikgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IGJ1bGIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zOCwgMC4zOCwgMC4zOCksIGxpZ2h0TWF0KTtcbiAgICAgIGJ1bGIucG9zaXRpb24uc2V0KE1hdGguY29zKGFuZykgKiAyLjU1LCAwLjA1LCBNYXRoLnNpbihhbmcpICogMi41NSk7XG4gICAgICByaW5nR3JvdXAuYWRkKGJ1bGIpO1xuICAgIH1cbiAgICBleHRyYUdyb3VwLmFkZChyaW5nR3JvdXApO1xuICAgIHNwaW5QYXJ0cy5wdXNoKHJpbmdHcm91cCk7XG4gIH1cblxuICAvKipcbiAgICogQnVpbGRzIFdhdmUgNSBHaWFudCBCaXBlZGFsIFJvYm90XHUzMDBFXHU2OEVFXHU2Nzk3XHU5NThCXHU3NjdBXHU2ODJBXHU1RjBGXHU0RjFBXHU3OTNFXHUzMDBGd2l0aCA0IGRlc3RydWN0aWJsZSBwYXJ0czpcbiAgICogLSBsZWdzICh3YWxraW5nIGJpcGVkYWwgbGVncylcbiAgICogLSBsZWZ0X2FybSAocm90YXJ5IHNhdyArIGhlYXZ5IGNhbm5vbilcbiAgICogLSByaWdodF9hcm0gKHRyaXBsZSBtaXNzaWxlL2Nhbm5vbiBwb2QpXG4gICAqIC0gY29yZSAodG9yc28gKyBnbG93aW5nIHJlYWN0b3IgKyBzaWduYm9hcmQ7IGRlc3Ryb3lpbmcgY29yZSBraWxscyBib3NzKVxuICAgKi9cbiAgcHJpdmF0ZSBidWlsZEJpcGVkYWxCb3NzVm94ZWxzKFxuICAgIHZveGVsczogRW5lbXlWb3hlbEJsb2NrW10sXG4gICAgZXh0cmFHcm91cDogVEhSRUUuR3JvdXAsXG4gICAgc3BpblBhcnRzOiBUSFJFRS5PYmplY3QzRFtdLFxuICApOiBSZWNvcmQ8Qm9zc1BhcnROYW1lLCBCb3NzUGFydFN0YXRlPiB7XG4gICAgY29uc3QgeWVsbG93ID0gMHhmNGI0MDA7XG4gICAgY29uc3QgYW1iZXIgPSAweGQ5OGEwMDtcbiAgICBjb25zdCBkYXJrID0gMHgyNjJhMzA7XG4gICAgY29uc3Qgc3RlZWwgPSAweDRmNTg2MztcbiAgICBjb25zdCByZWQgPSAweGZmMmIzYTtcbiAgICBjb25zdCBjb3JlR2xvdyA9IDB4ZmY3NzAwO1xuXG4gICAgY29uc3QgbGVmdEFybUV4dHJhczogVEhSRUUuT2JqZWN0M0RbXSA9IFtdO1xuICAgIGNvbnN0IHJpZ2h0QXJtRXh0cmFzOiBUSFJFRS5PYmplY3QzRFtdID0gW107XG4gICAgY29uc3QgbGVnRXh0cmFzOiBUSFJFRS5PYmplY3QzRFtdID0gW107XG4gICAgY29uc3QgY29yZUV4dHJhczogVEhSRUUuT2JqZWN0M0RbXSA9IFtdO1xuXG4gICAgLy8gPT09PT0gMS4gTEVHUyAocGFydDogJ2xlZ3MnLCB5ID0gMC41IC4uIDQuNCkgPT09PT1cbiAgICBmb3IgKGNvbnN0IHNpZGUgb2YgWy0xLCAxXSBhcyBjb25zdCkge1xuICAgICAgY29uc3QgbHhCYXNlID0gc2lkZSAqIDIuMDU7XG4gICAgICAvLyBCaWcgc3RvbXB5IGZvb3RcbiAgICAgIHZveGVscy5wdXNoKHsgbHg6IGx4QmFzZSwgbHk6IDAuNTUsIGx6OiAtMC4zNSwgc3g6IDEuOSwgc3k6IDEuMCwgc3o6IDIuNywgY29sb3JIZXg6IGRhcmssIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2xlZ3MnLCBsZWdTaWRlOiBzaWRlIH0pO1xuICAgICAgLy8gTG93ZXIgc2hpblxuICAgICAgdm94ZWxzLnB1c2goeyBseDogbHhCYXNlLCBseTogMS43NSwgbHo6IDAuMSwgc3g6IDEuNDUsIHN5OiAxLjUsIHN6OiAxLjU1LCBjb2xvckhleDogeWVsbG93LCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdsZWdzJywgbGVnU2lkZTogc2lkZSB9KTtcbiAgICAgIC8vIEtuZWUgZ3VhcmRcbiAgICAgIHZveGVscy5wdXNoKHsgbHg6IGx4QmFzZSwgbHk6IDIuNTUsIGx6OiAtMC42NSwgc3g6IDEuNTUsIHN5OiAwLjg1LCBzejogMC43NSwgY29sb3JIZXg6IGFtYmVyLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdsZWdzJywgbGVnU2lkZTogc2lkZSB9KTtcbiAgICAgIC8vIFVwcGVyIHRoaWdoXG4gICAgICB2b3hlbHMucHVzaCh7IGx4OiBseEJhc2UsIGx5OiAzLjQ1LCBsejogMCwgc3g6IDEuNTUsIHN5OiAxLjU1LCBzejogMS42NSwgY29sb3JIZXg6IHN0ZWVsLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdsZWdzJywgbGVnU2lkZTogc2lkZSB9KTtcbiAgICB9XG4gICAgLy8gUGVsdmlzIGpvaW50XG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDQuMzUsIGx6OiAwLCBzeDogNC40LCBzeTogMS4wNSwgc3o6IDIuNCwgY29sb3JIZXg6IGRhcmssIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2xlZ3MnIH0pO1xuXG4gICAgLy8gPT09PT0gMi4gVE9SU08gQ09SRSAocGFydDogJ2NvcmUnLCB5ID0gNS4wIC4uIDkuNikgPT09PT1cbiAgICAvLyBJbm5lciB0b3JzbyBmcmFtZSAoc3RheXMgdW50aWwgY29yZSBkZXN0cm95ZWQpXG4gICAgdm94ZWxzLnB1c2goeyBseDogMCwgbHk6IDYuOSwgbHo6IDAsIHN4OiAzLjgsIHN5OiAzLjQsIHN6OiAyLjgsIGNvbG9ySGV4OiBzdGVlbCwgaXNBcm1vcjogZmFsc2UsIGludGFjdDogdHJ1ZSwgcGFydDogJ2NvcmUnIH0pO1xuICAgIC8vIEdsb3dpbmcgY2hlc3QgcmVhY3RvciBjb3JlIVxuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiA2Ljk1LCBsejogLTEuNzgsIHN4OiAxLjY1LCBzeTogMS42NSwgc3o6IDAuNTUsIGNvbG9ySGV4OiByZWQsIGlzQXJtb3I6IGZhbHNlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdjb3JlJyB9KTtcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogNi45NSwgbHo6IC0xLjk2LCBzeDogMC45LCBzeTogMC45LCBzejogMC4zNSwgY29sb3JIZXg6IGNvcmVHbG93LCBpc0FybW9yOiBmYWxzZSwgaW50YWN0OiB0cnVlLCBwYXJ0OiAnY29yZScgfSk7XG4gICAgLy8gUGVlbGFibGUgdG9yc28gYXJtb3IgYmxvY2tzXG4gICAgZm9yIChsZXQgZ3ggPSAtMTsgZ3ggPD0gMTsgZ3grKykge1xuICAgICAgZm9yIChsZXQgZ3kgPSAwOyBneSA8IDM7IGd5KyspIHtcbiAgICAgICAgaWYgKGd4ID09PSAwICYmIGd5ID09PSAxKSBjb250aW51ZTsgLy8ga2VlcCByZWFjdG9yIHZpc2libGUgaW4gY2VudGVyXG4gICAgICAgIHZveGVscy5wdXNoKHtcbiAgICAgICAgICBseDogZ3ggKiAxLjU1LFxuICAgICAgICAgIGx5OiA1LjU1ICsgZ3kgKiAxLjM1LFxuICAgICAgICAgIGx6OiAtMS40NSxcbiAgICAgICAgICBzeDogMS40NSxcbiAgICAgICAgICBzeTogMS4yNSxcbiAgICAgICAgICBzejogMC42NSxcbiAgICAgICAgICBjb2xvckhleDogKGd4ICsgZ3kpICUgMiA9PT0gMCA/IHllbGxvdyA6IGFtYmVyLFxuICAgICAgICAgIGlzQXJtb3I6IHRydWUsXG4gICAgICAgICAgaW50YWN0OiB0cnVlLFxuICAgICAgICAgIHBhcnQ6ICdjb3JlJyxcbiAgICAgICAgfSk7XG4gICAgICAgIHZveGVscy5wdXNoKHtcbiAgICAgICAgICBseDogZ3ggKiAxLjU1LFxuICAgICAgICAgIGx5OiA1LjU1ICsgZ3kgKiAxLjM1LFxuICAgICAgICAgIGx6OiAxLjQ1LFxuICAgICAgICAgIHN4OiAxLjQ1LFxuICAgICAgICAgIHN5OiAxLjI1LFxuICAgICAgICAgIHN6OiAwLjY1LFxuICAgICAgICAgIGNvbG9ySGV4OiAoZ3ggKyBneSkgJSAyID09PSAwID8gYW1iZXIgOiB5ZWxsb3csXG4gICAgICAgICAgaXNBcm1vcjogdHJ1ZSxcbiAgICAgICAgICBpbnRhY3Q6IHRydWUsXG4gICAgICAgICAgcGFydDogJ2NvcmUnLFxuICAgICAgICB9KTtcbiAgICAgIH1cbiAgICB9XG4gICAgLy8gSGVhZCAvIGNvbW1hbmQgY29ja3BpdCArIHR3aW4gc21va2VzdGFja3NcbiAgICB2b3hlbHMucHVzaCh7IGx4OiAwLCBseTogOS40NSwgbHo6IC0wLjIsIHN4OiAyLjYsIHN5OiAxLjQsIHN6OiAyLjIsIGNvbG9ySGV4OiB5ZWxsb3csIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2NvcmUnIH0pO1xuICAgIHZveGVscy5wdXNoKHsgbHg6IDAsIGx5OiA5LjU1LCBsejogLTEuMzUsIHN4OiAyLjEsIHN5OiAwLjUyLCBzejogMC4yNSwgY29sb3JIZXg6IHJlZCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlLCBwYXJ0OiAnY29yZScgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogLTEuOSwgbHk6IDkuOCwgbHo6IDEuMzUsIHN4OiAwLjcyLCBzeTogMi4yLCBzejogMC43MiwgY29sb3JIZXg6IGRhcmssIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2NvcmUnIH0pO1xuICAgIHZveGVscy5wdXNoKHsgbHg6IDEuOSwgbHk6IDkuOCwgbHo6IDEuMzUsIHN4OiAwLjcyLCBzeTogMi4yLCBzejogMC43MiwgY29sb3JIZXg6IGRhcmssIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2NvcmUnIH0pO1xuXG4gICAgLy8gQ29ycG9yYXRlIHNpZ25ib2FyZCBcdTMwMEVcdTY4RUVcdTY3OTdcdTk1OEJcdTc2N0FcdTY4MkFcdTVGMEZcdTRGMUFcdTc5M0VcdTMwMEYgbW91bnRlZCBwcm91ZGx5IG9uIHRvcCBvZiB0aGUgYmlwZWRhbCBib3NzIVxuICAgIGNvbnN0IHNpZ25Cb2FyZCA9IG5ldyBUSFJFRS5NZXNoKFxuICAgICAgbmV3IFRIUkVFLkJveEdlb21ldHJ5KDYuOCwgMS42NSwgMC4zNiksXG4gICAgICBbXG4gICAgICAgIG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4MjIyMjIyIH0pLFxuICAgICAgICBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweDIyMjIyMiB9KSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHgyMjIyMjIgfSksXG4gICAgICAgIG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4MjIyMjIyIH0pLFxuICAgICAgICBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IG1hcDogdGhpcy50ZXh0dXJlcy5ib3NzU2lnbiB9KSxcbiAgICAgICAgbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBtYXA6IHRoaXMudGV4dHVyZXMuYm9zc1NpZ24gfSksXG4gICAgICBdLFxuICAgICk7XG4gICAgc2lnbkJvYXJkLnBvc2l0aW9uLnNldCgwLCAxMS40LCAtMC4yKTtcbiAgICBleHRyYUdyb3VwLmFkZChzaWduQm9hcmQpO1xuICAgIGNvcmVFeHRyYXMucHVzaChzaWduQm9hcmQpO1xuXG4gICAgLy8gPT09PT0gMy4gTEVGVCBBUk0gKHBhcnQ6ICdsZWZ0X2FybScsIHggPSAtMy40IC4uIC01LjIpID09PT09XG4gICAgdm94ZWxzLnB1c2goeyBseDogLTMuNTUsIGx5OiA3LjksIGx6OiAwLCBzeDogMS43NSwgc3k6IDEuNjUsIHN6OiAxLjg1LCBjb2xvckhleDogeWVsbG93LCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdsZWZ0X2FybScgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogLTQuMSwgbHk6IDYuNDUsIGx6OiAtMC40LCBzeDogMS4zNSwgc3k6IDEuNiwgc3o6IDEuNDUsIGNvbG9ySGV4OiBzdGVlbCwgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlLCBwYXJ0OiAnbGVmdF9hcm0nIH0pO1xuICAgIHZveGVscy5wdXNoKHsgbHg6IC00LjI1LCBseTogNS40LCBsejogLTEuNSwgc3g6IDEuNDUsIHN5OiAxLjM1LCBzejogMi4xLCBjb2xvckhleDogYW1iZXIsIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ2xlZnRfYXJtJyB9KTtcblxuICAgIGNvbnN0IHNhd01hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGRjZTJlOCwgbWV0YWxuZXNzOiAwLjcyLCByb3VnaG5lc3M6IDAuMjggfSk7XG4gICAgY29uc3QgbGVmdFNhdyA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDEuODUsIDEuODUsIDAuMjIsIDE0KSwgc2F3TWF0KTtcbiAgICBsZWZ0U2F3LnBvc2l0aW9uLnNldCgtNC4yNSwgNS40LCAtMy4yNSk7XG4gICAgZXh0cmFHcm91cC5hZGQobGVmdFNhdyk7XG4gICAgc3BpblBhcnRzLnB1c2gobGVmdFNhdyk7XG4gICAgbGVmdEFybUV4dHJhcy5wdXNoKGxlZnRTYXcpO1xuXG4gICAgLy8gPT09PT0gNC4gUklHSFQgQVJNIChwYXJ0OiAncmlnaHRfYXJtJywgeCA9ICszLjQgLi4gKzUuMikgPT09PT1cbiAgICB2b3hlbHMucHVzaCh7IGx4OiAzLjU1LCBseTogNy45LCBsejogMCwgc3g6IDEuNzUsIHN5OiAxLjY1LCBzejogMS44NSwgY29sb3JIZXg6IHllbGxvdywgaXNBcm1vcjogdHJ1ZSwgaW50YWN0OiB0cnVlLCBwYXJ0OiAncmlnaHRfYXJtJyB9KTtcbiAgICB2b3hlbHMucHVzaCh7IGx4OiA0LjEsIGx5OiA2LjQ1LCBsejogLTAuNCwgc3g6IDEuMzUsIHN5OiAxLjYsIHN6OiAxLjQ1LCBjb2xvckhleDogc3RlZWwsIGlzQXJtb3I6IHRydWUsIGludGFjdDogdHJ1ZSwgcGFydDogJ3JpZ2h0X2FybScgfSk7XG4gICAgdm94ZWxzLnB1c2goeyBseDogNC4yNSwgbHk6IDUuNSwgbHo6IC0xLjQ1LCBzeDogMS42NSwgc3k6IDEuNTUsIHN6OiAyLjMsIGNvbG9ySGV4OiBkYXJrLCBpc0FybW9yOiB0cnVlLCBpbnRhY3Q6IHRydWUsIHBhcnQ6ICdyaWdodF9hcm0nIH0pO1xuXG4gICAgY29uc3QgY2Fubm9uTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgbWFwOiB0aGlzLnRleHR1cmVzLmhhemFyZE1ldGFsLCByb3VnaG5lc3M6IDAuNTUgfSk7XG4gICAgY29uc3QgcmlnaHRQb2QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMS40LCAxLjM1LCAyLjQpLCBjYW5ub25NYXQpO1xuICAgIHJpZ2h0UG9kLnBvc2l0aW9uLnNldCg0LjI1LCA1LjUsIC0yLjk1KTtcbiAgICBleHRyYUdyb3VwLmFkZChyaWdodFBvZCk7XG4gICAgcmlnaHRBcm1FeHRyYXMucHVzaChyaWdodFBvZCk7XG5cbiAgICByZXR1cm4ge1xuICAgICAgbGVmdF9hcm06IHtcbiAgICAgICAgbmFtZTogJ2xlZnRfYXJtJyxcbiAgICAgICAgbGFiZWw6ICdcdTVERTZcdTgxNTUnLFxuICAgICAgICBocDogMTQwLFxuICAgICAgICBtYXhIcDogMTQwLFxuICAgICAgICBkZXN0cm95ZWQ6IGZhbHNlLFxuICAgICAgICBoaXRGbGFzaDogMCxcbiAgICAgICAgbG9jYWxDZW50ZXI6IG5ldyBUSFJFRS5WZWN0b3IzKC00LjE1LCA2LjIsIC0xLjIpLFxuICAgICAgICBoaXRSYWRpdXM6IDIuNSxcbiAgICAgICAgZXh0cmFNZXNoZXM6IGxlZnRBcm1FeHRyYXMsXG4gICAgICB9LFxuICAgICAgcmlnaHRfYXJtOiB7XG4gICAgICAgIG5hbWU6ICdyaWdodF9hcm0nLFxuICAgICAgICBsYWJlbDogJ1x1NTNGM1x1ODE1NScsXG4gICAgICAgIGhwOiAxNDAsXG4gICAgICAgIG1heEhwOiAxNDAsXG4gICAgICAgIGRlc3Ryb3llZDogZmFsc2UsXG4gICAgICAgIGhpdEZsYXNoOiAwLFxuICAgICAgICBsb2NhbENlbnRlcjogbmV3IFRIUkVFLlZlY3RvcjMoNC4xNSwgNi4yLCAtMS4yKSxcbiAgICAgICAgaGl0UmFkaXVzOiAyLjUsXG4gICAgICAgIGV4dHJhTWVzaGVzOiByaWdodEFybUV4dHJhcyxcbiAgICAgIH0sXG4gICAgICBsZWdzOiB7XG4gICAgICAgIG5hbWU6ICdsZWdzJyxcbiAgICAgICAgbGFiZWw6ICdcdTgxMUFcdTkwRTgnLFxuICAgICAgICBocDogMTYwLFxuICAgICAgICBtYXhIcDogMTYwLFxuICAgICAgICBkZXN0cm95ZWQ6IGZhbHNlLFxuICAgICAgICBoaXRGbGFzaDogMCxcbiAgICAgICAgbG9jYWxDZW50ZXI6IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDIuMjUsIDApLFxuICAgICAgICBoaXRSYWRpdXM6IDMuMyxcbiAgICAgICAgZXh0cmFNZXNoZXM6IGxlZ0V4dHJhcyxcbiAgICAgIH0sXG4gICAgICBjb3JlOiB7XG4gICAgICAgIG5hbWU6ICdjb3JlJyxcbiAgICAgICAgbGFiZWw6ICdcdTgwRjRcdTMwQjNcdTMwQTInLFxuICAgICAgICBocDogMzYwLFxuICAgICAgICBtYXhIcDogMzYwLFxuICAgICAgICBkZXN0cm95ZWQ6IGZhbHNlLFxuICAgICAgICBoaXRGbGFzaDogMCxcbiAgICAgICAgbG9jYWxDZW50ZXI6IG5ldyBUSFJFRS5WZWN0b3IzKDAsIDcuMSwgMCksXG4gICAgICAgIGhpdFJhZGl1czogMy4xLFxuICAgICAgICBleHRyYU1lc2hlczogY29yZUV4dHJhcyxcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxuXG4gIHB1YmxpYyBnZXRCb3NzUGFydFdvcmxkQ2VudGVyKGJvc3M6IEVuZW15RW50aXR5LCBwYXJ0TmFtZTogQm9zc1BhcnROYW1lLCBvdXQ6IFRIUkVFLlZlY3RvcjMpOiBUSFJFRS5WZWN0b3IzIHtcbiAgICBjb25zdCBwYXJ0ID0gYm9zcy5ib3NzUGFydHM/LltwYXJ0TmFtZV07XG4gICAgaWYgKCFwYXJ0KSByZXR1cm4gb3V0LmNvcHkoYm9zcy5wb3MpO1xuICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKGJvc3MueWF3KTtcbiAgICBjb25zdCBzaW4gPSBNYXRoLnNpbihib3NzLnlhdyk7XG4gICAgY29uc3QgbGMgPSBwYXJ0LmxvY2FsQ2VudGVyO1xuICAgIGNvbnN0IGRyb3BZID0gYm9zcy5ib3NzUGFydHM/LmxlZ3MuZGVzdHJveWVkID8gLTEuOCA6IDA7XG4gICAgb3V0LnNldChcbiAgICAgIGJvc3MucG9zLnggKyBsYy54ICogY29zIC0gbGMueiAqIHNpbixcbiAgICAgIGJvc3MucG9zLnkgKyBNYXRoLm1heCgwLjgsIGxjLnkgKyBkcm9wWSksXG4gICAgICBib3NzLnBvcy56ICsgbGMueCAqIHNpbiArIGxjLnogKiBjb3MsXG4gICAgKTtcbiAgICByZXR1cm4gb3V0O1xuICB9XG5cbiAgLyoqXG4gICAqIERldGVybWluZXMgd2hpY2ggc3BlY2lmaWMgaW50YWN0IHBhcnQgb2YgdGhlIGJpcGVkYWwgYm9zcyB3YXMgc3RydWNrIGJ5IGEgcHJvamVjdGlsZSBhdCBgcG9pbnRgLlxuICAgKi9cbiAgcHVibGljIGZpbmRIaXRCb3NzUGFydChib3NzOiBFbmVteUVudGl0eSwgcG9pbnQ6IFRIUkVFLlZlY3RvcjMsIGV4dHJhUmFkaXVzOiBudW1iZXIpOiBCb3NzUGFydE5hbWUgfCBudWxsIHtcbiAgICBpZiAoIWJvc3MuYWxpdmUgfHwgIWJvc3MuYm9zc1BhcnRzKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCBvcmRlcjogQm9zc1BhcnROYW1lW10gPSBbJ2xlZnRfYXJtJywgJ3JpZ2h0X2FybScsICdsZWdzJywgJ2NvcmUnXTtcbiAgICBsZXQgYmVzdFBhcnQ6IEJvc3NQYXJ0TmFtZSB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0U2NvcmUgPSBJbmZpbml0eTtcblxuICAgIGZvciAoY29uc3QgcGFydE5hbWUgb2Ygb3JkZXIpIHtcbiAgICAgIGNvbnN0IHBhcnQgPSBib3NzLmJvc3NQYXJ0c1twYXJ0TmFtZV07XG4gICAgICBpZiAocGFydC5kZXN0cm95ZWQpIGNvbnRpbnVlO1xuICAgICAgdGhpcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGJvc3MsIHBhcnROYW1lLCB0aGlzLnRtcFZlYyk7XG4gICAgICBjb25zdCBkID0gcG9pbnQuZGlzdGFuY2VUbyh0aGlzLnRtcFZlYyk7XG4gICAgICBjb25zdCB0aHJlc2hvbGQgPSBwYXJ0LmhpdFJhZGl1cyArIGV4dHJhUmFkaXVzO1xuICAgICAgaWYgKGQgPD0gdGhyZXNob2xkKSB7XG4gICAgICAgIGNvbnN0IG5vcm1hbGl6ZWQgPSBkIC8gdGhyZXNob2xkO1xuICAgICAgICBpZiAobm9ybWFsaXplZCA8IGJlc3RTY29yZSkge1xuICAgICAgICAgIGJlc3RTY29yZSA9IG5vcm1hbGl6ZWQ7XG4gICAgICAgICAgYmVzdFBhcnQgPSBwYXJ0TmFtZTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgICByZXR1cm4gYmVzdFBhcnQ7XG4gIH1cblxuICBwdWJsaWMgZ2V0Qm9zc1BhcnRzU25hcHNob3QoYm9zczogRW5lbXlFbnRpdHkpOiBSZWNvcmQ8Qm9zc1BhcnROYW1lLCBCb3NzUGFydFNuYXBzaG90PiB8IG51bGwge1xuICAgIGlmICghYm9zcy5ib3NzUGFydHMpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IHAgPSBib3NzLmJvc3NQYXJ0cztcbiAgICByZXR1cm4ge1xuICAgICAgbGVmdF9hcm06IHsgaHA6IE1hdGgubWF4KDAsIE1hdGguY2VpbChwLmxlZnRfYXJtLmhwKSksIG1heEhwOiBwLmxlZnRfYXJtLm1heEhwLCBkZXN0cm95ZWQ6IHAubGVmdF9hcm0uZGVzdHJveWVkIH0sXG4gICAgICByaWdodF9hcm06IHsgaHA6IE1hdGgubWF4KDAsIE1hdGguY2VpbChwLnJpZ2h0X2FybS5ocCkpLCBtYXhIcDogcC5yaWdodF9hcm0ubWF4SHAsIGRlc3Ryb3llZDogcC5yaWdodF9hcm0uZGVzdHJveWVkIH0sXG4gICAgICBsZWdzOiB7IGhwOiBNYXRoLm1heCgwLCBNYXRoLmNlaWwocC5sZWdzLmhwKSksIG1heEhwOiBwLmxlZ3MubWF4SHAsIGRlc3Ryb3llZDogcC5sZWdzLmRlc3Ryb3llZCB9LFxuICAgICAgY29yZTogeyBocDogTWF0aC5tYXgoMCwgTWF0aC5jZWlsKHAuY29yZS5ocCkpLCBtYXhIcDogcC5jb3JlLm1heEhwLCBkZXN0cm95ZWQ6IHAuY29yZS5kZXN0cm95ZWQgfSxcbiAgICB9O1xuICB9XG5cbiAgLyoqXG4gICAqIERhbWFnZXMgYW4gZW5lbXkgKG9yIGEgc3BlY2lmaWMgcGFydCBvZiB0aGUgYmlwZWRhbCBib3NzKS5cbiAgICogUGVlbHMgdm94ZWxzIG5lYXJlc3QgdG8gaW1wYWN0UG9pbnQgYW5kIHRyaWdnZXJzIGRyYW1hdGljIGJ1cnN0cyBvbiBwYXJ0IG9yIGVuZW15IGRlc3RydWN0aW9uLlxuICAgKi9cbiAgcHVibGljIGRhbWFnZUVuZW15KFxuICAgIGVuZW15OiBFbmVteUVudGl0eSxcbiAgICBkYW1hZ2U6IG51bWJlcixcbiAgICBpbXBhY3RQb2ludDogVEhSRUUuVmVjdG9yMyxcbiAgICBkZXN0cnVjdGlvbjogVm94ZWxEZXN0cnVjdGlvblN5c3RlbSxcbiAgICB0YXJnZXRQYXJ0PzogQm9zc1BhcnROYW1lLFxuICApOiBEYW1hZ2VFbmVteVJlc3VsdCB7XG4gICAgaWYgKCFlbmVteS5hbGl2ZSkgcmV0dXJuIHsga2lsbGVkOiBmYWxzZSB9O1xuXG4gICAgY29uc3Qgd0NvcyA9IE1hdGguY29zKGVuZW15Lnlhdyk7XG4gICAgY29uc3Qgd1NpbiA9IE1hdGguc2luKGVuZW15Lnlhdyk7XG5cbiAgICAvLyA9PT09PSBCSVBFREFMIEJPU1MgUEFSVC1CQVNFRCBEQU1BR0UgPT09PT1cbiAgICBpZiAoZW5lbXkua2luZCA9PT0gJ2Jvc3NfY29ycCcgJiYgZW5lbXkuYm9zc1BhcnRzKSB7XG4gICAgICBjb25zdCBoaXRQYXJ0TmFtZTogQm9zc1BhcnROYW1lID1cbiAgICAgICAgdGFyZ2V0UGFydCAmJiAhZW5lbXkuYm9zc1BhcnRzW3RhcmdldFBhcnRdLmRlc3Ryb3llZFxuICAgICAgICAgID8gdGFyZ2V0UGFydFxuICAgICAgICAgIDogdGhpcy5maW5kSGl0Qm9zc1BhcnQoZW5lbXksIGltcGFjdFBvaW50LCAyLjgpID8/ICdjb3JlJztcbiAgICAgIGNvbnN0IHBhcnQgPSBlbmVteS5ib3NzUGFydHNbaGl0UGFydE5hbWVdO1xuICAgICAgaWYgKHBhcnQuZGVzdHJveWVkKSByZXR1cm4geyBraWxsZWQ6IGZhbHNlIH07XG5cbiAgICAgIHBhcnQuaHAgLT0gZGFtYWdlO1xuICAgICAgcGFydC5oaXRGbGFzaCA9IDAuMTY7XG4gICAgICBlbmVteS5oaXRGbGFzaCA9IDAuMDg7XG4gICAgICBpZiAoaGl0UGFydE5hbWUgPT09ICdjb3JlJykge1xuICAgICAgICBlbmVteS5ocCA9IE1hdGgubWF4KDAsIHBhcnQuaHApO1xuICAgICAgfVxuXG4gICAgICAvLyBQZWVsIDEtMyBhcm1vciB2b3hlbHMgb24gdGhlIHN0cnVjayBwYXJ0XG4gICAgICBjb25zdCBkcm9wWSA9IGVuZW15LmJvc3NQYXJ0cy5sZWdzLmRlc3Ryb3llZCA/IC0xLjggOiAwO1xuICAgICAgY29uc3QgcGFydFZveGVscyA9IGVuZW15LnZveGVscy5maWx0ZXIoKHYpID0+IHYuaW50YWN0ICYmIHYucGFydCA9PT0gaGl0UGFydE5hbWUgJiYgdi5pc0FybW9yKTtcbiAgICAgIGNvbnN0IHBlZWxDb3VudCA9IE1hdGgubWF4KDEsIE1hdGgubWluKDMsIE1hdGguY2VpbChkYW1hZ2UgLyAyOCkpKTtcbiAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTWF0aC5taW4ocGVlbENvdW50LCBwYXJ0Vm94ZWxzLmxlbmd0aCk7IGkrKykge1xuICAgICAgICBjb25zdCBibGsgPSBwYXJ0Vm94ZWxzW2ldO1xuICAgICAgICBibGsuaW50YWN0ID0gZmFsc2U7XG4gICAgICAgIGNvbnN0IHd4ID0gZW5lbXkucG9zLnggKyBibGsubHggKiB3Q29zIC0gYmxrLmx6ICogd1NpbjtcbiAgICAgICAgY29uc3Qgd3kgPSBlbmVteS5wb3MueSArIE1hdGgubWF4KDAuNSwgYmxrLmx5ICsgZHJvcFkpO1xuICAgICAgICBjb25zdCB3eiA9IGVuZW15LnBvcy56ICsgYmxrLmx4ICogd1NpbiArIGJsay5seiAqIHdDb3M7XG4gICAgICAgIGRlc3RydWN0aW9uLnNwYXduVm94ZWwod3gsIHd5LCB3eiwgYmxrLmNvbG9ySGV4LCBNYXRoLm1pbigwLjk1LCAoYmxrLnN4ICsgYmxrLnN5KSAqIDAuMzYpLCBpbXBhY3RQb2ludCwgMS4yNSk7XG4gICAgICB9XG5cbiAgICAgIGlmIChwYXJ0LmhwIDw9IDApIHtcbiAgICAgICAgcGFydC5ocCA9IDA7XG4gICAgICAgIHBhcnQuZGVzdHJveWVkID0gdHJ1ZTtcblxuICAgICAgICAvLyBSZW1vdmUgcGFydCBleHRyYSBtZXNoZXMgKHNhd3MsIHJvY2tldCBwb2QsIGV0Yy4pXG4gICAgICAgIGZvciAoY29uc3QgbSBvZiBwYXJ0LmV4dHJhTWVzaGVzKSB7XG4gICAgICAgICAgZW5lbXkuZXh0cmFHcm91cC5yZW1vdmUobSk7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBTY2F0dGVyIEFMTCByZW1haW5pbmcgdm94ZWxzIGJlbG9uZ2luZyB0byB0aGlzIGRlc3Ryb3llZCBwYXJ0IVxuICAgICAgICBjb25zdCBwYXJ0Q2VudGVyID0gdGhpcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGVuZW15LCBoaXRQYXJ0TmFtZSwgbmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgICAgIGZvciAoY29uc3QgYmxrIG9mIGVuZW15LnZveGVscykge1xuICAgICAgICAgIGlmICghYmxrLmludGFjdCB8fCBibGsucGFydCAhPT0gaGl0UGFydE5hbWUpIGNvbnRpbnVlO1xuICAgICAgICAgIGJsay5pbnRhY3QgPSBmYWxzZTtcbiAgICAgICAgICBjb25zdCB3eCA9IGVuZW15LnBvcy54ICsgYmxrLmx4ICogd0NvcyAtIGJsay5seiAqIHdTaW47XG4gICAgICAgICAgY29uc3Qgd3kgPSBlbmVteS5wb3MueSArIE1hdGgubWF4KDAuNSwgYmxrLmx5ICsgZHJvcFkpO1xuICAgICAgICAgIGNvbnN0IHd6ID0gZW5lbXkucG9zLnogKyBibGsubHggKiB3U2luICsgYmxrLmx6ICogd0NvcztcbiAgICAgICAgICBkZXN0cnVjdGlvbi5zcGF3blZveGVsKHd4LCB3eSwgd3osIGJsay5jb2xvckhleCwgTWF0aC5taW4oMS4xLCAoYmxrLnN4ICsgYmxrLnN5KSAqIDAuNDIpLCBwYXJ0Q2VudGVyLCAxLjQ1KTtcbiAgICAgICAgfVxuXG4gICAgICAgIGRlc3RydWN0aW9uLnNwYXduQnVyc3QocGFydENlbnRlciwgWzB4ZmZhZTAwLCAweGZmNDQwMCwgMHhmZmU0NGQsIDB4MzMzMzMzXSwgMjQsIFswLjQsIDAuOV0sIDEuMzUpO1xuICAgICAgICBkZXN0cnVjdGlvbi5zcGF3blNob2Nrd2F2ZShwYXJ0Q2VudGVyLngsIE1hdGgubWF4KDAuMzUsIHBhcnRDZW50ZXIueSAqIDAuMzUpLCBwYXJ0Q2VudGVyLnosIDkuNSwgMHhmZjc3MDApO1xuXG4gICAgICAgIGlmIChoaXRQYXJ0TmFtZSA9PT0gJ2xlZ3MnKSB7XG4gICAgICAgICAgLy8gQ3JpcHBsZSB3YWxraW5nIHNwZWVkIHNldmVyZWx5IVxuICAgICAgICAgIGVuZW15LnNwZWVkID0gZW5lbXkuYmFzZVNwZWVkICogMC4zO1xuICAgICAgICB9XG5cbiAgICAgICAgLy8gRGVzdHJveWluZyBUb3JzbyBDb3JlIGRlc3Ryb3lzIHRoZSBlbnRpcmUgYm9zcyFcbiAgICAgICAgaWYgKGhpdFBhcnROYW1lID09PSAnY29yZScpIHtcbiAgICAgICAgICBlbmVteS5ocCA9IDA7XG4gICAgICAgICAgZW5lbXkuYWxpdmUgPSBmYWxzZTtcbiAgICAgICAgICB0aGlzLmNsZWFudXBFbmVteVZpc3VhbHMoZW5lbXkpO1xuICAgICAgICAgIGZvciAoY29uc3QgYmxrIG9mIGVuZW15LnZveGVscykge1xuICAgICAgICAgICAgaWYgKCFibGsuaW50YWN0KSBjb250aW51ZTtcbiAgICAgICAgICAgIGJsay5pbnRhY3QgPSBmYWxzZTtcbiAgICAgICAgICAgIGNvbnN0IHd4ID0gZW5lbXkucG9zLnggKyBibGsubHggKiB3Q29zIC0gYmxrLmx6ICogd1NpbjtcbiAgICAgICAgICAgIGNvbnN0IHd5ID0gZW5lbXkucG9zLnkgKyBNYXRoLm1heCgwLjUsIGJsay5seSArIGRyb3BZKTtcbiAgICAgICAgICAgIGNvbnN0IHd6ID0gZW5lbXkucG9zLnogKyBibGsubHggKiB3U2luICsgYmxrLmx6ICogd0NvcztcbiAgICAgICAgICAgIGRlc3RydWN0aW9uLnNwYXduVm94ZWwod3gsIHd5LCB3eiwgYmxrLmNvbG9ySGV4LCBNYXRoLm1pbigxLjE1LCAoYmxrLnN4ICsgYmxrLnN5KSAqIDAuNDQpLCBlbmVteS5wb3MsIDEuNik7XG4gICAgICAgICAgfVxuICAgICAgICAgIGRlc3RydWN0aW9uLnNwYXduQnVyc3QoXG4gICAgICAgICAgICBlbmVteS5wb3MuY2xvbmUoKS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgNS41LCAwKSksXG4gICAgICAgICAgICBbMHhmZmFlMDAsIDB4ZmYyZTAwLCAweGZmZTQ0ZCwgMHgyMjIyMjJdLFxuICAgICAgICAgICAgNTYsXG4gICAgICAgICAgICBbMC41LCAxLjA1XSxcbiAgICAgICAgICAgIDEuNjUsXG4gICAgICAgICAgKTtcbiAgICAgICAgICBkZXN0cnVjdGlvbi5zcGF3blNob2Nrd2F2ZShlbmVteS5wb3MueCwgMC4zLCBlbmVteS5wb3MueiwgMTksIDB4ZmY1NTAwKTtcbiAgICAgICAgICByZXR1cm4geyBraWxsZWQ6IHRydWUsIGRlc3Ryb3llZFBhcnQ6ICdjb3JlJyB9O1xuICAgICAgICB9XG5cbiAgICAgICAgcmV0dXJuIHsga2lsbGVkOiBmYWxzZSwgZGVzdHJveWVkUGFydDogaGl0UGFydE5hbWUgfTtcbiAgICAgIH1cblxuICAgICAgcmV0dXJuIHsga2lsbGVkOiBmYWxzZSB9O1xuICAgIH1cblxuICAgIC8vID09PT09IFNUQU5EQVJEIEVORU1ZIERBTUFHRSA9PT09PVxuICAgIGVuZW15LmhwIC09IGRhbWFnZTtcbiAgICBlbmVteS5oaXRGbGFzaCA9IDAuMTQ7XG5cbiAgICBjb25zdCBkeCA9IGltcGFjdFBvaW50LnggLSBlbmVteS5wb3MueDtcbiAgICBjb25zdCBkeSA9IGltcGFjdFBvaW50LnkgLSBlbmVteS5wb3MueTtcbiAgICBjb25zdCBkeiA9IGltcGFjdFBvaW50LnogLSBlbmVteS5wb3MuejtcbiAgICBjb25zdCBjb3MgPSBNYXRoLmNvcygtZW5lbXkueWF3KTtcbiAgICBjb25zdCBzaW4gPSBNYXRoLnNpbigtZW5lbXkueWF3KTtcbiAgICBjb25zdCBsb2NhbFggPSBkeCAqIGNvcyAtIGR6ICogc2luO1xuICAgIGNvbnN0IGxvY2FsWiA9IGR4ICogc2luICsgZHogKiBjb3M7XG5cbiAgICBjb25zdCBwZWVsQ291bnQgPSBNYXRoLm1heCgxLCBNYXRoLm1pbig1LCBNYXRoLmNlaWwoZGFtYWdlIC8gMTYpKSk7XG4gICAgY29uc3QgY2FuZGlkYXRlcyA9IGVuZW15LnZveGVsc1xuICAgICAgLmZpbHRlcigodikgPT4gdi5pbnRhY3QgJiYgdi5pc0FybW9yKVxuICAgICAgLm1hcCgodikgPT4gKHtcbiAgICAgICAgdixcbiAgICAgICAgZGlzdDogTWF0aC5oeXBvdCh2Lmx4IC0gbG9jYWxYLCB2Lmx5IC0gZHksIHYubHogLSBsb2NhbFopLFxuICAgICAgfSkpXG4gICAgICAuc29ydCgoYSwgYikgPT4gYS5kaXN0IC0gYi5kaXN0KTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTWF0aC5taW4ocGVlbENvdW50LCBjYW5kaWRhdGVzLmxlbmd0aCk7IGkrKykge1xuICAgICAgY29uc3QgYmxrID0gY2FuZGlkYXRlc1tpXS52O1xuICAgICAgYmxrLmludGFjdCA9IGZhbHNlO1xuICAgICAgY29uc3Qgd3ggPSBlbmVteS5wb3MueCArIGJsay5seCAqIHdDb3MgLSBibGsubHogKiB3U2luO1xuICAgICAgY29uc3Qgd3kgPSBlbmVteS5wb3MueSArIGJsay5seTtcbiAgICAgIGNvbnN0IHd6ID0gZW5lbXkucG9zLnogKyBibGsubHggKiB3U2luICsgYmxrLmx6ICogd0NvcztcbiAgICAgIGRlc3RydWN0aW9uLnNwYXduVm94ZWwod3gsIHd5LCB3eiwgYmxrLmNvbG9ySGV4LCBNYXRoLm1pbigwLjg1LCAoYmxrLnN4ICsgYmxrLnN5KSAqIDAuMzgpLCBpbXBhY3RQb2ludCwgMS4xNSk7XG4gICAgfVxuXG4gICAgaWYgKGVuZW15LmhwIDw9IDApIHtcbiAgICAgIGVuZW15LmFsaXZlID0gZmFsc2U7XG4gICAgICB0aGlzLmNsZWFudXBFbmVteVZpc3VhbHMoZW5lbXkpO1xuICAgICAgZm9yIChjb25zdCBibGsgb2YgZW5lbXkudm94ZWxzKSB7XG4gICAgICAgIGlmICghYmxrLmludGFjdCkgY29udGludWU7XG4gICAgICAgIGJsay5pbnRhY3QgPSBmYWxzZTtcbiAgICAgICAgY29uc3Qgd3ggPSBlbmVteS5wb3MueCArIGJsay5seCAqIHdDb3MgLSBibGsubHogKiB3U2luO1xuICAgICAgICBjb25zdCB3eSA9IGVuZW15LnBvcy55ICsgYmxrLmx5O1xuICAgICAgICBjb25zdCB3eiA9IGVuZW15LnBvcy56ICsgYmxrLmx4ICogd1NpbiArIGJsay5seiAqIHdDb3M7XG4gICAgICAgIGRlc3RydWN0aW9uLnNwYXduVm94ZWwod3gsIHd5LCB3eiwgYmxrLmNvbG9ySGV4LCBNYXRoLm1pbigxLjA1LCAoYmxrLnN4ICsgYmxrLnN5KSAqIDAuNDIpLCBlbmVteS5wb3MsIDEuMjUpO1xuICAgICAgfVxuICAgICAgZGVzdHJ1Y3Rpb24uc3Bhd25CdXJzdChcbiAgICAgICAgZW5lbXkucG9zLmNsb25lKCkuYWRkKG5ldyBUSFJFRS5WZWN0b3IzKDAsIGVuZW15LmlzRmx5aW5nID8gMCA6IDEuNSwgMCkpLFxuICAgICAgICBlbmVteS5raW5kID09PSAndWZvJyA/IFsweDNiZjVmZiwgMHhmZjQyYTEsIDB4Y2ZkOWU2LCAweGZmZTQ0ZF0gOiBbMHhmZmFlMDAsIDB4ZmY0ZDAwLCAweGZmZTQ0ZCwgMHgzMzMzMzNdLFxuICAgICAgICAxOCxcbiAgICAgICAgWzAuMywgMC42OF0sXG4gICAgICAgIDEuMTUsXG4gICAgICApO1xuICAgICAgZGVzdHJ1Y3Rpb24uc3Bhd25TaG9ja3dhdmUoZW5lbXkucG9zLngsIE1hdGgubWF4KDAuMjUsIGVuZW15LnBvcy55KSwgZW5lbXkucG9zLnosIDYuOCwgZW5lbXkua2luZCA9PT0gJ3VmbycgPyAweDNiZjVmZiA6IDB4ZmZjYzMzKTtcbiAgICAgIHJldHVybiB7IGtpbGxlZDogdHJ1ZSB9O1xuICAgIH1cblxuICAgIHJldHVybiB7IGtpbGxlZDogZmFsc2UgfTtcbiAgfVxuXG4gIHByaXZhdGUgb3JpZW50QmVhbU1lc2gobWVzaDogVEhSRUUuTWVzaCwgc3RhcnQ6IFRIUkVFLlZlY3RvcjMsIGVuZDogVEhSRUUuVmVjdG9yMywgcmFkaXVzOiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBkaXIgPSB0aGlzLnRtcFZlYzIuc3ViVmVjdG9ycyhlbmQsIHN0YXJ0KTtcbiAgICBjb25zdCBsZW4gPSBkaXIubGVuZ3RoKCk7XG4gICAgaWYgKGxlbiA8IDAuMDUpIHtcbiAgICAgIG1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBtZXNoLnBvc2l0aW9uLmNvcHkoc3RhcnQpLmFkZFNjYWxlZFZlY3RvcihkaXIsIDAuNSk7XG4gICAgZGlyLm5vcm1hbGl6ZSgpO1xuICAgIHRoaXMudG1wUXVhdC5zZXRGcm9tVW5pdFZlY3RvcnModGhpcy51cFZlYywgZGlyKTtcbiAgICBtZXNoLnF1YXRlcm5pb24uY29weSh0aGlzLnRtcFF1YXQpO1xuICAgIG1lc2guc2NhbGUuc2V0KHJhZGl1cywgbGVuLCByYWRpdXMpO1xuICAgIG1lc2gudmlzaWJsZSA9IHRydWU7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKFxuICAgIGR0OiBudW1iZXIsXG4gICAgcGxheWVyUG9zOiBUSFJFRS5WZWN0b3IzLFxuICAgIHdvcmxkOiBGb3Jlc3RXb3JsZCxcbiAgICBkZXN0cnVjdGlvbjogVm94ZWxEZXN0cnVjdGlvblN5c3RlbSxcbiAgICBvbkVuZW15U2hvb3Q6IChvcmlnaW46IFRIUkVFLlZlY3RvcjMsIGRpcjogVEhSRUUuVmVjdG9yMywgZGFtYWdlOiBudW1iZXIsIHNwZWVkOiBudW1iZXIpID0+IHZvaWQsXG4gICAgb25NZWxlZVBsYXllcjogKGRhbWFnZTogbnVtYmVyKSA9PiB2b2lkLFxuICAgIG9uVHJlZUZlbGxlZEJ5RW5lbXk6ICgpID0+IHZvaWQsXG4gICAgb25VZm9UZWxlZ3JhcGg/OiAoKSA9PiB2b2lkLFxuICAgIG9uVWZvTGFzZXJGaXJlPzogKCkgPT4gdm9pZCxcbiAgKTogdm9pZCB7XG4gICAgbGV0IGluc3RhbmNlQ3Vyc29yID0gMDtcblxuICAgIGZvciAoY29uc3QgZSBvZiB0aGlzLmVuZW1pZXMpIHtcbiAgICAgIGlmICghZS5hbGl2ZSkgY29udGludWU7XG4gICAgICBlLmFpVGltZXIgKz0gZHQ7XG4gICAgICBpZiAoZS5oaXRGbGFzaCA+IDApIGUuaGl0Rmxhc2ggPSBNYXRoLm1heCgwLCBlLmhpdEZsYXNoIC0gZHQpO1xuICAgICAgaWYgKGUuYm9zc1BhcnRzKSB7XG4gICAgICAgIGZvciAoY29uc3Qga2V5IG9mIFsnbGVmdF9hcm0nLCAncmlnaHRfYXJtJywgJ2xlZ3MnLCAnY29yZSddIGFzIEJvc3NQYXJ0TmFtZVtdKSB7XG4gICAgICAgICAgaWYgKGUuYm9zc1BhcnRzW2tleV0uaGl0Rmxhc2ggPiAwKSB7XG4gICAgICAgICAgICBlLmJvc3NQYXJ0c1trZXldLmhpdEZsYXNoID0gTWF0aC5tYXgoMCwgZS5ib3NzUGFydHNba2V5XS5oaXRGbGFzaCAtIGR0KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgLy8gQW5pbWF0ZSBzcGlubmluZyBwYXJ0cyAoc2F3cywgcm90b3JzLCBVRk8gcmltIGxpZ2h0cylcbiAgICAgIGZvciAoY29uc3QgcGFydCBvZiBlLnNwaW5QYXJ0cykge1xuICAgICAgICBpZiAoZS5raW5kID09PSAnYXJtb3JlZF9jYXInKSBjb250aW51ZTtcbiAgICAgICAgcGFydC5yb3RhdGlvbi55ICs9IGR0ICogKGUua2luZCA9PT0gJ2hlbGljb3B0ZXInID8gMjggOiBlLmtpbmQgPT09ICd1Zm8nID8gNS41IDogMTQpO1xuICAgICAgfVxuXG4gICAgICBjb25zdCB0b1BsYXllclggPSBwbGF5ZXJQb3MueCAtIGUucG9zLng7XG4gICAgICBjb25zdCB0b1BsYXllclogPSBwbGF5ZXJQb3MueiAtIGUucG9zLno7XG4gICAgICBjb25zdCBkaXN0UGxheWVyID0gTWF0aC5oeXBvdCh0b1BsYXllclgsIHRvUGxheWVyWikgfHwgMTtcblxuICAgICAgaWYgKGUua2luZCA9PT0gJ2hlbGljb3B0ZXInKSB7XG4gICAgICAgIC8vIEhvdmVyICYgY2lyY2xlIG92ZXJoZWFkLCBmaXJpbmcgZG93bndhcmQgcm9ja2V0cy9ib2x0c1xuICAgICAgICBjb25zdCBkZXNpcmVkRGlzdCA9IDI2O1xuICAgICAgICBjb25zdCByYWRpYWwgPSBkaXN0UGxheWVyID4gZGVzaXJlZERpc3QgPyAxIDogLTAuNDU7XG4gICAgICAgIGNvbnN0IG54ID0gdG9QbGF5ZXJYIC8gZGlzdFBsYXllcjtcbiAgICAgICAgY29uc3QgbnogPSB0b1BsYXllclogLyBkaXN0UGxheWVyO1xuICAgICAgICBjb25zdCBzdHJhZmVTaWduID0gZS5pZCAlIDIgPT09IDAgPyAxIDogLTE7XG4gICAgICAgIGUucG9zLnggKz0gKG54ICogcmFkaWFsIC0gbnogKiAwLjc4ICogc3RyYWZlU2lnbikgKiBlLnNwZWVkICogZHQ7XG4gICAgICAgIGUucG9zLnogKz0gKG56ICogcmFkaWFsICsgbnggKiAwLjc4ICogc3RyYWZlU2lnbikgKiBlLnNwZWVkICogZHQ7XG4gICAgICAgIGUucG9zLnkgPSA5LjggKyBNYXRoLnNpbihlLmFpVGltZXIgKiAyLjggKyBlLmlkKSAqIDEuMztcbiAgICAgICAgZS55YXcgPSBNYXRoLmF0YW4yKC10b1BsYXllclgsIC10b1BsYXllclopO1xuXG4gICAgICAgIC8vIENsYW1wIGluc2lkZSBleHBhbmRlZCBhcmVuYVxuICAgICAgICBjb25zdCByQXJlbmEgPSBNYXRoLmh5cG90KGUucG9zLngsIGUucG9zLnopO1xuICAgICAgICBpZiAockFyZW5hID4gQVJFTkFfUkFESVVTIC0gNikge1xuICAgICAgICAgIGNvbnN0IHMgPSAoQVJFTkFfUkFESVVTIC0gNikgLyByQXJlbmE7XG4gICAgICAgICAgZS5wb3MueCAqPSBzO1xuICAgICAgICAgIGUucG9zLnogKj0gcztcbiAgICAgICAgfVxuXG4gICAgICAgIGUuZmlyZUNvb2xkb3duIC09IGR0O1xuICAgICAgICBpZiAoZS5maXJlQ29vbGRvd24gPD0gMCAmJiBkaXN0UGxheWVyIDwgNzIpIHtcbiAgICAgICAgICBlLmZpcmVDb29sZG93biA9IDIuMSArIE1hdGgucmFuZG9tKCkgKiAxLjA7XG4gICAgICAgICAgY29uc3QgZGlyID0gbmV3IFRIUkVFLlZlY3RvcjMocGxheWVyUG9zLnggLSBlLnBvcy54LCAxLjEgLSBlLnBvcy55LCBwbGF5ZXJQb3MueiAtIGUucG9zLnopLm5vcm1hbGl6ZSgpO1xuICAgICAgICAgIG9uRW5lbXlTaG9vdChlLnBvcy5jbG9uZSgpLCBkaXIsIDksIDI3KTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChlLmtpbmQgPT09ICd1Zm8nKSB7XG4gICAgICAgIC8vIFNhdWNlciBVRk86IGdsaWRlcyBzbW9vdGhseSBhdCBhbHRpdHVkZSAxMi0xNm0gYW5kIGZpcmVzIHRlbGVncmFwaC1saW5lIGxhc2VyIGF0dGFja3MhXG4gICAgICAgIGNvbnN0IGRlc2lyZWREaXN0ID0gMzA7XG4gICAgICAgIGNvbnN0IHJhZGlhbCA9IGRpc3RQbGF5ZXIgPiBkZXNpcmVkRGlzdCA/IDAuOSA6IGRpc3RQbGF5ZXIgPCAxNiA/IC0wLjYgOiAwLjE7XG4gICAgICAgIGNvbnN0IG54ID0gdG9QbGF5ZXJYIC8gZGlzdFBsYXllcjtcbiAgICAgICAgY29uc3QgbnogPSB0b1BsYXllclogLyBkaXN0UGxheWVyO1xuICAgICAgICBjb25zdCBzdHJhZmVTaWduID0gZS5pZCAlIDIgPT09IDAgPyAxIDogLTE7XG4gICAgICAgIGNvbnN0IG1vdmVTY2FsZSA9IGUubGFzZXJTdGF0ZSA9PT0gJ2ZpcmluZycgPyAwLjIgOiBlLmxhc2VyU3RhdGUgPT09ICd0ZWxlZ3JhcGgnID8gMC40NSA6IDEuMDtcbiAgICAgICAgZS5wb3MueCArPSAobnggKiByYWRpYWwgLSBueiAqIDAuODIgKiBzdHJhZmVTaWduKSAqIGUuc3BlZWQgKiBtb3ZlU2NhbGUgKiBkdDtcbiAgICAgICAgZS5wb3MueiArPSAobnogKiByYWRpYWwgKyBueCAqIDAuODIgKiBzdHJhZmVTaWduKSAqIGUuc3BlZWQgKiBtb3ZlU2NhbGUgKiBkdDtcbiAgICAgICAgZS5wb3MueSA9IDEzLjAgKyBNYXRoLnNpbihlLmFpVGltZXIgKiAyLjEgKyBlLmlkKSAqIDEuNjtcbiAgICAgICAgZS55YXcgKz0gZHQgKiAxLjQ7XG5cbiAgICAgICAgY29uc3QgckFyZW5hID0gTWF0aC5oeXBvdChlLnBvcy54LCBlLnBvcy56KTtcbiAgICAgICAgaWYgKHJBcmVuYSA+IEFSRU5BX1JBRElVUyAtIDgpIHtcbiAgICAgICAgICBjb25zdCBzID0gKEFSRU5BX1JBRElVUyAtIDgpIC8gckFyZW5hO1xuICAgICAgICAgIGUucG9zLnggKj0gcztcbiAgICAgICAgICBlLnBvcy56ICo9IHM7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBVRk8gVGVsZWdyYXBoICsgTGFzZXIgc3RhdGUgbWFjaGluZVxuICAgICAgICBlLmxhc2VyVGltZXIgPSAoZS5sYXNlclRpbWVyID8/IDIuNSkgLSBkdDtcbiAgICAgICAgY29uc3Qgb3JpZ2luID0gdGhpcy50bXBWZWMuc2V0KGUucG9zLngsIGUucG9zLnkgLSAwLjc1LCBlLnBvcy56KTtcblxuICAgICAgICBpZiAoZS5sYXNlclN0YXRlID09PSAnY29vbGRvd24nKSB7XG4gICAgICAgICAgaWYgKGUudGVsZWdyYXBoTWVzaCkgZS50ZWxlZ3JhcGhNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgICBpZiAoZS50ZWxlZ3JhcGhSaW5nKSBlLnRlbGVncmFwaFJpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICAgIGlmIChlLmxhc2VyQmVhbU1lc2gpIGUubGFzZXJCZWFtTWVzaC52aXNpYmxlID0gZmFsc2U7XG5cbiAgICAgICAgICBpZiAoZS5sYXNlclRpbWVyIDw9IDAgJiYgZGlzdFBsYXllciA8IDc4KSB7XG4gICAgICAgICAgICBlLmxhc2VyU3RhdGUgPSAndGVsZWdyYXBoJztcbiAgICAgICAgICAgIGUubGFzZXJUaW1lciA9IDEuMjU7XG4gICAgICAgICAgICBlLmxhc2VyVGFyZ2V0IS5zZXQocGxheWVyUG9zLngsIDAuMiwgcGxheWVyUG9zLnopO1xuICAgICAgICAgICAgZS5sYXNlckRpZEhpdFBsYXllciA9IGZhbHNlO1xuICAgICAgICAgICAgb25VZm9UZWxlZ3JhcGg/LigpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIGlmIChlLmxhc2VyU3RhdGUgPT09ICd0ZWxlZ3JhcGgnKSB7XG4gICAgICAgICAgLy8gVHJhY2sgcGxheWVyIGR1cmluZyBmaXJzdCAwLjU1cywgdGhlbiBsb2NrIHRhcmdldCBmb3IgbGFzdCAwLjdzIHNvIHBsYXllciBjYW4gZG9kZ2UhXG4gICAgICAgICAgaWYgKGUubGFzZXJUaW1lciA+IDAuNykge1xuICAgICAgICAgICAgZS5sYXNlclRhcmdldCEubGVycChuZXcgVEhSRUUuVmVjdG9yMyhwbGF5ZXJQb3MueCwgMC4yLCBwbGF5ZXJQb3MueiksIE1hdGgubWluKDEsIDUuNSAqIGR0KSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGNvbnN0IHB1bHNlID0gMC4wOSArIE1hdGguYWJzKE1hdGguc2luKGUuYWlUaW1lciAqIDI0KSkgKiAwLjA4O1xuICAgICAgICAgIGlmIChlLnRlbGVncmFwaE1lc2gpIHtcbiAgICAgICAgICAgIHRoaXMub3JpZW50QmVhbU1lc2goZS50ZWxlZ3JhcGhNZXNoLCBvcmlnaW4sIGUubGFzZXJUYXJnZXQhLCBwdWxzZSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChlLnRlbGVncmFwaFJpbmcpIHtcbiAgICAgICAgICAgIGUudGVsZWdyYXBoUmluZy5wb3NpdGlvbi5zZXQoZS5sYXNlclRhcmdldCEueCwgMC4xNiwgZS5sYXNlclRhcmdldCEueik7XG4gICAgICAgICAgICBjb25zdCByaW5nU2NhbGUgPSAxLjQgKyBNYXRoLnNpbihlLmFpVGltZXIgKiAyMikgKiAwLjM1O1xuICAgICAgICAgICAgZS50ZWxlZ3JhcGhSaW5nLnNjYWxlLnNldChyaW5nU2NhbGUsIDEsIHJpbmdTY2FsZSk7XG4gICAgICAgICAgICBlLnRlbGVncmFwaFJpbmcudmlzaWJsZSA9IHRydWU7XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChlLmxhc2VyQmVhbU1lc2gpIGUubGFzZXJCZWFtTWVzaC52aXNpYmxlID0gZmFsc2U7XG5cbiAgICAgICAgICBpZiAoZS5sYXNlclRpbWVyIDw9IDApIHtcbiAgICAgICAgICAgIGUubGFzZXJTdGF0ZSA9ICdmaXJpbmcnO1xuICAgICAgICAgICAgZS5sYXNlclRpbWVyID0gMC41NTtcbiAgICAgICAgICAgIG9uVWZvTGFzZXJGaXJlPy4oKTtcbiAgICAgICAgICAgIC8vIERhbWFnZSB0cmVlcyBhdCBpbXBhY3QgcG9pbnQgJiBzcGF3biBzcGFya3NcbiAgICAgICAgICAgIGNvbnN0IHJlcyA9IHdvcmxkLmRhbWFnZVByb3BzQXQoZS5sYXNlclRhcmdldCEsIDIuOCwgZGVzdHJ1Y3Rpb24pO1xuICAgICAgICAgICAgaWYgKHJlcy5kZXN0cm95ZWRUcmVlKSBvblRyZWVGZWxsZWRCeUVuZW15KCk7XG4gICAgICAgICAgICBkZXN0cnVjdGlvbi5zcGF3bkJ1cnN0KGUubGFzZXJUYXJnZXQhLCBbMHgzYmY1ZmYsIDB4ZmY0MmExLCAweGZmZmZmZl0sIDEwLCBbMC4yNSwgMC41XSwgMC45KTtcbiAgICAgICAgICAgIGRlc3RydWN0aW9uLnNwYXduU2hvY2t3YXZlKGUubGFzZXJUYXJnZXQhLngsIDAuMjUsIGUubGFzZXJUYXJnZXQhLnosIDQuMiwgMHgzYmY1ZmYpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIGlmIChlLmxhc2VyU3RhdGUgPT09ICdmaXJpbmcnKSB7XG4gICAgICAgICAgaWYgKGUudGVsZWdyYXBoTWVzaCkgZS50ZWxlZ3JhcGhNZXNoLnZpc2libGUgPSBmYWxzZTtcbiAgICAgICAgICBpZiAoZS50ZWxlZ3JhcGhSaW5nKSBlLnRlbGVncmFwaFJpbmcudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgICAgIGlmIChlLmxhc2VyQmVhbU1lc2gpIHtcbiAgICAgICAgICAgIGNvbnN0IGJlYW1SYWRpdXMgPSAwLjU1ICsgTWF0aC5zaW4oZS5haVRpbWVyICogNDApICogMC4xMjtcbiAgICAgICAgICAgIHRoaXMub3JpZW50QmVhbU1lc2goZS5sYXNlckJlYW1NZXNoLCBvcmlnaW4sIGUubGFzZXJUYXJnZXQhLCBiZWFtUmFkaXVzKTtcbiAgICAgICAgICB9XG4gICAgICAgICAgLy8gSGl0IHBsYXllciBpZiB3aXRoaW4gbGFzZXIgaW1wYWN0IHpvbmVcbiAgICAgICAgICBpZiAoIWUubGFzZXJEaWRIaXRQbGF5ZXIpIHtcbiAgICAgICAgICAgIGNvbnN0IGRIaXQgPSBNYXRoLmh5cG90KHBsYXllclBvcy54IC0gZS5sYXNlclRhcmdldCEueCwgcGxheWVyUG9zLnogLSBlLmxhc2VyVGFyZ2V0IS56KTtcbiAgICAgICAgICAgIGlmIChkSGl0IDwgMy4yKSB7XG4gICAgICAgICAgICAgIGUubGFzZXJEaWRIaXRQbGF5ZXIgPSB0cnVlO1xuICAgICAgICAgICAgICBvbk1lbGVlUGxheWVyKDE1KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgICAgaWYgKGUubGFzZXJUaW1lciA8PSAwKSB7XG4gICAgICAgICAgICBlLmxhc2VyU3RhdGUgPSAnY29vbGRvd24nO1xuICAgICAgICAgICAgZS5sYXNlclRpbWVyID0gMi44ICsgTWF0aC5yYW5kb20oKSAqIDEuNDtcbiAgICAgICAgICAgIGlmIChlLmxhc2VyQmVhbU1lc2gpIGUubGFzZXJCZWFtTWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICAvLyBHcm91bmQgZW5lbWllczogTG9nZ2luZyBUYW5rLCBBcm1vcmVkIENhciwgR2lhbnQgQmlwZWRhbCBCb3NzXG4gICAgICAgIGNvbnN0IG5lYXJlc3RUcmVlID0gd29ybGQuZmluZE5lYXJlc3RUcmVlKGUucG9zLngsIGUucG9zLnopO1xuICAgICAgICBjb25zdCBwcmVmZXJUcmVlID1cbiAgICAgICAgICBuZWFyZXN0VHJlZSAhPT0gbnVsbCAmJlxuICAgICAgICAgIChlLmtpbmQgPT09ICdhcm1vcmVkX2NhcidcbiAgICAgICAgICAgID8gZGlzdFBsYXllciA+IDI0ICYmIE1hdGguaHlwb3QobmVhcmVzdFRyZWUueCAtIGUucG9zLngsIG5lYXJlc3RUcmVlLnogLSBlLnBvcy56KSA8IDI0XG4gICAgICAgICAgICA6IGUua2luZCA9PT0gJ2xvZ2dpbmdfdGFuaydcbiAgICAgICAgICAgICAgPyBkaXN0UGxheWVyID4gMjIgJiYgTWF0aC5oeXBvdChuZWFyZXN0VHJlZS54IC0gZS5wb3MueCwgbmVhcmVzdFRyZWUueiAtIGUucG9zLnopIDwgMzBcbiAgICAgICAgICAgICAgOiBkaXN0UGxheWVyID4gMzIgJiYgTWF0aC5oeXBvdChuZWFyZXN0VHJlZS54IC0gZS5wb3MueCwgbmVhcmVzdFRyZWUueiAtIGUucG9zLnopIDwgMjIpO1xuXG4gICAgICAgIGxldCBnb2FsWCA9IHBsYXllclBvcy54O1xuICAgICAgICBsZXQgZ29hbFogPSBwbGF5ZXJQb3MuejtcbiAgICAgICAgaWYgKHByZWZlclRyZWUgJiYgbmVhcmVzdFRyZWUpIHtcbiAgICAgICAgICBnb2FsWCA9IG5lYXJlc3RUcmVlLng7XG4gICAgICAgICAgZ29hbFogPSBuZWFyZXN0VHJlZS56O1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgZ3ggPSBnb2FsWCAtIGUucG9zLng7XG4gICAgICAgIGNvbnN0IGd6ID0gZ29hbFogLSBlLnBvcy56O1xuICAgICAgICBjb25zdCBnRGlzdCA9IE1hdGguaHlwb3QoZ3gsIGd6KSB8fCAxO1xuICAgICAgICBjb25zdCBkZXNpcmVkWWF3ID0gTWF0aC5hdGFuMigtZ3gsIC1neik7XG4gICAgICAgIGxldCBkaWZmID0gZGVzaXJlZFlhdyAtIGUueWF3O1xuICAgICAgICB3aGlsZSAoZGlmZiA+IE1hdGguUEkpIGRpZmYgLT0gTWF0aC5QSSAqIDI7XG4gICAgICAgIHdoaWxlIChkaWZmIDwgLU1hdGguUEkpIGRpZmYgKz0gTWF0aC5QSSAqIDI7XG4gICAgICAgIGNvbnN0IHR1cm5SYXRlID0gZS5raW5kID09PSAnYm9zc19jb3JwJyA/IChlLmJvc3NQYXJ0cz8ubGVncy5kZXN0cm95ZWQgPyAwLjkgOiAxLjgpIDogMi44O1xuICAgICAgICBlLnlhdyArPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAoZGlmZiwgLXR1cm5SYXRlICogZHQsIHR1cm5SYXRlICogZHQpO1xuXG4gICAgICAgIGNvbnN0IHN0b3BEaXN0ID0gcHJlZmVyVHJlZSA/IGUucmFkaXVzICsgMS44IDogZS5raW5kID09PSAnYm9zc19jb3JwJyA/IDE4IDogZS5raW5kID09PSAnYXJtb3JlZF9jYXInID8gMTQgOiAxNjtcbiAgICAgICAgaWYgKGdEaXN0ID4gc3RvcERpc3QpIHtcbiAgICAgICAgICBjb25zdCBmd2RYID0gLU1hdGguc2luKGUueWF3KTtcbiAgICAgICAgICBjb25zdCBmd2RaID0gLU1hdGguY29zKGUueWF3KTtcbiAgICAgICAgICBlLnBvcy54ICs9IGZ3ZFggKiBlLnNwZWVkICogZHQ7XG4gICAgICAgICAgZS5wb3MueiArPSBmd2RaICogZS5zcGVlZCAqIGR0O1xuICAgICAgICAgIGlmIChlLmtpbmQgPT09ICdib3NzX2NvcnAnICYmICFlLmJvc3NQYXJ0cz8ubGVncy5kZXN0cm95ZWQpIHtcbiAgICAgICAgICAgIGUud2Fsa1BoYXNlICs9IGR0ICogNC4yO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHJBcmVuYSA9IE1hdGguaHlwb3QoZS5wb3MueCwgZS5wb3Mueik7XG4gICAgICAgIGlmIChyQXJlbmEgPiBBUkVOQV9SQURJVVMgLSBlLnJhZGl1cykge1xuICAgICAgICAgIGNvbnN0IHMgPSAoQVJFTkFfUkFESVVTIC0gZS5yYWRpdXMpIC8gckFyZW5hO1xuICAgICAgICAgIGUucG9zLnggKj0gcztcbiAgICAgICAgICBlLnBvcy56ICo9IHM7XG4gICAgICAgIH1cblxuICAgICAgICAvLyBDaG9wIG5lYXJieSB0cmVlcyBhdXRvbWF0aWNhbGx5XG4gICAgICAgIGUuY2hvcENvb2xkb3duIC09IGR0O1xuICAgICAgICBpZiAoZS5jaG9wQ29vbGRvd24gPD0gMCAmJiBuZWFyZXN0VHJlZSkge1xuICAgICAgICAgIGNvbnN0IHRkID0gTWF0aC5oeXBvdChuZWFyZXN0VHJlZS54IC0gZS5wb3MueCwgbmVhcmVzdFRyZWUueiAtIGUucG9zLnopO1xuICAgICAgICAgIGlmICh0ZCA8IGUucmFkaXVzICsgbmVhcmVzdFRyZWUucmFkaXVzICsgMi40KSB7XG4gICAgICAgICAgICBlLmNob3BDb29sZG93biA9IGUua2luZCA9PT0gJ2Jvc3NfY29ycCcgPyAwLjQ1IDogMC43NTtcbiAgICAgICAgICAgIHRoaXMudG1wVmVjLnNldChuZWFyZXN0VHJlZS54LCAxLjUsIG5lYXJlc3RUcmVlLnopO1xuICAgICAgICAgICAgY29uc3QgcmVzID0gd29ybGQuZGFtYWdlUHJvcHNBdCh0aGlzLnRtcFZlYywgZS5raW5kID09PSAnYm9zc19jb3JwJyA/IDMuOCA6IDIuMiwgZGVzdHJ1Y3Rpb24pO1xuICAgICAgICAgICAgaWYgKHJlcy5kZXN0cm95ZWRUcmVlKSB7XG4gICAgICAgICAgICAgIG9uVHJlZUZlbGxlZEJ5RW5lbXkoKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cblxuICAgICAgICAvLyBBdHRhY2tzIVxuICAgICAgICBlLmZpcmVDb29sZG93biAtPSBkdDtcbiAgICAgICAgZS5zZWNvbmRhcnlDb29sZG93biAtPSBkdDtcblxuICAgICAgICBpZiAoZS5raW5kID09PSAnbG9nZ2luZ190YW5rJykge1xuICAgICAgICAgIGlmIChkaXN0UGxheWVyIDwgNTYgJiYgZS5maXJlQ29vbGRvd24gPD0gMCkge1xuICAgICAgICAgICAgZS5maXJlQ29vbGRvd24gPSAyLjYgKyBNYXRoLnJhbmRvbSgpICogMC45O1xuICAgICAgICAgICAgY29uc3Qgb3JpZ2luID0gbmV3IFRIUkVFLlZlY3RvcjMoZS5wb3MueCwgMi4wLCBlLnBvcy56KTtcbiAgICAgICAgICAgIGNvbnN0IGRpciA9IG5ldyBUSFJFRS5WZWN0b3IzKHBsYXllclBvcy54IC0gZS5wb3MueCwgMS4xIC0gMi4wLCBwbGF5ZXJQb3MueiAtIGUucG9zLnopLm5vcm1hbGl6ZSgpO1xuICAgICAgICAgICAgb25FbmVteVNob290KG9yaWdpbiwgZGlyLCAxMCwgMjYpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSBlbHNlIGlmIChlLmtpbmQgPT09ICdhcm1vcmVkX2NhcicpIHtcbiAgICAgICAgICBpZiAoZGlzdFBsYXllciA8IDU0ICYmIGUuZmlyZUNvb2xkb3duIDw9IDApIHtcbiAgICAgICAgICAgIGUuZmlyZUNvb2xkb3duID0gMS42NSArIE1hdGgucmFuZG9tKCkgKiAwLjc7XG4gICAgICAgICAgICBjb25zdCBvcmlnaW4gPSBuZXcgVEhSRUUuVmVjdG9yMyhlLnBvcy54LCAyLjAsIGUucG9zLnopO1xuICAgICAgICAgICAgY29uc3QgZGlyID0gbmV3IFRIUkVFLlZlY3RvcjMocGxheWVyUG9zLnggLSBlLnBvcy54LCAxLjEgLSAyLjAsIHBsYXllclBvcy56IC0gZS5wb3Mueikubm9ybWFsaXplKCk7XG4gICAgICAgICAgICBvbkVuZW15U2hvb3Qob3JpZ2luLCBkaXIsIDcsIDMwKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSBpZiAoZS5raW5kID09PSAnYm9zc19jb3JwJyAmJiBlLmJvc3NQYXJ0cykge1xuICAgICAgICAgIGNvbnN0IGxlZnRPayA9ICFlLmJvc3NQYXJ0cy5sZWZ0X2FybS5kZXN0cm95ZWQ7XG4gICAgICAgICAgY29uc3QgcmlnaHRPayA9ICFlLmJvc3NQYXJ0cy5yaWdodF9hcm0uZGVzdHJveWVkO1xuXG4gICAgICAgICAgLy8gTWVsZWUgc3RvbXAvc2F3IHN3aXBlXG4gICAgICAgICAgaWYgKGRpc3RQbGF5ZXIgPCBlLnJhZGl1cyArIDMuNiAmJiBlLmNob3BDb29sZG93biA8PSAwKSB7XG4gICAgICAgICAgICBlLmNob3BDb29sZG93biA9IDEuMDtcbiAgICAgICAgICAgIG9uTWVsZWVQbGF5ZXIobGVmdE9rID8gMTYgOiA5KTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICAvLyBSaWdodCBBcm0gV2VhcG9uOiAzLXdheSBoZWF2eSBzcHJlYWQgYmFycmFnZSAoZGlzYWJsZWQgaWYgcmlnaHRfYXJtIGRlc3Ryb3llZCEpXG4gICAgICAgICAgaWYgKHJpZ2h0T2sgJiYgZGlzdFBsYXllciA8IDgyICYmIGUuZmlyZUNvb2xkb3duIDw9IDApIHtcbiAgICAgICAgICAgIGUuZmlyZUNvb2xkb3duID0gMi4xNTtcbiAgICAgICAgICAgIGNvbnN0IHJpZ2h0T3JpZ2luID0gdGhpcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGUsICdyaWdodF9hcm0nLCBuZXcgVEhSRUUuVmVjdG9yMygpKTtcbiAgICAgICAgICAgIGNvbnN0IGJhc2VZYXcgPSBNYXRoLmF0YW4yKC0ocGxheWVyUG9zLnggLSByaWdodE9yaWdpbi54KSwgLShwbGF5ZXJQb3MueiAtIHJpZ2h0T3JpZ2luLnopKTtcbiAgICAgICAgICAgIGZvciAoY29uc3Qgc3ByZWFkIG9mIFstMC4yLCAwLCAwLjJdKSB7XG4gICAgICAgICAgICAgIGNvbnN0IHlhdyA9IGJhc2VZYXcgKyBzcHJlYWQ7XG4gICAgICAgICAgICAgIGNvbnN0IGRpciA9IG5ldyBUSFJFRS5WZWN0b3IzKC1NYXRoLnNpbih5YXcpLCAtMC4xMSwgLU1hdGguY29zKHlhdykpLm5vcm1hbGl6ZSgpO1xuICAgICAgICAgICAgICBvbkVuZW15U2hvb3QocmlnaHRPcmlnaW4uY2xvbmUoKSwgZGlyLCAxMSwgMzApO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH1cblxuICAgICAgICAgIC8vIExlZnQgQXJtIFdlYXBvbjogSGVhdnkgYWltZWQgc2F3LWNhbm5vbiBzaG90IChkaXNhYmxlZCBpZiBsZWZ0X2FybSBkZXN0cm95ZWQhKVxuICAgICAgICAgIGlmIChsZWZ0T2sgJiYgZGlzdFBsYXllciA8IDc2ICYmIGUuc2Vjb25kYXJ5Q29vbGRvd24gPD0gMCkge1xuICAgICAgICAgICAgZS5zZWNvbmRhcnlDb29sZG93biA9IDEuNTU7XG4gICAgICAgICAgICBjb25zdCBsZWZ0T3JpZ2luID0gdGhpcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGUsICdsZWZ0X2FybScsIG5ldyBUSFJFRS5WZWN0b3IzKCkpO1xuICAgICAgICAgICAgY29uc3QgZGlyID0gbmV3IFRIUkVFLlZlY3RvcjMoXG4gICAgICAgICAgICAgIHBsYXllclBvcy54IC0gbGVmdE9yaWdpbi54LFxuICAgICAgICAgICAgICAxLjEgLSBsZWZ0T3JpZ2luLnksXG4gICAgICAgICAgICAgIHBsYXllclBvcy56IC0gbGVmdE9yaWdpbi56LFxuICAgICAgICAgICAgKS5ub3JtYWxpemUoKTtcbiAgICAgICAgICAgIG9uRW5lbXlTaG9vdChsZWZ0T3JpZ2luLCBkaXIsIDEwLCAzMik7XG4gICAgICAgICAgfVxuXG4gICAgICAgICAgLy8gRmFsbGJhY2sgc2xvdyBjb3JlIHB1bHNlIHdoZW4gYm90aCBhcm1zIGFyZSBkZXN0cm95ZWQgc28gYm9zcyBzdGlsbCBmaWdodHMgYmFjayB3ZWFrbHlcbiAgICAgICAgICBpZiAoIWxlZnRPayAmJiAhcmlnaHRPayAmJiBkaXN0UGxheWVyIDwgNzIgJiYgZS5maXJlQ29vbGRvd24gPD0gMCkge1xuICAgICAgICAgICAgZS5maXJlQ29vbGRvd24gPSAzLjE7XG4gICAgICAgICAgICBjb25zdCBjb3JlT3JpZ2luID0gdGhpcy5nZXRCb3NzUGFydFdvcmxkQ2VudGVyKGUsICdjb3JlJywgbmV3IFRIUkVFLlZlY3RvcjMoKSk7XG4gICAgICAgICAgICBjb25zdCBkaXIgPSBuZXcgVEhSRUUuVmVjdG9yMyhcbiAgICAgICAgICAgICAgcGxheWVyUG9zLnggLSBjb3JlT3JpZ2luLngsXG4gICAgICAgICAgICAgIDEuMSAtIGNvcmVPcmlnaW4ueSxcbiAgICAgICAgICAgICAgcGxheWVyUG9zLnogLSBjb3JlT3JpZ2luLnosXG4gICAgICAgICAgICApLm5vcm1hbGl6ZSgpO1xuICAgICAgICAgICAgb25FbmVteVNob290KGNvcmVPcmlnaW4sIGRpciwgOCwgMjUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICAvLyBTeW5jIGV4dHJhR3JvdXAgdHJhbnNmb3JtIChkcm9wIGJpcGVkYWwgYm9zcyBzbGlnaHRseSB3aGVuIGxlZ3MgYXJlIGRlc3Ryb3llZCEpXG4gICAgICBjb25zdCBib3NzRHJvcFkgPSBlLmtpbmQgPT09ICdib3NzX2NvcnAnICYmIGUuYm9zc1BhcnRzPy5sZWdzLmRlc3Ryb3llZCA/IC0xLjggOiAwO1xuICAgICAgZS5leHRyYUdyb3VwLnBvc2l0aW9uLnNldChlLnBvcy54LCBlLnBvcy55ICsgYm9zc0Ryb3BZLCBlLnBvcy56KTtcbiAgICAgIGUuZXh0cmFHcm91cC5yb3RhdGlvbi55ID0gZS55YXc7XG5cbiAgICAgIC8vIFdyaXRlIGludGFjdCB2b3hlbHMgaW50byBzaGFyZWQgSW5zdGFuY2VkTWVzaFxuICAgICAgY29uc3QgY29zID0gTWF0aC5jb3MoZS55YXcpO1xuICAgICAgY29uc3Qgc2luID0gTWF0aC5zaW4oZS55YXcpO1xuICAgICAgZm9yIChjb25zdCBibGsgb2YgZS52b3hlbHMpIHtcbiAgICAgICAgaWYgKCFibGsuaW50YWN0IHx8IGluc3RhbmNlQ3Vyc29yID49IE1BWF9FTkVNWV9WT1hFTFMpIGNvbnRpbnVlO1xuICAgICAgICBsZXQgbHggPSBibGsubHg7XG4gICAgICAgIGxldCBseSA9IGJsay5seTtcbiAgICAgICAgbGV0IGx6ID0gYmxrLmx6O1xuXG4gICAgICAgIGlmIChlLmtpbmQgPT09ICdib3NzX2NvcnAnKSB7XG4gICAgICAgICAgbHkgPSBNYXRoLm1heCgwLjQ1LCBseSArIGJvc3NEcm9wWSk7XG4gICAgICAgICAgLy8gQmlwZWRhbCB3YWxraW5nIHN0cmlkZSBhbmltYXRpb24gZm9yIGxlZ3MhXG4gICAgICAgICAgaWYgKGJsay5wYXJ0ID09PSAnbGVncycgJiYgYmxrLmxlZ1NpZGUpIHtcbiAgICAgICAgICAgIGNvbnN0IHN0cmlkZSA9IE1hdGguc2luKGUud2Fsa1BoYXNlKSAqIGJsay5sZWdTaWRlO1xuICAgICAgICAgICAgbHogKz0gc3RyaWRlICogMC44NTtcbiAgICAgICAgICAgIGx5ICs9IE1hdGgubWF4KDAsIHN0cmlkZSkgKiAwLjQ1O1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGNvbnN0IHd4ID0gZS5wb3MueCArIGx4ICogY29zIC0gbHogKiBzaW47XG4gICAgICAgIGNvbnN0IHd5ID0gZS5wb3MueSArIGx5O1xuICAgICAgICBjb25zdCB3eiA9IGUucG9zLnogKyBseCAqIHNpbiArIGx6ICogY29zO1xuICAgICAgICB0aGlzLmR1bW15LnBvc2l0aW9uLnNldCh3eCwgd3ksIHd6KTtcbiAgICAgICAgdGhpcy5kdW1teS5yb3RhdGlvbi5zZXQoMCwgZS55YXcsIDApO1xuICAgICAgICB0aGlzLmR1bW15LnNjYWxlLnNldChibGsuc3gsIGJsay5zeSwgYmxrLnN6KTtcbiAgICAgICAgdGhpcy5kdW1teS51cGRhdGVNYXRyaXgoKTtcbiAgICAgICAgdGhpcy52b3hlbE1lc2guc2V0TWF0cml4QXQoaW5zdGFuY2VDdXJzb3IsIHRoaXMuZHVtbXkubWF0cml4KTtcblxuICAgICAgICBjb25zdCBwYXJ0Rmxhc2ggPSBlLmJvc3NQYXJ0cyAmJiBibGsucGFydCA/IGUuYm9zc1BhcnRzW2Jsay5wYXJ0XS5oaXRGbGFzaCA+IDAgOiBmYWxzZTtcbiAgICAgICAgY29uc3QgZmxhc2ggPSBwYXJ0Rmxhc2ggfHwgZS5oaXRGbGFzaCA+IDA7XG4gICAgICAgIHRoaXMudm94ZWxNZXNoLnNldENvbG9yQXQoaW5zdGFuY2VDdXJzb3IsIHRoaXMudG1wQ29sb3Iuc2V0SGV4KGZsYXNoID8gMHhmZmZmZmYgOiBibGsuY29sb3JIZXgpKTtcbiAgICAgICAgaW5zdGFuY2VDdXJzb3IrKztcbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gaW5zdGFuY2VDdXJzb3I7IGkgPCBNQVhfRU5FTVlfVk9YRUxTOyBpKyspIHtcbiAgICAgIHRoaXMudm94ZWxNZXNoLnNldE1hdHJpeEF0KGksIHRoaXMuemVyb01hdHJpeCk7XG4gICAgfVxuICAgIHRoaXMudm94ZWxNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBpZiAodGhpcy52b3hlbE1lc2guaW5zdGFuY2VDb2xvcikgdGhpcy52b3hlbE1lc2guaW5zdGFuY2VDb2xvci5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIH1cblxuICBwdWJsaWMgZ2V0QWxpdmVDb3VudCgpOiBudW1iZXIge1xuICAgIGxldCBuID0gMDtcbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzKSBpZiAoZS5hbGl2ZSkgbisrO1xuICAgIHJldHVybiBuO1xuICB9XG5cbiAgcHVibGljIGdldEJvc3MoKTogRW5lbXlFbnRpdHkgfCBudWxsIHtcbiAgICBmb3IgKGNvbnN0IGUgb2YgdGhpcy5lbmVtaWVzKSB7XG4gICAgICBpZiAoZS5hbGl2ZSAmJiBlLmtpbmQgPT09ICdib3NzX2NvcnAnKSByZXR1cm4gZTtcbiAgICB9XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSB7IEdhbWVUZXh0dXJlcyB9IGZyb20gJy4vdGV4dHVyZXMnO1xuaW1wb3J0IHR5cGUgeyBQcm9wS2luZCB9IGZyb20gJy4vdHlwZXMnO1xuaW1wb3J0IHR5cGUgeyBWb3hlbERlc3RydWN0aW9uU3lzdGVtIH0gZnJvbSAnLi92b3hlbERlc3RydWN0aW9uJztcblxuZXhwb3J0IGludGVyZmFjZSBQcm9wVm94ZWwge1xuICBpbnN0YW5jZUluZGV4OiBudW1iZXI7XG4gIHd4OiBudW1iZXI7XG4gIHd5OiBudW1iZXI7XG4gIHd6OiBudW1iZXI7XG4gIHN4OiBudW1iZXI7XG4gIHN5OiBudW1iZXI7XG4gIHN6OiBudW1iZXI7XG4gIGNvbG9ySGV4OiBudW1iZXI7XG4gIGlzVHJ1bms6IGJvb2xlYW47XG4gIGludGFjdDogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEZXN0cnVjdGlibGVQcm9wIHtcbiAgaWQ6IG51bWJlcjtcbiAga2luZDogUHJvcEtpbmQ7XG4gIHg6IG51bWJlcjtcbiAgejogbnVtYmVyO1xuICByYWRpdXM6IG51bWJlcjtcbiAgaGVpZ2h0OiBudW1iZXI7XG4gIGFsaXZlOiBib29sZWFuO1xuICBpc1RpdGxlUHJvcDogYm9vbGVhbjtcbiAgZmFkZWQ6IGJvb2xlYW47XG4gIHZveGVsczogUHJvcFZveGVsW107XG4gIGludGFjdENvdW50OiBudW1iZXI7XG4gIGluaXRpYWxDb3VudDogbnVtYmVyO1xufVxuXG5leHBvcnQgY29uc3QgQVJFTkFfUkFESVVTID0gMTI5OyAvLyAxLjR4IG9mIG9yaWdpbmFsIDkyICh3aWR0aCAmIGRlcHRoIGVhY2ggMS40eClcbmNvbnN0IE1BWF9XT1JMRF9WT1hFTFMgPSAzNjAwO1xuXG5leHBvcnQgY2xhc3MgRm9yZXN0V29ybGQge1xuICBwdWJsaWMgcmVhZG9ubHkgcHJvcHM6IERlc3RydWN0aWJsZVByb3BbXSA9IFtdO1xuICBwdWJsaWMgcmVhZG9ubHkgb3BhcXVlTWVzaDogVEhSRUUuSW5zdGFuY2VkTWVzaDtcbiAgcHVibGljIHJlYWRvbmx5IGZhZGVkTWVzaDogVEhSRUUuSW5zdGFuY2VkTWVzaDtcbiAgcHVibGljIHJlYWRvbmx5IHN1bkxpZ2h0OiBUSFJFRS5EaXJlY3Rpb25hbExpZ2h0O1xuICBwdWJsaWMgcmVhZG9ubHkgY2xvdWRzR3JvdXA6IFRIUkVFLkdyb3VwO1xuXG4gIHB1YmxpYyBpbml0aWFsVHJlZUNvdW50ID0gMDtcbiAgcHVibGljIHJlbWFpbmluZ1RyZWVDb3VudCA9IDA7XG5cbiAgcHJpdmF0ZSB2b3hlbEN1cnNvciA9IDA7XG4gIHByaXZhdGUgZHVtbXkgPSBuZXcgVEhSRUUuT2JqZWN0M0QoKTtcbiAgcHJpdmF0ZSB6ZXJvTWF0cml4ID0gbmV3IFRIUkVFLk1hdHJpeDQoKS5tYWtlU2NhbGUoMCwgMCwgMCk7XG4gIHByaXZhdGUgdG1wQ29sb3IgPSBuZXcgVEhSRUUuQ29sb3IoKTtcblxuICBjb25zdHJ1Y3RvcihzY2VuZTogVEhSRUUuU2NlbmUsIHRleHR1cmVzOiBHYW1lVGV4dHVyZXMpIHtcbiAgICAvLyAxLiBCcmlnaHQgYmx1ZSBza3kgZG9tZSBzaGFkZXIgKGV4cGFuZGVkIGZvciAxLjR4IGFyZW5hKVxuICAgIGNvbnN0IHNreUdlbyA9IG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgzNjAsIDI0LCAxNik7XG4gICAgY29uc3Qgc2t5TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHNpZGU6IFRIUkVFLkJhY2tTaWRlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICB1bmlmb3Jtczoge1xuICAgICAgICB1WmVuaXRoOiB7IHZhbHVlOiBuZXcgVEhSRUUuQ29sb3IoJyMyYjhmZjAnKSB9LFxuICAgICAgICB1SG9yaXpvbjogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjYzhlY2ZmJykgfSxcbiAgICAgICAgdUdyb3VuZDogeyB2YWx1ZTogbmV3IFRIUkVFLkNvbG9yKCcjNmRiODVhJykgfSxcbiAgICAgIH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMzIHZEaXI7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICB2RGlyID0gbm9ybWFsaXplKHBvc2l0aW9uKTtcbiAgICAgICAgICBnbF9Qb3NpdGlvbiA9IHByb2plY3Rpb25NYXRyaXggKiBtb2RlbFZpZXdNYXRyaXggKiB2ZWM0KHBvc2l0aW9uLCAxLjApO1xuICAgICAgICB9XG4gICAgICBgLFxuICAgICAgZnJhZ21lbnRTaGFkZXI6IGBcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVaZW5pdGg7XG4gICAgICAgIHVuaWZvcm0gdmVjMyB1SG9yaXpvbjtcbiAgICAgICAgdW5pZm9ybSB2ZWMzIHVHcm91bmQ7XG4gICAgICAgIHZhcnlpbmcgdmVjMyB2RGlyO1xuICAgICAgICB2b2lkIG1haW4oKSB7XG4gICAgICAgICAgZmxvYXQgaCA9IGNsYW1wKHZEaXIueSwgLTEuMCwgMS4wKTtcbiAgICAgICAgICB2ZWMzIGNvbCA9IGggPj0gMC4wXG4gICAgICAgICAgICA/IG1peCh1SG9yaXpvbiwgdVplbml0aCwgcG93KG1heChoLCAwLjAwMDEpLCAwLjUyKSlcbiAgICAgICAgICAgIDogbWl4KHVIb3Jpem9uLCB1R3JvdW5kLCBwb3cobWF4KC1oLCAwLjAwMDEpLCAwLjQpKTtcbiAgICAgICAgICBnbF9GcmFnQ29sb3IgPSB2ZWM0KGNvbCwgMS4wKTtcbiAgICAgICAgICAjaW5jbHVkZSA8dG9uZW1hcHBpbmdfZnJhZ21lbnQ+XG4gICAgICAgICAgI2luY2x1ZGUgPGNvbG9yc3BhY2VfZnJhZ21lbnQ+XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgfSk7XG4gICAgc2NlbmUuYWRkKG5ldyBUSFJFRS5NZXNoKHNreUdlbywgc2t5TWF0KSk7XG5cbiAgICAvLyBIb3Jpem9uLW1hdGNoZWQgYXRtb3NwaGVyaWMgZm9nIHNjYWxlZCBmb3IgMS40eCBhcmVuYVxuICAgIHNjZW5lLmZvZyA9IG5ldyBUSFJFRS5Gb2coJyNjNmViZmYnLCA5NSwgMjg1KTtcblxuICAgIC8vIDIuIEJhbGFuY2VkIDMtcG9pbnQgc3VubGl0IGxpZ2h0aW5nXG4gICAgY29uc3QgaGVtaSA9IG5ldyBUSFJFRS5IZW1pc3BoZXJlTGlnaHQoMHhkOWYyZmYsIDB4NGI3YTNhLCAxLjM1KTtcbiAgICBzY2VuZS5hZGQoaGVtaSk7XG5cbiAgICB0aGlzLnN1bkxpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoMHhmZmY2ZGMsIDIuMzUpO1xuICAgIHRoaXMuc3VuTGlnaHQucG9zaXRpb24uc2V0KDM2LCA1OCwgMjgpO1xuICAgIHRoaXMuc3VuTGlnaHQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cubWFwU2l6ZS5zZXQoMTAyNCwgMTAyNCk7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLm5lYXIgPSAxMDtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEuZmFyID0gMTQwO1xuICAgIGNvbnN0IGQgPSAzNDtcbiAgICB0aGlzLnN1bkxpZ2h0LnNoYWRvdy5jYW1lcmEubGVmdCA9IC1kO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmNhbWVyYS5yaWdodCA9IGQ7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLnRvcCA9IGQ7XG4gICAgdGhpcy5zdW5MaWdodC5zaGFkb3cuY2FtZXJhLmJvdHRvbSA9IC1kO1xuICAgIHRoaXMuc3VuTGlnaHQuc2hhZG93LmJpYXMgPSAtMC4wMDA2O1xuICAgIHNjZW5lLmFkZCh0aGlzLnN1bkxpZ2h0KTtcbiAgICBzY2VuZS5hZGQodGhpcy5zdW5MaWdodC50YXJnZXQpO1xuXG4gICAgY29uc3QgZmlsbExpZ2h0ID0gbmV3IFRIUkVFLkRpcmVjdGlvbmFsTGlnaHQoMHg5ZWQ5ZmYsIDAuNTUpO1xuICAgIGZpbGxMaWdodC5wb3NpdGlvbi5zZXQoLTQwLCAyNiwgLTMyKTtcbiAgICBzY2VuZS5hZGQoZmlsbExpZ2h0KTtcblxuICAgIC8vIDMuIFN1bmxpdCBkYXBwbGVkIGZvcmVzdCBncm91bmQgKDM2MC1kZWdyZWUgd2lkZSBtZWFkb3cpXG4gICAgY29uc3QgZ3JvdW5kR2VvID0gbmV3IFRIUkVFLkNpcmNsZUdlb21ldHJ5KEFSRU5BX1JBRElVUyArIDY0LCA1Nik7XG4gICAgZ3JvdW5kR2VvLnJvdGF0ZVgoLU1hdGguUEkgLyAyKTtcbiAgICBjb25zdCBncm91bmRNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IG1hcDogdGV4dHVyZXMuZm9yZXN0R3JvdW5kIH0pO1xuICAgIGNvbnN0IGdyb3VuZCA9IG5ldyBUSFJFRS5NZXNoKGdyb3VuZEdlbywgZ3JvdW5kTWF0KTtcbiAgICBncm91bmQucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgc2NlbmUuYWRkKGdyb3VuZCk7XG5cbiAgICAvLyBTdWJ0bGUgc3VubGl0IGNsZWFyaW5nIHJpbmcgaW4gdGhlIGNlbnRlclxuICAgIGNvbnN0IHBhdGhHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDE1LCAxOS41LCA0MCk7XG4gICAgcGF0aEdlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gICAgY29uc3QgcGF0aE1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweGMyOWU2OCxcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgb3BhY2l0eTogMC40MixcbiAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgIH0pO1xuICAgIGNvbnN0IHBhdGhNZXNoID0gbmV3IFRIUkVFLk1lc2gocGF0aEdlbywgcGF0aE1hdCk7XG4gICAgcGF0aE1lc2gucG9zaXRpb24ueSA9IDAuMDI7XG4gICAgc2NlbmUuYWRkKHBhdGhNZXNoKTtcblxuICAgIC8vIDQuIERpc3RhbnQgbW91bnRhaW4gJiBvdXRlciBmb3Jlc3QgcmlkZ2Ugc2lsaG91ZXR0ZSBmb3IgMzYwLWRlZ3JlZSBkZXB0aFxuICAgIHRoaXMuYnVpbGREaXN0YW50SG9yaXpvbihzY2VuZSk7XG5cbiAgICAvLyA1LiBTdHlsaXplZCBkcmlmdGluZyB2b3hlbCBjbG91ZHNcbiAgICB0aGlzLmNsb3Vkc0dyb3VwID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3QgY2xvdWRNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweGZmZmZmZiB9KTtcbiAgICBjb25zdCBjbG91ZEdlbyA9IG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxLCAxLCAxKTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDIwOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IChpIC8gMjApICogTWF0aC5QSSAqIDIgKyAoaSAlIDMpICogMC4yO1xuICAgICAgY29uc3QgZGlzdCA9IDk2ICsgKGkgJSA0KSAqIDM0O1xuICAgICAgY29uc3QgY2cgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICAgIGNnLnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmcpICogZGlzdCwgMzggKyAoaSAlIDMpICogOSwgTWF0aC5zaW4oYW5nKSAqIGRpc3QpO1xuICAgICAgY29uc3QgcGFydHM6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyXT4gPSBbXG4gICAgICAgIFswLCAwLCAwLCAxMiwgMy4yLCA2LjVdLFxuICAgICAgICBbLTUsIDEuMiwgMC41LCA3LCAyLjgsIDVdLFxuICAgICAgICBbNS4yLCAwLjgsIC0wLjUsIDYuNSwgMi41LCA0LjhdLFxuICAgICAgXTtcbiAgICAgIGZvciAoY29uc3QgW3gsIHksIHosIHcsIGgsIGR6XSBvZiBwYXJ0cykge1xuICAgICAgICBjb25zdCBtID0gbmV3IFRIUkVFLk1lc2goY2xvdWRHZW8sIGNsb3VkTWF0KTtcbiAgICAgICAgbS5wb3NpdGlvbi5zZXQoeCwgeSwgeik7XG4gICAgICAgIG0uc2NhbGUuc2V0KHcsIGgsIGR6KTtcbiAgICAgICAgY2cuYWRkKG0pO1xuICAgICAgfVxuICAgICAgY2cucm90YXRpb24ueSA9IGFuZztcbiAgICAgIHRoaXMuY2xvdWRzR3JvdXAuYWRkKGNnKTtcbiAgICB9XG4gICAgc2NlbmUuYWRkKHRoaXMuY2xvdWRzR3JvdXApO1xuXG4gICAgLy8gNi4gVHdvIEluc3RhbmNlZE1lc2hlcyBmb3IgYWxsIGRlc3RydWN0aWJsZSB3b3JsZCB2b3hlbHM6XG4gICAgLy8gICAgb3BhcXVlTWVzaCAobm9ybWFsKSArIGZhZGVkTWVzaCAoY2FtZXJhLW9jY2x1c2lvbiB0cmFuc2x1Y2VudCEpXG4gICAgY29uc3Qgdm94R2VvID0gbmV3IFRIUkVFLkJveEdlb21ldHJ5KDEsIDEsIDEpO1xuICAgIGNvbnN0IG9wYXF1ZU1hdCA9IG5ldyBUSFJFRS5NZXNoTGFtYmVydE1hdGVyaWFsKHsgY29sb3I6IDB4ZmZmZmZmIH0pO1xuICAgIGNvbnN0IGZhZGVkTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZmZmZmLFxuICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICBvcGFjaXR5OiAwLjI2LFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgfSk7XG5cbiAgICB0aGlzLm9wYXF1ZU1lc2ggPSBuZXcgVEhSRUUuSW5zdGFuY2VkTWVzaCh2b3hHZW8sIG9wYXF1ZU1hdCwgTUFYX1dPUkxEX1ZPWEVMUyk7XG4gICAgdGhpcy5vcGFxdWVNZXNoLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHRoaXMub3BhcXVlTWVzaC5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLm9wYXF1ZU1lc2guZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuXG4gICAgdGhpcy5mYWRlZE1lc2ggPSBuZXcgVEhSRUUuSW5zdGFuY2VkTWVzaCh2b3hHZW8sIGZhZGVkTWF0LCBNQVhfV09STERfVk9YRUxTKTtcbiAgICB0aGlzLmZhZGVkTWVzaC5jYXN0U2hhZG93ID0gZmFsc2U7XG4gICAgdGhpcy5mYWRlZE1lc2gucmVjZWl2ZVNoYWRvdyA9IGZhbHNlO1xuICAgIHRoaXMuZmFkZWRNZXNoLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTUFYX1dPUkxEX1ZPWEVMUzsgaSsrKSB7XG4gICAgICB0aGlzLm9wYXF1ZU1lc2guc2V0TWF0cml4QXQoaSwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgIHRoaXMub3BhcXVlTWVzaC5zZXRDb2xvckF0KGksIHRoaXMudG1wQ29sb3Iuc2V0SGV4KDB4ZmZmZmZmKSk7XG4gICAgICB0aGlzLmZhZGVkTWVzaC5zZXRNYXRyaXhBdChpLCB0aGlzLnplcm9NYXRyaXgpO1xuICAgICAgdGhpcy5mYWRlZE1lc2guc2V0Q29sb3JBdChpLCB0aGlzLnRtcENvbG9yLnNldEhleCgweGZmZmZmZikpO1xuICAgIH1cbiAgICB0aGlzLm9wYXF1ZU1lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHRoaXMuZmFkZWRNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBpZiAodGhpcy5vcGFxdWVNZXNoLmluc3RhbmNlQ29sb3IpIHRoaXMub3BhcXVlTWVzaC5pbnN0YW5jZUNvbG9yLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBpZiAodGhpcy5mYWRlZE1lc2guaW5zdGFuY2VDb2xvcikgdGhpcy5mYWRlZE1lc2guaW5zdGFuY2VDb2xvci5uZWVkc1VwZGF0ZSA9IHRydWU7XG5cbiAgICBzY2VuZS5hZGQodGhpcy5vcGFxdWVNZXNoKTtcbiAgICBzY2VuZS5hZGQodGhpcy5mYWRlZE1lc2gpO1xuXG4gICAgdGhpcy5wb3B1bGF0ZUZvcmVzdCgpO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZERpc3RhbnRIb3Jpem9uKHNjZW5lOiBUSFJFRS5TY2VuZSk6IHZvaWQge1xuICAgIGNvbnN0IGhpbGxHZW8gPSBuZXcgVEhSRUUuQ29uZUdlb21ldHJ5KDEsIDEsIDUpO1xuICAgIGNvbnN0IGhpbGxNYXQgPSBuZXcgVEhSRUUuTWVzaExhbWJlcnRNYXRlcmlhbCh7IGNvbG9yOiAweGZmZmZmZiB9KTtcbiAgICBjb25zdCBoaWxscyA9IG5ldyBUSFJFRS5JbnN0YW5jZWRNZXNoKGhpbGxHZW8sIGhpbGxNYXQsIDY0KTtcbiAgICBjb25zdCBkdW1teSA9IG5ldyBUSFJFRS5PYmplY3QzRCgpO1xuICAgIGNvbnN0IGNvbCA9IG5ldyBUSFJFRS5Db2xvcigpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNjQ7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKGkgLyA2NCkgKiBNYXRoLlBJICogMjtcbiAgICAgIGNvbnN0IHIgPSBBUkVOQV9SQURJVVMgKyAyNiArIChpICUgMykgKiAxODtcbiAgICAgIGNvbnN0IGggPSAxOCArIChpICUgNSkgKiA3LjU7XG4gICAgICBjb25zdCB3ID0gMTggKyAoaSAlIDQpICogNjtcbiAgICAgIGR1bW15LnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmcpICogciwgaCAqIDAuNDUsIE1hdGguc2luKGFuZykgKiByKTtcbiAgICAgIGR1bW15LnJvdGF0aW9uLnkgPSBpICogMC43O1xuICAgICAgZHVtbXkuc2NhbGUuc2V0KHcsIGgsIHcpO1xuICAgICAgZHVtbXkudXBkYXRlTWF0cml4KCk7XG4gICAgICBoaWxscy5zZXRNYXRyaXhBdChpLCBkdW1teS5tYXRyaXgpO1xuICAgICAgY29sLnNldEhleChpICUgMiA9PT0gMCA/IDB4NjJhODc2IDogMHg1Mjk0NmQpO1xuICAgICAgaGlsbHMuc2V0Q29sb3JBdChpLCBjb2wpO1xuICAgIH1cbiAgICBoaWxscy5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgaWYgKGhpbGxzLmluc3RhbmNlQ29sb3IpIGhpbGxzLmluc3RhbmNlQ29sb3IubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHNjZW5lLmFkZChoaWxscyk7XG5cbiAgICAvLyBBcmVuYSB3b29kZW4gYm91bmRhcnkgcG9zdHMgc28gcGxheWVyIGNsZWFybHkgZmVlbHMgdGhlIDM2MC1kZWdyZWUgZm9yZXN0IHBlcmltZXRlclxuICAgIGNvbnN0IHBvc3RHZW8gPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC45NSwgMi40LCAwLjk1KTtcbiAgICBjb25zdCBwb3N0TWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHg2ZjRhMmEgfSk7XG4gICAgY29uc3QgcG9zdHMgPSBuZXcgVEhSRUUuSW5zdGFuY2VkTWVzaChwb3N0R2VvLCBwb3N0TWF0LCA1Mik7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA1MjsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoaSAvIDUyKSAqIE1hdGguUEkgKiAyO1xuICAgICAgZHVtbXkucG9zaXRpb24uc2V0KE1hdGguY29zKGFuZykgKiBBUkVOQV9SQURJVVMsIDEuMiwgTWF0aC5zaW4oYW5nKSAqIEFSRU5BX1JBRElVUyk7XG4gICAgICBkdW1teS5yb3RhdGlvbi5zZXQoMCwgLWFuZywgMCk7XG4gICAgICBkdW1teS5zY2FsZS5zZXQoMSwgMSwgMSk7XG4gICAgICBkdW1teS51cGRhdGVNYXRyaXgoKTtcbiAgICAgIHBvc3RzLnNldE1hdHJpeEF0KGksIGR1bW15Lm1hdHJpeCk7XG4gICAgfVxuICAgIHBvc3RzLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBzY2VuZS5hZGQocG9zdHMpO1xuICB9XG5cbiAgcHVibGljIHBvcHVsYXRlRm9yZXN0KCk6IHZvaWQge1xuICAgIHRoaXMucHJvcHMubGVuZ3RoID0gMDtcbiAgICB0aGlzLnZveGVsQ3Vyc29yID0gMDtcbiAgICB0aGlzLmluaXRpYWxUcmVlQ291bnQgPSAwO1xuICAgIHRoaXMucmVtYWluaW5nVHJlZUNvdW50ID0gMDtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTUFYX1dPUkxEX1ZPWEVMUzsgaSsrKSB7XG4gICAgICB0aGlzLm9wYXF1ZU1lc2guc2V0TWF0cml4QXQoaSwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgIHRoaXMuZmFkZWRNZXNoLnNldE1hdHJpeEF0KGksIHRoaXMuemVyb01hdHJpeCk7XG4gICAgfVxuXG4gICAgLy8gRGV0ZXJtaW5pc3RpYyBwc2V1ZG8tcmFuZG9tIHNvIGZvcmVzdCBsYXlvdXQgaXMgbHVzaCwgYmFsYW5jZWQsIGFuZCB1bm9ic3RydWN0ZWQgYXQgc3Bhd25cbiAgICBsZXQgc2VlZCA9IDQyMTk7XG4gICAgY29uc3QgcmFuZCA9ICgpID0+IHtcbiAgICAgIHNlZWQgPSAoc2VlZCAqIDE2ODA3KSAlIDIxNDc0ODM2NDc7XG4gICAgICByZXR1cm4gKHNlZWQgLSAxKSAvIDIxNDc0ODM2NDY7XG4gICAgfTtcblxuICAgIGNvbnN0IG9jY3VwaWVkOiBBcnJheTx7IHg6IG51bWJlcjsgejogbnVtYmVyOyByOiBudW1iZXIgfT4gPSBbXG4gICAgICB7IHg6IDAsIHo6IDAsIHI6IDEyLjUgfSwgLy8gQ2xlYXIgc3Bhd24gbWVhZG93IGZvciB0YW5rICsgY2FtZXJhIHNpZ2h0bGluZVxuICAgIF07XG5cbiAgICAvLyBSZXNlcnZlIHRpdGxlLXNjcmVlbiBjb21lZHkgdHJlZXMgYmVoaW5kIHRoZSB0YW5rIChhcm91bmQgeiA9ICsxMC4uKzI0LCB4ID0gLTEyLi4rMTIpXG4gICAgY29uc3QgdGl0bGVUcmVlQ29vcmRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXJdPiA9IFtcbiAgICAgIFstNi41LCAxMy41XSxcbiAgICAgIFswLjUsIDE1LjVdLFxuICAgICAgWzcuMiwgMTMuMF0sXG4gICAgICBbLTMuNSwgMjAuNV0sXG4gICAgICBbNC44LCAyMS4wXSxcbiAgICAgIFstMTAuNSwgMTguMF0sXG4gICAgICBbMTEuMCwgMTguNV0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFt0eCwgdHpdIG9mIHRpdGxlVHJlZUNvb3Jkcykge1xuICAgICAgdGhpcy5jcmVhdGVUcmVlKHR4LCB0eiwgMC45NSArIHJhbmQoKSAqIDAuMjUsIHRydWUpO1xuICAgICAgb2NjdXBpZWQucHVzaCh7IHg6IHR4LCB6OiB0eiwgcjogNC41IH0pO1xuICAgIH1cblxuICAgIC8vIFBsYWNlIDEwIGN1dGUgd29vZGVuIGNhYmlucyBhcm91bmQgdGhlIGV4cGFuZGVkIGZvcmVzdFxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTA7IGkrKykge1xuICAgICAgY29uc3QgYW5nID0gKGkgLyAxMCkgKiBNYXRoLlBJICogMiArIDAuMzU7XG4gICAgICBjb25zdCBkaXN0ID0gMzggKyByYW5kKCkgKiA1NDtcbiAgICAgIGNvbnN0IGN4ID0gTWF0aC5jb3MoYW5nKSAqIGRpc3Q7XG4gICAgICBjb25zdCBjeiA9IE1hdGguc2luKGFuZykgKiBkaXN0O1xuICAgICAgaWYgKG9jY3VwaWVkLmV2ZXJ5KChvKSA9PiBNYXRoLmh5cG90KGN4IC0gby54LCBjeiAtIG8ueikgPiBvLnIgKyA2LjgpKSB7XG4gICAgICAgIHRoaXMuY3JlYXRlQ2FiaW4oY3gsIGN6KTtcbiAgICAgICAgb2NjdXBpZWQucHVzaCh7IHg6IGN4LCB6OiBjeiwgcjogNi44IH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIFBsYWNlIDMwIG1vc3N5IHZveGVsIHJvY2tzIChzY2FsZWQgZm9yIDEuOTZ4IGFyZWEpXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAzMDsgaSsrKSB7XG4gICAgICBmb3IgKGxldCB0cmllcyA9IDA7IHRyaWVzIDwgMjI7IHRyaWVzKyspIHtcbiAgICAgICAgY29uc3QgYW5nID0gcmFuZCgpICogTWF0aC5QSSAqIDI7XG4gICAgICAgIGNvbnN0IGRpc3QgPSAxNyArIHJhbmQoKSAqIChBUkVOQV9SQURJVVMgLSAyNCk7XG4gICAgICAgIGNvbnN0IHJ4ID0gTWF0aC5jb3MoYW5nKSAqIGRpc3Q7XG4gICAgICAgIGNvbnN0IHJ6ID0gTWF0aC5zaW4oYW5nKSAqIGRpc3Q7XG4gICAgICAgIGlmIChvY2N1cGllZC5ldmVyeSgobykgPT4gTWF0aC5oeXBvdChyeCAtIG8ueCwgcnogLSBvLnopID4gby5yICsgNC4yKSkge1xuICAgICAgICAgIHRoaXMuY3JlYXRlUm9jayhyeCwgcnosIDAuODUgKyByYW5kKCkgKiAwLjQ1KTtcbiAgICAgICAgICBvY2N1cGllZC5wdXNoKHsgeDogcngsIHo6IHJ6LCByOiA0LjIgfSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBQbGFjZSA5NCBsdXNoIHZveGVsIHRyZWVzIGFjcm9zcyB0aGUgMS40eCBleHBhbmRlZCAzNjAtZGVncmVlIGZvcmVzdCAobWFpbnRhaW5zIGRlbnNpdHkhKVxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgOTQ7IGkrKykge1xuICAgICAgZm9yIChsZXQgdHJpZXMgPSAwOyB0cmllcyA8IDI2OyB0cmllcysrKSB7XG4gICAgICAgIGNvbnN0IGFuZyA9IHJhbmQoKSAqIE1hdGguUEkgKiAyO1xuICAgICAgICAvLyBVc2Ugc3FydCBkaXN0cmlidXRpb24gZm9yIHVuaWZvcm0gYXJlYSBkZW5zaXR5IGFjcm9zcyB0aGUgd2lkZXIgY2lyY2xlXG4gICAgICAgIGNvbnN0IHQgPSBNYXRoLnNxcnQocmFuZCgpKTtcbiAgICAgICAgY29uc3QgZGlzdCA9IDE2ICsgdCAqIChBUkVOQV9SQURJVVMgLSAyMik7XG4gICAgICAgIGNvbnN0IHR4ID0gTWF0aC5jb3MoYW5nKSAqIGRpc3Q7XG4gICAgICAgIGNvbnN0IHR6ID0gTWF0aC5zaW4oYW5nKSAqIGRpc3Q7XG4gICAgICAgIGlmIChvY2N1cGllZC5ldmVyeSgobykgPT4gTWF0aC5oeXBvdCh0eCAtIG8ueCwgdHogLSBvLnopID4gby5yICsgNS4wKSkge1xuICAgICAgICAgIHRoaXMuY3JlYXRlVHJlZSh0eCwgdHosIDAuODUgKyByYW5kKCkgKiAwLjQsIGZhbHNlKTtcbiAgICAgICAgICBvY2N1cGllZC5wdXNoKHsgeDogdHgsIHo6IHR6LCByOiA1LjAgfSk7XG4gICAgICAgICAgYnJlYWs7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLm9wYXF1ZU1lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHRoaXMuZmFkZWRNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBpZiAodGhpcy5vcGFxdWVNZXNoLmluc3RhbmNlQ29sb3IpIHRoaXMub3BhcXVlTWVzaC5pbnN0YW5jZUNvbG9yLm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICBpZiAodGhpcy5mYWRlZE1lc2guaW5zdGFuY2VDb2xvcikgdGhpcy5mYWRlZE1lc2guaW5zdGFuY2VDb2xvci5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIH1cblxuICBwcml2YXRlIHB1c2hWb3hlbChcbiAgICBwcm9wOiBEZXN0cnVjdGlibGVQcm9wLFxuICAgIHd4OiBudW1iZXIsXG4gICAgd3k6IG51bWJlcixcbiAgICB3ejogbnVtYmVyLFxuICAgIHN4OiBudW1iZXIsXG4gICAgc3k6IG51bWJlcixcbiAgICBzejogbnVtYmVyLFxuICAgIGNvbG9ySGV4OiBudW1iZXIsXG4gICAgaXNUcnVuazogYm9vbGVhbixcbiAgKTogdm9pZCB7XG4gICAgaWYgKHRoaXMudm94ZWxDdXJzb3IgPj0gTUFYX1dPUkxEX1ZPWEVMUykgcmV0dXJuO1xuICAgIGNvbnN0IGlkeCA9IHRoaXMudm94ZWxDdXJzb3IrKztcbiAgICBjb25zdCB2OiBQcm9wVm94ZWwgPSB7XG4gICAgICBpbnN0YW5jZUluZGV4OiBpZHgsXG4gICAgICB3eCxcbiAgICAgIHd5LFxuICAgICAgd3osXG4gICAgICBzeCxcbiAgICAgIHN5LFxuICAgICAgc3osXG4gICAgICBjb2xvckhleCxcbiAgICAgIGlzVHJ1bmssXG4gICAgICBpbnRhY3Q6IHRydWUsXG4gICAgfTtcbiAgICBwcm9wLnZveGVscy5wdXNoKHYpO1xuICAgIHByb3AuaW50YWN0Q291bnQrKztcbiAgICBwcm9wLmluaXRpYWxDb3VudCsrO1xuXG4gICAgdGhpcy5kdW1teS5wb3NpdGlvbi5zZXQod3gsIHd5LCB3eik7XG4gICAgdGhpcy5kdW1teS5yb3RhdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgdGhpcy5kdW1teS5zY2FsZS5zZXQoc3gsIHN5LCBzeik7XG4gICAgdGhpcy5kdW1teS51cGRhdGVNYXRyaXgoKTtcbiAgICB0aGlzLm9wYXF1ZU1lc2guc2V0TWF0cml4QXQoaWR4LCB0aGlzLmR1bW15Lm1hdHJpeCk7XG4gICAgdGhpcy5vcGFxdWVNZXNoLnNldENvbG9yQXQoaWR4LCB0aGlzLnRtcENvbG9yLnNldEhleChjb2xvckhleCkpO1xuICAgIHRoaXMuZmFkZWRNZXNoLnNldE1hdHJpeEF0KGlkeCwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICB0aGlzLmZhZGVkTWVzaC5zZXRDb2xvckF0KGlkeCwgdGhpcy50bXBDb2xvci5zZXRIZXgoY29sb3JIZXgpKTtcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlVHJlZSh4OiBudW1iZXIsIHo6IG51bWJlciwgc2NhbGU6IG51bWJlciwgaXNUaXRsZVByb3A6IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBjb25zdCBwcm9wOiBEZXN0cnVjdGlibGVQcm9wID0ge1xuICAgICAgaWQ6IHRoaXMucHJvcHMubGVuZ3RoLFxuICAgICAga2luZDogJ3RyZWUnLFxuICAgICAgeCxcbiAgICAgIHosXG4gICAgICByYWRpdXM6IDEuNSAqIHNjYWxlLFxuICAgICAgaGVpZ2h0OiA3LjQgKiBzY2FsZSxcbiAgICAgIGFsaXZlOiB0cnVlLFxuICAgICAgaXNUaXRsZVByb3AsXG4gICAgICBmYWRlZDogZmFsc2UsXG4gICAgICB2b3hlbHM6IFtdLFxuICAgICAgaW50YWN0Q291bnQ6IDAsXG4gICAgICBpbml0aWFsQ291bnQ6IDAsXG4gICAgfTtcblxuICAgIGNvbnN0IGJhcmtDb2xvcnMgPSBbMHg2ZTQ3MjYsIDB4NWMzYTFkLCAweDdhNTAyY107XG4gICAgY29uc3QgbGVhZlBhbGV0dGVzID0gW1xuICAgICAgWzB4M2M5ZDNmLCAweDUyYjg0OCwgMHg3NGNmNTUsIDB4MmU3ZDM0XSxcbiAgICAgIFsweDRiYTgzYywgMHg2N2M0NGIsIDB4OGFkOTViLCAweDM1ODIzMF0sXG4gICAgICBbMHg0MzljNGIsIDB4NWNiNTVjLCAweDkxZDE1ZSwgMHgyZjc1MzldLFxuICAgIF07XG4gICAgY29uc3QgcGFsID0gbGVhZlBhbGV0dGVzW3Byb3AuaWQgJSBsZWFmUGFsZXR0ZXMubGVuZ3RoXTtcblxuICAgIC8vIFRydW5rOiA0IHN0YWNrZWQgYmFyayBibG9ja3NcbiAgICBmb3IgKGxldCB0eSA9IDA7IHR5IDwgNDsgdHkrKykge1xuICAgICAgdGhpcy5wdXNoVm94ZWwoXG4gICAgICAgIHByb3AsXG4gICAgICAgIHgsXG4gICAgICAgICgwLjU1ICsgdHkgKiAxLjA1KSAqIHNjYWxlLFxuICAgICAgICB6LFxuICAgICAgICAxLjA1ICogc2NhbGUsXG4gICAgICAgIDEuMDggKiBzY2FsZSxcbiAgICAgICAgMS4wNSAqIHNjYWxlLFxuICAgICAgICBiYXJrQ29sb3JzW3R5ICUgYmFya0NvbG9ycy5sZW5ndGhdLFxuICAgICAgICB0cnVlLFxuICAgICAgKTtcbiAgICB9XG5cbiAgICAvLyBMdXNoIHZveGVsIGNhbm9weTogMyB0aWVyc1xuICAgIGNvbnN0IGNhbm9weU9mZnNldHM6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdPiA9IFtcbiAgICAgIC8vIExvd2VyIHdpZGUgY3Jvd25cbiAgICAgIFstMS4zLCA0LjQsIDAsIDEuNDVdLFxuICAgICAgWzEuMywgNC40LCAwLCAxLjQ1XSxcbiAgICAgIFswLCA0LjQsIC0xLjMsIDEuNDVdLFxuICAgICAgWzAsIDQuNCwgMS4zLCAxLjQ1XSxcbiAgICAgIFstMS4wLCA0LjUsIC0xLjAsIDEuMzVdLFxuICAgICAgWzEuMCwgNC41LCAtMS4wLCAxLjM1XSxcbiAgICAgIFstMS4wLCA0LjUsIDEuMCwgMS4zNV0sXG4gICAgICBbMS4wLCA0LjUsIDEuMCwgMS4zNV0sXG4gICAgICAvLyBNaWQgY3Jvd25cbiAgICAgIFstMC44NSwgNS42NSwgMCwgMS40NV0sXG4gICAgICBbMC44NSwgNS42NSwgMCwgMS40NV0sXG4gICAgICBbMCwgNS42NSwgLTAuODUsIDEuNDVdLFxuICAgICAgWzAsIDUuNjUsIDAuODUsIDEuNDVdLFxuICAgICAgWzAsIDUuNywgMCwgMS41NV0sXG4gICAgICAvLyBUb3AgdHVmdFxuICAgICAgWzAsIDYuOCwgMCwgMS4zNV0sXG4gICAgXTtcbiAgICBjYW5vcHlPZmZzZXRzLmZvckVhY2goKFtveCwgb3ksIG96LCBzel0sIGlkeCkgPT4ge1xuICAgICAgdGhpcy5wdXNoVm94ZWwoXG4gICAgICAgIHByb3AsXG4gICAgICAgIHggKyBveCAqIHNjYWxlLFxuICAgICAgICBveSAqIHNjYWxlLFxuICAgICAgICB6ICsgb3ogKiBzY2FsZSxcbiAgICAgICAgc3ogKiBzY2FsZSxcbiAgICAgICAgc3ogKiAwLjkgKiBzY2FsZSxcbiAgICAgICAgc3ogKiBzY2FsZSxcbiAgICAgICAgcGFsW2lkeCAlIHBhbC5sZW5ndGhdLFxuICAgICAgICBmYWxzZSxcbiAgICAgICk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnByb3BzLnB1c2gocHJvcCk7XG4gICAgdGhpcy5pbml0aWFsVHJlZUNvdW50Kys7XG4gICAgdGhpcy5yZW1haW5pbmdUcmVlQ291bnQrKztcbiAgfVxuXG4gIHByaXZhdGUgY3JlYXRlUm9jayh4OiBudW1iZXIsIHo6IG51bWJlciwgc2NhbGU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHByb3A6IERlc3RydWN0aWJsZVByb3AgPSB7XG4gICAgICBpZDogdGhpcy5wcm9wcy5sZW5ndGgsXG4gICAgICBraW5kOiAncm9jaycsXG4gICAgICB4LFxuICAgICAgeixcbiAgICAgIHJhZGl1czogMi4wICogc2NhbGUsXG4gICAgICBoZWlnaHQ6IDIuNiAqIHNjYWxlLFxuICAgICAgYWxpdmU6IHRydWUsXG4gICAgICBpc1RpdGxlUHJvcDogZmFsc2UsXG4gICAgICBmYWRlZDogZmFsc2UsXG4gICAgICB2b3hlbHM6IFtdLFxuICAgICAgaW50YWN0Q291bnQ6IDAsXG4gICAgICBpbml0aWFsQ291bnQ6IDAsXG4gICAgfTtcbiAgICBjb25zdCBibG9ja3M6IEFycmF5PFtudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXJdPiA9IFtcbiAgICAgIFswLCAwLjcsIDAsIDIuMiwgMS40LCAyLjAsIDB4OGI5MzljXSxcbiAgICAgIFstMS4wLCAwLjU1LCAwLjYsIDEuMywgMS4xLCAxLjMsIDB4NzY3Zjg4XSxcbiAgICAgIFsxLjA1LCAwLjUsIC0wLjUsIDEuMiwgMS4wLCAxLjMsIDB4OWFhMmFiXSxcbiAgICAgIFswLjIsIDEuNjUsIC0wLjEsIDEuNCwgMC45NSwgMS4zLCAweDg2OGY5OF0sXG4gICAgICBbLTAuMiwgMi4xNSwgMC4xLCAxLjAsIDAuMzUsIDAuOSwgMHg1ZWE4NDRdLCAvLyBtb3NzeSBjYXBcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW294LCBveSwgb3osIHN4LCBzeSwgc3osIGNvbF0gb2YgYmxvY2tzKSB7XG4gICAgICB0aGlzLnB1c2hWb3hlbChcbiAgICAgICAgcHJvcCxcbiAgICAgICAgeCArIG94ICogc2NhbGUsXG4gICAgICAgIG95ICogc2NhbGUsXG4gICAgICAgIHogKyBveiAqIHNjYWxlLFxuICAgICAgICBzeCAqIHNjYWxlLFxuICAgICAgICBzeSAqIHNjYWxlLFxuICAgICAgICBzeiAqIHNjYWxlLFxuICAgICAgICBjb2wsXG4gICAgICAgIGZhbHNlLFxuICAgICAgKTtcbiAgICB9XG4gICAgdGhpcy5wcm9wcy5wdXNoKHByb3ApO1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVDYWJpbih4OiBudW1iZXIsIHo6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHByb3A6IERlc3RydWN0aWJsZVByb3AgPSB7XG4gICAgICBpZDogdGhpcy5wcm9wcy5sZW5ndGgsXG4gICAgICBraW5kOiAnY2FiaW4nLFxuICAgICAgeCxcbiAgICAgIHosXG4gICAgICByYWRpdXM6IDMuMSxcbiAgICAgIGhlaWdodDogNS4yLFxuICAgICAgYWxpdmU6IHRydWUsXG4gICAgICBpc1RpdGxlUHJvcDogZmFsc2UsXG4gICAgICBmYWRlZDogZmFsc2UsXG4gICAgICB2b3hlbHM6IFtdLFxuICAgICAgaW50YWN0Q291bnQ6IDAsXG4gICAgICBpbml0aWFsQ291bnQ6IDAsXG4gICAgfTtcbiAgICBjb25zdCB3YWxsQ29sID0gMHhjNThkNTM7XG4gICAgY29uc3QgZGFya1dvb2QgPSAweDdiNGMyNDtcbiAgICBjb25zdCByb29mQ29sID0gMHhjOTRiM2I7XG4gICAgY29uc3Qgd2luZG93Q29sID0gMHhmZmYwYTY7XG5cbiAgICAvLyA0IHdhbGxzIG9mIHZveGVsIGJsb2NrcyAoMiB0aWVycyBoaWdoKVxuICAgIGZvciAobGV0IHkgPSAwOyB5IDwgMjsgeSsrKSB7XG4gICAgICBjb25zdCB3eSA9IDAuNzUgKyB5ICogMS40O1xuICAgICAgZm9yIChsZXQgZ3ggPSAtMTsgZ3ggPD0gMTsgZ3grKykge1xuICAgICAgICB0aGlzLnB1c2hWb3hlbChwcm9wLCB4ICsgZ3ggKiAxLjQsIHd5LCB6IC0gMS41LCAxLjM4LCAxLjM4LCAwLjg1LCB5ID09PSAxICYmIGd4ID09PSAwID8gd2luZG93Q29sIDogd2FsbENvbCwgZmFsc2UpO1xuICAgICAgICB0aGlzLnB1c2hWb3hlbChwcm9wLCB4ICsgZ3ggKiAxLjQsIHd5LCB6ICsgMS41LCAxLjM4LCAxLjM4LCAwLjg1LCB5ID09PSAwICYmIGd4ID09PSAwID8gZGFya1dvb2QgOiB3YWxsQ29sLCBmYWxzZSk7XG4gICAgICB9XG4gICAgICB0aGlzLnB1c2hWb3hlbChwcm9wLCB4IC0gMS45LCB3eSwgeiwgMC44NSwgMS4zOCwgMi4yLCB3YWxsQ29sLCBmYWxzZSk7XG4gICAgICB0aGlzLnB1c2hWb3hlbChwcm9wLCB4ICsgMS45LCB3eSwgeiwgMC44NSwgMS4zOCwgMi4yLCB3YWxsQ29sLCBmYWxzZSk7XG4gICAgfVxuXG4gICAgLy8gUGl0Y2hlZCByZWQtdGVycmFjb3R0YSB2b3hlbCByb29mXG4gICAgZm9yIChsZXQgZ3ggPSAtMTsgZ3ggPD0gMTsgZ3grKykge1xuICAgICAgdGhpcy5wdXNoVm94ZWwocHJvcCwgeCArIGd4ICogMS41NSwgMy4zLCB6IC0gMS4xNSwgMS41OCwgMC43NSwgMS43NSwgcm9vZkNvbCwgZmFsc2UpO1xuICAgICAgdGhpcy5wdXNoVm94ZWwocHJvcCwgeCArIGd4ICogMS41NSwgMy4zLCB6ICsgMS4xNSwgMS41OCwgMC43NSwgMS43NSwgcm9vZkNvbCwgZmFsc2UpO1xuICAgICAgdGhpcy5wdXNoVm94ZWwocHJvcCwgeCArIGd4ICogMS41LCA0LjA1LCB6LCAxLjU1LCAwLjg1LCAxLjcsIDB4YjIzYzJlLCBmYWxzZSk7XG4gICAgfVxuICAgIC8vIFN0b25lIGNoaW1uZXlcbiAgICB0aGlzLnB1c2hWb3hlbChwcm9wLCB4ICsgMS4zLCA0LjcsIHogLSAwLjYsIDAuOCwgMS4yLCAwLjgsIDB4N2M4MjhhLCBmYWxzZSk7XG5cbiAgICB0aGlzLnByb3BzLnB1c2gocHJvcCk7XG4gIH1cblxuICBwdWJsaWMgZ2V0Rm9yZXN0UmF0ZSgpOiBudW1iZXIge1xuICAgIGlmICh0aGlzLmluaXRpYWxUcmVlQ291bnQgPD0gMCkgcmV0dXJuIDA7XG4gICAgcmV0dXJuIE1hdGgucm91bmQoKHRoaXMucmVtYWluaW5nVHJlZUNvdW50IC8gdGhpcy5pbml0aWFsVHJlZUNvdW50KSAqIDEwMCk7XG4gIH1cblxuICAvKipcbiAgICogRGFtYWdlcyBwcm9wcyBuZWFyIGltcGFjdFBvaW50OiBwZWVscyBvZmYgdm94ZWxzIG5lYXJlc3QgdG8gaW1wYWN0UG9pbnQgZmlyc3QsXG4gICAqIGxhdW5jaGVzIGJvdW5jaW5nIHZveGVscywgYW5kIGNvbGxhcHNlcyB0cmVlcyB3aXRoIHJvbGxpbmcgbG9ncyFcbiAgICogUmV0dXJucyB7IGhpdFByb3AsIGRlc3Ryb3llZFRyZWUgfS5cbiAgICovXG4gIHB1YmxpYyBkYW1hZ2VQcm9wc0F0KFxuICAgIGltcGFjdFBvaW50OiBUSFJFRS5WZWN0b3IzLFxuICAgIHJhZGl1czogbnVtYmVyLFxuICAgIGRlc3RydWN0aW9uOiBWb3hlbERlc3RydWN0aW9uU3lzdGVtLFxuICApOiB7IGhpdEFueTogYm9vbGVhbjsgZGVzdHJveWVkVHJlZTogYm9vbGVhbiB9IHtcbiAgICBsZXQgaGl0QW55ID0gZmFsc2U7XG4gICAgbGV0IGRlc3Ryb3llZFRyZWUgPSBmYWxzZTtcbiAgICBsZXQgbWVzaERpcnR5ID0gZmFsc2U7XG5cbiAgICBmb3IgKGNvbnN0IHByb3Agb2YgdGhpcy5wcm9wcykge1xuICAgICAgaWYgKCFwcm9wLmFsaXZlKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGRpc3RYWiA9IE1hdGguaHlwb3QocHJvcC54IC0gaW1wYWN0UG9pbnQueCwgcHJvcC56IC0gaW1wYWN0UG9pbnQueik7XG4gICAgICBpZiAoZGlzdFhaID4gcHJvcC5yYWRpdXMgKyByYWRpdXMgKyAxLjEpIGNvbnRpbnVlO1xuXG4gICAgICBsZXQgcGVlbGVkSGVyZSA9IDA7XG4gICAgICBsZXQgdHJ1bmtCcm9rZW4gPSBmYWxzZTtcblxuICAgICAgZm9yIChjb25zdCB2IG9mIHByb3Audm94ZWxzKSB7XG4gICAgICAgIGlmICghdi5pbnRhY3QpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBkID0gTWF0aC5oeXBvdCh2Lnd4IC0gaW1wYWN0UG9pbnQueCwgdi53eSAtIGltcGFjdFBvaW50LnksIHYud3ogLSBpbXBhY3RQb2ludC56KTtcbiAgICAgICAgaWYgKGQgPD0gcmFkaXVzICsgTWF0aC5tYXgodi5zeCwgdi5zeSkgKiAwLjc1KSB7XG4gICAgICAgICAgdi5pbnRhY3QgPSBmYWxzZTtcbiAgICAgICAgICBwcm9wLmludGFjdENvdW50LS07XG4gICAgICAgICAgcGVlbGVkSGVyZSsrO1xuICAgICAgICAgIGlmICh2LmlzVHJ1bmspIHRydW5rQnJva2VuID0gdHJ1ZTtcbiAgICAgICAgICB0aGlzLm9wYXF1ZU1lc2guc2V0TWF0cml4QXQodi5pbnN0YW5jZUluZGV4LCB0aGlzLnplcm9NYXRyaXgpO1xuICAgICAgICAgIHRoaXMuZmFkZWRNZXNoLnNldE1hdHJpeEF0KHYuaW5zdGFuY2VJbmRleCwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgICBtZXNoRGlydHkgPSB0cnVlO1xuXG4gICAgICAgICAgZGVzdHJ1Y3Rpb24uc3Bhd25Wb3hlbChcbiAgICAgICAgICAgIHYud3gsXG4gICAgICAgICAgICB2Lnd5LFxuICAgICAgICAgICAgdi53eixcbiAgICAgICAgICAgIHYuY29sb3JIZXgsXG4gICAgICAgICAgICBNYXRoLm1pbigwLjg1LCAodi5zeCArIHYuc3kpICogMC4zNCksXG4gICAgICAgICAgICBpbXBhY3RQb2ludCxcbiAgICAgICAgICAgIDEuMSxcbiAgICAgICAgICApO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChwZWVsZWRIZXJlID4gMCkge1xuICAgICAgICBoaXRBbnkgPSB0cnVlO1xuICAgICAgICBjb25zdCByYXRpbyA9IHByb3AuaW50YWN0Q291bnQgLyBNYXRoLm1heCgxLCBwcm9wLmluaXRpYWxDb3VudCk7XG4gICAgICAgIGNvbnN0IHNob3VsZENvbGxhcHNlID1cbiAgICAgICAgICAocHJvcC5raW5kID09PSAndHJlZScgJiYgKHRydW5rQnJva2VuIHx8IHJhdGlvIDwgMC42NSkpIHx8XG4gICAgICAgICAgKHByb3Aua2luZCAhPT0gJ3RyZWUnICYmIHJhdGlvIDwgMC40NSk7XG5cbiAgICAgICAgaWYgKHNob3VsZENvbGxhcHNlKSB7XG4gICAgICAgICAgcHJvcC5hbGl2ZSA9IGZhbHNlO1xuICAgICAgICAgIGZvciAoY29uc3QgdiBvZiBwcm9wLnZveGVscykge1xuICAgICAgICAgICAgaWYgKCF2LmludGFjdCkgY29udGludWU7XG4gICAgICAgICAgICB2LmludGFjdCA9IGZhbHNlO1xuICAgICAgICAgICAgdGhpcy5vcGFxdWVNZXNoLnNldE1hdHJpeEF0KHYuaW5zdGFuY2VJbmRleCwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgICAgIHRoaXMuZmFkZWRNZXNoLnNldE1hdHJpeEF0KHYuaW5zdGFuY2VJbmRleCwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgICAgIG1lc2hEaXJ0eSA9IHRydWU7XG4gICAgICAgICAgICBkZXN0cnVjdGlvbi5zcGF3blZveGVsKFxuICAgICAgICAgICAgICB2Lnd4LFxuICAgICAgICAgICAgICB2Lnd5LFxuICAgICAgICAgICAgICB2Lnd6LFxuICAgICAgICAgICAgICB2LmNvbG9ySGV4LFxuICAgICAgICAgICAgICBNYXRoLm1pbigwLjgyLCAodi5zeCArIHYuc3kpICogMC4zMiksXG4gICAgICAgICAgICAgIGltcGFjdFBvaW50LFxuICAgICAgICAgICAgICAxLjE1LFxuICAgICAgICAgICAgKTtcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBpZiAocHJvcC5raW5kID09PSAndHJlZScpIHtcbiAgICAgICAgICAgIHRoaXMucmVtYWluaW5nVHJlZUNvdW50ID0gTWF0aC5tYXgoMCwgdGhpcy5yZW1haW5pbmdUcmVlQ291bnQgLSAxKTtcbiAgICAgICAgICAgIGRlc3Ryb3llZFRyZWUgPSB0cnVlO1xuICAgICAgICAgICAgLy8gU3Bhd24gMiByb2xsaW5nIGxvZ3MgdHVtYmxpbmcgYXdheSBmcm9tIHRoZSBpbXBhY3QhXG4gICAgICAgICAgICBjb25zdCBwdXNoWCA9IHByb3AueCAtIGltcGFjdFBvaW50LnggKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjU7XG4gICAgICAgICAgICBjb25zdCBwdXNoWiA9IHByb3AueiAtIGltcGFjdFBvaW50LnogKyAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxLjU7XG4gICAgICAgICAgICBkZXN0cnVjdGlvbi5zcGF3blJvbGxpbmdMb2cocHJvcC54LCAxLjYsIHByb3AueiwgcHVzaFgsIHB1c2haLCAxLjApO1xuICAgICAgICAgICAgZGVzdHJ1Y3Rpb24uc3Bhd25Sb2xsaW5nTG9nKHByb3AueCArIDAuNCwgMy4wLCBwcm9wLnogLSAwLjMsIC1wdXNoWiAqIDAuNiArIHB1c2hYLCBwdXNoWCAqIDAuNiArIHB1c2haLCAwLjg1KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBpZiAobWVzaERpcnR5KSB7XG4gICAgICB0aGlzLm9wYXF1ZU1lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgICAgdGhpcy5mYWRlZE1lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIH1cblxuICAgIHJldHVybiB7IGhpdEFueSwgZGVzdHJveWVkVHJlZSB9O1xuICB9XG5cbiAgLyoqXG4gICAqIFVzZWQgYnkgVGl0bGUgU2NyZWVuIGNvbWVkeSB0byBibG93IHVwIHRyZWVzIGJlaGluZCB0aGUgdGFuayBhbmQgcmVzdG9yZSB0aGVtIGNsZWFubHkuXG4gICAqL1xuICBwdWJsaWMgZXhwbG9kZVRpdGxlVHJlZXMoZGVzdHJ1Y3Rpb246IFZveGVsRGVzdHJ1Y3Rpb25TeXN0ZW0sIGJhdGNoSW5kZXg6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IHRpdGxlVHJlZXMgPSB0aGlzLnByb3BzLmZpbHRlcigocCkgPT4gcC5pc1RpdGxlUHJvcCAmJiBwLmFsaXZlKTtcbiAgICBpZiAodGl0bGVUcmVlcy5sZW5ndGggPT09IDApIHJldHVybjtcbiAgICBjb25zdCBjb3VudCA9IGJhdGNoSW5kZXggPT09IDAgPyAzIDogdGl0bGVUcmVlcy5sZW5ndGg7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBNYXRoLm1pbihjb3VudCwgdGl0bGVUcmVlcy5sZW5ndGgpOyBpKyspIHtcbiAgICAgIGNvbnN0IHQgPSB0aXRsZVRyZWVzW2ldO1xuICAgICAgdGhpcy5kYW1hZ2VQcm9wc0F0KG5ldyBUSFJFRS5WZWN0b3IzKHQueCwgMi4wLCB0LnopLCA0LjIsIGRlc3RydWN0aW9uKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgcmVzdG9yZVRpdGxlVHJlZXMoKTogdm9pZCB7XG4gICAgbGV0IGRpcnR5ID0gZmFsc2U7XG4gICAgZm9yIChjb25zdCBwcm9wIG9mIHRoaXMucHJvcHMpIHtcbiAgICAgIGlmICghcHJvcC5pc1RpdGxlUHJvcCB8fCBwcm9wLmFsaXZlKSBjb250aW51ZTtcbiAgICAgIHByb3AuYWxpdmUgPSB0cnVlO1xuICAgICAgcHJvcC5pbnRhY3RDb3VudCA9IHByb3AuaW5pdGlhbENvdW50O1xuICAgICAgdGhpcy5yZW1haW5pbmdUcmVlQ291bnQgPSBNYXRoLm1pbih0aGlzLmluaXRpYWxUcmVlQ291bnQsIHRoaXMucmVtYWluaW5nVHJlZUNvdW50ICsgMSk7XG4gICAgICBmb3IgKGNvbnN0IHYgb2YgcHJvcC52b3hlbHMpIHtcbiAgICAgICAgdi5pbnRhY3QgPSB0cnVlO1xuICAgICAgICB0aGlzLmR1bW15LnBvc2l0aW9uLnNldCh2Lnd4LCB2Lnd5LCB2Lnd6KTtcbiAgICAgICAgdGhpcy5kdW1teS5yb3RhdGlvbi5zZXQoMCwgMCwgMCk7XG4gICAgICAgIHRoaXMuZHVtbXkuc2NhbGUuc2V0KHYuc3gsIHYuc3ksIHYuc3opO1xuICAgICAgICB0aGlzLmR1bW15LnVwZGF0ZU1hdHJpeCgpO1xuICAgICAgICB0aGlzLm9wYXF1ZU1lc2guc2V0TWF0cml4QXQodi5pbnN0YW5jZUluZGV4LCB0aGlzLmR1bW15Lm1hdHJpeCk7XG4gICAgICAgIHRoaXMuZmFkZWRNZXNoLnNldE1hdHJpeEF0KHYuaW5zdGFuY2VJbmRleCwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgZGlydHkgPSB0cnVlO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoZGlydHkpIHtcbiAgICAgIHRoaXMub3BhcXVlTWVzaC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgICB0aGlzLmZhZGVkTWVzaC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gICAgfVxuICB9XG5cbiAgLyoqXG4gICAqIEF1dG9tYXRpY2FsbHkgZmFkZXMgcHJvcHMgYmV0d2VlbiBjYW1lcmFQb3MgYW5kIHRhcmdldFBvcyBzbyB0aGUgdGFuayBpcyBuZXZlciBvY2NsdWRlZC5cbiAgICovXG4gIHB1YmxpYyB1cGRhdGVDYW1lcmFPY2NsdXNpb24oY2FtZXJhUG9zOiBUSFJFRS5WZWN0b3IzLCB0YXJnZXRQb3M6IFRIUkVFLlZlY3RvcjMpOiB2b2lkIHtcbiAgICBjb25zdCBzZWdYID0gdGFyZ2V0UG9zLnggLSBjYW1lcmFQb3MueDtcbiAgICBjb25zdCBzZWdaID0gdGFyZ2V0UG9zLnogLSBjYW1lcmFQb3MuejtcbiAgICBjb25zdCBzZWdMZW5TcSA9IHNlZ1ggKiBzZWdYICsgc2VnWiAqIHNlZ1o7XG4gICAgaWYgKHNlZ0xlblNxIDwgMC4wMSkgcmV0dXJuO1xuXG4gICAgbGV0IGRpcnR5ID0gZmFsc2U7XG4gICAgZm9yIChjb25zdCBwcm9wIG9mIHRoaXMucHJvcHMpIHtcbiAgICAgIGlmICghcHJvcC5hbGl2ZSkgY29udGludWU7XG4gICAgICBjb25zdCBweCA9IHByb3AueCAtIGNhbWVyYVBvcy54O1xuICAgICAgY29uc3QgcHogPSBwcm9wLnogLSBjYW1lcmFQb3MuejtcbiAgICAgIGNvbnN0IHQgPSAocHggKiBzZWdYICsgcHogKiBzZWdaKSAvIHNlZ0xlblNxO1xuICAgICAgbGV0IHNob3VsZEZhZGUgPSBmYWxzZTtcbiAgICAgIGlmICh0ID4gMC4wNSAmJiB0IDwgMC45Nikge1xuICAgICAgICBjb25zdCBjbG9zZXN0WCA9IGNhbWVyYVBvcy54ICsgc2VnWCAqIHQ7XG4gICAgICAgIGNvbnN0IGNsb3Nlc3RaID0gY2FtZXJhUG9zLnogKyBzZWdaICogdDtcbiAgICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QocHJvcC54IC0gY2xvc2VzdFgsIHByb3AueiAtIGNsb3Nlc3RaKTtcbiAgICAgICAgaWYgKGRpc3QgPCBwcm9wLnJhZGl1cyArIDIuNikge1xuICAgICAgICAgIHNob3VsZEZhZGUgPSB0cnVlO1xuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGlmIChzaG91bGRGYWRlICE9PSBwcm9wLmZhZGVkKSB7XG4gICAgICAgIHByb3AuZmFkZWQgPSBzaG91bGRGYWRlO1xuICAgICAgICBkaXJ0eSA9IHRydWU7XG4gICAgICAgIGZvciAoY29uc3QgdiBvZiBwcm9wLnZveGVscykge1xuICAgICAgICAgIGlmICghdi5pbnRhY3QpIGNvbnRpbnVlO1xuICAgICAgICAgIHRoaXMuZHVtbXkucG9zaXRpb24uc2V0KHYud3gsIHYud3ksIHYud3opO1xuICAgICAgICAgIHRoaXMuZHVtbXkucm90YXRpb24uc2V0KDAsIDAsIDApO1xuICAgICAgICAgIHRoaXMuZHVtbXkuc2NhbGUuc2V0KHYuc3gsIHYuc3ksIHYuc3opO1xuICAgICAgICAgIHRoaXMuZHVtbXkudXBkYXRlTWF0cml4KCk7XG4gICAgICAgICAgaWYgKHNob3VsZEZhZGUpIHtcbiAgICAgICAgICAgIHRoaXMub3BhcXVlTWVzaC5zZXRNYXRyaXhBdCh2Lmluc3RhbmNlSW5kZXgsIHRoaXMuemVyb01hdHJpeCk7XG4gICAgICAgICAgICB0aGlzLmZhZGVkTWVzaC5zZXRNYXRyaXhBdCh2Lmluc3RhbmNlSW5kZXgsIHRoaXMuZHVtbXkubWF0cml4KTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgdGhpcy5vcGFxdWVNZXNoLnNldE1hdHJpeEF0KHYuaW5zdGFuY2VJbmRleCwgdGhpcy5kdW1teS5tYXRyaXgpO1xuICAgICAgICAgICAgdGhpcy5mYWRlZE1lc2guc2V0TWF0cml4QXQodi5pbnN0YW5jZUluZGV4LCB0aGlzLnplcm9NYXRyaXgpO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIGlmIChkaXJ0eSkge1xuICAgICAgdGhpcy5vcGFxdWVNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICAgIHRoaXMuZmFkZWRNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgZmluZE5lYXJlc3RUcmVlKHg6IG51bWJlciwgejogbnVtYmVyKTogRGVzdHJ1Y3RpYmxlUHJvcCB8IG51bGwge1xuICAgIGxldCBiZXN0OiBEZXN0cnVjdGlibGVQcm9wIHwgbnVsbCA9IG51bGw7XG4gICAgbGV0IGJlc3REID0gSW5maW5pdHk7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucHJvcHMpIHtcbiAgICAgIGlmICghcC5hbGl2ZSB8fCBwLmtpbmQgIT09ICd0cmVlJykgY29udGludWU7XG4gICAgICBjb25zdCBkID0gTWF0aC5oeXBvdChwLnggLSB4LCBwLnogLSB6KTtcbiAgICAgIGlmIChkIDwgYmVzdEQpIHtcbiAgICAgICAgYmVzdEQgPSBkO1xuICAgICAgICBiZXN0ID0gcDtcbiAgICAgIH1cbiAgICB9XG4gICAgcmV0dXJuIGJlc3Q7XG4gIH1cblxuICBwdWJsaWMgdXBkYXRlKGR0OiBudW1iZXIsIGZvY3VzUG9zOiBUSFJFRS5WZWN0b3IzKTogdm9pZCB7XG4gICAgLy8gS2VlcCBzaGFkb3cgZnJ1c3R1bSBjZW50ZXJlZCBhcm91bmQgcGxheWVyIHRhbmtcbiAgICB0aGlzLnN1bkxpZ2h0LnBvc2l0aW9uLnNldChmb2N1c1Bvcy54ICsgMzQsIDU2LCBmb2N1c1Bvcy56ICsgMjYpO1xuICAgIHRoaXMuc3VuTGlnaHQudGFyZ2V0LnBvc2l0aW9uLnNldChmb2N1c1Bvcy54LCAwLCBmb2N1c1Bvcy56KTtcbiAgICB0aGlzLnN1bkxpZ2h0LnRhcmdldC51cGRhdGVNYXRyaXhXb3JsZCgpO1xuXG4gICAgLy8gR2VudGxlIGNsb3VkIGRyaWZ0XG4gICAgdGhpcy5jbG91ZHNHcm91cC5yb3RhdGlvbi55ICs9IGR0ICogMC4wMDg7XG4gIH1cbn1cbiIsICJleHBvcnQgaW50ZXJmYWNlIElucHV0U3RhdGUge1xuICBtb3ZlWDogbnVtYmVyOyAgICAgIC8vIC0xLi4xICh0dXJuIGh1bGwgb3Igc3RyYWZlLXN0ZWVyKVxuICBtb3ZlWTogbnVtYmVyOyAgICAgIC8vIC0xLi4xICgrMSBmb3J3YXJkLCAtMSByZXZlcnNlKVxuICBpc1RvdWNoTW92ZTogYm9vbGVhbjtcbiAgdHVycmV0VHVybjogbnVtYmVyOyAvLyAtMS4uMSAocmlnaHQgc3RpY2sgWCBvciBBcnJvd0xlZnQvQXJyb3dSaWdodClcbiAgYmFycmVsUGl0Y2hJbnB1dDogbnVtYmVyOyAvLyAtMS4uMSAoKzEgZWxldmF0ZSB1cCwgLTEgbG93ZXIgZG93bjogcmlnaHQgc3RpY2sgWSBvciBBcnJvd1VwL0Fycm93RG93bilcbiAgZmlyZUhlbGQ6IGJvb2xlYW47XG4gIGJvbWJQcmVzc2VkOiBib29sZWFuO1xuICBsb2NrT25Ub2dnbGVQcmVzc2VkOiBib29sZWFuO1xufVxuXG5leHBvcnQgY2xhc3MgSW5wdXRNYW5hZ2VyIHtcbiAgcHVibGljIHJlYWRvbmx5IHN0YXRlOiBJbnB1dFN0YXRlID0ge1xuICAgIG1vdmVYOiAwLFxuICAgIG1vdmVZOiAwLFxuICAgIGlzVG91Y2hNb3ZlOiBmYWxzZSxcbiAgICB0dXJyZXRUdXJuOiAwLFxuICAgIGJhcnJlbFBpdGNoSW5wdXQ6IDAsXG4gICAgZmlyZUhlbGQ6IGZhbHNlLFxuICAgIGJvbWJQcmVzc2VkOiBmYWxzZSxcbiAgICBsb2NrT25Ub2dnbGVQcmVzc2VkOiBmYWxzZSxcbiAgfTtcblxuICBwcml2YXRlIGtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgcHJpdmF0ZSB0b3VjaEFjdGl2ZSA9IGZhbHNlO1xuXG4gIC8vIE11bHRpLXRvdWNoIHBvaW50ZXIgdHJhY2tpbmdcbiAgcHJpdmF0ZSBsZWZ0U3RpY2tJZDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmlnaHRTdGlja0lkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBmaXJlUG9pbnRlcklkOiBudW1iZXIgfCBudWxsID0gbnVsbDtcblxuICBwcml2YXRlIGxlZnRWZWMgPSB7IHg6IDAsIHk6IDAgfTtcbiAgcHJpdmF0ZSByaWdodFZlYyA9IHsgeDogMCwgeTogMCB9O1xuICBwcml2YXRlIHRvdWNoRmlyZUhlbGQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBib21iUXVldWVkID0gZmFsc2U7XG4gIHByaXZhdGUgbG9ja09uUXVldWVkID0gZmFsc2U7XG4gIHByaXZhdGUgcHJldkdhbWVwYWRCb21iID0gZmFsc2U7XG5cbiAgcHJpdmF0ZSB0b3VjaENvbnRhaW5lcjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsZWZ0Wm9uZTogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSByaWdodFpvbmU6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGVmdEtub2I6IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcmlnaHRLbm9iOiBIVE1MRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGZpcmVCdG46IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYm9tYkJ0bjogSFRNTEVsZW1lbnQgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBsb2NrT25CdG46IEhUTUxFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBvbkZpcnN0R2VzdHVyZTogKCkgPT4gdm9pZDtcblxuICBjb25zdHJ1Y3RvcihvbkZpcnN0R2VzdHVyZTogKCkgPT4gdm9pZCkge1xuICAgIHRoaXMub25GaXJzdEdlc3R1cmUgPSBvbkZpcnN0R2VzdHVyZTtcbiAgICB0aGlzLmJpbmRLZXlib2FyZCgpO1xuICAgIHRoaXMuYmluZFRvdWNoRG9tKCk7XG4gICAgdGhpcy5kZXRlY3RDb2Fyc2VQb2ludGVyKCk7XG4gIH1cblxuICBwdWJsaWMgaXNUb3VjaERldmljZSgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy50b3VjaEFjdGl2ZTtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhclF1ZXVlZEFjdGlvbnMoKTogdm9pZCB7XG4gICAgdGhpcy5ib21iUXVldWVkID0gZmFsc2U7XG4gICAgdGhpcy5sb2NrT25RdWV1ZWQgPSBmYWxzZTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRUb3VjaFZpc2libGUodmlzaWJsZTogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICghdGhpcy50b3VjaENvbnRhaW5lcikgcmV0dXJuO1xuICAgIGlmICh2aXNpYmxlICYmIHRoaXMudG91Y2hBY3RpdmUpIHtcbiAgICAgIHRoaXMudG91Y2hDb250YWluZXIuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMudG91Y2hDb250YWluZXIuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgICB0aGlzLnJlc2V0VG91Y2goKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2V0Qm9tYkNvb2xkb3duVmlzdWFsKG9uQ29vbGRvd246IGJvb2xlYW4pOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuYm9tYkJ0bikgcmV0dXJuO1xuICAgIHRoaXMuYm9tYkJ0bi5jbGFzc0xpc3QudG9nZ2xlKCdjb29sZG93bicsIG9uQ29vbGRvd24pO1xuICB9XG5cbiAgcHJpdmF0ZSBlbmFibGVUb3VjaE1vZGUoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLnRvdWNoQWN0aXZlKSB7XG4gICAgICB0aGlzLnRvdWNoQWN0aXZlID0gdHJ1ZTtcbiAgICB9XG4gICAgZG9jdW1lbnQuYm9keS5jbGFzc0xpc3QuYWRkKCd0b3VjaC1kZXZpY2UnKTtcbiAgfVxuXG4gIHByaXZhdGUgZGV0ZWN0Q29hcnNlUG9pbnRlcigpOiB2b2lkIHtcbiAgICBjb25zdCBjb2Fyc2UgPVxuICAgICAgd2luZG93Lm1hdGNoTWVkaWE/LignKHBvaW50ZXI6IGNvYXJzZSknKS5tYXRjaGVzIHx8XG4gICAgICAnb250b3VjaHN0YXJ0JyBpbiB3aW5kb3cgfHxcbiAgICAgIG5hdmlnYXRvci5tYXhUb3VjaFBvaW50cyA+IDA7XG4gICAgaWYgKGNvYXJzZSkge1xuICAgICAgdGhpcy5lbmFibGVUb3VjaE1vZGUoKTtcbiAgICAgIGNvbnN0IGhpbnQgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndGl0bGUtY29udHJvbHMtaGludCcpO1xuICAgICAgaWYgKGhpbnQpIHtcbiAgICAgICAgaGludC50ZXh0Q29udGVudCA9ICdcdTVERTZcdTMwQjlcdTMwQzZcdTMwQTNcdTMwQzNcdTMwQUY6IFx1OEQ3MFx1ODg0QyAvIFx1NTNGM1x1MzBCOVx1MzBDNlx1MzBBM1x1MzBDM1x1MzBBRjogXHU3ODMyXHU1ODU0XHUzMEZCXHU0RUYwXHU4OUQyIC8gXHU0RTNCXHU3ODMyXHU5NTc3XHU2MkJDXHUzMDU3XHU5MDIzXHU1QzA0IC8gXHU1RjhDXHU2NUI5XHUzMERDXHUzMEUwIC8gXHUzMEVEXHUzMEMzXHUzMEFGXHUzMEFBXHUzMEYzJztcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJpbmRLZXlib2FyZCgpOiB2b2lkIHtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICB0aGlzLm9uRmlyc3RHZXN0dXJlKCk7XG4gICAgICBjb25zdCBjb2RlID0gZS5jb2RlO1xuICAgICAgaWYgKFxuICAgICAgICBjb2RlID09PSAnU3BhY2UnIHx8XG4gICAgICAgIGNvZGUgPT09ICdBcnJvd0xlZnQnIHx8XG4gICAgICAgIGNvZGUgPT09ICdBcnJvd1JpZ2h0JyB8fFxuICAgICAgICBjb2RlID09PSAnQXJyb3dVcCcgfHxcbiAgICAgICAgY29kZSA9PT0gJ0Fycm93RG93bidcbiAgICAgICkge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICB9XG4gICAgICBpZiAoY29kZSA9PT0gJ0tleUInICYmICF0aGlzLmtleXMuaGFzKCdLZXlCJykpIHtcbiAgICAgICAgdGhpcy5ib21iUXVldWVkID0gdHJ1ZTtcbiAgICAgIH1cbiAgICAgIGlmIChjb2RlID09PSAnS2V5TCcgJiYgIXRoaXMua2V5cy5oYXMoJ0tleUwnKSkge1xuICAgICAgICB0aGlzLmxvY2tPblF1ZXVlZCA9IHRydWU7XG4gICAgICB9XG4gICAgICB0aGlzLmtleXMuYWRkKGNvZGUpO1xuICAgIH0pO1xuXG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleXVwJywgKGUpID0+IHtcbiAgICAgIHRoaXMua2V5cy5kZWxldGUoZS5jb2RlKTtcbiAgICB9KTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdibHVyJywgKCkgPT4ge1xuICAgICAgdGhpcy5rZXlzLmNsZWFyKCk7XG4gICAgICB0aGlzLnJlc2V0VG91Y2goKTtcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZFRvdWNoRG9tKCk6IHZvaWQge1xuICAgIHRoaXMudG91Y2hDb250YWluZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgndG91Y2gtY29udHJvbHMnKTtcbiAgICB0aGlzLmxlZnRab25lID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3N0aWNrLWxlZnQnKTtcbiAgICB0aGlzLnJpZ2h0Wm9uZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzdGljay1yaWdodCcpO1xuICAgIHRoaXMubGVmdEtub2IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna25vYi1sZWZ0Jyk7XG4gICAgdGhpcy5yaWdodEtub2IgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgna25vYi1yaWdodCcpO1xuICAgIHRoaXMuZmlyZUJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdG91Y2gtZmlyZScpO1xuICAgIHRoaXMuYm9tYkJ0biA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdG91Y2gtYm9tYicpO1xuICAgIHRoaXMubG9ja09uQnRuID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1sb2Nrb24nKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKFxuICAgICAgJ3BvaW50ZXJkb3duJyxcbiAgICAgIChlKSA9PiB7XG4gICAgICAgIHRoaXMub25GaXJzdEdlc3R1cmUoKTtcbiAgICAgICAgaWYgKGUucG9pbnRlclR5cGUgPT09ICd0b3VjaCcpIHtcbiAgICAgICAgICB0aGlzLmVuYWJsZVRvdWNoTW9kZSgpO1xuICAgICAgICB9XG4gICAgICB9LFxuICAgICAgeyBwYXNzaXZlOiB0cnVlIH0sXG4gICAgKTtcblxuICAgIGNvbnN0IGhhbmRsZVN0aWNrID0gKFxuICAgICAgem9uZTogSFRNTEVsZW1lbnQgfCBudWxsLFxuICAgICAga25vYjogSFRNTEVsZW1lbnQgfCBudWxsLFxuICAgICAgdmVjOiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0sXG4gICAgICBnZXRJZDogKCkgPT4gbnVtYmVyIHwgbnVsbCxcbiAgICAgIHNldElkOiAoaWQ6IG51bWJlciB8IG51bGwpID0+IHZvaWQsXG4gICAgKSA9PiB7XG4gICAgICBpZiAoIXpvbmUpIHJldHVybjtcbiAgICAgIGNvbnN0IHVwZGF0ZUZyb21FdmVudCA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgICAgY29uc3QgcmVjdCA9IHpvbmUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICAgIGNvbnN0IGN4ID0gcmVjdC5sZWZ0ICsgcmVjdC53aWR0aCAqIDAuNTtcbiAgICAgICAgY29uc3QgY3kgPSByZWN0LnRvcCArIHJlY3QuaGVpZ2h0ICogMC41O1xuICAgICAgICBjb25zdCBtYXhSID0gcmVjdC53aWR0aCAqIDAuMzY7XG4gICAgICAgIGxldCBkeCA9IGUuY2xpZW50WCAtIGN4O1xuICAgICAgICBsZXQgZHkgPSBlLmNsaWVudFkgLSBjeTtcbiAgICAgICAgY29uc3QgZGlzdCA9IE1hdGguaHlwb3QoZHgsIGR5KTtcbiAgICAgICAgaWYgKGRpc3QgPiBtYXhSKSB7XG4gICAgICAgICAgZHggPSAoZHggLyBkaXN0KSAqIG1heFI7XG4gICAgICAgICAgZHkgPSAoZHkgLyBkaXN0KSAqIG1heFI7XG4gICAgICAgIH1cbiAgICAgICAgdmVjLnggPSBkeCAvIG1heFI7XG4gICAgICAgIHZlYy55ID0gLWR5IC8gbWF4UjsgLy8gdXAgPSArMVxuICAgICAgICBpZiAoa25vYikge1xuICAgICAgICAgIGtub2Iuc3R5bGUudHJhbnNmb3JtID0gYHRyYW5zbGF0ZSgke2R4LnRvRml4ZWQoMSl9cHgsICR7ZHkudG9GaXhlZCgxKX1weClgO1xuICAgICAgICB9XG4gICAgICB9O1xuXG4gICAgICB6b25lLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLm9uRmlyc3RHZXN0dXJlKCk7XG4gICAgICAgIHRoaXMudG91Y2hBY3RpdmUgPSB0cnVlO1xuICAgICAgICBpZiAoZ2V0SWQoKSAhPT0gbnVsbCkgcmV0dXJuO1xuICAgICAgICBzZXRJZChlLnBvaW50ZXJJZCk7XG4gICAgICAgIHpvbmUuc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgICB1cGRhdGVGcm9tRXZlbnQoZSk7XG4gICAgICB9KTtcblxuICAgICAgem9uZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICAgIGlmIChlLnBvaW50ZXJJZCAhPT0gZ2V0SWQoKSkgcmV0dXJuO1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHVwZGF0ZUZyb21FdmVudChlKTtcbiAgICAgIH0pO1xuXG4gICAgICBjb25zdCBlbmRTdGljayA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgICAgaWYgKGUucG9pbnRlcklkICE9PSBnZXRJZCgpKSByZXR1cm47XG4gICAgICAgIHNldElkKG51bGwpO1xuICAgICAgICB2ZWMueCA9IDA7XG4gICAgICAgIHZlYy55ID0gMDtcbiAgICAgICAgaWYgKGtub2IpIGtub2Iuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwcHgsIDBweCknO1xuICAgICAgfTtcbiAgICAgIHpvbmUuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcnVwJywgZW5kU3RpY2spO1xuICAgICAgem9uZS5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgZW5kU3RpY2spO1xuICAgIH07XG5cbiAgICBoYW5kbGVTdGljayhcbiAgICAgIHRoaXMubGVmdFpvbmUsXG4gICAgICB0aGlzLmxlZnRLbm9iLFxuICAgICAgdGhpcy5sZWZ0VmVjLFxuICAgICAgKCkgPT4gdGhpcy5sZWZ0U3RpY2tJZCxcbiAgICAgIChpZCkgPT4ge1xuICAgICAgICB0aGlzLmxlZnRTdGlja0lkID0gaWQ7XG4gICAgICB9LFxuICAgICk7XG4gICAgaGFuZGxlU3RpY2soXG4gICAgICB0aGlzLnJpZ2h0Wm9uZSxcbiAgICAgIHRoaXMucmlnaHRLbm9iLFxuICAgICAgdGhpcy5yaWdodFZlYyxcbiAgICAgICgpID0+IHRoaXMucmlnaHRTdGlja0lkLFxuICAgICAgKGlkKSA9PiB7XG4gICAgICAgIHRoaXMucmlnaHRTdGlja0lkID0gaWQ7XG4gICAgICB9LFxuICAgICk7XG5cbiAgICBpZiAodGhpcy5maXJlQnRuKSB7XG4gICAgICB0aGlzLmZpcmVCdG4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCAoZSkgPT4ge1xuICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgIHRoaXMub25GaXJzdEdlc3R1cmUoKTtcbiAgICAgICAgdGhpcy5maXJlUG9pbnRlcklkID0gZS5wb2ludGVySWQ7XG4gICAgICAgIHRoaXMuZmlyZUJ0bj8uc2V0UG9pbnRlckNhcHR1cmUoZS5wb2ludGVySWQpO1xuICAgICAgICB0aGlzLnRvdWNoRmlyZUhlbGQgPSB0cnVlO1xuICAgICAgICB0aGlzLmZpcmVCdG4/LmNsYXNzTGlzdC5hZGQoJ3ByZXNzZWQnKTtcbiAgICAgIH0pO1xuICAgICAgY29uc3QgZW5kRmlyZSA9IChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgICAgaWYgKGUucG9pbnRlcklkICE9PSB0aGlzLmZpcmVQb2ludGVySWQpIHJldHVybjtcbiAgICAgICAgdGhpcy5maXJlUG9pbnRlcklkID0gbnVsbDtcbiAgICAgICAgdGhpcy50b3VjaEZpcmVIZWxkID0gZmFsc2U7XG4gICAgICAgIHRoaXMuZmlyZUJ0bj8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICAgICAgfTtcbiAgICAgIHRoaXMuZmlyZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCBlbmRGaXJlKTtcbiAgICAgIHRoaXMuZmlyZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyY2FuY2VsJywgZW5kRmlyZSk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMuYm9tYkJ0bikge1xuICAgICAgdGhpcy5ib21iQnRuLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLm9uRmlyc3RHZXN0dXJlKCk7XG4gICAgICAgIHRoaXMuYm9tYlF1ZXVlZCA9IHRydWU7XG4gICAgICAgIHRoaXMuYm9tYkJ0bj8uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgICBzZXRUaW1lb3V0KCgpID0+IHRoaXMuYm9tYkJ0bj8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpLCAxMjApO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgaWYgKHRoaXMubG9ja09uQnRuKSB7XG4gICAgICB0aGlzLmxvY2tPbkJ0bi5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlKSA9PiB7XG4gICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgZS5zdG9wUHJvcGFnYXRpb24oKTtcbiAgICAgICAgdGhpcy5vbkZpcnN0R2VzdHVyZSgpO1xuICAgICAgICBpZiAoZS5wb2ludGVyVHlwZSA9PT0gJ3RvdWNoJykge1xuICAgICAgICAgIHRoaXMuZW5hYmxlVG91Y2hNb2RlKCk7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5sb2NrT25RdWV1ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLmxvY2tPbkJ0bj8uY2xhc3NMaXN0LmFkZCgncHJlc3NlZCcpO1xuICAgICAgICBzZXRUaW1lb3V0KCgpID0+IHRoaXMubG9ja09uQnRuPy5jbGFzc0xpc3QucmVtb3ZlKCdwcmVzc2VkJyksIDEyMCk7XG4gICAgICB9KTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHJlc2V0VG91Y2goKTogdm9pZCB7XG4gICAgdGhpcy5sZWZ0U3RpY2tJZCA9IG51bGw7XG4gICAgdGhpcy5yaWdodFN0aWNrSWQgPSBudWxsO1xuICAgIHRoaXMuZmlyZVBvaW50ZXJJZCA9IG51bGw7XG4gICAgdGhpcy5sZWZ0VmVjLnggPSAwO1xuICAgIHRoaXMubGVmdFZlYy55ID0gMDtcbiAgICB0aGlzLnJpZ2h0VmVjLnggPSAwO1xuICAgIHRoaXMucmlnaHRWZWMueSA9IDA7XG4gICAgdGhpcy50b3VjaEZpcmVIZWxkID0gZmFsc2U7XG4gICAgaWYgKHRoaXMubGVmdEtub2IpIHRoaXMubGVmdEtub2Iuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwcHgsIDBweCknO1xuICAgIGlmICh0aGlzLnJpZ2h0S25vYikgdGhpcy5yaWdodEtub2Iuc3R5bGUudHJhbnNmb3JtID0gJ3RyYW5zbGF0ZSgwcHgsIDBweCknO1xuICAgIHRoaXMuZmlyZUJ0bj8uY2xhc3NMaXN0LnJlbW92ZSgncHJlc3NlZCcpO1xuICB9XG5cbiAgcHVibGljIHBvbGwoKTogSW5wdXRTdGF0ZSB7XG4gICAgLy8gS2V5Ym9hcmQ6IFdBU0QgZm9yIGh1bGwgbW92ZW1lbnQsIEFycm93TGVmdC9SaWdodCAoUS9FKSBmb3IgdHVycmV0IHlhdywgQXJyb3dVcC9Eb3duIGZvciBiYXJyZWwgZWxldmF0aW9uXG4gICAgbGV0IGtiTW92ZVkgPSAwO1xuICAgIGxldCBrYk1vdmVYID0gMDtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5VycpKSBrYk1vdmVZICs9IDE7XG4gICAgaWYgKHRoaXMua2V5cy5oYXMoJ0tleVMnKSkga2JNb3ZlWSAtPSAxO1xuICAgIGlmICh0aGlzLmtleXMuaGFzKCdLZXlBJykpIGtiTW92ZVggLT0gMTtcbiAgICBpZiAodGhpcy5rZXlzLmhhcygnS2V5RCcpKSBrYk1vdmVYICs9IDE7XG5cbiAgICBsZXQga2JUdXJyZXQgPSAwO1xuICAgIGlmICh0aGlzLmtleXMuaGFzKCdBcnJvd0xlZnQnKSB8fCB0aGlzLmtleXMuaGFzKCdLZXlRJykpIGtiVHVycmV0ICs9IDE7XG4gICAgaWYgKHRoaXMua2V5cy5oYXMoJ0Fycm93UmlnaHQnKSB8fCB0aGlzLmtleXMuaGFzKCdLZXlFJykpIGtiVHVycmV0IC09IDE7XG5cbiAgICBsZXQga2JQaXRjaCA9IDA7XG4gICAgaWYgKHRoaXMua2V5cy5oYXMoJ0Fycm93VXAnKSkga2JQaXRjaCArPSAxO1xuICAgIGlmICh0aGlzLmtleXMuaGFzKCdBcnJvd0Rvd24nKSkga2JQaXRjaCAtPSAxO1xuXG4gICAgY29uc3Qga2JGaXJlID0gdGhpcy5rZXlzLmhhcygnU3BhY2UnKTtcblxuICAgIC8vIEhhcmR3YXJlIEdhbWVwYWRcbiAgICBsZXQgZ3BNb3ZlWCA9IDA7XG4gICAgbGV0IGdwTW92ZVkgPSAwO1xuICAgIGxldCBncFR1cnJldCA9IDA7XG4gICAgbGV0IGdwUGl0Y2ggPSAwO1xuICAgIGxldCBncEZpcmUgPSBmYWxzZTtcbiAgICBsZXQgZ3BCb21iID0gZmFsc2U7XG5cbiAgICBjb25zdCBwYWRzID0gbmF2aWdhdG9yLmdldEdhbWVwYWRzPy4oKTtcbiAgICBpZiAocGFkcykge1xuICAgICAgZm9yIChjb25zdCBwYWQgb2YgcGFkcykge1xuICAgICAgICBpZiAoIXBhZCkgY29udGludWU7XG4gICAgICAgIGNvbnN0IGx4ID0gTWF0aC5hYnMocGFkLmF4ZXNbMF0gPz8gMCkgPiAwLjE4ID8gcGFkLmF4ZXNbMF0gOiAwO1xuICAgICAgICBjb25zdCBseSA9IE1hdGguYWJzKHBhZC5heGVzWzFdID8/IDApID4gMC4xOCA/IC1wYWQuYXhlc1sxXSA6IDA7XG4gICAgICAgIGNvbnN0IHJ4ID0gTWF0aC5hYnMocGFkLmF4ZXNbMl0gPz8gMCkgPiAwLjE4ID8gcGFkLmF4ZXNbMl0gOiAwO1xuICAgICAgICBjb25zdCByeSA9IE1hdGguYWJzKHBhZC5heGVzWzNdID8/IDApID4gMC4xOCA/IC1wYWQuYXhlc1szXSA6IDA7XG4gICAgICAgIGdwTW92ZVggPSBseDtcbiAgICAgICAgZ3BNb3ZlWSA9IGx5O1xuICAgICAgICBncFR1cnJldCA9IC1yeDtcbiAgICAgICAgZ3BQaXRjaCA9IHJ5O1xuICAgICAgICBncEZpcmUgPSBCb29sZWFuKHBhZC5idXR0b25zWzBdPy5wcmVzc2VkIHx8IHBhZC5idXR0b25zWzddPy5wcmVzc2VkKTtcbiAgICAgICAgZ3BCb21iID0gQm9vbGVhbihwYWQuYnV0dG9uc1sxXT8ucHJlc3NlZCB8fCBwYWQuYnV0dG9uc1s2XT8ucHJlc3NlZCk7XG4gICAgICAgIGJyZWFrO1xuICAgICAgfVxuICAgIH1cbiAgICBpZiAoZ3BCb21iICYmICF0aGlzLnByZXZHYW1lcGFkQm9tYikge1xuICAgICAgdGhpcy5ib21iUXVldWVkID0gdHJ1ZTtcbiAgICB9XG4gICAgdGhpcy5wcmV2R2FtZXBhZEJvbWIgPSBncEJvbWI7XG5cbiAgICAvLyBDb21iaW5lIHRvdWNoICsga2V5Ym9hcmQgKyBnYW1lcGFkXG4gICAgY29uc3QgaGFzVG91Y2hNb3ZlID0gTWF0aC5oeXBvdCh0aGlzLmxlZnRWZWMueCwgdGhpcy5sZWZ0VmVjLnkpID4gMC4xMjtcbiAgICBpZiAoaGFzVG91Y2hNb3ZlKSB7XG4gICAgICB0aGlzLnN0YXRlLm1vdmVYID0gdGhpcy5sZWZ0VmVjLng7XG4gICAgICB0aGlzLnN0YXRlLm1vdmVZID0gdGhpcy5sZWZ0VmVjLnk7XG4gICAgICB0aGlzLnN0YXRlLmlzVG91Y2hNb3ZlID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKE1hdGguaHlwb3QoZ3BNb3ZlWCwgZ3BNb3ZlWSkgPiAwLjE1KSB7XG4gICAgICB0aGlzLnN0YXRlLm1vdmVYID0gZ3BNb3ZlWDtcbiAgICAgIHRoaXMuc3RhdGUubW92ZVkgPSBncE1vdmVZO1xuICAgICAgdGhpcy5zdGF0ZS5pc1RvdWNoTW92ZSA9IHRydWU7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc3RhdGUubW92ZVggPSBrYk1vdmVYO1xuICAgICAgdGhpcy5zdGF0ZS5tb3ZlWSA9IGtiTW92ZVk7XG4gICAgICB0aGlzLnN0YXRlLmlzVG91Y2hNb3ZlID0gZmFsc2U7XG4gICAgfVxuXG4gICAgY29uc3QgdG91Y2hUdXJyZXQgPSBNYXRoLmFicyh0aGlzLnJpZ2h0VmVjLngpID4gMC4xMiA/IC10aGlzLnJpZ2h0VmVjLnggOiAwO1xuICAgIGNvbnN0IHRvdWNoUGl0Y2ggPSBNYXRoLmFicyh0aGlzLnJpZ2h0VmVjLnkpID4gMC4xNiA/IHRoaXMucmlnaHRWZWMueSA6IDA7XG4gICAgdGhpcy5zdGF0ZS50dXJyZXRUdXJuID0gTWF0aC5hYnModG91Y2hUdXJyZXQpID4gMC4wMSA/IHRvdWNoVHVycmV0IDoga2JUdXJyZXQgIT09IDAgPyBrYlR1cnJldCA6IGdwVHVycmV0O1xuICAgIHRoaXMuc3RhdGUuYmFycmVsUGl0Y2hJbnB1dCA9IE1hdGguYWJzKHRvdWNoUGl0Y2gpID4gMC4wMSA/IHRvdWNoUGl0Y2ggOiBrYlBpdGNoICE9PSAwID8ga2JQaXRjaCA6IGdwUGl0Y2g7XG4gICAgdGhpcy5zdGF0ZS5maXJlSGVsZCA9IHRoaXMudG91Y2hGaXJlSGVsZCB8fCBrYkZpcmUgfHwgZ3BGaXJlO1xuICAgIHRoaXMuc3RhdGUuYm9tYlByZXNzZWQgPSB0aGlzLmJvbWJRdWV1ZWQ7XG4gICAgdGhpcy5ib21iUXVldWVkID0gZmFsc2U7XG4gICAgdGhpcy5zdGF0ZS5sb2NrT25Ub2dnbGVQcmVzc2VkID0gdGhpcy5sb2NrT25RdWV1ZWQ7XG4gICAgdGhpcy5sb2NrT25RdWV1ZWQgPSBmYWxzZTtcblxuICAgIHJldHVybiB0aGlzLnN0YXRlO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuaW1wb3J0IHR5cGUgeyBHYW1lVGV4dHVyZXMgfSBmcm9tICcuL3RleHR1cmVzJztcbmltcG9ydCB0eXBlIHsgV2VhcG9uVGllciB9IGZyb20gJy4vdHlwZXMnO1xuXG5leHBvcnQgY29uc3QgTUFYX0JBUlJFTF9QSVRDSCA9IFRIUkVFLk1hdGhVdGlscy5kZWdUb1JhZCg2MCk7XG5cbmV4cG9ydCBjbGFzcyBQbGF5ZXJUYW5rIHtcbiAgcHVibGljIHJlYWRvbmx5IHJvb3Q6IFRIUkVFLkdyb3VwO1xuICBwdWJsaWMgcmVhZG9ubHkgaHVsbEdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHVibGljIHJlYWRvbmx5IHR1cnJldFBpdm90OiBUSFJFRS5Hcm91cDtcbiAgcHVibGljIHJlYWRvbmx5IGJhcnJlbEdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHVibGljIHJlYWRvbmx5IGJhcnJlbFJlY29pbEdyb3VwOiBUSFJFRS5Hcm91cDtcbiAgcHVibGljIHJlYWRvbmx5IGVub2tpUGl2b3Q6IFRIUkVFLkdyb3VwO1xuICBwdWJsaWMgcmVhZG9ubHkgZW5va2lCYXJyZWxzOiBUSFJFRS5Hcm91cDtcblxuICBwdWJsaWMgcmVhZG9ubHkgcG9zaXRpb24gPSBuZXcgVEhSRUUuVmVjdG9yMygwLCAwLCAwKTtcbiAgcHVibGljIGh1bGxZYXcgPSAwO1xuICBwdWJsaWMgdHVycmV0WWF3ID0gMDsgLy8gd29ybGQtc3BhY2UgeWF3IG9mIHR1cnJldFxuICBwdWJsaWMgYmFycmVsUGl0Y2ggPSAwOyAvLyByYWRpYW5zOiAwIChob3Jpem9udGFsKSB0byA2MCBkZWcgKHVwd2FyZClcbiAgcHVibGljIHNwZWVkID0gMDtcbiAgcHVibGljIGhwID0gMTAwO1xuICBwdWJsaWMgbWF4SHAgPSAxMDA7XG5cbiAgcHJpdmF0ZSBsZWZ0VHJhY2tMb2dzOiBUSFJFRS5NZXNoW10gPSBbXTtcbiAgcHJpdmF0ZSByaWdodFRyYWNrTG9nczogVEhSRUUuTWVzaFtdID0gW107XG4gIHByaXZhdGUgYmFycmVsUmVjb2lsID0gMDtcbiAgcHJpdmF0ZSBoaXRGbGFzaFRpbWVyID0gMDtcbiAgcHJpdmF0ZSBtdXp6bGVNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIHdvb2RNYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIGlyb25NYXQ6IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsO1xuICBwcml2YXRlIG11c2hyb29tR2xvd01hdDogVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWw7XG5cbiAgY29uc3RydWN0b3Ioc2NlbmU6IFRIUkVFLlNjZW5lLCB0ZXh0dXJlczogR2FtZVRleHR1cmVzKSB7XG4gICAgdGhpcy5yb290ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgdGhpcy5odWxsR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLnR1cnJldFBpdm90ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgdGhpcy5iYXJyZWxHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIHRoaXMuYmFycmVsUmVjb2lsR3JvdXAgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLmVub2tpUGl2b3QgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICB0aGlzLmVub2tpQmFycmVscyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuXG4gICAgdGhpcy5yb290LmFkZCh0aGlzLmh1bGxHcm91cCk7XG5cbiAgICAvLyBNYXRlcmlhbHNcbiAgICB0aGlzLndvb2RNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgbWFwOiB0ZXh0dXJlcy53b29kUGxhbmssXG4gICAgICByb3VnaG5lc3M6IDAuNzgsXG4gICAgICBtZXRhbG5lc3M6IDAuMDUsXG4gICAgfSk7XG4gICAgdGhpcy5pcm9uTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIGNvbG9yOiAweDFkNDUyOCxcbiAgICAgIHJvdWdobmVzczogMC41NSxcbiAgICAgIG1ldGFsbmVzczogMC40MixcbiAgICB9KTtcbiAgICBjb25zdCBiYXJrTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdGV4dHVyZXMuYmFyayxcbiAgICAgIHJvdWdobmVzczogMC44OCxcbiAgICAgIG1ldGFsbmVzczogMC4wMixcbiAgICB9KTtcbiAgICBjb25zdCBzdHVtcFRvcE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBtYXA6IHRleHR1cmVzLnN0dW1wVG9wLFxuICAgICAgcm91Z2huZXNzOiAwLjgyLFxuICAgIH0pO1xuICAgIGNvbnN0IG1vc3NNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4NTZhODQyLFxuICAgICAgcm91Z2huZXNzOiAwLjksXG4gICAgfSk7XG4gICAgdGhpcy5tdXp6bGVNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZDk0MzM2LFxuICAgICAgcm91Z2huZXNzOiAwLjQ1LFxuICAgICAgZW1pc3NpdmU6IDB4MDAwMDAwLFxuICAgICAgZW1pc3NpdmVJbnRlbnNpdHk6IDAsXG4gICAgfSk7XG4gICAgdGhpcy5tdXNocm9vbUdsb3dNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoe1xuICAgICAgY29sb3I6IDB4ZmZlNGI1LFxuICAgICAgcm91Z2huZXNzOiAwLjUsXG4gICAgICBlbWlzc2l2ZTogMHgzMzIyMDAsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC4xNSxcbiAgICB9KTtcblxuICAgIC8vIENvbnRhY3Qgc2hhZG93IGRlY2FsXG4gICAgY29uc3Qgc2hhZG93R2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoNS42LCA2LjQpO1xuICAgIHNoYWRvd0dlby5yb3RhdGVYKC1NYXRoLlBJIC8gMik7XG4gICAgY29uc3Qgc2hhZG93TWF0ID0gbmV3IFRIUkVFLlNoYWRlck1hdGVyaWFsKHtcbiAgICAgIHRyYW5zcGFyZW50OiB0cnVlLFxuICAgICAgZGVwdGhXcml0ZTogZmFsc2UsXG4gICAgICBwb2x5Z29uT2Zmc2V0OiB0cnVlLFxuICAgICAgcG9seWdvbk9mZnNldEZhY3RvcjogLTEsXG4gICAgICB1bmlmb3JtczogeyB1T3BhY2l0eTogeyB2YWx1ZTogMC40NCB9IH0sXG4gICAgICB2ZXJ0ZXhTaGFkZXI6IGBcbiAgICAgICAgdmFyeWluZyB2ZWMyIHZVdjtcbiAgICAgICAgdm9pZCBtYWluKCkgeyB2VXYgPSB1djsgZ2xfUG9zaXRpb24gPSBwcm9qZWN0aW9uTWF0cml4ICogbW9kZWxWaWV3TWF0cml4ICogdmVjNChwb3NpdGlvbiwgMS4wKTsgfVxuICAgICAgYCxcbiAgICAgIGZyYWdtZW50U2hhZGVyOiBgXG4gICAgICAgIHVuaWZvcm0gZmxvYXQgdU9wYWNpdHk7XG4gICAgICAgIHZhcnlpbmcgdmVjMiB2VXY7XG4gICAgICAgIHZvaWQgbWFpbigpIHtcbiAgICAgICAgICBmbG9hdCBkID0gbGVuZ3RoKCh2VXYgLSAwLjUpICogMi4wKTtcbiAgICAgICAgICBmbG9hdCBhID0gKDEuMCAtIHNtb290aHN0ZXAoMC4yLCAxLjAsIGQpKSAqIHVPcGFjaXR5O1xuICAgICAgICAgIGdsX0ZyYWdDb2xvciA9IHZlYzQoMC4wMywgMC4wNywgMC4wNCwgYSk7XG4gICAgICAgIH1cbiAgICAgIGAsXG4gICAgfSk7XG4gICAgY29uc3Qgc2hhZG93TWVzaCA9IG5ldyBUSFJFRS5NZXNoKHNoYWRvd0dlbywgc2hhZG93TWF0KTtcbiAgICBzaGFkb3dNZXNoLnBvc2l0aW9uLnkgPSAwLjAzO1xuICAgIHRoaXMuaHVsbEdyb3VwLmFkZChzaGFkb3dNZXNoKTtcblxuICAgIC8vID09PT09PT09PT09PT09PT09IFdPT0RFTiBQTEFOSyBIVUxMICsgREFSSyBHUkVFTiBJUk9OIEZSQU1FID09PT09PT09PT09PT09PT09XG4gICAgY29uc3QgbWFpbkh1bGwgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi41LCAxLjE1LCAzLjY1KSwgdGhpcy53b29kTWF0KTtcbiAgICBtYWluSHVsbC5wb3NpdGlvbi5zZXQoMCwgMS4wOCwgMCk7XG4gICAgbWFpbkh1bGwuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgbWFpbkh1bGwucmVjZWl2ZVNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5odWxsR3JvdXAuYWRkKG1haW5IdWxsKTtcblxuICAgIC8vIFNsb3BlZCBmcm9udCBnbGFjaXMgcGxhbmtcbiAgICBjb25zdCBnbGFjaXMgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMi4zNiwgMC43MiwgMC45KSwgdGhpcy53b29kTWF0KTtcbiAgICBnbGFjaXMucG9zaXRpb24uc2V0KDAsIDEuMCwgLTEuOSk7XG4gICAgZ2xhY2lzLnJvdGF0aW9uLnggPSAwLjQ1O1xuICAgIGdsYWNpcy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmh1bGxHcm91cC5hZGQoZ2xhY2lzKTtcblxuICAgIC8vIERhcmsgZ3JlZW4gaXJvbiBmcmFtZSByYWlscyAmIGNvcm5lciBndWFyZHNcbiAgICBjb25zdCBmcmFtZVJhaWxzOiBBcnJheTxbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0+ID0gW1xuICAgICAgWzAsIDEuNjgsIC0xLjc4LCAyLjY2LCAwLjE0LCAwLjE4XSxcbiAgICAgIFswLCAxLjY4LCAxLjc4LCAyLjY2LCAwLjE0LCAwLjE4XSxcbiAgICAgIFstMS4yOCwgMS42OCwgMCwgMC4xNiwgMC4xNCwgMy43NF0sXG4gICAgICBbMS4yOCwgMS42OCwgMCwgMC4xNiwgMC4xNCwgMy43NF0sXG4gICAgICBbMCwgMC41NiwgLTEuODUsIDIuNzQsIDAuMiwgMC4yNF0sXG4gICAgICBbMCwgMC41NiwgMS44NSwgMi43NCwgMC4yLCAwLjI0XSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW3gsIHksIHosIHcsIGgsIGRdIG9mIGZyYW1lUmFpbHMpIHtcbiAgICAgIGNvbnN0IG0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkodywgaCwgZCksIHRoaXMuaXJvbk1hdCk7XG4gICAgICBtLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICAgIG0uY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICB0aGlzLmh1bGxHcm91cC5hZGQobSk7XG4gICAgfVxuXG4gICAgLy8gSXJvbiBmZW5kZXJzIG92ZXIgbG9nIHRyYWNrc1xuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCBmZW5kZXIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC43OCwgMC4xNCwgNC4xKSwgdGhpcy5pcm9uTWF0KTtcbiAgICAgIGZlbmRlci5wb3NpdGlvbi5zZXQoc2lkZSAqIDEuNTYsIDEuMTYsIDApO1xuICAgICAgZmVuZGVyLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgICAgdGhpcy5odWxsR3JvdXAuYWRkKGZlbmRlcik7XG5cbiAgICAgIC8vIFNpZGUgd29vZCBza2lydCBwYW5lbFxuICAgICAgY29uc3Qgc2tpcnQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xNCwgMC40NiwgMy43NSksIHRoaXMud29vZE1hdCk7XG4gICAgICBza2lydC5wb3NpdGlvbi5zZXQoc2lkZSAqIDEuOTIsIDAuOTIsIDApO1xuICAgICAgc2tpcnQuY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgICB0aGlzLmh1bGxHcm91cC5hZGQoc2tpcnQpO1xuICAgIH1cblxuICAgIC8vIEN1dGUgd2FybSBoZWFkbGlnaHRzXG4gICAgY29uc3QgbGFtcE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7XG4gICAgICBjb2xvcjogMHhmZmYzYjAsXG4gICAgICBlbWlzc2l2ZTogMHhmZmQxNjYsXG4gICAgICBlbWlzc2l2ZUludGVuc2l0eTogMC45LFxuICAgIH0pO1xuICAgIGZvciAoY29uc3Qgc2lkZSBvZiBbLTEsIDFdKSB7XG4gICAgICBjb25zdCBsYW1wID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KDAuMjgsIDAuMjQsIDAuMjIpLCBsYW1wTWF0KTtcbiAgICAgIGxhbXAucG9zaXRpb24uc2V0KHNpZGUgKiAwLjksIDEuMzgsIC0yLjAyKTtcbiAgICAgIHRoaXMuaHVsbEdyb3VwLmFkZChsYW1wKTtcbiAgICB9XG5cbiAgICAvLyBSZWFyIG11c2hyb29tIGJvbWIgbGF1bmNoZXIgY2h1dGUgKG1vdW50ZWQgbG93IHVuZGVyIHJlYXIgZGVjYWwgc28gTW9lJ3MgZmFjZSBpcyB1bm9ic3RydWN0ZWQpXG4gICAgY29uc3QgY2h1dGUgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjI0LCAwLjMsIDAuNDQsIDgpLCB0aGlzLmlyb25NYXQpO1xuICAgIGNodXRlLnJvdGF0aW9uLnggPSBNYXRoLlBJIC8gMiAtIDAuMjU7XG4gICAgY2h1dGUucG9zaXRpb24uc2V0KDAsIDAuNSwgMS45OCk7XG4gICAgdGhpcy5odWxsR3JvdXAuYWRkKGNodXRlKTtcblxuICAgIC8vID09PT09PT09PT09PT09PT09IExPRyBDQVRFUlBJTExBUiBUUkFDS1MgPT09PT09PT09PT09PT09PT1cbiAgICBjb25zdCBsb2dHZW8gPSBuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjMyLCAwLjMyLCAwLjY4LCA4KTtcbiAgICBsb2dHZW8ucm90YXRlWihNYXRoLlBJIC8gMik7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCA2OyBpKyspIHtcbiAgICAgIGNvbnN0IHogPSAtMS43MiArIGkgKiAwLjY4ODtcbiAgICAgIGNvbnN0IGxlZnRMb2cgPSBuZXcgVEhSRUUuTWVzaChsb2dHZW8sIGJhcmtNYXQpO1xuICAgICAgbGVmdExvZy5wb3NpdGlvbi5zZXQoLTEuNTQsIDAuMzYsIHopO1xuICAgICAgbGVmdExvZy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIHRoaXMuaHVsbEdyb3VwLmFkZChsZWZ0TG9nKTtcbiAgICAgIHRoaXMubGVmdFRyYWNrTG9ncy5wdXNoKGxlZnRMb2cpO1xuXG4gICAgICBjb25zdCByaWdodExvZyA9IG5ldyBUSFJFRS5NZXNoKGxvZ0dlbywgYmFya01hdCk7XG4gICAgICByaWdodExvZy5wb3NpdGlvbi5zZXQoMS41NCwgMC4zNiwgeik7XG4gICAgICByaWdodExvZy5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICAgIHRoaXMuaHVsbEdyb3VwLmFkZChyaWdodExvZyk7XG4gICAgICB0aGlzLnJpZ2h0VHJhY2tMb2dzLnB1c2gocmlnaHRMb2cpO1xuICAgIH1cblxuICAgIC8vID09PT09PT09PT09PT09PT09IE1PRSBJVEFTSEEgREVDQUxTIChMRUZULCBSSUdIVCwgUkVBUiBcdTIwMTQgUFVSRSBBTFBIQSBDVVRPVVQsIE5PIFdISVRFIFBMQVRFKSA9PT09PT09PT09PT09PT09PVxuICAgIGNvbnN0IGRlY2FsTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHtcbiAgICAgIG1hcDogdGV4dHVyZXMubW9lRGVjYWwsXG4gICAgICB0cmFuc3BhcmVudDogdHJ1ZSxcbiAgICAgIGFscGhhVGVzdDogMC4wOCxcbiAgICAgIHJvdWdobmVzczogMC40MixcbiAgICAgIG1ldGFsbmVzczogMC4wMixcbiAgICAgIHBvbHlnb25PZmZzZXQ6IHRydWUsXG4gICAgICBwb2x5Z29uT2Zmc2V0RmFjdG9yOiAtMixcbiAgICB9KTtcblxuICAgIC8vIExlZnQgc2lkZSBkZWNhbCAoMToxIGFzcGVjdCBtYXRjaGluZyBjbGVhbiBjdXRvdXQsIGZhY2luZyAtWCwgcGFzdGVkIGRpcmVjdGx5IG9udG8gd29vZCBodWxsKVxuICAgIGNvbnN0IHNpZGVEZWNhbEdlbyA9IG5ldyBUSFJFRS5QbGFuZUdlb21ldHJ5KDAuOTYsIDAuOTYpO1xuICAgIGNvbnN0IGxlZnREZWNhbCA9IG5ldyBUSFJFRS5NZXNoKHNpZGVEZWNhbEdlbywgZGVjYWxNYXQpO1xuICAgIGxlZnREZWNhbC5wb3NpdGlvbi5zZXQoLTEuMjcsIDEuMiwgMC4wNSk7XG4gICAgbGVmdERlY2FsLnJvdGF0aW9uLnkgPSAtTWF0aC5QSSAvIDI7XG4gICAgdGhpcy5odWxsR3JvdXAuYWRkKGxlZnREZWNhbCk7XG5cbiAgICAvLyBSaWdodCBzaWRlIGRlY2FsIChmYWNpbmcgK1gpXG4gICAgY29uc3QgcmlnaHREZWNhbCA9IG5ldyBUSFJFRS5NZXNoKHNpZGVEZWNhbEdlbywgZGVjYWxNYXQpO1xuICAgIHJpZ2h0RGVjYWwucG9zaXRpb24uc2V0KDEuMjcsIDEuMiwgMC4wNSk7XG4gICAgcmlnaHREZWNhbC5yb3RhdGlvbi55ID0gTWF0aC5QSSAvIDI7XG4gICAgdGhpcy5odWxsR3JvdXAuYWRkKHJpZ2h0RGVjYWwpO1xuXG4gICAgLy8gUmVhciBodWxsIGRlY2FsIChmYWNpbmcgK1osIGZsdXNoIGluc2lkZSByZWFyIHdvb2RlbiBwbGFuayBhcm1vciBiZXR3ZWVuIGlyb24gcmFpbHMpXG4gICAgY29uc3QgcmVhckRlY2FsR2VvID0gbmV3IFRIUkVFLlBsYW5lR2VvbWV0cnkoMS4wLCAxLjApO1xuICAgIGNvbnN0IHJlYXJEZWNhbCA9IG5ldyBUSFJFRS5NZXNoKHJlYXJEZWNhbEdlbywgZGVjYWxNYXQpO1xuICAgIHJlYXJEZWNhbC5wb3NpdGlvbi5zZXQoMCwgMS4xNCwgMS44NSk7XG4gICAgdGhpcy5odWxsR3JvdXAuYWRkKHJlYXJEZWNhbCk7XG5cbiAgICAvLyA9PT09PT09PT09PT09PT09PSBUUkVFLVNUVU1QIFRVUlJFVCA9PT09PT09PT09PT09PT09PVxuICAgIHRoaXMudHVycmV0UGl2b3QucG9zaXRpb24uc2V0KDAsIDEuNzIsIC0wLjA1KTtcbiAgICB0aGlzLnJvb3QuYWRkKHRoaXMudHVycmV0UGl2b3QpO1xuXG4gICAgLy8gQmFyayBzdHVtcCBjeWxpbmRlciArIHZveGVsaXplZCBiYXJrIHJpYnNcbiAgICBjb25zdCBzdHVtcENvcmUgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDEuMDgsIDEuMjQsIDEuMDIsIDEwKSxcbiAgICAgIFtiYXJrTWF0LCBzdHVtcFRvcE1hdCwgYmFya01hdF0sXG4gICAgKTtcbiAgICBzdHVtcENvcmUucG9zaXRpb24ueSA9IDAuNTE7XG4gICAgc3R1bXBDb3JlLmNhc3RTaGFkb3cgPSB0cnVlO1xuICAgIHN0dW1wQ29yZS5yZWNlaXZlU2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLnR1cnJldFBpdm90LmFkZChzdHVtcENvcmUpO1xuXG4gICAgLy8gTW9zc3kgdm94ZWwgdHVmdHMgJiBjdXRlIGZsb3dlcnMvbXVzaHJvb21zIG9uIHR1cnJldFxuICAgIGNvbnN0IG1vc3NPZmZzZXRzOiBBcnJheTxbbnVtYmVyLCBudW1iZXIsIG51bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0+ID0gW1xuICAgICAgWy0wLjc4LCAxLjAyLCAwLjM1LCAwLjQyLCAwLjE2LCAwLjQyXSxcbiAgICAgIFswLjY1LCAxLjAyLCAtMC40MiwgMC4zOCwgMC4xNCwgMC4zNl0sXG4gICAgICBbMC4yLCAxLjAzLCAwLjcyLCAwLjQ2LCAwLjE0LCAwLjMyXSxcbiAgICBdO1xuICAgIGZvciAoY29uc3QgW3gsIHksIHosIHcsIGgsIGRdIG9mIG1vc3NPZmZzZXRzKSB7XG4gICAgICBjb25zdCBtID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KHcsIGgsIGQpLCBtb3NzTWF0KTtcbiAgICAgIG0ucG9zaXRpb24uc2V0KHgsIHksIHopO1xuICAgICAgdGhpcy50dXJyZXRQaXZvdC5hZGQobSk7XG4gICAgfVxuXG4gICAgLy8gRGVjb3JhdGl2ZSBjdXRlIHJlZCBzcG90dGVkIG11c2hyb29tcyBvbiB0dXJyZXQgJiBodWxsIGNvcm5lcnNcbiAgICB0aGlzLmFkZEN1dGVNdXNocm9vbSh0aGlzLnR1cnJldFBpdm90LCAtMC43NiwgMS4wOCwgMC4zNiwgMC4yOCwgMHhlODNiM2IpO1xuICAgIHRoaXMuYWRkQ3V0ZU11c2hyb29tKHRoaXMudHVycmV0UGl2b3QsIC0wLjQ1LCAxLjA0LCAwLjY1LCAwLjIsIDB4ZmY3YjNiKTtcbiAgICB0aGlzLmFkZEN1dGVNdXNocm9vbSh0aGlzLmh1bGxHcm91cCwgLTEuNTYsIDEuMjQsIC0xLjQ4LCAwLjIyLCAweGU4M2IzYik7XG4gICAgdGhpcy5hZGRDdXRlTXVzaHJvb20odGhpcy5odWxsR3JvdXAsIDEuNTYsIDEuMjQsIDEuMzgsIDAuMjIsIDB4ZmY2YjgxKTtcblxuICAgIC8vIERlY29yYXRpdmUgY3V0ZSB2b3hlbCBmbG93ZXJzIG9uIHR1cnJldCAmIGZlbmRlcnNcbiAgICB0aGlzLmFkZEN1dGVGbG93ZXIodGhpcy50dXJyZXRQaXZvdCwgMC42MiwgMS4wOCwgLTAuNCwgMHhmZmU0NGQpO1xuICAgIHRoaXMuYWRkQ3V0ZUZsb3dlcih0aGlzLnR1cnJldFBpdm90LCAwLjI0LCAxLjA4LCAwLjcyLCAweGZmOWVjMik7XG4gICAgdGhpcy5hZGRDdXRlRmxvd2VyKHRoaXMuaHVsbEdyb3VwLCAxLjU2LCAxLjI0LCAtMS40NSwgMHhmZmZmZmYpO1xuICAgIHRoaXMuYWRkQ3V0ZUZsb3dlcih0aGlzLmh1bGxHcm91cCwgLTEuNTYsIDEuMjQsIDEuNDUsIDB4ZmZlNDRkKTtcblxuICAgIC8vID09PT09PT09PT09PT09PT09IE1BSU4gQ0FOTk9OIEJBUlJFTCAoMC4uNjBcdTAwQjAgRUxFVkFUSU9OICsgQVhJQUwgUkVDT0lMKSA9PT09PT09PT09PT09PT09PVxuICAgIHRoaXMuYmFycmVsR3JvdXAucG9zaXRpb24uc2V0KDAsIDAuNTYsIC0wLjkyKTtcbiAgICB0aGlzLnR1cnJldFBpdm90LmFkZCh0aGlzLmJhcnJlbEdyb3VwKTtcblxuICAgIGNvbnN0IG1hbnRsZXQgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC43NiwgMC41NCwgMC41NCksIHRoaXMuaXJvbk1hdCk7XG4gICAgbWFudGxldC5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmJhcnJlbEdyb3VwLmFkZChtYW50bGV0KTtcblxuICAgIHRoaXMuYmFycmVsR3JvdXAuYWRkKHRoaXMuYmFycmVsUmVjb2lsR3JvdXApO1xuXG4gICAgY29uc3QgYmFycmVsVHViZSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMTksIDAuMjQsIDIuMzUsIDgpLCB0aGlzLndvb2RNYXQpO1xuICAgIGJhcnJlbFR1YmUucm90YXRpb24ueCA9IE1hdGguUEkgLyAyO1xuICAgIGJhcnJlbFR1YmUucG9zaXRpb24ueiA9IC0xLjI7XG4gICAgYmFycmVsVHViZS5jYXN0U2hhZG93ID0gdHJ1ZTtcbiAgICB0aGlzLmJhcnJlbFJlY29pbEdyb3VwLmFkZChiYXJyZWxUdWJlKTtcblxuICAgIC8vIElyb24gYmFuZHMgYWxvbmcgYmFycmVsXG4gICAgZm9yIChjb25zdCBieiBvZiBbLTAuNjUsIC0xLjM1LCAtMi4wXSkge1xuICAgICAgY29uc3QgYmFuZCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5DeWxpbmRlckdlb21ldHJ5KDAuMjQsIDAuMjQsIDAuMTQsIDgpLCB0aGlzLmlyb25NYXQpO1xuICAgICAgYmFuZC5yb3RhdGlvbi54ID0gTWF0aC5QSSAvIDI7XG4gICAgICBiYW5kLnBvc2l0aW9uLnogPSBiejtcbiAgICAgIHRoaXMuYmFycmVsUmVjb2lsR3JvdXAuYWRkKGJhbmQpO1xuICAgIH1cblxuICAgIC8vIE11c2hyb29tLWNhcCBtdXp6bGUgdGlwXG4gICAgY29uc3QgbXV6emxlQ2FwID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC4zNCwgMC4yNiwgMC4zMiwgOCksIHRoaXMubXV6emxlTWF0KTtcbiAgICBtdXp6bGVDYXAucm90YXRpb24ueCA9IE1hdGguUEkgLyAyO1xuICAgIG11enpsZUNhcC5wb3NpdGlvbi56ID0gLTIuMzg7XG4gICAgdGhpcy5iYXJyZWxSZWNvaWxHcm91cC5hZGQobXV6emxlQ2FwKTtcblxuICAgIC8vID09PT09PT09PT09PT09PT09IEFOVEktQUlSIEVOT0tJIEdBVExJTkcgPT09PT09PT09PT09PT09PT1cbiAgICB0aGlzLmVub2tpUGl2b3QucG9zaXRpb24uc2V0KDAuODQsIDEuMTUsIDAuMTIpO1xuICAgIHRoaXMudHVycmV0UGl2b3QuYWRkKHRoaXMuZW5va2lQaXZvdCk7XG5cbiAgICBjb25zdCBlbm9raUJhc2UgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zOCwgMC4zMiwgMC40NCksIHRoaXMuaXJvbk1hdCk7XG4gICAgdGhpcy5lbm9raVBpdm90LmFkZChlbm9raUJhc2UpO1xuXG4gICAgdGhpcy5lbm9raUJhcnJlbHMucG9zaXRpb24uc2V0KDAsIDAuMDgsIC0wLjQyKTtcbiAgICB0aGlzLmVub2tpUGl2b3QuYWRkKHRoaXMuZW5va2lCYXJyZWxzKTtcblxuICAgIGNvbnN0IGVub2tpU3RlbU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGZlZmNmMCwgcm91Z2huZXNzOiAwLjQ1IH0pO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgNTsgaSsrKSB7XG4gICAgICBjb25zdCBhbmcgPSAoaSAvIDUpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCByID0gMC4xMTtcbiAgICAgIGNvbnN0IHN0ZW0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQ3lsaW5kZXJHZW9tZXRyeSgwLjAzNSwgMC4wNCwgMC44NSwgNiksIGVub2tpU3RlbU1hdCk7XG4gICAgICBzdGVtLnJvdGF0aW9uLnggPSBNYXRoLlBJIC8gMjtcbiAgICAgIHN0ZW0ucG9zaXRpb24uc2V0KE1hdGguY29zKGFuZykgKiByLCBNYXRoLnNpbihhbmcpICogciwgLTAuMik7XG4gICAgICB0aGlzLmVub2tpQmFycmVscy5hZGQoc3RlbSk7XG5cbiAgICAgIGNvbnN0IGNhcCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5TcGhlcmVHZW9tZXRyeSgwLjA2LCA2LCA2KSwgdGhpcy5tdXNocm9vbUdsb3dNYXQpO1xuICAgICAgY2FwLnBvc2l0aW9uLnNldChNYXRoLmNvcyhhbmcpICogciwgTWF0aC5zaW4oYW5nKSAqIHIsIC0wLjYyKTtcbiAgICAgIHRoaXMuZW5va2lCYXJyZWxzLmFkZChjYXApO1xuICAgIH1cblxuICAgIHNjZW5lLmFkZCh0aGlzLnJvb3QpO1xuICB9XG5cbiAgcHJpdmF0ZSBhZGRDdXRlTXVzaHJvb20oXG4gICAgcGFyZW50OiBUSFJFRS5PYmplY3QzRCxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHo6IG51bWJlcixcbiAgICBzY2FsZTogbnVtYmVyLFxuICAgIGNhcENvbG9yOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGcgPSBuZXcgVEhSRUUuR3JvdXAoKTtcbiAgICBnLnBvc2l0aW9uLnNldCh4LCB5LCB6KTtcbiAgICBjb25zdCBzdGVtID0gbmV3IFRIUkVFLk1lc2goXG4gICAgICBuZXcgVEhSRUUuQm94R2VvbWV0cnkoc2NhbGUgKiAwLjU1LCBzY2FsZSAqIDAuOCwgc2NhbGUgKiAwLjU1KSxcbiAgICAgIHRoaXMubXVzaHJvb21HbG93TWF0LFxuICAgICk7XG4gICAgc3RlbS5wb3NpdGlvbi55ID0gc2NhbGUgKiAwLjQ7XG4gICAgZy5hZGQoc3RlbSk7XG5cbiAgICBjb25zdCBjYXAgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShzY2FsZSAqIDEuMzUsIHNjYWxlICogMC42NSwgc2NhbGUgKiAxLjM1KSxcbiAgICAgIG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiBjYXBDb2xvciwgcm91Z2huZXNzOiAwLjU1IH0pLFxuICAgICk7XG4gICAgY2FwLnBvc2l0aW9uLnkgPSBzY2FsZSAqIDAuOTU7XG4gICAgZy5hZGQoY2FwKTtcblxuICAgIC8vIFdoaXRlIHBvbGthIGRvdCBvbiB0b3BcbiAgICBjb25zdCBkb3QgPSBuZXcgVEhSRUUuTWVzaChcbiAgICAgIG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShzY2FsZSAqIDAuMzUsIHNjYWxlICogMC4xNCwgc2NhbGUgKiAwLjM1KSxcbiAgICAgIHRoaXMubXVzaHJvb21HbG93TWF0LFxuICAgICk7XG4gICAgZG90LnBvc2l0aW9uLnNldChzY2FsZSAqIDAuMjUsIHNjYWxlICogMS4yOCwgc2NhbGUgKiAwLjE1KTtcbiAgICBnLmFkZChkb3QpO1xuXG4gICAgcGFyZW50LmFkZChnKTtcbiAgfVxuXG4gIHByaXZhdGUgYWRkQ3V0ZUZsb3dlcihcbiAgICBwYXJlbnQ6IFRIUkVFLk9iamVjdDNELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgejogbnVtYmVyLFxuICAgIHBldGFsQ29sb3I6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZyA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGcucG9zaXRpb24uc2V0KHgsIHksIHopO1xuICAgIGNvbnN0IHBldGFsTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6IHBldGFsQ29sb3IsIHJvdWdobmVzczogMC42IH0pO1xuICAgIGNvbnN0IGNlbnRlck1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGZmYjcwMywgcm91Z2huZXNzOiAwLjUgfSk7XG5cbiAgICBjb25zdCBjZW50ZXIgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xNCwgMC4xMiwgMC4xNCksIGNlbnRlck1hdCk7XG4gICAgY2VudGVyLnBvc2l0aW9uLnkgPSAwLjA4O1xuICAgIGcuYWRkKGNlbnRlcik7XG5cbiAgICBjb25zdCBvZmZzZXRzID0gW1xuICAgICAgWzAuMTQsIDBdLFxuICAgICAgWy0wLjE0LCAwXSxcbiAgICAgIFswLCAwLjE0XSxcbiAgICAgIFswLCAtMC4xNF0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFtveCwgb3pdIG9mIG9mZnNldHMpIHtcbiAgICAgIGNvbnN0IHAgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xMiwgMC4wOCwgMC4xMiksIHBldGFsTWF0KTtcbiAgICAgIHAucG9zaXRpb24uc2V0KG94LCAwLjA4LCBveik7XG4gICAgICBnLmFkZChwKTtcbiAgICB9XG4gICAgcGFyZW50LmFkZChnKTtcbiAgfVxuXG4gIHB1YmxpYyBzZXRXZWFwb25UaWVyVmlzdWFsKHRpZXI6IFdlYXBvblRpZXIpOiB2b2lkIHtcbiAgICBpZiAodGllciA9PT0gJ3NoaW1lamknKSB7XG4gICAgICB0aGlzLm11enpsZU1hdC5jb2xvci5zZXRIZXgoMHhjOTdiNDIpO1xuICAgICAgdGhpcy5tdXp6bGVNYXQuZW1pc3NpdmUuc2V0SGV4KDB4MDAwMDAwKTtcbiAgICAgIHRoaXMubXV6emxlTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gMDtcbiAgICAgIHRoaXMuYmFycmVsR3JvdXAuc2NhbGUuc2V0KDEsIDEsIDEpO1xuICAgIH0gZWxzZSBpZiAodGllciA9PT0gJ2VyaW5naScpIHtcbiAgICAgIHRoaXMubXV6emxlTWF0LmNvbG9yLnNldEhleCgweGYyZTRjNCk7XG4gICAgICB0aGlzLm11enpsZU1hdC5lbWlzc2l2ZS5zZXRIZXgoMHg2NjU1MjIpO1xuICAgICAgdGhpcy5tdXp6bGVNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSAwLjM1O1xuICAgICAgdGhpcy5iYXJyZWxHcm91cC5zY2FsZS5zZXQoMS4wNiwgMS4wNiwgMS4xMik7XG4gICAgfSBlbHNlIGlmICh0aWVyID09PSAnbWF0c3V0YWtlJykge1xuICAgICAgdGhpcy5tdXp6bGVNYXQuY29sb3Iuc2V0SGV4KDB4OGM0YTFjKTtcbiAgICAgIHRoaXMubXV6emxlTWF0LmVtaXNzaXZlLnNldEhleCgweGZmOGMwMCk7XG4gICAgICB0aGlzLm11enpsZU1hdC5lbWlzc2l2ZUludGVuc2l0eSA9IDAuNjU7XG4gICAgICB0aGlzLmJhcnJlbEdyb3VwLnNjYWxlLnNldCgxLjE4LCAxLjE4LCAxLjE4KTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gZ2lhbnRfbWF0c3V0YWtlXG4gICAgICB0aGlzLm11enpsZU1hdC5jb2xvci5zZXRIZXgoMHhmZmMzMDApO1xuICAgICAgdGhpcy5tdXp6bGVNYXQuZW1pc3NpdmUuc2V0SGV4KDB4ZmY3NzAwKTtcbiAgICAgIHRoaXMubXV6emxlTWF0LmVtaXNzaXZlSW50ZW5zaXR5ID0gMS40O1xuICAgICAgdGhpcy5iYXJyZWxHcm91cC5zY2FsZS5zZXQoMS40MiwgMS40MiwgMS4zMik7XG4gICAgfVxuICB9XG5cbiAgcHVibGljIHRyaWdnZXJSZWNvaWwoc3RyZW5ndGggPSAwLjQyKTogdm9pZCB7XG4gICAgdGhpcy5iYXJyZWxSZWNvaWwgPSBNYXRoLm1pbigwLjY1LCBNYXRoLm1heCh0aGlzLmJhcnJlbFJlY29pbCwgc3RyZW5ndGgpKTtcbiAgfVxuXG4gIHB1YmxpYyB0cmlnZ2VySGl0Rmxhc2goKTogdm9pZCB7XG4gICAgdGhpcy5oaXRGbGFzaFRpbWVyID0gMC4yO1xuICB9XG5cbiAgcHVibGljIGdldE11enpsZVdvcmxkUG9zaXRpb24ob3V0OiBUSFJFRS5WZWN0b3IzKTogVEhSRUUuVmVjdG9yMyB7XG4gICAgdGhpcy5yb290LnVwZGF0ZU1hdHJpeFdvcmxkKHRydWUpO1xuICAgIG91dC5zZXQoMCwgMCwgLTIuNTUpO1xuICAgIHRoaXMuYmFycmVsUmVjb2lsR3JvdXAubG9jYWxUb1dvcmxkKG91dCk7XG4gICAgcmV0dXJuIG91dDtcbiAgfVxuXG4gIHB1YmxpYyBnZXRFbm9raVdvcmxkUG9zaXRpb24ob3V0OiBUSFJFRS5WZWN0b3IzKTogVEhSRUUuVmVjdG9yMyB7XG4gICAgdGhpcy5yb290LnVwZGF0ZU1hdHJpeFdvcmxkKHRydWUpO1xuICAgIG91dC5zZXQoMCwgMCwgLTAuNjUpO1xuICAgIHRoaXMuZW5va2lCYXJyZWxzLmxvY2FsVG9Xb3JsZChvdXQpO1xuICAgIHJldHVybiBvdXQ7XG4gIH1cblxuICBwdWJsaWMgZ2V0UmVhckJvbWJXb3JsZFBvc2l0aW9uKG91dDogVEhSRUUuVmVjdG9yMyk6IFRIUkVFLlZlY3RvcjMge1xuICAgIHRoaXMucm9vdC51cGRhdGVNYXRyaXhXb3JsZCh0cnVlKTtcbiAgICBvdXQuc2V0KDAsIDAuODUsIDIuMzUpO1xuICAgIHRoaXMuaHVsbEdyb3VwLmxvY2FsVG9Xb3JsZChvdXQpO1xuICAgIHJldHVybiBvdXQ7XG4gIH1cblxuICBwdWJsaWMgZ2V0VHVycmV0Rm9yd2FyZChvdXQ6IFRIUkVFLlZlY3RvcjMpOiBUSFJFRS5WZWN0b3IzIHtcbiAgICBvdXQuc2V0KC1NYXRoLnNpbih0aGlzLnR1cnJldFlhdyksIDAsIC1NYXRoLmNvcyh0aGlzLnR1cnJldFlhdykpO1xuICAgIHJldHVybiBvdXQ7XG4gIH1cblxuICAvKipcbiAgICogUmV0dXJucyBleGFjdCAzRCB1bml0IHZlY3RvciBhbG9uZyB0aGUgZWxldmF0ZWQgYmFycmVsIGRpcmVjdGlvbi5cbiAgICovXG4gIHB1YmxpYyBnZXRCYXJyZWxGb3J3YXJkKG91dDogVEhSRUUuVmVjdG9yMyk6IFRIUkVFLlZlY3RvcjMge1xuICAgIGNvbnN0IGNvc1AgPSBNYXRoLmNvcyh0aGlzLmJhcnJlbFBpdGNoKTtcbiAgICBvdXQuc2V0KFxuICAgICAgLU1hdGguc2luKHRoaXMudHVycmV0WWF3KSAqIGNvc1AsXG4gICAgICBNYXRoLnNpbih0aGlzLmJhcnJlbFBpdGNoKSxcbiAgICAgIC1NYXRoLmNvcyh0aGlzLnR1cnJldFlhdykgKiBjb3NQLFxuICAgICk7XG4gICAgcmV0dXJuIG91dC5ub3JtYWxpemUoKTtcbiAgfVxuXG4gIHB1YmxpYyBhaW1Fbm9raUF0KHRhcmdldDogVEhSRUUuVmVjdG9yMyB8IG51bGwsIGR0OiBudW1iZXIpOiB2b2lkIHtcbiAgICBpZiAodGFyZ2V0KSB7XG4gICAgICBjb25zdCB3b3JsZFBvcyA9IG5ldyBUSFJFRS5WZWN0b3IzKCk7XG4gICAgICB0aGlzLmVub2tpUGl2b3QuZ2V0V29ybGRQb3NpdGlvbih3b3JsZFBvcyk7XG4gICAgICBjb25zdCBkeCA9IHRhcmdldC54IC0gd29ybGRQb3MueDtcbiAgICAgIGNvbnN0IGR5ID0gdGFyZ2V0LnkgLSB3b3JsZFBvcy55O1xuICAgICAgY29uc3QgZHogPSB0YXJnZXQueiAtIHdvcmxkUG9zLno7XG4gICAgICBjb25zdCBob3JpeiA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAxO1xuICAgICAgY29uc3QgZGVzaXJlZFdvcmxkWWF3ID0gTWF0aC5hdGFuMigtZHgsIC1keik7XG4gICAgICBjb25zdCBsb2NhbFlhdyA9IGRlc2lyZWRXb3JsZFlhdyAtIHRoaXMudHVycmV0WWF3O1xuICAgICAgdGhpcy5lbm9raVBpdm90LnJvdGF0aW9uLnkgPSBsb2NhbFlhdztcbiAgICAgIHRoaXMuZW5va2lQaXZvdC5yb3RhdGlvbi54ID0gVEhSRUUuTWF0aFV0aWxzLmNsYW1wKE1hdGguYXRhbjIoZHksIGhvcml6KSwgLTAuMSwgMS4yNSk7XG4gICAgICB0aGlzLmVub2tpQmFycmVscy5yb3RhdGlvbi56ICs9IGR0ICogMjY7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZW5va2lQaXZvdC5yb3RhdGlvbi55ICo9IE1hdGgubWF4KDAsIDEgLSA2ICogZHQpO1xuICAgICAgdGhpcy5lbm9raVBpdm90LnJvdGF0aW9uLnggKz0gKDAuMjggLSB0aGlzLmVub2tpUGl2b3Qucm90YXRpb24ueCkgKiBNYXRoLm1pbigxLCA2ICogZHQpO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzeW5jVmlzdWFscyhkdDogbnVtYmVyLCBsZWZ0VHJhY2tEZWx0YTogbnVtYmVyLCByaWdodFRyYWNrRGVsdGE6IG51bWJlcik6IHZvaWQge1xuICAgIHRoaXMuYmFycmVsUGl0Y2ggPSBUSFJFRS5NYXRoVXRpbHMuY2xhbXAodGhpcy5iYXJyZWxQaXRjaCwgMCwgTUFYX0JBUlJFTF9QSVRDSCk7XG4gICAgdGhpcy5yb290LnBvc2l0aW9uLmNvcHkodGhpcy5wb3NpdGlvbik7XG4gICAgdGhpcy5odWxsR3JvdXAucm90YXRpb24ueSA9IHRoaXMuaHVsbFlhdztcbiAgICB0aGlzLnR1cnJldFBpdm90LnJvdGF0aW9uLnkgPSB0aGlzLnR1cnJldFlhdztcbiAgICB0aGlzLmJhcnJlbEdyb3VwLnJvdGF0aW9uLnggPSB0aGlzLmJhcnJlbFBpdGNoO1xuXG4gICAgLy8gU3BpbiBsb2cgdHJhY2tzXG4gICAgZm9yIChjb25zdCBsb2cgb2YgdGhpcy5sZWZ0VHJhY2tMb2dzKSB7XG4gICAgICBsb2cucm90YXRpb24ueCAtPSBsZWZ0VHJhY2tEZWx0YSAqIDMuMTtcbiAgICB9XG4gICAgZm9yIChjb25zdCBsb2cgb2YgdGhpcy5yaWdodFRyYWNrTG9ncykge1xuICAgICAgbG9nLnJvdGF0aW9uLnggLT0gcmlnaHRUcmFja0RlbHRhICogMy4xO1xuICAgIH1cblxuICAgIC8vIFNtb290aCBheGlhbCBiYXJyZWwgcmVjb2lsIHJlY292ZXJ5IGFsb25nIGVsZXZhdGVkIGJhcnJlbCBheGlzXG4gICAgaWYgKHRoaXMuYmFycmVsUmVjb2lsID4gMCkge1xuICAgICAgdGhpcy5iYXJyZWxSZWNvaWwgPSBNYXRoLm1heCgwLCB0aGlzLmJhcnJlbFJlY29pbCAtIGR0ICogMi40KTtcbiAgICB9XG4gICAgdGhpcy5iYXJyZWxSZWNvaWxHcm91cC5wb3NpdGlvbi56ID0gdGhpcy5iYXJyZWxSZWNvaWw7XG5cbiAgICAvLyBEYW1hZ2UgZmxhc2ggdmlhIGVtaXNzaXZlIChubyBtYXRlcmlhbCBmbGFncyB0b2dnbGVkISlcbiAgICBpZiAodGhpcy5oaXRGbGFzaFRpbWVyID4gMCkge1xuICAgICAgdGhpcy5oaXRGbGFzaFRpbWVyID0gTWF0aC5tYXgoMCwgdGhpcy5oaXRGbGFzaFRpbWVyIC0gZHQpO1xuICAgICAgdGhpcy53b29kTWF0LmVtaXNzaXZlLnNldEhleCgweGZmMjIyMik7XG4gICAgICB0aGlzLndvb2RNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSB0aGlzLmhpdEZsYXNoVGltZXIgKiAzLjA7XG4gICAgfSBlbHNlIGlmICh0aGlzLndvb2RNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPiAwKSB7XG4gICAgICB0aGlzLndvb2RNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSAwO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyByZXNldCgpOiB2b2lkIHtcbiAgICB0aGlzLnBvc2l0aW9uLnNldCgwLCAwLCAwKTtcbiAgICB0aGlzLmh1bGxZYXcgPSAwO1xuICAgIHRoaXMudHVycmV0WWF3ID0gMDtcbiAgICB0aGlzLmJhcnJlbFBpdGNoID0gMDtcbiAgICB0aGlzLnNwZWVkID0gMDtcbiAgICB0aGlzLmhwID0gdGhpcy5tYXhIcDtcbiAgICB0aGlzLmJhcnJlbFJlY29pbCA9IDA7XG4gICAgdGhpcy5oaXRGbGFzaFRpbWVyID0gMDtcbiAgICB0aGlzLndvb2RNYXQuZW1pc3NpdmVJbnRlbnNpdHkgPSAwO1xuICAgIHRoaXMuc2V0V2VhcG9uVGllclZpc3VhbCgnc2hpbWVqaScpO1xuICAgIHRoaXMuc3luY1Zpc3VhbHMoMCwgMCwgMCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiB3YXJtdXBTaGFkZXJzKFxuICByZW5kZXJlcjogVEhSRUUuV2ViR0xSZW5kZXJlcixcbiAgc2NlbmU6IFRIUkVFLlNjZW5lLFxuICBjYW1lcmE6IFRIUkVFLkNhbWVyYSxcbik6IFByb21pc2U8dm9pZD4ge1xuICB0cnkge1xuICAgIGF3YWl0IHJlbmRlcmVyLmNvbXBpbGVBc3luYyhzY2VuZSwgY2FtZXJhKTtcbiAgICByZW5kZXJlci5yZW5kZXIoc2NlbmUsIGNhbWVyYSk7XG4gICAgYXdhaXQgbmV3IFByb21pc2U8dm9pZD4oKHJlc29sdmUpID0+IHJlcXVlc3RBbmltYXRpb25GcmFtZSgoKSA9PiByZXNvbHZlKCkpKTtcbiAgfSBjYXRjaCB7XG4gICAgcmVuZGVyZXIucmVuZGVyKHNjZW5lLCBjYW1lcmEpO1xuICB9XG59XG4iLCAiaW1wb3J0ICogYXMgVEhSRUUgZnJvbSAndGhyZWUnO1xuXG5leHBvcnQgaW50ZXJmYWNlIEdhbWVUZXh0dXJlcyB7XG4gIHdvb2RQbGFuazogVEhSRUUuQ2FudmFzVGV4dHVyZTtcbiAgYmFyazogVEhSRUUuQ2FudmFzVGV4dHVyZTtcbiAgc3R1bXBUb3A6IFRIUkVFLkNhbnZhc1RleHR1cmU7XG4gIGZvcmVzdEdyb3VuZDogVEhSRUUuQ2FudmFzVGV4dHVyZTtcbiAgaGF6YXJkTWV0YWw6IFRIUkVFLkNhbnZhc1RleHR1cmU7XG4gIGJvc3NTaWduOiBUSFJFRS5DYW52YXNUZXh0dXJlO1xuICBtb2VEZWNhbDogVEhSRUUuVGV4dHVyZTtcbn1cblxuZnVuY3Rpb24gY3JlYXRlQ2FudmFzKHc6IG51bWJlciwgaDogbnVtYmVyKTogW0hUTUxDYW52YXNFbGVtZW50LCBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkRdIHtcbiAgY29uc3QgYyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2NhbnZhcycpO1xuICBjLndpZHRoID0gdztcbiAgYy5oZWlnaHQgPSBoO1xuICBjb25zdCBjdHggPSBjLmdldENvbnRleHQoJzJkJykhO1xuICByZXR1cm4gW2MsIGN0eF07XG59XG5cbmZ1bmN0aW9uIG1ha2VXb29kUGxhbmtUZXh0dXJlKCk6IFRIUkVFLkNhbnZhc1RleHR1cmUge1xuICBjb25zdCBbYywgY3R4XSA9IGNyZWF0ZUNhbnZhcygyNTYsIDI1Nik7XG4gIGN0eC5maWxsU3R5bGUgPSAnI2I5N2U0OCc7XG4gIGN0eC5maWxsUmVjdCgwLCAwLCAyNTYsIDI1Nik7XG5cbiAgLy8gSG9yaXpvbnRhbCBwbGFua3Mgd2l0aCB3b29kIGdyYWluXG4gIGNvbnN0IHBsYW5rSCA9IDY0O1xuICBjb25zdCB0b25lcyA9IFsnI2M1OGI1MicsICcjYjM3NTNmJywgJyNiZTgyNGEnLCAnI2FiNmYzYiddO1xuICBmb3IgKGxldCBwID0gMDsgcCA8IDQ7IHArKykge1xuICAgIGNvbnN0IHkwID0gcCAqIHBsYW5rSDtcbiAgICBjdHguZmlsbFN0eWxlID0gdG9uZXNbcF07XG4gICAgY3R4LmZpbGxSZWN0KDAsIHkwLCAyNTYsIHBsYW5rSCk7XG5cbiAgICAvLyBHcmFpbiBsaW5lc1xuICAgIGZvciAobGV0IGcgPSAwOyBnIDwgMTg7IGcrKykge1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZyAlIDIgPT09IDAgPyAncmdiYSg4NCwgNDYsIDE4LCAwLjIyKScgOiAncmdiYSgyNDUsIDIwNiwgMTUyLCAwLjE4KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY29uc3QgZ3kgPSB5MCArIDMgKyAoZyAvIDE4KSAqIChwbGFua0ggLSA2KTtcbiAgICAgIGN0eC5tb3ZlVG8oMCwgZ3kpO1xuICAgICAgZm9yIChsZXQgeCA9IDA7IHggPD0gMjU2OyB4ICs9IDMyKSB7XG4gICAgICAgIGN0eC5saW5lVG8oeCwgZ3kgKyBNYXRoLnNpbih4ICogMC4wNCArIHAgKiAyLjEgKyBnKSAqIDIuMik7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gUGxhbmsgc2VhbVxuICAgIGN0eC5maWxsU3R5bGUgPSAnIzVlMzcxYSc7XG4gICAgY3R4LmZpbGxSZWN0KDAsIHkwICsgcGxhbmtIIC0gMywgMjU2LCAzKTtcblxuICAgIC8vIE5haWwgcml2ZXRzXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjMzM0ZDM5JztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYygxNCwgeTAgKyAxNCwgMy4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYygxNCwgeTAgKyBwbGFua0ggLSAxNiwgMy4yLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LmFyYygyNDIsIHkwICsgMTQsIDMuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5hcmMoMjQyLCB5MCArIHBsYW5rSCAtIDE2LCAzLjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoYyk7XG4gIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIHRleC53cmFwUyA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICB0ZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgcmV0dXJuIHRleDtcbn1cblxuZnVuY3Rpb24gbWFrZUJhcmtUZXh0dXJlKCk6IFRIUkVFLkNhbnZhc1RleHR1cmUge1xuICBjb25zdCBbYywgY3R4XSA9IGNyZWF0ZUNhbnZhcygxMjgsIDEyOCk7XG4gIGN0eC5maWxsU3R5bGUgPSAnIzZjNDkyYic7XG4gIGN0eC5maWxsUmVjdCgwLCAwLCAxMjgsIDEyOCk7XG4gIGZvciAobGV0IHggPSAwOyB4IDwgMTI4OyB4ICs9IDYpIHtcbiAgICBjdHguZmlsbFN0eWxlID0geCAlIDEyID09PSAwID8gJyM1NDM2MWQnIDogJyM3ZDU2MzQnO1xuICAgIGN0eC5maWxsUmVjdCh4LCAwLCA0LCAxMjgpO1xuICB9XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDA7IGkrKykge1xuICAgIGN0eC5maWxsU3R5bGUgPSBpICUgMyA9PT0gMCA/ICcjNDIyODE0JyA6ICcjOGI2MzNmJztcbiAgICBjdHguZmlsbFJlY3QoKGkgKiAyOSkgJSAxMjQsIChpICogNDcpICUgMTE4LCA0LCAxNCk7XG4gIH1cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoYyk7XG4gIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIHRleC53cmFwUyA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICB0ZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgcmV0dXJuIHRleDtcbn1cblxuZnVuY3Rpb24gbWFrZVN0dW1wVG9wVGV4dHVyZSgpOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgY29uc3QgW2MsIGN0eF0gPSBjcmVhdGVDYW52YXMoMjU2LCAyNTYpO1xuICBjdHguZmlsbFN0eWxlID0gJyNkZmJkODcnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgMjU2LCAyNTYpO1xuICBjb25zdCBjeCA9IDEyODtcbiAgY29uc3QgY3kgPSAxMjg7XG4gIGZvciAobGV0IHIgPSAxMjA7IHIgPiA4OyByIC09IDExKSB7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5LCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gciAlIDIyID09PSAwID8gJyNhODdjNGEnIDogJyNjNDliNjYnO1xuICAgIGN0eC5saW5lV2lkdGggPSAzLjU7XG4gICAgY3R4LnN0cm9rZSgpO1xuICB9XG4gIC8vIEJhcmsgcmltXG4gIGN0eC5iZWdpblBhdGgoKTtcbiAgY3R4LmFyYyhjeCwgY3ksIDEyMiwgMCwgTWF0aC5QSSAqIDIpO1xuICBjdHguc3Ryb2tlU3R5bGUgPSAnIzVjM2MyMCc7XG4gIGN0eC5saW5lV2lkdGggPSAxNDtcbiAgY3R4LnN0cm9rZSgpO1xuXG4gIGNvbnN0IHRleCA9IG5ldyBUSFJFRS5DYW52YXNUZXh0dXJlKGMpO1xuICB0ZXguY29sb3JTcGFjZSA9IFRIUkVFLlNSR0JDb2xvclNwYWNlO1xuICByZXR1cm4gdGV4O1xufVxuXG5mdW5jdGlvbiBtYWtlRm9yZXN0R3JvdW5kVGV4dHVyZSgpOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgY29uc3QgW2MsIGN0eF0gPSBjcmVhdGVDYW52YXMoNTEyLCA1MTIpO1xuICBjdHguZmlsbFN0eWxlID0gJyM1ZWE4NDQnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgNTEyLCA1MTIpO1xuXG4gIC8vIFNvZnQgc3VubGl0IGRhcHBsZWQgcGF0Y2hlcyAoXHU2NzI4XHU2RjBGXHUzMDhDXHU2NUU1KVxuICBmb3IgKGxldCBpID0gMDsgaSA8IDk1OyBpKyspIHtcbiAgICBjb25zdCB4ID0gKGkgKiA3MykgJSA1MTI7XG4gICAgY29uc3QgeSA9IChpICogMTM3KSAlIDUxMjtcbiAgICBjb25zdCByID0gMTggKyAoaSAlIDUpICogMTE7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGkgJSAzID09PSAwID8gJ3JnYmEoMTY0LCAyMjQsIDk2LCAwLjI4KScgOiAncmdiYSg1MiwgMTE4LCA0NCwgMC4yMiknO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHguYXJjKHgsIHksIHIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICBjdHguZmlsbCgpO1xuICB9XG5cbiAgLy8gQ3Jpc3Agdm94ZWwtaXNoIGdyYXNzIGJsYWRlcyBhbmQgd2lsZGZsb3dlciBmbGVja3NcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCA0MjA7IGkrKykge1xuICAgIGNvbnN0IHggPSAoaSAqIDk3KSAlIDUwODtcbiAgICBjb25zdCB5ID0gKGkgKiAxOTMpICUgNTA4O1xuICAgIGN0eC5maWxsU3R5bGUgPSBpICUgMiA9PT0gMCA/ICcjNzRiZDRmJyA6ICcjNGE4ZjM4JztcbiAgICBjdHguZmlsbFJlY3QoeCwgeSwgNiwgNik7XG4gIH1cbiAgY29uc3QgZmxvd2VyQ29sb3JzID0gWycjZmZmOGQ2JywgJyNmZmU0NWUnLCAnI2ZmOWVjMicsICcjYjhmMmZmJ107XG4gIGZvciAobGV0IGkgPSAwOyBpIDwgNDg7IGkrKykge1xuICAgIGNvbnN0IHggPSAoaSAqIDE1MSkgJSA1MDQ7XG4gICAgY29uc3QgeSA9IChpICogMjM5KSAlIDUwNDtcbiAgICBjdHguZmlsbFN0eWxlID0gZmxvd2VyQ29sb3JzW2kgJSBmbG93ZXJDb2xvcnMubGVuZ3RoXTtcbiAgICBjdHguZmlsbFJlY3QoeCwgeSwgNSwgNSk7XG4gIH1cblxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjKTtcbiAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgdGV4LndyYXBTID0gVEhSRUUuUmVwZWF0V3JhcHBpbmc7XG4gIHRleC53cmFwVCA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICAvLyBTY2FsZWQgMS40eCB0byBtYXRjaCB0aGUgMS40eCBleHBhbmRlZCBiYXR0bGVmaWVsZFxuICB0ZXgucmVwZWF0LnNldCgyNSwgMjUpO1xuICByZXR1cm4gdGV4O1xufVxuXG5mdW5jdGlvbiBtYWtlSGF6YXJkTWV0YWxUZXh0dXJlKCk6IFRIUkVFLkNhbnZhc1RleHR1cmUge1xuICBjb25zdCBbYywgY3R4XSA9IGNyZWF0ZUNhbnZhcygyNTYsIDI1Nik7XG4gIGN0eC5maWxsU3R5bGUgPSAnI2U1YTkxMCc7XG4gIGN0eC5maWxsUmVjdCgwLCAwLCAyNTYsIDI1Nik7XG4gIGN0eC5maWxsU3R5bGUgPSAnIzI0MjQyNCc7XG4gIGZvciAobGV0IGkgPSAtMjU2OyBpIDwgNTEyOyBpICs9IDQ4KSB7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oaSwgMCk7XG4gICAgY3R4LmxpbmVUbyhpICsgMjQsIDApO1xuICAgIGN0eC5saW5lVG8oaSAtIDEyMCwgMjU2KTtcbiAgICBjdHgubGluZVRvKGkgLSAxNDQsIDI1Nik7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIGN0eC5maWxsKCk7XG4gIH1cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoYyk7XG4gIHRleC5jb2xvclNwYWNlID0gVEhSRUUuU1JHQkNvbG9yU3BhY2U7XG4gIHRleC53cmFwUyA9IFRIUkVFLlJlcGVhdFdyYXBwaW5nO1xuICB0ZXgud3JhcFQgPSBUSFJFRS5SZXBlYXRXcmFwcGluZztcbiAgcmV0dXJuIHRleDtcbn1cblxuZnVuY3Rpb24gbWFrZUJvc3NTaWduVGV4dHVyZSgpOiBUSFJFRS5DYW52YXNUZXh0dXJlIHtcbiAgY29uc3QgW2MsIGN0eF0gPSBjcmVhdGVDYW52YXMoNTEyLCAxMjgpO1xuICBjdHguZmlsbFN0eWxlID0gJyNmZmZkZjAnO1xuICBjdHguZmlsbFJlY3QoMCwgMCwgNTEyLCAxMjgpO1xuICBjdHguc3Ryb2tlU3R5bGUgPSAnI2Q5MzIyMyc7XG4gIGN0eC5saW5lV2lkdGggPSAxMDtcbiAgY3R4LnN0cm9rZVJlY3QoOCwgOCwgNDk2LCAxMTIpO1xuXG4gIC8vIEhhemFyZCBiYXIgdG9wICYgYm90dG9tXG4gIGN0eC5maWxsU3R5bGUgPSAnI2YyYjcwNSc7XG4gIGN0eC5maWxsUmVjdCgxNCwgMTQsIDQ4NCwgMTQpO1xuICBjdHguZmlsbFJlY3QoMTQsIDEwMCwgNDg0LCAxNCk7XG5cbiAgY3R4LmZpbGxTdHlsZSA9ICcjMWIxYjFiJztcbiAgY3R4LmZvbnQgPSAnOTAwIDQ0cHggXCJIaXJhZ2lubyBLYWt1IEdvdGhpYyBQcm9OXCIsIFwiWXUgR290aGljXCIsIFwiTWVpcnlvXCIsIHNhbnMtc2VyaWYnO1xuICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgY3R4LmZpbGxUZXh0KCdcdTY4RUVcdTY3OTdcdTk1OEJcdTc2N0FcdTY4MkFcdTVGMEZcdTRGMUFcdTc5M0UnLCAyNTYsIDY1KTtcblxuICBjb25zdCB0ZXggPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjKTtcbiAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgcmV0dXJuIHRleDtcbn1cblxuLyoqXG4gKiBTdHJpcHMgYW55IG9wYXF1ZSB3aGl0ZS9uZWFyLXdoaXRlIGJhY2tncm91bmQgY29ubmVjdGVkIHRvIHRoZSBvdXRlciBwZXJpbWV0ZXJcbiAqIHZpYSBmbG9vZC1maWxsLCB3aGlsZSBwcmVzZXJ2aW5nIGludGVyaW9yIHdoaXRlIHBpeGVscyAoY2xvdGhlcywgY29sbGFyLCBleWVzKS5cbiAqIElmIHRoZSBpbWFnZSBhbHJlYWR5IGhhcyBuYXRpdmUgdHJhbnNwYXJlbmN5IGFsb25nIHRoZSBlZGdlcywgbmF0aXZlIGFscGhhIGlzIHByZXNlcnZlZC5cbiAqL1xuZnVuY3Rpb24gc3RyaXBFZGdlQ29ubmVjdGVkV2hpdGVCYWNrZ3JvdW5kKGltZzogSFRNTEltYWdlRWxlbWVudCk6IFRIUkVFLkNhbnZhc1RleHR1cmUge1xuICBjb25zdCB3ID0gaW1nLm5hdHVyYWxXaWR0aCB8fCBpbWcud2lkdGggfHwgNTEyO1xuICBjb25zdCBoID0gaW1nLm5hdHVyYWxIZWlnaHQgfHwgaW1nLmhlaWdodCB8fCA1MTI7XG4gIGNvbnN0IFtjYW52YXMsIGN0eF0gPSBjcmVhdGVDYW52YXModywgaCk7XG4gIGN0eC5jbGVhclJlY3QoMCwgMCwgdywgaCk7XG4gIGN0eC5kcmF3SW1hZ2UoaW1nLCAwLCAwLCB3LCBoKTtcblxuICBjb25zdCBpbWdEYXRhID0gY3R4LmdldEltYWdlRGF0YSgwLCAwLCB3LCBoKTtcbiAgY29uc3QgZGF0YSA9IGltZ0RhdGEuZGF0YTtcblxuICAvLyBDaGVjayBpZiBhbnkgcGVyaW1ldGVyIHBpeGVscyBhcmUgb3BhcXVlIG5lYXItd2hpdGU7IG9ubHkgZmxvb2QtZmlsbCBpZiBuZWVkZWRcbiAgY29uc3QgaXNOZWFyV2hpdGVPcGFxdWUgPSAoaWR4OiBudW1iZXIpOiBib29sZWFuID0+IHtcbiAgICBjb25zdCBhID0gZGF0YVtpZHggKyAzXTtcbiAgICBpZiAoYSA8IDIwMCkgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHIgPSBkYXRhW2lkeF07XG4gICAgY29uc3QgZyA9IGRhdGFbaWR4ICsgMV07XG4gICAgY29uc3QgYiA9IGRhdGFbaWR4ICsgMl07XG4gICAgcmV0dXJuIHIgPj0gMjM1ICYmIGcgPj0gMjM1ICYmIGIgPj0gMjM1ICYmIE1hdGgubWF4KHIsIGcsIGIpIC0gTWF0aC5taW4ociwgZywgYikgPD0gMTg7XG4gIH07XG5cbiAgY29uc3QgdmlzaXRlZCA9IG5ldyBVaW50OEFycmF5KHcgKiBoKTtcbiAgY29uc3QgcXVldWUgPSBuZXcgSW50MzJBcnJheSh3ICogaCk7XG4gIGxldCBoZWFkID0gMDtcbiAgbGV0IHRhaWwgPSAwO1xuXG4gIGNvbnN0IGVucXVldWVJZkJnID0gKHg6IG51bWJlciwgeTogbnVtYmVyKSA9PiB7XG4gICAgY29uc3QgcCA9IHkgKiB3ICsgeDtcbiAgICBpZiAodmlzaXRlZFtwXSkgcmV0dXJuO1xuICAgIGlmIChpc05lYXJXaGl0ZU9wYXF1ZShwICogNCkpIHtcbiAgICAgIHZpc2l0ZWRbcF0gPSAxO1xuICAgICAgcXVldWVbdGFpbCsrXSA9IHA7XG4gICAgfVxuICB9O1xuXG4gIGZvciAobGV0IHggPSAwOyB4IDwgdzsgeCsrKSB7XG4gICAgZW5xdWV1ZUlmQmcoeCwgMCk7XG4gICAgZW5xdWV1ZUlmQmcoeCwgaCAtIDEpO1xuICB9XG4gIGZvciAobGV0IHkgPSAxOyB5IDwgaCAtIDE7IHkrKykge1xuICAgIGVucXVldWVJZkJnKDAsIHkpO1xuICAgIGVucXVldWVJZkJnKHcgLSAxLCB5KTtcbiAgfVxuXG4gIGlmICh0YWlsID4gMCkge1xuICAgIHdoaWxlIChoZWFkIDwgdGFpbCkge1xuICAgICAgY29uc3QgcCA9IHF1ZXVlW2hlYWQrK107XG4gICAgICBjb25zdCBpZHggPSBwICogNDtcbiAgICAgIGRhdGFbaWR4ICsgM10gPSAwO1xuXG4gICAgICBjb25zdCB4ID0gcCAlIHc7XG4gICAgICBjb25zdCB5ID0gKHAgLSB4KSAvIHc7XG4gICAgICBpZiAoeCA+IDApIGVucXVldWVJZkJnKHggLSAxLCB5KTtcbiAgICAgIGlmICh4ICsgMSA8IHcpIGVucXVldWVJZkJnKHggKyAxLCB5KTtcbiAgICAgIGlmICh5ID4gMCkgZW5xdWV1ZUlmQmcoeCwgeSAtIDEpO1xuICAgICAgaWYgKHkgKyAxIDwgaCkgZW5xdWV1ZUlmQmcoeCwgeSArIDEpO1xuICAgIH1cbiAgICBjdHgucHV0SW1hZ2VEYXRhKGltZ0RhdGEsIDAsIDApO1xuICB9XG5cbiAgY29uc3QgdGV4ID0gbmV3IFRIUkVFLkNhbnZhc1RleHR1cmUoY2FudmFzKTtcbiAgdGV4LmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgdGV4LmFuaXNvdHJvcHkgPSA0O1xuICB0ZXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICByZXR1cm4gdGV4O1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gY3JlYXRlR2FtZVRleHR1cmVzKCk6IFByb21pc2U8R2FtZVRleHR1cmVzPiB7XG4gIGNvbnN0IG1vZURlY2FsID0gYXdhaXQgbmV3IFByb21pc2U8VEhSRUUuVGV4dHVyZT4oKHJlc29sdmUpID0+IHtcbiAgICBjb25zdCBpbWcgPSBuZXcgSW1hZ2UoKTtcbiAgICBpbWcub25sb2FkID0gKCkgPT4ge1xuICAgICAgcmVzb2x2ZShzdHJpcEVkZ2VDb25uZWN0ZWRXaGl0ZUJhY2tncm91bmQoaW1nKSk7XG4gICAgfTtcbiAgICBpbWcub25lcnJvciA9ICgpID0+IHtcbiAgICAgIGNvbnN0IFtjLCBjdHhdID0gY3JlYXRlQ2FudmFzKDEyOCwgMTI4KTtcbiAgICAgIGN0eC5jbGVhclJlY3QoMCwgMCwgMTI4LCAxMjgpO1xuICAgICAgY29uc3QgZmFsbGJhY2sgPSBuZXcgVEhSRUUuQ2FudmFzVGV4dHVyZShjKTtcbiAgICAgIGZhbGxiYWNrLmNvbG9yU3BhY2UgPSBUSFJFRS5TUkdCQ29sb3JTcGFjZTtcbiAgICAgIHJlc29sdmUoZmFsbGJhY2spO1xuICAgIH07XG4gICAgaW1nLnNyYyA9ICdhc3NldHMvbW9lX2RlY2FsLnBuZyc7XG4gIH0pO1xuXG4gIHJldHVybiB7XG4gICAgd29vZFBsYW5rOiBtYWtlV29vZFBsYW5rVGV4dHVyZSgpLFxuICAgIGJhcms6IG1ha2VCYXJrVGV4dHVyZSgpLFxuICAgIHN0dW1wVG9wOiBtYWtlU3R1bXBUb3BUZXh0dXJlKCksXG4gICAgZm9yZXN0R3JvdW5kOiBtYWtlRm9yZXN0R3JvdW5kVGV4dHVyZSgpLFxuICAgIGhhemFyZE1ldGFsOiBtYWtlSGF6YXJkTWV0YWxUZXh0dXJlKCksXG4gICAgYm9zc1NpZ246IG1ha2VCb3NzU2lnblRleHR1cmUoKSxcbiAgICBtb2VEZWNhbCxcbiAgfTtcbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSB7IEdhbWVUZXh0dXJlcyB9IGZyb20gJy4vdGV4dHVyZXMnO1xuXG5pbnRlcmZhY2UgRGVicmlzVm94ZWwge1xuICBhY3RpdmU6IGJvb2xlYW47XG4gIHBvczogVEhSRUUuVmVjdG9yMztcbiAgdmVsOiBUSFJFRS5WZWN0b3IzO1xuICByb3Q6IFRIUkVFLkV1bGVyO1xuICBhbmdWZWw6IFRIUkVFLlZlY3RvcjM7XG4gIHNpemU6IG51bWJlcjtcbiAgYWdlOiBudW1iZXI7XG4gIG1heEFnZTogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgUm9sbGluZ0xvZyB7XG4gIGFjdGl2ZTogYm9vbGVhbjtcbiAgcG9zOiBUSFJFRS5WZWN0b3IzO1xuICB2ZWw6IFRIUkVFLlZlY3RvcjM7XG4gIHlhdzogbnVtYmVyO1xuICByb2xsQW5nbGU6IG51bWJlcjtcbiAgcmFkaXVzOiBudW1iZXI7XG4gIGxlbmd0aDogbnVtYmVyO1xuICBhZ2U6IG51bWJlcjtcbiAgbWF4QWdlOiBudW1iZXI7XG59XG5cbmludGVyZmFjZSBTaG9ja3dhdmVSaW5nIHtcbiAgbWVzaDogVEhSRUUuTWVzaDtcbiAgbWF0OiBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbDtcbiAgYWN0aXZlOiBib29sZWFuO1xuICBhZ2U6IG51bWJlcjtcbiAgbWF4QWdlOiBudW1iZXI7XG4gIG1heFNjYWxlOiBudW1iZXI7XG59XG5cbmNvbnN0IE1BWF9ERUJSSVMgPSA5NjA7XG5jb25zdCBNQVhfTE9HUyA9IDY0O1xuY29uc3QgTUFYX1JJTkdTID0gMTY7XG5cbmV4cG9ydCBjbGFzcyBWb3hlbERlc3RydWN0aW9uU3lzdGVtIHtcbiAgcHVibGljIHJlYWRvbmx5IGRlYnJpc01lc2g6IFRIUkVFLkluc3RhbmNlZE1lc2g7XG4gIHB1YmxpYyByZWFkb25seSBsb2dNZXNoOiBUSFJFRS5JbnN0YW5jZWRNZXNoO1xuICBwdWJsaWMgcmVhZG9ubHkgcmluZ0dyb3VwOiBUSFJFRS5Hcm91cDtcblxuICBwcml2YXRlIGRlYnJpczogRGVicmlzVm94ZWxbXSA9IFtdO1xuICBwcml2YXRlIGRlYnJpc0N1cnNvciA9IDA7XG4gIHByaXZhdGUgbG9nczogUm9sbGluZ0xvZ1tdID0gW107XG4gIHByaXZhdGUgbG9nQ3Vyc29yID0gMDtcbiAgcHJpdmF0ZSByaW5nczogU2hvY2t3YXZlUmluZ1tdID0gW107XG5cbiAgcHJpdmF0ZSBkdW1teSA9IG5ldyBUSFJFRS5PYmplY3QzRCgpO1xuICBwcml2YXRlIHplcm9NYXRyaXggPSBuZXcgVEhSRUUuTWF0cml4NCgpLm1ha2VTY2FsZSgwLCAwLCAwKTtcbiAgcHJpdmF0ZSB0bXBDb2xvciA9IG5ldyBUSFJFRS5Db2xvcigpO1xuXG4gIGNvbnN0cnVjdG9yKHNjZW5lOiBUSFJFRS5TY2VuZSwgdGV4dHVyZXM6IEdhbWVUZXh0dXJlcykge1xuICAgIC8vIDEuIFBvb2xlZCBib3VuY2luZyB2b3hlbCBkZWJyaXMgKDEgZHJhdyBjYWxsISlcbiAgICBjb25zdCBib3hHZW8gPSBuZXcgVEhSRUUuQm94R2VvbWV0cnkoMSwgMSwgMSk7XG4gICAgY29uc3QgYm94TWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBjb2xvcjogMHhmZmZmZmYgfSk7XG4gICAgdGhpcy5kZWJyaXNNZXNoID0gbmV3IFRIUkVFLkluc3RhbmNlZE1lc2goYm94R2VvLCBib3hNYXQsIE1BWF9ERUJSSVMpO1xuICAgIHRoaXMuZGVicmlzTWVzaC5pbnN0YW5jZU1hdHJpeC5zZXRVc2FnZShUSFJFRS5EeW5hbWljRHJhd1VzYWdlKTtcbiAgICB0aGlzLmRlYnJpc01lc2guZnJ1c3R1bUN1bGxlZCA9IGZhbHNlO1xuICAgIHRoaXMuZGVicmlzTWVzaC5jYXN0U2hhZG93ID0gZmFsc2U7XG4gICAgdGhpcy5kZWJyaXNNZXNoLnJlY2VpdmVTaGFkb3cgPSBmYWxzZTtcblxuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTUFYX0RFQlJJUzsgaSsrKSB7XG4gICAgICB0aGlzLmRlYnJpcy5wdXNoKHtcbiAgICAgICAgYWN0aXZlOiBmYWxzZSxcbiAgICAgICAgcG9zOiBuZXcgVEhSRUUuVmVjdG9yMygpLFxuICAgICAgICB2ZWw6IG5ldyBUSFJFRS5WZWN0b3IzKCksXG4gICAgICAgIHJvdDogbmV3IFRIUkVFLkV1bGVyKCksXG4gICAgICAgIGFuZ1ZlbDogbmV3IFRIUkVFLlZlY3RvcjMoKSxcbiAgICAgICAgc2l6ZTogMC41LFxuICAgICAgICBhZ2U6IDAsXG4gICAgICAgIG1heEFnZTogMixcbiAgICAgIH0pO1xuICAgICAgdGhpcy5kZWJyaXNNZXNoLnNldE1hdHJpeEF0KGksIHRoaXMuemVyb01hdHJpeCk7XG4gICAgICB0aGlzLmRlYnJpc01lc2guc2V0Q29sb3JBdChpLCB0aGlzLnRtcENvbG9yLnNldEhleCgweGZmZmZmZikpO1xuICAgIH1cbiAgICB0aGlzLmRlYnJpc01lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIGlmICh0aGlzLmRlYnJpc01lc2guaW5zdGFuY2VDb2xvcikgdGhpcy5kZWJyaXNNZXNoLmluc3RhbmNlQ29sb3IubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHNjZW5lLmFkZCh0aGlzLmRlYnJpc01lc2gpO1xuXG4gICAgLy8gMi4gUG9vbGVkIHJvbGxpbmcgYmFyayBsb2dzICgxIGRyYXcgY2FsbCEpXG4gICAgY29uc3QgbG9nR2VvID0gbmV3IFRIUkVFLkN5bGluZGVyR2VvbWV0cnkoMC40NSwgMC40OCwgMi42LCA4KTtcbiAgICBsb2dHZW8ucm90YXRlWihNYXRoLlBJIC8gMik7IC8vIEFsaWduIGxvZyBhbG9uZyBYIHNvIHJvdGF0aW5nIGFyb3VuZCBYIHJvbGxzIGl0XG4gICAgY29uc3QgbG9nTWF0ID0gbmV3IFRIUkVFLk1lc2hMYW1iZXJ0TWF0ZXJpYWwoeyBtYXA6IHRleHR1cmVzLmJhcmsgfSk7XG4gICAgdGhpcy5sb2dNZXNoID0gbmV3IFRIUkVFLkluc3RhbmNlZE1lc2gobG9nR2VvLCBsb2dNYXQsIE1BWF9MT0dTKTtcbiAgICB0aGlzLmxvZ01lc2guaW5zdGFuY2VNYXRyaXguc2V0VXNhZ2UoVEhSRUUuRHluYW1pY0RyYXdVc2FnZSk7XG4gICAgdGhpcy5sb2dNZXNoLmZydXN0dW1DdWxsZWQgPSBmYWxzZTtcbiAgICB0aGlzLmxvZ01lc2guY2FzdFNoYWRvdyA9IHRydWU7XG4gICAgdGhpcy5sb2dNZXNoLnJlY2VpdmVTaGFkb3cgPSB0cnVlO1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBNQVhfTE9HUzsgaSsrKSB7XG4gICAgICB0aGlzLmxvZ3MucHVzaCh7XG4gICAgICAgIGFjdGl2ZTogZmFsc2UsXG4gICAgICAgIHBvczogbmV3IFRIUkVFLlZlY3RvcjMoKSxcbiAgICAgICAgdmVsOiBuZXcgVEhSRUUuVmVjdG9yMygpLFxuICAgICAgICB5YXc6IDAsXG4gICAgICAgIHJvbGxBbmdsZTogMCxcbiAgICAgICAgcmFkaXVzOiAwLjQ1LFxuICAgICAgICBsZW5ndGg6IDIuNixcbiAgICAgICAgYWdlOiAwLFxuICAgICAgICBtYXhBZ2U6IDcsXG4gICAgICB9KTtcbiAgICAgIHRoaXMubG9nTWVzaC5zZXRNYXRyaXhBdChpLCB0aGlzLnplcm9NYXRyaXgpO1xuICAgIH1cbiAgICB0aGlzLmxvZ01lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuICAgIHNjZW5lLmFkZCh0aGlzLmxvZ01lc2gpO1xuXG4gICAgLy8gMy4gUG9vbGVkIGV4cGxvc2lvbiBzaG9ja3dhdmUgcmluZ3NcbiAgICB0aGlzLnJpbmdHcm91cCA9IG5ldyBUSFJFRS5Hcm91cCgpO1xuICAgIGNvbnN0IHJpbmdHZW8gPSBuZXcgVEhSRUUuUmluZ0dlb21ldHJ5KDAuNjUsIDEuMCwgMjQpO1xuICAgIHJpbmdHZW8ucm90YXRlWCgtTWF0aC5QSSAvIDIpO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgTUFYX1JJTkdTOyBpKyspIHtcbiAgICAgIGNvbnN0IG1hdCA9IG5ldyBUSFJFRS5NZXNoQmFzaWNNYXRlcmlhbCh7XG4gICAgICAgIGNvbG9yOiAweGZmZDE1YyxcbiAgICAgICAgdHJhbnNwYXJlbnQ6IHRydWUsXG4gICAgICAgIG9wYWNpdHk6IDAsXG4gICAgICAgIHNpZGU6IFRIUkVFLkRvdWJsZVNpZGUsXG4gICAgICAgIGRlcHRoV3JpdGU6IGZhbHNlLFxuICAgICAgfSk7XG4gICAgICBjb25zdCBtZXNoID0gbmV3IFRIUkVFLk1lc2gocmluZ0dlbywgbWF0KTtcbiAgICAgIG1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgICAgdGhpcy5yaW5nR3JvdXAuYWRkKG1lc2gpO1xuICAgICAgdGhpcy5yaW5ncy5wdXNoKHsgbWVzaCwgbWF0LCBhY3RpdmU6IGZhbHNlLCBhZ2U6IDAsIG1heEFnZTogMC40LCBtYXhTY2FsZTogNiB9KTtcbiAgICB9XG4gICAgc2NlbmUuYWRkKHRoaXMucmluZ0dyb3VwKTtcbiAgfVxuXG4gIHB1YmxpYyBzcGF3blZveGVsKFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgejogbnVtYmVyLFxuICAgIGNvbG9ySGV4OiBudW1iZXIsXG4gICAgc2l6ZTogbnVtYmVyLFxuICAgIGJ1cnN0T3JpZ2luPzogVEhSRUUuVmVjdG9yMyxcbiAgICBzcGVlZFNjYWxlID0gMSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgaWR4ID0gdGhpcy5kZWJyaXNDdXJzb3I7XG4gICAgdGhpcy5kZWJyaXNDdXJzb3IgPSAodGhpcy5kZWJyaXNDdXJzb3IgKyAxKSAlIE1BWF9ERUJSSVM7XG4gICAgY29uc3QgZCA9IHRoaXMuZGVicmlzW2lkeF07XG4gICAgZC5hY3RpdmUgPSB0cnVlO1xuICAgIGQucG9zLnNldCh4LCBNYXRoLm1heChzaXplICogMC41LCB5KSwgeik7XG4gICAgZC5zaXplID0gc2l6ZTtcbiAgICBkLmFnZSA9IDA7XG4gICAgZC5tYXhBZ2UgPSAxLjQ1ICsgTWF0aC5yYW5kb20oKSAqIDEuMTU7XG5cbiAgICBsZXQgZHggPSAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAyO1xuICAgIGxldCBkeiA9IChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDI7XG4gICAgaWYgKGJ1cnN0T3JpZ2luKSB7XG4gICAgICBkeCA9IHggLSBidXJzdE9yaWdpbi54ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS40O1xuICAgICAgZHogPSB6IC0gYnVyc3RPcmlnaW4ueiArIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDEuNDtcbiAgICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3QoZHgsIGR6KSB8fCAxO1xuICAgICAgZHggLz0gbGVuO1xuICAgICAgZHogLz0gbGVuO1xuICAgIH1cblxuICAgIGNvbnN0IGhvcml6ID0gKDQuNSArIE1hdGgucmFuZG9tKCkgKiA5LjUpICogc3BlZWRTY2FsZTtcbiAgICBjb25zdCB1cCA9ICg1LjUgKyBNYXRoLnJhbmRvbSgpICogOS41KSAqIHNwZWVkU2NhbGU7XG4gICAgZC52ZWwuc2V0KGR4ICogaG9yaXosIHVwLCBkeiAqIGhvcml6KTtcbiAgICBkLnJvdC5zZXQoTWF0aC5yYW5kb20oKSAqIDYsIE1hdGgucmFuZG9tKCkgKiA2LCBNYXRoLnJhbmRvbSgpICogNik7XG4gICAgZC5hbmdWZWwuc2V0KFxuICAgICAgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMTQsXG4gICAgICAoTWF0aC5yYW5kb20oKSAtIDAuNSkgKiAxNCxcbiAgICAgIChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDE0LFxuICAgICk7XG5cbiAgICB0aGlzLmRlYnJpc01lc2guc2V0Q29sb3JBdChpZHgsIHRoaXMudG1wQ29sb3Iuc2V0SGV4KGNvbG9ySGV4KSk7XG4gICAgaWYgKHRoaXMuZGVicmlzTWVzaC5pbnN0YW5jZUNvbG9yKSB0aGlzLmRlYnJpc01lc2guaW5zdGFuY2VDb2xvci5uZWVkc1VwZGF0ZSA9IHRydWU7XG4gIH1cblxuICBwdWJsaWMgc3Bhd25CdXJzdChcbiAgICBvcmlnaW46IFRIUkVFLlZlY3RvcjMsXG4gICAgY29sb3JzOiBudW1iZXJbXSxcbiAgICBjb3VudDogbnVtYmVyLFxuICAgIHNpemVSYW5nZTogW251bWJlciwgbnVtYmVyXSA9IFswLjM1LCAwLjcyXSxcbiAgICBzcGVlZFNjYWxlID0gMSxcbiAgKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBjb2wgPSBjb2xvcnNbaSAlIGNvbG9ycy5sZW5ndGhdO1xuICAgICAgY29uc3Qgc3ogPSBzaXplUmFuZ2VbMF0gKyBNYXRoLnJhbmRvbSgpICogKHNpemVSYW5nZVsxXSAtIHNpemVSYW5nZVswXSk7XG4gICAgICB0aGlzLnNwYXduVm94ZWwoXG4gICAgICAgIG9yaWdpbi54ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS40LFxuICAgICAgICBvcmlnaW4ueSArIE1hdGgucmFuZG9tKCkgKiAxLjIsXG4gICAgICAgIG9yaWdpbi56ICsgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogMS40LFxuICAgICAgICBjb2wsXG4gICAgICAgIHN6LFxuICAgICAgICBvcmlnaW4sXG4gICAgICAgIHNwZWVkU2NhbGUsXG4gICAgICApO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyBzcGF3blJvbGxpbmdMb2coXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB6OiBudW1iZXIsXG4gICAgcHVzaERpclg6IG51bWJlcixcbiAgICBwdXNoRGlyWjogbnVtYmVyLFxuICAgIHNjYWxlID0gMSxcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgaWR4ID0gdGhpcy5sb2dDdXJzb3I7XG4gICAgdGhpcy5sb2dDdXJzb3IgPSAodGhpcy5sb2dDdXJzb3IgKyAxKSAlIE1BWF9MT0dTO1xuICAgIGNvbnN0IGwgPSB0aGlzLmxvZ3NbaWR4XTtcbiAgICBsLmFjdGl2ZSA9IHRydWU7XG4gICAgbC5wb3Muc2V0KHgsIE1hdGgubWF4KDAuNiwgeSksIHopO1xuICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3QocHVzaERpclgsIHB1c2hEaXJaKSB8fCAxO1xuICAgIGNvbnN0IG54ID0gcHVzaERpclggLyBsZW47XG4gICAgY29uc3QgbnogPSBwdXNoRGlyWiAvIGxlbjtcbiAgICBjb25zdCBzcGQgPSA1LjUgKyBNYXRoLnJhbmRvbSgpICogNS4wO1xuICAgIGwudmVsLnNldChueCAqIHNwZCwgNC4wICsgTWF0aC5yYW5kb20oKSAqIDMuNSwgbnogKiBzcGQpO1xuICAgIC8vIE9yaWVudCBsb2cgcGVycGVuZGljdWxhciB0byB0cmF2ZWwgZGlyZWN0aW9uIHNvIGl0IHJvbGxzIG5hdHVyYWxseSFcbiAgICBsLnlhdyA9IE1hdGguYXRhbjIobngsIG56KTtcbiAgICBsLnJvbGxBbmdsZSA9IE1hdGgucmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICBsLnJhZGl1cyA9IDAuNDUgKiBzY2FsZTtcbiAgICBsLmxlbmd0aCA9IDEuMCAqIHNjYWxlO1xuICAgIGwuYWdlID0gMDtcbiAgICBsLm1heEFnZSA9IDUuNSArIE1hdGgucmFuZG9tKCkgKiAyLjU7XG4gIH1cblxuICBwdWJsaWMgc3Bhd25TaG9ja3dhdmUoeDogbnVtYmVyLCB5OiBudW1iZXIsIHo6IG51bWJlciwgbWF4U2NhbGU6IG51bWJlciwgY29sb3JIZXggPSAweGZmZDE1Yyk6IHZvaWQge1xuICAgIGNvbnN0IHNsb3QgPSB0aGlzLnJpbmdzLmZpbmQoKHIpID0+ICFyLmFjdGl2ZSkgPz8gdGhpcy5yaW5nc1swXTtcbiAgICBzbG90LmFjdGl2ZSA9IHRydWU7XG4gICAgc2xvdC5hZ2UgPSAwO1xuICAgIHNsb3QubWF4QWdlID0gMC4zNjtcbiAgICBzbG90Lm1heFNjYWxlID0gbWF4U2NhbGU7XG4gICAgc2xvdC5tYXQuY29sb3Iuc2V0SGV4KGNvbG9ySGV4KTtcbiAgICBzbG90Lm1hdC5vcGFjaXR5ID0gMC45MjtcbiAgICBzbG90Lm1lc2gucG9zaXRpb24uc2V0KHgsIE1hdGgubWF4KDAuMTgsIHkpLCB6KTtcbiAgICBzbG90Lm1lc2guc2NhbGUuc2V0KDAuNSwgMSwgMC41KTtcbiAgICBzbG90Lm1lc2gudmlzaWJsZSA9IHRydWU7XG4gIH1cblxuICBwdWJsaWMgY2xlYXJBbGwoKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBNQVhfREVCUklTOyBpKyspIHtcbiAgICAgIHRoaXMuZGVicmlzW2ldLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgdGhpcy5kZWJyaXNNZXNoLnNldE1hdHJpeEF0KGksIHRoaXMuemVyb01hdHJpeCk7XG4gICAgfVxuICAgIHRoaXMuZGVicmlzTWVzaC5pbnN0YW5jZU1hdHJpeC5uZWVkc1VwZGF0ZSA9IHRydWU7XG5cbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IE1BWF9MT0dTOyBpKyspIHtcbiAgICAgIHRoaXMubG9nc1tpXS5hY3RpdmUgPSBmYWxzZTtcbiAgICAgIHRoaXMubG9nTWVzaC5zZXRNYXRyaXhBdChpLCB0aGlzLnplcm9NYXRyaXgpO1xuICAgIH1cbiAgICB0aGlzLmxvZ01lc2guaW5zdGFuY2VNYXRyaXgubmVlZHNVcGRhdGUgPSB0cnVlO1xuXG4gICAgZm9yIChjb25zdCByIG9mIHRoaXMucmluZ3MpIHtcbiAgICAgIHIuYWN0aXZlID0gZmFsc2U7XG4gICAgICByLm1lc2gudmlzaWJsZSA9IGZhbHNlO1xuICAgIH1cbiAgfVxuXG4gIHB1YmxpYyB1cGRhdGUoZHQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGdyYXZpdHkgPSAyODtcbiAgICBsZXQgZGVicmlzRGlydHkgPSBmYWxzZTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IE1BWF9ERUJSSVM7IGkrKykge1xuICAgICAgY29uc3QgZCA9IHRoaXMuZGVicmlzW2ldO1xuICAgICAgaWYgKCFkLmFjdGl2ZSkgY29udGludWU7XG4gICAgICBkZWJyaXNEaXJ0eSA9IHRydWU7XG4gICAgICBkLmFnZSArPSBkdDtcbiAgICAgIGlmIChkLmFnZSA+PSBkLm1heEFnZSkge1xuICAgICAgICBkLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLmRlYnJpc01lc2guc2V0TWF0cml4QXQoaSwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGQudmVsLnkgLT0gZ3Jhdml0eSAqIGR0O1xuICAgICAgZC5wb3MuYWRkU2NhbGVkVmVjdG9yKGQudmVsLCBkdCk7XG5cbiAgICAgIGNvbnN0IGZsb29yWSA9IGQuc2l6ZSAqIDAuNTtcbiAgICAgIGlmIChkLnBvcy55IDwgZmxvb3JZKSB7XG4gICAgICAgIGQucG9zLnkgPSBmbG9vclk7XG4gICAgICAgIGlmIChNYXRoLmFicyhkLnZlbC55KSA+IDEuOCkge1xuICAgICAgICAgIGQudmVsLnkgPSAtZC52ZWwueSAqIDAuNDg7XG4gICAgICAgICAgZC52ZWwueCAqPSAwLjc2O1xuICAgICAgICAgIGQudmVsLnogKj0gMC43NjtcbiAgICAgICAgICBkLmFuZ1ZlbC5tdWx0aXBseVNjYWxhcigwLjgpO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIGQudmVsLnkgPSAwO1xuICAgICAgICAgIGQudmVsLnggKj0gTWF0aC5tYXgoMCwgMSAtIDYgKiBkdCk7XG4gICAgICAgICAgZC52ZWwueiAqPSBNYXRoLm1heCgwLCAxIC0gNiAqIGR0KTtcbiAgICAgICAgICBkLmFuZ1ZlbC5tdWx0aXBseVNjYWxhcihNYXRoLm1heCgwLCAxIC0gNiAqIGR0KSk7XG4gICAgICAgIH1cbiAgICAgIH1cblxuICAgICAgZC5yb3QueCArPSBkLmFuZ1ZlbC54ICogZHQ7XG4gICAgICBkLnJvdC55ICs9IGQuYW5nVmVsLnkgKiBkdDtcbiAgICAgIGQucm90LnogKz0gZC5hbmdWZWwueiAqIGR0O1xuXG4gICAgICBjb25zdCBmYWRlVCA9IE1hdGgubWF4KDAsIChkLmFnZSAtIGQubWF4QWdlICogMC42OCkgLyAoZC5tYXhBZ2UgKiAwLjMyKSk7XG4gICAgICBjb25zdCBzY2FsZSA9IGQuc2l6ZSAqICgxIC0gZmFkZVQpO1xuXG4gICAgICB0aGlzLmR1bW15LnBvc2l0aW9uLmNvcHkoZC5wb3MpO1xuICAgICAgdGhpcy5kdW1teS5yb3RhdGlvbi5jb3B5KGQucm90KTtcbiAgICAgIHRoaXMuZHVtbXkuc2NhbGUuc2V0KHNjYWxlLCBzY2FsZSwgc2NhbGUpO1xuICAgICAgdGhpcy5kdW1teS51cGRhdGVNYXRyaXgoKTtcbiAgICAgIHRoaXMuZGVicmlzTWVzaC5zZXRNYXRyaXhBdChpLCB0aGlzLmR1bW15Lm1hdHJpeCk7XG4gICAgfVxuICAgIGlmIChkZWJyaXNEaXJ0eSkgdGhpcy5kZWJyaXNNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcblxuICAgIGxldCBsb2dzRGlydHkgPSBmYWxzZTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IE1BWF9MT0dTOyBpKyspIHtcbiAgICAgIGNvbnN0IGwgPSB0aGlzLmxvZ3NbaV07XG4gICAgICBpZiAoIWwuYWN0aXZlKSBjb250aW51ZTtcbiAgICAgIGxvZ3NEaXJ0eSA9IHRydWU7XG4gICAgICBsLmFnZSArPSBkdDtcbiAgICAgIGlmIChsLmFnZSA+PSBsLm1heEFnZSkge1xuICAgICAgICBsLmFjdGl2ZSA9IGZhbHNlO1xuICAgICAgICB0aGlzLmxvZ01lc2guc2V0TWF0cml4QXQoaSwgdGhpcy56ZXJvTWF0cml4KTtcbiAgICAgICAgY29udGludWU7XG4gICAgICB9XG5cbiAgICAgIGwudmVsLnkgLT0gZ3Jhdml0eSAqIGR0O1xuICAgICAgbC5wb3MuYWRkU2NhbGVkVmVjdG9yKGwudmVsLCBkdCk7XG4gICAgICBpZiAobC5wb3MueSA8IGwucmFkaXVzKSB7XG4gICAgICAgIGwucG9zLnkgPSBsLnJhZGl1cztcbiAgICAgICAgaWYgKE1hdGguYWJzKGwudmVsLnkpID4gMS4yKSB7XG4gICAgICAgICAgbC52ZWwueSA9IC1sLnZlbC55ICogMC4zNDtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICBsLnZlbC55ID0gMDtcbiAgICAgICAgfVxuICAgICAgICAvLyBSb2xsaW5nIGZyaWN0aW9uXG4gICAgICAgIGNvbnN0IGRyYWcgPSBNYXRoLm1heCgwLCAxIC0gMS4zNSAqIGR0KTtcbiAgICAgICAgbC52ZWwueCAqPSBkcmFnO1xuICAgICAgICBsLnZlbC56ICo9IGRyYWc7XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IGhvcml6U3BlZWQgPSBNYXRoLmh5cG90KGwudmVsLngsIGwudmVsLnopO1xuICAgICAgbC5yb2xsQW5nbGUgKz0gKGhvcml6U3BlZWQgLyBNYXRoLm1heCgwLjIsIGwucmFkaXVzKSkgKiBkdDtcblxuICAgICAgY29uc3QgZmFkZVQgPSBNYXRoLm1heCgwLCAobC5hZ2UgLSBsLm1heEFnZSAqIDAuNzgpIC8gKGwubWF4QWdlICogMC4yMikpO1xuICAgICAgY29uc3QgcyA9IGwubGVuZ3RoICogKDEgLSBmYWRlVCk7XG5cbiAgICAgIHRoaXMuZHVtbXkucG9zaXRpb24uY29weShsLnBvcyk7XG4gICAgICB0aGlzLmR1bW15LnJvdGF0aW9uLnNldCgwLCBsLnlhdywgMCk7XG4gICAgICB0aGlzLmR1bW15LnJvdGF0ZVgobC5yb2xsQW5nbGUpO1xuICAgICAgdGhpcy5kdW1teS5zY2FsZS5zZXQocywgcywgcyk7XG4gICAgICB0aGlzLmR1bW15LnVwZGF0ZU1hdHJpeCgpO1xuICAgICAgdGhpcy5sb2dNZXNoLnNldE1hdHJpeEF0KGksIHRoaXMuZHVtbXkubWF0cml4KTtcbiAgICB9XG4gICAgaWYgKGxvZ3NEaXJ0eSkgdGhpcy5sb2dNZXNoLmluc3RhbmNlTWF0cml4Lm5lZWRzVXBkYXRlID0gdHJ1ZTtcblxuICAgIGZvciAoY29uc3QgciBvZiB0aGlzLnJpbmdzKSB7XG4gICAgICBpZiAoIXIuYWN0aXZlKSBjb250aW51ZTtcbiAgICAgIHIuYWdlICs9IGR0O1xuICAgICAgaWYgKHIuYWdlID49IHIubWF4QWdlKSB7XG4gICAgICAgIHIuYWN0aXZlID0gZmFsc2U7XG4gICAgICAgIHIubWVzaC52aXNpYmxlID0gZmFsc2U7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgY29uc3QgcCA9IHIuYWdlIC8gci5tYXhBZ2U7XG4gICAgICBjb25zdCBzYyA9IDAuNSArIChyLm1heFNjYWxlIC0gMC41KSAqICgxIC0gTWF0aC5wb3coMSAtIHAsIDIpKTtcbiAgICAgIHIubWVzaC5zY2FsZS5zZXQoc2MsIDEsIHNjKTtcbiAgICAgIHIubWF0Lm9wYWNpdHkgPSAoMSAtIHApICogMC44NTtcbiAgICB9XG4gIH1cbn1cbiIsICJpbXBvcnQgKiBhcyBUSFJFRSBmcm9tICd0aHJlZSc7XG5pbXBvcnQgdHlwZSB7IFdlYXBvblRpZXIgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBQbGF5ZXJQcm9qZWN0aWxlIHtcbiAgbWVzaDogVEhSRUUuR3JvdXA7XG4gIHBvczogVEhSRUUuVmVjdG9yMztcbiAgdmVsOiBUSFJFRS5WZWN0b3IzO1xuICB0aWVyOiBXZWFwb25UaWVyIHwgJ2Vub2tpJztcbiAgZGFtYWdlOiBudW1iZXI7XG4gIGJsYXN0UmFkaXVzOiBudW1iZXI7XG4gIHBpZXJjaW5nOiBib29sZWFuO1xuICBoaXRJZHM6IFNldDxudW1iZXI+O1xuICBhZ2U6IG51bWJlcjtcbiAgbWF4QWdlOiBudW1iZXI7XG4gIGFjdGl2ZTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBSZWFyQm9tYiB7XG4gIG1lc2g6IFRIUkVFLkdyb3VwO1xuICBwb3M6IFRIUkVFLlZlY3RvcjM7XG4gIHZlbDogVEhSRUUuVmVjdG9yMztcbiAgYWdlOiBudW1iZXI7XG4gIGZ1c2U6IG51bWJlcjtcbiAgYWN0aXZlOiBib29sZWFuO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEVuZW15Qm9sdCB7XG4gIG1lc2g6IFRIUkVFLk1lc2g7XG4gIHBvczogVEhSRUUuVmVjdG9yMztcbiAgdmVsOiBUSFJFRS5WZWN0b3IzO1xuICBkYW1hZ2U6IG51bWJlcjtcbiAgYWdlOiBudW1iZXI7XG4gIG1heEFnZTogbnVtYmVyO1xuICBhY3RpdmU6IGJvb2xlYW47XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgU3BvcmVPcmIge1xuICBtZXNoOiBUSFJFRS5NZXNoO1xuICBwb3M6IFRIUkVFLlZlY3RvcjM7XG4gIHZlbDogVEhSRUUuVmVjdG9yMztcbiAgdmFsdWU6IG51bWJlcjtcbiAgYWdlOiBudW1iZXI7XG4gIGFjdGl2ZTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGNsYXNzIFdlYXBvblN5c3RlbSB7XG4gIHB1YmxpYyByZWFkb25seSBwbGF5ZXJQcm9qZWN0aWxlczogUGxheWVyUHJvamVjdGlsZVtdID0gW107XG4gIHB1YmxpYyByZWFkb25seSByZWFyQm9tYnM6IFJlYXJCb21iW10gPSBbXTtcbiAgcHVibGljIHJlYWRvbmx5IGVuZW15Qm9sdHM6IEVuZW15Qm9sdFtdID0gW107XG4gIHB1YmxpYyByZWFkb25seSBzcG9yZU9yYnM6IFNwb3JlT3JiW10gPSBbXTtcbiAgcHVibGljIHJlYWRvbmx5IHJvb3Q6IFRIUkVFLkdyb3VwO1xuXG4gIHByaXZhdGUgc3RlbU1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGZlZjVkZiwgcm91Z2huZXNzOiAwLjU1IH0pO1xuICBwcml2YXRlIHNoaW1lamlDYXBNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHg5YzY1MzgsIHJvdWdobmVzczogMC41IH0pO1xuICBwcml2YXRlIGVyaW5naUNhcE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweGQ5Yjg4Yywgcm91Z2huZXNzOiAwLjQ1LCBlbWlzc2l2ZTogMHg0NDMzMTEsIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjI1IH0pO1xuICBwcml2YXRlIG1hdHN1dGFrZUNhcE1hdCA9IG5ldyBUSFJFRS5NZXNoU3RhbmRhcmRNYXRlcmlhbCh7IGNvbG9yOiAweDdjM2UxNiwgcm91Z2huZXNzOiAwLjQsIGVtaXNzaXZlOiAweGZmNjYwMCwgZW1pc3NpdmVJbnRlbnNpdHk6IDAuNTUgfSk7XG4gIHByaXZhdGUgZ2lhbnRDYXBNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmI3MDMsIHJvdWdobmVzczogMC4zLCBlbWlzc2l2ZTogMHhmZjdiMDAsIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjI1IH0pO1xuICBwcml2YXRlIGJvbWJDYXBNYXQgPSBuZXcgVEhSRUUuTWVzaFN0YW5kYXJkTWF0ZXJpYWwoeyBjb2xvcjogMHhlNjJlM2QsIHJvdWdobmVzczogMC40LCBlbWlzc2l2ZTogMHhhYTExMTEsIGVtaXNzaXZlSW50ZW5zaXR5OiAwLjUgfSk7XG4gIHByaXZhdGUgZW5va2lNYXQgPSBuZXcgVEhSRUUuTWVzaEJhc2ljTWF0ZXJpYWwoeyBjb2xvcjogMHhmZmZkZjAgfSk7XG4gIHByaXZhdGUgZW5lbXlCb2x0TWF0ID0gbmV3IFRIUkVFLk1lc2hCYXNpY01hdGVyaWFsKHsgY29sb3I6IDB4ZmY0ZDNiIH0pO1xuICBwcml2YXRlIHNwb3JlTWF0ID0gbmV3IFRIUkVFLk1lc2hTdGFuZGFyZE1hdGVyaWFsKHsgY29sb3I6IDB4OWVmZjY2LCBlbWlzc2l2ZTogMHg1NWUwMzgsIGVtaXNzaXZlSW50ZW5zaXR5OiAxLjEgfSk7XG5cbiAgY29uc3RydWN0b3Ioc2NlbmU6IFRIUkVFLlNjZW5lKSB7XG4gICAgdGhpcy5yb290ID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgc2NlbmUuYWRkKHRoaXMucm9vdCk7XG4gIH1cblxuICBwdWJsaWMgY2xlYXIoKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGxheWVyUHJvamVjdGlsZXMpIHRoaXMucm9vdC5yZW1vdmUocC5tZXNoKTtcbiAgICB0aGlzLnBsYXllclByb2plY3RpbGVzLmxlbmd0aCA9IDA7XG5cbiAgICBmb3IgKGNvbnN0IGIgb2YgdGhpcy5yZWFyQm9tYnMpIHRoaXMucm9vdC5yZW1vdmUoYi5tZXNoKTtcbiAgICB0aGlzLnJlYXJCb21icy5sZW5ndGggPSAwO1xuXG4gICAgZm9yIChjb25zdCBlYiBvZiB0aGlzLmVuZW15Qm9sdHMpIHRoaXMucm9vdC5yZW1vdmUoZWIubWVzaCk7XG4gICAgdGhpcy5lbmVteUJvbHRzLmxlbmd0aCA9IDA7XG5cbiAgICBmb3IgKGNvbnN0IHMgb2YgdGhpcy5zcG9yZU9yYnMpIHRoaXMucm9vdC5yZW1vdmUocy5tZXNoKTtcbiAgICB0aGlzLnNwb3JlT3Jicy5sZW5ndGggPSAwO1xuICB9XG5cbiAgcHJpdmF0ZSBidWlsZE11c2hyb29tTWVzaCh0aWVyOiBXZWFwb25UaWVyIHwgJ2Vub2tpJyk6IFRIUkVFLkdyb3VwIHtcbiAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgaWYgKHRpZXIgPT09ICdlbm9raScpIHtcbiAgICAgIGNvbnN0IHMgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4xNiwgMC4xNiwgMC45NSksIHRoaXMuZW5va2lNYXQpO1xuICAgICAgZy5hZGQocyk7XG4gICAgICByZXR1cm4gZztcbiAgICB9XG5cbiAgICBsZXQgc2NhbGUgPSAxLjA7XG4gICAgbGV0IGNhcE1hdCA9IHRoaXMuc2hpbWVqaUNhcE1hdDtcbiAgICBsZXQgc3RlbUxlbiA9IDAuNjU7XG4gICAgbGV0IGNhcFcgPSAwLjU4O1xuXG4gICAgaWYgKHRpZXIgPT09ICdzaGltZWppJykge1xuICAgICAgc2NhbGUgPSAwLjk1O1xuICAgICAgY2FwTWF0ID0gdGhpcy5zaGltZWppQ2FwTWF0O1xuICAgICAgc3RlbUxlbiA9IDAuNjU7XG4gICAgICBjYXBXID0gMC41NDtcbiAgICB9IGVsc2UgaWYgKHRpZXIgPT09ICdlcmluZ2knKSB7XG4gICAgICBzY2FsZSA9IDEuMTg7XG4gICAgICBjYXBNYXQgPSB0aGlzLmVyaW5naUNhcE1hdDtcbiAgICAgIHN0ZW1MZW4gPSAxLjE1OyAvLyB0YWxsIHN0b3V0IEVyaW5naSFcbiAgICAgIGNhcFcgPSAwLjY4O1xuICAgIH0gZWxzZSBpZiAodGllciA9PT0gJ21hdHN1dGFrZScpIHtcbiAgICAgIHNjYWxlID0gMS40NTtcbiAgICAgIGNhcE1hdCA9IHRoaXMubWF0c3V0YWtlQ2FwTWF0O1xuICAgICAgc3RlbUxlbiA9IDAuODU7XG4gICAgICBjYXBXID0gMC45O1xuICAgIH0gZWxzZSB7XG4gICAgICAvLyBnaWFudF9tYXRzdXRha2VcbiAgICAgIHNjYWxlID0gMi40NTtcbiAgICAgIGNhcE1hdCA9IHRoaXMuZ2lhbnRDYXBNYXQ7XG4gICAgICBzdGVtTGVuID0gMC45NTtcbiAgICAgIGNhcFcgPSAxLjEyO1xuICAgIH1cblxuICAgIC8vIE9yaWVudCBtdXNocm9vbSBjYXAgZm9yd2FyZCBhbG9uZyAtWlxuICAgIGNvbnN0IHN0ZW0gPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zMiAqIHNjYWxlLCAwLjMyICogc2NhbGUsIHN0ZW1MZW4gKiBzY2FsZSksIHRoaXMuc3RlbU1hdCk7XG4gICAgc3RlbS5wb3NpdGlvbi56ID0gc3RlbUxlbiAqIDAuMyAqIHNjYWxlO1xuICAgIGcuYWRkKHN0ZW0pO1xuXG4gICAgY29uc3QgY2FwID0gbmV3IFRIUkVFLk1lc2gobmV3IFRIUkVFLkJveEdlb21ldHJ5KGNhcFcgKiBzY2FsZSwgY2FwVyAqIHNjYWxlLCAwLjQ0ICogc2NhbGUpLCBjYXBNYXQpO1xuICAgIGNhcC5wb3NpdGlvbi56ID0gLXN0ZW1MZW4gKiAwLjMyICogc2NhbGU7XG4gICAgZy5hZGQoY2FwKTtcblxuICAgIGNvbnN0IHRpcCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeShjYXBXICogMC42NSAqIHNjYWxlLCBjYXBXICogMC42NSAqIHNjYWxlLCAwLjI0ICogc2NhbGUpLCBjYXBNYXQpO1xuICAgIHRpcC5wb3NpdGlvbi56ID0gLXN0ZW1MZW4gKiAwLjU1ICogc2NhbGU7XG4gICAgZy5hZGQodGlwKTtcblxuICAgIHJldHVybiBnO1xuICB9XG5cbiAgcHVibGljIHNwYXduUGxheWVyU2hvdChcbiAgICBvcmlnaW46IFRIUkVFLlZlY3RvcjMsXG4gICAgZGlyOiBUSFJFRS5WZWN0b3IzLFxuICAgIHRpZXI6IFdlYXBvblRpZXIgfCAnZW5va2knLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBtZXNoID0gdGhpcy5idWlsZE11c2hyb29tTWVzaCh0aWVyKTtcbiAgICBtZXNoLnBvc2l0aW9uLmNvcHkob3JpZ2luKTtcbiAgICBtZXNoLmxvb2tBdChvcmlnaW4uY2xvbmUoKS5hZGQoZGlyKSk7XG4gICAgdGhpcy5yb290LmFkZChtZXNoKTtcblxuICAgIGxldCBzcGVlZCA9IDU2O1xuICAgIGxldCBkYW1hZ2UgPSAxODtcbiAgICBsZXQgYmxhc3RSYWRpdXMgPSAyLjA7XG4gICAgbGV0IHBpZXJjaW5nID0gZmFsc2U7XG4gICAgbGV0IG1heEFnZSA9IDEuNjU7XG5cbiAgICBpZiAodGllciA9PT0gJ2Vub2tpJykge1xuICAgICAgc3BlZWQgPSA5MjtcbiAgICAgIGRhbWFnZSA9IDk7XG4gICAgICBibGFzdFJhZGl1cyA9IDAuODtcbiAgICAgIG1heEFnZSA9IDAuOTtcbiAgICB9IGVsc2UgaWYgKHRpZXIgPT09ICdzaGltZWppJykge1xuICAgICAgc3BlZWQgPSA2MDtcbiAgICAgIGRhbWFnZSA9IDE4O1xuICAgICAgYmxhc3RSYWRpdXMgPSAyLjA7XG4gICAgfSBlbHNlIGlmICh0aWVyID09PSAnZXJpbmdpJykge1xuICAgICAgc3BlZWQgPSA2ODtcbiAgICAgIGRhbWFnZSA9IDMwO1xuICAgICAgYmxhc3RSYWRpdXMgPSAyLjU7XG4gICAgICBwaWVyY2luZyA9IHRydWU7XG4gICAgfSBlbHNlIGlmICh0aWVyID09PSAnbWF0c3V0YWtlJykge1xuICAgICAgc3BlZWQgPSA1NDtcbiAgICAgIGRhbWFnZSA9IDU0O1xuICAgICAgYmxhc3RSYWRpdXMgPSA2LjI7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIGdpYW50X21hdHN1dGFrZVxuICAgICAgc3BlZWQgPSA1MDtcbiAgICAgIGRhbWFnZSA9IDk1O1xuICAgICAgYmxhc3RSYWRpdXMgPSAxMC41O1xuICAgICAgcGllcmNpbmcgPSBmYWxzZTtcbiAgICB9XG5cbiAgICB0aGlzLnBsYXllclByb2plY3RpbGVzLnB1c2goe1xuICAgICAgbWVzaCxcbiAgICAgIHBvczogb3JpZ2luLmNsb25lKCksXG4gICAgICB2ZWw6IGRpci5jbG9uZSgpLm11bHRpcGx5U2NhbGFyKHNwZWVkKSxcbiAgICAgIHRpZXIsXG4gICAgICBkYW1hZ2UsXG4gICAgICBibGFzdFJhZGl1cyxcbiAgICAgIHBpZXJjaW5nLFxuICAgICAgaGl0SWRzOiBuZXcgU2V0KCksXG4gICAgICBhZ2U6IDAsXG4gICAgICBtYXhBZ2UsXG4gICAgICBhY3RpdmU6IHRydWUsXG4gICAgfSk7XG4gIH1cblxuICBwdWJsaWMgc3Bhd25SZWFyQm9tYihvcmlnaW46IFRIUkVFLlZlY3RvcjMsIHJlYXJEaXI6IFRIUkVFLlZlY3RvcjMpOiB2b2lkIHtcbiAgICBjb25zdCBnID0gbmV3IFRIUkVFLkdyb3VwKCk7XG4gICAgY29uc3Qgc3RlbSA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgwLjYyLCAwLjY1LCAwLjYyKSwgdGhpcy5zdGVtTWF0KTtcbiAgICBzdGVtLnBvc2l0aW9uLnkgPSAwLjM1O1xuICAgIGcuYWRkKHN0ZW0pO1xuICAgIGNvbnN0IGNhcCA9IG5ldyBUSFJFRS5NZXNoKG5ldyBUSFJFRS5Cb3hHZW9tZXRyeSgxLjMyLCAwLjY1LCAxLjMyKSwgdGhpcy5ib21iQ2FwTWF0KTtcbiAgICBjYXAucG9zaXRpb24ueSA9IDAuODg7XG4gICAgZy5hZGQoY2FwKTtcbiAgICBjb25zdCBkb3QgPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC4zMiwgMC4xNCwgMC4zMiksIHRoaXMuc3RlbU1hdCk7XG4gICAgZG90LnBvc2l0aW9uLnNldCgwLjI4LCAxLjI0LCAwLjE4KTtcbiAgICBnLmFkZChkb3QpO1xuXG4gICAgZy5wb3NpdGlvbi5jb3B5KG9yaWdpbik7XG4gICAgdGhpcy5yb290LmFkZChnKTtcblxuICAgIHRoaXMucmVhckJvbWJzLnB1c2goe1xuICAgICAgbWVzaDogZyxcbiAgICAgIHBvczogb3JpZ2luLmNsb25lKCksXG4gICAgICB2ZWw6IHJlYXJEaXIuY2xvbmUoKS5tdWx0aXBseVNjYWxhcigxMS41KS5hZGQobmV3IFRIUkVFLlZlY3RvcjMoMCwgNi4yLCAwKSksXG4gICAgICBhZ2U6IDAsXG4gICAgICBmdXNlOiAwLjQ4LFxuICAgICAgYWN0aXZlOiB0cnVlLFxuICAgIH0pO1xuICB9XG5cbiAgcHVibGljIHNwYXduRW5lbXlCb2x0KG9yaWdpbjogVEhSRUUuVmVjdG9yMywgZGlyOiBUSFJFRS5WZWN0b3IzLCBkYW1hZ2U6IG51bWJlciwgc3BlZWQ6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuQm94R2VvbWV0cnkoMC40NSwgMC40NSwgMC45NSksIHRoaXMuZW5lbXlCb2x0TWF0KTtcbiAgICBtZXNoLnBvc2l0aW9uLmNvcHkob3JpZ2luKTtcbiAgICBtZXNoLmxvb2tBdChvcmlnaW4uY2xvbmUoKS5hZGQoZGlyKSk7XG4gICAgdGhpcy5yb290LmFkZChtZXNoKTtcblxuICAgIHRoaXMuZW5lbXlCb2x0cy5wdXNoKHtcbiAgICAgIG1lc2gsXG4gICAgICBwb3M6IG9yaWdpbi5jbG9uZSgpLFxuICAgICAgdmVsOiBkaXIuY2xvbmUoKS5tdWx0aXBseVNjYWxhcihzcGVlZCksXG4gICAgICBkYW1hZ2UsXG4gICAgICBhZ2U6IDAsXG4gICAgICBtYXhBZ2U6IDIuOCxcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBzcGF3blNwb3JlT3JiKG9yaWdpbjogVEhSRUUuVmVjdG9yMywgdmFsdWU6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IG1lc2ggPSBuZXcgVEhSRUUuTWVzaChuZXcgVEhSRUUuT2N0YWhlZHJvbkdlb21ldHJ5KDAuNTUsIDApLCB0aGlzLnNwb3JlTWF0KTtcbiAgICBtZXNoLnBvc2l0aW9uLnNldChvcmlnaW4ueCwgTWF0aC5tYXgoMS4yLCBvcmlnaW4ueSArIDEuMCksIG9yaWdpbi56KTtcbiAgICB0aGlzLnJvb3QuYWRkKG1lc2gpO1xuXG4gICAgdGhpcy5zcG9yZU9yYnMucHVzaCh7XG4gICAgICBtZXNoLFxuICAgICAgcG9zOiBtZXNoLnBvc2l0aW9uLmNsb25lKCksXG4gICAgICB2ZWw6IG5ldyBUSFJFRS5WZWN0b3IzKChNYXRoLnJhbmRvbSgpIC0gMC41KSAqIDYsIDUuNSwgKE1hdGgucmFuZG9tKCkgLSAwLjUpICogNiksXG4gICAgICB2YWx1ZSxcbiAgICAgIGFnZTogMCxcbiAgICAgIGFjdGl2ZTogdHJ1ZSxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyBjbGVhbnVwSW5hY3RpdmUoKTogdm9pZCB7XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGxheWVyUHJvamVjdGlsZXMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGlmICghdGhpcy5wbGF5ZXJQcm9qZWN0aWxlc1tpXS5hY3RpdmUpIHtcbiAgICAgICAgdGhpcy5yb290LnJlbW92ZSh0aGlzLnBsYXllclByb2plY3RpbGVzW2ldLm1lc2gpO1xuICAgICAgICB0aGlzLnBsYXllclByb2plY3RpbGVzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHRoaXMucmVhckJvbWJzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBpZiAoIXRoaXMucmVhckJvbWJzW2ldLmFjdGl2ZSkge1xuICAgICAgICB0aGlzLnJvb3QucmVtb3ZlKHRoaXMucmVhckJvbWJzW2ldLm1lc2gpO1xuICAgICAgICB0aGlzLnJlYXJCb21icy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICAgIGZvciAobGV0IGkgPSB0aGlzLmVuZW15Qm9sdHMubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGlmICghdGhpcy5lbmVteUJvbHRzW2ldLmFjdGl2ZSkge1xuICAgICAgICB0aGlzLnJvb3QucmVtb3ZlKHRoaXMuZW5lbXlCb2x0c1tpXS5tZXNoKTtcbiAgICAgICAgdGhpcy5lbmVteUJvbHRzLnNwbGljZShpLCAxKTtcbiAgICAgIH1cbiAgICB9XG4gICAgZm9yIChsZXQgaSA9IHRoaXMuc3BvcmVPcmJzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBpZiAoIXRoaXMuc3BvcmVPcmJzW2ldLmFjdGl2ZSkge1xuICAgICAgICB0aGlzLnJvb3QucmVtb3ZlKHRoaXMuc3BvcmVPcmJzW2ldLm1lc2gpO1xuICAgICAgICB0aGlzLnNwb3JlT3Jicy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuICB9XG59XG4iLCAiaW1wb3J0IHsgRm9yZXN0UGFuemVyR2FtZSB9IGZyb20gJy4vZ2FtZSc7XG5cbmNvbnN0IGNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50IHwgbnVsbDtcbmlmIChjYW52YXMpIHtcbiAgY29uc3QgZ2FtZSA9IG5ldyBGb3Jlc3RQYW56ZXJHYW1lKGNhbnZhcyk7XG4gIHZvaWQgZ2FtZS5pbml0KCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiO0FBQUEsWUFBWUEsWUFBVzs7O0FDNER2QixJQUFNLDBCQUEwQjtBQUdoQyxJQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxTQUFTLGdCQUE4QztBQUNyRCxTQUFRLFdBQStDO0FBQ3pEO0FBRUEsU0FBUyxnQkFDUCxTQUNBLElBQ1k7QUFDWixNQUFJLGlCQUFpQixJQUFJLE9BQU8sR0FBRztBQUNqQyxXQUFPLFFBQVEsT0FBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxFQUMzRDtBQUNBLFNBQU8sSUFBSSxRQUFXLENBQUMsU0FBUyxXQUFXO0FBQ3pDLFFBQUksVUFBVTtBQUNkLFVBQU0sUUFBUSxXQUFXLE1BQU07QUFDN0IsVUFBSSxRQUFTO0FBQ2IsZ0JBQVU7QUFDVix1QkFBaUIsSUFBSSxPQUFPO0FBQzVCLGNBQVE7QUFBQSxRQUNOO0FBQUEsTUFDRjtBQUNBLGFBQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDNUMsR0FBRyx1QkFBdUI7QUFFMUIsWUFBUSxRQUFRLEVBQ2IsS0FBSyxFQUFFLEVBQ1A7QUFBQSxNQUNDLENBQUMsVUFBVTtBQUNULHFCQUFhLEtBQUs7QUFDbEIsWUFBSSxDQUFDLFNBQVM7QUFDWixvQkFBVTtBQUNWLGtCQUFRLEtBQUs7QUFBQSxRQUNmO0FBQUEsTUFDRjtBQUFBLE1BQ0EsQ0FBQyxRQUFRO0FBQ1AscUJBQWEsS0FBSztBQUNsQixZQUFJLENBQUMsU0FBUztBQUNaLG9CQUFVO0FBQ1YsaUJBQU8sR0FBRztBQUFBLFFBQ1o7QUFBQSxNQUNGO0FBQUEsSUFDRjtBQUFBLEVBQ0osQ0FBQztBQUNIO0FBRUEsU0FBUyxpQkFBb0IsS0FBYSxjQUFvQjtBQUM1RCxNQUFJO0FBQ0YsVUFBTSxNQUFNLFdBQVcsY0FBYyxRQUFRLEdBQUc7QUFDaEQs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
