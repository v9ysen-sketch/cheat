"""Contact sheet of scenes:  python3 tsheet.py out.png  (edit SHOTS below)."""
import sys
import skia
from PIL import Image
import gfx, ui, football_art  # noqa
SHOTS = [
 ("f_poster", {}, 1.0), ("f_stadium", {}, 1.0), ("f_lineup", dict(who="mark", role="ВРАТАРЬ", name="МАРК МИЛОВ", num=1), 1.0),
 ("f_lineup", dict(who="grechka", role="КАПИТАН · НАПАДАЮЩИЙ", name="ГРЕЧКА", num=9), 1.0), ("f_locker", dict(mood="normal"), 1.0),
 ("f_char", dict(who="nazar", expr="determined", bg="locker"), 1.0), ("f_char", dict(who="dn1", expr="smirk"), 1.0),
 ("f_pitch", dict(action="kickoff"), 1.5), ("f_pitch", dict(action="dn_goal"), 1.5), ("f_pitch", dict(action="swarm"), 3.0),
 ("f_pitch", dict(action="tackle"), 1.1), ("f_pitch", dict(action="pass"), 1.5), ("f_pitch", dict(action="grechka_goal"), 1.0),
 ("f_pitch", dict(action="save"), 2.6), ("f_pitch", dict(action="header"), 1.6), ("f_pitch", dict(action="bicycle"), 1.9),
 ("f_goal", {}, 0.6), ("f_pitch", dict(action="celebrate"), 1.0), ("f_board", dict(h=2, a=2, minute="90+3'"), 1.0),
 ("f_char", dict(who="coach_d", expr="smile"), 1.0), ("f_cup", {}, 1.0),
]
cols, tw, th = 7, 270, 480
rows = (len(SHOTS) + cols - 1) // cols
sheet = Image.new("RGB", (cols * tw, rows * th))
surf = skia.Surface(gfx.W, gfx.H)
for i, (nm, kw, t) in enumerate(SHOTS):
    c = surf.getCanvas()
    c.clear(skia.ColorBLACK)
    ui.SCENES[nm](c, t, 3.4, **kw)
    arr = surf.makeImageSnapshot().toarray(colorType=skia.kRGBA_8888_ColorType)[..., :3]
    sheet.paste(Image.fromarray(arr).resize((tw, th), Image.LANCZOS), ((i % cols) * tw, (i // cols) * th))
sheet.save(sys.argv[1] if len(sys.argv) > 1 else "sheet.png")
