"""Scritte e oggettini piatti da incollare sulla texture: tessere, toppe, fasce, cerotti, braccialetti. Nomi inventati, nessun marchio."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

F = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'


def scritta(d, x, y, t, h, c, larga=None):
    f = ImageFont.truetype(F, h)
    while larga and d.textlength(t, font=f) > larga and h > 6: h -= 1; f = ImageFont.truetype(F, h)
    d.text((x, y), t, font=f, fill=c, anchor='mm')


def numeri(im, sfoca=0): return np.asarray(im.filter(ImageFilter.GaussianBlur(sfoca)) if sfoca else im, np.float32) / 255


def tessera(ruolo, uomo=True, capelli=(52, 38, 30), w=400, h=205):
    """Tessera dell'ospedale: fascia blu, sagoma sbiadita al posto della foto."""
    im = Image.new('RGB', (w, h), (214, 216, 212)); d = ImageDraw.Draw(im); d.rectangle((0, 0, w, 46), fill=(36, 74, 104)); scritta(d, w * .5, 24, 'OSPEDALE CIVILE', 27, (226, 230, 230), w - 30); x, y, a, b = int(w * .69), 60, int(w * .95), h - 14; d.rectangle((x, y, a, b), fill=(168, 178, 186)); m = (x + a) // 2
    d.ellipse((m - 38, b - 44, m + 38, b + 50), fill=(196, 200, 204)); d.rectangle((m - 9, b - 62, m + 9, b - 30), fill=(196, 150, 124)); d.ellipse((m - 21, y + 14, m + 21, y + 72), fill=(202, 158, 132)); d.pieslice((m - 24, y + 6, m + 24, y + 58), 180, 360, fill=capelli)
    if not uomo: d.rectangle((m - 25, y + 30, m - 17, y + 78), fill=capelli); d.rectangle((m + 17, y + 30, m + 25, y + 78), fill=capelli)
    d.rectangle((x, b, a, h), fill=(214, 216, 212)); scritta(d, w * .35, 82, ruolo, 31, (30, 40, 52), w * .6)
    for i, l in enumerate((.56, .44)): d.rectangle((w * .06, 112 + i * 24, w * (.06 + l), 121 + i * 24), fill=(120, 128, 134))
    for i in range(34): d.rectangle((w * .06 + i * 6.4, 166, w * .06 + i * 6.4 + 1 + (i * 7) % 4, 192), fill=(40, 40, 44))
    return numeri(im, .8)


def toppa(testo, sotto='', fondo=(28, 32, 40), segno=(196, 190, 170), lato=256):
    """Toppa tonda ricamata, col trasparente attorno."""
    im = Image.new('RGBA', (lato, lato), (*fondo, 0)); d = ImageDraw.Draw(im); d.ellipse((6, 6, lato - 6, lato - 6), fill=(*segno, 255)); d.ellipse((16, 16, lato - 16, lato - 16), fill=(*fondo, 255)); d.ellipse((24, 24, lato - 24, lato - 24), outline=(*segno, 255), width=2); c = lato // 2
    d.polygon([(c - 34, 66), (c + 34, 66), (c + 34, 104), (c, 146), (c - 34, 104)], fill=(*segno, 255)); d.polygon([(c - 25, 75), (c + 25, 75), (c + 25, 101), (c, 133), (c - 25, 101)], fill=(*fondo, 255)); d.rectangle((c - 4, 80, c + 4, 122), fill=(*segno, 255))
    scritta(d, c, 170, testo, 32, (*segno, 255), lato * .72)
    if sotto: scritta(d, c, 200, sotto, 22, (*segno, 255), lato * .5)
    g = np.random.default_rng(1).normal(0, 9, (lato, lato, 1)); a = np.asarray(im, np.float32).copy(); a[..., :3] = np.clip(a[..., :3] + g, 0, 255); return np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255


def fascia(testo, w=1000, h=230, fondo=(188, 190, 186), inchiostro=(22, 22, 24)):
    im = Image.new('RGB', (w, h), fondo); d = ImageDraw.Draw(im); scritta(d, w / 2, h / 2, testo, 170, inchiostro, w * .86); return numeri(im, 1.2)


def etichetta(testo, w=300, h=90, fondo=(196, 194, 184), inchiostro=(26, 26, 28)):
    im = Image.new('RGB', (w, h), (60, 60, 62)); d = ImageDraw.Draw(im); d.rectangle((6, 6, w - 6, h - 6), fill=fondo); scritta(d, w / 2, h / 2, testo, 46, inchiostro, w * .86); return numeri(im, .8)


def vuoto(w, h): im = Image.new('RGBA', (w * 2, h * 2), (225, 225, 220, 0)); return im, ImageDraw.Draw(im)
def pronto(im, sfoca=.8): return numeri(im.resize((im.width // 2, im.height // 2), Image.LANCZOS).filter(ImageFilter.GaussianBlur(sfoca)))


def cerotto_flebo(strappata=True):
    """Medicazione della flebo: pellicola trasparente, due strisce di cerotto, attacco dell'ago (e un pezzo di tubicino rimasto)."""
    im, d = vuoto(300, 400); d.rounded_rectangle((60, 60, 540, 740), 50, fill=(206, 208, 200, 88), outline=(232, 232, 226, 190), width=10); d.line([(300, 330), (300, 470)], fill=(222, 226, 228, 255), width=20); d.rounded_rectangle((272, 440, 328, 560), 14, fill=(214, 120, 150, 255)); d.rounded_rectangle((254, 462, 346, 492), 10, fill=(200, 104, 136, 255)); d.rounded_rectangle((280, 555, 320, 640), 8, fill=(226, 228, 224, 255))
    if strappata: d.line([(300, 640), (316, 700), (290, 760), (330, 796)], fill=(208, 214, 214, 230), width=16)
    for x, y, g in ((300, 420, 8), (292, 600, -11)): s = Image.new('RGBA', (520, 92), (228, 225, 214, 250)); e = ImageDraw.Draw(s); [e.line([(i, 0), (i + 6, 92)], fill=(210, 206, 194, 250), width=2) for i in range(0, 520, 11)]; s = s.rotate(g, expand=True); im.alpha_composite(s, (x - s.width // 2, y - s.height // 2))
    return pronto(im)


def elettrodo():
    """Elettrodo del monitor: disco di spugna, gel, bottone di metallo. Ritorna (disegno, dov'e' il metallo)."""
    im, d = vuoto(200, 200); d.ellipse((16, 16, 384, 384), fill=(214, 214, 206, 255)); d.ellipse((40, 40, 360, 360), outline=(188, 190, 184, 255), width=5); d.polygon([(170, 372), (230, 372), (222, 398), (178, 398)], fill=(204, 204, 196, 255)); d.ellipse((128, 128, 272, 272), fill=(178, 184, 184, 255)); d.ellipse((160, 160, 240, 240), fill=(150, 150, 146, 255)); d.ellipse((176, 176, 224, 224), fill=(196, 196, 190, 255)); m = Image.new('L', (400, 400), 0); ImageDraw.Draw(m).ellipse((160, 160, 240, 240), fill=255); return pronto(im), numeri(m.resize((200, 200)), 1)


def piastra():
    """Piastra del defibrillatore: spugna bianca con bordo, disegnino di dove va messa, linguetta del cavo."""
    im, d = vuoto(260, 360); d.rounded_rectangle((12, 12, 508, 708), 90, fill=(206, 206, 196, 255)); d.rounded_rectangle((52, 52, 468, 668), 70, fill=(222, 222, 214, 255), outline=(170, 176, 178, 255), width=6); d.rounded_rectangle((150, 170, 370, 470), 40, outline=(60, 84, 116, 255), width=9); d.ellipse((222, 96, 298, 168), outline=(60, 84, 116, 255), width=9); d.rounded_rectangle((272, 300, 336, 390), 14, fill=(60, 84, 116, 255)); d.rounded_rectangle((176, 212, 236, 296), 14, outline=(60, 84, 116, 255), width=7); d.rectangle((210, 600, 310, 716), fill=(120, 126, 130, 255)); d.line([(150, 528), (370, 528)], fill=(120, 128, 136, 255), width=8); d.line([(180, 556), (340, 556)], fill=(150, 156, 160, 255), width=6); return pronto(im)


def cerotto(w=300, h=110):
    im, d = vuoto(w, h); d.rounded_rectangle((8, 8, 2 * w - 8, 2 * h - 8), 46, fill=(206, 176, 144, 255)); d.rectangle((w * .72, 26, w * 1.28, 2 * h - 26), fill=(214, 188, 158, 255)); [d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(176, 146, 116, 255)) for x in range(30, 2 * w - 20, 26) for y in range(30, 2 * h - 20, 26)]; return pronto(im)
