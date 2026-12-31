"""Scritte, etichette e stampati degli arredi. Tutti i nomi (medicinali, merendine, ditte, persone) sono inventati."""
import os, random
from PIL import Image, ImageDraw, ImageFont
DF = '/opt/asset/arredi_vari/font/'; DI = '/usr/share/fonts/opentype/inter/'
_c = {}


def car(nome, px, peso=None):
    """Carattere per nome: 'Inter-Bold', 'Anton', 'Oswald' con peso=600..."""
    k = (nome, int(px), peso)
    if k not in _c:
        f = next(p for p in (DF + nome + '.ttf', DI + nome + '.otf', '/usr/share/fonts/truetype/dejavu/' + nome + '.ttf', '/usr/share/fonts/truetype/liberation/' + nome + '.ttf') if os.path.exists(p)); F = ImageFont.truetype(f, int(px))
        if peso is not None:
            A = F.get_variation_axes(); F.set_variation_by_axes([peso if (a.get('name') in (b'Weight', 'Weight')) else a['default'] for a in A])
        _c[k] = F
    return _c[k]


class Foglio:
    """Tela da disegno in pixel; le misure si danno in frazioni o pixel come capita."""
    def __init__(s, w, h, fondo=(0, 0, 0, 0)): s.im = Image.new('RGBA', (int(w), int(h)), fondo if len(fondo) == 4 else (*fondo, 255)); s.d = ImageDraw.Draw(s.im); s.w, s.h = int(w), int(h)

    def t(s, x, y, testo, font='Inter-Bold', px=20, c=(20, 20, 20), anc='mm', peso=None, largo=None, giro=0, sp=None):
        """Scrive un testo; se `largo` e' dato lo rimpicciolisce finche' ci sta."""
        F = car(font, px, peso)
        while largo and px > 5 and max(s.d.textlength(r, font=F) for r in testo.split('\n')) > largo: px *= .95; F = car(font, px, peso)
        if giro:
            b = s.d.multiline_textbbox((0, 0), testo, font=F, anchor='la', spacing=sp or 4); T = Image.new('RGBA', (int(b[2] + 8), int(b[3] + 8))); ImageDraw.Draw(T).multiline_text((4, 4), testo, font=F, fill=c, spacing=sp or 4, align='center'); T = T.rotate(giro, expand=True, resample=Image.BICUBIC); s.im.alpha_composite(T, (max(0, int(x - T.width / 2)), max(0, int(y - T.height / 2))))
        elif '\n' in testo: s.d.multiline_text((x, y), testo, font=F, fill=c, anchor=anc, spacing=sp if sp is not None else px * .25, align={'l': 'left', 'm': 'center', 'r': 'right'}[anc[0]])
        else: s.d.text((x, y), testo, font=F, fill=c, anchor=anc)
        return s

    def r(s, x0, y0, x1, y1, c=None, bordo=None, sp=1, tondo=0):
        (s.d.rounded_rectangle((x0, y0, x1, y1), tondo, fill=c, outline=bordo, width=int(sp)) if tondo else s.d.rectangle((x0, y0, x1, y1), fill=c, outline=bordo, width=int(sp))); return s

    def righe(s, x0, y0, x1, n, passo, c=(60, 60, 60), px=None, font='Inter-Regular', seme=0, testo=None):
        """Testo fitto finto-leggibile: righe di parole vere in caratteri piccoli."""
        R = random.Random(seme); P = (testo or PAROLE).split(); F = car(font, px or passo * .72)
        for k in range(n):
            q = []; i = R.randrange(len(P))
            while s.d.textlength(' '.join(q + [P[i % len(P)]]), font=F) < (x1 - x0) * (1 if k < n - 1 else .62): q.append(P[i % len(P)]); i += 1
            s.d.text((x0, y0 + k * passo), ' '.join(q), font=F, fill=c)
        return s

    def barre(s, x, y, w, h, seme=0, c=(15, 15, 15), numero=None):
        """Codice a barre."""
        R = random.Random(seme); p = x; u = max(1, w / 95)
        while p < x + w: a = u * R.choice((1, 1, 2, 3)); s.d.rectangle((p, y, min(x + w, p + a) - 1, y + h), fill=c); p += a + u * R.choice((1, 1, 2, 3))
        if numero is not False: s.t(x + w / 2, y + h + 2, numero or ' '.join(str(R.randrange(10)) for _ in range(13)), 'Inter-Medium', max(6, h * .22), c, 'ma', largo=w)
        return s

    def incolla(s, im, x, y, w=None, h=None):
        if w: im = im.resize((int(w), int(h or im.height * w / im.width)), Image.LANCZOS)
        s.im.alpha_composite(im.convert('RGBA'), (int(x), int(y))); return s


PAROLE = ('conservare a temperatura inferiore a venticinque gradi tenere fuori dalla portata dei bambini leggere attentamente il foglio illustrativo prima dell uso '
          'non disperdere nell ambiente dopo l uso agitare bene prima di aprire medicinale soggetto a prescrizione medica da rinnovare volta per volta per uso orale '
          'ogni compressa contiene principio attivo ed eccipienti lattosio amido di mais magnesio stearato vedere data di scadenza riportata sulla confezione')


# ---------------------------------------------------------------- segni e pittogrammi disegnati da me
def omino_scivola(L=400, c=(20, 20, 20)):
    """Persona che scivola, per il cartello del pavimento bagnato."""
    F = Foglio(L, L); d = F.d; k = L / 100; p = lambda *q: [(x * k, y * k) for x, y in q]; g = lambda a, b, s: (d.line(p(a, b), fill=c, width=int(s * k)), [d.ellipse([(x - s / 2) * k, (y - s / 2) * k, (x + s / 2) * k, (y + s / 2) * k], fill=c) for x, y in (a, b)])
    d.ellipse([57 * k, 9 * k, 72 * k, 24 * k], fill=c); g((56, 29), (44, 52), 13); g((57, 30), (74, 40), 6); g((74, 40), (84, 31), 5.5); g((53, 30), (36, 27), 6); g((36, 27), (27, 38), 5.5); g((44, 53), (62, 63), 8); g((62, 63), (79, 58), 7); g((43, 54), (37, 73), 8); g((37, 73), (22, 82), 7); g((79, 58), (84, 53), 6); g((22, 82), (16, 78), 6)
    for x in (24, 44, 64): g((x, 91), (x + 14, 91), 2.6)
    return F.im


def triangolo(L=400, dentro=None, giallo=(250, 200, 10), nero=(20, 20, 20)):
    """Segnale di pericolo triangolare."""
    S = 4; F = Foglio(L * S, L * S); d = F.d; w = L * S; p = [(w * .5, w * .06), (w * .97, w * .9), (w * .03, w * .9)]; d.line(p + p[:2], fill=nero, width=int(w * .11), joint='curve')
    for q in p: d.ellipse([q[0] - w * .055, q[1] - w * .055, q[0] + w * .055, q[1] + w * .055], fill=nero)
    d.polygon(p, fill=nero); c = (w * .5, w * .62); d.polygon([(c[0] + (x - c[0]) * .84, c[1] + (y - c[1]) * .84) for x, y in p], fill=giallo); im = F.im.resize((L, L), Image.LANCZOS)
    if dentro is not None: k = dentro.resize((int(L * .46), int(L * .46)), Image.LANCZOS); im.alpha_composite(k, (int(L * .27), int(L * .38)))
    return im


def fulmine(L=300, c=(20, 20, 20)):
    F = Foglio(L, L); k = L / 100; F.d.polygon([(x * k, y * k) for x, y in ((60, 0), (28, 52), (47, 52), (36, 86), (28, 82), (34, 100), (52, 88), (44, 85), (74, 38), (53, 38), (72, 0))], fill=c); return F.im


def croce(L=200, c=(255, 255, 255), fondo=None, b=.32):
    """Croce del primo soccorso (bianca su verde: il segnale di sicurezza, non un emblema protetto)."""
    F = Foglio(L, L, fondo or (0, 0, 0, 0)); a = L * (.5 - b / 2); z = L * .14; F.r(a, z, L - a, L - z, c); F.r(z, a, L - z, L - a, c); return F.im


def estintore_segno(L=400, c=(255, 255, 255)):
    """Estintore stilizzato con la fiamma, bianco su rosso."""
    F = Foglio(L, L); k = L / 100; F.r(42 * k, 34 * k, 64 * k, 90 * k, c, tondo=8 * k); F.r(48 * k, 24 * k, 58 * k, 36 * k, c); F.d.line([(x * k, y * k) for x, y in ((53, 25), (66, 17))], fill=c, width=int(5 * k)); F.d.line([(x * k, y * k) for x, y in ((53, 27), (40, 22), (35, 30), (34, 52))], fill=c, width=int(4.5 * k), joint='curve')
    F.d.polygon([(x * k, y * k) for x, y in ((14, 88), (8, 74), (13, 62), (15, 70), (19, 56), (17, 48), (27, 60), (28, 72), (31, 66), (33, 78), (27, 90))], fill=c); return F.im


def idrante_segno(L=400, c=(255, 255, 255)):
    F = Foglio(L, L); k = L / 100
    for r in (30, 21, 12): F.d.ellipse([(42 - r) * k, (52 - r) * k, (42 + r) * k, (52 + r) * k], outline=c, width=int(5 * k))
    F.d.line([(x * k, y * k) for x, y in ((42, 22), (72, 22), (72, 58))], fill=c, width=int(6 * k), joint='curve'); F.d.polygon([(x * k, y * k) for x, y in ((67, 56), (77, 56), (80, 86), (64, 86))], fill=c); return F.im
