"""Timeline, frame renderer and audio mix for one part.

usage: python3 build.py N [--still t1,t2] [--audio-only]
Writes out/<name>.mp4 (1080x1920, 30 fps, AAC, loudness-normalised to -14 LUFS).
"""
import math
import os
import subprocess
import sys
import wave

import numpy as np
import skia

import gfx
import ui
import voice
from script import CONFIG, PARTS
import football_art  # noqa: F401  (registers the f_* scenes)
import firebird_art  # noqa: F401  (registers the u_* scenes)

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
FPS = 30
SR = 48000
LEAD, GAP = 0.15, 0.22
PUNCT = (",", ".", "!", "?", ":", "…", ";")


# ------------------------------------------------------------------ timeline

def sped(m, k):
    """Same line played k times faster (pitch kept): new wav + scaled word times."""
    if k == 1.0:
        return m
    out = m["wav"][:-4] + f".x{k:.2f}.wav"
    if not os.path.exists(out):
        voice.sox(m["wav"], out, "tempo", "-s", f"{k:.3f}")
    m = dict(m)
    m["wav"], m["dur"] = out, m["dur"] / k
    m["words"] = [dict(w, s=w["s"] / k, e=w["e"] / k) for w in m["words"]]
    return m


def timeline(n):
    beats = PARTS[n]
    cfg = CONFIG.get(n, {})
    k = cfg.get("speed", 1.0)
    if cfg.get("external"):  # one recorded take of the whole text, split line by line
        metas = voice.external_part(n, cfg["external"], cfg.get("lang", "uk"))
    else:
        metas = [[sped(m, k) for m in ms] for ms in voice.build_part(n)]
    ps = cfg.get("pad_scale", 1.0)
    t = 0.0
    tl = []
    for beat, ms in zip(beats, metas):
        start = t
        lines = []
        lt = t + LEAD
        for m in ms:
            lines.append(dict(m=m, t0=lt))
            lt += m["dur"] + GAP
        end = (lt - GAP if ms else t) + beat["pad"] * ps + beat["hold"]
        tl.append(dict(beat=beat, start=start, end=end, lines=lines))
        t = end
    return tl, t


def phrases(tl):
    out = []
    for b in tl:
        for line in b["lines"]:
            ws = [(w["w"], w["c"], line["t0"] + w["s"]) for w in line["m"]["words"]]
            cur, groups = [], []
            for w in ws:
                cur.append(w)
                plain = " ".join(x[0] for x in cur)
                if len(cur) >= 3 or len(plain) >= 17 or w[0].endswith(PUNCT):
                    groups.append(cur)
                    cur = []
            if cur:
                groups.append(cur)
            line_end = line["t0"] + line["m"]["dur"] + 0.25
            for gi, g in enumerate(groups):
                e = groups[gi + 1][0][2] if gi + 1 < len(groups) else min(line_end, b["end"])
                out.append((g[0][2], e, g))
    return out


def word_times(b, word):
    res = []
    for line in b["lines"]:
        for w in line["m"]["words"]:
            if voice.norm(w["w"]) == voice.norm(word):
                res.append(line["t0"] + w["s"])
    return res


def sfx_events(tl):
    ev = []
    for b in tl:
        for name, off in b["beat"]["sfx"]:
            if isinstance(off, str) and off.startswith("word:"):
                for wt in word_times(b, off[5:]):
                    ev.append((name, wt))
            else:
                ev.append((name, b["start"] + off))
        dur = b["end"] - b["start"]
        for st in b["beat"]["stickers"]:
            ev.append(("pop", b["start"] + st[2] * dur))
        ev.append(("whoosh", b["start"]))
    return ev


# ------------------------------------------------------------------ frames

NOVOICE = "--novoice" in sys.argv
TL = PH = TOTAL = None
EV = []
PART = 0
_SURF = None


def setup(n):
    global TL, PH, TOTAL
    TL, TOTAL = timeline(n)
    PH = phrases(TL)


def glitch(arr, rng, amount):
    out = arr.copy()
    h = out.shape[0]
    for _ in range(int(5 + 10 * amount)):
        y0 = int(rng.integers(0, h - 10))
        hh = int(rng.integers(10, 140))
        out[y0:y0 + hh] = np.roll(out[y0:y0 + hh], int(rng.integers(-120, 120) * amount), axis=1)
    sh = int(8 + 14 * amount)
    out[..., 0] = np.roll(out[..., 0], sh, axis=1)
    out[..., 2] = np.roll(out[..., 2], -sh, axis=1)
    return out


def _wrap(ws, size, maxw):
    space = gfx.measure(" ", gfx.BLACK, size) * 0.9
    lines, cur, cw = [], [], 0
    for w, col in ws:
        ww = gfx.measure(w, gfx.BLACK, size)
        if cur and cw + space + ww > maxw:
            lines.append(cur)
            cur, cw = [], 0
        cur.append((w, col, ww))
        cw += (space if len(cur) > 1 else 0) + ww
    if cur:
        lines.append(cur)
    return lines, space


def phrase_caption(c, words, y0, maxw=960, size=56):
    """The whole line at once, wrapped into at most three rows, keywords coloured (series style)."""
    ws = [(w["w"].upper(), w["c"]) for w in words]
    lines, space = _wrap(ws, size, maxw)
    while len(lines) > 3 and size > 34:
        size -= 2
        lines, space = _wrap(ws, size, maxw)
    for li, ln in enumerate(lines):
        total = sum(x[2] for x in ln) + space * (len(ln) - 1)
        x = gfx.W / 2 - total / 2
        for w, col, ww in ln:
            gfx.text(c, w, x, y0 + li * size * 1.12, gfx.BLACK, size, gfx.CAP_COL[col], align="left", stroke=11,
                     stroke_col="#1A1A1A", shadow=True)
            x += ww + space


def frame(i):
    global _SURF
    t = i / FPS
    if _SURF is None:
        _SURF = skia.Surface(gfx.W, gfx.H)
    c = _SURF.getCanvas()
    c.clear(skia.ColorBLACK)
    bi = next((k for k, b in enumerate(TL) if b["start"] <= t < b["end"]), len(TL) - 1)
    b = TL[bi]
    beat = b["beat"]
    lt = t - b["start"]
    dur = b["end"] - b["start"]
    name, kw = beat["shot"]
    c.save()
    z = 1.0 + 0.03 * gfx.smooth(0, dur, lt) + 0.045 * (1 - gfx.smooth(0, 0.16, lt))
    c.translate(gfx.W / 2, gfx.H / 2)
    c.scale(z, z)
    c.translate(-gfx.W / 2, -gfx.H / 2)
    ui.SCENES[name](c, lt, dur, **kw)
    c.restore()
    if beat["score"]:
        ui.score_bug(c, lt, **beat["score"])
    if beat.get("hud"):
        ui.hud(c, lt, dur, **beat["hud"])
    if beat["header"]:
        gfx.chip(c, beat["header"], y=150 if not beat["score"] else 190, alpha=gfx.smooth(0, 0.2, lt))
    if beat["chip"] and lt < 3.2:
        gfx.sticker(c, beat["chip"], "red", gfx.W - 190, 262, angle=4, t=lt, size=40)
    for st in beat["stickers"]:
        s, kind, frac = st[:3]
        ts = frac * dur
        if lt >= ts:
            x, y, ang = st[3] if len(st) > 3 else (540, 1560, -4)
            gfx.sticker(c, s, kind, x, y, angle=ang, t=lt - ts)
    if beat.get("card"):
        k = gfx.smooth(0.1, 0.5, lt) * (1 - gfx.smooth(dur - 0.35, dur, lt))
        lines = beat["card"].split("\n")
        y0 = beat.get("card_y", 1460) - (len(lines) - 1) * 50
        for li, ln in enumerate(lines):
            size = 66
            while gfx.measure(ln, gfx.BLACK, size) > 960 and size > 36:
                size -= 2
            gfx.text(c, ln, gfx.W / 2, y0 + li * 100 + 18 * (1 - k), gfx.BLACK, size, "#FFE7A0", stroke=10,
                     stroke_col="#1A0E2A", shadow=True, alpha=k)
    if CONFIG.get(PART, {}).get("captions", True) == "phrase":
        for line in b["lines"]:
            if line["t0"] - 0.05 <= t < line["t0"] + line["m"]["dur"] + 0.35:
                phrase_caption(c, line["m"]["words"], CONFIG[PART].get("caption_y", 330))
                break
    elif CONFIG.get(PART, {}).get("captions", True):
        for (a, e, words) in PH:
            if a <= t < e:
                gfx.caption(c, words, t, y=CONFIG.get(PART, {}).get("caption_y", 1285))
                break
    if beat["endcard"]:
        k = gfx.smooth(0.15, 0.45, lt)
        txt = beat["endcard"]
        size = 92
        while gfx.measure(txt, gfx.BLACK, size) > 960:
            size -= 4
        c.save()
        c.translate(540, 1000)
        sc = gfx.ease_back(k)
        c.scale(sc, sc)
        gfx.text(c, txt, 0, 0, gfx.BLACK, size, "#FF3B30" if "?" in txt else "#FFC93C", stroke=14,
                 stroke_col="#1A1A1A", shadow=True, alpha=min(1.0, k * 2))
        c.restore()
    arr = _SURF.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3]
    for (nm, et) in EV:
        if nm in ("sting", "glitch") and 0 <= t - et < (0.12 if nm == "sting" else 0.5):
            arr = glitch(arr, np.random.default_rng(i), 0.7 if nm == "glitch" else 0.45)
            break
    return np.ascontiguousarray(arr)


# ------------------------------------------------------------------ audio

def read_mono(path):
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768


def env(n, a, r):
    e = np.ones(n)
    a, r = int(a * SR), int(r * SR)
    if a:
        e[:a] = np.linspace(0, 1, a)
    if r:
        e[-r:] *= np.linspace(1, 0, r)
    return e


def sfx(name, rng):
    from scipy import signal
    bpf = lambda x, lo, hi: signal.sosfilt(signal.butter(2, [lo, hi], "bandpass", fs=SR, output="sos"), x)
    lpf = lambda x, f: signal.sosfilt(signal.butter(2, f, "lowpass", fs=SR, output="sos"), x)
    T = lambda d: np.arange(int(d * SR)) / SR
    if name == "pop":
        t = T(0.09)
        return 0.35 * np.sin(2 * np.pi * np.cumsum(900 - 3000 * t) / SR) * np.exp(-t * 40)
    if name == "whoosh":
        t = T(0.28)
        return 0.06 * bpf(rng.standard_normal(len(t)), 500, 4000) * np.sin(np.pi * t / 0.28) ** 2
    if name == "sting":
        t = T(2.5)
        f = 30 + 50 * np.exp(-t * 5)
        boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 2.0)
        cl = sum(np.sin(2 * np.pi * f0 * t + 0.4 * np.sin(2 * np.pi * 5 * t)) for f0 in (440, 466, 622, 659))
        return 0.55 * np.tanh(boom * 1.5) + 0.07 * cl * np.exp(-t * 1.6) * (1 - np.exp(-t * 30))
    if name == "whistle":
        t = T(0.7)
        f = 2900 + 120 * np.sign(np.sin(2 * np.pi * 28 * t))
        return 0.14 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.02, 0.1)
    if name == "whistle_long":
        t = T(1.6)
        f = 2900 + 120 * np.sign(np.sin(2 * np.pi * 28 * t))
        return 0.14 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.02, 0.2)
    if name == "kick":
        t = T(0.25)
        return 0.8 * (np.sin(2 * np.pi * 90 * t) * np.exp(-t * 30) + 0.5 * bpf(rng.standard_normal(len(t)), 300, 2000)
                      * np.exp(-t * 60))
    if name == "net":
        t = T(0.8)
        return 0.25 * bpf(rng.standard_normal(len(t)), 1500, 7000) * np.exp(-t * 6) * (0.6 + 0.4 * np.sin(2 * np.pi * 18 * t))
    if name in ("crowd", "cheer", "groan"):
        d = {"crowd": 3.0, "cheer": 4.0, "groan": 2.0}[name]
        t = T(d)
        x = sum(bpf(rng.standard_normal(len(t)), 200 + 90 * k, 900 + 120 * k) *
                (0.5 + 0.5 * np.sin(2 * np.pi * (0.7 + k * 0.3) * t + k)) for k in range(6))
        if name == "cheer":
            x = x * (1.5 + 1.2 * np.exp(-t * 0.8))
            x += 0.6 * bpf(rng.standard_normal(len(t)), 2000, 5000) * np.exp(-t * 0.9)
        if name == "groan":
            x = lpf(x, 700) * 2
        return (0.08 if name == "crowd" else 0.16) * x * env(len(t), 0.1 if name != "crowd" else 0.4, 0.8)
    if name == "steps":
        t = T(2.5)
        x = np.zeros(len(t))
        k = 0.0
        while k < 2.3:
            i = int(k * SR)
            tt = T(0.12)
            hit = bpf(rng.standard_normal(len(tt)), 150, 1400) * np.exp(-tt * 45)
            x[i:i + len(tt)] += hit[: len(x) - i]
            k += 0.45
        return 0.35 * x
    if name == "run":
        t = T(2.0)
        x = np.zeros(len(t))
        k = 0.0
        while k < 1.9:
            i = int(k * SR)
            tt = T(0.1)
            x[i:i + len(tt)] += bpf(rng.standard_normal(len(tt)), 200, 2000)[: len(x) - i] * np.exp(-tt[: len(x) - i] * 50)
            k += 0.16
        return 0.3 * x
    if name == "click":
        t = T(0.08)
        return 0.5 * bpf(rng.standard_normal(len(t)), 800, 3000) * np.exp(-t * 80)
    if name == "notify":
        t = T(0.4)
        a = np.sin(2 * np.pi * 988 * t) * np.exp(-t * 14) * (t < 0.2)
        b = np.sin(2 * np.pi * 1319 * (t - 0.12)) * np.exp(-(t - 0.12) * 12) * (t >= 0.12)
        return 0.22 * (a + b)
    if name == "slowmo":
        t = T(2.0)
        f = 300 * np.exp(-t * 1.2) + 60
        return 0.2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(len(t), 0.05, 0.6) + \
            0.08 * lpf(rng.standard_normal(len(t)), 400) * env(len(t), 0.1, 0.8)
    if name == "drum":
        x = np.zeros(int(2.0 * SR))
        for k in range(8):
            i = int(k * 0.25 * SR)
            tt = T(0.2)
            hit = np.sin(2 * np.pi * np.cumsum(60 + 80 * np.exp(-tt * 30)) / SR) * np.exp(-tt * 12)
            x[i:i + len(tt)] += hit[: len(x) - i] * (1.0 if k % 2 == 0 else 0.6)
        return 0.6 * x
    if name == "glass":
        x = np.zeros(int(1.0 * SR))
        for k in range(30):
            i = int(rng.uniform(0, 0.6) * SR)
            tt = T(0.05)
            x[i:i + len(tt)] += np.sin(2 * np.pi * rng.uniform(2500, 7000) * tt) * np.exp(-tt * 90)
        t = T(0.1)
        x[: len(t)] += bpf(rng.standard_normal(len(t)), 1500, 8000) * np.exp(-t * 40) * 3
        return 0.25 * x
    if name == "engine":
        t = T(3.0)
        x = signal.sawtooth(2 * np.pi * 38 * t) + 0.5 * signal.sawtooth(2 * np.pi * 76 * t)
        return 0.1 * lpf(x, 400) * env(len(t), 0.3, 0.8)
    if name == "bells":
        x = np.zeros(int(2.8 * SR))
        for k in range(10):
            i = int(k * 0.18 * SR)
            tt = T(0.5)
            f = rng.uniform(2500, 3600)
            x[i:i + len(tt)] += (np.sin(2 * np.pi * f * tt) + 0.5 * np.sin(2 * np.pi * 1.5 * f * tt)) * np.exp(-tt * 12)
        return 0.06 * x
    if name == "braam":
        t = T(3.0)
        x = sum(signal.sawtooth(2 * np.pi * f * t) * g for f, g in ((36.7, 1.0), (55.0, 0.8), (73.4, 0.5), (110.0, 0.25)))
        x = lpf(x, 700) * np.exp(-t * 1.1) * (1 - np.exp(-t * 40))
        sub = np.sin(2 * np.pi * np.cumsum(40 + 30 * np.exp(-t * 6)) / SR) * np.exp(-t * 2)
        return 0.32 * np.tanh(1.4 * x) + 0.4 * sub
    if name == "horn":
        t = T(1.2)
        x = signal.sawtooth(2 * np.pi * 233 * t) + 0.6 * signal.sawtooth(2 * np.pi * 349 * t)
        return 0.12 * lpf(x, 1500) * env(len(t), 0.05, 0.3)
    return np.zeros(10)


def music_hustle(n_samples, rng, total, bpm=104):
    """Driving sports beat: kick, snare, hats, a minor bass line and a bright pluck."""
    from scipy import signal
    beat = 60 / bpm
    out = np.zeros(n_samples)
    T = lambda d: np.arange(int(d * SR)) / SR
    tk = T(0.35)
    kick = np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-tk * 25)) / SR) * np.exp(-tk * 8)
    tsn = T(0.2)
    snare = signal.sosfilt(signal.butter(2, [1200, 6000], "bandpass", fs=SR, output="sos"),
                           rng.standard_normal(len(tsn))) * np.exp(-tsn * 22)
    th = T(0.05)
    hat = signal.sosfilt(signal.butter(2, 7000, "highpass", fs=SR, output="sos"),
                         rng.standard_normal(len(th))) * np.exp(-th * 80)
    bass_notes = [55.0, 55.0, 65.4, 49.0]
    pluck = [220.0, 261.6, 329.6, 293.7]

    def put(x, i, g):
        j = min(n_samples, i + len(x))
        if i < n_samples:
            out[i:j] += g * x[: j - i]
    k = 0
    while k * beat < total:
        i = int(k * beat * SR)
        if k % 4 in (0, 2):
            put(kick, i, 0.9)
        if k % 4 in (1, 3):
            put(snare, i, 0.35)
        put(hat, i, 0.12)
        put(hat, i + int(beat / 2 * SR), 0.08)
        if k % 2 == 0:
            tb = T(beat * 1.8)
            put(np.sin(2 * np.pi * bass_notes[(k // 4) % 4] * tb) * np.exp(-tb * 1.5), i, 0.5)
        if k % 4 == 0:
            f = pluck[(k // 4) % 4]
            tp = T(1.2)
            put((np.sin(2 * np.pi * f * tp) + 0.5 * np.sin(2 * np.pi * 1.5 * f * tp)) * np.exp(-tp * 4), i, 0.18)
        k += 1
    return 0.06 * out


def music_fairy(n_samples, rng, total):
    """Gentle music box in D major over a soft pad and sleigh-bell ticks."""
    from scipy import signal
    t = np.arange(n_samples) / SR
    out = np.zeros(n_samples)
    notes = [587.3, 740.0, 880.0, 740.0, 659.3, 740.0, 587.3, 493.9, 554.4, 659.3, 740.0, 659.3]
    step = 0.4
    for k in range(int(total / step)):
        f = notes[k % len(notes)] * (0.5 if (k // 24) % 2 else 1.0)
        i = int(k * step * SR)
        tt = np.arange(int(1.4 * SR)) / SR
        tone = (np.sin(2 * np.pi * f * tt) + 0.35 * np.sin(2 * np.pi * 2.76 * f * tt)) * np.exp(-tt * 3.0)
        out[i:i + len(tone)] += tone[: max(0, n_samples - i)]
    pad = sum(np.sin(2 * np.pi * f * t) for f in (146.8, 185.0, 220.0)) * (0.6 + 0.4 * np.sin(2 * np.pi * 0.07 * t))
    bells = np.zeros(n_samples)
    tb = np.arange(int(0.08 * SR)) / SR
    hit = signal.sosfilt(signal.butter(2, 6000, "highpass", fs=SR, output="sos"), rng.standard_normal(len(tb))) * np.exp(-tb * 40)
    for k in range(int(total / 0.8)):
        i = int(k * 0.8 * SR)
        bells[i:i + len(hit)] += hit[: max(0, n_samples - i)]
    return 0.02 * out + 0.012 * pad + 0.02 * bells


def music_trailer(n_samples, rng, total):
    """Book-trailer bed: dark D-minor drone and pulse that build up, then a music box for the title."""
    from scipy import signal
    t = np.arange(n_samples) / SR
    grow = np.clip(t / max(1.0, total - 10), 0, 1)
    drone = sum(signal.sawtooth(2 * np.pi * f * t + k) for k, f in enumerate((73.4, 110.0, 146.8, 174.6)))
    drone = signal.sosfilt(signal.butter(2, 400 + 900 * 0.5, "lowpass", fs=SR, output="sos"), drone)
    pulse = np.zeros(n_samples)
    beat = 60 / 92 / 2
    tt = np.arange(int(0.12 * SR)) / SR
    hit = np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 30)
    for k in range(int((total - 9) / beat)):
        i = int(k * beat * SR)
        pulse[i:i + len(hit)] += hit[: max(0, n_samples - i)] * (0.5 + 0.5 * (k % 2 == 0))
    shimmer = signal.sosfilt(signal.butter(2, [5000, 9000], "bandpass", fs=SR, output="sos"),
                             rng.standard_normal(n_samples)) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.3 * t))
    tail = (t > total - 9).astype(float)
    box = music_fairy(n_samples, rng, total)
    return (0.016 * drone * (0.4 + 0.6 * grow) + 0.05 * pulse * grow + 0.004 * shimmer) * (1 - tail) + 1.6 * box * tail


def mix(n, path):
    from scipy import signal
    rng = np.random.default_rng(n)
    cfg = CONFIG.get(n, {})
    N = int(math.ceil(TOTAL * SR)) + SR // 2
    vo = np.zeros(N)
    fx = np.zeros(N)
    for b in TL:
        for line in b["lines"]:
            x = read_mono(line["m"]["wav"])
            i = int(line["t0"] * SR)
            vo[i:i + len(x)] += x[: N - i] * 0.95
    for name, et in EV:
        x = sfx(name, rng)
        i = max(0, int(et * SR))
        fx[i:i + len(x)] += x[: N - i]
    mus = cfg.get("music")
    m = (music_fairy(N, rng, TOTAL) if mus == "fairy" else music_trailer(N, rng, TOTAL) if mus == "trailer"
         else music_hustle(N, rng, TOTAL, cfg.get("bpm", 104)))
    if NOVOICE:
        vo[:] = 0.0
    # stadium murmur under the match shots
    amb = np.zeros(N)
    for b in TL:
        if b["beat"]["shot"][1].get("crowd"):
            i0, i1 = int(b["start"] * SR), min(N, int(b["end"] * SR))
            seg = signal.sosfilt(signal.butter(2, [250, 1800], "bandpass", fs=SR, output="sos"),
                                 rng.standard_normal(i1 - i0))
            amb[i0:i1] += 0.05 * seg * env(i1 - i0, 0.2, 0.2)
    venv = signal.sosfilt(signal.butter(2, 6, "lowpass", fs=SR, output="sos"), np.abs(vo))
    if NOVOICE:  # keep the music ducked where the voice will go, so a dubbed voice sits on top
        for b in TL:
            for line in b["lines"]:
                i0, i1 = int(line["t0"] * SR), min(N, int((line["t0"] + line["m"]["dur"]) * SR))
                venv[i0:i1] = np.maximum(venv[i0:i1], 0.06)
    duck = 1 - 0.55 * np.clip(venv / 0.08, 0, 1)
    fade = np.ones(N)
    endt = TL[-1]["start"]
    fade[int(endt * SR):] = np.linspace(1, 0, N - int(endt * SR))
    out = vo + fx + (m * cfg.get("music_gain", 1.0) + amb) * duck * fade
    out = out / (np.abs(out).max() + 1e-9) * 0.95
    st = np.stack([out, out], 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((st * 32767).astype(np.int16).tobytes())


def main():
    global PART
    n = int(sys.argv[1])
    PART = n
    setup(n)
    EV.extend(sfx_events(TL))
    os.makedirs(OUT, exist_ok=True)
    nf = int(math.ceil(TOTAL * FPS))
    print(f"part {n}: {TOTAL:.1f}s, {nf} frames", file=sys.stderr)
    if "--still" in sys.argv:
        from PIL import Image
        for s in sys.argv[sys.argv.index("--still") + 1].split(","):
            Image.fromarray(frame(int(float(s) * FPS))).save(os.path.join(OUT, f"p{n}_{float(s):05.1f}.png"))
        return
    wav = os.path.join(OUT, f"p{n}.wav")
    mix(n, wav)
    if "--audio-only" in sys.argv:
        return
    mp4 = os.path.join(OUT, CONFIG.get(n, {}).get("name", f"part{n}") + ".mp4")
    if NOVOICE:  # same picture, music and effects only
        silent = mp4[:-4] + "_bez_golosa.mp4"
        subprocess.run(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", mp4, "-i", wav, "-map", "0:v",
                        "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-af",
                        "loudnorm=I=-16:TP=-2:LRA=11", "-shortest", "-movflags", "+faststart", silent], check=True)
        print("done", silent, file=sys.stderr)
        return
    ff = subprocess.Popen(["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                           "-s", f"{gfx.W}x{gfx.H}", "-r", str(FPS), "-i", "-", "-i", wav, "-map", "0:v", "-map", "1:a",
                           "-c:v", "libx264", "-preset", "medium", "-crf", "22", "-maxrate", "5M", "-bufsize", "10M",
                           "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k",
                           "-af", "loudnorm=I=-14:TP=-2:LRA=11,alimiter=limit=0.8:level=false", "-ar", "48000",
                           "-movflags", "+faststart", "-shortest", mp4], stdin=subprocess.PIPE)
    from multiprocessing import Pool
    with Pool(4) as p:
        for k, fr in enumerate(p.imap(frame, range(nf), chunksize=4)):
            ff.stdin.write(fr.tobytes())
            if k % 300 == 0:
                print(f"  frame {k}/{nf}", file=sys.stderr, flush=True)
    ff.stdin.close()
    ff.wait()
    print("done", mp4, file=sys.stderr)


if __name__ == "__main__":
    main()
