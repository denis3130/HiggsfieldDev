# foglio.py: a contact sheet of the viewer's shots (prefix_yaw_pitch_zoom.png), optionally with his drawings
import sys, glob, os
from PIL import Image, ImageDraw
pre = sys.argv[1]; out = sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4; lato = int(sys.argv[4]) if len(sys.argv) > 4 else 420
fs = sorted(glob.glob(pre if '*' in pre else pre + '_*.png'), key=os.path.getmtime)
ims = []
for f in fs:
    im = Image.open(f).convert('RGB').resize((lato, lato), Image.LANCZOS); d = ImageDraw.Draw(im)
    d.text((8, 8), os.path.basename(f)[:-4], fill=(20, 20, 20)); ims.append(im)
rows = (len(ims) + cols - 1) // cols
c = Image.new('RGB', (cols * lato, rows * lato), 'white')
for i, im in enumerate(ims): c.paste(im, ((i % cols) * lato, (i // cols) * lato))
c.save(out); print(out, c.size)
