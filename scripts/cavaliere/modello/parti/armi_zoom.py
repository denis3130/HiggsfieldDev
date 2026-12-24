"""armi_zoom.py uscita altezza file:x0,y0,x1,y1 ...  affianca ritagli ingranditi di foto in prove/ (coordinate in pixel della foto)"""
import sys; from PIL import Image, ImageDraw
R = '../cav/prove/'; H = int(sys.argv[2]); ims = []
for a in sys.argv[3:]:
    f, b = a.split(':'); i = Image.open(R + f).convert('RGB').crop(tuple(map(int, b.split(',')))); i = i.resize((int(i.width * H / i.height), H), Image.LANCZOS); ImageDraw.Draw(i).text((6, 4), f, fill=(255, 210, 120)); ims.append(i)
F = Image.new('RGB', (sum(i.width for i in ims), H)); x = 0
for i in ims: F.paste(i, (x, 0)); x += i.width
F.save(R + sys.argv[1]); print(F.size)
