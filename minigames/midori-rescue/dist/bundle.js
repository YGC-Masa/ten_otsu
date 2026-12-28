(() => {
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
  var VaultAudio = class {
    audio;
    bgmLoaded = false;
    bgmStarted = false;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0.34,
        sfxVolume: 0.65,
        muteStorageKey: "midori_vault_muted",
        defaultSfxMinGapMs: 40
      });
    }
    async initAndUnlock() {
      this.audio.unlock();
      if (!this.bgmLoaded) {
        this.bgmLoaded = true;
        await this.audio.load({ bgm: "assets/audio/bgm_vault.mp3" });
      }
      if (!this.bgmStarted) {
        this.bgmStarted = true;
        this.audio.playBgm("bgm", { loop: true, volume: 0.34, fadeMs: 600 });
      }
    }
    toggleMute() {
      this.audio.unlock();
      return this.audio.toggleMute();
    }
    isMuted() {
      return this.audio.isMuted();
    }
    getCtx() {
      if (this.audio.isMuted()) return null;
      if (!this.audio.context || !this.audio.sfxGain) return null;
      return { ctx: this.audio.context, out: this.audio.sfxGain };
    }
    playUiClick() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.045);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.055);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.06);
    }
    playPinPull(linked = false) {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(linked ? 520 : 420, now);
      osc.frequency.exponentialRampToValueAtTime(linked ? 1240 : 960, now + 0.12);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.15);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.16);
      const click = ctx.createOscillator();
      const cg = ctx.createGain();
      click.type = "triangle";
      click.frequency.setValueAtTime(1400, now + 0.02);
      click.frequency.exponentialRampToValueAtTime(520, now + 0.07);
      cg.gain.setValueAtTime(0.18, now + 0.02);
      cg.gain.exponentialRampToValueAtTime(1e-3, now + 0.08);
      click.connect(cg).connect(out);
      click.start(now + 0.02);
      click.stop(now + 0.09);
    }
    playWaterFlow() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const dur = 0.28;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.sin(i / data.length * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(1600, now + dur);
      filter.Q.value = 3.2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      src.connect(filter).connect(g).connect(out);
      src.start(now);
    }
    playSteamCool() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const dur = 0.48;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.3);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1800, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      src.connect(hp).connect(g).connect(out);
      src.start(now);
      const thud = ctx.createOscillator();
      const tg = ctx.createGain();
      thud.type = "sine";
      thud.frequency.setValueAtTime(160, now + 0.06);
      thud.frequency.exponentialRampToValueAtTime(55, now + 0.22);
      tg.gain.setValueAtTime(0.2, now + 0.06);
      tg.gain.exponentialRampToValueAtTime(1e-3, now + 0.24);
      thud.connect(tg).connect(out);
      thud.start(now + 0.06);
      thud.stop(now + 0.25);
    }
    playGemCollect() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const notes = [880, 1108.73, 1318.51, 1760];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.26);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    }
    playBombExplode() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.36);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.38);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.4);
      const dur = 0.32;
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 600;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.28, now);
      ng.gain.exponentialRampToValueAtTime(1e-3, now + dur);
      noise.connect(lp).connect(ng).connect(out);
      noise.start(now);
    }
    playClear() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const chord = [523.25, 659.25, 783.99, 1046.5];
      chord.forEach((f, i) => {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.48);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    }
    playFail() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const notes = [330, 293.66, 246.94];
      notes.forEach((f, i) => {
        const t = now + i * 0.1;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.28);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
    playHint() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(987.77, now);
      osc.frequency.setValueAtTime(1318.51, now + 0.09);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + 0.32);
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + 0.34);
    }
    playKeyUnlock() {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const notes = [659.25, 987.77, 1318.51];
      notes.forEach((freq, idx) => {
        const t = now + idx * 0.05;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.2, t);
        g.gain.exponentialRampToValueAtTime(1e-3, t + 0.28);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    }
    playCountdown(go = false) {
      const h = this.getCtx();
      if (!h) return;
      const { ctx, out } = h;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(go ? 880 : 523.25, now);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(1e-3, now + (go ? 0.34 : 0.16));
      osc.connect(g).connect(out);
      osc.start(now);
      osc.stop(now + (go ? 0.36 : 0.18));
    }
  };

  // src/blocker.ts
  var TRAVELING_ITEM_HALF_W = 0.026;
  function evaluateBlocker(blocker, from, to, puzzleTime) {
    const crossX = from.x + (to.x - from.x) * blocker.tPos;
    const crossY = from.y + (to.y - from.y) * blocker.tPos;
    const maxSafeHalf = Math.min(blocker.railHalfWidth, crossX - 0.04, 0.96 - crossX);
    const effectiveHalf = Math.max(blocker.blockHalfWidth + 0.085, maxSafeHalf);
    const railMinX = Math.max(0.03, crossX - effectiveHalf);
    const railMaxX = Math.min(0.97, crossX + effectiveHalf);
    const leftLimit = railMinX + blocker.blockHalfWidth;
    const rightLimit = railMaxX - blocker.blockHalfWidth;
    const midX = (leftLimit + rightLimit) * 0.5;
    const amp = Math.max(0.04, (rightLimit - leftLimit) * 0.5);
    const period = Math.max(1.5, blocker.period);
    const phase = ((blocker.initialPhase + puzzleTime / period) % 1 + 1) % 1;
    const theta = phase * Math.PI * 2;
    const blockX = midX + amp * Math.cos(theta);
    const offsetX = blockX - crossX;
    const sinVal = Math.sin(theta);
    let dir;
    if (Math.abs(sinVal) < 0.04) {
      dir = Math.cos(theta) >= 0 ? -1 : 1;
    } else {
      dir = sinVal > 0 ? -1 : 1;
    }
    const hitThreshold = blocker.blockHalfWidth + TRAVELING_ITEM_HALF_W;
    const isBlocking = Math.abs(offsetX) < hitThreshold;
    const clearance = Math.min(1, Math.max(0, Math.abs(offsetX) / Math.max(0.01, amp)));
    return {
      crossX,
      crossY,
      railMinX,
      railMaxX,
      blockX,
      offsetX,
      dir,
      isBlocking,
      clearance
    };
  }
  function evaluateBlockerForPuzzle(puzzle, blocker, puzzleTime) {
    const chute = puzzle.chutes.find((c) => c.id === blocker.chuteId);
    if (!chute) return null;
    const from = puzzle.chambers.find((c) => c.id === chute.from);
    const to = puzzle.chambers.find((c) => c.id === chute.to);
    if (!from || !to) return null;
    return evaluateBlocker(blocker, from, to, puzzleTime);
  }

  // src/endlessSave.ts
  var ENDLESS_SAVE_KEY = "midori_vault_endless_suspend_v1";
  var ENDLESS_SAVE_VERSION = 1;
  var VALID_SUBSTANCES = /* @__PURE__ */ new Set(["gem", "water", "lava", "bomb", "stone", "key"]);
  var VALID_DIFFICULTIES = /* @__PURE__ */ new Set(["easy", "normal", "hard"]);
  var VALID_PENDING_ACTIONS = /* @__PURE__ */ new Set(["next_puzzle", "reset_puzzle", "blocker_fail"]);
  var VALID_MOODS = /* @__PURE__ */ new Set(["normal", "success", "fail"]);
  function isPlainObject(v) {
    return typeof v === "object" && v !== null && !Array.isArray(v);
  }
  function validateSaveShape(input) {
    let raw = input;
    if (typeof raw === "string") {
      if (raw.length === 0) return null;
      try {
        raw = JSON.parse(raw);
      } catch {
        return null;
      }
    }
    if (!isPlainObject(raw)) return null;
    if (raw.version !== ENDLESS_SAVE_VERSION) return null;
    if (raw.mode !== "endless") return null;
    if (typeof raw.seed !== "string" || raw.seed.length === 0) return null;
    if (typeof raw.questionNumber !== "number" || !Number.isInteger(raw.questionNumber) || raw.questionNumber < 1) {
      return null;
    }
    if (typeof raw.difficulty !== "string" || !VALID_DIFFICULTIES.has(raw.difficulty)) {
      return null;
    }
    if (typeof raw.score !== "number" || !Number.isInteger(raw.score) || raw.score < 0) {
      return null;
    }
    if (typeof raw.puzzleTime !== "number" || !Number.isFinite(raw.puzzleTime) || raw.puzzleTime < 0) {
      return null;
    }
    if (!isPlainObject(raw.puzzleState)) return null;
    const ps = raw.puzzleState;
    if (!Array.isArray(ps.pulledPins) || !ps.pulledPins.every((id) => typeof id === "string")) {
      return null;
    }
    if (!isPlainObject(ps.contents)) return null;
    const cleanContents = {};
    for (const [chamberId, items] of Object.entries(ps.contents)) {
      if (!Array.isArray(items)) return null;
      const validItems = [];
      for (const item of items) {
        if (typeof item !== "string" || !VALID_SUBSTANCES.has(item)) {
          return null;
        }
        validItems.push(item);
      }
      cleanContents[chamberId] = validItems;
    }
    if (typeof ps.keyUnlocked !== "boolean") return null;
    if (ps.status !== "active" && ps.status !== "won") return null;
    if (typeof ps.gemsCollected !== "number" || !Number.isInteger(ps.gemsCollected) || ps.gemsCollected < 0) {
      return null;
    }
    if (typeof ps.totalGems !== "number" || !Number.isInteger(ps.totalGems) || ps.totalGems < 0) {
      return null;
    }
    const cleanPullProgress = {};
    const cleanTraveling = [];
    let hintPinId = null;
    if (isPlainObject(raw.visualState)) {
      const vs = raw.visualState;
      if (isPlainObject(vs.pinPullProgress)) {
        for (const [k, v] of Object.entries(vs.pinPullProgress)) {
          if (typeof v === "number" && Number.isFinite(v)) {
            cleanPullProgress[k] = Math.min(1, Math.max(0, v));
          }
        }
      }
      if (Array.isArray(vs.traveling)) {
        for (const item of vs.traveling) {
          if (!isPlainObject(item)) continue;
          if (typeof item.substance === "string" && VALID_SUBSTANCES.has(item.substance) && typeof item.fromId === "string" && typeof item.toId === "string" && typeof item.t === "number" && Number.isFinite(item.t) && typeof item.maxT === "number" && Number.isFinite(item.maxT) && typeof item.delay === "number" && Number.isFinite(item.delay) && typeof item.duration === "number" && Number.isFinite(item.duration) && item.duration > 0) {
            cleanTraveling.push({
              substance: item.substance,
              fromId: item.fromId,
              toId: item.toId,
              t: Math.max(0, item.t),
              maxT: Math.min(1, Math.max(0, item.maxT)),
              delay: Math.max(0, item.delay),
              duration: item.duration
            });
          }
        }
      }
      if (typeof vs.hintPinId === "string") {
        hintPinId = vs.hintPinId;
      }
    }
    const pendingAction = typeof raw.pendingAction === "string" && VALID_PENDING_ACTIONS.has(raw.pendingAction) ? raw.pendingAction : null;
    const transitionTimer = typeof raw.transitionTimer === "number" && Number.isFinite(raw.transitionTimer) && raw.transitionTimer >= 0 ? raw.transitionTimer : 0;
    let pendingBlockerImpact = null;
    if (isPlainObject(raw.pendingBlockerImpact) && typeof raw.pendingBlockerImpact.x === "number" && Number.isFinite(raw.pendingBlockerImpact.x) && typeof raw.pendingBlockerImpact.y === "number" && Number.isFinite(raw.pendingBlockerImpact.y)) {
      pendingBlockerImpact = {
        x: raw.pendingBlockerImpact.x,
        y: raw.pendingBlockerImpact.y
      };
    }
    const dialogueText = typeof raw.dialogueText === "string" ? raw.dialogueText : "";
    const dialogueMood = typeof raw.dialogueMood === "string" && VALID_MOODS.has(raw.dialogueMood) ? raw.dialogueMood : "normal";
    return {
      version: ENDLESS_SAVE_VERSION,
      mode: "endless",
      savedAt: typeof raw.savedAt === "number" && Number.isFinite(raw.savedAt) ? raw.savedAt : Date.now(),
      seed: raw.seed,
      questionNumber: raw.questionNumber,
      difficulty: raw.difficulty,
      score: raw.score,
      puzzleTime: raw.puzzleTime,
      puzzleId: typeof raw.puzzleId === "string" ? raw.puzzleId : "",
      puzzleState: {
        pulledPins: [...ps.pulledPins],
        contents: cleanContents,
        keyUnlocked: ps.keyUnlocked,
        status: ps.status,
        gemsCollected: ps.gemsCollected,
        totalGems: ps.totalGems
      },
      visualState: {
        pinPullProgress: cleanPullProgress,
        traveling: cleanTraveling,
        hintPinId
      },
      pendingAction,
      transitionTimer,
      pendingBlockerImpact,
      dialogueText,
      dialogueMood,
      resetPulse: Boolean(raw.resetPulse)
    };
  }
  function readLegacyLocalStorageSave() {
    try {
      if (typeof window === "undefined" || !window.localStorage) return null;
      const rawStr = window.localStorage.getItem(ENDLESS_SAVE_KEY);
      if (!rawStr) return null;
      return validateSaveShape(rawStr);
    } catch {
      return null;
    }
  }
  async function loadEndlessSuspendSave() {
    try {
      const raw = await loadState(ENDLESS_SAVE_KEY, null);
      const validated = validateSaveShape(raw);
      if (validated) return validated;
    } catch {
    }
    return readLegacyLocalStorageSave();
  }
  async function writeEndlessSuspendSave(save) {
    try {
      const payload = JSON.parse(JSON.stringify(save));
      const validPayload = validateSaveShape(payload);
      if (!validPayload) {
        return { ok: false, reason: "invalid save payload" };
      }
      await saveState(ENDLESS_SAVE_KEY, validPayload);
      const readBackRaw = await loadState(ENDLESS_SAVE_KEY, null);
      const readBack = validateSaveShape(readBackRaw);
      if (!readBack || readBack.savedAt !== validPayload.savedAt || readBack.seed !== validPayload.seed || readBack.questionNumber !== validPayload.questionNumber || readBack.score !== validPayload.score) {
        return { ok: false, reason: "storage verification failed" };
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        reason: err instanceof Error ? err.message : String(err)
      };
    }
  }
  function hydratePuzzleStateFromSave(puzzle, save) {
    const validPinIds = new Set(puzzle.pins.map((p) => p.id));
    const pulledPins = /* @__PURE__ */ new Set();
    for (const pinId of save.puzzleState.pulledPins) {
      if (!validPinIds.has(pinId)) return null;
      pulledPins.add(pinId);
    }
    const contents = {};
    for (const ch of puzzle.chambers) {
      const savedList = save.puzzleState.contents[ch.id];
      if (!Array.isArray(savedList)) return null;
      contents[ch.id] = [...savedList];
    }
    return {
      pulledPins,
      contents,
      keyUnlocked: save.puzzleState.keyUnlocked,
      status: save.puzzleState.status,
      gemsCollected: save.puzzleState.gemsCollected,
      totalGems: save.puzzleState.totalGems
    };
  }

  // src/archetypes.ts
  function pin(id, chuteIds, side, opts) {
    const p = { id, chuteIds, side };
    if (opts?.linkGroup) p.linkGroup = opts.linkGroup;
    if (opts?.tPos !== void 0) p.tPos = opts.tPos;
    return p;
  }
  var RULE_KEY = "\u{1F511} \u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3092\u8A8D\u8A3C\u30DD\u30FC\u30C8\u3078\u843D\u3068\u3059\u3068\u30ED\u30C3\u30AF\u56DE\u8DEF\u304C\u958B\u304F";
  var RULE_LINK = "\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5";
  var RULE_KEY_LINK = "\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5 \uFF0F \u{1F511} \u30AD\u30FC\u3067\u8A8D\u8A3C\u89E3\u9664";
  var RULE_BYPASS = "\u{1F6E1} \u30D0\u30B0\u3084\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u9589\u3058\u8FBC\u3081\u305F\u307E\u307E\u5B89\u5168\u306A\u56DE\u8DEF\u3092\u901A\u308D\u3046";
  var RULE_MULTI_GEM = "\u{1F4C4} \u3059\u3079\u3066\u306E\u30C7\u30FC\u30BF\u30D5\u30A1\u30A4\u30EB\u3092\u4FDD\u5B58\u5148SSD\u3078\u5C0E\u3053\u3046";
  var EASY_ARCHETYPES = [
    // E01: Classic Y-Confluence Water Cooling (3 pins)
    () => ({
      archetypeId: "e01_water_cool_y",
      difficulty: "easy",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_deliver",
      chambers: [
        { id: "c_water", x: 0.27, y: 0.16, w: 0.25, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.73, y: 0.16, w: 0.25, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.5, y: 0.49, w: 0.32, h: 0.17, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.83, w: 0.32, h: 0.17, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_lava", to: "c_chest", pinId: "p3" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "right")
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u9752\u3044\u51B7\u5374\u30D1\u30EB\u30B9\u3092\u5148\u306B\u8D64\u71B1\u30C1\u30C3\u30D7\u3078\u6D41\u3057\u3066\u51B7\u3084\u3057\u3066\u307F\u3088\u3046\u3002"
    }),
    // E02: Branching Hazard Drain (3 pins)
    () => ({
      archetypeId: "e02_branch_drain",
      difficulty: "easy",
      openingRole: "drain_hazard",
      solutionPattern: "drain_then_deliver",
      chambers: [
        { id: "c_gem", x: 0.36, y: 0.16, w: 0.26, h: 0.15, role: "normal", shape: "rect" },
        { id: "c_mid", x: 0.36, y: 0.49, w: 0.28, h: 0.16, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.76, y: 0.79, w: 0.24, h: 0.16, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.34, y: 0.83, w: 0.3, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid", pinId: "p1" },
        { id: "ch2", from: "c_mid", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_chest", pinId: "p3" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "left")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_mid: ["bomb"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u90AA\u9B54\u306A\u8D64\u3044\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u843D\u3068\u3057\u3066\u304B\u3089\u30C7\u30FC\u30BF\u30D5\u30A1\u30A4\u30EB\u3092\u901A\u305D\u3046\u3002"
    }),
    // E03: Safe Side Bypass with Trapped Hazard (3 pins)
    () => ({
      archetypeId: "e03_bypass_detour",
      difficulty: "easy",
      openingRole: "bypass_open",
      solutionPattern: "bypass_detour",
      chambers: [
        { id: "c_gem", x: 0.28, y: 0.16, w: 0.25, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_hazard", x: 0.74, y: 0.32, w: 0.24, h: 0.16, role: "normal", shape: "rect" },
        { id: "c_detour", x: 0.24, y: 0.52, w: 0.24, h: 0.16, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.52, y: 0.84, w: 0.32, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_detour", pinId: "p1" },
        { id: "ch2", from: "c_detour", to: "c_chest", pinId: "p2" },
        { id: "ch3", from: "c_hazard", to: "c_chest", pinId: "p3" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "right")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_hazard: ["lava"],
        c_detour: [],
        c_chest: []
      },
      gimmickHint: "\u8D64\u71B1\u30C1\u30C3\u30D7\u306F\u9589\u3058\u8FBC\u3081\u305F\u307E\u307E\u3001\u5B89\u5168\u306A\u8FC2\u56DE\u56DE\u8DEF\u304B\u3089\u30C7\u30FC\u30BF\u3092\u8EE2\u9001\u3057\u3088\u3046\u3002",
      ruleBanner: RULE_BYPASS
    }),
    // E04: Key & Locked Gate Intro with Hazard Drain (3 pins)
    () => ({
      archetypeId: "e04_key_gate_intro",
      difficulty: "easy",
      openingRole: "unlock_key",
      solutionPattern: "key_unlock_route",
      chambers: [
        { id: "c_key", x: 0.26, y: 0.16, w: 0.24, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.72, y: 0.16, w: 0.24, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_keyhole", x: 0.26, y: 0.5, w: 0.24, h: 0.15, role: "keyhole", shape: "rect" },
        { id: "c_mid", x: 0.72, y: 0.48, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.32, y: 0.82, w: 0.22, h: 0.15, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.72, y: 0.82, w: 0.28, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_mid", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_mid", to: "c_chest", pinId: null, lockedByKey: true, priority: 0 }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "left")
      ],
      initialContents: {
        c_key: ["key"],
        c_gem: ["gem"],
        c_keyhole: [],
        c_mid: ["bomb"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u6368\u3066\u3066\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3067\u8A8D\u8A3C\u3059\u308C\u3070\u3001\u4FDD\u5B58\u5148SSD\u3078\u5C4A\u304F\u3088\u3002",
      ruleBanner: RULE_KEY
    }),
    // E05: Twin Gem Water Confluence (4 pins)
    () => ({
      archetypeId: "e05_twin_gem_cool",
      difficulty: "easy",
      openingRole: "cool_lava",
      solutionPattern: "multi_gem_sequence",
      chambers: [
        { id: "c_gem1", x: 0.22, y: 0.16, w: 0.22, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.14, w: 0.22, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem2", x: 0.78, y: 0.16, w: 0.22, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.5, y: 0.5, w: 0.34, h: 0.17, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.84, w: 0.34, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem2", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_lava", to: "c_chest", pinId: "p4" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { tPos: 0.42 }),
        pin("p2", ["ch2"], "left", { tPos: 0.65 }),
        pin("p3", ["ch3"], "right", { tPos: 0.42 }),
        pin("p4", ["ch4"], "right")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_gem2: ["gem"],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u307E\u305A\u4E2D\u592E\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u30D1\u30EB\u30B9\u3067\u51B7\u3084\u3057\u3066\u304B\u3089\u30012\u3064\u306E\u30C7\u30FC\u30BF\u3092SSD\u3078\u3002",
      ruleBanner: RULE_MULTI_GEM
    }),
    // E06: Linked Sync Cool & Drain (5 pins, 1 linked pair)
    () => ({
      archetypeId: "e06_linked_sync_cool",
      difficulty: "easy",
      openingRole: "linked_prep",
      solutionPattern: "linked_sync",
      chambers: [
        { id: "c_water", x: 0.24, y: 0.15, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.74, y: 0.15, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.28, y: 0.47, w: 0.26, h: 0.16, role: "normal", shape: "funnel" },
        { id: "c_bomb", x: 0.74, y: 0.47, w: 0.25, h: 0.16, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.34, y: 0.83, w: 0.3, h: 0.16, role: "chest", shape: "rect" },
        { id: "c_drain", x: 0.78, y: 0.83, w: 0.22, h: 0.16, role: "drain", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_lava", to: "c_chest", pinId: "p3" },
        { id: "ch4", from: "c_bomb", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_bomb", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p4", ["ch4"], "right", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "right", { tPos: 0.44 }),
        pin("p3", ["ch3"], "left"),
        pin("p5", ["ch5"], "right", { tPos: 0.56 })
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_lava: ["lava"],
        c_bomb: ["bomb"],
        c_chest: [],
        c_drain: []
      },
      gimmickHint: "\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u304F\u3068\u51B7\u5374\u3068\u30D0\u30B0\u9694\u96E2\u304C\u540C\u6642\u306B\u9032\u3080\u3088\u3002\u4E0B\u306E\u7F60\u30B7\u30E3\u30C3\u30BF\u30FC\u306B\u6CE8\u610F\u3002",
      ruleBanner: RULE_LINK
    }),
    // E07: Stepped 2-Stage Water Cascade (4 pins)
    () => ({
      archetypeId: "e07_water_bridge_stairs",
      difficulty: "easy",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_deliver",
      chambers: [
        { id: "c_water", x: 0.24, y: 0.14, w: 0.23, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.76, y: 0.22, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_step", x: 0.3, y: 0.42, w: 0.24, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_lava", x: 0.56, y: 0.62, w: 0.28, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.56, y: 0.87, w: 0.3, h: 0.14, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_step", pinId: "p1" },
        { id: "ch2", from: "c_step", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_lava", to: "c_chest", pinId: "p4" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right")
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_step: [],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u51B7\u5374\u30D1\u30EB\u30B9\u30922\u6BB5\u968E\u306E\u56DE\u8DEF\u3067\u4E0B\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u307E\u3067\u9001\u3063\u3066\u51B7\u3084\u305D\u3046\u3002"
    }),
    // E08: Stacked Two Gems Above Drained Hazard (4 pins)
    () => ({
      archetypeId: "e08_stacked_gems_drain",
      difficulty: "easy",
      openingRole: "drain_hazard",
      solutionPattern: "multi_gem_sequence",
      chambers: [
        { id: "c_gem1", x: 0.36, y: 0.13, w: 0.25, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_gem2", x: 0.36, y: 0.37, w: 0.25, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_mid", x: 0.36, y: 0.62, w: 0.27, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.78, y: 0.8, w: 0.22, h: 0.15, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.36, y: 0.87, w: 0.3, h: 0.14, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_gem2", pinId: "p1" },
        { id: "ch2", from: "c_gem2", to: "c_mid", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_mid", to: "c_chest", pinId: "p4", priority: 0 }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "left")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_gem2: ["gem"],
        c_mid: ["bomb"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u4E0B\u306E\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u843D\u3068\u3057\u3066\u304B\u3089\u3001\u7E26\u306B\u4E26\u3093\u30602\u3064\u306E\u30C7\u30FC\u30BF\u3092\u9806\u306B\u8EE2\u9001\u3057\u3088\u3046\u3002",
      ruleBanner: RULE_MULTI_GEM
    }),
    // E09: Key Through Drained Mid-Chamber (4 pins)
    () => ({
      archetypeId: "e09_key_drain_mid",
      difficulty: "easy",
      openingRole: "drain_hazard",
      solutionPattern: "key_then_drain",
      chambers: [
        { id: "c_gem", x: 0.24, y: 0.2, w: 0.24, h: 0.15, role: "normal", shape: "hex" },
        { id: "c_key", x: 0.66, y: 0.14, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_mid", x: 0.66, y: 0.44, w: 0.25, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.74, w: 0.2, h: 0.15, role: "drain", shape: "rect" },
        { id: "c_keyhole", x: 0.54, y: 0.76, w: 0.22, h: 0.15, role: "keyhole", shape: "rect" },
        { id: "c_chest", x: 0.24, y: 0.82, w: 0.26, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_mid", pinId: "p1" },
        { id: "ch2", from: "c_mid", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_keyhole", pinId: "p3", priority: 0 },
        { id: "ch4", from: "c_gem", to: "c_chest", pinId: "p4", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "right"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "left")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_key: ["key"],
        c_mid: ["bomb"],
        c_drain: [],
        c_keyhole: [],
        c_chest: []
      },
      gimmickHint: "\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u6368\u3066\u3066\u304B\u3089\u3001\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3092\u8A8D\u8A3C\u30DD\u30FC\u30C8\u3078\u843D\u3068\u3057\u3066\u30ED\u30C3\u30AF\u89E3\u9664\u3057\u3088\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // E10: Linked Twin Gems with Mid Bomb (4 pins)
    () => ({
      archetypeId: "e10_linked_twin_gems",
      difficulty: "easy",
      openingRole: "drain_hazard",
      solutionPattern: "linked_hazard_clear",
      chambers: [
        { id: "c_gem1", x: 0.22, y: 0.16, w: 0.22, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_gem2", x: 0.62, y: 0.16, w: 0.22, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_mid", x: 0.56, y: 0.49, w: 0.25, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.8, w: 0.2, h: 0.15, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.44, y: 0.83, w: 0.3, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_chest", pinId: "p1" },
        { id: "ch2", from: "c_gem2", to: "c_mid", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_mid", to: "c_chest", pinId: "p4", priority: 0 }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "right", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "left")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_gem2: ["gem"],
        c_mid: ["bomb"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u30C7\u30FC\u30BF\u306E\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u304F\u524D\u306B\u3001\u4E2D\u592E\u306E\u8D64\u3044\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u843D\u3068\u3057\u3066\u304A\u3053\u3046\u3002",
      ruleBanner: RULE_LINK
    }),
    // E11: Spine Bypass with Side Cooling & Trapped Bomb (5 pins)
    () => ({
      archetypeId: "e11_spine_cool_bypass",
      difficulty: "easy",
      openingRole: "cool_lava",
      solutionPattern: "bypass_detour",
      chambers: [
        { id: "c_gem", x: 0.5, y: 0.13, w: 0.24, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.19, y: 0.36, w: 0.21, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_mid", x: 0.5, y: 0.38, w: 0.24, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_bomb", x: 0.81, y: 0.42, w: 0.21, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_lava", x: 0.5, y: 0.64, w: 0.28, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.88, w: 0.3, h: 0.13, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_mid", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_bomb", to: "c_lava", pinId: "p4" },
        { id: "ch5", from: "c_lava", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "right"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_water: ["water"],
        c_mid: [],
        c_bomb: ["bomb"],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u6A2A\u306E\u30D0\u30B0\u306F\u9589\u3058\u8FBC\u3081\u305F\u307E\u307E\u89E6\u3089\u305A\u3001\u51B7\u5374\u30D1\u30EB\u30B9\u3067\u4E0B\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u3084\u305D\u3046\u3002",
      ruleBanner: RULE_BYPASS
    }),
    // E12: Combined Bomb Drain + Water Cooling (5 pins)
    () => ({
      archetypeId: "e12_drain_and_cool_5",
      difficulty: "easy",
      openingRole: "drain_hazard",
      solutionPattern: "drain_then_cool",
      chambers: [
        { id: "c_gem", x: 0.5, y: 0.13, w: 0.24, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.2, y: 0.36, w: 0.21, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_mid", x: 0.56, y: 0.39, w: 0.25, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_lava", x: 0.36, y: 0.63, w: 0.26, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.8, y: 0.68, w: 0.21, h: 0.14, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.44, y: 0.88, w: 0.3, h: 0.13, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid", pinId: "p1" },
        { id: "ch2", from: "c_mid", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_water", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_mid", to: "c_lava", pinId: "p4", priority: 0 },
        { id: "ch5", from: "c_lava", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "right"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "left")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_water: ["water"],
        c_mid: ["bomb"],
        c_lava: ["lava"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u6368\u3066\u3066\u3001\u4E0B\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3066\u304B\u3089\u30C7\u30FC\u30BF\u3092\u8EE2\u9001\u3057\u3088\u3046\u3002"
    })
  ];
  var NORMAL_ARCHETYPES = [
    // N01: Linked Water Split into Dual Lava Chambers (6 pins, 2 linked pairs)
    () => ({
      archetypeId: "n01_water_split_dual_lava",
      difficulty: "normal",
      openingRole: "linked_prep",
      solutionPattern: "dual_cool_cascade",
      chambers: [
        { id: "c_gem1", x: 0.21, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem2", x: 0.79, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_lava1", x: 0.26, y: 0.5, w: 0.25, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_lava2", x: 0.74, y: 0.5, w: 0.25, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.84, w: 0.34, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_lava1", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava2", pinId: "p2" },
        { id: "ch3", from: "c_gem1", to: "c_lava1", pinId: "p3" },
        { id: "ch4", from: "c_gem2", to: "c_lava2", pinId: "p4" },
        { id: "ch5", from: "c_lava1", to: "c_chest", pinId: "p5" },
        { id: "ch6", from: "c_lava2", to: "c_chest", pinId: "p6" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1", tPos: 0.58 }),
        pin("p2", ["ch2"], "right", { linkGroup: "L1", tPos: 0.58 }),
        pin("p3", ["ch3"], "left", { tPos: 0.44 }),
        pin("p4", ["ch4"], "right", { tPos: 0.44 }),
        pin("p5", ["ch5"], "left"),
        pin("p6", ["ch6"], "right")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_gem2: ["gem"],
        c_lava1: ["lava"],
        c_lava2: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3067\u51B7\u5374\u30D1\u30EB\u30B9\u3092\u5DE6\u53F3\u540C\u6642\u306B\u6D41\u305B\u3070\u30012\u7B87\u6240\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u4E00\u5EA6\u306B\u51B7\u3084\u305B\u308B\u3088\u3002",
      ruleBanner: RULE_LINK
    }),
    // N02: Key Above Lava Cooling (5 pins)
    () => ({
      archetypeId: "n02_key_above_lava",
      difficulty: "normal",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_key",
      chambers: [
        { id: "c_water", x: 0.22, y: 0.14, w: 0.22, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_key", x: 0.52, y: 0.14, w: 0.22, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.8, y: 0.22, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.36, y: 0.47, w: 0.26, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_keyhole", x: 0.36, y: 0.82, w: 0.24, h: 0.15, role: "keyhole", shape: "rect" },
        { id: "c_chest", x: 0.74, y: 0.82, w: 0.28, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_key", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_lava", to: "c_keyhole", pinId: "p3" },
        { id: "ch4", from: "c_gem", to: "c_chest", pinId: "p4", lockedByKey: true },
        { id: "ch5", from: "c_lava", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right", { tPos: 0.58 })
      ],
      initialContents: {
        c_water: ["water"],
        c_key: ["key"],
        c_gem: ["gem"],
        c_lava: ["lava"],
        c_keyhole: [],
        c_chest: []
      },
      gimmickHint: "\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3066\u304B\u3089\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3092\u8A8D\u8A3C\u30DD\u30FC\u30C8\u3078\u904B\u3073\u3001\u30ED\u30C3\u30AF\u56DE\u8DEF\u3092\u958B\u3051\u3088\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // N03: Linked Hazard Trap with Water & Drain (5 pins)
    () => ({
      archetypeId: "n03_linked_hazard_trap",
      difficulty: "normal",
      openingRole: "drain_hazard",
      solutionPattern: "linked_hazard_clear",
      chambers: [
        { id: "c_gem", x: 0.28, y: 0.14, w: 0.24, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_bomb", x: 0.74, y: 0.14, w: 0.23, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_water", x: 0.18, y: 0.46, w: 0.2, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_mid", x: 0.48, y: 0.46, w: 0.28, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.82, y: 0.56, w: 0.2, h: 0.15, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.48, y: 0.83, w: 0.3, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid", pinId: "p1" },
        { id: "ch2", from: "c_bomb", to: "c_mid", pinId: "p2" },
        { id: "ch3", from: "c_bomb", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_water", to: "c_mid", pinId: "p4" },
        { id: "ch5", from: "c_mid", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1", tPos: 0.44 }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "right")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_bomb: ["bomb"],
        c_water: ["water"],
        c_mid: ["lava"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u30C7\u30FC\u30BF\u3068\u30D0\u30B0\u306E\u30B7\u30E3\u30C3\u30BF\u30FC\u304C\u9023\u52D5\u3057\u3066\u3044\u308B\u3088\u3002\u5148\u306B\u30D0\u30B0\u9694\u96E2\u3068\u8D64\u71B1\u30C1\u30C3\u30D7\u51B7\u5374\u3092\u6E08\u307E\u305B\u3088\u3046\u3002",
      ruleBanner: RULE_LINK
    }),
    // N04: Twin Gem Key Vault (5 pins)
    () => ({
      archetypeId: "n04_twin_gem_key_vault",
      difficulty: "normal",
      openingRole: "unlock_key",
      solutionPattern: "multi_gem_sequence",
      chambers: [
        { id: "c_gem1", x: 0.22, y: 0.14, w: 0.22, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_key", x: 0.52, y: 0.14, w: 0.22, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_gem2", x: 0.8, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_mid", x: 0.52, y: 0.46, w: 0.26, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.82, y: 0.58, w: 0.2, h: 0.14, role: "drain", shape: "rect" },
        { id: "c_keyhole", x: 0.24, y: 0.62, w: 0.22, h: 0.14, role: "keyhole", shape: "rect" },
        { id: "c_chest", x: 0.52, y: 0.86, w: 0.32, h: 0.15, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_gem1", to: "c_chest", pinId: "p2", lockedByKey: true },
        { id: "ch3", from: "c_gem2", to: "c_mid", pinId: "p3" },
        { id: "ch4", from: "c_mid", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_mid", to: "c_chest", pinId: "p5", priority: 0 }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { tPos: 0.55 }),
        pin("p2", ["ch2"], "left", { tPos: 0.38 }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_key: ["key"],
        c_gem2: ["gem"],
        c_mid: ["bomb"],
        c_drain: [],
        c_keyhole: [],
        c_chest: []
      },
      gimmickHint: "\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3067\u8A8D\u8A3C\u89E3\u9664\u3057\u3001\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u6368\u3066\u30662\u3064\u306E\u30C7\u30FC\u30BF\u3092SSD\u3078\u3002",
      ruleBanner: RULE_KEY
    }),
    // N05: Bypass Around Linked Bomb Trap (5 pins)
    () => ({
      archetypeId: "n05_bypass_linked_bomb",
      difficulty: "normal",
      openingRole: "bypass_open",
      solutionPattern: "bypass_detour",
      chambers: [
        { id: "c_gem", x: 0.5, y: 0.13, w: 0.24, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.2, y: 0.28, w: 0.2, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_safe", x: 0.24, y: 0.58, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_trap", x: 0.76, y: 0.44, w: 0.23, h: 0.15, role: "normal", shape: "rect" },
        { id: "c_chest", x: 0.5, y: 0.85, w: 0.32, h: 0.15, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_safe", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_safe", pinId: "p2" },
        { id: "ch3", from: "c_safe", to: "c_chest", pinId: "p3" },
        { id: "ch4", from: "c_gem", to: "c_trap", pinId: "p4" },
        { id: "ch5", from: "c_trap", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right", { linkGroup: "L1" }),
        pin("p5", ["ch5"], "right", { linkGroup: "L1" })
      ],
      initialContents: {
        c_gem: ["gem"],
        c_water: ["water"],
        c_safe: ["lava"],
        c_trap: ["bomb"],
        c_chest: []
      },
      gimmickHint: "\u8FD1\u9053\u306E\u56DE\u8DEF\u306F\u30D0\u30B0\u3068\u9023\u52D5\u3059\u308B\u7F60\u3060\u3088\u3002\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3066\u5B89\u5168\u30EB\u30FC\u30C8\u3092\u901A\u308D\u3046\u3002",
      ruleBanner: RULE_BYPASS
    }),
    // N06: Linked Gem-First Opening (5 pins)
    () => ({
      archetypeId: "n06_gem_first_link",
      difficulty: "normal",
      openingRole: "deliver_gem",
      solutionPattern: "gem_first_then_clear",
      chambers: [
        { id: "c_gem1", x: 0.24, y: 0.16, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.54, y: 0.16, w: 0.22, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem2", x: 0.8, y: 0.16, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.68, y: 0.5, w: 0.26, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.44, y: 0.84, w: 0.34, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_chest", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem2", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_lava", to: "c_chest", pinId: "p4" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right")
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_gem2: ["gem"],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u7247\u65B9\u306E\u30C7\u30FC\u30BF\u3092\u5148\u306B\u4FDD\u5B58\u3059\u308B\u3068\u9023\u52D5\u3057\u3066\u51B7\u5374\u30D1\u30EB\u30B9\u304C\u6D41\u308C\u3001\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u3084\u3057\u3066\u304F\u308C\u308B\u3088\u3002",
      ruleBanner: RULE_LINK
    }),
    // N07: Double Vertical Lava Cascade (6 pins)
    () => ({
      archetypeId: "n07_double_lava_cascade",
      difficulty: "normal",
      openingRole: "cool_lava",
      solutionPattern: "dual_cool_cascade",
      chambers: [
        { id: "c_w1", x: 0.21, y: 0.12, w: 0.21, h: 0.13, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.51, y: 0.12, w: 0.22, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_w2", x: 0.8, y: 0.12, w: 0.21, h: 0.13, role: "normal", shape: "rect" },
        { id: "c_l1", x: 0.36, y: 0.39, w: 0.26, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_l2", x: 0.62, y: 0.63, w: 0.26, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.19, y: 0.72, w: 0.2, h: 0.14, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.58, y: 0.88, w: 0.3, h: 0.13, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_w1", to: "c_l1", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_l1", pinId: "p2" },
        { id: "ch3", from: "c_l1", to: "c_l2", pinId: "p3", priority: 0 },
        { id: "ch4", from: "c_w2", to: "c_l2", pinId: "p4" },
        { id: "ch5", from: "c_l1", to: "c_drain", pinId: "p5" },
        { id: "ch6", from: "c_l2", to: "c_chest", pinId: "p6" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left"),
        pin("p6", ["ch6"], "left")
      ],
      initialContents: {
        c_w1: ["water"],
        c_gem: ["gem"],
        c_w2: ["water"],
        c_l1: ["lava"],
        c_l2: ["lava"],
        c_drain: [],
        c_chest: []
      },
      gimmickHint: "\u4E0A\u4E0B2\u7B87\u6240\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u305D\u308C\u305E\u308C\u306E\u51B7\u5374\u30D1\u30EB\u30B9\u3067\u51B7\u3084\u3057\u3066\u304B\u3089\u30C7\u30FC\u30BF\u3092\u9001\u308D\u3046\u3002"
    }),
    // N08: Key & Linked Cooling Bridge (5 pins)
    () => ({
      archetypeId: "n08_key_linked_bridge",
      difficulty: "normal",
      openingRole: "unlock_key",
      solutionPattern: "key_unlock_route",
      chambers: [
        { id: "c_key", x: 0.22, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.52, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.8, y: 0.14, w: 0.21, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_keyhole", x: 0.22, y: 0.5, w: 0.22, h: 0.15, role: "keyhole", shape: "rect" },
        { id: "c_lava", x: 0.64, y: 0.49, w: 0.26, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.54, y: 0.84, w: 0.32, h: 0.15, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_lava", to: "c_chest", pinId: "p4", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right")
      ],
      initialContents: {
        c_key: ["key"],
        c_water: ["water"],
        c_gem: ["gem"],
        c_keyhole: [],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u30AD\u30FC\u3068\u51B7\u5374\u30D1\u30EB\u30B9\u306E\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u5148\u306B\u958B\u3051\u3070\u3001\u8A8D\u8A3C\u89E3\u9664\u3068\u51B7\u5374\u304C\u4E00\u6C17\u306B\u5B8C\u4E86\u3059\u308B\u3088\u3002",
      ruleBanner: RULE_KEY_LINK
    }),
    // N09: Zigzag Drain & Cool Corridor (5 pins)
    () => ({
      archetypeId: "n09_zigzag_drain_cool",
      difficulty: "normal",
      openingRole: "drain_hazard",
      solutionPattern: "drain_then_cool",
      chambers: [
        { id: "c_gem", x: 0.76, y: 0.13, w: 0.23, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.22, y: 0.16, w: 0.22, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_mid1", x: 0.72, y: 0.39, w: 0.24, h: 0.14, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.5, y: 0.62, w: 0.2, h: 0.14, role: "drain", shape: "rect" },
        { id: "c_mid2", x: 0.24, y: 0.58, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.36, y: 0.87, w: 0.3, h: 0.14, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid1", pinId: "p1" },
        { id: "ch2", from: "c_mid1", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_mid1", to: "c_mid2", pinId: "p3", priority: 0 },
        { id: "ch4", from: "c_water", to: "c_mid2", pinId: "p4" },
        { id: "ch5", from: "c_mid2", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "right"),
        pin("p2", ["ch2"], "right", { tPos: 0.55 }),
        pin("p3", ["ch3"], "left", { tPos: 0.35 }),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "left")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_water: ["water"],
        c_mid1: ["bomb"],
        c_drain: [],
        c_mid2: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u30D0\u30B0\u3092\u4E2D\u592E\u306E\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u843D\u3068\u3057\u3001\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3066\u304B\u3089\u30B8\u30B0\u30B6\u30B0\u306B\u8EE2\u9001\u3057\u3088\u3046\u3002"
    }),
    // N10: Key-Unlocked Safe Detour Around Uncoolable Lava (5 pins)
    () => ({
      archetypeId: "n10_key_detour_bypass",
      difficulty: "normal",
      openingRole: "unlock_key",
      solutionPattern: "bypass_detour",
      chambers: [
        { id: "c_gem", x: 0.5, y: 0.14, w: 0.24, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_key", x: 0.2, y: 0.16, w: 0.2, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_keyhole", x: 0.2, y: 0.52, w: 0.2, h: 0.15, role: "keyhole", shape: "rect" },
        { id: "c_detour", x: 0.46, y: 0.5, w: 0.22, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_lava", x: 0.8, y: 0.5, w: 0.22, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.54, y: 0.85, w: 0.32, h: 0.15, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_detour", pinId: "p2", lockedByKey: true, priority: 0 },
        { id: "ch3", from: "c_detour", to: "c_chest", pinId: "p3" },
        { id: "ch4", from: "c_gem", to: "c_lava", pinId: "p4" },
        { id: "ch5", from: "c_lava", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left"),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right")
      ],
      initialContents: {
        c_gem: ["gem"],
        c_key: ["key"],
        c_keyhole: [],
        c_detour: [],
        c_lava: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u3053\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u306F\u51B7\u3084\u305B\u306A\u3044\u3088\u3002\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3067\u4E2D\u592E\u306E\u5B89\u5168\u306A\u8FC2\u56DE\u56DE\u8DEF\u3092\u958B\u3051\u3088\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // N11: X-Crossing Glass Chutes Vault (5 pins)
    () => ({
      archetypeId: "n11_cross_chutes_vault",
      difficulty: "normal",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_deliver",
      chambers: [
        { id: "c_water", x: 0.24, y: 0.14, w: 0.23, h: 0.14, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.76, y: 0.14, w: 0.23, h: 0.14, role: "normal", shape: "hex" },
        { id: "c_mid_l", x: 0.24, y: 0.5, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.76, y: 0.5, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.84, w: 0.32, h: 0.16, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_mid_r", pinId: "p1" },
        { id: "ch2", from: "c_gem", to: "c_mid_l", pinId: "p2" },
        { id: "ch3", from: "c_mid_l", to: "c_mid_r", pinId: "p3" },
        { id: "ch4", from: "c_mid_r", to: "c_chest", pinId: "p4" },
        { id: "ch5", from: "c_mid_l", to: "c_chest", pinId: "p5" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { tPos: 0.3 }),
        pin("p2", ["ch2"], "right", { tPos: 0.3 }),
        pin("p3", ["ch3"], "left", { tPos: 0.5 }),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left")
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_mid_l: ["bomb"],
        c_mid_r: ["lava"],
        c_chest: []
      },
      gimmickHint: "\u4EA4\u5DEE\u3059\u308B\u8EE2\u9001\u56DE\u8DEF\u306B\u6CE8\u76EE\u3002\u5148\u306B\u51B7\u5374\u30D1\u30EB\u30B9\u3092\u9001\u308A\u3001\u30D0\u30B0\u3092\u907F\u3051\u3066\u30C7\u30FC\u30BF\u3092\u5C0E\u3053\u3046\u3002"
    }),
    // N12: Linked Water+Key After Bomb Drain (6 pins)
    () => ({
      archetypeId: "n12_linked_water_key_drain",
      difficulty: "normal",
      openingRole: "drain_hazard",
      solutionPattern: "linked_sync",
      chambers: [
        { id: "c_water", x: 0.22, y: 0.13, w: 0.21, h: 0.13, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.52, y: 0.13, w: 0.21, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_key", x: 0.8, y: 0.13, w: 0.21, h: 0.13, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.3, y: 0.45, w: 0.24, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.68, y: 0.45, w: 0.23, h: 0.15, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.86, y: 0.76, w: 0.18, h: 0.14, role: "drain", shape: "rect" },
        { id: "c_keyhole", x: 0.6, y: 0.82, w: 0.2, h: 0.14, role: "keyhole", shape: "rect" },
        { id: "c_chest", x: 0.28, y: 0.84, w: 0.27, h: 0.15, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_key", to: "c_mid_r", pinId: "p2" },
        { id: "ch3", from: "c_mid_r", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_mid_r", to: "c_keyhole", pinId: "p4", priority: 0 },
        { id: "ch5", from: "c_gem", to: "c_lava", pinId: "p5" },
        { id: "ch6", from: "c_lava", to: "c_chest", pinId: "p6", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "right", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "right", { tPos: 0.42 }),
        pin("p6", ["ch6"], "left")
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_key: ["key"],
        c_lava: ["lava"],
        c_mid_r: ["bomb"],
        c_drain: [],
        c_keyhole: [],
        c_chest: []
      },
      gimmickHint: "\u30D0\u30B0\u3092\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u6368\u3066\u3066\u304B\u3089\u51B7\u5374\u30D1\u30EB\u30B9\u3068\u30AD\u30FC\u306E\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u3051\u3070\u6E96\u5099\u5B8C\u4E86\u3060\u3088\u3002",
      ruleBanner: RULE_KEY_LINK
    })
  ];
  var HARD_ARCHETYPES = [
    // H01: Grand Twin-Link Relay Vault (8 pins, 4 tiers, 2 gems, bomb + lava + water + linked pair)
    () => ({
      archetypeId: "h01_grand_twin_link",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "linked_hazard_clear",
      isLargeMap: true,
      chambers: [
        { id: "c_gem1", x: 0.19, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_bomb", x: 0.81, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_lava", x: 0.3, y: 0.34, w: 0.24, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_gem2", x: 0.72, y: 0.34, w: 0.22, h: 0.11, role: "normal", shape: "hex" },
        { id: "c_relay", x: 0.46, y: 0.61, w: 0.26, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.61, w: 0.18, h: 0.11, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.46, y: 0.91, w: 0.3, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_bomb", to: "c_gem2", pinId: "p3" },
        { id: "ch4", from: "c_bomb", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_lava", to: "c_relay", pinId: "p5" },
        { id: "ch6", from: "c_gem2", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "left", { linkGroup: "L1", tPos: 0.44 }),
        pin("p2", ["ch2"], "left"),
        pin("p4", ["ch4"], "right", { tPos: 0.5 }),
        pin("p5", ["ch5"], "left"),
        pin("p6", ["ch6"], "right"),
        pin("p7", ["ch7"], "left", { tPos: 0.26 })
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_bomb: ["bomb"],
        c_lava: ["lava"],
        c_gem2: ["gem"],
        c_relay: [],
        c_drain: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.21 }],
      gimmickHint: "\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u306E\u524D\u306B\u30D0\u30B0\u9694\u96E2\u3068\u51B7\u5374\u3092\u6E08\u307E\u305B\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u7AEF\u306B\u5BC4\u3063\u305F\u9699\u306B\u6700\u7D42\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u3053\u3046\u3002",
      ruleBanner: RULE_LINK
    }),
    // H02: Double Lava Key Relay Vault (8 pins, 4 tiers)
    () => ({
      archetypeId: "h02_double_lava_key_vault",
      difficulty: "hard",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_key",
      isLargeMap: true,
      chambers: [
        { id: "c_w1", x: 0.19, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_key", x: 0.48, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_w2", x: 0.8, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_l1", x: 0.28, y: 0.34, w: 0.23, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_gem", x: 0.6, y: 0.3, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_l2", x: 0.75, y: 0.5, w: 0.23, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_keyhole", x: 0.2, y: 0.66, w: 0.2, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_relay", x: 0.56, y: 0.64, w: 0.23, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.56, y: 0.91, w: 0.28, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_w1", to: "c_l1", pinId: "p1" },
        { id: "ch2", from: "c_key", to: "c_l1", pinId: "p2" },
        { id: "ch3", from: "c_l1", to: "c_keyhole", pinId: "p3" },
        { id: "ch4", from: "c_w2", to: "c_l2", pinId: "p4" },
        { id: "ch5", from: "c_gem", to: "c_l2", pinId: "p5" },
        { id: "ch6", from: "c_l2", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right", { tPos: 0.42 }),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left", { tPos: 0.54 }),
        pin("p6", ["ch6"], "right"),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_w1: ["water"],
        c_key: ["key"],
        c_w2: ["water"],
        c_l1: ["lava"],
        c_gem: ["gem"],
        c_l2: ["lava"],
        c_keyhole: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.21 }],
      gimmickHint: "2\u7B87\u6240\u306E\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3066\u8A8D\u8A3C\u3092\u89E3\u9664\u3057\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u9699\u3092\u898B\u3066\u30C7\u30FC\u30BF\u3092SSD\u3078\u843D\u3068\u305D\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // H03: 5-Tier Linked Symphony Tower (8 pins, 5 tiers)
    () => ({
      archetypeId: "h03_dual_link_symphony",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "linked_sync",
      isLargeMap: true,
      chambers: [
        { id: "c_water", x: 0.23, y: 0.08, w: 0.21, h: 0.095, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.74, y: 0.08, w: 0.21, h: 0.095, role: "normal", shape: "hex" },
        { id: "c_mid_l", x: 0.24, y: 0.29, w: 0.23, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.66, y: 0.29, w: 0.23, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_low", x: 0.54, y: 0.5, w: 0.24, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.85, y: 0.55, w: 0.18, h: 0.1, role: "drain", shape: "rect" },
        { id: "c_relay", x: 0.52, y: 0.67, w: 0.24, h: 0.095, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.52, y: 0.92, w: 0.3, h: 0.1, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_mid_l", pinId: "p1" },
        { id: "ch2", from: "c_mid_l", to: "c_low", pinId: "p2" },
        { id: "ch3", from: "c_gem", to: "c_mid_r", pinId: "p3" },
        { id: "ch4", from: "c_mid_r", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_mid_r", to: "c_low", pinId: "p5", priority: 0 },
        { id: "ch6", from: "c_low", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right", { linkGroup: "L1" }),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right", { tPos: 0.52 }),
        pin("p6", ["ch6"], "left"),
        pin("p7", ["ch7"], "right", { tPos: 0.25 })
      ],
      initialContents: {
        c_water: ["water"],
        c_gem: ["gem"],
        c_mid_l: ["lava"],
        c_mid_r: ["bomb"],
        c_low: [],
        c_drain: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u30D0\u30B0\u9694\u96E2\u3068\u51B7\u5374\u5F8C\u306B\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u304D\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u77AC\u9593\u306B\u6700\u4E0B\u6BB5\u3092\u958B\u3053\u3046\u3002",
      ruleBanner: RULE_LINK
    }),
    // H04: Triple Gem Multi-Tier Vault (8 pins, 4 tiers, 3 gems!)
    () => ({
      archetypeId: "h04_triple_gem_vault",
      difficulty: "hard",
      openingRole: "cool_lava",
      solutionPattern: "multi_gem_sequence",
      isLargeMap: true,
      chambers: [
        { id: "c_gem1", x: 0.19, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_gem2", x: 0.5, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_gem3", x: 0.81, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.16, y: 0.35, w: 0.18, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_lava", x: 0.5, y: 0.36, w: 0.26, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_bomb", x: 0.84, y: 0.36, w: 0.18, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_relay", x: 0.5, y: 0.62, w: 0.26, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.91, w: 0.32, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_lava", pinId: "p1" },
        { id: "ch2", from: "c_gem2", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem3", to: "c_lava", pinId: "p3" },
        { id: "ch4", from: "c_water", to: "c_lava", pinId: "p4" },
        { id: "ch5", from: "c_bomb", to: "c_relay", pinId: "p5" },
        { id: "ch6", from: "c_lava", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { tPos: 0.38 }),
        pin("p2", ["ch2"], "left", { tPos: 0.6 }),
        pin("p3", ["ch3"], "right", { tPos: 0.38 }),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "right"),
        pin("p6", ["ch6"], "left"),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_gem2: ["gem"],
        c_gem3: ["gem"],
        c_water: ["water"],
        c_lava: ["lava"],
        c_bomb: ["bomb"],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u6A2A\u306E\u30D0\u30B0\u3092\u9589\u3058\u8FBC\u3081\u305F\u307E\u307E\u4E2D\u592E\u3092\u51B7\u5374\u3057\u30013\u3064\u306E\u30C7\u30FC\u30BF\u3092\u4E2D\u7D99\u533A\u753B\u306B\u96C6\u3081\u3066\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u9699\u306B\u901A\u305D\u3046\u3002",
      ruleBanner: RULE_MULTI_GEM
    }),
    // H05: Key-Bomb Linked Swap + Lava Relay (7 pins, 4 tiers)
    () => ({
      archetypeId: "h05_key_bomb_swap",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "key_then_drain",
      isLargeMap: true,
      chambers: [
        { id: "c_key", x: 0.21, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.09, w: 0.19, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_bomb", x: 0.79, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_keyhole", x: 0.18, y: 0.38, w: 0.2, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_gem", x: 0.56, y: 0.36, w: 0.21, h: 0.11, role: "normal", shape: "hex" },
        { id: "c_drain", x: 0.85, y: 0.39, w: 0.18, h: 0.11, role: "drain", shape: "rect" },
        { id: "c_lava", x: 0.5, y: 0.62, w: 0.26, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.91, w: 0.3, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_bomb", to: "c_gem", pinId: "p2" },
        { id: "ch3", from: "c_bomb", to: "c_drain", pinId: "p3" },
        { id: "ch4", from: "c_water", to: "c_lava", pinId: "p4" },
        { id: "ch5", from: "c_gem", to: "c_lava", pinId: "p5" },
        { id: "ch6", from: "c_lava", to: "c_chest", pinId: "p6", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1", tPos: 0.45 }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "left", { tPos: 0.46 }),
        pin("p5", ["ch5"], "right"),
        pin("p6", ["ch6"], "left", { tPos: 0.26 })
      ],
      initialContents: {
        c_key: ["key"],
        c_water: ["water"],
        c_bomb: ["bomb"],
        c_keyhole: [],
        c_gem: ["gem"],
        c_drain: [],
        c_lava: ["lava"],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch6", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u5148\u306B\u30D0\u30B0\u3092\u9694\u96E2\u3057\u3066\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u3001\u9023\u52D5\u30AD\u30FC\u89E3\u9664\u5F8C\u306F\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u9699\u3092\u72D9\u304A\u3046\u3002",
      ruleBanner: RULE_KEY_LINK
    }),
    // H06: Outer Key Bypass Around Dual Central Hazards (8 pins, 4 tiers)
    () => ({
      archetypeId: "h06_outer_key_bypass",
      difficulty: "hard",
      openingRole: "unlock_key",
      solutionPattern: "bypass_detour",
      isLargeMap: true,
      chambers: [
        { id: "c_key", x: 0.19, y: 0.09, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.5, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.81, y: 0.09, w: 0.19, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_keyhole", x: 0.18, y: 0.37, w: 0.19, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_bomb", x: 0.48, y: 0.37, w: 0.2, h: 0.11, role: "normal", shape: "rect" },
        { id: "c_lava", x: 0.79, y: 0.37, w: 0.22, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_relay", x: 0.56, y: 0.63, w: 0.25, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.56, y: 0.91, w: 0.3, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem", to: "c_lava", pinId: "p3", lockedByKey: true },
        { id: "ch4", from: "c_gem", to: "c_bomb", pinId: "p4" },
        { id: "ch5", from: "c_bomb", to: "c_relay", pinId: "p5" },
        { id: "ch6", from: "c_lava", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right"),
        pin("p3", ["ch3"], "right", { tPos: 0.44 }),
        pin("p4", ["ch4"], "left", { tPos: 0.55 }),
        pin("p5", ["ch5"], "left"),
        pin("p6", ["ch6"], "right"),
        pin("p7", ["ch7"], "left", { tPos: 0.26 })
      ],
      initialContents: {
        c_key: ["key"],
        c_gem: ["gem"],
        c_water: ["water"],
        c_keyhole: [],
        c_bomb: ["bomb"],
        c_lava: ["lava"],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.21 }],
      gimmickHint: "\u4E2D\u592E\u306E\u30D0\u30B0\u306F\u9589\u3058\u8FBC\u3081\u305F\u307E\u307E\u8FC2\u56DE\u3057\u3066\u4E2D\u7D99\u533A\u753B\u3078\u9001\u308A\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u9699\u306B\u901A\u305D\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // H07: Linked Split Water for Key & Twin Gems (8 pins, 4 tiers)
    () => ({
      archetypeId: "h07_split_water_key_gems",
      difficulty: "hard",
      openingRole: "linked_prep",
      solutionPattern: "dual_cool_cascade",
      isLargeMap: true,
      chambers: [
        { id: "c_key", x: 0.19, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_gem", x: 0.81, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_l1", x: 0.24, y: 0.35, w: 0.23, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_l2", x: 0.76, y: 0.35, w: 0.23, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_keyhole", x: 0.22, y: 0.64, w: 0.21, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_relay", x: 0.62, y: 0.62, w: 0.24, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.62, y: 0.91, w: 0.28, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_water", to: "c_l1", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_l2", pinId: "p2" },
        { id: "ch3", from: "c_key", to: "c_l1", pinId: "p3" },
        { id: "ch4", from: "c_l1", to: "c_keyhole", pinId: "p4" },
        { id: "ch5", from: "c_gem", to: "c_l2", pinId: "p5" },
        { id: "ch6", from: "c_l2", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1", tPos: 0.56 }),
        pin("p2", ["ch2"], "right", { linkGroup: "L1", tPos: 0.56 }),
        pin("p3", ["ch3"], "left", { tPos: 0.42 }),
        pin("p4", ["ch4"], "left"),
        pin("p5", ["ch5"], "right", { tPos: 0.42 }),
        pin("p6", ["ch6"], "right"),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_key: ["key"],
        c_water: ["water"],
        c_gem: ["gem", "gem"],
        c_l1: ["lava"],
        c_l2: ["lava"],
        c_keyhole: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.2 }],
      gimmickHint: "\u51B7\u5374\u30D1\u30EB\u30B9\u3092\u5DE6\u53F3\u3078\u540C\u6642\u5206\u5C90\u3057\u3066\u8A8D\u8A3C\u3092\u6E08\u307E\u305B\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u9699\u306B2\u3064\u306E\u30C7\u30FC\u30BF\u3092\u843D\u3068\u305D\u3046\u3002",
      ruleBanner: RULE_KEY_LINK
    }),
    // H08: 5-Tier Bomb + Lava + Key Cascade Tower (8 pins, 5 tiers)
    () => ({
      archetypeId: "h08_cascade_bomb_lava_key",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "drain_then_cool",
      isLargeMap: true,
      chambers: [
        { id: "c_gem", x: 0.5, y: 0.08, w: 0.21, h: 0.095, role: "normal", shape: "hex" },
        { id: "c_key", x: 0.18, y: 0.14, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_mid1", x: 0.5, y: 0.28, w: 0.23, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_water", x: 0.82, y: 0.28, w: 0.19, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_keyhole", x: 0.18, y: 0.49, w: 0.19, h: 0.1, role: "keyhole", shape: "rect" },
        { id: "c_mid2", x: 0.5, y: 0.49, w: 0.24, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.83, y: 0.52, w: 0.18, h: 0.1, role: "drain", shape: "rect" },
        { id: "c_relay", x: 0.5, y: 0.67, w: 0.24, h: 0.095, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.5, y: 0.92, w: 0.3, h: 0.1, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem", to: "c_mid1", pinId: "p1" },
        { id: "ch2", from: "c_mid1", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_mid1", to: "c_mid2", pinId: "p3", priority: 0 },
        { id: "ch4", from: "c_water", to: "c_mid2", pinId: "p4" },
        { id: "ch5", from: "c_key", to: "c_keyhole", pinId: "p5" },
        { id: "ch6", from: "c_mid2", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "right"),
        pin("p2", ["ch2"], "right", { tPos: 0.72 }),
        pin("p3", ["ch3"], "left"),
        pin("p4", ["ch4"], "right", { tPos: 0.28 }),
        pin("p5", ["ch5"], "left"),
        pin("p6", ["ch6"], "right"),
        pin("p7", ["ch7"], "left", { tPos: 0.25 })
      ],
      initialContents: {
        c_gem: ["gem"],
        c_key: ["key"],
        c_mid1: ["bomb"],
        c_water: ["water"],
        c_keyhole: [],
        c_mid2: ["lava"],
        c_drain: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u30D0\u30B0\u9694\u96E2\u30FB\u51B7\u5374\u30FB\u8A8D\u8A3C\u306E3\u6BB5\u69CB\u3048\u3092\u7247\u4ED8\u3051\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u77AC\u9593\u306B\u6700\u7D42\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u3053\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // H09: Twin Gem Cross-Link Rescue (8 pins, 4 tiers)
    () => ({
      archetypeId: "h09_twin_gem_cross_link",
      difficulty: "hard",
      openingRole: "deliver_gem",
      solutionPattern: "gem_first_then_clear",
      isLargeMap: true,
      chambers: [
        { id: "c_gem1", x: 0.2, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_gem2", x: 0.8, y: 0.09, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_lava", x: 0.45, y: 0.36, w: 0.24, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.79, y: 0.36, w: 0.21, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_relay", x: 0.44, y: 0.62, w: 0.25, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.66, w: 0.18, h: 0.11, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.44, y: 0.91, w: 0.3, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_relay", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem2", to: "c_mid_r", pinId: "p3" },
        { id: "ch4", from: "c_mid_r", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_mid_r", to: "c_lava", pinId: "p5", priority: 0 },
        { id: "ch6", from: "c_lava", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1", tPos: 0.42 }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left", { tPos: 0.5 }),
        pin("p6", ["ch6"], "left"),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_gem2: ["gem"],
        c_lava: ["lava"],
        c_mid_r: ["bomb"],
        c_relay: [],
        c_drain: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.21 }],
      gimmickHint: "\u9023\u52D5\u30671\u3064\u76EE\u3092\u4E2D\u7D99\u533A\u753B\u3078\u9001\u308A\u3064\u3064\u51B7\u5374\u3057\u3001\u30D0\u30B0\u9694\u96E2\u5F8C\u306B2\u3064\u76EE\u3082\u5408\u6D41\u3055\u305B\u3066\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u9699\u3092\u901A\u305D\u3046\u3002",
      ruleBanner: RULE_LINK
    }),
    // H10: Double Drain Key & Relay Vault (8 pins, 4 tiers)
    () => ({
      archetypeId: "h10_double_drain_key",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "key_then_drain",
      isLargeMap: true,
      chambers: [
        { id: "c_key", x: 0.24, y: 0.09, w: 0.21, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_gem", x: 0.76, y: 0.09, w: 0.21, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_mid_l", x: 0.24, y: 0.35, w: 0.22, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.76, y: 0.35, w: 0.22, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.5, y: 0.56, w: 0.19, h: 0.1, role: "drain", shape: "rect" },
        { id: "c_keyhole", x: 0.19, y: 0.65, w: 0.2, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_relay", x: 0.64, y: 0.64, w: 0.23, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.64, y: 0.91, w: 0.28, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_mid_l", pinId: "p1" },
        { id: "ch2", from: "c_mid_l", to: "c_drain", pinId: "p2" },
        { id: "ch3", from: "c_mid_l", to: "c_keyhole", pinId: "p3", priority: 0 },
        { id: "ch4", from: "c_gem", to: "c_mid_r", pinId: "p4" },
        { id: "ch5", from: "c_mid_r", to: "c_drain", pinId: "p5" },
        { id: "ch6", from: "c_mid_r", to: "c_relay", pinId: "p6", priority: 0 },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left"),
        pin("p2", ["ch2"], "right", { tPos: 0.44 }),
        pin("p3", ["ch3"], "left", { tPos: 0.62 }),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left", { tPos: 0.36 }),
        pin("p6", ["ch6"], "right", { tPos: 0.66 }),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_key: ["key"],
        c_gem: ["gem"],
        c_mid_l: ["bomb"],
        c_mid_r: ["bomb"],
        c_drain: [],
        c_keyhole: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.2 }],
      gimmickHint: "\u5DE6\u53F3\u306E\u30D0\u30B0\u3092\u4E2D\u592E\u3078\u9694\u96E2\u3057\u3066\u30AD\u30FC\u8A8D\u8A3C\u3092\u89E3\u9664\u3057\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u9699\u306BSSD\u3078\u901A\u305D\u3046\u3002",
      ruleBanner: RULE_KEY
    }),
    // H11: 5-Tier Hourglass Dual-Gem Vault (8 pins, 5 tiers)
    () => ({
      archetypeId: "h11_hourglass_vault",
      difficulty: "hard",
      openingRole: "cool_lava",
      solutionPattern: "cool_then_deliver",
      isLargeMap: true,
      chambers: [
        { id: "c_gem1", x: 0.19, y: 0.08, w: 0.19, h: 0.095, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.5, y: 0.08, w: 0.19, h: 0.095, role: "normal", shape: "rect" },
        { id: "c_gem2", x: 0.81, y: 0.08, w: 0.19, h: 0.095, role: "normal", shape: "hex" },
        { id: "c_neck", x: 0.5, y: 0.29, w: 0.26, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_lower", x: 0.5, y: 0.49, w: 0.26, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.62, w: 0.18, h: 0.1, role: "drain", shape: "rect" },
        { id: "c_relay", x: 0.46, y: 0.67, w: 0.24, h: 0.095, role: "normal", shape: "funnel" },
        { id: "c_chest", x: 0.46, y: 0.92, w: 0.3, h: 0.1, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_gem1", to: "c_neck", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_neck", pinId: "p2" },
        { id: "ch3", from: "c_gem2", to: "c_neck", pinId: "p3" },
        { id: "ch4", from: "c_neck", to: "c_lower", pinId: "p4" },
        { id: "ch5", from: "c_lower", to: "c_drain", pinId: "p5" },
        { id: "ch6", from: "c_lower", to: "c_relay", pinId: "p6", priority: 0 },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7" }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { tPos: 0.38 }),
        pin("p2", ["ch2"], "left", { tPos: 0.62 }),
        pin("p3", ["ch3"], "right", { tPos: 0.38 }),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "right"),
        pin("p6", ["ch6"], "left"),
        pin("p7", ["ch7"], "left", { tPos: 0.25 })
      ],
      initialContents: {
        c_gem1: ["gem"],
        c_water: ["water"],
        c_gem2: ["gem"],
        c_neck: ["lava"],
        c_lower: ["bomb"],
        c_drain: [],
        c_relay: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u8D64\u71B1\u30C1\u30C3\u30D7\u3092\u51B7\u5374\u3057\u4E0B\u306E\u30D0\u30B0\u3092\u9694\u96E2\u3057\u305F\u3089\u3001\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u7AEF\u306B\u5BC4\u308B\u9699\u306B2\u3064\u306E\u30C7\u30FC\u30BF\u3092\u901A\u305D\u3046\u3002",
      ruleBanner: RULE_MULTI_GEM
    }),
    // H12: Grand Master Vault Finale (8 pins, 4 tiers: 2 gems, key, water, lava, bomb, linked pair, locked gate)
    () => ({
      archetypeId: "h12_master_vault_finale",
      difficulty: "hard",
      openingRole: "drain_hazard",
      solutionPattern: "linked_hazard_clear",
      isLargeMap: true,
      chambers: [
        { id: "c_key", x: 0.19, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_water", x: 0.49, y: 0.08, w: 0.19, h: 0.1, role: "normal", shape: "rect" },
        { id: "c_gem1", x: 0.8, y: 0.08, w: 0.2, h: 0.1, role: "normal", shape: "hex" },
        { id: "c_keyhole", x: 0.18, y: 0.38, w: 0.19, h: 0.11, role: "keyhole", shape: "rect" },
        { id: "c_lava", x: 0.48, y: 0.36, w: 0.23, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_mid_r", x: 0.8, y: 0.36, w: 0.21, h: 0.11, role: "normal", shape: "funnel" },
        { id: "c_relay", x: 0.48, y: 0.62, w: 0.25, h: 0.1, role: "normal", shape: "funnel" },
        { id: "c_drain", x: 0.84, y: 0.66, w: 0.18, h: 0.11, role: "drain", shape: "rect" },
        { id: "c_chest", x: 0.48, y: 0.91, w: 0.3, h: 0.11, role: "chest", shape: "rect" }
      ],
      chutes: [
        { id: "ch1", from: "c_key", to: "c_keyhole", pinId: "p1" },
        { id: "ch2", from: "c_water", to: "c_lava", pinId: "p2" },
        { id: "ch3", from: "c_gem1", to: "c_mid_r", pinId: "p3" },
        { id: "ch4", from: "c_mid_r", to: "c_drain", pinId: "p4" },
        { id: "ch5", from: "c_mid_r", to: "c_lava", pinId: "p5", priority: 0 },
        { id: "ch6", from: "c_lava", to: "c_relay", pinId: "p6" },
        { id: "ch7", from: "c_relay", to: "c_chest", pinId: "p7", lockedByKey: true }
      ],
      pins: [
        pin("p1", ["ch1"], "left", { linkGroup: "L1" }),
        pin("p2", ["ch2"], "left", { linkGroup: "L1" }),
        pin("p3", ["ch3"], "right"),
        pin("p4", ["ch4"], "right"),
        pin("p5", ["ch5"], "left", { tPos: 0.5 }),
        pin("p6", ["ch6"], "left"),
        pin("p7", ["ch7"], "right", { tPos: 0.26 })
      ],
      initialContents: {
        c_key: ["key"],
        c_water: ["water"],
        c_gem1: ["gem", "gem"],
        c_keyhole: [],
        c_lava: ["lava"],
        c_mid_r: ["bomb"],
        c_relay: [],
        c_drain: [],
        c_chest: []
      },
      blockerSlots: [{ chuteId: "ch7", tPos: 0.7, railHalfWidth: 0.22 }],
      gimmickHint: "\u30D0\u30B0\u3092\u9694\u96E2\u3057\u3001\u9023\u52D5\u3067\u8A8D\u8A3C\u3068\u51B7\u5374\u3092\u6E08\u307E\u305B\u3066\u304B\u3089\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u907F\u3051\u305F\u9699\u306B2\u3064\u306E\u30C7\u30FC\u30BF\u3092\u843D\u3068\u305D\u3046\u3002",
      ruleBanner: RULE_KEY_LINK
    })
  ];
  var ARCHETYPES_BY_DIFFICULTY = {
    easy: EASY_ARCHETYPES,
    normal: NORMAL_ARCHETYPES,
    hard: HARD_ARCHETYPES
  };

  // src/prng.ts
  function cyrb128(str) {
    let h1 = 1779033703;
    let h2 = 3144134277;
    let h3 = 1013904242;
    let h4 = 2773480762;
    for (let i = 0; i < str.length; i++) {
      const k = str.charCodeAt(i);
      h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
      h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
      h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
      h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
    }
    h1 = Math.imul(h3 ^ h1 >>> 18, 597399067);
    h2 = Math.imul(h4 ^ h2 >>> 22, 2869860233);
    h3 = Math.imul(h1 ^ h3 >>> 17, 951274213);
    h4 = Math.imul(h2 ^ h4 >>> 19, 2716044179);
    return [(h1 ^ h2 ^ h3 ^ h4) >>> 0, (h2 ^ h1) >>> 0, (h3 ^ h1) >>> 0, (h4 ^ h1) >>> 0];
  }
  function createMulberry32(seed32) {
    let a = seed32 >>> 0;
    const next = () => {
      a = a + 1831565813 >>> 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
    return {
      next,
      int(min, max) {
        return min + Math.floor(next() * (max - min + 1));
      },
      pick(arr) {
        return arr[Math.floor(next() * arr.length)];
      },
      shuffle(arr) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(next() * (i + 1));
          [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
      }
    };
  }
  function createQuestionRng(seed, mode, difficulty, questionIndex) {
    const diffPart = mode === "relaxed" ? difficulty : "std";
    const key = `midori-vault-v2|seed=${seed}|mode=${mode}|diff=${diffPart}|q=${questionIndex}`;
    const [h1, h2] = cyrb128(key);
    return createMulberry32((h1 ^ Math.imul(h2, 2654435761)) >>> 0);
  }
  function createBagRng(seed, mode, difficulty, bagKey) {
    const diffPart = mode === "relaxed" ? difficulty : "std";
    const key = `midori-vault-bag-v2|seed=${seed}|mode=${mode}|diff=${diffPart}|bag=${bagKey}`;
    const [h1, h2] = cyrb128(key);
    return createMulberry32((h1 ^ Math.imul(h2, 2246822507)) >>> 0);
  }
  function generateRandom8DigitSeed() {
    let n;
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      n = buf[0] % 1e8;
    } else {
      n = Math.floor(Math.random() * 1e8);
    }
    return String(n).padStart(8, "0");
  }
  function resolveSeedInput(rawInput) {
    const trimmed = rawInput.trim();
    if (trimmed.length === 0) {
      return generateRandom8DigitSeed();
    }
    return trimmed;
  }
  var vfxState = (Date.now() ^ 1597463007) >>> 0;
  function vfxRandom() {
    vfxState = vfxState + 1831565813 >>> 0;
    let t = Math.imul(vfxState ^ vfxState >>> 15, 1 | vfxState);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }

  // src/solver.ts
  function cloneContents(contents) {
    const out = {};
    for (const k of Object.keys(contents)) {
      out[k] = [...contents[k]];
    }
    return out;
  }
  function isChuteOpen(ct, state) {
    const pinOpen = ct.pinId === null || state.pulledPins.has(ct.pinId);
    const lockOpen = !ct.lockedByKey || state.keyUnlocked;
    return pinOpen && lockOpen;
  }
  function createInitialState(puzzle) {
    const contents = {};
    let totalGems = 0;
    for (const c of puzzle.chambers) {
      const items = puzzle.initialContents[c.id] ? [...puzzle.initialContents[c.id]] : [];
      contents[c.id] = items;
      for (const s of items) {
        if (s === "gem") totalGems++;
      }
    }
    const base = {
      pulledPins: /* @__PURE__ */ new Set(),
      contents,
      keyUnlocked: false,
      status: "active",
      gemsCollected: 0,
      totalGems
    };
    return settleState(puzzle, base, []).nextState;
  }
  function getLinkedPinIds(puzzle, pinId) {
    const target = puzzle.pins.find((p) => p.id === pinId);
    if (!target) return [];
    if (!target.linkGroup) return [target.id];
    return puzzle.pins.filter((p) => p.linkGroup === target.linkGroup).map((p) => p.id);
  }
  function resolveChamberReactions(puzzle, state, events) {
    let unlockedNewGate = false;
    for (const ch of puzzle.chambers) {
      const list = state.contents[ch.id];
      if (!list || list.length === 0) continue;
      const hasWater = list.includes("water");
      const hasLava = list.includes("lava");
      if (hasWater && hasLava) {
        const nextList = list.filter((s) => s !== "water" && s !== "lava");
        if (!nextList.includes("stone")) nextList.push("stone");
        state.contents[ch.id] = nextList;
        events.push({ type: "cool_steam", chamberId: ch.id });
      }
      const cur = state.contents[ch.id];
      const nowLava = cur.includes("lava");
      const nowBomb = cur.includes("bomb");
      const nowGem = cur.includes("gem");
      const nowKey = cur.includes("key");
      if (ch.role === "drain") {
        if (nowGem) {
          state.status = "lost";
          state.failReason = "gem_drain";
          state.contents[ch.id] = cur.filter((s) => s !== "gem");
          events.push({ type: "fail", chamberId: ch.id, failReason: "gem_drain" });
          return unlockedNewGate;
        }
        if (nowKey) {
          state.status = "lost";
          state.failReason = "key_lost";
          state.contents[ch.id] = cur.filter((s) => s !== "key");
          events.push({ type: "fail", chamberId: ch.id, failReason: "key_lost" });
          return unlockedNewGate;
        }
        if (nowBomb) {
          state.contents[ch.id] = cur.filter((s) => s !== "bomb");
          events.push({ type: "explode", chamberId: ch.id });
        }
        continue;
      }
      if (nowLava && nowBomb) {
        events.push({ type: "explode", chamberId: ch.id });
        state.contents[ch.id] = cur.filter((s) => s !== "bomb");
        if (nowGem) {
          state.status = "lost";
          state.failReason = "bomb_gem";
          events.push({ type: "fail", chamberId: ch.id, failReason: "bomb_gem" });
          return unlockedNewGate;
        }
        if (nowKey) {
          state.status = "lost";
          state.failReason = "key_lost";
          events.push({ type: "fail", chamberId: ch.id, failReason: "key_lost" });
          return unlockedNewGate;
        }
        if (ch.role === "chest") {
          state.status = "lost";
          state.failReason = "bomb_chest";
          events.push({ type: "fail", chamberId: ch.id, failReason: "bomb_chest" });
          return unlockedNewGate;
        }
      }
      const afterBomb = state.contents[ch.id];
      if (afterBomb.includes("lava") && afterBomb.includes("gem")) {
        state.status = "lost";
        state.failReason = "lava_gem";
        events.push({ type: "fail", chamberId: ch.id, failReason: "lava_gem" });
        return unlockedNewGate;
      }
      if (afterBomb.includes("lava") && afterBomb.includes("key")) {
        state.status = "lost";
        state.failReason = "key_lost";
        events.push({ type: "fail", chamberId: ch.id, failReason: "key_lost" });
        return unlockedNewGate;
      }
      if (afterBomb.includes("lava") && ch.role === "chest") {
        state.status = "lost";
        state.failReason = "lava_chest";
        events.push({ type: "fail", chamberId: ch.id, failReason: "lava_chest" });
        return unlockedNewGate;
      }
      if (afterBomb.includes("bomb") && afterBomb.includes("gem")) {
        state.status = "lost";
        state.failReason = "bomb_gem";
        events.push({ type: "explode", chamberId: ch.id });
        events.push({ type: "fail", chamberId: ch.id, failReason: "bomb_gem" });
        return unlockedNewGate;
      }
      if (afterBomb.includes("bomb") && afterBomb.includes("key")) {
        state.status = "lost";
        state.failReason = "key_lost";
        events.push({ type: "explode", chamberId: ch.id });
        events.push({ type: "fail", chamberId: ch.id, failReason: "key_lost" });
        return unlockedNewGate;
      }
      if (afterBomb.includes("bomb") && ch.role === "chest") {
        state.status = "lost";
        state.failReason = "bomb_chest";
        events.push({ type: "explode", chamberId: ch.id });
        events.push({ type: "fail", chamberId: ch.id, failReason: "bomb_chest" });
        return unlockedNewGate;
      }
      if (ch.role === "keyhole" && afterBomb.includes("key")) {
        state.contents[ch.id] = afterBomb.filter((s) => s !== "key");
        if (!state.keyUnlocked) {
          state.keyUnlocked = true;
          unlockedNewGate = true;
          events.push({ type: "key_unlock", chamberId: ch.id });
        }
      }
      const afterKey = state.contents[ch.id];
      if (ch.role === "chest" && afterKey.includes("gem")) {
        const gemCount = afterKey.filter((s) => s === "gem").length;
        state.gemsCollected += gemCount;
        state.contents[ch.id] = afterKey.filter((s) => s !== "gem");
        events.push({ type: "gem_collect", chamberId: ch.id });
      }
    }
    if (state.status === "active" && state.gemsCollected >= state.totalGems && state.totalGems > 0) {
      state.status = "won";
    }
    return unlockedNewGate;
  }
  function settleState(puzzle, initial, events) {
    const state = {
      pulledPins: new Set(initial.pulledPins),
      contents: cloneContents(initial.contents),
      keyUnlocked: initial.keyUnlocked,
      status: initial.status,
      failReason: initial.failReason,
      gemsCollected: initial.gemsCollected,
      totalGems: initial.totalGems
    };
    resolveChamberReactions(puzzle, state, events);
    if (state.status !== "active") {
      return { nextState: state, events };
    }
    const chamberById = new Map(puzzle.chambers.map((c) => [c.id, c]));
    const orderedChambers = [...puzzle.chambers].sort((a, b) => a.y - b.y || a.x - b.x);
    const MAX_PASSES = 20;
    for (let pass = 0; pass < MAX_PASSES; pass++) {
      let movedAny = false;
      for (const ch of orderedChambers) {
        if (state.status !== "active") break;
        const items = state.contents[ch.id];
        if (!items || items.length === 0) continue;
        const openChutes = puzzle.chutes.filter(
          (ct) => ct.from === ch.id && isChuteOpen(ct, state)
        );
        if (openChutes.length === 0) continue;
        const movable = items.filter((s) => s !== "stone");
        if (movable.length === 0) continue;
        state.contents[ch.id] = items.filter((s) => s === "stone");
        const priority = {
          water: 0,
          lava: 1,
          bomb: 2,
          key: 3,
          gem: 4,
          stone: 5
        };
        movable.sort((a, b) => priority[a] - priority[b]);
        for (const sub of movable) {
          if (openChutes.length === 1) {
            const ct = openChutes[0];
            const targetId = ct.to;
            state.contents[targetId].push(sub);
            events.push({ type: "move", substance: sub, from: ch.id, to: targetId, chuteId: ct.id });
            movedAny = true;
          } else {
            if (sub === "water" || sub === "lava") {
              for (const ct of openChutes) {
                if (!state.contents[ct.to].includes(sub)) {
                  state.contents[ct.to].push(sub);
                }
                events.push({ type: "move", substance: sub, from: ch.id, to: ct.to, chuteId: ct.id });
              }
              movedAny = true;
            } else {
              const sortedExits = [...openChutes].sort((a, b) => {
                const ca = chamberById.get(a.to);
                const cb = chamberById.get(b.to);
                const dxa = Math.abs(ca.x - ch.x);
                const dxb = Math.abs(cb.x - ch.x);
                if (Math.abs(dxa - dxb) > 0.015) return dxa - dxb;
                const pa = a.priority ?? 0;
                const pb = b.priority ?? 0;
                if (pa !== pb) return pa - pb;
                return a.id.localeCompare(b.id);
              });
              const ct = sortedExits[0];
              const targetId = ct.to;
              state.contents[targetId].push(sub);
              events.push({ type: "move", substance: sub, from: ch.id, to: targetId, chuteId: ct.id });
              movedAny = true;
            }
          }
        }
        const unlocked = resolveChamberReactions(puzzle, state, events);
        if (unlocked) movedAny = true;
        if (state.status !== "active") break;
      }
      if (!movedAny || state.status !== "active") break;
    }
    return { nextState: state, events };
  }
  function simulatePinPull(puzzle, current, pinId) {
    if (current.status !== "active") {
      return { nextState: current, events: [] };
    }
    const linkedIds = getLinkedPinIds(puzzle, pinId).filter(
      (id) => !current.pulledPins.has(id)
    );
    if (linkedIds.length === 0) {
      return { nextState: current, events: [] };
    }
    const nextPulled = new Set(current.pulledPins);
    for (const id of linkedIds) nextPulled.add(id);
    const events = [{ type: "pin_pull", pinIds: linkedIds }];
    const interim = {
      pulledPins: nextPulled,
      contents: cloneContents(current.contents),
      keyUnlocked: current.keyUnlocked,
      status: current.status,
      gemsCollected: current.gemsCollected,
      totalGems: current.totalGems
    };
    return settleState(puzzle, interim, events);
  }
  function stateKey(puzzle, s) {
    const pins = puzzle.pins.map((p) => s.pulledPins.has(p.id) ? "1" : "0").join("");
    const rooms = puzzle.chambers.map((c) => `${c.id}:${[...s.contents[c.id] || []].sort().join(",")}`).join("|");
    return `${s.status}#${s.keyUnlocked ? "K1" : "K0"}#${s.gemsCollected}#${pins}#${rooms}`;
  }
  function solveFromState(puzzle, startState) {
    if (startState.status === "won") return [];
    if (startState.status === "lost") return null;
    const visited = /* @__PURE__ */ new Set();
    const queue = [
      { state: startState, path: [] }
    ];
    visited.add(stateKey(puzzle, startState));
    let head = 0;
    const MAX_NODES = 2400;
    while (head < queue.length && visited.size < MAX_NODES) {
      const { state, path } = queue[head++];
      const seenGroups = /* @__PURE__ */ new Set();
      for (const pin2 of puzzle.pins) {
        if (state.pulledPins.has(pin2.id)) continue;
        const groupKey = pin2.linkGroup ? `G:${pin2.linkGroup}` : `P:${pin2.id}`;
        if (seenGroups.has(groupKey)) continue;
        seenGroups.add(groupKey);
        const { nextState } = simulatePinPull(puzzle, state, pin2.id);
        if (nextState.status === "won") {
          return [...path, pin2.id];
        }
        if (nextState.status === "lost") continue;
        const key = stateKey(puzzle, nextState);
        if (!visited.has(key)) {
          visited.add(key);
          queue.push({ state: nextState, path: [...path, pin2.id] });
        }
      }
    }
    return null;
  }
  function hasOrderConstraint(puzzle) {
    const init = createInitialState(puzzle);
    if (init.status !== "active") return false;
    const seenGroups = /* @__PURE__ */ new Set();
    for (const pin2 of puzzle.pins) {
      const gKey = pin2.linkGroup ? `G:${pin2.linkGroup}` : `P:${pin2.id}`;
      if (seenGroups.has(gKey)) continue;
      seenGroups.add(gKey);
      const { nextState } = simulatePinPull(puzzle, init, pin2.id);
      if (nextState.status === "lost") return true;
      if (nextState.status === "active" && solveFromState(puzzle, nextState) === null) {
        return true;
      }
    }
    return false;
  }
  function getHintPin(puzzle, state) {
    const sol = solveFromState(puzzle, state);
    if (!sol || sol.length === 0) return null;
    return sol[0];
  }
  function computeIsomorphismSignature(chambers, chutes, pins, initialContents) {
    const pinMap = new Map(pins.map((p) => [p.id, p]));
    const canonicalSubstance = (s) => {
      if (s === "lava" || s === "bomb") return "hazard";
      return s;
    };
    let colors = /* @__PURE__ */ new Map();
    for (const ch of chambers) {
      const subs = (initialContents[ch.id] || []).map(canonicalSubstance).sort().join(",");
      colors.set(ch.id, `${ch.role}[${subs}]`);
    }
    const edgeTag = (ct) => {
      const p = ct.pinId ? pinMap.get(ct.pinId) : void 0;
      const pinKind = !p ? "O" : p.linkGroup ? "L" : "P";
      const lockKind = ct.lockedByKey ? "K" : "-";
      return `${pinKind}${lockKind}`;
    };
    const fnv32 = (s) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
      }
      return h.toString(16).padStart(8, "0");
    };
    for (let iter = 0; iter < 4; iter++) {
      const nextColors = /* @__PURE__ */ new Map();
      for (const ch of chambers) {
        const outs = chutes.filter((ct) => ct.from === ch.id).map((ct) => `>${edgeTag(ct)}:${colors.get(ct.to) ?? ""}`).sort().join(";");
        const ins = chutes.filter((ct) => ct.to === ch.id).map((ct) => `<${edgeTag(ct)}:${colors.get(ct.from) ?? ""}`).sort().join(";");
        nextColors.set(ch.id, fnv32(`${colors.get(ch.id)}(${ins}|${outs})`));
      }
      colors = nextColors;
    }
    const linkGroupCounts = /* @__PURE__ */ new Map();
    for (const p of pins) {
      if (p.linkGroup) {
        linkGroupCounts.set(p.linkGroup, (linkGroupCounts.get(p.linkGroup) ?? 0) + 1);
      }
    }
    const linkProfile = Array.from(linkGroupCounts.values()).sort().join(",");
    const nodeProfile = Array.from(colors.values()).sort().join(".");
    const raw = `P${pins.length}|L[${linkProfile}]|N[${nodeProfile}]`;
    let h1 = 2166136261;
    let h2 = 2654435769;
    for (let i = 0; i < raw.length; i++) {
      const c = raw.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ c + i, 2246822507) >>> 0;
    }
    return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
  }

  // src/generator.ts
  var MAX_GENERATION_ATTEMPTS = 12;
  var cachedCatalog = null;
  function getCatalog() {
    if (cachedCatalog) return cachedCatalog;
    const buildFor = (diff) => ARCHETYPES_BY_DIFFICULTY[diff].map((builder, index) => {
      const bp = builder();
      const isomorphismSig = computeIsomorphismSignature(
        bp.chambers,
        bp.chutes,
        bp.pins,
        bp.initialContents
      );
      return {
        index,
        archetypeId: bp.archetypeId,
        difficulty: diff,
        openingRole: bp.openingRole,
        solutionPattern: bp.solutionPattern,
        isomorphismSig,
        builder
      };
    });
    cachedCatalog = {
      easy: buildFor("easy"),
      normal: buildFor("normal"),
      hard: buildFor("hard")
    };
    return cachedCatalog;
  }
  function mirrorBlueprint(bp) {
    return {
      ...bp,
      chambers: bp.chambers.map((c) => ({
        ...c,
        x: Number((1 - c.x).toFixed(4))
      })),
      chutes: bp.chutes.map((ct) => ({ ...ct })),
      pins: bp.pins.map((p) => ({
        ...p,
        side: p.side === "left" ? "right" : "left"
      })),
      initialContents: Object.fromEntries(
        Object.entries(bp.initialContents).map(([k, v]) => [k, [...v]])
      )
    };
  }
  function resolveQuestionDifficulty(mode, selectedDifficulty, questionNumber) {
    if (mode === "relaxed") {
      return selectedDifficulty;
    }
    if (questionNumber <= 3) return "easy";
    if (questionNumber <= 7) return "normal";
    return "hard";
  }
  function buildOrderedBag(pool, rng, prev) {
    const remaining = rng.shuffle(pool);
    const ordered = [];
    let last = { ...prev };
    const violates = (a, b, level) => {
      if (a.archetypeId && a.archetypeId === b.archetypeId) return true;
      if (a.isomorphismSig && a.isomorphismSig === b.isomorphismSig) return true;
      if (level === "no_iso") return false;
      if (a.openingRole && a.openingRole === b.openingRole) return true;
      if (level === "no_iso_open") return false;
      if (a.solutionPattern && a.solutionPattern === b.solutionPattern) return true;
      return false;
    };
    while (remaining.length > 0) {
      const openCounts = /* @__PURE__ */ new Map();
      for (const item of remaining) {
        openCounts.set(item.openingRole, (openCounts.get(item.openingRole) ?? 0) + 1);
      }
      const pickBest = (level) => {
        let bestIdx = -1;
        let bestScore = -1;
        for (let i = 0; i < remaining.length; i++) {
          const item = remaining[i];
          if (violates(last, item, level)) continue;
          const score = openCounts.get(item.openingRole) ?? 0;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
        return bestIdx;
      };
      let pickIdx = pickBest("strict");
      if (pickIdx < 0) pickIdx = pickBest("no_iso_open");
      if (pickIdx < 0) pickIdx = pickBest("no_iso");
      if (pickIdx < 0) pickIdx = 0;
      const [chosen] = remaining.splice(pickIdx, 1);
      ordered.push(chosen);
      last = {
        archetypeId: chosen.archetypeId,
        isomorphismSig: chosen.isomorphismSig,
        openingRole: chosen.openingRole,
        solutionPattern: chosen.solutionPattern
      };
    }
    const pairConflict = (a, b) => Boolean(
      a.archetypeId && a.archetypeId === b.archetypeId || a.isomorphismSig && a.isomorphismSig === b.isomorphismSig || a.openingRole && a.openingRole === b.openingRole || a.solutionPattern && a.solutionPattern === b.solutionPattern
    );
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < ordered.length; i++) {
        const leftOfI = i === 0 ? prev : ordered[i - 1];
        if (!pairConflict(leftOfI, ordered[i])) continue;
        for (let j = 0; j < ordered.length; j++) {
          if (j === i || j === i - 1 || j === i + 1) continue;
          const itemI = ordered[i];
          const itemJ = ordered[j];
          const rightOfI = i + 1 < ordered.length ? ordered[i + 1] : null;
          const leftOfJ = j === 0 ? prev : ordered[j - 1];
          const rightOfJ = j + 1 < ordered.length ? ordered[j + 1] : null;
          const okAtI = !pairConflict(leftOfI, itemJ) && (!rightOfI || !pairConflict(itemJ, rightOfI));
          const okAtJ = !pairConflict(leftOfJ, itemI) && (!rightOfJ || !pairConflict(itemI, rightOfJ));
          if (okAtI && okAtJ) {
            ordered[i] = itemJ;
            ordered[j] = itemI;
            break;
          }
        }
      }
    }
    return ordered;
  }
  function selectArchetypeForQuestion(seed, mode, selectedDifficulty, questionNumber) {
    const catalog = getCatalog();
    const bagCursors = {
      easy: { cycle: 0, items: [], pos: 0 },
      normal: { cycle: 0, items: [], pos: 0 },
      hard: { cycle: 0, items: [], pos: 0 }
    };
    let prev = {
      archetypeId: null,
      isomorphismSig: null,
      openingRole: null,
      solutionPattern: null
    };
    let chosen = catalog.easy[0];
    const targetQ = Math.max(1, Math.floor(questionNumber));
    for (let q = 1; q <= targetQ; q++) {
      const poolDiff = resolveQuestionDifficulty(mode, selectedDifficulty, q);
      const cursor = bagCursors[poolDiff];
      if (cursor.pos >= cursor.items.length) {
        const bagRng = createBagRng(
          seed,
          mode,
          selectedDifficulty,
          `${poolDiff}_c${cursor.cycle}`
        );
        cursor.items = buildOrderedBag(catalog[poolDiff], bagRng, prev);
        cursor.pos = 0;
        cursor.cycle += 1;
      }
      let idx = cursor.pos;
      if (prev.isomorphismSig || prev.openingRole || prev.solutionPattern) {
        const hasClash = (m) => m.isomorphismSig === prev.isomorphismSig || m.openingRole === prev.openingRole || m.solutionPattern === prev.solutionPattern;
        if (hasClash(cursor.items[idx])) {
          for (let k = idx + 1; k < cursor.items.length; k++) {
            if (!hasClash(cursor.items[k])) {
              const tmp = cursor.items[idx];
              cursor.items[idx] = cursor.items[k];
              cursor.items[k] = tmp;
              break;
            }
          }
        }
      }
      chosen = cursor.items[idx];
      cursor.pos += 1;
      if (q < targetQ) {
        prev = {
          archetypeId: chosen.archetypeId,
          isomorphismSig: chosen.isomorphismSig,
          openingRole: chosen.openingRole,
          solutionPattern: chosen.solutionPattern
        };
      }
    }
    return { chosen, prev };
  }
  function buildPuzzleFromBlueprint(bp, seed, mode, difficulty, questionNumber, rng, suffix = "") {
    const isoSig = computeIsomorphismSignature(
      bp.chambers,
      bp.chutes,
      bp.pins,
      bp.initialContents
    );
    const blockers = bp.blockerSlots && bp.blockerSlots.length > 0 ? bp.blockerSlots.map((slot, idx) => ({
      id: `blk_${idx + 1}`,
      chuteId: slot.chuteId,
      tPos: slot.tPos,
      railHalfWidth: slot.railHalfWidth ?? 0.21,
      blockHalfWidth: 0.048,
      blockHeight: 0.038,
      period: Number((3.6 + rng.next() * 0.9).toFixed(3)),
      initialPhase: Number(rng.next().toFixed(4))
    })) : void 0;
    return {
      id: `${seed}_${mode}_${difficulty}_q${questionNumber}_${bp.archetypeId}${suffix}`,
      templateName: bp.archetypeId,
      archetypeId: bp.archetypeId,
      isomorphismSig: isoSig,
      openingRole: bp.openingRole,
      solutionPattern: bp.solutionPattern,
      chambers: bp.chambers,
      chutes: bp.chutes,
      pins: bp.pins,
      initialContents: bp.initialContents,
      solution: [],
      gimmickHint: bp.gimmickHint,
      ruleBanner: bp.ruleBanner,
      isLargeMap: bp.isLargeMap,
      blockers
    };
  }
  function generatePuzzle(seed, mode, difficulty, questionNumber) {
    const { chosen, prev } = selectArchetypeForQuestion(
      seed,
      mode,
      difficulty,
      questionNumber
    );
    const rng = createQuestionRng(seed, mode, difficulty, questionNumber);
    for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
      let bp = chosen.builder();
      const shouldMirror = attempt === 0 ? rng.next() < 0.5 : attempt % 2 === 1;
      if (shouldMirror) {
        bp = mirrorBlueprint(bp);
      }
      if (attempt === 0) {
        const jitterX = (rng.next() - 0.5) * 0.02;
        const minX = Math.min(...bp.chambers.map((c) => c.x - c.w / 2));
        const maxX = Math.max(...bp.chambers.map((c) => c.x + c.w / 2));
        const safeShift = minX + jitterX >= 0.06 && maxX + jitterX <= 0.94 ? jitterX : 0;
        if (safeShift !== 0) {
          bp.chambers = bp.chambers.map((c) => ({
            ...c,
            x: Number((c.x + safeShift).toFixed(4))
          }));
        }
      }
      const candidate = buildPuzzleFromBlueprint(
        bp,
        seed,
        mode,
        difficulty,
        questionNumber,
        rng
      );
      const init2 = createInitialState(candidate);
      if (init2.status !== "active") continue;
      const sol = solveFromState(candidate, init2);
      if (!sol || sol.length < 2) continue;
      if (!hasOrderConstraint(candidate)) continue;
      candidate.solution = sol;
      return candidate;
    }
    const poolDiff = resolveQuestionDifficulty(mode, difficulty, questionNumber);
    const fallbackPool = getCatalog()[poolDiff];
    const fallbackCandidates = fallbackPool.filter(
      (m) => m.isomorphismSig !== prev.isomorphismSig && m.openingRole !== prev.openingRole
    );
    const list = fallbackCandidates.length > 0 ? fallbackCandidates : fallbackPool;
    const pickedFallback = list[(questionNumber - 1) % list.length];
    const fallbackBp = pickedFallback.builder();
    const fallbackRng = createQuestionRng(seed, mode, difficulty, questionNumber + 999);
    const fallback = buildPuzzleFromBlueprint(
      fallbackBp,
      seed,
      mode,
      difficulty,
      questionNumber,
      fallbackRng,
      "_fb"
    );
    const init = createInitialState(fallback);
    fallback.solution = solveFromState(fallback, init) ?? fallback.pins.map((p) => p.id);
    return fallback;
  }

  // src/renderer.ts
  var LINK_GROUP_PALETTE = [
    {
      label: "A",
      color: "#ff2b45",
      // 1st group: Vivid Red
      glow: "#ff7084",
      rim: "#ffe4e8",
      badgeText: "#ffffff",
      frameTint: "#4f101a"
    },
    {
      label: "B",
      color: "#ffd91a",
      // 2nd group: Bright Yellow
      glow: "#fff078",
      rim: "#fffbe0",
      badgeText: "#1a1300",
      frameTint: "#4d3f08"
    },
    {
      label: "C",
      color: "#1ce0ff",
      // 3rd group: Vivid Cyan
      glow: "#80f2ff",
      rim: "#e0fbff",
      badgeText: "#001c24",
      frameTint: "#083a47"
    },
    {
      label: "D",
      color: "#e048ff",
      // 4th group: Vivid Magenta
      glow: "#f299ff",
      rim: "#fce6ff",
      badgeText: "#ffffff",
      frameTint: "#3e104d"
    },
    {
      label: "E",
      color: "#ff8a1f",
      // 5th group: Vivid Orange
      glow: "#ffbd75",
      rim: "#fff0de",
      badgeText: "#1f0d00",
      frameTint: "#4d2608"
    },
    {
      label: "F",
      color: "#7dff2e",
      // 6th group: Vivid Lime
      glow: "#b8ff85",
      rim: "#ecffe0",
      badgeText: "#0e2200",
      frameTint: "#20450a"
    }
  ];
  function getLinkGroupStyle(index) {
    const base = LINK_GROUP_PALETTE[index % LINK_GROUP_PALETTE.length];
    if (index < LINK_GROUP_PALETTE.length) return base;
    return {
      ...base,
      label: String.fromCharCode(65 + index % 26)
    };
  }
  var VaultRenderer = class {
    canvas;
    ctx;
    dpr = 1;
    width = 390;
    height = 844;
    board = { x: 16, y: 120, w: 358, h: 560 };
    titleBgImg = null;
    mbBgImg = null;
    ssdImg = null;
    dataFileImg = null;
    bugImg = null;
    binImg = null;
    keyImg = null;
    isTitleMode = true;
    isLargeMap = false;
    time = 0;
    particles = [];
    dustMotes = [];
    boardLeds = [];
    traveling = [];
    pinPullProgress = {};
    pinFlashTimer = {};
    pinGeoms = [];
    hoveredPinId = null;
    hintPinId = null;
    hasRuleBanner = false;
    hasSuspendBar = false;
    shakeTime = 0;
    shakeMag = 0;
    constructor(canvas) {
      this.canvas = canvas;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("2D context unavailable");
      this.ctx = ctx;
      for (let i = 0; i < 22; i++) {
        this.dustMotes.push({
          x: vfxRandom(),
          y: vfxRandom(),
          r: 1.1 + vfxRandom() * 1.8,
          sp: 0.014 + vfxRandom() * 0.022,
          ph: vfxRandom() * Math.PI * 2
        });
      }
      this.boardLeds = [
        { x: 0.08, y: 0.14, color: "#38f2a6", ph: 0.2, speed: 1.9 },
        { x: 0.92, y: 0.16, color: "#38f2a6", ph: 1.8, speed: 1.5 },
        { x: 0.07, y: 0.48, color: "#f3c653", ph: 3.1, speed: 2.3 },
        { x: 0.93, y: 0.54, color: "#45d4ff", ph: 4.5, speed: 1.7 },
        { x: 0.1, y: 0.86, color: "#38f2a6", ph: 2.4, speed: 2.1 },
        { x: 0.91, y: 0.88, color: "#f3c653", ph: 0.9, speed: 1.6 }
      ];
      this.loadImage("assets/backgrounds/title_desk_bg.png", (img) => this.titleBgImg = img);
      this.loadImage("assets/backgrounds/motherboard_bg.png", (img) => this.mbBgImg = img);
      this.loadImage("assets/sprites/dest_ssd.png", (img) => this.ssdImg = img);
      this.loadImage("assets/sprites/data_file.png", (img) => this.dataFileImg = img);
      this.loadImage("assets/sprites/red_bug.png", (img) => this.bugImg = img);
      this.loadImage("assets/sprites/quarantine_bin.png", (img) => this.binImg = img);
      this.loadImage("assets/sprites/access_key.png", (img) => this.keyImg = img);
      this.resize();
    }
    loadImage(src, onLoad) {
      const img = new Image();
      img.onload = () => onLoad(img);
      img.src = src;
    }
    setTitleMode(isTitle) {
      this.isTitleMode = isTitle;
    }
    setHasRuleBanner(hasBanner) {
      if (this.hasRuleBanner !== hasBanner) {
        this.hasRuleBanner = hasBanner;
        this.resize();
      }
    }
    setHasSuspendBar(hasBar) {
      if (this.hasSuspendBar !== hasBar) {
        this.hasSuspendBar = hasBar;
        this.resize();
      }
    }
    resize() {
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = this.canvas.getBoundingClientRect();
      this.width = Math.max(320, rect.width || window.innerWidth);
      this.height = Math.max(320, rect.height || window.innerHeight);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      const compact = this.height < 520;
      const bannerExtra = this.hasRuleBanner ? compact ? 24 : 30 : 0;
      const suspendExtra = this.hasSuspendBar && !compact ? 54 : 0;
      const topMargin = (compact ? 94 : 126) + bannerExtra;
      const bottomMargin = (compact ? 58 : 74) + suspendExtra;
      const availH = Math.max(190, this.height - topMargin - bottomMargin);
      const availW = Math.min(460, this.width - 20);
      let targetAspect = 0.74;
      if (this.isLargeMap) {
        if (availH > availW * 1.25) {
          targetAspect = Math.max(0.56, availW / availH);
        } else {
          targetAspect = 0.78;
        }
      }
      let bw = availW;
      let bh = bw / targetAspect;
      if (bh > availH) {
        bh = availH;
        bw = Math.min(availW, bh * targetAspect);
      }
      this.board = {
        x: (this.width - bw) / 2,
        y: topMargin + (availH - bh) / 2,
        w: bw,
        h: bh
      };
    }
    resetForPuzzle(puzzle) {
      const nextLarge = Boolean(puzzle.isLargeMap);
      if (this.isLargeMap !== nextLarge) {
        this.isLargeMap = nextLarge;
        this.resize();
      }
      this.particles = [];
      this.traveling = [];
      this.pinPullProgress = {};
      this.pinFlashTimer = {};
      this.hintPinId = null;
      this.shakeTime = 0;
      for (const p of puzzle.pins) {
        this.pinPullProgress[p.id] = 0;
        this.pinFlashTimer[p.id] = 0;
      }
      const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));
      this.computePinGeometries(puzzle, chamberMap);
    }
    exportBoardVisualState() {
      return {
        pinPullProgress: { ...this.pinPullProgress },
        traveling: this.traveling.map((tr) => ({ ...tr })),
        hintPinId: this.hintPinId
      };
    }
    restoreBoardVisualState(puzzle, state, visual) {
      const validChambers = new Set(puzzle.chambers.map((c) => c.id));
      const validPins = new Set(puzzle.pins.map((p) => p.id));
      for (const p of puzzle.pins) {
        const savedProg = visual.pinPullProgress[p.id];
        if (typeof savedProg === "number" && Number.isFinite(savedProg)) {
          this.pinPullProgress[p.id] = Math.min(1, Math.max(0, savedProg));
        } else {
          this.pinPullProgress[p.id] = state.pulledPins.has(p.id) ? 1 : 0;
        }
        this.pinFlashTimer[p.id] = 0;
      }
      this.traveling = visual.traveling.filter((tr) => validChambers.has(tr.fromId) && validChambers.has(tr.toId)).map((tr) => ({ ...tr }));
      this.hintPinId = visual.hintPinId && validPins.has(visual.hintPinId) && !state.pulledPins.has(visual.hintPinId) ? visual.hintPinId : null;
    }
    getTravelingCount() {
      return this.traveling.length;
    }
    setHintPin(pinId) {
      this.hintPinId = pinId;
    }
    setHoveredPin(pinId) {
      this.hoveredPinId = pinId;
    }
    triggerBlockerImpact(normX, normY) {
      const cx = this.bx(normX);
      const cy = this.by(normY);
      this.shakeTime = 0.36;
      this.shakeMag = 9;
      for (let i = 0; i < 30; i++) {
        const ang = vfxRandom() * Math.PI * 2;
        const sp = 55 + vfxRandom() * 170;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          r: 4 + vfxRandom() * 6.5,
          life: 0,
          maxLife: 0.42 + vfxRandom() * 0.28,
          kind: i % 2 === 0 ? "glitch" : "boom",
          color: i % 3 === 0 ? "#ff3b4f" : i % 3 === 1 ? "#ffb830" : "#ff6b7b"
        });
      }
    }
    triggerEvents(puzzle, events, truncatedHit) {
      const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));
      const arrivalDelayByChamberSub = /* @__PURE__ */ new Map();
      for (const ev of events) {
        if (ev.type === "pin_pull" && ev.pinIds) {
          for (const id of ev.pinIds) {
            this.pinFlashTimer[id] = 0.65;
          }
        } else if (ev.type === "move" && ev.from && ev.to && ev.substance) {
          const dur = ev.substance === "water" || ev.substance === "lava" ? 0.34 : 0.4;
          const fromKey = `${ev.from}|${ev.substance}`;
          const delay = arrivalDelayByChamberSub.get(fromKey) ?? 0;
          const isHitHop = Boolean(truncatedHit) && ev.chuteId === truncatedHit.chuteId && ev.substance === truncatedHit.substance;
          const maxT = isHitHop ? truncatedHit.maxT : 1;
          this.traveling.push({
            substance: ev.substance,
            fromId: ev.from,
            toId: ev.to,
            t: 0,
            maxT,
            delay,
            duration: dur
          });
          if (!isHitHop) {
            arrivalDelayByChamberSub.set(`${ev.to}|${ev.substance}`, delay + dur * 0.85);
          }
        } else if (ev.type === "cool_steam" && ev.chamberId) {
          const ch = chamberMap.get(ev.chamberId);
          if (ch) {
            const cx = this.bx(ch.x);
            const cy = this.by(ch.y);
            for (let i = 0; i < 20; i++) {
              const ang = vfxRandom() * Math.PI * 2;
              const sp = 24 + vfxRandom() * 72;
              this.particles.push({
                x: cx + (vfxRandom() - 0.5) * this.bw(ch.w) * 0.5,
                y: cy + (vfxRandom() - 0.5) * this.bh(ch.h) * 0.3,
                vx: Math.cos(ang) * sp * 0.6,
                vy: -32 - vfxRandom() * 75,
                r: 7 + vfxRandom() * 12,
                life: 0,
                maxLife: 0.7 + vfxRandom() * 0.45,
                kind: "steam",
                color: i % 2 === 0 ? "rgba(130, 238, 255, 0.72)" : "rgba(220, 252, 255, 0.8)"
              });
            }
            for (let i = 0; i < 12; i++) {
              const ang = vfxRandom() * Math.PI * 2;
              const sp = 45 + vfxRandom() * 110;
              this.particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 20,
                r: 3 + vfxRandom() * 3.5,
                life: 0,
                maxLife: 0.5 + vfxRandom() * 0.35,
                kind: "sparkle",
                color: "#6ceeff"
              });
            }
          }
        } else if (ev.type === "explode" && ev.chamberId) {
          const ch = chamberMap.get(ev.chamberId);
          if (ch) {
            const cx = this.bx(ch.x);
            const cy = this.by(ch.y);
            this.shakeTime = 0.32;
            this.shakeMag = 8;
            for (let i = 0; i < 28; i++) {
              const ang = vfxRandom() * Math.PI * 2;
              const sp = 55 + vfxRandom() * 165;
              this.particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp,
                r: 4 + vfxRandom() * 7,
                life: 0,
                maxLife: 0.4 + vfxRandom() * 0.3,
                kind: i % 3 === 0 ? "boom" : "glitch",
                color: i % 3 === 0 ? "#ff4252" : i % 3 === 1 ? "#ff2a85" : "#ff9138"
              });
            }
          }
        } else if (ev.type === "key_unlock" && ev.chamberId) {
          const ch = chamberMap.get(ev.chamberId);
          if (ch) {
            const cx = this.bx(ch.x);
            const cy = this.by(ch.y);
            for (let i = 0; i < 24; i++) {
              const ang = vfxRandom() * Math.PI * 2;
              const sp = 40 + vfxRandom() * 115;
              this.particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 20,
                r: 3.5 + vfxRandom() * 4.5,
                life: 0,
                maxLife: 0.58 + vfxRandom() * 0.4,
                kind: i % 2 === 0 ? "sparkle" : "glitch",
                color: i % 2 === 0 ? "#ffe588" : "#5ef2ff"
              });
            }
          }
        } else if (ev.type === "gem_collect" && ev.chamberId) {
          const ch = chamberMap.get(ev.chamberId);
          if (ch) {
            const cx = this.bx(ch.x);
            const cy = this.by(ch.y);
            for (let i = 0; i < 28; i++) {
              const ang = vfxRandom() * Math.PI * 2;
              const sp = 35 + vfxRandom() * 125;
              this.particles.push({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * sp,
                vy: Math.sin(ang) * sp - 35,
                r: 3 + vfxRandom() * 4.8,
                life: 0,
                maxLife: 0.65 + vfxRandom() * 0.45,
                kind: i % 3 === 0 ? "glitch" : "sparkle",
                color: i % 2 === 0 ? "#57ffb8" : "#ffe588"
              });
            }
          }
        }
      }
    }
    bx(nx) {
      return this.board.x + nx * this.board.w;
    }
    by(ny) {
      return this.board.y + ny * this.board.h;
    }
    bw(nw) {
      return nw * this.board.w;
    }
    bh(nh) {
      return nh * this.board.h;
    }
    update(dt, puzzle, state) {
      this.time += dt;
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - dt);
      }
      if (puzzle && state) {
        for (const p of puzzle.pins) {
          const pulled = state.pulledPins.has(p.id);
          const cur = this.pinPullProgress[p.id] ?? 0;
          const target = pulled ? 1 : 0;
          if (cur !== target) {
            const speed = 5.2;
            this.pinPullProgress[p.id] = cur < target ? Math.min(1, cur + dt * speed) : Math.max(0, cur - dt * speed);
          }
          const fl = this.pinFlashTimer[p.id] ?? 0;
          if (fl > 0) {
            this.pinFlashTimer[p.id] = Math.max(0, fl - dt);
          }
        }
      }
      for (let i = this.traveling.length - 1; i >= 0; i--) {
        const tr = this.traveling[i];
        if (tr.delay > 0) {
          tr.delay = Math.max(0, tr.delay - dt);
          continue;
        }
        tr.t += dt / tr.duration;
        if (tr.t >= tr.maxT) {
          this.traveling.splice(i, 1);
        }
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "steam") {
          p.r += dt * 15;
          p.vx *= 0.96;
        } else if (p.kind === "sparkle") {
          p.vy += 110 * dt;
        } else if (p.kind === "boom" || p.kind === "glitch") {
          p.vx *= 0.92;
          p.vy *= 0.92;
        }
      }
    }
    /**
     * Oriented mechanical shutter hit-test guaranteeing >=44px mobile tap targets
     * while resolving strictly to the closest shutter so adjacent shutters never misfire.
     */
    hitTestPin(clientX, clientY, state) {
      if (!state || state.status !== "active") return null;
      const rect = this.canvas.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      let bestId = null;
      let bestVisualDist = Infinity;
      let bestCenterDist = Infinity;
      for (const g of this.pinGeoms) {
        if (state.pulledPins.has(g.pinId)) continue;
        const dx = x - g.cx;
        const dy = y - g.cy;
        const cos = Math.cos(-g.angle);
        const sin = Math.sin(-g.angle);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const halfInner = g.innerW * 0.5;
        const minX = -halfInner - g.leftPodW;
        const maxX = halfInner + g.rightPodW;
        const visMidX = (minX + maxX) * 0.5;
        const visHalfW = (maxX - minX) * 0.5;
        const visHalfH = g.frameH * 0.5;
        const hitHalfW = Math.max(22, visHalfW + 4);
        const hitHalfH = Math.max(22, visHalfH + 10);
        if (Math.abs(lx - visMidX) <= hitHalfW && Math.abs(ly) <= hitHalfH) {
          const ex = lx < minX ? minX - lx : lx > maxX ? lx - maxX : 0;
          const ey = Math.max(0, Math.abs(ly) - visHalfH);
          const visualDist = Math.hypot(ex, ey);
          const centerDist = Math.hypot(lx - visMidX, ly);
          if (visualDist < bestVisualDist - 0.5 || Math.abs(visualDist - bestVisualDist) <= 0.5 && centerDist < bestCenterDist) {
            bestVisualDist = visualDist;
            bestCenterDist = centerDist;
            bestId = g.pinId;
          }
        }
      }
      return bestId;
    }
    getPinCenter(pinId) {
      const g = this.pinGeoms.find((p) => p.pinId === pinId);
      if (!g) return null;
      return { x: g.cx, y: g.cy };
    }
    getPinIdByNumber(keyNumber) {
      const g = this.pinGeoms.find((p) => p.keyNumber === keyNumber);
      return g ? g.pinId : null;
    }
    getPinNumberMap() {
      const map = {};
      for (const g of this.pinGeoms) {
        map[g.keyNumber] = g.pinId;
      }
      return map;
    }
    render(puzzle, state, puzzleTime = 0) {
      const ctx = this.ctx;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      this.drawBackground(ctx);
      if (!this.isTitleMode && puzzle && state) {
        ctx.save();
        if (this.shakeTime > 0) {
          const s = this.shakeTime / 0.32 * this.shakeMag;
          ctx.translate((vfxRandom() - 0.5) * s * 2, (vfxRandom() - 0.5) * s * 2);
        }
        this.drawBoardFrame(ctx);
        const chamberMap = new Map(puzzle.chambers.map((c) => [c.id, c]));
        for (const ct of puzzle.chutes) {
          const from = chamberMap.get(ct.from);
          const to = chamberMap.get(ct.to);
          if (from && to) this.drawChute(ctx, ct, from, to, state);
        }
        for (const ch of puzzle.chambers) {
          this.drawChamberBack(ctx, ch, state);
        }
        for (const ch of puzzle.chambers) {
          this.drawChamberContents(ctx, ch, state.contents[ch.id] || [], state);
        }
        this.drawTravelingItems(ctx, chamberMap);
        for (const ch of puzzle.chambers) {
          this.drawChamberFront(ctx, ch, state);
        }
        if (puzzle.blockers && puzzle.blockers.length > 0) {
          this.drawMovingBlockers(ctx, puzzle, chamberMap, puzzleTime);
        }
        this.computePinGeometries(puzzle, chamberMap);
        this.drawLinkedPinConnectors(ctx, state);
        for (const g of this.pinGeoms) {
          this.drawPin(ctx, g, state);
        }
        this.drawParticles(ctx);
        ctx.restore();
      }
      ctx.restore();
    }
    drawBackground(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height);
      grad.addColorStop(0, "#04140f");
      grad.addColorStop(0.5, "#072219");
      grad.addColorStop(1, "#030d0a");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);
      const activeBg = this.isTitleMode ? this.titleBgImg : this.mbBgImg;
      if (activeBg && activeBg.complete && activeBg.naturalWidth > 0) {
        const iw = activeBg.naturalWidth;
        const ih = activeBg.naturalHeight;
        const scale = Math.max(this.width / iw, this.height / ih);
        const dw = iw * scale;
        const dh = ih * scale;
        ctx.save();
        ctx.globalAlpha = this.isTitleMode ? 0.96 : 0.78;
        ctx.drawImage(activeBg, (this.width - dw) / 2, (this.height - dh) / 2, dw, dh);
        ctx.restore();
      }
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.45,
        Math.min(this.width, this.height) * 0.18,
        this.width * 0.5,
        this.height * 0.5,
        Math.max(this.width, this.height) * 0.78
      );
      if (this.isTitleMode) {
        vig.addColorStop(0, "rgba(4, 18, 14, 0.02)");
        vig.addColorStop(1, "rgba(2, 9, 7, 0.44)");
      } else {
        vig.addColorStop(0, "rgba(3, 15, 11, 0.22)");
        vig.addColorStop(1, "rgba(1, 8, 6, 0.72)");
      }
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
      if (!this.isTitleMode) {
        for (const led of this.boardLeds) {
          const blink = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * led.speed + led.ph));
          const lx = led.x * this.width;
          const ly = led.y * this.height;
          ctx.save();
          ctx.globalAlpha = blink * 0.55;
          ctx.fillStyle = led.color;
          ctx.shadowColor = led.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      for (const m of this.dustMotes) {
        const my = ((m.y - this.time * m.sp) % 1 + 1) % 1;
        const mx = m.x + Math.sin(this.time * 0.8 + m.ph) * 0.012;
        const alpha = 0.16 + 0.2 * Math.sin(this.time * 1.8 + m.ph);
        ctx.fillStyle = `rgba(92, 245, 192, ${alpha.toFixed(2)})`;
        ctx.fillRect(mx * this.width, my * this.height, m.r * 1.3, m.r * 1.3);
      }
    }
    drawBoardFrame(ctx) {
      const { x, y, w, h } = this.board;
      const pad = 8;
      ctx.save();
      ctx.fillStyle = "rgba(4, 18, 13, 0.56)";
      ctx.strokeStyle = "rgba(212, 170, 82, 0.55)";
      ctx.lineWidth = 2;
      this.roundRect(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, 16);
      ctx.fill();
      ctx.stroke();
      ctx.save();
      this.roundRect(ctx, x - pad + 2, y - pad + 2, w + pad * 2 - 4, h + pad * 2 - 4, 14);
      ctx.clip();
      ctx.strokeStyle = "rgba(34, 108, 80, 0.15)";
      ctx.lineWidth = 1.2;
      for (let i = 1; i <= 5; i++) {
        const gx = x + w * i / 6;
        ctx.beginPath();
        ctx.moveTo(gx, y - pad);
        ctx.lineTo(gx, y + h * 0.35);
        ctx.lineTo(gx + (i % 2 === 0 ? 14 : -14), y + h * 0.35 + 14);
        ctx.lineTo(gx + (i % 2 === 0 ? 14 : -14), y + h + pad);
        ctx.stroke();
      }
      for (let j = 1; j <= 4; j++) {
        const gy = y + h * j / 5;
        ctx.beginPath();
        ctx.moveTo(x - pad, gy);
        ctx.lineTo(x + w + pad, gy);
        ctx.stroke();
      }
      ctx.restore();
      const corners = [
        [x - pad + 10, y - pad + 10],
        [x + w + pad - 10, y - pad + 10],
        [x - pad + 10, y + h + pad - 10],
        [x + w + pad - 10, y + h + pad - 10]
      ];
      for (const [cx, cy] of corners) {
        ctx.beginPath();
        ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = "#1b352a";
        ctx.fill();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = "rgba(232, 192, 98, 0.72)";
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(80, 232, 174, 0.16)";
      ctx.lineWidth = 1;
      this.roundRect(ctx, x - pad + 4, y - pad + 4, w + pad * 2 - 8, h + pad * 2 - 8, 13);
      ctx.stroke();
      ctx.restore();
    }
    drawChute(ctx, ct, from, to, state) {
      const x1 = this.bx(from.x);
      const y1 = this.by(from.y);
      const x2 = this.bx(to.x);
      const y2 = this.by(to.y);
      const chuteW = Math.max(24, this.board.w * (ct.width ?? 0.088));
      const isLocked = Boolean(ct.lockedByKey && !state.keyUnlocked);
      const isOpen = (ct.pinId === null || state.pulledPins.has(ct.pinId)) && !isLocked;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const ang = Math.atan2(dy, dx);
      ctx.save();
      ctx.lineCap = "round";
      ctx.save();
      ctx.strokeStyle = isLocked ? "rgba(245, 190, 66, 0.36)" : isOpen ? "rgba(56, 248, 176, 0.35)" : "rgba(66, 212, 158, 0.22)";
      ctx.lineWidth = chuteW + 12;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
      ctx.strokeStyle = isLocked ? "#f0be4a" : isOpen ? "#59f2b8" : "#3ca882";
      ctx.lineWidth = chuteW + 6;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = isLocked ? "rgba(42, 28, 10, 0.96)" : isOpen ? "rgba(9, 44, 34, 0.96)" : "rgba(6, 28, 22, 0.96)";
      ctx.lineWidth = chuteW;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.strokeStyle = isLocked ? "rgba(245, 198, 86, 0.38)" : isOpen ? "rgba(92, 255, 200, 0.55)" : "rgba(72, 205, 160, 0.32)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      const pulseCount = 2;
      const speed = isOpen ? 0.85 : 0.42;
      for (let i = 0; i < pulseCount; i++) {
        const frac = (this.time * speed + i / pulseCount) % 1;
        const segLen = Math.min(24, len * 0.18);
        const px1 = x1 + dx * frac;
        const py1 = y1 + dy * frac;
        const ux = dx / len;
        const uy = dy / len;
        const px0 = px1 - ux * segLen;
        const py0 = py1 - uy * segLen;
        const pGrad = ctx.createLinearGradient(px0, py0, px1, py1);
        if (isLocked) {
          pGrad.addColorStop(0, "rgba(255, 212, 102, 0)");
          pGrad.addColorStop(1, "rgba(255, 220, 118, 0.72)");
        } else if (isOpen) {
          pGrad.addColorStop(0, "rgba(84, 255, 198, 0)");
          pGrad.addColorStop(1, "rgba(165, 255, 228, 0.95)");
        } else {
          pGrad.addColorStop(0, "rgba(74, 232, 178, 0)");
          pGrad.addColorStop(1, "rgba(115, 245, 202, 0.58)");
        }
        ctx.strokeStyle = pGrad;
        ctx.lineWidth = isOpen ? 5 : 3.5;
        ctx.beginPath();
        ctx.moveTo(px0, py0);
        ctx.lineTo(px1, py1);
        ctx.stroke();
      }
      for (const frac of [0.35, 0.65]) {
        const mx = x1 + dx * frac;
        const my = y1 + dy * frac;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.strokeStyle = isOpen ? "rgba(155, 255, 222, 0.78)" : "rgba(130, 230, 196, 0.42)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-4, -5);
        ctx.lineTo(3.5, 0);
        ctx.lineTo(-4, 5);
        ctx.stroke();
        ctx.restore();
      }
      if (isLocked) {
        const lockFrac = ct.pinId ? 0.72 : 0.52;
        const lx = x1 + dx * lockFrac;
        const ly = y1 + dy * lockFrac;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang + Math.PI / 2);
        ctx.strokeStyle = "#ffd66b";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-chuteW * 0.62, -4);
        ctx.lineTo(chuteW * 0.62, -4);
        ctx.moveTo(-chuteW * 0.62, 4);
        ctx.lineTo(chuteW * 0.62, 4);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        ctx.translate(lx, ly);
        ctx.fillStyle = "#251a07";
        ctx.strokeStyle = "#ffd977";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = "#ffe588";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, -3, 3.8, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = "#f3c653";
        ctx.fillRect(-5, -2.5, 10, 8);
        ctx.fillStyle = "#251a07";
        ctx.beginPath();
        ctx.arc(0, 1.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    traceChamberPath(ctx, ch) {
      const cx = this.bx(ch.x);
      const cy = this.by(ch.y);
      const w = this.bw(ch.w);
      const h = this.bh(ch.h);
      const l = cx - w / 2;
      const t = cy - h / 2;
      if (ch.shape === "hex") {
        const cut = Math.min(w, h) * 0.2;
        ctx.beginPath();
        ctx.moveTo(l + cut, t);
        ctx.lineTo(l + w - cut, t);
        ctx.lineTo(l + w, t + cut);
        ctx.lineTo(l + w, t + h - cut);
        ctx.lineTo(l + w - cut, t + h);
        ctx.lineTo(l + cut, t + h);
        ctx.lineTo(l, t + h - cut);
        ctx.lineTo(l, t + cut);
        ctx.closePath();
      } else if (ch.shape === "funnel") {
        const taper = w * 0.14;
        ctx.beginPath();
        ctx.moveTo(l + 8, t);
        ctx.lineTo(l + w - 8, t);
        ctx.quadraticCurveTo(l + w, t, l + w, t + 8);
        ctx.lineTo(l + w, t + h * 0.56);
        ctx.lineTo(l + w - taper, t + h);
        ctx.lineTo(l + taper, t + h);
        ctx.lineTo(l, t + h * 0.56);
        ctx.lineTo(l, t + 8);
        ctx.quadraticCurveTo(l, t, l + 8, t);
        ctx.closePath();
      } else {
        this.roundRect(ctx, l, t, w, h, 10);
      }
    }
    drawChamberBack(ctx, ch, state) {
      const cx = this.bx(ch.x);
      const cy = this.by(ch.y);
      const h = this.bh(ch.h);
      ctx.save();
      this.traceChamberPath(ctx, ch);
      const g = ctx.createLinearGradient(cx, cy - h / 2, cx, cy + h / 2);
      if (ch.role === "chest") {
        g.addColorStop(0, "rgba(13, 56, 42, 0.95)");
        g.addColorStop(1, "rgba(6, 28, 22, 0.98)");
      } else if (ch.role === "drain") {
        g.addColorStop(0, "rgba(42, 16, 18, 0.94)");
        g.addColorStop(1, "rgba(20, 8, 10, 0.98)");
      } else if (ch.role === "keyhole") {
        if (state.keyUnlocked) {
          g.addColorStop(0, "rgba(14, 72, 54, 0.94)");
          g.addColorStop(1, "rgba(8, 38, 29, 0.98)");
        } else {
          g.addColorStop(0, "rgba(50, 38, 14, 0.94)");
          g.addColorStop(1, "rgba(24, 18, 7, 0.98)");
        }
      } else {
        g.addColorStop(0, "rgba(10, 38, 30, 0.92)");
        g.addColorStop(1, "rgba(5, 20, 16, 0.96)");
      }
      ctx.fillStyle = g;
      ctx.fill();
      if (ch.role === "drain") {
        ctx.save();
        ctx.clip();
        const l = cx - this.bw(ch.w) / 2;
        const t = cy - h / 2;
        ctx.strokeStyle = "rgba(235, 76, 76, 0.22)";
        ctx.lineWidth = 4;
        for (let x = l - h; x < l + this.bw(ch.w) + h; x += 14) {
          ctx.beginPath();
          ctx.moveTo(x, t);
          ctx.lineTo(x + h * 0.6, t + h);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.restore();
    }
    drawPillLabel(ctx, text, x, y, textColor, borderColor) {
      ctx.save();
      const fontSize = this.board.w < 330 ? 9.5 : 10.5;
      ctx.font = `700 ${fontSize}px "Hiragino Kaku Gothic ProN", "Yu Gothic", sans-serif`;
      const metrics = ctx.measureText(text);
      const padX = 5;
      const pillW = metrics.width + padX * 2;
      const pillH = fontSize + 5;
      const rx = x - pillW / 2;
      const ry = y - pillH / 2;
      ctx.fillStyle = "rgba(3, 13, 10, 0.88)";
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      this.roundRect(ctx, rx, ry, pillW, pillH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = textColor;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, x, y + 0.5);
      ctx.restore();
    }
    drawChamberContents(ctx, ch, items, state) {
      const cx = this.bx(ch.x);
      const cy = this.by(ch.y);
      const w = this.bw(ch.w);
      const h = this.bh(ch.h);
      ctx.save();
      this.traceChamberPath(ctx, ch);
      ctx.clip();
      if (items.includes("stone")) {
        this.drawCooledChip(ctx, cx, cy, w, h);
      }
      if (items.includes("water")) {
        this.drawCoolingPulse(ctx, cx, cy, w, h);
      }
      if (items.includes("lava")) {
        this.drawOverheatedChip(ctx, cx, cy, w, h);
      }
      if (ch.role === "chest") {
        const size = Math.min(w * 0.64, h * 0.76, 56);
        const glow = ctx.createRadialGradient(cx, cy - h * 0.08, 2, cx, cy - h * 0.08, size * 0.72);
        glow.addColorStop(0, "rgba(72, 255, 184, 0.36)");
        glow.addColorStop(1, "rgba(72, 255, 184, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy - h * 0.08, size * 0.72, 0, Math.PI * 2);
        ctx.fill();
        if (this.ssdImg && this.ssdImg.complete) {
          ctx.drawImage(this.ssdImg, cx - size / 2, cy - size / 2 - h * 0.09, size, size);
        } else {
          ctx.fillStyle = "#28a97b";
          ctx.fillRect(cx - size * 0.35, cy - size * 0.3, size * 0.7, size * 0.55);
        }
        this.drawPillLabel(ctx, "\u4FDD\u5B58\u5148SSD", cx, cy + h * 0.31, "#98ffd6", "rgba(92, 245, 184, 0.65)");
      }
      if (ch.role === "keyhole") {
        const unlocked = state.keyUnlocked;
        const r = Math.min(w, h) * 0.24;
        ctx.save();
        ctx.translate(cx, cy - h * 0.12);
        ctx.fillStyle = unlocked ? "rgba(92, 248, 190, 0.26)" : "rgba(243, 215, 138, 0.18)";
        ctx.strokeStyle = unlocked ? "#7be8bd" : "#ffd977";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        if (unlocked) {
          ctx.strokeStyle = "#8ef8d3";
          ctx.lineWidth = 2.6;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          ctx.beginPath();
          ctx.moveTo(-r * 0.42, 0);
          ctx.lineTo(-r * 0.1, r * 0.34);
          ctx.lineTo(r * 0.46, -r * 0.34);
          ctx.stroke();
        } else {
          ctx.fillStyle = "#ffd977";
          ctx.beginPath();
          ctx.arc(0, -r * 0.18, r * 0.26, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(-r * 0.15, -r * 0.04);
          ctx.lineTo(r * 0.15, -r * 0.04);
          ctx.lineTo(r * 0.23, r * 0.45);
          ctx.lineTo(-r * 0.23, r * 0.45);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        this.drawPillLabel(
          ctx,
          unlocked ? "\u8A8D\u8A3C\u6E08" : "\u8A8D\u8A3C\u30DD\u30FC\u30C8",
          cx,
          cy + h * 0.3,
          unlocked ? "#8ef8d3" : "#ffe588",
          unlocked ? "rgba(123, 232, 189, 0.65)" : "rgba(243, 215, 138, 0.65)"
        );
      }
      if (ch.role === "drain") {
        const size = Math.min(w * 0.58, h * 0.68, 48);
        if (this.binImg && this.binImg.complete) {
          ctx.drawImage(this.binImg, cx - size / 2, cy - size / 2 - h * 0.1, size, size);
        }
        this.drawPillLabel(ctx, "\u9694\u96E2\u30B4\u30DF\u7BB1", cx, cy + h * 0.31, "#ffb3a7", "rgba(235, 96, 86, 0.65)");
      }
      const solids = items.filter((s) => s === "gem" || s === "bomb" || s === "key");
      solids.forEach((sub, idx) => {
        const spread = solids.length > 1 ? (idx - (solids.length - 1) / 2) * (w * 0.36) : 0;
        const bob = Math.sin(this.time * 3.2 + idx * 1.5) * 2.2;
        const size = Math.min(w * 0.52, h * 0.62, 48);
        const sx = cx + spread;
        const sy = cy - h * 0.1 + bob;
        this.drawSolidSprite(ctx, sub, sx, sy, size);
        if (solids.length === 1 || idx === 0) {
          const labelX = solids.length > 1 ? cx : sx;
          const labelY = cy + h * 0.31;
          if (sub === "gem") {
            this.drawPillLabel(
              ctx,
              solids.length > 1 ? `\u30C7\u30FC\u30BF\xD7${solids.length}` : "\u30C7\u30FC\u30BF",
              labelX,
              labelY,
              "#8fffd0",
              "rgba(78, 245, 178, 0.65)"
            );
          } else if (sub === "bomb") {
            this.drawPillLabel(ctx, "\u30D0\u30B0", labelX, labelY, "#ff9d96", "rgba(255, 78, 78, 0.72)");
          } else if (sub === "key") {
            this.drawPillLabel(ctx, "\u30AD\u30FC", labelX, labelY, "#ffe994", "rgba(245, 210, 96, 0.72)");
          }
        }
      });
      ctx.restore();
    }
    drawCooledChip(ctx, cx, cy, w, h) {
      const cw = Math.min(w * 0.66, 56);
      const ch = Math.min(h * 0.34, 24);
      const sx = cx - cw / 2;
      const sy = cy + h * 0.08 - ch / 2;
      const sg = ctx.createLinearGradient(cx, sy, cx, sy + ch);
      sg.addColorStop(0, "#3a565c");
      sg.addColorStop(1, "#1d2f34");
      ctx.fillStyle = sg;
      ctx.strokeStyle = "rgba(116, 224, 238, 0.65)";
      ctx.lineWidth = 1.5;
      this.roundRect(ctx, sx, sy, cw, ch, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6cf0ff";
      ctx.beginPath();
      ctx.arc(cx, sy + ch * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
      this.drawPillLabel(ctx, "\u51B7\u5374\u6E08", cx, cy + h * 0.33, "#a8f4ff", "rgba(108, 240, 255, 0.5)");
    }
    drawCoolingPulse(ctx, cx, cy, w, h) {
      const levelY = cy - h * 0.14;
      const bottomY = cy + h / 2 + 2;
      const leftX = cx - w / 2;
      const rightX = cx + w / 2;
      const g = ctx.createLinearGradient(cx, levelY, cx, bottomY);
      g.addColorStop(0, "rgba(56, 206, 255, 0.45)");
      g.addColorStop(0.5, "rgba(28, 152, 238, 0.68)");
      g.addColorStop(1, "rgba(12, 82, 168, 0.85)");
      ctx.fillStyle = g;
      ctx.fillRect(leftX, levelY, w, bottomY - levelY);
      const steps = 14;
      for (let waveIdx = 0; waveIdx < 2; waveIdx++) {
        ctx.beginPath();
        const baseY = cy - h * 0.08 + waveIdx * 10;
        for (let i = 0; i <= steps; i++) {
          const fx = i / steps;
          const px = leftX + fx * w;
          const amp = waveIdx === 0 ? 4.2 : 2.8;
          const dy = Math.sin(this.time * (5.2 - waveIdx) + fx * Math.PI * 3.5 + waveIdx * 1.4) * amp;
          if (i === 0) ctx.moveTo(px, baseY + dy);
          else ctx.lineTo(px, baseY + dy);
        }
        ctx.strokeStyle = waveIdx === 0 ? "rgba(170, 245, 255, 0.95)" : "rgba(92, 218, 255, 0.65)";
        ctx.lineWidth = waveIdx === 0 ? 2.4 : 1.6;
        ctx.stroke();
      }
      const pulseR = 6 + this.time * 14 % 10;
      const pulseAlpha = Math.max(0, 1 - (pulseR - 6) / 10);
      ctx.strokeStyle = `rgba(180, 250, 255, ${(pulseAlpha * 0.8).toFixed(2)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.08, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#c8f8ff";
      ctx.beginPath();
      ctx.arc(cx, cy - h * 0.08, 4.2, 0, Math.PI * 2);
      ctx.fill();
      this.drawPillLabel(ctx, "\u51B7\u5374\u30D1\u30EB\u30B9", cx, cy + h * 0.3, "#9beeff", "rgba(84, 216, 255, 0.72)");
    }
    drawOverheatedChip(ctx, cx, cy, w, h) {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 6.2);
      const chipY = cy - h * 0.08;
      const chipW = Math.min(w * 0.52, 46);
      const chipH = Math.min(h * 0.44, 34);
      const glow = ctx.createRadialGradient(cx, chipY, 4, cx, chipY, Math.max(w, h) * 0.55);
      glow.addColorStop(0, `rgba(255, 96, 36, ${(0.55 + pulse * 0.22).toFixed(2)})`);
      glow.addColorStop(0.6, "rgba(220, 38, 18, 0.28)");
      glow.addColorStop(1, "rgba(180, 16, 8, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeStyle = "#ffbe55";
      ctx.lineWidth = 2;
      const pinCount = 4;
      for (let i = 0; i < pinCount; i++) {
        const frac = (i + 0.5) / pinCount;
        const py = chipY - chipH / 2 + frac * chipH;
        ctx.beginPath();
        ctx.moveTo(cx - chipW / 2 - 5, py);
        ctx.lineTo(cx - chipW / 2, py);
        ctx.moveTo(cx + chipW / 2, py);
        ctx.lineTo(cx + chipW / 2 + 5, py);
        ctx.stroke();
        const px = cx - chipW / 2 + frac * chipW;
        ctx.beginPath();
        ctx.moveTo(px, chipY - chipH / 2 - 4);
        ctx.lineTo(px, chipY - chipH / 2);
        ctx.moveTo(px, chipY + chipH / 2);
        ctx.lineTo(px, chipY + chipH / 2 + 4);
        ctx.stroke();
      }
      const cg = ctx.createLinearGradient(cx, chipY - chipH / 2, cx, chipY + chipH / 2);
      cg.addColorStop(0, "#ff8838");
      cg.addColorStop(0.45, "#e82d1a");
      cg.addColorStop(1, "#7a0d0a");
      ctx.fillStyle = cg;
      ctx.strokeStyle = "#ffd27a";
      ctx.lineWidth = 1.8;
      this.roundRect(ctx, cx - chipW / 2, chipY - chipH / 2, chipW, chipH, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = `rgba(255, 232, 128, ${(0.68 + pulse * 0.3).toFixed(2)})`;
      this.roundRect(ctx, cx - chipW * 0.25, chipY - chipH * 0.25, chipW * 0.5, chipH * 0.5, 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 198, 102, 0.55)";
      ctx.lineWidth = 1.4;
      for (let b = -1; b <= 1; b++) {
        const wx = cx + b * (chipW * 0.28);
        const phase = (this.time * 1.4 + (b + 1) * 0.33) % 1;
        const wy = chipY - chipH * 0.4 - phase * 12;
        ctx.globalAlpha = 1 - phase;
        ctx.beginPath();
        ctx.arc(wx, wy, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = "#ffe082";
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      this.drawPillLabel(ctx, "\u8D64\u71B1\u30C1\u30C3\u30D7", cx, cy + h * 0.3, "#ffb48a", "rgba(255, 96, 52, 0.78)");
    }
    drawSolidSprite(ctx, sub, x, y, size) {
      if (sub === "gem") {
        const halo = ctx.createRadialGradient(x, y, 2, x, y, size * 0.68);
        halo.addColorStop(0, "rgba(84, 255, 186, 0.62)");
        halo.addColorStop(1, "rgba(84, 255, 186, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.68, 0, Math.PI * 2);
        ctx.fill();
        if (this.dataFileImg && this.dataFileImg.complete) {
          ctx.drawImage(this.dataFileImg, x - size / 2, y - size / 2, size, size);
        } else {
          ctx.fillStyle = "#38f09c";
          ctx.fillRect(x - size * 0.34, y - size * 0.42, size * 0.68, size * 0.84);
        }
      } else if (sub === "bomb") {
        const pulse = 1 + Math.sin(this.time * 7.5) * 0.045;
        const s = size * pulse;
        const halo = ctx.createRadialGradient(x, y, 2, x, y, s * 0.62);
        halo.addColorStop(0, "rgba(255, 52, 68, 0.42)");
        halo.addColorStop(1, "rgba(255, 52, 68, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, s * 0.62, 0, Math.PI * 2);
        ctx.fill();
        if (this.bugImg && this.bugImg.complete) {
          ctx.drawImage(this.bugImg, x - s / 2, y - s / 2, s, s);
        } else {
          ctx.fillStyle = "#e62e3d";
          ctx.beginPath();
          ctx.arc(x, y, s * 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        const sparkR = 2.6 + Math.sin(this.time * 22) * 1.2;
        ctx.fillStyle = "#ff5263";
        ctx.beginPath();
        ctx.arc(x + s * 0.28, y - s * 0.34, sparkR, 0, Math.PI * 2);
        ctx.fill();
      } else if (sub === "key") {
        const halo = ctx.createRadialGradient(x, y, 2, x, y, size * 0.65);
        halo.addColorStop(0, "rgba(255, 224, 118, 0.55)");
        halo.addColorStop(1, "rgba(255, 224, 118, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.65, 0, Math.PI * 2);
        ctx.fill();
        if (this.keyImg && this.keyImg.complete) {
          ctx.drawImage(this.keyImg, x - size / 2, y - size / 2, size, size);
        } else {
          ctx.fillStyle = "#ffd966";
          ctx.beginPath();
          ctx.arc(x, y, size * 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    drawTravelingItems(ctx, chamberMap) {
      for (const tr of this.traveling) {
        if (tr.delay > 0) continue;
        const from = chamberMap.get(tr.fromId);
        const to = chamberMap.get(tr.toId);
        if (!from || !to) continue;
        const tClamped = Math.max(0, Math.min(tr.maxT, tr.t));
        const ease = tr.maxT < 0.99 ? tClamped : tClamped * tClamped * (3 - 2 * tClamped);
        const x = this.bx(from.x + (to.x - from.x) * ease);
        const y = this.by(from.y + (to.y - from.y) * ease);
        if (tr.substance === "water" || tr.substance === "lava") {
          ctx.save();
          ctx.fillStyle = tr.substance === "water" ? "#5ae2ff" : "#ff5a24";
          ctx.shadowColor = tr.substance === "water" ? "#4cc8ff" : "#ff3c11";
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.arc(x, y, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          this.drawSolidSprite(ctx, tr.substance, x, y, 42);
        }
      }
    }
    drawChamberFront(ctx, ch, state) {
      const cx = this.bx(ch.x);
      const cy = this.by(ch.y);
      const w = this.bw(ch.w);
      const h = this.bh(ch.h);
      ctx.save();
      this.traceChamberPath(ctx, ch);
      ctx.strokeStyle = ch.role === "chest" ? "#7ef7c6" : ch.role === "drain" ? "#e86858" : ch.role === "keyhole" ? state.keyUnlocked ? "#7be8bd" : "#ffd977" : "#c7a454";
      ctx.lineWidth = ch.role === "chest" || ch.role === "keyhole" ? 2.6 : 2.1;
      ctx.stroke();
      ctx.clip();
      const sheen = ctx.createLinearGradient(cx - w / 2, cy - h / 2, cx + w * 0.2, cy + h * 0.2);
      sheen.addColorStop(0, "rgba(180, 255, 230, 0.12)");
      sheen.addColorStop(0.45, "rgba(255, 255, 255, 0.02)");
      sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h * 0.5);
      ctx.restore();
    }
    /**
     * Draws hard-mode periodic horizontal moving obstacle blocks with:
     * - Horizontal rail + end bumpers
     * - Visual passable gap highlight across the chute (emerald when clear, red warning when blocked)
     * - Hazard-striped moving block with bold directional arrow showing current travel direction
     */
    drawMovingBlockers(ctx, puzzle, chamberMap, puzzleTime) {
      const blockers = puzzle.blockers ?? [];
      const chuteMap = new Map(puzzle.chutes.map((c) => [c.id, c]));
      for (const blk of blockers) {
        const ct = chuteMap.get(blk.chuteId);
        if (!ct) continue;
        const from = chamberMap.get(ct.from);
        const to = chamberMap.get(ct.to);
        if (!from || !to) continue;
        const snap = evaluateBlocker(blk, from, to, puzzleTime);
        const railL = this.bx(snap.railMinX);
        const railR = this.bx(snap.railMaxX);
        const railY = this.by(snap.crossY);
        const crossX = this.bx(snap.crossX);
        const blockCx = this.bx(snap.blockX);
        const blockW = Math.max(26, this.bw(blk.blockHalfWidth * 2));
        const blockH = Math.max(18, Math.min(26, this.bh(blk.blockHeight)));
        const chuteW = Math.max(24, this.board.w * (ct.width ?? 0.088));
        ctx.save();
        const railH = 9;
        ctx.fillStyle = "rgba(10, 18, 22, 0.92)";
        ctx.strokeStyle = "rgba(218, 174, 88, 0.72)";
        ctx.lineWidth = 1.4;
        this.roundRect(ctx, railL - 5, railY - railH / 2, railR - railL + 10, railH, 4.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#04090c";
        ctx.fillRect(railL, railY - 2, railR - railL, 4);
        ctx.save();
        ctx.strokeStyle = snap.isBlocking ? "rgba(255, 118, 102, 0.55)" : "rgba(110, 245, 198, 0.52)";
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        const step = 18;
        const scroll = (this.time * 28 * snap.dir % step + step) % step;
        for (let gx = railL + 8 + scroll; gx < railR - 8; gx += step) {
          if (Math.abs(gx - blockCx) < blockW * 0.55) continue;
          ctx.beginPath();
          ctx.moveTo(gx - snap.dir * 3, railY - 2.6);
          ctx.lineTo(gx + snap.dir * 2.5, railY);
          ctx.lineTo(gx - snap.dir * 3, railY + 2.6);
          ctx.stroke();
        }
        ctx.restore();
        for (const endX of [railL - 5, railR + 5]) {
          ctx.fillStyle = "#2a3842";
          ctx.strokeStyle = "#e0b65c";
          ctx.lineWidth = 1.4;
          this.roundRect(ctx, endX - 4, railY - 8, 8, 16, 2.5);
          ctx.fill();
          ctx.stroke();
        }
        const zoneW = chuteW + 10;
        const zoneH = blockH + 8;
        if (!snap.isBlocking) {
          const pulse = 0.5 + 0.5 * Math.sin(this.time * 8);
          ctx.save();
          ctx.fillStyle = `rgba(48, 245, 176, ${(0.18 + pulse * 0.14).toFixed(2)})`;
          this.roundRect(ctx, crossX - zoneW / 2, railY - zoneH / 2, zoneW, zoneH, 5);
          ctx.fill();
          ctx.strokeStyle = "#6bffca";
          ctx.shadowColor = "#28f0a4";
          ctx.shadowBlur = 10;
          ctx.lineWidth = 2.2;
          const bxL = crossX - zoneW / 2;
          const bxR = crossX + zoneW / 2;
          const byT = railY - zoneH / 2;
          const byB = railY + zoneH / 2;
          const br = 6;
          ctx.beginPath();
          ctx.moveTo(bxL + br, byT);
          ctx.lineTo(bxL, byT);
          ctx.lineTo(bxL, byB);
          ctx.lineTo(bxL + br, byB);
          ctx.moveTo(bxR - br, byT);
          ctx.lineTo(bxR, byT);
          ctx.lineTo(bxR, byB);
          ctx.lineTo(bxR - br, byB);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.save();
          ctx.fillStyle = "rgba(255, 58, 72, 0.24)";
          this.roundRect(ctx, crossX - zoneW / 2, railY - zoneH / 2, zoneW, zoneH, 5);
          ctx.fill();
          ctx.restore();
        }
        const bx0 = blockCx - blockW / 2;
        const by0 = railY - blockH / 2;
        ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
        this.roundRect(ctx, bx0, by0 + 3, blockW, blockH, 5);
        ctx.fill();
        const bodyGrad = ctx.createLinearGradient(bx0, by0, bx0, by0 + blockH);
        if (snap.isBlocking) {
          bodyGrad.addColorStop(0, "#5a1622");
          bodyGrad.addColorStop(0.5, "#330c14");
          bodyGrad.addColorStop(1, "#1c060a");
        } else {
          bodyGrad.addColorStop(0, "#442028");
          bodyGrad.addColorStop(0.5, "#271217");
          bodyGrad.addColorStop(1, "#16090c");
        }
        ctx.fillStyle = bodyGrad;
        this.roundRect(ctx, bx0, by0, blockW, blockH, 5);
        ctx.fill();
        ctx.save();
        this.roundRect(ctx, bx0 + 1, by0 + 1, blockW - 2, blockH - 2, 4);
        ctx.clip();
        ctx.fillStyle = "#ffbe30";
        const stripeW = 5;
        for (let sx = bx0 - blockH; sx < bx0 + blockW + blockH; sx += stripeW * 2) {
          ctx.beginPath();
          ctx.moveTo(sx, by0);
          ctx.lineTo(sx + stripeW, by0);
          ctx.lineTo(sx + stripeW - 4, by0 + 4.5);
          ctx.lineTo(sx - 4, by0 + 4.5);
          ctx.closePath();
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(sx, by0 + blockH - 4.5);
          ctx.lineTo(sx + stripeW, by0 + blockH - 4.5);
          ctx.lineTo(sx + stripeW - 4, by0 + blockH);
          ctx.lineTo(sx - 4, by0 + blockH);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        ctx.save();
        ctx.strokeStyle = snap.isBlocking ? "#ff4a5c" : "#ffaa3b";
        ctx.shadowColor = snap.isBlocking ? "#ff2b42" : "#ff8c24";
        ctx.shadowBlur = snap.isBlocking ? 12 : 6;
        ctx.lineWidth = 2;
        this.roundRect(ctx, bx0, by0, blockW, blockH, 5);
        ctx.stroke();
        ctx.restore();
        ctx.save();
        const arrowLen = Math.min(8.5, blockW * 0.24);
        const arrowH = Math.min(5.2, blockH * 0.24);
        const d = snap.dir;
        ctx.fillStyle = "#fff5dc";
        ctx.strokeStyle = "#1a060a";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(blockCx + d * arrowLen, railY);
        ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY - arrowH);
        ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY - arrowH * 0.42);
        ctx.lineTo(blockCx - d * arrowLen, railY - arrowH * 0.42);
        ctx.lineTo(blockCx - d * arrowLen, railY + arrowH * 0.42);
        ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY + arrowH * 0.42);
        ctx.lineTo(blockCx - d * (arrowLen * 0.1), railY + arrowH);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        ctx.restore();
      }
    }
    /**
     * Computes oriented single-sliding (片開き) mechanical shutter geometries perpendicular
     * to each corridor (including diagonal corridors), assigns vivid color + letter
     * styles to actually linked shutter groups (>= 2 pins sharing a linkGroup),
     * and assigns 1..N keyboard/display numbers in natural top-to-bottom, left-to-right order.
     */
    computePinGeometries(puzzle, chamberMap) {
      const geoms = [];
      const chuteMap = new Map(puzzle.chutes.map((c) => [c.id, c]));
      const groupCounts = /* @__PURE__ */ new Map();
      for (const pin2 of puzzle.pins) {
        if (!pin2.linkGroup) continue;
        groupCounts.set(pin2.linkGroup, (groupCounts.get(pin2.linkGroup) ?? 0) + 1);
      }
      const groupStyleMap = /* @__PURE__ */ new Map();
      let nextGroupIdx = 0;
      for (const pin2 of puzzle.pins) {
        if (!pin2.linkGroup) continue;
        if ((groupCounts.get(pin2.linkGroup) ?? 0) >= 2 && !groupStyleMap.has(pin2.linkGroup)) {
          groupStyleMap.set(pin2.linkGroup, getLinkGroupStyle(nextGroupIdx));
          nextGroupIdx++;
        }
      }
      for (const pin2 of puzzle.pins) {
        const primaryChute = chuteMap.get(pin2.chuteIds[0]);
        if (!primaryChute) continue;
        const from = chamberMap.get(primaryChute.from);
        const to = chamberMap.get(primaryChute.to);
        if (!from || !to) continue;
        const xA = this.bx(from.x);
        const yA = this.by(from.y);
        const xB = this.bx(to.x);
        const yB = this.by(to.y);
        const tPos = pin2.tPos ?? 0.48;
        const cx = xA + (xB - xA) * tPos;
        const cy = yA + (yB - yA) * tPos;
        const cdx = xB - xA;
        const cdy = yB - yA;
        const clen = Math.hypot(cdx, cdy) || 1;
        let ax = cdy / clen;
        let ay = -cdx / clen;
        if (ax < 0 || Math.abs(ax) < 1e-4 && ay < 0) {
          ax = -ax;
          ay = -ay;
        }
        const angle = Math.atan2(ay, ax);
        const slideDir = pin2.side === "left" ? -1 : 1;
        const chuteW = Math.max(24, this.board.w * (primaryChute.width ?? 0.088));
        const innerW = chuteW + 6;
        const storagePodW = Math.max(12, Math.min(16, Math.round(chuteW * 0.42)));
        const stopPodW = Math.max(8, Math.min(10, Math.round(chuteW * 0.27)));
        const leftPodW = slideDir === -1 ? storagePodW : stopPodW;
        const rightPodW = slideDir === 1 ? storagePodW : stopPodW;
        const totalW = innerW + leftPodW + rightPodW;
        const plateH = Math.max(17, Math.min(22, Math.round(chuteW * 0.6)));
        const frameH = plateH + 8;
        const linkStyle = pin2.linkGroup ? groupStyleMap.get(pin2.linkGroup) : void 0;
        geoms.push({
          pinId: pin2.id,
          keyNumber: 0,
          cx,
          cy,
          angle,
          slideDir,
          innerW,
          leftPodW,
          rightPodW,
          totalW,
          plateH,
          frameH,
          linkGroup: linkStyle ? pin2.linkGroup : void 0,
          linkStyle
        });
      }
      const rowBand = Math.max(24, this.board.h * 0.06);
      const ordered = [...geoms].sort(
        (a, b) => Math.round(a.cy / rowBand) - Math.round(b.cy / rowBand) || a.cx - b.cx || a.pinId.localeCompare(b.pinId)
      );
      ordered.forEach((g, idx) => {
        g.keyNumber = idx + 1;
      });
      this.pinGeoms = geoms;
    }
    isPinInTargetGroup(g, targetPinId) {
      if (!targetPinId) return false;
      if (g.pinId === targetPinId) return true;
      if (!g.linkGroup) return false;
      const target = this.pinGeoms.find((p) => p.pinId === targetPinId);
      return Boolean(target && target.linkGroup === g.linkGroup);
    }
    drawLinkedPinConnectors(ctx, state) {
      const groups = /* @__PURE__ */ new Map();
      for (const g of this.pinGeoms) {
        if (!g.linkGroup || !g.linkStyle) continue;
        const list = groups.get(g.linkGroup) ?? [];
        list.push(g);
        groups.set(g.linkGroup, list);
      }
      for (const [, list] of groups) {
        if (list.length < 2) continue;
        const style = list[0].linkStyle;
        const allOpen = list.every((g) => state.pulledPins.has(g.pinId));
        const groupHint = list.some(
          (g) => this.isPinInTargetGroup(g, this.hintPinId) && !state.pulledPins.has(g.pinId)
        );
        const groupHover = list.some(
          (g) => this.isPinInTargetGroup(g, this.hoveredPinId) && !state.pulledPins.has(g.pinId)
        );
        const groupFlash = Math.max(
          ...list.map((g) => Math.max(0, Math.min(1, (this.pinFlashTimer[g.pinId] ?? 0) / 0.65)))
        );
        const pulse = 0.5 + 0.5 * Math.sin(this.time * 7.5);
        const emphasized = groupHint || groupHover || groupFlash > 0.05;
        const dashSpeed = emphasized ? 36 : allOpen ? 10 : 22;
        for (let i = 0; i < list.length - 1; i++) {
          const a = list[i];
          const b = list[i + 1];
          ctx.save();
          ctx.lineCap = "round";
          ctx.setLineDash([8, 6]);
          ctx.lineDashOffset = -this.time * dashSpeed;
          ctx.strokeStyle = style.color;
          ctx.globalAlpha = emphasized ? 0.55 + (groupHint ? pulse * 0.25 : 0.15) : allOpen ? 0.34 : 0.48;
          ctx.lineWidth = emphasized ? 8.5 : allOpen ? 5.5 : 7;
          ctx.shadowColor = style.color;
          ctx.shadowBlur = emphasized ? 18 : allOpen ? 8 : 13;
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.lineTo(b.cx, b.cy);
          ctx.stroke();
          ctx.strokeStyle = emphasized ? style.rim : style.glow;
          ctx.globalAlpha = emphasized ? 1 : allOpen ? 0.72 : 0.96;
          ctx.lineWidth = emphasized ? 3.4 : allOpen ? 2.4 : 2.9;
          ctx.shadowColor = style.color;
          ctx.shadowBlur = emphasized ? 12 : 6;
          ctx.beginPath();
          ctx.moveTo(a.cx, a.cy);
          ctx.lineTo(b.cx, b.cy);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    drawPin(ctx, g, state) {
      const isOpenState = state.pulledPins.has(g.pinId);
      const rawProgress = this.pinPullProgress[g.pinId] ?? (isOpenState ? 1 : 0);
      const progress = Math.max(0, Math.min(1, rawProgress));
      const ease = 1 - Math.pow(1 - progress, 3);
      const isHint = this.isPinInTargetGroup(g, this.hintPinId) && !isOpenState;
      const isHover = this.isPinInTargetGroup(g, this.hoveredPinId) && !isOpenState;
      const flashAmt = Math.max(0, Math.min(1, (this.pinFlashTimer[g.pinId] ?? 0) / 0.65));
      const linkStyle = g.linkStyle;
      const isLinked = Boolean(linkStyle);
      const lampOpen = isOpenState || progress >= 0.35;
      const halfInner = g.innerW * 0.5;
      const minX = -halfInner - g.leftPodW;
      const maxX = halfInner + g.rightPodW;
      const halfPlateH = g.plateH * 0.5;
      const halfFrameH = g.frameH * 0.5;
      const railH = 3.6;
      ctx.save();
      ctx.translate(g.cx, g.cy);
      ctx.rotate(g.angle);
      if (isHint || flashAmt > 0.05) {
        const pulse = isHint ? 0.5 + 0.5 * Math.sin(this.time * 7.5) : flashAmt;
        const auraColor = linkStyle ? linkStyle.color : "#4effbe";
        const auraStroke = linkStyle ? linkStyle.rim : "#b5ffe5";
        ctx.save();
        ctx.shadowColor = auraColor;
        ctx.shadowBlur = 16 + pulse * 14;
        ctx.globalAlpha = 0.28 + pulse * 0.34;
        ctx.fillStyle = auraColor;
        this.roundRect(ctx, minX - 4, -halfFrameH - 4, g.totalW + 8, g.frameH + 8, 7);
        ctx.fill();
        ctx.globalAlpha = 0.78 + pulse * 0.22;
        ctx.strokeStyle = auraStroke;
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.restore();
      } else if (isHover) {
        ctx.save();
        ctx.shadowColor = linkStyle ? linkStyle.color : "#d2e4f5";
        ctx.shadowBlur = 12;
        ctx.strokeStyle = linkStyle ? linkStyle.glow : "rgba(220, 236, 250, 0.85)";
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, minX - 2.5, -halfFrameH - 2.5, g.totalW + 5, g.frameH + 5, 6);
        ctx.stroke();
        ctx.restore();
      } else if (linkStyle) {
        ctx.save();
        ctx.shadowColor = linkStyle.color;
        ctx.shadowBlur = isOpenState ? 6 : 10;
        ctx.strokeStyle = linkStyle.color;
        ctx.globalAlpha = isOpenState ? 0.45 : 0.65;
        ctx.lineWidth = 1.8;
        this.roundRect(ctx, minX - 1.5, -halfFrameH - 1.5, g.totalW + 3, g.frameH + 3, 5);
        ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      this.roundRect(ctx, minX, -halfFrameH + 2.5, g.leftPodW, g.frameH, 3.5);
      ctx.fill();
      this.roundRect(ctx, halfInner, -halfFrameH + 2.5, g.rightPodW, g.frameH, 3.5);
      ctx.fill();
      if (ease < 0.98) {
        ctx.globalAlpha = 1 - ease;
        ctx.fillRect(-halfInner, -halfPlateH + 2.5, g.innerW, g.plateH);
      }
      ctx.restore();
      if (ease < 0.995) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(-halfInner, -halfPlateH, g.innerW, g.plateH);
        ctx.clip();
        const slideOffset = g.slideDir * ease * (g.innerW + 2);
        const doorX = -halfInner + slideOffset;
        const grad = ctx.createLinearGradient(0, -halfPlateH, 0, halfPlateH);
        grad.addColorStop(0, "#f3f8fc");
        grad.addColorStop(0.28, "#cbd7e3");
        grad.addColorStop(0.7, "#93a4b4");
        grad.addColorStop(1, "#687887");
        ctx.fillStyle = grad;
        ctx.fillRect(doorX, -halfPlateH, g.innerW, g.plateH);
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.fillRect(doorX, -halfPlateH, g.innerW, 1.6);
        ctx.fillStyle = "rgba(16, 24, 32, 0.6)";
        ctx.fillRect(doorX, halfPlateH - 1.8, g.innerW, 1.8);
        const trailX = g.slideDir === 1 ? doorX + 4 : doorX + g.innerW - 4;
        ctx.strokeStyle = "rgba(26, 38, 50, 0.42)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(trailX, -halfPlateH + 3);
        ctx.lineTo(trailX, halfPlateH - 3);
        ctx.stroke();
        const arrowCx = doorX + g.innerW * 0.5;
        const dir = g.slideDir;
        const halfLen = Math.min(12.5, g.innerW * 0.3);
        const headLen = halfLen * 0.96;
        const headHalfH = Math.min(6.4, g.plateH * 0.36);
        const shaftHalfH = Math.min(2.7, g.plateH * 0.16);
        const neckX = arrowCx + dir * (halfLen - headLen);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(arrowCx + dir * halfLen, 0);
        ctx.lineTo(neckX, -headHalfH);
        ctx.lineTo(neckX, -shaftHalfH);
        ctx.lineTo(arrowCx - dir * halfLen, -shaftHalfH);
        ctx.lineTo(arrowCx - dir * halfLen, shaftHalfH);
        ctx.lineTo(neckX, shaftHalfH);
        ctx.lineTo(neckX, headHalfH);
        ctx.closePath();
        ctx.fillStyle = "#111b24";
        ctx.fill();
        ctx.lineWidth = 1.15;
        ctx.strokeStyle = "rgba(248, 252, 255, 0.9)";
        ctx.stroke();
        ctx.restore();
        if (isHint || flashAmt > 0.05) {
          const pulse = isHint ? 0.5 + 0.5 * Math.sin(this.time * 7.5) : flashAmt;
          ctx.fillStyle = linkStyle ? linkStyle.glow : "#88ffd6";
          ctx.globalAlpha = 0.22 + pulse * 0.26;
          ctx.fillRect(doorX, -halfPlateH, g.innerW, g.plateH);
        }
        ctx.restore();
      }
      const frameStroke = linkStyle ? isHint || flashAmt > 0.05 ? linkStyle.rim : linkStyle.color : isHint ? "#9cffd8" : isHover ? "#eef6ff" : "#c8d6e3";
      const drawRail = (ry) => {
        if (linkStyle) {
          const rGrad = ctx.createLinearGradient(0, ry, 0, ry + railH);
          rGrad.addColorStop(0, linkStyle.color);
          rGrad.addColorStop(0.55, linkStyle.frameTint);
          rGrad.addColorStop(1, "#14181e");
          ctx.fillStyle = rGrad;
        } else {
          const rGrad = ctx.createLinearGradient(0, ry, 0, ry + railH);
          rGrad.addColorStop(0, "#dde7f0");
          rGrad.addColorStop(0.5, "#9aaab9");
          rGrad.addColorStop(1, "#586776");
          ctx.fillStyle = rGrad;
        }
        ctx.fillRect(-halfInner - 1, ry, g.innerW + 2, railH);
        ctx.strokeStyle = linkStyle ? linkStyle.color : "#3c4956";
        ctx.lineWidth = linkStyle ? 1.1 : 0.85;
        ctx.strokeRect(-halfInner - 1, ry, g.innerW + 2, railH);
        if (linkStyle) {
          ctx.fillStyle = linkStyle.glow;
          ctx.globalAlpha = isOpenState ? 0.72 : 0.92;
          ctx.fillRect(-halfInner + 1, ry + 0.8, g.innerW - 2, 1.3);
          ctx.globalAlpha = 1;
        }
      };
      drawRail(-halfFrameH);
      drawRail(halfFrameH - railH);
      const drawHousingPod = (px, podW, isLeft) => {
        const isStorageSide = isLeft && g.slideDir === -1 || !isLeft && g.slideDir === 1;
        const pGrad = ctx.createLinearGradient(px, -halfFrameH, px + podW, halfFrameH);
        if (linkStyle) {
          pGrad.addColorStop(0, linkStyle.frameTint);
          pGrad.addColorStop(0.5, "#262b33");
          pGrad.addColorStop(1, "#15191f");
        } else {
          pGrad.addColorStop(0, "#dce5ef");
          pGrad.addColorStop(0.45, "#9aaab9");
          pGrad.addColorStop(1, "#5d6d7c");
        }
        ctx.fillStyle = pGrad;
        ctx.strokeStyle = frameStroke;
        ctx.lineWidth = isLinked ? 2.2 : isHint ? 1.9 : 1.5;
        this.roundRect(ctx, px, -halfFrameH, podW, g.frameH, 3.2);
        ctx.fill();
        ctx.stroke();
        const innerEdgeX = isLeft ? px + podW - 2.6 : px;
        if (isStorageSide) {
          ctx.fillStyle = "#090e13";
          ctx.fillRect(innerEdgeX, -halfPlateH + 0.5, 2.6, g.plateH - 1);
        } else {
          ctx.fillStyle = linkStyle ? linkStyle.color : "#eef5fc";
          ctx.globalAlpha = 0.75;
          ctx.fillRect(isLeft ? px + podW - 2 : px + 0.5, -halfPlateH + 2, 1.5, g.plateH - 4);
          ctx.globalAlpha = 1;
        }
        if (isStorageSide) {
          const lampW = Math.max(3.6, podW * 0.34);
          const lampH = Math.max(7.5, g.frameH * 0.42);
          const lx = px + (podW - lampW) * 0.5 + (isLeft ? -0.6 : 0.6);
          const ly = -lampH * 0.5;
          ctx.fillStyle = "#0a0f14";
          this.roundRect(ctx, lx - 1, ly - 1, lampW + 2, lampH + 2, 1.8);
          ctx.fill();
          ctx.save();
          if (lampOpen) {
            ctx.fillStyle = "#2ef2b8";
            ctx.shadowColor = "#1ce6a8";
            ctx.shadowBlur = 8;
          } else {
            ctx.fillStyle = "#475968";
            ctx.shadowBlur = 0;
          }
          this.roundRect(ctx, lx, ly, lampW, lampH, 1.3);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = lampOpen ? "#dcfff4" : "#7b92a3";
          ctx.fillRect(lx + lampW * 0.28, ly + lampH * 0.22, lampW * 0.44, lampH * 0.56);
          ctx.restore();
        } else {
          const rivetX = px + podW * 0.5;
          ctx.fillStyle = linkStyle ? linkStyle.rim : "#eef6ff";
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(rivetX, -halfFrameH + 4, 1.15, 0, Math.PI * 2);
          ctx.arc(rivetX, halfFrameH - 4, 1.15, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      };
      drawHousingPod(minX, g.leftPodW, true);
      drawHousingPod(halfInner, g.rightPodW, false);
      if (linkStyle) {
        const badgeLocalX = 0;
        const badgeLocalY = -halfFrameH - 4.5;
        const badgeR = this.board.w < 330 ? 9.5 : 10.5;
        ctx.save();
        ctx.translate(badgeLocalX, badgeLocalY);
        ctx.rotate(-g.angle);
        ctx.shadowColor = isHint || flashAmt > 0.05 ? linkStyle.rim : "rgba(0, 0, 0, 0.75)";
        ctx.shadowBlur = isHint || flashAmt > 0.05 ? 12 : 5;
        ctx.shadowOffsetY = isHint || flashAmt > 0.05 ? 0 : 1.5;
        ctx.fillStyle = linkStyle.color;
        ctx.strokeStyle = linkStyle.rim;
        ctx.lineWidth = isHint || flashAmt > 0.05 ? 2.4 : 1.9;
        ctx.beginPath();
        ctx.arc(0, 0, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = linkStyle.badgeText;
        ctx.font = `800 ${this.board.w < 330 ? 12 : 13}px SpaceMonoVault, "Hiragino Kaku Gothic ProN", sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(linkStyle.label, 0, 0.5);
        ctx.restore();
      }
      if (g.keyNumber > 0) {
        const numLabel = g.keyNumber === 10 ? "0" : String(g.keyNumber);
        const keySize = this.board.w < 330 ? 15 : 16;
        const keyHalf = keySize * 0.5;
        const numLocalX = 0;
        const numLocalY = halfFrameH + 5.5;
        ctx.save();
        ctx.translate(numLocalX, numLocalY);
        ctx.rotate(-g.angle);
        if (isOpenState) {
          ctx.globalAlpha = 0.45;
        }
        ctx.shadowColor = isHint ? "#4effbe" : "rgba(0, 0, 0, 0.72)";
        ctx.shadowBlur = isHint ? 8 : 3.5;
        ctx.shadowOffsetY = isHint ? 0 : 1;
        ctx.fillStyle = isOpenState ? "#0e241d" : "#081e17";
        ctx.strokeStyle = isHint ? "#8effd8" : isOpenState ? "#5b7a6f" : "#f3d78a";
        ctx.lineWidth = isHint ? 1.8 : 1.4;
        this.roundRect(ctx, -keyHalf, -keyHalf, keySize, keySize, 4);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.fillStyle = isOpenState ? "#9ab7ad" : "#fff5d1";
        ctx.font = `700 ${this.board.w < 330 ? 10 : 11}px SpaceMonoVault, ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(numLabel, 0, 0.5);
        ctx.restore();
      }
      ctx.restore();
    }
    drawParticles(ctx) {
      for (const p of this.particles) {
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        if (p.kind === "glitch") {
          ctx.fillRect(p.x - p.r * 0.7, p.y - p.r * 0.5, p.r * 1.4, p.r);
        } else if (p.kind === "sparkle") {
          ctx.beginPath();
          const r = p.r;
          ctx.moveTo(p.x, p.y - r);
          ctx.lineTo(p.x + r * 0.35, p.y - r * 0.35);
          ctx.lineTo(p.x + r, p.y);
          ctx.lineTo(p.x + r * 0.35, p.y + r * 0.35);
          ctx.lineTo(p.x, p.y + r);
          ctx.lineTo(p.x - r * 0.35, p.y + r * 0.35);
          ctx.lineTo(p.x - r, p.y);
          ctx.lineTo(p.x - r * 0.35, p.y - r * 0.35);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  };

  // src/main.ts
  var DEFAULT_RECORDS = {
    best60: 0,
    bestEndless: 0,
    bestRelaxed: 0
  };
  var MIDORI_SUCCESS = "\u30AD\u30DF\u3001\u306A\u304B\u306A\u304B\u3084\u308B\u3058\u3083\u306A\u3044\u304B";
  var MIDORI_FAIL = "\u304A\u3084\u3001\u3082\u3046\u4E00\u5EA6\u8003\u3048\u3066\u307F\u3088\u3046\u304B";
  var MidoriVaultGame = class {
    canvas;
    renderer;
    audio;
    // DOM elements
    titleOverlay;
    hudOverlay;
    countdownOverlay;
    resultOverlay;
    failOverlay;
    failDialogueEl;
    confirmModal;
    confirmModalSummary;
    saveToastEl;
    seedInput;
    diffRow;
    endlessResumePanel;
    resumeQnumEl;
    resumeScoreEl;
    resumeSeedEl;
    best60El;
    bestEndlessEl;
    hudModeLabel;
    hudQnum;
    hudScore;
    hudTimerPill;
    hudTimer;
    hudSeed;
    midoriDialogue;
    ruleBannerEl;
    btnMute;
    btnReset;
    btnFinish;
    btnSaveTitle;
    countdownNum;
    resultTitle;
    resultDialogue;
    resultScore;
    resultBest;
    resultSeed;
    // Game state
    screen = "title";
    mode = "challenge60";
    difficulty = "easy";
    activeSeed = "00000000";
    score = 0;
    questionNumber = 1;
    timeRemaining = 60;
    puzzleTime = 0;
    countdownLeft = 3;
    lastCountdownInt = 3;
    paused = false;
    modalPaused = false;
    records = { ...DEFAULT_RECORDS };
    endlessSave = null;
    endlessSaveHydrated = false;
    endlessSaveSeq = 0;
    saveInProgress = false;
    dialogueText = "\u3055\u3066\u3001\u3069\u306E\u30B7\u30E3\u30C3\u30BF\u30FC\u304B\u3089\u958B\u3051\u308B\uFF1F";
    dialogueMood = "normal";
    saveToastTimerId = null;
    puzzle = null;
    puzzleState = null;
    transitionTimer = 0;
    pendingAction = null;
    pendingBlockerImpact = null;
    lastFrameMs = 0;
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.renderer = new VaultRenderer(this.canvas);
      this.audio = new VaultAudio();
      this.titleOverlay = document.getElementById("title-overlay");
      this.hudOverlay = document.getElementById("hud-overlay");
      this.countdownOverlay = document.getElementById("countdown-overlay");
      this.resultOverlay = document.getElementById("result-overlay");
      this.failOverlay = document.getElementById("fail-overlay");
      this.failDialogueEl = document.getElementById("fail-dialogue");
      this.confirmModal = document.getElementById("confirm-modal");
      this.confirmModalSummary = document.getElementById("confirm-modal-summary");
      this.saveToastEl = document.getElementById("save-toast");
      this.seedInput = document.getElementById("seed-input");
      this.diffRow = document.getElementById("diff-row");
      this.endlessResumePanel = document.getElementById("endless-resume-panel");
      this.resumeQnumEl = document.getElementById("resume-qnum");
      this.resumeScoreEl = document.getElementById("resume-score");
      this.resumeSeedEl = document.getElementById("resume-seed");
      this.best60El = document.getElementById("best-60");
      this.bestEndlessEl = document.getElementById("best-endless");
      this.hudModeLabel = document.getElementById("hud-mode-label");
      this.hudQnum = document.getElementById("hud-qnum");
      this.hudScore = document.getElementById("hud-score");
      this.hudTimerPill = document.getElementById("hud-timer-pill");
      this.hudTimer = document.getElementById("hud-timer");
      this.hudSeed = document.getElementById("hud-seed");
      this.midoriDialogue = document.getElementById("midori-dialogue");
      this.ruleBannerEl = document.getElementById("rule-banner");
      this.btnMute = document.getElementById("btn-mute");
      this.btnReset = document.getElementById("btn-reset");
      this.btnFinish = document.getElementById("btn-finish");
      this.btnSaveTitle = document.getElementById("btn-save-title");
      this.countdownNum = document.getElementById("countdown-num");
      this.resultTitle = document.getElementById("result-title");
      this.resultDialogue = document.getElementById("result-dialogue");
      this.resultScore = document.getElementById("result-score");
      this.resultBest = document.getElementById("result-best");
      this.resultSeed = document.getElementById("result-seed");
      this.bindUI();
      this.bindCanvasInput();
      this.exposeWindowGame();
      this.renderEndlessResumeUI();
      void this.hydrateRecords();
      void this.hydrateEndlessSave();
      this.puzzle = generatePuzzle("04829173", "relaxed", "normal", 1);
      this.puzzleState = createInitialState(this.puzzle);
      this.renderer.resetForPuzzle(this.puzzle);
      this.renderer.setTitleMode(true);
      this.syncWindowState();
      window.addEventListener("resize", () => this.renderer.resize());
      this.lastFrameMs = performance.now();
      requestAnimationFrame((now) => this.loop(now));
    }
    async hydrateRecords() {
      try {
        const saved = await loadState("midori_vault_records", DEFAULT_RECORDS);
        this.records = {
          best60: Number.isFinite(saved?.best60) ? Number(saved.best60) : 0,
          bestEndless: Number.isFinite(saved?.bestEndless) ? Number(saved.bestEndless) : 0,
          bestRelaxed: Number.isFinite(saved?.bestRelaxed) ? Number(saved.bestRelaxed) : 0
        };
        this.updateBestDisplay();
      } catch {
      }
    }
    updateBestDisplay() {
      this.best60El.textContent = String(this.records.best60);
      this.bestEndlessEl.textContent = String(this.records.bestEndless);
    }
    renderEndlessResumeUI() {
      const showResume = this.mode === "endless" && this.endlessSave !== null;
      this.endlessResumePanel.classList.toggle("hidden", !showResume);
      if (this.endlessSave) {
        this.resumeQnumEl.textContent = String(this.endlessSave.questionNumber);
        this.resumeScoreEl.textContent = String(this.endlessSave.score);
        this.resumeSeedEl.textContent = this.endlessSave.seed;
      }
    }
    async hydrateEndlessSave() {
      const seq = ++this.endlessSaveSeq;
      try {
        const loaded = await loadEndlessSuspendSave();
        if (seq !== this.endlessSaveSeq) {
          return this.endlessSave;
        }
        this.endlessSave = loaded;
        this.endlessSaveHydrated = true;
        this.renderEndlessResumeUI();
        this.syncWindowState();
        return this.endlessSave;
      } catch {
        if (seq === this.endlessSaveSeq) {
          this.endlessSaveHydrated = true;
        }
        return this.endlessSave;
      }
    }
    bindUI() {
      const modeBtns = Array.from(document.querySelectorAll(".mode-btn"));
      modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          void this.audio.initAndUnlock();
          this.audio.playUiClick();
          const m = btn.dataset.mode;
          this.mode = m;
          modeBtns.forEach((b) => b.classList.toggle("active", b === btn));
          this.diffRow.classList.toggle("hidden", this.mode !== "relaxed");
          this.renderEndlessResumeUI();
          if (this.mode === "endless" && this.endlessSave === null) {
            void this.hydrateEndlessSave();
          }
        });
      });
      const diffBtns = Array.from(document.querySelectorAll(".diff-btn"));
      diffBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          void this.audio.initAndUnlock();
          this.audio.playUiClick();
          this.difficulty = btn.dataset.diff;
          diffBtns.forEach((b) => b.classList.toggle("active", b === btn));
        });
      });
      document.getElementById("btn-clear-seed").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.seedInput.value = "";
        this.seedInput.focus();
      });
      document.getElementById("btn-start").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        const seed = resolveSeedInput(this.seedInput.value);
        this.startRun(this.mode, seed, this.difficulty);
      });
      document.getElementById("btn-resume-endless").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        void this.resumeEndlessRun();
      });
      this.btnMute.addEventListener("click", () => {
        const muted = this.audio.toggleMute();
        this.btnMute.textContent = muted ? "\u{1F507}" : "\u{1F50A}";
      });
      document.getElementById("btn-hint").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.triggerHint();
      });
      this.btnReset.addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.resetCurrentPuzzle();
      });
      this.btnFinish.addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.finishRun();
      });
      this.btnSaveTitle.addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        void this.requestEndlessSaveAndReturn();
      });
      document.getElementById("btn-confirm-overwrite").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        void this.performEndlessSaveAndReturn();
      });
      document.getElementById("btn-confirm-cancel").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.closeConfirmModal();
      });
      this.saveToastEl.addEventListener("click", () => {
        this.hideSaveToast();
      });
      document.getElementById("btn-title").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.showTitle();
      });
      document.getElementById("btn-retry-seed").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.startRun(this.mode, this.activeSeed, this.difficulty);
      });
      document.getElementById("btn-result-title").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.showTitle();
      });
      document.getElementById("btn-fail-retry").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.retryAfterFail();
      });
      document.getElementById("btn-fail-title").addEventListener("click", () => {
        void this.audio.initAndUnlock();
        this.audio.playUiClick();
        this.showTitle();
      });
      window.addEventListener("keydown", (e) => {
        if (this.modalPaused) {
          if (e.key === "Escape") {
            e.preventDefault();
            this.closeConfirmModal();
          }
          return;
        }
        if (this.screen === "title") {
          if (e.key === "Enter" || e.key === " " && document.activeElement !== this.seedInput) {
            e.preventDefault();
            void this.audio.initAndUnlock();
            this.audio.playUiClick();
            const seed = resolveSeedInput(this.seedInput.value);
            this.startRun(this.mode, seed, this.difficulty);
          }
          return;
        }
        if (document.activeElement === this.seedInput) return;
        if (this.screen === "playing") {
          if (e.key === "r" || e.key === "R") {
            this.resetCurrentPuzzle();
          } else if (e.key === "h" || e.key === "H") {
            this.triggerHint();
          } else if (!this.pendingAction) {
            let digitChar = null;
            if (e.key >= "0" && e.key <= "9") {
              digitChar = e.key;
            } else if (e.code.startsWith("Digit") && e.code.length === 6) {
              digitChar = e.code[5];
            } else if (e.code.startsWith("Numpad") && e.code.length === 7) {
              digitChar = e.code[6];
            }
            if (digitChar !== null && digitChar >= "0" && digitChar <= "9") {
              const num = digitChar === "0" ? 10 : Number(digitChar);
              const pinId = this.renderer.getPinIdByNumber(num);
              if (pinId && this.puzzleState && !this.puzzleState.pulledPins.has(pinId)) {
                e.preventDefault();
                void this.audio.initAndUnlock();
                this.pullPin(pinId);
              }
            }
          }
        }
      });
    }
    bindCanvasInput() {
      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.screen !== "playing" || this.pendingAction || this.modalPaused) return;
        void this.audio.initAndUnlock();
        const pinId = this.renderer.hitTestPin(e.clientX, e.clientY, this.puzzleState);
        if (pinId) {
          this.pullPin(pinId);
        }
      });
      this.canvas.addEventListener("pointermove", (e) => {
        if (this.screen !== "playing" || this.modalPaused) {
          this.renderer.setHoveredPin(null);
          this.canvas.style.cursor = "default";
          return;
        }
        const pinId = this.renderer.hitTestPin(e.clientX, e.clientY, this.puzzleState);
        this.renderer.setHoveredPin(pinId);
        this.canvas.style.cursor = pinId ? "pointer" : "default";
      });
    }
    setDialogue(text, mood = "normal") {
      this.dialogueText = text;
      this.dialogueMood = mood;
      this.midoriDialogue.textContent = text;
      this.midoriDialogue.classList.remove("state-success", "state-fail");
      if (mood === "success") this.midoriDialogue.classList.add("state-success");
      if (mood === "fail") this.midoriDialogue.classList.add("state-fail");
    }
    showSaveToast(message) {
      this.saveToastEl.textContent = message;
      this.saveToastEl.classList.remove("hidden");
      if (this.saveToastTimerId !== null) {
        window.clearTimeout(this.saveToastTimerId);
      }
      this.saveToastTimerId = window.setTimeout(() => {
        this.hideSaveToast();
      }, 4500);
    }
    hideSaveToast() {
      if (this.saveToastTimerId !== null) {
        window.clearTimeout(this.saveToastTimerId);
        this.saveToastTimerId = null;
      }
      this.saveToastEl.classList.add("hidden");
    }
    openConfirmModal(existing) {
      this.modalPaused = true;
      this.confirmModalSummary.textContent = `\u4FDD\u5B58\u4E2D: \u7B2C${existing.questionNumber}\u554F \uFF0F \u6551\u51FA ${existing.score}\u4EF6 \uFF0F SEED: ${existing.seed}`;
      this.confirmModal.classList.remove("hidden");
    }
    closeConfirmModal() {
      this.modalPaused = false;
      this.confirmModal.classList.add("hidden");
    }
    async requestEndlessSaveAndReturn() {
      if (this.saveInProgress) return;
      if (this.mode !== "endless" || this.screen !== "playing" || !this.puzzle || !this.puzzleState) {
        return;
      }
      if (this.puzzleState.status === "lost") return;
      if (!this.endlessSaveHydrated) {
        await this.hydrateEndlessSave();
        const latestState = this.puzzleState;
        if (this.mode !== "endless" || this.screen !== "playing" || !this.puzzle || !latestState) {
          return;
        }
        if (latestState.status === "lost") return;
      }
      const existing = this.endlessSave;
      if (existing !== null) {
        this.openConfirmModal(existing);
        return;
      }
      await this.performEndlessSaveAndReturn();
    }
    async performEndlessSaveAndReturn() {
      if (this.saveInProgress) return false;
      if (this.mode !== "endless" || this.screen !== "playing" || !this.puzzle || !this.puzzleState) {
        this.closeConfirmModal();
        return false;
      }
      if (this.puzzleState.status === "lost") {
        this.closeConfirmModal();
        return false;
      }
      this.saveInProgress = true;
      try {
        const effectiveDiff = resolveQuestionDifficulty("endless", this.difficulty, this.questionNumber);
        const clonedContents = {};
        for (const [k, v] of Object.entries(this.puzzleState.contents)) {
          clonedContents[k] = [...v];
        }
        const savePayload = {
          version: ENDLESS_SAVE_VERSION,
          mode: "endless",
          savedAt: Date.now(),
          seed: this.activeSeed,
          questionNumber: this.questionNumber,
          difficulty: effectiveDiff,
          score: this.score,
          puzzleTime: this.puzzleTime,
          puzzleId: this.puzzle.id,
          puzzleState: {
            pulledPins: Array.from(this.puzzleState.pulledPins),
            contents: clonedContents,
            keyUnlocked: this.puzzleState.keyUnlocked,
            status: this.puzzleState.status,
            gemsCollected: this.puzzleState.gemsCollected,
            totalGems: this.puzzleState.totalGems
          },
          visualState: this.renderer.exportBoardVisualState(),
          pendingAction: this.pendingAction,
          transitionTimer: this.transitionTimer,
          pendingBlockerImpact: this.pendingBlockerImpact ? { ...this.pendingBlockerImpact } : null,
          dialogueText: this.dialogueText,
          dialogueMood: this.dialogueMood,
          resetPulse: this.btnReset.classList.contains("primary-pulse")
        };
        const result = await writeEndlessSuspendSave(savePayload);
        this.closeConfirmModal();
        if (result.ok) {
          this.endlessSaveSeq++;
          this.endlessSave = savePayload;
          this.endlessSaveHydrated = true;
          this.hideSaveToast();
          this.showTitle();
          return true;
        }
        this.audio.playFail();
        this.showSaveToast(
          "\u4E2D\u65AD\u30BB\u30FC\u30D6\u306E\u4FDD\u5B58\u306B\u5931\u6557\u3057\u307E\u3057\u305F\u3002\u30D6\u30E9\u30A6\u30B6\u306E\u4FDD\u5B58\u8A2D\u5B9A\u3084\u7A7A\u304D\u5BB9\u91CF\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002\u3053\u306E\u307E\u307E\u30D7\u30EC\u30A4\u3092\u7D9A\u3051\u3089\u308C\u307E\u3059\u3002"
        );
        this.setDialogue(
          "\u4E2D\u65AD\u30BB\u30FC\u30D6\u306E\u4FDD\u5B58\u306B\u5931\u6557\u3057\u305F\u3088\u3002\u30D6\u30E9\u30A6\u30B6\u306E\u4FDD\u5B58\u8A2D\u5B9A\u3084\u7A7A\u304D\u5BB9\u91CF\u3092\u78BA\u8A8D\u3057\u3066\u306D\u3002\u3053\u306E\u307E\u307E\u30D7\u30EC\u30A4\u3092\u7D9A\u3051\u3089\u308C\u308B\u3088\u3002",
          "fail"
        );
        this.syncWindowState();
        return false;
      } finally {
        this.saveInProgress = false;
      }
    }
    async resumeEndlessRun() {
      const save = this.endlessSave ?? await this.hydrateEndlessSave();
      if (!save) {
        this.renderEndlessResumeUI();
        this.showSaveToast("\u6709\u52B9\u306A\u4E2D\u65AD\u30BB\u30FC\u30D6\u304C\u898B\u3064\u304B\u308A\u307E\u305B\u3093\u3067\u3057\u305F\u3002");
        return false;
      }
      const effectiveDiff = resolveQuestionDifficulty("endless", save.difficulty, save.questionNumber);
      const puzzle = generatePuzzle(save.seed, "endless", effectiveDiff, save.questionNumber);
      const hydrated = hydratePuzzleStateFromSave(puzzle, save);
      if (!hydrated) {
        this.showSaveToast("\u4E2D\u65AD\u30BB\u30FC\u30D6\u306E\u5FA9\u5143\u306B\u5931\u6557\u3057\u307E\u3057\u305F\u3002");
        return false;
      }
      this.mode = "endless";
      this.difficulty = effectiveDiff;
      this.activeSeed = save.seed;
      this.score = save.score;
      this.questionNumber = save.questionNumber;
      this.timeRemaining = 60;
      this.puzzleTime = save.puzzleTime;
      this.puzzle = puzzle;
      this.puzzleState = hydrated;
      this.pendingAction = save.pendingAction;
      this.transitionTimer = save.transitionTimer;
      this.pendingBlockerImpact = save.pendingBlockerImpact ? { ...save.pendingBlockerImpact } : null;
      this.closeConfirmModal();
      this.hideSaveToast();
      this.titleOverlay.classList.add("hidden");
      this.resultOverlay.classList.add("hidden");
      this.failOverlay.classList.add("hidden");
      this.countdownOverlay.classList.add("hidden");
      this.hudOverlay.classList.remove("hidden");
      this.renderer.setTitleMode(false);
      this.renderer.setHasSuspendBar(true);
      this.renderer.resetForPuzzle(puzzle);
      this.renderer.restoreBoardVisualState(puzzle, hydrated, save.visualState);
      this.applyRuleBannerForPuzzle(puzzle);
      this.hudSeed.textContent = `SEED: ${this.activeSeed}`;
      this.hudTimerPill.classList.add("hidden");
      this.btnFinish.classList.remove("hidden");
      this.btnSaveTitle.classList.remove("hidden");
      this.hudModeLabel.textContent = "\u30A8\u30F3\u30C9\u30EC\u30B9";
      this.btnReset.classList.toggle("primary-pulse", save.resetPulse);
      this.setDialogue(
        save.dialogueText || "\u304A\u304B\u3048\u308A\u3002\u7D9A\u304D\u304B\u3089\u30C7\u30FC\u30BF\u6551\u51FA\u3092\u518D\u958B\u3057\u3088\u3046\u3002",
        save.dialogueMood
      );
      this.screen = "playing";
      this.syncHud();
      this.syncWindowState();
      return true;
    }
    startRun(mode, seed, difficulty) {
      this.mode = mode;
      this.difficulty = mode === "endless" ? resolveQuestionDifficulty("endless", difficulty, 1) : difficulty;
      this.activeSeed = seed;
      this.score = 0;
      this.questionNumber = 1;
      this.timeRemaining = 60;
      this.pendingAction = null;
      this.pendingBlockerImpact = null;
      this.transitionTimer = 0;
      this.closeConfirmModal();
      this.hideSaveToast();
      this.titleOverlay.classList.add("hidden");
      this.resultOverlay.classList.add("hidden");
      this.failOverlay.classList.add("hidden");
      this.hudOverlay.classList.remove("hidden");
      this.renderer.setTitleMode(false);
      this.renderer.setHasSuspendBar(this.mode === "endless");
      this.hudSeed.textContent = `SEED: ${this.activeSeed}`;
      this.hudTimerPill.classList.toggle("hidden", this.mode !== "challenge60");
      this.btnFinish.classList.toggle("hidden", this.mode === "challenge60");
      this.btnSaveTitle.classList.toggle("hidden", this.mode !== "endless");
      const diffLabel = this.difficulty === "easy" ? "\u521D\u7D1A" : this.difficulty === "normal" ? "\u4E2D\u7D1A" : "\u4E0A\u7D1A";
      this.hudModeLabel.textContent = this.mode === "challenge60" ? "60\u79D2" : this.mode === "relaxed" ? `\u3058\u3063\u304F\u308A(${diffLabel})` : "\u30A8\u30F3\u30C9\u30EC\u30B9";
      this.loadQuestion(1);
      if (this.mode === "challenge60") {
        this.screen = "countdown";
        this.countdownLeft = 3;
        this.lastCountdownInt = 3;
        this.countdownNum.textContent = "3";
        this.countdownOverlay.classList.remove("hidden");
        this.audio.playCountdown(false);
      } else {
        this.screen = "playing";
        this.countdownOverlay.classList.add("hidden");
      }
      this.syncHud();
      this.syncWindowState();
    }
    hasActualLinkedShutters(puzzle) {
      const counts = /* @__PURE__ */ new Map();
      for (const p of puzzle.pins) {
        if (!p.linkGroup) continue;
        const n = (counts.get(p.linkGroup) ?? 0) + 1;
        if (n >= 2) return true;
        counts.set(p.linkGroup, n);
      }
      return false;
    }
    applyRuleBannerForPuzzle(puzzle) {
      const hasLinked = this.hasActualLinkedShutters(puzzle);
      const hasKey = puzzle.chambers.some((c) => c.role === "keyhole");
      const hasBlocker = Boolean(puzzle.blockers && puzzle.blockers.length > 0);
      let bannerText = puzzle.ruleBanner ?? "";
      if (hasLinked && !bannerText.includes("\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5")) {
        bannerText = hasKey ? "\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5 \uFF0F \u{1F511} \u30AD\u30FC\u3067\u8A8D\u8A3C\u89E3\u9664" : "\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5";
      }
      if (hasBlocker) {
        if (hasLinked && hasKey) {
          bannerText = "\u8272\u30FB\u6587\u5B57\u306F\u9023\u52D5 \uFF0F \u{1F511}\u8A8D\u8A3C \uFF0F \u30D6\u30ED\u30C3\u30AF\u306E\u9699\u306B\u901A\u3059";
        } else if (hasLinked) {
          bannerText = "\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u306F\u9023\u52D5 \uFF0F \u30D6\u30ED\u30C3\u30AF\u306E\u9699\u306B\u901A\u3059";
        } else if (hasKey) {
          bannerText = "\u{1F511}\u30AD\u30FC\u3067\u8A8D\u8A3C\u89E3\u9664 \uFF0F \u30D6\u30ED\u30C3\u30AF\u306E\u9699\u306B\u901A\u3059";
        } else {
          bannerText = "\u79FB\u52D5\u30D6\u30ED\u30C3\u30AF\u304C\u7AEF\u306B\u5BC4\u3063\u305F\u9699\u306B\u30C7\u30FC\u30BF\u3092\u901A\u305D\u3046";
        }
      }
      puzzle.ruleBanner = bannerText || void 0;
      this.ruleBannerEl.textContent = bannerText;
      this.ruleBannerEl.classList.toggle("hidden", bannerText.length === 0);
      this.ruleBannerEl.classList.toggle("linked-rule", hasLinked);
      this.renderer.setHasRuleBanner(bannerText.length > 0);
      return { hasLinked, hasKey, hasBlocker };
    }
    loadQuestion(qNum) {
      this.questionNumber = qNum;
      if (this.mode === "endless") {
        this.difficulty = resolveQuestionDifficulty("endless", this.difficulty, qNum);
      }
      this.puzzleTime = 0;
      this.puzzle = generatePuzzle(this.activeSeed, this.mode, this.difficulty, qNum);
      this.puzzleState = createInitialState(this.puzzle);
      this.renderer.resetForPuzzle(this.puzzle);
      const { hasLinked, hasKey, hasBlocker } = this.applyRuleBannerForPuzzle(this.puzzle);
      this.btnReset.classList.remove("primary-pulse");
      this.pendingAction = null;
      this.pendingBlockerImpact = null;
      this.transitionTimer = 0;
      if (qNum === 1 && hasBlocker) {
        this.setDialogue("\u4E0A\u7D1A\u306F\u5927\u578B\u56DE\u8DEF\u3060\u3088\u3002\u5F80\u5FA9\u3059\u308B\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u9699\u3092\u898B\u6975\u3081\u3066\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u3044\u3066\u3054\u3089\u3093\u3002", "normal");
      } else if (qNum === 1) {
        this.setDialogue("\u3055\u3066\u3001\u3069\u306E\u30B7\u30E3\u30C3\u30BF\u30FC\u304B\u3089\u958B\u3051\u308B\uFF1F", "normal");
      } else if (hasBlocker && hasLinked) {
        this.setDialogue("\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u3068\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306E\u7D44\u307F\u5408\u308F\u305B\u3060\u306D\u3002\u624B\u9806\u3068\u30BF\u30A4\u30DF\u30F3\u30B0\u306E\u4E21\u65B9\u3092\u7D44\u307F\u7ACB\u3066\u3088\u3046\u3002", "normal");
      } else if (hasBlocker && hasKey) {
        this.setDialogue("\u8A8D\u8A3C\u30AD\u30FC\u3068\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u3042\u308B\u5927\u578B\u56DE\u8DEF\u3060\u306D\u3002\u307E\u305A\u306F\u843D\u3061\u7740\u3044\u3066\u30EB\u30FC\u30C8\u3092\u6574\u7406\u3057\u3088\u3046\u3002", "normal");
      } else if (hasBlocker) {
        this.setDialogue(this.puzzle.gimmickHint, "normal");
      } else if (hasKey && hasLinked) {
        this.setDialogue("\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3068\u9023\u52D5\u30B7\u30E3\u30C3\u30BF\u30FC\u306E\u7D44\u307F\u5408\u308F\u305B\u3060\u306D\u3002\u56DE\u8DEF\u306E\u624B\u9806\u3092\u7D44\u307F\u7ACB\u3066\u3066\u3054\u3089\u3093\u3002", "normal");
      } else if (hasKey) {
        this.setDialogue("\u30ED\u30C3\u30AF\u3055\u308C\u305F\u8EE2\u9001\u56DE\u8DEF\u304C\u3042\u308B\u306D\u3002\u307E\u305A\u306F\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3092\u8A8D\u8A3C\u30DD\u30FC\u30C8\u3078\u5C0E\u3053\u3046\u3002", "normal");
      } else if (hasLinked) {
        this.setDialogue("\u9023\u52D5\u3059\u308B\u30B7\u30E3\u30C3\u30BF\u30FC\u304C\u3042\u308B\u3088\u3046\u3060\u306D\u3002\u540C\u3058\u8272\u30FB\u6587\u5B57\u306E\u6249\u3092\u3088\u304F\u898B\u3066\u3002", "normal");
      } else {
        this.setDialogue(this.puzzle.gimmickHint, "normal");
      }
      this.syncHud();
    }
    resetCurrentPuzzle() {
      if (!this.puzzle || this.screen !== "playing") return;
      this.puzzleTime = 0;
      this.puzzleState = createInitialState(this.puzzle);
      this.renderer.resetForPuzzle(this.puzzle);
      this.btnReset.classList.remove("primary-pulse");
      this.pendingAction = null;
      this.pendingBlockerImpact = null;
      this.transitionTimer = 0;
      this.setDialogue("\u56DE\u8DEF\u3092\u521D\u671F\u72B6\u614B\u306B\u623B\u3057\u305F\u3088\u3002\u843D\u3061\u7740\u3044\u3066\u30EB\u30FC\u30C8\u3092\u898B\u76F4\u3057\u3066\u307F\u3088\u3046\u3002", "normal");
      this.syncWindowState();
    }
    triggerHint() {
      if (!this.puzzle || !this.puzzleState || this.screen !== "playing") return;
      if (this.puzzleState.status !== "active") return;
      const nextPin = getHintPin(this.puzzle, this.puzzleState);
      if (nextPin) {
        this.renderer.setHintPin(nextPin);
        this.audio.playHint();
        const blockers = this.puzzle.blockers ?? [];
        if (blockers.length > 0) {
          const pinObj = this.puzzle.pins.find((p) => p.id === nextPin);
          const guardsBlocker = Boolean(
            pinObj && blockers.some((b) => pinObj.chuteIds.includes(b.chuteId))
          );
          if (guardsBlocker) {
            this.setDialogue(
              "\u3075\u3080\u2026\u2026\u5149\u3063\u3066\u3044\u308B\u30B7\u30E3\u30C3\u30BF\u30FC\u3060\u3088\u3002\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u7AEF\u3078\u5BC4\u3063\u3066\u7DD1\u306E\u901A\u904E\u67A0\u304C\u958B\u3044\u305F\u77AC\u9593\u306B\u958B\u3044\u3066\u3054\u3089\u3093\u3002",
              "normal"
            );
          } else {
            this.setDialogue(
              "\u3075\u3080\u2026\u2026\u307E\u305A\u306F\u5149\u3063\u3066\u3044\u308B\u30B7\u30E3\u30C3\u30BF\u30FC\u3060\u3088\u3002\u30C7\u30FC\u30BF\u3092\u901A\u3059\u6642\u306F\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u304C\u7AEF\u3078\u5BC4\u308B\u9699\u3092\u72D9\u304A\u3046\u3002",
              "normal"
            );
          }
        } else {
          this.setDialogue("\u3075\u3080\u2026\u2026\u307E\u305A\u306F\u5149\u3063\u3066\u3044\u308B\u30B7\u30E3\u30C3\u30BF\u30FC\u3092\u958B\u3044\u3066\u307F\u308B\u3068\u3044\u3044\u3088\u3002", "normal");
        }
      } else {
        this.renderer.setHintPin(null);
        this.audio.playFail();
        this.btnReset.classList.add("primary-pulse");
        this.setDialogue("\u304A\u3084\u3001\u3053\u306E\u307E\u307E\u3067\u306F\u6551\u51FA\u3067\u304D\u306A\u3044\u3088\u3046\u3060\u306D\u3002\u300C\u3084\u308A\u76F4\u3059\u300D\u3092\u62BC\u3057\u3066\u307F\u3088\u3046\u3002", "fail");
      }
    }
    formatFailDialogue(reason) {
      switch (reason) {
        case "lava_gem":
          return `${MIDORI_FAIL}\u3002\u8D64\u71B1\u30C1\u30C3\u30D7\u3067\u30C7\u30FC\u30BF\u304C\u7834\u640D\u3057\u305F\u3088\u3002`;
        case "lava_chest":
          return `${MIDORI_FAIL}\u3002\u8D64\u71B1\u30C1\u30C3\u30D7\u304C\u4FDD\u5B58\u5148SSD\u306B\u6D41\u308C\u8FBC\u3093\u3060\u306D\u3002`;
        case "bomb_gem":
          return `${MIDORI_FAIL}\u3002\u8D64\u3044\u30D0\u30B0\u306B\u30C7\u30FC\u30BF\u304C\u7834\u58CA\u3055\u308C\u305F\u3088\u3002`;
        case "bomb_chest":
          return `${MIDORI_FAIL}\u3002\u8D64\u3044\u30D0\u30B0\u304C\u4FDD\u5B58\u5148SSD\u306B\u4FB5\u5165\u3057\u305F\u306D\u3002`;
        case "gem_drain":
          return `${MIDORI_FAIL}\u3002\u30C7\u30FC\u30BF\u304C\u9694\u96E2\u30B4\u30DF\u7BB1\u3078\u843D\u3061\u3066\u3057\u307E\u3063\u305F\u3088\u3002`;
        case "key_lost":
          return `${MIDORI_FAIL}\u3002\u30A2\u30AF\u30BB\u30B9\u30AD\u30FC\u3092\u5931\u3063\u3066\u3057\u307E\u3063\u305F\u306D\u3002`;
        case "blocker_hit":
          return `${MIDORI_FAIL}\u3002\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306B\u30C7\u30FC\u30BF\u304C\u63A5\u89E6\u3057\u305F\u3088\u3002`;
        default:
          return MIDORI_FAIL;
      }
    }
    pullPin(pinId) {
      if (this.screen !== "playing" || !this.puzzle || !this.puzzleState) return false;
      if (this.puzzleState.status !== "active" || this.pendingAction) return false;
      const pinObj = this.puzzle.pins.find((p) => p.id === pinId);
      if (!pinObj || this.puzzleState.pulledPins.has(pinId)) return false;
      const { nextState, events } = simulatePinPull(this.puzzle, this.puzzleState, pinId);
      const blockers = this.puzzle.blockers ?? [];
      if (blockers.length > 0) {
        const arrivalDelayByChamberSub = /* @__PURE__ */ new Map();
        let hitInfo = null;
        for (let i = 0; i < events.length; i++) {
          const ev = events[i];
          if (ev.type !== "move" || !ev.from || !ev.to || !ev.substance) continue;
          const dur = ev.substance === "water" || ev.substance === "lava" ? 0.34 : 0.4;
          const fromKey = `${ev.from}|${ev.substance}`;
          const delay = arrivalDelayByChamberSub.get(fromKey) ?? 0;
          if ((ev.substance === "gem" || ev.substance === "key") && ev.chuteId) {
            const blk = blockers.find((b) => b.chuteId === ev.chuteId);
            if (blk) {
              const hitDelay = delay + blk.tPos * dur;
              const snap = evaluateBlockerForPuzzle(this.puzzle, blk, this.puzzleTime + hitDelay);
              if (snap && snap.isBlocking) {
                hitInfo = {
                  chuteId: blk.chuteId,
                  tPos: blk.tPos,
                  substance: ev.substance,
                  hitDelay,
                  impactX: snap.crossX,
                  impactY: snap.crossY,
                  eventIndex: i
                };
                break;
              }
            }
          }
          arrivalDelayByChamberSub.set(`${ev.to}|${ev.substance}`, delay + dur * 0.85);
        }
        if (hitInfo) {
          const linkedIds = getLinkedPinIds(this.puzzle, pinId);
          for (const id of linkedIds) {
            this.puzzleState.pulledPins.add(id);
          }
          const hitEv = events[hitInfo.eventIndex];
          if (hitEv.from && this.puzzleState.contents[hitEv.from]) {
            const idx = this.puzzleState.contents[hitEv.from].indexOf(hitInfo.substance);
            if (idx >= 0) this.puzzleState.contents[hitEv.from].splice(idx, 1);
          }
          const eventsUpToHit = events.slice(0, hitInfo.eventIndex + 1);
          this.renderer.setHintPin(null);
          this.renderer.triggerEvents(this.puzzle, eventsUpToHit, {
            chuteId: hitInfo.chuteId,
            maxT: hitInfo.tPos,
            substance: hitInfo.substance
          });
          this.audio.playPinPull(Boolean(pinObj.linkGroup));
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            navigator.vibrate(12);
          }
          this.pendingAction = "blocker_fail";
          this.pendingBlockerImpact = { x: hitInfo.impactX, y: hitInfo.impactY };
          this.transitionTimer = Math.max(0.14, hitInfo.hitDelay);
          this.syncHud();
          this.syncWindowState();
          return true;
        }
      }
      this.puzzleState = nextState;
      this.renderer.setHintPin(null);
      this.renderer.triggerEvents(this.puzzle, events);
      this.audio.playPinPull(Boolean(pinObj.linkGroup));
      if (events.some((e) => e.type === "move" && e.substance === "water")) {
        this.audio.playWaterFlow();
      }
      if (events.some((e) => e.type === "cool_steam")) {
        this.audio.playSteamCool();
      }
      if (events.some((e) => e.type === "key_unlock")) {
        this.audio.playKeyUnlock();
      }
      if (events.some((e) => e.type === "explode")) {
        this.audio.playBombExplode();
      }
      if (events.some((e) => e.type === "gem_collect")) {
        this.audio.playGemCollect();
      }
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(12);
      }
      if (nextState.status === "won") {
        this.score += 1;
        this.audio.playClear();
        this.setDialogue(MIDORI_SUCCESS, "success");
        this.pendingAction = "next_puzzle";
        this.transitionTimer = 0.85;
        void this.persistBestIfNeeded();
      } else if (nextState.status === "lost") {
        this.audio.playFail();
        this.setDialogue(this.formatFailDialogue(nextState.failReason), "fail");
        this.showFailCut(nextState.failReason);
        return true;
      } else {
        const sol = solveFromState(this.puzzle, nextState);
        if (sol === null) {
          this.btnReset.classList.add("primary-pulse");
          this.setDialogue("\u304A\u3084\u3001\u30C7\u30FC\u30BF\u6551\u51FA\u304C\u624B\u8A70\u307E\u308A\u306B\u306A\u3063\u305F\u306D\u3002\u300C\u3084\u308A\u76F4\u3059\u300D\u3067\u518D\u6311\u6226\u3067\u304D\u308B\u3088\u3002", "fail");
        }
      }
      this.syncHud();
      this.syncWindowState();
      return true;
    }
    showFailCut(reason) {
      this.screen = "gameover";
      this.pendingAction = null;
      this.pendingBlockerImpact = null;
      this.transitionTimer = 0;
      if (reason === "blocker_hit") {
        this.failDialogueEl.innerHTML = "\u60DC\u3057\u304B\u3063\u305F\u306D\u3001\u30AD\u30DF\u3002<br>\u304A\u90AA\u9B54\u30D6\u30ED\u30C3\u30AF\u306B\u63A5\u89E6\u3057\u3066\u3057\u307E\u3063\u305F\u3088\u3002\u30BF\u30A4\u30DF\u30F3\u30B0\u3092\u898B\u3066\u3084\u308A\u76F4\u305D\u3046\u304B\uFF1F";
      } else {
        this.failDialogueEl.innerHTML = "\u60DC\u3057\u304B\u3063\u305F\u306D\u3001\u30AD\u30DF\u3002<br>\u3082\u3046\u4E00\u5EA6\u3084\u3063\u3066\u307F\u308B\u304B\u3044\uFF1F";
      }
      this.countdownOverlay.classList.add("hidden");
      this.resultOverlay.classList.add("hidden");
      this.failOverlay.classList.remove("hidden");
      this.syncHud();
      this.syncWindowState();
    }
    retryAfterFail() {
      this.failOverlay.classList.add("hidden");
      if (this.mode === "relaxed") {
        this.screen = "playing";
        this.pendingAction = null;
        this.transitionTimer = 0;
        this.loadQuestion(this.questionNumber);
        this.syncWindowState();
      } else {
        this.startRun(this.mode, this.activeSeed, this.difficulty);
      }
    }
    async persistBestIfNeeded() {
      let changed = false;
      if (this.mode === "challenge60" && this.score > this.records.best60) {
        this.records.best60 = this.score;
        changed = true;
      } else if (this.mode === "endless" && this.score > this.records.bestEndless) {
        this.records.bestEndless = this.score;
        changed = true;
      } else if (this.mode === "relaxed" && this.score > this.records.bestRelaxed) {
        this.records.bestRelaxed = this.score;
        changed = true;
      }
      if (changed) {
        this.updateBestDisplay();
        try {
          await saveState("midori_vault_records", this.records);
        } catch {
        }
      }
    }
    finishRun() {
      this.screen = "gameover";
      this.pendingAction = null;
      this.countdownOverlay.classList.add("hidden");
      this.failOverlay.classList.add("hidden");
      this.resultOverlay.classList.remove("hidden");
      void this.persistBestIfNeeded();
      const best = this.mode === "challenge60" ? this.records.best60 : this.mode === "endless" ? this.records.bestEndless : this.records.bestRelaxed;
      this.resultTitle.textContent = this.mode === "challenge60" ? "60\u79D2\u30C7\u30FC\u30BF\u6551\u51FA \u5B8C\u4E86\uFF01" : this.mode === "endless" ? "\u30A8\u30F3\u30C9\u30EC\u30B9\u6551\u51FA \u7D50\u679C" : "\u3058\u3063\u304F\u308A\u6551\u51FA \u7D50\u679C";
      this.resultScore.textContent = `${this.score}\u4EF6`;
      this.resultBest.textContent = `${best}\u4EF6`;
      this.resultSeed.textContent = this.activeSeed;
      if (this.score >= 5) {
        this.resultDialogue.textContent = `${MIDORI_SUCCESS}\u3002\u898B\u4E8B\u306A\u30C7\u30FC\u30BF\u6551\u51FA\u3060\u3063\u305F\u3088\u3002`;
      } else if (this.score >= 1) {
        this.resultDialogue.textContent = `${MIDORI_SUCCESS}\u3002\u540C\u3058SEED\u3067\u3055\u3089\u306B\u6551\u51FA\u6570\u3092\u4F38\u3070\u3057\u3066\u307F\u308B\u304B\u3044\uFF1F`;
      } else {
        this.resultDialogue.textContent = `${MIDORI_FAIL}\u3002\u56DE\u8DEF\u306E\u9806\u756A\u3092\u898B\u76F4\u305B\u3070\u6B21\u306F\u304D\u3063\u3068\u6551\u51FA\u3067\u304D\u308B\u3088\u3002`;
      }
      this.syncWindowState();
    }
    showTitle() {
      this.screen = "title";
      this.pendingAction = null;
      this.closeConfirmModal();
      this.hideSaveToast();
      this.countdownOverlay.classList.add("hidden");
      this.resultOverlay.classList.add("hidden");
      this.failOverlay.classList.add("hidden");
      this.hudOverlay.classList.add("hidden");
      this.titleOverlay.classList.remove("hidden");
      this.renderer.setTitleMode(true);
      this.renderer.setHasSuspendBar(false);
      document.querySelectorAll(".mode-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.mode === this.mode);
      });
      this.diffRow.classList.toggle("hidden", this.mode !== "relaxed");
      this.updateBestDisplay();
      this.renderEndlessResumeUI();
      if (!this.endlessSaveHydrated || this.endlessSave === null) {
        void this.hydrateEndlessSave();
      }
      this.syncWindowState();
    }
    syncHud() {
      this.hudQnum.textContent = String(this.questionNumber);
      this.hudScore.textContent = String(this.score);
      this.hudTimer.textContent = Math.max(0, this.timeRemaining).toFixed(1);
      this.hudTimerPill.classList.toggle("timer-warn", this.timeRemaining <= 10);
    }
    step(dt) {
      if (this.paused || this.modalPaused) return;
      this.renderer.update(dt, this.puzzle, this.puzzleState);
      if (this.screen === "countdown") {
        this.countdownLeft -= dt;
        const curInt = Math.ceil(this.countdownLeft);
        if (curInt !== this.lastCountdownInt && curInt >= 1) {
          this.lastCountdownInt = curInt;
          this.countdownNum.textContent = String(curInt);
          this.audio.playCountdown(false);
        }
        if (this.countdownLeft <= 0) {
          this.countdownOverlay.classList.add("hidden");
          this.screen = "playing";
          this.audio.playCountdown(true);
          this.syncWindowState();
        }
        return;
      }
      if (this.screen === "playing") {
        this.puzzleTime += dt;
        if (this.mode === "challenge60") {
          this.timeRemaining -= dt;
          if (this.timeRemaining <= 0) {
            this.timeRemaining = 0;
            this.syncHud();
            this.finishRun();
            return;
          }
          this.syncHud();
        }
        if (this.pendingAction) {
          this.transitionTimer -= dt;
          if (this.transitionTimer <= 0) {
            const act = this.pendingAction;
            this.pendingAction = null;
            if (act === "next_puzzle") {
              this.loadQuestion(this.questionNumber + 1);
            } else if (act === "reset_puzzle") {
              this.resetCurrentPuzzle();
            } else if (act === "blocker_fail") {
              if (this.pendingBlockerImpact) {
                this.renderer.triggerBlockerImpact(
                  this.pendingBlockerImpact.x,
                  this.pendingBlockerImpact.y
                );
                this.pendingBlockerImpact = null;
              }
              if (this.puzzleState) {
                this.puzzleState.status = "lost";
                this.puzzleState.failReason = "blocker_hit";
              }
              this.audio.playBombExplode();
              this.audio.playFail();
              this.setDialogue(this.formatFailDialogue("blocker_hit"), "fail");
              this.showFailCut("blocker_hit");
              return;
            }
            this.syncWindowState();
          }
        }
      }
    }
    loop(nowMs) {
      const dt = Math.min(0.05, Math.max(0, (nowMs - this.lastFrameMs) / 1e3));
      this.lastFrameMs = nowMs;
      this.step(dt);
      this.renderer.render(this.puzzle, this.puzzleState, this.puzzleTime);
      requestAnimationFrame((t) => this.loop(t));
    }
    syncWindowState() {
      if (!window.game) return;
      const pulled = this.puzzleState ? Array.from(this.puzzleState.pulledPins) : [];
      const available = this.puzzle ? this.puzzle.pins.filter((p) => !this.puzzleState?.pulledPins.has(p.id)).map((p) => p.id) : [];
      const clonedContents = {};
      if (this.puzzleState) {
        for (const [k, v] of Object.entries(this.puzzleState.contents)) {
          clonedContents[k] = [...v];
        }
      }
      window.game.state = {
        screen: this.screen,
        mode: this.mode,
        difficulty: this.difficulty,
        seed: this.activeSeed,
        score: this.score,
        lives: 1,
        questionNumber: this.questionNumber,
        timeRemaining: Number(this.timeRemaining.toFixed(2)),
        puzzleTime: Number(this.puzzleTime.toFixed(3)),
        puzzleStatus: this.puzzleState?.status ?? "active",
        pulledPins: pulled,
        availablePins: available,
        pinNumberMap: this.renderer.getPinNumberMap(),
        solution: this.puzzle ? [...this.puzzle.solution] : [],
        archetypeId: this.puzzle?.archetypeId ?? "",
        isomorphismSig: this.puzzle?.isomorphismSig ?? "",
        openingRole: this.puzzle?.openingRole ?? "",
        solutionPattern: this.puzzle?.solutionPattern ?? "",
        ruleBanner: this.puzzle?.ruleBanner ?? "",
        keyUnlocked: this.puzzleState?.keyUnlocked ?? false,
        isLargeMap: Boolean(this.puzzle?.isLargeMap),
        blockerCount: this.puzzle?.blockers?.length ?? 0,
        hasEndlessSave: this.endlessSave !== null,
        endlessSaveHydrated: this.endlessSaveHydrated,
        contents: clonedContents,
        travelingCount: this.renderer.getTravelingCount(),
        player: { x: 0, y: 0 }
      };
    }
    exposeWindowGame() {
      window.game = {
        state: {
          screen: this.screen,
          mode: this.mode,
          difficulty: this.difficulty,
          seed: this.activeSeed,
          score: this.score,
          lives: 1,
          questionNumber: this.questionNumber,
          timeRemaining: this.timeRemaining,
          puzzleTime: 0,
          puzzleStatus: "active",
          pulledPins: [],
          availablePins: [],
          pinNumberMap: {},
          solution: [],
          archetypeId: "",
          isomorphismSig: "",
          openingRole: "",
          solutionPattern: "",
          ruleBanner: "",
          keyUnlocked: false,
          isLargeMap: false,
          blockerCount: 0,
          player: { x: 0, y: 0 }
        },
        sim: (seconds) => {
          const steps = Math.max(1, Math.ceil(seconds / 0.016));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            this.step(dt);
          }
          this.renderer.render(this.puzzle, this.puzzleState, this.puzzleTime);
          this.syncWindowState();
        },
        pause: () => {
          this.paused = true;
        },
        resume: () => {
          this.paused = false;
        },
        pullPin: (pinId) => this.pullPin(pinId),
        startMode: (mode, seed, difficulty) => {
          const resolved = resolveSeedInput(seed ?? this.seedInput.value);
          this.startRun(mode, resolved, difficulty ?? this.difficulty);
        }
      };
    }
  };
  document.addEventListener("DOMContentLoaded", () => {
    new MidoriVaultGame();
  });
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvYmxvY2tlci50cyIsICIuLi9zcmMvZW5kbGVzc1NhdmUudHMiLCAiLi4vc3JjL2FyY2hldHlwZXMudHMiLCAiLi4vc3JjL3BybmcudHMiLCAiLi4vc3JjL3NvbHZlci50cyIsICIuLi9zcmMvZ2VuZXJhdG9yLnRzIiwgIi4uL3NyYy9yZW5kZXJlci50cyIsICIuLi9zcmMvbWFpbi50cyJdLAogICJzb3VyY2VzQ29udGVudCI6IFsiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IFBsYXRmb3JtIHN0b3JhZ2UsIGF1dG8tc2F2ZSwgYW5kIHRvdWNoLWdhbWVwYWQgaGVscGVycyBmb3JcbiAqIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIFdyYXBzIGB3aW5kb3cucGlsbG93Zm9ydD8uc3RvcmFnZWAgKHdpdGggYSBzYWZlIGBsb2NhbFN0b3JhZ2VgIGZhbGxiYWNrIGZvclxuICogbG9jYWwgcGxheXRlc3RzIGFuZCBzdGFuZGFsb25lIHByZXZpZXdzKSBhbmQgYHdpbmRvdy5waWxsb3dmb3J0Py5nYW1lcGFkYFxuICogc28gZ2FtZXMgZG8gbm90IG5lZWQgdG8gcmUtaW1wbGVtZW50IHBlcnNpc3RlbmNlIHBsdW1iaW5nIG9yIHJlYWQgU0RLIGAuZC50c2BcbiAqIGZpbGVzIG9uIGV2ZXJ5IGJ1aWxkLlxuICovXG5cbi8qKiBBIHRvdWNoLWdhbWVwYWQgYnV0dG9uIHNwZWMgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCB0eXBlIEdhbWVwYWRCdXR0b24gPSB0cnVlIHwgc3RyaW5nIHwge2xhYmVsOiBzdHJpbmc7IGtleTogc3RyaW5nfTtcblxuLyoqIFRvdWNoLWdhbWVwYWQgY29udHJvbCBsYXlvdXQgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvZ2FtZXBhZC5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgR2FtZXBhZENvbnRyb2xzIHtcbiAgZHBhZD86IHRydWUgfCAnYXJyb3dzJyB8ICd3YXNkJztcbiAgYT86IEdhbWVwYWRCdXR0b247XG4gIGI/OiBHYW1lcGFkQnV0dG9uO1xuICB4PzogR2FtZXBhZEJ1dHRvbjtcbiAgeT86IEdhbWVwYWRCdXR0b247XG4gIGxvb2s/OiAoZHg6IG51bWJlciwgZHk6IG51bWJlcikgPT4gdm9pZDtcbiAgem9vbT86IHRydWU7XG59XG5cbi8qKiBPcHRpb25zIGZvciByZWdpc3RlckF1dG9TYXZlKCksIG1hdGNoaW5nIGBwaWxsb3dmb3J0L3N0b3JhZ2UuZC50c2AuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1dG9TYXZlT3B0aW9ucyB7XG4gIC8qKiBQZXJpb2RpYyBzYXZlIGludGVydmFsIGluIG1zIChkZWZhdWx0IDEwMDAwLCBtaW4gMTAwMDsgMCBkaXNhYmxlcykuICovXG4gIGludGVydmFsTXM/OiBudW1iZXI7XG4gIC8qKiBXaGVuIHNldCwgcGVyc2lzdHMgdGhlIGNhbGxiYWNrJ3MgcmV0dXJuIHZhbHVlIHVuZGVyIHRoaXMgc2luZ2xlIGtleS4gKi9cbiAga2V5Pzogc3RyaW5nO1xufVxuXG4vKiogQ2FsbGJhY2sgcGFzc2VkIHRvIHJlZ2lzdGVyQXV0b1NhdmUoKS4gKi9cbmV4cG9ydCB0eXBlIEF1dG9TYXZlQ2FsbGJhY2sgPSAoXG4gIHJlYXNvbjogc3RyaW5nLFxuKSA9PlxuICB8IFJlY29yZDxzdHJpbmcsIHVua25vd24+XG4gIHwgdW5rbm93blxuICB8IHZvaWRcbiAgfCBQcm9taXNlPFJlY29yZDxzdHJpbmcsIHVua25vd24+IHwgdW5rbm93biB8IHZvaWQ+O1xuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydFN0b3JhZ2Uge1xuICBnZXQ8VCA9IHVua25vd24+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU/OiBUKTogUHJvbWlzZTxUIHwgbnVsbD47XG4gIHNldDxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+O1xuICBkZWxldGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+O1xuICBvbkF1dG9TYXZlKGNhbGxiYWNrOiBBdXRvU2F2ZUNhbGxiYWNrLCBvcHRpb25zPzogQXV0b1NhdmVPcHRpb25zKTogKCkgPT4gdm9pZDtcbn1cblxuaW50ZXJmYWNlIFBpbGxvd2ZvcnRHbG9iYWwge1xuICBzdG9yYWdlPzogUGlsbG93Zm9ydFN0b3JhZ2U7XG4gIGdhbWVwYWQ/OiB7XG4gICAgc2V0Q29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkO1xuICB9O1xufVxuXG4vKipcbiAqIE1heCB0aW1lIChtcykgdG8gd2FpdCBmb3IgdGhlIHBhcmVudC1mcmFtZSBzdG9yYWdlIGJyaWRnZSBiZWZvcmUgZmFsbGluZyBiYWNrXG4gKiB0byBgbG9jYWxTdG9yYWdlYC4gUHJldmVudHMgMTVzIGZyZWV6ZXMgd2hlbiBhIGdhbWUgaXMgZW1iZWRkZWQgaW4gYW4gaWZyYW1lXG4gKiB3aXRob3V0IFBpbGxvd2ZvcnQncyBzdG9yYWdlIGhvc3QgKGUuZy4gWmlwbGluZSBTeFMgb3IgQ3Jvd2RQaXgpLlxuICovXG5jb25zdCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyA9IDIwMDA7XG5cbi8qKiBTdG9yYWdlIGluc3RhbmNlcyB0aGF0IHRpbWVkIG91dCB3aXRoIG5vIGhvc3QgcmVzcG9uZGVyIChjaXJjdWl0IGJyZWFrZXIpLiAqL1xuY29uc3QgdGltZWRPdXRTdG9yYWdlcyA9IG5ldyBXZWFrU2V0PFBpbGxvd2ZvcnRTdG9yYWdlPigpO1xuXG5mdW5jdGlvbiBnZXRQaWxsb3dmb3J0KCk6IFBpbGxvd2ZvcnRHbG9iYWwgfCB1bmRlZmluZWQge1xuICByZXR1cm4gKGdsb2JhbFRoaXMgYXMge3BpbGxvd2ZvcnQ/OiBQaWxsb3dmb3J0R2xvYmFsfSkucGlsbG93Zm9ydDtcbn1cblxuZnVuY3Rpb24gY2FsbEhvc3RTdG9yYWdlPFQ+KFxuICBzdG9yYWdlOiBQaWxsb3dmb3J0U3RvcmFnZSxcbiAgZm46ICgpID0+IFByb21pc2U8VD4sXG4pOiBQcm9taXNlPFQ+IHtcbiAgaWYgKHRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIFByb21pc2UucmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgfVxuICByZXR1cm4gbmV3IFByb21pc2U8VD4oKHJlc29sdmUsIHJlamVjdCkgPT4ge1xuICAgIGxldCBzZXR0bGVkID0gZmFsc2U7XG4gICAgY29uc3QgdGltZXIgPSBzZXRUaW1lb3V0KCgpID0+IHtcbiAgICAgIGlmIChzZXR0bGVkKSByZXR1cm47XG4gICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgIHRpbWVkT3V0U3RvcmFnZXMuYWRkKHN0b3JhZ2UpO1xuICAgICAgY29uc29sZS53YXJuKFxuICAgICAgICAnW3dlYi1raXRdIGhvc3Qgc3RvcmFnZSB0aW1lZCBvdXQ7IGZhbGxpbmcgYmFjayB0byBsb2NhbFN0b3JhZ2UgZm9yIHRoaXMgc2Vzc2lvbi4nLFxuICAgICAgKTtcbiAgICAgIHJlamVjdChuZXcgRXJyb3IoJ0hvc3Qgc3RvcmFnZSB0aW1lZCBvdXQnKSk7XG4gICAgfSwgSE9TVF9TVE9SQUdFX1RJTUVPVVRfTVMpO1xuXG4gICAgUHJvbWlzZS5yZXNvbHZlKClcbiAgICAgIC50aGVuKGZuKVxuICAgICAgLnRoZW4oXG4gICAgICAgICh2YWx1ZSkgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlc29sdmUodmFsdWUpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICAgKGVycikgPT4ge1xuICAgICAgICAgIGNsZWFyVGltZW91dCh0aW1lcik7XG4gICAgICAgICAgaWYgKCFzZXR0bGVkKSB7XG4gICAgICAgICAgICBzZXR0bGVkID0gdHJ1ZTtcbiAgICAgICAgICAgIHJlamVjdChlcnIpO1xuICAgICAgICAgIH1cbiAgICAgICAgfSxcbiAgICAgICk7XG4gIH0pO1xufVxuXG5mdW5jdGlvbiByZWFkTG9jYWxTdG9yYWdlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBUIHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8uZ2V0SXRlbShrZXkpO1xuICAgIGlmIChyYXcgPT09IG51bGwgfHwgcmF3ID09PSB1bmRlZmluZWQpIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gICAgcmV0dXJuIEpTT04ucGFyc2UocmF3KSBhcyBUO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gZGVmYXVsdFZhbHVlO1xuICB9XG59XG5cbmZ1bmN0aW9uIHdyaXRlTG9jYWxTdG9yYWdlKGtleTogc3RyaW5nLCB2YWx1ZTogdW5rbm93bik6IHZvaWQge1xuICB0cnkge1xuICAgIGlmICh2YWx1ZSA9PT0gdW5kZWZpbmVkKSB7XG4gICAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBjb25zdCBzZXJpYWxpemVkID0gSlNPTi5zdHJpbmdpZnkodmFsdWUpO1xuICAgIGlmIChzZXJpYWxpemVkICE9PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5zZXRJdGVtKGtleSwgc2VyaWFsaXplZCk7XG4gICAgfVxuICB9IGNhdGNoIHtcbiAgICAvLyBPcGFxdWUgYmxvYjogaWZyYW1lcyBhbmQgcXVvdGEgZXJyb3JzIHRocm93OyBpZ25vcmUgc2FmZWx5LlxuICB9XG59XG5cbi8qKlxuICogUmVhZHMgcGVyc2lzdGVkIEpTT04gZm9yIGBrZXlgLCBmYWxsaW5nIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAgYW5kIHRoZW5cbiAqIGBkZWZhdWx0VmFsdWVgIHdoZW4gbWlzc2luZyBvciB1bnJlYWRhYmxlLlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZFN0YXRlPFQ+KGtleTogc3RyaW5nLCBkZWZhdWx0VmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmdldCkge1xuICAgIHRyeSB7XG4gICAgICBjb25zdCB2YWx1ZSA9IGF3YWl0IGNhbGxIb3N0U3RvcmFnZShzdG9yYWdlLCAoKSA9PlxuICAgICAgICBzdG9yYWdlLmdldDxUPihrZXksIGRlZmF1bHRWYWx1ZSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHZhbHVlID09PSBudWxsIHx8IHZhbHVlID09PSB1bmRlZmluZWQgPyBkZWZhdWx0VmFsdWUgOiB2YWx1ZTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHJldHVybiByZWFkTG9jYWxTdG9yYWdlKGtleSwgZGVmYXVsdFZhbHVlKTtcbn1cblxuLyoqXG4gKiBQZXJzaXN0cyBKU09OLXNlcmlhbGl6YWJsZSBgdmFsdWVgIHVuZGVyIGBrZXlgIHZpYSBwbGF0Zm9ybSBzdG9yYWdlLCBmYWxsaW5nXG4gKiBiYWNrIHRvIGBsb2NhbFN0b3JhZ2VgLiBOZXZlciB0aHJvd3Mgb24gc3RvcmFnZSB1bmF2YWlsYWJpbGl0eS5cbiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHNhdmVTdGF0ZTxUPihrZXk6IHN0cmluZywgdmFsdWU6IFQpOiBQcm9taXNlPFQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LnNldCkge1xuICAgIHRyeSB7XG4gICAgICByZXR1cm4gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2Uuc2V0KGtleSwgdmFsdWUpKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGwgdGhyb3VnaCB0byBsb2NhbFN0b3JhZ2UgZmFsbGJhY2suXG4gICAgfVxuICB9XG4gIHdyaXRlTG9jYWxTdG9yYWdlKGtleSwgdmFsdWUpO1xuICByZXR1cm4gdmFsdWU7XG59XG5cbi8qKiBEZWxldGVzIGBrZXlgIGZyb20gcGxhdGZvcm0gc3RvcmFnZSAob3IgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2spLiAqL1xuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIGRlbGV0ZVN0YXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTx2b2lkPiB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5kZWxldGUpIHtcbiAgICB0cnkge1xuICAgICAgYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+IHN0b3JhZ2UuZGVsZXRlKGtleSkpO1xuICAgICAgcmV0dXJuO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgdHJ5IHtcbiAgICBnbG9iYWxUaGlzLmxvY2FsU3RvcmFnZT8ucmVtb3ZlSXRlbShrZXkpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBJZ25vcmUgaW4gb3BhcXVlIGlmcmFtZXMuXG4gIH1cbn1cblxuZnVuY3Rpb24gbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogdm9pZCB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICB3cml0ZUxvY2FsU3RvcmFnZShvcHRpb25zLmtleSwgZGF0YSk7XG4gIH0gZWxzZSBpZiAodHlwZW9mIGRhdGEgPT09ICdvYmplY3QnICYmICFBcnJheS5pc0FycmF5KGRhdGEpKSB7XG4gICAgZm9yIChjb25zdCBbaywgdl0gb2YgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPikpIHtcbiAgICAgIGlmICh2ICE9PSB1bmRlZmluZWQpIHdyaXRlTG9jYWxTdG9yYWdlKGssIHYpO1xuICAgIH1cbiAgfVxufVxuXG5hc3luYyBmdW5jdGlvbiBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoXG4gIGRhdGE6IHVua25vd24sXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyxcbik6IFByb21pc2U8dm9pZD4ge1xuICBpZiAoZGF0YSA9PT0gdW5kZWZpbmVkIHx8IGRhdGEgPT09IG51bGwpIHJldHVybjtcbiAgaWYgKG9wdGlvbnMua2V5KSB7XG4gICAgYXdhaXQgc2F2ZVN0YXRlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBhd2FpdCBQcm9taXNlLmFsbChcbiAgICAgIE9iamVjdC5lbnRyaWVzKGRhdGEgYXMgUmVjb3JkPHN0cmluZywgdW5rbm93bj4pXG4gICAgICAgIC5maWx0ZXIoKFssIHZdKSA9PiB2ICE9PSB1bmRlZmluZWQpXG4gICAgICAgIC5tYXAoKFtrLCB2XSkgPT4gc2F2ZVN0YXRlKGssIHYpKSxcbiAgICApO1xuICB9XG59XG5cbi8qKlxuICogUmVnaXN0ZXJzIGFuIGF1dG8tc2F2ZSBjYWxsYmFjayB1c2luZyBgcGlsbG93Zm9ydC5zdG9yYWdlLm9uQXV0b1NhdmVgIHdoZW5cbiAqIGF2YWlsYWJsZSwgb3IgZmFsbHMgYmFjayB0byBgdmlzaWJpbGl0eWNoYW5nZWAsIGBwYWdlaGlkZWAsIGFuZCBhIHBlcmlvZGljXG4gKiB0aW1lciB3cml0aW5nIHRocm91Z2ggYHNhdmVTdGF0ZWAuIFJldHVybnMgYHVuc3Vic2NyaWJlKClgLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVnaXN0ZXJBdXRvU2F2ZShcbiAgY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssXG4gIG9wdGlvbnM6IEF1dG9TYXZlT3B0aW9ucyA9IHt9LFxuKTogKCkgPT4gdm9pZCB7XG4gIGNvbnN0IHN0b3JhZ2UgPSBnZXRQaWxsb3dmb3J0KCk/LnN0b3JhZ2U7XG4gIGlmIChzdG9yYWdlPy5vbkF1dG9TYXZlICYmICF0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgIHJldHVybiBzdG9yYWdlLm9uQXV0b1NhdmUoYXN5bmMgKHJlYXNvbikgPT4ge1xuICAgICAgY29uc3QgZGF0YSA9IGF3YWl0IGNhbGxiYWNrKHJlYXNvbik7XG4gICAgICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgICAgICByZXR1cm4gdW5kZWZpbmVkO1xuICAgICAgfVxuICAgICAgLy8gTWlycm9yIHRvIGxvY2FsU3RvcmFnZSAoY2F1Z2h0IG5vLW9wIGluIHJlYWwgUGlsbG93Zm9ydCBnYW1lIGlmcmFtZXMpXG4gICAgICAvLyBzbyBob3N0bGVzcyBpZnJhbWVzIHN0aWxsIHBlcnNpc3QgaWYgbm8gZWFybGllciByZWFkIHRpbWVkIG91dCwgd2hpbGVcbiAgICAgIC8vIHJldHVybmluZyBgZGF0YWAgcHJlc2VydmVzIHN0b3JhZ2UuanMncyBzZXRCYXRjaCArIGZsdXNoSW1tZWRpYXRlLlxuICAgICAgbWlycm9yQXV0b1NhdmVUb0xvY2FsU3RvcmFnZShkYXRhLCBvcHRpb25zKTtcbiAgICAgIHJldHVybiBkYXRhO1xuICAgIH0sIG9wdGlvbnMpO1xuICB9XG5cbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGNvbnN0IHJ1biA9IGFzeW5jIChyZWFzb246IHN0cmluZykgPT4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIHRyeSB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGF3YWl0IHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChkYXRhLCBvcHRpb25zKTtcbiAgICB9IGNhdGNoIChlcnJvcikge1xuICAgICAgY29uc29sZS5lcnJvcignW3dlYi1raXRdIGF1dG8tc2F2ZTonLCBlcnJvcik7XG4gICAgfVxuICB9O1xuXG4gIGNvbnN0IGFib3J0ID0gbmV3IEFib3J0Q29udHJvbGxlcigpO1xuICBjb25zdCBsaXN0ZW5lck9wdHMgPSB7c2lnbmFsOiBhYm9ydC5zaWduYWx9O1xuICBjb25zdCBkb2MgPSAoZ2xvYmFsVGhpcyBhcyB7ZG9jdW1lbnQ/OiBEb2N1bWVudH0pLmRvY3VtZW50O1xuICBjb25zdCB3aW4gPSAoZ2xvYmFsVGhpcyBhcyB7d2luZG93PzogV2luZG93fSkud2luZG93O1xuICBkb2M/LmFkZEV2ZW50TGlzdGVuZXIoXG4gICAgJ3Zpc2liaWxpdHljaGFuZ2UnLFxuICAgICgpID0+IHtcbiAgICAgIGlmIChkb2M/LnZpc2liaWxpdHlTdGF0ZSA9PT0gJ2hpZGRlbicpIHZvaWQgcnVuKCd2aXNpYmlsaXR5Y2hhbmdlJyk7XG4gICAgfSxcbiAgICBsaXN0ZW5lck9wdHMsXG4gICk7XG4gIHdpbj8uYWRkRXZlbnRMaXN0ZW5lcigncGFnZWhpZGUnLCAoKSA9PiB2b2lkIHJ1bigncGFnZWhpZGUnKSwgbGlzdGVuZXJPcHRzKTtcblxuICBjb25zdCByYXdJbnRlcnZhbCA9IG9wdGlvbnMuaW50ZXJ2YWxNcyA/PyAxMDAwMDtcbiAgbGV0IHRpbWVyOiBSZXR1cm5UeXBlPHR5cGVvZiBzZXRJbnRlcnZhbD4gfCBudWxsID0gbnVsbDtcbiAgaWYgKE51bWJlci5pc0Zpbml0ZShyYXdJbnRlcnZhbCkgJiYgcmF3SW50ZXJ2YWwgPiAwKSB7XG4gICAgY29uc3QgY2xhbXBlZE1zID0gTWF0aC5tYXgoMTAwMCwgcmF3SW50ZXJ2YWwpO1xuICAgIHRpbWVyID0gc2V0SW50ZXJ2YWwoKCkgPT4gdm9pZCBydW4oJ2ludGVydmFsJyksIGNsYW1wZWRNcyk7XG4gIH1cblxuICByZXR1cm4gKCkgPT4ge1xuICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICBhYm9ydC5hYm9ydCgpO1xuICAgIGlmICh0aW1lciAhPT0gbnVsbCkgY2xlYXJJbnRlcnZhbCh0aW1lcik7XG4gIH07XG59XG5cbi8qKlxuICogU2hvd3Mgb3IgdXBkYXRlcyB0b3VjaCBjb250cm9scyBvbiBwaG9uZXMsIG9yIGhpZGVzIHRoZW0gd2hlbiBgbnVsbGAuXG4gKiBTYWZlIG5vLW9wIHdoZW4gdGhlIHRvdWNoLWdhbWVwYWQgc2NyaXB0IGlzIG5vdCBsb2FkZWQuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZXRUb3VjaENvbnRyb2xzKGNvbnRyb2xzOiBHYW1lcGFkQ29udHJvbHMgfCBudWxsKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgKFxuICAgICAgZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9XG4gICAgKS5waWxsb3dmb3J0Py5nYW1lcGFkPy5zZXRDb250cm9scyhjb250cm9scyk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpZiB0b3VjaC1nYW1lcGFkIGhvc3Qgc2NyaXB0IGlzIHVuYXZhaWxhYmxlLlxuICB9XG59XG4iLCAiLyoqXG4gKiBAZmlsZW92ZXJ2aWV3IEVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gcGx1bWJpbmcgZm9yIFBpbGxvd2ZvcnQgV2ViIGdhbWVzLlxuICpcbiAqIEhhbmRsZXMgZmlyc3QtZ2VzdHVyZSBBdWRpb0NvbnRleHQgdW5sb2NrLCBpZnJhbWUtc2FmZSBgZmV0Y2goc3RyaW5nKWAgYXVkaW9cbiAqIGxvYWRpbmcsIGxvb3BpbmcgQkdNIHdpdGggY3Jvc3NmYWRlL3N0b3AsIHJhdGUtbGltaXRlZCBvbmUtc2hvdCBTRlgsIHZvbHVtZVxuICogYnVzZXMsIGFuZCBvcHRpb25hbCBtdXRlIHBlcnNpc3RlbmNlLiBDb250YWlucyBubyBwcmVzZXQgc291bmRzOyBleHBvc2VzXG4gKiBgY29udGV4dGAgYW5kIGBzZnhHYWluYC9gYmdtR2FpbmAgc28gZ2FtZXMgd2l0aCBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocyBjYW5cbiAqIGNvbm5lY3QgaW50byB0aGUgc2FtZSB1bmxvY2tlZCwgbXV0ZS1hd2FyZSBidXMuXG4gKi9cblxuaW1wb3J0IHtsb2FkU3RhdGUsIHNhdmVTdGF0ZX0gZnJvbSAnQHBpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybSc7XG5cbi8qKiBPcHRpb25zIGZvciBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb09wdGlvbnMge1xuICAvKiogSW5pdGlhbCBCR00gYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuNS4gKi9cbiAgYmdtVm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBTRlggYnVzIGdhaW4gaW4gWzAsIDFdLiBEZWZhdWx0IDAuOC4gKi9cbiAgc2Z4Vm9sdW1lPzogbnVtYmVyO1xuICAvKiogSW5pdGlhbCBtdXRlIHN0YXRlIChvdmVycmlkZGVuIGlmIGBtdXRlU3RvcmFnZUtleWAgaGFzIGEgc2F2ZWQgdmFsdWUpLiAqL1xuICBtdXRlZD86IGJvb2xlYW47XG4gIC8qKiBXaGVuIHNldCwgbG9hZHMgYW5kIHBlcnNpc3RzIHRoZSBtdXRlIGJvb2xlYW4gdW5kZXIgdGhpcyBzdG9yYWdlIGtleS4gKi9cbiAgbXV0ZVN0b3JhZ2VLZXk/OiBzdHJpbmc7XG4gIC8qKiBEZWZhdWx0IG1pbmltdW0gbXMgYmV0d2VlbiBpZGVudGljYWwgU0ZYIHBsYXlzLiBEZWZhdWx0IDQwLiAqL1xuICBkZWZhdWx0U2Z4TWluR2FwTXM/OiBudW1iZXI7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHN1cHBseWluZyBhIGZha2UgQXVkaW9Db250ZXh0LiAqL1xuICBjcmVhdGVDb250ZXh0PzogKCkgPT4gQXVkaW9Db250ZXh0O1xuICAvKiogVGVzdCBob29rIGZvciB0aGUgbW9ub3RvbmljIGNsb2NrIChtcykuIERlZmF1bHRzIHRvIGBwZXJmb3JtYW5jZS5ub3dgLiAqL1xuICBub3c/OiAoKSA9PiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5QmdtKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEJnbVBsYXlPcHRpb25zIHtcbiAgbG9vcD86IGJvb2xlYW47XG4gIC8qKiBQZXItdHJhY2sgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBPcHRpb25hbCBmYWRlLWluL291dCBkdXJhdGlvbiBpbiBtcy4gRGVmYXVsdCAwLiAqL1xuICBmYWRlTXM/OiBudW1iZXI7XG59XG5cbi8qKiBPcHRpb25zIGZvciBwbGF5U2Z4KCkuICovXG5leHBvcnQgaW50ZXJmYWNlIFNmeFBsYXlPcHRpb25zIHtcbiAgLyoqIFBlci1wbGF5IGdhaW4gbXVsdGlwbGllciBpbiBbMCwgMV0uIERlZmF1bHQgMS4gKi9cbiAgdm9sdW1lPzogbnVtYmVyO1xuICAvKiogQmFzZSBwbGF5YmFjayByYXRlLiBEZWZhdWx0IDEuICovXG4gIHJhdGU/OiBudW1iZXI7XG4gIC8qKiBSYW5kb20gXHUwMEIxIHBsYXliYWNrIHJhdGUgc3ByZWFkIChlLmcuIDAuMDggXHUyMTkyIFtyYXRlLTAuMDgsIHJhdGUrMC4wOF0pLiAqL1xuICBqaXR0ZXI/OiBudW1iZXI7XG4gIC8qKiBNaW5pbXVtIG1zIGJldHdlZW4gcGxheXMgb2YgdGhlIHNhbWUga2V5LiBEZWZhdWx0cyB0byBgZGVmYXVsdFNmeE1pbkdhcE1zYC4gKi9cbiAgbWluR2FwTXM/OiBudW1iZXI7XG59XG5cbi8qKiBIYW5kbGUgcmV0dXJuZWQgYnkgY3JlYXRlQXVkaW8oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXVkaW9NYW5hZ2VyIHtcbiAgLyoqIFVubG9ja2VkIEF1ZGlvQ29udGV4dCAobnVsbCBiZWZvcmUgZmlyc3QgdW5sb2NrIG9yIHdoZW4gdW5zdXBwb3J0ZWQpLiAqL1xuICByZWFkb25seSBjb250ZXh0OiBBdWRpb0NvbnRleHQgfCBudWxsO1xuICAvKiogQkdNIGdhaW4gYnVzIGZvciBjdXN0b20gcm91dGluZy4gKi9cbiAgcmVhZG9ubHkgYmdtR2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogU0ZYIGdhaW4gYnVzIGZvciBjdXN0b20gV2ViIEF1ZGlvIHN5bnRocy4gKi9cbiAgcmVhZG9ubHkgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsO1xuICAvKiogTGF6aWx5IGNyZWF0ZXMgYW5kIHJlc3VtZXMgdGhlIEF1ZGlvQ29udGV4dDsgc2FmZSB0byBjYWxsIHJlcGVhdGVkbHkuICovXG4gIHVubG9jaygpOiBQcm9taXNlPHZvaWQ+O1xuICAvKiogUHJlbG9hZHMgbmFtZWQgYXVkaW8gVVJMcyBpbiBwYXJhbGxlbDsgbmV2ZXIgcmVqZWN0cyBvbiBtaXNzaW5nIGZpbGVzLiAqL1xuICBsb2FkKFxuICAgIHRyYWNrczogUmVjb3JkPHN0cmluZywgc3RyaW5nIHwgVVJMPixcbiAgKTogUHJvbWlzZTx7bG9hZGVkOiBzdHJpbmdbXTsgZmFpbGVkOiBzdHJpbmdbXX0+O1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBsb29waW5nIEJHTS4gKi9cbiAgcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogQmdtUGxheU9wdGlvbnMpOiB2b2lkO1xuICAvKiogU3RvcHMgYWN0aXZlIEJHTSAod2l0aCBvcHRpb25hbCBmYWRlLW91dCBpbiBtcykuICovXG4gIHN0b3BCZ20oZmFkZU1zPzogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFBsYXlzIGEgcHJlbG9hZGVkIGtleSBvciBVUkwgYXMgYSBvbmUtc2hvdCBTRlguICovXG4gIHBsYXlTZngoa2V5T3JVcmw6IHN0cmluZywgb3B0aW9ucz86IFNmeFBsYXlPcHRpb25zKTogdm9pZDtcbiAgc2V0TXV0ZWQobXV0ZWQ6IGJvb2xlYW4pOiB2b2lkO1xuICB0b2dnbGVNdXRlKCk6IGJvb2xlYW47XG4gIGlzTXV0ZWQoKTogYm9vbGVhbjtcbiAgc2V0QmdtVm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgc2V0U2Z4Vm9sdW1lKHZvbHVtZTogbnVtYmVyKTogdm9pZDtcbiAgLyoqIFN0b3BzIGF1ZGlvLCByZW1vdmVzIGdlc3R1cmUgbGlzdGVuZXJzLCBhbmQgY2xvc2VzIHRoZSBBdWRpb0NvbnRleHQuICovXG4gIGRpc3Bvc2UoKTogdm9pZDtcbn1cblxuZnVuY3Rpb24gY2xhbXAwMSh2OiBudW1iZXIpOiBudW1iZXIge1xuICByZXR1cm4gTnVtYmVyLmlzRmluaXRlKHYpID8gTWF0aC5taW4oMSwgTWF0aC5tYXgoMCwgdikpIDogMDtcbn1cblxuYXN5bmMgZnVuY3Rpb24gcmVhZFNhdmVkTXV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8Ym9vbGVhbiB8IG51bGw+IHtcbiAgY29uc3QgdmFsID0gYXdhaXQgbG9hZFN0YXRlPGJvb2xlYW4gfCBudWxsPihrZXksIG51bGwpO1xuICByZXR1cm4gdHlwZW9mIHZhbCA9PT0gJ2Jvb2xlYW4nID8gdmFsIDogbnVsbDtcbn1cblxuZnVuY3Rpb24gd3JpdGVTYXZlZE11dGUoa2V5OiBzdHJpbmcsIG11dGVkOiBib29sZWFuKTogdm9pZCB7XG4gIHZvaWQgc2F2ZVN0YXRlKGtleSwgbXV0ZWQpO1xufVxuXG4vKiogQ3JlYXRlcyBhbiBlbmdpbmUtYWdub3N0aWMgV2ViIEF1ZGlvIG1hbmFnZXIgd2l0aCBhdXRvbWF0aWMgZ2VzdHVyZSB1bmxvY2suICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlQXVkaW8ob3B0aW9uczogQXVkaW9PcHRpb25zID0ge30pOiBBdWRpb01hbmFnZXIge1xuICBsZXQgYmdtVm9sdW1lID0gY2xhbXAwMShvcHRpb25zLmJnbVZvbHVtZSA/PyAwLjUpO1xuICBsZXQgc2Z4Vm9sdW1lID0gY2xhbXAwMShvcHRpb25zLnNmeFZvbHVtZSA/PyAwLjgpO1xuICBsZXQgbXV0ZWQgPSBCb29sZWFuKG9wdGlvbnMubXV0ZWQgPz8gZmFsc2UpO1xuICBjb25zdCBtdXRlU3RvcmFnZUtleSA9IG9wdGlvbnMubXV0ZVN0b3JhZ2VLZXk7XG4gIGNvbnN0IGRlZmF1bHRTZnhNaW5HYXBNcyA9IE1hdGgubWF4KDAsIG9wdGlvbnMuZGVmYXVsdFNmeE1pbkdhcE1zID8/IDQwKTtcbiAgY29uc3Qgbm93ID0gb3B0aW9ucy5ub3cgPz8gKCgpID0+IHBlcmZvcm1hbmNlLm5vdygpKTtcblxuICBsZXQgY3R4OiBBdWRpb0NvbnRleHQgfCBudWxsID0gbnVsbDtcbiAgbGV0IG1hc3RlckdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBiZ21HYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgc2Z4R2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGRpc3Bvc2VkID0gZmFsc2U7XG4gIGxldCBtdXRlRXhwbGljaXRseVNldCA9IGZhbHNlO1xuXG4gIGNvbnN0IHJhd0J5dGVzID0gbmV3IE1hcDxzdHJpbmcsIEFycmF5QnVmZmVyPigpO1xuICBjb25zdCBkZWNvZGVkID0gbmV3IE1hcDxzdHJpbmcsIEF1ZGlvQnVmZmVyPigpO1xuICBjb25zdCBwZW5kaW5nTG9hZHMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTx2b2lkPj4oKTtcbiAgY29uc3QgcmVnaXN0ZXJlZEtleXMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgY29uc3QgcGVuZGluZ0RlY29kZXMgPSBuZXcgTWFwPHN0cmluZywgUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+PigpO1xuICBjb25zdCBsYXN0U2Z4QXQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuXG4gIGxldCBjdXJyZW50QmdtOiB7XG4gICAga2V5OiBzdHJpbmc7XG4gICAgc291cmNlOiBBdWRpb0J1ZmZlclNvdXJjZU5vZGU7XG4gICAgZ2FpbjogR2Fpbk5vZGU7XG4gIH0gfCBudWxsID0gbnVsbDtcbiAgbGV0IHBlbmRpbmdCZ206IHtrZXk6IHN0cmluZzsgb3B0czogQmdtUGxheU9wdGlvbnN9IHwgbnVsbCA9IG51bGw7XG4gIGxldCBsb2FkaW5nQmdtS2V5OiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdlbmVyYXRpb24gPSAwO1xuXG4gIGlmIChtdXRlU3RvcmFnZUtleSkge1xuICAgIHZvaWQgcmVhZFNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSkudGhlbigoc2F2ZWQpID0+IHtcbiAgICAgIGlmICghZGlzcG9zZWQgJiYgIW11dGVFeHBsaWNpdGx5U2V0ICYmIHNhdmVkICE9PSBudWxsKSB7XG4gICAgICAgIG11dGVkID0gc2F2ZWQ7XG4gICAgICAgIHN5bmNHYWlucygpO1xuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gc3luY0dhaW5zKCk6IHZvaWQge1xuICAgIGlmIChtYXN0ZXJHYWluKSBtYXN0ZXJHYWluLmdhaW4udmFsdWUgPSBtdXRlZCA/IDAgOiAxO1xuICAgIGlmIChiZ21HYWluKSBiZ21HYWluLmdhaW4udmFsdWUgPSBiZ21Wb2x1bWU7XG4gICAgaWYgKHNmeEdhaW4pIHNmeEdhaW4uZ2Fpbi52YWx1ZSA9IHNmeFZvbHVtZTtcbiAgfVxuXG4gIGZ1bmN0aW9uIGVuc3VyZUNvbnRleHQoKTogQXVkaW9Db250ZXh0IHwgbnVsbCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4KSByZXR1cm4gY3R4O1xuICAgIGNvbnN0IGN0b3IgPVxuICAgICAgb3B0aW9ucy5jcmVhdGVDb250ZXh0ID8/XG4gICAgICAoKCkgPT4ge1xuICAgICAgICBjb25zdCBBdWRpb0N0eCA9XG4gICAgICAgICAgZ2xvYmFsVGhpcy5BdWRpb0NvbnRleHQgPz9cbiAgICAgICAgICAoZ2xvYmFsVGhpcyBhcyB7d2Via2l0QXVkaW9Db250ZXh0PzogdHlwZW9mIEF1ZGlvQ29udGV4dH0pXG4gICAgICAgICAgICAud2Via2l0QXVkaW9Db250ZXh0O1xuICAgICAgICBpZiAoIUF1ZGlvQ3R4KSB0aHJvdyBuZXcgRXJyb3IoJ0F1ZGlvQ29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgICAgICByZXR1cm4gbmV3IEF1ZGlvQ3R4KCk7XG4gICAgICB9KTtcbiAgICB0cnkge1xuICAgICAgY3R4ID0gY3RvcigpO1xuICAgICAgbWFzdGVyR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIHNmeEdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgYmdtR2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgc2Z4R2Fpbi5jb25uZWN0KG1hc3RlckdhaW4pO1xuICAgICAgbWFzdGVyR2Fpbi5jb25uZWN0KGN0eC5kZXN0aW5hdGlvbik7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIHJldHVybiBjdHg7XG4gICAgfSBjYXRjaCB7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gZmV0Y2hCeXRlcyh1cmw6IHN0cmluZyB8IFVSTCk6IFByb21pc2U8QXJyYXlCdWZmZXIgfCBudWxsPiB7XG4gICAgdHJ5IHtcbiAgICAgIC8vIFBsYWluIHN0cmluZyBmZXRjaCgpIHdvcmtzIGluc2lkZSB0aGUgYmxvYjogcHJldmlldyBpZnJhbWUgYnJpZGdlLlxuICAgICAgY29uc3QgcmVzID0gYXdhaXQgZmV0Y2goU3RyaW5nKHVybCkpO1xuICAgICAgaWYgKCFyZXMub2spIHJldHVybiBudWxsO1xuICAgICAgcmV0dXJuIGF3YWl0IHJlcy5hcnJheUJ1ZmZlcigpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgcmV0dXJuIG51bGw7XG4gICAgfVxuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gcmVzb2x2ZUJ1ZmZlcihrZXlPclVybDogc3RyaW5nKTogUHJvbWlzZTxBdWRpb0J1ZmZlciB8IG51bGw+IHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGNvbnN0IGNhY2hlZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoY2FjaGVkKSByZXR1cm4gY2FjaGVkO1xuICAgIGNvbnN0IGluZmxpZ2h0ID0gcGVuZGluZ0RlY29kZXMuZ2V0KGtleU9yVXJsKTtcbiAgICBpZiAoaW5mbGlnaHQpIHJldHVybiBpbmZsaWdodDtcblxuICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgdHJ5IHtcbiAgICAgICAgY29uc3QgcGVuZGluZ0xvYWQgPSBwZW5kaW5nTG9hZHMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKHBlbmRpbmdMb2FkKSB7XG4gICAgICAgICAgYXdhaXQgcGVuZGluZ0xvYWQ7XG4gICAgICAgICAgaWYgKGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBhZnRlckxvYWQgPSBkZWNvZGVkLmdldChrZXlPclVybCk7XG4gICAgICAgICAgaWYgKGFmdGVyTG9hZCkgcmV0dXJuIGFmdGVyTG9hZDtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICAgICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuIG51bGw7XG4gICAgICAgIGxldCBieXRlcyA9IHJhd0J5dGVzLmdldChrZXlPclVybCk7XG4gICAgICAgIGlmICghYnl0ZXMpIHtcbiAgICAgICAgICBpZiAocmVnaXN0ZXJlZEtleXMuaGFzKGtleU9yVXJsKSkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgY29uc3QgZmV0Y2hlZCA9IGF3YWl0IGZldGNoQnl0ZXMoa2V5T3JVcmwpO1xuICAgICAgICAgIGlmICghZmV0Y2hlZCB8fCBkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgICAgYnl0ZXMgPSBmZXRjaGVkO1xuICAgICAgICB9XG4gICAgICAgIC8vIFNsaWNlIHNvIGRlY29kZUF1ZGlvRGF0YSBkZXRhY2hpbmcgdGhlIGJ1ZmZlciBkb2VzIG5vdCBjb3JydXB0IGNhY2hlLlxuICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBhdWRpb0N0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICBkZWNvZGVkLnNldChrZXlPclVybCwgYnVmKTtcbiAgICAgICAgcmV0dXJuIGJ1ZjtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByYXdCeXRlcy5kZWxldGUoa2V5T3JVcmwpO1xuICAgICAgICByZXR1cm4gbnVsbDtcbiAgICAgIH0gZmluYWxseSB7XG4gICAgICAgIHBlbmRpbmdEZWNvZGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICB9XG4gICAgfSkoKTtcbiAgICBwZW5kaW5nRGVjb2Rlcy5zZXQoa2V5T3JVcmwsIHRhc2spO1xuICAgIHJldHVybiB0YXNrO1xuICB9XG5cbiAgZnVuY3Rpb24gc3RvcEJnbShmYWRlTXMgPSAwKTogdm9pZCB7XG4gICAgYmdtR2VuZXJhdGlvbisrO1xuICAgIHBlbmRpbmdCZ20gPSBudWxsO1xuICAgIGxvYWRpbmdCZ21LZXkgPSBudWxsO1xuICAgIGlmICghY3VycmVudEJnbSkgcmV0dXJuO1xuICAgIGNvbnN0IGFjdGl2ZSA9IGN1cnJlbnRCZ207XG4gICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGN0eCAmJiBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uY2FuY2VsU2NoZWR1bGVkVmFsdWVzPy4odCk7XG4gICAgICAgIGFjdGl2ZS5nYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LihhY3RpdmUuZ2Fpbi5nYWluLnZhbHVlLCB0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCh0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBhY3RpdmUuc291cmNlLnN0b3AoKTtcbiAgICAgIH1cbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIFNvdXJjZSBtYXkgYWxyZWFkeSBoYXZlIGVuZGVkLlxuICAgIH1cbiAgfVxuXG4gIGZ1bmN0aW9uIHN0YXJ0QmdtTm93KGtleTogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucywgZ2VuOiBudW1iZXIpOiB2b2lkIHtcbiAgICBsb2FkaW5nQmdtS2V5ID0ga2V5O1xuICAgIHZvaWQgcmVzb2x2ZUJ1ZmZlcihrZXkpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgaWYgKGdlbiA9PT0gYmdtR2VuZXJhdGlvbiAmJiBsb2FkaW5nQmdtS2V5ID09PSBrZXkpIHtcbiAgICAgICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgICB9XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgZ2VuICE9PSBiZ21HZW5lcmF0aW9uIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhYmdtR2Fpbikge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgICBwZW5kaW5nQmdtID0ge2tleSwgb3B0c307XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgY29uc3QgdGFyZ2V0Vm9sID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICBzb3VyY2UubG9vcCA9IG9wdHMubG9vcCA/PyB0cnVlO1xuICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICBnYWluLmNvbm5lY3QoYmdtR2Fpbik7XG4gICAgICBjb25zdCBmYWRlTXMgPSBNYXRoLm1heCgwLCBvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICAgIGlmIChmYWRlTXMgPiAwICYmIGdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSkge1xuICAgICAgICBjb25zdCB0ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWU/LigwLCB0KTtcbiAgICAgICAgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKHRhcmdldFZvbCwgdCArIGZhZGVNcyAvIDEwMDApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gdGFyZ2V0Vm9sO1xuICAgICAgfVxuICAgICAgc291cmNlLm9uZW5kZWQgPSAoKSA9PiB7XG4gICAgICAgIGlmIChjdXJyZW50QmdtPy5zb3VyY2UgPT09IHNvdXJjZSkge1xuICAgICAgICAgIGN1cnJlbnRCZ20gPSBudWxsO1xuICAgICAgICB9XG4gICAgICB9O1xuICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICBjdXJyZW50QmdtID0ge2tleSwgc291cmNlLCBnYWlufTtcbiAgICB9KTtcbiAgfVxuXG4gIGZ1bmN0aW9uIHBsYXlCZ20oa2V5T3JVcmw6IHN0cmluZywgb3B0czogQmdtUGxheU9wdGlvbnMgPSB7fSk6IHZvaWQge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGlmIChjdXJyZW50QmdtPy5rZXkgPT09IGtleU9yVXJsIHx8IGxvYWRpbmdCZ21LZXkgPT09IGtleU9yVXJsKSByZXR1cm47XG4gICAgc3RvcEJnbShvcHRzLmZhZGVNcyA/PyAwKTtcbiAgICBjb25zdCBnZW4gPSArK2JnbUdlbmVyYXRpb247XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHBlbmRpbmdCZ20gPSB7a2V5OiBrZXlPclVybCwgb3B0c307XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIHN0YXJ0QmdtTm93KGtleU9yVXJsLCBvcHRzLCBnZW4pO1xuICB9XG5cbiAgYXN5bmMgZnVuY3Rpb24gdW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuO1xuICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgIGlmICghYXVkaW9DdHgpIHJldHVybjtcbiAgICBpZiAoYXVkaW9DdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICB0cnkge1xuICAgICAgICBhd2FpdCBhdWRpb0N0eC5yZXN1bWUoKTtcbiAgICAgIH0gY2F0Y2gge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgfVxuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3J1bm5pbmcnKSB7XG4gICAgICBhYm9ydC5hYm9ydCgpO1xuICAgICAgaWYgKHBlbmRpbmdCZ20gJiYgIWRpc3Bvc2VkKSB7XG4gICAgICAgIGNvbnN0IHtrZXksIG9wdHN9ID0gcGVuZGluZ0JnbTtcbiAgICAgICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgICAgIHN0YXJ0QmdtTm93KGtleSwgb3B0cywgYmdtR2VuZXJhdGlvbik7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGlmICh3aW4/LmFkZEV2ZW50TGlzdGVuZXIpIHtcbiAgICBjb25zdCBvbkdlc3R1cmUgPSAoKSA9PiB7XG4gICAgICB2b2lkIHVubG9jaygpO1xuICAgIH07XG4gICAgd2luLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIG9uR2VzdHVyZSwge3NpZ25hbDogYWJvcnQuc2lnbmFsfSk7XG4gIH1cblxuICByZXR1cm4ge1xuICAgIGdldCBjb250ZXh0KCkge1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9LFxuICAgIGdldCBiZ21HYWluKCkge1xuICAgICAgcmV0dXJuIGJnbUdhaW47XG4gICAgfSxcbiAgICBnZXQgc2Z4R2FpbigpIHtcbiAgICAgIHJldHVybiBzZnhHYWluO1xuICAgIH0sXG4gICAgdW5sb2NrLFxuICAgIGFzeW5jIGxvYWQodHJhY2tzKSB7XG4gICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiB7bG9hZGVkOiBbXSwgZmFpbGVkOiBPYmplY3Qua2V5cyh0cmFja3MpfTtcbiAgICAgIGNvbnN0IGxvYWRlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGNvbnN0IGZhaWxlZDogc3RyaW5nW10gPSBbXTtcbiAgICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgICBPYmplY3QuZW50cmllcyh0cmFja3MpLm1hcCgoW2tleSwgdXJsXSkgPT4ge1xuICAgICAgICAgIHJlZ2lzdGVyZWRLZXlzLmFkZChrZXkpO1xuICAgICAgICAgIGNvbnN0IHRhc2sgPSAoYXN5bmMgKCkgPT4ge1xuICAgICAgICAgICAgY29uc3QgYnl0ZXMgPSBhd2FpdCBmZXRjaEJ5dGVzKHVybCk7XG4gICAgICAgICAgICBpZiAoIWJ5dGVzIHx8IGRpc3Bvc2VkKSB7XG4gICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIGlmIChjdHgpIHtcbiAgICAgICAgICAgICAgdHJ5IHtcbiAgICAgICAgICAgICAgICBjb25zdCBidWYgPSBhd2FpdCBjdHguZGVjb2RlQXVkaW9EYXRhKGJ5dGVzLnNsaWNlKDApKTtcbiAgICAgICAgICAgICAgICBpZiAoZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgICAgIGZhaWxlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgICAgIGRlY29kZWQuc2V0KGtleSwgYnVmKTtcbiAgICAgICAgICAgICAgICBsb2FkZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfSBjYXRjaCB7XG4gICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIHJhd0J5dGVzLnNldChrZXksIGJ5dGVzKTtcbiAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgfSkoKTtcbiAgICAgICAgICBjb25zdCB0cmFja2VkID0gdGFzay5maW5hbGx5KCgpID0+IHtcbiAgICAgICAgICAgIGlmIChwZW5kaW5nTG9hZHMuZ2V0KGtleSkgPT09IHRyYWNrZWQpIHtcbiAgICAgICAgICAgICAgcGVuZGluZ0xvYWRzLmRlbGV0ZShrZXkpO1xuICAgICAgICAgICAgfVxuICAgICAgICAgIH0pO1xuICAgICAgICAgIHBlbmRpbmdMb2Fkcy5zZXQoa2V5LCB0cmFja2VkKTtcbiAgICAgICAgICByZXR1cm4gdHJhY2tlZDtcbiAgICAgICAgfSksXG4gICAgICApO1xuICAgICAgcmV0dXJuIHtsb2FkZWQsIGZhaWxlZH07XG4gICAgfSxcbiAgICBwbGF5QmdtLFxuICAgIHN0b3BCZ20sXG4gICAgcGxheVNmeChrZXlPclVybCwgb3B0cyA9IHt9KSB7XG4gICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQpIHJldHVybjtcbiAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgaWYgKCFhdWRpb0N0eCB8fCBhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcgfHwgIXNmeEdhaW4pIHJldHVybjtcbiAgICAgIGNvbnN0IG1pbkdhcCA9IG9wdHMubWluR2FwTXMgPz8gZGVmYXVsdFNmeE1pbkdhcE1zO1xuICAgICAgY29uc3QgdCA9IG5vdygpO1xuICAgICAgY29uc3QgcHJldiA9IGxhc3RTZnhBdC5nZXQoa2V5T3JVcmwpO1xuICAgICAgaWYgKG1pbkdhcCA+IDAgJiYgcHJldiAhPT0gdW5kZWZpbmVkICYmIHQgLSBwcmV2IDwgbWluR2FwKSByZXR1cm47XG4gICAgICBsYXN0U2Z4QXQuc2V0KGtleU9yVXJsLCB0KTtcblxuICAgICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleU9yVXJsKS50aGVuKChidWZmZXIpID0+IHtcbiAgICAgICAgaWYgKGRpc3Bvc2VkIHx8IG11dGVkIHx8ICFidWZmZXIgfHwgIWN0eCB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgICBjb25zdCBzb3VyY2UgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBzb3VyY2UuYnVmZmVyID0gYnVmZmVyO1xuICAgICAgICBjb25zdCBiYXNlUmF0ZSA9IG9wdHMucmF0ZSA/PyAxO1xuICAgICAgICBjb25zdCBqaXR0ZXIgPSBvcHRzLmppdHRlciA/PyAwO1xuICAgICAgICBpZiAoc291cmNlLnBsYXliYWNrUmF0ZSkge1xuICAgICAgICAgIHNvdXJjZS5wbGF5YmFja1JhdGUudmFsdWUgPVxuICAgICAgICAgICAgaml0dGVyID4gMFxuICAgICAgICAgICAgICA/IE1hdGgubWF4KDAuMjUsIGJhc2VSYXRlICsgKE1hdGgucmFuZG9tKCkgKiAyIC0gMSkgKiBqaXR0ZXIpXG4gICAgICAgICAgICAgIDogYmFzZVJhdGU7XG4gICAgICAgIH1cbiAgICAgICAgZ2Fpbi5nYWluLnZhbHVlID0gY2xhbXAwMShvcHRzLnZvbHVtZSA/PyAxKTtcbiAgICAgICAgc291cmNlLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChzZnhHYWluKTtcbiAgICAgICAgc291cmNlLnN0YXJ0KCk7XG4gICAgICB9KTtcbiAgICB9LFxuICAgIHNldE11dGVkKG5leHQpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gQm9vbGVhbihuZXh0KTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgaWYgKG11dGVTdG9yYWdlS2V5KSB3cml0ZVNhdmVkTXV0ZShtdXRlU3RvcmFnZUtleSwgbXV0ZWQpO1xuICAgIH0sXG4gICAgdG9nZ2xlTXV0ZSgpIHtcbiAgICAgIG11dGVFeHBsaWNpdGx5U2V0ID0gdHJ1ZTtcbiAgICAgIG11dGVkID0gIW11dGVkO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgICByZXR1cm4gbXV0ZWQ7XG4gICAgfSxcbiAgICBpc011dGVkOiAoKSA9PiBtdXRlZCxcbiAgICBzZXRCZ21Wb2x1bWUodm9sdW1lKSB7XG4gICAgICBiZ21Wb2x1bWUgPSBjbGFtcDAxKHZvbHVtZSk7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICB9LFxuICAgIHNldFNmeFZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIHNmeFZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgZGlzcG9zZSgpIHtcbiAgICAgIGRpc3Bvc2VkID0gdHJ1ZTtcbiAgICAgIHN0b3BCZ20oKTtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBjb25zdCB0b0Nsb3NlID0gY3R4O1xuICAgICAgY3R4ID0gbnVsbDtcbiAgICAgIG1hc3RlckdhaW4gPSBudWxsO1xuICAgICAgYmdtR2FpbiA9IG51bGw7XG4gICAgICBzZnhHYWluID0gbnVsbDtcbiAgICAgIHZvaWQgdG9DbG9zZT8uY2xvc2U/LigpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9LFxuICB9O1xufVxuIiwgImltcG9ydCB7IGNyZWF0ZUF1ZGlvLCB0eXBlIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG5leHBvcnQgY2xhc3MgVmF1bHRBdWRpbyB7XG4gIHByaXZhdGUgYXVkaW86IEF1ZGlvTWFuYWdlcjtcbiAgcHJpdmF0ZSBiZ21Mb2FkZWQgPSBmYWxzZTtcbiAgcHJpdmF0ZSBiZ21TdGFydGVkID0gZmFsc2U7XG5cbiAgY29uc3RydWN0b3IoKSB7XG4gICAgdGhpcy5hdWRpbyA9IGNyZWF0ZUF1ZGlvKHtcbiAgICAgIGJnbVZvbHVtZTogMC4zNCxcbiAgICAgIHNmeFZvbHVtZTogMC42NSxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnbWlkb3JpX3ZhdWx0X211dGVkJyxcbiAgICAgIGRlZmF1bHRTZnhNaW5HYXBNczogNDAsXG4gICAgfSk7XG4gIH1cblxuICBhc3luYyBpbml0QW5kVW5sb2NrKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIHRoaXMuYXVkaW8udW5sb2NrKCk7XG4gICAgaWYgKCF0aGlzLmJnbUxvYWRlZCkge1xuICAgICAgdGhpcy5iZ21Mb2FkZWQgPSB0cnVlO1xuICAgICAgYXdhaXQgdGhpcy5hdWRpby5sb2FkKHsgYmdtOiAnYXNzZXRzL2F1ZGlvL2JnbV92YXVsdC5tcDMnIH0pO1xuICAgIH1cbiAgICBpZiAoIXRoaXMuYmdtU3RhcnRlZCkge1xuICAgICAgdGhpcy5iZ21TdGFydGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUJnbSgnYmdtJywgeyBsb29wOiB0cnVlLCB2b2x1bWU6IDAuMzQsIGZhZGVNczogNjAwIH0pO1xuICAgIH1cbiAgfVxuXG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbiB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICByZXR1cm4gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gIH1cblxuICBpc011dGVkKCk6IGJvb2xlYW4ge1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLmlzTXV0ZWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0Q3R4KCk6IHsgY3R4OiBBdWRpb0NvbnRleHQ7IG91dDogR2Fpbk5vZGUgfSB8IG51bGwge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuIG51bGw7XG4gICAgaWYgKCF0aGlzLmF1ZGlvLmNvbnRleHQgfHwgIXRoaXMuYXVkaW8uc2Z4R2FpbikgcmV0dXJuIG51bGw7XG4gICAgcmV0dXJuIHsgY3R4OiB0aGlzLmF1ZGlvLmNvbnRleHQsIG91dDogdGhpcy5hdWRpby5zZnhHYWluIH07XG4gIH1cblxuICBwbGF5VWlDbGljaygpOiB2b2lkIHtcbiAgICBjb25zdCBoID0gdGhpcy5nZXRDdHgoKTtcbiAgICBpZiAoIWgpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBoO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDY2MCwgbm93KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoOTgwLCBub3cgKyAwLjA0NSk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMTQsIG5vdyk7XG4gICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDU1KTtcbiAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wNik7XG4gIH1cblxuICBwbGF5UGluUHVsbChsaW5rZWQgPSBmYWxzZSk6IHZvaWQge1xuICAgIGNvbnN0IGggPSB0aGlzLmdldEN0eCgpO1xuICAgIGlmICghaCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGg7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgLy8gTWV0YWxsaWMgc2xpZGUgc2hpbW1lclxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShsaW5rZWQgPyA1MjAgOiA0MjAsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGxpbmtlZCA/IDEyNDAgOiA5NjAsIG5vdyArIDAuMTIpO1xuICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIyLCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjE1KTtcbiAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4xNik7XG5cbiAgICAvLyBDcmlzcCBicmFzcyBsYXRjaCBjbGlja1xuICAgIGNvbnN0IGNsaWNrID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBjZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgY2xpY2sudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgY2xpY2suZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE0MDAsIG5vdyArIDAuMDIpO1xuICAgIGNsaWNrLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDUyMCwgbm93ICsgMC4wNyk7XG4gICAgY2cuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE4LCBub3cgKyAwLjAyKTtcbiAgICBjZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDgpO1xuICAgIGNsaWNrLmNvbm5lY3QoY2cpLmNvbm5lY3Qob3V0KTtcbiAgICBjbGljay5zdGFydChub3cgKyAwLjAyKTtcbiAgICBjbGljay5zdG9wKG5vdyArIDAuMDkpO1xuICB9XG5cbiAgcGxheVdhdGVyRmxvdygpOiB2b2lkIHtcbiAgICBjb25zdCBoID0gdGhpcy5nZXRDdHgoKTtcbiAgICBpZiAoIWgpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBoO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBkdXIgPSAwLjI4O1xuICAgIGNvbnN0IGJ1ZiA9IGN0eC5jcmVhdGVCdWZmZXIoMSwgTWF0aC5mbG9vcihjdHguc2FtcGxlUmF0ZSAqIGR1ciksIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZGF0YS5sZW5ndGg7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogTWF0aC5zaW4oKGkgLyBkYXRhLmxlbmd0aCkgKiBNYXRoLlBJKTtcbiAgICB9XG4gICAgY29uc3Qgc3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIHNyYy5idWZmZXIgPSBidWY7XG4gICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgIGZpbHRlci50eXBlID0gJ2JhbmRwYXNzJztcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDc1MCwgbm93KTtcbiAgICBmaWx0ZXIuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTYwMCwgbm93ICsgZHVyKTtcbiAgICBmaWx0ZXIuUS52YWx1ZSA9IDMuMjtcbiAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yMiwgbm93KTtcbiAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgZHVyKTtcbiAgICBzcmMuY29ubmVjdChmaWx0ZXIpLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgIHNyYy5zdGFydChub3cpO1xuICB9XG5cbiAgcGxheVN0ZWFtQ29vbCgpOiB2b2lkIHtcbiAgICBjb25zdCBoID0gdGhpcy5nZXRDdHgoKTtcbiAgICBpZiAoIWgpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBoO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICBjb25zdCBkdXIgPSAwLjQ4O1xuICAgIGNvbnN0IGJ1ZiA9IGN0eC5jcmVhdGVCdWZmZXIoMSwgTWF0aC5mbG9vcihjdHguc2FtcGxlUmF0ZSAqIGR1ciksIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZGF0YS5sZW5ndGg7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogTWF0aC5wb3coMSAtIGkgLyBkYXRhLmxlbmd0aCwgMS4zKTtcbiAgICB9XG4gICAgY29uc3Qgc3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgIHNyYy5idWZmZXIgPSBidWY7XG4gICAgY29uc3QgaHAgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgaHAudHlwZSA9ICdoaWdocGFzcyc7XG4gICAgaHAuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDE4MDAsIG5vdyk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgZy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMjgsIG5vdyk7XG4gICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIGR1cik7XG4gICAgc3JjLmNvbm5lY3QoaHApLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgIHNyYy5zdGFydChub3cpO1xuXG4gICAgLy8gU29saWRpZnkgdGh1ZFxuICAgIGNvbnN0IHRodWQgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IHRnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICB0aHVkLnR5cGUgPSAnc2luZSc7XG4gICAgdGh1ZC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTYwLCBub3cgKyAwLjA2KTtcbiAgICB0aHVkLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDU1LCBub3cgKyAwLjIyKTtcbiAgICB0Zy5nYWluLnNldFZhbHVlQXRUaW1lKDAuMiwgbm93ICsgMC4wNik7XG4gICAgdGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjI0KTtcbiAgICB0aHVkLmNvbm5lY3QodGcpLmNvbm5lY3Qob3V0KTtcbiAgICB0aHVkLnN0YXJ0KG5vdyArIDAuMDYpO1xuICAgIHRodWQuc3RvcChub3cgKyAwLjI1KTtcbiAgfVxuXG4gIHBsYXlHZW1Db2xsZWN0KCk6IHZvaWQge1xuICAgIGNvbnN0IGggPSB0aGlzLmdldEN0eCgpO1xuICAgIGlmICghaCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGg7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG5vdGVzID0gWzg4MCwgMTEwOC43MywgMTMxOC41MSwgMTc2MF07XG4gICAgbm90ZXMuZm9yRWFjaCgoZnJlcSwgaWR4KSA9PiB7XG4gICAgICBjb25zdCB0ID0gbm93ICsgaWR4ICogMC4wNTU7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgdCk7XG4gICAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xOCwgdCk7XG4gICAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMjYpO1xuICAgICAgb3NjLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMjgpO1xuICAgIH0pO1xuICB9XG5cbiAgcGxheUJvbWJFeHBsb2RlKCk6IHZvaWQge1xuICAgIGNvbnN0IGggPSB0aGlzLmdldEN0eCgpO1xuICAgIGlmICghaCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGg7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzYXd0b290aCc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMjUsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDMyLCBub3cgKyAwLjM2KTtcbiAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4zMiwgbm93KTtcbiAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4zOCk7XG4gICAgb3NjLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuNCk7XG5cbiAgICBjb25zdCBkdXIgPSAwLjMyO1xuICAgIGNvbnN0IGJ1ZiA9IGN0eC5jcmVhdGVCdWZmZXIoMSwgTWF0aC5mbG9vcihjdHguc2FtcGxlUmF0ZSAqIGR1ciksIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgZGF0YS5sZW5ndGg7IGkrKykge1xuICAgICAgZGF0YVtpXSA9IChNYXRoLnJhbmRvbSgpICogMiAtIDEpICogKDEgLSBpIC8gZGF0YS5sZW5ndGgpO1xuICAgIH1cbiAgICBjb25zdCBub2lzZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICBub2lzZS5idWZmZXIgPSBidWY7XG4gICAgY29uc3QgbHAgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgbHAudHlwZSA9ICdsb3dwYXNzJztcbiAgICBscC5mcmVxdWVuY3kudmFsdWUgPSA2MDA7XG4gICAgY29uc3QgbmcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG5nLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yOCwgbm93KTtcbiAgICBuZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIGR1cik7XG4gICAgbm9pc2UuY29ubmVjdChscCkuY29ubmVjdChuZykuY29ubmVjdChvdXQpO1xuICAgIG5vaXNlLnN0YXJ0KG5vdyk7XG4gIH1cblxuICBwbGF5Q2xlYXIoKTogdm9pZCB7XG4gICAgY29uc3QgaCA9IHRoaXMuZ2V0Q3R4KCk7XG4gICAgaWYgKCFoKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaDtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3QgY2hvcmQgPSBbNTIzLjI1LCA2NTkuMjUsIDc4My45OSwgMTA0Ni41XTtcbiAgICBjaG9yZC5mb3JFYWNoKChmLCBpKSA9PiB7XG4gICAgICBjb25zdCB0ID0gbm93ICsgaSAqIDAuMDY1O1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCB0KTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE4LCB0KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC40OCk7XG4gICAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC41KTtcbiAgICB9KTtcbiAgfVxuXG4gIHBsYXlGYWlsKCk6IHZvaWQge1xuICAgIGNvbnN0IGggPSB0aGlzLmdldEN0eCgpO1xuICAgIGlmICghaCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGg7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG5vdGVzID0gWzMzMCwgMjkzLjY2LCAyNDYuOTRdO1xuICAgIG5vdGVzLmZvckVhY2goKGYsIGkpID0+IHtcbiAgICAgIGNvbnN0IHQgPSBub3cgKyBpICogMC4xO1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmLCB0KTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE4LCB0KTtcbiAgICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCB0ICsgMC4yOCk7XG4gICAgICBvc2MuY29ubmVjdChnKS5jb25uZWN0KG91dCk7XG4gICAgICBvc2Muc3RhcnQodCk7XG4gICAgICBvc2Muc3RvcCh0ICsgMC4zKTtcbiAgICB9KTtcbiAgfVxuXG4gIHBsYXlIaW50KCk6IHZvaWQge1xuICAgIGNvbnN0IGggPSB0aGlzLmdldEN0eCgpO1xuICAgIGlmICghaCkgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGg7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAnc2luZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSg5ODcuNzcsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxMzE4LjUxLCBub3cgKyAwLjA5KTtcbiAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xNiwgbm93KTtcbiAgICBnLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4zMik7XG4gICAgb3NjLmNvbm5lY3QoZykuY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMzQpO1xuICB9XG5cbiAgcGxheUtleVVubG9jaygpOiB2b2lkIHtcbiAgICBjb25zdCBoID0gdGhpcy5nZXRDdHgoKTtcbiAgICBpZiAoIWgpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBoO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAvLyBDcmlzcCB0dW1ibGVyIGNsaWNrICsgZ29sZGVuIHVubG9jayBjaGltZVxuICAgIGNvbnN0IG5vdGVzID0gWzY1OS4yNSwgOTg3Ljc3LCAxMzE4LjUxXTtcbiAgICBub3Rlcy5mb3JFYWNoKChmcmVxLCBpZHgpID0+IHtcbiAgICAgIGNvbnN0IHQgPSBub3cgKyBpZHggKiAwLjA1O1xuICAgICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICAgIGNvbnN0IGcgPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShmcmVxLCB0KTtcbiAgICAgIGcuZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjIsIHQpO1xuICAgICAgZy5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIHQgKyAwLjI4KTtcbiAgICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICAgIG9zYy5zdGFydCh0KTtcbiAgICAgIG9zYy5zdG9wKHQgKyAwLjMpO1xuICAgIH0pO1xuICB9XG5cbiAgcGxheUNvdW50ZG93bihnbyA9IGZhbHNlKTogdm9pZCB7XG4gICAgY29uc3QgaCA9IHRoaXMuZ2V0Q3R4KCk7XG4gICAgaWYgKCFoKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gaDtcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZShnbyA/IDg4MCA6IDUyMy4yNSwgbm93KTtcbiAgICBnLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yLCBub3cpO1xuICAgIGcuZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAoZ28gPyAwLjM0IDogMC4xNikpO1xuICAgIG9zYy5jb25uZWN0KGcpLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93KTtcbiAgICBvc2Muc3RvcChub3cgKyAoZ28gPyAwLjM2IDogMC4xOCkpO1xuICB9XG59XG4iLCAiaW1wb3J0IHR5cGUgeyBDaGFtYmVyRGVmLCBNb3ZpbmdCbG9ja2VyRGVmLCBQdXp6bGVEZWYgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGludGVyZmFjZSBCbG9ja2VyU25hcHNob3Qge1xuICAvKiogQ3Jvc3NpbmcgcG9pbnQgb24gdGhlIGNodXRlIGluIG5vcm1hbGl6ZWQgYm9hcmQgY29vcmRpbmF0ZXMgKi9cbiAgY3Jvc3NYOiBudW1iZXI7XG4gIGNyb3NzWTogbnVtYmVyO1xuICAvKiogUmFpbCBob3Jpem9udGFsIGVuZHBvaW50cyBpbiBub3JtYWxpemVkIGJvYXJkIGNvb3JkaW5hdGVzICovXG4gIHJhaWxNaW5YOiBudW1iZXI7XG4gIHJhaWxNYXhYOiBudW1iZXI7XG4gIC8qKiBDdXJyZW50IGNlbnRlciBYIG9mIHRoZSBtb3ZpbmcgYmxvY2sgaW4gbm9ybWFsaXplZCBib2FyZCBjb29yZGluYXRlcyAqL1xuICBibG9ja1g6IG51bWJlcjtcbiAgLyoqIEN1cnJlbnQgaG9yaXpvbnRhbCBvZmZzZXQgZnJvbSBjcm9zc1ggKi9cbiAgb2Zmc2V0WDogbnVtYmVyO1xuICAvKiogQ3VycmVudCBtb3ZlbWVudCBkaXJlY3Rpb246IC0xID0gbW92aW5nIGxlZnQsICsxID0gbW92aW5nIHJpZ2h0ICovXG4gIGRpcjogLTEgfCAxO1xuICAvKiogVHJ1ZSB3aGVuIHRoZSBibG9jayBjdXJyZW50bHkgb3ZlcmxhcHMgdGhlIGNodXRlIGNvcnJpZG9yICovXG4gIGlzQmxvY2tpbmc6IGJvb2xlYW47XG4gIC8qKiBOb3JtYWxpemVkIGNsZWFyYW5jZSBbMC4uMV0gKDAgPSBjZW50ZXJlZCBvbiBjaHV0ZSwgMSA9IGZ1bGx5IHBhcmtlZCBhdCBlbmQpICovXG4gIGNsZWFyYW5jZTogbnVtYmVyO1xufVxuXG4vKiogTm9ybWFsaXplZCBoYWxmLXdpZHRoIG9mIGEgdHJhdmVsaW5nIGRhdGEgZmlsZSAvIGFjY2VzcyBrZXkgKi9cbmV4cG9ydCBjb25zdCBUUkFWRUxJTkdfSVRFTV9IQUxGX1cgPSAwLjAyNjtcblxuLyoqXG4gKiBFdmFsdWF0ZXMgYSBtb3ZpbmcgYmxvY2tlcidzIGV4YWN0IGRldGVybWluaXN0aWMgc3RhdGUgYXQgYHB1enpsZVRpbWVgIChzZWNvbmRzKS5cbiAqIFB1cmUgZnVuY3Rpb24gb2YgKGJsb2NrZXIsIGZyb21DaGFtYmVyLCB0b0NoYW1iZXIsIHB1enpsZVRpbWUpLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZXZhbHVhdGVCbG9ja2VyKFxuICBibG9ja2VyOiBNb3ZpbmdCbG9ja2VyRGVmLFxuICBmcm9tOiBDaGFtYmVyRGVmLFxuICB0bzogQ2hhbWJlckRlZixcbiAgcHV6emxlVGltZTogbnVtYmVyLFxuKTogQmxvY2tlclNuYXBzaG90IHtcbiAgY29uc3QgY3Jvc3NYID0gZnJvbS54ICsgKHRvLnggLSBmcm9tLngpICogYmxvY2tlci50UG9zO1xuICBjb25zdCBjcm9zc1kgPSBmcm9tLnkgKyAodG8ueSAtIGZyb20ueSkgKiBibG9ja2VyLnRQb3M7XG5cbiAgLy8gS2VlcCByYWlsIGluc2lkZSBib2FyZCBbMC4wNCwgMC45Nl0gc3ltbWV0cmljYWxseSBhcm91bmQgY3Jvc3NYIHdoZW4gcG9zc2libGVcbiAgY29uc3QgbWF4U2FmZUhhbGYgPSBNYXRoLm1pbihibG9ja2VyLnJhaWxIYWxmV2lkdGgsIGNyb3NzWCAtIDAuMDQsIDAuOTYgLSBjcm9zc1gpO1xuICBjb25zdCBlZmZlY3RpdmVIYWxmID0gTWF0aC5tYXgoYmxvY2tlci5ibG9ja0hhbGZXaWR0aCArIDAuMDg1LCBtYXhTYWZlSGFsZik7XG4gIGNvbnN0IHJhaWxNaW5YID0gTWF0aC5tYXgoMC4wMywgY3Jvc3NYIC0gZWZmZWN0aXZlSGFsZik7XG4gIGNvbnN0IHJhaWxNYXhYID0gTWF0aC5taW4oMC45NywgY3Jvc3NYICsgZWZmZWN0aXZlSGFsZik7XG5cbiAgY29uc3QgbGVmdExpbWl0ID0gcmFpbE1pblggKyBibG9ja2VyLmJsb2NrSGFsZldpZHRoO1xuICBjb25zdCByaWdodExpbWl0ID0gcmFpbE1heFggLSBibG9ja2VyLmJsb2NrSGFsZldpZHRoO1xuICBjb25zdCBtaWRYID0gKGxlZnRMaW1pdCArIHJpZ2h0TGltaXQpICogMC41O1xuICBjb25zdCBhbXAgPSBNYXRoLm1heCgwLjA0LCAocmlnaHRMaW1pdCAtIGxlZnRMaW1pdCkgKiAwLjUpO1xuXG4gIGNvbnN0IHBlcmlvZCA9IE1hdGgubWF4KDEuNSwgYmxvY2tlci5wZXJpb2QpO1xuICBjb25zdCBwaGFzZSA9ICgoKGJsb2NrZXIuaW5pdGlhbFBoYXNlICsgcHV6emxlVGltZSAvIHBlcmlvZCkgJSAxKSArIDEpICUgMTtcbiAgY29uc3QgdGhldGEgPSBwaGFzZSAqIE1hdGguUEkgKiAyO1xuXG4gIGNvbnN0IGJsb2NrWCA9IG1pZFggKyBhbXAgKiBNYXRoLmNvcyh0aGV0YSk7XG4gIGNvbnN0IG9mZnNldFggPSBibG9ja1ggLSBjcm9zc1g7XG5cbiAgLy8gRGVyaXZhdGl2ZSBvZiBjb3ModGhldGEpIGlzIC1zaW4odGhldGEpXG4gIGNvbnN0IHNpblZhbCA9IE1hdGguc2luKHRoZXRhKTtcbiAgbGV0IGRpcjogLTEgfCAxO1xuICBpZiAoTWF0aC5hYnMoc2luVmFsKSA8IDAuMDQpIHtcbiAgICAvLyBBdCB0dXJuYXJvdW5kIGFwZXgsIHBvaW50IHRvd2FyZCB0aGUgZGlyZWN0aW9uIGl0IGlzIGFib3V0IHRvIGhlYWRcbiAgICBkaXIgPSBNYXRoLmNvcyh0aGV0YSkgPj0gMCA/IC0xIDogMTtcbiAgfSBlbHNlIHtcbiAgICBkaXIgPSBzaW5WYWwgPiAwID8gLTEgOiAxO1xuICB9XG5cbiAgY29uc3QgaGl0VGhyZXNob2xkID0gYmxvY2tlci5ibG9ja0hhbGZXaWR0aCArIFRSQVZFTElOR19JVEVNX0hBTEZfVztcbiAgY29uc3QgaXNCbG9ja2luZyA9IE1hdGguYWJzKG9mZnNldFgpIDwgaGl0VGhyZXNob2xkO1xuICBjb25zdCBjbGVhcmFuY2UgPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCBNYXRoLmFicyhvZmZzZXRYKSAvIE1hdGgubWF4KDAuMDEsIGFtcCkpKTtcblxuICByZXR1cm4ge1xuICAgIGNyb3NzWCxcbiAgICBjcm9zc1ksXG4gICAgcmFpbE1pblgsXG4gICAgcmFpbE1heFgsXG4gICAgYmxvY2tYLFxuICAgIG9mZnNldFgsXG4gICAgZGlyLFxuICAgIGlzQmxvY2tpbmcsXG4gICAgY2xlYXJhbmNlLFxuICB9O1xufVxuXG4vKipcbiAqIEhlbHBlciB0byBsb29rIHVwIGEgYmxvY2tlcidzIGNoYW1iZXJzIGFuZCBldmFsdWF0ZSBpdCBhdCBgcHV6emxlVGltZWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBldmFsdWF0ZUJsb2NrZXJGb3JQdXp6bGUoXG4gIHB1enpsZTogUHV6emxlRGVmLFxuICBibG9ja2VyOiBNb3ZpbmdCbG9ja2VyRGVmLFxuICBwdXp6bGVUaW1lOiBudW1iZXIsXG4pOiBCbG9ja2VyU25hcHNob3QgfCBudWxsIHtcbiAgY29uc3QgY2h1dGUgPSBwdXp6bGUuY2h1dGVzLmZpbmQoKGMpID0+IGMuaWQgPT09IGJsb2NrZXIuY2h1dGVJZCk7XG4gIGlmICghY2h1dGUpIHJldHVybiBudWxsO1xuICBjb25zdCBmcm9tID0gcHV6emxlLmNoYW1iZXJzLmZpbmQoKGMpID0+IGMuaWQgPT09IGNodXRlLmZyb20pO1xuICBjb25zdCB0byA9IHB1enpsZS5jaGFtYmVycy5maW5kKChjKSA9PiBjLmlkID09PSBjaHV0ZS50byk7XG4gIGlmICghZnJvbSB8fCAhdG8pIHJldHVybiBudWxsO1xuICByZXR1cm4gZXZhbHVhdGVCbG9ja2VyKGJsb2NrZXIsIGZyb20sIHRvLCBwdXp6bGVUaW1lKTtcbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHR5cGUgeyBEaWZmaWN1bHR5LCBQdXp6bGVEZWYsIFB1enpsZVN0YXRlLCBTdWJzdGFuY2UgfSBmcm9tICcuL3R5cGVzJztcblxuZXhwb3J0IGNvbnN0IEVORExFU1NfU0FWRV9LRVkgPSAnbWlkb3JpX3ZhdWx0X2VuZGxlc3Nfc3VzcGVuZF92MSc7XG5leHBvcnQgY29uc3QgRU5ETEVTU19TQVZFX1ZFUlNJT04gPSAxO1xuXG5jb25zdCBWQUxJRF9TVUJTVEFOQ0VTID0gbmV3IFNldDxTdWJzdGFuY2U+KFsnZ2VtJywgJ3dhdGVyJywgJ2xhdmEnLCAnYm9tYicsICdzdG9uZScsICdrZXknXSk7XG5jb25zdCBWQUxJRF9ESUZGSUNVTFRJRVMgPSBuZXcgU2V0PERpZmZpY3VsdHk+KFsnZWFzeScsICdub3JtYWwnLCAnaGFyZCddKTtcbmNvbnN0IFZBTElEX1BFTkRJTkdfQUNUSU9OUyA9IG5ldyBTZXQoWyduZXh0X3B1enpsZScsICdyZXNldF9wdXp6bGUnLCAnYmxvY2tlcl9mYWlsJ10pO1xuY29uc3QgVkFMSURfTU9PRFMgPSBuZXcgU2V0KFsnbm9ybWFsJywgJ3N1Y2Nlc3MnLCAnZmFpbCddKTtcblxuZXhwb3J0IGludGVyZmFjZSBTYXZlZFRyYXZlbGluZ0l0ZW0ge1xuICBzdWJzdGFuY2U6IFN1YnN0YW5jZTtcbiAgZnJvbUlkOiBzdHJpbmc7XG4gIHRvSWQ6IHN0cmluZztcbiAgdDogbnVtYmVyO1xuICBtYXhUOiBudW1iZXI7XG4gIGRlbGF5OiBudW1iZXI7XG4gIGR1cmF0aW9uOiBudW1iZXI7XG59XG5cbmV4cG9ydCBpbnRlcmZhY2UgQm9hcmRWaXN1YWxTdGF0ZSB7XG4gIHBpblB1bGxQcm9ncmVzczogUmVjb3JkPHN0cmluZywgbnVtYmVyPjtcbiAgdHJhdmVsaW5nOiBTYXZlZFRyYXZlbGluZ0l0ZW1bXTtcbiAgaGludFBpbklkOiBzdHJpbmcgfCBudWxsO1xufVxuXG5leHBvcnQgaW50ZXJmYWNlIEVuZGxlc3NTdXNwZW5kU2F2ZSB7XG4gIHZlcnNpb246IG51bWJlcjtcbiAgbW9kZTogJ2VuZGxlc3MnO1xuICBzYXZlZEF0OiBudW1iZXI7XG4gIHNlZWQ6IHN0cmluZztcbiAgcXVlc3Rpb25OdW1iZXI6IG51bWJlcjtcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eTtcbiAgc2NvcmU6IG51bWJlcjtcbiAgcHV6emxlVGltZTogbnVtYmVyO1xuICBwdXp6bGVJZDogc3RyaW5nO1xuICBwdXp6bGVTdGF0ZToge1xuICAgIHB1bGxlZFBpbnM6IHN0cmluZ1tdO1xuICAgIGNvbnRlbnRzOiBSZWNvcmQ8c3RyaW5nLCBTdWJzdGFuY2VbXT47XG4gICAga2V5VW5sb2NrZWQ6IGJvb2xlYW47XG4gICAgc3RhdHVzOiAnYWN0aXZlJyB8ICd3b24nO1xuICAgIGdlbXNDb2xsZWN0ZWQ6IG51bWJlcjtcbiAgICB0b3RhbEdlbXM6IG51bWJlcjtcbiAgfTtcbiAgdmlzdWFsU3RhdGU6IEJvYXJkVmlzdWFsU3RhdGU7XG4gIHBlbmRpbmdBY3Rpb246ICduZXh0X3B1enpsZScgfCAncmVzZXRfcHV6emxlJyB8ICdibG9ja2VyX2ZhaWwnIHwgbnVsbDtcbiAgdHJhbnNpdGlvblRpbWVyOiBudW1iZXI7XG4gIHBlbmRpbmdCbG9ja2VySW1wYWN0OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsO1xuICBkaWFsb2d1ZVRleHQ6IHN0cmluZztcbiAgZGlhbG9ndWVNb29kOiAnbm9ybWFsJyB8ICdzdWNjZXNzJyB8ICdmYWlsJztcbiAgcmVzZXRQdWxzZTogYm9vbGVhbjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBTYXZlV3JpdGVSZXN1bHQge1xuICBvazogYm9vbGVhbjtcbiAgcmVhc29uPzogc3RyaW5nO1xufVxuXG5mdW5jdGlvbiBpc1BsYWluT2JqZWN0KHY6IHVua25vd24pOiB2IGlzIFJlY29yZDxzdHJpbmcsIHVua25vd24+IHtcbiAgcmV0dXJuIHR5cGVvZiB2ID09PSAnb2JqZWN0JyAmJiB2ICE9PSBudWxsICYmICFBcnJheS5pc0FycmF5KHYpO1xufVxuXG5leHBvcnQgZnVuY3Rpb24gdmFsaWRhdGVTYXZlU2hhcGUoaW5wdXQ6IHVua25vd24pOiBFbmRsZXNzU3VzcGVuZFNhdmUgfCBudWxsIHtcbiAgbGV0IHJhdzogdW5rbm93biA9IGlucHV0O1xuICBpZiAodHlwZW9mIHJhdyA9PT0gJ3N0cmluZycpIHtcbiAgICBpZiAocmF3Lmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG4gICAgdHJ5IHtcbiAgICAgIHJhdyA9IEpTT04ucGFyc2UocmF3KTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIHJldHVybiBudWxsO1xuICAgIH1cbiAgfVxuICBpZiAoIWlzUGxhaW5PYmplY3QocmF3KSkgcmV0dXJuIG51bGw7XG4gIGlmIChyYXcudmVyc2lvbiAhPT0gRU5ETEVTU19TQVZFX1ZFUlNJT04pIHJldHVybiBudWxsO1xuICBpZiAocmF3Lm1vZGUgIT09ICdlbmRsZXNzJykgcmV0dXJuIG51bGw7XG4gIGlmICh0eXBlb2YgcmF3LnNlZWQgIT09ICdzdHJpbmcnIHx8IHJhdy5zZWVkLmxlbmd0aCA9PT0gMCkgcmV0dXJuIG51bGw7XG4gIGlmICh0eXBlb2YgcmF3LnF1ZXN0aW9uTnVtYmVyICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzSW50ZWdlcihyYXcucXVlc3Rpb25OdW1iZXIpIHx8IHJhdy5xdWVzdGlvbk51bWJlciA8IDEpIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBpZiAodHlwZW9mIHJhdy5kaWZmaWN1bHR5ICE9PSAnc3RyaW5nJyB8fCAhVkFMSURfRElGRklDVUxUSUVTLmhhcyhyYXcuZGlmZmljdWx0eSBhcyBEaWZmaWN1bHR5KSkge1xuICAgIHJldHVybiBudWxsO1xuICB9XG4gIGlmICh0eXBlb2YgcmF3LnNjb3JlICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzSW50ZWdlcihyYXcuc2NvcmUpIHx8IHJhdy5zY29yZSA8IDApIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBpZiAodHlwZW9mIHJhdy5wdXp6bGVUaW1lICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzRmluaXRlKHJhdy5wdXp6bGVUaW1lKSB8fCByYXcucHV6emxlVGltZSA8IDApIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuICBpZiAoIWlzUGxhaW5PYmplY3QocmF3LnB1enpsZVN0YXRlKSkgcmV0dXJuIG51bGw7XG5cbiAgY29uc3QgcHMgPSByYXcucHV6emxlU3RhdGU7XG4gIGlmICghQXJyYXkuaXNBcnJheShwcy5wdWxsZWRQaW5zKSB8fCAhcHMucHVsbGVkUGlucy5ldmVyeSgoaWQpID0+IHR5cGVvZiBpZCA9PT0gJ3N0cmluZycpKSB7XG4gICAgcmV0dXJuIG51bGw7XG4gIH1cbiAgaWYgKCFpc1BsYWluT2JqZWN0KHBzLmNvbnRlbnRzKSkgcmV0dXJuIG51bGw7XG4gIGNvbnN0IGNsZWFuQ29udGVudHM6IFJlY29yZDxzdHJpbmcsIFN1YnN0YW5jZVtdPiA9IHt9O1xuICBmb3IgKGNvbnN0IFtjaGFtYmVySWQsIGl0ZW1zXSBvZiBPYmplY3QuZW50cmllcyhwcy5jb250ZW50cykpIHtcbiAgICBpZiAoIUFycmF5LmlzQXJyYXkoaXRlbXMpKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCB2YWxpZEl0ZW1zOiBTdWJzdGFuY2VbXSA9IFtdO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiBpdGVtcykge1xuICAgICAgaWYgKHR5cGVvZiBpdGVtICE9PSAnc3RyaW5nJyB8fCAhVkFMSURfU1VCU1RBTkNFUy5oYXMoaXRlbSBhcyBTdWJzdGFuY2UpKSB7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfVxuICAgICAgdmFsaWRJdGVtcy5wdXNoKGl0ZW0gYXMgU3Vic3RhbmNlKTtcbiAgICB9XG4gICAgY2xlYW5Db250ZW50c1tjaGFtYmVySWRdID0gdmFsaWRJdGVtcztcbiAgfVxuICBpZiAodHlwZW9mIHBzLmtleVVubG9ja2VkICE9PSAnYm9vbGVhbicpIHJldHVybiBudWxsO1xuICBpZiAocHMuc3RhdHVzICE9PSAnYWN0aXZlJyAmJiBwcy5zdGF0dXMgIT09ICd3b24nKSByZXR1cm4gbnVsbDtcbiAgaWYgKHR5cGVvZiBwcy5nZW1zQ29sbGVjdGVkICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzSW50ZWdlcihwcy5nZW1zQ29sbGVjdGVkKSB8fCBwcy5nZW1zQ29sbGVjdGVkIDwgMCkge1xuICAgIHJldHVybiBudWxsO1xuICB9XG4gIGlmICh0eXBlb2YgcHMudG90YWxHZW1zICE9PSAnbnVtYmVyJyB8fCAhTnVtYmVyLmlzSW50ZWdlcihwcy50b3RhbEdlbXMpIHx8IHBzLnRvdGFsR2VtcyA8IDApIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxuXG4gIC8vIFZpc3VhbCBzdGF0ZSAob3B0aW9uYWwgZmllbGRzIGdyYWNlZnVsbHkgZGVmYXVsdGVkKVxuICBjb25zdCBjbGVhblB1bGxQcm9ncmVzczogUmVjb3JkPHN0cmluZywgbnVtYmVyPiA9IHt9O1xuICBjb25zdCBjbGVhblRyYXZlbGluZzogU2F2ZWRUcmF2ZWxpbmdJdGVtW10gPSBbXTtcbiAgbGV0IGhpbnRQaW5JZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIGlmIChpc1BsYWluT2JqZWN0KHJhdy52aXN1YWxTdGF0ZSkpIHtcbiAgICBjb25zdCB2cyA9IHJhdy52aXN1YWxTdGF0ZTtcbiAgICBpZiAoaXNQbGFpbk9iamVjdCh2cy5waW5QdWxsUHJvZ3Jlc3MpKSB7XG4gICAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyh2cy5waW5QdWxsUHJvZ3Jlc3MpKSB7XG4gICAgICAgIGlmICh0eXBlb2YgdiA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHYpKSB7XG4gICAgICAgICAgY2xlYW5QdWxsUHJvZ3Jlc3Nba10gPSBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKEFycmF5LmlzQXJyYXkodnMudHJhdmVsaW5nKSkge1xuICAgICAgZm9yIChjb25zdCBpdGVtIG9mIHZzLnRyYXZlbGluZykge1xuICAgICAgICBpZiAoIWlzUGxhaW5PYmplY3QoaXRlbSkpIGNvbnRpbnVlO1xuICAgICAgICBpZiAoXG4gICAgICAgICAgdHlwZW9mIGl0ZW0uc3Vic3RhbmNlID09PSAnc3RyaW5nJyAmJlxuICAgICAgICAgIFZBTElEX1NVQlNUQU5DRVMuaGFzKGl0ZW0uc3Vic3RhbmNlIGFzIFN1YnN0YW5jZSkgJiZcbiAgICAgICAgICB0eXBlb2YgaXRlbS5mcm9tSWQgPT09ICdzdHJpbmcnICYmXG4gICAgICAgICAgdHlwZW9mIGl0ZW0udG9JZCA9PT0gJ3N0cmluZycgJiZcbiAgICAgICAgICB0eXBlb2YgaXRlbS50ID09PSAnbnVtYmVyJyAmJlxuICAgICAgICAgIE51bWJlci5pc0Zpbml0ZShpdGVtLnQpICYmXG4gICAgICAgICAgdHlwZW9mIGl0ZW0ubWF4VCA9PT0gJ251bWJlcicgJiZcbiAgICAgICAgICBOdW1iZXIuaXNGaW5pdGUoaXRlbS5tYXhUKSAmJlxuICAgICAgICAgIHR5cGVvZiBpdGVtLmRlbGF5ID09PSAnbnVtYmVyJyAmJlxuICAgICAgICAgIE51bWJlci5pc0Zpbml0ZShpdGVtLmRlbGF5KSAmJlxuICAgICAgICAgIHR5cGVvZiBpdGVtLmR1cmF0aW9uID09PSAnbnVtYmVyJyAmJlxuICAgICAgICAgIE51bWJlci5pc0Zpbml0ZShpdGVtLmR1cmF0aW9uKSAmJlxuICAgICAgICAgIGl0ZW0uZHVyYXRpb24gPiAwXG4gICAgICAgICkge1xuICAgICAgICAgIGNsZWFuVHJhdmVsaW5nLnB1c2goe1xuICAgICAgICAgICAgc3Vic3RhbmNlOiBpdGVtLnN1YnN0YW5jZSBhcyBTdWJzdGFuY2UsXG4gICAgICAgICAgICBmcm9tSWQ6IGl0ZW0uZnJvbUlkLFxuICAgICAgICAgICAgdG9JZDogaXRlbS50b0lkLFxuICAgICAgICAgICAgdDogTWF0aC5tYXgoMCwgaXRlbS50KSxcbiAgICAgICAgICAgIG1heFQ6IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIGl0ZW0ubWF4VCkpLFxuICAgICAgICAgICAgZGVsYXk6IE1hdGgubWF4KDAsIGl0ZW0uZGVsYXkpLFxuICAgICAgICAgICAgZHVyYXRpb246IGl0ZW0uZHVyYXRpb24sXG4gICAgICAgICAgfSk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKHR5cGVvZiB2cy5oaW50UGluSWQgPT09ICdzdHJpbmcnKSB7XG4gICAgICBoaW50UGluSWQgPSB2cy5oaW50UGluSWQ7XG4gICAgfVxuICB9XG5cbiAgY29uc3QgcGVuZGluZ0FjdGlvbiA9XG4gICAgdHlwZW9mIHJhdy5wZW5kaW5nQWN0aW9uID09PSAnc3RyaW5nJyAmJiBWQUxJRF9QRU5ESU5HX0FDVElPTlMuaGFzKHJhdy5wZW5kaW5nQWN0aW9uKVxuICAgICAgPyAocmF3LnBlbmRpbmdBY3Rpb24gYXMgJ25leHRfcHV6emxlJyB8ICdyZXNldF9wdXp6bGUnIHwgJ2Jsb2NrZXJfZmFpbCcpXG4gICAgICA6IG51bGw7XG5cbiAgY29uc3QgdHJhbnNpdGlvblRpbWVyID1cbiAgICB0eXBlb2YgcmF3LnRyYW5zaXRpb25UaW1lciA9PT0gJ251bWJlcicgJiYgTnVtYmVyLmlzRmluaXRlKHJhdy50cmFuc2l0aW9uVGltZXIpICYmIHJhdy50cmFuc2l0aW9uVGltZXIgPj0gMFxuICAgICAgPyByYXcudHJhbnNpdGlvblRpbWVyXG4gICAgICA6IDA7XG5cbiAgbGV0IHBlbmRpbmdCbG9ja2VySW1wYWN0OiB7IHg6IG51bWJlcjsgeTogbnVtYmVyIH0gfCBudWxsID0gbnVsbDtcbiAgaWYgKFxuICAgIGlzUGxhaW5PYmplY3QocmF3LnBlbmRpbmdCbG9ja2VySW1wYWN0KSAmJlxuICAgIHR5cGVvZiByYXcucGVuZGluZ0Jsb2NrZXJJbXBhY3QueCA9PT0gJ251bWJlcicgJiZcbiAgICBOdW1iZXIuaXNGaW5pdGUocmF3LnBlbmRpbmdCbG9ja2VySW1wYWN0LngpICYmXG4gICAgdHlwZW9mIHJhdy5wZW5kaW5nQmxvY2tlckltcGFjdC55ID09PSAnbnVtYmVyJyAmJlxuICAgIE51bWJlci5pc0Zpbml0ZShyYXcucGVuZGluZ0Jsb2NrZXJJbXBhY3QueSlcbiAgKSB7XG4gICAgcGVuZGluZ0Jsb2NrZXJJbXBhY3QgPSB7XG4gICAgICB4OiByYXcucGVuZGluZ0Jsb2NrZXJJbXBhY3QueCxcbiAgICAgIHk6IHJhdy5wZW5kaW5nQmxvY2tlckltcGFjdC55LFxuICAgIH07XG4gIH1cblxuICBjb25zdCBkaWFsb2d1ZVRleHQgPSB0eXBlb2YgcmF3LmRpYWxvZ3VlVGV4dCA9PT0gJ3N0cmluZycgPyByYXcuZGlhbG9ndWVUZXh0IDogJyc7XG4gIGNvbnN0IGRpYWxvZ3VlTW9vZCA9XG4gICAgdHlwZW9mIHJhdy5kaWFsb2d1ZU1vb2QgPT09ICdzdHJpbmcnICYmIFZBTElEX01PT0RTLmhhcyhyYXcuZGlhbG9ndWVNb29kKVxuICAgICAgPyAocmF3LmRpYWxvZ3VlTW9vZCBhcyAnbm9ybWFsJyB8ICdzdWNjZXNzJyB8ICdmYWlsJylcbiAgICAgIDogJ25vcm1hbCc7XG5cbiAgcmV0dXJuIHtcbiAgICB2ZXJzaW9uOiBFTkRMRVNTX1NBVkVfVkVSU0lPTixcbiAgICBtb2RlOiAnZW5kbGVzcycsXG4gICAgc2F2ZWRBdDogdHlwZW9mIHJhdy5zYXZlZEF0ID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUocmF3LnNhdmVkQXQpID8gcmF3LnNhdmVkQXQgOiBEYXRlLm5vdygpLFxuICAgIHNlZWQ6IHJhdy5zZWVkLFxuICAgIHF1ZXN0aW9uTnVtYmVyOiByYXcucXVlc3Rpb25OdW1iZXIsXG4gICAgZGlmZmljdWx0eTogcmF3LmRpZmZpY3VsdHkgYXMgRGlmZmljdWx0eSxcbiAgICBzY29yZTogcmF3LnNjb3JlLFxuICAgIHB1enpsZVRpbWU6IHJhdy5wdXp6bGVUaW1lLFxuICAgIHB1enpsZUlkOiB0eXBlb2YgcmF3LnB1enpsZUlkID09PSAnc3RyaW5nJyA/IHJhdy5wdXp6bGVJZCA6ICcnLFxuICAgIHB1enpsZVN0YXRlOiB7XG4gICAgICBwdWxsZWRQaW5zOiBbLi4ucHMucHVsbGVkUGluc10sXG4gICAgICBjb250ZW50czogY2xlYW5Db250ZW50cyxcbiAgICAgIGtleVVubG9ja2VkOiBwcy5rZXlVbmxvY2tlZCxcbiAgICAgIHN0YXR1czogcHMuc3RhdHVzLFxuICAgICAgZ2Vtc0NvbGxlY3RlZDogcHMuZ2Vtc0NvbGxlY3RlZCxcbiAgICAgIHRvdGFsR2VtczogcHMudG90YWxHZW1zLFxuICAgIH0sXG4gICAgdmlzdWFsU3RhdGU6IHtcbiAgICAgIHBpblB1bGxQcm9ncmVzczogY2xlYW5QdWxsUHJvZ3Jlc3MsXG4gICAgICB0cmF2ZWxpbmc6IGNsZWFuVHJhdmVsaW5nLFxuICAgICAgaGludFBpbklkLFxuICAgIH0sXG4gICAgcGVuZGluZ0FjdGlvbixcbiAgICB0cmFuc2l0aW9uVGltZXIsXG4gICAgcGVuZGluZ0Jsb2NrZXJJbXBhY3QsXG4gICAgZGlhbG9ndWVUZXh0LFxuICAgIGRpYWxvZ3VlTW9vZCxcbiAgICByZXNldFB1bHNlOiBCb29sZWFuKHJhdy5yZXNldFB1bHNlKSxcbiAgfTtcbn1cblxuZnVuY3Rpb24gcmVhZExlZ2FjeUxvY2FsU3RvcmFnZVNhdmUoKTogRW5kbGVzc1N1c3BlbmRTYXZlIHwgbnVsbCB7XG4gIHRyeSB7XG4gICAgaWYgKHR5cGVvZiB3aW5kb3cgPT09ICd1bmRlZmluZWQnIHx8ICF3aW5kb3cubG9jYWxTdG9yYWdlKSByZXR1cm4gbnVsbDtcbiAgICBjb25zdCByYXdTdHIgPSB3aW5kb3cubG9jYWxTdG9yYWdlLmdldEl0ZW0oRU5ETEVTU19TQVZFX0tFWSk7XG4gICAgaWYgKCFyYXdTdHIpIHJldHVybiBudWxsO1xuICAgIHJldHVybiB2YWxpZGF0ZVNhdmVTaGFwZShyYXdTdHIpO1xuICB9IGNhdGNoIHtcbiAgICByZXR1cm4gbnVsbDtcbiAgfVxufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZEVuZGxlc3NTdXNwZW5kU2F2ZSgpOiBQcm9taXNlPEVuZGxlc3NTdXNwZW5kU2F2ZSB8IG51bGw+IHtcbiAgdHJ5IHtcbiAgICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8dW5rbm93bj4oRU5ETEVTU19TQVZFX0tFWSwgbnVsbCk7XG4gICAgY29uc3QgdmFsaWRhdGVkID0gdmFsaWRhdGVTYXZlU2hhcGUocmF3KTtcbiAgICBpZiAodmFsaWRhdGVkKSByZXR1cm4gdmFsaWRhdGVkO1xuICB9IGNhdGNoIHtcbiAgICAvLyBGYWxsIHRocm91Z2ggdG8gbGVnYWN5IHJlYWQtb25seSBsb2NhbFN0b3JhZ2UgY2hlY2tcbiAgfVxuICByZXR1cm4gcmVhZExlZ2FjeUxvY2FsU3RvcmFnZVNhdmUoKTtcbn1cblxuZXhwb3J0IGFzeW5jIGZ1bmN0aW9uIHdyaXRlRW5kbGVzc1N1c3BlbmRTYXZlKHNhdmU6IEVuZGxlc3NTdXNwZW5kU2F2ZSk6IFByb21pc2U8U2F2ZVdyaXRlUmVzdWx0PiB7XG4gIHRyeSB7XG4gICAgY29uc3QgcGF5bG9hZCA9IEpTT04ucGFyc2UoSlNPTi5zdHJpbmdpZnkoc2F2ZSkpIGFzIEVuZGxlc3NTdXNwZW5kU2F2ZTtcbiAgICBjb25zdCB2YWxpZFBheWxvYWQgPSB2YWxpZGF0ZVNhdmVTaGFwZShwYXlsb2FkKTtcbiAgICBpZiAoIXZhbGlkUGF5bG9hZCkge1xuICAgICAgcmV0dXJuIHsgb2s6IGZhbHNlLCByZWFzb246ICdpbnZhbGlkIHNhdmUgcGF5bG9hZCcgfTtcbiAgICB9XG5cbiAgICBhd2FpdCBzYXZlU3RhdGUoRU5ETEVTU19TQVZFX0tFWSwgdmFsaWRQYXlsb2FkKTtcblxuICAgIC8vIFZlcmlmeSBwZXJzaXN0ZW5jZSBieSByZWFkaW5nIGJhY2sgdGhyb3VnaCB0aGUgc2FtZSBwbGF0Zm9ybSBzdG9yYWdlIGxheWVyXG4gICAgY29uc3QgcmVhZEJhY2tSYXcgPSBhd2FpdCBsb2FkU3RhdGU8dW5rbm93bj4oRU5ETEVTU19TQVZFX0tFWSwgbnVsbCk7XG4gICAgY29uc3QgcmVhZEJhY2sgPSB2YWxpZGF0ZVNhdmVTaGFwZShyZWFkQmFja1Jhdyk7XG4gICAgaWYgKFxuICAgICAgIXJlYWRCYWNrIHx8XG4gICAgICByZWFkQmFjay5zYXZlZEF0ICE9PSB2YWxpZFBheWxvYWQuc2F2ZWRBdCB8fFxuICAgICAgcmVhZEJhY2suc2VlZCAhPT0gdmFsaWRQYXlsb2FkLnNlZWQgfHxcbiAgICAgIHJlYWRCYWNrLnF1ZXN0aW9uTnVtYmVyICE9PSB2YWxpZFBheWxvYWQucXVlc3Rpb25OdW1iZXIgfHxcbiAgICAgIHJlYWRCYWNrLnNjb3JlICE9PSB2YWxpZFBheWxvYWQuc2NvcmVcbiAgICApIHtcbiAgICAgIHJldHVybiB7IG9rOiBmYWxzZSwgcmVhc29uOiAnc3RvcmFnZSB2ZXJpZmljYXRpb24gZmFpbGVkJyB9O1xuICAgIH1cbiAgICByZXR1cm4geyBvazogdHJ1ZSB9O1xuICB9IGNhdGNoIChlcnIpIHtcbiAgICByZXR1cm4ge1xuICAgICAgb2s6IGZhbHNlLFxuICAgICAgcmVhc29uOiBlcnIgaW5zdGFuY2VvZiBFcnJvciA/IGVyci5tZXNzYWdlIDogU3RyaW5nKGVyciksXG4gICAgfTtcbiAgfVxufVxuXG4vKipcbiAqIFJlY29uc3RydWN0cyBhIGxpdmUgUHV6emxlU3RhdGUgZnJvbSBhIHZhbGlkYXRlZCBFbmRsZXNzU3VzcGVuZFNhdmUsXG4gKiBlbnN1cmluZyBjaGFtYmVyIElEcyBhbmQgcGluIElEcyBtYXRjaCB0aGUgZGV0ZXJtaW5pc3RpY2FsbHkgcmVnZW5lcmF0ZWQgUHV6emxlRGVmLlxuICovXG5leHBvcnQgZnVuY3Rpb24gaHlkcmF0ZVB1enpsZVN0YXRlRnJvbVNhdmUoXG4gIHB1enpsZTogUHV6emxlRGVmLFxuICBzYXZlOiBFbmRsZXNzU3VzcGVuZFNhdmUsXG4pOiBQdXp6bGVTdGF0ZSB8IG51bGwge1xuICBjb25zdCB2YWxpZFBpbklkcyA9IG5ldyBTZXQocHV6emxlLnBpbnMubWFwKChwKSA9PiBwLmlkKSk7XG4gIGNvbnN0IHB1bGxlZFBpbnMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgZm9yIChjb25zdCBwaW5JZCBvZiBzYXZlLnB1enpsZVN0YXRlLnB1bGxlZFBpbnMpIHtcbiAgICBpZiAoIXZhbGlkUGluSWRzLmhhcyhwaW5JZCkpIHJldHVybiBudWxsO1xuICAgIHB1bGxlZFBpbnMuYWRkKHBpbklkKTtcbiAgfVxuXG4gIGNvbnN0IGNvbnRlbnRzOiBSZWNvcmQ8c3RyaW5nLCBTdWJzdGFuY2VbXT4gPSB7fTtcbiAgZm9yIChjb25zdCBjaCBvZiBwdXp6bGUuY2hhbWJlcnMpIHtcbiAgICBjb25zdCBzYXZlZExpc3QgPSBzYXZlLnB1enpsZVN0YXRlLmNvbnRlbnRzW2NoLmlkXTtcbiAgICBpZiAoIUFycmF5LmlzQXJyYXkoc2F2ZWRMaXN0KSkgcmV0dXJuIG51bGw7XG4gICAgY29udGVudHNbY2guaWRdID0gWy4uLnNhdmVkTGlzdF07XG4gIH1cblxuICByZXR1cm4ge1xuICAgIHB1bGxlZFBpbnMsXG4gICAgY29udGVudHMsXG4gICAga2V5VW5sb2NrZWQ6IHNhdmUucHV6emxlU3RhdGUua2V5VW5sb2NrZWQsXG4gICAgc3RhdHVzOiBzYXZlLnB1enpsZVN0YXRlLnN0YXR1cyxcbiAgICBnZW1zQ29sbGVjdGVkOiBzYXZlLnB1enpsZVN0YXRlLmdlbXNDb2xsZWN0ZWQsXG4gICAgdG90YWxHZW1zOiBzYXZlLnB1enpsZVN0YXRlLnRvdGFsR2VtcyxcbiAgfTtcbn1cbiIsICJpbXBvcnQgdHlwZSB7XG4gIENoYW1iZXJEZWYsXG4gIENodXRlRGVmLFxuICBEaWZmaWN1bHR5LFxuICBPcGVuaW5nUm9sZSxcbiAgUGluRGVmLFxuICBTb2x1dGlvblBhdHRlcm4sXG4gIFN1YnN0YW5jZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmV4cG9ydCBpbnRlcmZhY2UgQmxvY2tlclNsb3REZWYge1xuICBjaHV0ZUlkOiBzdHJpbmc7XG4gIHRQb3M6IG51bWJlcjtcbiAgcmFpbEhhbGZXaWR0aD86IG51bWJlcjtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBBcmNoZXR5cGVCbHVlcHJpbnQge1xuICBhcmNoZXR5cGVJZDogc3RyaW5nO1xuICBkaWZmaWN1bHR5OiBEaWZmaWN1bHR5O1xuICBvcGVuaW5nUm9sZTogT3BlbmluZ1JvbGU7XG4gIHNvbHV0aW9uUGF0dGVybjogU29sdXRpb25QYXR0ZXJuO1xuICBjaGFtYmVyczogQ2hhbWJlckRlZltdO1xuICBjaHV0ZXM6IENodXRlRGVmW107XG4gIHBpbnM6IFBpbkRlZltdO1xuICBpbml0aWFsQ29udGVudHM6IFJlY29yZDxzdHJpbmcsIFN1YnN0YW5jZVtdPjtcbiAgZ2ltbWlja0hpbnQ6IHN0cmluZztcbiAgcnVsZUJhbm5lcj86IHN0cmluZztcbiAgaXNMYXJnZU1hcD86IGJvb2xlYW47XG4gIGJsb2NrZXJTbG90cz86IEJsb2NrZXJTbG90RGVmW107XG59XG5cbmZ1bmN0aW9uIHBpbihcbiAgaWQ6IHN0cmluZyxcbiAgY2h1dGVJZHM6IHN0cmluZ1tdLFxuICBzaWRlOiAnbGVmdCcgfCAncmlnaHQnLFxuICBvcHRzPzogeyBsaW5rR3JvdXA/OiBzdHJpbmc7IHRQb3M/OiBudW1iZXIgfSxcbik6IFBpbkRlZiB7XG4gIGNvbnN0IHA6IFBpbkRlZiA9IHsgaWQsIGNodXRlSWRzLCBzaWRlIH07XG4gIGlmIChvcHRzPy5saW5rR3JvdXApIHAubGlua0dyb3VwID0gb3B0cy5saW5rR3JvdXA7XG4gIGlmIChvcHRzPy50UG9zICE9PSB1bmRlZmluZWQpIHAudFBvcyA9IG9wdHMudFBvcztcbiAgcmV0dXJuIHA7XG59XG5cbmNvbnN0IFJVTEVfS0VZID0gJ1x1RDgzRFx1REQxMSBcdTMwQTJcdTMwQUZcdTMwQkJcdTMwQjlcdTMwQURcdTMwRkNcdTMwOTJcdThBOERcdThBM0NcdTMwRERcdTMwRkNcdTMwQzhcdTMwNzhcdTg0M0RcdTMwNjhcdTMwNTlcdTMwNjhcdTMwRURcdTMwQzNcdTMwQUZcdTU2REVcdThERUZcdTMwNENcdTk1OEJcdTMwNEYnO1xuY29uc3QgUlVMRV9MSU5LID0gJ1x1NTQwQ1x1MzA1OFx1ODI3Mlx1MzBGQlx1NjU4N1x1NUI1N1x1MzA2RVx1NjI0OVx1MzA2Rlx1OTAyM1x1NTJENSc7XG5jb25zdCBSVUxFX0tFWV9MSU5LID0gJ1x1NTQwQ1x1MzA1OFx1ODI3Mlx1MzBGQlx1NjU4N1x1NUI1N1x1MzA2RVx1NjI0OVx1MzA2Rlx1OTAyM1x1NTJENSBcdUZGMEYgXHVEODNEXHVERDExIFx1MzBBRFx1MzBGQ1x1MzA2N1x1OEE4RFx1OEEzQ1x1ODlFM1x1OTY2NCc7XG5jb25zdCBSVUxFX0JZUEFTUyA9ICdcdUQ4M0RcdURFRTEgXHUzMEQwXHUzMEIwXHUzMDg0XHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3XHUzMDkyXHU5NTg5XHUzMDU4XHU4RkJDXHUzMDgxXHUzMDVGXHUzMDdFXHUzMDdFXHU1Qjg5XHU1MTY4XHUzMDZBXHU1NkRFXHU4REVGXHUzMDkyXHU5MDFBXHUzMDhEXHUzMDQ2JztcbmNvbnN0IFJVTEVfTVVMVElfR0VNID0gJ1x1RDgzRFx1RENDNCBcdTMwNTlcdTMwNzlcdTMwNjZcdTMwNkVcdTMwQzdcdTMwRkNcdTMwQkZcdTMwRDVcdTMwQTFcdTMwQTRcdTMwRUJcdTMwOTJcdTRGRERcdTVCNThcdTUxNDhTU0RcdTMwNzhcdTVDMEVcdTMwNTNcdTMwNDYnO1xuXG4vKipcbiAqIDEyIHN0cnVjdHVyYWxseSBhbmQgc29sdXRpb25hbGx5IGRpc3RpbmN0IEVBU1kgYXJjaGV0eXBlcyAoMy01IHBpbnMsIGludHVpdGl2ZSkuXG4gKi9cbmV4cG9ydCBjb25zdCBFQVNZX0FSQ0hFVFlQRVM6IHJlYWRvbmx5ICgoKSA9PiBBcmNoZXR5cGVCbHVlcHJpbnQpW10gPSBbXG4gIC8vIEUwMTogQ2xhc3NpYyBZLUNvbmZsdWVuY2UgV2F0ZXIgQ29vbGluZyAoMyBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnZTAxX3dhdGVyX2Nvb2xfeScsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnY29vbF9sYXZhJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdjb29sX3RoZW5fZGVsaXZlcicsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC4yNywgeTogMC4xNiwgdzogMC4yNSwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC43MywgeTogMC4xNiwgdzogMC4yNSwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNTAsIHk6IDAuNDksIHc6IDAuMzIsIGg6IDAuMTcsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41MCwgeTogMC44MywgdzogMC4zMiwgaDogMC4xNywgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3AzJyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19sYXZhOiBbJ2xhdmEnXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTk3NTJcdTMwNDRcdTUxQjdcdTUzNzRcdTMwRDFcdTMwRUJcdTMwQjlcdTMwOTJcdTUxNDhcdTMwNkJcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwNzhcdTZENDFcdTMwNTdcdTMwNjZcdTUxQjdcdTMwODRcdTMwNTdcdTMwNjZcdTMwN0ZcdTMwODhcdTMwNDZcdTMwMDInLFxuICB9KSxcblxuICAvLyBFMDI6IEJyYW5jaGluZyBIYXphcmQgRHJhaW4gKDMgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2UwMl9icmFuY2hfZHJhaW4nLFxuICAgIGRpZmZpY3VsdHk6ICdlYXN5JyxcbiAgICBvcGVuaW5nUm9sZTogJ2RyYWluX2hhemFyZCcsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnZHJhaW5fdGhlbl9kZWxpdmVyJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC4zNiwgeTogMC4xNiwgdzogMC4yNiwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZCcsIHg6IDAuMzYsIHk6IDAuNDksIHc6IDAuMjgsIGg6IDAuMTYsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC43NiwgeTogMC43OSwgdzogMC4yNCwgaDogMC4xNiwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjM0LCB5OiAwLjgzLCB3OiAwLjMwLCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbWlkJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19taWQnLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX21pZCcsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDMnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAnbGVmdCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfbWlkOiBbJ2JvbWInXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1OTBBQVx1OUI1NFx1MzA2QVx1OEQ2NFx1MzA0NFx1MzBEMFx1MzBCMFx1MzA5Mlx1OTY5NFx1OTZFMlx1MzBCNFx1MzBERlx1N0JCMVx1MzA3OFx1ODQzRFx1MzA2OFx1MzA1N1x1MzA2Nlx1MzA0Qlx1MzA4OVx1MzBDN1x1MzBGQ1x1MzBCRlx1MzBENVx1MzBBMVx1MzBBNFx1MzBFQlx1MzA5Mlx1OTAxQVx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gIH0pLFxuXG4gIC8vIEUwMzogU2FmZSBTaWRlIEJ5cGFzcyB3aXRoIFRyYXBwZWQgSGF6YXJkICgzIHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdlMDNfYnlwYXNzX2RldG91cicsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnYnlwYXNzX29wZW4nLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2J5cGFzc19kZXRvdXInLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjI4LCB5OiAwLjE2LCB3OiAwLjI1LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19oYXphcmQnLCB4OiAwLjc0LCB5OiAwLjMyLCB3OiAwLjI0LCBoOiAwLjE2LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfZGV0b3VyJywgeDogMC4yNCwgeTogMC41MiwgdzogMC4yNCwgaDogMC4xNiwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjUyLCB5OiAwLjg0LCB3OiAwLjMyLCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfZGV0b3VyJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19kZXRvdXInLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2hhemFyZCcsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDMnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfaGF6YXJkOiBbJ2xhdmEnXSxcbiAgICAgIGNfZGV0b3VyOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwNkZcdTk1ODlcdTMwNThcdThGQkNcdTMwODFcdTMwNUZcdTMwN0VcdTMwN0VcdTMwMDFcdTVCODlcdTUxNjhcdTMwNkFcdThGQzJcdTU2REVcdTU2REVcdThERUZcdTMwNEJcdTMwODlcdTMwQzdcdTMwRkNcdTMwQkZcdTMwOTJcdThFRTJcdTkwMDFcdTMwNTdcdTMwODhcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfQllQQVNTLFxuICB9KSxcblxuICAvLyBFMDQ6IEtleSAmIExvY2tlZCBHYXRlIEludHJvIHdpdGggSGF6YXJkIERyYWluICgzIHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdlMDRfa2V5X2dhdGVfaW50cm8nLFxuICAgIGRpZmZpY3VsdHk6ICdlYXN5JyxcbiAgICBvcGVuaW5nUm9sZTogJ3VubG9ja19rZXknLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2tleV91bmxvY2tfcm91dGUnLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19rZXknLCB4OiAwLjI2LCB5OiAwLjE2LCB3OiAwLjI0LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjcyLCB5OiAwLjE2LCB3OiAwLjI0LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4yNiwgeTogMC41MCwgdzogMC4yNCwgaDogMC4xNSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19taWQnLCB4OiAwLjcyLCB5OiAwLjQ4LCB3OiAwLjI0LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuMzIsIHk6IDAuODIsIHc6IDAuMjIsIGg6IDAuMTUsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC43MiwgeTogMC44MiwgdzogMC4yOCwgaDogMC4xNiwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfa2V5JywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2dlbScsIHRvOiAnY19taWQnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX21pZCcsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2NoZXN0JywgcGluSWQ6IG51bGwsIGxvY2tlZEJ5S2V5OiB0cnVlLCBwcmlvcml0eTogMCB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfa2V5aG9sZTogW10sXG4gICAgICBjX21pZDogWydib21iJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTYzNjhcdTMwNjZcdTMwNjZcdTMwQTJcdTMwQUZcdTMwQkJcdTMwQjlcdTMwQURcdTMwRkNcdTMwNjdcdThBOERcdThBM0NcdTMwNTlcdTMwOENcdTMwNzBcdTMwMDFcdTRGRERcdTVCNThcdTUxNDhTU0RcdTMwNzhcdTVDNEFcdTMwNEZcdTMwODhcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZLFxuICB9KSxcblxuICAvLyBFMDU6IFR3aW4gR2VtIFdhdGVyIENvbmZsdWVuY2UgKDQgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2UwNV90d2luX2dlbV9jb29sJyxcbiAgICBkaWZmaWN1bHR5OiAnZWFzeScsXG4gICAgb3BlbmluZ1JvbGU6ICdjb29sX2xhdmEnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ211bHRpX2dlbV9zZXF1ZW5jZScsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjIyLCB5OiAwLjE2LCB3OiAwLjIyLCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuNTAsIHk6IDAuMTQsIHc6IDAuMjIsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC43OCwgeTogMC4xNiwgdzogMC4yMiwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNTAsIHk6IDAuNTAsIHc6IDAuMzQsIGg6IDAuMTcsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41MCwgeTogMC44NCwgdzogMC4zNCwgaDogMC4xNiwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19nZW0yJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A0JyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JywgeyB0UG9zOiAwLjQyIH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JywgeyB0UG9zOiAwLjY1IH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcsIHsgdFBvczogMC40MiB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW0xOiBbJ2dlbSddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19nZW0yOiBbJ2dlbSddLFxuICAgICAgY19sYXZhOiBbJ2xhdmEnXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwN0VcdTMwNUFcdTRFMkRcdTU5MkVcdTMwNkVcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwOTJcdTUxQjdcdTUzNzRcdTMwRDFcdTMwRUJcdTMwQjlcdTMwNjdcdTUxQjdcdTMwODRcdTMwNTdcdTMwNjZcdTMwNEJcdTMwODlcdTMwMDEyXHUzMDY0XHUzMDZFXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDkyU1NEXHUzMDc4XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX01VTFRJX0dFTSxcbiAgfSksXG5cbiAgLy8gRTA2OiBMaW5rZWQgU3luYyBDb29sICYgRHJhaW4gKDUgcGlucywgMSBsaW5rZWQgcGFpcilcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2UwNl9saW5rZWRfc3luY19jb29sJyxcbiAgICBkaWZmaWN1bHR5OiAnZWFzeScsXG4gICAgb3BlbmluZ1JvbGU6ICdsaW5rZWRfcHJlcCcsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnbGlua2VkX3N5bmMnLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuMjQsIHk6IDAuMTUsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNzQsIHk6IDAuMTUsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjI4LCB5OiAwLjQ3LCB3OiAwLjI2LCBoOiAwLjE2LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19ib21iJywgeDogMC43NCwgeTogMC40NywgdzogMC4yNSwgaDogMC4xNiwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjM0LCB5OiAwLjgzLCB3OiAwLjMwLCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuNzgsIHk6IDAuODMsIHc6IDAuMjIsIGg6IDAuMTYsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2dlbScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwMycgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY19ib21iJywgdG86ICdjX2RyYWluJywgcGluSWQ6ICdwNCcgfSxcbiAgICAgIHsgaWQ6ICdjaDUnLCBmcm9tOiAnY19ib21iJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdyaWdodCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcsIHsgdFBvczogMC40NCB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdyaWdodCcsIHsgdFBvczogMC41NiB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19ib21iOiBbJ2JvbWInXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1OTAyM1x1NTJENVx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA5Mlx1OTU4Qlx1MzA0Rlx1MzA2OFx1NTFCN1x1NTM3NFx1MzA2OFx1MzBEMFx1MzBCMFx1OTY5NFx1OTZFMlx1MzA0Q1x1NTQwQ1x1NjY0Mlx1MzA2Qlx1OTAzMlx1MzA4MFx1MzA4OFx1MzAwMlx1NEUwQlx1MzA2RVx1N0Y2MFx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA2Qlx1NkNFOFx1NjEwRlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9MSU5LLFxuICB9KSxcblxuICAvLyBFMDc6IFN0ZXBwZWQgMi1TdGFnZSBXYXRlciBDYXNjYWRlICg0IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdlMDdfd2F0ZXJfYnJpZGdlX3N0YWlycycsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnY29vbF9sYXZhJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdjb29sX3RoZW5fZGVsaXZlcicsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC4yNCwgeTogMC4xNCwgdzogMC4yMywgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNzYsIHk6IDAuMjIsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3N0ZXAnLCB4OiAwLjMwLCB5OiAwLjQyLCB3OiAwLjI0LCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19sYXZhJywgeDogMC41NiwgeTogMC42MiwgdzogMC4yOCwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjU2LCB5OiAwLjg3LCB3OiAwLjMwLCBoOiAwLjE0LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19zdGVwJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19zdGVwJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2dlbScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMycgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNCcgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JyksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19zdGVwOiBbXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGdpbW1pY2tIaW50OiAnXHU1MUI3XHU1Mzc0XHUzMEQxXHUzMEVCXHUzMEI5XHUzMDkyMlx1NkJCNVx1OTY4RVx1MzA2RVx1NTZERVx1OERFRlx1MzA2N1x1NEUwQlx1MzA2RVx1OEQ2NFx1NzFCMVx1MzBDMVx1MzBDM1x1MzBEN1x1MzA3RVx1MzA2N1x1OTAwMVx1MzA2M1x1MzA2Nlx1NTFCN1x1MzA4NFx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gIH0pLFxuXG4gIC8vIEUwODogU3RhY2tlZCBUd28gR2VtcyBBYm92ZSBEcmFpbmVkIEhhemFyZCAoNCBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnZTA4X3N0YWNrZWRfZ2Vtc19kcmFpbicsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdtdWx0aV9nZW1fc2VxdWVuY2UnLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19nZW0xJywgeDogMC4zNiwgeTogMC4xMywgdzogMC4yNSwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtMicsIHg6IDAuMzYsIHk6IDAuMzcsIHc6IDAuMjUsIGg6IDAuMTMsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZCcsIHg6IDAuMzYsIHk6IDAuNjIsIHc6IDAuMjcsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC43OCwgeTogMC44MCwgdzogMC4yMiwgaDogMC4xNSwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjM2LCB5OiAwLjg3LCB3OiAwLjMwLCBoOiAwLjE0LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0xJywgdG86ICdjX2dlbTInLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2dlbTInLCB0bzogJ2NfbWlkJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19taWQnLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX21pZCcsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDQnLCBwcmlvcml0eTogMCB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAnbGVmdCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTE6IFsnZ2VtJ10sXG4gICAgICBjX2dlbTI6IFsnZ2VtJ10sXG4gICAgICBjX21pZDogWydib21iJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTRFMEJcdTMwNkVcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTg0M0RcdTMwNjhcdTMwNTdcdTMwNjZcdTMwNEJcdTMwODlcdTMwMDFcdTdFMjZcdTMwNkJcdTRFMjZcdTMwOTNcdTMwNjAyXHUzMDY0XHUzMDZFXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDkyXHU5ODA2XHUzMDZCXHU4RUUyXHU5MDAxXHUzMDU3XHUzMDg4XHUzMDQ2XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX01VTFRJX0dFTSxcbiAgfSksXG5cbiAgLy8gRTA5OiBLZXkgVGhyb3VnaCBEcmFpbmVkIE1pZC1DaGFtYmVyICg0IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdlMDlfa2V5X2RyYWluX21pZCcsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdrZXlfdGhlbl9kcmFpbicsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuMjQsIHk6IDAuMjAsIHc6IDAuMjQsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuNjYsIHk6IDAuMTQsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZCcsIHg6IDAuNjYsIHk6IDAuNDQsIHc6IDAuMjUsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC44NCwgeTogMC43NCwgdzogMC4yMCwgaDogMC4xNSwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5aG9sZScsIHg6IDAuNTQsIHk6IDAuNzYsIHc6IDAuMjIsIGg6IDAuMTUsIHJvbGU6ICdrZXlob2xlJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjI0LCB5OiAwLjgyLCB3OiAwLjI2LCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19rZXknLCB0bzogJ2NfbWlkJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19taWQnLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX21pZCcsIHRvOiAnY19rZXlob2xlJywgcGluSWQ6ICdwMycsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNCcsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAnbGVmdCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfa2V5OiBbJ2tleSddLFxuICAgICAgY19taWQ6IFsnYm9tYiddLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX2tleWhvbGU6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1MzBEMFx1MzBCMFx1MzA5Mlx1OTY5NFx1OTZFMlx1MzBCNFx1MzBERlx1N0JCMVx1MzA3OFx1NjM2OFx1MzA2Nlx1MzA2Nlx1MzA0Qlx1MzA4OVx1MzAwMVx1MzBBMlx1MzBBRlx1MzBCQlx1MzBCOVx1MzBBRFx1MzBGQ1x1MzA5Mlx1OEE4RFx1OEEzQ1x1MzBERFx1MzBGQ1x1MzBDOFx1MzA3OFx1ODQzRFx1MzA2OFx1MzA1N1x1MzA2Nlx1MzBFRFx1MzBDM1x1MzBBRlx1ODlFM1x1OTY2NFx1MzA1N1x1MzA4OFx1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9LRVksXG4gIH0pLFxuXG4gIC8vIEUxMDogTGlua2VkIFR3aW4gR2VtcyB3aXRoIE1pZCBCb21iICg0IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdlMTBfbGlua2VkX3R3aW5fZ2VtcycsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdsaW5rZWRfaGF6YXJkX2NsZWFyJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtMScsIHg6IDAuMjIsIHk6IDAuMTYsIHc6IDAuMjIsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbTInLCB4OiAwLjYyLCB5OiAwLjE2LCB3OiAwLjIyLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19taWQnLCB4OiAwLjU2LCB5OiAwLjQ5LCB3OiAwLjI1LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuODQsIHk6IDAuODAsIHc6IDAuMjAsIGg6IDAuMTUsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40NCwgeTogMC44MywgdzogMC4zMCwgaDogMC4xNiwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfZ2VtMicsIHRvOiAnY19taWQnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX21pZCcsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNCcsIHByaW9yaXR5OiAwIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAncmlnaHQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAnbGVmdCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTE6IFsnZ2VtJ10sXG4gICAgICBjX2dlbTI6IFsnZ2VtJ10sXG4gICAgICBjX21pZDogWydib21iJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwQzdcdTMwRkNcdTMwQkZcdTMwNkVcdTkwMjNcdTUyRDVcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwOTJcdTk1OEJcdTMwNEZcdTUyNERcdTMwNkJcdTMwMDFcdTRFMkRcdTU5MkVcdTMwNkVcdThENjRcdTMwNDRcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTg0M0RcdTMwNjhcdTMwNTdcdTMwNjZcdTMwNEFcdTMwNTNcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfTElOSyxcbiAgfSksXG5cbiAgLy8gRTExOiBTcGluZSBCeXBhc3Mgd2l0aCBTaWRlIENvb2xpbmcgJiBUcmFwcGVkIEJvbWIgKDUgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2UxMV9zcGluZV9jb29sX2J5cGFzcycsXG4gICAgZGlmZmljdWx0eTogJ2Vhc3knLFxuICAgIG9wZW5pbmdSb2xlOiAnY29vbF9sYXZhJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdieXBhc3NfZGV0b3VyJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC41MCwgeTogMC4xMywgdzogMC4yNCwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjE5LCB5OiAwLjM2LCB3OiAwLjIxLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfbWlkJywgeDogMC41MCwgeTogMC4zOCwgdzogMC4yNCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2JvbWInLCB4OiAwLjgxLCB5OiAwLjQyLCB3OiAwLjIxLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNTAsIHk6IDAuNjQsIHc6IDAuMjgsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41MCwgeTogMC44OCwgdzogMC4zMCwgaDogMC4xMywgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX21pZCcsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbGF2YScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDUnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdyaWdodCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfbWlkOiBbXSxcbiAgICAgIGNfYm9tYjogWydib21iJ10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1NkEyQVx1MzA2RVx1MzBEMFx1MzBCMFx1MzA2Rlx1OTU4OVx1MzA1OFx1OEZCQ1x1MzA4MVx1MzA1Rlx1MzA3RVx1MzA3RVx1ODlFNlx1MzA4OVx1MzA1QVx1MzAwMVx1NTFCN1x1NTM3NFx1MzBEMVx1MzBFQlx1MzBCOVx1MzA2N1x1NEUwQlx1MzA2RVx1OEQ2NFx1NzFCMVx1MzBDMVx1MzBDM1x1MzBEN1x1MzA5Mlx1NTFCN1x1MzA4NFx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9CWVBBU1MsXG4gIH0pLFxuXG4gIC8vIEUxMjogQ29tYmluZWQgQm9tYiBEcmFpbiArIFdhdGVyIENvb2xpbmcgKDUgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2UxMl9kcmFpbl9hbmRfY29vbF81JyxcbiAgICBkaWZmaWN1bHR5OiAnZWFzeScsXG4gICAgb3BlbmluZ1JvbGU6ICdkcmFpbl9oYXphcmQnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2RyYWluX3RoZW5fY29vbCcsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNTAsIHk6IDAuMTMsIHc6IDAuMjQsIGg6IDAuMTMsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC4yMCwgeTogMC4zNiwgdzogMC4yMSwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZCcsIHg6IDAuNTYsIHk6IDAuMzksIHc6IDAuMjUsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjM2LCB5OiAwLjYzLCB3OiAwLjI2LCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuODAsIHk6IDAuNjgsIHc6IDAuMjEsIGg6IDAuMTQsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40NCwgeTogMC44OCwgdzogMC4zMCwgaDogMC4xMywgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX21pZCcsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2RyYWluJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMycgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY19taWQnLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDQnLCBwcmlvcml0eTogMCB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A1JyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAnbGVmdCcpLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfbWlkOiBbJ2JvbWInXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTYzNjhcdTMwNjZcdTMwNjZcdTMwMDFcdTRFMEJcdTMwNkVcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwOTJcdTUxQjdcdTUzNzRcdTMwNTdcdTMwNjZcdTMwNEJcdTMwODlcdTMwQzdcdTMwRkNcdTMwQkZcdTMwOTJcdThFRTJcdTkwMDFcdTMwNTdcdTMwODhcdTMwNDZcdTMwMDInLFxuICB9KSxcbl07XG5cbi8qKlxuICogMTIgc3RydWN0dXJhbGx5IGFuZCBzb2x1dGlvbmFsbHkgZGlzdGluY3QgTk9STUFMIGFyY2hldHlwZXMgKDQtNiBwaW5zKS5cbiAqL1xuZXhwb3J0IGNvbnN0IE5PUk1BTF9BUkNIRVRZUEVTOiByZWFkb25seSAoKCkgPT4gQXJjaGV0eXBlQmx1ZXByaW50KVtdID0gW1xuICAvLyBOMDE6IExpbmtlZCBXYXRlciBTcGxpdCBpbnRvIER1YWwgTGF2YSBDaGFtYmVycyAoNiBwaW5zLCAyIGxpbmtlZCBwYWlycylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ24wMV93YXRlcl9zcGxpdF9kdWFsX2xhdmEnLFxuICAgIGRpZmZpY3VsdHk6ICdub3JtYWwnLFxuICAgIG9wZW5pbmdSb2xlOiAnbGlua2VkX3ByZXAnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2R1YWxfY29vbF9jYXNjYWRlJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtMScsIHg6IDAuMjEsIHk6IDAuMTQsIHc6IDAuMjEsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC41MCwgeTogMC4xNCwgdzogMC4yMSwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbTInLCB4OiAwLjc5LCB5OiAwLjE0LCB3OiAwLjIxLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19sYXZhMScsIHg6IDAuMjYsIHk6IDAuNTAsIHc6IDAuMjUsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEyJywgeDogMC43NCwgeTogMC41MCwgdzogMC4yNSwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjUwLCB5OiAwLjg0LCB3OiAwLjM0LCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sYXZhMScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YTInLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2dlbTEnLCB0bzogJ2NfbGF2YTEnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2dlbTInLCB0bzogJ2NfbGF2YTInLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2xhdmExJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScgfSxcbiAgICAgIHsgaWQ6ICdjaDYnLCBmcm9tOiAnY19sYXZhMicsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDYnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJywgdFBvczogMC41OCB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAncmlnaHQnLCB7IGxpbmtHcm91cDogJ0wxJywgdFBvczogMC41OCB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAnbGVmdCcsIHsgdFBvczogMC40NCB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnLCB7IHRQb3M6IDAuNDQgfSksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAncmlnaHQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW0xOiBbJ2dlbSddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19nZW0yOiBbJ2dlbSddLFxuICAgICAgY19sYXZhMTogWydsYXZhJ10sXG4gICAgICBjX2xhdmEyOiBbJ2xhdmEnXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTkwMjNcdTUyRDVcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwNjdcdTUxQjdcdTUzNzRcdTMwRDFcdTMwRUJcdTMwQjlcdTMwOTJcdTVERTZcdTUzRjNcdTU0MENcdTY2NDJcdTMwNkJcdTZENDFcdTMwNUJcdTMwNzBcdTMwMDEyXHU3Qjg3XHU2MjQwXHUzMDZFXHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3XHUzMDkyXHU0RTAwXHU1RUE2XHUzMDZCXHU1MUI3XHUzMDg0XHUzMDVCXHUzMDhCXHUzMDg4XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0xJTkssXG4gIH0pLFxuXG4gIC8vIE4wMjogS2V5IEFib3ZlIExhdmEgQ29vbGluZyAoNSBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnbjAyX2tleV9hYm92ZV9sYXZhJyxcbiAgICBkaWZmaWN1bHR5OiAnbm9ybWFsJyxcbiAgICBvcGVuaW5nUm9sZTogJ2Nvb2xfbGF2YScsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnY29vbF90aGVuX2tleScsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC4yMiwgeTogMC4xNCwgdzogMC4yMiwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuNTIsIHk6IDAuMTQsIHc6IDAuMjIsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuODAsIHk6IDAuMjIsIHc6IDAuMjEsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjM2LCB5OiAwLjQ3LCB3OiAwLjI2LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4zNiwgeTogMC44MiwgdzogMC4yNCwgaDogMC4xNSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuNzQsIHk6IDAuODIsIHc6IDAuMjgsIGg6IDAuMTYsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2tleScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2dlbScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDQnLCBsb2NrZWRCeUtleTogdHJ1ZSB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A1JyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnLCB7IHRQb3M6IDAuNTggfSksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfa2V5OiBbJ2tleSddLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwOTJcdTUxQjdcdTUzNzRcdTMwNTdcdTMwNjZcdTMwNEJcdTMwODlcdTMwQTJcdTMwQUZcdTMwQkJcdTMwQjlcdTMwQURcdTMwRkNcdTMwOTJcdThBOERcdThBM0NcdTMwRERcdTMwRkNcdTMwQzhcdTMwNzhcdTkwNEJcdTMwNzNcdTMwMDFcdTMwRURcdTMwQzNcdTMwQUZcdTU2REVcdThERUZcdTMwOTJcdTk1OEJcdTMwNTFcdTMwODhcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZLFxuICB9KSxcblxuICAvLyBOMDM6IExpbmtlZCBIYXphcmQgVHJhcCB3aXRoIFdhdGVyICYgRHJhaW4gKDUgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ24wM19saW5rZWRfaGF6YXJkX3RyYXAnLFxuICAgIGRpZmZpY3VsdHk6ICdub3JtYWwnLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdsaW5rZWRfaGF6YXJkX2NsZWFyJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC4yOCwgeTogMC4xNCwgdzogMC4yNCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfYm9tYicsIHg6IDAuNzQsIHk6IDAuMTQsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuMTgsIHk6IDAuNDYsIHc6IDAuMjAsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19taWQnLCB4OiAwLjQ4LCB5OiAwLjQ2LCB3OiAwLjI4LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuODIsIHk6IDAuNTYsIHc6IDAuMjAsIGg6IDAuMTUsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40OCwgeTogMC44MywgdzogMC4zMCwgaDogMC4xNiwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX21pZCcsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfYm9tYicsIHRvOiAnY19taWQnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX21pZCcsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScsIHRQb3M6IDAuNDQgfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX2JvbWI6IFsnYm9tYiddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19taWQ6IFsnbGF2YSddLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGdpbW1pY2tIaW50OiAnXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDY4XHUzMEQwXHUzMEIwXHUzMDZFXHUzMEI3XHUzMEUzXHUzMEMzXHUzMEJGXHUzMEZDXHUzMDRDXHU5MDIzXHU1MkQ1XHUzMDU3XHUzMDY2XHUzMDQ0XHUzMDhCXHUzMDg4XHUzMDAyXHU1MTQ4XHUzMDZCXHUzMEQwXHUzMEIwXHU5Njk0XHU5NkUyXHUzMDY4XHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3XHU1MUI3XHU1Mzc0XHUzMDkyXHU2RTA4XHUzMDdFXHUzMDVCXHUzMDg4XHUzMDQ2XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0xJTkssXG4gIH0pLFxuXG4gIC8vIE4wNDogVHdpbiBHZW0gS2V5IFZhdWx0ICg1IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICduMDRfdHdpbl9nZW1fa2V5X3ZhdWx0JyxcbiAgICBkaWZmaWN1bHR5OiAnbm9ybWFsJyxcbiAgICBvcGVuaW5nUm9sZTogJ3VubG9ja19rZXknLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ211bHRpX2dlbV9zZXF1ZW5jZScsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjIyLCB5OiAwLjE0LCB3OiAwLjIyLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19rZXknLCB4OiAwLjUyLCB5OiAwLjE0LCB3OiAwLjIyLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC44MCwgeTogMC4xNCwgdzogMC4yMSwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbWlkJywgeDogMC41MiwgeTogMC40NiwgdzogMC4yNiwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjgyLCB5OiAwLjU4LCB3OiAwLjIwLCBoOiAwLjE0LCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4yNCwgeTogMC42MiwgdzogMC4yMiwgaDogMC4xNCwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuNTIsIHk6IDAuODYsIHc6IDAuMzIsIGg6IDAuMTUsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX2tleScsIHRvOiAnY19rZXlob2xlJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19nZW0xJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwMicsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfZ2VtMicsIHRvOiAnY19taWQnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX21pZCcsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbWlkJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScsIHByaW9yaXR5OiAwIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnLCB7IHRQb3M6IDAuNTUgfSksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnLCB7IHRQb3M6IDAuMzggfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ3JpZ2h0JyksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfZ2VtMTogWydnZW0nXSxcbiAgICAgIGNfa2V5OiBbJ2tleSddLFxuICAgICAgY19nZW0yOiBbJ2dlbSddLFxuICAgICAgY19taWQ6IFsnYm9tYiddLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX2tleWhvbGU6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1MzBBMlx1MzBBRlx1MzBCQlx1MzBCOVx1MzBBRFx1MzBGQ1x1MzA2N1x1OEE4RFx1OEEzQ1x1ODlFM1x1OTY2NFx1MzA1N1x1MzAwMVx1MzBEMFx1MzBCMFx1MzA5Mlx1OTY5NFx1OTZFMlx1MzBCNFx1MzBERlx1N0JCMVx1MzA3OFx1NjM2OFx1MzA2Nlx1MzA2NjJcdTMwNjRcdTMwNkVcdTMwQzdcdTMwRkNcdTMwQkZcdTMwOTJTU0RcdTMwNzhcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZLFxuICB9KSxcblxuICAvLyBOMDU6IEJ5cGFzcyBBcm91bmQgTGlua2VkIEJvbWIgVHJhcCAoNSBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnbjA1X2J5cGFzc19saW5rZWRfYm9tYicsXG4gICAgZGlmZmljdWx0eTogJ25vcm1hbCcsXG4gICAgb3BlbmluZ1JvbGU6ICdieXBhc3Nfb3BlbicsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnYnlwYXNzX2RldG91cicsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNTAsIHk6IDAuMTMsIHc6IDAuMjQsIGg6IDAuMTMsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC4yMCwgeTogMC4yOCwgdzogMC4yMCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX3NhZmUnLCB4OiAwLjI0LCB5OiAwLjU4LCB3OiAwLjI0LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY190cmFwJywgeDogMC43NiwgeTogMC40NCwgdzogMC4yMywgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41MCwgeTogMC44NSwgdzogMC4zMiwgaDogMC4xNSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2Nfc2FmZScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX3NhZmUnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX3NhZmUnLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2dlbScsIHRvOiAnY190cmFwJywgcGluSWQ6ICdwNCcgfSxcbiAgICAgIHsgaWQ6ICdjaDUnLCBmcm9tOiAnY190cmFwJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX3NhZmU6IFsnbGF2YSddLFxuICAgICAgY190cmFwOiBbJ2JvbWInXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdThGRDFcdTkwNTNcdTMwNkVcdTU2REVcdThERUZcdTMwNkZcdTMwRDBcdTMwQjBcdTMwNjhcdTkwMjNcdTUyRDVcdTMwNTlcdTMwOEJcdTdGNjBcdTMwNjBcdTMwODhcdTMwMDJcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwOTJcdTUxQjdcdTUzNzRcdTMwNTdcdTMwNjZcdTVCODlcdTUxNjhcdTMwRUJcdTMwRkNcdTMwQzhcdTMwOTJcdTkwMUFcdTMwOERcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfQllQQVNTLFxuICB9KSxcblxuICAvLyBOMDY6IExpbmtlZCBHZW0tRmlyc3QgT3BlbmluZyAoNSBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnbjA2X2dlbV9maXJzdF9saW5rJyxcbiAgICBkaWZmaWN1bHR5OiAnbm9ybWFsJyxcbiAgICBvcGVuaW5nUm9sZTogJ2RlbGl2ZXJfZ2VtJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdnZW1fZmlyc3RfdGhlbl9jbGVhcicsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjI0LCB5OiAwLjE2LCB3OiAwLjIzLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuNTQsIHk6IDAuMTYsIHc6IDAuMjIsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC44MCwgeTogMC4xNiwgdzogMC4yMSwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNjgsIHk6IDAuNTAsIHc6IDAuMjYsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40NCwgeTogMC44NCwgdzogMC4zNCwgaDogMC4xNiwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfZ2VtMicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMycgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNCcgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScgfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JyksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfZ2VtMTogWydnZW0nXSxcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfZ2VtMjogWydnZW0nXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGdpbW1pY2tIaW50OiAnXHU3MjQ3XHU2NUI5XHUzMDZFXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDkyXHU1MTQ4XHUzMDZCXHU0RkREXHU1QjU4XHUzMDU5XHUzMDhCXHUzMDY4XHU5MDIzXHU1MkQ1XHUzMDU3XHUzMDY2XHU1MUI3XHU1Mzc0XHUzMEQxXHUzMEVCXHUzMEI5XHUzMDRDXHU2RDQxXHUzMDhDXHUzMDAxXHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3XHUzMDkyXHU1MUI3XHUzMDg0XHUzMDU3XHUzMDY2XHUzMDRGXHUzMDhDXHUzMDhCXHUzMDg4XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0xJTkssXG4gIH0pLFxuXG4gIC8vIE4wNzogRG91YmxlIFZlcnRpY2FsIExhdmEgQ2FzY2FkZSAoNiBwaW5zKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnbjA3X2RvdWJsZV9sYXZhX2Nhc2NhZGUnLFxuICAgIGRpZmZpY3VsdHk6ICdub3JtYWwnLFxuICAgIG9wZW5pbmdSb2xlOiAnY29vbF9sYXZhJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdkdWFsX2Nvb2xfY2FzY2FkZScsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX3cxJywgeDogMC4yMSwgeTogMC4xMiwgdzogMC4yMSwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNTEsIHk6IDAuMTIsIHc6IDAuMjIsIGg6IDAuMTMsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3cyJywgeDogMC44MCwgeTogMC4xMiwgdzogMC4yMSwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2wxJywgeDogMC4zNiwgeTogMC4zOSwgdzogMC4yNiwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfbDInLCB4OiAwLjYyLCB5OiAwLjYzLCB3OiAwLjI2LCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuMTksIHk6IDAuNzIsIHc6IDAuMjAsIGg6IDAuMTQsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41OCwgeTogMC44OCwgdzogMC4zMCwgaDogMC4xMywgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfdzEnLCB0bzogJ2NfbDEnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2dlbScsIHRvOiAnY19sMScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbDEnLCB0bzogJ2NfbDInLCBwaW5JZDogJ3AzJywgcHJpb3JpdHk6IDAgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY193MicsIHRvOiAnY19sMicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbDEnLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2wyJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNicgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A2JywgWydjaDYnXSwgJ2xlZnQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY193MTogWyd3YXRlciddLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX3cyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2wxOiBbJ2xhdmEnXSxcbiAgICAgIGNfbDI6IFsnbGF2YSddLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGdpbW1pY2tIaW50OiAnXHU0RTBBXHU0RTBCMlx1N0I4N1x1NjI0MFx1MzA2RVx1OEQ2NFx1NzFCMVx1MzBDMVx1MzBDM1x1MzBEN1x1MzA5Mlx1MzA1RFx1MzA4Q1x1MzA1RVx1MzA4Q1x1MzA2RVx1NTFCN1x1NTM3NFx1MzBEMVx1MzBFQlx1MzBCOVx1MzA2N1x1NTFCN1x1MzA4NFx1MzA1N1x1MzA2Nlx1MzA0Qlx1MzA4OVx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5Mlx1OTAwMVx1MzA4RFx1MzA0Nlx1MzAwMicsXG4gIH0pLFxuXG4gIC8vIE4wODogS2V5ICYgTGlua2VkIENvb2xpbmcgQnJpZGdlICg1IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICduMDhfa2V5X2xpbmtlZF9icmlkZ2UnLFxuICAgIGRpZmZpY3VsdHk6ICdub3JtYWwnLFxuICAgIG9wZW5pbmdSb2xlOiAndW5sb2NrX2tleScsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAna2V5X3VubG9ja19yb3V0ZScsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuMjIsIHk6IDAuMTQsIHc6IDAuMjEsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC41MiwgeTogMC4xNCwgdzogMC4yMSwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuODAsIHk6IDAuMTQsIHc6IDAuMjEsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2tleWhvbGUnLCB4OiAwLjIyLCB5OiAwLjUwLCB3OiAwLjIyLCBoOiAwLjE1LCByb2xlOiAna2V5aG9sZScsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjY0LCB5OiAwLjQ5LCB3OiAwLjI2LCBoOiAwLjE1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuNTQsIHk6IDAuODQsIHc6IDAuMzIsIGg6IDAuMTUsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX2tleScsIHRvOiAnY19rZXlob2xlJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbGF2YScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDQnLCBsb2NrZWRCeUtleTogdHJ1ZSB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScgfSksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfa2V5aG9sZTogW10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1MzBBRFx1MzBGQ1x1MzA2OFx1NTFCN1x1NTM3NFx1MzBEMVx1MzBFQlx1MzBCOVx1MzA2RVx1OTAyM1x1NTJENVx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA5Mlx1NTE0OFx1MzA2Qlx1OTU4Qlx1MzA1MVx1MzA3MFx1MzAwMVx1OEE4RFx1OEEzQ1x1ODlFM1x1OTY2NFx1MzA2OFx1NTFCN1x1NTM3NFx1MzA0Q1x1NEUwMFx1NkMxN1x1MzA2Qlx1NUI4Q1x1NEU4Nlx1MzA1OVx1MzA4Qlx1MzA4OFx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9LRVlfTElOSyxcbiAgfSksXG5cbiAgLy8gTjA5OiBaaWd6YWcgRHJhaW4gJiBDb29sIENvcnJpZG9yICg1IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICduMDlfemlnemFnX2RyYWluX2Nvb2wnLFxuICAgIGRpZmZpY3VsdHk6ICdub3JtYWwnLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdkcmFpbl90aGVuX2Nvb2wnLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjc2LCB5OiAwLjEzLCB3OiAwLjIzLCBoOiAwLjEzLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuMjIsIHk6IDAuMTYsIHc6IDAuMjIsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19taWQxJywgeDogMC43MiwgeTogMC4zOSwgdzogMC4yNCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjUwLCB5OiAwLjYyLCB3OiAwLjIwLCBoOiAwLjE0LCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19taWQyJywgeDogMC4yNCwgeTogMC41OCwgdzogMC4yNCwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjM2LCB5OiAwLjg3LCB3OiAwLjMwLCBoOiAwLjE0LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbWlkMScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfbWlkMScsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbWlkMScsIHRvOiAnY19taWQyJywgcGluSWQ6ICdwMycsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbWlkMicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbWlkMicsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDUnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjU1IH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JywgeyB0UG9zOiAwLjM1IH0pLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ2xlZnQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX21pZDE6IFsnYm9tYiddLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX21pZDI6IFsnbGF2YSddLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1MzBEMFx1MzBCMFx1MzA5Mlx1NEUyRFx1NTkyRVx1MzA2RVx1OTY5NFx1OTZFMlx1MzBCNFx1MzBERlx1N0JCMVx1MzA3OFx1ODQzRFx1MzA2OFx1MzA1N1x1MzAwMVx1OEQ2NFx1NzFCMVx1MzBDMVx1MzBDM1x1MzBEN1x1MzA5Mlx1NTFCN1x1NTM3NFx1MzA1N1x1MzA2Nlx1MzA0Qlx1MzA4OVx1MzBCOFx1MzBCMFx1MzBCNlx1MzBCMFx1MzA2Qlx1OEVFMlx1OTAwMVx1MzA1N1x1MzA4OFx1MzA0Nlx1MzAwMicsXG4gIH0pLFxuXG4gIC8vIE4xMDogS2V5LVVubG9ja2VkIFNhZmUgRGV0b3VyIEFyb3VuZCBVbmNvb2xhYmxlIExhdmEgKDUgcGlucylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ24xMF9rZXlfZGV0b3VyX2J5cGFzcycsXG4gICAgZGlmZmljdWx0eTogJ25vcm1hbCcsXG4gICAgb3BlbmluZ1JvbGU6ICd1bmxvY2tfa2V5JyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdieXBhc3NfZGV0b3VyJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC41MCwgeTogMC4xNCwgdzogMC4yNCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5JywgeDogMC4yMCwgeTogMC4xNiwgdzogMC4yMCwgaDogMC4xNCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5aG9sZScsIHg6IDAuMjAsIHk6IDAuNTIsIHc6IDAuMjAsIGg6IDAuMTUsIHJvbGU6ICdrZXlob2xlJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfZGV0b3VyJywgeDogMC40NiwgeTogMC41MCwgdzogMC4yMiwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuODAsIHk6IDAuNTAsIHc6IDAuMjIsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41NCwgeTogMC44NSwgdzogMC4zMiwgaDogMC4xNSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfa2V5JywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2dlbScsIHRvOiAnY19kZXRvdXInLCBwaW5JZDogJ3AyJywgbG9ja2VkQnlLZXk6IHRydWUsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfZGV0b3VyJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwMycgfSxcbiAgICAgIHsgaWQ6ICdjaDQnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbGF2YScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDUnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ3JpZ2h0JyksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX2tleWhvbGU6IFtdLFxuICAgICAgY19kZXRvdXI6IFtdLFxuICAgICAgY19sYXZhOiBbJ2xhdmEnXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwNTNcdTMwNkVcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwNkZcdTUxQjdcdTMwODRcdTMwNUJcdTMwNkFcdTMwNDRcdTMwODhcdTMwMDJcdTMwQTJcdTMwQUZcdTMwQkJcdTMwQjlcdTMwQURcdTMwRkNcdTMwNjdcdTRFMkRcdTU5MkVcdTMwNkVcdTVCODlcdTUxNjhcdTMwNkFcdThGQzJcdTU2REVcdTU2REVcdThERUZcdTMwOTJcdTk1OEJcdTMwNTFcdTMwODhcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZLFxuICB9KSxcblxuICAvLyBOMTE6IFgtQ3Jvc3NpbmcgR2xhc3MgQ2h1dGVzIFZhdWx0ICg1IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICduMTFfY3Jvc3NfY2h1dGVzX3ZhdWx0JyxcbiAgICBkaWZmaWN1bHR5OiAnbm9ybWFsJyxcbiAgICBvcGVuaW5nUm9sZTogJ2Nvb2xfbGF2YScsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnY29vbF90aGVuX2RlbGl2ZXInLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuMjQsIHk6IDAuMTQsIHc6IDAuMjMsIGg6IDAuMTQsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjc2LCB5OiAwLjE0LCB3OiAwLjIzLCBoOiAwLjE0LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19taWRfbCcsIHg6IDAuMjQsIHk6IDAuNTAsIHc6IDAuMjQsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZF9yJywgeDogMC43NiwgeTogMC41MCwgdzogMC4yNCwgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjUwLCB5OiAwLjg0LCB3OiAwLjMyLCBoOiAwLjE2LCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX21pZF9sJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19taWRfbCcsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX21pZF9sJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNScgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgdFBvczogMC4zMCB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAncmlnaHQnLCB7IHRQb3M6IDAuMzAgfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnLCB7IHRQb3M6IDAuNTAgfSksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ2xlZnQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX21pZF9sOiBbJ2JvbWInXSxcbiAgICAgIGNfbWlkX3I6IFsnbGF2YSddLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBnaW1taWNrSGludDogJ1x1NEVBNFx1NURFRVx1MzA1OVx1MzA4Qlx1OEVFMlx1OTAwMVx1NTZERVx1OERFRlx1MzA2Qlx1NkNFOFx1NzZFRVx1MzAwMlx1NTE0OFx1MzA2Qlx1NTFCN1x1NTM3NFx1MzBEMVx1MzBFQlx1MzBCOVx1MzA5Mlx1OTAwMVx1MzA4QVx1MzAwMVx1MzBEMFx1MzBCMFx1MzA5Mlx1OTA3Rlx1MzA1MVx1MzA2Nlx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5Mlx1NUMwRVx1MzA1M1x1MzA0Nlx1MzAwMicsXG4gIH0pLFxuXG4gIC8vIE4xMjogTGlua2VkIFdhdGVyK0tleSBBZnRlciBCb21iIERyYWluICg2IHBpbnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICduMTJfbGlua2VkX3dhdGVyX2tleV9kcmFpbicsXG4gICAgZGlmZmljdWx0eTogJ25vcm1hbCcsXG4gICAgb3BlbmluZ1JvbGU6ICdkcmFpbl9oYXphcmQnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2xpbmtlZF9zeW5jJyxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjIyLCB5OiAwLjEzLCB3OiAwLjIxLCBoOiAwLjEzLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC41MiwgeTogMC4xMywgdzogMC4yMSwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5JywgeDogMC44MCwgeTogMC4xMywgdzogMC4yMSwgaDogMC4xMywgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuMzAsIHk6IDAuNDUsIHc6IDAuMjQsIGg6IDAuMTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZF9yJywgeDogMC42OCwgeTogMC40NSwgdzogMC4yMywgaDogMC4xNSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjg2LCB5OiAwLjc2LCB3OiAwLjE4LCBoOiAwLjE0LCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC42MCwgeTogMC44MiwgdzogMC4yMCwgaDogMC4xNCwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuMjgsIHk6IDAuODQsIHc6IDAuMjcsIGg6IDAuMTUsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2tleScsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX21pZF9yJywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3A0JywgcHJpb3JpdHk6IDAgfSxcbiAgICAgIHsgaWQ6ICdjaDUnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDUnIH0sXG4gICAgICB7IGlkOiAnY2g2JywgZnJvbTogJ2NfbGF2YScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDYnLCBsb2NrZWRCeUtleTogdHJ1ZSB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScgfSksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JywgeyBsaW5rR3JvdXA6ICdMMScgfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnLCB7IHRQb3M6IDAuNDIgfSksXG4gICAgICBwaW4oJ3A2JywgWydjaDYnXSwgJ2xlZnQnKSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX2tleTogWydrZXknXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX21pZF9yOiBbJ2JvbWInXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTYzNjhcdTMwNjZcdTMwNjZcdTMwNEJcdTMwODlcdTUxQjdcdTUzNzRcdTMwRDFcdTMwRUJcdTMwQjlcdTMwNjhcdTMwQURcdTMwRkNcdTMwNkVcdTkwMjNcdTUyRDVcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwOTJcdTk1OEJcdTMwNTFcdTMwNzBcdTZFOTZcdTUwOTlcdTVCOENcdTRFODZcdTMwNjBcdTMwODhcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZX0xJTkssXG4gIH0pLFxuXTtcblxuLyoqXG4gKiAxMiBzdHJ1Y3R1cmFsbHkgYW5kIHNvbHV0aW9uYWxseSBkaXN0aW5jdCBMQVJHRSBtdWx0aS10aWVyIEhBUkQgYXJjaGV0eXBlcyAoNy05IHBpbnMsIDQtNSB0aWVycylcbiAqIHdpdGggbWFuZGF0b3J5IG1vdmluZyBwYXRyb2wgYmxvY2tlciBzbG90cy5cbiAqL1xuZXhwb3J0IGNvbnN0IEhBUkRfQVJDSEVUWVBFUzogcmVhZG9ubHkgKCgpID0+IEFyY2hldHlwZUJsdWVwcmludClbXSA9IFtcbiAgLy8gSDAxOiBHcmFuZCBUd2luLUxpbmsgUmVsYXkgVmF1bHQgKDggcGlucywgNCB0aWVycywgMiBnZW1zLCBib21iICsgbGF2YSArIHdhdGVyICsgbGlua2VkIHBhaXIpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdoMDFfZ3JhbmRfdHdpbl9saW5rJyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdkcmFpbl9oYXphcmQnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2xpbmtlZF9oYXphcmRfY2xlYXInLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjE5LCB5OiAwLjA5LCB3OiAwLjIwLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuNTAsIHk6IDAuMDksIHc6IDAuMjAsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19ib21iJywgeDogMC44MSwgeTogMC4wOSwgdzogMC4yMCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjMwLCB5OiAwLjM0LCB3OiAwLjI0LCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC43MiwgeTogMC4zNCwgdzogMC4yMiwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfcmVsYXknLCB4OiAwLjQ2LCB5OiAwLjYxLCB3OiAwLjI2LCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuODQsIHk6IDAuNjEsIHc6IDAuMTgsIGg6IDAuMTEsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40NiwgeTogMC45MSwgdzogMC4zMCwgaDogMC4xMSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19ib21iJywgdG86ICdjX2dlbTInLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2dlbTInLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A2JyB9LFxuICAgICAgeyBpZDogJ2NoNycsIGZyb206ICdjX3JlbGF5JywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNycgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScsIHRQb3M6IDAuNDQgfSksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnLCB7IHRQb3M6IDAuNTAgfSksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDcnLCBbJ2NoNyddLCAnbGVmdCcsIHsgdFBvczogMC4yNiB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW0xOiBbJ2dlbSddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19ib21iOiBbJ2JvbWInXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX2dlbTI6IFsnZ2VtJ10sXG4gICAgICBjX3JlbGF5OiBbXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIxIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHU5MDIzXHU1MkQ1XHUzMEI3XHUzMEUzXHUzMEMzXHUzMEJGXHUzMEZDXHUzMDZFXHU1MjREXHUzMDZCXHUzMEQwXHUzMEIwXHU5Njk0XHU5NkUyXHUzMDY4XHU1MUI3XHU1Mzc0XHUzMDkyXHU2RTA4XHUzMDdFXHUzMDVCXHUzMDAxXHUzMDRBXHU5MEFBXHU5QjU0XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHU3QUVGXHUzMDZCXHU1QkM0XHUzMDYzXHUzMDVGXHU5Njk5XHUzMDZCXHU2NzAwXHU3RDQyXHUzMEI3XHUzMEUzXHUzMEMzXHUzMEJGXHUzMEZDXHUzMDkyXHU5NThCXHUzMDUzXHUzMDQ2XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0xJTkssXG4gIH0pLFxuXG4gIC8vIEgwMjogRG91YmxlIExhdmEgS2V5IFJlbGF5IFZhdWx0ICg4IHBpbnMsIDQgdGllcnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdoMDJfZG91YmxlX2xhdmFfa2V5X3ZhdWx0JyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdjb29sX2xhdmEnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2Nvb2xfdGhlbl9rZXknLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX3cxJywgeDogMC4xOSwgeTogMC4wOSwgdzogMC4yMCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuNDgsIHk6IDAuMDksIHc6IDAuMjAsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3cyJywgeDogMC44MCwgeTogMC4wOSwgdzogMC4yMCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2wxJywgeDogMC4yOCwgeTogMC4zNCwgdzogMC4yMywgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC42MCwgeTogMC4zMCwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbDInLCB4OiAwLjc1LCB5OiAwLjUwLCB3OiAwLjIzLCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4yMCwgeTogMC42NiwgdzogMC4yMCwgaDogMC4xMSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19yZWxheScsIHg6IDAuNTYsIHk6IDAuNjQsIHc6IDAuMjMsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41NiwgeTogMC45MSwgdzogMC4yOCwgaDogMC4xMSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfdzEnLCB0bzogJ2NfbDEnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX2tleScsIHRvOiAnY19sMScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbDEnLCB0bzogJ2Nfa2V5aG9sZScsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfdzInLCB0bzogJ2NfbDInLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2dlbScsIHRvOiAnY19sMicsIHBpbklkOiAncDUnIH0sXG4gICAgICB7IGlkOiAnY2g2JywgZnJvbTogJ2NfbDInLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A2JyB9LFxuICAgICAgeyBpZDogJ2NoNycsIGZyb206ICdjX3JlbGF5JywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNycsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAncmlnaHQnLCB7IHRQb3M6IDAuNDIgfSksXG4gICAgICBwaW4oJ3AzJywgWydjaDMnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAnbGVmdCcsIHsgdFBvczogMC41NCB9KSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDcnLCBbJ2NoNyddLCAncmlnaHQnLCB7IHRQb3M6IDAuMjYgfSksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfdzE6IFsnd2F0ZXInXSxcbiAgICAgIGNfa2V5OiBbJ2tleSddLFxuICAgICAgY193MjogWyd3YXRlciddLFxuICAgICAgY19sMTogWydsYXZhJ10sXG4gICAgICBjX2dlbTogWydnZW0nXSxcbiAgICAgIGNfbDI6IFsnbGF2YSddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIxIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnMlx1N0I4N1x1NjI0MFx1MzA2RVx1OEQ2NFx1NzFCMVx1MzBDMVx1MzBDM1x1MzBEN1x1MzA5Mlx1NTFCN1x1NTM3NFx1MzA1N1x1MzA2Nlx1OEE4RFx1OEEzQ1x1MzA5Mlx1ODlFM1x1OTY2NFx1MzA1N1x1MzAwMVx1MzA0QVx1OTBBQVx1OUI1NFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA2RVx1OTY5OVx1MzA5Mlx1ODk4Qlx1MzA2Nlx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5MlNTRFx1MzA3OFx1ODQzRFx1MzA2OFx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9LRVksXG4gIH0pLFxuXG4gIC8vIEgwMzogNS1UaWVyIExpbmtlZCBTeW1waG9ueSBUb3dlciAoOCBwaW5zLCA1IHRpZXJzKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnaDAzX2R1YWxfbGlua19zeW1waG9ueScsXG4gICAgZGlmZmljdWx0eTogJ2hhcmQnLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdsaW5rZWRfc3luYycsXG4gICAgaXNMYXJnZU1hcDogdHJ1ZSxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjIzLCB5OiAwLjA4LCB3OiAwLjIxLCBoOiAwLjA5NSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNzQsIHk6IDAuMDgsIHc6IDAuMjEsIGg6IDAuMDk1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19taWRfbCcsIHg6IDAuMjQsIHk6IDAuMjksIHc6IDAuMjMsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZF9yJywgeDogMC42NiwgeTogMC4yOSwgdzogMC4yMywgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfbG93JywgeDogMC41NCwgeTogMC41MCwgdzogMC4yNCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjg1LCB5OiAwLjU1LCB3OiAwLjE4LCBoOiAwLjEwLCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19yZWxheScsIHg6IDAuNTIsIHk6IDAuNjcsIHc6IDAuMjQsIGg6IDAuMDk1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuNTIsIHk6IDAuOTIsIHc6IDAuMzAsIGg6IDAuMTAsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX21pZF9sJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19taWRfbCcsIHRvOiAnY19sb3cnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2dlbScsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX21pZF9yJywgdG86ICdjX2xvdycsIHBpbklkOiAncDUnLCBwcmlvcml0eTogMCB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2xvdycsIHRvOiAnY19yZWxheScsIHBpbklkOiAncDYnIH0sXG4gICAgICB7IGlkOiAnY2g3JywgZnJvbTogJ2NfcmVsYXknLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A3JyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnLCB7IHRQb3M6IDAuNTIgfSksXG4gICAgICBwaW4oJ3A2JywgWydjaDYnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDcnLCBbJ2NoNyddLCAncmlnaHQnLCB7IHRQb3M6IDAuMjUgfSksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19taWRfbDogWydsYXZhJ10sXG4gICAgICBjX21pZF9yOiBbJ2JvbWInXSxcbiAgICAgIGNfbG93OiBbXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19yZWxheTogW10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGJsb2NrZXJTbG90czogW3sgY2h1dGVJZDogJ2NoNycsIHRQb3M6IDAuNzAsIHJhaWxIYWxmV2lkdGg6IDAuMjIgfV0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwRDBcdTMwQjBcdTk2OTRcdTk2RTJcdTMwNjhcdTUxQjdcdTUzNzRcdTVGOENcdTMwNkJcdTkwMjNcdTUyRDVcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwOTJcdTk1OEJcdTMwNERcdTMwMDFcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNENcdTkwN0ZcdTMwNTFcdTMwNUZcdTc3QUNcdTk1OTNcdTMwNkJcdTY3MDBcdTRFMEJcdTZCQjVcdTMwOTJcdTk1OEJcdTMwNTNcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfTElOSyxcbiAgfSksXG5cbiAgLy8gSDA0OiBUcmlwbGUgR2VtIE11bHRpLVRpZXIgVmF1bHQgKDggcGlucywgNCB0aWVycywgMyBnZW1zISlcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2gwNF90cmlwbGVfZ2VtX3ZhdWx0JyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdjb29sX2xhdmEnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ211bHRpX2dlbV9zZXF1ZW5jZScsXG4gICAgaXNMYXJnZU1hcDogdHJ1ZSxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2NfZ2VtMScsIHg6IDAuMTksIHk6IDAuMDgsIHc6IDAuMTksIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbTInLCB4OiAwLjUwLCB5OiAwLjA4LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19nZW0zJywgeDogMC44MSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjE2LCB5OiAwLjM1LCB3OiAwLjE4LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNTAsIHk6IDAuMzYsIHc6IDAuMjYsIGg6IDAuMTEsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2JvbWInLCB4OiAwLjg0LCB5OiAwLjM2LCB3OiAwLjE4LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfcmVsYXknLCB4OiAwLjUwLCB5OiAwLjYyLCB3OiAwLjI2LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19jaGVzdCcsIHg6IDAuNTAsIHk6IDAuOTEsIHc6IDAuMzIsIGg6IDAuMTEsIHJvbGU6ICdjaGVzdCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICBdLFxuICAgIGNodXRlczogW1xuICAgICAgeyBpZDogJ2NoMScsIGZyb206ICdjX2dlbTEnLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfZ2VtMicsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMicgfSxcbiAgICAgIHsgaWQ6ICdjaDMnLCBmcm9tOiAnY19nZW0zJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A2JyB9LFxuICAgICAgeyBpZDogJ2NoNycsIGZyb206ICdjX3JlbGF5JywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNycgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgdFBvczogMC4zOCB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAnbGVmdCcsIHsgdFBvczogMC42MCB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnLCB7IHRQb3M6IDAuMzggfSksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ2xlZnQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNycsIFsnY2g3J10sICdyaWdodCcsIHsgdFBvczogMC4yNiB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19nZW0xOiBbJ2dlbSddLFxuICAgICAgY19nZW0yOiBbJ2dlbSddLFxuICAgICAgY19nZW0zOiBbJ2dlbSddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19sYXZhOiBbJ2xhdmEnXSxcbiAgICAgIGNfYm9tYjogWydib21iJ10sXG4gICAgICBjX3JlbGF5OiBbXSxcbiAgICAgIGNfY2hlc3Q6IFtdLFxuICAgIH0sXG4gICAgYmxvY2tlclNsb3RzOiBbeyBjaHV0ZUlkOiAnY2g3JywgdFBvczogMC43MCwgcmFpbEhhbGZXaWR0aDogMC4yMiB9XSxcbiAgICBnaW1taWNrSGludDogJ1x1NkEyQVx1MzA2RVx1MzBEMFx1MzBCMFx1MzA5Mlx1OTU4OVx1MzA1OFx1OEZCQ1x1MzA4MVx1MzA1Rlx1MzA3RVx1MzA3RVx1NEUyRFx1NTkyRVx1MzA5Mlx1NTFCN1x1NTM3NFx1MzA1N1x1MzAwMTNcdTMwNjRcdTMwNkVcdTMwQzdcdTMwRkNcdTMwQkZcdTMwOTJcdTRFMkRcdTdEOTlcdTUzM0FcdTc1M0JcdTMwNkJcdTk2QzZcdTMwODFcdTMwNjZcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkVcdTk2OTlcdTMwNkJcdTkwMUFcdTMwNURcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfTVVMVElfR0VNLFxuICB9KSxcblxuICAvLyBIMDU6IEtleS1Cb21iIExpbmtlZCBTd2FwICsgTGF2YSBSZWxheSAoNyBwaW5zLCA0IHRpZXJzKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnaDA1X2tleV9ib21iX3N3YXAnLFxuICAgIGRpZmZpY3VsdHk6ICdoYXJkJyxcbiAgICBvcGVuaW5nUm9sZTogJ2RyYWluX2hhemFyZCcsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAna2V5X3RoZW5fZHJhaW4nLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuMjEsIHk6IDAuMDksIHc6IDAuMjAsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC41MCwgeTogMC4wOSwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2JvbWInLCB4OiAwLjc5LCB5OiAwLjA5LCB3OiAwLjIwLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5aG9sZScsIHg6IDAuMTgsIHk6IDAuMzgsIHc6IDAuMjAsIGg6IDAuMTEsIHJvbGU6ICdrZXlob2xlJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC41NiwgeTogMC4zNiwgdzogMC4yMSwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjg1LCB5OiAwLjM5LCB3OiAwLjE4LCBoOiAwLjExLCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19sYXZhJywgeDogMC41MCwgeTogMC42MiwgdzogMC4yNiwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjUwLCB5OiAwLjkxLCB3OiAwLjMwLCBoOiAwLjExLCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19rZXknLCB0bzogJ2Nfa2V5aG9sZScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfYm9tYicsIHRvOiAnY19nZW0nLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3AzJyB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2dlbScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwNScgfSxcbiAgICAgIHsgaWQ6ICdjaDYnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNicsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnLCB0UG9zOiAwLjQ1IH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdsZWZ0JywgeyB0UG9zOiAwLjQ2IH0pLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNicsIFsnY2g2J10sICdsZWZ0JywgeyB0UG9zOiAwLjI2IH0pLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2tleTogWydrZXknXSxcbiAgICAgIGNfd2F0ZXI6IFsnd2F0ZXInXSxcbiAgICAgIGNfYm9tYjogWydib21iJ10sXG4gICAgICBjX2tleWhvbGU6IFtdLFxuICAgICAgY19nZW06IFsnZ2VtJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGJsb2NrZXJTbG90czogW3sgY2h1dGVJZDogJ2NoNicsIHRQb3M6IDAuNzAsIHJhaWxIYWxmV2lkdGg6IDAuMjIgfV0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTUxNDhcdTMwNkJcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwNTdcdTMwNjZcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwOTJcdTUxQjdcdTUzNzRcdTMwNTdcdTMwMDFcdTkwMjNcdTUyRDVcdTMwQURcdTMwRkNcdTg5RTNcdTk2NjRcdTVGOENcdTMwNkZcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkVcdTk2OTlcdTMwOTJcdTcyRDlcdTMwNEFcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZX0xJTkssXG4gIH0pLFxuXG4gIC8vIEgwNjogT3V0ZXIgS2V5IEJ5cGFzcyBBcm91bmQgRHVhbCBDZW50cmFsIEhhemFyZHMgKDggcGlucywgNCB0aWVycylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2gwNl9vdXRlcl9rZXlfYnlwYXNzJyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICd1bmxvY2tfa2V5JyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdieXBhc3NfZGV0b3VyJyxcbiAgICBpc0xhcmdlTWFwOiB0cnVlLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19rZXknLCB4OiAwLjE5LCB5OiAwLjA5LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjUwLCB5OiAwLjA5LCB3OiAwLjIwLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuODEsIHk6IDAuMDksIHc6IDAuMTksIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4xOCwgeTogMC4zNywgdzogMC4xOSwgaDogMC4xMSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19ib21iJywgeDogMC40OCwgeTogMC4zNywgdzogMC4yMCwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2xhdmEnLCB4OiAwLjc5LCB5OiAwLjM3LCB3OiAwLjIyLCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19yZWxheScsIHg6IDAuNTYsIHk6IDAuNjMsIHc6IDAuMjUsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC41NiwgeTogMC45MSwgdzogMC4zMCwgaDogMC4xMSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfa2V5JywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2dlbScsIHRvOiAnY19sYXZhJywgcGluSWQ6ICdwMycsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX2JvbWInLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX2JvbWInLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2xhdmEnLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A2JyB9LFxuICAgICAgeyBpZDogJ2NoNycsIGZyb206ICdjX3JlbGF5JywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNycgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcsIHsgdFBvczogMC40NCB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAnbGVmdCcsIHsgdFBvczogMC41NSB9KSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNicsIFsnY2g2J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNycsIFsnY2g3J10sICdsZWZ0JywgeyB0UG9zOiAwLjI2IH0pLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2tleTogWydrZXknXSxcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfYm9tYjogWydib21iJ10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19yZWxheTogW10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGJsb2NrZXJTbG90czogW3sgY2h1dGVJZDogJ2NoNycsIHRQb3M6IDAuNzAsIHJhaWxIYWxmV2lkdGg6IDAuMjEgfV0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTRFMkRcdTU5MkVcdTMwNkVcdTMwRDBcdTMwQjBcdTMwNkZcdTk1ODlcdTMwNThcdThGQkNcdTMwODFcdTMwNUZcdTMwN0VcdTMwN0VcdThGQzJcdTU2REVcdTMwNTdcdTMwNjZcdTRFMkRcdTdEOTlcdTUzM0FcdTc1M0JcdTMwNzhcdTkwMDFcdTMwOEFcdTMwMDFcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNENcdTkwN0ZcdTMwNTFcdTMwNUZcdTk2OTlcdTMwNkJcdTkwMUFcdTMwNURcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfS0VZLFxuICB9KSxcblxuICAvLyBIMDc6IExpbmtlZCBTcGxpdCBXYXRlciBmb3IgS2V5ICYgVHdpbiBHZW1zICg4IHBpbnMsIDQgdGllcnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdoMDdfc3BsaXRfd2F0ZXJfa2V5X2dlbXMnLFxuICAgIGRpZmZpY3VsdHk6ICdoYXJkJyxcbiAgICBvcGVuaW5nUm9sZTogJ2xpbmtlZF9wcmVwJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdkdWFsX2Nvb2xfY2FzY2FkZScsXG4gICAgaXNMYXJnZU1hcDogdHJ1ZSxcbiAgICBjaGFtYmVyczogW1xuICAgICAgeyBpZDogJ2Nfa2V5JywgeDogMC4xOSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjUwLCB5OiAwLjA4LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfZ2VtJywgeDogMC44MSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbDEnLCB4OiAwLjI0LCB5OiAwLjM1LCB3OiAwLjIzLCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19sMicsIHg6IDAuNzYsIHk6IDAuMzUsIHc6IDAuMjMsIGg6IDAuMTEsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2tleWhvbGUnLCB4OiAwLjIyLCB5OiAwLjY0LCB3OiAwLjIxLCBoOiAwLjExLCByb2xlOiAna2V5aG9sZScsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX3JlbGF5JywgeDogMC42MiwgeTogMC42MiwgdzogMC4yNCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjYyLCB5OiAwLjkxLCB3OiAwLjI4LCBoOiAwLjExLCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY193YXRlcicsIHRvOiAnY19sMScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbDInLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2tleScsIHRvOiAnY19sMScsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbDEnLCB0bzogJ2Nfa2V5aG9sZScsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfZ2VtJywgdG86ICdjX2wyJywgcGluSWQ6ICdwNScgfSxcbiAgICAgIHsgaWQ6ICdjaDYnLCBmcm9tOiAnY19sMicsIHRvOiAnY19yZWxheScsIHBpbklkOiAncDYnIH0sXG4gICAgICB7IGlkOiAnY2g3JywgZnJvbTogJ2NfcmVsYXknLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A3JywgbG9ja2VkQnlLZXk6IHRydWUgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnLCB0UG9zOiAwLjU2IH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcsIHsgbGlua0dyb3VwOiAnTDEnLCB0UG9zOiAwLjU2IH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JywgeyB0UG9zOiAwLjQyIH0pLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A1JywgWydjaDUnXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjQyIH0pLFxuICAgICAgcGluKCdwNicsIFsnY2g2J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNycsIFsnY2g3J10sICdyaWdodCcsIHsgdFBvczogMC4yNiB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2dlbTogWydnZW0nLCAnZ2VtJ10sXG4gICAgICBjX2wxOiBbJ2xhdmEnXSxcbiAgICAgIGNfbDI6IFsnbGF2YSddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIwIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHU1MUI3XHU1Mzc0XHUzMEQxXHUzMEVCXHUzMEI5XHUzMDkyXHU1REU2XHU1M0YzXHUzMDc4XHU1NDBDXHU2NjQyXHU1MjA2XHU1QzkwXHUzMDU3XHUzMDY2XHU4QThEXHU4QTNDXHUzMDkyXHU2RTA4XHUzMDdFXHUzMDVCXHUzMDAxXHUzMDRBXHU5MEFBXHU5QjU0XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHU5MDdGXHUzMDUxXHUzMDVGXHU5Njk5XHUzMDZCMlx1MzA2NFx1MzA2RVx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5Mlx1ODQzRFx1MzA2OFx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9LRVlfTElOSyxcbiAgfSksXG5cbiAgLy8gSDA4OiA1LVRpZXIgQm9tYiArIExhdmEgKyBLZXkgQ2FzY2FkZSBUb3dlciAoOCBwaW5zLCA1IHRpZXJzKVxuICAoKSA9PiAoe1xuICAgIGFyY2hldHlwZUlkOiAnaDA4X2Nhc2NhZGVfYm9tYl9sYXZhX2tleScsXG4gICAgZGlmZmljdWx0eTogJ2hhcmQnLFxuICAgIG9wZW5pbmdSb2xlOiAnZHJhaW5faGF6YXJkJyxcbiAgICBzb2x1dGlvblBhdHRlcm46ICdkcmFpbl90aGVuX2Nvb2wnLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbScsIHg6IDAuNTAsIHk6IDAuMDgsIHc6IDAuMjEsIGg6IDAuMDk1LCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19rZXknLCB4OiAwLjE4LCB5OiAwLjE0LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19taWQxJywgeDogMC41MCwgeTogMC4yOCwgdzogMC4yMywgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2Nfd2F0ZXInLCB4OiAwLjgyLCB5OiAwLjI4LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2Nfa2V5aG9sZScsIHg6IDAuMTgsIHk6IDAuNDksIHc6IDAuMTksIGg6IDAuMTAsIHJvbGU6ICdrZXlob2xlJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfbWlkMicsIHg6IDAuNTAsIHk6IDAuNDksIHc6IDAuMjQsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC44MywgeTogMC41MiwgdzogMC4xOCwgaDogMC4xMCwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfcmVsYXknLCB4OiAwLjUwLCB5OiAwLjY3LCB3OiAwLjI0LCBoOiAwLjA5NSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjUwLCB5OiAwLjkyLCB3OiAwLjMwLCBoOiAwLjEwLCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0nLCB0bzogJ2NfbWlkMScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2NfbWlkMScsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbWlkMScsIHRvOiAnY19taWQyJywgcGluSWQ6ICdwMycsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbWlkMicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2Nfa2V5JywgdG86ICdjX2tleWhvbGUnLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX21pZDInLCB0bzogJ2NfcmVsYXknLCBwaW5JZDogJ3A2JyB9LFxuICAgICAgeyBpZDogJ2NoNycsIGZyb206ICdjX3JlbGF5JywgdG86ICdjX2NoZXN0JywgcGluSWQ6ICdwNycsIGxvY2tlZEJ5S2V5OiB0cnVlIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjcyIH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A0JywgWydjaDQnXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjI4IH0pLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A2JywgWydjaDYnXSwgJ3JpZ2h0JyksXG4gICAgICBwaW4oJ3A3JywgWydjaDcnXSwgJ2xlZnQnLCB7IHRQb3M6IDAuMjUgfSksXG4gICAgXSxcbiAgICBpbml0aWFsQ29udGVudHM6IHtcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX21pZDE6IFsnYm9tYiddLFxuICAgICAgY193YXRlcjogWyd3YXRlciddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfbWlkMjogWydsYXZhJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIyIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHUzMEQwXHUzMEIwXHU5Njk0XHU5NkUyXHUzMEZCXHU1MUI3XHU1Mzc0XHUzMEZCXHU4QThEXHU4QTNDXHUzMDZFM1x1NkJCNVx1NjlDQlx1MzA0OFx1MzA5Mlx1NzI0N1x1NEVEOFx1MzA1MVx1MzAwMVx1MzA0QVx1OTBBQVx1OUI1NFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA0Q1x1OTA3Rlx1MzA1MVx1MzA1Rlx1NzdBQ1x1OTU5M1x1MzA2Qlx1NjcwMFx1N0Q0Mlx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA5Mlx1OTU4Qlx1MzA1M1x1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9LRVksXG4gIH0pLFxuXG4gIC8vIEgwOTogVHdpbiBHZW0gQ3Jvc3MtTGluayBSZXNjdWUgKDggcGlucywgNCB0aWVycylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2gwOV90d2luX2dlbV9jcm9zc19saW5rJyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdkZWxpdmVyX2dlbScsXG4gICAgc29sdXRpb25QYXR0ZXJuOiAnZ2VtX2ZpcnN0X3RoZW5fY2xlYXInLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjIwLCB5OiAwLjA5LCB3OiAwLjIwLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY193YXRlcicsIHg6IDAuNTAsIHk6IDAuMDksIHc6IDAuMjAsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC44MCwgeTogMC4wOSwgdzogMC4yMCwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnaGV4JyB9LFxuICAgICAgeyBpZDogJ2NfbGF2YScsIHg6IDAuNDUsIHk6IDAuMzYsIHc6IDAuMjQsIGg6IDAuMTEsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZF9yJywgeDogMC43OSwgeTogMC4zNiwgdzogMC4yMSwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfcmVsYXknLCB4OiAwLjQ0LCB5OiAwLjYyLCB3OiAwLjI1LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19kcmFpbicsIHg6IDAuODQsIHk6IDAuNjYsIHc6IDAuMTgsIGg6IDAuMTEsIHJvbGU6ICdkcmFpbicsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC40NCwgeTogMC45MSwgdzogMC4zMCwgaDogMC4xMSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19yZWxheScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfZ2VtMicsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX21pZF9yJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3A1JywgcHJpb3JpdHk6IDAgfSxcbiAgICAgIHsgaWQ6ICdjaDYnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX3JlbGF5JywgcGluSWQ6ICdwNicgfSxcbiAgICAgIHsgaWQ6ICdjaDcnLCBmcm9tOiAnY19yZWxheScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDcnIH0sXG4gICAgXSxcbiAgICBwaW5zOiBbXG4gICAgICBwaW4oJ3AxJywgWydjaDEnXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJywgdFBvczogMC40MiB9KSxcbiAgICAgIHBpbigncDInLCBbJ2NoMiddLCAnbGVmdCcsIHsgbGlua0dyb3VwOiAnTDEnIH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNCcsIFsnY2g0J10sICdyaWdodCcpLFxuICAgICAgcGluKCdwNScsIFsnY2g1J10sICdsZWZ0JywgeyB0UG9zOiAwLjUwIH0pLFxuICAgICAgcGluKCdwNicsIFsnY2g2J10sICdsZWZ0JyksXG4gICAgICBwaW4oJ3A3JywgWydjaDcnXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjI2IH0pLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTE6IFsnZ2VtJ10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2dlbTI6IFsnZ2VtJ10sXG4gICAgICBjX2xhdmE6IFsnbGF2YSddLFxuICAgICAgY19taWRfcjogWydib21iJ10sXG4gICAgICBjX3JlbGF5OiBbXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIxIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHU5MDIzXHU1MkQ1XHUzMDY3MVx1MzA2NFx1NzZFRVx1MzA5Mlx1NEUyRFx1N0Q5OVx1NTMzQVx1NzUzQlx1MzA3OFx1OTAwMVx1MzA4QVx1MzA2NFx1MzA2NFx1NTFCN1x1NTM3NFx1MzA1N1x1MzAwMVx1MzBEMFx1MzBCMFx1OTY5NFx1OTZFMlx1NUY4Q1x1MzA2QjJcdTMwNjRcdTc2RUVcdTMwODJcdTU0MDhcdTZENDFcdTMwNTVcdTMwNUJcdTMwNjZcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkVcdTk2OTlcdTMwOTJcdTkwMUFcdTMwNURcdTMwNDZcdTMwMDInLFxuICAgIHJ1bGVCYW5uZXI6IFJVTEVfTElOSyxcbiAgfSksXG5cbiAgLy8gSDEwOiBEb3VibGUgRHJhaW4gS2V5ICYgUmVsYXkgVmF1bHQgKDggcGlucywgNCB0aWVycylcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2gxMF9kb3VibGVfZHJhaW5fa2V5JyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdkcmFpbl9oYXphcmQnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2tleV90aGVuX2RyYWluJyxcbiAgICBpc0xhcmdlTWFwOiB0cnVlLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19rZXknLCB4OiAwLjI0LCB5OiAwLjA5LCB3OiAwLjIxLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19nZW0nLCB4OiAwLjc2LCB5OiAwLjA5LCB3OiAwLjIxLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19taWRfbCcsIHg6IDAuMjQsIHk6IDAuMzUsIHc6IDAuMjIsIGg6IDAuMTEsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX21pZF9yJywgeDogMC43NiwgeTogMC4zNSwgdzogMC4yMiwgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfZHJhaW4nLCB4OiAwLjUwLCB5OiAwLjU2LCB3OiAwLjE5LCBoOiAwLjEwLCByb2xlOiAnZHJhaW4nLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4xOSwgeTogMC42NSwgdzogMC4yMCwgaDogMC4xMSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19yZWxheScsIHg6IDAuNjQsIHk6IDAuNjQsIHc6IDAuMjMsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2NoZXN0JywgeDogMC42NCwgeTogMC45MSwgdzogMC4yOCwgaDogMC4xMSwgcm9sZTogJ2NoZXN0Jywgc2hhcGU6ICdyZWN0JyB9LFxuICAgIF0sXG4gICAgY2h1dGVzOiBbXG4gICAgICB7IGlkOiAnY2gxJywgZnJvbTogJ2Nfa2V5JywgdG86ICdjX21pZF9sJywgcGluSWQ6ICdwMScgfSxcbiAgICAgIHsgaWQ6ICdjaDInLCBmcm9tOiAnY19taWRfbCcsIHRvOiAnY19kcmFpbicsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfbWlkX2wnLCB0bzogJ2Nfa2V5aG9sZScsIHBpbklkOiAncDMnLCBwcmlvcml0eTogMCB9LFxuICAgICAgeyBpZDogJ2NoNCcsIGZyb206ICdjX2dlbScsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX21pZF9yJywgdG86ICdjX3JlbGF5JywgcGluSWQ6ICdwNicsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2g3JywgZnJvbTogJ2NfcmVsYXknLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A3JywgbG9ja2VkQnlLZXk6IHRydWUgfSxcbiAgICBdLFxuICAgIHBpbnM6IFtcbiAgICAgIHBpbigncDEnLCBbJ2NoMSddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdyaWdodCcsIHsgdFBvczogMC40NCB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAnbGVmdCcsIHsgdFBvczogMC42MiB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAnbGVmdCcsIHsgdFBvczogMC4zNiB9KSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAncmlnaHQnLCB7IHRQb3M6IDAuNjYgfSksXG4gICAgICBwaW4oJ3A3JywgWydjaDcnXSwgJ3JpZ2h0JywgeyB0UG9zOiAwLjI2IH0pLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2tleTogWydrZXknXSxcbiAgICAgIGNfZ2VtOiBbJ2dlbSddLFxuICAgICAgY19taWRfbDogWydib21iJ10sXG4gICAgICBjX21pZF9yOiBbJ2JvbWInXSxcbiAgICAgIGNfZHJhaW46IFtdLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIwIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHU1REU2XHU1M0YzXHUzMDZFXHUzMEQwXHUzMEIwXHUzMDkyXHU0RTJEXHU1OTJFXHUzMDc4XHU5Njk0XHU5NkUyXHUzMDU3XHUzMDY2XHUzMEFEXHUzMEZDXHU4QThEXHU4QTNDXHUzMDkyXHU4OUUzXHU5NjY0XHUzMDU3XHUzMDAxXHUzMDRBXHU5MEFBXHU5QjU0XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHU5MDdGXHUzMDUxXHUzMDVGXHU5Njk5XHUzMDZCU1NEXHUzMDc4XHU5MDFBXHUzMDVEXHUzMDQ2XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0tFWSxcbiAgfSksXG5cbiAgLy8gSDExOiA1LVRpZXIgSG91cmdsYXNzIER1YWwtR2VtIFZhdWx0ICg4IHBpbnMsIDUgdGllcnMpXG4gICgpID0+ICh7XG4gICAgYXJjaGV0eXBlSWQ6ICdoMTFfaG91cmdsYXNzX3ZhdWx0JyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdjb29sX2xhdmEnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2Nvb2xfdGhlbl9kZWxpdmVyJyxcbiAgICBpc0xhcmdlTWFwOiB0cnVlLFxuICAgIGNoYW1iZXJzOiBbXG4gICAgICB7IGlkOiAnY19nZW0xJywgeDogMC4xOSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4wOTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC41MCwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4wOTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19nZW0yJywgeDogMC44MSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4wOTUsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX25lY2snLCB4OiAwLjUwLCB5OiAwLjI5LCB3OiAwLjI2LCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19sb3dlcicsIHg6IDAuNTAsIHk6IDAuNDksIHc6IDAuMjYsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC44NCwgeTogMC42MiwgdzogMC4xOCwgaDogMC4xMCwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfcmVsYXknLCB4OiAwLjQ2LCB5OiAwLjY3LCB3OiAwLjI0LCBoOiAwLjA5NSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjQ2LCB5OiAwLjkyLCB3OiAwLjMwLCBoOiAwLjEwLCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19nZW0xJywgdG86ICdjX25lY2snLCBwaW5JZDogJ3AxJyB9LFxuICAgICAgeyBpZDogJ2NoMicsIGZyb206ICdjX3dhdGVyJywgdG86ICdjX25lY2snLCBwaW5JZDogJ3AyJyB9LFxuICAgICAgeyBpZDogJ2NoMycsIGZyb206ICdjX2dlbTInLCB0bzogJ2NfbmVjaycsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbmVjaycsIHRvOiAnY19sb3dlcicsIHBpbklkOiAncDQnIH0sXG4gICAgICB7IGlkOiAnY2g1JywgZnJvbTogJ2NfbG93ZXInLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A1JyB9LFxuICAgICAgeyBpZDogJ2NoNicsIGZyb206ICdjX2xvd2VyJywgdG86ICdjX3JlbGF5JywgcGluSWQ6ICdwNicsIHByaW9yaXR5OiAwIH0sXG4gICAgICB7IGlkOiAnY2g3JywgZnJvbTogJ2NfcmVsYXknLCB0bzogJ2NfY2hlc3QnLCBwaW5JZDogJ3A3JyB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JywgeyB0UG9zOiAwLjM4IH0pLFxuICAgICAgcGluKCdwMicsIFsnY2gyJ10sICdsZWZ0JywgeyB0UG9zOiAwLjYyIH0pLFxuICAgICAgcGluKCdwMycsIFsnY2gzJ10sICdyaWdodCcsIHsgdFBvczogMC4zOCB9KSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNycsIFsnY2g3J10sICdsZWZ0JywgeyB0UG9zOiAwLjI1IH0pLFxuICAgIF0sXG4gICAgaW5pdGlhbENvbnRlbnRzOiB7XG4gICAgICBjX2dlbTE6IFsnZ2VtJ10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2dlbTI6IFsnZ2VtJ10sXG4gICAgICBjX25lY2s6IFsnbGF2YSddLFxuICAgICAgY19sb3dlcjogWydib21iJ10sXG4gICAgICBjX2RyYWluOiBbXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19jaGVzdDogW10sXG4gICAgfSxcbiAgICBibG9ja2VyU2xvdHM6IFt7IGNodXRlSWQ6ICdjaDcnLCB0UG9zOiAwLjcwLCByYWlsSGFsZldpZHRoOiAwLjIyIH1dLFxuICAgIGdpbW1pY2tIaW50OiAnXHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3XHUzMDkyXHU1MUI3XHU1Mzc0XHUzMDU3XHU0RTBCXHUzMDZFXHUzMEQwXHUzMEIwXHUzMDkyXHU5Njk0XHU5NkUyXHUzMDU3XHUzMDVGXHUzMDg5XHUzMDAxXHUzMDRBXHU5MEFBXHU5QjU0XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHU3QUVGXHUzMDZCXHU1QkM0XHUzMDhCXHU5Njk5XHUzMDZCMlx1MzA2NFx1MzA2RVx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5Mlx1OTAxQVx1MzA1RFx1MzA0Nlx1MzAwMicsXG4gICAgcnVsZUJhbm5lcjogUlVMRV9NVUxUSV9HRU0sXG4gIH0pLFxuXG4gIC8vIEgxMjogR3JhbmQgTWFzdGVyIFZhdWx0IEZpbmFsZSAoOCBwaW5zLCA0IHRpZXJzOiAyIGdlbXMsIGtleSwgd2F0ZXIsIGxhdmEsIGJvbWIsIGxpbmtlZCBwYWlyLCBsb2NrZWQgZ2F0ZSlcbiAgKCkgPT4gKHtcbiAgICBhcmNoZXR5cGVJZDogJ2gxMl9tYXN0ZXJfdmF1bHRfZmluYWxlJyxcbiAgICBkaWZmaWN1bHR5OiAnaGFyZCcsXG4gICAgb3BlbmluZ1JvbGU6ICdkcmFpbl9oYXphcmQnLFxuICAgIHNvbHV0aW9uUGF0dGVybjogJ2xpbmtlZF9oYXphcmRfY2xlYXInLFxuICAgIGlzTGFyZ2VNYXA6IHRydWUsXG4gICAgY2hhbWJlcnM6IFtcbiAgICAgIHsgaWQ6ICdjX2tleScsIHg6IDAuMTksIHk6IDAuMDgsIHc6IDAuMTksIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2hleCcgfSxcbiAgICAgIHsgaWQ6ICdjX3dhdGVyJywgeDogMC40OSwgeTogMC4wOCwgdzogMC4xOSwgaDogMC4xMCwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAncmVjdCcgfSxcbiAgICAgIHsgaWQ6ICdjX2dlbTEnLCB4OiAwLjgwLCB5OiAwLjA4LCB3OiAwLjIwLCBoOiAwLjEwLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdoZXgnIH0sXG4gICAgICB7IGlkOiAnY19rZXlob2xlJywgeDogMC4xOCwgeTogMC4zOCwgdzogMC4xOSwgaDogMC4xMSwgcm9sZTogJ2tleWhvbGUnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgICB7IGlkOiAnY19sYXZhJywgeDogMC40OCwgeTogMC4zNiwgdzogMC4yMywgaDogMC4xMSwgcm9sZTogJ25vcm1hbCcsIHNoYXBlOiAnZnVubmVsJyB9LFxuICAgICAgeyBpZDogJ2NfbWlkX3InLCB4OiAwLjgwLCB5OiAwLjM2LCB3OiAwLjIxLCBoOiAwLjExLCByb2xlOiAnbm9ybWFsJywgc2hhcGU6ICdmdW5uZWwnIH0sXG4gICAgICB7IGlkOiAnY19yZWxheScsIHg6IDAuNDgsIHk6IDAuNjIsIHc6IDAuMjUsIGg6IDAuMTAsIHJvbGU6ICdub3JtYWwnLCBzaGFwZTogJ2Z1bm5lbCcgfSxcbiAgICAgIHsgaWQ6ICdjX2RyYWluJywgeDogMC44NCwgeTogMC42NiwgdzogMC4xOCwgaDogMC4xMSwgcm9sZTogJ2RyYWluJywgc2hhcGU6ICdyZWN0JyB9LFxuICAgICAgeyBpZDogJ2NfY2hlc3QnLCB4OiAwLjQ4LCB5OiAwLjkxLCB3OiAwLjMwLCBoOiAwLjExLCByb2xlOiAnY2hlc3QnLCBzaGFwZTogJ3JlY3QnIH0sXG4gICAgXSxcbiAgICBjaHV0ZXM6IFtcbiAgICAgIHsgaWQ6ICdjaDEnLCBmcm9tOiAnY19rZXknLCB0bzogJ2Nfa2V5aG9sZScsIHBpbklkOiAncDEnIH0sXG4gICAgICB7IGlkOiAnY2gyJywgZnJvbTogJ2Nfd2F0ZXInLCB0bzogJ2NfbGF2YScsIHBpbklkOiAncDInIH0sXG4gICAgICB7IGlkOiAnY2gzJywgZnJvbTogJ2NfZ2VtMScsIHRvOiAnY19taWRfcicsIHBpbklkOiAncDMnIH0sXG4gICAgICB7IGlkOiAnY2g0JywgZnJvbTogJ2NfbWlkX3InLCB0bzogJ2NfZHJhaW4nLCBwaW5JZDogJ3A0JyB9LFxuICAgICAgeyBpZDogJ2NoNScsIGZyb206ICdjX21pZF9yJywgdG86ICdjX2xhdmEnLCBwaW5JZDogJ3A1JywgcHJpb3JpdHk6IDAgfSxcbiAgICAgIHsgaWQ6ICdjaDYnLCBmcm9tOiAnY19sYXZhJywgdG86ICdjX3JlbGF5JywgcGluSWQ6ICdwNicgfSxcbiAgICAgIHsgaWQ6ICdjaDcnLCBmcm9tOiAnY19yZWxheScsIHRvOiAnY19jaGVzdCcsIHBpbklkOiAncDcnLCBsb2NrZWRCeUtleTogdHJ1ZSB9LFxuICAgIF0sXG4gICAgcGluczogW1xuICAgICAgcGluKCdwMScsIFsnY2gxJ10sICdsZWZ0JywgeyBsaW5rR3JvdXA6ICdMMScgfSksXG4gICAgICBwaW4oJ3AyJywgWydjaDInXSwgJ2xlZnQnLCB7IGxpbmtHcm91cDogJ0wxJyB9KSxcbiAgICAgIHBpbigncDMnLCBbJ2NoMyddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDQnLCBbJ2NoNCddLCAncmlnaHQnKSxcbiAgICAgIHBpbigncDUnLCBbJ2NoNSddLCAnbGVmdCcsIHsgdFBvczogMC41MCB9KSxcbiAgICAgIHBpbigncDYnLCBbJ2NoNiddLCAnbGVmdCcpLFxuICAgICAgcGluKCdwNycsIFsnY2g3J10sICdyaWdodCcsIHsgdFBvczogMC4yNiB9KSxcbiAgICBdLFxuICAgIGluaXRpYWxDb250ZW50czoge1xuICAgICAgY19rZXk6IFsna2V5J10sXG4gICAgICBjX3dhdGVyOiBbJ3dhdGVyJ10sXG4gICAgICBjX2dlbTE6IFsnZ2VtJywgJ2dlbSddLFxuICAgICAgY19rZXlob2xlOiBbXSxcbiAgICAgIGNfbGF2YTogWydsYXZhJ10sXG4gICAgICBjX21pZF9yOiBbJ2JvbWInXSxcbiAgICAgIGNfcmVsYXk6IFtdLFxuICAgICAgY19kcmFpbjogW10sXG4gICAgICBjX2NoZXN0OiBbXSxcbiAgICB9LFxuICAgIGJsb2NrZXJTbG90czogW3sgY2h1dGVJZDogJ2NoNycsIHRQb3M6IDAuNzAsIHJhaWxIYWxmV2lkdGg6IDAuMjIgfV0sXG4gICAgZ2ltbWlja0hpbnQ6ICdcdTMwRDBcdTMwQjBcdTMwOTJcdTk2OTRcdTk2RTJcdTMwNTdcdTMwMDFcdTkwMjNcdTUyRDVcdTMwNjdcdThBOERcdThBM0NcdTMwNjhcdTUxQjdcdTUzNzRcdTMwOTJcdTZFMDhcdTMwN0VcdTMwNUJcdTMwNjZcdTMwNEJcdTMwODlcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNENcdTkwN0ZcdTMwNTFcdTMwNUZcdTk2OTlcdTMwNkIyXHUzMDY0XHUzMDZFXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDkyXHU4NDNEXHUzMDY4XHUzMDVEXHUzMDQ2XHUzMDAyJyxcbiAgICBydWxlQmFubmVyOiBSVUxFX0tFWV9MSU5LLFxuICB9KSxcbl07XG5cbmV4cG9ydCBjb25zdCBBUkNIRVRZUEVTX0JZX0RJRkZJQ1VMVFk6IFJlY29yZDxEaWZmaWN1bHR5LCByZWFkb25seSAoKCkgPT4gQXJjaGV0eXBlQmx1ZXByaW50KVtdPiA9IHtcbiAgZWFzeTogRUFTWV9BUkNIRVRZUEVTLFxuICBub3JtYWw6IE5PUk1BTF9BUkNIRVRZUEVTLFxuICBoYXJkOiBIQVJEX0FSQ0hFVFlQRVMsXG59O1xuIiwgImltcG9ydCB0eXBlIHsgRGlmZmljdWx0eSwgR2FtZU1vZGUgfSBmcm9tICcuL3R5cGVzJztcblxuLyoqXG4gKiBEZXRlcm1pbmlzdGljIDEyOC1iaXQgc3RyaW5nIGhhc2ggKGN5cmIxMjgpIHRoYXQgcHJlc2VydmVzIGxlYWRpbmcgemVyb3MsXG4gKiBlbXB0eSB2cyBcIjBcIiBkaXN0aW5jdGlvbiwgYW5kIGFsbCBVVEYtOCBjaGFyYWN0ZXJzIGlkZW50aWNhbGx5IGFjcm9zcyBkZXZpY2VzLlxuICovXG5mdW5jdGlvbiBjeXJiMTI4KHN0cjogc3RyaW5nKTogW251bWJlciwgbnVtYmVyLCBudW1iZXIsIG51bWJlcl0ge1xuICBsZXQgaDEgPSAxNzc5MDMzNzAzO1xuICBsZXQgaDIgPSAzMTQ0MTM0Mjc3O1xuICBsZXQgaDMgPSAxMDEzOTA0MjQyO1xuICBsZXQgaDQgPSAyNzczNDgwNzYyO1xuICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ci5sZW5ndGg7IGkrKykge1xuICAgIGNvbnN0IGsgPSBzdHIuY2hhckNvZGVBdChpKTtcbiAgICBoMSA9IGgyIF4gTWF0aC5pbXVsKGgxIF4gaywgNTk3Mzk5MDY3KTtcbiAgICBoMiA9IGgzIF4gTWF0aC5pbXVsKGgyIF4gaywgMjg2OTg2MDIzMyk7XG4gICAgaDMgPSBoNCBeIE1hdGguaW11bChoMyBeIGssIDk1MTI3NDIxMyk7XG4gICAgaDQgPSBoMSBeIE1hdGguaW11bChoNCBeIGssIDI3MTYwNDQxNzkpO1xuICB9XG4gIGgxID0gTWF0aC5pbXVsKGgzIF4gKGgxID4+PiAxOCksIDU5NzM5OTA2Nyk7XG4gIGgyID0gTWF0aC5pbXVsKGg0IF4gKGgyID4+PiAyMiksIDI4Njk4NjAyMzMpO1xuICBoMyA9IE1hdGguaW11bChoMSBeIChoMyA+Pj4gMTcpLCA5NTEyNzQyMTMpO1xuICBoNCA9IE1hdGguaW11bChoMiBeIChoNCA+Pj4gMTkpLCAyNzE2MDQ0MTc5KTtcbiAgcmV0dXJuIFsoaDEgXiBoMiBeIGgzIF4gaDQpID4+PiAwLCAoaDIgXiBoMSkgPj4+IDAsIChoMyBeIGgxKSA+Pj4gMCwgKGg0IF4gaDEpID4+PiAwXTtcbn1cblxuZXhwb3J0IGludGVyZmFjZSBEZXRlcm1pbmlzdGljUm5nIHtcbiAgLyoqIFJldHVybnMgZmxvYXQgaW4gWzAsIDEpICovXG4gIG5leHQoKTogbnVtYmVyO1xuICAvKiogUmV0dXJucyBpbnRlZ2VyIGluIFttaW4sIG1heF0gaW5jbHVzaXZlICovXG4gIGludChtaW46IG51bWJlciwgbWF4OiBudW1iZXIpOiBudW1iZXI7XG4gIC8qKiBQaWNrcyBhIHJhbmRvbSBlbGVtZW50IGZyb20gbm9uLWVtcHR5IGFycmF5ICovXG4gIHBpY2s8VD4oYXJyOiByZWFkb25seSBUW10pOiBUO1xuICAvKiogUmV0dXJucyBhIHNodWZmbGVkIGNvcHkgKi9cbiAgc2h1ZmZsZTxUPihhcnI6IHJlYWRvbmx5IFRbXSk6IFRbXTtcbn1cblxuLyoqXG4gKiBNdWxiZXJyeTMyIGRldGVybWluaXN0aWMgUFJORyBzZWVkZWQgZnJvbSBhIDMyLWJpdCB1bnNpZ25lZCBpbnRlZ2VyLlxuICovXG5leHBvcnQgZnVuY3Rpb24gY3JlYXRlTXVsYmVycnkzMihzZWVkMzI6IG51bWJlcik6IERldGVybWluaXN0aWNSbmcge1xuICBsZXQgYSA9IHNlZWQzMiA+Pj4gMDtcbiAgY29uc3QgbmV4dCA9ICgpOiBudW1iZXIgPT4ge1xuICAgIGEgPSAoYSArIDB4NmQyYjc5ZjUpID4+PiAwO1xuICAgIGxldCB0ID0gTWF0aC5pbXVsKGEgXiAoYSA+Pj4gMTUpLCAxIHwgYSk7XG4gICAgdCA9ICh0ICsgTWF0aC5pbXVsKHQgXiAodCA+Pj4gNyksIDYxIHwgdCkpIF4gdDtcbiAgICByZXR1cm4gKCh0IF4gKHQgPj4+IDE0KSkgPj4+IDApIC8gNDI5NDk2NzI5NjtcbiAgfTtcbiAgcmV0dXJuIHtcbiAgICBuZXh0LFxuICAgIGludChtaW46IG51bWJlciwgbWF4OiBudW1iZXIpOiBudW1iZXIge1xuICAgICAgcmV0dXJuIG1pbiArIE1hdGguZmxvb3IobmV4dCgpICogKG1heCAtIG1pbiArIDEpKTtcbiAgICB9LFxuICAgIHBpY2s8VD4oYXJyOiByZWFkb25seSBUW10pOiBUIHtcbiAgICAgIHJldHVybiBhcnJbTWF0aC5mbG9vcihuZXh0KCkgKiBhcnIubGVuZ3RoKV07XG4gICAgfSxcbiAgICBzaHVmZmxlPFQ+KGFycjogcmVhZG9ubHkgVFtdKTogVFtdIHtcbiAgICAgIGNvbnN0IGNvcHkgPSBbLi4uYXJyXTtcbiAgICAgIGZvciAobGV0IGkgPSBjb3B5Lmxlbmd0aCAtIDE7IGkgPiAwOyBpLS0pIHtcbiAgICAgICAgY29uc3QgaiA9IE1hdGguZmxvb3IobmV4dCgpICogKGkgKyAxKSk7XG4gICAgICAgIFtjb3B5W2ldLCBjb3B5W2pdXSA9IFtjb3B5W2pdLCBjb3B5W2ldXTtcbiAgICAgIH1cbiAgICAgIHJldHVybiBjb3B5O1xuICAgIH0sXG4gIH07XG59XG5cbi8qKlxuICogSW5pdGlhbGl6ZXMgYW4gaXNvbGF0ZWQgZGV0ZXJtaW5pc3RpYyBQUk5HIHN0cmljdGx5IHBlciAoc2VlZCwgbW9kZSwgZGlmZmljdWx0eSwgcXVlc3Rpb25JbmRleCkuXG4gKiBDb21wbGV0ZWx5IHNlcGFyYXRlZCBmcm9tIFZGWC9hbmltYXRpb24gUk5HIHNvIGFuaW1hdGlvbnMgbmV2ZXIgYWx0ZXIgcHV6emxlIGdlbmVyYXRpb24uXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVRdWVzdGlvblJuZyhcbiAgc2VlZDogc3RyaW5nLFxuICBtb2RlOiBHYW1lTW9kZSxcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eSxcbiAgcXVlc3Rpb25JbmRleDogbnVtYmVyLFxuKTogRGV0ZXJtaW5pc3RpY1JuZyB7XG4gIGNvbnN0IGRpZmZQYXJ0ID0gbW9kZSA9PT0gJ3JlbGF4ZWQnID8gZGlmZmljdWx0eSA6ICdzdGQnO1xuICBjb25zdCBrZXkgPSBgbWlkb3JpLXZhdWx0LXYyfHNlZWQ9JHtzZWVkfXxtb2RlPSR7bW9kZX18ZGlmZj0ke2RpZmZQYXJ0fXxxPSR7cXVlc3Rpb25JbmRleH1gO1xuICBjb25zdCBbaDEsIGgyXSA9IGN5cmIxMjgoa2V5KTtcbiAgcmV0dXJuIGNyZWF0ZU11bGJlcnJ5MzIoKGgxIF4gTWF0aC5pbXVsKGgyLCAweDllMzc3OWIxKSkgPj4+IDApO1xufVxuXG4vKipcbiAqIEluaXRpYWxpemVzIGFuIGlzb2xhdGVkIGRldGVybWluaXN0aWMgUFJORyBmb3Igc2VlZGVkIGJhZyBzaHVmZmxlcyBwZXIgKHNlZWQsIG1vZGUsIGRpZmZpY3VsdHksIGJhZ0tleSkuXG4gKiBJbmRlcGVuZGVudCBvZiBwbGF5ZXIgYWN0aW9ucywgcmVzZXRzLCBoaW50cywgb3IgVkZYIFJORy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNyZWF0ZUJhZ1JuZyhcbiAgc2VlZDogc3RyaW5nLFxuICBtb2RlOiBHYW1lTW9kZSxcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eSxcbiAgYmFnS2V5OiBzdHJpbmcsXG4pOiBEZXRlcm1pbmlzdGljUm5nIHtcbiAgY29uc3QgZGlmZlBhcnQgPSBtb2RlID09PSAncmVsYXhlZCcgPyBkaWZmaWN1bHR5IDogJ3N0ZCc7XG4gIGNvbnN0IGtleSA9IGBtaWRvcmktdmF1bHQtYmFnLXYyfHNlZWQ9JHtzZWVkfXxtb2RlPSR7bW9kZX18ZGlmZj0ke2RpZmZQYXJ0fXxiYWc9JHtiYWdLZXl9YDtcbiAgY29uc3QgW2gxLCBoMl0gPSBjeXJiMTI4KGtleSk7XG4gIHJldHVybiBjcmVhdGVNdWxiZXJyeTMyKChoMSBeIE1hdGguaW11bChoMiwgMHg4NWViY2E2YikpID4+PiAwKTtcbn1cblxuLyoqXG4gKiBHZW5lcmF0ZXMgYSBmcmVzaCA4LWRpZ2l0IHplcm8tcGFkZGVkIHJhbmRvbSBzZWVkIHN0cmluZyAoZS5nLiBcIjA0ODI5MTczXCIpLlxuICogVXNlZCBPTkxZIHdoZW4gdGhlIHVzZXIgbGVhdmVzIHRoZSBTRUVEIGlucHV0IGJsYW5rIG9yIHdoaXRlc3BhY2Utb25seS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdlbmVyYXRlUmFuZG9tOERpZ2l0U2VlZCgpOiBzdHJpbmcge1xuICBsZXQgbjogbnVtYmVyO1xuICBpZiAodHlwZW9mIGNyeXB0byAhPT0gJ3VuZGVmaW5lZCcgJiYgY3J5cHRvLmdldFJhbmRvbVZhbHVlcykge1xuICAgIGNvbnN0IGJ1ZiA9IG5ldyBVaW50MzJBcnJheSgxKTtcbiAgICBjcnlwdG8uZ2V0UmFuZG9tVmFsdWVzKGJ1Zik7XG4gICAgbiA9IGJ1ZlswXSAlIDEwMDAwMDAwMDtcbiAgfSBlbHNlIHtcbiAgICBuID0gTWF0aC5mbG9vcihNYXRoLnJhbmRvbSgpICogMTAwMDAwMDAwKTtcbiAgfVxuICByZXR1cm4gU3RyaW5nKG4pLnBhZFN0YXJ0KDgsICcwJyk7XG59XG5cbi8qKlxuICogUmVzb2x2ZXMgdGhlIGFjdGl2ZSBzZWVkIGZyb20gdGhlIHRleHQgaW5wdXQuXG4gKiAtIEJsYW5rIG9yIHdoaXRlc3BhY2Utb25seSAtPiBmcmVzaCA4LWRpZ2l0IHN0cmluZy5cbiAqIC0gTm9uLWVtcHR5IC0+IHByZXNlcnZlZCB2ZXJiYXRpbSAoa2VlcGluZyBsZWFkaW5nIHplcm9zIGFuZCBcIjBcIikuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZXNvbHZlU2VlZElucHV0KHJhd0lucHV0OiBzdHJpbmcpOiBzdHJpbmcge1xuICBjb25zdCB0cmltbWVkID0gcmF3SW5wdXQudHJpbSgpO1xuICBpZiAodHJpbW1lZC5sZW5ndGggPT09IDApIHtcbiAgICByZXR1cm4gZ2VuZXJhdGVSYW5kb204RGlnaXRTZWVkKCk7XG4gIH1cbiAgcmV0dXJuIHRyaW1tZWQ7XG59XG5cbi8qKlxuICogQ29tcGxldGVseSBzZXBhcmF0ZSBQUk5HIGZvciB2aXN1YWwgZWZmZWN0cyAoc3BhcmtsZXMsIHN0ZWFtLCBkdXN0IG1vdGVzKS5cbiAqIE5ldmVyIHRvdWNoZXMgcHV6emxlIHN0YXRlIG9yIGdlbmVyYXRpb24uXG4gKi9cbmxldCB2ZnhTdGF0ZSA9IChEYXRlLm5vdygpIF4gMHg1ZjM3NTlkZikgPj4+IDA7XG5leHBvcnQgZnVuY3Rpb24gdmZ4UmFuZG9tKCk6IG51bWJlciB7XG4gIHZmeFN0YXRlID0gKHZmeFN0YXRlICsgMHg2ZDJiNzlmNSkgPj4+IDA7XG4gIGxldCB0ID0gTWF0aC5pbXVsKHZmeFN0YXRlIF4gKHZmeFN0YXRlID4+PiAxNSksIDEgfCB2ZnhTdGF0ZSk7XG4gIHQgPSAodCArIE1hdGguaW11bCh0IF4gKHQgPj4+IDcpLCA2MSB8IHQpKSBeIHQ7XG4gIHJldHVybiAoKHQgXiAodCA+Pj4gMTQpKSA+Pj4gMCkgLyA0Mjk0OTY3Mjk2O1xufVxuIiwgImltcG9ydCB0eXBlIHtcbiAgQ2h1dGVEZWYsXG4gIEZsb3dFdmVudCxcbiAgUHV6emxlRGVmLFxuICBQdXp6bGVTdGF0ZSxcbiAgU3Vic3RhbmNlLFxuICBUcmFuc2l0aW9uUmVzdWx0LFxufSBmcm9tICcuL3R5cGVzJztcblxuZnVuY3Rpb24gY2xvbmVDb250ZW50cyhcbiAgY29udGVudHM6IFJlY29yZDxzdHJpbmcsIFN1YnN0YW5jZVtdPixcbik6IFJlY29yZDxzdHJpbmcsIFN1YnN0YW5jZVtdPiB7XG4gIGNvbnN0IG91dDogUmVjb3JkPHN0cmluZywgU3Vic3RhbmNlW10+ID0ge307XG4gIGZvciAoY29uc3QgayBvZiBPYmplY3Qua2V5cyhjb250ZW50cykpIHtcbiAgICBvdXRba10gPSBbLi4uY29udGVudHNba11dO1xuICB9XG4gIHJldHVybiBvdXQ7XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBpc0NodXRlT3BlbihjdDogQ2h1dGVEZWYsIHN0YXRlOiBQdXp6bGVTdGF0ZSk6IGJvb2xlYW4ge1xuICBjb25zdCBwaW5PcGVuID0gY3QucGluSWQgPT09IG51bGwgfHwgc3RhdGUucHVsbGVkUGlucy5oYXMoY3QucGluSWQpO1xuICBjb25zdCBsb2NrT3BlbiA9ICFjdC5sb2NrZWRCeUtleSB8fCBzdGF0ZS5rZXlVbmxvY2tlZDtcbiAgcmV0dXJuIHBpbk9wZW4gJiYgbG9ja09wZW47XG59XG5cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVJbml0aWFsU3RhdGUocHV6emxlOiBQdXp6bGVEZWYpOiBQdXp6bGVTdGF0ZSB7XG4gIGNvbnN0IGNvbnRlbnRzOiBSZWNvcmQ8c3RyaW5nLCBTdWJzdGFuY2VbXT4gPSB7fTtcbiAgbGV0IHRvdGFsR2VtcyA9IDA7XG4gIGZvciAoY29uc3QgYyBvZiBwdXp6bGUuY2hhbWJlcnMpIHtcbiAgICBjb25zdCBpdGVtcyA9IHB1enpsZS5pbml0aWFsQ29udGVudHNbYy5pZF0gPyBbLi4ucHV6emxlLmluaXRpYWxDb250ZW50c1tjLmlkXV0gOiBbXTtcbiAgICBjb250ZW50c1tjLmlkXSA9IGl0ZW1zO1xuICAgIGZvciAoY29uc3QgcyBvZiBpdGVtcykge1xuICAgICAgaWYgKHMgPT09ICdnZW0nKSB0b3RhbEdlbXMrKztcbiAgICB9XG4gIH1cbiAgY29uc3QgYmFzZTogUHV6emxlU3RhdGUgPSB7XG4gICAgcHVsbGVkUGluczogbmV3IFNldDxzdHJpbmc+KCksXG4gICAgY29udGVudHMsXG4gICAga2V5VW5sb2NrZWQ6IGZhbHNlLFxuICAgIHN0YXR1czogJ2FjdGl2ZScsXG4gICAgZ2Vtc0NvbGxlY3RlZDogMCxcbiAgICB0b3RhbEdlbXMsXG4gIH07XG4gIC8vIFNldHRsZSBhbnkgaW5pdGlhbGx5IG9wZW4gY2h1dGVzXG4gIHJldHVybiBzZXR0bGVTdGF0ZShwdXp6bGUsIGJhc2UsIFtdKS5uZXh0U3RhdGU7XG59XG5cbi8qKlxuICogUmV0dXJucyBhbGwgcGluIElEcyB0aGF0IGFyZSBwdWxsZWQgdG9nZXRoZXIgd2hlbiB0YXBwaW5nIGBwaW5JZGBcbiAqIChoYW5kbGVzIGxpbmtlZCBwaW5zKS5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdldExpbmtlZFBpbklkcyhwdXp6bGU6IFB1enpsZURlZiwgcGluSWQ6IHN0cmluZyk6IHN0cmluZ1tdIHtcbiAgY29uc3QgdGFyZ2V0ID0gcHV6emxlLnBpbnMuZmluZCgocCkgPT4gcC5pZCA9PT0gcGluSWQpO1xuICBpZiAoIXRhcmdldCkgcmV0dXJuIFtdO1xuICBpZiAoIXRhcmdldC5saW5rR3JvdXApIHJldHVybiBbdGFyZ2V0LmlkXTtcbiAgcmV0dXJuIHB1enpsZS5waW5zXG4gICAgLmZpbHRlcigocCkgPT4gcC5saW5rR3JvdXAgPT09IHRhcmdldC5saW5rR3JvdXApXG4gICAgLm1hcCgocCkgPT4gcC5pZCk7XG59XG5cbi8qKlxuICogUmVzb2x2ZXMgY2hhbWJlciByZWFjdGlvbnMgKGNvb2xpbmcsIGV4cGxvc2lvbnMsIGtleSB1bmxvY2ssIGdlbSBjb2xsZWN0aW9uLCBmYWlsdXJlKS5cbiAqIFJldHVybnMgdHJ1ZSBpZiBhIG5ldyBrZXktbG9ja2VkIGdhdGUgd2FzIHVubG9ja2VkIGR1cmluZyB0aGlzIHBhc3MuXG4gKi9cbmZ1bmN0aW9uIHJlc29sdmVDaGFtYmVyUmVhY3Rpb25zKFxuICBwdXp6bGU6IFB1enpsZURlZixcbiAgc3RhdGU6IFB1enpsZVN0YXRlLFxuICBldmVudHM6IEZsb3dFdmVudFtdLFxuKTogYm9vbGVhbiB7XG4gIGxldCB1bmxvY2tlZE5ld0dhdGUgPSBmYWxzZTtcblxuICBmb3IgKGNvbnN0IGNoIG9mIHB1enpsZS5jaGFtYmVycykge1xuICAgIGNvbnN0IGxpc3QgPSBzdGF0ZS5jb250ZW50c1tjaC5pZF07XG4gICAgaWYgKCFsaXN0IHx8IGxpc3QubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblxuICAgIGNvbnN0IGhhc1dhdGVyID0gbGlzdC5pbmNsdWRlcygnd2F0ZXInKTtcbiAgICBjb25zdCBoYXNMYXZhID0gbGlzdC5pbmNsdWRlcygnbGF2YScpO1xuXG4gICAgLy8gMS4gV2F0ZXIgKyBMYXZhIC0+IGNvb2xzIGludG8gc2FmZSBzdG9uZSArIHN0ZWFtIVxuICAgIGlmIChoYXNXYXRlciAmJiBoYXNMYXZhKSB7XG4gICAgICBjb25zdCBuZXh0TGlzdCA9IGxpc3QuZmlsdGVyKChzKSA9PiBzICE9PSAnd2F0ZXInICYmIHMgIT09ICdsYXZhJyk7XG4gICAgICBpZiAoIW5leHRMaXN0LmluY2x1ZGVzKCdzdG9uZScpKSBuZXh0TGlzdC5wdXNoKCdzdG9uZScpO1xuICAgICAgc3RhdGUuY29udGVudHNbY2guaWRdID0gbmV4dExpc3Q7XG4gICAgICBldmVudHMucHVzaCh7IHR5cGU6ICdjb29sX3N0ZWFtJywgY2hhbWJlcklkOiBjaC5pZCB9KTtcbiAgICB9XG5cbiAgICAvLyBSZS1yZWFkIGFmdGVyIGNvb2xpbmdcbiAgICBjb25zdCBjdXIgPSBzdGF0ZS5jb250ZW50c1tjaC5pZF07XG4gICAgY29uc3Qgbm93TGF2YSA9IGN1ci5pbmNsdWRlcygnbGF2YScpO1xuICAgIGNvbnN0IG5vd0JvbWIgPSBjdXIuaW5jbHVkZXMoJ2JvbWInKTtcbiAgICBjb25zdCBub3dHZW0gPSBjdXIuaW5jbHVkZXMoJ2dlbScpO1xuICAgIGNvbnN0IG5vd0tleSA9IGN1ci5pbmNsdWRlcygna2V5Jyk7XG5cbiAgICAvLyAyLiBEcmFpbiBwaXQgYmVoYXZpb3I6IGl0ZW1zIGVudGVyaW5nIGRyYWluIGFyZSBkaXNwb3NlZCBvZlxuICAgIGlmIChjaC5yb2xlID09PSAnZHJhaW4nKSB7XG4gICAgICBpZiAobm93R2VtKSB7XG4gICAgICAgIHN0YXRlLnN0YXR1cyA9ICdsb3N0JztcbiAgICAgICAgc3RhdGUuZmFpbFJlYXNvbiA9ICdnZW1fZHJhaW4nO1xuICAgICAgICBzdGF0ZS5jb250ZW50c1tjaC5pZF0gPSBjdXIuZmlsdGVyKChzKSA9PiBzICE9PSAnZ2VtJyk7XG4gICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2ZhaWwnLCBjaGFtYmVySWQ6IGNoLmlkLCBmYWlsUmVhc29uOiAnZ2VtX2RyYWluJyB9KTtcbiAgICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICAgIH1cbiAgICAgIGlmIChub3dLZXkpIHtcbiAgICAgICAgc3RhdGUuc3RhdHVzID0gJ2xvc3QnO1xuICAgICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2tleV9sb3N0JztcbiAgICAgICAgc3RhdGUuY29udGVudHNbY2guaWRdID0gY3VyLmZpbHRlcigocykgPT4gcyAhPT0gJ2tleScpO1xuICAgICAgICBldmVudHMucHVzaCh7IHR5cGU6ICdmYWlsJywgY2hhbWJlcklkOiBjaC5pZCwgZmFpbFJlYXNvbjogJ2tleV9sb3N0JyB9KTtcbiAgICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICAgIH1cbiAgICAgIGlmIChub3dCb21iKSB7XG4gICAgICAgIC8vIFNhZmVseSBkZXRvbmF0ZXMvaXNvbGF0ZWQgaW4gZHJhaW4gcGl0XG4gICAgICAgIHN0YXRlLmNvbnRlbnRzW2NoLmlkXSA9IGN1ci5maWx0ZXIoKHMpID0+IHMgIT09ICdib21iJyk7XG4gICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2V4cGxvZGUnLCBjaGFtYmVySWQ6IGNoLmlkIH0pO1xuICAgICAgfVxuICAgICAgLy8gTGF2YSAmIHdhdGVyICYgc3RvbmUgaW4gZHJhaW4gc3RheSBoYXJtbGVzc2x5IGNvbnRhaW5lZCBpbiB0aGUgZHJhaW4gcGl0XG4gICAgICBjb250aW51ZTtcbiAgICB9XG5cbiAgICAvLyAzLiBMYXZhICsgQm9tYiBpbiBub24tZHJhaW4gY2hhbWJlciAtPiBleHBsb3Npb24hXG4gICAgaWYgKG5vd0xhdmEgJiYgbm93Qm9tYikge1xuICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZXhwbG9kZScsIGNoYW1iZXJJZDogY2guaWQgfSk7XG4gICAgICBzdGF0ZS5jb250ZW50c1tjaC5pZF0gPSBjdXIuZmlsdGVyKChzKSA9PiBzICE9PSAnYm9tYicpO1xuICAgICAgaWYgKG5vd0dlbSkge1xuICAgICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICAgIHN0YXRlLmZhaWxSZWFzb24gPSAnYm9tYl9nZW0nO1xuICAgICAgICBldmVudHMucHVzaCh7IHR5cGU6ICdmYWlsJywgY2hhbWJlcklkOiBjaC5pZCwgZmFpbFJlYXNvbjogJ2JvbWJfZ2VtJyB9KTtcbiAgICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICAgIH1cbiAgICAgIGlmIChub3dLZXkpIHtcbiAgICAgICAgc3RhdGUuc3RhdHVzID0gJ2xvc3QnO1xuICAgICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2tleV9sb3N0JztcbiAgICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZmFpbCcsIGNoYW1iZXJJZDogY2guaWQsIGZhaWxSZWFzb246ICdrZXlfbG9zdCcgfSk7XG4gICAgICAgIHJldHVybiB1bmxvY2tlZE5ld0dhdGU7XG4gICAgICB9XG4gICAgICBpZiAoY2gucm9sZSA9PT0gJ2NoZXN0Jykge1xuICAgICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICAgIHN0YXRlLmZhaWxSZWFzb24gPSAnYm9tYl9jaGVzdCc7XG4gICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2ZhaWwnLCBjaGFtYmVySWQ6IGNoLmlkLCBmYWlsUmVhc29uOiAnYm9tYl9jaGVzdCcgfSk7XG4gICAgICAgIHJldHVybiB1bmxvY2tlZE5ld0dhdGU7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gUmUtcmVhZFxuICAgIGNvbnN0IGFmdGVyQm9tYiA9IHN0YXRlLmNvbnRlbnRzW2NoLmlkXTtcblxuICAgIC8vIDQuIExhdmEgKyBHZW0gLT4gRkFJTFxuICAgIGlmIChhZnRlckJvbWIuaW5jbHVkZXMoJ2xhdmEnKSAmJiBhZnRlckJvbWIuaW5jbHVkZXMoJ2dlbScpKSB7XG4gICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2xhdmFfZ2VtJztcbiAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2ZhaWwnLCBjaGFtYmVySWQ6IGNoLmlkLCBmYWlsUmVhc29uOiAnbGF2YV9nZW0nIH0pO1xuICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICB9XG5cbiAgICAvLyA0Yi4gTGF2YSArIEtleSAtPiBGQUlMIChrZXkgbWVsdHMhKVxuICAgIGlmIChhZnRlckJvbWIuaW5jbHVkZXMoJ2xhdmEnKSAmJiBhZnRlckJvbWIuaW5jbHVkZXMoJ2tleScpKSB7XG4gICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2tleV9sb3N0JztcbiAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2ZhaWwnLCBjaGFtYmVySWQ6IGNoLmlkLCBmYWlsUmVhc29uOiAna2V5X2xvc3QnIH0pO1xuICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICB9XG5cbiAgICAvLyA1LiBMYXZhIGluIENoZXN0IC0+IEZBSUxcbiAgICBpZiAoYWZ0ZXJCb21iLmluY2x1ZGVzKCdsYXZhJykgJiYgY2gucm9sZSA9PT0gJ2NoZXN0Jykge1xuICAgICAgc3RhdGUuc3RhdHVzID0gJ2xvc3QnO1xuICAgICAgc3RhdGUuZmFpbFJlYXNvbiA9ICdsYXZhX2NoZXN0JztcbiAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2ZhaWwnLCBjaGFtYmVySWQ6IGNoLmlkLCBmYWlsUmVhc29uOiAnbGF2YV9jaGVzdCcgfSk7XG4gICAgICByZXR1cm4gdW5sb2NrZWROZXdHYXRlO1xuICAgIH1cblxuICAgIC8vIDYuIEJvbWIgKyBHZW0gLT4gRkFJTFxuICAgIGlmIChhZnRlckJvbWIuaW5jbHVkZXMoJ2JvbWInKSAmJiBhZnRlckJvbWIuaW5jbHVkZXMoJ2dlbScpKSB7XG4gICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2JvbWJfZ2VtJztcbiAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2V4cGxvZGUnLCBjaGFtYmVySWQ6IGNoLmlkIH0pO1xuICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZmFpbCcsIGNoYW1iZXJJZDogY2guaWQsIGZhaWxSZWFzb246ICdib21iX2dlbScgfSk7XG4gICAgICByZXR1cm4gdW5sb2NrZWROZXdHYXRlO1xuICAgIH1cblxuICAgIC8vIDZiLiBCb21iICsgS2V5IC0+IEZBSUwgKGtleSBkZXN0cm95ZWQhKVxuICAgIGlmIChhZnRlckJvbWIuaW5jbHVkZXMoJ2JvbWInKSAmJiBhZnRlckJvbWIuaW5jbHVkZXMoJ2tleScpKSB7XG4gICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2tleV9sb3N0JztcbiAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2V4cGxvZGUnLCBjaGFtYmVySWQ6IGNoLmlkIH0pO1xuICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZmFpbCcsIGNoYW1iZXJJZDogY2guaWQsIGZhaWxSZWFzb246ICdrZXlfbG9zdCcgfSk7XG4gICAgICByZXR1cm4gdW5sb2NrZWROZXdHYXRlO1xuICAgIH1cblxuICAgIC8vIDcuIEJvbWIgaW4gQ2hlc3QgLT4gRkFJTFxuICAgIGlmIChhZnRlckJvbWIuaW5jbHVkZXMoJ2JvbWInKSAmJiBjaC5yb2xlID09PSAnY2hlc3QnKSB7XG4gICAgICBzdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICBzdGF0ZS5mYWlsUmVhc29uID0gJ2JvbWJfY2hlc3QnO1xuICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZXhwbG9kZScsIGNoYW1iZXJJZDogY2guaWQgfSk7XG4gICAgICBldmVudHMucHVzaCh7IHR5cGU6ICdmYWlsJywgY2hhbWJlcklkOiBjaC5pZCwgZmFpbFJlYXNvbjogJ2JvbWJfY2hlc3QnIH0pO1xuICAgICAgcmV0dXJuIHVubG9ja2VkTmV3R2F0ZTtcbiAgICB9XG5cbiAgICAvLyA4LiBLZXkgcmVhY2hlcyBLZXlob2xlIC0+IFVubG9jayBhbGwgbG9ja2VkIGdhdGVzIVxuICAgIGlmIChjaC5yb2xlID09PSAna2V5aG9sZScgJiYgYWZ0ZXJCb21iLmluY2x1ZGVzKCdrZXknKSkge1xuICAgICAgc3RhdGUuY29udGVudHNbY2guaWRdID0gYWZ0ZXJCb21iLmZpbHRlcigocykgPT4gcyAhPT0gJ2tleScpO1xuICAgICAgaWYgKCFzdGF0ZS5rZXlVbmxvY2tlZCkge1xuICAgICAgICBzdGF0ZS5rZXlVbmxvY2tlZCA9IHRydWU7XG4gICAgICAgIHVubG9ja2VkTmV3R2F0ZSA9IHRydWU7XG4gICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ2tleV91bmxvY2snLCBjaGFtYmVySWQ6IGNoLmlkIH0pO1xuICAgICAgfVxuICAgIH1cblxuICAgIC8vIDkuIEdlbSByZWFjaGVzIENoZXN0IC0+IENvbGxlY3RlZCFcbiAgICBjb25zdCBhZnRlcktleSA9IHN0YXRlLmNvbnRlbnRzW2NoLmlkXTtcbiAgICBpZiAoY2gucm9sZSA9PT0gJ2NoZXN0JyAmJiBhZnRlcktleS5pbmNsdWRlcygnZ2VtJykpIHtcbiAgICAgIGNvbnN0IGdlbUNvdW50ID0gYWZ0ZXJLZXkuZmlsdGVyKChzKSA9PiBzID09PSAnZ2VtJykubGVuZ3RoO1xuICAgICAgc3RhdGUuZ2Vtc0NvbGxlY3RlZCArPSBnZW1Db3VudDtcbiAgICAgIHN0YXRlLmNvbnRlbnRzW2NoLmlkXSA9IGFmdGVyS2V5LmZpbHRlcigocykgPT4gcyAhPT0gJ2dlbScpO1xuICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnZ2VtX2NvbGxlY3QnLCBjaGFtYmVySWQ6IGNoLmlkIH0pO1xuICAgIH1cbiAgfVxuXG4gIGlmIChzdGF0ZS5zdGF0dXMgPT09ICdhY3RpdmUnICYmIHN0YXRlLmdlbXNDb2xsZWN0ZWQgPj0gc3RhdGUudG90YWxHZW1zICYmIHN0YXRlLnRvdGFsR2VtcyA+IDApIHtcbiAgICBzdGF0ZS5zdGF0dXMgPSAnd29uJztcbiAgfVxuICByZXR1cm4gdW5sb2NrZWROZXdHYXRlO1xufVxuXG4vKipcbiAqIEl0ZXJhdGl2ZWx5IG1vdmVzIGFsbCBtb3ZhYmxlIHN1YnN0YW5jZXMgZG93biBvcGVuIGNodXRlcyB1bnRpbCBlcXVpbGlicml1bSxcbiAqIHJlc29sdmluZyByZWFjdGlvbnMgKGNvb2xpbmcsIGV4cGxvc2lvbnMsIGtleSB1bmxvY2ssIGdlbSBjb2xsZWN0aW9uLCBmYWlsdXJlKSBhdCBldmVyeSBzdGVwLlxuICogVGhpcyBleGFjdCBmdW5jdGlvbiBpcyBzaGFyZWQgYnkgYm90aCB0aGUgQkZTIHNvbHZlciBhbmQgbGl2ZSBnYW1lcGxheSFcbiAqL1xuZnVuY3Rpb24gc2V0dGxlU3RhdGUoXG4gIHB1enpsZTogUHV6emxlRGVmLFxuICBpbml0aWFsOiBQdXp6bGVTdGF0ZSxcbiAgZXZlbnRzOiBGbG93RXZlbnRbXSxcbik6IFRyYW5zaXRpb25SZXN1bHQge1xuICBjb25zdCBzdGF0ZTogUHV6emxlU3RhdGUgPSB7XG4gICAgcHVsbGVkUGluczogbmV3IFNldChpbml0aWFsLnB1bGxlZFBpbnMpLFxuICAgIGNvbnRlbnRzOiBjbG9uZUNvbnRlbnRzKGluaXRpYWwuY29udGVudHMpLFxuICAgIGtleVVubG9ja2VkOiBpbml0aWFsLmtleVVubG9ja2VkLFxuICAgIHN0YXR1czogaW5pdGlhbC5zdGF0dXMsXG4gICAgZmFpbFJlYXNvbjogaW5pdGlhbC5mYWlsUmVhc29uLFxuICAgIGdlbXNDb2xsZWN0ZWQ6IGluaXRpYWwuZ2Vtc0NvbGxlY3RlZCxcbiAgICB0b3RhbEdlbXM6IGluaXRpYWwudG90YWxHZW1zLFxuICB9O1xuXG4gIC8vIFByZS1jaGVjayByZWFjdGlvbnNcbiAgcmVzb2x2ZUNoYW1iZXJSZWFjdGlvbnMocHV6emxlLCBzdGF0ZSwgZXZlbnRzKTtcbiAgaWYgKHN0YXRlLnN0YXR1cyAhPT0gJ2FjdGl2ZScpIHtcbiAgICByZXR1cm4geyBuZXh0U3RhdGU6IHN0YXRlLCBldmVudHMgfTtcbiAgfVxuXG4gIC8vIFNvcnQgY2hhbWJlcnMgdG9wLXRvLWJvdHRvbSBzbyBncmF2aXR5IGNhc2NhZGVzIG5hdHVyYWxseVxuICBjb25zdCBjaGFtYmVyQnlJZCA9IG5ldyBNYXAocHV6emxlLmNoYW1iZXJzLm1hcCgoYykgPT4gW2MuaWQsIGNdKSk7XG4gIGNvbnN0IG9yZGVyZWRDaGFtYmVycyA9IFsuLi5wdXp6bGUuY2hhbWJlcnNdLnNvcnQoKGEsIGIpID0+IGEueSAtIGIueSB8fCBhLnggLSBiLngpO1xuXG4gIGNvbnN0IE1BWF9QQVNTRVMgPSAyMDtcbiAgZm9yIChsZXQgcGFzcyA9IDA7IHBhc3MgPCBNQVhfUEFTU0VTOyBwYXNzKyspIHtcbiAgICBsZXQgbW92ZWRBbnkgPSBmYWxzZTtcblxuICAgIGZvciAoY29uc3QgY2ggb2Ygb3JkZXJlZENoYW1iZXJzKSB7XG4gICAgICBpZiAoc3RhdGUuc3RhdHVzICE9PSAnYWN0aXZlJykgYnJlYWs7XG4gICAgICBjb25zdCBpdGVtcyA9IHN0YXRlLmNvbnRlbnRzW2NoLmlkXTtcbiAgICAgIGlmICghaXRlbXMgfHwgaXRlbXMubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblxuICAgICAgLy8gRmluZCBhbGwgb3BlbiBvdXRnb2luZyBjaHV0ZXMgZnJvbSB0aGlzIGNoYW1iZXJcbiAgICAgIGNvbnN0IG9wZW5DaHV0ZXMgPSBwdXp6bGUuY2h1dGVzLmZpbHRlcihcbiAgICAgICAgKGN0KSA9PiBjdC5mcm9tID09PSBjaC5pZCAmJiBpc0NodXRlT3BlbihjdCwgc3RhdGUpLFxuICAgICAgKTtcbiAgICAgIGlmIChvcGVuQ2h1dGVzLmxlbmd0aCA9PT0gMCkgY29udGludWU7XG5cbiAgICAgIC8vIE1vdmFibGUgc3Vic3RhbmNlczogZXZlcnl0aGluZyBleGNlcHQgJ3N0b25lJyAoY29vbGVkIG9ic2lkaWFuIHN0YXlzIGFzIHNhZmUgZmxvb3Ivcm9jaylcbiAgICAgIGNvbnN0IG1vdmFibGUgPSBpdGVtcy5maWx0ZXIoKHMpID0+IHMgIT09ICdzdG9uZScpO1xuICAgICAgaWYgKG1vdmFibGUubGVuZ3RoID09PSAwKSBjb250aW51ZTtcblxuICAgICAgLy8gS2VlcCBzdG9uZSBpbiBwbGFjZVxuICAgICAgc3RhdGUuY29udGVudHNbY2guaWRdID0gaXRlbXMuZmlsdGVyKChzKSA9PiBzID09PSAnc3RvbmUnKTtcblxuICAgICAgLy8gUHJpb3JpdHkgb3JkZXI6IHdhdGVyIGZsb3dzIGZpcnN0IHNvIGlmIHdhdGVyICYgZ2VtL2tleSBkcm9wIHRvZ2V0aGVyLCB3YXRlciBjb29scyBmaXJzdFxuICAgICAgY29uc3QgcHJpb3JpdHk6IFJlY29yZDxTdWJzdGFuY2UsIG51bWJlcj4gPSB7XG4gICAgICAgIHdhdGVyOiAwLFxuICAgICAgICBsYXZhOiAxLFxuICAgICAgICBib21iOiAyLFxuICAgICAgICBrZXk6IDMsXG4gICAgICAgIGdlbTogNCxcbiAgICAgICAgc3RvbmU6IDUsXG4gICAgICB9O1xuICAgICAgbW92YWJsZS5zb3J0KChhLCBiKSA9PiBwcmlvcml0eVthXSAtIHByaW9yaXR5W2JdKTtcblxuICAgICAgZm9yIChjb25zdCBzdWIgb2YgbW92YWJsZSkge1xuICAgICAgICBpZiAob3BlbkNodXRlcy5sZW5ndGggPT09IDEpIHtcbiAgICAgICAgICBjb25zdCBjdCA9IG9wZW5DaHV0ZXNbMF07XG4gICAgICAgICAgY29uc3QgdGFyZ2V0SWQgPSBjdC50bztcbiAgICAgICAgICBzdGF0ZS5jb250ZW50c1t0YXJnZXRJZF0ucHVzaChzdWIpO1xuICAgICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ21vdmUnLCBzdWJzdGFuY2U6IHN1YiwgZnJvbTogY2guaWQsIHRvOiB0YXJnZXRJZCwgY2h1dGVJZDogY3QuaWQgfSk7XG4gICAgICAgICAgbW92ZWRBbnkgPSB0cnVlO1xuICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgIC8vIE11bHRpcGxlIG9wZW4gZXhpdHMgZnJvbSBvbmUgY2hhbWJlcjpcbiAgICAgICAgICAvLyBGbHVpZHMgKHdhdGVyL2xhdmEpIHNwbGl0IGludG8gYWxsIG9wZW4gZXhpdHM7IHNvbGlkIG9iamVjdHMgKGdlbS9ib21iL2tleSlcbiAgICAgICAgICAvLyB0YWtlIHRoZSBzdGVlcGVzdCAvIHByaW9yaXR5IGNodXRlIChtaXJyb3ItaW52YXJpYW50KS5cbiAgICAgICAgICBpZiAoc3ViID09PSAnd2F0ZXInIHx8IHN1YiA9PT0gJ2xhdmEnKSB7XG4gICAgICAgICAgICBmb3IgKGNvbnN0IGN0IG9mIG9wZW5DaHV0ZXMpIHtcbiAgICAgICAgICAgICAgaWYgKCFzdGF0ZS5jb250ZW50c1tjdC50b10uaW5jbHVkZXMoc3ViKSkge1xuICAgICAgICAgICAgICAgIHN0YXRlLmNvbnRlbnRzW2N0LnRvXS5wdXNoKHN1Yik7XG4gICAgICAgICAgICAgIH1cbiAgICAgICAgICAgICAgZXZlbnRzLnB1c2goeyB0eXBlOiAnbW92ZScsIHN1YnN0YW5jZTogc3ViLCBmcm9tOiBjaC5pZCwgdG86IGN0LnRvLCBjaHV0ZUlkOiBjdC5pZCB9KTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICAgIG1vdmVkQW55ID0gdHJ1ZTtcbiAgICAgICAgICB9IGVsc2Uge1xuICAgICAgICAgICAgY29uc3Qgc29ydGVkRXhpdHMgPSBbLi4ub3BlbkNodXRlc10uc29ydCgoYSwgYikgPT4ge1xuICAgICAgICAgICAgICBjb25zdCBjYSA9IGNoYW1iZXJCeUlkLmdldChhLnRvKSE7XG4gICAgICAgICAgICAgIGNvbnN0IGNiID0gY2hhbWJlckJ5SWQuZ2V0KGIudG8pITtcbiAgICAgICAgICAgICAgY29uc3QgZHhhID0gTWF0aC5hYnMoY2EueCAtIGNoLngpO1xuICAgICAgICAgICAgICBjb25zdCBkeGIgPSBNYXRoLmFicyhjYi54IC0gY2gueCk7XG4gICAgICAgICAgICAgIGlmIChNYXRoLmFicyhkeGEgLSBkeGIpID4gMC4wMTUpIHJldHVybiBkeGEgLSBkeGI7XG4gICAgICAgICAgICAgIGNvbnN0IHBhID0gYS5wcmlvcml0eSA/PyAwO1xuICAgICAgICAgICAgICBjb25zdCBwYiA9IGIucHJpb3JpdHkgPz8gMDtcbiAgICAgICAgICAgICAgaWYgKHBhICE9PSBwYikgcmV0dXJuIHBhIC0gcGI7XG4gICAgICAgICAgICAgIHJldHVybiBhLmlkLmxvY2FsZUNvbXBhcmUoYi5pZCk7XG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICAgIGNvbnN0IGN0ID0gc29ydGVkRXhpdHNbMF07XG4gICAgICAgICAgICBjb25zdCB0YXJnZXRJZCA9IGN0LnRvO1xuICAgICAgICAgICAgc3RhdGUuY29udGVudHNbdGFyZ2V0SWRdLnB1c2goc3ViKTtcbiAgICAgICAgICAgIGV2ZW50cy5wdXNoKHsgdHlwZTogJ21vdmUnLCBzdWJzdGFuY2U6IHN1YiwgZnJvbTogY2guaWQsIHRvOiB0YXJnZXRJZCwgY2h1dGVJZDogY3QuaWQgfSk7XG4gICAgICAgICAgICBtb3ZlZEFueSA9IHRydWU7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG5cbiAgICAgIGNvbnN0IHVubG9ja2VkID0gcmVzb2x2ZUNoYW1iZXJSZWFjdGlvbnMocHV6emxlLCBzdGF0ZSwgZXZlbnRzKTtcbiAgICAgIGlmICh1bmxvY2tlZCkgbW92ZWRBbnkgPSB0cnVlO1xuICAgICAgaWYgKHN0YXRlLnN0YXR1cyAhPT0gJ2FjdGl2ZScpIGJyZWFrO1xuICAgIH1cblxuICAgIGlmICghbW92ZWRBbnkgfHwgc3RhdGUuc3RhdHVzICE9PSAnYWN0aXZlJykgYnJlYWs7XG4gIH1cblxuICByZXR1cm4geyBuZXh0U3RhdGU6IHN0YXRlLCBldmVudHMgfTtcbn1cblxuLyoqXG4gKiBFeGFjdCBkaXNjcmV0ZSBzdGF0ZSB0cmFuc2l0aW9uIHdoZW4gcGxheWVyIHB1bGxzIGEgcGluLlxuICovXG5leHBvcnQgZnVuY3Rpb24gc2ltdWxhdGVQaW5QdWxsKFxuICBwdXp6bGU6IFB1enpsZURlZixcbiAgY3VycmVudDogUHV6emxlU3RhdGUsXG4gIHBpbklkOiBzdHJpbmcsXG4pOiBUcmFuc2l0aW9uUmVzdWx0IHtcbiAgaWYgKGN1cnJlbnQuc3RhdHVzICE9PSAnYWN0aXZlJykge1xuICAgIHJldHVybiB7IG5leHRTdGF0ZTogY3VycmVudCwgZXZlbnRzOiBbXSB9O1xuICB9XG4gIGNvbnN0IGxpbmtlZElkcyA9IGdldExpbmtlZFBpbklkcyhwdXp6bGUsIHBpbklkKS5maWx0ZXIoXG4gICAgKGlkKSA9PiAhY3VycmVudC5wdWxsZWRQaW5zLmhhcyhpZCksXG4gICk7XG4gIGlmIChsaW5rZWRJZHMubGVuZ3RoID09PSAwKSB7XG4gICAgcmV0dXJuIHsgbmV4dFN0YXRlOiBjdXJyZW50LCBldmVudHM6IFtdIH07XG4gIH1cblxuICBjb25zdCBuZXh0UHVsbGVkID0gbmV3IFNldChjdXJyZW50LnB1bGxlZFBpbnMpO1xuICBmb3IgKGNvbnN0IGlkIG9mIGxpbmtlZElkcykgbmV4dFB1bGxlZC5hZGQoaWQpO1xuXG4gIGNvbnN0IGV2ZW50czogRmxvd0V2ZW50W10gPSBbeyB0eXBlOiAncGluX3B1bGwnLCBwaW5JZHM6IGxpbmtlZElkcyB9XTtcbiAgY29uc3QgaW50ZXJpbTogUHV6emxlU3RhdGUgPSB7XG4gICAgcHVsbGVkUGluczogbmV4dFB1bGxlZCxcbiAgICBjb250ZW50czogY2xvbmVDb250ZW50cyhjdXJyZW50LmNvbnRlbnRzKSxcbiAgICBrZXlVbmxvY2tlZDogY3VycmVudC5rZXlVbmxvY2tlZCxcbiAgICBzdGF0dXM6IGN1cnJlbnQuc3RhdHVzLFxuICAgIGdlbXNDb2xsZWN0ZWQ6IGN1cnJlbnQuZ2Vtc0NvbGxlY3RlZCxcbiAgICB0b3RhbEdlbXM6IGN1cnJlbnQudG90YWxHZW1zLFxuICB9O1xuXG4gIHJldHVybiBzZXR0bGVTdGF0ZShwdXp6bGUsIGludGVyaW0sIGV2ZW50cyk7XG59XG5cbmZ1bmN0aW9uIHN0YXRlS2V5KHB1enpsZTogUHV6emxlRGVmLCBzOiBQdXp6bGVTdGF0ZSk6IHN0cmluZyB7XG4gIGNvbnN0IHBpbnMgPSBwdXp6bGUucGluc1xuICAgIC5tYXAoKHApID0+IChzLnB1bGxlZFBpbnMuaGFzKHAuaWQpID8gJzEnIDogJzAnKSlcbiAgICAuam9pbignJyk7XG4gIGNvbnN0IHJvb21zID0gcHV6emxlLmNoYW1iZXJzXG4gICAgLm1hcCgoYykgPT4gYCR7Yy5pZH06JHtbLi4uKHMuY29udGVudHNbYy5pZF0gfHwgW10pXS5zb3J0KCkuam9pbignLCcpfWApXG4gICAgLmpvaW4oJ3wnKTtcbiAgcmV0dXJuIGAke3Muc3RhdHVzfSMke3Mua2V5VW5sb2NrZWQgPyAnSzEnIDogJ0swJ30jJHtzLmdlbXNDb2xsZWN0ZWR9IyR7cGluc30jJHtyb29tc31gO1xufVxuXG4vKipcbiAqIEV4YWN0IEJGUyBzb2x2ZXIgdXNpbmcgdGhlIGlkZW50aWNhbCBgc2ltdWxhdGVQaW5QdWxsYCBsb2dpYy5cbiAqIFJldHVybnMgdGhlIHNob3J0ZXN0IHdpbm5pbmcgc2VxdWVuY2Ugb2YgcGluIElEcyBmcm9tIGBzdGFydFN0YXRlYCwgb3IgYG51bGxgIGlmIHVuc29sdmFibGUuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzb2x2ZUZyb21TdGF0ZShcbiAgcHV6emxlOiBQdXp6bGVEZWYsXG4gIHN0YXJ0U3RhdGU6IFB1enpsZVN0YXRlLFxuKTogc3RyaW5nW10gfCBudWxsIHtcbiAgaWYgKHN0YXJ0U3RhdGUuc3RhdHVzID09PSAnd29uJykgcmV0dXJuIFtdO1xuICBpZiAoc3RhcnRTdGF0ZS5zdGF0dXMgPT09ICdsb3N0JykgcmV0dXJuIG51bGw7XG5cbiAgY29uc3QgdmlzaXRlZCA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBxdWV1ZTogQXJyYXk8eyBzdGF0ZTogUHV6emxlU3RhdGU7IHBhdGg6IHN0cmluZ1tdIH0+ID0gW1xuICAgIHsgc3RhdGU6IHN0YXJ0U3RhdGUsIHBhdGg6IFtdIH0sXG4gIF07XG4gIHZpc2l0ZWQuYWRkKHN0YXRlS2V5KHB1enpsZSwgc3RhcnRTdGF0ZSkpO1xuXG4gIGxldCBoZWFkID0gMDtcbiAgY29uc3QgTUFYX05PREVTID0gMjQwMDtcblxuICB3aGlsZSAoaGVhZCA8IHF1ZXVlLmxlbmd0aCAmJiB2aXNpdGVkLnNpemUgPCBNQVhfTk9ERVMpIHtcbiAgICBjb25zdCB7IHN0YXRlLCBwYXRoIH0gPSBxdWV1ZVtoZWFkKytdO1xuXG4gICAgLy8gRGVkdXBsaWNhdGUgbGlua2VkIHBpbiBncm91cHMgc28gd2Ugb25seSBicmFuY2ggb25jZSBwZXIgbGlua2VkIGFjdGlvblxuICAgIGNvbnN0IHNlZW5Hcm91cHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgICBmb3IgKGNvbnN0IHBpbiBvZiBwdXp6bGUucGlucykge1xuICAgICAgaWYgKHN0YXRlLnB1bGxlZFBpbnMuaGFzKHBpbi5pZCkpIGNvbnRpbnVlO1xuICAgICAgY29uc3QgZ3JvdXBLZXkgPSBwaW4ubGlua0dyb3VwID8gYEc6JHtwaW4ubGlua0dyb3VwfWAgOiBgUDoke3Bpbi5pZH1gO1xuICAgICAgaWYgKHNlZW5Hcm91cHMuaGFzKGdyb3VwS2V5KSkgY29udGludWU7XG4gICAgICBzZWVuR3JvdXBzLmFkZChncm91cEtleSk7XG5cbiAgICAgIGNvbnN0IHsgbmV4dFN0YXRlIH0gPSBzaW11bGF0ZVBpblB1bGwocHV6emxlLCBzdGF0ZSwgcGluLmlkKTtcbiAgICAgIGlmIChuZXh0U3RhdGUuc3RhdHVzID09PSAnd29uJykge1xuICAgICAgICByZXR1cm4gWy4uLnBhdGgsIHBpbi5pZF07XG4gICAgICB9XG4gICAgICBpZiAobmV4dFN0YXRlLnN0YXR1cyA9PT0gJ2xvc3QnKSBjb250aW51ZTtcblxuICAgICAgY29uc3Qga2V5ID0gc3RhdGVLZXkocHV6emxlLCBuZXh0U3RhdGUpO1xuICAgICAgaWYgKCF2aXNpdGVkLmhhcyhrZXkpKSB7XG4gICAgICAgIHZpc2l0ZWQuYWRkKGtleSk7XG4gICAgICAgIHF1ZXVlLnB1c2goeyBzdGF0ZTogbmV4dFN0YXRlLCBwYXRoOiBbLi4ucGF0aCwgcGluLmlkXSB9KTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICByZXR1cm4gbnVsbDtcbn1cblxuLyoqXG4gKiBDaGVja3MgaWYgdGhlIHB1enpsZSBoYXMgYXQgbGVhc3Qgb25lIGxvc2luZyBvciBkZWFkLWVuZCBtb3ZlIGZyb20gdGhlIGluaXRpYWwgc3RhdGVcbiAqIChlbnN1cmVzIHRoZSBwbGF5ZXIgbXVzdCBhY3R1YWxseSB0aGluayBhYm91dCBvcmRlciwgcmF0aGVyIHRoYW4gcHVsbGluZyByYW5kb21seSkuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBoYXNPcmRlckNvbnN0cmFpbnQocHV6emxlOiBQdXp6bGVEZWYpOiBib29sZWFuIHtcbiAgY29uc3QgaW5pdCA9IGNyZWF0ZUluaXRpYWxTdGF0ZShwdXp6bGUpO1xuICBpZiAoaW5pdC5zdGF0dXMgIT09ICdhY3RpdmUnKSByZXR1cm4gZmFsc2U7XG4gIGNvbnN0IHNlZW5Hcm91cHMgPSBuZXcgU2V0PHN0cmluZz4oKTtcbiAgZm9yIChjb25zdCBwaW4gb2YgcHV6emxlLnBpbnMpIHtcbiAgICBjb25zdCBnS2V5ID0gcGluLmxpbmtHcm91cCA/IGBHOiR7cGluLmxpbmtHcm91cH1gIDogYFA6JHtwaW4uaWR9YDtcbiAgICBpZiAoc2Vlbkdyb3Vwcy5oYXMoZ0tleSkpIGNvbnRpbnVlO1xuICAgIHNlZW5Hcm91cHMuYWRkKGdLZXkpO1xuXG4gICAgY29uc3QgeyBuZXh0U3RhdGUgfSA9IHNpbXVsYXRlUGluUHVsbChwdXp6bGUsIGluaXQsIHBpbi5pZCk7XG4gICAgaWYgKG5leHRTdGF0ZS5zdGF0dXMgPT09ICdsb3N0JykgcmV0dXJuIHRydWU7XG4gICAgLy8gQWxzbyBjb3VudCBpZiBwdWxsaW5nIHRoaXMgcGluIGNyZWF0ZXMgYSBkZWFkLWVuZCFcbiAgICBpZiAobmV4dFN0YXRlLnN0YXR1cyA9PT0gJ2FjdGl2ZScgJiYgc29sdmVGcm9tU3RhdGUocHV6emxlLCBuZXh0U3RhdGUpID09PSBudWxsKSB7XG4gICAgICByZXR1cm4gdHJ1ZTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGZhbHNlO1xufVxuXG4vKipcbiAqIFJldHVybnMgdGhlIG9wdGltYWwgbmV4dCBwaW4gSUQgdG8gcHVsbCBmcm9tIHRoZSBjdXJyZW50IHN0YXRlLCBvciBudWxsIGlmIGRlYWQtZW5kLlxuICovXG5leHBvcnQgZnVuY3Rpb24gZ2V0SGludFBpbihwdXp6bGU6IFB1enpsZURlZiwgc3RhdGU6IFB1enpsZVN0YXRlKTogc3RyaW5nIHwgbnVsbCB7XG4gIGNvbnN0IHNvbCA9IHNvbHZlRnJvbVN0YXRlKHB1enpsZSwgc3RhdGUpO1xuICBpZiAoIXNvbCB8fCBzb2wubGVuZ3RoID09PSAwKSByZXR1cm4gbnVsbDtcbiAgcmV0dXJuIHNvbFswXTtcbn1cblxuLyoqXG4gKiBDb21wdXRlcyBhIGNhbm9uaWNhbCBzdHJ1Y3R1cmFsIGlzb21vcnBoaXNtIHNpZ25hdHVyZSB1c2luZyAxLVdMIGdyYXBoIGNvbG9yIHJlZmluZW1lbnQuXG4gKiBJbnZhcmlhbnQgdG86XG4gKiAtIEhvcml6b250YWwgbWlycm9yaW5nIChsZWZ0L3JpZ2h0IGZsaXApXG4gKiAtIENvb3JkaW5hdGUgc2hpZnRzIC8gc2NhbGluZ1xuICogLSBDaGFtYmVyL2NodXRlL3BpbiBJRCByZW5hbWluZ1xuICogLSBIYXphcmQgc3Vic3RpdHV0aW9uICgnbGF2YScgYW5kICdib21iJyBhcmUgdW5pZmllZCBhcyAnaGF6YXJkJylcbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGNvbXB1dGVJc29tb3JwaGlzbVNpZ25hdHVyZShcbiAgY2hhbWJlcnM6IFB1enpsZURlZlsnY2hhbWJlcnMnXSxcbiAgY2h1dGVzOiBQdXp6bGVEZWZbJ2NodXRlcyddLFxuICBwaW5zOiBQdXp6bGVEZWZbJ3BpbnMnXSxcbiAgaW5pdGlhbENvbnRlbnRzOiBQdXp6bGVEZWZbJ2luaXRpYWxDb250ZW50cyddLFxuKTogc3RyaW5nIHtcbiAgY29uc3QgcGluTWFwID0gbmV3IE1hcChwaW5zLm1hcCgocCkgPT4gW3AuaWQsIHBdKSk7XG5cbiAgY29uc3QgY2Fub25pY2FsU3Vic3RhbmNlID0gKHM6IFN1YnN0YW5jZSk6IHN0cmluZyA9PiB7XG4gICAgaWYgKHMgPT09ICdsYXZhJyB8fCBzID09PSAnYm9tYicpIHJldHVybiAnaGF6YXJkJztcbiAgICByZXR1cm4gcztcbiAgfTtcblxuICAvLyBJbml0aWFsIGNoYW1iZXIgY29sb3JzOiByb2xlICsgc29ydGVkIGNhbm9uaWNhbCBzdWJzdGFuY2VzXG4gIGxldCBjb2xvcnMgPSBuZXcgTWFwPHN0cmluZywgc3RyaW5nPigpO1xuICBmb3IgKGNvbnN0IGNoIG9mIGNoYW1iZXJzKSB7XG4gICAgY29uc3Qgc3VicyA9IChpbml0aWFsQ29udGVudHNbY2guaWRdIHx8IFtdKVxuICAgICAgLm1hcChjYW5vbmljYWxTdWJzdGFuY2UpXG4gICAgICAuc29ydCgpXG4gICAgICAuam9pbignLCcpO1xuICAgIGNvbG9ycy5zZXQoY2guaWQsIGAke2NoLnJvbGV9WyR7c3Vic31dYCk7XG4gIH1cblxuICAvLyBFZGdlIGZlYXR1cmUgdGFnXG4gIGNvbnN0IGVkZ2VUYWcgPSAoY3Q6IENodXRlRGVmKTogc3RyaW5nID0+IHtcbiAgICBjb25zdCBwID0gY3QucGluSWQgPyBwaW5NYXAuZ2V0KGN0LnBpbklkKSA6IHVuZGVmaW5lZDtcbiAgICBjb25zdCBwaW5LaW5kID0gIXAgPyAnTycgOiBwLmxpbmtHcm91cCA/ICdMJyA6ICdQJztcbiAgICBjb25zdCBsb2NrS2luZCA9IGN0LmxvY2tlZEJ5S2V5ID8gJ0snIDogJy0nO1xuICAgIHJldHVybiBgJHtwaW5LaW5kfSR7bG9ja0tpbmR9YDtcbiAgfTtcblxuICAvLyBGYXN0IGRldGVybWluaXN0aWMgMzItYml0IEZOVi0xYSBoYXNoIGhlbHBlclxuICBjb25zdCBmbnYzMiA9IChzOiBzdHJpbmcpOiBzdHJpbmcgPT4ge1xuICAgIGxldCBoID0gMHg4MTFjOWRjNTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IHMubGVuZ3RoOyBpKyspIHtcbiAgICAgIGggPSBNYXRoLmltdWwoaCBeIHMuY2hhckNvZGVBdChpKSwgMHgwMTAwMDE5MykgPj4+IDA7XG4gICAgfVxuICAgIHJldHVybiBoLnRvU3RyaW5nKDE2KS5wYWRTdGFydCg4LCAnMCcpO1xuICB9O1xuXG4gIC8vIDQgcm91bmRzIG9mIFdlaXNmZWlsZXItTGVobWFuIHJlZmluZW1lbnQgcHJlc2VydmluZyBzZW1hbnRpYyBjb2xvciBoYXNoZXNcbiAgZm9yIChsZXQgaXRlciA9IDA7IGl0ZXIgPCA0OyBpdGVyKyspIHtcbiAgICBjb25zdCBuZXh0Q29sb3JzID0gbmV3IE1hcDxzdHJpbmcsIHN0cmluZz4oKTtcbiAgICBmb3IgKGNvbnN0IGNoIG9mIGNoYW1iZXJzKSB7XG4gICAgICBjb25zdCBvdXRzID0gY2h1dGVzXG4gICAgICAgIC5maWx0ZXIoKGN0KSA9PiBjdC5mcm9tID09PSBjaC5pZClcbiAgICAgICAgLm1hcCgoY3QpID0+IGA+JHtlZGdlVGFnKGN0KX06JHtjb2xvcnMuZ2V0KGN0LnRvKSA/PyAnJ31gKVxuICAgICAgICAuc29ydCgpXG4gICAgICAgIC5qb2luKCc7Jyk7XG4gICAgICBjb25zdCBpbnMgPSBjaHV0ZXNcbiAgICAgICAgLmZpbHRlcigoY3QpID0+IGN0LnRvID09PSBjaC5pZClcbiAgICAgICAgLm1hcCgoY3QpID0+IGA8JHtlZGdlVGFnKGN0KX06JHtjb2xvcnMuZ2V0KGN0LmZyb20pID8/ICcnfWApXG4gICAgICAgIC5zb3J0KClcbiAgICAgICAgLmpvaW4oJzsnKTtcbiAgICAgIG5leHRDb2xvcnMuc2V0KGNoLmlkLCBmbnYzMihgJHtjb2xvcnMuZ2V0KGNoLmlkKX0oJHtpbnN9fCR7b3V0c30pYCkpO1xuICAgIH1cbiAgICBjb2xvcnMgPSBuZXh0Q29sb3JzO1xuICB9XG5cbiAgLy8gSW5jbHVkZSBsaW5rZWQtZ3JvdXAgc3RydWN0dXJhbCBtdWx0aXNldCAoc2l6ZXMgb2YgZWFjaCBsaW5rZWQgZ3JvdXApXG4gIGNvbnN0IGxpbmtHcm91cENvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gIGZvciAoY29uc3QgcCBvZiBwaW5zKSB7XG4gICAgaWYgKHAubGlua0dyb3VwKSB7XG4gICAgICBsaW5rR3JvdXBDb3VudHMuc2V0KHAubGlua0dyb3VwLCAobGlua0dyb3VwQ291bnRzLmdldChwLmxpbmtHcm91cCkgPz8gMCkgKyAxKTtcbiAgICB9XG4gIH1cbiAgY29uc3QgbGlua1Byb2ZpbGUgPSBBcnJheS5mcm9tKGxpbmtHcm91cENvdW50cy52YWx1ZXMoKSkuc29ydCgpLmpvaW4oJywnKTtcbiAgY29uc3Qgbm9kZVByb2ZpbGUgPSBBcnJheS5mcm9tKGNvbG9ycy52YWx1ZXMoKSkuc29ydCgpLmpvaW4oJy4nKTtcblxuICAvLyBIYXNoIGRvd24gdG8gYSBjb21wYWN0IGRldGVybWluaXN0aWMgaGV4IHN0cmluZ1xuICBjb25zdCByYXcgPSBgUCR7cGlucy5sZW5ndGh9fExbJHtsaW5rUHJvZmlsZX1dfE5bJHtub2RlUHJvZmlsZX1dYDtcbiAgbGV0IGgxID0gMHg4MTFjOWRjNTtcbiAgbGV0IGgyID0gMHg5ZTM3NzliOTtcbiAgZm9yIChsZXQgaSA9IDA7IGkgPCByYXcubGVuZ3RoOyBpKyspIHtcbiAgICBjb25zdCBjID0gcmF3LmNoYXJDb2RlQXQoaSk7XG4gICAgaDEgPSBNYXRoLmltdWwoaDEgXiBjLCAweDAxMDAwMTkzKSA+Pj4gMDtcbiAgICBoMiA9IE1hdGguaW11bChoMiBeIChjICsgaSksIDB4ODVlYmNhNmIpID4+PiAwO1xuICB9XG4gIHJldHVybiBgJHtoMS50b1N0cmluZygxNikucGFkU3RhcnQoOCwgJzAnKX0ke2gyLnRvU3RyaW5nKDE2KS5wYWRTdGFydCg4LCAnMCcpfWA7XG59XG4iLCAiaW1wb3J0IHsgQVJDSEVUWVBFU19CWV9ESUZGSUNVTFRZLCB0eXBlIEFyY2hldHlwZUJsdWVwcmludCB9IGZyb20gJy4vYXJjaGV0eXBlcyc7XG5pbXBvcnQgeyBjcmVhdGVCYWdSbmcsIGNyZWF0ZVF1ZXN0aW9uUm5nLCB0eXBlIERldGVybWluaXN0aWNSbmcgfSBmcm9tICcuL3BybmcnO1xuaW1wb3J0IHtcbiAgY29tcHV0ZUlzb21vcnBoaXNtU2lnbmF0dXJlLFxuICBjcmVhdGVJbml0aWFsU3RhdGUsXG4gIGhhc09yZGVyQ29uc3RyYWludCxcbiAgc29sdmVGcm9tU3RhdGUsXG59IGZyb20gJy4vc29sdmVyJztcbmltcG9ydCB0eXBlIHtcbiAgRGlmZmljdWx0eSxcbiAgR2FtZU1vZGUsXG4gIE9wZW5pbmdSb2xlLFxuICBQdXp6bGVEZWYsXG4gIFNvbHV0aW9uUGF0dGVybixcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBBcmNoZXR5cGVNZXRhIHtcbiAgaW5kZXg6IG51bWJlcjtcbiAgYXJjaGV0eXBlSWQ6IHN0cmluZztcbiAgZGlmZmljdWx0eTogRGlmZmljdWx0eTtcbiAgb3BlbmluZ1JvbGU6IE9wZW5pbmdSb2xlO1xuICBzb2x1dGlvblBhdHRlcm46IFNvbHV0aW9uUGF0dGVybjtcbiAgaXNvbW9ycGhpc21TaWc6IHN0cmluZztcbiAgYnVpbGRlcjogKCkgPT4gQXJjaGV0eXBlQmx1ZXByaW50O1xufVxuXG5jb25zdCBNQVhfR0VORVJBVElPTl9BVFRFTVBUUyA9IDEyO1xuXG4vKipcbiAqIExhemlseSBpbml0aWFsaXplZCBjYXRhbG9nIG9mIGFsbCBhcmNoZXR5cGVzIHBlciBkaWZmaWN1bHR5IHdpdGggdGhlaXIgY2Fub25pY2FsXG4gKiAxLVdMIHN0cnVjdHVyYWwgaXNvbW9ycGhpc20gc2lnbmF0dXJlcy5cbiAqL1xubGV0IGNhY2hlZENhdGFsb2c6IFJlY29yZDxEaWZmaWN1bHR5LCBBcmNoZXR5cGVNZXRhW10+IHwgbnVsbCA9IG51bGw7XG5cbmZ1bmN0aW9uIGdldENhdGFsb2coKTogUmVjb3JkPERpZmZpY3VsdHksIEFyY2hldHlwZU1ldGFbXT4ge1xuICBpZiAoY2FjaGVkQ2F0YWxvZykgcmV0dXJuIGNhY2hlZENhdGFsb2c7XG4gIGNvbnN0IGJ1aWxkRm9yID0gKGRpZmY6IERpZmZpY3VsdHkpOiBBcmNoZXR5cGVNZXRhW10gPT5cbiAgICBBUkNIRVRZUEVTX0JZX0RJRkZJQ1VMVFlbZGlmZl0ubWFwKChidWlsZGVyLCBpbmRleCkgPT4ge1xuICAgICAgY29uc3QgYnAgPSBidWlsZGVyKCk7XG4gICAgICBjb25zdCBpc29tb3JwaGlzbVNpZyA9IGNvbXB1dGVJc29tb3JwaGlzbVNpZ25hdHVyZShcbiAgICAgICAgYnAuY2hhbWJlcnMsXG4gICAgICAgIGJwLmNodXRlcyxcbiAgICAgICAgYnAucGlucyxcbiAgICAgICAgYnAuaW5pdGlhbENvbnRlbnRzLFxuICAgICAgKTtcbiAgICAgIHJldHVybiB7XG4gICAgICAgIGluZGV4LFxuICAgICAgICBhcmNoZXR5cGVJZDogYnAuYXJjaGV0eXBlSWQsXG4gICAgICAgIGRpZmZpY3VsdHk6IGRpZmYsXG4gICAgICAgIG9wZW5pbmdSb2xlOiBicC5vcGVuaW5nUm9sZSxcbiAgICAgICAgc29sdXRpb25QYXR0ZXJuOiBicC5zb2x1dGlvblBhdHRlcm4sXG4gICAgICAgIGlzb21vcnBoaXNtU2lnLFxuICAgICAgICBidWlsZGVyLFxuICAgICAgfTtcbiAgICB9KTtcblxuICBjYWNoZWRDYXRhbG9nID0ge1xuICAgIGVhc3k6IGJ1aWxkRm9yKCdlYXN5JyksXG4gICAgbm9ybWFsOiBidWlsZEZvcignbm9ybWFsJyksXG4gICAgaGFyZDogYnVpbGRGb3IoJ2hhcmQnKSxcbiAgfTtcbiAgcmV0dXJuIGNhY2hlZENhdGFsb2c7XG59XG5cbi8qKlxuICogTWlycm9ycyBhIGJsdWVwcmludCBob3Jpem9udGFsbHkgYXJvdW5kIHggPSAwLjUgd2hpbGUgcHJlc2VydmluZyBleGFjdCBkaXNjcmV0ZSBiZWhhdmlvci5cbiAqL1xuZnVuY3Rpb24gbWlycm9yQmx1ZXByaW50KGJwOiBBcmNoZXR5cGVCbHVlcHJpbnQpOiBBcmNoZXR5cGVCbHVlcHJpbnQge1xuICByZXR1cm4ge1xuICAgIC4uLmJwLFxuICAgIGNoYW1iZXJzOiBicC5jaGFtYmVycy5tYXAoKGMpID0+ICh7XG4gICAgICAuLi5jLFxuICAgICAgeDogTnVtYmVyKCgxIC0gYy54KS50b0ZpeGVkKDQpKSxcbiAgICB9KSksXG4gICAgY2h1dGVzOiBicC5jaHV0ZXMubWFwKChjdCkgPT4gKHsgLi4uY3QgfSkpLFxuICAgIHBpbnM6IGJwLnBpbnMubWFwKChwKSA9PiAoe1xuICAgICAgLi4ucCxcbiAgICAgIHNpZGU6IHAuc2lkZSA9PT0gJ2xlZnQnID8gJ3JpZ2h0JyA6ICdsZWZ0JyxcbiAgICB9KSksXG4gICAgaW5pdGlhbENvbnRlbnRzOiBPYmplY3QuZnJvbUVudHJpZXMoXG4gICAgICBPYmplY3QuZW50cmllcyhicC5pbml0aWFsQ29udGVudHMpLm1hcCgoW2ssIHZdKSA9PiBbaywgWy4uLnZdXSksXG4gICAgKSxcbiAgfTtcbn1cblxuLyoqXG4gKiBEZXRlcm1pbmVzIHdoaWNoIGRpZmZpY3VsdHkgcG9vbCBpcyB1c2VkIGZvciBhIDEtYmFzZWQgcXVlc3Rpb25OdW1iZXIgaW4gYSBnaXZlbiBtb2RlLlxuICovXG5leHBvcnQgZnVuY3Rpb24gcmVzb2x2ZVF1ZXN0aW9uRGlmZmljdWx0eShcbiAgbW9kZTogR2FtZU1vZGUsXG4gIHNlbGVjdGVkRGlmZmljdWx0eTogRGlmZmljdWx0eSxcbiAgcXVlc3Rpb25OdW1iZXI6IG51bWJlcixcbik6IERpZmZpY3VsdHkge1xuICBpZiAobW9kZSA9PT0gJ3JlbGF4ZWQnKSB7XG4gICAgcmV0dXJuIHNlbGVjdGVkRGlmZmljdWx0eTtcbiAgfVxuICAvLyBjaGFsbGVuZ2U2MCAmIGVuZGxlc3M6IHNtb290aCBwcm9ncmVzc2l2ZSByYW1wIHRocm91Z2ggZWFzeSAtPiBub3JtYWwgLT4gaGFyZFxuICBpZiAocXVlc3Rpb25OdW1iZXIgPD0gMykgcmV0dXJuICdlYXN5JztcbiAgaWYgKHF1ZXN0aW9uTnVtYmVyIDw9IDcpIHJldHVybiAnbm9ybWFsJztcbiAgcmV0dXJuICdoYXJkJztcbn1cblxuaW50ZXJmYWNlIFByZXZDb25zdHJhaW50cyB7XG4gIGFyY2hldHlwZUlkOiBzdHJpbmcgfCBudWxsO1xuICBpc29tb3JwaGlzbVNpZzogc3RyaW5nIHwgbnVsbDtcbiAgb3BlbmluZ1JvbGU6IE9wZW5pbmdSb2xlIHwgbnVsbDtcbiAgc29sdXRpb25QYXR0ZXJuOiBTb2x1dGlvblBhdHRlcm4gfCBudWxsO1xufVxuXG4vKipcbiAqIEJ1aWxkcyBvbmUgZnVsbCBkZXRlcm1pbmlzdGljIGJhZyAoMSBwZXJtdXRhdGlvbiBvZiBhbGwgMTIgYXJjaGV0eXBlcyBpbiBgcG9vbERpZmZgKVxuICogd2hpbGUgYXZvaWRpbmcgY29uc2VjdXRpdmUgZHVwbGljYXRlcyBvZiBpc29tb3JwaGlzbVNpZywgb3BlbmluZ1JvbGUsIG9yIHNvbHV0aW9uUGF0dGVyblxuICogYm90aCB3aXRoaW4gdGhlIGJhZyBhbmQgYWNyb3NzIHRoZSBib3VuZGFyeSBmcm9tIGBwcmV2YC5cbiAqL1xuZnVuY3Rpb24gYnVpbGRPcmRlcmVkQmFnKFxuICBwb29sOiBBcmNoZXR5cGVNZXRhW10sXG4gIHJuZzogRGV0ZXJtaW5pc3RpY1JuZyxcbiAgcHJldjogUHJldkNvbnN0cmFpbnRzLFxuKTogQXJjaGV0eXBlTWV0YVtdIHtcbiAgY29uc3QgcmVtYWluaW5nID0gcm5nLnNodWZmbGUocG9vbCk7XG4gIGNvbnN0IG9yZGVyZWQ6IEFyY2hldHlwZU1ldGFbXSA9IFtdO1xuICBsZXQgbGFzdDogUHJldkNvbnN0cmFpbnRzID0geyAuLi5wcmV2IH07XG5cbiAgY29uc3QgdmlvbGF0ZXMgPSAoXG4gICAgYTogUHJldkNvbnN0cmFpbnRzLFxuICAgIGI6IEFyY2hldHlwZU1ldGEsXG4gICAgbGV2ZWw6ICdzdHJpY3QnIHwgJ25vX2lzb19vcGVuJyB8ICdub19pc28nLFxuICApOiBib29sZWFuID0+IHtcbiAgICBpZiAoYS5hcmNoZXR5cGVJZCAmJiBhLmFyY2hldHlwZUlkID09PSBiLmFyY2hldHlwZUlkKSByZXR1cm4gdHJ1ZTtcbiAgICBpZiAoYS5pc29tb3JwaGlzbVNpZyAmJiBhLmlzb21vcnBoaXNtU2lnID09PSBiLmlzb21vcnBoaXNtU2lnKSByZXR1cm4gdHJ1ZTtcbiAgICBpZiAobGV2ZWwgPT09ICdub19pc28nKSByZXR1cm4gZmFsc2U7XG4gICAgaWYgKGEub3BlbmluZ1JvbGUgJiYgYS5vcGVuaW5nUm9sZSA9PT0gYi5vcGVuaW5nUm9sZSkgcmV0dXJuIHRydWU7XG4gICAgaWYgKGxldmVsID09PSAnbm9faXNvX29wZW4nKSByZXR1cm4gZmFsc2U7XG4gICAgaWYgKGEuc29sdXRpb25QYXR0ZXJuICYmIGEuc29sdXRpb25QYXR0ZXJuID09PSBiLnNvbHV0aW9uUGF0dGVybikgcmV0dXJuIHRydWU7XG4gICAgcmV0dXJuIGZhbHNlO1xuICB9O1xuXG4gIHdoaWxlIChyZW1haW5pbmcubGVuZ3RoID4gMCkge1xuICAgIC8vIENvdW50IHJlbWFpbmluZyBpdGVtcyBwZXIgb3BlbmluZ1JvbGUgdG8gZHJhaW4gZnJlcXVlbnQgYnVja2V0cyBmaXJzdCAocHJldmVudHMgdGFpbCBjbGFzaGVzKVxuICAgIGNvbnN0IG9wZW5Db3VudHMgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICAgIGZvciAoY29uc3QgaXRlbSBvZiByZW1haW5pbmcpIHtcbiAgICAgIG9wZW5Db3VudHMuc2V0KGl0ZW0ub3BlbmluZ1JvbGUsIChvcGVuQ291bnRzLmdldChpdGVtLm9wZW5pbmdSb2xlKSA/PyAwKSArIDEpO1xuICAgIH1cblxuICAgIGNvbnN0IHBpY2tCZXN0ID0gKGxldmVsOiAnc3RyaWN0JyB8ICdub19pc29fb3BlbicgfCAnbm9faXNvJyk6IG51bWJlciA9PiB7XG4gICAgICBsZXQgYmVzdElkeCA9IC0xO1xuICAgICAgbGV0IGJlc3RTY29yZSA9IC0xO1xuICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCByZW1haW5pbmcubGVuZ3RoOyBpKyspIHtcbiAgICAgICAgY29uc3QgaXRlbSA9IHJlbWFpbmluZ1tpXTtcbiAgICAgICAgaWYgKHZpb2xhdGVzKGxhc3QsIGl0ZW0sIGxldmVsKSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IHNjb3JlID0gb3BlbkNvdW50cy5nZXQoaXRlbS5vcGVuaW5nUm9sZSkgPz8gMDtcbiAgICAgICAgaWYgKHNjb3JlID4gYmVzdFNjb3JlKSB7XG4gICAgICAgICAgYmVzdFNjb3JlID0gc2NvcmU7XG4gICAgICAgICAgYmVzdElkeCA9IGk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICAgIHJldHVybiBiZXN0SWR4O1xuICAgIH07XG5cbiAgICBsZXQgcGlja0lkeCA9IHBpY2tCZXN0KCdzdHJpY3QnKTtcbiAgICBpZiAocGlja0lkeCA8IDApIHBpY2tJZHggPSBwaWNrQmVzdCgnbm9faXNvX29wZW4nKTtcbiAgICBpZiAocGlja0lkeCA8IDApIHBpY2tJZHggPSBwaWNrQmVzdCgnbm9faXNvJyk7XG4gICAgaWYgKHBpY2tJZHggPCAwKSBwaWNrSWR4ID0gMDtcblxuICAgIGNvbnN0IFtjaG9zZW5dID0gcmVtYWluaW5nLnNwbGljZShwaWNrSWR4LCAxKTtcbiAgICBvcmRlcmVkLnB1c2goY2hvc2VuKTtcbiAgICBsYXN0ID0ge1xuICAgICAgYXJjaGV0eXBlSWQ6IGNob3Nlbi5hcmNoZXR5cGVJZCxcbiAgICAgIGlzb21vcnBoaXNtU2lnOiBjaG9zZW4uaXNvbW9ycGhpc21TaWcsXG4gICAgICBvcGVuaW5nUm9sZTogY2hvc2VuLm9wZW5pbmdSb2xlLFxuICAgICAgc29sdXRpb25QYXR0ZXJuOiBjaG9zZW4uc29sdXRpb25QYXR0ZXJuLFxuICAgIH07XG4gIH1cblxuICAvLyBSZXBhaXIgcGFzczogaWYgYW55IGFkamFjZW50IHBhaXIgc3RpbGwgY29uZmxpY3RzLCBzd2FwIHdpdGggYW4gaW50ZXJpb3Igc2xvdFxuICBjb25zdCBwYWlyQ29uZmxpY3QgPSAoYTogUHJldkNvbnN0cmFpbnRzIHwgQXJjaGV0eXBlTWV0YSwgYjogQXJjaGV0eXBlTWV0YSk6IGJvb2xlYW4gPT5cbiAgICBCb29sZWFuKFxuICAgICAgKGEuYXJjaGV0eXBlSWQgJiYgYS5hcmNoZXR5cGVJZCA9PT0gYi5hcmNoZXR5cGVJZCkgfHxcbiAgICAgICAgKGEuaXNvbW9ycGhpc21TaWcgJiYgYS5pc29tb3JwaGlzbVNpZyA9PT0gYi5pc29tb3JwaGlzbVNpZykgfHxcbiAgICAgICAgKGEub3BlbmluZ1JvbGUgJiYgYS5vcGVuaW5nUm9sZSA9PT0gYi5vcGVuaW5nUm9sZSkgfHxcbiAgICAgICAgKGEuc29sdXRpb25QYXR0ZXJuICYmIGEuc29sdXRpb25QYXR0ZXJuID09PSBiLnNvbHV0aW9uUGF0dGVybiksXG4gICAgKTtcblxuICBmb3IgKGxldCBwYXNzID0gMDsgcGFzcyA8IDM7IHBhc3MrKykge1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgb3JkZXJlZC5sZW5ndGg7IGkrKykge1xuICAgICAgY29uc3QgbGVmdE9mSSA9IGkgPT09IDAgPyBwcmV2IDogb3JkZXJlZFtpIC0gMV07XG4gICAgICBpZiAoIXBhaXJDb25mbGljdChsZWZ0T2ZJLCBvcmRlcmVkW2ldKSkgY29udGludWU7XG4gICAgICBmb3IgKGxldCBqID0gMDsgaiA8IG9yZGVyZWQubGVuZ3RoOyBqKyspIHtcbiAgICAgICAgaWYgKGogPT09IGkgfHwgaiA9PT0gaSAtIDEgfHwgaiA9PT0gaSArIDEpIGNvbnRpbnVlO1xuICAgICAgICBjb25zdCBpdGVtSSA9IG9yZGVyZWRbaV07XG4gICAgICAgIGNvbnN0IGl0ZW1KID0gb3JkZXJlZFtqXTtcbiAgICAgICAgY29uc3QgcmlnaHRPZkkgPSBpICsgMSA8IG9yZGVyZWQubGVuZ3RoID8gb3JkZXJlZFtpICsgMV0gOiBudWxsO1xuICAgICAgICBjb25zdCBsZWZ0T2ZKID0gaiA9PT0gMCA/IHByZXYgOiBvcmRlcmVkW2ogLSAxXTtcbiAgICAgICAgY29uc3QgcmlnaHRPZkogPSBqICsgMSA8IG9yZGVyZWQubGVuZ3RoID8gb3JkZXJlZFtqICsgMV0gOiBudWxsO1xuXG4gICAgICAgIGNvbnN0IG9rQXRJID1cbiAgICAgICAgICAhcGFpckNvbmZsaWN0KGxlZnRPZkksIGl0ZW1KKSAmJiAoIXJpZ2h0T2ZJIHx8ICFwYWlyQ29uZmxpY3QoaXRlbUosIHJpZ2h0T2ZJKSk7XG4gICAgICAgIGNvbnN0IG9rQXRKID1cbiAgICAgICAgICAhcGFpckNvbmZsaWN0KGxlZnRPZkosIGl0ZW1JKSAmJiAoIXJpZ2h0T2ZKIHx8ICFwYWlyQ29uZmxpY3QoaXRlbUksIHJpZ2h0T2ZKKSk7XG5cbiAgICAgICAgaWYgKG9rQXRJICYmIG9rQXRKKSB7XG4gICAgICAgICAgb3JkZXJlZFtpXSA9IGl0ZW1KO1xuICAgICAgICAgIG9yZGVyZWRbal0gPSBpdGVtSTtcbiAgICAgICAgICBicmVhaztcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHJldHVybiBvcmRlcmVkO1xufVxuXG4vKipcbiAqIFB1cmUsIHN0YXRlbGVzcyBkZXRlcm1pbmlzdGljIHNlbGVjdG9yIGZvciB0aGUgYXJjaGV0eXBlIGF0IGBxdWVzdGlvbk51bWJlcmAuXG4gKiBSZXBsYXlzIG9ubHkgbGlnaHR3ZWlnaHQgbWV0YWRhdGEgYmFncyBmcm9tIHE9MS4ucXVlc3Rpb25OdW1iZXIgc286XG4gKiAtIEV2ZXJ5IGRpZmZpY3VsdHkgY29tcGxldGVzIGEgZnVsbCBjeWNsZSBvZiBhbGwgMTIgYXJjaGV0eXBlcyBiZWZvcmUgcmVwZWF0aW5nIGFueS5cbiAqIC0gQWRqYWNlbnQgcXVlc3Rpb25zIG5ldmVyIHJlcGVhdCBpc29tb3JwaGlzbSBjbGFzcywgb3BlbmluZyByb2xlLCBvciBzb2x1dGlvbiBwYXR0ZXJuXG4gKiAgIGV2ZW4gYWNyb3NzIGJhZyBib3VuZGFyaWVzIG9yIGRpZmZpY3VsdHkgcmFtcHMuXG4gKiAtIE91dHB1dCBkZXBlbmRzIHN0cmljdGx5IG9uIChzZWVkLCBtb2RlLCBkaWZmaWN1bHR5LCBxdWVzdGlvbk51bWJlcikuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiBzZWxlY3RBcmNoZXR5cGVGb3JRdWVzdGlvbihcbiAgc2VlZDogc3RyaW5nLFxuICBtb2RlOiBHYW1lTW9kZSxcbiAgc2VsZWN0ZWREaWZmaWN1bHR5OiBEaWZmaWN1bHR5LFxuICBxdWVzdGlvbk51bWJlcjogbnVtYmVyLFxuKTogeyBjaG9zZW46IEFyY2hldHlwZU1ldGE7IHByZXY6IFByZXZDb25zdHJhaW50cyB9IHtcbiAgY29uc3QgY2F0YWxvZyA9IGdldENhdGFsb2coKTtcbiAgY29uc3QgYmFnQ3Vyc29yczogUmVjb3JkPERpZmZpY3VsdHksIHsgY3ljbGU6IG51bWJlcjsgaXRlbXM6IEFyY2hldHlwZU1ldGFbXTsgcG9zOiBudW1iZXIgfT4gPSB7XG4gICAgZWFzeTogeyBjeWNsZTogMCwgaXRlbXM6IFtdLCBwb3M6IDAgfSxcbiAgICBub3JtYWw6IHsgY3ljbGU6IDAsIGl0ZW1zOiBbXSwgcG9zOiAwIH0sXG4gICAgaGFyZDogeyBjeWNsZTogMCwgaXRlbXM6IFtdLCBwb3M6IDAgfSxcbiAgfTtcblxuICBsZXQgcHJldjogUHJldkNvbnN0cmFpbnRzID0ge1xuICAgIGFyY2hldHlwZUlkOiBudWxsLFxuICAgIGlzb21vcnBoaXNtU2lnOiBudWxsLFxuICAgIG9wZW5pbmdSb2xlOiBudWxsLFxuICAgIHNvbHV0aW9uUGF0dGVybjogbnVsbCxcbiAgfTtcbiAgbGV0IGNob3NlbjogQXJjaGV0eXBlTWV0YSA9IGNhdGFsb2cuZWFzeVswXTtcblxuICBjb25zdCB0YXJnZXRRID0gTWF0aC5tYXgoMSwgTWF0aC5mbG9vcihxdWVzdGlvbk51bWJlcikpO1xuICBmb3IgKGxldCBxID0gMTsgcSA8PSB0YXJnZXRROyBxKyspIHtcbiAgICBjb25zdCBwb29sRGlmZiA9IHJlc29sdmVRdWVzdGlvbkRpZmZpY3VsdHkobW9kZSwgc2VsZWN0ZWREaWZmaWN1bHR5LCBxKTtcbiAgICBjb25zdCBjdXJzb3IgPSBiYWdDdXJzb3JzW3Bvb2xEaWZmXTtcbiAgICBpZiAoY3Vyc29yLnBvcyA+PSBjdXJzb3IuaXRlbXMubGVuZ3RoKSB7XG4gICAgICBjb25zdCBiYWdSbmcgPSBjcmVhdGVCYWdSbmcoXG4gICAgICAgIHNlZWQsXG4gICAgICAgIG1vZGUsXG4gICAgICAgIHNlbGVjdGVkRGlmZmljdWx0eSxcbiAgICAgICAgYCR7cG9vbERpZmZ9X2Mke2N1cnNvci5jeWNsZX1gLFxuICAgICAgKTtcbiAgICAgIGN1cnNvci5pdGVtcyA9IGJ1aWxkT3JkZXJlZEJhZyhjYXRhbG9nW3Bvb2xEaWZmXSwgYmFnUm5nLCBwcmV2KTtcbiAgICAgIGN1cnNvci5wb3MgPSAwO1xuICAgICAgY3Vyc29yLmN5Y2xlICs9IDE7XG4gICAgfVxuXG4gICAgLy8gSWYgYSBkaWZmaWN1bHR5IHJhbXAganVzdCBzd2l0Y2hlZCBwb29scyAoZS5nLiwgcT0zIGVhc3kgLT4gcT00IG5vcm1hbCksXG4gICAgLy8gZW5zdXJlIHRoZSB2ZXJ5IG5leHQgaXRlbSBpbiB0aGUgbmV3IHBvb2wgZG9lc24ndCBjbGFzaCB3aXRoIGBwcmV2YC5cbiAgICBsZXQgaWR4ID0gY3Vyc29yLnBvcztcbiAgICBpZiAocHJldi5pc29tb3JwaGlzbVNpZyB8fCBwcmV2Lm9wZW5pbmdSb2xlIHx8IHByZXYuc29sdXRpb25QYXR0ZXJuKSB7XG4gICAgICBjb25zdCBoYXNDbGFzaCA9IChtOiBBcmNoZXR5cGVNZXRhKTogYm9vbGVhbiA9PlxuICAgICAgICBtLmlzb21vcnBoaXNtU2lnID09PSBwcmV2Lmlzb21vcnBoaXNtU2lnIHx8XG4gICAgICAgIG0ub3BlbmluZ1JvbGUgPT09IHByZXYub3BlbmluZ1JvbGUgfHxcbiAgICAgICAgbS5zb2x1dGlvblBhdHRlcm4gPT09IHByZXYuc29sdXRpb25QYXR0ZXJuO1xuXG4gICAgICBpZiAoaGFzQ2xhc2goY3Vyc29yLml0ZW1zW2lkeF0pKSB7XG4gICAgICAgIGZvciAobGV0IGsgPSBpZHggKyAxOyBrIDwgY3Vyc29yLml0ZW1zLmxlbmd0aDsgaysrKSB7XG4gICAgICAgICAgaWYgKCFoYXNDbGFzaChjdXJzb3IuaXRlbXNba10pKSB7XG4gICAgICAgICAgICBjb25zdCB0bXAgPSBjdXJzb3IuaXRlbXNbaWR4XTtcbiAgICAgICAgICAgIGN1cnNvci5pdGVtc1tpZHhdID0gY3Vyc29yLml0ZW1zW2tdO1xuICAgICAgICAgICAgY3Vyc29yLml0ZW1zW2tdID0gdG1wO1xuICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuXG4gICAgY2hvc2VuID0gY3Vyc29yLml0ZW1zW2lkeF07XG4gICAgY3Vyc29yLnBvcyArPSAxO1xuXG4gICAgaWYgKHEgPCB0YXJnZXRRKSB7XG4gICAgICBwcmV2ID0ge1xuICAgICAgICBhcmNoZXR5cGVJZDogY2hvc2VuLmFyY2hldHlwZUlkLFxuICAgICAgICBpc29tb3JwaGlzbVNpZzogY2hvc2VuLmlzb21vcnBoaXNtU2lnLFxuICAgICAgICBvcGVuaW5nUm9sZTogY2hvc2VuLm9wZW5pbmdSb2xlLFxuICAgICAgICBzb2x1dGlvblBhdHRlcm46IGNob3Nlbi5zb2x1dGlvblBhdHRlcm4sXG4gICAgICB9O1xuICAgIH1cbiAgfVxuXG4gIHJldHVybiB7IGNob3NlbiwgcHJldiB9O1xufVxuXG5mdW5jdGlvbiBidWlsZFB1enpsZUZyb21CbHVlcHJpbnQoXG4gIGJwOiBBcmNoZXR5cGVCbHVlcHJpbnQsXG4gIHNlZWQ6IHN0cmluZyxcbiAgbW9kZTogR2FtZU1vZGUsXG4gIGRpZmZpY3VsdHk6IERpZmZpY3VsdHksXG4gIHF1ZXN0aW9uTnVtYmVyOiBudW1iZXIsXG4gIHJuZzogRGV0ZXJtaW5pc3RpY1JuZyxcbiAgc3VmZml4ID0gJycsXG4pOiBQdXp6bGVEZWYge1xuICBjb25zdCBpc29TaWcgPSBjb21wdXRlSXNvbW9ycGhpc21TaWduYXR1cmUoXG4gICAgYnAuY2hhbWJlcnMsXG4gICAgYnAuY2h1dGVzLFxuICAgIGJwLnBpbnMsXG4gICAgYnAuaW5pdGlhbENvbnRlbnRzLFxuICApO1xuICBjb25zdCBibG9ja2VycyA9XG4gICAgYnAuYmxvY2tlclNsb3RzICYmIGJwLmJsb2NrZXJTbG90cy5sZW5ndGggPiAwXG4gICAgICA/IGJwLmJsb2NrZXJTbG90cy5tYXAoKHNsb3QsIGlkeCkgPT4gKHtcbiAgICAgICAgICBpZDogYGJsa18ke2lkeCArIDF9YCxcbiAgICAgICAgICBjaHV0ZUlkOiBzbG90LmNodXRlSWQsXG4gICAgICAgICAgdFBvczogc2xvdC50UG9zLFxuICAgICAgICAgIHJhaWxIYWxmV2lkdGg6IHNsb3QucmFpbEhhbGZXaWR0aCA/PyAwLjIxLFxuICAgICAgICAgIGJsb2NrSGFsZldpZHRoOiAwLjA0OCxcbiAgICAgICAgICBibG9ja0hlaWdodDogMC4wMzgsXG4gICAgICAgICAgcGVyaW9kOiBOdW1iZXIoKDMuNiArIHJuZy5uZXh0KCkgKiAwLjkpLnRvRml4ZWQoMykpLFxuICAgICAgICAgIGluaXRpYWxQaGFzZTogTnVtYmVyKHJuZy5uZXh0KCkudG9GaXhlZCg0KSksXG4gICAgICAgIH0pKVxuICAgICAgOiB1bmRlZmluZWQ7XG5cbiAgcmV0dXJuIHtcbiAgICBpZDogYCR7c2VlZH1fJHttb2RlfV8ke2RpZmZpY3VsdHl9X3Eke3F1ZXN0aW9uTnVtYmVyfV8ke2JwLmFyY2hldHlwZUlkfSR7c3VmZml4fWAsXG4gICAgdGVtcGxhdGVOYW1lOiBicC5hcmNoZXR5cGVJZCxcbiAgICBhcmNoZXR5cGVJZDogYnAuYXJjaGV0eXBlSWQsXG4gICAgaXNvbW9ycGhpc21TaWc6IGlzb1NpZyxcbiAgICBvcGVuaW5nUm9sZTogYnAub3BlbmluZ1JvbGUsXG4gICAgc29sdXRpb25QYXR0ZXJuOiBicC5zb2x1dGlvblBhdHRlcm4sXG4gICAgY2hhbWJlcnM6IGJwLmNoYW1iZXJzLFxuICAgIGNodXRlczogYnAuY2h1dGVzLFxuICAgIHBpbnM6IGJwLnBpbnMsXG4gICAgaW5pdGlhbENvbnRlbnRzOiBicC5pbml0aWFsQ29udGVudHMsXG4gICAgc29sdXRpb246IFtdLFxuICAgIGdpbW1pY2tIaW50OiBicC5naW1taWNrSGludCxcbiAgICBydWxlQmFubmVyOiBicC5ydWxlQmFubmVyLFxuICAgIGlzTGFyZ2VNYXA6IGJwLmlzTGFyZ2VNYXAsXG4gICAgYmxvY2tlcnMsXG4gIH07XG59XG5cbi8qKlxuICogR2VuZXJhdGVzIGEgMTAwJSBkZXRlcm1pbmlzdGljLCBCRlMtdmVyaWZpZWQgc29sdmFibGUgcHV6emxlIGZvclxuICogKHNlZWQsIG1vZGUsIGRpZmZpY3VsdHksIHF1ZXN0aW9uTnVtYmVyKS5cbiAqIENvbXBsZXRlbHkgaW5kZXBlbmRlbnQgb2YgcHJpb3IgcGxheWVyIGlucHV0cywgbWlzdGFrZXMsIHJlc2V0cywgb3IgVkZYIFJORy5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIGdlbmVyYXRlUHV6emxlKFxuICBzZWVkOiBzdHJpbmcsXG4gIG1vZGU6IEdhbWVNb2RlLFxuICBkaWZmaWN1bHR5OiBEaWZmaWN1bHR5LFxuICBxdWVzdGlvbk51bWJlcjogbnVtYmVyLFxuKTogUHV6emxlRGVmIHtcbiAgY29uc3QgeyBjaG9zZW4sIHByZXYgfSA9IHNlbGVjdEFyY2hldHlwZUZvclF1ZXN0aW9uKFxuICAgIHNlZWQsXG4gICAgbW9kZSxcbiAgICBkaWZmaWN1bHR5LFxuICAgIHF1ZXN0aW9uTnVtYmVyLFxuICApO1xuICBjb25zdCBybmcgPSBjcmVhdGVRdWVzdGlvblJuZyhzZWVkLCBtb2RlLCBkaWZmaWN1bHR5LCBxdWVzdGlvbk51bWJlcik7XG5cbiAgLy8gQm91bmRlZCBnZW5lcmF0aW9uIGF0dGVtcHQgbG9vcFxuICBmb3IgKGxldCBhdHRlbXB0ID0gMDsgYXR0ZW1wdCA8IE1BWF9HRU5FUkFUSU9OX0FUVEVNUFRTOyBhdHRlbXB0KyspIHtcbiAgICBsZXQgYnAgPSBjaG9zZW4uYnVpbGRlcigpO1xuXG4gICAgLy8gRGV0ZXJtaW5pc3RpY2FsbHkgbWlycm9yIH41MCUgb2YgdGhlIHRpbWUgKG9uIGF0dGVtcHQgMCB1c2Ugcm5nLCByZXRyeSB1bm1pcnJvcmVkIGlmIG5lZWRlZClcbiAgICBjb25zdCBzaG91bGRNaXJyb3IgPSBhdHRlbXB0ID09PSAwID8gcm5nLm5leHQoKSA8IDAuNSA6IGF0dGVtcHQgJSAyID09PSAxO1xuICAgIGlmIChzaG91bGRNaXJyb3IpIHtcbiAgICAgIGJwID0gbWlycm9yQmx1ZXByaW50KGJwKTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgc2FmZSBob3Jpem9udGFsIG1pY3JvLXNoaWZ0IHRoYXQga2VlcHMgYWxsIGNoYW1iZXJzIHN0cmljdGx5IGluc2lkZSBbMC4xNiwgMC44NF1cbiAgICBpZiAoYXR0ZW1wdCA9PT0gMCkge1xuICAgICAgY29uc3Qgaml0dGVyWCA9IChybmcubmV4dCgpIC0gMC41KSAqIDAuMDI7XG4gICAgICBjb25zdCBtaW5YID0gTWF0aC5taW4oLi4uYnAuY2hhbWJlcnMubWFwKChjKSA9PiBjLnggLSBjLncgLyAyKSk7XG4gICAgICBjb25zdCBtYXhYID0gTWF0aC5tYXgoLi4uYnAuY2hhbWJlcnMubWFwKChjKSA9PiBjLnggKyBjLncgLyAyKSk7XG4gICAgICBjb25zdCBzYWZlU2hpZnQgPVxuICAgICAgICBtaW5YICsgaml0dGVyWCA+PSAwLjA2ICYmIG1heFggKyBqaXR0ZXJYIDw9IDAuOTQgPyBqaXR0ZXJYIDogMDtcbiAgICAgIGlmIChzYWZlU2hpZnQgIT09IDApIHtcbiAgICAgICAgYnAuY2hhbWJlcnMgPSBicC5jaGFtYmVycy5tYXAoKGMpID0+ICh7XG4gICAgICAgICAgLi4uYyxcbiAgICAgICAgICB4OiBOdW1iZXIoKGMueCArIHNhZmVTaGlmdCkudG9GaXhlZCg0KSksXG4gICAgICAgIH0pKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBjb25zdCBjYW5kaWRhdGUgPSBidWlsZFB1enpsZUZyb21CbHVlcHJpbnQoXG4gICAgICBicCxcbiAgICAgIHNlZWQsXG4gICAgICBtb2RlLFxuICAgICAgZGlmZmljdWx0eSxcbiAgICAgIHF1ZXN0aW9uTnVtYmVyLFxuICAgICAgcm5nLFxuICAgICk7XG5cbiAgICBjb25zdCBpbml0ID0gY3JlYXRlSW5pdGlhbFN0YXRlKGNhbmRpZGF0ZSk7XG4gICAgaWYgKGluaXQuc3RhdHVzICE9PSAnYWN0aXZlJykgY29udGludWU7XG5cbiAgICBjb25zdCBzb2wgPSBzb2x2ZUZyb21TdGF0ZShjYW5kaWRhdGUsIGluaXQpO1xuICAgIGlmICghc29sIHx8IHNvbC5sZW5ndGggPCAyKSBjb250aW51ZTtcblxuICAgIGlmICghaGFzT3JkZXJDb25zdHJhaW50KGNhbmRpZGF0ZSkpIGNvbnRpbnVlO1xuXG4gICAgY2FuZGlkYXRlLnNvbHV0aW9uID0gc29sO1xuICAgIHJldHVybiBjYW5kaWRhdGU7XG4gIH1cblxuICAvLyBWZXJpZmllZCBkaXN0aW5jdCBmYWxsYmFjayBwb29sIChjeWNsZWQgZGV0ZXJtaW5pc3RpY2FsbHkgYnkgcXVlc3Rpb25OdW1iZXIsIGF2b2lkaW5nIHByZXYpXG4gIGNvbnN0IHBvb2xEaWZmID0gcmVzb2x2ZVF1ZXN0aW9uRGlmZmljdWx0eShtb2RlLCBkaWZmaWN1bHR5LCBxdWVzdGlvbk51bWJlcik7XG4gIGNvbnN0IGZhbGxiYWNrUG9vbCA9IGdldENhdGFsb2coKVtwb29sRGlmZl07XG4gIGNvbnN0IGZhbGxiYWNrQ2FuZGlkYXRlcyA9IGZhbGxiYWNrUG9vbC5maWx0ZXIoXG4gICAgKG0pID0+XG4gICAgICBtLmlzb21vcnBoaXNtU2lnICE9PSBwcmV2Lmlzb21vcnBoaXNtU2lnICYmXG4gICAgICBtLm9wZW5pbmdSb2xlICE9PSBwcmV2Lm9wZW5pbmdSb2xlLFxuICApO1xuICBjb25zdCBsaXN0ID0gZmFsbGJhY2tDYW5kaWRhdGVzLmxlbmd0aCA+IDAgPyBmYWxsYmFja0NhbmRpZGF0ZXMgOiBmYWxsYmFja1Bvb2w7XG4gIGNvbnN0IHBpY2tlZEZhbGxiYWNrID0gbGlzdFsocXVlc3Rpb25OdW1iZXIgLSAxKSAlIGxpc3QubGVuZ3RoXTtcbiAgY29uc3QgZmFsbGJhY2tCcCA9IHBpY2tlZEZhbGxiYWNrLmJ1aWxkZXIoKTtcbiAgY29uc3QgZmFsbGJhY2tSbmcgPSBjcmVhdGVRdWVzdGlvblJuZyhzZWVkLCBtb2RlLCBkaWZmaWN1bHR5LCBxdWVzdGlvbk51bWJlciArIDk5OSk7XG4gIGNvbnN0IGZhbGxiYWNrID0gYnVpbGRQdXp6bGVGcm9tQmx1ZXByaW50KFxuICAgIGZhbGxiYWNrQnAsXG4gICAgc2VlZCxcbiAgICBtb2RlLFxuICAgIGRpZmZpY3VsdHksXG4gICAgcXVlc3Rpb25OdW1iZXIsXG4gICAgZmFsbGJhY2tSbmcsXG4gICAgJ19mYicsXG4gICk7XG4gIGNvbnN0IGluaXQgPSBjcmVhdGVJbml0aWFsU3RhdGUoZmFsbGJhY2spO1xuICBmYWxsYmFjay5zb2x1dGlvbiA9IHNvbHZlRnJvbVN0YXRlKGZhbGxiYWNrLCBpbml0KSA/PyBmYWxsYmFjay5waW5zLm1hcCgocCkgPT4gcC5pZCk7XG4gIHJldHVybiBmYWxsYmFjaztcbn1cbiIsICJpbXBvcnQgeyBldmFsdWF0ZUJsb2NrZXIgfSBmcm9tICcuL2Jsb2NrZXInO1xuaW1wb3J0IHsgdmZ4UmFuZG9tIH0gZnJvbSAnLi9wcm5nJztcbmltcG9ydCB0eXBlIHtcbiAgQ2hhbWJlckRlZixcbiAgQ2h1dGVEZWYsXG4gIEZsb3dFdmVudCxcbiAgTW92aW5nQmxvY2tlckRlZixcbiAgUHV6emxlRGVmLFxuICBQdXp6bGVTdGF0ZSxcbiAgU3Vic3RhbmNlLFxufSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIFBhcnRpY2xlIHtcbiAgeDogbnVtYmVyO1xuICB5OiBudW1iZXI7XG4gIHZ4OiBudW1iZXI7XG4gIHZ5OiBudW1iZXI7XG4gIHI6IG51bWJlcjtcbiAgbGlmZTogbnVtYmVyO1xuICBtYXhMaWZlOiBudW1iZXI7XG4gIGtpbmQ6ICdzdGVhbScgfCAnc3BhcmtsZScgfCAnZW1iZXInIHwgJ3dhdGVyJyB8ICdib29tJyB8ICdnbGl0Y2gnO1xuICBjb2xvcjogc3RyaW5nO1xufVxuXG5pbnRlcmZhY2UgVHJhdmVsaW5nSXRlbSB7XG4gIHN1YnN0YW5jZTogU3Vic3RhbmNlO1xuICBmcm9tSWQ6IHN0cmluZztcbiAgdG9JZDogc3RyaW5nO1xuICB0OiBudW1iZXI7IC8vIDAuLm1heFRcbiAgbWF4VDogbnVtYmVyO1xuICBkZWxheTogbnVtYmVyO1xuICBkdXJhdGlvbjogbnVtYmVyO1xufVxuXG5pbnRlcmZhY2UgTGlua0dyb3VwU3R5bGUge1xuICBsYWJlbDogc3RyaW5nO1xuICBjb2xvcjogc3RyaW5nO1xuICBnbG93OiBzdHJpbmc7XG4gIHJpbTogc3RyaW5nO1xuICBiYWRnZVRleHQ6IHN0cmluZztcbiAgZnJhbWVUaW50OiBzdHJpbmc7XG59XG5cbmNvbnN0IExJTktfR1JPVVBfUEFMRVRURTogcmVhZG9ubHkgTGlua0dyb3VwU3R5bGVbXSA9IFtcbiAge1xuICAgIGxhYmVsOiAnQScsXG4gICAgY29sb3I6ICcjZmYyYjQ1JywgLy8gMXN0IGdyb3VwOiBWaXZpZCBSZWRcbiAgICBnbG93OiAnI2ZmNzA4NCcsXG4gICAgcmltOiAnI2ZmZTRlOCcsXG4gICAgYmFkZ2VUZXh0OiAnI2ZmZmZmZicsXG4gICAgZnJhbWVUaW50OiAnIzRmMTAxYScsXG4gIH0sXG4gIHtcbiAgICBsYWJlbDogJ0InLFxuICAgIGNvbG9yOiAnI2ZmZDkxYScsIC8vIDJuZCBncm91cDogQnJpZ2h0IFllbGxvd1xuICAgIGdsb3c6ICcjZmZmMDc4JyxcbiAgICByaW06ICcjZmZmYmUwJyxcbiAgICBiYWRnZVRleHQ6ICcjMWExMzAwJyxcbiAgICBmcmFtZVRpbnQ6ICcjNGQzZjA4JyxcbiAgfSxcbiAge1xuICAgIGxhYmVsOiAnQycsXG4gICAgY29sb3I6ICcjMWNlMGZmJywgLy8gM3JkIGdyb3VwOiBWaXZpZCBDeWFuXG4gICAgZ2xvdzogJyM4MGYyZmYnLFxuICAgIHJpbTogJyNlMGZiZmYnLFxuICAgIGJhZGdlVGV4dDogJyMwMDFjMjQnLFxuICAgIGZyYW1lVGludDogJyMwODNhNDcnLFxuICB9LFxuICB7XG4gICAgbGFiZWw6ICdEJyxcbiAgICBjb2xvcjogJyNlMDQ4ZmYnLCAvLyA0dGggZ3JvdXA6IFZpdmlkIE1hZ2VudGFcbiAgICBnbG93OiAnI2YyOTlmZicsXG4gICAgcmltOiAnI2ZjZTZmZicsXG4gICAgYmFkZ2VUZXh0OiAnI2ZmZmZmZicsXG4gICAgZnJhbWVUaW50OiAnIzNlMTA0ZCcsXG4gIH0sXG4gIHtcbiAgICBsYWJlbDogJ0UnLFxuICAgIGNvbG9yOiAnI2ZmOGExZicsIC8vIDV0aCBncm91cDogVml2aWQgT3JhbmdlXG4gICAgZ2xvdzogJyNmZmJkNzUnLFxuICAgIHJpbTogJyNmZmYwZGUnLFxuICAgIGJhZGdlVGV4dDogJyMxZjBkMDAnLFxuICAgIGZyYW1lVGludDogJyM0ZDI2MDgnLFxuICB9LFxuICB7XG4gICAgbGFiZWw6ICdGJyxcbiAgICBjb2xvcjogJyM3ZGZmMmUnLCAvLyA2dGggZ3JvdXA6IFZpdmlkIExpbWVcbiAgICBnbG93OiAnI2I4ZmY4NScsXG4gICAgcmltOiAnI2VjZmZlMCcsXG4gICAgYmFkZ2VUZXh0OiAnIzBlMjIwMCcsXG4gICAgZnJhbWVUaW50OiAnIzIwNDUwYScsXG4gIH0sXG5dO1xuXG5mdW5jdGlvbiBnZXRMaW5rR3JvdXBTdHlsZShpbmRleDogbnVtYmVyKTogTGlua0dyb3VwU3R5bGUge1xuICBjb25zdCBiYXNlID0gTElOS19HUk9VUF9QQUxFVFRFW2luZGV4ICUgTElOS19HUk9VUF9QQUxFVFRFLmxlbmd0aF07XG4gIGlmIChpbmRleCA8IExJTktfR1JPVVBfUEFMRVRURS5sZW5ndGgpIHJldHVybiBiYXNlO1xuICByZXR1cm4ge1xuICAgIC4uLmJhc2UsXG4gICAgbGFiZWw6IFN0cmluZy5mcm9tQ2hhckNvZGUoNjUgKyAoaW5kZXggJSAyNikpLFxuICB9O1xufVxuXG5pbnRlcmZhY2UgUGluR2VvbWV0cnkge1xuICBwaW5JZDogc3RyaW5nO1xuICBrZXlOdW1iZXI6IG51bWJlcjsgLy8gMS1iYXNlZCBrZXlib2FyZC9kaXNwbGF5IGJhZGdlIG51bWJlciAoMS4uTilcbiAgY3g6IG51bWJlcjsgLy8gc2h1dHRlciBjZW50ZXIgeFxuICBjeTogbnVtYmVyOyAvLyBzaHV0dGVyIGNlbnRlciB5XG4gIGFuZ2xlOiBudW1iZXI7IC8vIGFuZ2xlIGFjcm9zcyB0aGUgY29ycmlkb3IgKHBlcnBlbmRpY3VsYXIgdG8gY2h1dGUsIG9yaWVudGVkIGxlZnQtdG8tcmlnaHQpXG4gIHNsaWRlRGlyOiAtMSB8IDE7IC8vIC0xID0gc2xpZGVzIGxlZnQgaW50byBsZWZ0IHN0b3JhZ2UgcG9kLCArMSA9IHNsaWRlcyByaWdodCBpbnRvIHJpZ2h0IHN0b3JhZ2UgcG9kXG4gIGlubmVyVzogbnVtYmVyOyAvLyBjb3JyaWRvciBhcGVydHVyZSB3aWR0aCBzcGFubmVkIGJ5IHRoZSBzaW5nbGUgc2xpZGluZyBkb29yIHBsYXRlXG4gIGxlZnRQb2RXOiBudW1iZXI7IC8vIHdpZHRoIG9mIGxlZnQgZnJhbWUvaG91c2luZyBwb2RcbiAgcmlnaHRQb2RXOiBudW1iZXI7IC8vIHdpZHRoIG9mIHJpZ2h0IGZyYW1lL2hvdXNpbmcgcG9kXG4gIHRvdGFsVzogbnVtYmVyOyAvLyBpbm5lclcgKyBsZWZ0UG9kVyArIHJpZ2h0UG9kV1xuICBwbGF0ZUg6IG51bWJlcjsgLy8gdGhpY2tuZXNzIG9mIHNsaWRpbmcgYXJtb3IgcGxhdGUgYWxvbmcgY29ycmlkb3JcbiAgZnJhbWVIOiBudW1iZXI7IC8vIHRoaWNrbmVzcyBvZiBvdXRlciBzaHV0dGVyIGZyYW1lIGFsb25nIGNvcnJpZG9yXG4gIGxpbmtHcm91cD86IHN0cmluZzsgLy8gc2V0IE9OTFkgZm9yIGFjdHVhbGx5IGxpbmtlZCBncm91cHMgKD49IDIgcGlucylcbiAgbGlua1N0eWxlPzogTGlua0dyb3VwU3R5bGU7XG59XG5cbmludGVyZmFjZSBCb2FyZFJlY3Qge1xuICB4OiBudW1iZXI7XG4gIHk6IG51bWJlcjtcbiAgdzogbnVtYmVyO1xuICBoOiBudW1iZXI7XG59XG5cbmV4cG9ydCBjbGFzcyBWYXVsdFJlbmRlcmVyIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEO1xuICBwcml2YXRlIGRwciA9IDE7XG4gIHByaXZhdGUgd2lkdGggPSAzOTA7XG4gIHByaXZhdGUgaGVpZ2h0ID0gODQ0O1xuICBwcml2YXRlIGJvYXJkOiBCb2FyZFJlY3QgPSB7IHg6IDE2LCB5OiAxMjAsIHc6IDM1OCwgaDogNTYwIH07XG5cbiAgcHJpdmF0ZSB0aXRsZUJnSW1nOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbWJCZ0ltZzogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIHNzZEltZzogSFRNTEltYWdlRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGRhdGFGaWxlSW1nOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYnVnSW1nOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgYmluSW1nOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUga2V5SW1nOiBIVE1MSW1hZ2VFbGVtZW50IHwgbnVsbCA9IG51bGw7XG5cbiAgcHJpdmF0ZSBpc1RpdGxlTW9kZSA9IHRydWU7XG4gIHByaXZhdGUgaXNMYXJnZU1hcCA9IGZhbHNlO1xuICBwcml2YXRlIHRpbWUgPSAwO1xuICBwcml2YXRlIHBhcnRpY2xlczogUGFydGljbGVbXSA9IFtdO1xuICBwcml2YXRlIGR1c3RNb3RlczogQXJyYXk8eyB4OiBudW1iZXI7IHk6IG51bWJlcjsgcjogbnVtYmVyOyBzcDogbnVtYmVyOyBwaDogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgYm9hcmRMZWRzOiBBcnJheTx7IHg6IG51bWJlcjsgeTogbnVtYmVyOyBjb2xvcjogc3RyaW5nOyBwaDogbnVtYmVyOyBzcGVlZDogbnVtYmVyIH0+ID0gW107XG4gIHByaXZhdGUgdHJhdmVsaW5nOiBUcmF2ZWxpbmdJdGVtW10gPSBbXTtcbiAgcHJpdmF0ZSBwaW5QdWxsUHJvZ3Jlc3M6IFJlY29yZDxzdHJpbmcsIG51bWJlcj4gPSB7fTtcbiAgcHJpdmF0ZSBwaW5GbGFzaFRpbWVyOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+ID0ge307XG4gIHByaXZhdGUgcGluR2VvbXM6IFBpbkdlb21ldHJ5W10gPSBbXTtcbiAgcHJpdmF0ZSBob3ZlcmVkUGluSWQ6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGhpbnRQaW5JZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgaGFzUnVsZUJhbm5lciA9IGZhbHNlO1xuICBwcml2YXRlIGhhc1N1c3BlbmRCYXIgPSBmYWxzZTtcbiAgcHJpdmF0ZSBzaGFrZVRpbWUgPSAwO1xuICBwcml2YXRlIHNoYWtlTWFnID0gMDtcblxuICBjb25zdHJ1Y3RvcihjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50KSB7XG4gICAgdGhpcy5jYW52YXMgPSBjYW52YXM7XG4gICAgY29uc3QgY3R4ID0gY2FudmFzLmdldENvbnRleHQoJzJkJyk7XG4gICAgaWYgKCFjdHgpIHRocm93IG5ldyBFcnJvcignMkQgY29udGV4dCB1bmF2YWlsYWJsZScpO1xuICAgIHRoaXMuY3R4ID0gY3R4O1xuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyMjsgaSsrKSB7XG4gICAgICB0aGlzLmR1c3RNb3Rlcy5wdXNoKHtcbiAgICAgICAgeDogdmZ4UmFuZG9tKCksXG4gICAgICAgIHk6IHZmeFJhbmRvbSgpLFxuICAgICAgICByOiAxLjEgKyB2ZnhSYW5kb20oKSAqIDEuOCxcbiAgICAgICAgc3A6IDAuMDE0ICsgdmZ4UmFuZG9tKCkgKiAwLjAyMixcbiAgICAgICAgcGg6IHZmeFJhbmRvbSgpICogTWF0aC5QSSAqIDIsXG4gICAgICB9KTtcbiAgICB9XG5cbiAgICAvLyBTdWJ0bGUgc3RhdHVzIExFRHMgYXJvdW5kIG1vdGhlcmJvYXJkIGVkZ2VzXG4gICAgdGhpcy5ib2FyZExlZHMgPSBbXG4gICAgICB7IHg6IDAuMDgsIHk6IDAuMTQsIGNvbG9yOiAnIzM4ZjJhNicsIHBoOiAwLjIsIHNwZWVkOiAxLjkgfSxcbiAgICAgIHsgeDogMC45MiwgeTogMC4xNiwgY29sb3I6ICcjMzhmMmE2JywgcGg6IDEuOCwgc3BlZWQ6IDEuNSB9LFxuICAgICAgeyB4OiAwLjA3LCB5OiAwLjQ4LCBjb2xvcjogJyNmM2M2NTMnLCBwaDogMy4xLCBzcGVlZDogMi4zIH0sXG4gICAgICB7IHg6IDAuOTMsIHk6IDAuNTQsIGNvbG9yOiAnIzQ1ZDRmZicsIHBoOiA0LjUsIHNwZWVkOiAxLjcgfSxcbiAgICAgIHsgeDogMC4xMCwgeTogMC44NiwgY29sb3I6ICcjMzhmMmE2JywgcGg6IDIuNCwgc3BlZWQ6IDIuMSB9LFxuICAgICAgeyB4OiAwLjkxLCB5OiAwLjg4LCBjb2xvcjogJyNmM2M2NTMnLCBwaDogMC45LCBzcGVlZDogMS42IH0sXG4gICAgXTtcblxuICAgIHRoaXMubG9hZEltYWdlKCdhc3NldHMvYmFja2dyb3VuZHMvdGl0bGVfZGVza19iZy5wbmcnLCAoaW1nKSA9PiAodGhpcy50aXRsZUJnSW1nID0gaW1nKSk7XG4gICAgdGhpcy5sb2FkSW1hZ2UoJ2Fzc2V0cy9iYWNrZ3JvdW5kcy9tb3RoZXJib2FyZF9iZy5wbmcnLCAoaW1nKSA9PiAodGhpcy5tYkJnSW1nID0gaW1nKSk7XG4gICAgdGhpcy5sb2FkSW1hZ2UoJ2Fzc2V0cy9zcHJpdGVzL2Rlc3Rfc3NkLnBuZycsIChpbWcpID0+ICh0aGlzLnNzZEltZyA9IGltZykpO1xuICAgIHRoaXMubG9hZEltYWdlKCdhc3NldHMvc3ByaXRlcy9kYXRhX2ZpbGUucG5nJywgKGltZykgPT4gKHRoaXMuZGF0YUZpbGVJbWcgPSBpbWcpKTtcbiAgICB0aGlzLmxvYWRJbWFnZSgnYXNzZXRzL3Nwcml0ZXMvcmVkX2J1Zy5wbmcnLCAoaW1nKSA9PiAodGhpcy5idWdJbWcgPSBpbWcpKTtcbiAgICB0aGlzLmxvYWRJbWFnZSgnYXNzZXRzL3Nwcml0ZXMvcXVhcmFudGluZV9iaW4ucG5nJywgKGltZykgPT4gKHRoaXMuYmluSW1nID0gaW1nKSk7XG4gICAgdGhpcy5sb2FkSW1hZ2UoJ2Fzc2V0cy9zcHJpdGVzL2FjY2Vzc19rZXkucG5nJywgKGltZykgPT4gKHRoaXMua2V5SW1nID0gaW1nKSk7XG4gICAgdGhpcy5yZXNpemUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbG9hZEltYWdlKHNyYzogc3RyaW5nLCBvbkxvYWQ6IChpbWc6IEhUTUxJbWFnZUVsZW1lbnQpID0+IHZvaWQpOiB2b2lkIHtcbiAgICBjb25zdCBpbWcgPSBuZXcgSW1hZ2UoKTtcbiAgICBpbWcub25sb2FkID0gKCkgPT4gb25Mb2FkKGltZyk7XG4gICAgaW1nLnNyYyA9IHNyYztcbiAgfVxuXG4gIHNldFRpdGxlTW9kZShpc1RpdGxlOiBib29sZWFuKTogdm9pZCB7XG4gICAgdGhpcy5pc1RpdGxlTW9kZSA9IGlzVGl0bGU7XG4gIH1cblxuICBzZXRIYXNSdWxlQmFubmVyKGhhc0Jhbm5lcjogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLmhhc1J1bGVCYW5uZXIgIT09IGhhc0Jhbm5lcikge1xuICAgICAgdGhpcy5oYXNSdWxlQmFubmVyID0gaGFzQmFubmVyO1xuICAgICAgdGhpcy5yZXNpemUoKTtcbiAgICB9XG4gIH1cblxuICBzZXRIYXNTdXNwZW5kQmFyKGhhc0JhcjogYm9vbGVhbik6IHZvaWQge1xuICAgIGlmICh0aGlzLmhhc1N1c3BlbmRCYXIgIT09IGhhc0Jhcikge1xuICAgICAgdGhpcy5oYXNTdXNwZW5kQmFyID0gaGFzQmFyO1xuICAgICAgdGhpcy5yZXNpemUoKTtcbiAgICB9XG4gIH1cblxuICByZXNpemUoKTogdm9pZCB7XG4gICAgdGhpcy5kcHIgPSBNYXRoLm1pbih3aW5kb3cuZGV2aWNlUGl4ZWxSYXRpbyB8fCAxLCAyKTtcbiAgICBjb25zdCByZWN0ID0gdGhpcy5jYW52YXMuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgdGhpcy53aWR0aCA9IE1hdGgubWF4KDMyMCwgcmVjdC53aWR0aCB8fCB3aW5kb3cuaW5uZXJXaWR0aCk7XG4gICAgdGhpcy5oZWlnaHQgPSBNYXRoLm1heCgzMjAsIHJlY3QuaGVpZ2h0IHx8IHdpbmRvdy5pbm5lckhlaWdodCk7XG4gICAgdGhpcy5jYW52YXMud2lkdGggPSBNYXRoLnJvdW5kKHRoaXMud2lkdGggKiB0aGlzLmRwcik7XG4gICAgdGhpcy5jYW52YXMuaGVpZ2h0ID0gTWF0aC5yb3VuZCh0aGlzLmhlaWdodCAqIHRoaXMuZHByKTtcblxuICAgIC8vIFJlc2VydmUgY2xlYW4gdG9wL2JvdHRvbSBzYWZlIHpvbmVzIGZvciBIVUQgKyBvcHRpb25hbCAxLWxpbmUgcnVsZSBiYW5uZXIgKyBlbmRsZXNzIHN1c3BlbmQgYmFyXG4gICAgY29uc3QgY29tcGFjdCA9IHRoaXMuaGVpZ2h0IDwgNTIwO1xuICAgIGNvbnN0IGJhbm5lckV4dHJhID0gdGhpcy5oYXNSdWxlQmFubmVyID8gKGNvbXBhY3QgPyAyNCA6IDMwKSA6IDA7XG4gICAgY29uc3Qgc3VzcGVuZEV4dHJhID0gdGhpcy5oYXNTdXNwZW5kQmFyICYmICFjb21wYWN0ID8gNTQgOiAwO1xuICAgIGNvbnN0IHRvcE1hcmdpbiA9IChjb21wYWN0ID8gOTQgOiAxMjYpICsgYmFubmVyRXh0cmE7XG4gICAgY29uc3QgYm90dG9tTWFyZ2luID0gKGNvbXBhY3QgPyA1OCA6IDc0KSArIHN1c3BlbmRFeHRyYTtcbiAgICBjb25zdCBhdmFpbEggPSBNYXRoLm1heCgxOTAsIHRoaXMuaGVpZ2h0IC0gdG9wTWFyZ2luIC0gYm90dG9tTWFyZ2luKTtcbiAgICBjb25zdCBhdmFpbFcgPSBNYXRoLm1pbig0NjAsIHRoaXMud2lkdGggLSAyMCk7XG5cbiAgICAvLyBGb3IgbGFyZ2UgbXVsdGktdGllciBoYXJkIG1hcHMgb24gdGFsbC9wb3J0cmFpdCBzY3JlZW5zLCBleHBhbmQgdmVydGljYWxseSB0byB1c2UgZnJlZSBoZWlnaHRcbiAgICBsZXQgdGFyZ2V0QXNwZWN0ID0gMC43NDtcbiAgICBpZiAodGhpcy5pc0xhcmdlTWFwKSB7XG4gICAgICBpZiAoYXZhaWxIID4gYXZhaWxXICogMS4yNSkge1xuICAgICAgICB0YXJnZXRBc3BlY3QgPSBNYXRoLm1heCgwLjU2LCBhdmFpbFcgLyBhdmFpbEgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGFyZ2V0QXNwZWN0ID0gMC43ODtcbiAgICAgIH1cbiAgICB9XG5cbiAgICBsZXQgYncgPSBhdmFpbFc7XG4gICAgbGV0IGJoID0gYncgLyB0YXJnZXRBc3BlY3Q7XG4gICAgaWYgKGJoID4gYXZhaWxIKSB7XG4gICAgICBiaCA9IGF2YWlsSDtcbiAgICAgIGJ3ID0gTWF0aC5taW4oYXZhaWxXLCBiaCAqIHRhcmdldEFzcGVjdCk7XG4gICAgfVxuICAgIHRoaXMuYm9hcmQgPSB7XG4gICAgICB4OiAodGhpcy53aWR0aCAtIGJ3KSAvIDIsXG4gICAgICB5OiB0b3BNYXJnaW4gKyAoYXZhaWxIIC0gYmgpIC8gMixcbiAgICAgIHc6IGJ3LFxuICAgICAgaDogYmgsXG4gICAgfTtcbiAgfVxuXG4gIHJlc2V0Rm9yUHV6emxlKHB1enpsZTogUHV6emxlRGVmKTogdm9pZCB7XG4gICAgY29uc3QgbmV4dExhcmdlID0gQm9vbGVhbihwdXp6bGUuaXNMYXJnZU1hcCk7XG4gICAgaWYgKHRoaXMuaXNMYXJnZU1hcCAhPT0gbmV4dExhcmdlKSB7XG4gICAgICB0aGlzLmlzTGFyZ2VNYXAgPSBuZXh0TGFyZ2U7XG4gICAgICB0aGlzLnJlc2l6ZSgpO1xuICAgIH1cbiAgICB0aGlzLnBhcnRpY2xlcyA9IFtdO1xuICAgIHRoaXMudHJhdmVsaW5nID0gW107XG4gICAgdGhpcy5waW5QdWxsUHJvZ3Jlc3MgPSB7fTtcbiAgICB0aGlzLnBpbkZsYXNoVGltZXIgPSB7fTtcbiAgICB0aGlzLmhpbnRQaW5JZCA9IG51bGw7XG4gICAgdGhpcy5zaGFrZVRpbWUgPSAwO1xuICAgIGZvciAoY29uc3QgcCBvZiBwdXp6bGUucGlucykge1xuICAgICAgdGhpcy5waW5QdWxsUHJvZ3Jlc3NbcC5pZF0gPSAwO1xuICAgICAgdGhpcy5waW5GbGFzaFRpbWVyW3AuaWRdID0gMDtcbiAgICB9XG4gICAgY29uc3QgY2hhbWJlck1hcCA9IG5ldyBNYXAocHV6emxlLmNoYW1iZXJzLm1hcCgoYykgPT4gW2MuaWQsIGNdKSk7XG4gICAgdGhpcy5jb21wdXRlUGluR2VvbWV0cmllcyhwdXp6bGUsIGNoYW1iZXJNYXApO1xuICB9XG5cbiAgZXhwb3J0Qm9hcmRWaXN1YWxTdGF0ZSgpOiB7XG4gICAgcGluUHVsbFByb2dyZXNzOiBSZWNvcmQ8c3RyaW5nLCBudW1iZXI+O1xuICAgIHRyYXZlbGluZzogVHJhdmVsaW5nSXRlbVtdO1xuICAgIGhpbnRQaW5JZDogc3RyaW5nIHwgbnVsbDtcbiAgfSB7XG4gICAgcmV0dXJuIHtcbiAgICAgIHBpblB1bGxQcm9ncmVzczogeyAuLi50aGlzLnBpblB1bGxQcm9ncmVzcyB9LFxuICAgICAgdHJhdmVsaW5nOiB0aGlzLnRyYXZlbGluZy5tYXAoKHRyKSA9PiAoeyAuLi50ciB9KSksXG4gICAgICBoaW50UGluSWQ6IHRoaXMuaGludFBpbklkLFxuICAgIH07XG4gIH1cblxuICByZXN0b3JlQm9hcmRWaXN1YWxTdGF0ZShcbiAgICBwdXp6bGU6IFB1enpsZURlZixcbiAgICBzdGF0ZTogUHV6emxlU3RhdGUsXG4gICAgdmlzdWFsOiB7XG4gICAgICBwaW5QdWxsUHJvZ3Jlc3M6IFJlY29yZDxzdHJpbmcsIG51bWJlcj47XG4gICAgICB0cmF2ZWxpbmc6IFRyYXZlbGluZ0l0ZW1bXTtcbiAgICAgIGhpbnRQaW5JZDogc3RyaW5nIHwgbnVsbDtcbiAgICB9LFxuICApOiB2b2lkIHtcbiAgICBjb25zdCB2YWxpZENoYW1iZXJzID0gbmV3IFNldChwdXp6bGUuY2hhbWJlcnMubWFwKChjKSA9PiBjLmlkKSk7XG4gICAgY29uc3QgdmFsaWRQaW5zID0gbmV3IFNldChwdXp6bGUucGlucy5tYXAoKHApID0+IHAuaWQpKTtcblxuICAgIGZvciAoY29uc3QgcCBvZiBwdXp6bGUucGlucykge1xuICAgICAgY29uc3Qgc2F2ZWRQcm9nID0gdmlzdWFsLnBpblB1bGxQcm9ncmVzc1twLmlkXTtcbiAgICAgIGlmICh0eXBlb2Ygc2F2ZWRQcm9nID09PSAnbnVtYmVyJyAmJiBOdW1iZXIuaXNGaW5pdGUoc2F2ZWRQcm9nKSkge1xuICAgICAgICB0aGlzLnBpblB1bGxQcm9ncmVzc1twLmlkXSA9IE1hdGgubWluKDEsIE1hdGgubWF4KDAsIHNhdmVkUHJvZykpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5waW5QdWxsUHJvZ3Jlc3NbcC5pZF0gPSBzdGF0ZS5wdWxsZWRQaW5zLmhhcyhwLmlkKSA/IDEgOiAwO1xuICAgICAgfVxuICAgICAgdGhpcy5waW5GbGFzaFRpbWVyW3AuaWRdID0gMDtcbiAgICB9XG5cbiAgICB0aGlzLnRyYXZlbGluZyA9IHZpc3VhbC50cmF2ZWxpbmdcbiAgICAgIC5maWx0ZXIoKHRyKSA9PiB2YWxpZENoYW1iZXJzLmhhcyh0ci5mcm9tSWQpICYmIHZhbGlkQ2hhbWJlcnMuaGFzKHRyLnRvSWQpKVxuICAgICAgLm1hcCgodHIpID0+ICh7IC4uLnRyIH0pKTtcblxuICAgIHRoaXMuaGludFBpbklkID1cbiAgICAgIHZpc3VhbC5oaW50UGluSWQgJiYgdmFsaWRQaW5zLmhhcyh2aXN1YWwuaGludFBpbklkKSAmJiAhc3RhdGUucHVsbGVkUGlucy5oYXModmlzdWFsLmhpbnRQaW5JZClcbiAgICAgICAgPyB2aXN1YWwuaGludFBpbklkXG4gICAgICAgIDogbnVsbDtcbiAgfVxuXG4gIGdldFRyYXZlbGluZ0NvdW50KCk6IG51bWJlciB7XG4gICAgcmV0dXJuIHRoaXMudHJhdmVsaW5nLmxlbmd0aDtcbiAgfVxuXG4gIHNldEhpbnRQaW4ocGluSWQ6IHN0cmluZyB8IG51bGwpOiB2b2lkIHtcbiAgICB0aGlzLmhpbnRQaW5JZCA9IHBpbklkO1xuICB9XG5cbiAgc2V0SG92ZXJlZFBpbihwaW5JZDogc3RyaW5nIHwgbnVsbCk6IHZvaWQge1xuICAgIHRoaXMuaG92ZXJlZFBpbklkID0gcGluSWQ7XG4gIH1cblxuICB0cmlnZ2VyQmxvY2tlckltcGFjdChub3JtWDogbnVtYmVyLCBub3JtWTogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgY3ggPSB0aGlzLmJ4KG5vcm1YKTtcbiAgICBjb25zdCBjeSA9IHRoaXMuYnkobm9ybVkpO1xuICAgIHRoaXMuc2hha2VUaW1lID0gMC4zNjtcbiAgICB0aGlzLnNoYWtlTWFnID0gOTtcbiAgICBmb3IgKGxldCBpID0gMDsgaSA8IDMwOyBpKyspIHtcbiAgICAgIGNvbnN0IGFuZyA9IHZmeFJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICBjb25zdCBzcCA9IDU1ICsgdmZ4UmFuZG9tKCkgKiAxNzA7XG4gICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgeDogY3gsXG4gICAgICAgIHk6IGN5LFxuICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwLFxuICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwLFxuICAgICAgICByOiA0ICsgdmZ4UmFuZG9tKCkgKiA2LjUsXG4gICAgICAgIGxpZmU6IDAsXG4gICAgICAgIG1heExpZmU6IDAuNDIgKyB2ZnhSYW5kb20oKSAqIDAuMjgsXG4gICAgICAgIGtpbmQ6IGkgJSAyID09PSAwID8gJ2dsaXRjaCcgOiAnYm9vbScsXG4gICAgICAgIGNvbG9yOiBpICUgMyA9PT0gMCA/ICcjZmYzYjRmJyA6IGkgJSAzID09PSAxID8gJyNmZmI4MzAnIDogJyNmZjZiN2InLFxuICAgICAgfSk7XG4gICAgfVxuICB9XG5cbiAgdHJpZ2dlckV2ZW50cyhcbiAgICBwdXp6bGU6IFB1enpsZURlZixcbiAgICBldmVudHM6IEZsb3dFdmVudFtdLFxuICAgIHRydW5jYXRlZEhpdD86IHsgY2h1dGVJZDogc3RyaW5nOyBtYXhUOiBudW1iZXI7IHN1YnN0YW5jZTogU3Vic3RhbmNlIH0sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGNoYW1iZXJNYXAgPSBuZXcgTWFwKHB1enpsZS5jaGFtYmVycy5tYXAoKGMpID0+IFtjLmlkLCBjXSkpO1xuICAgIC8vIFRyYWNrIHBlci1zdWJzdGFuY2UgY2hhaW5lZCBob3AgZGVsYXlzIHNvIG11bHRpLWhvcCBtb3ZlcyBhbmltYXRlIHNlcXVlbnRpYWxseVxuICAgIGNvbnN0IGFycml2YWxEZWxheUJ5Q2hhbWJlclN1YiA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgICBmb3IgKGNvbnN0IGV2IG9mIGV2ZW50cykge1xuICAgICAgaWYgKGV2LnR5cGUgPT09ICdwaW5fcHVsbCcgJiYgZXYucGluSWRzKSB7XG4gICAgICAgIGZvciAoY29uc3QgaWQgb2YgZXYucGluSWRzKSB7XG4gICAgICAgICAgdGhpcy5waW5GbGFzaFRpbWVyW2lkXSA9IDAuNjU7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoZXYudHlwZSA9PT0gJ21vdmUnICYmIGV2LmZyb20gJiYgZXYudG8gJiYgZXYuc3Vic3RhbmNlKSB7XG4gICAgICAgIGNvbnN0IGR1ciA9IGV2LnN1YnN0YW5jZSA9PT0gJ3dhdGVyJyB8fCBldi5zdWJzdGFuY2UgPT09ICdsYXZhJyA/IDAuMzQgOiAwLjQwO1xuICAgICAgICBjb25zdCBmcm9tS2V5ID0gYCR7ZXYuZnJvbX18JHtldi5zdWJzdGFuY2V9YDtcbiAgICAgICAgY29uc3QgZGVsYXkgPSBhcnJpdmFsRGVsYXlCeUNoYW1iZXJTdWIuZ2V0KGZyb21LZXkpID8/IDA7XG4gICAgICAgIGNvbnN0IGlzSGl0SG9wID1cbiAgICAgICAgICBCb29sZWFuKHRydW5jYXRlZEhpdCkgJiZcbiAgICAgICAgICBldi5jaHV0ZUlkID09PSB0cnVuY2F0ZWRIaXQhLmNodXRlSWQgJiZcbiAgICAgICAgICBldi5zdWJzdGFuY2UgPT09IHRydW5jYXRlZEhpdCEuc3Vic3RhbmNlO1xuICAgICAgICBjb25zdCBtYXhUID0gaXNIaXRIb3AgPyB0cnVuY2F0ZWRIaXQhLm1heFQgOiAxO1xuICAgICAgICB0aGlzLnRyYXZlbGluZy5wdXNoKHtcbiAgICAgICAgICBzdWJzdGFuY2U6IGV2LnN1YnN0YW5jZSxcbiAgICAgICAgICBmcm9tSWQ6IGV2LmZyb20sXG4gICAgICAgICAgdG9JZDogZXYudG8sXG4gICAgICAgICAgdDogMCxcbiAgICAgICAgICBtYXhULFxuICAgICAgICAgIGRlbGF5LFxuICAgICAgICAgIGR1cmF0aW9uOiBkdXIsXG4gICAgICAgIH0pO1xuICAgICAgICBpZiAoIWlzSGl0SG9wKSB7XG4gICAgICAgICAgYXJyaXZhbERlbGF5QnlDaGFtYmVyU3ViLnNldChgJHtldi50b318JHtldi5zdWJzdGFuY2V9YCwgZGVsYXkgKyBkdXIgKiAwLjg1KTtcbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChldi50eXBlID09PSAnY29vbF9zdGVhbScgJiYgZXYuY2hhbWJlcklkKSB7XG4gICAgICAgIC8vIENyeW8gY29vbGluZyBtaXN0ICsgY3lhbiBkYXRhIGZyb3N0IHNwYXJrc1xuICAgICAgICBjb25zdCBjaCA9IGNoYW1iZXJNYXAuZ2V0KGV2LmNoYW1iZXJJZCk7XG4gICAgICAgIGlmIChjaCkge1xuICAgICAgICAgIGNvbnN0IGN4ID0gdGhpcy5ieChjaC54KTtcbiAgICAgICAgICBjb25zdCBjeSA9IHRoaXMuYnkoY2gueSk7XG4gICAgICAgICAgZm9yIChsZXQgaSA9IDA7IGkgPCAyMDsgaSsrKSB7XG4gICAgICAgICAgICBjb25zdCBhbmcgPSB2ZnhSYW5kb20oKSAqIE1hdGguUEkgKiAyO1xuICAgICAgICAgICAgY29uc3Qgc3AgPSAyNCArIHZmeFJhbmRvbSgpICogNzI7XG4gICAgICAgICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgICAgICAgeDogY3ggKyAodmZ4UmFuZG9tKCkgLSAwLjUpICogdGhpcy5idyhjaC53KSAqIDAuNSxcbiAgICAgICAgICAgICAgeTogY3kgKyAodmZ4UmFuZG9tKCkgLSAwLjUpICogdGhpcy5iaChjaC5oKSAqIDAuMyxcbiAgICAgICAgICAgICAgdng6IE1hdGguY29zKGFuZykgKiBzcCAqIDAuNixcbiAgICAgICAgICAgICAgdnk6IC0zMiAtIHZmeFJhbmRvbSgpICogNzUsXG4gICAgICAgICAgICAgIHI6IDcgKyB2ZnhSYW5kb20oKSAqIDEyLFxuICAgICAgICAgICAgICBsaWZlOiAwLFxuICAgICAgICAgICAgICBtYXhMaWZlOiAwLjcgKyB2ZnhSYW5kb20oKSAqIDAuNDUsXG4gICAgICAgICAgICAgIGtpbmQ6ICdzdGVhbScsXG4gICAgICAgICAgICAgIGNvbG9yOiBpICUgMiA9PT0gMCA/ICdyZ2JhKDEzMCwgMjM4LCAyNTUsIDAuNzIpJyA6ICdyZ2JhKDIyMCwgMjUyLCAyNTUsIDAuOCknLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfVxuICAgICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMTI7IGkrKykge1xuICAgICAgICAgICAgY29uc3QgYW5nID0gdmZ4UmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICAgICAgICAgIGNvbnN0IHNwID0gNDUgKyB2ZnhSYW5kb20oKSAqIDExMDtcbiAgICAgICAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICAgICAgICB4OiBjeCxcbiAgICAgICAgICAgICAgeTogY3ksXG4gICAgICAgICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3AsXG4gICAgICAgICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3AgLSAyMCxcbiAgICAgICAgICAgICAgcjogMyArIHZmeFJhbmRvbSgpICogMy41LFxuICAgICAgICAgICAgICBsaWZlOiAwLFxuICAgICAgICAgICAgICBtYXhMaWZlOiAwLjUgKyB2ZnhSYW5kb20oKSAqIDAuMzUsXG4gICAgICAgICAgICAgIGtpbmQ6ICdzcGFya2xlJyxcbiAgICAgICAgICAgICAgY29sb3I6ICcjNmNlZWZmJyxcbiAgICAgICAgICAgIH0pO1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuICAgICAgfSBlbHNlIGlmIChldi50eXBlID09PSAnZXhwbG9kZScgJiYgZXYuY2hhbWJlcklkKSB7XG4gICAgICAgIC8vIFJlZCBidWcgZ2xpdGNoIC8gZXJyb3IgYnVyc3RcbiAgICAgICAgY29uc3QgY2ggPSBjaGFtYmVyTWFwLmdldChldi5jaGFtYmVySWQpO1xuICAgICAgICBpZiAoY2gpIHtcbiAgICAgICAgICBjb25zdCBjeCA9IHRoaXMuYngoY2gueCk7XG4gICAgICAgICAgY29uc3QgY3kgPSB0aGlzLmJ5KGNoLnkpO1xuICAgICAgICAgIHRoaXMuc2hha2VUaW1lID0gMC4zMjtcbiAgICAgICAgICB0aGlzLnNoYWtlTWFnID0gODtcbiAgICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI4OyBpKyspIHtcbiAgICAgICAgICAgIGNvbnN0IGFuZyA9IHZmeFJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICAgICAgICBjb25zdCBzcCA9IDU1ICsgdmZ4UmFuZG9tKCkgKiAxNjU7XG4gICAgICAgICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgICAgICAgeDogY3gsXG4gICAgICAgICAgICAgIHk6IGN5LFxuICAgICAgICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwLFxuICAgICAgICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwLFxuICAgICAgICAgICAgICByOiA0ICsgdmZ4UmFuZG9tKCkgKiA3LFxuICAgICAgICAgICAgICBsaWZlOiAwLFxuICAgICAgICAgICAgICBtYXhMaWZlOiAwLjQgKyB2ZnhSYW5kb20oKSAqIDAuMyxcbiAgICAgICAgICAgICAga2luZDogaSAlIDMgPT09IDAgPyAnYm9vbScgOiAnZ2xpdGNoJyxcbiAgICAgICAgICAgICAgY29sb3I6IGkgJSAzID09PSAwID8gJyNmZjQyNTInIDogaSAlIDMgPT09IDEgPyAnI2ZmMmE4NScgOiAnI2ZmOTEzOCcsXG4gICAgICAgICAgICB9KTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAoZXYudHlwZSA9PT0gJ2tleV91bmxvY2snICYmIGV2LmNoYW1iZXJJZCkge1xuICAgICAgICAvLyBBY2Nlc3Mga2V5IGF1dGhlbnRpY2F0aW9uIGJ1cnN0IChnb2xkICsgY3lhbilcbiAgICAgICAgY29uc3QgY2ggPSBjaGFtYmVyTWFwLmdldChldi5jaGFtYmVySWQpO1xuICAgICAgICBpZiAoY2gpIHtcbiAgICAgICAgICBjb25zdCBjeCA9IHRoaXMuYngoY2gueCk7XG4gICAgICAgICAgY29uc3QgY3kgPSB0aGlzLmJ5KGNoLnkpO1xuICAgICAgICAgIGZvciAobGV0IGkgPSAwOyBpIDwgMjQ7IGkrKykge1xuICAgICAgICAgICAgY29uc3QgYW5nID0gdmZ4UmFuZG9tKCkgKiBNYXRoLlBJICogMjtcbiAgICAgICAgICAgIGNvbnN0IHNwID0gNDAgKyB2ZnhSYW5kb20oKSAqIDExNTtcbiAgICAgICAgICAgIHRoaXMucGFydGljbGVzLnB1c2goe1xuICAgICAgICAgICAgICB4OiBjeCxcbiAgICAgICAgICAgICAgeTogY3ksXG4gICAgICAgICAgICAgIHZ4OiBNYXRoLmNvcyhhbmcpICogc3AsXG4gICAgICAgICAgICAgIHZ5OiBNYXRoLnNpbihhbmcpICogc3AgLSAyMCxcbiAgICAgICAgICAgICAgcjogMy41ICsgdmZ4UmFuZG9tKCkgKiA0LjUsXG4gICAgICAgICAgICAgIGxpZmU6IDAsXG4gICAgICAgICAgICAgIG1heExpZmU6IDAuNTggKyB2ZnhSYW5kb20oKSAqIDAuNCxcbiAgICAgICAgICAgICAga2luZDogaSAlIDIgPT09IDAgPyAnc3BhcmtsZScgOiAnZ2xpdGNoJyxcbiAgICAgICAgICAgICAgY29sb3I6IGkgJSAyID09PSAwID8gJyNmZmU1ODgnIDogJyM1ZWYyZmYnLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9IGVsc2UgaWYgKGV2LnR5cGUgPT09ICdnZW1fY29sbGVjdCcgJiYgZXYuY2hhbWJlcklkKSB7XG4gICAgICAgIC8vIERhdGEgZmlsZSB0cmFuc2ZlciB0byBTU0QgKGJyaWdodCBlbWVyYWxkICsgZ29sZCBkYXRhIGJpdHMpXG4gICAgICAgIGNvbnN0IGNoID0gY2hhbWJlck1hcC5nZXQoZXYuY2hhbWJlcklkKTtcbiAgICAgICAgaWYgKGNoKSB7XG4gICAgICAgICAgY29uc3QgY3ggPSB0aGlzLmJ4KGNoLngpO1xuICAgICAgICAgIGNvbnN0IGN5ID0gdGhpcy5ieShjaC55KTtcbiAgICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IDI4OyBpKyspIHtcbiAgICAgICAgICAgIGNvbnN0IGFuZyA9IHZmeFJhbmRvbSgpICogTWF0aC5QSSAqIDI7XG4gICAgICAgICAgICBjb25zdCBzcCA9IDM1ICsgdmZ4UmFuZG9tKCkgKiAxMjU7XG4gICAgICAgICAgICB0aGlzLnBhcnRpY2xlcy5wdXNoKHtcbiAgICAgICAgICAgICAgeDogY3gsXG4gICAgICAgICAgICAgIHk6IGN5LFxuICAgICAgICAgICAgICB2eDogTWF0aC5jb3MoYW5nKSAqIHNwLFxuICAgICAgICAgICAgICB2eTogTWF0aC5zaW4oYW5nKSAqIHNwIC0gMzUsXG4gICAgICAgICAgICAgIHI6IDMgKyB2ZnhSYW5kb20oKSAqIDQuOCxcbiAgICAgICAgICAgICAgbGlmZTogMCxcbiAgICAgICAgICAgICAgbWF4TGlmZTogMC42NSArIHZmeFJhbmRvbSgpICogMC40NSxcbiAgICAgICAgICAgICAga2luZDogaSAlIDMgPT09IDAgPyAnZ2xpdGNoJyA6ICdzcGFya2xlJyxcbiAgICAgICAgICAgICAgY29sb3I6IGkgJSAyID09PSAwID8gJyM1N2ZmYjgnIDogJyNmZmU1ODgnLFxuICAgICAgICAgICAgfSk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBieChueDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5ib2FyZC54ICsgbnggKiB0aGlzLmJvYXJkLnc7XG4gIH1cbiAgcHJpdmF0ZSBieShueTogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gdGhpcy5ib2FyZC55ICsgbnkgKiB0aGlzLmJvYXJkLmg7XG4gIH1cbiAgcHJpdmF0ZSBidyhudzogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gbncgKiB0aGlzLmJvYXJkLnc7XG4gIH1cbiAgcHJpdmF0ZSBiaChuaDogbnVtYmVyKTogbnVtYmVyIHtcbiAgICByZXR1cm4gbmggKiB0aGlzLmJvYXJkLmg7XG4gIH1cblxuICB1cGRhdGUoZHQ6IG51bWJlciwgcHV6emxlOiBQdXp6bGVEZWYgfCBudWxsLCBzdGF0ZTogUHV6emxlU3RhdGUgfCBudWxsKTogdm9pZCB7XG4gICAgdGhpcy50aW1lICs9IGR0O1xuICAgIGlmICh0aGlzLnNoYWtlVGltZSA+IDApIHtcbiAgICAgIHRoaXMuc2hha2VUaW1lID0gTWF0aC5tYXgoMCwgdGhpcy5zaGFrZVRpbWUgLSBkdCk7XG4gICAgfVxuXG4gICAgaWYgKHB1enpsZSAmJiBzdGF0ZSkge1xuICAgICAgZm9yIChjb25zdCBwIG9mIHB1enpsZS5waW5zKSB7XG4gICAgICAgIGNvbnN0IHB1bGxlZCA9IHN0YXRlLnB1bGxlZFBpbnMuaGFzKHAuaWQpO1xuICAgICAgICBjb25zdCBjdXIgPSB0aGlzLnBpblB1bGxQcm9ncmVzc1twLmlkXSA/PyAwO1xuICAgICAgICBjb25zdCB0YXJnZXQgPSBwdWxsZWQgPyAxIDogMDtcbiAgICAgICAgaWYgKGN1ciAhPT0gdGFyZ2V0KSB7XG4gICAgICAgICAgY29uc3Qgc3BlZWQgPSA1LjI7XG4gICAgICAgICAgdGhpcy5waW5QdWxsUHJvZ3Jlc3NbcC5pZF0gPVxuICAgICAgICAgICAgY3VyIDwgdGFyZ2V0ID8gTWF0aC5taW4oMSwgY3VyICsgZHQgKiBzcGVlZCkgOiBNYXRoLm1heCgwLCBjdXIgLSBkdCAqIHNwZWVkKTtcbiAgICAgICAgfVxuICAgICAgICBjb25zdCBmbCA9IHRoaXMucGluRmxhc2hUaW1lcltwLmlkXSA/PyAwO1xuICAgICAgICBpZiAoZmwgPiAwKSB7XG4gICAgICAgICAgdGhpcy5waW5GbGFzaFRpbWVyW3AuaWRdID0gTWF0aC5tYXgoMCwgZmwgLSBkdCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG5cbiAgICBmb3IgKGxldCBpID0gdGhpcy50cmF2ZWxpbmcubGVuZ3RoIC0gMTsgaSA+PSAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IHRyID0gdGhpcy50cmF2ZWxpbmdbaV07XG4gICAgICBpZiAodHIuZGVsYXkgPiAwKSB7XG4gICAgICAgIHRyLmRlbGF5ID0gTWF0aC5tYXgoMCwgdHIuZGVsYXkgLSBkdCk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgdHIudCArPSBkdCAvIHRyLmR1cmF0aW9uO1xuICAgICAgaWYgKHRyLnQgPj0gdHIubWF4VCkge1xuICAgICAgICB0aGlzLnRyYXZlbGluZy5zcGxpY2UoaSwgMSk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IHRoaXMucGFydGljbGVzLmxlbmd0aCAtIDE7IGkgPj0gMDsgaS0tKSB7XG4gICAgICBjb25zdCBwID0gdGhpcy5wYXJ0aWNsZXNbaV07XG4gICAgICBwLmxpZmUgKz0gZHQ7XG4gICAgICBpZiAocC5saWZlID49IHAubWF4TGlmZSkge1xuICAgICAgICB0aGlzLnBhcnRpY2xlcy5zcGxpY2UoaSwgMSk7XG4gICAgICAgIGNvbnRpbnVlO1xuICAgICAgfVxuICAgICAgcC54ICs9IHAudnggKiBkdDtcbiAgICAgIHAueSArPSBwLnZ5ICogZHQ7XG4gICAgICBpZiAocC5raW5kID09PSAnc3RlYW0nKSB7XG4gICAgICAgIHAuciArPSBkdCAqIDE1O1xuICAgICAgICBwLnZ4ICo9IDAuOTY7XG4gICAgICB9IGVsc2UgaWYgKHAua2luZCA9PT0gJ3NwYXJrbGUnKSB7XG4gICAgICAgIHAudnkgKz0gMTEwICogZHQ7XG4gICAgICB9IGVsc2UgaWYgKHAua2luZCA9PT0gJ2Jvb20nIHx8IHAua2luZCA9PT0gJ2dsaXRjaCcpIHtcbiAgICAgICAgcC52eCAqPSAwLjkyO1xuICAgICAgICBwLnZ5ICo9IDAuOTI7XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgLyoqXG4gICAqIE9yaWVudGVkIG1lY2hhbmljYWwgc2h1dHRlciBoaXQtdGVzdCBndWFyYW50ZWVpbmcgPj00NHB4IG1vYmlsZSB0YXAgdGFyZ2V0c1xuICAgKiB3aGlsZSByZXNvbHZpbmcgc3RyaWN0bHkgdG8gdGhlIGNsb3Nlc3Qgc2h1dHRlciBzbyBhZGphY2VudCBzaHV0dGVycyBuZXZlciBtaXNmaXJlLlxuICAgKi9cbiAgaGl0VGVzdFBpbihjbGllbnRYOiBudW1iZXIsIGNsaWVudFk6IG51bWJlciwgc3RhdGU6IFB1enpsZVN0YXRlIHwgbnVsbCk6IHN0cmluZyB8IG51bGwge1xuICAgIGlmICghc3RhdGUgfHwgc3RhdGUuc3RhdHVzICE9PSAnYWN0aXZlJykgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgcmVjdCA9IHRoaXMuY2FudmFzLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpO1xuICAgIGNvbnN0IHggPSBjbGllbnRYIC0gcmVjdC5sZWZ0O1xuICAgIGNvbnN0IHkgPSBjbGllbnRZIC0gcmVjdC50b3A7XG5cbiAgICBsZXQgYmVzdElkOiBzdHJpbmcgfCBudWxsID0gbnVsbDtcbiAgICBsZXQgYmVzdFZpc3VhbERpc3QgPSBJbmZpbml0eTtcbiAgICBsZXQgYmVzdENlbnRlckRpc3QgPSBJbmZpbml0eTtcblxuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLnBpbkdlb21zKSB7XG4gICAgICBpZiAoc3RhdGUucHVsbGVkUGlucy5oYXMoZy5waW5JZCkpIGNvbnRpbnVlO1xuXG4gICAgICAvLyBUcmFuc2Zvcm0gdGFwIGludG8gc2h1dHRlcidzIGxvY2FsIGNvb3JkaW5hdGUgZnJhbWUgKGx4IGFjcm9zcyBjb3JyaWRvciwgbHkgYWxvbmcgY29ycmlkb3IpXG4gICAgICBjb25zdCBkeCA9IHggLSBnLmN4O1xuICAgICAgY29uc3QgZHkgPSB5IC0gZy5jeTtcbiAgICAgIGNvbnN0IGNvcyA9IE1hdGguY29zKC1nLmFuZ2xlKTtcbiAgICAgIGNvbnN0IHNpbiA9IE1hdGguc2luKC1nLmFuZ2xlKTtcbiAgICAgIGNvbnN0IGx4ID0gZHggKiBjb3MgLSBkeSAqIHNpbjtcbiAgICAgIGNvbnN0IGx5ID0gZHggKiBzaW4gKyBkeSAqIGNvcztcblxuICAgICAgY29uc3QgaGFsZklubmVyID0gZy5pbm5lclcgKiAwLjU7XG4gICAgICBjb25zdCBtaW5YID0gLWhhbGZJbm5lciAtIGcubGVmdFBvZFc7XG4gICAgICBjb25zdCBtYXhYID0gaGFsZklubmVyICsgZy5yaWdodFBvZFc7XG4gICAgICBjb25zdCB2aXNNaWRYID0gKG1pblggKyBtYXhYKSAqIDAuNTtcbiAgICAgIGNvbnN0IHZpc0hhbGZXID0gKG1heFggLSBtaW5YKSAqIDAuNTtcbiAgICAgIGNvbnN0IHZpc0hhbGZIID0gZy5mcmFtZUggKiAwLjU7XG4gICAgICAvLyBHdWFyYW50ZWUgYXQgbGVhc3QgNDR4NDRweCB0b3VjaCB0YXJnZXQgb24gbW9iaWxlXG4gICAgICBjb25zdCBoaXRIYWxmVyA9IE1hdGgubWF4KDIyLCB2aXNIYWxmVyArIDQpO1xuICAgICAgY29uc3QgaGl0SGFsZkggPSBNYXRoLm1heCgyMiwgdmlzSGFsZkggKyAxMCk7XG5cbiAgICAgIGlmIChNYXRoLmFicyhseCAtIHZpc01pZFgpIDw9IGhpdEhhbGZXICYmIE1hdGguYWJzKGx5KSA8PSBoaXRIYWxmSCkge1xuICAgICAgICAvLyBEaXN0YW5jZSB0byBhY3R1YWwgdmlzdWFsIHNodXR0ZXIgYm9keSAoMCBpZiBkaXJlY3RseSBvbiB0aGUgc2h1dHRlcilcbiAgICAgICAgY29uc3QgZXggPSBseCA8IG1pblggPyBtaW5YIC0gbHggOiBseCA+IG1heFggPyBseCAtIG1heFggOiAwO1xuICAgICAgICBjb25zdCBleSA9IE1hdGgubWF4KDAsIE1hdGguYWJzKGx5KSAtIHZpc0hhbGZIKTtcbiAgICAgICAgY29uc3QgdmlzdWFsRGlzdCA9IE1hdGguaHlwb3QoZXgsIGV5KTtcbiAgICAgICAgY29uc3QgY2VudGVyRGlzdCA9IE1hdGguaHlwb3QobHggLSB2aXNNaWRYLCBseSk7XG5cbiAgICAgICAgaWYgKFxuICAgICAgICAgIHZpc3VhbERpc3QgPCBiZXN0VmlzdWFsRGlzdCAtIDAuNSB8fFxuICAgICAgICAgIChNYXRoLmFicyh2aXN1YWxEaXN0IC0gYmVzdFZpc3VhbERpc3QpIDw9IDAuNSAmJiBjZW50ZXJEaXN0IDwgYmVzdENlbnRlckRpc3QpXG4gICAgICAgICkge1xuICAgICAgICAgIGJlc3RWaXN1YWxEaXN0ID0gdmlzdWFsRGlzdDtcbiAgICAgICAgICBiZXN0Q2VudGVyRGlzdCA9IGNlbnRlckRpc3Q7XG4gICAgICAgICAgYmVzdElkID0gZy5waW5JZDtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH1cblxuICAgIHJldHVybiBiZXN0SWQ7XG4gIH1cblxuICBnZXRQaW5DZW50ZXIocGluSWQ6IHN0cmluZyk6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwge1xuICAgIGNvbnN0IGcgPSB0aGlzLnBpbkdlb21zLmZpbmQoKHApID0+IHAucGluSWQgPT09IHBpbklkKTtcbiAgICBpZiAoIWcpIHJldHVybiBudWxsO1xuICAgIHJldHVybiB7IHg6IGcuY3gsIHk6IGcuY3kgfTtcbiAgfVxuXG4gIGdldFBpbklkQnlOdW1iZXIoa2V5TnVtYmVyOiBudW1iZXIpOiBzdHJpbmcgfCBudWxsIHtcbiAgICBjb25zdCBnID0gdGhpcy5waW5HZW9tcy5maW5kKChwKSA9PiBwLmtleU51bWJlciA9PT0ga2V5TnVtYmVyKTtcbiAgICByZXR1cm4gZyA/IGcucGluSWQgOiBudWxsO1xuICB9XG5cbiAgZ2V0UGluTnVtYmVyTWFwKCk6IFJlY29yZDxudW1iZXIsIHN0cmluZz4ge1xuICAgIGNvbnN0IG1hcDogUmVjb3JkPG51bWJlciwgc3RyaW5nPiA9IHt9O1xuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLnBpbkdlb21zKSB7XG4gICAgICBtYXBbZy5rZXlOdW1iZXJdID0gZy5waW5JZDtcbiAgICB9XG4gICAgcmV0dXJuIG1hcDtcbiAgfVxuXG4gIHJlbmRlcihwdXp6bGU6IFB1enpsZURlZiB8IG51bGwsIHN0YXRlOiBQdXp6bGVTdGF0ZSB8IG51bGwsIHB1enpsZVRpbWUgPSAwKTogdm9pZCB7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5jdHg7XG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguc2NhbGUodGhpcy5kcHIsIHRoaXMuZHByKTtcblxuICAgIC8vIDEuIFRpdGxlIFBDIGRlc2sgYmFja2dyb3VuZCBPUiBkZWVwLWdyZWVuIG1vdGhlcmJvYXJkIGdhbWVwbGF5IGJhY2tncm91bmRcbiAgICB0aGlzLmRyYXdCYWNrZ3JvdW5kKGN0eCk7XG5cbiAgICBpZiAoIXRoaXMuaXNUaXRsZU1vZGUgJiYgcHV6emxlICYmIHN0YXRlKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgaWYgKHRoaXMuc2hha2VUaW1lID4gMCkge1xuICAgICAgICBjb25zdCBzID0gKHRoaXMuc2hha2VUaW1lIC8gMC4zMikgKiB0aGlzLnNoYWtlTWFnO1xuICAgICAgICBjdHgudHJhbnNsYXRlKCh2ZnhSYW5kb20oKSAtIDAuNSkgKiBzICogMiwgKHZmeFJhbmRvbSgpIC0gMC41KSAqIHMgKiAyKTtcbiAgICAgIH1cblxuICAgICAgdGhpcy5kcmF3Qm9hcmRGcmFtZShjdHgpO1xuICAgICAgY29uc3QgY2hhbWJlck1hcCA9IG5ldyBNYXAocHV6emxlLmNoYW1iZXJzLm1hcCgoYykgPT4gW2MuaWQsIGNdKSk7XG5cbiAgICAgIC8vIDIuIFRoaWNrLCBnbG93aW5nIHBsYXlhYmxlIHRyYW5zZmVyIGNpcmN1aXRzIChoaWdoIGNvbnRyYXN0IGFnYWluc3QgZGFyayBQQ0IpXG4gICAgICBmb3IgKGNvbnN0IGN0IG9mIHB1enpsZS5jaHV0ZXMpIHtcbiAgICAgICAgY29uc3QgZnJvbSA9IGNoYW1iZXJNYXAuZ2V0KGN0LmZyb20pO1xuICAgICAgICBjb25zdCB0byA9IGNoYW1iZXJNYXAuZ2V0KGN0LnRvKTtcbiAgICAgICAgaWYgKGZyb20gJiYgdG8pIHRoaXMuZHJhd0NodXRlKGN0eCwgY3QsIGZyb20sIHRvLCBzdGF0ZSk7XG4gICAgICB9XG5cbiAgICAgIC8vIDMuIFBDQiBtb2R1bGUgYmF5cyAoYmFja2dyb3VuZHMgKyBjb250ZW50cylcbiAgICAgIGZvciAoY29uc3QgY2ggb2YgcHV6emxlLmNoYW1iZXJzKSB7XG4gICAgICAgIHRoaXMuZHJhd0NoYW1iZXJCYWNrKGN0eCwgY2gsIHN0YXRlKTtcbiAgICAgIH1cbiAgICAgIGZvciAoY29uc3QgY2ggb2YgcHV6emxlLmNoYW1iZXJzKSB7XG4gICAgICAgIHRoaXMuZHJhd0NoYW1iZXJDb250ZW50cyhjdHgsIGNoLCBzdGF0ZS5jb250ZW50c1tjaC5pZF0gfHwgW10sIHN0YXRlKTtcbiAgICAgIH1cblxuICAgICAgLy8gNC4gU21vb3RobHkgdHJhdmVsaW5nIGl0ZW1zIG1vdmluZyBhbG9uZyB0cmFuc2ZlciBjaXJjdWl0c1xuICAgICAgdGhpcy5kcmF3VHJhdmVsaW5nSXRlbXMoY3R4LCBjaGFtYmVyTWFwKTtcblxuICAgICAgLy8gNS4gQ2hhbWJlciBmcm9udCBnbGFzcy9mcmFtZSBzcGVjdWxhciBoaWdobGlnaHRzICYgbWV0YWxsaWMgcmltc1xuICAgICAgZm9yIChjb25zdCBjaCBvZiBwdXp6bGUuY2hhbWJlcnMpIHtcbiAgICAgICAgdGhpcy5kcmF3Q2hhbWJlckZyb250KGN0eCwgY2gsIHN0YXRlKTtcbiAgICAgIH1cblxuICAgICAgLy8gNWIuIEhhcmQtbW9kZSBwZXJpb2RpYyBob3Jpem9udGFsIG1vdmluZyBvYnN0YWNsZSBibG9ja3MgKHJhaWxzICsgZGlyZWN0aW9uICsgcGFzc2FibGUgZ2FwKVxuICAgICAgaWYgKHB1enpsZS5ibG9ja2VycyAmJiBwdXp6bGUuYmxvY2tlcnMubGVuZ3RoID4gMCkge1xuICAgICAgICB0aGlzLmRyYXdNb3ZpbmdCbG9ja2VycyhjdHgsIHB1enpsZSwgY2hhbWJlck1hcCwgcHV6emxlVGltZSk7XG4gICAgICB9XG5cbiAgICAgIC8vIDYuIExpbmtlZCB0ZXJtaW5hbCBwaW4gY29ubmVjdG9yIGxpbmVzXG4gICAgICB0aGlzLmNvbXB1dGVQaW5HZW9tZXRyaWVzKHB1enpsZSwgY2hhbWJlck1hcCk7XG4gICAgICB0aGlzLmRyYXdMaW5rZWRQaW5Db25uZWN0b3JzKGN0eCwgc3RhdGUpO1xuXG4gICAgICAvLyA3LiBNZWNoYW5pY2FsIHNodXR0ZXJzIHdpdGggbGlua2VkIEEvQiBiYWRnZXMgYW5kIDEuLjkgbnVtYmVyIGJhZGdlc1xuICAgICAgZm9yIChjb25zdCBnIG9mIHRoaXMucGluR2VvbXMpIHtcbiAgICAgICAgdGhpcy5kcmF3UGluKGN0eCwgZywgc3RhdGUpO1xuICAgICAgfVxuXG4gICAgICAvLyA4LiBQQyBkYXRhLXJlc2N1ZSBWRlggcGFydGljbGVzXG4gICAgICB0aGlzLmRyYXdQYXJ0aWNsZXMoY3R4KTtcblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3QmFja2dyb3VuZChjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIC8vIERlZXAgUENCIGVtZXJhbGQgYmFzZSBncmFkaWVudFxuICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgMCwgMCwgdGhpcy5oZWlnaHQpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAsICcjMDQxNDBmJyk7XG4gICAgZ3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzA3MjIxOScpO1xuICAgIGdyYWQuYWRkQ29sb3JTdG9wKDEsICcjMDMwZDBhJyk7XG4gICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgY3R4LmZpbGxSZWN0KDAsIDAsIHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KTtcblxuICAgIGNvbnN0IGFjdGl2ZUJnID0gdGhpcy5pc1RpdGxlTW9kZSA/IHRoaXMudGl0bGVCZ0ltZyA6IHRoaXMubWJCZ0ltZztcbiAgICBpZiAoYWN0aXZlQmcgJiYgYWN0aXZlQmcuY29tcGxldGUgJiYgYWN0aXZlQmcubmF0dXJhbFdpZHRoID4gMCkge1xuICAgICAgY29uc3QgaXcgPSBhY3RpdmVCZy5uYXR1cmFsV2lkdGg7XG4gICAgICBjb25zdCBpaCA9IGFjdGl2ZUJnLm5hdHVyYWxIZWlnaHQ7XG4gICAgICBjb25zdCBzY2FsZSA9IE1hdGgubWF4KHRoaXMud2lkdGggLyBpdywgdGhpcy5oZWlnaHQgLyBpaCk7XG4gICAgICBjb25zdCBkdyA9IGl3ICogc2NhbGU7XG4gICAgICBjb25zdCBkaCA9IGloICogc2NhbGU7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgLy8gS2VlcCB0aXRsZSBkZXNrIHZpYnJhbnQgYW5kIGNsZWFyOyBrZWVwIG1vdGhlcmJvYXJkIHJpY2ggeWV0IGRhcmsgc28gZm9yZWdyb3VuZCBjaXJjdWl0cyBwb3BcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IHRoaXMuaXNUaXRsZU1vZGUgPyAwLjk2IDogMC43ODtcbiAgICAgIGN0eC5kcmF3SW1hZ2UoYWN0aXZlQmcsICh0aGlzLndpZHRoIC0gZHcpIC8gMiwgKHRoaXMuaGVpZ2h0IC0gZGgpIC8gMiwgZHcsIGRoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gVmlnbmV0dGUgJiBkYXJrIHdhc2ggc28gcGxheWFibGUgZWxlbWVudHMgYWx3YXlzIHBvcCBjcmlzcGx5XG4gICAgY29uc3QgdmlnID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KFxuICAgICAgdGhpcy53aWR0aCAqIDAuNSxcbiAgICAgIHRoaXMuaGVpZ2h0ICogMC40NSxcbiAgICAgIE1hdGgubWluKHRoaXMud2lkdGgsIHRoaXMuaGVpZ2h0KSAqIDAuMTgsXG4gICAgICB0aGlzLndpZHRoICogMC41LFxuICAgICAgdGhpcy5oZWlnaHQgKiAwLjUsXG4gICAgICBNYXRoLm1heCh0aGlzLndpZHRoLCB0aGlzLmhlaWdodCkgKiAwLjc4LFxuICAgICk7XG4gICAgaWYgKHRoaXMuaXNUaXRsZU1vZGUpIHtcbiAgICAgIHZpZy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoNCwgMTgsIDE0LCAwLjAyKScpO1xuICAgICAgdmlnLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyLCA5LCA3LCAwLjQ0KScpO1xuICAgIH0gZWxzZSB7XG4gICAgICB2aWcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDMsIDE1LCAxMSwgMC4yMiknKTtcbiAgICAgIHZpZy5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMSwgOCwgNiwgMC43MiknKTtcbiAgICB9XG4gICAgY3R4LmZpbGxTdHlsZSA9IHZpZztcbiAgICBjdHguZmlsbFJlY3QoMCwgMCwgdGhpcy53aWR0aCwgdGhpcy5oZWlnaHQpO1xuXG4gICAgLy8gU3VidGxlIGJsaW5raW5nIExFRHMgb24gbW90aGVyYm9hcmQgZHVyaW5nIGdhbWVwbGF5XG4gICAgaWYgKCF0aGlzLmlzVGl0bGVNb2RlKSB7XG4gICAgICBmb3IgKGNvbnN0IGxlZCBvZiB0aGlzLmJvYXJkTGVkcykge1xuICAgICAgICBjb25zdCBibGluayA9IDAuMjggKyAwLjU1ICogKDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMudGltZSAqIGxlZC5zcGVlZCArIGxlZC5waCkpO1xuICAgICAgICBjb25zdCBseCA9IGxlZC54ICogdGhpcy53aWR0aDtcbiAgICAgICAgY29uc3QgbHkgPSBsZWQueSAqIHRoaXMuaGVpZ2h0O1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSBibGluayAqIDAuNTU7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBsZWQuY29sb3I7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IGxlZC5jb2xvcjtcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKGx4LCBseSwgMi41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgLy8gU3VidGxlIGZsb2F0aW5nIGVtZXJhbGQvY3lhbiBkYXRhIG1vdGVzXG4gICAgZm9yIChjb25zdCBtIG9mIHRoaXMuZHVzdE1vdGVzKSB7XG4gICAgICBjb25zdCBteSA9ICgobS55IC0gdGhpcy50aW1lICogbS5zcCkgJSAxICsgMSkgJSAxO1xuICAgICAgY29uc3QgbXggPSBtLnggKyBNYXRoLnNpbih0aGlzLnRpbWUgKiAwLjggKyBtLnBoKSAqIDAuMDEyO1xuICAgICAgY29uc3QgYWxwaGEgPSAwLjE2ICsgMC4yICogTWF0aC5zaW4odGhpcy50aW1lICogMS44ICsgbS5waCk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gYHJnYmEoOTIsIDI0NSwgMTkyLCAke2FscGhhLnRvRml4ZWQoMil9KWA7XG4gICAgICBjdHguZmlsbFJlY3QobXggKiB0aGlzLndpZHRoLCBteSAqIHRoaXMuaGVpZ2h0LCBtLnIgKiAxLjMsIG0uciAqIDEuMyk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Qm9hcmRGcmFtZShjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCk6IHZvaWQge1xuICAgIGNvbnN0IHsgeCwgeSwgdywgaCB9ID0gdGhpcy5ib2FyZDtcbiAgICBjb25zdCBwYWQgPSA4O1xuICAgIGN0eC5zYXZlKCk7XG5cbiAgICAvLyBEYXJrIGVtZXJhbGQgUENCIHN1YnN0cmF0ZSBiZWhpbmQgcHV6emxlIGFyZWFcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoNCwgMTgsIDEzLCAwLjU2KSc7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjEyLCAxNzAsIDgyLCAwLjU1KSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDI7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCB4IC0gcGFkLCB5IC0gcGFkLCB3ICsgcGFkICogMiwgaCArIHBhZCAqIDIsIDE2KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFZlcnkgZGFyaywgc3VidGxlIGRlY29yYXRpdmUgUENCIHRyYWNlcyBpbnNpZGUgdGhlIGJvYXJkIGZyYW1lIChuZXZlciBjb21wZXRlcyB3aXRoIHBsYXlhYmxlIGNpcmN1aXRzKVxuICAgIGN0eC5zYXZlKCk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCB4IC0gcGFkICsgMiwgeSAtIHBhZCArIDIsIHcgKyBwYWQgKiAyIC0gNCwgaCArIHBhZCAqIDIgLSA0LCAxNCk7XG4gICAgY3R4LmNsaXAoKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAncmdiYSgzNCwgMTA4LCA4MCwgMC4xNSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgZm9yIChsZXQgaSA9IDE7IGkgPD0gNTsgaSsrKSB7XG4gICAgICBjb25zdCBneCA9IHggKyAodyAqIGkpIC8gNjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oZ3gsIHkgLSBwYWQpO1xuICAgICAgY3R4LmxpbmVUbyhneCwgeSArIGggKiAwLjM1KTtcbiAgICAgIGN0eC5saW5lVG8oZ3ggKyAoaSAlIDIgPT09IDAgPyAxNCA6IC0xNCksIHkgKyBoICogMC4zNSArIDE0KTtcbiAgICAgIGN0eC5saW5lVG8oZ3ggKyAoaSAlIDIgPT09IDAgPyAxNCA6IC0xNCksIHkgKyBoICsgcGFkKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG4gICAgZm9yIChsZXQgaiA9IDE7IGogPD0gNDsgaisrKSB7XG4gICAgICBjb25zdCBneSA9IHkgKyAoaCAqIGopIC8gNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8oeCAtIHBhZCwgZ3kpO1xuICAgICAgY3R4LmxpbmVUbyh4ICsgdyArIHBhZCwgZ3kpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gQ29ybmVyIGdvbGQgUENCIG1vdW50aW5nIHBhZHNcbiAgICBjb25zdCBjb3JuZXJzID0gW1xuICAgICAgW3ggLSBwYWQgKyAxMCwgeSAtIHBhZCArIDEwXSxcbiAgICAgIFt4ICsgdyArIHBhZCAtIDEwLCB5IC0gcGFkICsgMTBdLFxuICAgICAgW3ggLSBwYWQgKyAxMCwgeSArIGggKyBwYWQgLSAxMF0sXG4gICAgICBbeCArIHcgKyBwYWQgLSAxMCwgeSArIGggKyBwYWQgLSAxMF0sXG4gICAgXTtcbiAgICBmb3IgKGNvbnN0IFtjeCwgY3ldIG9mIGNvcm5lcnMpIHtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoY3gsIGN5LCA0LjIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzFiMzUyYSc7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIzMiwgMTkyLCA5OCwgMC43MiknO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgIH1cblxuICAgIC8vIElubmVyIHN1YnRsZSBlbWVyYWxkIHRyYWNlIGJvcmRlclxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDgwLCAyMzIsIDE3NCwgMC4xNiknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgeCAtIHBhZCArIDQsIHkgLSBwYWQgKyA0LCB3ICsgcGFkICogMiAtIDgsIGggKyBwYWQgKiAyIC0gOCwgMTMpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2h1dGUoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgY3Q6IENodXRlRGVmLFxuICAgIGZyb206IENoYW1iZXJEZWYsXG4gICAgdG86IENoYW1iZXJEZWYsXG4gICAgc3RhdGU6IFB1enpsZVN0YXRlLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCB4MSA9IHRoaXMuYngoZnJvbS54KTtcbiAgICBjb25zdCB5MSA9IHRoaXMuYnkoZnJvbS55KTtcbiAgICBjb25zdCB4MiA9IHRoaXMuYngodG8ueCk7XG4gICAgY29uc3QgeTIgPSB0aGlzLmJ5KHRvLnkpO1xuICAgIGNvbnN0IGNodXRlVyA9IE1hdGgubWF4KDI0LCB0aGlzLmJvYXJkLncgKiAoY3Qud2lkdGggPz8gMC4wODgpKTtcbiAgICBjb25zdCBpc0xvY2tlZCA9IEJvb2xlYW4oY3QubG9ja2VkQnlLZXkgJiYgIXN0YXRlLmtleVVubG9ja2VkKTtcbiAgICBjb25zdCBpc09wZW4gPSAoY3QucGluSWQgPT09IG51bGwgfHwgc3RhdGUucHVsbGVkUGlucy5oYXMoY3QucGluSWQpKSAmJiAhaXNMb2NrZWQ7XG5cbiAgICBjb25zdCBkeCA9IHgyIC0geDE7XG4gICAgY29uc3QgZHkgPSB5MiAtIHkxO1xuICAgIGNvbnN0IGxlbiA9IE1hdGguaHlwb3QoZHgsIGR5KSB8fCAxO1xuICAgIGNvbnN0IGFuZyA9IE1hdGguYXRhbjIoZHksIGR4KTtcblxuICAgIGN0eC5zYXZlKCk7XG4gICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuXG4gICAgLy8gMS4gU3VidGxlIG91dGVyIGdsb3cgZm9yIHRoaWNrIHBsYXlhYmxlIHRyYW5zZmVyIGNpcmN1aXRcbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzTG9ja2VkXG4gICAgICA/ICdyZ2JhKDI0NSwgMTkwLCA2NiwgMC4zNiknXG4gICAgICA6IGlzT3BlblxuICAgICAgICA/ICdyZ2JhKDU2LCAyNDgsIDE3NiwgMC4zNSknXG4gICAgICAgIDogJ3JnYmEoNjYsIDIxMiwgMTU4LCAwLjIyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGNodXRlVyArIDEyO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgxLCB5MSk7XG4gICAgY3R4LmxpbmVUbyh4MiwgeTIpO1xuICAgIGN0eC5zdHJva2UoKTtcbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gMi4gVGhpY2sgbWV0YWxsaWMgY2lyY3VpdCBidXMgY2FzaW5nIChoaWdoLWNvbnRyYXN0IHJpbSlcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0xvY2tlZCA/ICcjZjBiZTRhJyA6IGlzT3BlbiA/ICcjNTlmMmI4JyA6ICcjM2NhODgyJztcbiAgICBjdHgubGluZVdpZHRoID0gY2h1dGVXICsgNjtcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4Lm1vdmVUbyh4MSwgeTEpO1xuICAgIGN0eC5saW5lVG8oeDIsIHkyKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyAzLiBJbm5lciBkYXJrIGhpZ2gtc3BlZWQgYnVzIGNvbmR1aXRcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBpc0xvY2tlZFxuICAgICAgPyAncmdiYSg0MiwgMjgsIDEwLCAwLjk2KSdcbiAgICAgIDogaXNPcGVuXG4gICAgICAgID8gJ3JnYmEoOSwgNDQsIDM0LCAwLjk2KSdcbiAgICAgICAgOiAncmdiYSg2LCAyOCwgMjIsIDAuOTYpJztcbiAgICBjdHgubGluZVdpZHRoID0gY2h1dGVXO1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHgxLCB5MSk7XG4gICAgY3R4LmxpbmVUbyh4MiwgeTIpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIDQuIENlbnRlciBnbG93aW5nIG9wdGljYWwgdHJhbnNmZXIgcmFpbFxuICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzTG9ja2VkXG4gICAgICA/ICdyZ2JhKDI0NSwgMTk4LCA4NiwgMC4zOCknXG4gICAgICA6IGlzT3BlblxuICAgICAgICA/ICdyZ2JhKDkyLCAyNTUsIDIwMCwgMC41NSknXG4gICAgICAgIDogJ3JnYmEoNzIsIDIwNSwgMTYwLCAwLjMyKSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDM7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5tb3ZlVG8oeDEsIHkxKTtcbiAgICBjdHgubGluZVRvKHgyLCB5Mik7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgLy8gNS4gQW5pbWF0ZWQgZ2xvd2luZyBsaWdodCBwdWxzZXMgcnVubmluZyBhbG9uZyB0aGUgcGxheWFibGUgdHJhbnNmZXIgY2lyY3VpdFxuICAgIGNvbnN0IHB1bHNlQ291bnQgPSAyO1xuICAgIGNvbnN0IHNwZWVkID0gaXNPcGVuID8gMC44NSA6IDAuNDI7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwdWxzZUNvdW50OyBpKyspIHtcbiAgICAgIGNvbnN0IGZyYWMgPSAodGhpcy50aW1lICogc3BlZWQgKyBpIC8gcHVsc2VDb3VudCkgJSAxO1xuICAgICAgY29uc3Qgc2VnTGVuID0gTWF0aC5taW4oMjQsIGxlbiAqIDAuMTgpO1xuICAgICAgY29uc3QgcHgxID0geDEgKyBkeCAqIGZyYWM7XG4gICAgICBjb25zdCBweTEgPSB5MSArIGR5ICogZnJhYztcbiAgICAgIGNvbnN0IHV4ID0gZHggLyBsZW47XG4gICAgICBjb25zdCB1eSA9IGR5IC8gbGVuO1xuICAgICAgY29uc3QgcHgwID0gcHgxIC0gdXggKiBzZWdMZW47XG4gICAgICBjb25zdCBweTAgPSBweTEgLSB1eSAqIHNlZ0xlbjtcblxuICAgICAgY29uc3QgcEdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQocHgwLCBweTAsIHB4MSwgcHkxKTtcbiAgICAgIGlmIChpc0xvY2tlZCkge1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMjU1LCAyMTIsIDEwMiwgMCknKTtcbiAgICAgICAgcEdyYWQuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgMjIwLCAxMTgsIDAuNzIpJyk7XG4gICAgICB9IGVsc2UgaWYgKGlzT3Blbikge1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoODQsIDI1NSwgMTk4LCAwKScpO1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMSwgJ3JnYmEoMTY1LCAyNTUsIDIyOCwgMC45NSknKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIHBHcmFkLmFkZENvbG9yU3RvcCgwLCAncmdiYSg3NCwgMjMyLCAxNzgsIDApJyk7XG4gICAgICAgIHBHcmFkLmFkZENvbG9yU3RvcCgxLCAncmdiYSgxMTUsIDI0NSwgMjAyLCAwLjU4KScpO1xuICAgICAgfVxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gcEdyYWQ7XG4gICAgICBjdHgubGluZVdpZHRoID0gaXNPcGVuID8gNSA6IDMuNTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8ocHgwLCBweTApO1xuICAgICAgY3R4LmxpbmVUbyhweDEsIHB5MSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgfVxuXG4gICAgLy8gNi4gRGlyZWN0aW9uYWwgZmxvdyBjaGV2cm9ucyBpbnNpZGUgdHJhbnNmZXIgY2lyY3VpdFxuICAgIGZvciAoY29uc3QgZnJhYyBvZiBbMC4zNSwgMC42NV0pIHtcbiAgICAgIGNvbnN0IG14ID0geDEgKyBkeCAqIGZyYWM7XG4gICAgICBjb25zdCBteSA9IHkxICsgZHkgKiBmcmFjO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUobXgsIG15KTtcbiAgICAgIGN0eC5yb3RhdGUoYW5nKTtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGlzT3BlbiA/ICdyZ2JhKDE1NSwgMjU1LCAyMjIsIDAuNzgpJyA6ICdyZ2JhKDEzMCwgMjMwLCAxOTYsIDAuNDIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyLjI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC00LCAtNSk7XG4gICAgICBjdHgubGluZVRvKDMuNSwgMCk7XG4gICAgICBjdHgubGluZVRvKC00LCA1KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gNy4gTG9ja2VkLWJ5LWtleSBmaXJld2FsbCBiYXJzICYgZ29sZGVuIHNlY3VyaXR5IGxvY2sgYmFkZ2VcbiAgICBpZiAoaXNMb2NrZWQpIHtcbiAgICAgIGNvbnN0IGxvY2tGcmFjID0gY3QucGluSWQgPyAwLjcyIDogMC41MjtcbiAgICAgIGNvbnN0IGx4ID0geDEgKyBkeCAqIGxvY2tGcmFjO1xuICAgICAgY29uc3QgbHkgPSB5MSArIGR5ICogbG9ja0ZyYWM7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShseCwgbHkpO1xuICAgICAgY3R4LnJvdGF0ZShhbmcgKyBNYXRoLlBJIC8gMik7XG5cbiAgICAgIC8vIFNlY3VyaXR5IGxvY2sgYmFycyBhY3Jvc3MgY2lyY3VpdFxuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJyNmZmQ2NmInO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKC1jaHV0ZVcgKiAwLjYyLCAtNCk7XG4gICAgICBjdHgubGluZVRvKGNodXRlVyAqIDAuNjIsIC00KTtcbiAgICAgIGN0eC5tb3ZlVG8oLWNodXRlVyAqIDAuNjIsIDQpO1xuICAgICAgY3R4LmxpbmVUbyhjaHV0ZVcgKiAwLjYyLCA0KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIC8vIFVwcmlnaHQgc2VjdXJpdHkgcGFkbG9jayBiYWRnZVxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUobHgsIGx5KTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzI1MWEwNyc7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmZDk3Nyc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgMCwgMTIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZlNTg4JztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAyO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAtMywgMy44LCBNYXRoLlBJLCAwKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2YzYzY1Myc7XG4gICAgICBjdHguZmlsbFJlY3QoLTUsIC0yLjUsIDEwLCA4KTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzI1MWEwNyc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKDAsIDEuNSwgMS41LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSB0cmFjZUNoYW1iZXJQYXRoKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELCBjaDogQ2hhbWJlckRlZik6IHZvaWQge1xuICAgIGNvbnN0IGN4ID0gdGhpcy5ieChjaC54KTtcbiAgICBjb25zdCBjeSA9IHRoaXMuYnkoY2gueSk7XG4gICAgY29uc3QgdyA9IHRoaXMuYncoY2gudyk7XG4gICAgY29uc3QgaCA9IHRoaXMuYmgoY2guaCk7XG4gICAgY29uc3QgbCA9IGN4IC0gdyAvIDI7XG4gICAgY29uc3QgdCA9IGN5IC0gaCAvIDI7XG5cbiAgICBpZiAoY2guc2hhcGUgPT09ICdoZXgnKSB7XG4gICAgICBjb25zdCBjdXQgPSBNYXRoLm1pbih3LCBoKSAqIDAuMjtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5tb3ZlVG8obCArIGN1dCwgdCk7XG4gICAgICBjdHgubGluZVRvKGwgKyB3IC0gY3V0LCB0KTtcbiAgICAgIGN0eC5saW5lVG8obCArIHcsIHQgKyBjdXQpO1xuICAgICAgY3R4LmxpbmVUbyhsICsgdywgdCArIGggLSBjdXQpO1xuICAgICAgY3R4LmxpbmVUbyhsICsgdyAtIGN1dCwgdCArIGgpO1xuICAgICAgY3R4LmxpbmVUbyhsICsgY3V0LCB0ICsgaCk7XG4gICAgICBjdHgubGluZVRvKGwsIHQgKyBoIC0gY3V0KTtcbiAgICAgIGN0eC5saW5lVG8obCwgdCArIGN1dCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgfSBlbHNlIGlmIChjaC5zaGFwZSA9PT0gJ2Z1bm5lbCcpIHtcbiAgICAgIGNvbnN0IHRhcGVyID0gdyAqIDAuMTQ7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGwgKyA4LCB0KTtcbiAgICAgIGN0eC5saW5lVG8obCArIHcgLSA4LCB0KTtcbiAgICAgIGN0eC5xdWFkcmF0aWNDdXJ2ZVRvKGwgKyB3LCB0LCBsICsgdywgdCArIDgpO1xuICAgICAgY3R4LmxpbmVUbyhsICsgdywgdCArIGggKiAwLjU2KTtcbiAgICAgIGN0eC5saW5lVG8obCArIHcgLSB0YXBlciwgdCArIGgpO1xuICAgICAgY3R4LmxpbmVUbyhsICsgdGFwZXIsIHQgKyBoKTtcbiAgICAgIGN0eC5saW5lVG8obCwgdCArIGggKiAwLjU2KTtcbiAgICAgIGN0eC5saW5lVG8obCwgdCArIDgpO1xuICAgICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8obCwgdCwgbCArIDgsIHQpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGwsIHQsIHcsIGgsIDEwKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdDaGFtYmVyQmFjayhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBjaDogQ2hhbWJlckRlZixcbiAgICBzdGF0ZTogUHV6emxlU3RhdGUsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGN4ID0gdGhpcy5ieChjaC54KTtcbiAgICBjb25zdCBjeSA9IHRoaXMuYnkoY2gueSk7XG4gICAgY29uc3QgaCA9IHRoaXMuYmgoY2guaCk7XG4gICAgY3R4LnNhdmUoKTtcbiAgICB0aGlzLnRyYWNlQ2hhbWJlclBhdGgoY3R4LCBjaCk7XG5cbiAgICBjb25zdCBnID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KGN4LCBjeSAtIGggLyAyLCBjeCwgY3kgKyBoIC8gMik7XG4gICAgaWYgKGNoLnJvbGUgPT09ICdjaGVzdCcpIHtcbiAgICAgIC8vIERlc3RpbmF0aW9uIFNTRCBiYXlcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDEzLCA1NiwgNDIsIDAuOTUpJyk7XG4gICAgICBnLmFkZENvbG9yU3RvcCgxLCAncmdiYSg2LCAyOCwgMjIsIDAuOTgpJyk7XG4gICAgfSBlbHNlIGlmIChjaC5yb2xlID09PSAnZHJhaW4nKSB7XG4gICAgICAvLyBRdWFyYW50aW5lIHRyYXNoIGJheVxuICAgICAgZy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoNDIsIDE2LCAxOCwgMC45NCknKTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDIwLCA4LCAxMCwgMC45OCknKTtcbiAgICB9IGVsc2UgaWYgKGNoLnJvbGUgPT09ICdrZXlob2xlJykge1xuICAgICAgaWYgKHN0YXRlLmtleVVubG9ja2VkKSB7XG4gICAgICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDE0LCA3MiwgNTQsIDAuOTQpJyk7XG4gICAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDgsIDM4LCAyOSwgMC45OCknKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGcuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDUwLCAzOCwgMTQsIDAuOTQpJyk7XG4gICAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI0LCAxOCwgNywgMC45OCknKTtcbiAgICAgIH1cbiAgICB9IGVsc2Uge1xuICAgICAgLy8gUENCIHRyYW5zZmVyIG5vZGUgY2hhbWJlclxuICAgICAgZy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoMTAsIDM4LCAzMCwgMC45MiknKTtcbiAgICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDUsIDIwLCAxNiwgMC45NiknKTtcbiAgICB9XG4gICAgY3R4LmZpbGxTdHlsZSA9IGc7XG4gICAgY3R4LmZpbGwoKTtcblxuICAgIC8vIFF1YXJhbnRpbmUgaGF6YXJkIHN0cmlwZSBwYXR0ZXJuXG4gICAgaWYgKGNoLnJvbGUgPT09ICdkcmFpbicpIHtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguY2xpcCgpO1xuICAgICAgY29uc3QgbCA9IGN4IC0gdGhpcy5idyhjaC53KSAvIDI7XG4gICAgICBjb25zdCB0ID0gY3kgLSBoIC8gMjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDIzNSwgNzYsIDc2LCAwLjIyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gNDtcbiAgICAgIGZvciAobGV0IHggPSBsIC0gaDsgeCA8IGwgKyB0aGlzLmJ3KGNoLncpICsgaDsgeCArPSAxNCkge1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oeCwgdCk7XG4gICAgICAgIGN0eC5saW5lVG8oeCArIGggKiAwLjYsIHQgKyBoKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BpbGxMYWJlbChcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICB0ZXh0OiBzdHJpbmcsXG4gICAgeDogbnVtYmVyLFxuICAgIHk6IG51bWJlcixcbiAgICB0ZXh0Q29sb3I6IHN0cmluZyxcbiAgICBib3JkZXJDb2xvcjogc3RyaW5nLFxuICApOiB2b2lkIHtcbiAgICBjdHguc2F2ZSgpO1xuICAgIGNvbnN0IGZvbnRTaXplID0gdGhpcy5ib2FyZC53IDwgMzMwID8gOS41IDogMTAuNTtcbiAgICBjdHguZm9udCA9IGA3MDAgJHtmb250U2l6ZX1weCBcIkhpcmFnaW5vIEtha3UgR290aGljIFByb05cIiwgXCJZdSBHb3RoaWNcIiwgc2Fucy1zZXJpZmA7XG4gICAgY29uc3QgbWV0cmljcyA9IGN0eC5tZWFzdXJlVGV4dCh0ZXh0KTtcbiAgICBjb25zdCBwYWRYID0gNTtcbiAgICBjb25zdCBwaWxsVyA9IG1ldHJpY3Mud2lkdGggKyBwYWRYICogMjtcbiAgICBjb25zdCBwaWxsSCA9IGZvbnRTaXplICsgNTtcbiAgICBjb25zdCByeCA9IHggLSBwaWxsVyAvIDI7XG4gICAgY29uc3QgcnkgPSB5IC0gcGlsbEggLyAyO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9ICdyZ2JhKDMsIDEzLCAxMCwgMC44OCknO1xuICAgIGN0eC5zdHJva2VTdHlsZSA9IGJvcmRlckNvbG9yO1xuICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgcngsIHJ5LCBwaWxsVywgcGlsbEgsIDQpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgY3R4LmZpbGxTdHlsZSA9IHRleHRDb2xvcjtcbiAgICBjdHgudGV4dEFsaWduID0gJ2NlbnRlcic7XG4gICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgIGN0eC5maWxsVGV4dCh0ZXh0LCB4LCB5ICsgMC41KTtcbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q2hhbWJlckNvbnRlbnRzKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGNoOiBDaGFtYmVyRGVmLFxuICAgIGl0ZW1zOiBTdWJzdGFuY2VbXSxcbiAgICBzdGF0ZTogUHV6emxlU3RhdGUsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGN4ID0gdGhpcy5ieChjaC54KTtcbiAgICBjb25zdCBjeSA9IHRoaXMuYnkoY2gueSk7XG4gICAgY29uc3QgdyA9IHRoaXMuYncoY2gudyk7XG4gICAgY29uc3QgaCA9IHRoaXMuYmgoY2guaCk7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIHRoaXMudHJhY2VDaGFtYmVyUGF0aChjdHgsIGNoKTtcbiAgICBjdHguY2xpcCgpO1xuXG4gICAgLy8gMS4gQ29vbGVkIGNoaXAgKHN0b25lKSwgY29vbGluZyBwdWxzZSAod2F0ZXIpLCBvdmVyaGVhdGVkIGNoaXAgKGxhdmEpXG4gICAgaWYgKGl0ZW1zLmluY2x1ZGVzKCdzdG9uZScpKSB7XG4gICAgICB0aGlzLmRyYXdDb29sZWRDaGlwKGN0eCwgY3gsIGN5LCB3LCBoKTtcbiAgICB9XG5cbiAgICBpZiAoaXRlbXMuaW5jbHVkZXMoJ3dhdGVyJykpIHtcbiAgICAgIHRoaXMuZHJhd0Nvb2xpbmdQdWxzZShjdHgsIGN4LCBjeSwgdywgaCk7XG4gICAgfVxuICAgIGlmIChpdGVtcy5pbmNsdWRlcygnbGF2YScpKSB7XG4gICAgICB0aGlzLmRyYXdPdmVyaGVhdGVkQ2hpcChjdHgsIGN4LCBjeSwgdywgaCk7XG4gICAgfVxuXG4gICAgLy8gMi4gRGVzdGluYXRpb24gU1NEIGlmIGNoZXN0IGNoYW1iZXJcbiAgICBpZiAoY2gucm9sZSA9PT0gJ2NoZXN0Jykge1xuICAgICAgY29uc3Qgc2l6ZSA9IE1hdGgubWluKHcgKiAwLjY0LCBoICogMC43NiwgNTYpO1xuICAgICAgLy8gU29mdCBlbWVyYWxkIGdsb3cgYmVoaW5kIFNTRFxuICAgICAgY29uc3QgZ2xvdyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChjeCwgY3kgLSBoICogMC4wOCwgMiwgY3gsIGN5IC0gaCAqIDAuMDgsIHNpemUgKiAwLjcyKTtcbiAgICAgIGdsb3cuYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDcyLCAyNTUsIDE4NCwgMC4zNiknKTtcbiAgICAgIGdsb3cuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDcyLCAyNTUsIDE4NCwgMCknKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBnbG93O1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyhjeCwgY3kgLSBoICogMC4wOCwgc2l6ZSAqIDAuNzIsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGlmICh0aGlzLnNzZEltZyAmJiB0aGlzLnNzZEltZy5jb21wbGV0ZSkge1xuICAgICAgICBjdHguZHJhd0ltYWdlKHRoaXMuc3NkSW1nLCBjeCAtIHNpemUgLyAyLCBjeSAtIHNpemUgLyAyIC0gaCAqIDAuMDksIHNpemUsIHNpemUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjMjhhOTdiJztcbiAgICAgICAgY3R4LmZpbGxSZWN0KGN4IC0gc2l6ZSAqIDAuMzUsIGN5IC0gc2l6ZSAqIDAuMywgc2l6ZSAqIDAuNywgc2l6ZSAqIDAuNTUpO1xuICAgICAgfVxuICAgICAgdGhpcy5kcmF3UGlsbExhYmVsKGN0eCwgJ1x1NEZERFx1NUI1OFx1NTE0OFNTRCcsIGN4LCBjeSArIGggKiAwLjMxLCAnIzk4ZmZkNicsICdyZ2JhKDkyLCAyNDUsIDE4NCwgMC42NSknKTtcbiAgICB9XG5cbiAgICAvLyAyYi4gQWNjZXNzIEtleSBBdXRoIFBvcnQgKGtleWhvbGUgY2hhbWJlcilcbiAgICBpZiAoY2gucm9sZSA9PT0gJ2tleWhvbGUnKSB7XG4gICAgICBjb25zdCB1bmxvY2tlZCA9IHN0YXRlLmtleVVubG9ja2VkO1xuICAgICAgY29uc3QgciA9IE1hdGgubWluKHcsIGgpICogMC4yNDtcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHgudHJhbnNsYXRlKGN4LCBjeSAtIGggKiAwLjEyKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSB1bmxvY2tlZCA/ICdyZ2JhKDkyLCAyNDgsIDE5MCwgMC4yNiknIDogJ3JnYmEoMjQzLCAyMTUsIDEzOCwgMC4xOCknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gdW5sb2NrZWQgPyAnIzdiZThiZCcgOiAnI2ZmZDk3Nyc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMi4yO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYygwLCAwLCByLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBEaWdpdGFsIGtleSBwb3J0IC8gY2hlY2sgaWNvblxuICAgICAgaWYgKHVubG9ja2VkKSB7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjOGVmOGQzJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNjtcbiAgICAgICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgICAgICBjdHgubGluZUpvaW4gPSAncm91bmQnO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oLXIgKiAwLjQyLCAwKTtcbiAgICAgICAgY3R4LmxpbmVUbygtciAqIDAuMSwgciAqIDAuMzQpO1xuICAgICAgICBjdHgubGluZVRvKHIgKiAwLjQ2LCAtciAqIDAuMzQpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyNmZmQ5NzcnO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5hcmMoMCwgLXIgKiAwLjE4LCByICogMC4yNiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oLXIgKiAwLjE1LCAtciAqIDAuMDQpO1xuICAgICAgICBjdHgubGluZVRvKHIgKiAwLjE1LCAtciAqIDAuMDQpO1xuICAgICAgICBjdHgubGluZVRvKHIgKiAwLjIzLCByICogMC40NSk7XG4gICAgICAgIGN0eC5saW5lVG8oLXIgKiAwLjIzLCByICogMC40NSk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIHRoaXMuZHJhd1BpbGxMYWJlbChcbiAgICAgICAgY3R4LFxuICAgICAgICB1bmxvY2tlZCA/ICdcdThBOERcdThBM0NcdTZFMDgnIDogJ1x1OEE4RFx1OEEzQ1x1MzBERFx1MzBGQ1x1MzBDOCcsXG4gICAgICAgIGN4LFxuICAgICAgICBjeSArIGggKiAwLjMwLFxuICAgICAgICB1bmxvY2tlZCA/ICcjOGVmOGQzJyA6ICcjZmZlNTg4JyxcbiAgICAgICAgdW5sb2NrZWQgPyAncmdiYSgxMjMsIDIzMiwgMTg5LCAwLjY1KScgOiAncmdiYSgyNDMsIDIxNSwgMTM4LCAwLjY1KScsXG4gICAgICApO1xuICAgIH1cblxuICAgIC8vIDMuIFF1YXJhbnRpbmUgVHJhc2ggQmluIChkcmFpbiBjaGFtYmVyKVxuICAgIGlmIChjaC5yb2xlID09PSAnZHJhaW4nKSB7XG4gICAgICBjb25zdCBzaXplID0gTWF0aC5taW4odyAqIDAuNTgsIGggKiAwLjY4LCA0OCk7XG4gICAgICBpZiAodGhpcy5iaW5JbWcgJiYgdGhpcy5iaW5JbWcuY29tcGxldGUpIHtcbiAgICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmJpbkltZywgY3ggLSBzaXplIC8gMiwgY3kgLSBzaXplIC8gMiAtIGggKiAwLjEwLCBzaXplLCBzaXplKTtcbiAgICAgIH1cbiAgICAgIHRoaXMuZHJhd1BpbGxMYWJlbChjdHgsICdcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjEnLCBjeCwgY3kgKyBoICogMC4zMSwgJyNmZmIzYTcnLCAncmdiYSgyMzUsIDk2LCA4NiwgMC42NSknKTtcbiAgICB9XG5cbiAgICAvLyA0LiBTb2xpZCBvYmplY3RzIChkYXRhIGZpbGVzLCByZWQgYnVncywgYWNjZXNzIGtleXMpXG4gICAgY29uc3Qgc29saWRzID0gaXRlbXMuZmlsdGVyKChzKSA9PiBzID09PSAnZ2VtJyB8fCBzID09PSAnYm9tYicgfHwgcyA9PT0gJ2tleScpO1xuICAgIHNvbGlkcy5mb3JFYWNoKChzdWIsIGlkeCkgPT4ge1xuICAgICAgY29uc3Qgc3ByZWFkID0gc29saWRzLmxlbmd0aCA+IDEgPyAoaWR4IC0gKHNvbGlkcy5sZW5ndGggLSAxKSAvIDIpICogKHcgKiAwLjM2KSA6IDA7XG4gICAgICBjb25zdCBib2IgPSBNYXRoLnNpbih0aGlzLnRpbWUgKiAzLjIgKyBpZHggKiAxLjUpICogMi4yO1xuICAgICAgY29uc3Qgc2l6ZSA9IE1hdGgubWluKHcgKiAwLjUyLCBoICogMC42MiwgNDgpO1xuICAgICAgY29uc3Qgc3ggPSBjeCArIHNwcmVhZDtcbiAgICAgIGNvbnN0IHN5ID0gY3kgLSBoICogMC4xMCArIGJvYjtcbiAgICAgIHRoaXMuZHJhd1NvbGlkU3ByaXRlKGN0eCwgc3ViLCBzeCwgc3ksIHNpemUpO1xuXG4gICAgICAvLyBTaG9ydCwgdW5taXN0YWthYmxlIEphcGFuZXNlIGxhYmVsIGJlbG93IHNvbGlkIGljb24gKG9ubHkgb25jZSBpZiBzdGFja2VkIGlkZW50aWNhbClcbiAgICAgIGlmIChzb2xpZHMubGVuZ3RoID09PSAxIHx8IGlkeCA9PT0gMCkge1xuICAgICAgICBjb25zdCBsYWJlbFggPSBzb2xpZHMubGVuZ3RoID4gMSA/IGN4IDogc3g7XG4gICAgICAgIGNvbnN0IGxhYmVsWSA9IGN5ICsgaCAqIDAuMzE7XG4gICAgICAgIGlmIChzdWIgPT09ICdnZW0nKSB7XG4gICAgICAgICAgdGhpcy5kcmF3UGlsbExhYmVsKFxuICAgICAgICAgICAgY3R4LFxuICAgICAgICAgICAgc29saWRzLmxlbmd0aCA+IDEgPyBgXHUzMEM3XHUzMEZDXHUzMEJGXHUwMEQ3JHtzb2xpZHMubGVuZ3RofWAgOiAnXHUzMEM3XHUzMEZDXHUzMEJGJyxcbiAgICAgICAgICAgIGxhYmVsWCxcbiAgICAgICAgICAgIGxhYmVsWSxcbiAgICAgICAgICAgICcjOGZmZmQwJyxcbiAgICAgICAgICAgICdyZ2JhKDc4LCAyNDUsIDE3OCwgMC42NSknLFxuICAgICAgICAgICk7XG4gICAgICAgIH0gZWxzZSBpZiAoc3ViID09PSAnYm9tYicpIHtcbiAgICAgICAgICB0aGlzLmRyYXdQaWxsTGFiZWwoY3R4LCAnXHUzMEQwXHUzMEIwJywgbGFiZWxYLCBsYWJlbFksICcjZmY5ZDk2JywgJ3JnYmEoMjU1LCA3OCwgNzgsIDAuNzIpJyk7XG4gICAgICAgIH0gZWxzZSBpZiAoc3ViID09PSAna2V5Jykge1xuICAgICAgICAgIHRoaXMuZHJhd1BpbGxMYWJlbChjdHgsICdcdTMwQURcdTMwRkMnLCBsYWJlbFgsIGxhYmVsWSwgJyNmZmU5OTQnLCAncmdiYSgyNDUsIDIxMCwgOTYsIDAuNzIpJyk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcblxuICAgIGN0eC5yZXN0b3JlKCk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdDb29sZWRDaGlwKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGN4OiBudW1iZXIsXG4gICAgY3k6IG51bWJlcixcbiAgICB3OiBudW1iZXIsXG4gICAgaDogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBjdyA9IE1hdGgubWluKHcgKiAwLjY2LCA1Nik7XG4gICAgY29uc3QgY2ggPSBNYXRoLm1pbihoICogMC4zNCwgMjQpO1xuICAgIGNvbnN0IHN4ID0gY3ggLSBjdyAvIDI7XG4gICAgY29uc3Qgc3kgPSBjeSArIGggKiAwLjA4IC0gY2ggLyAyO1xuXG4gICAgLy8gU3RhYmlsaXplZCBkYXJrLXRpdGFuaXVtIGNvb2xlZCBwcm9jZXNzb3IgYmxvY2tcbiAgICBjb25zdCBzZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChjeCwgc3ksIGN4LCBzeSArIGNoKTtcbiAgICBzZy5hZGRDb2xvclN0b3AoMCwgJyMzYTU2NWMnKTtcbiAgICBzZy5hZGRDb2xvclN0b3AoMSwgJyMxZDJmMzQnKTtcbiAgICBjdHguZmlsbFN0eWxlID0gc2c7XG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMTE2LCAyMjQsIDIzOCwgMC42NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjU7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBzeCwgc3ksIGN3LCBjaCwgNCk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAvLyBDb29sIGN5YW4gc3RhYmlsaXplZCBzdGF0dXMgaW5kaWNhdG9yXG4gICAgY3R4LmZpbGxTdHlsZSA9ICcjNmNmMGZmJztcbiAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgY3R4LmFyYyhjeCwgc3kgKyBjaCAqIDAuNSwgMywgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICB0aGlzLmRyYXdQaWxsTGFiZWwoY3R4LCAnXHU1MUI3XHU1Mzc0XHU2RTA4JywgY3gsIGN5ICsgaCAqIDAuMzMsICcjYThmNGZmJywgJ3JnYmEoMTA4LCAyNDAsIDI1NSwgMC41KScpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3Q29vbGluZ1B1bHNlKFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIGN4OiBudW1iZXIsXG4gICAgY3k6IG51bWJlcixcbiAgICB3OiBudW1iZXIsXG4gICAgaDogbnVtYmVyLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBsZXZlbFkgPSBjeSAtIGggKiAwLjE0O1xuICAgIGNvbnN0IGJvdHRvbVkgPSBjeSArIGggLyAyICsgMjtcbiAgICBjb25zdCBsZWZ0WCA9IGN4IC0gdyAvIDI7XG4gICAgY29uc3QgcmlnaHRYID0gY3ggKyB3IC8gMjtcblxuICAgIC8vIFRyYW5zbHVjZW50IGN5YW4gZW5lcmd5IGZpZWxkXG4gICAgY29uc3QgZyA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudChjeCwgbGV2ZWxZLCBjeCwgYm90dG9tWSk7XG4gICAgZy5hZGRDb2xvclN0b3AoMCwgJ3JnYmEoNTYsIDIwNiwgMjU1LCAwLjQ1KScpO1xuICAgIGcuYWRkQ29sb3JTdG9wKDAuNSwgJ3JnYmEoMjgsIDE1MiwgMjM4LCAwLjY4KScpO1xuICAgIGcuYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDEyLCA4MiwgMTY4LCAwLjg1KScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBnO1xuICAgIGN0eC5maWxsUmVjdChsZWZ0WCwgbGV2ZWxZLCB3LCBib3R0b21ZIC0gbGV2ZWxZKTtcblxuICAgIC8vIEFuaW1hdGVkIHR3aW4gY3J5by1wdWxzZSB3YXZlZm9ybXNcbiAgICBjb25zdCBzdGVwcyA9IDE0O1xuICAgIGZvciAobGV0IHdhdmVJZHggPSAwOyB3YXZlSWR4IDwgMjsgd2F2ZUlkeCsrKSB7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjb25zdCBiYXNlWSA9IGN5IC0gaCAqIDAuMDggKyB3YXZlSWR4ICogMTA7XG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8PSBzdGVwczsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGZ4ID0gaSAvIHN0ZXBzO1xuICAgICAgICBjb25zdCBweCA9IGxlZnRYICsgZnggKiB3O1xuICAgICAgICBjb25zdCBhbXAgPSB3YXZlSWR4ID09PSAwID8gNC4yIDogMi44O1xuICAgICAgICBjb25zdCBkeSA9IE1hdGguc2luKHRoaXMudGltZSAqICg1LjIgLSB3YXZlSWR4KSArIGZ4ICogTWF0aC5QSSAqIDMuNSArIHdhdmVJZHggKiAxLjQpICogYW1wO1xuICAgICAgICBpZiAoaSA9PT0gMCkgY3R4Lm1vdmVUbyhweCwgYmFzZVkgKyBkeSk7XG4gICAgICAgIGVsc2UgY3R4LmxpbmVUbyhweCwgYmFzZVkgKyBkeSk7XG4gICAgICB9XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSB3YXZlSWR4ID09PSAwID8gJ3JnYmEoMTcwLCAyNDUsIDI1NSwgMC45NSknIDogJ3JnYmEoOTIsIDIxOCwgMjU1LCAwLjY1KSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gd2F2ZUlkeCA9PT0gMCA/IDIuNCA6IDEuNjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBHbG93aW5nIGNyeW8tcHVsc2UgY29yZSByaW5nc1xuICAgIGNvbnN0IHB1bHNlUiA9IDYgKyAoKHRoaXMudGltZSAqIDE0KSAlIDEwKTtcbiAgICBjb25zdCBwdWxzZUFscGhhID0gTWF0aC5tYXgoMCwgMSAtIChwdWxzZVIgLSA2KSAvIDEwKTtcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSBgcmdiYSgxODAsIDI1MCwgMjU1LCAkeyhwdWxzZUFscGhhICogMC44KS50b0ZpeGVkKDIpfSlgO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjY7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5IC0gaCAqIDAuMDgsIHB1bHNlUiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIGN0eC5maWxsU3R5bGUgPSAnI2M4ZjhmZic7XG4gICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgIGN0eC5hcmMoY3gsIGN5IC0gaCAqIDAuMDgsIDQuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgIGN0eC5maWxsKCk7XG5cbiAgICB0aGlzLmRyYXdQaWxsTGFiZWwoY3R4LCAnXHU1MUI3XHU1Mzc0XHUzMEQxXHUzMEVCXHUzMEI5JywgY3gsIGN5ICsgaCAqIDAuMzAsICcjOWJlZWZmJywgJ3JnYmEoODQsIDIxNiwgMjU1LCAwLjcyKScpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3T3ZlcmhlYXRlZENoaXAoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgY3g6IG51bWJlcixcbiAgICBjeTogbnVtYmVyLFxuICAgIHc6IG51bWJlcixcbiAgICBoOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy50aW1lICogNi4yKTtcbiAgICBjb25zdCBjaGlwWSA9IGN5IC0gaCAqIDAuMDg7XG4gICAgY29uc3QgY2hpcFcgPSBNYXRoLm1pbih3ICogMC41MiwgNDYpO1xuICAgIGNvbnN0IGNoaXBIID0gTWF0aC5taW4oaCAqIDAuNDQsIDM0KTtcblxuICAgIC8vIFRoZXJtYWwgZGFuZ2VyIHJhZGlhbCBnbG93XG4gICAgY29uc3QgZ2xvdyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudChjeCwgY2hpcFksIDQsIGN4LCBjaGlwWSwgTWF0aC5tYXgodywgaCkgKiAwLjU1KTtcbiAgICBnbG93LmFkZENvbG9yU3RvcCgwLCBgcmdiYSgyNTUsIDk2LCAzNiwgJHsoMC41NSArIHB1bHNlICogMC4yMikudG9GaXhlZCgyKX0pYCk7XG4gICAgZ2xvdy5hZGRDb2xvclN0b3AoMC42LCAncmdiYSgyMjAsIDM4LCAxOCwgMC4yOCknKTtcbiAgICBnbG93LmFkZENvbG9yU3RvcCgxLCAncmdiYSgxODAsIDE2LCA4LCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBnbG93O1xuICAgIGN0eC5maWxsUmVjdChjeCAtIHcgLyAyLCBjeSAtIGggLyAyLCB3LCBoKTtcblxuICAgIC8vIE1ldGFsbGljIGdvbGQgSUMgcGlucyBzdGlja2luZyBvdXQgZnJvbSBsZWZ0L3JpZ2h0L3RvcC9ib3R0b20gb2YgY2hpcFxuICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZmZiZTU1JztcbiAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICBjb25zdCBwaW5Db3VudCA9IDQ7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBwaW5Db3VudDsgaSsrKSB7XG4gICAgICBjb25zdCBmcmFjID0gKGkgKyAwLjUpIC8gcGluQ291bnQ7XG4gICAgICBjb25zdCBweSA9IGNoaXBZIC0gY2hpcEggLyAyICsgZnJhYyAqIGNoaXBIO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhjeCAtIGNoaXBXIC8gMiAtIDUsIHB5KTtcbiAgICAgIGN0eC5saW5lVG8oY3ggLSBjaGlwVyAvIDIsIHB5KTtcbiAgICAgIGN0eC5tb3ZlVG8oY3ggKyBjaGlwVyAvIDIsIHB5KTtcbiAgICAgIGN0eC5saW5lVG8oY3ggKyBjaGlwVyAvIDIgKyA1LCBweSk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIGNvbnN0IHB4ID0gY3ggLSBjaGlwVyAvIDIgKyBmcmFjICogY2hpcFc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHB4LCBjaGlwWSAtIGNoaXBIIC8gMiAtIDQpO1xuICAgICAgY3R4LmxpbmVUbyhweCwgY2hpcFkgLSBjaGlwSCAvIDIpO1xuICAgICAgY3R4Lm1vdmVUbyhweCwgY2hpcFkgKyBjaGlwSCAvIDIpO1xuICAgICAgY3R4LmxpbmVUbyhweCwgY2hpcFkgKyBjaGlwSCAvIDIgKyA0KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICB9XG5cbiAgICAvLyBSZWQtaG90IHNpbGljb24gY2hpcCBib2R5XG4gICAgY29uc3QgY2cgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoY3gsIGNoaXBZIC0gY2hpcEggLyAyLCBjeCwgY2hpcFkgKyBjaGlwSCAvIDIpO1xuICAgIGNnLmFkZENvbG9yU3RvcCgwLCAnI2ZmODgzOCcpO1xuICAgIGNnLmFkZENvbG9yU3RvcCgwLjQ1LCAnI2U4MmQxYScpO1xuICAgIGNnLmFkZENvbG9yU3RvcCgxLCAnIzdhMGQwYScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBjZztcbiAgICBjdHguc3Ryb2tlU3R5bGUgPSAnI2ZmZDI3YSc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IDEuODtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGN4IC0gY2hpcFcgLyAyLCBjaGlwWSAtIGNoaXBIIC8gMiwgY2hpcFcsIGNoaXBILCA0KTtcbiAgICBjdHguZmlsbCgpO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIEdsb3dpbmcgaW5jYW5kZXNjZW50IGNvcmUgZGllXG4gICAgY3R4LmZpbGxTdHlsZSA9IGByZ2JhKDI1NSwgMjMyLCAxMjgsICR7KDAuNjggKyBwdWxzZSAqIDAuMykudG9GaXhlZCgyKX0pYDtcbiAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGN4IC0gY2hpcFcgKiAwLjI1LCBjaGlwWSAtIGNoaXBIICogMC4yNSwgY2hpcFcgKiAwLjUsIGNoaXBIICogMC41LCAyKTtcbiAgICBjdHguZmlsbCgpO1xuXG4gICAgLy8gUmlzaW5nIGhlYXQgd2F2ZSByaXBwbGVzXG4gICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjU1LCAxOTgsIDEwMiwgMC41NSknO1xuICAgIGN0eC5saW5lV2lkdGggPSAxLjQ7XG4gICAgZm9yIChsZXQgYiA9IC0xOyBiIDw9IDE7IGIrKykge1xuICAgICAgY29uc3Qgd3ggPSBjeCArIGIgKiAoY2hpcFcgKiAwLjI4KTtcbiAgICAgIGNvbnN0IHBoYXNlID0gKHRoaXMudGltZSAqIDEuNCArIChiICsgMSkgKiAwLjMzKSAlIDE7XG4gICAgICBjb25zdCB3eSA9IGNoaXBZIC0gY2hpcEggKiAwLjQgLSBwaGFzZSAqIDEyO1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMSAtIHBoYXNlO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4LmFyYyh3eCwgd3ksIDIuMiwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZlMDgyJztcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfVxuICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG5cbiAgICB0aGlzLmRyYXdQaWxsTGFiZWwoY3R4LCAnXHU4RDY0XHU3MUIxXHUzMEMxXHUzMEMzXHUzMEQ3JywgY3gsIGN5ICsgaCAqIDAuMzAsICcjZmZiNDhhJywgJ3JnYmEoMjU1LCA5NiwgNTIsIDAuNzgpJyk7XG4gIH1cblxuICBwcml2YXRlIGRyYXdTb2xpZFNwcml0ZShcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzdWI6IFN1YnN0YW5jZSxcbiAgICB4OiBudW1iZXIsXG4gICAgeTogbnVtYmVyLFxuICAgIHNpemU6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgaWYgKHN1YiA9PT0gJ2dlbScpIHtcbiAgICAgIC8vIEJyaWdodCBlbWVyYWxkIGhvbG9ncmFwaGljIGdsb3cgYmVoaW5kIGdyZWVuIGRhdGEgZmlsZVxuICAgICAgY29uc3QgaGFsbyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCh4LCB5LCAyLCB4LCB5LCBzaXplICogMC42OCk7XG4gICAgICBoYWxvLmFkZENvbG9yU3RvcCgwLCAncmdiYSg4NCwgMjU1LCAxODYsIDAuNjIpJyk7XG4gICAgICBoYWxvLmFkZENvbG9yU3RvcCgxLCAncmdiYSg4NCwgMjU1LCAxODYsIDApJyk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gaGFsbztcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoeCwgeSwgc2l6ZSAqIDAuNjgsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGlmICh0aGlzLmRhdGFGaWxlSW1nICYmIHRoaXMuZGF0YUZpbGVJbWcuY29tcGxldGUpIHtcbiAgICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmRhdGFGaWxlSW1nLCB4IC0gc2l6ZSAvIDIsIHkgLSBzaXplIC8gMiwgc2l6ZSwgc2l6ZSk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMzOGYwOWMnO1xuICAgICAgICBjdHguZmlsbFJlY3QoeCAtIHNpemUgKiAwLjM0LCB5IC0gc2l6ZSAqIDAuNDIsIHNpemUgKiAwLjY4LCBzaXplICogMC44NCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChzdWIgPT09ICdib21iJykge1xuICAgICAgLy8gTWVuYWNpbmcgY3JpbXNvbiByZWQgYnVnIHB1bHNlXG4gICAgICBjb25zdCBwdWxzZSA9IDEgKyBNYXRoLnNpbih0aGlzLnRpbWUgKiA3LjUpICogMC4wNDU7XG4gICAgICBjb25zdCBzID0gc2l6ZSAqIHB1bHNlO1xuICAgICAgY29uc3QgaGFsbyA9IGN0eC5jcmVhdGVSYWRpYWxHcmFkaWVudCh4LCB5LCAyLCB4LCB5LCBzICogMC42Mik7XG4gICAgICBoYWxvLmFkZENvbG9yU3RvcCgwLCAncmdiYSgyNTUsIDUyLCA2OCwgMC40MiknKTtcbiAgICAgIGhhbG8uYWRkQ29sb3JTdG9wKDEsICdyZ2JhKDI1NSwgNTIsIDY4LCAwKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGhhbG87XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHMgKiAwLjYyLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBpZiAodGhpcy5idWdJbWcgJiYgdGhpcy5idWdJbWcuY29tcGxldGUpIHtcbiAgICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmJ1Z0ltZywgeCAtIHMgLyAyLCB5IC0gcyAvIDIsIHMsIHMpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZTYyZTNkJztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKHgsIHksIHMgKiAwLjQsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICAgIC8vIFJlZCBlcnJvciB3YXJuaW5nIGJsaXBcbiAgICAgIGNvbnN0IHNwYXJrUiA9IDIuNiArIE1hdGguc2luKHRoaXMudGltZSAqIDIyKSAqIDEuMjtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmNTI2Myc7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHggKyBzICogMC4yOCwgeSAtIHMgKiAwLjM0LCBzcGFya1IsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgIGN0eC5maWxsKCk7XG4gICAgfSBlbHNlIGlmIChzdWIgPT09ICdrZXknKSB7XG4gICAgICAvLyBHb2xkZW4tY3lhbiBhY2Nlc3Mga2V5XG4gICAgICBjb25zdCBoYWxvID0gY3R4LmNyZWF0ZVJhZGlhbEdyYWRpZW50KHgsIHksIDIsIHgsIHksIHNpemUgKiAwLjY1KTtcbiAgICAgIGhhbG8uYWRkQ29sb3JTdG9wKDAsICdyZ2JhKDI1NSwgMjI0LCAxMTgsIDAuNTUpJyk7XG4gICAgICBoYWxvLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNTUsIDIyNCwgMTE4LCAwKScpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGhhbG87XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHguYXJjKHgsIHksIHNpemUgKiAwLjY1LCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuXG4gICAgICBpZiAodGhpcy5rZXlJbWcgJiYgdGhpcy5rZXlJbWcuY29tcGxldGUpIHtcbiAgICAgICAgY3R4LmRyYXdJbWFnZSh0aGlzLmtleUltZywgeCAtIHNpemUgLyAyLCB5IC0gc2l6ZSAvIDIsIHNpemUsIHNpemUpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZkOTY2JztcbiAgICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgICBjdHguYXJjKHgsIHksIHNpemUgKiAwLjMsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdUcmF2ZWxpbmdJdGVtcyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBjaGFtYmVyTWFwOiBNYXA8c3RyaW5nLCBDaGFtYmVyRGVmPixcbiAgKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCB0ciBvZiB0aGlzLnRyYXZlbGluZykge1xuICAgICAgaWYgKHRyLmRlbGF5ID4gMCkgY29udGludWU7XG4gICAgICBjb25zdCBmcm9tID0gY2hhbWJlck1hcC5nZXQodHIuZnJvbUlkKTtcbiAgICAgIGNvbnN0IHRvID0gY2hhbWJlck1hcC5nZXQodHIudG9JZCk7XG4gICAgICBpZiAoIWZyb20gfHwgIXRvKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IHRDbGFtcGVkID0gTWF0aC5tYXgoMCwgTWF0aC5taW4odHIubWF4VCwgdHIudCkpO1xuICAgICAgY29uc3QgZWFzZSA9IHRyLm1heFQgPCAwLjk5ID8gdENsYW1wZWQgOiB0Q2xhbXBlZCAqIHRDbGFtcGVkICogKDMgLSAyICogdENsYW1wZWQpO1xuICAgICAgY29uc3QgeCA9IHRoaXMuYngoZnJvbS54ICsgKHRvLnggLSBmcm9tLngpICogZWFzZSk7XG4gICAgICBjb25zdCB5ID0gdGhpcy5ieShmcm9tLnkgKyAodG8ueSAtIGZyb20ueSkgKiBlYXNlKTtcblxuICAgICAgaWYgKHRyLnN1YnN0YW5jZSA9PT0gJ3dhdGVyJyB8fCB0ci5zdWJzdGFuY2UgPT09ICdsYXZhJykge1xuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gdHIuc3Vic3RhbmNlID09PSAnd2F0ZXInID8gJyM1YWUyZmYnIDogJyNmZjVhMjQnO1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSB0ci5zdWJzdGFuY2UgPT09ICd3YXRlcicgPyAnIzRjYzhmZicgOiAnI2ZmM2MxMSc7XG4gICAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTI7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyh4LCB5LCAxMCwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguZmlsbCgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgdGhpcy5kcmF3U29saWRTcHJpdGUoY3R4LCB0ci5zdWJzdGFuY2UsIHgsIHksIDQyKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGRyYXdDaGFtYmVyRnJvbnQoXG4gICAgY3R4OiBDYW52YXNSZW5kZXJpbmdDb250ZXh0MkQsXG4gICAgY2g6IENoYW1iZXJEZWYsXG4gICAgc3RhdGU6IFB1enpsZVN0YXRlLFxuICApOiB2b2lkIHtcbiAgICBjb25zdCBjeCA9IHRoaXMuYngoY2gueCk7XG4gICAgY29uc3QgY3kgPSB0aGlzLmJ5KGNoLnkpO1xuICAgIGNvbnN0IHcgPSB0aGlzLmJ3KGNoLncpO1xuICAgIGNvbnN0IGggPSB0aGlzLmJoKGNoLmgpO1xuXG4gICAgY3R4LnNhdmUoKTtcbiAgICB0aGlzLnRyYWNlQ2hhbWJlclBhdGgoY3R4LCBjaCk7XG4gICAgY3R4LnN0cm9rZVN0eWxlID1cbiAgICAgIGNoLnJvbGUgPT09ICdjaGVzdCdcbiAgICAgICAgPyAnIzdlZjdjNidcbiAgICAgICAgOiBjaC5yb2xlID09PSAnZHJhaW4nXG4gICAgICAgICAgPyAnI2U4Njg1OCdcbiAgICAgICAgICA6IGNoLnJvbGUgPT09ICdrZXlob2xlJ1xuICAgICAgICAgICAgPyBzdGF0ZS5rZXlVbmxvY2tlZFxuICAgICAgICAgICAgICA/ICcjN2JlOGJkJ1xuICAgICAgICAgICAgICA6ICcjZmZkOTc3J1xuICAgICAgICAgICAgOiAnI2M3YTQ1NCc7XG4gICAgY3R4LmxpbmVXaWR0aCA9IGNoLnJvbGUgPT09ICdjaGVzdCcgfHwgY2gucm9sZSA9PT0gJ2tleWhvbGUnID8gMi42IDogMi4xO1xuICAgIGN0eC5zdHJva2UoKTtcblxuICAgIC8vIFN1YnRsZSBnbGFzcy1wYW5lbCBzaGVlblxuICAgIGN0eC5jbGlwKCk7XG4gICAgY29uc3Qgc2hlZW4gPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoY3ggLSB3IC8gMiwgY3kgLSBoIC8gMiwgY3ggKyB3ICogMC4yLCBjeSArIGggKiAwLjIpO1xuICAgIHNoZWVuLmFkZENvbG9yU3RvcCgwLCAncmdiYSgxODAsIDI1NSwgMjMwLCAwLjEyKScpO1xuICAgIHNoZWVuLmFkZENvbG9yU3RvcCgwLjQ1LCAncmdiYSgyNTUsIDI1NSwgMjU1LCAwLjAyKScpO1xuICAgIHNoZWVuLmFkZENvbG9yU3RvcCgxLCAncmdiYSgyNTUsIDI1NSwgMjU1LCAwKScpO1xuICAgIGN0eC5maWxsU3R5bGUgPSBzaGVlbjtcbiAgICBjdHguZmlsbFJlY3QoY3ggLSB3IC8gMiwgY3kgLSBoIC8gMiwgdywgaCAqIDAuNSk7XG4gICAgY3R4LnJlc3RvcmUoKTtcbiAgfVxuXG4gIC8qKlxuICAgKiBEcmF3cyBoYXJkLW1vZGUgcGVyaW9kaWMgaG9yaXpvbnRhbCBtb3Zpbmcgb2JzdGFjbGUgYmxvY2tzIHdpdGg6XG4gICAqIC0gSG9yaXpvbnRhbCByYWlsICsgZW5kIGJ1bXBlcnNcbiAgICogLSBWaXN1YWwgcGFzc2FibGUgZ2FwIGhpZ2hsaWdodCBhY3Jvc3MgdGhlIGNodXRlIChlbWVyYWxkIHdoZW4gY2xlYXIsIHJlZCB3YXJuaW5nIHdoZW4gYmxvY2tlZClcbiAgICogLSBIYXphcmQtc3RyaXBlZCBtb3ZpbmcgYmxvY2sgd2l0aCBib2xkIGRpcmVjdGlvbmFsIGFycm93IHNob3dpbmcgY3VycmVudCB0cmF2ZWwgZGlyZWN0aW9uXG4gICAqL1xuICBwcml2YXRlIGRyYXdNb3ZpbmdCbG9ja2VycyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBwdXp6bGU6IFB1enpsZURlZixcbiAgICBjaGFtYmVyTWFwOiBNYXA8c3RyaW5nLCBDaGFtYmVyRGVmPixcbiAgICBwdXp6bGVUaW1lOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGJsb2NrZXJzOiBNb3ZpbmdCbG9ja2VyRGVmW10gPSBwdXp6bGUuYmxvY2tlcnMgPz8gW107XG4gICAgY29uc3QgY2h1dGVNYXAgPSBuZXcgTWFwKHB1enpsZS5jaHV0ZXMubWFwKChjKSA9PiBbYy5pZCwgY10pKTtcblxuICAgIGZvciAoY29uc3QgYmxrIG9mIGJsb2NrZXJzKSB7XG4gICAgICBjb25zdCBjdCA9IGNodXRlTWFwLmdldChibGsuY2h1dGVJZCk7XG4gICAgICBpZiAoIWN0KSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGZyb20gPSBjaGFtYmVyTWFwLmdldChjdC5mcm9tKTtcbiAgICAgIGNvbnN0IHRvID0gY2hhbWJlck1hcC5nZXQoY3QudG8pO1xuICAgICAgaWYgKCFmcm9tIHx8ICF0bykgY29udGludWU7XG5cbiAgICAgIGNvbnN0IHNuYXAgPSBldmFsdWF0ZUJsb2NrZXIoYmxrLCBmcm9tLCB0bywgcHV6emxlVGltZSk7XG4gICAgICBjb25zdCByYWlsTCA9IHRoaXMuYngoc25hcC5yYWlsTWluWCk7XG4gICAgICBjb25zdCByYWlsUiA9IHRoaXMuYngoc25hcC5yYWlsTWF4WCk7XG4gICAgICBjb25zdCByYWlsWSA9IHRoaXMuYnkoc25hcC5jcm9zc1kpO1xuICAgICAgY29uc3QgY3Jvc3NYID0gdGhpcy5ieChzbmFwLmNyb3NzWCk7XG4gICAgICBjb25zdCBibG9ja0N4ID0gdGhpcy5ieChzbmFwLmJsb2NrWCk7XG4gICAgICBjb25zdCBibG9ja1cgPSBNYXRoLm1heCgyNiwgdGhpcy5idyhibGsuYmxvY2tIYWxmV2lkdGggKiAyKSk7XG4gICAgICBjb25zdCBibG9ja0ggPSBNYXRoLm1heCgxOCwgTWF0aC5taW4oMjYsIHRoaXMuYmgoYmxrLmJsb2NrSGVpZ2h0KSkpO1xuICAgICAgY29uc3QgY2h1dGVXID0gTWF0aC5tYXgoMjQsIHRoaXMuYm9hcmQudyAqIChjdC53aWR0aCA/PyAwLjA4OCkpO1xuXG4gICAgICBjdHguc2F2ZSgpO1xuXG4gICAgICAvLyAxLiBIb3Jpem9udGFsIG1ldGFsbGljIHBhdHJvbCByYWlsXG4gICAgICBjb25zdCByYWlsSCA9IDk7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTAsIDE4LCAyMiwgMC45MiknO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjE4LCAxNzQsIDg4LCAwLjcyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS40O1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCByYWlsTCAtIDUsIHJhaWxZIC0gcmFpbEggLyAyLCByYWlsUiAtIHJhaWxMICsgMTAsIHJhaWxILCA0LjUpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgLy8gSW5uZXIgZGFyayBndWlkZSBncm9vdmVcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzA0MDkwYyc7XG4gICAgICBjdHguZmlsbFJlY3QocmFpbEwsIHJhaWxZIC0gMiwgcmFpbFIgLSByYWlsTCwgNCk7XG5cbiAgICAgIC8vIFN1YnRsZSBhbmltYXRlZCBkaXJlY3Rpb24gY2hldnJvbnMgYWxvbmcgdGhlIHJhaWwgc2hvd2luZyBibG9jaydzIHRyYXZlbCBkaXJlY3Rpb25cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzbmFwLmlzQmxvY2tpbmdcbiAgICAgICAgPyAncmdiYSgyNTUsIDExOCwgMTAyLCAwLjU1KSdcbiAgICAgICAgOiAncmdiYSgxMTAsIDI0NSwgMTk4LCAwLjUyKSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gMS41O1xuICAgICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgICAgY3R4LmxpbmVKb2luID0gJ3JvdW5kJztcbiAgICAgIGNvbnN0IHN0ZXAgPSAxODtcbiAgICAgIGNvbnN0IHNjcm9sbCA9ICgodGhpcy50aW1lICogMjggKiBzbmFwLmRpcikgJSBzdGVwICsgc3RlcCkgJSBzdGVwO1xuICAgICAgZm9yIChsZXQgZ3ggPSByYWlsTCArIDggKyBzY3JvbGw7IGd4IDwgcmFpbFIgLSA4OyBneCArPSBzdGVwKSB7XG4gICAgICAgIGlmIChNYXRoLmFicyhneCAtIGJsb2NrQ3gpIDwgYmxvY2tXICogMC41NSkgY29udGludWU7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhneCAtIHNuYXAuZGlyICogMywgcmFpbFkgLSAyLjYpO1xuICAgICAgICBjdHgubGluZVRvKGd4ICsgc25hcC5kaXIgKiAyLjUsIHJhaWxZKTtcbiAgICAgICAgY3R4LmxpbmVUbyhneCAtIHNuYXAuZGlyICogMywgcmFpbFkgKyAyLjYpO1xuICAgICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICAvLyBSYWlsIGVuZC1zdG9wIGJ1bXBlcnNcbiAgICAgIGZvciAoY29uc3QgZW5kWCBvZiBbcmFpbEwgLSA1LCByYWlsUiArIDVdKSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAnIzJhMzg0Mic7XG4gICAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjZTBiNjVjJztcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuNDtcbiAgICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBlbmRYIC0gNCwgcmFpbFkgLSA4LCA4LCAxNiwgMi41KTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgfVxuXG4gICAgICAvLyAyLiBQYXNzYWJsZSBnYXAgLyBjcm9zc2luZyB6b25lIGluZGljYXRvciBvbiB0aGUgY2h1dGVcbiAgICAgIGNvbnN0IHpvbmVXID0gY2h1dGVXICsgMTA7XG4gICAgICBjb25zdCB6b25lSCA9IGJsb2NrSCArIDg7XG4gICAgICBpZiAoIXNuYXAuaXNCbG9ja2luZykge1xuICAgICAgICAvLyBDbGVhciBwYXNzYWJsZSBnYXA6IGJyaWdodCBlbWVyYWxkLWN5YW4gc2FmZSB3aW5kb3cgZ2xvdyAmIGJyYWNrZXRzXG4gICAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy50aW1lICogOCk7XG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBgcmdiYSg0OCwgMjQ1LCAxNzYsICR7KDAuMTggKyBwdWxzZSAqIDAuMTQpLnRvRml4ZWQoMil9KWA7XG4gICAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgY3Jvc3NYIC0gem9uZVcgLyAyLCByYWlsWSAtIHpvbmVIIC8gMiwgem9uZVcsIHpvbmVILCA1KTtcbiAgICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSAnIzZiZmZjYSc7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMjhmMGE0JztcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMDtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgICAgY29uc3QgYnhMID0gY3Jvc3NYIC0gem9uZVcgLyAyO1xuICAgICAgICBjb25zdCBieFIgPSBjcm9zc1ggKyB6b25lVyAvIDI7XG4gICAgICAgIGNvbnN0IGJ5VCA9IHJhaWxZIC0gem9uZUggLyAyO1xuICAgICAgICBjb25zdCBieUIgPSByYWlsWSArIHpvbmVIIC8gMjtcbiAgICAgICAgY29uc3QgYnIgPSA2O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIC8vIExlZnQgYnJhY2tldCBbXG4gICAgICAgIGN0eC5tb3ZlVG8oYnhMICsgYnIsIGJ5VCk7XG4gICAgICAgIGN0eC5saW5lVG8oYnhMLCBieVQpO1xuICAgICAgICBjdHgubGluZVRvKGJ4TCwgYnlCKTtcbiAgICAgICAgY3R4LmxpbmVUbyhieEwgKyBiciwgYnlCKTtcbiAgICAgICAgLy8gUmlnaHQgYnJhY2tldCBdXG4gICAgICAgIGN0eC5tb3ZlVG8oYnhSIC0gYnIsIGJ5VCk7XG4gICAgICAgIGN0eC5saW5lVG8oYnhSLCBieVQpO1xuICAgICAgICBjdHgubGluZVRvKGJ4UiwgYnlCKTtcbiAgICAgICAgY3R4LmxpbmVUbyhieFIgLSBiciwgYnlCKTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gQmxvY2tlZCB3YXJuaW5nIHRpbnQgb3ZlciBjcm9zc2luZyB6b25lXG4gICAgICAgIGN0eC5zYXZlKCk7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgyNTUsIDU4LCA3MiwgMC4yNCknO1xuICAgICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGNyb3NzWCAtIHpvbmVXIC8gMiwgcmFpbFkgLSB6b25lSCAvIDIsIHpvbmVXLCB6b25lSCwgNSk7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgICB9XG5cbiAgICAgIC8vIDMuIFRoZSBNb3ZpbmcgT2JzdGFjbGUgQmxvY2sgaXRzZWxmXG4gICAgICBjb25zdCBieDAgPSBibG9ja0N4IC0gYmxvY2tXIC8gMjtcbiAgICAgIGNvbnN0IGJ5MCA9IHJhaWxZIC0gYmxvY2tIIC8gMjtcblxuICAgICAgLy8gRHJvcCBzaGFkb3dcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAncmdiYSgwLCAwLCAwLCAwLjU4KSc7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGJ4MCwgYnkwICsgMywgYmxvY2tXLCBibG9ja0gsIDUpO1xuICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgLy8gTWFpbiBhcm1vcmVkIGNoYXNzaXNcbiAgICAgIGNvbnN0IGJvZHlHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KGJ4MCwgYnkwLCBieDAsIGJ5MCArIGJsb2NrSCk7XG4gICAgICBpZiAoc25hcC5pc0Jsb2NraW5nKSB7XG4gICAgICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzVhMTYyMicpO1xuICAgICAgICBib2R5R3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzMzMGMxNCcpO1xuICAgICAgICBib2R5R3JhZC5hZGRDb2xvclN0b3AoMSwgJyMxYzA2MGEnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGJvZHlHcmFkLmFkZENvbG9yU3RvcCgwLCAnIzQ0MjAyOCcpO1xuICAgICAgICBib2R5R3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzI3MTIxNycpO1xuICAgICAgICBib2R5R3JhZC5hZGRDb2xvclN0b3AoMSwgJyMxNjA5MGMnKTtcbiAgICAgIH1cbiAgICAgIGN0eC5maWxsU3R5bGUgPSBib2R5R3JhZDtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgYngwLCBieTAsIGJsb2NrVywgYmxvY2tILCA1KTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIC8vIEhhemFyZCBkaWFnb25hbCB5ZWxsb3cvYW1iZXIgc3RyaXBlcyBhbG9uZyB0b3AgJiBib3R0b20gZWRnZXMgKGNsaXBwZWQgdG8gYm9keSlcbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGJ4MCArIDEsIGJ5MCArIDEsIGJsb2NrVyAtIDIsIGJsb2NrSCAtIDIsIDQpO1xuICAgICAgY3R4LmNsaXAoKTtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSAnI2ZmYmUzMCc7XG4gICAgICBjb25zdCBzdHJpcGVXID0gNTtcbiAgICAgIGZvciAobGV0IHN4ID0gYngwIC0gYmxvY2tIOyBzeCA8IGJ4MCArIGJsb2NrVyArIGJsb2NrSDsgc3ggKz0gc3RyaXBlVyAqIDIpIHtcbiAgICAgICAgLy8gVG9wIHN0cmlwZSBiYW5kXG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzeCwgYnkwKTtcbiAgICAgICAgY3R4LmxpbmVUbyhzeCArIHN0cmlwZVcsIGJ5MCk7XG4gICAgICAgIGN0eC5saW5lVG8oc3ggKyBzdHJpcGVXIC0gNCwgYnkwICsgNC41KTtcbiAgICAgICAgY3R4LmxpbmVUbyhzeCAtIDQsIGJ5MCArIDQuNSk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgLy8gQm90dG9tIHN0cmlwZSBiYW5kXG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhzeCwgYnkwICsgYmxvY2tIIC0gNC41KTtcbiAgICAgICAgY3R4LmxpbmVUbyhzeCArIHN0cmlwZVcsIGJ5MCArIGJsb2NrSCAtIDQuNSk7XG4gICAgICAgIGN0eC5saW5lVG8oc3ggKyBzdHJpcGVXIC0gNCwgYnkwICsgYmxvY2tIKTtcbiAgICAgICAgY3R4LmxpbmVUbyhzeCAtIDQsIGJ5MCArIGJsb2NrSCk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH1cbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIC8vIE91dGVyIGdsb3dpbmcgcmltXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gc25hcC5pc0Jsb2NraW5nID8gJyNmZjRhNWMnIDogJyNmZmFhM2InO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gc25hcC5pc0Jsb2NraW5nID8gJyNmZjJiNDInIDogJyNmZjhjMjQnO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSBzbmFwLmlzQmxvY2tpbmcgPyAxMiA6IDY7XG4gICAgICBjdHgubGluZVdpZHRoID0gMjtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgYngwLCBieTAsIGJsb2NrVywgYmxvY2tILCA1KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG5cbiAgICAgIC8vIEJvbGQgZGlyZWN0aW9uYWwgYXJyb3cgaW5zaWRlIHRoZSBibG9jayBwb2ludGluZyBpbiBjdXJyZW50IHRyYXZlbCBkaXJlY3Rpb25cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjb25zdCBhcnJvd0xlbiA9IE1hdGgubWluKDguNSwgYmxvY2tXICogMC4yNCk7XG4gICAgICBjb25zdCBhcnJvd0ggPSBNYXRoLm1pbig1LjIsIGJsb2NrSCAqIDAuMjQpO1xuICAgICAgY29uc3QgZCA9IHNuYXAuZGlyO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjZmZmNWRjJztcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICcjMWEwNjBhJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxO1xuICAgICAgY3R4LmJlZ2luUGF0aCgpO1xuICAgICAgY3R4Lm1vdmVUbyhibG9ja0N4ICsgZCAqIGFycm93TGVuLCByYWlsWSk7XG4gICAgICBjdHgubGluZVRvKGJsb2NrQ3ggLSBkICogKGFycm93TGVuICogMC4xKSwgcmFpbFkgLSBhcnJvd0gpO1xuICAgICAgY3R4LmxpbmVUbyhibG9ja0N4IC0gZCAqIChhcnJvd0xlbiAqIDAuMSksIHJhaWxZIC0gYXJyb3dIICogMC40Mik7XG4gICAgICBjdHgubGluZVRvKGJsb2NrQ3ggLSBkICogYXJyb3dMZW4sIHJhaWxZIC0gYXJyb3dIICogMC40Mik7XG4gICAgICBjdHgubGluZVRvKGJsb2NrQ3ggLSBkICogYXJyb3dMZW4sIHJhaWxZICsgYXJyb3dIICogMC40Mik7XG4gICAgICBjdHgubGluZVRvKGJsb2NrQ3ggLSBkICogKGFycm93TGVuICogMC4xKSwgcmFpbFkgKyBhcnJvd0ggKiAwLjQyKTtcbiAgICAgIGN0eC5saW5lVG8oYmxvY2tDeCAtIGQgKiAoYXJyb3dMZW4gKiAwLjEpLCByYWlsWSArIGFycm93SCk7XG4gICAgICBjdHguY2xvc2VQYXRoKCk7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG4gIH1cblxuICAvKipcbiAgICogQ29tcHV0ZXMgb3JpZW50ZWQgc2luZ2xlLXNsaWRpbmcgKFx1NzI0N1x1OTU4Qlx1MzA0RCkgbWVjaGFuaWNhbCBzaHV0dGVyIGdlb21ldHJpZXMgcGVycGVuZGljdWxhclxuICAgKiB0byBlYWNoIGNvcnJpZG9yIChpbmNsdWRpbmcgZGlhZ29uYWwgY29ycmlkb3JzKSwgYXNzaWducyB2aXZpZCBjb2xvciArIGxldHRlclxuICAgKiBzdHlsZXMgdG8gYWN0dWFsbHkgbGlua2VkIHNodXR0ZXIgZ3JvdXBzICg+PSAyIHBpbnMgc2hhcmluZyBhIGxpbmtHcm91cCksXG4gICAqIGFuZCBhc3NpZ25zIDEuLk4ga2V5Ym9hcmQvZGlzcGxheSBudW1iZXJzIGluIG5hdHVyYWwgdG9wLXRvLWJvdHRvbSwgbGVmdC10by1yaWdodCBvcmRlci5cbiAgICovXG4gIHByaXZhdGUgY29tcHV0ZVBpbkdlb21ldHJpZXMoXG4gICAgcHV6emxlOiBQdXp6bGVEZWYsXG4gICAgY2hhbWJlck1hcDogTWFwPHN0cmluZywgQ2hhbWJlckRlZj4sXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGdlb21zOiBQaW5HZW9tZXRyeVtdID0gW107XG4gICAgY29uc3QgY2h1dGVNYXAgPSBuZXcgTWFwKHB1enpsZS5jaHV0ZXMubWFwKChjKSA9PiBbYy5pZCwgY10pKTtcblxuICAgIC8vIElkZW50aWZ5IGFjdHVhbGx5IGxpbmtlZCBncm91cHMgKD49IDIgcGlucykgaW4gZGV0ZXJtaW5pc3RpYyBwaW4gb3JkZXJcbiAgICBjb25zdCBncm91cENvdW50cyA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gICAgZm9yIChjb25zdCBwaW4gb2YgcHV6emxlLnBpbnMpIHtcbiAgICAgIGlmICghcGluLmxpbmtHcm91cCkgY29udGludWU7XG4gICAgICBncm91cENvdW50cy5zZXQocGluLmxpbmtHcm91cCwgKGdyb3VwQ291bnRzLmdldChwaW4ubGlua0dyb3VwKSA/PyAwKSArIDEpO1xuICAgIH1cbiAgICBjb25zdCBncm91cFN0eWxlTWFwID0gbmV3IE1hcDxzdHJpbmcsIExpbmtHcm91cFN0eWxlPigpO1xuICAgIGxldCBuZXh0R3JvdXBJZHggPSAwO1xuICAgIGZvciAoY29uc3QgcGluIG9mIHB1enpsZS5waW5zKSB7XG4gICAgICBpZiAoIXBpbi5saW5rR3JvdXApIGNvbnRpbnVlO1xuICAgICAgaWYgKChncm91cENvdW50cy5nZXQocGluLmxpbmtHcm91cCkgPz8gMCkgPj0gMiAmJiAhZ3JvdXBTdHlsZU1hcC5oYXMocGluLmxpbmtHcm91cCkpIHtcbiAgICAgICAgZ3JvdXBTdHlsZU1hcC5zZXQocGluLmxpbmtHcm91cCwgZ2V0TGlua0dyb3VwU3R5bGUobmV4dEdyb3VwSWR4KSk7XG4gICAgICAgIG5leHRHcm91cElkeCsrO1xuICAgICAgfVxuICAgIH1cblxuICAgIGZvciAoY29uc3QgcGluIG9mIHB1enpsZS5waW5zKSB7XG4gICAgICBjb25zdCBwcmltYXJ5Q2h1dGUgPSBjaHV0ZU1hcC5nZXQocGluLmNodXRlSWRzWzBdKTtcbiAgICAgIGlmICghcHJpbWFyeUNodXRlKSBjb250aW51ZTtcbiAgICAgIGNvbnN0IGZyb20gPSBjaGFtYmVyTWFwLmdldChwcmltYXJ5Q2h1dGUuZnJvbSk7XG4gICAgICBjb25zdCB0byA9IGNoYW1iZXJNYXAuZ2V0KHByaW1hcnlDaHV0ZS50byk7XG4gICAgICBpZiAoIWZyb20gfHwgIXRvKSBjb250aW51ZTtcblxuICAgICAgY29uc3QgeEEgPSB0aGlzLmJ4KGZyb20ueCk7XG4gICAgICBjb25zdCB5QSA9IHRoaXMuYnkoZnJvbS55KTtcbiAgICAgIGNvbnN0IHhCID0gdGhpcy5ieCh0by54KTtcbiAgICAgIGNvbnN0IHlCID0gdGhpcy5ieSh0by55KTtcblxuICAgICAgY29uc3QgdFBvcyA9IHBpbi50UG9zID8/IDAuNDg7XG4gICAgICBjb25zdCBjeCA9IHhBICsgKHhCIC0geEEpICogdFBvcztcbiAgICAgIGNvbnN0IGN5ID0geUEgKyAoeUIgLSB5QSkgKiB0UG9zO1xuXG4gICAgICBjb25zdCBjZHggPSB4QiAtIHhBO1xuICAgICAgY29uc3QgY2R5ID0geUIgLSB5QTtcbiAgICAgIGNvbnN0IGNsZW4gPSBNYXRoLmh5cG90KGNkeCwgY2R5KSB8fCAxO1xuXG4gICAgICAvLyBBeGlzIHBlcnBlbmRpY3VsYXIgdG8gdGhlIGNvcnJpZG9yIChhbHdheXMgb3JpZW50ZWQgbGVmdC10by1yaWdodCBhY3Jvc3MgdGhlIGNodXRlKVxuICAgICAgbGV0IGF4ID0gY2R5IC8gY2xlbjtcbiAgICAgIGxldCBheSA9IC1jZHggLyBjbGVuO1xuICAgICAgaWYgKGF4IDwgMCB8fCAoTWF0aC5hYnMoYXgpIDwgMWUtNCAmJiBheSA8IDApKSB7XG4gICAgICAgIGF4ID0gLWF4O1xuICAgICAgICBheSA9IC1heTtcbiAgICAgIH1cbiAgICAgIGNvbnN0IGFuZ2xlID0gTWF0aC5hdGFuMihheSwgYXgpO1xuXG4gICAgICAvLyBTaW5nbGUtc2xpZGluZyBkaXJlY3Rpb24gZGV0ZXJtaW5lZCBieSBwaW4uc2lkZSAocHJlc2VydmVkIHVuZGVyIGhvcml6b250YWwgbWlycm9yKVxuICAgICAgY29uc3Qgc2xpZGVEaXI6IC0xIHwgMSA9IHBpbi5zaWRlID09PSAnbGVmdCcgPyAtMSA6IDE7XG5cbiAgICAgIC8vIFNwYW4gZnVsbCBjb3JyaWRvciB3aWR0aCArIHRoaWNrZXIgcmV0cmFjdGlvbiBwb2NrZXQgcG9kIG9uIHNsaWRlRGlyIHNpZGUgJiBzbGVlayBzdG9wIHBvZCBvbiBvcHBvc2l0ZSBzaWRlXG4gICAgICBjb25zdCBjaHV0ZVcgPSBNYXRoLm1heCgyNCwgdGhpcy5ib2FyZC53ICogKHByaW1hcnlDaHV0ZS53aWR0aCA/PyAwLjA4OCkpO1xuICAgICAgY29uc3QgaW5uZXJXID0gY2h1dGVXICsgNjtcbiAgICAgIGNvbnN0IHN0b3JhZ2VQb2RXID0gTWF0aC5tYXgoMTIsIE1hdGgubWluKDE2LCBNYXRoLnJvdW5kKGNodXRlVyAqIDAuNDIpKSk7XG4gICAgICBjb25zdCBzdG9wUG9kVyA9IE1hdGgubWF4KDgsIE1hdGgubWluKDEwLCBNYXRoLnJvdW5kKGNodXRlVyAqIDAuMjcpKSk7XG4gICAgICBjb25zdCBsZWZ0UG9kVyA9IHNsaWRlRGlyID09PSAtMSA/IHN0b3JhZ2VQb2RXIDogc3RvcFBvZFc7XG4gICAgICBjb25zdCByaWdodFBvZFcgPSBzbGlkZURpciA9PT0gMSA/IHN0b3JhZ2VQb2RXIDogc3RvcFBvZFc7XG4gICAgICBjb25zdCB0b3RhbFcgPSBpbm5lclcgKyBsZWZ0UG9kVyArIHJpZ2h0UG9kVztcbiAgICAgIGNvbnN0IHBsYXRlSCA9IE1hdGgubWF4KDE3LCBNYXRoLm1pbigyMiwgTWF0aC5yb3VuZChjaHV0ZVcgKiAwLjYpKSk7XG4gICAgICBjb25zdCBmcmFtZUggPSBwbGF0ZUggKyA4O1xuXG4gICAgICBjb25zdCBsaW5rU3R5bGUgPSBwaW4ubGlua0dyb3VwID8gZ3JvdXBTdHlsZU1hcC5nZXQocGluLmxpbmtHcm91cCkgOiB1bmRlZmluZWQ7XG5cbiAgICAgIGdlb21zLnB1c2goe1xuICAgICAgICBwaW5JZDogcGluLmlkLFxuICAgICAgICBrZXlOdW1iZXI6IDAsXG4gICAgICAgIGN4LFxuICAgICAgICBjeSxcbiAgICAgICAgYW5nbGUsXG4gICAgICAgIHNsaWRlRGlyLFxuICAgICAgICBpbm5lclcsXG4gICAgICAgIGxlZnRQb2RXLFxuICAgICAgICByaWdodFBvZFcsXG4gICAgICAgIHRvdGFsVyxcbiAgICAgICAgcGxhdGVILFxuICAgICAgICBmcmFtZUgsXG4gICAgICAgIGxpbmtHcm91cDogbGlua1N0eWxlID8gcGluLmxpbmtHcm91cCA6IHVuZGVmaW5lZCxcbiAgICAgICAgbGlua1N0eWxlLFxuICAgICAgfSk7XG4gICAgfVxuXG4gICAgLy8gQXNzaWduIHN0YWJsZSAxLi5OIGtleSBudW1iZXJzIGluIG5hdHVyYWwgdmlzdWFsIHJlYWRpbmcgb3JkZXIgKHRvcC10by1ib3R0b20sIGxlZnQtdG8tcmlnaHQpXG4gICAgY29uc3Qgcm93QmFuZCA9IE1hdGgubWF4KDI0LCB0aGlzLmJvYXJkLmggKiAwLjA2KTtcbiAgICBjb25zdCBvcmRlcmVkID0gWy4uLmdlb21zXS5zb3J0KFxuICAgICAgKGEsIGIpID0+XG4gICAgICAgIE1hdGgucm91bmQoYS5jeSAvIHJvd0JhbmQpIC0gTWF0aC5yb3VuZChiLmN5IC8gcm93QmFuZCkgfHxcbiAgICAgICAgYS5jeCAtIGIuY3ggfHxcbiAgICAgICAgYS5waW5JZC5sb2NhbGVDb21wYXJlKGIucGluSWQpLFxuICAgICk7XG4gICAgb3JkZXJlZC5mb3JFYWNoKChnLCBpZHgpID0+IHtcbiAgICAgIGcua2V5TnVtYmVyID0gaWR4ICsgMTtcbiAgICB9KTtcblxuICAgIHRoaXMucGluR2VvbXMgPSBnZW9tcztcbiAgfVxuXG4gIHByaXZhdGUgaXNQaW5JblRhcmdldEdyb3VwKGc6IFBpbkdlb21ldHJ5LCB0YXJnZXRQaW5JZDogc3RyaW5nIHwgbnVsbCk6IGJvb2xlYW4ge1xuICAgIGlmICghdGFyZ2V0UGluSWQpIHJldHVybiBmYWxzZTtcbiAgICBpZiAoZy5waW5JZCA9PT0gdGFyZ2V0UGluSWQpIHJldHVybiB0cnVlO1xuICAgIGlmICghZy5saW5rR3JvdXApIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCB0YXJnZXQgPSB0aGlzLnBpbkdlb21zLmZpbmQoKHApID0+IHAucGluSWQgPT09IHRhcmdldFBpbklkKTtcbiAgICByZXR1cm4gQm9vbGVhbih0YXJnZXQgJiYgdGFyZ2V0LmxpbmtHcm91cCA9PT0gZy5saW5rR3JvdXApO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3TGlua2VkUGluQ29ubmVjdG9ycyhcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBzdGF0ZTogUHV6emxlU3RhdGUsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGdyb3VwcyA9IG5ldyBNYXA8c3RyaW5nLCBQaW5HZW9tZXRyeVtdPigpO1xuICAgIGZvciAoY29uc3QgZyBvZiB0aGlzLnBpbkdlb21zKSB7XG4gICAgICBpZiAoIWcubGlua0dyb3VwIHx8ICFnLmxpbmtTdHlsZSkgY29udGludWU7XG4gICAgICBjb25zdCBsaXN0ID0gZ3JvdXBzLmdldChnLmxpbmtHcm91cCkgPz8gW107XG4gICAgICBsaXN0LnB1c2goZyk7XG4gICAgICBncm91cHMuc2V0KGcubGlua0dyb3VwLCBsaXN0KTtcbiAgICB9XG5cbiAgICBmb3IgKGNvbnN0IFssIGxpc3RdIG9mIGdyb3Vwcykge1xuICAgICAgaWYgKGxpc3QubGVuZ3RoIDwgMikgY29udGludWU7XG4gICAgICBjb25zdCBzdHlsZSA9IGxpc3RbMF0ubGlua1N0eWxlITtcbiAgICAgIGNvbnN0IGFsbE9wZW4gPSBsaXN0LmV2ZXJ5KChnKSA9PiBzdGF0ZS5wdWxsZWRQaW5zLmhhcyhnLnBpbklkKSk7XG4gICAgICBjb25zdCBncm91cEhpbnQgPSBsaXN0LnNvbWUoXG4gICAgICAgIChnKSA9PiB0aGlzLmlzUGluSW5UYXJnZXRHcm91cChnLCB0aGlzLmhpbnRQaW5JZCkgJiYgIXN0YXRlLnB1bGxlZFBpbnMuaGFzKGcucGluSWQpLFxuICAgICAgKTtcbiAgICAgIGNvbnN0IGdyb3VwSG92ZXIgPSBsaXN0LnNvbWUoXG4gICAgICAgIChnKSA9PiB0aGlzLmlzUGluSW5UYXJnZXRHcm91cChnLCB0aGlzLmhvdmVyZWRQaW5JZCkgJiYgIXN0YXRlLnB1bGxlZFBpbnMuaGFzKGcucGluSWQpLFxuICAgICAgKTtcbiAgICAgIGNvbnN0IGdyb3VwRmxhc2ggPSBNYXRoLm1heChcbiAgICAgICAgLi4ubGlzdC5tYXAoKGcpID0+IE1hdGgubWF4KDAsIE1hdGgubWluKDEsICh0aGlzLnBpbkZsYXNoVGltZXJbZy5waW5JZF0gPz8gMCkgLyAwLjY1KSkpLFxuICAgICAgKTtcbiAgICAgIGNvbnN0IHB1bHNlID0gMC41ICsgMC41ICogTWF0aC5zaW4odGhpcy50aW1lICogNy41KTtcbiAgICAgIGNvbnN0IGVtcGhhc2l6ZWQgPSBncm91cEhpbnQgfHwgZ3JvdXBIb3ZlciB8fCBncm91cEZsYXNoID4gMC4wNTtcbiAgICAgIGNvbnN0IGRhc2hTcGVlZCA9IGVtcGhhc2l6ZWQgPyAzNiA6IGFsbE9wZW4gPyAxMCA6IDIyO1xuXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGxpc3QubGVuZ3RoIC0gMTsgaSsrKSB7XG4gICAgICAgIGNvbnN0IGEgPSBsaXN0W2ldO1xuICAgICAgICBjb25zdCBiID0gbGlzdFtpICsgMV07XG5cbiAgICAgICAgY3R4LnNhdmUoKTtcbiAgICAgICAgY3R4LmxpbmVDYXAgPSAncm91bmQnO1xuICAgICAgICBjdHguc2V0TGluZURhc2goWzgsIDZdKTtcbiAgICAgICAgY3R4LmxpbmVEYXNoT2Zmc2V0ID0gLXRoaXMudGltZSAqIGRhc2hTcGVlZDtcblxuICAgICAgICAvLyAxLiBPdXRlciBjb2xvcmVkIGdsb3cgcGFzc1xuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBzdHlsZS5jb2xvcjtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gZW1waGFzaXplZFxuICAgICAgICAgID8gMC41NSArIChncm91cEhpbnQgPyBwdWxzZSAqIDAuMjUgOiAwLjE1KVxuICAgICAgICAgIDogYWxsT3BlblxuICAgICAgICAgICAgPyAwLjM0XG4gICAgICAgICAgICA6IDAuNDg7XG4gICAgICAgIGN0eC5saW5lV2lkdGggPSBlbXBoYXNpemVkID8gOC41IDogYWxsT3BlbiA/IDUuNSA6IDc7XG4gICAgICAgIGN0eC5zaGFkb3dDb2xvciA9IHN0eWxlLmNvbG9yO1xuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IGVtcGhhc2l6ZWQgPyAxOCA6IGFsbE9wZW4gPyA4IDogMTM7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4Lm1vdmVUbyhhLmN4LCBhLmN5KTtcbiAgICAgICAgY3R4LmxpbmVUbyhiLmN4LCBiLmN5KTtcbiAgICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAgIC8vIDIuIENyaXNwIGJyaWdodCBkYXNoZWQgY29yZSBpbiBncm91cCBjb2xvclxuICAgICAgICBjdHguc3Ryb2tlU3R5bGUgPSBlbXBoYXNpemVkID8gc3R5bGUucmltIDogc3R5bGUuZ2xvdztcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gZW1waGFzaXplZCA/IDEuMCA6IGFsbE9wZW4gPyAwLjcyIDogMC45NjtcbiAgICAgICAgY3R4LmxpbmVXaWR0aCA9IGVtcGhhc2l6ZWQgPyAzLjQgOiBhbGxPcGVuID8gMi40IDogMi45O1xuICAgICAgICBjdHguc2hhZG93Q29sb3IgPSBzdHlsZS5jb2xvcjtcbiAgICAgICAgY3R4LnNoYWRvd0JsdXIgPSBlbXBoYXNpemVkID8gMTIgOiA2O1xuICAgICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICAgIGN0eC5tb3ZlVG8oYS5jeCwgYS5jeSk7XG4gICAgICAgIGN0eC5saW5lVG8oYi5jeCwgYi5jeSk7XG4gICAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZHJhd1BpbihcbiAgICBjdHg6IENhbnZhc1JlbmRlcmluZ0NvbnRleHQyRCxcbiAgICBnOiBQaW5HZW9tZXRyeSxcbiAgICBzdGF0ZTogUHV6emxlU3RhdGUsXG4gICk6IHZvaWQge1xuICAgIGNvbnN0IGlzT3BlblN0YXRlID0gc3RhdGUucHVsbGVkUGlucy5oYXMoZy5waW5JZCk7XG4gICAgY29uc3QgcmF3UHJvZ3Jlc3MgPSB0aGlzLnBpblB1bGxQcm9ncmVzc1tnLnBpbklkXSA/PyAoaXNPcGVuU3RhdGUgPyAxIDogMCk7XG4gICAgY29uc3QgcHJvZ3Jlc3MgPSBNYXRoLm1heCgwLCBNYXRoLm1pbigxLCByYXdQcm9ncmVzcykpO1xuICAgIC8vIFNtb290aCBzbmFwcHkgc2luZ2xlLXNpZGUgcmV0cmFjdGlvbiBpbnRvIHRoZSBhcnJvdy1pbmRpY2F0ZWQgaG91c2luZyBwb2RcbiAgICBjb25zdCBlYXNlID0gMSAtIE1hdGgucG93KDEgLSBwcm9ncmVzcywgMyk7XG5cbiAgICBjb25zdCBpc0hpbnQgPSB0aGlzLmlzUGluSW5UYXJnZXRHcm91cChnLCB0aGlzLmhpbnRQaW5JZCkgJiYgIWlzT3BlblN0YXRlO1xuICAgIGNvbnN0IGlzSG92ZXIgPSB0aGlzLmlzUGluSW5UYXJnZXRHcm91cChnLCB0aGlzLmhvdmVyZWRQaW5JZCkgJiYgIWlzT3BlblN0YXRlO1xuICAgIGNvbnN0IGZsYXNoQW10ID0gTWF0aC5tYXgoMCwgTWF0aC5taW4oMSwgKHRoaXMucGluRmxhc2hUaW1lcltnLnBpbklkXSA/PyAwKSAvIDAuNjUpKTtcbiAgICBjb25zdCBsaW5rU3R5bGUgPSBnLmxpbmtTdHlsZTtcbiAgICBjb25zdCBpc0xpbmtlZCA9IEJvb2xlYW4obGlua1N0eWxlKTtcbiAgICBjb25zdCBsYW1wT3BlbiA9IGlzT3BlblN0YXRlIHx8IHByb2dyZXNzID49IDAuMzU7XG5cbiAgICBjb25zdCBoYWxmSW5uZXIgPSBnLmlubmVyVyAqIDAuNTtcbiAgICBjb25zdCBtaW5YID0gLWhhbGZJbm5lciAtIGcubGVmdFBvZFc7XG4gICAgY29uc3QgbWF4WCA9IGhhbGZJbm5lciArIGcucmlnaHRQb2RXO1xuICAgIGNvbnN0IGhhbGZQbGF0ZUggPSBnLnBsYXRlSCAqIDAuNTtcbiAgICBjb25zdCBoYWxmRnJhbWVIID0gZy5mcmFtZUggKiAwLjU7XG4gICAgY29uc3QgcmFpbEggPSAzLjY7XG5cbiAgICBjdHguc2F2ZSgpO1xuICAgIGN0eC50cmFuc2xhdGUoZy5jeCwgZy5jeSk7XG4gICAgY3R4LnJvdGF0ZShnLmFuZ2xlKTtcblxuICAgIC8vIDEuIEdyb3VwLXdpZGUgSGludCAvIFRhcCBGbGFzaCAvIEhvdmVyIC8gTGlua2VkIGFtYmllbnQgYXVyYVxuICAgIGlmIChpc0hpbnQgfHwgZmxhc2hBbXQgPiAwLjA1KSB7XG4gICAgICBjb25zdCBwdWxzZSA9IGlzSGludCA/IDAuNSArIDAuNSAqIE1hdGguc2luKHRoaXMudGltZSAqIDcuNSkgOiBmbGFzaEFtdDtcbiAgICAgIGNvbnN0IGF1cmFDb2xvciA9IGxpbmtTdHlsZSA/IGxpbmtTdHlsZS5jb2xvciA6ICcjNGVmZmJlJztcbiAgICAgIGNvbnN0IGF1cmFTdHJva2UgPSBsaW5rU3R5bGUgPyBsaW5rU3R5bGUucmltIDogJyNiNWZmZTUnO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IGF1cmFDb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gMTYgKyBwdWxzZSAqIDE0O1xuICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC4yOCArIHB1bHNlICogMC4zNDtcbiAgICAgIGN0eC5maWxsU3R5bGUgPSBhdXJhQ29sb3I7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIG1pblggLSA0LCAtaGFsZkZyYW1lSCAtIDQsIGcudG90YWxXICsgOCwgZy5mcmFtZUggKyA4LCA3KTtcbiAgICAgIGN0eC5maWxsKCk7XG5cbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzggKyBwdWxzZSAqIDAuMjI7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBhdXJhU3Ryb2tlO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuNjtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfSBlbHNlIGlmIChpc0hvdmVyKSB7XG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gbGlua1N0eWxlID8gbGlua1N0eWxlLmNvbG9yIDogJyNkMmU0ZjUnO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAxMjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGxpbmtTdHlsZSA/IGxpbmtTdHlsZS5nbG93IDogJ3JnYmEoMjIwLCAyMzYsIDI1MCwgMC44NSknO1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDIuMjtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgbWluWCAtIDIuNSwgLWhhbGZGcmFtZUggLSAyLjUsIGcudG90YWxXICsgNSwgZy5mcmFtZUggKyA1LCA2KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfSBlbHNlIGlmIChsaW5rU3R5bGUpIHtcbiAgICAgIC8vIFN1YnRsZSBhbHdheXMtb24gY29sb3JlZCBoYWxvIHNvIGxpbmtlZCBzaHV0dGVycyBzdGFuZCBvdXQgY2xlYXJseSBldmVuIG9uIG1vYmlsZVxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IGxpbmtTdHlsZS5jb2xvcjtcbiAgICAgIGN0eC5zaGFkb3dCbHVyID0gaXNPcGVuU3RhdGUgPyA2IDogMTA7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBsaW5rU3R5bGUuY29sb3I7XG4gICAgICBjdHguZ2xvYmFsQWxwaGEgPSBpc09wZW5TdGF0ZSA/IDAuNDUgOiAwLjY1O1xuICAgICAgY3R4LmxpbmVXaWR0aCA9IDEuODtcbiAgICAgIHRoaXMucm91bmRSZWN0KGN0eCwgbWluWCAtIDEuNSwgLWhhbGZGcmFtZUggLSAxLjUsIGcudG90YWxXICsgMywgZy5mcmFtZUggKyAzLCA1KTtcbiAgICAgIGN0eC5zdHJva2UoKTtcbiAgICAgIGN0eC5yZXN0b3JlKCk7XG4gICAgfVxuXG4gICAgLy8gMi4gR3JvdW5kZWQgZHJvcCBzaGFkb3cgKHVuZGVyIHNpZGUgaG91c2luZ3MgYWx3YXlzLCBhbmQgdW5kZXIgY2xvc2VkIGRvb3IgcGxhdGUpXG4gICAgY3R4LnNhdmUoKTtcbiAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMCwgMCwgMCwgMC41NSknO1xuICAgIHRoaXMucm91bmRSZWN0KGN0eCwgbWluWCwgLWhhbGZGcmFtZUggKyAyLjUsIGcubGVmdFBvZFcsIGcuZnJhbWVILCAzLjUpO1xuICAgIGN0eC5maWxsKCk7XG4gICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBoYWxmSW5uZXIsIC1oYWxmRnJhbWVIICsgMi41LCBnLnJpZ2h0UG9kVywgZy5mcmFtZUgsIDMuNSk7XG4gICAgY3R4LmZpbGwoKTtcbiAgICBpZiAoZWFzZSA8IDAuOTgpIHtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDEgLSBlYXNlO1xuICAgICAgY3R4LmZpbGxSZWN0KC1oYWxmSW5uZXIsIC1oYWxmUGxhdGVIICsgMi41LCBnLmlubmVyVywgZy5wbGF0ZUgpO1xuICAgIH1cbiAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgLy8gMy4gU2luZ2xlLXNsaWRpbmcgKFx1NzI0N1x1OTU4Qlx1MzA0RCkgYXJtb3IgZG9vciBwbGF0ZSB3aXRoIE9ORSBib2xkIGRpcmVjdGlvbmFsIGFycm93XG4gICAgaWYgKGVhc2UgPCAwLjk5NSkge1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5yZWN0KC1oYWxmSW5uZXIsIC1oYWxmUGxhdGVILCBnLmlubmVyVywgZy5wbGF0ZUgpO1xuICAgICAgY3R4LmNsaXAoKTtcblxuICAgICAgY29uc3Qgc2xpZGVPZmZzZXQgPSBnLnNsaWRlRGlyICogZWFzZSAqIChnLmlubmVyVyArIDIpO1xuICAgICAgY29uc3QgZG9vclggPSAtaGFsZklubmVyICsgc2xpZGVPZmZzZXQ7XG5cbiAgICAgIC8vIEJydXNoZWQgbWV0YWxsaWMgc3RlZWwvc2lsdmVyIGRvb3IgcGxhdGVcbiAgICAgIGNvbnN0IGdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgLWhhbGZQbGF0ZUgsIDAsIGhhbGZQbGF0ZUgpO1xuICAgICAgZ3JhZC5hZGRDb2xvclN0b3AoMCwgJyNmM2Y4ZmMnKTtcbiAgICAgIGdyYWQuYWRkQ29sb3JTdG9wKDAuMjgsICcjY2JkN2UzJyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgwLjcsICcjOTNhNGI0Jyk7XG4gICAgICBncmFkLmFkZENvbG9yU3RvcCgxLCAnIzY4Nzg4NycpO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGdyYWQ7XG4gICAgICBjdHguZmlsbFJlY3QoZG9vclgsIC1oYWxmUGxhdGVILCBnLmlubmVyVywgZy5wbGF0ZUgpO1xuXG4gICAgICAvLyBUb3Agc3BlY3VsYXIgZWRnZSAmIGJvdHRvbSBkYXJrIGJldmVsXG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMjU1LCAyNTUsIDI1NSwgMC43OCknO1xuICAgICAgY3R4LmZpbGxSZWN0KGRvb3JYLCAtaGFsZlBsYXRlSCwgZy5pbm5lclcsIDEuNik7XG4gICAgICBjdHguZmlsbFN0eWxlID0gJ3JnYmEoMTYsIDI0LCAzMiwgMC42KSc7XG4gICAgICBjdHguZmlsbFJlY3QoZG9vclgsIGhhbGZQbGF0ZUggLSAxLjgsIGcuaW5uZXJXLCAxLjgpO1xuXG4gICAgICAvLyBWZXJ0aWNhbCBtZWNoYW5pY2FsIGdyaXAgcmlicyBuZWFyIHRyYWlsaW5nIGVkZ2VcbiAgICAgIGNvbnN0IHRyYWlsWCA9IGcuc2xpZGVEaXIgPT09IDEgPyBkb29yWCArIDQgOiBkb29yWCArIGcuaW5uZXJXIC0gNDtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9ICdyZ2JhKDI2LCAzOCwgNTAsIDAuNDIpJztcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjI7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKHRyYWlsWCwgLWhhbGZQbGF0ZUggKyAzKTtcbiAgICAgIGN0eC5saW5lVG8odHJhaWxYLCBoYWxmUGxhdGVIIC0gMyk7XG4gICAgICBjdHguc3Ryb2tlKCk7XG5cbiAgICAgIC8vIE9ORSBib2xkIGRpcmVjdGlvbmFsIGFycm93IHBvaW50aW5nIHRvd2FyZCB0aGUgcmV0cmFjdGlvbiBmcmFtZSBzaWRlXG4gICAgICBjb25zdCBhcnJvd0N4ID0gZG9vclggKyBnLmlubmVyVyAqIDAuNTtcbiAgICAgIGNvbnN0IGRpciA9IGcuc2xpZGVEaXI7XG4gICAgICBjb25zdCBoYWxmTGVuID0gTWF0aC5taW4oMTIuNSwgZy5pbm5lclcgKiAwLjMpO1xuICAgICAgY29uc3QgaGVhZExlbiA9IGhhbGZMZW4gKiAwLjk2O1xuICAgICAgY29uc3QgaGVhZEhhbGZIID0gTWF0aC5taW4oNi40LCBnLnBsYXRlSCAqIDAuMzYpO1xuICAgICAgY29uc3Qgc2hhZnRIYWxmSCA9IE1hdGgubWluKDIuNywgZy5wbGF0ZUggKiAwLjE2KTtcbiAgICAgIGNvbnN0IG5lY2tYID0gYXJyb3dDeCArIGRpciAqIChoYWxmTGVuIC0gaGVhZExlbik7XG5cbiAgICAgIGN0eC5zYXZlKCk7XG4gICAgICBjdHguYmVnaW5QYXRoKCk7XG4gICAgICBjdHgubW92ZVRvKGFycm93Q3ggKyBkaXIgKiBoYWxmTGVuLCAwKTsgLy8gYXJyb3cgdGlwXG4gICAgICBjdHgubGluZVRvKG5lY2tYLCAtaGVhZEhhbGZIKTtcbiAgICAgIGN0eC5saW5lVG8obmVja1gsIC1zaGFmdEhhbGZIKTtcbiAgICAgIGN0eC5saW5lVG8oYXJyb3dDeCAtIGRpciAqIGhhbGZMZW4sIC1zaGFmdEhhbGZIKTtcbiAgICAgIGN0eC5saW5lVG8oYXJyb3dDeCAtIGRpciAqIGhhbGZMZW4sIHNoYWZ0SGFsZkgpO1xuICAgICAgY3R4LmxpbmVUbyhuZWNrWCwgc2hhZnRIYWxmSCk7XG4gICAgICBjdHgubGluZVRvKG5lY2tYLCBoZWFkSGFsZkgpO1xuICAgICAgY3R4LmNsb3NlUGF0aCgpO1xuXG4gICAgICBjdHguZmlsbFN0eWxlID0gJyMxMTFiMjQnO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5saW5lV2lkdGggPSAxLjE1O1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gJ3JnYmEoMjQ4LCAyNTIsIDI1NSwgMC45KSc7XG4gICAgICBjdHguc3Ryb2tlKCk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuXG4gICAgICAvLyBMdW1pbm91cyB3YXNoIGFjcm9zcyBkb29yIHdoZW4gaGludGVkIG9yIHRhcHBlZFxuICAgICAgaWYgKGlzSGludCB8fCBmbGFzaEFtdCA+IDAuMDUpIHtcbiAgICAgICAgY29uc3QgcHVsc2UgPSBpc0hpbnQgPyAwLjUgKyAwLjUgKiBNYXRoLnNpbih0aGlzLnRpbWUgKiA3LjUpIDogZmxhc2hBbXQ7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBsaW5rU3R5bGUgPyBsaW5rU3R5bGUuZ2xvdyA6ICcjODhmZmQ2JztcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC4yMiArIHB1bHNlICogMC4yNjtcbiAgICAgICAgY3R4LmZpbGxSZWN0KGRvb3JYLCAtaGFsZlBsYXRlSCwgZy5pbm5lclcsIGcucGxhdGVIKTtcbiAgICAgIH1cblxuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICAvLyA0LiBPdXRlciBGcmFtZSAoQUxXQVlTIHJlbWFpbnMgdmlzaWJsZSBhZnRlciBvcGVuaW5nISBDb2xvcmVkIGZvciBsaW5rZWQsIFNpbHZlciBmb3Igc29sbylcbiAgICBjb25zdCBmcmFtZVN0cm9rZSA9IGxpbmtTdHlsZVxuICAgICAgPyBpc0hpbnQgfHwgZmxhc2hBbXQgPiAwLjA1XG4gICAgICAgID8gbGlua1N0eWxlLnJpbVxuICAgICAgICA6IGxpbmtTdHlsZS5jb2xvclxuICAgICAgOiBpc0hpbnRcbiAgICAgICAgPyAnIzljZmZkOCdcbiAgICAgICAgOiBpc0hvdmVyXG4gICAgICAgICAgPyAnI2VlZjZmZidcbiAgICAgICAgICA6ICcjYzhkNmUzJztcblxuICAgIC8vIDRhLiBUb3AgYW5kIGJvdHRvbSB0cmFjayByYWlsc1xuICAgIGNvbnN0IGRyYXdSYWlsID0gKHJ5OiBudW1iZXIpOiB2b2lkID0+IHtcbiAgICAgIGlmIChsaW5rU3R5bGUpIHtcbiAgICAgICAgY29uc3QgckdyYWQgPSBjdHguY3JlYXRlTGluZWFyR3JhZGllbnQoMCwgcnksIDAsIHJ5ICsgcmFpbEgpO1xuICAgICAgICByR3JhZC5hZGRDb2xvclN0b3AoMCwgbGlua1N0eWxlLmNvbG9yKTtcbiAgICAgICAgckdyYWQuYWRkQ29sb3JTdG9wKDAuNTUsIGxpbmtTdHlsZS5mcmFtZVRpbnQpO1xuICAgICAgICByR3JhZC5hZGRDb2xvclN0b3AoMSwgJyMxNDE4MWUnKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHJHcmFkO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gTWV0YWxsaWMgc2lsdmVyIHJhaWwgZm9yIHNvbG8gc2h1dHRlclxuICAgICAgICBjb25zdCByR3JhZCA9IGN0eC5jcmVhdGVMaW5lYXJHcmFkaWVudCgwLCByeSwgMCwgcnkgKyByYWlsSCk7XG4gICAgICAgIHJHcmFkLmFkZENvbG9yU3RvcCgwLCAnI2RkZTdmMCcpO1xuICAgICAgICByR3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzlhYWFiOScpO1xuICAgICAgICByR3JhZC5hZGRDb2xvclN0b3AoMSwgJyM1ODY3NzYnKTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IHJHcmFkO1xuICAgICAgfVxuICAgICAgY3R4LmZpbGxSZWN0KC1oYWxmSW5uZXIgLSAxLCByeSwgZy5pbm5lclcgKyAyLCByYWlsSCk7XG4gICAgICBjdHguc3Ryb2tlU3R5bGUgPSBsaW5rU3R5bGUgPyBsaW5rU3R5bGUuY29sb3IgOiAnIzNjNDk1Nic7XG4gICAgICBjdHgubGluZVdpZHRoID0gbGlua1N0eWxlID8gMS4xIDogMC44NTtcbiAgICAgIGN0eC5zdHJva2VSZWN0KC1oYWxmSW5uZXIgLSAxLCByeSwgZy5pbm5lclcgKyAyLCByYWlsSCk7XG5cbiAgICAgIGlmIChsaW5rU3R5bGUpIHtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGxpbmtTdHlsZS5nbG93O1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSBpc09wZW5TdGF0ZSA/IDAuNzIgOiAwLjkyO1xuICAgICAgICBjdHguZmlsbFJlY3QoLWhhbGZJbm5lciArIDEsIHJ5ICsgMC44LCBnLmlubmVyVyAtIDIsIDEuMyk7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDE7XG4gICAgICB9XG4gICAgfTtcbiAgICBkcmF3UmFpbCgtaGFsZkZyYW1lSCk7XG4gICAgZHJhd1JhaWwoaGFsZkZyYW1lSCAtIHJhaWxIKTtcblxuICAgIC8vIDRiLiBMZWZ0ICYgcmlnaHQgZnJhbWUgaG91c2luZ3MgKHdpZGVyIHN0b3JhZ2UgcG9kIG9uIHNsaWRlRGlyIHNpZGUsIHNsZWVrIHN0b3AgcG9kIG9uIG9wcG9zaXRlIHNpZGUpXG4gICAgY29uc3QgZHJhd0hvdXNpbmdQb2QgPSAocHg6IG51bWJlciwgcG9kVzogbnVtYmVyLCBpc0xlZnQ6IGJvb2xlYW4pOiB2b2lkID0+IHtcbiAgICAgIGNvbnN0IGlzU3RvcmFnZVNpZGUgPSAoaXNMZWZ0ICYmIGcuc2xpZGVEaXIgPT09IC0xKSB8fCAoIWlzTGVmdCAmJiBnLnNsaWRlRGlyID09PSAxKTtcbiAgICAgIGNvbnN0IHBHcmFkID0gY3R4LmNyZWF0ZUxpbmVhckdyYWRpZW50KHB4LCAtaGFsZkZyYW1lSCwgcHggKyBwb2RXLCBoYWxmRnJhbWVIKTtcbiAgICAgIGlmIChsaW5rU3R5bGUpIHtcbiAgICAgICAgcEdyYWQuYWRkQ29sb3JTdG9wKDAsIGxpbmtTdHlsZS5mcmFtZVRpbnQpO1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMC41LCAnIzI2MmIzMycpO1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMSwgJyMxNTE5MWYnKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIC8vIE1ldGFsbGljIHNpbHZlciBob3VzaW5nIGZvciBzb2xvIHNodXR0ZXJcbiAgICAgICAgcEdyYWQuYWRkQ29sb3JTdG9wKDAsICcjZGNlNWVmJyk7XG4gICAgICAgIHBHcmFkLmFkZENvbG9yU3RvcCgwLjQ1LCAnIzlhYWFiOScpO1xuICAgICAgICBwR3JhZC5hZGRDb2xvclN0b3AoMSwgJyM1ZDZkN2MnKTtcbiAgICAgIH1cblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IHBHcmFkO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gZnJhbWVTdHJva2U7XG4gICAgICBjdHgubGluZVdpZHRoID0gaXNMaW5rZWQgPyAyLjIgOiBpc0hpbnQgPyAxLjkgOiAxLjU7XG4gICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIHB4LCAtaGFsZkZyYW1lSCwgcG9kVywgZy5mcmFtZUgsIDMuMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICAvLyBJbm5lciBlZGdlIGRldGFpbDogZGVlcCByZWNlc3NlZCBzdG9yYWdlIHNsb3Qgb24gcmV0cmFjdGlvbiBzaWRlLCBzb2xpZCBzdG9wIGJ1bXBlciBvbiBvcHBvc2l0ZSBzaWRlXG4gICAgICBjb25zdCBpbm5lckVkZ2VYID0gaXNMZWZ0ID8gcHggKyBwb2RXIC0gMi42IDogcHg7XG4gICAgICBpZiAoaXNTdG9yYWdlU2lkZSkge1xuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMwOTBlMTMnO1xuICAgICAgICBjdHguZmlsbFJlY3QoaW5uZXJFZGdlWCwgLWhhbGZQbGF0ZUggKyAwLjUsIDIuNiwgZy5wbGF0ZUggLSAxKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBsaW5rU3R5bGUgPyBsaW5rU3R5bGUuY29sb3IgOiAnI2VlZjVmYyc7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzU7XG4gICAgICAgIGN0eC5maWxsUmVjdChpc0xlZnQgPyBweCArIHBvZFcgLSAyIDogcHggKyAwLjUsIC1oYWxmUGxhdGVIICsgMiwgMS41LCBnLnBsYXRlSCAtIDQpO1xuICAgICAgICBjdHguZ2xvYmFsQWxwaGEgPSAxO1xuICAgICAgfVxuXG4gICAgICAvLyA1LiBPcGVuL0Nsb3NlZCBTdGF0dXMgTGFtcCBPTkxZIG9uIHRoZSBzdG9yYWdlIHBvZCwgc3R5bGVkIHRvIE5FVkVSIGNsYXNoIHdpdGggUmVkL1llbGxvdyBsaW5rIGNvbG9yczpcbiAgICAgIC8vICAgIENsb3NlZCA9IGNvb2wgbXV0ZWQgc2xhdGUtZ3JheSAob2ZmKSwgT3BlbiA9IGNyaXNwIGVtZXJhbGQtY3lhbiAocG93ZXJlZC9vcGVuKVxuICAgICAgaWYgKGlzU3RvcmFnZVNpZGUpIHtcbiAgICAgICAgY29uc3QgbGFtcFcgPSBNYXRoLm1heCgzLjYsIHBvZFcgKiAwLjM0KTtcbiAgICAgICAgY29uc3QgbGFtcEggPSBNYXRoLm1heCg3LjUsIGcuZnJhbWVIICogMC40Mik7XG4gICAgICAgIGNvbnN0IGx4ID0gcHggKyAocG9kVyAtIGxhbXBXKSAqIDAuNSArIChpc0xlZnQgPyAtMC42IDogMC42KTtcbiAgICAgICAgY29uc3QgbHkgPSAtbGFtcEggKiAwLjU7XG5cbiAgICAgICAgLy8gRGFyayByZWNlc3NlZCBiZXplbFxuICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMwYTBmMTQnO1xuICAgICAgICB0aGlzLnJvdW5kUmVjdChjdHgsIGx4IC0gMSwgbHkgLSAxLCBsYW1wVyArIDIsIGxhbXBIICsgMiwgMS44KTtcbiAgICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgICBjdHguc2F2ZSgpO1xuICAgICAgICBpZiAobGFtcE9wZW4pIHtcbiAgICAgICAgICBjdHguZmlsbFN0eWxlID0gJyMyZWYyYjgnO1xuICAgICAgICAgIGN0eC5zaGFkb3dDb2xvciA9ICcjMWNlNmE4JztcbiAgICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDg7XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY3R4LmZpbGxTdHlsZSA9ICcjNDc1OTY4JztcbiAgICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgICAgIH1cbiAgICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCBseCwgbHksIGxhbXBXLCBsYW1wSCwgMS4zKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcblxuICAgICAgICAvLyBTdWJ0bGUgaW5uZXIgY29yZVxuICAgICAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgICAgIGN0eC5maWxsU3R5bGUgPSBsYW1wT3BlbiA/ICcjZGNmZmY0JyA6ICcjN2I5MmEzJztcbiAgICAgICAgY3R4LmZpbGxSZWN0KGx4ICsgbGFtcFcgKiAwLjI4LCBseSArIGxhbXBIICogMC4yMiwgbGFtcFcgKiAwLjQ0LCBsYW1wSCAqIDAuNTYpO1xuICAgICAgICBjdHgucmVzdG9yZSgpO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgLy8gVGlueSBtZXRhbGxpYyByaXZldHMgb24gdGhlIHN0b3AgcG9kXG4gICAgICAgIGNvbnN0IHJpdmV0WCA9IHB4ICsgcG9kVyAqIDAuNTtcbiAgICAgICAgY3R4LmZpbGxTdHlsZSA9IGxpbmtTdHlsZSA/IGxpbmtTdHlsZS5yaW0gOiAnI2VlZjZmZic7XG4gICAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IDAuNzU7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhyaXZldFgsIC1oYWxmRnJhbWVIICsgNCwgMS4xNSwgMCwgTWF0aC5QSSAqIDIpO1xuICAgICAgICBjdHguYXJjKHJpdmV0WCwgaGFsZkZyYW1lSCAtIDQsIDEuMTUsIDAsIE1hdGguUEkgKiAyKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMTtcbiAgICAgIH1cbiAgICB9O1xuXG4gICAgZHJhd0hvdXNpbmdQb2QobWluWCwgZy5sZWZ0UG9kVywgdHJ1ZSk7XG4gICAgZHJhd0hvdXNpbmdQb2QoaGFsZklubmVyLCBnLnJpZ2h0UG9kVywgZmFsc2UpO1xuXG4gICAgLy8gNi4gVXByaWdodCBMaW5rZWQgR3JvdXAgTGV0dGVyIEJhZGdlIChBLCBCLCAuLi4pIFx1MjAxNCB2aXNpYmxlIEJPVEggYmVmb3JlIEFORCBhZnRlciBvcGVuaW5nIVxuICAgIGlmIChsaW5rU3R5bGUpIHtcbiAgICAgIGNvbnN0IGJhZGdlTG9jYWxYID0gMDtcbiAgICAgIGNvbnN0IGJhZGdlTG9jYWxZID0gLWhhbGZGcmFtZUggLSA0LjU7XG4gICAgICBjb25zdCBiYWRnZVIgPSB0aGlzLmJvYXJkLncgPCAzMzAgPyA5LjUgOiAxMC41O1xuXG4gICAgICBjdHguc2F2ZSgpO1xuICAgICAgY3R4LnRyYW5zbGF0ZShiYWRnZUxvY2FsWCwgYmFkZ2VMb2NhbFkpO1xuICAgICAgLy8gS2VlcCBiYWRnZSBsZXR0ZXIgc3RyaWN0bHkgdXByaWdodCBldmVuIG9uIGFuZ2xlZC9kaWFnb25hbCBzaHV0dGVyc1xuICAgICAgY3R4LnJvdGF0ZSgtZy5hbmdsZSk7XG5cbiAgICAgIC8vIEJhZGdlIGRyb3Agc2hhZG93IC8gYWN0aXZlIGdsb3dcbiAgICAgIGN0eC5zaGFkb3dDb2xvciA9IGlzSGludCB8fCBmbGFzaEFtdCA+IDAuMDUgPyBsaW5rU3R5bGUucmltIDogJ3JnYmEoMCwgMCwgMCwgMC43NSknO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSBpc0hpbnQgfHwgZmxhc2hBbXQgPiAwLjA1ID8gMTIgOiA1O1xuICAgICAgY3R4LnNoYWRvd09mZnNldFkgPSBpc0hpbnQgfHwgZmxhc2hBbXQgPiAwLjA1ID8gMCA6IDEuNTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGxpbmtTdHlsZS5jb2xvcjtcbiAgICAgIGN0eC5zdHJva2VTdHlsZSA9IGxpbmtTdHlsZS5yaW07XG4gICAgICBjdHgubGluZVdpZHRoID0gaXNIaW50IHx8IGZsYXNoQW10ID4gMC4wNSA/IDIuNCA6IDEuOTtcbiAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgIGN0eC5hcmMoMCwgMCwgYmFkZ2VSLCAwLCBNYXRoLlBJICogMik7XG4gICAgICBjdHguZmlsbCgpO1xuICAgICAgY3R4LnN0cm9rZSgpO1xuXG4gICAgICBjdHguc2hhZG93Qmx1ciA9IDA7XG4gICAgICBjdHguc2hhZG93T2Zmc2V0WSA9IDA7XG4gICAgICBjdHguZmlsbFN0eWxlID0gbGlua1N0eWxlLmJhZGdlVGV4dDtcbiAgICAgIGN0eC5mb250ID0gYDgwMCAke3RoaXMuYm9hcmQudyA8IDMzMCA/IDEyIDogMTN9cHggU3BhY2VNb25vVmF1bHQsIFwiSGlyYWdpbm8gS2FrdSBHb3RoaWMgUHJvTlwiLCBzYW5zLXNlcmlmYDtcbiAgICAgIGN0eC50ZXh0QWxpZ24gPSAnY2VudGVyJztcbiAgICAgIGN0eC50ZXh0QmFzZWxpbmUgPSAnbWlkZGxlJztcbiAgICAgIGN0eC5maWxsVGV4dChsaW5rU3R5bGUubGFiZWwsIDAsIDAuNSk7XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cblxuICAgIC8vIDcuIFNtYWxsIFVwcmlnaHQgU2h1dHRlciBOdW1iZXIgQmFkZ2UgKDEuLjksIDApIGZvciBrZXlib2FyZCBzaG9ydGN1dCAmIGNsZWFyIHJlZmVyZW5jZVxuICAgIC8vIFBsYWNlZCBvbiB0aGUgb3Bwb3NpdGUgZWRnZSAoK2hhbGZGcmFtZUggKyA1KSBmcm9tIHRoZSBsaW5rZWQgQS9CIGJhZGdlICgtaGFsZkZyYW1lSCAtIDQuNSkgc28gdGhleSBORVZFUiBvdmVybGFwIVxuICAgIGlmIChnLmtleU51bWJlciA+IDApIHtcbiAgICAgIGNvbnN0IG51bUxhYmVsID0gZy5rZXlOdW1iZXIgPT09IDEwID8gJzAnIDogU3RyaW5nKGcua2V5TnVtYmVyKTtcbiAgICAgIGNvbnN0IGtleVNpemUgPSB0aGlzLmJvYXJkLncgPCAzMzAgPyAxNSA6IDE2O1xuICAgICAgY29uc3Qga2V5SGFsZiA9IGtleVNpemUgKiAwLjU7XG4gICAgICBjb25zdCBudW1Mb2NhbFggPSAwO1xuICAgICAgY29uc3QgbnVtTG9jYWxZID0gaGFsZkZyYW1lSCArIDUuNTtcblxuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC50cmFuc2xhdGUobnVtTG9jYWxYLCBudW1Mb2NhbFkpO1xuICAgICAgY3R4LnJvdGF0ZSgtZy5hbmdsZSk7XG4gICAgICBpZiAoaXNPcGVuU3RhdGUpIHtcbiAgICAgICAgY3R4Lmdsb2JhbEFscGhhID0gMC40NTtcbiAgICAgIH1cblxuICAgICAgY3R4LnNoYWRvd0NvbG9yID0gaXNIaW50ID8gJyM0ZWZmYmUnIDogJ3JnYmEoMCwgMCwgMCwgMC43MiknO1xuICAgICAgY3R4LnNoYWRvd0JsdXIgPSBpc0hpbnQgPyA4IDogMy41O1xuICAgICAgY3R4LnNoYWRvd09mZnNldFkgPSBpc0hpbnQgPyAwIDogMTtcblxuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzT3BlblN0YXRlID8gJyMwZTI0MWQnIDogJyMwODFlMTcnO1xuICAgICAgY3R4LnN0cm9rZVN0eWxlID0gaXNIaW50ID8gJyM4ZWZmZDgnIDogaXNPcGVuU3RhdGUgPyAnIzViN2E2ZicgOiAnI2YzZDc4YSc7XG4gICAgICBjdHgubGluZVdpZHRoID0gaXNIaW50ID8gMS44IDogMS40O1xuICAgICAgdGhpcy5yb3VuZFJlY3QoY3R4LCAta2V5SGFsZiwgLWtleUhhbGYsIGtleVNpemUsIGtleVNpemUsIDQpO1xuICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIGN0eC5zdHJva2UoKTtcblxuICAgICAgY3R4LnNoYWRvd0JsdXIgPSAwO1xuICAgICAgY3R4LnNoYWRvd09mZnNldFkgPSAwO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IGlzT3BlblN0YXRlID8gJyM5YWI3YWQnIDogJyNmZmY1ZDEnO1xuICAgICAgY3R4LmZvbnQgPSBgNzAwICR7dGhpcy5ib2FyZC53IDwgMzMwID8gMTAgOiAxMX1weCBTcGFjZU1vbm9WYXVsdCwgdWktbW9ub3NwYWNlLCBtb25vc3BhY2VgO1xuICAgICAgY3R4LnRleHRBbGlnbiA9ICdjZW50ZXInO1xuICAgICAgY3R4LnRleHRCYXNlbGluZSA9ICdtaWRkbGUnO1xuICAgICAgY3R4LmZpbGxUZXh0KG51bUxhYmVsLCAwLCAwLjUpO1xuICAgICAgY3R4LnJlc3RvcmUoKTtcbiAgICB9XG5cbiAgICBjdHgucmVzdG9yZSgpO1xuICB9XG5cbiAgcHJpdmF0ZSBkcmF3UGFydGljbGVzKGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJEKTogdm9pZCB7XG4gICAgZm9yIChjb25zdCBwIG9mIHRoaXMucGFydGljbGVzKSB7XG4gICAgICBjb25zdCBhbHBoYSA9IE1hdGgubWF4KDAsIDEgLSBwLmxpZmUgLyBwLm1heExpZmUpO1xuICAgICAgY3R4LnNhdmUoKTtcbiAgICAgIGN0eC5nbG9iYWxBbHBoYSA9IGFscGhhO1xuICAgICAgY3R4LmZpbGxTdHlsZSA9IHAuY29sb3I7XG4gICAgICBpZiAocC5raW5kID09PSAnZ2xpdGNoJykge1xuICAgICAgICAvLyBEaWdpdGFsIHBpeGVsL2dsaXRjaCByZWN0YW5nbGVcbiAgICAgICAgY3R4LmZpbGxSZWN0KHAueCAtIHAuciAqIDAuNywgcC55IC0gcC5yICogMC41LCBwLnIgKiAxLjQsIHAucik7XG4gICAgICB9IGVsc2UgaWYgKHAua2luZCA9PT0gJ3NwYXJrbGUnKSB7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY29uc3QgciA9IHAucjtcbiAgICAgICAgY3R4Lm1vdmVUbyhwLngsIHAueSAtIHIpO1xuICAgICAgICBjdHgubGluZVRvKHAueCArIHIgKiAwLjM1LCBwLnkgLSByICogMC4zNSk7XG4gICAgICAgIGN0eC5saW5lVG8ocC54ICsgciwgcC55KTtcbiAgICAgICAgY3R4LmxpbmVUbyhwLnggKyByICogMC4zNSwgcC55ICsgciAqIDAuMzUpO1xuICAgICAgICBjdHgubGluZVRvKHAueCwgcC55ICsgcik7XG4gICAgICAgIGN0eC5saW5lVG8ocC54IC0gciAqIDAuMzUsIHAueSArIHIgKiAwLjM1KTtcbiAgICAgICAgY3R4LmxpbmVUbyhwLnggLSByLCBwLnkpO1xuICAgICAgICBjdHgubGluZVRvKHAueCAtIHIgKiAwLjM1LCBwLnkgLSByICogMC4zNSk7XG4gICAgICAgIGN0eC5jbG9zZVBhdGgoKTtcbiAgICAgICAgY3R4LmZpbGwoKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICAgICAgY3R4LmFyYyhwLngsIHAueSwgcC5yLCAwLCBNYXRoLlBJICogMik7XG4gICAgICAgIGN0eC5maWxsKCk7XG4gICAgICB9XG4gICAgICBjdHgucmVzdG9yZSgpO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgcm91bmRSZWN0KFxuICAgIGN0eDogQ2FudmFzUmVuZGVyaW5nQ29udGV4dDJELFxuICAgIHg6IG51bWJlcixcbiAgICB5OiBudW1iZXIsXG4gICAgdzogbnVtYmVyLFxuICAgIGg6IG51bWJlcixcbiAgICByOiBudW1iZXIsXG4gICk6IHZvaWQge1xuICAgIGN0eC5iZWdpblBhdGgoKTtcbiAgICBjdHgubW92ZVRvKHggKyByLCB5KTtcbiAgICBjdHgubGluZVRvKHggKyB3IC0gciwgeSk7XG4gICAgY3R4LnF1YWRyYXRpY0N1cnZlVG8oeCArIHcsIHksIHggKyB3LCB5ICsgcik7XG4gICAgY3R4LmxpbmVUbyh4ICsgdywgeSArIGggLSByKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4ICsgdywgeSArIGgsIHggKyB3IC0gciwgeSArIGgpO1xuICAgIGN0eC5saW5lVG8oeCArIHIsIHkgKyBoKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4LCB5ICsgaCwgeCwgeSArIGggLSByKTtcbiAgICBjdHgubGluZVRvKHgsIHkgKyByKTtcbiAgICBjdHgucXVhZHJhdGljQ3VydmVUbyh4LCB5LCB4ICsgciwgeSk7XG4gICAgY3R4LmNsb3NlUGF0aCgpO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgbG9hZFN0YXRlLCBzYXZlU3RhdGUgfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcbmltcG9ydCB7IFZhdWx0QXVkaW8gfSBmcm9tICcuL2F1ZGlvJztcbmltcG9ydCB7IGV2YWx1YXRlQmxvY2tlckZvclB1enpsZSB9IGZyb20gJy4vYmxvY2tlcic7XG5pbXBvcnQge1xuICB0eXBlIEVuZGxlc3NTdXNwZW5kU2F2ZSxcbiAgRU5ETEVTU19TQVZFX1ZFUlNJT04sXG4gIGh5ZHJhdGVQdXp6bGVTdGF0ZUZyb21TYXZlLFxuICBsb2FkRW5kbGVzc1N1c3BlbmRTYXZlLFxuICB3cml0ZUVuZGxlc3NTdXNwZW5kU2F2ZSxcbn0gZnJvbSAnLi9lbmRsZXNzU2F2ZSc7XG5pbXBvcnQgeyBnZW5lcmF0ZVB1enpsZSwgcmVzb2x2ZVF1ZXN0aW9uRGlmZmljdWx0eSB9IGZyb20gJy4vZ2VuZXJhdG9yJztcbmltcG9ydCB7IHJlc29sdmVTZWVkSW5wdXQgfSBmcm9tICcuL3BybmcnO1xuaW1wb3J0IHsgVmF1bHRSZW5kZXJlciB9IGZyb20gJy4vcmVuZGVyZXInO1xuaW1wb3J0IHtcbiAgY3JlYXRlSW5pdGlhbFN0YXRlLFxuICBnZXRIaW50UGluLFxuICBnZXRMaW5rZWRQaW5JZHMsXG4gIHNpbXVsYXRlUGluUHVsbCxcbiAgc29sdmVGcm9tU3RhdGUsXG59IGZyb20gJy4vc29sdmVyJztcbmltcG9ydCB0eXBlIHtcbiAgRGlmZmljdWx0eSxcbiAgR2FtZU1vZGUsXG4gIFB1enpsZURlZixcbiAgUHV6emxlU3RhdGUsXG4gIFNhdmVSZWNvcmRzLFxuICBTY3JlZW5TdGF0ZSxcbiAgU3Vic3RhbmNlLFxufSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgREVGQVVMVF9SRUNPUkRTOiBTYXZlUmVjb3JkcyA9IHtcbiAgYmVzdDYwOiAwLFxuICBiZXN0RW5kbGVzczogMCxcbiAgYmVzdFJlbGF4ZWQ6IDAsXG59O1xuXG5jb25zdCBNSURPUklfU1VDQ0VTUyA9ICdcdTMwQURcdTMwREZcdTMwMDFcdTMwNkFcdTMwNEJcdTMwNkFcdTMwNEJcdTMwODRcdTMwOEJcdTMwNThcdTMwODNcdTMwNkFcdTMwNDRcdTMwNEInO1xuY29uc3QgTUlET1JJX0ZBSUwgPSAnXHUzMDRBXHUzMDg0XHUzMDAxXHUzMDgyXHUzMDQ2XHU0RTAwXHU1RUE2XHU4MDAzXHUzMDQ4XHUzMDY2XHUzMDdGXHUzMDg4XHUzMDQ2XHUzMDRCJztcblxuY2xhc3MgTWlkb3JpVmF1bHRHYW1lIHtcbiAgcHJpdmF0ZSBjYW52YXM6IEhUTUxDYW52YXNFbGVtZW50O1xuICBwcml2YXRlIHJlbmRlcmVyOiBWYXVsdFJlbmRlcmVyO1xuICBwcml2YXRlIGF1ZGlvOiBWYXVsdEF1ZGlvO1xuXG4gIC8vIERPTSBlbGVtZW50c1xuICBwcml2YXRlIHRpdGxlT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY291bnRkb3duT3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0T3ZlcmxheTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZmFpbE92ZXJsYXk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGZhaWxEaWFsb2d1ZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjb25maXJtTW9kYWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGNvbmZpcm1Nb2RhbFN1bW1hcnk6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHNhdmVUb2FzdEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBzZWVkSW5wdXQ6IEhUTUxJbnB1dEVsZW1lbnQ7XG4gIHByaXZhdGUgZGlmZlJvdzogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgZW5kbGVzc1Jlc3VtZVBhbmVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bWVRbnVtRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VtZVNjb3JlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VtZVNlZWRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYmVzdDYwRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGJlc3RFbmRsZXNzRWw6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgaHVkTW9kZUxhYmVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRRbnVtOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRTY29yZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVGltZXJQaWxsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRUaW1lcjogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkU2VlZDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgbWlkb3JpRGlhbG9ndWU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJ1bGVCYW5uZXJFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuTXV0ZTogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuUmVzZXQ6IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGJ0bkZpbmlzaDogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYnRuU2F2ZVRpdGxlOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGNvdW50ZG93bk51bTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0VGl0bGU6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdERpYWxvZ3VlOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRTY29yZTogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0QmVzdDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0U2VlZDogSFRNTEVsZW1lbnQ7XG5cbiAgLy8gR2FtZSBzdGF0ZVxuICBwcml2YXRlIHNjcmVlbjogU2NyZWVuU3RhdGUgPSAndGl0bGUnO1xuICBwcml2YXRlIG1vZGU6IEdhbWVNb2RlID0gJ2NoYWxsZW5nZTYwJztcbiAgcHJpdmF0ZSBkaWZmaWN1bHR5OiBEaWZmaWN1bHR5ID0gJ2Vhc3knO1xuICBwcml2YXRlIGFjdGl2ZVNlZWQgPSAnMDAwMDAwMDAnO1xuICBwcml2YXRlIHNjb3JlID0gMDtcbiAgcHJpdmF0ZSBxdWVzdGlvbk51bWJlciA9IDE7XG4gIHByaXZhdGUgdGltZVJlbWFpbmluZyA9IDYwO1xuICBwcml2YXRlIHB1enpsZVRpbWUgPSAwO1xuICBwcml2YXRlIGNvdW50ZG93bkxlZnQgPSAzO1xuICBwcml2YXRlIGxhc3RDb3VudGRvd25JbnQgPSAzO1xuICBwcml2YXRlIHBhdXNlZCA9IGZhbHNlO1xuICBwcml2YXRlIG1vZGFsUGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgcmVjb3JkczogU2F2ZVJlY29yZHMgPSB7IC4uLkRFRkFVTFRfUkVDT1JEUyB9O1xuICBwcml2YXRlIGVuZGxlc3NTYXZlOiBFbmRsZXNzU3VzcGVuZFNhdmUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBlbmRsZXNzU2F2ZUh5ZHJhdGVkID0gZmFsc2U7XG4gIHByaXZhdGUgZW5kbGVzc1NhdmVTZXEgPSAwO1xuICBwcml2YXRlIHNhdmVJblByb2dyZXNzID0gZmFsc2U7XG4gIHByaXZhdGUgZGlhbG9ndWVUZXh0ID0gJ1x1MzA1NVx1MzA2Nlx1MzAwMVx1MzA2OVx1MzA2RVx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA0Qlx1MzA4OVx1OTU4Qlx1MzA1MVx1MzA4Qlx1RkYxRic7XG4gIHByaXZhdGUgZGlhbG9ndWVNb29kOiAnbm9ybWFsJyB8ICdzdWNjZXNzJyB8ICdmYWlsJyA9ICdub3JtYWwnO1xuICBwcml2YXRlIHNhdmVUb2FzdFRpbWVySWQ6IG51bWJlciB8IG51bGwgPSBudWxsO1xuXG4gIHByaXZhdGUgcHV6emxlOiBQdXp6bGVEZWYgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSBwdXp6bGVTdGF0ZTogUHV6emxlU3RhdGUgfCBudWxsID0gbnVsbDtcbiAgcHJpdmF0ZSB0cmFuc2l0aW9uVGltZXIgPSAwO1xuICBwcml2YXRlIHBlbmRpbmdBY3Rpb246ICduZXh0X3B1enpsZScgfCAncmVzZXRfcHV6emxlJyB8ICdibG9ja2VyX2ZhaWwnIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgcGVuZGluZ0Jsb2NrZXJJbXBhY3Q6IHsgeDogbnVtYmVyOyB5OiBudW1iZXIgfSB8IG51bGwgPSBudWxsO1xuICBwcml2YXRlIGxhc3RGcmFtZU1zID0gMDtcblxuICBjb25zdHJ1Y3RvcigpIHtcbiAgICB0aGlzLmNhbnZhcyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdnYW1lLWNhbnZhcycpIGFzIEhUTUxDYW52YXNFbGVtZW50O1xuICAgIHRoaXMucmVuZGVyZXIgPSBuZXcgVmF1bHRSZW5kZXJlcih0aGlzLmNhbnZhcyk7XG4gICAgdGhpcy5hdWRpbyA9IG5ldyBWYXVsdEF1ZGlvKCk7XG5cbiAgICB0aGlzLnRpdGxlT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCd0aXRsZS1vdmVybGF5JykhO1xuICAgIHRoaXMuaHVkT3ZlcmxheSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtb3ZlcmxheScpITtcbiAgICB0aGlzLmNvdW50ZG93bk92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291bnRkb3duLW92ZXJsYXknKSE7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1vdmVybGF5JykhO1xuICAgIHRoaXMuZmFpbE92ZXJsYXkgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmFpbC1vdmVybGF5JykhO1xuICAgIHRoaXMuZmFpbERpYWxvZ3VlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnZmFpbC1kaWFsb2d1ZScpITtcbiAgICB0aGlzLmNvbmZpcm1Nb2RhbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb25maXJtLW1vZGFsJykhO1xuICAgIHRoaXMuY29uZmlybU1vZGFsU3VtbWFyeSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdjb25maXJtLW1vZGFsLXN1bW1hcnknKSE7XG4gICAgdGhpcy5zYXZlVG9hc3RFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdzYXZlLXRvYXN0JykhO1xuICAgIHRoaXMuc2VlZElucHV0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3NlZWQtaW5wdXQnKSBhcyBIVE1MSW5wdXRFbGVtZW50O1xuICAgIHRoaXMuZGlmZlJvdyA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdkaWZmLXJvdycpITtcbiAgICB0aGlzLmVuZGxlc3NSZXN1bWVQYW5lbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdlbmRsZXNzLXJlc3VtZS1wYW5lbCcpITtcbiAgICB0aGlzLnJlc3VtZVFudW1FbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdyZXN1bWUtcW51bScpITtcbiAgICB0aGlzLnJlc3VtZVNjb3JlRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdW1lLXNjb3JlJykhO1xuICAgIHRoaXMucmVzdW1lU2VlZEVsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VtZS1zZWVkJykhO1xuICAgIHRoaXMuYmVzdDYwRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmVzdC02MCcpITtcbiAgICB0aGlzLmJlc3RFbmRsZXNzRWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYmVzdC1lbmRsZXNzJykhO1xuXG4gICAgdGhpcy5odWRNb2RlTGFiZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLW1vZGUtbGFiZWwnKSE7XG4gICAgdGhpcy5odWRRbnVtID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC1xbnVtJykhO1xuICAgIHRoaXMuaHVkU2NvcmUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXNjb3JlJykhO1xuICAgIHRoaXMuaHVkVGltZXJQaWxsID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2h1ZC10aW1lci1waWxsJykhO1xuICAgIHRoaXMuaHVkVGltZXIgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnaHVkLXRpbWVyJykhO1xuICAgIHRoaXMuaHVkU2VlZCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdodWQtc2VlZCcpITtcbiAgICB0aGlzLm1pZG9yaURpYWxvZ3VlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ21pZG9yaS1kaWFsb2d1ZScpITtcbiAgICB0aGlzLnJ1bGVCYW5uZXJFbCA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdydWxlLWJhbm5lcicpITtcbiAgICB0aGlzLmJ0bk11dGUgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLW11dGUnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmJ0blJlc2V0ID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXNldCcpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuYnRuRmluaXNoID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1maW5pc2gnKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLmJ0blNhdmVUaXRsZSA9IGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc2F2ZS10aXRsZScpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5jb3VudGRvd25OdW0gPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnY291bnRkb3duLW51bScpITtcbiAgICB0aGlzLnJlc3VsdFRpdGxlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC10aXRsZScpITtcbiAgICB0aGlzLnJlc3VsdERpYWxvZ3VlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1kaWFsb2d1ZScpITtcbiAgICB0aGlzLnJlc3VsdFNjb3JlID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1zY29yZScpITtcbiAgICB0aGlzLnJlc3VsdEJlc3QgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgncmVzdWx0LWJlc3QnKSE7XG4gICAgdGhpcy5yZXN1bHRTZWVkID0gZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ3Jlc3VsdC1zZWVkJykhO1xuXG4gICAgdGhpcy5iaW5kVUkoKTtcbiAgICB0aGlzLmJpbmRDYW52YXNJbnB1dCgpO1xuICAgIHRoaXMuZXhwb3NlV2luZG93R2FtZSgpO1xuICAgIHRoaXMucmVuZGVyRW5kbGVzc1Jlc3VtZVVJKCk7XG4gICAgdm9pZCB0aGlzLmh5ZHJhdGVSZWNvcmRzKCk7XG4gICAgdm9pZCB0aGlzLmh5ZHJhdGVFbmRsZXNzU2F2ZSgpO1xuXG4gICAgLy8gUmVuZGVyIHRpdGxlIFBDIGRlc2sgYmFja2dyb3VuZCBiZWhpbmQgdGhlIHRpdGxlIHNjcmVlblxuICAgIHRoaXMucHV6emxlID0gZ2VuZXJhdGVQdXp6bGUoJzA0ODI5MTczJywgJ3JlbGF4ZWQnLCAnbm9ybWFsJywgMSk7XG4gICAgdGhpcy5wdXp6bGVTdGF0ZSA9IGNyZWF0ZUluaXRpYWxTdGF0ZSh0aGlzLnB1enpsZSk7XG4gICAgdGhpcy5yZW5kZXJlci5yZXNldEZvclB1enpsZSh0aGlzLnB1enpsZSk7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRUaXRsZU1vZGUodHJ1ZSk7XG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcblxuICAgIHdpbmRvdy5hZGRFdmVudExpc3RlbmVyKCdyZXNpemUnLCAoKSA9PiB0aGlzLnJlbmRlcmVyLnJlc2l6ZSgpKTtcbiAgICB0aGlzLmxhc3RGcmFtZU1zID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgcmVxdWVzdEFuaW1hdGlvbkZyYW1lKChub3cpID0+IHRoaXMubG9vcChub3cpKTtcbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgaHlkcmF0ZVJlY29yZHMoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHNhdmVkID0gYXdhaXQgbG9hZFN0YXRlPFBhcnRpYWw8U2F2ZVJlY29yZHM+PignbWlkb3JpX3ZhdWx0X3JlY29yZHMnLCBERUZBVUxUX1JFQ09SRFMpO1xuICAgICAgdGhpcy5yZWNvcmRzID0ge1xuICAgICAgICBiZXN0NjA6IE51bWJlci5pc0Zpbml0ZShzYXZlZD8uYmVzdDYwKSA/IE51bWJlcihzYXZlZC5iZXN0NjApIDogMCxcbiAgICAgICAgYmVzdEVuZGxlc3M6IE51bWJlci5pc0Zpbml0ZShzYXZlZD8uYmVzdEVuZGxlc3MpID8gTnVtYmVyKHNhdmVkLmJlc3RFbmRsZXNzKSA6IDAsXG4gICAgICAgIGJlc3RSZWxheGVkOiBOdW1iZXIuaXNGaW5pdGUoc2F2ZWQ/LmJlc3RSZWxheGVkKSA/IE51bWJlcihzYXZlZC5iZXN0UmVsYXhlZCkgOiAwLFxuICAgICAgfTtcbiAgICAgIHRoaXMudXBkYXRlQmVzdERpc3BsYXkoKTtcbiAgICB9IGNhdGNoIHtcbiAgICAgIC8vIEZhbGxiYWNrIHRvIGRlZmF1bHRzXG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVCZXN0RGlzcGxheSgpOiB2b2lkIHtcbiAgICB0aGlzLmJlc3Q2MEVsLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMucmVjb3Jkcy5iZXN0NjApO1xuICAgIHRoaXMuYmVzdEVuZGxlc3NFbC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLnJlY29yZHMuYmVzdEVuZGxlc3MpO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJFbmRsZXNzUmVzdW1lVUkoKTogdm9pZCB7XG4gICAgY29uc3Qgc2hvd1Jlc3VtZSA9IHRoaXMubW9kZSA9PT0gJ2VuZGxlc3MnICYmIHRoaXMuZW5kbGVzc1NhdmUgIT09IG51bGw7XG4gICAgdGhpcy5lbmRsZXNzUmVzdW1lUGFuZWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIXNob3dSZXN1bWUpO1xuICAgIGlmICh0aGlzLmVuZGxlc3NTYXZlKSB7XG4gICAgICB0aGlzLnJlc3VtZVFudW1FbC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLmVuZGxlc3NTYXZlLnF1ZXN0aW9uTnVtYmVyKTtcbiAgICAgIHRoaXMucmVzdW1lU2NvcmVFbC50ZXh0Q29udGVudCA9IFN0cmluZyh0aGlzLmVuZGxlc3NTYXZlLnNjb3JlKTtcbiAgICAgIHRoaXMucmVzdW1lU2VlZEVsLnRleHRDb250ZW50ID0gdGhpcy5lbmRsZXNzU2F2ZS5zZWVkO1xuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgYXN5bmMgaHlkcmF0ZUVuZGxlc3NTYXZlKCk6IFByb21pc2U8RW5kbGVzc1N1c3BlbmRTYXZlIHwgbnVsbD4ge1xuICAgIGNvbnN0IHNlcSA9ICsrdGhpcy5lbmRsZXNzU2F2ZVNlcTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgbG9hZGVkID0gYXdhaXQgbG9hZEVuZGxlc3NTdXNwZW5kU2F2ZSgpO1xuICAgICAgaWYgKHNlcSAhPT0gdGhpcy5lbmRsZXNzU2F2ZVNlcSkge1xuICAgICAgICAvLyBBIG5ld2VyIHNhdmUgb3IgcmVhZCBzdXBlcnNlZGVkIHRoaXMgb25lOyBuZXZlciBvdmVyd3JpdGUgbmV3ZXIgc3RhdGVcbiAgICAgICAgcmV0dXJuIHRoaXMuZW5kbGVzc1NhdmU7XG4gICAgICB9XG4gICAgICB0aGlzLmVuZGxlc3NTYXZlID0gbG9hZGVkO1xuICAgICAgdGhpcy5lbmRsZXNzU2F2ZUh5ZHJhdGVkID0gdHJ1ZTtcbiAgICAgIHRoaXMucmVuZGVyRW5kbGVzc1Jlc3VtZVVJKCk7XG4gICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgcmV0dXJuIHRoaXMuZW5kbGVzc1NhdmU7XG4gICAgfSBjYXRjaCB7XG4gICAgICBpZiAoc2VxID09PSB0aGlzLmVuZGxlc3NTYXZlU2VxKSB7XG4gICAgICAgIHRoaXMuZW5kbGVzc1NhdmVIeWRyYXRlZCA9IHRydWU7XG4gICAgICB9XG4gICAgICByZXR1cm4gdGhpcy5lbmRsZXNzU2F2ZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGJpbmRVSSgpOiB2b2lkIHtcbiAgICAvLyBNb2RlIGJ1dHRvbnNcbiAgICBjb25zdCBtb2RlQnRucyA9IEFycmF5LmZyb20oZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5tb2RlLWJ0bicpKTtcbiAgICBtb2RlQnRucy5mb3JFYWNoKChidG4pID0+IHtcbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgICBjb25zdCBtID0gYnRuLmRhdGFzZXQubW9kZSBhcyBHYW1lTW9kZTtcbiAgICAgICAgdGhpcy5tb2RlID0gbTtcbiAgICAgICAgbW9kZUJ0bnMuZm9yRWFjaCgoYikgPT4gYi5jbGFzc0xpc3QudG9nZ2xlKCdhY3RpdmUnLCBiID09PSBidG4pKTtcbiAgICAgICAgdGhpcy5kaWZmUm93LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMubW9kZSAhPT0gJ3JlbGF4ZWQnKTtcbiAgICAgICAgdGhpcy5yZW5kZXJFbmRsZXNzUmVzdW1lVUkoKTtcbiAgICAgICAgaWYgKHRoaXMubW9kZSA9PT0gJ2VuZGxlc3MnICYmIHRoaXMuZW5kbGVzc1NhdmUgPT09IG51bGwpIHtcbiAgICAgICAgICB2b2lkIHRoaXMuaHlkcmF0ZUVuZGxlc3NTYXZlKCk7XG4gICAgICAgIH1cbiAgICAgIH0pO1xuICAgIH0pO1xuXG4gICAgLy8gRGlmZmljdWx0eSBidXR0b25zXG4gICAgY29uc3QgZGlmZkJ0bnMgPSBBcnJheS5mcm9tKGRvY3VtZW50LnF1ZXJ5U2VsZWN0b3JBbGw8SFRNTEJ1dHRvbkVsZW1lbnQ+KCcuZGlmZi1idG4nKSk7XG4gICAgZGlmZkJ0bnMuZm9yRWFjaCgoYnRuKSA9PiB7XG4gICAgICBidG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgICAgdGhpcy5kaWZmaWN1bHR5ID0gYnRuLmRhdGFzZXQuZGlmZiBhcyBEaWZmaWN1bHR5O1xuICAgICAgICBkaWZmQnRucy5mb3JFYWNoKChiKSA9PiBiLmNsYXNzTGlzdC50b2dnbGUoJ2FjdGl2ZScsIGIgPT09IGJ0bikpO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBDbGVhciBzZWVkIGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tY2xlYXItc2VlZCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnNlZWRJbnB1dC52YWx1ZSA9ICcnO1xuICAgICAgdGhpcy5zZWVkSW5wdXQuZm9jdXMoKTtcbiAgICB9KTtcblxuICAgIC8vIFN0YXJ0IGJ1dHRvbiAoZG9lcyBOT1QgZGVsZXRlIGV4aXN0aW5nIEVuZGxlc3Mgc3VzcGVuZCBzYXZlKVxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tc3RhcnQnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgY29uc3Qgc2VlZCA9IHJlc29sdmVTZWVkSW5wdXQodGhpcy5zZWVkSW5wdXQudmFsdWUpO1xuICAgICAgdGhpcy5zdGFydFJ1bih0aGlzLm1vZGUsIHNlZWQsIHRoaXMuZGlmZmljdWx0eSk7XG4gICAgfSk7XG5cbiAgICAvLyBSZXN1bWUgRW5kbGVzcyBidXR0b25cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc3VtZS1lbmRsZXNzJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHZvaWQgdGhpcy5yZXN1bWVFbmRsZXNzUnVuKCk7XG4gICAgfSk7XG5cbiAgICAvLyBNdXRlIGJ1dHRvblxuICAgIHRoaXMuYnRuTXV0ZS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIGNvbnN0IG11dGVkID0gdGhpcy5hdWRpby50b2dnbGVNdXRlKCk7XG4gICAgICB0aGlzLmJ0bk11dGUudGV4dENvbnRlbnQgPSBtdXRlZCA/ICdcdUQ4M0RcdUREMDcnIDogJ1x1RDgzRFx1REQwQSc7XG4gICAgfSk7XG5cbiAgICAvLyBIaW50IGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4taGludCcpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLnRyaWdnZXJIaW50KCk7XG4gICAgfSk7XG5cbiAgICAvLyBSZXNldCBjdXJyZW50IHB1enpsZSBidXR0b25cbiAgICB0aGlzLmJ0blJlc2V0LmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMucmVzZXRDdXJyZW50UHV6emxlKCk7XG4gICAgfSk7XG5cbiAgICAvLyBGaW5pc2ggYnV0dG9uIChmb3IgcmVsYXhlZCAvIGVuZGxlc3MpXG4gICAgdGhpcy5idG5GaW5pc2guYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5maW5pc2hSdW4oKTtcbiAgICB9KTtcblxuICAgIC8vIFNhdmUgJiBSZXR1cm4gdG8gVGl0bGUgYnV0dG9uIChFbmRsZXNzIG9ubHkpXG4gICAgdGhpcy5idG5TYXZlVGl0bGUuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgdm9pZCB0aGlzLnJlcXVlc3RFbmRsZXNzU2F2ZUFuZFJldHVybigpO1xuICAgIH0pO1xuXG4gICAgLy8gT3ZlcndyaXRlIGNvbmZpcm1hdGlvbiBtb2RhbCBidXR0b25zXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1jb25maXJtLW92ZXJ3cml0ZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVaUNsaWNrKCk7XG4gICAgICB2b2lkIHRoaXMucGVyZm9ybUVuZGxlc3NTYXZlQW5kUmV0dXJuKCk7XG4gICAgfSk7XG5cbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWNvbmZpcm0tY2FuY2VsJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICB9KTtcblxuICAgIC8vIERpc21pc3Mgc2F2ZSB0b2FzdCBvbiB0YXBcbiAgICB0aGlzLnNhdmVUb2FzdEVsLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5oaWRlU2F2ZVRvYXN0KCk7XG4gICAgfSk7XG5cbiAgICAvLyBCYWNrIHRvIHRpdGxlIGJ1dHRvblxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tdGl0bGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zaG93VGl0bGUoKTtcbiAgICB9KTtcblxuICAgIC8vIFJlc3VsdDogUmV0cnkgc2FtZSBTRUVEXG4gICAgZG9jdW1lbnQuZ2V0RWxlbWVudEJ5SWQoJ2J0bi1yZXRyeS1zZWVkJykhLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgIHRoaXMuc3RhcnRSdW4odGhpcy5tb2RlLCB0aGlzLmFjdGl2ZVNlZWQsIHRoaXMuZGlmZmljdWx0eSk7XG4gICAgfSk7XG5cbiAgICAvLyBSZXN1bHQ6IEJhY2sgdG8gdGl0bGVcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLXJlc3VsdC10aXRsZScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnNob3dUaXRsZSgpO1xuICAgIH0pO1xuXG4gICAgLy8gRmFpbCBCaWctQ3V0OiBSZXRyeSAoc2FtZSBzZWVkL21vZGUvZGlmZmljdWx0eTsgc2FtZSBxdWVzdGlvbiBpbiByZWxheGVkKVxuICAgIGRvY3VtZW50LmdldEVsZW1lbnRCeUlkKCdidG4tZmFpbC1yZXRyeScpIS5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHZvaWQgdGhpcy5hdWRpby5pbml0QW5kVW5sb2NrKCk7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlVaUNsaWNrKCk7XG4gICAgICB0aGlzLnJldHJ5QWZ0ZXJGYWlsKCk7XG4gICAgfSk7XG5cbiAgICAvLyBGYWlsIEJpZy1DdXQ6IEJhY2sgdG8gdGl0bGVcbiAgICBkb2N1bWVudC5nZXRFbGVtZW50QnlJZCgnYnRuLWZhaWwtdGl0bGUnKSEuYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgdGhpcy5hdWRpby5wbGF5VWlDbGljaygpO1xuICAgICAgdGhpcy5zaG93VGl0bGUoKTtcbiAgICB9KTtcblxuICAgIC8vIEtleWJvYXJkIHNob3J0Y3V0cyAoZGVza3RvcCBjb252ZW5pZW5jZSlcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5tb2RhbFBhdXNlZCkge1xuICAgICAgICBpZiAoZS5rZXkgPT09ICdFc2NhcGUnKSB7XG4gICAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICd0aXRsZScpIHtcbiAgICAgICAgaWYgKGUua2V5ID09PSAnRW50ZXInIHx8IChlLmtleSA9PT0gJyAnICYmIGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgIT09IHRoaXMuc2VlZElucHV0KSkge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgICAgIHRoaXMuYXVkaW8ucGxheVVpQ2xpY2soKTtcbiAgICAgICAgICBjb25zdCBzZWVkID0gcmVzb2x2ZVNlZWRJbnB1dCh0aGlzLnNlZWRJbnB1dC52YWx1ZSk7XG4gICAgICAgICAgdGhpcy5zdGFydFJ1bih0aGlzLm1vZGUsIHNlZWQsIHRoaXMuZGlmZmljdWx0eSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgaWYgKGRvY3VtZW50LmFjdGl2ZUVsZW1lbnQgPT09IHRoaXMuc2VlZElucHV0KSByZXR1cm47XG4gICAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdwbGF5aW5nJykge1xuICAgICAgICBpZiAoZS5rZXkgPT09ICdyJyB8fCBlLmtleSA9PT0gJ1InKSB7XG4gICAgICAgICAgdGhpcy5yZXNldEN1cnJlbnRQdXp6bGUoKTtcbiAgICAgICAgfSBlbHNlIGlmIChlLmtleSA9PT0gJ2gnIHx8IGUua2V5ID09PSAnSCcpIHtcbiAgICAgICAgICB0aGlzLnRyaWdnZXJIaW50KCk7XG4gICAgICAgIH0gZWxzZSBpZiAoIXRoaXMucGVuZGluZ0FjdGlvbikge1xuICAgICAgICAgIGxldCBkaWdpdENoYXI6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICAgICAgICAgIGlmIChlLmtleSA+PSAnMCcgJiYgZS5rZXkgPD0gJzknKSB7XG4gICAgICAgICAgICBkaWdpdENoYXIgPSBlLmtleTtcbiAgICAgICAgICB9IGVsc2UgaWYgKGUuY29kZS5zdGFydHNXaXRoKCdEaWdpdCcpICYmIGUuY29kZS5sZW5ndGggPT09IDYpIHtcbiAgICAgICAgICAgIGRpZ2l0Q2hhciA9IGUuY29kZVs1XTtcbiAgICAgICAgICB9IGVsc2UgaWYgKGUuY29kZS5zdGFydHNXaXRoKCdOdW1wYWQnKSAmJiBlLmNvZGUubGVuZ3RoID09PSA3KSB7XG4gICAgICAgICAgICBkaWdpdENoYXIgPSBlLmNvZGVbNl07XG4gICAgICAgICAgfVxuICAgICAgICAgIGlmIChkaWdpdENoYXIgIT09IG51bGwgJiYgZGlnaXRDaGFyID49ICcwJyAmJiBkaWdpdENoYXIgPD0gJzknKSB7XG4gICAgICAgICAgICBjb25zdCBudW0gPSBkaWdpdENoYXIgPT09ICcwJyA/IDEwIDogTnVtYmVyKGRpZ2l0Q2hhcik7XG4gICAgICAgICAgICBjb25zdCBwaW5JZCA9IHRoaXMucmVuZGVyZXIuZ2V0UGluSWRCeU51bWJlcihudW0pO1xuICAgICAgICAgICAgaWYgKHBpbklkICYmIHRoaXMucHV6emxlU3RhdGUgJiYgIXRoaXMucHV6emxlU3RhdGUucHVsbGVkUGlucy5oYXMocGluSWQpKSB7XG4gICAgICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICAgICAgdm9pZCB0aGlzLmF1ZGlvLmluaXRBbmRVbmxvY2soKTtcbiAgICAgICAgICAgICAgdGhpcy5wdWxsUGluKHBpbklkKTtcbiAgICAgICAgICAgIH1cbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZENhbnZhc0lucHV0KCk6IHZvaWQge1xuICAgIHRoaXMuY2FudmFzLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGUpID0+IHtcbiAgICAgIGlmICh0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8IHRoaXMucGVuZGluZ0FjdGlvbiB8fCB0aGlzLm1vZGFsUGF1c2VkKSByZXR1cm47XG4gICAgICB2b2lkIHRoaXMuYXVkaW8uaW5pdEFuZFVubG9jaygpO1xuICAgICAgY29uc3QgcGluSWQgPSB0aGlzLnJlbmRlcmVyLmhpdFRlc3RQaW4oZS5jbGllbnRYLCBlLmNsaWVudFksIHRoaXMucHV6emxlU3RhdGUpO1xuICAgICAgaWYgKHBpbklkKSB7XG4gICAgICAgIHRoaXMucHVsbFBpbihwaW5JZCk7XG4gICAgICB9XG4gICAgfSk7XG5cbiAgICB0aGlzLmNhbnZhcy5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVybW92ZScsIChlKSA9PiB7XG4gICAgICBpZiAodGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCB0aGlzLm1vZGFsUGF1c2VkKSB7XG4gICAgICAgIHRoaXMucmVuZGVyZXIuc2V0SG92ZXJlZFBpbihudWxsKTtcbiAgICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gJ2RlZmF1bHQnO1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBjb25zdCBwaW5JZCA9IHRoaXMucmVuZGVyZXIuaGl0VGVzdFBpbihlLmNsaWVudFgsIGUuY2xpZW50WSwgdGhpcy5wdXp6bGVTdGF0ZSk7XG4gICAgICB0aGlzLnJlbmRlcmVyLnNldEhvdmVyZWRQaW4ocGluSWQpO1xuICAgICAgdGhpcy5jYW52YXMuc3R5bGUuY3Vyc29yID0gcGluSWQgPyAncG9pbnRlcicgOiAnZGVmYXVsdCc7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNldERpYWxvZ3VlKHRleHQ6IHN0cmluZywgbW9vZDogJ25vcm1hbCcgfCAnc3VjY2VzcycgfCAnZmFpbCcgPSAnbm9ybWFsJyk6IHZvaWQge1xuICAgIHRoaXMuZGlhbG9ndWVUZXh0ID0gdGV4dDtcbiAgICB0aGlzLmRpYWxvZ3VlTW9vZCA9IG1vb2Q7XG4gICAgdGhpcy5taWRvcmlEaWFsb2d1ZS50ZXh0Q29udGVudCA9IHRleHQ7XG4gICAgdGhpcy5taWRvcmlEaWFsb2d1ZS5jbGFzc0xpc3QucmVtb3ZlKCdzdGF0ZS1zdWNjZXNzJywgJ3N0YXRlLWZhaWwnKTtcbiAgICBpZiAobW9vZCA9PT0gJ3N1Y2Nlc3MnKSB0aGlzLm1pZG9yaURpYWxvZ3VlLmNsYXNzTGlzdC5hZGQoJ3N0YXRlLXN1Y2Nlc3MnKTtcbiAgICBpZiAobW9vZCA9PT0gJ2ZhaWwnKSB0aGlzLm1pZG9yaURpYWxvZ3VlLmNsYXNzTGlzdC5hZGQoJ3N0YXRlLWZhaWwnKTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1NhdmVUb2FzdChtZXNzYWdlOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLnNhdmVUb2FzdEVsLnRleHRDb250ZW50ID0gbWVzc2FnZTtcbiAgICB0aGlzLnNhdmVUb2FzdEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIGlmICh0aGlzLnNhdmVUb2FzdFRpbWVySWQgIT09IG51bGwpIHtcbiAgICAgIHdpbmRvdy5jbGVhclRpbWVvdXQodGhpcy5zYXZlVG9hc3RUaW1lcklkKTtcbiAgICB9XG4gICAgdGhpcy5zYXZlVG9hc3RUaW1lcklkID0gd2luZG93LnNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgdGhpcy5oaWRlU2F2ZVRvYXN0KCk7XG4gICAgfSwgNDUwMCk7XG4gIH1cblxuICBwcml2YXRlIGhpZGVTYXZlVG9hc3QoKTogdm9pZCB7XG4gICAgaWYgKHRoaXMuc2F2ZVRvYXN0VGltZXJJZCAhPT0gbnVsbCkge1xuICAgICAgd2luZG93LmNsZWFyVGltZW91dCh0aGlzLnNhdmVUb2FzdFRpbWVySWQpO1xuICAgICAgdGhpcy5zYXZlVG9hc3RUaW1lcklkID0gbnVsbDtcbiAgICB9XG4gICAgdGhpcy5zYXZlVG9hc3RFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgb3BlbkNvbmZpcm1Nb2RhbChleGlzdGluZzogRW5kbGVzc1N1c3BlbmRTYXZlKTogdm9pZCB7XG4gICAgdGhpcy5tb2RhbFBhdXNlZCA9IHRydWU7XG4gICAgdGhpcy5jb25maXJtTW9kYWxTdW1tYXJ5LnRleHRDb250ZW50ID1cbiAgICAgIGBcdTRGRERcdTVCNThcdTRFMkQ6IFx1N0IyQyR7ZXhpc3RpbmcucXVlc3Rpb25OdW1iZXJ9XHU1NTRGIFx1RkYwRiBcdTY1NTFcdTUxRkEgJHtleGlzdGluZy5zY29yZX1cdTRFRjYgXHVGRjBGIFNFRUQ6ICR7ZXhpc3Rpbmcuc2VlZH1gO1xuICAgIHRoaXMuY29uZmlybU1vZGFsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSBjbG9zZUNvbmZpcm1Nb2RhbCgpOiB2b2lkIHtcbiAgICB0aGlzLm1vZGFsUGF1c2VkID0gZmFsc2U7XG4gICAgdGhpcy5jb25maXJtTW9kYWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlcXVlc3RFbmRsZXNzU2F2ZUFuZFJldHVybigpOiBQcm9taXNlPHZvaWQ+IHtcbiAgICBpZiAodGhpcy5zYXZlSW5Qcm9ncmVzcykgcmV0dXJuO1xuICAgIGlmICh0aGlzLm1vZGUgIT09ICdlbmRsZXNzJyB8fCB0aGlzLnNjcmVlbiAhPT0gJ3BsYXlpbmcnIHx8ICF0aGlzLnB1enpsZSB8fCAhdGhpcy5wdXp6bGVTdGF0ZSkge1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBpZiAodGhpcy5wdXp6bGVTdGF0ZS5zdGF0dXMgPT09ICdsb3N0JykgcmV0dXJuO1xuXG4gICAgaWYgKCF0aGlzLmVuZGxlc3NTYXZlSHlkcmF0ZWQpIHtcbiAgICAgIGF3YWl0IHRoaXMuaHlkcmF0ZUVuZGxlc3NTYXZlKCk7XG4gICAgICBjb25zdCBsYXRlc3RTdGF0ZSA9IHRoaXMucHV6emxlU3RhdGUgYXMgUHV6emxlU3RhdGUgfCBudWxsO1xuICAgICAgaWYgKHRoaXMubW9kZSAhPT0gJ2VuZGxlc3MnIHx8IHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIXRoaXMucHV6emxlIHx8ICFsYXRlc3RTdGF0ZSkge1xuICAgICAgICByZXR1cm47XG4gICAgICB9XG4gICAgICBpZiAobGF0ZXN0U3RhdGUuc3RhdHVzID09PSAnbG9zdCcpIHJldHVybjtcbiAgICB9XG5cbiAgICBjb25zdCBleGlzdGluZyA9IHRoaXMuZW5kbGVzc1NhdmU7XG4gICAgaWYgKGV4aXN0aW5nICE9PSBudWxsKSB7XG4gICAgICB0aGlzLm9wZW5Db25maXJtTW9kYWwoZXhpc3RpbmcpO1xuICAgICAgcmV0dXJuO1xuICAgIH1cbiAgICBhd2FpdCB0aGlzLnBlcmZvcm1FbmRsZXNzU2F2ZUFuZFJldHVybigpO1xuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBwZXJmb3JtRW5kbGVzc1NhdmVBbmRSZXR1cm4oKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgaWYgKHRoaXMuc2F2ZUluUHJvZ3Jlc3MpIHJldHVybiBmYWxzZTtcbiAgICBpZiAodGhpcy5tb2RlICE9PSAnZW5kbGVzcycgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJyB8fCAhdGhpcy5wdXp6bGUgfHwgIXRoaXMucHV6emxlU3RhdGUpIHtcbiAgICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG4gICAgaWYgKHRoaXMucHV6emxlU3RhdGUuc3RhdHVzID09PSAnbG9zdCcpIHtcbiAgICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICB0aGlzLnNhdmVJblByb2dyZXNzID0gdHJ1ZTtcbiAgICB0cnkge1xuICAgICAgY29uc3QgZWZmZWN0aXZlRGlmZiA9IHJlc29sdmVRdWVzdGlvbkRpZmZpY3VsdHkoJ2VuZGxlc3MnLCB0aGlzLmRpZmZpY3VsdHksIHRoaXMucXVlc3Rpb25OdW1iZXIpO1xuICAgICAgY29uc3QgY2xvbmVkQ29udGVudHM6IFJlY29yZDxzdHJpbmcsIHR5cGVvZiB0aGlzLnB1enpsZVN0YXRlLmNvbnRlbnRzW3N0cmluZ10+ID0ge307XG4gICAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyh0aGlzLnB1enpsZVN0YXRlLmNvbnRlbnRzKSkge1xuICAgICAgICBjbG9uZWRDb250ZW50c1trXSA9IFsuLi52XTtcbiAgICAgIH1cblxuICAgICAgY29uc3Qgc2F2ZVBheWxvYWQ6IEVuZGxlc3NTdXNwZW5kU2F2ZSA9IHtcbiAgICAgICAgdmVyc2lvbjogRU5ETEVTU19TQVZFX1ZFUlNJT04sXG4gICAgICAgIG1vZGU6ICdlbmRsZXNzJyxcbiAgICAgICAgc2F2ZWRBdDogRGF0ZS5ub3coKSxcbiAgICAgICAgc2VlZDogdGhpcy5hY3RpdmVTZWVkLFxuICAgICAgICBxdWVzdGlvbk51bWJlcjogdGhpcy5xdWVzdGlvbk51bWJlcixcbiAgICAgICAgZGlmZmljdWx0eTogZWZmZWN0aXZlRGlmZixcbiAgICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICAgIHB1enpsZVRpbWU6IHRoaXMucHV6emxlVGltZSxcbiAgICAgICAgcHV6emxlSWQ6IHRoaXMucHV6emxlLmlkLFxuICAgICAgICBwdXp6bGVTdGF0ZToge1xuICAgICAgICAgIHB1bGxlZFBpbnM6IEFycmF5LmZyb20odGhpcy5wdXp6bGVTdGF0ZS5wdWxsZWRQaW5zKSxcbiAgICAgICAgICBjb250ZW50czogY2xvbmVkQ29udGVudHMsXG4gICAgICAgICAga2V5VW5sb2NrZWQ6IHRoaXMucHV6emxlU3RhdGUua2V5VW5sb2NrZWQsXG4gICAgICAgICAgc3RhdHVzOiB0aGlzLnB1enpsZVN0YXRlLnN0YXR1cyxcbiAgICAgICAgICBnZW1zQ29sbGVjdGVkOiB0aGlzLnB1enpsZVN0YXRlLmdlbXNDb2xsZWN0ZWQsXG4gICAgICAgICAgdG90YWxHZW1zOiB0aGlzLnB1enpsZVN0YXRlLnRvdGFsR2VtcyxcbiAgICAgICAgfSxcbiAgICAgICAgdmlzdWFsU3RhdGU6IHRoaXMucmVuZGVyZXIuZXhwb3J0Qm9hcmRWaXN1YWxTdGF0ZSgpLFxuICAgICAgICBwZW5kaW5nQWN0aW9uOiB0aGlzLnBlbmRpbmdBY3Rpb24sXG4gICAgICAgIHRyYW5zaXRpb25UaW1lcjogdGhpcy50cmFuc2l0aW9uVGltZXIsXG4gICAgICAgIHBlbmRpbmdCbG9ja2VySW1wYWN0OiB0aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0ID8geyAuLi50aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0IH0gOiBudWxsLFxuICAgICAgICBkaWFsb2d1ZVRleHQ6IHRoaXMuZGlhbG9ndWVUZXh0LFxuICAgICAgICBkaWFsb2d1ZU1vb2Q6IHRoaXMuZGlhbG9ndWVNb29kLFxuICAgICAgICByZXNldFB1bHNlOiB0aGlzLmJ0blJlc2V0LmNsYXNzTGlzdC5jb250YWlucygncHJpbWFyeS1wdWxzZScpLFxuICAgICAgfTtcblxuICAgICAgY29uc3QgcmVzdWx0ID0gYXdhaXQgd3JpdGVFbmRsZXNzU3VzcGVuZFNhdmUoc2F2ZVBheWxvYWQpO1xuICAgICAgdGhpcy5jbG9zZUNvbmZpcm1Nb2RhbCgpO1xuXG4gICAgICBpZiAocmVzdWx0Lm9rKSB7XG4gICAgICAgIHRoaXMuZW5kbGVzc1NhdmVTZXErKztcbiAgICAgICAgdGhpcy5lbmRsZXNzU2F2ZSA9IHNhdmVQYXlsb2FkO1xuICAgICAgICB0aGlzLmVuZGxlc3NTYXZlSHlkcmF0ZWQgPSB0cnVlO1xuICAgICAgICB0aGlzLmhpZGVTYXZlVG9hc3QoKTtcbiAgICAgICAgdGhpcy5zaG93VGl0bGUoKTtcbiAgICAgICAgcmV0dXJuIHRydWU7XG4gICAgICB9XG5cbiAgICAgIC8vIFNhdmUgZmFpbGVkOiBub3RpZnkgY2xlYXJseSBpbiBKYXBhbmVzZSBhbmQga2VlcCBwbGF5aW5nIVxuICAgICAgdGhpcy5hdWRpby5wbGF5RmFpbCgpO1xuICAgICAgdGhpcy5zaG93U2F2ZVRvYXN0KFxuICAgICAgICAnXHU0RTJEXHU2NUFEXHUzMEJCXHUzMEZDXHUzMEQ2XHUzMDZFXHU0RkREXHU1QjU4XHUzMDZCXHU1OTMxXHU2NTU3XHUzMDU3XHUzMDdFXHUzMDU3XHUzMDVGXHUzMDAyXHUzMEQ2XHUzMEU5XHUzMEE2XHUzMEI2XHUzMDZFXHU0RkREXHU1QjU4XHU4QTJEXHU1QjlBXHUzMDg0XHU3QTdBXHUzMDREXHU1QkI5XHU5MUNGXHUzMDkyXHU3OEJBXHU4QThEXHUzMDU3XHUzMDY2XHUzMDRGXHUzMDYwXHUzMDU1XHUzMDQ0XHUzMDAyXHUzMDUzXHUzMDZFXHUzMDdFXHUzMDdFXHUzMEQ3XHUzMEVDXHUzMEE0XHUzMDkyXHU3RDlBXHUzMDUxXHUzMDg5XHUzMDhDXHUzMDdFXHUzMDU5XHUzMDAyJyxcbiAgICAgICk7XG4gICAgICB0aGlzLnNldERpYWxvZ3VlKFxuICAgICAgICAnXHU0RTJEXHU2NUFEXHUzMEJCXHUzMEZDXHUzMEQ2XHUzMDZFXHU0RkREXHU1QjU4XHUzMDZCXHU1OTMxXHU2NTU3XHUzMDU3XHUzMDVGXHUzMDg4XHUzMDAyXHUzMEQ2XHUzMEU5XHUzMEE2XHUzMEI2XHUzMDZFXHU0RkREXHU1QjU4XHU4QTJEXHU1QjlBXHUzMDg0XHU3QTdBXHUzMDREXHU1QkI5XHU5MUNGXHUzMDkyXHU3OEJBXHU4QThEXHUzMDU3XHUzMDY2XHUzMDZEXHUzMDAyXHUzMDUzXHUzMDZFXHUzMDdFXHUzMDdFXHUzMEQ3XHUzMEVDXHUzMEE0XHUzMDkyXHU3RDlBXHUzMDUxXHUzMDg5XHUzMDhDXHUzMDhCXHUzMDg4XHUzMDAyJyxcbiAgICAgICAgJ2ZhaWwnLFxuICAgICAgKTtcbiAgICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfSBmaW5hbGx5IHtcbiAgICAgIHRoaXMuc2F2ZUluUHJvZ3Jlc3MgPSBmYWxzZTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGFzeW5jIHJlc3VtZUVuZGxlc3NSdW4oKTogUHJvbWlzZTxib29sZWFuPiB7XG4gICAgY29uc3Qgc2F2ZSA9IHRoaXMuZW5kbGVzc1NhdmUgPz8gKGF3YWl0IHRoaXMuaHlkcmF0ZUVuZGxlc3NTYXZlKCkpO1xuICAgIGlmICghc2F2ZSkge1xuICAgICAgdGhpcy5yZW5kZXJFbmRsZXNzUmVzdW1lVUkoKTtcbiAgICAgIHRoaXMuc2hvd1NhdmVUb2FzdCgnXHU2NzA5XHU1MkI5XHUzMDZBXHU0RTJEXHU2NUFEXHUzMEJCXHUzMEZDXHUzMEQ2XHUzMDRDXHU4OThCXHUzMDY0XHUzMDRCXHUzMDhBXHUzMDdFXHUzMDVCXHUzMDkzXHUzMDY3XHUzMDU3XHUzMDVGXHUzMDAyJyk7XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgY29uc3QgZWZmZWN0aXZlRGlmZiA9IHJlc29sdmVRdWVzdGlvbkRpZmZpY3VsdHkoJ2VuZGxlc3MnLCBzYXZlLmRpZmZpY3VsdHksIHNhdmUucXVlc3Rpb25OdW1iZXIpO1xuICAgIGNvbnN0IHB1enpsZSA9IGdlbmVyYXRlUHV6emxlKHNhdmUuc2VlZCwgJ2VuZGxlc3MnLCBlZmZlY3RpdmVEaWZmLCBzYXZlLnF1ZXN0aW9uTnVtYmVyKTtcbiAgICBjb25zdCBoeWRyYXRlZCA9IGh5ZHJhdGVQdXp6bGVTdGF0ZUZyb21TYXZlKHB1enpsZSwgc2F2ZSk7XG4gICAgaWYgKCFoeWRyYXRlZCkge1xuICAgICAgdGhpcy5zaG93U2F2ZVRvYXN0KCdcdTRFMkRcdTY1QURcdTMwQkJcdTMwRkNcdTMwRDZcdTMwNkVcdTVGQTlcdTUxNDNcdTMwNkJcdTU5MzFcdTY1NTdcdTMwNTdcdTMwN0VcdTMwNTdcdTMwNUZcdTMwMDInKTtcbiAgICAgIHJldHVybiBmYWxzZTtcbiAgICB9XG5cbiAgICB0aGlzLm1vZGUgPSAnZW5kbGVzcyc7XG4gICAgdGhpcy5kaWZmaWN1bHR5ID0gZWZmZWN0aXZlRGlmZjtcbiAgICB0aGlzLmFjdGl2ZVNlZWQgPSBzYXZlLnNlZWQ7XG4gICAgdGhpcy5zY29yZSA9IHNhdmUuc2NvcmU7XG4gICAgdGhpcy5xdWVzdGlvbk51bWJlciA9IHNhdmUucXVlc3Rpb25OdW1iZXI7XG4gICAgdGhpcy50aW1lUmVtYWluaW5nID0gNjA7XG4gICAgdGhpcy5wdXp6bGVUaW1lID0gc2F2ZS5wdXp6bGVUaW1lO1xuICAgIHRoaXMucHV6emxlID0gcHV6emxlO1xuICAgIHRoaXMucHV6emxlU3RhdGUgPSBoeWRyYXRlZDtcbiAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSBzYXZlLnBlbmRpbmdBY3Rpb247XG4gICAgdGhpcy50cmFuc2l0aW9uVGltZXIgPSBzYXZlLnRyYW5zaXRpb25UaW1lcjtcbiAgICB0aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0ID0gc2F2ZS5wZW5kaW5nQmxvY2tlckltcGFjdCA/IHsgLi4uc2F2ZS5wZW5kaW5nQmxvY2tlckltcGFjdCB9IDogbnVsbDtcblxuICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICB0aGlzLmhpZGVTYXZlVG9hc3QoKTtcbiAgICB0aGlzLnRpdGxlT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnJlc3VsdE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5mYWlsT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmNvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuXG4gICAgdGhpcy5yZW5kZXJlci5zZXRUaXRsZU1vZGUoZmFsc2UpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0SGFzU3VzcGVuZEJhcih0cnVlKTtcbiAgICB0aGlzLnJlbmRlcmVyLnJlc2V0Rm9yUHV6emxlKHB1enpsZSk7XG4gICAgdGhpcy5yZW5kZXJlci5yZXN0b3JlQm9hcmRWaXN1YWxTdGF0ZShwdXp6bGUsIGh5ZHJhdGVkLCBzYXZlLnZpc3VhbFN0YXRlKTtcbiAgICB0aGlzLmFwcGx5UnVsZUJhbm5lckZvclB1enpsZShwdXp6bGUpO1xuXG4gICAgdGhpcy5odWRTZWVkLnRleHRDb250ZW50ID0gYFNFRUQ6ICR7dGhpcy5hY3RpdmVTZWVkfWA7XG4gICAgdGhpcy5odWRUaW1lclBpbGwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5idG5GaW5pc2guY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5idG5TYXZlVGl0bGUuY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRNb2RlTGFiZWwudGV4dENvbnRlbnQgPSAnXHUzMEE4XHUzMEYzXHUzMEM5XHUzMEVDXHUzMEI5JztcblxuICAgIHRoaXMuYnRuUmVzZXQuY2xhc3NMaXN0LnRvZ2dsZSgncHJpbWFyeS1wdWxzZScsIHNhdmUucmVzZXRQdWxzZSk7XG4gICAgdGhpcy5zZXREaWFsb2d1ZShcbiAgICAgIHNhdmUuZGlhbG9ndWVUZXh0IHx8ICdcdTMwNEFcdTMwNEJcdTMwNDhcdTMwOEFcdTMwMDJcdTdEOUFcdTMwNERcdTMwNEJcdTMwODlcdTMwQzdcdTMwRkNcdTMwQkZcdTY1NTFcdTUxRkFcdTMwOTJcdTUxOERcdTk1OEJcdTMwNTdcdTMwODhcdTMwNDZcdTMwMDInLFxuICAgICAgc2F2ZS5kaWFsb2d1ZU1vb2QsXG4gICAgKTtcblxuICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgcmV0dXJuIHRydWU7XG4gIH1cblxuICBzdGFydFJ1bihtb2RlOiBHYW1lTW9kZSwgc2VlZDogc3RyaW5nLCBkaWZmaWN1bHR5OiBEaWZmaWN1bHR5KTogdm9pZCB7XG4gICAgdGhpcy5tb2RlID0gbW9kZTtcbiAgICB0aGlzLmRpZmZpY3VsdHkgPSBtb2RlID09PSAnZW5kbGVzcycgPyByZXNvbHZlUXVlc3Rpb25EaWZmaWN1bHR5KCdlbmRsZXNzJywgZGlmZmljdWx0eSwgMSkgOiBkaWZmaWN1bHR5O1xuICAgIHRoaXMuYWN0aXZlU2VlZCA9IHNlZWQ7XG4gICAgdGhpcy5zY29yZSA9IDA7XG4gICAgdGhpcy5xdWVzdGlvbk51bWJlciA9IDE7XG4gICAgdGhpcy50aW1lUmVtYWluaW5nID0gNjA7XG4gICAgdGhpcy5wZW5kaW5nQWN0aW9uID0gbnVsbDtcbiAgICB0aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0ID0gbnVsbDtcbiAgICB0aGlzLnRyYW5zaXRpb25UaW1lciA9IDA7XG5cbiAgICB0aGlzLmNsb3NlQ29uZmlybU1vZGFsKCk7XG4gICAgdGhpcy5oaWRlU2F2ZVRvYXN0KCk7XG4gICAgdGhpcy50aXRsZU92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZmFpbE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0VGl0bGVNb2RlKGZhbHNlKTtcbiAgICB0aGlzLnJlbmRlcmVyLnNldEhhc1N1c3BlbmRCYXIodGhpcy5tb2RlID09PSAnZW5kbGVzcycpO1xuXG4gICAgdGhpcy5odWRTZWVkLnRleHRDb250ZW50ID0gYFNFRUQ6ICR7dGhpcy5hY3RpdmVTZWVkfWA7XG4gICAgdGhpcy5odWRUaW1lclBpbGwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgdGhpcy5tb2RlICE9PSAnY2hhbGxlbmdlNjAnKTtcbiAgICB0aGlzLmJ0bkZpbmlzaC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCB0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2U2MCcpO1xuICAgIHRoaXMuYnRuU2F2ZVRpdGxlLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMubW9kZSAhPT0gJ2VuZGxlc3MnKTtcblxuICAgIGNvbnN0IGRpZmZMYWJlbCA9XG4gICAgICB0aGlzLmRpZmZpY3VsdHkgPT09ICdlYXN5JyA/ICdcdTUyMURcdTdEMUEnIDogdGhpcy5kaWZmaWN1bHR5ID09PSAnbm9ybWFsJyA/ICdcdTRFMkRcdTdEMUEnIDogJ1x1NEUwQVx1N0QxQSc7XG4gICAgdGhpcy5odWRNb2RlTGFiZWwudGV4dENvbnRlbnQgPVxuICAgICAgdGhpcy5tb2RlID09PSAnY2hhbGxlbmdlNjAnXG4gICAgICAgID8gJzYwXHU3OUQyJ1xuICAgICAgICA6IHRoaXMubW9kZSA9PT0gJ3JlbGF4ZWQnXG4gICAgICAgICAgPyBgXHUzMDU4XHUzMDYzXHUzMDRGXHUzMDhBKCR7ZGlmZkxhYmVsfSlgXG4gICAgICAgICAgOiAnXHUzMEE4XHUzMEYzXHUzMEM5XHUzMEVDXHUzMEI5JztcblxuICAgIHRoaXMubG9hZFF1ZXN0aW9uKDEpO1xuXG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZTYwJykge1xuICAgICAgdGhpcy5zY3JlZW4gPSAnY291bnRkb3duJztcbiAgICAgIHRoaXMuY291bnRkb3duTGVmdCA9IDMuMDtcbiAgICAgIHRoaXMubGFzdENvdW50ZG93bkludCA9IDM7XG4gICAgICB0aGlzLmNvdW50ZG93bk51bS50ZXh0Q29udGVudCA9ICczJztcbiAgICAgIHRoaXMuY291bnRkb3duT3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUNvdW50ZG93bihmYWxzZSk7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5jb3VudGRvd25PdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIH1cblxuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIGhhc0FjdHVhbExpbmtlZFNodXR0ZXJzKHB1enpsZTogUHV6emxlRGVmKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY291bnRzID0gbmV3IE1hcDxzdHJpbmcsIG51bWJlcj4oKTtcbiAgICBmb3IgKGNvbnN0IHAgb2YgcHV6emxlLnBpbnMpIHtcbiAgICAgIGlmICghcC5saW5rR3JvdXApIGNvbnRpbnVlO1xuICAgICAgY29uc3QgbiA9IChjb3VudHMuZ2V0KHAubGlua0dyb3VwKSA/PyAwKSArIDE7XG4gICAgICBpZiAobiA+PSAyKSByZXR1cm4gdHJ1ZTtcbiAgICAgIGNvdW50cy5zZXQocC5saW5rR3JvdXAsIG4pO1xuICAgIH1cbiAgICByZXR1cm4gZmFsc2U7XG4gIH1cblxuICBwcml2YXRlIGFwcGx5UnVsZUJhbm5lckZvclB1enpsZShwdXp6bGU6IFB1enpsZURlZik6IHtcbiAgICBoYXNMaW5rZWQ6IGJvb2xlYW47XG4gICAgaGFzS2V5OiBib29sZWFuO1xuICAgIGhhc0Jsb2NrZXI6IGJvb2xlYW47XG4gIH0ge1xuICAgIGNvbnN0IGhhc0xpbmtlZCA9IHRoaXMuaGFzQWN0dWFsTGlua2VkU2h1dHRlcnMocHV6emxlKTtcbiAgICBjb25zdCBoYXNLZXkgPSBwdXp6bGUuY2hhbWJlcnMuc29tZSgoYykgPT4gYy5yb2xlID09PSAna2V5aG9sZScpO1xuICAgIGNvbnN0IGhhc0Jsb2NrZXIgPSBCb29sZWFuKHB1enpsZS5ibG9ja2VycyAmJiBwdXp6bGUuYmxvY2tlcnMubGVuZ3RoID4gMCk7XG4gICAgbGV0IGJhbm5lclRleHQgPSBwdXp6bGUucnVsZUJhbm5lciA/PyAnJztcbiAgICBpZiAoaGFzTGlua2VkICYmICFiYW5uZXJUZXh0LmluY2x1ZGVzKCdcdTU0MENcdTMwNThcdTgyNzJcdTMwRkJcdTY1ODdcdTVCNTdcdTMwNkVcdTYyNDlcdTMwNkZcdTkwMjNcdTUyRDUnKSkge1xuICAgICAgYmFubmVyVGV4dCA9IGhhc0tleVxuICAgICAgICA/ICdcdTU0MENcdTMwNThcdTgyNzJcdTMwRkJcdTY1ODdcdTVCNTdcdTMwNkVcdTYyNDlcdTMwNkZcdTkwMjNcdTUyRDUgXHVGRjBGIFx1RDgzRFx1REQxMSBcdTMwQURcdTMwRkNcdTMwNjdcdThBOERcdThBM0NcdTg5RTNcdTk2NjQnXG4gICAgICAgIDogJ1x1NTQwQ1x1MzA1OFx1ODI3Mlx1MzBGQlx1NjU4N1x1NUI1N1x1MzA2RVx1NjI0OVx1MzA2Rlx1OTAyM1x1NTJENSc7XG4gICAgfVxuICAgIGlmIChoYXNCbG9ja2VyKSB7XG4gICAgICBpZiAoaGFzTGlua2VkICYmIGhhc0tleSkge1xuICAgICAgICBiYW5uZXJUZXh0ID0gJ1x1ODI3Mlx1MzBGQlx1NjU4N1x1NUI1N1x1MzA2Rlx1OTAyM1x1NTJENSBcdUZGMEYgXHVEODNEXHVERDExXHU4QThEXHU4QTNDIFx1RkYwRiBcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkVcdTk2OTlcdTMwNkJcdTkwMUFcdTMwNTknO1xuICAgICAgfSBlbHNlIGlmIChoYXNMaW5rZWQpIHtcbiAgICAgICAgYmFubmVyVGV4dCA9ICdcdTU0MENcdTMwNThcdTgyNzJcdTMwRkJcdTY1ODdcdTVCNTdcdTMwNkVcdTYyNDlcdTMwNkZcdTkwMjNcdTUyRDUgXHVGRjBGIFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA2RVx1OTY5OVx1MzA2Qlx1OTAxQVx1MzA1OSc7XG4gICAgICB9IGVsc2UgaWYgKGhhc0tleSkge1xuICAgICAgICBiYW5uZXJUZXh0ID0gJ1x1RDgzRFx1REQxMVx1MzBBRFx1MzBGQ1x1MzA2N1x1OEE4RFx1OEEzQ1x1ODlFM1x1OTY2NCBcdUZGMEYgXHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDZFXHU5Njk5XHUzMDZCXHU5MDFBXHUzMDU5JztcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGJhbm5lclRleHQgPSAnXHU3OUZCXHU1MkQ1XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHU3QUVGXHUzMDZCXHU1QkM0XHUzMDYzXHUzMDVGXHU5Njk5XHUzMDZCXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDkyXHU5MDFBXHUzMDVEXHUzMDQ2JztcbiAgICAgIH1cbiAgICB9XG4gICAgcHV6emxlLnJ1bGVCYW5uZXIgPSBiYW5uZXJUZXh0IHx8IHVuZGVmaW5lZDtcblxuICAgIHRoaXMucnVsZUJhbm5lckVsLnRleHRDb250ZW50ID0gYmFubmVyVGV4dDtcbiAgICB0aGlzLnJ1bGVCYW5uZXJFbC5jbGFzc0xpc3QudG9nZ2xlKCdoaWRkZW4nLCBiYW5uZXJUZXh0Lmxlbmd0aCA9PT0gMCk7XG4gICAgdGhpcy5ydWxlQmFubmVyRWwuY2xhc3NMaXN0LnRvZ2dsZSgnbGlua2VkLXJ1bGUnLCBoYXNMaW5rZWQpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0SGFzUnVsZUJhbm5lcihiYW5uZXJUZXh0Lmxlbmd0aCA+IDApO1xuICAgIHJldHVybiB7IGhhc0xpbmtlZCwgaGFzS2V5LCBoYXNCbG9ja2VyIH07XG4gIH1cblxuICBwcml2YXRlIGxvYWRRdWVzdGlvbihxTnVtOiBudW1iZXIpOiB2b2lkIHtcbiAgICB0aGlzLnF1ZXN0aW9uTnVtYmVyID0gcU51bTtcbiAgICBpZiAodGhpcy5tb2RlID09PSAnZW5kbGVzcycpIHtcbiAgICAgIHRoaXMuZGlmZmljdWx0eSA9IHJlc29sdmVRdWVzdGlvbkRpZmZpY3VsdHkoJ2VuZGxlc3MnLCB0aGlzLmRpZmZpY3VsdHksIHFOdW0pO1xuICAgIH1cbiAgICB0aGlzLnB1enpsZVRpbWUgPSAwO1xuICAgIHRoaXMucHV6emxlID0gZ2VuZXJhdGVQdXp6bGUodGhpcy5hY3RpdmVTZWVkLCB0aGlzLm1vZGUsIHRoaXMuZGlmZmljdWx0eSwgcU51bSk7XG4gICAgdGhpcy5wdXp6bGVTdGF0ZSA9IGNyZWF0ZUluaXRpYWxTdGF0ZSh0aGlzLnB1enpsZSk7XG4gICAgdGhpcy5yZW5kZXJlci5yZXNldEZvclB1enpsZSh0aGlzLnB1enpsZSk7XG5cbiAgICBjb25zdCB7IGhhc0xpbmtlZCwgaGFzS2V5LCBoYXNCbG9ja2VyIH0gPSB0aGlzLmFwcGx5UnVsZUJhbm5lckZvclB1enpsZSh0aGlzLnB1enpsZSk7XG5cbiAgICB0aGlzLmJ0blJlc2V0LmNsYXNzTGlzdC5yZW1vdmUoJ3ByaW1hcnktcHVsc2UnKTtcbiAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSBudWxsO1xuICAgIHRoaXMucGVuZGluZ0Jsb2NrZXJJbXBhY3QgPSBudWxsO1xuICAgIHRoaXMudHJhbnNpdGlvblRpbWVyID0gMDtcblxuICAgIGlmIChxTnVtID09PSAxICYmIGhhc0Jsb2NrZXIpIHtcbiAgICAgIHRoaXMuc2V0RGlhbG9ndWUoJ1x1NEUwQVx1N0QxQVx1MzA2Rlx1NTkyN1x1NTc4Qlx1NTZERVx1OERFRlx1MzA2MFx1MzA4OFx1MzAwMlx1NUY4MFx1NUZBOVx1MzA1OVx1MzA4Qlx1MzA0QVx1OTBBQVx1OUI1NFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA2RVx1OTY5OVx1MzA5Mlx1ODk4Qlx1Njk3NVx1MzA4MVx1MzA2Nlx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA5Mlx1OTU4Qlx1MzA0NFx1MzA2Nlx1MzA1NFx1MzA4OVx1MzA5M1x1MzAwMicsICdub3JtYWwnKTtcbiAgICB9IGVsc2UgaWYgKHFOdW0gPT09IDEpIHtcbiAgICAgIHRoaXMuc2V0RGlhbG9ndWUoJ1x1MzA1NVx1MzA2Nlx1MzAwMVx1MzA2OVx1MzA2RVx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA0Qlx1MzA4OVx1OTU4Qlx1MzA1MVx1MzA4Qlx1RkYxRicsICdub3JtYWwnKTtcbiAgICB9IGVsc2UgaWYgKGhhc0Jsb2NrZXIgJiYgaGFzTGlua2VkKSB7XG4gICAgICB0aGlzLnNldERpYWxvZ3VlKCdcdTkwMjNcdTUyRDVcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwNjhcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkVcdTdENDRcdTMwN0ZcdTU0MDhcdTMwOEZcdTMwNUJcdTMwNjBcdTMwNkRcdTMwMDJcdTYyNEJcdTk4MDZcdTMwNjhcdTMwQkZcdTMwQTRcdTMwREZcdTMwRjNcdTMwQjBcdTMwNkVcdTRFMjFcdTY1QjlcdTMwOTJcdTdENDRcdTMwN0ZcdTdBQ0JcdTMwNjZcdTMwODhcdTMwNDZcdTMwMDInLCAnbm9ybWFsJyk7XG4gICAgfSBlbHNlIGlmIChoYXNCbG9ja2VyICYmIGhhc0tleSkge1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZSgnXHU4QThEXHU4QTNDXHUzMEFEXHUzMEZDXHUzMDY4XHUzMDRBXHU5MEFBXHU5QjU0XHUzMEQ2XHUzMEVEXHUzMEMzXHUzMEFGXHUzMDRDXHUzMDQyXHUzMDhCXHU1OTI3XHU1NzhCXHU1NkRFXHU4REVGXHUzMDYwXHUzMDZEXHUzMDAyXHUzMDdFXHUzMDVBXHUzMDZGXHU4NDNEXHUzMDYxXHU3NzQwXHUzMDQ0XHUzMDY2XHUzMEVCXHUzMEZDXHUzMEM4XHUzMDkyXHU2NTc0XHU3NDA2XHUzMDU3XHUzMDg4XHUzMDQ2XHUzMDAyJywgJ25vcm1hbCcpO1xuICAgIH0gZWxzZSBpZiAoaGFzQmxvY2tlcikge1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZSh0aGlzLnB1enpsZS5naW1taWNrSGludCwgJ25vcm1hbCcpO1xuICAgIH0gZWxzZSBpZiAoaGFzS2V5ICYmIGhhc0xpbmtlZCkge1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZSgnXHUzMEEyXHUzMEFGXHUzMEJCXHUzMEI5XHUzMEFEXHUzMEZDXHUzMDY4XHU5MDIzXHU1MkQ1XHUzMEI3XHUzMEUzXHUzMEMzXHUzMEJGXHUzMEZDXHUzMDZFXHU3RDQ0XHUzMDdGXHU1NDA4XHUzMDhGXHUzMDVCXHUzMDYwXHUzMDZEXHUzMDAyXHU1NkRFXHU4REVGXHUzMDZFXHU2MjRCXHU5ODA2XHUzMDkyXHU3RDQ0XHUzMDdGXHU3QUNCXHUzMDY2XHUzMDY2XHUzMDU0XHUzMDg5XHUzMDkzXHUzMDAyJywgJ25vcm1hbCcpO1xuICAgIH0gZWxzZSBpZiAoaGFzS2V5KSB7XG4gICAgICB0aGlzLnNldERpYWxvZ3VlKCdcdTMwRURcdTMwQzNcdTMwQUZcdTMwNTVcdTMwOENcdTMwNUZcdThFRTJcdTkwMDFcdTU2REVcdThERUZcdTMwNENcdTMwNDJcdTMwOEJcdTMwNkRcdTMwMDJcdTMwN0VcdTMwNUFcdTMwNkZcdTMwQTJcdTMwQUZcdTMwQkJcdTMwQjlcdTMwQURcdTMwRkNcdTMwOTJcdThBOERcdThBM0NcdTMwRERcdTMwRkNcdTMwQzhcdTMwNzhcdTVDMEVcdTMwNTNcdTMwNDZcdTMwMDInLCAnbm9ybWFsJyk7XG4gICAgfSBlbHNlIGlmIChoYXNMaW5rZWQpIHtcbiAgICAgIHRoaXMuc2V0RGlhbG9ndWUoJ1x1OTAyM1x1NTJENVx1MzA1OVx1MzA4Qlx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA0Q1x1MzA0Mlx1MzA4Qlx1MzA4OFx1MzA0Nlx1MzA2MFx1MzA2RFx1MzAwMlx1NTQwQ1x1MzA1OFx1ODI3Mlx1MzBGQlx1NjU4N1x1NUI1N1x1MzA2RVx1NjI0OVx1MzA5Mlx1MzA4OFx1MzA0Rlx1ODk4Qlx1MzA2Nlx1MzAwMicsICdub3JtYWwnKTtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZSh0aGlzLnB1enpsZS5naW1taWNrSGludCwgJ25vcm1hbCcpO1xuICAgIH1cbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVzZXRDdXJyZW50UHV6emxlKCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5wdXp6bGUgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIHRoaXMucHV6emxlVGltZSA9IDA7XG4gICAgdGhpcy5wdXp6bGVTdGF0ZSA9IGNyZWF0ZUluaXRpYWxTdGF0ZSh0aGlzLnB1enpsZSk7XG4gICAgdGhpcy5yZW5kZXJlci5yZXNldEZvclB1enpsZSh0aGlzLnB1enpsZSk7XG4gICAgdGhpcy5idG5SZXNldC5jbGFzc0xpc3QucmVtb3ZlKCdwcmltYXJ5LXB1bHNlJyk7XG4gICAgdGhpcy5wZW5kaW5nQWN0aW9uID0gbnVsbDtcbiAgICB0aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0ID0gbnVsbDtcbiAgICB0aGlzLnRyYW5zaXRpb25UaW1lciA9IDA7XG4gICAgdGhpcy5zZXREaWFsb2d1ZSgnXHU1NkRFXHU4REVGXHUzMDkyXHU1MjFEXHU2NzFGXHU3MkI2XHU2MTRCXHUzMDZCXHU2MjNCXHUzMDU3XHUzMDVGXHUzMDg4XHUzMDAyXHU4NDNEXHUzMDYxXHU3NzQwXHUzMDQ0XHUzMDY2XHUzMEVCXHUzMEZDXHUzMEM4XHUzMDkyXHU4OThCXHU3NkY0XHUzMDU3XHUzMDY2XHUzMDdGXHUzMDg4XHUzMDQ2XHUzMDAyJywgJ25vcm1hbCcpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJIaW50KCk6IHZvaWQge1xuICAgIGlmICghdGhpcy5wdXp6bGUgfHwgIXRoaXMucHV6emxlU3RhdGUgfHwgdGhpcy5zY3JlZW4gIT09ICdwbGF5aW5nJykgcmV0dXJuO1xuICAgIGlmICh0aGlzLnB1enpsZVN0YXRlLnN0YXR1cyAhPT0gJ2FjdGl2ZScpIHJldHVybjtcblxuICAgIGNvbnN0IG5leHRQaW4gPSBnZXRIaW50UGluKHRoaXMucHV6emxlLCB0aGlzLnB1enpsZVN0YXRlKTtcbiAgICBpZiAobmV4dFBpbikge1xuICAgICAgdGhpcy5yZW5kZXJlci5zZXRIaW50UGluKG5leHRQaW4pO1xuICAgICAgdGhpcy5hdWRpby5wbGF5SGludCgpO1xuICAgICAgY29uc3QgYmxvY2tlcnMgPSB0aGlzLnB1enpsZS5ibG9ja2VycyA/PyBbXTtcbiAgICAgIGlmIChibG9ja2Vycy5sZW5ndGggPiAwKSB7XG4gICAgICAgIGNvbnN0IHBpbk9iaiA9IHRoaXMucHV6emxlLnBpbnMuZmluZCgocCkgPT4gcC5pZCA9PT0gbmV4dFBpbik7XG4gICAgICAgIGNvbnN0IGd1YXJkc0Jsb2NrZXIgPSBCb29sZWFuKFxuICAgICAgICAgIHBpbk9iaiAmJiBibG9ja2Vycy5zb21lKChiKSA9PiBwaW5PYmouY2h1dGVJZHMuaW5jbHVkZXMoYi5jaHV0ZUlkKSksXG4gICAgICAgICk7XG4gICAgICAgIGlmIChndWFyZHNCbG9ja2VyKSB7XG4gICAgICAgICAgdGhpcy5zZXREaWFsb2d1ZShcbiAgICAgICAgICAgICdcdTMwNzVcdTMwODBcdTIwMjZcdTIwMjZcdTUxNDlcdTMwNjNcdTMwNjZcdTMwNDRcdTMwOEJcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwNjBcdTMwODhcdTMwMDJcdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNENcdTdBRUZcdTMwNzhcdTVCQzRcdTMwNjNcdTMwNjZcdTdERDFcdTMwNkVcdTkwMUFcdTkwNEVcdTY3QTBcdTMwNENcdTk1OEJcdTMwNDRcdTMwNUZcdTc3QUNcdTk1OTNcdTMwNkJcdTk1OEJcdTMwNDRcdTMwNjZcdTMwNTRcdTMwODlcdTMwOTNcdTMwMDInLFxuICAgICAgICAgICAgJ25vcm1hbCcsXG4gICAgICAgICAgKTtcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLnNldERpYWxvZ3VlKFxuICAgICAgICAgICAgJ1x1MzA3NVx1MzA4MFx1MjAyNlx1MjAyNlx1MzA3RVx1MzA1QVx1MzA2Rlx1NTE0OVx1MzA2M1x1MzA2Nlx1MzA0NFx1MzA4Qlx1MzBCN1x1MzBFM1x1MzBDM1x1MzBCRlx1MzBGQ1x1MzA2MFx1MzA4OFx1MzAwMlx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA5Mlx1OTAxQVx1MzA1OVx1NjY0Mlx1MzA2Rlx1MzA0QVx1OTBBQVx1OUI1NFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA0Q1x1N0FFRlx1MzA3OFx1NUJDNFx1MzA4Qlx1OTY5OVx1MzA5Mlx1NzJEOVx1MzA0QVx1MzA0Nlx1MzAwMicsXG4gICAgICAgICAgICAnbm9ybWFsJyxcbiAgICAgICAgICApO1xuICAgICAgICB9XG4gICAgICB9IGVsc2Uge1xuICAgICAgICB0aGlzLnNldERpYWxvZ3VlKCdcdTMwNzVcdTMwODBcdTIwMjZcdTIwMjZcdTMwN0VcdTMwNUFcdTMwNkZcdTUxNDlcdTMwNjNcdTMwNjZcdTMwNDRcdTMwOEJcdTMwQjdcdTMwRTNcdTMwQzNcdTMwQkZcdTMwRkNcdTMwOTJcdTk1OEJcdTMwNDRcdTMwNjZcdTMwN0ZcdTMwOEJcdTMwNjhcdTMwNDRcdTMwNDRcdTMwODhcdTMwMDInLCAnbm9ybWFsJyk7XG4gICAgICB9XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMucmVuZGVyZXIuc2V0SGludFBpbihudWxsKTtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUZhaWwoKTtcbiAgICAgIHRoaXMuYnRuUmVzZXQuY2xhc3NMaXN0LmFkZCgncHJpbWFyeS1wdWxzZScpO1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZSgnXHUzMDRBXHUzMDg0XHUzMDAxXHUzMDUzXHUzMDZFXHUzMDdFXHUzMDdFXHUzMDY3XHUzMDZGXHU2NTUxXHU1MUZBXHUzMDY3XHUzMDREXHUzMDZBXHUzMDQ0XHUzMDg4XHUzMDQ2XHUzMDYwXHUzMDZEXHUzMDAyXHUzMDBDXHUzMDg0XHUzMDhBXHU3NkY0XHUzMDU5XHUzMDBEXHUzMDkyXHU2MkJDXHUzMDU3XHUzMDY2XHUzMDdGXHUzMDg4XHUzMDQ2XHUzMDAyJywgJ2ZhaWwnKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGZvcm1hdEZhaWxEaWFsb2d1ZShyZWFzb246IFB1enpsZVN0YXRlWydmYWlsUmVhc29uJ10pOiBzdHJpbmcge1xuICAgIHN3aXRjaCAocmVhc29uKSB7XG4gICAgICBjYXNlICdsYXZhX2dlbSc6XG4gICAgICAgIHJldHVybiBgJHtNSURPUklfRkFJTH1cdTMwMDJcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwNjdcdTMwQzdcdTMwRkNcdTMwQkZcdTMwNENcdTc4MzRcdTY0MERcdTMwNTdcdTMwNUZcdTMwODhcdTMwMDJgO1xuICAgICAgY2FzZSAnbGF2YV9jaGVzdCc6XG4gICAgICAgIHJldHVybiBgJHtNSURPUklfRkFJTH1cdTMwMDJcdThENjRcdTcxQjFcdTMwQzFcdTMwQzNcdTMwRDdcdTMwNENcdTRGRERcdTVCNThcdTUxNDhTU0RcdTMwNkJcdTZENDFcdTMwOENcdThGQkNcdTMwOTNcdTMwNjBcdTMwNkRcdTMwMDJgO1xuICAgICAgY2FzZSAnYm9tYl9nZW0nOlxuICAgICAgICByZXR1cm4gYCR7TUlET1JJX0ZBSUx9XHUzMDAyXHU4RDY0XHUzMDQ0XHUzMEQwXHUzMEIwXHUzMDZCXHUzMEM3XHUzMEZDXHUzMEJGXHUzMDRDXHU3ODM0XHU1OENBXHUzMDU1XHUzMDhDXHUzMDVGXHUzMDg4XHUzMDAyYDtcbiAgICAgIGNhc2UgJ2JvbWJfY2hlc3QnOlxuICAgICAgICByZXR1cm4gYCR7TUlET1JJX0ZBSUx9XHUzMDAyXHU4RDY0XHUzMDQ0XHUzMEQwXHUzMEIwXHUzMDRDXHU0RkREXHU1QjU4XHU1MTQ4U1NEXHUzMDZCXHU0RkI1XHU1MTY1XHUzMDU3XHUzMDVGXHUzMDZEXHUzMDAyYDtcbiAgICAgIGNhc2UgJ2dlbV9kcmFpbic6XG4gICAgICAgIHJldHVybiBgJHtNSURPUklfRkFJTH1cdTMwMDJcdTMwQzdcdTMwRkNcdTMwQkZcdTMwNENcdTk2OTRcdTk2RTJcdTMwQjRcdTMwREZcdTdCQjFcdTMwNzhcdTg0M0RcdTMwNjFcdTMwNjZcdTMwNTdcdTMwN0VcdTMwNjNcdTMwNUZcdTMwODhcdTMwMDJgO1xuICAgICAgY2FzZSAna2V5X2xvc3QnOlxuICAgICAgICByZXR1cm4gYCR7TUlET1JJX0ZBSUx9XHUzMDAyXHUzMEEyXHUzMEFGXHUzMEJCXHUzMEI5XHUzMEFEXHUzMEZDXHUzMDkyXHU1OTMxXHUzMDYzXHUzMDY2XHUzMDU3XHUzMDdFXHUzMDYzXHUzMDVGXHUzMDZEXHUzMDAyYDtcbiAgICAgIGNhc2UgJ2Jsb2NrZXJfaGl0JzpcbiAgICAgICAgcmV0dXJuIGAke01JRE9SSV9GQUlMfVx1MzAwMlx1MzA0QVx1OTBBQVx1OUI1NFx1MzBENlx1MzBFRFx1MzBDM1x1MzBBRlx1MzA2Qlx1MzBDN1x1MzBGQ1x1MzBCRlx1MzA0Q1x1NjNBNVx1ODlFNlx1MzA1N1x1MzA1Rlx1MzA4OFx1MzAwMmA7XG4gICAgICBkZWZhdWx0OlxuICAgICAgICByZXR1cm4gTUlET1JJX0ZBSUw7XG4gICAgfVxuICB9XG5cbiAgcHVsbFBpbihwaW5JZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMuc2NyZWVuICE9PSAncGxheWluZycgfHwgIXRoaXMucHV6emxlIHx8ICF0aGlzLnB1enpsZVN0YXRlKSByZXR1cm4gZmFsc2U7XG4gICAgaWYgKHRoaXMucHV6emxlU3RhdGUuc3RhdHVzICE9PSAnYWN0aXZlJyB8fCB0aGlzLnBlbmRpbmdBY3Rpb24pIHJldHVybiBmYWxzZTtcblxuICAgIGNvbnN0IHBpbk9iaiA9IHRoaXMucHV6emxlLnBpbnMuZmluZCgocCkgPT4gcC5pZCA9PT0gcGluSWQpO1xuICAgIGlmICghcGluT2JqIHx8IHRoaXMucHV6emxlU3RhdGUucHVsbGVkUGlucy5oYXMocGluSWQpKSByZXR1cm4gZmFsc2U7XG5cbiAgICBjb25zdCB7IG5leHRTdGF0ZSwgZXZlbnRzIH0gPSBzaW11bGF0ZVBpblB1bGwodGhpcy5wdXp6bGUsIHRoaXMucHV6emxlU3RhdGUsIHBpbklkKTtcblxuICAgIC8vIENoZWNrIHJlYWwtdGltZSBtb3ZpbmcgYmxvY2tlciBjb250YWN0IE9OTFkgd2hlbiBhIGZsb3dpbmcgZGF0YSBmaWxlIG9yIGtleSBjcm9zc2VzIGEgYmxvY2tlciBjaHV0ZVxuICAgIGNvbnN0IGJsb2NrZXJzID0gdGhpcy5wdXp6bGUuYmxvY2tlcnMgPz8gW107XG4gICAgaWYgKGJsb2NrZXJzLmxlbmd0aCA+IDApIHtcbiAgICAgIGNvbnN0IGFycml2YWxEZWxheUJ5Q2hhbWJlclN1YiA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG4gICAgICBsZXQgaGl0SW5mbzoge1xuICAgICAgICBjaHV0ZUlkOiBzdHJpbmc7XG4gICAgICAgIHRQb3M6IG51bWJlcjtcbiAgICAgICAgc3Vic3RhbmNlOiAnZ2VtJyB8ICdrZXknO1xuICAgICAgICBoaXREZWxheTogbnVtYmVyO1xuICAgICAgICBpbXBhY3RYOiBudW1iZXI7XG4gICAgICAgIGltcGFjdFk6IG51bWJlcjtcbiAgICAgICAgZXZlbnRJbmRleDogbnVtYmVyO1xuICAgICAgfSB8IG51bGwgPSBudWxsO1xuXG4gICAgICBmb3IgKGxldCBpID0gMDsgaSA8IGV2ZW50cy5sZW5ndGg7IGkrKykge1xuICAgICAgICBjb25zdCBldiA9IGV2ZW50c1tpXTtcbiAgICAgICAgaWYgKGV2LnR5cGUgIT09ICdtb3ZlJyB8fCAhZXYuZnJvbSB8fCAhZXYudG8gfHwgIWV2LnN1YnN0YW5jZSkgY29udGludWU7XG4gICAgICAgIGNvbnN0IGR1ciA9IGV2LnN1YnN0YW5jZSA9PT0gJ3dhdGVyJyB8fCBldi5zdWJzdGFuY2UgPT09ICdsYXZhJyA/IDAuMzQgOiAwLjQwO1xuICAgICAgICBjb25zdCBmcm9tS2V5ID0gYCR7ZXYuZnJvbX18JHtldi5zdWJzdGFuY2V9YDtcbiAgICAgICAgY29uc3QgZGVsYXkgPSBhcnJpdmFsRGVsYXlCeUNoYW1iZXJTdWIuZ2V0KGZyb21LZXkpID8/IDA7XG5cbiAgICAgICAgaWYgKChldi5zdWJzdGFuY2UgPT09ICdnZW0nIHx8IGV2LnN1YnN0YW5jZSA9PT0gJ2tleScpICYmIGV2LmNodXRlSWQpIHtcbiAgICAgICAgICBjb25zdCBibGsgPSBibG9ja2Vycy5maW5kKChiKSA9PiBiLmNodXRlSWQgPT09IGV2LmNodXRlSWQpO1xuICAgICAgICAgIGlmIChibGspIHtcbiAgICAgICAgICAgIGNvbnN0IGhpdERlbGF5ID0gZGVsYXkgKyBibGsudFBvcyAqIGR1cjtcbiAgICAgICAgICAgIGNvbnN0IHNuYXAgPSBldmFsdWF0ZUJsb2NrZXJGb3JQdXp6bGUodGhpcy5wdXp6bGUsIGJsaywgdGhpcy5wdXp6bGVUaW1lICsgaGl0RGVsYXkpO1xuICAgICAgICAgICAgaWYgKHNuYXAgJiYgc25hcC5pc0Jsb2NraW5nKSB7XG4gICAgICAgICAgICAgIGhpdEluZm8gPSB7XG4gICAgICAgICAgICAgICAgY2h1dGVJZDogYmxrLmNodXRlSWQsXG4gICAgICAgICAgICAgICAgdFBvczogYmxrLnRQb3MsXG4gICAgICAgICAgICAgICAgc3Vic3RhbmNlOiBldi5zdWJzdGFuY2UsXG4gICAgICAgICAgICAgICAgaGl0RGVsYXksXG4gICAgICAgICAgICAgICAgaW1wYWN0WDogc25hcC5jcm9zc1gsXG4gICAgICAgICAgICAgICAgaW1wYWN0WTogc25hcC5jcm9zc1ksXG4gICAgICAgICAgICAgICAgZXZlbnRJbmRleDogaSxcbiAgICAgICAgICAgICAgfTtcbiAgICAgICAgICAgICAgYnJlYWs7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfVxuICAgICAgICB9XG4gICAgICAgIGFycml2YWxEZWxheUJ5Q2hhbWJlclN1Yi5zZXQoYCR7ZXYudG99fCR7ZXYuc3Vic3RhbmNlfWAsIGRlbGF5ICsgZHVyICogMC44NSk7XG4gICAgICB9XG5cbiAgICAgIGlmIChoaXRJbmZvKSB7XG4gICAgICAgIC8vIFNodXR0ZXIgb3BlbnMsIGRhdGEgZmxvd3MgZG93biB0aGUgY2h1dGUsIGFuZCB2aXNpYmx5IGNvbGxpZGVzIHdpdGggdGhlIG1vdmluZyBibG9jayFcbiAgICAgICAgY29uc3QgbGlua2VkSWRzID0gZ2V0TGlua2VkUGluSWRzKHRoaXMucHV6emxlLCBwaW5JZCk7XG4gICAgICAgIGZvciAoY29uc3QgaWQgb2YgbGlua2VkSWRzKSB7XG4gICAgICAgICAgdGhpcy5wdXp6bGVTdGF0ZS5wdWxsZWRQaW5zLmFkZChpZCk7XG4gICAgICAgIH1cbiAgICAgICAgY29uc3QgaGl0RXYgPSBldmVudHNbaGl0SW5mby5ldmVudEluZGV4XTtcbiAgICAgICAgaWYgKGhpdEV2LmZyb20gJiYgdGhpcy5wdXp6bGVTdGF0ZS5jb250ZW50c1toaXRFdi5mcm9tXSkge1xuICAgICAgICAgIGNvbnN0IGlkeCA9IHRoaXMucHV6emxlU3RhdGUuY29udGVudHNbaGl0RXYuZnJvbV0uaW5kZXhPZihoaXRJbmZvLnN1YnN0YW5jZSk7XG4gICAgICAgICAgaWYgKGlkeCA+PSAwKSB0aGlzLnB1enpsZVN0YXRlLmNvbnRlbnRzW2hpdEV2LmZyb21dLnNwbGljZShpZHgsIDEpO1xuICAgICAgICB9XG5cbiAgICAgICAgY29uc3QgZXZlbnRzVXBUb0hpdCA9IGV2ZW50cy5zbGljZSgwLCBoaXRJbmZvLmV2ZW50SW5kZXggKyAxKTtcbiAgICAgICAgdGhpcy5yZW5kZXJlci5zZXRIaW50UGluKG51bGwpO1xuICAgICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJFdmVudHModGhpcy5wdXp6bGUsIGV2ZW50c1VwVG9IaXQsIHtcbiAgICAgICAgICBjaHV0ZUlkOiBoaXRJbmZvLmNodXRlSWQsXG4gICAgICAgICAgbWF4VDogaGl0SW5mby50UG9zLFxuICAgICAgICAgIHN1YnN0YW5jZTogaGl0SW5mby5zdWJzdGFuY2UsXG4gICAgICAgIH0pO1xuICAgICAgICB0aGlzLmF1ZGlvLnBsYXlQaW5QdWxsKEJvb2xlYW4ocGluT2JqLmxpbmtHcm91cCkpO1xuICAgICAgICBpZiAodHlwZW9mIG5hdmlnYXRvciAhPT0gJ3VuZGVmaW5lZCcgJiYgbmF2aWdhdG9yLnZpYnJhdGUpIHtcbiAgICAgICAgICBuYXZpZ2F0b3IudmlicmF0ZSgxMik7XG4gICAgICAgIH1cblxuICAgICAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSAnYmxvY2tlcl9mYWlsJztcbiAgICAgICAgdGhpcy5wZW5kaW5nQmxvY2tlckltcGFjdCA9IHsgeDogaGl0SW5mby5pbXBhY3RYLCB5OiBoaXRJbmZvLmltcGFjdFkgfTtcbiAgICAgICAgdGhpcy50cmFuc2l0aW9uVGltZXIgPSBNYXRoLm1heCgwLjE0LCBoaXRJbmZvLmhpdERlbGF5KTtcbiAgICAgICAgdGhpcy5zeW5jSHVkKCk7XG4gICAgICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgICAgIHJldHVybiB0cnVlO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMucHV6emxlU3RhdGUgPSBuZXh0U3RhdGU7XG4gICAgdGhpcy5yZW5kZXJlci5zZXRIaW50UGluKG51bGwpO1xuICAgIHRoaXMucmVuZGVyZXIudHJpZ2dlckV2ZW50cyh0aGlzLnB1enpsZSwgZXZlbnRzKTtcblxuICAgIC8vIFRyaWdnZXIgZml0dGluZyBTRlhcbiAgICB0aGlzLmF1ZGlvLnBsYXlQaW5QdWxsKEJvb2xlYW4ocGluT2JqLmxpbmtHcm91cCkpO1xuICAgIGlmIChldmVudHMuc29tZSgoZSkgPT4gZS50eXBlID09PSAnbW92ZScgJiYgZS5zdWJzdGFuY2UgPT09ICd3YXRlcicpKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlXYXRlckZsb3coKTtcbiAgICB9XG4gICAgaWYgKGV2ZW50cy5zb21lKChlKSA9PiBlLnR5cGUgPT09ICdjb29sX3N0ZWFtJykpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheVN0ZWFtQ29vbCgpO1xuICAgIH1cbiAgICBpZiAoZXZlbnRzLnNvbWUoKGUpID0+IGUudHlwZSA9PT0gJ2tleV91bmxvY2snKSkge1xuICAgICAgdGhpcy5hdWRpby5wbGF5S2V5VW5sb2NrKCk7XG4gICAgfVxuICAgIGlmIChldmVudHMuc29tZSgoZSkgPT4gZS50eXBlID09PSAnZXhwbG9kZScpKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlCb21iRXhwbG9kZSgpO1xuICAgIH1cbiAgICBpZiAoZXZlbnRzLnNvbWUoKGUpID0+IGUudHlwZSA9PT0gJ2dlbV9jb2xsZWN0JykpIHtcbiAgICAgIHRoaXMuYXVkaW8ucGxheUdlbUNvbGxlY3QoKTtcbiAgICB9XG5cbiAgICAvLyBMaWdodCBoYXB0aWMgcHVsc2Ugb24gbW9iaWxlXG4gICAgaWYgKHR5cGVvZiBuYXZpZ2F0b3IgIT09ICd1bmRlZmluZWQnICYmIG5hdmlnYXRvci52aWJyYXRlKSB7XG4gICAgICBuYXZpZ2F0b3IudmlicmF0ZSgxMik7XG4gICAgfVxuXG4gICAgaWYgKG5leHRTdGF0ZS5zdGF0dXMgPT09ICd3b24nKSB7XG4gICAgICB0aGlzLnNjb3JlICs9IDE7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlDbGVhcigpO1xuICAgICAgdGhpcy5zZXREaWFsb2d1ZShNSURPUklfU1VDQ0VTUywgJ3N1Y2Nlc3MnKTtcbiAgICAgIHRoaXMucGVuZGluZ0FjdGlvbiA9ICduZXh0X3B1enpsZSc7XG4gICAgICB0aGlzLnRyYW5zaXRpb25UaW1lciA9IDAuODU7XG4gICAgICB2b2lkIHRoaXMucGVyc2lzdEJlc3RJZk5lZWRlZCgpO1xuICAgIH0gZWxzZSBpZiAobmV4dFN0YXRlLnN0YXR1cyA9PT0gJ2xvc3QnKSB7XG4gICAgICB0aGlzLmF1ZGlvLnBsYXlGYWlsKCk7XG4gICAgICB0aGlzLnNldERpYWxvZ3VlKHRoaXMuZm9ybWF0RmFpbERpYWxvZ3VlKG5leHRTdGF0ZS5mYWlsUmVhc29uKSwgJ2ZhaWwnKTtcbiAgICAgIHRoaXMuc2hvd0ZhaWxDdXQobmV4dFN0YXRlLmZhaWxSZWFzb24pO1xuICAgICAgcmV0dXJuIHRydWU7XG4gICAgfSBlbHNlIHtcbiAgICAgIC8vIENoZWNrIGlmIHBsYXllciBlbnRlcmVkIGEgZGVhZC1lbmQgKFx1OEE3MFx1MzA3RilcbiAgICAgIGNvbnN0IHNvbCA9IHNvbHZlRnJvbVN0YXRlKHRoaXMucHV6emxlLCBuZXh0U3RhdGUpO1xuICAgICAgaWYgKHNvbCA9PT0gbnVsbCkge1xuICAgICAgICB0aGlzLmJ0blJlc2V0LmNsYXNzTGlzdC5hZGQoJ3ByaW1hcnktcHVsc2UnKTtcbiAgICAgICAgdGhpcy5zZXREaWFsb2d1ZSgnXHUzMDRBXHUzMDg0XHUzMDAxXHUzMEM3XHUzMEZDXHUzMEJGXHU2NTUxXHU1MUZBXHUzMDRDXHU2MjRCXHU4QTcwXHUzMDdFXHUzMDhBXHUzMDZCXHUzMDZBXHUzMDYzXHUzMDVGXHUzMDZEXHUzMDAyXHUzMDBDXHUzMDg0XHUzMDhBXHU3NkY0XHUzMDU5XHUzMDBEXHUzMDY3XHU1MThEXHU2MzExXHU2MjI2XHUzMDY3XHUzMDREXHUzMDhCXHUzMDg4XHUzMDAyJywgJ2ZhaWwnKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICB0aGlzLnN5bmNIdWQoKTtcbiAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93RmFpbEN1dChyZWFzb24/OiBQdXp6bGVTdGF0ZVsnZmFpbFJlYXNvbiddKTogdm9pZCB7XG4gICAgdGhpcy5zY3JlZW4gPSAnZ2FtZW92ZXInO1xuICAgIHRoaXMucGVuZGluZ0FjdGlvbiA9IG51bGw7XG4gICAgdGhpcy5wZW5kaW5nQmxvY2tlckltcGFjdCA9IG51bGw7XG4gICAgdGhpcy50cmFuc2l0aW9uVGltZXIgPSAwO1xuICAgIGlmIChyZWFzb24gPT09ICdibG9ja2VyX2hpdCcpIHtcbiAgICAgIHRoaXMuZmFpbERpYWxvZ3VlRWwuaW5uZXJIVE1MID1cbiAgICAgICAgJ1x1NjBEQ1x1MzA1N1x1MzA0Qlx1MzA2M1x1MzA1Rlx1MzA2RFx1MzAwMVx1MzBBRFx1MzBERlx1MzAwMjxicj5cdTMwNEFcdTkwQUFcdTlCNTRcdTMwRDZcdTMwRURcdTMwQzNcdTMwQUZcdTMwNkJcdTYzQTVcdTg5RTZcdTMwNTdcdTMwNjZcdTMwNTdcdTMwN0VcdTMwNjNcdTMwNUZcdTMwODhcdTMwMDJcdTMwQkZcdTMwQTRcdTMwREZcdTMwRjNcdTMwQjBcdTMwOTJcdTg5OEJcdTMwNjZcdTMwODRcdTMwOEFcdTc2RjRcdTMwNURcdTMwNDZcdTMwNEJcdUZGMUYnO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmZhaWxEaWFsb2d1ZUVsLmlubmVySFRNTCA9ICdcdTYwRENcdTMwNTdcdTMwNEJcdTMwNjNcdTMwNUZcdTMwNkRcdTMwMDFcdTMwQURcdTMwREZcdTMwMDI8YnI+XHUzMDgyXHUzMDQ2XHU0RTAwXHU1RUE2XHUzMDg0XHUzMDYzXHUzMDY2XHUzMDdGXHUzMDhCXHUzMDRCXHUzMDQ0XHVGRjFGJztcbiAgICB9XG4gICAgdGhpcy5jb3VudGRvd25PdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmZhaWxPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHJldHJ5QWZ0ZXJGYWlsKCk6IHZvaWQge1xuICAgIHRoaXMuZmFpbE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ3JlbGF4ZWQnKSB7XG4gICAgICAvLyBcdTMwNThcdTMwNjNcdTMwNEZcdTMwOEFcdTMwRTJcdTMwRkNcdTMwQzlcdTMwNkVcdTU4MzRcdTU0MDhcdTMwNkZcdTU0MENcdTMwNThcdTU1NEZcdTk4NENcdTMwNEJcdTMwODlcdTMwODRcdTMwOEFcdTc2RjRcdTMwNTlcdUZGMDhcdTU0MENcdTRFMDBcdTMwQjdcdTMwRkNcdTMwQzlcdTMwRkJcdTU0MENcdTMwNThcdTMwRTJcdTMwRkNcdTMwQzlcdTMwNjhcdTk2RTNcdTY2MTNcdTVFQTZcdUZGMDlcbiAgICAgIHRoaXMuc2NyZWVuID0gJ3BsYXlpbmcnO1xuICAgICAgdGhpcy5wZW5kaW5nQWN0aW9uID0gbnVsbDtcbiAgICAgIHRoaXMudHJhbnNpdGlvblRpbWVyID0gMDtcbiAgICAgIHRoaXMubG9hZFF1ZXN0aW9uKHRoaXMucXVlc3Rpb25OdW1iZXIpO1xuICAgICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgICB9IGVsc2Uge1xuICAgICAgLy8gNjBcdTc5RDJcdTMwQzFcdTMwRTNcdTMwRUNcdTMwRjNcdTMwQjggLyBcdTMwQThcdTMwRjNcdTMwQzlcdTMwRUNcdTMwQjlcdTMwNkZcdTU0MENcdTRFMDBcdTMwQjdcdTMwRkNcdTMwQzlcdTMwRkJcdTU0MENcdTMwNThcdTMwRTJcdTMwRkNcdTMwQzlcdTMwNjhcdTk2RTNcdTY2MTNcdTVFQTZcdTMwNjdcdTUxOERcdTYzMTFcdTYyMjZcbiAgICAgIHRoaXMuc3RhcnRSdW4odGhpcy5tb2RlLCB0aGlzLmFjdGl2ZVNlZWQsIHRoaXMuZGlmZmljdWx0eSk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSBhc3luYyBwZXJzaXN0QmVzdElmTmVlZGVkKCk6IFByb21pc2U8dm9pZD4ge1xuICAgIGxldCBjaGFuZ2VkID0gZmFsc2U7XG4gICAgaWYgKHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZTYwJyAmJiB0aGlzLnNjb3JlID4gdGhpcy5yZWNvcmRzLmJlc3Q2MCkge1xuICAgICAgdGhpcy5yZWNvcmRzLmJlc3Q2MCA9IHRoaXMuc2NvcmU7XG4gICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKHRoaXMubW9kZSA9PT0gJ2VuZGxlc3MnICYmIHRoaXMuc2NvcmUgPiB0aGlzLnJlY29yZHMuYmVzdEVuZGxlc3MpIHtcbiAgICAgIHRoaXMucmVjb3Jkcy5iZXN0RW5kbGVzcyA9IHRoaXMuc2NvcmU7XG4gICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICB9IGVsc2UgaWYgKHRoaXMubW9kZSA9PT0gJ3JlbGF4ZWQnICYmIHRoaXMuc2NvcmUgPiB0aGlzLnJlY29yZHMuYmVzdFJlbGF4ZWQpIHtcbiAgICAgIHRoaXMucmVjb3Jkcy5iZXN0UmVsYXhlZCA9IHRoaXMuc2NvcmU7XG4gICAgICBjaGFuZ2VkID0gdHJ1ZTtcbiAgICB9XG4gICAgaWYgKGNoYW5nZWQpIHtcbiAgICAgIHRoaXMudXBkYXRlQmVzdERpc3BsYXkoKTtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IHNhdmVTdGF0ZSgnbWlkb3JpX3ZhdWx0X3JlY29yZHMnLCB0aGlzLnJlY29yZHMpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIC8vIGlnbm9yZSBzdG9yYWdlIGVycm9yc1xuICAgICAgfVxuICAgIH1cbiAgfVxuXG4gIHByaXZhdGUgZmluaXNoUnVuKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ2dhbWVvdmVyJztcbiAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSBudWxsO1xuICAgIHRoaXMuY291bnRkb3duT3ZlcmxheS5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLmZhaWxPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVzdWx0T3ZlcmxheS5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcblxuICAgIHZvaWQgdGhpcy5wZXJzaXN0QmVzdElmTmVlZGVkKCk7XG5cbiAgICBjb25zdCBiZXN0ID1cbiAgICAgIHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZTYwJ1xuICAgICAgICA/IHRoaXMucmVjb3Jkcy5iZXN0NjBcbiAgICAgICAgOiB0aGlzLm1vZGUgPT09ICdlbmRsZXNzJ1xuICAgICAgICAgID8gdGhpcy5yZWNvcmRzLmJlc3RFbmRsZXNzXG4gICAgICAgICAgOiB0aGlzLnJlY29yZHMuYmVzdFJlbGF4ZWQ7XG5cbiAgICB0aGlzLnJlc3VsdFRpdGxlLnRleHRDb250ZW50ID1cbiAgICAgIHRoaXMubW9kZSA9PT0gJ2NoYWxsZW5nZTYwJ1xuICAgICAgICA/ICc2MFx1NzlEMlx1MzBDN1x1MzBGQ1x1MzBCRlx1NjU1MVx1NTFGQSBcdTVCOENcdTRFODZcdUZGMDEnXG4gICAgICAgIDogdGhpcy5tb2RlID09PSAnZW5kbGVzcydcbiAgICAgICAgICA/ICdcdTMwQThcdTMwRjNcdTMwQzlcdTMwRUNcdTMwQjlcdTY1NTFcdTUxRkEgXHU3RDUwXHU2NzlDJ1xuICAgICAgICAgIDogJ1x1MzA1OFx1MzA2M1x1MzA0Rlx1MzA4QVx1NjU1MVx1NTFGQSBcdTdENTBcdTY3OUMnO1xuXG4gICAgdGhpcy5yZXN1bHRTY29yZS50ZXh0Q29udGVudCA9IGAke3RoaXMuc2NvcmV9XHU0RUY2YDtcbiAgICB0aGlzLnJlc3VsdEJlc3QudGV4dENvbnRlbnQgPSBgJHtiZXN0fVx1NEVGNmA7XG4gICAgdGhpcy5yZXN1bHRTZWVkLnRleHRDb250ZW50ID0gdGhpcy5hY3RpdmVTZWVkO1xuXG4gICAgaWYgKHRoaXMuc2NvcmUgPj0gNSkge1xuICAgICAgdGhpcy5yZXN1bHREaWFsb2d1ZS50ZXh0Q29udGVudCA9IGAke01JRE9SSV9TVUNDRVNTfVx1MzAwMlx1ODk4Qlx1NEU4Qlx1MzA2QVx1MzBDN1x1MzBGQ1x1MzBCRlx1NjU1MVx1NTFGQVx1MzA2MFx1MzA2M1x1MzA1Rlx1MzA4OFx1MzAwMmA7XG4gICAgfSBlbHNlIGlmICh0aGlzLnNjb3JlID49IDEpIHtcbiAgICAgIHRoaXMucmVzdWx0RGlhbG9ndWUudGV4dENvbnRlbnQgPSBgJHtNSURPUklfU1VDQ0VTU31cdTMwMDJcdTU0MENcdTMwNThTRUVEXHUzMDY3XHUzMDU1XHUzMDg5XHUzMDZCXHU2NTUxXHU1MUZBXHU2NTcwXHUzMDkyXHU0RjM4XHUzMDcwXHUzMDU3XHUzMDY2XHUzMDdGXHUzMDhCXHUzMDRCXHUzMDQ0XHVGRjFGYDtcbiAgICB9IGVsc2Uge1xuICAgICAgdGhpcy5yZXN1bHREaWFsb2d1ZS50ZXh0Q29udGVudCA9IGAke01JRE9SSV9GQUlMfVx1MzAwMlx1NTZERVx1OERFRlx1MzA2RVx1OTgwNlx1NzU2QVx1MzA5Mlx1ODk4Qlx1NzZGNFx1MzA1Qlx1MzA3MFx1NkIyMVx1MzA2Rlx1MzA0RFx1MzA2M1x1MzA2OFx1NjU1MVx1NTFGQVx1MzA2N1x1MzA0RFx1MzA4Qlx1MzA4OFx1MzAwMmA7XG4gICAgfVxuXG4gICAgdGhpcy5zeW5jV2luZG93U3RhdGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgc2hvd1RpdGxlKCk6IHZvaWQge1xuICAgIHRoaXMuc2NyZWVuID0gJ3RpdGxlJztcbiAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSBudWxsO1xuICAgIHRoaXMuY2xvc2VDb25maXJtTW9kYWwoKTtcbiAgICB0aGlzLmhpZGVTYXZlVG9hc3QoKTtcbiAgICB0aGlzLmNvdW50ZG93bk92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5yZXN1bHRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZmFpbE92ZXJsYXkuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5odWRPdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMudGl0bGVPdmVybGF5LmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0VGl0bGVNb2RlKHRydWUpO1xuICAgIHRoaXMucmVuZGVyZXIuc2V0SGFzU3VzcGVuZEJhcihmYWxzZSk7XG4gICAgZG9jdW1lbnQucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5tb2RlLWJ0bicpLmZvckVhY2goKGIpID0+IHtcbiAgICAgIGIuY2xhc3NMaXN0LnRvZ2dsZSgnYWN0aXZlJywgYi5kYXRhc2V0Lm1vZGUgPT09IHRoaXMubW9kZSk7XG4gICAgfSk7XG4gICAgdGhpcy5kaWZmUm93LmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsIHRoaXMubW9kZSAhPT0gJ3JlbGF4ZWQnKTtcbiAgICB0aGlzLnVwZGF0ZUJlc3REaXNwbGF5KCk7XG4gICAgdGhpcy5yZW5kZXJFbmRsZXNzUmVzdW1lVUkoKTtcbiAgICBpZiAoIXRoaXMuZW5kbGVzc1NhdmVIeWRyYXRlZCB8fCB0aGlzLmVuZGxlc3NTYXZlID09PSBudWxsKSB7XG4gICAgICB2b2lkIHRoaXMuaHlkcmF0ZUVuZGxlc3NTYXZlKCk7XG4gICAgfVxuICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNIdWQoKTogdm9pZCB7XG4gICAgdGhpcy5odWRRbnVtLnRleHRDb250ZW50ID0gU3RyaW5nKHRoaXMucXVlc3Rpb25OdW1iZXIpO1xuICAgIHRoaXMuaHVkU2NvcmUudGV4dENvbnRlbnQgPSBTdHJpbmcodGhpcy5zY29yZSk7XG4gICAgdGhpcy5odWRUaW1lci50ZXh0Q29udGVudCA9IE1hdGgubWF4KDAsIHRoaXMudGltZVJlbWFpbmluZykudG9GaXhlZCgxKTtcbiAgICB0aGlzLmh1ZFRpbWVyUGlsbC5jbGFzc0xpc3QudG9nZ2xlKCd0aW1lci13YXJuJywgdGhpcy50aW1lUmVtYWluaW5nIDw9IDEwKTtcbiAgfVxuXG4gIHByaXZhdGUgc3RlcChkdDogbnVtYmVyKTogdm9pZCB7XG4gICAgaWYgKHRoaXMucGF1c2VkIHx8IHRoaXMubW9kYWxQYXVzZWQpIHJldHVybjtcblxuICAgIHRoaXMucmVuZGVyZXIudXBkYXRlKGR0LCB0aGlzLnB1enpsZSwgdGhpcy5wdXp6bGVTdGF0ZSk7XG5cbiAgICBpZiAodGhpcy5zY3JlZW4gPT09ICdjb3VudGRvd24nKSB7XG4gICAgICB0aGlzLmNvdW50ZG93bkxlZnQgLT0gZHQ7XG4gICAgICBjb25zdCBjdXJJbnQgPSBNYXRoLmNlaWwodGhpcy5jb3VudGRvd25MZWZ0KTtcbiAgICAgIGlmIChjdXJJbnQgIT09IHRoaXMubGFzdENvdW50ZG93bkludCAmJiBjdXJJbnQgPj0gMSkge1xuICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25JbnQgPSBjdXJJbnQ7XG4gICAgICAgIHRoaXMuY291bnRkb3duTnVtLnRleHRDb250ZW50ID0gU3RyaW5nKGN1ckludCk7XG4gICAgICAgIHRoaXMuYXVkaW8ucGxheUNvdW50ZG93bihmYWxzZSk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5jb3VudGRvd25MZWZ0IDw9IDApIHtcbiAgICAgICAgdGhpcy5jb3VudGRvd25PdmVybGF5LmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgICAgICB0aGlzLnNjcmVlbiA9ICdwbGF5aW5nJztcbiAgICAgICAgdGhpcy5hdWRpby5wbGF5Q291bnRkb3duKHRydWUpO1xuICAgICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnNjcmVlbiA9PT0gJ3BsYXlpbmcnKSB7XG4gICAgICB0aGlzLnB1enpsZVRpbWUgKz0gZHQ7XG5cbiAgICAgIGlmICh0aGlzLm1vZGUgPT09ICdjaGFsbGVuZ2U2MCcpIHtcbiAgICAgICAgdGhpcy50aW1lUmVtYWluaW5nIC09IGR0O1xuICAgICAgICBpZiAodGhpcy50aW1lUmVtYWluaW5nIDw9IDApIHtcbiAgICAgICAgICB0aGlzLnRpbWVSZW1haW5pbmcgPSAwO1xuICAgICAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgICAgIHRoaXMuZmluaXNoUnVuKCk7XG4gICAgICAgICAgcmV0dXJuO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuc3luY0h1ZCgpO1xuICAgICAgfVxuXG4gICAgICBpZiAodGhpcy5wZW5kaW5nQWN0aW9uKSB7XG4gICAgICAgIHRoaXMudHJhbnNpdGlvblRpbWVyIC09IGR0O1xuICAgICAgICBpZiAodGhpcy50cmFuc2l0aW9uVGltZXIgPD0gMCkge1xuICAgICAgICAgIGNvbnN0IGFjdCA9IHRoaXMucGVuZGluZ0FjdGlvbjtcbiAgICAgICAgICB0aGlzLnBlbmRpbmdBY3Rpb24gPSBudWxsO1xuICAgICAgICAgIGlmIChhY3QgPT09ICduZXh0X3B1enpsZScpIHtcbiAgICAgICAgICAgIHRoaXMubG9hZFF1ZXN0aW9uKHRoaXMucXVlc3Rpb25OdW1iZXIgKyAxKTtcbiAgICAgICAgICB9IGVsc2UgaWYgKGFjdCA9PT0gJ3Jlc2V0X3B1enpsZScpIHtcbiAgICAgICAgICAgIHRoaXMucmVzZXRDdXJyZW50UHV6emxlKCk7XG4gICAgICAgICAgfSBlbHNlIGlmIChhY3QgPT09ICdibG9ja2VyX2ZhaWwnKSB7XG4gICAgICAgICAgICBpZiAodGhpcy5wZW5kaW5nQmxvY2tlckltcGFjdCkge1xuICAgICAgICAgICAgICB0aGlzLnJlbmRlcmVyLnRyaWdnZXJCbG9ja2VySW1wYWN0KFxuICAgICAgICAgICAgICAgIHRoaXMucGVuZGluZ0Jsb2NrZXJJbXBhY3QueCxcbiAgICAgICAgICAgICAgICB0aGlzLnBlbmRpbmdCbG9ja2VySW1wYWN0LnksXG4gICAgICAgICAgICAgICk7XG4gICAgICAgICAgICAgIHRoaXMucGVuZGluZ0Jsb2NrZXJJbXBhY3QgPSBudWxsO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKHRoaXMucHV6emxlU3RhdGUpIHtcbiAgICAgICAgICAgICAgdGhpcy5wdXp6bGVTdGF0ZS5zdGF0dXMgPSAnbG9zdCc7XG4gICAgICAgICAgICAgIHRoaXMucHV6emxlU3RhdGUuZmFpbFJlYXNvbiA9ICdibG9ja2VyX2hpdCc7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgICB0aGlzLmF1ZGlvLnBsYXlCb21iRXhwbG9kZSgpO1xuICAgICAgICAgICAgdGhpcy5hdWRpby5wbGF5RmFpbCgpO1xuICAgICAgICAgICAgdGhpcy5zZXREaWFsb2d1ZSh0aGlzLmZvcm1hdEZhaWxEaWFsb2d1ZSgnYmxvY2tlcl9oaXQnKSwgJ2ZhaWwnKTtcbiAgICAgICAgICAgIHRoaXMuc2hvd0ZhaWxDdXQoJ2Jsb2NrZXJfaGl0Jyk7XG4gICAgICAgICAgICByZXR1cm47XG4gICAgICAgICAgfVxuICAgICAgICAgIHRoaXMuc3luY1dpbmRvd1N0YXRlKCk7XG4gICAgICAgIH1cbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGxvb3Aobm93TXM6IG51bWJlcik6IHZvaWQge1xuICAgIGNvbnN0IGR0ID0gTWF0aC5taW4oMC4wNSwgTWF0aC5tYXgoMCwgKG5vd01zIC0gdGhpcy5sYXN0RnJhbWVNcykgLyAxMDAwKSk7XG4gICAgdGhpcy5sYXN0RnJhbWVNcyA9IG5vd01zO1xuXG4gICAgdGhpcy5zdGVwKGR0KTtcbiAgICB0aGlzLnJlbmRlcmVyLnJlbmRlcih0aGlzLnB1enpsZSwgdGhpcy5wdXp6bGVTdGF0ZSwgdGhpcy5wdXp6bGVUaW1lKTtcbiAgICByZXF1ZXN0QW5pbWF0aW9uRnJhbWUoKHQpID0+IHRoaXMubG9vcCh0KSk7XG4gIH1cblxuICBwcml2YXRlIHN5bmNXaW5kb3dTdGF0ZSgpOiB2b2lkIHtcbiAgICBpZiAoIXdpbmRvdy5nYW1lKSByZXR1cm47XG4gICAgY29uc3QgcHVsbGVkID0gdGhpcy5wdXp6bGVTdGF0ZSA/IEFycmF5LmZyb20odGhpcy5wdXp6bGVTdGF0ZS5wdWxsZWRQaW5zKSA6IFtdO1xuICAgIGNvbnN0IGF2YWlsYWJsZSA9IHRoaXMucHV6emxlXG4gICAgICA/IHRoaXMucHV6emxlLnBpbnNcbiAgICAgICAgICAuZmlsdGVyKChwKSA9PiAhdGhpcy5wdXp6bGVTdGF0ZT8ucHVsbGVkUGlucy5oYXMocC5pZCkpXG4gICAgICAgICAgLm1hcCgocCkgPT4gcC5pZClcbiAgICAgIDogW107XG5cbiAgICBjb25zdCBjbG9uZWRDb250ZW50czogUmVjb3JkPHN0cmluZywgU3Vic3RhbmNlW10+ID0ge307XG4gICAgaWYgKHRoaXMucHV6emxlU3RhdGUpIHtcbiAgICAgIGZvciAoY29uc3QgW2ssIHZdIG9mIE9iamVjdC5lbnRyaWVzKHRoaXMucHV6emxlU3RhdGUuY29udGVudHMpKSB7XG4gICAgICAgIGNsb25lZENvbnRlbnRzW2tdID0gWy4uLnZdO1xuICAgICAgfVxuICAgIH1cblxuICAgIHdpbmRvdy5nYW1lLnN0YXRlID0ge1xuICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgIG1vZGU6IHRoaXMubW9kZSxcbiAgICAgIGRpZmZpY3VsdHk6IHRoaXMuZGlmZmljdWx0eSxcbiAgICAgIHNlZWQ6IHRoaXMuYWN0aXZlU2VlZCxcbiAgICAgIHNjb3JlOiB0aGlzLnNjb3JlLFxuICAgICAgbGl2ZXM6IDEsXG4gICAgICBxdWVzdGlvbk51bWJlcjogdGhpcy5xdWVzdGlvbk51bWJlcixcbiAgICAgIHRpbWVSZW1haW5pbmc6IE51bWJlcih0aGlzLnRpbWVSZW1haW5pbmcudG9GaXhlZCgyKSksXG4gICAgICBwdXp6bGVUaW1lOiBOdW1iZXIodGhpcy5wdXp6bGVUaW1lLnRvRml4ZWQoMykpLFxuICAgICAgcHV6emxlU3RhdHVzOiB0aGlzLnB1enpsZVN0YXRlPy5zdGF0dXMgPz8gJ2FjdGl2ZScsXG4gICAgICBwdWxsZWRQaW5zOiBwdWxsZWQsXG4gICAgICBhdmFpbGFibGVQaW5zOiBhdmFpbGFibGUsXG4gICAgICBwaW5OdW1iZXJNYXA6IHRoaXMucmVuZGVyZXIuZ2V0UGluTnVtYmVyTWFwKCksXG4gICAgICBzb2x1dGlvbjogdGhpcy5wdXp6bGUgPyBbLi4udGhpcy5wdXp6bGUuc29sdXRpb25dIDogW10sXG4gICAgICBhcmNoZXR5cGVJZDogdGhpcy5wdXp6bGU/LmFyY2hldHlwZUlkID8/ICcnLFxuICAgICAgaXNvbW9ycGhpc21TaWc6IHRoaXMucHV6emxlPy5pc29tb3JwaGlzbVNpZyA/PyAnJyxcbiAgICAgIG9wZW5pbmdSb2xlOiB0aGlzLnB1enpsZT8ub3BlbmluZ1JvbGUgPz8gJycsXG4gICAgICBzb2x1dGlvblBhdHRlcm46IHRoaXMucHV6emxlPy5zb2x1dGlvblBhdHRlcm4gPz8gJycsXG4gICAgICBydWxlQmFubmVyOiB0aGlzLnB1enpsZT8ucnVsZUJhbm5lciA/PyAnJyxcbiAgICAgIGtleVVubG9ja2VkOiB0aGlzLnB1enpsZVN0YXRlPy5rZXlVbmxvY2tlZCA/PyBmYWxzZSxcbiAgICAgIGlzTGFyZ2VNYXA6IEJvb2xlYW4odGhpcy5wdXp6bGU/LmlzTGFyZ2VNYXApLFxuICAgICAgYmxvY2tlckNvdW50OiB0aGlzLnB1enpsZT8uYmxvY2tlcnM/Lmxlbmd0aCA/PyAwLFxuICAgICAgaGFzRW5kbGVzc1NhdmU6IHRoaXMuZW5kbGVzc1NhdmUgIT09IG51bGwsXG4gICAgICBlbmRsZXNzU2F2ZUh5ZHJhdGVkOiB0aGlzLmVuZGxlc3NTYXZlSHlkcmF0ZWQsXG4gICAgICBjb250ZW50czogY2xvbmVkQ29udGVudHMsXG4gICAgICB0cmF2ZWxpbmdDb3VudDogdGhpcy5yZW5kZXJlci5nZXRUcmF2ZWxpbmdDb3VudCgpLFxuICAgICAgcGxheWVyOiB7IHg6IDAsIHk6IDAgfSxcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBleHBvc2VXaW5kb3dHYW1lKCk6IHZvaWQge1xuICAgIHdpbmRvdy5nYW1lID0ge1xuICAgICAgc3RhdGU6IHtcbiAgICAgICAgc2NyZWVuOiB0aGlzLnNjcmVlbixcbiAgICAgICAgbW9kZTogdGhpcy5tb2RlLFxuICAgICAgICBkaWZmaWN1bHR5OiB0aGlzLmRpZmZpY3VsdHksXG4gICAgICAgIHNlZWQ6IHRoaXMuYWN0aXZlU2VlZCxcbiAgICAgICAgc2NvcmU6IHRoaXMuc2NvcmUsXG4gICAgICAgIGxpdmVzOiAxLFxuICAgICAgICBxdWVzdGlvbk51bWJlcjogdGhpcy5xdWVzdGlvbk51bWJlcixcbiAgICAgICAgdGltZVJlbWFpbmluZzogdGhpcy50aW1lUmVtYWluaW5nLFxuICAgICAgICBwdXp6bGVUaW1lOiAwLFxuICAgICAgICBwdXp6bGVTdGF0dXM6ICdhY3RpdmUnLFxuICAgICAgICBwdWxsZWRQaW5zOiBbXSxcbiAgICAgICAgYXZhaWxhYmxlUGluczogW10sXG4gICAgICAgIHBpbk51bWJlck1hcDoge30sXG4gICAgICAgIHNvbHV0aW9uOiBbXSxcbiAgICAgICAgYXJjaGV0eXBlSWQ6ICcnLFxuICAgICAgICBpc29tb3JwaGlzbVNpZzogJycsXG4gICAgICAgIG9wZW5pbmdSb2xlOiAnJyxcbiAgICAgICAgc29sdXRpb25QYXR0ZXJuOiAnJyxcbiAgICAgICAgcnVsZUJhbm5lcjogJycsXG4gICAgICAgIGtleVVubG9ja2VkOiBmYWxzZSxcbiAgICAgICAgaXNMYXJnZU1hcDogZmFsc2UsXG4gICAgICAgIGJsb2NrZXJDb3VudDogMCxcbiAgICAgICAgcGxheWVyOiB7IHg6IDAsIHk6IDAgfSxcbiAgICAgIH0sXG4gICAgICBzaW06IChzZWNvbmRzOiBudW1iZXIpID0+IHtcbiAgICAgICAgY29uc3Qgc3RlcHMgPSBNYXRoLm1heCgxLCBNYXRoLmNlaWwoc2Vjb25kcyAvIDAuMDE2KSk7XG4gICAgICAgIGNvbnN0IGR0ID0gc2Vjb25kcyAvIHN0ZXBzO1xuICAgICAgICBmb3IgKGxldCBpID0gMDsgaSA8IHN0ZXBzOyBpKyspIHtcbiAgICAgICAgICB0aGlzLnN0ZXAoZHQpO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMucmVuZGVyZXIucmVuZGVyKHRoaXMucHV6emxlLCB0aGlzLnB1enpsZVN0YXRlLCB0aGlzLnB1enpsZVRpbWUpO1xuICAgICAgICB0aGlzLnN5bmNXaW5kb3dTdGF0ZSgpO1xuICAgICAgfSxcbiAgICAgIHBhdXNlOiAoKSA9PiB7XG4gICAgICAgIHRoaXMucGF1c2VkID0gdHJ1ZTtcbiAgICAgIH0sXG4gICAgICByZXN1bWU6ICgpID0+IHtcbiAgICAgICAgdGhpcy5wYXVzZWQgPSBmYWxzZTtcbiAgICAgIH0sXG4gICAgICBwdWxsUGluOiAocGluSWQ6IHN0cmluZykgPT4gdGhpcy5wdWxsUGluKHBpbklkKSxcbiAgICAgIHN0YXJ0TW9kZTogKG1vZGU6IEdhbWVNb2RlLCBzZWVkPzogc3RyaW5nLCBkaWZmaWN1bHR5PzogRGlmZmljdWx0eSkgPT4ge1xuICAgICAgICBjb25zdCByZXNvbHZlZCA9IHJlc29sdmVTZWVkSW5wdXQoc2VlZCA/PyB0aGlzLnNlZWRJbnB1dC52YWx1ZSk7XG4gICAgICAgIHRoaXMuc3RhcnRSdW4obW9kZSwgcmVzb2x2ZWQsIGRpZmZpY3VsdHkgPz8gdGhpcy5kaWZmaWN1bHR5KTtcbiAgICAgIH0sXG4gICAgfTtcbiAgfVxufVxuXG5kb2N1bWVudC5hZGRFdmVudExpc3RlbmVyKCdET01Db250ZW50TG9hZGVkJywgKCkgPT4ge1xuICBuZXcgTWlkb3JpVmF1bHRHYW1lKCk7XG59KTtcbiJdLAogICJtYXBwaW5ncyI6ICI7O0FBNERBLE1BQU0sMEJBQTBCO0FBR2hDLE1BQU0sbUJBQW1CLG9CQUFJLFFBQTJCO0FBRXhELFdBQVMsZ0JBQThDO0FBQ3JELFdBQVEsV0FBK0M7QUFBQSxFQUN6RDtBQUVBLFdBQVMsZ0JBQ1AsU0FDQSxJQUNZO0FBQ1osUUFBSSxpQkFBaUIsSUFBSSxPQUFPLEdBQUc7QUFDakMsYUFBTyxRQUFRLE9BQU8sSUFBSSxNQUFNLHdCQUF3QixDQUFDO0FBQUEsSUFDM0Q7QUFDQSxXQUFPLElBQUksUUFBVyxDQUFDLFNBQVMsV0FBVztBQUN6QyxVQUFJLFVBQVU7QUFDZCxZQUFNLFFBQVEsV0FBVyxNQUFNO0FBQzdCLFlBQUksUUFBUztBQUNiLGtCQUFVO0FBQ1YseUJBQWlCLElBQUksT0FBTztBQUM1QixnQkFBUTtBQUFBLFVBQ047QUFBQSxRQUNGO0FBQ0EsZUFBTyxJQUFJLE1BQU0sd0JBQXdCLENBQUM7QUFBQSxNQUM1QyxHQUFHLHVCQUF1QjtBQUUxQixjQUFRLFFBQVEsRUFDYixLQUFLLEVBQUUsRUFDUDtBQUFBLFFBQ0MsQ0FBQyxVQUFVO0FBQ1QsdUJBQWEsS0FBSztBQUNsQixjQUFJLENBQUMsU0FBUztBQUNaLHNCQUFVO0FBQ1Ysb0JBQVEsS0FBSztBQUFBLFVBQ2Y7QUFBQSxRQUNGO0FBQUEsUUFDQSxDQUFDLFFBQVE7QUFDUCx1QkFBYSxLQUFLO0FBQ2xCLGNBQUksQ0FBQyxTQUFTO0FBQ1osc0JBQVU7QUFDVixtQkFBTyxHQUFHO0FBQUEsVUFDWjtBQUFBLFFBQ0Y7QUFBQSxNQUNGO0FBQUEsSUFDSixDQUFDO0FBQUEsRUFDSDtBQUVBLFdBQVMsaUJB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RyxHQUFHLEVBQUU7QUFBQSxNQUN2QjtBQUFBLElBQ0Y7QUFBQSxJQUVRLG1CQUF5QjtBQUMvQixhQUFPLE9BQU87QUFBQSxRQUNaLE9BQU87QUFBQSxVQUNMLFFBQVEsS0FBSztBQUFBLFVBQ2IsTUFBTSxLQUFLO0FBQUEsVUFDWCxZQUFZLEtBQUs7QUFBQSxVQUNqQixNQUFNLEtBQUs7QUFBQSxVQUNYLE9BQU8sS0FBSztBQUFBLFVBQ1osT0FBTztBQUFBLFVBQ1AsZ0JBQWdCLEtBQUs7QUFBQSxVQUNyQixlQUFlLEtBQUs7QUFBQSxVQUNwQixZQUFZO0FBQUEsVUFDWixjQUFjO0FBQUEsVUFDZCxZQUFZLENBQUM7QUFBQSxVQUNiLGVBQWUsQ0FBQztBQUFBLFVBQ2hCLGNBQWMsQ0FBQztBQUFBLFVBQ2YsVUFBVSxDQUFDO0FBQUEsVUFDWCxhQUFhO0FBQUEsVUFDYixnQkFBZ0I7QUFBQSxVQUNoQixhQUFhO0FBQUEsVUFDYixpQkFBaUI7QUFBQSxVQUNqQixZQUFZO0FBQUEsVUFDWixhQUFhO0FBQUEsVUFDYixZQUFZO0FBQUEsVUFDWixjQUFjO0FBQUEsVUFDZCxRQUFRLEVBQUUsR0FBRyxHQUFHLEdBQUcsRUFBRTtBQUFBLFFBQ3ZCO0FBQUEsUUFDQSxLQUFLLENBQUMsWUFBb0I7QUFDeEIsZ0JBQU0sUUFBUSxLQUFLLElBQUksR0FBRyxLQUFLLEtBQUssVUFBVSxLQUFLLENBQUM7QUFDcEQsZ0JBQU0sS0FBSyxVQUFVO0FBQ3JCLG1CQUFTLElBQUksR0FBRyxJQUFJLE9BQU8sS0FBSztBQUM5QixpQkFBSyxLQUFLLEVBQUU7QUFBQSxVQUNkO0FBQ0EsZUFBSyxTQUFTLE9BQU8sS0FBSyxRQUFRLEtBQUssYUFBYSxLQUFLLFVBQVU7QUFDbkUsZUFBSyxnQkFBZ0I7QUFBQSxRQUN2QjtBQUFBLFFBQ0EsT0FBTyxNQUFNO0FBQ1gsZUFBSyxTQUFTO0FBQUEsUUFDaEI7QUFBQSxRQUNBLFFBQVEsTUFBTTtBQUNaLGVBQUssU0FBUztBQUFBLFFBQ2hCO0FBQUEsUUFDQSxTQUFTLENBQUMsVUFBa0IsS0FBSyxRQUFRLEtBQUs7QUFBQSxRQUM5QyxXQUFXLENBQUMsTUFBZ0IsTUFBZSxlQUE0QjtBQUNyRSxnQkFBTSxXQUFXLGlCQUFpQixRQUFRLEtBQUssVUFBVSxLQUFLO0FBQzlELGVBQUssU0FBUyxNQUFNLFVBQVUsY0FBYyxLQUFLLFVBQVU7QUFBQSxRQUM3RDtBQUFBLE1BQ0Y7QUFBQSxJQUNGO0FBQUEsRUFDRjtBQUVBLFdBQVMsaUJBQWlCLG9CQUFvQixNQUFNO0FBQ2xELFFBQUksZ0JBQWdCO0FBQUEsRUFDdEIsQ0FBQzsiLAogICJuYW1lcyI6IFsicGluIiwgImluaXQiLCAicGluIl0KfQo=
