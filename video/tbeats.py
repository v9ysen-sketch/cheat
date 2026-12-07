"""One frame per beat:  python3 tbeats.py N out.png"""
import sys
from PIL import Image
import build
n = int(sys.argv[1])
build.PART = n
build.setup(n)
build.EV.extend(build.sfx_events(build.TL))
ims = []
for b in build.TL:
    t = b["start"] + 0.7 * (b["end"] - b["start"])
    ims.append(Image.fromarray(build.frame(int(t * build.FPS))).resize((216, 384)))
cols = 8
rows = (len(ims) + cols - 1) // cols
sh = Image.new("RGB", (cols * 216, rows * 384))
for i, im in enumerate(ims):
    sh.paste(im, ((i % cols) * 216, (i // cols) * 384))
sh.save(sys.argv[2])
print(n, len(ims), round(build.TOTAL, 1))
