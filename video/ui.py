"""Scene registry and shared on-screen furniture: phone, chat bubbles, tip card, TV score bug."""
import math

import skia

from gfx import (BLACK, MED, XBOLD, H, W, blob, circle, ease_back, measure, paint, rect, rrect, skiarect, text,
                 qcurve)

SCENES = {}
NAVY_BG = "#273150"


def scene(name):
    def deco(fn):
        SCENES[name] = fn
        return fn
    return deco


def phone_frame(c, jitter=(0, 0)):
    c.save()
    c.translate(*jitter)
    rrect(c, 196, 286, 688, 1336, 86, "#000000", alpha=0.35, blur=18)
    rrect(c, 200, 280, 680, 1330, 84, "#111318")
    rrect(c, 222, 302, 636, 1286, 66, "#F4F5F7")
    c.restore()


def screen_clip(c):
    c.clipRRect(skia.RRect.MakeRectXY(skiarect(222, 302, 858, 1588), 66, 66), True)


def hands_holding(c, sleeve="#27324F", skin="#F3C6A2"):
    for sx in (-1, 1):
        x0 = W / 2 + sx * 380
        blob(c, [(x0 + sx * 220, 1980), (x0 + sx * 40, 1500), (x0 + sx * 160, 1440), (x0 + sx * 330, 1900)], sleeve)
        blob(c, [(x0 - sx * 10, 1300), (x0 + sx * 80, 1250), (x0 + sx * 130, 1360), (x0 + sx * 90, 1520),
                 (x0 + sx * 10, 1500)], skin)
        blob(c, [(x0 - sx * 40, 1250), (x0 + sx * 20, 1220), (x0 + sx * 40, 1290), (x0 - sx * 20, 1300)], skin)


def smiley(c, x, y, r):
    circle(c, x, y, r, "#FFC93C")
    circle(c, x - r * 0.35, y - r * 0.2, r * 0.12, "#5A3A00")
    circle(c, x + r * 0.35, y - r * 0.2, r * 0.12, "#5A3A00")
    qcurve(c, (x - r * 0.5, y + r * 0.2), (x, y + r * 0.75), (x + r * 0.5, y + r * 0.2), "#5A3A00", r * 0.12)


def chat_header(c, title, sub, letter="?", col="#40A6B8"):
    c.save()
    screen_clip(c)
    rect(c, 222, 302, 636, 150, "#FFFFFF")
    rect(c, 222, 450, 636, 2, "#E2E5EA")
    text(c, "‹", 255, 400, MED, 64, "#2F6BD8", align="left")
    circle(c, 330, 380, 38, col)
    text(c, letter, 330, 393, BLACK, 32 if len(letter) > 1 else 40, "#FFFFFF")
    text(c, title, 385, 375, XBOLD, 36, "#1E1E1E", align="left")
    text(c, sub, 385, 415, MED, 26, "#8A93A3", align="left")
    c.restore()


def bubble(c, x, y, w, name, ncol, msg, hl=None, alpha=1.0, smile=False, size=32):
    lines = msg.split("\n")
    h = 70 + 44 * len(lines) + 6
    rrect(c, x, y, w, h, 26, "#FFFFFF", alpha=alpha)
    if hl:
        c.drawRRect(skia.RRect.MakeRectXY(skiarect(x - 6, y - 6, x + w + 6, y + h + 6), 30, 30),
                    paint(hl, stroke=6, alpha=alpha))
    yy = y + 44
    text(c, name, x + 26, yy, XBOLD, 28, ncol, align="left", alpha=alpha)
    yy += 44
    wpx = 0
    for ln in lines:
        wpx = text(c, ln, x + 26, yy, MED, size, "#1E1E1E", align="left", alpha=alpha)
        yy += 44
    if smile:
        smiley(c, x + 26 + wpx + 26, yy - 56, 16)
    return h


def tip_card(c, t, n, txt, head_col="#2F6BD8", footer="СОВЕТЫ О ВЫЖИВАНИИ", title=None):
    k = ease_back(t / 0.3)
    if k <= 0.01:
        return
    c.save()
    c.translate(540, 760)
    c.rotate(-3)
    c.scale(k, k)
    rrect(c, -400, -340, 800, 660, 30, "#000000", alpha=0.4, blur=14)
    rrect(c, -400, -340, 800, 660, 30, "#FFF8E7")
    rrect(c, -400, -340, 800, 160, 30, head_col)
    rect(c, -400, -210, 800, 30, head_col)
    text(c, title or f"СОВЕТ №{n}", 0, -236, BLACK, 74, "#FFFFFF")
    lines = txt.split("\n")
    size = 86
    while max(measure(x, BLACK, size) for x in lines) > 720 and size > 40:
        size -= 2
    y0 = 40 - (len(lines) - 1) * size * 0.6
    for i, ln in enumerate(lines):
        text(c, ln, 0, y0 + i * size * 1.18 + size * 0.35, BLACK, size, "#1A1A1A")
    if footer:
        text(c, footer, 0, 280, XBOLD, 30, "#9A8F7A")
    c.restore()


def score_bug(c, t, home="ДНП", away="МУР", hs=0, as_=0, minute="1'", home_col="#1E5AA8", away_col="#8A1E1E"):
    """TV-style score in the top-left corner."""
    x, y = 40, 70
    rrect(c, x, y, 470, 70, 14, "#0E1220", alpha=0.88)
    rrect(c, x + 8, y + 8, 18, 54, 6, home_col)
    text(c, home, x + 40, y + 48, BLACK, 32, "#FFFFFF", align="left")
    rrect(c, x + 150, y + 10, 130, 50, 10, "#FFFFFF")
    text(c, f"{hs} : {as_}", x + 215, y + 48, BLACK, 34, "#0E1220")
    text(c, away, x + 296, y + 48, BLACK, 32, "#FFFFFF", align="left")
    rrect(c, x + 400, y + 8, 18, 54, 6, away_col)
    rrect(c, x + 478, y + 10, 100, 50, 10, "#E53935")
    text(c, minute, x + 528, y + 48, BLACK, 28, "#FFFFFF")
    if (t * 2) % 2 < 1:
        circle(c, x + 440, y + 35, 6, "#E53935")


def wobble(t, a=4, f=1.3):
    return a * math.sin(t * f)


def hud(c, t, dur, place=None, meter=None, meter_to=None, meter_name="СИЛА ВОГНЮ", count=None):
    """Series-style overlay: time/place chip, a meter and a counter pill."""
    from gfx import smooth
    if place:
        w = measure(place, XBOLD, 26) + 70
        rrect(c, 40, 92, w, 48, 24, "#000000", alpha=0.55)
        circle(c, 66, 116, 8, "#E53935", alpha=0.6 + 0.4 * math.sin(t * 5))
        text(c, place, 84, 126, XBOLD, 26, "#FFFFFF", align="left")
    if meter is not None:
        v = meter if meter_to is None else meter + (meter_to - meter) * smooth(0.2, dur * 0.8, t)
        rrect(c, 40, 152, 300, 54, 14, "#000000", alpha=0.55)
        text(c, meter_name, 56, 176, XBOLD, 18, "#E8E8E8", align="left")
        rrect(c, 56, 186, 200, 10, 5, "#3A3A3A")
        col = "#5BD67A" if v > 60 else ("#F2C14E" if v > 35 else "#E53935")
        rrect(c, 56, 186, max(4, 200 * v / 100), 10, 5, col)
        text(c, f"{int(v)}%", 322, 198, BLACK, 22, "#FFFFFF", align="right")
    if count:
        k = smooth(0.15, 0.4, t)
        size = 28
        while measure(count, XBOLD, size) > 900 and size > 18:
            size -= 2
        w = measure(count, XBOLD, size) + 60
        rrect(c, 540 - w / 2, 1640, w, 56, 28, "#1A120C", alpha=0.8 * k)
        rrect(c, 540 - w / 2, 1640, w, 56, 28, "#F2C14E", stroke=3, alpha=k)
        text(c, count, 540, 1678, XBOLD, size, "#F2C14E", alpha=k)
