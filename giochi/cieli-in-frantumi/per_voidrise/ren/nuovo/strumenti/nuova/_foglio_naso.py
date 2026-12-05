# _foglio_naso.py <out.png> <scale> <dir>:<angles comma>:<zoom tag> ...   one row per spec, nose crops side by side
import sys, math
from PIL import Image, ImageDraw
out, S = sys.argv[1], int(sys.argv[2])
rows = []
for spec in sys.argv[3:]:
    d, angs, z = spec.split(':')
    row = []
    for a in [int(v) for v in angs.split(',')]:
        sg = 1 if a > 0 else -1
        if z == 'z0':
            cx = int(341 - sg * 2.75 * abs(a)) - sg * 6; box = (cx - 50, 250, cx + 50, 335)
        elif z == 'z2':
            box = (90, 235, 240, 400) if sg > 0 else (450, 235, 600, 400)
        else:  # phone, dpr 2
            cx = int(352 - sg * 4.0 * abs(a)) - sg * 10; box = (cx - 80, 480, cx + 80, 640)
        im = Image.open(f'{d}/{a}_0.png').convert('RGB').crop(box)
        im = im.resize((im.width * S, im.height * S), Image.NEAREST)
        ImageDraw.Draw(im).text((4, 4), f'{d.split("_")[-1]} {a}', fill=(255, 0, 0)); row.append(im)
    rows.append(row)
W = max(sum(i.width + 4 for i in r) for r in rows); H = sum(max(i.height for i in r) + 4 for r in rows)
sh = Image.new('RGB', (W, H), 'white'); y = 0
for r in rows:
    x = 0
    for i in r: sh.paste(i, (x, y)); x += i.width + 4
    y += max(i.height for i in r) + 4
sh.save(out); print(out, sh.size)
