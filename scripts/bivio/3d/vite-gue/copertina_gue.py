# copertina_gue.py <sinistra.png> <destra.png> <uscita.png>: la copertina 16:9 di «E se fossi nato come Guè Pequeno?», come quella
# di Senti Qua! divisa in due: a sinistra il neonato con la palpebra sinistra più bassa e «ANNO 1», a destra Guè sul palco di San Siro
# davanti al suo nome sullo schermo e «OGGI». I due fermi immagine puliti (senza scritte) vengono dal film, dalla cartella di lavoro:
#   FORMATO=16x9 node rr/prova_cam.mjs vite-gue vite-gue/copertina.json out/vite-gue/copertina/finale
# (copertina.json: il neonato da vicino a 40 s; Guè a 419 s con la camera dal basso e lo schermo «GUÈ» più piccolo e più in basso).
# Scrive anche <uscita>_piccola.png (640×360, come si vede nella lista dei video); per YouTube va una JPG 1280×720 sotto i 2 MB.
import sys, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
SX, DX, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fonts', 'figtree-800.woff2')   # il font dei sottotitoli
W, H = 1920, 1080
a = Image.open(SX).convert('RGB'); b = Image.open(DX).convert('RGB')
cx_a = int(sys.argv[4]) if len(sys.argv) > 4 else 960; cx_b = int(sys.argv[5]) if len(sys.argv) > 5 else 960
img = Image.new('RGB', (W, H))
img.paste(a.crop((cx_a - 480, 0, cx_a + 480, H)), (0, 0)); img.paste(b.crop((cx_b - 480, 0, cx_b + 480, H)), (960, 0))
# un velo scuro in alto per leggere le scritte
velo = Image.new('L', (W, H), 0); dv = ImageDraw.Draw(velo)
for y in range(320): dv.line([(0, y), (W, y)], fill=int(120 * (1 - y / 320) ** 1.6))
img = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), img, velo)
d = ImageDraw.Draw(img)
# la riga bianca in mezzo, col bordo nero
d.rectangle([W // 2 - 9, 0, W // 2 + 9, H], fill=(11, 11, 14)); d.rectangle([W // 2 - 6, 0, W // 2 + 6, H], fill=(255, 255, 255))
def scritta(testo, cx, cy, colore, dim=170):
    f = ImageFont.truetype(FONT, dim); x0, y0, x1, y1 = d.textbbox((0, 0), testo, font=f, stroke_width=16)
    x, y = cx - (x1 - x0) / 2 - x0, cy - (y1 - y0) / 2 - y0
    # l'ombra sotto, poi il bordo nero spesso, poi il colore
    om = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(om).text((x + 8, y + 12), testo, font=f, fill=(0, 0, 0, 170), stroke_width=18, stroke_fill=(0, 0, 0, 170))
    img.paste(om.filter(ImageFilter.GaussianBlur(8)), (0, 0), om.filter(ImageFilter.GaussianBlur(8)))
    ImageDraw.Draw(img).text((x, y), testo, font=f, fill=colore, stroke_width=16, stroke_fill=(11, 11, 14))
scritta('ANNO 1', 480, 150, (255, 255, 255))
scritta('OGGI', 1440, 150, (255, 210, 63))
img.save(OUT, quality=95)
img.resize((640, 360), Image.LANCZOS).save(OUT.replace('.png', '_piccola.png'))
print('scritta', OUT)
