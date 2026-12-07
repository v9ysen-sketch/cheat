# Video engine (TikTok series)

Small pipeline that turns a script into a vertical 1080×1920 cartoon video with voices and captions.

* `gfx.py` – skia drawing helpers, stickers, captions
* `people.py` – cartoon people (busts and full-body football players)
* `ui.py` – scene registry, phone/chat/tip card/TV score bug
* `voice.py` – Silero TTS per character, faster-whisper word alignment, voice effects
* `build.py` – timeline, frames, sound effects, music, mix, ffmpeg encode
* `script.py` – `B()` beat helper; series modules register `PARTS` and `CONFIG`
* `football_script.py`, `football_art.py` – the film «Днепр — Муравейник» (part 701)

## Setup (fresh container)

```
apt-get install -y libegl1 libgl1 sox libsox-fmt-all ffmpeg
pip install skia-python numpy scipy pillow faster-whisper
pip install torch --index-url https://download.pytorch.org/whl/cpu
mkdir -p models/silero && curl -L -o models/silero/v5_ru.pt https://models.silero.ai/models/tts/ru/v5_ru.pt
```

The Silero model is licensed CC BY-NC 4.0 (non-commercial).  Fonts in `fonts/` are SIL OFL.

## Use

```
python3 voice.py 701          # synthesise and align every line (cached in vo/)
python3 tbeats.py 701 chk.png # one frame per beat, to check the layout
python3 build.py 701          # renders out/dnepr_muraveynik.mp4
```
