# fiale_foglio.py: unisce foto in un foglio con i nomi. python parti/fiale_foglio.py uscita.png colonne lato foto1.png foto2.png ... [ritaglio=x0,y0,x1,y1]
import sys; from PIL import Image, ImageDraw
a = [x for x in sys.argv[1:] if not x.startswith('ritaglio=')]; r = [x.split('=')[1] for x in sys.argv if x.startswith('ritaglio=')]; via, col, lato = a[0], int(a[1]), int(a[2]); im = []
for f in a[3:]:
    i = Image.open(f).convert('RGB'); i = i.crop(tuple(map(int, r[0].split(',')))) if r else i; h = round(lato * i.height / i.width); i = i.resize((lato, h), 3); d = ImageDraw.Draw(i); n = f.split('/')[-1][:-4]; d.text((9, 9), n, fill=(0, 0, 0)); d.text((8, 8), n, fill=(255, 220, 160)); im.append(i)
H = max(i.height for i in im); W = Image.new('RGB', (col * lato, -(-len(im) // col) * H)); [W.paste(i, (lato * (k % col), H * (k // col))) for k, i in enumerate(im)]; W.save(via); print(via, W.size)
