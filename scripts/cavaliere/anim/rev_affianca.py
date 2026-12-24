# rev_affianca.py (animatore revisore): prove/prima_<mossa>.jpg e prove/dopo_<mossa>.jpg una sopra l'altra, stesso istante nella stessa colonna.
#   da cav/: [DA=prima A=dopo USCITA=animatore] ../umano/v/bin/python anim/rev_affianca.py [vista 0|1] Mossa1 Mossa2 ...   -> prove/<uscita>_<mossa>[_lato].jpg
import sys, os; from PIL import Image, ImageDraw, ImageFont
P = '../cav/prove/'; a = sys.argv[1:]; v = int(a.pop(0)) if a[0] in '01' else 0
try: F = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 26)
except Exception: F = ImageFont.load_default()
for n in a:
    A, B = (Image.open(f'{P}{k}_{n}.jpg').convert('RGB') for k in (os.environ.get('DA', 'prima'), os.environ.get('A', 'dopo'))); W, H = A.size; h = H // 4; assert A.size == B.size, (n, A.size, B.size)
    o = Image.new('RGB', (W, 4 * h + 2 * 40 + 8), (24, 24, 28)); d = ImageDraw.Draw(o); y = 0
    for riga in (0, 1):
        for im, t, c in ((A, 'PRIMA', (255, 150, 130)), (B, 'ADESSO', (150, 235, 160))):
            r = im.crop((0, (2 * v + riga) * h, W, (2 * v + riga + 1) * h)); d.rectangle((0, y, W, y + 20), fill=(24, 24, 28)); o.paste(r, (0, y + 20)); d.rectangle((0, y, 260, y + 20), fill=(24, 24, 28)); d.text((6, y - 6), f'{t}  {n}', font=F, fill=c); y += h + 20
        y += 4
    f = f'{P}{os.environ.get("USCITA", "animatore")}_{n}{"_lato" if v else ""}.jpg'; o.save(f, quality=90); print(f, o.size)
