"""Cartoon people: a bust drawn around the head centre (0,0); the body runs down to y=700.

Characters are data in CHAR (skin, outfit, hair...).  person() draws the bust, player() adds legs and
football poses.  Expressions: neutral smile laugh smirk scared curious shock sad worried angry stern
determined blank confused sleep.
"""
import math
import random

from gfx import BLACK, blob, circle, curve, oval, poly, qcurve, rect, rrect, smooth_path, paint, text

CHEEK = "#F2A0A0"
CHAR = {}
FLIP = False   # set while a player is drawn mirrored, so shirt text stays readable


def _text(c, s, x, y, *a, **k):
    if FLIP:
        c.save()
        c.translate(x, 0)
        c.scale(-1, 1)
        text(c, s, 0, y, *a, **k)
        c.restore()
    else:
        text(c, s, x, y, *a, **k)


def darker(hx, k=0.8):
    hx = hx.lstrip("#")
    r, g, b = (int(hx[i:i + 2], 16) for i in (0, 2, 4))
    return "#%02x%02x%02x" % (min(255, int(r * k)), min(255, int(g * k)), min(255, int(b * k)))


def add(who, skin="#F3C6A2", top="#2F6BD8", hair="#5A3A24", style="short", outfit="tee", eyes="#6B4A32",
        **extra):
    CHAR[who] = dict(skin=skin, top=top, hair=hair, style=style, outfit=outfit, eyes=eyes, **extra)


# ------------------------------------------------------------------ clothes

def _body(c, ch):
    col = ch["top"]
    blob(c, [(-60, 150), (-205, 210), (-262, 360), (-282, 700), (282, 700), (262, 360), (205, 210), (60, 150)], col)
    o = ch["outfit"]
    if o == "kit":
        sec = ch.get("second", "#FFFFFF")
        for sx in (-1, 1):
            blob(c, [(sx * 205, 210), (sx * 262, 360), (sx * 282, 520), (sx * 220, 520), (sx * 200, 330),
                     (sx * 160, 220)], sec)
        if ch.get("stripes"):
            for k in (-2, -1, 0, 1, 2):
                rect(c, k * 80 - 18, 190, 36, 510, sec, alpha=0.9)
        poly(c, [(-58, 150), (58, 150), (0, 230)], darker(ch["skin"], 0.9))
        curve(c, [(-62, 150), (0, 236), (62, 150)], sec, 12)
        if ch.get("num"):
            _text(c, str(ch["num"]), 0, 470, BLACK, 140, sec, stroke=6, stroke_col=darker(col, 0.7))
        if ch.get("logo"):
            circle(c, 120, 270, 34, sec)
            _text(c, ch["logo"], 120, 284, BLACK, 32, col)
        if ch.get("captain"):
            rrect(c, -282, 380, 70, 70, 8, "#F2C14E")
            _text(c, "C", -247, 432, BLACK, 50, "#1A1A1A")
    elif o == "gk":
        for k in range(4):
            curve(c, [(-250, 330 + k * 90), (0, 350 + k * 90), (250, 330 + k * 90)], darker(col, 0.8), 8, alpha=0.6)
        curve(c, [(-62, 150), (0, 236), (62, 150)], "#1A1A1A", 12)
        poly(c, [(-58, 152), (58, 152), (0, 226)], darker(ch["skin"], 0.9))
        if ch.get("num"):
            _text(c, str(ch["num"]), 0, 470, BLACK, 140, "#1A1A1A")
    elif o == "hoodie":
        blob(c, [(-140, 128), (140, 128), (158, 205), (0, 228), (-158, 205)], darker(col, 0.82))
        for sx in (-1, 1):
            curve(c, [(sx * 34, 200), (sx * 40, 260), (sx * 36, 320)], "#F4F4F2", 6)
        rrect(c, -160, 470, 320, 170, 40, darker(col, 0.88))
    elif o == "tee":
        blob(c, [(-74, 146), (74, 146), (60, 196), (0, 214), (-60, 196)], darker(col, 0.8))
        blob(c, [(-56, 150), (56, 150), (44, 184), (0, 196), (-44, 184)], darker(ch["skin"], 0.92))
    elif o == "track":
        for sx in (-1, 1):
            curve(c, [(sx * 120, 190), (sx * 230, 300), (sx * 270, 700)], "#FFFFFF", 14)
        rect(c, -6, 170, 12, 530, "#B8B8B8")
        curve(c, [(-50, 150), (-20, 300), (20, 360)], "#2A2A2A", 4)
        curve(c, [(50, 150), (20, 300), (20, 360)], "#2A2A2A", 4)
        rrect(c, 0, 350, 54, 26, 10, "#C9CED8")
    elif o == "ref":
        poly(c, [(-58, 150), (58, 150), (0, 230)], "#1A1A1A")
        for sx in (-1, 1):
            rect(c, sx * 120 - 30, 260, 60, 40, "#F2C14E" if sx < 0 else "#E53935")
        curve(c, [(-50, 150), (-20, 300), (20, 360)], "#C9CED8", 4)
        rrect(c, 0, 350, 54, 26, 10, "#C9CED8")
    elif o == "suit":
        poly(c, [(-56, 150), (56, 150), (0, 330)], "#F4F4F2")
        poly(c, [(-14, 166), (14, 166), (20, 320), (0, 344), (-20, 320)], ch.get("tie", "#C62828"))
        for sx in (-1, 1):
            poly(c, [(sx * 56, 150), (sx * 120, 172), (sx * 40, 430), (sx * 10, 340)], darker(col, 0.8))


# ------------------------------------------------------------------ hair

def _hair_back(c, ch, t):
    hc, st = ch["hair"], ch["style"]
    if st == "curly":
        rnd = random.Random(int(hc[1:3], 16))
        for k in range(15):
            a = math.pi * (0.95 + 1.1 * k / 14)
            circle(c, math.cos(a) * 106, math.sin(a) * 102 - 12, rnd.uniform(28, 36), hc)
    elif st == "long":
        blob(c, [(-118, -10), (-112, -118), (0, -152), (112, -118), (118, -10), (130, 240), (60, 260), (-60, 260),
                 (-130, 240)], hc)
    elif st == "bald":
        for sx in (-1, 1):
            blob(c, [(sx * 94, -54), (sx * 114, 0), (sx * 106, 56), (sx * 86, 12)], hc)
    elif st not in ("buzz", "crop"):
        blob(c, [(-110, -10), (-106, -112), (0, -150), (106, -112), (110, -10), (98, 40), (-98, 40)], hc)


def _hair_front(c, ch, t):
    hc, st = ch["hair"], ch["style"]
    if st == "side":
        blob(c, [(-106, -20), (-102, -104), (-30, -146), (50, -140), (104, -100), (108, -30), (80, -72), (30, -92),
                 (-40, -84), (-84, -56)], hc)
    elif st == "spiky":
        poly(c, [(-108, -16), (-106, -96), (-74, -138), (-22, -156), (32, -150), (82, -130), (108, -88), (108, -16),
                 (88, -58), (72, -34), (54, -76), (22, -52), (2, -84), (-30, -50), (-52, -82), (-82, -40)], hc)
    elif st == "fringe":
        blob(c, [(-108, -14), (-104, -112), (0, -150), (104, -112), (108, -14), (80, -46), (30, -56), (-30, -56),
                 (-80, -46)], hc)
    elif st == "buzz":
        blob(c, [(-102, -30), (-98, -100), (0, -128), (98, -100), (102, -30), (60, -66), (0, -72), (-60, -66)], hc,
             alpha=0.85)
    elif st == "crop":
        blob(c, [(-94, -70), (-88, -104), (-40, -122), (0, -126), (40, -122), (88, -104), (94, -70), (60, -86),
                 (0, -92), (-60, -86)], hc)
    elif st == "curly":
        for k in range(7):
            circle(c, -84 + k * 28, -110 + (k % 2) * 12, 28, hc)
    elif st == "long":
        blob(c, [(-108, -20), (-104, -112), (0, -146), (104, -112), (108, -20), (70, -56), (0, -66), (-70, -56)], hc)
    elif st == "bald":
        oval(c, -30, -80, 30, 14, "#FFFFFF", alpha=0.3)
    elif st == "cap":
        blob(c, [(-108, -40), (-104, -110), (0, -150), (104, -110), (108, -40)], ch.get("cap", "#1A1A1A"))
        blob(c, [(-20, -60), (150, -70), (160, -40), (-20, -36)], darker(ch.get("cap", "#1A1A1A"), 0.8))
    else:
        blob(c, [(-104, -20), (-100, -100), (0, -130), (100, -100), (104, -20), (60, -72), (-60, -72)], hc)
    if ch.get("glasses"):
        for sx in (-1, 1):
            circle(c, sx * 40, 4, 32, "#3A3A3A", stroke=5)
        rect(c, -10, -2, 20, 5, "#3A3A3A")
    if ch.get("mustache"):
        blob(c, [(-60, 42), (-20, 32), (0, 38), (20, 32), (60, 42), (52, 60), (20, 54), (0, 50), (-20, 54),
                 (-52, 60)], ch.get("mustache"))
    if ch.get("headband"):
        rrect(c, -108, -84, 216, 26, 12, ch["headband"])


# ------------------------------------------------------------------ face

def _eyes(c, ch, expr, look):
    iris = ch["eyes"]
    wide = expr in ("scared", "shock", "blank")
    bc = ch.get("brows", darker(ch["hair"], 0.8) if ch["style"] != "bald" else "#9A9A9A")
    for sx in (-1, 1):
        ex = sx * 40
        if expr == "sleep":
            qcurve(c, (ex - 22, 6), (ex, 16), (ex + 22, 6), "#2B2B2B", 5)
            continue
        rx, ry = (30, 30) if wide else (27, 24)
        oval(c, ex, 4, rx, ry, "#FFFFFF")
        pr = 6 if expr == "blank" else (10 if wide else 13)
        ix, iy = ex + look[0] * 8, 6 + look[1] * 6
        if expr != "blank":
            circle(c, ix, iy, pr + 5, iris)
        circle(c, ix, iy, pr, "#111111")
        circle(c, ix - 4, iy - 5, 3.5, "#FFFFFF")
        oval(c, ex, 4, rx, ry, "#2B2B2B", stroke=2.5)
        if expr in ("smile", "laugh"):
            qcurve(c, (ex - rx, 14), (ex, 4), (ex + rx, 14), ch["skin"], 8)
        bw = 7
        if expr in ("angry", "stern", "determined"):
            qcurve(c, (sx * 16, -32), (sx * 40, -40), (sx * 66, -52), bc, bw)
        elif expr in ("sad", "worried", "scared"):
            qcurve(c, (sx * 16, -48), (sx * 40, -46), (sx * 64, -36), bc, bw)
        elif expr == "shock":
            qcurve(c, (sx * 18, -54), (sx * 40, -66), (sx * 64, -54), bc, bw)
        elif expr in ("smirk", "curious") and sx > 0:
            qcurve(c, (sx * 18, -50), (sx * 40, -66), (sx * 64, -54), bc, bw)
        elif expr == "confused" and sx < 0:
            qcurve(c, (sx * 18, -50), (sx * 40, -64), (sx * 64, -52), bc, bw)
        else:
            qcurve(c, (sx * 18, -44), (sx * 40, -52), (sx * 64, -44), bc, bw)


def _mouth(c, ch, expr):
    lip = "#A2363D"
    if expr == "smile":
        qcurve(c, (-30, 56), (0, 78), (30, 56), lip, 6)
    elif expr in ("laugh", "shout"):
        p = smooth_path([(-40, 48), (0, 56), (40, 48), (24, 84 + (10 if expr == "shout" else 0)), (0, 92),
                         (-24, 84 + (10 if expr == "shout" else 0))])
        c.drawPath(p, paint("#6E1E24"))
        oval(c, 0, 82, 14, 8, "#D9636A")
    elif expr == "smirk":
        qcurve(c, (-26, 64), (6, 70), (32, 50), lip, 6)
    elif expr == "scared":
        oval(c, 0, 64, 10, 12, "#6E2A24")
    elif expr == "curious":
        qcurve(c, (-18, 62), (0, 70), (18, 60), lip, 5)
    elif expr == "shock":
        oval(c, 0, 66, 16, 22, "#5A2A22")
    elif expr in ("sad", "worried", "angry"):
        qcurve(c, (-24, 70), (0, 58), (24, 70), lip, 6)
    elif expr in ("stern", "determined", "blank"):
        qcurve(c, (-22, 64), (0, 64), (22, 64), lip, 6)
    elif expr == "confused":
        curve(c, [(-24, 66), (-8, 60), (8, 68), (24, 62)], lip, 5)
    elif expr == "sleep":
        qcurve(c, (-14, 64), (0, 68), (14, 64), lip, 4)
    else:
        qcurve(c, (-20, 62), (0, 70), (20, 62), lip, 5)


def person(c, who, expr="neutral", t=0.0, look=(0, 0)):
    ch = CHAR[who]
    _hair_back(c, ch, t)
    rect(c, -36, 85, 72, 90, darker(ch["skin"], 0.92))
    _body(c, ch)
    _head(c, ch, expr, t, look)


def _slim_body(c, ch):
    """Narrow shirt for the full-body players."""
    col = ch["top"]
    sec = ch.get("second", "#FFFFFF")
    pts = [(-50, 150), (-150, 190), (-165, 360), (-150, 690), (150, 690), (165, 360), (150, 190), (50, 150)]
    blob(c, pts, col)
    if ch.get("stripes"):
        c.save()
        c.clipPath(smooth_path(pts), doAntiAlias=True)
        for k in (-2, -1, 0, 1, 2):
            rect(c, k * 64 - 14, 150, 28, 560, sec, alpha=0.9)
        c.restore()
    curve(c, [(-52, 150), (0, 222), (52, 150)], sec if ch["outfit"] == "kit" else "#1A1A1A", 12)
    if ch.get("num"):
        _text(c, str(ch["num"]), 0, 470, BLACK, 130, sec if ch["outfit"] == "kit" else "#1A1A1A",
              stroke=6, stroke_col=darker(col, 0.7))
    if ch.get("captain"):
        rrect(c, -205, 300, 56, 56, 8, "#F2C14E")
        _text(c, "C", -177, 342, BLACK, 40, "#1A1A1A")


def _head(c, ch, expr, t, look):
    skin = ch["skin"]
    oval(c, -98, 8, 20, 28, skin)
    oval(c, 98, 8, 20, 28, skin)
    oval(c, 0, 0, 100, 112, skin)
    _eyes(c, ch, expr, look)
    qcurve(c, (-6, 26), (0, 32), (8, 24), darker(skin, 0.8), 4)
    _mouth(c, ch, expr)
    circle(c, -62, 36, 17, CHEEK, alpha=0.5)
    circle(c, 62, 36, 17, CHEEK, alpha=0.5)
    if ch.get("freckles"):
        rnd = random.Random(2)
        for k in range(12):
            sx = -1 if k < 6 else 1
            circle(c, sx * rnd.uniform(40, 76), rnd.uniform(18, 46), 3.2, "#C77A4A", alpha=0.7)
    _hair_front(c, ch, t)
    if ch.get("stubble"):
        rnd = random.Random(2)
        for _ in range(40):
            x, y = rnd.uniform(-60, 60), rnd.uniform(70, 106)
            if (x / 70) ** 2 + ((y - 30) / 80) ** 2 < 1.2:
                circle(c, x, y, 1.8, "#4A3A30", alpha=0.6)


# ------------------------------------------------------------------ full body / football poses

def _leg(c, x, y, ang, ch, length=300):
    """Leg hanging from hip (x,y), rotated by ang degrees (0 = straight down)."""
    c.save()
    c.translate(x, y)
    c.rotate(ang)
    shorts = ch.get("shorts", "#1A1A1A")
    socks = ch.get("socks", ch["top"])
    rrect(c, -34, -10, 68, 110, 16, shorts)
    rect(c, -26, 90, 52, length - 150, ch["skin"])
    rect(c, -28, length - 70, 56, 70, socks)
    blob(c, [(-34, length - 10), (40, length - 14), (62, length + 20), (-34, length + 24)], ch.get("boots", "#111111"))
    c.restore()


def _arm(c, sx, ang, ch, length=330):
    c.save()
    c.translate(sx * 150, 220)
    c.rotate(ang)
    rrect(c, -36, -20, 72, length * 0.55, 30, ch["top"])
    rect(c, -26, length * 0.5, 52, length * 0.4, ch["skin"])
    col = ch.get("gloves")
    circle(c, 0, length * 0.95, 40 if col else 32, col or ch["skin"])
    c.restore()


def player(c, who, expr="neutral", t=0.0, pose="stand", look=(0, 0), k=0.0):
    """Full body, head centre at (0,0), feet at about y=1020.  pose: stand run kick dive celebrate jump."""
    ch = CHAR[who]
    lp, rp = 0, 0
    la, ra = 18, -18
    if pose == "run":
        s = math.sin(t * 12)
        lp, rp = 28 * s, -28 * s
        la, ra = -40 * s, 40 * s
    elif pose == "kick":
        rp = -90 * k
        lp = 8
        la, ra = 50, -30
    elif pose == "celebrate":
        la, ra = 150, -150
        lp, rp = 12 * math.sin(t * 10), -12 * math.sin(t * 10)
    elif pose == "dive":
        la, ra = 170, -170
        lp, rp = -15, 15
    elif pose == "jump":
        la, ra = 160, -160
        lp, rp = -20, 20
    _hair_back(c, ch, t)
    _leg(c, -60, 680, lp, ch)
    _leg(c, 60, 680, rp, ch)
    _arm(c, -1, la, ch)
    _arm(c, 1, ra, ch)
    rect(c, -36, 85, 72, 90, darker(ch["skin"], 0.92))
    _slim_body(c, ch)
    _head(c, ch, expr, t, look)


def ball(c, x, y, r=26, spin=0.0):
    circle(c, x, y + r * 0.9, r * 0.9, "#000000", alpha=0.15, blur=4)
    circle(c, x, y, r, "#FAFAFA")
    c.save()
    c.translate(x, y)
    c.rotate(spin)
    pts = [(math.cos(a * 2 * math.pi / 5 - math.pi / 2) * r * 0.42, math.sin(a * 2 * math.pi / 5 - math.pi / 2) * r * 0.42)
           for a in range(5)]
    poly(c, pts, "#1A1A1A")
    for a in range(5):
        ang = a * 2 * math.pi / 5 - math.pi / 2
        circle(c, math.cos(ang) * r * 0.95, math.sin(ang) * r * 0.95, r * 0.22, "#1A1A1A")
    c.restore()
    circle(c, x, y, r, "#2A2A2A", stroke=2)
