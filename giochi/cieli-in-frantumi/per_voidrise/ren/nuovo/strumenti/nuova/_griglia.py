# _griglia.py: crops of several renders, zoomed, in a grid. usage: _griglia.py out.png cols zoom file:x0,y0,x1,y1 ...
import sys
from PIL import Image, ImageDraw
out, cols, zoom = sys.argv[1], int(sys.argv[2]), float(sys.argv[3])
items = []
for a in sys.argv[4:]:
    f, b = a.rsplit(':', 1); b = tuple(int(v) for v in b.split(','))
    im = Image.open(f).convert('RGB').crop(b); im = im.resize((int(im.width * zoom), int(im.height * zoom)), Image.LANCZOS)
    ImageDraw.Draw(im).text((4, 4), f, fill=(0, 0, 0)); items.append(im)
w = max(i.width for i in items); h = max(i.height for i in items); rows = (len(items) + cols - 1) // cols
G = Image.new('RGB', (w * cols, h * rows), (255, 255, 255))
for k, im in enumerate(items): G.paste(im, ((k % cols) * w, (k // cols) * h))
G.save(out); print(out, G.size)
