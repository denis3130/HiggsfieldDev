#!/usr/bin/env python3
# canale_grafica_scene.py "Nome del canale" ["frase"] <cartella_scene> <cartella_uscita>
# Logo 800×800 e banner 2560×1440 «ricchi» (16/12): invece delle sole scritte su nero usa fermi immagine puliti del NOSTRO film, cioè set 3D nostri
# (la città di notte con le insegne, l'hotel col pulmino della polizia, i tetti con le luci). Niente loghi, marchi, volti o immagini di terzi, niente
# personaggi che rappresentano persone vere: solo ambienti. Font e colori sono quelli dei video (nero #0B0B0E, giallo #FFD23F, Figtree 800).
# I fermi immagine si fanno dal film (da /home/user/lavoro3d):
#   FORMATO=16x9 node rr/prova_cam.mjs vite-gta <repo>/scripts/youtube/canale_scene_jobs.json out/canale/<nome>/scene
# La filigrana «ISCRIVITI» resta quella di canale_grafica.py (non ha nessun nome dentro): questo script non la rifà.
# Scrive logo_800.png, banner_2560x1440.jpg (da caricare; il .png è identico ma pesa 6,05 MB e il limite di YouTube è 6 MB),
# banner_controllo.png (con il rettangolo di sicurezza 1546×423, da non caricare) e due anteprime
# (anteprima_telefono.png = la parte che si vede sul telefono, anteprima_computer.png = la fascia che si vede da computer).
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops, ImageEnhance

NOME = sys.argv[1] if len(sys.argv) > 1 else 'Nome del canale'
SOTTO = sys.argv[2] if len(sys.argv) > 2 else 'Il lato oscuro di ciò che ami'
SCENE = sys.argv[3] if len(sys.argv) > 3 else '.'
OUT = sys.argv[4] if len(sys.argv) > 4 else '.'
os.makedirs(OUT, exist_ok=True)
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bivio', '3d', 'vite-gta', 'fonts', 'figtree-800.woff2')
NERO, GIALLO, BIANCO = (11, 11, 14), (255, 210, 63), (255, 255, 255)
rng = np.random.default_rng(7)


def scena(nome):
    return Image.open(os.path.join(SCENE, nome + '.png')).convert('RGB')


def pannello(img, W, H, u, v, px, py, s):
    """Mette il punto (u, v) della scena (frazioni 0–1) nel pixel (px, py) dell'uscita W×H, ingrandendo di s volte."""
    iw, ih = img.size
    x0, y0 = u * iw * s - px, v * ih * s - py
    return img.transform((W, H), Image.AFFINE, (1 / s, 0, x0 / s, 0, 1 / s, y0 / s), resample=Image.BICUBIC, fillcolor=(0, 0, 0))


def grading(img, sat=1.0, con=1.0, lum=1.0, tinta=None, k=0.0):
    img = ImageEnhance.Color(img).enhance(sat)
    img = ImageEnhance.Contrast(img).enhance(con)
    img = ImageEnhance.Brightness(img).enhance(lum)
    if tinta:
        img = Image.blend(img, Image.new('RGB', img.size, tinta), k)
    return img


def vignetta(img, forza=0.8, raggio=1.0, esponente=2.2):
    W, H = img.size
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    d = np.sqrt(((x - W / 2) / (W / 2)) ** 2 + ((y - H / 2) / (H / 2)) ** 2) / raggio
    m = np.clip(np.clip(d, 0, 1.5) ** esponente * forza, 0, 1)
    a = np.asarray(img).astype(np.float32) * (1 - m)[..., None]
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))


def grana(img, ampiezza=6.0):
    a = np.asarray(img).astype(np.float32)
    n = rng.normal(0, ampiezza, a.shape[:2])[..., None]
    return Image.fromarray((a + n).clip(0, 255).astype(np.uint8))


def poligono(size, punti, sfuma=0.0):
    W, H = size
    m = Image.new('L', (W * 2, H * 2), 0)
    ImageDraw.Draw(m).polygon([(x * 2, y * 2) for x, y in punti], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    return m.filter(ImageFilter.GaussianBlur(sfuma)) if sfuma else m


def alone(img, maschera, colore, raggio, forza=1.0):
    """Un bagliore di colore dietro la forma della maschera (L)."""
    m = maschera.filter(ImageFilter.GaussianBlur(raggio)).point(lambda p: min(255, int(p * forza)))
    return Image.composite(Image.new('RGB', img.size, colore), img, m)


def bagliore_luci(img, raggio=22, forza=0.85, soglia=150):
    """Fa «sbocciare» le luci più chiare (finestre, lampioni, insegne), come il bagliore del film."""
    chiare = img.point(lambda p: p if p > soglia else 0)
    return ImageChops.screen(img, ImageEnhance.Brightness(chiare.filter(ImageFilter.GaussianBlur(raggio))).enhance(forza))


def fonte(dim):
    return ImageFont.truetype(FONT, dim)


def adatta(s, larghezza, max_dim):
    f = fonte(max_dim)
    w = ImageDraw.Draw(Image.new('RGB', (10, 10))).textlength(s, font=f)
    return max_dim if w <= larghezza else int(max_dim * larghezza / w)


def titolo(img, s, xy, dim, bordo=14, profondita=18, colore_alone=GIALLO, forza_alone=0.55):
    """Scritta grossa in bianco col bordo nero, spessore giallo-arancio sotto a destra e un po' di bagliore giallo."""
    W, H = img.size
    f = fonte(dim)
    m = Image.new('L', (W, H), 0)
    ImageDraw.Draw(m).text(xy, s, font=f, anchor='mm', fill=255, stroke_width=bordo + 6, stroke_fill=255)
    img = alone(img, m, colore_alone, dim * 0.16, forza_alone)
    om = Image.new('L', (W, H), 0)
    ImageDraw.Draw(om).text((xy[0] + profondita + 8, xy[1] + profondita + 14), s, font=f, anchor='mm', fill=255, stroke_width=bordo + 2, stroke_fill=255)
    img = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), img, om.filter(ImageFilter.GaussianBlur(dim * 0.07)).point(lambda p: int(p * 0.75)))
    d = ImageDraw.Draw(img)
    # la sagoma più lontana, nera, dà il contorno a tutto lo spessore; sopra, gli strati colorati (il loro bordo ha lo stesso colore: niente righe nere in mezzo)
    d.text((xy[0] + profondita, xy[1] + profondita * 1.1), s, font=f, anchor='mm', fill=NERO, stroke_width=bordo + 4, stroke_fill=NERO)
    for i in range(profondita, 0, -1):
        k = i / profondita
        col = (int(255 - 60 * k), int(214 - 100 * k), int(70 - 50 * k))   # giallo vivo vicino alla lettera, arancio scuro in fondo
        d.text((xy[0] + i, xy[1] + i * 1.1), s, font=f, anchor='mm', fill=col, stroke_width=bordo, stroke_fill=col)
    d.text(xy, s, font=f, anchor='mm', fill=BIANCO, stroke_width=bordo, stroke_fill=NERO)
    return img


def capsula(img, s, xy, dim, riempimento=(8, 8, 12), bordo_colore=GIALLO, testo_colore=GIALLO, margine=(54, 22)):
    W, H = img.size
    f = fonte(dim)
    d = ImageDraw.Draw(img)
    x0, y0, x1, y1 = d.textbbox(xy, s, font=f, anchor='mm')
    box = [x0 - margine[0], y0 - margine[1], x1 + margine[0], y1 + margine[1]]
    ov = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    do = ImageDraw.Draw(ov)
    r = (box[3] - box[1]) // 2
    do.rounded_rectangle(box, radius=r, fill=riempimento + (215,), outline=bordo_colore + (255,), width=5)
    img.paste(Image.alpha_composite(img.convert('RGBA'), ov).convert('RGB'))
    ImageDraw.Draw(img).text(xy, s, font=f, anchor='mm', fill=testo_colore, stroke_width=3, stroke_fill=NERO)
    return img, box


# ------------------------------------------------------------------ banner 2560×1440
W, H = 2560, 1440
SX, SY = (W - 1546) // 2, (H - 423) // 2          # il rettangolo che si vede su ogni schermo (telefono compreso)
CX, CY = W // 2, H // 2
PW, DX = 1180, 150                                   # larghezza della targa centrale (a metà altezza) e inclinazione dei tagli
yl = lambda y: CX - PW / 2 + DX / 2 - DX * y / H     # x del taglio sinistro all'altezza y (parte da destra in alto e scende a sinistra)
yr = lambda y: CX + PW / 2 + DX / 2 - DX * y / H

tetti = scena('tetto_luci')
polizia = scena('hotel_polizia')
insegne = scena('strada_insegne_a')

# 1. fondo: i tetti con le luci, sfocati e scuri (si vedono dietro la scritta e, dal telefono, ai lati)
fondo = pannello(tetti, W, H, 0.5, 0.42, CX, CY - 40, 1.45).filter(ImageFilter.GaussianBlur(4.5))
fondo = bagliore_luci(grading(fondo, sat=1.1, con=1.15, lum=1.0, tinta=(8, 14, 38), k=0.10), raggio=26, forza=0.95, soglia=130)
# un'ombra morbida dietro il titolo, perché si legga bene sulle luci
ombra_titolo = Image.new('L', (W, H), 0)
ImageDraw.Draw(ombra_titolo).ellipse([CX - 640, CY - 230, CX + 640, CY + 250], fill=255)
fondo = Image.composite(Image.new('RGB', (W, H), (4, 6, 14)), fondo, ombra_titolo.filter(ImageFilter.GaussianBlur(120)).point(lambda p: int(p * 0.62)))
ban = fondo.copy()

# 2. pannello a sinistra: il pulmino della polizia davanti all'hotel; a destra: le insegne colorate
sin = pannello(polizia, W, H, 0.40, 0.60, 330, CY + 10, 1.32)
sin = bagliore_luci(grading(sin, sat=1.15, con=1.12, lum=1.1), raggio=18, forza=0.55)
des = pannello(insegne, W, H, 0.80, 0.42, W - 330, CY - 30, 1.5)
des = bagliore_luci(grading(des, sat=1.15, con=1.08, lum=1.05), raggio=18, forza=0.5)
ban.paste(sin, (0, 0), poligono((W, H), [(0, 0), (yl(0), 0), (yl(H), H), (0, H)], 0.6))
ban.paste(des, (0, 0), poligono((W, H), [(yr(0), 0), (W, 0), (W, H), (yr(H), H)], 0.6))

# 3. i tagli inclinati: una riga gialla con un po' di bagliore
bordi = Image.new('L', (W, H), 0)
db = ImageDraw.Draw(bordi)
for f_ in (yl, yr):
    db.line([(f_(0), 0), (f_(H), H)], fill=255, width=10)
ban = alone(ban, bordi, (255, 190, 40), 14, 0.9)
dl = ImageDraw.Draw(ban)
for f_ in (yl, yr):
    dl.line([(f_(0), 0), (f_(H), H)], fill=GIALLO, width=6)

# 4. fascia scura sopra e sotto (per la TV) e vignetta, poi la grana
vel = np.zeros((H, W), np.float32)
yy = np.arange(H, dtype=np.float32)
vel[:] = np.clip((np.abs(yy - CY) - 330) / 520, 0, 1)[:, None] ** 1.3 * 0.78
a = np.asarray(ban).astype(np.float32) * (1 - vel)[..., None]
ban = vignetta(Image.fromarray(a.clip(0, 255).astype(np.uint8)), forza=0.55, raggio=1.15, esponente=2.6)

# 5. il titolo e la frase, dentro il rettangolo di sicurezza
dim = adatta(NOME.upper(), 1060, 190)
ban = titolo(ban, NOME.upper(), (CX, CY - 52), dim)
ban, scatola = capsula(ban, SOTTO, (CX, CY + 105), 62)
ban = grana(ban, 5.0)
ban.save(os.path.join(OUT, 'banner_2560x1440.png'))
# YouTube accetta banner fino a 6 MB: con la grana il PNG pesa circa 6,05 MB, quindi quello da caricare è il JPG (qualità 94, colori pieni)
ban.save(os.path.join(OUT, 'banner_2560x1440.jpg'), quality=94, subsampling=0, optimize=True)

chk = ban.copy()
ImageDraw.Draw(chk).rectangle([SX, SY, SX + 1546, SY + 423], outline=(255, 0, 80), width=6)
chk.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT, 'banner_controllo.png'))
ban.crop((SX, SY, SX + 1546, SY + 423)).save(os.path.join(OUT, 'anteprima_telefono.png'))
ban.crop((0, SY, W, SY + 423)).save(os.path.join(OUT, 'anteprima_computer.png'))

# ------------------------------------------------------------------ logo 800×800 (YouTube lo ritaglia a cerchio)
L = 800
bg = pannello(tetti, L, L, 0.52, 0.40, L // 2, L // 2 - 40, 0.95).filter(ImageFilter.GaussianBlur(3.5))
bg = bagliore_luci(grading(bg, sat=1.2, con=1.2, lum=1.05, tinta=(10, 16, 44), k=0.08), raggio=16, forza=1.1, soglia=125)
bg = vignetta(bg, forza=0.85, raggio=0.9, esponente=2.0)
cerchio = Image.new('L', (L, L), 0)
ImageDraw.Draw(cerchio).ellipse([0, 0, L, L], fill=255)
anello = Image.new('L', (L, L), 0)
da = ImageDraw.Draw(anello)
da.ellipse([36, 36, L - 36, L - 36], outline=255, width=20)
bg = alone(bg, anello, (255, 180, 30), 16, 0.95)
dl = ImageDraw.Draw(bg)
dl.ellipse([36, 36, L - 36, L - 36], outline=GIALLO, width=16)
dl.ellipse([66, 66, L - 66, L - 66], outline=(255, 245, 210), width=3)
parole = [p for p in NOME.replace("'", ' ').split() if p]
iniz = ''.join(p[0].upper() for p in parole[:2]) or NOME[:1].upper()
bg = titolo(bg, iniz, (L // 2 - 6, L // 2 - 20), adatta(iniz, 430, 470), bordo=12, profondita=20, forza_alone=0.45)
dl = ImageDraw.Draw(bg)
dl.rounded_rectangle([L // 2 - 130, L // 2 + 190, L // 2 + 130, L // 2 + 206], radius=8, fill=GIALLO)
logo = Image.composite(grana(bg, 4.0), Image.new('RGB', (L, L), NERO), cerchio)
logo.save(os.path.join(OUT, 'logo_800.png'))
print('logo e banner in', OUT)
