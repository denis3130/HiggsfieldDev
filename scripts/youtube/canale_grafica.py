# canale_grafica.py "Nome del canale" ["frase sotto il nome"] [cartella_uscita]
# Logo 800×800 e banner 2560×1440 (la parte che si vede su tutti gli schermi è il rettangolo centrale 1546×423) per un canale nuovo.
# Solo scritte e forme disegnate qui: niente loghi, marchi, volti o immagini di terzi. Colori e font sono quelli dei video (nero #0B0B0E,
# giallo #FFD23F, Figtree 800), così canale e video si riconoscono. Il nome lo sceglie l'utente; qui si legge solo da riga di comando.
import sys, os, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
NOME = sys.argv[1] if len(sys.argv) > 1 else 'Nome del canale'
SOTTO = sys.argv[2] if len(sys.argv) > 2 else 'Il lato oscuro delle storie vere'
OUT = sys.argv[3] if len(sys.argv) > 3 else '.'
os.makedirs(OUT, exist_ok=True)
FONT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'bivio', '3d', 'vite-gta', 'fonts', 'figtree-800.woff2')
NERO, GIALLO, BIANCO = (11, 11, 14), (255, 210, 63), (255, 255, 255)
rnd = random.Random(7)

def sfondo(W, H):
    img = Image.new('RGB', (W, H), NERO)
    # il cono di luce dall'alto, come un riflettore in una stanza buia
    cono = Image.new('L', (W, H), 0); d = ImageDraw.Draw(cono)
    d.polygon([(W * 0.5 - W * 0.05, 0), (W * 0.5 + W * 0.05, 0), (W * 0.5 + W * 0.36, H), (W * 0.5 - W * 0.36, H)], fill=120)
    cono = cono.filter(ImageFilter.GaussianBlur(max(W, H) * 0.035))
    img = Image.composite(Image.new('RGB', (W, H), (70, 58, 36)), img, cono)
    # il bagliore giallo in basso e la vignetta
    v = Image.new('L', (W, H), 0); dv = ImageDraw.Draw(v)
    for y in range(H): dv.line([(0, y), (W, y)], fill=int(95 * max(0, (y - H * 0.55) / (H * 0.45)) ** 1.7))
    img = Image.composite(Image.new('RGB', (W, H), (120, 80, 8)), img, v)
    vig = Image.new('L', (W, H), 0); ImageDraw.Draw(vig).ellipse([-W * 0.25, -H * 0.35, W * 1.25, H * 1.35], fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(max(W, H) * 0.12))
    img = Image.composite(img, Image.new('RGB', (W, H), (0, 0, 0)), vig)
    # un po' di grana
    px = img.load()
    for _ in range(W * H // 70):
        x, y = rnd.randrange(W), rnd.randrange(H); r, g, b = px[x, y]; k = rnd.randint(-12, 12); px[x, y] = (max(0, min(255, r + k)), max(0, min(255, g + k)), max(0, min(255, b + k)))
    return img

def testo(img, s, xy, dim, colore, ancora='mm', bordo=0, ombra=True):
    f = ImageFont.truetype(FONT, dim); W, H = img.size
    if ombra:
        om = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(om).text((xy[0] + dim * 0.05, xy[1] + dim * 0.07), s, font=f, anchor=ancora, fill=(0, 0, 0, 200), stroke_width=bordo, stroke_fill=(0, 0, 0, 200))
        om = om.filter(ImageFilter.GaussianBlur(dim * 0.05)); img.paste(om, (0, 0), om)
    ImageDraw.Draw(img).text(xy, s, font=f, anchor=ancora, fill=colore, stroke_width=bordo, stroke_fill=NERO)

def adatta(s, larghezza, max_dim):
    f = ImageFont.truetype(FONT, max_dim)
    d = ImageDraw.Draw(Image.new('RGB', (10, 10)))
    w = d.textlength(s, font=f)
    return max_dim if w <= larghezza else int(max_dim * larghezza / w)

# ---- logo 800×800 (YouTube lo ritaglia a cerchio: tutto dentro il cerchio centrale)
L = 800
logo = sfondo(L, L)
cerchio = Image.new('L', (L, L), 0); ImageDraw.Draw(cerchio).ellipse([0, 0, L, L], fill=255)
parole = [p for p in NOME.replace("'", ' ').split() if p]
iniz = ''.join(p[0].upper() for p in parole[:2]) or NOME[:1].upper()
dl = ImageDraw.Draw(logo)
dl.ellipse([40, 40, L - 40, L - 40], outline=GIALLO, width=14)
testo(logo, iniz, (L // 2, L // 2 - 10), adatta(iniz, 440, 420), BIANCO, bordo=10)
dl.rectangle([L // 2 - 120, L // 2 + 170, L // 2 + 120, L // 2 + 184], fill=GIALLO)
fondo = Image.new('RGB', (L, L), NERO); logo = Image.composite(logo, fondo, cerchio)
logo.save(os.path.join(OUT, 'logo_800.png'))

# ---- banner 2560×1440: scritte dentro il rettangolo di sicurezza 1546×423 al centro (si vede anche su TV, computer e telefono)
W, H = 2560, 1440
ban = sfondo(W, H)
sx, sy = (W - 1546) // 2, (H - 423) // 2
d = ImageDraw.Draw(ban)
dim = adatta(NOME.upper(), 1480, 230)
testo(ban, NOME.upper(), (W // 2, sy + 150), dim, BIANCO, bordo=12)
d.rectangle([W // 2 - 220, sy + 150 + dim // 2 + 24, W // 2 + 220, sy + 150 + dim // 2 + 38], fill=GIALLO)
testo(ban, SOTTO, (W // 2, sy + 330), adatta(SOTTO, 1400, 74), GIALLO, bordo=6)
ban.save(os.path.join(OUT, 'banner_2560x1440.png'))
# l'anteprima con il rettangolo di sicurezza (per controllare che le scritte ci stiano dentro: non va caricata)
chk = ban.copy(); ImageDraw.Draw(chk).rectangle([sx, sy, sx + 1546, sy + 423], outline=(255, 0, 80), width=6)
chk.resize((1280, 720), Image.LANCZOS).save(os.path.join(OUT, 'banner_controllo.png'))
print('logo e banner in', OUT)
