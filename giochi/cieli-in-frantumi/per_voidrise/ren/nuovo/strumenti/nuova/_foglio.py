# contact sheet of a turn: python3 _foglio.py <prefix> <zoom> <out> [angles] [crop x0,y0,x1,y1] [cols]
import sys
from PIL import Image, ImageDraw
pre, z, out = sys.argv[1:4]
angs = [a for a in sys.argv[4].split(',')] if len(sys.argv) > 4 else [str(a) for a in range(0, 95, 5)]
box = tuple(map(int, sys.argv[5].split(','))) if len(sys.argv) > 5 else None
cols = int(sys.argv[6]) if len(sys.argv) > 6 else 7
ims = [Image.open('%s_%s_0_%s.png' % (pre, a, z)) for a in angs]
if box: ims = [im.crop(box) for im in ims]
W, H = ims[0].size; rows = (len(ims) + cols - 1) // cols
sheet = Image.new('RGB', (cols * W, rows * (H + 18)), 'white'); d = ImageDraw.Draw(sheet)
for i, (a, im) in enumerate(zip(angs, ims)):
    x, y = (i % cols) * W, (i // cols) * (H + 18)
    sheet.paste(im, (x, y + 18)); d.text((x + 5, y + 3), a, fill='black')
sheet.save(out); print(sheet.size)
