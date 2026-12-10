"""Beat helper and the table of all parts.  Each series module adds to PARTS and CONFIG on import."""


def B(shot, *lines, stickers=(), header=None, sfx=(), pad=0.35, hold=0.0, chip=None, endcard=None, score=None,
      card=None, card_y=1460, hud=None):
    """One shot: (scene_name, kwargs), voice lines (kind, text), stickers (text, colour, at_fraction[, (x, y, angle)]),
    sfx (name, seconds_or_'word:слово'), optional TV score bug dict."""
    return dict(shot=shot, lines=list(lines), stickers=list(stickers), header=header, sfx=list(sfx), pad=pad,
                hold=hold, chip=chip, endcard=endcard, score=score, card=card, card_y=card_y, hud=hud)


PARTS = {}
CONFIG = {}   # n -> dict(name=..., speed=..., pad_scale=..., music=..., ambience=...)

import football_script  # noqa: E402,F401  (registers «Днепр — Муравейник»)
import ua_script  # noqa: E402,F401  (registers «Жар-птиця. Моє продовження»)
