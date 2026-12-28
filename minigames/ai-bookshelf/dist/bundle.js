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
  var StudySfx = class {
    audio;
    noiseBuffer = null;
    constructor() {
      this.audio = createAudio({
        bgmVolume: 0,
        sfxVolume: 0.9,
        muteStorageKey: "ai_bookshelf_muted_v1"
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
      this.unlock();
      return this.audio.toggleMute();
    }
    getBus() {
      if (this.audio.isMuted()) return null;
      const ctx = this.audio.context;
      const out = this.audio.sfxGain;
      if (!ctx || !out) return null;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {
        });
      }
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
    /** Soft fountain-pen / wood button tap */
    playUiTap() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.055);
    }
    /** Crisp paper slide + warm wooden thud when a book snaps into the shelf */
    playShelfSnap(slotIndex) {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(2200 + slotIndex % 10 * 90, now);
        filter.Q.setValueAtTime(1.6, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(1e-3, now);
        nGain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.075);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(out);
        src.start(now, Math.random() * 0.25, 0.085);
      }
      const basePitch = 155 + slotIndex % 10 * 14;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(basePitch * 1.45, now + 0.018);
      osc.frequency.exponentialRampToValueAtTime(basePitch * 0.72, now + 0.095);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.setValueAtTime(0.28, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.11);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.015);
      osc.stop(now + 0.12);
    }
    /** Paper rustle + light wooden pull when removing a book from the shelf */
    playBookPull() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.setValueAtTime(1400, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(1e-3, now);
        nGain.gain.linearRampToValueAtTime(0.16, now + 0.02);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.11);
        src.connect(filter);
        filter.connect(nGain);
        nGain.connect(out);
        src.start(now, Math.random() * 0.2, 0.12);
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(125, now + 0.085);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.09);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.095);
    }
    /** Light, snappy paper-over-hardcover slide when cycling a Chaos stack */
    playBookSlide() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1750, now);
        bp.frequency.exponentialRampToValueAtTime(2900, now + 0.08);
        bp.Q.setValueAtTime(2.1, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(1e-3, now);
        nGain.gain.linearRampToValueAtTime(0.2, now + 0.015);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.095);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(out);
        src.start(now, Math.random() * 0.25, 0.11);
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(310, now + 0.035);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);
      gain.gain.setValueAtTime(1e-3, now);
      gain.gain.setValueAtTime(0.11, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.095);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + 0.032);
      osc.stop(now + 0.1);
    }
    /** Dramatic tumbling books & wooden crash ("ガッシャーン！") */
    playCrash() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      const hits = [0, 0.045, 0.09, 0.14, 0.21, 0.28, 0.36];
      hits.forEach((offset, idx) => {
        const t = now + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "triangle" : "sawtooth";
        const f = 135 + idx * 53 % 140;
        osc.frequency.setValueAtTime(f * 1.3, t);
        osc.frequency.exponentialRampToValueAtTime(Math.max(55, f * 0.45), t + 0.11);
        const amp = Math.max(0.06, 0.24 - idx * 0.025);
        gain.gain.setValueAtTime(amp, t);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.12);
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.setValueAtTime(950, t);
        osc.connect(lp);
        lp.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.13);
      });
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.setValueAtTime(1600, now);
        bp.frequency.exponentialRampToValueAtTime(750, now + 0.42);
        bp.Q.setValueAtTime(0.9, now);
        const nGain = ctx.createGain();
        nGain.gain.setValueAtTime(0.32, now);
        nGain.gain.exponentialRampToValueAtTime(1e-3, now + 0.45);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(out);
        src.start(now, 0, 0.48);
      }
    }
    /** Crisp woodblock tick for 3, 2, 1 and resonant wooden chime for GO */
    playCountdown(step) {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      if (step === 0) {
        [587.33, 880].forEach((freq2, i) => {
          const osc2 = ctx.createOscillator();
          const gain2 = ctx.createGain();
          osc2.type = "triangle";
          osc2.frequency.setValueAtTime(freq2, now + i * 0.03);
          gain2.gain.setValueAtTime(0.24, now + i * 0.03);
          gain2.gain.exponentialRampToValueAtTime(1e-3, now + i * 0.03 + 0.24);
          osc2.connect(gain2);
          gain2.connect(out);
          osc2.start(now + i * 0.03);
          osc2.stop(now + i * 0.03 + 0.26);
        });
        return;
      }
      const freq = step === 3 ? 440 : step === 2 ? 493.88 : 554.37;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.075);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.085);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.09);
    }
    /** Warm wooden marimba/chime flourish when all books are in exact target order */
    playClear() {
      const bus = this.getBus();
      if (!bus) return;
      const { ctx, out } = bus;
      const now = ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(1e-3, t + 0.42);
        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    }
  };

  // src/difficulties.ts
  var COLOR_META = {
    indigo: { colorNameJa: "\u85CD", symbol: "", symbolNameJa: "" },
    yellow: { colorNameJa: "\u9EC4", symbol: "\u2605", symbolNameJa: "\u661F" },
    red: { colorNameJa: "\u8D64", symbol: "\u25CF", symbolNameJa: "\u4E38" },
    blue: { colorNameJa: "\u9752", symbol: "\u25B2", symbolNameJa: "\u4E09\u89D2" },
    green: { colorNameJa: "\u7DD1", symbol: "\u25A0", symbolNameJa: "\u56DB\u89D2" }
  };
  function makeBook(id, label, color, targetIndex) {
    const meta = COLOR_META[color];
    return {
      id,
      label,
      color,
      colorNameJa: meta.colorNameJa,
      symbol: meta.symbol,
      symbolNameJa: meta.symbolNameJa,
      targetIndex
    };
  }
  function buildBeginnerBooks() {
    const labels = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    return labels.map((label, i) => makeBook(`beg_${label}`, label, "indigo", i));
  }
  function buildIntermediateBooks() {
    const letters = "ABCDEFGHIJKLMNOPQRST".split("");
    return letters.map((label, i) => makeBook(`int_${label}`, label, "indigo", i));
  }
  function buildAdvancedBooks() {
    const colors = ["yellow", "red", "blue", "green"];
    const books = [];
    let idx = 0;
    for (const color of colors) {
      for (let n = 1; n <= 5; n++) {
        books.push(makeBook(`adv_${color}_${n}`, String(n), color, idx++));
      }
    }
    return books;
  }
  function buildSuperBooks() {
    const books = [];
    let idx = 0;
    for (let n = 1; n <= 10; n++) {
      books.push(makeBook(`sup_yellow_${n}`, String(n), "yellow", idx++));
    }
    for (let n = 1; n <= 5; n++) {
      books.push(makeBook(`sup_red_${n}`, String(n), "red", idx++));
    }
    for (let n = 1; n <= 5; n++) {
      books.push(makeBook(`sup_blue_${n}`, String(n), "blue", idx++));
    }
    return books;
  }
  function buildChaosBooks() {
    const books = [];
    const letters = ["A", "B", "C", "D", "E"];
    let idx = 0;
    for (let n = 1; n <= 5; n++) {
      books.push(makeBook(`cha_yellow_${n}`, String(n), "yellow", idx++));
    }
    for (const ch of letters) {
      books.push(makeBook(`cha_red_${ch}`, ch, "red", idx++));
    }
    for (let n = 1; n <= 5; n++) {
      books.push(makeBook(`cha_blue_${n}`, String(n), "blue", idx++));
    }
    for (const ch of letters) {
      books.push(makeBook(`cha_green_${ch}`, ch, "green", idx++));
    }
    return books;
  }
  var DIFFICULTIES = [
    {
      id: "beginner",
      name: "\u521D\u7D1A",
      shortRule: "\u4E0A\u6BB5\u306E\u307F10\u518A\uFF1A1,2,3,4,5,6,7,8,9,10",
      subLabel: "\u307E\u305A\u306F\u57FA\u672C\u306E1\u301C10\u304B\u3089",
      totalBooks: 10,
      deskRows: 2,
      useLowerTier: false,
      stackedDesk: false,
      targetSegments: [{ text: "1\u21922\u21923\u21924\u21925\u21926\u21927\u21928\u21929\u219210", color: "indigo" }],
      books: buildBeginnerBooks(),
      fastThresholdMs: 7500,
      goodThresholdMs: 13e3
    },
    {
      id: "intermediate",
      name: "\u4E2D\u7D1A",
      shortRule: "20\u518A\uFF1AA \u301C T",
      subLabel: "\u4E8C\u6BB5\u672C\u68DA\u30FB\u30A2\u30EB\u30D5\u30A1\u30D9\u30C3\u30C8\u9806",
      totalBooks: 20,
      deskRows: 4,
      useLowerTier: true,
      stackedDesk: false,
      targetSegments: [{ text: "A \u2192 B \u2192 \u2026 \u2192 T", color: "indigo" }],
      books: buildIntermediateBooks(),
      fastThresholdMs: 16e3,
      goodThresholdMs: 26e3
    },
    {
      id: "advanced",
      name: "\u4E0A\u7D1A",
      shortRule: "\u2605\u9EC4\u30FB\u25CF\u8D64\u30FB\u25B2\u9752\u30FB\u25A0\u7DD1\uFF08\u54041\u301C5\uFF09",
      subLabel: "4\u8272\u306E\u5DFB\u6570\u3092\u6B63\u78BA\u306B\u4ED5\u5206\u3051",
      totalBooks: 20,
      deskRows: 4,
      useLowerTier: true,
      stackedDesk: false,
      targetSegments: [
        { text: "\u2605\u9EC41-5", color: "yellow" },
        { text: "\u25CF\u8D641-5", color: "red" },
        { text: "\u25B2\u97521-5", color: "blue" },
        { text: "\u25A0\u7DD11-5", color: "green" }
      ],
      books: buildAdvancedBooks(),
      fastThresholdMs: 17e3,
      goodThresholdMs: 27e3
    },
    {
      id: "super",
      name: "\u8D85\u7D1A",
      shortRule: "\u2605\u9EC41-10\u30FB\u25CF\u8D641-5\u30FB\u25B2\u97521-5",
      subLabel: "\u4E0A\u6BB5\u307E\u308B\u3054\u3068\u9EC410\u518A\u306E\u5909\u5247\u69CB\u6210",
      totalBooks: 20,
      deskRows: 4,
      useLowerTier: true,
      stackedDesk: false,
      targetSegments: [
        { text: "\u2605\u9EC41-10", color: "yellow" },
        { text: "\u25CF\u8D641-5", color: "red" },
        { text: "\u25B2\u97521-5", color: "blue" }
      ],
      books: buildSuperBooks(),
      fastThresholdMs: 17500,
      goodThresholdMs: 28e3
    },
    {
      id: "chaos",
      name: "\u6DF7\u6C8C",
      shortRule: "\u2605\u9EC41-5\u30FB\u25CF\u8D64A-E\u30FB\u25B2\u97521-5\u30FB\u25A0\u7DD1A-E",
      subLabel: "\u91CD\u306D\u305F\u5C71\u304B\u3089\u63A2\u3059\u6700\u7D42\u8A66\u7DF4",
      totalBooks: 20,
      deskRows: 4,
      useLowerTier: true,
      stackedDesk: true,
      targetSegments: [
        { text: "\u2605\u9EC41-5", color: "yellow" },
        { text: "\u25CF\u8D64A-E", color: "red" },
        { text: "\u25B2\u97521-5", color: "blue" },
        { text: "\u25A0\u7DD1A-E", color: "green" }
      ],
      books: buildChaosBooks(),
      fastThresholdMs: 19e3,
      goodThresholdMs: 3e4
    }
  ];
  var DIFFICULTY_MAP = Object.fromEntries(
    DIFFICULTIES.map((d) => [d.id, d])
  );
  function getAiResultComment(diff, elapsedMs, removeCount, isNewRecord) {
    if (isNewRecord && removeCount === 0 && elapsedMs <= diff.fastThresholdMs) {
      return "\u300C\u4E00\u518A\u306E\u8FF7\u3044\u3082\u306A\u304F\u3001\u3057\u304B\u3082\u65B0\u8A18\u9332\u2026\u2026\uFF01 \u3082\u3046\u3053\u306E\u66F8\u658E\u306E\u53F8\u66F8\u3092\u304A\u4EFB\u305B\u3057\u305F\u3044\u3067\u3059\u300D";
    }
    if (isNewRecord) {
      return "\u300C\u81EA\u5DF1\u30D9\u30B9\u30C8\u66F4\u65B0\u3067\u3059\u306D\uFF01 \u6307\u5148\u304C\u98A8\u307F\u305F\u3044\u306B\u8EFD\u3084\u304B\u3067\u898B\u60DA\u308C\u3066\u3057\u307E\u3044\u307E\u3057\u305F\u300D";
    }
    if (removeCount === 0 && elapsedMs <= diff.fastThresholdMs) {
      return "\u300C\u30CE\u30FC\u30DF\u30B9\u3067\u3053\u306E\u901F\u3055\u2026\u2026\uFF01 \u91D1\u7B94\u306E\u80CC\u8868\u7D19\u3082\u8A87\u3089\u3057\u3052\u306B\u5149\u3063\u3066\u3044\u307E\u3059\u3088\u300D";
    }
    if (removeCount === 0) {
      return "\u300C\u4E00\u5EA6\u3082\u53D6\u308A\u51FA\u3055\u305A\u306B\u5B8C\u74A7\u306B\u63C3\u3048\u3066\u304F\u3060\u3055\u3044\u307E\u3057\u305F\u306D\u3002\u4E01\u5BE7\u306A\u624B\u3055\u3070\u304D\u3067\u3059\u300D";
    }
    if (elapsedMs <= diff.fastThresholdMs) {
      return "\u300C\u9014\u4E2D\u306E\u7ACB\u3066\u76F4\u3057\u307E\u3067\u96FB\u5149\u77F3\u706B\u3067\u3057\u305F\u306D\uFF01 \u3059\u3054\u304F\u983C\u3082\u3057\u3044\u3067\u3059\u300D";
    }
    if (elapsedMs <= diff.goodThresholdMs) {
      return "\u300C\u304D\u308C\u3044\u306B\u623B\u308A\u307E\u3057\u305F\uFF01 \u5348\u5F8C\u306E\u65E5\u5DEE\u3057\u306E\u4E2D\u3067\u8AAD\u3080\u672C\u306F\u683C\u5225\u306B\u306A\u308A\u305D\u3046\u3067\u3059\u300D";
    }
    if (removeCount >= 6) {
      return "\u300C\u4F55\u5EA6\u5165\u308C\u76F4\u3057\u3066\u3082\u6700\u5F8C\u307E\u3067\u63C3\u3048\u3066\u304F\u3060\u3055\u3063\u3066\u5B09\u3057\u3044\u3067\u3059\u3002\u6B21\u306F\u3082\u3063\u3068\u7E2E\u3081\u3089\u308C\u307E\u3059\u3088\u300D";
    }
    return "\u300C\u3075\u3046\u3001\u3084\u3063\u3068\u843D\u3061\u7740\u304D\u307E\u3057\u305F\u306D\u3002\u304A\u75B2\u308C\u3055\u307E\u3067\u3057\u305F\u3001\u304A\u8336\u3067\u3082\u6DF9\u308C\u307E\u3057\u3087\u3046\u304B\u300D";
  }

  // src/storage.ts
  var STORAGE_KEY = "ai_bookshelf_best_times_v1";
  var DEFAULT_BESTS = {
    beginner: null,
    intermediate: null,
    advanced: null,
    super: null,
    chaos: null
  };
  var DIFF_IDS = ["beginner", "intermediate", "advanced", "super", "chaos"];
  async function loadBestTimes() {
    const raw = await loadState(STORAGE_KEY, DEFAULT_BESTS);
    const result = { ...DEFAULT_BESTS };
    if (raw && typeof raw === "object") {
      for (const id of DIFF_IDS) {
        const val = raw[id];
        if (typeof val === "number" && Number.isFinite(val) && val > 0 && val < 36e5) {
          result[id] = val;
        }
      }
    }
    return result;
  }
  async function saveBestTime(current, id, elapsedMs) {
    const rounded = Math.max(10, Math.round(elapsedMs));
    const prev = current[id];
    const isNewRecord = prev === null || rounded < prev;
    if (!isNewRecord) {
      return { bests: current, isNewRecord: false };
    }
    const updated = { ...current, [id]: rounded };
    try {
      await saveState(STORAGE_KEY, updated);
    } catch {
    }
    return { bests: updated, isNewRecord: true };
  }
  function formatTime(ms) {
    if (ms === null || !Number.isFinite(ms)) {
      return "--.--";
    }
    const clamped = Math.max(0, ms);
    const seconds = clamped / 1e3;
    if (seconds < 10) {
      return `0${seconds.toFixed(2)}`;
    }
    return seconds.toFixed(2);
  }

  // src/game.ts
  var INTRO_TIDY_MS = 950;
  var INTRO_CRASH_MS = 900;
  var COUNTDOWN_STEP_MS = 600;
  var COUNTDOWN_TOTAL_MS = COUNTDOWN_STEP_MS * 3;
  var CHAOS_STACK_COUNT = 8;
  var DIFFICULTY_CHIBI_CELL = {
    beginner: "ai-cell-1-0",
    intermediate: "ai-cell-1-1",
    advanced: "ai-cell-1-2",
    super: "ai-cell-2-0",
    chaos: "ai-cell-2-1"
  };
  var BookshelfGame = class {
    sfx;
    bests = {
      beginner: null,
      intermediate: null,
      advanced: null,
      super: null,
      chaos: null
    };
    selectedDifficulty = "beginner";
    phase = "title";
    phaseElapsedMs = 0;
    elapsedMs = 0;
    removeCount = 0;
    paused = false;
    lastFrameTime = 0;
    rafId = 0;
    lastCountdownShown = null;
    goBannerRemainingMs = 0;
    // Board state
    bookById = /* @__PURE__ */ new Map();
    homeSlotByBookId = /* @__PURE__ */ new Map();
    deskSlots = [];
    deskStacks = [];
    shelfIds = [];
    activePointers = /* @__PURE__ */ new Map();
    lastSnapBookId = null;
    lastRevealedStackIndex = null;
    deskHiddenUntilCrashLands = false;
    // DOM refs
    titleScreen;
    gameScreen;
    diffListEl;
    startBtn;
    titleMuteBtn;
    gameMuteBtn;
    resetBtn;
    backTitleBtn;
    hudDiffEl;
    hudTimeEl;
    hudProgressEl;
    targetBannerEl;
    bookshelfCaseEl;
    tierEls;
    aiStripChibiEl;
    aiSpeechEl;
    chaosGuideEl;
    deskAreaEl;
    introTidyAiEl;
    flyLayerEl;
    centerCalloutEl;
    resultBackdropEl;
    resultKickerEl;
    resultAiPortraitEl;
    resultAiFrameEl;
    resultTimeEl;
    resultNewBadgeEl;
    resultRemovesEl;
    resultBestEl;
    resultAiCommentEl;
    retryBtn;
    resultTitleBtn;
    isCoarsePointer = false;
    constructor(sfx) {
      this.sfx = sfx;
      this.isCoarsePointer = typeof window !== "undefined" && Boolean(window.matchMedia?.("(pointer: coarse)").matches);
      this.titleScreen = this.mustEl("title-screen");
      this.gameScreen = this.mustEl("game-screen");
      this.diffListEl = this.mustEl("difficulty-list");
      this.startBtn = this.mustEl("start-btn");
      this.titleMuteBtn = this.mustEl("title-mute-btn");
      this.gameMuteBtn = this.mustEl("game-mute-btn");
      this.resetBtn = this.mustEl("reset-btn");
      this.backTitleBtn = this.mustEl("back-title-btn");
      this.hudDiffEl = this.mustEl("hud-diff");
      this.hudTimeEl = this.mustEl("hud-time");
      this.hudProgressEl = this.mustEl("hud-progress");
      this.targetBannerEl = this.mustEl("target-banner");
      this.bookshelfCaseEl = this.mustEl("bookshelf-case");
      this.tierEls = [this.mustEl("shelf-tier-0"), this.mustEl("shelf-tier-1")];
      this.aiStripChibiEl = this.mustEl("ai-strip-chibi");
      this.aiSpeechEl = this.mustEl("ai-speech");
      this.chaosGuideEl = this.mustEl("chaos-guide");
      this.deskAreaEl = this.mustEl("desk-area");
      this.introTidyAiEl = this.mustEl("intro-tidy-ai");
      this.flyLayerEl = this.mustEl("fly-layer");
      this.centerCalloutEl = this.mustEl("center-callout");
      this.resultBackdropEl = this.mustEl("result-backdrop");
      this.resultKickerEl = this.mustEl("result-kicker");
      this.resultAiPortraitEl = this.mustEl("result-ai-portrait");
      this.resultAiFrameEl = this.mustEl("result-ai-frame");
      this.resultTimeEl = this.mustEl("result-time");
      this.resultNewBadgeEl = this.mustEl("result-new-badge");
      this.resultRemovesEl = this.mustEl("result-removes");
      this.resultBestEl = this.mustEl("result-best");
      this.resultAiCommentEl = this.mustEl("result-ai-comment");
      this.retryBtn = this.mustEl("retry-btn");
      this.resultTitleBtn = this.mustEl("result-title-btn");
      this.bindEvents();
      this.exposeWindowHandle();
    }
    mustEl(id) {
      const el = document.getElementById(id);
      if (!el) throw new Error(`Missing required element #${id}`);
      return el;
    }
    async init() {
      this.bests = await loadBestTimes();
      this.updateMuteButtons();
      this.renderDifficultyList();
      this.showTitleScreen();
      this.lastFrameTime = performance.now();
      this.rafId = requestAnimationFrame(this.onAnimationFrame);
    }
    getConfig() {
      return DIFFICULTY_MAP[this.selectedDifficulty];
    }
    bindEvents() {
      const unlockOnce = () => {
        this.sfx.unlock();
      };
      window.addEventListener("pointerdown", unlockOnce, { passive: true });
      window.addEventListener("keydown", unlockOnce, { passive: true });
      this.startBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.startRound(this.selectedDifficulty);
      });
      this.titleMuteBtn.addEventListener("click", () => {
        this.sfx.toggleMute();
        this.updateMuteButtons();
        this.sfx.playUiTap();
      });
      this.gameMuteBtn.addEventListener("click", () => {
        this.sfx.toggleMute();
        this.updateMuteButtons();
        this.sfx.playUiTap();
      });
      this.resetBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.startRound(this.selectedDifficulty);
      });
      this.backTitleBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.showTitleScreen();
      });
      this.retryBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.startRound(this.selectedDifficulty);
      });
      this.resultTitleBtn.addEventListener("click", () => {
        this.sfx.unlock();
        this.sfx.playUiTap();
        this.showTitleScreen();
      });
      this.tierEls.forEach((tierEl, tierIndex) => {
        tierEl.addEventListener("pointerdown", (e) => {
          if (this.phase !== "playing") return;
          if (e.button !== 0 && e.pointerType === "mouse") return;
          this.sfx.unlock();
          const config = this.getConfig();
          if (tierIndex === 1 && !config.useLowerTier) return;
          const directBtn = e.target?.closest(
            ".book-spine"
          );
          let bookId = directBtn?.dataset.bookId ?? null;
          let targetEl = directBtn ?? null;
          if (!bookId) {
            const nearest = this.findNearestShelfSpine(tierIndex, e.clientX);
            if (nearest) {
              bookId = nearest.dataset.bookId ?? null;
              targetEl = nearest;
            }
          }
          if (!bookId) return;
          e.preventDefault();
          this.activePointers.set(e.pointerId, {
            kind: "shelf",
            bookId,
            stackIndex: null,
            startX: e.clientX,
            startY: e.clientY,
            triggered: false,
            el: targetEl
          });
        });
      });
      this.deskAreaEl.addEventListener("pointerdown", (e) => {
        if (this.phase !== "playing") return;
        if (e.button !== 0 && e.pointerType === "mouse") return;
        this.sfx.unlock();
        const config = this.getConfig();
        if (config.stackedDesk) {
          const stackEl = e.target?.closest(".desk-stack");
          if (!stackEl) return;
          const stackIndex = Number(stackEl.dataset.stackIndex);
          if (!Number.isInteger(stackIndex)) return;
          const stack = this.deskStacks[stackIndex];
          if (!stack || stack.length === 0) return;
          const topBookId = stack[stack.length - 1];
          const topBtn = stackEl.querySelector(".desk-book.stack-top");
          e.preventDefault();
          this.activePointers.set(e.pointerId, {
            kind: "desk",
            bookId: topBookId,
            stackIndex,
            startX: e.clientX,
            startY: e.clientY,
            triggered: false,
            el: topBtn
          });
          return;
        }
        const bookBtn = e.target?.closest(".desk-book");
        if (!bookBtn) return;
        const bookId = bookBtn.dataset.bookId;
        if (!bookId) return;
        e.preventDefault();
        this.activePointers.set(e.pointerId, {
          kind: "desk",
          bookId,
          stackIndex: null,
          startX: e.clientX,
          startY: e.clientY,
          triggered: false,
          el: bookBtn
        });
      });
      window.addEventListener("pointermove", this.onPointerMove, { passive: false });
      window.addEventListener("pointerup", this.onPointerEnd);
      window.addEventListener("pointercancel", this.onPointerEnd);
      this.gameScreen.addEventListener("keydown", (e) => {
        if (this.phase !== "playing") return;
        const target = e.target;
        if (!target) return;
        const config = this.getConfig();
        if (config.stackedDesk && (e.key === "ArrowLeft" || e.key === "ArrowRight") && target.classList.contains("desk-book")) {
          const stackIndex = Number(target.dataset.stackIndex);
          if (Number.isInteger(stackIndex)) {
            e.preventDefault();
            this.sfx.unlock();
            this.cycleChaosStack(stackIndex, e.key === "ArrowLeft" ? -1 : 1, true);
          }
          return;
        }
        if (e.key !== "Enter" && e.key !== " ") return;
        if (target.classList.contains("desk-book")) {
          const bookId = target.dataset.bookId;
          if (bookId) {
            e.preventDefault();
            this.sfx.unlock();
            this.putBookToShelf(bookId, config.stackedDesk);
          }
        } else if (target.classList.contains("book-spine")) {
          const bookId = target.dataset.bookId;
          if (bookId) {
            e.preventDefault();
            this.sfx.unlock();
            this.removeBookFromShelf(bookId);
          }
        }
      });
    }
    findNearestShelfSpine(tierIndex, clientX) {
      const tierEl = this.tierEls[tierIndex];
      const spines = Array.from(tierEl.querySelectorAll(".book-spine"));
      if (spines.length === 0) return null;
      let best = null;
      let bestDist = Infinity;
      for (const spine of spines) {
        const rect = spine.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const dist = Math.abs(clientX - cx);
        if (dist < bestDist) {
          bestDist = dist;
          best = spine;
        }
      }
      return best;
    }
    onPointerMove = (e) => {
      const gesture = this.activePointers.get(e.pointerId);
      if (!gesture || gesture.triggered) return;
      if (this.phase !== "playing") {
        this.cleanupPointer(e.pointerId);
        return;
      }
      if (gesture.el && !gesture.el.isConnected) {
        if (gesture.kind === "desk") {
          gesture.el = this.deskAreaEl.querySelector(
            `.desk-book[data-book-id="${gesture.bookId}"]`
          );
        } else {
          gesture.el = this.bookshelfCaseEl.querySelector(
            `.book-spine[data-book-id="${gesture.bookId}"]`
          );
        }
      }
      const dx = e.clientX - gesture.startX;
      const dy = e.clientY - gesture.startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      if (gesture.kind === "desk") {
        const config = this.getConfig();
        if (config.stackedDesk && gesture.stackIndex !== null) {
          if (gesture.el) {
            gesture.el.classList.remove("dragging-up", "dragging-left", "dragging-right");
            if (absX >= 5 && absX >= absY * 1.25) {
              gesture.el.classList.add(dx < 0 ? "dragging-left" : "dragging-right");
            } else if (dy <= -5 && absY >= absX * 1.25) {
              gesture.el.classList.add("dragging-up");
            }
          }
          if (dy <= -16 && absY >= absX * 1.45) {
            gesture.triggered = true;
            gesture.el?.classList.remove("dragging-up", "dragging-left", "dragging-right");
            this.putBookToShelf(gesture.bookId);
          } else if (absX >= 16 && absX >= absY * 1.45) {
            gesture.triggered = true;
            gesture.el?.classList.remove("dragging-up", "dragging-left", "dragging-right");
            this.cycleChaosStack(gesture.stackIndex, dx < 0 ? -1 : 1);
          }
          return;
        }
        if (dy < -4 && gesture.el) {
          gesture.el.classList.add("dragging-up");
        }
        if (dy <= -11 && absX <= absY * 2.4) {
          gesture.triggered = true;
          gesture.el?.classList.remove("dragging-up");
          this.putBookToShelf(gesture.bookId);
        }
      } else if (gesture.kind === "shelf") {
        if (dy > 4 && gesture.el) {
          gesture.el.classList.add("dragging-down");
        }
        if (dy >= 10 && absX <= absY * 2.6) {
          gesture.triggered = true;
          gesture.el?.classList.remove("dragging-down");
          this.removeBookFromShelf(gesture.bookId);
        }
      }
    };
    onPointerEnd = (e) => {
      this.cleanupPointer(e.pointerId);
    };
    cleanupPointer(pointerId) {
      const gesture = this.activePointers.get(pointerId);
      if (gesture?.el) {
        gesture.el.classList.remove(
          "dragging-up",
          "dragging-down",
          "dragging-left",
          "dragging-right"
        );
      }
      this.activePointers.delete(pointerId);
    }
    clearAllPointers() {
      for (const id of Array.from(this.activePointers.keys())) {
        this.cleanupPointer(id);
      }
    }
    updateMuteButtons() {
      const muted = this.sfx.isMuted();
      this.titleMuteBtn.textContent = muted ? "\u52B9\u679C\u97F3 OFF" : "\u52B9\u679C\u97F3 ON";
      this.gameMuteBtn.textContent = muted ? "\u7121\u97F3" : "\u97F3";
      this.titleMuteBtn.setAttribute("aria-pressed", String(!muted));
      this.gameMuteBtn.setAttribute("aria-pressed", String(!muted));
    }
    renderDifficultyList() {
      this.diffListEl.innerHTML = "";
      for (const diff of DIFFICULTIES) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `diff-card${diff.id === this.selectedDifficulty ? " selected" : ""}`;
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", String(diff.id === this.selectedDifficulty));
        btn.dataset.diffId = diff.id;
        const bestVal = this.bests[diff.id];
        const bestText = bestVal !== null ? `${formatTime(bestVal)}\u79D2` : "--.--\u79D2";
        btn.innerHTML = `
        <div class="diff-left">
          <span class="ai-sprite diff-chibi ${DIFFICULTY_CHIBI_CELL[diff.id]}" aria-hidden="true"></span>
          <span class="diff-badge">${diff.name}</span>
          <div class="diff-info">
            <div class="diff-rule">${diff.shortRule}</div>
            <div class="diff-sub">${diff.subLabel}</div>
          </div>
        </div>
        <div class="diff-best">
          <div class="diff-best-label">\u81EA\u5DF1\u30D9\u30B9\u30C8</div>
          <div class="diff-best-val">${bestText}</div>
        </div>
      `;
        btn.addEventListener("click", () => {
          this.sfx.unlock();
          this.sfx.playUiTap();
          this.selectedDifficulty = diff.id;
          this.renderDifficultyList();
        });
        this.diffListEl.appendChild(btn);
      }
    }
    showTitleScreen() {
      this.clearAllPointers();
      this.phase = "title";
      this.phaseElapsedMs = 0;
      this.goBannerRemainingMs = 0;
      this.hideCallout();
      this.introTidyAiEl.classList.add("hidden");
      this.resultBackdropEl.classList.add("hidden");
      this.gameScreen.classList.add("hidden");
      this.titleScreen.classList.remove("hidden");
      this.flyLayerEl.innerHTML = "";
      this.renderDifficultyList();
    }
    startRound(diffId) {
      this.selectedDifficulty = diffId;
      this.clearAllPointers();
      this.flyLayerEl.innerHTML = "";
      this.resultBackdropEl.classList.add("hidden");
      this.titleScreen.classList.add("hidden");
      this.gameScreen.classList.remove("hidden");
      const config = this.getConfig();
      this.bookById.clear();
      this.homeSlotByBookId.clear();
      for (const book of config.books) {
        this.bookById.set(book.id, book);
      }
      this.phase = "intro_tidy";
      this.phaseElapsedMs = 0;
      this.elapsedMs = 0;
      this.removeCount = 0;
      this.lastCountdownShown = null;
      this.goBannerRemainingMs = 0;
      this.lastSnapBookId = null;
      this.deskHiddenUntilCrashLands = false;
      this.shelfIds = config.books.map((b) => b.id);
      this.deskSlots = new Array(config.totalBooks).fill(null);
      this.deskStacks = config.stackedDesk ? Array.from({ length: CHAOS_STACK_COUNT }, () => []) : [];
      this.lastRevealedStackIndex = null;
      this.hudDiffEl.textContent = config.name;
      this.hudTimeEl.textContent = "00.00";
      this.renderTargetBanner(config);
      this.chaosGuideEl.classList.toggle("hidden", !config.stackedDesk);
      this.deskAreaEl.classList.toggle("chaos-mode", config.stackedDesk);
      this.deskAreaEl.classList.toggle("rows-2", !config.stackedDesk && config.deskRows === 2);
      this.aiStripChibiEl.className = `ai-sprite ai-strip-chibi ${DIFFICULTY_CHIBI_CELL[diffId]}`;
      this.aiSpeechEl.textContent = "\u300C\u304D\u308C\u3044\u306B\u63C3\u3044\u307E\u3057\u305F\u300D";
      this.introTidyAiEl.classList.remove("hidden");
      this.hideCallout();
      this.renderShelf();
      this.renderDesk();
      this.updateProgressHud();
    }
    renderTargetBanner(config) {
      this.targetBannerEl.innerHTML = "";
      const lbl = document.createElement("span");
      lbl.className = "target-label";
      lbl.textContent = "\u76EE\u6A19\u9806";
      this.targetBannerEl.appendChild(lbl);
      config.targetSegments.forEach((seg, idx) => {
        if (idx > 0) {
          const arrow = document.createElement("span");
          arrow.className = "target-arrow";
          arrow.textContent = "\u2192";
          this.targetBannerEl.appendChild(arrow);
        }
        const pill = document.createElement("span");
        pill.className = `target-pill color-${seg.color}`;
        pill.textContent = seg.text;
        this.targetBannerEl.appendChild(pill);
      });
    }
    triggerCrashSequence() {
      const config = this.getConfig();
      this.phase = "intro_crash";
      this.phaseElapsedMs = 0;
      this.introTidyAiEl.classList.add("hidden");
      const sourceRects = /* @__PURE__ */ new Map();
      for (const book of config.books) {
        const el = this.bookshelfCaseEl.querySelector(
          `.book-spine[data-book-id="${book.id}"]`
        );
        if (el) {
          sourceRects.set(book.id, el.getBoundingClientRect());
        }
      }
      const shuffledIds = config.books.map((b) => b.id);
      for (let i = shuffledIds.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledIds[i], shuffledIds[j]] = [shuffledIds[j], shuffledIds[i]];
      }
      this.shelfIds = [];
      this.homeSlotByBookId.clear();
      if (config.stackedDesk) {
        const stackSizes = [3, 3, 3, 3, 2, 2, 2, 2];
        for (let i = stackSizes.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [stackSizes[i], stackSizes[j]] = [stackSizes[j], stackSizes[i]];
        }
        this.deskStacks = [];
        let cursor = 0;
        stackSizes.forEach((size, stackIdx) => {
          const pile = shuffledIds.slice(cursor, cursor + size);
          cursor += size;
          this.deskStacks.push(pile);
          for (const id of pile) {
            this.homeSlotByBookId.set(id, stackIdx);
          }
        });
        this.deskSlots = [];
      } else {
        this.deskSlots = shuffledIds;
        this.deskStacks = [];
        shuffledIds.forEach((id, slotIdx) => {
          this.homeSlotByBookId.set(id, slotIdx);
        });
      }
      this.deskHiddenUntilCrashLands = true;
      this.renderShelf();
      this.renderDesk();
      this.updateProgressHud();
      this.bookshelfCaseEl.classList.remove("crash-shake");
      void this.bookshelfCaseEl.offsetWidth;
      this.bookshelfCaseEl.classList.add("crash-shake");
      this.sfx.playCrash();
      navigator.vibrate?.([25, 30, 40]);
      this.aiSpeechEl.textContent = "\u300C\u2026\u2026\u307E\u305F\u3067\u3059\u304B\uFF1F\u300D";
      this.showCallout('<div class="crash-sfx-text">\u30AC\u30C3\u30B7\u30E3\u30FC\u30F3\uFF01</div>');
      const destCards = this.deskAreaEl.querySelectorAll("[data-book-id]");
      destCards.forEach((destEl, idx) => {
        const bookId = destEl.dataset.bookId;
        if (!bookId) return;
        const srcRect = sourceRects.get(bookId);
        const dstRect = destEl.getBoundingClientRect();
        const book = this.bookById.get(bookId);
        if (!srcRect || !book || dstRect.width === 0) return;
        this.spawnFallingBook(book, srcRect, dstRect, idx);
      });
    }
    spawnFallingBook(book, from, to, staggerIdx) {
      const el = this.createFlyBookEl(book, to.width, to.height);
      el.style.left = `${from.left}px`;
      el.style.top = `${from.top}px`;
      el.style.width = `${from.width}px`;
      el.style.height = `${from.height}px`;
      this.flyLayerEl.appendChild(el);
      const dx = to.left - from.left;
      const dy = to.top - from.top;
      const spin = (staggerIdx % 2 === 0 ? 1 : -1) * (160 + staggerIdx % 5 * 45);
      const delay = staggerIdx % 6 * 18;
      const anim = el.animate(
        [
          {
            transform: "translate(0px, 0px) rotate(0deg) scale(1)",
            width: `${from.width}px`,
            height: `${from.height}px`,
            opacity: 1
          },
          {
            transform: `translate(${dx * 0.45}px, ${dy * 0.35 - 26}px) rotate(${spin * 0.55}deg) scale(1.06)`,
            opacity: 1,
            offset: 0.42
          },
          {
            transform: `translate(${dx}px, ${dy}px) rotate(${spin}deg) scale(1)`,
            width: `${to.width}px`,
            height: `${to.height}px`,
            opacity: 1
          }
        ],
        {
          duration: 460,
          delay,
          easing: "cubic-bezier(0.28, 0.72, 0.32, 1)",
          fill: "forwards"
        }
      );
      anim.onfinish = () => {
        el.remove();
      };
    }
    spawnMoveAnimation(book, from, to) {
      if (from.width === 0 || to.width === 0) return;
      const el = this.createFlyBookEl(book, to.width, to.height);
      el.style.left = `${from.left}px`;
      el.style.top = `${from.top}px`;
      el.style.width = `${from.width}px`;
      el.style.height = `${from.height}px`;
      this.flyLayerEl.appendChild(el);
      const dx = to.left - from.left;
      const dy = to.top - from.top;
      const anim = el.animate(
        [
          {
            transform: "translate(0px, 0px) scale(1.05)",
            width: `${from.width}px`,
            height: `${from.height}px`,
            opacity: 0.96
          },
          {
            transform: `translate(${dx}px, ${dy}px) scale(1)`,
            width: `${to.width}px`,
            height: `${to.height}px`,
            opacity: 0.92
          }
        ],
        {
          duration: 130,
          easing: "cubic-bezier(0.2, 0.85, 0.3, 1)",
          fill: "forwards"
        }
      );
      anim.onfinish = () => {
        el.remove();
      };
    }
    spawnSlideUnderAnimation(book, from, dir) {
      if (from.width === 0 || from.height === 0) return;
      const el = this.createFlyBookEl(book, from.width, from.height);
      el.style.left = `${from.left}px`;
      el.style.top = `${from.top}px`;
      el.style.width = `${from.width}px`;
      el.style.height = `${from.height}px`;
      this.flyLayerEl.appendChild(el);
      const shiftX = dir * Math.min(46, Math.max(30, from.width * 0.62));
      const rot = dir * 10;
      const anim = el.animate(
        [
          {
            transform: "translate(0px, 0px) rotate(0deg) scale(1.02)",
            opacity: 0.95
          },
          {
            transform: `translate(${shiftX}px, -6px) rotate(${rot}deg) scale(0.98)`,
            opacity: 0.9,
            offset: 0.45
          },
          {
            transform: `translate(${dir * 6}px, -16px) rotate(0deg) scale(0.88)`,
            opacity: 0
          }
        ],
        {
          duration: 165,
          easing: "cubic-bezier(0.25, 0.8, 0.3, 1)",
          fill: "forwards"
        }
      );
      anim.onfinish = () => {
        el.remove();
      };
    }
    createFlyBookEl(book, _w, _h) {
      const el = document.createElement("div");
      el.className = `fly-book book-color-${book.color}`;
      const labelSize = book.label.length >= 2 ? 15 : 18;
      if (book.symbol) {
        el.innerHTML = `<span style="font-size:11px;line-height:1">${book.symbol}</span><span style="font-size:${labelSize}px;line-height:1;white-space:nowrap">${book.label}</span>`;
      } else {
        el.innerHTML = `<span style="font-size:${labelSize}px;line-height:1;white-space:nowrap">${book.label}</span>`;
      }
      return el;
    }
    /** Horizontal flick in Chaos mode -> slides top book aside and cycles it to bottom of the same stack */
    cycleChaosStack(stackIndex, dir = 1, keepFocus = false) {
      if (this.phase !== "playing") return false;
      const config = this.getConfig();
      if (!config.stackedDesk) return false;
      const stack = this.deskStacks[stackIndex];
      if (!stack || stack.length === 0) return false;
      if (stack.length === 1) {
        const onlyBtn = this.deskAreaEl.querySelector(
          `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`
        );
        if (onlyBtn) {
          const cls = dir < 0 ? "nudge-left" : "nudge-right";
          onlyBtn.classList.remove("nudge-left", "nudge-right");
          void onlyBtn.offsetWidth;
          onlyBtn.classList.add(cls);
        }
        return false;
      }
      const topId = stack[stack.length - 1];
      const book = this.bookById.get(topId);
      const srcEl = this.deskAreaEl.querySelector(
        `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`
      );
      const srcRect = srcEl?.getBoundingClientRect() ?? null;
      stack.pop();
      stack.unshift(topId);
      this.lastRevealedStackIndex = stackIndex;
      this.sfx.playBookSlide();
      navigator.vibrate?.(6);
      this.renderDesk();
      if (keepFocus) {
        const nextTop = this.deskAreaEl.querySelector(
          `.desk-stack[data-stack-index="${stackIndex}"] .desk-book.stack-top`
        );
        nextTop?.focus();
      }
      if (book && srcRect) {
        this.spawnSlideUnderAnimation(book, srcRect, dir);
      }
      return true;
    }
    /** Flick desk book UP -> always snaps to END of shelf (never rejects/auto-sorts) */
    putBookToShelf(bookId, refocusStack = false) {
      if (this.phase !== "playing") return false;
      const config = this.getConfig();
      if (this.shelfIds.length >= config.totalBooks) return false;
      const book = this.bookById.get(bookId);
      if (!book) return false;
      let sourceStackIdx = -1;
      let sourceSlotIdx = -1;
      if (config.stackedDesk) {
        sourceStackIdx = this.deskStacks.findIndex(
          (stack) => stack.length > 0 && stack[stack.length - 1] === bookId
        );
        if (sourceStackIdx === -1) return false;
      } else {
        sourceSlotIdx = this.deskSlots.indexOf(bookId);
        if (sourceSlotIdx === -1) return false;
      }
      const srcEl = this.deskAreaEl.querySelector(
        `.desk-book[data-book-id="${bookId}"]`
      );
      const srcRect = srcEl?.getBoundingClientRect() ?? null;
      if (config.stackedDesk) {
        this.deskStacks[sourceStackIdx].pop();
        this.lastRevealedStackIndex = this.deskStacks[sourceStackIdx].length > 0 ? sourceStackIdx : null;
      } else {
        this.deskSlots[sourceSlotIdx] = null;
      }
      this.shelfIds.push(bookId);
      this.lastSnapBookId = bookId;
      this.sfx.playShelfSnap(this.shelfIds.length - 1);
      navigator.vibrate?.(10);
      this.renderShelf();
      this.renderDesk();
      this.updateProgressHud();
      if (refocusStack && config.stackedDesk && sourceStackIdx !== -1) {
        const nextTop = this.deskAreaEl.querySelector(
          `.desk-stack[data-stack-index="${sourceStackIdx}"] .desk-book.stack-top`
        );
        nextTop?.focus();
      }
      if (srcRect) {
        const dstEl = this.bookshelfCaseEl.querySelector(
          `.book-spine[data-book-id="${bookId}"]`
        );
        if (dstEl) {
          this.spawnMoveAnimation(book, srcRect, dstEl.getBoundingClientRect());
        }
      }
      this.checkWinCondition();
      return true;
    }
    /** Flick shelf book DOWN -> returns ONLY that book to its original desk slot (or top of original stack in Chaos) */
    removeBookFromShelf(bookId) {
      if (this.phase !== "playing") return false;
      const shelfIdx = this.shelfIds.indexOf(bookId);
      if (shelfIdx === -1) return false;
      const book = this.bookById.get(bookId);
      const homeSlot = this.homeSlotByBookId.get(bookId);
      if (!book || homeSlot === void 0) return false;
      const srcEl = this.bookshelfCaseEl.querySelector(
        `.book-spine[data-book-id="${bookId}"]`
      );
      const srcRect = srcEl?.getBoundingClientRect() ?? null;
      const config = this.getConfig();
      this.shelfIds.splice(shelfIdx, 1);
      if (config.stackedDesk) {
        this.deskStacks[homeSlot].push(bookId);
        this.lastRevealedStackIndex = homeSlot;
      } else {
        this.deskSlots[homeSlot] = bookId;
      }
      this.removeCount += 1;
      this.lastSnapBookId = null;
      this.sfx.playBookPull();
      navigator.vibrate?.(8);
      this.renderShelf();
      this.renderDesk();
      this.updateProgressHud();
      if (srcRect) {
        const dstEl = this.deskAreaEl.querySelector(
          `.desk-book[data-book-id="${bookId}"]`
        );
        if (dstEl) {
          this.spawnMoveAnimation(book, srcRect, dstEl.getBoundingClientRect());
        }
      }
      return true;
    }
    isSolved() {
      const config = this.getConfig();
      if (this.shelfIds.length !== config.totalBooks) return false;
      for (let i = 0; i < config.totalBooks; i++) {
        if (this.shelfIds[i] !== config.books[i].id) return false;
      }
      return true;
    }
    checkWinCondition() {
      if (!this.isSolved()) return;
      this.phase = "result";
      this.clearAllPointers();
      this.hideCallout();
      this.hudTimeEl.textContent = formatTime(this.elapsedMs);
      this.sfx.playClear();
      navigator.vibrate?.([20, 40, 30]);
      const config = this.getConfig();
      this.aiSpeechEl.textContent = "\u300C\u5B8C\u74A7\u3067\u3059\uFF01 \u304D\u308C\u3044\u306B\u63C3\u3044\u307E\u3057\u305F\u306D\uFF01\u300D";
      const finalMs = this.elapsedMs;
      const removes = this.removeCount;
      void saveBestTime(this.bests, config.id, finalMs).then(({ bests, isNewRecord }) => {
        this.bests = bests;
        const bestForDiff = this.bests[config.id];
        this.resultKickerEl.textContent = `${config.name} \u30AF\u30EA\u30A2`;
        this.resultAiPortraitEl.className = `ai-sprite result-ai-portrait ${isNewRecord ? "ai-cell-0-2" : "ai-cell-0-1"}`;
        this.resultAiFrameEl.classList.toggle("is-record", isNewRecord);
        this.resultTimeEl.textContent = `${formatTime(finalMs)}\u79D2`;
        this.resultNewBadgeEl.classList.toggle("hidden", !isNewRecord);
        this.resultRemovesEl.textContent = `${removes}\u56DE`;
        this.resultBestEl.textContent = `${formatTime(bestForDiff)}\u79D2`;
        this.resultAiCommentEl.textContent = getAiResultComment(
          config,
          finalMs,
          removes,
          isNewRecord
        );
        this.resultBackdropEl.classList.remove("hidden");
        this.retryBtn.focus();
      });
    }
    renderShelf() {
      const config = this.getConfig();
      for (let tier = 0; tier < 2; tier++) {
        const tierEl = this.tierEls[tier];
        tierEl.innerHTML = "";
        if (tier === 1 && !config.useLowerTier) {
          tierEl.classList.add("tier-disabled");
          const note = document.createElement("div");
          note.className = "tier-disabled-note";
          note.textContent = "\u521D\u7D1A\u306F\u4E0A\u6BB5\u306E\u307F\uFF0810\u518A\uFF09";
          tierEl.appendChild(note);
          continue;
        }
        tierEl.classList.remove("tier-disabled");
        const tag = document.createElement("span");
        tag.className = "tier-tag";
        tag.textContent = tier === 0 ? "\u4E0A\u6BB5" : "\u4E0B\u6BB5";
        tierEl.appendChild(tag);
        for (let col = 0; col < 10; col++) {
          const shelfIdx = tier * 10 + col;
          const slot = document.createElement("div");
          slot.className = "shelf-slot";
          const bookId = this.shelfIds[shelfIdx];
          if (bookId) {
            const book = this.bookById.get(bookId);
            if (book) {
              const btn = document.createElement("button");
              btn.type = "button";
              btn.className = `book-spine book-color-${book.color}${bookId === this.lastSnapBookId ? " snap-in" : ""}`;
              btn.dataset.bookId = book.id;
              btn.dataset.shelfIndex = String(shelfIdx);
              const tierName = tier === 0 ? "\u4E0A\u6BB5" : "\u4E0B\u6BB5";
              const colorDesc = book.symbol ? `${book.colorNameJa} ${book.symbolNameJa} ` : "";
              btn.setAttribute(
                "aria-label",
                `${colorDesc}${book.label}\uFF08\u68DA\u306E${tierName}${col + 1}\u756A\u76EE\u30FB\u4E0B\u30D5\u30EA\u30C3\u30AF\u307E\u305F\u306FEnter\u3067\u673A\u3078\u623B\u3059\uFF09`
              );
              const symHtml = book.symbol ? `<span class="spine-sym" aria-hidden="true">${book.symbol}</span>` : `<span class="spine-sym" aria-hidden="true"></span>`;
              const twoDigitClass = book.label.length >= 2 ? " two-digit" : "";
              btn.innerHTML = `${symHtml}<span class="spine-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
              slot.appendChild(btn);
            }
          } else {
            const guide = document.createElement("span");
            guide.className = "shelf-slot-guide";
            guide.textContent = String(shelfIdx + 1);
            slot.appendChild(guide);
          }
          tierEl.appendChild(slot);
        }
      }
      this.lastSnapBookId = null;
    }
    getStackCardOffsets(stackLen, idx) {
      if (stackLen >= 3) {
        return { topPct: idx * 18, leftPct: idx * 7 };
      }
      if (stackLen === 2) {
        return { topPct: 8 + idx * 20, leftPct: 4 + idx * 8 };
      }
      return { topPct: 18, leftPct: 8 };
    }
    renderDesk() {
      const config = this.getConfig();
      this.deskAreaEl.innerHTML = "";
      if (config.stackedDesk) {
        for (let stackIdx = 0; stackIdx < CHAOS_STACK_COUNT; stackIdx++) {
          const stackEl = document.createElement("div");
          stackEl.className = "desk-stack";
          stackEl.dataset.stackIndex = String(stackIdx);
          const pile = this.deskStacks[stackIdx] ?? [];
          const len = pile.length;
          pile.forEach((bookId, idx) => {
            const book = this.bookById.get(bookId);
            if (!book) return;
            const isTop = idx === len - 1;
            const { topPct, leftPct } = this.getStackCardOffsets(len, idx);
            if (!isTop) {
              const under = document.createElement("div");
              under.className = `stack-book-under book-color-${book.color}`;
              under.dataset.bookId = book.id;
              under.setAttribute("aria-hidden", "true");
              under.style.top = `${topPct}%`;
              under.style.left = `${leftPct}%`;
              under.style.zIndex = String(idx + 1);
              if (this.deskHiddenUntilCrashLands) {
                under.style.opacity = "0";
              }
              const symHtml = book.symbol ? `<span class="stack-peek-sym">${book.symbol}</span>` : "";
              under.innerHTML = `<span class="stack-peek-tag">${symHtml}<span>${book.label}</span></span>`;
              stackEl.appendChild(under);
            } else {
              const btn = document.createElement("button");
              btn.type = "button";
              const revealClass = this.lastRevealedStackIndex === stackIdx ? " stack-reveal" : "";
              btn.className = `desk-book stack-top book-color-${book.color}${revealClass}`;
              btn.dataset.bookId = book.id;
              btn.dataset.stackIndex = String(stackIdx);
              btn.style.top = `${topPct}%`;
              btn.style.left = `${leftPct}%`;
              btn.style.zIndex = String(idx + 1);
              if (this.deskHiddenUntilCrashLands) {
                btn.style.opacity = "0";
              }
              const colorDesc = book.symbol ? `${book.colorNameJa} ${book.symbolNameJa} ` : "";
              const stackHint = len >= 2 ? `\u5C71${stackIdx + 1}\u306E\u4E00\u756A\u4E0A\u30FB\u5168${len}\u518A\u30FB\u5DE6\u53F3\u30D5\u30EA\u30C3\u30AF\u307E\u305F\u306F\u5DE6\u53F3\u30AD\u30FC\u3067\u3069\u304B\u3059\u30FB\u4E0A\u30D5\u30EA\u30C3\u30AF\u307E\u305F\u306FEnter\u3067\u68DA\u3078` : `\u5C71${stackIdx + 1}\u306E\u6B8B\u308A1\u518A\u30FB\u4E0A\u30D5\u30EA\u30C3\u30AF\u307E\u305F\u306FEnter\u3067\u68DA\u3078`;
              btn.setAttribute("aria-label", `${colorDesc}${book.label}\uFF08${stackHint}\uFF09`);
              const symHtml = book.symbol ? `<span class="desk-sym" aria-hidden="true">${book.symbol}</span>` : "";
              const twoDigitClass = book.label.length >= 2 ? " two-digit" : "";
              btn.innerHTML = `${symHtml}<span class="desk-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
              stackEl.appendChild(btn);
            }
          });
          this.deskAreaEl.appendChild(stackEl);
        }
        this.lastRevealedStackIndex = null;
        return;
      }
      for (let i = 0; i < config.totalBooks; i++) {
        const slot = document.createElement("div");
        slot.className = "desk-slot";
        slot.dataset.slotIndex = String(i);
        const bookId = this.deskSlots[i];
        if (bookId) {
          const book = this.bookById.get(bookId);
          if (book) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `desk-book book-color-${book.color}`;
            btn.dataset.bookId = book.id;
            btn.dataset.slotIndex = String(i);
            if (this.deskHiddenUntilCrashLands) {
              btn.style.opacity = "0";
            }
            const row = Math.floor(i / 5) + 1;
            const col = i % 5 + 1;
            const colorDesc = book.symbol ? `${book.colorNameJa} ${book.symbolNameJa} ` : "";
            btn.setAttribute(
              "aria-label",
              `${colorDesc}${book.label}\uFF08\u673A\u306E${row}\u884C${col}\u5217\u30FB\u4E0A\u30D5\u30EA\u30C3\u30AF\u307E\u305F\u306FEnter\u3067\u68DA\u3078\uFF09`
            );
            const symHtml = book.symbol ? `<span class="desk-sym" aria-hidden="true">${book.symbol}</span>` : "";
            const twoDigitClass = book.label.length >= 2 ? " two-digit" : "";
            btn.innerHTML = `${symHtml}<span class="desk-label${twoDigitClass}" aria-hidden="true">${book.label}</span>`;
            slot.appendChild(btn);
          }
        }
        this.deskAreaEl.appendChild(slot);
      }
    }
    revealDeskBooks() {
      if (!this.deskHiddenUntilCrashLands) return;
      this.deskHiddenUntilCrashLands = false;
      const cards = this.deskAreaEl.querySelectorAll(
        ".desk-book, .stack-book-under"
      );
      cards.forEach((b) => {
        b.style.transition = "opacity 0.14s ease";
        b.style.opacity = "1";
      });
    }
    updateProgressHud() {
      const config = this.getConfig();
      this.hudProgressEl.textContent = `${this.shelfIds.length}/${config.totalBooks}`;
    }
    showCallout(html) {
      this.centerCalloutEl.innerHTML = html;
      this.centerCalloutEl.classList.remove("hidden");
    }
    hideCallout() {
      this.centerCalloutEl.innerHTML = "";
      this.centerCalloutEl.classList.add("hidden");
    }
    onAnimationFrame = (now) => {
      const rawDt = now - this.lastFrameTime;
      this.lastFrameTime = now;
      if (!this.paused) {
        const dt = Math.min(Math.max(rawDt, 0), 100);
        this.stepMs(dt);
      }
      this.rafId = requestAnimationFrame(this.onAnimationFrame);
    };
    stepMs(dtMs) {
      if (dtMs <= 0) return;
      if (this.phase === "intro_tidy") {
        this.phaseElapsedMs += dtMs;
        if (this.phaseElapsedMs >= INTRO_TIDY_MS) {
          this.triggerCrashSequence();
        }
        return;
      }
      if (this.phase === "intro_crash") {
        this.phaseElapsedMs += dtMs;
        if (this.phaseElapsedMs >= 460 && this.deskHiddenUntilCrashLands) {
          this.revealDeskBooks();
        }
        if (this.phaseElapsedMs >= INTRO_CRASH_MS) {
          this.revealDeskBooks();
          this.phase = "countdown";
          this.phaseElapsedMs = 0;
          this.lastCountdownShown = null;
          this.aiSpeechEl.textContent = "\u300C\u76EE\u6A19\u306E\u9806\u756A\u3069\u304A\u308A\u306B\u3001\u304A\u9858\u3044\u3057\u307E\u3059\uFF01\u300D";
          this.updateCountdownVisual();
        }
        return;
      }
      if (this.phase === "countdown") {
        this.phaseElapsedMs += dtMs;
        if (this.phaseElapsedMs >= COUNTDOWN_TOTAL_MS) {
          const overflow = this.phaseElapsedMs - COUNTDOWN_TOTAL_MS;
          this.phase = "playing";
          this.phaseElapsedMs = 0;
          this.elapsedMs = overflow;
          this.goBannerRemainingMs = 460;
          this.sfx.playCountdown(0);
          this.showCallout(
            '<div class="countdown-callout"><div class="ai-sprite countdown-ai ai-cell-2-2" aria-hidden="true"></div><div class="countdown-text is-go">GO!</div></div>'
          );
          const config = this.getConfig();
          if (config.stackedDesk) {
            this.aiSpeechEl.textContent = this.isCoarsePointer ? "\u300C\u6A2A\u30D5\u30EA\u30C3\u30AF\u3067\u4E0A\u306E\u672C\u3092\u3069\u304B\u3057\u3066\u3001\u4E0B\u306E\u672C\u3082\u63A2\u3057\u307E\u3057\u3087\u3046\uFF01\u300D" : "\u300C\u6A2A\u30C9\u30E9\u30C3\u30B0\u30FB\u5DE6\u53F3\u30AD\u30FC\u3067\u3069\u304B\u3057\u3066\u3001\u4E0A\u3084Enter\u3067\u68DA\u3078\uFF01\u300D";
          } else {
            this.aiSpeechEl.textContent = this.isCoarsePointer ? "\u300C\u4E0A\u30D5\u30EA\u30C3\u30AF\u3067\u68DA\u3078\u30FB\u4E0B\u30D5\u30EA\u30C3\u30AF\u3067\u623B\u305B\u307E\u3059\u300D" : "\u300C\u4E0A\u30C9\u30E9\u30C3\u30B0\u3067\u68DA\u3078\u30FB\u4E0B\u30C9\u30E9\u30C3\u30B0\u3067\u623B\u3059\uFF08Enter\u3067\u3082\u53EF\uFF09\u300D";
          }
          this.hudTimeEl.textContent = formatTime(this.elapsedMs);
          return;
        }
        this.updateCountdownVisual();
        return;
      }
      if (this.phase === "playing") {
        this.elapsedMs += dtMs;
        this.hudTimeEl.textContent = formatTime(this.elapsedMs);
        if (this.goBannerRemainingMs > 0) {
          this.goBannerRemainingMs -= dtMs;
          if (this.goBannerRemainingMs <= 0) {
            this.hideCallout();
          }
        }
      }
    }
    updateCountdownVisual() {
      const stepIndex = Math.floor(this.phaseElapsedMs / COUNTDOWN_STEP_MS);
      const num = Math.max(1, 3 - stepIndex);
      if (this.lastCountdownShown !== num) {
        this.lastCountdownShown = num;
        this.sfx.playCountdown(num);
        this.showCallout(
          `<div class="countdown-callout"><div class="ai-sprite countdown-ai ai-cell-2-2" aria-hidden="true"></div><div class="countdown-text">${num}</div></div>`
        );
      }
    }
    getPublicState() {
      const config = this.getConfig();
      const screen = this.phase === "title" ? "title" : this.phase === "result" ? "gameover" : "playing";
      return {
        screen,
        phase: this.phase,
        difficulty: this.selectedDifficulty,
        elapsedMs: Math.round(this.elapsedMs),
        score: this.shelfIds.length,
        lives: 1,
        removeCount: this.removeCount,
        shelfCount: this.shelfIds.length,
        totalBooks: config.totalBooks,
        isSolved: this.isSolved(),
        player: { x: 0, y: 0 }
      };
    }
    exposeWindowHandle() {
      const self = this;
      const handle = {
        get state() {
          return self.getPublicState();
        },
        sim(seconds) {
          const totalMs = Math.max(0, seconds * 1e3);
          const step = 16;
          let remaining = totalMs;
          while (remaining > 0) {
            const dt = Math.min(step, remaining);
            self.stepMs(dt);
            remaining -= dt;
          }
        },
        pause() {
          self.paused = true;
        },
        resume() {
          self.paused = false;
          self.lastFrameTime = performance.now();
        },
        startDifficulty(id) {
          if (DIFFICULTY_MAP[id]) {
            self.startRound(id);
          }
        },
        flickDeskSlot(slotIndex) {
          if (self.getConfig().stackedDesk) {
            const stack = self.deskStacks[slotIndex];
            if (!stack || stack.length === 0) return false;
            return self.putBookToShelf(stack[stack.length - 1]);
          }
          const bookId = self.deskSlots[slotIndex];
          if (!bookId) return false;
          return self.putBookToShelf(bookId);
        },
        flickShelfIndex(shelfIndex) {
          const bookId = self.shelfIds[shelfIndex];
          if (!bookId) return false;
          return self.removeBookFromShelf(bookId);
        },
        cycleChaosStack(stackIndex, dir = 1) {
          return self.cycleChaosStack(stackIndex, dir);
        },
        solveNextBook() {
          if (self.phase !== "playing") return false;
          const config = self.getConfig();
          const nextIdx = self.shelfIds.length;
          if (nextIdx >= config.totalBooks) return false;
          const targetBook = config.books[nextIdx];
          if (config.stackedDesk) {
            const stackIdx = self.deskStacks.findIndex((s) => s.includes(targetBook.id));
            if (stackIdx === -1) return false;
            let guard = 0;
            while (self.deskStacks[stackIdx][self.deskStacks[stackIdx].length - 1] !== targetBook.id && guard < 6) {
              self.cycleChaosStack(stackIdx, 1);
              guard += 1;
            }
          }
          return self.putBookToShelf(targetBook.id);
        }
      };
      window.game = handle;
    }
    dispose() {
      cancelAnimationFrame(this.rafId);
      window.removeEventListener("pointermove", this.onPointerMove);
      window.removeEventListener("pointerup", this.onPointerEnd);
      window.removeEventListener("pointercancel", this.onPointerEnd);
    }
  };

  // src/main.ts
  async function bootstrap() {
    if (document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch {
      }
    }
    const sfx = new StudySfx();
    const game = new BookshelfGame(sfx);
    await game.init();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      void bootstrap();
    });
  } else {
    void bootstrap();
  }
})();
//# sourceMappingURL=data:application/json;base64,ewogICJ2ZXJzaW9uIjogMywKICAic291cmNlcyI6IFsiLi4vLi4vb3B0L3BpbGxvd2ZvcnQvd2ViLWtpdC9wbGF0Zm9ybS50cyIsICIuLi8uLi9vcHQvcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvLnRzIiwgIi4uL3NyYy9hdWRpby50cyIsICIuLi9zcmMvZGlmZmljdWx0aWVzLnRzIiwgIi4uL3NyYy9zdG9yYWdlLnRzIiwgIi4uL3NyYy9nYW1lLnRzIiwgIi4uL3NyYy9tYWluLnRzIl0sCiAgInNvdXJjZXNDb250ZW50IjogWyIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgUGxhdGZvcm0gc3RvcmFnZSwgYXV0by1zYXZlLCBhbmQgdG91Y2gtZ2FtZXBhZCBoZWxwZXJzIGZvclxuICogUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogV3JhcHMgYHdpbmRvdy5waWxsb3dmb3J0Py5zdG9yYWdlYCAod2l0aCBhIHNhZmUgYGxvY2FsU3RvcmFnZWAgZmFsbGJhY2sgZm9yXG4gKiBsb2NhbCBwbGF5dGVzdHMgYW5kIHN0YW5kYWxvbmUgcHJldmlld3MpIGFuZCBgd2luZG93LnBpbGxvd2ZvcnQ/LmdhbWVwYWRgXG4gKiBzbyBnYW1lcyBkbyBub3QgbmVlZCB0byByZS1pbXBsZW1lbnQgcGVyc2lzdGVuY2UgcGx1bWJpbmcgb3IgcmVhZCBTREsgYC5kLnRzYFxuICogZmlsZXMgb24gZXZlcnkgYnVpbGQuXG4gKi9cblxuLyoqIEEgdG91Y2gtZ2FtZXBhZCBidXR0b24gc3BlYyBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IHR5cGUgR2FtZXBhZEJ1dHRvbiA9IHRydWUgfCBzdHJpbmcgfCB7bGFiZWw6IHN0cmluZzsga2V5OiBzdHJpbmd9O1xuXG4vKiogVG91Y2gtZ2FtZXBhZCBjb250cm9sIGxheW91dCBtYXRjaGluZyBgcGlsbG93Zm9ydC9nYW1lcGFkLmQudHNgLiAqL1xuZXhwb3J0IGludGVyZmFjZSBHYW1lcGFkQ29udHJvbHMge1xuICBkcGFkPzogdHJ1ZSB8ICdhcnJvd3MnIHwgJ3dhc2QnO1xuICBhPzogR2FtZXBhZEJ1dHRvbjtcbiAgYj86IEdhbWVwYWRCdXR0b247XG4gIHg/OiBHYW1lcGFkQnV0dG9uO1xuICB5PzogR2FtZXBhZEJ1dHRvbjtcbiAgbG9vaz86IChkeDogbnVtYmVyLCBkeTogbnVtYmVyKSA9PiB2b2lkO1xuICB6b29tPzogdHJ1ZTtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHJlZ2lzdGVyQXV0b1NhdmUoKSwgbWF0Y2hpbmcgYHBpbGxvd2ZvcnQvc3RvcmFnZS5kLnRzYC4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQXV0b1NhdmVPcHRpb25zIHtcbiAgLyoqIFBlcmlvZGljIHNhdmUgaW50ZXJ2YWwgaW4gbXMgKGRlZmF1bHQgMTAwMDAsIG1pbiAxMDAwOyAwIGRpc2FibGVzKS4gKi9cbiAgaW50ZXJ2YWxNcz86IG51bWJlcjtcbiAgLyoqIFdoZW4gc2V0LCBwZXJzaXN0cyB0aGUgY2FsbGJhY2sncyByZXR1cm4gdmFsdWUgdW5kZXIgdGhpcyBzaW5nbGUga2V5LiAqL1xuICBrZXk/OiBzdHJpbmc7XG59XG5cbi8qKiBDYWxsYmFjayBwYXNzZWQgdG8gcmVnaXN0ZXJBdXRvU2F2ZSgpLiAqL1xuZXhwb3J0IHR5cGUgQXV0b1NhdmVDYWxsYmFjayA9IChcbiAgcmVhc29uOiBzdHJpbmcsXG4pID0+XG4gIHwgUmVjb3JkPHN0cmluZywgdW5rbm93bj5cbiAgfCB1bmtub3duXG4gIHwgdm9pZFxuICB8IFByb21pc2U8UmVjb3JkPHN0cmluZywgdW5rbm93bj4gfCB1bmtub3duIHwgdm9pZD47XG5cbmludGVyZmFjZSBQaWxsb3dmb3J0U3RvcmFnZSB7XG4gIGdldDxUID0gdW5rbm93bj4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZT86IFQpOiBQcm9taXNlPFQgfCBudWxsPjtcbiAgc2V0PFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD47XG4gIGRlbGV0ZShrZXk6IHN0cmluZyk6IFByb21pc2U8dm9pZD47XG4gIG9uQXV0b1NhdmUoY2FsbGJhY2s6IEF1dG9TYXZlQ2FsbGJhY2ssIG9wdGlvbnM/OiBBdXRvU2F2ZU9wdGlvbnMpOiAoKSA9PiB2b2lkO1xufVxuXG5pbnRlcmZhY2UgUGlsbG93Zm9ydEdsb2JhbCB7XG4gIHN0b3JhZ2U/OiBQaWxsb3dmb3J0U3RvcmFnZTtcbiAgZ2FtZXBhZD86IHtcbiAgICBzZXRDb250cm9scyhjb250cm9sczogR2FtZXBhZENvbnRyb2xzIHwgbnVsbCk6IHZvaWQ7XG4gIH07XG59XG5cbi8qKlxuICogTWF4IHRpbWUgKG1zKSB0byB3YWl0IGZvciB0aGUgcGFyZW50LWZyYW1lIHN0b3JhZ2UgYnJpZGdlIGJlZm9yZSBmYWxsaW5nIGJhY2tcbiAqIHRvIGBsb2NhbFN0b3JhZ2VgLiBQcmV2ZW50cyAxNXMgZnJlZXplcyB3aGVuIGEgZ2FtZSBpcyBlbWJlZGRlZCBpbiBhbiBpZnJhbWVcbiAqIHdpdGhvdXQgUGlsbG93Zm9ydCdzIHN0b3JhZ2UgaG9zdCAoZS5nLiBaaXBsaW5lIFN4UyBvciBDcm93ZFBpeCkuXG4gKi9cbmNvbnN0IEhPU1RfU1RPUkFHRV9USU1FT1VUX01TID0gMjAwMDtcblxuLyoqIFN0b3JhZ2UgaW5zdGFuY2VzIHRoYXQgdGltZWQgb3V0IHdpdGggbm8gaG9zdCByZXNwb25kZXIgKGNpcmN1aXQgYnJlYWtlcikuICovXG5jb25zdCB0aW1lZE91dFN0b3JhZ2VzID0gbmV3IFdlYWtTZXQ8UGlsbG93Zm9ydFN0b3JhZ2U+KCk7XG5cbmZ1bmN0aW9uIGdldFBpbGxvd2ZvcnQoKTogUGlsbG93Zm9ydEdsb2JhbCB8IHVuZGVmaW5lZCB7XG4gIHJldHVybiAoZ2xvYmFsVGhpcyBhcyB7cGlsbG93Zm9ydD86IFBpbGxvd2ZvcnRHbG9iYWx9KS5waWxsb3dmb3J0O1xufVxuXG5mdW5jdGlvbiBjYWxsSG9zdFN0b3JhZ2U8VD4oXG4gIHN0b3JhZ2U6IFBpbGxvd2ZvcnRTdG9yYWdlLFxuICBmbjogKCkgPT4gUHJvbWlzZTxUPixcbik6IFByb21pc2U8VD4ge1xuICBpZiAodGltZWRPdXRTdG9yYWdlcy5oYXMoc3RvcmFnZSkpIHtcbiAgICByZXR1cm4gUHJvbWlzZS5yZWplY3QobmV3IEVycm9yKCdIb3N0IHN0b3JhZ2UgdGltZWQgb3V0JykpO1xuICB9XG4gIHJldHVybiBuZXcgUHJvbWlzZTxUPigocmVzb2x2ZSwgcmVqZWN0KSA9PiB7XG4gICAgbGV0IHNldHRsZWQgPSBmYWxzZTtcbiAgICBjb25zdCB0aW1lciA9IHNldFRpbWVvdXQoKCkgPT4ge1xuICAgICAgaWYgKHNldHRsZWQpIHJldHVybjtcbiAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgdGltZWRPdXRTdG9yYWdlcy5hZGQoc3RvcmFnZSk7XG4gICAgICBjb25zb2xlLndhcm4oXG4gICAgICAgICdbd2ViLWtpdF0gaG9zdCBzdG9yYWdlIHRpbWVkIG91dDsgZmFsbGluZyBiYWNrIHRvIGxvY2FsU3RvcmFnZSBmb3IgdGhpcyBzZXNzaW9uLicsXG4gICAgICApO1xuICAgICAgcmVqZWN0KG5ldyBFcnJvcignSG9zdCBzdG9yYWdlIHRpbWVkIG91dCcpKTtcbiAgICB9LCBIT1NUX1NUT1JBR0VfVElNRU9VVF9NUyk7XG5cbiAgICBQcm9taXNlLnJlc29sdmUoKVxuICAgICAgLnRoZW4oZm4pXG4gICAgICAudGhlbihcbiAgICAgICAgKHZhbHVlKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVzb2x2ZSh2YWx1ZSk7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgICAoZXJyKSA9PiB7XG4gICAgICAgICAgY2xlYXJUaW1lb3V0KHRpbWVyKTtcbiAgICAgICAgICBpZiAoIXNldHRsZWQpIHtcbiAgICAgICAgICAgIHNldHRsZWQgPSB0cnVlO1xuICAgICAgICAgICAgcmVqZWN0KGVycik7XG4gICAgICAgICAgfVxuICAgICAgICB9LFxuICAgICAgKTtcbiAgfSk7XG59XG5cbmZ1bmN0aW9uIHJlYWRMb2NhbFN0b3JhZ2U8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFQge1xuICB0cnkge1xuICAgIGNvbnN0IHJhdyA9IGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5nZXRJdGVtKGtleSk7XG4gICAgaWYgKHJhdyA9PT0gbnVsbCB8fCByYXcgPT09IHVuZGVmaW5lZCkgcmV0dXJuIGRlZmF1bHRWYWx1ZTtcbiAgICByZXR1cm4gSlNPTi5wYXJzZShyYXcpIGFzIFQ7XG4gIH0gY2F0Y2gge1xuICAgIHJldHVybiBkZWZhdWx0VmFsdWU7XG4gIH1cbn1cblxuZnVuY3Rpb24gd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5OiBzdHJpbmcsIHZhbHVlOiB1bmtub3duKTogdm9pZCB7XG4gIHRyeSB7XG4gICAgaWYgKHZhbHVlID09PSB1bmRlZmluZWQpIHtcbiAgICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuICAgIGNvbnN0IHNlcmlhbGl6ZWQgPSBKU09OLnN0cmluZ2lmeSh2YWx1ZSk7XG4gICAgaWYgKHNlcmlhbGl6ZWQgIT09IHVuZGVmaW5lZCkge1xuICAgICAgZ2xvYmFsVGhpcy5sb2NhbFN0b3JhZ2U/LnNldEl0ZW0oa2V5LCBzZXJpYWxpemVkKTtcbiAgICB9XG4gIH0gY2F0Y2gge1xuICAgIC8vIE9wYXF1ZSBibG9iOiBpZnJhbWVzIGFuZCBxdW90YSBlcnJvcnMgdGhyb3c7IGlnbm9yZSBzYWZlbHkuXG4gIH1cbn1cblxuLyoqXG4gKiBSZWFkcyBwZXJzaXN0ZWQgSlNPTiBmb3IgYGtleWAsIGZhbGxpbmcgYmFjayB0byBgbG9jYWxTdG9yYWdlYCBhbmQgdGhlblxuICogYGRlZmF1bHRWYWx1ZWAgd2hlbiBtaXNzaW5nIG9yIHVucmVhZGFibGUuXG4gKi9cbmV4cG9ydCBhc3luYyBmdW5jdGlvbiBsb2FkU3RhdGU8VD4oa2V5OiBzdHJpbmcsIGRlZmF1bHRWYWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uZ2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IHZhbHVlID0gYXdhaXQgY2FsbEhvc3RTdG9yYWdlKHN0b3JhZ2UsICgpID0+XG4gICAgICAgIHN0b3JhZ2UuZ2V0PFQ+KGtleSwgZGVmYXVsdFZhbHVlKSxcbiAgICAgICk7XG4gICAgICByZXR1cm4gdmFsdWUgPT09IG51bGwgfHwgdmFsdWUgPT09IHVuZGVmaW5lZCA/IGRlZmF1bHRWYWx1ZSA6IHZhbHVlO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgcmV0dXJuIHJlYWRMb2NhbFN0b3JhZ2Uoa2V5LCBkZWZhdWx0VmFsdWUpO1xufVxuXG4vKipcbiAqIFBlcnNpc3RzIEpTT04tc2VyaWFsaXphYmxlIGB2YWx1ZWAgdW5kZXIgYGtleWAgdmlhIHBsYXRmb3JtIHN0b3JhZ2UsIGZhbGxpbmdcbiAqIGJhY2sgdG8gYGxvY2FsU3RvcmFnZWAuIE5ldmVyIHRocm93cyBvbiBzdG9yYWdlIHVuYXZhaWxhYmlsaXR5LlxuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZVN0YXRlPFQ+KGtleTogc3RyaW5nLCB2YWx1ZTogVCk6IFByb21pc2U8VD4ge1xuICBjb25zdCBzdG9yYWdlID0gZ2V0UGlsbG93Zm9ydCgpPy5zdG9yYWdlO1xuICBpZiAoc3RvcmFnZT8uc2V0KSB7XG4gICAgdHJ5IHtcbiAgICAgIHJldHVybiBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5zZXQoa2V5LCB2YWx1ZSkpO1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gRmFsbCB0aHJvdWdoIHRvIGxvY2FsU3RvcmFnZSBmYWxsYmFjay5cbiAgICB9XG4gIH1cbiAgd3JpdGVMb2NhbFN0b3JhZ2Uoa2V5LCB2YWx1ZSk7XG4gIHJldHVybiB2YWx1ZTtcbn1cblxuLyoqIERlbGV0ZXMgYGtleWAgZnJvbSBwbGF0Zm9ybSBzdG9yYWdlIChvciBgbG9jYWxTdG9yYWdlYCBmYWxsYmFjaykuICovXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gZGVsZXRlU3RhdGUoa2V5OiBzdHJpbmcpOiBQcm9taXNlPHZvaWQ+IHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/LmRlbGV0ZSkge1xuICAgIHRyeSB7XG4gICAgICBhd2FpdCBjYWxsSG9zdFN0b3JhZ2Uoc3RvcmFnZSwgKCkgPT4gc3RvcmFnZS5kZWxldGUoa2V5KSk7XG4gICAgICByZXR1cm47XG4gICAgfSBjYXRjaCB7XG4gICAgICAvLyBGYWxsIHRocm91Z2ggdG8gbG9jYWxTdG9yYWdlIGZhbGxiYWNrLlxuICAgIH1cbiAgfVxuICB0cnkge1xuICAgIGdsb2JhbFRoaXMubG9jYWxTdG9yYWdlPy5yZW1vdmVJdGVtKGtleSk7XG4gIH0gY2F0Y2gge1xuICAgIC8vIElnbm9yZSBpbiBvcGFxdWUgaWZyYW1lcy5cbiAgfVxufVxuXG5mdW5jdGlvbiBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKFxuICBkYXRhOiB1bmtub3duLFxuICBvcHRpb25zOiBBdXRvU2F2ZU9wdGlvbnMsXG4pOiB2b2lkIHtcbiAgaWYgKGRhdGEgPT09IHVuZGVmaW5lZCB8fCBkYXRhID09PSBudWxsKSByZXR1cm47XG4gIGlmIChvcHRpb25zLmtleSkge1xuICAgIHdyaXRlTG9jYWxTdG9yYWdlKG9wdGlvbnMua2V5LCBkYXRhKTtcbiAgfSBlbHNlIGlmICh0eXBlb2YgZGF0YSA9PT0gJ29iamVjdCcgJiYgIUFycmF5LmlzQXJyYXkoZGF0YSkpIHtcbiAgICBmb3IgKGNvbnN0IFtrLCB2XSBvZiBPYmplY3QuZW50cmllcyhkYXRhIGFzIFJlY29yZDxzdHJpbmcsIHVua25vd24+KSkge1xuICAgICAgaWYgKHYgIT09IHVuZGVmaW5lZCkgd3JpdGVMb2NhbFN0b3JhZ2Uoaywgdik7XG4gICAgfVxuICB9XG59XG5cbmFzeW5jIGZ1bmN0aW9uIHBlcnNpc3RBdXRvU2F2ZVJlc3VsdChcbiAgZGF0YTogdW5rbm93bixcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zLFxuKTogUHJvbWlzZTx2b2lkPiB7XG4gIGlmIChkYXRhID09PSB1bmRlZmluZWQgfHwgZGF0YSA9PT0gbnVsbCkgcmV0dXJuO1xuICBpZiAob3B0aW9ucy5rZXkpIHtcbiAgICBhd2FpdCBzYXZlU3RhdGUob3B0aW9ucy5rZXksIGRhdGEpO1xuICB9IGVsc2UgaWYgKHR5cGVvZiBkYXRhID09PSAnb2JqZWN0JyAmJiAhQXJyYXkuaXNBcnJheShkYXRhKSkge1xuICAgIGF3YWl0IFByb21pc2UuYWxsKFxuICAgICAgT2JqZWN0LmVudHJpZXMoZGF0YSBhcyBSZWNvcmQ8c3RyaW5nLCB1bmtub3duPilcbiAgICAgICAgLmZpbHRlcigoWywgdl0pID0+IHYgIT09IHVuZGVmaW5lZClcbiAgICAgICAgLm1hcCgoW2ssIHZdKSA9PiBzYXZlU3RhdGUoaywgdikpLFxuICAgICk7XG4gIH1cbn1cblxuLyoqXG4gKiBSZWdpc3RlcnMgYW4gYXV0by1zYXZlIGNhbGxiYWNrIHVzaW5nIGBwaWxsb3dmb3J0LnN0b3JhZ2Uub25BdXRvU2F2ZWAgd2hlblxuICogYXZhaWxhYmxlLCBvciBmYWxscyBiYWNrIHRvIGB2aXNpYmlsaXR5Y2hhbmdlYCwgYHBhZ2VoaWRlYCwgYW5kIGEgcGVyaW9kaWNcbiAqIHRpbWVyIHdyaXRpbmcgdGhyb3VnaCBgc2F2ZVN0YXRlYC4gUmV0dXJucyBgdW5zdWJzY3JpYmUoKWAuXG4gKi9cbmV4cG9ydCBmdW5jdGlvbiByZWdpc3RlckF1dG9TYXZlKFxuICBjYWxsYmFjazogQXV0b1NhdmVDYWxsYmFjayxcbiAgb3B0aW9uczogQXV0b1NhdmVPcHRpb25zID0ge30sXG4pOiAoKSA9PiB2b2lkIHtcbiAgY29uc3Qgc3RvcmFnZSA9IGdldFBpbGxvd2ZvcnQoKT8uc3RvcmFnZTtcbiAgaWYgKHN0b3JhZ2U/Lm9uQXV0b1NhdmUgJiYgIXRpbWVkT3V0U3RvcmFnZXMuaGFzKHN0b3JhZ2UpKSB7XG4gICAgcmV0dXJuIHN0b3JhZ2Uub25BdXRvU2F2ZShhc3luYyAocmVhc29uKSA9PiB7XG4gICAgICBjb25zdCBkYXRhID0gYXdhaXQgY2FsbGJhY2socmVhc29uKTtcbiAgICAgIGlmICh0aW1lZE91dFN0b3JhZ2VzLmhhcyhzdG9yYWdlKSkge1xuICAgICAgICBhd2FpdCBwZXJzaXN0QXV0b1NhdmVSZXN1bHQoZGF0YSwgb3B0aW9ucyk7XG4gICAgICAgIHJldHVybiB1bmRlZmluZWQ7XG4gICAgICB9XG4gICAgICAvLyBNaXJyb3IgdG8gbG9jYWxTdG9yYWdlIChjYXVnaHQgbm8tb3AgaW4gcmVhbCBQaWxsb3dmb3J0IGdhbWUgaWZyYW1lcylcbiAgICAgIC8vIHNvIGhvc3RsZXNzIGlmcmFtZXMgc3RpbGwgcGVyc2lzdCBpZiBubyBlYXJsaWVyIHJlYWQgdGltZWQgb3V0LCB3aGlsZVxuICAgICAgLy8gcmV0dXJuaW5nIGBkYXRhYCBwcmVzZXJ2ZXMgc3RvcmFnZS5qcydzIHNldEJhdGNoICsgZmx1c2hJbW1lZGlhdGUuXG4gICAgICBtaXJyb3JBdXRvU2F2ZVRvTG9jYWxTdG9yYWdlKGRhdGEsIG9wdGlvbnMpO1xuICAgICAgcmV0dXJuIGRhdGE7XG4gICAgfSwgb3B0aW9ucyk7XG4gIH1cblxuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgY29uc3QgcnVuID0gYXN5bmMgKHJlYXNvbjogc3RyaW5nKSA9PiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgdHJ5IHtcbiAgICAgIGNvbnN0IGRhdGEgPSBhd2FpdCBjYWxsYmFjayhyZWFzb24pO1xuICAgICAgYXdhaXQgcGVyc2lzdEF1dG9TYXZlUmVzdWx0KGRhdGEsIG9wdGlvbnMpO1xuICAgIH0gY2F0Y2ggKGVycm9yKSB7XG4gICAgICBjb25zb2xlLmVycm9yKCdbd2ViLWtpdF0gYXV0by1zYXZlOicsIGVycm9yKTtcbiAgICB9XG4gIH07XG5cbiAgY29uc3QgYWJvcnQgPSBuZXcgQWJvcnRDb250cm9sbGVyKCk7XG4gIGNvbnN0IGxpc3RlbmVyT3B0cyA9IHtzaWduYWw6IGFib3J0LnNpZ25hbH07XG4gIGNvbnN0IGRvYyA9IChnbG9iYWxUaGlzIGFzIHtkb2N1bWVudD86IERvY3VtZW50fSkuZG9jdW1lbnQ7XG4gIGNvbnN0IHdpbiA9IChnbG9iYWxUaGlzIGFzIHt3aW5kb3c/OiBXaW5kb3d9KS53aW5kb3c7XG4gIGRvYz8uYWRkRXZlbnRMaXN0ZW5lcihcbiAgICAndmlzaWJpbGl0eWNoYW5nZScsXG4gICAgKCkgPT4ge1xuICAgICAgaWYgKGRvYz8udmlzaWJpbGl0eVN0YXRlID09PSAnaGlkZGVuJykgdm9pZCBydW4oJ3Zpc2liaWxpdHljaGFuZ2UnKTtcbiAgICB9LFxuICAgIGxpc3RlbmVyT3B0cyxcbiAgKTtcbiAgd2luPy5hZGRFdmVudExpc3RlbmVyKCdwYWdlaGlkZScsICgpID0+IHZvaWQgcnVuKCdwYWdlaGlkZScpLCBsaXN0ZW5lck9wdHMpO1xuXG4gIGNvbnN0IHJhd0ludGVydmFsID0gb3B0aW9ucy5pbnRlcnZhbE1zID8/IDEwMDAwO1xuICBsZXQgdGltZXI6IFJldHVyblR5cGU8dHlwZW9mIHNldEludGVydmFsPiB8IG51bGwgPSBudWxsO1xuICBpZiAoTnVtYmVyLmlzRmluaXRlKHJhd0ludGVydmFsKSAmJiByYXdJbnRlcnZhbCA+IDApIHtcbiAgICBjb25zdCBjbGFtcGVkTXMgPSBNYXRoLm1heCgxMDAwLCByYXdJbnRlcnZhbCk7XG4gICAgdGltZXIgPSBzZXRJbnRlcnZhbCgoKSA9PiB2b2lkIHJ1bignaW50ZXJ2YWwnKSwgY2xhbXBlZE1zKTtcbiAgfVxuXG4gIHJldHVybiAoKSA9PiB7XG4gICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgIGFib3J0LmFib3J0KCk7XG4gICAgaWYgKHRpbWVyICE9PSBudWxsKSBjbGVhckludGVydmFsKHRpbWVyKTtcbiAgfTtcbn1cblxuLyoqXG4gKiBTaG93cyBvciB1cGRhdGVzIHRvdWNoIGNvbnRyb2xzIG9uIHBob25lcywgb3IgaGlkZXMgdGhlbSB3aGVuIGBudWxsYC5cbiAqIFNhZmUgbm8tb3Agd2hlbiB0aGUgdG91Y2gtZ2FtZXBhZCBzY3JpcHQgaXMgbm90IGxvYWRlZC5cbiAqL1xuZXhwb3J0IGZ1bmN0aW9uIHNldFRvdWNoQ29udHJvbHMoY29udHJvbHM6IEdhbWVwYWRDb250cm9scyB8IG51bGwpOiB2b2lkIHtcbiAgdHJ5IHtcbiAgICAoXG4gICAgICBnbG9iYWxUaGlzIGFzIHtwaWxsb3dmb3J0PzogUGlsbG93Zm9ydEdsb2JhbH1cbiAgICApLnBpbGxvd2ZvcnQ/LmdhbWVwYWQ/LnNldENvbnRyb2xzKGNvbnRyb2xzKTtcbiAgfSBjYXRjaCB7XG4gICAgLy8gSWdub3JlIGlmIHRvdWNoLWdhbWVwYWQgaG9zdCBzY3JpcHQgaXMgdW5hdmFpbGFibGUuXG4gIH1cbn1cbiIsICIvKipcbiAqIEBmaWxlb3ZlcnZpZXcgRW5naW5lLWFnbm9zdGljIFdlYiBBdWRpbyBwbHVtYmluZyBmb3IgUGlsbG93Zm9ydCBXZWIgZ2FtZXMuXG4gKlxuICogSGFuZGxlcyBmaXJzdC1nZXN0dXJlIEF1ZGlvQ29udGV4dCB1bmxvY2ssIGlmcmFtZS1zYWZlIGBmZXRjaChzdHJpbmcpYCBhdWRpb1xuICogbG9hZGluZywgbG9vcGluZyBCR00gd2l0aCBjcm9zc2ZhZGUvc3RvcCwgcmF0ZS1saW1pdGVkIG9uZS1zaG90IFNGWCwgdm9sdW1lXG4gKiBidXNlcywgYW5kIG9wdGlvbmFsIG11dGUgcGVyc2lzdGVuY2UuIENvbnRhaW5zIG5vIHByZXNldCBzb3VuZHM7IGV4cG9zZXNcbiAqIGBjb250ZXh0YCBhbmQgYHNmeEdhaW5gL2BiZ21HYWluYCBzbyBnYW1lcyB3aXRoIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzIGNhblxuICogY29ubmVjdCBpbnRvIHRoZSBzYW1lIHVubG9ja2VkLCBtdXRlLWF3YXJlIGJ1cy5cbiAqL1xuXG5pbXBvcnQge2xvYWRTdGF0ZSwgc2F2ZVN0YXRlfSBmcm9tICdAcGlsbG93Zm9ydC93ZWIta2l0L3BsYXRmb3JtJztcblxuLyoqIE9wdGlvbnMgZm9yIGNyZWF0ZUF1ZGlvKCkuICovXG5leHBvcnQgaW50ZXJmYWNlIEF1ZGlvT3B0aW9ucyB7XG4gIC8qKiBJbml0aWFsIEJHTSBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC41LiAqL1xuICBiZ21Wb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIFNGWCBidXMgZ2FpbiBpbiBbMCwgMV0uIERlZmF1bHQgMC44LiAqL1xuICBzZnhWb2x1bWU/OiBudW1iZXI7XG4gIC8qKiBJbml0aWFsIG11dGUgc3RhdGUgKG92ZXJyaWRkZW4gaWYgYG11dGVTdG9yYWdlS2V5YCBoYXMgYSBzYXZlZCB2YWx1ZSkuICovXG4gIG11dGVkPzogYm9vbGVhbjtcbiAgLyoqIFdoZW4gc2V0LCBsb2FkcyBhbmQgcGVyc2lzdHMgdGhlIG11dGUgYm9vbGVhbiB1bmRlciB0aGlzIHN0b3JhZ2Uga2V5LiAqL1xuICBtdXRlU3RvcmFnZUtleT86IHN0cmluZztcbiAgLyoqIERlZmF1bHQgbWluaW11bSBtcyBiZXR3ZWVuIGlkZW50aWNhbCBTRlggcGxheXMuIERlZmF1bHQgNDAuICovXG4gIGRlZmF1bHRTZnhNaW5HYXBNcz86IG51bWJlcjtcbiAgLyoqIFRlc3QgaG9vayBmb3Igc3VwcGx5aW5nIGEgZmFrZSBBdWRpb0NvbnRleHQuICovXG4gIGNyZWF0ZUNvbnRleHQ/OiAoKSA9PiBBdWRpb0NvbnRleHQ7XG4gIC8qKiBUZXN0IGhvb2sgZm9yIHRoZSBtb25vdG9uaWMgY2xvY2sgKG1zKS4gRGVmYXVsdHMgdG8gYHBlcmZvcm1hbmNlLm5vd2AuICovXG4gIG5vdz86ICgpID0+IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlCZ20oKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgQmdtUGxheU9wdGlvbnMge1xuICBsb29wPzogYm9vbGVhbjtcbiAgLyoqIFBlci10cmFjayBnYWluIG11bHRpcGxpZXIgaW4gWzAsIDFdLiBEZWZhdWx0IDEuICovXG4gIHZvbHVtZT86IG51bWJlcjtcbiAgLyoqIE9wdGlvbmFsIGZhZGUtaW4vb3V0IGR1cmF0aW9uIGluIG1zLiBEZWZhdWx0IDAuICovXG4gIGZhZGVNcz86IG51bWJlcjtcbn1cblxuLyoqIE9wdGlvbnMgZm9yIHBsYXlTZngoKS4gKi9cbmV4cG9ydCBpbnRlcmZhY2UgU2Z4UGxheU9wdGlvbnMge1xuICAvKiogUGVyLXBsYXkgZ2FpbiBtdWx0aXBsaWVyIGluIFswLCAxXS4gRGVmYXVsdCAxLiAqL1xuICB2b2x1bWU/OiBudW1iZXI7XG4gIC8qKiBCYXNlIHBsYXliYWNrIHJhdGUuIERlZmF1bHQgMS4gKi9cbiAgcmF0ZT86IG51bWJlcjtcbiAgLyoqIFJhbmRvbSBcdTAwQjEgcGxheWJhY2sgcmF0ZSBzcHJlYWQgKGUuZy4gMC4wOCBcdTIxOTIgW3JhdGUtMC4wOCwgcmF0ZSswLjA4XSkuICovXG4gIGppdHRlcj86IG51bWJlcjtcbiAgLyoqIE1pbmltdW0gbXMgYmV0d2VlbiBwbGF5cyBvZiB0aGUgc2FtZSBrZXkuIERlZmF1bHRzIHRvIGBkZWZhdWx0U2Z4TWluR2FwTXNgLiAqL1xuICBtaW5HYXBNcz86IG51bWJlcjtcbn1cblxuLyoqIEhhbmRsZSByZXR1cm5lZCBieSBjcmVhdGVBdWRpbygpLiAqL1xuZXhwb3J0IGludGVyZmFjZSBBdWRpb01hbmFnZXIge1xuICAvKiogVW5sb2NrZWQgQXVkaW9Db250ZXh0IChudWxsIGJlZm9yZSBmaXJzdCB1bmxvY2sgb3Igd2hlbiB1bnN1cHBvcnRlZCkuICovXG4gIHJlYWRvbmx5IGNvbnRleHQ6IEF1ZGlvQ29udGV4dCB8IG51bGw7XG4gIC8qKiBCR00gZ2FpbiBidXMgZm9yIGN1c3RvbSByb3V0aW5nLiAqL1xuICByZWFkb25seSBiZ21HYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBTRlggZ2FpbiBidXMgZm9yIGN1c3RvbSBXZWIgQXVkaW8gc3ludGhzLiAqL1xuICByZWFkb25seSBzZnhHYWluOiBHYWluTm9kZSB8IG51bGw7XG4gIC8qKiBMYXppbHkgY3JlYXRlcyBhbmQgcmVzdW1lcyB0aGUgQXVkaW9Db250ZXh0OyBzYWZlIHRvIGNhbGwgcmVwZWF0ZWRseS4gKi9cbiAgdW5sb2NrKCk6IFByb21pc2U8dm9pZD47XG4gIC8qKiBQcmVsb2FkcyBuYW1lZCBhdWRpbyBVUkxzIGluIHBhcmFsbGVsOyBuZXZlciByZWplY3RzIG9uIG1pc3NpbmcgZmlsZXMuICovXG4gIGxvYWQoXG4gICAgdHJhY2tzOiBSZWNvcmQ8c3RyaW5nLCBzdHJpbmcgfCBVUkw+LFxuICApOiBQcm9taXNlPHtsb2FkZWQ6IHN0cmluZ1tdOyBmYWlsZWQ6IHN0cmluZ1tdfT47XG4gIC8qKiBQbGF5cyBhIHByZWxvYWRlZCBrZXkgb3IgVVJMIGFzIGxvb3BpbmcgQkdNLiAqL1xuICBwbGF5QmdtKGtleU9yVXJsOiBzdHJpbmcsIG9wdGlvbnM/OiBCZ21QbGF5T3B0aW9ucyk6IHZvaWQ7XG4gIC8qKiBTdG9wcyBhY3RpdmUgQkdNICh3aXRoIG9wdGlvbmFsIGZhZGUtb3V0IGluIG1zKS4gKi9cbiAgc3RvcEJnbShmYWRlTXM/OiBudW1iZXIpOiB2b2lkO1xuICAvKiogUGxheXMgYSBwcmVsb2FkZWQga2V5IG9yIFVSTCBhcyBhIG9uZS1zaG90IFNGWC4gKi9cbiAgcGxheVNmeChrZXlPclVybDogc3RyaW5nLCBvcHRpb25zPzogU2Z4UGxheU9wdGlvbnMpOiB2b2lkO1xuICBzZXRNdXRlZChtdXRlZDogYm9vbGVhbik6IHZvaWQ7XG4gIHRvZ2dsZU11dGUoKTogYm9vbGVhbjtcbiAgaXNNdXRlZCgpOiBib29sZWFuO1xuICBzZXRCZ21Wb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICBzZXRTZnhWb2x1bWUodm9sdW1lOiBudW1iZXIpOiB2b2lkO1xuICAvKiogU3RvcHMgYXVkaW8sIHJlbW92ZXMgZ2VzdHVyZSBsaXN0ZW5lcnMsIGFuZCBjbG9zZXMgdGhlIEF1ZGlvQ29udGV4dC4gKi9cbiAgZGlzcG9zZSgpOiB2b2lkO1xufVxuXG5mdW5jdGlvbiBjbGFtcDAxKHY6IG51bWJlcik6IG51bWJlciB7XG4gIHJldHVybiBOdW1iZXIuaXNGaW5pdGUodikgPyBNYXRoLm1pbigxLCBNYXRoLm1heCgwLCB2KSkgOiAwO1xufVxuXG5hc3luYyBmdW5jdGlvbiByZWFkU2F2ZWRNdXRlKGtleTogc3RyaW5nKTogUHJvbWlzZTxib29sZWFuIHwgbnVsbD4ge1xuICBjb25zdCB2YWwgPSBhd2FpdCBsb2FkU3RhdGU8Ym9vbGVhbiB8IG51bGw+KGtleSwgbnVsbCk7XG4gIHJldHVybiB0eXBlb2YgdmFsID09PSAnYm9vbGVhbicgPyB2YWwgOiBudWxsO1xufVxuXG5mdW5jdGlvbiB3cml0ZVNhdmVkTXV0ZShrZXk6IHN0cmluZywgbXV0ZWQ6IGJvb2xlYW4pOiB2b2lkIHtcbiAgdm9pZCBzYXZlU3RhdGUoa2V5LCBtdXRlZCk7XG59XG5cbi8qKiBDcmVhdGVzIGFuIGVuZ2luZS1hZ25vc3RpYyBXZWIgQXVkaW8gbWFuYWdlciB3aXRoIGF1dG9tYXRpYyBnZXN0dXJlIHVubG9jay4gKi9cbmV4cG9ydCBmdW5jdGlvbiBjcmVhdGVBdWRpbyhvcHRpb25zOiBBdWRpb09wdGlvbnMgPSB7fSk6IEF1ZGlvTWFuYWdlciB7XG4gIGxldCBiZ21Wb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuYmdtVm9sdW1lID8/IDAuNSk7XG4gIGxldCBzZnhWb2x1bWUgPSBjbGFtcDAxKG9wdGlvbnMuc2Z4Vm9sdW1lID8/IDAuOCk7XG4gIGxldCBtdXRlZCA9IEJvb2xlYW4ob3B0aW9ucy5tdXRlZCA/PyBmYWxzZSk7XG4gIGNvbnN0IG11dGVTdG9yYWdlS2V5ID0gb3B0aW9ucy5tdXRlU3RvcmFnZUtleTtcbiAgY29uc3QgZGVmYXVsdFNmeE1pbkdhcE1zID0gTWF0aC5tYXgoMCwgb3B0aW9ucy5kZWZhdWx0U2Z4TWluR2FwTXMgPz8gNDApO1xuICBjb25zdCBub3cgPSBvcHRpb25zLm5vdyA/PyAoKCkgPT4gcGVyZm9ybWFuY2Uubm93KCkpO1xuXG4gIGxldCBjdHg6IEF1ZGlvQ29udGV4dCB8IG51bGwgPSBudWxsO1xuICBsZXQgbWFzdGVyR2FpbjogR2Fpbk5vZGUgfCBudWxsID0gbnVsbDtcbiAgbGV0IGJnbUdhaW46IEdhaW5Ob2RlIHwgbnVsbCA9IG51bGw7XG4gIGxldCBzZnhHYWluOiBHYWluTm9kZSB8IG51bGwgPSBudWxsO1xuICBsZXQgZGlzcG9zZWQgPSBmYWxzZTtcbiAgbGV0IG11dGVFeHBsaWNpdGx5U2V0ID0gZmFsc2U7XG5cbiAgY29uc3QgcmF3Qnl0ZXMgPSBuZXcgTWFwPHN0cmluZywgQXJyYXlCdWZmZXI+KCk7XG4gIGNvbnN0IGRlY29kZWQgPSBuZXcgTWFwPHN0cmluZywgQXVkaW9CdWZmZXI+KCk7XG4gIGNvbnN0IHBlbmRpbmdMb2FkcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPHZvaWQ+PigpO1xuICBjb25zdCByZWdpc3RlcmVkS2V5cyA9IG5ldyBTZXQ8c3RyaW5nPigpO1xuICBjb25zdCBwZW5kaW5nRGVjb2RlcyA9IG5ldyBNYXA8c3RyaW5nLCBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4+KCk7XG4gIGNvbnN0IGxhc3RTZnhBdCA9IG5ldyBNYXA8c3RyaW5nLCBudW1iZXI+KCk7XG5cbiAgbGV0IGN1cnJlbnRCZ206IHtcbiAgICBrZXk6IHN0cmluZztcbiAgICBzb3VyY2U6IEF1ZGlvQnVmZmVyU291cmNlTm9kZTtcbiAgICBnYWluOiBHYWluTm9kZTtcbiAgfSB8IG51bGwgPSBudWxsO1xuICBsZXQgcGVuZGluZ0JnbToge2tleTogc3RyaW5nOyBvcHRzOiBCZ21QbGF5T3B0aW9uc30gfCBudWxsID0gbnVsbDtcbiAgbGV0IGxvYWRpbmdCZ21LZXk6IHN0cmluZyB8IG51bGwgPSBudWxsO1xuICBsZXQgYmdtR2VuZXJhdGlvbiA9IDA7XG5cbiAgaWYgKG11dGVTdG9yYWdlS2V5KSB7XG4gICAgdm9pZCByZWFkU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5KS50aGVuKChzYXZlZCkgPT4ge1xuICAgICAgaWYgKCFkaXNwb3NlZCAmJiAhbXV0ZUV4cGxpY2l0bHlTZXQgJiYgc2F2ZWQgIT09IG51bGwpIHtcbiAgICAgICAgbXV0ZWQgPSBzYXZlZDtcbiAgICAgICAgc3luY0dhaW5zKCk7XG4gICAgICB9XG4gICAgfSk7XG4gIH1cblxuICBmdW5jdGlvbiBzeW5jR2FpbnMoKTogdm9pZCB7XG4gICAgaWYgKG1hc3RlckdhaW4pIG1hc3RlckdhaW4uZ2Fpbi52YWx1ZSA9IG11dGVkID8gMCA6IDE7XG4gICAgaWYgKGJnbUdhaW4pIGJnbUdhaW4uZ2Fpbi52YWx1ZSA9IGJnbVZvbHVtZTtcbiAgICBpZiAoc2Z4R2Fpbikgc2Z4R2Fpbi5nYWluLnZhbHVlID0gc2Z4Vm9sdW1lO1xuICB9XG5cbiAgZnVuY3Rpb24gZW5zdXJlQ29udGV4dCgpOiBBdWRpb0NvbnRleHQgfCBudWxsIHtcbiAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgIGlmIChjdHgpIHJldHVybiBjdHg7XG4gICAgY29uc3QgY3RvciA9XG4gICAgICBvcHRpb25zLmNyZWF0ZUNvbnRleHQgPz9cbiAgICAgICgoKSA9PiB7XG4gICAgICAgIGNvbnN0IEF1ZGlvQ3R4ID1cbiAgICAgICAgICBnbG9iYWxUaGlzLkF1ZGlvQ29udGV4dCA/P1xuICAgICAgICAgIChnbG9iYWxUaGlzIGFzIHt3ZWJraXRBdWRpb0NvbnRleHQ/OiB0eXBlb2YgQXVkaW9Db250ZXh0fSlcbiAgICAgICAgICAgIC53ZWJraXRBdWRpb0NvbnRleHQ7XG4gICAgICAgIGlmICghQXVkaW9DdHgpIHRocm93IG5ldyBFcnJvcignQXVkaW9Db250ZXh0IHVuYXZhaWxhYmxlJyk7XG4gICAgICAgIHJldHVybiBuZXcgQXVkaW9DdHgoKTtcbiAgICAgIH0pO1xuICAgIHRyeSB7XG4gICAgICBjdHggPSBjdG9yKCk7XG4gICAgICBtYXN0ZXJHYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIGJnbUdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgc2Z4R2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBiZ21HYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBzZnhHYWluLmNvbm5lY3QobWFzdGVyR2Fpbik7XG4gICAgICBtYXN0ZXJHYWluLmNvbm5lY3QoY3R4LmRlc3RpbmF0aW9uKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgICAgcmV0dXJuIGN0eDtcbiAgICB9IGNhdGNoIHtcbiAgICAgIGN0eCA9IG51bGw7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiBmZXRjaEJ5dGVzKHVybDogc3RyaW5nIHwgVVJMKTogUHJvbWlzZTxBcnJheUJ1ZmZlciB8IG51bGw+IHtcbiAgICB0cnkge1xuICAgICAgLy8gUGxhaW4gc3RyaW5nIGZldGNoKCkgd29ya3MgaW5zaWRlIHRoZSBibG9iOiBwcmV2aWV3IGlmcmFtZSBicmlkZ2UuXG4gICAgICBjb25zdCByZXMgPSBhd2FpdCBmZXRjaChTdHJpbmcodXJsKSk7XG4gICAgICBpZiAoIXJlcy5vaykgcmV0dXJuIG51bGw7XG4gICAgICByZXR1cm4gYXdhaXQgcmVzLmFycmF5QnVmZmVyKCk7XG4gICAgfSBjYXRjaCB7XG4gICAgICByZXR1cm4gbnVsbDtcbiAgICB9XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiByZXNvbHZlQnVmZmVyKGtleU9yVXJsOiBzdHJpbmcpOiBQcm9taXNlPEF1ZGlvQnVmZmVyIHwgbnVsbD4ge1xuICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY2FjaGVkID0gZGVjb2RlZC5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChjYWNoZWQpIHJldHVybiBjYWNoZWQ7XG4gICAgY29uc3QgaW5mbGlnaHQgPSBwZW5kaW5nRGVjb2Rlcy5nZXQoa2V5T3JVcmwpO1xuICAgIGlmIChpbmZsaWdodCkgcmV0dXJuIGluZmxpZ2h0O1xuXG4gICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICB0cnkge1xuICAgICAgICBjb25zdCBwZW5kaW5nTG9hZCA9IHBlbmRpbmdMb2Fkcy5nZXQoa2V5T3JVcmwpO1xuICAgICAgICBpZiAocGVuZGluZ0xvYWQpIHtcbiAgICAgICAgICBhd2FpdCBwZW5kaW5nTG9hZDtcbiAgICAgICAgICBpZiAoZGlzcG9zZWQpIHJldHVybiBudWxsO1xuICAgICAgICAgIGNvbnN0IGFmdGVyTG9hZCA9IGRlY29kZWQuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgICBpZiAoYWZ0ZXJMb2FkKSByZXR1cm4gYWZ0ZXJMb2FkO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGF1ZGlvQ3R4ID0gZW5zdXJlQ29udGV4dCgpO1xuICAgICAgICBpZiAoIWF1ZGlvQ3R4KSByZXR1cm4gbnVsbDtcbiAgICAgICAgbGV0IGJ5dGVzID0gcmF3Qnl0ZXMuZ2V0KGtleU9yVXJsKTtcbiAgICAgICAgaWYgKCFieXRlcykge1xuICAgICAgICAgIGlmIChyZWdpc3RlcmVkS2V5cy5oYXMoa2V5T3JVcmwpKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBjb25zdCBmZXRjaGVkID0gYXdhaXQgZmV0Y2hCeXRlcyhrZXlPclVybCk7XG4gICAgICAgICAgaWYgKCFmZXRjaGVkIHx8IGRpc3Bvc2VkKSByZXR1cm4gbnVsbDtcbiAgICAgICAgICBieXRlcyA9IGZldGNoZWQ7XG4gICAgICAgIH1cbiAgICAgICAgLy8gU2xpY2Ugc28gZGVjb2RlQXVkaW9EYXRhIGRldGFjaGluZyB0aGUgYnVmZmVyIGRvZXMgbm90IGNvcnJ1cHQgY2FjaGUuXG4gICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGF1ZGlvQ3R4LmRlY29kZUF1ZGlvRGF0YShieXRlcy5zbGljZSgwKSk7XG4gICAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIG51bGw7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIGRlY29kZWQuc2V0KGtleU9yVXJsLCBidWYpO1xuICAgICAgICByZXR1cm4gYnVmO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJhd0J5dGVzLmRlbGV0ZShrZXlPclVybCk7XG4gICAgICAgIHJldHVybiBudWxsO1xuICAgICAgfSBmaW5hbGx5IHtcbiAgICAgICAgcGVuZGluZ0RlY29kZXMuZGVsZXRlKGtleU9yVXJsKTtcbiAgICAgIH1cbiAgICB9KSgpO1xuICAgIHBlbmRpbmdEZWNvZGVzLnNldChrZXlPclVybCwgdGFzayk7XG4gICAgcmV0dXJuIHRhc2s7XG4gIH1cblxuICBmdW5jdGlvbiBzdG9wQmdtKGZhZGVNcyA9IDApOiB2b2lkIHtcbiAgICBiZ21HZW5lcmF0aW9uKys7XG4gICAgcGVuZGluZ0JnbSA9IG51bGw7XG4gICAgbG9hZGluZ0JnbUtleSA9IG51bGw7XG4gICAgaWYgKCFjdXJyZW50QmdtKSByZXR1cm47XG4gICAgY29uc3QgYWN0aXZlID0gY3VycmVudEJnbTtcbiAgICBjdXJyZW50QmdtID0gbnVsbDtcbiAgICB0cnkge1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgY3R4ICYmIGFjdGl2ZS5nYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUpIHtcbiAgICAgICAgY29uc3QgdCA9IGN0eC5jdXJyZW50VGltZTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5jYW5jZWxTY2hlZHVsZWRWYWx1ZXM/Lih0KTtcbiAgICAgICAgYWN0aXZlLmdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKGFjdGl2ZS5nYWluLmdhaW4udmFsdWUsIHQpO1xuICAgICAgICBhY3RpdmUuZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAsIHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgICAgYWN0aXZlLnNvdXJjZS5zdG9wKHQgKyBmYWRlTXMgLyAxMDAwKTtcbiAgICAgIH0gZWxzZSB7XG4gICAgICAgIGFjdGl2ZS5zb3VyY2Uuc3RvcCgpO1xuICAgICAgfVxuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gU291cmNlIG1heSBhbHJlYWR5IGhhdmUgZW5kZWQuXG4gICAgfVxuICB9XG5cbiAgZnVuY3Rpb24gc3RhcnRCZ21Ob3coa2V5OiBzdHJpbmcsIG9wdHM6IEJnbVBsYXlPcHRpb25zLCBnZW46IG51bWJlcik6IHZvaWQge1xuICAgIGxvYWRpbmdCZ21LZXkgPSBrZXk7XG4gICAgdm9pZCByZXNvbHZlQnVmZmVyKGtleSkudGhlbigoYnVmZmVyKSA9PiB7XG4gICAgICBpZiAoZ2VuID09PSBiZ21HZW5lcmF0aW9uICYmIGxvYWRpbmdCZ21LZXkgPT09IGtleSkge1xuICAgICAgICBsb2FkaW5nQmdtS2V5ID0gbnVsbDtcbiAgICAgIH1cbiAgICAgIGlmIChkaXNwb3NlZCB8fCBnZW4gIT09IGJnbUdlbmVyYXRpb24gfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFiZ21HYWluKSB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIGlmIChjdHguc3RhdGUgPT09ICdzdXNwZW5kZWQnKSB7XG4gICAgICAgIHBlbmRpbmdCZ20gPSB7a2V5LCBvcHRzfTtcbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuICAgICAgY29uc3Qgc291cmNlID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBjb25zdCB0YXJnZXRWb2wgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgc291cmNlLmJ1ZmZlciA9IGJ1ZmZlcjtcbiAgICAgIHNvdXJjZS5sb29wID0gb3B0cy5sb29wID8/IHRydWU7XG4gICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChiZ21HYWluKTtcbiAgICAgIGNvbnN0IGZhZGVNcyA9IE1hdGgubWF4KDAsIG9wdHMuZmFkZU1zID8/IDApO1xuICAgICAgaWYgKGZhZGVNcyA+IDAgJiYgZ2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKSB7XG4gICAgICAgIGNvbnN0IHQgPSBjdHguY3VycmVudFRpbWU7XG4gICAgICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZT8uKDAsIHQpO1xuICAgICAgICBnYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUodGFyZ2V0Vm9sLCB0ICsgZmFkZU1zIC8gMTAwMCk7XG4gICAgICB9IGVsc2Uge1xuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSB0YXJnZXRWb2w7XG4gICAgICB9XG4gICAgICBzb3VyY2Uub25lbmRlZCA9ICgpID0+IHtcbiAgICAgICAgaWYgKGN1cnJlbnRCZ20/LnNvdXJjZSA9PT0gc291cmNlKSB7XG4gICAgICAgICAgY3VycmVudEJnbSA9IG51bGw7XG4gICAgICAgIH1cbiAgICAgIH07XG4gICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIGN1cnJlbnRCZ20gPSB7a2V5LCBzb3VyY2UsIGdhaW59O1xuICAgIH0pO1xuICB9XG5cbiAgZnVuY3Rpb24gcGxheUJnbShrZXlPclVybDogc3RyaW5nLCBvcHRzOiBCZ21QbGF5T3B0aW9ucyA9IHt9KTogdm9pZCB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgaWYgKGN1cnJlbnRCZ20/LmtleSA9PT0ga2V5T3JVcmwgfHwgbG9hZGluZ0JnbUtleSA9PT0ga2V5T3JVcmwpIHJldHVybjtcbiAgICBzdG9wQmdtKG9wdHMuZmFkZU1zID8/IDApO1xuICAgIGNvbnN0IGdlbiA9ICsrYmdtR2VuZXJhdGlvbjtcbiAgICBjb25zdCBhdWRpb0N0eCA9IGVuc3VyZUNvbnRleHQoKTtcbiAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgcGVuZGluZ0JnbSA9IHtrZXk6IGtleU9yVXJsLCBvcHRzfTtcbiAgICAgIHJldHVybjtcbiAgICB9XG4gICAgc3RhcnRCZ21Ob3coa2V5T3JVcmwsIG9wdHMsIGdlbik7XG4gIH1cblxuICBhc3luYyBmdW5jdGlvbiB1bmxvY2soKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgaWYgKGRpc3Bvc2VkKSByZXR1cm47XG4gICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgaWYgKCFhdWRpb0N0eCkgcmV0dXJuO1xuICAgIGlmIChhdWRpb0N0eC5zdGF0ZSA9PT0gJ3N1c3BlbmRlZCcpIHtcbiAgICAgIHRyeSB7XG4gICAgICAgIGF3YWl0IGF1ZGlvQ3R4LnJlc3VtZSgpO1xuICAgICAgfSBjYXRjaCB7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICB9XG4gICAgaWYgKGF1ZGlvQ3R4LnN0YXRlID09PSAncnVubmluZycpIHtcbiAgICAgIGFib3J0LmFib3J0KCk7XG4gICAgICBpZiAocGVuZGluZ0JnbSAmJiAhZGlzcG9zZWQpIHtcbiAgICAgICAgY29uc3Qge2tleSwgb3B0c30gPSBwZW5kaW5nQmdtO1xuICAgICAgICBwZW5kaW5nQmdtID0gbnVsbDtcbiAgICAgICAgc3RhcnRCZ21Ob3coa2V5LCBvcHRzLCBiZ21HZW5lcmF0aW9uKTtcbiAgICAgIH1cbiAgICB9XG4gIH1cblxuICBjb25zdCBhYm9ydCA9IG5ldyBBYm9ydENvbnRyb2xsZXIoKTtcbiAgY29uc3Qgd2luID0gKGdsb2JhbFRoaXMgYXMge3dpbmRvdz86IFdpbmRvd30pLndpbmRvdztcbiAgaWYgKHdpbj8uYWRkRXZlbnRMaXN0ZW5lcikge1xuICAgIGNvbnN0IG9uR2VzdHVyZSA9ICgpID0+IHtcbiAgICAgIHZvaWQgdW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW4uYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCBvbkdlc3R1cmUsIHtzaWduYWw6IGFib3J0LnNpZ25hbH0pO1xuICAgIHdpbi5hZGRFdmVudExpc3RlbmVyKCdrZXlkb3duJywgb25HZXN0dXJlLCB7c2lnbmFsOiBhYm9ydC5zaWduYWx9KTtcbiAgfVxuXG4gIHJldHVybiB7XG4gICAgZ2V0IGNvbnRleHQoKSB7XG4gICAgICByZXR1cm4gY3R4O1xuICAgIH0sXG4gICAgZ2V0IGJnbUdhaW4oKSB7XG4gICAgICByZXR1cm4gYmdtR2FpbjtcbiAgICB9LFxuICAgIGdldCBzZnhHYWluKCkge1xuICAgICAgcmV0dXJuIHNmeEdhaW47XG4gICAgfSxcbiAgICB1bmxvY2ssXG4gICAgYXN5bmMgbG9hZCh0cmFja3MpIHtcbiAgICAgIGlmIChkaXNwb3NlZCkgcmV0dXJuIHtsb2FkZWQ6IFtdLCBmYWlsZWQ6IE9iamVjdC5rZXlzKHRyYWNrcyl9O1xuICAgICAgY29uc3QgbG9hZGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgY29uc3QgZmFpbGVkOiBzdHJpbmdbXSA9IFtdO1xuICAgICAgYXdhaXQgUHJvbWlzZS5hbGwoXG4gICAgICAgIE9iamVjdC5lbnRyaWVzKHRyYWNrcykubWFwKChba2V5LCB1cmxdKSA9PiB7XG4gICAgICAgICAgcmVnaXN0ZXJlZEtleXMuYWRkKGtleSk7XG4gICAgICAgICAgY29uc3QgdGFzayA9IChhc3luYyAoKSA9PiB7XG4gICAgICAgICAgICBjb25zdCBieXRlcyA9IGF3YWl0IGZldGNoQnl0ZXModXJsKTtcbiAgICAgICAgICAgIGlmICghYnl0ZXMgfHwgZGlzcG9zZWQpIHtcbiAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgfVxuICAgICAgICAgICAgaWYgKGN0eCkge1xuICAgICAgICAgICAgICB0cnkge1xuICAgICAgICAgICAgICAgIGNvbnN0IGJ1ZiA9IGF3YWl0IGN0eC5kZWNvZGVBdWRpb0RhdGEoYnl0ZXMuc2xpY2UoMCkpO1xuICAgICAgICAgICAgICAgIGlmIChkaXNwb3NlZCkge1xuICAgICAgICAgICAgICAgICAgZmFpbGVkLnB1c2goa2V5KTtcbiAgICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgICB9XG4gICAgICAgICAgICAgICAgZGVjb2RlZC5zZXQoa2V5LCBidWYpO1xuICAgICAgICAgICAgICAgIGxvYWRlZC5wdXNoKGtleSk7XG4gICAgICAgICAgICAgICAgcmV0dXJuO1xuICAgICAgICAgICAgICB9IGNhdGNoIHtcbiAgICAgICAgICAgICAgICBmYWlsZWQucHVzaChrZXkpO1xuICAgICAgICAgICAgICAgIHJldHVybjtcbiAgICAgICAgICAgICAgfVxuICAgICAgICAgICAgfVxuICAgICAgICAgICAgcmF3Qnl0ZXMuc2V0KGtleSwgYnl0ZXMpO1xuICAgICAgICAgICAgbG9hZGVkLnB1c2goa2V5KTtcbiAgICAgICAgICB9KSgpO1xuICAgICAgICAgIGNvbnN0IHRyYWNrZWQgPSB0YXNrLmZpbmFsbHkoKCkgPT4ge1xuICAgICAgICAgICAgaWYgKHBlbmRpbmdMb2Fkcy5nZXQoa2V5KSA9PT0gdHJhY2tlZCkge1xuICAgICAgICAgICAgICBwZW5kaW5nTG9hZHMuZGVsZXRlKGtleSk7XG4gICAgICAgICAgICB9XG4gICAgICAgICAgfSk7XG4gICAgICAgICAgcGVuZGluZ0xvYWRzLnNldChrZXksIHRyYWNrZWQpO1xuICAgICAgICAgIHJldHVybiB0cmFja2VkO1xuICAgICAgICB9KSxcbiAgICAgICk7XG4gICAgICByZXR1cm4ge2xvYWRlZCwgZmFpbGVkfTtcbiAgICB9LFxuICAgIHBsYXlCZ20sXG4gICAgc3RvcEJnbSxcbiAgICBwbGF5U2Z4KGtleU9yVXJsLCBvcHRzID0ge30pIHtcbiAgICAgIGlmIChkaXNwb3NlZCB8fCBtdXRlZCkgcmV0dXJuO1xuICAgICAgY29uc3QgYXVkaW9DdHggPSBlbnN1cmVDb250ZXh0KCk7XG4gICAgICBpZiAoIWF1ZGlvQ3R4IHx8IGF1ZGlvQ3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJyB8fCAhc2Z4R2FpbikgcmV0dXJuO1xuICAgICAgY29uc3QgbWluR2FwID0gb3B0cy5taW5HYXBNcyA/PyBkZWZhdWx0U2Z4TWluR2FwTXM7XG4gICAgICBjb25zdCB0ID0gbm93KCk7XG4gICAgICBjb25zdCBwcmV2ID0gbGFzdFNmeEF0LmdldChrZXlPclVybCk7XG4gICAgICBpZiAobWluR2FwID4gMCAmJiBwcmV2ICE9PSB1bmRlZmluZWQgJiYgdCAtIHByZXYgPCBtaW5HYXApIHJldHVybjtcbiAgICAgIGxhc3RTZnhBdC5zZXQoa2V5T3JVcmwsIHQpO1xuXG4gICAgICB2b2lkIHJlc29sdmVCdWZmZXIoa2V5T3JVcmwpLnRoZW4oKGJ1ZmZlcikgPT4ge1xuICAgICAgICBpZiAoZGlzcG9zZWQgfHwgbXV0ZWQgfHwgIWJ1ZmZlciB8fCAhY3R4IHx8ICFzZnhHYWluKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHNvdXJjZSA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICAgIHNvdXJjZS5idWZmZXIgPSBidWZmZXI7XG4gICAgICAgIGNvbnN0IGJhc2VSYXRlID0gb3B0cy5yYXRlID8/IDE7XG4gICAgICAgIGNvbnN0IGppdHRlciA9IG9wdHMuaml0dGVyID8/IDA7XG4gICAgICAgIGlmIChzb3VyY2UucGxheWJhY2tSYXRlKSB7XG4gICAgICAgICAgc291cmNlLnBsYXliYWNrUmF0ZS52YWx1ZSA9XG4gICAgICAgICAgICBqaXR0ZXIgPiAwXG4gICAgICAgICAgICAgID8gTWF0aC5tYXgoMC4yNSwgYmFzZVJhdGUgKyAoTWF0aC5yYW5kb20oKSAqIDIgLSAxKSAqIGppdHRlcilcbiAgICAgICAgICAgICAgOiBiYXNlUmF0ZTtcbiAgICAgICAgfVxuICAgICAgICBnYWluLmdhaW4udmFsdWUgPSBjbGFtcDAxKG9wdHMudm9sdW1lID8/IDEpO1xuICAgICAgICBzb3VyY2UuY29ubmVjdChnYWluKTtcbiAgICAgICAgZ2Fpbi5jb25uZWN0KHNmeEdhaW4pO1xuICAgICAgICBzb3VyY2Uuc3RhcnQoKTtcbiAgICAgIH0pO1xuICAgIH0sXG4gICAgc2V0TXV0ZWQobmV4dCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSBCb29sZWFuKG5leHQpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgICBpZiAobXV0ZVN0b3JhZ2VLZXkpIHdyaXRlU2F2ZWRNdXRlKG11dGVTdG9yYWdlS2V5LCBtdXRlZCk7XG4gICAgfSxcbiAgICB0b2dnbGVNdXRlKCkge1xuICAgICAgbXV0ZUV4cGxpY2l0bHlTZXQgPSB0cnVlO1xuICAgICAgbXV0ZWQgPSAhbXV0ZWQ7XG4gICAgICBzeW5jR2FpbnMoKTtcbiAgICAgIGlmIChtdXRlU3RvcmFnZUtleSkgd3JpdGVTYXZlZE11dGUobXV0ZVN0b3JhZ2VLZXksIG11dGVkKTtcbiAgICAgIHJldHVybiBtdXRlZDtcbiAgICB9LFxuICAgIGlzTXV0ZWQ6ICgpID0+IG11dGVkLFxuICAgIHNldEJnbVZvbHVtZSh2b2x1bWUpIHtcbiAgICAgIGJnbVZvbHVtZSA9IGNsYW1wMDEodm9sdW1lKTtcbiAgICAgIHN5bmNHYWlucygpO1xuICAgIH0sXG4gICAgc2V0U2Z4Vm9sdW1lKHZvbHVtZSkge1xuICAgICAgc2Z4Vm9sdW1lID0gY2xhbXAwMSh2b2x1bWUpO1xuICAgICAgc3luY0dhaW5zKCk7XG4gICAgfSxcbiAgICBkaXNwb3NlKCkge1xuICAgICAgZGlzcG9zZWQgPSB0cnVlO1xuICAgICAgc3RvcEJnbSgpO1xuICAgICAgYWJvcnQuYWJvcnQoKTtcbiAgICAgIGNvbnN0IHRvQ2xvc2UgPSBjdHg7XG4gICAgICBjdHggPSBudWxsO1xuICAgICAgbWFzdGVyR2FpbiA9IG51bGw7XG4gICAgICBiZ21HYWluID0gbnVsbDtcbiAgICAgIHNmeEdhaW4gPSBudWxsO1xuICAgICAgdm9pZCB0b0Nsb3NlPy5jbG9zZT8uKCkuY2F0Y2goKCkgPT4ge30pO1xuICAgIH0sXG4gIH07XG59XG4iLCAiaW1wb3J0IHsgY3JlYXRlQXVkaW8sIEF1ZGlvTWFuYWdlciB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvYXVkaW8nO1xuXG4vKipcbiAqIFRhY3RpbGUgcGFwZXIgJiB3b29kIHByb2NlZHVyYWwgU0ZYIChOTyBiYWNrZ3JvdW5kIG11c2ljIHBlciBjcmVhdG9yIHNwZWMpLlxuICogVXNlcyBAcGlsbG93Zm9ydC93ZWIta2l0L2F1ZGlvIHNvIHVubG9jaywgbXV0ZSBwZXJzaXN0ZW5jZSwgYW5kIHNmeEdhaW4gYnVzIHdvcmsgY2xlYW5seS5cbiAqL1xuZXhwb3J0IGNsYXNzIFN0dWR5U2Z4IHtcbiAgcHJpdmF0ZSBhdWRpbzogQXVkaW9NYW5hZ2VyO1xuICBwcml2YXRlIG5vaXNlQnVmZmVyOiBBdWRpb0J1ZmZlciB8IG51bGwgPSBudWxsO1xuXG4gIGNvbnN0cnVjdG9yKCkge1xuICAgIHRoaXMuYXVkaW8gPSBjcmVhdGVBdWRpbyh7XG4gICAgICBiZ21Wb2x1bWU6IDAsXG4gICAgICBzZnhWb2x1bWU6IDAuOSxcbiAgICAgIG11dGVTdG9yYWdlS2V5OiAnYWlfYm9va3NoZWxmX211dGVkX3YxJyxcbiAgICB9KTtcbiAgfVxuXG4gIHB1YmxpYyB1bmxvY2soKTogdm9pZCB7XG4gICAgdGhpcy5hdWRpby51bmxvY2soKTtcbiAgICB0aGlzLmVuc3VyZU5vaXNlQnVmZmVyKCk7XG4gIH1cblxuICBwdWJsaWMgaXNNdXRlZCgpOiBib29sZWFuIHtcbiAgICByZXR1cm4gdGhpcy5hdWRpby5pc011dGVkKCk7XG4gIH1cblxuICBwdWJsaWMgdG9nZ2xlTXV0ZSgpOiBib29sZWFuIHtcbiAgICB0aGlzLnVubG9jaygpO1xuICAgIHJldHVybiB0aGlzLmF1ZGlvLnRvZ2dsZU11dGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgZ2V0QnVzKCk6IHsgY3R4OiBBdWRpb0NvbnRleHQ7IG91dDogR2Fpbk5vZGUgfSB8IG51bGwge1xuICAgIGlmICh0aGlzLmF1ZGlvLmlzTXV0ZWQoKSkgcmV0dXJuIG51bGw7XG4gICAgY29uc3QgY3R4ID0gdGhpcy5hdWRpby5jb250ZXh0O1xuICAgIGNvbnN0IG91dCA9IHRoaXMuYXVkaW8uc2Z4R2FpbjtcbiAgICBpZiAoIWN0eCB8fCAhb3V0KSByZXR1cm4gbnVsbDtcbiAgICBpZiAoY3R4LnN0YXRlID09PSAnc3VzcGVuZGVkJykge1xuICAgICAgY3R4LnJlc3VtZSgpLmNhdGNoKCgpID0+IHt9KTtcbiAgICB9XG4gICAgdGhpcy5lbnN1cmVOb2lzZUJ1ZmZlcigpO1xuICAgIHJldHVybiB7IGN0eCwgb3V0IH07XG4gIH1cblxuICBwcml2YXRlIGVuc3VyZU5vaXNlQnVmZmVyKCk6IHZvaWQge1xuICAgIGNvbnN0IGN0eCA9IHRoaXMuYXVkaW8uY29udGV4dDtcbiAgICBpZiAoIWN0eCB8fCB0aGlzLm5vaXNlQnVmZmVyKSByZXR1cm47XG4gICAgY29uc3QgbGVuZ3RoID0gTWF0aC5mbG9vcihjdHguc2FtcGxlUmF0ZSAqIDAuNik7XG4gICAgY29uc3QgYnVmZmVyID0gY3R4LmNyZWF0ZUJ1ZmZlcigxLCBsZW5ndGgsIGN0eC5zYW1wbGVSYXRlKTtcbiAgICBjb25zdCBkYXRhID0gYnVmZmVyLmdldENoYW5uZWxEYXRhKDApO1xuICAgIGZvciAobGV0IGkgPSAwOyBpIDwgbGVuZ3RoOyBpKyspIHtcbiAgICAgIGRhdGFbaV0gPSBNYXRoLnJhbmRvbSgpICogMiAtIDE7XG4gICAgfVxuICAgIHRoaXMubm9pc2VCdWZmZXIgPSBidWZmZXI7XG4gIH1cblxuICAvKiogU29mdCBmb3VudGFpbi1wZW4gLyB3b29kIGJ1dHRvbiB0YXAgKi9cbiAgcHVibGljIHBsYXlVaVRhcCgpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgb3NjLnR5cGUgPSAndHJpYW5nbGUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoNTIwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgyNDAsIG5vdyArIDAuMDQ1KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE0LCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA1KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDU1KTtcbiAgfVxuXG4gIC8qKiBDcmlzcCBwYXBlciBzbGlkZSArIHdhcm0gd29vZGVuIHRodWQgd2hlbiBhIGJvb2sgc25hcHMgaW50byB0aGUgc2hlbGYgKi9cbiAgcHVibGljIHBsYXlTaGVsZlNuYXAoc2xvdEluZGV4OiBudW1iZXIpOiB2b2lkIHtcbiAgICBjb25zdCBidXMgPSB0aGlzLmdldEJ1cygpO1xuICAgIGlmICghYnVzKSByZXR1cm47XG4gICAgY29uc3QgeyBjdHgsIG91dCB9ID0gYnVzO1xuICAgIGNvbnN0IG5vdyA9IGN0eC5jdXJyZW50VGltZTtcblxuICAgIC8vIDEuIFBhcGVyIHN3aXNoIChiYW5kcGFzcyBmaWx0ZXJlZCBub2lzZSlcbiAgICBpZiAodGhpcy5ub2lzZUJ1ZmZlcikge1xuICAgICAgY29uc3Qgc3JjID0gY3R4LmNyZWF0ZUJ1ZmZlclNvdXJjZSgpO1xuICAgICAgc3JjLmJ1ZmZlciA9IHRoaXMubm9pc2VCdWZmZXI7XG4gICAgICBjb25zdCBmaWx0ZXIgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgICBmaWx0ZXIudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgICBmaWx0ZXIuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKDIyMDAgKyAoc2xvdEluZGV4ICUgMTApICogOTAsIG5vdyk7XG4gICAgICBmaWx0ZXIuUS5zZXRWYWx1ZUF0VGltZSgxLjYsIG5vdyk7XG5cbiAgICAgIGNvbnN0IG5HYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG5HYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4wMDEsIG5vdyk7XG4gICAgICBuR2Fpbi5nYWluLmxpbmVhclJhbXBUb1ZhbHVlQXRUaW1lKDAuMTgsIG5vdyArIDAuMDE1KTtcbiAgICAgIG5HYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4wNzUpO1xuXG4gICAgICBzcmMuY29ubmVjdChmaWx0ZXIpO1xuICAgICAgZmlsdGVyLmNvbm5lY3QobkdhaW4pO1xuICAgICAgbkdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgc3JjLnN0YXJ0KG5vdywgTWF0aC5yYW5kb20oKSAqIDAuMjUsIDAuMDg1KTtcbiAgICB9XG5cbiAgICAvLyAyLiBXYXJtIHdvb2RlbiBcInNwb2tvIC8gdG9uXCIgdGh1ZFxuICAgIGNvbnN0IGJhc2VQaXRjaCA9IDE1NSArIChzbG90SW5kZXggJSAxMCkgKiAxNDtcbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3RyaWFuZ2xlJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGJhc2VQaXRjaCAqIDEuNDUsIG5vdyArIDAuMDE4KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoYmFzZVBpdGNoICogMC43Miwgbm93ICsgMC4wOTUpO1xuXG4gICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjI4LCBub3cgKyAwLjAxOCk7XG4gICAgZ2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMTEpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyArIDAuMDE1KTtcbiAgICBvc2Muc3RvcChub3cgKyAwLjEyKTtcbiAgfVxuXG4gIC8qKiBQYXBlciBydXN0bGUgKyBsaWdodCB3b29kZW4gcHVsbCB3aGVuIHJlbW92aW5nIGEgYm9vayBmcm9tIHRoZSBzaGVsZiAqL1xuICBwdWJsaWMgcGxheUJvb2tQdWxsKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgaWYgKHRoaXMubm9pc2VCdWZmZXIpIHtcbiAgICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIHNyYy5idWZmZXIgPSB0aGlzLm5vaXNlQnVmZmVyO1xuICAgICAgY29uc3QgZmlsdGVyID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgICAgZmlsdGVyLnR5cGUgPSAnaGlnaHBhc3MnO1xuICAgICAgZmlsdGVyLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNDAwLCBub3cpO1xuXG4gICAgICBjb25zdCBuR2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBuR2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKDAuMDAxLCBub3cpO1xuICAgICAgbkdhaW4uZ2Fpbi5saW5lYXJSYW1wVG9WYWx1ZUF0VGltZSgwLjE2LCBub3cgKyAwLjAyKTtcbiAgICAgIG5HYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4xMSk7XG5cbiAgICAgIHNyYy5jb25uZWN0KGZpbHRlcik7XG4gICAgICBmaWx0ZXIuY29ubmVjdChuR2Fpbik7XG4gICAgICBuR2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBzcmMuc3RhcnQobm93LCBNYXRoLnJhbmRvbSgpICogMC4yLCAwLjEyKTtcbiAgICB9XG5cbiAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgIG9zYy50eXBlID0gJ3NpbmUnO1xuICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMjQwLCBub3cpO1xuICAgIG9zYy5mcmVxdWVuY3kuZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgxMjUsIG5vdyArIDAuMDg1KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjE2LCBub3cpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA5KTtcblxuICAgIG9zYy5jb25uZWN0KGdhaW4pO1xuICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgIG9zYy5zdGFydChub3cpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMDk1KTtcbiAgfVxuXG4gIC8qKiBMaWdodCwgc25hcHB5IHBhcGVyLW92ZXItaGFyZGNvdmVyIHNsaWRlIHdoZW4gY3ljbGluZyBhIENoYW9zIHN0YWNrICovXG4gIHB1YmxpYyBwbGF5Qm9va1NsaWRlKCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgaWYgKHRoaXMubm9pc2VCdWZmZXIpIHtcbiAgICAgIGNvbnN0IHNyYyA9IGN0eC5jcmVhdGVCdWZmZXJTb3VyY2UoKTtcbiAgICAgIHNyYy5idWZmZXIgPSB0aGlzLm5vaXNlQnVmZmVyO1xuICAgICAgY29uc3QgYnAgPSBjdHguY3JlYXRlQmlxdWFkRmlsdGVyKCk7XG4gICAgICBicC50eXBlID0gJ2JhbmRwYXNzJztcbiAgICAgIGJwLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgxNzUwLCBub3cpO1xuICAgICAgYnAuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMjkwMCwgbm93ICsgMC4wOCk7XG4gICAgICBicC5RLnNldFZhbHVlQXRUaW1lKDIuMSwgbm93KTtcblxuICAgICAgY29uc3QgbkdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgbkdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICAgIG5HYWluLmdhaW4ubGluZWFyUmFtcFRvVmFsdWVBdFRpbWUoMC4yLCBub3cgKyAwLjAxNSk7XG4gICAgICBuR2Fpbi5nYWluLmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMC4wMDEsIG5vdyArIDAuMDk1KTtcblxuICAgICAgc3JjLmNvbm5lY3QoYnApO1xuICAgICAgYnAuY29ubmVjdChuR2Fpbik7XG4gICAgICBuR2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBzcmMuc3RhcnQobm93LCBNYXRoLnJhbmRvbSgpICogMC4yNSwgMC4xMSk7XG4gICAgfVxuXG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgb3NjLmZyZXF1ZW5jeS5zZXRWYWx1ZUF0VGltZSgzMTAsIG5vdyArIDAuMDM1KTtcbiAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoMTkwLCBub3cgKyAwLjA5KTtcblxuICAgIGdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjAwMSwgbm93KTtcbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4xMSwgbm93ICsgMC4wMzUpO1xuICAgIGdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjA5NSk7XG5cbiAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICBnYWluLmNvbm5lY3Qob3V0KTtcbiAgICBvc2Muc3RhcnQobm93ICsgMC4wMzIpO1xuICAgIG9zYy5zdG9wKG5vdyArIDAuMSk7XG4gIH1cblxuICAvKiogRHJhbWF0aWMgdHVtYmxpbmcgYm9va3MgJiB3b29kZW4gY3Jhc2ggKFwiXHUzMEFDXHUzMEMzXHUzMEI3XHUzMEUzXHUzMEZDXHUzMEYzXHVGRjAxXCIpICovXG4gIHB1YmxpYyBwbGF5Q3Jhc2goKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICAvLyBDYXNjYWRpbmcgd29vZGVuIGNsYXR0ZXJzXG4gICAgY29uc3QgaGl0cyA9IFswLCAwLjA0NSwgMC4wOSwgMC4xNCwgMC4yMSwgMC4yOCwgMC4zNl07XG4gICAgaGl0cy5mb3JFYWNoKChvZmZzZXQsIGlkeCkgPT4ge1xuICAgICAgY29uc3QgdCA9IG5vdyArIG9mZnNldDtcbiAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICAgIG9zYy50eXBlID0gaWR4ICUgMiA9PT0gMCA/ICd0cmlhbmdsZScgOiAnc2F3dG9vdGgnO1xuICAgICAgY29uc3QgZiA9IDEzNSArICgoaWR4ICogNTMpICUgMTQwKTtcbiAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZiAqIDEuMywgdCk7XG4gICAgICBvc2MuZnJlcXVlbmN5LmV4cG9uZW50aWFsUmFtcFRvVmFsdWVBdFRpbWUoTWF0aC5tYXgoNTUsIGYgKiAwLjQ1KSwgdCArIDAuMTEpO1xuXG4gICAgICBjb25zdCBhbXAgPSBNYXRoLm1heCgwLjA2LCAwLjI0IC0gaWR4ICogMC4wMjUpO1xuICAgICAgZ2Fpbi5nYWluLnNldFZhbHVlQXRUaW1lKGFtcCwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuMTIpO1xuXG4gICAgICBjb25zdCBscCA9IGN0eC5jcmVhdGVCaXF1YWRGaWx0ZXIoKTtcbiAgICAgIGxwLnR5cGUgPSAnbG93cGFzcyc7XG4gICAgICBscC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoOTUwLCB0KTtcblxuICAgICAgb3NjLmNvbm5lY3QobHApO1xuICAgICAgbHAuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuMTMpO1xuICAgIH0pO1xuXG4gICAgLy8gUGFwZXIgZmx1dHRlciBidXJzdFxuICAgIGlmICh0aGlzLm5vaXNlQnVmZmVyKSB7XG4gICAgICBjb25zdCBzcmMgPSBjdHguY3JlYXRlQnVmZmVyU291cmNlKCk7XG4gICAgICBzcmMuYnVmZmVyID0gdGhpcy5ub2lzZUJ1ZmZlcjtcbiAgICAgIGNvbnN0IGJwID0gY3R4LmNyZWF0ZUJpcXVhZEZpbHRlcigpO1xuICAgICAgYnAudHlwZSA9ICdiYW5kcGFzcyc7XG4gICAgICBicC5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoMTYwMCwgbm93KTtcbiAgICAgIGJwLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDc1MCwgbm93ICsgMC40Mik7XG4gICAgICBicC5RLnNldFZhbHVlQXRUaW1lKDAuOSwgbm93KTtcblxuICAgICAgY29uc3QgbkdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgbkdhaW4uZ2Fpbi5zZXRWYWx1ZUF0VGltZSgwLjMyLCBub3cpO1xuICAgICAgbkdhaW4uZ2Fpbi5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKDAuMDAxLCBub3cgKyAwLjQ1KTtcblxuICAgICAgc3JjLmNvbm5lY3QoYnApO1xuICAgICAgYnAuY29ubmVjdChuR2Fpbik7XG4gICAgICBuR2Fpbi5jb25uZWN0KG91dCk7XG4gICAgICBzcmMuc3RhcnQobm93LCAwLCAwLjQ4KTtcbiAgICB9XG4gIH1cblxuICAvKiogQ3Jpc3Agd29vZGJsb2NrIHRpY2sgZm9yIDMsIDIsIDEgYW5kIHJlc29uYW50IHdvb2RlbiBjaGltZSBmb3IgR08gKi9cbiAgcHVibGljIHBsYXlDb3VudGRvd24oc3RlcDogMyB8IDIgfCAxIHwgMCk6IHZvaWQge1xuICAgIGNvbnN0IGJ1cyA9IHRoaXMuZ2V0QnVzKCk7XG4gICAgaWYgKCFidXMpIHJldHVybjtcbiAgICBjb25zdCB7IGN0eCwgb3V0IH0gPSBidXM7XG4gICAgY29uc3Qgbm93ID0gY3R4LmN1cnJlbnRUaW1lO1xuXG4gICAgaWYgKHN0ZXAgPT09IDApIHtcbiAgICAgIC8vIEdPISBjcmlzcCBkb3VibGUgd29vZC1jaGltZVxuICAgICAgWzU4Ny4zMywgODgwXS5mb3JFYWNoKChmcmVxLCBpKSA9PiB7XG4gICAgICAgIGNvbnN0IG9zYyA9IGN0eC5jcmVhdGVPc2NpbGxhdG9yKCk7XG4gICAgICAgIGNvbnN0IGdhaW4gPSBjdHguY3JlYXRlR2FpbigpO1xuICAgICAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgICAgIG9zYy5mcmVxdWVuY3kuc2V0VmFsdWVBdFRpbWUoZnJlcSwgbm93ICsgaSAqIDAuMDMpO1xuICAgICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yNCwgbm93ICsgaSAqIDAuMDMpO1xuICAgICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgaSAqIDAuMDMgKyAwLjI0KTtcbiAgICAgICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgICBvc2Muc3RhcnQobm93ICsgaSAqIDAuMDMpO1xuICAgICAgICBvc2Muc3RvcChub3cgKyBpICogMC4wMyArIDAuMjYpO1xuICAgICAgfSk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gV29vZGJsb2NrIHRpY2tcbiAgICBjb25zdCBmcmVxID0gc3RlcCA9PT0gMyA/IDQ0MCA6IHN0ZXAgPT09IDIgPyA0OTMuODggOiA1NTQuMzc7XG4gICAgY29uc3Qgb3NjID0gY3R4LmNyZWF0ZU9zY2lsbGF0b3IoKTtcbiAgICBjb25zdCBnYWluID0gY3R4LmNyZWF0ZUdhaW4oKTtcbiAgICBvc2MudHlwZSA9ICdzaW5lJztcbiAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIG5vdyk7XG4gICAgb3NjLmZyZXF1ZW5jeS5leHBvbmVudGlhbFJhbXBUb1ZhbHVlQXRUaW1lKGZyZXEgKiAwLjg4LCBub3cgKyAwLjA3NSk7XG5cbiAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yMiwgbm93KTtcbiAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgbm93ICsgMC4wODUpO1xuXG4gICAgb3NjLmNvbm5lY3QoZ2Fpbik7XG4gICAgZ2Fpbi5jb25uZWN0KG91dCk7XG4gICAgb3NjLnN0YXJ0KG5vdyk7XG4gICAgb3NjLnN0b3Aobm93ICsgMC4wOSk7XG4gIH1cblxuICAvKiogV2FybSB3b29kZW4gbWFyaW1iYS9jaGltZSBmbG91cmlzaCB3aGVuIGFsbCBib29rcyBhcmUgaW4gZXhhY3QgdGFyZ2V0IG9yZGVyICovXG4gIHB1YmxpYyBwbGF5Q2xlYXIoKTogdm9pZCB7XG4gICAgY29uc3QgYnVzID0gdGhpcy5nZXRCdXMoKTtcbiAgICBpZiAoIWJ1cykgcmV0dXJuO1xuICAgIGNvbnN0IHsgY3R4LCBvdXQgfSA9IGJ1cztcbiAgICBjb25zdCBub3cgPSBjdHguY3VycmVudFRpbWU7XG5cbiAgICBjb25zdCBub3RlcyA9IFs1MjMuMjUsIDY1OS4yNSwgNzgzLjk5LCAxMDQ2LjVdO1xuICAgIG5vdGVzLmZvckVhY2goKGZyZXEsIGkpID0+IHtcbiAgICAgIGNvbnN0IHQgPSBub3cgKyBpICogMC4wNjU7XG4gICAgICBjb25zdCBvc2MgPSBjdHguY3JlYXRlT3NjaWxsYXRvcigpO1xuICAgICAgY29uc3QgZ2FpbiA9IGN0eC5jcmVhdGVHYWluKCk7XG4gICAgICBvc2MudHlwZSA9ICd0cmlhbmdsZSc7XG4gICAgICBvc2MuZnJlcXVlbmN5LnNldFZhbHVlQXRUaW1lKGZyZXEsIHQpO1xuXG4gICAgICBnYWluLmdhaW4uc2V0VmFsdWVBdFRpbWUoMC4yMiwgdCk7XG4gICAgICBnYWluLmdhaW4uZXhwb25lbnRpYWxSYW1wVG9WYWx1ZUF0VGltZSgwLjAwMSwgdCArIDAuNDIpO1xuXG4gICAgICBvc2MuY29ubmVjdChnYWluKTtcbiAgICAgIGdhaW4uY29ubmVjdChvdXQpO1xuICAgICAgb3NjLnN0YXJ0KHQpO1xuICAgICAgb3NjLnN0b3AodCArIDAuNDUpO1xuICAgIH0pO1xuICB9XG59XG4iLCAiaW1wb3J0IHsgQm9va0NvbG9yLCBCb29rRGVmLCBEaWZmaWN1bHR5Q29uZmlnLCBEaWZmaWN1bHR5SWQgfSBmcm9tICcuL3R5cGVzJztcblxuaW50ZXJmYWNlIENvbG9yTWV0YSB7XG4gIGNvbG9yTmFtZUphOiBzdHJpbmc7XG4gIHN5bWJvbDogc3RyaW5nO1xuICBzeW1ib2xOYW1lSmE6IHN0cmluZztcbn1cblxuZXhwb3J0IGNvbnN0IENPTE9SX01FVEE6IFJlY29yZDxCb29rQ29sb3IsIENvbG9yTWV0YT4gPSB7XG4gIGluZGlnbzogeyBjb2xvck5hbWVKYTogJ1x1ODVDRCcsIHN5bWJvbDogJycsIHN5bWJvbE5hbWVKYTogJycgfSxcbiAgeWVsbG93OiB7IGNvbG9yTmFtZUphOiAnXHU5RUM0Jywgc3ltYm9sOiAnXHUyNjA1Jywgc3ltYm9sTmFtZUphOiAnXHU2NjFGJyB9LFxuICByZWQ6IHsgY29sb3JOYW1lSmE6ICdcdThENjQnLCBzeW1ib2w6ICdcdTI1Q0YnLCBzeW1ib2xOYW1lSmE6ICdcdTRFMzgnIH0sXG4gIGJsdWU6IHsgY29sb3JOYW1lSmE6ICdcdTk3NTInLCBzeW1ib2w6ICdcdTI1QjInLCBzeW1ib2xOYW1lSmE6ICdcdTRFMDlcdTg5RDInIH0sXG4gIGdyZWVuOiB7IGNvbG9yTmFtZUphOiAnXHU3REQxJywgc3ltYm9sOiAnXHUyNUEwJywgc3ltYm9sTmFtZUphOiAnXHU1NkRCXHU4OUQyJyB9LFxufTtcblxuZnVuY3Rpb24gbWFrZUJvb2soXG4gIGlkOiBzdHJpbmcsXG4gIGxhYmVsOiBzdHJpbmcsXG4gIGNvbG9yOiBCb29rQ29sb3IsXG4gIHRhcmdldEluZGV4OiBudW1iZXIsXG4pOiBCb29rRGVmIHtcbiAgY29uc3QgbWV0YSA9IENPTE9SX01FVEFbY29sb3JdO1xuICByZXR1cm4ge1xuICAgIGlkLFxuICAgIGxhYmVsLFxuICAgIGNvbG9yLFxuICAgIGNvbG9yTmFtZUphOiBtZXRhLmNvbG9yTmFtZUphLFxuICAgIHN5bWJvbDogbWV0YS5zeW1ib2wsXG4gICAgc3ltYm9sTmFtZUphOiBtZXRhLnN5bWJvbE5hbWVKYSxcbiAgICB0YXJnZXRJbmRleCxcbiAgfTtcbn1cblxuZnVuY3Rpb24gYnVpbGRCZWdpbm5lckJvb2tzKCk6IEJvb2tEZWZbXSB7XG4gIGNvbnN0IGxhYmVscyA9IFsnMScsICcyJywgJzMnLCAnNCcsICc1JywgJzYnLCAnNycsICc4JywgJzknLCAnMTAnXTtcbiAgcmV0dXJuIGxhYmVscy5tYXAoKGxhYmVsLCBpKSA9PiBtYWtlQm9vayhgYmVnXyR7bGFiZWx9YCwgbGFiZWwsICdpbmRpZ28nLCBpKSk7XG59XG5cbmZ1bmN0aW9uIGJ1aWxkSW50ZXJtZWRpYXRlQm9va3MoKTogQm9va0RlZltdIHtcbiAgY29uc3QgbGV0dGVycyA9ICdBQkNERUZHSElKS0xNTk9QUVJTVCcuc3BsaXQoJycpO1xuICByZXR1cm4gbGV0dGVycy5tYXAoKGxhYmVsLCBpKSA9PiBtYWtlQm9vayhgaW50XyR7bGFiZWx9YCwgbGFiZWwsICdpbmRpZ28nLCBpKSk7XG59XG5cbmZ1bmN0aW9uIGJ1aWxkQWR2YW5jZWRCb29rcygpOiBCb29rRGVmW10ge1xuICBjb25zdCBjb2xvcnM6IEJvb2tDb2xvcltdID0gWyd5ZWxsb3cnLCAncmVkJywgJ2JsdWUnLCAnZ3JlZW4nXTtcbiAgY29uc3QgYm9va3M6IEJvb2tEZWZbXSA9IFtdO1xuICBsZXQgaWR4ID0gMDtcbiAgZm9yIChjb25zdCBjb2xvciBvZiBjb2xvcnMpIHtcbiAgICBmb3IgKGxldCBuID0gMTsgbiA8PSA1OyBuKyspIHtcbiAgICAgIGJvb2tzLnB1c2gobWFrZUJvb2soYGFkdl8ke2NvbG9yfV8ke259YCwgU3RyaW5nKG4pLCBjb2xvciwgaWR4KyspKTtcbiAgICB9XG4gIH1cbiAgcmV0dXJuIGJvb2tzO1xufVxuXG5mdW5jdGlvbiBidWlsZFN1cGVyQm9va3MoKTogQm9va0RlZltdIHtcbiAgY29uc3QgYm9va3M6IEJvb2tEZWZbXSA9IFtdO1xuICBsZXQgaWR4ID0gMDtcbiAgZm9yIChsZXQgbiA9IDE7IG4gPD0gMTA7IG4rKykge1xuICAgIGJvb2tzLnB1c2gobWFrZUJvb2soYHN1cF95ZWxsb3dfJHtufWAsIFN0cmluZyhuKSwgJ3llbGxvdycsIGlkeCsrKSk7XG4gIH1cbiAgZm9yIChsZXQgbiA9IDE7IG4gPD0gNTsgbisrKSB7XG4gICAgYm9va3MucHVzaChtYWtlQm9vayhgc3VwX3JlZF8ke259YCwgU3RyaW5nKG4pLCAncmVkJywgaWR4KyspKTtcbiAgfVxuICBmb3IgKGxldCBuID0gMTsgbiA8PSA1OyBuKyspIHtcbiAgICBib29rcy5wdXNoKG1ha2VCb29rKGBzdXBfYmx1ZV8ke259YCwgU3RyaW5nKG4pLCAnYmx1ZScsIGlkeCsrKSk7XG4gIH1cbiAgcmV0dXJuIGJvb2tzO1xufVxuXG5mdW5jdGlvbiBidWlsZENoYW9zQm9va3MoKTogQm9va0RlZltdIHtcbiAgY29uc3QgYm9va3M6IEJvb2tEZWZbXSA9IFtdO1xuICBjb25zdCBsZXR0ZXJzID0gWydBJywgJ0InLCAnQycsICdEJywgJ0UnXTtcbiAgbGV0IGlkeCA9IDA7XG4gIGZvciAobGV0IG4gPSAxOyBuIDw9IDU7IG4rKykge1xuICAgIGJvb2tzLnB1c2gobWFrZUJvb2soYGNoYV95ZWxsb3dfJHtufWAsIFN0cmluZyhuKSwgJ3llbGxvdycsIGlkeCsrKSk7XG4gIH1cbiAgZm9yIChjb25zdCBjaCBvZiBsZXR0ZXJzKSB7XG4gICAgYm9va3MucHVzaChtYWtlQm9vayhgY2hhX3JlZF8ke2NofWAsIGNoLCAncmVkJywgaWR4KyspKTtcbiAgfVxuICBmb3IgKGxldCBuID0gMTsgbiA8PSA1OyBuKyspIHtcbiAgICBib29rcy5wdXNoKG1ha2VCb29rKGBjaGFfYmx1ZV8ke259YCwgU3RyaW5nKG4pLCAnYmx1ZScsIGlkeCsrKSk7XG4gIH1cbiAgZm9yIChjb25zdCBjaCBvZiBsZXR0ZXJzKSB7XG4gICAgYm9va3MucHVzaChtYWtlQm9vayhgY2hhX2dyZWVuXyR7Y2h9YCwgY2gsICdncmVlbicsIGlkeCsrKSk7XG4gIH1cbiAgcmV0dXJuIGJvb2tzO1xufVxuXG5leHBvcnQgY29uc3QgRElGRklDVUxUSUVTOiBEaWZmaWN1bHR5Q29uZmlnW10gPSBbXG4gIHtcbiAgICBpZDogJ2JlZ2lubmVyJyxcbiAgICBuYW1lOiAnXHU1MjFEXHU3RDFBJyxcbiAgICBzaG9ydFJ1bGU6ICdcdTRFMEFcdTZCQjVcdTMwNkVcdTMwN0YxMFx1NTE4QVx1RkYxQTEsMiwzLDQsNSw2LDcsOCw5LDEwJyxcbiAgICBzdWJMYWJlbDogJ1x1MzA3RVx1MzA1QVx1MzA2Rlx1NTdGQVx1NjcyQ1x1MzA2RTFcdTMwMUMxMFx1MzA0Qlx1MzA4OScsXG4gICAgdG90YWxCb29rczogMTAsXG4gICAgZGVza1Jvd3M6IDIsXG4gICAgdXNlTG93ZXJUaWVyOiBmYWxzZSxcbiAgICBzdGFja2VkRGVzazogZmFsc2UsXG4gICAgdGFyZ2V0U2VnbWVudHM6IFt7IHRleHQ6ICcxXHUyMTkyMlx1MjE5MjNcdTIxOTI0XHUyMTkyNVx1MjE5MjZcdTIxOTI3XHUyMTkyOFx1MjE5MjlcdTIxOTIxMCcsIGNvbG9yOiAnaW5kaWdvJyB9XSxcbiAgICBib29rczogYnVpbGRCZWdpbm5lckJvb2tzKCksXG4gICAgZmFzdFRocmVzaG9sZE1zOiA3NTAwLFxuICAgIGdvb2RUaHJlc2hvbGRNczogMTMwMDAsXG4gIH0sXG4gIHtcbiAgICBpZDogJ2ludGVybWVkaWF0ZScsXG4gICAgbmFtZTogJ1x1NEUyRFx1N0QxQScsXG4gICAgc2hvcnRSdWxlOiAnMjBcdTUxOEFcdUZGMUFBIFx1MzAxQyBUJyxcbiAgICBzdWJMYWJlbDogJ1x1NEU4Q1x1NkJCNVx1NjcyQ1x1NjhEQVx1MzBGQlx1MzBBMlx1MzBFQlx1MzBENVx1MzBBMVx1MzBEOVx1MzBDM1x1MzBDOFx1OTgwNicsXG4gICAgdG90YWxCb29rczogMjAsXG4gICAgZGVza1Jvd3M6IDQsXG4gICAgdXNlTG93ZXJUaWVyOiB0cnVlLFxuICAgIHN0YWNrZWREZXNrOiBmYWxzZSxcbiAgICB0YXJnZXRTZWdtZW50czogW3sgdGV4dDogJ0EgXHUyMTkyIEIgXHUyMTkyIFx1MjAyNiBcdTIxOTIgVCcsIGNvbG9yOiAnaW5kaWdvJyB9XSxcbiAgICBib29rczogYnVpbGRJbnRlcm1lZGlhdGVCb29rcygpLFxuICAgIGZhc3RUaHJlc2hvbGRNczogMTYwMDAsXG4gICAgZ29vZFRocmVzaG9sZE1zOiAyNjAwMCxcbiAgfSxcbiAge1xuICAgIGlkOiAnYWR2YW5jZWQnLFxuICAgIG5hbWU6ICdcdTRFMEFcdTdEMUEnLFxuICAgIHNob3J0UnVsZTogJ1x1MjYwNVx1OUVDNFx1MzBGQlx1MjVDRlx1OEQ2NFx1MzBGQlx1MjVCMlx1OTc1Mlx1MzBGQlx1MjVBMFx1N0REMVx1RkYwOFx1NTQwNDFcdTMwMUM1XHVGRjA5JyxcbiAgICBzdWJMYWJlbDogJzRcdTgyNzJcdTMwNkVcdTVERkJcdTY1NzBcdTMwOTJcdTZCNjNcdTc4QkFcdTMwNkJcdTRFRDVcdTUyMDZcdTMwNTEnLFxuICAgIHRvdGFsQm9va3M6IDIwLFxuICAgIGRlc2tSb3dzOiA0LFxuICAgIHVzZUxvd2VyVGllcjogdHJ1ZSxcbiAgICBzdGFja2VkRGVzazogZmFsc2UsXG4gICAgdGFyZ2V0U2VnbWVudHM6IFtcbiAgICAgIHsgdGV4dDogJ1x1MjYwNVx1OUVDNDEtNScsIGNvbG9yOiAneWVsbG93JyB9LFxuICAgICAgeyB0ZXh0OiAnXHUyNUNGXHU4RDY0MS01JywgY29sb3I6ICdyZWQnIH0sXG4gICAgICB7IHRleHQ6ICdcdTI1QjJcdTk3NTIxLTUnLCBjb2xvcjogJ2JsdWUnIH0sXG4gICAgICB7IHRleHQ6ICdcdTI1QTBcdTdERDExLTUnLCBjb2xvcjogJ2dyZWVuJyB9LFxuICAgIF0sXG4gICAgYm9va3M6IGJ1aWxkQWR2YW5jZWRCb29rcygpLFxuICAgIGZhc3RUaHJlc2hvbGRNczogMTcwMDAsXG4gICAgZ29vZFRocmVzaG9sZE1zOiAyNzAwMCxcbiAgfSxcbiAge1xuICAgIGlkOiAnc3VwZXInLFxuICAgIG5hbWU6ICdcdThEODVcdTdEMUEnLFxuICAgIHNob3J0UnVsZTogJ1x1MjYwNVx1OUVDNDEtMTBcdTMwRkJcdTI1Q0ZcdThENjQxLTVcdTMwRkJcdTI1QjJcdTk3NTIxLTUnLFxuICAgIHN1YkxhYmVsOiAnXHU0RTBBXHU2QkI1XHUzMDdFXHUzMDhCXHUzMDU0XHUzMDY4XHU5RUM0MTBcdTUxOEFcdTMwNkVcdTU5MDlcdTUyNDdcdTY5Q0JcdTYyMTAnLFxuICAgIHRvdGFsQm9va3M6IDIwLFxuICAgIGRlc2tSb3dzOiA0LFxuICAgIHVzZUxvd2VyVGllcjogdHJ1ZSxcbiAgICBzdGFja2VkRGVzazogZmFsc2UsXG4gICAgdGFyZ2V0U2VnbWVudHM6IFtcbiAgICAgIHsgdGV4dDogJ1x1MjYwNVx1OUVDNDEtMTAnLCBjb2xvcjogJ3llbGxvdycgfSxcbiAgICAgIHsgdGV4dDogJ1x1MjVDRlx1OEQ2NDEtNScsIGNvbG9yOiAncmVkJyB9LFxuICAgICAgeyB0ZXh0OiAnXHUyNUIyXHU5NzUyMS01JywgY29sb3I6ICdibHVlJyB9LFxuICAgIF0sXG4gICAgYm9va3M6IGJ1aWxkU3VwZXJCb29rcygpLFxuICAgIGZhc3RUaHJlc2hvbGRNczogMTc1MDAsXG4gICAgZ29vZFRocmVzaG9sZE1zOiAyODAwMCxcbiAgfSxcbiAge1xuICAgIGlkOiAnY2hhb3MnLFxuICAgIG5hbWU6ICdcdTZERjdcdTZDOEMnLFxuICAgIHNob3J0UnVsZTogJ1x1MjYwNVx1OUVDNDEtNVx1MzBGQlx1MjVDRlx1OEQ2NEEtRVx1MzBGQlx1MjVCMlx1OTc1MjEtNVx1MzBGQlx1MjVBMFx1N0REMUEtRScsXG4gICAgc3ViTGFiZWw6ICdcdTkxQ0RcdTMwNkRcdTMwNUZcdTVDNzFcdTMwNEJcdTMwODlcdTYzQTJcdTMwNTlcdTY3MDBcdTdENDJcdThBNjZcdTdERjQnLFxuICAgIHRvdGFsQm9va3M6IDIwLFxuICAgIGRlc2tSb3dzOiA0LFxuICAgIHVzZUxvd2VyVGllcjogdHJ1ZSxcbiAgICBzdGFja2VkRGVzazogdHJ1ZSxcbiAgICB0YXJnZXRTZWdtZW50czogW1xuICAgICAgeyB0ZXh0OiAnXHUyNjA1XHU5RUM0MS01JywgY29sb3I6ICd5ZWxsb3cnIH0sXG4gICAgICB7IHRleHQ6ICdcdTI1Q0ZcdThENjRBLUUnLCBjb2xvcjogJ3JlZCcgfSxcbiAgICAgIHsgdGV4dDogJ1x1MjVCMlx1OTc1MjEtNScsIGNvbG9yOiAnYmx1ZScgfSxcbiAgICAgIHsgdGV4dDogJ1x1MjVBMFx1N0REMUEtRScsIGNvbG9yOiAnZ3JlZW4nIH0sXG4gICAgXSxcbiAgICBib29rczogYnVpbGRDaGFvc0Jvb2tzKCksXG4gICAgZmFzdFRocmVzaG9sZE1zOiAxOTAwMCxcbiAgICBnb29kVGhyZXNob2xkTXM6IDMwMDAwLFxuICB9LFxuXTtcblxuZXhwb3J0IGNvbnN0IERJRkZJQ1VMVFlfTUFQOiBSZWNvcmQ8RGlmZmljdWx0eUlkLCBEaWZmaWN1bHR5Q29uZmlnPiA9IE9iamVjdC5mcm9tRW50cmllcyhcbiAgRElGRklDVUxUSUVTLm1hcCgoZCkgPT4gW2QuaWQsIGRdKSxcbikgYXMgUmVjb3JkPERpZmZpY3VsdHlJZCwgRGlmZmljdWx0eUNvbmZpZz47XG5cbmV4cG9ydCBmdW5jdGlvbiBnZXRBaVJlc3VsdENvbW1lbnQoXG4gIGRpZmY6IERpZmZpY3VsdHlDb25maWcsXG4gIGVsYXBzZWRNczogbnVtYmVyLFxuICByZW1vdmVDb3VudDogbnVtYmVyLFxuICBpc05ld1JlY29yZDogYm9vbGVhbixcbik6IHN0cmluZyB7XG4gIGlmIChpc05ld1JlY29yZCAmJiByZW1vdmVDb3VudCA9PT0gMCAmJiBlbGFwc2VkTXMgPD0gZGlmZi5mYXN0VGhyZXNob2xkTXMpIHtcbiAgICByZXR1cm4gJ1x1MzAwQ1x1NEUwMFx1NTE4QVx1MzA2RVx1OEZGN1x1MzA0NFx1MzA4Mlx1MzA2QVx1MzA0Rlx1MzAwMVx1MzA1N1x1MzA0Qlx1MzA4Mlx1NjVCMFx1OEExOFx1OTMzMlx1MjAyNlx1MjAyNlx1RkYwMSBcdTMwODJcdTMwNDZcdTMwNTNcdTMwNkVcdTY2RjhcdTY1OEVcdTMwNkVcdTUzRjhcdTY2RjhcdTMwOTJcdTMwNEFcdTRFRkJcdTMwNUJcdTMwNTdcdTMwNUZcdTMwNDRcdTMwNjdcdTMwNTlcdTMwMEQnO1xuICB9XG4gIGlmIChpc05ld1JlY29yZCkge1xuICAgIHJldHVybiAnXHUzMDBDXHU4MUVBXHU1REYxXHUzMEQ5XHUzMEI5XHUzMEM4XHU2NkY0XHU2NUIwXHUzMDY3XHUzMDU5XHUzMDZEXHVGRjAxIFx1NjMwN1x1NTE0OFx1MzA0Q1x1OThBOFx1MzA3Rlx1MzA1Rlx1MzA0NFx1MzA2Qlx1OEVGRFx1MzA4NFx1MzA0Qlx1MzA2N1x1ODk4Qlx1NjBEQVx1MzA4Q1x1MzA2Nlx1MzA1N1x1MzA3RVx1MzA0NFx1MzA3RVx1MzA1N1x1MzA1Rlx1MzAwRCc7XG4gIH1cbiAgaWYgKHJlbW92ZUNvdW50ID09PSAwICYmIGVsYXBzZWRNcyA8PSBkaWZmLmZhc3RUaHJlc2hvbGRNcykge1xuICAgIHJldHVybiAnXHUzMDBDXHUzMENFXHUzMEZDXHUzMERGXHUzMEI5XHUzMDY3XHUzMDUzXHUzMDZFXHU5MDFGXHUzMDU1XHUyMDI2XHUyMDI2XHVGRjAxIFx1OTFEMVx1N0I5NFx1MzA2RVx1ODBDQ1x1ODg2OFx1N0QxOVx1MzA4Mlx1OEE4N1x1MzA4OVx1MzA1N1x1MzA1Mlx1MzA2Qlx1NTE0OVx1MzA2M1x1MzA2Nlx1MzA0NFx1MzA3RVx1MzA1OVx1MzA4OFx1MzAwRCc7XG4gIH1cbiAgaWYgKHJlbW92ZUNvdW50ID09PSAwKSB7XG4gICAgcmV0dXJuICdcdTMwMENcdTRFMDBcdTVFQTZcdTMwODJcdTUzRDZcdTMwOEFcdTUxRkFcdTMwNTVcdTMwNUFcdTMwNkJcdTVCOENcdTc0QTdcdTMwNkJcdTYzQzNcdTMwNDhcdTMwNjZcdTMwNEZcdTMwNjBcdTMwNTVcdTMwNDRcdTMwN0VcdTMwNTdcdTMwNUZcdTMwNkRcdTMwMDJcdTRFMDFcdTVCRTdcdTMwNkFcdTYyNEJcdTMwNTVcdTMwNzBcdTMwNERcdTMwNjdcdTMwNTlcdTMwMEQnO1xuICB9XG4gIGlmIChlbGFwc2VkTXMgPD0gZGlmZi5mYXN0VGhyZXNob2xkTXMpIHtcbiAgICByZXR1cm4gJ1x1MzAwQ1x1OTAxNFx1NEUyRFx1MzA2RVx1N0FDQlx1MzA2Nlx1NzZGNFx1MzA1N1x1MzA3RVx1MzA2N1x1OTZGQlx1NTE0OVx1NzdGM1x1NzA2Qlx1MzA2N1x1MzA1N1x1MzA1Rlx1MzA2RFx1RkYwMSBcdTMwNTlcdTMwNTRcdTMwNEZcdTk4M0NcdTMwODJcdTMwNTdcdTMwNDRcdTMwNjdcdTMwNTlcdTMwMEQnO1xuICB9XG4gIGlmIChlbGFwc2VkTXMgPD0gZGlmZi5nb29kVGhyZXNob2xkTXMpIHtcbiAgICByZXR1cm4gJ1x1MzAwQ1x1MzA0RFx1MzA4Q1x1MzA0NFx1MzA2Qlx1NjIzQlx1MzA4QVx1MzA3RVx1MzA1N1x1MzA1Rlx1RkYwMSBcdTUzNDhcdTVGOENcdTMwNkVcdTY1RTVcdTVERUVcdTMwNTdcdTMwNkVcdTRFMkRcdTMwNjdcdThBQURcdTMwODBcdTY3MkNcdTMwNkZcdTY4M0NcdTUyMjVcdTMwNkJcdTMwNkFcdTMwOEFcdTMwNURcdTMwNDZcdTMwNjdcdTMwNTlcdTMwMEQnO1xuICB9XG4gIGlmIChyZW1vdmVDb3VudCA+PSA2KSB7XG4gICAgcmV0dXJuICdcdTMwMENcdTRGNTVcdTVFQTZcdTUxNjVcdTMwOENcdTc2RjRcdTMwNTdcdTMwNjZcdTMwODJcdTY3MDBcdTVGOENcdTMwN0VcdTMwNjdcdTYzQzNcdTMwNDhcdTMwNjZcdTMwNEZcdTMwNjBcdTMwNTVcdTMwNjNcdTMwNjZcdTVCMDlcdTMwNTdcdTMwNDRcdTMwNjdcdTMwNTlcdTMwMDJcdTZCMjFcdTMwNkZcdTMwODJcdTMwNjNcdTMwNjhcdTdFMkVcdTMwODFcdTMwODlcdTMwOENcdTMwN0VcdTMwNTlcdTMwODhcdTMwMEQnO1xuICB9XG4gIHJldHVybiAnXHUzMDBDXHUzMDc1XHUzMDQ2XHUzMDAxXHUzMDg0XHUzMDYzXHUzMDY4XHU4NDNEXHUzMDYxXHU3NzQwXHUzMDREXHUzMDdFXHUzMDU3XHUzMDVGXHUzMDZEXHUzMDAyXHUzMDRBXHU3NUIyXHUzMDhDXHUzMDU1XHUzMDdFXHUzMDY3XHUzMDU3XHUzMDVGXHUzMDAxXHUzMDRBXHU4MzM2XHUzMDY3XHUzMDgyXHU2REY5XHUzMDhDXHUzMDdFXHUzMDU3XHUzMDg3XHUzMDQ2XHUzMDRCXHUzMDBEJztcbn1cbiIsICJpbXBvcnQgeyBsb2FkU3RhdGUsIHNhdmVTdGF0ZSB9IGZyb20gJ0BwaWxsb3dmb3J0L3dlYi1raXQvcGxhdGZvcm0nO1xuaW1wb3J0IHsgQmVzdFRpbWVzTWFwLCBEaWZmaWN1bHR5SWQgfSBmcm9tICcuL3R5cGVzJztcblxuY29uc3QgU1RPUkFHRV9LRVkgPSAnYWlfYm9va3NoZWxmX2Jlc3RfdGltZXNfdjEnO1xuXG5jb25zdCBERUZBVUxUX0JFU1RTOiBCZXN0VGltZXNNYXAgPSB7XG4gIGJlZ2lubmVyOiBudWxsLFxuICBpbnRlcm1lZGlhdGU6IG51bGwsXG4gIGFkdmFuY2VkOiBudWxsLFxuICBzdXBlcjogbnVsbCxcbiAgY2hhb3M6IG51bGwsXG59O1xuXG5jb25zdCBESUZGX0lEUzogRGlmZmljdWx0eUlkW10gPSBbJ2JlZ2lubmVyJywgJ2ludGVybWVkaWF0ZScsICdhZHZhbmNlZCcsICdzdXBlcicsICdjaGFvcyddO1xuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gbG9hZEJlc3RUaW1lcygpOiBQcm9taXNlPEJlc3RUaW1lc01hcD4ge1xuICBjb25zdCByYXcgPSBhd2FpdCBsb2FkU3RhdGU8UGFydGlhbDxCZXN0VGltZXNNYXA+PihTVE9SQUdFX0tFWSwgREVGQVVMVF9CRVNUUyk7XG4gIGNvbnN0IHJlc3VsdDogQmVzdFRpbWVzTWFwID0geyAuLi5ERUZBVUxUX0JFU1RTIH07XG4gIGlmIChyYXcgJiYgdHlwZW9mIHJhdyA9PT0gJ29iamVjdCcpIHtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIERJRkZfSURTKSB7XG4gICAgICBjb25zdCB2YWwgPSByYXdbaWRdO1xuICAgICAgaWYgKHR5cGVvZiB2YWwgPT09ICdudW1iZXInICYmIE51bWJlci5pc0Zpbml0ZSh2YWwpICYmIHZhbCA+IDAgJiYgdmFsIDwgMzYwMDAwMCkge1xuICAgICAgICByZXN1bHRbaWRdID0gdmFsO1xuICAgICAgfVxuICAgIH1cbiAgfVxuICByZXR1cm4gcmVzdWx0O1xufVxuXG5leHBvcnQgYXN5bmMgZnVuY3Rpb24gc2F2ZUJlc3RUaW1lKFxuICBjdXJyZW50OiBCZXN0VGltZXNNYXAsXG4gIGlkOiBEaWZmaWN1bHR5SWQsXG4gIGVsYXBzZWRNczogbnVtYmVyLFxuKTogUHJvbWlzZTx7IGJlc3RzOiBCZXN0VGltZXNNYXA7IGlzTmV3UmVjb3JkOiBib29sZWFuIH0+IHtcbiAgY29uc3Qgcm91bmRlZCA9IE1hdGgubWF4KDEwLCBNYXRoLnJvdW5kKGVsYXBzZWRNcykpO1xuICBjb25zdCBwcmV2ID0gY3VycmVudFtpZF07XG4gIGNvbnN0IGlzTmV3UmVjb3JkID0gcHJldiA9PT0gbnVsbCB8fCByb3VuZGVkIDwgcHJldjtcbiAgaWYgKCFpc05ld1JlY29yZCkge1xuICAgIHJldHVybiB7IGJlc3RzOiBjdXJyZW50LCBpc05ld1JlY29yZDogZmFsc2UgfTtcbiAgfVxuICBjb25zdCB1cGRhdGVkOiBCZXN0VGltZXNNYXAgPSB7IC4uLmN1cnJlbnQsIFtpZF06IHJvdW5kZWQgfTtcbiAgdHJ5IHtcbiAgICBhd2FpdCBzYXZlU3RhdGUoU1RPUkFHRV9LRVksIHVwZGF0ZWQpO1xuICB9IGNhdGNoIHtcbiAgICAvLyBQbGF0Zm9ybSBzdG9yYWdlIHdyYXBwZXIgYWxyZWFkeSBmYWxscyBiYWNrIHRvIGxvY2FsU3RvcmFnZTsgaWdub3JlIGlmIHVuYXZhaWxhYmxlLlxuICB9XG4gIHJldHVybiB7IGJlc3RzOiB1cGRhdGVkLCBpc05ld1JlY29yZDogdHJ1ZSB9O1xufVxuXG5leHBvcnQgZnVuY3Rpb24gZm9ybWF0VGltZShtczogbnVtYmVyIHwgbnVsbCk6IHN0cmluZyB7XG4gIGlmIChtcyA9PT0gbnVsbCB8fCAhTnVtYmVyLmlzRmluaXRlKG1zKSkge1xuICAgIHJldHVybiAnLS0uLS0nO1xuICB9XG4gIGNvbnN0IGNsYW1wZWQgPSBNYXRoLm1heCgwLCBtcyk7XG4gIGNvbnN0IHNlY29uZHMgPSBjbGFtcGVkIC8gMTAwMDtcbiAgaWYgKHNlY29uZHMgPCAxMCkge1xuICAgIHJldHVybiBgMCR7c2Vjb25kcy50b0ZpeGVkKDIpfWA7XG4gIH1cbiAgcmV0dXJuIHNlY29uZHMudG9GaXhlZCgyKTtcbn1cbiIsICJpbXBvcnQgeyBTdHVkeVNmeCB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgRElGRklDVUxUSUVTLCBESUZGSUNVTFRZX01BUCwgZ2V0QWlSZXN1bHRDb21tZW50IH0gZnJvbSAnLi9kaWZmaWN1bHRpZXMnO1xuaW1wb3J0IHsgZm9ybWF0VGltZSwgbG9hZEJlc3RUaW1lcywgc2F2ZUJlc3RUaW1lIH0gZnJvbSAnLi9zdG9yYWdlJztcbmltcG9ydCB7XG4gIEJlc3RUaW1lc01hcCxcbiAgQm9va0RlZixcbiAgRGlmZmljdWx0eUNvbmZpZyxcbiAgRGlmZmljdWx0eUlkLFxuICBHYW1lSGFuZGxlLFxuICBHYW1lSGFuZGxlU3RhdGUsXG4gIEdhbWVQaGFzZSxcbn0gZnJvbSAnLi90eXBlcyc7XG5cbmludGVyZmFjZSBBY3RpdmVQb2ludGVyIHtcbiAga2luZDogJ2Rlc2snIHwgJ3NoZWxmJztcbiAgYm9va0lkOiBzdHJpbmc7XG4gIHN0YWNrSW5kZXg6IG51bWJlciB8IG51bGw7XG4gIHN0YXJ0WDogbnVtYmVyO1xuICBzdGFydFk6IG51bWJlcjtcbiAgdHJpZ2dlcmVkOiBib29sZWFuO1xuICBlbDogSFRNTEVsZW1lbnQgfCBudWxsO1xufVxuXG5jb25zdCBJTlRST19USURZX01TID0gOTUwO1xuY29uc3QgSU5UUk9fQ1JBU0hfTVMgPSA5MDA7XG5jb25zdCBDT1VOVERPV05fU1RFUF9NUyA9IDYwMDtcbmNvbnN0IENPVU5URE9XTl9UT1RBTF9NUyA9IENPVU5URE9XTl9TVEVQX01TICogMzsgLy8gMTgwMG1zIC0+IEdPISAmIHVubG9ja1xuY29uc3QgQ0hBT1NfU1RBQ0tfQ09VTlQgPSA4O1xuXG5jb25zdCBESUZGSUNVTFRZX0NISUJJX0NFTEw6IFJlY29yZDxEaWZmaWN1bHR5SWQsIHN0cmluZz4gPSB7XG4gIGJlZ2lubmVyOiAnYWktY2VsbC0xLTAnLFxuICBpbnRlcm1lZGlhdGU6ICdhaS1jZWxsLTEtMScsXG4gIGFkdmFuY2VkOiAnYWktY2VsbC0xLTInLFxuICBzdXBlcjogJ2FpLWNlbGwtMi0wJyxcbiAgY2hhb3M6ICdhaS1jZWxsLTItMScsXG59O1xuXG5leHBvcnQgY2xhc3MgQm9va3NoZWxmR2FtZSB7XG4gIHByaXZhdGUgc2Z4OiBTdHVkeVNmeDtcbiAgcHJpdmF0ZSBiZXN0czogQmVzdFRpbWVzTWFwID0ge1xuICAgIGJlZ2lubmVyOiBudWxsLFxuICAgIGludGVybWVkaWF0ZTogbnVsbCxcbiAgICBhZHZhbmNlZDogbnVsbCxcbiAgICBzdXBlcjogbnVsbCxcbiAgICBjaGFvczogbnVsbCxcbiAgfTtcblxuICBwcml2YXRlIHNlbGVjdGVkRGlmZmljdWx0eTogRGlmZmljdWx0eUlkID0gJ2JlZ2lubmVyJztcbiAgcHJpdmF0ZSBwaGFzZTogR2FtZVBoYXNlID0gJ3RpdGxlJztcbiAgcHJpdmF0ZSBwaGFzZUVsYXBzZWRNcyA9IDA7XG4gIHByaXZhdGUgZWxhcHNlZE1zID0gMDtcbiAgcHJpdmF0ZSByZW1vdmVDb3VudCA9IDA7XG4gIHByaXZhdGUgcGF1c2VkID0gZmFsc2U7XG4gIHByaXZhdGUgbGFzdEZyYW1lVGltZSA9IDA7XG4gIHByaXZhdGUgcmFmSWQgPSAwO1xuICBwcml2YXRlIGxhc3RDb3VudGRvd25TaG93bjogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZ29CYW5uZXJSZW1haW5pbmdNcyA9IDA7XG5cbiAgLy8gQm9hcmQgc3RhdGVcbiAgcHJpdmF0ZSBib29rQnlJZCA9IG5ldyBNYXA8c3RyaW5nLCBCb29rRGVmPigpO1xuICBwcml2YXRlIGhvbWVTbG90QnlCb29rSWQgPSBuZXcgTWFwPHN0cmluZywgbnVtYmVyPigpO1xuICBwcml2YXRlIGRlc2tTbG90czogKHN0cmluZyB8IG51bGwpW10gPSBbXTtcbiAgcHJpdmF0ZSBkZXNrU3RhY2tzOiBzdHJpbmdbXVtdID0gW107XG4gIHByaXZhdGUgc2hlbGZJZHM6IHN0cmluZ1tdID0gW107XG4gIHByaXZhdGUgYWN0aXZlUG9pbnRlcnMgPSBuZXcgTWFwPG51bWJlciwgQWN0aXZlUG9pbnRlcj4oKTtcbiAgcHJpdmF0ZSBsYXN0U25hcEJvb2tJZDogc3RyaW5nIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgbGFzdFJldmVhbGVkU3RhY2tJbmRleDogbnVtYmVyIHwgbnVsbCA9IG51bGw7XG4gIHByaXZhdGUgZGVza0hpZGRlblVudGlsQ3Jhc2hMYW5kcyA9IGZhbHNlO1xuXG4gIC8vIERPTSByZWZzXG4gIHByaXZhdGUgdGl0bGVTY3JlZW46IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGdhbWVTY3JlZW46IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIGRpZmZMaXN0RWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHN0YXJ0QnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSB0aXRsZU11dGVCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIGdhbWVNdXRlQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcbiAgcHJpdmF0ZSByZXNldEJ0bjogSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gIHByaXZhdGUgYmFja1RpdGxlQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGh1ZERpZmZFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgaHVkVGltZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBodWRQcm9ncmVzc0VsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0YXJnZXRCYW5uZXJFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYm9va3NoZWxmQ2FzZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSB0aWVyRWxzOiBbSFRNTEVsZW1lbnQsIEhUTUxFbGVtZW50XTtcbiAgcHJpdmF0ZSBhaVN0cmlwQ2hpYmlFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgYWlTcGVlY2hFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgY2hhb3NHdWlkZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBkZXNrQXJlYUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBpbnRyb1RpZHlBaUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBmbHlMYXllckVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSBjZW50ZXJDYWxsb3V0RWw6IEhUTUxFbGVtZW50O1xuXG4gIHByaXZhdGUgcmVzdWx0QmFja2Ryb3BFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0S2lja2VyRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdEFpUG9ydHJhaXRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0QWlGcmFtZUVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRUaW1lRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdE5ld0JhZGdlRWw6IEhUTUxFbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdFJlbW92ZXNFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmVzdWx0QmVzdEVsOiBIVE1MRWxlbWVudDtcbiAgcHJpdmF0ZSByZXN1bHRBaUNvbW1lbnRFbDogSFRNTEVsZW1lbnQ7XG4gIHByaXZhdGUgcmV0cnlCdG46IEhUTUxCdXR0b25FbGVtZW50O1xuICBwcml2YXRlIHJlc3VsdFRpdGxlQnRuOiBIVE1MQnV0dG9uRWxlbWVudDtcblxuICBwcml2YXRlIGlzQ29hcnNlUG9pbnRlciA9IGZhbHNlO1xuXG4gIGNvbnN0cnVjdG9yKHNmeDogU3R1ZHlTZngpIHtcbiAgICB0aGlzLnNmeCA9IHNmeDtcbiAgICB0aGlzLmlzQ29hcnNlUG9pbnRlciA9XG4gICAgICB0eXBlb2Ygd2luZG93ICE9PSAndW5kZWZpbmVkJyAmJlxuICAgICAgQm9vbGVhbih3aW5kb3cubWF0Y2hNZWRpYT8uKCcocG9pbnRlcjogY29hcnNlKScpLm1hdGNoZXMpO1xuXG4gICAgdGhpcy50aXRsZVNjcmVlbiA9IHRoaXMubXVzdEVsKCd0aXRsZS1zY3JlZW4nKTtcbiAgICB0aGlzLmdhbWVTY3JlZW4gPSB0aGlzLm11c3RFbCgnZ2FtZS1zY3JlZW4nKTtcbiAgICB0aGlzLmRpZmZMaXN0RWwgPSB0aGlzLm11c3RFbCgnZGlmZmljdWx0eS1saXN0Jyk7XG4gICAgdGhpcy5zdGFydEJ0biA9IHRoaXMubXVzdEVsKCdzdGFydC1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcbiAgICB0aGlzLnRpdGxlTXV0ZUJ0biA9IHRoaXMubXVzdEVsKCd0aXRsZS1tdXRlLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMuZ2FtZU11dGVCdG4gPSB0aGlzLm11c3RFbCgnZ2FtZS1tdXRlLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMucmVzZXRCdG4gPSB0aGlzLm11c3RFbCgncmVzZXQtYnRuJykgYXMgSFRNTEJ1dHRvbkVsZW1lbnQ7XG4gICAgdGhpcy5iYWNrVGl0bGVCdG4gPSB0aGlzLm11c3RFbCgnYmFjay10aXRsZS1idG4nKSBhcyBIVE1MQnV0dG9uRWxlbWVudDtcblxuICAgIHRoaXMuaHVkRGlmZkVsID0gdGhpcy5tdXN0RWwoJ2h1ZC1kaWZmJyk7XG4gICAgdGhpcy5odWRUaW1lRWwgPSB0aGlzLm11c3RFbCgnaHVkLXRpbWUnKTtcbiAgICB0aGlzLmh1ZFByb2dyZXNzRWwgPSB0aGlzLm11c3RFbCgnaHVkLXByb2dyZXNzJyk7XG4gICAgdGhpcy50YXJnZXRCYW5uZXJFbCA9IHRoaXMubXVzdEVsKCd0YXJnZXQtYmFubmVyJyk7XG4gICAgdGhpcy5ib29rc2hlbGZDYXNlRWwgPSB0aGlzLm11c3RFbCgnYm9va3NoZWxmLWNhc2UnKTtcbiAgICB0aGlzLnRpZXJFbHMgPSBbdGhpcy5tdXN0RWwoJ3NoZWxmLXRpZXItMCcpLCB0aGlzLm11c3RFbCgnc2hlbGYtdGllci0xJyldO1xuICAgIHRoaXMuYWlTdHJpcENoaWJpRWwgPSB0aGlzLm11c3RFbCgnYWktc3RyaXAtY2hpYmknKTtcbiAgICB0aGlzLmFpU3BlZWNoRWwgPSB0aGlzLm11c3RFbCgnYWktc3BlZWNoJyk7XG4gICAgdGhpcy5jaGFvc0d1aWRlRWwgPSB0aGlzLm11c3RFbCgnY2hhb3MtZ3VpZGUnKTtcbiAgICB0aGlzLmRlc2tBcmVhRWwgPSB0aGlzLm11c3RFbCgnZGVzay1hcmVhJyk7XG4gICAgdGhpcy5pbnRyb1RpZHlBaUVsID0gdGhpcy5tdXN0RWwoJ2ludHJvLXRpZHktYWknKTtcbiAgICB0aGlzLmZseUxheWVyRWwgPSB0aGlzLm11c3RFbCgnZmx5LWxheWVyJyk7XG4gICAgdGhpcy5jZW50ZXJDYWxsb3V0RWwgPSB0aGlzLm11c3RFbCgnY2VudGVyLWNhbGxvdXQnKTtcblxuICAgIHRoaXMucmVzdWx0QmFja2Ryb3BFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtYmFja2Ryb3AnKTtcbiAgICB0aGlzLnJlc3VsdEtpY2tlckVsID0gdGhpcy5tdXN0RWwoJ3Jlc3VsdC1raWNrZXInKTtcbiAgICB0aGlzLnJlc3VsdEFpUG9ydHJhaXRFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtYWktcG9ydHJhaXQnKTtcbiAgICB0aGlzLnJlc3VsdEFpRnJhbWVFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtYWktZnJhbWUnKTtcbiAgICB0aGlzLnJlc3VsdFRpbWVFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtdGltZScpO1xuICAgIHRoaXMucmVzdWx0TmV3QmFkZ2VFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtbmV3LWJhZGdlJyk7XG4gICAgdGhpcy5yZXN1bHRSZW1vdmVzRWwgPSB0aGlzLm11c3RFbCgncmVzdWx0LXJlbW92ZXMnKTtcbiAgICB0aGlzLnJlc3VsdEJlc3RFbCA9IHRoaXMubXVzdEVsKCdyZXN1bHQtYmVzdCcpO1xuICAgIHRoaXMucmVzdWx0QWlDb21tZW50RWwgPSB0aGlzLm11c3RFbCgncmVzdWx0LWFpLWNvbW1lbnQnKTtcbiAgICB0aGlzLnJldHJ5QnRuID0gdGhpcy5tdXN0RWwoJ3JldHJ5LWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuICAgIHRoaXMucmVzdWx0VGl0bGVCdG4gPSB0aGlzLm11c3RFbCgncmVzdWx0LXRpdGxlLWJ0bicpIGFzIEhUTUxCdXR0b25FbGVtZW50O1xuXG4gICAgdGhpcy5iaW5kRXZlbnRzKCk7XG4gICAgdGhpcy5leHBvc2VXaW5kb3dIYW5kbGUoKTtcbiAgfVxuXG4gIHByaXZhdGUgbXVzdEVsKGlkOiBzdHJpbmcpOiBIVE1MRWxlbWVudCB7XG4gICAgY29uc3QgZWwgPSBkb2N1bWVudC5nZXRFbGVtZW50QnlJZChpZCk7XG4gICAgaWYgKCFlbCkgdGhyb3cgbmV3IEVycm9yKGBNaXNzaW5nIHJlcXVpcmVkIGVsZW1lbnQgIyR7aWR9YCk7XG4gICAgcmV0dXJuIGVsO1xuICB9XG5cbiAgcHVibGljIGFzeW5jIGluaXQoKTogUHJvbWlzZTx2b2lkPiB7XG4gICAgdGhpcy5iZXN0cyA9IGF3YWl0IGxvYWRCZXN0VGltZXMoKTtcbiAgICB0aGlzLnVwZGF0ZU11dGVCdXR0b25zKCk7XG4gICAgdGhpcy5yZW5kZXJEaWZmaWN1bHR5TGlzdCgpO1xuICAgIHRoaXMuc2hvd1RpdGxlU2NyZWVuKCk7XG4gICAgdGhpcy5sYXN0RnJhbWVUaW1lID0gcGVyZm9ybWFuY2Uubm93KCk7XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLm9uQW5pbWF0aW9uRnJhbWUpO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRDb25maWcoKTogRGlmZmljdWx0eUNvbmZpZyB7XG4gICAgcmV0dXJuIERJRkZJQ1VMVFlfTUFQW3RoaXMuc2VsZWN0ZWREaWZmaWN1bHR5XTtcbiAgfVxuXG4gIHByaXZhdGUgYmluZEV2ZW50cygpOiB2b2lkIHtcbiAgICAvLyBVbmxvY2sgYXVkaW8gb24gZmlyc3QgcG9pbnRlciBvciBrZXkgaW50ZXJhY3Rpb25cbiAgICBjb25zdCB1bmxvY2tPbmNlID0gKCkgPT4ge1xuICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgfTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmRvd24nLCB1bmxvY2tPbmNlLCB7IHBhc3NpdmU6IHRydWUgfSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ2tleWRvd24nLCB1bmxvY2tPbmNlLCB7IHBhc3NpdmU6IHRydWUgfSk7XG5cbiAgICB0aGlzLnN0YXJ0QnRuLmFkZEV2ZW50TGlzdGVuZXIoJ2NsaWNrJywgKCkgPT4ge1xuICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICB0aGlzLnNmeC5wbGF5VWlUYXAoKTtcbiAgICAgIHRoaXMuc3RhcnRSb3VuZCh0aGlzLnNlbGVjdGVkRGlmZmljdWx0eSk7XG4gICAgfSk7XG5cbiAgICB0aGlzLnRpdGxlTXV0ZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2Z4LnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbnMoKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5nYW1lTXV0ZUJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2Z4LnRvZ2dsZU11dGUoKTtcbiAgICAgIHRoaXMudXBkYXRlTXV0ZUJ1dHRvbnMoKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5yZXNldEJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgIHRoaXMuc2Z4LnVubG9jaygpO1xuICAgICAgdGhpcy5zZngucGxheVVpVGFwKCk7XG4gICAgICB0aGlzLnN0YXJ0Um91bmQodGhpcy5zZWxlY3RlZERpZmZpY3VsdHkpO1xuICAgIH0pO1xuXG4gICAgdGhpcy5iYWNrVGl0bGVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNmeC51bmxvY2soKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgICAgdGhpcy5zaG93VGl0bGVTY3JlZW4oKTtcbiAgICB9KTtcblxuICAgIHRoaXMucmV0cnlCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNmeC51bmxvY2soKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgICAgdGhpcy5zdGFydFJvdW5kKHRoaXMuc2VsZWN0ZWREaWZmaWN1bHR5KTtcbiAgICB9KTtcblxuICAgIHRoaXMucmVzdWx0VGl0bGVCdG4uYWRkRXZlbnRMaXN0ZW5lcignY2xpY2snLCAoKSA9PiB7XG4gICAgICB0aGlzLnNmeC51bmxvY2soKTtcbiAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgICAgdGhpcy5zaG93VGl0bGVTY3JlZW4oKTtcbiAgICB9KTtcblxuICAgIC8vIFdpZGUgc2hlbGYgdGllciBwb2ludGVyZG93biAoc25hcHMgZ2FwcyB0byBuZWFyZXN0IGJvb2sgaW4gdGhhdCB0aWVyKVxuICAgIHRoaXMudGllckVscy5mb3JFYWNoKCh0aWVyRWwsIHRpZXJJbmRleCkgPT4ge1xuICAgICAgdGllckVsLmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJkb3duJywgKGU6IFBvaW50ZXJFdmVudCkgPT4ge1xuICAgICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICAgIGlmIChlLmJ1dHRvbiAhPT0gMCAmJiBlLnBvaW50ZXJUeXBlID09PSAnbW91c2UnKSByZXR1cm47XG4gICAgICAgIHRoaXMuc2Z4LnVubG9jaygpO1xuXG4gICAgICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgICAgIGlmICh0aWVySW5kZXggPT09IDEgJiYgIWNvbmZpZy51c2VMb3dlclRpZXIpIHJldHVybjtcblxuICAgICAgICAvLyBDaGVjayBpZiBkaXJlY3RseSBvbiBhIHNwaW5lIGJ1dHRvbiBmaXJzdCwgZWxzZSBuZWFyZXN0IGJvb2sgaW4gdGhpcyB0aWVyXG4gICAgICAgIGNvbnN0IGRpcmVjdEJ0biA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0PEhUTUxCdXR0b25FbGVtZW50PihcbiAgICAgICAgICAnLmJvb2stc3BpbmUnLFxuICAgICAgICApO1xuICAgICAgICBsZXQgYm9va0lkOiBzdHJpbmcgfCBudWxsID0gZGlyZWN0QnRuPy5kYXRhc2V0LmJvb2tJZCA/PyBudWxsO1xuICAgICAgICBsZXQgdGFyZ2V0RWw6IEhUTUxFbGVtZW50IHwgbnVsbCA9IGRpcmVjdEJ0biA/PyBudWxsO1xuXG4gICAgICAgIGlmICghYm9va0lkKSB7XG4gICAgICAgICAgY29uc3QgbmVhcmVzdCA9IHRoaXMuZmluZE5lYXJlc3RTaGVsZlNwaW5lKHRpZXJJbmRleCwgZS5jbGllbnRYKTtcbiAgICAgICAgICBpZiAobmVhcmVzdCkge1xuICAgICAgICAgICAgYm9va0lkID0gbmVhcmVzdC5kYXRhc2V0LmJvb2tJZCA/PyBudWxsO1xuICAgICAgICAgICAgdGFyZ2V0RWwgPSBuZWFyZXN0O1xuICAgICAgICAgIH1cbiAgICAgICAgfVxuXG4gICAgICAgIGlmICghYm9va0lkKSByZXR1cm47XG5cbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJzLnNldChlLnBvaW50ZXJJZCwge1xuICAgICAgICAgIGtpbmQ6ICdzaGVsZicsXG4gICAgICAgICAgYm9va0lkLFxuICAgICAgICAgIHN0YWNrSW5kZXg6IG51bGwsXG4gICAgICAgICAgc3RhcnRYOiBlLmNsaWVudFgsXG4gICAgICAgICAgc3RhcnRZOiBlLmNsaWVudFksXG4gICAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgICBlbDogdGFyZ2V0RWwsXG4gICAgICAgIH0pO1xuICAgICAgfSk7XG4gICAgfSk7XG5cbiAgICAvLyBEZXNrIGFyZWEgcG9pbnRlcmRvd24gKGRlbGVnYXRlZCBmb3IgZmFzdCBtdWx0aS10b3VjaCBhY3Jvc3Mgc2xvdHMgb3IgQ2hhb3Mgc3RhY2tzKVxuICAgIHRoaXMuZGVza0FyZWFFbC5hZGRFdmVudExpc3RlbmVyKCdwb2ludGVyZG93bicsIChlOiBQb2ludGVyRXZlbnQpID0+IHtcbiAgICAgIGlmICh0aGlzLnBoYXNlICE9PSAncGxheWluZycpIHJldHVybjtcbiAgICAgIGlmIChlLmJ1dHRvbiAhPT0gMCAmJiBlLnBvaW50ZXJUeXBlID09PSAnbW91c2UnKSByZXR1cm47XG4gICAgICB0aGlzLnNmeC51bmxvY2soKTtcblxuICAgICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICAgIGlmIChjb25maWcuc3RhY2tlZERlc2spIHtcbiAgICAgICAgY29uc3Qgc3RhY2tFbCA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0PEhUTUxFbGVtZW50PignLmRlc2stc3RhY2snKTtcbiAgICAgICAgaWYgKCFzdGFja0VsKSByZXR1cm47XG4gICAgICAgIGNvbnN0IHN0YWNrSW5kZXggPSBOdW1iZXIoc3RhY2tFbC5kYXRhc2V0LnN0YWNrSW5kZXgpO1xuICAgICAgICBpZiAoIU51bWJlci5pc0ludGVnZXIoc3RhY2tJbmRleCkpIHJldHVybjtcbiAgICAgICAgY29uc3Qgc3RhY2sgPSB0aGlzLmRlc2tTdGFja3Nbc3RhY2tJbmRleF07XG4gICAgICAgIGlmICghc3RhY2sgfHwgc3RhY2subGVuZ3RoID09PSAwKSByZXR1cm47XG5cbiAgICAgICAgY29uc3QgdG9wQm9va0lkID0gc3RhY2tbc3RhY2subGVuZ3RoIC0gMV07XG4gICAgICAgIGNvbnN0IHRvcEJ0biA9IHN0YWNrRWwucXVlcnlTZWxlY3RvcjxIVE1MQnV0dG9uRWxlbWVudD4oJy5kZXNrLWJvb2suc3RhY2stdG9wJyk7XG5cbiAgICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgICB0aGlzLmFjdGl2ZVBvaW50ZXJzLnNldChlLnBvaW50ZXJJZCwge1xuICAgICAgICAgIGtpbmQ6ICdkZXNrJyxcbiAgICAgICAgICBib29rSWQ6IHRvcEJvb2tJZCxcbiAgICAgICAgICBzdGFja0luZGV4LFxuICAgICAgICAgIHN0YXJ0WDogZS5jbGllbnRYLFxuICAgICAgICAgIHN0YXJ0WTogZS5jbGllbnRZLFxuICAgICAgICAgIHRyaWdnZXJlZDogZmFsc2UsXG4gICAgICAgICAgZWw6IHRvcEJ0bixcbiAgICAgICAgfSk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cblxuICAgICAgY29uc3QgYm9va0J0biA9IChlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGwpPy5jbG9zZXN0PEhUTUxCdXR0b25FbGVtZW50PignLmRlc2stYm9vaycpO1xuICAgICAgaWYgKCFib29rQnRuKSByZXR1cm47XG4gICAgICBjb25zdCBib29rSWQgPSBib29rQnRuLmRhdGFzZXQuYm9va0lkO1xuICAgICAgaWYgKCFib29rSWQpIHJldHVybjtcblxuICAgICAgZS5wcmV2ZW50RGVmYXVsdCgpO1xuICAgICAgdGhpcy5hY3RpdmVQb2ludGVycy5zZXQoZS5wb2ludGVySWQsIHtcbiAgICAgICAga2luZDogJ2Rlc2snLFxuICAgICAgICBib29rSWQsXG4gICAgICAgIHN0YWNrSW5kZXg6IG51bGwsXG4gICAgICAgIHN0YXJ0WDogZS5jbGllbnRYLFxuICAgICAgICBzdGFydFk6IGUuY2xpZW50WSxcbiAgICAgICAgdHJpZ2dlcmVkOiBmYWxzZSxcbiAgICAgICAgZWw6IGJvb2tCdG4sXG4gICAgICB9KTtcbiAgICB9KTtcblxuICAgIC8vIEdsb2JhbCBwb2ludGVybW92ZSAvIHBvaW50ZXJ1cCAvIHBvaW50ZXJjYW5jZWwgZm9yIHNpbXVsdGFuZW91cyB0d28tdGh1bWIgZmxpY2tpbmdcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uUG9pbnRlck1vdmUsIHsgcGFzc2l2ZTogZmFsc2UgfSk7XG4gICAgd2luZG93LmFkZEV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJ1cCcsIHRoaXMub25Qb2ludGVyRW5kKTtcbiAgICB3aW5kb3cuYWRkRXZlbnRMaXN0ZW5lcigncG9pbnRlcmNhbmNlbCcsIHRoaXMub25Qb2ludGVyRW5kKTtcblxuICAgIC8vIEtleWJvYXJkIEVudGVyIC8gU3BhY2UgJiBMZWZ0L1JpZ2h0IGFycm93IHN1cHBvcnQgb24gbGFiZWxlZCBib29rIGJ1dHRvbnNcbiAgICB0aGlzLmdhbWVTY3JlZW4uYWRkRXZlbnRMaXN0ZW5lcigna2V5ZG93bicsIChlOiBLZXlib2FyZEV2ZW50KSA9PiB7XG4gICAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm47XG4gICAgICBjb25zdCB0YXJnZXQgPSBlLnRhcmdldCBhcyBIVE1MRWxlbWVudCB8IG51bGw7XG4gICAgICBpZiAoIXRhcmdldCkgcmV0dXJuO1xuXG4gICAgICBjb25zdCBjb25maWcgPSB0aGlzLmdldENvbmZpZygpO1xuXG4gICAgICBpZiAoXG4gICAgICAgIGNvbmZpZy5zdGFja2VkRGVzayAmJlxuICAgICAgICAoZS5rZXkgPT09ICdBcnJvd0xlZnQnIHx8IGUua2V5ID09PSAnQXJyb3dSaWdodCcpICYmXG4gICAgICAgIHRhcmdldC5jbGFzc0xpc3QuY29udGFpbnMoJ2Rlc2stYm9vaycpXG4gICAgICApIHtcbiAgICAgICAgY29uc3Qgc3RhY2tJbmRleCA9IE51bWJlcih0YXJnZXQuZGF0YXNldC5zdGFja0luZGV4KTtcbiAgICAgICAgaWYgKE51bWJlci5pc0ludGVnZXIoc3RhY2tJbmRleCkpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICAgICAgdGhpcy5jeWNsZUNoYW9zU3RhY2soc3RhY2tJbmRleCwgZS5rZXkgPT09ICdBcnJvd0xlZnQnID8gLTEgOiAxLCB0cnVlKTtcbiAgICAgICAgfVxuICAgICAgICByZXR1cm47XG4gICAgICB9XG5cbiAgICAgIGlmIChlLmtleSAhPT0gJ0VudGVyJyAmJiBlLmtleSAhPT0gJyAnKSByZXR1cm47XG5cbiAgICAgIGlmICh0YXJnZXQuY2xhc3NMaXN0LmNvbnRhaW5zKCdkZXNrLWJvb2snKSkge1xuICAgICAgICBjb25zdCBib29rSWQgPSB0YXJnZXQuZGF0YXNldC5ib29rSWQ7XG4gICAgICAgIGlmIChib29rSWQpIHtcbiAgICAgICAgICBlLnByZXZlbnREZWZhdWx0KCk7XG4gICAgICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICAgICAgdGhpcy5wdXRCb29rVG9TaGVsZihib29rSWQsIGNvbmZpZy5zdGFja2VkRGVzayk7XG4gICAgICAgIH1cbiAgICAgIH0gZWxzZSBpZiAodGFyZ2V0LmNsYXNzTGlzdC5jb250YWlucygnYm9vay1zcGluZScpKSB7XG4gICAgICAgIGNvbnN0IGJvb2tJZCA9IHRhcmdldC5kYXRhc2V0LmJvb2tJZDtcbiAgICAgICAgaWYgKGJvb2tJZCkge1xuICAgICAgICAgIGUucHJldmVudERlZmF1bHQoKTtcbiAgICAgICAgICB0aGlzLnNmeC51bmxvY2soKTtcbiAgICAgICAgICB0aGlzLnJlbW92ZUJvb2tGcm9tU2hlbGYoYm9va0lkKTtcbiAgICAgICAgfVxuICAgICAgfVxuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSBmaW5kTmVhcmVzdFNoZWxmU3BpbmUodGllckluZGV4OiBudW1iZXIsIGNsaWVudFg6IG51bWJlcik6IEhUTUxCdXR0b25FbGVtZW50IHwgbnVsbCB7XG4gICAgY29uc3QgdGllckVsID0gdGhpcy50aWVyRWxzW3RpZXJJbmRleF07XG4gICAgY29uc3Qgc3BpbmVzID0gQXJyYXkuZnJvbSh0aWVyRWwucXVlcnlTZWxlY3RvckFsbDxIVE1MQnV0dG9uRWxlbWVudD4oJy5ib29rLXNwaW5lJykpO1xuICAgIGlmIChzcGluZXMubGVuZ3RoID09PSAwKSByZXR1cm4gbnVsbDtcblxuICAgIGxldCBiZXN0OiBIVE1MQnV0dG9uRWxlbWVudCB8IG51bGwgPSBudWxsO1xuICAgIGxldCBiZXN0RGlzdCA9IEluZmluaXR5O1xuICAgIGZvciAoY29uc3Qgc3BpbmUgb2Ygc3BpbmVzKSB7XG4gICAgICBjb25zdCByZWN0ID0gc3BpbmUuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCk7XG4gICAgICBjb25zdCBjeCA9IHJlY3QubGVmdCArIHJlY3Qud2lkdGggKiAwLjU7XG4gICAgICBjb25zdCBkaXN0ID0gTWF0aC5hYnMoY2xpZW50WCAtIGN4KTtcbiAgICAgIGlmIChkaXN0IDwgYmVzdERpc3QpIHtcbiAgICAgICAgYmVzdERpc3QgPSBkaXN0O1xuICAgICAgICBiZXN0ID0gc3BpbmU7XG4gICAgICB9XG4gICAgfVxuICAgIHJldHVybiBiZXN0O1xuICB9XG5cbiAgcHJpdmF0ZSBvblBvaW50ZXJNb3ZlID0gKGU6IFBvaW50ZXJFdmVudCk6IHZvaWQgPT4ge1xuICAgIGNvbnN0IGdlc3R1cmUgPSB0aGlzLmFjdGl2ZVBvaW50ZXJzLmdldChlLnBvaW50ZXJJZCk7XG4gICAgaWYgKCFnZXN0dXJlIHx8IGdlc3R1cmUudHJpZ2dlcmVkKSByZXR1cm47XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5jbGVhbnVwUG9pbnRlcihlLnBvaW50ZXJJZCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgLy8gUmUtcmVzb2x2ZSBsaXZlIGVsZW1lbnQgaWYgYW5vdGhlciB0aHVtYiBjYXVzZWQgYSByZS1yZW5kZXIgbWlkLWdlc3R1cmVcbiAgICBpZiAoZ2VzdHVyZS5lbCAmJiAhZ2VzdHVyZS5lbC5pc0Nvbm5lY3RlZCkge1xuICAgICAgaWYgKGdlc3R1cmUua2luZCA9PT0gJ2Rlc2snKSB7XG4gICAgICAgIGdlc3R1cmUuZWwgPSB0aGlzLmRlc2tBcmVhRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oXG4gICAgICAgICAgYC5kZXNrLWJvb2tbZGF0YS1ib29rLWlkPVwiJHtnZXN0dXJlLmJvb2tJZH1cIl1gLFxuICAgICAgICApO1xuICAgICAgfSBlbHNlIHtcbiAgICAgICAgZ2VzdHVyZS5lbCA9IHRoaXMuYm9va3NoZWxmQ2FzZUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KFxuICAgICAgICAgIGAuYm9vay1zcGluZVtkYXRhLWJvb2staWQ9XCIke2dlc3R1cmUuYm9va0lkfVwiXWAsXG4gICAgICAgICk7XG4gICAgICB9XG4gICAgfVxuXG4gICAgY29uc3QgZHggPSBlLmNsaWVudFggLSBnZXN0dXJlLnN0YXJ0WDtcbiAgICBjb25zdCBkeSA9IGUuY2xpZW50WSAtIGdlc3R1cmUuc3RhcnRZO1xuICAgIGNvbnN0IGFic1ggPSBNYXRoLmFicyhkeCk7XG4gICAgY29uc3QgYWJzWSA9IE1hdGguYWJzKGR5KTtcblxuICAgIGlmIChnZXN0dXJlLmtpbmQgPT09ICdkZXNrJykge1xuICAgICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICAgIGlmIChjb25maWcuc3RhY2tlZERlc2sgJiYgZ2VzdHVyZS5zdGFja0luZGV4ICE9PSBudWxsKSB7XG4gICAgICAgIGlmIChnZXN0dXJlLmVsKSB7XG4gICAgICAgICAgZ2VzdHVyZS5lbC5jbGFzc0xpc3QucmVtb3ZlKCdkcmFnZ2luZy11cCcsICdkcmFnZ2luZy1sZWZ0JywgJ2RyYWdnaW5nLXJpZ2h0Jyk7XG4gICAgICAgICAgaWYgKGFic1ggPj0gNSAmJiBhYnNYID49IGFic1kgKiAxLjI1KSB7XG4gICAgICAgICAgICBnZXN0dXJlLmVsLmNsYXNzTGlzdC5hZGQoZHggPCAwID8gJ2RyYWdnaW5nLWxlZnQnIDogJ2RyYWdnaW5nLXJpZ2h0Jyk7XG4gICAgICAgICAgfSBlbHNlIGlmIChkeSA8PSAtNSAmJiBhYnNZID49IGFic1ggKiAxLjI1KSB7XG4gICAgICAgICAgICBnZXN0dXJlLmVsLmNsYXNzTGlzdC5hZGQoJ2RyYWdnaW5nLXVwJyk7XG4gICAgICAgICAgfVxuICAgICAgICB9XG5cbiAgICAgICAgLy8gU3RyaWN0IGF4aXMgc2VwYXJhdGlvbiAocmF0aW8gPj0gMS40NSkgcHJldmVudHMgZGlhZ29uYWwgbWlzLXRyaWdnZXJzXG4gICAgICAgIC8vIHdoaWxlIGtlZXBpbmcgc2hvcnQgMTZweCB0aHVtYiBmbGlja3MgY3Jpc3AgYW5kIHJlc3BvbnNpdmUuXG4gICAgICAgIGlmIChkeSA8PSAtMTYgJiYgYWJzWSA+PSBhYnNYICogMS40NSkge1xuICAgICAgICAgIGdlc3R1cmUudHJpZ2dlcmVkID0gdHJ1ZTtcbiAgICAgICAgICBnZXN0dXJlLmVsPy5jbGFzc0xpc3QucmVtb3ZlKCdkcmFnZ2luZy11cCcsICdkcmFnZ2luZy1sZWZ0JywgJ2RyYWdnaW5nLXJpZ2h0Jyk7XG4gICAgICAgICAgdGhpcy5wdXRCb29rVG9TaGVsZihnZXN0dXJlLmJvb2tJZCk7XG4gICAgICAgIH0gZWxzZSBpZiAoYWJzWCA+PSAxNiAmJiBhYnNYID49IGFic1kgKiAxLjQ1KSB7XG4gICAgICAgICAgZ2VzdHVyZS50cmlnZ2VyZWQgPSB0cnVlO1xuICAgICAgICAgIGdlc3R1cmUuZWw/LmNsYXNzTGlzdC5yZW1vdmUoJ2RyYWdnaW5nLXVwJywgJ2RyYWdnaW5nLWxlZnQnLCAnZHJhZ2dpbmctcmlnaHQnKTtcbiAgICAgICAgICB0aGlzLmN5Y2xlQ2hhb3NTdGFjayhnZXN0dXJlLnN0YWNrSW5kZXgsIGR4IDwgMCA/IC0xIDogMSk7XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuO1xuICAgICAgfVxuXG4gICAgICBpZiAoZHkgPCAtNCAmJiBnZXN0dXJlLmVsKSB7XG4gICAgICAgIGdlc3R1cmUuZWwuY2xhc3NMaXN0LmFkZCgnZHJhZ2dpbmctdXAnKTtcbiAgICAgIH1cbiAgICAgIC8vIEZvcmdpdmluZyBzaG9ydCB1cHdhcmQgZmxpY2sgKGRpYWdvbmFsIGFsbG93ZWQpIGZvciBub24tQ2hhb3MgbW9kZXNcbiAgICAgIGlmIChkeSA8PSAtMTEgJiYgYWJzWCA8PSBhYnNZICogMi40KSB7XG4gICAgICAgIGdlc3R1cmUudHJpZ2dlcmVkID0gdHJ1ZTtcbiAgICAgICAgZ2VzdHVyZS5lbD8uY2xhc3NMaXN0LnJlbW92ZSgnZHJhZ2dpbmctdXAnKTtcbiAgICAgICAgdGhpcy5wdXRCb29rVG9TaGVsZihnZXN0dXJlLmJvb2tJZCk7XG4gICAgICB9XG4gICAgfSBlbHNlIGlmIChnZXN0dXJlLmtpbmQgPT09ICdzaGVsZicpIHtcbiAgICAgIGlmIChkeSA+IDQgJiYgZ2VzdHVyZS5lbCkge1xuICAgICAgICBnZXN0dXJlLmVsLmNsYXNzTGlzdC5hZGQoJ2RyYWdnaW5nLWRvd24nKTtcbiAgICAgIH1cbiAgICAgIC8vIEZvcmdpdmluZyBzaG9ydCBkb3dud2FyZCBmbGljayAofjEwcHgsIGRpYWdvbmFsIGFsbG93ZWQpXG4gICAgICBpZiAoZHkgPj0gMTAgJiYgYWJzWCA8PSBhYnNZICogMi42KSB7XG4gICAgICAgIGdlc3R1cmUudHJpZ2dlcmVkID0gdHJ1ZTtcbiAgICAgICAgZ2VzdHVyZS5lbD8uY2xhc3NMaXN0LnJlbW92ZSgnZHJhZ2dpbmctZG93bicpO1xuICAgICAgICB0aGlzLnJlbW92ZUJvb2tGcm9tU2hlbGYoZ2VzdHVyZS5ib29rSWQpO1xuICAgICAgfVxuICAgIH1cbiAgfTtcblxuICBwcml2YXRlIG9uUG9pbnRlckVuZCA9IChlOiBQb2ludGVyRXZlbnQpOiB2b2lkID0+IHtcbiAgICB0aGlzLmNsZWFudXBQb2ludGVyKGUucG9pbnRlcklkKTtcbiAgfTtcblxuICBwcml2YXRlIGNsZWFudXBQb2ludGVyKHBvaW50ZXJJZDogbnVtYmVyKTogdm9pZCB7XG4gICAgY29uc3QgZ2VzdHVyZSA9IHRoaXMuYWN0aXZlUG9pbnRlcnMuZ2V0KHBvaW50ZXJJZCk7XG4gICAgaWYgKGdlc3R1cmU/LmVsKSB7XG4gICAgICBnZXN0dXJlLmVsLmNsYXNzTGlzdC5yZW1vdmUoXG4gICAgICAgICdkcmFnZ2luZy11cCcsXG4gICAgICAgICdkcmFnZ2luZy1kb3duJyxcbiAgICAgICAgJ2RyYWdnaW5nLWxlZnQnLFxuICAgICAgICAnZHJhZ2dpbmctcmlnaHQnLFxuICAgICAgKTtcbiAgICB9XG4gICAgdGhpcy5hY3RpdmVQb2ludGVycy5kZWxldGUocG9pbnRlcklkKTtcbiAgfVxuXG4gIHByaXZhdGUgY2xlYXJBbGxQb2ludGVycygpOiB2b2lkIHtcbiAgICBmb3IgKGNvbnN0IGlkIG9mIEFycmF5LmZyb20odGhpcy5hY3RpdmVQb2ludGVycy5rZXlzKCkpKSB7XG4gICAgICB0aGlzLmNsZWFudXBQb2ludGVyKGlkKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIHVwZGF0ZU11dGVCdXR0b25zKCk6IHZvaWQge1xuICAgIGNvbnN0IG11dGVkID0gdGhpcy5zZnguaXNNdXRlZCgpO1xuICAgIHRoaXMudGl0bGVNdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHU1MkI5XHU2NzlDXHU5N0YzIE9GRicgOiAnXHU1MkI5XHU2NzlDXHU5N0YzIE9OJztcbiAgICB0aGlzLmdhbWVNdXRlQnRuLnRleHRDb250ZW50ID0gbXV0ZWQgPyAnXHU3MTIxXHU5N0YzJyA6ICdcdTk3RjMnO1xuICAgIHRoaXMudGl0bGVNdXRlQnRuLnNldEF0dHJpYnV0ZSgnYXJpYS1wcmVzc2VkJywgU3RyaW5nKCFtdXRlZCkpO1xuICAgIHRoaXMuZ2FtZU11dGVCdG4uc2V0QXR0cmlidXRlKCdhcmlhLXByZXNzZWQnLCBTdHJpbmcoIW11dGVkKSk7XG4gIH1cblxuICBwcml2YXRlIHJlbmRlckRpZmZpY3VsdHlMaXN0KCk6IHZvaWQge1xuICAgIHRoaXMuZGlmZkxpc3RFbC5pbm5lckhUTUwgPSAnJztcbiAgICBmb3IgKGNvbnN0IGRpZmYgb2YgRElGRklDVUxUSUVTKSB7XG4gICAgICBjb25zdCBidG4gPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdidXR0b24nKTtcbiAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICBidG4uY2xhc3NOYW1lID0gYGRpZmYtY2FyZCR7ZGlmZi5pZCA9PT0gdGhpcy5zZWxlY3RlZERpZmZpY3VsdHkgPyAnIHNlbGVjdGVkJyA6ICcnfWA7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdyb2xlJywgJ3JhZGlvJyk7XG4gICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWNoZWNrZWQnLCBTdHJpbmcoZGlmZi5pZCA9PT0gdGhpcy5zZWxlY3RlZERpZmZpY3VsdHkpKTtcbiAgICAgIGJ0bi5kYXRhc2V0LmRpZmZJZCA9IGRpZmYuaWQ7XG5cbiAgICAgIGNvbnN0IGJlc3RWYWwgPSB0aGlzLmJlc3RzW2RpZmYuaWRdO1xuICAgICAgY29uc3QgYmVzdFRleHQgPSBiZXN0VmFsICE9PSBudWxsID8gYCR7Zm9ybWF0VGltZShiZXN0VmFsKX1cdTc5RDJgIDogJy0tLi0tXHU3OUQyJztcblxuICAgICAgYnRuLmlubmVySFRNTCA9IGBcbiAgICAgICAgPGRpdiBjbGFzcz1cImRpZmYtbGVmdFwiPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiYWktc3ByaXRlIGRpZmYtY2hpYmkgJHtESUZGSUNVTFRZX0NISUJJX0NFTExbZGlmZi5pZF19XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+PC9zcGFuPlxuICAgICAgICAgIDxzcGFuIGNsYXNzPVwiZGlmZi1iYWRnZVwiPiR7ZGlmZi5uYW1lfTwvc3Bhbj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZGlmZi1pbmZvXCI+XG4gICAgICAgICAgICA8ZGl2IGNsYXNzPVwiZGlmZi1ydWxlXCI+JHtkaWZmLnNob3J0UnVsZX08L2Rpdj5cbiAgICAgICAgICAgIDxkaXYgY2xhc3M9XCJkaWZmLXN1YlwiPiR7ZGlmZi5zdWJMYWJlbH08L2Rpdj5cbiAgICAgICAgICA8L2Rpdj5cbiAgICAgICAgPC9kaXY+XG4gICAgICAgIDxkaXYgY2xhc3M9XCJkaWZmLWJlc3RcIj5cbiAgICAgICAgICA8ZGl2IGNsYXNzPVwiZGlmZi1iZXN0LWxhYmVsXCI+XHU4MUVBXHU1REYxXHUzMEQ5XHUzMEI5XHUzMEM4PC9kaXY+XG4gICAgICAgICAgPGRpdiBjbGFzcz1cImRpZmYtYmVzdC12YWxcIj4ke2Jlc3RUZXh0fTwvZGl2PlxuICAgICAgICA8L2Rpdj5cbiAgICAgIGA7XG5cbiAgICAgIGJ0bi5hZGRFdmVudExpc3RlbmVyKCdjbGljaycsICgpID0+IHtcbiAgICAgICAgdGhpcy5zZngudW5sb2NrKCk7XG4gICAgICAgIHRoaXMuc2Z4LnBsYXlVaVRhcCgpO1xuICAgICAgICB0aGlzLnNlbGVjdGVkRGlmZmljdWx0eSA9IGRpZmYuaWQ7XG4gICAgICAgIHRoaXMucmVuZGVyRGlmZmljdWx0eUxpc3QoKTtcbiAgICAgIH0pO1xuXG4gICAgICB0aGlzLmRpZmZMaXN0RWwuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICB9XG4gIH1cblxuICBwdWJsaWMgc2hvd1RpdGxlU2NyZWVuKCk6IHZvaWQge1xuICAgIHRoaXMuY2xlYXJBbGxQb2ludGVycygpO1xuICAgIHRoaXMucGhhc2UgPSAndGl0bGUnO1xuICAgIHRoaXMucGhhc2VFbGFwc2VkTXMgPSAwO1xuICAgIHRoaXMuZ29CYW5uZXJSZW1haW5pbmdNcyA9IDA7XG4gICAgdGhpcy5oaWRlQ2FsbG91dCgpO1xuICAgIHRoaXMuaW50cm9UaWR5QWlFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnJlc3VsdEJhY2tkcm9wRWwuY2xhc3NMaXN0LmFkZCgnaGlkZGVuJyk7XG4gICAgdGhpcy5nYW1lU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMudGl0bGVTY3JlZW4uY2xhc3NMaXN0LnJlbW92ZSgnaGlkZGVuJyk7XG4gICAgdGhpcy5mbHlMYXllckVsLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMucmVuZGVyRGlmZmljdWx0eUxpc3QoKTtcbiAgfVxuXG4gIHB1YmxpYyBzdGFydFJvdW5kKGRpZmZJZDogRGlmZmljdWx0eUlkKTogdm9pZCB7XG4gICAgdGhpcy5zZWxlY3RlZERpZmZpY3VsdHkgPSBkaWZmSWQ7XG4gICAgdGhpcy5jbGVhckFsbFBvaW50ZXJzKCk7XG4gICAgdGhpcy5mbHlMYXllckVsLmlubmVySFRNTCA9ICcnO1xuICAgIHRoaXMucmVzdWx0QmFja2Ryb3BFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgICB0aGlzLnRpdGxlU2NyZWVuLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuICAgIHRoaXMuZ2FtZVNjcmVlbi5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcblxuICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgdGhpcy5ib29rQnlJZC5jbGVhcigpO1xuICAgIHRoaXMuaG9tZVNsb3RCeUJvb2tJZC5jbGVhcigpO1xuICAgIGZvciAoY29uc3QgYm9vayBvZiBjb25maWcuYm9va3MpIHtcbiAgICAgIHRoaXMuYm9va0J5SWQuc2V0KGJvb2suaWQsIGJvb2spO1xuICAgIH1cblxuICAgIC8vIFBoYXNlIDE6IFNob3cgbmVhdGx5IGFycmFuZ2VkIHNoZWxmIGZpcnN0IVxuICAgIHRoaXMucGhhc2UgPSAnaW50cm9fdGlkeSc7XG4gICAgdGhpcy5waGFzZUVsYXBzZWRNcyA9IDA7XG4gICAgdGhpcy5lbGFwc2VkTXMgPSAwO1xuICAgIHRoaXMucmVtb3ZlQ291bnQgPSAwO1xuICAgIHRoaXMubGFzdENvdW50ZG93blNob3duID0gbnVsbDtcbiAgICB0aGlzLmdvQmFubmVyUmVtYWluaW5nTXMgPSAwO1xuICAgIHRoaXMubGFzdFNuYXBCb29rSWQgPSBudWxsO1xuICAgIHRoaXMuZGVza0hpZGRlblVudGlsQ3Jhc2hMYW5kcyA9IGZhbHNlO1xuXG4gICAgdGhpcy5zaGVsZklkcyA9IGNvbmZpZy5ib29rcy5tYXAoKGIpID0+IGIuaWQpO1xuICAgIHRoaXMuZGVza1Nsb3RzID0gbmV3IEFycmF5PHN0cmluZyB8IG51bGw+KGNvbmZpZy50b3RhbEJvb2tzKS5maWxsKG51bGwpO1xuICAgIHRoaXMuZGVza1N0YWNrcyA9IGNvbmZpZy5zdGFja2VkRGVza1xuICAgICAgPyBBcnJheS5mcm9tKHsgbGVuZ3RoOiBDSEFPU19TVEFDS19DT1VOVCB9LCAoKSA9PiBbXSlcbiAgICAgIDogW107XG4gICAgdGhpcy5sYXN0UmV2ZWFsZWRTdGFja0luZGV4ID0gbnVsbDtcblxuICAgIHRoaXMuaHVkRGlmZkVsLnRleHRDb250ZW50ID0gY29uZmlnLm5hbWU7XG4gICAgdGhpcy5odWRUaW1lRWwudGV4dENvbnRlbnQgPSAnMDAuMDAnO1xuICAgIHRoaXMucmVuZGVyVGFyZ2V0QmFubmVyKGNvbmZpZyk7XG4gICAgdGhpcy5jaGFvc0d1aWRlRWwuY2xhc3NMaXN0LnRvZ2dsZSgnaGlkZGVuJywgIWNvbmZpZy5zdGFja2VkRGVzayk7XG4gICAgdGhpcy5kZXNrQXJlYUVsLmNsYXNzTGlzdC50b2dnbGUoJ2NoYW9zLW1vZGUnLCBjb25maWcuc3RhY2tlZERlc2spO1xuICAgIHRoaXMuZGVza0FyZWFFbC5jbGFzc0xpc3QudG9nZ2xlKCdyb3dzLTInLCAhY29uZmlnLnN0YWNrZWREZXNrICYmIGNvbmZpZy5kZXNrUm93cyA9PT0gMik7XG5cbiAgICB0aGlzLmFpU3RyaXBDaGliaUVsLmNsYXNzTmFtZSA9IGBhaS1zcHJpdGUgYWktc3RyaXAtY2hpYmkgJHtESUZGSUNVTFRZX0NISUJJX0NFTExbZGlmZklkXX1gO1xuICAgIHRoaXMuYWlTcGVlY2hFbC50ZXh0Q29udGVudCA9ICdcdTMwMENcdTMwNERcdTMwOENcdTMwNDRcdTMwNkJcdTYzQzNcdTMwNDRcdTMwN0VcdTMwNTdcdTMwNUZcdTMwMEQnO1xuICAgIHRoaXMuaW50cm9UaWR5QWlFbC5jbGFzc0xpc3QucmVtb3ZlKCdoaWRkZW4nKTtcbiAgICB0aGlzLmhpZGVDYWxsb3V0KCk7XG4gICAgdGhpcy5yZW5kZXJTaGVsZigpO1xuICAgIHRoaXMucmVuZGVyRGVzaygpO1xuICAgIHRoaXMudXBkYXRlUHJvZ3Jlc3NIdWQoKTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyVGFyZ2V0QmFubmVyKGNvbmZpZzogRGlmZmljdWx0eUNvbmZpZyk6IHZvaWQge1xuICAgIHRoaXMudGFyZ2V0QmFubmVyRWwuaW5uZXJIVE1MID0gJyc7XG4gICAgY29uc3QgbGJsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgIGxibC5jbGFzc05hbWUgPSAndGFyZ2V0LWxhYmVsJztcbiAgICBsYmwudGV4dENvbnRlbnQgPSAnXHU3NkVFXHU2QTE5XHU5ODA2JztcbiAgICB0aGlzLnRhcmdldEJhbm5lckVsLmFwcGVuZENoaWxkKGxibCk7XG5cbiAgICBjb25maWcudGFyZ2V0U2VnbWVudHMuZm9yRWFjaCgoc2VnLCBpZHgpID0+IHtcbiAgICAgIGlmIChpZHggPiAwKSB7XG4gICAgICAgIGNvbnN0IGFycm93ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgICBhcnJvdy5jbGFzc05hbWUgPSAndGFyZ2V0LWFycm93JztcbiAgICAgICAgYXJyb3cudGV4dENvbnRlbnQgPSAnXHUyMTkyJztcbiAgICAgICAgdGhpcy50YXJnZXRCYW5uZXJFbC5hcHBlbmRDaGlsZChhcnJvdyk7XG4gICAgICB9XG4gICAgICBjb25zdCBwaWxsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnc3BhbicpO1xuICAgICAgcGlsbC5jbGFzc05hbWUgPSBgdGFyZ2V0LXBpbGwgY29sb3ItJHtzZWcuY29sb3J9YDtcbiAgICAgIHBpbGwudGV4dENvbnRlbnQgPSBzZWcudGV4dDtcbiAgICAgIHRoaXMudGFyZ2V0QmFubmVyRWwuYXBwZW5kQ2hpbGQocGlsbCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHRyaWdnZXJDcmFzaFNlcXVlbmNlKCk6IHZvaWQge1xuICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgdGhpcy5waGFzZSA9ICdpbnRyb19jcmFzaCc7XG4gICAgdGhpcy5waGFzZUVsYXBzZWRNcyA9IDA7XG4gICAgdGhpcy5pbnRyb1RpZHlBaUVsLmNsYXNzTGlzdC5hZGQoJ2hpZGRlbicpO1xuXG4gICAgLy8gQ2FwdHVyZSBuZWF0bHkgYXJyYW5nZWQgc2hlbGYgcmVjdHMgQkVGT1JFIHNjYXR0ZXJpbmdcbiAgICBjb25zdCBzb3VyY2VSZWN0cyA9IG5ldyBNYXA8c3RyaW5nLCBET01SZWN0PigpO1xuICAgIGZvciAoY29uc3QgYm9vayBvZiBjb25maWcuYm9va3MpIHtcbiAgICAgIGNvbnN0IGVsID0gdGhpcy5ib29rc2hlbGZDYXNlRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oXG4gICAgICAgIGAuYm9vay1zcGluZVtkYXRhLWJvb2staWQ9XCIke2Jvb2suaWR9XCJdYCxcbiAgICAgICk7XG4gICAgICBpZiAoZWwpIHtcbiAgICAgICAgc291cmNlUmVjdHMuc2V0KGJvb2suaWQsIGVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICAvLyBTaHVmZmxlIGFsbCBib29rc1xuICAgIGNvbnN0IHNodWZmbGVkSWRzID0gY29uZmlnLmJvb2tzLm1hcCgoYikgPT4gYi5pZCk7XG4gICAgZm9yIChsZXQgaSA9IHNodWZmbGVkSWRzLmxlbmd0aCAtIDE7IGkgPiAwOyBpLS0pIHtcbiAgICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoaSArIDEpKTtcbiAgICAgIFtzaHVmZmxlZElkc1tpXSwgc2h1ZmZsZWRJZHNbal1dID0gW3NodWZmbGVkSWRzW2pdLCBzaHVmZmxlZElkc1tpXV07XG4gICAgfVxuXG4gICAgdGhpcy5zaGVsZklkcyA9IFtdO1xuICAgIHRoaXMuaG9tZVNsb3RCeUJvb2tJZC5jbGVhcigpO1xuXG4gICAgaWYgKGNvbmZpZy5zdGFja2VkRGVzaykge1xuICAgICAgLy8gRGlzdHJpYnV0ZSAyMCBib29rcyBpbnRvIDggc3RhY2tzIG9mIDItMyBib29rcyAoNCBzdGFja3Mgb2YgMywgNCBzdGFja3Mgb2YgMilcbiAgICAgIGNvbnN0IHN0YWNrU2l6ZXMgPSBbMywgMywgMywgMywgMiwgMiwgMiwgMl07XG4gICAgICBmb3IgKGxldCBpID0gc3RhY2tTaXplcy5sZW5ndGggLSAxOyBpID4gMDsgaS0tKSB7XG4gICAgICAgIGNvbnN0IGogPSBNYXRoLmZsb29yKE1hdGgucmFuZG9tKCkgKiAoaSArIDEpKTtcbiAgICAgICAgW3N0YWNrU2l6ZXNbaV0sIHN0YWNrU2l6ZXNbal1dID0gW3N0YWNrU2l6ZXNbal0sIHN0YWNrU2l6ZXNbaV1dO1xuICAgICAgfVxuICAgICAgdGhpcy5kZXNrU3RhY2tzID0gW107XG4gICAgICBsZXQgY3Vyc29yID0gMDtcbiAgICAgIHN0YWNrU2l6ZXMuZm9yRWFjaCgoc2l6ZSwgc3RhY2tJZHgpID0+IHtcbiAgICAgICAgY29uc3QgcGlsZSA9IHNodWZmbGVkSWRzLnNsaWNlKGN1cnNvciwgY3Vyc29yICsgc2l6ZSk7XG4gICAgICAgIGN1cnNvciArPSBzaXplO1xuICAgICAgICB0aGlzLmRlc2tTdGFja3MucHVzaChwaWxlKTtcbiAgICAgICAgZm9yIChjb25zdCBpZCBvZiBwaWxlKSB7XG4gICAgICAgICAgdGhpcy5ob21lU2xvdEJ5Qm9va0lkLnNldChpZCwgc3RhY2tJZHgpO1xuICAgICAgICB9XG4gICAgICB9KTtcbiAgICAgIHRoaXMuZGVza1Nsb3RzID0gW107XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZGVza1Nsb3RzID0gc2h1ZmZsZWRJZHM7XG4gICAgICB0aGlzLmRlc2tTdGFja3MgPSBbXTtcbiAgICAgIHNodWZmbGVkSWRzLmZvckVhY2goKGlkLCBzbG90SWR4KSA9PiB7XG4gICAgICAgIHRoaXMuaG9tZVNsb3RCeUJvb2tJZC5zZXQoaWQsIHNsb3RJZHgpO1xuICAgICAgfSk7XG4gICAgfVxuXG4gICAgdGhpcy5kZXNrSGlkZGVuVW50aWxDcmFzaExhbmRzID0gdHJ1ZTtcbiAgICB0aGlzLnJlbmRlclNoZWxmKCk7XG4gICAgdGhpcy5yZW5kZXJEZXNrKCk7XG4gICAgdGhpcy51cGRhdGVQcm9ncmVzc0h1ZCgpO1xuXG4gICAgLy8gU2hha2UgYm9va3NoZWxmICYgcGxheSBjcmFzaCBzb3VuZCArIGNhbGxvdXRcbiAgICB0aGlzLmJvb2tzaGVsZkNhc2VFbC5jbGFzc0xpc3QucmVtb3ZlKCdjcmFzaC1zaGFrZScpO1xuICAgIHZvaWQgdGhpcy5ib29rc2hlbGZDYXNlRWwub2Zmc2V0V2lkdGg7XG4gICAgdGhpcy5ib29rc2hlbGZDYXNlRWwuY2xhc3NMaXN0LmFkZCgnY3Jhc2gtc2hha2UnKTtcbiAgICB0aGlzLnNmeC5wbGF5Q3Jhc2goKTtcbiAgICBuYXZpZ2F0b3IudmlicmF0ZT8uKFsyNSwgMzAsIDQwXSk7XG5cbiAgICB0aGlzLmFpU3BlZWNoRWwudGV4dENvbnRlbnQgPSAnXHUzMDBDXHUyMDI2XHUyMDI2XHUzMDdFXHUzMDVGXHUzMDY3XHUzMDU5XHUzMDRCXHVGRjFGXHUzMDBEJztcbiAgICB0aGlzLnNob3dDYWxsb3V0KCc8ZGl2IGNsYXNzPVwiY3Jhc2gtc2Z4LXRleHRcIj5cdTMwQUNcdTMwQzNcdTMwQjdcdTMwRTNcdTMwRkNcdTMwRjNcdUZGMDE8L2Rpdj4nKTtcblxuICAgIC8vIFNwYXduIGZhbGxpbmcsIHJvdGF0aW5nIGJvb2sgYW5pbWF0aW9ucyBmcm9tIHNoZWxmIC0+IGRlc2sgc2xvdHMgb3Igc3RhY2sgY2FyZHNcbiAgICBjb25zdCBkZXN0Q2FyZHMgPSB0aGlzLmRlc2tBcmVhRWwucXVlcnlTZWxlY3RvckFsbDxIVE1MRWxlbWVudD4oJ1tkYXRhLWJvb2staWRdJyk7XG4gICAgZGVzdENhcmRzLmZvckVhY2goKGRlc3RFbCwgaWR4KSA9PiB7XG4gICAgICBjb25zdCBib29rSWQgPSBkZXN0RWwuZGF0YXNldC5ib29rSWQ7XG4gICAgICBpZiAoIWJvb2tJZCkgcmV0dXJuO1xuICAgICAgY29uc3Qgc3JjUmVjdCA9IHNvdXJjZVJlY3RzLmdldChib29rSWQpO1xuICAgICAgY29uc3QgZHN0UmVjdCA9IGRlc3RFbC5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKTtcbiAgICAgIGNvbnN0IGJvb2sgPSB0aGlzLmJvb2tCeUlkLmdldChib29rSWQpO1xuICAgICAgaWYgKCFzcmNSZWN0IHx8ICFib29rIHx8IGRzdFJlY3Qud2lkdGggPT09IDApIHJldHVybjtcblxuICAgICAgdGhpcy5zcGF3bkZhbGxpbmdCb29rKGJvb2ssIHNyY1JlY3QsIGRzdFJlY3QsIGlkeCk7XG4gICAgfSk7XG4gIH1cblxuICBwcml2YXRlIHNwYXduRmFsbGluZ0Jvb2soXG4gICAgYm9vazogQm9va0RlZixcbiAgICBmcm9tOiBET01SZWN0LFxuICAgIHRvOiBET01SZWN0LFxuICAgIHN0YWdnZXJJZHg6IG51bWJlcixcbiAgKTogdm9pZCB7XG4gICAgY29uc3QgZWwgPSB0aGlzLmNyZWF0ZUZseUJvb2tFbChib29rLCB0by53aWR0aCwgdG8uaGVpZ2h0KTtcbiAgICBlbC5zdHlsZS5sZWZ0ID0gYCR7ZnJvbS5sZWZ0fXB4YDtcbiAgICBlbC5zdHlsZS50b3AgPSBgJHtmcm9tLnRvcH1weGA7XG4gICAgZWwuc3R5bGUud2lkdGggPSBgJHtmcm9tLndpZHRofXB4YDtcbiAgICBlbC5zdHlsZS5oZWlnaHQgPSBgJHtmcm9tLmhlaWdodH1weGA7XG4gICAgdGhpcy5mbHlMYXllckVsLmFwcGVuZENoaWxkKGVsKTtcblxuICAgIGNvbnN0IGR4ID0gdG8ubGVmdCAtIGZyb20ubGVmdDtcbiAgICBjb25zdCBkeSA9IHRvLnRvcCAtIGZyb20udG9wO1xuICAgIGNvbnN0IHNwaW4gPSAoc3RhZ2dlcklkeCAlIDIgPT09IDAgPyAxIDogLTEpICogKDE2MCArIChzdGFnZ2VySWR4ICUgNSkgKiA0NSk7XG4gICAgY29uc3QgZGVsYXkgPSAoc3RhZ2dlcklkeCAlIDYpICogMTg7XG5cbiAgICBjb25zdCBhbmltID0gZWwuYW5pbWF0ZShcbiAgICAgIFtcbiAgICAgICAge1xuICAgICAgICAgIHRyYW5zZm9ybTogJ3RyYW5zbGF0ZSgwcHgsIDBweCkgcm90YXRlKDBkZWcpIHNjYWxlKDEpJyxcbiAgICAgICAgICB3aWR0aDogYCR7ZnJvbS53aWR0aH1weGAsXG4gICAgICAgICAgaGVpZ2h0OiBgJHtmcm9tLmhlaWdodH1weGAsXG4gICAgICAgICAgb3BhY2l0eTogMSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIHRyYW5zZm9ybTogYHRyYW5zbGF0ZSgke2R4ICogMC40NX1weCwgJHtkeSAqIDAuMzUgLSAyNn1weCkgcm90YXRlKCR7c3BpbiAqIDAuNTV9ZGVnKSBzY2FsZSgxLjA2KWAsXG4gICAgICAgICAgb3BhY2l0eTogMSxcbiAgICAgICAgICBvZmZzZXQ6IDAuNDIsXG4gICAgICAgIH0sXG4gICAgICAgIHtcbiAgICAgICAgICB0cmFuc2Zvcm06IGB0cmFuc2xhdGUoJHtkeH1weCwgJHtkeX1weCkgcm90YXRlKCR7c3Bpbn1kZWcpIHNjYWxlKDEpYCxcbiAgICAgICAgICB3aWR0aDogYCR7dG8ud2lkdGh9cHhgLFxuICAgICAgICAgIGhlaWdodDogYCR7dG8uaGVpZ2h0fXB4YCxcbiAgICAgICAgICBvcGFjaXR5OiAxLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICAgIHtcbiAgICAgICAgZHVyYXRpb246IDQ2MCxcbiAgICAgICAgZGVsYXksXG4gICAgICAgIGVhc2luZzogJ2N1YmljLWJlemllcigwLjI4LCAwLjcyLCAwLjMyLCAxKScsXG4gICAgICAgIGZpbGw6ICdmb3J3YXJkcycsXG4gICAgICB9LFxuICAgICk7XG5cbiAgICBhbmltLm9uZmluaXNoID0gKCkgPT4ge1xuICAgICAgZWwucmVtb3ZlKCk7XG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgc3Bhd25Nb3ZlQW5pbWF0aW9uKGJvb2s6IEJvb2tEZWYsIGZyb206IERPTVJlY3QsIHRvOiBET01SZWN0KTogdm9pZCB7XG4gICAgaWYgKGZyb20ud2lkdGggPT09IDAgfHwgdG8ud2lkdGggPT09IDApIHJldHVybjtcbiAgICBjb25zdCBlbCA9IHRoaXMuY3JlYXRlRmx5Qm9va0VsKGJvb2ssIHRvLndpZHRoLCB0by5oZWlnaHQpO1xuICAgIGVsLnN0eWxlLmxlZnQgPSBgJHtmcm9tLmxlZnR9cHhgO1xuICAgIGVsLnN0eWxlLnRvcCA9IGAke2Zyb20udG9wfXB4YDtcbiAgICBlbC5zdHlsZS53aWR0aCA9IGAke2Zyb20ud2lkdGh9cHhgO1xuICAgIGVsLnN0eWxlLmhlaWdodCA9IGAke2Zyb20uaGVpZ2h0fXB4YDtcbiAgICB0aGlzLmZseUxheWVyRWwuYXBwZW5kQ2hpbGQoZWwpO1xuXG4gICAgY29uc3QgZHggPSB0by5sZWZ0IC0gZnJvbS5sZWZ0O1xuICAgIGNvbnN0IGR5ID0gdG8udG9wIC0gZnJvbS50b3A7XG5cbiAgICBjb25zdCBhbmltID0gZWwuYW5pbWF0ZShcbiAgICAgIFtcbiAgICAgICAge1xuICAgICAgICAgIHRyYW5zZm9ybTogJ3RyYW5zbGF0ZSgwcHgsIDBweCkgc2NhbGUoMS4wNSknLFxuICAgICAgICAgIHdpZHRoOiBgJHtmcm9tLndpZHRofXB4YCxcbiAgICAgICAgICBoZWlnaHQ6IGAke2Zyb20uaGVpZ2h0fXB4YCxcbiAgICAgICAgICBvcGFjaXR5OiAwLjk2LFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgdHJhbnNmb3JtOiBgdHJhbnNsYXRlKCR7ZHh9cHgsICR7ZHl9cHgpIHNjYWxlKDEpYCxcbiAgICAgICAgICB3aWR0aDogYCR7dG8ud2lkdGh9cHhgLFxuICAgICAgICAgIGhlaWdodDogYCR7dG8uaGVpZ2h0fXB4YCxcbiAgICAgICAgICBvcGFjaXR5OiAwLjkyLFxuICAgICAgICB9LFxuICAgICAgXSxcbiAgICAgIHtcbiAgICAgICAgZHVyYXRpb246IDEzMCxcbiAgICAgICAgZWFzaW5nOiAnY3ViaWMtYmV6aWVyKDAuMiwgMC44NSwgMC4zLCAxKScsXG4gICAgICAgIGZpbGw6ICdmb3J3YXJkcycsXG4gICAgICB9LFxuICAgICk7XG4gICAgYW5pbS5vbmZpbmlzaCA9ICgpID0+IHtcbiAgICAgIGVsLnJlbW92ZSgpO1xuICAgIH07XG4gIH1cblxuICBwcml2YXRlIHNwYXduU2xpZGVVbmRlckFuaW1hdGlvbihib29rOiBCb29rRGVmLCBmcm9tOiBET01SZWN0LCBkaXI6IC0xIHwgMSk6IHZvaWQge1xuICAgIGlmIChmcm9tLndpZHRoID09PSAwIHx8IGZyb20uaGVpZ2h0ID09PSAwKSByZXR1cm47XG4gICAgY29uc3QgZWwgPSB0aGlzLmNyZWF0ZUZseUJvb2tFbChib29rLCBmcm9tLndpZHRoLCBmcm9tLmhlaWdodCk7XG4gICAgZWwuc3R5bGUubGVmdCA9IGAke2Zyb20ubGVmdH1weGA7XG4gICAgZWwuc3R5bGUudG9wID0gYCR7ZnJvbS50b3B9cHhgO1xuICAgIGVsLnN0eWxlLndpZHRoID0gYCR7ZnJvbS53aWR0aH1weGA7XG4gICAgZWwuc3R5bGUuaGVpZ2h0ID0gYCR7ZnJvbS5oZWlnaHR9cHhgO1xuICAgIHRoaXMuZmx5TGF5ZXJFbC5hcHBlbmRDaGlsZChlbCk7XG5cbiAgICBjb25zdCBzaGlmdFggPSBkaXIgKiBNYXRoLm1pbig0NiwgTWF0aC5tYXgoMzAsIGZyb20ud2lkdGggKiAwLjYyKSk7XG4gICAgY29uc3Qgcm90ID0gZGlyICogMTA7XG5cbiAgICBjb25zdCBhbmltID0gZWwuYW5pbWF0ZShcbiAgICAgIFtcbiAgICAgICAge1xuICAgICAgICAgIHRyYW5zZm9ybTogJ3RyYW5zbGF0ZSgwcHgsIDBweCkgcm90YXRlKDBkZWcpIHNjYWxlKDEuMDIpJyxcbiAgICAgICAgICBvcGFjaXR5OiAwLjk1LFxuICAgICAgICB9LFxuICAgICAgICB7XG4gICAgICAgICAgdHJhbnNmb3JtOiBgdHJhbnNsYXRlKCR7c2hpZnRYfXB4LCAtNnB4KSByb3RhdGUoJHtyb3R9ZGVnKSBzY2FsZSgwLjk4KWAsXG4gICAgICAgICAgb3BhY2l0eTogMC45LFxuICAgICAgICAgIG9mZnNldDogMC40NSxcbiAgICAgICAgfSxcbiAgICAgICAge1xuICAgICAgICAgIHRyYW5zZm9ybTogYHRyYW5zbGF0ZSgke2RpciAqIDZ9cHgsIC0xNnB4KSByb3RhdGUoMGRlZykgc2NhbGUoMC44OClgLFxuICAgICAgICAgIG9wYWNpdHk6IDAuMCxcbiAgICAgICAgfSxcbiAgICAgIF0sXG4gICAgICB7XG4gICAgICAgIGR1cmF0aW9uOiAxNjUsXG4gICAgICAgIGVhc2luZzogJ2N1YmljLWJlemllcigwLjI1LCAwLjgsIDAuMywgMSknLFxuICAgICAgICBmaWxsOiAnZm9yd2FyZHMnLFxuICAgICAgfSxcbiAgICApO1xuICAgIGFuaW0ub25maW5pc2ggPSAoKSA9PiB7XG4gICAgICBlbC5yZW1vdmUoKTtcbiAgICB9O1xuICB9XG5cbiAgcHJpdmF0ZSBjcmVhdGVGbHlCb29rRWwoYm9vazogQm9va0RlZiwgX3c6IG51bWJlciwgX2g6IG51bWJlcik6IEhUTUxFbGVtZW50IHtcbiAgICBjb25zdCBlbCA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgIGVsLmNsYXNzTmFtZSA9IGBmbHktYm9vayBib29rLWNvbG9yLSR7Ym9vay5jb2xvcn1gO1xuICAgIGNvbnN0IGxhYmVsU2l6ZSA9IGJvb2subGFiZWwubGVuZ3RoID49IDIgPyAxNSA6IDE4O1xuICAgIGlmIChib29rLnN5bWJvbCkge1xuICAgICAgZWwuaW5uZXJIVE1MID0gYDxzcGFuIHN0eWxlPVwiZm9udC1zaXplOjExcHg7bGluZS1oZWlnaHQ6MVwiPiR7Ym9vay5zeW1ib2x9PC9zcGFuPjxzcGFuIHN0eWxlPVwiZm9udC1zaXplOiR7bGFiZWxTaXplfXB4O2xpbmUtaGVpZ2h0OjE7d2hpdGUtc3BhY2U6bm93cmFwXCI+JHtib29rLmxhYmVsfTwvc3Bhbj5gO1xuICAgIH0gZWxzZSB7XG4gICAgICBlbC5pbm5lckhUTUwgPSBgPHNwYW4gc3R5bGU9XCJmb250LXNpemU6JHtsYWJlbFNpemV9cHg7bGluZS1oZWlnaHQ6MTt3aGl0ZS1zcGFjZTpub3dyYXBcIj4ke2Jvb2subGFiZWx9PC9zcGFuPmA7XG4gICAgfVxuICAgIHJldHVybiBlbDtcbiAgfVxuXG4gIC8qKiBIb3Jpem9udGFsIGZsaWNrIGluIENoYW9zIG1vZGUgLT4gc2xpZGVzIHRvcCBib29rIGFzaWRlIGFuZCBjeWNsZXMgaXQgdG8gYm90dG9tIG9mIHRoZSBzYW1lIHN0YWNrICovXG4gIHB1YmxpYyBjeWNsZUNoYW9zU3RhY2soc3RhY2tJbmRleDogbnVtYmVyLCBkaXI6IC0xIHwgMSA9IDEsIGtlZXBGb2N1cyA9IGZhbHNlKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGF5aW5nJykgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgaWYgKCFjb25maWcuc3RhY2tlZERlc2spIHJldHVybiBmYWxzZTtcbiAgICBjb25zdCBzdGFjayA9IHRoaXMuZGVza1N0YWNrc1tzdGFja0luZGV4XTtcbiAgICBpZiAoIXN0YWNrIHx8IHN0YWNrLmxlbmd0aCA9PT0gMCkgcmV0dXJuIGZhbHNlO1xuXG4gICAgaWYgKHN0YWNrLmxlbmd0aCA9PT0gMSkge1xuICAgICAgY29uc3Qgb25seUJ0biA9IHRoaXMuZGVza0FyZWFFbC5xdWVyeVNlbGVjdG9yPEhUTUxFbGVtZW50PihcbiAgICAgICAgYC5kZXNrLXN0YWNrW2RhdGEtc3RhY2staW5kZXg9XCIke3N0YWNrSW5kZXh9XCJdIC5kZXNrLWJvb2suc3RhY2stdG9wYCxcbiAgICAgICk7XG4gICAgICBpZiAob25seUJ0bikge1xuICAgICAgICBjb25zdCBjbHMgPSBkaXIgPCAwID8gJ251ZGdlLWxlZnQnIDogJ251ZGdlLXJpZ2h0JztcbiAgICAgICAgb25seUJ0bi5jbGFzc0xpc3QucmVtb3ZlKCdudWRnZS1sZWZ0JywgJ251ZGdlLXJpZ2h0Jyk7XG4gICAgICAgIHZvaWQgb25seUJ0bi5vZmZzZXRXaWR0aDtcbiAgICAgICAgb25seUJ0bi5jbGFzc0xpc3QuYWRkKGNscyk7XG4gICAgICB9XG4gICAgICByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgY29uc3QgdG9wSWQgPSBzdGFja1tzdGFjay5sZW5ndGggLSAxXTtcbiAgICBjb25zdCBib29rID0gdGhpcy5ib29rQnlJZC5nZXQodG9wSWQpO1xuICAgIGNvbnN0IHNyY0VsID0gdGhpcy5kZXNrQXJlYUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KFxuICAgICAgYC5kZXNrLXN0YWNrW2RhdGEtc3RhY2staW5kZXg9XCIke3N0YWNrSW5kZXh9XCJdIC5kZXNrLWJvb2suc3RhY2stdG9wYCxcbiAgICApO1xuICAgIGNvbnN0IHNyY1JlY3QgPSBzcmNFbD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgPz8gbnVsbDtcblxuICAgIC8vIEN5Y2xlIHRvcCBib29rIHRvIGJvdHRvbSBvZiB0aGUgU0FNRSBzdGFjayAobmV2ZXIgc2hlbHZlcywgbmV2ZXIgaW5jcmVtZW50cyByZW1vdmVDb3VudClcbiAgICBzdGFjay5wb3AoKTtcbiAgICBzdGFjay51bnNoaWZ0KHRvcElkKTtcbiAgICB0aGlzLmxhc3RSZXZlYWxlZFN0YWNrSW5kZXggPSBzdGFja0luZGV4O1xuXG4gICAgdGhpcy5zZngucGxheUJvb2tTbGlkZSgpO1xuICAgIG5hdmlnYXRvci52aWJyYXRlPy4oNik7XG5cbiAgICB0aGlzLnJlbmRlckRlc2soKTtcblxuICAgIGlmIChrZWVwRm9jdXMpIHtcbiAgICAgIGNvbnN0IG5leHRUb3AgPSB0aGlzLmRlc2tBcmVhRWwucXVlcnlTZWxlY3RvcjxIVE1MQnV0dG9uRWxlbWVudD4oXG4gICAgICAgIGAuZGVzay1zdGFja1tkYXRhLXN0YWNrLWluZGV4PVwiJHtzdGFja0luZGV4fVwiXSAuZGVzay1ib29rLnN0YWNrLXRvcGAsXG4gICAgICApO1xuICAgICAgbmV4dFRvcD8uZm9jdXMoKTtcbiAgICB9XG5cbiAgICBpZiAoYm9vayAmJiBzcmNSZWN0KSB7XG4gICAgICB0aGlzLnNwYXduU2xpZGVVbmRlckFuaW1hdGlvbihib29rLCBzcmNSZWN0LCBkaXIpO1xuICAgIH1cblxuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgLyoqIEZsaWNrIGRlc2sgYm9vayBVUCAtPiBhbHdheXMgc25hcHMgdG8gRU5EIG9mIHNoZWxmIChuZXZlciByZWplY3RzL2F1dG8tc29ydHMpICovXG4gIHB1YmxpYyBwdXRCb29rVG9TaGVsZihib29rSWQ6IHN0cmluZywgcmVmb2N1c1N0YWNrID0gZmFsc2UpOiBib29sZWFuIHtcbiAgICBpZiAodGhpcy5waGFzZSAhPT0gJ3BsYXlpbmcnKSByZXR1cm4gZmFsc2U7XG4gICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICBpZiAodGhpcy5zaGVsZklkcy5sZW5ndGggPj0gY29uZmlnLnRvdGFsQm9va3MpIHJldHVybiBmYWxzZTtcblxuICAgIGNvbnN0IGJvb2sgPSB0aGlzLmJvb2tCeUlkLmdldChib29rSWQpO1xuICAgIGlmICghYm9vaykgcmV0dXJuIGZhbHNlO1xuXG4gICAgbGV0IHNvdXJjZVN0YWNrSWR4ID0gLTE7XG4gICAgbGV0IHNvdXJjZVNsb3RJZHggPSAtMTtcblxuICAgIGlmIChjb25maWcuc3RhY2tlZERlc2spIHtcbiAgICAgIHNvdXJjZVN0YWNrSWR4ID0gdGhpcy5kZXNrU3RhY2tzLmZpbmRJbmRleChcbiAgICAgICAgKHN0YWNrKSA9PiBzdGFjay5sZW5ndGggPiAwICYmIHN0YWNrW3N0YWNrLmxlbmd0aCAtIDFdID09PSBib29rSWQsXG4gICAgICApO1xuICAgICAgaWYgKHNvdXJjZVN0YWNrSWR4ID09PSAtMSkgcmV0dXJuIGZhbHNlO1xuICAgIH0gZWxzZSB7XG4gICAgICBzb3VyY2VTbG90SWR4ID0gdGhpcy5kZXNrU2xvdHMuaW5kZXhPZihib29rSWQpO1xuICAgICAgaWYgKHNvdXJjZVNsb3RJZHggPT09IC0xKSByZXR1cm4gZmFsc2U7XG4gICAgfVxuXG4gICAgY29uc3Qgc3JjRWwgPSB0aGlzLmRlc2tBcmVhRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oXG4gICAgICBgLmRlc2stYm9va1tkYXRhLWJvb2staWQ9XCIke2Jvb2tJZH1cIl1gLFxuICAgICk7XG4gICAgY29uc3Qgc3JjUmVjdCA9IHNyY0VsPy5nZXRCb3VuZGluZ0NsaWVudFJlY3QoKSA/PyBudWxsO1xuXG4gICAgLy8gTXV0YXRlIHN0YXRlIGltbWVkaWF0ZWx5IHNvIHJhcGlkIHR3by10aHVtYiBpbnB1dCBuZXZlciB3YWl0cyBvbiBhbmltYXRpb25cbiAgICBpZiAoY29uZmlnLnN0YWNrZWREZXNrKSB7XG4gICAgICB0aGlzLmRlc2tTdGFja3Nbc291cmNlU3RhY2tJZHhdLnBvcCgpO1xuICAgICAgdGhpcy5sYXN0UmV2ZWFsZWRTdGFja0luZGV4ID1cbiAgICAgICAgdGhpcy5kZXNrU3RhY2tzW3NvdXJjZVN0YWNrSWR4XS5sZW5ndGggPiAwID8gc291cmNlU3RhY2tJZHggOiBudWxsO1xuICAgIH0gZWxzZSB7XG4gICAgICB0aGlzLmRlc2tTbG90c1tzb3VyY2VTbG90SWR4XSA9IG51bGw7XG4gICAgfVxuICAgIHRoaXMuc2hlbGZJZHMucHVzaChib29rSWQpO1xuICAgIHRoaXMubGFzdFNuYXBCb29rSWQgPSBib29rSWQ7XG5cbiAgICB0aGlzLnNmeC5wbGF5U2hlbGZTbmFwKHRoaXMuc2hlbGZJZHMubGVuZ3RoIC0gMSk7XG4gICAgbmF2aWdhdG9yLnZpYnJhdGU/LigxMCk7XG5cbiAgICB0aGlzLnJlbmRlclNoZWxmKCk7XG4gICAgdGhpcy5yZW5kZXJEZXNrKCk7XG4gICAgdGhpcy51cGRhdGVQcm9ncmVzc0h1ZCgpO1xuXG4gICAgaWYgKHJlZm9jdXNTdGFjayAmJiBjb25maWcuc3RhY2tlZERlc2sgJiYgc291cmNlU3RhY2tJZHggIT09IC0xKSB7XG4gICAgICBjb25zdCBuZXh0VG9wID0gdGhpcy5kZXNrQXJlYUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEJ1dHRvbkVsZW1lbnQ+KFxuICAgICAgICBgLmRlc2stc3RhY2tbZGF0YS1zdGFjay1pbmRleD1cIiR7c291cmNlU3RhY2tJZHh9XCJdIC5kZXNrLWJvb2suc3RhY2stdG9wYCxcbiAgICAgICk7XG4gICAgICBuZXh0VG9wPy5mb2N1cygpO1xuICAgIH1cblxuICAgIGlmIChzcmNSZWN0KSB7XG4gICAgICBjb25zdCBkc3RFbCA9IHRoaXMuYm9va3NoZWxmQ2FzZUVsLnF1ZXJ5U2VsZWN0b3I8SFRNTEVsZW1lbnQ+KFxuICAgICAgICBgLmJvb2stc3BpbmVbZGF0YS1ib29rLWlkPVwiJHtib29rSWR9XCJdYCxcbiAgICAgICk7XG4gICAgICBpZiAoZHN0RWwpIHtcbiAgICAgICAgdGhpcy5zcGF3bk1vdmVBbmltYXRpb24oYm9vaywgc3JjUmVjdCwgZHN0RWwuZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkpO1xuICAgICAgfVxuICAgIH1cblxuICAgIHRoaXMuY2hlY2tXaW5Db25kaXRpb24oKTtcbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIC8qKiBGbGljayBzaGVsZiBib29rIERPV04gLT4gcmV0dXJucyBPTkxZIHRoYXQgYm9vayB0byBpdHMgb3JpZ2luYWwgZGVzayBzbG90IChvciB0b3Agb2Ygb3JpZ2luYWwgc3RhY2sgaW4gQ2hhb3MpICovXG4gIHB1YmxpYyByZW1vdmVCb29rRnJvbVNoZWxmKGJvb2tJZDogc3RyaW5nKTogYm9vbGVhbiB7XG4gICAgaWYgKHRoaXMucGhhc2UgIT09ICdwbGF5aW5nJykgcmV0dXJuIGZhbHNlO1xuICAgIGNvbnN0IHNoZWxmSWR4ID0gdGhpcy5zaGVsZklkcy5pbmRleE9mKGJvb2tJZCk7XG4gICAgaWYgKHNoZWxmSWR4ID09PSAtMSkgcmV0dXJuIGZhbHNlO1xuXG4gICAgY29uc3QgYm9vayA9IHRoaXMuYm9va0J5SWQuZ2V0KGJvb2tJZCk7XG4gICAgY29uc3QgaG9tZVNsb3QgPSB0aGlzLmhvbWVTbG90QnlCb29rSWQuZ2V0KGJvb2tJZCk7XG4gICAgaWYgKCFib29rIHx8IGhvbWVTbG90ID09PSB1bmRlZmluZWQpIHJldHVybiBmYWxzZTtcblxuICAgIGNvbnN0IHNyY0VsID0gdGhpcy5ib29rc2hlbGZDYXNlRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oXG4gICAgICBgLmJvb2stc3BpbmVbZGF0YS1ib29rLWlkPVwiJHtib29rSWR9XCJdYCxcbiAgICApO1xuICAgIGNvbnN0IHNyY1JlY3QgPSBzcmNFbD8uZ2V0Qm91bmRpbmdDbGllbnRSZWN0KCkgPz8gbnVsbDtcblxuICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgdGhpcy5zaGVsZklkcy5zcGxpY2Uoc2hlbGZJZHgsIDEpO1xuICAgIGlmIChjb25maWcuc3RhY2tlZERlc2spIHtcbiAgICAgIHRoaXMuZGVza1N0YWNrc1tob21lU2xvdF0ucHVzaChib29rSWQpO1xuICAgICAgdGhpcy5sYXN0UmV2ZWFsZWRTdGFja0luZGV4ID0gaG9tZVNsb3Q7XG4gICAgfSBlbHNlIHtcbiAgICAgIHRoaXMuZGVza1Nsb3RzW2hvbWVTbG90XSA9IGJvb2tJZDtcbiAgICB9XG4gICAgdGhpcy5yZW1vdmVDb3VudCArPSAxO1xuICAgIHRoaXMubGFzdFNuYXBCb29rSWQgPSBudWxsO1xuXG4gICAgdGhpcy5zZngucGxheUJvb2tQdWxsKCk7XG4gICAgbmF2aWdhdG9yLnZpYnJhdGU/Lig4KTtcblxuICAgIHRoaXMucmVuZGVyU2hlbGYoKTtcbiAgICB0aGlzLnJlbmRlckRlc2soKTtcbiAgICB0aGlzLnVwZGF0ZVByb2dyZXNzSHVkKCk7XG5cbiAgICBpZiAoc3JjUmVjdCkge1xuICAgICAgY29uc3QgZHN0RWwgPSB0aGlzLmRlc2tBcmVhRWwucXVlcnlTZWxlY3RvcjxIVE1MRWxlbWVudD4oXG4gICAgICAgIGAuZGVzay1ib29rW2RhdGEtYm9vay1pZD1cIiR7Ym9va0lkfVwiXWAsXG4gICAgICApO1xuICAgICAgaWYgKGRzdEVsKSB7XG4gICAgICAgIHRoaXMuc3Bhd25Nb3ZlQW5pbWF0aW9uKGJvb2ssIHNyY1JlY3QsIGRzdEVsLmdldEJvdW5kaW5nQ2xpZW50UmVjdCgpKTtcbiAgICAgIH1cbiAgICB9XG5cbiAgICByZXR1cm4gdHJ1ZTtcbiAgfVxuXG4gIHByaXZhdGUgaXNTb2x2ZWQoKTogYm9vbGVhbiB7XG4gICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICBpZiAodGhpcy5zaGVsZklkcy5sZW5ndGggIT09IGNvbmZpZy50b3RhbEJvb2tzKSByZXR1cm4gZmFsc2U7XG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb25maWcudG90YWxCb29rczsgaSsrKSB7XG4gICAgICBpZiAodGhpcy5zaGVsZklkc1tpXSAhPT0gY29uZmlnLmJvb2tzW2ldLmlkKSByZXR1cm4gZmFsc2U7XG4gICAgfVxuICAgIHJldHVybiB0cnVlO1xuICB9XG5cbiAgcHJpdmF0ZSBjaGVja1dpbkNvbmRpdGlvbigpOiB2b2lkIHtcbiAgICBpZiAoIXRoaXMuaXNTb2x2ZWQoKSkgcmV0dXJuO1xuXG4gICAgdGhpcy5waGFzZSA9ICdyZXN1bHQnO1xuICAgIHRoaXMuY2xlYXJBbGxQb2ludGVycygpO1xuICAgIHRoaXMuaGlkZUNhbGxvdXQoKTtcbiAgICB0aGlzLmh1ZFRpbWVFbC50ZXh0Q29udGVudCA9IGZvcm1hdFRpbWUodGhpcy5lbGFwc2VkTXMpO1xuICAgIHRoaXMuc2Z4LnBsYXlDbGVhcigpO1xuICAgIG5hdmlnYXRvci52aWJyYXRlPy4oWzIwLCA0MCwgMzBdKTtcblxuICAgIGNvbnN0IGNvbmZpZyA9IHRoaXMuZ2V0Q29uZmlnKCk7XG4gICAgdGhpcy5haVNwZWVjaEVsLnRleHRDb250ZW50ID0gJ1x1MzAwQ1x1NUI4Q1x1NzRBN1x1MzA2N1x1MzA1OVx1RkYwMSBcdTMwNERcdTMwOENcdTMwNDRcdTMwNkJcdTYzQzNcdTMwNDRcdTMwN0VcdTMwNTdcdTMwNUZcdTMwNkRcdUZGMDFcdTMwMEQnO1xuXG4gICAgLy8gUGVyc2lzdCBwZXJzb25hbCBiZXN0ICYgZGlzcGxheSByZXN1bHQgbW9kYWxcbiAgICBjb25zdCBmaW5hbE1zID0gdGhpcy5lbGFwc2VkTXM7XG4gICAgY29uc3QgcmVtb3ZlcyA9IHRoaXMucmVtb3ZlQ291bnQ7XG5cbiAgICB2b2lkIHNhdmVCZXN0VGltZSh0aGlzLmJlc3RzLCBjb25maWcuaWQsIGZpbmFsTXMpLnRoZW4oKHsgYmVzdHMsIGlzTmV3UmVjb3JkIH0pID0+IHtcbiAgICAgIHRoaXMuYmVzdHMgPSBiZXN0cztcbiAgICAgIGNvbnN0IGJlc3RGb3JEaWZmID0gdGhpcy5iZXN0c1tjb25maWcuaWRdO1xuXG4gICAgICB0aGlzLnJlc3VsdEtpY2tlckVsLnRleHRDb250ZW50ID0gYCR7Y29uZmlnLm5hbWV9IFx1MzBBRlx1MzBFQVx1MzBBMmA7XG4gICAgICB0aGlzLnJlc3VsdEFpUG9ydHJhaXRFbC5jbGFzc05hbWUgPSBgYWktc3ByaXRlIHJlc3VsdC1haS1wb3J0cmFpdCAke1xuICAgICAgICBpc05ld1JlY29yZCA/ICdhaS1jZWxsLTAtMicgOiAnYWktY2VsbC0wLTEnXG4gICAgICB9YDtcbiAgICAgIHRoaXMucmVzdWx0QWlGcmFtZUVsLmNsYXNzTGlzdC50b2dnbGUoJ2lzLXJlY29yZCcsIGlzTmV3UmVjb3JkKTtcbiAgICAgIHRoaXMucmVzdWx0VGltZUVsLnRleHRDb250ZW50ID0gYCR7Zm9ybWF0VGltZShmaW5hbE1zKX1cdTc5RDJgO1xuICAgICAgdGhpcy5yZXN1bHROZXdCYWRnZUVsLmNsYXNzTGlzdC50b2dnbGUoJ2hpZGRlbicsICFpc05ld1JlY29yZCk7XG4gICAgICB0aGlzLnJlc3VsdFJlbW92ZXNFbC50ZXh0Q29udGVudCA9IGAke3JlbW92ZXN9XHU1NkRFYDtcbiAgICAgIHRoaXMucmVzdWx0QmVzdEVsLnRleHRDb250ZW50ID0gYCR7Zm9ybWF0VGltZShiZXN0Rm9yRGlmZil9XHU3OUQyYDtcbiAgICAgIHRoaXMucmVzdWx0QWlDb21tZW50RWwudGV4dENvbnRlbnQgPSBnZXRBaVJlc3VsdENvbW1lbnQoXG4gICAgICAgIGNvbmZpZyxcbiAgICAgICAgZmluYWxNcyxcbiAgICAgICAgcmVtb3ZlcyxcbiAgICAgICAgaXNOZXdSZWNvcmQsXG4gICAgICApO1xuICAgICAgdGhpcy5yZXN1bHRCYWNrZHJvcEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICAgICAgdGhpcy5yZXRyeUJ0bi5mb2N1cygpO1xuICAgIH0pO1xuICB9XG5cbiAgcHJpdmF0ZSByZW5kZXJTaGVsZigpOiB2b2lkIHtcbiAgICBjb25zdCBjb25maWcgPSB0aGlzLmdldENvbmZpZygpO1xuXG4gICAgZm9yIChsZXQgdGllciA9IDA7IHRpZXIgPCAyOyB0aWVyKyspIHtcbiAgICAgIGNvbnN0IHRpZXJFbCA9IHRoaXMudGllckVsc1t0aWVyXTtcbiAgICAgIHRpZXJFbC5pbm5lckhUTUwgPSAnJztcblxuICAgICAgaWYgKHRpZXIgPT09IDEgJiYgIWNvbmZpZy51c2VMb3dlclRpZXIpIHtcbiAgICAgICAgdGllckVsLmNsYXNzTGlzdC5hZGQoJ3RpZXItZGlzYWJsZWQnKTtcbiAgICAgICAgY29uc3Qgbm90ZSA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2RpdicpO1xuICAgICAgICBub3RlLmNsYXNzTmFtZSA9ICd0aWVyLWRpc2FibGVkLW5vdGUnO1xuICAgICAgICBub3RlLnRleHRDb250ZW50ID0gJ1x1NTIxRFx1N0QxQVx1MzA2Rlx1NEUwQVx1NkJCNVx1MzA2RVx1MzA3Rlx1RkYwODEwXHU1MThBXHVGRjA5JztcbiAgICAgICAgdGllckVsLmFwcGVuZENoaWxkKG5vdGUpO1xuICAgICAgICBjb250aW51ZTtcbiAgICAgIH1cblxuICAgICAgdGllckVsLmNsYXNzTGlzdC5yZW1vdmUoJ3RpZXItZGlzYWJsZWQnKTtcbiAgICAgIGNvbnN0IHRhZyA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ3NwYW4nKTtcbiAgICAgIHRhZy5jbGFzc05hbWUgPSAndGllci10YWcnO1xuICAgICAgdGFnLnRleHRDb250ZW50ID0gdGllciA9PT0gMCA/ICdcdTRFMEFcdTZCQjUnIDogJ1x1NEUwQlx1NkJCNSc7XG4gICAgICB0aWVyRWwuYXBwZW5kQ2hpbGQodGFnKTtcblxuICAgICAgZm9yIChsZXQgY29sID0gMDsgY29sIDwgMTA7IGNvbCsrKSB7XG4gICAgICAgIGNvbnN0IHNoZWxmSWR4ID0gdGllciAqIDEwICsgY29sO1xuICAgICAgICBjb25zdCBzbG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIHNsb3QuY2xhc3NOYW1lID0gJ3NoZWxmLXNsb3QnO1xuXG4gICAgICAgIGNvbnN0IGJvb2tJZCA9IHRoaXMuc2hlbGZJZHNbc2hlbGZJZHhdO1xuICAgICAgICBpZiAoYm9va0lkKSB7XG4gICAgICAgICAgY29uc3QgYm9vayA9IHRoaXMuYm9va0J5SWQuZ2V0KGJvb2tJZCk7XG4gICAgICAgICAgaWYgKGJvb2spIHtcbiAgICAgICAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgICAgIGJ0bi5jbGFzc05hbWUgPSBgYm9vay1zcGluZSBib29rLWNvbG9yLSR7Ym9vay5jb2xvcn0ke1xuICAgICAgICAgICAgICBib29rSWQgPT09IHRoaXMubGFzdFNuYXBCb29rSWQgPyAnIHNuYXAtaW4nIDogJydcbiAgICAgICAgICAgIH1gO1xuICAgICAgICAgICAgYnRuLmRhdGFzZXQuYm9va0lkID0gYm9vay5pZDtcbiAgICAgICAgICAgIGJ0bi5kYXRhc2V0LnNoZWxmSW5kZXggPSBTdHJpbmcoc2hlbGZJZHgpO1xuICAgICAgICAgICAgY29uc3QgdGllck5hbWUgPSB0aWVyID09PSAwID8gJ1x1NEUwQVx1NkJCNScgOiAnXHU0RTBCXHU2QkI1JztcbiAgICAgICAgICAgIGNvbnN0IGNvbG9yRGVzYyA9IGJvb2suc3ltYm9sXG4gICAgICAgICAgICAgID8gYCR7Ym9vay5jb2xvck5hbWVKYX0gJHtib29rLnN5bWJvbE5hbWVKYX0gYFxuICAgICAgICAgICAgICA6ICcnO1xuICAgICAgICAgICAgYnRuLnNldEF0dHJpYnV0ZShcbiAgICAgICAgICAgICAgJ2FyaWEtbGFiZWwnLFxuICAgICAgICAgICAgICBgJHtjb2xvckRlc2N9JHtib29rLmxhYmVsfVx1RkYwOFx1NjhEQVx1MzA2RSR7dGllck5hbWV9JHtjb2wgKyAxfVx1NzU2QVx1NzZFRVx1MzBGQlx1NEUwQlx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1MzA3RVx1MzA1Rlx1MzA2RkVudGVyXHUzMDY3XHU2NzNBXHUzMDc4XHU2MjNCXHUzMDU5XHVGRjA5YCxcbiAgICAgICAgICAgICk7XG5cbiAgICAgICAgICAgIGNvbnN0IHN5bUh0bWwgPSBib29rLnN5bWJvbFxuICAgICAgICAgICAgICA/IGA8c3BhbiBjbGFzcz1cInNwaW5lLXN5bVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPiR7Ym9vay5zeW1ib2x9PC9zcGFuPmBcbiAgICAgICAgICAgICAgOiBgPHNwYW4gY2xhc3M9XCJzcGluZS1zeW1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L3NwYW4+YDtcbiAgICAgICAgICAgIGNvbnN0IHR3b0RpZ2l0Q2xhc3MgPSBib29rLmxhYmVsLmxlbmd0aCA+PSAyID8gJyB0d28tZGlnaXQnIDogJyc7XG4gICAgICAgICAgICBidG4uaW5uZXJIVE1MID0gYCR7c3ltSHRtbH08c3BhbiBjbGFzcz1cInNwaW5lLWxhYmVsJHt0d29EaWdpdENsYXNzfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPiR7Ym9vay5sYWJlbH08L3NwYW4+YDtcbiAgICAgICAgICAgIHNsb3QuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0gZWxzZSB7XG4gICAgICAgICAgY29uc3QgZ3VpZGUgPSBkb2N1bWVudC5jcmVhdGVFbGVtZW50KCdzcGFuJyk7XG4gICAgICAgICAgZ3VpZGUuY2xhc3NOYW1lID0gJ3NoZWxmLXNsb3QtZ3VpZGUnO1xuICAgICAgICAgIGd1aWRlLnRleHRDb250ZW50ID0gU3RyaW5nKHNoZWxmSWR4ICsgMSk7XG4gICAgICAgICAgc2xvdC5hcHBlbmRDaGlsZChndWlkZSk7XG4gICAgICAgIH1cblxuICAgICAgICB0aWVyRWwuYXBwZW5kQ2hpbGQoc2xvdCk7XG4gICAgICB9XG4gICAgfVxuICAgIHRoaXMubGFzdFNuYXBCb29rSWQgPSBudWxsO1xuICB9XG5cbiAgcHJpdmF0ZSBnZXRTdGFja0NhcmRPZmZzZXRzKHN0YWNrTGVuOiBudW1iZXIsIGlkeDogbnVtYmVyKTogeyB0b3BQY3Q6IG51bWJlcjsgbGVmdFBjdDogbnVtYmVyIH0ge1xuICAgIGlmIChzdGFja0xlbiA+PSAzKSB7XG4gICAgICByZXR1cm4geyB0b3BQY3Q6IGlkeCAqIDE4LCBsZWZ0UGN0OiBpZHggKiA3IH07XG4gICAgfVxuICAgIGlmIChzdGFja0xlbiA9PT0gMikge1xuICAgICAgcmV0dXJuIHsgdG9wUGN0OiA4ICsgaWR4ICogMjAsIGxlZnRQY3Q6IDQgKyBpZHggKiA4IH07XG4gICAgfVxuICAgIHJldHVybiB7IHRvcFBjdDogMTgsIGxlZnRQY3Q6IDggfTtcbiAgfVxuXG4gIHByaXZhdGUgcmVuZGVyRGVzaygpOiB2b2lkIHtcbiAgICBjb25zdCBjb25maWcgPSB0aGlzLmdldENvbmZpZygpO1xuICAgIHRoaXMuZGVza0FyZWFFbC5pbm5lckhUTUwgPSAnJztcblxuICAgIGlmIChjb25maWcuc3RhY2tlZERlc2spIHtcbiAgICAgIGZvciAobGV0IHN0YWNrSWR4ID0gMDsgc3RhY2tJZHggPCBDSEFPU19TVEFDS19DT1VOVDsgc3RhY2tJZHgrKykge1xuICAgICAgICBjb25zdCBzdGFja0VsID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgIHN0YWNrRWwuY2xhc3NOYW1lID0gJ2Rlc2stc3RhY2snO1xuICAgICAgICBzdGFja0VsLmRhdGFzZXQuc3RhY2tJbmRleCA9IFN0cmluZyhzdGFja0lkeCk7XG5cbiAgICAgICAgY29uc3QgcGlsZSA9IHRoaXMuZGVza1N0YWNrc1tzdGFja0lkeF0gPz8gW107XG4gICAgICAgIGNvbnN0IGxlbiA9IHBpbGUubGVuZ3RoO1xuXG4gICAgICAgIHBpbGUuZm9yRWFjaCgoYm9va0lkLCBpZHgpID0+IHtcbiAgICAgICAgICBjb25zdCBib29rID0gdGhpcy5ib29rQnlJZC5nZXQoYm9va0lkKTtcbiAgICAgICAgICBpZiAoIWJvb2spIHJldHVybjtcbiAgICAgICAgICBjb25zdCBpc1RvcCA9IGlkeCA9PT0gbGVuIC0gMTtcbiAgICAgICAgICBjb25zdCB7IHRvcFBjdCwgbGVmdFBjdCB9ID0gdGhpcy5nZXRTdGFja0NhcmRPZmZzZXRzKGxlbiwgaWR4KTtcblxuICAgICAgICAgIGlmICghaXNUb3ApIHtcbiAgICAgICAgICAgIGNvbnN0IHVuZGVyID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICAgICAgICB1bmRlci5jbGFzc05hbWUgPSBgc3RhY2stYm9vay11bmRlciBib29rLWNvbG9yLSR7Ym9vay5jb2xvcn1gO1xuICAgICAgICAgICAgdW5kZXIuZGF0YXNldC5ib29rSWQgPSBib29rLmlkO1xuICAgICAgICAgICAgdW5kZXIuc2V0QXR0cmlidXRlKCdhcmlhLWhpZGRlbicsICd0cnVlJyk7XG4gICAgICAgICAgICB1bmRlci5zdHlsZS50b3AgPSBgJHt0b3BQY3R9JWA7XG4gICAgICAgICAgICB1bmRlci5zdHlsZS5sZWZ0ID0gYCR7bGVmdFBjdH0lYDtcbiAgICAgICAgICAgIHVuZGVyLnN0eWxlLnpJbmRleCA9IFN0cmluZyhpZHggKyAxKTtcbiAgICAgICAgICAgIGlmICh0aGlzLmRlc2tIaWRkZW5VbnRpbENyYXNoTGFuZHMpIHtcbiAgICAgICAgICAgICAgdW5kZXIuc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgY29uc3Qgc3ltSHRtbCA9IGJvb2suc3ltYm9sXG4gICAgICAgICAgICAgID8gYDxzcGFuIGNsYXNzPVwic3RhY2stcGVlay1zeW1cIj4ke2Jvb2suc3ltYm9sfTwvc3Bhbj5gXG4gICAgICAgICAgICAgIDogJyc7XG4gICAgICAgICAgICB1bmRlci5pbm5lckhUTUwgPSBgPHNwYW4gY2xhc3M9XCJzdGFjay1wZWVrLXRhZ1wiPiR7c3ltSHRtbH08c3Bhbj4ke2Jvb2subGFiZWx9PC9zcGFuPjwvc3Bhbj5gO1xuICAgICAgICAgICAgc3RhY2tFbC5hcHBlbmRDaGlsZCh1bmRlcik7XG4gICAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgICAgICAgYnRuLnR5cGUgPSAnYnV0dG9uJztcbiAgICAgICAgICAgIGNvbnN0IHJldmVhbENsYXNzID1cbiAgICAgICAgICAgICAgdGhpcy5sYXN0UmV2ZWFsZWRTdGFja0luZGV4ID09PSBzdGFja0lkeCA/ICcgc3RhY2stcmV2ZWFsJyA6ICcnO1xuICAgICAgICAgICAgYnRuLmNsYXNzTmFtZSA9IGBkZXNrLWJvb2sgc3RhY2stdG9wIGJvb2stY29sb3ItJHtib29rLmNvbG9yfSR7cmV2ZWFsQ2xhc3N9YDtcbiAgICAgICAgICAgIGJ0bi5kYXRhc2V0LmJvb2tJZCA9IGJvb2suaWQ7XG4gICAgICAgICAgICBidG4uZGF0YXNldC5zdGFja0luZGV4ID0gU3RyaW5nKHN0YWNrSWR4KTtcbiAgICAgICAgICAgIGJ0bi5zdHlsZS50b3AgPSBgJHt0b3BQY3R9JWA7XG4gICAgICAgICAgICBidG4uc3R5bGUubGVmdCA9IGAke2xlZnRQY3R9JWA7XG4gICAgICAgICAgICBidG4uc3R5bGUuekluZGV4ID0gU3RyaW5nKGlkeCArIDEpO1xuICAgICAgICAgICAgaWYgKHRoaXMuZGVza0hpZGRlblVudGlsQ3Jhc2hMYW5kcykge1xuICAgICAgICAgICAgICBidG4uc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICAgICAgICAgIH1cblxuICAgICAgICAgICAgY29uc3QgY29sb3JEZXNjID0gYm9vay5zeW1ib2xcbiAgICAgICAgICAgICAgPyBgJHtib29rLmNvbG9yTmFtZUphfSAke2Jvb2suc3ltYm9sTmFtZUphfSBgXG4gICAgICAgICAgICAgIDogJyc7XG4gICAgICAgICAgICBjb25zdCBzdGFja0hpbnQgPVxuICAgICAgICAgICAgICBsZW4gPj0gMlxuICAgICAgICAgICAgICAgID8gYFx1NUM3MSR7c3RhY2tJZHggKyAxfVx1MzA2RVx1NEUwMFx1NzU2QVx1NEUwQVx1MzBGQlx1NTE2OCR7bGVufVx1NTE4QVx1MzBGQlx1NURFNlx1NTNGM1x1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1MzA3RVx1MzA1Rlx1MzA2Rlx1NURFNlx1NTNGM1x1MzBBRFx1MzBGQ1x1MzA2N1x1MzA2OVx1MzA0Qlx1MzA1OVx1MzBGQlx1NEUwQVx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1MzA3RVx1MzA1Rlx1MzA2RkVudGVyXHUzMDY3XHU2OERBXHUzMDc4YFxuICAgICAgICAgICAgICAgIDogYFx1NUM3MSR7c3RhY2tJZHggKyAxfVx1MzA2RVx1NkI4Qlx1MzA4QTFcdTUxOEFcdTMwRkJcdTRFMEFcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdTMwN0VcdTMwNUZcdTMwNkZFbnRlclx1MzA2N1x1NjhEQVx1MzA3OGA7XG4gICAgICAgICAgICBidG4uc2V0QXR0cmlidXRlKCdhcmlhLWxhYmVsJywgYCR7Y29sb3JEZXNjfSR7Ym9vay5sYWJlbH1cdUZGMDgke3N0YWNrSGludH1cdUZGMDlgKTtcblxuICAgICAgICAgICAgY29uc3Qgc3ltSHRtbCA9IGJvb2suc3ltYm9sXG4gICAgICAgICAgICAgID8gYDxzcGFuIGNsYXNzPVwiZGVzay1zeW1cIiBhcmlhLWhpZGRlbj1cInRydWVcIj4ke2Jvb2suc3ltYm9sfTwvc3Bhbj5gXG4gICAgICAgICAgICAgIDogJyc7XG4gICAgICAgICAgICBjb25zdCB0d29EaWdpdENsYXNzID0gYm9vay5sYWJlbC5sZW5ndGggPj0gMiA/ICcgdHdvLWRpZ2l0JyA6ICcnO1xuICAgICAgICAgICAgYnRuLmlubmVySFRNTCA9IGAke3N5bUh0bWx9PHNwYW4gY2xhc3M9XCJkZXNrLWxhYmVsJHt0d29EaWdpdENsYXNzfVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPiR7Ym9vay5sYWJlbH08L3NwYW4+YDtcbiAgICAgICAgICAgIHN0YWNrRWwuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICAgICAgICB9XG4gICAgICAgIH0pO1xuXG4gICAgICAgIHRoaXMuZGVza0FyZWFFbC5hcHBlbmRDaGlsZChzdGFja0VsKTtcbiAgICAgIH1cbiAgICAgIHRoaXMubGFzdFJldmVhbGVkU3RhY2tJbmRleCA9IG51bGw7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgZm9yIChsZXQgaSA9IDA7IGkgPCBjb25maWcudG90YWxCb29rczsgaSsrKSB7XG4gICAgICBjb25zdCBzbG90ID0gZG9jdW1lbnQuY3JlYXRlRWxlbWVudCgnZGl2Jyk7XG4gICAgICBzbG90LmNsYXNzTmFtZSA9ICdkZXNrLXNsb3QnO1xuICAgICAgc2xvdC5kYXRhc2V0LnNsb3RJbmRleCA9IFN0cmluZyhpKTtcblxuICAgICAgY29uc3QgYm9va0lkID0gdGhpcy5kZXNrU2xvdHNbaV07XG4gICAgICBpZiAoYm9va0lkKSB7XG4gICAgICAgIGNvbnN0IGJvb2sgPSB0aGlzLmJvb2tCeUlkLmdldChib29rSWQpO1xuICAgICAgICBpZiAoYm9vaykge1xuICAgICAgICAgIGNvbnN0IGJ0biA9IGRvY3VtZW50LmNyZWF0ZUVsZW1lbnQoJ2J1dHRvbicpO1xuICAgICAgICAgIGJ0bi50eXBlID0gJ2J1dHRvbic7XG4gICAgICAgICAgYnRuLmNsYXNzTmFtZSA9IGBkZXNrLWJvb2sgYm9vay1jb2xvci0ke2Jvb2suY29sb3J9YDtcbiAgICAgICAgICBidG4uZGF0YXNldC5ib29rSWQgPSBib29rLmlkO1xuICAgICAgICAgIGJ0bi5kYXRhc2V0LnNsb3RJbmRleCA9IFN0cmluZyhpKTtcbiAgICAgICAgICBpZiAodGhpcy5kZXNrSGlkZGVuVW50aWxDcmFzaExhbmRzKSB7XG4gICAgICAgICAgICBidG4uc3R5bGUub3BhY2l0eSA9ICcwJztcbiAgICAgICAgICB9XG5cbiAgICAgICAgICBjb25zdCByb3cgPSBNYXRoLmZsb29yKGkgLyA1KSArIDE7XG4gICAgICAgICAgY29uc3QgY29sID0gKGkgJSA1KSArIDE7XG4gICAgICAgICAgY29uc3QgY29sb3JEZXNjID0gYm9vay5zeW1ib2xcbiAgICAgICAgICAgID8gYCR7Ym9vay5jb2xvck5hbWVKYX0gJHtib29rLnN5bWJvbE5hbWVKYX0gYFxuICAgICAgICAgICAgOiAnJztcbiAgICAgICAgICBidG4uc2V0QXR0cmlidXRlKFxuICAgICAgICAgICAgJ2FyaWEtbGFiZWwnLFxuICAgICAgICAgICAgYCR7Y29sb3JEZXNjfSR7Ym9vay5sYWJlbH1cdUZGMDhcdTY3M0FcdTMwNkUke3Jvd31cdTg4NEMke2NvbH1cdTUyMTdcdTMwRkJcdTRFMEFcdTMwRDVcdTMwRUFcdTMwQzNcdTMwQUZcdTMwN0VcdTMwNUZcdTMwNkZFbnRlclx1MzA2N1x1NjhEQVx1MzA3OFx1RkYwOWAsXG4gICAgICAgICAgKTtcblxuICAgICAgICAgIGNvbnN0IHN5bUh0bWwgPSBib29rLnN5bWJvbFxuICAgICAgICAgICAgPyBgPHNwYW4gY2xhc3M9XCJkZXNrLXN5bVwiIGFyaWEtaGlkZGVuPVwidHJ1ZVwiPiR7Ym9vay5zeW1ib2x9PC9zcGFuPmBcbiAgICAgICAgICAgIDogJyc7XG4gICAgICAgICAgY29uc3QgdHdvRGlnaXRDbGFzcyA9IGJvb2subGFiZWwubGVuZ3RoID49IDIgPyAnIHR3by1kaWdpdCcgOiAnJztcbiAgICAgICAgICBidG4uaW5uZXJIVE1MID0gYCR7c3ltSHRtbH08c3BhbiBjbGFzcz1cImRlc2stbGFiZWwke3R3b0RpZ2l0Q2xhc3N9XCIgYXJpYS1oaWRkZW49XCJ0cnVlXCI+JHtib29rLmxhYmVsfTwvc3Bhbj5gO1xuICAgICAgICAgIHNsb3QuYXBwZW5kQ2hpbGQoYnRuKTtcbiAgICAgICAgfVxuICAgICAgfVxuXG4gICAgICB0aGlzLmRlc2tBcmVhRWwuYXBwZW5kQ2hpbGQoc2xvdCk7XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSByZXZlYWxEZXNrQm9va3MoKTogdm9pZCB7XG4gICAgaWYgKCF0aGlzLmRlc2tIaWRkZW5VbnRpbENyYXNoTGFuZHMpIHJldHVybjtcbiAgICB0aGlzLmRlc2tIaWRkZW5VbnRpbENyYXNoTGFuZHMgPSBmYWxzZTtcbiAgICBjb25zdCBjYXJkcyA9IHRoaXMuZGVza0FyZWFFbC5xdWVyeVNlbGVjdG9yQWxsPEhUTUxFbGVtZW50PihcbiAgICAgICcuZGVzay1ib29rLCAuc3RhY2stYm9vay11bmRlcicsXG4gICAgKTtcbiAgICBjYXJkcy5mb3JFYWNoKChiKSA9PiB7XG4gICAgICBiLnN0eWxlLnRyYW5zaXRpb24gPSAnb3BhY2l0eSAwLjE0cyBlYXNlJztcbiAgICAgIGIuc3R5bGUub3BhY2l0eSA9ICcxJztcbiAgICB9KTtcbiAgfVxuXG4gIHByaXZhdGUgdXBkYXRlUHJvZ3Jlc3NIdWQoKTogdm9pZCB7XG4gICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICB0aGlzLmh1ZFByb2dyZXNzRWwudGV4dENvbnRlbnQgPSBgJHt0aGlzLnNoZWxmSWRzLmxlbmd0aH0vJHtjb25maWcudG90YWxCb29rc31gO1xuICB9XG5cbiAgcHJpdmF0ZSBzaG93Q2FsbG91dChodG1sOiBzdHJpbmcpOiB2b2lkIHtcbiAgICB0aGlzLmNlbnRlckNhbGxvdXRFbC5pbm5lckhUTUwgPSBodG1sO1xuICAgIHRoaXMuY2VudGVyQ2FsbG91dEVsLmNsYXNzTGlzdC5yZW1vdmUoJ2hpZGRlbicpO1xuICB9XG5cbiAgcHJpdmF0ZSBoaWRlQ2FsbG91dCgpOiB2b2lkIHtcbiAgICB0aGlzLmNlbnRlckNhbGxvdXRFbC5pbm5lckhUTUwgPSAnJztcbiAgICB0aGlzLmNlbnRlckNhbGxvdXRFbC5jbGFzc0xpc3QuYWRkKCdoaWRkZW4nKTtcbiAgfVxuXG4gIHByaXZhdGUgb25BbmltYXRpb25GcmFtZSA9IChub3c6IG51bWJlcik6IHZvaWQgPT4ge1xuICAgIGNvbnN0IHJhd0R0ID0gbm93IC0gdGhpcy5sYXN0RnJhbWVUaW1lO1xuICAgIHRoaXMubGFzdEZyYW1lVGltZSA9IG5vdztcbiAgICBpZiAoIXRoaXMucGF1c2VkKSB7XG4gICAgICBjb25zdCBkdCA9IE1hdGgubWluKE1hdGgubWF4KHJhd0R0LCAwKSwgMTAwKTtcbiAgICAgIHRoaXMuc3RlcE1zKGR0KTtcbiAgICB9XG4gICAgdGhpcy5yYWZJZCA9IHJlcXVlc3RBbmltYXRpb25GcmFtZSh0aGlzLm9uQW5pbWF0aW9uRnJhbWUpO1xuICB9O1xuXG4gIHByaXZhdGUgc3RlcE1zKGR0TXM6IG51bWJlcik6IHZvaWQge1xuICAgIGlmIChkdE1zIDw9IDApIHJldHVybjtcblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnaW50cm9fdGlkeScpIHtcbiAgICAgIHRoaXMucGhhc2VFbGFwc2VkTXMgKz0gZHRNcztcbiAgICAgIGlmICh0aGlzLnBoYXNlRWxhcHNlZE1zID49IElOVFJPX1RJRFlfTVMpIHtcbiAgICAgICAgdGhpcy50cmlnZ2VyQ3Jhc2hTZXF1ZW5jZSgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnaW50cm9fY3Jhc2gnKSB7XG4gICAgICB0aGlzLnBoYXNlRWxhcHNlZE1zICs9IGR0TXM7XG4gICAgICBpZiAodGhpcy5waGFzZUVsYXBzZWRNcyA+PSA0NjAgJiYgdGhpcy5kZXNrSGlkZGVuVW50aWxDcmFzaExhbmRzKSB7XG4gICAgICAgIHRoaXMucmV2ZWFsRGVza0Jvb2tzKCk7XG4gICAgICB9XG4gICAgICBpZiAodGhpcy5waGFzZUVsYXBzZWRNcyA+PSBJTlRST19DUkFTSF9NUykge1xuICAgICAgICB0aGlzLnJldmVhbERlc2tCb29rcygpO1xuICAgICAgICB0aGlzLnBoYXNlID0gJ2NvdW50ZG93bic7XG4gICAgICAgIHRoaXMucGhhc2VFbGFwc2VkTXMgPSAwO1xuICAgICAgICB0aGlzLmxhc3RDb3VudGRvd25TaG93biA9IG51bGw7XG4gICAgICAgIHRoaXMuYWlTcGVlY2hFbC50ZXh0Q29udGVudCA9ICdcdTMwMENcdTc2RUVcdTZBMTlcdTMwNkVcdTk4MDZcdTc1NkFcdTMwNjlcdTMwNEFcdTMwOEFcdTMwNkJcdTMwMDFcdTMwNEFcdTk4NThcdTMwNDRcdTMwNTdcdTMwN0VcdTMwNTlcdUZGMDFcdTMwMEQnO1xuICAgICAgICB0aGlzLnVwZGF0ZUNvdW50ZG93blZpc3VhbCgpO1xuICAgICAgfVxuICAgICAgcmV0dXJuO1xuICAgIH1cblxuICAgIGlmICh0aGlzLnBoYXNlID09PSAnY291bnRkb3duJykge1xuICAgICAgdGhpcy5waGFzZUVsYXBzZWRNcyArPSBkdE1zO1xuICAgICAgaWYgKHRoaXMucGhhc2VFbGFwc2VkTXMgPj0gQ09VTlRET1dOX1RPVEFMX01TKSB7XG4gICAgICAgIGNvbnN0IG92ZXJmbG93ID0gdGhpcy5waGFzZUVsYXBzZWRNcyAtIENPVU5URE9XTl9UT1RBTF9NUztcbiAgICAgICAgdGhpcy5waGFzZSA9ICdwbGF5aW5nJztcbiAgICAgICAgdGhpcy5waGFzZUVsYXBzZWRNcyA9IDA7XG4gICAgICAgIHRoaXMuZWxhcHNlZE1zID0gb3ZlcmZsb3c7XG4gICAgICAgIHRoaXMuZ29CYW5uZXJSZW1haW5pbmdNcyA9IDQ2MDtcbiAgICAgICAgdGhpcy5zZngucGxheUNvdW50ZG93bigwKTtcbiAgICAgICAgdGhpcy5zaG93Q2FsbG91dChcbiAgICAgICAgICAnPGRpdiBjbGFzcz1cImNvdW50ZG93bi1jYWxsb3V0XCI+PGRpdiBjbGFzcz1cImFpLXNwcml0ZSBjb3VudGRvd24tYWkgYWktY2VsbC0yLTJcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L2Rpdj48ZGl2IGNsYXNzPVwiY291bnRkb3duLXRleHQgaXMtZ29cIj5HTyE8L2Rpdj48L2Rpdj4nLFxuICAgICAgICApO1xuICAgICAgICBjb25zdCBjb25maWcgPSB0aGlzLmdldENvbmZpZygpO1xuICAgICAgICBpZiAoY29uZmlnLnN0YWNrZWREZXNrKSB7XG4gICAgICAgICAgdGhpcy5haVNwZWVjaEVsLnRleHRDb250ZW50ID0gdGhpcy5pc0NvYXJzZVBvaW50ZXJcbiAgICAgICAgICAgID8gJ1x1MzAwQ1x1NkEyQVx1MzBENVx1MzBFQVx1MzBDM1x1MzBBRlx1MzA2N1x1NEUwQVx1MzA2RVx1NjcyQ1x1MzA5Mlx1MzA2OVx1MzA0Qlx1MzA1N1x1MzA2Nlx1MzAwMVx1NEUwQlx1MzA2RVx1NjcyQ1x1MzA4Mlx1NjNBMlx1MzA1N1x1MzA3RVx1MzA1N1x1MzA4N1x1MzA0Nlx1RkYwMVx1MzAwRCdcbiAgICAgICAgICAgIDogJ1x1MzAwQ1x1NkEyQVx1MzBDOVx1MzBFOVx1MzBDM1x1MzBCMFx1MzBGQlx1NURFNlx1NTNGM1x1MzBBRFx1MzBGQ1x1MzA2N1x1MzA2OVx1MzA0Qlx1MzA1N1x1MzA2Nlx1MzAwMVx1NEUwQVx1MzA4NEVudGVyXHUzMDY3XHU2OERBXHUzMDc4XHVGRjAxXHUzMDBEJztcbiAgICAgICAgfSBlbHNlIHtcbiAgICAgICAgICB0aGlzLmFpU3BlZWNoRWwudGV4dENvbnRlbnQgPSB0aGlzLmlzQ29hcnNlUG9pbnRlclxuICAgICAgICAgICAgPyAnXHUzMDBDXHU0RTBBXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHUzMDY3XHU2OERBXHUzMDc4XHUzMEZCXHU0RTBCXHUzMEQ1XHUzMEVBXHUzMEMzXHUzMEFGXHUzMDY3XHU2MjNCXHUzMDVCXHUzMDdFXHUzMDU5XHUzMDBEJ1xuICAgICAgICAgICAgOiAnXHUzMDBDXHU0RTBBXHUzMEM5XHUzMEU5XHUzMEMzXHUzMEIwXHUzMDY3XHU2OERBXHUzMDc4XHUzMEZCXHU0RTBCXHUzMEM5XHUzMEU5XHUzMEMzXHUzMEIwXHUzMDY3XHU2MjNCXHUzMDU5XHVGRjA4RW50ZXJcdTMwNjdcdTMwODJcdTUzRUZcdUZGMDlcdTMwMEQnO1xuICAgICAgICB9XG4gICAgICAgIHRoaXMuaHVkVGltZUVsLnRleHRDb250ZW50ID0gZm9ybWF0VGltZSh0aGlzLmVsYXBzZWRNcyk7XG4gICAgICAgIHJldHVybjtcbiAgICAgIH1cbiAgICAgIHRoaXMudXBkYXRlQ291bnRkb3duVmlzdWFsKCk7XG4gICAgICByZXR1cm47XG4gICAgfVxuXG4gICAgaWYgKHRoaXMucGhhc2UgPT09ICdwbGF5aW5nJykge1xuICAgICAgdGhpcy5lbGFwc2VkTXMgKz0gZHRNcztcbiAgICAgIHRoaXMuaHVkVGltZUVsLnRleHRDb250ZW50ID0gZm9ybWF0VGltZSh0aGlzLmVsYXBzZWRNcyk7XG4gICAgICBpZiAodGhpcy5nb0Jhbm5lclJlbWFpbmluZ01zID4gMCkge1xuICAgICAgICB0aGlzLmdvQmFubmVyUmVtYWluaW5nTXMgLT0gZHRNcztcbiAgICAgICAgaWYgKHRoaXMuZ29CYW5uZXJSZW1haW5pbmdNcyA8PSAwKSB7XG4gICAgICAgICAgdGhpcy5oaWRlQ2FsbG91dCgpO1xuICAgICAgICB9XG4gICAgICB9XG4gICAgfVxuICB9XG5cbiAgcHJpdmF0ZSB1cGRhdGVDb3VudGRvd25WaXN1YWwoKTogdm9pZCB7XG4gICAgY29uc3Qgc3RlcEluZGV4ID0gTWF0aC5mbG9vcih0aGlzLnBoYXNlRWxhcHNlZE1zIC8gQ09VTlRET1dOX1NURVBfTVMpO1xuICAgIGNvbnN0IG51bSA9IE1hdGgubWF4KDEsIDMgLSBzdGVwSW5kZXgpIGFzIDMgfCAyIHwgMTtcbiAgICBpZiAodGhpcy5sYXN0Q291bnRkb3duU2hvd24gIT09IG51bSkge1xuICAgICAgdGhpcy5sYXN0Q291bnRkb3duU2hvd24gPSBudW07XG4gICAgICB0aGlzLnNmeC5wbGF5Q291bnRkb3duKG51bSk7XG4gICAgICB0aGlzLnNob3dDYWxsb3V0KFxuICAgICAgICBgPGRpdiBjbGFzcz1cImNvdW50ZG93bi1jYWxsb3V0XCI+PGRpdiBjbGFzcz1cImFpLXNwcml0ZSBjb3VudGRvd24tYWkgYWktY2VsbC0yLTJcIiBhcmlhLWhpZGRlbj1cInRydWVcIj48L2Rpdj48ZGl2IGNsYXNzPVwiY291bnRkb3duLXRleHRcIj4ke251bX08L2Rpdj48L2Rpdj5gLFxuICAgICAgKTtcbiAgICB9XG4gIH1cblxuICBwcml2YXRlIGdldFB1YmxpY1N0YXRlKCk6IEdhbWVIYW5kbGVTdGF0ZSB7XG4gICAgY29uc3QgY29uZmlnID0gdGhpcy5nZXRDb25maWcoKTtcbiAgICBjb25zdCBzY3JlZW46IEdhbWVIYW5kbGVTdGF0ZVsnc2NyZWVuJ10gPVxuICAgICAgdGhpcy5waGFzZSA9PT0gJ3RpdGxlJ1xuICAgICAgICA/ICd0aXRsZSdcbiAgICAgICAgOiB0aGlzLnBoYXNlID09PSAncmVzdWx0J1xuICAgICAgICAgID8gJ2dhbWVvdmVyJ1xuICAgICAgICAgIDogJ3BsYXlpbmcnO1xuICAgIHJldHVybiB7XG4gICAgICBzY3JlZW4sXG4gICAgICBwaGFzZTogdGhpcy5waGFzZSxcbiAgICAgIGRpZmZpY3VsdHk6IHRoaXMuc2VsZWN0ZWREaWZmaWN1bHR5LFxuICAgICAgZWxhcHNlZE1zOiBNYXRoLnJvdW5kKHRoaXMuZWxhcHNlZE1zKSxcbiAgICAgIHNjb3JlOiB0aGlzLnNoZWxmSWRzLmxlbmd0aCxcbiAgICAgIGxpdmVzOiAxLFxuICAgICAgcmVtb3ZlQ291bnQ6IHRoaXMucmVtb3ZlQ291bnQsXG4gICAgICBzaGVsZkNvdW50OiB0aGlzLnNoZWxmSWRzLmxlbmd0aCxcbiAgICAgIHRvdGFsQm9va3M6IGNvbmZpZy50b3RhbEJvb2tzLFxuICAgICAgaXNTb2x2ZWQ6IHRoaXMuaXNTb2x2ZWQoKSxcbiAgICAgIHBsYXllcjogeyB4OiAwLCB5OiAwIH0sXG4gICAgfTtcbiAgfVxuXG4gIHByaXZhdGUgZXhwb3NlV2luZG93SGFuZGxlKCk6IHZvaWQge1xuICAgIGNvbnN0IHNlbGYgPSB0aGlzO1xuICAgIGNvbnN0IGhhbmRsZTogR2FtZUhhbmRsZSA9IHtcbiAgICAgIGdldCBzdGF0ZSgpOiBHYW1lSGFuZGxlU3RhdGUge1xuICAgICAgICByZXR1cm4gc2VsZi5nZXRQdWJsaWNTdGF0ZSgpO1xuICAgICAgfSxcbiAgICAgIHNpbShzZWNvbmRzOiBudW1iZXIpOiB2b2lkIHtcbiAgICAgICAgY29uc3QgdG90YWxNcyA9IE1hdGgubWF4KDAsIHNlY29uZHMgKiAxMDAwKTtcbiAgICAgICAgY29uc3Qgc3RlcCA9IDE2O1xuICAgICAgICBsZXQgcmVtYWluaW5nID0gdG90YWxNcztcbiAgICAgICAgd2hpbGUgKHJlbWFpbmluZyA+IDApIHtcbiAgICAgICAgICBjb25zdCBkdCA9IE1hdGgubWluKHN0ZXAsIHJlbWFpbmluZyk7XG4gICAgICAgICAgc2VsZi5zdGVwTXMoZHQpO1xuICAgICAgICAgIHJlbWFpbmluZyAtPSBkdDtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIHBhdXNlKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IHRydWU7XG4gICAgICB9LFxuICAgICAgcmVzdW1lKCk6IHZvaWQge1xuICAgICAgICBzZWxmLnBhdXNlZCA9IGZhbHNlO1xuICAgICAgICBzZWxmLmxhc3RGcmFtZVRpbWUgPSBwZXJmb3JtYW5jZS5ub3coKTtcbiAgICAgIH0sXG4gICAgICBzdGFydERpZmZpY3VsdHkoaWQ6IERpZmZpY3VsdHlJZCk6IHZvaWQge1xuICAgICAgICBpZiAoRElGRklDVUxUWV9NQVBbaWRdKSB7XG4gICAgICAgICAgc2VsZi5zdGFydFJvdW5kKGlkKTtcbiAgICAgICAgfVxuICAgICAgfSxcbiAgICAgIGZsaWNrRGVza1Nsb3Qoc2xvdEluZGV4OiBudW1iZXIpOiBib29sZWFuIHtcbiAgICAgICAgaWYgKHNlbGYuZ2V0Q29uZmlnKCkuc3RhY2tlZERlc2spIHtcbiAgICAgICAgICBjb25zdCBzdGFjayA9IHNlbGYuZGVza1N0YWNrc1tzbG90SW5kZXhdO1xuICAgICAgICAgIGlmICghc3RhY2sgfHwgc3RhY2subGVuZ3RoID09PSAwKSByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgcmV0dXJuIHNlbGYucHV0Qm9va1RvU2hlbGYoc3RhY2tbc3RhY2subGVuZ3RoIC0gMV0pO1xuICAgICAgICB9XG4gICAgICAgIGNvbnN0IGJvb2tJZCA9IHNlbGYuZGVza1Nsb3RzW3Nsb3RJbmRleF07XG4gICAgICAgIGlmICghYm9va0lkKSByZXR1cm4gZmFsc2U7XG4gICAgICAgIHJldHVybiBzZWxmLnB1dEJvb2tUb1NoZWxmKGJvb2tJZCk7XG4gICAgICB9LFxuICAgICAgZmxpY2tTaGVsZkluZGV4KHNoZWxmSW5kZXg6IG51bWJlcik6IGJvb2xlYW4ge1xuICAgICAgICBjb25zdCBib29rSWQgPSBzZWxmLnNoZWxmSWRzW3NoZWxmSW5kZXhdO1xuICAgICAgICBpZiAoIWJvb2tJZCkgcmV0dXJuIGZhbHNlO1xuICAgICAgICByZXR1cm4gc2VsZi5yZW1vdmVCb29rRnJvbVNoZWxmKGJvb2tJZCk7XG4gICAgICB9LFxuICAgICAgY3ljbGVDaGFvc1N0YWNrKHN0YWNrSW5kZXg6IG51bWJlciwgZGlyOiAtMSB8IDEgPSAxKTogYm9vbGVhbiB7XG4gICAgICAgIHJldHVybiBzZWxmLmN5Y2xlQ2hhb3NTdGFjayhzdGFja0luZGV4LCBkaXIpO1xuICAgICAgfSxcbiAgICAgIHNvbHZlTmV4dEJvb2soKTogYm9vbGVhbiB7XG4gICAgICAgIGlmIChzZWxmLnBoYXNlICE9PSAncGxheWluZycpIHJldHVybiBmYWxzZTtcbiAgICAgICAgY29uc3QgY29uZmlnID0gc2VsZi5nZXRDb25maWcoKTtcbiAgICAgICAgY29uc3QgbmV4dElkeCA9IHNlbGYuc2hlbGZJZHMubGVuZ3RoO1xuICAgICAgICBpZiAobmV4dElkeCA+PSBjb25maWcudG90YWxCb29rcykgcmV0dXJuIGZhbHNlO1xuICAgICAgICBjb25zdCB0YXJnZXRCb29rID0gY29uZmlnLmJvb2tzW25leHRJZHhdO1xuICAgICAgICBpZiAoY29uZmlnLnN0YWNrZWREZXNrKSB7XG4gICAgICAgICAgY29uc3Qgc3RhY2tJZHggPSBzZWxmLmRlc2tTdGFja3MuZmluZEluZGV4KChzKSA9PiBzLmluY2x1ZGVzKHRhcmdldEJvb2suaWQpKTtcbiAgICAgICAgICBpZiAoc3RhY2tJZHggPT09IC0xKSByZXR1cm4gZmFsc2U7XG4gICAgICAgICAgbGV0IGd1YXJkID0gMDtcbiAgICAgICAgICB3aGlsZSAoXG4gICAgICAgICAgICBzZWxmLmRlc2tTdGFja3Nbc3RhY2tJZHhdW3NlbGYuZGVza1N0YWNrc1tzdGFja0lkeF0ubGVuZ3RoIC0gMV0gIT09IHRhcmdldEJvb2suaWQgJiZcbiAgICAgICAgICAgIGd1YXJkIDwgNlxuICAgICAgICAgICkge1xuICAgICAgICAgICAgc2VsZi5jeWNsZUNoYW9zU3RhY2soc3RhY2tJZHgsIDEpO1xuICAgICAgICAgICAgZ3VhcmQgKz0gMTtcbiAgICAgICAgICB9XG4gICAgICAgIH1cbiAgICAgICAgcmV0dXJuIHNlbGYucHV0Qm9va1RvU2hlbGYodGFyZ2V0Qm9vay5pZCk7XG4gICAgICB9LFxuICAgIH07XG4gICAgd2luZG93LmdhbWUgPSBoYW5kbGU7XG4gIH1cblxuICBwdWJsaWMgZGlzcG9zZSgpOiB2b2lkIHtcbiAgICBjYW5jZWxBbmltYXRpb25GcmFtZSh0aGlzLnJhZklkKTtcbiAgICB3aW5kb3cucmVtb3ZlRXZlbnRMaXN0ZW5lcigncG9pbnRlcm1vdmUnLCB0aGlzLm9uUG9pbnRlck1vdmUpO1xuICAgIHdpbmRvdy5yZW1vdmVFdmVudExpc3RlbmVyKCdwb2ludGVydXAnLCB0aGlzLm9uUG9pbnRlckVuZCk7XG4gICAgd2luZG93LnJlbW92ZUV2ZW50TGlzdGVuZXIoJ3BvaW50ZXJjYW5jZWwnLCB0aGlzLm9uUG9pbnRlckVuZCk7XG4gIH1cbn1cbiIsICJpbXBvcnQgeyBTdHVkeVNmeCB9IGZyb20gJy4vYXVkaW8nO1xuaW1wb3J0IHsgQm9va3NoZWxmR2FtZSB9IGZyb20gJy4vZ2FtZSc7XG5cbmFzeW5jIGZ1bmN0aW9uIGJvb3RzdHJhcCgpOiBQcm9taXNlPHZvaWQ+IHtcbiAgaWYgKGRvY3VtZW50LmZvbnRzICYmIGRvY3VtZW50LmZvbnRzLnJlYWR5KSB7XG4gICAgdHJ5IHtcbiAgICAgIGF3YWl0IGRvY3VtZW50LmZvbnRzLnJlYWR5O1xuICAgIH0gY2F0Y2gge1xuICAgICAgLy8gSWdub3JlIGZvbnQgbG9hZCBmYWlsdXJlczsgc3lzdGVtIGZhbGxiYWNrcyByZW1haW4gYWN0aXZlLlxuICAgIH1cbiAgfVxuXG4gIGNvbnN0IHNmeCA9IG5ldyBTdHVkeVNmeCgpO1xuICBjb25zdCBnYW1lID0gbmV3IEJvb2tzaGVsZkdhbWUoc2Z4KTtcbiAgYXdhaXQgZ2FtZS5pbml0KCk7XG59XG5cbmlmIChkb2N1bWVudC5yZWFkeVN0YXRlID09PSAnbG9hZGluZycpIHtcbiAgZG9jdW1lbnQuYWRkRXZlbnRMaXN0ZW5lcignRE9NQ29udGVudExvYWRlZCcsICgpID0+IHtcbiAgICB2b2lkIGJvb3RzdHJhcCgpO1xuICB9KTtcbn0gZWxzZSB7XG4gIHZvaWQgYm9vdHN0cmFwKCk7XG59XG4iXSwKICAibWFwcGluZ3MiOiAiOztBQTREQSxNQUFNLDBCQUEwQjtBQUdoQyxNQUFNLG1CQUFtQixvQkFBSSxRQUEyQjtBQUV4RCxXQUFTLGdCQUE4QztBQUNyRCxXQUFRLFdBQStDO0FBQUEsRUFDekQ7QUFFQSxXQUFTLGdCQUNQLFNBQ0EsSUFDWTtBQUNaLFFBQUksaUJBQWlCLElBQUksT0FBTyxHQUFHO0FBQ2pDLGFBQU8sUUFBUSxPQUFPLElBQUksTUFBTSx3QkFBd0IsQ0FBQztBQUFBLElBQzNEO0FBQ0EsV0FBTyxJQUFJLFFBQVcsQ0FBQyxTQUFTLFdBQVc7QUFDekMsVUFBSSxVQUFVO0FBQ2QsWUFBTSxRQUFRLFdBQVcsTUFBTTtBQUM3QixZQUFJLFFBQVM7QUFDYixrQkFBVTtBQUNWLHlCQUFpQixJQUFJLE9BQU87QUFDNUIsZ0JBQVE7QUFBQSxVQUNOO0FBQUEsUUFDRjtBQUNBLGVBQU8sSUFBSSxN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
