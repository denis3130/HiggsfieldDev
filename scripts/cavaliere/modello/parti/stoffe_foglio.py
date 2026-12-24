# stoffe_foglio.py <uscita> <largh> img1 img2 ... : affianca immagini (ritaglio opzionale nome@x0,y0,x1,y1)
import sys; from PIL import Image
u, h, L = sys.argv[1], int(sys.argv[2]), sys.argv[3:]; r = []
for a in L:
    if a == '/': r.append(None); continue
    f, *c = a.split('@'); im = Image.open(f).convert('RGB'); im = im.crop(tuple(int(x) for x in c[0].split(','))) if c else im; r.append(im.resize((round(im.width * h / im.height), h), Image.LANCZOS))
righe = [[]]
for im in r: righe.append([]) if im is None else righe[-1].append(im)
W = max(sum(i.width + 6 for i in q) for q in righe); o = Image.new('RGB', (W, (h + 6) * len(righe)), (60, 60, 60))
for k, q in enumerate(righe):
    x = 0
    for im in q: o.paste(im, (x, k * (h + 6))); x += im.width + 6
o.save(u)
