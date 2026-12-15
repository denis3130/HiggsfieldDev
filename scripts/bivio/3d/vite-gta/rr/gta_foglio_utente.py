#!/usr/bin/env python3
# gta_foglio_utente.py <uscita.png> <tempo:Etichetta> ...: un foglio da mandare all'utente con i fermi immagine del film
# (out/vite-gta/stills/t<tempo>.png, quelli di gta_luce.py), 4 per riga, ognuno con minuto e argomento sotto.
# Esempio: python3 rr/gta_foglio_utente.py out/foglio.png 1.2:Apertura 36.88:Dundee
import sys, os
from PIL import Image, ImageDraw, ImageFont
AQ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
FONT = os.path.join(AQ, 'vite-gta', 'fonts', 'figtree-800.woff2')
OUT = sys.argv[1]; voci = [a.split(':', 1) for a in sys.argv[2:]]
TW, TH, BAR, COLS, GAP = 640, 360, 44, 4, 10
f = ImageFont.truetype(FONT, 26); fs = ImageFont.truetype(FONT, 20)
righe = (len(voci) + COLS - 1) // COLS
W = COLS * TW + (COLS + 1) * GAP; H = righe * (TH + BAR) + (righe + 1) * GAP + 70
img = Image.new('RGB', (W, H), (11, 11, 14)); d = ImageDraw.Draw(img)
d.text((GAP * 2, 14), 'IL LATO OSCURO DI GTA · fermi immagine dal film (solo da guardare)', font=f, fill=(255, 210, 63))
for i, (t, et) in enumerate(voci):
    p = os.path.join(AQ, 'out', 'vite-gta', 'stills', f't{float(t):.3f}.png')
    if not os.path.exists(p):
        print('manca', p); continue
    x = GAP + (i % COLS) * (TW + GAP); y = 70 + GAP + (i // COLS) * (TH + BAR + GAP)
    img.paste(Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS), (x, y))
    s = int(float(t)); d.text((x + 6, y + TH + 8), f'{s // 60}:{s % 60:02d}', font=fs, fill=(255, 210, 63))
    d.text((x + 70, y + TH + 8), et, font=fs, fill=(235, 235, 235))
img.save(OUT)
print('foglio', OUT, img.size)
