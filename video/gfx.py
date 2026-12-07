"""Drawing helpers on top of skia: colours, shapes, text, stickers, captions."""
import os
from functools import lru_cache

import skia

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(HERE, "fonts")
W, H = 1080, 1920


def hexc(h, a=255):
    h = h.lstrip("#")
    return skia.Color(int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), int(a))


@lru_cache(None)
def face(name):
    return skia.Typeface.MakeFromFile(os.path.join(FONTS, name))


@lru_cache(None)
def font(name, size):
    f = skia.Font(face(name), size)
    f.setEdging(skia.Font.Edging.kAntiAlias)
    f.setSubpixel(True)
    return f


def paint(color, stroke=None, alpha=None, blur=None, cap="round", shader=None):
    p = skia.Paint(AntiAlias=True)
    p.setColor(color if isinstance(color, int) else hexc(color))
    if alpha is not None:
        p.setAlphaf(max(0.0, min(1.0, alpha)))
    if stroke:
        p.setStyle(skia.Paint.kStroke_Style)
        p.setStrokeWidth(stroke)
        p.setStrokeCap(skia.Paint.kRound_Cap if cap == "round" else skia.Paint.kButt_Cap)
        p.setStrokeJoin(skia.Paint.kRound_Join)
    if blur:
        p.setMaskFilter(skia.MaskFilter.MakeBlur(skia.kNormal_BlurStyle, blur))
    if shader is not None:
        p.setShader(shader)
    return p


def skiarect(l, t_, r, b):
    return skia.Rect.MakeLTRB(l, t_, r, b)


def circle(c, x, y, r, col, **kw):
    c.drawCircle(x, y, r, paint(col, **kw))


def oval(c, cx, cy, rx, ry, col, **kw):
    c.drawOval(skia.Rect.MakeLTRB(cx - rx, cy - ry, cx + rx, cy + ry), paint(col, **kw))


def rect(c, x, y, w, h, col, **kw):
    c.drawRect(skia.Rect.MakeXYWH(x, y, w, h), paint(col, **kw))


def rrect(c, x, y, w, h, r, col, **kw):
    c.drawRRect(skia.RRect.MakeRectXY(skia.Rect.MakeXYWH(x, y, w, h), r, r), paint(col, **kw))


def poly(c, pts, col, close=True, **kw):
    p = skia.Path()
    p.moveTo(*pts[0])
    for q in pts[1:]:
        p.lineTo(*q)
    if close:
        p.close()
    c.drawPath(p, paint(col, **kw))


def smooth_path(pts, close=True):
    """Catmull-Rom through pts -> cubic skia path."""
    n = len(pts)
    p = skia.Path()
    p.moveTo(*pts[0])
    rng = range(n) if close else range(n - 1)
    for i in rng:
        p0 = pts[(i - 1) % n] if close or i > 0 else pts[i]
        p1 = pts[i]
        p2 = pts[(i + 1) % n]
        p3 = pts[(i + 2) % n] if close or i + 2 < n else p2
        c1 = (p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6)
        c2 = (p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6)
        p.cubicTo(*c1, *c2, *p2)
    if close:
        p.close()
    return p


def blob(c, pts, col, **kw):
    c.drawPath(smooth_path(pts), paint(col, **kw))


def curve(c, pts, col, width, **kw):
    c.drawPath(smooth_path(pts, close=False), paint(col, stroke=width, **kw))


def qcurve(c, a, ctrl, b, col, width, **kw):
    p = skia.Path()
    p.moveTo(*a)
    p.quadTo(*ctrl, *b)
    c.drawPath(p, paint(col, stroke=width, **kw))


def lin_grad(x0, y0, x1, y1, cols, pos=None):
    return skia.GradientShader.MakeLinear([skia.Point(x0, y0), skia.Point(x1, y1)],
                                          [hexc(h) if isinstance(h, str) else h for h in cols], pos)


def rad_grad(cx, cy, r, cols, pos=None):
    return skia.GradientShader.MakeRadial(skia.Point(cx, cy), r,
                                          [hexc(h) if isinstance(h, str) else h for h in cols], pos)


def vignette(c, strength=0.55, col="#000000"):
    p = skia.Paint(AntiAlias=True)
    p.setShader(rad_grad(W / 2, H / 2, H * 0.62, [hexc(col, 0), hexc(col, 0), hexc(col, int(255 * strength))],
                         [0.0, 0.55, 1.0]))
    c.drawRect(skia.Rect.MakeWH(W, H), p)


def text(c, s, x, y, fname, size, col, align="center", stroke=0, stroke_col="#000000", alpha=1.0, shadow=False):
    f = font(fname, size)
    w = f.measureText(s)
    if align == "center":
        x -= w / 2
    elif align == "right":
        x -= w
    if shadow:
        c.drawString(s, x + 3, y + 6, f, paint("#000000", alpha=0.35 * alpha, blur=6))
    if stroke:
        c.drawString(s, x, y, f, paint(stroke_col, stroke=stroke, alpha=alpha))
    c.drawString(s, x, y, f, paint(col, alpha=alpha))
    return w


def measure(s, fname, size):
    return font(fname, size).measureText(s)


BLACK = "Montserrat-Black.ttf"
XBOLD = "Montserrat-ExtraBold.ttf"
SEMI = "Montserrat-SemiBold.ttf"
MED = "Montserrat-Medium.ttf"
HAND = "Caveat-var.ttf"

STICKER = {
    "yellow": ("#FFD23F", "#1E1E1E"),
    "orange": ("#F59A2C", "#FFFFFF"),
    "red": ("#E53935", "#FFFFFF"),
    "blue": ("#2F6BD8", "#FFFFFF"),
    "green": ("#2EBD59", "#FFFFFF"),
}
CAP_COL = {None: "#FFFFFF", "yellow": "#FFC93C", "red": "#FF3B30"}


def ease_back(x):
    x = min(max(x, 0.0), 1.0)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2


def smooth(a, b, t):
    if b <= a:
        return 1.0 if t >= b else 0.0
    x = min(max((t - a) / (b - a), 0.0), 1.0)
    return x * x * (3 - 2 * x)


def at(c, x, y, s, fn, *a, **k):
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    fn(c, *a, **k)
    c.restore()


def sticker(c, s, kind, x, y, angle=-5, t=1.0, size=44):
    """Rotated label that pops in over 0.18 s (t = seconds since it appeared)."""
    k = ease_back(t / 0.18)
    if k <= 0.01:
        return
    bg, fg = STICKER[kind]
    w = measure(s, BLACK, size) + 50
    h = size * 1.55
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(k, k)
    rrect(c, -w / 2 + 4, -h / 2 + 8, w, h, 10, "#000000", alpha=0.25, blur=4)
    rrect(c, -w / 2, -h / 2, w, h, 10, bg)
    text(c, s, 0, size * 0.36, BLACK, size, fg)
    c.restore()


def chip(c, s, x=W / 2, y=150, size=34, alpha=1.0):
    w = measure(s, XBOLD, size) + 56
    h = size * 1.7
    rrect(c, x - w / 2, y - h / 2, w, h, 14, "#1C2230", alpha=0.72 * alpha)
    text(c, s, x, y + size * 0.36, XBOLD, size, "#FFFFFF", alpha=alpha)


def caption(c, words, t, y=1285, size=78, maxw=960):
    """words: [(text, colour, start)] of the current phrase; shows the ones already spoken."""
    shown = [(w, col) for (w, col, s) in words if s <= t + 0.02]
    if not shown:
        return
    space = measure(" ", BLACK, size) * 0.9
    sizes = size
    full = " ".join(w for w, _, _ in words).upper()
    while measure(full, BLACK, sizes) + space > maxw and sizes > 40:
        sizes -= 2
    ws = [(w.upper(), col) for w, col in shown]
    total = sum(measure(w, BLACK, sizes) for w, _ in ws) + space * (len(ws) - 1)
    x = W / 2 - total / 2
    last_t = max(s for (_, _, s) in words if s <= t + 0.02)
    pop = 1.0 + 0.06 * (1 - smooth(last_t, last_t + 0.12, t))
    c.save()
    c.translate(W / 2, y)
    c.scale(pop, pop)
    c.translate(-W / 2, -y)
    for w, col in ws:
        ww = measure(w, BLACK, sizes)
        text(c, w, x, y, BLACK, sizes, CAP_COL[col], align="left", stroke=12, stroke_col="#1A1A1A", shadow=True)
        x += ww + space
    c.restore()
