"""Silero v5 Russian TTS (official model from models.silero.ai, downloaded with the user's approval).

The model file is not kept in git: models/silero/v5_ru.pt (see README.md).
"""
import os
import sys
import wave

import numpy as np
import torch

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = os.path.join(HERE, "models", "silero", "v5_ru.pt")
_m = None


def model():
    global _m
    if _m is None:
        torch.set_num_threads(4)
        imp = torch.package.PackageImporter(MODEL)
        _m = imp.load_pickle("tts_models", "model")
        _m.to(torch.device("cpu"))
    return _m


def synth(text, out, speaker="xenia", sr=48000):
    audio = model().apply_tts(text=text, speaker=speaker, sample_rate=sr, put_accent=True, put_yo=True)
    x = audio.numpy()
    x = np.clip(x / (np.abs(x).max() + 1e-9) * 0.9, -1, 1)
    with wave.open(out, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


if __name__ == "__main__":
    print("speakers:", getattr(model(), "speakers", None))
    if len(sys.argv) > 2:
        os.makedirs(os.path.join(HERE, "vo_test"), exist_ok=True)
        for spk in sys.argv[2:]:
            synth(sys.argv[1], os.path.join(HERE, "vo_test", f"silero_{spk}.wav"), spk)
            print("wrote", spk)
