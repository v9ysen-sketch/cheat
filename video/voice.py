"""TTS (Silero) + per-character processing + word alignment (faster-whisper) for every scripted line.

Voices are registered by the scripts:  VOICES[kind] = (speaker, tempo, chorus_speakers, cents, chain)
Text markup: [word] yellow, {word} red, + before a stressed vowel, «cap|say_this» shows cap, speaks say_this
(underscores in say_this become spaces).
"""
import difflib
import hashlib
import json
import os
import re
import subprocess
import sys
import wave

import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.abspath(__file__))
VO = os.path.join(HERE, "vo")
SR = 48000
VOICES = {}

MARK = re.compile(r"[\[\]{}]")
SAY = re.compile(r"[^\s\[\{]+\|")


def tts_text(text):
    t = MARK.sub("", SAY.sub("", text)).replace("«", "").replace("»", "").replace("_", " ")
    return re.sub(r"([Жж]ар)-(птиц)", r"\1 \2", t)


def caption_words(text):
    """[(word, colour)] with stress marks removed."""
    out = []
    for raw in text.split():
        col = None
        if "[" in raw:
            col = "yellow"
        if "{" in raw:
            col = "red"
        w = MARK.sub("", raw)
        if "|" in w:
            cap, said = w.split("|", 1)
            w = cap + re.match(r".*?([,.!?…:;»]*)$", said).group(1)
        w = w.replace("+", "")
        if w in ("—", "-"):
            continue
        out.append((w, col))
    return out


def norm(w):
    w = w.lower().replace("ё", "е").replace("’", "").replace("'", "").replace("ʼ", "")
    return re.sub(r"[^а-яіїєґa-z0-9]", "", w)


def read_wav(path):
    with wave.open(path) as w:
        sr = w.getframerate()
        x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float64) / 32768
    return x, sr


def write_wav(path, x, sr=SR):
    x = np.clip(x, -1, 1)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


def sox(src, dst, *fx):
    subprocess.run(["sox", src, dst, *fx], check=True, stderr=subprocess.DEVNULL)


def bp(x, lo, hi, order=2):
    return signal.sosfilt(signal.butter(order, [lo, hi], "bandpass", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, "highpass", fs=SR, output="sos"), x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, "lowpass", fs=SR, output="sos"), x)


def comp(x, thr=0.25, ratio=3.0):
    env = lp(np.abs(signal.hilbert(x)), 12)
    g = np.where(env > thr, (thr + (env - thr) / ratio) / np.maximum(env, 1e-9), 1.0)
    return x * g


def room(x, secs=0.6, mix=0.18, seed=1):
    r = np.random.default_rng(seed)
    n = int(secs * SR)
    t = np.arange(n) / SR
    ir = lp(r.standard_normal(n) * np.exp(-t * 6.9 / secs), 5000)
    ir[: int(0.01 * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum())
    wet = signal.fftconvolve(x, ir)[: len(x)]
    return x * (1 - mix) + wet * mix


def process(kind, raw_path, out_path):
    tmp = out_path + ".48k.wav"
    sox(raw_path, tmp, "rate", "-v", str(SR))
    _, _, _, cents, chain = VOICES[kind]
    if cents:
        shifted = out_path + ".pitch.wav"
        sox(tmp, shifted, "pitch", str(cents))
        os.replace(shifted, tmp)
    x, _ = read_wav(tmp)
    if chain == "dry":
        y = room(comp(hp(x, 70), 0.2, 2.5), 0.35, 0.08)
    elif chain == "stadium":
        y = comp(hp(x, 90), 0.18, 3)
        y = room(y, 1.6, 0.16, 21)
    elif chain == "phone":
        y = comp(np.tanh(bp(x, 320, 3400, 3) * 2.2) / 2.2, 0.15, 3)
    elif chain == "radio":
        y = comp(np.tanh(bp(x, 450, 2800, 4) * 3.0) / 3.0, 0.12, 4)
        y = y + 0.01 * bp(np.random.default_rng(3).standard_normal(len(y)), 1000, 5000)
    elif chain == "cold":
        y = room(comp(hp(x, 90), 0.2, 2.5), 1.4, 0.32, 9)
    elif chain == "old":
        y = room(comp(hp(x, 60), 0.2, 2.5), 0.6, 0.14, 4)
    else:
        y = x
    y = y / (np.abs(y).max() + 1e-9) * 0.9
    write_wav(out_path, y)
    os.remove(tmp)


_WM = None


def whisper_words(path, lang="ru"):
    global _WM
    from faster_whisper import WhisperModel
    if _WM is None:
        _WM = WhisperModel("small", device="cpu", compute_type="int8")
    raw = subprocess.run(["sox", path, "-t", "raw", "-r", "16000", "-c", "1", "-e", "float", "-b", "32", "-"],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, np.float32)
    segs, _ = _WM.transcribe(audio, language=lang, word_timestamps=True, beam_size=5)
    return [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]


def align(script_words, heard, dur):
    """Give every caption word a start/end time using the ASR words."""
    a = [norm(w) for w, _ in script_words]
    b = [norm(w) for w, _, _ in heard]
    times = [None] * len(a)
    sm = difflib.SequenceMatcher(a=a, b=b, autojunk=False)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            times[blk.a + k] = (heard[blk.b + k][1], heard[blk.b + k][2])
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "replace" and j2 > j1:
            s, e = heard[j1][1], heard[j2 - 1][2]
            for k in range(i1, i2):
                times[k] = (s + (e - s) * (k - i1) / (i2 - i1), s + (e - s) * (k - i1 + 1) / (i2 - i1))
    for k in range(len(times)):
        if times[k] is None:
            prev = next((times[j][1] for j in range(k - 1, -1, -1) if times[j]), 0.0)
            nxt = next((times[j][0] for j in range(k + 1, len(times)) if times[j]), dur)
            times[k] = (prev, prev + max(0.05, (nxt - prev) * 0.5))
    return times


def silero_take(text, out, speaker, tempo):
    from silero_tts import synth
    if tempo == 1.0:
        synth(text, out, speaker)
        return
    tmp = out + ".s.wav"
    synth(text, tmp, speaker)
    sox(tmp, out, "tempo", "-s", f"{tempo:.3f}")
    os.remove(tmp)


def build_line(key, kind, text):
    os.makedirs(VO, exist_ok=True)
    spec = VOICES[kind]
    h = hashlib.md5(f"{kind}|{text}|{spec}".encode()).hexdigest()[:10]
    base = os.path.join(VO, f"{key}_{h}")
    meta_p = base + ".json"
    if os.path.exists(meta_p):
        return json.load(open(meta_p))
    spk, tempo, extra = spec[0], spec[1], spec[2]
    raw = base + ".raw.wav"
    silero_take(tts_text(text), raw, spk, tempo)
    trimmed = base + ".trim.wav"
    sox(raw, trimmed, "silence", "1", "0.01", "0.15%", "reverse", "silence", "1", "0.01", "0.15%", "reverse",
        "pad", "0.03", "0.04")
    x, sr = read_wav(trimmed)
    dur = len(x) / sr
    from silero_tts import lang_of
    heard = whisper_words(trimmed, "uk" if lang_of(spk) == "ua" else "ru")
    if extra:
        acc = x.copy()
        for k, s2 in enumerate(extra):
            rk, tk, sk = base + f".l{k}.raw.wav", base + f".l{k}.trim.wav", base + f".l{k}.fit.wav"
            silero_take(tts_text(text), rk, s2, tempo)
            sox(rk, tk, "silence", "1", "0.02", "0.5%", "reverse", "silence", "1", "0.02", "0.5%", "reverse")
            yk, _ = read_wav(tk)
            sox(tk, sk, "tempo", "-s", f"{(len(yk) / sr) / dur:.4f}")
            yk, _ = read_wav(sk)
            n = min(len(acc), len(yk))
            acc[:n] += 0.8 * yk[:n]
            for p in (rk, tk, sk):
                os.remove(p)
        write_wav(trimmed, acc / (np.abs(acc).max() + 1e-9) * 0.9, sr)
    cw = caption_words(text)
    times = align(cw, heard, dur)
    out = base + ".wav"
    process(kind, trimmed, out)
    meta = dict(kind=kind, text=text, wav=out, dur=dur, heard=" ".join(w for w, _, _ in heard),
                words=[dict(w=w, c=c, s=s, e=e) for (w, c), (s, e) in zip(cw, times)])
    json.dump(meta, open(meta_p, "w"), ensure_ascii=False, indent=1)
    for p in (raw, trimmed):
        os.remove(p)
    return meta


def build_part(n):
    from script import PARTS
    return [[build_line(f"p{n}_b{bi:02d}_{k}", kind, text) for k, (kind, text) in enumerate(beat["lines"])]
            for bi, beat in enumerate(PARTS[n])]


if __name__ == "__main__":
    import voice as V  # the scripts register their voices on the imported module, not on __main__
    for n in map(int, sys.argv[1:]):
        for bi, metas in enumerate(V.build_part(n)):
            for m in metas:
                print(f"p{n} b{bi:02d} {m['kind']:4s} {m['dur']:5.2f}s | {m['heard']}", flush=True)


def external_part(n, audio_path, lang="uk"):
    """Use one recorded take of the whole script (e.g. from ElevenLabs): find every line in it by speech
    recognition, cut it out, and return metas shaped like build_part(n)."""
    from script import PARTS
    os.makedirs(VO, exist_ok=True)
    h = hashlib.md5(open(audio_path, "rb").read()).hexdigest()[:10]
    full = os.path.join(VO, f"ext{n}_{h}.wav")
    if not os.path.exists(full):
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", audio_path, "-ac", "1", "-ar", str(SR), full],
                       check=True)
    x, sr = read_wav(full)
    total = len(x) / sr
    cache = full[:-4] + ".heard.json"
    if os.path.exists(cache):
        heard = [tuple(w) for w in json.load(open(cache))]
    else:
        heard = whisper_words(full, lang)
        json.dump(heard, open(cache, "w"), ensure_ascii=False)
    flat, owner = [], []
    for bi, beat in enumerate(PARTS[n]):
        for k, (kind, text) in enumerate(beat["lines"]):
            for w in caption_words(text):
                flat.append(w)
                owner.append((bi, k))
    times = align(flat, heard, total)
    spans = {}
    for (bi, k), (s, e) in zip(owner, times):
        a, b = spans.get((bi, k), (s, e))
        spans[(bi, k)] = (min(a, s), max(b, e))
    res = []
    for bi, beat in enumerate(PARTS[n]):
        metas = []
        for k, (kind, text) in enumerate(beat["lines"]):
            s, e = spans[(bi, k)]
            s, e = max(0.0, s - 0.08), min(total, e + 0.15)
            seg = full[:-4] + f".b{bi:02d}_{k}.wav"
            sox(full, seg, "trim", f"{s:.3f}", f"{e - s:.3f}")
            ws = [dict(w=w, c=c, s=ts - s, e=te - s)
                  for (w, c), (ts, te), o in zip(flat, times, owner) if o == (bi, k)]
            metas.append(dict(kind=kind, text=text, wav=seg, dur=e - s, heard="", words=ws))
        res.append(metas)
    return res
