#!/usr/bin/env python3
"""Generate crisp layered parkour SFX WAV files in assets/audio/."""
import os
import wave
import numpy as np

SR = 44100
OUT = "assets/audio"
os.makedirs(OUT, exist_ok=True)


def save_wav(name: str, data: np.ndarray):
    peak = np.max(np.abs(data)) + 1e-9
    norm = np.clip(data / max(peak, 1.0) * 0.85, -1.0, 1.0)
    pcm = (norm * 32767.0).astype(np.int16)
    path = os.path.join(OUT, name)
    with wave.open(path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())
    print(f"Wrote {path} ({len(pcm)/SR:.2f}s)")


def env_ad(n: int, attack: float, decay: float) -> np.ndarray:
    t = np.linspace(0, n / SR, n, endpoint=False)
    a = np.clip(t / max(attack, 1e-4), 0.0, 1.0)
    d = np.exp(-np.maximum(t - attack, 0.0) / max(decay, 1e-4))
    return a * d


def sweep(dur: float, f0: float, f1: float, wave_type="sine") -> np.ndarray:
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    freqs = f0 * (f1 / f0) ** (t / dur)
    phase = 2 * np.pi * np.cumsum(freqs) / SR
    if wave_type == "sine":
        return np.sin(phase)
    elif wave_type == "tri":
        return 2.0 * np.abs(2.0 * ((phase / (2 * np.pi)) % 1.0) - 1.0) - 1.0
    elif wave_type == "sq":
        return np.sign(np.sin(phase))
    return np.sin(phase)


def filtered_noise(dur: float, cutoff_hz: float, highpass=False, seed=42) -> np.ndarray:
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    x = rng.normal(0, 1, n)
    # Simple 1-pole IIR filter via FFT for clean band shaping
    freqs = np.fft.rfftfreq(n, 1.0 / SR)
    X = np.fft.rfft(x)
    if highpass:
        mask = freqs / (freqs + cutoff_hz + 1e-9)
    else:
        mask = cutoff_hz / (freqs + cutoff_hz + 1e-9)
    return np.fft.irfft(X * mask, n=n)


# 1. Jump: energetic upward pop + air whoosh
def make_jump():
    dur = 0.22
    n = int(dur * SR)
    s1 = sweep(dur, 240, 680, "sine") * env_ad(n, 0.008, 0.08) * 0.7
    s2 = sweep(dur, 480, 1050, "tri") * env_ad(n, 0.012, 0.05) * 0.25
    air = filtered_noise(dur, 1800, highpass=True, seed=1) * env_ad(n, 0.01, 0.07) * 0.22
    save_wav("sfx_jump.wav", s1 + s2 + air)


# 2. Wall-kick: punchy sneaker slap + bright upward launch
def make_wallkick():
    dur = 0.26
    n = int(dur * SR)
    thump = sweep(dur, 180, 65, "sine") * env_ad(n, 0.003, 0.035) * 0.9
    pop = sweep(dur, 320, 920, "sine") * env_ad(n, 0.008, 0.09) * 0.65
    spark = sweep(dur, 640, 1480, "tri") * env_ad(n, 0.015, 0.07) * 0.3
    slap = filtered_noise(dur, 1400, highpass=True, seed=2) * env_ad(n, 0.002, 0.03) * 0.45
    save_wav("sfx_wallkick.wav", thump + pop + spark + slap)


# 3. Wall-run step: crisp rhythmic sneaker grip tick
def make_wallrun():
    dur = 0.14
    n = int(dur * SR)
    grip = filtered_noise(dur, 2200, highpass=True, seed=3) * env_ad(n, 0.005, 0.04) * 0.45
    tone = sweep(dur, 340, 520, "tri") * env_ad(n, 0.004, 0.035) * 0.35
    save_wav("sfx_wallrun.wav", grip + tone)


# 4. Slide: sleek swoosh + friction sweep
def make_slide():
    dur = 0.38
    n = int(dur * SR)
    whoosh = filtered_noise(dur, 900, highpass=True, seed=4) * env_ad(n, 0.025, 0.14) * 0.55
    low = sweep(dur, 280, 110, "sine") * env_ad(n, 0.015, 0.12) * 0.4
    save_wav("sfx_slide.wav", whoosh + low)


# 5. Land: crisp athletic sneaker thud
def make_land():
    dur = 0.15
    n = int(dur * SR)
    thud = sweep(dur, 150, 48, "sine") * env_ad(n, 0.003, 0.045) * 0.85
    grit = filtered_noise(dur, 700, highpass=False, seed=5) * env_ad(n, 0.002, 0.03) * 0.35
    save_wav("sfx_land.wav", thud + grit)


# 6. Footstep: light crisp sneaker tap
def make_step():
    dur = 0.08
    n = int(dur * SR)
    tap = sweep(dur, 210, 95, "sine") * env_ad(n, 0.002, 0.022) * 0.55
    scuff = filtered_noise(dur, 2500, highpass=True, seed=6) * env_ad(n, 0.002, 0.018) * 0.25
    save_wav("sfx_step.wav", tap + scuff)


# 7. Countdown beep (3, 2, 1)
def make_countdown():
    dur = 0.24
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    sig = (np.sin(2 * np.pi * 587.33 * t) * 0.65 + np.sin(2 * np.pi * 1174.66 * t) * 0.2) * env_ad(n, 0.006, 0.09)
    save_wav("sfx_countdown.wav", sig)


# 8. GO! energetic bright chord
def make_go():
    dur = 0.52
    n = int(dur * SR)
    t = np.linspace(0, dur, n, endpoint=False)
    freqs = [587.33, 739.99, 880.0, 1174.66]  # D major 7-ish bright pop chord
    sig = sum(np.sin(2 * np.pi * f * t) for f in freqs) / len(freqs)
    sig = sig * env_ad(n, 0.008, 0.22) * 0.85
    shimmer = sweep(dur, 880, 1760, "tri") * env_ad(n, 0.01, 0.14) * 0.2
    save_wav("sfx_go.wav", sig + shimmer)


# 9. Checkpoint chime
def make_checkpoint():
    dur = 0.45
    n = int(dur * SR)
    out = np.zeros(n)
    notes = [(0.0, 659.25), (0.075, 880.0), (0.15, 1318.5)]
    for start, f in notes:
        i0 = int(start * SR)
        m = n - i0
        t = np.linspace(0, m / SR, m, endpoint=False)
        env = env_ad(m, 0.005, 0.12)
        out[i0:] += (np.sin(2 * np.pi * f * t) * 0.6 + np.sin(2 * np.pi * f * 2 * t) * 0.15) * env
    save_wav("sfx_checkpoint.wav", out)


# 10. Fall / checkpoint respawn
def make_fall():
    dur = 0.35
    n = int(dur * SR)
    s1 = sweep(dur, 440, 180, "sine") * env_ad(n, 0.01, 0.14) * 0.55
    s2 = filtered_noise(dur, 1200, highpass=False, seed=10) * env_ad(n, 0.02, 0.12) * 0.25
    save_wav("sfx_fall.wav", s1 + s2)


# 11. Goal fanfare!
def make_goal():
    dur = 1.35
    n = int(dur * SR)
    out = np.zeros(n)
    # Bright anime victory arpeggio + triumphant final chord
    events = [
        (0.00, 523.25, 0.16),  # C5
        (0.10, 659.25, 0.16),  # E5
        (0.20, 783.99, 0.16),  # G5
        (0.32, 1046.5, 0.45),  # C6
        (0.32, 783.99, 0.45),  # G5
        (0.32, 659.25, 0.45),  # E5
        (0.55, 1174.66, 0.22), # D6
        (0.70, 1318.51, 0.55), # E6
        (0.70, 1046.50, 0.55), # C6
        (0.70, 783.99, 0.55),  # G5
    ]
    for start, f, dec in events:
        i0 = int(start * SR)
        m = n - i0
        t = np.linspace(0, m / SR, m, endpoint=False)
        env = env_ad(m, 0.008, dec)
        tone = (
            np.sin(2 * np.pi * f * t) * 0.55
            + np.sin(2 * np.pi * f * 2 * t) * 0.18
            + np.sin(2 * np.pi * f * 3 * t) * 0.06
        )
        out[i0:] += tone * env * 0.42
    save_wav("sfx_goal.wav", out)


# 12. Double jump: airy bright double-pop upward burst
def make_doublejump():
    dur = 0.26
    n = int(dur * SR)
    s1 = sweep(dur, 420, 1180, "sine") * env_ad(n, 0.006, 0.09) * 0.65
    s2 = sweep(dur, 840, 1760, "tri") * env_ad(n, 0.012, 0.065) * 0.35
    air = filtered_noise(dur, 2400, highpass=True, seed=12) * env_ad(n, 0.006, 0.08) * 0.28
    save_wav("sfx_doublejump.wav", s1 + s2 + air)


# 13. Aerial vertical flip trick: stylish whoosh + rising shimmer
def make_trick():
    dur = 0.38
    n = int(dur * SR)
    whoosh = filtered_noise(dur, 1400, highpass=True, seed=13) * env_ad(n, 0.03, 0.14) * 0.55
    spin = sweep(dur, 360, 1320, "sine") * env_ad(n, 0.015, 0.14) * 0.45
    sparkle = sweep(dur, 920, 1980, "tri") * env_ad(n, 0.04, 0.12) * 0.25
    save_wav("sfx_trick.wav", whoosh + spin + sparkle)


# 14. Trick landing success chime!
def make_trick_land():
    dur = 0.48
    n = int(dur * SR)
    out = np.zeros(n)
    notes = [(0.0, 783.99), (0.06, 1046.5), (0.12, 1567.98)]
    for start, f in notes:
        i0 = int(start * SR)
        m = n - i0
        t = np.linspace(0, m / SR, m, endpoint=False)
        env = env_ad(m, 0.005, 0.14)
        out[i0:] += (np.sin(2 * np.pi * f * t) * 0.55 + np.sin(2 * np.pi * f * 2 * t) * 0.2) * env
    save_wav("sfx_trick_land.wav", out)


# 15. Jump pad: springy high-energy bounce launch
def make_jumppad():
    dur = 0.36
    n = int(dur * SR)
    boing = sweep(dur, 190, 980, "sine") * env_ad(n, 0.008, 0.15) * 0.78
    harm = sweep(dur, 380, 1540, "tri") * env_ad(n, 0.015, 0.11) * 0.35
    punch = sweep(dur, 140, 60, "sine") * env_ad(n, 0.003, 0.03) * 0.5
    save_wav("sfx_jumppad.wav", boing + harm + punch)


# 16. Boost ramp: exhilarating speed turbo surge
def make_boost():
    dur = 0.40
    n = int(dur * SR)
    surge = sweep(dur, 260, 1120, "tri") * env_ad(n, 0.02, 0.16) * 0.52
    wind = filtered_noise(dur, 1600, highpass=True, seed=16) * env_ad(n, 0.02, 0.18) * 0.45
    save_wav("sfx_boost.wav", surge + wind)


if __name__ == "__main__":
    make_jump()
    make_wallkick()
    make_wallrun()
    make_slide()
    make_land()
    make_step()
    make_countdown()
    make_go()
    make_checkpoint()
    make_fall()
    make_goal()
    make_doublejump()
    make_trick()
    make_trick_land()
    make_jumppad()
    make_boost()
