# copertina_gta.py <fermo.png> <uscita.png> [spostamento_x]: la miniatura 16:9 di «Il lato oscuro di GTA».
# Il fermo immagine pulito (senza scritte) viene dal film, dalla cartella di lavoro:
#   FORMATO=16x9 node rr/prova_cam.mjs vite-gta vite-gta/copertina.json out/vite-gta/copertina/finale
# Sopra ci vanno solo due scritte: «IL LATO OSCURO» in giallo in alto a destra e «GTA» enorme in bianco in basso a sinistra, bordo nero spesso
# (si legge anche a 168×94 px, come nella lista dei video). Niente copertine né loghi dei giochi, niente persone vere, niente violenza.
# Scrive <uscita>.png (1920×1080), <uscita>_piccola.png (640×360) e <uscita>.jpg (1280×720, sotto i 2 MB, quella che va su YouTube).
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
DX = int(sys.argv[3]) if len(sys.argv) > 3 else 0
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'figtree-800.woff2')   # il font dei sottotitoli
W, H = 1920, 1080
img = Image.open(SRC).convert('RGB').resize((W, H), Image.LANCZOS)
if DX: img = img.transform((W, H), Image.AFFINE, (1, 0, -DX, 0, 1, 0), Image.BICUBIC)
# un po' più di contrasto e il rosso scuro dei titoli, poi i veli dove vanno le scritte
img = Image.blend(img, Image.new('RGB', (W, H), (90, 8, 12)), 0.10)
velo = Image.new('L', (W, H), 0); dv = ImageDraw.Draw(velo)
for y in range(H):                                         # in basso più scuro (dietro «GTA»), in alto un po' (dietro «IL LATO OSCURO»)
    k = max(0.0, (y - H * 0.38) / (H * 0.62)); dv.line([(0, y), (W, y)], fill=int(165 * k ** 1.5))
for y in range(300): dv.line([(0, y), (W, y)], fill=max(int(velo.getpixel((0, y))), int(125 * (1 - y / 300) ** 1.6)))
img = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), img, velo)

def scritta(testo, x, y, colore, dim, ancora='la', bordo=22, alone=None):
    f = ImageFont.truetype(FONT, dim)
    x0, y0, x1, y1 = ImageDraw.Draw(img).textbbox((0, 0), testo, font=f, anchor=ancora, stroke_width=bordo)
    om = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(om).text((x + 10, y + 16), testo, font=f, anchor=ancora, fill=(0, 0, 0, 190), stroke_width=bordo + 2, stroke_fill=(0, 0, 0, 190))
    om = om.filter(ImageFilter.GaussianBlur(10)); img.paste(om, (0, 0), om)
    if alone:
        gl = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(gl).text((x, y), testo, font=f, anchor=ancora, fill=alone + (230,), stroke_width=bordo + 6, stroke_fill=alone + (230,))
        gl = gl.filter(ImageFilter.GaussianBlur(26)); img.paste(gl, (0, 0), gl)
    ImageDraw.Draw(img).text((x, y), testo, font=f, anchor=ancora, fill=colore, stroke_width=bordo, stroke_fill=(11, 11, 14))
    return (x0 + x, y0 + y, x1 + x, y1 + y)

scritta('IL LATO OSCURO', W - 70, 60, (255, 210, 63), 150, ancora='ra', bordo=18)
scritta('GTA', 60, H + 40, (255, 255, 255), 640, ancora='ld', bordo=30, alone=(255, 210, 63))
img.save(OUT, quality=95)
img.resize((640, 360), Image.LANCZOS).save(OUT.replace('.png', '_piccola.png'))
j = img.resize((1280, 720), Image.LANCZOS); q = 92
while True:                                                # YouTube accetta miniature fino a 2 MB
    j.save(OUT.replace('.png', '.jpg'), quality=q)
    if os.path.getsize(OUT.replace('.png', '.jpg')) < 1_900_000 or q <= 70: break
    q -= 4
print('scritta', OUT, 'jpg', os.path.getsize(OUT.replace('.png', '.jpg')) // 1024, 'KB')
