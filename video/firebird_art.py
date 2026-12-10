"""«Жар-птиця. Моє продовження»: the Firebird (Petrykivka-style), the crows, the sorceress, the winter city.

Registers u_* scenes.
"""
import math
import random

import people as P
from gfx import (BLACK, HAND, MED, SEMI, XBOLD, H, W, at, blob, circle, curve, ease_back, hexc, lin_grad, measure,
                 oval, paint, poly, qcurve, rad_grad, rect, rrect, skiarect, smooth, smooth_path, text, vignette)
from ui import scene

BLUE, PURPLE, TEAL, ORANGE, GOLD, RED = "#2B3A9A", "#7A3AB8", "#2A9AB0", "#F07A1A", "#F2C14E", "#D6453B"
NIGHT = ("#070B22", "#1A2456")

P.add("witch", skin="#F0D2BE", hair="#C4C4C4", style="long", outfit="tee", top="#4A3A8A", eyes="#5A6A7A",
      glasses=True)
P.add("kid_a", skin="#F3C6A2", hair="#6B4A2A", style="side", outfit="hoodie", top="#D6453B", eyes="#5B8BD6")
P.add("kid_b", skin="#F6D8C4", hair="#C9A04A", style="long", outfit="hoodie", top="#2A9AB0", eyes="#5FA36A")
P.add("dad", skin="#EBC2A5", hair="#3A2A20", style="short", outfit="hoodie", top="#3E4A5C", eyes="#6B4A32",
      stubble=True)
P.add("gran", skin="#F0D2BE", hair="#B8B8B8", style="long", outfit="tee", top="#8A3A5A", eyes="#5A6A7A",
      glasses=True)


# ------------------------------------------------------------------ ornaments

def petal(c, x, y, ang, L, col, w=0.42):
    """Petrykivka 'zernyatko' stroke: a teardrop pointing along ang (degrees)."""
    c.save()
    c.translate(x, y)
    c.rotate(ang)
    blob(c, [(0, 0), (L * 0.35, -L * w * 0.5), (L, 0), (L * 0.35, L * w * 0.5)], col)
    c.restore()


def eye_spot(c, x, y, r):
    circle(c, x, y, r, ORANGE)
    circle(c, x, y, r * 0.72, BLUE)
    circle(c, x, y, r * 0.45, GOLD)
    circle(c, x, y, r * 0.2, "#FFFFFF")


def border(c, t):
    for k in range(0, W, 90):
        for y, flip in ((40, 1), (H - 40, -1)):
            petal(c, k + 20, y, 0, 50, [ORANGE, PURPLE, TEAL][(k // 90) % 3])
            circle(c, k + 80, y, 8, GOLD)


# ------------------------------------------------------------------ the Firebird

def firebird(c, x, y, s, t, wings=0.0, expr="happy", glow=1.0, tail=1.0, flap=True):
    """Body centre at (x, y); faces right.  wings 0 = folded, 1 = spread."""
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    if glow:
        circle(c, 0, 0, 330, "#FFD27A", alpha=0.22 * glow, blur=60)
    # tail plumes
    cols = [BLUE, PURPLE, TEAL, ORANGE, PURPLE]
    for i in range(5):
        a0 = math.radians(160 + (i - 2) * 16 + 4 * math.sin(t * 2 + i))
        pts = []
        for k in range(14):
            u = k / 13
            r = 60 + 420 * u * tail
            a = a0 + 0.9 * u * u * (1 if i % 2 else -1) * 0.6
            pts.append((math.cos(a) * r - 80, math.sin(a) * r + 30 + 120 * u * u))
        for k, (px, py) in enumerate(pts):
            circle(c, px, py, 26 - k * 1.3, cols[i])
        for k in range(2, 13, 3):
            px, py = pts[k]
            petal(c, px, py, math.degrees(a0) + 90, 30, GOLD if k % 2 else ORANGE)
        eye_spot(c, *pts[-1], 30)
    # body
    p = smooth_path([(-130, 40), (-60, -40), (40, -70), (110, -40), (135, 10), (80, 72), (-40, 82)])
    c.drawPath(p, paint("#000000", shader=lin_grad(0, -70, 0, 82, ["#FFD27A", ORANGE])))
    for row in range(3):
        for k in range(5):
            petal(c, -60 + k * 34 + row * 14, -6 + row * 26, 90, 26, [RED, ORANGE, GOLD][row])
    # wing
    open_ = wings
    fl = 18 * math.sin(t * 7) if flap and wings > 0.3 else 0
    c.save()
    c.translate(-10, -30)
    c.rotate(-10 - 70 * open_ + fl)
    for layer, (col, L) in enumerate(((BLUE, 230), (PURPLE, 190), (TEAL, 150), (GOLD, 100))):
        for k in range(6):
            petal(c, 0, -10 + layer * 6, -180 + k * 14 + layer * 4, L, col, 0.36)
    c.restore()
    # neck and head
    blob(c, [(80, -30), (120, -110), (160, -150), (196, -110), (150, -20)], "#FFC24A")
    circle(c, 170, -130, 52, "#FFC24A")
    for k in range(3):
        a = math.radians(-120 + k * 25)
        pts = [(170 + math.cos(a) * 40, -130 + math.sin(a) * 40)]
        for j in range(1, 5):
            pts.append((pts[0][0] + math.cos(a) * j * 26 - 6 * j, pts[0][1] + math.sin(a) * j * 26 - 4 * math.sin(t * 3 + k)))
        curve(c, pts, [ORANGE, RED, PURPLE][k], 7)
        circle(c, *pts[-1], 11, [GOLD, TEAL, ORANGE][k])
    poly(c, [(212, -138), (262, -122), (212, -110)], "#C2481A")
    if expr == "sleepy":
        qcurve(c, (172, -134), (182, -126), (194, -134), "#1A1A1A", 5)
    else:
        circle(c, 184, -138, 13, "#111111")
        circle(c, 188, -143, 4.5, "#FFFFFF")
    circle(c, 160, -112, 10, "#F28AA6", alpha=0.6)
    c.restore()


# ------------------------------------------------------------------ crows

def crow(c, x, y, s, t, old=False, frozen=0.0, feather=False, caw=0.0, look=1):
    c.save()
    c.translate(x, y)
    c.scale(s * look, s)
    body = "#2A2D34"
    poly(c, [(-60, 40), (-150, 90), (-140, 60), (-60, 10)], "#1E2026")
    oval(c, 0, 20, 80, 62, body)
    blob(c, [(-50, -10), (30, -20), (50, 30), (-40, 60)], "#3A3E48")
    for sx in (-14, 14):
        curve(c, [(sx, 78), (sx, 110)], "#1A1A1A", 6)
    circle(c, 60, -40, 40, body)
    op = 12 * caw
    poly(c, [(92, -48), (140, -40 - op), (94, -30)], "#4A4A50")
    poly(c, [(92, -30), (136, -26 + op), (94, -22)], "#3A3A40")
    if old:
        circle(c, 70, -48, 13, "#111111")
        curve(c, [(40, -70), (70, -48), (100, -40)], "#111111", 3)
        circle(c, 52, -52, 9, "#F4F4F2")
        circle(c, 54, -52, 4, "#111111")
        rect(c, -110, 20, 10, 110, "#8A6A48")
        curve(c, [(40, -78), (20, -150), (30, -200)], "#2A6A4A", 4)
        eye_spot(c, 30, -206, 20)
    else:
        circle(c, 72, -46, 8, "#F4F4F2")
        circle(c, 74, -46, 4, "#111111")
    if feather:
        circle(c, -120, 50, 50, "#FFD27A", alpha=0.35, blur=16)
        petal(c, -60, 30, 160, 90, GOLD)
    if frozen > 0:
        oval(c, 0, 10, 92, 80, "#BFE6FF", alpha=0.45 * frozen)
        blob(c, [(-70, -20), (40, -60), (100, -70), (80, -40), (0, -20)], "#F4FBFF", alpha=frozen)
        for k in range(4):
            poly(c, [(-50 + k * 30, 70), (-42 + k * 30, 70), (-46 + k * 30, 100 + 10 * k % 20)], "#DFF4FF",
                 alpha=frozen)
    c.restore()


def snow(c, t, n=150, speed=110, wind=20, seed=0, size=(2, 6), alpha=0.85):
    rnd = random.Random(seed)
    for _ in range(n):
        x0, y0 = rnd.uniform(0, W), rnd.uniform(0, H)
        sp = rnd.uniform(0.6, 1.4)
        x = (x0 + wind * t * sp + 20 * math.sin(t + x0)) % W
        y = (y0 + speed * t * sp) % H
        circle(c, x, y, rnd.uniform(*size), "#FFFFFF", alpha=alpha)


def night_sky(c, t):
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=lin_grad(0, 0, 0, H, list(NIGHT))))
    rnd = random.Random(1)
    for _ in range(60):
        circle(c, rnd.uniform(0, W), rnd.uniform(0, 900), rnd.uniform(1, 2.8), "#FFFFFF",
               alpha=0.5 + 0.4 * math.sin(t * 2 + rnd.random() * 6))


def city(c, t, lit=0.0, seed=4):
    rnd = random.Random(seed)
    # domes
    for x, s in ((300, 1.0), (760, 0.8)):
        rect(c, x - 120 * s, 1000 - 200 * s, 240 * s, 200 * s + 40, "#E8E4DA")
        for dx, ds in ((0, 1.0), (-80, 0.6), (80, 0.6)):
            cx = x + dx * s
            top = 1000 - 200 * s - 30 * ds * s
            blob(c, [(cx - 50 * ds * s, top + 30 * ds * s), (cx, top - 90 * ds * s), (cx + 50 * ds * s, top + 30 * ds * s)],
                 GOLD)
            rect(c, cx - 3, top - 120 * ds * s, 6, 40 * ds * s, GOLD)
    k = 0
    x = -30
    while x < W:
        w = rnd.uniform(140, 220)
        h = rnd.uniform(380, 640)
        rect(c, x, 1250 - h, w, h + 700, "#232A48")
        for yy in range(int(1250 - h + 30), 1880, 70):
            for xx in range(int(x + 16), int(x + w - 26), 44):
                on = rnd.random() < lit
                rect(c, xx, yy, 24, 34, "#FFD27A" if on else "#141A34")
                if on:
                    circle(c, xx + 12, yy + 17, 30, "#FFD27A", alpha=0.12, blur=10)
                k += 1
        rect(c, x, 1250 - h - 14, w, 16, "#F4FBFF")
        x += w + 8


# ------------------------------------------------------------------ scenes

@scene("u_title")
def scene_title(c, t, dur, sub="МОЄ ПРОДОВЖЕННЯ"):
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=lin_grad(0, 0, 0, H, ["#1A1440", "#3A1A5A"])))
    border(c, t)
    firebird(c, 470, 640, 1.1, t, wings=0.6, glow=1.0)
    k = smooth(0.2, 0.8, t)
    text(c, "ЖАР-ПТИЦЯ", 540, 1060, BLACK, 120, GOLD, alpha=k, stroke=10, stroke_col="#3A1A0A")
    text(c, sub, 540, 1150, XBOLD, 52, "#FFFFFF", alpha=k)
    text(c, "за віршем Ірини Жиленко", 540, 1640, SEMI, 40, "#D8C8F0", alpha=k)
    vignette(c, 0.35)


def room_bg(c, t):
    rect(c, 0, 0, W, H, "#F4E6C8")
    rnd = random.Random(2)
    for y in range(60, 1300, 140):
        for x in range(40 + (y // 140 % 2) * 70, W, 140):
            petal(c, x, y, rnd.uniform(0, 360), 24, [ORANGE, RED, TEAL][(x + y) % 3], 0.5)
            circle(c, x + 10, y + 10, 5, GOLD)
    rrect(c, 640, 140, 360, 460, 10, "#FFFFFF")
    c.drawRect(skiarect(656, 156, 984, 584), paint("#000000", shader=lin_grad(0, 156, 0, 584, list(NIGHT))))
    rect(c, 816, 156, 8, 428, "#FFFFFF")
    for k in range(18):
        circle(c, 660 + (k * 53) % 320, 170 + (k * 97) % 400, 4, "#FFFFFF", alpha=0.8)
    rect(c, 0, 1300, W, 620, "#9A6A40")


@scene("u_room")
def scene_room(c, t, dur, state="bed", witch=False):
    room_bg(c, t)
    # bed
    rrect(c, 60, 900, 760, 120, 30, "#7A4A2A")
    rrect(c, 80, 760, 200, 170, 60, "#FFFFFF")
    firebird_head = (230, 800)
    # firebird lying: tail spilling out of the bed, head on the pillow
    c.save()
    c.translate(420, 880)
    c.scale(0.7, 0.7)
    for i in range(4):
        pts = [(260 + k * 40, -20 + k * k * 4 + i * 20) for k in range(9)]
        for k, (px, py) in enumerate(pts):
            circle(c, px, py, 22 - k * 1.4, [BLUE, PURPLE, TEAL, ORANGE][i])
        eye_spot(c, *pts[-1], 22)
    c.restore()
    c.save()
    c.translate(*firebird_head)
    c.scale(0.9, 0.9)
    circle(c, 0, 0, 70, "#FFC24A")
    for k in range(3):
        a = math.radians(-150 + k * 25)
        curve(c, [(math.cos(a) * 60, math.sin(a) * 60), (math.cos(a) * 130, math.sin(a) * 130)], [ORANGE, RED, PURPLE][k], 9)
        circle(c, math.cos(a) * 134, math.sin(a) * 134, 14, [GOLD, TEAL, ORANGE][k])
    poly(c, [(60, -6), (120, 10), (60, 26)], "#C2481A")
    if state == "thermo":
        c.save()
        c.translate(100, 16)
        c.rotate(18)
        rrect(c, 0, -6, 120, 12, 6, "#F4F4F2")
        circle(c, 120, 0, 9, RED)
        c.restore()
    circle(c, 22, -12, 14, "#111111")
    circle(c, 26, -17, 5, "#FFFFFF")
    blob(c, [(-60, 40), (60, 40), (70, 80), (-70, 80)], RED)
    for k in range(4):
        rect(c, -50 + k * 30, 46, 12, 30, "#F4F4F2", alpha=0.8)
    c.restore()
    blob(c, [(240, 820), (800, 800), (820, 1010), (220, 1020)], "#2B3A9A")
    for k in range(5):
        for j in range(2):
            petal(c, 300 + k * 110, 870 + j * 70, 0, 50, [ORANGE, GOLD][j])
    # bedside table
    rrect(c, 840, 880, 200, 160, 10, "#B8875E")
    rrect(c, 870, 790, 60, 90, 10, "#FFFFFF")
    oval(c, 900, 792, 30, 8, "#F4F4F2")
    oval(c, 980, 860, 46, 16, "#C9A04A")
    for k in range(5):
        circle(c, 960 + k * 10, 852 - (k % 2) * 6, 6, "#5A2A3A")
    c.save()
    c.translate(560, 720)
    c.rotate(-8)
    rrect(c, -110, -70, 220, 140, 8, "#F2C14E")
    text(c, "БАРВІНОК", 0, -20, BLACK, 32, RED)
    circle(c, 0, 30, 26, TEAL)
    c.restore()
    if witch:
        k = smooth(0.0, 0.6, t)
        at(c, 860 + 200 * (1 - k), 1120, 0.95, P.person, "witch", "smile", t)
        for k2 in range(6):
            sx, sy = 700 + k2 * 60, 1400 + (k2 % 2) * 60
            poly(c, [(sx, sy - 14), (sx + 4, sy - 4), (sx + 14, sy), (sx + 4, sy + 4), (sx, sy + 14), (sx - 4, sy + 4),
                     (sx - 14, sy), (sx - 4, sy - 4)], GOLD)
    vignette(c, 0.3)


@scene("u_char")
def scene_char(c, t, dur, who="firebird", expr="happy"):
    if who == "firebird":
        c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=rad_grad(540, 800, 1100, ["#3A2A7A", "#120C30"])))
        border(c, t)
        firebird(c, 380, 900, 1.6, t, wings=0.8 if expr == "happy" else 0.4, glow=1.0)
    elif who == "crow":
        night_sky(c, t)
        rect(c, 0, 1250, W, 670, "#3A3040")
        crow(c, 470, 900, 3.0, t, old=True, caw=abs(math.sin(t * 8)) if expr == "angry" else 0.0,
             frozen=0.0, feather=expr != "angry")
        snow(c, t, n=60)
    else:
        room_bg(c, t)
        at(c, 540, 880, 2.3, P.person, who, expr, t)
        for k in range(8):
            sx, sy = 120 + k * 120, 1500 + (k % 2) * 80
            poly(c, [(sx, sy - 18), (sx + 5, sy - 5), (sx + 18, sy), (sx + 5, sy + 5), (sx, sy + 18), (sx - 5, sy + 5),
                     (sx - 18, sy), (sx - 5, sy - 5)], GOLD)
    vignette(c, 0.35)


@scene("u_window")
def scene_window(c, t, dur):
    room_bg(c, t)
    k = smooth(0.2, 1.2, t)
    rect(c, 180, 200, 720, 1000, "#FFFFFF")
    c.save()
    c.clipRect(skiarect(200, 220, 880, 1180))
    night_sky(c, t)
    city(c, t, lit=0.2)
    snow(c, t, n=80)
    p = smooth(1.0, dur, t)
    firebird(c, 540 + 300 * p, 820 - 500 * p, 0.7 - 0.45 * p, t, wings=1.0, glow=1.0)
    c.restore()
    w = 340 * (1 - 0.8 * k)
    rect(c, 200, 220, w, 960, "#BFE0F5", alpha=0.35)
    rect(c, 880 - w, 220, w, 960, "#BFE0F5", alpha=0.35)
    rect(c, 200, 220, w, 960, "#FFFFFF", stroke=10)
    rect(c, 880 - w, 220, w, 960, "#FFFFFF", stroke=10)
    blob(c, [(80, 180), (200, 180), (220, 1240), (60, 1240)], "#8A3A5A")
    blob(c, [(880, 180), (1000, 180), (1020, 1240), (860, 1240)], "#8A3A5A")
    vignette(c, 0.3)


@scene("u_city")
def scene_city(c, t, dur):
    night_sky(c, t)
    p = smooth(0, dur, t)
    city(c, t, lit=0.1 + 0.8 * p)
    fx, fy = -200 + 1500 * p, 500 + 120 * math.sin(p * 3)
    rnd = random.Random(int(t * 10))
    for k in range(30):
        q = rnd.uniform(0, 1)
        circle(c, fx - 600 * q, fy + 60 * math.sin(q * 6 + t) + rnd.uniform(-30, 30), rnd.uniform(3, 8), GOLD,
               alpha=0.8 * (1 - q))
    firebird(c, fx, fy, 0.55, t, wings=1.0, glow=1.2)
    snow(c, t, n=90)
    vignette(c, 0.3)


@scene("u_people")
def scene_people(c, t, dur):
    night_sky(c, t)
    city(c, t, lit=0.9)
    firebird(c, 540 + 200 * math.sin(t * 0.8), 380, 0.45, t, wings=1.0, glow=1.3)
    for who, x, y, s, e in (("gran", 150, 1380, 0.8, "smile"), ("kid_a", 400, 1480, 0.85, "laugh"),
                            ("dad", 680, 1380, 0.85, "smile"), ("kid_b", 920, 1480, 0.8, "laugh")):
        at(c, x, y, s, P.person, who, e, t, look=(0, -1))
    curve(c, [(470, 1500), (520, 1300), (560, 1160)], "#F3C6A2", 30)
    rect(c, 0, 0, W, H, "#FFD27A", alpha=0.06)
    snow(c, t, n=60)
    vignette(c, 0.3)


def roof(c, t, frozen=0.0):
    poly(c, [(0, 1180), (W, 1080), (W, H), (0, H)], "#4A3A3A")
    poly(c, [(0, 1180), (W, 1080), (W, 1110), (0, 1210)], "#F4FBFF")
    rect(c, 820, 900, 110, 200, "#6A4A3A")
    rect(c, 810, 890, 130, 24, "#F4FBFF")


@scene("u_crows")
def scene_crows(c, t, dur, state="grumble"):
    night_sky(c, t)
    city(c, t, lit=0.5)
    roof(c, t)
    frozen = {"storm": smooth(0, dur, t) * 0.5, "frozen": 1.0, "warm": 1.0 - smooth(0.6, dur * 0.8, t)}.get(state, 0.0)
    xs = [160, 330, 520, 700, 880]
    for i, x in enumerate(xs):
        y = 1160 - (x / W) * 100
        if state == "feather":
            if i != 2:
                continue
        crow(c, x, y - 70, 0.85 if i != 2 else 1.05, t, old=i == 2, frozen=frozen,
             caw=abs(math.sin(t * 8 + i)) if state == "grumble" else 0.0, feather=state == "feather")
    if state == "grumble":
        firebird(c, 300 + 500 * smooth(0, dur, t), 420, 0.4, t, wings=1.0)
        for i, x in enumerate(xs):
            if abs(math.sin(t * 8 + i)) > 0.7:
                text(c, "КАР!", x + 40, 980 - (x / W) * 100, BLACK, 44, "#FFFFFF", stroke=6, stroke_col="#1A1A1A")
    if state in ("storm", "frozen"):
        snow(c, t, n=260, speed=260, wind=420, size=(2, 7))
        rect(c, 0, 0, W, H, "#9FC8F0", alpha=0.18)
    if state == "warm":
        k = smooth(0.0, 0.8, t)
        firebird(c, 520, 860 + 200 * (1 - k), 0.75, t, wings=1.0, glow=1.6 * k)
        rect(c, 0, 0, W, H, "#FFD27A", alpha=0.12 * k)
        snow(c, t, n=50)
    if state == "feather":
        k = smooth(0.2, 0.8, t)
        circle(c, 360, 1040, 140 * k, "#FFD27A", alpha=0.25, blur=30)
    vignette(c, 0.35)


@scene("u_newyear")
def scene_newyear(c, t, dur, crows=False):
    night_sky(c, t)
    city(c, t, lit=0.9)
    rnd = random.Random(5)
    for k in range(5):
        ph = (t * 0.7 + k * 0.37) % 1.0
        cx, cy = 150 + k * 190, 300 + (k % 2) * 120
        for a in range(14):
            ang = a * 2 * math.pi / 14
            circle(c, cx + math.cos(ang) * 120 * ph, cy + math.sin(ang) * 120 * ph, 6,
                   [GOLD, TEAL, RED, PURPLE][k % 4], alpha=1 - ph)
    for i, (w, y) in enumerate(((420, 1500), (340, 1300), (260, 1110), (180, 930))):
        poly(c, [(540 - w, y), (540 + w, y), (540, y - 300)], "#1E6A3E" if i % 2 else "#24804A")
    rect(c, 510, 1500, 60, 120, "#5A3A20")
    for k in range(40):
        x = 540 + rnd.uniform(-380, 380)
        y = rnd.uniform(700, 1480)
        if abs(x - 540) < (y - 650) * 0.5:
            circle(c, x, y, 9, rnd.choice([GOLD, RED, TEAL, "#FFFFFF"]), alpha=0.6 + 0.4 * math.sin(t * 6 + k))
    firebird(c, 520, 560, 0.5, t, wings=0.7, glow=1.6)
    if crows:
        for i, (x, y) in enumerate(((340, 1240), (720, 1240), (420, 1060), (650, 1060), (540, 1420))):
            crow(c, x, y, 0.45, t, old=i == 4, caw=abs(math.sin(t * 5 + i)), look=1 if x < 540 else -1)
        for k in range(6):
            nx = 300 + k * 90 + 20 * math.sin(t * 2 + k)
            ny = 900 - ((t * 60 + k * 40) % 200)
            oval(c, nx, ny, 12, 9, "#FFFFFF")
            rect(c, nx + 9, ny - 40, 4, 40, "#FFFFFF")
    for k in range(9):
        at(c, 60 + k * 120, 1840, 0.45, P.person, ("kid_a", "dad", "kid_b", "gran")[k % 4], "laugh", t, look=(0, -1))
    snow(c, t, n=60)
    vignette(c, 0.3)


@scene("u_moral")
def scene_moral(c, t, dur, end=False):
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=lin_grad(0, 0, 0, H, ["#1A1440", "#3A1A5A"])))
    border(c, t)
    firebird(c, 420, 640, 0.9, t, wings=0.5)
    crow(c, 760, 800, 0.9, t, old=True, feather=True, look=-1)
    if end:
        text(c, "Продовження вірша Ірини Жиленко «Жар-птиця»", 540, 1500, SEMI, 30, "#D8C8F0")
    vignette(c, 0.35)


@scene("u_black")
def scene_black(c, t, dur, feather=True):
    rect(c, 0, 0, W, H, "#06040E")
    rnd = random.Random(9)
    for _ in range(70):
        x, y = rnd.uniform(0, W), (rnd.uniform(0, H) - t * rnd.uniform(20, 60)) % H
        circle(c, x, y, rnd.uniform(1.5, 4), GOLD, alpha=0.3 + 0.5 * abs(math.sin(t * 2 + x)))
    if feather:
        k = smooth(0.0, 1.2, t)
        c.save()
        c.translate(540, 820)
        c.rotate(-30 + 10 * math.sin(t))
        circle(c, 0, 0, 200, "#FFD27A", alpha=0.18 * k, blur=50)
        for i, col in enumerate((ORANGE, GOLD, RED)):
            petal(c, -160 + i * 20, 0, 0, 320 - i * 60, col, 0.3)
        eye_spot(c, 170, 0, 34)
        c.restore()
    border(c, t)


@scene("u_poll")
def scene_poll(c, t, dur):
    rect(c, 0, 0, W, H, "#3A0E14")
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=rad_grad(540, 700, 1000, ["#6A1A22", "#1A0608"])))
    firebird(c, 470, 520, 0.6, t, wings=0.5, glow=0.6)
    k = smooth(0.1, 0.5, t)
    text(c, "А ТИ?", 540, 980, BLACK, 110, "#FF6B5A", alpha=k)
    text(c, "Кого Жар-птиця зігріє наступного?", 540, 1060, SEMI, 40, "#FFFFFF", alpha=k)
    for i, (head, sub) in enumerate((("A · СНІГОВИКА", "який мріє хоч раз побачити літо"),
                                      ("B · СТАРУ ГАВУ ЗНОВУ", "бо пір'ячко — це тільки початок"))):
        kk = smooth(0.4 + 0.3 * i, 0.8 + 0.3 * i, t)
        y = 1140 + i * 170
        rrect(c, 120, y, 840, 140, 18, "#000000", alpha=0.35 * kk)
        rrect(c, 120, y, 840, 140, 18, "#F2C14E", stroke=4, alpha=kk)
        text(c, head, 150, y + 62, BLACK, 44, "#F2C14E", align="left", alpha=kk)
        text(c, sub, 150, y + 112, MED, 32, "#FFFFFF", align="left", alpha=kk)
    text(c, "пиши в коментарях", 540, 1530, MED, 34, "#D8C8C8", alpha=smooth(1.2, 1.6, t))
    text(c, "ЖАР-ПТИЦЯ · СЕРІЯ 1", 540, 1640, XBOLD, 30, "#9A8080", alpha=smooth(1.2, 1.6, t))
