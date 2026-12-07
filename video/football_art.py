"""Film «Днепр — Муравейник»: players, stadium, pitch actions, line-up cards, locker room.  Registers f_* scenes."""
import math
import random

import skia

import people as P
from gfx import (BLACK, MED, SEMI, XBOLD, H, W, at, blob, circle, curve, ease_back, hexc, lin_grad, measure, oval,
                 paint, poly, rad_grad, rect, rrect, skiarect, smooth, text, vignette)
from ui import scene

MUR, MUR2 = "#8A1E1E", "#1A1A1A"
DNP, DNP2 = "#1E5AA8", "#FFFFFF"

kit_m = dict(outfit="kit", top=MUR, second=MUR2, stripes=True, shorts="#1A1A1A", socks=MUR, logo="М")
kit_d = dict(outfit="kit", top=DNP, second=DNP2, shorts="#FFFFFF", socks=DNP, logo="Д")
P.add("grechka", skin="#F0C8A0", hair="#7A5232", style="buzz", eyes="#5FA36A", freckles=True, num=9, captain=True,
      **kit_m)
P.add("nazar", skin="#E9B994", hair="#2A1E18", style="spiky", eyes="#6B4A32", num=4, **kit_m)
P.add("david", skin="#D9A27A", hair="#1A1410", style="curly", eyes="#3A2A20", num=10, **kit_m)
P.add("mark", skin="#F3C6A2", hair="#6B4A2A", style="side", eyes="#5B8BD6", outfit="gk", top="#2EBD59", num=1,
      gloves="#F2C14E", shorts="#1A1A1A", socks="#2EBD59")
P.add("dn1", skin="#F3D0B8", hair="#C9A04A", style="fringe", eyes="#5B8BD6", num=7, **kit_d)
P.add("dn2", skin="#E0B090", hair="#3A2A20", style="short", eyes="#6B4A32", num=3, **kit_d)
P.add("dn3", skin="#F3C6A2", hair="#2A2A2A", style="crop", eyes="#6B4A32", num=11, **kit_d)
P.add("dngk", skin="#F3C6A2", hair="#5A3A24", style="short", eyes="#6B4A32", outfit="gk", top="#F2C14E", num=1,
      gloves="#FFFFFF", shorts="#1A1A1A", socks="#F2C14E")
P.add("ref", skin="#EBC2A5", hair="#2A1E18", style="bald", eyes="#4A3020", outfit="ref", top="#1A1A1A",
      shorts="#1A1A1A", socks="#1A1A1A")
P.add("coach_d", skin="#EBC2A5", hair="#2A1E18", style="cap", cap=DNP, eyes="#4A3020", outfit="track", top=DNP,
      stubble=True)

HEROES = ("mark", "nazar", "grechka", "david")
S_PL = 0.32   # player scale on the pitch


def ant(c, x, y, s=1.0, col="#1A1A1A"):
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    for sx in (-1, 1):
        for k in range(3):
            curve(c, [(0, -10 + k * 22), (sx * 40, -20 + k * 26), (sx * 60, 10 + k * 30)], col, 6)
        curve(c, [(sx * 8, -60), (sx * 30, -96), (sx * 44, -100)], col, 5)
    circle(c, 0, -50, 20, col)
    oval(c, 0, 0, 18, 26, col)
    oval(c, 0, 56, 26, 36, col)
    c.restore()


# ------------------------------------------------------------------ stadium pieces

def stands(c, t, y1=900):
    c.drawRect(skiarect(0, 0, W, y1), paint("#000000", shader=lin_grad(0, 0, 0, y1, ["#0A1024", "#1C2A4A"])))
    for x in (90, 990):
        rect(c, x - 8, 40, 16, 360, "#3A3F4A")
        rrect(c, x - 70, 20, 140, 70, 8, "#2A2E38")
        for j in range(3):
            for i in range(4):
                circle(c, x - 48 + i * 32, 38 + j * 18, 7, "#FFFFF0")
        circle(c, x, 55, 160, "#FFFFE0", alpha=0.16, blur=50)
    rnd = random.Random(4)
    for row in range(9):
        y = 330 + row * 62
        rect(c, 0, y + 18, W, 44, "#232A3C" if row % 2 else "#2A3248")
        for i in range(26):
            x = i * 43 + (row % 2) * 20 + rnd.uniform(-4, 4)
            left = x < W / 2
            col = rnd.choice(["#2F6BD8", "#FFFFFF", "#1E5AA8"]) if left else rnd.choice([MUR, "#1A1A1A", "#C62828"])
            bob = 4 * abs(math.sin(t * 5 + i * 0.7 + row))
            circle(c, x, y + 12 - bob, 13, rnd.choice(["#F3C6A2", "#E9B994", "#D9A27A", "#F6D8C4"]))
            rrect(c, x - 14, y + 22 - bob, 28, 28, 8, col)
    for k, (x, col, txt) in enumerate(((160, DNP, "ДНЕПР"), (860, MUR, "МУРАВЕЙНИК"))):
        sw = 10 * math.sin(t * 3 + k)
        poly(c, [(x - 120, 300), (x + 120, 300 + sw), (x + 120, 380 + sw), (x - 120, 380)], col)
        text(c, txt, x, 352 + sw / 2, BLACK, 30 if len(txt) < 8 else 26, "#FFFFFF")
    rect(c, 0, y1 - 60, W, 60, "#101420")
    for k in range(6):
        col = DNP if k % 2 == 0 else MUR
        rect(c, k * 180 + 4, y1 - 56, 172, 52, col)
        text(c, "ДНЕПР" if k % 2 == 0 else "МУРАВЕЙНИК", k * 180 + 90, y1 - 20, BLACK, 22, "#FFFFFF")


def grass(c, y0=900, y1=H):
    rect(c, 0, y0, W, y1 - y0, "#2E8B3E")
    for k in range(0, W, 120):
        rect(c, k, y0, 60, y1 - y0, "#34994A")
    rect(c, 0, 1840, W, 8, "#F4F4F2", alpha=0.85)
    rect(c, 0, y0, W, 6, "#F4F4F2", alpha=0.6)


def goal(c, side, t=0.0, bulge=0.0, bx=None, by=None):
    """Goal on the left (side=-1) or right (side=1) touchline, side view with a little depth."""
    x_post = 150 if side < 0 else 930
    x_back = 30 if side < 0 else 1050
    top, bot = 1180, 1520
    poly(c, [(x_post, top), (x_back, top + 40), (x_back, bot), (x_post, bot)], "#FFFFFF", alpha=0.12)
    for k in range(9):
        y = top + k * (bot - top) / 8
        off = 0
        if bulge > 0 and by is not None:
            off = -side * 50 * bulge * math.exp(-((y - by) / 90) ** 2)
        curve(c, [(x_post, y), ((x_post + x_back) / 2 + off, y + 18), (x_back + off * 0.6, y + 40 * (1 - k / 8))],
              "#FFFFFF", 2.5, alpha=0.6)
    for k in range(7):
        x = x_post + (x_back - x_post) * k / 6
        curve(c, [(x, top + 40 * k / 6), (x, bot)], "#FFFFFF", 2.5, alpha=0.6)
    rect(c, x_post - 8, top, 16, bot - top, "#FFFFFF")
    poly(c, [(x_post - 8, top - 8), (x_back, top + 32), (x_back, top + 46), (x_post - 8, top + 8)], "#FFFFFF")


def pl(c, who, x, feet, t, pose="stand", expr="neutral", k=0.0, face=1, rot=0.0, s=S_PL, look=(0, 0)):
    """Player on the pitch with feet at (x, feet).  face=1 looks right, -1 left.  rot rotates about the waist."""
    if abs(rot) < 30:
        shadow(c, x, feet)
    P.FLIP = face < 0
    c.save()
    c.translate(x, feet - 560 * s)
    if rot:
        c.rotate(rot)
    c.scale(face * s, s)
    c.translate(0, -460)
    P.player(c, who, expr, t, pose=pose, k=k, look=look)
    c.restore()
    P.FLIP = False


def shadow(c, x, feet, w=70):
    oval(c, x, feet + 4, w, 12, "#000000", alpha=0.25)


def arc(p, x0, y0, x1, y1, h):
    """Point at fraction p along a ball flight from (x0,y0) to (x1,y1) peaking h pixels higher."""
    p = max(0.0, min(1.0, p))
    return x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - h * 4 * p * (1 - p)


def speed_lines(c, t, x, y, n=8, col="#FFFFFF", a=0.5):
    rnd = random.Random(int(t * 20))
    for _ in range(n):
        yy = y + rnd.uniform(-90, 90)
        L = rnd.uniform(80, 200)
        curve(c, [(x - L, yy), (x - 20, yy)], col, 4, alpha=a)


# ------------------------------------------------------------------ pitch actions

@scene("f_pitch")
def scene_pitch(c, t, dur, action="kickoff", crowd=True):
    stands(c, t)
    grass(c)
    bulge_l = bulge_r = 0.0
    ball_l = ball_r = None
    draw = []          # (feet_y, fn) so nearer players draw last

    def add(feet, fn):
        draw.append((feet, fn))

    bx, by, spin = None, None, t * 400
    if action == "kickoff":
        oval(c, 540, 1560, 260, 60, "#F4F4F2", stroke=6, alpha=0.8)
        rect(c, 537, 900, 6, 940, "#F4F4F2", alpha=0.6)
        p = smooth(1.1, dur, t)
        bx, by = 560 + 300 * p, 1560
        add(1560, lambda: pl(c, "dn1", 470, 1560, t, "stand", "smirk", face=1))
        add(1580, lambda: pl(c, "grechka", 660 + 60 * p, 1580, t, "run" if p > 0 else "stand", "determined", face=-1))
        add(1450, lambda: pl(c, "ref", 300, 1450, t, "celebrate" if t < 1.0 else "stand", "stern", face=1))
    elif action == "dn_goal":
        kk = smooth(0.3, 0.6, t)
        p = smooth(0.6, 1.3, t)
        bx, by = arc(p, 470, 1600, 110, 1360, 160)
        if t > 1.3:
            bulge_l, ball_l = smooth(1.3, 1.6, t), (110, 1360)
        add(1600, lambda: pl(c, "dn1", 520, 1600, t, "kick" if t < 1.0 else "celebrate", "smirk", k=kk, face=-1))
        dv = smooth(0.9, 1.4, t)
        add(1500, lambda: pl(c, "mark", 190 - 40 * dv, 1500 - 60 * dv, t, "dive" if dv > 0 else "stand", "shock",
                             rot=-70 * dv, face=-1))
    elif action == "swarm":
        p = smooth(0.2, dur * 0.7, t)
        add(1560, lambda: pl(c, "dn2", 540, 1560, t, "stand", "confused", face=1))
        bx, by = 580, 1590
        for who, (x0, y0), (x1, y1) in (("nazar", (100, 1450), (420, 1530)), ("david", (980, 1450), (680, 1530)),
                                        ("grechka", (540, 1880), (560, 1700))):
            xx, yy = x0 + (x1 - x0) * p, y0 + (y1 - y0) * p
            add(yy, lambda w=who, xx=xx, yy=yy, f=(1 if x1 > x0 else -1): pl(c, w, xx, yy, t, "run" if p < 1 else
                                                                              "stand", "determined", face=f))
        if p > 0.8:
            text(c, "?", 560, 1150, BLACK, 90, "#FFFFFF", stroke=8, stroke_col="#1A1A1A")
    elif action == "tackle":
        run = smooth(0.0, 0.9, t)
        fall = smooth(0.9, 1.3, t)
        x2 = 300 + 260 * run
        add(1580, lambda: pl(c, "dn2", x2, 1580, t, "run" if fall == 0 else "stand", "shock" if fall else "smirk",
                             rot=80 * fall, face=1))
        sl = smooth(0.5, 1.0, t)
        add(1600, lambda: pl(c, "nazar", 900 - 320 * sl, 1640, t, "kick", "determined", k=1.0, rot=-65 * sl, face=-1))
        if t < 0.9:
            bx, by = x2 + 40, 1600
        else:
            q = smooth(0.9, 1.5, t)
            bx, by = arc(q, x2 + 40, 1600, 820, 1620, 120)
    elif action == "pass":
        kk = smooth(0.1, 0.4, t)
        p = smooth(0.4, dur * 0.9, t)
        bx, by = arc(p, 250, 1600, 850, 1560, 640)
        add(1600, lambda: pl(c, "david", 200, 1600, t, "kick", "determined", k=kk, face=1))
        add(1560, lambda: pl(c, "grechka", 860, 1560, t, "stand", "curious", face=-1, look=(-0.6, -1)))
        add(1520, lambda: pl(c, "dn3", 640, 1520, t, "run", "shock", face=1))
    elif action == "grechka_goal":
        kk = smooth(0.05, 0.3, t)
        p = smooth(0.3, 0.9, t)
        bx, by = arc(p, 720, 1600, 990, 1320, 120)
        if t > 0.9:
            bulge_r, ball_r = smooth(0.9, 1.2, t), (990, 1320)
        add(1600, lambda: pl(c, "grechka", 660, 1600, t, "kick" if t < 1.2 else "celebrate", "determined" if t < 1.2
                             else "laugh", k=kk, face=1))
        dv = smooth(0.5, 1.0, t)
        add(1500, lambda: pl(c, "dngk", 880, 1500 - 40 * dv, t, "dive" if dv else "stand", "shock", rot=60 * dv,
                             face=1))
    elif action == "penalty":
        bx, by = 330, 1600
        circle(c, 330, 1606, 8, "#F4F4F2")
        add(1600, lambda: pl(c, "dn1", 450, 1600, t, "stand", "smirk", face=-1))
        add(1500, lambda: pl(c, "mark", 190 + 10 * math.sin(t * 6), 1500, t, "stand", "determined", face=1))
    elif action == "save":
        p = smooth(0.3, dur * 0.65, t)
        bx, by = arc(p, 330, 1600, 150, 1250, 60)
        dv = smooth(0.5, dur * 0.6, t)
        add(1600, lambda: pl(c, "dn1", 450, 1600, t, "kick", "shock" if p > 0.9 else "smirk", k=1.0, face=-1))
        add(1500, lambda: pl(c, "mark", 190 - 40 * dv, 1500 - 220 * dv, t, "dive", "determined", rot=70 * dv, face=1))
        if 0.1 < p < 1.0:
            speed_lines(c, t, bx + 80, by, n=6)
        if p >= 1.0:
            text(c, "СЕЙВ!", 540, 1150, BLACK, 120, "#FFC93C", stroke=12, stroke_col="#1A1A1A")
    elif action == "header":
        p1 = smooth(0.2, 1.5, t)
        p2 = smooth(1.5, 2.5, t)
        if p2 == 0:
            bx, by = arc(p1, 60, 1300, 690, 1180, 300)
        else:
            bx, by = arc(p2, 690, 1180, 990, 1330, 80)
        if t > 2.5:
            bulge_r, ball_r = smooth(2.5, 2.8, t), (990, 1330)
        jp = smooth(1.0, 1.5, t) - smooth(1.7, 2.2, t)
        add(1560, lambda: pl(c, "nazar", 700, 1560 - 240 * jp, t, "jump" if jp > 0.1 else "stand", "determined",
                             face=1, look=(-0.5, -1)))
        add(1540, lambda: pl(c, "dn2", 600, 1540 - 80 * jp, t, "jump" if jp > 0.1 else "stand", "shock", face=1))
        add(1500, lambda: pl(c, "dngk", 900, 1500, t, "stand", "shock", face=-1))
    elif action == "bicycle":
        kk = smooth(0.2, 0.5, t)
        p1 = smooth(0.5, 1.9, t)
        p2 = smooth(1.9, dur, t)
        if p2 == 0:
            bx, by = arc(p1, 330, 1600, 700, 1120, 520)
        else:
            bx, by = arc(p2, 700, 1120, 990, 1330, 40)
        add(1600, lambda: pl(c, "david", 280, 1600, t, "kick", "determined", k=kk, face=1))
        fl = smooth(1.2, 1.9, t)
        add(1560, lambda: pl(c, "grechka", 720, 1560 - 300 * fl, t, "kick", "determined", k=fl, rot=-160 * fl,
                             face=1))
        if 1.6 < t < 2.4:
            speed_lines(c, t, 760, 1200, n=10)
        add(1500, lambda: pl(c, "dngk", 900, 1500, t, "stand", "shock", face=-1))
    elif action == "celebrate":
        for i, who in enumerate(HEROES):
            x = 200 + i * 230
            add(1600 + (i % 2) * 40, lambda w=who, x=x, i=i: pl(c, w, x, 1600 + (i % 2) * 40 - 60 * abs(
                math.sin(t * 6 + i)), t, "celebrate", "laugh", face=1 if i < 2 else -1))
        rnd = random.Random(int(t * 3) + 7)
        for _ in range(80):
            circle(c, rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(4, 9),
                   rnd.choice(["#FFC93C", MUR, "#FFFFFF", "#2EBD59"]), alpha=0.85)
    if action in ("sprint", "foul", "wall", "freekick", "pen_ivan", "celebrate6"):
        bx, by, bulge_r, ball_r = _pitch_extra(c, t, dur, action, add)
    goal(c, -1, t, bulge_l, *(ball_l or (None, None)))
    goal(c, 1, t, bulge_r, *(ball_r or (None, None)))
    for feet, fn in sorted(draw, key=lambda d: d[0]):
        fn()
    if bx is not None:
        P.ball(c, bx, by, 26, spin)
    vignette(c, 0.3)


# ------------------------------------------------------------------ other scenes

@scene("f_stadium")
def scene_stadium(c, t, dur, crowd=True):
    stands(c, t, y1=1000)
    c.drawRect(skiarect(0, 1000, W, H), paint("#000000", shader=lin_grad(0, 1000, 0, H, ["#2E8B3E", "#3BAA50"])))
    poly(c, [(160, 1040), (920, 1040), (1080, 1880), (0, 1880)], "#34994A")
    poly(c, [(160, 1040), (920, 1040), (1080, 1880), (0, 1880)], "#F4F4F2", stroke=6, alpha=0.8)
    curve(c, [(80, 1440), (1000, 1440)], "#F4F4F2", 5, alpha=0.8)
    oval(c, 540, 1440, 170, 60, "#F4F4F2", stroke=5, alpha=0.8)
    rnd = random.Random(2)
    for i in range(22):
        x, y = rnd.uniform(140, 940), rnd.uniform(1080, 1820)
        circle(c, x + 8 * math.sin(t * 2 + i), y, 12, DNP if i % 2 else MUR)
    vignette(c, 0.35)


def team_bg(c, t, col, col2):
    rect(c, 0, 0, W, H, col)
    for k in range(-4, 12):
        poly(c, [(k * 200 - 400 + t * 40, 0), (k * 200 - 300 + t * 40, 0), (k * 200 + 400 + t * 40, H),
                 (k * 200 + 300 + t * 40, H)], col2, alpha=0.12)
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=rad_grad(540, 800, 1000, [
        hexc("#FFFFFF", 60), hexc("#000000", 120)])))


@scene("f_lineup")
def scene_lineup(c, t, dur, who="grechka", role="", name="", num=9):
    ch = P.CHAR[who]
    team_bg(c, t, ch["top"] if ch["outfit"] == "kit" else "#1E7A3E", "#FFFFFF")
    text(c, str(num), 540, 900, BLACK, 700, "#FFFFFF", alpha=0.08)
    k = ease_back(t / 0.35)
    c.save()
    c.translate(540 + 400 * (1 - k), 900)
    c.scale(2.15, 2.15)
    P.person(c, who, "determined" if who != "mark" else "smile", t)
    c.restore()
    k2 = smooth(0.2, 0.5, t)
    c.save()
    c.translate(-600 * (1 - k2), 0)
    rrect(c, 60, 1420, 960, 200, 20, "#0E1220", alpha=0.9)
    rrect(c, 60, 1420, 24, 200, 10, "#FFC93C")
    size = 78
    while measure(name, BLACK, size) > 800:
        size -= 4
    text(c, name, 120, 1520, BLACK, size, "#FFFFFF", align="left")
    text(c, role, 120, 1585, XBOLD, 34, "#FFC93C", align="left")
    text(c, f"№{num}", 990, 1585, BLACK, 44, "#FFFFFF", align="right")
    c.restore()
    if ch.get("logo") == "М" or who == "mark":
        ant(c, 930, 260, 1.2, "#FFFFFF")
    vignette(c, 0.3)


def locker_bg(c, t):
    rect(c, 0, 0, W, H, "#3A3F4A")
    for k in range(7):
        x = k * 160 - 20
        rrect(c, x + 6, 120, 148, 1100, 8, MUR if k % 2 else "#6E1818")
        for j in range(4):
            rect(c, x + 40, 200 + j * 22, 80, 8, "#4A0E0E")
        text(c, str(k + 1), x + 80, 180, BLACK, 40, "#FFFFFF", alpha=0.8)
    rect(c, 0, 1220, W, 700, "#6A4A30")
    rect(c, 0, 1220, W, 26, "#8A6A48")
    ant(c, 540, 1100, 1.6, "#1A1A1A")


@scene("f_locker")
def scene_locker(c, t, dur, mood="normal"):
    locker_bg(c, t)
    exprs = {"normal": ("smile", "determined", "determined", "smile"),
             "sad": ("worried", "sad", "sad", "worried"),
             "shout": ("laugh", "laugh", "laugh", "laugh")}[mood]
    pos = {"mark": (170, 1080, 0.92), "nazar": (400, 1060, 0.95), "grechka": (650, 1020, 1.05),
           "david": (900, 1070, 0.95)}
    for (who, e) in zip(HEROES, exprs):
        x, y, s = pos[who]
        jy = -20 * abs(math.sin(t * 9 + x)) if mood == "shout" else 0
        at(c, x, y + jy, s, P.person, who, e, t)
    vignette(c, 0.45)


@scene("f_char")
def scene_char(c, t, dur, who="grechka", expr="neutral", bg="pitch", close=False):
    if bg == "locker":
        locker_bg(c, t)
    elif bg in ("yard", "night"):
        yard_bg(c, t, night=bg == "night")
    else:
        stands(c, t, y1=1100)
        grass(c, 1100)
        rect(c, 0, 0, W, H, "#0A1020", alpha=0.25)
    s = (2.8 if close else 2.3) + 0.12 * smooth(0, dur, t)
    jx = 2.5 * math.sin(t * 55) if expr == "shock" else 0
    at(c, 540 + jx, 880, s, P.person, who, expr, t)
    vignette(c, 0.4)


@scene("f_board")
def scene_board(c, t, dur, h=0, a=0, minute="45'"):
    stands(c, t, y1=1100)
    grass(c, 1100)
    rrect(c, 70, 520, 940, 460, 20, "#0A0A0E")
    rrect(c, 70, 520, 940, 460, 20, "#3A3F4A", stroke=8)
    text(c, "ДНЕПР", 300, 640, BLACK, 64, "#5BC8FF")
    text(c, "МУРАВЕЙНИК", 780, 640, BLACK, 52, "#FF6B5A")
    blink = (t * 2) % 2 < 1.4
    text(c, f"{h}", 300, 860, BLACK, 220, "#FFC93C", alpha=1.0 if blink else 0.7)
    text(c, ":", 540, 840, BLACK, 160, "#FFC93C")
    text(c, f"{a}", 780, 860, BLACK, 220, "#FFC93C", alpha=1.0 if blink else 0.7)
    rrect(c, 430, 900, 220, 64, 12, "#E53935")
    text(c, minute, 540, 948, BLACK, 40, "#FFFFFF")
    rect(c, 530, 980, 20, 140, "#3A3F4A")
    vignette(c, 0.35)


@scene("f_goal")
def scene_goal(c, t, dur):
    stands(c, t, y1=700)
    grass(c, 700)
    k = smooth(0.0, 0.25, t)
    top, bot, l, r = 520, 1500, 60, 1020
    rect(c, l, top, r - l, bot - top, "#FFFFFF", alpha=0.08)
    cx, cy = 560, 1000
    for y in range(top, bot + 1, 60):
        pts = []
        for x in range(l, r + 1, 40):
            d = math.exp(-(((x - cx) / 160) ** 2 + ((y - cy) / 160) ** 2))
            pts.append((x + (x - cx) * 0.1 * d * k, y + (y - cy) * 0.1 * d * k - 0 * d))
        curve(c, pts, "#FFFFFF", 3, alpha=0.7)
    for x in range(l, r + 1, 60):
        pts = []
        for y in range(top, bot + 1, 40):
            d = math.exp(-(((x - cx) / 160) ** 2 + ((y - cy) / 160) ** 2))
            pts.append((x + (x - cx) * 0.1 * d * k, y + (y - cy) * 0.1 * d * k))
        curve(c, pts, "#FFFFFF", 3, alpha=0.7)
    rect(c, l - 20, top - 20, 20, bot - top + 20, "#FFFFFF")
    rect(c, r, top - 20, 20, bot - top + 20, "#FFFFFF")
    rect(c, l - 20, top - 20, r - l + 40, 20, "#FFFFFF")
    P.ball(c, cx, cy, 60 + 30 * (1 - k), t * 300)
    g = ease_back(smooth(0.1, 0.5, t))
    c.save()
    c.translate(540, 420)
    c.scale(g, g)
    text(c, "ГОЛ!", 0, 0, BLACK, 220, "#FFC93C", stroke=18, stroke_col="#1A1A1A", shadow=True)
    c.restore()
    rnd = random.Random(int(t * 4))
    for _ in range(70):
        circle(c, rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(4, 9),
               rnd.choice(["#FFC93C", MUR, "#FFFFFF", "#2EBD59"]), alpha=0.85)
    vignette(c, 0.3)


@scene("f_cup")
def scene_cup(c, t, dur, end=False, six=False):
    locker_bg(c, t)
    pos = {"mark": (150, 1060, 0.85), "nazar": (360, 1020, 0.88), "grechka": (720, 1000, 0.95),
           "david": (930, 1060, 0.88)}
    if six:
        pos = {"mark": (110, 1080, 0.72), "artyom": (290, 1020, 0.74), "nazar": (450, 1060, 0.74),
               "grechka": (640, 990, 0.82), "ivan_cap": (810, 1030, 0.76), "david": (980, 1080, 0.72)}
    for who in pos:
        x, y, s = pos[who]
        at(c, x, y - 10 * abs(math.sin(t * 4 + x)), s, P.person, who, "laugh", t)
    # the cup
    c.save()
    c.translate(540, 1240)
    blob(c, [(-110, -260), (110, -260), (90, -120), (30, -60), (-30, -60), (-90, -120)], "#F2C14E")
    for sx in (-1, 1):
        curve(c, [(sx * 100, -230), (sx * 170, -200), (sx * 100, -140)], "#E0A020", 18)
    rect(c, -20, -70, 40, 70, "#E0A020")
    rrect(c, -80, 0, 160, 40, 8, "#C98A20")
    oval(c, -40, -200, 20, 50, "#FFF2B0", alpha=0.6)
    c.restore()
    rect(c, 0, 1280, W, 640, "#5A3A20")
    # the pot of buckwheat
    rrect(c, 640, 1330, 300, 200, 30, "#9AA0A8")
    oval(c, 790, 1330, 150, 30, "#7A5232")
    text(c, "ГРЕЧКА", 790, 1460, BLACK, 50, "#1A1A1A")
    for k in range(4):
        curve(c, [(700 + k * 60, 1300 - 40 * ((t * 0.8 + k * 0.25) % 1)), (720 + k * 60, 1250 - 40 * ((t * 0.8 + k * 0.25) % 1)),
                  (700 + k * 60, 1200 - 40 * ((t * 0.8 + k * 0.25) % 1))], "#FFFFFF", 8, alpha=0.4)
    if end:
        rect(c, 0, 0, W, H, "#000000", alpha=0.45)
    vignette(c, 0.4)


@scene("f_poster")
def scene_poster(c, t, dur, sub=""):
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=lin_grad(0, 0, 0, H, ["#0A0E1C", "#3A0E12"])))
    c.drawRect(skiarect(0, 0, W, H), paint("#000000", shader=rad_grad(540, 700, 800, [
        hexc("#FFE9A0", 70), hexc("#000000", 0)])))
    text(c, "ФИЛЬМ" if not sub else sub, 540, 170, XBOLD, 40, "#FFC93C")
    for who, x, y, s in (("mark", 190, 760, 1.0), ("david", 890, 760, 1.0), ("nazar", 360, 700, 1.1),
                         ("grechka", 700, 680, 1.25)):
        at(c, x, y + 6 * math.sin(t * 1.5 + x), s, P.person, who, "determined", t)
    rect(c, 0, 1000, W, 920, "#0A0E1C", alpha=0.85)
    k = smooth(0.2, 0.8, t)
    text(c, "ДНЕПР", 540, 1300, BLACK, 120, "#5BC8FF", alpha=k)
    text(c, "—", 540, 1380, BLACK, 70, "#FFFFFF", alpha=k)
    text(c, "МУРАВЕЙНИК", 540, 1490, BLACK, 110, "#FF6B5A", alpha=k)
    text(c, "В РОЛЯХ: ГРЕЧКА · НАЗАР ЧЕРПАК", 540, 1580, SEMI, 34, "#E8E8E8", alpha=k)
    text(c, "МАРК МИЛОВ · ДАВИД КУЦЕВОЛ", 540, 1630, SEMI, 34, "#E8E8E8", alpha=k)
    ant(c, 540, 1110, 1.1, "#FFC93C")


# ================================================================== sequels: new players, the yard, the final

P.add("ivan", skin="#F6D8C4", hair="#D9B36A", style="fringe", eyes="#5FA36A", num=7, **kit_m)
P.add("ivan_cap", skin="#F6D8C4", hair="#D9B36A", style="fringe", eyes="#5FA36A", num=7, captain=True, **kit_m)
P.add("artyom", skin="#F3C6A2", hair="#4A3020", style="curly", eyes="#6B4A32", num=8, **kit_m)
P.add("ivan_c", skin="#F6D8C4", hair="#D9B36A", style="fringe", eyes="#5FA36A", outfit="tee", top="#4DB39A",
      shorts="#2E3446", socks="#F4F4F2", boots="#F4F4F2")
P.add("artyom_c", skin="#F3C6A2", hair="#4A3020", style="curly", eyes="#6B4A32", outfit="hoodie", top="#C94F4F",
      shorts="#2E3446", socks="#F4F4F2", boots="#F4F4F2")
P.add("kid1", skin="#E9B994", hair="#8A5A30", style="short", eyes="#6B4A32", outfit="tee", top="#F2C14E",
      shorts="#2E3446", socks="#F4F4F2", boots="#2A2A2A")
P.add("granny", skin="#F0D2BE", hair="#C4C4C4", style="long", eyes="#5A6A7A", outfit="tee", top="#7A3A7A",
      glasses=True)
HEROES6 = ("mark", "artyom", "nazar", "grechka", "ivan_cap", "david")


def yard_bg(c, t, night=False):
    sky = ["#0B1020", "#1E2A44"] if night else ["#7FB6E0", "#CFE6F5"]
    c.drawRect(skiarect(0, 0, W, 1150), paint("#000000", shader=lin_grad(0, 0, 0, 1150, sky)))
    if night:
        circle(c, 880, 160, 50, "#F4F1DE")
    rnd = random.Random(3)
    for k, x in enumerate((-40, 380, 760)):
        w, h = 380, 900
        rect(c, x, 1150 - h, w, h, "#C9C2B2" if not night else "#3A3A48")
        for yy in range(int(1150 - h + 40), 1120, 90):
            for xx in range(int(x + 24), int(x + w - 40), 64):
                lit = night and rnd.random() < 0.3
                rect(c, xx, yy, 36, 50, "#FFD27A" if lit else ("#8FB0C8" if not night else "#22283A"))
    for k in range(6):
        x = k * 185
        rect(c, x, 1000, 180, 150, "#7A8594" if not night else "#3A3F4A")
        rect(c, x + 10, 1020, 160, 120, "#9AA0A8" if not night else "#4A4F5A")
        rect(c, x, 990, 180, 14, "#5A6470")
    rect(c, 0, 1150, W, H - 1150, "#7A7F88" if not night else "#3A3F4A")
    for x in range(0, W, 40):
        rect(c, x, 1180, 4, 120, "#5A6470")
    rect(c, 0, 1180, W, 6, "#5A6470")
    rect(c, 0, 1300, W, 6, "#5A6470")
    if night:
        rect(c, 0, 0, W, H, "#0A1024", alpha=0.35)


def mini_goal(c, x, y, s=1.0):
    rect(c, x - 90 * s, y - 120 * s, 12 * s, 120 * s, "#F4F4F2")
    rect(c, x + 78 * s, y - 120 * s, 12 * s, 120 * s, "#F4F4F2")
    rect(c, x - 90 * s, y - 128 * s, 180 * s, 12 * s, "#F4F4F2")
    for k in range(6):
        curve(c, [(x - 80 * s + k * 32 * s, y - 116 * s), (x - 80 * s + k * 32 * s, y)], "#FFFFFF", 2, alpha=0.5)


@scene("f_yard")
def scene_yard(c, t, dur, variant="team", granny=False):
    night = variant == "injury"
    yard_bg(c, t, night)
    rect(c, 0, 1300, W, 620, "#6A6F78" if not night else "#2E323C")
    for k in range(3):
        rect(c, 100 + k * 330, 1600, 200, 8, "#F4F4F2", alpha=0.6)
    if variant == "window":
        if not granny:
            kk = smooth(0.6, 1.0, t)
            p = smooth(1.0, 1.8, t)
            bx, by = 300 + 360 * p, 1560 - 900 * p + 300 * p * p
            pl(c, "kid1", 300, 1700, t, "kick", "determined", k=kk, face=1, s=0.42)
            if t < 1.8:
                P.ball(c, bx, by, 28, t * 400)
            if t >= 1.8:
                for a in range(8):
                    ang = a * math.pi / 4
                    curve(c, [(660, 390), (660 + math.cos(ang) * 60, 390 + math.sin(ang) * 50)], "#FFFFFF", 4)
                text(c, "ДЗЫНЬ!", 660, 330, BLACK, 70, "#FFC93C", stroke=8, stroke_col="#1A1A1A")
        else:
            rect(c, 560, 260, 220, 260, "#3A4A5A")
            at(c, 670, 420, 0.9, P.person, "granny", "angry", t)
            rect(c, 540, 500, 260, 30, "#C9C2B2")
            for a in range(6):
                ang = a * math.pi / 3
                curve(c, [(600, 300), (600 + math.cos(ang) * 50, 300 + math.sin(ang) * 40)], "#FFFFFF", 4)
            pl(c, "kid1", 300, 1700, t, "run", "scared", face=-1, s=0.42)
    elif variant == "slow":
        p = smooth(0, dur, t)
        pl(c, "kid1", 300 + 120 * p, 1700, t * 0.4, "run", "sleep", face=1, s=0.42)
        px = -100 + 1100 * smooth(0.2, dur * 0.9, t)
        c.save()
        c.translate(px, 1690)
        oval(c, 0, 0, 44, 30, "#8A93A3")
        circle(c, 38, -26, 18, "#7A8594")
        poly(c, [(54, -26), (70, -22), (54, -18)], "#E0A030")
        circle(c, 42, -30, 4, "#1A1A1A")
        curve(c, [(-10, 26), (-10, 46)], "#E07A4A", 4)
        curve(c, [(10, 26), (10, 46)], "#E07A4A", 4)
        c.restore()
        speed_lines(c, t, px - 40, 1680, n=5, col="#FFFFFF", a=0.7)
    elif variant == "ivan":
        bus = -500 + 900 * smooth(0, dur, t)
        rrect(c, bus, 1380, 460, 220, 30, "#F2C14E")
        for k in range(4):
            rect(c, bus + 30 + k * 105, 1410, 80, 70, "#8FB0C8")
        text(c, "МАРШРУТКА", bus + 230, 1550, BLACK, 34, "#1A1A1A")
        for x in (bus + 90, bus + 370):
            circle(c, x, 1600, 40, "#1A1A1A")
        ix = -200 + 1400 * smooth(0.1, dur * 0.9, t)
        pl(c, "ivan_c", ix, 1760, t * 1.6, "run", "smile", face=1, s=0.44)
        speed_lines(c, t, ix - 60, 1580, n=10)
    elif variant == "artyom":
        rect(c, 380, 1330, 320, 260, "#7A8594")
        rect(c, 380, 1320, 320, 20, "#5A6470")
        text(c, "ГАРАЖ", 540, 1480, BLACK, 40, "#2A2E3A")
        mini_goal(c, 540, 1270, 0.9)
        kk = smooth(1.0, 1.6, t)
        pl(c, "artyom_c", 200, 1800, t, "kick", "determined", k=kk, face=1, s=0.42)
        p = smooth(1.6, 3.6, t)
        pts = [(260, 1780), (820, 1760), (900, 1450), (760, 1220), (540, 1230)]
        seg = min(3, int(p * 4))
        q = p * 4 - seg
        (x0, y0), (x1, y1) = pts[seg], pts[min(4, seg + 1)]
        bx, by = x0 + (x1 - x0) * q, y0 + (y1 - y0) * q
        curve(c, pts[: seg + 1] + [(bx, by)], "#FFFFFF", 5, alpha=0.5)
        P.ball(c, bx, by, 26, t * 500)
        if p >= 1:
            text(c, "ГОЛ!", 540, 1130, BLACK, 90, "#FFC93C", stroke=10, stroke_col="#1A1A1A")
    elif variant == "team":
        for i, who in enumerate(HEROES6):
            who = {"ivan_cap": "ivan"}.get(who, who)
            pl(c, who, 110 + i * 172, 1760 - (i % 2) * 30, t, "celebrate" if t > dur * 0.5 else "stand",
               "laugh" if t > dur * 0.5 else "smile", face=1, s=0.4)
    elif variant == "injury":
        rect(c, 600, 1200, 16, 380, "#9AA0A8")
        rect(c, 900, 1200, 16, 380, "#9AA0A8")
        rect(c, 600, 1200, 316, 14, "#C9CED8")
        fall = smooth(2.2, 2.6, t)
        if fall < 1:
            pl(c, "grechka", 760, 1450 + 300 * fall, t, "jump", "smile", face=1, s=0.38, rot=-60 * fall)
        else:
            pl(c, "grechka", 760, 1760, t, "stand", "sad", face=1, s=0.38, rot=-75)
            text(c, "ОЙ!", 760, 1480, BLACK, 80, "#FF3B30", stroke=8, stroke_col="#1A1A1A")
        for i, who in enumerate(("nazar", "david")):
            pl(c, who, 260 + i * 170, 1760, t, "stand", "shock" if fall >= 1 else "neutral", face=1, s=0.38)
    vignette(c, 0.35)


@scene("f_phone")
def scene_phone(c, t, dur):
    from ui import bubble, chat_header, hands_holding, phone_frame, screen_clip
    rect(c, 0, 0, W, H, "#273150")
    phone_frame(c)
    c.save()
    screen_clip(c)
    rect(c, 222, 302, 636, 1286, "#E9EDF2")
    k = smooth(0.1, 0.4, t)
    bubble(c, 250, 620, 580, "Тренер «Днепра»", "#1E5AA8",
           "Пацаны, это вам.\nКубок города. Финал\nв субботу. Против нашей\nакадемии. Нужно\n6 игроков.", alpha=k, size=31)
    rect(c, 222, 1500, 636, 88, "#FFFFFF")
    text(c, "Сообщение", 260, 1555, MED, 30, "#A0A7B4", align="left")
    c.restore()
    chat_header(c, "Тренер «Днепра»", "в сети", letter="Д", col="#1E5AA8")
    hands_holding(c, sleeve=MUR)


@scene("f_training")
def scene_training(c, t, dur):
    rect(c, 0, 0, W, H, "#1A1A22")
    panels = [(40, 1, "БЕГ"), (660, 2, "УДАРЫ"), (1280, 3, "ВСЕ ВМЕСТЕ")]
    for i, (y0, kind, label) in enumerate(panels):
        if t < i * dur / 3.3:
            continue
        c.save()
        c.clipRect(skiarect(30, y0, W - 30, y0 + 590))
        c.translate(0, y0 - 1100)
        yard_bg(c, t)
        rect(c, 0, 1300, W, 600, "#6A6F78")
        if kind == 1:
            for k in range(6):
                poly(c, [(150 + k * 150, 1560), (130 + k * 150, 1600), (170 + k * 150, 1600)], "#F07A1A")
            xx = 120 + 800 * ((t * 0.5) % 1)
            pl(c, "ivan", xx, 1600, t * 1.5, "run", "determined", face=1, s=0.34)
            pl(c, "nazar", xx - 160, 1600, t * 1.5, "run", "determined", face=1, s=0.34)
        elif kind == 2:
            mini_goal(c, 860, 1580, 1.0)
            kk = abs(math.sin(t * 3))
            pl(c, "artyom", 300, 1600, t, "kick", "determined", k=kk, face=1, s=0.34)
            pl(c, "mark", 860, 1590, t, "dive" if kk > 0.7 else "stand", "determined", face=-1, s=0.34)
            P.ball(c, 340 + 480 * ((t * 1.5) % 1), 1560 - 120 * math.sin(math.pi * ((t * 1.5) % 1)), 18, t * 300)
        else:
            for k, who in enumerate(HEROES6):
                who = {"ivan_cap": "ivan"}.get(who, who)
                pl(c, who, 120 + k * 165, 1600, t, "celebrate", "laugh", face=1, s=0.32)
            for k in range(12):
                ant(c, (k * 90 + t * 120) % W, 1660, 0.4)
        c.restore()
        rrect(c, 60, y0 + 20, measure(label, BLACK, 40) + 40, 64, 12, "#E53935")
        text(c, label, 80, y0 + 66, BLACK, 40, "#FFFFFF", align="left")
    vignette(c, 0.3)


@scene("f_bench")
def scene_bench(c, t, dur):
    stands(c, t, y1=1000)
    grass(c, 1000)
    rect(c, 0, 1150, W, 50, "#2A3A5A")
    rrect(c, 60, 1080, 960, 90, 20, "#1E5AA8", alpha=0.6)
    at(c, 480, 900, 1.3, P.person, "grechka", "sad", t)
    rect(c, 0, 1300, W, 80, "#5A4A3A")
    c.save()
    c.translate(800, 1500)
    rrect(c, -60, -40, 260, 90, 30, "#F0C8A0")
    for k in range(5):
        rect(c, -40 + k * 44, -40, 26, 90, "#F4F4F2", alpha=0.9)
    c.restore()
    for x in (250, 300):
        c.save()
        c.translate(x, 1350)
        c.rotate(-12)
        rect(c, -8, -600, 16, 700, "#9AA0A8")
        rrect(c, -40, -620, 80, 26, 10, "#4A4F5A")
        c.restore()
    vignette(c, 0.35)


@scene("f_penalties")
def scene_penalties(c, t, dur, stage=0):
    stands(c, t, y1=1100)
    grass(c, 1100)
    rrect(c, 70, 420, 940, 560, 24, "#0A0A0E", alpha=0.92)
    text(c, "СЕРИЯ ПЕНАЛЬТИ", 540, 510, BLACK, 56, "#FFC93C")
    rows = (("ДНЕПР", "#5BC8FF", [1, 1, 1, 1, None]), ("МУРАВЕЙНИК", "#FF6B5A", [1, 1, 1, 1, None]))
    for r, (name, col, res) in enumerate(rows):
        y = 640 + r * 180
        text(c, name, 110, y + 18, BLACK, 40, col, align="left")
        for i, v in enumerate(res):
            shown = stage >= 1 or t > 0.3 + 0.25 * (i + r * 5)
            x = 560 + i * 92
            if v is None or not shown:
                circle(c, x, y, 30, "#3A3F4A", stroke=5)
            else:
                circle(c, x, y, 30, "#2EBD59" if v else "#E53935")
    text(c, "4 : 4", 540, 940, BLACK, 60, "#FFFFFF")
    vignette(c, 0.35)


def _pitch_extra(c, t, dur, action, add):
    """New pitch actions for the final; returns (ball_x, ball_y, bulge_right, ball_right)."""
    bx = by = None
    bulge_r, ball_r = 0.0, None
    if action == "sprint":
        p = smooth(0.1, dur * 0.85, t)
        ix = 180 + 700 * p
        bx, by = ix + 50, 1600
        add(1600, lambda: pl(c, "ivan_cap", ix, 1600, t * 1.6, "run", "determined", face=1))
        add(1560, lambda: pl(c, "dn2", 520, 1560, t, "run", "shock", face=-1, rot=40 * smooth(0.6, 1.2, t)))
        add(1640, lambda: pl(c, "dn3", 700, 1640, t, "run", "shock", face=-1, rot=-30 * smooth(1.2, 1.8, t)))
        speed_lines(c, t, ix - 60, 1400, n=10)
    elif action == "foul":
        fall = smooth(0.6, 1.0, t)
        add(1600, lambda: pl(c, "artyom", 560, 1600, t, "run" if fall == 0 else "stand", "shock", face=1,
                             rot=70 * fall))
        add(1620, lambda: pl(c, "dn3", 470, 1620, t, "kick", "smirk", k=smooth(0.3, 0.6, t), face=1))
        add(1500, lambda: pl(c, "ref", 300, 1500, t, "celebrate" if t > 0.9 else "run", "stern", face=1))
        bx, by = 640, 1610
    elif action == "wall":
        for i in range(4):
            add(1560, lambda i=i: pl(c, ("dn1", "dn2", "dn3", "dn1")[i], 660 + i * 52, 1560, t, "stand", "scared",
                                     face=-1))
        add(1600, lambda: pl(c, "artyom", 330, 1620, t, "stand", "smirk", face=1))
        add(1500, lambda: pl(c, "dngk", 940, 1500, t, "stand", "determined", face=-1))
        bx, by = 420, 1620
    elif action == "freekick":
        for i in range(4):
            jump = smooth(0.4, 0.7, t) - smooth(0.9, 1.2, t)
            add(1560, lambda i=i, j=jump: pl(c, ("dn1", "dn2", "dn3", "dn1")[i], 660 + i * 52, 1560 - 120 * j, t,
                                             "jump" if j > 0.1 else "stand", "shock", face=-1))
        add(1600, lambda: pl(c, "artyom", 330, 1620, t, "kick", "determined", k=smooth(0.05, 0.3, t), face=1))
        dv = smooth(0.8, 1.4, t)
        add(1500, lambda: pl(c, "dngk", 940 - 20 * dv, 1500 - 40 * dv, t, "dive" if dv else "stand", "shock",
                             rot=-60 * dv, face=-1))
        p = smooth(0.3, 1.6, t)
        x = 420 + (990 - 420) * p
        y = 1620 - 520 * math.sin(math.pi * p) * (1 - 0.3 * p) - 290 * p
        curl = 140 * math.sin(math.pi * p)
        bx, by = x, y - curl * 0.3
        if t > 1.6:
            bulge_r, ball_r = smooth(1.6, 1.9, t), (990, 1330)
    elif action == "pen_ivan":
        kk = smooth(0.7, 1.0, t)
        p = smooth(1.0, 1.6, t)
        bx, by = 330 + (990 - 330) * p, 1600 - 270 * p - 60 * math.sin(math.pi * p)
        if t > 1.6:
            bulge_r, ball_r = smooth(1.6, 1.9, t), (990, 1330)
        add(1600, lambda: pl(c, "ivan_cap", 230 + 60 * smooth(0, 0.8, t), 1600, t, "kick" if t > 0.6 else "run",
                             "determined" if t < 1.7 else "laugh", k=kk, face=1))
        dv = smooth(1.1, 1.5, t)
        add(1500, lambda: pl(c, "dngk", 900, 1500 - 50 * dv, t, "dive" if dv else "stand", "shock", rot=70 * dv,
                             face=1))
    elif action == "celebrate6":
        for i, who in enumerate(("mark", "artyom", "nazar", "ivan_cap", "david")):
            x = 140 + i * 190
            add(1600 + (i % 2) * 40, lambda w=who, x=x, i=i: pl(c, w, x, 1600 + (i % 2) * 40 - 60 * abs(
                math.sin(t * 6 + i)), t, "celebrate", "laugh", face=1 if i < 3 else -1))
        add(1700, lambda: pl(c, "grechka", 540, 1720 - 30 * abs(math.sin(t * 5)), t, "celebrate", "laugh", face=1))
        rnd = random.Random(int(t * 3) + 7)
        for _ in range(80):
            circle(c, rnd.uniform(0, W), rnd.uniform(0, H), rnd.uniform(4, 9),
                   rnd.choice(["#FFC93C", MUR, "#FFFFFF", "#2EBD59"]), alpha=0.85)
    return bx, by, bulge_r, ball_r
